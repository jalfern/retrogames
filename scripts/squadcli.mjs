#!/usr/bin/env node
// squadcli.mjs — `forge focus` / `forge unfocus` (#7557, Jon's forge squads).
//
// One config file per squad (scripts/squads/<slug>.json, lib/squads.mjs owns
// the schema). focus WRITES the file and says what to do next; it never
// labels issues, never closes anything, never kills a session — the fence
// (planner + stage pickers + the claim gate) does the holding, and the
// squad's issues carry their own `squad:<game>` labels.
//
// Activation: the factory (warden, idle-kick, the plan bin) reads the squads
// dir of the checkout it runs from. A focus written in a lane worktree is
// visible to THAT checkout at once; to move the whole factory, commit the
// file through a PR like any other harness change (the settled.json shape).
// `forge status` and the warden pulse show every squad that exists here.
//
// Exit codes: 0 done, 1 refused (loud reason on stderr), 2 usage.

import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseSquadsDir, squadSlug, squadLabel, squadDisplay, resolveSquadLanes } from './lib/squads.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const cmd = argv[0]
const rest = argv.slice(1)

const arg = (name, dflt) => {
    const i = rest.indexOf(`--${name}`)
    return i >= 0 && rest[i + 1] !== undefined ? rest[i + 1] : dflt
}
const hasFlag = (name) => rest.includes(`--${name}`)
const squadsDir = arg('dir', join(ROOT, 'scripts', 'squads'))
const die = (msg) => { console.error(`squadcli: ${msg}`); process.exit(1) }
const usage = (msg) => { console.error(`squadcli: ${msg}`); process.exit(2) }

function loadSquads() {
    try { return parseSquadsDir(squadsDir) } catch (e) { die(e.message) }
}

if (cmd === 'focus') {
    const game = rest.find((a) => !a.startsWith('--'))
    if (!game) usage('focus <game> --lanes <N|ids> [--critic <lane>] [--strictness low|medium|high] [--replan-hours N] [--reference-pull]')
    const slug = squadSlug(game)
    if (!slug) die(`"${game}" does not reduce to a slug (a-z0-9-)`)
    const lanesSpec = arg('lanes')
    if (lanesSpec === undefined) die('focus needs --lanes <count|explicit ids> (e.g. --lanes 4 or --lanes c,d,e)')
    let lanes
    try { lanes = resolveSquadLanes(lanesSpec) } catch (e) { die(e.message) }
    const strictness = arg('strictness', 'medium')
    if (!['low', 'medium', 'high'].includes(strictness)) die(`--strictness must be low/medium/high (got "${strictness}")`)
    const replanHours = Number(arg('replan-hours', '24'))
    if (!Number.isInteger(replanHours) || replanHours < 1 || replanHours > 720) die(`--replan-hours must be an integer 1..720 (got "${arg('replan-hours')}")`)
    const referencePull = hasFlag('reference-pull')
    // #7941: the critic seat — optional lane id, refused when it builds for
    // the squad (parseSquadFile holds the same law; focus says it at write time).
    const critic = arg('critic')
    if (critic !== undefined) {
        if (!critic || critic !== String(critic).trim()) die('--critic needs a lane id (e.g. --critic e)')
        if (lanes.includes(critic)) die(`lane "${critic}" is a build lane of this squad — the critic seat takes no build work from it (#7941 item 1)`)
    }

    const dir = squadsDir
    if (existsSync(dir)) {
        for (const s of loadSquads()) {
            if (s.game === slug) die(`squad "${slug}" already exists (${join(dir, `${slug}.json`)}) — unfocus it first to re-form`)
            const hit = s.lanes.filter((l) => lanes.includes(l))
            if (hit.length) die(`lane(s) ${hit.join(', ')} are already on squad "${s.game}" — one squad per lane; unfocus "${s.game}" or pick other lanes`)
        }
    }
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${slug}.json`)
    const cfg = { game: slug, lanes, criticStrictness: strictness, replanHours, referencePull }
    if (critic !== undefined) cfg.critic = critic
    writeFileSync(file, `${JSON.stringify(cfg, null, 2)}\n`)

    // Warn-only registry check (never refuses — the slug is Jon's word).
    try {
        const src = readFileSync(join(ROOT, 'src/config/games.js'), 'utf8')
        const labels = [...src.matchAll(/label:\s*['"]([^'"]+)['"]/g)].map((m) => squadSlug(m[1]))
        const dirs = [...src.matchAll(/path:\s*['"][^'"]*?\/([A-Za-z0-9]+)['"]/g)].map((m) => squadSlug(m[1]))
        if (!labels.includes(slug) && !dirs.includes(slug)) {
            console.error(`squadcli: note — no registry game matches "${slug}" (typo risk; the squad is written anyway)`)
        }
    } catch { /* no registry readable: skip the warn */ }

    console.log(`focused: squad "${squadDisplay(slug)}" (${squadLabel(slug)}) on ${lanes.length} lane(s): ${lanes.join(', ')}`)
    if (critic !== undefined) console.log(`critic:  seat on lane ${critic} — it judges the squad's visible PRs and takes no build work (#7941)`)
    console.log(`config:  ${file}`)
    console.log(`next:    label the open issues the squad should take \`${squadLabel(slug)}\`;`)
    console.log(`         the fence holds those lanes to them from the next plan tick.`)
    console.log(`         commit ${file.replace(`${ROOT}/`, '')} through a PR to move the whole factory (warden reads main).`)
    process.exit(0)
}

if (cmd === 'unfocus') {
    const game = rest.find((a) => !a.startsWith('--'))
    if (!game) usage('unfocus <game>')
    const slug = squadSlug(game)
    const file = join(squadsDir, `${slug}.json`)
    if (!existsSync(file)) die(`no squad "${slug}" (${file}) — nothing to return`)
    unlinkSync(file)
    console.log(`unfocused: squad "${squadDisplay(slug)}" removed — its lanes are back on the whole queue.`)
    console.log(`nothing else changed: issues, labels and running sessions are untouched.`)
    process.exit(0)
}

if (cmd === 'list') {
    // One line per squad for `forge status` / the pulse: "<slug>\t<lane ids>".
    // Empty dir / no dir = no output, exit 0 (a forge with no squads is the
    // default, not an error).
    let squads
    try { squads = parseSquadsDir(squadsDir) } catch { squads = null }
    if (!squads) process.exit(0)
    for (const s of squads) console.log(`${s.game}\t${s.lanes.join(',')}\t${s.criticStrictness}\t${s.replanHours}\t${s.referencePull}\t${s.critic || ''}`)
    process.exit(0)
}

usage('focus <game> --lanes <N|ids> | unfocus <game> | list')