# Website tests

One command, from `site/`:

```
npm test
```

It runs the unit tests (`npm run test:unit`, about 2 seconds), then the browser tests
(`npm run test:browser`, about 3 minutes: two local builds plus the checks).

First time on a computer: `npm install`, then `npx playwright install chromium`.

## What reaches the network

- **Downloaded from Google:** the browser tests download Google's tag scripts
  (`www.googletagmanager.com/gtag/js`), so the real tag code runs. Those are the only requests
  that leave this computer.
- **Never sent:** no email, no Analytics hit, no Ads ping and no conversion. Collection requests
  and the contact form are intercepted, as below.

- **Unit tests** (`tests/unit`, vitest): the contact route runs with Postmark replaced by a stub,
  so no email can be sent.
- **Browser tests** (`tests/browser`, Playwright):
  - `run.mjs` builds two copies of the site into `.next-test-on` and `.next-test-off`, so your
    `.next` folder is left alone. It removes every `POSTMARK_*`, `CONTACT_RECIPIENT_EMAIL`,
    `VERCEL_ENV` and `NEXT_PUBLIC_*` variable from their environment first.
  - In the browser (`harness.mjs`), `/api/contact` is answered by the test itself.
  - Every other request to a host other than localhost is answered locally with an empty reply,
    so no Analytics hit, Ads ping or conversion reaches Google. Tag-script downloads are the one
    exception, as above.
  - The "on" build uses the synthetic TEST Analytics property `G-02HELN224E` and a placeholder
    Ads id `AW-000000000`, never the production ids.

## What is covered

- **Unit:** URL scrubbing; reserved routes; consent storage, including that a refusal never
  lapses; inquiry validation and the spam-trap rules below; contact route outcomes and log lines;
  production ids applied only to Vercel production builds.
- **Browser, measurement on (US unless noted):**
  - no privacy panel, and measured by default;
  - no consent record written;
  - address scrubbed;
  - one page view per page, and one Ads landing ping;
  - a double click sends one request and gives one lead and one conversion;
  - a flagged reply counts nothing;
  - no typed values in any request;
  - saved refusals win (also when 13 months old, and saved in another tab);
  - France, the UK and an unknown country are off;
  - no ad click means GA only;
  - blocked storage is still measured by default;
  - `/intake` is never measured.
- **Browser, measurement off** (what local and preview builds get): no panel, zero Google
  requests, no cookies.

Not covered: the footer privacy panel, which is switched off (`PRIVACY_PANEL` in
`src/lib/analytics/config.ts`). If it is switched back on, add browser checks for it.

## Spam-trap rules (src/lib/inquiry.ts)

A hidden field (`confirm_blank`) should stay empty. If it isn't:

| Hidden field | Inquiry | Result |
|---|---|---|
| empty | valid | sent, counted |
| repeats the submitted name, email or phone (seen with browser autofill) | valid | sent, counted; the email notes it |
| anything else | valid | sent with "[Possible spam]", **not** counted |
| filled | incomplete | quiet "success", no email |

The second row is a compatibility rule, not proof of a person. A bot that copies its own submitted
details into the hidden field is counted too; a unit test pins that trade-off.
