# Visual Tuning Reference (js/core/renderer.js, js/core/config.js)

이 문서는 탁구 시뮬레이터의 **시각 파라미터 튜닝 기준과 현재 값**을 모아 둔 참조표입니다.
전체 모듈 구조·의존성은 [ARCHITECTURE.md](../ARCHITECTURE.md), 모듈 간 입출력 규약은 [contracts.md](./contracts.md), 실행 흐름은 [engine-lifecycle.md](./engine-lifecycle.md)를 참고하세요.

> **반영 확인 주의:** `renderer.js` 수정 후 화면에 변화가 없으면 **강력 새로고침**(Ctrl+Shift+R / Cmd+Shift+R) 또는 시크릿 창에서 확인하고, 오프라인 캐시(`sw.js`) 버전을 함께 확인합니다.

---

## 1. 라켓 조명·음영·그라데이션

천장 조명 기준으로 라켓 면이 위를 향할 때(열림)는 밝아지고, 아래를 향할 때(닫힘)는 어두워집니다.
상대방(`opp`)은 **타구면**, 파트너(`partner`)는 **라켓 뒷면**을 보므로 `lightSign`으로 부호를 반전합니다.

| 조정 항목 | 함수 | 코드 / 현재 값 | 올리면 / 내리면 | 메모 |
| :--- | :--- | :--- | :--- | :--- |
| 밝기(하이라이트) 강도 | `drawRacketFace` | `BRIGHT_STRENGTH = 0.68` | ↑ 더 밝음 / ↓ 덜 밝음 | `0.85` 초과 시 `Math.min(0.85, ...)` 상한도 함께 수정 |
| 어두움(음영) 강도 | `drawRacketFace` | `DARK_STRENGTH = 0.55` | ↑ 더 어두움 / ↓ 덜 어두움 | `0.85` 초과 시 `Math.min(0.85, ...)` 상한도 함께 수정 |
| 밝은 면 그라데이션 비율 | `drawRacketFace` | `BRIGHT_STRENGTH * 0.45` | `1.0` 쪽: 면 전체 균일 / `0.0` 쪽: 상단만 광택 | 같은 줄의 상한 `Math.min(0.45, ...)`도 함께 수정 |
| 어두운 면 그라데이션 비율 | `drawRacketFace` | `DARK_STRENGTH * 0.65` | `1.0` 쪽: 면 전체 균일 / `0.0` 쪽: 하단만 그림자 | 같은 줄의 상한 `Math.min(0.65, ...)`도 함께 수정 |
| 백스윙 명암 계수 | `drawUpperBody` | `-0.85 * dp * lightSign` / `0.85 * u * lightSign` | ↓ 준비 동작은 은은하게, 스윙 때만 대비 강조 | `0.85`는 백스윙 최대치(`dp = ±1`) 기준 |
| 백스핀 스윙 명암 계수 | `drawSwingArc` | `(0.75 + 0.25 * t) * lightSign` | 앞 숫자: 시작 강도 / 뒤 숫자: 끝까지 증가폭 | `block`은 `0` 고정 (중립) |
| 탑스핀 스윙 명암 계수 | `drawSwingArc` | `-(0.6 + 0.4 * t) * lightSign` | 앞 숫자: 시작 강도 / 뒤 숫자: 끝까지 증가폭 | 부호 반전 금지 (`lightSign`으로 자동 처리) |
| 앞면/뒷면 시점 반전 | `drawUpperBody` | `lightSign = isOpp ? 1 : -1` | 상대(`+1`) 타구면 / 파트너(`-1`) 뒷면 | 시점 변경 시에만 수정 |
| 라켓 최소 반경 보정 | `drawRacketFace` | `safeRx = Math.max(4, rx)`, `safeRy = Math.max(3.5, ry)` | 원거리에서 라켓이 사라지는 현상 방지 | - |

---

## 2. 훈련 단계별 프리셋 (과적합 방지 기준)

라켓 음영·가이드선·잔상이 지나치게 뚜렷하면 실제 스윙 궤적 대신 **인공 단서**에 의존하게 됩니다. 추후 UI 토글 도입 시에도 아래 묶음을 기준으로 사용합니다.

| 단계 | `BRIGHT_STRENGTH` / `DARK_STRENGTH` | 가이드선 | 잔상 최대 투명도 (`trail`) | 대기 공 강조 | 용도 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **강함 (현재 테스트)** | `0.68` / `0.55` | ON | `0.55` | ON (`#facc15`) | 상·하향 구분·부호 방향 검증 |
| **중간 (반복 훈련)** | `0.35` / `0.30` | 선택 | `0.30~0.35` | ON | 빨강·회색 원색을 유지하며 각도 보조 |
| **미세 (실전 적응)** | `0.15` / `0.14` (또는 `0`) | OFF | 최소화 (또는 OFF) | 선택 | `1.0x` 기준 실루엣·궤적 독해 훈련 |

