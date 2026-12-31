# 탁구 랠리 스텝·구질 시뮬레이터 — Architecture Guide

> **AI 협업용 컨텍스트 문서**
> 번들러 없는 순수 ES Modules(`type="module"`) + HTML5 Canvas + PWA 구조입니다.
> 요청 내용에 따라 아래 모듈 역할표와 인터페이스를 참고해 필요한 파일만 선별 요청·수정합니다.
> 개별 연습의 전술 흐름·확률·상태 전이는 `docs/scenarios/*.md`를 참조합니다.

---

## 1. 디렉토리 구조 및 모듈 의존성 (DAG)

```mermaid
flowchart TD
    HTML["index.html"] --> CSS["style.css"]
    HTML --> MAIN["js/main.js"]
    HTML -.-> SW["sw.js (PWA 캐시)"]

    MAIN --> UI["js/ui.js"]
    MAIN --> INPUT["js/input/index.js"]
    MAIN --> ENGINE["js/core/engine.js"]
    MAIN --> PLAYERS["js/core/players.js"]
    MAIN --> SC_IDX["js/scenarios/index.js"]

    UI --> SC_IDX
    UI --> PLAYERS
    ENGINE --> SC_IDX
    ENGINE --> PLAYERS
    ENGINE --> RENDER["js/core/renderer.js"]
    ENGINE --> AUDIO["js/core/audio.js"]
    ENGINE --> SHOTS["js/core/shots.js"]
    ENGINE --> CFG["js/core/config.js"]

    PLAYERS -.-> PJSON["players.json"]
    RENDER --> SHOTS
    RENDER --> CFG
    SHOTS --> CFG

    INPUT --> IN_BIND["js/input/bindings.js"]
    INPUT --> IN_GP["js/input/gamepadSource.js"]
    INPUT --> IN_KB["js/input/keyboardSource.js"]
    INPUT --> IN_GEST["js/input/gestureInterpreter.js"]

    SC_IDX --> SC_DBL["js/scenarios/doublesStep.js"]
    SC_IDX --> SC_SGL["js/scenarios/singlesCutDrive.js"]
    SC_IDX --> SC_FHBH["js/scenarios/fhBhFootwork.js"]
    SC_DBL --> SHOTS
    SC_DBL --> CFG
    SC_DBL --> PLAYERS
    SC_SGL --> SHOTS
    SC_SGL --> CFG
    SC_FHBH --> SHOTS
    SC_FHBH --> CFG

    subgraph Input["js/input/ (3계층 입력 파이프라인)"]
        INPUT
        IN_BIND
        IN_GP
        IN_KB
        IN_GEST
    end

    subgraph Core["js/core/ (공용 엔진)"]
        ENGINE
        PLAYERS
        RENDER
        AUDIO
        SHOTS
        CFG
    end

    subgraph Scenarios["js/scenarios/ (연습 종목)"]
        SC_IDX
        SC_DBL
        SC_SGL
        SC_FHBH
    end
```

* **의존성 규칙:**
  * `scenarios/*.js`는 `engine.js`를 `import`하지 않고, 메서드 인자(`engine`)로 주입받아 순환 참조를 방지합니다.
  * `js/core/*`는 브라우저 입력 API(`navigator.getGamepads`, `KeyboardEvent`)를 직접 참조하지 않습니다. 입력 폴링은 `main.js`가 `engine`의 `onBeforeTick(nowMs)` 훅을 통해 `input.poll(nowMs)`로 주입합니다.
  * 선수 성향 데이터는 루트 `players.json`에 분리하고, 런타임 조회·저장은 `js/core/players.js`(`PlayerStore`)가 단일 창구로 담당합니다.

---

## 2. 파일별 역할 및 수정 가이드

### 2-1. 코어·데이터·입력·앱 파일

