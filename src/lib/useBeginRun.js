import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useProfile } from "@/lib/ProfileContext";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, randomGuestNick, todayKey } from "@/lib/gameLogic";
import { useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";
import { playTone } from "@/lib/sound";
import { currentBeatTarget } from "@/lib/share";

// Shared PLAY logic (v37): the home hero button, the daily button and
// the bottom-nav PLAY button all start a run through here, so they can
// never drift apart again (bottom-nav PLAY used to just go home).
// PLAY must always start a run: a profile-save failure toasts and falls
// back to an unsaved guest run instead of dead-ending on the home page.
export function useBeginRun({ nick = "", setNick } = {}) {
  const lang = useLang();
  const { profile, ready, startProfile } = useProfile();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Tapping PLAY before the profile finished loading waits for it
  // (bounded) instead of silently doing nothing.
  const waitReady = async () => {
    for (let i = 0; i < 60 && !readyRef.current; i++) {
      await new Promise((r) => window.setTimeout(r, 50));
    }
    return readyRef.current;
  };

  const guestNick = () => {
    let stored = "";
    try { stored = window.localStorage.getItem(NICK_KEY) || ""; } catch { /* storage unavailable */ }
    let clean = normalizeNick(nick || stored);
    if (clean.length < 2) { clean = randomGuestNick(); setNick?.(clean); }
    return clean;
  };

  const goPlay = (search) => navigate({ to: "/play", search });

  // Create the silent guest profile if there is none yet (wheel prizes
  // need somewhere to land). Returns the profile or null.
  const ensureProfile = async () => {
    if (profileRef.current) return profileRef.current;
    if (busyRef.current) return null;
    busyRef.current = true; setBusy(true);
    try {
      if (!(await waitReady())) return null;
      if (profileRef.current) return profileRef.current;
      return await startProfile(guestNick());
    } catch (e) {
      console.error("guest profile failed", e);
      toast.error(t4(lang, "play_guestFallback"));
      return null;
    } finally { busyRef.current = false; setBusy(false); }
  };

  const beginRun = async (dailyKey = "") => {
    if (busyRef.current) return;
    playTone("click", profileRef.current?.sound_on !== false);
    // Beat-me link landing: carry the display-only duel target into the
    // run. A daily target from today starts today's seeded Daily
    // Challenge (same traps = fair duel); an older daily target falls
    // back to a classic run chasing the same score.
    const beat = currentBeatTarget(profileRef.current?.nickname || nick);
    const effectiveDaily = dailyKey || (beat?.daily === todayKey() ? beat.daily : "");
    const searchFor = (name, map) => ({
      nick: name,
      ...(effectiveDaily ? { daily: effectiveDaily } : map ? { map } : {}),
      ...(beat ? { rival: beat.nick, beat: beat.score, lvl: beat.level } : {}),
    });
    if (profileRef.current) {
      goPlay(searchFor(profileRef.current.nickname, profileRef.current.current_map || 1));
      return;
    }
    busyRef.current = true; setBusy(true);
    const clean = guestNick();
    try {
      if (!(await waitReady())) {
        // Profile load never finished: guest fallback, run still starts.
        toast.error(t4(lang, "play_guestFallback"));
        goPlay(searchFor(clean));
        return;
      }
      if (profileRef.current) {
        goPlay(searchFor(profileRef.current.nickname, profileRef.current.current_map || 1));
        return;
      }
      const p = await startProfile(clean);
      if (p) {
        goPlay(searchFor(p.nickname));
      } else {
        // Nickname rejected (invalid/registered — startProfile already
        // toasted why): never play under that name, fall back to a
        // random guest so PLAY still starts a run.
        const guest = randomGuestNick();
        setNick?.(guest);
        goPlay(searchFor(guest));
      }
    } catch (e) {
      console.error("begin run failed", e);
      toast.error(t4(lang, "play_guestFallback"));
      goPlay(searchFor(clean));
    } finally { busyRef.current = false; setBusy(false); }
  };

  const begin = () => beginRun("");
  const beginDaily = () => beginRun(todayKey());

  return { begin, beginDaily, ensureProfile, busy, ready };
}