---

## 3. 배경·테이블·네트·거리선

OLED 어두운 바닥 환경 기준으로 공·라켓·거리선의 대비를 맞춘 값입니다.

| 요소 | 함수 | 현재 값 | 메모 |
| :--- | :--- | :--- | :--- |
| 벽·바닥 경계 | `drawRoomBackground` | `horizonY = 42`, 경계선 `rgba(148, 163, 184, 0.18)` (`lineWidth = 2`) | - |
| 벽 그라데이션 | `drawRoomBackground` | `#182230` → `#1e293b` | - |
| 바닥 그라데이션 | `drawRoomBackground` | `#141c26` → `#0c1118` | OLED 시인성·눈 피로 조정 지점 |
| 테이블 상판 | `drawTable` | `#1d4ed8` → `#1e56b8` (`0.55`) → `#1a49a3` | 외곽선 `#f8fafc` (`2.4`), 중앙선 `rgba(255, 255, 255, 0.78)` (`1.5`) |
| 테이블 측면·전면 테두리 | `drawTable` | `rimH = -0.032`, 측면 `#64748b`, 전면 `#94a3b8` | - |
| 테이블 하부 프레임·다리 | `drawTable` | 몸체 `#5c1419`, 다리 `#7f1d1d` (`[-0.41, -0.29]`, `[0.28, 0.41]`) | 몸체 `z = 0.96`, 다리 `z = 0.97` |
| 네트 면·격자 | `drawNet` | 면 `rgba(15, 23, 42, 0.32)`, 격자 `rgba(226, 232, 240, 0.28)` (`lineWidth = 1`) | 가로 3줄, 세로 `i = -5..5` (`0.1` 간격) |
| 네트 상단 테이프·기둥 | `drawNet` | 상단 `#f8fafc` (`2.4`), 기둥 `#0f172a` (`3.5`) | 위치 `z = 0.5`, `x = -0.55..0.55` |
| 상대 쪽 거리선 (`OPP_Z_*`) | `drawOppGuideLines` | `전진` sky / `중전진` orange / `중진` red, 선 `0.45`, 글자 `0.85`, 점선 `[5, 5]`, 두께 `1.4`, `10px` | 라벨 오프셋 `pL.x - 22`, `pL.y + 3` |
| 파트너 쪽 거리선 (`Z_*`) | `drawGuideLines` | `Z_CLOSE` `rgba(56,189,248)` / `Z_HALF_MID` `rgba(251,146,60)` / `Z_MID` `rgba(248,113,113)`, 선 `0.72`, 글자 `0.98`, 점선 `[7, 6]`, 두께 `1.8`, `11px` | 거리선 기울기(`angle`)에 맞춰 라벨 회전 |

---

## 4. 3D 상체 모델·실루엣·FH/BH 전환·러버 색상

상체·머리·포핸드 라켓 기준점은 성인 실측 비례(`TORSO_MODEL`)를 대표 카메라 시야각(`refX`, `oppRefX`)으로 최초 1회 3D 투영·캐싱(`getTorsoProfile`)해 재사용합니다.

### 4-1. 스타일·스케일·타점 연동

