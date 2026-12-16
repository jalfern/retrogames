// grindbaseline — #7780 (SQUADS 2/5): the GRIND CITY baseline recorder.
// One command re-records the critic's inputs on any commit:
//   npm run grindbaseline -- <commit-or-worktree> <outdir> [--runs a,b] [--port P] [--keep] [--flags A B]
// Five fixed runs (same seed, same pad stream every time — the pad stream is a
// per-tick char string, bit 1=left 2=right 4=a 8=b, so a run is reproducible on
// any commit), TWO recordings per run (the ?judgecam=1 side-on lens for
// animation/board/tricks/effects, the game camera for camera/park/look/
// momentum), 12 frames per run at 0.5 s spacing with the time burned per tile
// and one 4x3 contact sheet per run per camera. Recordings live OUTSIDE the
// repo (default ~/Dev/forge-squads/grind-city/baseline/<sha>/), never committed.
// --flags A B compares two recorded dirs and writes per-run same-route /
// route-changed flags from the position trace + per-mark sim hash (#7780's
// hard part: a physics merge changes the route under the same pads).
import { writeFileSync, mkdirSync, rmSync, readFileSync, existsSync, readdirSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { resolve, join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { createHash } from 'node:crypto'
import { launch, openGame } from './lib/harness.mjs'

const REPO = resolve(dirname(new URL(import.meta.url).pathname), '..')
const MARKS = []                       // 12 frames at 0.5 s (30 ticks) spacing
for (let t = 30; t <= 360; t += 30) MARKS.push(t)

// The five runs the rubric's breadth asks for. Run 1 rides the #7511 pattern
// that proved byte-identical routes in #7554; the rest are candidate pad
// streams — the in-page feature counters (grind/flip/air/speed) report what
// each run actually showed, so coverage is measured, not claimed.
const RUNS = [
    { id: 'flat', feature: 'flat-ground riding', seed: 7, ticks: 360, mask: (i) => (i % 150 < 4 ? 4 : 0) | (i % 90 < 40 ? 8 : 0) },
    { id: 'rail', feature: 'rail grind', seed: 7, ticks: 480, mask: (i) => (i % 240 < 50 ? 1 : 0) | (i % 240 >= 120 && i % 240 < 170 ? 2 : 0) | (i % 150 < 4 ? 4 : 0) },
    { id: 'flip', feature: 'flip trick with its landing', seed: 7, ticks: 360, mask: (i) => (i % 120 < 4 ? 4 : 0) | (i % 120 >= 8 && i % 120 < 12 ? 8 : 0) | (i % 90 < 40 ? 8 : 0) },
    { id: 'ramp', feature: 'ramp or transition', seed: 7, ticks: 480, mask: (i) => (i % 200 < 60 ? 2 : 0) | (i % 150 < 4 ? 4 : 0) | (i % 90 < 40 ? 8 : 0) },
    { id: 'line', feature: 'full line at speed', seed: 7, ticks: 600, mask: (i) => (i % 240 < 50 ? 1 : 0) | (i % 240 >= 120 && i % 240 < 170 ? 2 : 0) | (i % 150 < 4 ? 4 : 0) | (i % 90 < 40 ? 8 : 0) },
]

const patStr = (run) => { let s = ''; for (let i = 0; i < run.ticks; i++) s += run.mask(i).toString(36); return s }

// In-page: drive the fixed pad stream, burn nothing, sample 12 frames + the
// route trace + the feature counters. Pure function of (seed, pads, commit).
const DRIVE = ({ seed, ticks, marks, pat }) => {
    const g = window.__game
    g.reset(seed)
    const bit = (c) => '0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(c)
    const padAt = (i) => {
        const m = bit(pat[i]) || 0
        return { left: !!(m & 1), right: !!(m & 2), a: !!(m & 4), b: !!(m & 8) }
    }
    const frames = [], ticksAt = [], hashes = [], trace = [], heldStable = []
    const seen = { grind: 0, air: 0, flip: 0, airTicks: 0, maxSpeed: 0, dist: 0, slope: 0 }
    let px = null, pz = null, t = 0
    const sample = () => {
        const s = g.state()
        if (s.grinding) seen.grind++
        if (s.air) seen.airTicks++
        if (s.airFlip) seen.flip++
        if (Math.abs(s.slope) > 0.05) seen.slope++
        if (s.speed > seen.maxSpeed) seen.maxSpeed = s.speed
        if (px !== null) seen.dist += Math.hypot(s.x - px, s.z - pz)
        px = s.x; pz = s.z
        return s
    }
    return (async () => {
        for (const m of marks) {
            while (t < m) { g.step(padAt(t), 1); t++; if (t % 10 === 0) { const s = sample(); trace.push([t, s.x, s.z, s.speed]) } }
            sample()
            await new Promise((r) => setTimeout(r, 50))
            await new Promise((r) => requestAnimationFrame(r))
            const s = g.state()
            const f1 = g.frame()
            frames.push(f1)
            ticksAt.push(t)
            hashes.push(s.hash)
            // criterion B (#7780, Jon via #7853): in-session frame
            // determinism — over a real-time hold with no sim step the
            // frozen-frame door must repaint nothing, so the regrab is
            // byte-identical. Recorded per mark for the check to assert.
            await new Promise((r) => setTimeout(r, 120))
            await new Promise((r) => requestAnimationFrame(r))
            heldStable.push(g.frame() === f1)
        }
        while (t < ticks) { g.step(padAt(t), 1); t++; if (t % 10 === 0) { const s = sample(); trace.push([t, s.x, s.z, s.speed]) } }
        g.release()
        return { metaId: g.meta && g.meta.id, frames, ticksAt, hashes, heldStable, trace, seen, pads: pat }
    })()
}

// In-page: burn m:ss.cc into each frame, tile 12 frames into one 4x3 sheet.
const SHEET = ({ frames, ticksAt }) => {
    const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
    return (async () => {
        const imgs = await Promise.all(frames.map(load))
        const fw = imgs[0].naturalWidth, fh = imgs[0].naturalHeight
        const tileW = 480, tileH = Math.round(fh * (tileW / fw)), labelH = 26, gap = 4, cols = 4, rows = 3
        const W = cols * (tileW + gap) + gap, H = rows * (tileH + labelH + gap) + gap
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const ctx = cv.getContext('2d')
        ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, W, H)
        ctx.textBaseline = 'middle'
        const fmt = (tick) => {
            const cs = Math.round((tick / 60) * 100)
            const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), cc = cs % 100
            return `${m}:${String(s).padStart(2, '0')}.${String(cc).padStart(2, '0')}`
        }
        for (let i = 0; i < imgs.length; i++) {
            const x = gap + (i % cols) * (tileW + gap), y = gap + Math.floor(i / cols) * (tileH + labelH + gap)
            ctx.drawImage(imgs[i], x, y, tileW, tileH)
            ctx.fillStyle = '#9aa4b2'; ctx.font = '600 16px monospace'
            ctx.fillText(fmt(ticksAt[i]), x + 4, y + tileH + labelH / 2)
        }
        return cv.toDataURL('image/png')
    })()
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d }
const has = (n) => process.argv.includes(n)

