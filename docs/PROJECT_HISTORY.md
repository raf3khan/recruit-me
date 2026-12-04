# Project history

The story of Wadhifa (وظيفة) so far: what we are building, every decision Rafay has made and when, and where the code stands. Read this before starting work so you don't re-ask settled questions. The plan and next steps are in [ROADMAP.md](ROADMAP.md). The fixed rules are in [CLAUDE.md](../CLAUDE.md).

Last updated: 4 Dec 2026.

## The goal

A candidate-side job application assistant for GCC job seekers, starting with fresh graduates. The candidate builds one profile; the AI prepares a tailored English resume and cover letter for each job, plus (on the paid plan) a short personal email to someone who can hire. The candidate sends each one with a single tap. Employers and recruiters may come much later.

Core promise (since 3 Dec 2026): "Pick a job, and your tailored CV and letter are ready in a tap." The first promise, "Your applications are ready when you wake up.", assumed nightly preparation, which Rafay dropped on 3 Dec so paid services run only when the candidate applies.

The original ask (Nov 19) was a fully automated job board where a scheduled AI applies for people. Research showed no portal lets a third party apply automatically and that recruitment licensing makes it risky, so the direction became **"AI prepares, candidate approves with one tap"**.

## Who is building it

- Rafay, solo, no registered company yet. Founder-side legal questions are parked for a lawyer.
- Develops on a Mac, repo at `~/code/recruit-me`, Node 22 (Homebrew). Setup notes in [local-setup.md](local-setup.md).
- Uses Claude in a claude.ai project for research and threads, and Claude Code locally for building.

## Timeline of decisions

### 19–20 Nov 2026: feasibility and spec

- **Portal research:** no portal gives a solo founder an apply API. Jadarat needs the candidate's own Nafath login; LinkedIn and Indeed ban bots; Bayt, GulfTalent, Naukrigulf have no public API. Greenhouse and Lever job lists are public. Never store portal, Nafath or email passwords.
- **Legal research:** biggest risk is MHRSD recruitment licensing (Art. 30); unlicensed recruitment apps were fined SAR 200,000 in Sept 2026. Stay a candidate-controlled tool: no employer fees, no employer matching, copy never says "we find you a job" or "we apply for you". PDPL applies (consent per purpose, Arabic privacy notice, SDAIA registration, prefer Saudi-region storage).
- **Spec decisions (Rafay, 20 Nov):**
  - Target fresh graduates.
  - Documents in English only, private sector focus. UI in Saudi dialect Arabic.
  - No email auto-send in the MVP: every send is a tap until a lawyer says otherwise.
  - Saudi-hosted AI model preferred (see AI model below).
  - Freemium later. Closed pilot of 10–20 people first.
  - Company: incorporate abroad (UAE free zone or Delaware) as a global AI company with a Saudi niche, rather than a Saudi entity first. Legal questions parked for a lawyer.

### 21 Nov 2026: GCC scope and outreach (spec v2)

- **All six GCC countries from launch.**
- **Email outreach** to people who can hire (founders, team leads, talent acquisition) at startups and larger firms, like Backdoor AI (US/India) but our own product: GCC companies, Arabic UI, fresh graduates, stricter send rule.
- Contacts **only if published and found by web crawl** (company sites via Firecrawl, job posts, careers@ fallback). No guessed emails, no LinkedIn scraping, no Apollo or contact databases.
- Draft 80–120 words in English, tap to send from the candidate's own Gmail/Outlook. Caps: 10 new emails a day per candidate; max 3 candidates per recipient per 30 days; platform-wide suppression list; opt-out link in every email; no tracking pixels; delete unused contacts after 90 days.
- **Follow-ups:** a reminder by default in the MVP; opt-in auto follow-up (text approved with the first email) only once reply detection and the lawyer's opinion exist.
- **WhatsApp:** Rafay dislikes it. Out of the MVP; at most click-to-chat for startups later.
- Gmail: sending needs only `gmail.send` (sensitive, no paid audit). Reading replies needs restricted scopes and Google's yearly CASA assessment, so for now the candidate marks "they replied". **CASA deferred (23 Nov)** until the pilot shows outreach works.
- PDPL (Saudi), Qatar PDPPL and Oman PDPL require consent for marketing email; our position is that a one-to-one job enquiry is not marketing. Lawyer to confirm. GDPR may apply; drop EU/UK contacts in the MVP.
- Firecrawl test (job hunt for a sample CV): BlitzAPI job search works for postings; Apollo's terms forbid product use; HarvestAPI scrapes LinkedIn, so not used.

