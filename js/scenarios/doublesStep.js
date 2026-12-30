import { CONFIG } from '../core/config.js';
import { SHOTS, ShotUtils } from '../core/shots.js';

export const doublesStep = {
  id: 'doublesStep',
  name: '복식 스텝 연습',
  hasPartner: true,
  showOppGuides: true,

  initScenarioData() {
    return { nextStarter: 'partner', replaySnap: null };
  },

  resolveReturnShot(incomingShotKey, swingType) {
    const incomingType = SHOTS[incomingShotKey].type;

    if (swingType === 'flat') {
      if (incomingShotKey === 'powerTopspin' || incomingShotKey === 'loopTopspin') {
        return 'midTopspin';
      }
      return 'noSpin';
    }

    if (incomingShotKey === 'noSpin') {
      if (swingType === 'topspin') return 'midTopspin';
      return Math.random() < 0.5 ? 'backspin_2' : 'backspin_4';
    }
    if (swingType === 'topspin') {
      if (incomingShotKey === 'backspin_4') return 'powerTopspin';
      if (incomingShotKey === 'backspin_2') return 'midTopspin';
      if (incomingType === 'backspin') return 'loopTopspin';
      if (incomingShotKey === 'midTopspin') return 'powerTopspin';
      return 'midTopspin';
    }
    if (incomingShotKey === 'backspin_4') return 'backspin_2';
    if (incomingShotKey === 'backspin_2') return 'longBackspin';
    if (incomingShotKey === 'loopTopspin') return 'backspin_4';
    if (incomingShotKey === 'midTopspin' || incomingShotKey === 'powerTopspin') {
      return 'longBackspin';
    }
    return incomingShotKey;
  },

  resolveAiShot(incomingShotKey) {
    const r = Math.random();
    if (incomingShotKey === 'noSpin') {
      if (r < 0.50) return { shotKey: 'midTopspin', isBlock: false };
      return { shotKey: r < 0.75 ? 'backspin_2' : 'backspin_4', isBlock: false };
    }
    if (incomingShotKey === 'backspin_4') {
      return { shotKey: r < 0.60 ? 'powerTopspin' : 'backspin_2', isBlock: false };
    }
    if (incomingShotKey === 'backspin_2') {
      return { shotKey: r < 0.60 ? 'midTopspin' : 'longBackspin', isBlock: false };
    }
    if (incomingShotKey === 'midTopspin') {
      if (r < 0.10) return { shotKey: 'longBackspin', isBlock: false };
      if (r < 0.20) return { shotKey: 'noSpin', isBlock: true };
      return { shotKey: r < 0.65 ? 'powerTopspin' : 'midTopspin', isBlock: false };
    }
    if (incomingShotKey === 'powerTopspin') {
      if (r < 0.20) return { shotKey: 'powerTopspin', isBlock: false };
      return { shotKey: 'midTopspin', isBlock: true };
    }
    if (incomingShotKey === 'loopTopspin') {
      if (r < 0.80) return { shotKey: 'midTopspin', isBlock: true };
      return { shotKey: r < 0.90 ? 'powerTopspin' : 'backspin_4', isBlock: false };
    }
    if (incomingShotKey === 'longBackspin' || incomingShotKey === 'shortBackspin') {
      if (r < 0.30) return { shotKey: 'noSpin', isBlock: false };
      if (r < 0.55) return { shotKey: 'longBackspin', isBlock: false };
      if (r < 0.75) return { shotKey: 'shortBackspin', isBlock: false };
      return { shotKey: 'loopTopspin', isBlock: false };
    }
    return { shotKey: 'midTopspin', isBlock: false };
  },

  startNewRally(engine) {
    const { state } = engine;
    const data = state.scenarioData;
    const starter = data.nextStarter;
    data.nextStarter = starter === 'partner' ? 'opp' : 'partner';
    const firstKey = Math.random() < 0.5 ? 'noSpin' : 'longBackspin';

    state.opp.dotPos = 0;
    state.partner.dotPos = 0;

    if (starter === 'partner') {
      state.partner.x = (Math.random() - 0.5) * 0.55;
      state.partner.targetZ = ShotUtils.getTargetZ(firstKey);
      state.partner.z = state.partner.targetZ;
      state.opp.targetZ = ShotUtils.getOppZ(firstKey);
      state.opp.z = state.opp.targetZ;
      state.pendingSwingAnim = {
        who: 'partner', type: 'backspin',
        color: ShotUtils.getSwingColor(firstKey), timer: 0.34, dur: 0.34
      };
      engine.startSegment('near_to_opp', firstKey, 'partner', state.partner.x, state.partner.z);
    } else {
      state.opp.x = (Math.random() - 0.5) * 0.55;
      state.opp.targetZ = ShotUtils.getOppZ(firstKey);
      state.opp.z = state.opp.targetZ;
      state.partner.x = CONFIG.PARTNER_CLEAR_X;
      state.partner.z = CONFIG.PARTNER_CLEAR_Z;
      state.partner.targetZ = ShotUtils.getTargetZ(firstKey);
      state.pendingSwingAnim = {
        who: 'opp', type: 'backspin',
        color: ShotUtils.getSwingColor(firstKey), timer: 0.38, dur: 0.38
      };
      engine.startSegment('opp_to_near', firstKey, 'partner', state.opp.x, state.opp.z);
    }
  },

  onSegmentCreated(engine, seg, fixedOpts) {
    if (fixedOpts) return;
    const { state } = engine;
    const data = state.scenarioData;

    if (seg.direction === 'opp_to_near' && seg.hitter === 'partner') {
      data.replaySnap = {
        startDirection: 'opp_to_near',
        step1: {
          shotKey: seg.shotKey, isBlock: seg.isBlock,
          startX: seg.startX, endX: seg.fullEndX, bounceZ: seg.bounceZ,
          zStart: seg.zStart, startY: seg.startY,
          oppX: state.opp.x, oppZ: state.opp.z, oppTargetZ: state.opp.targetZ,
          partnerX: state.partner.x, partnerZ: state.partner.z, partnerTargetZ: state.partner.targetZ,
          nextShotKey: seg.nextShotKey, nextIsBlock: seg.nextIsBlock,
          swingAnim: state.pendingSwingAnim
            ? { ...state.pendingSwingAnim, timer: state.pendingSwingAnim.dur }
            : null
        },
        step2: null,
        step3: null
      };
    } else if (seg.direction === 'near_to_opp' && seg.hitter === 'partner') {
      if (!data.replaySnap) {
        data.replaySnap = {
          startDirection: 'near_to_opp',
          step1: null,
          step2: {
            shotKey: seg.shotKey, isBlock: seg.isBlock,
            startX: seg.startX, endX: seg.fullEndX, bounceZ: seg.bounceZ,
            zStart: seg.zStart, startY: seg.startY,
            oppX: state.opp.x, oppZ: state.opp.z, oppTargetZ: state.opp.targetZ,
            partnerX: state.partner.x, partnerZ: state.partner.z, partnerTargetZ: state.partner.targetZ,
            nextShotKey: seg.nextShotKey, nextIsBlock: seg.nextIsBlock,
            swingAnim: state.pendingSwingAnim
              ? { ...state.pendingSwingAnim, timer: state.pendingSwingAnim.dur }
              : null
          },
          step3: null
        };
      } else if (data.replaySnap.startDirection === 'opp_to_near' && !data.replaySnap.step2) {
        data.replaySnap.step2 = {
          endX: seg.fullEndX, bounceZ: seg.bounceZ,
          nextShotKey: seg.nextShotKey, nextIsBlock: seg.nextIsBlock
        };
      }
    } else if (seg.direction === 'opp_to_near' && seg.hitter === 'me') {
      if (data.replaySnap && !data.replaySnap.step3) {
        data.replaySnap.step3 = { endX: seg.fullEndX, bounceZ: seg.bounceZ };
      }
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
      const nextTarget = s.hitter === 'partner' ? 'me' : 'partner';

      if (!hadPreSwing) {
        const useBlockAnim = oppNext.isBlock || (s.sh.type === 'backspin' && oppNext.shotKey === 'noSpin');
        const dur = useBlockAnim ? 0.28 : 0.38;
        state.pendingSwingAnim = {
          who: 'opp',
          type: useBlockAnim ? 'block' : SHOTS[oppNext.shotKey].swing,
          color: ShotUtils.getSwingColor(oppNext.shotKey, useBlockAnim),
          timer: dur, dur
        };
      }

      const fixedOppReturn = (s.hitter === 'partner' && data.replaySnap && data.replaySnap.step3)
        ? data.replaySnap.step3
        : null;
      const ballStartZ = s.isApexHit ? s.zEnd : state.opp.z;
      engine.startSegment('opp_to_near', oppNext.shotKey, nextTarget, s.endX, ballStartZ, oppNext.isBlock, fixedOppReturn, s.endY);
    } else {
      if (s.hitter === 'me') {
        state.elapsed = s.tHitEnd;
        engine.setWaitingForInput(true);
        return;
      }

      const partnerNext = s.nextShotKey
        ? { shotKey: s.nextShotKey, isBlock: !!s.nextIsBlock }
        : this.resolveAiShot(s.shotKey);
      state.partner.x = s.endX;
      state.partner.z = s.isBodyStepIn ? CONFIG.Z_CONTACT : s.zFullEnd;

      if (!hadPreSwing) {
        const useBlockAnim = partnerNext.isBlock || (s.sh.type === 'backspin' && partnerNext.shotKey === 'noSpin');
        const dur = useBlockAnim ? 0.28 : 0.34;
        state.pendingSwingAnim = {
          who: 'partner',
          type: useBlockAnim ? 'block' : SHOTS[partnerNext.shotKey].swing,
          color: ShotUtils.getSwingColor(partnerNext.shotKey, useBlockAnim),
          timer: dur, dur
        };
      }

      const fixedPartnerHit = (data.replaySnap && data.replaySnap.step2)
        ? data.replaySnap.step2
        : null;
      engine.startSegment('near_to_opp', partnerNext.shotKey, 'partner', s.endX, s.zEnd, partnerNext.isBlock, fixedPartnerHit, s.endY);
    }
  },

  updateActors(engine) {
    const { state } = engine;
    const s = state.seg;
    const anim = state.pendingSwingAnim;

    // 상대 위치 및 라켓 준비점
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

    // 파트너 위치 및 라켓 준비점
    if (s && state.playing) {
      if (s.direction === 'opp_to_near' && s.hitter === 'partner') {
        if (state.elapsed < s.tBounce) {
          const u = Math.min(1, Math.max(0, state.elapsed / s.tBounce));
          const ease = 1 - Math.pow(1 - u, 2);
          state.partner.x = s.partnerStartX + (s.endX - s.partnerStartX) * ease;
          state.partner.z = s.partnerStartZ + (s.zFullEnd - s.partnerStartZ) * ease;
        } else if (s.isBodyStepIn) {
          const uPost = Math.min(1, Math.max(0, (state.elapsed - s.tBounce) / s.tPost));
          const easePost = 1 - Math.pow(1 - uPost, 2);
          state.partner.x = s.endX;
          state.partner.z = s.zFullEnd + (CONFIG.Z_CONTACT - s.zFullEnd) * easePost;
        } else {
          state.partner.x = s.endX;
          state.partner.z = s.zFullEnd;
        }
      } else if (s.direction === 'near_to_opp' && s.hitter === 'partner') {
        if (state.elapsed > 0.15) {
          const u = Math.min(1, (state.elapsed - 0.15) / 0.35);
          const ease = 1 - Math.pow(1 - u, 2);
          state.partner.x = s.partnerStartX + (CONFIG.PARTNER_CLEAR_X - s.partnerStartX) * ease;
          state.partner.z = s.partnerStartZ + (CONFIG.PARTNER_CLEAR_Z - s.partnerStartZ) * ease;
        } else {
          state.partner.x = s.partnerStartX;
          state.partner.z = s.partnerStartZ;
        }
      } else if (!state.waitingForInput) {
        state.partner.x += (CONFIG.PARTNER_CLEAR_X - state.partner.x) * 0.2;
        state.partner.z += (CONFIG.PARTNER_CLEAR_Z - state.partner.z) * 0.2;
      }
    }

    const partnerSwinging = anim && anim.who === 'partner' && anim.timer > 0;
    if (partnerSwinging) {
      state.partner.dotPos = 0;
    } else if (state.playing) {
      let targetPos = 0;
      if (s && s.direction === 'opp_to_near' && s.hitter === 'partner' && state.elapsed >= s.tBounce && s.nextShotKey) {
        targetPos = (!s.nextIsBlock && SHOTS[s.nextShotKey].swing === 'topspin') ? 1 : 0;
      }
      state.partner.dotPos += (targetPos - state.partner.dotPos) * 0.35;
      if (Math.abs(targetPos - state.partner.dotPos) < 0.01) state.partner.dotPos = targetPos;
    }
  },

  canReplay(engine) {
    return !!(engine.state.scenarioData && engine.state.scenarioData.replaySnap);
  },

  replay(engine) {
    const { state } = engine;
    const snapRoot = state.scenarioData.replaySnap;
    if (!snapRoot) return;

    const isOppStart = snapRoot.startDirection === 'opp_to_near';
    const snap = isOppStart ? snapRoot.step1 : snapRoot.step2;

    state.opp.x = snap.oppX;
    state.opp.z = snap.oppZ;
    state.opp.targetZ = snap.oppTargetZ;
    state.opp.dotPos = 0;

    state.partner.x = snap.partnerX;
    state.partner.z = snap.partnerZ;
    state.partner.targetZ = snap.partnerTargetZ;
    state.partner.dotPos = 0;

    state.pendingSwingAnim = snap.swingAnim ? { ...snap.swingAnim } : null;

    engine.startSegment(
      snapRoot.startDirection,
      snap.shotKey,
      'partner',
      snap.startX,
      snap.zStart,
      snap.isBlock,
      {
        endX: snap.endX,
        bounceZ: snap.bounceZ,
        nextShotKey: snap.nextShotKey,
        nextIsBlock: snap.nextIsBlock
      },
      snap.startY ?? 0.10
    );
  },

  getCountdownSubtitle(engine) {
    return engine.state.scenarioData.nextStarter === 'partner' ? '파트너 선공' : '상대 선공';
  },

  getBadgeStatus(engine, isBlind) {
    const { state } = engine;
    if (state.countdown > 0) {
      const sec = Math.ceil(state.countdown);
      const who = state.scenarioData.nextStarter === 'partner' ? '파트너' : '상대';
      return {
        turnText: `${sec}초 뒤 시작 (${who} 선공)`,
        turnClass: 'badge wait',
        shotText: '준비 중...',
        shotClass: 'badge'
      };
    }

    const s = state.seg;
    if (!s) return null;

    const oppPrefix = s.isBlock ? '상대 블록: ' : '상대: ';

    if (state.waitingForInput) {
      return {
        turnText: s.isApexHit ? '내 차례! (정점 대기) 스윙 선택' : '내 차례! 스윙 버튼 선택',
        turnClass: 'badge wait',
        shotText: oppPrefix + s.sh.name,
        shotClass: 'badge ' + s.sh.type
      };
    }

    if (s.direction === 'near_to_opp') {
      return {
        turnText: s.hitter === 'me'
          ? (s.isBlock ? '내 블록 → 상대' : '내 타구 → 상대')
          : (s.isBlock ? '파트너 블록 → 상대' : '파트너 타구 → 상대'),
        turnClass: 'badge ' + s.sh.type,
        shotText: (s.isBlock ? '블록: ' : '') + s.sh.name,
        shotClass: 'badge ' + s.sh.type
      };
    }

    const hideShot = isBlind && state.elapsed < s.tBounce + 0.05;
    return {
      turnText: s.hitter === 'me' ? '내 차례 (다가오는 중)' : '파트너 차례',
      turnClass: 'badge',
      shotText: hideShot
        ? (s.isBlock ? '상대 블록 판단 중...' : '상대 구질 판단 중...')
        : oppPrefix + s.sh.name,
      shotClass: hideShot ? 'badge' : ('badge ' + s.sh.type)
    };
  }
};