// --flags A B: compare two recorded dirs, per run: same-route iff every mark's
// sim hash matches AND the position trace stays within tolerance.
if (has('--flags')) {
    const [a, b] = process.argv.slice(-2)
    const readDir = (d) => JSON.parse(readFileSync(join(d, 'baseline.json'), 'utf8'))
    const A = readDir(resolve(a)), B = readDir(resolve(b))
    const flags = {}
    for (const rb of B.runs) {
        const ra = A.runs.find((r) => r.id === rb.id && r.cam === rb.cam)
        if (!ra) { flags[`${rb.id}-${rb.cam}`] = 'missing-before'; continue }
        const sameHash = ra.hashes.every((h, i) => h === rb.hashes[i])
        let maxD = 0
        for (let i = 0; i < Math.min(ra.trace.length, rb.trace.length); i++) {
            maxD = Math.max(maxD, Math.hypot(ra.trace[i][1] - rb.trace[i][1], ra.trace[i][2] - rb.trace[i][2]))
        }
        flags[`${rb.id}-${rb.cam}`] = sameHash && maxD <= 0.5 ? 'same-route' : 'route-changed'
    }
    const out = join(resolve(b), 'flags.json')
    writeFileSync(out, JSON.stringify({ before: A.sha, after: B.sha, flags }, null, 1))
    console.log(JSON.stringify({ flags, wrote: out }))
    process.exit(0)
}

const [target, outRootArg] = process.argv.slice(2).filter((a, i) => !a.startsWith('--') && !(process.argv[i - 1] === '--runs' || process.argv[i - 1] === '--port'))
const outRoot = resolve(outRootArg || join(homedir(), 'Dev/forge-squads/grind-city/baseline'))
const only = (arg('--runs', '') || '').split(',').filter(Boolean)
const runs = RUNS.filter((r) => !only.length || only.includes(r.id))
if (!target) { console.error('usage: node scripts/grindbaseline.mjs <commit-or-worktree> [outdir] [--runs flat,rail] [--port P] [--keep]'); process.exit(2) }

