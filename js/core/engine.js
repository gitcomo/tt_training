import { CONFIG, Coord, Camera } from './config.js';
import { SHOTS, ShotUtils } from './shots.js';
import { AudioFX } from './audio.js';
import { Renderer } from './renderer.js';
import { PlayerStore } from './players.js';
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
      idle: true,
      playing: false,
      missed: false,
      missReason: '',
      whiffed: false,       // 추가: 헛스윙 후 공 통과 중
      whiffReason: '',      // 추가: 헛스윙 사유
      blockArmed: false,    // 추가: 블록 선입력 대기 상태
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

  getPlayer(role) {
    if (!this.scenario) return PlayerStore.getDefaultPlayer();
    return PlayerStore.getPlayerForRole(this.scenario, role);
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
        const oppNext = this.scenario.resolveAiShot(shotKey, this, 'opponent');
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
          const partnerNext = this.scenario.resolveAiShot(shotKey, this, 'partner');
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

    const vPre = sh.baseV * Math.pow(distRatio, sh.powerExp);
    const dragKPre  = CONFIG.AIR_DRAG_PRE * dPreM;
    const dragKPost = CONFIG.AIR_DRAG_POST * dPostM;

    // 바운스 전: 기존 체공시간(tBounce)은 유지하되, 출발은 빠르고 바운스 직전에 감속
    const tBounce = Math.max(0.18, dPreM / vPre);
    const vImpact = dragKPre > 1e-4
      ? vPre * (1 - Math.exp(-dragKPre)) / dragKPre
      : vPre;

    // 바운스 후: 바운스 직전 속도(vImpact)에 반발 감속(postRatio) + 공기저항 감속 적용
    const vPost = vImpact * sh.postRatio;
    const tPostRaw = dragKPost > 1e-4
      ? (Math.exp(dragKPost) - 1) / (CONFIG.AIR_DRAG_POST * vPost)
      : dPostM / vPost;
    const tPost = Math.max(isApexHit ? 0.14 : 0.11, tPostRaw);
    const endY  = (isApexHit || sh.risingHit) ? sh.postH : 0.10;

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
      dragKPre, dragKPost,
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

    this.state.whiffed = false;
    this.state.whiffReason = '';
    this.state.blockArmed = false;
    this.ui.syncBlockArmed(false);
  }

  triggerMiss(reason) {
    if (this.state.missed) return;
    const opts = this.ui.getOptions();
    this.state.missed = true;
    this.state.missReason = reason;
    this.state.blockArmed = false;
    this.state.playing = false;
    this.ui.syncBlockArmed(false);
    this.setWaitingForInput(false);
    this.ui.syncPlayButton(false, false, true);
    this.ui.syncReplayButton(this.scenario.canReplay(this));
    AudioFX.beep(220, 0.12, 0.12, opts.sound);
    this.ui.updateBadges(this);
  }

  _recordWhiff(reason) {
    const opts = this.ui.getOptions();
    this.state.whiffed = true;
    this.state.whiffReason = reason;
    this.state.blockArmed = false;
    this.ui.syncBlockArmed(false);
    this.setWaitingForInput(false);
    AudioFX.beep(280, 0.06, 0.08, opts.sound);
    this.ui.updateBadges(this);
  }

  _commitMyReturn(s, b, swingType) {
    const nextKey = this.scenario.resolveReturnShot(s.shotKey, swingType);
    const isBlock = swingType === 'flat';
    const dur = isBlock ? 0.28 : 0.34;
    this.state.blockArmed = false;
    this.ui.syncBlockArmed(false);
    this.state.pendingSwingAnim = {
      who: 'me',
      type: isBlock ? 'block' : SHOTS[nextKey].swing,
      color: ShotUtils.getSwingColor(nextKey, isBlock),
      timer: dur, dur
    };
    this.setWaitingForInput(false);
    this.startSegment('near_to_opp', nextKey, 'me', b.x, b.z, isBlock, null, Math.max(0.05, b.y));
  }

  executeMySwing(swingType) {
    const s = this.state.seg;
    if (!this.state.playing || this.state.missed || this.state.whiffed || !s) return;
    if (s.direction !== 'opp_to_near' || s.hitter !== 'me') return;

    const opts = this.ui.getOptions();
    const b = ShotUtils.computeBallState(s, this.state.elapsed, false, opts.blind);
    const zM = Coord.visZToPhysZ(b.z);
    const targetZM = Coord.visZToPhysZ(s.zFullEnd);

    // 플랫 스윙(블록): 거리선 이전이면 준비 대기, 거리선 이후 유효 범위면 즉시 타격
    if (swingType === 'flat') {
      if (zM < targetZM) {
        this.state.blockArmed = true;
        this.ui.syncBlockArmed(true);
        this.ui.updateBadges(this);
        return;
      }
      if (s.sh.type === 'topspin' && zM > targetZM + CONFIG.TIMING_WINDOW_M) {
        this._recordWhiff('타이밍 미스 (늦음)');
        return;
      }
      this._commitMyReturn(s, b, 'flat');
      return;
    }

    // 상향·하향 스윙: 기존 블록 대기가 있었다면 해제
    if (this.state.blockArmed) {
      this.state.blockArmed = false;
      this.ui.syncBlockArmed(false);
    }

    if (s.sh.type === 'topspin') {
      const diffM = zM - targetZM;
      if (this.state.elapsed < s.tBounce || Math.abs(diffM) > CONFIG.TIMING_WINDOW_M) {
        this._recordWhiff((this.state.elapsed < s.tBounce || diffM < 0) ? '타이밍 미스 (빠름)' : '타이밍 미스 (늦음)');
        return;
      }
    } else if (this.state.elapsed < s.tBounce) {
      return; // 하회전·무회전은 바운스 전 입력만 무시
    }

    this._commitMyReturn(s, b, swingType);
  }

  replay() {
    if (!this.scenario.canReplay(this)) return;
    this.state.idle = false;
    this.state.missed = false;
    this.state.missReason = '';
    if (!this.state.playing) {
      this.state.playing = true;
    }
    this.ui.syncPlayButton(true, false, false);
    this.state.countdown = 0;
    this.scenario.replay(this);

    this.state.whiffed = false;
    this.state.whiffReason = '';
    this.state.blockArmed = false;
    this.ui.syncBlockArmed(false);
  }

  scheduleRestart() {
    const opts = this.ui.getOptions();
    this.state.idle = false;
    this.state.missed = false;
    this.state.missReason = '';
    this.state.playing = true;
    this.ui.syncPlayButton(true, false, false);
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

    this.state.whiffed = false;
    this.state.whiffReason = '';
    this.state.blockArmed = false;
    this.ui.syncBlockArmed(false);
  }

  togglePlay() {
    if (this.state.missed) return; // 미스 후에는 재시작·리플레이만 허용
    if (this.state.idle) {
      this.scheduleRestart();
      return;
    }
    this.state.playing = !this.state.playing;
    this.ui.syncPlayButton(this.state.playing, false, false);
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

        const isMyTurn = s.direction === 'opp_to_near' && s.hitter === 'me';
        if (isMyTurn) {
          const zM = Coord.visZToPhysZ(b.z);
          const targetZM = Coord.visZToPhysZ(s.zFullEnd);

          if (this.state.blockArmed && !this.state.whiffed && zM >= targetZM) {
            this._commitMyReturn(s, b, 'flat');
          } else {
            this.ui.syncWaiting(!this.state.whiffed && ShotUtils.isInHitWindow(s, this.state.elapsed, zM));
            if (zM >= CONFIG.MISS_Z_M || b.y <= CONFIG.FLOOR_Y) {
              this.triggerMiss(this.state.whiffed ? this.state.whiffReason : '놓침 (미스)');
            }
          }
        } else if (this.state.elapsed >= s.tHitEnd) {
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