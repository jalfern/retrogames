// IDLE-KICK — the warden's empty-queue question (#869, shelf-wide since #1571):
// kick the builder now?
//
// #841 put "never idle" inside the FORGE session, but a session only starts
// when the warden kicks: with an empty TARGET nothing ever kicked and the
// builder sat idle 02:28–08:00 on Oct 23. The warden asks this script and it
// answers one line — `KICK <GAME> <gapIndex>` when flagshipStage() finds
// unowned honest gaps, `KICK <GAME> <gapIndex> weak` when the flagship stage
// is spent but the NEVER-DRY rung (#1571) finds a weak game on the whole
// shelf, `SCOUT <GAME>` when the written gap list ITSELF is spent (#7294 —
// Jon: a finite list cannot be a never-dry rung; the lane scouts the named
// game as a player would and writes the next gaps), and `NONE` only when
// every gap on every unheld title is owned AND every unlisted game is held
// by a live lane or declined by Jon's list — the lone legal stop.
// The warden kicks only on KICK/SCOUT/SQUADSCOUT. With `qa` as argv[2] it answers for a
// free QA lane instead (#878): the unowned flagship gap it may take when
// feedback is dry. (Scouting is builder-mode only — #7294's context is the
// forge lanes idling; the QA path keeps its NONE → rung-7 art-pass route.)
// #10461 fix 1: with `--lane <id>` it answers for ONE lane — a lane on a
// squad whose shelf is dry (no open squad:<game> issue) answers
// `SQUADSCOUT <slug>` for the squad's OWN game, ahead of any other game
// (Jon: the fence keeps lanes OUTSIDE the squad off the game; a lane INSIDE
// it scouts the game when the shelf is empty). Every other lane — and the
// no-arg global call the QA path still makes — sees the ladder unchanged.
//
// It fetches the issues itself (gh api): warden.sh forbids stdin, and passing
// 100 issue bodies as one argument rides the ARG_MAX line. READMEs come from
// the checkout, which the warden has just fetched to origin/main.
// Any failure answers NONE — a broken helper must never fabricate a kick.

import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { FLAGSHIPS, FLAGSHIP_DIRS, parseGaps, flagshipStage, heldGames, qaIdleStage, parseRegistry, weakestStage, scoutStage, squadScoutStage, heldDirs, ownsGap, ownedGapIds, SCOUT_PENDING_TTL_MS } from './lib/idle.mjs'
import { parked } from './lib/lanes.mjs'
import { parseSettled, settledState, listState } from './lib/settled.mjs'
import { parseSquadsDir } from './lib/squads.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// #7248: Jon's settled/paused list. Committed next to this script, so the
// warden's origin/main checkout carries it. Fail-open to [] on a missing or
// malformed file — the pickers then honor nothing and behave pre-#7248; the
// LOUD half is settledcheck, which fails CI on malformed entries so a bad
// Jon-side edit is named, not silently honored.
let settled = []
try { settled = parseSettled(readFileSync(join(ROOT, 'scripts/settled.json'), 'utf8')) } catch { settled = [] }

// #7557: the squads dir — a squad's game declines every stage pick for lanes
// outside the squad (the fence: no pick, no scout, no never-dry polish).
// Committed via PR like settled.json; fail-open to no squads on a missing or
// malformed dir (squadcheck is the LOUD half).
let squads = []
try { squads = parseSquadsDir(join(ROOT, 'scripts/squads')) } catch { squads = [] }
const squadGames = squads.map((s) => s.game)

// #7294: the scout record — when each game was last scouted and what it
// found ({ "<Dir>": { last, found, note } }). Committed next to settled.json;
// scouting sessions write it, the picker only reads. Same fail-open law:
// {} on a missing or malformed file rotates on "never scouted"; the LOUD
// half is scoutcheck, which fails CI on malformed entries.
let scoutLog = {}
try { scoutLog = JSON.parse(readFileSync(join(ROOT, 'scripts/scout-log.json'), 'utf8')) } catch { scoutLog = {} }

let issues = []
try {
    // #9471: paginate. The REST list carries PRs as issues, newest-first, so
    // ONE per_page=100 fetch sees only the newest 100 raw items — interleaved
    // PRs push the oldest open issues to page 2, where heldGames() never sees
    // them and idle-kick aims a free slot at held work (observed 2026-12-20:
    // 37 open issues sat on page 2; a phantom SCOUT DOUBLE DRAGON landed on a
    // completed round's game). Loop pages until a SHORT one; the break reads
    // the RAW length — a page with PRs yields fewer than 100 after the filter,
    // so breaking on the filtered length would re-truncate at page 1. The cap
    // (20 pages = 2000 raw items, board scale is ~145) only bounds a runaway
    // API; a dead page still falls into the fail-closed catch below.
    for (let page = 1; page <= 20; page++) {
        // Repo law (squadgate/criticgate/criticseat/feedbackreplay): the gh
        // binary is overridable for harness stubs — squadcheck's #10461 proof
        // pins the verdict with a stubbed issue feed.
        const raw = execFileSync(process.env.GH || 'gh', [
            'api', `repos/jalfern/retrogames/issues?state=open&per_page=100&page=${page}`,
            '--jq', '[.[] | {pull_request, title, body, labels: [.labels[].name]}]',
        ], { encoding: 'utf8' })
        const rows = JSON.parse(raw)
        for (const i of rows) if (!i.pull_request) issues.push(i)
        if (rows.length < 100) break
    }
} catch {
    // #2797: a failed fetch must not read as "no issues open". issues = []
    // downstream means nothing is held and no gap is owned — a fabricated
    // KICK onto whatever the READMEs still say, possibly a game a live lane
    // is inside. The header promises NONE on failure; answer it here.
    console.log('NONE')
    process.exit(0)
}

