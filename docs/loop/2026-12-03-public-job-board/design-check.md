# Design check: public job board + apply flow (round 1)

Checked 3 Dec 2026 against `design.md`, using the screenshots in `test-results/smoke/` (390 px wide; the Playwright iPhone 13 viewport is 390 x 664, shorter than the 844 frame in the design) and `test-report.md`.

The tester's F1 (sign-up console error), F2 (`&amp` in titles), F3 (leader/supervisor tagged as graduate), F4 (not-found language) and F6 (sample apply URL) have been fixed since the screenshots were taken. The red "1 Issue" badge in `signup-intent-*`, `onboard-*` and `job-prepare-*` is F1. The "N" badge is the Next.js dev indicator. Neither is a design issue.

F5 (feed location in English inside the app) is still open. `options.ts`, `jobs/page.tsx` and `jobs/[id]/page.tsx` were changed at 11:45, after the in-app screenshots (11:37), so retake `job-prepare-ar.png` and `jobs-browse-card-ar.png` before closing it. See S2 below for what still needs doing.

## What matches the design

- **Direction.** The back chevron, list chevrons and the arrow inside `.ic` mirror in both languages. `ext`, `doc` and `check` do not mirror. No arrow glyphs anywhere. One typeface throughout.
- **S1 board.** Header, sky hero, filter chips (44 px, `aria-current` fill, check icon only when the grad chip is on), the city row for SA, "Clear filters", "Show more", attribution and legal links all match. The empty and empty-for-filters states match (`board-empty-*`, `board-empty-filtered-*`).
- **S2 detail.** The head card, the mint "How applying works" card, the description, the source card and the sticky Apply bar match. The closed state (warn box, "عرض وظائف ثانية", no sticky bar, no How card) and the "mine" state ("في وظائفك", "عرضها في وظائفي") also match.
- **S3, S4 banner.** The visual order is right in Arabic: "تقديمك على Data Analyst Intern في Waha Pay (sample)". Sign-up without intent shows "عرض الوظائف قبل التسجيل" (`ar_signup.png`).
- **S5 done.** The feminine forms are right ("كمّلي على هالوظيفة", "تصفّحي وظائف ثانية"), and the mixed sentence reads in the right order.
- **S7.** The Browse card matches. The feminine form "تصفّحي وظائف الخليج" is right.
- **S8 step B.** The copy is in feminine forms, with the Word chips, the reopen link, Yes and Not yet in the right order (`send-site-b-ar.png`).
- **S9.** The Harvard preview order is Education, Experience, Projects, Leadership & Activities, Skills & Interests, with no summary, and the format note shows (`resume-harvard-doc-ar.png`).

---

## Must fix

### M1. English job titles sit on the wrong edge in Arabic (board list and detail)

- **Screens:** `board-ar.png`, `board-filtered-ar.png`, `board-full-ar.png`, `board-more-ar.png`, `board-detail-ar.png`, `board-detail-closed-ar.png`, `board-detail-mine-ar.png`.
- **What's wrong:** On RTL pages a Latin title ("Head of Marketing - Middle East", "Ecommerce Intern") is aligned to the left edge, while the company and location line under it, the tags and the Mark are on the right. Every row has a ragged gap between the title and its own meta line. `dir="auto"` on the block element makes the whole block LTR, so `text-align: start` resolves to the left. The in-app job page (`job-prepare-ar.png`) has no `dir="auto"` and shows the title correctly on the right. This was my mistake in design.md (S1 and S2 asked for `dir="auto"` on the block).
- **Fix:** keep the `<bdi>`, which already isolates the text, and drop `dir="auto"` from the block:
  - `src/app/[lang]/board/page.tsx` line 118: `<b dir="auto"><bdi>{job.title}</bdi></b>` becomes `<b><bdi>{job.title}</bdi></b>`
  - `src/app/[lang]/board/[id]/page.tsx` line 43: `<h2 dir="auto"><bdi>{job.title}</bdi></h2>` becomes `<h2><bdi>{job.title}</bdi></h2>`
  - Keep `dir="auto"` on the description `<p>` (line 80). There the employer's language should set the alignment of a long text block.
  - English pages are unaffected.

