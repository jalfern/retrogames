// GAP-CLOSURE SWEEP — the phantom-work channel, pinned (#9710 experiment).
//
//   npm run gapclosurecheck          # sweep every game README
//
// The picker (lib/idle.mjs parseGaps) declines a gap bullet only when its
// text matches one of the CLOSED-by laws (CLOSED by #N, CLOSED (#N,
// SHIPPED (#N, named-unit closures, Restored, BLOCKED/DISCLAIMER, ~~).
// A bullet that CLAIMS shipped work but matches no law — "Closed by the
// goal compass (#9437)" (#9705: words between "by" and the hash) or the
// em-dash form "**CLOSED — Flea motion (#9554)**" — survives as an OPEN
// gap, and idle-kick then phantom-kicks a free lane onto completed work
// (the #3672/#3813/#6989 class: every shape costs a session of lane
// intelligence re-discovering shipped work, and reads as a dead shelf).
//
// This sweep runs parseGaps over every game README and flags the survivors
// that claim closure. Known-latent cases live in
// scripts/gapclosure-tolerated.json — the quarantine.json shape: one entry
// per case, naming the owning issue and a reason. The list is a drain, not
// a home: an entry whose bullet was re-marked prints a stale note
// (ADVISORY, never red — a shipped fix must not freeze main) and the next
// PR touching that README deletes it.
//
// Exit 1 only on a NEW non-tolerated claim — that red is the point: the
// bullet would phantom-kick a lane, and static catches it at the PR that
// wrote it. Known limitation (v1): the claim must name an issue (#N) — a
// bare "CLOSED" with no anchor names nothing by design (#961 law) and is
// not swept. Pure text, offline, ~1 s; no network, no GitHub calls.

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseGaps } from './lib/idle.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// A bullet claims closure when its HEAD (first 400 chars) carries a claim
// word within 60 chars of an issue anchor ("CLOSED — X (#N)", "Closed by X
// (#N)", "STRUCK — shipped … (#N)"). The head window is the law, measured
// 2026-12-21: every known phantom form leads with its claim inside the first
// 320 chars (MarbleMadness #9437 at 320, Centipede #9554 at 0, EraHop #7476
// at ~130), while the measured false-positive pair buries theirs deep in
// long prose — CometDriftHD's OPEN-flagged audit bullet at char 1120,
// BubbleBobble's 22K-char pilot-ceiling changelog at 4132. The 400 window
// keeps a 2.8x margin over the nearest FP. Known limitation (v1): a claim
// buried past char 400 slips through; the tolerant list and the weekly
// audit are the safety net. A bare "CLOSED" with no anchor names nothing
// by design (#961 law) and is not swept.
const claimsClosure = (g) => /(?:closed|shipped|struck)[^.]{0,60}#\d+/i.test(g.slice(0, 400))

const toleratedPath = join(root, 'scripts', 'gapclosure-tolerated.json')
const tolerated = existsSync(toleratedPath)
    ? JSON.parse(readFileSync(toleratedPath, 'utf8'))
    : []
for (const t of tolerated) {
    if (!t.readme || !t.issue || !t.reason) {
        console.error('gapclosurecheck: tolerated entry missing readme/issue/reason:', JSON.stringify(t))
        process.exit(1)
    }
}

const readmes = []
for (const dir of ['src/games', 'public/demos']) {
    const base = join(root, dir)
    if (!existsSync(base)) continue
    for (const name of readdirSync(base)) {
        const rel = join(dir, name, 'README.md')
        if (existsSync(join(root, rel))) readmes.push(rel)
    }
}

const flagged = []
const used = new Set()
for (const rel of readmes) {
    for (const g of parseGaps(readFileSync(join(root, rel), 'utf8'))) {
        if (!claimsClosure(g)) continue
        const tol = tolerated.find((t) => t.readme === rel && g.includes(`#${t.issue}`))
        if (tol) { used.add(tol); continue }
        flagged.push({ rel, gap: g })
    }
}

const stale = tolerated.filter((t) => !used.has(t))
for (const t of stale) {
    console.log(`note: stale tolerated entry — its bullet was re-marked or the README changed; delete it: ${t.readme} #${t.issue} (${t.reason})`)
}
for (const f of flagged) {
    console.log(`PHANTOM: ${f.rel}: ${f.gap.slice(0, 120)}`)
}
console.log(`gapclosurecheck: ${readmes.length} READMEs swept, ${flagged.length} open phantom(s), ${tolerated.length - stale.length} tolerated, ${stale.length} stale`)
process.exit(flagged.length ? 1 : 0)
