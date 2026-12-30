import { CONFIG, Coord, Camera } from './config.js';
import { SHOTS, ShotUtils } from './shots.js';
import { AudioFX } from './audio.js';
import { Renderer } from './renderer.js';
import { SCENARIOS } from '../scenarios/index.js';

export class SimulationEngine {
  constructor(canvas, ui, hooks = {}) {

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.onBeforeTick = hooks.onBeforeTick || null;
    this.scenario = null;
    this.lastTime = performance.now();
    this.state = this._createInitialState();
  }

  _createInitialState() {
    return {
      idle: true,          // 추가: 초기 정지(대기) 상태
      playing: false,      // 변경: 시작 전에는 false
      waitingForInput: false,
      countdown: 0,
      lastCountdownInt: 0,
      seg: null,
      elapsed: 0,
      trail: [],
      playedEvents: new Set(),
      pendingSwingAnim: null,
      opp:     { x: 0, z: CONFIG.OPP_Z_CLOSE, targetZ: CONFIG.OPP_Z_CLOSE, dotPos: 0 },
      partner: { x: CONFIG.PARTNER_CLEAR_X, z: CONFIG.PARTNER_CLEAR_Z, targetZ: CONFIG.PARTNER_CLEAR_Z, dotPos: 0 },
      scenarioData: {}
    };
  }

  setScenario(scenarioId) {
    const next = SCENARIOS[scenarioId];
    if (!next) return;
    this.scenario = next;
    this.state = this._createInitialState();
    this.state.scenarioData = this.scenario.initScenarioData();
    this.ui.applyScenarioConfig(this.scenario); // 추가: 시나리오별 버튼 라벨·기본 옵션 반영
    this.ui.syncPlayButton(false, true);
    this.ui.syncWaiting(false);
    this.ui.syncReplayButton(false);
    this.ui.updateBadges(this);
  }

  setWaitingForInput(isWaiting) {
    this.state.waitingForInput = isWaiting;
    this.ui.syncWaiting(isWaiting);
    this.ui.updateBadges(this);
  }

  updateBackswingAnim() {
    const s = this.state.seg;
    if (!s) {
      this.state.opp.dotPos = 0;
      this.state.partner.dotPos = 0;
      return;
    }

    let receiver = null;
    let other = null;
    if (s.direction === 'near_to_opp') {
      receiver = this.state.opp;
      other = this.state.partner;
    } else if (s.direction === 'opp_to_near' && s.hitter === 'partner') {
      receiver = this.state.partner;
      other = this.state.opp;
    } else {
      this.state.opp.dotPos = 0;
      this.state.partner.dotPos = 0;
      return;
    }

    other.dotPos = 0;

    const useBlockAnim = s.nextIsBlock || (s.sh.type === 'backspin' && s.nextShotKey === 'noSpin');
    let targetDot = 0;
    if (s.nextShotKey && !useBlockAnim) {
      const swing = SHOTS[s.nextShotKey].swing;
      if (swing === 'topspin') targetDot = 1;
      else if (swing === 'backspin') targetDot = -1;
    }

    const tBounce = s.tBounce;
    const tStart = tBounce * 0.40; // 백스윙 시작 시점 (더 앞당기려면 0.30~0.35로 조정)

    if (targetDot === 0 || this.state.elapsed < tStart) {
      receiver.dotPos = 0;
    } else if (this.state.elapsed < tBounce) {
      const p = (this.state.elapsed - tStart) / Math.max(0.05, tBounce - tStart);
      const eased = 1 - (1 - p) * (1 - p); // Ease-out: 바운스 순간에 딱 맞춰 완료
      receiver.dotPos = targetDot * eased;
    } else {
      receiver.dotPos = targetDot;
    }
  }

  triggerPreSwing(s) {
    if (!s.nextShotKey) return;
    const useBlockAnim = s.nextIsBlock || (s.sh.type === 'backspin' && s.nextShotKey === 'noSpin');

    if (s.direction === 'near_to_opp') {
      this.state.playedEvents.add('preSwing');
      const dur = useBlockAnim ? 0.28 : 0.38;
      this.state.pendingSwingAnim = {
        who: 'opp',
        type: useBlockAnim ? 'block' : SHOTS[s.nextShotKey].swing,
        color: ShotUtils.getSwingColor(s.nextShotKey, useBlockAnim),
        timer: dur, dur
      };
    } else if (s.direction === 'opp_to_near' && s.hitter === 'partner') {
      this.state.playedEvents.add('preSwing');
      const dur = useBlockAnim ? 0.28 : 0.34;
      this.state.pendingSwingAnim = {
        who: 'partner',
        type: useBlockAnim ? 'block' : SHOTS[s.nextShotKey].swing,
        color: ShotUtils.getSwingColor(s.nextShotKey, useBlockAnim),
        timer: dur, dur
      };
    }
  }

