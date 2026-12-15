// ---- Daily quests (UI only; no token/on-chain rewards) ----
// Progress lives in localStorage, keyed by local calendar day, so it
// resets at local midnight. Counted duel ids are stored too, so the
// same settled duel can never count twice (refresh, popup replay).

const QUEST_KEY = 'tdd-daily-quests';

export const DAILY_QUESTS = [
  { id: 'play', target: 1, label: 'Play 1 duel' },
  { id: 'win', target: 1, label: 'Win 1 duel' },
  { id: 'rematch', target: 1, label: 'Rematch 1 time' },
];

function todayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function freshState() {
  return { day: todayKey(), counts: { play: 0, win: 0, rematch: 0 }, countedDuels: [] };
}

export function loadQuests() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(QUEST_KEY) || 'null');
    if (!raw || raw.day !== todayKey()) return freshState();
    const state = freshState();
    DAILY_QUESTS.forEach(({ id }) => {
      const n = Number(raw.counts?.[id]);
      if (Number.isFinite(n) && n > 0) state.counts[id] = Math.floor(n);
    });
    if (Array.isArray(raw.countedDuels)) {
      state.countedDuels = raw.countedDuels.filter(
        (id) => Number.isFinite(Number(id)) || typeof id === 'string',
      );
    }
    return state;
  } catch {
    return freshState();
  }
}

function saveQuests(state) {
  try {
    window.localStorage.setItem(QUEST_KEY, JSON.stringify(state));
  } catch {
    // storage unavailable — progress just will not persist
  }
  return state;
}

// Record a settled duel of mine (once per duel key, network-namespaced
// by the caller since ids overlap across networks): play +1, and
// win +1 when I won it. Returns the new state.
export function recordSettledDuel(duelId, won) {
  const state = loadQuests();
  if (state.countedDuels.includes(duelId)) return state;
  state.countedDuels.push(duelId);
  state.counts.play += 1;
  if (won) state.counts.win += 1;
  return saveQuests(state);
}

// Record clicking Rematch in the result popup.
export function recordRematch() {
  const state = loadQuests();
  state.counts.rematch += 1;
  return saveQuests(state);
}
