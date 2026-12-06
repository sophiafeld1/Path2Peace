import { describe, expect, it } from "vitest";
import { isMeasuredPath } from "../../src/lib/analytics/paths";

describe("isMeasuredPath", () => {
  it("public pages are measured", () => {
    for (const p of ["/", "/contact", "/reston-therapy", "/modalities/emdr", "/blog/x", "/clientele"])
      expect(isMeasuredPath(p), p).toBe(true);
  });
  it("reserved patient/intake/account prefixes never are", () => {
    for (const p of ["/intake", "/intake/", "/Intake/form", "/patients/1", "/portal", "/account/x", "/clients/a", "/login", "/forms/new", "/api/contact", "/studio/desk"])
      expect(isMeasuredPath(p), p).toBe(false);
  });
});
