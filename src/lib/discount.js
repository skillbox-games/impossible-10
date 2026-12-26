// 48-hour 10% shop discount granted to players who register an account.

export const DISCOUNT_PCT = 10;
export const DISCOUNT_HOURS = 48;
export const DISCOUNT_MS = DISCOUNT_HOURS * 60 * 60 * 1000;

export function discountEndsAt(profile) {
  const ms = Date.parse(profile?.shop_discount_until || "");
  return Number.isFinite(ms) ? ms : 0;
}

export function isDiscountActive(profile, now = Date.now()) {
  return discountEndsAt(profile) > now;
}

export function discountedPrice(price, profile, now = Date.now()) {
  if (!price || !isDiscountActive(profile, now)) return price;
  return Math.max(1, Math.ceil(price * (1 - DISCOUNT_PCT / 100)));
}

export function discountRemaining(profile, now = Date.now()) {
  return Math.max(0, discountEndsAt(profile) - now);
}

export function formatDiscountTimer(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function isRegistered(profile) {
  return Boolean(profile?.user_id || profile?.registered);
}