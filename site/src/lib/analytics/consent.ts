// The visitor's measurement choices, kept in this browser only (localStorage).
//
// One record, one choice per category. A category is stored only once the visitor has been
// offered it, so switching a new category on later (e.g. Ads measurement) asks again for that
// category instead of assuming an answer that was never given.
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
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // ask again after 12 months

const isChoice = (v: unknown): v is Choice => v === "granted" || v === "denied";

export function readConsent(): ConsentRecord | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw) as Partial<Record<keyof ConsentRecord, unknown>>;
    const when = Date.parse(typeof rec.date === "string" ? rec.date : "");
    if (Number.isNaN(when) || Date.now() - when > MAX_AGE_MS) return null;
    const out: ConsentRecord = { date: rec.date as string };
    if (isChoice(rec.analytics)) out.analytics = rec.analytics;
    if (isChoice(rec.ads)) out.ads = rec.ads;
    return out;
  } catch {
    return null;
  }
}

// Saves the given choices, keeping any stored choice for a category not offered this time.
export function writeConsent(choices: Partial<Record<Category, Choice>>): void {
  try {
    const prev = readConsent();
    const rec: ConsentRecord = {
      ...(prev?.analytics ? { analytics: prev.analytics } : {}),
      ...(prev?.ads ? { ads: prev.ads } : {}),
      ...choices,
      date: new Date().toISOString(),
    };
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(rec));
  } catch {
    // Storage blocked: everything stays off, because the *Granted() checks read storage.
  }
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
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

// Per category: "unset" = never asked (or asked over 12 months ago).
export type CategoryState = Choice | "unset";
export interface ConsentState {
  analytics: CategoryState;
  ads: CategoryState;
}

// useSyncExternalStore needs a value that compares equal while nothing changed, so the
// snapshot is a short string, "analytics|ads", e.g. "granted|unset". "server" = not known yet.
export function consentSnapshot(): string {
  const rec = readConsent();
  return `${rec?.analytics ?? "unset"}|${rec?.ads ?? "unset"}`;
}

export function consentServerSnapshot(): string {
  return "server";
}

export function parseConsentSnapshot(snapshot: string): ConsentState | null {
  if (snapshot === "server") return null;
  const [analytics, ads] = snapshot.split("|") as [CategoryState, CategoryState];
  return { analytics, ads };
}

export function analyticsGranted(): boolean {
  return readConsent()?.analytics === "granted";
}

export function adsGranted(): boolean {
  return readConsent()?.ads === "granted";
}

// Footer "Privacy choices" link -> opens the panel.
export const OPEN_CHOICES_EVENT = "p2p:open-privacy-choices";
