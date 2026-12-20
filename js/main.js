import { UI } from './ui.js';
import { SimulationEngine } from './core/engine.js';

UI.initScenarios();

const engine = new SimulationEngine(UI.el.canvas, UI);
UI.bindEvents(engine);
engine.setScenario(UI.el.scenarioSelect.value);
engine.start();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js');
  });
}