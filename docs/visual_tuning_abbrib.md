# Visual Tuning Reference (`renderer.js`)

표기의 `[원본]`은 첨부된 `renderer.js`에 있는 값이고, `[수정안]`은 라켓 조명·불투명도 패치로 추가·이동하는 코드 기준 값입니다.

---

## 1. 라켓 조명·음영·그라데이션 `[수정안]`

천장 조명 기준으로 라켓 면이 위를 향할 때(열림)는 밝아지고, 아래를 향할 때(닫힘)는 어두워집니다.
상대방(`opp`)은 타구면, 파트너(`partner`)는 뒷면을 보므로 `lightSign`으로 부호를 반전합니다.

| 조정 항목 | 함수 | 코드 / 값 | 올리면 / 내리면 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| 밝기(하이라이트) 강도 | `drawRacketFace` | `BRIGHT_STRENGTH = 0.68` | ↑ 더 밝음 / ↓ 덜 밝음 | `0.85` 초과 시 `Math.min(0.85, ...)` 상한도 함께 수정 |
| 어두움(음영) 강도 | `drawRacketFace` | `DARK_STRENGTH = 0.55` | ↑ 더 어두움 / ↓ 덜 어두움 | `0.85` 초과 시 `Math.min(0.85, ...)` 상한도 함께 수정 |
| 밝은 면 그라데이션 비율 | `drawRacketFace` | `BRIGHT_STRENGTH * 0.45` | `1.0` 쪽: 면 전체 균일 / `0.0` 쪽: 상단(`-safeRy`)만 광택 | 상한 `Math.min(0.45, ...)`도 목표 비율 이상으로 함께 수정 |
| 어두운 면 그라데이션 비율 | `drawRacketFace` | `DARK_STRENGTH * 0.65` | `1.0` 쪽: 면 전체 균일 / `0.0` 쪽: 하단(`safeRy`)만 그림자 | 상한 `Math.min(0.65, ...)`도 목표 비율 이상으로 함께 수정 |
| 조명 적용 임계치 | `drawRacketFace` | `Math.abs(lightFactor) > 0.01` | 이 값 이하이면 오버레이 생략 | `block` 스윙(`lightFactor = 0`)은 미적용 |
| 백스윙 명암 계수 | `drawUpperBody` | `-0.85 * dp * lightSign` (`dp >= 0`) / `0.85 * u * lightSign` (`dp < 0`, `u = -dp`) | ↓ 준비 동작은 약하게, 스윙 때만 대비 강조 | `dp = ±1`이 백스윙 최대치 |
| 백스핀 스윙 명암 계수 | `drawSwingArc` | `(0.75 + 0.25 * t) * lightSign` | 앞 숫자: 시작 강도 / 뒤 숫자: 진행(`t`)에 따른 증가폭 | 상대방 밝음 / 파트너 어두움 |
| 탑스핀 스윙 명암 계수 | `drawSwingArc` | `-(0.6 + 0.4 * t) * lightSign` | 앞 숫자: 시작 강도 / 뒤 숫자: 진행(`t`)에 따른 증가폭 | 상대방 어두움 / 파트너 밝음 |
| 앞면/뒷면 시점 부호 | `drawUpperBody` | `lightSign = isOpp ? 1 : -1` | 상대 `+1` / 파트너 `-1` | 그라데이션 방향도 `lightFactor` 부호를 따라 전환 |
| 라켓 최소 반경 보정 | `drawRacketFace` | `safeRx = Math.max(4, rx)`, `safeRy = Math.max(3.5, ry)` | 원거리 축소 하한 고정 | `[원본]` 대기 라켓의 `Math.max(4, rRx)`, `Math.max(3.5, rRy)` 기준 재사용 |

---

## 2. 배경·테이블·네트·거리선 `[원본]`

