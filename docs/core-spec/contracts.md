## 3. 공용 인터페이스 계약 (Contract)

### 3-1. 좌표계 및 렌더링 규약
* `canvas` 실제 해상도는 `500 × 800`(세로형)이며, `Renderer.renderFrame()`에서 시계 방향 90° 회전 후 논리 좌표 **`W = 800, H = 500`**으로 그립니다.
* 테이블 시각 좌표: `x ∈ [-0.5, 0.5]`, `z ∈ [0, 1]` (상대 끝선 `0`, 네트 `0.5`, 내 끝선 `1.0`).
* 물리 거리선 매핑: `Z_CONTACT` / `Z_CLOSE` / `Z_HALF_MID` / `Z_MID` (내 쪽) 및 `OPP_Z_CONTACT` / `OPP_Z_CLOSE` / `OPP_Z_HALF_MID` / `OPP_Z_MID` (상대 쪽)은 `Coord`로 실제 미터(m) 좌표와 변환합니다.
* 타이밍·미스·공기저항 상수: `TIMING_WINDOW_M`(거리선 전후 `0.10`m), `MISS_Z_M`(`TABLE_L_M + 1.35`m), `FLOOR_Y`(바닥 높이), `AIR_DRAG_PRE`(`0.14`), `AIR_DRAG_POST`(`0.45`).
* 내 쪽 투영 보정 (`Camera.project`): `z > 1.0` 구간에 한해 `x` 위치에 따라 `depthScale`을 선형 보정해 포핸드(좌측) 간격을 넓히고 백핸드(우측) 간격을 줄입니다. (거리선·공·그림자·파트너가 공통 투영되므로 물리 좌표와 화면 위치 일치)
* 공 시각 크기 상수: `BALL_BASE_RADIUS`(`7`, 기본 반지름 px), `BALL_HIT_SCALE_BONUS`(`2.0`, `hitRatio = 1`일 때 추가 확대 배율).

### 3-2. `SHOTS` 키 목록 (`js/core/shots.js`)
* 무회전: `noSpin`
* 하회전: `shortBackspin`, `longBackspin`, `backspin_2`, `backspin_4`
* 상회전: `loopTopspin`, `midTopspin`, `powerTopspin`
* 각 항목 필드: `{ name, type, swing, color, bounceZ, bounceRange?, netH, baseV, postRatio, powerExp, postH, drop, risingHit? }`
* **실시간 판정·감속·색상 규칙 (`ShotUtils`):**
  * `applyDragU(rawU, k)`: `dragKPre`/`dragKPost` 기반 지수 감속 커브로 바운스 전후 공기저항 감속 적용.
  * `isInHitWindow(seg, t, zM)`: 바운스(`tBounce`) 이전은 `false`. 탑스핀은 목표 거리선(`seg.zFullEnd`) 전후 `TIMING_WINDOW_M`(±20cm) 이내만 `true`, 하회전·무회전은 바운스 이후 `true`.
  * `computeBallState(...)`: `{ x, z, y, color, hitRatio }` 반환. 내 차례 공은 목표 거리선까지 거쳐가는 모든 거리선(`Z_CLOSE`, `Z_HALF_MID`, `Z_MID` 중 `<= seg.zFullEnd`) 전후 ±20cm 구간에서 `hitRatio`를 계산해 `#ff1e1e` 그라데이션을 적용하며, `Renderer.drawBall()`에서 공 내부 채우기(`fillStyle`)에도 동일하게 보간.

### 3-3. `engine.state` 구조 (`js/core/engine.js`)
```js
{
  idle: true,               // 초기/종목 변경 시 정지 대기 (RESTART 또는 TOGGLE_PLAY 액션으로 해제)
  playing: false,
  missed: false,            // 미스 정지 상태 (RESTART / REPLAY / 종목 변경으로만 해제)
  missReason: '',           // 미스 사유 배지 문구 ('타이밍 미스 (빠름)' | '타이밍 미스 (늦음)' | '놓침 (미스)')
  whiffed: false,           // 헛스윙 후 공 통과 중 (추가 스윙 차단, 통과/착지 시 missed 전이)
  whiffReason: '',          // 헛스윙 사유 (최종 missReason으로 전달)
  blockArmed: false,        // 플랫 스윙(블록) 선입력 대기 상태 (목표 거리선 도달 시 자동 타격)
  waitingForInput: false,   // 하위 호환용 상태 (실시간 통과 전환 이후 입력 정지 대기에 사용하지 않음)
  countdown: 0,             // 3초 카운트다운 타이머
  lastCountdownInt: 0,
  seg: null,                // 현재 진행 중인 타구 세그먼트
  elapsed: 0,               // 현재 세그먼트 경과 시간(초)
  trail: [],                // 공 궤적 잔상 배열 (최대 16개)
  playedEvents: Set,        // 'h'(타구음), 'b'(바운스음), 'preSwing'(선행 스윙)
  pendingSwingAnim: null,   // { who: 'opp'|'partner'|'me', type: 'topspin'|'backspin'|'block', color, timer, dur }
  opp:     { x, z, targetZ, dotPos },
  partner: { x, z, targetZ, dotPos },
  scenarioData: {}          // 시나리오별 전용 상태 저장소
}
```

