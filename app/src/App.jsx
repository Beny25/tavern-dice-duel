import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { getMusicVolume, isMusicPlaying, playDiceClack, playErrorBuzz, playIntroJingle, playTie, playWin, setMusicVolume, startMusic, startWaitingRattle, stopIntroJingle, stopMusic, stopWaitingRattle, unlockAudio } from './sound.js';
import { getInitialLang, saveLang, setCurrentLang, t } from './i18n.js';
import { DAILY_QUESTS, loadQuests, recordRematch, recordSettledDuel } from './quests.js';
import {
  adenaAvailable,
  betCommitment,
  betResult,
  callRealm,
  commitOf,
  connectAdena,
  duelCommitment,
  duelResult,
  fetchMyBets,
  getAccount,
  getBet,
  getDuel,
  getHeight,
  gnotToUgnot,
  houseState,
  NETWORKS,
  setNetwork as setChainNetwork,
  switchAdenaNetwork,
  listAllDuels,
  loadSecret,
  loadPendingSecret,
  clearPendingSecret,
  savePendingSecret,
  myBetIds,
  newSecret,
  parseReturnedInt,
  payoutFor,
  saveMyBet,
  saveSecret,
  ugnotToGnot,
  verifyBetResult,
  verifyDuelResult,
} from './gno.js';

// ---- Gold line icons (inline SVG, one stroke style; no emoji chrome) ----
function DiceIcon({ size = 20 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <circle cx="8.2" cy="8.2" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="15.8" cy="8.2" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="8.2" cy="15.8" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="15.8" cy="15.8" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

function MusicIcon({ on, size = 19 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 18V6l10-2v11" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="15" r="2.5" />
      {!on && <path d="M3 3l18 18" />}
    </svg>
  );
}

function TrophyIcon({ size = 46 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M7 4h10v5.2a5 5 0 0 1-10 0V4z" />
      <path d="M7 5.5H4.6a2.9 2.9 0 0 0 2.9 4.4" />
      <path d="M17 5.5h2.4a2.9 2.9 0 0 1-2.9 4.4" />
      <path d="M12 14.2v2.6" />
      <path d="M8.8 20h6.4" />
      <path d="M10 16.8h4l.7 3.2H9.3L10 16.8z" />
    </svg>
  );
}

function CheckIcon({ size = 13 }) {
  return (
    <svg className="icon icon-check" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M4.5 12.5l5 5L19.5 6.5" />
    </svg>
  );
}

function ChevronIcon({ size = 14 }) {
  return (
    <svg className="icon chevron" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6 9.5l6 6 6-6" />
    </svg>
  );
}

function CopyIcon({ size = 16 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  );
}

const STATUS_LABEL = ['Open', 'In reveal', t('Settled')];
const BET_LABEL = ['Low (2–6)', 'Seven', 'High (8–12)'];
const BET_MULT = ['2.3×', '5.7×', '2.3×'];

function shortAddr(a) {
  return a ? `${a.slice(0, 8)}…${a.slice(-5)}` : '—';
}

// Mobile browsers cannot run the Adena extension, so gameplay is desktop-only.
// Reads stay fully available; only transaction actions are gated.
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const uaMobile =
      navigator.userAgentData?.mobile ??
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const update = () =>
      setIsMobile(Boolean(uaMobile) || (mq.matches && window.innerWidth <= 820));
    update();
    mq.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    return () => {
      mq.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return isMobile;
}

const MOBILE_MSG =
  'Desktop required for gameplay. Tavern Dice Duel can be explored on mobile, but connecting an Adena wallet and playing require a desktop browser with the Adena extension.';

// ---- Dice animation (visual only; never produces game numbers) ----
// Rolling shows real pip faces spinning. Settled faces come only from the
// realm's DuelResult/BetResult getters (v3) — the animation may spin
// through faces as motion, but it only ever LANDS on contract faces.
const PIP_MAP = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
const DIE_FACES = [
  ['front', 1],
  ['back', 6],
  ['right', 3],
  ['left', 4],
  ['top', 5],
  ['bottom', 2],
];

function Die({ delay }) {
  return (
    <div className="dice-scene" aria-hidden="true">
      <div className="dice rolling" style={{ animationDelay: delay }}>
        {DIE_FACES.map(([side, value]) => (
          <div key={side} className={`dice-face face-${side}`}>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={PIP_MAP[value].includes(i) ? 'pip on' : 'pip'} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const StaticDie = memo(function StaticDie({ value, big, tone }) {
  return (
    <span className={`${big ? 'static-die big' : 'static-die'}${tone === 'violet' ? ' tone-violet' : ''}`} aria-label={`Die showing ${value}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIP_MAP[value].includes(i) ? 'pip on' : 'pip'} />
      ))}
    </span>
  );
});

const DiceFaces = memo(function DiceFaces({ dice, sum, big, tone }) {
  if (!dice) return null;
  return (
    <span className="dice-faces">
      <StaticDie value={dice[0]} big={big} tone={tone} />
      <StaticDie value={dice[1]} big={big} tone={tone} />
      {sum != null && <span className="dice-sum pop">= {sum}</span>}
    </span>
  );
});

// Cube rotation that brings each value to the front, for the DIE_FACES
// layout above (front 1, back 6, right 3, left 4, top 5, bottom 2 —
// opposite sides sum to 7). Resting pose adds a small tavern tilt.
const FACE_ROT = {
  1: [0, 0],
  2: [90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [-90, 0],
  6: [0, 180],
};
const REST_TILT = [-2, 3];
const STAGE_DIE = 56;

// Small pose only: a bigger X/Y tilt foreshortens the cube and the die
// looks flattened ("gepeng") once it lands, so keep it near-upright.
function restingTransform(value, tilt) {
  const [fx, fy] = FACE_ROT[value] || [0, 0];
  return `rotateX(${fx - 8}deg) rotateY(${fy + 10}deg) rotateZ(${tilt}deg)`;
}

function CubeFaces() {
  return DIE_FACES.map(([side, value]) => (
    <div key={side} className={`dice-face face-${side}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIP_MAP[value].includes(i) ? 'pip on' : 'pip'} />
      ))}
    </div>
  ));
}

// Physics-feel dice stage: dice are thrown in, bounce with decaying
// energy (spin slowing with the bounces, wooden clacks synced to each
// bounce), then either re-throw while waiting (mode "loop") or settle
// exactly on the contract faces (mode "settle"). No squash scaling —
// it made the dice look flattened at the end of the roll.
// `calm` (demo only) is one short, clean roll: fewer turns/bounces and
// a small spark, nothing else competing for attention.
// Cosmetic only — values always come from the realm, never from here.
function DiceStage({ mode, values, duration = 1150, onSettled, calm = false }) {
  const stageRef = useRef(null);
  const wrapRefs = useRef([]);
  const cubeRefs = useRef([]);
  const shadowRefs = useRef([]);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;
  const [rings, setRings] = useState([]);
  const [sparks, setSparks] = useState([]);
  const valuesKey = values ? values.join(',') : '';

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const W = stage.clientWidth || 220;
    const H = stage.clientHeight || 104;
    const S = STAGE_DIE;
    const clampX = (x) => Math.max(2, Math.min(W - S - 2, x));
    let raf = 0;
    let cancelled = false;
    const ringTimers = [];

    const dice = [0, 1].map((i) => {
      const value = values ? values[i] : null;
      const [fx, fy] = value ? FACE_ROT[value] || [0, 0] : [0, 0];
      return {
        i,
        value,
        fx,
        fy,
        tilt: REST_TILT[i],
        endX: clampX(W / 2 + (i === 0 ? -S - 12 : 12) + (Math.random() * 16 - 8)),
        endY: H - S - 14 + (Math.random() * 8 - 4),
        startX: i === 0 ? -S - 12 : W + 12,
        delay: i * (calm ? 90 : 170),
        dur: duration + (calm ? Math.random() * 80 : Math.random() * 200),
        lastBounce: -1,
        done: false,
      };
    });

    function spawnRing(cx, cy) {
      const id = `${Date.now()}-${Math.random()}`;
      if (!calm) {
        setRings((r) => [...r.slice(-3), { id, cx, cy }]);
        ringTimers.push(setTimeout(() => setRings((r) => r.filter((x) => x.id !== id)), 650));
      }
      // Small spark where the die lands (demo: just a few, no ring).
      const count = calm ? 4 : 10;
      const burst = Array.from({ length: count }, (_, k) => ({
        id: `${id}-${k}`,
        cx,
        cy,
        dx: Math.cos((k / count) * Math.PI * 2) * ((calm ? 14 : 26) + Math.random() * (calm ? 8 : 22)),
        dy: -Math.abs(Math.sin((k / count) * Math.PI * 2)) * ((calm ? 10 : 18) + Math.random() * (calm ? 8 : 20)) - 4,
        violet: cx > W / 2,
      }));
      setSparks((s) => [...s.slice(-10), ...burst]);
      ringTimers.push(setTimeout(() => {
        setSparks((s) => s.filter((x) => !burst.some((b) => b.id === x.id)));
      }, 750));
    }

    function runCycle(cycleStart) {
      // Fresh throw parameters each cycle (loop mode re-throws).
      dice.forEach((d) => {
        d.turnsX = calm ? 1 : 2 + Math.floor(Math.random() * 2);
        d.turnsY = calm ? 2 : 3 + Math.floor(Math.random() * 2);
        d.dirX = Math.random() < 0.5 ? 1 : -1;
        d.dirY = Math.random() < 0.5 ? 1 : -1;
        d.spinX = d.dirX * 360 * d.turnsX + d.fx;
        d.spinY = d.dirY * 360 * d.turnsY + d.fy;
        d.lastBounce = -1;
        d.done = false;
        wrapRefs.current[d.i]?.classList.remove('landed');
        if (mode === 'loop') {
          d.endX = clampX(W / 2 + (d.i === 0 ? -S - 12 : 12) + (Math.random() * 16 - 8));
        }
      });
      const cycleDur = Math.max(...dice.map((d) => d.delay + d.dur));

      function frame(now) {
        if (cancelled) return;
        const elapsed = now - cycleStart;
        let allDone = true;
        dice.forEach((d) => {
          const wrap = wrapRefs.current[d.i];
          const cube = cubeRefs.current[d.i];
          const shadow = shadowRefs.current[d.i];
          if (!wrap || !cube) return;
          const t = (elapsed - d.delay) / d.dur;
          if (t < 0) {
            allDone = false;
            wrap.style.transform = `translate(${d.startX}px, ${d.endY - 24}px)`;
            return;
          }
          if (t >= 1) {
            if (!d.done) {
              d.done = true;
              // Explicit unit scale: the die lands square, never flattened.
              wrap.style.transform = `translate(${d.endX}px, ${d.endY}px) scale(1, 1)`;
              cube.style.transform = restingTransform(d.value || 1, d.tilt);
              if (shadow) {
                shadow.style.transform = 'translateX(-50%) scale(1)';
                shadow.style.opacity = '1';
                shadow.style.bottom = '-10px';
              }
              if (mode === 'settle') {
                wrap.classList.add('landed');
                spawnRing(d.endX + S / 2, d.endY + S + 4);
                playDiceClack(0.85);
              }
            }
            return;
          }
          allDone = false;
          const ease = 1 - Math.pow(1 - t, 3);
          const x = d.startX + (d.endX - d.startX) * ease;
          const bounces = calm ? 2 : 4;
          const seg = t * bounces;
          const segT = seg - Math.floor(seg);
          const energy = Math.pow(1 - t, 1.35);
          const arcH = (calm ? 34 : d.i === 0 ? 58 : 68) * energy + 3;
          const h = Math.sin(segT * Math.PI) * arcH;
          const y = d.endY - 24 + 24 * ease - h;
          // Translate only — no squash scale, aspect ratio stays square.
          wrap.style.transform = `translate(${x}px, ${y}px)`;
          cube.style.transform =
            `rotateX(${d.spinX * ease - 8 * ease}deg) ` +
            `rotateY(${d.spinY * ease + 10 * ease}deg) rotateZ(${d.tilt * ease}deg)`;
          if (shadow) {
            const shScale = 1 - Math.min(h / 130, 0.5);
            shadow.style.transform = `translateX(-50%) scale(${shScale})`;
            shadow.style.opacity = String(0.35 + 0.65 * shScale);
            shadow.style.bottom = `${-10 - h * 0.92}px`;
          }
          const b = Math.floor(seg);
          if (b !== d.lastBounce && t > 0.04) {
            d.lastBounce = b;
            playDiceClack(0.3 + energy * 0.7);
          }
        });
        if (allDone) {
          if (mode === 'settle') {
            ringTimers.push(setTimeout(() => {
              if (!cancelled) settledRef.current?.();
            }, 140));
          } else {
            // Brief rest, then throw again while still waiting.
            ringTimers.push(setTimeout(() => {
              if (!cancelled) runCycle(performance.now());
            }, 650));
          }
          return;
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      return cycleDur;
    }

    runCycle(performance.now());
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ringTimers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, valuesKey, duration, calm]);

  return (
    <div className="dice-stage" ref={stageRef} aria-hidden="true">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="die-wrap"
          ref={(el) => { wrapRefs.current[i] = el; }}
        >
          <div className="die-shadow" ref={(el) => { shadowRefs.current[i] = el; }} />
          <div className="dice-scene big">
            <div className="dice big" ref={(el) => { cubeRefs.current[i] = el; }}>
              <CubeFaces />
            </div>
          </div>
        </div>
      ))}
      {rings.map((r) => (
        <span key={r.id} className="settle-ring" style={{ left: r.cx, top: r.cy }} />
      ))}
      {sparks.map((s) => (
        <span
          key={s.id}
          className={`land-spark${s.violet ? ' violet' : ''}`}
          style={{ left: s.cx, top: s.cy, '--dx': `${s.dx}px`, '--dy': `${s.dy}px` }}
        />
      ))}
    </div>
  );
}

// Resting 3D dice showing the contract faces (settled display; the same
// pose the settle animation lands in, so there is no visual jump).
function RestingDice({ dice, sum }) {
  return (
    <span className="resting-dice">
      <span className="dice-stage resting" aria-hidden="true">
        {[0, 1].map((i) => (
          <span
            key={i}
            className="die-wrap resting"
            style={{ left: i === 0 ? 14 : 84 }}
            role="img"
            aria-label={`Die showing ${dice[i]}`}
          >
            <span className="die-shadow" />
            <span className="dice-scene big">
              <span className="dice big" style={{ transform: restingTransform(dice[i], REST_TILT[i]) }}>
                <CubeFaces />
              </span>
            </span>
          </span>
        ))}
      </span>
      {sum != null && <span className="dice-sum pop">= {sum}</span>}
    </span>
  );
}

function DicePair({ state, sum, label, dice }) {
  const reduced = usePrefersReducedMotion();
  const hasDice = !!(dice && FACE_ROT[dice[0]] && FACE_ROT[dice[1]]);
  // Phase: rolling (waiting) -> settling (result just landed, animate
  // onto the real faces) -> settled. Mounting directly in a settled
  // state (history cards) skips the animation entirely.
  const [phase, setPhase] = useState(() => (state === 'rolling' ? 'rolling' : 'settled'));
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state === 'rolling') {
      setPhase('rolling');
    } else if (phase === 'rolling') {
      setPhase(hasDice && !reduced ? 'settling' : 'settled');
    }
  }

  if (phase === 'rolling' && state === 'rolling') {
    return (
      <div className="dice-pair" role="status" aria-label={t("Dice rolling")}>
        {reduced ? (
          <>
            <span className="dice-token" aria-hidden="true"><DiceIcon size={27} /></span>
            <span className="dice-caption">Rolling…</span>
          </>
        ) : (
          <>
            <DiceStage mode="loop" duration={1500} />
            <span className="dice-caption">Rolling…</span>
          </>
        )}
      </div>
    );
  }
  if (phase === 'settling' && hasDice) {
    return (
      <div className={`dice-pair settled ${state}`} role="status" aria-label={t("Dice landing")}>
        <DiceStage mode="settle" values={dice} onSettled={() => setPhase('settled')} />
        <span className="dice-caption">Landing…</span>
      </div>
    );
  }
  return (
    <div className={`dice-pair settled ${state}`} role="status">
      {hasDice ? <RestingDice dice={dice} sum={sum} /> : <span className="dice-token" aria-hidden="true"><DiceIcon size={27} /></span>}
      {label && <span className="dice-caption">{label}</span>}
    </div>
  );
}

