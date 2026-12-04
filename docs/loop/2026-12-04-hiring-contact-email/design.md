# Design: email someone who can hire (round 2, PR 2a)

Round `2026-12-04-hiring-contact-email` · branch `feat/hiring-contact-email` · scope: PR 2a from `idea.md` plus Rafay's answers of 4 Dec.
Designed for a 390 x 844 phone in Arabic (`/ar`, RTL) first. "Flips" notes say what changes in `/en` (LTR).

Ground rules this design keeps:

- One typeface (IBM Plex Sans Arabic) on every screen. The email itself is plain text; its font is the recipient's mail app.
- No new icons. Used: `mail`, `user`, `ext`, `lock`, `send`, `check`, `bell`, `back` (directional), `x`, `doc`, `spark`, `star`. No Gmail or Outlook logos: provider names are plain text, so we borrow no one's branding.
- No new colours. Four small CSS additions from existing tokens (section 4).
- Copy never says "we find you a job" or "we apply for you". The app finds **published** addresses and drafts; the candidate sends. The words "published" (منشور) and "your inbox" (بريدك) carry that.
- In-app copy uses `t(en, ar, arFeminine)`. The opt-out page is public and gender-neutral (verbal nouns, no imperatives).
- Addresses, URLs, names, job titles and companies are mixed-direction: always `<bdi>` (addresses and URLs also `dir="ltr"` with `overflow-wrap: anywhere` so a long address wraps instead of scrolling sideways).
- Numbers (3, 10, 60, 80 to 120, 5) come from `PLAN_LIMITS` and `OUTREACH_RULES`, never typed in a component. Copy below shows them filled in for readability.

Route note: the opt-out page is `/[lang]/opt-out/[token]` (hyphenated; this replaces `optout` in `idea.md`). The footer link in the English email points at `/en/opt-out/<token>`.

---

## 1. Screens and where they sit

| # | Screen | Where | Navigation |
|---|---|---|---|
| E1 | Send sheet, step A: choose method (email option live) | sheet on `/[lang]/jobs/[id]` | Existing sheet from the sticky "أرسل التقديم" button. Jobs tab highlighted. |
| E2 | Step B: finding a contact | same sheet | From E1 "دوّر على جهة تواصل". Back returns to E1. |
| E3 | Step C: pick a contact (found / careers@ only / none) | same sheet | After E2. Back returns to E1. |
| E4 | Step D: the draft | same sheet | From E3 "جهّز المسودة", or straight from E1 when a draft is saved. Back returns to E3. |
| E5 | Step E: connect your inbox | same sheet | From E4 "أرسل من بريدي" when no inbox is connected. Back returns to E4. |
| E6 | Job page after an email send | `/[lang]/jobs/[id]` | Existing page; adds a "the email you sent" card. |
| E7 | Applications: email rows, working-day reminder, "They replied" | `/[lang]/applications` | Existing tab. |
| E8 | Public opt-out page | `/[lang]/opt-out/[token]` and `/[lang]/opt-out` | New, public, outside the app shell, `noindex`. Reached only from the email footer link. |
| E9 | Account: "Your inbox" card, export and delete copy | `/[lang]/account` | Existing tab. |
| E10 | Plans and paywall copy | `/[lang]/plans`, Paywall sheet | Existing. |

All of E1 to E5 are steps of one sheet (one `role="dialog"`), swapping content like round 1's "Did you submit it?" step. The sheet never stacks a second sheet, except the existing Paywall.

Flow:

```
E1 choose ─ email ─▶ E2 finding ─┬─ found ──────▶ E3 pick ─▶ E4 draft ─┬─ inbox connected ─▶ tap "أرسل من بريدي" ─▶ toast, E6
   │                             ├─ careers@ only ▶ E3 (note)           └─ not connected ───▶ E5 connect ─▶ E4 (From filled) ─▶ tap send
   │                             └─ none ────────▶ E3 empty ─▶ "قدّم من موقع الشركة" (back to E1 with site selected)
   └─ saved draft exists ─────────────────────────────────────▶ E4
```

Connecting is never a send: after E5 the candidate is back on E4 and taps send themselves. The one tap that sends is always "أرسل من بريدي".

When the email option is live:

| Environment | E1 email option |
|---|---|
| `getMailSender()` returns a sender (2a: test mode with `MAIL_SENDER=mock`) | Live, as designed here. |
| Production with no sender (2a on the real site) | Exactly today's disabled "قريباً" option. Nothing else in this design shows. |
| Company has `outreach: false` | Disabled with its own reason (E1 states). |

---

## 2. Screens, wireframes and states

Wireframes are in reading order. In Arabic "start" is the right edge. Nothing here uses left/right.

### Shared: sheet head with back

Steps B to E add a back button before the title. Same row as `SheetHead`:

```
div (flex, gap 1rem, align center)
  button.icon-btn  <Icon back>   aria-label "رجوع"            (steps B–E only; mirrors in RTL)
  h2 (flex 1, tabIndex -1, gets focus on each step change)
  button.icon-btn  <Icon x>      aria-label "إغلاق"
```

`.icon-btn` is 2.4rem (38px). Bump to 2.75rem inside the sheet head (section 4) so both reach 44px.

Long steps (E3, E4) put the primary button in a `div.sheet-foot` that sticks to the bottom of the sheet's scroll area, so the action stays in thumb reach while the draft scrolls.

### E1. Step A: choose method

```
div.sheet role=dialog aria-label "إرسال"
  SheetHead  "إرسال لـ <bdi>Lucidya</bdi>" · x                                   (existing)
  p.muted.small "اختر طريقة الإرسال. ما يطلع شي إلا لما تأكد."                   (existing)
  button.option [site]  …                                                         (existing)
  button.option [word]  …                                                         (existing)
  button.option aria-pressed [email]
    span.oi <Icon mail>
    span (flex 1)
      b      "أرسل إيميل لأحد يقدر يوظّفك"
      small  "ندوّر على إيميلات منشورة ونكتب لك إيميل قصير بالإنجليزي، وأنت ترسله من بريدك."
      small  "باقي لك 2 من 3 إيميلات هالشهر"                     (allowance line, always shown)
  [site chips as round 1, site only]
  p.error / limit message (see states)
  button.btn.btn-cta.btn-block   (email selected)
    span.ic <Icon mail>  "دوّر على جهة تواصل"
  p.small.muted  "البحث ما ينقص من رصيد إيميلاتك، الإرسال بس."
```

The option order stays site, word, email. Default method stays `site` (or `word`). Email never preselects.

States:

