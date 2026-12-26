import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

// v13 timer core ------------------------------------------------------------
// Root cause of the old jank: every rAF tick called setState, re-rendering the
// whole level 60x/sec, while the bar also had a 100ms CSS width transition
// fighting the rAF updates. Now the deadline lives in refs (performance.now
// based, so displayed time always matches real elapsed time), expiry is
// checked in rAF + a setTimeout backup, and TimerBar paints itself by direct
// DOM writes (transform scaleX = GPU, no layout, no React re-render).
// Tap-anywhere intros + fast retries mean a stray second tap can land
// on the freshly mounted level. Lethal-tap levels ignore input for the
// first 350ms so that tap can never kill a run the player just started.
export const MOUNT_GRACE_MS = 350;
export const inMountGrace = (startRef) =>
  performance.now() - startRef.current < MOUNT_GRACE_MS;

// v37 pause core -----------------------------------------------------------
// Pausing must never buy thinking/viewing time: countdowns freeze via
// useCountdown's running flag, every non-countdown setTimeout goes through
// usePausableTimers (remaining time is banked on pause, re-armed on resume),
// and elapsed-time refs are shifted forward by the paused duration so
// speed scoring and reaction windows exclude the pause entirely. The
// GameEngine overlay is fully opaque, so memorize/timing/reaction content
// is never visible while paused either.
export function usePausableTimers(paused) {
  const state = useRef(null);
  if (state.current === null) state.current = { next: 1, jobs: new Map(), paused: false };
  const s = state.current;
  const arm = (job) => {
    job.due = performance.now() + job.remaining;
    job.id = window.setTimeout(() => { s.jobs.delete(job.key); job.fn(); }, Math.max(0, job.remaining));
  };
  useEffect(() => {
    if (paused === s.paused) return;
    s.paused = paused;
    const now = performance.now();
    for (const job of s.jobs.values()) {
      if (paused) {
        if (job.id) { window.clearTimeout(job.id); job.id = 0; job.remaining = Math.max(0, job.due - now); }
      } else if (!job.id) arm(job);
    }
  }, [paused]);
  useEffect(() => () => {
    for (const job of s.jobs.values()) if (job.id) window.clearTimeout(job.id);
    s.jobs.clear();
  }, [s]);
  return useMemo(() => ({
    later: (ms, fn) => {
      const key = s.next++;
      const job = { key, fn, remaining: ms, due: 0, id: 0 };
      s.jobs.set(key, job);
      if (!s.paused) arm(job);
      return key;
    },
    clear: (key) => {
      const job = s.jobs.get(key);
      if (job?.id) window.clearTimeout(job.id);
      s.jobs.delete(key);
    },
  }), [s]);
}

// Shift performance.now()/Date.now() start refs forward by however long
// the game was paused, so elapsed = now - start excludes paused time.
// Refs still at 0 (not started yet) are left alone.
export function useShiftOnResume(paused, ...refs) {
  const since = useRef(0);
  useEffect(() => {
    if (paused) { since.current = performance.now(); return; }
    if (!since.current) return;
    const delta = performance.now() - since.current;
    since.current = 0;
    for (const r of refs) if (r && r.current > 0) r.current += delta;
  }, [paused]);
}

export function useCountdown(totalMs, onExpire, running = true, resetKey = 0, boost = 0) {
  const cbRef = useRef(onExpire);
  cbRef.current = onExpire;
  const state = useRef(null);
  if (state.current === null) {
    state.current = {
      deadline: 0, // performance.now() timestamp when time runs out
      remaining: totalMs, // frozen remaining while not running
      total: totalMs, // grows with boosts, for bar proportion
      running: false,
      expired: false,
      key: resetKey,
      baseTotal: totalMs,
    };
  }
  const s = state.current;

  // A new round (resetKey) or a different budget (totalMs) restarts the clock;
  // ordinary re-renders / level transitions never touch it.
  if (s.key !== resetKey || s.baseTotal !== totalMs) {
    s.key = resetKey;
    s.baseTotal = totalMs;
    s.total = totalMs;
    s.remaining = totalMs;
    s.expired = false;
    if (s.running) s.deadline = performance.now() + totalMs;
  }

  const lastBoost = useRef(0);
  useEffect(() => {
    const delta = boost - lastBoost.current;
    if (!delta) return;
    lastBoost.current = boost;
    const add = delta * 5000;
    s.total += add;
    if (s.running) s.deadline += add;
    else s.remaining += add;
  }, [boost, s]);

  useEffect(() => {
    if (!running) {
      if (s.running) s.remaining = Math.max(0, s.deadline - performance.now());
      s.running = false;
      return;
    }
    s.running = true;
    s.deadline = performance.now() + s.remaining;
    let raf = 0;
    let timeout = 0;
    const expire = () => {
      if (s.expired) return;
      // A boost may have pushed the deadline past this timeout — re-arm.
      const left = s.deadline - performance.now();
      if (left > 5) {
        timeout = window.setTimeout(expire, left + 30);
        return;
      }
      s.expired = true; s.running = false;
      s.remaining = 0;
      cbRef.current?.();
    };
    const tick = () => {
      if (performance.now() >= s.deadline) return expire();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // Backup: rAF pauses in hidden tabs; the deadline must still fire.
    timeout = window.setTimeout(expire, Math.max(0, s.remaining) + 30);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timeout);
      if (s.running && !s.expired) s.remaining = Math.max(0, s.deadline - performance.now());
      s.running = false;
    };
  }, [running, resetKey, totalMs, s]);

  return useMemo(
    () => ({
      getRemaining: () =>
        s.running ? Math.max(0, s.deadline - performance.now()) : s.remaining,
      getTotal: () => s.total,
      isRunning: () => s.running,
    }),
    [s],
  );
}

