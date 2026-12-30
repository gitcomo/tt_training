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
  /** @type {Map<string, boolean>} */
  const prevState = new Map();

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
        const wasPressed = prevState.get(key) ?? false;

        if (pressed !== wasPressed) {
          prevState.set(key, pressed);
          onEvent({
            control: logical,
            phase: pressed ? 'down' : 'up',
            tsMs: nowMs,
            source: 'gamepad',
          });
        }
      }
    }

    if (!hasActivePad && prevState.size > 0) {
      reset(nowMs);
    }
  }

  /** @param {number} nowMs */
  function reset(nowMs = performance.now()) {
    for (const [key, wasPressed] of prevState.entries()) {
      if (!wasPressed) continue;
      const bindingIdx = Number(key.split(':')[1]);
      const binding = bindings[bindingIdx];
      prevState.set(key, false);
      if (binding) {
        onEvent({
          control: binding.logical,
          phase: 'up',
          tsMs: nowMs,
          source: 'gamepad',
        });
      }
    }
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
    prevState.clear();
  }

  return { poll, reset, destroy };
}