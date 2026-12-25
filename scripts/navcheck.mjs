// NAVCHECK — the phone escape hatch (#437), proven in three browser-free layers
// plus an opt-in real-Chrome drive.
//
//   npm run navcheck              # static layers, runs in seconds
//   npm run navcheck -- --browser # + real Chrome against `npm run dev`
//
// The bug: installed fullscreen (no address bar), a phone player landed on a
// random game with no '?' key — no pause, no way back. The fix is three files:
// manifest start_url -> /retrogames/games, the GameChrome ARCADE/PAUSE corner
// buttons on every game route, and a service-worker version bump so no installed
// app reboots into a stale manifest or start page. This check fails if any of
// the three rot, or if the synthetic '?' stops satisfying either pause dialect.

import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { launch, opt } from './lib/harness.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

// --- layer A: the PWA files on disk ------------------------------------
const manifest = JSON.parse(readFileSync(join(root, 'public', 'manifest.webmanifest'), 'utf8'))
ok(manifest.start_url === '/retrogames/games', `manifest start_url is the showcase (${manifest.start_url})`)
ok(manifest.scope === '/retrogames/', `manifest scope still covers the arcade (${manifest.scope})`)
ok(manifest.start_url.startsWith(manifest.scope), 'start_url is inside scope (or iOS will not launch in-app)')
const sw = readFileSync(join(root, 'public', 'sw.js'), 'utf8')
ok(/VERSION = 'retrogames-v[2-9]'/.test(sw), 'sw.js VERSION bumped past v1 (old manifest/start caches die on activate)')

// --- layer B: the shared chrome renders on games and nowhere else -----
// Stub every game component (same trick as builtbycheck): the registry imports
// 44 browsers' worth of engines this check has no business loading.
const STUB = join(root, 'node_modules', '.navcheck-stub.cjs')
writeFileSync(STUB, `module.exports = new Proxy({}, { get: () => () => null })\n`)

