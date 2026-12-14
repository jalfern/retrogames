// rostersync.mjs — the one gate on the two roster lists that must never drift:
// the nightly-bot soak roster (scripts/nightlybot.mjs GAMES) and the contract
// roster (scripts/lib/contractGames.mjs). #1525 law: never grow one list
// without the other — six incidents (#1350, #1525, #2000, #2804, #3777, #6472)
// paid for that law, the last of which was ORDER drift the set-only nightlybot
// selftest could not see (#6472; #1568 law: append at the same seat, because
// boredomcheck compares orders). The selftest proved parity only nightly, so
// drift burned a nightly and froze main until the 06:15 cron (#2806): this
// runs at PR time in the `static` job instead.
//
// nightlybot.mjs cannot be imported (its module body launches the fleet), so
// its roster is parsed from source — the same regex the selftest used, which
// matches only inside the GAMES block (verified: 61/61 entries, zero outside).
// contractGames.mjs is pure and imported directly.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))

// `{ id: 'x', path: '/y' }` entries -> `id@path` strings, in source order.
export function parseRoster(src) {
    return [...src.matchAll(/\{ id: '([^']+)', path: '([^']+)'(?:,[^}]*?)?\s*\}/g)].map((m) => `${m[1]}@${m[2]}`)
}

export async function contractRoster() {
    const { GAMES } = await import('./contractGames.mjs')
    return GAMES.map((g) => `${g.id}@${g.path}`)
}

// Set AND order AND dup-free parity between the contract roster and the
// nightlybot roster. Returns a list of problems (empty = in sync).
export function compareRosters(cc, nb) {
    const problems = []
    if (cc.length !== new Set(cc).size) problems.push('contractGames roster has duplicate seats')
    if (nb.length !== new Set(nb).size) problems.push('nightlybot roster has duplicate seats')
    const miss = cc.filter((s) => !nb.includes(s))
    const extra = nb.filter((s) => !cc.includes(s))
    if (miss.length) problems.push(`missing from nightlybot: ${miss.join(', ')}`)
    if (extra.length) problems.push(`extra in nightlybot: ${extra.join(', ')}`)
    // Order only matters once the sets agree — otherwise the seat diff above
    // is the actionable report (and #6472: order drift alone slipped past the
    // set-only check, so it gets its own line).
    if (!miss.length && !extra.length) {
        for (let i = 0; i < cc.length; i++) {
            if (cc[i] !== nb[i]) {
                problems.push(`order drift at seat ${i}: contract=${cc[i]} nightlybot=${nb[i]}`)
                break
            }
        }
    }
    return problems
}

export async function rosterSyncProblems() {
    const nbSrc = readFileSync(join(HERE, '..', '..', 'scripts', 'nightlybot.mjs'), 'utf8')
    const [cc, nb] = [await contractRoster(), parseRoster(nbSrc)]
    return compareRosters(cc, nb)
}

// CLI (#2806): `npm run rostersync` — exit 0 in sync, 1 with the drift report.
// Node builtins only, so the `static` job runs it before `npm ci` (same slot
// as muteguardcheck; docs-only PRs face it too).
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
    const problems = await rosterSyncProblems()
    if (problems.length) {
        console.error('ROSTER DRIFT — nightlybot GAMES vs scripts/lib/contractGames.mjs (#1525 law: never grow one list without the other; append at the same seat, #1568):')
        for (const p of problems) console.error(`  - ${p}`)
        process.exit(1)
    }
    const { GAMES } = await import('./contractGames.mjs')
    console.log(`rostersync: ${GAMES.length} seats in parity (set + order)`)
}