| 요소 | 함수 | 현재 값 | 비고 |
| :--- | :--- | :--- | :--- |
| 벽·바닥 경계 | `drawRoomBackground` | `horizonY = 42`, 선 `rgba(148, 163, 184, 0.18)` (`lineWidth = 2`) | `x: 0..CONFIG.W` |
| 벽 그라데이션 | `drawRoomBackground` | `#182230` (`0`) → `#1e293b` (`1`) | `y: 0..horizonY` |
| 바닥 그라데이션 | `drawRoomBackground` | `#141c26` (`0`) → `#0c1118` (`1`) | `y: horizonY..CONFIG.H` |
| 테이블 상판 | `drawTable` | `#1d4ed8` (`0`) → `#1e56b8` (`0.55`) → `#1a49a3` (`1`) | 외곽선 `#f8fafc` (`2.4`), 중앙선 `rgba(255, 255, 255, 0.78)` (`1.5`) |
| 테이블 측면·전면 테두리 | `drawTable` | `rimH = -0.032`, 측면 `#64748b`, 전면 `#94a3b8` | `x = -0.5` 측면, `z = 1` 전면 |
| 테이블 하부 몸체·다리 | `drawTable` | 몸체 `#5c1419` (`x: -0.40..0.40`, `z = 0.96`), 다리 `#7f1d1d` (`[-0.41, -0.29]`, `[0.28, 0.41]`, `z = 0.97`) | `floorY = -(CONFIG.TABLE_H_M / CONFIG.NET_H_M) * CONFIG.NET_H` |
| 네트 면·격자 | `drawNet` | 면 `rgba(15, 23, 42, 0.32)`, 격자 `rgba(226, 232, 240, 0.28)` (`lineWidth = 1`) | 가로 3줄(`i = 1..3`), 세로 11줄(`i = -5..5`, `0.1` 간격), `z = 0.5`, `x: -0.55..0.55` |
| 네트 상단·기둥 | `drawNet` | 상단 `#f8fafc` (`2.4`), 기둥 `#0f172a` (`3.5`) | 기둥 y범위: 바닥 `+3` ~ 상단 `-2` |
| 상대 쪽 거리선 | `drawOppGuideLines` | `OPP_Z_CLOSE` `rgba(56, 189, 248)` / `OPP_Z_HALF_MID` `rgba(251, 146, 60)` / `OPP_Z_MID` `rgba(248, 113, 113)`, 선 `0.45`, 글자 `0.85`, 점선 `[5, 5]`, 두께 `1.4`, `bold 10px sans-serif` | 라벨 `전진` / `중전진` / `중진`, 오프셋 `(pL.x - 22, pL.y + 3)`, `x: -0.54..0.54` |
| 파트너 쪽 거리선 | `drawGuideLines` | `Z_CLOSE` `rgba(56, 189, 248)` / `Z_HALF_MID` `rgba(251, 146, 60)` / `Z_MID` `rgba(248, 113, 113)`, 선 `0.72`, 글자 `0.98`, 점선 `[7, 6]`, 두께 `1.8`, `bold 11px sans-serif` | 라벨을 선 기울기(`angle`)만큼 회전, `pL.x < 10`이면 `lx = 12` 보정 |

---

## 3. 상체 실루엣·투명도·FH/BH 전환·러버 색상

