# Design: public job board + apply flow (round 1)

Round `2026-12-03-public-job-board` · branch `feat/public-job-board` · scope from `idea.md` (option A).
Designed for a 390 x 844 phone in Arabic (`/ar`, RTL) first. "Flips" notes say what changes in `/en` (LTR).

Ground rules this design keeps:

- One typeface (IBM Plex Sans Arabic) in every UI surface, including the CV preview. Times New Roman is only inside the downloaded .docx (see S9).
- No new icons. Every icon below already exists in `src/components/icon.tsx`: `back`, `chev`, `arrow` (directional, mirror), `ext`, `check`, `doc`, `jobs`, `spark`, `send`, `x`, `star`, `plus`.
- No new colours. Five small CSS additions, all built from existing tokens (section 4).
- Public pages (S1, S2, S3, S4) are gender-neutral even when the visitor is signed in. Arabic neutral copy uses verbal nouns ("التقديم", "عرض") and the written "ك" suffix, never a gendered imperative.
- Job titles, company names and locations from the feed are untrusted mixed-direction text: always inside `<bdi>` or an element with `dir="auto"`. Never add the `.en` class to them (some titles are Arabic).

---

## 1. Screens and where they sit

| # | Screen | Route | Navigation |
|---|---|---|---|
| S1 | Public board (list + filters) | `/[lang]/board` | New. Outside the `(app)` shell: no tab bar, no side nav. Signed-out `/[lang]` redirects here. Reached in-app from the "Browse Gulf jobs" card on Jobs (S7) and from the onboarding done step (S6). |
| S2 | Public job detail | `/[lang]/board/[id]` | Child of S1. Back goes to S1 with the same filters. |
| S3 | Sign-up with apply intent | `/[lang]/signup` | Existing screen, adds banner and a "Browse jobs first" link. |
| S4 | Onboarding steps with apply intent | `/[lang]/onboard?step=…` | Existing steps address, cv, check, prefs; banner added. |
| S5 | Onboarding done step | `/[lang]/onboard?step=done` | Existing; two variants (with and without intent). |
| S6 | In-app job page before a pack | `/[lang]/jobs/[id]` | Existing, inside the shell (Jobs tab highlighted). Changed PrepareCard and source line. |
| S7 | In-app Jobs list | `/[lang]/jobs` | Existing; adds one "Browse Gulf jobs" card. |
| S8 | Send sheet: site apply, two steps | sheet on `/[lang]/jobs/[id]` | Existing sheet; new step B "Did you submit it?". |
| S9 | Harvard CV preview | Resume tab on `/[lang]/jobs/[id]` | Existing `ResumePreview`, new layout. |

The board is not added to the tab bar (five tabs already fill the grid at 390px). The card in S7 is the way in from the app.

Apply round trip (who goes where):

```
S2 Apply (POST applyFeedJobAction)
 ├─ signed in + onboarded ──────────────────────────────▶ S6 (job page, Prepare is primary)
 ├─ signed in, not onboarded ─▶ S4 (banner) ─▶ S5 "Continue to this job" ─▶ S6
 └─ signed out ─▶ S3 (banner) ─▶ code ─▶ /[lang] start route
                                         ├─ onboarded ──────────────────▶ S6
                                         └─ new ─▶ S4 ─▶ S5 ─▶ S6
```

---

## 2. Screens, wireframes and states

Wireframes are in reading order. In Arabic "start" is the right edge; in English it is the left edge. Nothing in these layouts uses left/right.

### Shared: public header (S1, S2)

Reuse `.top` exactly as `LegalPage` does. Wrap the public pages in `<div className="main public">` so they get the existing sky-to-bg gradient (`.main`) without the shell.

```
header.top
  [start]  S1: Logo (name hidden) as <Link href="/[lang]/board">       aria-label "وظيفة، لوحة الوظائف"
           S2: a.icon-btn <Icon back>  -> /[lang]/board?<same filters>  aria-label "رجوع للوظائف"
  h1       S1 "الوظائف"   S2 "تفاصيل الوظيفة"   (existing ellipsis rule)
  LangSwitch (keeps path and query)
  [end]    signed out: Link.btn-text "دخول" -> /[lang]/signup
           signed in:  Link.btn-text "وظائفي" -> /[lang]/jobs
```

Width check at 390: 32 padding + 3 gaps (36) + back 38 + "English" ~72 + "دخول" ~56 leaves ~156px for the h1. "تفاصيل الوظيفة" at 1.15rem fits.

Note: `LangSwitch` today replaces only the path prefix; it must also keep `?country=…&grad=…` so switching language does not drop filters. Pass the search string through (`useSearchParams`).

### S1. Public board `/[lang]/board`

