// GAP-CLOSURE SWEEP — the phantom-work channel, pinned (#9710 experiment).
//
//   npm run gapclosurecheck          # sweep every game README
//
// The picker (lib/idle.mjs parseGaps) declines a gap bullet only when its
// text matches one of the CLOSED-by laws (CLOSED by #N, CLOSED (#N,
// SHIPPED (#N, (#N, shipped) — #9961, named-unit closures, Restored,
// BLOCKED/DISCLAIMER, ~~). The claim law (lib/idle.mjs claimsClosure, shared
// so fixtures pin it) counts a claim word (closed|shipped|struck|fixed —
// #12212 synced FIXED in with #9966's decline vocabulary) + issue anchor in
// EITHER order.
// A bullet that CLAIMS shipped work but matches no law — "Closed by the
// goal compass (#9437)" (#9705: words between "by" and the hash) or the
// em-dash form "**CLOSED — Flea motion (#9554)**" — survives as an OPEN
// gap, and idle-kick then phantom-kicks a free lane onto completed work
// (the #3672/#3813/#6989/#9961 class: every shape costs a session of lane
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
import { parseGaps, claimsClosure } from './lib/idle.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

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

// FIXTURES (#10037; BARE re-pinned after #10035) — pin the #961 boundary on
// the bullet forms that phantom-kicked on 2026-12-22, so any future
// loosening (or tightening) of the decline laws has to pass them first.
// Text is the bullets' exact shape with code spans flattened (the backticks
// carry no law). The anchored-colon decline law (claim word + `#N` within
// the filter's window) lives in lib/idle.mjs and is pinned by
// neverbudrycheck (#10035); what this fixture pins is the boundary that law
// must NOT cross: a `CLOSED:` with NO issue anchor anywhere in the bullet
// names nothing by design (#961) and must survive. A fixture failure is red
// like the sweep's: the law regressed, and a lane would phantom-kick (or a
// phantom would survive) by the next PR.
const fixtureGaps = (body) => parseGaps(`## Honest gaps (QA polish pass will own these)\n\n- ${body}\n`)
const REWRITTEN = '(scout 2026-12-22, #9799 round 16) The pause card had no picture of the vale.** Fresh eyes at 1280x720 walked the four help pages and found the wood, the warp roads and the spires existed nowhere on the card. — **CLOSED by #10024**: the pause card now carries a journey map, art.js#drawPauseMap over the SCREENS registry.'
const BARE = 'The pause card had no picture of the vale.** Fresh eyes at 1280x720 walked the four help pages and found the wood, the warp roads and the spires existed nowhere on the card. CLOSED: the pause card now carries a journey map, art.js#drawPauseMap over the SCREENS registry.'
const RUNOFF = 'CLOSED (#10009, scout slot c 2026-12-22, round 5): coverage closed, no new gap — the rest ruled out by play:** ten browser sessions, zero pageerrors.'
const fixtureFail = []
if (fixtureGaps(REWRITTEN).length !== 0) fixtureFail.push('the rewritten — **CLOSED by #10024**: form must be declined by parseGaps (#10037 defect 1)')
if (!claimsClosure(REWRITTEN)) fixtureFail.push('the rewritten form must satisfy the sweep claim law too — the prescription: "parseGaps then declines it and claimsClosure sees the claim"')
if (fixtureGaps(BARE).length !== 1) fixtureFail.push('bare CLOSED: prose must NOT be declined — a bare CLOSED with no anchor names nothing by design (#961); the durable fix is the rewrite, not a looser law (#10037)')
if (claimsClosure(BARE)) fixtureFail.push('bare prose must stay unswept (no anchor anywhere in the bullet for the claim law to catch) — known limitation; the tolerated list is for anchored claims only (EraHop #7476)')
if (fixtureGaps(RUNOFF).length !== 0) fixtureFail.push('the CLOSED (#10009, …) run-off form must be declined by parseGaps (#10037 defect 2)')
// #12212: the GravelYard phantom class — a FIXED claim no decline law reaches
// ("FIXED on this branch (#N" — words between FIXED and the paren) survives
// parseGaps, and the sweep must SEE the claim: FIXED joined the decline
// marker vocabulary in #9966, claimsClosure follows (#12212 synced it). The
// re-marked form is the drain — it must decline.
const FIXEDBRANCH = '**FIXED on this branch (#12007, PR #12011 — lands when the freeze clears): phone landscape cropped the whole info layer off-screen.**'
const FIXEDREMARKED = '**FIXED (#12007, PR #12011 — merged): phone landscape cropped the whole info layer off-screen.**'
if (fixtureGaps(FIXEDBRANCH).length !== 1) fixtureFail.push('the FIXED-on-this-branch form must survive parseGaps (no decline law reaches it) — that survival is the phantom class')
if (!claimsClosure(FIXEDBRANCH)) fixtureFail.push('claimsClosure must see the FIXED claim — the sweep blind to #9966\'s own marker vocabulary let the GravelYard phantom kick for days (#12212)')
if (fixtureGaps(FIXEDREMARKED).length !== 0) fixtureFail.push('the re-marked FIXED (#N form must be declined by parseGaps — the drain')
// #13399: the Excitebike scout-receipt head — the #9705 class in the wild
// ("CLOSED by the scout r4 PR (#13338 item 2, …)": words between "by" and
// the anchor). Merged in #13393 (1905921, 2027-01-02); no decline law
// reaches the raw head — `CLOSED by #\d+` and the #10147 adjacency law need
// the hash adjacent to "by", the named-unit law needs its vocabulary right
// after "by", and the #11963 scout-round law needs the `(#N, scout round N)
// — **CLOSED**` ordering this bullet inverts — so it phantom-kicked slot b's
// session start (`KICK EXCITEBIKE 0 weak` on shipped work). The sweep missed
// it at merge time because #13393's game-only diff scoped no `core` key and
// the gate skipped the step (#13400). The class stays unwidowed by design
// (#10037: "the durable fix is the rewrite, not a looser law" — a loose
// filler law would also decline genuine gaps that quote a closure), so the
// drain is the re-mark — shipped in #13398 (dc71589), which moved the head
// to the `CLOSED (#N …)` form the Outpost note's prescription names. Both
// edges pin here, the #12212 pair shape: the raw head SURVIVES parseGaps
// (the phantom class the sweep must still see — and claimsClosure sees its
// claim), the re-marked head DECLINES (the drain, as shipped).
const SCOUTHEAD = '**CLOSED by the scout r4 PR (#13338 item 2, 2027-01-02):** SCOUT ROUND 4\'s phone gap — the course readout sat under the thumbs.'
const SCOUTREMARKED = '**CLOSED (#13338 item 2, scout r4 PR, 2027-01-02):** SCOUT ROUND 4\'s phone gap — the course readout sat under the thumbs.'
if (fixtureGaps(SCOUTHEAD).length !== 1) fixtureFail.push('the raw scout-receipt head must survive parseGaps — the #9705 class has no blanket decline law by design (#10037)')
if (!claimsClosure(SCOUTHEAD)) fixtureFail.push('claimsClosure must see the scout-receipt claim — a sweep blind to it cannot drain the phantom (#13399)')
if (fixtureGaps(SCOUTREMARKED).length !== 0) fixtureFail.push('the re-marked CLOSED (#N …) head must be declined by parseGaps — the drain as shipped in #13398 (#13399)')
if (fixtureFail.length) {
    for (const f of fixtureFail) console.error('gapclosurecheck fixture:', f)
    process.exit(1)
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
