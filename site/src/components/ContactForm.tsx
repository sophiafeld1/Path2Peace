"use client";

import { useEffect, useRef, useState } from "react";
import Button from "./ui/Button";
import { onInquiryAccepted, type FormVariant } from "@/lib/inquiryEvents";
import { captureAdSource, readAdSource } from "@/lib/adSource";

interface FormData {
  name: string;
  email: string;
  phone: string;
  message: string;
  ack: boolean;
}

type Field = "name" | "email" | "phone" | "message" | "ack";

const EMPTY: FormData = { name: "", email: "", phone: "", message: "", ack: false };

const INPUT =
  "w-full rounded-xl border border-gray-300 px-4 py-3 text-ink focus:border-teal-500 focus:ring-2 focus:ring-teal-300 outline-none transition-colors";

export const PAYMENT_ACK_TEXT =
  "I understand Path to Peace Psychotherapy is self-pay / out-of-network and does not bill insurance. Payment is due at the time of service; a monthly superbill is provided that I may submit to my insurer. Questions about fees are welcome.";

function newSubmissionId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return "";
  }
}

export default function ContactForm({ variant = "contact" }: { variant?: FormVariant }) {
  const isAd = variant === "ad";
  const [formData, setFormData] = useState<FormData>(EMPTY);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [errorField, setErrorField] = useState<Field | null>(null);
  const leadCounted = useRef(false);
  // Synchronous lock: a fast double click can fire twice before React re-renders the
  // disabled button. Not server-side deduplication (there is no database).
  const inFlight = useRef(false);
  // One id per form instance; a retry after a failure reuses it, so a duplicate email is
  // recognizable.
  const submissionId = useRef("");

  // Set when the server accepts the inquiry; the measurement hook runs only after the thank-you
  // message has replaced the form, so no typed values are on the page when a Google tag runs.
  const leadPending = useRef(false);

  useEffect(() => {
    captureAdSource();
  }, []);

  useEffect(() => {
    if (status === "success" && leadPending.current) {
      leadPending.current = false;
      onInquiryAccepted(variant);
    }
  }, [status, variant]);

  // /contact keeps its original ids (name, email, ...); the ad form is prefixed.
  const id = (f: string) => (isAd ? `ad-${f}` : f);
  const errorId = (f: Field) => `${id(f)}-error`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    if (!submissionId.current) submissionId.current = newSubmissionId();

    setStatus("sending");
    setErrorMessage("");
    setErrorField(null);

    const source = readAdSource();
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form: variant,
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          message: formData.message,
          ...(isAd ? { ack: formData.ack } : {}),
          confirm_blank: honeypot,
          campaignid: source.campaignid,
          adgroupid: source.adgroupid,
          submissionId: submissionId.current,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data?.accepted === true && !leadCounted.current) {
          leadCounted.current = true;
          leadPending.current = true; // sent by the effect below, once the form is gone
        }
        setStatus("success");
        setFormData(EMPTY);
      } else {
        setStatus("error");
        setErrorField((data?.field as Field) ?? null);
        setErrorMessage(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setStatus("error");
      setErrorMessage("Unable to send your message. Please call us at 703-340-6920.");
    } finally {
      inFlight.current = false;
    }
  }

  if (status === "success") {
    return isAd ? (
      <div className="bg-teal-50 rounded-lg p-10 text-center" role="status">
        <h3 className="font-heading text-2xl font-bold text-ink mb-4">Thank you. Your inquiry was sent.</h3>
        <p className="text-body">
          Sending an inquiry doesn&apos;t book an appointment. We&apos;ll be in touch to talk about
          what you&apos;re looking for, fit and scheduling.
        </p>
      </div>
    ) : (
      <div className="bg-teal-50 rounded-lg p-10 text-center">
        <h3 className="font-heading text-2xl font-bold text-ink mb-4">
          Thank You!
        </h3>
        <p className="text-body">
          Thank you for reaching out to us, we will be in touch with you as soon
          as possible! If you would like to speak with us over the phone, our
          number is{" "}
          <a
            href="tel:+17033406920"
            className="text-teal-600 font-semibold hover:text-teal-700"
          >
            703-340-6920
          </a>
          .
        </p>
      </div>
    );
  }

  const fieldError = (f: Field) =>
    status === "error" && errorField === f ? (
      <p id={errorId(f)} className="mt-2 text-red-600 text-sm">
        {errorMessage}
      </p>
    ) : null;
  const a11y = (f: Field, hintId?: string) => {
    const invalid = status === "error" && errorField === f;
    const describedBy = [hintId, invalid ? errorId(f) : undefined].filter(Boolean).join(" ");
    return {
      "aria-invalid": invalid || undefined,
      "aria-describedby": describedBy || undefined,
    };
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor={id("name")} className="block text-sm font-medium text-ink mb-2">
          Name *
        </label>
        <input
          type="text"
          id={id("name")}
          required
          autoComplete="name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className={INPUT}
          {...a11y("name")}
        />
        {fieldError("name")}
      </div>

      <div>
        <label htmlFor={id("email")} className="block text-sm font-medium text-ink mb-2">
          Email *
        </label>
        <input
          type="email"
          id={id("email")}
          required
          autoComplete="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          className={INPUT}
          {...a11y("email")}
        />
        {fieldError("email")}
      </div>

      <div>
        <label htmlFor={id("phone")} className="block text-sm font-medium text-ink mb-2">
          {isAd ? "Phone (optional)" : "Phone Number *"}
        </label>
        <input
          type="tel"
          id={id("phone")}
          required={!isAd}
          autoComplete="tel"
          value={formData.phone}
          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          className={INPUT}
          {...a11y("phone")}
        />
        {fieldError("phone")}
      </div>

      <div>
        <label htmlFor={id("message")} className="block text-sm font-medium text-ink mb-2">
          Message *
        </label>
        {isAd && (
          <p id={`${id("message")}-hint`} className="text-sm text-body mb-2">
            A few words about what you&apos;re looking for is enough. Please don&apos;t include
            detailed health history.
          </p>
        )}
        <textarea
          id={id("message")}
          required
          rows={5}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          placeholder={
            isAd
              ? undefined
              : "Please provide information about yourself or your child/teen and describe how we can help."
          }
          className={`${INPUT} resize-vertical`}
          {...a11y("message", isAd ? `${id("message")}-hint` : undefined)}
        />
        {fieldError("message")}
      </div>

      {isAd && (
        <div>
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              id={id("ack")}
              required
              checked={formData.ack}
              onChange={(e) => setFormData({ ...formData, ack: e.target.checked })}
              className="mt-1 h-5 w-5 shrink-0 rounded border-gray-300 accent-teal-600 focus:ring-2 focus:ring-teal-300"
              {...a11y("ack")}
            />
            <label htmlFor={id("ack")} className="text-sm text-body leading-relaxed">
              {PAYMENT_ACK_TEXT} *
            </label>
          </div>
          {fieldError("ack")}
        </div>
      )}

      {status === "error" && errorField === null && (
        <p className="text-red-600 text-sm" role="alert">
          {errorMessage}
        </p>
      )}
      {status === "error" && errorField !== null && (
        <p className="sr-only" role="alert">
          {errorMessage}
        </p>
      )}

      {/* Spam trap: hidden from people and screen readers; bots tend to fill it. The name and
          label avoid words autofill maps to saved details (website, url, company, name...), and
          it sits after the message rather than before Name, where autofill read it as a first-name
          box. If it still ends up repeating the submitted name, email or phone, the server treats
          the inquiry as ordinary (a compatibility rule; see lib/inquiry.ts). */}
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor={id("confirm-blank")}>Leave this box empty</label>
        <input
          type="text"
          id={id("confirm-blank")}
          name="confirm_blank"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <Button type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Sending..." : isAd ? "Send inquiry" : "Send Message"}
      </Button>

      {!isAd && (
        <p className="text-sm text-gray-500">
          Expect a response within one business day.
        </p>
      )}
    </form>
  );
}
