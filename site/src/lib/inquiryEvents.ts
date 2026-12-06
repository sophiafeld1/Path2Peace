// Called exactly once per inquiry that the contact API reports as accepted by Postmark
// (`accepted: true` in the response), after the form has been replaced by the thank-you
// message (so no typed values are left on the page when a tag runs). Not called for button
// clicks, browser or server validation failures, spam/honeypot responses or failed sends.
//
// This is an accepted inquiry: not a booked appointment, and not proof the email reached
// the practice inbox.
//
// Each tag below fires once, from this one place, and only if that category is switched on
// and the visitor allowed it (checked inside gtag.ts).

import { adsEnabled, analyticsEnabled } from "./analytics/config";
import { trackAdsConversion, trackLead } from "./analytics/gtag";

export type FormVariant = "contact" | "ad";

export function onInquiryAccepted(form: FormVariant): void {
  if (analyticsEnabled) trackLead(form);
  if (adsEnabled) trackAdsConversion();
}
