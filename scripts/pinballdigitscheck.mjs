// pinballdigitscheck — the marquee digits are the score a player reads
// (#11845): the seven-seg table in art.js is a constant, so this is a
// constant gate — parse the table AND drawSevenSeg's own bit mapping out of
// the source, rebuild every glyph 0-9 from the standard segment shapes under
// that mapping, and require the table to agree. A table written against a
// different bit order (the #11845 bug: 2/3/5/6/7 painted as wrong glyphs, a
// score of 250 read "0005J0") goes red here; so does a mapping change that
// forgets the table. Node-only, no DOM, no browser: run in seconds.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const artSrc = readFileSync(new URL('../src/games/Pinball/art.js', import.meta.url), 'utf8')

// drawSevenSeg's bit order, taken from its own source (on(0b…) // <seg>) so
// the pin moves with the mapping instead of duplicating it.
const segMap = {}
for (const m of artSrc.matchAll(/on\((0b[01]+)\)\);\s*\/\/ ([a-g])/g)) segMap[m[2]] = Number(m[1])

const tbl = artSrc.match(/export function sevenSegBits[\s\S]*?const table = \[([^\]]+)\]/)
const table = tbl ? tbl[1].split(',').map(s => Number(s.trim())) : []

// The standard seven-segment glyph shapes (a top … g middle).
const GLYPH = {
    0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
    5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
}
const mask = (segs) => segs.split('').reduce((m, s) => m | (segMap[s] || 0), 0)

let fail = 0
const bad = (msg) => { console.error(`FAIL ${msg}`); fail++ }

if (Object.keys(segMap).length !== 7) bad(`drawSevenSeg bit mapping not found (got ${Object.keys(segMap).length} of 7 segments)`)
if (table.length !== 10) bad(`sevenSegBits table has ${table.length} entries, want 10`)
for (let d = 0; d < 10; d++) {
    if (table[d] !== mask(GLYPH[d])) bad(`digit ${d} paints mask ${table[d]} but the glyph "${GLYPH[d]}" is ${mask(GLYPH[d])}`)
}
// and the score string the shell feeds it must round-trip: every digit of
// 0..999999 renders as its own glyph (the #11845 read was "0005J0").
if (!fail) {
    for (const n of [0, 250, 367519, 999999, 202612]) {
        const ds = String(n).padStart(6, '0').split('').map(Number)
        for (const d of ds) if (table[d] !== mask(GLYPH[d])) bad(`score ${n}: digit ${d} wrong`)
    }
}
if (fail) { console.error(`pinballdigitscheck: ${fail} FAIL`); process.exit(1) }
console.log('pinballdigitscheck: ok — all ten marquee glyphs match their digits under drawSevenSeg\'s own bit order')
