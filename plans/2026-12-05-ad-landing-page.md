# Ad landing page and inquiry form: implementation plan

December 5, 2026. Status: **Phase 1 built on branch `feature/reston-landing`, tested locally, not published.** GA4 built and shipped dark on `main`. Owner: website agent (Claude Code, this repo).
Source of requirements: `/Users/damon/mops/path-to-peace-psychotherapy/plans/2026-12-05-website-form-handoff.md`
(MOPS ads agent), plus `2026-12-05-search-launch.md` and `2026-12-05-search-ad-copy.md` in the same folder.

Baseline: `main` at `0b05614` (contact-page visibility fix, live and verified). Do **not** use the
old `codex/p2p-ad-inquiry` worktree at `/Users/damon/projects/Path2Peace-ad-preview` (built on `f4bb6ba`).

## Delivery shape

Two phases, each on its own branch, each pushed for a Vercel preview before anything merges to `main`.

- **Phase 1 (launchable):** landing page, inquiry form, source identifiers in the email, success and
  failure handling, spam honeypot, tests, an authorized live delivery test.
- **Phase 2 (dark until privacy approval):** Google Ads conversion code behind consent with actual tag
  blocking, switched off by default, plus the privacy-review evidence packet. Nothing loads from
  Google while it is off.

The campaign can launch on Phase 1 alone with click-based bidding (Maximize Clicks, per the
search-launch plan). Phase 2 only matters once the practice approves measurement.

## Phase 1

### 1. Landing page route

- Proposed URL: `/reston-therapy`. It matches the planned display path `reston/therapy`. **Needs decision.**
- Not in the header nav. Proposed: `noindex` and left out of the sitemap, so it doesn't compete in organic
  search with `/services-offered` and so its payment-first framing stays aimed at ad visitors. Ads
  doesn't depend on indexing. **Needs decision.**
- Uses the existing site design (Header, compact `HeroSection`, palette in `colors.txt`).
- Sections, all written from content already on the site (services, modalities, fees pages):
  1. Compact hero: "Therapy in Reston, near Reston Town Center". In person, self-pay/out-of-network.
  2. Short blocks: Anxiety & stress · Trauma · EMDR · Internal Family Systems (IFS), each linking to
     its existing detailed page.
  3. "Fees & payment" box, **before the form**: session and intake fees, self-pay/out-of-network,
     payment due at time of service, monthly superbill for possible reimbursement (no promise of
     reimbursement), link to `/fees-and-photos`.
  4. Inquiry form (below), with one primary action: "Send inquiry". No prominent call prompt, per
     the form-only campaign plan. The phone number stays in the site footer as usual.
  5. "Meet our therapists" link. Line stating that an inquiry is not a booked appointment.
- No claims of immediate availability or guaranteed outcomes. No clinical questionnaire.

### 2. Inquiry form (shared code, `/contact` unchanged)

- Refactor `ContactForm.tsx` to take a `variant` prop: `contact` (current behavior, byte-for-byte the
  same fields and rules) or `ad`.
- `ad` variant:
  - Name, email, **phone optional (proposed; needs decision)**, message.
  - Message hint asks visitors to keep it brief and not include detailed health history.
  - **Required payment acknowledgment checkbox.** Draft wording, needs practice approval:
    > I understand Path to Peace Psychotherapy is self-pay / out-of-network and does not bill
    > insurance. Payment is due at the time of service; a monthly superbill is provided that I may
    > submit to my insurer. Questions about fees are welcome.
  - Hidden fields: allowlisted source identifiers (see 3), the form variant and a client-generated
    submission id.
- Both variants:
  - **Honeypot field** (hidden from people, filled by bots). The server rejects filled honeypots
    without sending email.
  - Double-submit guard: a synchronous lock (not just the disabled button) so a fast double click
    sends one request. The submission id goes in the email, so any duplicate that slips through is
    recognizable. Limit: there is no server-side dedupe store (serverless, no database). Stated, not hidden.
  - Visible error messages tied to their fields, keyboard accessible, progress state while sending.

### 3. Campaign/source identifiers

- Ads Final URL suffix (entered in Google Ads by the MOPS agent):
  `campaignid={campaignid}&adgroupid={adgroupid}` (standard ValueTrack parameters).
- Client reads only those two keys from the landing URL. Anything else, including `gclid` and utm
  values, is ignored and never put in the form or the email. The incoming URL is **not rewritten or
  stripped**: `gclid` stays in the address bar so an approved Google tag (Phase 2) can read it.
