# Visual Tuning Reference (`js/core/renderer.js`)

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
| 상대 쪽 거리선 (`OPP_Z_*`) | `drawOppGuideLines` | `45` sky / `75` orange / `100` red, 선 `0.45`, 글자 `0.85`, 점선 `[5, 5]`, 두께 `1.4`, `10px` | 라벨 오프셋 `pL.x - 22`, `pL.y + 3` |
| 파트너 쪽 거리선 (`Z_*`) | `drawGuideLines` | `Z_45` `rgba(56,189,248)` / `Z_75` `rgba(251,146,60)` / `Z_100` `rgba(248,113,113)`, 선 `0.72`, 글자 `0.98`, 점선 `[7, 6]`, 두께 `1.8`, `11px` | 거리선 기울기(`angle`)에 맞춰 라벨 회전 |

---

## 4. 상체 실루엣·투명도·FH/BH 전환·러버 색상

| 항목 | 함수 | 현재 값 | 메모 |
| :--- | :--- | :--- | :--- |
| 상대방 스타일 (`opp`) | `renderFrame` | `alpha: 1.0`, `mirrorX: true`, `showBaseLine: false`, 상체 `#334155`, 머리 `#475569`, 선 `#94a3b8` | - |
| 파트너 스타일 (`partner`) | `renderFrame` | `alpha: 0.48`, `mirrorX: false`, `showBaseLine: true`, 상체 `#1e293b`, 머리 `#334155`, 선 `#94a3b8` | 바닥 기준선 `rgba(226, 232, 240, 0.9)` (`2`) |
| 라켓 불투명도 보정 | `drawUpperBody` | `Math.min(1, style.alpha + 0.3)` | 대기·백스윙·스윙 모두 동일 적용 (파트너 `0.78`) |
| 상체 기준 스케일 | `drawUpperBody` | `bodyH = Math.max(18, pBase.y - pHeadTop.y)`, `sc = bodyH / 92` | `CONFIG.UPPER_BODY_H_M` 연동 |
| 비대칭 사다리꼴 비율 | `drawUpperBody` | `baseL -46`, `baseR 28`, `topL -4`, `topR 32`, `topY -60` (`* sc`) | 선 두께 `1.6`, `lineJoin = 'round'` |
| 머리 원 비율 | `drawUpperBody` | `headX 33 * sc`, `headY -70 * sc`, `headR = Math.max(5, 20 * sc)` | 사다리꼴 뒤쪽에 먼저 그림 |
| 백핸드 영역 판별 | `drawUpperBody` | `isOpp ? actor.x > 1/6 : actor.x < -1/6` | 왼쪽 1/3 경계 기준 (상대는 거울 대칭) |
| FH↔BH 타점 보간 | `drawUpperBody` | `fhBlend = clamp((sideX - (-0.22)) / 0.10)`, 오프셋 `-60 * sc * fhBlend` | 경계 부근 급격한 이동 방지 |
| 러버 색상·반전 조건 | `drawUpperBody` | `#9ca3af`(회색) / `#e11d48`(빨강), `isBackhandActive = isBackhand && (isSwinging || Math.abs(dp) > 0.05)` | 대기(`dp === 0`)에서는 기본 러버색 유지 |

---

## 5. 스윙 궤적·지속시간

모든 좌표는 `sc`를 곱한 로컬 좌표 기준이며, `y = 0`이 신체 하한선(거리선 수평 정렬)입니다.

| 동작 | 함수 | 좌표 / 크기 / 회전 | 메모 |
| :--- | :--- | :--- | :--- |
| 스윙 기본 지속시간 | `drawUpperBody` | `swingAnim.dur \|\| 0.36` | `k = 1 - timer / dur` |
| 준비 자세 | `drawUpperBody` | `(48, -30)`, 반경 `(10, 10)`, 회전 `0` | `dp = 0` 기준 |
| 상향 백스윙 (`dp >= 0`) | `drawUpperBody` | `FH(66, 0)` / `BH(-24, 0)`, 반경 `(10+5*dp, 10-2*dp)`, 회전 `0.1*dp` | `dp = 1`일 때 `y = 0` |
| 하향 백스윙 (`dp < 0`) | `drawUpperBody` | `FH(58, -25)` / `BH(0, -25)`, 반경 `(10+3*u, 10-2.5*u)`, 회전 `0.35*u` | `u = -dp` |
| 블록 (`block`) | `drawSwingArc` | `startX: 0(BH) / 40(FH)`, `endX = startX + dirX * (12 + sin(t*π)*14)`, `by = -36`, 선 `4`, 타원 `(9, 12)`, 회전 `0.15*dirX` | `lightFactor = 0` |
| 백스핀 (`backspin`) | `drawSwingArc` | `sx: 0(BH) / 58(FH)`, `sy0 = -25` → `sy1 = -25 + 30*t`, 선 `4.5`, 타원 `(13, 7.5)`, 회전 `0.35 + 0.15*t` | FH·BH 높이·기울기 통일 |
| 탑스핀 (`topspin`) | `drawSwingArc` | `p0(-24\|66, 0)` → `p1(-12\|78, -42)` → `p2(26\|44, -64)`, 선 `4.5`, 타원 `(15-3*t, 8+2*t)`, 회전 `0.1 - 0.75*t` | 2차 베지어, FH·BH Y좌표 통일 |

---

## 6. 공·그림자·잔상·바운스링

