```mermaid
stateDiagram-v2
    [*] --> Idle : setScenario() / 초기 진입

    Idle --> Countdown : scheduleRestart() (RESTART / TOGGLE_PLAY)
    Idle --> Rallying : replay() (REPLAY, 스냅샷 존재 시)

    Countdown --> Countdown : tick() (매초 비프음, countdown > 0)
    Countdown --> Rallying : countdown <= 0 → scenario.startNewRally()

    state "진행 중 (playing: true)" as Active {
        Rallying --> Rallying : tick() (elapsed 증가, 타구음, 궤적, preSwing)
        Rallying --> WaitingInput : advanceRally() → setWaitingForInput(true)
        WaitingInput --> Rallying : executeMySwing() (SWING_TOPSPIN / SWING_FLAT / SWING_BACKSPIN) → startSegment()
        Rallying --> Rallying : advanceRally() → 다음 startSegment()
    }

    Active --> Paused : togglePlay() (TOGGLE_PLAY)
    Countdown --> Paused : togglePlay() (TOGGLE_PLAY)
    Paused --> Countdown : togglePlay() (TOGGLE_PLAY, countdown > 0)
    Paused --> Active : togglePlay() (TOGGLE_PLAY, countdown == 0)

    Active --> Countdown : scheduleRestart() (RESTART)
    Paused --> Countdown : scheduleRestart() (RESTART)

    Active --> Rallying : replay() (REPLAY)
    Paused --> Rallying : replay() (REPLAY)

    Active --> Idle : setScenario() (종목 변경)
    Countdown --> Idle : setScenario() (종목 변경)
    Paused --> Idle : setScenario() (종목 변경)
```

| 상태 | `idle` | `playing` | `countdown` | `waitingForInput` | `seg` |
|---|---|---|---|---|---|
| **Idle** (초기 대기) | `true` | `false` | `0` | `false` | `null` |
| **Countdown** (3초 준비) | `false` | `true` | `> 0` | `false` | `null` |
| **Rallying** (공 이동 중) | `false` | `true` | `0` | `false` | 세그먼트 객체 |
| **WaitingInput** (내 스윙 대기) | `false` | `true` | `0` | `true` | 세그먼트 객체 |
| **Paused** (일시정지) | `false` | `false` | 기존 값 유지 | 기존 값 유지 | 기존 값 유지 |