### 21 Nov 2026: tailoring built (plan step 2)

- Next.js + TypeScript app with the tailoring pipeline, merged as PR #1. The model only **chooses, orders and rewords** profile facts; deterministic guards in `src/lib/tailoring/assemble.ts` drop anything invented.

### 22 Nov 2026: design, language, payments, platform

- **Look:** chat-first like Backdoor (daily matches, tailored docs per job, tap to send, free vs paid) but our own design, never Backdoor's branding. Colourful, soft gradients, cloudy dawn-sky background.
- **One typeface:** IBM Plex Sans Arabic for everything, Latin text included.
- **Bilingual:** Arabic default (`/ar`, RTL), English at `/en` (LTR). All arrows and icons follow direction; use SVG icons mirrored by `dir`, never `‹ ›` glyphs (they bidi-mirror and point the wrong way).
- **Addressing:** the app asks once at onboarding (أنتَ/أنتِ, changeable in Account); public pages stay gender-neutral. Standard spelling: وظائف, not وظايف.
- **Arabic copy:** a copy sheet with voice rules lives at https://claude.ai/artifact/XYZizbVRgXP5zgKifwaqg4. Still proposed, not decided: light neutral Saudi dialect, Western digits 0–9, tool names in Latin letters. Plan: a native Saudi reviewer checks the copy. Known issue: وظيفة is also the everyday word for "job".
- **Payments:** Paddle now (merchant of record, handles VAT, accepts individuals). Tap later (mada, STC Pay) once a company exists. Billing sits behind a swappable `BillingProvider`; prices in config; pay on the web only. Paddle bills GCC buyers in USD; mada-only cards may fail. Paddle domain review needs a live site with pricing, Terms, Privacy and Refund pages.
- **Platform:** website only, no native app, built mobile-first for phones.

### 22–24 Nov 2026: working app and test site

- PRs #2 (Paddle + policy pages), #3 (full app), #4 merged 23 Nov. PR #5 added a test mode.
- Hosted test site: https://wadhifa-rouge.vercel.app (Vercel project `wadhifa`, Neon free Postgres, `TEST_MODE=on` shows sign-in codes and uses mock billing). Never set `TEST_MODE` on the real site. GitHub auto-deploy is not connected; redeploy with `vercel deploy --prod` from `main`.
- Database hosting (recommended, not confirmed): Neon free (Frankfurt) now; Saudi-region Postgres later if the PDPL localisation draft passes.

### 22 Nov – 2 Dec 2026: pricing

- 22 Nov: first idea was Free + Pro 49 SAR + a 3-month pass.
- 23 Nov: Rafay chose **two tiers only, Free and Max at $13/month**, limited by packs and outreach emails. (Cost model: a pack costs ~$0.005 on Haiku, ~$0.10 on Sonnet; an outreach email ~$0.02; $13 breaks even at ~18 paid users with 10 free per paid.)
- **2 Dec, confirmed:** Free = 5 packs + 3 outreach emails a month. Max = $13/month, 100 packs + 60 outreach emails a month. Now in code (`src/lib/plan-limits.ts`; the stored plan id is still `plus`).
- Never charge a fee tied to getting hired; sell it as a software subscription. Prices are VAT-inclusive.

### 2 Dec 2026: end-to-end test and agents

- Full phone-viewport run in Arabic and English passed; 7 bugs fixed in PR #6 (merged).
- PR #7 (merged): this `CLAUDE.md`, the product loop agents in `.claude/agents/` (ideator, designer, tester, reviewer), the `/product-loop` skill, `npm run smoke`, and the local setup doc. Plus → Max rename with the new limits.
- Rafay moved development to his Mac with Claude Code.

### 3 Dec 2026: public job board and pay-per-apply (round 1 of 2)

