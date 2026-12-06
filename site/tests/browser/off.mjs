// Build with no measurement variables (what local and preview builds get): nothing at all.
import * as H from "./harness.mjs";

export async function run(base) {
  const t = H.reporter("off");
  const b = await H.launch();
  const s = await H.session(b);
  for (const p of ["/", "/reston-therapy?gclid=TeSt_gclid_3", "/contact"]) {
    await s.page.goto(base + p);
    await H.wait(s.page, 1500);
  }
  t.ok("no panel or footer link", (await s.page.locator("text=Privacy choices").count()) === 0);
  t.ok("zero Google requests", H.googleRequests(s) === 0, JSON.stringify(s.scripts));
  t.ok("no cookies", (await H.cookieNames(s)).length === 0);
  t.ok("region not even asked", s.region === 0);
  await b.close();
  return t.done();
}
