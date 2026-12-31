# 시나리오 스펙: 복식 스텝 연습 (`doublesStep`)

> **파일 경로:** `js/scenarios/doublesStep.js`
> **공용 엔진 규격:** [`ARCHITECTURE.md`](../../ARCHITECTURE.md) 참조

---

## 1. 기본 메타 정보

| 항목 | 값 | 비고 |
|---|---|---|
| **Scenario ID** | `doublesStep` | `SCENARIOS` 등록 키 |
| **표시 이름** | 복식 스텝 연습 | 하단 풀다운 메뉴 노출명 |
| **파트너 활성화** | `true` | `hasPartner: true` |
| **선수 슬롯** | `['partner', 'opponent']` | 설정 팝업(`⚙`)에서 파트너·상대방 개별 선택 |
| **상대 거리선** | `true` | `showOppGuides: true` |
| **훈련 목표** | 파트너↔나 교대 랠리에서 구질·거리(45/75/105cm) 판단 및 스텝 전환 | 블라인드 모드 대응 |
| **전용 상태 (`scenarioData`)** | `{ nextStarter, replaySnap }` | 선공 교대 및 3단계 리플레이 저장 |

---

## 2. 랠리 상태 전이도 (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> Idle : 종목 선택 / 초기 진입

    Idle --> Countdown : 캔버스 클릭 또는 시작 버튼
    Countdown --> PartnerToOpp : 카운트다운 종료 (파트너 선공)
    Countdown --> OppToPartner : 카운트다운 종료 (상대 선공)

    state "랠리 순환 (복식 교대)" as Rally {
        OppToPartner --> PartnerToOpp : 파트너 타구 완료 (step1 -> step2)
        PartnerToOpp --> OppToMe : 상대 응수 완료 (step2 -> step3)
        OppToMe --> WaitInput : 내 타점 도착
        WaitInput --> MeToOpp : 상향 / 플랫 / 하향 스윙 입력
        MeToOpp --> OppToPartner : 상대 응수 완료
    }

    Rally --> Countdown : 캔버스 클릭 (3초 후 재시작, 선공 교대)
    WaitInput --> OppToPartner : 리플레이 (상대 선공 스냅샷)
    WaitInput --> PartnerToOpp : 리플레이 (파트너 선공 스냅샷)
