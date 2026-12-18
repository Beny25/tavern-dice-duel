// Gno integration for Tavern Dice Duel (mainnet default + Onyx testnet).
// Reads go through vm/qeval over JSON-RPC (via /api/rpc proxy on Vercel,
// vite proxy in dev). Writes go through the Adena extension.

export const REALM_PATH =
  'gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3';

// Two deployments of the same realm path: PvP live on mainnet with real
// GNOT (the default landing network), and Onyx testnet so anyone without
// mainnet GNOT can try the game with free faucet GNOT. The House Table
// is live on testnet only; on mainnet it stays Coming Soon until the
// keeper is ready to guard the table 24/7 (Vanilla, 14 Des).
export const NETWORKS = {
  mainnet: {
    id: 'mainnet',
    label: 'Gno.land Mainnet',
    short: 'Mainnet',
    chainId: 'gnoland-1',
    chainName: 'Gno.land',
    rpcUrl: 'https://rpc.gno.land:443',
    gnoweb: `https://gno.land/${REALM_PATH}`,
    explorerTx: 'https://gnoscan.io/transactions/details?txhash=',
    faucet: null,
    houseEnabled: false,
  },
  testnet: {
    id: 'testnet',
    label: 'Onyx Testnet',
    short: 'Testnet',
    chainId: 'onyx-1',
    chainName: 'Onyx Testnet',
    rpcUrl: 'https://rpc.onyx.testnets.gno.land:443',
    gnoweb: `https://onyx.testnets.gno.land/${REALM_PATH}`,
    explorerTx: null,
    faucet: 'https://faucet.gno.land',
    houseEnabled: true,
  },
};

let activeNetworkId = 'mainnet';
export function getNetwork() {
  return NETWORKS[activeNetworkId];
}
export function setNetwork(id) {
  activeNetworkId = NETWORKS[id] ? id : 'mainnet';
  return NETWORKS[activeNetworkId];
}
export const explorerTxUrl = (hash) => {
  const base = getNetwork().explorerTx;
  return base ? base + encodeURIComponent(hash) : getNetwork().gnoweb;
};