| State | What shows |
|---|---|
| Live, emails left | As above. |
| Saved draft for this job | Email option sub reads "عندك مسودة جاهزة لـ <bdi>Sara Al-Harbi</bdi>". CTA reads "افتح المسودة" and goes straight to E4. |
| Monthly limit, Free | Option stays selectable. Tapping the CTA opens the existing Paywall with reason "استخدمت كل إيميلاتك هالشهر." and the email body copy (E10). No lookup runs. |
| Monthly limit, Max | Allowance line becomes `span.tag.warn` "خلصت إيميلاتك هالشهر. تتجدد أول الشهر." CTA disabled. |
| Daily send limit (10) | `span.tag.warn` "أرسلت 10 إيميلات اليوم، وهذا الحد اليومي. تقدر ترسل بكرة." CTA disabled. |
| Daily lookup limit (10) | Same pattern: "دوّرت على 10 شركات اليوم، وهذا الحد. جرّب بكرة." CTA disabled. A saved draft still opens. |
| Outreach off for this company (`outreach: false`) | Option `disabled aria-disabled`, `span.tag` "مو متاح", sub "ما نوفّر الإيميل لهالشركة. قدّم من موقعهم." Allowance line hidden. |
| Coming soon (no sender) | Today's disabled option, unchanged. |

Server checks every one of these again; the UI state is a courtesy.

### E2. Step B: finding a contact

```
head  back · h2 "ندوّر على جهة تواصل" · x
p role=status  "ندوّر على إيميلات منشورة في صفحات <bdi>Lucidya</bdi>…"
div.skeleton × 3   (height 4.5rem each, existing class; static under reduced motion)
p.small.muted  "نستخدم بس الإيميلات اللي نشرتها الشركة، وما نخمّن أي عنوان."
```

No button. Back cancels the request (the result is still cached server-side; the lookup counts once). Typical time is a few seconds; if the action errors: `p.error` "ما قدرنا نكمّل البحث. جرّب مرة ثانية." with a ghost "جرّب مرة ثانية" button. A cached result (same company within 30 days) skips straight to E3.

### E3. Step C: pick a contact

Found (1 to 3 contacts):

```
head  back · h2 "لمين ترسل؟" · x
fieldset.contacts   (legend = the h2 via aria-labelledby; radio group)
  div.contact  × up to 3
    label.option
      input type=radio name=contactId   (first one checked)
      span.oi  <Icon user> (person) | <Icon mail> (careers inbox)
      span (flex 1, min-width 0)
        b     <bdi>Sara Al-Harbi</bdi>  or role when no name, e.g. <bdi>Talent Acquisition</bdi>
        span.small.muted  <bdi>Talent Acquisition Lead</bdi>       (role, when a name exists)
        span.small  <bdi dir=ltr class=addr>sara.alharbi@lucidya.com</bdi>
      span.tag  "إيميل التوظيف"                                    (careers inbox only)
    a.btn-text.src  href=sourceUrl target=_blank rel="noopener noreferrer"
      <Icon ext> "منشور في " <bdi dir=ltr>lucidya.com/careers</bdi>
      span.sr-only "(يفتح في تبويب جديد)"
div.sheet-foot
  button.btn.btn-cta.btn-block  span.ic <Icon spark> "جهّز المسودة"
```

The source link sits outside the `label`, so it is its own 44px tap target and tapping it never selects the radio. The source text is host plus path, trimmed to about 32 characters with an ellipsis in the middle of the path only.

States:

| State | What shows |
|---|---|
| Found, named people | As above, hiring titles first (filter order). |
| Careers inbox only | One row with the `mail` icon and the tag, plus `div.reminder.intent` above the list: "ما لقينا اسم شخص منشور. هذا إيميل التوظيف اللي نشرته <bdi>Lucidya</bdi>." Same CTA. |
| None found | `div.empty` inside the sheet: `span.mark` (background `var(--sky)`, ink colour) with `<Icon mail>`, h3 "ما لقينا إيميل منشور", p.muted "<bdi>Lucidya</bdi> ما نشرت إيميل توظيف نقدر نستخدمه. التقديم من موقعهم خيار ممتاز." Foot: CTA `<Icon ext>` "قدّم من موقع الشركة" (returns to E1 with site selected; only when `jobUrl`), else ghost "حمّل ملفات وورد". |
| All found contacts at the 3-candidates cap or suppressed | Same empty state, body: "الإيميلات اللي لقيناها وصلتها رسائل كثيرة من باحثين هالشهر. جرّب موقع الشركة." (Never says which.) |
| Drafting (after CTA) | Button shows `.spin` and "نكتب الإيميل…"; then the sheet moves to E4. |
| Draft error | `p.error` "ما قدرنا نكتب المسودة. جرّب مرة ثانية." The CTA stays. |

### E4. Step D: the draft

```
head  back · h2 "إيميلك" · x
div.dev   (test mode only) "وضع الاختبار: الإيميل يروح لصندوق تجريبي وما ينرسل فعلياً."
dl.mail-meta  (small; two rows)
  dt "إلى"  dd <bdi>Sara Al-Harbi</bdi> · <bdi dir=ltr class=addr>sara.alharbi@lucidya.com</bdi>
  dt "من"   dd <bdi dir=ltr class=addr>you@…</bdi>  |  "بريدك، توصّله قبل الإرسال"   (not connected)
p.small.muted  "بالإنجليزي. عدّل اللي تبي، وما نضيف معلومة مو في ملفك."
div.warnbox  (when guards flagged something)
  b "راجع هالأشياء، مو موجودة في ملفك:"
  ul lang=en dir=ltr  <li>"3 years of experience"</li>
form.letter lang=en  (existing class: dir ltr, text-align left)
  label.field  span "Subject" (UI language, see copy)  input.input name=subject
  label.field  span "Message"  textarea.input name=body  (min-height 14rem, aria-describedby=wc)
  p#wc.small   "96 كلمة · الأفضل من 80 إلى 120"     → span.tag.warn when outside the range
  p            "Best regards,\nNoura Al-Qahtani"        (sign-off, read-only, server adds it)
  div.mail-fixed  (read-only, not a field)
    span.small.muted <Icon lock> "ينضاف لكل إيميل وما ينحذف." (UI language, dir follows page)
    p lang=en dir=ltr  "Don't want emails from candidates using Wadhifa? https://…/en/opt-out/…"
  div.chips  (static, not links)  "المرفقات:" <Icon doc> "السيرة (وورد)" <Icon doc> "الخطاب (وورد)"
div.sheet-foot
  div.row-btns
    button.btn.btn-ghost "احفظ المسودة"     ("انحفظ" status text after)
    button.btn.btn-cta (flex 1)  span.ic <Icon send>  "أرسل من بريدي"
  p.small.muted "ينرسل من بريدك، لهالشخص بس."
```

