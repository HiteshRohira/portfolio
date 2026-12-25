#!/usr/bin/env node

// Builds src/data/ai-usage.json from the summary T3 Code's usage view caches
// (~/.t3/userdata/usage-summary-cache-v*.json), so the numbers match the app.
// Open the 30d usage view first to refresh that cache.
//
// The cache only covers the machine it is on. To combine machines like the
// mobile app does, pass copies of the other machines' cache files:
//   npm run usage:update -- path/to/other-machine-cache.json
//
// Tokens = uncached input + cached input + cache writes + output (reasoning is already in output).

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = resolve(projectRoot, "src/data/ai-usage.json");
const days = Number(process.env.AI_USAGE_DAYS ?? 30);
const t3Dir = process.env.T3_USERDATA ?? join(homedir(), ".t3/userdata");

const PROVIDERS = ["claude", "antigravity", "codex", "opencode"];

function dayRange(from, to) {
  const out = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  while (cursor.toISOString().slice(0, 10) <= to) {
    out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

function localCachePath() {
  const files = readdirSync(t3Dir)
    .map((name) => ({ name, version: /^usage-summary-cache-v(\d+)\.json$/.exec(name)?.[1] }))
    .filter((file) => file.version !== undefined)
    .sort((a, b) => Number(b.version) - Number(a.version));
  if (!files.length) throw new Error(`No T3 Code usage summary cache found in ${t3Dir}. Open T3 Code's usage view once.`);
  return join(t3Dir, files[0].name);
}

const readSummaries = (path) => JSON.parse(readFileSync(path, "utf8")).entries.map((entry) => entry.summary);

const localPath = localCachePath();
const local = readSummaries(localPath)
  .filter((s) => dayRange(s.sinceDay, s.untilDay).length === days)
  .sort((a, b) => b.readAt.localeCompare(a.readAt))[0];
if (!local) throw new Error(`No ${days}-day summary in ${localPath}. Open the ${days}d usage view in T3 Code.`);
const { sinceDay: from, untilDay: to } = local;

const others = process.argv.slice(2).map((path) => {
  const match = readSummaries(path)
    .filter((s) => s.sinceDay === from && s.untilDay === to)
    .sort((a, b) => b.readAt.localeCompare(a.readAt))[0];
  if (!match) throw new Error(`${path} has no summary for ${from} → ${to}`);
  return match;
});

const range = dayRange(from, to);
const zero = () => Object.fromEntries(PROVIDERS.map((provider) => [provider, 0]));
const daily = new Map(range.map((day) => [day, zero()]));
const sessions = zero();

for (const summary of [local, ...others]) {
  for (const { day, provider, totals } of summary.buckets) {
    if (!PROVIDERS.includes(provider) || !daily.has(day)) continue;
    daily.get(day)[provider] +=
      totals.uncachedInputTokens + totals.cachedInputTokens + totals.cacheCreationTokens + totals.outputTokens;
  }
  for (const { fingerprint, distinctSessions } of summary.sources) {
    if (PROVIDERS.includes(fingerprint.provider)) sessions[fingerprint.provider] += distinctSessions;
  }
}

const providers = Object.fromEntries(
  PROVIDERS.map((provider) => [
    provider,
    {
      tokens: range.reduce((sum, day) => sum + daily.get(day)[provider], 0),
      sessions: sessions[provider],
    },
  ]),
);

const result = {
  updatedAt: local.readAt,
  source: "T3 Code usage summary",
  from,
  to,
  totalTokens: PROVIDERS.reduce((sum, p) => sum + providers[p].tokens, 0),
  totalSessions: PROVIDERS.reduce((sum, p) => sum + providers[p].sessions, 0),
  providers,
  days: range.map((date) => ({ date, ...daily.get(date) })),
};

writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(
  `Updated ${from} → ${to} from ${1 + others.length} machine(s): ${(result.totalTokens / 1e9).toFixed(2)}B tokens, ${result.totalSessions} sessions`,
);
for (const p of PROVIDERS) {
  console.log(`  ${p}: ${(providers[p].tokens / 1e6).toFixed(1)}M tokens, ${providers[p].sessions} sessions`);
}
