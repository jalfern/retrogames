// #1359 — a killed --mutate run must not leave mutants in the tree.
// The 2026-10-31 incident: `timeout 120 npm run attractcheck -- --mutate`
// was killed mid-mutation; SIGTERM landed inside spawnSync, the restore line
// never ran, and the SONAR mutant sat in src/games/Sonar/attract.js looking
// like a real rules failure on every later run. This gate proves three things:
//
//   1. KILL CANARY   — a fixture that plants WITHOUT the guard stays dirty
//                      after SIGTERM (the test can actually see a corpse, so
//                      a green below is not vacuous).
//   2. GUARD         — the same fixture through plant() comes back clean.
//   3. WIRING AUDIT  — every scripts/*.mjs that takes --mutate and writes
//                      with writeFileSync is either proven tmp-only (SAFE,
//                      with a reason) or imports lib/mutateguard.mjs and
//                      plants through it. A new disk mutator added without
//                      the guard goes red here.
//   4. JURISDICTION  — a dirty public/replays/** stamp neither refuses the
//                      run nor aborts it mid-run (#7465: generated output is
//                      not source), while a dirty SOURCE file still does
//                      both. Proven able to fail: under --mutate a guard
//                      copy with the jurisdiction filter gutted must die on
//                      the replays scenario.
//
//   npm run muteguardcheck          # gates
//   npm run muteguardcheck -- --mutate   # + one guard-disable mutant of the
//                                        lib itself; it MUST make test 2 die

import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { plant, plantNew, pull } from './lib/mutateguard.mjs'

const HERE = import.meta.dirname
const ROOT = join(HERE, '..')
const WORK = join(ROOT, '.muteguard-tmp')
const GUARD = join(HERE, 'lib', 'mutateguard.mjs')
const SENTINEL = 'the bytes before the mutant\n'
const MUTANT = 'THE MUTANT IS STILL HERE\n'
const STAMP = '.mutant-running' // #2049: the freeze marker, also in .gitignore
const MUTATE = process.argv.includes('--mutate')

let passes = 0, fails = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

// A tiny node spawn doubles as a poll delay: no timers needed around it.
const nap = (ms) => spawnSync(process.execPath, ['-e', '0'], { timeout: ms })

// The fixture: write a sentinel, plant a mutant, then block in a child the
// way real checks do — and NEVER reach its own restore. Only a signal can
// rewind it. With `raw` it writes without the guard, reproducing the
// incident exactly. The guarded path imports the guard FRESH (cache-busted)
// so the --mutate mutant of the lib reaches the child, not a cached module.
const FIXTURE = `
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const [file, sentinel, mutant, guarded, guardPath] = process.argv.slice(2)
writeFileSync(file, sentinel)
if (guarded === 'guard' || guarded === 'guard-url') {
    const { plant } = await import(guardPath + '?v=' + Date.now())
    if (guarded === 'guard-url') {
        // #1679: cometcheck hands the guard new URL(...) paths, not strings
        const { pathToFileURL } = await import('node:url')
        plant(new URL(pathToFileURL(file).href), mutant)
    } else {
        plant(file, mutant)
    }
} else {
    writeFileSync(file, mutant)
}
spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'])
process.exit(3)
`

