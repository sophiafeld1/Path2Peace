// Shared browser-test harness. Safety rules, enforced for every request the page makes:
//  - this site (localhost) is served normally, except /api/contact, which is answered here
//    (no email can be sent) and /api/region, which gets a simulated Vercel country header;
//  - Google tag SCRIPTS may download from www.googletagmanager.com;
//  - every other request to any other host (all Google collection, conversions, cookies
//    endpoints) is recorded and answered here with 204, so nothing reaches Google.
import { chromium } from "playwright";

export const ACCEPTED = { success: true, accepted: true, ref: "P2P-TEST00", id: "stub" };
export const FLAGGED = { success: true, ref: "P2P-TEST01", id: "stub" };
// Values typed into forms by the tests; none may appear in any outgoing request.
export const PRIVATE = ["zelda", "synthetic", "anxiety", "987654321777", "123456789888", "p2p-", "555-0142"];

export async function launch() {
  return chromium.launch();
}

export async function session(browser, { country = "US", contactReply = ACCEPTED, initScript } = {}) {
  const ctx = await browser.newContext();
  if (initScript) await ctx.addInitScript(initScript.fn, initScript.arg);
  const page = await ctx.newPage();
  const s = { ctx, page, scripts: [], ga: [], ads: [], api: 0, region: 0 };
  await ctx.route(/.*/, async (route) => {
    const r = route.request();
    const u = new URL(r.url());
    if (u.hostname === "localhost") {
      if (u.pathname === "/api/contact") {
        s.api++;
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(contactReply) });
      }
      if (u.pathname === "/api/region") {
        s.region++;
        const headers = { ...r.headers() };
        if (country) headers["x-vercel-ip-country"] = country;
        return route.continue({ headers });
      }
      return route.continue();
    }
    if (u.hostname === "www.googletagmanager.com" && r.resourceType() === "script") {
      s.scripts.push(u.searchParams.get("id"));
      return route.continue();
    }
    const p = Object.fromEntries(u.searchParams);
    if (u.pathname.endsWith("/g/collect")) {
      const lines = (r.postData() || "").split("\n").filter(Boolean);
      for (const l of lines.length ? lines : [""]) s.ga.push({ ...p, ...Object.fromEntries(new URLSearchParams(l)) });
    } else {
      s.ads.push({ host: u.hostname, path: u.pathname, p, body: r.postData() || "" });
    }
    return route.fulfill({ status: 204, body: "" });
  });
  return s;
}

export const wait = (page, ms) => page.waitForTimeout(ms);
export const googleRequests = (s) => s.scripts.length + s.ga.length + s.ads.length;
export const pageViews = (s) => s.ga.filter((h) => h.en === "page_view");
export const leads = (s) => s.ga.filter((h) => h.en === "generate_lead");
export const landingPings = (s) => s.ads.filter((a) => a.path === "/ccm/collect");
export const conversions = (s) => s.ads.filter((a) => /\/pagead\/conversion\//.test(a.path));
export const cookieNames = async (s) => (await s.ctx.cookies()).map((c) => c.name);
export const leaked = (s) => {
  const all = JSON.stringify([s.ga, s.ads]).toLowerCase();
  return PRIVATE.filter((x) => all.includes(x));
};

export async function fillAdForm(page) {
  await page.fill("#ad-name", "Zelda Testperson");
  await page.fill("#ad-email", "zelda.synthetic@example.com");
  await page.fill("#ad-message", "Synthetic anxiety test - not a client.");
  await page.check("#ad-ack");
}

export function reporter(suite) {
  const lines = [];
  let failed = 0;
  return {
    ok(name, cond, extra = "") {
      lines.push(`${cond ? "PASS" : "FAIL"} ${suite}: ${name}${extra ? ` — ${extra}` : ""}`);
      if (!cond) failed++;
    },
    done() {
      return { lines, failed };
    },
  };
}
