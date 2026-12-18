// evidence.mjs — the automated-evidence class (#8459), as a dependency-free leaf.
//
// Jon's #8342 answer (2026-12-17): menu and "more content" changes — the DOM
// slices the canvas recorder cannot see — "pass on an automated check that the
// thing is really there and reachable, instead of a before/after picture the
// reviewer cannot see." #8522 item 4 (Jon, 2026-12-17) extends the class to
// `measured`: a slice whose change is a measured number (speed, time to
// recover, hills crested) passes on the posted before/after numbers from its
// pinned check — same machinery, the check's output IS the judgment. This
// module is the class's whole machinery on one side of the wire: the writer
// (scripts/critic.mjs evidence) files the record and builds the marker; the
// gate (lib/criticgate.mjs) verifies it. The gate side is ONE function —
// validateEvidenceRecord — so the trust rule is unit-testable without a
// sandbox.
//
// It is a leaf on purpose — node:fs/crypto/path only, the zerocall.mjs shape —
// because it rides into the merge sandboxes (mergecheck/criticcheck copy it
// next to criticgate.mjs). A record that is missing, unreadable, non-JSON,
// hash-mismatched, for another PR/head/check, or not a PASS never gates: the
// fail-closed direction needs no proof (#7995; #3120: silence never merges).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'

// The store-relative path of an evidence record: <slug>/evidence/<head>/evidence-<stamp>.json
// (the verdicts/ shape of #7995 item 5, one directory over).
export function evidenceStoreRel(slug, headSha, stamp) {
  return `${slug}/evidence/${headSha}/evidence-${stamp}.json`
}

// The gate's store-path law for evidence records (the verdict law's sibling).
export const EVIDENCE_STORE_RE = /^[\w.-]+\/evidence\/[\w.-]+\/evidence-[\w.-]+\.json$/

// File the record and answer its sha256 (the marker's `sha256:` line). The
// bytes written ARE the hashed bytes — no separator between file and proof.
export function fileEvidenceRecord(storeRoot, storeRel, record) {
  const p = join(storeRoot, storeRel)
  mkdirSync(dirname(p), { recursive: true })
  const bytes = Buffer.from(JSON.stringify(record, null, 2))
  writeFileSync(p, bytes)
  return { path: p, sha256: createHash('sha256').update(bytes).digest('hex') }
}

// The marker the writer posts on the PR — the EVIDENCE sibling of the CRITIC
// marker: class, the check that ran, the head it ran at, the store pointer,
// the hash. The gate re-reads the file and re-hashes it (#7995 item 5).
// The class is `automated` (#8342/#8459) or `measured` (#8522 item 4).
export function evidenceMarker({ check, headSha, storeRel, sha256, evidence = 'automated' }) {
  return [
    `EVIDENCE: ${evidence} (head ${String(headSha).slice(0, 7)})`,
    `check: ${check}`,
    `head: ${headSha}`,
    `store: ${storeRel}`,
    `sha256: ${sha256}`,
  ].join('\n')
}

// The gate's whole verification in one function. Every failure is a reason
// the merge does not fire; the caller turns {ok:false, why} into its block(2).
// Inputs: the marker's store:/sha256: lines plus THIS PR's number, head and
// the slice meta's named check.
export function validateEvidenceRecord({ storeRoot, storeRel, sha256, pr, headSha, check }) {
  if (!storeRel || !EVIDENCE_STORE_RE.test(storeRel)) {
    return { ok: false, why: `the EVIDENCE marker is not store-shaped (store: line "${storeRel || ''}") — an automated check is only as good as the record behind it (#8342; #7995)` }
  }
  if (!sha256 || !/^[0-9a-f]{64}$/i.test(String(sha256))) {
    return { ok: false, why: 'the EVIDENCE marker carries no valid sha256: line — a comment is not a verdict (#7995 item 5)' }
  }
  let bytes
  try {
    bytes = readFileSync(join(storeRoot, storeRel))
  } catch {
    return { ok: false, why: `cannot read the store record behind the EVIDENCE marker (${join(storeRoot, storeRel)}) — refusing to merge without a verifiable check (#8342; #3120: silence never merges)` }
  }
  const hash = createHash('sha256').update(bytes).digest('hex')
  if (hash !== String(sha256).toLowerCase()) {
    return { ok: false, why: `the EVIDENCE marker's sha256 does not match the store record — marker ${String(sha256).slice(0, 12)}…, file ${hash.slice(0, 12)}…: the marker and the record disagree; nothing merges (#7995)` }
  }
  let rec
  try {
    rec = JSON.parse(bytes.toString('utf8'))
  } catch {
    return { ok: false, why: 'the store record behind the EVIDENCE marker is not JSON — refusing to merge (#8342)' }
  }
  if (!rec || rec.kind !== 'evidence' || !['automated', 'measured'].includes(String(rec.evidence || ''))) {
    return { ok: false, why: 'the store record is not an evidence record (class automated or measured) — the class decides what gates (#8342; #8522 item 4)' }
  }
  if (String(rec.verdict || '').toUpperCase() !== 'PASS' || Number(rec.exit) !== 0) {
    return { ok: false, why: `the store record says verdict=${rec.verdict || '?'} exit=${rec.exit ?? '?'} — only a passing check gates; a failed one files no record at all (#8342)` }
  }
  if (pr != null && rec.pr != null && String(rec.pr) !== String(pr)) {
    return { ok: false, why: `the store record is for PR #${rec.pr}, not #${pr} — evidence from another PR never gates this merge (#7995)` }
  }
  const rh = String(rec.headSha || '').toLowerCase()
  const h = String(headSha || '').toLowerCase()
  if (rh && h && !h.startsWith(rh.slice(0, 7)) && !rh.startsWith(h.slice(0, 7))) {
    return { ok: false, why: `the store record was recorded at head ${rh.slice(0, 7)}, this PR is at ${h.slice(0, 7)} — stale evidence never gates a merge (#8342)` }
  }
  if (check && String(rec.check || '') !== String(check)) {
    return { ok: false, why: `the store record's check "${rec.check || '?'}" is not the slice's named check "${check}" — the meta names the check that is the judgment (#8342)` }
  }
  return { ok: true, rec }
}