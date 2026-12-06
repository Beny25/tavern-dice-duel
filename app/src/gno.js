// Gno/Onyx integration for Tavern Dice Duel.
// Reads go through vm/qeval over JSON-RPC (via /api/rpc proxy on Vercel,
// vite proxy in dev). Writes go through the Adena extension.

export const REALM_PATH =
  'gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2';
export const CHAIN_ID = 'onyx-1';
export const RPC_URL = 'https://rpc.onyx.testnets.gno.land:443';
export const EXPLORER_TX = 'https://onyx.testnets.gno.land/transactions/details?txhash=';

const RPC_ENDPOINTS = [RPC_URL, '/api/rpc'];

async function rpc(method, params) {
  let lastErr;
  for (const endpoint of RPC_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: '1', method, params }),
      });
      if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
      const d = await res.json();
      if (d.error) throw new Error(d.error.message || 'RPC error');
      return d.result;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

function b64encode(str) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(str)));
}
function b64decode(b64) {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// qeval returns the raw Gno return-value text, e.g. ("..." string) or (42 int64).
export async function qeval(expr) {
  const result = await rpc('abci_query', {
    path: 'vm/qeval',
    data: b64encode(`${REALM_PATH}.${expr}`),
  });
  const rb = result.response.ResponseBase;
  if (rb.Error) throw new Error((rb.Log || 'qeval error').slice(0, 300));
  return b64decode(rb.Data);
}

export function parseString(raw) {
  const m = raw.match(/^\("((?:[^"\\]|\\.)*)" string\)/s);
  if (!m) return '';
  return m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\').replace(/\\n/g, '\n');
}
export function parseQInt(raw) {
  const m = raw.match(/^\((-?\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

export async function getHeight() {
  const result = await rpc('status', {});
  return parseInt(result.sync_info.latest_block_height, 10);
}

export async function getAccount(addr) {
  const result = await rpc('abci_query', { path: `auth/accounts/${addr}`, data: '' });
  const rb = result.response.ResponseBase;
  if (!rb.Data) return null;
  const acc = JSON.parse(b64decode(rb.Data)).BaseAccount;
  const coins = acc.coins || '';
  const m = coins.match(/(\d+)ugnot/);
  return {
    address: acc.address,
    ugnot: m ? parseInt(m[1], 10) : 0,
    sequence: parseInt(acc.sequence, 10),
  };
}

// ---- Realm getters ----

export function parseDuelLine(line) {
  const f = line.split(' ');
  // duel <id> challenger <addr> opponent <addr|-> stake <n>ugnot status <n> deadline <h|-> acceptdeadline <h|-> revealedc <0|1> revealedo <0|1>
  const get = (k) => {
    const i = f.indexOf(k);
    return i >= 0 ? f[i + 1] : '';
  };
  return {
    id: parseInt(f[1], 10),
    challenger: get('challenger'),
    opponent: get('opponent') === '-' ? '' : get('opponent'),
    stake: parseInt(get('stake'), 10),
    status: parseInt(get('status'), 10),
    deadline: get('deadline') === '-' ? null : parseInt(get('deadline'), 10),
    acceptDeadline:
      get('acceptdeadline') === '-' || get('acceptdeadline') === ''
        ? null
        : parseInt(get('acceptdeadline'), 10),
    revealedC: get('revealedc') === '1',
    revealedO: get('revealedo') === '1',
  };
}

export async function listDuels(status, offset = 0, limit = 50) {
  const raw = await qeval(`ListDuels(${status}, ${offset}, ${limit})`);
  const s = parseString(raw);
  if (!s) return [];
  return s.split('\n').map(parseDuelLine);
}

export async function listAllDuels(status) {
  const all = [];
  for (let offset = 0; ; offset += 50) {
    const page = await listDuels(status, offset, 50);
    if (page.length === 0) break;
    all.push(...page);
  }
  return all;
}

export async function getDuel(id) {
  const raw = await qeval(`GetDuel(${id})`);
  const s = parseString(raw);
  const f = s.split(' ');
  const get = (k) => {
    const i = f.indexOf(k);
    return i >= 0 ? f[i + 1] : '';
  };
  return {
    id,
    stake: parseInt(get('stake'), 10),
    status: parseInt(get('status'), 10),
    winner: get('winner'),
    challenger: get('challenger'),
    opponent: get('opponent') === '-' ? '' : get('opponent'),
    deadline: get('deadline') === '-' ? null : parseInt(get('deadline'), 10),
    acceptDeadline:
      get('acceptdeadline') === '-' || get('acceptdeadline') === ''
        ? null
        : parseInt(get('acceptdeadline'), 10),
    revealedC: get('revealedc') === '1',
    revealedO: get('revealedo') === '1',
  };
}

export async function houseState() {
  const [activeRaw, bankrollRaw, reservedRaw] = await Promise.all([
    qeval('ActiveRound()'),
    qeval('Bankroll()'),
    qeval('ReservedLiability()'),
  ]);
  const active = parseQInt(activeRaw);
  let round = null;
  if (active > 0) {
    const raw = await qeval(`GetRound(${active})`);
    const s = parseString(raw);
    const f = s.split(' ');
    const get = (k) => {
      const i = f.indexOf(k);
      return i >= 0 ? f[i + 1] : '';
    };
    round = {
      id: active,
      state: get('state'),
      betDeadline: parseInt(get('bet-deadline'), 10),
      revealDeadline: parseInt(get('reveal-deadline'), 10),
    };
  }
  return { active, round, bankroll: parseQInt(bankrollRaw), reserved: parseQInt(reservedRaw) };
}

export async function getBet(id) {
  const raw = await qeval(`GetBet(${id})`);
  const s = parseString(raw);
  const f = s.split(' ');
  const get = (k) => {
    const i = f.indexOf(k);
    return i >= 0 ? f[i + 1] : '';
  };
  return {
    id,
    roundId: parseInt(get('round'), 10),
    player: get('player'),
    betType: parseInt(get('type'), 10),
    stake: parseInt(get('stake'), 10),
    roll: parseInt(get('roll'), 10),
    payout: parseInt(get('payout'), 10),
  };
}

export async function payoutFor(betType, stake) {
  return parseQInt(await qeval(`PayoutFor(${betType}, ${stake})`));
}

// Stored commitments (v2): let the client verify its secret against the
// commitment actually on-chain BEFORE broadcasting a reveal, so a wrong
// or corrupted secret is caught locally instead of bricking the reveal.
export async function duelCommitment(id, side) {
  return parseString(await qeval(`DuelCommitment(${id}, ${side})`));
}

export async function betCommitment(id) {
  return parseString(await qeval(`BetCommitment(${id})`));
}

// Discover the connected player's bets directly from chain state by
// scanning bet ids, so the bet list (and its Reveal button) never depends
// solely on this browser having recorded the id at bet time. Stops after
// three consecutive missing ids; hard cap keeps the scan bounded.
export async function discoverMyBets(addr) {
  const found = [];
  let misses = 0;
  for (let id = 1; id <= 500 && misses < 3; id += 1) {
    try {
      const bet = await getBet(id);
      if (!bet || !bet.player) {
        misses += 1;
        continue;
      }
      misses = 0;
      if (bet.player === addr) found.push(bet);
    } catch (_) {
      misses += 1;
    }
  }
  return found;
}

// ---- Commitments (must match realm hash v2 exactly) ----

export async function commitOf(secret) {
  const enc = new TextEncoder();
  const domain = enc.encode('taverndice/commit/v2');
  const s = enc.encode(secret);
  const buf = new Uint8Array(domain.length + 4 + s.length);
  buf.set(domain, 0);
  new DataView(buf.buffer).setUint32(domain.length, s.length, false);
  buf.set(s, domain.length + 4);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function newSecret() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- Secret storage (localStorage, keyed by kind+id+address) ----

const secretKey = (kind, id, addr) => `tdd-secret:${kind}:${id}:${addr}`;
export function saveSecret(kind, id, addr, secret) {
  localStorage.setItem(secretKey(kind, id, addr), secret);
}
export function loadSecret(kind, id, addr) {
  return localStorage.getItem(secretKey(kind, id, addr));
}

// Pending secrets: saved the moment the backup modal is confirmed, BEFORE
// the transaction broadcasts, so a refresh or crash mid-transaction can
// never strand a stake without its secret. Moved to the duel/bet key once
// the on-chain id is known.
const pendingKey = (kind, addr) => `tdd-secret-pending:${kind}:${addr}`;
export function savePendingSecret(kind, addr, secret) {
  localStorage.setItem(pendingKey(kind, addr), secret);
}
export function loadPendingSecret(kind, addr) {
  return localStorage.getItem(pendingKey(kind, addr));
}
export function clearPendingSecret(kind, addr) {
  localStorage.removeItem(pendingKey(kind, addr));
}
export function saveMyBet(addr, betId) {
  const key = `tdd-bets:${addr}`;
  const list = JSON.parse(localStorage.getItem(key) || '[]');
  if (!list.includes(betId)) list.push(betId);
  localStorage.setItem(key, JSON.stringify(list));
}
export function myBetIds(addr) {
  return JSON.parse(localStorage.getItem(`tdd-bets:${addr}`) || '[]');
}

// ---- Adena ----

export function adenaAvailable() {
  return typeof window !== 'undefined' && !!window.adena;
}

export async function connectAdena() {
  if (!adenaAvailable()) throw new Error('Adena extension not found. Install Adena and refresh.');
  const adena = window.adena;
  // Make sure the Onyx network exists and is selected.
  try {
    await adena.AddNetwork({
      chainId: CHAIN_ID,
      chainName: 'Onyx Testnet',
      rpcUrl: RPC_URL,
    });
  } catch (_) {
    /* already added */
  }
  try {
    await adena.SwitchNetwork(CHAIN_ID);
  } catch (_) {
    /* older Adena: network switch may be manual */
  }
  const establish = await adena.AddEstablish('Tavern Dice Duel');
  if (establish && establish.status === 'failure') {
    // Adena reports "already connected" as a failure once the site is
    // established (e.g. after a page refresh). That is a connected state,
    // not a rejection: fall through to GetAccount and restore the session.
    const msg = String(establish.message || '');
    if (!/already connected/i.test(msg)) {
      throw new Error(msg || 'Connection rejected');
    }
  }
  const account = await adena.GetAccount();
  const addr = account?.data?.address || account?.address;
  if (!addr) throw new Error('Could not read Adena account');
  return addr;
}

export async function callRealm({ from, func, args = [], send = '', gasWanted = 5000000, gasFee = 500000 }) {
  const adena = window.adena;
  const res = await adena.DoContract({
    messages: [
      {
        type: '/vm.m_call',
        value: {
          caller: from,
          send,
          pkg_path: REALM_PATH,
          func,
          args: args.map(String),
        },
      },
    ],
    gasFee,
    gasWanted,
    memo: '',
  });
  if (!res || res.status === 'failure') {
    throw new Error(res?.message || 'Transaction failed or rejected');
  }
  const data = res.data || {};
  // Extract return value text if present (Adena returns deliver data in varying shapes).
  let retText = '';
  const deliver = data.deliver_tx || data.deliverTx || {};
  const rawData = deliver.data || deliver.Data || data.data;
  if (typeof rawData === 'string' && rawData) {
    try {
      retText = b64decode(rawData);
    } catch (_) {
      retText = rawData;
    }
  }
  return { hash: data.hash || data.txHash || '', retText };
}

export function parseReturnedInt(retText) {
  const m = String(retText).match(/\((-?\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

export const ugnotToGnot = (u) => (u / 1e6).toLocaleString('en-US', { maximumFractionDigits: 6 });
export const gnotToUgnot = (g) => Math.round(parseFloat(g) * 1e6);
