// ---- Tavern sounds (cosmetic only; never produces game numbers) ----
// All sounds are synthesized with the Web Audio API — no audio files.
// Recipes picked by Beny on the listen board, 8 Dec 2026:
//   dice = C "Meja" (heavy slow thocks), lose = E "Trombon sedih"
//   ("ded dod"), win = G "Koin tavern".
// The rattle plays ONLY while waiting for a result (opponent/house
// reveal pending) and stops the moment the result lands — never in the
// result card itself. Win/lose jingles = tiny oscillator phrases,
// once, when the result lands. Everything is best-effort: any failure
// (no AudioContext, autoplay policy) fails silently.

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

// Dice sound — Beny's pick "C / Meja" (listen board, 8 Dec 2026):
// heavy, slow thocks, dice rolling on a wooden table. The earlier
// A/Kayu version rang like a wasp ("tawon terbang nabrak genteng") —
// long + high + regular reads as a buzz. C is low, slow, irregular.
const DICE_CFG = { f0: 500, f1: 1200, d0: 0.03, d1: 0.05, q: 0.7, kf: 200, kv: 0.8 };
let noiseBuf = null;

function sharedNoise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.05);
  noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

// One dice thock: a filtered noise click plus a low wooden knock.
function clack(ac, when, vol, cfg = DICE_CFG) {
  const dur = cfg.d0 + Math.random() * (cfg.d1 - cfg.d0);
  const src = ac.createBufferSource();
  src.buffer = sharedNoise(ac);
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cfg.f0 + Math.random() * (cfg.f1 - cfg.f0);
  filter.Q.value = cfg.q;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(when);
  src.stop(when + dur + 0.01);
  // Woody knock underneath: short low sine, fast decay.
  const knock = ac.createOscillator();
  knock.type = 'sine';
  knock.frequency.value = cfg.kf + Math.random() * 150;
  const kgain = ac.createGain();
  kgain.gain.setValueAtTime(vol * cfg.kv, when);
  kgain.gain.exponentialRampToValueAtTime(0.001, when + 0.04);
  knock.connect(kgain).connect(ac.destination);
  knock.start(when);
  knock.stop(when + 0.06);
}

// One rattle burst: slow heavy clusters — 2-3 thocks, then a long
// pause. Never a steady pulse train: a steady train is exactly what
// the ear reads as a buzzing insect.
function rattle(ac, seconds, vol) {
  const t0 = ac.currentTime + 0.02;
  const end = t0 + seconds;
  let t = t0;
  while (t < end) {
    const cluster = 2 + Math.floor(Math.random() * 2); // 2-3 thocks
    for (let i = 0; i < cluster && t < end; i++) {
      clack(ac, t, vol * (0.5 + Math.random() * 0.7));
      t += 0.06 + Math.random() * 0.06; // 60-120 ms apart
    }
    t += 0.25 + Math.random() * 0.25; // 250-500 ms pause between clusters
  }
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

// ---- Audio unlock + bounce clacks for the throw animation ----
// Browsers only let an AudioContext start inside a user gesture, so the
// app calls unlockAudio() from pointer handlers; the animation frames
// themselves never create or resume a context (a suspended one would
// just stay silent). Clacks reuse Beny's "Meja" recipe, scaled by the
// bounce energy: harder bounces are louder and brighter, and both die
// away as the dice settle — low, slow and irregular, never a buzz.
export function unlockAudio() {
  if (!isSoundEnabled()) return;
  try {
    const ac = audioCtx();
    if (ac && ac.state === 'suspended') void ac.resume();
  } catch {
    // cosmetic only
  }
}

export function playDiceClack(energy) {
  if (!isSoundEnabled()) return;
  try {
    const ac = ctx; // never create here: unlock happens on gesture
    if (!ac || ac.state !== 'running') return;
    const e = Math.max(0, Math.min(1, energy));
    clack(ac, ac.currentTime, 0.07 + e * 0.34, {
      f0: 420 + e * 260,
      f1: 950 + e * 500,
      d0: DICE_CFG.d0,
      d1: DICE_CFG.d1,
      q: DICE_CFG.q,
      kf: 170 + e * 70,
      kv: DICE_CFG.kv,
    });
  } catch {
    // cosmetic only
  }
}

function tone(ac, when, freq, dur, vol, type = 'triangle', slideTo = null) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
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
    // Beny's pick (8 Dec 2026): "Koin tavern" — higher fanfare plus a
    // coin ping at the end: C5 - E5 - G5 - C6 - E6, then a high sine.
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone(ac, t0 + i * 0.09, f, 0.3, 0.16),
    );
    tone(ac, t0 + 0.5, 2093, 0.5, 0.1, 'sine');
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
    // Beny's pick (8 Dec 2026): "ded dod" as a sad trombone — four
    // notes sliding down: Bb3 - A3 - Ab3 - G3.
    [233.08, 220, 207.65, 196].forEach((f, i) =>
      tone(ac, t0 + i * 0.3, f, 0.32, 0.2, 'triangle', f * 0.92),
    );
  } catch {
    // cosmetic only
  }
}

// ---- Lose: Windows-error-style buzz (synthesized, no copyrighted file) ----
// A dissonant two-tone "bzzzt-ding" like a classic OS error dialog:
// a low square-wave chord (Eb3+Bb3 tritone-ish) struck twice.
export function playErrorBuzz() {
  if (!isSoundEnabled()) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    const t0 = ac.currentTime + 0.02;
    [0, 0.22].forEach((dt) => {
      tone(ac, t0 + dt, 311.13, 0.28, 0.14, 'square');
      tone(ac, t0 + dt, 466.16, 0.28, 0.1, 'square');
      tone(ac, t0 + dt, 155.56, 0.28, 0.12, 'triangle');
    });
  } catch {
    // cosmetic only
  }
}

