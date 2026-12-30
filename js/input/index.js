// @ts-check
import { KEYBOARD_BINDINGS, GAMEPAD_BINDINGS, ACTION_BINDINGS } from './bindings.js';
import { createGamepadSource } from './gamepadSource.js';
import { createKeyboardSource } from './keyboardSource.js';
import { createGestureInterpreter } from './gestureInterpreter.js';

/**
 * @param {{
 *   onAction: (action: import('./bindings.js').DomainAction, meta: { source: import('./bindings.js').InputSourceType, tsMs: number }) => void,
 *   keyboardBindings?: Record<string, import('./bindings.js').LogicalButton>,
 *   gamepadBindings?: readonly import('./bindings.js').GamepadBinding[],
 *   actionBindings?: Record<string, import('./bindings.js').DomainAction>,
 *   debounceMs?: number
 * }} config
 */
export function createInputManager(config) {
  const keyboardBindings = config.keyboardBindings ?? KEYBOARD_BINDINGS;
  const gamepadBindings = config.gamepadBindings ?? GAMEPAD_BINDINGS;
  const actionBindings = config.actionBindings ?? ACTION_BINDINGS;

  const interpreter = createGestureInterpreter(
    (gestureEvt) => {
      const actionKey = `${gestureEvt.control}:${gestureEvt.gesture}`;
      const action = actionBindings[actionKey];
      if (action) {
        config.onAction(action, { source: gestureEvt.source, tsMs: gestureEvt.tsMs });
      }
    },
    { debounceMs: config.debounceMs }
  );

  const gamepadSource = createGamepadSource(gamepadBindings, interpreter.handleEvent);
  const keyboardSource = createKeyboardSource(keyboardBindings, interpreter.handleEvent);

  /** @param {number} nowMs */
  function poll(nowMs) {
    gamepadSource.poll(nowMs);
    interpreter.update(nowMs);
  }

  /**
   * DOM 버튼 클릭 등 UI 직접 액션을 동일 파이프라인으로 합류
   * @param {import('./bindings.js').DomainAction} action
   * @param {import('./bindings.js').InputSourceType} [source]
   */
  function dispatchAction(action, source = 'ui') {
    config.onAction(action, { source, tsMs: performance.now() });
  }

  function destroy() {
    gamepadSource.destroy();
    keyboardSource.destroy();
    interpreter.reset();
  }

  return { poll, dispatchAction, destroy };
}