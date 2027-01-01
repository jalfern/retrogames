#!/usr/bin/env node
// contrabaseline — #13022: the CONTRA squad recorder, in the shape of
// scripts/grindbaseline.mjs (#7780). The GRIND CITY recorder cannot record a
// contra run (hardcoded metaId/URL/baseline root), so the CONTRA squad's
// critic seat has no run to record on: the evidence path proves existence,
// never quality, and an evidence-only squad never earns a verdict — it reads
// SATURATED on every third pass forever (#8337). This recorder gives the seat
// a recording to judge.
//
//   node scripts/contrabaseline.mjs <commit-or-worktree> [outdir] [--runs a,b] [--port P] [--keep]
//
// It drives CONTRA headless with the harness's OWN driving brain — the honest
// autopilot (#3064 harnessAuto, the same brain contracheck's win leg trusts on
// seeds 1..12) — and records the runs the squad's slices already name
// (bridge-run, hull-run, roster-run, hangar-run) plus a baseline run in every
// stage area (jungle, falls, boss) as reproducible sheets, written OUTSIDE the
// repo under ~/Dev/forge-squads/contra/baseline/<sha>/ with a baseline.json
// carrying the recorded head (#10515). The layout is the recorder's NATIVE one
// scripts/lib/critic.mjs reads: <sha>/run-<id>-judge/frame-NN.png + trace.json,
// so `critic.mjs judge --before <dir> --after <dir>` composes its sheets from
// the frames and the verdict stamps THIS head — never the live one.
//
// Reproducibility (#7780's law, same seed same run): the sim is seeded from
// ?seed=, the autopilot is a pure function of the sim state, and trace.json
// records the seed, the tick at every captured frame, and the state hash at
// that tick. Contra has no second lens (grind-city's ?judgecam is a
// grind-city art choice), so this is a SINGLE-CAMERA recording: recordingCamSplit
// answers false and the verdict says the camera was not split — honest, and the
// contract accepts it (#7941). A run whose area this head cannot drive is
// SKIPPED with a note, never fabricated — the slice meta's own law: until the
// recording carries it, the critic judges the standard legs at the low bar
// (#8522 item 1). Both named areas now carry their driver leg at main: hull
// warps straight in (#12993), the bridge stages at the west bank (#12992).
//
// Exit: 0 recorded (or honestly skipped every selected run) — 2 usage — 3 no
// free port — 4 dev server never came up.

import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { launch, openGame } from './lib/harness.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// The runs the squad names + the stage-area baselines. seed 7 is the law
// (grindbaseline's seed, the recorder's fixed start). `warp` is the area the
// run stands in (null = the jungle from the drop); `setup` rides into
// __contraTest.setup so a run can stage its area (the hangar's sortie layer,
// the bridge's west bank). `area` is what the warp-take check reads back: a
// warp took when the phase became the area's own (falls/boss/hull — #12993's
// warpHull sets phase 'hull'). The bridge (#12992) is a jungle chase BY
// DESIGN — its phase stays 'jungle', the fuse lighting under the runner's
// feet — so bridge-run carries no warp: the bridgeHere hook (the driver leg
// contracheck's own bridge legs drive) stands the hero at the west bank and
// the chase runs from there. #13039.
const RUNS = [
    { id: 'jungle-run', area: 'jungle', seed: 7, ticks: 1000, warp: null, feature: 'the jungle stage from the drop — the standard leg every slice is judged against' },
    { id: 'falls-run', area: 'falls', seed: 7, ticks: 1000, warp: 'falls', feature: 'the waterfall canyon — the second stage area' },
    { id: 'boss-run', area: 'boss', seed: 7, ticks: 1200, warp: 'boss', feature: 'the boss gate — the standard boss leg' },
    { id: 'roster-run', area: 'boss', seed: 7, ticks: 1200, warp: 'boss', feature: 'the boss roster (#12995) answers at the boss moment — this head records it on the standard boss leg' },
    { id: 'hangar-run', area: 'hangar', seed: 7, ticks: 1200, warp: 'boss', setup: { sortieNow: true }, feature: 'the hangar sortie layer (#2917) — a gunship hull stood at the parapet' },
    { id: 'bridge-run', area: 'bridge', seed: 7, ticks: 1000, warp: null, setup: { bridgeHere: true }, feature: 'the bridge (#12992) — the west-bank staging lights the fuse and the chase fires section by section behind the runner' },
    { id: 'hull-run', area: 'hull', seed: 7, ticks: 1000, warp: 'hull', feature: 'the alien hull (#12993) — the breach interior, warped straight in' },
]

// 12 marks per run — one 4x3 contact sheet's worth, evenly spaced.
const runMarks = (run) => Array.from({ length: 12 }, (_, i) => Math.round(run.ticks * (i + 1) / 13))

