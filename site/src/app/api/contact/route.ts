import { NextResponse } from "next/server";
import { buildEmail, newInquiryRef, validateInquiry, type InquiryInput } from "@/lib/inquiry";

// Reply contract (both forms):
//   200 { success: true, accepted: true }       Postmark accepted the message (ErrorCode 0).
//                                               The only reply that counts as an inquiry.
//   200 { success: true }                       Spam trap filled. A complete inquiry is still
//                                               emailed, marked "[Possible spam]"; never counted.
//   400 { error, field? }                       Validation failed; field names the input.
//   500 { error }                               Not configured, or the send failed.
// Successful replies also carry `ref` (the inquiry reference in the email) and, when sent, `id`
// (Postmark's message id), so a test can be traced in Postmark without reading server logs.
//
// Every outcome writes one log line starting "inquiry:" (Vercel > Logs). The lines never hold
// a visitor's name, contact details or message; email addresses in error text are removed.

function log(outcome: string, details: Record<string, unknown> = {}) {
  console.log(`inquiry: ${outcome} ${JSON.stringify(details)}`);
}

const noEmails = (text: string) => text.replace(/[^\s@<>"']+@[^\s@<>"']+/g, "<email>").slice(0, 300);
const domainOf = (address: string) => address.split("@")[1]?.replace(/>.*$/, "") ?? "unknown";

export async function POST(request: Request) {
  try {
    let body: InquiryInput;
    try {
      body = await request.json();
    } catch {
      log("invalid", { reason: "not JSON" });
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const result = validateInquiry(body ?? {});
    if (result.kind === "spam") {
      log("trap-dropped", { reason: "spam trap filled and inquiry incomplete; no email" });
      return NextResponse.json({ success: true });
    }
    if (result.kind === "invalid") {
      log("invalid", { field: result.field ?? "required fields" });
      return NextResponse.json(
        { error: result.error, ...(result.field ? { field: result.field } : {}) },
        { status: 400 }
      );
    }
    const inquiry = result.inquiry;

    const token = process.env.POSTMARK_SERVER_TOKEN;
    const from = process.env.POSTMARK_FROM_EMAIL;
    const to = process.env.CONTACT_RECIPIENT_EMAIL;

    if (!token || !from || !to) {
      log("not-configured", { token: Boolean(token), from: Boolean(from), to: Boolean(to) });
      return NextResponse.json(
        { error: "Contact form is not configured. Please call 703-340-6920." },
        { status: 500 }
      );
    }

    const ref = newInquiryRef();
    const { subject, text } = buildEmail(inquiry, ref);

    const { ServerClient } = await import("postmark");
    const client = new ServerClient(token);

    const sent = await client.sendEmail({
      From: from,
      To: to,
      ReplyTo: inquiry.email,
      Subject: subject,
      TextBody: text,
    });

    const details = {
      ref,
      form: inquiry.form,
      trapped: inquiry.trapped,
      trapAutofill: inquiry.trapAutofill,
      fromAd: Boolean(inquiry.campaignid || inquiry.adgroupid),
      toDomain: domainOf(to),
      fromDomain: domainOf(from),
      // Postmark's test token accepts every message and delivers none.
      testToken: token === "POSTMARK_API_TEST",
    };

    // `accepted` means Postmark accepted the message for delivery (ErrorCode 0). It is not
    // proof the email reached the inbox. The browser counts an inquiry only when it is true.
    if (sent.ErrorCode !== 0) {
      log("send-refused", { ...details, postmarkCode: sent.ErrorCode, postmarkSays: noEmails(sent.Message ?? "") });
      return NextResponse.json(
        { error: "Failed to send message. Please call 703-340-6920." },
        { status: 500 }
      );
    }

    log(inquiry.trapped ? "sent-flagged" : "sent", {
      ...details,
      postmarkId: sent.MessageID,
      postmarkSays: noEmails(sent.Message ?? ""),
    });
    // A trapped inquiry is emailed but never reported as accepted, so it is never counted.
    return NextResponse.json(
      inquiry.trapped
        ? { success: true, ref, id: sent.MessageID }
        : { success: true, accepted: true, ref, id: sent.MessageID }
    );
  } catch (error) {
    const e = error as { name?: string; code?: unknown; statusCode?: unknown; message?: string };
    log("send-failed", {
      error: e?.name ?? "unknown",
      postmarkCode: e?.code,
      status: e?.statusCode,
      says: noEmails(e?.message ?? ""),
    });
    return NextResponse.json(
      { error: "Failed to send message. Please call 703-340-6920." },
      { status: 500 }
    );
  }
}