| 항목 | 함수 | 현재 값 | 구분 | 비고 |
| :--- | :--- | :--- | :---: | :--- |
| 상대방(`opp`) 스타일 | `renderFrame` | `alpha: 1.0`, `mirrorX: true`, `showBaseLine: false`, 상체 `#334155`, 머리 `#475569`, 선 `#94a3b8` | `[원본]` | - |
| 파트너(`partner`) 스타일 | `renderFrame` | `alpha: 0.48`, `mirrorX: false`, `showBaseLine: true`, 상체 `#1e293b`, 머리 `#334155`, 선 `#94a3b8` | `[원본]` | 바닥 기준선 `rgba(226, 232, 240, 0.9)` (`lineWidth = 2`) |
| 라켓 불투명도 보정 | `drawUpperBody` | `Math.min(1, style.alpha + 0.3)` (상대 `1.0`, 파트너 `0.78`) | `[수정안]` | `[원본]`은 대기·백스윙(`else`)에만 적용되어 스윙 시 파트너가 `0.48`로 낮아짐 → `if (isSwinging)` 위로 이동해 공통 적용 |
| 상체 기준 스케일 | `drawUpperBody` | `bodyH = Math.max(18, pBase.y - pHeadTop.y)`, `sc = bodyH / 92` | `[원본]` | `CONFIG.UPPER_BODY_H_M` 투영 기준 |
| 비대칭 사다리꼴 비율 | `drawUpperBody` | `baseL -46`, `baseR 28`, `topL -4`, `topR 32`, `topY -60` (`* sc`) | `[원본]` | `lineWidth = 1.6`, `lineJoin = 'round'` |
| 머리 원 비율 | `drawUpperBody` | `headX = 33 * sc`, `headY = -70 * sc`, `headR = Math.max(5, 20 * sc)` | `[원본]` | `lineWidth = 1.6`, 사다리꼴보다 먼저 그림 |
| 백핸드 영역 판별 | `drawUpperBody` | `isOpp ? actor.x > 1/6 : actor.x < -1/6` | `[원본]` | 거울 대칭 기준 |
| FH↔BH 타점 오프셋 보간 | `drawUpperBody` | `sideX = isOpp ? -actor.x : actor.x`, `fhBlend = clamp((sideX - (-0.22)) / 0.10)`, `translate(-60 * sc * fhBlend, 0)` | `[원본]` | 경계 부근 급격한 이동 완화 |
| 러버 색상·반전 조건 | `drawUpperBody` | `(isOpp !== isBackhandActive) ? '#9ca3af' : '#e11d48'`, `isBackhandActive = isBackhand && (isSwinging || Math.abs(dp) > 0.05)` | `[원본]` | 파트너 기본(FH·대기) `#e11d48` / BH `#9ca3af`, 상대방 반대 |

---

## 4. 스윙 궤적·지속시간 `[원본]`

모든 좌표는 `sc`를 곱한 로컬 좌표 기준이며, `y = 0`이 거리선에 수평 정렬된 신체 하한선입니다.

| 동작 | 함수 | 좌표 / 크기 / 회전 / 선 두께 | 비고 |
| :--- | :--- | :--- | :--- |
| 스윙 기본 지속시간 | `drawUpperBody` | `swingAnim.dur \|\| 0.36`, 진행도 `k = 1 - (timer / dur)` | `t = clamp(k, 0, 1)`, `lineCap = 'round'` |
| 준비 자세 (`dp = 0`) | `drawUpperBody` | `(48, -30)`, 반경 `(10, 10)`, 회전 `0` | - |
| 상향 백스윙 (`dp >= 0`) | `drawUpperBody` | `(48 + (BH ? -72 : 18) * dp, -30 + 30 * dp)` → `dp = 1`: `FH(66, 0)` / `BH(-24, 0)`, 반경 `(10 + 5 * dp, 10 - 2 * dp)`, 회전 `0.1 * dp` | `dp = 1`일 때 `y = 0` |
| 하향 백스윙 (`dp < 0`) | `drawUpperBody` | `u = -dp`, `(48 + (BH ? -48 : 10) * u, -30 + 5 * u)` → `u = 1`: `FH(58, -25)` / `BH(0, -25)`, 반경 `(10 + 3 * u, 10 - 2.5 * u)`, 회전 `0.35 * u` | - |
| 블록 (`block`) | `drawSwingArc` | `dirX = BH ? -1 : 1`, `startX = BH ? 0 : 40`, `endX = startX + dirX * (12 + sin(t * π) * 14)`, `by = -36`, 선 `4`, 타원 `(9, 12)`, 회전 `0.15 * dirX` | FH·BH 동일 높이 |
| 백스핀 (`backspin`) | `drawSwingArc` | `sx = BH ? 0 : 58`, `sy0 = -25` → `sy1 = -25 + 30 * t`, 선 `4.5`, 타원 `(13, 7.5)`, 회전 `0.35 + 0.15 * t` | FH·BH 높이·기울기 통일 |
| 탑스핀 (`topspin`) | `drawSwingArc` | 2차 베지어: `p0(BH -24 \| FH 66, 0)` → `p1(BH -12 \| FH 78, -42)` → `p2(BH 26 \| FH 44, -64)`, 선 `4.5`, 타원 `(15 - 3 * t, 8 + 2 * t)`, 회전 `0.1 - 0.75 * t` | FH·BH Y좌표 통일 |

