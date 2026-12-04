# Round 2: hiring contact finder + email from the candidate's inbox

Round folder: `docs/loop/2026-12-04-hiring-contact-email/` · branch `feat/hiring-contact-email` · 4 Dec 2026.
The direction is settled (ROADMAP next step 1, PROJECT_HISTORY 21 Nov and 3 Dec). This file scopes how it ships.

## Problem

A fresh graduate who has a tailored CV and letter for a board job can only apply through the employer's portal. Those portals get far more applicants than any other channel. The second route Rafay decided on 3 Dec, a short personal email to someone who can hire, is shown in the app as "coming soon". The plan, the paywall and the send sheet all promise it.

Evidence in the code:

- `src/app/[lang]/(app)/jobs/[id]/job-client.tsx` lines 311–321: the "Email the hiring manager" option is `disabled`, tagged "Soon", and the CTA is disabled when `method === "email"`.
- `src/app/[lang]/(app)/plans/page.tsx` lines 56 and 71 sell "3 emails" (Free) and "60 emails" (Max) "(coming soon)". `src/lib/plan-limits.ts` says "Email limits apply once emailing hiring managers is built."
- **Conflict:** `markSent` in `src/lib/app/service.ts` line 198 throws `LimitReached` for `method === "email"` on any non-Max plan. That makes email Max-only, but the plans page promises Free users 3 emails. See **Needs Rafay 1**.
- `applications.method` already has `"email"`, and `applicationStatus` already has `"reply"`. The data model expects this feature but has nothing behind it.
- `Board` in `src/lib/feed/types.ts` has no company website. Firecrawl has no site to crawl for board jobs.
- Nothing exists yet for contacts, suppression, opt-out, mail connections or token encryption. Account export and delete (`exportData`, `deleteAccount`) know nothing about outreach.

Round 1 leftovers (F5 Arabic location inside the app, F3 graduate heuristic) are minor and stay out of this round.

## The flow the candidate gets (all options share it)

Prepared job → **Send application** → sheet → **Email someone who's hiring** → "Looking for published contacts…" → up to 3 contacts, each with name or role, the address, and "Published on: <page>" → pick one → English draft (subject + 80–120 words, editable, word counter, a fixed opt-out line under it) → **Send from my inbox** (the one tap) → toast → Applications shows "Sent by email". A reminder comes after 5 working days, and the candidate taps **They replied** when they get an answer.

Copy never says "we find you a job" or "we apply for you". The candidate sends; the app finds published addresses and drafts.

## Three options

### Option A: all of round 2 in one PR

