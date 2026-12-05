// The one place the Google tag (gtag.js) is loaded and called.
//
// Basic consent mode with actual tag blocking: loadGoogleTag() is only ever called
// after the visitor has opted in, so before that (and after a refusal) no request
// goes to Google at all. The planned Google Ads conversion (landing-page plan,
// Phase 2) should add its own `gtag('config', 'AW-…')` here rather than loading
// gtag.js a second time.

import { GA_DEBUG, GA_MEASUREMENT_ID } from "./config";
import { analyticsGranted } from "./consent";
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
let lastPath: string | null = null;
let lastLocation = "";

export function isGoogleTagLoaded(): boolean {
  return loaded;
}

export function loadGoogleTag(): void {
  if (loaded || !GA_MEASUREMENT_ID || !analyticsGranted()) return;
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

  // Only analytics storage is ever granted. Advertising storage, ad user data and
  // ad personalization stay denied.
  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("set", "ads_data_redaction", true);
  window.gtag("set", "url_passthrough", false);
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    send_page_view: false, // page views are sent by trackPageView() only
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: cleanPageLocation(window.location.href),
    page_referrer: cleanReferrer(document.referrer, window.location.origin),
    ...(GA_DEBUG ? { debug_mode: true } : {}),
  });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
}

// One page_view per path. Called on first load (after consent) and on every
// Next.js client-side navigation. Repeated calls for the same path (React
// re-renders, Strict Mode double effects) are ignored.
export function trackPageView(pathname: string): void {
  if (!loaded || !window.gtag || !analyticsGranted()) return;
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
    page_location: location,
    page_referrer: referrer,
    page_title: document.title,
    ...DEBUG,
  });
}

// The only custom event. Called from onInquiryAccepted() (see lib/inquiryEvents.ts).
// Sends the form variant and nothing else: no form values, no value, no ids.
export function trackLead(formVariant: "contact" | "ad"): void {
  if (!loaded || !window.gtag || !analyticsGranted()) return;
  window.gtag("event", "generate_lead", {
    form_variant: formVariant,
    ...DEBUG,
    page_location: lastLocation || cleanPageLocation(window.location.href),
    page_title: document.title,
  });
}

// Withdrawal: stop the tag, delete this site's GA cookies. The caller then reloads
// the page so the already-downloaded script is gone.
export function stopAndClearGoogleAnalytics(): void {
  if (GA_MEASUREMENT_ID) window[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
  if (window.gtag) {
    window.gtag("consent", "update", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
  deleteCookies(/^_ga($|_)/);
}

function deleteCookies(name: RegExp): void {
  const host = window.location.hostname;
  const parts = host.split(".");
  // GA writes its cookies on the highest settable domain ("auto"), so try the host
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
