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
  if (typeof window === "undefined") return;
  // Gentle haptics on mobile for the big moments.
  try {
    if (kind === "fail" || kind === "bomb") navigator.vibrate?.(90);
    else if (kind === "win") navigator.vibrate?.([40, 60, 40, 60, 90]);
    else if (kind === "coin" || kind === "heart") navigator.vibrate?.([25, 40, 25]);
    else if (kind === "pass" || kind === "shield") navigator.vibrate?.(25);
  } catch { /* optional */ }
  if (!enabled) return;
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
