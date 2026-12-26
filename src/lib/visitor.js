// Hashed device id for counting UNIQUE visitors (owner-only stats).
//
// A random device id lives only in this browser's local storage
// (the same on-device id the referral anti-farm check uses). It is
// NEVER sent anywhere raw: the visit counter stores only a SHA-256
// hash of it, domain-separated with its own prefix so the visitor
// hash can never be matched against the referral device hash.
// No IP address is involved. Clearing browser data mints a new id,
// so "unique visitors" means unique browser/device ids, not people.
// Everything here fails silent (null) and never breaks the game.

export const DEVICE_ID_KEY = "imp10_device_id";

// Only a plain lowercase SHA-256 hex digest survives; else null.
export function normalizeVisitorHash(value) {
  if (typeof value !== "string") return null;
  const hash = value.trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(hash) ? hash : null;
}

function defaultStorage() {
  try { return typeof window !== "undefined" ? window.localStorage : null; }
  catch { return null; }
}

function defaultCrypto() {
  try {
    if (typeof window !== "undefined" && window.crypto) return window.crypto;
  } catch { /* fall through */ }
  return typeof globalThis !== "undefined" ? globalThis.crypto : null;
}

// Read the on-device random id, minting+persisting one if needed.
// Returns null when storage is unavailable — callers must not invent
// a shared fallback id (every no-storage browser would look identical).
export function readOrCreateDeviceId({ storage, cryptoImpl } = {}) {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return null;
  try {
    const existing = store.getItem(DEVICE_ID_KEY);
    if (typeof existing === "string" && existing.length >= 8 && existing.length <= 128) {
      return existing;
    }
    const cryptoObj = cryptoImpl === undefined ? defaultCrypto() : cryptoImpl;
    const id = cryptoObj?.randomUUID
      ? cryptoObj.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    store.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch { return null; }
}

// SHA-256 hex of a string via WebCrypto, or null when unavailable.
// (No weak-hash fallback: a visitor hash we cannot compute properly
// is simply not stored, and that visit counts as unknown-unique.)
export async function sha256Hex(text, cryptoImpl) {
  try {
    const cryptoObj = cryptoImpl === undefined ? defaultCrypto() : cryptoImpl;
    if (!cryptoObj?.subtle?.digest) return null;
    const buf = await cryptoObj.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch { return null; }
}

// The visitor hash stored in page_views.visitor_hash, or null.
// Prefix differs from the referral hash ("trap-town-10:<id>") on
// purpose: the two hashes of the same device cannot be linked.
export async function visitorHash({ storage, cryptoImpl } = {}) {
  const id = readOrCreateDeviceId({ storage, cryptoImpl });
  if (!id) return null;
  return normalizeVisitorHash(await sha256Hex(`trap-town-10-visitor:${id}`, cryptoImpl));
}

// Ordered insert payloads for one visit, richest first. Before the
// owner runs supabase-country.sql a column may not exist yet, so the
// caller retries with fewer fields and the visit still counts:
// full -> country only -> visitor only -> plain.
export function visitPayloads(countryCode, hash) {
  const country = typeof countryCode === "string" && /^[A-Z]{2}$/.test(countryCode)
    ? countryCode : null;
  const visitor = normalizeVisitorHash(hash);
  const payloads = [];
  if (country && visitor) payloads.push({ country_code: country, visitor_hash: visitor });
  if (country) payloads.push({ country_code: country });
  if (visitor) payloads.push({ visitor_hash: visitor });
  payloads.push({});
  return payloads;
}
