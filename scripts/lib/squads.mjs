// SQUADS — Jon's forge squads (#7557, brief 3 of 5).
//
// A squad is a goal plus the lanes assigned to it. One committed-shaped config
// file per squad (scripts/squads/<slug>.json, written by `forge focus`), four
// settings:
//
//   game             the slug — also the issue label carrier: `squad:<slug>`
//   lanes            lane ids on the squad (a-e, studio, mini, gpu3090)
//   criticStrictness low|medium|high   — stored for brief 5 (the critic)
//   replanHours      integer           — stored for brief 4 (the director)
//   referencePull    boolean           — stored for brief 5
//   critic           lane id (optional) — the critic SEAT (#7941): the one lane
//                    that judges the squad's visible PRs and takes NO build
//                    work from the squad. Validated as a known lane id and
//                    refused when it is also a build lane — the seat is a hat,
//                    never a second claim on one lane. Missing = no seat yet
//                    (the pre-#7941 shape: the gate has judge, no kicker).
//   qualities        array of quality keys (optional) — the squad's EXHIBIT
//                    SET (#13356): the rubric qualities this squad's game can
//                    actually exhibit. The critic engine asks the judge only
//                    these; a category the recording cannot show (no skater,
//                    no board, no park, no tricks in a run-and-gun) reads as
//                    noise, and noise that reads WORSE blocks a slice whose
//                    named quality passed. Missing = the standard eight (the
//                    brief's GRIND CITY rubric judges every squad exactly as
//                    before — fail-closed: the conservative read stands where
//                    the squad names no set). Keys are validated against the
//                    eight by the reader (lib/critic.mjs squadExhibitKeys);
//                    this file holds the structural law only.
//
// Only `lanes` did anything in #7557; the other settings ride the file so the
// later briefs find them where Jon's plan says. `critic` is brief 5's seat.
//
// The fence this lib feeds (the planner's per-lane ladder, the stage pickers'
// squadGames decline, the warden's QA hold counts) has one rule in every
// direction:
//   - a lane IN a squad plans/takes only that squad's `squad:<game>` issues —
//     including player `feedback` bugs on the game (they route to the squad);
//   - a lane outside every squad never plans, scouts, never-dry-picks or
//     polishes the squad's game — squad issues are invisible to the default
//     queue, and the game itself declines every stage pick;
//   - no squads at all = today's behaviour exactly (the default forge is the
//     default squad: the whole queue, no change).
//
// Pure core; the IO shells are scripts/lanes.mjs (bin), scripts/squadcli.mjs
// (focus/unfocus) and the warden's QA hold counts. The LOUD half is
// scripts/squadcheck.mjs — malformed configs and broken fence rules fail CI
// here instead of silently honoring nothing (the settled.mjs law, #7248).

import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { LANE_NAMES } from './laneNames.mjs'

export const SQUAD_STRICTNESS = ['low', 'medium', 'high']

// The lane preference for `--lanes N` (item 4): a long-running game reads a
// deep prompt, and the M5 Studio lanes + the M5 mini read it about ten times
// faster than the M3 Studio lanes (#5094, the depth lines from #7501). M5
// Studio first, then M5 mini, then the rest in table order — gpu3090 last
// (idle-time only, #4821: training can evict it mid-session).
export const SQUAD_LANE_ORDER = ['c', 'd', 'e', 'mini', 'a', 'b', 'studio', 'gpu3090']

export const squadSlug = (game) => String(game || '').trim().toLowerCase()
    .replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '')

// The issue-label carrier. A squad exists when its config file exists; the
// label routes issues to it.
export const squadLabel = (slug) => `squad:${slug}`

// Display form for the pulse / forge status: slug -> "Grind City".
export const squadDisplay = (slug) => String(slug || '')
    .split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')

// norm() parity with lib/idle.mjs — the stage pickers match squadGames against
// game labels / dir words through the same lowercase-collapse-whitespace form.
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
export const squadNorm = (slug) => norm(String(slug || '').replace(/-/g, ' '))

const isLaneId = (id) => Object.prototype.hasOwnProperty.call(LANE_NAMES, id)

