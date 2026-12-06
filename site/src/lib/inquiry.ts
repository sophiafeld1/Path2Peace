// Server-side rules for both inquiry forms: validation and the notification email.
// Pure functions, so they can be tested without sending anything.

import { randomInt } from "node:crypto";

export type FormVariant = "contact" | "ad";
export type InquiryField = "name" | "email" | "phone" | "message" | "ack";

export interface InquiryInput {
  form?: unknown;
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  message?: unknown;
  ack?: unknown;
  // Spam trap: hidden from people, filled by bots. `website` is the old field name, still
  // read so a browser running an older copy of the page is handled the same way.
  confirm_blank?: unknown;
  website?: unknown;
  campaignid?: unknown;
  adgroupid?: unknown;
  submissionId?: unknown;
}

export interface CleanInquiry {
  form: FormVariant;
  name: string;
  email: string;
  phone: string;
  message: string;
  ackGiven: boolean;
  campaignid: string; // "" when missing or invalid
  adgroupid: string;
  submissionId: string; // "" when missing or invalid
  // The hidden spam-trap field was filled. The inquiry is still emailed, marked as possible
  // spam, because browser autofill can fill the field for a real person. Never counted.
  trapped: boolean;
}

export type ValidationResult =
  | { kind: "spam" }
  | { kind: "invalid"; field: InquiryField | null; error: string }
  | { kind: "ok"; inquiry: CleanInquiry };

export const LIMITS = { name: 200, email: 254, phone: 40, message: 5000 } as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DIGITS = /^\d{1,20}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function validateInquiry(body: InquiryInput): ValidationResult {
  // Hidden field filled: a bot, or a real person's autofill. A complete inquiry is still
  // emailed (flagged); an incomplete one gets a quiet, normal-looking reply and no email.
  const trapped = str(body.confirm_blank) !== "" || str(body.website) !== "";
  const checked = check(body, trapped);
  return trapped && checked.kind === "invalid" ? { kind: "spam" } : checked;
}

function check(body: InquiryInput, trapped: boolean): ValidationResult {
  const form: FormVariant = body.form === "ad" ? "ad" : "contact";
  const name = str(body.name);
  const email = str(body.email);
  const phone = str(body.phone);
  const message = str(body.message);
  const ackGiven = body.ack === true;

  if (form === "contact" && (!name || !email || !phone || !message)) {
    // Same message the contact form has always shown.
    return { kind: "invalid", field: null, error: "All fields are required." };
  }
  if (!name) return { kind: "invalid", field: "name", error: "Please enter your name." };
  if (!email) return { kind: "invalid", field: "email", error: "Please enter your email address." };
  if (!message) return { kind: "invalid", field: "message", error: "Please enter a brief message." };

  if (!EMAIL.test(email) || email.length > LIMITS.email) {
    return { kind: "invalid", field: "email", error: "Please provide a valid email address." };
  }
  if (name.length > LIMITS.name) {
    return { kind: "invalid", field: "name", error: "Please shorten your name." };
  }
  if (phone.length > LIMITS.phone) {
    return { kind: "invalid", field: "phone", error: "Please check your phone number." };
  }
  if (message.length > LIMITS.message) {
    return {
      kind: "invalid",
      field: "message",
      error: `Please keep your message under ${LIMITS.message} characters.`,
    };
  }
  if (form === "ad" && !ackGiven) {
    return {
      kind: "invalid",
      field: "ack",
      error: "Please confirm you have read the fees and payment terms.",
    };
  }

  const campaignid = typeof body.campaignid === "string" && DIGITS.test(body.campaignid) ? body.campaignid : "";
  const adgroupid = typeof body.adgroupid === "string" && DIGITS.test(body.adgroupid) ? body.adgroupid : "";
  const submissionId =
    typeof body.submissionId === "string" && UUID.test(body.submissionId) ? body.submissionId : "";

  return {
    kind: "ok",
    inquiry: { form, name, email, phone, message, ackGiven, campaignid, adgroupid, submissionId, trapped },
  };
}

// Random, server-generated, e.g. P2P-7KQ4MX. Lets the practice refer to an inquiry without names.
const REF_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newInquiryRef(): string {
  let ref = "";
  for (let i = 0; i < 6; i++) ref += REF_CHARS[randomInt(REF_CHARS.length)];
  return `P2P-${ref}`;
}

export function sourceLine(q: Pick<CleanInquiry, "campaignid" | "adgroupid">): string {
  if (!q.campaignid && !q.adgroupid) return "Source: unknown";
  return `Source: Google Ads campaign ${q.campaignid || "unknown"}, ad group ${q.adgroupid || "unknown"}`;
}

const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ");

export function buildEmail(q: CleanInquiry, ref: string): { subject: string; text: string } {
  const subject =
    (q.trapped ? "[Possible spam] " : "") +
    (q.form === "ad"
      ? `New inquiry (Ad landing page) from ${oneLine(q.name)} · ref ${ref}`
      : `New Contact Form Submission from ${oneLine(q.name)}`); // unchanged for /contact

  const lines = [
    `Name: ${q.name}`,
    `Email: ${q.email}`,
    `Phone: ${q.phone || "(not given)"}`,
    ``,
    `Message:`,
    q.message,
    ``,
    `---`,
    `Form: ${q.form === "ad" ? "Ad landing page" : "Contact page"}`,
    sourceLine(q),
  ];
  if (q.form === "ad") lines.push(`Payment terms acknowledged: ${q.ackGiven ? "yes" : "no"}`);
  if (q.trapped) {
    lines.push("Spam check: a hidden field was filled. This may be a bot, or a real person whose browser autofilled it.");
  }
  lines.push(`Inquiry ref: ${ref}`, `Submission id: ${q.submissionId || "none"}`);

  return { subject, text: lines.join("\n") };
}
