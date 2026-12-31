const STORAGE_KEY = 'tt-sim-scenario-players-v1';

const FALLBACK_DATA = {
  version: 1,
  defaultPlayerId: 'standard_v1',
  players: [
    {
      id: 'standard_v1',
      name: '기본 선수',
      summary: '기본 폴백 성향',
      responses: {},
      fallback: { shotKey: 'midTopspin', isBlock: false }
    }
  ]
};

export const ROLE_LABELS = {
  partner: '파트너',
  opponent: '상대방'
};

class PlayerStoreImpl {
  constructor() {
    this.players = [...FALLBACK_DATA.players];
    this.playerMap = new Map(this.players.map((p) => [p.id, p]));
    this.defaultPlayerId = FALLBACK_DATA.defaultPlayerId;
    this.assignments = this._loadAssignments();
  }

  async load() {
    try {
      const url = new URL('../../players.json', import.meta.url);
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (Array.isArray(json.players) && json.players.length > 0) {
        this.players = json.players;
        this.playerMap = new Map(this.players.map((p) => [p.id, p]));
        this.defaultPlayerId = this.playerMap.has(json.defaultPlayerId)
          ? json.defaultPlayerId
          : this.players[0].id;
      }
    } catch (err) {
      console.warn('[PlayerStore] players.json 로드 실패, 폴백 사용:', err);
    }
    return this.players;
  }

  _loadAssignments() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _saveAssignments() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.assignments));
    } catch {
      // 프라이빗 모드 등 저장 불가 환경 무시
    }
  }

  getAll() {
    return this.players;
  }

  getById(id) {
    return this.playerMap.get(id) || this.getDefaultPlayer();
  }

  getDefaultPlayer() {
    return this.playerMap.get(this.defaultPlayerId) || this.players[0];
  }

  getSlotsForScenario(scenario) {
    if (!scenario) return [];
    if (Array.isArray(scenario.playerSlots)) return scenario.playerSlots;
    return scenario.hasPartner ? ['partner', 'opponent'] : ['opponent'];
  }

  getScenarioAssignments(scenario) {
    const slots = this.getSlotsForScenario(scenario);
    const saved = this.assignments[scenario?.id] || {};
    const result = {};
    for (const role of slots) {
      const id = saved[role];
      result[role] = this.playerMap.has(id) ? id : this.defaultPlayerId;
    }
    return result;
  }

  setScenarioAssignments(scenarioId, roleMap) {
    this.assignments[scenarioId] = {
      ...(this.assignments[scenarioId] || {}),
      ...roleMap
    };
    this._saveAssignments();
  }

  getPlayerForRole(scenario, role) {
    const assigned = this.getScenarioAssignments(scenario);
    return this.getById(assigned[role]);
  }

  resolveShot(player, incomingShotKey) {
    const profile = player || this.getDefaultPlayer();
    const candidates = profile?.responses?.[incomingShotKey];

    if (Array.isArray(candidates) && candidates.length > 0) {
      const totalWeight = candidates.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
      if (totalWeight > 0) {
        let r = Math.random() * totalWeight;
        for (const item of candidates) {
          r -= Number(item.weight) || 0;
          if (r < 0) {
            return { shotKey: item.shotKey, isBlock: Boolean(item.isBlock) };
          }
        }
        const last = candidates[candidates.length - 1];
        return { shotKey: last.shotKey, isBlock: Boolean(last.isBlock) };
      }
    }

    const fb = profile?.fallback || { shotKey: 'midTopspin', isBlock: false };
    return { shotKey: fb.shotKey, isBlock: Boolean(fb.isBlock) };
  }
}

export const PlayerStore = new PlayerStoreImpl();