# Round brief from Rafay (3 Dec 2026)

## Decisions (settled, record them in PROJECT_HISTORY.md and ROADMAP.md)

1. **Paid services run only when the candidate chooses to apply for a specific job.** No paid call (LLM tailoring, Firecrawl, BlitzAPI) in a nightly run or to browse. The nightly run only fetches free public job boards. This replaces the earlier plan of preparing packs nightly ("ready when you wake up") and suggesting 5–10 outreach companies a night.
2. **The flow is:**
   1. Review the job board (public, before sign-in).
   2. Sign in.
   3. Add your own details (profile/CV).
   4. Generate a **Harvard-format, ATS-friendly CV** plus a cover letter for that job.
   5. Then either **send it through the job's application portal** (open the employer's apply page; the candidate submits), **or** run Firecrawl to find the hiring manager's or a relevant manager's published contact email, draft an email, and send it with a tap.
3. **Job feed sources:** public Greenhouse, Lever, Ashby, Workable and SmartRecruiters boards of GCC employers (see `sources.md`). Seed list in config.

4. **(Answered 3 Dec, after the ideator's question.)** Until a lawyer reviews it, the public board shows the full job description with the employer's name and a link to the original posting, and board pages are `noindex`. Revisit indexing and full text with the lawyer before public launch.

Unchanged: every send is one tap by the candidate; contacts only if published/web-crawled; no LinkedIn/Indeed scraping; plan limits on packs and outreach emails.

## Round split

- **Round 1 (this round): public job board + apply flow.** Feed adapters for the five systems, a shared feed-jobs store, the nightly fetch (free only), a public job board at `/ar/jobs`-style public route browsable before sign-in with filters (country/city, graduate-friendly), job detail, "Apply" that takes the visitor through sign-in → details → pack generation for that job, the Harvard-format ATS-friendly CV template, and "Apply on the company site" opening the job's apply URL.
- **Round 2 (next): contact finder + email.** Firecrawl contact lookup on demand for one job, draft, send from Gmail/Outlook with a tap.
