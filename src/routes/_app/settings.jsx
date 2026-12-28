import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeftRight, LogIn, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { LanguageGrid } from "@/components/game/LanguagePicker";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { getLargeText, setLargeText } from "@/lib/a11y";
import { useProfile } from "@/lib/ProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { isRegistered } from "@/lib/discount";
import { cn } from "@/lib/utils";
import { VerifiedBadge } from "@/components/game/VerifiedNick";
import { AdminPanel } from "@/components/game/AdminPanel";
import { OnboardingTour, GuideButton } from "@/components/game/OnboardingTour";
import { isAdminNick } from "@/lib/admin";
import { validateNickname, nicknameChangeCost } from "@/lib/gameLogic";
import { IS_PORTAL } from "@/lib/portal";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: "Settings — TRAP TOWN 10" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { profile, setPref, resetProfile, deleteProfile, detachAccount, changeNickname } = useProfile();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);
  const lang = useLang();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [largeText, setLargeTextState] = useState(() => getLargeText() || profile?.large_text === true);
  useEffect(() => { if (profile?.large_text === true) setLargeTextState(true); }, [profile?.large_text]);

  const registered = isRegistered(profile);
  const signedIn = registered || !!user;
  const accountEmail = profile?.email || user?.email || "";
  const [confirmSignOut, setConfirmSignOut] = useState(null); // null | "out" | "switch"
  const [nickInput, setNickInput] = useState("");
  const [nickError, setNickError] = useState("");
  const [pendingNick, setPendingNick] = useState(null); // validated name awaiting cost confirmation
  const [busyNick, setBusyNick] = useState(false);
  const nickCost = nicknameChangeCost(profile);
  const [syncFailed, setSyncFailed] = useState(false);
  const [busySignOut, setBusySignOut] = useState(false);

  // Sign out / switch account: flush progress to the old account's cloud
  // row + wipe the local copy (detachAccount), then end the Supabase
  // session and clear the registered flag (logout) so a fresh guest, a
  // login, or a brand-new registration are all possible afterwards.
  const doSignOut = async () => {
    if (busySignOut || !confirmSignOut) return;
    setBusySignOut(true);
    try {
      const res = await detachAccount({ force: syncFailed });
      if (!res?.ok) { setSyncFailed(true); return; }
      const target = confirmSignOut;
      await logout();
      setConfirmSignOut(null); setSyncFailed(false);
      toast.success(t4(lang, "acct_signedOut"));
      if (target === "switch") navigate({ to: "/register", search: { mode: "login" } });
    } finally { setBusySignOut(false); }
  };


  // Nickname change: validate instantly, then a confirm dialog that
  // shows the exact cost (first change free, then 5 gems) before any
  // gems move. changeNickname re-checks everything server-side.
  const nickErrorText = (reason) => t4(lang, {
    short: "nickc_errShort", long: "nickc_errLong", chars: "nickc_errChars",
    profanity: "nickc_errProfanity", reserved: "nickc_errReserved",
    same: "nickc_errSame", taken: "nickc_errTaken", locked: "nickc_errLocked",
  }[reason] || "nickc_errCloud", { n: nickCost });
  const submitNick = (e) => {
    e.preventDefault();
    if (!profile || busyNick) return;
    const check = validateNickname(nickInput);
    if (!check.ok) { setNickError(nickErrorText(check.reason)); return; }
    if (check.nick === profile.nickname) { setNickError(nickErrorText("same")); return; }
    if ((profile.gems || 0) < nickCost) {
      setNickError(t4(lang, "nickc_errFunds", { n: nickCost }));
      return;
    }
    setNickError("");
    setPendingNick(check.nick);
  };
  const doChangeNick = async () => {
    if (!pendingNick || busyNick) return;
    setBusyNick(true);
    try {
      const res = await changeNickname(pendingNick);
      if (res.ok) {
        toast.success(t4(lang, "nickc_success", { name: res.nickname }));
        setNickInput("");
        setPendingNick(null);
        setNickError("");
      } else {
        setPendingNick(null);
        setNickError(res.reason === "funds"
          ? t4(lang, "nickc_errFunds", { n: res.cost })
          : nickErrorText(res.reason));
      }
    } finally { setBusyNick(false); }
  };

  const toggle = async (key) => {
    if (!profile) return;
    await setPref(key, !(profile[key] !== false));
  };

  const copyInvite = async () => {
    if (!profile) return;
    const url = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(profile.nickname)}`;
    try {
      await navigator.clipboard.writeText(
        t2(lang, "inviteTextSettings", { url }),
      );
      toast.success(t2(lang, "inviteCopied"),
        registered ? undefined : { description: t2(lang, "inviteNeedRegister") });
    } catch {
      toast.error(t2(lang, "copyFailed"));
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
    toast.success(t2(lang, "profileResetToast"));
  };

  const doDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      window.setTimeout(() => setConfirmDelete(false), 5000);
      return;
    }
    const ok = await deleteProfile();
    setConfirmDelete(false);
    if (ok) toast.success(t2(lang, "dataDeletedToast"));
    else toast.error(t2(lang, "deleteFailedToast"));
  };

  return (
    <div>
      <OnboardingTour auto={false} />
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🦊</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">⚙️ {t(lang, "settings")}</h1>
        <p className="relative mt-1 flex items-center justify-center gap-1.5 text-sm font-bold text-white/90 text-outline-sm">{profile?.nickname || t2(lang, "guest")}<VerifiedBadge show={!IS_PORTAL && registered} /> · {profile?.trophies || 0} 🏆</p>
      </header>

      <div className="panel-dark mt-4 p-4">
        <p className="font-heading mb-3 text-lg font-extrabold text-white text-outline-sm">🌍 {t(lang, "language")}</p>
        <LanguageGrid />
      </div>

      <div className="panel-dark mt-4 p-4">
        <p className="flex items-center gap-1.5 text-sm font-bold text-white">{profile?.nickname || t2(lang, "noProfile")}<VerifiedBadge show={!IS_PORTAL && registered} /></p>
        <p className="mt-1 text-sm text-white/70">
          {registered
            ? t2(lang, "progressSavedAccount")
            : t2(lang, "guestProfileDesc")}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Mini label={t2(lang, "coins")} value={profile?.coins || 0} />
          <Mini label={t2(lang, "gems")} value={profile?.gems || 0} />
          <Mini label={t(lang, "bestLevel")} value={profile?.best_level || 0} />
        </div>
      </div>

      {!IS_PORTAL && isAdminNick(profile?.nickname) && <AdminPanel />}

      <div className="panel-dark mt-4 p-4">
        <p className="font-heading text-lg font-extrabold text-white text-outline-sm">{t4(lang, "nickc_title")}</p>
        <p className="mt-1 text-sm text-white/70">
          {nickCost === 0
            ? t4(lang, "nickc_descFree")
            : t4(lang, "nickc_descCost", { n: nickCost })}
        </p>
        <form onSubmit={submitNick} className="mt-3">
          <label htmlFor="settings-nick" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/75">
            {t(lang, "nickname")}
          </label>
          <input
            id="settings-nick"
            value={nickInput}
            onChange={(e) => { setNickInput(e.target.value); setNickError(""); }}
            placeholder={profile?.nickname || t(lang, "home_nickPlaceholder")}
            autoComplete="nickname"
            aria-invalid={Boolean(nickError)}
            aria-describedby={nickError ? "settings-nick-error" : undefined}
            disabled={!profile || busyNick}
            className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-base text-white placeholder:text-white/80 focus:border-emerald-400/60 focus:outline-none disabled:opacity-50"
          />
          {nickError && (
            <p id="settings-nick-error" role="alert" className="mt-2 text-sm font-bold text-rose-300">
              {nickError}
            </p>
          )}
          <button
            type="submit"
            disabled={!profile || busyNick || !nickInput.trim()}
            className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#04121a] active:scale-95 disabled:opacity-50"
          >
            {nickCost === 0
              ? t4(lang, "nickc_buttonFree")
              : t4(lang, "nickc_buttonCost", { n: nickCost })}
          </button>
        </form>
        {pendingNick && (
          <div role="alertdialog" aria-label={t4(lang, "nickc_confirmTitle")} className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/[0.08] p-3">
            <p className="text-sm font-extrabold text-amber-100">{t4(lang, "nickc_confirmTitle")}</p>
            <p className="mt-1 break-words text-sm font-bold text-white">
              {t4(lang, "nickc_confirmBody", { old: profile?.nickname || "", new: pendingNick })}
            </p>
            <p className="mt-1 text-sm font-bold text-amber-100">
              {nickCost === 0
                ? t4(lang, "nickc_costFreeLine")
                : t4(lang, "nickc_costGemsLine", {
                  n: nickCost,
                  balance: profile?.gems || 0,
                  after: (profile?.gems || 0) - nickCost,
                })}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={doChangeNick}
                disabled={busyNick}
               
                className="flex h-11 items-center justify-center rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#04121a] active:scale-95 disabled:opacity-50"
              >
                {nickCost === 0
                  ? t4(lang, "nickc_confirmFree")
                  : t4(lang, "nickc_confirmCost", { n: nickCost })}
              </button>
              <button
                onClick={() => setPendingNick(null)}
                disabled={busyNick}
                className="h-11 rounded-xl border border-white/20 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95 disabled:opacity-50"
              >
                {t4(lang, "acct_cancel")}
              </button>
            </div>
          </div>
        )}
      </div>

      {!IS_PORTAL && (
      <div className="mt-3">
        {signedIn ? (
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.07] p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
              <p className="text-sm font-bold uppercase tracking-[0.22em] text-emerald-300">
                {t2(lang, "account")}
              </p>
            </div>
            <p className="mt-2 truncate text-sm font-bold text-white">
              {accountEmail || t2(lang, "registeredPlayer")}
            </p>
            <p className="mt-1 text-sm text-white/70">
              {t2(lang, "tourneyUnlockedDesc")}
            </p>
            {confirmSignOut ? (
              <div role="alert" className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/[0.08] p-3">
                <p className="text-sm font-bold leading-relaxed text-amber-100">
                  {syncFailed
                    ? t4(lang, "acct_syncFail")
                    : t4(lang, "acct_signOutWarn", { email: accountEmail || t2(lang, "registeredPlayer") })}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    onClick={doSignOut}
                    disabled={busySignOut}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 text-sm font-bold uppercase tracking-wider text-white active:scale-95 disabled:opacity-50"
                  >
                    <LogOut className="h-4 w-4" /> {syncFailed ? t4(lang, "acct_signOutAnyway") : t4(lang, "acct_signOutConfirm")}
                  </button>
                  <button
                    onClick={() => { setConfirmSignOut(null); setSyncFailed(false); }}
                    disabled={busySignOut}
                    className="h-11 rounded-xl border border-white/20 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95 disabled:opacity-50"
                  >
                    {t4(lang, "acct_cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  onClick={() => setConfirmSignOut("switch")}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#04121a] active:scale-95"
                >
                  <ArrowLeftRight className="h-4 w-4" /> {t4(lang, "acct_switch")}
                </button>
                <button
                  onClick={() => setConfirmSignOut("out")}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
                >
                  <LogOut className="h-4 w-4" /> {t2(lang, "signOut")}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            <RegisterPrompt context={t2(lang, "registerContext")} />
            <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm leading-relaxed text-white/75">
              {t4(lang, "acct_guestDesc")}
            </p>
            <Link
              to="/register"
              search={{ mode: "login" }}
              className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
            >
              <LogIn className="h-4 w-4" /> {t4(lang, "acct_login")}
            </Link>
          </div>
        )}
      </div>
      )}

      <div className="mt-4 grid gap-2">
        <Toggle
          label={t2(lang, "mascot")}
          desc={t2(lang, "mascotDesc")}
          on={profile?.mascot_on !== false}
          onClick={() => toggle("mascot_on")}
        />
        <Toggle
          label={t2(lang, "sound")}
          desc={t2(lang, "soundDesc")}
          on={profile?.sound_on !== false}
          onClick={() => toggle("sound_on")}
        />
        <Toggle
          label={t2(lang, "animations")}
          desc={t2(lang, "animationsDesc")}
          on={profile?.animations_on !== false}
          onClick={() => toggle("animations_on")}
        />
        <Toggle
          label={t4(lang, "a11y_largeText")}
          desc={t4(lang, "a11y_largeTextDesc")}
          on={largeText}
          onClick={() => {
            const next = !largeText;
            setLargeTextState(next);
            setLargeText(next);
            if (profile) setPref("large_text", next);
          }}
        />
      </div>

      <div className="mt-4 grid gap-2">
        <button
          onClick={copyInvite}
          disabled={!profile}
          className="rounded-xl border border-cyan-400/30 bg-cyan-400/[0.08] px-4 py-3 text-left disabled:opacity-40"
        >
          <span className="block text-sm font-bold text-white">{t2(lang, "inviteFriend")}</span>
          <span className="block text-sm text-white/70">
            {t2(lang, "inviteFriendDesc")}
          </span>
          <span className="mt-1 block text-sm font-semibold text-white/70">
            {registered ? t4(lang, "invite_steps") : t4(lang, "invite_registerFirst")}
          </span>
        </button>
        <GuideButton className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-400/[0.10] px-4 py-3 text-left text-white" />
        <Link
          to="/how-to-play"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
        >
          <span className="block text-sm font-bold text-white">{t2(lang, "howToPlayTitle")}</span>
          <span className="block text-sm text-white/70">{t2(lang, "howToPlayDesc")}</span>
        </Link>
        <Link
          to="/achievements"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
        >
          <span className="block text-sm font-bold text-white">{t2(lang, "badgesMissions")}</span>
          <span className="block text-sm text-white/70">{t2(lang, "badgesDesc")}</span>
        </Link>
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">{t2(lang, "payments")}</p>
        <p className="mt-1 text-sm leading-relaxed text-white/70">{t2(lang, "paymentsDesc")}</p>
      </div>

      <div className="mt-4 grid gap-2">
        <Link
          to="/privacy"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-white/70"
        >
          {t2(lang, "privacyPolicy")}
        </Link>
        <Link
          to="/terms"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-white/70"
        >
          {t2(lang, "termsOfService")}
        </Link>
        <Link
          to="/accessibility"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
        >
          <span className="block text-sm font-bold text-white">{t4(lang, "a11y_statement")}</span>
          <span className="block text-sm text-white/70">{t4(lang, "a11y_statementDesc")}</span>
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
        {confirmReset ? t2(lang, "tapAgainReset") : t2(lang, "resetProgress")}
      </button>
      <p className="mt-2 text-center text-xs text-white/75">
        {t2(lang, "resetDesc")}
      </p>

      <button
        onClick={doDelete}
        className={cn(
          "mt-4 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[12px] font-bold uppercase tracking-wider transition-colors",
          confirmDelete
            ? "border-rose-500 bg-rose-500/25 text-white"
            : "border-white/10 bg-white/[0.03] text-white/70",
        )}
      >
        <Trash2 className="h-4 w-4" />
        {confirmDelete ? t2(lang, "tapAgainDelete") : t2(lang, "deleteMyData")}
      </button>
      <p className="mt-2 text-center text-xs text-white/75">
        {t2(lang, "deleteDesc")}
      </p>
    </div>
  );
}

function Mini({ label, value }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/20 py-2">
      <p className="font-heading text-sm text-white">{Number(value).toLocaleString("en-US")}</p>
      <p className="text-sm uppercase tracking-[0.14em] text-white/70">{label}</p>
    </div>
  );
}

function Toggle({ label, desc, on, onClick }) {
  return (
    <button
      onClick={onClick}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white">{label}</p>
        <p className="text-sm text-white/70">{desc}</p>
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