// Production measurement ids apply only to Vercel production builds; an environment
// variable of the same name always wins.
import { afterEach, describe, expect, it, vi } from "vitest";

const KEYS = ["VERCEL_ENV", "NEXT_PUBLIC_ANALYTICS", "NEXT_PUBLIC_GA_MEASUREMENT_ID", "NEXT_PUBLIC_ADS_MEASUREMENT"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

async function envFor(vars: Record<string, string>) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, vars);
  vi.resetModules();
  const config = (await import("../../next.config")).default;
  return config.env ?? {};
}
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("next.config measurement env", () => {
  it("local and preview builds get nothing", async () => {
    expect(await envFor({})).toEqual({});
    expect(await envFor({ VERCEL_ENV: "preview" })).toEqual({});
    expect(await envFor({ VERCEL_ENV: "development" })).toEqual({});
  });
  it("production builds get the production ids", async () => {
    const env = await envFor({ VERCEL_ENV: "production" });
    expect(env).toMatchObject({ NEXT_PUBLIC_ANALYTICS: "on", NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-0FZ2CQGNPR", NEXT_PUBLIC_ADS_CONVERSION_ID: "AW-18613921836" });
  });
  it("an environment variable wins (off switch, test id)", async () => {
    expect(await envFor({ VERCEL_ENV: "production", NEXT_PUBLIC_ANALYTICS: "off" })).toMatchObject({ NEXT_PUBLIC_ANALYTICS: "off" });
    expect(await envFor({ VERCEL_ENV: "production", NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-TEST1234" })).toMatchObject({ NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-TEST1234" });
  });
});
