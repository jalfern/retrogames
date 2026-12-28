// tmdvoicecheck — #12071: the TALK ME DOWN event→voice contract, static half.
//
// The sim pushes `{ k: '...' }` events; the shell voices them through the
// audio.js table (`sfx[f.k]()` in index.jsx, with the dialTurn special case).
// A pushed k with no table key is a SILENT EVENT — the player sees the
// action, the pad rumbles, the speakers stay quiet. That is exactly the
// class DOUBLE DRAGON shipped for five weeks (S1 pushed `billy_die` while
// the table named the voice `die`; fixed at aba4ff3, pinned by ddragoncheck's
// no-silent-events net, #12029). RType carries the same contract pinned by
// rtypecheck's #8977 "no silent ceremonies" net. This is TMD's leg: the
// title was audited clean on 2026-12-28 (#12071) and this net keeps it clean.
//
// Three laws, pure Node, no browser:
//   1. no silent events — every literal k the title pushes has an audio.js key
//      (the scan covers EVERY file in the game dir, not just the engine: the
//      shell pushes events too in sibling titles, and RType's net learning
//      that the hard way is why this one starts whole)
//   2. no dynamic keys — a `k:` built from a variable cannot be pinned
//      statically, so the engine pushes literals only (today: 12/12 are)
//   3. every direct sfx.X call site names a real voice — the shell's own
//      table reads (sfx.start, sfx.heard, …) are part of the contract too
//
// Size floors keep the laws honest: a scan that finds nothing passes
// vacuously (#8977's own lesson), so the event set and the table must still
// be full-sized.
//
//   npm run tmdvoicecheck
//
// Can-fail proof (2026-12-28, #12071): delete the `safe()` key from
// audio.js by hand → law 1 goes red naming `safe`; restore → green.
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIR = join(ROOT, 'src/games/TalkMeDown')

let failures = 0
const check = (name, ok, detail) => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
    if (!ok) failures++
}

// --- the shell's side: the audio.js sfx table (method-shorthand keys) ---
const audioSrc = readFileSync(join(DIR, 'audio.js'), 'utf8')
const keys = new Set([...audioSrc.matchAll(/^\s{4}([A-Za-z_][\w]*)\s*\(\)\s*\{/gm)].map((m) => m[1]))
check('#12071 the table is full-sized — audio.js names at least 20 voices',
    keys.size >= 20, `${keys.size} keys`)

// --- the event side: literal k values pushed anywhere in the title ---
const files = readdirSync(DIR).filter((f) => /\.(js|jsx)$/.test(f))
const pushed = new Map() // k -> first file:line
const dynamic = [] // k: built from a variable — unpinnable, named loudly
for (const f of files) {
    const src = readFileSync(join(DIR, f), 'utf8')
    const lineOf = (idx) => src.slice(0, idx).split('\n').length
    // whole-source scans: \s spans newlines, so a push that wraps lines is
    // still seen (rtypecheck's #8977 learned paren-balancing the hard way)
    for (const m of src.matchAll(/events\.push\(\{\s*k:\s*'([^']+)'/g)) {
        if (!pushed.has(m[1])) pushed.set(m[1], `${f}:${lineOf(m.index)}`)
    }
    for (const m of src.matchAll(/events\.push\(\{\s*k:\s*([^'"\s][^},]*)/g)) {
        dynamic.push(`${f}:${lineOf(m.index)} k: ${m[1].trim()}`)
    }
    // shorthand `{ k }` / `{ k, … }` — a variable k, same unpinnable class
    for (const m of src.matchAll(/events\.push\(\{\s*k\s*[,}]/g)) {
        dynamic.push(`${f}:${lineOf(m.index)} k: (shorthand variable)`)
    }
}
const silent = [...pushed.keys()].filter((k) => !keys.has(k))
check('#12071 no silent events — every event the title pushes has an sfx voice',
    silent.length === 0 && pushed.size >= 8,
    silent.length ? `silent: ${silent.map((k) => `${k} (${pushed.get(k)})`).join(', ')}` : `${pushed.size} pushed events, all voiced`)
check('#12071 no dynamic event keys — a variable k cannot be pinned, so the title pushes literals',
    dynamic.length === 0, dynamic.join('; ') || 'all literal')

// --- the shell's direct reads: every sfx.X(...) names a real voice ---
const missing = []
for (const f of files) {
    const src = readFileSync(join(DIR, f), 'utf8')
    for (const m of src.matchAll(/\bsfx\.([A-Za-z_][\w]*)\s*\(/g)) {
        if (!keys.has(m[1])) missing.push(`${f}: sfx.${m[1]}`)
    }
}
check('#12071 every direct sfx call names a real voice',
    missing.length === 0, missing.join(', ') || `table of ${keys.size}`)

console.log(failures ? `\ntmdvoicecheck: ${failures} FAIL` : '\ntmdvoicecheck: all laws hold')
process.exit(failures ? 1 : 0)