- **Paid services run only on apply (Rafay, 3 Dec).** The model, Firecrawl and BlitzAPI run only when the candidate chooses to apply for a specific job. The nightly run only fetches free public boards. This **replaces** nightly pack preparation and nightly outreach suggestions from the 21 Nov spec and the 2 Dec roadmap.
- **The flow (Rafay, 3 Dec):** review the job board (public, before sign-in) → sign in → add your own details → generate a Harvard-format, ATS-friendly CV plus cover letter → send through the job's own application page, **or** run Firecrawl to find the published contact emails of hiring or relevant managers, draft an email and send it with a tap.
- **Feed sources (Rafay, 3 Dec):** the public Greenhouse, Lever, Ashby, Workable and SmartRecruiters boards of GCC employers. Research and the seed list of 37 employers are in `docs/loop/2026-12-03-public-job-board/sources.md`. Gaps: big Saudi employers on SuccessFactors/Taleo, and few boards in Qatar, Kuwait, Bahrain and Oman.
- **Board legal handling until a lawyer reviews it (Rafay, 3 Dec):** the public board shows the full job description with the employer's name and a link to the original posting, and board pages are `noindex`.
- **Board order (Rafay, 3 Dec):** graduate-friendly jobs come first, newest first within each group; senior roles follow and nothing is hidden.
- **Round split:** round 1 (this PR) is the public board, the apply flow and the Harvard CV. Round 2 is the Firecrawl contact finder and the email draft and send from Gmail or Outlook.
- **Harvard CV:** A4, Times New Roman 11pt, one column, no tables or text boxes; sections Education, Experience, Projects, Leadership & Activities, Skills & Interests; no headline or summary. The page font rule (IBM Plex only) covers the app, not the downloaded CV.

### 4 Dec 2026: email someone who can hire (round 2a of 2)

- **Two PRs (Rafay, 4 Dec):** 2a builds the contact finder, the email draft, the caps, the suppression list, the opt-out page, a mock sender and an encrypted inbox-connection table. 2b adds real sending from Gmail (`gmail.send`) and Outlook (`Mail.Send`).
- **Free keeps 3 emails a month (Rafay, 4 Dec);** email is no longer Max-only. Max stays at 60.
- **Firecrawl budget (Rafay, 4 Dec):** at most 4 credits per lookup (1 map + 3 scrapes), each company's lookup is reused for 30 days, and each candidate gets 10 lookups a day. The job post is read first for free; the paid lookup runs only if the post names no person.
- **No outreach to EU/UK employers (Rafay, 4 Dec):** Deliveroo, Delivery Hero and Roland Berger are marked `outreach: false`, and EU/UK addresses are dropped.
- Contacts are keyed by the employer's website (set per board in `src/lib/feed/boards.ts`), or by company name when there is none. In test mode the mock finder only offers made-up `<company>.example` addresses.
- The opt-out footer wording is a placeholder for the lawyer.
- Each sent email leaves a small record with no address or user id (token, hashes, masked address) so the recipient's opt-out link keeps working, and the 3-candidates cap still counts, after the candidate deletes their account. Outside test mode the opt-out link is built only from `APP_URL`; without it the email option stays off.
- Open for Rafay: the draft check flags numbers but not skills in free text; the design-system options are in `docs/loop/2026-12-04-hiring-contact-email/design-system-options.md`.

## AI model

- HUMAIN/ALLaM has no live developer API (checked Nov 2026). ALLaM on Amazon Bedrock and Microsoft Foundry is announced, not live; AWS Saudi region due Dec 2026. Recheck then.
- For now: Claude behind the `LlmProvider` interface (`src/lib/llm`). Free users get Haiku, paid users get Sonnet (`src/lib/tier.ts`). A Saudi-hosted model is one new provider class.
- Rafay wants a low-cost model for public use, paywalled past a usage limit.
- Without `ANTHROPIC_API_KEY` the app runs a mock model. **Real tailoring has not been tested yet.**

## Legal status (unresolved, parked for a lawyer)

