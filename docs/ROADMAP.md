# Roadmap

The plan Rafay agreed in Nov 2026, where each step stands, and what to build next. Background and decisions: [PROJECT_HISTORY.md](PROJECT_HISTORY.md).

Last updated: 4 Dec 2026.

## The original plan

| Step | What | Status |
|---|---|---|
| 1 | Feasibility and spec: portals, legal, AI model, product shape | Done 21 Nov 2026. Legal questions parked for a lawyer. |
| 2 | Resume and cover letter tailoring | Done. PR #1, merged 23 Nov 2026. Not yet tested with a real API key. |
| 3 | Job feed and scheduled preparer ("submitter") | Feed done in round 1 (3 Dec 2026): public board from GCC employers' ATS boards, fetched nightly. The scheduled preparer is dropped: paid services run only when the candidate applies. |
| 4 | RTL-first candidate app | Done for the core flow. PRs #3–#7. Arabic default, English at `/en`, phone-first. |

Step 3 was first imagined as an AI that applies automatically. Research ruled that out (portal terms, recruitment licensing), so it became: find matching jobs nightly, prepare packs, queue them each morning. On 3 Dec Rafay changed it again: the nightly run only fetches free public boards, and the model and Firecrawl run only when the candidate chooses a job. The flow is board → sign in → add details → Harvard CV and letter → send on the job's site, or find a published contact with Firecrawl and email them with a tap.

## Next steps (in order, updated 4 Dec 2026)

1. **Round 2b: real sending.** Round 2a (4 Dec) built the contact finder, draft, caps, suppression, opt-out and a mock sender. 2b connects Gmail (`gmail.send`) and Outlook (`Mail.Send`) with OAuth, stores tokens sealed with `MAIL_TOKEN_KEY`, and sends for real. Rafay sets up the Google and Microsoft apps and the keys (`FIRECRAWL_API_KEY`, `MAIL_TOKEN_KEY`, `APP_URL`). The lawyer reviews the opt-out footer.
2. **Real tailoring test.** Put `ANTHROPIC_API_KEY` in `.env.local`, run real tailoring on 3–5 real CVs and board jobs (Haiku for Free, Sonnet for Max), check the fact guards, the Harvard layout and the Arabic tips, and tune the prompts in `src/lib/tailoring/prompts.ts`.
3. **Feed coverage.** More GCC employers (Saudi giants on SuccessFactors/Taleo need another route; Qatar, Kuwait, Bahrain, Oman are thin), and optionally a "jobs like your preferences" sort on the board. Still free sources only.
4. **Phone smoke test in CI.** Run `npm run smoke` (iPhone 13, Arabic and English, now including the board) on every PR in GitHub Actions.

Deploying round 1: set `CRON_SECRET` in Vercel, then `vercel deploy --prod` from `main`.

## Before a public launch

- Real SMS provider for sign-in codes.
- CV upload (PDF and Word).
- Public landing page (`/` currently opens the job board).
- Lawyer's view on the public board: the MHRSD job-advertising question, the ATS terms for showing full descriptions (now full text with employer name and link, `noindex`), and recruiter names inside job ads.
- Assistant chat (currently a placeholder).
- Paddle live keys and domain review; legal operator name in Terms; lawyer review of Terms, Privacy and Refund pages.
- Production Postgres (`DATABASE_URL`), ideally a Saudi region later.
- Native Saudi reviewer for the Arabic copy; decide the still-open voice rules (digits, dialect level).
- Lawyer's opinion on MHRSD licensing, founder setup and outreach consent. Company setup, SDAIA registration, e-store registration before charging.

## Later

- Opt-in auto follow-up (needs reply detection, Google CASA and the lawyer's opinion).
- Saudi-hosted model (ALLaM on Bedrock/Foundry in a Saudi region) once it is live; recheck from Dec 2026.
- Tap payments (mada, STC Pay) after a company exists.
- Arabic-language documents, more templates, interview prep.
- Pilot: 10–20 fresh graduates, free, with written consent. Pilot metrics are in the spec.

## How to build each step

Use the product loop: `/product-loop <topic>` runs ideate, design, build, test, design check, review and fix, and stops at a PR. See [.claude/agents/README.md](../.claude/agents/README.md). Branch from `main`, open a PR, and never merge without Rafay's say-so.
