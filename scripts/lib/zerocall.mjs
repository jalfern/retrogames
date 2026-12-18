// zerocall.mjs — the #8462 artifact proof, as a dependency-free leaf.
//
// A critic judge fire whose endpoint produced ZERO successful calls rendered
// no judgment: the marker it posted gates nothing and counts no reject. This
// module answers ONE question for the three readers of a verdict (the gate
// lib/criticgate.mjs, the trigger criticseat.mjs, the fire's own reject
// count scripts/critic.mjs): does this store record prove a zero-call fire?
//
// It is a leaf on purpose — node:fs/crypto/path only — because it rides into
// the merge sandboxes (mergecheck/criticcheck copy it next to criticgate.mjs,
// and forge-merge runs the gate on EVERY merge scenario). Importing the judge
// engine (lib/critic.mjs, with its Chrome ladder) into those sandboxes would
// make the gate's trust rule drag half the harness into a plumbing copy.
//
// The law, and its two exclusions:
//   - a #8294 barReject record makes NO judge calls by design and IS a
//     judgment (of the slice's own meta) — never an artifact. (#8522 retired
//     the class — every fire judges now — but records filed under the old law
//     stay in the store, so the exemption still reads them.)
//   - a record that is missing, unreadable, non-JSON or hash-mismatched is
//     never PROVEN an artifact — callers keep their conservative read (an
//     unverifiable marker still gates; only a sha256-verified zero-call
//     record is dropped).

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

export function zeroCallRecord(storeRoot, storeRel, sha256) {
  if (!storeRel || !sha256) return false
  if (!/^[\w.-]+\/verdicts\/[\w.-]+\/verdict-[\w.-]+\.json$/.test(storeRel)) return false
  let bytes
  try {
    bytes = readFileSync(join(storeRoot, storeRel))
  } catch { return false }
  if (createHash('sha256').update(bytes).digest('hex') !== String(sha256).toLowerCase()) return false
  let rec
  try {
    rec = JSON.parse(bytes.toString('utf8'))
  } catch { return false }
  if (!rec || rec.barReject || !rec.meta) return false
  const calls = Number(rec.meta.calls) || 0
  const errors = Number(rec.meta.errors) || 0
  return calls === 0 || errors >= calls
}