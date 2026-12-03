# Roadmap

The plan Rafay agreed in Nov 2026, where each step stands, and what to build next. Background and decisions: [PROJECT_HISTORY.md](PROJECT_HISTORY.md).

Last updated: 2 Dec 2026.

## The original plan

| Step | What | Status |
|---|---|---|
| 1 | Feasibility and spec: portals, legal, AI model, product shape | Done 21 Nov 2026. Legal questions parked for a lawyer. |
| 2 | Resume and cover letter tailoring | Done. PR #1, merged 23 Nov 2026. Not yet tested with a real API key. |
| 3 | Job feed and scheduled preparer ("submitter") | Not started. The candidate still sends every application with a tap. |
| 4 | RTL-first candidate app | Done for the core flow. PRs #3–#7. Arabic default, English at `/en`, phone-first. |

Step 3 was first imagined as an AI that applies automatically. Research ruled that out (portal terms, recruitment licensing), so it is now: find matching jobs nightly, prepare packs, and queue them for the candidate to send each morning.

## Next steps (in order, from the 2 Dec end-to-end test)

1. **Real tailoring test.** Put `ANTHROPIC_API_KEY` in `.env.local`, run real tailoring on 3–5 real CVs and job ads (Haiku for Free, Sonnet for Max), check the fact guards and the Arabic tips, and tune the prompts in `src/lib/tailoring/prompts.ts`.
2. **Job feed (step 3).** Job sources (public Greenhouse/Lever boards of GCC employers, Firecrawl/BlitzAPI postings, pasted links, apply-by-email jobs), dedupe and filter, daily matches against the candidate's preferences, a nightly run that prepares packs within the plan limit, and a morning queue with tap to send. No LinkedIn or Indeed scraping.
3. **Email outreach for Max.** 5–10 suggested GCC companies a night plus companies the candidate adds; one published contact per company (company site via Firecrawl, job post, or careers@ fallback); 80–120 word English draft grounded in the profile; send from the candidate's Gmail (`gmail.send`) or Outlook (`Mail.Send`) with a tap; follow-up reminder after 5 working days; candidate marks replies. Enforce the caps, suppression list, opt-out page and 90-day deletion from the spec. Monthly email limits are already in `src/lib/plan-limits.ts`.
4. **Phone smoke test in CI.** Run `npm run smoke` (iPhone 13, Arabic and English) on every PR in GitHub Actions.

## Before a public launch

- Real SMS provider for sign-in codes.
- CV upload (PDF and Word).
- Public landing page (`/` currently goes straight to sign-up).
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
