// judgecache.mjs — the evidence-keyed judge-answer cache (#10490, cured by
// #11925).
//
// The judge is non-deterministic at temp 0 (continuous batching): the same
// sheets + question can name a different side on each fire, so a re-fire on
// UNCHANGED evidence rotates the blocking quality. #8853's ledger DETECTS the
// rotation (CRITIC-STUCK) but cannot remove its cause — every fire re-rolls
// the dice. This cache removes the cause: every judge call is keyed by the
// evidence it was given (the sheet images + the question + the quality +
// the run index + the leg), and a repeat fire with identical evidence gets
// the SAME answers back — the same majority, the same verdict, no re-roll.
// The gauge becomes a pure function of the evidence.
//
// #11925: the evidence is the RENDERER'S INPUT, not its output. The first
// cut of this cache keyed on the composed sheet's PNG bytes, on the theory
// that two fires composing the same recording produce byte-identical sheets.
// That was luck, not law: Chrome's rasterization is not a stable function
// across fires. Measured on the 2026-12-27 3c32a3a fires (06:53Z vs 14:46Z,
// byte-identical recordings, byte-identical composed HTML): every sheet PNG
// differed — ~0.4% of pixels beyond the ledger's 12/channel tolerance, the
// image tiles jittering while the text bands stayed exact — under the 1%
// stuck threshold, so the ledger called the evidence "substantially
// identical" while the byte-keyed cache missed on EVERY call (49 calls, 0
// hits, twice) and the gauge rotated [board] -> [park]. The 2026-12-23
// d828743 fires (12/12 PNGs identical) were seconds apart; hours apart the
// renderer wanders. Keying on the screenshot keyed on the renderer's mood.
//
// So the key takes an `evidence` array: one deterministic identity string
// per image part, parallel to the parts. The judge builds each sheet's
// identity from its HTML pre-image — the composed page (frames' base64 +
// word band + geometry), which IS a pure function of the recording and the
// call shape (buildSheet returns its sha256). Same recording + same call ->
// same HTML -> same key -> the cached answer replays, renderer jitter or not.
// A fire whose recording MOVED composes different HTML, misses, and is
// judged fresh — the ledger's materiality test and this cache agree on what
// "changed" is. An evidence entry that is missing or not a string falls back
// to hashing that image's bytes (the legacy rule) — fail-open, never a new
// failure mode.
//
// A cache hit is not a judge call: it renders no tokens and costs no seconds,
// and the verdict record says how many answers were reused (meta.cached).
// Errors are never cached — a transient endpoint failure must not freeze.
// The cache is store-backed and durable (the squad store survives reboots and
// sessions); fail-open everywhere — an unreadable or unwritable cache
// degrades to today's behaviour (judge fresh), never a new failure mode.
//
// Leaf on purpose (node:fs/crypto/path only) — the evidence.mjs / zerocall.mjs
// shape: no gh, no network, no Chrome. criticcheck proves the key determinism
// (including #11925's jitter-invariance), the round-trip and the prune
// offline, and section D proves the two-fire reuse end to end through the
// mock endpoint.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Bound the cache: the newest JUDGE_CACHE_MAX entries survive; older ones are
// pruned on write. Evidence is per-recording, so the working set is small —
// the bound is a backstop against an unbounded dir, not a tuning knob.
export const JUDGE_CACHE_MAX = Number(process.env.CRITIC_JUDGE_CACHE_MAX || 4000)