| 요소 | 함수 | 현재 값 | 메모 |
| :--- | :--- | :--- | :--- |
| 바운스링 | `drawBounceRing` | 지속 `0.32s`, `rx = 0.018 + 0.055*k`, `rz = rx * (TABLE_W_M / TABLE_L_M)`, 선 `rgba(255,255,255,(1-k)*0.9)` (`2`), `steps = 18` | `age < 0` 또는 `> 0.32`이면 생략 |
| 공 그림자 투명도 | `drawBall` | 테이블 위 `Math.max(0.14, 0.52 - b.y * 0.75)` / 밖 `Math.max(0.08, 0.28 - b.y * 0.45)` | - |
| 공 그림자 크기 | `drawBall` | `shadowSize = Math.max(0.55, 1 - b.y * 0.75)`, 타원 `(8.0, 3.6) * sh.scale * shadowSize` | - |
| 공 원근 상한 | `drawBall` | `maxBallScale = Camera.project(0, CONFIG.Z_45, 0).scale` | 45·75·100선 기준 크기 일관성 유지 |
| 공 잔상 (`trail`) | `drawBall` | 투명도 `(i / len) * 0.55`, 두께 `(i / len) * 4.8` | 색상은 `trail[i].color` |
| 공 본체·대기 강조 | `drawBall` | 반경 `9`(대기) / `7`(비행) `* ballScale`, 채우기 `#facc15`(대기) / `#f8fafc`(비행), 테두리 `b.color` (`2.4`) | `state.waitingForInput` 기준 |

---

## 7. 오버레이 UI

| 화면 | 함수 | 현재 값 |
| :--- | :--- | :--- |
| 시작 안내 카드 | `drawStartOverlay` | `300×108`, `r=16`, 배경 `rgba(13, 18, 24, 0.72)`, 테두리 `rgba(56, 189, 248, 0.75)` (`2`), 제목 `#f8fafc` (`bold 20px`), 안내 `#38bdf8` (`bold 15px`) |
| 카운트다운 카드 | `drawCountdown` | `180×128`, `r=16`, 배경 `rgba(13, 18, 24, 0.72)`, 테두리 `rgba(250, 204, 21, 0.75)` (`2`), 숫자 `#facc15` (`bold 64px`), 보조 문구 `#cbd5e1` (`bold 16px`) |

---

## 8. 외부 파일 연동 시각 파라미터 색인

`renderer.js` 바깥에서 화면 체감에 영향을 주는 값들입니다.

| 파일 | 관련 항목 | 역할 |
| :--- | :--- | :--- |
| `js/core/config.js` | `Camera.project`, `fovDeg`, `pos`, `target`, `Z_45` / `Z_75` / `Z_100`, `OPP_Z_*`, `W` / `H`, `NET_H` / `NET_H_M`, `TABLE_W_M` / `TABLE_L_M` / `TABLE_H_M`, `UPPER_BODY_H_M` | 시야각·원근·테이블·거리선 기준 좌표 |
| `js/core/shots.js` | `SHOTS` 각 구질의 `color` | 공 테두리·잔상 색상 |
| `index.html` | `<select id="speedSelect">` (`value="0.4" selected`) | 초기 배속 기본값 (`0.4x 슬로우`) |
| `sw.js` | 캐시 대상 파일 목록·버전 | `renderer.js` 수정본 미반영 시 확인 |

---

## 9. 건드리면 안 되는 시각 불변 규칙 (Do-Not-Break)

* `renderFrame`의 **90° 회전 좌표계**(`translate(canvas.width, 0)` + `rotate(Math.PI / 2)`)를 전제로 모든 좌표가 계산됩니다.
* `maxBallScale`은 `CONFIG.Z_45` 지점 스케일로 상한 고정해 공의 근접 과대 표시를 막고 45·75·100선 크기 일관성을 유지합니다.
* `drawUpperBody`는 `lineAngle`로 신체 하한선(`y = 0`)을 거리선과 수평 정렬하므로, 스윙 Y좌표는 FH·BH 모두 `y = 0` 기준으로 맞춰야 높이가 일치합니다.
* `drawUpperBody`의 라켓 불투명도(`Math.min(1, style.alpha + 0.3)`)는 `if (isSwinging)` 분기 **위**에 두어 파트너가 스윙 순간 갑자기 투명해지지 않도록 유지합니다.
* `renderFrame`의 `b.z < 0.5` 기준 Z-order 분기(네트·파트너 앞/뒤 가림 처리)를 유지합니다.
* 파트너와 상대의 라켓 조명 방향(`lightSign = isOpp ? 1 : -1`)은 그라데이션 방향까지 자동으로 맞추므로 `drawRacketFace` 내부 Y축 부호만 따로 뒤집지 않습니다.

---

## 10. 변경 이력 및 체감 로그

| 날짜 | 변경 상수 / 항목 | 확인 배속·환경 | 체감 메모 |
| :--- | :--- | :--- | :--- |
| 2026-12-22 | `drawRacketFace` 신설 (`BRIGHT_STRENGTH = 0.68`, `DARK_STRENGTH = 0.55`, 그라데이션 `0.45 / 0.65`), `lightSign` 추가 (파트너 뒷면 반전) | `0.4x` / OLED | 구분이 잘 보이도록 강한 테스트 값으로 적용. 과하면 `0.35 / 0.30` → `0.15 / 0.14` 순으로 축소 예정 |
| 2026-12-22 | `drawUpperBody` 내 `ctx.globalAlpha = Math.min(1, style.alpha + 0.3)` 공통 위치 이동 | `0.4x` | 파트너 스윙 시 라켓이 `0.78 → 0.48`로 투명해지던 현상 수정 |
| 2026-12-22 | `index.html` `speedSelect` 기본값 `1.0` → `0.4` 변경 | 초기 실행 | 시작 시 슬로우 모션으로 스윙·음영 확인 용이 |