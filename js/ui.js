import { SCENARIOS } from './scenarios/index.js';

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