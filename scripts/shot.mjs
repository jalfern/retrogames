// Self-verifying visual harness (vendored).
//
// Drives the system Chrome via playwright-core to screenshot the dev server and
// drive the game through its DEV hook (window.__marioTest). No browser download:
// it uses the Chrome you already have installed.
//
// Usage:
//   npm run shot -- --out shots/foo.png --eval "window.__marioTest.setPower('fire')"
//   node scripts/shot.mjs [--url <url>] [--out <png>] [--eval "<js>"]
//                         [--steps '<json>'] [--w 440] [--h 420] [--touch]
//                         [--settle 300] [--prewait <ms>] [--channel chrome]
//                         [--no-start]
//
//   --eval   : JS run ONCE after load, BEFORE --prewait/--settle. (See AGENTS.md:
//              a transient effect must be fired with a setTimeout, not run inline.)
//   --steps  : JSON array of {down|up, wait} applied in order (keyboard + wait ms).
//   --scale : deviceScaleFactor (default 2) — pass 3 for the issue-3678
//             @3 phone-viewport legibility shot
//   --no-start : do NOT press a key first. Needed to photograph the attract
//              screen / OPTIONS menu (the default key press dismisses them).
//
// #9716: the run ends by NAMING the world clock at capture — a tick pair across
// 400 ms plus the boot mode. A held loop (the contract's #7780 lock: an --eval
// that called __game.reset()/step() without __game.release() freezes the world
// by design) and starved rAF both used to read as a perfectly ordinary PNG;
// they now print SHOT-WARN instead of poisoning a motion audit silently.
//
// Prereqs: `npm install` (installs playwright-core), a running `npm run dev`,
// and Google Chrome. Override the browser with --channel / SHOT_CHANNEL.

import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d }

const url = opt('--url', `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/mario`)
let out = opt('--out', 'scripts/.shots/shot.png')
if (!/\.(png|jpe?g)$/i.test(out)) out += '.png'
out = resolve(process.cwd(), out)
mkdirSync(dirname(out), { recursive: true })

const width = +opt('--w', 440)
const height = +opt('--h', 420)
const scale = +opt('--scale', 2)
const settle = +opt('--settle', 300)
const prewait = +opt('--prewait', settle)
const evalJs = opt('--eval')
const steps = opt('--steps')
const stepsArr = steps ? JSON.parse(steps) : null
const channel = opt('--channel', process.env.SHOT_CHANNEL || 'chrome')
const start = !args.includes('--no-start')
const touch = args.includes('--touch')

// #1622: chromeboot's ladder — full Chrome, then single-process, then the
// bundled headless shell (+ single-process) — so lanes get shots on nodes
// where full Chrome cannot boot. --channel "" still forces the headless shell.
import { launchChrome } from './lib/chromeboot.mjs'

let browser
try {
    browser = await launchChrome({ channel })
} catch (e) {
    console.error(`Could not launch browser (channel="${channel}", and every fallback).`)
    console.error('Install Google Chrome, or run `npx playwright install chromium` and pass --channel chromium.')
    console.error(e.message)
    process.exit(1)
}

const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch })
page.on('console', m => { if (m.type() === 'error') console.log('[console.error]', m.text()) })
page.on('pageerror', e => console.log('[pageerror]', e.message))

await page.goto(url, { waitUntil: 'load' })
await page.waitForTimeout(500)

// #9716: ready discipline, the same one lemplay runs — the hook exists once the
// game has mounted, so a flat 500 ms wait can no longer press start into a page
// whose loop is not live yet (cold-server first loads are the slow case).
// Fail-open: a non-game page simply never shows the hook; say so and carry on.
try {
    await page.waitForFunction(() => !!window.__game, null, { timeout: 15000 })
} catch {
    console.log('[shot] window.__game never appeared — ready-wait skipped (non-game page?)')
}

// Start the game out of attract mode (press a harmless key). --no-start skips
// this so attract/menu screenshots are possible.
if (start) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(120)
    await page.keyboard.up('ArrowRight')
}

if (evalJs) { await page.evaluate(evalJs); await page.waitForTimeout(prewait) }

if (stepsArr) {
    for (const s of stepsArr) {
        if (s.down) await page.keyboard.down(s.down)
        if (s.up) await page.keyboard.up(s.up)
        await page.waitForTimeout(s.wait ?? 200)
    }
}

await page.waitForTimeout(settle)
// #9716: name the world clock at capture time. The tick pair across 400 ms
// separates a healthy world from a held loop (#7780: reset/step own the clock
// until release()) or starved rAF — both of which used to look identical to a
// live world in the PNG alone, which is how a motion audit stayed blind.
const worldTick = () => page.evaluate(() => {
    try {
        const s = window.__game && typeof window.__game.state === 'function' ? window.__game.state() : null
        return s && typeof s.tick === 'number' ? s.tick : null
    } catch { return null }
})
const stepsMs = stepsArr ? stepsArr.reduce((a, s) => a + (s.wait ?? 200), 0) : 0
const waitedMs = (evalJs ? prewait : 0) + stepsMs + settle
const t0 = await worldTick()
await page.screenshot({ path: out })
await page.waitForTimeout(400)
const t1 = await worldTick()
const d = t0 != null && t1 != null ? t1 - t0 : null
const boot = browser.__bootMode || '?'
if (t0 == null) {
    console.log('wrote', out, `— world tick=n/a (no __game.state().tick) boot=${boot}`)
} else {
    console.log('wrote', out, `— world tick=${t0} (${d != null ? (d >= 0 ? '+' : '') + d : '?'} over 400ms) boot=${boot}`)
    if (d === 0 && waitedMs >= 1500) {
        console.log(`SHOT-WARN: world clock did not advance over ${waitedMs}ms of requested wait (tick=${t0}, +0 in 400ms).`)
        console.log('SHOT-WARN: the loop is held or starved — an --eval that called __game.reset()/step() without __game.release() freezes the world by design (#7780), the game may be paused, or the capture path starved rAF. Frames from this run cannot judge motion.')
    }
}
await browser.close()