- **Visitors who browse first:** the two ids are saved in `sessionStorage` (this browser tab only,
  gone when the tab closes; not a cookie, never sent to the server except with a submitted form). Both
  forms (`/reston-therapy` and `/contact`) read them, so an ad visitor who reads therapist profiles and
  then uses `/contact` keeps the campaign in the email. A new tab, or a later return, shows
  `Source: unknown`; that gap is accepted. This storage goes in the privacy packet. (Reviewer point 1;
  Damon can choose "accept the gap" instead, which drops the storage.)
- Server re-validates: digits only, 1–20 characters. Invalid or missing values become "unknown".
- Hidden inputs are user-editable, so they are an attribution hint, never trusted data.
- Notification email gets:
  - Subject: `New inquiry (Ad landing page) from <name> · ref P2P-XXXXXX`
  - Body lines: `Form: Ad landing page`, `Source: Google Ads campaign <id>, ad group <id>` or
    `Source: unknown`, `Payment terms acknowledged: yes`, `Inquiry ref: P2P-XXXXXX` (random,
    server-generated), `Submission id: <uuid>`.
- `/contact` emails get `Form: Contact page` and their own inquiry ref. The rest is unchanged.

### 4. Success and failure

- Success UI appears **only** after the server returns `{ success: true }`, which today means Postmark
  accepted the send. It stays inline on the page (no `/thank-you` URL, so a reload can't repeat a
  success or, later, a conversion). The ad variant's success copy explains that this is an inquiry,
  not a booked appointment, and gives the expected response time.
- One exported hook point, `onInquiryAccepted()`, called exactly once per accepted submission from
  **either** form. It does nothing in Phase 1; Phase 2 attaches the consent-gated conversion there, so a
  consented ad visitor who ends up on `/contact` still counts.
- Failure: the error is shown and the form keeps what was typed. No success state, no hook call.

### 5. Testing

- Unit-style checks of the API route (local, `POSTMARK_API_TEST` token, which Postmark accepts
  without delivering): missing fields, bad email, missing acknowledgment on `ad`, honeypot,
  bad/overlong source ids → "unknown", oversize message, valid → success with ref.
- Playwright on localhost: desktop and phone layout screenshots, keyboard-only fill and submit,
  error display, a forced server failure shows the error and no success, a double click sends one
  request, `/contact` still works unchanged.
- **Live delivery test (needs authorization):** after a preview deploy, send one clearly labeled
  synthetic inquiry (`TEST – website agent – not a client`) from the preview or production, to the
  real practice inbox. A named person confirms it arrived. Postmark acceptance alone is not proof.
  Needs: who receives it, and whether Vercel preview deployments have the Postmark env vars.

### 6. Hand-back to the MOPS agent

Diff, preview URL, proposed final URL and suffix, test results, open decisions.

## Phase 2: Google Ads conversion, built dark

- Conversion action 7931435453 ("Submit lead form"). Verify its conversion ID and label in the Ads UI
  before use; don't copy the mixed GTM/gtag snippet from the API dump. Direct `gtag.js` install (no GTM
  container exists on the site today).
- Off unless `NEXT_PUBLIC_ADS_MEASUREMENT=on` **and** the visitor has opted in. While off, no Google
  script is rendered at all. Basic consent mode with actual tag blocking: no script before an opt-in or
  after a refusal. Ad personalization stays denied. No analytics, remarketing or enhanced conversions.
  Submitting the form is not consent; a later opt-in doesn't replay earlier inquiries.
- Consent UI: a small banner shown only to visitors in an ad session (arrived on `/reston-therapy` in this
  tab). It can appear on any page during that session. Organic visitors never see it and never load the
  tag. Wording drafted for practice review. Attribution realistically needs the choice on the landing
  page, while `gclid` is in the URL; a later opt-in loads the tag but may not attribute. Stated, not hidden.
