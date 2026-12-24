// SCOUTCHECK — the #7294 law, pinned: when the written gap list is spent,
// the picker scouts instead of stopping.
//
//   npm run scoutcheck              # the laws
//   npm run scoutcheck -- --mutant  # prove every text law can fail
//
// Jon's Done-when (#7294): "with zero open gaps on the shelf and an empty
// queue, the picker returns a scouting kick, never NONE, unless every
// unlisted game is held by a live lane; it never returns a settled or
// paused game." Test 1 below IS that sentence. The rest pins the order
// (Jon's flagships first), the rotation (scripts/scout-log.json), one lane
// per game, the wiring (idle-kick → warden → forge.sh → LANES.md), the
// pending-scout dedupe (#10647: a SCOUT answer stamps $LOG_DIR
// scout-pending.json; the next parallel lane's kick skips the game until the
// marker expires — machine-local, fail-open both ways) and the
// log's shape — the loud half: a malformed lane write is named here, not
// silently failed-open by the picker (settled.json's law).
//
// Everything is offline: raw text + the pure half of lib/idle.mjs, same
// shape as neverbudrycheck (which pins the rungs ABOVE this stage — its
// kickWired law still holds: scoutStage sits BEHIND flagshipStage ||
// weakestStage, it never replaces them).

import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { scoutStage, squadScoutStage, scoutPendingFresh, SCOUT_PENDING_TTL_MS, SCOUT_ORDER, FLAGSHIPS, weakestStage, flagshipStage, parseRegistry } from './lib/idle.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p), 'utf8')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

// ---------------------------------------------------------------- texts ----
const forgeMd = read('scripts/LANES.md')
const warden = read('scripts/warden.sh')
const kick = read('scripts/idle-kick.mjs')
const forgeSh = read('scripts/forge.sh')
const idleLib = read('scripts/lib/idle.mjs')
const ciyml = read('.github/workflows/ci.yml')
const pkg = read('package.json')
const checksTable = read('scripts/checks.mjs')
const registry = read('src/config/games.js')

