# 시나리오 스펙: 포핸드-백핸드 전환 스텝 (`fhBhFootwork`)

> **파일 경로:** `js/scenarios/fhBhFootwork.js`
> **공용 엔진 규격:** [`ARCHITECTURE.md`](../../ARCHITECTURE.md) 참조

---

## 1. 기본 메타 정보

| 항목 | 값 | 비고 |
|---|---|---|
| **Scenario ID** | `fhBhFootwork` | `SCENARIOS` 등록 키 |
| **표시 이름** | 포핸드-백핸드 전환 스텝 | 하단 풀다운 메뉴 노출명 |
| **파트너 활성화** | `false` | `hasPartner: false` (단식) |
| **상대 거리선** | `true` | `showOppGuides: true` |
| **훈련 목표** | 5구 정규 패턴(백→포→백→미들→포) 이후 불규칙 3코스 전환 및 전후 거리(75/100cm) 조절 | `FH_SIGN = -1` (왼손잡이 기본) |
| **전용 상태 (`scenarioData`)** | `{ stepIndex, rallyCount, prevZone, currentZone, replaySnap }` | 패턴 진행도 및 직전/현재 코스 추적 |

---

## 2. 랠리 상태 전이도 (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> Idle : 종목 선택 / 초기 진입

    Idle --> Countdown : 캔버스 클릭 또는 시작 버튼
    Countdown --> PatternPhase : 카운트다운 종료 (1구: BH 스타트)

    state "정규 패턴 (1~5구)" as PatternPhase {
        OppPattern --> WaitPattern : 내 타점 도착
        WaitPattern --> MePattern : 스윙 입력
        MePattern --> OppPattern : 다음 패턴 코스 배분 (BH -> FH -> BH -> MID -> FH)
    }

    state "불규칙 전환 (6구 이후)" as RandomPhase {
        OppRandom --> WaitRandom : 내 타점 도착
        WaitRandom --> MeRandom : 스윙 입력
        MeRandom --> OppRandom : 직전 코스 제외 2코스 중 랜덤 배분
    }

    PatternPhase --> RandomPhase : stepIndex >= 5 완료
    PatternPhase --> Countdown : 캔버스 클릭 (3초 후 재시작)
    RandomPhase --> Countdown : 캔버스 클릭 (3초 후 재시작)
    WaitPattern --> OppPattern : 리플레이 (직전 상대 타구 복원)
    WaitRandom --> OppRandom : 리플레이 (직전 상대 타구 복원)
```

* **코스 좌표 구역 (`ZONES`, `FH_SIGN = -1` 왼손잡이 기준):**
  * **포핸드 (`FH`):** `x ∈ [-0.42, -0.24]` (오른손잡이 전환 시 `FH_SIGN = 1`)
  * **미들 (`MID`):** `x ∈ [-0.08, +0.08]`
  * **백핸드 (`BH`):** `x ∈ [+0.24, +0.42]`
* **불규칙 전환 규칙:** 6구 이후에는 반드시 `currentZone`과 다른 나머지 2개 코스 중 하나를 선택해 매 타구마다 스텝 전환이 발생하도록 강제합니다.

---

## 3. 구질 응수 규칙

### 3-1. 내 스윙 응수 (`resolveReturnShot`)

> 플랫 스윙(`flat`) 선택 시 엔진에서 `isBlock: true`로 처리됩니다.

| 상대 구질 (`incoming`) | 상향 스윙 (`topspin`) | 플랫 스윙 (`flat`, 블록) | 하향 스윙 (`backspin`) |
|---|---|---|---|
| `midTopspin` | `powerTopspin` (45%) / `midTopspin` (55%) | `midTopspin` | `longBackspin` |
| `powerTopspin` / `loopTopspin` | `midTopspin` | `midTopspin` | `longBackspin` |
| 하회전 (`backspin`) | `loopTopspin` | `noSpin` | `longBackspin` (50%) / `shortBackspin` (50%) |
| 무회전 (`noSpin`) | `midTopspin` | `noSpin` | `longBackspin` (50%) / `shortBackspin` (50%) |

### 3-2. AI 응수 확률 (`resolveAiShot` — 상대 전용)

| 수신 구질 (`incoming`) | AI 응수 분기 (확률) |
|---|---|
| `midTopspin` | `midTopspin` 블록 (65%) · `powerTopspin` (25%) · `midTopspin` (10%) |
| `powerTopspin` | `midTopspin` 블록 (75%) · `powerTopspin` (25%) |
| `loopTopspin` | `midTopspin` 블록 (80%) · `powerTopspin` (20%) |
| 하회전 / 무회전 | `loopTopspin` (55%) · `longBackspin` (45%) |

---

## 4. 액터 이동 및 라켓 준비점 (`updateActors`)

| 액터 | 구간 | 위치 이동 규칙 | 라켓 준비점 (`dotPos`) |
|---|---|---|---|
| **상대 (`opp`)** | `near_to_opp` | 목표 X 추적, 하회전 반구(`isBodyStepIn`) 시 바운스 후 `OPP_Z_CONTACT` 전진 | 바운스 후 다음 구가 블록 아닌 상회전이면 아래(`+1`), 그 외 준비 자세(`0`) |
| **파트너 (`partner`)** | 전체 구간 | 비활성화 (`hasPartner: false`) | 미사용 |

---

## 5. 리플레이 스냅샷 규칙 (`replaySnap`)

직전 코스와 현재 코스 전환 상태를 함께 보존해, 특정 코스 전환 스텝을 반복 복기할 수 있습니다.

| 저장 시점 | 저장 항목 | 예외 처리 |
|---|---|---|
| `opp_to_near` 세그먼트 생성 시 (`hitter === 'me'`) | `shotKey`, `isBlock`, `startX`, `endX`, `bounceZ`, `zStart`, `startY`, 상대 위치(`oppX/Z/targetZ`), `stepIndex`, `prevZone`, `currentZone`, `swingAnim` | `fixedOpts.isReplay === true`인 리플레이 실행 중에는 스냅샷 덮어쓰기 방지 |

---

## 6. 배지 표시 규칙 (`getBadgeStatus`)

* **카운트다운:** `N초 뒤 시작 (포핸드-백핸드 전환)`
* **진행 단계 접두어:** 1~5구는 `[패턴 N/5]`, 6구 이후는 `[불규칙 전환]` 표시
* **이동 코스 표시:** 첫 구는 `백핸드 스타트`, 이후는 `이전 코스 → 현재 코스` 형식(예: `백핸드 → 포핸드`)으로 표시
* **블라인드 모드 (`isBlind`):** 상대 타구는 `tBounce + 0.05초` 이전까지 이동 코스와 구질명을 모두 숨기고 `코스 판단 중...` / `상대 구질 판단 중...` 표시