```

* **선공 교대 규칙:** 새 랠리 시작 시 `nextStarter`가 `'partner'` ↔ `'opp'`로 번갈아 전환되며, 첫 구질은 `noSpin` 또는 `longBackspin`(각 50%)으로 시작합니다.

---

## 3. 구질 응수 규칙

### 3-1. 내 스윙 응수 (`resolveReturnShot`)

> 플랫 스윙(`flat`) 선택 시 엔진에서 `isBlock: true`로 처리됩니다.

| 상대 구질 (`incoming`) | 상향 스윙 (`topspin`) | 플랫 스윙 (`flat`, 블록) | 하향 스윙 (`backspin`) |
|---|---|---|---|
| `noSpin` | `midTopspin` | `noSpin` | `backspin_2` (50%) / `backspin_4` (50%) |
| `shortBackspin` / `longBackspin` | `loopTopspin` | `noSpin` | 동일 구질 유지 |
| `backspin_2` | `midTopspin` | `noSpin` | `longBackspin` |
| `backspin_4` | `powerTopspin` | `noSpin` | `backspin_2` |
| `loopTopspin` | `midTopspin` | `midTopspin` | `backspin_4` |
| `midTopspin` | `powerTopspin` | `noSpin` | `longBackspin` |
| `powerTopspin` | `midTopspin` | `midTopspin` | `longBackspin` |

### 3-2. AI 응수 확률 (`resolveAiShot` — 선수 프로필 기반)

`resolveAiShot(incomingShotKey, engine, role)`는 `PlayerStore.resolveShot(engine.getPlayer(role), incomingShotKey)`에 위임하여 `players.json`에 정의된 선수별 가중치(`weight`)로 다음 구질을 결정합니다. 설정 팝업에서 파트너(`partner`)와 상대방(`opponent`)에 서로 다른 선수를 배정할 수 있습니다.

* **기본 선수 (`standard_v1`) 기준 확률표 (`players.json`):**

| 수신 구질 (`incoming`) | AI 응수 분기 (가중치 비율) |
|---|---|
| `noSpin` | `midTopspin` (50%) · `backspin_2` (25%) · `backspin_4` (25%) |
| `shortBackspin` / `longBackspin` | `noSpin` (30%) · `longBackspin` (25%) · `shortBackspin` (20%) · `loopTopspin` (25%) |
| `backspin_2` | `midTopspin` (60%) · `longBackspin` (40%) |
| `backspin_4` | `powerTopspin` (60%) · `backspin_2` (40%) |
| `loopTopspin` | `midTopspin` 블록 (80%) · `powerTopspin` (10%) · `backspin_4` (10%) |
| `midTopspin` | `powerTopspin` (45%) · `midTopspin` (35%) · `longBackspin` (10%) · `noSpin` 블록 (10%) |
| `powerTopspin` | `midTopspin` 블록 (80%) · `powerTopspin` (20%) |

---

## 4. 액터 이동 및 라켓 준비점 (`updateActors`)

| 액터 | 구간 | 위치 이동 규칙 | 라켓 준비점 (`dotPos`) |
|---|---|---|---|
| **상대 (`opp`)** | `near_to_opp` | 목표 X 추적, 하회전 반구(`isBodyStepIn`) 시 바운스 후 `OPP_Z_CONTACT` 전진 | 바운스 후 다음 구가 블록 아닌 상회전이면 아래(`+1`), 그 외 준비 자세(`0`) |
| **파트너 (`partner`)** | `opp_to_near` (파트너 차례) | 바운스 전까지 타구 지점(`endX`, `zFullEnd`) 이동, `isBodyStepIn`이면 바운스 후 `Z_CONTACT` 전진 | 바운스 후 다음 구가 블록 아닌 상회전이면 아래(`+1`), 그 외 `0` |
| **파트너 (`partner`)** | `near_to_opp` (파트너 타구 후) | 0.15초 경과 후 0.35초간 왼쪽 대기 위치(`PARTNER_CLEAR_X/Z`)로 이탈 | 스윙 종료 후 `0` 복귀 |
| **파트너 (`partner`)** | 내 차례 진행 중 | 왼쪽 대기 위치(`PARTNER_CLEAR_X/Z`) 유지 | `0` 유지 |

---

## 5. 리플레이 스냅샷 규칙 (`replaySnap`)

파트너의 직전 타구와 상대의 응수를 한 세트로 다시 보며 스텝 진입 타이밍을 복기할 수 있도록 최대 3단계(`step1`~`step3`)를 고정 저장합니다.

| 시작 방향 (`startDirection`) | `step1` (상대→파트너) | `step2` (파트너→상대) | `step3` (상대→나) |
|---|---|---|---|
| **상대 선공 (`opp_to_near`)** | 구질·좌표·액터 위치·스윙 전체 저장 | `endX`, `bounceZ`, 다음 구질 고정 | `endX`, `bounceZ` 고정 |
| **파트너 선공 (`near_to_opp`)** | `null` | 구질·좌표·액터 위치·스윙 전체 저장 | `endX`, `bounceZ` 고정 |

---

## 6. 배지 표시 규칙 (`getBadgeStatus`)

* **카운트다운:** `N초 뒤 시작 (파트너/상대 선공)`
* **내 입력 대기 (`waitingForInput`):** 정점 반구 시 `내 차례! (정점 대기) 스윙 선택`, 일반 시 `내 차례! 스윙 버튼 선택`
* **블라인드 모드 (`isBlind`):** 상대 타구(`opp_to_near`)는 `tBounce + 0.05초` 이전까지 구질명을 숨기고 `상대 구질 판단 중...` 표시