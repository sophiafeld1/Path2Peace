// The one place the Google tag (gtag.js) is loaded and called, for both Google Analytics and
// Google Ads conversion measurement.
//
// Basic consent mode with actual tag blocking: gtag.js is only loaded once at least one
// category is allowed (by the visitor's choice, or by the regional default; see consent.ts),
// and each destination is configured only for an allowed category. While nothing is allowed
// (refusal, consent-required region, region not yet known) no request goes to Google at all.
//
// What is sent, and only this:
//   Analytics: page_view (cleaned address, cleaned referrer, page title) and generate_lead
//              { form_variant: "contact" | "ad" } after an accepted inquiry.
//   Ads:       only for a visitor who arrived from an ad click (cameFromAdClick). The Google
//              tag's own landing ping on each full page load, which stores the ad click in a
//              first-party cookie (conversion linker; it is sent even with send_page_view off),
//              then one standard conversion { send_to: "AW-…/label" } after an accepted
//              inquiry. No value, no transaction or inquiry id, no user data (no enhanced
//              conversions), no remarketing or audiences (ad_personalization stays denied).
// Never: names, email addresses, phone numbers, messages, other form values, inquiry refs,
// submission ids, User-ID.

import {
  ADS_CONVERSION_ID,
  ADS_CONVERSION_LABEL,
  GA_DEBUG,
  GA_MEASUREMENT_ID,
  adsEnabled,
  analyticsEnabled,
} from "./config";
import { type Category, adsAllowed, analyticsAllowed } from "./consent";
import { isMeasuredPath } from "./paths";
import { cleanPageLocation, cleanReferrer, tidyAddressBar } from "./url";
import { captureAdSource } from "../adSource";

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

const DEBUG = GA_DEBUG ? { debug_mode: true } : {};

let loaded = false;
let gaConfigured = false;
let adsConfigured = false;
// Categories stopped in place without a reload (only when a refusal couldn't be saved).
const stoppedInPlace = new Set<Category>();
let lastPath: string | null = null;
let lastLocation = "";

const wantAnalytics = () => analyticsEnabled && analyticsAllowed();
const wantAds = () => adsEnabled && adsAllowed() && cameFromAdClick();
const onMeasuredPage = () => isMeasuredPath(window.location.pathname);

// Ads measurement is set up only for a browser that came from an ad click: a Google Ads click
// id in the address (first page of the visit), or an ad-click cookie the conversion linker
// stored earlier with the visitor's consent. Other visitors who allowed Ads measurement send
// Google Ads nothing, which keeps the consent wording ("if you came from one of our ads")
// literally true. (_gcl_au is set for every consented browser, so it doesn't count.)
const AD_CLICK_PARAMS = ["gclid", "gbraid", "wbraid"];
function cameFromAdClick(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (AD_CLICK_PARAMS.some((k) => params.get(k))) return true;
  return document.cookie.split(";").some((c) => {
    const name = c.split("=")[0].trim();
    return name.startsWith("_gcl_") && name !== "_gcl_au";
  });
}

export function isGoogleTagLoaded(): boolean {
  return loaded;
}

// Which categories are live in this page right now (configured since the last page load).
export function activeCategories(): Category[] {
  return [
    ...(gaConfigured && !stoppedInPlace.has("analytics") ? ["analytics" as const] : []),
    ...(adsConfigured && !stoppedInPlace.has("ads") ? ["ads" as const] : []),
  ];
}

