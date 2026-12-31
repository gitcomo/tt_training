// @ts-check

const IGNORED_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

/**
 * @param {Record<string, import('./bindings.js').LogicalButton>} keyMap
 * @param {(evt: import('./bindings.js').NormalizedInputEvent) => void} onEvent
 */
export function createKeyboardSource(keyMap, onEvent) {
  /** @type {Set<string>} */
  const pressedCodes = new Set();

  /** @param {KeyboardEvent} e */
  function handleKeyDown(e) {
    if (e.repeat) return;
    const target = /** @type {HTMLElement | null} */ (e.target);
    if (target && IGNORED_TAGS.has(target.tagName)) return;

    const control = keyMap[e.code] || keyMap[e.key];
    if (!control) return;

    pressedCodes.add(e.code);
    onEvent({
      control,
      phase: 'down',
      tsMs: performance.now(),
      source: 'keyboard',
    });
  }

  /** @param {KeyboardEvent} e */
  function handleKeyUp(e) {
    if (!pressedCodes.has(e.code)) return;
    pressedCodes.delete(e.code);

    const control = keyMap[e.code] || keyMap[e.key];
    if (!control) return;

    onEvent({
      control,
      phase: 'up',
      tsMs: performance.now(),
      source: 'keyboard',
    });
  }

  function reset(nowMs = performance.now()) {
    for (const code of pressedCodes) {
      const control = keyMap[code];
      if (control) {
        onEvent({ control, phase: 'up', tsMs: nowMs, source: 'keyboard' });
      }
    }
    pressedCodes.clear();
  }

  const handleReset = () => reset(performance.now());
  const handleVisibility = () => {
    if (document.hidden) handleReset();
  };

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleReset);
  document.addEventListener('visibilitychange', handleVisibility);

  function destroy() {
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    window.removeEventListener('blur', handleReset);
    document.removeEventListener('visibilitychange', handleVisibility);
    pressedCodes.clear();
  }

  return { reset, destroy };
}