// Measurement on (test build: TEST GA property, placeholder Ads id). No privacy panel.
import * as H from "./harness.mjs";

const LAND =
  "/reston-therapy?gclid=TeSt_gclid_1&utm_source=google&utm_medium=cpc&utm_term=anxiety&campaignid=987654321777&adgroupid=123456789888";
const seedConsent = (rec) => ({
  fn: (r) => {
    if (sessionStorage.getItem("seeded")) return;
    localStorage.setItem("p2p-consent", JSON.stringify(r));
    sessionStorage.setItem("seeded", "1");
  },
  arg: rec,
});
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();

export async function run(base) {
  const t = H.reporter("measurement");
  const b = await H.launch();
  let s;

  // US ad visitor, fresh: measured by default, no panel, one of each event.
  s = await H.session(b);
  await s.page.goto(base + LAND);
  await H.wait(s.page, 5000);
  t.ok("no privacy panel and no footer link", (await s.page.locator("#privacy-choices-heading").count()) === 0 && (await s.page.locator("footer >> text=Privacy choices").count()) === 0);
  t.ok("GA and Ads load by default (US, ad click)", s.scripts.includes("G-02HELN224E") && s.scripts.includes("AW-000000000"), s.scripts.join(","));
  t.ok("no consent record written for the default", (await s.page.evaluate(() => localStorage.getItem("p2p-consent"))) === null);
  t.ok("address scrubbed before tags load", (await s.page.evaluate(() => location.search)) === "?utm_source=google&utm_medium=cpc&gclid=TeSt_gclid_1");
  const trap = await s.page.evaluate(() => {
    const el = document.querySelector('input[name="confirm_blank"]');
    const msg = document.querySelector("#ad-message");
    return {
      hidden: el?.closest('[aria-hidden="true"]') !== null,
      tabindex: el?.getAttribute("tabindex"),
      afterMessage: !!(msg && el && msg.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  });
  t.ok("trap field hidden, untabbable, placed after the message box", trap.hidden && trap.tabindex === "-1" && trap.afterMessage, JSON.stringify(trap));
  await s.page.click('a[href="/our-approach"] >> nth=0');
  await H.wait(s.page, 2500);
  await s.page.goBack();
  await H.wait(s.page, 2500);
  await H.fillAdForm(s.page);
  await s.page.dblclick("form button[type=submit]");
  await H.wait(s.page, 8000);
  await s.page.goto("about:blank");
  await H.wait(s.page, 2500);
  t.ok("one page_view per page (3)", H.pageViews(s).length === 3, H.pageViews(s).map((h) => h.dl.replace(base, "")).join(" , "));
  t.ok("one Ads landing ping per full page load (1)", H.landingPings(s).length === 1, String(H.landingPings(s).length));
  t.ok("double click: one request, one generate_lead, one conversion", s.api === 1 && H.leads(s).length === 1 && H.conversions(s).length === 1, `api=${s.api} lead=${H.leads(s).length} conv=${H.conversions(s).length}`);
  t.ok("no typed values, search words or source ids in any request", H.leaked(s).length === 0, H.leaked(s).join(","));
  t.ok("conversion has no user data; personalization off (npa=1)", H.conversions(s).every((c) => !c.p.em && c.p.npa === "1"));
  await s.ctx.close();

  // Flagged reply (trap filled with unrelated text): thank-you, but nothing counted.
  s = await H.session(b, { contactReply: H.FLAGGED });
  await s.page.goto(base + LAND);
  await H.wait(s.page, 4000);
  await H.fillAdForm(s.page);
  await s.page.click("form button[type=submit]");
  await H.wait(s.page, 6000);
  const thanks = await s.page.locator("text=Thank you. Your inquiry was sent.").count();
  await s.page.goto("about:blank");
  await H.wait(s.page, 2500);
  t.ok("flagged reply: thank-you shown, no generate_lead, no conversion", thanks === 1 && H.leads(s).length === 0 && H.conversions(s).length === 0, `thanks=${thanks} lead=${H.leads(s).length} conv=${H.conversions(s).length}`);
  await s.ctx.close();

  // Saved refusals win, and never lapse.
  s = await H.session(b, { initScript: seedConsent({ analytics: "denied", ads: "denied", date: daysAgo(400) }) });
  await s.page.goto(base + LAND);
  await H.wait(s.page, 3500);
  t.ok("saved refusal (13 months old) -> zero Google requests; region not asked", H.googleRequests(s) === 0 && s.region === 0);
  await s.ctx.close();
  s = await H.session(b, { initScript: seedConsent({ analytics: "denied", date: daysAgo(1) }) });
  await s.page.goto(base + LAND);
  await H.wait(s.page, 4000);
  t.ok("saved Analytics refusal only -> Ads by default, no GA", s.ga.length === 0 && s.scripts.includes("AW-000000000") && !s.scripts.includes("G-02HELN224E"), s.scripts.join(","));
  await s.ctx.close();

  // Refusal saved in another tab stops measurement in this one.
  s = await H.session(b);
  await s.page.goto(base + "/?gclid=TeSt_gclid_2");
  await H.wait(s.page, 4000);
  const tab2 = await s.ctx.newPage();
  await tab2.goto(base + "/faqs");
  await H.wait(tab2, 2000);
  const reloaded = s.page.waitForEvent("load", { timeout: 8000 }).then(() => true, () => false);
  // As the site's writeConsent() does: save, then tell this tab (other tabs get a storage event).
  await tab2.evaluate(() => {
    localStorage.setItem("p2p-consent", JSON.stringify({ analytics: "denied", ads: "denied", date: new Date().toISOString() }));
    window.dispatchEvent(new Event("p2p:consent-changed"));
  });
  t.ok("other tab's refusal reloads this tab", await reloaded);
  await H.wait(s.page, 3000);
  const n = H.googleRequests(s);
  await s.page.click('a[href="/our-approach"] >> nth=0');
  await H.wait(s.page, 3000);
  t.ok("then nothing more is sent; Google cookies gone", H.googleRequests(s) === n && !(await H.cookieNames(s)).some((c) => /^_ga|^_gcl/.test(c)), `requests ${n}->${H.googleRequests(s)}; cookies ${(await H.cookieNames(s)).join(",")}`);
  await s.ctx.close();

  // Consent-required or unknown regions: off.
  for (const country of ["FR", "GB", null]) {
    s = await H.session(b, { country });
    await s.page.goto(base + LAND);
    await H.wait(s.page, 3500);
    t.ok(`${country ?? "no country header"} -> zero Google requests, no cookies`, H.googleRequests(s) === 0 && (await H.cookieNames(s)).length === 0);
    await s.ctx.close();
  }

  // US without an ad click: GA only.
  s = await H.session(b);
  await s.page.goto(base + "/");
  await H.wait(s.page, 4000);
  t.ok("US, no ad click -> GA only, nothing to Google Ads", s.scripts.includes("G-02HELN224E") && !s.scripts.includes("AW-000000000") && s.ads.length === 0);
  await s.ctx.close();

  // Storage blocked (US): the default still applies.
  s = await H.session(b, {
    initScript: { fn: () => Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("blocked", "SecurityError"); } }) },
  });
  await s.page.goto(base + "/");
  await H.wait(s.page, 4000);
  t.ok("storage blocked, US -> measured by default", H.pageViews(s).length === 1);
  await s.ctx.close();

  // Reserved routes are never measured.
  s = await H.session(b);
  await s.page.goto(base + "/intake");
  await H.wait(s.page, 3000);
  t.ok("/intake -> zero Google requests", H.googleRequests(s) === 0);
  await s.ctx.close();

  await b.close();
  return t.done();
}
