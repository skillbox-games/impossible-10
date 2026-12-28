import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { useProfile } from "@/lib/ProfileContext";
import { useLang } from "@/lib/i18n";
import { motionOk } from "@/lib/a11y";
import { IS_PORTAL } from "@/lib/portal";
import { playTone, startEventMusic, stopEventMusic } from "@/lib/sound";
import {
  EVENT_BANNER_UNTIL_MS, EVENT_END_MS, EVENT_ENTRY, EVENT_GIFT_COINS,
  EVENT_GIFT_MAX, EVENT_GIFT_SPAWN_MS, EVENT_START_MS, canClaimEventEntry,
  countdownParts, eventPhase, eventWinPrize, isEventTestMode, tEvent,
} from "@/lib/saturdayEvent";

const fmt = (n) => Number(n).toLocaleString("en-US");
const pad = (n) => String(n).padStart(2, "0");

function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function Countdown({ lang, spanMs }) {
  const p = countdownParts(spanMs);
  const cells = [
    [p.days, "unitD"], [pad(p.hours), "unitH"],
    [pad(p.mins), "unitM"], [pad(p.secs), "unitS"],
  ];
  return (
    <span className="flex items-stretch justify-center gap-1.5" dir="ltr" role="timer">
      {cells.map(([v, unit], i) => (
        <span key={unit} className="flex items-center gap-1.5">
          <span className="min-w-12 rounded-xl border-2 border-white/70 bg-black/45 px-1.5 py-1 text-center">
            <span className="font-heading block text-xl font-extrabold leading-none text-white tabular-nums">{v}</span>
            <span className="block text-[10px] font-black uppercase text-amber-200">{tEvent(lang, unit)}</span>
          </span>
          {i < cells.length - 1 && <span className="font-heading text-lg font-extrabold text-white">:</span>}
        </span>
      ))}
    </span>
  );
}

/** Prize explainer, opened by tapping the home banner. */
export function EventPrizesModal({ open, onClose }) {
  const lang = useLang();
  const { profile } = useProfile();
  if (!open) return null;
  const row = "rounded-2xl border-2 border-white/40 bg-black/35 px-3.5 py-2.5 text-start";
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 px-4 py-5 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-label={tEvent(lang, "title")} onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[28px] border-[3px] border-white p-4 shadow-[0_10px_0_rgba(30,27,75,.6)]"
        style={{ background: "linear-gradient(160deg,#be185d,#7c3aed 55%,#0369a1)" }}
        onClick={(e) => e.stopPropagation()}>
        <p className="text-center text-4xl" aria-hidden="true">🎆🎁🎇</p>
        <h2 className="font-heading mt-1 text-center text-2xl font-extrabold leading-tight text-white text-outline">
          {tEvent(lang, "title")}
        </h2>
        <p className="mt-1 text-center text-sm font-black text-amber-200">{tEvent(lang, "date")}</p>
        <div className="mt-3 grid gap-2 text-white">
          <div className={row}>
            <p className="font-heading font-extrabold">{tEvent(lang, "entryTitle")}</p>
            <p className="text-sm font-bold leading-snug">
              {tEvent(lang, "entryDesc", { coins: fmt(EVENT_ENTRY.coins), gems: EVENT_ENTRY.gems })}
            </p>
            {!profile && <p className="mt-1 text-sm font-black text-amber-200">{tEvent(lang, "needProfile")}</p>}
          </div>
          <div className={row}>
            <p className="font-heading font-extrabold">{tEvent(lang, "giftsTitle")}</p>
            <p className="text-sm font-bold leading-snug">
              {tEvent(lang, "giftsDesc", { coins: EVENT_GIFT_COINS, max: EVENT_GIFT_MAX })}
            </p>
          </div>
          <div className={row}>
            <p className="font-heading font-extrabold">{tEvent(lang, "winTitle")}</p>
            <p className="text-sm font-bold leading-snug">{tEvent(lang, "winDesc")}</p>
            <ul className="mt-1.5 grid gap-1 text-sm font-black text-amber-200">
              {[1, 5, 10].map((m) => {
                const prize = eventWinPrize(m);
                return (
                  <li key={m}>🪙 {tEvent(lang, "winMap", { map: m, coins: fmt(prize.coins), gems: prize.gems })}</li>
                );
              })}
            </ul>
            <p className="mt-1.5 text-sm font-bold leading-snug">{tEvent(lang, "winCards")}</p>
            <p className="text-sm font-bold leading-snug">{tEvent(lang, "exclusive")}</p>
          </div>
        </div>
        <p className="mt-3 text-center text-xs font-black text-white/90">{tEvent(lang, "disclaimer")}</p>
        <button onClick={onClose} className="btn-3d btn-gold mt-3 min-h-12 w-full text-lg">
          {tEvent(lang, "close")}
        </button>
      </div>
    </div>
  );
}