Body is one textarea (paragraphs separated by blank lines), simpler to edit on a phone than three. Plain text only. The footer and sign-off are rendered from the same server function that builds the sent text, so what the candidate sees is what goes out. The footer wording is the placeholder from `idea.md` until the lawyer settles it.

Word counter is not a blocker: outside 80 to 120 it turns `tag.warn` but send stays enabled. It counts only the body the candidate edits (not sign-off or footer).

States:

| State | What shows |
|---|---|
| Ready, inbox connected | As above with the From address. |
| Ready, not connected | From row reads "بريدك، توصّله قبل الإرسال". Send opens E5. |
| Edited, unsaved | Closing the sheet auto-saves (same as the letter today: `requestSubmit` on close). |
| Sending | Send button `.spin` "نرسل…"; both buttons disabled. |
| Monthly limit (raced) | Free: Paywall sheet. Max: `p.error` "خلصت إيميلاتك هالشهر. تتجدد أول الشهر." |
| Daily send limit | `p.error` "أرسلت 10 إيميلات اليوم، وهذا الحد اليومي. تقدر ترسل بكرة." |
| Recipient at 3-candidates cap | `p.error` "هالشخص وصلته إيميلات كثيرة من باحثين هالشهر. اختر جهة ثانية أو قدّم من الموقع." Back leads to E3. |
| Recipient suppressed | `p.error` "صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختر جهة ثانية." |
| Sender failed | `p.error` "ما انرسل، وما طلع شي. جرّب مرة ثانية." |
| Success | Sheet closes. `.toast` "انرسل لـ <bdi>Sara</bdi>، ونذكّرك بالمتابعة بعد 5 أيام عمل." In test mode the toast reads "وضع الاختبار: انحفظ في الصندوق التجريبي وما انرسل فعلياً." Sticky bar switches to the existing "شوفها في تقديماتي". |

Every `p.error` sits directly above `.sheet-foot` and has `role="alert"`.

### E5. Step E: connect your inbox

```
head  back · h2 "وصّل بريدك" · x
p.muted  "ترسل من عنوانك أنت، فالردود توصلك على طول. نطلب إذن الإرسال بس: ما نقرأ بريدك وما نشوف كلمة المرور."
button.option disabled aria-disabled  span.oi <Icon mail>  b "Gmail"    small "قريباً"   span.tag "قريباً"
button.option disabled aria-disabled  span.oi <Icon mail>  b "Outlook"  small "قريباً"   span.tag "قريباً"
button.option  (test mode only)        span.oi <Icon lock>  b "بريد تجريبي"  small "لوضع الاختبار بس"
p.error (on failure) "ما قدرنا نوصّل البريد. جرّب مرة ثانية."
```

"Gmail" and "Outlook" are plain text in `<bdi>`, no logos. Tapping the test inbox creates the mock `mail_connections` row, shows `.spin` on that option, then returns to E4 with the From row filled ("test@wadhifa.test" style address) and focus on the E4 heading. Production never reaches E5 in 2a (the email option is "coming soon" there). In 2b the two disabled options become the OAuth buttons; nothing else changes.

### E6. Job page after an email send

Below the documents card, before the sticky bar:

```
details.card
  summary  <Icon mail> "الإيميل اللي أرسلته"   (+ span.tag "تجريبي" in test mode)
  dl.mail-meta  إلى / التاريخ
  pre.mail-sent lang=en dir=ltr   subject line, blank line, full sent text incl. sign-off and footer
```

`pre.mail-sent` wraps (`white-space: pre-wrap`), uses the page font, no sideways scroll. This is how the tester and candidate see that the footer was in the sent text.

### E7. Applications

Row (existing `.item`), email rows only gain:

```
div.item
  Mark · link (title, company · "قبل 3 أيام")
  span.tag  <Icon mail> "بالإيميل · <bdi>Sara Al-Harbi</bdi>"       (new, under the link)
  form (status pill, select, update)                                  (existing)
  form  (status === "sent" only)
    button.btn.btn-ghost  <Icon check> "وصلني رد"                     (sets status reply)
```

"وصلني رد" is shown on every row whose status is `sent` (site and word rows too); it is the one-tap version of choosing "وصل رد" in the select. Min height 44px.

Follow-up reminder (existing `.reminder`) for email rows:

```
div.reminder
  <Icon bell> b "وقت المتابعة مع <bdi>Sara</bdi> في <bdi>Lucidya</bdi>"
  p.small "مرّت 5 أيام عمل من إيميلك."
  textarea lang=en dir=ltr   "Dear Sara, I emailed you on 4 December about the … role …"
  row-btns  CopyButton "انسخ الرسالة" · form "تابعت" · form "وصلني رد"
```

Due date is `outreach_emails.follow_up_due_at` (working days: Fri/Sat off, Sat/Sun for UAE jobs). Site and word rows keep the 5-calendar-day rule. No auto follow-up; copy only.

Footer note changes to: "إذا وصلك رد اضغط «وصلني رد». ما نقرأ بريدك." (The old line promised reading replies with Max; that is deferred and should not be promised.)

States: empty list (existing), no reminders due (existing), replied (pill "وصل رد", button gone).

### E8. Public opt-out page `/[lang]/opt-out/[token]`

Public, gender-neutral, `robots: noindex, nofollow`, no sign-in. Same header as `LegalPage` (logo link, h1, `LangSwitch`), on `div.main.public` for the sky background.

```
header.top   Logo · h1 "إيقاف إيميلات المتقدّمين" · LangSwitch
main.content#main
  section.card (grid, gap .7rem)
    span.mark (background var(--mint), ink) <Icon mail>
    h2  "وصلك إيميل من شخص يبحث عن وظيفة"
    p   "كتبه بمساعدة تطبيق وظيفة وأرسله من بريده الشخصي."
    p.small.muted  "العنوان: " <bdi dir=ltr class=addr>s•••@lucidya.com</bdi>
    p   "بعد التأكيد، ما يقدر أي مستخدم في تطبيق وظيفة يراسل هالعنوان من خلال التطبيق."
    form method=post (server action)
      button.btn.btn-cta.btn-block  span.ic <Icon check>  "تأكيد الإيقاف"
    p.small.muted  "نحتفظ برمز مشفّر للعنوان بس، عشان يستمر الإيقاف."
  LegalLinks
```

The button sits mid-screen (the card is short), inside thumb reach at 390 x 844. A GET never opts out; only the POST does.

States:

