# Round 1: public job board + apply flow

Round folder: `docs/loop/2026-12-03-public-job-board/` · branch `feat/public-job-board` · 3 Dec 2026.
The direction comes from Rafay's decisions in `brief.md` and is settled. This file only scopes how round 1 ships as one PR.

## Problem

A fresh graduate who opens Wadhifa today sees a sign-up wall, then has to find a job somewhere else and paste it in. The app has no jobs of its own. That makes the core flow in `brief.md` (look at jobs → sign in → add details → get a CV for that job → apply on the employer's site) impossible.

Evidence in the code:

- `src/app/[lang]/page.tsx` sends every signed-out visitor to `/signup`. Nothing is public except the legal pages.
- `jobs.source` already has a `"feed"` value (`src/lib/db/schema.ts`), but nothing writes it. README and ROADMAP both list "the job feed" as not built.
- Onboarding's last step says "Daily matched jobs are coming soon" (`src/app/[lang]/onboard/page.tsx`).
- "Apply on the company site" in the send sheet (`job-client.tsx`, `confirm`) opens the URL **and records the application as sent in the same tap**, before the candidate has submitted anything on the employer's site.
- `verifyCodeAction` always redirects to `/onboard`. With no `?step=` the onboarding page falls back to the `address` step, so a returning, already-onboarded user who signs in is asked "How should we address you?" again. An Apply that has to survive sign-in goes straight through this path.
- The Word CV (`src/lib/render/docx.ts`) is already one column with no tables, but it is not Harvard format: a model-written headline and summary sit at the top, the font is Calibri, and the page size is not set (so it is US Letter, not A4). It also never uses `profile.activities`, which is the candidate's own "Leadership & Activities" material.

## Three options

The brief fixes the scope: five adapters, a shared store, a nightly free-only fetch, a public board, Apply → sign in → details → pack, a Harvard CV, and "Apply on the company site". The open question is how to cut and place it.

### A. Everything in one PR, public board at a new `/[lang]/board` route (recommended)

- **Candidate sees:** `/ar` (signed out) opens the board: GCC jobs with chips for country and city and a "Fits graduates" toggle. They tap a job to see the detail page with a fixed Apply button. Apply takes them to sign-in, then onboarding if they're new, then that job's page in the app with "Prepare my CV and letter" as the main button. The Word CV is in Harvard format. "Apply on the company site" opens the employer's apply page and then asks "Did you submit it?" before anything is marked as sent.
- **Size:** M (3 to 4 days).
- **Risk:** medium. The adapters depend on five outside APIs, so tests use recorded fixtures and the board never depends on the network. The signed-in `/jobs` list and its links stay as they are.
- **Touches:** new `src/lib/feed/*` (adapters, boards config, GCC and graduate filters, HTML-to-text, upsert); `schema.ts` plus a migration (`feed_jobs`, `jobs.feed_job_id`); `src/app/api/cron/feed/route.ts`; `vercel.json` crons; `scripts/fetch-feed.mjs`; new `src/app/[lang]/board/` (list and `[id]` detail); `src/app/[lang]/page.tsx`; `actions.ts` (an apply action, and the redirect after sign-in); onboarding's done step; `service.ts` (`addFeedJob`); `job-client.tsx` (two-step site apply); `render/docx.ts`, `assemble.ts` (activities) and `resume-preview.tsx` (Harvard); `.env.example` (`CRON_SECRET`); tests; `smoke.mjs`; and README, PROJECT_HISTORY and ROADMAP (the brief asks for its decisions to be recorded).

### B. As A, but only Greenhouse, Lever and Ashby this round; Workable and SmartRecruiters later

- **Candidate sees:** the same flow with fewer jobs. Most of the graduate-friendly seed boards are missing.
- **Size:** M, about half a day less than A.
- **Risk:** low on adapters, high on product. The Workable seed boards hold the most GCC jobs (254 of the 684 listed in `sources.md`, the largest share of any system) and the best graduate boards: Lucidya, Salla, Foodics, Mozn and Tamatem. A graduate board without them would look thin.
- **Touches:** as A, minus two adapters and the per-job detail fetch.

### C. Make `/[lang]/jobs` the public board and move the private list to `/[lang]/my-jobs`

- **Candidate sees:** the same as A, but the URL matches the brief's `/ar/jobs` literally and the "Jobs" tab opens the board.
- **Size:** M+ (A plus about a day).
- **Risk:** higher. Every `/${lang}/jobs/${id}` link, the `(app)` route group, the docx route's assumptions, `smoke.mjs` and the onboarding "Go to jobs" link all move in the same PR as a new public surface. It's harder to review and to roll back.
- **Touches:** everything in A plus a rename across `src/app/[lang]/(app)/jobs/**`, `nav.tsx` and the smoke script.

## Recommendation

**Option A.** It delivers the whole round 1 flow the brief asks for. It keeps the signed-in `/jobs` list and pack pages exactly as they are, so all new code sits beside existing code instead of replacing it. It ships all five adapters, because B would drop the boards that matter most to graduates. The URL is "`/ar/jobs`-style" as the brief allows. Renaming to `/ar/jobs` (C) can be its own small PR later if Rafay wants that exact URL.

Suggested commit order inside the PR, so each step can be reviewed alone: (1) Harvard CV, (2) feed store and adapters with fixtures, (3) cron route and script, (4) public board, (5) Apply flow and two-step site apply, (6) docs.

### Concrete decisions for the builder

**1. Shared feed store beside the per-user `jobs` table**

- New table `feed_jobs`. It holds no personal data, belongs to no user and has no `user_id`. Columns:
  - `id` (uuid), `ats` (enum: `greenhouse | lever | ashby | workable | smartrecruiters`), `board` (the slug), `external_id`
  - `company`, `title`, `location` (display text), `city` (normalised to `CITIES` in `src/lib/app/options.ts` where it matches, else null), `country` (ISO-2, GCC only)
  - `description` (plain text), `apply_url`, `posted_at`, `graduate` (boolean, see 7)
  - `first_seen_at`, `last_seen_at`, `closed_at` (null while still listed)
  - Unique index on `(ats, board, external_id)`; index on `(closed_at, country, first_seen_at)`.
- `jobs` gets `feed_job_id uuid null references feed_jobs(id) on delete set null`, plus a unique index on `(user_id, feed_job_id)`.
- **Apply copies, it does not link live.** A new `service.addFeedJob(db, user, feedJobId)` copies title, company, location, description and `apply_url → url` into a normal `jobs` row with `source: "feed"` and the computed `fit`. If the row already exists it returns it, and un-skips it if it was skipped. Packs, applications, export and delete keep working with no changes, and a job that later closes on the employer's board doesn't change a pack the candidate already has. The new column shows up in the PDPL export automatically. Account deletion is unaffected: `feed_jobs` has no user data, and the user's rows still cascade.
- **Lifecycle:** each run upserts what it sees and sets `last_seen_at`. For a board whose fetch **succeeded**, jobs not seen in this run get `closed_at = now()`. A board that failed or timed out closes nothing. Rows closed for more than 30 days are deleted in the same run.

**2. Adapters: all five ship this round**

- Location: `src/lib/feed/adapters/{greenhouse,lever,ashby,workable,smartrecruiters}.ts`. Each is a pure parser `(json) → FeedJob[]` plus a thin fetcher, using the endpoints in `sources.md`. Use the apply/job URL the API returns and never build one by hand.
- Workable and SmartRecruiters need a second call per job for the description. Apply the GCC location filter **before** that call, and only fetch details for jobs not already in `feed_jobs`. After the first night this is a handful of calls.
- Shared fetch helper: plain `User-Agent: WadhifaJobFeed/1.0`, a 15 s timeout, at most 4 boards at once, and one list fetch per board per run. One board failing never stops the rest. SmartRecruiters pages of 100 stop at a hard cap of 10 pages per board.
- Descriptions arrive as HTML (Greenhouse sends it escaped) or plain text. A small `htmlToText` in `src/lib/feed/text.ts`, with no new dependency, keeps paragraphs and list items. **Never render employer HTML** with `dangerouslySetInnerHTML`. Jobs whose cleaned description is under 200 characters are stored but not listed (the tailoring needs text).
- **GCC filter:** keep a job if its ISO country is one of SA, AE, QA, KW, BH, OM, or if its location text contains a GCC country or city name (an English list plus the Arabic names already in `options.ts`). Remote-anywhere jobs with no GCC location are dropped.
- **Seed list in config:** `src/lib/feed/boards.ts`, a typed array of `{ company, ats, slug, countries }` copied from `sources.md`. Adding an employer is a one-line change, the same way prices and limits live in config.

**3. Nightly fetch (free only)**

- Route `src/app/api/cron/feed/route.ts`, `GET`. It calls `runFeed(db)` and returns a JSON summary per board: fetched, GCC, new, closed, error. Set `maxDuration` to the longest the Vercel plan allows, and check Vercel's current limit before setting it.
- **Auth:** if `CRON_SECRET` is set, require `Authorization: Bearer <CRON_SECRET>` (Vercel's cron sends this). If it isn't set: refuse with 503 in production, allow in development. A hosted `TEST_MODE` site is a production build, so it still needs the secret. Add `CRON_SECRET=` to `.env.example`.
- `vercel.json`: `"crons": [{ "path": "/api/cron/feed", "schedule": "0 23 * * *" }]`, which is 02:00 Riyadh. Hobby allows one run a day and may fire any time in that hour.
- **No paid call anywhere in this path:** no LLM, no Firecrawl, no BlitzAPI. Add a unit test that `runFeed` never touches `getProvider` (inject the fetch, assert no LLM import).
- **Local:** `npm run feed:fetch` runs `scripts/fetch-feed.mjs`, which calls `http://localhost:3000/api/cron/feed`, sending the secret if one is set (the same pattern as `smoke.mjs`). It goes through the dev server on purpose: without `DATABASE_URL` the app uses PGlite on disk in `.data/pglite`, and a second process opening the same PGlite directory would conflict. So "no `DATABASE_URL`" needs no special case, because the feed tables live in the same PGlite.
- **Offline dev and smoke:** a test-mode-only "Load sample jobs" button on the empty board inserts made-up feed jobs from `src/lib/feed/sample.ts`, with invented company names and `#` apply URLs that point back to the board, so the test site never shows stale or real-looking postings. Unit tests use small recorded fixtures per ATS in `tests/fixtures/feed/` and never touch the network.

**4. Public board route and the Apply round trip**

- `src/app/[lang]/board/page.tsx` (list) and `src/app/[lang]/board/[id]/page.tsx` (detail), outside the `(app)` group, with a light public header: logo, language switch, and "Sign in", or "My jobs" when signed in. The copy is gender-neutral (public page).
- Filters are a plain GET form in the URL (`?country=SA&city=Riyadh&grad=1&page=2`), so they work without JS and can be shared. Order is newest first, 30 per page, with a "Show more" link. The header shows "Updated <date>" from `max(last_seen_at)`. The empty state comes in two versions: no jobs at all, and no jobs for these filters with a reset link.
- Detail page: title, company, location, a "Fits graduates" tag when it applies, the cleaned description, a line saying "Posted on <company>'s careers page", and a link to the original. A sticky Apply button sits within thumb reach. A closed job shows "No longer listed" and no Apply button.
- Signed-out `/[lang]` redirects to `/[lang]/board` instead of `/signup`. Signed-in redirects stay as they are. The in-app Jobs page gets one "Browse jobs" card that links to the board.
- Add `<meta name="robots" content="noindex">` to board pages until the **Needs Rafay** item below is answered.
- **Apply is a server action (POST), never a GET link.** A GET would create rows on link prefetch. `applyFeedJobAction(feedJobId)`:
  - Signed in and onboarded: `addFeedJob`, then redirect to `/[lang]/jobs/<jobId>`.
  - Otherwise: set an httpOnly, SameSite=Lax cookie `wadhifa_apply` holding only the feed job id (1-day expiry, no personal data), then redirect to `/signup`, or to `/onboard` if signed in but not onboarded.
- `verifyCodeAction` redirects to `/[lang]` (the start route) instead of always to `/onboard`. The start route reads the cookie: onboarded with an intent → run the apply step, clear the cookie, open that job; not onboarded → `/onboard`. This also fixes the returning-user loop described above.
- **Onboarding with an intent:** a slim banner on every step: "You're applying to <title> at <company>". The done step's main button becomes "Continue to this job". It posts `applyFeedJobAction` and replaces "Go to jobs".
- The signup page shows the same one-line banner when the cookie is set.
- **Landing on the job:** the existing job page, with "Prepare my CV and letter" as the primary action and the remaining monthly allowance shown. The pack is **not** started automatically. The tap is the paid step, so the candidate chooses it when they can see the allowance. This follows brief decision 1.

**5. "Harvard format, ATS-friendly" Word CV (English document)**

Change `resumeParagraphs` in `src/lib/render/docx.ts`, `resumeToText`, and `resume-preview.tsx` (the preview must match the file):

- **Layout:** one column, top to bottom. No tables, text boxes, columns, images, icons, colour, or headers and footers holding content. Real Word bullets. Dates go on the right with a right tab stop, which ATS parsers read as text.
- **Font and page:** a standard document font, **Times New Roman**, 11 pt body (sizes 10 to 12 are fine), name 16 pt bold. A4 page with margins of 0.75 to 1 inch. The one-typeface rule covers the UI, not this English document.
- **Header:** the name centred, then one centred contact line: city/country · phone · email · LinkedIn · portfolio. **No headline and no summary.** Harvard's template has neither, and it also removes the only free-text, model-written block from the CV. (The pipeline can still produce them, and the cover letter is unchanged.)
- **Section order for a fresh graduate:**
  1. **Education:** institution (bold) with location on the right; degree and field, GPA if present, with dates on the right; up to three highlights.
  2. **Experience:** organisation (bold) with location on the right; role (italic) with dates on the right; bullets.
  3. **Projects**
  4. **Leadership & Activities:** `profile.activities` copied **word for word** by `assembleResume`, never reworded by the model, so no new fact can appear.
  5. **Skills & Interests:** "Technical:", "Languages:" and "Certifications:" lines.
- Each heading is a plain standard word in bold caps with a thin rule under it, which is normal Harvard practice. Empty sections are left out.
- The cover letter Word file uses the same font and A4 page.
- **Tests:**
  - section order and headings from the generated text
  - unzip the .docx and assert that `word/document.xml` has no `<w:tbl`, `<w:drawing` or `<w:txbxContent`, and that the page size is A4
  - no summary paragraph
  - activities appear verbatim

**6. "Apply on the company site"**

- In the send sheet, choosing the site and tapping confirm now **only opens `job.url` in a new tab** (`noopener`). The sheet then switches to "Did you submit it on <company>'s site?" with two buttons: "Yes, mark as sent", which calls `sendAction` with `method: "site"`, and "Not yet", which closes the sheet and records nothing. The Word download stays available in the sheet so the candidate can attach the files on the portal.
- Feed jobs always have a URL, so "site" is their default method. Pasted jobs without a URL keep "word" as the default.

**7. Graduate-friendly filter heuristic**

A pure function `isGraduateFriendly(title, description)` in `src/lib/feed/graduate.ts`, stored as `feed_jobs.graduate`, with a table-driven test:

- **Yes** if the title matches `intern|internship|graduate|grad|new grad|trainee|apprentice|junior|jr|entry[- ]level|fresh|tamheer|tawteen|co-?op|analyst program|associate|analyst|program(me)?` **and** contains no seniority word: `senior|sr|lead|principal|staff|head|director|manager|vp|chief|expert|specialist ii|iii`.
- **Also yes** if the description says `fresh graduate|recent graduate|new graduate|graduate program(me)|0[-–]1 years?|0[-–]2 years?|no experience required` and the title has no seniority word.
- **No** whenever the description asks for 3 or more years as a minimum (`(\d+)\+?\s*(?:-|–|to)?\s*\d*\s*years?` with the first number at least 3, next to "experience"). This overrides the bare `analyst` and `associate` title matches.
- In the UI the label reads as a hint, not a promise: EN "Fits graduates", AR "تناسب الخريجين", with a small "based on the title and description" note on the detail page.

## Acceptance criteria

All checked at 390 px wide in `/ar` (RTL) and `/en` (LTR): no sideways scroll, IBM Plex Sans Arabic only, direction from `Icon` and never arrow glyphs.

1. A signed-out visitor opening `/ar` or `/en` lands on the board. They can filter by country, city and "Fits graduates" (the filters live in the URL and survive a reload), open a job, and read its cleaned description, without signing in. A closed job shows "No longer listed" and has no Apply button.
2. Tapping Apply while signed out → sign-in (with the "You're applying to …" banner) → onboarding for a new number → the done step's "Continue to this job" → that job's page in the app, with "Prepare my CV and letter" as the primary action. A returning onboarded user goes straight from the code to that job page, never to the address step. Tapping Apply twice on the same job never creates a second row in the candidate's jobs list.
3. `GET /api/cron/feed` returns 401 without the right Bearer secret when `CRON_SECRET` is set, and 503 in production when it isn't set. `npm run feed:fetch` against the dev server (no `DATABASE_URL`) fills the board. A board that fails closes none of its jobs, and the run makes no LLM, Firecrawl or BlitzAPI call (unit-tested).
4. Unit tests with recorded fixtures pass for all five adapters (GCC filter applied, HTML converted to text, apply URL taken from the API) and for `isGraduateFriendly`. They cover at least: "Data Analyst Intern" yes, "Senior Data Analyst" no, "Analyst" needing 5+ years no, "Graduate Program 2027" yes.
5. The downloaded resume .docx is A4 with one column. It has no table, drawing or text box. It opens with the centred name and contact line and then Education first, with no summary. The sections follow the Harvard order above, and Leadership & Activities matches the profile word for word. The in-app preview shows the same order.
6. On a prepared feed job, "Apply on the company site" opens the employer's apply URL in a new tab and records nothing until the candidate taps "Yes, mark as sent". After that tap, the job shows as sent in Applications with the site method. "Not yet" leaves it unsent.

## Out of scope (this round)

- Firecrawl contact finder, email drafting and sending from Gmail/Outlook (round 2).
- Matching jobs to the candidate's preferences, fit scores on the public board, daily or morning lists, notifications.
- Any nightly paid work: no packs prepared ahead of time (replaced by brief decision 1).
- Starting the pack automatically after Apply (one explicit tap, as described above).
- Employers without a public JSON board (Aramco, SABIC, stc, banks, SuccessFactors/Taleo portals), aggregators and agencies, and any LinkedIn or Indeed source.
- Renaming the private `/jobs` list or moving the board to `/ar/jobs` (option C, a later small PR if wanted).
- Search-engine indexing of board pages (kept `noindex`, see below).
- One-page length checks, Arabic-language CVs, more CV templates.

## Needs Rafay

- **Publicly republishing employer job ads.** Until now the legal analysis was about a candidate-only tool. A public, browsable board of other companies' vacancies is a new kind of exposure. The question for the lawyer: does it change the MHRSD recruitment or job-advertising licensing question, and do the ATS providers' terms let us show the full description (rather than title plus link) on our own pages? This round ships with attribution, a link to the original, and `noindex`, so nothing is blocked. Rafay should decide, after asking the lawyer, whether to allow indexing and full descriptions before a public launch.
- **Operational, not a decision:** set `CRON_SECRET` in the Vercel project (and redeploy, since it is read at build) so the nightly job can run on the test site.

## Sources

- `brief.md` and `sources.md` in this round folder (Rafay's decisions, the verified ATS endpoints and the seed list).
- Harvard College resume templates, from Harvard FAS Career Services: [bullet-point template](https://careerservices.fas.harvard.edu/resources/bullet-point-resume-template/), [accessible bulleted template](https://careerservices.fas.harvard.edu/resources/accessible-harvard-college-bulleted-resume-template/), and [Create a strong resume](https://careerservices.fas.harvard.edu/resources/create-a-strong-resume). The section order (Education, Experience, Leadership & Activities, Skills & Interests, no summary) and font sizes of 10 to 12 come from third-party summaries such as [Enhancv's Harvard template](https://enhancv.com/resume-templates/harvard/). The builder should check them against the official template files.
- Vercel cron: [Managing cron jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs) (the `CRON_SECRET` Bearer header) and [Usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) (Hobby runs at most once a day, timing accurate only to the hour).
