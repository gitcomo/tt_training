import { CONFIG } from '../core/config.js';
import { SHOTS, ShotUtils } from '../core/shots.js';


export const singlesCutDrive = {
  id: 'singlesCutDrive',
  name: '단식 커트→드라이브 전환',
  hasPartner: false,
  showOppGuides: true,
  ui: {
    swingLabels: {
      topspin: '루프 / 드라이브 마무리',
      backspin: '커트 유지'
    },
    defaultOptions: {
      blind: false // 구질·전술 단계를 보면서 연습하도록 기본 해제
    }
  },

  initScenarioData() {
    return {
      phase: 'cut',       // 'cut' (커트 대치) | 'attack' (루프 후 드라이브 전개)
      rallyCount: 0,
      replaySnap: null
    };
  },


  resolveReturnShot(incomingShotKey, swingType) {
    const incomingType = SHOTS[incomingShotKey].type;

    if (swingType === 'flat') {
      return incomingType === 'topspin' ? 'midTopspin' : 'noSpin';
    }

    if (swingType === 'topspin') {
      // 낮은 하회전 → 루프 드라이브로 선제 (1단계)
      if (incomingShotKey === 'shortBackspin' || incomingShotKey === 'longBackspin') {
        return 'loopTopspin';
      }
      // 뜬 하회전이나 상대 블록 → 파워 드라이브 마무리 (2단계)
      if (
        incomingShotKey === 'backspin_2' ||
        incomingShotKey === 'backspin_4' ||
        incomingShotKey === 'midTopspin'
      ) {
        return 'powerTopspin';
      }
      return 'midTopspin';
    }

    // 하향 스윙: 커트 대치 유지 또는 상회전 커트 수비
    if (incomingType === 'backspin') {
      return Math.random() < 0.65 ? 'longBackspin' : 'shortBackspin';
    }
    return 'backspin_2';
  },

  resolveAiShot(incomingShotKey) {
    const r = Math.random();

    // 내가 루프 드라이브를 걸면 상대는 주로 블록(85%)으로 받아넘김
    if (incomingShotKey === 'loopTopspin') {
      if (r < 0.85) return { shotKey: 'midTopspin', isBlock: true };
      return { shotKey: 'midTopspin', isBlock: false };
    }

    // 내가 파워/중간 드라이브를 치면 블록(60%) 또는 카운터(40%)
    if (incomingShotKey === 'powerTopspin' || incomingShotKey === 'midTopspin') {
      if (r < 0.60) return { shotKey: 'midTopspin', isBlock: true };
      return { shotKey: 'powerTopspin', isBlock: false };
    }

    // 커트 대치 중에는 하회전 위주(가끔 뜬 커트 찬스볼 섞음)
    if (r < 0.45) return { shotKey: 'longBackspin', isBlock: false };
    if (r < 0.80) return { shotKey: 'shortBackspin', isBlock: false };
    return { shotKey: 'backspin_2', isBlock: false };
  },

  startNewRally(engine) {
    const { state } = engine;
    const data = state.scenarioData;
    data.phase = 'cut';
    data.rallyCount = 0;

    // 상대가 하회전(긴 커트 60% / 짧은 커트 40%)으로 선공 시작
    const firstKey = Math.random() < 0.6 ? 'longBackspin' : 'shortBackspin';

    state.opp.x = (Math.random() - 0.5) * 0.45;
    state.opp.targetZ = ShotUtils.getOppZ(firstKey);
    state.opp.z = state.opp.targetZ;
    state.opp.dotPos = 0;

    state.pendingSwingAnim = {
      who: 'opp',
      type: 'backspin',
      color: ShotUtils.getSwingColor(firstKey),
      timer: 0.38,
      dur: 0.38
    };

    engine.startSegment('opp_to_near', firstKey, 'me', state.opp.x, state.opp.z);
  },

  onSegmentCreated(engine, seg, fixedOpts) {
    const { state } = engine;
    const data = state.scenarioData;

    // 내 타구 결과에 따라 현재 전술 단계 갱신
    if (seg.direction === 'near_to_opp' && seg.hitter === 'me') {
      data.rallyCount += 1;
      data.phase = SHOTS[seg.shotKey].type === 'topspin' ? 'attack' : 'cut';
      return;
    }

    // 리플레이 실행 중에는 스냅샷 덮어쓰지 않음
    if (fixedOpts && fixedOpts.isReplay) return;

    // 상대가 내게 보낸 직전 타구를 리플레이 스냅샷으로 저장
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
        phase: data.phase,
        swingAnim: state.pendingSwingAnim
          ? { ...state.pendingSwingAnim, timer: state.pendingSwingAnim.dur }
          : null
      };
    }
  },

  advanceRally(engine) {
    const { state } = engine;
    const s = state.seg;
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

      // 루프 드라이브 직후 상대 블록은 반대 코스로 빼서 좌우 스텝 전환 유도
      let fixedOpts = null;
      if (s.shotKey === 'loopTopspin' && oppNext.isBlock) {
        const oppositeDir = s.startX >= 0 ? -1 : 1;
        const targetX = oppositeDir * (0.18 + Math.random() * 0.16);
        fixedOpts = { endX: targetX };
      }

      const ballStartZ = s.isApexHit ? s.zEnd : state.opp.z;
      engine.startSegment(
        'opp_to_near',
        oppNext.shotKey,
        'me',
        s.endX,
        ballStartZ,
        oppNext.isBlock,
        fixedOpts,
        s.endY
      );
    } else {
      // 공이 내 타점에 도착하면 스윙 입력 대기
      state.elapsed = s.tHitEnd;
      engine.setWaitingForInput(true);
    }
  },

  updateActors(engine) {
    const { state } = engine;
    const s = state.seg;
    const anim = state.pendingSwingAnim;

    // 단식이므로 상대 위치와 라켓 준비점만 갱신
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
    state.scenarioData.phase = snap.phase;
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
    return '상대 커트 선공';
  },

  getBadgeStatus(engine, isBlind) {
    const { state } = engine;
    const data = state.scenarioData;

    if (state.countdown > 0) {
      const sec = Math.ceil(state.countdown);
      return {
        turnText: `${sec}초 뒤 시작 (단식 커트→드라이브)`,
        turnClass: 'badge wait',
        shotText: '준비 중...',
        shotClass: 'badge'
      };
    }

    const s = state.seg;
    if (!s) return null;

    const phaseTag = data.phase === 'cut' ? '[커트 대치]' : '[드라이브 전개]';
    const oppPrefix = s.isBlock ? '상대 블록: ' : '상대: ';

    if (state.waitingForInput) {
      const guide = s.isApexHit
        ? '커트 유지(하향) 또는 루프 선제(상향)'
        : (s.isBlock ? '블록 찬스! 마무리 스윙 선택' : '스윙 버튼 선택');
      return {
        turnText: `${phaseTag} ${guide}`,
        turnClass: 'badge wait',
        shotText: oppPrefix + s.sh.name,
        shotClass: 'badge ' + s.sh.type
      };
    }

    if (s.direction === 'near_to_opp') {
      return {
        turnText: `${phaseTag} ${s.isBlock ? '내 블록' : '내 타구'} → 상대`,
        turnClass: 'badge ' + s.sh.type,
        shotText: (s.isBlock ? '블록: ' : '') + s.sh.name,
        shotClass: 'badge ' + s.sh.type
      };
    }

    const hideShot = isBlind && state.elapsed < s.tBounce + 0.05;
    return {
      turnText: `${phaseTag} 상대 타구 다가오는 중`,
      turnClass: 'badge',
      shotText: hideShot
        ? (s.isBlock ? '상대 블록 코스 확인 중...' : '상대 구질 판단 중...')
        : oppPrefix + s.sh.name,
      shotClass: hideShot ? 'badge' : ('badge ' + s.sh.type)
    };
  }
};