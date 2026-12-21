#!/usr/bin/env node
// statewrapcheck.mjs — the #9632 wrap-commit race, proven in a sandbox.
//
//   npm run statewrapcheck        (node-only, no network, throwaway repos)
//
// The tear (#9632): a step-7 wrap commit staged the SHARED main checkout's
// STATE.md minutes after the session wrote it — a parallel lane's report
// landed in the window and was committed under the wrong slot's title
// (f9ce4c6). W1 replays that tear against scripts/statewrap.mjs: the wrap
// must commit the slot's OWN parked report, never the foreign content sitting
// on the shared path. MUTANT (verified by hand 2026-12-21): make the
// writeFileSync inside `restore` in statewrap.mjs a no-op and W1a–W1e go red
// (the slot report can never be put back — the tear, back); the working-tree
// restore and the staged-blob check are two belts over the same tear, so
// breaking one alone leaves the other holding.
//
// The refusals are pinned too: a wrong-slot park (W2), a foreign staged file
// (W3), a detached HEAD or `main` (W5) — each exits non-zero and commits
// nothing. The wiring (LANES.md step 7, package.json, checks.mjs CORE,
// ci.yml static) is pinned in W7, the lanecheck D4 shape.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const STATEWRAP = join(here, 'statewrap.mjs')

let pass = 0
let fail = 0
const ok = (cond, label) => {
    if (cond) { pass++; console.log(`  ok   ${label}`) } else { fail++; console.log(`  FAIL ${label}`) }
}

const gitRaw = (cwd, ...argv) => execFileSync('git', argv, { cwd, encoding: 'utf8' })
const git = (cwd, ...argv) => gitRaw(cwd, ...argv).trim()
const runWrap = (cwd, parkDir, ...extra) => {
    try {
        return { status: 0, out: execFileSync('node', [STATEWRAP, '--park-dir', parkDir, ...extra], { cwd, encoding: 'utf8' }) }
    } catch (e) {
        return { status: e.status ?? 1, out: `${e.stdout || ''}${e.stderr || ''}` }
    }
}

const A = '# STATE — forge lane a (M3 Studio 1), 2026-12-21\n\na\'s wrap — the handoff.\n'
const B = '# STATE — forge lane b (M3 Studio 2), 2026-12-21\n\nb\'s report, written over a\'s.\n'

// A throwaway repo on a state branch; HEAD STATE.md = the seed report.
const sandbox = ({ state = '# STATE — old session\nthe previous report\n', branch = 'state/a-wrap' } = {}) => {
    const dir = mkdtempSync(join(tmpdir(), 'statewrap-'))
    const parkDir = join(dir, 'park')
    mkdirSync(parkDir, { recursive: true })
    git(dir, 'init', '-q', '-b', 'main')
    git(dir, 'config', 'user.name', 'statewrapcheck')
    git(dir, 'config', 'user.email', 'statewrapcheck@local')
    writeFileSync(join(dir, 'STATE.md'), state)
    git(dir, 'add', '-A')
    git(dir, 'commit', '-qm', 'seed')
    if (branch !== 'main') git(dir, 'checkout', '-qb', branch)
    return { dir, parkDir, headState: () => gitRaw(dir, 'show', 'HEAD:STATE.md'), headSha: () => git(dir, 'rev-parse', 'HEAD') }
}
const clean = (dir) => rmSync(dir, { recursive: true, force: true })

