import { CONFIG, Camera } from './config.js';
import { ShotUtils } from './shots.js';

// 성인 실측 비례 기반 3D 상체 모델 (모듈 내부 전용)
const TORSO_MODEL = {
  waistW: 0.34,       // 기준 허리·골반 폭
  neckW: 0.21,        // 기준 목·승모근 상단 라인
  torsoLen: 0.48,     // 기준 상체 길이
  leanDeg: 42,        // 전경각 유지
  headRadius: 0.10,   // 기준 머리 반지름
  headOffset: 0.135,  // 기준 목~머리 중심 거리
  partnerScale: 1.30, // 파트너 크기 배율 (어깨·유니폼 볼륨 및 근거리 비중 반영)
  oppScale: 1.35,     // 상대방 크기 배율 (테이블 폭의 약 1/3 수준)
  refX: -0.36,        // 파트너 시야각 기준 X
  oppRefX: -0.5,      // 상대방 시야각 기준 X (테이블 왼쪽 끝)
  refZ: null          // null이면 CONFIG.Z_HALF_MID 사용
};

// who('partner' | 'opp')별 투영 프로필 캐시 (모듈 내부 전용)
const torsoProfiles = {};

export const Renderer = {
  drawRoomBackground(ctx) {
    const horizonY = 42;
    const wallGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    wallGrad.addColorStop(0, '#182230');
    wallGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, CONFIG.W, horizonY);

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, CONFIG.H);
    floorGrad.addColorStop(0, '#141c26');
    floorGrad.addColorStop(1, '#0c1118');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, CONFIG.W, CONFIG.H - horizonY);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(CONFIG.W, horizonY);
    ctx.stroke();
  },

  drawOppGuideLines(ctx, showGuide) {
    if (!showGuide) return;
    const lines = [
      { z: CONFIG.OPP_Z_CLOSE,  color: 'rgba(56, 189, 248, 0.45)',  textColor: 'rgba(56, 189, 248, 0.85)',  label: '전진' },
      { z: CONFIG.OPP_Z_HALF_MID,  color: 'rgba(251, 146, 60, 0.45)',  textColor: 'rgba(251, 146, 60, 0.85)',  label: '중전진' },
      { z: CONFIG.OPP_Z_MID, color: 'rgba(248, 113, 113, 0.45)', textColor: 'rgba(248, 113, 113, 0.85)', label: '중진' }
    ];

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.4;
    ctx.font = 'bold 10px sans-serif';

    for (const l of lines) {
      const pL = Camera.project(-0.54, l.z, 0);
      const pR = Camera.project( 0.54, l.z, 0);
      ctx.strokeStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();

      ctx.fillStyle = l.textColor;
      ctx.fillText(l.label, pL.x - 22, pL.y + 3);
    }
    ctx.restore();
  },

  drawTable(ctx) {
    const floorY = -(CONFIG.TABLE_H_M / CONFIG.NET_H_M) * CONFIG.NET_H;
    const rimH = -0.032;

    const bTL = Camera.project(-0.40, 0.96, rimH);
    const bTR = Camera.project( 0.40, 0.96, rimH);
    const bBL = Camera.project(-0.40, 0.96, floorY);
    const bBR = Camera.project( 0.40, 0.96, floorY);

    ctx.fillStyle = '#5c1419';
    ctx.beginPath();
    ctx.moveTo(bTL.x, bTL.y); ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(bBR.x, bBR.y); ctx.lineTo(bBL.x, bBL.y);
    ctx.closePath();
    ctx.fill();

    const legColor = '#7f1d1d';
    for (const [x0, x1] of [[-0.41, -0.29], [0.28, 0.41]]) {
      const p1 = Camera.project(x0, 0.97, rimH);
      const p2 = Camera.project(x1, 0.97, rimH);
      const p3 = Camera.project(x1, 0.97, floorY);
      const p4 = Camera.project(x0, 0.97, floorY);
      ctx.fillStyle = legColor;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
    }

    const tl = Camera.project(-0.5, 0, 0), tr = Camera.project(0.5, 0, 0);
    const bl = Camera.project(-0.5, 1, 0), br = Camera.project(0.5, 1, 0);
    const blD = Camera.project(-0.5, 1, rimH), brD = Camera.project(0.5, 1, rimH);
    const tlD = Camera.project(-0.5, 0, rimH);

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y); ctx.lineTo(bl.x, bl.y);
    ctx.lineTo(blD.x, blD.y); ctx.lineTo(tlD.x, tlD.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y); ctx.lineTo(br.x, br.y);
    ctx.lineTo(brD.x, brD.y); ctx.lineTo(blD.x, blD.y);
    ctx.closePath();
    ctx.fill();

    const tableGrad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
    tableGrad.addColorStop(0, '#1d4ed8');
    tableGrad.addColorStop(0.55, '#1e56b8');
    tableGrad.addColorStop(1, '#1a49a3');

    ctx.fillStyle = tableGrad;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const ct = Camera.project(0, 0, 0), cb = Camera.project(0, 1, 0);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.moveTo(ct.x, ct.y);
    ctx.lineTo(cb.x, cb.y);
    ctx.stroke();
  },

  drawNet(ctx) {
    const nl  = Camera.project(-0.55, 0.5, 0);
    const nr  = Camera.project( 0.55, 0.5, 0);
    const nlt = Camera.project(-0.55, 0.5, CONFIG.NET_H);
    const nrt = Camera.project( 0.55, 0.5, CONFIG.NET_H);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.moveTo(nl.x, nl.y); ctx.lineTo(nr.x, nr.y);
    ctx.lineTo(nrt.x, nrt.y); ctx.lineTo(nlt.x, nlt.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const h = (CONFIG.NET_H * i) / 4;
      const p1 = Camera.project(-0.55, 0.5, h);
      const p2 = Camera.project( 0.55, 0.5, h);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    for (let i = -5; i <= 5; i++) {
      const nx = i * 0.1;
      const p1 = Camera.project(nx, 0.5, 0);
      const p2 = Camera.project(nx, 0.5, CONFIG.NET_H);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(nlt.x, nlt.y);
    ctx.lineTo(nrt.x, nrt.y);
    ctx.stroke();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(nl.x, nl.y + 3); ctx.lineTo(nlt.x, nlt.y - 2);
    ctx.moveTo(nr.x, nr.y + 3); ctx.lineTo(nrt.x, nrt.y - 2);
    ctx.stroke();
    ctx.restore();
  },

  drawGuideLines(ctx, showGuide) {
    if (!showGuide) return;
    const lines = [
      { z: CONFIG.Z_CLOSE,  color: 'rgba(56, 189, 248, 0.72)',  textColor: 'rgba(56, 189, 248, 0.98)',  label: '전진 (무회전/커트/루프)' },
      { z: CONFIG.Z_HALF_MID,  color: 'rgba(251, 146, 60, 0.72)',  textColor: 'rgba(251, 146, 60, 0.98)',  label: '중전진 (중간 상회전)' },
      { z: CONFIG.Z_MID, color: 'rgba(248, 113, 113, 0.72)', textColor: 'rgba(248, 113, 113, 0.98)', label: '중진 (파워 상회전)' }
    ];

    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 1.8;
    ctx.font = 'bold 11px sans-serif';

    for (const l of lines) {
      const pL = Camera.project(-0.54, l.z, 0);
      const pR = Camera.project( 0.54, l.z, 0);

      ctx.strokeStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();

      const angle = Math.atan2(pR.y - pL.y, pR.x - pL.x);
      let lx = pL.x + 12;
      let ly = pL.y - 5;
      if (pL.x < 10) {
        const t = (12 - pL.x) / (pR.x - pL.x);
        lx = 12;
        ly = pL.y + (pR.y - pL.y) * t - 5;
      }

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle);
      ctx.fillStyle = l.textColor;
      ctx.fillText(l.label, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  },

  // lightFactor: +1(열림/커트, 밝은 반사광) ~ 0(중립/블록) ~ -1(닫힘/드라이브, 깊은 음영)
  drawRacketFace(ctx, x, y, rx, ry, rot, baseColor, lightFactor = 0) {
    // ▼ 구분이 너무 과하면 이 두 숫자만 낮추세요 (예: 0.35 / 0.30)
    const BRIGHT_STRENGTH = 0.68; // 열림(하향/커트) 최대 밝기 강도
    const DARK_STRENGTH   = 0.55; // 닫힘(상향/드라이브) 최대 어두움 강도

    const safeRx = Math.max(4, rx);
    const safeRy = Math.max(3.5, ry);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // 기본 러버 면
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, safeRx, safeRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // 천장 조명 하이라이트 / 음영 오버레이
    if (Math.abs(lightFactor) > 0.01) {
      ctx.clip();
      if (lightFactor > 0) {
        // 열림(백스핀): 천장 조명을 정면으로 받아 전체적으로 밝아지고 상단에 강한 광택
        const topA = Math.min(0.85, BRIGHT_STRENGTH * lightFactor);
        const botA = Math.min(0.45, BRIGHT_STRENGTH * 0.45 * lightFactor);
        const grad = ctx.createLinearGradient(0, -safeRy, 0, safeRy);
        grad.addColorStop(0, `rgba(255, 255, 255, ${topA.toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${botA.toFixed(3)})`);
        ctx.fillStyle = grad;
      } else {
        // 닫힘(탑스핀): 아래를 향해 자체 그림자가 짙게 짐
        const topA = Math.min(0.65, DARK_STRENGTH * 0.65 * -lightFactor);
        const botA = Math.min(0.85, DARK_STRENGTH * -lightFactor);
        const grad = ctx.createLinearGradient(0, -safeRy, 0, safeRy);
        grad.addColorStop(0, `rgba(0, 0, 0, ${topA.toFixed(3)})`);
        grad.addColorStop(1, `rgba(0, 0, 0, ${botA.toFixed(3)})`);
        ctx.fillStyle = grad;
      }
      ctx.fillRect(-safeRx, -safeRy, safeRx * 2, safeRy * 2);
    }

    ctx.restore();
  },

  drawSwingArc(ctx, sc, swingType, color, k, isBackhand = false, lightSign = 1, prof = null) {
    const t = Math.min(1, Math.max(0, k));
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';

    if (swingType === 'block') {
      const push = Math.sin(t * Math.PI) * 14 * sc;
      const dirX = isBackhand ? -1 : 1;
      const startX = isBackhand ? 0 : 40 * sc;
      const endX = startX + dirX * (12 + push) * sc;
      const by = -36 * sc; // FH·BH 신체 하한선(y = 0) 기준 동일 높이

      ctx.lineWidth = 4 * sc;
      ctx.beginPath();
      ctx.moveTo(startX, by);
      ctx.lineTo(endX, by);
      ctx.stroke();

      this.drawRacketFace(ctx, endX, by, 9 * sc, 12 * sc, 0.15 * dirX, color, 0);
      return;
    }

    if (swingType === 'backspin') {
      // 포핸드는 3D 투영된 backspinFH.p0 -> p2 직선 보간, 백핸드는 기존 유지
      let x0, y0, x1, y1;
      if (!isBackhand && prof?.backspinFH) {
        const { p0, p2 } = prof.backspinFH;
        x0 = p0.x * sc;
        y0 = p0.y * sc;
        x1 = (p0.x + (p2.x - p0.x) * t) * sc;
        y1 = (p0.y + (p2.y - p0.y) * t) * sc;
      } else {
        x0 = (isBackhand ? 0 : 58) * sc;
        y0 = -25 * sc;
        x1 = x0;
        y1 = y0 + 30 * t * sc;
      }

      ctx.lineWidth = 4.5 * sc;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      const rot = 0.35 + 0.15 * t;
      const lightFactor = (0.75 + 0.25 * t) * lightSign; // 상대방: 밝음 / 파트너: 어두움
      this.drawRacketFace(ctx, x1, y1, 13 * sc, 7.5 * sc, rot, color, lightFactor);
      return;
    }

    // 상향(탑스핀) 스윙: 포핸드는 3D 투영된 prof.topspinFH 사용, 백핸드는 기존 유지
    let p0x, p0y, p1x, p1y, p2x, p2y;
    if (!isBackhand && prof?.topspinFH) {
      const { p0, p1, p2 } = prof.topspinFH;
      p0x = p0.x * sc; p0y = p0.y * sc;
      p1x = p1.x * sc; p1y = p1.y * sc;
      p2x = p2.x * sc; p2y = p2.y * sc;
    } else {
      p0x = -24 * sc; p0y = 0;
      p1x = -12 * sc; p1y = -42 * sc;
      p2x =  26 * sc; p2y = -64 * sc;
    }

    const q1x = p0x + (p1x - p0x) * t;
    const q1y = p0y + (p1y - p0y) * t;
    const m1x = p1x + (p2x - p1x) * t;
    const m1y = p1y + (p2y - p1y) * t;
    const rx  = q1x + (m1x - q1x) * t;
    const ry  = q1y + (m1y - q1y) * t;

    ctx.lineWidth = 4.5 * sc;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.quadraticCurveTo(q1x, q1y, rx, ry);
    ctx.stroke();

    const racketRot = 0.1 - 0.75 * t;
    const rRx = (15 - 3 * t) * sc;
    const rRy = (8 + 2 * t) * sc;
    const lightFactor = -(0.6 + 0.4 * t) * lightSign; // 상대방: 어두움 / 파트너: 밝음
    this.drawRacketFace(ctx, rx, ry, rRx, rRy, racketRot, color, lightFactor);
  },

  // who: 'partner' | 'opp' 별로 대표 카메라 시야각 기준 3D 상체 및 스윙 투영 (최초 1회 캐싱)
  getTorsoProfile(who = 'partner') {
    if (torsoProfiles[who]) return torsoProfiles[who];

    const isOpp = who === 'opp';
    const m = TORSO_MODEL;

    const refX      = isOpp ? m.oppRefX : m.refX;
    const refZ      = isOpp ? CONFIG.OPP_Z_HALF_MID : (m.refZ ?? CONFIG.Z_HALF_MID);
    const leanDir   = isOpp ? 1 : -1;
    const rightSign = isOpp ? -1 : 1; // 선수 기준 오른쪽 방향 (월드 X 부호)
    const sizeScale = isOpp ? m.oppScale : m.partnerScale;
    const mToY      = (meter) => (meter / CONFIG.NET_H_M) * CONFIG.NET_H;

    const pBase    = Camera.project(refX, refZ, 0);
    const pHeadRef = Camera.project(refX, refZ, mToY(CONFIG.UPPER_BODY_H_M));
    const pLineL   = Camera.project(-0.54, refZ, 0);
    const pLineR   = Camera.project( 0.54, refZ, 0);

    const refAngle = Math.atan2(pLineR.y - pLineL.y, pLineR.x - pLineL.x);
    const refSc    = Math.max(18, pBase.y - pHeadRef.y) / 92;
    const cosA     = Math.cos(refAngle);
    const sinA     = Math.sin(refAngle);

    // drawUpperBody의 mirrorX(scale(-1, 1))와 상쇄되도록 opp는 x 부호 반전 저장
    const xSign = isOpp ? -1 : 1;
    const toLocal = (wx, wz, wyM) => {
      const p = Camera.project(wx, wz, mToY(wyM));
      const dx = p.x - pBase.x;
      const dy = p.y - pBase.y;
      return {
        x: (( dx * cosA + dy * sinA) / refSc) * xSign,
        y: ( -dx * sinA + dy * cosA) / refSc
      };
    };

    const rad        = (m.leanDeg * Math.PI) / 180;
    const halfWaistX = (m.waistW * sizeScale * 0.5) / CONFIG.TABLE_W_M;
    const waistW_X   = halfWaistX * 2;
    const neckLenM   = m.neckW * sizeScale;
    const halfNeckX  = (neckLenM * 0.5) / CONFIG.TABLE_W_M;
    const torsoLen   = m.torsoLen   * sizeScale;
    const headOffset = m.headOffset * sizeScale;
    const headRadius = m.headRadius * sizeScale;

    // 목라인 3D 위치 (파트너: -z, 상대방: +z축으로 순수 숙임)
    const neckZ = refZ + leanDir * (torsoLen * Math.sin(rad)) / CONFIG.TABLE_L_M;
    const neckY = torsoLen * Math.cos(rad);

    // 대칭 사다리꼴 4꼭짓점 투영
    const bl = toLocal(refX - halfWaistX, refZ,  0);
    const br = toLocal(refX + halfWaistX, refZ,  0);
    const tl = toLocal(refX - halfNeckX,  neckZ, neckY);
    const tr = toLocal(refX + halfNeckX,  neckZ, neckY);

    // 머리 중심 및 반지름 투영
    const headRad = isOpp ? rad : rad * 0.6;
    const headZ   = neckZ + leanDir * (headOffset * Math.sin(headRad)) / CONFIG.TABLE_L_M;
    const headY   = neckY + headOffset * Math.cos(headRad) * (isOpp ? 0.75 : 1);
    const headC   = toLocal(refX, headZ, headY);
    const headTop = toLocal(refX, headZ, headY + headRadius);
    const headR   = Math.hypot(headTop.x - headC.x, headTop.y - headC.y);

    // 1) 기본자세 라켓: x = 허리 오른쪽 끝, y = 목·허리 중간, z = 목라인
    const readyX = refX + rightSign * halfWaistX;
    const readyY = neckY * 0.5;
    const readyZ = neckZ;
    const readyRacket = toLocal(readyX, readyZ, readyY);

    // 2) 상향 스윙(포핸드) 3D 궤적
    // 백스윙: x = 허리 오른쪽 끝 + 허리폭 1/3, y = 허리라인(0), z = 허리라인(refZ)
    const bsX = refX + rightSign * (halfWaistX + waistW_X / 3);
    const bsZ = refZ;
    const bsY = 0;

    // 포워드 스윙 끝점: x = 목라인 중간(refX), y = 목라인, z = 목라인 + 목라인 폭
    const fsX = refX;
    const fsZ = neckZ + leanDir * (neckLenM / CONFIG.TABLE_L_M);
    const fsY = neckY;

    // 타격점(호선의 중간점): 직선 중점에서 오른쪽 바깥으로 볼록하게 휘어짐 (계수 0.55로 곡률 조절 가능)
    const arcBulgeX = rightSign * (halfWaistX * 0.55);
    const hitX = (bsX + fsX) * 0.5 + arcBulgeX;
    const hitZ = (bsZ + fsZ) * 0.5;
    const hitY = (bsY + fsY) * 0.5;

    const p0  = toLocal(bsX,  bsZ,  bsY);
    const p2  = toLocal(fsX,  fsZ,  fsY);
    const hit = toLocal(hitX, hitZ, hitY);
    // 2차 베지어 곡선에서 t = 0.5일 때 정확히 hit를 통과하도록 제어점(p1) 역산
    const p1  = {
      x: 2 * hit.x - 0.5 * (p0.x + p2.x),
      y: 2 * hit.y - 0.5 * (p0.y + p2.y)
    };

    const topspinFH = { p0, p1, p2, hit };

    // 3) 하향 스윙(포핸드) 3D 궤적
    // 백스윙: x = 준비자세 + 허리폭 1/4, y = 준비자세 - 상체 길이 1/6, z = 목라인과 허리라인 중간
    const bsDownX = readyX + rightSign * (waistW_X / 4);
    const bsDownY = readyY - torsoLen / 6;
    const bsDownZ = (neckZ + refZ) * 0.5;

    // 포워드 스윙 끝점: x = 백스윙과 동일, y = 허리라인 + 라켓 폭(약 15cm), z = 백스윙 + 목라인 폭
    const racketW = 0.15 * sizeScale;
    const fsDownX = bsDownX;
    const fsDownY = racketW;
    const fsDownZ = bsDownZ + leanDir * (neckLenM / CONFIG.TABLE_L_M);

    const backspinFH = {
      p0: toLocal(bsDownX, bsDownZ, bsDownY),
      p2: toLocal(fsDownX, fsDownZ, fsDownY)
    };

    torsoProfiles[who] = { bl, br, tl, tr, headC, headR, readyRacket, topspinFH, backspinFH };
    return torsoProfiles[who];
  },

  drawUpperBody(ctx, actor, style, swingAnim) {
    const mToY = (m) => (m / CONFIG.NET_H_M) * CONFIG.NET_H;

    // 3D 투영으로 위치(pBase), 원근 크기(sc), 해당 z의 거리선 기울기(lineAngle) 계산
    const pBase     = Camera.project(actor.x, actor.z, 0);
    const pHeadTop  = Camera.project(actor.x, actor.z, mToY(CONFIG.UPPER_BODY_H_M));
    const pLineL    = Camera.project(-0.54, actor.z, 0);
    const pLineR    = Camera.project( 0.54, actor.z, 0);
    const lineAngle = Math.atan2(pLineR.y - pLineL.y, pLineR.x - pLineL.x);

    const bodyH = Math.max(18, pBase.y - pHeadTop.y);
    const sc    = bodyH / 92;

    const prof  = this.getTorsoProfile(style.who);
    const headR = Math.max(5, prof.headR * sc);

    // 백핸드 판별: 파트너는 왼쪽 1/3 지점(-1/6) 미만, 상대방은 거울 대칭(+1/6) 초과
    const isOpp = style.who === 'opp';
    const isBackhand = isOpp ? (actor.x > 1 / 6) : (actor.x < -1 / 6);

    // 조명 시점 부호: 상대방(+1, 타구면) / 파트너(-1, 라켓 뒷면)
    const lightSign = isOpp ? 1 : -1;

    const dp = Math.max(-1, Math.min(1, actor.dotPos || 0));
    const isSwinging = swingAnim && swingAnim.who === style.who && swingAnim.timer > 0;

    // 대기 자세(dp === 0)에서는 기본 러버색 유지, 백핸드 백스윙/스윙 시에만 색상 반전
    const isBackhandActive = isBackhand && (isSwinging || Math.abs(dp) > 0.05);
    const rubberColor = (isOpp !== isBackhandActive) ? '#9ca3af' : '#e11d48';

    // 포핸드(3D 타격점 기준) <-> 백핸드(몸 중심 0) 타점 오프셋 보간
    const sideX = isOpp ? -actor.x : actor.x;
    const fhBlend = Math.max(0, Math.min(1, (sideX - (-0.22)) / 0.10));
    const fhOffsetX = prof.topspinFH.hit.x;

    ctx.save();
    ctx.globalAlpha = style.alpha;
    ctx.translate(pBase.x, pBase.y);
    ctx.rotate(lineAngle); // 신체 하한선(y = 0)을 거리 라인과 수평 정렬
    if (style.mirrorX) ctx.scale(-1, 1);
    ctx.translate(-fhOffsetX * sc * fhBlend, 0);

    // 바닥 기준선 (파트너 허리라인)
    if (style.showBaseLine) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(prof.bl.x * sc, prof.bl.y * sc);
      ctx.lineTo(prof.br.x * sc, prof.br.y * sc);
      ctx.stroke();
    }

    const drawHead = () => {
      ctx.fillStyle = style.headFill;
      ctx.strokeStyle = style.strokeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(prof.headC.x * sc, prof.headC.y * sc, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    // 파트너(뒷모습): 머리를 먼저 그려 상체 뒤쪽에 걸치게 유지
    if (!isOpp) drawHead();

    // 3D 투영된 비대칭 사다리꼴 상체
    ctx.fillStyle = style.torsoFill;
    ctx.strokeStyle = style.strokeColor;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prof.bl.x * sc, prof.bl.y * sc);
    ctx.lineTo(prof.tl.x * sc, prof.tl.y * sc);
    ctx.lineTo(prof.tr.x * sc, prof.tr.y * sc);
    ctx.lineTo(prof.br.x * sc, prof.br.y * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 상대방(앞모습): 머리를 나중에 그려 상체 위쪽에 오도록 처리
    if (isOpp) drawHead();

    // 라켓 / 스윙 애니메이션
    ctx.globalAlpha = Math.min(1, style.alpha + 0.3);

    if (isSwinging) {
      const k = 1 - (swingAnim.timer / (swingAnim.dur || 0.36));
      this.drawSwingArc(ctx, sc, swingAnim.type, rubberColor, k, isBackhand, lightSign, prof);
    } else {
      const rx0 = prof.readyRacket.x;
      const ry0 = prof.readyRacket.y;
      let racketX, racketY, rRx, rRy, rRot, lightFactor;

      if (dp >= 0) {
        // 준비 자세(rx0, ry0) -> 상향 백스윙 끝점: FH(3D 투영 p0) / BH(-24, 0)
        const tx = isBackhand ? -24 : prof.topspinFH.p0.x;
        const ty = isBackhand ?   0 : prof.topspinFH.p0.y;
        racketX = (rx0 + (tx - rx0) * dp) * sc;
        racketY = (ry0 + (ty - ry0) * dp) * sc;
        rRx     = (10 + 5 * dp) * sc;
        rRy     = (10 - 2 * dp) * sc;
        rRot    = 0.1 * dp;
        lightFactor = -0.85 * dp * lightSign;
      } else {
        // 준비 자세(rx0, ry0) -> 하향 백스윙 끝점: FH(3D 투영 backspinFH.p0) / BH(0, -25)
        const u  = -dp;
        const tx = isBackhand ?   0 : prof.backspinFH.p0.x;
        const ty = isBackhand ? -25 : prof.backspinFH.p0.y;
        racketX = (rx0 + (tx - rx0) * u) * sc;
        racketY = (ry0 + (ty - ry0) * u) * sc;
        rRx     = (10 + 3 * u) * sc;
        rRy     = (10 - 2.5 * u) * sc;
        rRot    = 0.35 * u;
        lightFactor = 0.85 * u * lightSign;
      }

      this.drawRacketFace(ctx, racketX, racketY, rRx, rRy, rRot, rubberColor, lightFactor);
    }

    ctx.restore();
  },

  drawBounceRing(ctx, x, z, age) {
    if (age < 0 || age > 0.32) return;
    const k = age / 0.32;
    const rx = 0.018 + 0.055 * k;
    const rz = rx * (CONFIG.TABLE_W_M / CONFIG.TABLE_L_M);

    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - k) * 0.9})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const pt = Camera.project(x + Math.cos(a) * rx, z + Math.sin(a) * rz, 0);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();
  },

  drawBall(ctx, state, b) {
    const s = state.seg;
    this.drawBounceRing(ctx, s.xBounceM / CONFIG.TABLE_W_M, s.bounceZ, state.elapsed - s.tBounce);

    const onTable = b.z >= 0 && b.z <= 1 && Math.abs(b.x) <= 0.52;
    const sh = Camera.project(b.x, b.z, 0);
    const shadowAlpha = onTable
      ? Math.max(0.14, 0.52 - b.y * 0.75)
      : Math.max(0.08, 0.28 - b.y * 0.45);
    const shadowSize = Math.max(0.55, 1 - b.y * 0.75);

    ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y, 8.0 * sh.scale * shadowSize, 3.6 * sh.scale * shadowSize, 0, 0, Math.PI * 2);
    ctx.fill();

    const p = Camera.project(b.x, b.z, b.y);
    const maxBallScale = Camera.project(0, CONFIG.Z_CLOSE, 0).scale;
    const ballScale = Math.min(p.scale, maxBallScale);

    const trail = state.trail;
    for (let i = 1; i < trail.length; i++) {
      ctx.strokeStyle = trail[i].color;
      ctx.globalAlpha = (i / trail.length) * 0.55;
      ctx.lineWidth = (i / trail.length) * 4.8;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const hitRatio = b.hitRatio || 0;
    const baseRadius = state.waitingForInput
      ? CONFIG.BALL_BASE_RADIUS + 2
      : CONFIG.BALL_BASE_RADIUS;
    const ballRadius = baseRadius * (1 + hitRatio * CONFIG.BALL_HIT_SCALE_BONUS) * ballScale;
    ctx.fillStyle = hitRatio > 0
      ? ShotUtils.lerpHexColor('#f8fafc', '#ff1e1e', hitRatio)
      : (state.waitingForInput ? '#facc15' : '#f8fafc');
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },

  drawStartOverlay(ctx, scenarioName) {
    ctx.save();
    ctx.fillStyle = 'rgba(13, 18, 24, 0.72)';
    ctx.beginPath();
    ctx.roundRect(CONFIG.W / 2 - 150, CONFIG.H / 2 - 54, 300, 108, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(scenarioName, CONFIG.W / 2, CONFIG.H / 2 - 14);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('화면을 눌러 시작', CONFIG.W / 2, CONFIG.H / 2 + 22);
    ctx.restore();
  },

  drawCountdown(ctx, countdown, subtitle) {
    const sec = Math.ceil(countdown);
    ctx.save();
    ctx.fillStyle = 'rgba(13, 18, 24, 0.72)';
    ctx.beginPath();
    ctx.roundRect(CONFIG.W / 2 - 90, CONFIG.H / 2 - 64, 180, 128, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(sec), CONFIG.W / 2, CONFIG.H / 2 - 10);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(subtitle, CONFIG.W / 2, CONFIG.H / 2 + 40);
    ctx.restore();
  },

  renderFrame(ctx, canvas, engine, options) {
    const { state, scenario } = engine;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);

    this.drawRoomBackground(ctx);
    if (scenario.showOppGuides !== false) {
      this.drawOppGuideLines(ctx, options.guide);
    }

    this.drawUpperBody(ctx, state.opp, {
      who: 'opp',
      mirrorX: true,
      alpha: 1.0,
      showBaseLine: false,
      torsoFill: '#334155',
      headFill: '#475569',
      strokeColor: '#94a3b8'
    }, state.pendingSwingAnim);

    this.drawTable(ctx);
    this.drawGuideLines(ctx, options.guide);

    const drawPartner = () => {
      if (!scenario.hasPartner) return;
      this.drawUpperBody(ctx, state.partner, {
        who: 'partner',
        mirrorX: false,
        alpha: 0.48,
        showBaseLine: true,
        torsoFill: '#1e293b',
        headFill: '#334155',
        strokeColor: '#94a3b8'
      }, state.pendingSwingAnim);
    };

    if (state.seg) {
      const b = ShotUtils.computeBallState(state.seg, state.elapsed, state.waitingForInput, options.blind);
      if (b.z < 0.5) {
        this.drawBall(ctx, state, b);
        this.drawNet(ctx);
        drawPartner();
      } else {
        this.drawNet(ctx);
        drawPartner();
        this.drawBall(ctx, state, b);
      }
    } else {
      this.drawNet(ctx);
      drawPartner();
    }

    if (state.idle) {
      this.drawStartOverlay(ctx, scenario.name);
    } else if (state.countdown > 0) {
      this.drawCountdown(ctx, state.countdown, scenario.getCountdownSubtitle(engine));
    }

    ctx.restore();
  }
};