| State | What shows |
|---|---|
| Valid token | As above. |
| Pending | Button `.spin`, disabled. |
| Done (also: token already used) | Card swaps: `<Icon check>` mark on `var(--brand-soft)`, h2 "تم الإيقاف", p "ما راح توصل هالعنوان إيميلات من مستخدمي تطبيق وظيفة." p.small.muted "الإيميلات اللي انرسلت قبل كذا تبقى عند أصحابها وما نقدر نسحبها." Focus moves to the h2. |
| Bad or unknown token | h2 "هالرابط ما يشتغل", p "ممكن يكون الرابط ناقص. الأفضل نسخ الرابط كامل من الإيميل، أو التواصل معنا عن طريق صفحة الخصوصية." with a link to `/[lang]/privacy`. HTTP 404. |
| No token (`/[lang]/opt-out`) | h2 "إيقاف إيميلات المتقدّمين", p "كل إيميل ينرسل عن طريق تطبيق وظيفة فيه رابط إيقاف خاص فيه. الأفضل فتح الرابط من الإيميل نفسه." plus the privacy link. |
| Server error | `p.error` "صار خطأ. الرجاء المحاولة مرة ثانية." |

The masked address shows the first character and the full domain only. Nothing about the candidate (name, job) is shown.

Flips in `/en`: header order mirrors; all content is centred or start-aligned; nothing directional.

### E9. Account additions

New card between "Notifications" and "Your data":

```
div.card
  card-head h2 "بريدك"
  not connected:  p.small.muted "مو متصل. توصّله أول مرة ترسل فيها إيميل."
                  p.small.muted "Gmail وOutlook قريباً."
  connected:      div.item  <Icon mail>  span.grow  b <bdi dir=ltr>test@…</bdi>  small "بريد تجريبي"
                  form  button.btn.btn-ghost "افصل البريد"   → status "انفصل"
```

Existing "Your data" changes copy only: export hint "ملفك ووظائفك وتقديماتك وإيميلاتك في ملف واحد". The delete-account confirm adds one line: "ويحذف معه الإيميلات اللي كتبتها ويفصل بريدك."

### E10. Plans and paywall

- Plans: drop "(coming soon)" from the email lines only when `getMailSender()` returns a sender. Copy otherwise unchanged.
- Paywall: when the reason is emails, the body line becomes "ماكس يعطيك 60 إيميل و100 تجهيز بالشهر، بـ 13 دولار شهرياً." (Numbers from `PLAN_LIMITS`; the price is already config-driven elsewhere, keep it so.)

---

## 3. Copy

`t(en, ar, arFeminine)`. A blank feminine cell means the same as masculine. `{x}` are runtime values in `<bdi>`. Counted nouns use a new `emailsCount(lang, n)` next to `packsCount` in `src/lib/i18n.ts` (`countAr(n, "إيميل واحد", "إيميلين", "إيميلات", "إيميل")`).

### Send sheet (E1 to E5)

