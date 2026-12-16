// squads1b capture — #7554 SQUADS 1b: judging-camera clips for the motion test.
// Same contract as #7511 (reset(seed) + the fixed grind-city drive pattern =
// byte-identical route across clips), but through the ?judgecam=1 side-on
// camera, 12 frames per clip at 0.5 s spacing (the issue's 8–12 band), time
// burned per tile, and the numbers-leg probe collected per sampled frame.
// Usage: node scripts/squads1bcapture.mjs <variant:shipped|frozen|half|feet> <outdir> [seed]
import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { launch, openGame } from './lib/harness.mjs'

const [,, variant, outDir, seedArg] = process.argv
const seed = Number(seedArg || 7)
const TICKS = 360, STEP_S = 30            // 12 frames: t = 30..360 every 30 ticks (0.5 s)
mkdirSync(outDir, { recursive: true })

const marks = []
for (let t = STEP_S; t <= TICKS; t += STEP_S) marks.push(t)

// In-page: drive + capture + probe (pattern inlined from #7511 so every clip
// rides the identical route).
const DRIVE = ({ seed, marks }) => {
    const g = window.__game
    g.reset(seed)
    const pat = (i) => ({ left: i % 240 < 50, right: i % 240 >= 120 && i % 240 < 170, a: i % 150 < 4, b: i % 90 < 40 })
    const frames = [], ticksAt = [], probes = []
    let t = 0
    return (async () => {
        for (const m of marks) {
            while (t < m) { g.step(pat(t), 1); t++ }
            await new Promise((r) => setTimeout(r, 50))
            await new Promise((r) => requestAnimationFrame(r))
            frames.push(g.frame())
            ticksAt.push(t)
            probes.push(window.__judgeProbe ? window.__judgeProbe() : null)
        }
        g.release()
        return { metaId: g.meta && g.meta.id, frames, ticksAt, probes }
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

const browser = await launch()
try {
    const url = `http://localhost:5174/retrogames/grind-city?judgecam=1${variant === 'shipped' ? '' : '&dmg=' + variant}`
    const page = await openGame(browser, { url, viewport: { width: 900, height: 620 }, hook: '__game' })
    await page.waitForFunction(() => !!window.__game, { timeout: 45000 })
    const t0 = Date.now()
    const out = await page.evaluate(DRIVE, { seed, marks })
    const driveMs = Date.now() - t0
    if (!out.metaId || out.metaId !== 'grind-city') throw new Error(`page did not mount grind-city (got ${out.metaId})`)
    const sheet = await page.evaluate(SHEET, { frames: out.frames, ticksAt: out.ticksAt })
    writeFileSync(`${outDir}/sheet-${variant}.png`, Buffer.from(sheet.split(',')[1], 'base64'))
    for (let i = 0; i < out.frames.length; i++) {
        writeFileSync(`${outDir}/frame-${variant}-${String(i).padStart(2, '0')}.png`, Buffer.from(out.frames[i].split(',')[1], 'base64'))
    }
    writeFileSync(`${outDir}/probe-${variant}.json`, JSON.stringify({ variant, seed, ticksAt: out.ticksAt, probes: out.probes }, null, 1))
    // Jon's #7836 answer, item 1: record the game sha this capture was made
    // against — criticcheck (pin: scripts/squads/1b-pin.json on main) refuses
    // a re-capture whose sha differs from the pin, so the bar keeps riding the
    // frames that produced 10/12. Run from the worktree whose dev server
    // serves the capture port, so the recorded sha is the served game.
    const gameSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    const gameBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim()
    writeFileSync(`${outDir}/capture.json`, JSON.stringify({ gameSha, gameBranch, capturedAt: new Date().toISOString(), variant, seed }, null, 1))
    console.log(JSON.stringify({ variant, seed, frames: out.frames.length, ticks: out.ticksAt.at(-1), driveMs, probes: out.probes.filter(Boolean).length }))
    await page.close()
} finally {
    await browser.close()
}