| 항목 | 함수 / 객체 | 현재 값 | 메모 |
| :--- | :--- | :--- | :--- |
| 상대방 스타일 (`opp`) | `renderFrame` | `alpha: 1.0`, `mirrorX: true`, `showBaseLine: false`, 상체 `#334155`, 머리 `#475569`, 선 `#94a3b8` | 앞모습: 사다리꼴 먼저 그린 뒤 머리를 위에 그림 |
| 파트너 스타일 (`partner`) | `renderFrame` | `alpha: 0.48`, `mirrorX: false`, `showBaseLine: true`, 상체 `#1e293b`, 머리 `#334155`, 선 `#94a3b8` | 뒷모습: 머리를 먼저 그려 상체 뒤쪽에 걸침, 바닥 기준선 `rgba(226, 232, 240, 0.9)` (`2`) |
| 라켓 불투명도 보정 | `drawUpperBody` | `Math.min(1, style.alpha + 0.3)` | 대기·백스윙·스윙 모두 동일 적용 (파트너 `0.78`) |
| 상체 기준 스케일 | `drawUpperBody` | `bodyH = Math.max(18, pBase.y - pHeadTop.y)`, `sc = bodyH / 92` | `CONFIG.UPPER_BODY_H_M` 연동 |
| 3D 상체 실측 비례 | `TORSO_MODEL` | `waistW: 0.34`, `neckW: 0.21`, `torsoLen: 0.48`, `leanDeg: 42`, `headRadius: 0.10`, `headOffset: 0.135` | 단위: m / deg, 선 두께 `1.6`, `lineJoin = 'round'` |
| 상체 크기 배율·기준 시야각 | `TORSO_MODEL` | `partnerScale: 1.30`, `oppScale: 1.35`, `refX: -0.36`, `oppRefX: -0.5`, `refZ: null` | `refZ: null`이면 `CONFIG.Z_HALF_MID` (`opp`는 `OPP_Z_HALF_MID`) 사용 |
| 백핸드 영역 판별 | `drawUpperBody` | `isOpp ? actor.x > 1/6 : actor.x < -1/6` | 왼쪽 1/3 경계 기준 (상대는 거울 대칭) |
| FH↔BH 타점 보간 | `drawUpperBody` | `fhBlend = clamp((sideX - (-0.22)) / 0.10)`, 오프셋 `-prof.topspinFH.hit.x * sc * fhBlend` | 3D 상향 타격점(`hit.x`)과 자동 동기화 |
| 러버 색상·반전 조건 | `drawUpperBody` | `#9ca3af`(회색) / `#e11d48`(빨강), `isBackhandActive = isBackhand && (isSwinging || Math.abs(dp) > 0.05)` | 대기(`dp === 0`)에서는 기본 러버색 유지 |

### 4-2. 머리 위치 미세 조절 가이드 (`getTorsoProfile`)

| 조절 항목 | 위치 / 현재 값 | 변경 시 효과 |
| :--- | :--- | :--- |
| 목~머리 전체 거리 | `TORSO_MODEL.headOffset: 0.135` | 줄이면 상체 쪽으로 바짝 붙고, 키우면 목에서 더 떨어짐 |
| 파트너 머리 숙임 정도 | `headRad = isOpp ? rad : rad * 0.6` | `0.6`을 키울수록(예: `0.8 ~ 1.0`) 테이블 쪽(`-z`)으로 더 숙여지고 높이가 낮아짐 |
| 상대방 머리 높이(겹침) | `headY`의 `(isOpp ? 0.75 : 1)` | `0.75`를 낮출수록(예: `0.4 ~ 0.5`) 머리가 내려와 상체와 더 겹침, `1.0`으로 올리면 위로 뜸 |
| 머리 좌우 미세 이동 | `toLocal(refX, headZ, headY)` | `refX` 대신 `refX + 0.03`처럼 소폭 가감하면 좌우 치우침 보정 가능 |

> **조절 팁**
> - 머리가 전반적으로 너무 떠 보이거나 붙어 보이면 `headOffset`만 `0.01 ~ 0.02` 단위로 먼저 조절합니다.
> - 파트너·상대방 중 한쪽만 안 맞을 때는 `headY`의 `0.75`나 `headRad`의 `0.6`만 건드리면 다른 쪽에 영향을 주지 않고 따로 맞출 수 있습니다.

---

## 5. 스윙 궤적·지속시간

포핸드(FH) 기본자세·상향·하향 스윙은 `getTorsoProfile`에서 **3D 신체 기준 좌표**로 투영한 값을 사용하며, 백핸드(BH)·블록은 `sc`를 곱한 로컬 좌표(`y = 0`이 신체 하한선)를 사용합니다.

### 5-1. 3D 포핸드(FH) 라켓 위치 규칙 (`getTorsoProfile`)

