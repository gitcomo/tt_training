// @ts-check

/**
 * @param {(evt: import('./bindings.js').GestureEvent) => void} onGesture
 * @param {{ debounceMs?: number }} [options]
 */
export function createGestureInterpreter(onGesture, options = {}) {
  const debounceMs = options.debounceMs ?? 30;

  /**
   * 추후 롱프레스(longPressFired)·더블탭(lastTapTs) 확장용 상태 저장소
   * @type {Map<import('./bindings.js').LogicalButton, { isDown: boolean, downTs: number, lastPressTs: number, source: import('./bindings.js').InputSourceType }>}
   */
  const states = new Map();

  /** @param {import('./bindings.js').NormalizedInputEvent} evt */
  function handleEvent(evt) {
    const prev = states.get(evt.control) ?? {
      isDown: false,
      downTs: 0,
      lastPressTs: -Infinity,
      source: evt.source,
    };

    if (evt.phase === 'down') {
      if (prev.isDown) return;
      if (evt.tsMs - prev.lastPressTs < debounceMs) return;

      states.set(evt.control, {
        isDown: true,
        downTs: evt.tsMs,
        lastPressTs: evt.tsMs,
        source: evt.source,
      });

      onGesture({
        control: evt.control,
        gesture: 'press',
        tsMs: evt.tsMs,
        source: evt.source,
      });
      return;
    }

    if (evt.phase === 'up' && prev.isDown) {
      const durationMs = Math.max(0, evt.tsMs - prev.downTs);
      states.set(evt.control, {
        ...prev,
        isDown: false,
      });

      onGesture({
        control: evt.control,
        gesture: 'release',
        tsMs: evt.tsMs,
        source: evt.source,
        durationMs,
      });
    }
  }

  /**
   * 매 프레임 호출 훅 — 추후 롱프레스 임계시간 판정(nowMs - state.downTs >= longPressMs)을 여기에 추가
   * @param {number} _nowMs
   */
  function update(_nowMs) {
    // 현재는 즉시 press/release만 사용
  }

  function reset() {
    states.clear();
  }

  return { handleEvent, update, reset };
}