# Test report: round 2a, email someone who can hire

Branch `feat/hiring-contact-email`, commit `9cbe7f1`, 4 Dec 2026. Dev server at `http://localhost:3000` in test mode (mock contact finder, mock model, mock mail sender, no `ANTHROPIC_API_KEY`, no `FIRECRAWL_API_KEY`). iPhone 13 viewport (390 x 844).

## Summary

| Step | Result |
|---|---|
| `npm test` | **Passed**: 133/133 tests in 7 files, including 22 in `tests/outreach.test.ts` |
| `npm run typecheck` | **Passed**, no errors |
| `npm run lint` | **Passed**: 0 errors, 7 warnings (all in last round's `test-results/` scripts and `tests/billing.test.ts`, none in this round's code) |
| `npm run smoke` | **Passed**: 30/30 pages clean (ar + en). The smoke script does not cover the email flow yet (see "Smoke script proposal" below). |
| Acceptance walk-through | 3 runs: Arabic masculine, English, Arabic feminine. 6/6 criteria pass in both languages, with some parts checked only by unit tests (marked below). **0 blockers, 1 major, 9 minor.** |

Scripts and logs: `test-results/2026-12-04-hiring-contact-email/` (`lib.mjs`, `walk.mjs` with `LANG_RUN=ar|en`, `feminine.mjs`, `walk-ar.log`, `walk-en.log`, `walk-ar-f.log`, `export-ar.json`, `export-en.json`). Screenshots: `test-results/smoke/`, named as in design.md section 6, plus a few extras.

All screenshots taken on the dev server show the Next.js dev indicator ("N" / "Cache disabled" pill) in the bottom corner. It covers part of the sticky button in some shots. It only appears in development and is not a product bug.

## Criteria

