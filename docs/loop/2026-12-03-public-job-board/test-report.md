# Test report: public job board + apply flow (round 1)

Branch `feat/public-job-board` (uncommitted working tree), 3 Dec 2026. iPhone 13 viewport (390 px), Chromium via Playwright, `/ar` and `/en`.

## Summary

| Step | Result |
|---|---|
| Unit tests (`npm test`) | 98 passed, 0 failed (6 files) |
| Typecheck | passed |
| Lint | passed (0 errors, 2 warnings, e.g. unused `_init`) |
| Smoke (`npm run smoke`, both languages) | 30/30 pages clean |
| Acceptance walk-through | 6 criteria: 6 passed in AR, 6 passed in EN. Criterion 3 was only partly run live (see the table) |
| Findings | 0 blockers, 0 major, 6 minor |

How it was run:
- **Apply flow, send sheet, CV, export and delete:** on the running dev server, `localhost:3000`, using the 5 sample feed jobs. No `ANTHROPIC_API_KEY` is set, so the mock model was used.
- **Real feed data, empty board and closed job:** on a second, isolated dev server. It ran from a copy of the working tree in the session scratchpad, on port 3100, with its own PGlite and `CRON_SECRET=tsecret`. It has been stopped. The main server and its database were not touched.
- **`npm run feed:fetch` against that server:** 37 boards, 0 failed, 509 jobs listed (799 open rows). A second run added 0 new jobs and closed 2 (TAWANTECH took 2 jobs down between the runs).
- **Closed job:** I stopped the copy server, set `closed_at` on one job directly in its PGlite, then restarted it.
- **Scripts:** in `test-results/2026-12-03-public-job-board/`: `board.mjs`, `empty.mjs`, `closed.mjs`, `apply.mjs`, `signup-err.mjs`, `bidi.mjs`, plus a shared `lib.mjs`.
- **Downloaded .docx files:** in `test-results/2026-12-03-public-job-board/docx/`.
- **Screenshots:** in `test-results/smoke/`, under the names from design.md section 6. Extras: `board-more-*`, `board-notfound-*`, `board-detail-mine-*`, `send-site-sent-*`, `send-word-*`, `resume-harvard-doc-*`, `applications-*`.
- The "N" / "1 Issue" badge in some screenshots is the Next.js dev indicator. On sign-up and onboarding it is the issue in F1.

## Criteria

