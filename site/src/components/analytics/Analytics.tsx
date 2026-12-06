"use client";

// Site-wide measurement choices: Google Analytics and Google Ads conversion measurement,
// each opt-in and asked for separately. Renders nothing at all unless at least one is
// switched on (lib/analytics/config.ts).

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { adsEnabled, analyticsEnabled, measurementEnabled } from "@/lib/analytics/config";
import {
  type Category,
  type Choice,
  OPEN_CHOICES_EVENT,
  consentServerSnapshot,
  consentSnapshot,
  parseConsentSnapshot,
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

const LABEL: Record<Category, string> = {
  analytics: "Site analytics",
  ads: "Ad measurement",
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
  // Checkbox edits not yet saved; unedited boxes show the stored choice.
  const [draft, setDraft] = useState<Partial<Record<Category, boolean>>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const measured = isMeasuredPath(pathname);

  // Load and configure only what the visitor allowed. If a category that is live in this page
  // is withdrawn (here or in another tab), stop it and reload so the script is gone; on reload
  // only the categories still allowed are set up again. Unmeasured routes: never load, and
  // reload if a tag was loaded on the page this visitor came from.
  useEffect(() => {
    const state = parseConsentSnapshot(snapshot);
    if (!state) return;
    if (!measured) {
      if (isGoogleTagLoaded()) window.location.reload();
      return;
    }
    const withdrawn = activeCategories().filter((c) => state[c] !== "granted");
    if (withdrawn.length) {
      stopMeasurement(withdrawn);
      window.location.reload();
      return;
    }
    applyConsent();
  }, [snapshot, measured]);

  // One page_view per path, initial load and client-side navigation alike.
  // Deferred a frame so document.title has been updated for the new page.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => trackPageView(pathname));
    return () => window.cancelAnimationFrame(id);
  }, [pathname, snapshot]);

  // Footer "Privacy choices" link.
  useEffect(() => {
    const show = () => {
      setDraft({});
      setPanelOpen(true);
    };
    window.addEventListener(OPEN_CHOICES_EVENT, show);
    return () => window.removeEventListener(OPEN_CHOICES_EVENT, show);
  }, []);

  // Opened from the footer link: move focus into the panel.
  useEffect(() => {
    if (panelOpen) headingRef.current?.focus();
  }, [panelOpen]);

  // Saves one choice per offered category. Cookies of refused categories are cleared now; if a
  // refused category was live in this page, the consent effect above then reloads it.
  const save = useCallback((choices: Record<Category, boolean>) => {
    const refused = OFFERED.filter((c) => !choices[c]);
    if (refused.length) stopMeasurement(refused);
    const record: Partial<Record<Category, Choice>> = {};
    for (const c of OFFERED) record[c] = choices[c] ? "granted" : "denied";
    writeConsent(record);
    setDraft({});
    setPanelOpen(false);
  }, []);

  if (!measured || !consent) return null;
  const asking = OFFERED.some((c) => consent[c] === "unset");
  if (!asking && !panelOpen) return null;

  const stored = (c: Category) => consent[c] === "granted";
  const checked = (c: Category) => draft[c] ?? stored(c);
  const allOf = (v: boolean) => ({ analytics: v, ads: v });
  const hasStored = OFFERED.some((c) => consent[c] !== "unset");
  const both = OFFERED.length === 2;

  const button =
    "rounded-lg border border-teal-500 bg-teal-500 px-5 py-2 font-semibold text-ivory hover:bg-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-300";

  return (
    <section
      role="region"
      aria-labelledby="privacy-choices-heading"
      className="fixed inset-x-0 bottom-0 z-50 max-h-[90vh] overflow-y-auto px-4 pb-4 sm:px-6"
    >
      <div className="mx-auto max-w-3xl rounded-xl border border-teal-200 bg-surface p-5 text-sm text-body shadow-lg sm:p-6">
        <h2
          id="privacy-choices-heading"
          ref={headingRef}
          tabIndex={-1}
          className="font-heading text-lg font-bold text-ink mb-2 outline-none"
        >
          Privacy choices
        </h2>

        {both ? (
          <>
            <p className="mb-3">
              With your OK, this site uses two Google tools. You can allow either, both or
              neither. We never send Google your name, contact details, or anything you type
              in a form.
            </p>
            <fieldset className="mb-3 space-y-3">
              <legend className="sr-only">Measurement choices</legend>
              <ChoiceBox
                id="choice-analytics"
                checked={checked("analytics")}
                onChange={(v) => setDraft((d) => ({ ...d, analytics: v }))}
                title="Site analytics (Google Analytics)"
              >
                Counts visits, which pages are read, and how many inquiries are sent, so we can
                improve the site. It sets cookies and sends Google the page you are on and basic
                device information.
              </ChoiceBox>
              <ChoiceBox
                id="choice-ads"
                checked={checked("ads")}
                onChange={(v) => setDraft((d) => ({ ...d, ads: v }))}
                title="Ad measurement (Google Ads)"
              >
                If you came to this site from one of our Google ads, tells Google Ads when an
                inquiry is sent, so we can see which ads work. It sets cookies and sends Google
                the page you are on, the ad click, and basic device information. If you did not
                come from one of our ads, nothing is sent to Google Ads. We have turned
                off ad personalization, so it is not used to build audiences or to choose which
                ads you see.
              </ChoiceBox>
            </fieldset>
          </>
        ) : OFFERED[0] === "analytics" ? (
          <p className="mb-2">
            With your OK, this site uses Google Analytics to count visits, see which
            pages are read, and count how many inquiries are sent. It sets cookies and
            sends Google the page you are on and basic device information. We never
            send your name, contact details, or anything you type in the contact form,
            and it is not used for advertising.
          </p>
        ) : (
          <p className="mb-2">
            With your OK, if you came to this site from one of our Google ads, this site tells
            Google Ads when an inquiry is sent, so we can see which ads work. It sets cookies
            and sends Google the page you are on, the ad click, and basic device information.
            If you did not come from one of our ads, nothing is sent to Google Ads. We never send your name, contact details, or anything you type in a form, and we
            have turned off ad personalization, so it is not used to build audiences or to
            choose which ads you see.
          </p>
        )}

        <p className="mb-4">
          You can change this at any time with &ldquo;Privacy choices&rdquo; at the
          bottom of every page. Turning it off stops future measurement; it does not
          delete what was already sent.
          {hasStored && (
            <>
              {" "}
              <strong className="text-ink">
                Currently:{" "}
                {both
                  ? OFFERED.map((c) => `${LABEL[c]} ${stored(c) ? "on" : "off"}`).join(", ")
                  : stored(OFFERED[0])
                    ? "allowed"
                    : "off"}
                .
              </strong>
            </>
          )}
        </p>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => save(allOf(true))} className={button}>
            {both ? "Allow both" : OFFERED[0] === "analytics" ? "Allow analytics" : "Allow ad measurement"}
          </button>
          <button type="button" onClick={() => save(allOf(false))} className={button}>
            No thanks
          </button>
          {both && (
            <button
              type="button"
              onClick={() => save({ analytics: checked("analytics"), ads: checked("ads") })}
              className={button}
            >
              Save my choices
            </button>
          )}
          {!asking && (
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="rounded-lg px-3 py-2 text-teal-700 underline hover:text-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-300"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function ChoiceBox({
  id,
  checked,
  onChange,
  title,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={`${id}-desc`}
        className="mt-1 h-4 w-4 shrink-0 accent-teal-600"
      />
      <div>
        <label htmlFor={id} className="font-semibold text-ink">
          {title}
        </label>
        <p id={`${id}-desc`}>{children}</p>
      </div>
    </div>
  );
}

export function PrivacyChoicesLink({ className }: { className?: string }) {
  if (!measurementEnabled) return null;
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