// Resolve the target: a worktree path as-is, a commit ref into a temp worktree.
let dir = resolve(target), tmp = null
if (!existsSync(join(dir, 'package.json'))) {
    tmp = join('/tmp/forge', `grindbaseline-${Date.now()}`)
    execFileSync('git', ['-C', REPO, 'worktree', 'add', '--detach', tmp, target], { stdio: 'pipe' })
    dir = tmp
    try { execFileSync('ln', ['-s', join(REPO, 'node_modules'), join(tmp, 'node_modules')], { stdio: 'pipe' }) } catch { /* node install instead */ }
}
const sha = execFileSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const outDir = join(outRoot, sha)
mkdirSync(outDir, { recursive: true })

// A dev server for the target: reuse --port when it answers, else spawn one on
// a free port in 5190..5199 and kill ONLY that pid at the end.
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
console.error(`grindbaseline: ${sha} → ${outDir} (${runs.length} runs x 2 cameras, port ${port})`)

const t0 = Date.now()
const record = []
try {
    for (const run of runs) {
        for (const cam of ['judge', 'game']) {
            // A fresh browser per recording: the single-process headless shell
            // on these nodes dies between page loads in one browser (#7780),
            // and can die MID-recording too (observed 2026-12-15: rail/game,
            // "Target page... closed" inside DRIVE, after three clean
            // recordings). A recording is a pure function of (seed, pads,
            // commit), so ONE retry with a fresh browser cannot corrupt it —
            // only a second death fails the run.
            let lastErr = null
            for (let attempt = 1; attempt <= 2; attempt++) {
                let browser = null
                try {
                    browser = await launch()
                    const url = `${base}/retrogames/grind-city?seed=${run.seed}${cam === 'judge' ? '&judgecam=1' : ''}`
                    const page = await openGame(browser, { url, viewport: { width: 900, height: 620 }, hook: '__game' })
                    await page.waitForFunction(() => !!window.__game, { timeout: 45000 })
                    const out = await page.evaluate(DRIVE, { seed: run.seed, ticks: run.ticks, marks: MARKS, pat: patStr(run) })
                    if (!out.metaId || out.metaId !== 'grind-city') throw new Error(`page did not mount grind-city (got ${out.metaId})`)
                    const d = join(outDir, `run-${run.id}-${cam}`)
                    mkdirSync(d, { recursive: true })
                    const sheet = await page.evaluate(SHEET, { frames: out.frames, ticksAt: out.ticksAt })
                    writeFileSync(join(d, 'sheet.png'), Buffer.from(sheet.split(',')[1], 'base64'))
                    out.frames.forEach((f, i) => writeFileSync(join(d, `frame-${String(i).padStart(2, '0')}.png`), Buffer.from(f.split(',')[1], 'base64')))
                    writeFileSync(join(d, 'pads.txt'), out.pads)
                    writeFileSync(join(d, 'trace.json'), JSON.stringify({ run: run.id, cam, seed: run.seed, ticks: out.ticksAt, hashes: out.hashes, heldStable: out.heldStable, trace: out.trace, seen: out.seen }, null, 1))
                    try { await page.close() } catch { /* page died with the browser — the recording is already on disk */ }
                    try { await browser.close() } catch { /* single-process shell already gone */ }
                    browser = null
                    record.push({ id: run.id, cam, feature: run.feature, seed: run.seed, hashes: out.hashes, trace: out.trace, seen: out.seen })
                    console.error(`  ${run.id}/${cam}: ${out.seen.grind} grind ticks, ${out.seen.flip} flip ticks, ${out.seen.airTicks} air ticks, max speed ${out.seen.maxSpeed}`)
                    lastErr = null
                    break
                } catch (e) {
                    lastErr = e
                    if (attempt === 1) console.error(`  ${run.id}/${cam}: recording died (${String(e.message).split('\n')[0]}) — one retry with a fresh browser`)
                } finally {
                    if (browser) { try { await browser.close() } catch { /* died mid-recording */ } }
                }
            }
            if (lastErr) throw lastErr
        }
    }
} finally {
    if (server) { try { execFileSync('zsh', [join(REPO, 'scripts/devstop.sh'), String(port)], { stdio: 'pipe' }) } catch { try { server.kill() } catch { /* gone */ } } }
    if (tmp && !has('--keep')) { try { execFileSync('git', ['-C', REPO, 'worktree', 'remove', '--force', tmp], { stdio: 'pipe' }) } catch { rmSync(tmp, { recursive: true, force: true }) } }
}

const seconds = Math.round((Date.now() - t0) / 1000)
const bytes = readdirSync(outDir, { recursive: true }).reduce((n, f) => { try { return n + readFileSync(join(outDir, f)).length } catch { return n } }, 0)
writeFileSync(join(outDir, 'baseline.json'), JSON.stringify({ sha, seconds, bytes, port, runs: record }, null, 1))
console.log(JSON.stringify({ sha, outDir, seconds, bytes, sheets: record.length, runs: runs.map((r) => r.id) }))