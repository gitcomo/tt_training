``` mermaid

flowchart TD
    HTML["index.html"] --> CSS["style.css"]
    HTML --> MAIN["js/main.js (진입점)"]

    MAIN --> UI["js/ui.js (DOM·이벤트)"]
    MAIN --> ENGINE["js/core/engine.js (시뮬레이션 엔진)"]
    MAIN --> SC_IDX["js/scenarios/index.js (시나리오 레지스트리)"]

    UI --> SC_IDX
    ENGINE --> SC_IDX
    ENGINE --> RENDER["js/core/renderer.js (캔버스 렌더링)"]
    ENGINE --> AUDIO["js/core/audio.js (Web Audio)"]
    ENGINE --> SHOTS["js/core/shots.js (구질·궤적)"]
    ENGINE --> CFG["js/core/config.js (규격·좌표·카메라)"]

    RENDER --> SHOTS
    RENDER --> CFG
    SHOTS --> CFG

    SC_IDX --> SC_DBL["js/scenarios/doublesStep.js (복식 스텝)"]
    SC_DBL --> SHOTS
    SC_DBL --> CFG

    subgraph Core["core/ (공용 엔진 - 변경 적음)"]
        ENGINE
        RENDER
        AUDIO
        SHOTS
        CFG
    end

    subgraph Scenarios["scenarios/ (연습 종목 - 확장 영역)"]
        SC_IDX
        SC_DBL
    end


```