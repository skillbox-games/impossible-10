import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useProfile } from "@/lib/ProfileContext";
import {
  isAdminNick, isAdminUnlocked, queueAdminStart,
  setAdminUnlocked, verifyAdminCode,
} from "@/lib/admin";
import { adminListPlayers, adminSendGift } from "@/lib/adminGifts";
import { slotsForMap } from "@/lib/mapTwists";
import { isEventTestMode, setEventTestMode } from "@/lib/saturdayEvent";

// v43 owner-only admin panel. Rendered ONLY for the owner nickname
// (settings page checks before mounting), and every action needs the
// secret code once per browser session. Hebrew UI — it is for Liad.
export function AdminPanel() {
  const { profile, adminGrant } = useProfile();
  const navigate = useNavigate();
  const [unlocked, setUnlocked] = useState(() => isAdminUnlocked(profile?.nickname));
  const [code, setCode] = useState("");
  const [coins, setCoins] = useState(10000);
  const [gems, setGems] = useState(100);
  const [map, setMap] = useState(1);
  const [level, setLevel] = useState(1);
  const [busy, setBusy] = useState(false);
  const [players, setPlayers] = useState(null);
  const [giftTarget, setGiftTarget] = useState("");
  const [giftCoins, setGiftCoins] = useState(1000);
  const [giftGems, setGiftGems] = useState(10);
  const [giftLives, setGiftLives] = useState(3);
  const [giftCards, setGiftCards] = useState(1);
  const [eventTest, setEventTest] = useState(() => isEventTestMode(profile?.nickname));

  if (!isAdminNick(profile?.nickname)) return null;

  const unlock = async (e) => {
    e.preventDefault();
    if (await verifyAdminCode(code)) {
      setAdminUnlocked(true);
      setUnlocked(true);
      setCode("");
      toast.success("👑 אדמין פתוח");
    } else {
      toast.error("הקוד לא נכון — נסה להזין או להדביק אותו שוב");
    }
  };

  const grant = async (patch, label) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await adminGrant(patch);
      if (res?.ok) toast.success(label);
      else toast.error("לא עבד");
    } finally { setBusy(false); }
  };

  const loadPlayers = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const list = await adminListPlayers();
      setPlayers(list);
      toast.success(`נמצאו ${list.length} נרשמים`);
    } catch (e) {
      toast.error(String(e?.message || e).includes("not_admin")
        ? "החשבון לא מסומן אדמין בשרת עדיין"
        : "השרת עוד לא מותקן לחלוקת מתנות");
    } finally { setBusy(false); }
  };

  const sendGift = async () => {
    if (busy) return;
    const who = giftTarget || "כל הנרשמים";
    const summary = `${who}: +${Number(giftCoins) || 0} 🪙 +${Number(giftGems) || 0} 💎 +${Number(giftLives) || 0} ❤️ 🎴×${Number(giftCards) || 0}`;
    if (!window.confirm(`לשלוח מתנה?\n${summary}`)) return;
    setBusy(true);
    try {
      const n = await adminSendGift({
        nickname: giftTarget || null,
        coins: giftCoins, gems: giftGems,
        extraLives: giftLives, cardsEach: giftCards,
      });
      toast.success(`🎁 המתנה נשלחה ל־${n} שחקנים`);
    } catch (e) {
      const msg = String(e?.message || e);
      toast.error(msg.includes("not_admin") ? "החשבון לא מסומן אדמין בשרת עדיין"
        : msg.includes("no_such_player") ? "לא נמצא שחקן כזה"
        : "שליחת המתנה נכשלה בשרת");
    } finally { setBusy(false); }
  };

  const jump = async () => {
    // Unlock the chosen map first so /play does not clamp it back.
    await grant({ unlockAll: true, currentMap: map }, "🗺️ כל המפות פתוחות");
    queueAdminStart(map, level);
    navigate({ to: "/play", search: { map } });
  };

  const btn = "min-h-11 rounded-xl bg-amber-400 px-3 py-2 text-sm font-extrabold text-[#1a1005] active:scale-95 disabled:opacity-50";
  const input = "h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3 text-base text-white focus:border-amber-400/60 focus:outline-none";

  return (
    <div className="panel-dark mt-4 border border-amber-400/40 p-4" dir="rtl">
      <p className="font-heading text-lg font-extrabold text-amber-300">👑 פאנל אדמין</p>
      {!unlocked ? (
        <form onSubmit={unlock} className="mt-3 flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="קוד אדמין"
            type="password"
            dir="ltr"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="קוד אדמין"
            className={input}
          />
          <button type="submit" className={btn}>פתח</button>
        </form>
      ) : (
        <div className="mt-3 grid gap-3">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <input type="number" min="0" value={coins} aria-label="מטבעות"
              onChange={(e) => setCoins(e.target.value)} className={input} />
            <button disabled={busy} className={btn}
              onClick={() => grant({ coins: Number(coins) }, `🪙 +${Number(coins).toLocaleString("en-US")} מטבעות`)}>
              תן מטבעות 🪙
            </button>
            <input type="number" min="0" value={gems} aria-label="יהלומים"
              onChange={(e) => setGems(e.target.value)} className={input} />
            <button disabled={busy} className={btn}
              onClick={() => grant({ gems: Number(gems) }, `💎 +${Number(gems).toLocaleString("en-US")} יהלומים`)}>
              תן יהלומים 💎
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button disabled={busy} className={btn}
              onClick={() => grant({ maxHearts: 5, extra_lives: 10 }, "❤️ לבבות מלאים + 10 חיים")}>
              ❤️ לבבות מקס + חיים
            </button>
            <button disabled={busy} className={btn}
              onClick={() => grant({ allCards: true }, "🎴 כל הקלפים ×5")}>
              🎴 כל הקלפים ×5
            </button>
            <button disabled={busy} className={btn}
              onClick={() => grant({ skip_tokens: 20, shields: 20, hints: 20, plus5s: 20 }, "⏭️ דילוגים/מגנים/רמזים/+5ש")}>
              ⏭️ חבילת כוחות ×20
            </button>
            <button disabled={busy} className={btn}
              onClick={() => grant({ unlockAll: true }, "🗺️ כל 10 המפות פתוחות")}>
              🗺️ פתח כל המפות
            </button>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <p className="mb-2 text-sm font-extrabold text-white">🚀 קפוץ לשלב</p>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <label className="text-xs font-bold text-white/70">מפה
                <input type="number" min="1" max="10" value={map} aria-label="מפה"
                  onChange={(e) => setMap(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                  className={input} />
              </label>
              <label className="text-xs font-bold text-white/70">שלב
                <input type="number" min="1" max="10" value={level} aria-label="שלב"
                  onChange={(e) => setLevel(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                  className={input} />
              </label>
              <button disabled={busy} className={`${btn} self-end`} onClick={jump}>שחק ▶</button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              ריצת אדמין לא נספרת בטורניר/אתגר. בתוך משחק יש כפתור 👑 לדילוג שלב חינם.
            </p>
            <p className="mb-1.5 mt-3 text-xs font-extrabold text-rose-200">🆕 בדיקת משימות המפה {map} (כל שלב משחק אחר):</p>
            <div className="flex flex-wrap gap-1.5">
              {slotsForMap(map).map(({ level: lv, def }) => (
                <button key={lv} disabled={busy}
                  className="min-h-11 rounded-full border border-rose-300/60 bg-rose-500/20 px-3 py-1.5 text-xs font-extrabold text-white active:scale-95 disabled:opacity-50"
                  onClick={async () => {
                    await grant({ unlockAll: true, currentMap: map }, "🗺️ כל המפות פתוחות");
                    queueAdminStart(map, lv);
                    navigate({ to: "/play", search: { map } });
                  }}>
                  שלב {lv} · {def.icon} {def.nameHe}
                </button>
              ))}
              {slotsForMap(map).length === 0 && (
                <span className="text-xs text-white/60">מפה 1 = המשימות הקלאסיות</span>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-300/30 bg-emerald-400/10 p-3">
            <p className="mb-2 text-sm font-extrabold text-emerald-200">🎁 חלק מתנות לנרשמים</p>
            {players === null ? (
              <button disabled={busy} className={btn} onClick={loadPlayers}>טען רשימת נרשמים</button>
            ) : (
              <div className="grid gap-2">
                <select value={giftTarget} onChange={(e) => setGiftTarget(e.target.value)}
                  aria-label="שחקן" className={input}>
                  <option value="">🌍 כל הנרשמים ({players.length})</option>
                  {players.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-bold text-white/70">מטבעות 🪙
                    <input type="number" min="0" value={giftCoins} onChange={(e) => setGiftCoins(e.target.value)} className={input} /></label>
                  <label className="text-xs font-bold text-white/70">יהלומים 💎
                    <input type="number" min="0" value={giftGems} onChange={(e) => setGiftGems(e.target.value)} className={input} /></label>
                  <label className="text-xs font-bold text-white/70">חיים ❤️
                    <input type="number" min="0" value={giftLives} onChange={(e) => setGiftLives(e.target.value)} className={input} /></label>
                  <label className="text-xs font-bold text-white/70">כל הקלפים ×
                    <input type="number" min="0" max="50" value={giftCards} onChange={(e) => setGiftCards(e.target.value)} className={input} /></label>
                </div>
                <button disabled={busy} className={btn} onClick={sendGift}>שלח מתנה 🎁</button>
                <p className="text-xs leading-relaxed text-white/60">
                  המתנה נכנסת לחשבון בענן; השחקן רואה אותה בכניסה/רענון הבא.
                </p>
              </div>
            )}
          </div>
          <div className="rounded-xl border border-fuchsia-300/40 bg-fuchsia-400/10 p-3">
            <p className="mb-2 text-sm font-extrabold text-fuchsia-200">🎆 בדיקת איוונט שבת</p>
            <button className={btn}
              onClick={() => {
                const next = !eventTest;
                setEventTestMode(next);
                setEventTest(next);
                toast.success(next ? "🎆 מצב בדיקת איוונט פעיל — רק במכשיר הזה" : "מצב בדיקת איוונט כבוי");
              }}>
              {eventTest ? "כבה מצב בדיקה ⏹️" : "הפעל איוונט עכשיו לבדיקה ▶️"}
            </button>
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              זיקוקים, מתנות נופלות ומוזיקה מיד, רק אצלך במכשיר. לא משפיע על שחקנים אחרים ולא נותן פרסים אמיתיים. האיוונט האמיתי: שבת 2.1.2027, 12:00–13:00 שעון מזרחי (ET).
            </p>
          </div>
          <button
            className="min-h-11 rounded-xl border border-white/20 bg-white/[0.06] px-3 py-2 text-sm font-bold text-white active:scale-95"
            onClick={() => { setEventTestMode(false); setEventTest(false); setAdminUnlocked(false); setUnlocked(false); }}
          >
            🔒 נעל אדמין
          </button>
        </div>
      )}
    </div>
  );
}
