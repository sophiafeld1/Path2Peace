import { NextResponse } from "next/server";
import { buildEmail, newInquiryRef, validateInquiry, type InquiryInput } from "@/lib/inquiry";

// Reply contract (both forms):
//   200 { success: true, accepted: true }       Postmark accepted the message (ErrorCode 0).
//                                               The only reply that counts as an inquiry.
//   200 { success: true }                       Honeypot filled: looks normal to a bot; no email.
//   400 { error, field? }                       Validation failed; field names the input.
//   500 { error }                               Not configured, or the send failed.

export async function POST(request: Request) {
  try {
    let body: InquiryInput;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const result = validateInquiry(body ?? {});
    if (result.kind === "spam") {
      return NextResponse.json({ success: true });
    }
    if (result.kind === "invalid") {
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
      console.error("Missing Postmark environment variables");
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

    // `accepted` means Postmark accepted the message for delivery (ErrorCode 0). It is not
    // proof the email reached the inbox. The browser counts an inquiry only when it is true.
    if (sent.ErrorCode !== 0) {
      console.error("Postmark did not accept the message:", sent.ErrorCode);
      return NextResponse.json(
        { error: "Failed to send message. Please call 703-340-6920." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, accepted: true });
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json(
      { error: "Failed to send message. Please call 703-340-6920." },
      { status: 500 }
    );
  }
}