const qaIssues = issues.filter((i) => i.labels.includes('feedback') || i.labels.includes('building-qa'))
// #11856: a `waiting-jon` issue owns the gap its words name until Jon answers
// (the safe direction of #3074 — ownership may only grow). The stages take it
// as an OWNERS channel; ownsGap's folded game-name + handle match keeps a
// parked issue that owns nothing from declining anything.
const jonIssues = issues.filter((i) => i.labels.includes('waiting-jon'))
// #2797: the builder rung must respect ONE LANE PER GAME, not just QA's holds.
// Pre-#1258 an open `building` issue meant OUR dead builder (resume = step 1b,
// driven by the TARGET ladder, not by this stage); with two slots it can mean
// the other slot is live inside that title, and kicking a free slot at the same
// game burns the session on a REFUSED claim — twice on 2026-11-22 alone
// (R-TYPE #2919, CONTRA #2917, mirrored directions). Same union the QA path
// (qaIdleStage) and the weak rung (heldDirs) already use; corpse resume is
// unaffected — it rides the TARGET ladder, and the weak rung skipped builder
// holds all along.
const buildingQa = heldGames(issues.filter((i) => i.labels.includes('building-qa') || i.labels.includes('building')))
const gapsByGame = Object.fromEntries(FLAGSHIPS.map((g) => {
    let md = ''
    try { md = readFileSync(join(ROOT, 'src/games', FLAGSHIP_DIRS[g], 'README.md'), 'utf8') } catch { md = '' }
    return [g, parseGaps(md)]
}))

// #1571 never-dry backing: when the flagship stage is spent, score the whole
// shelf from the registry (README gaps per title; missing README = no gaps).
const shelf = parseRegistry(readFileSync(join(ROOT, 'src/config/games.js'), 'utf8'))
    .map((g) => {
        let gaps = []
        try { gaps = parseGaps(readFileSync(join(ROOT, 'src/games', g.dir, 'README.md'), 'utf8')) } catch { gaps = [] }
        return { ...g, gaps }
    })

// `idle-kick.mjs qa` (#878) answers for a free QA lane, not the builder: with no
// claimable feedback the QA lane may take the unowned flagship gap itself, instead
// of idling while the builder is busy on a queued title. Same NONE-on-failure rule.
const qaMode = (process.argv[2] || '') === 'qa'
// #10461 fix 1: `--lane <id>` answers for ONE lane — the squad's own-game
// scout needs to know WHO is asking, because the #7557 fence is per-lane.
const laneAt = process.argv.indexOf('--lane')
const laneArg = laneAt >= 0 && process.argv[laneAt + 1] !== undefined ? process.argv[laneAt + 1] : null
// #10647: `--pending <path>` — the warden passes its $LOG_DIR
// scout-pending.json. The picker reads it (skipping games a parallel lane was
// already answered SCOUT for) and stamps its own SCOUT/SQUADSCOUT verdict
// into it, so two lanes three minutes apart cannot get the same game. The
// marker is machine-local — never a repo file, the warden checks out
// origin/main. Absent arg, missing or malformed file: fail-open to {} — the
// pre-#10647 kick harness (no --pending) behaves exactly as before.
const pendAt = process.argv.indexOf('--pending')
const pendingPath = pendAt >= 0 && process.argv[pendAt + 1] !== undefined ? process.argv[pendAt + 1] : null
let pending = {}
if (pendingPath) {
    try { pending = JSON.parse(readFileSync(pendingPath, 'utf8')) } catch { pending = {} }
    if (!pending || typeof pending !== 'object') pending = {}
}
// #7294: one heldDirs computation serves both builder rungs (weakest + scout).
const builderHeld = heldDirs(shelf, issues.filter((i) => i.labels.includes('building') || i.labels.includes('building-qa')))
const ladder = qaMode
    ? qaIdleStage({ issues, gapsByGame, settled, squadGames })
    : flagshipStage({ gapsByGame, qaIssues, jonIssues, buildingQa, settled, squadGames, allIssues: issues })
      || weakestStage({ games: shelf, qaIssues, jonIssues, heldDirs: builderHeld, settled, squadGames, allIssues: issues })
      // #7294: the written gap list is spent — scout instead of stopping.
      // Builder mode only (see the header): the QA path keeps its NONE.
      || scoutStage({ games: shelf, heldDirs: builderHeld, settled, scoutLog, squadGames, pending })

