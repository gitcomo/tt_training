# 시나리오 스펙: 단식 커트→드라이브 전환 (`singlesCutDrive`)

> **파일 경로:** `js/scenarios/singlesCutDrive.js`
> **공용 엔진 규격:** [`ARCHITECTURE.md`](../../ARCHITECTURE.md) 참조

---

## 1. 기본 메타 정보

| 항목 | 값 | 비고 |
|---|---|---|
| **Scenario ID** | `singlesCutDrive` | `SCENARIOS` 등록 키 |
| **표시 이름** | 단식 커트→드라이브 전환 | 하단 풀다운 메뉴 노출명 |
| **파트너 활성화** | `false` | `hasPartner: false` (단식) |
| **상대 거리선** | `true` | `showOppGuides: true` |
| **훈련 목표** | 하회전 커트 대치 중 루프 선제 → 반대 코스 블록 추적 → 파워 드라이브 마무리 전환 | 2단계 공격 전개 |
| **전용 상태 (`scenarioData`)** | `{ phase, rallyCount, replaySnap }` | 전술 단계(`cut`/`attack`) 및 직전 타구 리플레이 |

---

## 2. 랠리 상태 전이도 (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> Idle : 종목 선택 / 초기 진입

    Idle --> Countdown : 캔버스 클릭 또는 시작 버튼
    Countdown --> OppCut : 카운트다운 종료 (상대 커트 선공)

    
    state "커트 대치 (phase: cut)" as CutPhase {
        OppCut --> WaitCut : 내 타점 도착
        WaitCut --> MeCut : 하향 스윙 (커트 유지) / 플랫 스윙 (블록)
        MeCut --> OppCut : 상대 하회전 응수
    }

    state "드라이브 전개 (phase: attack)" as AttackPhase {
        WaitCut --> MeAttack : 상향 스윙 (루프 선제)
        MeAttack --> OppBlock : 상대 블록 (루프 직후 반대 코스 배분)
        OppBlock --> WaitAttack : 내 타점 도착
        WaitAttack --> MeAttack : 상향 스윙 (파워 드라이브 마무리) / 플랫 스윙 (블록)
        WaitAttack --> MeCut : 하향 스윙 (커트 수비 전환)
    }
    
    CutPhase --> Countdown : 캔버스 클릭 (3초 후 재시작)
    AttackPhase --> Countdown : 캔버스 클릭 (3초 후 재시작)
    WaitCut --> OppCut : 리플레이 (직전 상대 타구 반복)
    WaitAttack --> OppBlock : 리플레이 (직전 상대 타구 반복)
```

* **선공 규칙:** 상대가 `longBackspin`(60%) 또는 `shortBackspin`(40%)으로 랠리를 시작하며, `phase`는 `'cut'`으로 초기화됩니다.
* **코스 전환 규칙:** 내가 `loopTopspin`으로 선제를 잡고 상대가 블록(`isBlock: true`)으로 응수할 때, 상대는 내 타구 위치(`startX`)의 **반대 코스**(`±0.18 ~ ±0.34`)로 공을 빼 좌우 스텝 전환을 유도합니다.

---

## 3. 구질 응수 규칙

### 3-1. 내 스윙 응수 (`resolveReturnShot`)

> 플랫 스윙(`flat`) 선택 시 엔진에서 `isBlock: true`로 처리됩니다.

| 상대 구질 (`incoming`) | 상향 스윙 (`topspin`) | 플랫 스윙 (`flat`, 블록) | 하향 스윙 (`backspin`) |
|---|---|---|---|
| `shortBackspin` / `longBackspin` | `loopTopspin` (1단계 선제) | `noSpin` | `longBackspin` (65%) / `shortBackspin` (35%) |
| `backspin_2` / `backspin_4` | `powerTopspin` (찬스볼 마무리) | `noSpin` | `longBackspin` (65%) / `shortBackspin` (35%) |
| `midTopspin` (블록 포함) | `powerTopspin` (2단계 마무리) | `midTopspin` | `backspin_2` |
| `loopTopspin` / `powerTopspin` | `midTopspin` | `midTopspin` | `backspin_2` |
| `noSpin` | `midTopspin` | `noSpin` | `backspin_2` |

### 3-2. AI 응수 확률 (`resolveAiShot` — 상대 전용)

| 수신 구질 (`incoming`) | AI 응수 분기 (확률) |
|---|---|
| `loopTopspin` | `midTopspin` 블록 (85%, 반대 코스) · `midTopspin` (15%) |
| `powerTopspin` / `midTopspin` | `midTopspin` 블록 (60%) · `powerTopspin` 카운터 (40%) |
| 하회전 / 무회전 (커트 대치) | `longBackspin` (45%) · `shortBackspin` (35%) · `backspin_2` 찬스볼 (20%) |

---

## 4. 액터 이동 및 라켓 준비점 (`updateActors`)

| 액터 | 구간 | 위치 이동 규칙 | 라켓 준비점 (`dotPos`) |
|---|---|---|---|
| **상대 (`opp`)** | `near_to_opp` | 목표 X 추적, 하회전 반구(`isBodyStepIn`) 시 바운스 후 `OPP_Z_CONTACT` 전진 | 바운스 후 다음 구가 블록 아닌 상회전이면 아래(`+1`), 그 외 준비 자세(`0`) |
| **파트너 (`partner`)** | 전체 구간 | 비활성화 (`hasPartner: false`) | 미사용 |

---

## 5. 리플레이 스냅샷 규칙 (`replaySnap`)

단식 모드이므로 상대가 내게 보낸 **직전 1구(`opp_to_near`)**를 고정 저장해 같은 구질과 코스를 반복 연습할 수 있습니다.

| 저장 시점 | 저장 항목 | 예외 처리 |
|---|---|---|
| `opp_to_near` 세그먼트 생성 시 (`hitter === 'me'`) | `shotKey`, `isBlock`, `startX`, `endX`, `bounceZ`, `zStart`, `startY`, 상대 위치(`oppX/Z/targetZ`), `phase`, `swingAnim` | `fixedOpts.isReplay === true`인 리플레이 실행 중에는 스냅샷 덮어쓰기 방지 |

---

## 6. 배지 표시 규칙 (`getBadgeStatus`)

* **카운트다운:** `N초 뒤 시작 (단식 커트→드라이브)`
* **전술 단계 접두어:** `phase === 'cut'`이면 `[커트 대치]`, `'attack'`이면 `[드라이브 전개]` 표시
* **내 입력 대기 (`waitingForInput`):**
  * 정점 하회전(`isApexHit`): `커트 유지(하향) 또는 루프 선제(상향)`
  * 상대 블록(`isBlock`): `블록 찬스! 마무리 스윙 선택`
  * 그 외: `스윙 버튼 선택`
* **블라인드 모드 (`isBlind`):** 상대 타구는 `tBounce + 0.05초` 이전까지 구질명을 숨기고 `상대 블록 코스 확인 중...` 또는 `상대 구질 판단 중...` 표시