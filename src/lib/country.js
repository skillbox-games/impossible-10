// Private aggregate country for the owner-only visit counter.
//
// Once per browser session the browser asks ipwho.is which country the
// visit comes from, requesting ONLY the success + country_code fields.
// We keep just the two-letter code (stored in page_views with a
// timestamp and the hashed visitor id from src/lib/visitor.js) —
// never the IP address, nickname or email, and no tracking cookie. The lookup request itself necessarily reveals the
// visitor's IP to ipwho.is; the Privacy Policy says so in all 10
// languages. If the lookup fails/times out, the country is guessed
// on-device from the timezone, then the language region, or left
// unknown (null). Everything here fails silent: it never throws and
// never blocks or breaks the game.

export const GEO_URL = "https://ipwho.is/?fields=success,country_code";

// Only a plain ISO 3166-1 alpha-2 code survives; anything else -> null.
export function normalizeCountryCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

// Common IANA timezones -> country. Fallback only (a timezone is a
// hint, not proof — travellers/VPNs can mismatch, which is fine for
// aggregate counts). Unknown zones fall through to the language hint.
const TZ_COUNTRY = {
  "Asia/Jerusalem": "IL", "Asia/Tel_Aviv": "IL",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Paris": "FR",
  "Europe/Berlin": "DE", "Europe/Madrid": "ES", "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Zurich": "CH",
  "Europe/Vienna": "AT", "Europe/Stockholm": "SE", "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI", "Europe/Warsaw": "PL",
  "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Athens": "GR",
  "Europe/Bucharest": "RO", "Europe/Sofia": "BG", "Europe/Kyiv": "UA",
  "Europe/Kiev": "UA", "Europe/Moscow": "RU", "Europe/Istanbul": "TR",
  "Europe/Lisbon": "PT", "Atlantic/Reykjavik": "IS", "Europe/Zagreb": "HR",
  "Europe/Belgrade": "RS", "Europe/Bratislava": "SK", "Europe/Ljubljana": "SI",
  "Europe/Tallinn": "EE", "Europe/Riga": "LV", "Europe/Vilnius": "LT",
  "Europe/Minsk": "BY", "Asia/Tbilisi": "GE", "Asia/Yerevan": "AM",
  "Asia/Baku": "AZ", "Asia/Almaty": "KZ", "Asia/Tashkent": "UZ",
  "Asia/Tehran": "IR", "Asia/Baghdad": "IQ", "Asia/Beirut": "LB",
  "Asia/Amman": "JO", "Asia/Damascus": "SY", "Asia/Kuwait": "KW",
  "Asia/Qatar": "QA", "Asia/Muscat": "OM", "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA", "Africa/Cairo": "EG", "Africa/Lagos": "NG",
  "Africa/Johannesburg": "ZA", "Africa/Nairobi": "KE",
  "Africa/Casablanca": "MA", "Africa/Algiers": "DZ", "Africa/Tunis": "TN",
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Karachi": "PK",
  "Asia/Dhaka": "BD", "Asia/Bangkok": "TH", "Asia/Jakarta": "ID",
  "Asia/Kuala_Lumpur": "MY", "Asia/Singapore": "SG", "Asia/Manila": "PH",
  "Asia/Ho_Chi_Minh": "VN", "Asia/Hong_Kong": "HK", "Asia/Taipei": "TW",
  "Asia/Shanghai": "CN", "Asia/Tokyo": "JP", "Asia/Seoul": "KR",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU",
  "Australia/Perth": "AU", "Australia/Brisbane": "AU",
  "Pacific/Auckland": "NZ", "America/Toronto": "CA",
  "America/Vancouver": "CA", "America/Montreal": "CA",
  "America/Mexico_City": "MX", "America/Sao_Paulo": "BR",
  "America/Argentina/Buenos_Aires": "AR", "America/Santiago": "CL",
  "America/Bogota": "CO", "America/Lima": "PE",
  "America/New_York": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Los_Angeles": "US",
  "America/Phoenix": "US", "America/Anchorage": "US",
  "Pacific/Honolulu": "US", "America/Detroit": "US",
  "America/Boise": "US", "America/Indiana/Indianapolis": "US",
};

export function countryFromTimezone(timeZone) {
  if (typeof timeZone !== "string") return null;
  return TZ_COUNTRY[timeZone] || null;
}

// "he-IL" -> "IL", "en" -> null, "es-419" -> null (not a country).
export function countryFromLanguage(language) {
  if (typeof language !== "string") return null;
  const parts = language.split("-");
  for (let i = 1; i < parts.length; i++) {
    const code = normalizeCountryCode(parts[i]);
    if (code) return code;
  }
  return null;
}

function localFallback({ timeZone, language } = {}) {
  let tz = timeZone;
  if (tz === undefined) {
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = null; }
  }
  let lang = language;
  if (lang === undefined) {
    try { lang = typeof navigator !== "undefined" ? navigator.language : null; }
    catch { lang = null; }
  }
  return countryFromTimezone(tz) || countryFromLanguage(lang);
}

// Resolve the visit country code, or null when unknown. Never throws.
export async function detectCountryCode({ fetchImpl, timeZone, language, timeoutMs = 2500 } = {}) {
  try {
    const doFetch = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    if (doFetch) {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const res = await doFetch(GEO_URL, {
          signal: controller?.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (res?.ok) {
          const data = await res.json();
          // Only the code is read; any other field (incl. an IP echo
          // from a misbehaving response) is dropped, never stored.
          const code = data?.success === false ? null : normalizeCountryCode(data?.country_code);
          if (code) return code;
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  } catch { /* fail silent -> local fallback below */ }
  try { return localFallback({ timeZone, language }); } catch { return null; }
}