| # | Criterion | AR | EN | Evidence |
|---|---|---|---|---|
| 1 | Signed out `/` lands on the board. Filters (country, city, graduates) live in the URL and survive a reload. Detail shows a cleaned description. A closed job shows "No longer listed" and has no Apply button | Pass | Pass | Signed-out `/ar` and `/en` redirect to `/board`. Filter chips go to `?country=SA&grad=1` and keep it after a reload (28 jobs). The city row appears for SA (Riyadh, Jeddah, Dammam), and Riyadh gives 17 jobs. "Show more" goes to `?page=2#job-31` and shows 60 jobs. The empty board and the empty-for-these-filters states both show; the test-only button appears on the empty board. Bad query values are ignored. Descriptions contain no HTML tags or entities. The original-posting link has `target=_blank rel="noopener noreferrer"`. The detail page's Back keeps the filters. A closed job shows the warn box, no sticky bar and no "How" card, and it is gone from the list. A bad id shows the not-found page (see F4). Server HTML has `noindex, nofollow`. Language switch href keeps the query (`/en/board?country=SA&city=Riyadh&grad=1`). Screenshots: `board-*`, `board-filtered-*`, `board-empty-*`, `board-empty-filtered-*`, `board-detail-*`, `board-detail-closed-*` |
| 2 | Apply signed out → sign-in banner → onboarding → "Continue to this job" → job page with Prepare as the primary action. A returning user goes straight to the job. Applying twice gives no duplicate | Pass | Pass | The `wadhifa_apply` cookie holds only the feed id (httpOnly, Lax, 24h). The banner shows on sign-up and on the address, cv, check and prefs steps. The done step shows "كمّلي على هالوظيفة" (feminine form tested in AR) or "Continue to this job". The cookie is cleared on landing. A returning user goes from the code straight to `/jobs/<id>`, never to the address step. Applying a second time lands on the same job id, and the Jobs list has 1 row. The detail page then shows "In your jobs" and "View in my jobs", with no "How" card. Screenshots: `signup-intent-*`, `onboard-intent-*`, `onboard-done-intent-*`, `job-prepare-*`, `board-detail-mine-*`, `jobs-browse-card-*` |
| 3 | Cron auth, `feed:fetch` fills the board, a failing board closes nothing, no paid call | Partial live, Pass by unit test | same | Run live: with `CRON_SECRET` set, no header gives 401 and `Bearer wrong` gives 401. `feed:fetch` with the secret filled the board (no `DATABASE_URL`). Not run live: the 503 in production without a secret, because there was no production build. It is covered only by the `cronAllowed` unit test. "Failing board closes nothing" and "no LLM call" are covered by unit tests only; no board failed in the live runs |
| 4 | Adapter fixtures and `isGraduateFriendly` tests | Pass (unit) | Pass (unit) | 98/98 tests pass. On live data, 5 of the 28 SA graduate jobs look wrongly tagged (F3) |
| 5 | Resume .docx is A4, one column, no tables, drawings or text boxes; centred name and contact line; Education first; no summary; Harvard order; Activities word for word; preview in the same order | Pass | Pass | `pgSz` is 11906×16838 (A4) with 0.75 in margins. All runs use Times New Roman. 0 `w:tbl`, 0 `w:drawing`, 0 `txbxContent`, no header or footer parts. Text order: name, contact line, EDUCATION, EXPERIENCE, PROJECTS, LEADERSHIP & ACTIVITIES, SKILLS & INTERESTS. "Member, KSU Data Science Club (2022-2024)" matches the sample profile exactly. The cover letter is also A4 and Times New Roman. The preview headings are in the same order, with no summary, and the format note shows. Screenshots: `resume-harvard-*`, `resume-harvard-doc-*` |
| 6 | Site apply opens the URL in a new tab and records nothing until "Yes". After Yes, it shows as sent with the site method. "Not yet" leaves it unsent | Pass | Pass | "Site" is the default method. Tapping it opens a new tab with `opener === null`, and the sheet switches to step B with focus on `#did-submit`. "Not yet" closes the sheet, the sticky bar still says "Send application", and nothing appears in Applications. "Yes" shows the toast, the sticky bar changes to "View in Applications", and Applications lists the job as Sent. The export shows `method: "site"`. Word method: one tap downloads both .docx files and records `method: "word"`. Screenshots: `send-site-a-*`, `send-site-b-*`, `send-site-sent-*`, `send-word-*`, `applications-*` |

Also checked:
- **Every page visited:** `dir` is rtl or ltr as expected, nothing scrolls sideways (overflow 0 at 390 px), the only typeface is IBM Plex Sans Arabic, and there are no arrow glyphs.
- **Arabic done-step sentence:** I measured the word positions and the visual order is correct.
- **Account export:** includes both feed jobs with `source: "feed"` and `feedJobId`.
- **Account delete:** redirects to `/signup`, and export then returns 401. The feed job is still on the board, because `feed_jobs` holds no user data.

## Findings

### F1. Minor (both languages): console error on sign-up whenever an apply intent is set
- **Page:** `/[lang]/signup` with the `wadhifa_apply` cookie.
- **Steps:** board → a job → Apply while signed out. Or run `node test-results/2026-12-03-public-job-board/signup-err.mjs <feedJobId>`.
- **Expected:** no console errors.
- **Actual:** `Error: Route "/[lang]/signup": Next.js encountered the unstable value Date.now() while prerendering … (blocking-prerender-current-time)`. The dev badge shows "1 Issue". Without the cookie it does not happen. The likely cause is the `Intent` path (`intentJob()` → `getFeedJob`) in the signup page. The banner still renders and the flow works.
- **Screenshot:** `test-results/smoke/signup-intent-ar.png` (red "1 Issue" badge).
- **Smoke gap:** smoke never visits sign-up with an intent, so it passes. See the proposal below.

