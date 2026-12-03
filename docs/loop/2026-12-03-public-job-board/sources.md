# Job feed sources: GCC employers with public job boards

Researched 3 Dec 2026. Each board below was checked against its public JSON API on that day (no key, no scraping). Counts are jobs with a GCC location on that day and will change.

## Public APIs (free, no key)

| System | List endpoint | Notes |
|---|---|---|
| Greenhouse | `GET https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true` | `content=true` adds the HTML description. Location in `location.name`. |
| Lever | `GET https://api.lever.co/v0/postings/{slug}?mode=json` | Description in `descriptionPlain` + `lists`. Location in `categories.location`, `categories.allLocations`, `country` (ISO code). |
| Ashby | `GET https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=false` | Description in `descriptionPlain`. `location`, `secondaryLocations[]`, `address.postalAddress.addressCountry`. |
| Workable | `GET https://apply.workable.com/api/v1/widget/accounts/{slug}` | `city`, `state`, `country`. Description needs a second call per job (`/api/v2/accounts/{slug}/jobs/{shortcode}`). Some accounts return nothing from the widget endpoint. |
| SmartRecruiters | `GET https://api.smartrecruiters.com/v1/companies/{slug}/postings?limit=100&offset=N` | Pages of 100. Description via `GET .../postings/{id}`. `location.city`, `location.country` (ISO). |

Use a plain user agent, a timeout, and one fetch per board per night. Respect any `robots`/terms notice; these endpoints are published for job widgets.

## Seed list (GCC employers, checked 3 Dec 2026)

Sorted by usefulness to fresh graduates first, then by GCC job count.

| Employer | Country | System | Slug | GCC jobs | Notes |
|---|---|---|---|---|---|
| Lucidya | SA | Workable | `lucidya` | 38 | AI/CX; posts internships and fresh-graduate roles |
| Salla | SA | Workable | `salla` | 25 | E-commerce, Makkah/Jeddah |
| Foodics | SA | Workable | `foodics` | 23 | Restaurant software, Riyadh |
| Mozn | SA | Workable | `mozn-ai` | 17 | AI, Riyadh |
| Tamara | SA/AE | Greenhouse | `tamara` | 21 | BNPL; Builders Program for graduates |
| HALA | SA | Greenhouse | `hala` | 8 | Payments; interns |
| Lean Technologies | SA | Ashby | `leantech` | 7 | Open banking |
| Sarj.ai | SA | Ashby | `sarjai` | 7 | AI, Riyadh |
| Echelon | SA | Ashby | `echeloncareers` | 13 | AI services, Riyadh |
| SOUM | SA | Lever | `soum` | 14 | Marketplace, Riyadh |
| Infinite pl | SA | Lever | `infinitepl` | 6 | KSA Analyst Program (graduate) |
| BRKZ | SA | Greenhouse | `brkz` | 10 | Construction marketplace |
| Ninja | SA | Workable | `ananinja` | 47 | Quick commerce, mostly ops roles |
| TAWANTECH | SA | Workable | `tawantech` | 60 | IT services, Riyadh |
| Webook | SA | Workable | `webook` | 3 | Ticketing |
| Almosafer | SA | SmartRecruiters | `almosafer` | 10 | Travel |
| Seera Group | SA/AE | SmartRecruiters | `seera` | 6 | Travel |
| Decima International | SA/AE | Greenhouse | `decimainternational` | 22 | Project management, junior PM roles |
| Lucid Motors | SA | Greenhouse | `lucidmotors` | 29 | KSA factory |
| Roland Berger | SA | SmartRecruiters | `RolandBerger` | 10 | Consulting |
| Jensen Hughes | SA/AE | Greenhouse | `jensenhughes` | 13 | Engineering; Tawteen graduate program |
| Ogilvy MENA | SA/QA | Greenhouse | `ogilvymena` | 4 | Agency; intern roles |
| Teneo | SA/AE | Greenhouse | `teneo` | 5 | Consulting |
| Careem | AE | Greenhouse | `careem` | 5 | Super-app, Dubai |
| Deliveroo | AE | Greenhouse | `deliveroo` | 20 | UAE commercial roles |
| Delivery Hero (talabat) | AE | SmartRecruiters | `DeliveryHero` | 12 | Dubai tech roles |
| Aldar Properties | AE | Lever | `aldar` | 49 | Real estate, Abu Dhabi |
| ADIA | AE | Workable | `adia` | 10 | Residency program |
| Ziina | AE | Ashby | `ziina` | 10 | Payments, Dubai |
| Analog | AE | Ashby | `analog` | 25 | Tech, Abu Dhabi |
| Deeplight | AE | Workable | `deeplight` | 18 | Data/AI consultancy |
| Namshi | AE | SmartRecruiters | `namshi` | 6 | E-commerce |
| Ghobash Group | AE | SmartRecruiters | `GhobashGroup` | 98 | Conglomerate, mixed roles |
| Kayali | AE | Workable | `kayali` | 11 | Retail brand |
| Tamatem | AE | Workable | `tamatem` | 2 | Games; intern roles |
| Scale AI | KW/AE/QA | Greenhouse | `scaleai` | 19 | Kuwait City public sector team |
| Carriage | KW | SmartRecruiters | `carriage` | 1 | Delivery |

Left out on purpose: job aggregators and recruitment agencies that repost other employers' jobs (Jobgether, JobsForHumanity, Eram Talent, Taj HR), because their postings are not the employer's own and some are staffing agencies.

## Gaps

- **Big Saudi employers** (Aramco, SABIC, stc, Mobily, banks, giga-projects) mostly use SAP SuccessFactors, Taleo or Oracle portals with no public JSON. Not covered by this feed; a later source.
- **Qatar, Kuwait, Bahrain, Oman** are thin (Scale AI, Carriage, Ogilvy Doha). Grow the list over time.
- Most boards are tech and startups. Graduate-friendly roles are a minority (titles with intern, graduate, junior, analyst, associate, program).
- The list lives in config so it can grow without code changes.
