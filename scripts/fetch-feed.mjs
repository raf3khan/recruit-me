#!/usr/bin/env node
/**
 * Runs the job feed once against a running app (free public job boards only).
 *
 *   npm run dev                 # in another terminal
 *   npm run feed:fetch          # BASE_URL=http://localhost:3000 by default
 *
 * It goes through the dev server on purpose: without DATABASE_URL the app uses PGlite
 * in .data/pglite, and a second process can't open the same folder.
 * Sends CRON_SECRET as a Bearer token when it is set.
 */
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const headers = process.env.CRON_SECRET ? { authorization: `Bearer ${process.env.CRON_SECRET}` } : {};

const res = await fetch(`${BASE}/api/cron/feed`, { headers });
if (!res.ok) {
  console.error(`Feed run failed: HTTP ${res.status} ${await res.text()}`);
  process.exit(1);
}
const result = await res.json();
for (const b of result.boards) {
  const line = `${b.company.padEnd(24)} ${b.ats.padEnd(16)} fetched ${String(b.fetched).padStart(4)}  gcc ${String(b.gcc).padStart(4)}  new ${String(b.added).padStart(4)}  closed ${String(b.closed).padStart(3)}`;
  console.log(b.error ? `${line}  ERROR ${b.error}` : line);
}
const failed = result.boards.filter((b) => b.error).length;
console.log(`\n${result.boards.length} boards, ${failed} failed, ${result.deleted} old jobs deleted.`);
