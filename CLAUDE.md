@AGENTS.md

# Wadhifa (وظيفة): rules for every session and agent

Read `README.md` for the stack and layout. These are the product and design decisions that the code alone does not tell you.

Project history (goal, every decision with dates, what's built, legal status) and the plan with next steps are loaded below. Read them before starting work, and update both when Rafay makes a new decision or a step ships.

@docs/PROJECT_HISTORY.md
@docs/ROADMAP.md

## Product

- Candidate-side tool for GCC job seekers, starting with fresh graduates. The AI prepares, the candidate approves: **every send is one tap by the candidate**, email included. No automatic applying.
- Documents (resume, cover letter) are in English for private sector jobs. The UI is Arabic first, in Saudi dialect, with standard spelling (وظائف, not وظايف).
- The model may only choose, order and reword facts from the candidate's own CV. Never add a fact, number or skill that is not in the profile.
- Outreach (later) uses only published or web-crawled contacts. PDPL (Saudi) and GDPR apply: data export and delete must keep working.
- Plans: Free and a paid tier, limited by packs and outreach emails. Prices and limits live in config, never in components. Payment is on the web only (Paddle now).
- Website only, no native app, built mobile-first.

## Design

- Arabic is the default (`/ar`, `dir="rtl"`); English at `/en` (`dir="ltr"`). Every screen must work in both.
- One typeface everywhere: **IBM Plex Sans Arabic**, also for Latin text. No second font.
- Direction comes from SVG icons that mirror with `dir` (`Icon` in `src/components/icon.tsx`, class `.ico-dir`). Never use `‹ ›` or arrow characters as UI arrows.
- Use logical CSS (`margin-inline-start`, `inset-inline-end`, `text-align: start`), not left/right.
- Phone first: design at 390px wide, with thumb-reach actions and no sideways scrolling.
- The look is our own: colourful, soft gradients, a cloudy dawn-sky background, tokens in `src/app/globals.css`. Do not copy another product's branding or layout.
- Copy goes through `t(en, ar, arFeminine)`. The app asks the form of address (أنتَ/أنتِ) at onboarding; public pages stay gender-neutral.

## Working

- Branch from `main`, open a PR, never merge without Rafay's say-so.
- Before a PR: `npm test`, `npm run typecheck`, `npm run lint`, and with the dev server running, `npm run smoke`.
- Product loop agents and how to run them: `.claude/agents/README.md`. Local setup: `docs/local-setup.md`.
