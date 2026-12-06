// What page address and referrer may be sent to Google Analytics.
//
// Only the path and a short allowlist of campaign parameters are kept. Everything
// else in the query string, and the #fragment, is dropped, so anything that ends up
// in a URL by accident (an email address, a search, an ad-click id we don't need)
// never reaches Google.

// Kept so GA can attribute visits to a source/campaign. Deliberately NOT kept:
//   utm_term    - can carry the visitor's search words (e.g. a condition)
//   utm_content - not needed for the reports asked for
//   campaignid / adgroupid - used only by the inquiry email (landing-page plan)
//   fbclid, msclkid, anything else
export const ALLOWED_QUERY_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_id",
  // Google Ads click ids. Kept in the address bar so an allowed Ads tag can link an inquiry
  // to the ad click (gbraid/wbraid replace gclid for some iPhone traffic), and in GA so it
  // can classify the visit as paid.
  "gclid",
  "gbraid",
  "wbraid",
] as const;

const MAX_PARAM_LENGTH = 100;
const SAFE_VALUE = /^[A-Za-z0-9._\-~]+$/;

export function cleanPageLocation(href: string): string {
  const url = new URL(href);
  const kept = new URLSearchParams();
  for (const key of ALLOWED_QUERY_PARAMS) {
    const value = url.searchParams.get(key);
    if (value && value.length <= MAX_PARAM_LENGTH && SAFE_VALUE.test(value)) {
      kept.set(key, value);
    }
  }
  const query = kept.toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
}

// Same-site referrers keep their path (no query). Other sites are reduced to their
// origin, which is all GA needs to tell google.com from facebook.com.
export function cleanReferrer(referrer: string, siteOrigin: string): string {
  if (!referrer) return "";
  try {
    const url = new URL(referrer);
    if (url.origin === siteOrigin) return `${url.origin}${url.pathname}`;
    return `${url.origin}/`;
  } catch {
    return "";
  }
}

// Click ids can be longer than campaign names; they are opaque tokens of the same safe characters.
const CLICK_IDS = new Set(["gclid", "gbraid", "wbraid"]);
const MAX_CLICK_ID_LENGTH = 512;

function keepValue(key: string, value: string): boolean {
  const max = CLICK_IDS.has(key) ? MAX_CLICK_ID_LENGTH : MAX_PARAM_LENGTH;
  return value.length > 0 && value.length <= max && SAFE_VALUE.test(value);
}

// A #fragment may stay only if it is a plain in-page anchor such as #fees.
const SAFE_HASH = /^#[A-Za-z][A-Za-z0-9_-]{0,40}$/;

// Runs before gtag.js loads, because Google tags (the Ads landing ping and conversion, and any
// automatic page view from a stream's own settings) read the raw address, not our cleaned
// page_location. Leaves in the address bar only: the path, allowlisted parameters whose values
// pass the same checks as cleanPageLocation (click ids may be longer), and a plain anchor.
// Everything else, including campaignid/adgroupid (saved first by lib/adSource.ts) and any
// email address or other text in a parameter value or #fragment, is removed.
// Returns the tidied path+query+hash, or null if nothing needs to change.
export function tidyAddressBar(href: string): string | null {
  const url = new URL(href);
  const kept = new URLSearchParams();
  for (const key of ALLOWED_QUERY_PARAMS) {
    const value = url.searchParams.get(key);
    if (value !== null && keepValue(key, value)) kept.set(key, value);
  }
  const query = kept.toString();
  const hash = SAFE_HASH.test(url.hash) ? url.hash : "";
  const tidy = `${url.pathname}${query ? `?${query}` : ""}${hash}`;
  return tidy === `${url.pathname}${url.search}${url.hash}` ? null : tidy;
}
