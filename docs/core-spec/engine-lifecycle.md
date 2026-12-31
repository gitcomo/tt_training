```mermaid
stateDiagram-v2
    [*] --> Idle : setScenario() / 초기 진입

    Idle --> Countdown : scheduleRestart() (RESTART / TOGGLE_PLAY)
    Idle --> Rallying : replay() (REPLAY, 스냅샷 존재 시)

    Countdown --> Countdown : tick() (매초 비프음, countdown > 0)
    Countdown --> Rallying : countdown <= 0 → scenario.startNewRally()

    state "진행 중 (playing: true)" as Active {
        Rallying --> Rallying : tick() (elapsed 증가, 감속 궤적, 유효 구간 펄스, blockArmed 도달 시 자동 타격)
        Rallying --> Rallying : executeMySwing() (유효 타격 → startSegment() / 블록 선입력 → blockArmed / 범위 밖 → whiffed)
        Rallying --> Rallying : advanceRally() (AI/파트너 차례 종료 → 다음 startSegment())
    }

    Rallying --> Missed : triggerMiss() (MISS_Z_M 통과 또는 FLOOR_Y 착지; whiffed 시 해당 사유 기록)

    Active --> Paused : togglePlay() / 설정 팝업 오픈
    Countdown --> Paused : togglePlay() / 설정 팝업 오픈
    Paused --> Countdown : togglePlay() / 설정 취소 (countdown > 0)
    Paused --> Active : togglePlay() / 설정 취소 (countdown == 0)

    Active --> Countdown : scheduleRestart() (RESTART)
    Paused --> Countdown : scheduleRestart() (RESTART)
    Missed --> Countdown : scheduleRestart() (RESTART)

    Active --> Rallying : replay() (REPLAY)
    Paused --> Rallying : replay() (REPLAY)
    Missed --> Rallying : replay() (REPLAY, 스냅샷 존재 시)

    Active --> Idle : setScenario() (종목 변경 / 선수 설정 변경 적용)
    Countdown --> Idle : setScenario() (종목 변경 / 선수 설정 변경 적용)
    Paused --> Idle : setScenario() (종목 변경 / 선수 설정 변경 적용)
    Missed --> Idle : setScenario() (종목 변경 / 선수 설정 변경 적용)
```

| 상태 | `idle` | `playing` | `missed` | `countdown` | `waitingForInput` | `seg` |
|---|---|---|---|---|---|---|
| **Idle** (초기 대기) | `true` | `false` | `false` | `0` | `false` | `null` |
| **Countdown** (3초 준비) | `false` | `true` | `false` | `> 0` | `false` | `null` |
| **Rallying** (공 이동 중) | `false` | `true` | `false` | `0` | `false` | 세그먼트 객체 |
| **Paused** (일시정지) | `false` | `false` | `false` | 기존 값 유지 | 기존 값 유지 | 기존 값 유지 |
| **Missed** (미스 정지) | `false` | `false` | `true` | `0` | `false` | 마지막 세그먼트 유지 |

* **`Missed` 상태 제약:** `#toggleBtn`(일시정지/재생)이 비활성화되고 `togglePlay()`가 무시되며, `RESTART`·`REPLAY`(스냅샷 존재 시)·종목 변경(`setScenario()`)만 허용됩니다.
* **버튼 강조(`pulse`):** 정지 대기 대신 `tick()`에서 `ShotUtils.isInHitWindow()` 결과로 `UI.syncWaiting()`을 실시간 갱신합니다.
* **헛스윙 처리 (`whiffed`):** 탑스핀 ±10cm 범위 밖 스윙 시 공을 즉시 멈추지 않고 `whiffed = true`로 추가 입력만 차단한 뒤, 공이 `MISS_Z_M` 통과 또는 `FLOOR_Y` 착지할 때 `Missed`로 전이합니다.
* **블록 선입력 (`blockArmed`):** 목표 거리선 도달 전 `SWING_FLAT` 입력 시 준비 상태(`#btnFlat.armed`)로 대기하다가, 공이 목표 거리선을 통과하는 순간(`zM >= targetZM`) 자동으로 유효타 처리합니다.
* **설정 팝업 (`#scenarioSettingsModal`):** 오픈 시 진행 중이면 `Paused`로 일시정지되고 입력 폴링/액션이 차단됩니다. 선수가 변경되어 적용하면 `setScenario()`로 `Idle` 초기화되며, 변경 없이 닫거나 취소하면 직전 재생 상태로 복귀합니다.