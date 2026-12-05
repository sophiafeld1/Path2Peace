// The visitor's measurement choice, kept in this browser only (localStorage).
//
// One record for every measurement category, so the planned Google Ads conversion
// (landing-page plan, Phase 2) can add an `ads` choice to the same panel instead of
// showing a second banner.

export type Choice = "granted" | "denied";

export interface ConsentRecord {
  analytics: Choice;
  date: string; // ISO date the choice was made
}

export const CONSENT_KEY = "p2p-consent";
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // ask again after 12 months

export function readConsent(): ConsentRecord | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw) as Partial<ConsentRecord>;
    if (rec.analytics !== "granted" && rec.analytics !== "denied") return null;
    const when = Date.parse(rec.date ?? "");
    if (Number.isNaN(when) || Date.now() - when > MAX_AGE_MS) return null;
    return { analytics: rec.analytics, date: rec.date as string };
  } catch {
    return null;
  }
}

export function writeConsent(analytics: Choice): void {
  try {
    const rec: ConsentRecord = { analytics, date: new Date().toISOString() };
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(rec));
  } catch {
    // Storage blocked: analytics stays off, because analyticsGranted() reads storage.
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

// "unset" = never asked (or asked over 12 months ago). "server" = not known yet.
export type ConsentState = Choice | "unset" | "server";

export function consentSnapshot(): ConsentState {
  return readConsent()?.analytics ?? "unset";
}

export function consentServerSnapshot(): ConsentState {
  return "server";
}

export function analyticsGranted(): boolean {
  return readConsent()?.analytics === "granted";
}

// Footer "Privacy choices" link -> opens the panel.
export const OPEN_CHOICES_EVENT = "p2p:open-privacy-choices";