  startSegment(direction, shotKey, hitter, startX, startZ = null, isBlock = false, fixedOpts = null, startY = 0.10) {
    const sh = SHOTS[shotKey];
    const fullEndX = (fixedOpts && fixedOpts.endX !== undefined)
      ? fixedOpts.endX
      : (Math.random() - 0.5) * 0.68;

    const bounceZ = (fixedOpts && fixedOpts.bounceZ !== undefined)
      ? fixedOpts.bounceZ
      : (() => {
          const baseZ = sh.bounceRange
            ? sh.bounceRange[0] + Math.random() * (sh.bounceRange[1] - sh.bounceRange[0])
            : sh.bounceZ;
          return direction === 'near_to_opp' ? (1.0 - baseZ) : baseZ;
        })();

    let zStart, zFullEnd;
    let nextShotKey = null;
    let nextIsBlock = false;

    if (direction === 'near_to_opp') {
      zStart = startZ !== null ? startZ : (hitter === 'partner' ? this.state.partner.z : CONFIG.Z_HALF_MID);
      this.state.opp.targetZ = ShotUtils.getOppZ(shotKey);
      zFullEnd = this.state.opp.targetZ;
      if (fixedOpts && fixedOpts.nextShotKey) {
        nextShotKey = fixedOpts.nextShotKey;
        nextIsBlock = !!fixedOpts.nextIsBlock;
      } else {
        const oppNext = this.scenario.resolveAiShot(shotKey);
        nextShotKey = oppNext.shotKey;
        nextIsBlock = oppNext.isBlock;
      }
    } else {
      zStart = startZ !== null ? startZ : this.state.opp.z;
      zFullEnd = ShotUtils.getTargetZ(shotKey);
      if (hitter === 'partner') {
        this.state.partner.targetZ = zFullEnd;
        if (fixedOpts && fixedOpts.nextShotKey) {
          nextShotKey = fixedOpts.nextShotKey;
          nextIsBlock = !!fixedOpts.nextIsBlock;
        } else {
          const partnerNext = this.scenario.resolveAiShot(shotKey);
          nextShotKey = partnerNext.shotKey;
          nextIsBlock = partnerNext.isBlock;
        }
      }
    }

    const isIncomingBackspin = sh.type === 'backspin';
    const isAiBackspinReturn = !!(nextShotKey && !nextIsBlock && SHOTS[nextShotKey].swing === 'backspin');
    const isMyBackspinReceive = direction === 'opp_to_near' && hitter === 'me' && isIncomingBackspin;
    const isBodyStepIn = isIncomingBackspin && isAiBackspinReturn && !isMyBackspinReceive;
    const isApexHit = isMyBackspinReceive || isBodyStepIn;

    const xStartM   = startX * CONFIG.TABLE_W_M;
    const xFullEndM = fullEndX * CONFIG.TABLE_W_M;
    const zStartM   = Coord.visZToPhysZ(zStart);
    const zFullEndM = Coord.visZToPhysZ(zFullEnd);
    const zBounceM  = bounceZ * CONFIG.TABLE_L_M;

    const totalDzM = zFullEndM - zStartM;
    const bounceFrac = Math.abs(totalDzM) > 1e-4
      ? Math.min(0.95, Math.max(0.05, (zBounceM - zStartM) / totalDzM))
      : 0.72;
    const xBounceM = xStartM + (xFullEndM - xStartM) * bounceFrac;

    const xEndM = isApexHit ? (xBounceM + (xFullEndM - xBounceM) * 0.5) : xFullEndM;
    const zEndM = isApexHit ? (zBounceM + (zFullEndM - zBounceM) * 0.5) : zFullEndM;
    const endX  = xEndM / CONFIG.TABLE_W_M;
    const zEnd  = Coord.physZToVisZ(zEndM);

    const dPreM  = Math.hypot(xBounceM - xStartM, zBounceM - zStartM);
    const dPostM = Math.hypot(xEndM - xBounceM,   zEndM - zBounceM);

    const dRefM = 0.45 + sh.bounceZ * CONFIG.TABLE_L_M;
    const distRatio = Math.min(1.32, Math.max(0.78, dPreM / dRefM));

    const vPre  = sh.baseV * Math.pow(distRatio, sh.powerExp);
    const vPost = vPre * sh.postRatio;

    const tBounce = Math.max(0.18, dPreM / vPre);
    const tPost   = Math.max(isApexHit ? 0.14 : 0.11, dPostM / vPost);
    const endY    = (isApexHit || sh.risingHit) ? sh.postH : 0.10;

    const seg = {
      direction, shotKey, sh, hitter,
      isBlock, isApexHit, isBodyStepIn,
      startX, endX, fullEndX, bounceZ, zStart, zEnd, zFullEnd,
      startY, endY,
      xStartM, xBounceM, xEndM,
      zStartM, zBounceM, zEndM,
      partnerStartX: this.state.partner.x,
      partnerStartZ: this.state.partner.z,
      nextShotKey, nextIsBlock,
      tBounce, tPost,
      tHitEnd: tBounce + tPost
    };

    if (this.scenario.onSegmentCreated) {
      this.scenario.onSegmentCreated(this, seg, fixedOpts);
    }

    this.state.seg = seg;
    this.state.elapsed = 0;
    this.state.trail = [];
    this.state.playedEvents.clear();

    this.setWaitingForInput(false);
    this.ui.syncReplayButton(this.scenario.canReplay(this));
    this.ui.updateBadges(this);
  }

