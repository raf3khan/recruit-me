---
name: product-loop
description: Run one round of Wadhifa's product loop (ideate, design, build, test, design check, review, fix) and finish with a PR. Use when asked to run the loop, build the next feature end to end, or "/product-loop <topic>".
---

# One round of the product loop

Topic from the user (may be empty): $ARGUMENTS

Read `CLAUDE.md` and `.claude/agents/README.md` first. Keep a short task list of the steps below and update it as you go.

1. **Set up.** `git switch main && git pull`. Pick a slug (from the topic, or after step 2). Round folder: `docs/loop/<today YYYY-MM-DD>-<slug>/`. Branch: `feat/<slug>`.
2. **Ideate.** Run the `ideator` agent with the topic and the round folder. Read `idea.md`. If it marks anything **Needs Rafay**, stop and ask the user before building that part. If the topic was empty, show the recommendation and go on with it unless the user is around to choose.
3. **Design.** Run the `designer` agent (design pass) with the round folder. Read `design.md`.
4. **Build.** Implement it yourself in this session, following the design and `CLAUDE.md`. Add unit tests in `tests/` for new logic. Keep the change to what `idea.md` scoped.
5. **Test.** Run the `tester` agent with the round folder. Fix every blocker and major finding, then ask the tester to re-run only what failed.
6. **Design check.** Run the `designer` agent (check pass) on the screenshots. Apply the fixes that matter, then a quick `npm run smoke`.
7. **Review.** Run the `reviewer` agent. Apply every "must fix". If the verdict is **Rework**, go back to step 4 once; after a second **Rework**, stop and ask the user.
8. **Ship.** Commit code and the round folder (not `test-results/`), push `feat/<slug>`, open a PR whose body lists the acceptance criteria with AR and EN results, links the round files, and notes anything left for the next round. Do not merge.
9. **Hand off.** Tell the user the PR link, what changed, what was found and not fixed, and the ideator's best candidate for the next round.
