import type { NextConfig } from "next";

// Production measurement settings, owned by the repository so a git push is enough.
// These ids are public (every visitor's browser receives them); no secrets belong here.
// Used ONLY when Vercel builds a production deployment (VERCEL_ENV=production). Local builds
// and Vercel preview builds get nothing, so measurement stays off there.
// Turn off: set `on: false` below and push. An environment variable of the same name, if set
// (in Vercel or locally), always wins: e.g. NEXT_PUBLIC_ANALYTICS=off, or a test build's
// NEXT_PUBLIC_GA_MEASUREMENT_ID=<TEST id>. See src/lib/analytics/config.ts.
const PRODUCTION_MEASUREMENT = {
  analytics: { on: true, gaMeasurementId: "G-0FZ2CQGNPR" },
  ads: { on: true, conversionId: "AW-18613921836", conversionLabel: "Sb2tCL2zgMYdEKzQ56tF" },
};

function measurementEnv(): Record<string, string> {
  const production = process.env.VERCEL_ENV === "production";
  const p = PRODUCTION_MEASUREMENT;
  const defaults: Record<string, string> = production
    ? {
        NEXT_PUBLIC_ANALYTICS: p.analytics.on ? "on" : "off",
        NEXT_PUBLIC_GA_MEASUREMENT_ID: p.analytics.gaMeasurementId,
        NEXT_PUBLIC_ADS_MEASUREMENT: p.ads.on ? "on" : "off",
        NEXT_PUBLIC_ADS_CONVERSION_ID: p.ads.conversionId,
        NEXT_PUBLIC_ADS_CONVERSION_LABEL: p.ads.conversionLabel,
      }
    : {};
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(defaults)) env[key] = process.env[key] ?? value;
  return env;
}

const nextConfig: NextConfig = {
  // The test runner (tests/browser/run.mjs) builds into its own folders so it never touches .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  env: measurementEnv(),
  async redirects() {
    return [
      {
        source: "/home",
        destination: "/",
        permanent: true,
      },
      {
        source: "/robin-feldman-lcsw",
        destination: "/therapists/robin-feldman",
        permanent: true,
      },
      {
        source: "/kate-bowen-lcsw",
        destination: "/therapists/katherine-bowen",
        permanent: true,
      },
      {
        source: "/bobby-alexander-lmsw",
        destination: "/therapists/robert-alexander",
        permanent: true,
      },
      {
        source: "/internal-family-systems-ifs",
        destination: "/modalities/internal-family-systems",
        permanent: true,
      },
      {
        source: "/about-emdr-therapy",
        destination: "/modalities/emdr",
        permanent: true,
      },
      {
        source: "/ego-state-therapy",
        destination: "/modalities/ego-state-therapy",
        permanent: true,
      },
      {
        source: "/aedp",
        destination: "/modalities/aedp",
        permanent: true,
      },
      {
        source: "/yoga-and-meditation",
        destination: "/modalities/yoga-and-meditation",
        permanent: true,
      },
      {
        source: "/blogpathtopeacepsychotherapy",
        destination: "/blog",
        permanent: true,
      },
      {
        source: "/menstherapygroup",
        destination: "/mens-therapy-group",
        permanent: true,
      },
      {
        source: "/tolerating-emotions-building-connections",
        destination: "/mens-therapy-group/tolerating-emotions-building-connections",
        permanent: true,
      },
      {
        source: "/finding-traction",
        destination: "/mens-therapy-group/capable-men-in-their-20s-feeling-stuck",
        permanent: true,
      },
      {
        source: "/contactus",
        destination: "/contact",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
