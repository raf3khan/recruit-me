# Moving development to your own computer

Today the app is built in cloud sessions: each thread clones the repo, works on a branch and opens a pull request. That keeps working. This plan adds your computer as a second place to run things, so that the dev server, the tests and the Playwright checks run on a machine that stays put, with your own keys, and that you can also open on your phone.

Nothing in the app needs to change to run locally. Without `DATABASE_URL` it uses an embedded Postgres (PGlite) in `.data/pglite`, and without `ANTHROPIC_API_KEY` it uses the mock model.

## 1. Install once (macOS)

Open **Terminal** and run these one block at a time.

```bash
# Apple's command line tools (git, compilers). A window pops up; click Install.
xcode-select --install

# Homebrew, the Mac package manager. Follow the two "Next steps" lines it prints at the end
# (they add brew to your PATH), then open a new Terminal window.
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Node.js 22 (the version the repo runs on) and the GitHub CLI
brew install node@22 gh
brew link --overwrite --force node@22
node -v                     # should print v22.x

# Sign in to GitHub (choose GitHub.com, HTTPS, and log in with a browser)
gh auth login

# Claude Code
curl -fsSL https://claude.ai/install.sh | bash
claude --version

# Optional: Vercel CLI, to redeploy the hosted test site
npm i -g vercel && vercel login
```

Also install the **Claude desktop app** from [claude.ai/download](https://claude.ai/download). You need it for Remote Control (step 6).

## 2. Get the code

```bash
mkdir -p ~/code && cd ~/code      # any folder works; this guide uses ~/code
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

Find your Mac's address with `ipconfig getifaddr en0` (it looks like `192.168.1.23`), then open `http://<that address>:3000/ar` on the phone. If macOS asks whether `node` may accept incoming connections, click Allow. If Next.js warns about a blocked cross-origin dev request, add that address to `allowedDevOrigins` in `next.config.ts` (local only, do not commit it).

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

- Auto-deploy to Vercel from GitHub needs the Vercel GitHub app on `raf3khan/recruit-me`. Until then, deploys stay manual.

## Troubleshooting

- **`dyld: Library not loaded ... libsimdjson` (or any crash from `/opt/homebrew/Cellar/node/...`)**: an older, broken Homebrew `node` is in front of Node 22. Run `brew unlink node && brew link --overwrite --force node@22 && hash -r`, then check `node -v` shows v22.
