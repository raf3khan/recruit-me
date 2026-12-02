# The product loop

Four agents and one orchestrating skill take Wadhifa through repeated rounds of:

```
 ideate ──▶ design ──▶ build ──▶ test ──▶ design check ──▶ review ──┐
   ▲                                                              │
   └──────────── findings feed the next round ◀───────────────────┘
```

| Step | Who | Writes |
|---|---|---|
| Ideate | `ideator` agent | `docs/loop/<round>/idea.md`: problem, 3 options, one recommendation, acceptance criteria |
| Design | `designer` agent | `design.md`: screens, states, Arabic and English copy, tokens, icons |
| Build | the main session (you, or Claude in your terminal) | code and tests on a `feat/<slug>` branch |
| Test | `tester` agent | `test-report.md`, screenshots in `test-results/` |
| Design check | `designer` agent | `design-check.md` from the screenshots |
| Review | `reviewer` agent | verdict and findings |
| Fix and repeat | main session | fixes, then test and review again; then a PR |

A round is one small, shippable change: one branch, one PR. Rafay decides what merges.

## Running it

In Claude Code, inside the repo:

```
/product-loop                       # the ideator picks the next thing
/product-loop saved jobs filter     # start from your topic
```

The skill lives in `.claude/skills/product-loop/SKILL.md`. Building stays in the main session because agents cannot start other agents, and because the build needs the whole context of the idea and design.

You can also call one agent on its own, for example "use the tester agent on this branch" or "ask the reviewer to look at my diff".

## Where each step should run

Ideate, design and review work anywhere, including cloud threads. Testing needs the app running: on your computer (see `docs/local-setup.md`), in a cloud thread (Chromium is preinstalled there), or against the hosted test site with `BASE_URL=https://... npm run smoke`.

## Stop points

The loop pauses and asks Rafay when:

- the ideator marks something **Needs Rafay** (pricing, legal, a paid provider, a change to a fixed decision)
- the reviewer says **Rework** twice in one round
- a PR is ready (opening it is fine; merging is Rafay's call)

## Round files

`docs/loop/<YYYY-MM-DD>-<slug>/` holds `idea.md`, `design.md`, `test-report.md`, `design-check.md` and optionally `review.md`. Commit them with the PR: the next round's ideator reads them.