  executeMySwing(swingType) {
    if (!this.state.seg || !this.state.waitingForInput) return;
    const s = this.state.seg;
    const nextKey = this.scenario.resolveReturnShot(s.shotKey, swingType);
    const isBlock = swingType === 'flat';
    const dur = isBlock ? 0.28 : 0.34;
    this.state.pendingSwingAnim = {
      who: 'me',
      type: isBlock ? 'block' : SHOTS[nextKey].swing,
      color: ShotUtils.getSwingColor(nextKey, isBlock),
      timer: dur, dur
    };
    this.setWaitingForInput(false);
    this.startSegment('near_to_opp', nextKey, 'me', s.endX, s.zEnd, isBlock, null, s.endY);
  }

  replay() {
    if (!this.scenario.canReplay(this)) return;
    this.state.idle = false;
    if (!this.state.playing) {
      this.state.playing = true;
      this.ui.syncPlayButton(true, false);
    }
    this.state.countdown = 0;
    this.scenario.replay(this);
  }

  scheduleRestart() {
    const opts = this.ui.getOptions();
    this.state.idle = false;
    this.state.playing = true;
    this.ui.syncPlayButton(true, false);
    this.state.countdown = 3.0;
    this.state.lastCountdownInt = 3;
    this.state.seg = null;
    this.state.trail = [];
    this.state.pendingSwingAnim = null;
    this.state.opp.dotPos = 0;
    this.state.partner.dotPos = 0;
    this.state.partner.x = CONFIG.PARTNER_CLEAR_X;
    this.state.partner.z = CONFIG.PARTNER_CLEAR_Z;
    this.state.partner.targetZ = CONFIG.PARTNER_CLEAR_Z;
    if (this.state.scenarioData) {
      this.state.scenarioData.replaySnap = null;
    }
    this.ui.syncReplayButton(false);
    this.setWaitingForInput(false);
    AudioFX.beep(660, 0.05, 0.08, opts.sound);
    this.ui.updateBadges(this);
  }

  togglePlay() {
    if (this.state.idle) {
      this.scheduleRestart();
      return;
    }
    this.state.playing = !this.state.playing;
    this.ui.syncPlayButton(this.state.playing, false);
  }

  tick(now) {
    if (this.onBeforeTick) this.onBeforeTick(now);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const opts = this.ui.getOptions();

    if (this.state.playing) {
      if (this.state.countdown > 0) {
        this.state.countdown -= dt;
        const curInt = Math.ceil(this.state.countdown);
        if (curInt > 0 && curInt < this.state.lastCountdownInt) {
          this.state.lastCountdownInt = curInt;
          AudioFX.beep(660, 0.05, 0.08, opts.sound);
        }
        this.ui.updateBadges(this);
        if (this.state.countdown <= 0) {
          this.state.countdown = 0;
          this.scenario.startNewRally(this);
        }
      } else if (this.state.seg && !this.state.waitingForInput) {
        const s = this.state.seg;
        this.state.elapsed += dt * opts.speed;
        if (this.state.pendingSwingAnim) {
          this.state.pendingSwingAnim.timer -= dt * opts.speed;
        }

        const dynamicLead = Math.min(CONFIG.SWING_LEAD, s.tPost * 0.75);
        if (this.state.elapsed >= s.tHitEnd - dynamicLead && !this.state.playedEvents.has('preSwing')) {
          this.triggerPreSwing(s);
        }

        AudioFX.checkSegmentSounds(s, this.state.elapsed, this.state.playedEvents, opts.sound);

        const b = ShotUtils.computeBallState(s, this.state.elapsed, false, opts.blind);
        const p = Camera.project(b.x, b.z, b.y);
        this.state.trail.push({ x: p.x, y: p.y, color: b.color });
        if (this.state.trail.length > 16) this.state.trail.shift();

        this.ui.updateBadges(this);
        if (this.state.elapsed >= s.tHitEnd) {
          this.scenario.advanceRally(this);
        }
      }
    }

    this.scenario.updateActors(this);
    this.updateBackswingAnim();
    Renderer.renderFrame(this.ctx, this.canvas, this, opts);
    requestAnimationFrame((t) => this.tick(t));
  }

  start() {
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.tick(t));
  }
}