// Run the fixture, SIGTERM its process group once the mutant is on disk,
// then check the bytes left behind. expect: 'clean' (guard works) or
// 'dirty' (corpse must survive — the canary).
function killRun(label, guarded, expect, guardPath = GUARD, quietFail = false) {
    return new Promise((resolvePromise) => {
        const file = join(WORK, `${label}.txt`)
        writeFileSync(join(WORK, 'fixture.mjs'), FIXTURE)
        const child = spawn(process.execPath,
            [join(WORK, 'fixture.mjs'), file, SENTINEL, MUTANT, guarded, guardPath],
            { detached: true, stdio: 'ignore' })
        let killed = false, planted = false, settled = false
        const finish = (cond, name, detail, obs) => {
            if (settled) return
            settled = true
            clearInterval(poll)
            // resolves false = the file did NOT come back clean (corpse found).
            if (!cond && quietFail) console.log(`  note ${label}: ${detail || 'corpse'} — expected under the mutant`)
            else ok(cond, name, detail)
            rmSync(file, { force: true })
            resolvePromise(obs === undefined ? cond : obs)
        }
        const poll = setInterval(() => {
            if (settled) return
            if (!planted) {
                let cur = ''
                try { cur = readFileSync(file, 'utf8') } catch { /* not written yet */ }
                if (cur === MUTANT) planted = true
            }
            if (planted && !killed) {
                killed = true
                try { process.kill(-child.pid, 'SIGTERM') } catch { /* already gone */ }
            }
        }, 20)
        child.on('exit', () => {
            if (!planted) { finish(false, `${label}: mutant observed before the kill`,
                'fixture finished before the mutant was ever seen — test would be vacuous', 'vacuous'); return }
            if (!killed) { try { process.kill(-child.pid, 'SIGTERM') } catch { /* gone */ } }
            nap(50)
            let cur = null
            try { cur = readFileSync(file, 'utf8') } catch { /* gone */ }
            if (expect === 'dirty') {
                finish(cur === MUTANT, `${label}: guardless mutant survives SIGTERM (corpse visible)`,
                    cur === MUTANT ? '' : `expected a corpse, found ${JSON.stringify(cur)}`)
            } else {
                finish(cur === SENTINEL, `${label}: file restored after SIGTERM`,
                    cur === null ? 'file missing' : `left on disk: ${JSON.stringify(cur.trim())}`)
            }
        })
        setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL') } catch { /* gone */ } }, 15000).unref()
    })
}

// ---- wiring audit ----------------------------------------------------------
// Scripts whose writeFileSync calls were read and confirmed tmp-only /
// report-only (no tracked file is ever rewritten — read before adding here):
const SAFE = {
    'run-checks.mjs': 'spawns child checks; the children guard themselves',
    'kartcheck.mjs': 'mutates copies under /tmp (mut-sim.mjs)',
    'outpostcheck.mjs': 'writes mutant copies into a mkdtemp dir',
    'paperscheck.mjs': 'writes mutant copies into a mkdtemp dir',
    // #1711 S8: CLAP_DUMP copies the synth take's stored bytes to a tmp path
    // for the --file= analyze self-prove; paths outside tmpdir are refused.
    'plaicraft-clap.mjs': 'CLAP_DUMP take-dump constrained to tmpdir; reads --file, mutates nothing tracked',
    // Read 2026-12-16 (#8091): the --mutate alias brought claptestplay into the
    // audit's view. Its only write is the claptest-take-*.json dump under
    // realpathSync(os.tmpdir()) handed to the `--file=` re-grade child, and
    // rmSync'd right after. Nothing tracked is ever rewritten.
    'claptestplay.mjs': 'take dumps under tmpdir for the plaicraft-clap --file= re-grade; never rewrites tracked files',
    'ws2check.mjs': 'mkdtemp fixture dirs + tmpdir html only; mutants run in memory',
    // Pre-existing on main since 2ee8b35 (scripts/*.mjs is docs-shaped, so no
    // scope ran the audit when it landed — noted on #1571). Read 2026-11-05:
    // every writeFileSync targets mkdtempSync(tmpdir()) dirs or tmpdir html.
    'ws3check.mjs': 'mkdtemp fixture dirs + tmpdir html only; mutants run in memory',
    'sweepcheck.mjs': 'mutant copy under /tmp (ms-mut-*.mjs)',
    'watchcheck.mjs': 'mutates a copy at /tmp/forge/watch/, never scripts/watch.sh',
    'recmethods.mjs': 'writes JSON replay stamps, not source mutants',
    'replaycheck.mjs': 'writes JSON replay stamps, not source mutants',
    // Read 2026-11-06 (#601 main-fix): every writeFileSync targets
    // mkdtempSync(tmpdir()/shimcheck-*) — throwaway git repos, the lock dir
    // under root, and the dead-shim copy. Nothing tracked is ever rewritten.
    'shimcheck.mjs': 'mkdtemp fixture dirs + dead-shim copy under tmpdir; never rewrites tracked files',
    // Read 2026-11-14 (#2279): sandbox git repos and the mutant copy live under
    // mkdtempSync(tmpdir()/wtcheck-*); the tool it audits removes ONLY through
    // `git worktree remove` inside those throwaway repos.
    'worktreepurgecheck.mjs': 'mkdtemp fixture repos + mutant copy under tmpdir; never rewrites tracked files',
    // Read 2026-11-25 (#3419): every write/append/utimes in sections D and G
    // targets mkdtempSync(tmpdir()/lanecheck-probe-*|statepark) dirs — wiring
    // pins read scripts by path but never write; nothing tracked is rewritten.
    'lanecheck.mjs': 'mkdtemp fixture dirs under tmpdir only; reads scripts, writes nothing tracked',
    // Read 2026-12-14 (#6224): the bare-sweep's only writes are the
    // `.mutant-running` stamp at the worktree root (gitignored, untracked,
    // removed via finish() before every exit; a SIGKILL leaves it behind,
    // which worktreepurge reads as a conservative KEEP). Mutants run in
    // memory in spawned children — no tracked file is ever rewritten.
    'grindcheck.mjs': 'writes only the gitignored .mutant-running sweep stamp (#6224); mutants run in memory',
}

