// The visitor's measurement choices, kept in this browser only (localStorage), and the
// default that applies to a category the visitor has not chosen for.
//
// A stored record is only ever written by the visitor's own click in the Privacy choices panel;
// the default is never written down as if it were a choice. A stored "denied" always wins.
//
// Default (practice decision, 2026-12-06): measurement runs unless turned off, EXCEPT where
// Google requires consent (EEA, UK, Switzerland) or the region is unknown: there it stays off
// unless turned on. The region comes from the site's own /api/region (Vercel's country header).
//
//   analytics - Google Analytics: visit counts, pages read, inquiries sent.
//   ads       - Google Ads conversion measurement: tells Google Ads an inquiry was sent.
//               Never remarketing, audiences or personalized ads (see gtag.ts).

export type Choice = "granted" | "denied";
export type Category = "analytics" | "ads";

export interface ConsentRecord {
  analytics?: Choice;
  ads?: Choice;
  date: string; // ISO date the choices were last saved
}

export const CONSENT_KEY = "p2p-consent";
// An "allowed" choice lapses after 12 months (the category then follows the default again).
// A refusal never lapses: it must not silently turn into default-on measurement.
const GRANT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;


let unsavedRecord: ConsentRecord | null = null;

export function readConsent(): ConsentRecord | null {
  if (unsavedRecord) return unsavedRecord;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw) as Partial<Record<keyof ConsentRecord, unknown>>;
    const when = Date.parse(typeof rec.date === "string" ? rec.date : "");
    const grantsLapsed = Number.isNaN(when) || Date.now() - when > GRANT_MAX_AGE_MS;
    const out: ConsentRecord = { date: typeof rec.date === "string" ? rec.date : "" };
    for (const c of ["analytics", "ads"] as const) {
      const v = rec[c];
      if (v === "denied" || (v === "granted" && !grantsLapsed)) out[c] = v;
    }
    return out;
  } catch {
    return null;
  }
}

// Saves the given choices, keeping any stored choice for a category not offered this time.
// Returns false if this browser would not save them (storage blocked): they then hold only
// until the page is reloaded or left (see choiceUnsaved).
export function writeConsent(choices: Partial<Record<Category, Choice>>): boolean {
  let saved = true;
  try {
    const prev = readConsent();
    const rec: ConsentRecord = {
      ...(prev?.analytics ? { analytics: prev.analytics } : {}),
      ...(prev?.ads ? { ads: prev.ads } : {}),
      ...choices,
      date: new Date().toISOString(),
    };
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(rec));
    unsavedRecord = null;
  } catch {
    // Storage blocked: honor the choice in memory, i.e. on this page and while moving around
    // the site without a reload. After a reload the default applies again.
    unsavedRecord = { ...(unsavedRecord ?? {}), ...choices, date: new Date().toISOString() };
    saved = false;
  }
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
  return saved;
}

// True when the current choice lives only in memory because this browser blocks storage.
export function choiceUnsaved(): boolean {
  return unsavedRecord !== null;
}

// For React's useSyncExternalStore.
const CONSENT_CHANGED_EVENT = "p2p:consent-changed";

export function subscribeConsent(onChange: () => void): () => void {
  window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onChange); // another tab changed it
  return () => {
    window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// The default for categories without a stored choice. "pending" until /api/region answers;
// pending and "off" both mean nothing runs.
export type DefaultState = "pending" | "on" | "off";
let measurementDefault: DefaultState = "pending";

export function setMeasurementDefault(value: "on" | "off"): void {
  if (measurementDefault === value) return;
  measurementDefault = value;
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

// Asks the site's own server whether this request comes from a region where Google requires
// consent. Any failure leaves the default off.
export async function loadMeasurementDefault(): Promise<void> {
  try {
    const res = await fetch("/api/region", { cache: "no-store" });
    const data = (await res.json()) as { consentRequired?: unknown };
    setMeasurementDefault(res.ok && data.consentRequired === false ? "on" : "off");
  } catch {
    setMeasurementDefault("off");
  }
}

// Per category: "unset" = no stored choice (never chosen, or an "allowed" over 12 months old).
export type CategoryState = Choice | "unset";
export interface ConsentState {
  analytics: CategoryState;
  ads: CategoryState;
  default: DefaultState;
}

// useSyncExternalStore needs a value that compares equal while nothing changed, so the
// snapshot is a short string, "analytics|ads|default", e.g. "denied|unset|on".
// "server" = not known yet.
export function consentSnapshot(): string {
  const rec = readConsent();
  return `${rec?.analytics ?? "unset"}|${rec?.ads ?? "unset"}|${measurementDefault}`;
}

export function consentServerSnapshot(): string {
  return "server";
}

export function parseConsentSnapshot(snapshot: string): ConsentState | null {
  if (snapshot === "server") return null;
  const [analytics, ads, def] = snapshot.split("|") as [CategoryState, CategoryState, DefaultState];
  return { analytics, ads, default: def };
}

// Whether a category may run: the visitor's stored choice, or else the default.
export function isAllowed(state: ConsentState, category: Category): boolean {
  const stored = state[category];
  return stored === "unset" ? state.default === "on" : stored === "granted";
}

const current = (): ConsentState => parseConsentSnapshot(consentSnapshot())!;

export function analyticsAllowed(): boolean {
  return isAllowed(current(), "analytics");
}

export function adsAllowed(): boolean {
  return isAllowed(current(), "ads");
}

// Footer "Privacy choices" link -> opens the panel.
export const OPEN_CHOICES_EVENT = "p2p:open-privacy-choices";