// ---- No-wallet demo dice ----
// For phone visitors and judges: Adena is a desktop extension, so this
// lets anyone feel the throw animation + clacks without connecting.
// Fully isolated by design: faces are local Math.random, nothing here
// reads or writes wallet, contract, game state, or localStorage, and
// the copy says so out loud. Reuses DiceStage/RestingDice as-is.
function DemoDice() {
  const reduced = usePrefersReducedMotion();
  const [roll, setRoll] = useState(null); // { id, values: [a, b] }
  const [rolling, setRolling] = useState(false);

  // Derived, not stored: if reduced-motion turns on mid-throw the stage
  // unmounts before reporting settled, and this releases the button.
  const isRolling = rolling && !reduced;

  function throwDice() {
    unlockAudio(); // inside the click gesture, per sound.js contract
    const values = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    setRoll({ id: Date.now(), values });
    setRolling(!reduced);
  }

  const sum = roll ? roll.values[0] + roll.values[1] : null;
  return (
    <section className="panel panel-action demo-dice" aria-label={t("Demo dice, no wallet needed")}>
      <div className="demo-copy">
        <h2>{t('No wallet? Try the dice')}</h2>
        <p>
          <strong>{t('Demo only')}</strong>{' '}
          {t("— a local random roll in your browser. Not on-chain, no wallet needed, no stakes or points. Real duels settle from both players' secrets on Gno.land.")}
        </p>
        <button className="btn gold demo-btn" onClick={throwDice} disabled={isRolling}>
          <DiceIcon size={19} /> {isRolling ? t('Throwing…') : roll ? t('Throw again (demo)') : t('Throw the dice (demo)')}
        </button>
      </div>
      <div
        className="demo-stage-wrap demo-tappable"
        onClick={() => { if (!isRolling) throwDice(); }}
        title={t('Throw the dice (demo)')}
      >
        {roll && !reduced ? (
          <DiceStage
            key={roll.id}
            mode="settle"
            values={roll.values}
            duration={950}
            calm
            onSettled={() => setRolling(false)}
          />
        ) : roll ? (
          <div className="demo-resting">
            <RestingDice dice={roll.values} sum={null} />
          </div>
        ) : (
          <div className="dice-stage demo-placeholder" aria-hidden="true">
            <span className="demo-idle-dice">
              <RestingDice dice={[6, 5]} sum={null} />
            </span>
          </div>
        )}
        <div
          key={roll && !isRolling ? roll.id : 'idle'}
          className={`demo-result${roll && !isRolling ? ' pop' : ''}`}
          role="status"
          aria-live="polite"
        >
          {isRolling
            ? t('Rolling…')
            : roll
              ? t('Demo roll: {a} + {b} = {sum}', { a: roll.values[0], b: roll.values[1], sum })
              : t('Tap the button — sound on for the wooden thocks.')}
        </div>
      </div>
    </section>
  );
}

// ---- Result labels (v3 sub-status; a timeout is never a tie) ----
function duelOutcome(result, duel, address) {
  // Returns { kind: 'win'|'lose'|'neutral', label } from the viewer's seat.
  if (!result) {
    if (duel.winner) {
      return duel.winner === address
        ? { kind: 'win', label: t('Victory') }
        : { kind: 'lose', label: t('Defeat') };
    }
    return { kind: 'neutral', label: t('Settled') };
  }
  const iAmC = duel.challenger === address;
  switch (result.result) {
    case 'settled':
      return result.winner === address
        ? { kind: 'win', label: t('Victory') }
        : { kind: 'lose', label: t('Defeat') };
    case 'tie':
      return { kind: 'neutral', label: t('Tie — stakes refunded') };
    case 'timeout-c':
      return iAmC
        ? { kind: 'win', label: t('Won by timeout — opponent never revealed') }
        : { kind: 'lose', label: t('Lost by timeout — you never revealed') };
    case 'timeout-o':
      return iAmC
        ? { kind: 'lose', label: t('Lost by timeout — you never revealed') }
        : { kind: 'win', label: t('Won by timeout — opponent never revealed') };
    case 'timeout-none':
      return { kind: 'neutral', label: t('No reveals — stakes refunded') };
    case 'cancelled':
      return { kind: 'neutral', label: t('Cancelled/expired — refunded') };
    default:
      return { kind: 'neutral', label: t('Settled') };
  }
}

function betOutcomeLabel(result) {
  if (!result) return null;
  switch (result.result) {
    case 'win':
      return { kind: 'win', label: t('Won {amount} GNOT', { amount: ugnotToGnot(result.payout) }) };
    case 'lose':
      return { kind: 'lose', label: t('No payout') };
    case 'house-timeout-win':
      return { kind: 'win', label: t('House never revealed — full win paid') };
    case 'refund':
      return { kind: 'neutral', label: t('Stake refunded') };
    case 'forfeit':
      return { kind: 'lose', label: t('Forfeited — never revealed') };
    default:
      return null;
  }
}

// One house-bet history card: round, type, stake, real dice when a roll
// happened, outcome by BetResult sub-status, payout, and the local
// verification badge. Used in the House section and the History tab so
// past house results (including house-timeout wins) stay visible.
function BetHistoryCard({ bet, result, verified }) {
  const outcome = betOutcomeLabel(result);
  const pending = !result || result.result === 'pending';
  return (
    <article className="card">
      <div className="card-head">
        <span className="duel-id">{t('Bet #{id}', { id: bet.id })}</span>
        <span className="stake">{ugnotToGnot(bet.stake)} GNOT</span>
      </div>
      <div className="row"><span>{t('Round')}</span><span>#{bet.roundId}</span></div>
      <div className="row"><span>{t('Type')}</span><span>{t(BET_LABEL[bet.betType])}</span></div>
      <div className="row">
        <span>{t('Result')}</span>
        <span>{pending ? t('Pending') : outcome?.label || t('Settled')}</span>
      </div>
      {result?.dice && (
        <div className="duel-dice-line">
          <span>{t('Roll')}</span>
          <DiceFaces dice={result.dice} sum={result.sum} />
        </div>
      )}
      {!pending && (
        <div className="row">
          <span>{t('Payout')}</span>
          <span>{ugnotToGnot(result.payout)} GNOT</span>
        </div>
      )}
      {result?.dice && (
        <DicePair
          state={outcome?.kind || 'neutral'}
          dice={result.dice}
          sum={result.sum}
          label={outcome?.label}
        />
      )}
      {verified && <p className="verified-badge"><CheckIcon />{t('Verified locally')}</p>}
    </article>
  );
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

// ---- Win confetti + clapping hands ----
// Pure CSS/DOM, no library. Pieces are precomputed once (deterministic
// spread) so re-renders never restart the fall. Rendered only on a win
// and never under prefers-reduced-motion (checked by the caller).
const CONFETTI_COLORS = ['#d4af37', '#f3d27a', '#8b7cf0', '#f5ead2', '#c8553d', '#7fb069'];
const CONFETTI = Array.from({ length: 96 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: ((i * 29) % 40) / 20,
  duration: 2.6 + ((i * 17) % 16) / 10,
  drift: ((i * 23) % 81) - 40,
  spin: 360 + ((i * 53) % 540),
  size: 9 + ((i * 7) % 8),
  round: i % 3 === 0,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
}));

function ClapHand({ side }) {
  return (
    <svg
      className={`clap-hand ${side}`}
      viewBox="0 0 64 64"
      width="72"
      height="72"
      fill="#f3d27a"
      stroke="#7a5510"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 58V30a4 4 0 0 1 8 0V16a4 4 0 0 1 8 0v12V13a4 4 0 0 1 8 0v17V18a4 4 0 0 1 8 0v20c0 12-8 20-18 20S22 58 22 58z" />
      <path d="M22 40c-5-2-8-6-8-11 0-3 4-4 6-2l4 5" fill="none" />
    </svg>
  );
}

