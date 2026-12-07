// Tests for the iOS App Store redirect decision. Run: `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsx = path.join(repo, "node_modules/tsx/dist/cli.mjs");

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_40.0.0";
const IPAD_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36";
const BOT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const base = { userAgent: IPHONE, maxTouchPoints: 5, search: "", referrer: "", siteHost: "www.airoomredo.com", alreadyRedirected: false, isDocumentLoad: true };
const cases = {
  iphone: base,
  ipadOs: { ...base, userAgent: IPAD_MAC, maxTouchPoints: 5 },
  mac: { ...base, userAgent: IPAD_MAC, maxTouchPoints: 0 },
  android: { ...base, userAgent: ANDROID },
  bot: { ...base, userAgent: BOT },
  stay: { ...base, search: "?utm_source=tiktok&stay=1" },
  utmOnly: { ...base, search: "?utm_source=tiktok" },
  ownReferrer: { ...base, referrer: "https://www.airoomredo.com/guides/x" },
  ownReferrerBare: { ...base, referrer: "https://airoomredo.com/" },
  tiktokReferrer: { ...base, referrer: "https://www.tiktok.com/" },
  badReferrer: { ...base, referrer: "not a url" },
  clientNav: { ...base, isDocumentLoad: false },
  again: { ...base, alreadyRedirected: true },
};
const script = `
  const m = (await import(${JSON.stringify(path.join(repo, "lib/iosRedirect.ts"))})).default;
  const cases = ${JSON.stringify(cases)};
  const r = Object.fromEntries(Object.entries(cases).map(([k, v]) => [k, m.shouldRedirectToAppStore(v)]));
  r.docSame = m.isDocumentLoadOf("https://www.airoomredo.com/?utm_source=x", "https://www.airoomredo.com/?utm_source=x#top");
  r.docStayThenLogo = m.isDocumentLoadOf("https://www.airoomredo.com/?stay=1", "https://www.airoomredo.com/");
  r.docOther = m.isDocumentLoadOf("https://www.airoomredo.com/guides/a", "https://www.airoomredo.com/");
  r.docNone = m.isDocumentLoadOf(undefined, "https://www.airoomredo.com/");
  r.refClean = m.sanitizeReferrer("https://www.tiktok.com/a/b?token=1#x");
  r.refEmpty = m.sanitizeReferrer("");
  r.refBad = m.sanitizeReferrer("nope");
  console.log(JSON.stringify(r));
`;
const run = spawnSync(process.execPath, [tsx, "--input-type=module", "-e", script], { cwd: repo, encoding: "utf8" });
assert.equal(run.status, 0, run.stderr);
const out = JSON.parse(run.stdout.trim().split("\n").pop());

test("iPhone and iPadOS (Mac UA + touch) redirect", () => {
  assert.equal(out.iphone, true);
  assert.equal(out.ipadOs, true);
  assert.equal(out.utmOnly, true);
  assert.equal(out.tiktokReferrer, true);
  assert.equal(out.badReferrer, true);
});

test("desktop Mac, Android and bots do not redirect", () => {
  assert.equal(out.mac, false);
  assert.equal(out.android, false);
  assert.equal(out.bot, false);
});

test("escape hatches: ?stay=1, own-site referrer, already redirected", () => {
  assert.equal(out.stay, false);
  assert.equal(out.ownReferrer, false);
  assert.equal(out.ownReferrerBare, false);
  assert.equal(out.again, false);
});

test("client-side navigation to home does not redirect", () => {
  assert.equal(out.clientNav, false);
  assert.equal(out.docSame, true);
  assert.equal(out.docOther, false);
  assert.equal(out.docStayThenLogo, false);
  assert.equal(out.docNone, true);
});

test("referrer is reduced to origin + path", () => {
  assert.equal(out.refClean, "https://www.tiktok.com/a/b");
  assert.equal(out.refEmpty, null);
  assert.equal(out.refBad, null);
});
