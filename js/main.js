
import { UI } from './ui.js';
import { SimulationEngine } from './core/engine.js';
import { PlayerStore } from './core/players.js';
import { createInputManager } from './input/index.js';

let engine;

const input = createInputManager({
  onAction(action) {
    if (!engine || UI.isSettingsOpen()) return;
    switch (action) {
      case 'SWING_TOPSPIN':
        engine.executeMySwing('topspin');
        break;
      case 'SWING_FLAT':
        engine.executeMySwing('flat');
        break;
      case 'SWING_BACKSPIN':
        engine.executeMySwing('backspin');
        break;
      case 'REPLAY':
        engine.replay();
        break;
      case 'TOGGLE_PLAY':
        engine.togglePlay();
        break;
      case 'RESTART':
        engine.scheduleRestart();
        break;
    }
  },
});

async function bootstrap() {
  await PlayerStore.load();
  UI.initScenarios();

  engine = new SimulationEngine(UI.el.canvas, UI, {
    onBeforeTick: (nowMs) => {
      if (!UI.isSettingsOpen()) input.poll(nowMs);
    },
  });

  UI.bindEvents(engine, (action) => input.dispatchAction(action, 'ui'));
  engine.setScenario(UI.el.scenarioSelect.value);
  engine.start();
}

bootstrap();

if ('serviceWorker' in navigator) {
  const isLocal =
    ['localhost', '127.0.0.1', ''].includes(location.hostname) ||
    location.hostname.endsWith('.local');
  const forceEnableSw = new URLSearchParams(location.search).has('sw');

  if (isLocal && !forceEnableSw) {
    // 맥북 로컬 개발: 기존 SW 해제 및 이 앱 캐시 삭제
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    });
    if ('caches' in window) {
      caches.keys().then((keys) => {
        keys
          .filter((key) => key.startsWith('tt-sim-cache-'))
          .forEach((key) => caches.delete(key));
      });
    }
  } else {
    // GitHub Pages(HTTPS): SW 등록 및 새 버전 자동 반영
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      location.reload();
    });

    const registerSw = () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    };

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw);
    }
  }
}