```
div.main.public
  header.top (shared)
  main.content#main
    section.hero-card  style background: var(--sky)          (same card as Jobs hero, sky instead of peach)
      h2  "وظائف في الخليج لبداية مشوارك"
      p   "من صفحات التوظيف الرسمية للشركات، تتحدّث كل ليلة. الاختيار عليك، والسيرة والخطاب علينا."
      p.small.muted  "آخر تحديث 3 ديسمبر · 128 وظيفة"   (hidden when the store is empty)

    nav.filters  aria-label "الفلاتر"                        (renders outside Suspense: built from config + URL)
      div.chips
        a.chip [check icon when on] "تناسب الخريجين"        toggles grad=1      aria-current="true" when on
      fieldset (legend.small.muted "الدولة")
        div.chips
          a.chip "كل الخليج" | "السعودية" | "الإمارات" | "قطر" | "الكويت" | "البحرين" | "عُمان"
      fieldset (legend.small.muted "المدينة")     only when the chosen country has 2+ cities in CITIES (SA: 3, AE: 2)
        div.chips
          a.chip "كل المدن" | "الرياض" | "جدة" | "الدمام"
      a.btn-text "مسح الفلاتر" -> /[lang]/board          only when any filter is set

    Suspense (fallback: 3 x div.skeleton height 4.5rem, aria-busy, sr-only "نحمّل الوظائف")
      div.card
        div.list  aria-label "قائمة الوظائف"  (ul/li semantics: role="list" on .list, each item a link)
          a.item -> /[lang]/board/<id>?<filters>   (one per job, newest first, 30 per page)
            Mark name=company                        (coloured initial, existing; no employer logos)
            span.grow
              b  <bdi>Data Analyst Intern</bdi>      dir="auto"
              span.small.muted  <bdi>Lucidya</bdi> · الرياض، السعودية
              span.tags
                span.tag.fit "تناسب الخريجين"        if graduate
                span.tag     "نُشرت قبل 3 أيام"
            span.chev <Icon chev>
      a.btn.btn-ghost.btn-block "عرض وظائف أكثر" -> ?page=N+1#job-<first new index>   if more
      p.small.muted (centred) "هذي كل الوظائف بهالفلاتر."                                  if last page and > 0 jobs

    p.small.muted  attribution: "الوظائف منقولة من صفحات التوظيف العامة لكل شركة، والتقديم يكون من موقع الشركة نفسها."
    LegalLinks
```

Behaviour and data rules:

- Filters are links, not a form with a submit button. Each chip is an `<a>` to the same URL params `idea.md` defines (`?country=SA&city=Riyadh&grad=1&page=`). This works without JS, gives one tap per change, and the URL stays shareable. Changing country clears `city` and `page`. Any filter change clears `page`.
- Country labels come from a new `COUNTRIES` list in `src/lib/app/options.ts` (ISO-2 to EN/AR label), and cities from `CITIES` with a `CITY_COUNTRY` map (Riyadh, Jeddah, Dammam to SA; Dubai, Abu Dhabi to AE; Doha QA; Kuwait City KW; Manama BH; Muscat OM). `Remote` is never a board filter. All of this is config, not component literals.
- Location line: if `city` is normalised, show `optionLabel(lang, city)` + "، " + country label. Otherwise show the raw `location` text in `<bdi>`. English uses ", ".
- Posted: `posted_at ?? first_seen_at` through the existing `daysAgo`. AR "نُشرت " + daysAgo ("نُشرت اليوم", "نُشرت أمس", "نُشرت قبل 3 أيام"). EN "Posted " + lower-cased daysAgo ("Posted today", "Posted 3 days ago").
- Updated date: `Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long" })`. Gregorian with Western digits, matching the rest of the app. Count through `jobsCount`.
- "Show more" is cumulative: `page=2` renders jobs 1 to 60, and the link jumps to `#job-31` so the reader keeps their place. Each `a.item` gets `id="job-<n>"`.

States:

| State | What shows |
|---|---|
| Loading | Header, hero (without the updated line), filters render at once. The list area shows three `.skeleton` blocks, 4.5rem tall. |
| Has jobs | As above. |
| Empty, store has no jobs | Hero without the updated line. Filters hidden. `div.card.empty`: `span.mark` with `--brand-soft` background and `--brand` colour holding `<Icon jobs>` (same pattern as PrepareCard), h2 "لسّا ما فيه وظائف هنا", p.muted "نجيب وظائف جديدة كل ليلة، وبكرة فيه جديد إن شاء الله." In test mode only, below it: `form.dev` with `button.btn-text` "للتجربة فقط: أضف وظائف تجريبية وهمية". |
| Empty for these filters | Filters stay visible with the current selection. `div.card.empty`: h2 "ما فيه وظائف بهالفلاتر", p.muted "توسيع الفلاتر يعرض وظائف أكثر، والجديد يوصل كل ليلة.", `a.btn.btn-ghost` "مسح الفلاتر". |
| Error (DB or query fails) | `board/error.tsx` (client): header stays. `div.card.empty`: h2 "ما قدرنا نحمّل الوظائف", p.muted "صار خلل عندنا، مو منك.", `button.btn.btn-ghost` "إعادة المحاولة" calling `reset()`. |
| Bad query params | Unknown country, city or page values are ignored (treated as unset). Never an error page. |
| Signed in | Same page. Header end link reads "وظائفي". Copy stays neutral. |

Flips in `/en`: the chev points the other way (it is `.ico-dir`), chips wrap from the left, and the location separator is ", ". Nothing else changes.

### S2. Public job detail `/[lang]/board/[id]`

