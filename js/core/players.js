const STORAGE_KEY = 'tt-sim-scenario-players-v1';

export const DEFAULT_PLAYER_ID = 'standard_v1';

export const ROLE_LABELS = {
  partner: '파트너',
  opponent: '상대방',
};

// 선수별 구질 대응 성향 프로필 (weight 합계는 100이 아니어도 비율로 자동 계산)
export const PLAYER_PROFILES = [
  {
    id: 'standard_v1',
    name: '기본 선수 (현재 성향)',
    summary: '기존 시뮬레이터 기본 성향 · 드라이브는 블록 위주, 하회전은 드라이브·커트 혼합',
    responses: {
      noSpin: [
        { shotKey: 'midTopspin', weight: 50 },
        { shotKey: 'backspin_2', weight: 25 },
        { shotKey: 'backspin_4', weight: 25 },
      ],
      backspin_4: [
        { shotKey: 'powerTopspin', weight: 60 },
        { shotKey: 'backspin_2', weight: 40 },
      ],
      backspin_2: [
        { shotKey: 'midTopspin', weight: 60 },
        { shotKey: 'longBackspin', weight: 40 },
      ],
      midTopspin: [
        { shotKey: 'longBackspin', weight: 10 },
        { shotKey: 'noSpin', isBlock: true, weight: 10 },
        { shotKey: 'powerTopspin', weight: 45 },
        { shotKey: 'midTopspin', weight: 35 },
      ],
      powerTopspin: [
        { shotKey: 'powerTopspin', weight: 20 },
        { shotKey: 'midTopspin', isBlock: true, weight: 80 },
      ],
      loopTopspin: [
        { shotKey: 'midTopspin', isBlock: true, weight: 80 },
        { shotKey: 'powerTopspin', weight: 10 },
        { shotKey: 'backspin_4', weight: 10 },
      ],
      longBackspin: [
        { shotKey: 'noSpin', weight: 30 },
        { shotKey: 'longBackspin', weight: 25 },
        { shotKey: 'shortBackspin', weight: 20 },
        { shotKey: 'loopTopspin', weight: 25 },
      ],
      shortBackspin: [
        { shotKey: 'noSpin', weight: 30 },
        { shotKey: 'longBackspin', weight: 25 },
        { shotKey: 'shortBackspin', weight: 20 },
        { shotKey: 'loopTopspin', weight: 25 },
      ],
    },
    fallback: { shotKey: 'midTopspin', isBlock: false },
  },
];

class PlayerStoreImpl {
  constructor() {
    this.players = PLAYER_PROFILES;
    this.playerMap = new Map(this.players.map((p) => [p.id, p]));
    this.defaultPlayerId = this.playerMap.has(DEFAULT_PLAYER_ID)
      ? DEFAULT_PLAYER_ID
      : this.players[0].id;
    this.assignments = this._loadAssignments();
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
      ...roleMap,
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