### M2. The Prepare button is partly under the tab bar

- **Screens:** `job-prepare-en.png` (the button top is at about 571 px and the tab bar starts at about 610 px, so the button is cut off). `job-prepare-ar.png` clears by only a few pixels.
- **What's wrong:** design.md S6 promised the primary action at y 560 to 620 on an 844 px screen. On a 664 px viewport, the head card, the source line, the mark icon, a four-line body (EN) and the meter push it down to the tab bar. This breaks the thumb-reach and "bottom nav stays clear" rules, and it is the single most important tap in the apply flow.
- **Fix:** in `src/app/[lang]/(app)/jobs/[id]/job-client.tsx` `PrepareCard`, wrap the button in the existing sticky bar, as the post-pack "Send application" bar already does:
  ```tsx
  <div className="sticky-actions" style={{ width: "100%" }}>
    <button className="btn btn-cta">…</button>
  </div>
  ```
  `.sticky-actions` already sits at `bottom: 4.6rem`, above the tab bar, and `.sticky-actions .btn { flex: 1 }` gives a full-width button. Also remove the `span.mark` spark icon at the top of the card (about 60 px). The CTA already carries the spark.

### M3. The "Marked as sent" toast covers the sticky bar and wraps at half width

- **Screen:** `send-site-sent-ar.png`. The toast sits on top of the "شوفها في تقديماتي" button, and its short sentence breaks onto 2 lines.
- **What's wrong:** `.toast` is at `bottom: 5.5rem`, but the sticky bar spans about 4.6 to 8.2 rem from the bottom. `left: 50%` plus `translateX(-50%)` limits the toast's width to half the viewport. It also uses a physical `left`.
- **Fix:** in `src/app/globals.css` line 236, replace the positioning:
  ```css
  .toast { position: fixed; inset-inline: 16px; margin-inline: auto; width: fit-content; max-width: calc(100% - 32px);
           bottom: calc(5.5rem + env(safe-area-inset-bottom, 0px)); /* …colours unchanged… */ }
  body:has(.sticky-actions) .toast { bottom: calc(9.2rem + env(safe-area-inset-bottom, 0px)); }
  ```
  Remove `left: 50%; transform: translateX(-50%)`. Keep the `@media (min-width: 960px)` rule (`bottom: 1.5rem`), and add `body:has(.sticky-actions) .toast { bottom: 4.5rem }` inside it.

### M4. The in-app source line has a dangling separator and a tap target under 44 px

- **Screens:** `job-prepare-ar.png`, `job-prepare-en.png`, `send-site-sent-ar.png`.
- **What's wrong:** "منشورة في صفحة التوظيف عند Waha Pay (sample) ·" wraps, so the "·" is stranded at the end of line 1 and the link starts line 2. The link is small muted inline text about 20 px tall, which breaks the 44 px rule. The board detail uses `.btn-text` for the same link.
- **Fix:** in `src/app/[lang]/(app)/jobs/[id]/page.tsx` `SourceLine`, drop `{" · "}` and render two rows:
  ```tsx
  <div style={{ display: "grid", gap: ".1rem" }}>
    <p className="small muted" style={{ margin: 0 }}>{…"منشورة في صفحة التوظيف عند "}<bdi>{company}</bdi>{…}</p>
    <a className="btn-text" style={{ minHeight: "2.75rem", display: "inline-flex", gap: ".35rem", alignItems: "center", justifySelf: "start" }} href={url} target="_blank" rel="noopener noreferrer">
      <Icon name="ext" />{ar ? "الإعلان الأصلي" : "View the original posting"}<span className="sr-only">…</span>
    </a>
  </div>
  ```

