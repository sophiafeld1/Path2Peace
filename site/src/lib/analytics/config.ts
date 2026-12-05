// Google Analytics 4 switch.
//
// Measurement is OFF unless BOTH build-time variables are set:
//   NEXT_PUBLIC_ANALYTICS=on
//   NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX   (the practice's GA4 web stream ID)
// While off, no consent banner, no footer link and no Google script is rendered.
// Even when on, nothing loads from Google until the visitor opts in (see consent.ts).
//
// NEXT_PUBLIC_* values are inlined at build time: changing them in Vercel needs a redeploy.

const RAW_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";
const SWITCH = process.env.NEXT_PUBLIC_ANALYTICS ?? "";

export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_ID) ? RAW_ID : "";

export const analyticsEnabled = SWITCH === "on" && GA_MEASUREMENT_ID !== "";

// Test builds only: NEXT_PUBLIC_GA_DEBUG=on marks every hit as debug traffic, so it shows in
// GA DebugView. Never set it for Production.
export const GA_DEBUG = process.env.NEXT_PUBLIC_GA_DEBUG === "on";