| Key | English | Arabic (m) | Arabic (f) |
|---|---|---|---|
| email.option | Email someone who can hire | أرسل إيميل لأحد يقدر يوظّفك | أرسلي إيميل لأحد يقدر يوظّفك |
| email.optionSub | We look for published emails and draft a short English email. You send it from your own inbox. | ندوّر على إيميلات منشورة ونكتب لك إيميل قصير بالإنجليزي، وأنت ترسله من بريدك. | ندوّر على إيميلات منشورة ونكتب لك إيميل قصير بالإنجليزي، وأنتِ ترسلينه من بريدك. |
| email.left | {n} of {limit} emails left this month | باقي لك {n} من {emailsCount} هالشهر | |
| email.draftReady | Draft ready for {name} | عندك مسودة جاهزة لـ {name} | |
| email.off | Not available | مو متاح | |
| email.offSub | Email isn't available for this company. Apply on their site. | ما نوفّر الإيميل لهالشركة. قدّم من موقعهم. | ما نوفّر الإيميل لهالشركة. قدّمي من موقعهم. |
| email.find | Find a contact | دوّر على جهة تواصل | دوّري على جهة تواصل |
| email.openDraft | Open the draft | افتح المسودة | افتحي المسودة |
| email.findNote | Looking doesn't use your emails. Only sending does. | البحث ما ينقص من رصيد إيميلاتك، الإرسال بس. | |
| limit.monthFree | You've used all your emails this month. | استخدمت كل إيميلاتك هالشهر. | استخدمتِ كل إيميلاتك هالشهر. |
| limit.monthMax | Your emails are used up this month. They renew on the 1st. | خلصت إيميلاتك هالشهر. تتجدد أول الشهر. | |
| limit.daySend | You've sent 10 emails today, the daily limit. You can send more tomorrow. | أرسلت 10 إيميلات اليوم، وهذا الحد اليومي. تقدر ترسل بكرة. | أرسلتِ 10 إيميلات اليوم، وهذا الحد اليومي. تقدرين ترسلين بكرة. |
| limit.dayLookup | You've looked up 10 companies today, the daily limit. Try again tomorrow. | دوّرت على 10 شركات اليوم، وهذا الحد. جرّب بكرة. | دوّرتِ على 10 شركات اليوم، وهذا الحد. جرّبي بكرة. |
| back | Back | رجوع | |
| find.title | Finding a contact | ندوّر على جهة تواصل | |
| find.status | Looking for published emails on {company}'s pages… | ندوّر على إيميلات منشورة في صفحات {company}… | |
| find.rule | We only use emails the company published. We never guess an address. | نستخدم بس الإيميلات اللي نشرتها الشركة، وما نخمّن أي عنوان. | |
| find.error | We couldn't finish looking. Try again. | ما قدرنا نكمّل البحث. جرّب مرة ثانية. | ما قدرنا نكمّل البحث. جرّبي مرة ثانية. |
| retry | Try again | جرّب مرة ثانية | جرّبي مرة ثانية |
| pick.title | Who should get it? | لمين ترسل؟ | لمين ترسلين؟ |
| pick.source | Published on {host} | منشور في {host} | |
| newTab | (opens in a new tab) | (يفتح في تبويب جديد) | |
| pick.careersTag | Careers inbox | إيميل التوظيف | |
| pick.careersOnly | We didn't find a named person. This is the careers email {company} published. | ما لقينا اسم شخص منشور. هذا إيميل التوظيف اللي نشرته {company}. | |
| pick.draft | Draft the email | جهّز المسودة | جهّزي المسودة |
| pick.drafting | Writing your email… | نكتب الإيميل… | |
| pick.draftError | We couldn't write the draft. Try again. | ما قدرنا نكتب المسودة. جرّب مرة ثانية. | ما قدرنا نكتب المسودة. جرّبي مرة ثانية. |
| none.title | No published email found | ما لقينا إيميل منشور | |
| none.body | {company} hasn't published a hiring email we can use. Applying on their site is a great option. | {company} ما نشرت إيميل توظيف نقدر نستخدمه. التقديم من موقعهم خيار ممتاز. | |
| none.capped | The emails we found already got a lot of candidate emails this month. Try the company site. | الإيميلات اللي لقيناها وصلتها رسائل كثيرة من باحثين هالشهر. جرّب موقع الشركة. | الإيميلات اللي لقيناها وصلتها رسائل كثيرة من باحثين هالشهر. جرّبي موقع الشركة. |
| draft.title | Your email | إيميلك | |
| draft.to | To | إلى | |
| draft.from | From | من | |
| draft.fromNone | Your inbox, connect it before sending | بريدك، توصّله قبل الإرسال | بريدك، توصّلينه قبل الإرسال |
| draft.note | In English. Edit anything; we never add facts that aren't in your profile. | بالإنجليزي. عدّل اللي تبي، وما نضيف معلومة مو في ملفك. | بالإنجليزي. عدّلي اللي تبين، وما نضيف معلومة مو في ملفك. |
| draft.check | Check these, they aren't in your profile: | راجع هالأشياء، مو موجودة في ملفك: | راجعي هالأشياء، مو موجودة في ملفك: |
| draft.subject | Subject | الموضوع | |
| draft.body | Message | الرسالة | |
| draft.words | {n} words · aim for 80–120 | {n} كلمة · الأفضل من 80 إلى 120 | |
| draft.fixed | Added to every email. It can't be removed. | ينضاف لكل إيميل وما ينحذف. | |
| draft.attached | Attached: | المرفقات: | |
| draft.save | Save draft | احفظ المسودة | احفظي المسودة |
| saved | Saved | انحفظ | |
| draft.send | Send from my inbox | أرسل من بريدي | أرسلي من بريدي |
| draft.sending | Sending… | نرسل… | |
| draft.sendNote | Goes out from your inbox, to this person only. | ينرسل من بريدك، لهالشخص بس. | |
| draft.test | Test mode: emails go to a test outbox and aren't really sent. | وضع الاختبار: الإيميل يروح لصندوق تجريبي وما ينرسل فعلياً. | |
| err.recipientCap | This person already got a lot of candidate emails this month. Choose another contact or apply on the site. | هالشخص وصلته إيميلات كثيرة من باحثين هالشهر. اختر جهة ثانية أو قدّم من الموقع. | هالشخص وصلته إيميلات كثيرة من باحثين هالشهر. اختاري جهة ثانية أو قدّمي من الموقع. |
| err.suppressed | This address asked not to get candidate emails. Choose another contact. | صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختر جهة ثانية. | صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختاري جهة ثانية. |
| err.sendFailed | It didn't send, and nothing went out. Try again. | ما انرسل، وما طلع شي. جرّب مرة ثانية. | ما انرسل، وما طلع شي. جرّبي مرة ثانية. |
| toast.sent | Sent to {name}. We'll remind you to follow up in 5 working days. | انرسل لـ {name}، ونذكّرك بالمتابعة بعد 5 أيام عمل. | |
| toast.test | Test mode: saved to the test outbox, not really sent. | وضع الاختبار: انحفظ في الصندوق التجريبي وما انرسل فعلياً. | |
| connect.title | Connect your inbox | وصّل بريدك | وصّلي بريدك |
| connect.body | You send from your own address, so replies come straight to you. We only ask permission to send: we don't read your inbox or see your password. | ترسل من عنوانك أنت، فالردود توصلك على طول. نطلب إذن الإرسال بس: ما نقرأ بريدك وما نشوف كلمة المرور. | ترسلين من عنوانك أنتِ، فالردود توصلك على طول. نطلب إذن الإرسال بس: ما نقرأ بريدك وما نشوف كلمة المرور. |
| soon | Coming soon | قريباً | |
| connect.test | Test inbox | بريد تجريبي | |
| connect.testSub | Test mode only | لوضع الاختبار بس | |
| connect.error | We couldn't connect it. Try again. | ما قدرنا نوصّل البريد. جرّب مرة ثانية. | ما قدرنا نوصّل البريد. جرّبي مرة ثانية. |

Email footer (English only, inside the email, server text; placeholder pending the lawyer): `Don't want emails from candidates using Wadhifa? https://<host>/en/opt-out/<token>`

### Job page and Applications (E6, E7)

| Key | English | Arabic (m) | Arabic (f) |
|---|---|---|---|
| sent.summary | The email you sent | الإيميل اللي أرسلته | الإيميل اللي أرسلتِه |
| sent.testTag | Test | تجريبي | |
| sent.date | Sent | انرسل | |
| app.byEmail | By email · {name} | بالإيميل · {name} | |
| app.replied | They replied | وصلني رد | |
| app.followTitle | Time to follow up with {name} at {company} | وقت المتابعة مع {name} في {company} | |
| app.followSub | 5 working days since your email. | مرّت 5 أيام عمل من إيميلك. | |
| app.note | Tap "They replied" when you hear back. We don't read your inbox. | إذا وصلك رد اضغط «وصلني رد». ما نقرأ بريدك. | إذا وصلك رد اضغطي «وصلني رد». ما نقرأ بريدك. |

Follow-up text (English, editable, copy only): `Dear {firstName},\n\nI emailed you on {date} about the {title} role and wanted to follow up. I would be glad to share anything else that helps.\n\nBest regards,\n{fullName}`. Falls back to "Dear Hiring Team," for a careers inbox.

### Opt-out page (E8, neutral, plain strings by `lang`)

