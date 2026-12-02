# Moving development to your own computer

Today the app is built in cloud sessions: each thread clones the repo, works on a branch and opens a pull request. That keeps working. This plan adds your computer as a second place to run things, so that the dev server, the tests and the Playwright checks run on a machine that stays put, with your own keys, and that you can also open on your phone.

Nothing in the app needs to change to run locally. Without `DATABASE_URL` it uses an embedded Postgres (PGlite) in `.data/pglite`, and without `ANTHROPIC_API_KEY` it uses the mock model.

## 1. Install once

| Tool | Why | How |
|---|---|---|
| Node.js 22 LTS | runs the app (the repo is tested on 22) | [nodejs.org](https://nodejs.org) installer, or `nvm install 22` / `fnm install 22` |
| Git | clone and branches | macOS: `xcode-select --install`. Windows: Git for Windows, or work inside WSL (Ubuntu) |
| GitHub CLI (`gh`) | clone the private repo, open PRs | [cli.github.com](https://cli.github.com), then `gh auth login` |
| Claude Code | the same agent you use in threads, running in the repo | macOS/Linux/WSL: `curl -fsSL https://claude.ai/install.sh \| bash`. Windows PowerShell: `irm https://claude.ai/install.ps1 \| iex` |
| Claude desktop app | Remote Control, so project threads can run builds on your computer | [claude.ai/download](https://claude.ai/download) |
| Vercel CLI (optional) | redeploy the hosted test site | `npm i -g vercel`, then `vercel login` |

On Windows, WSL is the smoother path: PGlite, Playwright and the shell scripts in this repo all assume a Unix shell.

## 2. Get the code

```bash
gh repo clone raf3khan/recruit-me
cd recruit-me
npm ci
npx playwright install chromium   # browser for the tester agent's checks (one time)
```

## 3. Secrets

```bash
cp .env.example .env.local
```

`.env.local` is ignored by git (`.env*` in `.gitignore`). Fill only what you need:

- `ANTHROPIC_API_KEY`: real tailoring instead of the mock. Create it at console.anthropic.com and set a monthly spend limit there.
- Leave `DATABASE_URL` empty. Local data then lives in `.data/pglite`, and deleting that folder resets it. Do not point your laptop at the Neon database of the hosted test site: a local migration or a reset would hit the shared copy.
- Leave the Paddle variables empty. Checkout is then mocked and switches you to Plus at once. Use Paddle sandbox keys only when you work on billing.
- Do not set `TEST_MODE`. Development already shows sign-in codes and the sample buttons.

Keep the real values in a password manager, not in notes or chat. If a key ever lands in a commit, rotate it.

## 4. Run it

```bash
npm run dev                          # http://localhost:3000 (goes to /ar)
```

To try it on your phone over home Wi-Fi:

```bash
npm run dev -- -H 0.0.0.0
```

Then open `http://<your computer's local IP>:3000/ar` on the phone. If Next.js warns about a blocked cross-origin dev request, add that address to `allowedDevOrigins` in `next.config.ts` (local only, do not commit it).

Checks, the same ones a pull request needs:

```bash
npm test            # unit tests, no network
npm run typecheck
npm run lint
npm run build
```

## 5. Claude Code on your computer

Run `claude` inside the `recruit-me` folder. It reads `CLAUDE.md` (project rules) and loads the agents in `.claude/agents/` automatically. To run a full round of the product loop:

```
/product-loop add a "saved jobs" filter
```

or with no topic, and the ideator proposes one. See [.claude/agents/README.md](../.claude/agents/README.md) for what each agent does.

## 6. Let project threads use your computer (Remote Control)

In the Claude desktop app: **Settings > Claude Code > Remote Control > Add folder**, and choose the `recruit-me` folder. After that, a thread in this project can start a session on your computer to run the dev server, the tests or a build there, with your `.env.local`. You approve each start, and the computer has to stay on and awake while it runs.

Pure code work (reading, editing, opening PRs) can keep running in the cloud. The rule of thumb:

| Work | Where |
|---|---|
| Writing code, small PRs, reviews | cloud thread (as now) |
| Dev server you want to click through, full test suite, `npm run build`, Playwright with a real API key | your computer, through Remote Control or your own `claude` |
| Redeploying the hosted test site | your computer: `vercel deploy --prod` from `main` |

## 7. Keeping both in step

- Always start from `main`: `git switch main && git pull`, then `git switch -c feat/<topic>`.
- Push the branch and open a PR. Cloud threads and your computer then see the same work.
- Don't commit `.env.local`, `.data/`, `test-results/` or screenshots.
- The block that `next dev` writes into `AGENTS.md` is expected. Commit it if it appears.

## Open choices

- Your operating system decides step 1 (macOS vs Windows with WSL). Tell a thread which one, and it can give you exact commands.
- Auto-deploy to Vercel from GitHub needs the Vercel GitHub app on `raf3khan/recruit-me`. Until then, deploys stay manual.
