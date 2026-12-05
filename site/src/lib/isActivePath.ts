/**
 * True when `href` is the page being viewed, or a parent section of it
 * (e.g. "/modalities" is active on "/modalities/emdr"). Home ("/") only
 * matches itself, otherwise it would be active everywhere.
 */
export function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}