// The cache key of one judge call: sha256 over the call's exact input.
//   parts — the OpenAI-style content array (image_url data URLs + text). The
//     text parts ride as-is; an image part contributes its `evidence` entry
//     when the caller supplies one (#11925: the sheet's HTML pre-image sha —
//     stable across fires that compose the same recording even though
//     Chrome's rasterization wanders), and its data URL otherwise (the legacy
//     rule — the bytes as given).
//   meta — { quality, run, leg, ... } discriminators the parts do not carry:
//     the pair leg's run index keeps the swapped runs distinct (runs 0/2 share
//     an order but are separate samples — collapsing them would weaken the
//     #9707 majority to a 2-group agreement), and the leg keeps the
//     pair/abs/gap calls apart.
//   evidence — optional array of deterministic per-image identity strings,
//     parallel to the image_url parts in `parts`. Entry i replaces the bytes
//     of image part i in the key. A missing/empty/non-string entry falls back
//     to that image's URL (fail-open to the legacy rule).
// Deterministic by construction: same evidence + same parts' text + same meta
// -> same key, whatever the renderer made of the images.
export function judgeCacheKey(parts, meta = {}, evidence = null) {
  const h = createHash('sha256')
  let imgIdx = 0
  for (const p of Array.isArray(parts) ? parts : []) {
    if (p && p.type === 'image_url' && p.image_url && typeof p.image_url.url === 'string') {
      const ev = Array.isArray(evidence) ? evidence[imgIdx++] : null
      if (typeof ev === 'string' && ev) {
        h.update('ev\u0000')
        h.update(ev)
        h.update('\u0000')
      } else {
        h.update('img\u0000')
        h.update(p.image_url.url)
        h.update('\u0000')
      }
    } else if (p && p.type === 'text' && typeof p.text === 'string') {
      h.update('txt\u0000')
      h.update(p.text)
      h.update('\u0000')
    } else {
      h.update('raw\u0000')
      h.update(JSON.stringify(p))
      h.update('\u0000')
    }
  }
  h.update('meta\u0000')
  h.update(JSON.stringify(meta))
  return h.digest('hex')
}

// The store-backed cache for one squad: <storeRoot>/<slug>/judge-cache/<key>.json.
// get(key) -> the stored entry ({ text, secs, promptTokens, completionTokens })
// or null; set(key, entry) writes it and prunes. Every method fails open —
// a cache that cannot be read or written degrades to judging fresh, never a
// new failure mode (the same posture as the ledger and the store filing).
export function makeJudgeCache(storeRoot, slug) {
  const dir = join(storeRoot, slug, 'judge-cache')
  const pathOf = (key) => join(dir, `${key}.json`)
  return {
    dir,
    get(key) {
      try {
        const rec = JSON.parse(readFileSync(pathOf(key), 'utf8'))
        return rec && typeof rec.text === 'string' ? rec : null
      } catch { return null }
    },
    set(key, entry) {
      try {
        mkdirSync(dir, { recursive: true })
        writeFileSync(pathOf(key), JSON.stringify(entry))
        pruneJudgeCache(dir)
      } catch { /* fail-open */ }
    },
  }
}

// Prune to the newest JUDGE_CACHE_MAX entries by mtime (a hit does not refresh
// the mtime — the bound is a backstop, not an LRU). Fail-open: a prune that
// cannot run leaves the dir as it is. Returns the number removed.
export function pruneJudgeCache(dir) {
  try {
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
    if (files.length <= JUDGE_CACHE_MAX) return 0
    const sized = files
      .map((f) => ({ f, m: safeMtime(join(dir, f)) }))
      .sort((a, b) => a.m - b.m)
    let removed = 0
    for (const { f } of sized.slice(0, files.length - JUDGE_CACHE_MAX)) {
      try { rmSync(join(dir, f)); removed++ } catch { /* keep going */ }
    }
    return removed
  } catch { return 0 }
}

function safeMtime(p) {
  try { return statSync(p).mtimeMs } catch { return 0 }
}

// Is the cache enabled for this fire? --store names the squad (the seat always
// passes it); CRITIC_JUDGE_CACHE=0/false/no/off disables it outright (the
// #8462 sick-endpoint check runs with it off — a dead fire must stay dead,
// not render from a stale cache). Fail-open: an unreadable env value leaves
// the cache on.
export function judgeCacheEnabled(slug) {
  const v = process.env.CRITIC_JUDGE_CACHE
  if (v != null && /^(0|false|no|off)$/i.test(String(v).trim())) return false
  return Boolean(slug)
}
