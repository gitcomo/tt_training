import { SCENARIOS } from './scenarios/index.js';

const DEFAULT_SWING_LABELS = {
  topspin: '상향 스윙',
  flat: '플랫 스윙',
  backspin: '하향 스윙'
};

export const UI = {
  el: {
    canvas:         document.getElementById('court'),
    btnTopspin:     document.getElementById('btnTopspin'),
    btnFlat:        document.getElementById('btnFlat'),
    btnBackspin:    document.getElementById('btnBackspin'),
    btnReplay:      document.getElementById('btnReplay'),
    turnBadge:      document.getElementById('turnBadge'),
    shotBadge:      document.getElementById('shotBadge'),
    toggleBtn:      document.getElementById('toggleBtn'),
    speedSelect:    document.getElementById('speedSelect'),
    blindCheck:     document.getElementById('blindCheck'),
    guideCheck:     document.getElementById('guideCheck'),
    soundCheck:     document.getElementById('soundCheck'),
    scenarioSelect: document.getElementById('scenarioSelect')
  },

  initScenarios() {
    const select = this.el.scenarioSelect;
    select.innerHTML = '';
    for (const sc of Object.values(SCENARIOS)) {
      const opt = document.createElement('option');
      opt.value = sc.id;
      opt.textContent = sc.name;
      select.appendChild(opt);
    }
  },

  applyScenarioConfig(scenario) {
    const uiCfg = scenario?.ui || {};
    const labels = uiCfg.swingLabels || {};
    const defaults = uiCfg.defaultOptions || {};

    // 1. 스윙 버튼 라벨 (미지정 시 기본 라벨로 복원)
    this.el.btnTopspin.textContent = labels.topspin ?? DEFAULT_SWING_LABELS.topspin;
    this.el.btnFlat.textContent = labels.flat ?? DEFAULT_SWING_LABELS.flat;
    this.el.btnBackspin.textContent = labels.backspin ?? DEFAULT_SWING_LABELS.backspin;

    // 2. 기본 옵션 (명시된 항목만 덮어써서 사용자 설정 보존)
    if (defaults.speed !== undefined) {
      const speedVal = Number(defaults.speed).toFixed(1);
      const hasOption = Array.from(this.el.speedSelect.options).some((o) => o.value === speedVal);
      if (hasOption) this.el.speedSelect.value = speedVal;
    }
    if (defaults.blind !== undefined) this.el.blindCheck.checked = Boolean(defaults.blind);
    if (defaults.guide !== undefined) this.el.guideCheck.checked = Boolean(defaults.guide);
    if (defaults.sound !== undefined) this.el.soundCheck.checked = Boolean(defaults.sound);
  },

  getOptions() {
    return {
      speed: parseFloat(this.el.speedSelect.value),
      blind: this.el.blindCheck.checked,
      guide: this.el.guideCheck.checked,
      sound: this.el.soundCheck.checked
    };
  },

  syncWaiting(isWaiting) {
    this.el.btnTopspin.classList.toggle('pulse', isWaiting);
    this.el.btnFlat.classList.toggle('pulse', isWaiting);
    this.el.btnBackspin.classList.toggle('pulse', isWaiting);
  },

  syncReplayButton(enabled) {
    this.el.btnReplay.disabled = !enabled;
  },

  syncPlayButton(isPlaying, isIdle = false, isMissed = false) {
    this.el.toggleBtn.disabled = isMissed;
    if (isIdle) {
      this.el.toggleBtn.textContent = '시작';
      return;
    }
    this.el.toggleBtn.textContent = isPlaying ? '일시정지' : '재생';
  },

  syncBlockArmed(isArmed) {
    this.el.btnFlat.classList.toggle('armed', isArmed);
  },

  updateBadges(engine) {
    if (!engine.scenario) return;
    if (engine.state.idle) {
      this.el.turnBadge.textContent = '대기 중 (화면을 눌러 시작)';
      this.el.turnBadge.className = 'badge wait';
      this.el.shotBadge.textContent = engine.scenario.name;
      this.el.shotBadge.className = 'badge';
      return;
    }
    if (engine.state.missed) {
      this.el.turnBadge.textContent = `${engine.state.missReason} · 리플레이 또는 재시작`;
      this.el.turnBadge.className = 'badge miss';
      if (engine.state.seg) {
        const prefix = engine.state.seg.isBlock ? '상대 블록: ' : '상대: ';
        this.el.shotBadge.textContent = prefix + engine.state.seg.sh.name;
        this.el.shotBadge.className = 'badge ' + engine.state.seg.sh.type;
      }
      return;
    }
    if (engine.state.whiffed) {
      this.el.turnBadge.textContent = `${engine.state.whiffReason} (통과 중)`;
      this.el.turnBadge.className = 'badge miss';
      return;
    }
    if (engine.state.blockArmed) {
      this.el.turnBadge.textContent = '블록 준비 완료 (거리선 통과 시 자동 타격)';
      this.el.turnBadge.className = 'badge wait';
      return;
    }

    const status = engine.scenario.getBadgeStatus(engine, this.el.blindCheck.checked);
    if (!status) return;
    this.el.turnBadge.textContent = status.turnText;
    this.el.turnBadge.className = status.turnClass;
    this.el.shotBadge.textContent = status.shotText;
    this.el.shotBadge.className = status.shotClass;
  },

  bindEvents(engine, onAction) {
    this.el.canvas.addEventListener('click', () => onAction('RESTART'));

    this.el.btnTopspin.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onAction('SWING_TOPSPIN');
    });
    this.el.btnFlat.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onAction('SWING_FLAT');
    });
    this.el.btnBackspin.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onAction('SWING_BACKSPIN');
    });
    this.el.btnReplay.addEventListener('click', () => onAction('REPLAY'));
    this.el.toggleBtn.addEventListener('click', () => onAction('TOGGLE_PLAY'));

    this.el.blindCheck.addEventListener('change', () => this.updateBadges(engine));
    this.el.scenarioSelect.addEventListener('change', (e) => {
      engine.setScenario(e.target.value);
    });
  }

};