function audit() {
    console.log('wiring audit (--mutate scripts that write on disk must use the guard)')
    const files = readdirSync(join(HERE)).filter((f) => f.endsWith('.mjs') && f !== 'muteguardcheck.mjs')
    let checked = 0
    for (const f of files) {
        const src = readFileSync(join(HERE, f), 'utf8')
        if (!src.includes('--mutate')) continue
        // A converted script plants through the guard instead of writeFileSync —
        // the audit must see BOTH states, or a retrofit would delete its own candidates.
        if (!src.includes('writeFileSync(') && !src.includes('mutateguard')) continue
        if (SAFE[f]) { checked++; ok(true, `${f}: SAFE — ${SAFE[f]}`); continue }
        const wired = src.includes('lib/mutateguard.mjs') && /\b(plant\w*|pull|guardExit)\(/.test(src)
        ok(wired, `${f}: disk mutator is wired to the guard`,
            wired ? '' : 'no lib/mutateguard.mjs import — a SIGTERM here leaves a corpse (#1359)')
        checked++
    }
    ok(checked >= 20, `audit checked ${checked} mutator scripts (floor 20 — a silently shrinking audit is its own bug)`)
}

// --mutate: a COPY of the lib with its signal list gutted. The GUARD test
// MUST go red against it; the pristine lib MUST stay green. The mutant
// lives in tmp so even a SIGKILL can't leave a broken guard in the tree —
// a corpse gate that produces corpses would be a joke.
const SIGS = "for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) {"
async function mutantKill() {
    console.log('mutant (must die): a guard copy that stops catching SIGTERM')
    const copy = join(WORK, 'guard-mutant.mjs')
    writeFileSync(copy, readFileSync(GUARD, 'utf8').replace(SIGS, "for (const sig of ['SIGHUP']) {"))
    const obs = await killRun('guard-under-mutant', 'guard', 'clean', copy, true)
    ok(obs === false, 'mutant dies: guardless copy left a corpse the gate saw', `observed ${JSON.stringify(obs)}`)
    await killRun('guard-pristine', 'guard', 'clean')
    ok(readFileSync(GUARD, 'utf8').includes(SIGS), 'the real mutateguard.mjs was never touched')
    rmSync(copy, { force: true })
}

// #7465: gut the jurisdiction filter in a guard COPY — the dirty-stamp
// scenario MUST go red against it (a fix that cannot fail is decoration).
// Same shape as mutantKill: the mutant lives in tmp, the real lib is never
// touched. The pristine guard runs the SAME scenario first, so the red is
// proven to be the filter's doing, not a broken fixture.
const JUR = 'const isOutput = (file) => OUTPUT.some((re) => re.test(file))'
async function mutantReplays() {
    console.log('mutant (must die): a guard copy that treats replay output as source again')
    const src = readFileSync(GUARD, 'utf8')
    if (!src.includes(JUR)) { ok(false, 'mutant: the jurisdiction filter is where the mutation expects it', 'filter line moved — update JUR'); return }
    const mini = join(WORK, 'jur-fixture.mjs')
    writeFileSync(mini, [
        "import { writeFileSync } from 'node:fs'",
        "const [repo, guardPath] = process.argv.slice(2)",
        "const { plant } = await import(guardPath + '?v=' + Date.now())",
        "writeFileSync(repo + '/public/replays/stamped.json', 'DIRTY')",
        "plant(repo + '/fix.txt', 'MUTANT')",
        "console.log('NOT-REFUSED')",
    ].join('\n'))
    const scenario = (guardPath) => {
        const REPO = join(WORK, `jur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`)
        rmSync(REPO, { recursive: true, force: true })
        mkdirSync(join(REPO, 'public', 'replays'), { recursive: true })
        writeFileSync(join(REPO, 'fix.txt'), SENTINEL)
        writeFileSync(join(REPO, 'public', 'replays', 'stamped.json'), 'CLEAN')
        const g = (args) => spawnSync('git', ['-C', REPO, ...args], { stdio: 'ignore' }).status === 0
        const seeded = g(['init']) && g(['config', 'user.email', 'qa@muteguard.test']) && g(['config', 'user.name', 'muteguard']) && g(['add', '-A']) && g(['commit', '-m', 'init'])
        const r = seeded ? spawnSync(process.execPath, [mini, REPO, guardPath], { encoding: 'utf8', timeout: 30000 }) : null
        rmSync(REPO, { recursive: true, force: true })
        return r
    }
    const live = scenario(GUARD)
    ok(live && live.status === 0 && /NOT-REFUSED/.test(live.stdout || ''),
        'replays mutant proof: the pristine guard runs the same dirty-stamp scenario clean', `exit ${live && live.status} ${(live && (live.stderr || '')).trim().slice(0, 140)}`)
    const copy = join(WORK, 'guard-nojur.mjs')
    writeFileSync(copy, src.replace(JUR, 'const isOutput = () => false'))
    const dead = scenario(copy)
    ok(dead && dead.status === 1 && /#2047/.test(dead.stderr || ''),
        'mutant dies: without the filter the same scenario refuses again', `exit ${dead && dead.status}`)
    ok(readFileSync(GUARD, 'utf8').includes(JUR), 'the real mutateguard.mjs was never touched')
    rmSync(copy, { force: true })
}

// #1679 — cometcheck built its module paths as `new URL(...)` (what dynamic
// import() wants) and handed them straight to plant/pull: path.resolve(URL)
// threw ERR_INVALID_ARG_TYPE and killed the whole --mutate pass at the first
// URL site (every gate after the corridor never ran). The guard now accepts
// what fs accepts — this gate pins BOTH halves: no throw, and plant(URL) and
// pull(string-path) must land on the same remembered key (a mismatch would be
// a silent corpse, worse than the crash).
function urlKeys() {
    console.log('url keys — #1679: the guard receives URL paths and normalizes them')
    const toUrl = (f) => new URL(pathToFileURL(f).href)
    const file = join(WORK, 'urlkeys.txt')
    const fresh = join(WORK, 'urlfresh.txt')
    let threw = null
    try {
        writeFileSync(file, SENTINEL)
        plant(toUrl(file), MUTANT)
        ok(readFileSync(file, 'utf8') === MUTANT, 'plant(URL) writes the mutant')
        pull(file) // string path against a plant keyed by URL
        ok(readFileSync(file, 'utf8') === SENTINEL, 'pull(path) rewinds a plant(URL) key')
        plant(file, MUTANT) // mirror direction
        pull(toUrl(file))
        ok(readFileSync(file, 'utf8') === SENTINEL, 'pull(URL) rewinds a plant(path) key')
        rmSync(file, { force: true })
        plantNew(toUrl(fresh), MUTANT)
        ok(existsSync(fresh), 'plantNew(URL) creates the mutant file')
        pull(fresh) // string path must still know to unlink
        ok(!existsSync(fresh), 'pull(path) unlinks a plantNew(URL) file')
    } catch (e) {
        threw = e
    }
    ok(threw === null, 'no TypeError when the guard receives a URL', threw && `${threw.code}: ${threw.message}`)
    rmSync(file, { force: true })
    rmSync(fresh, { force: true })
}

// #2049 — the tree is FROZEN during a mutant run. Planting rewrites tracked
// files in place; studio's `git add` raced asteroidscheck --mutant, mutant
// text rode into the commit and shipped via PR #2047 while every trusted gate
// result was measured on the clean tree. The guard now refuses to start dirty,
// aborts when another tracked file changes while a mutant is down, and parks
// .mutant-running at the worktree root for the run's whole life. Proved in a
// throwaway git repo (git is present in CI — checkout itself needs it; the
// section skips loudly if not).
function freezeTree() {
    console.log('freeze — #2049: refuse dirty, abort on concurrent edit, stamp while live')
    const REPO = join(WORK, 'repo')
    rmSync(REPO, { recursive: true, force: true })
    mkdirSync(REPO, { recursive: true })
    const g = (args) => { try { return spawnSync('git', ['-C', REPO, ...args], { stdio: 'ignore' }).status === 0 } catch { return false } }
    if (!g(['init']) || !g(['config', 'user.email', 'qa@muteguard.test']) || !g(['config', 'user.name', 'muteguard'])) {
        ok(false, 'freeze: git available for the throwaway repo', 'no git binary — the guard cannot enforce #2049 here either')
        return
    }
    const clean = join(REPO, 'clean.txt')
    writeFileSync(clean, SENTINEL)
    writeFileSync(join(REPO, 'fix.txt'), SENTINEL)
    // #7465: a TRACKED generated replay stamp — the jurisdiction fixture.
    mkdirSync(join(REPO, 'public', 'replays'), { recursive: true })
    writeFileSync(join(REPO, 'public', 'replays', 'stamped.json'), '{"ticks":0}\n')
    g(['add', '-A'])
    if (!g(['commit', '-m', 'init'])) { ok(false, 'freeze: throwaway repo seeded'); return }
    const script = join(WORK, 'freeze-fixture.mjs')
    const FIXT = `
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const [repo, mode, guardPath, sentinel, stampFile] = process.argv.slice(2)
const { plant, pull } = await import(guardPath + '?v=' + Date.now())
const F = repo + '/fix.txt'
const stamp = () => existsSync(stampFile)
const out = {}
const run = (fn) => { try { fn() } catch (e) { out.threw = String((e && e.code) || e) } }
if (mode === 'refuse') {
    writeFileSync(F, 'DIRTY BEFORE THE RUN\\n') // fix.txt is tracked at HEAD; now it differs
    run(() => plant(F, 'MUTANT\\n'))
} else if (mode === 'concurrent') {
    run(() => plant(F, 'MUTANT\\n'))
    out.stampMid = stamp()
    writeFileSync(repo + '/clean.txt', 'POLLUTED WHILE MUTANT DOWN\\n') // session edits another file
    run(() => pull(F))
    out.stampGone = !stamp() // unreachable if pull aborts — the parent asserts after exit
} else if (mode === 'replays-refuse') {
    // #7465: the late-writer end-state — a generated stamp is dirty at run
    // start. Output is not source: plant() must not refuse.
    writeFileSync(repo + '/public/replays/stamped.json', 'DIRTY STAMP\\n')
    run(() => plant(F, 'MUTANT\\n'))
    out.planted = existsSync(F) && readFileSync(F, 'utf8') === 'MUTANT\\n'
    out.stampMid = stamp()
    run(() => pull(F))
    out.bytes = existsSync(F) ? readFileSync(F, 'utf8') : null
    out.stampGone = !stamp()
    out.stampLeft = readFileSync(repo + '/public/replays/stamped.json', 'utf8')
} else if (mode === 'replays-concurrent') {
    // #7465: the writer's late byte lands WHILE a mutant is down — the
    // polluter scan must skip output, and must not rewind the writer's file.
    run(() => plant(F, 'MUTANT\\n'))
    out.stampMid = stamp()
    writeFileSync(repo + '/public/replays/stamped.json', 'LATE WRITER\\n')
    run(() => pull(F))
    out.stampGone = !stamp()
    out.bytes = existsSync(F) ? readFileSync(F, 'utf8') : null
    out.stampLeft = readFileSync(repo + '/public/replays/stamped.json', 'utf8')
} else {
    run(() => plant(F, 'MUTANT\\n'))
    out.stampMid = stamp()
    run(() => pull(F))
    out.stampGone = !stamp()
    out.bytes = existsSync(F) ? readFileSync(F, 'utf8') : null
}
console.log(JSON.stringify(out))
process.exit(0)
`
    writeFileSync(script, FIXT)
    const runMode = (mode) => {
        // fresh worktree state per mode: prior modes deliberately leave dirt,
        // and the guard is designed to refuse on exactly that. Restoring both
        // tracked files byte-exact (rm would be a tracked deletion = dirt).
        try { execFileSync('git', ['-C', REPO, 'checkout', '--', '.'], { stdio: 'ignore' }) } catch { /* first run */ }
        writeFileSync(join(REPO, 'fix.txt'), SENTINEL)
        writeFileSync(join(REPO, 'clean.txt'), SENTINEL)
        rmSync(join(REPO, '.mutant-running'), { force: true })
        return spawnSync(process.execPath, [script, REPO, mode, GUARD, SENTINEL, join(REPO, '.mutant-running')], { encoding: 'utf8', timeout: 30000 })
    }
    let r = runMode('refuse')
    ok(r.status === 1 && /#2047/.test(r.stderr || '') && readFileSync(join(REPO, 'fix.txt'), 'utf8') === 'DIRTY BEFORE THE RUN\n',
        'refuse: plant() dies on a dirty tree without overwriting it', `exit ${r.status}`)
    r = runMode('clean')
    let o = {}
    try { o = JSON.parse(r.stdout) } catch { /* report below */ }
    ok(r.status === 0 && o.bytes === SENTINEL && o.stampMid === true && o.stampGone === true && !o.threw && !existsSync(join(REPO, '.mutant-running')),
        'clean: plant/pull round-trips to the HEAD bytes, stamp lives only for the run', `exit ${r.status} ${JSON.stringify(o)}`)
    r = runMode('concurrent')
    let diffAfter = null
    try { diffAfter = execFileSync('git', ['-C', REPO, 'diff', 'HEAD', '--name-only'], { encoding: 'utf8' }).trim() } catch { /* red below */ }
    ok(r.status === 1 && /#2049/.test(r.stderr || '') && diffAfter === 'clean.txt' && readFileSync(join(REPO, 'clean.txt'), 'utf8') === 'POLLUTED WHILE MUTANT DOWN\n' && !existsSync(join(REPO, '.mutant-running')),
        'abort: foreign edit named and left for its author, our mutant restored, stamp removed, exits red', `exit ${r.status} diff=${JSON.stringify(diffAfter)}`)
    // #7465 jurisdiction: generated output is not source. A dirty replay
    // stamp neither refuses the run nor pollutes it (the abort law above
    // stays red on a dirty SOURCE file — the guarantee is unchanged), and
    // the guard never rewrites the writer's bytes.
    r = runMode('replays-refuse')
    let ro = {}
    try { ro = JSON.parse(r.stdout) } catch { /* red below */ }
    ok(r.status === 0 && ro.planted === true && ro.stampMid === true && ro.bytes === SENTINEL && ro.stampGone === true && ro.stampLeft === 'DIRTY STAMP\n' && !/#2047/.test(r.stderr || ''),
        'replays: a dirty public/replays stamp does not refuse the run — output is not source (#7465)', `exit ${r.status} ${(r.stderr || '').trim().slice(0, 140)}`)
    r = runMode('replays-concurrent')
    ro = {}
    try { ro = JSON.parse(r.stdout) } catch { /* red below */ }
    ok(r.status === 0 && ro.stampMid === true && ro.bytes === SENTINEL && ro.stampGone === true && ro.stampLeft === 'LATE WRITER\n' && !/#2049/.test(r.stderr || ''),
        'replays: a stamp edited mid-run is not a polluter — no abort, writer bytes left untouched (#7465)', `exit ${r.status} ${(r.stderr || '').trim().slice(0, 140)}`)
    let c = spawnSync(process.execPath, [GUARD, '--check'], { cwd: ROOT, encoding: 'utf8' })
    ok(c.status === 0, '--check: quiet worktree answers safe to stage', `exit ${c.status} ${(c.stderr || '').trim()}`)
    writeFileSync(join(ROOT, '.mutant-running'), 'pid 4242\n')
    c = spawnSync(process.execPath, [GUARD, '--check'], { cwd: ROOT, encoding: 'utf8' })
    ok(c.status === 1 && /frozen/.test(c.stderr || '') && /4242/.test(c.stderr || ''),
        '--check: a live stamp is named with its pid', `exit ${c.status} ${(c.stderr || '').trim()}`)
    rmSync(join(ROOT, '.mutant-running'), { force: true })
    rmSync(REPO, { recursive: true, force: true })
}

async function run() {
    rmSync(WORK, { recursive: true, force: true })
    mkdirSync(WORK, { recursive: true })
    console.log('kill canary — no guard (must stay dirty: this gate can see corpses)')
    await killRun('canary', 'raw', 'dirty')
    console.log('guard — same fixture through plant() (must come back clean)')
    await killRun('guard', 'guard', 'clean')
    console.log('guard via URL — plant(new URL(...)) then SIGTERM (#1679)')
    await killRun('guard-url', 'guard-url', 'clean')
    urlKeys()
    freezeTree()
    audit()
    if (MUTATE) { await mutantKill(); await mutantReplays() }
    console.log(`\n${fails === 0 ? 'PASS' : 'FAIL'} — ${passes} passed, ${fails} failed`)
    process.exit(fails ? 1 : 0)
}

run()