export function TimerBar({ timer, remaining, total, className }) {
  const lang = useLang();
  const barRef = useRef(null);
  const textRef = useRef(null);
  const warnRef = useRef(null);
  const legacy = timer == null;

  useEffect(() => {
    if (legacy) return;
    let raf = 0;
    let lastTenth = -1;
    let lastUrgent = null;
    const paint = () => {
      const left = timer.getRemaining();
      const tot = Math.max(1, timer.getTotal());
      const pct = Math.max(0, Math.min(1, left / tot));
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${pct})`;
        barRef.current.style.background =
          left <= 3000 ? "#f43f5e" : pct < 0.5 ? "#fbbf24" : "#34d399";
      }
      const tenth = Math.ceil(left / 100);
      if (tenth !== lastTenth && textRef.current) {
        lastTenth = tenth;
        textRef.current.textContent = `⏱️ ${(left / 1000).toFixed(1)}s`;
      }
      const urgent = left <= 3000;
      if (urgent !== lastUrgent) {
        lastUrgent = urgent;
        if (textRef.current) textRef.current.style.color = urgent ? "#fb7185" : "#fff";
        if (warnRef.current) warnRef.current.style.opacity = urgent ? "1" : "0";
      }
      if (left > 0 || timer.isRunning()) raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(raf);
  }, [timer, legacy]);

  const initLeft = legacy ? remaining : timer.getRemaining();
  const initTotal = legacy ? total : Math.max(1, timer.getTotal());
  const pct = Math.max(0, Math.min(1, initLeft / initTotal));
  const secs = Math.max(0, initLeft / 1000);
  return (
    <div className={cn("w-full shrink-0", className)} dir="ltr" role="timer" aria-label={t2(lang, "secsLeft", { n: secs.toFixed(1) })}>
      <div className="mb-1 flex items-center justify-between">
        <span
          ref={textRef}
          className="font-heading text-[clamp(1.25rem,3.4dvh,1.6rem)] font-extrabold leading-none tabular-nums text-outline-sm"
          style={{ color: secs <= 3 ? "#fb7185" : "#fff" }}
        >
          ⏱️ {secs.toFixed(1)}s
        </span>
        <span ref={warnRef} className="animate-pulse text-xl leading-none transition-opacity" style={{ opacity: secs <= 3 ? 1 : 0 }} aria-hidden="true">⚠️</span>
      </div>
      <div className="relative h-3.5 w-full overflow-hidden rounded-full border-2 border-white/40 bg-black/40">
        <div
          ref={barRef}
          className="absolute inset-0 origin-left rounded-full will-change-transform"
          style={{
            transform: `scaleX(${pct})`,
            background: secs <= 3 ? "#f43f5e" : pct < 0.5 ? "#fbbf24" : "#34d399",
          }}
        />
      </div>
    </div>
  );
}

// Full-screen level frame: fills the space GameEngine gives it, prompt pinned
// at top, content vertically centred in the rest — no page scroll, ever.
export function LevelFrame({ prompt, sub, coach, children, className }) {
  return (
    <div className={cn("flex h-full min-h-0 w-full flex-col items-center", className)}>
      {prompt && (
        <h2 tabIndex={-1} className="level-prompt font-heading max-w-md shrink-0 text-center text-[clamp(1.3rem,3.6dvh,1.7rem)] leading-tight text-white outline-none">
          {prompt}
        </h2>
      )}
      {sub && (
        <p className="level-sub mt-1 max-w-md shrink-0 text-center text-[clamp(0.8rem,2dvh,0.95rem)] leading-snug text-white/75">
          {sub}
        </p>
      )}
      {coach && (
        <p role="note" className="mt-1.5 max-w-md shrink-0 rounded-2xl border border-amber-300/50 bg-amber-400/15 px-3 py-1.5 text-center text-[clamp(0.78rem,2.2dvh,0.92rem)] font-bold leading-snug text-amber-100">
          {coach}
        </p>
      )}
      <div className="flex min-h-0 w-full flex-1 flex-col justify-center py-2">{children}</div>
    </div>
  );
}