### F2. Minor (both languages): HTML-entity residue in some job titles
- **Page:** board list and detail, e.g. Lucidya (Workable).
- **Steps:** `/en/board?country=SA&grad=1`.
- **Expected:** "Customer Marketing & Product Marketing Knowledge Intern".
- **Actual:** "Customer Marketing &amp Product Marketing Knowledge Intern". Workable's API sends `&amp` with no semicolon, and titles are not passed through `decodeEntities`. A second title from the same source, "Activations and amp Campaigns Intern", is broken upstream already.
- **Screenshot:** `test-results/smoke/board-full-en.png` (real-data board).

### F3. Minor (both languages): "Fits graduates" on clearly non-graduate roles
- **Page:** `/[lang]/board?country=SA&grad=1` with real data.
- **Actual:** 5 of 28 tagged jobs look wrong: "LCPA Team Leader", "Car Salesman", "Field Sales Representative", "Material Flow Engineer", "Frontend Software Engineer - Saudi Only". None matches a title keyword, so they must come from description matches. "Team Leader" gets through because `SENIOR` has `\blead\b`, which doesn't match "Leader"; `leader` and `supervisor` are missing.
- **Expected:** seniority words such as "leader" exclude the job.
- **Note:** the label is a hint, so this is minor, but it is the board's main filter.
- **Screenshot:** `test-results/smoke/board-filtered-en.png`.

### F4. Minor (EN mainly): the not-found page is bilingual, Arabic first, with no header
- **Page:** `/en/board/00000000-0000-0000-0000-000000000000` or `/en/board/not-a-uuid`.
- **Expected:** design S2 says the public header with back, and copy in the page's language.
- **Actual:**
  - Arabic heading, text and button come first even on `/en`, with English as a footnote.
  - There is no header and no language switch.
  - In the LTR page the Arabic sentence's full stop lands on the wrong side ("يمكن انشالت من صفحة الشركة." without `dir="rtl"`).
  - It returns HTTP 200 (a soft 404). Low impact, since the page is noindex.
- **Screenshots:** `test-results/smoke/board-notfound-en.png`, `board-notfound-ar.png`.

### F5. Minor (AR): feed job location stays in English inside the app
- **Page:** `/ar/jobs/<id>` (head card) and the `/ar/jobs` list.
- **Expected:** the board shows "الرياض، السعودية". After Apply, the app shows the copied raw text "Riyadh, Saudi Arabia". On the narrow card it wraps as "Riyadh, Saudi · Waha Pay (sample) / Arabia" and "· Waha Pay (sample) / Riyadh, Saudi Arabia", with the separator stranded at the start of the line.
- **Related on the board:** jobs with a country but no city (e.g. Lucid Motors) show raw "Saudi Arabia" in the Arabic UI, where the country label "السعودية" exists in config.
- **Screenshots:** `test-results/smoke/job-prepare-ar.png`, `jobs-browse-card-ar.png`.

### F6. Minor (both languages, test mode only): sample jobs' apply URL opens the app itself
- **Page:** send sheet on a sample feed job.
- **Expected:** idea.md says sample apply URLs "point back to the board".
- **Actual:** the URL is `#`, so "Open the company site" opens a new tab on `/ar/jobs/<id>#` (the same job page). The in-app source line also shows a "الإعلان الأصلي" link to `#`. The board detail correctly hides its own link for non-http URLs.
- **Screenshot:** `test-results/smoke/send-site-b-ar.png` (the tab opened was the app).

Not a finding: after a client-side navigation from the board to a detail page, `document` has no `meta[name=robots]`. The server HTML for the detail page does have `noindex, nofollow`, and that is what crawlers read.

## Proposed additions to `scripts/smoke.mjs`

1. **Apply intent path:** on the board detail, tap Apply while signed out and check the sign-up page with the cookie, then complete sign-in and onboarding through "Continue to this job". This would have caught F1, since the console-error check is already there.
2. **Mixed-language check on public pages:** on `/en/*`, flag visible text nodes that are Arabic outside `[lang=ar]` or `[dir=rtl]`. Run it on the not-found page (F4) by visiting `/[lang]/board/00000000-0000-0000-0000-000000000000`.
3. **Entity residue check:** fail when the page text matches `/&(amp|lt|gt|quot|#\d+);?/` (F2).

## Housekeeping

- Test users created in the main dev database by the apply runs were deleted through Account. The users from `bidi.mjs` and from the smoke run remain.
- The isolated copy is still in the session scratchpad (`wcopy/`) and can be deleted.
- No app source code was edited.

