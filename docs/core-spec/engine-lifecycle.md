``` mermaid
stateDiagram-v2
    [*] --> Idle : setScenario() / 초기 진입

    Idle --> Countdown : scheduleRestart() (캔버스 클릭 또는 시작 버튼)
    Idle --> Rallying : replay() (리플레이 스냅샷이 있을 때)

    Countdown --> Countdown : tick() (매초 비프음, countdown > 0)
    Countdown --> Rallying : countdown <= 0 → scenario.startNewRally()

    state "진행 중 (playing: true)" as Active {
        Rallying --> Rallying : tick() (elapsed 증가, 타구음, 궤적, preSwing)
        Rallying --> WaitingInput : advanceRally() → setWaitingForInput(true)
        WaitingInput --> Rallying : executeMySwing() → startSegment()
        Rallying --> Rallying : advanceRally() → 다음 startSegment()
    }

    Active --> Paused : togglePlay() (일시정지)
    Countdown --> Paused : togglePlay() (일시정지)
    Paused --> Countdown : togglePlay() (countdown > 0일 때 복귀)
    Paused --> Active : togglePlay() (countdown == 0일 때 복귀)

    Active --> Countdown : scheduleRestart() (캔버스 클릭)
    Paused --> Countdown : scheduleRestart() (캔버스 클릭)

    Active --> Rallying : replay() (리플레이 버튼 / R키)
    Paused --> Rallying : replay() (리플레이 버튼 / R키)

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

