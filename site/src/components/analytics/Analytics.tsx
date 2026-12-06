"use client";

// Site-wide measurement: Google Analytics and Google Ads conversion measurement, each with its
// own on/off choice in the footer "Privacy choices" panel. The panel never opens by itself.
//
// Default (practice decision, Damon, 2026-12-06): both run unless the visitor turns them off,
// except in regions where Google requires consent (EEA, UK, Switzerland) or when the region is
// unknown, where they stay off unless turned on (lib/analytics/consent.ts, app/api/region).
// A saved "off" always wins. Legal-review trigger, not a popup rule: the Virginia Consumer Data
// Protection Act applies to businesses that control or process personal data of 100,000+
// Virginia consumers in a calendar year (or 25,000+ with over half of revenue from selling
// personal data), subject to exemptions (Va. Code § 59.1-576). Review this default if that may
// become true.
//
// Renders nothing at all unless at least one category is switched on (lib/analytics/config.ts).

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { PRIVACY_PANEL, adsEnabled, analyticsEnabled, measurementEnabled } from "@/lib/analytics/config";
import {
  type Category,
  type Choice,
  OPEN_CHOICES_EVENT,
  consentServerSnapshot,
  consentSnapshot,
  choiceUnsaved,
  isAllowed,
  loadMeasurementDefault,
  parseConsentSnapshot,
  readConsent,
  subscribeConsent,
  writeConsent,
} from "@/lib/analytics/consent";
import {
  activeCategories,
  applyConsent,
  isGoogleTagLoaded,
  stopMeasurement,
  trackPageView,
} from "@/lib/analytics/gtag";
import { isMeasuredPath } from "@/lib/analytics/paths";

const OFFERED: Category[] = [
  ...(analyticsEnabled ? ["analytics" as const] : []),
  ...(adsEnabled ? ["ads" as const] : []),
];

const TITLE: Record<Category, string> = {
  analytics: "Site analytics (Google Analytics)",
  ads: "Ad measurement (Google Ads)",
};

export default function Analytics() {
  if (!measurementEnabled) return null;
  return <AnalyticsInner />;
}