## Re-run after fixes (3 Dec, main dev server :3000, real feed data, iPhone 13)

Script: `test-results/2026-12-03-public-job-board/retake.mjs`. I applied as a new user to a fresh board job ("Pharmacist", Ninja, Yanbu) in each language, then deleted the account. Retaken in `test-results/smoke/`: `board-*`, `board-filtered-*`, `board-empty-filtered-*`, `board-yanbu-ar`, `board-detail-*`, `board-notfound-*`, `board-desktop-*`, `job-prepare-*`, `jobs-browse-card-*`, `send-site-a-*` (shot 400 ms after the sheet opened), `send-site-sent-*`. Every page: right direction, no sideways scroll, Plex only, no console errors.

| Item | AR | EN | Note |
|---|---|---|---|
| F1 console error on sign-up with intent | Pass | Pass | No console errors in the whole run |
| F2 `&amp` in titles | Pass | Pass | Only after re-running `feed:fetch`. Older rows are fixed on the next fetch |
| F3 graduate hint | Partial | Partial | "LCPA Team Leader" is gone after a refetch. "Car Salesman" is still tagged, from its description |
| F4 / S4 not-found | Pass | Pass | Back + "تفاصيل الوظيفة" / "Job details" + Sign in, one language |
| F5 / S2 locations | Partial | Pass | Board: "Ninja · Yanbu، السعودية" (`board-yanbu-ar.png`). **In the app (job head and Jobs list) it is still "Yanbu, Saudi Arabia" in English** (`job-prepare-ar.png`, `jobs-browse-card-ar.png`). Not checked in this re-run: a listed city (Riyadh) inside the app |
| F6 sample apply URL | Not re-run | Not re-run | The re-run used a real job, which opened `apply.workable.com` correctly |
| M1 title alignment | Pass | Pass | No `dir` on titles. In AR the right edges of title and meta line match (299/299) |
| M2 Prepare in sticky bar | Pass | Pass | Button at y 494 (AR) / 519 (EN), above the tab bar (y 609 of 664). No spark mark |
| M3 toast | Pass | Pass | One line, ends at y 517, above the sticky bar at y 526, no overlap |
| M4 source link row | Pass | Pass | Own row, 44 px tall, no dangling "·" |
| S3 meter | Pass | Pass | 5 of 5 left fills the bar 100%. `aria-valuenow` 5, `aria-valuetext` "باقي 5 من 5" |
| S5 no Word chips in step A | Pass | Pass | Step A has 0 chips, step B has them. The CTA and its note fit on screen (`send-site-a-en.png`) |
| S6 desktop logo | Pass | Pass | Logo visible at 1280 px (`board-desktop-*.png`) |

Still open: the Arabic in-app location for cities outside the list (S2 leftover), and the minor F3 heuristic case.

## Follow-ups (4 Dec)

Done on the same branch after the hand-off:
- **Copy through `t()`:** the board, job detail, not-found page, public header, intent banner and Apply button now use `translator(lang)` instead of ternaries. Public pages stay gender-neutral (no address form is passed).
- **F3 graduate hint:** no change to the logic. The flagged jobs ("Car Salesman", "Material Flow Engineer", "Frontend Software Engineer", "Field Sales Representative") all say "0–2 years" or "fresh graduates" in their own description, so the hint is right by its definition. A unit test records the Car Salesman case.
- **No headline or summary from the model:** the tailoring schema, prompt and mock no longer ask for them, since the Harvard CV leaves them out. `ResumeDocument` keeps both as optional fields so older packs still load.
- **Board count:** the "all jobs" total uses a count query (`countFeedJobs`) instead of loading a page of rows.
- **Not-found status:** a malformed board id now gets a real 404 from Proxy, with the same not-found screen. A well-formed id that matches no job still returns 200 with `noindex`: once Next streams the page the status is fixed, and checking the database in Proxy is not worth it for this.
- **Onboarding resume:** `/onboard` without a step (after Apply or sign-in) resumes where the candidate left off (address, then CV, then "Check your details") instead of the first step. Checked in the browser.

Checks: 108/108 tests, typecheck clean, lint 0 errors, smoke 30/30.
