// Builds two local copies of the site and runs the browser suites against them.
//   npm run test:browser      (or `npm test` for unit + browser)
// Safe by construction: Postmark variables and VERCEL_ENV are removed from the build and server
// environments, /api/contact is answered inside the browser, and every request to Google other
// than tag-script downloads is answered locally (see harness.mjs). Google's tag scripts are
// downloaded; no email, Analytics hit, Ads ping or conversion is sent.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SITE = fileURLToPath(new URL("../..", import.meta.url));
const VARIANTS = [
  {
    name: "on",
    port: 3311,
    env: {
      NEXT_PUBLIC_ANALYTICS: "on",
      NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-02HELN224E", // synthetic TEST property
      NEXT_PUBLIC_ADS_MEASUREMENT: "on",
      NEXT_PUBLIC_ADS_CONVERSION_ID: "AW-000000000", // placeholder, not an account
      NEXT_PUBLIC_ADS_CONVERSION_LABEL: "PLACEHOLDER_LABEL",
    },
    suite: "./measurement.mjs",
  },
  { name: "off", port: 3312, env: {}, suite: "./off.mjs" },
];

function cleanEnv(extra) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) {
    if (k.startsWith("POSTMARK_") || k === "CONTACT_RECIPIENT_EMAIL" || k === "VERCEL_ENV" || k.startsWith("NEXT_PUBLIC_")) delete env[k];
  }
  return { ...env, ...extra };
}

async function waitFor(url) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server did not start: ${url}`);
}

let failed = 0;
for (const v of VARIANTS) {
  const env = cleanEnv({ ...v.env, NEXT_DIST_DIR: `.next-test-${v.name}` });
  console.log(`\n# build "${v.name}"`);
  const build = spawnSync("npx", ["next", "build"], { cwd: SITE, env, stdio: ["ignore", "ignore", "inherit"] });
  if (build.status !== 0) {
    console.log(`FAIL build "${v.name}"`);
    failed++;
    continue;
  }
  const server = spawn("npx", ["next", "start", "-p", String(v.port)], { cwd: SITE, env, stdio: "ignore", detached: true });
  try {
    const base = `http://localhost:${v.port}`;
    await waitFor(base + "/");
    const { run } = await import(v.suite);
    const r = await run(base);
    console.log(r.lines.join("\n"));
    failed += r.failed;
  } catch (e) {
    console.log(`FAIL suite "${v.name}": ${e.message}`);
    failed++;
  } finally {
    process.kill(-server.pid);
  }
}
console.log(failed ? `\n${failed} FAILED` : "\nALL BROWSER CHECKS PASSED");
process.exit(failed ? 1 : 0);