| 동작 / 포인트 | 프로필 키 | X (좌우) | Y (높이) | Z (전후) | 메모 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **기본자세 라켓** | `readyRacket` | 허리라인 오른쪽 끝 (`+halfWaistX`) | 목라인과 허리라인 중간 (`neckY * 0.5`) | 목라인 (`neckZ`) | 대기 자세(`dp = 0`) 기준점 |
| **상향 백스윙** | `topspinFH.p0` | 허리 오른쪽 끝선 + 허리폭 `1/3` | 허리라인 (`0`) | 허리라인 (`refZ`) | `dp = +1` 끝점 및 탑스핀 시작점 |
| **상향 포워드 스윙** | `topspinFH.p2` | 목라인 중간 (`refX`) | 목라인 (`neckY`) | 목라인 + 목라인 폭 (`neckLenM`) | 탑스핀 종료점 |
| **상향 타격점** | `topspinFH.hit` | `p0`·`p2` 중점 + 바깥 볼록(`halfWaistX * 0.55`) | `p0`·`p2` 중점 | `p0`·`p2` 중점 | 호선의 중간점 (`t = 0.5` 통과하도록 `p1` 역산), FH 몸통 오프셋 기준 |
| **하향 백스윙** | `backspinFH.p0` | 준비자세 + 허리폭 `1/4` | 준비자세 - 상체 길이 `1/6` | 목라인과 허리라인 중간 | `dp = -1` 끝점 및 백스핀 시작점 |
| **하향 포워드 스윙** | `backspinFH.p2` | 백스윙과 동일 (`bsDownX`) | 허리라인 + 라켓 폭 (`10` / `racketW`) | 백스윙 + 목라인 폭 (`neckLenM`) | 백스핀 종료점 (`p0 → p2` 직선 보간) |

### 5-2. 동작별 크기·회전·로컬(BH/블록) 좌표

| 동작 | 함수 | 좌표 / 크기 / 회전 | 메모 |
| :--- | :--- | :--- | :--- |
| 스윙 기본 지속시간 | `drawUpperBody` | `swingAnim.dur \|\| 0.36` | `k = 1 - timer / dur` |
| 준비 자세 | `drawUpperBody` | `prof.readyRacket`, 반경 `(10, 10)`, 회전 `0` | `dp = 0` 기준 |
| 상향 백스윙 (`dp >= 0`) | `drawUpperBody` | `FH(prof.topspinFH.p0)` / `BH(-24, 0)`, 반경 `(10+5*dp, 10-2*dp)`, 회전 `0.1*dp` | `readyRacket`에서 선형 보간 |
| 하향 백스윙 (`dp < 0`) | `drawUpperBody` | `FH(prof.backspinFH.p0)` / `BH(0, -25)`, 반경 `(10+3*u, 10-2.5*u)`, 회전 `0.35*u` | `u = -dp`, `readyRacket`에서 선형 보간 |
| 블록 (`block`) | `drawSwingArc` | `startX: 0(BH) / 40(FH)`, `endX = startX + dirX * (12 + sin(t*π)*14)`, `by = -36`, 선 `4`, 타원 `(9, 12)`, 회전 `0.15*dirX` | `lightFactor = 0` |
| 백스핀 (`backspin`) | `drawSwingArc` | `FH(backspinFH.p0 → p2)` / `BH(x=0, y=-25 → +30*t)`, 선 `4.5`, 타원 `(13, 7.5)`, 회전 `0.35 + 0.15*t` | FH 3D 직선 보간, BH 로컬 유지 |
| 탑스핀 (`topspin`) | `drawSwingArc` | `FH(topspinFH.p0 → p1 → p2)` /

## 6. 공·타격 강조·잔상·그림자 (`js/core/config.js`, `js/core/renderer.js`)

| 항목 | 위치 | 현재 값 | 올리면 / 내리면 | 메모 |
| :--- | :--- | :--- | :--- | :--- |
| 공 기본 반지름 | `CONFIG.BALL_BASE_RADIUS` (`config.js`) | `7` | ↑ 전체 랠리 공 크기 확대 | 입력 대기(`waitingForInput`) 시 `+2` 적용 |
| 타격 지점 확대 배율 | `CONFIG.BALL_HIT_SCALE_BONUS` (`config.js`) | `1.5` | `1.0`: 2배 / `1.5`: 2.5배 / `2.0`: 3배 | `baseRadius * (1 + hitRatio * BALL_HIT_SCALE_BONUS) * ballScale` |
| 공 최대 원근 스케일 | `drawBall` (`renderer.js`) | `Camera.project(0, CONFIG.Z_CLOSE, 0).scale` | 전진선(`Z_CLOSE`) 이후 과도한 원근 확대 상한 | - |
| 타격 구간 색상 보간 | `drawBall` (`renderer.js`) | `#f8fafc` → `#ff1e1e` (`hitRatio`) | `hitRatio > 0`일 때 내부 채우기 보간 | 외곽선 `b.color`, `lineWidth = 2.4` |
| 잔상 (`trail`) | `drawBall` (`renderer.js`) | 최대 투명도 `0.55`, 최대 두께 `4.8` | ↓ 잔상 의존도 감소 | 2번 프리셋과 연동 |
| 바운스 링 | `drawBounceRing` (`renderer.js`) | 지속 `0.32s`, `rx = 0.018 + 0.055 * k` | - | `lineWidth = 2` |