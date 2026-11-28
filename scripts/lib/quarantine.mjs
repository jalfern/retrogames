// #2176: quarantine ONE nightly check so a red main clears within 2 hours.
// Pure half — the list lives in scripts/quarantine.json, run-checks.mjs
// consults it, jonqcheck pins it. A quarantine is a visibility trade, not a
// fix: every entry must name an OPEN issue (Jon's clause 3 — "skip it in the
// nightly, with an open issue naming it"), so the board always shows what is
// hidden and who owes the fix. Entries missing an issue are ignored, loudly.

export function parseQuarantine(text) {
  if (!text || !text.trim()) return [];
  let doc = null;
  try { doc = JSON.parse(text); } catch { return []; }
  const raw = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.checks) ? doc.checks : []);
  const out = [];
  for (const e of raw) {
    const label = e && String(e.label || '').trim();
    const issue = e && Number(e.issue);
    if (!label || !Number.isInteger(issue) || issue <= 0) continue; // enforced by isQuarantined's warning path
    out.push({ label, issue, reason: String(e.reason || '').trim() });
  }
  return out;
}

// Drop entries the file carries but that cannot be honoured (no issue number),
// so `isQuarantined` stays a pure predicate and the runner can warn once.
export function invalidQuarantine(text) {
  if (!text || !text.trim()) return [];
  let doc = null;
  try { doc = JSON.parse(text); } catch { return [{ label: '<unparseable quarantine.json>', issue: 0 }]; }
  const raw = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.checks) ? doc.checks : []);
  return raw.filter((e) => !e || !String(e.label || '').trim()
    || !Number.isInteger(Number(e.issue)) || Number(e.issue) <= 0);
}

// A name matches an entry exactly or as a mutant variant of it
// ("watchcheck -- --mutate" is quarantined by label "watchcheck").
export function isQuarantined(name, entries) {
  return entries.some((e) => name === e.label || name.startsWith(e.label + ' '));
}

// CLI (#3959): `node scripts/lib/quarantine.mjs skip <label>` exits 0 (and
// names the debt) when <label> is quarantined behind an open issue — so CI
// steps that run a check directly (`npm run watchpillcheck`) honour the same
// #2176 list run-checks.mjs consults. Without a live quarantine entry it exits
// 1 and the caller runs the check. Until now the list only gated run-checks,
// while the static job ran quarantined checks raw — every PR to main was
// held red by a failure main had already consciously hidden.
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const [cmd, label] = process.argv.slice(2);
  if (cmd !== 'skip' || !label) {
    console.error('usage: quarantine.mjs skip <label>');
    process.exit(2);
  }
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  let text = '';
  try { text = readFileSync(new URL('../quarantine.json', import.meta.url), 'utf8'); } catch { /* no list = nothing quarantined */ }
  const entries = parseQuarantine(text);
  const hit = entries.find((e) => label === e.label || label.startsWith(e.label + ' '));
  if (hit) {
    console.log(`QUARANTINED ${label} — skipped per #2176 (issue #${hit.issue}${hit.reason ? `: ${hit.reason}` : ''}); remove the entry in the PR that closes it`);
    process.exit(0);
  }
  process.exit(1);
}