// W1 — the #9632 tear, replayed: a parks its report, b's write lands on the
// shared path, a's wrap must commit a's content and restore the tree.
{
    const { dir, parkDir, headState } = sandbox()
    writeFileSync(join(parkDir, 'STATE.a.parked.md'), A)
    writeFileSync(join(dir, 'STATE.md'), B)
    const r = runWrap(dir, parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — the tear, replayed')
    ok(r.status === 0, `W1a the wrap commits over foreign content (exit ${r.status}): ${r.out.trim().slice(0, 120)}`)
    ok(headState() === A, 'W1b the committed STATE.md is slot a\'s own report, not b\'s')
    ok(readFileSync(join(dir, 'STATE.md'), 'utf8') === A, 'W1c the working tree is restored to the slot report')
    ok(/WRAPPED /.test(r.out), 'W1d the wrap names the commit it made')
    clean(dir)
}

// W1e — STATE.md missing from the shared tree entirely: the park still wins.
{
    const { dir, parkDir, headState } = sandbox()
    writeFileSync(join(parkDir, 'STATE.a.parked.md'), A)
    rmSync(join(dir, 'STATE.md'))
    const r = runWrap(dir, parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — missing file')
    ok(r.status === 0 && headState() === A, `W1e a missing STATE.md is restored from the park (exit ${r.status})`)
    clean(dir)
}

// W2 — the park itself holds another lane's report: refuse, commit nothing.
{
    const { dir, parkDir, headState, headSha } = sandbox()
    writeFileSync(join(parkDir, 'STATE.a.parked.md'), B)
    const before = headSha()
    const r = runWrap(dir, parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — wrong park')
    ok(r.status !== 0 && /REFUSED/.test(r.out), `W2a a wrong-slot park refuses (exit ${r.status})`)
    ok(/another lane/.test(r.out), 'W2b the refusal names the wrong slot')
    ok(headState() !== B && headSha() === before, 'W2c nothing foreign was committed')
    clean(dir)
}

// W3 — a foreign file staged: the wrap carries STATE.md only.
{
    const { dir, parkDir, headSha } = sandbox()
    writeFileSync(join(parkDir, 'STATE.a.parked.md'), A)
    writeFileSync(join(dir, 'other.txt'), 'x')
    git(dir, 'add', 'other.txt')
    const before = headSha()
    const r = runWrap(dir, parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — foreign staged')
    ok(r.status !== 0 && /other\.txt/.test(r.out), `W3a a foreign staged file refuses and is named (exit ${r.status})`)
    ok(headSha() === before, 'W3b nothing was committed')
    clean(dir)
}

// W4 — the session edited STATE.md after parking (same slot header): the
// working tree wins — post-park edits are not lost.
{
    const { dir, parkDir, headState } = sandbox()
    const edited = A + 'DEPTH: lane=a work=#1 peak=1 compactions=0\n'
    writeFileSync(join(parkDir, 'STATE.a.parked.md'), A)
    writeFileSync(join(dir, 'STATE.md'), edited)
    const r = runWrap(dir, parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — post-park edit')
    ok(r.status === 0 && headState() === edited, `W4a a post-park edit survives the wrap (exit ${r.status})`)
    clean(dir)
}

// W5 — the wrap lands on a state branch: detached HEAD and `main` refuse.
{
    const det = sandbox()
    writeFileSync(join(det.parkDir, 'STATE.a.parked.md'), A)
    git(det.dir, 'checkout', '-q', '--detach', 'HEAD')
    const rd = runWrap(det.dir, det.parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — detached')
    ok(rd.status !== 0 && /detached/i.test(rd.out), `W5a a detached HEAD refuses (exit ${rd.status})`)
    clean(det.dir)
    const mn = sandbox({ branch: 'main' })
    writeFileSync(join(mn.parkDir, 'STATE.a.parked.md'), A)
    const rm = runWrap(mn.dir, mn.parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — on main')
    ok(rm.status !== 0 && /main/.test(rm.out), `W5b \`main\` refuses (exit ${rm.status})`)
    clean(mn.dir)
}

// W6 — nothing to commit: the staged copy already equals HEAD.
{
    const { dir, parkDir, headSha } = sandbox({ state: A })
    writeFileSync(join(parkDir, 'STATE.a.parked.md'), A)
    const before = headSha()
    const r = runWrap(dir, parkDir, '--slot', 'a', '--message', 'STATE: slot a wrap — empty')
    ok(r.status === 0 && /WRAP-EMPTY/.test(r.out), `W6a an unchanged report answers WRAP-EMPTY (exit ${r.status})`)
    ok(headSha() === before, 'W6b WRAP-EMPTY commits nothing')
    clean(dir)
}

// W7 — the wiring: the playbook names the tool, the alias exists, the CORE
// table and the ci.yml static job replay it (the lanecheck D4 shape).
{
    const lanesMd = readFileSync(join(here, 'LANES.md'), 'utf8')
    ok(lanesMd.includes('statewrap.mjs --slot <slot>'), 'W7a LANES.md step 7 commits the wrap through statewrap.mjs')
    ok(!/git add STATE\.md/.test(lanesMd), 'W7b LANES.md no longer teaches a bare `git add STATE.md`')
    const pkg = readFileSync(join(here, '..', 'package.json'), 'utf8')
    ok(pkg.includes('"statewrapcheck"'), 'W7c package.json carries the statewrapcheck alias')
    const checks = readFileSync(join(here, 'checks.mjs'), 'utf8')
    ok(checks.includes("'statewrapcheck'"), 'W7d checks.mjs CORE replays statewrapcheck nightly')
    const ci = readFileSync(join(here, '..', '.github', 'workflows', 'ci.yml'), 'utf8')
    ok(ci.includes('npm run statewrapcheck'), 'W7e ci.yml static job runs statewrapcheck')
}

console.log(`statewrapcheck: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
