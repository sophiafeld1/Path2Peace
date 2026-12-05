"use client";

// Site-wide Google Analytics with an opt-in choice.
// Renders nothing at all unless analytics is switched on (lib/analytics/config.ts).

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { analyticsEnabled } from "@/lib/analytics/config";
import {
  OPEN_CHOICES_EVENT,
  consentServerSnapshot,
  consentSnapshot,
  subscribeConsent,
  writeConsent,
} from "@/lib/analytics/consent";
import {
  isGoogleTagLoaded,
  loadGoogleTag,
  stopAndClearGoogleAnalytics,
  trackPageView,
} from "@/lib/analytics/gtag";

export default function Analytics() {
  if (!analyticsEnabled) return null;
  return <AnalyticsInner />;
}

function AnalyticsInner() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribeConsent, consentSnapshot, consentServerSnapshot);
  const [panelOpen, setPanelOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Load the Google tag only once the visitor has opted in.
  // If the choice is withdrawn in another tab while this tab has the tag loaded, stop it here
  // too and reload so the script is gone.
  useEffect(() => {
    if (consent === "granted") loadGoogleTag();
    else if (consent === "denied" && isGoogleTagLoaded()) {
      stopAndClearGoogleAnalytics();
      window.location.reload();
    }
  }, [consent]);

  // One page_view per path, initial load and client-side navigation alike.
  // Deferred a frame so document.title has been updated for the new page.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => trackPageView(pathname));
    return () => window.cancelAnimationFrame(id);
  }, [pathname, consent]);

  // Footer "Privacy choices" link.
  useEffect(() => {
    const show = () => setPanelOpen(true);
    window.addEventListener(OPEN_CHOICES_EVENT, show);
    return () => window.removeEventListener(OPEN_CHOICES_EVENT, show);
  }, []);

  // Opened from the footer link: move focus into the panel.
  useEffect(() => {
    if (panelOpen) headingRef.current?.focus();
  }, [panelOpen]);

  const allow = useCallback(() => {
    writeConsent("granted");
    setPanelOpen(false);
  }, []);

  // Clears cookies now; if the tag was loaded, the consent effect above then reloads the
  // page (in this tab and any other open tab), since a loaded script can't be unloaded.
  const decline = useCallback(() => {
    stopAndClearGoogleAnalytics();
    writeConsent("denied");
    setPanelOpen(false);
  }, []);

  const asking = consent === "unset";
  if (!asking && !panelOpen) return null;
  const current = consent === "granted" || consent === "denied" ? consent : null;

  return (
    <section
      role="region"
      aria-labelledby="privacy-choices-heading"
      className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4 sm:px-6"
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
        <p className="mb-2">
          With your OK, this site uses Google Analytics to count visits, see which
          pages are read, and count how many inquiries are sent. It sets cookies and
          sends Google the page you are on and basic device information. We never
          send your name, contact details, or anything you type in the contact form,
          and it is not used for advertising.
        </p>
        <p className="mb-4">
          You can change this at any time with &ldquo;Privacy choices&rdquo; at the
          bottom of every page. Turning it off stops future measurement; it does not
          delete what was already sent.
          {current !== null && (
            <>
              {" "}
              <strong className="text-ink">
                Currently: {current === "granted" ? "allowed" : "off"}.
              </strong>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={allow}
            className="rounded-lg border border-teal-500 bg-teal-500 px-5 py-2 font-semibold text-ivory hover:bg-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-300"
          >
            Allow analytics
          </button>
          <button
            type="button"
            onClick={decline}
            className="rounded-lg border border-teal-500 bg-teal-500 px-5 py-2 font-semibold text-ivory hover:bg-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-300"
          >
            No thanks
          </button>
          {current !== null && (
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

export function PrivacyChoicesLink({ className }: { className?: string }) {
  if (!analyticsEnabled) return null;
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