// In-page: hand the seat to the honest autopilot, place the area, then poll the
// sim's own clock and grab the live canvas as each mark's tick arrives. The loop
// is NEVER locked (no __game.step), so the rAF loop keeps drawing and frame()
// always shows the live canvas — the #3586 stale-chrome trap is avoided by
// awaiting a frame boundary before every grab.
const DRIVE = async ({ ticks, marks, warp, setup }) => {
    const ct = window.__contraTest
    const g = window.__game
    if (!ct || !g) return { error: 'page did not expose __contraTest/__game' }
    if (typeof ct.start === 'function') ct.start()
    // let the shell reach play (start is a state change; poll for it)
    for (let i = 0; i < 200 && ct.probe().screen !== 'play'; i++) await new Promise((r) => setTimeout(r, 25))
    if (ct.probe().screen !== 'play') return { error: `never reached play (screen=${ct.probe().screen})` }
    // hand the seat to the honest brain and place the area
    const opts = { auto: true, ...(setup || {}) }
    if (warp) opts.warp = warp
    ct.setup(opts)
    const phase = ct.probe().phase
    // the warp took when the phase became the area's own
    const warped = !warp || phase === warp
    if (!warped) return { warped: false, phase, metaId: g.meta && g.meta.id }
    const frames = [], ticksAt = [], hashes = [], trace = []
    const seen = { maxTick: 0, phases: {}, deaths: 0 }
    const order = [...marks].sort((a, b) => a - b)
    let oi = 0, reason = 'marks-done'
    // real-time budget: the sim runs at ~60 ticks/s, so give it 2.5x sim time
    const budgetMs = Math.round(ticks * (1000 / 60) * 2.5)
    const t0 = performance.now()
    while (oi < order.length) {
        if (performance.now() - t0 > budgetMs) { reason = 'budget'; break }
        const pr = ct.probe()
        if (pr.tick > seen.maxTick) seen.maxTick = pr.tick
        seen.phases[pr.phase] = (seen.phases[pr.phase] || 0) + 1
        if (pr.end != null) { reason = 'run-over'; break }
        if (pr.lives <= 0 && pr.cont && pr.cont.left === 0) { reason = 'no-continues'; break }
        if (pr.tick >= order[oi]) {
            await new Promise((r) => requestAnimationFrame(r))
            const pr2 = ct.probe()
            const f = g.frame()
            if (f && typeof f === 'string' && f.startsWith('data:')) {
                frames.push(f)
                ticksAt.push(pr2.tick)
                hashes.push(ct.hash())
                trace.push([pr2.tick, +pr2.x.toFixed(1), +pr2.y.toFixed(1), pr2.phase, pr2.weapon || ''])
            }
            oi++
        }
        await new Promise((r) => setTimeout(r, 6))
    }
    try { if (typeof g.release === 'function') g.release() } catch { /* loop was never locked */ }
    return { warped: true, phase, metaId: g.meta && g.meta.id, seed: ct.probe().seed, frames, ticksAt, hashes, trace, seen, reason }
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d }
const has = (n) => process.argv.includes(n)

const raw = process.argv.slice(2)
const [target, outRootArg] = raw.filter((a, i) => !a.startsWith('--') && !(raw[i - 1] === '--runs' || raw[i - 1] === '--port'))
const outRoot = resolve(outRootArg || join(homedir(), 'Dev/forge-squads/contra/baseline'))
const only = (arg('--runs', '') || '').split(',').filter(Boolean)
const runs = RUNS.filter((r) => !only.length || only.includes(r.id))
if (!target) { console.error('usage: node scripts/contrabaseline.mjs <commit-or-worktree> [outdir] [--runs jungle-run,falls-run] [--port P] [--keep]'); process.exit(2) }

// Resolve the target: a worktree path as-is, a commit ref into a temp worktree
// (node_modules symlinked from the repo — the recorder never installs).
let dir = resolve(target), tmp = null
if (!existsSync(join(dir, 'package.json'))) {
    tmp = join('/tmp/forge', `contrabaseline-${Date.now()}`)
    execFileSync('git', ['-C', REPO, 'worktree', 'add', '--detach', tmp, target], { stdio: 'pipe' })
    dir = tmp
    try { execFileSync('ln', ['-s', join(REPO, 'node_modules'), join(tmp, 'node_modules')], { stdio: 'pipe' }) } catch { /* node install instead */ }
}
const sha = execFileSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const outDir = join(outRoot, sha)
mkdirSync(outDir, { recursive: true })

// A dev server for the target: reuse --port when it answers, else spawn one on
// a free port in 5190..5199 and kill ONLY that pid at the end (devstop.sh).
let port = +arg('--port', 0), server = null
const up = async (p) => { try { const r = await fetch(`http://localhost:${p}/retrogames/`, { signal: AbortSignal.timeout(1500) }); return r.ok } catch { return false } }
if (port && !(await up(port))) port = 0
if (!port) {
    for (let p = 5190; p <= 5199; p++) { if (!(await up(p))) { port = p; break } }
    if (!port) { console.error('no free port in 5190..5199'); process.exit(3) }
    server = spawn('npm', ['run', 'dev', '--', '--port', String(port), '--strictPort'], { cwd: dir, env: { ...process.env, DEV_PORT: String(port) }, stdio: 'ignore', detached: true })
    for (let i = 0; i < 120 && !(await up(port)); i++) await new Promise((r) => setTimeout(r, 500))
    if (!(await up(port))) { console.error('dev server never came up'); process.exit(4) }
}
const base = `http://localhost:${port}`
console.error(`contrabaseline: ${sha} → ${outDir} (${runs.length} runs, port ${port})`)