// ---- Tie: neutral two-note chime, neither fanfare nor error ----
export function playTie() {
  if (!isSoundEnabled()) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    const t0 = ac.currentTime + 0.02;
    tone(ac, t0, 440, 0.35, 0.14, 'sine');
    tone(ac, t0 + 0.18, 440, 0.45, 0.12, 'sine');
    tone(ac, t0 + 0.18, 659.25, 0.45, 0.06, 'sine');
  } catch {
    // cosmetic only
  }
}

// ---- Tavern background music (synthesized loop, no audio file) ----
// A light 6/8 tavern jig in D dorian: plucked melody + soft bass +
// shaker, scheduled with a lookahead timer so it loops seamlessly.
// Volume-only control, default 0 = silent (autoplay policy + courtesy):
// raising the slider starts it; a remembered volume above 0 resumes on
// the first pointer gesture. Separate from the dice-sound toggle.
// Best-effort: any failure fails silently.
const MUSIC_KEY = 'tdd-music-volume';
let musicVolume = null; // 0..1, lazily read from storage

// Volume-only control (no mute button): 0 = silent. Default 0, so the
// tavern is quiet until the player raises the slider themselves.
export function getMusicVolume() {
  if (musicVolume !== null) return musicVolume;
  try {
    const v = parseFloat(window.localStorage.getItem(MUSIC_KEY));
    musicVolume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  } catch {
    musicVolume = 0;
  }
  return musicVolume;
}

export function setMusicVolume(v) {
  musicVolume = Math.max(0, Math.min(1, v));
  try {
    window.localStorage.setItem(MUSIC_KEY, String(musicVolume));
  } catch {
    // storage unavailable — volume just will not persist
  }
  if (musicGain && ctx) {
    try {
      musicGain.gain.cancelScheduledValues(ctx.currentTime);
      musicGain.gain.setTargetAtTime(0.55 * musicVolume, ctx.currentTime, 0.08);
    } catch {
      // cosmetic only
    }
  }
  return musicVolume;
}

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
// 4 bars of 6/8 (24 eighth-note steps): Dm | Bb | F | A
const MUSIC_MELODY = [
  74, 69, 65, 69, 74, 72,
  70, 74, 77, 74, 70, 69,
  72, 69, 65, 69, 72, 74,
  73, 69, 64, 69, 73, 76,
];
const MUSIC_BASS = [38, 46, 41, 45]; // D2 Bb2 F2 A2 roots, one per bar
const MUSIC_STEP_S = 0.29; // eighth note at a relaxed jig tempo

let musicTimer = null;
let musicGain = null;
let musicStep = 0;
let musicNextTime = 0;

export function isMusicPlaying() {
  return musicTimer !== null;
}

function musicPluck(ac, when, freq, vol, dur) {
  const osc = ac.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  const harm = ac.createOscillator();
  harm.type = 'sine';
  harm.frequency.value = freq * 2;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(vol, when + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  const hGain = ac.createGain();
  hGain.gain.value = 0.25;
  osc.connect(gain);
  harm.connect(hGain).connect(gain);
  gain.connect(musicGain);
  osc.start(when);
  harm.start(when);
  osc.stop(when + dur + 0.05);
  harm.stop(when + dur + 0.05);
}

function musicShaker(ac, when, vol) {
  const src = ac.createBufferSource();
  src.buffer = sharedNoise(ac);
  const filter = ac.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 6000;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
  src.connect(filter).connect(gain).connect(musicGain);
  src.start(when);
  src.stop(when + 0.07);
}

function musicSchedule() {
  const ac = ctx;
  if (!ac || !musicGain) return;
  while (musicNextTime < ac.currentTime + 0.7) {
    const step = musicStep % MUSIC_MELODY.length;
    const bar = Math.floor(step / 6);
    const inBar = step % 6;
    const when = Math.max(musicNextTime, ac.currentTime + 0.02);
    musicPluck(ac, when, midi(MUSIC_MELODY[step]), inBar === 0 ? 0.11 : 0.085, 0.5);
    if (inBar === 0) musicPluck(ac, when, midi(MUSIC_BASS[bar]), 0.14, 0.9);
    if (inBar === 3) musicPluck(ac, when, midi(MUSIC_BASS[bar] + 7), 0.1, 0.7);
    if (inBar % 3 === 0) musicShaker(ac, when, 0.035);
    else if (inBar % 3 === 2) musicShaker(ac, when, 0.018);
    musicStep += 1;
    musicNextTime += MUSIC_STEP_S;
  }
}

export function startMusic() {
  if (musicTimer !== null) return true;
  try {
    const ac = audioCtx();
    if (!ac) return false;
    if (ac.state === 'suspended') void ac.resume();
    musicGain = ac.createGain();
    musicGain.gain.setValueAtTime(0.0001, ac.currentTime);
    musicGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.55 * getMusicVolume()), ac.currentTime + 0.8);
    musicGain.connect(ac.destination);
    musicStep = 0;
    musicNextTime = ac.currentTime + 0.06;
    musicSchedule();
    musicTimer = setInterval(musicSchedule, 250);
    return true;
  } catch {
    return false;
  }
}

export function stopMusic() {
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (musicGain && ctx) {
    const gain = musicGain;
    musicGain = null;
    try {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      setTimeout(() => {
        try { gain.disconnect(); } catch { /* already gone */ }
      }, 450);
    } catch {
      // cosmetic only
    }
  }
}
