// Routes that are never measured, by Analytics or Ads, whatever the visitor chose.
//
// Reserved for any future intake, patient, client-portal or account pages: if one is added
// under these prefixes, no Google tag loads there, no event is sent, and arriving there from a
// measured page reloads it so an already-loaded tag is gone. A route for those purposes that
// does NOT fit these prefixes must be added here before it ships.

const UNMEASURED_PREFIXES = [
  "/intake",
  "/patient",
  "/patients",
  "/client",
  "/clients",
  "/portal",
  "/account",
  "/login",
  "/signin",
  "/sign-in",
  "/forms",
  "/api",
  "/studio",
];

export function isMeasuredPath(pathname: string): boolean {
  const p = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return !UNMEASURED_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}
