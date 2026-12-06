// The /api/contact route with Postmark replaced by a stub: nothing can be sent from here.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendEmail = vi.fn();
vi.mock("postmark", () => ({
  ServerClient: class {
    sendEmail = sendEmail;
  },
}));

const { POST } = await import("../../src/app/api/contact/route");

const base = { name: "Test Person", email: "test.person@example.com", phone: "703-555-0100", message: "Hi" };
const post = async (body: unknown) => {
  const res = await POST(new Request("http://localhost/api/contact", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
  return { status: res.status, json: await res.json() };
};
const logs: string[] = [];

beforeEach(() => {
  sendEmail.mockReset().mockResolvedValue({ ErrorCode: 0, MessageID: "stub-id", Message: "OK" });
  process.env.POSTMARK_SERVER_TOKEN = "POSTMARK_API_TEST";
  process.env.POSTMARK_FROM_EMAIL = "sender@example.com";
  process.env.CONTACT_RECIPIENT_EMAIL = "inbox@example.com";
  logs.length = 0;
  vi.spyOn(console, "log").mockImplementation((line: string) => void logs.push(line));
});
afterEach(() => vi.restoreAllMocks());

describe("POST /api/contact", () => {
  it("normal inquiry: sent and accepted", async () => {
    const r = await post(base);
    expect(r).toMatchObject({ status: 200, json: { success: true, accepted: true, id: "stub-id" } });
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(logs[0]).toMatch(/^inquiry: sent /);
  });
  it("trap holding unrelated text: emailed flagged, NOT accepted", async () => {
    const r = await post({ ...base, confirm_blank: "zzz" });
    expect(r.json).toMatchObject({ success: true });
    expect(r.json.accepted).toBeUndefined();
    expect(sendEmail.mock.calls[0][0].Subject).toMatch(/^\[Possible spam\] /);
    expect(logs[0]).toMatch(/^inquiry: sent-flagged /);
  });
  it("trap autofilled with the visitor's own first name: accepted, not flagged", async () => {
    const r = await post({ ...base, confirm_blank: "Test" });
    expect(r.json).toMatchObject({ success: true, accepted: true });
    expect(sendEmail.mock.calls[0][0].Subject).not.toMatch(/Possible spam/);
    expect(logs[0]).toContain('"trapAutofill":true');
  });
  it("trap filled + incomplete: quiet success, no email, not accepted", async () => {
    const r = await post({ ...base, message: "", confirm_blank: "zzz" });
    expect(r).toMatchObject({ status: 200, json: { success: true } });
    expect(r.json.accepted).toBeUndefined();
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("invalid input: 400 with the field", async () => {
    expect(await post({ ...base, email: "nope" })).toMatchObject({ status: 400, json: { field: "email" } });
    expect((await post("{bad json")).status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("not configured: 500, no send", async () => {
    delete process.env.POSTMARK_SERVER_TOKEN;
    expect((await post(base)).status).toBe(500);
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("Postmark refuses or throws: 500, never accepted", async () => {
    sendEmail.mockResolvedValueOnce({ ErrorCode: 406, Message: "Inactive recipient x@y.com" });
    const refused = await post(base);
    expect(refused.status).toBe(500);
    expect(logs.join("\n")).not.toContain("x@y.com");
    sendEmail.mockRejectedValueOnce(new Error("network"));
    expect((await post(base)).status).toBe(500);
  });
  it("log lines never hold the visitor's details", async () => {
    await post({ ...base, confirm_blank: "zzz" });
    await post({ ...base, confirm_blank: "Test" });
    const all = logs.join("\n");
    for (const s of ["Test Person", "test.person", "555-0100", "Hi"]) expect(all).not.toContain(s);
  });
});
