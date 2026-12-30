import { CONFIG, Coord } from './config.js';

export const SHOTS = {
  noSpin:        { name: '무회전',         type: 'nospin',   swing: 'backspin', color: '#a3e635', bounceZ: 0.85,                            netH: 0.13,               baseV: 6.0,  postRatio: 0.62, powerExp: 2.0, postH: 0.15, drop: 1.05 },
  shortBackspin: { name: '짧은 하회전(1×)', type: 'backspin', swing: 'backspin', color: '#38bdf8', bounceZ: 0.65,                            netH: 0.13,               baseV: 4.8,  postRatio: 0.52, powerExp: 1.9, postH: 0.11, drop: 0.85 },
  longBackspin:  { name: '긴 하회전(1×)',   type: 'backspin', swing: 'backspin', color: '#38bdf8', bounceZ: 0.89,                            netH: 0.11,               baseV: 5.8,  postRatio: 0.58, powerExp: 2.0, postH: 0.11, drop: 0.90 },
  backspin_2:    { name: '하회전(네트×2)',  type: 'backspin', swing: 'backspin', color: '#38bdf8', bounceZ: 0.78, bounceRange: [0.64, 0.91], netH: CONFIG.NET_H * 2.0, baseV: 5.3,  postRatio: 0.58, powerExp: 1.9, postH: 0.18, drop: 0.90 },
  backspin_4:    { name: '하회전(네트×4)',  type: 'backspin', swing: 'backspin', color: '#38bdf8', bounceZ: 0.82, bounceRange: [0.65, 0.92], netH: CONFIG.NET_H * 4.0, baseV: 4.4,  postRatio: 0.58, powerExp: 1.9, postH: 0.30, drop: 0.95 },
  loopTopspin:   { name: '루프 상회전',     type: 'topspin',  swing: 'topspin',  color: '#fb923c', bounceZ: 0.92, bounceRange: [0.89, 0.96], netH: 0.29,               baseV: 5.8,  postRatio: 0.76, powerExp: 2.1, postH: 0.24, drop: 1.75, risingHit: true },
  midTopspin:    { name: '중간 상회전',     type: 'topspin',  swing: 'topspin',  color: '#fb923c', bounceZ: 0.86,                            netH: 0.18,               baseV: 7.8,  postRatio: 0.76, powerExp: 2.2, postH: 0.18, drop: 1.45 },
  powerTopspin:  { name: '파워 상회전',     type: 'topspin',  swing: 'topspin',  color: '#fb923c', bounceZ: 0.93,                            netH: 0.08,               baseV: 10.0, postRatio: 0.78, powerExp: 2.2, postH: 0.13, drop: 1.30 }
};

export const ShotUtils = {
  NEAR_45_SHOTS: new Set([
    'noSpin', 'shortBackspin', 'longBackspin', 'backspin_2', 'backspin_4', 'loopTopspin'
  ]),

  getSwingColor(shotKey, isBlock = false) {
    if (isBlock) return '#e2e8f0';
    return SHOTS[shotKey].swing === 'topspin' ? '#fb923c' : '#38bdf8';
  },

  getDisplayBallColor(seg, t, isBlind) {
    if (isBlind && seg.direction === 'opp_to_near' && t < seg.tBounce) {
      if (seg.isBlock) return '#e2e8f0';
      if (seg.shotKey === 'noSpin') return '#38bdf8';
    }
    return seg.sh.color;
  },

  getTargetZ(shotKey) {
    if (this.NEAR_45_SHOTS.has(shotKey)) return CONFIG.Z_CLOSE;
    if (shotKey === 'powerTopspin') return CONFIG.Z_MID;
    return CONFIG.Z_HALF_MID;
  },

  getOppZ(shotKey) {
    if (this.NEAR_45_SHOTS.has(shotKey)) return CONFIG.OPP_Z_CLOSE;
    if (shotKey === 'powerTopspin') return CONFIG.OPP_Z_MID;
    return CONFIG.OPP_Z_HALF_MID;
  },

  computeBallState(seg, t, waitingForInput, isBlind) {
    const sh = seg.sh;
    const color = this.getDisplayBallColor(seg, t, isBlind);

    if (t < seg.tBounce) {
      const u = Math.max(0, t / seg.tBounce);
      const xM = seg.xStartM + (seg.xBounceM - seg.xStartM) * u;
      const zM = seg.zStartM + (seg.zBounceM - seg.zStartM) * u;
      const arch = Math.pow(Math.sin(Math.pow(u, sh.drop) * Math.PI), 0.9);
      const y = (1 - u) * seg.startY + arch * sh.netH;
      return { x: xM / CONFIG.TABLE_W_M, z: Coord.physZToVisZ(zM), y: Math.max(0, y), color };
    }

    const u = waitingForInput ? 1 : Math.min(1, (t - seg.tBounce) / seg.tPost);
    const xM = seg.xBounceM + (seg.xEndM - seg.xBounceM) * u;
    const zM = seg.zBounceM + (seg.zEndM - seg.zBounceM) * u;
    const y = (seg.isApexHit || sh.risingHit)
      ? Math.sin(u * Math.PI * 0.5) * sh.postH
      : Math.sin(u * Math.PI) * sh.postH;
    return { x: xM / CONFIG.TABLE_W_M, z: Coord.physZToVisZ(zM), y: Math.max(0, y), color };
  }
};