// ------------------------------------------------------------- the laws ----
const scoutExports = (t) => /export function scoutStage/.test(t) && /export const SCOUT_ORDER/.test(t)
// The chain: flagshipStage first, then weakestStage, then scoutStage LAST —
// scouting is the stage after the written list is spent, never a shortcut
// past real gaps (neverbudrycheck's kickWired law owns the first two links;
// this owns the third and the verdict shape).
const kickScouts = (t) => {
    const f = t.search(/flagshipStage\(/)
    const w = t.search(/\|\|\s*weakestStage\(/)
    const s = t.search(/\|\|\s*scoutStage\(/)
    return f > -1 && w > f && s > w
        && /stage\.scout \? `SCOUT \$\{stage\.game\}`/.test(t)
        && /scout-log\.json/.test(t) && /catch \{ scoutLog = \{\} \}/.test(t)
}
// QA mode keeps its own route — #7294's context is the forge lanes idling;
// a QA lane's dry board is its rung-7 art pass, not a scout (#7294 scope).
const kickQaUnchanged = (t) => /qaMode\s*\?\s*qaIdleStage\(/.test(t)
// #10461: SQUADSCOUT* joined the dispatch — a squad lane's own-game scout is
// kicked exactly like KICK*/SCOUT* (same throttle, same witnesses).
const wardenKicksScout = (t) => /\[\[ "\$STAGE" == KICK\* \|\| "\$STAGE" == SCOUT\* \|\| "\$STAGE" == SQUADSCOUT\* \]\]/.test(t)
const wardenScoutPulse = (t) => /scout \(#7294\)/.test(t) && /play \$\{STAGE#SCOUT \} as a player/.test(t)
// Done-when #2: "The warden's pulse names any tick where it happens and why"
// — a free slot with no kick is named, with the reason (held/settled).
const wardenNamesIdle = (t) => /scout-exhausted/.test(t) && /no kick: every unlisted game is held/.test(t)
const forgeScoutPrompt = (t) => /\[\[ "\$NDSTAGE" == SCOUT\* \]\]/.test(t)
    && /SCOUTING SESSION on \$SCOUTGAME/.test(t)
    && /scout-log\.json/.test(t) && /player-visible only/.test(t)
    && /found: 0/.test(t)
const lanesScout = (t) => /SCOUT <GAME>/.test(t) && /SCOUTING SESSION/.test(t)
    && /scout-log\.json/.test(t) && /scout picker ALSO answers NONE/.test(t)
    && /found: 0/.test(t) && /player-visible only/i.test(t)
const aliasWired = (p, table) => /"scoutcheck"\s*:/.test(p) && /'scoutcheck'/.test(table)
const ciWired = (t) => /npm run scoutcheck/.test(t)
// #10647: pending-scout dedupe — a SCOUT <GAME> answer stamps the game into
// the warden's $LOG_DIR/scout-pending.json (machine-local, never a repo file:
// the warden checks out origin/main), and the next parallel lane's kick skips
// it until the marker expires (one scout round). Fail-open BOTH directions:
// absent --pending, missing or malformed file → {} — the pre-#10647 kick
// harness (no --pending) behaves exactly as before.
const kickPendingDedupe = (t) => /--pending/.test(t) && /catch \{ pending = \{\} \}/.test(t)
    && /scoutStage\(\{ games: shelf, heldDirs: builderHeld, settled, scoutLog, squadGames, pending \}\)/.test(t)
    && /squadScoutStage\(squads, laneArg, shelf, pending\)/.test(t)
    && /fresh\[stage\.dir\] = \{ slot: laneArg \|\| 'builder', ts: new Date\(now\)\.toISOString\(\) \}/.test(t)
const wardenPendingKick = (t) => /idle-kick\.mjs" --lane "\$nd_slot" --pending "\$LOG_DIR\/scout-pending\.json"/.test(t)
const idlePendingLib = (t) => /export const SCOUT_PENDING_TTL_MS/.test(t) && /export function scoutPendingFresh/.test(t)
    && /&& !scoutPendingFresh\(pending, g\.dir\)/.test(t)
    && /squadScoutStage\(squads, lane, shelf, pending = \{\}\)/.test(t)

// --------------------------------------------------------------- laws ----
ok(scoutExports(idleLib), 'lib/idle.mjs must export scoutStage + SCOUT_ORDER (#7294)')
ok(kickScouts(kick), 'idle-kick.mjs must answer SCOUT <GAME> via scoutStage AFTER flagshipStage || weakestStage, reading scout-log.json fail-open')
ok(kickQaUnchanged(kick), 'idle-kick qa mode must keep its own route — scouting is builder-mode only (#7294 scope)')
ok(wardenKicksScout(warden), 'warden 4b must kick SCOUT* exactly like KICK* — and SQUADSCOUT* with them (#7294, #10461)')
ok(wardenScoutPulse(warden), 'the warden pulse must name the scout kick (#7294)')
ok(wardenNamesIdle(warden), 'the warden must name every no-kick tick with its reason — Done-when #2 (#7294)')
ok(forgeScoutPrompt(forgeSh), 'forge.sh must build the scouting prompt from the SCOUT* shape (protocol + scout-log + player-visible + found:0)')
ok(lanesScout(forgeMd), 'LANES.md rung 6 must carry the scouting stage: SCOUT verdict, protocol, rotation, STOP-legal boundary')
ok(aliasWired(pkg, checksTable), 'scoutcheck must exist in package.json AND CORE.checks, or CI never runs it')
ok(ciWired(ciyml), 'ci.yml static job must run scoutcheck (core scope)')
ok(kickPendingDedupe(kick), 'idle-kick must read --pending fail-open, skip in-flight games in both scout stages, and stamp its SCOUT/SQUADSCOUT verdict (#10647)')
ok(wardenPendingKick(warden), 'the warden kick call must pass --pending "$LOG_DIR/scout-pending.json" (#10647)')
ok(idlePendingLib(idleLib), 'lib/idle must export the TTL + freshness helper and consult pending in scoutStage/squadScoutStage (#10647)')

// ------------------------------------------------------- behaviour (Jon's
// Done-when, sentence for sentence) ----------------------------------------
const GS = [
    { dir: 'GrindCity', label: 'GRIND CITY', gaps: [] },
    { dir: 'TidalRush', label: 'TIDAL RUSH', gaps: [] },
    { dir: 'DoubleDragon', label: 'DOUBLE DRAGON', gaps: [] },
    { dir: 'RType', label: 'R-TYPE', gaps: [] },
    { dir: 'SSX', label: 'SSX', gaps: [] },
    { dir: 'Emberwood', label: 'EMBERWOOD', gaps: [] },
    { dir: 'CometDriftHD', label: 'COMET DRIFT HD', gaps: [] },
    { dir: 'Myst', label: 'MYST', gaps: [] },
    { dir: 'Pong', label: 'PONG', gaps: [] },
    { dir: 'Frogger', label: 'FROGGER', gaps: [] },
    { dir: 'DemoReel', label: 'DEMO REEL', gaps: [] },
]
const now = Date.now()
const iso = (daysAgo) => new Date(now - daysAgo * 86400000).toISOString()
// SCOUT_ORDER carries FLAGSHIPS' mixed-case names ('Emberwood', 'Myst');
// the shelf labels are uppercase — match folded.
const dirOf = (w) => GS.find((x) => String(x.label).toLowerCase() === String(w).toLowerCase())?.dir

// The Done-when sentence: zero open gaps + empty queue → a scouting kick,
// never NONE — unless every unlisted game is held by a live lane.
const dryShelf = { games: GS, qaIssues: [], heldDirs: [], settled: [] }
ok(flagshipStage({ gapsByGame: {}, qaIssues: [], buildingQa: [], settled: [] }) === null, 'test fixture: flagship stage must be null on a gap-free shelf')
ok(weakestStage({ ...dryShelf }) === null, 'test fixture: weakest stage must be null on a gap-free shelf')
ok(scoutStage({ ...dryShelf }).scout === true, 'Done-when #1: a dry shelf must answer a scouting kick, never nothing')
const allHeld = GS.map((g) => g.dir)
ok(flagshipStage({ gapsByGame: {}, qaIssues: [], buildingQa: [], settled: [] }) === null
    && weakestStage({ ...dryShelf, heldDirs: allHeld }) === null
    && scoutStage({ ...dryShelf, heldDirs: allHeld }) === null,
'Done-when #1: NONE stays legal only when every unlisted game is held by a live lane')

// Jon's order: his flagships first, tier-first — an unlisted game never
// jumps ahead of a flagship, however stale the flagship's scout record is.
ok(scoutStage({ ...dryShelf }).dir === 'GrindCity', 'Jon\'s order: GRIND CITY scouts first (his named order)')
ok(scoutStage({ ...dryShelf, heldDirs: ['GrindCity'] }).dir === 'TidalRush', 'one lane per game: a held GRIND CITY yields to TIDAL RUSH')
const fresh = { GrindCity: { last: iso(0), found: 0, note: 'dry' } }
ok(scoutStage({ ...dryShelf, scoutLog: fresh }).dir === 'TidalRush', 'rotation: a just-scouted dry game is not re-scouted while others wait')
const allFlagScouted = Object.fromEntries(SCOUT_ORDER.map((w, i) => {
    const g = GS.find((x) => [x.label, x.dir].some((f) => String(f).toLowerCase() === String(w).toLowerCase()))
    return [g.dir, { last: iso(i === 0 ? 10 : 1), found: 0 }]
}))
ok(scoutStage({ ...dryShelf, scoutLog: allFlagScouted }).dir === 'GrindCity',
    'tier-first: flagships outrank never-scouted unlisted games; within the tier the oldest scout record goes first')
ok(scoutStage({ ...dryShelf, heldDirs: SCOUT_ORDER.map(dirOf) }).dir === 'Pong',
    'unlisted tier: every flagship held → the unlisted shelf, registry order on an empty log')
ok(scoutStage({ ...dryShelf, heldDirs: SCOUT_ORDER.map(dirOf), scoutLog: { Pong: { last: iso(2), found: 0 } } }).dir === 'Frogger',
    'unlisted tier: least recently scouted first (never-scouted = oldest)')
ok(scoutStage({ ...dryShelf, heldDirs: [...SCOUT_ORDER.map(dirOf), 'Pong', 'Frogger'], scoutLog: { DemoReel: { last: iso(5), found: 0 } } }) === null,
    'demos are never scouted: with every real game held, the only unheld candidate is a demo → null')
ok(scoutStage({ ...dryShelf, scoutLog: { Pong: { last: iso(0), found: 0 }, Frogger: { last: iso(0), found: 0 }, DemoReel: { last: iso(0), found: 0 } } }).dir === 'GrindCity',
    'flagships still lead even when every unlisted game was just scouted')

// Settled/paused (#7248): never returned, in either state, every name form.
ok(scoutStage({ ...dryShelf, settled: [{ game: 'GRIND CITY', state: 'settled', reason: 'x', date: '2026-12-14' }] }).dir === 'TidalRush',
    'a settled flagship is never scouted')
ok(scoutStage({ ...dryShelf, heldDirs: ['GrindCity'], settled: [{ game: 'TidalRush', state: 'paused', reason: 'x', date: '2026-12-14' }] }).dir === 'DoubleDragon',
    'a paused flagship is never scouted (GrindCity held, TidalRush paused → DoubleDragon)')
ok(scoutStage({ ...dryShelf, settled: [{ game: 'GrindCity', state: 'settled', reason: 'x', date: '2026-12-14' }] }).dir === 'TidalRush',
    'the settled list is checked on every name form (raw dir too)')

// Shape + robustness.
ok(scoutStage({ games: [], heldDirs: [], settled: [], scoutLog: {} }) === null, 'an empty shelf answers null')
ok(scoutStage({ ...dryShelf, scoutLog: { GrindCity: { last: 'garbage', found: 'x' } } }).dir === 'GrindCity',
    'an unreadable scout record reads as never-scouted (fail-open, settled.json\'s law)')
ok(scoutStage({ games: [{ dir: 'RType', label: null, gaps: [] }] }).dir === 'RType',
    'a label-less registry entry matches SCOUT_ORDER through its dir words')

// #10647: pending-scout dedupe — a game answered SCOUT minutes ago is skipped
// by the NEXT parallel lane's kick; the marker expires after one scout round.
ok(SCOUT_PENDING_TTL_MS === 3 * 3600 * 1000, 'the pending TTL is one scout round (3h)')
const pendFresh = { GrindCity: { slot: 'a', ts: new Date(now - 60000).toISOString() } }
const pendExpired = { GrindCity: { slot: 'a', ts: new Date(now - (SCOUT_PENDING_TTL_MS + 60000)).toISOString() } }
ok(scoutStage({ ...dryShelf, pending: pendFresh }).dir === 'TidalRush',
    '#10647: a fresh pending GRIND CITY yields to TIDAL RUSH — two lanes three minutes apart get different games')
ok(scoutStage({ ...dryShelf, pending: pendExpired }).dir === 'GrindCity',
    '#10647: an expired pending marker reads as scoutable again (fail-open on staleness)')
ok(scoutPendingFresh(pendFresh, 'GrindCity') && !scoutPendingFresh(pendExpired, 'GrindCity')
    && !scoutPendingFresh({ GrindCity: { ts: 'garbage' } }, 'GrindCity')
    && !scoutPendingFresh({}, '') && !scoutPendingFresh(null, 'GrindCity'),
    '#10647: freshness is TTL-only, garbage-safe, and never keys on an empty dir')
const allPending = Object.fromEntries(GS.filter((g) => g.label !== 'DEMO REEL').map((g) => [g.dir, { slot: 'x', ts: new Date(now).toISOString() }]))
ok(scoutStage({ ...dryShelf, pending: allPending }) === null,
    "#10647: every game pending in flight → null (the warden's scout-exhausted pulse names it)")
// squadScoutStage: the squad's own game pending in flight falls through to the
// regular ladder; an off-registry squad (dir '') is never treated as pending.
const squad = [{ game: 'grind-city', lanes: ['c'] }]
ok(squadScoutStage(squad, 'c', GS)?.dir === 'GrindCity', 'test fixture: the squad stage answers its own game')
ok(squadScoutStage(squad, 'c', GS, pendFresh) === null,
    '#10647: a squad whose game was just answered SCOUT falls through to the ladder (null)')
ok(squadScoutStage([{ game: 'no-such-game', lanes: ['x'] }], 'x', GS, { '': { slot: 'y', ts: new Date(now).toISOString() } })?.dir === '',
    '#10647: an off-registry squad resolves dir "" and is never pending-skipped')
ok(SCOUT_ORDER.length === 8 && new Set(SCOUT_ORDER).size === 8
    && SCOUT_ORDER.slice(0, 4).join() === 'GRIND CITY,TIDAL RUSH,DOUBLE DRAGON,R-TYPE'
    && SCOUT_ORDER.slice(4).join() === FLAGSHIPS.filter((f) => !['DOUBLE DRAGON', 'R-TYPE'].includes(f)).join(),
    'SCOUT_ORDER = Jon\'s four named flagships, then the FLAGSHIPS list deduped')

// The picker scouts the shelf as it is, not from memory (#4142's law): every
// name in Jon's order must match a real registry entry — a renamed flagship
// is named here, not silently skipped by the kick.
const real = parseRegistry(registry)
const fold = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()
const missing = SCOUT_ORDER.filter((w) => !real.some((g) =>
    [g.label, g.dir.replace(/([a-z0-9])([A-Z])/g, '$1 $2'), g.dir].some((f) => fold(f) === fold(w))))
ok(missing.length === 0, `SCOUT_ORDER names must all exist on the registry shelf — missing: ${missing.join(', ') || 'none'}`)

// The scout record: committed, and every entry shaped { last, found, note? }.
// The loud half — the picker fails open, this check fails CI.
ok(existsSync(join(root, 'scripts/scout-log.json')), 'scripts/scout-log.json must exist (the scout record)')
let logWhy = ''
try {
    const log = JSON.parse(read('scripts/scout-log.json'))
    if (!log || typeof log !== 'object' || Array.isArray(log)) logWhy = 'not a plain object'
    else for (const [k, e] of Object.entries(log)) {
        if (!e || typeof e !== 'object' || Array.isArray(e)) { logWhy = `${k}: entry is not an object`; break }
        if (typeof e.last !== 'string' || !Number.isFinite(Date.parse(e.last))) { logWhy = `${k}: "last" is not an ISO date`; break }
        if (!Number.isInteger(e.found) || e.found < 0) { logWhy = `${k}: "found" is not a count`; break }
        if (e.note !== undefined && typeof e.note !== 'string') { logWhy = `${k}: "note" is not a string`; break }
    }
} catch (err) { logWhy = String(err) }
ok(logWhy === '', `scripts/scout-log.json malformed (${logWhy}) — a lane write must be { "<Dir>": { last, found, note? } }`)

// --------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    const spec = {
        kick: [kick, [kickScouts, kickQaUnchanged, kickPendingDedupe]],
        warden: [warden, [wardenKicksScout, wardenScoutPulse, wardenNamesIdle, wardenPendingKick]],
        forgeSh: [forgeSh, [forgeScoutPrompt]],
        forge: [forgeMd, [lanesScout]],
        idleLib: [idleLib, [scoutExports, idlePendingLib]],
        pkg: [pkg, [(t) => aliasWired(t, checksTable)]],
        table: [checksTable, [(t) => aliasWired(pkg, t)]],
        ci: [ciyml, [ciWired]],
    }
    const mutants = [
        ['scoutStage dropped from the chain', 'kick', (t) => t.replace(/\|\| scoutStage\(\{[^}]*\}\)/, '|| null')],
        ['SCOUT verdict removed', 'kick', (t) => t.replace('stage.scout ? `SCOUT ${stage.game}`', 'false')],
        ['scout-log read removed', 'kick', (t) => t.replace(/catch \{ scoutLog = \{\} \}/, 'catch { scoutLog = null }')],
        ['pending dedupe unwired from the scoutStage call', 'kick', (t) => t.replace(/scoutStage\(\{ games: shelf, heldDirs: builderHeld, settled, scoutLog, squadGames, pending \}\)/, 'scoutStage({ games: shelf, heldDirs: builderHeld, settled, scoutLog, squadGames })')],
        ['verdict stamp removed', 'kick', (t) => t.replace(/fresh\[stage\.dir\] = \{ slot: laneArg \|\| 'builder', ts: new Date\(now\)\.toISOString\(\) \}/, 'void 0')],
        ['warden stops kicking SCOUT', 'warden', (t) => t.replace(' || "$STAGE" == SCOUT* ', '')],
        ['scout pulse lost', 'warden', (t) => t.replace('scout (#7294)', 'never-dry (#7294)')],
        ['no-kick reason text removed (Done-when #2)', 'warden', (t) => t.replace("no kick: every unlisted game is held by a lane or declined by Jon's list (#7294)", 'nothing to kick')],
        ['scout-exhausted marker removed', 'warden', (t) => t.replace(/scout-exhausted/g, 'no-target')],
        ['--pending dropped from the warden kick call', 'warden', (t) => t.replace(/ --pending "\$LOG_DIR\/scout-pending\.json"/, '')],
        ['forge scout prompt lost', 'forgeSh', (t) => t.replace('SCOUTING SESSION on $SCOUTGAME', 'POLISH pass on $SCOUTGAME')],
        ['LANES scouting stage deleted', 'forge', (t) => t.replace(/\*\*Scouting[\s\S]*?never invents work\./, '(scouting stage deleted)')],
        ['scoutStage export removed', 'idleLib', (t) => t.replace('export function scoutStage', 'function scoutStage')],
        ['pending check removed from scoutable', 'idleLib', (t) => t.replace(/&& !scoutPendingFresh\(pending, g\.dir\)/, '')],
        ['alias removed from package.json', 'pkg', (t) => t.replace(/"scoutcheck"\s*:\s*"[^"]*",?/, '')],
        ['CORE entry removed', 'table', (t) => t.replace(/'scoutcheck',?/, '')],
        ['ci step removed', 'ci', (t) => t.replace(/- run: npm run scoutcheck\n/, '')],
    ]
    let killed = 0
    for (const [name, key, mutate] of mutants) {
        const [text, laws] = spec[key]
        const broken = mutate(text)
        const dead = laws.some((L) => !L(broken))
        console.log(`${dead ? 'ok  ' : 'FAIL'} mutant ${dead ? 'killed' : 'SURVIVED'}: ${name}`)
        if (dead) killed++; else fails.push(`mutant survived: ${name}`)
    }
    console.log(`scoutcheck mutants: ${killed}/${mutants.length} killed`)
}

console.log(`scoutcheck: ${pass} ok / ${fails.length} fail`)
for (const f of fails) console.log(`FAIL ${f}`)
if (fails.length) process.exit(1)