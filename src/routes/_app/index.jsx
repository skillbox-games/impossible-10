import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Flame, Sparkles, Swords, UserPlus, Zap } from "lucide-react";
import { toast } from "sonner";
import { NeonButton } from "@/components/game/NeonButton";
import { Mascot } from "@/components/game/Mascot";
import { StreakFlame } from "@/components/game/StreakFlame";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { DailyRewardCard } from "@/components/home/DailyRewardCard";
import { MissionsCard } from "@/components/home/MissionsCard";
import { useProfile } from "@/lib/ProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, prettyDate, todayKey } from "@/lib/gameLogic";
import { isRegistered } from "@/lib/discount";
import { frameClass } from "@/lib/economy";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "IMPOSSIBLE 10 — Only 1% Beat Level 10" },
      {
        name: "description",
        content:
          "10 escalating traps. Unlimited free runs. Coins, skins and a weekly tournament. Only 1% beat Level 10.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { profile, ready, startProfile, claimDaily, claimMission } = useProfile();
  const { user } = useAuth();
  const [nick, setNick] = useState("");
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    setNick(window.localStorage.getItem(NICK_KEY) || "");
    setToday({ key: todayKey(), label: prettyDate() });
  }, []);

  const goPlay = (search) => navigate({ to: "/play", search });

  const begin = async () => {
    if (!ready) return;
    if (profile) return goPlay({ nick: profile.nickname });
    const clean = normalizeNick(nick);
    if (clean.length < 2) {
      toast.error("Pick a nickname with at least 2 characters");
      return;
    }
    setBusy(true);
    try {
      const p = await startProfile(clean);
      if (p) goPlay({ nick: p.nickname });
    } finally {
      setBusy(false);
    }
  };

  const onClaimDaily = async () => {
    const res = await claimDaily();
    if (res?.ok) {
      toast.success(`Day ${res.day} claimed`, {
        description: `+${res.reward.coins || 0} coins${res.reward.gems ? ` · +${res.reward.gems} gems` : ""}${res.reward.freeze ? ` · +${res.reward.freeze} 🧊` : ""}${res.usedFreeze ? " · Streak Freeze used" : ""}`,
      });
    }
  };

  const onClaimMission = async (mission) => {
    const res = await claimMission(mission);
    if (res?.ok) toast.success(`${mission.title} complete`, { description: "Reward added" });
    else if (res?.reason === "progress") toast.error("Not finished yet");
  };

  const copyInvite = async () => {
    if (!profile) return;
    const url = `${window.location.origin}/?ref=${encodeURIComponent(profile.nickname)}`;
    try {
      await navigator.clipboard.writeText(
        `I'm on IMPOSSIBLE 10 — only 1% beat Level 10. Join with my link and we both get bonus coins: ${url}`,
      );
      toast.success("Invite link copied", { description: "Both of you get bonus coins." });
    } catch {
      toast.error("Copy failed — long-press the address bar instead");
    }
  };

  const registered = isRegistered(profile);

  return (
    <div>
      <header className="relative text-center">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300">
          <Zap className="h-3 w-3" /> Unlimited free play
        </div>
        <h1 className="font-heading text-[3.1rem] leading-[0.85] text-white">
          <span className="block animate-flicker text-emerald-400 neon-text">IMPOSSIBLE</span>
          <span className="mt-1 block bg-gradient-to-r from-fuchsia-400 via-white to-cyan-300 bg-clip-text text-transparent">
            10
          </span>
        </h1>
        <p className="mt-3 text-sm font-medium text-white/55">
          Only <span className="font-bold text-white">1%</span> beat Level 10.
        </p>
      </header>

      <div className="mt-5">
        <Mascot mood="home" />
      </div>

      <section className="mt-5 rounded-2xl border border-white/10 bg-white/[0.045] p-4">
        {profile ? (
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/10 text-lg font-bold text-white",
                frameClass(profile.equipped_frame),
              )}
            >
              {profile.nickname.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{profile.nickname}</p>
              <p className="text-[11px] text-white/40">
                Best: Level {profile.best_level || 0} ·{" "}
                {Number(profile.best_score || 0).toLocaleString("en-US")} pts
              </p>
            </div>
            <Link
              to="/settings"
              className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/50"
            >
              Edit
            </Link>
          </div>
        ) : (
          <>
            <label
              htmlFor="nickname"
              className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.2em] text-white/40"
            >
              Your nickname
            </label>
            <input
              id="nickname"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              maxLength={16}
              placeholder="e.g. NeonThumb"
              autoComplete="off"
              className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3 text-base font-medium text-white placeholder:text-white/25 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
            />
            <p className="mt-1.5 text-[11px] text-white/35">
              No login needed — play as a guest right now.
            </p>
          </>
        )}

        <div className="mt-4 grid gap-2.5">
          <NeonButton
            size="lg"
            onClick={begin}
            disabled={busy || !ready}
            className="w-full animate-pulse-ring"
          >
            <Sparkles className="h-5 w-5" /> {profile ? "PLAY" : "CREATE PROFILE & PLAY"}
          </NeonButton>
          <div className="grid grid-cols-2 gap-2.5">
            <NeonButton
              variant="accent"
              onClick={() => goPlay({ daily: today?.key || "" })}
              className="w-full"
            >
              <Flame className="h-4 w-4" /> Daily
            </NeonButton>
            <NeonButton as={Link} to="/map" variant="ghost" className="w-full">
              <Swords className="h-4 w-4" /> Level map
            </NeonButton>
          </div>
        </div>
        <p className="mt-2 text-center text-[10px] uppercase tracking-[0.16em] text-white/30">
          Unlimited retries · Daily Challenge · {today?.label || "today"}
        </p>
      </section>

      {profile && (
        <>
          <div className="mt-4">
            <StreakFlame
              streak={profile.daily_streak || 0}
              claimedToday={Boolean(today?.key) && profile.last_daily_claim === today?.key}
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Best level" value={profile.best_level || 0} tone="text-emerald-300" />
            <Stat
              label="Best score"
              value={Number(profile.best_score || 0).toLocaleString("en-US")}
              tone="text-white"
            />
            <Stat label="Runs" value={profile.games_played || 0} tone="text-fuchsia-300" />
          </div>

          <div className="mt-4">
            <DailyRewardCard profile={profile} onClaim={onClaimDaily} busy={busy} />
          </div>

          <div className="mt-4">
            <MissionsCard profile={profile} onClaim={onClaimMission} compact />
          </div>
          <Link
            to="/achievements"
            className="mt-2 flex items-center justify-center gap-1 text-[11px] font-bold uppercase tracking-wider text-white/40"
          >
            All missions & badges <ArrowRight className="h-3 w-3" />
          </Link>
        </>
      )}

      {!registered && (
        <div className="mt-4">
          <RegisterPrompt
            context={
              user
                ? "Finish setting up your account to save progress and enter the tournament."
                : "Guests play free forever. Register to save progress, enter the tournament and get 10% off the shop for 48 hours."
            }
          />
        </div>
      )}

      {registered && (
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.07] px-4 py-3">
          <span className="text-base">✅</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-white">
              {profile?.email || user?.email || "Account linked"}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-emerald-300/80">
              Progress saved · tournament unlocked
            </p>
          </div>
        </div>
      )}

      <section className="mt-5 grid grid-cols-2 gap-2">
        <Tile to="/shop" icon="🛍" title="Shop" sub="Power-ups & skins" />
        <Tile to="/tournament" icon="⚔️" title="Tournament" sub="Weekly prizes" />
        <Tile to="/leaderboard" icon="🏆" title="Ranks" sub="Top 20 + bots" />
        <Tile to="/how-to-play" icon="📖" title="How to play" sub="Read the rules" />
      </section>

      <button
        onClick={copyInvite}
        disabled={!profile}
        className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-cyan-400/25 bg-cyan-400/[0.07] p-3.5 text-left disabled:opacity-40"
      >
        <UserPlus className="h-5 w-5 shrink-0 text-cyan-300" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">Invite a friend</span>
          <span className="block text-[11px] text-white/45">
            Copy your link — you both get bonus coins
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-cyan-300" />
      </button>

      <section className="mt-4 rounded-2xl border border-fuchsia-400/25 bg-fuchsia-500/[0.06] p-4">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-fuchsia-500/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest text-fuchsia-300">
            Premium
          </span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/35">
            In the shop
          </span>
        </div>
        <p className="font-heading mt-2 text-lg text-white">Real-money packs are coming soon</p>
        <p className="mt-1 text-[11px] text-white/45">
          Everything today is earned with coins and gems. No card needed.
        </p>
        <Link
          to="/shop"
          className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-fuchsia-300"
        >
          Browse the shop <ArrowRight className="h-3 w-3" />
        </Link>
      </section>

      <footer className="mt-6 border-t border-white/10 pt-4 text-center">
        <div className="flex items-center justify-center gap-4 text-[10px] font-bold uppercase tracking-wider text-white/40">
          <Link to="/privacy" className="hover:text-white/70">
            Privacy
          </Link>
          <Link to="/terms" className="hover:text-white/70">
            Terms
          </Link>
          <Link to="/how-to-play" className="hover:text-white/70">
            Rules
          </Link>
        </div>
        <p className="mt-2 text-[10px] text-white/25">
          IMPOSSIBLE 10 · free forever · unlimited plays
        </p>
      </footer>
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.035] px-2 py-2.5 text-center">
      <p className={cn("font-heading text-lg leading-none", tone)}>{value}</p>
      <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/30">{label}</p>
    </div>
  );
}

function Tile({ to, icon, title, sub }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.035] p-3 transition-colors hover:bg-white/[0.07]"
    >
      <span className="text-lg">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-bold text-white">{title}</span>
        <span className="block truncate text-[10px] text-white/35">{sub}</span>
      </span>
    </Link>
  );
}