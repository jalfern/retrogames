// GAPDEDUP — one gap, one issue (#7893).
//
// 2026-12-15 night, lanes a + e both drew WHIP & CANDLE gap 0 from the same
// weakestStage window 39s apart and each filed a POLISH issue for it (#7869,
// #7871); lane e shipped, lane a burned a full session closing PR #7891 as a
// duplicate. The ladder keeps drawing the same weakest stage until a gap is
// merged and parseGaps declines it, so with N lanes in flight same-tick
// duplicates are a matter of time.
//
// The fix is a mechanical gap id: a STANDALONE `gap: <dir>#<index>` line on an
// issue body — <dir> + <index> straight from idle.mjs's flagshipStage /
// weakestStage output ({ game, dir, gap, index }). This module is the check
// both ends run:
//
//   node scripts/lib/gapdedup.mjs <issue-number>            claim-time check
//   node scripts/lib/gapdedup.mjs --game <dir> --index <n>  filing-time check
//   node scripts/lib/gapdedup.mjs --selftest                offline fixtures
//
// exit 0 = ok to claim/file — the gap id is unique, the issue carries no gap
//          id, or gh failed. The check FAILS OPEN: a dedup guard must never
//          brick a claim on a network blip, and pre-#7893 issues (no gap line)
//          keep working untouched — the picker's ownsGap fuzzy guard still
//          covers them on the kick side.
// exit 1 = a sibling open issue already owns this gap (its number is printed).
// exit 2 = usage error.

import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const REPO = 'jalfern/retrogames'

