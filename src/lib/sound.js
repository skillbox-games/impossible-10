// Tiny WebAudio bleeps — no audio files needed.
// kind: star/pass/fail/bomb/win/tick/pop/coin/click/heart/shield.
// `step` transposes pass/star upward with the streak, so a hot run
// literally sounds hotter (capped, never shrill).
let ctx = null;
const NOTES = {
  star: [880, 1320], pass: [660, 880, 1100], fail: [220, 160],
  bomb: [140, 90], win: [660, 880, 1100, 1320], tick: [1500],
  pop: [520, 780], coin: [990, 1320, 1760], click: [620],
  heart: [523, 784], shield: [440, 660, 880],
};
const GAIN = { tick: 0.05, click: 0.07, star: 0.09 };
export function playTone(kind, enabled = true, step = 0) {
  if (typeof window === "undefined" || !enabled) return;
  // Gentle haptics on mobile for the big moments.
  try {
    if (kind === "fail" || kind === "bomb") navigator.vibrate?.(90);
    else if (kind === "win") navigator.vibrate?.([40, 60, 40, 60, 90]);
    else if (kind === "coin" || kind === "heart") navigator.vibrate?.([25, 40, 25]);
    else if (kind === "pass" || kind === "shield") navigator.vibrate?.(25);
  } catch { /* optional */ }
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const lift = Math.pow(2, Math.min(6, Math.max(0, step)) / 12);
    const notes = (NOTES[kind] || [660]).map((f) => f * lift);
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = kind === "bomb" || kind === "fail" ? "sawtooth"
        : kind === "coin" || kind === "heart" ? "triangle" : "sine";
      o.frequency.value = freq;
      const t = ctx.currentTime + i * 0.09;
      g.gain.setValueAtTime(GAIN[kind] ?? 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch { /* sound is optional */ }
}

// v50 Saturday Party music: calm original WebAudio loop — soft sine
// chord pads + gentle plucks, low volume, slow tempo. Replaced the
// annoying square-wave tune at the owner's request. Muted by the
// sound setting (SaturdayEvent stops it when sound_on is false).
let eventTimer = null;
let eventStep = 0;
// Am7 - Fmaj7 - Cmaj7 - G6, one chord every 2 seconds.
const EVENT_CHORDS = [
  [220, 261.63, 329.63, 392],
  [174.61, 220, 261.63, 329.63],
  [261.63, 329.63, 392, 493.88],
  [196, 246.94, 293.66, 329.63],
];
const EVENT_PLUCK = [440, 0, 523.25, 0, 659.25, 0, 523.25, 0,
  349.23, 0, 440, 0, 523.25, 0, 440, 0,
  523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0,
  493.88, 0, 587.33, 0, 493.88, 0, 392, 0];
function eventNote(freq, type, gain, dur) {
  if (!freq || !ctx) return;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
}
export function startEventMusic(enabled = true) {
  if (typeof window === "undefined" || !enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch { return; }
  if (eventTimer) return;
  const tick = () => {
    const i = eventStep % EVENT_PLUCK.length;
    if (i % 8 === 0) {
      const chord = EVENT_CHORDS[(i / 8) % EVENT_CHORDS.length];
      chord.forEach((f) => eventNote(f, "sine", 0.012, 2.1));
    }
    eventNote(EVENT_PLUCK[i], "triangle", 0.018, 0.55);
    eventStep++;
  };
  tick();
  eventTimer = window.setInterval(tick, 250);
}
export function stopEventMusic() {
  if (eventTimer) { window.clearInterval(eventTimer); eventTimer = null; }
  eventStep = 0;
}
