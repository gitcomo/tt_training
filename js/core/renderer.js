import { CONFIG, Camera } from './config.js';
import { ShotUtils } from './shots.js';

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
      { z: CONFIG.OPP_Z_45,  color: 'rgba(56, 189, 248, 0.45)',  textColor: 'rgba(56, 189, 248, 0.85)',  label: '45' },
      { z: CONFIG.OPP_Z_75,  color: 'rgba(251, 146, 60, 0.45)',  textColor: 'rgba(251, 146, 60, 0.85)',  label: '75' },
      { z: CONFIG.OPP_Z_100, color: 'rgba(248, 113, 113, 0.45)', textColor: 'rgba(248, 113, 113, 0.85)', label: '100' }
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
      { z: CONFIG.Z_45,  color: 'rgba(56, 189, 248, 0.72)',  textColor: 'rgba(56, 189, 248, 0.98)',  label: '45cm (무회전/커트/루프)' },
      { z: CONFIG.Z_75,  color: 'rgba(251, 146, 60, 0.72)',  textColor: 'rgba(251, 146, 60, 0.98)',  label: '75cm (중간 상회전)' },
      { z: CONFIG.Z_100, color: 'rgba(248, 113, 113, 0.72)', textColor: 'rgba(248, 113, 113, 0.98)', label: '100cm (파워 상회전)' }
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

  drawSwingArc(ctx, sc, swingType, color, k, isBackhand = false) {
    const t = Math.min(1, Math.max(0, k));
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';

    if (swingType === 'block') {
      const push = Math.sin(t * Math.PI) * 14 * sc;
      const dirX = isBackhand ? -1 : 1;
      const startX = isBackhand ? 0 : 40 * sc;
      const endX = startX + dirX * (12 + push) * sc;
      const by = -36 * sc;

      ctx.lineWidth = 4 * sc;
      ctx.beginPath();
      ctx.moveTo(startX, by);
      ctx.lineTo(endX, by);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(endX, by, 9 * sc, 12 * sc, 0.15 * dirX, 0, Math.PI * 2);
      ctx.fill();
      return;
    }    

    if (swingType === 'backspin') {
      const sx = (isBackhand ? 0 : 58) * sc;
      const sy0 = -25 * sc;
      const sy1 = (-25 + 30 * t) * sc;

      ctx.lineWidth = 4.5 * sc;
      ctx.beginPath();
      ctx.moveTo(sx, sy0);
      ctx.lineTo(sx, sy1);
      ctx.stroke();

      const rot = (isBackhand ? 0.15 : 0.35) + 0.15 * t;
      ctx.beginPath();
      ctx.ellipse(sx, sy1, 13 * sc, 7.5 * sc, rot, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // 탑스핀 스윙: 백핸드(왼쪽 하단 -> 우측 상단 호) / 포핸드(우측 허리 -> 머리 앞 호)
    const p0x = (isBackhand ? -24 : 66) * sc;
    const p0y = (isBackhand ?  -6 : -2) * sc;
    const p1x = (isBackhand ? -12 : 78) * sc;
    const p1y = (isBackhand ? -48 : -42) * sc;
    const p2x = (isBackhand ?  26 : 44) * sc;
    const p2y = (isBackhand ? -54 : -64) * sc;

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

    const racketRot = isBackhand ? (0.05 - 0.55 * t) : (0.1 - 0.75 * t);
    const rRx = ((isBackhand ? 14 : 15) - 3 * t) * sc;
    const rRy = ((isBackhand ? 7 : 8) + 2 * t) * sc;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rRx, rRy, racketRot, 0, Math.PI * 2);
    ctx.fill();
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

    // 스케치 비율 (pBase 원점 기준 2D 로컬 좌표, mirrorX로 상대방 거울 반전)
    const baseL = -46 * sc;
    const baseR =  28 * sc;
    const topL  =  -4 * sc;
    const topR  =  32 * sc;
    const topY  = -60 * sc;

    const headX =  33 * sc;
    const headY = -70 * sc;
    const headR = Math.max(5, 20 * sc);

    // 백핸드 판별: 파트너는 왼쪽 1/3 지점(-1/6) 미만, 상대방은 거울 대칭(+1/6) 초과
    const isOpp = style.who === 'opp';
    const isBackhand = isOpp ? (actor.x > 1 / 6) : (actor.x < -1 / 6);

    const dp = Math.max(-1, Math.min(1, actor.dotPos || 0));
    const isSwinging = swingAnim && swingAnim.who === style.who && swingAnim.timer > 0;

    // 대기 자세(dp === 0)에서는 기본 러버색 유지, 백핸드 백스윙/스윙 시에만 색상 반전
    const isBackhandActive = isBackhand && (isSwinging || Math.abs(dp) > 0.05);
    const rubberColor = (isOpp !== isBackhandActive) ? '#9ca3af' : '#e11d48';

    // 포핸드(라켓 우측 -60*sc) <-> 백핸드(몸 중심 0) 타점 오프셋을 경계 부근에서 부드럽게 보간
    const sideX = isOpp ? -actor.x : actor.x;
    const fhBlend = Math.max(0, Math.min(1, (sideX - (-0.22)) / 0.10));

    ctx.save();
    ctx.globalAlpha = style.alpha;
    ctx.translate(pBase.x, pBase.y);
    ctx.rotate(lineAngle);
    if (style.mirrorX) ctx.scale(-1, 1);
    ctx.translate(-60 * sc * fhBlend, 0);

    // 바닥 기준선 (파트너)
    if (style.showBaseLine) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(baseL, 0);
      ctx.lineTo(baseR, 0);
      ctx.stroke();
    }

    // 머리 (사다리꼴 우측 상단 모서리 뒤쪽에 걸치도록 먼저 그림)
    ctx.fillStyle = style.headFill;
    ctx.strokeStyle = style.strokeColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(headX, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 기울어진 비대칭 사다리꼴 상체
    ctx.fillStyle = style.torsoFill;
    ctx.strokeStyle = style.strokeColor;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(baseL, 0);
    ctx.lineTo(topL, topY);
    ctx.lineTo(topR, topY);
    ctx.lineTo(baseR, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 라켓 / 스윙 애니메이션
    if (isSwinging) {
      const k = 1 - (swingAnim.timer / (swingAnim.dur || 0.36));
      this.drawSwingArc(ctx, sc, swingAnim.type, rubberColor, k, isBackhand);
    } else {
      let racketX, racketY, rRx, rRy, rRot;

      if (isBackhand) {
        if (dp >= 0) {
          // 기본 준비 자세(48, -30) -> 백핸드 상향 백스윙(-24, -6)
          racketX = (48 - 72 * dp) * sc;
          racketY = (-30 + 24 * dp) * sc;
          rRx     = (10 + 4 * dp) * sc;
          rRy     = (10 - 3 * dp) * sc;
          rRot    = 0.05 * dp;
        } else {
          // 기본 준비 자세(48, -30) -> 백핸드 하향 백스윙(0, -25)
          const u = -dp;
          racketX = (48 - 48 * u) * sc;
          racketY = (-30 + 5 * u) * sc;
          rRx     = (10 + 3 * u) * sc;
          rRy     = (10 - 2.5 * u) * sc;
          rRot    = 0.15 * u;
        }
      } else {
        if (dp >= 0) {
          // 기본 준비 자세(48, -30) -> 포핸드 상향 백스윙(66, -2)
          racketX = (48 + 18 * dp) * sc;
          racketY = (-30 + 28 * dp) * sc;
          rRx     = (10 + 5 * dp) * sc;
          rRy     = (10 - 2 * dp) * sc;
          rRot    = 0.1 * dp;
        } else {
          // 기본 준비 자세(48, -30) -> 포핸드 하향 백스윙(58, -25)
          const u = -dp;
          racketX = (48 + 10 * u) * sc;
          racketY = (-30 + 5 * u) * sc;
          rRx     = (10 + 3 * u) * sc;
          rRy     = (10 - 2.5 * u) * sc;
          rRot    = 0.35 * u;
        }
      }

      ctx.globalAlpha = Math.min(1, style.alpha + 0.3);
      ctx.fillStyle = rubberColor;
      ctx.beginPath();
      ctx.ellipse(racketX, racketY, Math.max(4, rRx), Math.max(3.5, rRy), rRot, 0, Math.PI * 2);
      ctx.fill();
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
    const maxBallScale = Camera.project(0, CONFIG.Z_45, 0).scale;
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

    const ballRadius = (state.waitingForInput ? 9 : 7) * ballScale;
    ctx.fillStyle = state.waitingForInput ? '#facc15' : '#f8fafc';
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