// #10461 fix 1: the squad's own-game scout — ONLY for a lane ON the squad,
// ONLY while its shelf is dry, and ahead of every other game (Jon, #10461:
// "when the squad's shelf is empty that is what it does next, ahead of any
// other game"). The shelf count is the same open-issue view the fence uses:
// an open, NON-PARKED `squad:<game>` issue (PRs were filtered out at the
// fetch). #10813: a parked slice is not work a lane can take, so it must not
// switch the scout off for as long as it stays open — the shared `parked`
// predicate (lib/lanes.mjs) is the rule squadgate's shelf count and the
// ladder already honor, and `has()` reads both label shapes (this file's
// issues carry label NAMES). A slice another lane is BUILDING still counts
// as wet, on purpose: one lane per game — SQUADSCOUT would send a second
// lane into the game a live lane is inside (#2797's refused-claim
// collision) — and a corpse slice is resumed through the TARGET ladder
// (step 1b), not scouted around. A squad lane with a wet shelf falls
// through to the ladder untouched — its work is the shelf itself (squadgate
// rule 1), which the TARGET ladder claims.
let stage = null
if (laneArg && !qaMode) {
    const sq = squads.find((s) => (s.lanes || []).includes(laneArg))
    if (sq && !issues.some((i) => i.labels.includes(`squad:${sq.game}`) && !parked(i))) {
        stage = squadScoutStage(squads, laneArg, shelf, pending)
    }
}
if (!stage) stage = ladder

// #7248 visibility: when the answer is NONE, name the listed games that WOULD
// have been candidates — a listed flagship/shelf game with an unowned gap. The
// line rides stdout BEFORE the verdict, so the warden's `tail -1` (and every
// KICK* check) still sees exactly KICK or NONE as the last line, and the
// warden can carry the reason onto the pulse from the same single call —
// "the lane found nothing" then reads as Jon's list declining the game, not
// as a dead shelf.
// #7294: the scouting stage answers `SCOUT <GAME>` — no gap index: the
// session writes the gaps itself (LANES.md rung 6), so there is nothing to
// point at yet. The warden kicks on SCOUT* exactly like KICK*.
// #10461 fix 1: `SQUADSCOUT <slug>` is the squad's own-game scout — the
// name is the squad slug (the session reads the squad store and the registry
// from it), and the warden kicks on it exactly like SCOUT*.
const verdict = stage
    ? (stage.squadScout ? `SQUADSCOUT ${stage.game}`
        : stage.scout ? `SCOUT ${stage.game}`
        : `KICK ${stage.game} ${stage.index}${stage.weak ? ' weak' : ''}`)
    : 'NONE'
// #10647: stamp the SCOUT/SQUADSCOUT verdict in flight, so a parallel lane
// three minutes later rotates to the next game instead of answering the same
// one (observed 2026-12-24: DOUBLE DRAGON scouted twice, three minutes apart).
// Machine-local marker file, best-effort: a failed write never breaks the
// verdict — the next tick just rotates on. Expired entries (> one scout round,
// SCOUT_PENDING_TTL_MS) are pruned on write so the file stays small; a
// SQUADSCOUT whose game is off the registry resolves dir '' and stamps nothing.
if (pendingPath && stage && (stage.scout || stage.squadScout) && stage.dir) {
    const now = Date.now()
    const fresh = {}
    for (const [dir, e] of Object.entries(pending)) {
        const t = e && typeof e === 'object' ? (typeof e.ts === 'string' ? Date.parse(e.ts) : Number(e.ts)) : NaN
        if (Number.isFinite(t) && now - t < SCOUT_PENDING_TTL_MS) fresh[dir] = e
    }
    fresh[stage.dir] = { slot: laneArg || 'builder', ts: new Date(now).toISOString() }
    try { writeFileSync(pendingPath, `${JSON.stringify(fresh, null, 2)}\n`) } catch { /* best-effort */ }
}
if (!stage && settled.length) {
    const named = []
    // #8721: same id channel as the stages — the explanation must not name a
    // gap the picker already saw owned by an open issue's `gap:` id.
    // #11856: same owners channel — a waiting-jon owner's words own the gap.
    const ownedIds = ownedGapIds(issues)
    const owners = qaIssues.concat(jonIssues)
    const unowned = (dir, name, gaps) => (gaps || []).some((x, i) => !ownsGap(owners, name, x)
        && !ownedIds.has(`${String(dir).toLowerCase()}#${i}`))
    for (const g of FLAGSHIPS) {
        if (settledState(g, settled) && unowned(FLAGSHIP_DIRS[g], g, gapsByGame[g])) named.push(g)
    }
    if (!qaMode) {
        const held = new Set(heldDirs(shelf, issues.filter((i) => i.labels.includes('building') || i.labels.includes('building-qa'))).map((d) => String(d).toLowerCase()))
        for (const g of shelf) {
            if (FLAGSHIPS.includes(g.label) || held.has(String(g.dir).toLowerCase())) continue
            if (listState([g.label, g.dir], settled) && unowned(g.dir, g.label || g.dir, g.gaps)) named.push(g.label || g.dir)
        }
    }
    if (named.length) console.log(`DRY-SETTLED: ${named.join('; ')}`)
}
console.log(verdict)
