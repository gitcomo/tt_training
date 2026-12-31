// @ts-check

/**
 * @param {Gamepad} pad
 * @param {import('./bindings.js').PhysicalGamepadInput} physical
 * @returns {boolean}
 */
function isPhysicalPressed(pad, physical) {
  if (physical.kind === 'button') {
    return Boolean(pad.buttons[physical.index]?.pressed);
  }
  if (physical.kind === 'axis') {
    const val = pad.axes[physical.index] ?? 0;
    return physical.dir > 0
      ? val >= physical.threshold
      : val <= -physical.threshold;
  }
  return false;
}

/**
 * @param {readonly import('./bindings.js').GamepadBinding[]} bindings
 * @param {(evt: import('./bindings.js').NormalizedInputEvent) => void} onEvent
 */
export function createGamepadSource(bindings, onEvent) {
  /** @type {Set<string>} */
  const pressedKeys = new Set();
  /** @type {{ key: string, logical: import('./bindings.js').LogicalButton } | null} */
  let active = null;
  let locked = false;

  /** @param {number} nowMs */
  function poll(nowMs) {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let hasActivePad = false;

    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      hasActivePad = true;

      for (let i = 0; i < bindings.length; i++) {
        const { physical, logical } = bindings[i];
        const pressed = isPhysicalPressed(pad, physical);
        const key = `${pad.index}:${i}`;
        const wasPressed = pressedKeys.has(key);

        if (pressed && !wasPressed) {
          pressedKeys.add(key);
          if (!locked) {
            locked = true;
            active = { key, logical };
            onEvent({
              control: logical,
              phase: 'down',
              tsMs: nowMs,
              source: 'gamepad',
            });
          }
        } else if (!pressed && wasPressed) {
          pressedKeys.delete(key);
          if (active && active.key === key) {
            const releasedLogical = active.logical;
            active = null;
            onEvent({
              control: releasedLogical,
              phase: 'up',
              tsMs: nowMs,
              source: 'gamepad',
            });
          }
          if (pressedKeys.size === 0) {
            locked = false;
          }
        }
      }
    }

    if (!hasActivePad && (pressedKeys.size > 0 || locked || active)) {
      reset(nowMs);
    }
  }

  /** @param {number} nowMs */
  function reset(nowMs = performance.now()) {
    if (active) {
      const releasedLogical = active.logical;
      active = null;
      onEvent({
        control: releasedLogical,
        phase: 'up',
        tsMs: nowMs,
        source: 'gamepad',
      });
    }
    pressedKeys.clear();
    locked = false;
  }

  const handleReset = () => reset(performance.now());
  const handleVisibility = () => {
    if (document.hidden) handleReset();
  };

  window.addEventListener('blur', handleReset);
  window.addEventListener('gamepaddisconnected', handleReset);
  document.addEventListener('visibilitychange', handleVisibility);

  function destroy() {
    window.removeEventListener('blur', handleReset);
    window.removeEventListener('gamepaddisconnected', handleReset);
    document.removeEventListener('visibilitychange', handleVisibility);
    pressedKeys.clear();
    active = null;
    locked = false;
  }

  return { poll, reset, destroy };
}