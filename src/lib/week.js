// ISO week helpers for the weekly tournament.

export function isoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function nextMondayReset(now = new Date()) {
  const d = new Date(now);
  const day = d.getDay();
  const daysUntil = (8 - day) % 7 || 7;
  d.setDate(d.getDate() + daysUntil);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function msUntilReset(now = new Date()) {
  return Math.max(0, nextMondayReset(now).getTime() - now.getTime());
}

export function formatCountdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return { d, h, m, s, label: `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s` };
}

// 0 → week just started, 1 → week about to end. Drives bot score drift.
export function weekProgress(now = new Date()) {
  const msLeft = msUntilReset(now);
  const week = 7 * 86400000;
  return Math.min(1, Math.max(0, 1 - msLeft / week));
}

export function previousWeekKey(date = new Date()) {
  const d = new Date(date);
  d.setDate(d.getDate() - 7);
  return isoWeekKey(d);
}