import type { Metadata } from "next";
import Link from "next/link";
import HeroSection from "@/components/ui/HeroSection";

export const metadata: Metadata = {
  title: "Your Privacy",
  description:
    "How Path to Peace Psychotherapy treats confidentiality, information sent through our inquiry form, and website measurement.",
};

const h2 = "font-heading text-2xl font-bold text-ink mb-4";
const p = "text-body leading-relaxed";
const a = "text-teal-700 underline hover:text-teal-600";

export default function PrivacyPage() {
  return (
    <>
      <HeroSection title="Your Privacy" backgroundImage="/images/hero/hero-nature.jpg" />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-10">
          <p className={p}>
            Respect for your privacy is an important part of the care we provide. Whether you are
            exploring therapy, sending an inquiry, or working with a therapist, we treat the
            information you share with care.
          </p>

          <div className="space-y-4">
            <h2 className={h2}>Confidentiality in therapy</h2>
            {/* Practice-approved wording, the same as the FAQ (src/data/faqs.ts). */}
            <p className={p}>
              Confidentiality is protected except when required by law: serious harm risk,
              suspected abuse, or court orders.
            </p>
            <p className={p}>
              This website summary does not replace the confidentiality information provided as
              part of your care. Please ask your therapist if you have questions about
              confidentiality or its limits.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className={h2}>Contacting us through the website</h2>
            <p className={p}>
              We use the information you submit through our inquiry form to respond to you. We do
              not send your name, email address, phone number, or anything you type into the form
              to Google Analytics or Google Ads. Our website and email service providers process
              your inquiry to deliver it to the practice. Please avoid including sensitive clinical
              details in the form.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className={h2}>Website visits and cookies</h2>
            <p className={p}>
              We use Google Analytics to understand how people find and use our website. If your
              browser allows cookies, it may store cookies for this purpose. Analytics collects
              information about pages visited and your browser or device. If you arrive from one of
              our Google ads, we also use Google Ads measurement to understand which ads lead to
              inquiries; this can include ad-click information and cookies. Inquiry-form contents
              are excluded from this measurement. For visitors in the European Economic Area, the
              United Kingdom and Switzerland, this measurement is turned off.
            </p>
            <p className={p}>
              Learn{" "}
              <a href="https://policies.google.com/technologies/partner-sites" className={a}>
                how Google uses information from sites that use its services
              </a>
              . You can control cookies through your browser settings; blocking cookies does not
              necessarily stop all measurement.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className={h2}>Questions</h2>
            <p className={p}>
              For questions about privacy, please{" "}
              <Link href="/contact" className={a}>
                contact us
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
