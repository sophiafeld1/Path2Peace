// Called exactly once per inquiry that the contact API reports as accepted by
// Postmark (`accepted: true` in the response). Not called for button clicks,
// browser or server validation failures, spam/honeypot responses or failed sends.
//
// This is an accepted inquiry: not a booked appointment, and not proof the email
// reached the practice inbox.
//
// The landing-page plan's Phase 2 attaches its consent-gated Google Ads conversion
// here as well; each tag fires once, from this one place.

import { analyticsEnabled } from "./analytics/config";
import { trackLead } from "./analytics/gtag";

export type FormVariant = "contact" | "ad";

export function onInquiryAccepted(form: FormVariant): void {
  if (analyticsEnabled) trackLead(form);
}