function AnalyticsInner() {
  const pathname = usePathname();
  const snapshot = useSyncExternalStore(subscribeConsent, consentSnapshot, consentServerSnapshot);
  const consent = parseConsentSnapshot(snapshot);
  const [panelOpen, setPanelOpen] = useState(false);
  // Checkbox edits not yet saved; unedited boxes show the current setting.
  const [draft, setDraft] = useState<Partial<Record<Category, boolean>>>({});
  // This browser didn't save the last choice: say so once, in the panel the visitor opened.
  const [notSaved, setNotSaved] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const measured = isMeasuredPath(pathname);

  // The regional default matters only for a category without a saved choice; if every
  // category has one, don't ask the server.
  useEffect(() => {
    const rec = readConsent();
    if (OFFERED.some((c) => !rec?.[c])) void loadMeasurementDefault();
  }, []);

  // Load and configure only what is allowed. If a category that is live in this page stops
  // being allowed (turned off here or in another tab), stop it and reload so the script is
  // gone; on reload only what is still allowed is set up again. Unmeasured routes: never load,
  // and reload if a tag was loaded on the page this visitor came from.
  useEffect(() => {
    const state = parseConsentSnapshot(snapshot);
    if (!state) return;
    if (!measured) {
      if (isGoogleTagLoaded()) window.location.reload();
      return;
    }
    const withdrawn = activeCategories().filter((c) => !isAllowed(state, c));
    if (withdrawn.length) {
      // A refusal this browser wouldn't save must not be lost to a reload: stop in place.
      if (choiceUnsaved()) {
        stopMeasurement(withdrawn, true);
      } else {
        stopMeasurement(withdrawn);
        window.location.reload();
        return;
      }
    }
    applyConsent();
  }, [snapshot, measured]);

  // One page_view per path, initial load and client-side navigation alike.
  // Deferred a frame so document.title has been updated for the new page.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => trackPageView(pathname));
    return () => window.cancelAnimationFrame(id);
  }, [pathname, snapshot]);

  // Footer "Privacy choices" link: the only way the panel opens.
  useEffect(() => {
    const show = () => {
      setDraft({});
      setNotSaved(false);
      setPanelOpen(true);
    };
    window.addEventListener(OPEN_CHOICES_EVENT, show);
    return () => window.removeEventListener(OPEN_CHOICES_EVENT, show);
  }, []);

  useEffect(() => {
    if (panelOpen) headingRef.current?.focus();
  }, [panelOpen]);

  // Saves the visitor's own choice for every offered category. Cookies of categories turned off
  // are cleared now; if one was live in this page, the effect above then reloads it.
  const save = (choices: Record<Category, boolean>) => {
    const refused = OFFERED.filter((c) => !choices[c]);
    if (refused.length) stopMeasurement(refused);
    const record: Partial<Record<Category, Choice>> = {};
    for (const c of OFFERED) record[c] = choices[c] ? "granted" : "denied";
    const saved = writeConsent(record);
    setDraft({});
    if (saved) setPanelOpen(false);
    else setNotSaved(true);
  };

  if (!PRIVACY_PANEL || !measured || !consent || !panelOpen) return null;

  const allowed = (c: Category) => isAllowed(consent, c);
  const checked = (c: Category) => draft[c] ?? allowed(c);
  const defaultOn = consent.default === "on";

  return (
    <section
      role="region"
      aria-labelledby="privacy-choices-heading"
      className="fixed inset-x-0 bottom-0 z-50 max-h-[90vh] overflow-y-auto px-4 pb-4 sm:px-6"
    >
      <div className="mx-auto max-w-md rounded-xl border border-teal-200 bg-surface p-5 text-sm text-body shadow-lg">
        <h2
          id="privacy-choices-heading"
          ref={headingRef}
          tabIndex={-1}
          className="font-heading text-lg font-bold text-ink mb-1 outline-none"
        >
          Privacy choices
        </h2>
        <p className="mb-3">We never send Google your name, contact details or form entries.</p>
        <fieldset className="mb-3 space-y-2">
          <legend className="sr-only">Measurement settings</legend>
          {OFFERED.map((c) => (
            <label key={c} className="flex items-center gap-2 font-semibold text-ink">
              <input
                id={`choice-${c}`}
                type="checkbox"
                checked={checked(c)}
                onChange={(e) => setDraft((d) => ({ ...d, [c]: e.target.checked }))}
                className="h-4 w-4 accent-teal-600"
              />
              {TITLE[c]}
            </label>
          ))}
        </fieldset>
        <details className="mb-4">
          <summary className="cursor-pointer text-teal-700 underline">More about these</summary>
          <div className="mt-2 space-y-2">
            {analyticsEnabled && (
              <p>
                <strong>Site analytics</strong> counts visits, pages read and inquiries sent, so
                we can improve the site. It sets cookies and sends Google the page you are on and
                basic device information.{!adsEnabled && " It is not used for advertising."}
              </p>
            )}
            {adsEnabled && (
              <p>
                <strong>Ad measurement</strong> applies only if you came from one of our Google
                ads: it tells Google Ads when an inquiry is sent, using cookies, the page you are
                on, the ad click and basic device information. Otherwise nothing is sent to
                Google Ads. Ad personalization is off.
              </p>
            )}
            <p>
              {defaultOn
                ? "These are on unless you turn them off."
                : "These are off unless you turn them on."}{" "}
              Your choice is saved in this browser. Turning one off stops future measurement; it
              does not delete what was already sent.
            </p>
          </div>
        </details>
        {notSaved && (
          <p role="status" className="mb-3 font-semibold text-ink">
            Done. This browser isn&rsquo;t saving choices, so this lasts until you reload or
            leave the site.
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => save(Object.fromEntries(OFFERED.map((c) => [c, checked(c)])) as Record<Category, boolean>)}
            className="rounded-lg border border-teal-500 bg-teal-500 px-5 py-2 font-semibold text-ivory hover:bg-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-300"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            className="rounded-lg px-3 py-2 text-teal-700 underline hover:text-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-300"
          >
            Close
          </button>
        </div>
      </div>
    </section>
  );
}

export function PrivacyChoicesLink({ className }: { className?: string }) {
  if (!measurementEnabled || !PRIVACY_PANEL) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CHOICES_EVENT))}
      className={className}
    >
      Privacy choices
    </button>
  );
}