// parseSquadFile — one config object -> a validated squad. Throws on anything
// malformed (squadcheck is the loud half; `forge focus` refuses bad input the
// same way). Unknown extra keys are kept (briefs 4/5 may read them); missing
// optional settings take the defaults below.
export function parseSquadFile(obj, name = 'squad') {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error(`${name}: not a squad config object`)
    const game = squadSlug(obj.game)
    if (!game) throw new Error(`${name}: missing or invalid "game" slug`)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(game)) throw new Error(`${name}: "game" slug "${obj.game}" is not a-z0-9-`)
    if (!Array.isArray(obj.lanes) || obj.lanes.length === 0) throw new Error(`${name}: "lanes" must be a non-empty array`)
    const lanes = []
    for (const l of obj.lanes) {
        if (!isLaneId(l)) throw new Error(`${name}: lane "${l}" is not a known lane id (${Object.keys(LANE_NAMES).join(', ')})`)
        if (lanes.includes(l)) throw new Error(`${name}: lane "${l}" listed twice`)
        lanes.push(l)
    }
    const criticStrictness = obj.criticStrictness == null ? 'medium' : obj.criticStrictness
    if (!SQUAD_STRICTNESS.includes(criticStrictness)) {
        throw new Error(`${name}: criticStrictness "${criticStrictness}" is not one of ${SQUAD_STRICTNESS.join('/')}`)
    }
    const replanHours = obj.replanHours == null ? 24 : obj.replanHours
    if (!Number.isInteger(replanHours) || replanHours < 1 || replanHours > 720) {
        throw new Error(`${name}: replanHours "${replanHours}" is not an integer 1..720`)
    }
    const referencePull = obj.referencePull == null ? false : obj.referencePull
    if (typeof referencePull !== 'boolean') throw new Error(`${name}: referencePull must be a boolean`)
    // #7941: the critic seat — a lane id, known, and NOT a build lane of this
    // squad (the seat takes no build work from any squad; a lane that builds
    // for the squad is not free to be its judge).
    const critic = obj.critic == null ? null : obj.critic
    if (critic != null) {
        if (typeof critic !== 'string' || !isLaneId(critic)) {
            throw new Error(`${name}: "critic" "${obj.critic}" is not a known lane id (${Object.keys(LANE_NAMES).join(', ')})`)
        }
        if (lanes.includes(critic)) {
            throw new Error(`${name}: "critic" lane "${critic}" is also a build lane — the seat takes no build work from the squad (#7941 item 1)`)
        }
    }
    // #13356: the exhibit set — structural law here, key resolution (against
    // the eight rubric qualities) lives with the reader (lib/critic.mjs).
    // Missing = null (the standard eight judge); present must be a non-empty
    // array of distinct, non-empty strings — an empty or malformed set would
    // silently change what gets judged, so it is refused here (the loud half:
    // squadcheck).
    const qualities = obj.qualities == null ? null : obj.qualities
    if (qualities != null) {
        if (!Array.isArray(qualities) || qualities.length === 0) {
            throw new Error(`${name}: "qualities" must be a non-empty array of quality keys (an empty set would judge nothing)`)
        }
        for (const q of qualities) {
            if (typeof q !== 'string' || !q.trim()) throw new Error(`${name}: "qualities" entries must be non-empty strings (quality keys)`)
        }
        if (new Set(qualities).size !== qualities.length) throw new Error(`${name}: "qualities" lists a quality twice`)
    }
    return { ...obj, game, lanes, criticStrictness, replanHours, referencePull, critic, qualities }
}

// parseSquadsDir — read every *.json in the dir into validated squads.
// Missing dir = no squads (fail-open, the settled.json shape: the pickers then
// honor nothing and behave pre-#7557). A malformed FILE throws with its name —
// a bad config is named, never silently skipped. Cross-file rule: a lane may
// be in at most one squad (two goals pulling one lane is an unowned collision).
export function parseSquadsDir(dir) {
    if (!existsSync(dir)) return []
    const out = []
    const seenLane = new Map()
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
        const name = `scripts/squads/${f}`
        let obj
        try {
            obj = JSON.parse(readFileSync(join(dir, f), 'utf8'))
        } catch (e) {
            throw new Error(`${name}: not valid JSON (${e.message})`)
        }
        const s = parseSquadFile(obj, name)
        const stem = f.replace(/\.json$/, '')
        if (s.game !== stem) throw new Error(`${name}: "game" slug "${s.game}" does not match the file name "${stem}"`)
        for (const l of s.lanes) {
            if (seenLane.has(l)) throw new Error(`${name}: lane "${l}" is already in squad "${seenLane.get(l)}" (one squad per lane)`)
            seenLane.set(l, s.game)
        }
        out.push(s)
    }
    return out
}

// pickSquadLanes — the stated `--lanes N` rule (item 4): M5 Studio lanes and
// the M5 mini first, then the rest in table order. Throws on a count outside
// 1..SQUAD_LANE_ORDER.length (forge focus relays the refusal).
export function pickSquadLanes(n) {
    if (!Number.isInteger(n) || n < 1 || n > SQUAD_LANE_ORDER.length) {
        throw new Error(`--lanes needs an integer 1..${SQUAD_LANE_ORDER.length} (or explicit lane ids)`)
    }
    return SQUAD_LANE_ORDER.slice(0, n)
}

