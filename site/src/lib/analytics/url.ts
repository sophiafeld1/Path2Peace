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
  "gclid", // lets GA classify Google Ads clicks as paid; GA is NOT linked to Ads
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
