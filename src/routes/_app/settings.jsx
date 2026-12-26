import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { LogOut, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { LanguageGrid } from "@/components/game/LanguagePicker";
import { t, useLang } from "@/lib/i18n";
import { useProfile } from "@/lib/ProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { isRegistered } from "@/lib/discount";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: "Settings — IMPOSSIBLE 10" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { profile, setPref, resetProfile, deleteProfile } = useProfile();
  const { user, logout } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);
  const lang = useLang();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const registered = isRegistered(profile);

  const toggle = async (key) => {
    if (!profile) return;
    await setPref(key, !(profile[key] !== false));
  };

  const copyInvite = async () => {
    if (!profile) return;
    const url = `${window.location.origin}${window.location.pathname}#/play?ref=${encodeURIComponent(profile.nickname)}`;
    try {
      await navigator.clipboard.writeText(
        `Play IMPOSSIBLE 10 with me — only 1% beat Level 10. We both get bonus coins: ${url}`,
      );
      toast.success("Invite link copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  const doReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    await resetProfile();
    setConfirmReset(false);
    toast.success("Profile reset — coins, items and progress cleared");
  };

  const doDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      window.setTimeout(() => setConfirmDelete(false), 5000);
      return;
    }
    const ok = await deleteProfile();
    setConfirmDelete(false);
    if (ok) toast.success("Your game data has been deleted");
    else toast.error("Could not delete — try again");
  };

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🦊</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">⚙️ {t(lang, "settings")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">{profile?.nickname || "Guest"} · {profile?.trophies || 0} 🏆</p>
      </header>

      <div className="panel-dark mt-4 p-4">
        <p className="font-heading mb-3 text-lg font-extrabold text-white text-outline-sm">🌍 {t(lang, "language")}</p>
        <LanguageGrid />
      </div>

      <div className="panel-dark mt-4 p-4">
        <p className="text-sm font-bold text-white">{profile?.nickname || "No profile yet"}</p>
        <p className="mt-1 text-sm text-white/40">
          {registered
            ? "Progress saved to your account."
            : "Guest profile — saved on this device under this nickname."}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Mini label="Coins" value={profile?.coins || 0} />
          <Mini label="Gems" value={profile?.gems || 0} />
          <Mini label="Best level" value={profile?.best_level || 0} />
        </div>
      </div>

      <div className="mt-3">
        {registered ? (
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.07] p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
              <p className="text-sm font-bold uppercase tracking-[0.22em] text-emerald-300">
                Account
              </p>
            </div>
            <p className="mt-2 truncate text-sm font-bold text-white">
              {profile?.email || user?.email || "Registered player"}
            </p>
            <p className="mt-1 text-sm text-white/45">
              Tournament unlocked · progress saved across devices
            </p>
            <button
              onClick={logout}
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        ) : (
          <RegisterPrompt context="Register free to save progress, enter the tournament and get 10% off the shop for 48 hours." />
        )}
      </div>

      <div className="mt-4 grid gap-2">
        <Toggle
          label="Mascot"
          desc="The robot that judges you"
          on={profile?.mascot_on !== false}
          onClick={() => toggle("mascot_on")}
        />
        <Toggle
          label="Sound"
          desc="Beeps, stars and booms"
          on={profile?.sound_on !== false}
          onClick={() => toggle("sound_on")}
        />
        <Toggle
          label="Animations"
          desc="Glow, shake and confetti"
          on={profile?.animations_on !== false}
          onClick={() => toggle("animations_on")}
        />
      </div>

      <div className="mt-4 grid gap-2">
        <button
          onClick={copyInvite}
          disabled={!profile}
          className="rounded-xl border border-cyan-400/30 bg-cyan-400/[0.08] px-4 py-3 text-left disabled:opacity-40"
        >
          <span className="block text-sm font-bold text-white">Invite a friend</span>
          <span className="block text-sm text-white/45">
            Copy your link — both of you get coins
          </span>
        </button>
        <Link
          to="/how-to-play"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
        >
          <span className="block text-sm font-bold text-white">How to play</span>
          <span className="block text-sm text-white/45">Rules, levels and power-ups</span>
        </Link>
        <Link
          to="/achievements"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
        >
          <span className="block text-sm font-bold text-white">Badges & missions</span>
          <span className="block text-sm text-white/45">Everything you can unlock</span>
        </Link>
        {!registered && (
          <Link
            to="/register"
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
          >
            <UserPlus className="h-4 w-4 shrink-0 text-white/50" />
            <span className="min-w-0">
              <span className="block text-sm font-bold text-white">Register free</span>
              <span className="block text-sm text-white/45">Tournament + 10% off shop for 48h</span>
            </span>
          </Link>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/35">Payments</p>
        <p className="mt-1 text-sm leading-relaxed text-white/45">
          Premium packs are marked coming soon. Nothing in this game charges real money, and it never
          asks for card or bank details. Chests use game coins only.
        </p>
      </div>

      <div className="mt-4 grid gap-2">
        <Link
          to="/privacy"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-white/70"
        >
          Privacy Policy
        </Link>
        <Link
          to="/terms"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-white/70"
        >
          Terms of Service
        </Link>
      </div>

      <button
        onClick={doReset}
        className={cn(
          "mt-4 w-full rounded-xl border px-4 py-3 text-sm font-bold uppercase tracking-wider transition-colors",
          confirmReset
            ? "border-rose-500 bg-rose-500/20 text-rose-200"
            : "border-rose-500/30 bg-rose-500/10 text-rose-300",
        )}
      >
        {confirmReset ? "Tap again to confirm reset" : "Reset progress"}
      </button>
      <p className="mt-2 text-center text-xs text-white/25">
        Clears coins, gems, items, badges and stats for this nickname.
      </p>

      <button
        onClick={doDelete}
        className={cn(
          "mt-4 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[12px] font-bold uppercase tracking-wider transition-colors",
          confirmDelete
            ? "border-rose-500 bg-rose-500/25 text-white"
            : "border-white/10 bg-white/[0.03] text-white/45",
        )}
      >
        <Trash2 className="h-4 w-4" />
        {confirmDelete ? "Tap again to delete everything" : "Delete my data"}
      </button>
      <p className="mt-2 text-center text-xs text-white/25">
        Deletes your cloud profile and progress, removes local data and signs you out. To also erase the sign-in email identity, email skillbox@muse.ai.
      </p>
    </div>
  );
}

function Mini({ label, value }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/20 py-2">
      <p className="font-heading text-sm text-white">{Number(value).toLocaleString("en-US")}</p>
      <p className="text-sm uppercase tracking-[0.14em] text-white/30">{label}</p>
    </div>
  );
}

function Toggle({ label, desc, on, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white">{label}</p>
        <p className="text-sm text-white/40">{desc}</p>
      </div>
      <span
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
          on ? "bg-emerald-400" : "bg-white/15",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all",
            on ? "left-[22px]" : "left-0.5",
          )}
        />
      </span>
    </button>
  );
}