```
div.main.public
  header.top (shared, back variant)
  main.content#main
    div.card  (same head as the in-app job page: flex, gap .9rem, align center)
      Mark name=company size=3.2rem
      div (flex 1, min-width 0)
        h2  <bdi>Data Analyst Intern</bdi>         dir="auto"
        div.muted  <bdi>Lucidya</bdi> · الرياض، السعودية
        div.tags-row
          span.tag.fit "تناسب الخريجين"           if graduate
          span.tag     "نُشرت قبل 3 أيام"
          span.tag     "في وظائفك"                 if signed in and already in their jobs
        p.small.muted "تقدير مبني على المسمى والوصف."   if graduate

    section.hero-card  style background: var(--mint)     signed out, or signed in but not onboarded
      h2 "كيف يصير التقديم"
      ol (padding-inline-start 1.2rem, small)
        li "الدخول برقم الجوال."
        li "إضافة سيرتك مرة وحدة."
        li "نجهّز سيرة بصيغة هارفارد وخطاب تقديم لهالوظيفة."
        li "التقديم من موقع الشركة بضغطة منك، وما يطلع شي بدونك."

    section.card
      h2 "وصف الوظيفة"
      p.small  dir="auto"  white-space pre-wrap  (cleaned plain text; never HTML)

    section.card  (source)
      p.small.muted "منشورة في صفحة التوظيف عند <bdi>Lucidya</bdi>"
      a.btn-text  href=apply_url target=_blank rel="noopener noreferrer"
        <Icon ext> "الإعلان الأصلي"  + span.sr-only "(يفتح في تبويب جديد)"

    div.sticky-actions                    (open jobs only; .public variant sits at the bottom, see section 4)
      form action=applyFeedJobAction (hidden feedJobId, lang)
        button.btn.btn-cta.btn-block
          span.ic <Icon arrow> | spinner while pending
          "التقديم على الوظيفة"           already in their jobs: "عرضها في وظائفي"
      p.error role=alert  (above the button, inside the form, only on error)
```

States:

