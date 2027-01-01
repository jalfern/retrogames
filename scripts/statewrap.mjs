#!/usr/bin/env node
// statewrap.mjs — the step-7 STATE wrap commit, race-proof (#9632).
//
//   node scripts/statewrap.mjs --slot e --message "STATE: slot e wrap — ..."
//
// The wrap commit stages the SHARED main checkout's STATE.md — the one file
// every lane's step 7 writes there — minutes after the session wrote it. A
// parallel lane's report landing in that window gets staged instead: on
// 2026-12-21 slot b's director pass wrote its report over slot e's wrap in
// ~/Dev/retrogames/STATE.md, and e's `git add STATE.md` committed b's content
// under a slot-e title (f9ce4c6, PR #9631); e's own report never reached main.
//
// This script makes the committed content PROVABLY the slot's own, from the
// one source a parallel lane can never race: the slot park
// /tmp/forge/STATE.<slot>.parked.md, written by the session itself via
// `statepark park <slot>` (#1430's slot-scoped handoff).
//
//   1. the slot park must exist and its first line must name this slot
//      (`forge lane <slot>`) — a missing or wrong-slot park refuses;
//   2. the working tree is staged only when its own STATE.md header names
//      this slot (post-park edits survive); foreign content is restored from
//      the slot park before staging;
//   3. the STAGED BLOB is header-checked after `git add` — if another lane's
//      write won the race between restore and add, the script restores once
//      more, re-checks, and refuses rather than committing foreign content;
//   4. STATE.md is the only file that may be staged; `main` and a detached
//      HEAD refuse (the wrap lands on a state/<slot>-wrap branch).
//
// Exit 0 only when a commit carrying this slot's own report landed — or the
// staged copy already equals HEAD (WRAP-EMPTY: nothing to commit, nothing
// torn). Proven by `npm run statewrapcheck` (sandboxed throwaway repos; the
// #9632 tear itself is W1 there — make the write inside `restore` a no-op and
// W1a–W1e go red).
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { stampDone } from './lib/sessiondone.mjs'

const args = process.argv.slice(2)
const flag = (name) => {
    const i = args.indexOf(`--${name}`)
    return i !== -1 && args[i + 1] !== undefined ? args[i + 1] : null
}

const slot = flag('slot')
const message = flag('message')
const parkDir = flag('park-dir') || process.env.STATEPARK_DIR || '/tmp/forge'

const die = (reason) => { console.error(`statewrap: REFUSED — ${reason}`); process.exit(1) }

if (!slot || !/^[a-z0-9-]+$/.test(slot)) die(`need --slot <slot> (got ${JSON.stringify(slot)})`)
if (!message || !message.trim()) die('need --message "<commit message>"')

const git = (...argv) => {
    const r = spawnSync('git', argv, { encoding: 'utf8' })
    return { status: r.status ?? 1, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() }
}

const root = git('rev-parse', '--show-toplevel')
if (root.status !== 0) die('not inside a git checkout')
const repo = root.out

// The wrap lands on a state/<slot>-wrap branch, never on `main` or a detached
// HEAD (forge-merge's own guards, same shape).
const branch = git('branch', '--show-current').out
if (!branch) die('detached HEAD — cut state/<slot>-wrap from origin/main first (LANES.md step 7)')
if (branch === 'main') die('on `main` — cut state/<slot>-wrap from origin/main first (LANES.md step 7)')
if (!/state|wrap/i.test(branch)) {
    console.log(`statewrap: NOTE — branch '${branch}' does not look like a state wrap branch; the commit lands there`)
}

// 1. the slot park: the source a parallel lane can never race (#1430).
const parkPath = join(parkDir, `STATE.${slot}.parked.md`)
let park
try { park = readFileSync(parkPath, 'utf8') } catch {
    die(`no slot park at ${parkPath} — run \`node scripts/statepark.mjs park ${slot}\` first (step 7 parks right after writing)`)
}
const headerRe = new RegExp(`forge lane ${slot}\\b`, 'i')
const firstLine = (c) => (String(c).split('\n').map((l) => l.trim()).find((l) => l) || '')
const owns = (c) => headerRe.test(firstLine(c))
if (!owns(park)) {
    die(`${parkPath} holds another lane's report (first line: "${firstLine(park).slice(0, 80)}") — the park was written for the wrong slot`)
}

// 4a. the wrap commit carries STATE.md and nothing else.
const staged = git('diff', '--cached', '--name-only').out.split('\n').filter(Boolean)
const foreign = staged.filter((p) => p !== 'STATE.md')
if (foreign.length) die(`unstage first — the wrap commit carries STATE.md only, but these are staged: ${foreign.join(', ')}`)

const statePath = join(repo, 'STATE.md')
const restore = (note) => {
    writeFileSync(statePath, park)
    console.log(`statewrap: ${note}`)
}

// 2. the working tree is this slot's own -> stage it (post-park edits
//    survive); foreign or missing content -> restore the slot park (#9632).
let wt = null
try { wt = readFileSync(statePath, 'utf8') } catch { /* missing: the restore covers it */ }
if (wt === null || !owns(wt)) {
    restore(`restored slot ${slot}'s parked report over foreign STATE.md content (#9632)`)
} else {
    console.log(`statewrap: working tree carries slot ${slot}'s own report — staging it`)
}

git('add', '--', 'STATE.md')

// 3. the staged blob is the contract: header-check it; if a parallel write
//    won the race between restore and add, restore once more and re-check —
//    a second miss refuses rather than commits foreign content.
let blob = git('show', ':STATE.md').out
if (!owns(blob)) {
    restore('STATE.md changed under the wrap between restore and add — restoring the slot park and re-staging')
    git('add', '--', 'STATE.md')
    blob = git('show', ':STATE.md').out
    if (!owns(blob)) {
        git('reset', '-q', '--', 'STATE.md')
        die(`the staged STATE.md still is not slot ${slot}'s (first line: "${firstLine(blob).slice(0, 80)}") — another lane is writing this checkout; re-run once it settles`)
    }
}

// The staged set must still be exactly STATE.md at commit time.
const staged2 = git('diff', '--cached', '--name-only').out.split('\n').filter(Boolean)
if (staged2.filter((p) => p !== 'STATE.md').length) {
    die('a foreign file entered the index mid-run — the wrap is not committed; unstage it and re-run')
}

// Nothing to commit? The report on main already equals this copy.
if (git('diff', '--cached', '--quiet', 'HEAD', '--', 'STATE.md').status === 0) {
    console.log('WRAP-EMPTY: the staged STATE.md equals HEAD — main already carries this report; nothing to commit')
    stampDone(slot) // #13036: the wrap landed (empty) — stamp the done-marker
    process.exit(0)
}

const c = git('commit', '-q', '-m', message)
if (c.status !== 0) die(`git commit failed: ${c.err || c.out}`)

// Final witness: the commit carries STATE.md and nothing else.
const files = git('show', '--name-only', '--format=', 'HEAD').out.split('\n').filter(Boolean)
if (files.length !== 1 || files[0] !== 'STATE.md') {
    die(`the commit touches ${files.join(', ')} — not STATE.md alone; inspect before pushing`)
}
console.log(`WRAPPED ${git('rev-parse', '--short', 'HEAD').out} — ${message}`)
stampDone(slot) // #13036: the wrap commit landed — stamp the done-marker
process.exit(0)
