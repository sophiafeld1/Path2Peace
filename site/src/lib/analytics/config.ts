// Measurement switches. Everything is OFF unless switched on at build time.
//
// Google Analytics 4, ON only if BOTH are set:
//   NEXT_PUBLIC_ANALYTICS=on
//   NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX   (the practice's production GA4 web stream)
//
// Google Ads conversion measurement, ON only if ALL THREE are set:
//   NEXT_PUBLIC_ADS_MEASUREMENT=on
//   NEXT_PUBLIC_ADS_CONVERSION_ID=AW-XXXXXXXXX     (from the approved website conversion action)
//   NEXT_PUBLIC_ADS_CONVERSION_LABEL=XXXXXXXXXXXX  (that action's label; never guessed)
//
// Production values live in next.config.ts and apply only to Vercel production builds;
// an environment variable set in Vercel or locally overrides them.
//
// While both are off, no Google script is rendered. When on, measurement runs by default,
// except in consent-required or unknown regions and for a saved refusal (see consent.ts).
// No privacy panel or footer link is shown while PRIVACY_PANEL below is false.
//
// NEXT_PUBLIC_* values are inlined at build time: changing them in Vercel needs a redeploy.

const RAW_GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";
const GA_SWITCH = process.env.NEXT_PUBLIC_ANALYTICS ?? "";

export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_GA_ID) ? RAW_GA_ID : "";

export const analyticsEnabled = GA_SWITCH === "on" && GA_MEASUREMENT_ID !== "";

const RAW_ADS_ID = process.env.NEXT_PUBLIC_ADS_CONVERSION_ID ?? "";
const RAW_ADS_LABEL = process.env.NEXT_PUBLIC_ADS_CONVERSION_LABEL ?? "";
const ADS_SWITCH = process.env.NEXT_PUBLIC_ADS_MEASUREMENT ?? "";

export const ADS_CONVERSION_ID = /^AW-\d{6,15}$/.test(RAW_ADS_ID) ? RAW_ADS_ID : "";
export const ADS_CONVERSION_LABEL = /^[A-Za-z0-9_-]{4,64}$/.test(RAW_ADS_LABEL) ? RAW_ADS_LABEL : "";

export const adsEnabled = ADS_SWITCH === "on" && ADS_CONVERSION_ID !== "" && ADS_CONVERSION_LABEL !== "";

// The footer "Privacy choices" link and its panel. Off (practice decision, Damon, 2026-12-06):
// no privacy or cookie dialog of any kind is shown for now. While off, a visitor has no on-site
// way to change the defaults; a choice saved earlier in a browser is still honored, and
// measurement still stays off by default in consent-required regions. Set to true to restore.
export const PRIVACY_PANEL = false;

// True if any measurement category is offered to visitors.
export const measurementEnabled = analyticsEnabled || adsEnabled;

// Test builds only: NEXT_PUBLIC_GA_DEBUG=on marks every GA hit as debug traffic, so it shows
// in GA DebugView. Never set it for Production.
export const GA_DEBUG = process.env.NEXT_PUBLIC_GA_DEBUG === "on";
