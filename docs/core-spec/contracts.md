## 3. 공용 인터페이스 계약 (Contract)

### 3-1. 좌표계 및 렌더링 규약
* `canvas` 실제 해상도는 `500 × 800`(세로형)이며, `Renderer.renderFrame()`에서 시계 방향 90° 회전 후 논리 좌표 **`W = 800, H = 500`**으로 그립니다.
* 테이블 시각 좌표: `x ∈ [-0.5, 0.5]`, `z ∈ [0, 1]` (상대 끝선 `0`, 네트 `0.5`, 내 끝선 `1.0`).
* 물리 거리선 매핑: `Z_CONTACT` / `Z_CLOSE` / `Z_HALF_MID` / `Z_MID` (내 쪽) 및 `OPP_Z_CONTACT` / `OPP_Z_CLOSE` / `OPP_Z_HALF_MID` / `OPP_Z_MID` (상대 쪽)은 `Coord`로 실제 미터(m) 좌표와 변환합니다.

### 3-2. `SHOTS` 키 목록 (`js/core/shots.js`)
* 무회전: `noSpin`
* 하회전: `shortBackspin`, `longBackspin`, `backspin_2`, `backspin_4`
* 상회전: `loopTopspin`, `midTopspin`, `powerTopspin`
* 각 항목 필드: `{ name, type, swing, color, bounceZ, bounceRange?, netH, baseV, postRatio, powerExp, postH, drop, risingHit? }`

### 3-3. `engine.state` 구조 (`js/core/engine.js`)
```js
{
  idle: true,               // 초기/종목 변경 시 정지 대기 (RESTART 또는 TOGGLE_PLAY 액션으로 해제)
  playing: false,
  waitingForInput: false,   // 내 타점 도착 후 스윙 액션 입력 대기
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

  initScenarioData() {},                     // engine.state.scenarioData 초기값 반환
  resolveReturnShot(incomingShotKey, swingType) {}, // 내 스윙('topspin'|'flat'|'backspin') → 반환 shotKey
  resolveAiShot(incomingShotKey) {},         // AI 응수 → { shotKey, isBlock }
  startNewRally(engine) {},                  // 랠리 시작 세그먼트 생성
  onSegmentCreated(engine, seg, fixedOpts) {}, // (선택) 리플레이 스냅샷·전술 상태 갱신
  advanceRally(engine) {},                   // 세그먼트 종료 시 다음 타구 또는 입력 대기 전환
  updateActors(engine) {},                   // 매 프레임 opp/partner 위치 및 라켓 준비점(dotPos) 갱신
  canReplay(engine) {},                      // 리플레이 버튼 활성화 여부 (boolean)
  replay(engine) {},                         // 리플레이 실행
  getCountdownSubtitle(engine) {},           // 카운트다운 오버레이 하단 문구
  getBadgeStatus(engine, isBlind) {}         // { turnText, turnClass, shotText, shotClass }
};
```

### 3-6. 입력 파이프라인 계약 (`js/input/`)
* **3계층 흐름:** `1계층(플랫폼 소스)` → `NormalizedInputEvent` → `2계층(제스처 해석)` → `GestureEvent` → `3계층(액션 매핑)` → `DomainAction`
* **논리 버튼 (`LogicalButton`):** `'PRIMARY' | 'SECONDARY' | 'AUX_1' | 'START' | 'SELECT'`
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
  * `'SWING_TOPSPIN'` → `engine.executeMySwing('topspin')`
  * `'SWING_FLAT'` → `engine.executeMySwing('flat')`
  * `'SWING_BACKSPIN'` → `engine.executeMySwing('backspin')`
  * `'REPLAY'` → `engine.replay()`
  * `'TOGGLE_PLAY'` → `engine.togglePlay()`
  * `'RESTART'` → `engine.scheduleRestart()`
* **모듈 연결 시그니처:**
  * `new SimulationEngine(canvas, ui, { onBeforeTick: (nowMs) => input.poll(nowMs) })` — 엔진은 브라우저 입력 API를 직접 참조하지 않고 틱 훅만 호출합니다.
  * `UI.bindEvents(engine, onAction)` — DOM 클릭·터치 이벤트를 `onAction(domainAction)`으로 전달해 게임패드·키보드와 동일한 파이프라인으로 합류시킵니다.