---

## 5. 공·그림자·잔상·바운스링 `[원본]`

| 요소 | 함수 | 현재 값 | 비고 |
| :--- | :--- | :--- | :--- |
| 바운스링 | `drawBounceRing` | 표시 조건 `0 <= age <= 0.32`, `k = age / 0.32`, `rx = 0.018 + 0.055 * k`, `rz = rx * (CONFIG.TABLE_W_M / CONFIG.TABLE_L_M)`, 선 `rgba(255, 255, 255, (1 - k) * 0.9)` (`lineWidth = 2`), `steps = 18` | `age = state.elapsed - s.tBounce` |
| 공 그림자 투명도 | `drawBall` | 테이블 위 `Math.max(0.14, 0.52 - b.y * 0.75)` / 밖 `Math.max(0.08, 0.28 - b.y * 0.45)` | `onTable`: `0 <= b.z <= 1` 및 `Math.abs(b.x) <= 0.52` |
| 공 그림자 크기·색 | `drawBall` | `shadowSize = Math.max(0.55, 1 - b.y * 0.75)`, 타원 `(8.0, 3.6) * sh.scale * shadowSize`, `rgba(0, 0, 0, shadowAlpha)` | - |
| 공 원근 상한 | `drawBall` | `maxBallScale = Camera.project(0, CONFIG.Z_CLOSE, 0).scale`, `ballScale = Math.min(p.scale, maxBallScale)` | - |
| 공 잔상 (`trail`) | `drawBall` | 투명도 `(i / trail.length) * 0.55`, 두께 `(i / trail.length) * 4.8`, 색 `trail[i].color` | 루프 후 `globalAlpha = 1` 복원 |
| 공 본체·대기 강조 | `drawBall` | 반경 `9`(대기) / `7`(비행) `* ballScale`, 채우기 `#facc15`(대기) / `#f8fafc`(비행), 테두리 `b.color` (`lineWidth = 2.4`) | `state.waitingForInput` 기준 |

---

## 6. 시각 불변 규칙 (Do-Not-Break)

* `[원본]` `renderFrame`은 `ctx.translate(canvas.width, 0)` 후 `ctx.rotate(Math.PI / 2)`된 회전 좌표계에서 모든 요소를 그립니다.
* `[원본]` `drawUpperBody`는 `lineAngle`로 신체 하한선(`y = 0`)을 해당 `z`의 거리선에 수평 정렬하므로, 스윙 Y좌표는 FH·BH 모두 `y = 0` 기준으로 맞춰야 합니다.
* `[원본]` `renderFrame`의 `b.z < 0.5` 기준 Z-order 분기(앞쪽: 공→네트→파트너 / 뒤쪽: 네트→파트너→공)와 `maxBallScale` 상한(`CONFIG.Z_CLOSE` 기준)을 유지합니다.
* `[수정안]` `drawUpperBody`의 `ctx.globalAlpha = Math.min(1, style.alpha + 0.3)`는 `if (isSwinging)` 분기 위에 두어 대기·백스윙·스윙 불투명도를 통일합니다.
* `[수정안]` `lightSign = isOpp ? 1 : -1`로 타구면·뒷면 반전과 그라데이션 방향을 함께 제어하므로 `drawRacketFace` 내부 Y축 부호만 따로 뒤집지 않습니다.