async function bundle(entrySrc, outfile) {
    const src = join(root, 'node_modules', outfile + '.src.jsx')
    writeFileSync(src, entrySrc)
    const out = join(root, 'node_modules', outfile)
    await build({
        entryPoints: [src],
        absWorkingDir: root,
        outfile: out,
        bundle: true,
        format: 'esm',
        platform: 'node',
        jsx: 'automatic',
        banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
        logLevel: 'silent',
        plugins: [{
            name: 'stub-games',
            setup(b) {
                b.onResolve({ filter: /(^|\.\.\/)games\// }, () => ({ path: STUB, external: false }))
                b.onResolve({ filter: /^\.\/games\// }, () => ({ path: STUB, external: false }))
            },
        }],
    })
    return pathToFileURL(out).href
}

const B = await bundle(`
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import GameChrome from ${JSON.stringify(join(root, 'src', 'components', 'GameChrome.jsx'))}
import { GAMES } from ${JSON.stringify(join(root, 'src', 'config', 'games.js'))}
export const registry = GAMES
export const render = (path) => renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><GameChrome /></MemoryRouter>)
export const renderTheme = (path, theme) => renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><GameChrome theme={theme} /></MemoryRouter>)
export const renderTop = (path, theme, topHud) => renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><GameChrome theme={theme} topHud={topHud} /></MemoryRouter>)
`, '.navcheck-B.mjs')
const { render, renderTheme } = await import(B)

const GAME_ROUTES = ['/', '/mario', '/mario-classic', '/pong', '/tetris', '/raccoon-heist']
for (const path of GAME_ROUTES) {
    const html = render(path)
    ok((html.match(/data-nav="arcade"/g) || []).length === 1, `${path}: exactly one ARCADE button`)
    ok((html.match(/data-nav="pause"/g) || []).length === 1, `${path}: exactly one PAUSE button`)
}
for (const path of ['/games', '/games-classic', '/games-v2', '/forge']) {
    const html = render(path)
    ok(!html.includes('data-nav='), `${path}: no chrome buttons (not a game)`)
}

// --- layer B2: desktop side chevrons (#4688) ---------------------------
// At cabinet-scale widths the centred machine used to leave flat black bands
// and the fixed pills floated on void. The rails must exist ONLY at desktop
// width, must carry texture + screws (ART.md §3, no flat fills), must never
// eat input, and the dark pills must speak the cabinet language (copper
// keyline + ivory ink) instead of generic white-on-black glass.
// renderToStaticMarkup runs useState initializers, so a window stub with
// matchMedia is enough to render at a chosen width; effects never run.
const renderWide = (width, path = '/mario', theme = 'dark') => {
    globalThis.window = {
        innerWidth: width,
        matchMedia: (q) => ({
            matches: Number(q.match(/min-width:\s*(\d+)px/)?.[1] || 0) <= width,
            addEventListener: () => {},
            removeEventListener: () => {},
        }),
    }
    const html = renderTheme(path, theme)
    delete globalThis.window
    return html
}
{
    const html = renderWide(1440)
    ok((html.match(/data-chrome="side-rail"/g) || []).length === 2, 'desktop (1440): two side rails (left + right)')
    ok(html.includes('z-[45]') && html.includes('pointer-events-none'), 'rails sit below the pills and never eat input')
    ok((html.match(/repeating-linear-gradient/g) || []).length >= 4, 'rail woodgrain: two angled grain layers per rail (texture, not flat fill)')
    ok((html.match(/data-chrome="rail-screw"/g) || []).length === 4, 'two machined screws per rail')
    ok(html.includes('border-[#4c3a22]') && html.includes('text-[#e8d5ae]'), 'dark pills wear the cabinet copper keyline + ivory ink')
    const light = renderWide(1440, '/mario', 'light')
    ok((light.match(/data-chrome="side-rail"/g) || []).length === 2 && light.includes('#c9b48d'), 'light theme gets the blond-wood chevron with a warm keyline')
    ok(light.includes('text-black border-black/25'), 'light pills keep their ink (nothing to brighten)')
    for (const w of [420, 760, 1100]) {
        ok(!renderWide(w).includes('data-chrome="side-rail"'), `${w}px: no rails (phone/tablet frame stays edge-free)`)
    }
    ok(!renderWide(1440, '/games').includes('data-chrome="side-rail"'), 'showcase keeps the full-bleed grid (rails are game-route only)')
}

// --- layer B3: receded pills on canvas-HUD routes (#4715) --------------
// Canvas-HUD titles paint their own top strip (score left, meter right, at
// canvas y<24). At ~760px the fixed pills landed ON that strip: ARCADE over
// Smash TV's HI score, the mute icon on the POWER meter's end cap. The fix
// is a registry contract — a game that owns its canvas top band declares
// `topHud: true`, and the whole pill stack (ARCADE, PAUSE, FEEDBACK, mute)
// ghosts to 12%/8% idle on that route, still full on hover/focus/press.
// These laws fail if the flag rots, if the ghost never applies, or if a
// title that declares nothing ever loses its pills.
{
    const { registry, renderTop } = await import(B)
    const smash = registry.find((g) => g.label === 'SMASH TV')
    ok(!!smash && smash.topHud === true, 'registry: SMASH TV declares topHud (it owns its canvas top strip)')
    ok(registry.filter((g) => g.topHud === true).length >= 1, 'topHud is a live registry flag (at least one title declares it)')
    // The Zork sequels' status band (room / Score / Turns) owns the top strip
    // too; both share the ZorkGame component with ZORK I but inherited neither
    // the band flag nor the pills' escape — the pills rode the band until the
    // art passes (#5822, #5824) declared it. Fails if a flag rots.
    for (const [p, name, issue] of [['/zork2', 'ZORK II', '#5822'], ['/zork3', 'ZORK III', '#5824']]) {
        const g = registry.find((x) => x.path === p)
        ok(!!g && g.topHud === true, `registry: ${name} declares topHud (its status band owns the top strip, ${issue})`)
        const top = renderTop(p, 'dark', true)
        ok((top.match(/data-nav="(arcade|pause)"/g) || []).length === 2, `${name}: ARCADE + PAUSE render on the declared route`)
        ok((top.match(/data-recede="1"/g) || []).length === 2, `${name}: both pills carry the recede marker`)
    }
    const receded = renderTop('/smash-tv', 'dark', true)
    ok((receded.match(/data-nav="(arcade|pause)"/g) || []).length === 2, 'declared route: ARCADE + PAUSE render')
    ok((receded.match(/data-recede="1"/g) || []).length === 2, 'declared route: both pills carry the recede marker')
    ok(receded.includes('opacity-[0.12]') && !receded.includes('opacity-50'), 'declared route: pills ghost to 12% idle (the HUD strip reads clean)')
    ok(receded.includes('hover:opacity-100') && receded.includes('active:opacity-100'), 'receded pills still answer hover and press (the escape hatch stays)')
    const plain = renderTop('/pong', 'dark', false)
    ok(!plain.includes('data-recede'), 'undeclared route: no recede marker anywhere')
    ok(plain.includes('opacity-50'), 'undeclared route: pills keep their 50% idle presence')
    // Wiring: every pill call site passes the flag — App threads registry →
    // chrome, and no GameChrome pill renders with the old bare btn(theme).
    const appSrc = readFileSync(join(root, 'src', 'App.jsx'), 'utf8')
    ok(/setGameInfo\(game\.label, game\.theme, game\.footer, game\.topHud, game\.railPalette\)/.test(appSrc), 'App threads game.topHud + railPalette through setGameInfo (direct routes)')
    ok(/<GameChrome theme=\{info\.theme\} railPalette=\{info\.railPalette\} topHud=\{info\.topHud\}/.test(appSrc), 'Layout hands topHud + railPalette to GameChrome')
    ok(/<MuteToggle theme=\{info\.theme\} recede=\{info\.topHud\}/.test(appSrc), 'Layout hands it to MuteToggle too (mute sat on the POWER meter)')
    ok(/<LinkPads[^>]*recede=\{game\.topHud\}/.test(appSrc), 'GameRoute hands recede to LinkPads too (PADS is part of the right stack)')
    const padsSrc = readFileSync(join(root, 'src', 'components', 'LinkPads.jsx'), 'utf8')
    ok(/recede = false/.test(padsSrc) && /data-recede=\{recede \? '1' : undefined\}/.test(padsSrc), 'the idle PADS pill reads the flag and stamps the marker')
    const siCalls = appSrc.match(/setGameInfo\([^)]*\)/g) || []
    ok(siCalls.length === 2 && siCalls.every((c) => c.includes('topHud')), `every setGameInfo call site passes topHud (${siCalls.length} sites)`)
    const chromeSrc = readFileSync(join(root, 'src', 'components', 'GameChrome.jsx'), 'utf8')
    ok(!/btn\(theme\)/.test(chromeSrc), 'no GameChrome pill renders with the bare btn(theme) — recede reaches every pill')
}

// --- layer C: the synthetic '?' speaks both pause dialects -------------
globalThis.window = new EventTarget()
globalThis.KeyboardEvent = class KeyboardEvent extends Event {
    constructor(type, init = {}) {
        super(type, init)
        this.key = init.key
        this.code = init.code
        this.shiftKey = !!init.shiftKey
    }
}
const C = await bundle(`
import { dispatchPause, PAUSE_EVENT_PROPS } from ${JSON.stringify(join(root, 'src', 'utils', 'pauseEvent.js'))}
export { dispatchPause, PAUSE_EVENT_PROPS }
`, '.navcheck-C.mjs')
const { dispatchPause, PAUSE_EVENT_PROPS } = await import(C)
ok(PAUSE_EVENT_PROPS.key === '?', 'PAUSE_EVENT_PROPS carries key "?"')
const seen = []
window.addEventListener('keydown', (e) => seen.push(e))
dispatchPause()
ok(seen.length === 1, `one keydown on window (${seen.length})`)
const e = seen[0] || {}
ok((e.key === '?') || (e.shiftKey && e.key === '/'), 'dialect A (24 games: e.key === "?")')
const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
ok(code === 'Question', 'dialect B (QBert/Zelda/Joust…: shifted Slash → "Question")')

console.log(`navcheck: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log(`  FAIL  ${f}`)

// --- layer D (opt-in): real Chrome, real taps, zero page errors --------
if (process.argv.includes('--browser')) {
    const base = String(opt(process.argv, '--url', `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`))
    try {
        const res = await fetch(`${base}/pong`, { signal: AbortSignal.timeout(2000) })
        if (!res.ok) throw new Error(String(res.status))
    } catch {
        console.error(`FAIL  no dev server at ${base} — run \`npm run dev\` (--browser layer needs it)`)
        process.exit(1)
    }
    const browser = await launch()
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    const txt = () => page.evaluate(() => document.body.innerText)

    await page.goto(`${base}/pong`, { waitUntil: 'load' })
    await page.waitForSelector('[data-nav="pause"]')
    ok((await page.$$('[data-nav="pause"]')).length === 1, 'chrome: one PAUSE on the live page')
    ok((await page.$$('[data-nav="arcade"]')).length === 1, 'chrome: one ARCADE on the live page')
    const box = await (await page.$('[data-nav="pause"]')).boundingBox()
    ok(box.y < 100, `PAUSE sits in the top corner (y=${Math.round(box.y)})`)

    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForFunction(() => document.body.innerText.includes('RESUME GAME'))
    ok((await txt()).includes('RESUME GAME'), 'tap PAUSE opens the game pause overlay')
    const box2 = await (await page.$('[data-nav="pause"]')).boundingBox()
    await page.touchscreen.tap(box2.x + box2.width / 2, box2.y + box2.height / 2)
    await page.waitForFunction(() => !document.body.innerText.includes('RESUME GAME'))
    ok(!(await txt()).includes('RESUME GAME'), 'tap PAUSE again resumes')

    // Mario Original: no '?' on a phone used to be a one-way door; PAUSE returns.
    await page.goto(`${base}/mario-classic`, { waitUntil: 'load' })
    await page.waitForSelector('[data-nav="pause"]')
    await page.tap('[data-nav="pause"]')
    await page.waitForURL((u) => u.pathname === '/retrogames/mario')
    ok(page.url().includes('menu=1'), `PAUSE escapes Mario Original to the Mario menu (${page.url()})`)

    // ARCADE: the way back from anywhere.
    await page.tap('[data-nav="arcade"]')
    await page.waitForURL((u) => u.pathname === '/retrogames/games')
    ok((await txt()).includes('JALFERN'), 'ARCADE lands on the showcase')

    // #4715 live: at the width where the pills collided with Smash TV's canvas
    // HUD (ARCADE sat on the HI score, mute on the POWER meter's end cap),
    // the declared route must render them ghosts — and an undeclared route at
    // the same width must not lose its pills.
    await page.setViewportSize({ width: 760, height: 660 })
    await page.goto(`${base}/smash-tv`, { waitUntil: 'load' })
    await page.waitForSelector('[data-nav="arcade"]')
    const ghost = parseFloat(await page.$eval('[data-nav="arcade"]', (el) => getComputedStyle(el).opacity))
    ok(ghost <= 0.2, `#4715 smash-tv @760: ARCADE ghosts over the HUD strip (opacity ${ghost})`)
    const muteGhost = parseFloat(await page.$eval('[data-nav="mute"]', (el) => getComputedStyle(el).opacity))
    ok(muteGhost <= 0.1, `#4715 smash-tv @760: mute ghosts off the POWER meter (opacity ${muteGhost})`)
    const padsGhost = parseFloat(await page.$eval('[data-nav="linkpads"]', (el) => getComputedStyle(el).opacity))
    ok(padsGhost <= 0.2, `#4715 smash-tv @760: the PADS pill ghosts with the stack (opacity ${padsGhost})`)
    await page.goto(`${base}/pong`, { waitUntil: 'load' })
    await page.waitForSelector('[data-nav="arcade"]')
    const solid = parseFloat(await page.$eval('[data-nav="arcade"]', (el) => getComputedStyle(el).opacity))
    ok(solid >= 0.4, `#4715 pong @760: undeclared route keeps its pills (opacity ${solid})`)
    const padsSolid = parseFloat(await page.$eval('[data-nav="linkpads"]', (el) => getComputedStyle(el).opacity))
    ok(padsSolid >= 0.9, `#4715 pong @760: PADS stays present where nothing is declared (opacity ${padsSolid})`)

    ok(errors.length === 0, `zero page errors (${errors.join(' | ') || 'clean'})`)
    await browser.close()
    console.log(`navcheck (browser layer): ${pass} passed, ${fails.length} failed`)
    for (const f of fails) console.log(`  FAIL  ${f}`)
}

process.exit(fails.length ? 1 : 0)
