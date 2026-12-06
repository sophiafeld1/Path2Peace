import { describe, expect, it } from "vitest";
import { buildEmail, newInquiryRef, repeatsOwnDetails, sourceLine, validateInquiry, type CleanInquiry } from "../../src/lib/inquiry";

const base = { name: "Test Person", email: "test.person@example.com", phone: "703-555-0100", message: "Hi" };
const ok = (body: object): CleanInquiry => {
  const r = validateInquiry(body);
  if (r.kind !== "ok") throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r.inquiry;
};
const field = (body: object) => {
  const r = validateInquiry(body);
  return r.kind === "invalid" ? r.field : `not invalid: ${r.kind}`;
};

describe("validateInquiry", () => {
  it("contact form: missing phone gives the original message", () =>
    expect(validateInquiry({ ...base, phone: "" })).toEqual({ kind: "invalid", field: null, error: "All fields are required." }));
  it("ad form: phone optional, acknowledgment must be exactly true", () => {
    expect(validateInquiry({ ...base, form: "ad", phone: "", ack: true }).kind).toBe("ok");
    expect(field({ ...base, form: "ad", ack: false })).toBe("ack");
    expect(field({ ...base, form: "ad", ack: "true" })).toBe("ack");
  });
  it("bad email, oversize message", () => {
    expect(field({ ...base, email: "a@b" })).toBe("email");
    expect(field({ ...base, message: "x".repeat(5001) })).toBe("message");
  });
  it("source ids: digits only; submission id: UUID only; unknown form -> contact", () => {
    expect(ok({ ...base, campaignid: "12a", adgroupid: "1".repeat(21) })).toMatchObject({ campaignid: "", adgroupid: "" });
    expect(ok({ ...base, campaignid: "123", adgroupid: "456" })).toMatchObject({ campaignid: "123", adgroupid: "456" });
    expect(ok({ ...base, submissionId: "abc" }).submissionId).toBe("");
    expect(ok({ ...base, form: "x" }).form).toBe("contact");
  });
});

describe("spam trap", () => {
  it("empty trap: normal inquiry", () => expect(ok(base)).toMatchObject({ trapped: false, trapAutofill: false }));
  it("trap filled + incomplete inquiry: spam, no email", () =>
    expect(validateInquiry({ ...base, message: "", confirm_blank: "x" })).toEqual({ kind: "spam" }));
  it("trap filled with unrelated text: flagged, not counted", () => {
    expect(ok({ ...base, confirm_blank: "http://cheap-pills.example" })).toMatchObject({ trapped: true, trapAutofill: false });
    expect(ok({ ...base, website: "buy now" })).toMatchObject({ trapped: true }); // old field name
  });
  it("trap repeating the submitted details (autofill compatibility): counted", () => {
    for (const v of ["Test", "test", " Person ", "Test Person", "test.person@example.com", "test.person", "7035550100", "(703) 555-0100", "555-0100"])
      expect(ok({ ...base, confirm_blank: v }), v).toMatchObject({ trapped: false, trapAutofill: true });
  });
  it("near misses stay flagged", () => {
    for (const v of ["T", "Testy", "Test Personality", "example.com", "0100", "Test x"])
      expect(ok({ ...base, confirm_blank: v }), v).toMatchObject({ trapped: true });
  });
  it("trade-off, by design: a bot copying its own submitted name into the trap is counted too", () =>
    expect(ok({ ...base, name: "Spam Bot", confirm_blank: "Spam Bot" })).toMatchObject({ trapped: false, trapAutofill: true }));
  it("repeatsOwnDetails needs real details to compare", () =>
    expect(repeatsOwnDetails("5550100", { name: "A B", email: "a@b.co", phone: "" })).toBe(false));
});

describe("notification email", () => {
  it("source lines", () => {
    expect(sourceLine({ campaignid: "", adgroupid: "" })).toBe("Source: unknown");
    expect(sourceLine({ campaignid: "1", adgroupid: "" })).toBe("Source: Google Ads campaign 1, ad group unknown");
  });
  it("ad email: one-line subject, source and acknowledgment lines", () => {
    const q = ok({ ...base, name: "Evil\r\nBcc: x", form: "ad", ack: true, campaignid: "123", adgroupid: "456", submissionId: "123e4567-e89b-12d3-a456-426614174000" });
    const e = buildEmail(q, "P2P-ABCDEF");
    expect(e.subject).toBe("New inquiry (Ad landing page) from Evil Bcc: x · ref P2P-ABCDEF");
    expect(e.text).toContain("Form: Ad landing page\nSource: Google Ads campaign 123, ad group 456\nPayment terms acknowledged: yes");
    expect(e.text).toContain("Inquiry ref: P2P-ABCDEF\nSubmission id: 123e4567-e89b-12d3-a456-426614174000");
  });
  it("contact email keeps its subject", () => {
    const e = buildEmail(ok(base), "P2P-XYZ234");
    expect(e.subject).toBe("New Contact Form Submission from Test Person");
    expect(e.text).not.toContain("Payment terms");
  });
  it("flagged and autofill notes", () => {
    const flagged = buildEmail(ok({ ...base, confirm_blank: "zzz" }), "P2P-AAAAAA");
    expect(flagged.subject.startsWith("[Possible spam] ")).toBe(true);
    const auto = buildEmail(ok({ ...base, confirm_blank: "Test" }), "P2P-AAAAAA");
    expect(auto.subject.startsWith("[Possible spam]")).toBe(false);
    expect(auto.text).toContain("treated as a normal inquiry");
  });
  it("ref format", () => expect(newInquiryRef()).toMatch(/^P2P-[2-9A-HJKMNP-Z]{6}$/));
});