| # | Criterion | AR | EN |
|---|---|---|---|
| 1 | Email option active on a prepared job; finding state; up to 3 contacts with name/role, address and a "Published on" link in a new tab; empty state pointing to the company site; addresses LTR; no sideways scroll; 44px targets | **Pass** (mock finds 2 contacts, Sara and careers@, because press@ is filtered out). Links use `target=_blank rel="noopener noreferrer"`. `.addr` is `direction: ltr`. Overflow 0. No target under 44px in any sheet step. Minor findings m1, m2, m3. | **Pass**, same results |
| 2 | Unit tests: only verbatim addresses; EU/UK, outreach-off, suppressed, noreply/info dropped; at most 1 map + 3 scrapes; 30-day reuse | **Pass (unit tests only)**: `extractContacts` (5 tests), `Firecrawl finder budget` (3), `findContacts reuses a company's lookup for 30 days`, `offers nothing for employers with outreach off` | same |
| 3 | English draft with a word counter; number or skill not in the profile flagged; sent text is plain text, no image or pixel, ends with the server-added opt-out line even after edits | **Pass**. Counter shows "97 كلمة · الأفضل من 80 إلى 120". Adding "7 years … 40 people" and saving shows the warnbox "numbers not in your profile (7, 40)". The sent text (E6) is plain text, has no `<img>` or `<a>`, and ends with the sign-off, `--` and the opt-out URL. | **Pass** (95 → 106 words, same warning, same footer) |
| 4 | Nothing goes out before "Send from my inbox"; server refuses monthly limit (paywall), 10/day, recipient at 3 candidates, suppressed, with a clear message in both languages | **Pass** in the UI for the monthly limit (Free, after 3 sends: paywall "استخدمت كل إيميلاتك هالشهر." and Max for 60 emails) and for a suppressed recipient ("صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختر جهة ثانية.", no toast, nothing sent). Connecting the inbox returned to the draft and did not send (0 toasts). The daily cap and the 3-candidates cap are **unit tests only** (`refuses the 11th email in one Riyadh day`, `refuses a recipient 3 other candidates emailed in 30 days`). | **Pass**, same coverage |
| 5 | `/ar/opt-out/<token>` and `/en/opt-out/<token>`: noindex, gender-neutral, one confirm button; after confirming the hash is suppressed, the contact is gone, later sends refused; bad token gives a neutral not-found | **Pass**. `robots: noindex, nofollow`, neutral copy, one button, focus moves to "تم الإيقاف", revisiting shows the done state. A later send to the same address is refused. After opting out, the contact list for that company shows only careers@, so the contact is gone. A malformed token (`abc`) returns **404** with "هالرابط ما يشتغل". Minor m4: a well-formed unknown token returns 200. | **Pass** (token page viewed in both languages and confirmed in each run's own language) |
| 6 | Applications shows sent by email, a 5-working-day reminder and "They replied" → Replied; export has outreach and connection, no token; delete removes them; fixed-clock purge test | **Pass with gaps.** The row shows the tag "بالإيميل · Sara Al-Harbi" and a "وصلني رد" button. Tapping it set the status to "وصل رد", the replies counter went 0 → 1 and the button disappeared. The export has `outreachEmails` (4) and `mailConnections` (1, provider and address only, no key containing "token"). **Not walked:** the reminder can't show up in the UI without waiting 5 working days, because it uses server time. It is covered by unit tests (`counts working days without the Gulf weekend`, `needsFollowUp`). Account delete and the 90-day purge are **unit tests only** (`exports outreach and the inbox without any token; delete removes them`, `deletes contacts nobody used for 90 days`). Minor m5. | **Pass with the same gaps** |

Extra checks the caller asked for:

- **Outreach off.** Delivery Hero (ar) and Deliveroo (en) are on the board. The email option is disabled, tagged "مو متاح" / "Not available", with the sub-line "ما نوفّر الإيميل لهالشركة. قدّم من موقعهم." Roland Berger is also on the board but was not walked.
- **Pasted job without a company.** Shows the "none found" state with a "Download Word files" button, since the job has no URL. See m3.
- **Account inbox card.** Shows the test address, "بريد تجريبي" and "افصل البريد". Disconnecting changes it to "مو متصل. توصّله أول مرة ترسل فيها إيميل." / "Gmail وOutlook قريباً."
- **Plans.** "(coming soon)" is gone from the email lines in both languages.
- **Feminine Arabic run.** E1: "اختاري", "أرسلي إيميل", "وأنتِ ترسلينه", "دوّري على جهة تواصل". E3: "لمين ترسلين؟", "جهّزي المسودة". E4: "توصّلينه", "عدّلي اللي تبين", "احفظي المسودة", "أرسلي من بريدي". E5: "وصّلي بريدك", "ترسلين من عنوانك أنتِ". Account: "توصّلينه … ترسلين". All correct.
- **Every page in all runs.** `dir` is correct (rtl/ltr), there is no sideways scroll (overflow 0, no element past the viewport), only IBM Plex Sans Arabic is used, there are no arrow glyphs, and there are no console errors or 5xx responses (`PROBLEMS []` in all three runs). The only "«»" are Arabic quotation marks around «وصلني رد» in the Applications footer, as the design specifies.

## Findings

### Major

**M1. In test mode the mock finder makes up addresses on real employers' domains** (both languages, job page → email → contacts)
- Steps: board → Tamara (or Foodics, Mozn) → Apply → prepare → Send → Email → Find a contact.
- Expected (idea.md, "MockContactFinder returns fixed contacts on `*.example` domains"; product rule "never guess an address"): mock contacts only on `.example` domains.
- Actual: `MockContactFinder` (`src/lib/outreach/finders.ts`) builds its fake careers page on the real host, so the app shows, stores and "sends" to `sara.alharbi@tamara.co`, `sara.alharbi@foodics.com`, `sara.alharbi@mozn.sa`, `careers@tamara.co`. These rows go into the shared `contacts` table, the outreach records and the export. "Published on tamara.co/careers" links to a real page that does not contain the address. With the mock sender nothing goes out today. But if the hosted test site later runs with `CONTACT_FINDER=mock` and a real sender (2b), a real email would go to an invented address at a real company. It also shows testers a made-up "published" contact at a real employer.
- Expected fix: the mock should use `mockSiteFor(company)` (the `.example` host) even when the board has a real `site`.
- Screenshots: `email-contacts-ar.png`, `email-contacts-en.png`, `email-draft-ar.png`, `job-sent-email-ar.png`.

### Minor

**m1. A `.example` domain wraps mid-word** (both languages, E3 contacts, Account inbox, Applications)
- `.addr` uses `overflow-wrap: anywhere`, so addresses break inside a word even when a break at `@` or `.` would fit: "careers@wahapaysample.ex / ample" (`email-careers-only-ar.png`), "noura.example@ex / ample.com" (`account-inbox-en.png`). Expected: break at `@` or `.` first, for example by inserting `<wbr>` after `@` and `.`, or using `overflow-wrap: break-word`. No sideways scroll results.

**m2. The source link is trimmed inside the host name** (en and ar, E3)
- Expected (design E3): ellipsis "in the middle of the path only".
- Actual: `hostPath()` cuts at 20 + 10 characters: "najdlogisticssample.…le/careers". Screenshot `email-careers-only-en.png`.

**m3. "None found" and the E1 title read badly for jobs with no company** (both languages)
- Actual: "الشركة غير مذكورة ما نشرت إيميل توظيف نقدر نستخدمه. التقديم من موقعهم خيار ممتاز." / "Company not stated hasn't published a hiring email … Applying on their site is a great option." The sheet title reads "إرسال لـ الشركة غير مذكورة" / "Send to Company not stated". The body also suggests applying "on their site" when the job has no site; the button correctly offers Word.
- Expected: a neutral line when the company is unknown, for example "This job doesn't name a company, so there's no published email to use." Screenshots `email-none-ar.png`, `email-none-en.png`, `email-limit-free-ar.png`.

**m4. A well-formed but unknown opt-out token returns HTTP 200** (both languages)
- `/ar/opt-out/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` shows the neutral "This link doesn't work" card but returns status 200. Design E8 says HTTP 404. Malformed tokens (`abc`) do return 404, through `src/proxy.ts`. Screenshot `optout-bad-wellformed-ar.png`.

**m5. The data export leaves out part of what is stored for outreach** (both languages, `/api/account/export`)
- `outreachEmails` entries hold `jobId, to, subject, body, status, sender, sentAt, createdAt`. They leave out the recipient name and role, warnings, `followUpDueAt`, `repliedAt` and the source the address was found on. For PDPL access, the export should include everything stored about the candidate's own records (minus the token). See `export-ar.json`.

**m6. A refusal message from the draft step stays on the contact step** (both languages)
- Steps: open a draft to a suppressed address → Send → error shows (correct) → tap Back.
- Actual: the contact list (now careers@ only) still shows "صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختر جهة ثانية." above "جهّز المسودة", even though no suppressed contact is listed. Expected: clear the error on step change. Screenshots `email-careers-only-ar.png`, `email-careers-only-en.png`.

**m7. The "The email you sent" summary is 26px tall** (both languages, job page E6)
- `details.card > summary` measures 319x26, below 44px. Pre-existing small targets on the same page (header back 38px, Resume/Letter tabs 31px, "Word file" 35px) and on Applications (status select 36px, "Update" 35px) are not from this round. The opt-out page uses the shared header and legal links (lang button 33px, legal links 22px).

**m8. A contact found before a parser change keeps its bad name for 30 days** (data, not code path)
- For tamara.co, the contact row in the dev DB has `name = null` and `role = "Sara Al-Harbi, Talent Acquisition Lead"`. So E3 shows it as one bold line, the draft opens with "Dear Hiring Team," and Applications shows the whole string. Fresh lookups (foodics.com, mozn.sa, `.example`) split it correctly ("Sara Al-Harbi" / "Talent Acquisition Lead", "Dear Sara,"). The 30-day lookup cache stops a fixed parser from correcting rows that already exist. Low impact. Screenshots `email-contacts-ar.png`, `applications-email-ar.png`.

**m9. English copy and design drift** (en)
- "Looking for published emails on Foodics's pages…": the design string gives "{company}'s", which reads awkwardly with names ending in s. Something like "on the Foodics pages" would read better.
- The footer differs from the design placeholder. Actual: "I found your address published at <url>. This is a one-off email about one job. To not receive emails from Wadhifa users again: <link>". Design: "Don't want emails from candidates using Wadhifa? <link>". The sign-off is "Kind regards," instead of "Best regards,". This may be deliberate, since the footer is waiting on the lawyer, but it should be recorded in the PR.

Not a bug, noted: the mock draft says "I have applied for the … role" before the candidate has applied anywhere. This is mock text only, but check that the real prompt in `src/lib/tailoring/prompts.ts` doesn't produce that claim.

## Screenshots (test-results/smoke/)

Design names: `email-option-{ar,en}`, `email-off-{ar,en}`, `email-finding-{ar,en}`, `email-contacts-{ar,en}`, `email-careers-only-{ar,en}`, `email-none-{ar,en}`, `email-draft-{ar,en}`, `email-draft-foot-{ar,en}`, `email-connect-{ar,en}`, `email-limit-free-{ar,en}`, `email-sent-toast-{ar,en}`, `job-sent-email-{ar,en}`, `applications-email-{ar,en}`, `optout-{ar,en}`, `optout-done-{ar,en}`, `optout-bad-{ar,en}`, `account-inbox-{ar,en}`, `email-draft-ar-f`, `email-connect-ar-f`.
Extras: `email-draft-warn-{ar,en}`, `email-suppressed-{ar,en}`, `applications-replied-{ar,en}`, `account-inbox-disconnected-{ar,en}`, `optout-bad-wellformed-{ar,en}`, `optout-{en-from-ar,ar-from-en}-run`, `email-option-ar-f`.

The careers-only state cannot happen with the mock finder alone, because it always returns Sara plus careers@. It was produced by opting out Sara's address and looking again.

## Not run

- Real Firecrawl, real model and real Gmail/Outlook: no keys. Out of scope for 2a.
- The follow-up reminder in Applications: it needs 5 working days of server time, and the embedded dev DB can't be edited from outside while the server runs. Covered by unit tests only.
- Daily 10-send cap, daily 10-lookup cap, 3-candidates-per-recipient cap, account delete cascade, 90-day purge: unit tests only (all pass).

## Test data left in the dev DB

The opted-out addresses `sara.alharbi@wahapaysample.example` and `sara.alharbi@najdlogisticssample.example` are now suppressed. Sent mock emails to `sara.alharbi@{tamara.co, foodics.com, rimalanalyticssample.example, danaretailsample.example}` count toward the 3-candidates cap for 30 days.

## Smoke script proposal (`scripts/smoke.mjs`)

The smoke run passed but never opens the email flow, so none of this round's screens are checked automatically. Proposed additions:

1. After onboarding, prepare one sample board job, open Send → Email → Find a contact → pick → draft → connect test inbox → send. Run the existing page checks (dir, overflow, font, glyphs, console, 5xx) on each sheet step, and fail if an address on the contacts step is not on a `.example` domain in test mode. That would have caught M1.
2. A tap-target check: any visible `button`, `a[href]`, `summary`, `label.option` or `select` under 44px on the pages the smoke run visits, reported as a warning list. That would catch m7 and the older 35–38px controls.
3. Open `/{lang}/opt-out/<token from the sent text>`. Assert `meta[name=robots]` has `noindex`, then assert a malformed token and an unknown well-formed token both return 404 (m4).
4. Before screenshots, hide the Next.js dev indicator (`nextjs-portal { display: none }`) so it does not cover sticky buttons.

## Re-run after fixes (4 Dec 2026, uncommitted working tree on 9cbe7f1, hot-reloaded dev server)

What was re-run:
- `npx vitest run tests/outreach.test.ts`: 26/26 passed. The builder changed this file, so I re-ran it. I did not re-run the full suite, typecheck, lint or smoke, because none of them had failed.
- `walk.mjs` with `RERUN=1` for `ar` and `en`, using companies not looked up before. AR: SOUM → Lucid Motors (opt-out target) → Ninja. EN: Ghobash Group → ADIA (opt-out target) → Ninja.
- A new probe, `probe-samehost.mjs`, which found the regression in R1.

Logs: `test-results/2026-12-04-hiring-contact-email/rerun-{ar,en}.log` and `probe-samehost-en.log`. Screenshots were overwritten under the same names in `test-results/smoke/`, plus new `rerun-samehost-{najd,rimal,infinite}-en.png`.

| Finding | AR | EN | Evidence |
|---|---|---|---|
| M1 mock addresses on real domains | **Fixed** | **Fixed** | Every offered address and "Published on" link is on `.example`: `sara.alharbi@soum.example`, `careers@soum.example`, `soum.example/careers`; `…@ghobashgroup.example`; ADIA, Lucid Motors and Ninja as well. Sent text and export also use `.example`. But see R1 for a new problem this fix introduced. |
| m1 address wrapping | **Partly fixed** | **Not fixed, and now worse in one place** | Account still breaks "noura.example@ex / ample.com" (`account-inbox-en.png`). On the contacts step, `overflow-wrap: break-word` no longer lets the address shrink, so in EN the careers row ("careers@ghobashgroup.example" plus the "Careers inbox" tag) is wider than the sheet. The tag and the card's end border are cut off at the screen edge (`email-contacts-en.png`; `facts.wide` reports `LABEL.option`). Page overflow is still 0 because the sheet clips it. See R2. |
| m2 "Published on" host cut | **Fixed** | **Fixed** | "soum.example/careers", "ghobashgroup.example/careers" shown in full. |
| m3 job without a company | **Partly fixed** | **Partly fixed** | None-found text is now "إعلان الوظيفة ما فيه إيميل توظيف نقدر نستخدمه. ملفات الوورد جاهزة تقدّم فيها بنفسك." / "The job post has no hiring email we can use. The Word files are ready for you to apply yourself." (good). The sheet title on step A still reads "إرسال لـ الشركة غير مذكورة" / "Send to Company not stated" (`email-limit-free-{ar,en}.png`). |
| m5 export fields | **Fixed, with a gap** | **Fixed, with a gap** | Each outreach email now has `toName`, `toRole`, `foundOn` and `warnings`. But for an email whose recipient later opted out, all three are `null`, because they are read from the `contacts` row that the opt-out deletes (`export-{ar,en}.json`, Lucid Motors and ADIA rows). See R3. |
| m6 error kept after Back | **Not fixed** | **Not fixed** | Path: E1 "Open the draft" (a saved draft) → Send → suppressed error → Back. The careers-only list still shows "صاحب هالعنوان طلب…" / "This address asked not to get candidate emails…" (`email-careers-only-{ar,en}.png`). In this path `found` is null, so Back calls `find()`, which does not clear `error`. `go()` clears it, but this path doesn't go through `go()`. |
| m7 "The email you sent" ≥44px | **Fixed** | **Fixed** | Summary measures 319x44. |
| m9 "Foodics's pages" | n/a (Arabic was fine) | **Fixed** | "Looking for emails published by Ghobash Group…" |
| m4, m8, footer wording, "Kind regards" | Not changed on purpose; not re-tested | | |

Unchanged and still passing in both re-runs:
- Direction is correct, nothing scrolls sideways, IBM Plex Sans Arabic is the only font, and there are no arrow glyphs.
- No console errors and no 5xx responses (`PROBLEMS []`).
- Free plan: the paywall appears after 3 sends.
- Outreach off: Delivery Hero and Deliveroo still show the option disabled.
- Opt-out confirm works, and the next send to that address is refused.
- "They replied" works; the inbox card and disconnect work; the export has no token.

### New findings from the re-run

**R1 (major, both languages): sample board jobs, and any employer without a known site, now share one lookup cache and contact list.**
- The fix moved the lookup and contact key to `hostOf(employer.site) ?? hostOf(job.url) ?? company`. All 5 sample board jobs have `applyUrl` on `example.com`, so they share the key `example.com`.
- Once one sample company has been looked up, every other sample company gets a cache hit and no contacts.
- Steps: new user → board → "Junior Operations Analyst · Najd Logistics (sample)" → Apply → prepare → Send → Email → Find a contact.
- Expected: Sara and careers@ at `najdlogisticssample.example`. Actual: "No published email found". The same happens for Rimal Analytics (sample). Infinite pl, which had no prior lookup on its host, still works. Screenshots: `rerun-samehost-najd-en.png`, `rerun-samehost-rimal-en.png`, `rerun-samehost-infinite-en.png`.
- Impact:
  - The sample jobs are the main way testers and the hosted test site walk this flow, and they are now broken.
  - In production, employers with no `site` on the same ATS host (for example the Ashby boards Echelon and Analog, or the Greenhouse boards BRKZ and Decima) would share one key, so their contact lists could mix. `draftOutreach` refuses a contact from another company, so nothing wrong could be sent, but the candidate would see another company's addresses.
- Expected fix: key by company when there's no employer site, for example `hostOf(employer.site) ?? company.toLowerCase()`.

**R2 (minor, EN mainly): the careers contact row overflows the sheet** (see m1 above). Expected: the row wraps inside the card, for example by breaking the address at `@`/`.` with `<wbr>`, or by putting the tag on its own line, while keeping `min-width: 0` shrinking.

**R3 (minor): the export loses recipient name, role and source after an opt-out.** The candidate's own sent record should keep its own copy of the name, role and source, or the export should say they were removed because the recipient opted out.

**R4 (minor, EN): the draft guard flags a number taken from the job title.** For "2027 ADIA Residency Program", the mock draft repeats the title, and the warnbox says "numbers not in your profile (2027)". Numbers in the job title and company name should be allowed.

Re-run status:
- Fixed: M1, m2, m7, m9.
- Partly fixed: m1, m3, m5.
- Not fixed: m6.
- New: 1 major (R1), 3 minor (R2–R4).
- Blockers: none.
