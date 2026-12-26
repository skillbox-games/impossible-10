// Tiny WebAudio bleeps — no audio files needed.
let ctx = null;
export function playTone(kind, enabled = true) {
  if (typeof window === "undefined") return;
  // Gentle haptics on mobile for the big moments.
  try {
    if (kind === "fail" || kind === "bomb") navigator.vibrate?.(90);
    else if (kind === "win") navigator.vibrate?.([40, 60, 40, 60, 90]);
    else if (kind === "pass") navigator.vibrate?.(25);
  } catch { /* optional */ }
  if (!enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const notes = {
      star: [880, 1320], pass: [660, 880, 1100], fail: [220, 160], bomb: [140, 90], win: [660, 880, 1100, 1320], tick: [1500], pop: [520, 780],
    }[kind] || [660];
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = kind === "bomb" || kind === "fail" ? "sawtooth" : "sine";
      o.frequency.value = freq;
      const t = ctx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch { /* sound is optional */ }
}
