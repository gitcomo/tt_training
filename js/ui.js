import { SCENARIOS } from './scenarios/index.js';

const DEFAULT_SWING_LABELS = {
  topspin: '상향 스윙',
  backspin: '하향 스윙'
};

export const UI = {
  el: {
    canvas:         document.getElementById('court'),
    btnTopspin:     document.getElementById('btnTopspin'),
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
    this.el.btnBackspin.classList.toggle('pulse', isWaiting);
  },

  syncReplayButton(enabled) {
    this.el.btnReplay.disabled = !enabled;
  },

  syncPlayButton(isPlaying, isIdle = false) {
    if (isIdle) {
      this.el.toggleBtn.textContent = '시작';
      return;
    }
    this.el.toggleBtn.textContent = isPlaying ? '일시정지' : '재생';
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
    const status = engine.scenario.getBadgeStatus(engine, this.el.blindCheck.checked);
    if (!status) return;
    this.el.turnBadge.textContent = status.turnText;
    this.el.turnBadge.className = status.turnClass;
    this.el.shotBadge.textContent = status.shotText;
    this.el.shotBadge.className = status.shotClass;
  },

  bindEvents(engine) {
    this.el.canvas.addEventListener('click', () => engine.scheduleRestart());

    this.el.btnTopspin.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      engine.executeMySwing('topspin');
    });
    this.el.btnBackspin.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      engine.executeMySwing('backspin');
    });
    this.el.btnReplay.addEventListener('click', () => engine.replay());

    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') engine.executeMySwing('topspin');
      if (e.key === 'ArrowRight') engine.executeMySwing('backspin');
      if (e.key === 'r' || e.key === 'R') engine.replay();
    });

    this.el.toggleBtn.addEventListener('click', () => engine.togglePlay());
    this.el.blindCheck.addEventListener('change', () => this.updateBadges(engine));
    this.el.scenarioSelect.addEventListener('change', (e) => {
      engine.setScenario(e.target.value);
    });
  }
};