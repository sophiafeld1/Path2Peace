import type { Metadata } from "next";
import Link from "next/link";
import HeroSection from "@/components/ui/HeroSection";
import ContactForm from "@/components/ContactForm";
import Button from "@/components/ui/Button";
import { HERO_MOUNTAIN_IMAGE } from "@/lib/constants";

// Paid-search landing page (plans/2026-12-05-ad-landing-page.md, Phase 1).
// Not in the header navigation or the sitemap, and noindex, so it doesn't compete with
// /services-offered in organic search.

export const metadata: Metadata = {
  title: "Therapy in Reston, VA, near Reston Town Center",
  description:
    "In-person individual therapy in Reston, VA for anxiety, stress and trauma, including EMDR and Internal Family Systems (IFS). Self-pay / out-of-network.",
  robots: { index: false, follow: true },
};

const FOCUS = [
  {
    title: "Anxiety & stress",
    text: "Chronic anxiety, worry and stress, often connected to earlier difficult experiences. We work at a pace that feels manageable.",
    href: "/our-approach",
    link: "Our approach",
  },
  {
    title: "Trauma",
    text: "Specialized care for trauma, including developmental and complex trauma, in a safe, attuned therapeutic relationship.",
    href: "/our-approach",
    link: "How we work with trauma",
  },
  {
    title: "EMDR therapy",
    text: "Eye Movement Desensitization and Reprocessing (EMDR) helps you process and heal from traumatic experiences and distressing memories, so they no longer carry the same emotional intensity.",
    href: "/modalities/emdr",
    link: "About EMDR",
  },
  {
    title: "Internal Family Systems (IFS)",
    text: "IFS sees the mind as made up of different parts, like a family, each representing aspects of ourselves, and works with them toward healing.",
    href: "/modalities/internal-family-systems",
    link: "About IFS",
  },
];

export default function RestonTherapyPage() {
  return (
    <>
      <HeroSection
        compact
        backgroundImage={HERO_MOUNTAIN_IMAGE}
        title="Therapy in Reston, near Reston Town Center"
      />

      {/* What we help with. The intro sits here, not on the photo, so it stays readable. */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="max-w-3xl text-lg leading-relaxed text-body">
            In-person individual therapy for anxiety, stress and trauma with experienced,
            relationship-focused therapists. Self-pay / out-of-network.
          </p>
          {/* Jumps to the fees, which sit directly above the form. */}
          <div className="mt-6 mb-10">
            <Button href="#fees" variant="primary">
              View fees &amp; send an inquiry
            </Button>
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-ink mb-6">
            How we can help
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {FOCUS.map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-ink/[0.06] bg-surface p-6 shadow-sm"
              >
                <h3 className="font-heading text-xl font-bold text-ink mb-2">{f.title}</h3>
                <p className="text-body leading-relaxed mb-3">{f.text}</p>
                <Link
                  href={f.href}
                  className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
                >
                  {f.link} &rarr;
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Fees before the form */}
      <section id="fees" className="scroll-mt-6 pb-10 sm:pb-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-6 sm:p-8">
            <h2 className="font-heading text-2xl font-bold text-ink mb-4">Fees &amp; payment</h2>
            <ul className="space-y-2 text-body leading-relaxed">
              <li>
                <strong className="text-ink">$185–$200</strong> per 55-minute session
              </li>
              <li>
                <strong className="text-ink">$225–$240</strong> for the 60-minute initial intake
                session
              </li>
              <li>Fees vary by therapist.</li>
            </ul>
            <p className="mt-4 text-body leading-relaxed">
              We are self-pay / out-of-network and do not bill insurance. Payment is due at the
              time of service. We provide a monthly statement (superbill) that you may submit to
              your insurer for possible out-of-network reimbursement; reimbursement isn&apos;t
              guaranteed, so please check your out-of-network mental health coverage with your
              insurer.
            </p>
            <p className="mt-4">
              <Link
                href="/fees-and-photos"
                className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
              >
                Full fees, payment and cancellation details &rarr;
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Inquiry form */}
      <section className="pb-16 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
            <div className="lg:col-span-3">
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-ink mb-2">
                Send an inquiry
              </h2>
              <p className="text-body mb-6">
                Tell us a little about what you&apos;re looking for. An inquiry is not a booked
                appointment.
              </p>
              <ContactForm variant="ad" />
            </div>

            <aside className="lg:col-span-2 space-y-4">
              <h2 className="font-heading text-2xl font-bold text-ink">Meet our therapists</h2>
              <p className="text-body leading-relaxed">
                Our office is at 11737 Bowman Green Drive in Reston, near Reston Town Center.
              </p>
              <ul className="space-y-2">
                <li>
                  <Link
                    href="/therapists/robin-feldman"
                    className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
                  >
                    Robin Feldman, LCSW
                  </Link>
                </li>
                <li>
                  <Link
                    href="/therapists/robert-alexander"
                    className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
                  >
                    Robert (Bobby) Alexander, LCSW
                  </Link>
                </li>
                <li>
                  <Link
                    href="/therapists"
                    className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
                  >
                    All our therapists &rarr;
                  </Link>
                </li>
              </ul>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