// resolveSquadLanes — the `--lanes` value, either a count ("4") or an explicit
// list ("c,d,studio", #7557 item 4: "the config may name lanes explicitly").
// Explicit ids keep the given order, deduped; every id must be a known lane.
export function resolveSquadLanes(spec) {
    const s = String(spec == null ? '' : spec).trim()
    if (!s) throw new Error('--lanes needs a count or an explicit lane list')
    if (/^\d+$/.test(s)) return pickSquadLanes(Number(s))
    const ids = s.split(/[\s,]+/).filter(Boolean)
    if (!ids.length) throw new Error('--lanes needs a count or an explicit lane list')
    const out = []
    for (const id of ids) {
        if (!isLaneId(id)) throw new Error(`lane "${id}" is not a known lane id (${Object.keys(LANE_NAMES).join(', ')})`)
        if (!out.includes(id)) out.push(id)
    }
    return out
}

// squadMatch — does a registry game belong to a squad slug? The slug and the
// game's label match after the same norm() collapse ("grind-city" -> "grind
// city" = norm("GRIND CITY")); the dir matches with separators removed
// ("grind-city" -> "grindcity" = norm("GrindCity")). Stage pickers and the
// claim gate both decline squad games through this one rule.
export function squadMatch(game, slug) {
    if (!game || !slug) return false
    const want = squadNorm(slug)
    const label = norm(game.label)
    if (label && label === want) return true
    const dir = String(game.dir || '').toLowerCase().replace(/[\s_-]/g, '')
    return dir && dir === slug.replace(/-/g, '')
}

// squadGamesOf — the slug list for the stage pickers' squadGames parameter.
export function squadGamesOf(squads) {
    return (squads || []).map((s) => s.game)
}

// titleSquadSlug — the slug an issue TITLE names, or null. The label is the
// sanctioned carrier, but the done-when is about GAMES: "a non-squad lane never
// plans the squad's game" — an unlabeled player report titled "Grind City:
// flicker" is squad work the moment the squad exists (item 2 routes player
// feedback to the squad; the warden triage labels what it can at arrival).
// Same idiom as namesSettled (#7248): the game name on word boundaries —
// "Ultima I" must not match "Ultima III" work — plus the glued dir form
// ("GrindCity" = grindcity, the registry's own spelling) and the slug's own
// hyphenated form ("grind-city nightly boot timeout" — the nightlybot filing
// shape, #9648: without it a squad-titled filing reads as plain queue work
// and gets fenced by hats that do not apply to it).
const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function titleSquadSlug(title, squads) {
    const t = String(title || '').trim()
    if (!t) return null
    for (const s of squads || []) {
        if (!s || !s.game) continue
        const spaced = s.game.replace(/-/g, ' ')
        const glued = s.game.replace(/-/g, '')
        if (new RegExp(`\\b${reEsc(spaced)}\\b`, 'i').test(t)) return s.game
        if (glued && new RegExp(`(?<![a-z0-9])${reEsc(glued)}(?![a-z0-9])`, 'i').test(t)) return s.game
        // The hyphenated form differs from the glued one only when the slug
        // carries a hyphen — skip the redundant regex otherwise (#9648).
        if (glued !== s.game && new RegExp(`(?<![a-z0-9])${reEsc(s.game)}(?![a-z0-9])`, 'i').test(t)) return s.game
    }
    return null
}

// squadOfIssue — the squad an issue belongs to via its `squad:<slug>` label,
// or null. Pure: labels are {name} objects or bare strings, both shapes the
// planner already sees.
export function squadOfIssue(issue, squads) {
    for (const l of (issue && issue.labels) || []) {
        const name = typeof l === 'string' ? l : l && l.name
        if (typeof name === 'string' && name.startsWith('squad:')) {
            const slug = squadSlug(name.slice('squad:'.length))
            const s = (squads || []).find((x) => x.game === slug)
            if (s) return s
        }
    }
    return null
}

export const hasSquadLabel = (issue) => ((issue && issue.labels) || []).some((l) => {
    const name = typeof l === 'string' ? l : l && l.name
    return typeof name === 'string' && name.startsWith('squad:')
})

// issueSquadSlug — the slug an issue's `squad:<slug>` label carries, or null.
// Unlike squadOfIssue this needs no config: the stage pickers receive squadGames
// as a bare slug list (lib/idle.mjs stays config-free) and match against it.
export function issueSquadSlug(issue) {
    for (const l of (issue && issue.labels) || []) {
        const name = typeof l === 'string' ? l : l && l.name
        if (typeof name === 'string' && name.startsWith('squad:')) return squadSlug(name.slice('squad:'.length))
    }
    return null
}