- **Candidate sees:** the full flow above, sending through real Gmail (`gmail.send`) or Outlook (`Mail.Send`) after a one-time "Connect your inbox".
- **Size:** L (about 8 working days). Contact finder about 1.5 days, guardrails and data 1.5, draft 1, sheet UI 1, Gmail OAuth and MIME with attachments 1.5, Outlook 1, follow-up 0.5.
- **Risk:** high. The PR is too big to review well. Its real-send half cannot be tested until Rafay has Google and Microsoft OAuth apps. Google verification for a sensitive scope can take months; an unverified app shows a warning screen and is capped at 100 new users ([Google: unverified apps](https://support.google.com/cloud/answer/7454865)). So half the PR would merge untested.
- **Touches:** everything listed in options B and C.

### Option B: split in two. 2a builds the finder, draft and guardrails with a mock sender; 2b adds the real Gmail and Outlook senders (recommended)

- **2a, this PR. The candidate sees** the full flow in test mode and on the hosted test site. "Connect your inbox" connects a **mock** mailbox, and "Send from my inbox" goes into a mock outbox with a clear "Test mode: not really sent" note. In production, the email option stays "coming soon" until a real sender is configured (the factory returns none), so nothing half-built reaches real users.
- **2b, next PR:** Google and Microsoft OAuth connect and disconnect, `GmailSender` and `OutlookSender`, MIME with the two Word files attached, token revoke on disconnect and on account delete. It plugs into the interfaces 2a defines.
- **Size:** 2a is M (about 4–5 days). 2b is M (about 3 days).
- **Risk:** medium. The riskiest assumption is tested first: does Firecrawl find published hiring contacts for our 37 employers at an acceptable credit cost? Every fixed rule is enforced on the server from day one: opt-out line, caps, suppression, 90-day purge, EU/UK drop. Rafay can set up the OAuth apps and start Google verification while 2a is reviewed.
- **Touches (2a):** see "Recommendation" below.

### Option C: hand-off to the phone's mail app (no OAuth at all)

- **Candidate sees:** the same finder and draft. "Send" then opens `mailto:` (or a Gmail or Outlook web compose link) with the recipient, subject and body filled in. The candidate attaches the Word files, taps Send in their own mail app, comes back and confirms "Did you send it?", as with site apply.
- **Size:** M (about 4 days). It ships to production without any OAuth app.
- **Risk:** high on the fixed rules. We cannot guarantee the opt-out link stays in the email (the candidate can delete it in the mail app). Caps count only what the candidate confirms. There are no attachments (attaching a .docx from Files on a phone is fiddly). It also departs from Rafay's decided `gmail.send` / `Mail.Send` route. Useful as an interim only if Rafay wants email live before Google verification: **Needs Rafay 6**.
- **Touches:** as in B, minus `mail_connections`, token encryption and `MailSender`.

## Recommendation

**Option B, PR 2a now.** It is the largest slice that can be fully built and tested without any of Rafay's keys. It proves the uncertain part (finding published contacts) before money goes into OAuth verification. The interfaces mean 2b adds two classes and two OAuth routes and changes no product logic. Option A cannot be tested end to end in one PR. Option C weakens the opt-out and cap rules, which are fixed.

### 2a: data model (new migration `drizzle/0003_outreach.sql`)

| Table | Columns | Notes |
|---|---|---|
| `contacts` | `id`, `email` (lower-cased, unique), `email_hash`, `name?`, `role?`, `kind` enum `person \| role_inbox`, `company`, `domain`, `source_url`, `source_kind` enum `job_post \| company_site`, `found_at`, `last_seen_at`, `last_used_at?` | Shared across candidates, so a company is crawled once and the per-recipient cap works. Holds third-party business addresses only. The nightly cron deletes rows with no use in 90 days (`coalesce(last_used_at, found_at) < now − 90d`). |
| `contact_lookups` | `id`, `domain` (or job host), `ran_at`, `finder` (`posting \| firecrawl \| mock`), `credits`, `found` (int) | 30-day cache per company, plus a credit log. No personal data. |
| `outreach_emails` | `id`, `user_id` (cascade), `job_id` (cascade), `contact_id` (set null), `recipient_email`, `recipient_hash`, `subject`, `body`, `warnings` jsonb, `status` enum `draft \| sent \| failed`, `sender` (`mock \| gmail \| outlook`), `provider_message_id?`, `opt_out_token` (random, unique), `sent_at?`, `follow_up_due_at?`, `replied_at?`, `created_at` | One per job (`unique(job_id)`). Caps count `status = sent`. The recipient address is kept as part of the candidate's own sent record and goes when the account is deleted. |
| `suppressions` | `email_hash` (PK, SHA-256 of the normalised address), `reason` enum `opt_out \| bounce \| manual`, `created_at` | Platform-wide. Stores a hash only: we never keep the address of someone who asked us to stop. |
| `mail_connections` | `id`, `user_id` (cascade), `provider` enum `mock \| google \| microsoft`, `account_email`, `token_enc` (AES-256-GCM: iv, tag and ciphertext as one base64 string), `scope`, `created_at`, `revoked_at?` | 2a writes `mock` rows only, but the sealing helper (`src/lib/crypto/seal.ts`, key from `MAIL_TOKEN_KEY`, 32 bytes base64) is built and unit-tested now. Tokens are never in exports or logs. |

`applications` is unchanged. A mock or real send calls the existing `markSent(..., "email")`, so Applications and its follow-up flow keep working.

### 2a: interfaces (`src/lib/outreach/`)

```ts
// finder.ts
export interface FoundContact { email: string; name?: string; role?: string; kind: "person" | "role_inbox"; sourceUrl: string; sourceKind: "job_post" | "company_site" }
export interface ContactFinder {
  readonly name: "posting" | "firecrawl" | "mock";
  find(input: { company: string; site: string | null; jobUrl: string | null; jobText: string }): Promise<{ contacts: FoundContact[]; credits: number }>;
}
// sender.ts
export interface OutgoingEmail { from: { name: string; address: string }; to: string; subject: string; text: string; attachments: { filename: string; contentType: string; data: Uint8Array }[] }
export interface MailSender {
  readonly name: "mock" | "gmail" | "outlook";
  send(connection: MailConnection, email: OutgoingEmail): Promise<{ providerMessageId: string }>;
}
```

- `PostingContactFinder` is free and always runs first. It takes addresses written in the job text the app already stores.
- `FirecrawlContactFinder` runs only if the posting gave no person contact. It makes 1 `map` call on the company site, filtered with careers, jobs, team, about and contact, then `scrape`s at most 3 pages as markdown and pulls out addresses with a regex. No JSON or LLM extraction (that costs about 5 credits a page). The budget is at most 4 credits per lookup, at Firecrawl's listed 1 credit per page and per map call ([Firecrawl pricing](https://www.firecrawl.dev/pricing), [billing docs](https://docs.firecrawl.dev/billing)).
- `MockContactFinder` returns fixed contacts on `*.example` domains.
- `getContactFinder(env)` and `getMailSender(env)` follow `getBillingProvider`: `CONTACT_FINDER=firecrawl|mock` (firecrawl by default when `FIRECRAWL_API_KEY` is set), `MAIL_SENDER=mock|gmail|outlook`. **Mock is allowed only when `isTestMode()`.** In production with no sender configured, the email option stays "coming soon".
- `filter.ts` is deterministic and runs on every finder's output:
  - Keep an address only if it appears verbatim in the fetched text. Never build, guess or pattern an address.
  - Its domain must match the company site, the job-post host or the employer's ATS page.
  - Drop `noreply`, `privacy`, `legal`, `press`, `support`, `investor`, `info` and `sales` inboxes. Keep `careers`, `jobs`, `talent`, `recruit*` and `hr` as `role_inbox`, the published careers@ fallback.
  - Drop EU and UK ccTLDs (`.uk`, `.de`, `.fr` … EEA list), employers marked `outreach: false`, and suppressed hashes.
  - Rank people with hiring titles first, then role inboxes. Return at most 3.
- `draft.ts` adds a new task, `write_outreach_email` (in `TaskName`, the prompt in `src/lib/tailoring/prompts.ts`, a mock in `src/lib/llm/mock.ts`). It returns `{ subject, paragraphs }` and is grounded in the profile and the pack's job analysis. Guards reuse `numbersIn` and `profileCorpus` from `assemble.ts` and flag the word count outside 80–120. The **server appends** the sign-off (the candidate's name) and a fixed opt-out line with `/{en}/optout/<token>`. The candidate cannot edit or remove it. Plain text only: no HTML, images or tracking pixels.

### 2a: config

`src/lib/plan-limits.ts` gets an `OUTREACH_RULES` constant next to `PLAN_LIMITS`, so no number lives in a component:

`{ dailyNew: 10, perRecipientCandidates: 3, perRecipientWindowDays: 30, contactTtlDays: 90, lookupCacheDays: 30, lookupsPerDay: 10, maxScrapePages: 3, followUpWorkingDays: 5, draftWords: [80, 120] }`.

The monthly cap stays `PLAN_LIMITS[plan].emails`. Days and months use Riyadh time (`monthStart` in `usage.ts`, plus a `dayStart`). Working days skip Friday and Saturday, or Saturday and Sunday when the job is in the UAE.

### 2a: what it touches

- `src/lib/db/schema.ts`, a new migration, and `src/lib/feed/types.ts` plus `boards.ts`: an optional `site` and `outreach` on each `Board`, copied to `feed_jobs.company_site` on fetch.
- New `src/lib/outreach/` (finder, firecrawl, mock, filter, draft, sender, mock-sender, caps, store) and `src/lib/crypto/seal.ts`.
- `src/lib/app/service.ts`:
  - `findContacts`, `draftOutreach`, `saveOutreachDraft`, `sendOutreach` (checks caps → `MailSender.send` → `markSent(..., "email")`), `optOut`, `markReplied`.
  - `markSent` stops hard-blocking Free and checks `PLAN_LIMITS.emails` instead.
  - `exportData` adds `outreach` and `mailConnections` (provider and address only).
- `src/app/[lang]/actions.ts`: new actions for the steps above.
- `job-client.tsx`: the email option and new sheet steps (finding, pick a contact, draft, connect a mock inbox, send).
- `applications/page.tsx`: the email method label, the working-day reminder, and a "They replied" button that sets `status = reply`.
- New public `src/app/[lang]/optout/[token]/page.tsx`: `noindex`, gender-neutral, a confirm button (POST, so link scanners can't opt someone out).
- `src/app/api/cron/feed/route.ts` also runs the 90-day contact purge.
- `plans/page.tsx` drops "(coming soon)" only when a sender is configured.
- `.env.example`: `FIRECRAWL_API_KEY`, `CONTACT_FINDER`, `MAIL_SENDER`, `MAIL_TOKEN_KEY`.
- Unit tests and `scripts/smoke.mjs`.

## Acceptance criteria (2a; each true at `/ar` and `/en`, 390 px wide, test mode with mock finder, model and sender)

1. On a prepared job, the email option in the send sheet is active. Tapping it shows a "looking for published contacts" state, then up to 3 contacts with name or role, the address and a "Published on" link (new tab). A company with no published contact shows an empty state that points to "Apply on the company site". Addresses and URLs display LTR inside RTL pages, there is no sideways scroll, and every tap target is at least 44 px.
2. Unit tests prove contacts come only from fetched text:
   - an address not present verbatim in the job text or a scraped page is never stored;
   - EU/UK ccTLD, `outreach: false` employers, suppressed and `noreply`/`info` addresses are dropped;
   - a Firecrawl lookup makes at most 1 map and 3 scrapes and is reused for the same company within 30 days.
3. The draft is in English with a visible word counter. A number or skill not in the profile shows as a warning, as with the cover letter. The sent message (mock outbox) is plain text, has no image or tracking pixel, and ends with the server-added opt-out line and URL even if the candidate edited the body.
4. Nothing goes out until the candidate taps "Send from my inbox". The server refuses, with a clear message in both languages:
   - the monthly `PLAN_LIMITS.emails` used up (paywall sheet);
   - 10 emails already sent today (Riyadh day);
   - a recipient already emailed by 3 other candidates in the last 30 days;
   - a suppressed recipient.
   A unit test covers each refusal.
5. `/ar/optout/<token>` and `/en/optout/<token>` show a `noindex`, gender-neutral page with one confirm button. After confirming, the address's hash is in `suppressions`, its `contacts` row is gone, and any later send to it is refused. A bad token shows a neutral not-found.
6. After a mock send, Applications shows the job as sent by email, with a follow-up reminder 5 working days later and a "They replied" button that sets the status to Replied. The data export includes the outreach emails and the mail connection without any token. Deleting the account removes them. A fixed-clock unit test shows the cron deleting contacts unused for 90 days.

## Out of scope for 2a

- Real Gmail and Outlook OAuth, `GmailSender` and `OutlookSender`, Word attachments in the real email, and token revoke at the provider: all in **2b**.
- Reading replies or bounces (needs restricted scopes and CASA, deferred 23 Nov). The candidate marks replies.
- Auto follow-up emails. Only the reminder exists.
- Nightly or batch contact suggestions (dropped 3 Dec). The finder runs only when the candidate picks a job's email option.
- LinkedIn, Apollo, HarvestAPI, BlitzAPI contact search, address guessing, or Firecrawl `search` and `extract`/JSON modes.
- Firecrawl for pasted (manual) jobs that have no known company site: they get posting-text contacts only.
- Round 1 leftovers (F5, F3), WhatsApp, Arabic-language emails.

## Needs Rafay

1. **Free plan and email.** The plans page and `PLAN_LIMITS` give Free 3 emails a month; `markSent` makes email Max-only. The proposed build reads `PLAN_LIMITS.emails` everywhere, so making it Max-only later means setting `free.emails = 0`. Which one?
2. **Firecrawl account and budget.** Which plan to buy, and is the proposed cap right: at most 4 credits per lookup, a 30-day company cache, and 10 lookups a day per candidate? Firecrawl's plan figures differ between sources, so check the live page. You add `FIRECRAWL_API_KEY`.
3. **Company websites and the EU/UK rule.** Confirm a `site` for each of the 37 employers. Mark which ones get `outreach: false` because the published contacts would be EU or UK staff (candidates: Deliveroo, Delivery Hero, Roland Berger).
4. **OAuth apps for 2b. Start now, because they take time:**
   - A Google Cloud OAuth client with the `gmail.send` scope, and a verification request. Until it's verified, users see a warning screen and the app is capped at 100 users, which is enough for the 10–20 person pilot.
   - A Microsoft Entra app (delegated `Mail.Send`, work and personal accounts, publisher verification).
   - `MAIL_TOKEN_KEY` in Vercel.
5. **Footer wording.** The fixed opt-out line names Wadhifa as the tool used. The exact wording, and whether the email may say it was drafted with Wadhifa, belongs to the parked lawyer question on outreach consent. Proposed placeholder: "Don't want emails from candidates using Wadhifa? <link>".
6. **Interim send.** If you want email live for real users before Google verification, option C's mail-app hand-off could ship as a stopgap. It cannot guarantee the opt-out line stays in, so it is not recommended without your say-so.

## Sources

- [Firecrawl pricing](https://www.firecrawl.dev/pricing) and [Firecrawl billing docs](https://docs.firecrawl.dev/billing): 1 credit per scraped page and per map call; JSON extraction costs extra.
- [Google Cloud Help: Unverified apps](https://support.google.com/cloud/answer/7454865): unverified apps using sensitive scopes show a warning and are capped at 100 new users; verification can take a long time.

## Rafay's answers (4 Dec 2026)

1. **Split:** two PRs. 2a now (contact finder, draft, caps, suppression, opt-out page, mock sender, encrypted connection table); 2b later adds the real Gmail and Outlook senders.
2. **Free plan and email:** Free keeps its 3 emails a month, as the plans page says. `markSent` must stop treating email as Max-only and read `PLAN_LIMITS.emails` instead.
3. **Firecrawl budget:** at most 4 credits per lookup (1 map + 3 scrapes), a 30-day cache per company, at most 10 lookups a day per candidate. All in config. The free scan of the posting text runs first.
4. **EU/UK:** Deliveroo, Delivery Hero and Roland Berger get `outreach: false`. The per-address EU/UK drop still applies to every company.

Still open, not blocking 2a: company `site` values for the other employers (filled from public data in the build, for Rafay to confirm in the PR), the OAuth app setup for 2b, the opt-out footer wording for the lawyer. No mail-app stopgap.