| 파일 | 역할 | 주요 Export / 구성 |
|---|---|---|
| `index.html` | DOM 뼈대, PWA 메타태그 | `#court`, `#btnTopspin`, `#btnFlat`, `#btnBackspin`, `#btnReplay`, `#turnBadge`, `#shotBadge`, `#toggleBtn`, `#speedSelect`, `#blindCheck`, `#guideCheck`, `#soundCheck`, `#scenarioSelect`, `#btnScenarioSettings`, `#scenarioSettingsModal` |
| `style.css` | 다크 테마 레이아웃·버튼·모달 스타일 | `.wrap`(max 440px), `canvas`(5:8), `.swing-btn.pulse`, `.swing-btn.flat.armed`, `.badge.miss`, `button.util:disabled`, `.scenario-bar`, `.settings-btn`, `.settings-modal`, `.player-slot` |
| `players.json` | 선수별 구질 대응 성향 데이터 | `version`, `defaultPlayerId`, `players[]` (`id`, `name`, `summary`, `responses`, `fallback`) |
| `sw.js` | 오프라인 PWA 캐시 | `CACHE_NAME`(`tt-sim-cache-v5`), `ASSETS` 프리캐시(`players.json`, `js/core/players.js`, `js/input/*.js` 포함), Network-First fetch |
| `js/main.js` | 앱 진입점·모듈 조립 | `PlayerStore.load()` 비동기 부팅, `UI`·`InputManager`·`SimulationEngine` 초기화, 설정 팝업 오픈 시 입력 폴링/액션 차단, Service Worker 등록 |
| `js/ui.js` | DOM 표시·옵션·설정 팝업·클릭 바인딩 | `UI` (`initScenarios`, `applyScenarioConfig`, `getOptions`, `syncWaiting`, `syncBlockArmed`, `syncReplayButton`, `syncPlayButton`, `updateBadges`, `isSettingsOpen`, `openScenarioSettings`, `closeScenarioSettings`, `bindEvents`) |
| `js/input/index.js` | 입력 파사드·3계층 액션 매핑 | `createInputManager` (`poll`, `dispatchAction`, `destroy`) |
| `js/input/bindings.js` | 기기·제스처·액션 매핑 테이블 | `KEYBOARD_BINDINGS`, `GAMEPAD_BINDINGS` (8BitDo Micro D 모드), `ACTION_BINDINGS` |
| `js/input/gamepadSource.js` | 1계층: 게임패드 rAF 폴링 | `createGamepadSource` (`poll`, `reset`, `destroy`), `blur`/`visibilitychange` 키 고착 방지 |
| `js/input/keyboardSource.js` | 1계층: 키보드 이벤트 수집 | `createKeyboardSource` (`reset`, `destroy`), `e.repeat` 및 폼 입력 포커스 차단 |
| `js/input/gestureInterpreter.js` | 2계층: 제스처 해석기 | `createGestureInterpreter` (`handleEvent`, `update`, `reset`), `tsMs` 기반 디바운스(추후 롱프레스·더블탭 확장 지점) |
| `js/core/config.js` | 물리 규격·좌표 매핑·3D 투영 | `CONFIG`(`Z_MID`, `BALL_BASE_RADIUS`, `BALL_HIT_SCALE_BONUS`, `TIMING_WINDOW_M`, `MISS_Z_M`, `FLOOR_Y`, `AIR_DRAG_PRE/POST`), `Coord`(`visZToPhysZ`, `physZToVisZ`), `Camera`(`project`, 내 쪽 `z > 1.0` 좌우 깊이 보정) |
| `js/core/shots.js` | 구질 데이터·궤적 계산 | `SHOTS`(8종), `ShotUtils`(`getSwingColor`, `getDisplayBallColor`, `getTargetZ`, `getOppZ`, `lerpHexColor`, `isInHitWindow`, `applyDragU`, `computeBallState`) |
| `js/core/players.js` | 선수 프로필 저장소·구질 추첨 | `PlayerStore`(`load`, `getAll`, `getById`, `getDefaultPlayer`, `getSlotsForScenario`, `getScenarioAssignments`, `setScenarioAssignments`, `getPlayerForRole`, `resolveShot`), `ROLE_LABELS`, `localStorage` 영속화 |
| `js/core/audio.js` | Web Audio 효과음 | `AudioFX`(`beep`, `checkSegmentSounds`) |
| `js/core/renderer.js` | 캔버스 순수 렌더링 | `Renderer`(`renderFrame`, `drawTable`, `drawNet`, `drawUpperBody`, `drawSwingArc`, `drawBall`, `drawStartOverlay`, `drawCountdown`) |
| `js/core/engine.js` | 공통 상태·물리 세그먼트·루프 | `SimulationEngine`(`setScenario`, `getPlayer`, `startSegment`, `triggerMiss`, `executeMySwing`, `replay`, `scheduleRestart`, `togglePlay`, `tick`, `onBeforeTick` 훅) |
| `js/scenarios/index.js` | 시나리오 레지스트리 | `SCENARIOS` (`doublesStep`, `singlesCutDrive`, `fhBhFootwork`) |