### 3-4. `engine.startSegment(...)` 시그니처
```js
engine.startSegment(
  direction,          // 'near_to_opp' | 'opp_to_near'
  shotKey,            // SHOTS 키
  hitter,             // 'me' | 'partner' (opp_to_near일 때는 수신자)
  startX,             // 시작 X (-0.5 ~ 0.5)
  startZ = null,      // 시작 Z (null이면 기본 위치 사용)
  isBlock = false,    // 블록 여부
  fixedOpts = null,   // { endX?, bounceZ?, nextShotKey?, nextIsBlock?, isReplay? }
  startY = 0.10       // 타점 높이
)
```

### 3-5. Scenario 필수 인터페이스 (`js/scenarios/*.js`)
새 시나리오 객체는 아래 속성·메서드를 구현하고 `js/scenarios/index.js`에 등록합니다.

```js
export const myScenario = {
  id: 'myScenario',
  name: '풀다운 표시 이름',
  hasPartner: false,
  showOppGuides: true,
  playerSlots: ['opponent'], // (선택) 설정 팝업에서 선택할 역할 목록. 생략 시 hasPartner 기준 자동 결정

  // (선택) 시나리오별 UI 커스터마이징 — 생략 시 기본 라벨 복원, 옵션은 현재 설정 유지
  ui: {
    swingLabels: {
      topspin: '상향 스윙',   // (선택) 상향 버튼 텍스트
      flat: '플랫 스윙',      // (선택) 플랫 버튼 텍스트
      backspin: '하향 스윙'   // (선택) 하향 버튼 텍스트
    },
    defaultOptions: {
      speed: 1.0,             // (선택) 0.2 | 0.4 | 0.6 | 0.8 | 1.0
      blind: true,            // (선택) 상대 구질 숨김 체크박스
      guide: true,            // (선택) 거리선 체크박스
      sound: true             // (선택) 타구음 체크박스
    }
  },

  initScenarioData() {},                             // engine.state.scenarioData 초기값 반환
  resolveReturnShot(incomingShotKey, swingType) {},  // 내 스윙('topspin'|'flat'|'backspin') → 반환 shotKey
  resolveAiShot(incomingShotKey, engine, role) {},   // AI 응수 ('opponent'|'partner') → { shotKey, isBlock }
  startNewRally(engine) {},                          // 랠리 시작 세그먼트 생성
  onSegmentCreated(engine, seg, fixedOpts) {},       // (선택) 리플레이 스냅샷·전술 상태 갱신
  advanceRally(engine) {},                           // AI/파트너 차례 세그먼트 종료 시 다음 타구 생성 (내 차례는 tick()에서 실시간 통과·미스 판정)
  updateActors(engine) {},                           // 매 프레임 opp/partner 위치 및 라켓 준비점(dotPos) 갱신
  canReplay(engine) {},                              // 리플레이 버튼 활성화 여부 (boolean)
  replay(engine) {},                                 // 리플레이 실행
  getCountdownSubtitle(engine) {},                   // 카운트다운 오버레이 하단 문구
  getBadgeStatus(engine, isBlind) {}                 // { turnText, turnClass, shotText, shotClass } (idle/missed 상태는 UI.updateBadges()가 우선 처리)
};
```

### 3-6. 입력 파이프라인 계약 (`js/input/`)
* **3계층 흐름:** `1계층(플랫폼 소스)` → `NormalizedInputEvent` → `2계층(제스처 해석)` → `GestureEvent` → `3계층(액션 매핑)` → `DomainAction`
* **논리 버튼 (`LogicalButton`):** `'TOPSPIN' | 'FLAT' | 'PUSH' | 'REPLAY' | 'RESTART'`
* **정규화 입력 이벤트 (`NormalizedInputEvent`):**
  ```js
  {
    control: 'PRIMARY',       // LogicalButton
    phase: 'down' | 'up',     // 버튼 엣지
    tsMs: 12345.6,            // 단조 시계 기준 밀리초 (PWA: performance.now())
    source: 'gamepad' | 'keyboard' | 'ui'
  }
  ```