function WinCelebrationFx() {
  return (
    <div className="win-fx" aria-hidden="true">
      {CONFETTI.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            borderRadius: p.round ? '50%' : 2,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            '--drift': `${p.drift}px`,
            '--spin': `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

function ClappingHands() {
  return (
    <div className="celebration-clap" aria-hidden="true">
      <ClapHand side="left" />
      <span className="clap-spark" />
      <ClapHand side="right" />
    </div>
  );
}


// ---- Tie: balanced dice + handshake (neutral, not win/lose) ----
function TieHandshake() {
  return (
    <div className="tie-fx" aria-hidden="true">
      <span className="tie-die left"><DiceIcon size={34} /></span>
      <svg className="tie-hands" viewBox="0 0 96 48" width="92" height="46" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d="M6 14l22 12 10-6 10 6 22-12" />
        <path d="M28 26l-6 10a5 5 0 0 0 8 6l8-6 8 6a5 5 0 0 0 8-6l-6-10" />
        <path d="M38 36l4 4M48 38v5M58 36l-4 4" />
      </svg>
      <span className="tie-die right"><DiceIcon size={34} /></span>
      <span className="tie-balance" />
    </div>
  );
}

// ---- Result celebration overlay ----
// Shown once per settled duel the player took part in. The dice spin as
// motion, then land on the exact faces DuelResult returned — the outcome
// text is decided by the realm's sub-status, never by the animation.
function ResultCelebration({ duel, result, verified, address, onClose, onRematch, onNewGame }) {
  const reduced = usePrefersReducedMotion();
  const [landed, setLanded] = useState(reduced);
  const iAmC = duel.challenger === address;
  const myDice = iAmC ? result?.diceC : result?.diceO;
  const mySum = iAmC ? result?.sumC : result?.sumO;
  const oppDice = iAmC ? result?.diceO : result?.diceC;
  const oppSum = iAmC ? result?.sumO : result?.sumC;
  const hasDice = !!(myDice && oppDice && FACE_ROT[myDice[0]] && FACE_ROT[myDice[1]]);
  useEffect(() => {
    if (reduced || !hasDice) {
      // No dice to land (timeout/cancel) or reduced motion: the dice
      // stage is skipped and the outcome shows right away. The short
      // delay keeps the old reveal beat for the no-dice case.
      const t = setTimeout(() => setLanded(true), reduced ? 0 : 900);
      return () => clearTimeout(t);
    }
    // Safety net only: DiceStage calls onSettled when the throw lands
    // on the contract faces; this timer just guarantees the overlay
    // never waits forever if a frame is dropped.
    const t = setTimeout(() => setLanded(true), 2600);
    return () => clearTimeout(t);
  }, [reduced, hasDice]);

  const outcome = duelOutcome(result, duel, address);
  // Sequence: dice land and the result shows first; only then does the
  // win animation (confetti + clapping) start, after a short beat so
  // the player reads the dice before the gebyar. The panel never
  // auto-closes — the player closes it with the close/back button.
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!landed || outcome.kind !== 'win') return undefined;
    const t = setTimeout(() => setCelebrating(true), 600);
    return () => clearTimeout(t);
  }, [landed, outcome.kind]);
  // Win/lose jingle once the dice land (sound only; outcome is from the realm).
  useEffect(() => {
    if (!landed) return;
    if (outcome.kind === 'win') playWin();
    else if (outcome.kind === 'lose') playErrorBuzz();
    else playTie();
  }, [landed, outcome.kind]);
  const pot = duel.stake * 2;
  const prize = pot - Math.floor(pot / 100);

  return (
    <div className={`celebration-backdrop ${landed ? `landed ${outcome.kind}` : ''}`} role="dialog" aria-modal="true" aria-label={t("Duel result")}>
      {celebrating && <WinCelebrationFx />}
      <div className={`celebration-card ${outcome.kind}`}>
        <button
          type="button"
          className="celebration-close"
          onClick={onClose}
          aria-label={t("Close result")}
        >
          ×
        </button>
        {celebrating && <div className="celebration-glow" aria-hidden="true" />}
        {landed && outcome.kind === 'lose' && (
          <div className="celebration-dust" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 5) * 0.35}s` }} />
            ))}
          </div>
        )}
        <div className="celebration-dice" aria-hidden="true">
          {!landed && hasDice && !reduced ? (
            // Thrown dice bounce and settle exactly on my contract
            // faces; bounce clacks are part of the roll, the win/lose
            // jingle still waits for the landing.
            <DiceStage mode="settle" values={myDice} duration={1400} onSettled={() => setLanded(true)} />
          ) : hasDice ? (
            <>
              <DiceFaces dice={myDice} sum={mySum} big />
              <span className="celebration-vs">{t('vs')}</span>
              <DiceFaces dice={oppDice} sum={oppSum} big tone="violet" />
            </>
          ) : (
            <span className="dice-token celebration-token"><DiceIcon size={36} /></span>
          )}
        </div>
        {landed && (
          <>
            {outcome.kind === 'win' && (
              <>
                {celebrating && (
                  <>
                    <div className="celebration-trophy" aria-hidden="true"><TrophyIcon /></div>
                    <ClappingHands />
                  </>
                )}
                <h2>{t('CONGRATULATIONS — YOU WON!')}</h2>
                <p className="celebration-sub">{t('The tavern is yours tonight.')}</p>
                <p className="celebration-prize">+{ugnotToGnot(prize)} GNOT</p>
              </>
            )}
            {outcome.kind === 'lose' && (
              <>
                <div className="celebration-error-icon" aria-hidden="true">!</div>
                <h2>{t('SORRY, NOT YOUR DAY')}</h2>
                <p className="celebration-sub">{t('Luck has another table tonight.')}</p>
              </>
            )}
            {outcome.kind === 'neutral' && (
              <>
                <TieHandshake />
                <h2>{outcome.label}</h2>
                <p className="celebration-sub">{t('The tavern keeps the peace — stakes returned.')}</p>
              </>
            )}
            <p className="celebration-detail">{t('{label} · Duel #{id}', { label: outcome.label, id: duel.id })}</p>
            {verified && <p className="verified-badge"><CheckIcon />{t('Verified locally — dice recomputed from both secrets')}</p>}
            <div className="celebration-actions">
              {onRematch && duel.opponent && (
                <button className="btn gold celebration-rematch" onClick={onRematch}>
                  {t('REMATCH · {amount} GNOT', { amount: ugnotToGnot(duel.stake) })}
                </button>
              )}
              {onNewGame && (
                <button className="btn ghost celebration-new-game" onClick={onNewGame}>{t('NEW GAME')}</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---- Searching state (v2 accept window) ----
// Onyx blocks land roughly every 3.3s; the countdown is an estimate
// anchored to the last chain-height read and ticked locally each second.
const SECONDS_PER_BLOCK = 3.3;

function useNowTick(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function Hourglass() {
  return (
    <span className="hourglass" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M6 2h12M6 22h12M7 2v4l5 5 5-5V2M7 22v-4l5-5 5 5v4" strokeLinecap="round" strokeLinejoin="round" />
        <path className="hourglass-sand" d="M12 13l-2.2 3.4h4.4L12 13z" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

function WaitingState({ label, deadline, height, heightAt, expiredLabel }) {
  const now = useNowTick(true);
  if (deadline == null || !height) {
    return (
      <div className="searching" role="status">
        <Hourglass />
        <span>{label}</span>
      </div>
    );
  }
  const elapsed = heightAt ? (now - heightAt) / 1000 : 0;
  const secondsLeft = (deadline - height) * SECONDS_PER_BLOCK - elapsed;
  if (secondsLeft <= 0) {
    return (
      <div className="searching expired" role="status">
        <Hourglass />
        <span>{expiredLabel || label}</span>
      </div>
    );
  }
  return (
    <div className="searching" role="status">
      <Hourglass />
      <span>{label}</span>
      <span className="searching-countdown">{formatCountdown(secondsLeft)}</span>
    </div>
  );
}

function SearchingState({ acceptDeadline, height, heightAt }) {
  return (
    <WaitingState
      label={t("Searching for opponent…")}
      deadline={acceptDeadline}
      height={height}
      heightAt={heightAt}
      expiredLabel={t("Accept window closed — stake refundable")}
    />
  );
}

// Dice rattle while a result is pending: mounts with a "waiting for the
// other side to reveal" state and unmounts the moment the result lands,
// which stops the sound. Renders nothing. (Searching for an opponent
// and waiting for your own reveal stay silent — no result is pending
// from the other side yet.)
function WaitingRattle() {
  useEffect(() => {
    startWaitingRattle();
    return () => stopWaitingRattle();
  }, []);
  return null;
}

// ---- Intro carousel (first visit) ----
// Four quick steps ending in PLAY, like a premium game tutorial. Shown
// once (localStorage flag), skippable, reopenable from the header "?".
// The dice between steps are the same visual-only rolling animation —
// they never produce game numbers.
const INTRO_KEY = 'tdd-intro-seen';
const INTRO_STEPS = [
  {
    title: 'Welcome to the Tavern',
    body: 'Two-player dice duels with real stakes escrowed on-chain. Face a real human in the PvP Arena, or play solo against the tavern bankroll at the House Table.',
  },
  {
    title: 'Fair, proven on-chain',
    body: 'Your secret is your arena ticket. Before any roll, only its hash is locked on-chain — nobody can peek or swap it. Both secrets together decide the dice, so neither side can rig the result.',
  },
  {
    title: 'Two ways to play',
    body: 'PvP: open a duel and the tavern searches for your opponent (about five minutes, then your stake refunds automatically). House: bet Low, Seven, or High against the bankroll — the keeper is bound by the same commitment, and if the house never reveals, revealed bets win in full.',
  },
  {
    title: 'Ready?',
    body: 'Connect the Adena wallet on desktop, back up your secret when prompted, and roll. PvP duels run on Gno.land mainnet with real GNOT; the House Table is coming soon on mainnet.',
  },
];

function IntroCarousel({ onClose }) {
  const [step, setStep] = useState(0);
  const [rollingStep, setRollingStep] = useState(false);
  const last = step === INTRO_STEPS.length - 1;

  function advance(next) {
    setRollingStep(true);
    setTimeout(() => {
      setStep(next);
      setRollingStep(false);
    }, 450);
  }

  return (
    <div className="modal-backdrop intro-backdrop">
      <div className="modal intro-modal" role="dialog" aria-label={t("Introduction")}>
        <div className="intro-dice" aria-hidden="true">
          {rollingStep ? (
            <>
              <Die delay="0s" />
              <Die delay="0.14s" />
            </>
          ) : (
            <span className="dice-token intro-token"><DiceIcon size={32} /></span>
          )}
        </div>
        <div className="intro-step-label">
          {t('Step {n} of {total}', { n: step + 1, total: INTRO_STEPS.length })}
        </div>
        <h3>{t(INTRO_STEPS[step].title)}</h3>
        <p>{t(INTRO_STEPS[step].body)}</p>
        <div className="intro-dots" aria-hidden="true">
          {INTRO_STEPS.map((s, i) => (
            <span key={s.title} className={i === step ? 'dot on' : 'dot'} />
          ))}
        </div>
        <div className="modal-actions intro-actions">
          <button className="btn ghost" onClick={onClose}>{t('Skip')}</button>
          {step > 0 && (
            <button className="btn ghost" onClick={() => advance(step - 1)}>{t('Back')}</button>
          )}
          {last ? (
            <button className="btn gold intro-play" onClick={onClose}>{t('PLAY')}</button>
          ) : (
            <button className="btn gold" onClick={() => advance(step + 1)}>{t('Next')}</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Daily quest panel (UI only; resets at local midnight) ----
function DailyQuestPanel({ quests }) {
  const doneCount = DAILY_QUESTS.filter(
    (q) => (quests.counts[q.id] || 0) >= q.target,
  ).length;
  return (
    <section className="panel panel-list quest-panel" aria-label={t('Daily Quests')}>
      <div className="quest-head">
        <h2>{t('Daily Quests')}</h2>
        <span className="quest-summary">
          {t('{done}/{total} done · resets at midnight', {
            done: doneCount,
            total: DAILY_QUESTS.length,
          })}
        </span>
      </div>
      <ul className="quest-list">
        {DAILY_QUESTS.map((q) => {
          const progress = Math.min(quests.counts[q.id] || 0, q.target);
          const done = progress >= q.target;
          return (
            <li key={q.id} className={done ? 'quest-item done' : 'quest-item'}>
              <span className="quest-check" aria-hidden="true">{done ? '✓' : '○'}</span>
              <span className="quest-label">{t(q.label)}</span>
              <span className="quest-bar" aria-hidden="true">
                <span style={{ width: `${(progress / q.target) * 100}%` }} />
              </span>
              <span className="quest-progress">
                {done ? t('Done') : `${progress}/${q.target}`}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muted quest-note">
        {t('Just for fun — no token rewards, progress is saved in this browser.')}
      </p>
    </section>
  );
}

// In-flight reveals, stored per network (duel ids overlap across
// networks). Pre-toggle mainnet entries stay readable as fallback.
function loadPendingReveals(network) {
  try {
    const raw =
      localStorage.getItem(`tdd-pending-reveals:${network}`) ||
      (network === 'mainnet' ? localStorage.getItem('tdd-pending-reveals') : null) ||
      '{}';
    const saved = JSON.parse(raw);
    const now = Date.now();
    return Object.fromEntries(
      Object.entries(saved).filter(([, ts]) => now - ts < 180000),
    );
  } catch {
    return {};
  }
}

export default function App() {
  // Network choice: the landing page always defaults to mainnet; the
  // header toggle switches every query/tx to the Onyx testnet realm
  // (same path) so anyone without mainnet GNOT can try with faucet
  // GNOT. ?network=testnet deep-links straight into testnet.
  const [network, setNetwork] = useState(() => {
    try {
      const v = new URLSearchParams(window.location.search).get('network');
      return v === 'testnet' ? 'testnet' : 'mainnet';
    } catch { return 'mainnet'; }
  });
  const net = NETWORKS[network];
  const houseEnabled = net.houseEnabled;
  const networkRef = useRef(network);
  networkRef.current = network;
  const [tab, setTab] = useState('pvp');
  const [address, setAddress] = useState('');
  const [balance, setBalance] = useState(null);
  // Header dropdowns: one network button + one wallet button.
  const [openMenu, setOpenMenu] = useState(null); // 'network' | 'wallet' | null
  const walletRef = useRef(null);
  const [height, setHeight] = useState(0);
  const [openDuels, setOpenDuels] = useState([]);
  const [myDuels, setMyDuels] = useState([]);
  const [history, setHistory] = useState([]);
  const [house, setHouse] = useState(null);
  const [myBets, setMyBets] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [backup, setBackup] = useState(null);
  const [stakeInput, setStakeInput] = useState('0.1');
  const [betType, setBetType] = useState(0);
  const [betStake, setBetStake] = useState('0.1');
  const [betPayout, setBetPayout] = useState(null);
  const [loading, setLoading] = useState(true);
  // Mainnet RPC health for the status banner: 'ok' | 'slow' | 'error'.
  // Slow = a chain refresh has been in flight over 5s; error = last
  // refresh failed. The game itself settles on-chain either way.
  const [rpcStatus, setRpcStatus] = useState('ok');
  const [rolling, setRolling] = useState({});
  // Duels whose reveal tx was sent but is not yet seen on-chain. While
  // pending, the card shows a confirming state instead of the reveal
  // button; cleared when the chain shows my reveal / settlement, or
  // when verification times out (button returns with an honest toast).
  const [pendingReveals, setPendingReveals] = useState(() => loadPendingReveals(network));
  const [showGetGnot, setShowGetGnot] = useState(false);
  const [showIntro, setShowIntro] = useState(
    () => typeof window !== 'undefined' && !localStorage.getItem(INTRO_KEY),
  );

  // Intro jingle, once: plays when the intro opens. Browsers block audio
  // before any gesture, so if the first attempt cannot sound yet, the
  // jingle waits for the visitor's first click inside the intro instead.
  // Closing/skipping the intro stops any notes still to come.
  useEffect(() => {
    if (!showIntro) return undefined;
    if (playIntroJingle()) return () => stopIntroJingle();
    const onFirstGesture = () => playIntroJingle();
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      stopIntroJingle();
    };
  }, [showIntro]);
  const [heightAt, setHeightAt] = useState(0);
  const [duelResults, setDuelResults] = useState({});
  const [betResults, setBetResults] = useState({});
  const [verified, setVerified] = useState({});
  const [celebration, setCelebration] = useState(null);
  // Preview: ?preview=result-win|result-lose|result-tie shows the result
  // popup with mock dice, so the animation can be checked without a duel.
  const [preview, setPreview] = useState(() => {
    try {
      const v = new URLSearchParams(window.location.search).get('preview');
      return ['result-win', 'result-lose', 'result-tie'].includes(v) ? v : null;
    } catch { return null; }
  });
  const [lang, setLang] = useState(() => getInitialLang());
  setCurrentLang(lang);
  const [musicVol, setMusicVol] = useState(() => getMusicVolume());
  const [quests, setQuests] = useState(() => loadQuests());
  const isMobile = useIsMobile();
  const toastId = useRef(0);

  const toast = useCallback((kind, text, duration = 9000) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), duration);
  }, []);

  // Persist pending reveals; drop entries the chain has caught up
  // with (my reveal visible or duel settled) so a restored entry
  // never hides the button after the fact.
  useEffect(() => {
    try {
      localStorage.setItem(`tdd-pending-reveals:${network}`, JSON.stringify(pendingReveals));
    } catch { /* storage unavailable */ }
  }, [pendingReveals, network]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const onDown = (e) => {
      if (walletRef.current && !walletRef.current.contains(e.target)) setOpenMenu(null);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const refresh = useCallback(async () => {
    const forNetwork = network;
    setChainNetwork(forNetwork);
    const slowTimer = setTimeout(() => setRpcStatus('slow'), 5000);
    try {
      const [h, open, all, hs] = await Promise.all([
        getHeight(),
        listAllDuels(0),
        listAllDuels(-1),
        houseState(),
      ]);
      if (networkRef.current !== forNetwork) return; // switched mid-flight
      setHeight(h);
      setHeightAt(Date.now());
      setOpenDuels(open);
      setHouse(hs);
      setHistory(all.filter((d) => d.status === 2).slice(-20).reverse());
      // Fetch v3 result details for settled duels (mine + history) and
      // verify each locally: recompute dice from the revealed secrets
      // and check them against the on-chain commitments.
      const settledIds = all.filter((d) => d.status === 2).map((d) => d.id);
      const results = {};
      const verifs = {};
      await Promise.all(
        settledIds.map(async (id) => {
          try {
            const r = await duelResult(id);
            results[id] = r;
            verifs[`duel:${id}`] = await verifyDuelResult(r);
          } catch (_) {
            /* result unavailable — card falls back to winner label */
          }
        }),
      );
      if (Object.keys(results).length) {
        setDuelResults((prev) => ({ ...prev, ...results }));
        setVerified((prev) => ({ ...prev, ...verifs }));
      }
      if (address) {
        const mine = all.filter(
          (d) => d.challenger === address || d.opponent === address,
        );
        const detailed = await Promise.all(mine.map((d) => getDuel(d.id).catch(() => d)));
        setMyDuels(detailed.reverse());
        // Pending-secret reconciliation: if a pending secret's commitment
        // matches one of my on-chain duels, adopt it into that duel's slot
        // (covers a crash/refresh between broadcast and id capture).
        const pending = loadPendingSecret('duel', address);
        if (pending) {
          try {
            const mine2 = detailed.filter((d) => d.status !== 2);
            const pendingCommit = await commitOf(pending);
            for (const d of mine2) {
              const side = d.challenger === address ? 0 : 1;
              const stored = await duelCommitment(d.id, side).catch(() => '');
              if (stored && stored === pendingCommit) {
                saveSecret('duel', d.id, address, pending);
                clearPendingSecret('duel', address);
                break;
              }
            }
          } catch (_) {
            /* reconciliation is best-effort; Restore remains the fallback */
          }
        }
        const acct = await getAccount(address);
        if (acct) setBalance(acct.ugnot);
        // House bets come from chain state (fetchMyBets scans GetBet ids
        // and joins BetResult), merged with any ids this browser recorded
        // locally so nothing placed here can disappear from view.
        const fetched = await fetchMyBets(address).catch(() => []);
        const byId = new Map(fetched.map(({ bet, result }) => [bet.id, { bet, result }]));
        const localIds = myBetIds(address).filter((id) => !byId.has(id));
        await Promise.all(
          localIds.map(async (id) => {
            const bet = await getBet(id).catch(() => null);
            if (!bet) return;
            const result = await betResult(id).catch(() => null);
            byId.set(id, { bet, result });
          }),
        );
        const entries = [...byId.values()].sort((a, b) => b.bet.id - a.bet.id);
        entries.forEach(({ bet }) => saveMyBet(address, bet.id));
        setMyBets(entries.map(({ bet }) => bet));
        const bResults = {};
        const bVerifs = {};
        await Promise.all(
          entries.map(async ({ bet, result }) => {
            if (!result) return;
            bResults[bet.id] = result;
            bVerifs[`bet:${bet.id}`] = await verifyBetResult(result);
          }),
        );
        if (Object.keys(bResults).length) {
          setBetResults((prev) => ({ ...prev, ...bResults }));
          setVerified((prev) => ({ ...prev, ...bVerifs }));
        }
      }
      setRpcStatus('ok');
    } catch (e) {
      setRpcStatus('error');
      toast('error', t('Chain read failed: {msg}', { msg: e.message }));
    } finally {
      clearTimeout(slowTimer);
      setLoading(false);
    }
  }, [address, toast, network]);

  const hasMatchedDuelRef = useRef(false);
  useEffect(() => {
    hasMatchedDuelRef.current = myDuels.some((d) => d.status === 1);
  }, [myDuels]);
  useEffect(() => {
    refresh();
    // Pause chain polling while the tab is hidden (saves RPC + renders);
    // refresh immediately when the player comes back. Poll faster while
    // one of my duels is matched (reveal/settle pending) so the reveal
    // button and result popup track the chain without a long lag.
    let last = Date.now();
    const t = setInterval(() => {
      if (document.hidden) return;
      const delay = hasMatchedDuelRef.current ? 4000 : 12000;
      if (Date.now() - last >= delay) {
        last = Date.now();
        refresh();
      }
    }, 2000);
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    const stake = gnotToUgnot(betStake || '0');
    if (stake >= 100) payoutFor(betType, stake).then(setBetPayout).catch(() => setBetPayout(null));
    else setBetPayout(null);
  }, [betType, betStake, network]);

  // Restore an existing Adena session on load (site already established):
  // a refresh must not strand the player on the Connect button.
  useEffect(() => {
    if (isMobile) return;
    try {
      if (localStorage.getItem('tdd-disconnected')) return;
    } catch { /* storage unavailable */ }
    let cancelled = false;
    (async () => {
      try {
        const addr = await connectAdena();
        if (!cancelled && addr) setAddress(addr);
      } catch (_) {
        /* not established yet — the Connect button handles first connect */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMobile]);

  async function onConnect() {
    if (isMobile) {
      toast('error', t(MOBILE_MSG));
      return;
    }
    try {
      setBusy(true);
      const addr = await connectAdena();
      try { localStorage.removeItem('tdd-disconnected'); } catch { /* ignore */ }
      setAddress(addr);
      toast('ok', t('Connected {addr}', { addr: shortAddr(addr) }));
    } catch (e) {
      toast('error', e.message);
    } finally {
      setBusy(false);
    }
  }

  function onDisconnect() {
    // Adena has no site-disconnect API we can call, so disconnect is
    // local: forget the address and do not auto-restore the session
    // on refresh until the player connects again by hand.
    try { localStorage.setItem('tdd-disconnected', '1'); } catch { /* ignore */ }
    setOpenMenu(null);
    setAddress('');
    setBalance(null);
    setMyDuels([]);
    setMyBets([]);
    setCelebration(null);
    toast('ok', t('Wallet disconnected.'));
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = address;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast('ok', t('Address copied.'));
  }

  // Instant network switch, no reload: point every query/tx at the
  // other realm, clear chain state, move Adena to that chain, and
  // refresh. If Adena rejects the switch, revert so transactions can
  // never land on the wrong chain.
  async function switchNetwork(next) {
    setOpenMenu(null);
    if (next === network) return;
    if (busy || backup) {
      toast('error', t('Wait for the current transaction first.'));
      return;
    }
    const prev = network;
    const apply = (id) => {
      setChainNetwork(id);
      setNetwork(id);
      setHeight(0);
      setBalance(null);
      setOpenDuels([]);
      setMyDuels([]);
      setHistory([]);
      setHouse(null);
      setMyBets([]);
      setDuelResults({});
      setBetResults({});
      setVerified({});
      setCelebration(null);
      setPendingReveals(loadPendingReveals(id));
      setLoading(true);
      setRpcStatus('ok');
    };
    apply(next);
    if (address && !isMobile) {
      try {
        setBusy(true);
        const addr = await switchAdenaNetwork();
        if (addr) setAddress(addr);
      } catch (e) {
        apply(prev);
        toast('error', t('Network switch failed: {msg}', { msg: e.message }));
        return;
      } finally {
        setBusy(false);
      }
    }
    toast('ok', next === 'testnet'
      ? t('Testnet mode — free faucet GNOT, no real value.')
      : t('Mainnet mode — real GNOT.'));
  }

  async function runTx(label, fn, opts = {}) {
    if (isMobile) {
      toast('error', t(MOBILE_MSG));
      return null;
    }
    if (!address) {
      toast('error', t('Connect your Adena wallet first.'));
      return null;
    }
    setBusy(true);
    toast('pending', t('{label} — approve in Adena…', { label }));
    try {
      const res = await fn();
      // Adena resolving only means the tx was broadcast; callers that
      // verify the on-chain effect themselves (reveal) suppress this
      // toast so "confirmed" is never claimed before the chain agrees.
      if (!opts.quietSuccess) {
        toast('ok', `${t('{label} confirmed', { label })}${res.hash ? ` · ${res.hash.slice(0, 12)}…` : ''}`);
      }
      await refresh();
      return res;
    } catch (e) {
      toast('error', t('{label} failed: {msg}', { label, msg: e.message }), opts.errorDuration);
      return null;
    } finally {
      setBusy(false);
    }
  }

  // Celebration trigger: the first time a settled duel of mine is seen
  // with its result loaded, show the overlay once (persisted per address
  // so refreshes and old duels do not replay it).
  useEffect(() => {
    if (!address || celebration) return;
    const key = `tdd-celebrated:${network}:${address}`;
    let seen = [];
    try {
      seen = JSON.parse(localStorage.getItem(key) || '[]');
    } catch (_) {
      seen = [];
    }
    const fresh = myDuels.find(
      (d) => d.status === 2 && (duelResults[d.id] || d.winner) && !seen.includes(d.id),
    );
    if (fresh) {
      // Daily quests: count this settled duel once (play, plus win
      // when the winner is me). Counted ids persist, so refreshes
      // and popup replays never double-count.
      setQuests(recordSettledDuel(`${network}:${fresh.id}`, fresh.winner === address));
      // Mark seen only when the player closes the popup (see onClose),
      // so a refresh mid-popup never swallows the result animation.
      setCelebration(fresh);
    }
  }, [address, myDuels, duelResults, celebration, network]);

  function withBackup(kind, proceed) {
    // Never open a second backup flow while a tx is in flight or another
    // backup modal is up: a second proceed would overwrite the pending
    // secret of the first, unresolved transaction.
    if (busy || backup) return;
    const secret = newSecret();
    setBackup({ kind, secret, proceed });
  }

  function closeCelebration() {
    if (!celebration) return;
    try {
      const key = `tdd-celebrated:${network}:${address}`;
      const seen = JSON.parse(localStorage.getItem(key) || '[]');
      if (!seen.includes(celebration.id)) {
        localStorage.setItem(key, JSON.stringify([...seen, celebration.id]));
      }
    } catch { /* storage unavailable */ }
    setCelebration(null);
  }

  // Rematch: open a fresh duel at the same stake with a new secret.
  // The realm's OpenDuel has no designated-opponent parameter, so the
  // rematch is a public open duel — the previous opponent joins it like
  // any open duel (anyone else could accept first). House bets have no
  // result popup, so rematch only exists for PvP duels; without a
  // connected wallet the popup never shows in the first place.
  function rematchDuel(duel) {
    if (isMobile) return toast('error', t(MOBILE_MSG));
    if (!address) return toast('error', t('Connect your Adena wallet first.'));
    if (busy || backup) return toast('error', t('Wait for the current transaction first.'));
    const opponent = duel.challenger === address ? duel.opponent : duel.challenger;
    setQuests(recordRematch());
    closeCelebration();
    setTab('pvp');
    setStakeInput(ugnotToGnot(duel.stake));
    createDuel(duel.stake, opponent);
  }

  // New game: close the result popup and reset to a clean PvP
  // open-duel form (default stake, anyone can join). Deliberately
  // does NOT auto-open a duel — the player reviews the stake and
  // clicks "Open a duel" themselves.
  function newGame() {
    closeCelebration();
    setTab('pvp');
    setStakeInput('0.1');
    requestAnimationFrame(() => {
      const input = document.getElementById('pvp-stake-input');
      if (input) { input.focus(); input.select(); }
    });
  }

  async function createDuel(stakeOverride, rematchOpponent) {
    if (isMobile) return toast('error', t(MOBILE_MSG));
    if (!address) return toast('error', t('Connect your Adena wallet first.'));
    const stake = stakeOverride ?? gnotToUgnot(stakeInput);
    if (!(stake > 0)) return toast('error', t('Enter a positive stake.'));
    withBackup('duel', async (secret) => {
      savePendingSecret('duel', address, secret);
      const commitment = await commitOf(secret);
      const res = await runTx(rematchOpponent ? t('Open rematch duel') : t('Open duel'), () =>
        callRealm({ from: address, func: 'OpenDuel', args: [stake, commitment], send: `${stake}ugnot` }),
      );
      if (res) {
        const id = parseReturnedInt(res.retText);
        if (id) {
          saveSecret('duel', id, address, secret);
          clearPendingSecret('duel', address);
          toast(
            'ok',
            rematchOpponent
              ? t('Rematch duel #{id} is open at {amount} GNOT — tell {addr} to join before the window closes.', { id, amount: ugnotToGnot(stake), addr: shortAddr(rematchOpponent) })
              : t('Duel #{id} is open. Secret saved in this browser.', { id }),
          );
        } else {
          toast('error', t('Duel opened but id not returned — check the list and keep your backup secret.'));
        }
        await refresh();
      }
    });
  }

  async function joinDuel(duel) {
    if (isMobile) return toast('error', t(MOBILE_MSG));
    withBackup('duel', async (secret) => {
      savePendingSecret('duel', address, secret);
      const commitment = await commitOf(secret);
      const res = await runTx(t('Join duel #{id}', { id: duel.id }), () =>
        callRealm({
          from: address,
          func: 'AcceptDuel',
          args: [duel.id, commitment],
          send: `${duel.stake}ugnot`,
        }),
      );
      if (res) {
        saveSecret('duel', duel.id, address, secret);
        clearPendingSecret('duel', address);
        toast('ok', t('Matched! Reveal your secret before the deadline.'));
        await refresh();
      }
    });
  }

  async function revealDuel(duel) {
    const secret = loadSecret('duel', duel.id, address) || loadPendingSecret('duel', address);
    if (!secret) return toast('error', t('Secret not found in this browser. Use Restore.'));
    // Pre-reveal verification (v2): check the secret against the
    // commitment stored on-chain BEFORE broadcasting. A mismatch here
    // means the stored secret is wrong — revealing would brick the
    // duel, so stop and point at Restore instead.
    try {
      const side = duel.challenger === address ? 0 : 1;
      const [mine, stored] = await Promise.all([commitOf(secret), duelCommitment(duel.id, side)]);
      if (!stored || mine !== stored) {
        return toast(
          'error',
          t('Secret does not match the on-chain commitment for duel #{id}. Reveal blocked — use Restore with your backup secret.', { id: duel.id }),
        );
      }
    } catch (e) {
      return toast('error', t('Could not verify secret on-chain: {msg}', { msg: e.message }));
    }
    const key = `duel:${duel.id}`;
    setRolling((r) => ({ ...r, [key]: true }));
    const res = await runTx(
      t('Reveal duel #{id}', { id: duel.id }),
      () => callRealm({ from: address, func: 'Reveal', args: [duel.id, secret] }),
      { quietSuccess: true, errorDuration: 20000 },
    );
    setRolling((r) => ({ ...r, [key]: false }));
    if (!res) return;
    clearPendingSecret('duel', address);
    // Verify the reveal actually landed on-chain before claiming
    // success: Adena can resolve on broadcast while the tx still
    // fails or lags, which used to leave the reveal button showing
    // with no explanation. While verifying, the card hides the
    // button and shows a confirming state.
    setPendingReveals((p) => ({ ...p, [duel.id]: Date.now() }));
    const iAmC = duel.challenger === address;
    let landed = false;
    for (let i = 0; i < 12 && !landed; i += 1) {
      try {
        const d = await getDuel(duel.id);
        landed = d.status === 2 || (iAmC ? d.revealedC : d.revealedO);
      } catch {
        /* transient RPC failure — keep polling */
      }
      if (!landed) await new Promise((r) => setTimeout(r, 3000));
    }
    setPendingReveals((p) => {
      const next = { ...p };
      delete next[duel.id];
      return next;
    });
    await refresh();
    if (landed) {
      toast('ok', t('Reveal confirmed on-chain for duel #{id}.', { id: duel.id }));
    } else {
      toast(
        'error',
        t('Reveal for duel #{id} was sent but is not on-chain yet — if the button is still there, reveal again.', { id: duel.id }),
        20000,
      );
    }
  }

  async function restoreSecret(kind, id) {
    const secret = window.prompt(t('Paste your backup secret for {kind} #{id}:', { kind, id }));
    if (!secret) return;
    saveSecret(kind, id, address, secret.trim());
    toast('ok', t('Secret restored in this browser.'));
    refresh();
  }

  async function placeBet() {
    if (isMobile) return toast('error', t(MOBILE_MSG));
    if (!house?.round) return toast('error', t('No active house round.'));
    const stake = gnotToUgnot(betStake);
    if (stake < 100) return toast('error', t('Minimum house stake is 100 ugnot.'));
    withBackup('bet', async (secret) => {
      savePendingSecret('bet', address, secret);
      const commitment = await commitOf(secret);
      const res = await runTx(t('Place house bet'), () =>
        callRealm({
          from: address,
          func: 'HouseBet',
          args: [house.round.id, betType, stake, commitment],
          send: `${stake}ugnot`,
        }),
      );
      if (res) {
        const id = parseReturnedInt(res.retText);
        if (id) {
          saveSecret('bet', id, address, secret);
          clearPendingSecret('bet', address);
          saveMyBet(address, id);
          toast('ok', t('Bet #{id} placed. Reveal after betting closes.', { id }));
        }
        await refresh();
      }
    });
  }

  async function revealBet(bet) {
    // Phase gate: player reveal only opens after betting closes (the
    // realm would accept it earlier, but showing it during betting
    // confused players into thinking a result was already due).
    const round = house?.round?.id === bet.roundId ? house.round : null;
    if (!round || height <= round.betDeadline) {
      return toast('error', t('Betting is still open — reveal after it closes.'));
    }
    if (height > round.revealDeadline) {
      return toast('error', t('House reveal window closed — settlement pending'));
    }
    const secret = loadSecret('bet', bet.id, address) || loadPendingSecret('bet', address);
    if (!secret) return toast('error', t('Secret not found in this browser. Use Restore.'));
    // Same pre-reveal verification as PvP, against the bet commitment.
    try {
      const [mine, stored] = await Promise.all([commitOf(secret), betCommitment(bet.id)]);
      if (!stored || mine !== stored) {
        return toast(
          'error',
          t('Secret does not match the on-chain commitment for bet #{id}. Reveal blocked — use Restore with your backup secret.', { id: bet.id }),
        );
      }
    } catch (e) {
      return toast('error', t('Could not verify secret on-chain: {msg}', { msg: e.message }));
    }
    const key = `bet:${bet.id}`;
    setRolling((r) => ({ ...r, [key]: true }));
    await runTx(t('Reveal bet #{id}', { id: bet.id }), () =>
      callRealm({ from: address, func: 'PlayerReveal', args: [bet.id, secret] }),
    );
    setRolling((r) => ({ ...r, [key]: false }));
  }


  // House keeper panel: only the realm owner wallet sees it. Rounds are
  // opened/revealed from the owner's own Adena — no key ever leaves
  // their browser. Without an active round the table cannot take bets,
  // which is exactly how it looked "broken" when no keeper was online.
  const isKeeper = !!address && !!house?.owner && address.toLowerCase() === house.owner.toLowerCase();

  // House round phase, derived from on-chain deadlines + state. Every
  // House button is gated on this so nothing looks clickable while a
  // result is simply still pending: open only with no active round,
  // place bet only while betting, player/house reveal only in the
  // reveal window after betting closes.
  const houseRound = house?.round || null;
  const housePhase = !houseRound
    ? 'none'
    : height > houseRound.revealDeadline
      ? 'expired'
      : houseRound.state === 'house-revealed'
        ? 'house-revealed'
        : height > houseRound.betDeadline
          ? 'revealing'
          : 'betting';

  async function keeperOpenRound() {
    if (house?.round) return toast('error', t('A house round is already active.'));
    withBackup('house', async (secret) => {
      savePendingSecret('house', address, secret);
      const commitment = await commitOf(secret);
      const res = await runTx(t('Open house round'), () =>
        callRealm({ from: address, func: 'HouseCommit', args: [commitment] }),
      );
      if (res) {
        const id = parseReturnedInt(res.retText);
        if (id) {
          saveSecret('house', id, address, secret);
          clearPendingSecret('house', address);
          toast('ok', t('House round #{id} open for bets.', { id }));
        }
        await refresh();
      }
    });
  }

  async function keeperReveal() {
    if (!house?.round) return toast('error', t('No active house round.'));
    if (height <= house.round.betDeadline) {
      return toast('error', t('Betting is still open — reveal after it closes.'));
    }
    if (house.round.state === 'house-revealed') {
      return toast('error', t('House already revealed — waiting for players to reveal.'));
    }
    if (height > house.round.revealDeadline) {
      return toast('error', t('House reveal window closed — settlement pending'));
    }
    const secret = loadSecret('house', house.round.id, address) || loadPendingSecret('house', address);
    if (!secret) return toast('error', t('House secret not found in this browser. Use Restore.'));
    await runTx(t('Reveal house round #{id}', { id: house.round.id }), () =>
      callRealm({ from: address, func: 'HouseReveal', args: [house.round.id, secret] }),
    );
    await refresh();
  }

  async function keeperFinalize() {
    if (!house?.round) return toast('error', t('No active house round.'));
    const fn = house.round.state === 'house-revealed' ? 'SettleHouseRound' : 'ClaimHouseTimeout';
    await runTx(t('Close house round #{id}', { id: house.round.id }), () =>
      callRealm({ from: address, func: fn, args: [house.round.id] }),
    );
    await refresh();
  }

  const blocksLeft = (deadline) => (deadline == null ? null : deadline - height);

  return (
    // Any pointer gesture unlocks the AudioContext here, inside the
    // handler, so dice clacks during animation frames can actually
    // sound (browsers keep contexts created outside gestures silent).
    <div
      className="app"
      onPointerDownCapture={() => {
        unlockAudio();
        if (musicVol > 0 && !isMusicPlaying()) startMusic();
      }}
    >
      <header className="topbar">
        <div className="brand">
          <img className="brand-logo" src={`${import.meta.env.BASE_URL}logo-88.webp`} decoding="async" alt="" width="44" height="44" />
          <div>
            <div className="brand-name">Tavern Dice Duel</div>
            <div className="brand-sub">{t('Provably fair dice · real escrow')}</div>
          </div>
        </div>
        <nav className="tabs">
          <button className={tab === 'pvp' ? 'tab active' : 'tab'} onClick={() => setTab('pvp')}>{t('PvP Arena')}</button>
          <button className={tab === 'house' ? 'tab tab-house active' : 'tab tab-house'} onClick={() => setTab('house')}>
            {t('House Table')}{!houseEnabled && <span className="soon-tag">{t('Soon')}</span>}
          </button>
          <button className={tab === 'history' ? 'tab active' : 'tab'} onClick={() => setTab('history')}>{t('History')}</button>
          <button className={tab === 'how' ? 'tab active' : 'tab'} onClick={() => setTab('how')}>{t('How it works')}</button>
          <button
            className="tab intro-reopen"
            onClick={() => setShowIntro(true)}
            title={t("Replay the intro tour")}
            aria-label={t("Replay the intro tour")}
          >
            ?
          </button>
          <span className="tab music-volume" title={t('Music')}>
            <MusicIcon on={musicVol > 0} />
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={Math.round(musicVol * 100)}
              aria-label={t('Music')}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                setMusicVol(v);
                setMusicVolume(v);
                if (v > 0) startMusic();
                else stopMusic();
              }}
            />
          </span>
          <button
            className="tab lang-toggle"
            onClick={() => {
              const next = lang === 'id' ? 'en' : 'id';
              setLang(next);
              saveLang(next);
            }}
            title={t('Switch language')}
            aria-label={t('Switch language')}
          >
            {lang === 'id' ? 'ID' : 'EN'}
          </button>
        </nav>
        <div className="wallet" ref={walletRef}>
          <div className="menu-wrap">
            <button
              className={network === 'testnet' ? 'net-badge net-menu-btn testnet' : 'net-badge net-menu-btn'}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'network'}
              aria-label={t('Network')}
              disabled={busy}
              onClick={() => setOpenMenu(openMenu === 'network' ? null : 'network')}
            >
              <span className={network === 'testnet' ? 'net-dot testnet' : 'net-dot'} />
              {net.label} · #{height || '…'}
              <ChevronIcon />
            </button>
            {openMenu === 'network' && (
              <div className="dropdown" role="menu" aria-label={t('Network')}>
                {['mainnet', 'testnet'].map((id) => (
                  <button
                    key={id}
                    role="menuitemradio"
                    aria-checked={network === id}
                    className={network === id ? 'dropdown-item active' : 'dropdown-item'}
                    disabled={busy}
                    onClick={() => switchNetwork(id)}
                  >
                    <span className={id === 'testnet' ? 'net-dot testnet' : 'net-dot'} />
                    <span className="dropdown-item-text">
                      <strong>{t(NETWORKS[id].short)}</strong>
                      <small>{id === 'testnet' ? t('Free faucet GNOT') : t('Real GNOT')}</small>
                    </span>
                    {network === id && <CheckIcon />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {isMobile && <span className="ro-badge">Mobile · Read-only</span>}
          {network === 'testnet' ? (
            <a
              className="btn ghost faucet-btn"
              href={net.faucet}
              target="_blank"
              rel="noopener noreferrer"
              title={t('Free testnet GNOT from the Onyx faucet.')}
            >{t('Faucet')}</a>
          ) : (
            <button
              className="btn ghost faucet-btn"
              onClick={() => setShowGetGnot(true)}
              title={t("How to buy GNOT on an exchange and withdraw it to your Adena wallet.")}
            >{t('Get GNOT')}</button>
          )}
          {address ? (
            <div className="menu-wrap">
              <button
                className="wallet-info wallet-menu-btn"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'wallet'}
                aria-label={t('Wallet')}
                onClick={() => setOpenMenu(openMenu === 'wallet' ? null : 'wallet')}
              >
                <span className="wallet-btn-line">
                  <span className="addr">{shortAddr(address)}</span>
                  <ChevronIcon />
                </span>
                <span className="bal">{balance == null ? '…' : `${ugnotToGnot(balance)} ${network === 'testnet' ? 'test GNOT' : 'GNOT'}`}</span>
              </button>
              {openMenu === 'wallet' && (
                <div className="dropdown wallet-dropdown" role="menu" aria-label={t('Wallet')}>
                  <div className="wallet-addr-row">
                    <code className="wallet-addr-full">{address}</code>
                    <button
                      className="copy-btn"
                      onClick={copyAddress}
                      title={t('Copy address')}
                      aria-label={t('Copy address')}
                    >
                      <CopyIcon />
                    </button>
                  </div>
                  <div className="wallet-bal-row">
                    <span>{t('Balance')}</span>
                    <strong>{balance == null ? '…' : `${ugnotToGnot(balance)} ${network === 'testnet' ? 'test GNOT' : 'GNOT'}`}</strong>
                  </div>
                  <button className="dropdown-item disconnect-item" role="menuitem" onClick={onDisconnect}>
                    {t('Disconnect')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="btn ghost btn-connect" onClick={onConnect} disabled={busy || isMobile}>
              {isMobile ? t('Desktop required') : adenaAvailable() ? t('Connect Adena') : t('Install Adena')}
            </button>
          )}
        </div>
      </header>

      <div className="hero-banner">
        <img
          src={`${import.meta.env.BASE_URL}banner.webp`}
          alt="Tavern Dice Duel — Roll · Challenge · Win on Gno.land"
          width="1600"
          height="686"
          fetchPriority="high"
          decoding="async"
        />
      </div>

      {network === 'testnet' && (
        <div className="testnet-banner" role="note">
          <strong>{t('Testnet mode (Onyx).')}</strong>{' '}
          {t('Duels and the House Table here use free faucet GNOT with no real value — perfect for trying the game. Switch to Mainnet in the header to play with real GNOT.')}{' '}
          <a href={net.faucet} target="_blank" rel="noopener noreferrer">{t('Get free test GNOT')}</a>
        </div>
      )}

      {!address && <DemoDice />}

      {isMobile && (
        <div className="mobile-banner" role="note">
          <strong>{t('Desktop required for gameplay.')}</strong>{' '}
          {t('Tavern Dice Duel can be explored on mobile, but connecting an Adena wallet and playing require a desktop browser with the Adena extension.')}
        </div>
      )}

      {rpcStatus !== 'ok' && (
        <div className={`rpc-ticker ${rpcStatus}`} role="status" tabIndex="0">
          <div className="rpc-ticker-track">
            {[0, 1].map((i) => (
              <span className="rpc-ticker-text" key={i} aria-hidden={i === 1 || undefined}>
                <strong>
                  {rpcStatus === 'error'
                    ? t(network === 'testnet' ? 'Testnet RPC is not responding right now.' : 'Mainnet RPC is not responding right now.')
                    : t(network === 'testnet' ? 'Testnet RPC is slow right now.' : 'Mainnet RPC is slow right now.')}
                </strong>{' '}
                {t('The RPC can be slow or stuck sometimes — if loading hangs, refresh in a bit. Duels settle on-chain, so your stakes stay safe either way.')}
                {'  ·  '}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading && <div className="loading">{t('Reading the chain…')}</div>}

      {tab === 'pvp' && (
        <main>
          <section className="panel panel-action hero">
            <h1>{t('PvP Dice Duel')}</h1>
            <p>
              {t('Both duelists escrow GNOT and commit a secret hash. After both reveal, the dice derive from both secrets — higher two-dice sum takes the pot minus a 1% tavern fee. Ties refund. Never reveal, and your opponent claims the pot.')}
            </p>
            <div className="create-row">
              <label>{t('Stake (GNOT)')}<input id="pvp-stake-input" value={stakeInput} onChange={(e) => setStakeInput(e.target.value)} inputMode="decimal" />
              </label>
              <button className="btn gold" onClick={() => createDuel()} disabled={busy || !!backup || !address || isMobile}>{t('Open a duel')}</button>
            </div>
          </section>

          <DailyQuestPanel quests={quests} />

          <section className="panel panel-list">
            <h2>{t('Open duels')}</h2>
            {openDuels.length === 0 && <p className="muted">{t('None right now — open one above.')}</p>}
            <div className="cards">
              {openDuels.map((d) => {
                const expired = d.acceptDeadline != null && height > d.acceptDeadline;
                const mine = address && d.challenger === address;
                return (
                <article className="card" key={d.id}>
                  <div className="card-head">
                    <span className="duel-id">{t('Duel #{id}', { id: d.id })}</span>
                    <span className="stake">{ugnotToGnot(d.stake)} GNOT</span>
                  </div>
                  <div className="row"><span>{t('Challenger')}</span><code>{shortAddr(d.challenger)}</code></div>
                  <div className="row"><span>{t('Status')}</span><span>{expired ? t('Expired — refundable') : t(STATUS_LABEL[d.status])}</span></div>
                  {mine && (
                    <SearchingState acceptDeadline={d.acceptDeadline} height={height} heightAt={heightAt} />
                  )}
                  {expired ? (
                    <button
                      className={mine ? 'btn gold' : 'btn ghost'}
                      disabled={busy || !address || isMobile}
                      onClick={() => runTx(t('Refund duel #{id}', { id: d.id }), () =>
                        callRealm({ from: address, func: 'RefundExpiredDuel', args: [d.id] }))}
                    >
                      {mine ? t('Claim my refund') : t('Refund challenger')}
                    </button>
                  ) : mine ? (
                    <button
                      className="btn ghost"
                      disabled={busy || isMobile}
                      onClick={() => runTx(t('Cancel duel #{id}', { id: d.id }), () =>
                        callRealm({ from: address, func: 'CancelOpenDuel', args: [d.id] }))}
                    >
                      {t('Cancel & refund')}
                    </button>
                  ) : (
                    <button className="btn ghost btn-join" disabled={busy || !!backup || !address || isMobile} onClick={() => joinDuel(d)}>
                      {t('Join for {amount} GNOT', { amount: ugnotToGnot(d.stake) })}
                    </button>
                  )}
                </article>
                );
              })}
            </div>
          </section>

          {address && (
            <section className="panel panel-list">
              <h2>{t('My duels')}</h2>
              {myDuels.length === 0 && <p className="muted">{t('You have no duels yet.')}</p>}
              <div className="cards">
                {myDuels.slice(0, 3).map((d) => {
                  const iAmC = d.challenger === address;
                  const myRevealed = iAmC ? d.revealedC : d.revealedO;
                  const revealPending = !!pendingReveals[d.id] && !myRevealed;
                  const left = blocksLeft(d.deadline);
                  return (
                    <article className="card" key={d.id}>
                      <div className="card-head">
                        <span className="duel-id">{t('Duel #{id}', { id: d.id })}</span>
                        <span className="stake">{ugnotToGnot(d.stake)} GNOT</span>
                      </div>
                      <div className="row"><span>{t('Opponent')}</span><code>{shortAddr(iAmC ? d.opponent : d.challenger)}</code></div>
                      <div className="row"><span>{t('Status')}</span><span>{t(STATUS_LABEL[d.status])}</span></div>
                      {d.status === 0 && iAmC && (
                        <SearchingState acceptDeadline={d.acceptDeadline} height={height} heightAt={heightAt} />
                      )}
                      {d.status === 0 && iAmC && d.acceptDeadline != null && height > d.acceptDeadline && (
                        <button
                          className="btn gold"
                          disabled={busy || isMobile}
                          onClick={() => runTx(t('Refund duel #{id}', { id: d.id }), () =>
                            callRealm({ from: address, func: 'RefundExpiredDuel', args: [d.id] }))}
                        >{t('Claim my refund')}</button>
                      )}
                      {d.status === 1 && (
                        <div className="row">
                          <span>{t('Reveal deadline')}</span>
                          <span>{left > 0 ? t('{n} blocks left', { n: left }) : t('passed — timeout claimable')}</span>
                        </div>
                      )}
                      {d.status === 1 && myRevealed && (
                        <>
                          <WaitingRattle />
                          <WaitingState
                            label={t("Waiting for opponent to reveal…")}
                            deadline={d.deadline}
                            height={height}
                            heightAt={heightAt}
                            expiredLabel={t("Reveal window closed — timeout claimable")}
                          />
                        </>
                      )}
                      {d.status === 1 && revealPending && (
                        <>
                          <WaitingRattle />
                          <WaitingState
                            label={t("Reveal sent — waiting for on-chain confirmation…")}
                            deadline={d.deadline}
                            height={height}
                            heightAt={heightAt}
                            expiredLabel={t("Reveal window closed — timeout claimable")}
                          />
                        </>
                      )}
                      {d.status === 1 && !myRevealed && !revealPending && left > 0 && (
                        <WaitingState
                          label={t("Matched — reveal before the deadline")}
                          deadline={d.deadline}
                          height={height}
                          heightAt={heightAt}
                          expiredLabel={t("Reveal window closed — timeout claimable")}
                        />
                      )}
                      {d.status === 2 && (
                        <div className="row">
                          <span>{t('Result')}</span>
                          <span>{duelOutcome(duelResults[d.id], d, address).label}</span>
                        </div>
                      )}
                      {d.status === 2 && duelResults[d.id]?.diceC && (
                        <div className="duel-dice-line">
                          <span>{iAmC ? t('You') : t('Opponent')}</span>
                          <DiceFaces dice={duelResults[d.id].diceC} sum={duelResults[d.id].sumC} tone={iAmC ? undefined : 'violet'} />
                          <span className="celebration-vs">{t('vs')}</span>
                          <span>{iAmC ? t('Opponent') : t('You')}</span>
                          <DiceFaces dice={duelResults[d.id].diceO} sum={duelResults[d.id].sumO} tone={iAmC ? 'violet' : undefined} />
                        </div>
                      )}
                      {d.status === 2 && verified[`duel:${d.id}`] && (
                        <p className="verified-badge"><CheckIcon />{t('Verified locally')}</p>
                      )}
                      {rolling[`duel:${d.id}`] ? (
                        <DicePair state="rolling" />
                      ) : d.status === 2 ? (
                        <DicePair
                          state={duelOutcome(duelResults[d.id], d, address).kind}
                          dice={iAmC ? duelResults[d.id]?.diceC : duelResults[d.id]?.diceO}
                          sum={iAmC ? duelResults[d.id]?.sumC : duelResults[d.id]?.sumO}
                          label={duelOutcome(duelResults[d.id], d, address).label}
                        />
                      ) : null}
                      {d.status === 1 && !myRevealed && !revealPending && left > 0 && (
                        <>
                          <button className="btn gold" disabled={busy || isMobile} onClick={() => revealDuel(d)}>{t('Reveal my secret')}</button>
                          <button className="btn ghost small" onClick={() => restoreSecret('duel', d.id)}>{t('Restore secret')}</button>
                        </>
                      )}
                      {d.status === 1 && left <= 0 && (
                        <button
                          className="btn gold"
                          disabled={busy || isMobile}
                          onClick={() => runTx(t('Claim timeout #{id}', { id: d.id }), () =>
                            callRealm({ from: address, func: 'ClaimTimeout', args: [d.id] }))}
                        >{t('Claim timeout')}</button>
                      )}
                    </article>
                  );
                })}
              </div>
              {myDuels.length > 3 && (
                <p className="my-duels-more">
                  <button className="footer-link-btn" onClick={() => setTab('history')}>
                    {t('Showing latest 3 — see all in History')}
                  </button>
                </p>
              )}
            </section>
          )}
        </main>
      )}

      {tab === 'house' && (
        <main>
          <section className="panel panel-action hero panel-house">
            <h1>{t('House Table')} {!houseEnabled && <span className="soon-badge">{t('Coming Soon')}</span>}</h1>
            {houseEnabled ? (
              <p>
                {t('Play solo against the tavern bankroll. The house commits its secret before betting opens; your roll derives from both secrets. If the house never reveals, revealed bets win automatically at full payout. House edge ≈ 4.2%, shown in the open. You are on the Onyx testnet table, playing with free faucet GNOT.')}
              </p>
            ) : (
              <p>
                {t('The House Table opens on mainnet once the keeper is ready to guard the table around the clock. It is live on the Onyx testnet right now — switch to Testnet in the header to play it with free faucet GNOT. PvP duels and the demo dice are open as usual.')}
              </p>
            )}
            <div className="stats">
              <div><span>{t('Bankroll')}</span><strong>{house ? `${ugnotToGnot(house.bankroll)} GNOT` : '…'}</strong></div>
              <div><span>{t('Reserved')}</span><strong>{house ? `${ugnotToGnot(house.reserved)} GNOT` : '…'}</strong></div>
              <div>
                <span>{t('Round')}</span>
                <strong>{house?.round ? `#${house.round.id} · ${house.round.state}` : t('none active')}</strong>
              </div>
              {house?.round && (
                <div>
                  <span>{t('Betting closes')}</span>
                  <strong>{t('{n} blocks', { n: Math.max(0, house.round.betDeadline - height) })}</strong>
                </div>
              )}
            </div>
          </section>

          {houseEnabled && (
          <section className="panel panel-action panel-house-action">
            <h2>{t('Place a bet')}</h2>
            <div className="bet-types">
              {BET_LABEL.map((label, i) => (
                <button key={label} className={betType === i ? 'bet-type active' : 'bet-type'} onClick={() => setBetType(i)}>
                  {t(label)}<small>{t('pays {mult}', { mult: BET_MULT[i] })}</small>
                </button>
              ))}
            </div>
            <div className="create-row">
              <label>{t('Stake (GNOT)')}<input value={betStake} onChange={(e) => setBetStake(e.target.value)} inputMode="decimal" />
              </label>
              <span className="payout">
                {betPayout != null ? t('Win returns {amount} GNOT', { amount: ugnotToGnot(betPayout) }) : ''}
              </span>
              <button className="btn gold" onClick={placeBet} disabled={busy || !address || housePhase !== 'betting' || isMobile}>{t('Place bet')}</button>
            </div>
            {!house?.round && <p className="muted">{t('No house round is open right now — the keeper opens the next one soon. PvP duels are open as usual.')}</p>}
            {housePhase === 'revealing' && <p className="muted">{t('Betting is closed for round #{id} — reveal phase. The next round opens after this one settles.', { id: houseRound.id })}</p>}
            {housePhase === 'house-revealed' && <p className="muted">{t('House already revealed for round #{id} — waiting for players to reveal.', { id: houseRound.id })}</p>}
            {housePhase === 'expired' && <p className="muted">{t('Round #{id} reveal window closed — settlement pending.', { id: houseRound.id })}</p>}
          </section>
          )}


          {houseEnabled && isKeeper && (
          <section className="panel panel-action panel-keeper">
            <h2>{t('Keeper panel (owner wallet)')}</h2>
            <p className="muted">{t('Only your owner wallet sees this. Open a round to take bets, reveal after betting closes, then open the next one.')}</p>
            <p className="muted" role="status">
              {housePhase === 'none' && t('No round active — you can open the next round.')}
              {housePhase === 'betting' && t('Round #{id} is in betting — open/reveal stay locked until betting closes ({n} blocks).', { id: houseRound.id, n: Math.max(0, houseRound.betDeadline - height) })}
              {housePhase === 'revealing' && t('Round #{id} betting closed — reveal the house now.', { id: houseRound.id })}
              {housePhase === 'house-revealed' && t('House already revealed for round #{id} — waiting for players to reveal.', { id: houseRound.id })}
              {housePhase === 'expired' && t('Round #{id} reveal window closed — close the stuck round to settle it.', { id: houseRound.id })}
            </p>
            <div className="create-row">
              <button className="btn gold" onClick={keeperOpenRound} disabled={busy || housePhase !== 'none'}>{t('Open house round')}</button>
              <button className="btn" onClick={keeperReveal} disabled={busy || housePhase !== 'revealing'}>{t('Reveal house')}</button>
              <button className="btn" onClick={keeperFinalize} disabled={busy || housePhase !== 'expired'}>{t('Close stuck round')}</button>
            </div>
          </section>
          )}

          {address && (
            <section className="panel panel-list">
              <h2>{t('Active bets')}</h2>
              {myBets.filter((b) => !betResults[b.id] || betResults[b.id].result === 'pending').length === 0 && (
                <p className="muted">{t('None active right now — settled bets live in Bet history below.')}</p>
              )}
              <div className="cards">
                {myBets.filter((b) => !betResults[b.id] || betResults[b.id].result === 'pending').map((b) => (
                  <article className="card" key={b.id}>
                    <div className="card-head">
                      <span className="duel-id">{t('Bet #{id}', { id: b.id })}</span>
                      <span className="stake">{ugnotToGnot(b.stake)} GNOT</span>
                    </div>
                    <div className="row"><span>{t('Round')}</span><span>#{b.roundId}</span></div>
                    <div className="row"><span>{t('Type')}</span><span>{t(BET_LABEL[b.betType])}</span></div>
                    <div className="row">
                      <span>{t('Result')}</span>
                      <span>{betOutcomeLabel(betResults[b.id])?.label || (b.roll > 0 ? t('rolled {roll} · paid {amount} GNOT', { roll: b.roll, amount: ugnotToGnot(b.payout) }) : b.payout > 0 ? t('paid {amount} GNOT', { amount: ugnotToGnot(b.payout) }) : t('pending'))}</span>
                    </div>
                    {betResults[b.id]?.dice && (
                      <div className="duel-dice-line">
                        <span>{t('Roll')}</span>
                        <DiceFaces dice={betResults[b.id].dice} sum={betResults[b.id].sum} />
                      </div>
                    )}
                    {verified[`bet:${b.id}`] && <p className="verified-badge"><CheckIcon />{t('Verified locally')}</p>}
                    {rolling[`bet:${b.id}`] ? (
                      <DicePair state="rolling" />
                    ) : betResults[b.id]?.dice ? (
                      <DicePair
                        state={betOutcomeLabel(betResults[b.id])?.kind || 'neutral'}
                        dice={betResults[b.id].dice}
                        sum={betResults[b.id].sum}
                        label={betOutcomeLabel(betResults[b.id])?.label}
                      />
                    ) : b.roll > 0 ? (
                      <DicePair
                        state={b.payout > 0 ? 'win' : 'lose'}
                        sum={b.roll}
                        label={b.payout > 0 ? t('Won {amount} GNOT', { amount: ugnotToGnot(b.payout) }) : t('No payout')}
                      />
                    ) : null}
                    {(!betResults[b.id] || betResults[b.id].result === 'pending') && b.roll === 0 && b.payout === 0 && (() => {
                      // Reveal is phase-gated: while betting is still
                      // open the bet is simply waiting, so no reveal
                      // button — just the countdown to betting close.
                      const betRound = houseRound?.id === b.roundId ? houseRound : null;
                      const phase = !betRound
                        ? 'settling'
                        : height > betRound.revealDeadline
                          ? 'expired'
                          : height > betRound.betDeadline
                            ? 'revealing'
                            : 'betting';
                      if (betResults[b.id]?.secretP) {
                        return (
                          <>
                            <WaitingRattle />
                            <WaitingState
                              label={t("Waiting for the house to reveal…")}
                              deadline={betRound ? betRound.revealDeadline : null}
                              height={height}
                              heightAt={heightAt}
                              expiredLabel={t("House reveal window closed — settlement pending")}
                            />
                          </>
                        );
                      }
                      if (phase === 'betting') {
                        return (
                          <WaitingState
                            label={t("Bet placed — waiting for betting to close…")}
                            deadline={betRound.betDeadline}
                            height={height}
                            heightAt={heightAt}
                            expiredLabel={t("Betting closed — reveal phase")}
                          />
                        );
                      }
                      if (phase !== 'revealing') {
                        return (
                          <WaitingState
                            label={t("House reveal window closed — settlement pending")}
                            deadline={null}
                            height={height}
                            heightAt={heightAt}
                          />
                        );
                      }
                      return (
                        <>
                          <WaitingState
                            label={t("Reveal before the deadline")}
                            deadline={betRound.revealDeadline}
                            height={height}
                            heightAt={heightAt}
                            expiredLabel={t("House reveal window closed — settlement pending")}
                          />
                          <button className="btn gold" disabled={busy || isMobile} onClick={() => revealBet(b)}>{t('Reveal my secret')}</button>
                          <button className="btn ghost small" onClick={() => restoreSecret('bet', b.id)}>{t('Restore secret')}</button>
                        </>
                      );
                    })()}
                  </article>
                ))}
              </div>
            </section>
          )}
          {address && (
            <section className="panel panel-list">
              <h2>{t('Bet history')}</h2>
              {myBets.length === 0 && <p className="muted">{t('Nothing settled yet — your results will live here.')}</p>}
              <div className="cards">
                {myBets.map((b) => (
                  <BetHistoryCard
                    key={b.id}
                    bet={b}
                    result={betResults[b.id]}
                    verified={!!verified[`bet:${b.id}`]}
                  />
                ))}
              </div>
            </section>
          )}
        </main>
      )}

      {tab === 'how' && (
        <main>
          <section className="panel panel-action hero">
            <h1>{t('How Tavern Dice Duel works')}</h1>
            <p>
              {t('Tavern Dice Duel is a provably fair dice game on Gno.land mainnet. Every stake is escrowed by the on-chain realm — no operator holds your funds, and every roll can be verified by anyone on gnoweb. PvP duels use real GNOT; the House Table is live on testnet only and coming soon on mainnet.')}
            </p>
          </section>

          <section className="panel panel-list">
            <h2>{t('The fairness trick: commit, then reveal')}</h2>
            <p className="muted">
              {t("Dice on a blockchain need randomness nobody can rig. We use commit–reveal: each player first publishes only a hash (commitment) of a secret generated in their browser. After both sides are locked in, they reveal the secrets, and the dice are derived from both secrets together. Neither side can change their secret after seeing the other's, and neither secret alone decides the roll.")}
            </p>
            <ol className="steps">
              <li><strong>{t('Commit.')}</strong> {t('Your secret stays in your browser; only its hash goes on-chain.')}</li>
              <li><strong>{t('Escrow.')}</strong> {t('Both stakes are locked by the realm contract.')}</li>
              <li><strong>{t('Reveal.')}</strong> {t('Secrets are published and checked against the hashes.')}</li>
              <li><strong>{t('Settle.')}</strong> {t('The contract derives the dice and pays the winner automatically.')}</li>
            </ol>
            <p className="muted">
              {t('If a player never reveals, the timeout rules decide: the player who revealed claims the pot; if neither reveals, both stakes are refunded.')}
            </p>
          </section>

          <section className="panel panel-list">
            <h2>{t('PvP Arena — player vs player')}</h2>
            <ol className="steps">
              <li>{t('Open a duel with a stake, or join an open duel from the list.')}</li>
              <li>{t('Back up your secret when prompted — losing it before revealing loses the duel on timeout.')}</li>
              <li>{t('Once matched, both players reveal before the deadline (100 blocks).')}</li>
              <li>{t('Higher two-dice sum wins the pot minus a 1% tavern fee. Ties refund both stakes.')}</li>
            </ol>
            <p className="muted">
              {t('PvP is fully operatorless: there is no house, no bot opponent, and no server that can influence the result. An open duel waits about five minutes (90 blocks) for a real opponent; if nobody accepts in time, the stake becomes refundable by anyone and returns to the challenger in full — your GNOT is never stranded waiting. Before you reveal, the app checks your secret against the commitment stored on-chain, so a wrong secret is caught before it can cost you the duel.')}
            </p>
          </section>

          <section className="panel panel-list">
            <h2>{t('House Table — play against the bankroll')}</h2>
            <ol className="steps">
              <li>{t('The house commits its secret first, before betting opens.')}</li>
              <li>{t('Bet on')} <strong>{t('Low (2–6)')}</strong> {t('or')} <strong>{t('High (8–12)')}</strong> 2.3×, {t('or')} <strong>{t('Seven')}</strong> 5.7×.</li>
              <li>{t('When betting closes, reveal your secret; the house reveals theirs.')}</li>
              <li>{t('Your roll derives from both secrets and the round pays out from the bankroll.')}</li>
            </ol>
            <p className="muted">
              {t('The house edge is about 4.2%, shown in the open. The keeper who runs the house cannot cheat: the house secret is bound by its commitment before you bet, and if the house ever fails to reveal, every revealed bet wins automatically at full payout. Unrevealed bets are refunded.')}
            </p>
          </section>

          <section className="panel panel-list">
            <h2>{t('Good to know')}</h2>
            <ul className="steps">
              <li>{t('Desktop + the Adena wallet extension are required to play; mobile is read-only.')}</li>
              <li>{t('Your secret is generated locally and stored only in your browser — back it up.')}</li>
              <li>{t('Every duel, bet, and payout is public on-chain and verifiable on gnoweb.')}</li>
              <li>{t('After a duel settles, the app shows both dice pairs and recomputes them locally from the two revealed secrets — look for the “Verified locally” badge.')}</li>
              <li>{t('PvP duels run on mainnet with real GNOT — only stake what you can afford to lose. The House Table is coming soon on mainnet.')}</li>
            </ul>
          </section>
        </main>
      )}

      {tab === 'history' && (
        <main>
          <section className="panel panel-list">
            <h2>{t('Recent settled duels')}</h2>
            {history.length === 0 && <p className="muted">{t('No settled duels yet.')}</p>}
            <div className="cards">
              {history.map((d) => (
                <article className="card" key={d.id}>
                  <div className="card-head">
                    <span className="duel-id">{t('Duel #{id}', { id: d.id })}</span>
                    <span className="stake">{ugnotToGnot(d.stake)} GNOT</span>
                  </div>
                  <div className="row"><span>{t('Challenger')}</span><code>{shortAddr(d.challenger)}</code></div>
                  <div className="row"><span>{t('Opponent')}</span><code>{shortAddr(d.opponent)}</code></div>
                  <div className="row"><span>{t('Pot')}</span><span>{ugnotToGnot(d.stake * 2)} GNOT</span></div>
                  {duelResults[d.id] && (
                    <div className="row">
                      <span>{t('Result')}</span>
                      <span>{duelResults[d.id].result}</span>
                    </div>
                  )}
                  {duelResults[d.id]?.diceC && (
                    <div className="duel-dice-line">
                      <DiceFaces dice={duelResults[d.id].diceC} sum={duelResults[d.id].sumC} />
                      <span className="celebration-vs">{t('vs')}</span>
                      <DiceFaces dice={duelResults[d.id].diceO} sum={duelResults[d.id].sumO} tone="violet" />
                    </div>
                  )}
                  {verified[`duel:${d.id}`] && <p className="verified-badge"><CheckIcon />{t('Verified locally')}</p>}
                </article>
              ))}
            </div>
          </section>
          {address && (
            <section className="panel panel-list">
              <h2>{t('My house bets')}</h2>
              {myBets.length === 0 && <p className="muted">{t('No house bets yet.')}</p>}
              <div className="cards">
                {myBets.map((b) => (
                  <BetHistoryCard
                    key={b.id}
                    bet={b}
                    result={betResults[b.id]}
                    verified={!!verified[`bet:${b.id}`]}
                  />
                ))}
              </div>
            </section>
          )}
        </main>
      )}

      <footer className="footer">
        <div>
          {t('Realm')}{' '}
          <a
            href={net.gnoweb}
            target="_blank"
            rel="noopener noreferrer"
          >
            gno.land/r/g1x65…y3vk/taverndice3
          </a>{' '}
          {network === 'testnet'
            ? t('· Onyx testnet realm · free faucet GNOT, no real value.')
            : t('· PvP live on mainnet with real GNOT · House Table coming soon on mainnet.')}
        </div>
        <div className="footer-rpc-note">
          {t(network === 'testnet'
            ? 'Note: the testnet RPC can be slow or stuck sometimes — if loading hangs, refresh in a bit. Duels settle on-chain.'
            : 'Note: the mainnet RPC can be slow or stuck sometimes — if loading hangs, refresh in a bit. Duels settle on-chain.')}
        </div>
        <div className="footer-links">
          <a href="https://github.com/Beny25/tavern-dice-duel" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <span aria-hidden="true">·</span>
          <a href="https://x.com/alidepok1" target="_blank" rel="noopener noreferrer">
            X (Twitter)
          </a>
          <span aria-hidden="true">·</span>
          {network === 'testnet' ? (
            <a href={net.faucet} target="_blank" rel="noopener noreferrer">{t('Faucet')}</a>
          ) : (
            <button className="footer-link-btn" onClick={() => setShowGetGnot(true)}>{t('Get GNOT')}</button>
          )}
        </div>
      </footer>

      {preview && (
        <ResultCelebration
          duel={{ id: 0, stake: 100000, challenger: 'preview-me', opponent: 'preview-opp', winner: preview === 'result-win' ? 'preview-me' : preview === 'result-lose' ? 'preview-opp' : '' }}
          result={{
            result: preview === 'result-tie' ? 'tie' : 'settled',
            diceC: preview === 'result-lose' ? [2, 3] : [5, 4],
            sumC: preview === 'result-lose' ? 5 : 9,
            diceO: preview === 'result-win' ? [1, 6] : preview === 'result-tie' ? [4, 5] : [5, 4],
            sumO: preview === 'result-win' ? 7 : 9,
            winner: preview === 'result-win' ? 'preview-me' : preview === 'result-lose' ? 'preview-opp' : '',
          }}
          verified={false}
          address="preview-me"
          onClose={() => setPreview(null)}
          onRematch={() => {
            setPreview(null);
            toast('ok', t('Preview only — connect your wallet and finish a real duel to rematch.'));
          }}
          onNewGame={() => {
            setPreview(null);
            setTab('pvp');
            setStakeInput('0.1');
          }}
        />
      )}

      {celebration && (
        <ResultCelebration
          duel={celebration}
          result={duelResults[celebration.id]}
          verified={!!verified[`duel:${celebration.id}`]}
          address={address}
          onClose={closeCelebration}
          onRematch={() => rematchDuel(celebration)}
          onNewGame={newGame}
        />
      )}

      {showIntro && (
        <IntroCarousel
          onClose={() => {
            localStorage.setItem(INTRO_KEY, '1');
            setShowIntro(false);
          }}
        />
      )}


      {showGetGnot && (
        <div className="modal-backdrop" onClick={() => setShowGetGnot(false)}>
          <div className="modal" role="dialog" aria-label="Get GNOT" onClick={(e) => e.stopPropagation()}>
            <h3>{t('Get GNOT')}</h3>
            <p>
              {t('PvP duels run on Gno.land mainnet with real GNOT. There is no mainnet faucet — buy GNOT on an exchange, then withdraw it to your Adena wallet.')}
            </p>
            <ol className="steps">
              <li>{t('Buy GNOT on an exchange that lists it, for example HTX, MEXC, or KuCoin.')}</li>
              <li>{t('Install the Adena wallet extension and copy your Gno.land (g1…) address.')}</li>
              <li>{t('Withdraw GNOT from the exchange to that address on the Gno.land network.')}</li>
              <li>{t('Double-check the address before confirming — withdrawals cannot be reversed. Withdrawing to your own wallet needs no memo or tag; a memo is only for deposits into an exchange.')}</li>
              <li>{t('Wait for the withdrawal to land, connect Adena here, and open a duel.')}</li>
            </ol>
            <div className="modal-actions">
              <button className="btn gold" onClick={() => setShowGetGnot(false)}>{t('Got it')}</button>
            </div>
          </div>
        </div>
      )}

      {backup && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>{t('Back up your secret')}</h3>
            <p>
              {t('Your {kind} secret is generated in this browser and stored only here. If you lose it before revealing, you lose the {kind2} on timeout — nobody can recover it for you.', { kind: backup.kind, kind2: backup.kind === 'duel' ? 'duel' : 'bet' })}
            </p>
            <code className="secret-box">{backup.secret}</code>
            <div className="modal-actions">
              <button
                className="btn ghost"
                onClick={() => {
                  navigator.clipboard?.writeText(backup.secret);
                  toast('ok', t('Secret copied.'));
                }}
              >{t('Copy secret')}</button>
              <button
                className="btn ghost"
                onClick={() => {
                  const blob = new Blob([backup.secret], { type: 'text/plain' });
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(blob);
                  a.download = `tavern-dice-secret-${backup.kind}.txt`;
                  a.click();
                }}
              >{t('Download')}</button>
              <button
                className="btn gold"
                disabled={busy}
                onClick={async () => {
                  const { proceed, secret } = backup;
                  // Mark busy BEFORE proceed saves the pending secret, so
                  // no second Open/Join can start (and overwrite that
                  // pending secret) while this tx is unresolved.
                  setBusy(true);
                  setBackup(null);
                  try {
                    await proceed(secret);
                  } finally {
                    setBusy(false);
                  }
                }}
              >{t('Saved — continue')}</button>
              <button className="btn ghost" onClick={() => setBackup(null)}>{t('Cancel')}</button>
            </div>
          </div>
        </div>
      )}

      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>
        ))}
      </div>
    </div>
  );
}