// A gap id is a standalone body line: `gap: <Dir>#<index>` — key
// case-insensitive, spaces around the # tolerated. Prose mentions do NOT
// count: only a deliberate id line participates in dedup, so a body that
// merely quotes the format ("add a `gap: X#0` line") is not owned by X#0.
export function parseGapId(body) {
    if (!body) return null
    const m = String(body).match(/^\s*gap:\s*([A-Za-z0-9_-]+)\s*#\s*(\d+)\s*$/im)
    if (!m) return null
    return { dir: m[1], index: Number(m[2]), dirLc: m[1].toLowerCase() }
}

// Same gap = same game dir (case-insensitive — lanes capitalize differently)
// + same honest-gap index. A different gap of the same game is NOT a sibling.
export function sameGap(a, b) {
    return Boolean(a && b) && a.dirLc === b.dirLc && a.index === b.index
}

// Pure sibling search over [{ number, title, body }] — the CLI wraps the gh
// fetch around this, the selftest feeds it fixtures. `exceptNumbers` are the
// issue numbers that must not match (the issue being checked itself).
export function findSiblings(issues, gapId, exceptNumbers = []) {
    const skip = new Set(exceptNumbers.map((n) => String(n)))
    return issues.filter((i) => !skip.has(String(i.number)) && sameGap(parseGapId(i.body), gapId))
}

function ghJson(args) {
    return JSON.parse(execFileSync('gh', args, { encoding: 'utf8' }))
}

// 53 open issues at #7893 time; 500 is generous headroom, gh paginates.
function listOpenIssues() {
    return ghJson(['issue', 'list', '--repo', REPO, '--state', 'open', '--limit', '500',
        '--json', 'number,title,body'])
}

function report(gapId, sibs) {
    if (sibs.length) {
        for (const s of sibs) {
            const title = String(s.title || '').slice(0, 90)
            console.log(`SIBLING #${s.number} — ${title}`)
        }
        const first = sibs[0]
        console.log(`REFUSE: gap ${gapId.dir}#${gapId.index} is already owned by #${first.number}. `
            + 'Pick another gap — or coordinate on that issue instead of filing/claiming a second one.')
        return 1
    }
    console.log(`OK: gap ${gapId.dir}#${gapId.index} is unique among open issues.`)
    // Filing lanes copy the canonical line straight off this output.
    console.log(`gap: ${gapId.dir}#${gapId.index}`)
    return 0
}

function claimCheck(n) {
    const issue = ghJson(['issue', 'view', String(n), '--repo', REPO, '--json', 'number,title,body'])
    const gapId = parseGapId(issue.body)
    if (!gapId) {
        console.log(`OK: #${n} carries no gap: id — nothing to dedup (#7893).`)
        return 0
    }
    return report(gapId, findSiblings(listOpenIssues(), gapId, [n]))
}

function filingCheck(dir, index) {
    const gapId = { dir, index, dirLc: dir.toLowerCase() }
    return report(gapId, findSiblings(listOpenIssues(), gapId))
}

// Offline fixtures — the parse/match logic is the whole risk surface; the gh
// fetch around it is two calls whose failure mode is the fail-open above.
function selftest() {
    let fails = 0
    const t = (name, cond) => {
        console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`)
        if (!cond) fails++
    }
    const g = parseGapId

    // parseGapId
    t('standalone line parses', (() => {
        const r = g('POLISH — Whip & Candle\n\nwhy weakest: score 3\n\ngap: WhipAndCandle#0\n\nquoted gap bullet here')
        return r && r.dir === 'WhipAndCandle' && r.index === 0
    })())
    t('key case + spaces around # tolerated', (() => {
        const r = g('GAP:   SSX #2')
        return r && r.dir === 'SSX' && r.index === 2
    })())
    t('prose mention is not an id', g('see gap: Myst#1 for details') === null)
    t('non-numeric index is not an id', g('gap: Dir#abc') === null)
    t('empty/null body is not an id', g(null) === null && g('') === null)
    t('first id line wins', (() => {
        const r = g('gap: A#1\n\ngap: B#2')
        return r && r.dir === 'A' && r.index === 1
    })())
    t('CRLF body parses', (() => {
        const r = g('body\r\n\r\ngap: WhipAndCandle#0\r\n')
        return r && r.dir === 'WhipAndCandle' && r.index === 0
    })())

    // sameGap
    const w0 = g('gap: WhipAndCandle#0')
    t('dir case-insensitive', sameGap(w0, { dir: 'whipandcandle', index: 0, dirLc: 'whipandcandle' }))
    t('different index is not a sibling', !sameGap(w0, g('gap: WhipAndCandle#1')))
    t('different game is not a sibling', !sameGap(w0, g('gap: SSX#0')))
    t('null is never a sibling', !sameGap(w0, null) && !sameGap(null, w0))

    // findSiblings — the #7893 incident shape: two filings of one gap.
    const issues = [
        { number: 7869, title: 'POLISH — Whip & Candle: bonus room', body: 'gap: WhipAndCandle#0\n\nthe timing-bonus room' },
        { number: 7871, title: 'POLISH — Whip & Candle: hourglass niche', body: 'gap: whipandcandle#0\n\nthe same room, other wording' },
        { number: 100, title: 'POLISH — SSX: other gap', body: 'gap: SSX#1\n\nnot a sibling' },
        { number: 101, title: 'QA — old format, no id', body: 'quotes the gap but carries no gap: line' },
    ]
    t('incident: both filings are siblings of each other', (() => {
        const sibs = findSiblings(issues, w0)
        return sibs.length === 2 && sibs.map((s) => s.number).join(',') === '7869,7871'
    })())
    t('self-exclusion drops the checked issue', (() => {
        const sibs = findSiblings(issues, w0, [7869])
        return sibs.length === 1 && sibs[0].number === 7871
    })())
    t('no-id issues never match', findSiblings([issues[3]], w0).length === 0)
    t('unique gap finds nothing', findSiblings(issues, g('gap: Myst#9')).length === 0)

    console.log(fails ? `SELFTEST: ${fails} FAIL` : `SELFTEST: ALL PASS`)
    return fails ? 1 : 0
}

// CLI -----------------------------------------------------------------------
// Only runs when executed directly — idle.mjs imports parseGapId (#8721),
// and a top-level process.exit here would kill the importer.
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

function usage() {
    console.error('usage: gapdedup.mjs <issue-number> | --game <dir> --index <n> | --selftest')
    process.exit(2)
}

if (isMain) {
    const argv = process.argv.slice(2)
    try {
        if (argv[0] === '--selftest') process.exit(selftest())
        if (argv[0] === '--game') {
            const dir = argv[1]
            const ix = argv.indexOf('--index')
            const index = ix !== -1 ? Number(argv[ix + 1]) : NaN
            if (!dir || !Number.isInteger(index) || index < 0) usage()
            process.exit(filingCheck(dir, index))
        }
        if (/^\d+$/.test(argv[0] || '')) process.exit(claimCheck(argv[0]))
        usage()
    } catch (err) {
        // Fail-open law (#7893): a gh outage warns and passes, it never refuses.
        const msg = String(err.stderr || err.message || err).split('\n')[0].slice(0, 120)
        console.log(`WARN: gapdedup: gh failed (${msg}) — failing open.`)
        process.exit(0)
    }
}