---

## Should fix

### S1. The default board opens with senior roles under a "start your career" hero

- **Screens:** `board-ar.png`, `board-en.png`, `board-full-ar.png`.
- **What's wrong:** In the first 30 rows only 4 carry "تناسب الخريجين". The list opens with "Head of Marketing", "Principal Product Manager" and "Engineering Manager", right under "وظائف في الخليج لبداية مشوارك". For a fresh graduate the first screen says "not for you".
- **Fix (pick one; product call for Rafay):**
  - (a) In `listFeedJobs` (`src/lib/feed/store.ts`), when `grad` is off, order by `graduate DESC, coalesce(posted_at, first_seen_at) DESC`. Graduate-friendly jobs come first and nothing is hidden. Recommended.
  - (b) Make `grad=1` the default for `/[lang]/board` with no query, with "كل الوظائف" as the way out. This changes the URL contract in idea.md.
- **Resolved (Rafay, 3 Dec):** option (a), built in `listFeedJobs` with a unit test.

### S2. F5 leftovers: locations outside the city list stay in English

- **Screens:** `board-more-ar.png` ("Yanbu, Saudi Arabia · Ninja"), `job-prepare-ar.png`, `jobs-browse-card-ar.png`.
- **What's wrong:** `locationLine` falls back to the raw board text when the city isn't in `CITIES`. In the app, the location is plain text next to `span.en`, so on a narrow card the "·" strands ("· Waha Pay (sample) / Riyadh, Saudi Arabia").
- **Fix:**
  - In `src/components/board-bits.tsx` `locationLine`, when there is no `city` and `lang === "ar"`, return `placeLabel("ar", job.location)` if it translates fully. Otherwise translate only the country part: "Yanbu، السعودية". Split on the last comma and map it through `countryLabel`.
  - In `src/app/[lang]/(app)/jobs/page.tsx` line 72 and `jobs/[id]/page.tsx` head, render `<bdi>{companyOf(job, t)}</bdi> · <bdi>{placeLabel(lang, job.location)}</bdi>`, as the board does, instead of the template string.
  - Then retake both in-app screenshots.

### S3. The Prepare meter contradicts its own label

- **Screens:** `job-prepare-ar.png`, `job-prepare-en.png`. "باقي لك 5 من 5 تجهيزات" sits above an empty grey bar, which reads as "none left".
- **What's wrong:** design.md S6 switched the text to "left" but kept the bar on "used". My mistake.
- **Fix:** in `PrepareCard` (`job-client.tsx` line 94 onward), fill by what's left: `width: ${(usage.left / Math.max(1, usage.limit)) * 100}%`. Set `aria-valuenow={usage.left}` and add `aria-valuetext` with the same string as the visible line. The sidebar and Jobs hero meters keep "used".

### S4. The not-found header doesn't match the detail header

- **Screens:** `board-notfound-ar.png`, `board-notfound-en.png`. The language is now right (F4 fixed).
- **What's wrong:** It shows the logo and "الوظائف" / "Jobs" where design S2 says back plus "تفاصيل الوظيفة". The header is also shorter than on the other board pages, so the page jumps when you arrive from a detail.
- **Fix:** in `src/app/[lang]/board/[id]/not-found.tsx`:
  - Replace the logo link with `<Link className="icon-btn" href={`/${lang}/board`} aria-label={ar ? "رجوع للوظائف" : "Back to jobs"}><Icon name="back" /></Link>`.
  - Set the h1 to `ar ? "تفاصيل الوظيفة" : "Job details"`.
  - Add the same `<Link className="btn-text" href={`/${lang}/signup`}>` after `LangSwitch` ("دخول" / "Sign in"). This page can't read the session; a signed-in user tapping it is sent on by the signup route. That gives it the same 44 px header height as `PublicHeader`.

### S5. Send sheet step A is too tall for a short phone

