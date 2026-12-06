import { beforeEach, describe, expect, it } from "vitest";
import * as C from "../../src/lib/analytics/consent";

let store: Record<string, string>;
let events: number;

beforeEach(() => {
  store = {};
  events = 0;
  const win = {
    localStorage: {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => void (store[k] = v),
      removeItem: (k: string) => void delete store[k],
    },
    dispatchEvent: () => void events++,
  };
  (globalThis as unknown as { window: typeof win }).window = win;
});

const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 864e5).toISOString();
const seed = (rec: object) => (store[C.CONSENT_KEY] = JSON.stringify(rec));

describe("consent store", () => {
  it("nothing stored, region pending -> nothing allowed", () => {
    expect(C.consentSnapshot()).toMatch(/^unset\|unset\|/);
    const st = C.parseConsentSnapshot("unset|unset|pending")!;
    expect(C.isAllowed(st, "analytics")).toBe(false);
    expect(C.isAllowed({ ...st, default: "off" }, "ads")).toBe(false);
    expect(C.isAllowed({ ...st, default: "on" }, "ads")).toBe(true);
  });
  it("a saved refusal beats default-on; a saved allow beats default-off", () => {
    expect(C.isAllowed({ analytics: "denied", ads: "unset", default: "on" }, "analytics")).toBe(false);
    expect(C.isAllowed({ analytics: "granted", ads: "unset", default: "off" }, "analytics")).toBe(true);
  });
  it("categories are independent; writing one keeps the other", () => {
    expect(C.writeConsent({ analytics: "denied" })).toBe(true);
    C.writeConsent({ ads: "granted" });
    expect(C.consentSnapshot()).toMatch(/^denied\|granted\|/);
    expect(events).toBe(2);
  });
  it("a refusal never lapses; an allow lapses after 12 months", () => {
    seed({ analytics: "denied", ads: "granted", date: iso(400) });
    expect(C.consentSnapshot()).toMatch(/^denied\|unset\|/);
    seed({ analytics: "denied", ads: "denied", date: "garbage" });
    expect(C.consentSnapshot()).toMatch(/^denied\|denied\|/);
  });
  it("garbage values and broken JSON are ignored", () => {
    seed({ analytics: "yes", ads: "denied", date: iso(1) });
    expect(C.consentSnapshot()).toMatch(/^unset\|denied\|/);
    store[C.CONSENT_KEY] = "{not json";
    expect(C.consentSnapshot()).toMatch(/^unset\|unset\|/);
  });
});