| Key | English | Arabic |
|---|---|---|
| oo.title | Stop candidate emails | إيقاف إيميلات المتقدّمين |
| oo.h2 | You got an email from someone looking for a job | وصلك إيميل من شخص يبحث عن وظيفة |
| oo.who | They wrote it with help from the Wadhifa app and sent it from their own inbox. | كتبه بمساعدة تطبيق وظيفة وأرسله من بريده الشخصي. |
| oo.address | Address: | العنوان: |
| oo.effect | Once confirmed, no Wadhifa user can email this address through the app. | بعد التأكيد، ما يقدر أي مستخدم في تطبيق وظيفة يراسل هالعنوان من خلال التطبيق. |
| oo.confirm | Confirm and stop | تأكيد الإيقاف |
| oo.keep | We keep only a scrambled code of the address, so the block lasts. | نحتفظ برمز مشفّر للعنوان بس، عشان يستمر الإيقاف. |
| oo.done | Done | تم الإيقاف |
| oo.doneBody | This address won't get emails from Wadhifa users. | ما راح توصل هالعنوان إيميلات من مستخدمي تطبيق وظيفة. |
| oo.doneNote | Emails sent before now stay with their senders; we can't recall them. | الإيميلات اللي انرسلت قبل كذا تبقى عند أصحابها وما نقدر نسحبها. |
| oo.bad | This link doesn't work | هالرابط ما يشتغل |
| oo.badBody | The link may be incomplete. Copy the full link from the email, or contact us through the privacy page. | ممكن يكون الرابط ناقص. الأفضل نسخ الرابط كامل من الإيميل، أو التواصل معنا عن طريق صفحة الخصوصية. |
| oo.noToken | Every email sent through Wadhifa has its own stop link. Please open the link from the email itself. | كل إيميل ينرسل عن طريق تطبيق وظيفة فيه رابط إيقاف خاص فيه. الأفضل فتح الرابط من الإيميل نفسه. |
| oo.privacy | Privacy page | صفحة الخصوصية |
| oo.error | Something went wrong. Please try again. | صار خطأ. الرجاء المحاولة مرة ثانية. |

"تطبيق وظيفة" (not bare "وظيفة") avoids reading the brand as the everyday word for "job".

### Account, plans, paywall (E9, E10)

| Key | English | Arabic (m) | Arabic (f) |
|---|---|---|---|
| acc.inbox | Your inbox | بريدك | |
| acc.inboxNone | Not connected. You connect it the first time you send an email. | مو متصل. توصّله أول مرة ترسل فيها إيميل. | مو متصل. توصّلينه أول مرة ترسلين فيها إيميل. |
| acc.inboxSoon | Gmail and Outlook coming soon. | Gmail وOutlook قريباً. | |
| acc.disconnect | Disconnect | افصل البريد | افصلي البريد |
| acc.disconnected | Disconnected | انفصل | |
| acc.exportHint | Your profile, jobs, applications and emails as a file | ملفك ووظائفك وتقديماتك وإيميلاتك في ملف واحد | |
| acc.deleteExtra | This also deletes the emails you drafted and disconnects your inbox. | ويحذف معه الإيميلات اللي كتبتها ويفصل بريدك. | ويحذف معه الإيميلات اللي كتبتِها ويفصل بريدك. |
| pay.emailBody | Max gives you 60 emails and 100 packs a month, for $13 a month. | ماكس يعطيك 60 إيميل و100 تجهيز بالشهر، بـ 13 دولار شهرياً. | |

---

## 4. New tokens, classes and icons

No new colour tokens, no new icons. CSS additions in `globals.css`, logical properties only:

```css
/* Sheet steps: action row sticks to the bottom of the sheet's scroll area (thumb reach while the draft scrolls). */
.sheet-foot { position: sticky; bottom: 0; padding-block: .6rem env(safe-area-inset-bottom, 0px); background: var(--surface); display: grid; gap: .5rem; box-shadow: 0 -10px 12px -12px rgba(20, 26, 36, .25); }
.sheet .icon-btn { width: 2.75rem; height: 2.75rem; }

/* Contact rows: option plus its own source link (44px). Long addresses wrap, never scroll. */
.contacts { border: 0; padding: 0; margin: 0; display: grid; gap: .6rem; min-width: 0; }
.contact { display: grid; gap: .1rem; }
.contact .src { min-height: 2.75rem; display: inline-flex; gap: .35rem; align-items: center; justify-self: start; font-size: .85rem; }
.addr { overflow-wrap: anywhere; }
.mail-meta { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .2rem .6rem; margin: 0; font-size: .85rem; }
.mail-meta dt { color: var(--muted); } .mail-meta dd { margin: 0; min-width: 0; }

/* The fixed opt-out footer: visibly not editable. */
.mail-fixed { background: var(--bg); border: 1px dashed var(--line); border-radius: var(--r-sm); padding: .6rem .8rem; display: grid; gap: .3rem; font-size: .85rem; }
.mail-fixed .small { display: inline-flex; gap: .35rem; align-items: center; }
pre.mail-sent { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: .85rem; text-align: start; }
```

Why: the sheet has no sticky footer today, and E3/E4 are taller than 844px with three contacts or a full draft. `.icon-btn` is 38px; the bump is scoped to sheets so the top bar does not change. Everything else reuses `.option`, `.tag`, `.tag.warn`, `.warnbox`, `.dev`, `.empty`, `.skeleton`, `.reminder`, `.letter`, `.chips`, `.toast`, `.card`, `.btn-*`.

Builder note: `.letter` has `text-align: left`; change to `text-align: start` (it is always `dir="ltr"`, so nothing moves) while touching it.

---

## 5. Accessibility

Labels:

- Sheet: one `role="dialog"`; on each step change set `aria-labelledby` to that step's h2 and move focus to it (`tabIndex={-1}`), as round 1 step B does. Back: `aria-label` "رجوع" / "Back". Close: "إغلاق" / "Close".
- E2: the status line is `role="status"` so the search is announced. Skeletons are `aria-hidden`.
- E3: `fieldset.contacts` with `aria-labelledby` the h2 makes it one radio group; arrow keys move between contacts. Source links: visible host plus `sr-only` "(يفتح في تبويب جديد)". The careers note is `role="note"`.
- E4: subject and message have visible labels (`label.field`). The textarea has `aria-describedby="wc"`; the counter is not a live region (it would talk on every keystroke). The fixed footer is plain text, not a disabled input, so it is read but not focusable. Warnings use the existing `.warnbox` with `lang="en"` on the list.
- Disabled options (off, soon, Gmail, Outlook) keep `aria-disabled="true"` and their visible reason text, so a screen reader hears why.
- Limits and errors: `role="alert"`. Toast: `role="status"`, no focus change.
- E7: "وصلني رد" buttons need context for screen readers: `aria-label` "وصلني رد من {company}" / "They replied: {company}".
- E8: `lang` and `dir` on `<html>` from the route; the masked address is `<bdi dir="ltr">`. After confirm, focus moves to the done heading.
- `lang="en"` on every English block inside Arabic pages (draft form, sent text, follow-up text).

Focus order:

- E1: close, site option, word option, email option, (chips), CTA. (Close stays first in the DOM, as today.)
- E3: back, close, contact 1 radio, contact 1 source, contact 2 radio, contact 2 source, …, CTA.
- E4: back, close, subject, message, save draft, send. Sign-off, footer and attachments are not focusable.
- E5: back, close, Gmail (disabled, skipped), Outlook (disabled, skipped), test inbox.
- E8: logo, language, confirm button, legal links.

