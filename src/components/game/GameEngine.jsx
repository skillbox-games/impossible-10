import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { Volume2, VolumeX, X } from "lucide-react";
import { HUD } from "./HUD";
import { LevelIntro } from "./LevelIntro";
import { FailScreen } from "./FailScreen";
import { EndScreen } from "./EndScreen";
import { PowerUpBar } from "./PowerUpBar";
import { Starfield } from "@/components/layout/Starfield";
import { useProfile } from "@/lib/ProfileContext";
import Level1Timing from "@/components/levels/Level1Timing";
import Level2Stroop from "@/components/levels/Level2Stroop";
import Level3Memory from "@/components/levels/Level3Memory";
import Level4MissingShape from "@/components/levels/Level4MissingShape";
import Level5StarCatch from "@/components/levels/Level5StarCatch";
import { playTone } from "@/lib/sound";
import { motionOk } from "@/lib/a11y";
import { cardEffects } from "@/lib/cards";
import { loadSocial, saveSocial, markChallengePlayed } from "@/lib/social";
import { submitTourneyScore, settleChallenge } from "@/lib/tournaments";
import Level6GreenLight from "@/components/levels/Level6GreenLight";
import Level7OddEmoji from "@/components/levels/Level7OddEmoji";
import Level8SecretNumber from "@/components/levels/Level8SecretNumber";
import Level9Backwards from "@/components/levels/Level9Backwards";
import Level10Boss from "@/components/levels/Level10Boss";
import MapGame from "@/components/levels/MapGame";
import { mapGameDef } from "@/lib/mapGames";
import { discountedPrice } from "@/lib/discount";
import { twistFor, twistClockSeconds, hasTwistClock, mirrorApplies } from "@/lib/mapTwists";
import { t5 } from "@/lib/i18n5";
import { BEST_KEY, FAIL_ROASTS, LEVEL_META } from "@/lib/gameData";
import { levelPoints, makeRng, normalizeNick } from "@/lib/gameLogic";
import { LEVEL_COINS, MAX_COIN_MULT, MAX_SKIPS, SKIP_PRICE, effectColors } from "@/lib/economy";
import { BOTS, botSnapshot } from "@/lib/bots";
import { mapMeta } from "@/lib/maps";
import { t, useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";
import { t3 } from "@/lib/i18n3";
import { t2 } from "@/lib/i18n2";
import { hasCelebratedFirstWin, introSeconds, isFirstRunProfile, markFirstWinCelebrated } from "@/lib/firstRun";
import { useTimers } from "@/components/levels/shared";
import { consumeAdminStart, isAdminUnlocked } from "@/lib/admin";

const LEVEL_COMPONENTS = [
  Level1Timing,
  Level2Stroop,
  Level3Memory,
  Level4MissingShape,
  Level5StarCatch,
  Level6GreenLight,
  Level7OddEmoji,
  Level8SecretNumber,
  Level9Backwards,
  Level10Boss,
];

// Hard traps get a breather beat before the next level starts.
const BREATHER_AFTER = new Set([5, 6, 7, 8, 9]);

export function GameEngine({ nick, daily, dateKey, bot, map = 1, beatTarget: rawBeatTarget = null }) {
  const lang = useLang();
  const theme = mapMeta(map);
  const { profile, consumeItem, consumeEquippedCardsForRun, spend, recordRun, claimRewardedRevive, addCurrency, setPref } = useProfile();
  // Card effects are snapshotted for the whole run: starting the run
  // spends one copy of each equipped card (below), and the spent copy
  // must keep helping until the run ends — deriving fx live from the
  // profile would strip hearts/coins/time mid-run when the last copy
  // is spent and the card unequips.
  const [fx, setFx] = useState(() => cardEffects(profile));
  const cardShields = useRef(null); if (cardShields.current === null) cardShields.current = fx.shields;
  const cardRevives = useRef(null); if (cardRevives.current === null) cardRevives.current = fx.revive;
  const freeSkips = useRef(null); if (freeSkips.current === null) freeSkips.current = fx.freeSkips;
  const navigate = useNavigate();

  const maxHearts = Math.min(9, Math.min(5, Math.max(3, profile?.max_hearts || 3)) + fx.hearts);

  // v43 owner admin: a queued jump (settings panel, code-unlocked,
  // owner nickname only) starts this run at the chosen level and marks
  // the whole run non-competitive — no tournament/challenge submission,
  // no best-score/leaderboard credit (recordRun sees quit=true).
  const [adminStart] = useState(() => consumeAdminStart(profile?.nickname));
  const adminRunRef = useRef(Boolean(adminStart));
  const setAdminRun = (v) => { adminRunRef.current = v; };
  const adminMode = isAdminUnlocked(profile?.nickname);
  const [level, setLevel] = useState(adminStart?.level || 1);
  const [lives, setLives] = useState(maxHearts);
  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [levelsPassed, setLevelsPassed] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [skipsUsed, setSkipsUsed] = useState(0);
  const [phase, setPhase] = useState("intro");
  // v42: NO pause (owner 27.12: pause = cheat). No button, no Esc/P, no
  // auto-pause on tab/app switch — every timer keeps running on real
  // time, so leaving mid-trap only burns your own seconds.
  const engineTimers = useTimers();
  const [attempt, setAttempt] = useState(0);
  const [roastIdx, setRoastIdx] = useState(0);
  const [reason, setReason] = useState("");
  const [shielded, setShielded] = useState(false);
  const [quitArmed, setQuitArmed] = useState(false);
  const [end, setEnd] = useState(null);
  const [rewards, setRewards] = useState(null);
  const [runId, setRunId] = useState(0);
  const [boost, setBoost] = useState(0);
  const [hint, setHint] = useState(0);
  const [busy, setBusy] = useState(false);
  const [breather, setBreather] = useState(false);
  const [flash, setFlash] = useState(false);
  const [gainFx, setGainFx] = useState(null); // floating +points chip
  const runSeed = useRef(Math.floor(Math.random() * 1e9));
  const savedRef = useRef(false);
  const actionRef = useRef(false); // synchronous double-click guard for item actions
  const rewardedRef = useRef(false); // run bonus already paid (revive must not double-pay)
  const startedAt = useRef(Date.now());
  const prevBest = useRef(null); if (prevBest.current === null) prevBest.current = { score: profile?.best_score || 0, level: profile?.best_level || 0 };
  const [firstRun, setFirstRun] = useState(() => isFirstRunProfile(profile));
  const [celebrateFirstWin, setCelebrateFirstWin] = useState(false);

  // One use per card copy: each run (mount, then every Play Again via
  // runId) spends one copy of every equipped card, unequipping any card
  // spent to zero. The ref guard makes it exactly once per run even
  // under StrictMode's double effect invocation; quitting or closing
  // the tab cannot refund a run that already started. A revive resumes
  // the same runId, so it never spends a second copy.
  const cardsSpentForRun = useRef(-1);
  useEffect(() => {
    if (cardsSpentForRun.current === runId) return;
    cardsSpentForRun.current = runId;
    consumeEquippedCardsForRun().then(({ consumed }) => {
      if (!consumed.length) return;
      const names = consumed.map((id) => t(lang, "card_" + id)).join(" · ");
      toast(t4(lang, "cards_usedToast").replace("{cards}", () => names));
    }).catch(() => { /* inventory save is best-effort; run continues */ });
  }, [runId, consumeEquippedCardsForRun, lang]);

  const botTarget = useMemo(() => {
    if (!bot) return null;
    const found = BOTS.find((b) => b.nickname === bot || b.id === bot || `bot-${b.id}` === bot);
    return found ? botSnapshot(found) : null;
  }, [bot]);

  // Beat-me duel target: display/chase only, clamped, never paid out.
  // A target naming the player themselves is not a duel.
  const beatTarget = useMemo(() => {
    if (!rawBeatTarget || !(Number(rawBeatTarget.level) > 0)) return null;
    const rival = normalizeNick(rawBeatTarget.nick || "");
    if (rival && nick && rival.toLowerCase() === String(nick).toLowerCase()) return null;
    return {
      nick: rival,
      score: Math.min(20000, Math.max(0, Math.floor(Number(rawBeatTarget.score) || 0))),
      level: Math.min(10, Math.max(1, Math.floor(Number(rawBeatTarget.level) || 1))),
      daily: rawBeatTarget.daily || "",
    };
  }, [rawBeatTarget, nick]);

  const meta = LEVEL_META[level - 1];

  const rng = useMemo(() => {
    const seed = daily
      ? `daily-${dateKey}-L${level}`
      : `run-${runSeed.current}-${runId}-L${level}-${attempt}`;
    return makeRng(seed);
  }, [daily, dateKey, level, attempt, runId]);

  const introSec = introSeconds({
    level, attempt, firstRun,
    bestLevel: profile?.best_level || 0,
    celebrateFirstWin,
  });
  const goPlay = () => { setCelebrateFirstWin(false); setPhase("play"); };
  useEffect(() => {
    if (phase !== "intro") return undefined;
    const t = engineTimers.later(introSec * 1000, goPlay); // how-to intro, skippable
    return () => engineTimers.clear(t);
  }, [phase, level, attempt, breather, introSec]);
  const animationsOn = motionOk(profile);
  const soundOn = profile?.sound_on !== false;

  const fireConfetti = (small = false) => {
    if (!animationsOn) return;
    const colors = effectColors(profile?.equipped_effect);
    confetti({
      particleCount: small ? 55 : 150,
      spread: small ? 65 : 85,
      origin: { y: small ? 0.42 : 0.6 },
      colors,
    });
    if (!small) {
      window.setTimeout(
        () => confetti({ particleCount: 90, spread: 110, origin: { y: 0.35 }, colors }),
        280,
      );
    }
  };

  const finishRun = async ({ won, levelReached, finalScore, finalStreak, passed, coins, quit = false }) => {
    if (savedRef.current) return;
    savedRef.current = true;
    // Quitting forfeits everything: no run rewards, no bot bonus, and a
    // pending challenge is lost even if the current score is already ahead
    // of the target (quit-while-ahead was a pot exploit).
    const botBeaten = !quit && botTarget
      ? levelReached > botTarget.level || finalScore > botTarget.score
      : false;
    setEnd({
      level: levelReached,
      score: finalScore,
      bestStreak: finalStreak,
      won,
      quit,
      botBeaten,
      durationMs: Date.now() - startedAt.current,
    });
    setPhase("end");
    if (won) fireConfetti();
    try {
      const tourney = adminRunRef.current ? null : loadSocial().pendingTourney; try{sessionStorage.setItem("imp10_competitive", (tourney||loadSocial().pendingChallenge)?"1":"0");}catch{ /* ignore */ }
      const tourneyMine = tourney && profile?.nickname
        && (!tourney.nickname || tourney.nickname.toLowerCase() === profile.nickname.toLowerCase());
      if (tourneyMine) {
        saveSocial({ pendingTourney: null });
        const submitted = await submitTourneyScore(tourney.key, profile.nickname, tourney.round, finalScore, profile.user_id || undefined);
        if (!quit) {
          const roundName = t3(lang, tourney.round === "qf" ? "roundQf" : tourney.round === "sf" ? "roundSf" : "roundF");
          toast.success(t3(lang, "tourneySubmitted").replace("{round}", roundName).replace("{n}", submitted), {
            description: t3(lang, "tourneyDesc").replace("{name}", () => tourney.opponent).replace("{bot}", tourney.oppIsBot ? t3(lang, "botTag") : ""),
          });
        }
      }
    } catch { /* ignore */ }
    try {
      const pending = adminRunRef.current ? null : loadSocial().pendingChallenge;
      if (pending) {
        saveSocial({ pendingChallenge: null });
        const stake = Math.max(0, Math.min(500, Math.floor(Number(pending.stake) || 0)));
        const target = Math.max(0, Math.min(20000, Math.floor(Number(pending.target) || 0)));
        // Only the player who claimed the challenge can settle it, never
        // against themselves, and the code is burned either way.
        const mine = profile?.nickname
          && (!pending.acceptor || pending.acceptor.toLowerCase() === profile.nickname.toLowerCase())
          && (pending.from || "").toLowerCase() !== profile.nickname.toLowerCase();
        if (pending.code) markChallengePlayed(pending.code);
        const challengeWon = Boolean(mine && !quit && finalScore > target);
        if (pending.code && mine) {
          settleChallenge(pending.code, { nickname: profile.nickname, score: finalScore, won: challengeWon, from: pending.from }).catch(() => {});
        }
        if (!mine) {
          // Stale/forged pending challenge for another player: no pot.
        } else if (quit) {
          toast.error(t2(lang, "challengeForfeited"));
        } else if (challengeWon) {
          const pot = stake * 2;
          const steal = Math.round(pot * fx.stealPct / 100);
          addCurrency({ coins: pot + steal });
          toast.success(t3(lang, "beatChallenge").replace("{name}", () => pending.from).replace("{n}", pot + steal) + (steal ? t3(lang, "pirateSteal") : ""));
          fireConfetti();
        } else {
          toast.error(t3(lang, "challengeWins").replace("{name}", () => pending.from).replace("{x}", finalScore).replace("{y}", target), {
            action: { label: t3(lang, "rematch"), onClick: () => navigate({ to: "/friends" }) },
          });
        }
      }
    } catch { /* ignore */ }
    const res = await recordRun({
      level: levelReached,
      score: finalScore,
      won: quit ? false : won,
      levelsPassed: passed,
      coinsEarned: coins,
      bestStreak: finalStreak,
      mode: daily ? "daily" : "classic", map,
      botBeaten: adminRunRef.current ? false : botBeaten,
      quit: quit || adminRunRef.current,
      alreadyRewarded: rewardedRef.current,
    });
    if (!quit) rewardedRef.current = true;
    if (res) setRewards(res);
    if (botBeaten) {
      // Toast only what recordRun actually paid (daily bot-bonus cap).
      toast.success(t3(lang, "youBeatBot").replace("{name}", () => botTarget.nickname), {
        description: res?.botBonus > 0
          ? t3(lang, "plusCoins").replace("{n}", res.botBonus)
          : t4(lang, "bot_bonusCapped"),
      });
    }
    if (quit || adminRunRef.current) return; // no best-score credit for quit/admin runs
    try {
      const prev = JSON.parse(window.localStorage.getItem(BEST_KEY) || "null");
      if (prev && finalScore > (prev.score || 0)) {
        // First new-best = proven engagement: install card may show.
        try { window.localStorage.setItem("imp10_pwa_eligible", "1"); } catch { /* ignore */ }
      }
      if (!prev || levelReached > prev.level || (levelReached === prev.level && finalScore > prev.score)) {
        window.localStorage.setItem(BEST_KEY, JSON.stringify({ level: levelReached, score: finalScore }));
      }
    } catch {
      /* local storage unavailable */
    }
  };

  const handleDone = (success, elapsedMs = 0, failReason = "") => {
    // Ignore late level callbacks (e.g. Level 1/8 result timeouts) after
    // the player quit or the run already ended.
    if (phase !== "play" || savedRef.current) return;
    if (success) {
      const newStreak = streak + 1;
      playTone(level === 10 ? "win" : "pass", soundOn, newStreak - 1);
      const gained = levelPoints(level, elapsedMs, newStreak);
      const newScore = score + gained;
      const newBest = Math.max(bestStreak, newStreak);
      const passed = levelsPassed + 1;
      const coins = runCoins + Math.round(LEVEL_COINS(level, map) * Math.min(MAX_COIN_MULT, fx.coinMult * (profile?.group_code ? fx.groupMult : 1)));
      setScore(newScore);
      setStreak(newStreak);
      setBestStreak(newBest);
      setLevelsPassed(passed);
      setRunCoins(coins);
      // Level 5 bonus: one extra heart for this run only.
      if (level === 5 && lives < maxHearts) { setLives((l) => Math.min(maxHearts, l + 1)); playTone("heart", soundOn); }
      if (animationsOn) {
        setGainFx({ key: Date.now(), pts: gained, streak: newStreak });
        engineTimers.later(1150, () => setGainFx(null));
      }
      const firstWin = firstRun && levelsPassed === 0 && !hasCelebratedFirstWin();
      if (firstWin) { markFirstWinCelebrated(); setCelebrateFirstWin(true); }
      if (level === 10) {
        finishRun({ won: true, levelReached: 10, finalScore: newScore, finalStreak: newBest, passed, coins });
      } else {
        fireConfetti(!firstWin && newStreak < 3); // streak 3+ / first win earn the big burst
        setBreather(BREATHER_AFTER.has(level));
        setHint(0); setBoost(0); // +5s is for ONE level, not the rest of the run
        setLevel(level + 1);
        setAttempt(0);
        setPhase("intro");
      }
      return;
    }

    playTone("fail", soundOn);
    setHint(0); setBoost(0); // paid help does not carry into the retry
    setRoastIdx(Math.floor(Math.random() * FAIL_ROASTS.length));
    setReason(failReason);
    setFlash(true);
    engineTimers.later(420, () => setFlash(false));

    if (cardShields.current > 0) {
      cardShields.current -= 1;
      setShielded(true);
      setPhase("fail");
      playTone("shield", soundOn);
      toast.success(t3(lang, "shieldCardToast"));
      return;
    }
    if ((profile?.shields || 0) > 0) {
      setBusy(true);
      consumeItem("shields").finally(() => setBusy(false));
      setShielded(true);
      setPhase("fail");
      playTone("shield", soundOn);
      toast.success(t3(lang, "shieldToast"));
      return;
    }

    const newLives = lives - 1;
    setLives(newLives);
    setStreak(0);
    setShielded(false);
    if (newLives <= 0 && cardRevives.current > 0) {
      cardRevives.current -= 1;
      setLives(1);
      setShielded(true);
      setPhase("fail");
      playTone("heart", soundOn);
      toast.success(t3(lang, "phoenixToast"));
      return;
    }
    if (newLives <= 0) {
      finishRun({
        won: false,
        levelReached: level,
        finalScore: score,
        finalStreak: bestStreak,
        passed: levelsPassed,
        coins: runCoins,
      });
    } else {
      setPhase("fail");
    }
  };

  const retry = () => {
    setShielded(false);
    setBreather(false);
    setAttempt((a) => a + 1);
    setPhase("intro");
  };

  const resumeRun = (hearts) => {
    savedRef.current = false;
    setRunCoins(0);
    setLevelsPassed(0);
    setLives(hearts);
    setLevel(end?.level || level);
    setEnd(null);
    setRewards(null);
    setBreather(false);
    setAttempt((a) => a + 1);
    setPhase("intro");
  };

  /** Optional: rewarded video gives one heart back after a run ends. */
  const reviveWithVideo = async () => {
    if (actionRef.current) return { ok: false, reason: "busy" };
    actionRef.current = true;
    try {
      const res = await claimRewardedRevive();
      if (res?.ok) resumeRun(1);
      return res;
    } finally { actionRef.current = false; }
  };

  const reviveWithItem = async () => {
    if (actionRef.current) return;
    actionRef.current = true;
    setBusy(true);
    try {
      const ok = await consumeItem("extra_lives");
      if (!ok) return;
      resumeRun(1);
      playTone("heart", soundOn);
      toast.success(t3(lang, "revivedHeart"));
    } finally { setBusy(false); actionRef.current = false; }
  };

  const skipLevel = async () => {
    if (actionRef.current) return;
    actionRef.current = true;
    try { await skipLevelInner(); } finally { actionRef.current = false; }
  };

  const skipLevelInner = async () => {
    if (level >= 10) {
      toast.error(t3(lang, "bossNoSkip"));
      return;
    }
    if (skipsUsed >= MAX_SKIPS) {
      toast.error(t3(lang, "maxSkips"));
      return;
    }
    if (freeSkips.current > 0) {
      freeSkips.current -= 1;
      setSkipsUsed((s) => s + 1); setStreak(0); setShielded(false); setBreather(false); setHint(0); setBoost(0);
      setAttempt(0); setPhase("intro"); setLevel((l) => l + 1);
      playTone("pop", soundOn);
      toast(t3(lang, "skipperCard"));
      return;
    }
    setBusy(true);
    const ok =
      (profile?.skip_tokens || 0) > 0
        ? await consumeItem("skip_tokens")
        : await spend({ coins: discountedPrice(SKIP_PRICE(level, map), profile) });
    setBusy(false);
    if (!ok) {
      toast.error(t3(lang, "cantAffordSkip"), {
        description: t3(lang, "needCoins").replace("{n}", discountedPrice(SKIP_PRICE(level, map), profile).toLocaleString("en-US")),
      });
      return;
    }
    setSkipsUsed((s) => s + 1);
    setHint(0); setBoost(0);
    setStreak(0);
    setShielded(false);
    setBreather(false);
    setAttempt(0);
    setPhase("intro");
    setLevel((l) => l + 1);
    playTone("pop", soundOn);
    toast(t3(lang, "levelSkipped"), { description: t3(lang, "skippedDesc") });
  };

  // v43 owner admin skip: free, unlimited, marks the run
  // non-competitive. Visible only when the panel was code-unlocked.
  const adminSkip = () => {
    if (!adminMode || (phase !== "play" && phase !== "intro" && phase !== "fail")) return;
    setAdminRun(true);
    setStreak(0); setShielded(false); setBreather(false); setHint(0); setBoost(0);
    setAttempt(0);
    if (level >= 10) {
      finishRun({ won: true, levelReached: 10, finalScore: score, finalStreak: bestStreak, passed: levelsPassed + 1, coins: runCoins });
      return;
    }
    setLevel((l) => l + 1);
    setPhase("intro");
    playTone("pop", soundOn);
    toast("👑 אדמין: דילוג שלב");
  };

  const usePlus5 = async () => {
    if (actionRef.current) return;
    if ((profile?.plus5s || 0) < 1) {
      toast.error(t3(lang, "noPlus5"), { description: t3(lang, "buyShop") });
      return;
    }
    actionRef.current = true;
    try {
      const ok = await consumeItem("plus5s");
      if (ok) {
        setBoost((b) => b + 1);
        playTone("pop", soundOn);
        toast.success(t3(lang, "plus5sec"));
      }
    } finally { actionRef.current = false; }
  };

  const useHint = async () => {
    if (actionRef.current || hint > 0) return; // hint benefit does not stack
    if ((profile?.hints || 0) < 1) {
      toast.error(t3(lang, "noHints"), { description: t3(lang, "buyShop") });
      return;
    }
    actionRef.current = true;
    try {
      const ok = await consumeItem("hints");
      if (ok) {
        setHint((h) => h + 1);
        playTone("pop", soundOn);
        toast.success(t3(lang, "hintRevealed"));
      }
    } finally { actionRef.current = false; }
  };

  const exitRun = async () => {
    // Accidental-tap guard: with progress on the line, first tap only arms.
    if (!savedRef.current && (level > 1 || score > 0) && !quitArmed) {
      setQuitArmed(true);
      engineTimers.later(3000, () => setQuitArmed(false));
      return;
    }
    if (!savedRef.current) {
      // Quitting mid-run forfeits all rewards and any pending challenge /
      // tournament attempt (score locked, stake lost). See finishRun.
      await finishRun({
        won: false,
        levelReached: level,
        finalScore: score,
        finalStreak: bestStreak,
        passed: levelsPassed,
        coins: runCoins,
        quit: true,
      });
      toast(t2(lang, "runForfeited"));
    }
    navigate({ to: "/" });
  };

  const playAgain = () => {
    runSeed.current = Math.floor(Math.random() * 1e9);
    startedAt.current = Date.now();
    prevBest.current = { score: profile?.best_score || 0, level: profile?.best_level || 0 };
    savedRef.current = false;
    rewardedRef.current = false;
    // The new run snapshots card effects from the CURRENT inventory:
    // copies spent by the previous run are gone, cards spent to zero
    // are unequipped and grant nothing, and the runId bump below makes
    // the spend effect consume the next copy of each card still held.
    const nextFx = cardEffects(profile);
    setFx(nextFx);
    cardShields.current = nextFx.shields;
    cardRevives.current = nextFx.revive;
    freeSkips.current = nextFx.freeSkips;
    setLevel(1);
    setLives(Math.min(9, Math.min(5, Math.max(3, profile?.max_hearts || 3)) + nextFx.hearts));
    setScore(0);
    setRunCoins(0);
    setLevelsPassed(0);
    setStreak(0);
    setBestStreak(0);
    setSkipsUsed(0);
    setEnd(null);
    setRewards(null);
    setShielded(false);
    setBreather(false);
    setBoost(0);
    setHint(0);
    setAttempt(0);
    setFirstRun(false);
    setAdminRun(false);
    setCelebrateFirstWin(false);
    setRunId((i) => i + 1);
    setPhase("intro");
  };

  // Keyboard: Space/Enter skips the intro, retries after a fail, and
  // restarts from the end screen. In play: 1-9 picks a choice button
  // ([data-kbd] in DOM order), arrows move focus between choices, and
  // Space taps the big primary button (timing/reaction levels).
  // Never hijack typing, modifiers, or a focused button/link.
  const keyHandlerRef = useRef(null);
  keyHandlerRef.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target?.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (phase === "play" && !typing) {
      const choices = [...document.querySelectorAll("[data-kbd]:not(:disabled)")];
      if (/^[1-9]$/.test(e.key) && choices[Number(e.key) - 1]) {
        e.preventDefault(); choices[Number(e.key) - 1].click(); return;
      }
      if (e.key.startsWith("Arrow") && choices.length) {
        e.preventDefault();
        const cur = choices.indexOf(document.activeElement);
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        const next = cur < 0 ? 0 : (cur + step + choices.length) % choices.length;
        choices[next].focus(); return;
      }
      if (e.code === "Space" && tag !== "BUTTON" && tag !== "A") {
        const primary = document.querySelector("[data-kbd-primary]:not(:disabled)");
        if (primary) { e.preventDefault(); primary.click(); return; }
      }
    }
    if (e.code !== "Space" && e.code !== "Enter") return;
    if (typing || tag === "BUTTON" || tag === "A") return;
    if (phase === "intro") { e.preventDefault(); goPlay(); }
    else if (phase === "fail" && !busy) { e.preventDefault(); retry(); }
    else if (phase === "end" && !busy) { e.preventDefault(); playAgain(); }
  };
  // Keyboard users land on the level prompt (announced, Tab reaches the
  // choices); touch/mouse users never have focus stolen.
  useEffect(() => {
    if (phase !== "play" || document.documentElement.dataset.kbd !== "1") return;
    document.querySelector(".level-prompt")?.focus({ preventScroll: true });
  }, [phase, level, attempt, runId]);
  useEffect(() => {
    const onKey = (e) => keyHandlerRef.current?.(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // v56: Map 1 = classic traps; Maps 2-10 = 90 unique tasks, no repeats.
  const mapDef = mapGameDef(map, level);
  const LevelComponent = LEVEL_COMPONENTS[level - 1];
  const twist = twistFor(map);
  const clockSec = phase === "play" ? twistClockSeconds(map, level) + boost * 5 + fx.freezeSecs : 0;
  const clockFillRef = useRef(null);
  const handleDoneRef = useRef(null);
  handleDoneRef.current = handleDone;
  // Poison (Map 2) / heat (Map 6, 10) clock: a real second deadline on
  // top of each trap's own timer. Runs on real time, no pause anywhere.
  const clockDeadlineRef = useRef(null);
  useEffect(() => {
    if (phase !== "play" || !hasTwistClock(map)) { clockDeadlineRef.current = null; return undefined; }
    // Deadline persists across boost changes: +5s adds exactly 5s.
    if (!clockDeadlineRef.current || clockDeadlineRef.current.key !== `${level}-${attempt}-${runId}`) {
      const totalMs = (twistClockSeconds(map, level) + fx.freezeSecs) * 1000;
      clockDeadlineRef.current = { key: `${level}-${attempt}-${runId}`, totalMs, deadline: performance.now() + totalMs, boostApplied: 0 };
    }
    const c = clockDeadlineRef.current;
    if (boost > c.boostApplied) {
      c.deadline += (boost - c.boostApplied) * 5000;
      c.totalMs += (boost - c.boostApplied) * 5000;
      c.boostApplied = boost;
    }
    let raf = 0;
    const paint = () => {
      const left = Math.max(0, c.deadline - performance.now());
      if (clockFillRef.current) {
        clockFillRef.current.style.transform = `scaleX(${left / c.totalMs})`;
      }
      if (left > 0) raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    const id = window.setTimeout(() => {
      handleDoneRef.current?.(false, c.totalMs, t5(lang, map === 2 ? "twistClockFail" : "twistHeatFail"));
    }, Math.max(0, c.deadline - performance.now()));
    return () => { cancelAnimationFrame(raf); window.clearTimeout(id); };
  }, [phase, level, attempt, runId, map, lang, boost, fx.freezeSecs]);
  // Abyss/Doom spotlight follows finger/mouse over the trap.
  const spotRef = useRef(null);
  const moveSpot = (e) => {
    const el = spotRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--spot-y", `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  const roast = t3(lang, `roast${roastIdx}`).replace("{n}", level);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden" style={{ background: theme.sky }}>
      <Starfield />
      <div className="pointer-events-none absolute inset-x-0 top-14 z-0 flex justify-between px-2 text-3xl opacity-35" aria-hidden="true">
        <span className="animate-float">{theme.deco[0]}</span>
        <span className="animate-float">{theme.deco[1]}</span>
        <span className="animate-float">{theme.deco[2]}</span>
        <span className="animate-float">{theme.deco[3]}</span>
      </div>
      <div className={`${flash && animationsOn ? "animate-shake " : ""}mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-4 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-1.5 sm:max-w-xl lg:max-w-2xl`}>
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={exitRun}
            className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-white active:scale-95 ${quitArmed ? "border-red-300 bg-red-600" : "border-white/30 bg-black/30"}`}
          >
            <X className="h-3 w-3" /> {quitArmed ? t2(lang, "quitSure") : t3(lang, "exit")}
          </button>
          <button
            onClick={() => setPref?.("sound_on", !soundOn)}
            aria-pressed={soundOn}
            aria-label={soundOn ? "🔊" : "🔇"}
            className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-white/30 bg-black/30 px-2.5 py-1.5 text-white active:scale-95"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/60" />}
          </button>
          {adminMode && (phase === "play" || phase === "intro" || phase === "fail") && (
            <button onClick={adminSkip} aria-label="אדמין: דלג שלב"
              className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-amber-300/60 bg-amber-400/20 px-2.5 py-1.5 text-white active:scale-95">
              👑⏭️
            </button>
          )}
          <span className="min-w-0 truncate rounded-lg bg-black/25 px-2 py-1 text-xs font-bold uppercase tracking-[0.16em] text-white/90">
            {theme.icon} {t3(lang, "mapN").replace("{n}", map)} · {t3(lang, `mapName${map}`)} · {nick}{botTarget ? ` ${t3(lang, "vs")} ${botTarget.nickname}` : daily ? ` · ${t3(lang, "daily")}` : ""}
          </span>
        </div>

        <div className="mt-1.5 shrink-0">
          <HUD
            level={level}
            map={map}
            lives={lives}
            score={score}
            streak={streak}
            daily={daily}
            runCoins={runCoins}
            maxLives={maxHearts}
            bestLevel={prevBest.current.level}
            beatTarget={beatTarget}
          />
        </div>

        <div className="flex min-h-11 shrink-0 items-center">
          {phase === "play" && (
          <PowerUpBar
            profile={profile}
            meta={mapDef ? { timed: mapDef.kind !== "timing", hint: false } : meta}
            onPlus5={usePlus5}
            onHint={useHint}
            busy={busy}
          />
          )}
        </div>

        {phase === "play" && (
          <div key={`${level}-${attempt}-${runId}`}
            ref={spotRef}
            onPointerMove={moveSpot}
            onPointerDown={moveSpot}
            className={`twist-wrap twist-${twist.id} animate-level-in flex min-h-0 flex-1 flex-col`}>
            {clockSec > 0 && (
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-xs font-black text-white" dir="ltr">{map === 2 ? "☣️" : "🔥"} {clockSec.toFixed(0)}s</span>
                <div className={`twist-clock flex-1 ${map === 2 ? "twist-clock-toxic" : "twist-clock-heat"}`} aria-hidden="true">
                  <div ref={clockFillRef} className="twist-clock-fill" />
                </div>
              </div>
            )}
            <div className="twist-stage flex min-h-0 flex-1 flex-col"
              style={mirrorApplies(map, level) ? { transform: "scaleX(-1)" } : undefined}>
              {mapDef
                ? <MapGame def={mapDef} rng={rng} onDone={handleDone} boost={boost + fx.freezeSecs / 5} />
                : <LevelComponent rng={rng} onDone={handleDone} boost={boost + fx.freezeSecs / 5} hint={hint} map={map} soundOn={soundOn} firstRun={firstRun} />}
            </div>
            {twist.id === "cryo" && <div className="twist-overlay twist-frost" aria-hidden="true" />}
            {twist.id === "toxic" && <div className="twist-overlay twist-poison" aria-hidden="true" />}
            {(twist.id === "molten" || twist.id === "doom") && <div className="twist-overlay twist-ember" aria-hidden="true" />}
            {(twist.id === "abyss" || twist.id === "doom") && <div className="twist-overlay twist-dark" aria-hidden="true" />}
          </div>
        )}
      </div>

      {flash && animationsOn && (
        <div className="pointer-events-none fixed inset-0 z-50 animate-fail-flash bg-rose-600/30" />
      )}
      {gainFx && (
        <div key={gainFx.key} aria-live="polite"
          className="animate-gain-float pointer-events-none fixed left-1/2 top-[22%] z-50 -translate-x-1/2 rounded-full border-[3px] border-white bg-emerald-600 px-4 py-1.5 font-heading text-2xl font-extrabold text-white shadow-[0_6px_0_rgba(6,78,59,.8),0_16px_30px_rgba(0,0,0,.4)]">
          +{gainFx.pts.toLocaleString("en-US")} ⭐{gainFx.streak >= 3 ? ` 🔥×${gainFx.streak}` : ""}
        </div>
      )}

      {phase === "intro" && (
        <>
          <LevelIntro level={level} map={map} breather={breather} lives={lives} onSkip={goPlay} firstRun={firstRun} celebrateFirstWin={celebrateFirstWin} durationSec={introSec} />
          {botTarget && (
            <div className="fixed bottom-8 left-1/2 z-40 -translate-x-1/2 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
              {t3(lang, "beatBot").replace("{n}", botTarget.level).replace("{name}", () => botTarget.nickname).replace("{score}", botTarget.score.toLocaleString("en-US"))}
            </div>
          )}
          {beatTarget && (
            <div className={`fixed ${botTarget ? "bottom-20" : "bottom-8"} left-1/2 z-40 max-w-[92vw] -translate-x-1/2 truncate rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-200`}>
              {t4(lang, "beat_intro", { name: beatTarget.nick || "🎯", level: beatTarget.level, score: beatTarget.score.toLocaleString("en-US") })}
            </div>
          )}
        </>
      )}

      {phase === "fail" && (
        <FailScreen
          level={level}
          lives={lives}
          maxHearts={maxHearts}
          roast={roast}
          reason={reason}
          score={score}
          runCoins={runCoins}
          bestLevel={profile?.best_level || 0}
          shielded={shielded}
          onRetry={retry}
          onSkip={skipLevel}
          skipPrice={discountedPrice(SKIP_PRICE(level, map), profile)}
          canSkip={level < 10 && skipsUsed < MAX_SKIPS}
          skipsLeft={MAX_SKIPS - skipsUsed}
          skipTokens={profile?.skip_tokens || 0}
          freeSkips={freeSkips.current}
          busy={busy}
          profile={profile}
          firstRun={firstRun}
          isDaily={Boolean(daily)}
          dateKey={dateKey}
        />
      )}

      {phase === "end" && end && (
        <EndScreen
          level={end.level}
          score={end.score}
          bestStreak={end.bestStreak}
          durationMs={end.durationMs}
          won={end.won}
          newBest={!end.quit && prevBest.current.score > 0 && end.score > prevBest.current.score}
          prevBestScore={prevBest.current.score}
          rewards={rewards}
          profile={profile}
          roast={roast}
          reason={reason}
          onReviveVideo={reviveWithVideo}
          onRevive={reviveWithItem}
          reviveAvailable={(profile?.extra_lives || 0) > 0}
          onPlayAgain={playAgain}
          busy={busy}
          isDaily={Boolean(daily)}
          dateKey={dateKey}
          beatTarget={beatTarget}
          firstRun={firstRun}
        />
      )}
    </div>
  );
}

export default GameEngine;