- MHRSD recruitment licensing: does a candidate-only tool need a licence? Staying candidate-side helps.
- Founder setup questions (residency and labour rules) for the lawyer.
- Company: UAE free zone or Delaware, or a cheap US LLC (Wyoming/New Mexico) after selling as an individual on Paddle. A foreign company does not remove PDPL, Saudi VAT from the first sale, or the MHRSD question.
- PDPL: SDAIA registration, DPO, Arabic privacy notice, safeguards for AI APIs abroad.
- Outreach: does a candidate's job email count as advertising under Saudi PDPL Art. 25, Qatar PDPPL Art. 22, Oman PDPL Art. 22?
- Public job board (added 3 Dec): does republishing employers' job ads change the MHRSD recruitment or job-advertising question? Do the Greenhouse, Lever, Ashby, Workable and SmartRecruiters terms allow showing the full description (now full text, employer name, link to the original, `noindex`)? Job ads sometimes name a recruiter or give their email: closed jobs are deleted after 30 days, but the lawyer should know.
- Terms/Privacy/Refund pages are drafts with `[LEGAL_*]` placeholders.

## What's built (on `main`)

- Phone sign-in with a one-time code (codes shown on screen in dev/test mode; no real SMS provider yet).
- Onboarding: form of address, CV (paste text or sample CV), check, job preferences.
- Public job board at `/board` (before sign-in, `noindex`): GCC jobs from 37 employers' public ATS boards, fetched nightly by a Vercel cron (`/api/cron/feed`, needs `CRON_SECRET`), graduate-friendly jobs listed first, country, city and graduate filters, and a link to the original. Apply keeps the job through sign-in and onboarding, then copies it into the candidate's jobs.
- Jobs: add a job from the board or by pasting, sample jobs, prepare a pack (Harvard-format tailored resume + editable cover letter + tips), Word download (A4, Times New Roman), send sheet (job site opens the employer's page, then asks "did you submit it?"; Word; email "coming soon"), mark as sent.
- Email someone who can hire (round 2a): after preparing a pack, find a published contact (job post first, then a Firecrawl lookup of the company site), draft an 80–120 word English email from the profile, edit it, and send with a tap. Caps: monthly plan limit, 10 a day, 3 candidates per recipient per 30 days, suppression list, opt-out page at `/opt-out/<token>`, contacts deleted after 90 days unused. Sending is a test-mode mock until round 2b.
- Applications with status and a follow-up reminder (5 working days for email, 5 days otherwise), and "They replied" for emails.
- Plans: Free and Max with server-enforced monthly pack limits (Riyadh month); Paddle checkout behind `BillingProvider`, mock billing without keys.
- Account: data export (JSON) and delete (PDPL).
- Draft Terms, Privacy and Refund pages.
- Tests: unit tests (vitest), typecheck, lint, `npm run smoke` (Playwright, iPhone 13, Arabic and English).

## Not built yet

- Daily matches against the candidate's preferences (the board is there; no personal matching or alerts yet). Nightly pack preparation is dropped (3 Dec decision).
- Real email sending (round 2b): Gmail and Outlook OAuth, token storage with `MAIL_TOKEN_KEY`. Until then the email option shows only where a sender exists (test mode).
- Real SMS provider, CV upload (PDF/Word), Paddle live keys, assistant chat (placeholder), a landing page (`/` now opens the public board), legal operator names.
- Smoke test in CI.

## Links

- Product spec (v2, includes outreach and GCC legal notes): https://claude.ai/artifact/Ligi8tCmkNfD2XreUJPodJ
- Legal checklist: https://claude.ai/artifact/78o4JJuvWvJfQ9RpUSzPEe
- Portal integration research: https://claude.ai/artifact/C8W6Apt4NzFcJ7TRhA3VFW
- HUMAIN/ALLaM model research: https://claude.ai/artifact/95qmsLxgRy4pXf8JWUrfFm
- Arabic copy sheet and voice rules: https://claude.ai/artifact/XYZizbVRgXP5zgKifwaqg4
- Design preview (Backdoor-style, our own look): https://claude.ai/artifact/LjhfbiNJL3b5SQCMp21Pwm
- Test site: https://wadhifa-rouge.vercel.app

These links open in Rafay's claude.ai account; Claude Code cannot read them. Ask Rafay to paste a section if you need it.