Contrast (new pairs only; light theme, then dark):

| Pair | Ratio | Use |
|---|---|---|
| `--muted` #5d6575 on `--bg` #f7f8fb | 5.5:1 | `.mail-fixed` label and footer text |
| `--muted` #9aa3b5 on `--bg` #0d1119 (dark) | 7.4:1 | same, dark |
| `--ink` #141a24 on `--bg` #f7f8fb | 16:1 | footer URL line |

All other pairs (`tag.warn`, `.dev`, `.warnbox`, `--brand` on `--brand-soft`, muted on surface) were checked in round 1 and pass AA.

Tap targets: options are ≥ 64px tall, source links and sheet icon buttons 44px, `btn` rows 44px. Check at 390px: three contacts with long addresses wrap inside the sheet with no sideways scroll; the sticky foot stays visible.

Motion: the sheet animation and skeletons already respect `prefers-reduced-motion`. Step changes swap content without new animation.

Flips in `/en`: the sheet head order mirrors (back at the left, pointing left via `.ico-dir`; close at the right). The draft form and sent text are LTR in both languages. `ext`, `mail`, `user`, `lock`, `check` and `bell` do not mirror; `send` and `back` are already in `DIRECTIONAL` and mirror as today.

---

## 6. For the tester (screenshot names for the check pass)

390 x 844, test mode with mock finder, model and sender, both languages, saved to `test-results/smoke/`:
`email-option-{ar,en}.png` (E1 live, allowance line), `email-off-{ar,en}.png` (outreach-off company), `email-finding-{ar,en}.png`, `email-contacts-{ar,en}.png` (3 contacts, source links), `email-careers-only-{ar,en}.png`, `email-none-{ar,en}.png`, `email-draft-{ar,en}.png` (top) and `email-draft-foot-{ar,en}.png` (scrolled to footer and send), `email-connect-{ar,en}.png`, `email-limit-free-{ar,en}.png` (paywall), `email-sent-toast-{ar,en}.png`, `job-sent-email-{ar,en}.png` (E6 open), `applications-email-{ar,en}.png` (row, reminder, "They replied"), `optout-{ar,en}.png`, `optout-done-{ar,en}.png`, `optout-bad-{ar,en}.png`, `account-inbox-{ar,en}.png`.
Also one feminine run in Arabic for `email-draft-ar-f.png` and `email-connect-ar-f.png`.

---

## Design check (4 Dec 2026, after the tester's re-run and the builder's last fixes)

Inputs: the tester's screenshots in `test-results/smoke/` (`email-*`, `optout-*`, `applications-*`, `account-inbox-*`, `rerun-*`), `test-report.md`, and a fresh walk on commit `0bd4ac0` against the dev server (test mode, 390 px iPhone 13 viewport, Next.js dev badge hidden). The fresh walk covered Arabic masculine, Arabic feminine and English. Its screenshots are saved as `test-results/smoke/check-<screen>-<ar|ar-f|en>.png`: `e1`, `e1-nocompany`, `e3-careers`, `e3-contacts`, `e4-top`, `e4-foot`, `e5`, `e4-connected`, `toast`, `e6`, `apps`, `account`, `optout-notoken`.

What holds on every screen in all three runs: `dir` is correct, there is no sideways scroll (`scrollWidth - innerWidth = 0`, and no element sits past the viewport), IBM Plex Sans Arabic is the only computed font, there are no arrow glyphs (the only «» are the Arabic quotation marks in the Applications footer), the back icon mirrors (it points right in Arabic and left in English), every control in the sheet steps is at least 44 px, and there are no console errors or 5xx responses.

Fixed since the tester's report, confirmed on screen:
- Addresses now wrap after `@` or a dot, never inside a word. The English careers row fits inside the card, so R2 is fixed (`check-e3-contacts-en.png`, `check-e3-careers-ar.png`).
- The send sheet title for a job with no company reads "أرسل طلبك" / "أرسلي طلبك" / "Send your application" (`check-e1-nocompany-*.png`).
- The "None found" copy no longer starts with "الشركة غير مذكورة".
- Back from the draft step clears the error (m6 fixed in code: `email-flow.tsx` draft `onBack` now calls `setError(null)`). The tester's `email-careers-only-*.png` predates this fix.

### Must-fix

**D1. The draft warning shows an English sentence in the Arabic UI.** Screenshot: `email-draft-warn-ar.png`. The Arabic heading "راجع هالأشياء، مو موجودة في ملفك:" sits above the English sentence "The email mentions numbers not in your profile (7, 40). Check it before sending." The design (E4) lists only the flagged items, under a heading in the UI language.
- `src/lib/outreach/draft.ts:46`: add the numbers to the warning, for example `{ code: "unsupported_number", message, items: bad }`. Add `items?: string[]` to `Warning` in `src/lib/tailoring/assemble.ts`.
- `src/app/[lang]/(app)/jobs/[id]/email-flow.tsx` lines 503–509: render the heading as `t("These numbers aren't in your profile. Check them:", "هالأرقام مو موجودة في ملفك، راجعها:", "هالأرقام مو موجودة في ملفك، راجعيها:")`, followed by `ul lang="en" dir="ltr"` with one `<li>` per item, or `.chips` with each number in `<bdi dir="ltr">`. Don't render `w.message` in the Arabic UI.

**D2. Sample jobs, and any company whose contacts were saved under an older key, now show "No published email found".** Screenshots: `check-e3-careers-ar.png` from the first fresh attempt was Waha Pay (sample), and Dana Retail (sample) in English also showed the empty state. Both companies had contacts in the tester's first run. This puts the wrong design state (E3 "none") on the main test path.
- Likely cause: `saveContacts` in `src/lib/outreach/service.ts:104` upserts on `contacts.email` and doesn't update `domain` or `company` on conflict. Contact rows saved under the pre-R1 key (`example.com` or the `.example` host) keep that key, so `select … where domain = 'company:<name>'` returns nothing.
- Fix: make the unique key `(domain, email)` with a migration, so the same address can be listed for two companies. If that's too much for this round, add `domain` and `company` to the `set` in `onConflictDoUpdate`.
- The builder should confirm the cause by walking Najd Logistics (sample) on a fresh DB and on the current dev DB.

### Should-fix