// Call whenever the stored choices or the default may have changed. Loads gtag.js on the first category the
// visitor allows and configures each allowed destination once. Does nothing on unmeasured
// routes. Withdrawal is handled separately (stopMeasurement + reload).
export function applyConsent(): void {
  const ga = wantAnalytics();
  const ads = wantAds();
  if ((!ga && !ads) || !onMeasuredPage()) return;

  if (!loaded) {
    loaded = true;
    captureAdSource(); // save the inquiry source ids before they leave the address bar
    const tidy = tidyAddressBar(window.location.href);
    if (tidy) window.history.replaceState(window.history.state, "", tidy);

    window.dataLayer = window.dataLayer || [];
    // gtag.js expects the `arguments` object, not an array.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag("consent", "default", consentSignals(ga, ads));
    window.gtag("set", "ads_data_redaction", true);
    window.gtag("set", "url_passthrough", false);
    window.gtag("js", new Date());

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ga ? GA_MEASUREMENT_ID : ADS_CONVERSION_ID}`;
    document.head.appendChild(script);
  } else if ((ga && (!gaConfigured || stoppedInPlace.has("analytics"))) || (ads && (!adsConfigured || stoppedInPlace.has("ads")))) {
    // A category was turned on after the tag loaded, or turned back on after an in-place stop.
    window.gtag!("consent", "update", consentSignals(ga, ads));
    if (ga && stoppedInPlace.delete("analytics") && GA_MEASUREMENT_ID) {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = false;
    }
    if (ads) stoppedInPlace.delete("ads");
  }

  if (ga && !gaConfigured) {
    gaConfigured = true;
    window.gtag!("config", GA_MEASUREMENT_ID, {
      send_page_view: false, // page views are sent by trackPageView() only
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: cleanPageLocation(window.location.href),
      page_referrer: cleanReferrer(document.referrer, window.location.origin),
      ...DEBUG,
    });
  }
  if (ads && !adsConfigured) {
    adsConfigured = true;
    window.gtag!("config", ADS_CONVERSION_ID, {
      send_page_view: false, // the tag still sends its landing ping; see the header comment
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      // Same cleaned address and referrer as Analytics. The conversion uses these; the
      // landing ping ignores page_referrer and sends the raw referrer minus its query string.
      page_location: cleanPageLocation(window.location.href),
      page_referrer: cleanReferrer(document.referrer, window.location.origin),
    });
  }
}

// Ad personalization is never granted: no remarketing, audiences or personalized ads.
// ad_user_data is granted with Ads measurement because Google needs it for standard
// tag-based conversion measurement; no user data is ever attached to the conversion.
function consentSignals(ga: boolean, ads: boolean) {
  return {
    analytics_storage: ga ? "granted" : "denied",
    ad_storage: ads ? "granted" : "denied",
    ad_user_data: ads ? "granted" : "denied",
    ad_personalization: "denied",
  };
}

// One page_view per path. Called on first load (after consent) and on every Next.js
// client-side navigation. Repeated calls for the same path (React re-renders, Strict Mode
// double effects) are ignored.
export function trackPageView(pathname: string): void {
  if (!gaConfigured || !window.gtag || !analyticsAllowed() || !isMeasuredPath(pathname)) return;
  if (pathname === lastPath) return;

  const location = cleanPageLocation(window.location.href);
  const referrer =
    lastPath === null
      ? cleanReferrer(document.referrer, window.location.origin)
      : lastLocation.split("?")[0];
  lastPath = pathname;
  lastLocation = location;

  // Address, referrer and title go on the event itself (Google's single-page-app
  // pattern); a gtag("set") does not reliably replace the address GA records.
  window.gtag("event", "page_view", {
    send_to: GA_MEASUREMENT_ID, // Analytics only, never the Ads tag
    page_location: location,
    page_referrer: referrer,
    page_title: document.title,
    ...DEBUG,
  });
}

// Called from onInquiryAccepted() (lib/inquiryEvents.ts), once per accepted inquiry, after
// the form has been replaced by the thank-you message.
// Analytics: the form variant only. No form values, no value, no ids.
export function trackLead(formVariant: "contact" | "ad"): void {
  if (!gaConfigured || !window.gtag || !analyticsAllowed() || !onMeasuredPage()) return;
  window.gtag("event", "generate_lead", {
    send_to: GA_MEASUREMENT_ID, // Analytics only, never the Ads tag
    form_variant: formVariant,
    ...DEBUG,
    page_location: lastLocation || cleanPageLocation(window.location.href),
    page_title: document.title,
  });
}

// Ads: the standard website conversion and nothing else. No value, transaction id, form
// variant or user data. Google attributes it only if this browser came from an ad click.
export function trackAdsConversion(): void {
  if (!adsConfigured || !window.gtag || !adsAllowed() || !onMeasuredPage()) return;
  window.gtag("event", "conversion", { send_to: `${ADS_CONVERSION_ID}/${ADS_CONVERSION_LABEL}` });
}

// Withdrawal of one or more categories: stop them and delete this site's cookies for them.
// Normally the caller then reloads the page so the already-downloaded script is gone. If the
// refusal couldn't be saved, a reload would lose it, so the caller passes inPlace: the tag
// stays loaded but sends nothing more for these categories (GA's disable flag, consent
// denied, and every track* function checks the current choice).
export function stopMeasurement(categories: Category[], inPlace = false): void {
  if (inPlace) for (const c of categories) stoppedInPlace.add(c);
  const update: Record<string, string> = {};
  if (categories.includes("analytics")) {
    if (GA_MEASUREMENT_ID) window[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
    update.analytics_storage = "denied";
    deleteCookies(/^_ga($|_)/);
  }
  if (categories.includes("ads")) {
    update.ad_storage = "denied";
    update.ad_user_data = "denied";
    update.ad_personalization = "denied";
    deleteCookies(/^_gcl_/);
  }
  if (window.gtag && Object.keys(update).length) window.gtag("consent", "update", update);
}

function deleteCookies(name: RegExp): void {
  const host = window.location.hostname;
  const parts = host.split(".");
  // Google writes its cookies on the highest settable domain ("auto"), so try the host
  // and each parent domain.
  const domains = [""];
  for (let i = 0; i < parts.length - 1; i++) domains.push(`.${parts.slice(i).join(".")}`);

  for (const cookie of document.cookie.split(";")) {
    const key = cookie.split("=")[0].trim();
    if (!name.test(key)) continue;
    for (const domain of domains) {
      document.cookie =
        `${key}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/` +
        (domain ? `; domain=${domain}` : "");
    }
  }
}
