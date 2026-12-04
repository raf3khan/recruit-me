#!/usr/bin/env node
/**
 * Phone-viewport smoke run, Arabic and English. Used by the tester agent and by hand.
 *
 *   npm run dev                      # in another terminal (or point BASE_URL at the test site)
 *   npm run smoke                    # BASE_URL=http://localhost:3000 by default
 *
 * Signs in with a fresh test number (the code is read from the page, which only works in
 * development or on a TEST_MODE site), visits the main pages in both languages and checks:
 * page direction (rtl/ltr), no sideways scrolling at phone width, one typeface (IBM Plex Sans
 * Arabic), no text arrow glyphs that break in RTL, no console errors or failed requests.
 * Next.js keeps earlier routes mounted but hidden, so every click targets :visible elements.
 * Screenshots go to test-results/smoke/. Exits 1 if any check fails.
 */
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = "test-results/smoke";
const LANGS = (process.env.SMOKE_LANGS ?? "ar,en").split(",");
const PUBLIC = ["", "/board", "/board?country=SA&grad=1", "/signup", "/terms", "/privacy", "/refunds"];
const APP = ["/home", "/jobs", "/applications", "/profile", "/plans", "/account"];
// Text arrows that point backwards for the language (‹ › always: they bidi-mirror).
// Direction in the UI must come from SVG icons (.ico-dir); prose breadcrumbs may use ← in Arabic, → in English.
const BAD_GLYPHS = { ar: /[‹›→⟶➔➜]/, en: /[‹›←⟵]/ };

mkdirSync(OUT, { recursive: true });
// PW_CHROMIUM: path to a preinstalled browser, if `npx playwright install chromium` was not run.
const executablePath = process.env.PW_CHROMIUM;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const results = [];

for (const lang of LANGS) {
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: lang === "ar" ? "ar-SA" : "en-US" });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text().slice(0, 200)}`));
  page.on("pageerror", (e) => problems.push(`page error: ${e.message.slice(0, 200)}`));
  page.on("response", (r) => r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`));

  await fillBoard(page, lang);
  for (const path of PUBLIC) await check(page, lang, path, problems);
  const detail = await firstBoardJob(page, lang);
  if (detail) await check(page, lang, detail, problems);
  await signIn(page, lang, problems);
  await onboard(page, lang);
  for (const path of APP) await check(page, lang, path, problems);
  await context.close();
}
await browser.close();

writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.problems.length);
for (const r of results) console.log(`${r.problems.length ? "FAIL" : "ok  "} ${r.url}${r.landed !== r.url ? ` -> ${r.landed}` : ""}`);
for (const r of failed) for (const p of r.problems) console.log(`  ${r.url}: ${p}`);
console.log(`\n${results.length - failed.length}/${results.length} pages clean. Screenshots: ${OUT}/`);
process.exit(failed.length ? 1 : 0);

async function check(page, lang, path, problems) {
  const url = `${BASE}/${lang}${path}`;
  problems.length = 0;
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 });
  } catch (e) {
    results.push({ url, landed: url, problems: [`did not load: ${e.message.split("\n")[0]}`] });
    return;
  }
  const found = [...problems];
  const facts = await page.evaluate(() => {
    const html = document.documentElement;
    const fonts = new Set();
    for (const el of document.querySelectorAll("body, body *")) {
      if (!el.childNodes.length || !(el.textContent ?? "").trim()) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (el.closest("code, pre, kbd")) continue;
      fonts.add(cs.fontFamily.split(",")[0].trim().replace(/["']/g, ""));
    }
    return {
      dir: html.getAttribute("dir"),
      lang: html.getAttribute("lang"),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      fonts: [...fonts],
      text: document.body.innerText,
    };
  });
  const wantDir = lang === "ar" ? "rtl" : "ltr";
  if (facts.dir !== wantDir) found.push(`dir is "${facts.dir}", expected "${wantDir}"`);
  if (facts.lang !== lang) found.push(`lang is "${facts.lang}", expected "${lang}"`);
  if (facts.overflow > 1) found.push(`scrolls sideways by ${facts.overflow}px at phone width`);
  const odd = facts.fonts.filter((f) => !/plex|^__|^var\(/i.test(f));
  if (odd.length) found.push(`other typefaces in use: ${odd.join(", ")}`);
  const glyph = facts.text.match(BAD_GLYPHS[lang]);
  if (glyph) found.push(`text arrow glyph "${glyph[0]}" (use an SVG direction icon)`);
  const name = `${lang}${path.replace(/\?.*$/, (q) => q.replace(/[?&=]/g, "_")).replaceAll("/", "_") || "_index"}`.replace(/_[0-9a-f-]{36}/, "_detail");
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  results.push({ url, landed: page.url(), problems: found });
}

async function signIn(page, lang, problems) {
  const phone = `05${String(Date.now()).slice(-8)}`;
  await page.goto(`${BASE}/${lang}/signup`, { waitUntil: "networkidle" });
  await page.fill('input[name="phone"]', phone);
  await page.check('input[name="agree"]');
  await page.click("button.btn-cta:visible");
  const code = await page.locator(".dev b").textContent({ timeout: 15_000 }).catch(() => null);
  if (!code) {
    results.push({ url: `${BASE}/${lang}/signup (sign-in)`, landed: page.url(), problems: ["no code shown on the page: is this development or a TEST_MODE site?", ...problems] });
    return;
  }
  await page.fill('input[name="code"]', code.trim());
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/signup"), { timeout: 15_000 }).catch(() => {}), page.click("button.btn-cta:visible")]);
}

/** Best effort: address form, sample CV, preferences, then sample jobs, so the app pages have content. */
async function onboard(page, lang) {
  const step = async (fn) => {
    try {
      await Promise.all([page.waitForLoadState("networkidle"), fn()]);
      await page.waitForLoadState("networkidle");
    } catch {}
  };
  await check(page, lang, "/onboard?step=address", []);
  await step(() => page.locator('input[name="address"]').first().check({ force: true }));
  await step(() => page.click("form button.btn-cta:visible"));
  await step(() => page.click("button.btn-text:visible"));
  await step(() => page.click(`a[href$="step=prefs"]:visible`));
  await step(() => page.click("form button.btn-cta:visible"));
  await page.goto(`${BASE}/${lang}/jobs`, { waitUntil: "networkidle" });
  await step(() => page.click("form.dev button:visible"));
  // The server action redirects back to the list; wait for the job cards before moving on.
  await page.waitForFunction(() => !document.querySelector("form.dev"), null, { timeout: 15_000 }).catch(() => {});
}

/** The board is empty on a fresh database: load the sample jobs (development and TEST_MODE only). */
async function fillBoard(page, lang) {
  await page.goto(`${BASE}/${lang}/board`, { waitUntil: "networkidle" });
  const button = page.locator("form.dev button:visible");
  if (!(await button.count())) return;
  await Promise.all([page.waitForLoadState("networkidle"), button.click()]);
  await page.waitForSelector("#job-1", { timeout: 15_000 }).catch(() => {});
}

/** Path of the first job on the board, for the detail page check. */
async function firstBoardJob(page, lang) {
  await page.goto(`${BASE}/${lang}/board`, { waitUntil: "networkidle" });
  const href = await page.locator("#job-1").getAttribute("href").catch(() => null);
  return href ? href.replace(`/${lang}`, "").replace(/\?.*$/, "") : null;
}