- **Screens:** `send-site-a-ar.png`, `send-site-a-en.png`. Retake both: they were captured during the 0.25 s `up` animation, so the page shows through the sheet. Wait for `animationend` or 300 ms before the shot.
- **What's wrong:** With site selected, step A has 3 options, a "Word files to attach" row, the CTA and a note. At 664 px the CTA is at the very bottom of the 90vh sheet, and the note scrolls out of view in EN.
- **Fix:** in `job-client.tsx`, remove the Word download chips (and "ملفات الوورد للإرفاق") from step A. Step B already shows them, at the moment the candidate is on the employer's form and needs them. That saves about 90 px and keeps the CTA and its note in view.

### S6. The public header logo disappears on desktop

- **Screens:** none (desktop). From CSS: `src/app/globals.css` line 95, `@media (min-width: 960px) { .top .logo { display: none; } }`.
- **What's wrong:** The rule exists for the app shell, which shows the logo in the side nav. Public board pages have no side nav, so on desktop the header's first item becomes an empty link that still has an aria-label and takes focus.
- **Fix:** add `@media (min-width: 960px) { .public .top .logo { display: inline-grid; } }`.

---

## Later

- **L1. "إن شاء الله" splits across lines** (`board-empty-ar.png`, "…إن شاء / الله."). In `board/page.tsx` line 83, wrap it in `<span style={{ whiteSpace: "nowrap" }}>إن شاء الله</span>`, or add `.empty p { text-wrap: pretty; }` in globals.css.
- **L2. ALL-CAPS feed titles shout** (`board-more-ar.png`, "SENIOR SECURITY CONSULTANT – THREAT & RISK…"). In `src/lib/feed/text.ts`, when a title has no lowercase letters and more than 3 words, convert it to title case, keeping acronyms of 2 to 4 letters. Display only; keep the raw value.
- **L3. The "Updated 3 December · 509 jobs" line sits under the hero, not inside it.** This reads fine, so I accept it and will update design.md S1. No code change.
- **L4. The format note breaks "Times New Roman."** so the full stop starts a line in Arabic (`resume-harvard-ar.png`). In `src/components/resume-preview.tsx`, wrap it as `<bdi style={{ whiteSpace: "nowrap" }}>Times New Roman</bdi>`.
- **L5. The test-only button uses a masculine imperative on a public page** ("أضف وظائف تجريبية وهمية", `board-empty-ar.png`). Change it to "للتجربة فقط: إضافة وظائف تجريبية وهمية" in `board/page.tsx` line 87. Also update the design.md copy table key `board.dev.sample`.
- **L6. In-app Jobs rows are crowded in EN** (`jobs-browse-card-en.png`). The status pill pushes the "Great fit" and "From the board" tags onto separate lines, and `.item .small` inherits a very loose line height (about 26 px). Add `.item .small { line-height: 1.5; }` in globals.css, and move the status pill into the `.tags` row on screens under 420 px.
- **L7. The Jobs hero copy only mentions pasting** ("Paste a job you found…"). Change it to "Pick a job from the board or paste one you found…" / "اختر وظيفة من اللوحة أو الصق وظيفة لقيتها…" (fem: اختاري / الصقي / لقيتيها), so the hero and the Browse card agree.
- **L8. Lever descriptions lose bullet points** (`board-detail-full-ar.png`, SOUM). The employer's `descriptionPlain` has the lists flattened into lines. Leave it for now. If it recurs, prefer Lever's `description` HTML through `htmlToText` over `descriptionPlain`.

## For the next tester run

Retake `job-prepare-{ar,en}`, `jobs-browse-card-{ar,en}`, `send-site-a-{ar,en}` (after the sheet animation ends), `send-site-sent-{ar,en}` and `board-*` after M1 to M4 and S2. Add one Arabic board screenshot that includes a job outside the city list (e.g. Yanbu).