- Conversion fires from `onInquiryAccepted()` only, sending just the required conversion configuration
  (the verified `send_to` conversion ID/label, per Google's event snippet). No form data, no value, no
  custom or identifying parameters. (Reviewer point 2.)
- **Changing or withdrawing the choice** (reviewer point 3):
  - A "Privacy choices" link in the site footer on every page opens the same choice panel, reachable by
    keyboard and screen readers. It's available whenever the feature is switched on.
  - The choice is stored in `localStorage` (`p2p-ad-consent`: granted or denied, plus the date). It
    persists across visits on that browser until changed; asked again after 12 months.
  - On withdrawal: `gtag('consent','update', …denied)` immediately, delete this site's Google Ads
    first-party cookies (`_gcl_*`), save "denied", then a **full page reload**, so the already-loaded
    script is gone. Client-side page changes don't unload scripts, so the reload is what guarantees it.
    As a second guard, the conversion call re-checks the stored choice right before firing.
  - Withdrawal stops future measurement only; it does not delete data already sent to Google (said in
    the notice wording).
  - Evidence table rows: first visit, refusal, opt-in, success, withdrawal, and navigation after
    withdrawal.
- Review packet: landing and confirmation URLs, trigger, tag inventory, draft notice wording, and a
  request table (destinations, parameters, cookies) for first visit / refusal / opt-in / success /
  withdrawal. The request table requires briefly enabling the tag **locally with synthetic data**,
  which sends test requests to Google. **Needs explicit OK before running.**
- Ads-side settings (One per click, no default value, campaign-level website-form goal, removing the
  account call asset) stay with the MOPS agent.

## Google Analytics 4 (added 2026-12-05, supersedes "no analytics")

Brief: `/Users/damon/mops/path-to-peace-psychotherapy/plans/2026-12-05-google-analytics-handoff.md`.
Findings and test evidence: `/Users/damon/mops/path-to-peace-psychotherapy/analysis/website-evidence/findings.md`.

- Built on branch `feature/ga4-analytics` (from `0b3d906`), **uncommitted, not pushed**. Off unless
  `NEXT_PUBLIC_ANALYTICS=on` and `NEXT_PUBLIC_GA_MEASUREMENT_ID` are set; while off the site is
  unchanged and nothing loads from Google.
- Site-wide opt-in panel (organic and ad visitors), basic consent mode with actual tag blocking,
  footer "Privacy choices" link, withdrawal deletes `_ga*` cookies and reloads.
- `page_view` sent by the site once per path; GA's enhanced measurement must be OFF on the stream.
- `generate_lead` only when the API returns `accepted: true` (Postmark ErrorCode 0).
- Built pieces this plan now reuses:
  - `onInquiryAccepted(form)` exists in `site/src/lib/inquiryEvents.ts`. Phase 1's `ad` variant
    calls it with `"ad"`; Phase 2 attaches the Ads conversion there.
  - `site/src/lib/analytics/gtag.ts` is the only Google tag loader. Phase 2 adds its `AW-` config
    there; it must not load gtag.js again.
  - Consent store `p2p-consent` (localStorage) and the one panel. Phase 2 adds an `ads` choice to
    them instead of the separate `p2p-ad-consent` key and ad-session-only banner described below.
- **Changes to Phase 1:** the honeypot reply must never include `accepted: true` (it may still
  return `success: true` to fool bots). Fees: use main's new figures, $185–200 per 55-minute session
  and $225–240 per 60-minute intake (supersedes the $185–190 / $225–230 decision below).
- **Changes to Phase 2:** the ad-session-only banner no longer fits once Analytics asks every
  visitor. One panel, two separate choices (analytics; advertising measurement), the Ads choice
  shown or meaningful only in an ad session. Withdrawal of either deletes that tag's cookies
  (`_ga*` / `_gcl_*`) and reloads.
- Not done: account discovery (mops-execution, the director, owns it), receipt in GA DebugView (needs
  a test property ID), privacy review (Robin proposed as reviewer, not confirmed).
- **Phase 2 tag IDs (mops-execution, 17:25):** do NOT install `GTM-5GHWB4JF`; it is a Tag Manager
  container. The candidate Ads destination is `AW-18613921836`, label `Sb2tCL2zgMYdEKzQ56tF`.
  Verify it in the Ads UI before use. Add it as a second `config` in `lib/analytics/gtag.ts`.

## Open decisions (Damon / practice)

1. URL `/reston-therapy`, noindex, not in nav or sitemap?
2. Phone optional on the ad form?
3. Fees to publish: the Fees page says $185–190 per session and $225–230 intake; the **FAQ says
   $175–190**. Which is current? (Fix the FAQ either way.)
4. Payment acknowledgment wording (draft above).
5. Live test: who receives and confirms the synthetic inquiry, and is sending one authorized?
6. Phase 2 now (built dark) or after Phase 1 launches? Authorization for local test requests to Google.
7. Who reviews privacy for the practice? (Needed before Phase 2 is switched on, not before building it.)

## Decisions recorded (Damon, 2026-12-05)

- URL `/reston-therapy`, noindex, not in nav or sitemap.
- ~~Fees: $185–190 / $225–230.~~ **Superseded:** use $185–200 per 55-minute session and $225–240 per
  60-minute intake, varying by therapist (main `0b3d906`, live since 2026-12-05 18:03). The FAQ is fixed.
- Phone optional on the ad form; `/contact` unchanged (phone required).
- Phase 2: build now, switched off until privacy approval.
- Still open: acknowledgment wording (4), live-test recipient and authorization (5), OK to send local
  synthetic test requests to Google for the request table (6), practice privacy reviewer (7).

## Review incorporated (MOPS ads agent, 2026-12-05)

Points 1–3 and the `gclid` clarification are folded in above. Agreed: inline confirmation (no
thank-you page). Phase 1 supports inquiries and manual source counts; Google Ads reports form
conversions only after Phase 2 is switched on and verified.

## Further decisions (Damon, 2026-12-05)

- Payment acknowledgment wording above: approved "for now".
- Live email test: Damon coordinates the receipt check once a test is sent.
- OK to send synthetic test requests to Google from this computer for the Phase 2 request table.
- "Privacy reviewer": Damon didn't know the term. Explained in chat; still open.

## Progress log

- 2026-12-06 00:4x: no automatic privacy popup; measurement on by default (Damon: "Run existing
  tracking by default"), except EEA/UK/Switzerland/unknown country, where it stays off unless turned
  on (Vercel `x-vercel-ip-country` via the site's own `/api/region`). A saved refusal always wins
  and never lapses. If the browser blocks storage, the default still applies and a refusal holds
  only until the visitor reloads or leaves the site. Footer "Privacy choices" panel kept, minimal.
  **Legal-review trigger, not a popup rule:** Virginia CDPA applicability (Va. Code § 59.1-576)
  covers businesses controlling/processing personal data of 100,000+ Virginia consumers per calendar
  year, or 25,000+ with over 50% of revenue from selling personal data, subject to exemptions.
  The practice's applicability has not been established and nothing monitors it; a consent-limited
  GA user count does not prove the threshold is unmet.

- 2026-12-05 23:15: Phase 2 built on `feature/consent-ads-measurement` (committed, not pushed), under
  the director's 22:51 measurement-scope approval. Two separate opt-ins (Site analytics / Ad
  measurement) with "Allow both / No thanks / Save my choices"; Ads only for visitors who arrived with
  gclid/gbraid/wbraid; standard conversion with no value/ids/user data; reserved patient/intake
  routes never measured; address bar scrubbed (values and fragment) before any Google tag loads.
  Switches off. Production vars and test evidence:
  `~/projects/agent_comms/2026-12-05_231535-website-consent-ads-measurement-ready.md`.

- 2026-12-05 18:45: **Phase 1 built** on `feature/reston-landing` (from `main` 503cfa7).
  - `/reston-therapy`: noindex, outside the nav and sitemap; fees box before the form; ad form variant
    (optional phone, required payment acknowledgment, "Send inquiry"). No response-time promise, per
    mops-execution's 18:09 note. No family/couples marketing. No call button in the page body.
  - Both forms: honeypot (`website` field; the server replies `{success:true}` with no `accepted` and
    no email), synchronous double-submit lock, a submission UUID per form instance, and `campaignid`
    and `adgroupid` from `lib/adSource.ts` (sessionStorage, digits 1–20).
  - Email: `Form`, `Source`, `Payment terms acknowledged` (ad form only), `Inquiry ref`
    (server-generated) and `Submission id` lines. The `/contact` subject is unchanged.
  - The server returns per-field errors, shown under the field with `aria-invalid`.
  - GA: when the tag loads, the source ids are saved and then removed from the address bar, along
    with anything else off the allowlist.
  - Two-tab withdrawal fixed (mops-execution review).
  - Tests: 24 unit tests and 28 browser checks plus the GA suite, all passing. Screenshots are in
    `mops/.../analysis/website-evidence/reston-therapy-review/`.
  - Not done: live delivery test to the real inbox (Damon coordinates); a Vercel preview, if the
    push is allowed.
- 2026-12-05: GA4 built on `feature/ga4-analytics` (uncommitted), off by default, tested locally
  with a placeholder ID and intercepted requests. See the GA4 section above.
- 2026-12-05: plan written. Nothing built.
- 2026-12-05: separate from this plan, fixed in the `main` working tree (not committed): mobile menu
  opened one screen-height down (header had no positioning context) and stayed open across page
  changes; phones had no Contact Us button; logo now sized to the screen (tall desktop 256px unchanged,
  short laptop and phone smaller). Verified with Playwright at 1920×1080, 1440×800, 1366×650, 1024×700
  and 412×800.