async function rpc(method, params) {
  let lastErr;
  const net = getNetwork();
  for (const endpoint of [net.rpcUrl, `/api/rpc?network=${net.id}`]) {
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
  const [activeRaw, bankrollRaw, reservedRaw, ownerRaw] = await Promise.all([
    qeval('ActiveRound()'),
    qeval('Bankroll()'),
    qeval('ReservedLiability()'),
    qeval('Owner()').catch(() => ''),
  ]);
  const ownerMatch = String(ownerRaw).match(/g1[0-9a-z]+/);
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
  return { active, round, bankroll: parseQInt(bankrollRaw), reserved: parseQInt(reservedRaw), owner: ownerMatch ? ownerMatch[0] : '' };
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

// ---- Result getters (v3) ----
// The realm returns space-separated key/value tokens; dice and sums are
// "-" unless a real roll happened (duel settled|tie; bet rolled).
// Secrets are hex-encoded raw bytes, "-" for a side that never revealed.

function kvGet(s) {
  const f = s.split(' ');
  return (k) => {
    const i = f.indexOf(k);
    return i >= 0 ? f[i + 1] : '';
  };
}

function parseDicePair(v) {
  const m = String(v).match(/^([1-6])\+([1-6])$/);
  return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null;
}

const dashOr = (v) => (v === '-' || v === '' ? null : v);

export async function duelResult(id) {
  const get = kvGet(parseString(await qeval(`DuelResult(${id})`)));
  return {
    id,
    result: get('result'),
    diceC: parseDicePair(get('dicec')),
    sumC: dashOr(get('sumc')) == null ? null : parseInt(get('sumc'), 10),
    diceO: parseDicePair(get('diceo')),
    sumO: dashOr(get('sumo')) == null ? null : parseInt(get('sumo'), 10),
    winner: dashOr(get('winner')) || '',
    secretC: dashOr(get('secretc')),
    secretO: dashOr(get('secreto')),
    commitC: get('commitc'),
    commitO: dashOr(get('commito')) || '',
  };
}

export async function betResult(id) {
  const get = kvGet(parseString(await qeval(`BetResult(${id})`)));
  return {
    id,
    result: get('result'),
    roundId: parseInt(get('round'), 10),
    betType: parseInt(get('type'), 10),
    stake: parseInt(get('stake'), 10),
    dice: parseDicePair(get('dice')),
    sum: dashOr(get('sum')) == null ? null : parseInt(get('sum'), 10),
    payout: parseInt(get('payout'), 10),
    secretH: dashOr(get('secreth')),
    secretP: dashOr(get('secretp')),
    commitH: get('commith'),
    commitP: get('commitp'),
  };
}

// ---- Local result verification (mirrors realm diceStream exactly) ----
// Recomputes the dice from the revealed secrets and checks each secret
// against its on-chain commitment. The UI may claim "verified locally"
// only when BOTH the dice and the commitments match the realm getter.

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function encFieldBytes(secretBytes) {
  const buf = new Uint8Array(4 + secretBytes.length);
  new DataView(buf.buffer).setUint32(0, secretBytes.length, false);
  buf.set(secretBytes, 4);
  return buf;
}

function concatBytes(parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

async function diceStream(prefix) {
  const dice = [];
  let chunks = 0;
  for (let counter = 0; dice.length < 2; counter += 1) {
    const ctr = new Uint8Array(4);
    new DataView(ctr.buffer).setUint32(0, counter, false);
    const block = new Uint8Array(
      await crypto.subtle.digest('SHA-256', concatBytes([prefix, ctr])),
    );
    for (let i = 0; i < 8 && dice.length < 2; i += 1) {
      chunks += 1;
      if (chunks > 128) return null;
      const v = new DataView(block.buffer, block.byteOffset).getUint32(i * 4, false);
      if (v >= 4294967292) continue;
      dice.push((v % 6) + 1);
    }
  }
  return dice;
}

async function commitOfBytes(secretBytes) {
  const domain = new TextEncoder().encode('taverndice/commit/v2');
  const hash = await crypto.subtle.digest(
    'SHA-256',
    concatBytes([domain, encFieldBytes(secretBytes)]),
  );
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function rollDiceLocal(secretCBytes, secretOBytes, who) {
  const enc = new TextEncoder();
  const prefix = concatBytes([
    enc.encode('taverndice/roll/v2'),
    encFieldBytes(secretCBytes),
    encFieldBytes(secretOBytes),
    encFieldBytes(enc.encode(who)),
  ]);
  return diceStream(prefix);
}

async function houseRollDiceLocal(secretHBytes, secretPBytes, roundId, betId) {
  const enc = new TextEncoder();
  const u64 = (n) => {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setBigUint64(0, BigInt(n), false);
    return b;
  };
  const prefix = concatBytes([
    enc.encode('taverndice/hroll/v2'),
    encFieldBytes(secretHBytes),
    encFieldBytes(secretPBytes),
    u64(roundId),
    u64(betId),
  ]);
  return diceStream(prefix);
}

const diceEq = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

export async function verifyDuelResult(r) {
  if (!r || !r.secretC || !r.secretO || !r.diceC || !r.diceO) return false;
  try {
    const cBytes = hexToBytes(r.secretC);
    const oBytes = hexToBytes(r.secretO);
    const [cCommit, oCommit, cDice, oDice] = await Promise.all([
      commitOfBytes(cBytes),
      commitOfBytes(oBytes),
      rollDiceLocal(cBytes, oBytes, 'c'),
      rollDiceLocal(cBytes, oBytes, 'o'),
    ]);
    return (
      cCommit === r.commitC &&
      oCommit === r.commitO &&
      diceEq(cDice, r.diceC) &&
      diceEq(oDice, r.diceO)
    );
  } catch (_) {
    return false;
  }
}

export async function verifyBetResult(r) {
  if (!r || !r.secretH || !r.secretP || !r.dice) return false;
  try {
    const hBytes = hexToBytes(r.secretH);
    const pBytes = hexToBytes(r.secretP);
    const [hCommit, pCommit, dice] = await Promise.all([
      commitOfBytes(hBytes),
      commitOfBytes(pBytes),
      houseRollDiceLocal(hBytes, pBytes, r.roundId, r.id),
    ]);
    return hCommit === r.commitH && pCommit === r.commitP && diceEq(dice, r.dice);
  } catch (_) {
    return false;
  }
}

// Fetch the connected player's house bets with their v3 results by
// scanning bet ids upward from 1 (the realm has no BetCount getter).
// The scan stops at the first qeval panic ("no such bet") and is hard-
// capped so it stays bounded as the realm grows. Player matching is
// case-insensitive: Adena and chain text may differ in address casing.
export async function fetchMyBets(addr) {
  const mine = [];
  const target = String(addr || '').toLowerCase();
  if (!target) return mine;
  for (let id = 1; id <= 200; id += 1) {
    let bet;
    try {
      bet = await getBet(id);
    } catch (_) {
      break; // qeval panic: no such bet — end of the id space
    }
    if (!bet || !bet.player) break;
    if (bet.player.toLowerCase() === target) {
      let result = null;
      try {
        result = await betResult(id);
      } catch (_) {
        /* result unreadable — card falls back to GetBet fields */
      }
      mine.push({ bet, result });
    }
  }
  return mine.sort((a, b) => b.bet.id - a.bet.id);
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

// Keys are namespaced by network: duel/bet ids overlap between mainnet
// and testnet, and a testnet secret must never shadow a mainnet one.
// Pre-toggle mainnet keys (no network segment) stay readable as fallback.
const secretKey = (kind, id, addr) => `tdd-secret:${activeNetworkId}:${kind}:${id}:${addr}`;
const legacySecretKey = (kind, id, addr) => `tdd-secret:${kind}:${id}:${addr}`;
export function saveSecret(kind, id, addr, secret) {
  localStorage.setItem(secretKey(kind, id, addr), secret);
}
export function loadSecret(kind, id, addr) {
  return (
    localStorage.getItem(secretKey(kind, id, addr)) ||
    (activeNetworkId === 'mainnet'
      ? localStorage.getItem(legacySecretKey(kind, id, addr))
      : null)
  );
}

// Pending secrets: saved the moment the backup modal is confirmed, BEFORE
// the transaction broadcasts, so a refresh or crash mid-transaction can
// never strand a stake without its secret. Moved to the duel/bet key once
// the on-chain id is known.
const pendingKey = (kind, addr) => `tdd-secret-pending:${activeNetworkId}:${kind}:${addr}`;
const legacyPendingKey = (kind, addr) => `tdd-secret-pending:${kind}:${addr}`;
export function savePendingSecret(kind, addr, secret) {
  localStorage.setItem(pendingKey(kind, addr), secret);
}
export function loadPendingSecret(kind, addr) {
  return (
    localStorage.getItem(pendingKey(kind, addr)) ||
    (activeNetworkId === 'mainnet'
      ? localStorage.getItem(legacyPendingKey(kind, addr))
      : null)
  );
}
export function clearPendingSecret(kind, addr) {
  localStorage.removeItem(pendingKey(kind, addr));
  if (activeNetworkId === 'mainnet') localStorage.removeItem(legacyPendingKey(kind, addr));
}
export function saveMyBet(addr, betId) {
  const key = `tdd-bets:${activeNetworkId}:${addr}`;
  const list = JSON.parse(localStorage.getItem(key) || '[]');
  if (!list.includes(betId)) list.push(betId);
  localStorage.setItem(key, JSON.stringify(list));
}
export function myBetIds(addr) {
  const list = JSON.parse(localStorage.getItem(`tdd-bets:${activeNetworkId}:${addr}`) || '[]');
  if (activeNetworkId === 'mainnet') {
    // Merge pre-toggle mainnet bet ids so nothing placed here disappears.
    const legacy = JSON.parse(localStorage.getItem(`tdd-bets:${addr}`) || '[]');
    legacy.forEach((id) => { if (!list.includes(id)) list.push(id); });
  }
  return list;
}

// ---- Adena ----

export function adenaAvailable() {
  return typeof window !== 'undefined' && !!window.adena;
}

// Point Adena at the active network (add it first if Adena does not
// know it yet). Throws when the switch is rejected so the UI can revert
// instead of sending transactions to the wrong chain.
export async function switchAdenaNetwork() {
  if (!adenaAvailable()) throw new Error('Adena extension not found. Install Adena and refresh.');
  const adena = window.adena;
  const net = getNetwork();
  try {
    await adena.AddNetwork({
      chainId: net.chainId,
      chainName: net.chainName,
      rpcUrl: net.rpcUrl,
    });
  } catch (_) {
    /* already added */
  }
  await adena.SwitchNetwork(net.chainId);
  const account = await adena.GetAccount();
  return account?.data?.address || account?.address || '';
}

export async function connectAdena() {
  if (!adenaAvailable()) throw new Error('Adena extension not found. Install Adena and refresh.');
  const adena = window.adena;
  // Make sure the active network exists and is selected in Adena.
  try {
    await switchAdenaNetwork();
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

// Chain guard: mainnet and testnet share the SAME realm path, so a tx
// signed on the wrong Adena network would land on the wrong chain with
// real GNOT at stake. Before ANY contract call, verify Adena's active
// chainId matches the selected network; try to switch once, and block
// the transaction with a clear message if it still does not match.
async function assertAdenaChain() {
  const net = getNetwork();
  const adena = window.adena;
  if (!adena) throw new Error('Adena extension not found. Install Adena and refresh.');
  const readChainId = async () => {
    try {
      const account = await adena.GetAccount();
      const d = account?.data || account || {};
      return d.chainId || d.chain_id || d.network?.chainId || '';
    } catch {
      return '';
    }
  };
  let chainId = await readChainId();
  let switchOk = chainId === net.chainId;
  if (!switchOk) {
    try {
      await switchAdenaNetwork();
      switchOk = true;
    } catch {
      /* fall through to the re-check + block below */
    }
    chainId = await readChainId();
  }
  // Older Adena may not report chainId; a successful SwitchNetwork above
  // is then the best verification available. A reported mismatch always
  // blocks, and so does an unverifiable chain when the switch failed.
  if ((chainId && chainId !== net.chainId) || (!chainId && !switchOk)) {
    throw new Error(
      `Wrong network in Adena: wallet is on ${chainId}, app is set to ${net.label} (${net.chainId}). ` +
        `Transaction blocked — switch Adena to ${net.chainId} first. / ` +
        `Jaringan Adena salah: wallet di ${chainId}, app di ${net.label} (${net.chainId}). ` +
        `Transaksi diblokir — pindah Adena ke ${net.chainId} dulu.`,
    );
  }
}

// The tavern takes no cut of gas fees, so we don't set the fee
// ourselves: ask the chain for its current minimum gas price
// (auth/gasprice) and pay exactly gasWanted * price / gas.
// Storage deposit (~100 ugnot/byte of new state) is extra.
export async function chainGasFee(gasWanted) {
  const result = await rpc('abci_query', { path: 'auth/gasprice', data: '' });
  const rb = result.response.ResponseBase;
  if (rb.Error || !rb.Data) throw new Error('gasprice query failed');
  const gp = JSON.parse(b64decode(rb.Data));
  const gas = parseInt(gp.gas, 10);
  const amount = parseInt(String(gp.price).match(/(\d+)ugnot/)?.[1] || '0', 10);
  if (!gas || !amount) throw new Error('gasprice query failed');
  return Math.ceil((gasWanted * amount) / gas);
}

export async function callRealm({ from, func, args = [], send = '', gasWanted = 5000000, gasFee = null }) {
  await assertAdenaChain();
  if (gasFee == null) {
    try {
      gasFee = await chainGasFee(gasWanted);
    } catch {
      gasFee = 10000; // fallback only if the chain query fails
    }
  }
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
  // A broadcast can resolve while delivery itself failed on-chain
  // (e.g. a reveal that never landed). Surface that as an error
  // instead of letting the caller claim success.
  const deliverError =
    deliver.error || deliver.Error || data.error || data.Error || '';
  if (deliverError) {
    throw new Error(
      typeof deliverError === 'string'
        ? deliverError
        : deliverError.message || 'Transaction failed on-chain',
    );
  }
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