### 2-2. 등록된 연습 시나리오 및 스펙 문서 (`docs/scenarios/`)

| Scenario ID | 코드 파일 | 스펙 문서 | 요약 |
|---|---|---|---|
| `doublesStep` | `js/scenarios/doublesStep.js` | [`doublesStep.md`](./docs/scenarios/doublesStep.md) | 복식 스텝 연습 (`hasPartner: true`, `playerSlots: ['partner', 'opponent']`), 선공 교대, 3단계 리플레이 |
| `singlesCutDrive` | `js/scenarios/singlesCutDrive.js` | [`singlesCutDrive.md`](./docs/scenarios/singlesCutDrive.md) | 단식 커트→드라이브 전환 (`hasPartner: false`), 루프 선제 후 반대 코스 블록 마무리 |
| `fhBhFootwork` | `js/scenarios/fhBhFootwork.js` | [`fhBhFootwork.md`](./docs/scenarios/fhBhFootwork.md) | 포핸드-백핸드 전환 스텝 (`hasPartner: false`), 5구 정규 패턴 후 불규칙 3코스 전환 |

### 2-3. 작업 유형별 필요 파일 빠른 참조
* **선수 성향 추가·확률 수정:** `players.json` (로직/저장 구조 변경 시 `js/core/players.js`)
* **새 연습 시나리오 추가:** `js/scenarios/index.js` + 참고용 스펙 문서 1개 (`docs/scenarios/*.md`) + `sw.js` 캐시 목록 갱신
* **기존 시나리오 규칙·확률 수정:** 해당 `docs/scenarios/<id>.md` + `js/scenarios/<id>.js`
* **새 구질 추가 / 궤적·속도 튜닝:** `js/core/shots.js` (+ 필요 시 `js/core/config.js`)
* **화면 그래픽·시점·캐릭터 수정:** `js/core/renderer.js` (+ 시점 변경 시 `js/core/config.js`)
* **게임패드(8BitDo)·키보드 매핑 변경:** `js/input/bindings.js`
* **롱프레스·더블탭·디바운스 추가:** `js/input/gestureInterpreter.js` + `js/input/bindings.js`
* **버튼·옵션·설정 팝업 UI 추가:** `index.html`, `style.css`, `js/ui.js` (+ 새 액션 추가 시 `js/main.js`)
* **초기 대기 / 카운트다운 / 루프 흐름 변경:** `js/core/engine.js`

---

## 세부 문서 목차
- 엔진 상태·생명주기: [engine-lifecycle.md](./core-spec/engine-lifecycle.md)
- 공용 인터페이스 계약: [contracts.md](./core-spec/contracts.md)
- 시각 파라미터·라켓 조명·프리셋·불변 규칙 참조표: [docs/visual-tuning.md](visual-tuning.md)

## 연습 시나리오 스펙
| Scenario ID | 코드 파일 | 스펙 문서 |
|---|---|---|
| `doublesStep` | `js/scenarios/doublesStep.js` | [doublesStep.md](./docs/scenarios/doublesStep.md) |
| `singlesCutDrive` | `js/scenarios/singlesCutDrive.js` | [singlesCutDrive.md](./docs/scenarios/singlesCutDrive.md) |
| `fhBhFootwork` | `js/scenarios/fhBhFootwork.js` | [fhBhFootwork.md](./docs/scenarios/fhBhFootwork.md) |