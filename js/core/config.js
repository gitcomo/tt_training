export const CONFIG = {
  W: 800,
  H: 500,
  NET_H: 0.11,
  TABLE_W_M: 1.525,   // 폭 152.5cm
  TABLE_L_M: 2.74,    // 길이 274cm
  TABLE_H_M: 0.76,    // 높이 76cm
  NET_H_M: 0.1525,    // 네트 높이 15.25cm
  VIEW_WIDTH_SCALE: 1.3, // 눈 체감용 가로 투영 배율 (1.0 = 원본 카메라, 1.15~1.30 권장)
  BODY_SCALE: 0.75,
  SWING_LEAD: 0.16,   // 임팩트 선행 스윙 애니메이션 시간(초)

  BALL_BASE_RADIUS: 7,        // 기본 공 반지름 (px 기준)
  BALL_HIT_SCALE_BONUS: 2.0,  // 타격 지점(hitRatio=1) 추가 배율 (1.0 = 2배, 1.5 = 2.5배, 2.0 = 3배)
  
  // 내 쪽 가상 거리선 깊이(z)
  Z_CLOSE: 1.18,
  Z_HALF_MID: 1.30,
  Z_MID: 1.42,

  // 파트너 타구 후 왼쪽 대기 위치
  PARTNER_CLEAR_X: -0.30,
  PARTNER_CLEAR_Z: 1.30,

  // 상대방 거리(z) 기준
  OPP_Z_CLOSE: -0.10,
  OPP_Z_HALF_MID: -0.28,
  OPP_Z_MID: -0.46
};

CONFIG.UPPER_BODY_H_M = CONFIG.TABLE_H_M * CONFIG.BODY_SCALE;

const Z_MAP = [
  { vis: CONFIG.OPP_Z_MID, phys: -1.00 },
  { vis: CONFIG.OPP_Z_HALF_MID,  phys: -0.75 },
  { vis: CONFIG.OPP_Z_CLOSE,  phys: -0.45 },
  { vis: 0.0,              phys:  0.00 },
  { vis: 1.0,              phys:  CONFIG.TABLE_L_M },
  { vis: CONFIG.Z_CLOSE,      phys:  CONFIG.TABLE_L_M + 0.45 },
  { vis: CONFIG.Z_HALF_MID,      phys:  CONFIG.TABLE_L_M + 0.75 },
  { vis: CONFIG.Z_MID,     phys:  CONFIG.TABLE_L_M + 1.05 }
];

export const Coord = {
  visZToPhysZ(zVis) {
    if (zVis <= Z_MAP[0].vis) {
      const [a, b] = [Z_MAP[0], Z_MAP[1]];
      return a.phys + ((zVis - a.vis) / (b.vis - a.vis)) * (b.phys - a.phys);
    }
    for (let i = 0; i < Z_MAP.length - 1; i++) {
      const a = Z_MAP[i], b = Z_MAP[i + 1];
      if (zVis <= b.vis) {
        return a.phys + ((zVis - a.vis) / (b.vis - a.vis)) * (b.phys - a.phys);
      }
    }
    const [a, b] = [Z_MAP[Z_MAP.length - 2], Z_MAP[Z_MAP.length - 1]];
    return a.phys + ((zVis - a.vis) / (b.vis - a.vis)) * (b.phys - a.phys);
  },

  physZToVisZ(zPhys) {
    if (zPhys <= Z_MAP[0].phys) {
      const [a, b] = [Z_MAP[0], Z_MAP[1]];
      return a.vis + ((zPhys - a.phys) / (b.phys - a.phys)) * (b.vis - a.vis);
    }
    for (let i = 0; i < Z_MAP.length - 1; i++) {
      const a = Z_MAP[i], b = Z_MAP[i + 1];
      if (zPhys <= b.phys) {
        return a.vis + ((zPhys - a.phys) / (b.phys - a.phys)) * (b.vis - a.vis);
      }
    }
    const [a, b] = [Z_MAP[Z_MAP.length - 2], Z_MAP[Z_MAP.length - 1]];
    return a.vis + ((zPhys - a.phys) / (b.phys - a.phys)) * (b.vis - a.vis);
  }
};

CONFIG.Z_CONTACT     = Coord.physZToVisZ(CONFIG.TABLE_L_M + 0.20);
CONFIG.OPP_Z_CONTACT = Coord.physZToVisZ(-0.20);

CONFIG.TIMING_WINDOW_M = 0.20;                                       // 수직면 전후 20cm (그라데이션·탑스핀 유효 구간)
CONFIG.MISS_Z_M        = CONFIG.TABLE_L_M + 1.35;                    // 중진(105cm) 통과 후 30cm 지점
CONFIG.FLOOR_Y         = -(CONFIG.TABLE_H_M / CONFIG.NET_H_M) * CONFIG.NET_H; // 바닥 높이(y)

CONFIG.AIR_DRAG_PRE    = 0.14; // 바운스 전 공기저항 계수 (실제 탁구공 물리치 근사)
CONFIG.AIR_DRAG_POST   = 0.45; // 바운스 후 감속 계수 (0.30~0.60 범위로 체감 속도 조절)

export const Camera = (() => {
  const pos = [0.62, 1.42, 5.15];
  const target = [-0.08, -0.52, 1.85];
  const fovDeg = 42;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  const norm = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  const fwd = norm(sub(target, pos));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const focal = (CONFIG.H / 2) / Math.tan((fovDeg * Math.PI) / 360);

  return {
    project(x, z, y = 0) {
      let zProj = z;
      if (z > 1.0) {
        // 왼쪽(x < 0, 포핸드)일수록 간격 확장, 오른쪽(x > 0, 백핸드)일수록 축소
        const clampedX = Math.max(-0.6, Math.min(0.6, x));
        const depthScale = 1 - clampedX * 0.15; // 0.35~0.55 범위로 강도 조절
        zProj = 1.0 + (z - 1.0) * depthScale;
      }

      const wx = x * CONFIG.TABLE_W_M;
      const wy = (y / CONFIG.NET_H) * CONFIG.NET_H_M;
      const wz = zProj * CONFIG.TABLE_L_M;
      const vx = wx - pos[0];
      const vy = wy - pos[1];
      const vz = wz - pos[2];

      const cx = vx * right[0] + vy * right[1] + vz * right[2];
      const cy = vx * up[0]    + vy * up[1]    + vz * up[2];
      const cz = Math.max(0.15, vx * fwd[0] + vy * fwd[1] + vz * fwd[2]);

      return {
        x: CONFIG.W / 2 + (cx / cz) * focal * CONFIG.VIEW_WIDTH_SCALE,
        y: CONFIG.H / 2 - (cy / cz) * focal,
        scale: focal / (cz * 320)
      };
    }
  };
})();