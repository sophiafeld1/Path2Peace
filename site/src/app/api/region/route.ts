// Tells the browser whether this visit comes from a region where Google requires consent
// before measurement (EEA, UK, Switzerland). There, and whenever the country is unknown,
// measurement stays off unless the visitor turns it on in Privacy choices.
//
// Uses only the country header Vercel adds to each request (x-vercel-ip-country). No IP
// address, cookie or outside service. The reply carries one yes/no, not the country.
// A visitor who forges the header only changes their own default.

// EU member states, EU outermost regions with their own codes, Åland, Iceland, Liechtenstein,
// Norway, the UK and Switzerland. Plus codes that mean "unknown" (XX, T1 = Tor, EU, AP, A1, A2, O1).
const CONSENT_REQUIRED = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "GF", "GP", "MQ", "RE", "YT", "MF", "AX",
  "IS", "LI", "NO",
  "GB", "CH",
  "XX", "T1", "EU", "AP", "A1", "A2", "O1",
]);

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const country = (request.headers.get("x-vercel-ip-country") ?? "").trim().toUpperCase();
  const consentRequired = !/^[A-Z][A-Z0-9]$/.test(country) || CONSENT_REQUIRED.has(country);
  return Response.json(
    { consentRequired },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