| State | What shows |
|---|---|
| Loading | `Loading` (existing two skeletons) inside `.content`; header renders at once. |
| Open, signed out | As above with the "How applying works" card. |
| Open, signed in and onboarded | No "How" card. Button "التقديم على الوظيفة" goes straight to S6. |
| Already in their jobs | `tag` "في وظائفك"; the button reads "عرضها في وظائفي" (same action, `addFeedJob` returns the existing row). |
| Pending (after tap) | Button disabled, `.spin` in `.ic`, label "لحظات…". |
| Apply error | `p.error` "ما زبط التقديم، الرجاء المحاولة مرة ثانية." Button re-enabled. |
| Closed (`closed_at` set) | No sticky bar and no "How" card. Under the head card: `div.warnbox` with `b` "ما عادت معروضة" and p "الشركة شالت هالوظيفة من صفحة التوظيف حقها.", then `a.btn.btn-ghost` "عرض وظائف ثانية" -> S1. The description stays readable. The source link stays too (it may 404 on the employer's side, which is their page). |
| Job closed between view and tap | The action redirects back to this page, which now renders the Closed state. |
| Not found (bad id or deleted) | `board/[id]/not-found.tsx`: public header with back, `div.card.empty` h2 "ما لقينا هالوظيفة", p.muted "يمكن انشالت من صفحة الشركة.", `a.btn.btn-ghost` "عرض وظائف ثانية". |

Thumb reach: the Apply button is in the sticky bar at the bottom of the viewport (about y 760 to 820 of 844), full width.

Flips in `/en`: the back icon and the arrow in `.ic` mirror through `.ico-dir`. `ext` does not mirror (it is not directional and points to a new window in both languages).

### Shared: apply intent banner (S3, S4)

Shown when the `wadhifa_apply` cookie points to an open feed job. Server-rendered; nothing on the client.

```
div.reminder.intent  role="note"
  Mark name=company size=2rem
  p.small  "تقديمك على <bdi><b>Data Analyst Intern</b></bdi> في <bdi>Lucidya</bdi>"
```

- `.reminder` already gives the mint background, flex row, gap and radius. `.intent` only tightens padding (section 4).
- The Arabic "تقديمك" is written the same for both forms, so one string serves sign-up (neutral) and onboarding (masculine and feminine).
- If the cookie's job has closed or no longer exists, show no banner. The done step then falls back to the no-intent variant.

### S3. Sign-up with intent `/[lang]/signup`

```
div.auth > div.auth-card
  row: Logo as Link -> /[lang]/board  (aria-label "وظيفة، لوحة الوظائف") · LangSwitch
  div.reminder.intent                         only with intent
  SignupForm (unchanged: phone step, then code step)
  a.btn-text "عرض الوظائف قبل التسجيل" -> /[lang]/board      only without intent (centred, small)
  LegalLinks
```

States: the existing phone, sending, code, verifying and error states are unchanged. Banner is visible on both the phone and the code step. After a correct code the action redirects to `/[lang]`, which decides S4 or S6. No new loading state.

### S4. Onboarding steps with intent `/[lang]/onboard`

```
div.auth > div.auth-card
  row: back or Logo · div.steps (5) · LangSwitch          (unchanged)
  div.reminder.intent                                     steps address, cv, check, prefs; not on done
  … existing step content unchanged …
```

On the address step the user has not picked a form yet. The banner text needs none (see above).

### S5. Onboarding done step

With intent:

```
div.drop (mint, existing)
  span.big <Icon check>
  h1 "كل شي جاهز"
  p  "معلوماتك انحفظت. الحين نفتح لك وظيفة <bdi>Data Analyst Intern</bdi> في <bdi>Lucidya</bdi>، وتجهيز السيرة والخطاب يكون بضغطة منك."
  p.small.muted "ما نرسل أي تقديم بدون موافقتك."
form action=applyFeedJobAction (hidden feedJobId, lang)
  button.btn.btn-cta  span.ic <Icon arrow> "كمّل على هالوظيفة" / "كمّلي على هالوظيفة"
  p.error role=alert   on failure
a.btn-text "تصفّح وظائف ثانية" / "تصفّحي وظائف ثانية" -> /[lang]/board
```

Without intent (replaces the "Daily matched jobs are coming soon" copy):

```
div.drop (unchanged frame)
  h1 "كل شي جاهز"
  p  "اختر وظيفة من اللوحة أو أضف وظيفة لقيتها، ونجهّز لك سيرة وخطاب مفصّلين عليها."  (fem: اختاري / أضيفي / لقيتيها)
  p.small.muted "ما نرسل أي تقديم بدون موافقتك."
a.btn.btn-cta  span.ic <Icon arrow> "تصفّح الوظائف" / "تصفّحي الوظائف" -> /[lang]/board
a.btn-text "أضف وظيفة لقيتها" / "أضيفي وظيفة لقيتيها" -> /[lang]/jobs
```

States: pending (button disabled with `.spin`), error (`p.error`), job closed meanwhile (the action lands on S2 in its Closed state; the cookie is cleared).

### S6. In-app job page before a pack `/[lang]/jobs/[id]`

```
Page (title "مراجعة وإرسال", back -> /[lang]/jobs)
  div.card  head (unchanged)
  p.small.muted  source line, feed jobs only:
    "منشورة في صفحة التوظيف عند <bdi>Lucidya</bdi> · " a "الإعلان الأصلي" (<Icon ext>, new tab, sr-only "(يفتح في تبويب جديد)")
  form.card  PrepareCard (centred, existing frame)
    span.mark  <Icon spark>   (existing)
    h2  "نجهّز لك سيرة وخطاب لهالوظيفة؟"
    p.muted "سيرة بصيغة هارفارد تقرأها أنظمة التوظيف (ATS)، وخطاب تقديم، من معلومات ملفك بس. ياخذ أقل من دقيقة ويستخدم تجهيز واحد."
    div (max-width 20rem, width 100%, grid gap .35rem)          (same block as the Jobs hero)
      span.small "باقي لك 3 من 5 تجهيزات هالشهر"
      div.meter role=progressbar  (shows used, as today)
    button.btn.btn-cta  span.ic <Icon spark>  "جهّز سيرتي وخطابي" / "جهّزي سيرتي وخطابي"
    p.small.muted role=status   only while pending
  details.card  "وصف الوظيفة"   (collapsed, unchanged)
```

The pack is never started automatically on arrival. The page opens scrolled to the top. The Prepare button lands around y 560 to 620 of 844, inside the thumb zone, and the tab bar stays clear.

The allowance line now counts what is left ("3 of 5 left") instead of what is used, because this is the moment of decision. The sidebar meter keeps "used", which is fine: it is a different place with a different job.

States:

| State | What shows |
|---|---|
| Allowance left | As above. |
| Pending | Button disabled, `.spin`, label "نجهّز…". Under it `p.small.muted role=status` "خلّك هنا، الصفحة تتحدّث لحالها." / "خلّيك هنا، الصفحة تتحدّث لحالها." |
| Error | Existing `p.error` from `prepareAction`. |
| No packs left, Free | Before any tap: the line becomes `span.tag.warn` "خلص رصيدك هالشهر. يتجدد أول الشهر." The button stays. Tapping it shows the existing Paywall sheet. |
| No packs left, Max | Same tag. The button is disabled (there is no higher plan). The existing "They reset on the 1st" text stays. |
| Success | The page re-renders with the pack (existing review layout, S8 and S9). |
| Pasted job (not feed) | No source line. Everything else is the same. |

### S7. In-app Jobs list: "Browse Gulf jobs" card

Insert between the hero card and the job list:

```
div.card  (padding .25rem 1.15rem so the row looks like a list item)
  a.item -> /[lang]/board
    span.oi-like mark: span.mark style background var(--sky), colour var(--ink) <Icon jobs>
    span.grow
      b "تصفّح وظائف الخليج" / "تصفّحي وظائف الخليج"
      span.small.muted "وظائف جديدة من صفحات الشركات كل ليلة."
    span.chev <Icon chev>
```

It always shows, with or without jobs. The board opens outside the shell. Its header "وظائفي" link brings the user back.

### S8. Send sheet: "Apply on the company site" in two steps

The default method is `site` when `jobUrl` is set (all feed jobs), otherwise `word`, as today.

Step A, choose (existing sheet, changed copy and the button label follows the method):

```
div.sheet role=dialog aria-label "إرسال"
  SheetHead "إرسال لـ <bdi>Lucidya</bdi>" · icon-btn x
  p.muted.small "اختر طريقة الإرسال. ما يطلع شي إلا لما تأكد."            (existing)
  button.option aria-pressed  <Icon ext>  b "قدّم من موقع الشركة"
                                          small "نفتح صفحة التقديم عند الشركة، وترفق ملفات الوورد هناك."
  button.option aria-pressed  <Icon doc>  "حمّل ملفات وورد" / "وقدّم بنفسك"     (existing)
  button.option disabled      <Icon mail> email, "قريباً"                       (existing)
  div  (site selected only)
    p.small.muted "ملفات الوورد للإرفاق"
    div.chips
      a.chip href=docx(resume) download  <Icon doc> "السيرة (وورد)"
      a.chip href=docx(letter) download  <Icon doc> "الخطاب (وورد)"
  p.error  on error
  button.btn.btn-cta.btn-block
    site: <Icon ext>  "افتح موقع الشركة" / "افتحي موقع الشركة"
    word: <Icon doc>  "حمّل الملفات" / "حمّلي الملفات"
  p.small.muted
    site: "ما نسجّل شي إلا لما تأكد إنك قدّمت." / "ما نسجّل شي إلا لما تأكدين إنك قدّمتِ."
    word: "نسجّله كمُرسل ونذكّرك بالمتابعة بعد 5 أيام."   (existing; word keeps today's one-tap record)
```

Tapping the site button opens `jobUrl` in a new tab (`noopener`) in the same click handler, so pop-up blockers allow it. It does **not** call `sendAction`. The sheet switches to step B.

Step B, confirm (same sheet element; content swapped):

```
div.sheet role=dialog aria-labelledby=<h2 id>
  SheetHead  h2 (tabIndex -1, gets focus) "قدّمت في موقع <bdi>Lucidya</bdi>؟" / "قدّمتِ في موقع <bdi>Lucidya</bdi>؟" · icon-btn x (= Not yet)
  p.muted "فتحنا صفحة التقديم في تبويب جديد. إذا خلصت ارجع هنا وأكّد." / "إذا خلصتِ ارجعي هنا وأكّدي."
  div.chips  the same two Word download chips
  a.btn-text href=jobUrl target=_blank rel=noopener  <Icon ext> "افتح صفحة التقديم مرة ثانية" / "افتحي صفحة التقديم مرة ثانية"
  p.error  on error
  form action=sendAction(method "site")
    button.btn.btn-cta.btn-block  span.ic <Icon check> | spinner  "إيه، سجّله كمُرسل" / "إيه، سجّليه كمُرسل"
  button.btn.btn-ghost.btn-block "لسّا"
  p.small.muted "نذكّرك بالمتابعة بعد 5 أيام."
```

States:

| State | What shows |
|---|---|
| Step A | As above. |
| Step B | As above. Escape, backdrop tap, x and "Not yet" all close the sheet and record nothing. The next "Send application" tap opens step A again. |
| Pending (Yes) | Yes button disabled with `.spin`. |
| Error | `p.error` in step B; the sheet stays on step B. |
| Limit | Not reachable for `site` (no email allowance is used). Paywall handling stays for future email. |
| Success | The sheet closes. A `.toast role=status` reads "انسجل كمُرسل، ونذكّرك بعد 5 أيام." for 4 seconds. The sticky bar switches to the existing "شوفها في تقديماتي". |

Flips in `/en`: `ext`, `doc` and `check` do not mirror. The sheet is centred, so there is nothing else to flip.

### S9. Harvard CV preview (Resume tab)

The preview is the UI picture of the .docx, so it stays in IBM Plex Sans Arabic. A caption tells the reader what the file looks like.

```
div.card (existing JobActions card)
  card-head: div.seg (السيرة | الخطاب) · a.btn-text "ملف وورد"         (existing)
  p.small.muted  (resume tab only, above the doc)
    "صيغة هارفارد: عمود واحد بدون جداول أو صور، تقرأها أنظمة التوظيف (ATS) بسهولة. ملف الوورد مقاس A4 بخط Times New Roman."
  div.doc lang=en dir=ltr
    h4  Full Name                                         (centred)
    p.c Riyadh, Saudi Arabia · +966 5x · name@mail.com · linkedin.com/in/x · portfolio   (centred, one line, wraps)
    — no headline, no summary —
    h5 EDUCATION
      div.row  b King Saud University        | span Riyadh, Saudi Arabia
      div.row  span B.Sc. Information Systems; GPA 4.6/5 | span 2021 – 2025
      ul li × up to 3 highlights
    h5 EXPERIENCE
      div.row  b Organisation                | span Location
      div.row  i Role                        | span Jun 2024 – Aug 2024
      ul li bullets
    h5 PROJECTS
      div.row  b Project name                | i context (e.g. Graduation project)
      ul li bullets
      (technologies, when present, as the last bullet: "Tools: SQL, Power BI")
    h5 LEADERSHIP & ACTIVITIES
      ul li  each profile.activities entry, verbatim
    h5 SKILLS & INTERESTS
      p  b "Technical:" skills joined with ", "
      p  b "Languages:" English (Fluent), Arabic (Native)
      p  b "Certifications:" name, issuer, date; …
```

- Order and content must match `resumeParagraphs` in `docx.ts` line for line. Empty sections and empty lines (for example no GPA, no certifications) are left out, as in the file.
- Headings are written in the source as `Education` and so on. The existing `.doc h5` rule already sets uppercase and the thin rule under them, which is the Harvard look. Keep the text in sentence case in the source so screen readers do not spell it out.
- `div.row` is the preview's version of the right tab stop (section 4). On a 390px phone the doc is about 320px wide. A long institution name wraps, and the end column never wraps (`white-space: nowrap`).
- States: the preview exists only with a pack. If `activities` is empty the section is omitted. Packs made before this change have a `summary` and no `activities`. Render them in the new layout anyway: skip headline and summary, and omit Leadership & Activities.

---

## 3. Copy

Public strings (S1 to S4 banner, S3) have one Arabic form. App strings give the feminine form when it differs. `{x}` marks a variable. Variables from the feed always go in `<bdi>`.

### Public header and board (S1)

| Key | English | Arabic | Arabic feminine |
|---|---|---|---|
| pub.signin | Sign in | دخول | |
| pub.myJobs | My jobs | وظائفي | |
| pub.logoLabel | Wadhifa, job board | وظيفة، لوحة الوظائف | |
| board.title | Jobs | الوظائف | |
| board.hero.title | Gulf jobs to start your career | وظائف في الخليج لبداية مشوارك | |
| board.hero.body | Straight from companies' own careers pages, updated every night. You pick the job; we prepare the CV and letter. | من صفحات التوظيف الرسمية للشركات، تتحدّث كل ليلة. الاختيار عليك، والسيرة والخطاب علينا. | |
| board.updated | Updated {date} · {jobsCount} | آخر تحديث {date} · {jobsCount} | |
| board.filters | Filters | الفلاتر | |
| filter.grad | Fits graduates | تناسب الخريجين | |
| filter.country | Country | الدولة | |
| filter.allGulf | All Gulf | كل الخليج | |
| country.SA | Saudi Arabia | السعودية | |
| country.AE | UAE | الإمارات | |
| country.QA | Qatar | قطر | |
| country.KW | Kuwait | الكويت | |
| country.BH | Bahrain | البحرين | |
| country.OM | Oman | عُمان | |
| filter.city | City | المدينة | |
| filter.allCities | All cities | كل المدن | |
| filter.reset | Clear filters | مسح الفلاتر | |
| board.list | Job list | قائمة الوظائف | |
| job.posted | Posted {ago} | نُشرت {ago} | |
| board.more | Show more jobs | عرض وظائف أكثر | |
| board.end | That's every job for these filters. | هذي كل الوظائف بهالفلاتر. | |
| board.attribution | Jobs come from each company's public careers page. You apply on the company's own site. | الوظائف منقولة من صفحات التوظيف العامة لكل شركة، والتقديم يكون من موقع الشركة نفسها. | |
| board.loading | Loading jobs | نحمّل الوظائف | |
| board.empty.title | No jobs here yet | لسّا ما فيه وظائف هنا | |
| board.empty.body | We add new jobs every night, so there'll be more tomorrow. | نجيب وظائف جديدة كل ليلة، وبكرة فيه جديد إن شاء الله. | |
| board.emptyFiltered.title | No jobs match these filters | ما فيه وظائف بهالفلاتر | |
| board.emptyFiltered.body | Wider filters show more jobs, and new ones arrive every night. | توسيع الفلاتر يعرض وظائف أكثر، والجديد يوصل كل ليلة. | |
| board.dev.sample | Test only: load made-up sample jobs | للتجربة فقط: أضف وظائف تجريبية وهمية | |
| board.error.title | We couldn't load the jobs | ما قدرنا نحمّل الوظائف | |
| board.error.body | Something went wrong on our side. | صار خلل عندنا، مو منك. | |
| board.error.retry | Try again | إعادة المحاولة | |

### Public detail (S2)

| Key | English | Arabic | Arabic feminine |
|---|---|---|---|
| detail.title | Job details | تفاصيل الوظيفة | |
| detail.back | Back to jobs | رجوع للوظائف | |
| detail.gradNote | A guess based on the title and description. | تقدير مبني على المسمى والوصف. | |
| detail.inYourJobs | In your jobs | في وظائفك | |
| detail.how.title | How applying works | كيف يصير التقديم | |
| detail.how.1 | Sign in with your mobile number. | الدخول برقم الجوال. | |
| detail.how.2 | Add your CV once. | إضافة سيرتك مرة وحدة. | |
| detail.how.3 | We prepare a Harvard-format CV and a cover letter for this job. | نجهّز سيرة بصيغة هارفارد وخطاب تقديم لهالوظيفة. | |
| detail.how.4 | You apply on the company's site with one tap. Nothing goes out without you. | التقديم من موقع الشركة بضغطة منك، وما يطلع شي بدونك. | |
| detail.description | Job description | وصف الوظيفة | |
| detail.source | Posted on {company}'s careers page | منشورة في صفحة التوظيف عند {company} | |
| detail.original | View the original posting | الإعلان الأصلي | |
| a11y.newTab | (opens in a new tab) | (يفتح في تبويب جديد) | |
| detail.apply | Apply for this job | التقديم على الوظيفة | |
| detail.openMine | View in my jobs | عرضها في وظائفي | |
| detail.applying | One moment… | لحظات… | |
| detail.applyError | That didn't go through. Please try again. | ما زبط التقديم، الرجاء المحاولة مرة ثانية. | |
| detail.closed.title | No longer listed | ما عادت معروضة | |
| detail.closed.body | The company has taken this job off its careers page. | الشركة شالت هالوظيفة من صفحة التوظيف حقها. | |
| detail.otherJobs | Browse other jobs | عرض وظائف ثانية | |
| detail.notFound.title | We couldn't find this job | ما لقينا هالوظيفة | |
| detail.notFound.body | It may have been taken down by the company. | يمكن انشالت من صفحة الشركة. | |

### Intent, sign-up, onboarding (S3 to S5)

| Key | English | Arabic | Arabic feminine |
|---|---|---|---|
| intent.banner | You're applying to {title} at {company} | تقديمك على {title} في {company} | (same) |
| signup.browseFirst | Browse jobs first | عرض الوظائف قبل التسجيل | |
| done.title | All set | كل شي جاهز | (existing) |
| done.intent.body | Your details are saved. Next we open {title} at {company}, and preparing the CV and letter takes one tap from you. | معلوماتك انحفظت. الحين نفتح لك وظيفة {title} في {company}، وتجهيز السيرة والخطاب يكون بضغطة منك. | (same) |
| done.continue | Continue to this job | كمّل على هالوظيفة | كمّلي على هالوظيفة |
| done.otherJobs | Browse other jobs | تصفّح وظائف ثانية | تصفّحي وظائف ثانية |
| done.body | Pick a job from the board or add one you found, and we'll prepare a tailored CV and letter for it. | اختر وظيفة من اللوحة أو أضف وظيفة لقيتها، ونجهّز لك سيرة وخطاب مفصّلين عليها. | اختاري وظيفة من اللوحة أو أضيفي وظيفة لقيتيها، ونجهّز لك سيرة وخطاب مفصّلين عليها. |
| done.browse | Browse jobs | تصفّح الوظائف | تصفّحي الوظائف |
| done.addFound | Add a job I found | أضف وظيفة لقيتها | أضيفي وظيفة لقيتيها |
| done.never | We never send an application without your approval. | ما نرسل أي تقديم بدون موافقتك. | (existing) |
| done.applyError | That didn't go through. Please try again. | ما زبط، جرّب مرة ثانية. | ما زبط، جرّبي مرة ثانية. |

### In-app Jobs and job page (S6, S7)

| Key | English | Arabic | Arabic feminine |
|---|---|---|---|
| jobs.browse.title | Browse Gulf jobs | تصفّح وظائف الخليج | تصفّحي وظائف الخليج |
| jobs.browse.body | New jobs from company careers pages every night. | وظائف جديدة من صفحات الشركات كل ليلة. | |
| prepare.title | Prepare your CV and letter for this job? | نجهّز لك سيرة وخطاب لهالوظيفة؟ | |
| prepare.body | A Harvard-format CV that hiring systems (ATS) can read, plus a cover letter, using only what's in your profile. Takes under a minute and uses one pack. | سيرة بصيغة هارفارد تقرأها أنظمة التوظيف (ATS)، وخطاب تقديم، من معلومات ملفك بس. ياخذ أقل من دقيقة ويستخدم تجهيز واحد. | |
| prepare.left | {left} of {packsCount(limit)} left this month | باقي لك {left} من {packsCount(limit)} هالشهر | |
| prepare.cta | Prepare my CV and letter | جهّز سيرتي وخطابي | جهّزي سيرتي وخطابي |
| prepare.pending | Preparing… | نجهّز… | (existing) |
| prepare.pendingNote | Stay here; the page updates by itself. | خلّك هنا، الصفحة تتحدّث لحالها. | خلّيك هنا، الصفحة تتحدّث لحالها. |
| prepare.out | No packs left this month. They renew on the 1st. | خلص رصيدك هالشهر. يتجدد أول الشهر. | |

### Send sheet (S8)

| Key | English | Arabic | Arabic feminine |
|---|---|---|---|
| send.site.desc | We open the company's apply page. Attach the Word files there. | نفتح صفحة التقديم عند الشركة، وترفق ملفات الوورد هناك. | نفتح صفحة التقديم عند الشركة، وترفقين ملفات الوورد هناك. |
| send.files | Word files to attach | ملفات الوورد للإرفاق | |
| send.resumeDocx | Resume (Word) | السيرة (وورد) | |
| send.letterDocx | Letter (Word) | الخطاب (وورد) | |
| send.cta.site | Open the company site | افتح موقع الشركة | افتحي موقع الشركة |
| send.cta.word | Download the files | حمّل الملفات | حمّلي الملفات |
| send.note.site | Nothing is recorded until you tell us you've submitted. | ما نسجّل شي إلا لما تأكد إنك قدّمت. | ما نسجّل شي إلا لما تأكدين إنك قدّمتِ. |
| did.title | Did you submit it on {company}'s site? | قدّمت في موقع {company}؟ | قدّمتِ في موقع {company}؟ |
| did.body | We opened the apply page in a new tab. Once you've submitted, come back and confirm. | فتحنا صفحة التقديم في تبويب جديد. إذا خلصت ارجع هنا وأكّد. | فتحنا صفحة التقديم في تبويب جديد. إذا خلصتِ ارجعي هنا وأكّدي. |
| did.reopen | Open the apply page again | افتح صفحة التقديم مرة ثانية | افتحي صفحة التقديم مرة ثانية |
| did.yes | Yes, mark as sent | إيه، سجّله كمُرسل | إيه، سجّليه كمُرسل |
| did.no | Not yet | لسّا | |
| did.note | We'll remind you to follow up in 5 days. | نذكّرك بالمتابعة بعد 5 أيام. | |
| toast.sent | Marked as sent. We'll remind you in 5 days. | انسجل كمُرسل، ونذكّرك بعد 5 أيام. | |

### CV preview (S9)

| Key | English | Arabic | Arabic feminine |
|---|---|---|---|
| cv.formatNote | Harvard format: one column, no tables or images, easy for hiring systems (ATS) to read. The Word file is A4 in Times New Roman. | صيغة هارفارد: عمود واحد بدون جداول أو صور، تقرأها أنظمة التوظيف (ATS) بسهولة. ملف الوورد مقاس A4 بخط Times New Roman. | |
| cv.h.education … cv.h.skills | Education · Experience · Projects · Leadership & Activities · Skills & Interests | (English only; the document is English) | |
| cv.l.technical / languages / certifications | Technical: · Languages: · Certifications: | (English only) | |
| cv.l.tools | Tools: | (English only) | |

---

## 4. New tokens, classes and icons

No new colour tokens and no new icons. Five CSS additions in `globals.css`, all built from existing tokens and logical properties:

```css
/* Public pages: the .main background without the app shell; sticky bar sits at the bottom (no tab bar). */
.public { min-height: 100vh; }
.public .sticky-actions { bottom: calc(.75rem + env(safe-area-inset-bottom, 0px)); }

/* Filter chips are links; selected state matches .chip[aria-pressed]. 44px tap height for these. */
.chip[aria-current="true"] { background: var(--brand-soft); color: var(--brand); border-color: transparent; font-weight: 600; }
.filters { display: grid; gap: .7rem; }
.filters fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: .35rem; }
.filters .chip { min-height: 2.75rem; padding-inline: 1rem; text-decoration: none; color: inherit; }

/* Apply-intent banner: the mint .reminder, a bit slimmer. */
.reminder.intent { padding: .6rem .8rem; gap: .6rem; }

/* CV preview: a line with a value at the end edge, standing in for the .docx right tab stop. */
.doc .row { display: flex; justify-content: space-between; gap: .75rem; }
.doc .row > :last-child { flex: none; white-space: nowrap; text-align: end; }

/* Header text links on public pages reach 44px. */
.top .btn-text { min-height: 2.75rem; display: inline-flex; align-items: center; }
```

Two small existing-rule fixes while touching these files, because they break the logical-properties rule: `.doc { text-align: left }` becomes `text-align: start`, and `.doc ul { padding-left }` becomes `padding-inline-start`. The doc is always `dir="ltr"`, so nothing changes visually.

Why not reuse more: `.chip` today is about 34px tall, under the 44px minimum. The bump is scoped to `.filters` so other chips (profile preferences) do not shift in this PR.

---

## 5. Accessibility

Labels:

- Public header: the logo link has `aria-label` "وظيفة، لوحة الوظائف" / "Wadhifa, job board". The back link is "رجوع للوظائف" / "Back to jobs".
- Filters: `nav aria-label="الفلاتر"`. Each group is a `fieldset` with a visible `legend`. The selected chip carries `aria-current="true"`. The grad chip shows the `check` icon only when on; its state is announced by `aria-current` as well.
- Job list: `.list` gets `role="list"` and each row `role="listitem"` around the link, so the count is read. Each link's accessible name is the title, company, location and tags in that order (its visible text). The `Mark` stays `aria-hidden`.
- External links (original posting, reopen apply page): visible `ext` icon plus `span.sr-only` "(يفتح في تبويب جديد)".
- Banner: `role="note"`. The title is in `<bdi>`, so a screen reader reads "تقديمك على Data Analyst Intern في Lucidya" in order.
- Meter: keeps `role="progressbar"` with min, max and now. Add `aria-label` "رصيد التجهيزات" / "Pack allowance".
- Pending buttons: `aria-busy` is not needed. The visible label changes. The pending note in S6 is `role="status"`.
- Step B of the sheet: `aria-labelledby` points at its h2, and that h2 receives focus on the switch (`tabIndex={-1}`), so the question is read first.
- Toast: `role="status"`. It does not take focus.
- Employer descriptions: plain text with `dir="auto"` and no `lang` attribute (the language is unknown). Never inject HTML.

Focus order (Tab order follows reading order in both directions):

- S1: logo, h1 (not focusable), language, sign in / my jobs, grad chip, country chips, city chips, clear filters, job rows, show more, legal links.
- S2: back, language, sign in, original posting link, Apply (the sticky bar is last in the DOM and last in Tab order).
- S3: logo, language, phone input, consent, send code, browse jobs first, legal links. The banner has no focusable parts.
- S6: back, language, original posting link (feed jobs), Prepare, job description summary.
- S8 step A: method options, download chips (site), primary button, close x (it stays first in the DOM as today; Sheet's autofocus picks the first button, which is x; keep). Step B: heading (programmatic focus), x, download chips, reopen link, Yes, Not yet.

Contrast (no new colour pairs; checked the pairs this design leans on, light theme):

| Pair | Ratio | Use |
|---|---|---|
| `--brand` #0e7a5a on `--brand-soft` #dff3eb | 4.6:1 | selected chip, `tag.fit`. Passes AA for normal text. |
| `--muted` #5d6575 on `--surface` #fff | 5.9:1 | meta lines in cards |
| `--muted` #5d6575 on `--sky-mid` #dfe9f5 | 4.8:1 | updated line and attribution on the board gradient |
| `--amber` #8a5a07 on `--amber-soft` #fcefd6 | 5.2:1 | `tag.warn`, closed notice heading |
| `--ink` on `--mint` / `--sky` gradients | above 12:1 | banner, how card, hero |

Dark theme uses the existing dark tokens for the same pairs. The builder should confirm the selected chip in dark mode (`#3ccf9b` on `#123528`, about 6.8:1).

Motion: skeletons and the sheet already respect `prefers-reduced-motion`. Nothing new animates.

---

## 6. For the tester (screenshot names for the check pass)

At 390 x 844, both languages, saved to `test-results/smoke/`:
`board-{ar,en}.png`, `board-filtered-{ar,en}.png` (SA + grad), `board-empty-filtered-{ar,en}.png`, `board-empty-{ar,en}.png`, `board-detail-{ar,en}.png`, `board-detail-closed-{ar,en}.png`, `signup-intent-{ar,en}.png`, `onboard-intent-{ar,en}.png` (cv step), `onboard-done-intent-{ar,en}.png`, `job-prepare-{ar,en}.png`, `send-site-a-{ar,en}.png`, `send-site-b-{ar,en}.png`, `resume-harvard-{ar,en}.png`, `jobs-browse-card-{ar,en}.png`.
