// one-off: where do two recording frames differ? (QA #7780 diagnosis)
// usage: node scripts/.shots/framediff.mjs <dirA/run-x-cam> <dirB/run-x-cam> [thr]
//        node scripts/.shots/framediff.mjs --batch <dirA> <dirB> [thr]
// Decoder + compare live in scripts/lib/pngdiff.mjs (shared with
// grindbaselinecheck, #7780 criterion B).
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { compare } from '../lib/pngdiff.mjs'

const args = process.argv.slice(2)
const batch = args[0] === '--batch'
const [pa, pb, thrArg] = batch ? args.slice(1, 4) : args
const THR = thrArg ? +thrArg : 8
const pairs = []
if (batch) {
    for (const d of readdirSync(pa).filter((x) => x.startsWith('run-')).sort()) {
        for (const f of readdirSync(join(pa, d)).filter((x) => x.startsWith('frame-')).sort()) pairs.push([join(pa, d, f), join(pb, d, f), `${d}/${f}`])
        pairs.push([join(pa, d, 'sheet.png'), join(pb, d, 'sheet.png'), `${d}/sheet.png`])
    }
} else pairs.push([pa, pb, pa])
const results = pairs.map(([a, b, name]) => ({ pair: name, ...compare(a, b, THR) }))
const maxOf = Math.max(...results.map((r) => r.maxD || 0))
const worst = results.reduce((w, r) => (r.maxD > (w.maxD || 0) ? r : w), results[0])
console.log(JSON.stringify({ pairs: results.length, thr: THR, globalMaxD: maxOf, worst: worst.pair, perPair: results }, null, 1))