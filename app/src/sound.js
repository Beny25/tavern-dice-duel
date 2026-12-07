// ---- Tavern sounds (cosmetic only; never produces game numbers) ----
// All sounds are synthesized with the Web Audio API — no audio files.
// Dice rattle = short band-passed noise bursts (dice clacking on wood).
// It plays ONLY while waiting for a result (opponent/house reveal
// pending) and stops the moment the result lands — never in the result
// card itself. Win/lose jingles = tiny oscillator phrases, once, when
// the result lands. Everything is best-effort: any failure (no
// AudioContext, autoplay policy) fails silently.

const SOUND_KEY = 'tdd-sound';

let ctx = null;

function audioCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function isSoundEnabled() {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on) {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // storage unavailable — sound stays as-is
  }
}

// One dice clack: a burst of filtered noise with a fast decay.
function clack(ac, when, vol) {
  const dur = 0.07;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800 + Math.random() * 2200;
  filter.Q.value = 1.2;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(when);
  src.stop(when + dur);
}

// One rattle burst: clacks that slow down as the dice settle.
function rattle(ac, seconds, vol) {
  const t0 = ac.currentTime + 0.02;
  let t = t0;
  let gap = 0.09;
  while (t < t0 + seconds) {
    clack(ac, t, vol);
    if (Math.random() < 0.5) clack(ac, t + 0.02, vol * 0.5);
    t += gap;
    gap = Math.min(gap * 1.18, 0.28);
  }
  // Final settle clack.
  clack(ac, t0 + seconds, vol * 1.2);
}

// ---- Waiting rattle: soft dice clacks while a result is pending ----
// One short, quiet burst every few seconds while a duel/bet waits for
// the other side to reveal. Refcounted: several waiting cards share one
// timer, and the last one leaving stops it — so the sound ends the
// moment the result lands, wherever the wait was.
const WAITING_GAP_MS = 4500;
const WAITING_BURST_S = 0.7;
let waitingTimer = null;
let waitingRefs = 0;

function waitingTick() {
  if (!isSoundEnabled()) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    rattle(ac, WAITING_BURST_S, 0.3);
  } catch {
    // sound is cosmetic; never break the game
  }
}

export function startWaitingRattle() {
  if (!isSoundEnabled()) return;
  waitingRefs += 1;
  if (waitingTimer !== null) return;
  waitingTick();
  waitingTimer = setInterval(waitingTick, WAITING_GAP_MS);
}

export function stopWaitingRattle() {
  waitingRefs = Math.max(0, waitingRefs - 1);
  if (waitingRefs > 0 || waitingTimer === null) return;
  clearInterval(waitingTimer);
  waitingTimer = null;
}

function tone(ac, when, freq, dur, vol, type = 'triangle') {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(vol, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(when);
  osc.stop(when + dur + 0.05);
  return osc;
}

// ---- Intro jingle: a short tavern pluck, once, while the intro shows ----
// Synthesized, no audio file — zero download weight. A warm rising
// C-major arpeggio (~2.5s), played once when the intro carousel opens.
// Each note is scheduled by timer and skipped unless the AudioContext is
// actually running, so a blocked context never bursts all notes at once
// on the first click — it just stays silent until a gesture unlocks it.
let introTimers = [];
let introNodes = [];

export function playIntroJingle() {
  if (!isSoundEnabled()) return false;
  stopIntroJingle();
  try {
    const ac = audioCtx();
    if (!ac) return false;
    // True only if audio can sound right now; a suspended context gets
    // the resume attempt plus per-note guards, but reports false so the
    // caller retries on the visitor's first gesture instead.
    const running = ac.state === 'running';
    if (ac.state === 'suspended') void ac.resume();
    // C4–E4–G4–C5–E5, then back down: tavern door opening.
    const NOTES = [
      [0, 261.63],
      [0.24, 329.63],
      [0.48, 392.0],
      [0.72, 523.25],
      [0.96, 659.25],
      [1.25, 523.25],
      [1.55, 392.0],
    ];
    NOTES.forEach(([dt, f]) => {
      introTimers.push(
        setTimeout(() => {
          try {
            const ctxNow = audioCtx();
            if (!ctxNow || ctxNow.state !== 'running') return;
            introNodes.push(tone(ctxNow, ctxNow.currentTime + 0.02, f, 0.9, 0.16));
          } catch {
            // cosmetic only
          }
        }, dt * 1000),
      );
    });
    // Forget finished nodes.
    introTimers.push(setTimeout(() => {
      introNodes = [];
    }, 3000));
    return running;
  } catch {
    return false;
  }
}

export function stopIntroJingle() {
  introTimers.forEach(clearTimeout);
  introTimers = [];
  introNodes.forEach((o) => {
    try {
      o.stop();
    } catch {
      // already stopped
    }
  });
  introNodes = [];
}

export function playWin() {
  if (!isSoundEnabled()) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    const t0 = ac.currentTime + 0.02;
    // Little tavern fanfare: C5 – E5 – G5 – C6.
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(ac, t0 + i * 0.11, f, 0.35, 0.18),
    );
  } catch {
    // cosmetic only
  }
}

export function playLose() {
  if (!isSoundEnabled()) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    const t0 = ac.currentTime + 0.02;
    // Soft low thud, falling pitch.
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t0);
    osc.frequency.exponentialRampToValueAtTime(110, t0 + 0.3);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.2, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.4);
  } catch {
    // cosmetic only
  }
}
