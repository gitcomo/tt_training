import { CONFIG } from '../core/config.js';
import { SHOTS, ShotUtils } from '../core/shots.js';

// 왼손잡이 기준: 포핸드 = 좌측(-1), 백핸드 = 우측(+1)
// 오른손잡이 기준으로 바꿀 때는 FH_SIGN = 1 로 변경
const FH_SIGN = -1;

const ZONES = {
  FH:  { label: '포핸드', min: 0.24, max: 0.42, sign: FH_SIGN },
  MID: { label: '미들',   min: -0.08, max: 0.08, sign: 1 },
  BH:  { label: '백핸드', min: 0.24, max: 0.42, sign: -FH_SIGN }
};

// 초반 5구 정규 패턴: 백 → 포 → 백 → 미들 → 포 (이후 불규칙 전환)
const PATTERN = ['BH', 'FH', 'BH', 'MID', 'FH'];
const ALL_ZONES = ['FH', 'MID', 'BH'];

function pickZoneX(zoneKey) {
  const z = ZONES[zoneKey];
  if (zoneKey === 'MID') {
    return z.min + Math.random() * (z.max - z.min);
  }
  const mag = z.min + Math.random() * (z.max - z.min);
  return z.sign * mag;
}

export const fhBhFootwork = {
  id: 'fhBhFootwork',
  name: '포핸드-백핸드 전환 스텝',
  hasPartner: false,
  showOppGuides: true,

  initScenarioData() {
    return {
      stepIndex: 0,       // 정규 패턴 진행 인덱스
      rallyCount: 0,
      prevZone: null,
      currentZone: 'BH',
      replaySnap: null
    };
  },

  resolveReturnShot(incomingShotKey, swingType) {
    const incomingType = SHOTS[incomingShotKey].type;

    if (swingType === 'flat') {
      return incomingType === 'topspin' ? 'midTopspin' : 'noSpin';
    }

    if (swingType === 'topspin') {
      if (incomingType === 'backspin') return 'loopTopspin';
      if (incomingShotKey === 'midTopspin') return Math.random() < 0.45 ? 'powerTopspin' : 'midTopspin';
      return 'midTopspin';
    }

    // 하향 스윙: 템포를 끊는 커트 전환
    if (incomingType === 'topspin') return 'longBackspin';
    return Math.random() < 0.5 ? 'longBackspin' : 'shortBackspin';
  },

  resolveAiShot(incomingShotKey) {
    const r = Math.random();

    // 상회전 랠리: 75cm(중간) 위주 + 100cm(파워)로 전후 스텝 변화 유도
    if (incomingShotKey === 'midTopspin') {
      if (r < 0.65) return { shotKey: 'midTopspin', isBlock: true };
      if (r < 0.90) return { shotKey: 'powerTopspin', isBlock: false };
      return { shotKey: 'midTopspin', isBlock: false };
    }
    if (incomingShotKey === 'powerTopspin') {
      if (r < 0.75) return { shotKey: 'midTopspin', isBlock: true };
      return { shotKey: 'powerTopspin', isBlock: false };
    }
    if (incomingShotKey === 'loopTopspin') {
      if (r < 0.80) return { shotKey: 'midTopspin', isBlock: true };
      return { shotKey: 'powerTopspin', isBlock: false };
    }

    // 하회전 응수: 다시 상회전 전환 유도(루프) 또는 커트 연결
    if (r < 0.55) return { shotKey: 'loopTopspin', isBlock: false };
    return { shotKey: 'longBackspin', isBlock: false };
  },

  _pickNextZone(data) {
    if (data.stepIndex < PATTERN.length) {
      const zone = PATTERN[data.stepIndex];
      data.stepIndex += 1;
      return zone;
    }
    // 정규 패턴 종료 후: 직전 코스와 다른 코스 중 랜덤 선택 (항상 스텝 전환 발생)
    const candidates = ALL_ZONES.filter((z) => z !== data.currentZone);
    return candidates[Math.floor(Math.random() * candidates.length)];
  },

  startNewRally(engine) {
    const { state } = engine;
    const data = state.scenarioData;
    data.stepIndex = 0;
    data.rallyCount = 0;
    data.prevZone = null;

    const firstZone = this._pickNextZone(data);
    data.currentZone = firstZone;
    const firstKey = 'midTopspin';
    const targetX = pickZoneX(firstZone);

    state.opp.x = (Math.random() - 0.5) * 0.30;
    state.opp.targetZ = ShotUtils.getOppZ(firstKey);
    state.opp.z = state.opp.targetZ;
    state.opp.dotPos = 0;

    state.pendingSwingAnim = {
      who: 'opp',
      type: 'topspin',
      color: ShotUtils.getSwingColor(firstKey),
      timer: 0.38,
      dur: 0.38
    };

    engine.startSegment(
      'opp_to_near',
      firstKey,
      'me',
      state.opp.x,
      state.opp.z,
      false,
      { endX: targetX }
    );
  },

  onSegmentCreated(engine, seg, fixedOpts) {
    const { state } = engine;
    const data = state.scenarioData;

    if (seg.direction === 'near_to_opp' && seg.hitter === 'me') {
      data.rallyCount += 1;
      return;
    }

    // 리플레이 실행 중에는 스냅샷을 덮어쓰지 않음
    if (fixedOpts && fixedOpts.isReplay) return;

    if (seg.direction === 'opp_to_near' && seg.hitter === 'me') {
      data.replaySnap = {
        shotKey: seg.shotKey,
        isBlock: seg.isBlock,
        startX: seg.startX,
        endX: seg.fullEndX,
        bounceZ: seg.bounceZ,
        zStart: seg.zStart,
        startY: seg.startY,
        oppX: state.opp.x,
        oppZ: state.opp.z,
        oppTargetZ: state.opp.targetZ,
        stepIndex: data.stepIndex,
        prevZone: data.prevZone,
        currentZone: data.currentZone,
        swingAnim: state.pendingSwingAnim
          ? { ...state.pendingSwingAnim, timer: state.pendingSwingAnim.dur }
          : null
      };
    }
  },

  advanceRally(engine) {
    const { state } = engine;
    const s = state.seg;
    const data = state.scenarioData;
    const hadPreSwing = state.playedEvents.has('preSwing');

    if (s.direction === 'near_to_opp') {
      const oppNext = s.nextShotKey
        ? { shotKey: s.nextShotKey, isBlock: !!s.nextIsBlock }
        : this.resolveAiShot(s.shotKey);

      if (!hadPreSwing) {
        const useBlockAnim = oppNext.isBlock || (s.sh.type === 'backspin' && oppNext.shotKey === 'noSpin');
        const dur = useBlockAnim ? 0.28 : 0.38;
        state.pendingSwingAnim = {
          who: 'opp',
          type: useBlockAnim ? 'block' : SHOTS[oppNext.shotKey].swing,
          color: ShotUtils.getSwingColor(oppNext.shotKey, useBlockAnim),
          timer: dur,
          dur
        };
      }

      data.prevZone = data.currentZone;
      data.currentZone = this._pickNextZone(data);
      const targetX = pickZoneX(data.currentZone);
      const ballStartZ = s.isApexHit ? s.zEnd : state.opp.z;

      engine.startSegment(
        'opp_to_near',
        oppNext.shotKey,
        'me',
        s.endX,
        ballStartZ,
        oppNext.isBlock,
        { endX: targetX },
        s.endY
      );
    } else {
      state.elapsed = s.tHitEnd;
      engine.setWaitingForInput(true);
    }
  },

  updateActors(engine) {
    const { state } = engine;
    const s = state.seg;
    const anim = state.pendingSwingAnim;

    if (s && state.playing) {
      const targetX = s.direction === 'near_to_opp' ? s.endX : s.startX;
      const stepInActive = s.direction === 'near_to_opp' && s.isBodyStepIn && state.elapsed >= s.tBounce;
      const desiredZ = stepInActive ? CONFIG.OPP_Z_CONTACT : state.opp.targetZ;
      const zLerp = stepInActive ? 0.38 : 0.25;

      state.opp.x += (targetX - state.opp.x) * 0.25;
      state.opp.z += (desiredZ - state.opp.z) * zLerp;
      if (Math.abs(desiredZ - state.opp.z) < 0.005) state.opp.z = desiredZ;
    }

    const oppSwinging = anim && anim.who === 'opp' && anim.timer > 0;
    if (oppSwinging) {
      state.opp.dotPos = 0;
    } else if (state.playing) {
      let targetPos = 0;
      if (s && s.direction === 'near_to_opp' && state.elapsed >= s.tBounce && s.nextShotKey) {
        targetPos = (!s.nextIsBlock && SHOTS[s.nextShotKey].swing === 'topspin') ? 1 : 0;
      }
      state.opp.dotPos += (targetPos - state.opp.dotPos) * 0.35;
      if (Math.abs(targetPos - state.opp.dotPos) < 0.01) state.opp.dotPos = targetPos;
    }
  },

  canReplay(engine) {
    return !!(engine.state.scenarioData && engine.state.scenarioData.replaySnap);
  },

  replay(engine) {
    const { state } = engine;
    const snap = state.scenarioData.replaySnap;
    if (!snap) return;

    state.opp.x = snap.oppX;
    state.opp.z = snap.oppZ;
    state.opp.targetZ = snap.oppTargetZ;
    state.opp.dotPos = 0;

    state.scenarioData.stepIndex = snap.stepIndex;
    state.scenarioData.prevZone = snap.prevZone;
    state.scenarioData.currentZone = snap.currentZone;
    state.pendingSwingAnim = snap.swingAnim ? { ...snap.swingAnim } : null;

    engine.startSegment(
      'opp_to_near',
      snap.shotKey,
      'me',
      snap.startX,
      snap.zStart,
      snap.isBlock,
      {
        endX: snap.endX,
        bounceZ: snap.bounceZ,
        isReplay: true
      },
      snap.startY ?? 0.10
    );
  },

  getCountdownSubtitle() {
    return '백→포 전환 스텝 시작';
  },

  getBadgeStatus(engine, isBlind) {
    const { state } = engine;
    const data = state.scenarioData;

    if (state.countdown > 0) {
      const sec = Math.ceil(state.countdown);
      return {
        turnText: `${sec}초 뒤 시작 (포핸드-백핸드 전환)`,
        turnClass: 'badge wait',
        shotText: '준비 중...',
        shotClass: 'badge'
      };
    }

    const s = state.seg;
    if (!s) return null;

    const isRandomPhase = data.stepIndex >= PATTERN.length && data.rallyCount >= PATTERN.length;
    const phaseTag = isRandomPhase
      ? '[불규칙 전환]'
      : `[패턴 ${Math.min(data.stepIndex, PATTERN.length)}/${PATTERN.length}]`;

    const curLabel = ZONES[data.currentZone].label;
    const moveLabel = data.prevZone
      ? `${ZONES[data.prevZone].label} → ${curLabel}`
      : `${curLabel} 스타트`;

    const oppPrefix = s.isBlock ? '상대 블록: ' : '상대: ';

    if (state.waitingForInput) {
      return {
        turnText: `${phaseTag} ${moveLabel} · 스윙 선택`,
        turnClass: 'badge wait',
        shotText: `${oppPrefix}${s.sh.name}`,
        shotClass: 'badge ' + s.sh.type
      };
    }

    if (s.direction === 'near_to_opp') {
      return {
        turnText: `${phaseTag} ${curLabel} ${s.isBlock ? '블록' : '타구'} → 상대`,
        turnClass: 'badge ' + s.sh.type,
        shotText: (s.isBlock ? '블록: ' : '') + s.sh.name,
        shotClass: 'badge ' + s.sh.type
      };
    }

    const hideInfo = isBlind && state.elapsed < s.tBounce + 0.05;
    return {
      turnText: hideInfo
        ? `${phaseTag} 코스 판단 중...`
        : `${phaseTag} ${moveLabel}`,
      turnClass: 'badge',
      shotText: hideInfo
        ? '상대 구질 판단 중...'
        : `${oppPrefix}${s.sh.name}`,
      shotClass: hideInfo ? 'badge' : ('badge ' + s.sh.type)
    };
  }
};