/** Home banner with live countdown; tap opens the prize explainer. */
export function EventBanner() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const now = useNow(Date.now() < EVENT_BANNER_UNTIL_MS);
  if (IS_PORTAL || now >= EVENT_BANNER_UNTIL_MS) return null; // open-web event, not on portal
  const phase = eventPhase(now);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        aria-label={`${tEvent(lang, "title")} — ${tEvent(lang, "tapPrizes")}`}
        className="relative mx-auto mt-4 block w-full max-w-md overflow-hidden rounded-[28px] border-[3px] border-white p-4 text-center shadow-[0_8px_0_rgba(30,27,75,.55),0_18px_30px_rgba(0,0,0,.4)] active:scale-[0.98]"
        style={{ background: "linear-gradient(150deg,#db2777,#7c3aed 55%,#0891b2)" }}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-lg opacity-70">
          <span className="absolute start-3 top-2">🎆</span>
          <span className="absolute end-3 top-2">🎇</span>
          <span className="absolute bottom-2 start-4">🎁</span>
          <span className="absolute bottom-2 end-4">🎁</span>
        </span>
        <span className="font-heading relative block text-2xl font-extrabold leading-tight text-white text-outline">
          🎉 {tEvent(lang, "title")}
        </span>
        <span className="relative mt-0.5 block text-sm font-black text-amber-200 text-outline-sm">
          {tEvent(lang, "date")}
        </span>
        {phase === "ended" ? (
          <span className="relative mt-2 block text-base font-black text-white">{tEvent(lang, "ended")}</span>
        ) : (
          <>
            <span className="relative mb-1.5 mt-2 block text-sm font-black uppercase tracking-wide text-white text-outline-sm">
              {phase === "live" ? `🔴 ${tEvent(lang, "liveNow")} · ${tEvent(lang, "endsIn")}` : tEvent(lang, "startsIn")}
            </span>
            <span className="relative block">
              <Countdown lang={lang} spanMs={(phase === "live" ? EVENT_END_MS : EVENT_START_MS) - now} />
            </span>
            <span className="relative mt-2 block text-sm font-black text-white text-outline-sm">
              {tEvent(lang, "tapPrizes")}
            </span>
          </>
        )}
      </button>
      <EventPrizesModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const FIREWORK_COLORS = ["#f59e0b", "#ec4899", "#38bdf8", "#22c55e", "#a855f7", "#facc15", "#ffffff"];

/** Canvas fireworks: rockets burst into sparks, pointer-transparent. */
function Fireworks() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    let raf = 0;
    let last = 0;
    const sparks = [];
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    const burst = () => {
      const x = canvas.width * (0.12 + Math.random() * 0.76);
      const y = canvas.height * (0.08 + Math.random() * 0.4);
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2 + Math.random() * 0.15;
        const speed = 1.6 + Math.random() * 3.4;
        sparks.push({
          x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          life: 1, decay: 0.008 + Math.random() * 0.01, color,
        });
      }
    };
    burst(); burst();
    const frame = (t) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (t - last > 620) { burst(); last = t; }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.vy += 0.045; s.vx *= 0.985; s.life -= s.decay;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = window.requestAnimationFrame(frame);
    };
    raf = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[55]" />;
}

/** Whole-game celebration layer while the event is live (or in the
 *  owner's local test mode): fireworks, falling tappable gifts along
 *  the screen edges (never over the middle tap targets), party music
 *  and a LIVE pill. Entry gift auto-claims once for real players. */