**D3. A role inbox is named by its role in the toast and the From/To line.** Screenshots: `check-e4-connected-en.png` shows "To: Graduate hiring · careers@…". The toast reads "Sent to Graduate hiring." / "انرسل لـ Graduate hiring".
- `email-flow.tsx:287` passes `toName ?? to`. When the contact is `role_inbox`, pass the address instead, or "{company} careers inbox".
- In `job-client.tsx:420`, render the name in `<bdi>`. Since `t()` returns a string, build the toast as JSX so the name is isolated.
- The foot line "ينرسل من بريدك، لهالشخص بس." doesn't fit a careers inbox. For `role_inbox` use "ينرسل من بريدك، لهالعنوان بس." / "Goes out from your inbox, to this address only."

**D4. Company names in the sheet title aren't isolated, and "لـ" stands detached before Latin text.** Screenshot: `email-option-ar.png` shows "إرسال لـ SOUM".
- `job-client.tsx:310` builds the title as a plain string: `إرسال لـ ${company}`. A name like "Waha Pay (sample)" can misplace its parenthesis in RTL. Pass JSX instead: `<>{t("Send to ", "إرسال إلى ")}<bdi>{company}</bdi></>`.
- Use "إلى" instead of the detached "لـ" here and in `email-flow.tsx:116` ("عندك مسودة جاهزة لـ" → "عندك مسودة جاهزة إلى") and `job-client.tsx:420` ("انرسل لـ" → "انرسل إلى"). This corrects my own copy table (E1 title, email.draftReady, toast.sent).

**D5. The disabled "coming soon" email option has no feminine form.** `email-flow.tsx:86`: `t("From your own inbox. Coming soon.", "من بريدك أنت. قريباً.")` has no third argument. Add `"من بريدك أنتِ. قريباً."`. This line is what production shows in 2a, so every feminine user sees it.

**D6. The draft body scrolls inside a sheet that also scrolls.** Screenshots: `check-e4-foot-ar.png`, `check-e4-foot-en.png`. The textarea is 14 rem tall with about 150 words in it, so on a phone the thumb scrolls the textarea and the sheet in turn.
- Let the textarea grow with its content: add `.letter textarea.body { field-sizing: content; min-height: 14rem; }` in `globals.css`.
- `field-sizing` isn't in every Safari version yet, so also set `rows` from the line count in `email-flow.tsx`, for example `rows={Math.max(10, body.split("\n").length + Math.ceil(body.length / 40))}`.
- The sheet then scrolls alone, and the sticky foot stays in thumb reach.

**D7. Job titles in Applications sit at the wrong edge in Arabic** (from an earlier round, still visible). Screenshots: `check-apps-ar.png`, `applications-ar.png`. "Ecommerce Intern" is pinned to the left of the card while the company line is on the right.
- Cause: `b.en` is a flex child, so it is blockified, and `.en { direction: ltr }` then aligns it to the left.
- Fix in `src/app/[lang]/(app)/applications/page.tsx:87` (row title) and the reminder `span.en`: use `<b><bdi>{job.title}</bdi></b>` instead of `className="en"`.
- Also fix `.en` in `globals.css:65` for inline use only. Add `.en:where(b, span) { display: inline; }`, or document that `.en` must never be put on a block element.

**D8. Small targets on the opt-out page.** This is the one page a recipient (not a candidate) sees, on a phone. The legal links measure 22 px tall and the language button 33 px. Screenshots: `optout-ar.png`, `check-optout-notoken-ar.png`.
- In `globals.css`, give the shared legal links `min-height: 2.75rem; display: inline-flex; align-items: center;`. The class is in `src/components/legal.tsx`.
- Give `.lang-btn` `min-height: 2.75rem`.
- This also fixes Terms, Privacy and Refund.

### Nice-to-have

- **Tag placement on the careers row.** When a row carries "إيميل التوظيف", the tag takes about a third of the width, so `careers@lucidmotors.` / `example` breaks onto two lines (`check-e3-careers-ar.png`). Move the tag under the title (`span.tag` inside the text column, `justify-self: start`) so the address gets the full width.
- **Account inbox address.** It wraps across two bold lines (`check-account-en.png`). Render it as `span` at `.small` size, not `b`, so a typical address fits on one line. The label "بريد تجريبي" can stay as the muted second line.
- **The sent email card (E6).** The subject runs into the body as a plain first line (`check-e6-ar.png`). Add a `dt "الموضوع" / "Subject"` row to the `dl.mail-meta` above it, and drop the subject from the `pre`.
- **Opt-out with no token.** The h1 and the card h2 both read "إيقاف إيميلات المتقدّمين" (`check-optout-notoken-ar.png`). Change the h2 to "افتح الرابط من الإيميل" / "Open the link from the email", and add the `span.mark` with the mail icon so this state matches the others.
- **Applications "By email" tag.** It uses `<bdi className="addr">` for a person's name. `.addr` is meant for addresses, so use a plain `<bdi>`.
- **Logical CSS.** `email-flow.tsx` lines 128, 130, 570 and 576 use `marginTop`. Change them to `marginBlockStart`. `profile-editor.tsx:33,47,57` still uses `textAlign: "left"` and `paddingLeft` (from an earlier round). Change these to `textAlign: "start"` and `paddingInlineStart`.
- **Token for the sticky-foot shadow.** `.sheet-foot` hard-codes `rgba(20, 26, 36, .25)`. Add `--shadow-up: 0 -10px 12px -12px rgba(20, 26, 36, .25)` next to `--shadow-1` and `--shadow-2`, with a dark-theme value, and use it.
- **Copy footnote.** The sign-off is "Kind regards," and the footer text differs from the placeholder in section 3 (see tester m9). This is acceptable while the lawyer decides, but update the copy table so the design and the build agree.

### Checked and fine

- E1: option order is site, Word, email. Email never preselects. The allowance line uses `emailsCount` ("باقي لك 3 من 3 إيميلات هالشهر"). Outreach-off shows "مو متاح" with its reason.
- E2: `role="status"` line, `aria-hidden` skeletons, the never-guess note.
- E3: the source link is outside the label and 44 px tall. The full host is shown ("soum.example/careers"). The careers-only note uses `reminder intent`.
- E4: the sticky foot stays within thumb reach (foot box 562–664 px in a 664 px viewport). The opt-out footer is read-only and dashed. Attachments are static chips. The counter is in the UI language.
- E5: Gmail and Outlook are plain text with no logos, disabled with "قريباً". The test inbox shows only in test mode.
- Feminine run: "لمين ترسلين؟", "جهّزي المسودة", "وصّلي بريدك", "ترسلين من عنوانك أنتِ", "احفظي".
- Opt-out page: gender-neutral, `noindex, nofollow`, masked address `s•••@lucidmotors.example` in LTR, one confirm button within thumb reach.
- Look: only existing tokens. `--sky` on the empty-state mark, `--mint` on the opt-out mark, `.dev` amber for test mode. Nothing borrowed from another product.
