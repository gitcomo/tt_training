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
    MAIN --> ENGINE["js/core/engine.js"]
    MAIN --> SC_IDX["js/scenarios/index.js"]

    UI --> SC_IDX
    ENGINE --> SC_IDX
    ENGINE --> RENDER["js/core/renderer.js"]
    ENGINE --> AUDIO["js/core/audio.js"]
    ENGINE --> SHOTS["js/core/shots.js"]
    ENGINE --> CFG["js/core/config.js"]

    RENDER --> SHOTS
    RENDER --> CFG
    SHOTS --> CFG

    SC_IDX --> SC_DBL["js/scenarios/doublesStep.js"]
    SC_IDX --> SC_SGL["js/scenarios/singlesCutDrive.js"]
    SC_IDX --> SC_FHBH["js/scenarios/fhBhFootwork.js"]
    SC_DBL --> SHOTS
    SC_DBL --> CFG
    SC_SGL --> SHOTS
    SC_SGL --> CFG
    SC_FHBH --> SHOTS
    SC_FHBH --> CFG

    subgraph Core["js/core/ (공용 엔진)"]
        ENGINE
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

* **의존성 규칙:** `scenarios/*.js`는 `engine.js`를 `import`하지 않고, 메서드 인자(`engine`)로 주입받아 순환 참조를 방지합니다.

---

## 2. 파일별 역할 및 수정 가이드

### 2-1. 코어 및 앱 파일

| 파일 | 역할 | 주요 Export / 구성 |
|---|---|---|
| `index.html` | DOM 뼈대, PWA 메타태그 | `#court`, `#btnTopspin`, `#btnBackspin`, `#btnReplay`, `#turnBadge`, `#shotBadge`, `#toggleBtn`, `#speedSelect`, `#blindCheck`, `#guideCheck`, `#soundCheck`, `#scenarioSelect` |
| `style.css` | 다크 테마 레이아웃·버튼 스타일 | `.wrap`(max 440px), `canvas`(5:8), `.swing-btn.pulse`, `.scenario-bar` |
| `sw.js` | 오프라인 PWA 캐시 | `CACHE_NAME`(`tt-sim-cache-v3`), `ASSETS` 프리캐시, Network-First fetch |
| `js/main.js` | 앱 진입점 | `UI`, `SimulationEngine` 초기화, Service Worker 등록 |
| `js/ui.js` | DOM 바인딩·입력 제어 | `UI` (`initScenarios`, `getOptions`, `syncWaiting`, `syncReplayButton`, `syncPlayButton`, `updateBadges`, `bindEvents`) |
| `js/core/config.js` | 물리 규격·좌표 매핑·3D 투영 | `CONFIG`, `Coord`(`visZToPhysZ`, `physZToVisZ`), `Camera`(`project`) |
| `js/core/shots.js` | 구질 데이터·궤적 계산 | `SHOTS`(8종), `ShotUtils`(`getSwingColor`, `getDisplayBallColor`, `getTargetZ`, `getOppZ`, `computeBallState`) |
| `js/core/audio.js` | Web Audio 효과음 | `AudioFX`(`beep`, `checkSegmentSounds`) |
| `js/core/renderer.js` | 캔버스 순수 렌더링 | `Renderer`(`renderFrame`, `drawTable`, `drawNet`, `drawUpperBody`, `drawSwingArc`, `drawBall`, `drawStartOverlay`, `drawCountdown`) |
| `js/core/engine.js` | 공통 상태·물리 세그먼트·루프 | `SimulationEngine`(`setScenario`, `startSegment`, `executeMySwing`, `replay`, `scheduleRestart`, `togglePlay`, `tick`) |
| `js/scenarios/index.js` | 시나리오 레지스트리 | `SCENARIOS` (`doublesStep`, `singlesCutDrive`, `fhBhFootwork`) |

### 2-2. 등록된 연습 시나리오 및 스펙 문서 (`docs/scenarios/`)

| Scenario ID | 코드 파일 | 스펙 문서 | 요약 |
|---|---|---|---|
| `doublesStep` | `js/scenarios/doublesStep.js` | [`doublesStep.md`](./docs/scenarios/doublesStep.md) | 복식 스텝 연습 (`hasPartner: true`), 선공 교대, 3단계 리플레이 |
| `singlesCutDrive` | `js/scenarios/singlesCutDrive.js` | [`singlesCutDrive.md`](./docs/scenarios/singlesCutDrive.md) | 단식 커트→드라이브 전환 (`hasPartner: false`), 루프 선제 후 반대 코스 블록 마무리 |
| `fhBhFootwork` | `js/scenarios/fhBhFootwork.js` | [`fhBhFootwork.md`](./docs/scenarios/fhBhFootwork.md) | 포핸드-백핸드 전환 스텝 (`hasPartner: false`), 5구 정규 패턴 후 불규칙 3코스 전환 |

### 2-3. 작업 유형별 필요 파일 빠른 참조
* **새 연습 시나리오 추가:** `js/scenarios/index.js` + 참고용 스펙 문서 1개 (`docs/scenarios/*.md`) + `sw.js` 캐시 목록 갱신
* **기존 시나리오 규칙·확률 수정:** 해당 `docs/scenarios/<id>.md` + `js/scenarios/<id>.js`
* **새 구질 추가 / 궤적·속도 튜닝:** `js/core/shots.js` (+ 필요 시 `js/core/config.js`)
* **화면 그래픽·시점·캐릭터 수정:** `js/core/renderer.js` (+ 시점 변경 시 `js/core/config.js`)
* **버튼·단축키·옵션 UI 추가:** `index.html`, `style.css`, `js/ui.js`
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