export function EventOverlay() {
  const lang = useLang();
  const { profile, claimEventEntry, claimEventGift } = useProfile();
  const now = useNow();
  const [testTick, setTestTick] = useState(0);
  const [gifts, setGifts] = useState([]);
  const entryTriedFor = useRef("");
  const giftId = useRef(0);

  useEffect(() => {
    const on = () => setTestTick((v) => v + 1);
    window.addEventListener("imp10-event-test", on);
    return () => window.removeEventListener("imp10-event-test", on);
  }, []);

  const live = eventPhase(now) === "live";
  // testTick re-reads the session flag after the admin toggle flips it.
  void testTick;
  const test = !live && isEventTestMode(profile?.nickname);
  const active = !IS_PORTAL && (live || test); // no open-web event on portal
  const soundOn = profile?.sound_on !== false;
  const motion = motionOk(profile);

  // Entry gift: real live hour only, once per profile (claim fn and
  // canClaimEventEntry both re-check the flag + real clock).
  useEffect(() => {
    if (!live || !profile || !canClaimEventEntry(profile)) return;
    if (entryTriedFor.current === profile.nickname) return;
    entryTriedFor.current = profile.nickname;
    claimEventEntry().then((res) => {
      if (!res?.ok) return;
      playTone("coin", soundOn);
      if (motion) {
        confetti({ particleCount: 130, spread: 100, origin: { y: 0.4 }, colors: FIREWORK_COLORS });
      }
      toast.success(tEvent(lang, "claimedEntry", {
        coins: fmt(res.coins), gems: res.gems,
      }), { duration: 8000 });
    }).catch(() => {});
  }, [live, profile, claimEventEntry, lang, soundOn, motion]);

  // Party music while active; muted by the sound setting. Browsers
  // block audio before a gesture, so also (re)start on pointerdown.
  useEffect(() => {
    if (!active || !soundOn) { stopEventMusic(); return undefined; }
    startEventMusic(true);
    const resume = () => startEventMusic(true);
    window.addEventListener("pointerdown", resume);
    return () => {
      window.removeEventListener("pointerdown", resume);
      stopEventMusic();
    };
  }, [active, soundOn]);

  // Falling gifts: one every few seconds, max 3 on screen, edges only.
  const giftCapReached = !test && (profile?.event_gift_count || 0) >= EVENT_GIFT_MAX;
  useEffect(() => {
    if (!active || !motion || giftCapReached) return undefined;
    const spawn = () => {
      giftId.current += 1;
      const id = giftId.current;
      const leftSide = Math.random() < 0.5;
      const gift = { id, left: leftSide ? 2 + Math.random() * 10 : 84 + Math.random() * 10 };
      setGifts((g) => (g.length >= 3 ? g : [...g, gift]));
      window.setTimeout(() => setGifts((g) => g.filter((x) => x.id !== id)), 8200);
    };
    const first = window.setTimeout(spawn, 600);
    const id = window.setInterval(spawn, EVENT_GIFT_SPAWN_MS);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, [active, motion, giftCapReached]);

  if (!active) return null;

  const collect = async (gift) => {
    setGifts((g) => g.filter((x) => x.id !== gift.id));
    playTone("coin", soundOn);
    if (test) {
      toast(tEvent(lang, "giftTest"));
      return;
    }
    if (!profile) {
      toast(tEvent(lang, "needProfile"));
      return;
    }
    const res = await claimEventGift();
    if (res?.ok) toast.success(tEvent(lang, "giftCollected", { coins: res.coins }));
  };

  return (
    <>
      {motion && <Fireworks />}
      {motion && gifts.map((gift) => (
        <button key={gift.id} type="button" onClick={() => collect(gift)}
          aria-label={tEvent(lang, "giftsTitle")}
          className="tt-gift fixed top-0 z-[65] grid h-12 w-12 place-items-center rounded-full border-[3px] border-white bg-gradient-to-b from-pink-400 to-purple-700 text-2xl shadow-[0_5px_0_rgba(30,27,75,.55)] active:scale-90"
          style={{ left: `${gift.left}%` }}>
          🎁
        </button>
      ))}
      <div role="status"
        className="tt-live-pill pointer-events-none fixed bottom-24 left-1/2 z-[65] whitespace-nowrap rounded-full border-2 border-white bg-rose-600 px-3.5 py-1 text-sm font-black text-white shadow-[0_4px_0_rgba(76,5,25,.7)]">
        🔴 LIVE · 🎆 {tEvent(lang, "title")}{test ? " · TEST" : ""}
      </div>
    </>
  );
}