const t0 = Date.now()
const record = []
try {
    for (const run of runs) {
        // A fresh browser per recording: the single-process headless shell on
        // these nodes dies between page loads in one browser (#7780). A recording
        // is a pure function of (seed, autopilot, commit), so ONE retry with a
        // fresh browser cannot corrupt it — only a second death fails the run.
        let lastErr = null
        for (let attempt = 1; attempt <= 2; attempt++) {
            let browser = null
            try {
                browser = await launch()
                const url = `${base}/retrogames/contra?seed=${run.seed}`
                const page = await openGame(browser, { url, viewport: { width: 900, height: 700 }, hook: '__contraTest', wait: 600, decline: true, hookWait: 60000 })
                await page.waitForFunction(() => !!window.__game, { timeout: 45000 })
                const out = await page.evaluate(DRIVE, { ticks: run.ticks, marks: runMarks(run), warp: run.warp, setup: run.setup || null })
                if (out.error) throw new Error(out.error)
                const metaId = String(out.metaId || '').toLowerCase()
                if (!metaId.includes('contra')) throw new Error(`page did not mount contra (got ${out.metaId})`)
                if (!out.warped) {
                    // this head carries no driver leg for the area — honest skip
                    console.error(`  ${run.id}: this head has no driver leg for '${run.area}' (phase stayed '${out.phase}') — the slice's PR adds it; skipped honestly (#8522: the critic judges the standard legs at the low bar)`)
                    record.push({ id: run.id, cam: 'judge', feature: run.feature, seed: run.seed, skipped: `no driver leg for ${run.area} on this head`, phase: out.phase })
                    lastErr = null
                    break
                }
                const d = join(outDir, `run-${run.id}-judge`)
                mkdirSync(d, { recursive: true })
                out.frames.forEach((f, i) => writeFileSync(join(d, `frame-${String(i).padStart(2, '0')}.png`), Buffer.from(f.split(',')[1], 'base64')))
                writeFileSync(join(d, 'trace.json'), JSON.stringify({ run: run.id, cam: 'judge', seed: out.seed, requestedSeed: run.seed, ticks: out.ticksAt, hashes: out.hashes, trace: out.trace, seen: out.seen, warp: run.warp || null, area: run.area, marks: runMarks(run), reason: out.reason }, null, 1))
                writeFileSync(join(d, 'drive.json'), JSON.stringify({ seed: out.seed, auto: true, warp: run.warp || null, setup: run.setup || null, ticks: run.ticks, marks: runMarks(run), captured: out.frames.length, reason: out.reason, phase: out.phase }, null, 1))
                record.push({ id: run.id, cam: 'judge', feature: run.feature, seed: out.seed, hashes: out.hashes, trace: out.trace, seen: out.seen, captured: out.frames.length, reason: out.reason, phase: out.phase })
                console.error(`  ${run.id}: ${out.frames.length}/12 marks captured (phase ${out.phase}, seed ${out.seed}, ${out.reason})`)
                lastErr = null
                break
            } catch (e) {
                lastErr = e
                if (attempt === 1) console.error(`  ${run.id}: recording died (${String(e.message).split('\n')[0]}) — one retry with a fresh browser`)
            } finally {
                if (browser) { try { await browser.close() } catch { /* died mid-recording */ } }
            }
        }
        if (lastErr) throw lastErr
    }
} finally {
    if (server) { try { execFileSync('zsh', [join(REPO, 'scripts/devstop.sh'), String(port)], { stdio: 'pipe' }) } catch { try { server.kill() } catch { /* gone */ } } }
    if (tmp && !has('--keep')) { try { execFileSync('git', ['-C', REPO, 'worktree', 'remove', '--force', tmp], { stdio: 'pipe' }) } catch { rmSync(tmp, { recursive: true, force: true }) } }
}

const seconds = Math.round((Date.now() - t0) / 1000)
const bytes = readdirSync(outDir, { recursive: true }).reduce((n, f) => { try { return n + readFileSync(join(outDir, f)).length } catch { return n } }, 0)
writeFileSync(join(outDir, 'baseline.json'), JSON.stringify({ sha, seconds, bytes, port, recorder: 'contrabaseline', runs: record }, null, 1))
console.error(`contrabaseline: ${seconds}s, ${bytes} bytes → ${outDir}/baseline.json`)
// The final stdout line is the machine contract (#13148: squadchampion spawns
// this recorder exactly as it spawns grindbaseline and parses the last line):
// one JSON object with the recording's sha and dir.
console.log(JSON.stringify({ sha, outDir, seconds, bytes, sheets: record.length, runs: record.map((r) => r.id) }))