* **도메인 액션 (`DomainAction`):**
  * `'SWING_TOPSPIN'` → `engine.executeMySwing('topspin')` (실시간 타이밍 판정 포함)
  * `'SWING_FLAT'` → `engine.executeMySwing('flat')` (실시간 타이밍 판정·블록 처리)
  * `'SWING_BACKSPIN'` → `engine.executeMySwing('backspin')` (실시간 타이밍 판정 포함)
  * `'REPLAY'` → `engine.replay()` (`missed` 상태에서도 허용)
  * `'TOGGLE_PLAY'` → `engine.togglePlay()` (`missed` 상태에서는 무시)
  * `'RESTART'` → `engine.scheduleRestart()` (`missed` 상태에서도 허용)
* **모듈 연결 시그니처:**
  * `new SimulationEngine(canvas, ui, { onBeforeTick: (nowMs) => input.poll(nowMs) })` — 엔진은 브라우저 입력 API를 직접 참조하지 않고 틱 훅만 호출합니다. 설정 팝업(`UI.isSettingsOpen()`)이 열려 있을 때는 `main.js`에서 폴링 및 액션 라우팅을 차단합니다.
  * `UI.bindEvents(engine, onAction)` — DOM 클릭·터치 이벤트를 `onAction(domainAction)`으로 전달해 게임패드·키보드와 동일한 파이프라인으로 합류시킵니다.

### 3-7. 실시간 판정·감속·색상 규칙 (`ShotUtils`)
* `applyDragU(rawU, k)`: `dragKPre`/`dragKPost` 기반 지수 감속 커브로 바운스 전후 공기저항 감속 적용.
* `isInHitWindow(seg, t, zM)`: 바운스(`tBounce`) 이전은 `false`. 탑스핀은 목표 거리선(`seg.zFullEnd`) 전후 `TIMING_WINDOW_M`(±10cm) 이내만 `true`, 하회전·무회전은 바운스 이후 `true`.
* `computeBallState(...)`: `{ x, z, y, color, hitRatio }` 반환. 내 차례 공은 목표 거리선까지 거쳐가는 모든 거리선(`Z_CLOSE`, `Z_HALF_MID`, `Z_MID` 중 `<= seg.zFullEnd`) 전후 ±20cm 구간에서 `hitRatio`를 계산해 `#ff1e1e` 그라데이션을 적용하며, `Renderer.drawBall()`에서 공 내부 채우기(`fillStyle`)에도 동일하게 보간.

### 3-8. 선수 성향 데이터 계약 (`players.json` / `js/core/players.js`)
* **JSON 스키마 (`players.json`):**
  ```json
  {
    "version": 1,
    "defaultPlayerId": "standard_v1",
    "players": [
      {
        "id": "standard_v1",
        "name": "표시 이름",
        "summary": "설정 팝업 설명 문구",
        "responses": {
          "<incomingShotKey>": [
            { "shotKey": "<outShotKey>", "isBlock": false, "weight": 50 }
          ]
        },
        "fallback": { "shotKey": "midTopspin", "isBlock": false }
      }
    ]
  }
  ```
* **`PlayerStore` 주요 메서드:**
  * `load()`: 부팅 시 `./players.json` 비동기 로드 (실패 시 내장 폴백 사용).
  * `getSlotsForScenario(scenario)`: `scenario.playerSlots` 우선, 미지정 시 `hasPartner ? ['partner', 'opponent'] : ['opponent']`.
  * `getScenarioAssignments(scenario)` / `setScenarioAssignments(scenarioId, roleMap)`: `localStorage`(`tt-sim-scenario-players-v1`)에 시나리오별 역할-선수 ID 매핑을 저장·복원 (삭제된 ID는 `defaultPlayerId`로 자동 폴백).
  * `resolveShot(player, incomingShotKey)`: `responses[incomingShotKey]`의 `weight` 합계 기준 가중치 추첨 후 `{ shotKey, isBlock }` 반환 (미등록 구질은 `fallback` 반환).
* **엔진 조회 메서드:** `engine.getPlayer(role)` — 현재 시나리오에 배정된 `role` (`'partner' | 'opponent'`)의 선수 프로필을 반환합니다.