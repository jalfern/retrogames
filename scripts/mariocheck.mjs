// Menu / touch-input regression for Super Mario.
//
// Promoted from scripts/.shots/menu.mjs (gitignored). That driver printed state
// and relied on a human reading it; this one asserts, so it can gate a PR that
// touches the title screen, options menu, or virtual gamepad.
//
// Regression this exists for (PR #22): a lone modifier — Shift on the way to
// '?' — used to start the game, so the desktop menu was unreachable by keyboard.
//
// Usage:
//   npm run mariocheck
//   node scripts/mariocheck.mjs [--url <url>]
//
// Prereqs: `npm install`, a running `npm run dev`.

import { readFileSync } from 'node:fs'
import { opt, requireDevServer, launch, openMario, openGame, Report, URL_DEFAULT } from './lib/harness.mjs'

const args = process.argv.slice(2)
const url = opt(args, '--url', URL_DEFAULT)

await requireDevServer(url)
const browser = await launch()
const r = new Report('mariocheck')

const page = await openMario(browser, { url })
const fresh = async () => {
    await page.goto(url, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__marioTest, null, { timeout: 15000 })
    await page.waitForTimeout(250)
}
const state = () => page.evaluate(() => window.__marioTest.getState())
const is = async (want, label) => {
    const s = await state()
    const ok = Array.isArray(want) ? want.includes(s.state) : s.state === want
    r.check(label, ok, `state=${s.state}`)
    return s
}
// Gamepad presence is checked in step 8, on the side that can show it.

// 1. A lone modifier must NOT start the game (the PR #22 bug).
await fresh()
await is('attract', 'boots into attract mode')
await page.keyboard.press('Shift')
await page.waitForTimeout(150)
await is('attract', 'lone Shift does not start the game')

// 2. '?' then reaches the menu.
await page.keyboard.press('?')
await page.waitForTimeout(200)
await is('menu', "'?' opens the OPTIONS menu")

// 3. A normal key still starts the game.
await fresh()
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(250)
await is(['intro', 'play', 'menu'], 'ArrowRight leaves attract')

// 4. OPTIONS button (the touch path) opens the menu.
await fresh()
await page.getByRole('button', { name: /OPTIONS/ }).click()
await page.waitForTimeout(200)
await is('menu', 'OPTIONS button opens the menu')

// 5. Tapping an option actually starts that mode.
await page.getByText('CPU LEARNS').click()
await page.waitForTimeout(300)
{
    const s = await state()
    r.check('tapping "WATCH · CPU LEARNS" enters evolve mode', s.mode === 'evolve', `mode=${s.mode}`)
}

// 6. Numeric keys select from the menu.
await fresh()
await page.getByRole('button', { name: /OPTIONS/ }).click()
await page.waitForTimeout(200)
await page.keyboard.press('3')
await page.waitForTimeout(300)
{
    const s = await state()
    r.check('key 3 starts autopilot', s.mode === 'autopilot', `mode=${s.mode}`)
}

// 7. BACK returns to attract, and ESC closes the menu.
await fresh()
await page.getByRole('button', { name: /OPTIONS/ }).click()
await page.waitForTimeout(200)
await page.getByText('◂ BACK').click()
await page.waitForTimeout(200)
await is('attract', 'BACK returns to attract')

await page.getByRole('button', { name: /OPTIONS/ }).click()
await page.waitForTimeout(200)
await page.keyboard.press('Escape')
await page.waitForTimeout(200)
await is('attract', 'ESC closes the menu')

// 8. Virtual gamepad: absent on the menus, present while a TOUCH player is in
//    the game. Two stale assumptions retired here (#2062, reproduced red-on-main):
//    (a) the pad is a touch-only contract — #290 withholds it from pages whose
//    primary pointer is not coarse, so a desktop page can never show it;
//    (b) buttons render under the game's own pad labels (Mario: stick + "F"),
//    not a literal "A" span — `data-vc` is the stable selector (#735).
//    The run must also START by tap: #290 hides the pad again on any keyboard key.
const padEl = 'span:text-is("A"), [data-vc]'
const padCount = () => page.locator(padEl).count()
await fresh()
const onAttract = await padCount()
r.check('gamepad hidden on attract', onAttract === 0, `found=${onAttract}`)
{
    const phone = await openGame(browser, { url, viewport: { width: 390, height: 844 }, touch: true })
    const phonePad = () => phone.locator(padEl).count()
    const attract0 = await phonePad()
    r.check('gamepad hidden on attract (touch)', attract0 === 0, `found=${attract0}`)
    const box = await phone.locator('canvas').first().boundingBox()
    await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await phone.waitForTimeout(600)
    const playing = await phonePad()
    r.check('gamepad present while playing (touch)', playing >= 1, `found=${playing}`)
    await phone.screenshot({ path: 'scripts/.shots/mariocheck-pad.png' }).catch(() => {})
    await phone.close()
}

// 9. Chrome-clear law (#4646): the scoreboard's first column must start on
//    canvas past whatever the DOM chrome pills (ARCADE / FEEDBACK column) cover,
//    and the TIME column must end clear of the right pills — projected at the
//    page's own scale, so a viewport/scale change that buries the HUD fails
//    here instead of shipping. Static floor guards the constants themselves.
{
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    const hud = await page.evaluate(() => {
        const g = window.__marioTest.hudGeom()
        const b = document.querySelector('canvas').getBoundingClientRect()
        const s = Math.min(b.width / g.viewW, b.height / g.viewH)
        const ox = (b.width - g.viewW * s) / 2, oy = (b.height - g.viewH * s) / 2
        const names = ['ARCADE', 'FEEDBACK', 'PAUSE', 'PADS', 'WATCH']
        const band = { top: b.top + oy, bottom: b.top + oy + 31 * s }
        const over = [...document.querySelectorAll('a,button')]
            .filter(e => names.includes(e.textContent.trim()) && e.getBoundingClientRect().width > 0)
            .map(e => e.getBoundingClientRect())
            .filter(r => r.bottom > band.top && r.top < band.bottom)
        const mid = b.left + b.width / 2
        const leftR = over.filter(r => r.left < mid).map(r => r.right)
        const rightL = over.filter(r => r.left >= mid).map(r => r.left)
        return {
            hudLeftPx: b.left + ox + g.hudLeft * s,
            chromeRightPx: leftR.length ? Math.max(...leftR) : 0,
            hudRightPx: b.left + ox + g.hudRight * s,
            pillLeftPx: rightL.length ? Math.min(...rightL) : 1e9,
            scale: +s.toFixed(2),
        }
    })
    r.check('scoreboard clears the chrome pill column (#4646)',
        hud.hudLeftPx - hud.chromeRightPx >= 4,
        `hudLeft=${Math.round(hud.hudLeftPx)} chromeRight=${Math.round(hud.chromeRightPx)} scale=${hud.scale}`)
    r.check('TIME column clears the right pills (#4646)',
        hud.pillLeftPx - hud.hudRightPx >= 4,
        `hudRight=${Math.round(hud.hudRightPx)} pillLeft=${hud.pillLeftPx >= 1e9 ? 'none' : Math.round(hud.pillLeftPx)} scale=${hud.scale}`)
}
{
    const src = readFileSync(new URL('../src/games/SuperMario/index.jsx', import.meta.url), 'utf8')
    const m = src.match(/const HUD_LEFT = (\d+), HUD_RIGHT = (\d+)/)
    r.check('HUD gutter constants (#4646): HUD_LEFT >= 52, HUD_RIGHT <= 210',
        !!m && +m[1] >= 52 && +m[2] <= 210, m ? `HUD_LEFT=${m[1]} HUD_RIGHT=${m[2]}` : 'constants not found')
}

{
    // #5492 art pass — the shared shell footer (JALFERN.COM + label, fixed
    // bottom-center) painted over the in-canvas brick-ground strip: the
    // watermark sat ON the ground, text-over-text at every frame size. The
    // in-canvas bottom strip owns its band (magic-carpet #5443 / BardsTale /
    // Frogger precedent), so the /mario registry entry must opt the footer out.
    const reg = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const at = reg.indexOf("path: '/mario'")
    const nextPath = reg.indexOf("path: '", at + 1)
    const block = reg.slice(at, nextPath < 0 ? undefined : nextPath)
    r.check('#5492 the footer never paints over the brick strip — the /mario entry owns its bottom band (footer: none drops the JALFERN.COM watermark + label off the playfield)',
        at >= 0 && /footer:\s*'none'/.test(block),
        'registry pin')
}

{
    // #5587 art pass — the surface sky was one flat fill (the largest flat area
    // of the frame; ART.md bar #3 names skies). The #5587 era answered with
    // three hard tones joined by 1 px checker seams; #9378 replaced bands AND
    // seams with one mixed row per scanline — deep zenith → base → lifted
    // horizon, neighbours <1/255 apart, no step, no seam, no dither noise.
    // This check asserts THAT art: the three band rows read as one blue family
    // lightening toward the horizon, and at seam height the rows are uniform
    // (a checker seam reads 2 colors in a row) with neighbours within 2/255
    // (a hard band jumps). Rows chosen clear of decor: clouds bottom out
    // <= y76 (puff y54, classic y66, stratus y76), hill crowns start at y164.
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    const sky = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const rowInfo = (ly) => {
            const y = Math.round(H * (ly / 240))
            const d = g.getImageData(0, y, W, 1).data
            const counts = new Map()
            for (let x = 0; x < W; x++) {
                const k = `${d[x * 4]},${d[x * 4 + 1]},${d[x * 4 + 2]}`
                counts.set(k, (counts.get(k) || 0) + 1)
            }
            let mode = '', best = 0
            for (const [k, n] of counts) if (n > best) { best = n; mode = k }
            return { mode, distinct: counts.size }
        }
        return {
            zenith: rowInfo(64), mid: rowInfo(120), horizon: rowInfo(162),
            seamA: rowInfo(90), seamA2: rowInfo(92), seamB: rowInfo(158), seamB2: rowInfo(160),
        }
    })
    const rgb = (s) => s.split(',').map(Number)
    const blue = ([r, g, b]) => b > 200 && b > g && g > r
    const lift = (a, b) => a[0] <= b[0] && a[1] <= b[1] && a[2] <= b[2] && (a[0] + a[1] + a[2]) < (b[0] + b[1] + b[2])
    const close = (a, b) => Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[1] - b[1]) <= 2 && Math.abs(a[2] - b[2]) <= 2
    const z = rgb(sky.zenith.mode), m = rgb(sky.mid.mode), h = rgb(sky.horizon.mode)
    r.check('#5587 sky gradient: zenith / middle / horizon rows are one blue family, deep above and lifting toward the horizon (#9378 smooth gradient)',
        blue(z) && blue(m) && blue(h) && lift(z, m) && lift(m, h),
        JSON.stringify({ z: sky.zenith.mode, m: sky.mid.mode, h: sky.horizon.mode }))
    r.check('#9378 sky smoothness: seam-height rows uniform (checker dither would read 2 colors) and neighbours within 2/255 (a hard band would jump)',
        sky.seamA.distinct === 1 && sky.seamB.distinct === 1 &&
        close(rgb(sky.seamA.mode), rgb(sky.seamA2.mode)) && close(rgb(sky.seamB.mode), rgb(sky.seamB2.mode)),
        `seamA=${sky.seamA.distinct}(${sky.seamA.mode}) seamB=${sky.seamB.distinct}(${sky.seamB.mode})`)
}

{
    // #6102 art pass — the ground field was flat orange with two tick marks:
    // the one surface in the frame without tile grammar (ART.md bar #3 names
    // ground grain). Now: 2 px light lip, 1 px dark foot + right seam (the
    // courses read like SOLID/BRICK), and a deterministic speckle grain in
    // the interior. Probe the live canvas in play at the surface course
    // (logical rows 208..239): the lip row is pure light, the row under it
    // carries the course seam, the interior block carries light AND dark
    // grains (the flat field had zero light px below its lip), and the foot
    // row is pure dark. Rows are clear of decor: bushes/hills sit above 208,
    // pipes start past column 16 at view 0.
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    const gnd = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        // The backing store is at device scale (~3x logical), so a logical row
        // spans ~3 device rows and any row touching a band edge reads as a
        // blend. Sample at band CENTRES: one device row fully inside the
        // logical row, exact palette colors.
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const scan = (ly0, ly1) => {
            const y = cy(ly0)
            const h = Math.max(1, cy(ly1) - y)
            const d = g.getImageData(0, y, W, h).data
            const counts = new Map()
            for (let i = 0; i < d.length; i += 4) {
                const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
                counts.set(k, (counts.get(k) || 0) + 1)
            }
            let mode = '', best = 0
            for (const [k, n] of counts) if (n > best) { best = n; mode = k }
            return { mode, distinct: counts.size, counts }
        }
        const LIGHT = '232,144,88', DARK = '136,64,10', BASE = '200,76,12'
        const lip = scan(209, 209), seam = scan(210, 210), inner = scan(211, 221), foot = scan(223, 223)
        const n = (s, c) => s.counts.get(c) || 0
        return {
            lip: { mode: lip.mode, distinct: lip.distinct },
            seam: { mode: seam.mode, dark: n(seam, DARK) },
            inner: { light: n(inner, LIGHT), dark: n(inner, DARK), distinct: inner.distinct },
            foot: { mode: foot.mode, distinct: foot.distinct },
        }
    })
    r.check('#6102 ground: 2 px light lip over soil (row 209 pure light)',
        gnd.lip.mode === '232,144,88' && gnd.lip.distinct === 1,
        `mode=${gnd.lip.mode} distinct=${gnd.lip.distinct}`)
    r.check('#6102 ground: course seam starts under the lip (row 210 base + dark seam px)',
        gnd.seam.mode === '200,76,12' && gnd.seam.dark >= 8,
        `mode=${gnd.seam.mode} dark=${gnd.seam.dark}`)
    r.check('#6102 ground grain: interior soil block carries light and dark speckle (flat field: zero light)',
        gnd.inner.light >= 20 && gnd.inner.dark >= 20,
        `light=${gnd.inner.light} dark=${gnd.inner.dark} distinct=${gnd.inner.distinct}`)
    r.check('#6102 ground courses: 1 px dark foot seals the course (row 223 pure dark)',
        gnd.foot.mode === '136,64,10' && gnd.foot.distinct === 1,
        `mode=${gnd.foot.mode} distinct=${gnd.foot.distinct}`)
}

{
    // #6495 art pass — the floating brick rows were the frame's one surface with no
    // texture: flat fill + mortar lines only (ground got grain #6102, hills #6109).
    // Now packed speckle in the tile interiors — light+dark, same stroke language.
    // Teleport to the two-tier cluster (cols 20-24, row 5); Mario stands on col 21
    // (view x 107.5+, y 64..80) and the ? at col 22 is past view x 123.5 — both sit
    // outside the sampled band. Sample the col-20 brick tile interior (view x 92..108,
    // y 82..86: lip at y=80, mortar line y=87 and the vertical x+7 strip at view 98.5
    // excluded for the dark check via a narrower left box). The flat fill carried
    // zero light px there.
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    await page.evaluate(() => window.__marioTest.teleport(21, 5))
    await page.waitForTimeout(120)
    const brick = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const cx = (lx) => Math.round(W * ((lx + 0.5) / 256))
        const box = (ly0, ly1, lx0, lx1) => {
            const y = cy(ly0), x = cx(lx0)
            const h = Math.max(1, cy(ly1) - y), w = Math.max(1, cx(lx1) - x)
            const d = g.getImageData(x, y, w, h).data
            const counts = new Map()
            for (let i = 0; i < d.length; i += 4) {
                const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
                counts.set(k, (counts.get(k) || 0) + 1)
            }
            return counts
        }
        const LIGHT = '232,144,88', LINE = '106,40,0'
        const lightBox = box(82, 86, 92, 108)
        const darkBox = box(82, 86, 92, 97)
        return { light: lightBox.get(LIGHT) || 0, dark: darkBox.get(LINE) || 0 }
    })
    r.check('#6495 brick grain: interior carries light speckle (flat fill: zero)',
        brick.light >= 6, `light=${brick.light}`)
    r.check('#6495 brick grain: interior carries dark speckle (flat fill: mortar only)',
        brick.dark >= 6, `dark=${brick.dark}`)
}

{
    // #6109 art pass — the foliage mounds were flat monochrome steps: the one
    // large surface in the frame with no tile grammar (the ground got it in
    // #6102). Now they speak the same stroke language: a light top lip on the
    // crown, packed light+dark grain in the body, and a dark foot sealing the
    // base. Probe the live canvas at view 0 (teleport pins cam=0): the big
    // hill (decor col 1) sits at logical x16..80 with its crown top at y164.
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    await page.evaluate(() => window.__marioTest.teleport(2, 13))
    await page.waitForTimeout(120)
    const hill = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const cx = (lx) => Math.round(W * ((lx + 0.5) / 256))
        const box = (ly0, ly1, lx0, lx1) => {
            const y = cy(ly0), x = cx(lx0)
            const h = Math.max(1, cy(ly1) - y), w = Math.max(1, cx(lx1) - x)
            const d = g.getImageData(x, y, w, h).data
            const counts = new Map()
            for (let i = 0; i < d.length; i += 4) {
                const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
                counts.set(k, (counts.get(k) || 0) + 1)
            }
            let mode = '', best = 0
            for (const [k, n] of counts) if (n > best) { best = n; mode = k }
            return { mode, distinct: counts.size, counts }
        }
        const LIGHT = '88,216,84', DARK = '0,96,0'
        const n = (s, c) => s.counts.get(c) || 0
        const lip = box(164, 165, 38, 56)
        const body = box(166, 190, 20, 76)
        const foot = box(207, 207, 17, 31)
        return {
            lip: { mode: lip.mode, distinct: lip.distinct },
            body: { light: n(body, LIGHT), dark: n(body, DARK) },
            foot: { mode: foot.mode, distinct: foot.distinct },
        }
    })
    r.check('#6109 hill: crown top carries a light lip (the flat mound had none)',
        hill.lip.mode === '88,216,84' && hill.lip.distinct <= 2,
        `mode=${hill.lip.mode} distinct=${hill.lip.distinct}`)
    r.check('#6109 hill grain: body carries light and dark speckle (flat mound: neither)',
        hill.body.light >= 2 && hill.body.dark >= 2,
        `light=${hill.body.light} dark=${hill.body.dark}`)
    r.check('#6109 hill courses: 1 px dark foot seals the base',
        hill.foot.mode === '0,96,0' && hill.foot.distinct === 1,
        `mode=${hill.foot.mode} distinct=${hill.foot.distinct}`)
}

{
    // #6109 gap 2 — the HUD lives icon was two flat stacked blocks (red over
    // skin): at a glance it read as neither a head nor a lives marker, and it
    // was the only HUD glyph without the house stroke grammar (the coin icon
    // has its bevel, #5202). Now it is the field sprite's head language at HUD
    // scale on the same 6x8 footprint: light lip over the crown, brim with a
    // dark underside, sideburn, 1 px eye. Probe the live canvas in play — the
    // HUD is camera-independent; icon box is logical x158..163, y17..24.
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    const lives = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const cx = (lx) => Math.round(W * ((lx + 0.5) / 256))
        const box = (ly0, ly1, lx0, lx1) => {
            const y = cy(ly0), x = cx(lx0)
            const h = Math.max(1, cy(ly1) - y), w = Math.max(1, cx(lx1) - x)
            const d = g.getImageData(x, y, w, h).data
            const counts = new Map()
            for (let i = 0; i < d.length; i += 4) {
                const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
                counts.set(k, (counts.get(k) || 0) + 1)
            }
            let mode = '', best = 0
            for (const [k, n] of counts) if (n > best) { best = n; mode = k }
            return { mode, distinct: counts.size }
        }
        return {
            lip: box(17, 17, 160, 162),
            brim: box(20, 20, 158, 163),
            eye: box(22, 22, 161, 161),
            side: box(21, 23, 159, 159),
        }
    })
    r.check('#6109 lives icon: light lip over the crown (two flat blocks: plain red)',
        lives.lip.mode === '248,96,96' && lives.lip.distinct === 1,
        `mode=${lives.lip.mode} distinct=${lives.lip.distinct}`)
    r.check('#6109 lives icon: brim carries a dark underside (two flat blocks: plain red)',
        lives.brim.mode === '160,24,24' && lives.brim.distinct === 1,
        `mode=${lives.brim.mode} distinct=${lives.brim.distinct}`)
    r.check('#6109 lives icon: 1 px eye on the face (two flat blocks: skin there)',
        lives.eye.mode === '0,0,0' && lives.eye.distinct === 1,
        `mode=${lives.eye.mode} distinct=${lives.eye.distinct}`)
    r.check('#6109 lives icon: sideburn seals the hat-to-face edge (two flat blocks: skin)',
        lives.side.mode === '224,32,32' && lives.side.distinct === 1,
        `mode=${lives.side.mode} distinct=${lives.side.distinct}`)
}

{
    // #6109 gap 3 — the cloud was the only silhouette in the frame not mirrored
    // about its own axis. Probe the live canvas at cam=0 (teleport pins it) and
    // binarise white over sky in the band x118..174, y32..62: the sprite must
    // be present, and the mask mirrored about its own centre axis must land in
    // the AA rounding budget (the old cloud measured 2254/22684 pairs
    // disagreed; a symmetric sprite measures 0..2).
    // Recalibrated twice as the art evolved: #7293 made cloud 0 the small v0
    // puff (i % 3 = 0), not the classic 36x18 the 8000 threshold was set for
    // (puff measures ~4450 device px); #9754 fixed the #9657 lobe double-y bug
    // that left the dome detached ~40 px under its base — the bbox row span
    // below pins the dome back onto the base (puff spans 59 device rows, the
    // detached base alone ~36).
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    await page.evaluate(() => window.__marioTest.teleport(2, 13))
    await page.waitForTimeout(120)
    const cloud = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const cx = (lx) => Math.round(W * ((lx + 0.5) / 256))
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const x0 = cx(118), x1 = cx(174), y0 = cy(32), y1 = cy(62)
        const w = x1 - x0, h = y1 - y0
        const d = g.getImageData(x0, y0, w, h).data
        const mask = []
        let white = 0, minX = 1e9, maxX = -1, minY = 1e9, maxY = -1
        for (let r = 0; r < h; r++) {
            const row = []
            for (let c = 0; c < w; c++) {
                const i = (r * w + c) * 4
                const isW = d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200
                row.push(isW)
                if (isW) { white++; if (c < minX) minX = c; if (c > maxX) maxX = c; if (r < minY) minY = r; if (r > maxY) maxY = r }
            }
            mask.push(row)
        }
        const ax = (minX + maxX) / 2
        let mism = 0, pairs = 0
        for (let r = minY; r <= maxY; r++) {
            for (let c = minX; c <= maxX; c++) {
                const m = Math.round(2 * ax - c)
                if (m < minX || m > maxX) continue
                pairs++
                if (mask[r][c] !== mask[r][m]) mism++
            }
        }
        return { white, mism, pairs, rows: maxY - minY + 1 }
    })
    r.check('#6109 cloud: sprite present in the sky band (no cloud: zero white)',
        cloud.white > 2000, `white=${cloud.white}`)
    r.check('#9754 cloud: the dome sits on its base — one connected sprite, not a detached lump',
        cloud.rows >= 45, `rows=${cloud.rows}`)
    r.check('#6109 cloud: mirror-symmetric about its centre axis (old cloud: 2254/22684 pairs disagreed)',
        cloud.pairs > 1000 && cloud.mism <= 200, `mism=${cloud.mism} pairs=${cloud.pairs}`)
}

{
    // #6109 gap 4 — the face was a blank slab and the arms were detached
    // bare-skin tabs: small carried one floating eye (no moustache, no
    // sideburn) and neither size had a red sleeve cap at the shoulder end,
    // so the arm read as a sticker beside the torso. Now ONE face+arm
    // grammar on both sizes: a black 4x1 moustache one row under the eye
    // (chin row left skin), a red sideburn under the brim (small added, big
    // already had it), and a red sleeve cap at each arm's shoulder end with
    // the skin hand beyond it (the raised jump arm caps at its rect bottom).
    // All strokes go through the existing `red` var, so fire follows the
    // shirt colour. Probe the live canvas at cam=0 (teleport pins it): small
    // stands at logical x96..107, y192..207; setPower('big') keeps the feet
    // planted at y180..207. Sample the CENTRE device px of each logical px
    // (the backing store is device-scaled; centres land on exact palette
    // colours) and require exact counts. Every pin is red on the old flat
    // slab: 0 black in the moustache rows, 0 red in the sideburn/cap bands.
    await fresh()
    await page.evaluate(() => window.__marioTest.start())
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    await page.evaluate(() => window.__marioTest.teleport(6, 13))
    await page.waitForTimeout(150)
    const probe = () => page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const cx = (lx) => Math.round(W * ((lx + 0.5) / 256))
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const scan = (lx0, ly0, lx1, ly1) => {
            let black = 0, red = 0, skin = 0
            for (let ly = ly0; ly <= ly1; ly++) for (let lx = lx0; lx <= lx1; lx++) {
                const d = g.getImageData(cx(lx), cy(ly), 1, 1).data
                if (d[0] + d[1] + d[2] < 150) black++
                else if (d[0] > 150 && d[1] < 90 && d[2] < 90) red++
                else if (d[0] > 200 && d[1] > 120 && d[2] > 80 && d[2] < 200) skin++
            }
            return { black, red, skin }
        }
        return {
            mustache: scan(100, 198, 103, 198), // small local x4..7 y6 (eye row +1)
            sideburn: scan(96, 197, 97, 199),   // small local x0..1 y5..7
            capL: scan(96, 201, 96, 202),       // small local (0,9)-(0,10)
            capR: scan(106, 201, 106, 202),     // small local (10,9)-(10,10)
            handL: scan(96, 203, 96, 203),      // small local (0,11)
            handR: scan(106, 203, 106, 203),    // small local (10,11)
        }
    })
    const small = await probe()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.waitForTimeout(150)
    const big = await page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        const W = cv.width, H = cv.height
        const cx = (lx) => Math.round(W * ((lx + 0.5) / 256))
        const cy = (ly) => Math.round(H * ((ly + 0.5) / 240))
        const scan = (lx0, ly0, lx1, ly1) => {
            let black = 0, red = 0, skin = 0
            for (let ly = ly0; ly <= ly1; ly++) for (let lx = lx0; lx <= lx1; lx++) {
                const d = g.getImageData(cx(lx), cy(ly), 1, 1).data
                if (d[0] + d[1] + d[2] < 150) black++
                else if (d[0] > 150 && d[1] < 90 && d[2] < 90) red++
                else if (d[0] > 200 && d[1] > 120 && d[2] > 80 && d[2] < 200) skin++
            }
            return { black, red, skin }
        }
        return {
            mustache: scan(100, 188, 103, 188), // big local x4..7 y8 (eye ends y7)
            capL: scan(96, 192, 97, 193),       // big local x0..1 y12..13
            capR: scan(108, 192, 109, 193),     // big local x12..13 y12..13
            hand: scan(96, 195, 97, 195),       // big local x0..1 y15 (hand band y14..17)
        }
    })
    r.check('#6109 gap 4 small: 4 px black moustache row under the eye (blank slab: zero black)',
        small.mustache.black === 4, JSON.stringify(small.mustache))
    r.check('#6109 gap 4 small: red sideburn ties the face to the hat brim (blank slab: skin)',
        small.sideburn.red === 6, JSON.stringify(small.sideburn))
    r.check('#6109 gap 4 small: red sleeve caps at both shoulders (detached tabs: skin)',
        small.capL.red === 2 && small.capR.red === 2, JSON.stringify({ l: small.capL, r: small.capR }))
    r.check('#6109 gap 4 small: skin hands beyond the caps',
        small.handL.skin === 1 && small.handR.skin === 1, JSON.stringify({ l: small.handL, r: small.handR }))
    r.check('#6109 gap 4 big: 4 px black moustache row under the eye (eye+sideburn only: zero black)',
        big.mustache.black === 4, JSON.stringify(big.mustache))
    r.check('#6109 gap 4 big: red sleeve caps at both shoulders (detached tabs: skin)',
        big.capL.red === 4 && big.capR.red === 4, JSON.stringify({ l: big.capL, r: big.capR }))
    r.check('#6109 gap 4 big: skin hands beyond the caps',
        big.hand.skin === 2, JSON.stringify(big.hand))
}

// ---------------------------------------------------------------- 1-UP lives (#6134)
//
// The hidden 1-UP block (tile 7) is NON-solid by design: it is invisible to every
// solidAt-based system, and only collideY's rising-head scan sees it. So the pins
// prove both halves of that decision — it blocks nothing from the side or below
// (fall-through, walk-through), and the head scan alone reveals it (bump+collect) —
// plus the audible 100-coin rule on the ?-block path. Real keyboard events only;
// fresh() per pin. HIDDEN=7, USED=5.
{
    const cellAt = (c, rr) => page.evaluate(([c, rr]) => window.__marioTest.cell(c, rr), [c, rr])
    const toPlay = async (gotoIdx) => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        if (gotoIdx !== undefined) {
            await page.evaluate((i) => window.__marioTest.gotoLevel(i), gotoIdx)
            await page.waitForTimeout(200)
        }
    }

    for (const [name, col, gotoIdx] of [['1-1', 63, undefined], ['1-3', 143, 1], ['1-4', 6, 2]]) {
        // Pin 1 — fall-through: placed ON the hidden row, Mario drops to the ground;
        // tile intact, nothing spawned (it is not a floor and not a bumper from above).
        await toPlay(gotoIdx)
        await page.evaluate((c) => window.__marioTest.teleport(c, 9), col)
        await page.waitForTimeout(700)
        {
            const s = await state()
            const t = await cellAt(col, 9)
            const ups = await page.evaluate(() => window.__marioTest.powerups().length)
            r.check(`[1-UP ${name}] fall-through: the hidden block is not a floor`,
                s.state === 'play' && s.y >= 176 && t === 7 && ups === 0,
                `y=${s.y} cell=${t} powerups=${ups}`)
        }

        // Pin 2 — walk-through: hold right and cross the column on foot; tile intact,
        // Mario alive with his lives (it is not a wall). Release at col+1: the friction
        // slide is ~1 tile (FRICTION 0.86), clearing every pit ahead of these columns.
        await toPlay(gotoIdx)
        await page.evaluate((c) => window.__marioTest.teleport(c - 2, 13), col)
        await page.keyboard.down('ArrowRight')
        let crossed = true
        try {
            await page.waitForFunction((c) => window.__marioTest.getState().col >= c + 1, col, { timeout: 5000 })
        } catch { crossed = false }
        await page.keyboard.up('ArrowRight')
        await page.waitForTimeout(500)
        {
            const s = await state()
            const t = await cellAt(col, 9)
            r.check(`[1-UP ${name}] walk-through: crossed the hidden column on foot, tile intact`,
                crossed && s.state === 'play' && s.lives === 3 && t === 7 && s.col >= col + 1,
                `col=${s.col} lives=${s.lives} cell=${t} crossed=${crossed}`)
        }

        // Pin 3 — bump+collect: jump from below → USED + a green oneup on the field;
        // chase right (the shroom walks at 0.8px/f, Mario at up to 3.3) → lives 3→4.
        await toPlay(gotoIdx)
        await page.evaluate((c) => window.__marioTest.teleport(c, 13), col)
        // Settle first: teleport does not set onGround, and the jump latch is eaten
        // by a frame that is not yet grounded (the intro→play flip can leave Mario
        // airborne for one frame, and jumpPressed is cleared every frame whether it
        // fired or not). 200ms = 12 frames; he is down in one.
        await page.waitForTimeout(200)
        await page.keyboard.press('Space')
        let bumped = true
        try {
            await page.waitForFunction((c) => window.__marioTest.cell(c, 9) === 5, col, { timeout: 4000 })
        } catch { bumped = false }
        const kinds = await page.evaluate(() => window.__marioTest.powerups().map((s) => s.kind))
        // Wait for the mushroom to land before chasing: it emerges ON TOP of the
        // bumped block and slides off the edge; a player who sprints from the bump
        // outruns it past the landing spot (it walks 0.8px/f, Mario 2.2+), and it
        // lands behind a running Mario where he can never touch it. Waiting for
        // ground level is what a human does — bump, watch it fall, walk into it.
        try {
            await page.waitForFunction(() => {
                const u = window.__marioTest.powerups()
                return u.length === 0 || u.every((s) => s.y >= 180)
            }, null, { timeout: 4000 })
        } catch { /* late landing: chase anyway, the lives check reports it */ }
        await page.keyboard.down('ArrowRight')
        let gotLife = true
        try {
            await page.waitForFunction(() => window.__marioTest.getState().lives === 4, null, { timeout: 8000 })
        } catch { gotLife = false }
        await page.keyboard.up('ArrowRight')
        r.check(`[1-UP ${name}] bump reveals a 1-up and collecting it adds a life`,
            bumped && kinds.includes('oneup') && gotLife,
            `bumped=${bumped} powerups=[${kinds}] gotLife=${gotLife}`)
    }

    // Pin 4 — the 100-coin rule on the ?-block path: setCoins(99), bump 1-1's col-78
    // coin block → life + jingle. Big Mario so the col-80 goomba (awake at this
    // teleport) can cost a life mid-pin; the assertion is lives/coins/cell only.
    await toPlay()
    await page.evaluate(() => { window.__marioTest.setPower('big'); window.__marioTest.setCoins(99) })
    await page.evaluate(() => window.__marioTest.teleport(78, 13))
    await page.waitForTimeout(200)   // settle: the jump latch needs a grounded frame (see pin 3)
    await page.keyboard.press('Space')
    let coinLife = true
    try {
        await page.waitForFunction(
            () => window.__marioTest.getState().lives === 4 && window.__marioTest.cell(78, 9) === 5,
            null, { timeout: 4000 })
    } catch { coinLife = false }
    {
        const s = await state()
        const t78 = await cellAt(78, 9)
        r.check('[1-UP 1-1] the 100th coin from a ?-block grants a life (#6134)',
            coinLife && s.coins === 100 && s.lives === 4,
            `coins=${s.coins} lives=${s.lives} cell=${t78}`)
    }
}

// ---------------------------------------------------------------- Starman (#9927)

// TMK's Starman rules, asserted through the real mechanics: 1-1's one star
// brick pays out on a head bump and never breaks, the item is collectable
// (+1000 and its own bed), contact kills pay the chart's fixed values (plant
// 200, goomba 100), the clock expires back to the room's bed, and a pit still
// kills under the charge.
{
    const play11 = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    }
    const st = () => page.evaluate(() => window.__marioTest.getState())
    const bed = () => page.evaluate(() => window.__marioTest.musicState().track)

    // Pin 1 — the brick pays out; the item is collectable; the bed switches.
    // The goomba at col 95 patrols the cluster's foot: big Mario first, so a
    // bump-time contact costs size, not the pin (the star pickup is the goal).
    await play11()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(94, 13))
    await page.waitForTimeout(200)   // settle: the jump latch needs a grounded frame
    await page.keyboard.press('Space')
    let bumped = true
    try { await page.waitForFunction(() => window.__marioTest.cell(94, 9) === 5, null, { timeout: 4000 }) } catch { bumped = false }
    const kinds = await page.evaluate(() => window.__marioTest.powerups().map((s) => s.kind))
    // Wait for the star to land, then chase it (it slides at 1.2px/f, Mario at 2.2+).
    try {
        await page.waitForFunction(() => {
            const u = window.__marioTest.powerups().filter((s) => s.kind === 'star')
            return u.length === 0 || u.every((s) => s.y >= 180)
        }, null, { timeout: 4000 })
    } catch { /* late landing: chase anyway */ }
    await page.keyboard.down('ArrowRight')
    let starred = true
    try { await page.waitForFunction(() => window.__marioTest.getState().star > 0, null, { timeout: 8000 }) } catch { starred = false }
    await page.keyboard.up('ArrowRight')
    {
        const s = await st()
        const track = await bed()
        r.check('[star 1-1] the brick pays out a Starman and collecting it charges (+1000, its bed)',
            bumped && kinds.includes('star') && starred && s.score >= 1000 && track === 'star',
            `bumped=${bumped} powerups=[${kinds}] star=${s.star} score=${s.score} track=${track}`)
    }

    // Pin 2 — expiry: set the clock low, let it run out; the room's bed returns.
    await page.evaluate(() => window.__marioTest.setStar(30))
    let expired = true
    try { await page.waitForFunction(() => window.__marioTest.getState().star === 0, null, { timeout: 4000 }) } catch { expired = false }
    {
        const track = await bed()
        r.check('[star 1-1] the charge expires and the overworld bed returns',
            expired && track === 'overworld', `expired=${expired} track=${track}`)
    }

    // Pin 3 — contact kills pay the chart: a risen plant, 200 exactly. The
    // charge is granted at spawn (setStar keeps no bed — the pickup owns that),
    // then Mario stands on the plant's pipe and the rise cycle delivers.
    await play11()
    await page.evaluate(() => window.__marioTest.setStar(600))
    const plant = await page.evaluate(() => {
        const ps = window.__marioTest.plants().filter((p) => p.alive)
        return ps.length ? ps[0] : null
    })
    if (plant) {
        // s0 BEFORE the drop: the rise cycle may already be out when Mario
        // lands, and the kill can pay during the fall — the probe showed the
        // +200 landing inside the 300 ms settle.
        const s0 = await st()
        await page.evaluate((p) => window.__marioTest.teleport(p.pipeCol, Math.round(p.pipeTop / 16) - 2), plant)
        try { await page.waitForFunction((x) => window.__marioTest.getState().score >= x + 200, s0.score, { timeout: 8000 }) } catch { /* the cycle never rose into him */ }
        const s1 = await st()
        const delta = s1.score - s0.score
        const gone = await page.evaluate((c) => !window.__marioTest.plants().some((p) => p.pipeCol === c && p.alive), plant.pipeCol)
        r.check('[star 1-1] contact with a risen plant kills it for the charted 200',
            delta === 200 && gone, `delta=${delta} gone=${gone}`)
    } else {
        r.check('[star 1-1] contact with a risen plant kills it for the charted 200', false, 'no live plant in 1-1')
    }

    // Pin 4 — a goomba, 100 exactly (the clock is refreshed: pins 3–4 share one
    // session and the charge must not run out mid-pin). s0 before the teleport:
    // landing on the goomba's column can kill on the first frame.
    await page.evaluate(() => window.__marioTest.setStar(600))
    const foe = await page.evaluate(() => {
        const es = window.__marioTest.enemies().filter((e) => e.type === 'goomba' && !e.flip && !e.squash)
        return es.length ? es[0] : null
    })
    if (foe) {
        const s0 = await st()
        await page.evaluate((c) => window.__marioTest.teleport(c, 13), Math.round(foe.col))
        await page.keyboard.down('ArrowRight')
        try { await page.waitForFunction((x) => window.__marioTest.getState().score >= x + 100, s0.score, { timeout: 6000 }) } catch { /* no contact */ }
        await page.keyboard.up('ArrowRight')
        const s1 = await st()
        const delta = s1.score - s0.score
        r.check('[star 1-1] contact with a goomba kills it for the charted 100',
            delta === 100, `delta=${delta}`)
    } else {
        r.check('[star 1-1] contact with a goomba kills it for the charted 100', false, 'no live goomba in 1-1')
    }

    // Pin 5 — the pit still kills: TMK — "falling down a pit ... will still
    // kill him". 1-3's PITS are real holes; find one the probe agrees is open
    // at the ground rows, drop the charged Mario into it, and demand the death.
    await page.evaluate(() => window.__marioTest.gotoLevel(1))
    await page.waitForTimeout(200)
    await page.evaluate(() => window.__marioTest.setStar(600))
    const pitCol = await page.evaluate(() => {
        const T = window.__marioTest
        for (let c = 8; c < 168; c++) if (T.cell(c, 13) === 0 && T.cell(c, 14) === 0) return c
        return -1
    })
    let pitDied = false, starWasActive = false
    if (pitCol >= 0) {
        await page.evaluate((c) => window.__marioTest.teleport(c, 13), pitCol)
        starWasActive = (await st()).star > 0
        try { await page.waitForFunction(() => window.__marioTest.getState().state === 'dying', null, { timeout: 5000 }) } catch { /* he landed somewhere */ }
        pitDied = (await st()).state === 'dying'
    }
    r.check('[star 1-3] the pit still kills under the charge',
        pitCol >= 0 && starWasActive && pitDied, `pitCol=${pitCol} star=${starWasActive} died=${pitDied}`)
}

// ---- #9943 bullet 4: fireball kills and the chain ----
// Airborne fireball kills join the stomp chain (chainScore: first kill 100,
// chain reads 1 until the landing frame wipes it); grounded fire stays the
// flat 200. Both pins hunt the lone 1-1 goomba at col 41: stand 4 cols right
// (col 45 — clean sky, pipe 46 behind him), face left, throw while grounded,
// and for the air pin jump ~80 ms after the throw so the hit (~12 frames out)
// lands while Mario is airborne.
{
    const play = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    }
    const foeCol = () => page.evaluate(() => {
        const gs = window.__marioTest.enemies().filter((e) => e.type === 'goomba' && !e.flip && !e.squash)
        if (!gs.length) return -1
        gs.sort((a, b) => Math.abs(a.col - 41) - Math.abs(b.col - 41))
        return Math.round(gs[0].col)
    })
    // Teleport 4 cols right of the goomba, face left, go fire, throw. The
    // throw must happen grounded (a thrown-at-apex fire flies over the head).
    const stage = async (col) => {
        await page.evaluate((c) => window.__marioTest.teleport(c + 4, 13), col)
        await page.keyboard.down('ArrowLeft')
        await page.waitForTimeout(60)
        await page.keyboard.up('ArrowLeft')
        await page.evaluate(() => window.__marioTest.setPower('fire'))
        await page.evaluate(() => window.__marioTest.throwFire())
    }
    const flipped = () => page.evaluate(() => window.__marioTest.enemies().some((e) => e.type === 'goomba' && e.flip))

    // Pin A — grounded fire: the flat 200, chain untouched.
    await play()
    const colA = await foeCol()
    if (colA < 0) {
        r.check('[fire 1-1] a grounded fireball kill pays the flat 200, chain stays 0', false, 'no live goomba')
    } else {
        const s0 = await state()
        await stage(colA)
        let hit = false
        try { await page.waitForFunction((x) => window.__marioTest.getState().score >= x + 200, s0.score, { timeout: 6000 }); hit = true } catch { /* the fire never reached him */ }
        const s1 = await state()
        const delta = s1.score - s0.score
        r.check('[fire 1-1] a grounded fireball kill pays the flat 200, chain stays 0',
            hit && delta === 200 && s1.chain === 0 && (await flipped()),
            `hit=${hit} delta=${delta} chain=${s1.chain}`)
    }

    // Pin B — airborne fire: the chain takes it. Jump ~80 ms after the throw;
    // the hit lands ~12 frames out with Mario airborne, chainScore pays 100.
    await play()
    const colB = await foeCol()
    if (colB < 0) {
        r.check('[fire 1-1] an airborne fireball kill joins the stomp chain for 100', false, 'no live goomba')
    } else {
        const s0 = await state()
        await stage(colB)
        await page.waitForTimeout(80)
        await page.keyboard.down('Space')
        await page.waitForTimeout(80)
        await page.keyboard.up('Space')
        // chain === 1 only lives between the hit and the landing frame (the
        // enemy loop wipes it on grounded frames), so poll for it in the air.
        let chained = false
        try { await page.waitForFunction(() => window.__marioTest.getState().chain === 1, null, { timeout: 4000 }); chained = true } catch { /* the hit landed grounded or never came */ }
        const s1 = await state()
        const delta = s1.score - s0.score
        r.check('[fire 1-1] an airborne fireball kill joins the stomp chain for 100',
            chained && delta === 100 && (await flipped()),
            `chained=${chained} delta=${delta} chain=${s1.chain}`)
    }
}

// ---- #9943 bullet 1: the spiny — the castle spiked shell (no-stomp enemy) ----
// The original's spinies are castle enemies that hurt Mario on ANY contact — a
// stomp is NOT safe, as with a goomba — and they die only to fire, a sliding
// shell or the star (never a stomp, never into a shell). These pins prove the
// roster entry, the no-stomp rule and the fire kill path on 1-4, the clone's
// castle (LEVELS[2]). The star's value for a spiny is the chart's flat 200
// (STAR_KILL_POINTS.spiny, and the starKill fallback already pays 200).
{
    const toCastle = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(2))
        await page.waitForTimeout(200)
    }
    const spinies = () => page.evaluate(() => window.__marioTest.enemies().filter((e) => e.type === 'spiny' && !e.flip && !e.squash))

    // Pin 1 — the roster: 1-4 fields four spinies, one per ground span between
    // the lava pits (the original's spinies are castle/fortress enemies).
    await toCastle()
    const roster = await spinies()
    r.check('[spiny 1-4] the castle fields four spinies',
        roster.length === 4, `count=${roster.length}`)

    // Pin 2 — the no-stomp rule: a falling Mario is hurt by the spiny and the
    // spiny is unharmed (it never becomes a shell). Big Mario so a hurt shrinks
    // him instead of killing; the fall from row 11 lands on the col-30 spiny
    // (it drifts ~5px left mid-fall, well inside the 12+14px overlap).
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    const before = (await spinies()).length
    const target = (await spinies())[0]
    if (target) {
        await page.evaluate((c) => window.__marioTest.teleport(c, 11), Math.round(target.col))
        let hurt = false
        try { await page.waitForFunction(() => window.__marioTest.getState().power === 'small', null, { timeout: 4000 }); hurt = true } catch { /* he never touched it */ }
        const s = await state()
        const after = (await spinies()).length
        const noShell = await page.evaluate(() => window.__marioTest.enemies().every((e) => e.type !== 'spiny' || !e.shell))
        r.check('[spiny 1-4] a stomp hurts Mario and leaves the spiny unharmed (no shell)',
            hurt && s.state === 'play' && after === before && noShell,
            `hurt=${hurt} state=${s.state} before=${before} after=${after} noShell=${noShell}`)
    } else {
        r.check('[spiny 1-4] a stomp hurts Mario and leaves the spiny unharmed (no shell)', false, 'no live spiny')
    }

    // Pin 3 — fire kills it: the spiny is NOT fire-immune like the buzzy beetle.
    // The col-30 spiny is fired at from col 26 facing right — a clear lane (the
    // goomba at 16 is behind, the koopa at 34 is past the target), so the flame
    // cannot be eaten by a nearer enemy first.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('fire'))
    const foe = (await spinies()).sort((a, b) => Math.abs(a.col - 30) - Math.abs(b.col - 30))[0]
    if (foe) {
        await page.evaluate((c) => window.__marioTest.teleport(c - 4, 13), Math.round(foe.col))
        await page.keyboard.down('ArrowRight')
        await page.waitForTimeout(60)
        await page.keyboard.up('ArrowRight')
        await page.evaluate(() => window.__marioTest.throwFire())
        let flipped = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'spiny' && e.flip), null, { timeout: 6000 }); flipped = true } catch { /* the fire never reached him */ }
        r.check('[spiny 1-4] a fireball kills the spiny (not fire-immune)', flipped, `flipped=${flipped}`)
    } else {
        r.check('[spiny 1-4] a fireball kills the spiny (not fire-immune)', false, 'no live spiny')
    }
}

// ---- #10007: the Bullet Bill — the castle's flying bill (roster bullet of #9943) ----
// The original fields Bullet Bills in its fortresses: a dark flying projectile
// that holds one straight horizontal line, hurts Mario on ANY contact (a stomp
// is not safe, as with the spiny), and dies only to fire, a sliding shell or the
// star — and to the masonry it meets. These pins prove the roster entry, the
// flight law (constant height, constant speed, the bill leaves the world), the
// no-safe-contact rule and the fire kill path on 1-4 (LEVELS[2]). The bill rides
// the low flight band (6px above the ground), so every stand below is clear of
// it by design: the flight pin watches from the right as the bill flies away,
// the contact pin stands IN the lane, and the fire pin fires down a clear lane.
{
    const toCastle = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(2))
        await page.waitForTimeout(200)
    }
    const bills = () => page.evaluate(() => window.__marioTest.enemies().filter((e) => e.type === 'bill' && !e.flip && !e.squash))

    // Pin 1 — the roster: 1-4 fields two bills, the mid-castle post (col 110) and
    // the long one (col 129) whose flight crosses the 112-116 lava pit.
    await toCastle()
    const roster = await bills()
    r.check('[bill 1-4] the castle fields two bills', roster.length === 2, `count=${roster.length}`)

    // Pin 2 — the flight law: standing at col 111 (right of the col-110 bill's
    // spawn lane), the bill holds one straight horizontal line — y never moves,
    // x falls at a constant clip — and leaves the world off the camera's left
    // edge like a spent fireball. The col-129 bill stays parked out of range.
    await toCastle()
    await page.evaluate(() => window.__marioTest.teleport(111, 13))
    await page.waitForTimeout(150)
    const fly = (await bills()).find((b) => b.col >= 100 && b.col <= 112)
    if (fly) {
        const y0 = fly.y
        await page.waitForTimeout(600)
        const mid = (await bills()).find((b) => b.col >= 100 && b.col <= 112)
        await page.waitForTimeout(4200)
        const still = (await bills()).some((b) => b.col >= 100 && b.col <= 112)
        const held = mid && mid.y === y0 && mid.col < fly.col
        r.check('[bill 1-4] the bill flies a straight constant line and leaves the world',
            held && !still, `y0=${y0} ymid=${mid && mid.y} x0=${fly.col} xmid=${mid && mid.col} still=${still}`)
    } else {
        r.check('[bill 1-4] the bill flies a straight constant line and leaves the world', false, 'no live bill')
    }

    // Pin 3 — the no-safe-contact rule: a big Mario standing in the lane at col
    // 109 is hurt by the bill and the bill is unharmed (no shell, no flip). The
    // koopa at 108 walks away from him; the bill is four px from his shoulder.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(109, 13))
    let billHurt = false
    try { await page.waitForFunction(() => window.__marioTest.getState().power === 'small', null, { timeout: 4000 }); billHurt = true } catch { /* the bill never reached him */ }
    {
        const s = await state()
        const noShell = await page.evaluate(() => window.__marioTest.enemies().every((e) => e.type !== 'bill' || (!e.shell && !e.flip)))
        r.check('[bill 1-4] any contact hurts Mario and leaves the bill unharmed (no shell)',
            billHurt && s.state === 'play' && noShell,
            `hurt=${billHurt} state=${s.state} noShell=${noShell}`)
    }

    // Pin 4 — fire kills it: the bill is NOT fire-immune. The col-127 stand fires
    // right at the col-129 bill — a clear lane (the spiny at 126 is behind the
    // muzzle, the koopa at 132 is past the target), so the flame cannot be eaten
    // by a nearer enemy first. The first arc of the throw (y 188-196) sits inside
    // the bill's band (188-202) within three frames of the throw.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('fire'))
    await page.evaluate(() => window.__marioTest.teleport(127, 13))
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__marioTest.throwFire())
    let flipped = false
    try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'bill' && e.flip), null, { timeout: 6000 }); flipped = true } catch { /* the fire never reached him */ }
    r.check('[bill 1-4] a fireball kills the bill (not fire-immune)', flipped, `flipped=${flipped}`)
}

// ---- #12605: the podoo — the castle's jumping lava flame (scout round 2) ----
// The original's castle jumps lava flames out of its pools (NES 1985): the pool
// rests, the flame launches ~4.5 tiles up, gravity arcs it back under, the pool
// rests on a staggered cadence. The flame is fire: contact kills outright (the
// cabinet's flame law, die() not hurt()), the star passes through, and nothing
// Mario throws can touch it — it is not an enemy. These pins prove the roster
// (one per non-bridge pool, centered), the jump-and-return arc, the fire
// immunity and the contact law on 1-4 (LEVELS[2]).
{
    const toCastle = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(2))
        await page.waitForTimeout(200)
    }
    const podoos = () => page.evaluate(() => window.__marioTest.podoos())
    const LAVA_TOP = 13 * 16
    // the level's declared leap columns (pool center where the water is open,
    // west lip where a climb deck covers the middle): x = col*TILE + TILE/2
    const CENTERS = [22, 42, 68, 92, 114, 136].map((c) => c * 16 + 8)

    // Pin 1 — the roster: six flames, one per pool but the bridge's (the axe
    // span is Bowser's floor; the original's bridge lava is inert), each
    // centered on its pool.
    await toCastle()
    const roster = await podoos()
    r.check('[podoo 1-4] the castle fields six podoo, one per non-bridge pool',
        roster.length === 6, `count=${roster.length}`)
    r.check('[podoo 1-4] each podoo stands on its declared leap column and none on the bridge',
        CENTERS.every((c, i) => roster[i] && roster[i].x === c) && !roster.some((p) => p.x >= 141 * 16 && p.x <= 154 * 16),
        `xs=${roster.map((p) => p.x).join(',')}`)

    // Pin 2 — the jump arc and the rest: the flame leaves the lava surface,
    // climbs at least three tiles, and falls back under it (then the pool
    // rests before the next launch). Star on so the col-16 goomba cannot
    // spoil the wait; the arc itself is the star-gated collision's own path.
    await toCastle()
    await page.evaluate(() => { window.__marioTest.setStar(900); window.__marioTest.teleport(20, 13) })
    let climbed = false, returned = false
    try {
        await page.waitForFunction(() => window.__marioTest.podoos()[0].y < 208 - 3 * 16, null, { timeout: 8000 })
        climbed = true
        await page.waitForFunction(() => { const p = window.__marioTest.podoos()[0]; return !p.up && p.y >= 208 }, null, { timeout: 8000 })
        returned = true
    } catch { /* the pool never completed its cycle */ }
    r.check('[podoo 1-4] a podoo jumps three tiles out of its lava and returns under it',
        climbed && returned, `climbed=${climbed} returned=${returned}`)

    // Pin 3 — the fire law: Mario throws down the pool's lane while the flame
    // cycles; the flame is not an enemy, so the fire passes through and the
    // roster survives a full airborne cycle untouched.
    await toCastle()
    await page.evaluate(() => { window.__marioTest.setPower('fire'); window.__marioTest.setStar(900); window.__marioTest.teleport(21, 13) })
    let sawUp = false, cycleDone = false
    const t3 = Date.now()
    while ((Date.now() - t3) / 1000 < 4) {
        const p = (await podoos())[0]
        if (p && p.up && p.y > 140 && p.y < 200) await page.evaluate(() => window.__marioTest.throwFire())
        if (p && p.up) sawUp = true
        if (p && sawUp && !p.up) { cycleDone = true; break }
        await page.waitForTimeout(90)
    }
    const after = await podoos()
    r.check('[podoo 1-4] fire passes through a podoo (the flame is not an enemy)',
        after.length === 6 && cycleDone, `count=${after.length} cycleDone=${cycleDone}`)

    // Pin 4 — the contact law: Mario dropped over the pool's leap column meets
    // launched flame in the air and dies outright (the cabinet's flame law —
    // no power-up saves you from the fire). The lava is ~29 ticks below the
    // drop and the flame meets him in ~12, so the death is the flame's.
    await toCastle()
    await page.evaluate(() => { window.__marioTest.teleport(22, 10); window.__marioTest.podooLaunch(0) })
    let contact = false
    try { await page.waitForFunction(() => window.__marioTest.getState().state === 'dying', null, { timeout: 1500 }); contact = true } catch { /* he fell clean */ }
    r.check('[podoo 1-4] a podoo kills Mario on contact (the cabinet\'s flame law)', contact, `contact=${contact}`)
}

// ---- #10001: the hammer bro — the overworld helmeted koopa (roster bullet of #9943) ----
// The original fields hammer bros in pairs near the end of an overworld level
// (debut World 3-1): they pace their post, hop, and throw hammers in an arc at
// Mario. A stomp kills the bro outright — it never becomes a shell — and fire,
// a sliding shell or the star kill it too; side contact hurts like any walking
// koopa. These pins prove the roster entry, the stomp and fire laws, the
// side-contact law and the hammer projectile on 1-1 (LEVELS[0]), late corridor.
{
    const toOverworld = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(0))
        await page.waitForTimeout(200)
    }
    const bros = () => page.evaluate(() => window.__marioTest.enemies().filter((e) => e.type === 'hammerbro' && !e.flip && !e.squash))

    // Pin 1 — the roster: 1-1 fields a hammer bro pair in the late corridor,
    // west of the 153/154 pit (the original's pairs-near-the-end placement).
    await toOverworld()
    const roster = await bros()
    r.check('[hammerbro 1-1] the overworld fields a hammer bro pair',
        roster.length === 2 && roster.every((b) => b.col >= 143 && b.col <= 152),
        `count=${roster.length} cols=${roster.map((b) => b.col).join(',')}`)

    // Pin 2 — the stomp law: a falling Mario kills the bro outright and it
    // never becomes a shell (the original's stomp; the goomba's death law).
    // Big Mario so any stray hammer shrinks him instead of killing the run.
    await toOverworld()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    const target = (await bros()).sort((a, b) => a.col - b.col)[0]
    if (target) {
        await page.evaluate((c) => window.__marioTest.teleport(c, 10), Math.round(target.col))
        let dead = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().filter((e) => e.type === 'hammerbro' && !e.flip && !e.squash).length === 1, null, { timeout: 4000 }); dead = true } catch { /* the fall missed */ }
        const s = await state()
        const noShell = await page.evaluate(() => window.__marioTest.enemies().every((e) => e.type !== 'hammerbro' || !e.shell))
        r.check('[hammerbro 1-1] a stomp kills the bro outright (no shell, ever)',
            dead && s.state === 'play' && s.score > 0 && noShell,
            `dead=${dead} state=${s.state} score=${s.score} noShell=${noShell}`)
    } else {
        r.check('[hammerbro 1-1] a stomp kills the bro outright (no shell, ever)', false, 'no live bro')
    }

    // Pin 3 — the side-contact law: walking into the bro hurts (big -> small),
    // like any walking koopa. The 1200ms window closes before the bro's first
    // throw can reach Mario (>= 52 frames to throw + ~33 to fly), so the
    // shrink is the body, not the projectile.
    await toOverworld()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    const foe = (await bros()).sort((a, b) => a.col - b.col)[0]
    if (foe) {
        await page.evaluate((c) => window.__marioTest.teleport(c - 2, 13), Math.round(foe.col))
        await page.keyboard.down('ArrowRight')
        let hurt = false
        try { await page.waitForFunction(() => window.__marioTest.getState().power === 'small', null, { timeout: 1200 }); hurt = true } catch { /* never touched it */ }
        await page.keyboard.up('ArrowRight')
        r.check('[hammerbro 1-1] side contact hurts Mario (a walking koopa, not a spiny)', hurt, `hurt=${hurt}`)
    } else {
        r.check('[hammerbro 1-1] side contact hurts Mario (a walking koopa, not a spiny)', false, 'no live bro')
    }

    // Pin 4 — the fire law: the bro is NOT fire-immune (unlike the buzzy).
    // Fired at from col 142 facing right — a clear lane to the west bro (the
    // pipe at 140/141 is behind, the east bro is past the target).
    await toOverworld()
    await page.evaluate(() => window.__marioTest.setPower('fire'))
    const prey = (await bros()).sort((a, b) => a.col - b.col)[0]
    if (prey) {
        await page.evaluate(() => window.__marioTest.teleport(142, 13))
        await page.keyboard.down('ArrowRight')
        await page.waitForTimeout(60)
        await page.keyboard.up('ArrowRight')
        await page.evaluate(() => window.__marioTest.throwFire())
        let flipped = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'hammerbro' && e.flip), null, { timeout: 6000 }); flipped = true } catch { /* the fire never reached him */ }
        r.check('[hammerbro 1-1] a fireball kills the bro (not fire-immune)', flipped, `flipped=${flipped}`)
    } else {
        r.check('[hammerbro 1-1] a fireball kills the bro (not fire-immune)', false, 'no live bro')
    }

    // Pin 5 — the hammer projectile: the bro throws, the arc falls, and the
    // hammer hurts Mario. Mario stands 3 tiles west of the west bro's post —
    // outside its body's reach (the +-28px bound keeps the bro's west edge a
    // tile clear, and the vertical hop carries it nowhere), so the only thing
    // that can shrink him is the thrown hammer.
    await toOverworld()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(142, 13))
    let thrown = false
    try { await page.waitForFunction(() => window.__marioTest.hammers().length > 0, null, { timeout: 5000 }); thrown = true } catch { /* no throw */ }
    let hammerHurt = false
    try { await page.waitForFunction(() => window.__marioTest.getState().power === 'small', null, { timeout: 6000 }); hammerHurt = true } catch { /* the hammer never landed */ }
    r.check('[hammerbro 1-1] the bro throws a hammer that hurts Mario', thrown && hammerHurt, `thrown=${thrown} hammerHurt=${hammerHurt}`)
}

// ---- #10008: the lakitu — the cloud rider (roster bullet of #9943) ----
// The original fields Lakitus perched on clouds over solid ground, dropping
// spinies on Mario. Here: 1-3 fields two riders (cols 27/60, hover row 5) over
// the solid strips flanking the pit chains. A rider never walks; it hovers with
// a slow bob and drops a spiny on a 2.2s cadence while Mario is on screen. The
// dropped spiny falls and, on landing, becomes an ordinary #9943 spiny (walks
// at Mario, hurts on any contact). A stomp kills the rider outright — never a
// shell, hammer-bro parity — and fire kills it too; ANY rider contact hurts.
// These pins prove the roster, the stomp law, the contact law, the
// drop-converts-on-landing law and the fire law.
{
    const toAthletic = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(1))
        await page.waitForTimeout(200)
    }
    // The roster query deliberately carries NO active filter: at level start the
    // col-60 rider is off-screen (the activation gate skips its tick), and the
    // pin must prove both riders exist from the frame 1-3 loads.
    const riders = () => page.evaluate(() => window.__marioTest.enemies().filter((e) => e.type === 'lakitu'))

    // Pin 1 — the roster: 1-3 fields two cloud riders over the solid strips,
    // hovering at row 5 (y = 80; the bob keeps them in [77,83]).
    await toAthletic()
    const roster = await riders()
    r.check('[lakitu 1-3] the athletic field fields two cloud riders',
        roster.length === 2 && roster.every((e) => e.col >= 26.5 && e.col <= 60.5) && roster.every((e) => e.y >= 70 && e.y <= 90),
        `count=${roster.length} cols=${roster.map((e) => e.col).join(',')} ys=${roster.map((e) => e.y).join(',')}`)

    // Pin 2 — the stomp law: a falling Mario kills the rider outright (squash,
    // never a shell — the upright rider is no shell-maker koopa). Big Mario so
    // any stray spiny shrinks him instead of killing the run. Mario drops from
    // row 4 straight through the rider's hover box (enemies never physically
    // block): the first overlap frame has vy > 0, so the stomp check wins
    // whatever phase the bob is in.
    await toAthletic()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    const west = (await riders()).sort((a, b) => a.col - b.col)[0]
    if (west) {
        await page.evaluate(() => window.__marioTest.teleport(27, 4))
        let squashed = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'lakitu' && e.squash > 0), null, { timeout: 4000 }); squashed = true } catch { /* the fall missed */ }
        const s = await state()
        const noShell = await page.evaluate(() => window.__marioTest.enemies().every((e) => e.type !== 'lakitu' || !e.shell))
        r.check('[lakitu 1-3] a stomp kills the rider outright (no shell, ever)',
            squashed && s.state === 'play' && s.score > 0 && noShell,
            `squashed=${squashed} state=${s.state} score=${s.score} noShell=${noShell}`)
    } else {
        r.check('[lakitu 1-3] a stomp kills the rider outright (no shell, ever)', false, 'no live rider')
    }

    // Pin 3 — the contact law: ANY rider contact hurts. Cols 25-29 carry no
    // platform or overhead, so a row-6 teleport free-falls — instead the pin
    // spawns big Mario INSIDE the rider's hover box (y = 96-28 = 68, bottom 96,
    // vy = 0): a stomp needs vy > 0, so vy = 0 guarantees the else-branch —
    // hurt(), big -> small, on the first sim frame.
    await toAthletic()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    const foe = (await riders()).sort((a, b) => a.col - b.col)[0]
    if (foe) {
        await page.evaluate(() => window.__marioTest.teleport(27, 6))
        let hurt = false
        try { await page.waitForFunction(() => window.__marioTest.getState().power === 'small', null, { timeout: 2000 }); hurt = true } catch { /* never touched it */ }
        r.check('[lakitu 1-3] side contact hurts Mario (any contact, not just the spines)', hurt, `hurt=${hurt}`)
    } else {
        r.check('[lakitu 1-3] side contact hurts Mario (any contact, not just the spines)', false, 'no live rider')
    }

    // Pin 4 — the drop law: the rider drops a spiny on its 2.2s cadence while
    // Mario is on screen, the spiny falls, and on its landing frame it converts
    // to a walker (falling off, a pace on). Mario stands on the solid strip two
    // tiles west (col 25); the rider (col 27) activates, drops at ~2.2s, the
    // spiny falls ~86px to the ground (~0.3s) and converts — all ~0.5s before
    // the walker could reach Mario, so the poll sees the conversion, not the
    // contact. Big Mario is insurance for the walk-in that follows.
    await toAthletic()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    const prey = (await riders()).sort((a, b) => a.col - b.col)[0]
    if (prey) {
        await page.evaluate(() => window.__marioTest.teleport(25, 13))
        let dropped = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'spiny' && e.falling), null, { timeout: 6000 }); dropped = true } catch { /* no drop */ }
        let walked = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'spiny' && !e.falling && Math.abs(e.vx) > 0), null, { timeout: 3000 }); walked = true } catch { /* never converted */ }
        r.check('[lakitu 1-3] the rider drops a spiny that lands and becomes a walker',
            dropped && walked, `dropped=${dropped} walked=${walked}`)
    } else {
        r.check('[lakitu 1-3] the rider drops a spiny that lands and becomes a walker', false, 'no live rider')
    }

    // Pin 5 — the fire law: the rider is NOT fire-immune. Mario stands col 26
    // facing right (the default), jumps STRAIGHT UP (no horizontal input — the
    // rise carries him to y ~70, the rider's hover band), and throws at the
    // apex: the fireball spawns at x 428 (Mario's right edge), inside the
    // rider's box [432,446], and its 4.5 px/f pace kills on the first frame.
    // A grounded throw can never reach (the fireball bounces ~16px above the
    // floor), so the jump is the law's proof, not a convenience.
    await toAthletic()
    await page.evaluate(() => window.__marioTest.setPower('fire'))
    const mark = (await riders()).sort((a, b) => a.col - b.col)[0]
    if (mark) {
        await page.evaluate(() => window.__marioTest.teleport(26, 13))
        await page.keyboard.down('Space')
        await page.waitForTimeout(470)
        await page.evaluate(() => window.__marioTest.throwFire())
        let flipped = false
        try { await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'lakitu' && e.flip), null, { timeout: 6000 }); flipped = true } catch { /* the fire never reached */ }
        await page.keyboard.up('Space')
        r.check('[lakitu 1-3] a fireball kills the rider (not fire-immune)', flipped, `flipped=${flipped}`)
    } else {
        r.check('[lakitu 1-3] a fireball kills the rider (not fire-immune)', false, 'no live rider')
    }
}

// ---- #12577: the platform-aware spawn lift ----
// 1-3 fields its pit-chain enemies ON the chain's columns (goomba 33, koopa
// 39/56/99), but the ground line under those columns is the pit — so a
// ground-level spawn fell through the void the moment the camera woke it (the
// col-39 koopa was gone within ~1.2s, before the player could read it). The
// spawn lift stands a walking ground enemy whose spawn column has no surface at
// the ground line on the chain's lowest deck instead. The enemies' walking laws
// are the original's and are unchanged by this: goombas, green koopas and buzzy
// beetles all walk off ledges (only the red koopa turns at an edge, and this
// clone fields no red koopa), so the lift is a spawn surface, not a cage.
// These pins prove the lift on two decks: the lifted koopa on [38,40,9] spawns
// on its deck, and the lifted goomba on [31,33,9] walks off its edge and the
// pit takes it (the unchanged walk-off law).
{
    const toChain = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(1))
        await page.waitForTimeout(200)
        // Wake the chain from the EAST strip (col 42, clear of pit [30,40]): the
        // camera activates both deck enemies, and the goomba's fall drops AWAY
        // from the watcher — standing west of the pit, the falling goomba lands
        // on the observer's head and reloads the room mid-pin (#12577 probe).
        await page.evaluate(() => window.__marioTest.teleport(42, 13))
        await page.waitForTimeout(300)
    }

    // Pin 1 — the lift: the col-39 koopa spawns ON its deck ([38,40,9], row 9 —
    // y = 9*16 - 24 = 120), not at ground level over the pit (y = 184), and it
    // is still alive a moment later: before the lift it fell through the pit on
    // its activation frame and was gone before the player could read it.
    await toChain()
    let lifted = false
    try { await page.waitForFunction(() => { const k = window.__marioTest.enemies().find((e) => e.type === 'koopa' && e.col >= 37 && e.col <= 41); return !!k && k.y < 150 }, null, { timeout: 6000 }); lifted = true } catch { /* never woke, or fell */ }
    r.check('[spawnlift 1-3] the col-39 koopa spawns on its chain deck, not through the pit', lifted, `lifted=${lifted}`)

    // Pin 2 — the lift on the goomba's deck, and the walk-off law it must not
    // break: the col-33 goomba stands up ON [31,33,9] (row 9 — y = 9*16 - 16 =
    // 128, not the ground-line 192 over the pit), then walks off the deck's left
    // edge and the pit takes it. Goombas walk off ledges in the original (so do
    // green koopas and buzzy beetles — only the red koopa turns at an edge, and
    // this clone fields none), so the lift is a spawn surface, not a cage: a
    // goomba trapped on the deck fails the second wait, and a lift that never
    // fired fails the first.
    await toChain()
    let stood = false, walkedOff = false
    try {
        await page.waitForFunction(() => window.__marioTest.enemies().some((e) => e.type === 'goomba' && e.col >= 30 && e.col <= 35 && e.y < 150), null, { timeout: 6000 })
        stood = true
        await page.waitForFunction(() => !window.__marioTest.enemies().some((e) => e.type === 'goomba' && e.col >= 30 && e.col <= 35), null, { timeout: 12000 })
        walkedOff = true
    } catch { /* never stood on the deck, or never left it */ }
    r.check('[spawnlift 1-3] the lifted goomba stands on its deck, then walks off into the pit (law unchanged)', stood && walkedOff, `stood=${stood} walkedOff=${walkedOff}`)
}

// ---- #9943 platforms bullet (moving half): the 1-3 lift ferry ----
// Pit [30,40]'s mid-chain segment is a ferry: a 3-tile BRICK deck at row 7 whose
// left column ping-pongs cols 34..36 (covering 34..38) at 0.5 px/tick. Laws the
// pins hold: the deck patrols its corridor and turns at the ends; Mario lands on
// it only while falling and is carried by its dx (glued to a moving deck); rising
// from below passes through — the deck is one-way, never a head bump; and the
// trail coin {36,4} rides the deck at a fixed offset, keeping the coin trail a
// true route hint for a moving landing.
{
    const toAthletic = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(1))
        await page.waitForTimeout(200)
    }
    const lifts = () => page.evaluate(() => window.__marioTest.lifts())
    const st = () => page.evaluate(() => window.__marioTest.getState())

    // Pin 1 — the patrol law: exactly one lift, row 7, 3 tiles wide; its left
    // column stays inside [34,36] and turns at both ends. Sampled across ~3 s —
    // longer than the 2.1 s round trip — so the turns cannot hide between samples.
    await toAthletic()
    const L0 = await lifts()
    const samples = []
    for (let i = 0; i < 26; i++) { samples.push((await lifts())[0]); await page.waitForTimeout(100) }
    const minCol = Math.min(...samples.map(s => s.col)), maxCol = Math.max(...samples.map(s => s.col))
    const flips = samples.filter((s, i) => i > 0 && s.dir !== samples[i - 1].dir).length
    r.check('[lift 1-3] the deck patrols cols 34..36 at row 7 and turns at the ends',
        L0.length === 1 && L0[0].r === 7 && L0[0].w === 3 &&
        minCol >= 33.99 && maxCol <= 36.01 && maxCol - minCol > 1.5 && flips >= 1,
        `n=${L0.length} r=${L0[0]?.r} w=${L0[0]?.w} cols=[${minCol.toFixed(2)},${maxCol.toFixed(2)}] flips=${flips}`)

    // Pin 2 — landing + carry: drop onto the deck from row 3; the feet pin to the
    // deck top (row 7 => y+h = 112) and Mario's x then tracks the deck's net
    // displacement — a rider never slides against a moving deck. No keys held:
    // the only force on him is the carry.
    await toAthletic()
    const lc = (await lifts())[0].col
    await page.evaluate((c) => window.__marioTest.teleport(c, 3), Math.round(lc) + 1)
    let landed = true
    try { await page.waitForFunction(() => { const s = window.__marioTest.getState(); return s.y + s.h === 112 }, null, { timeout: 4000 }) } catch { landed = false }
    const a = landed ? { x: (await st()).x, lc: (await lifts())[0].col } : null
    await page.waitForTimeout(800)
    const b = await st()
    const bl = (await lifts())[0]
    const carried = a ? Math.abs((b.x - a.x) - (bl.col - a.lc) * 16) <= 3 : false
    r.check('[lift 1-3] Mario lands on the deck and is carried by its dx',
        landed && b.y + b.h === 112 && carried,
        `landed=${landed} feet=${b.y + b.h} dx_mario=${a ? b.x - a.x : '?'} dx_deck=${a ? ((bl.col - a.lc) * 16).toFixed(1) : '?'}`)

    // Pin 3 — the one-way law: rising from below passes through. Mario jumps off
    // the [38,40,9] ledge (col 38) once the deck is at its east end, so the deck
    // overlaps his column for the whole rise; his feet must get clearly above the
    // deck top (112). A solid deck would bump his head at its underside and the
    // apex could never clear 112 — the pass-through is the law's proof.
    // Staging note (#12577): the ledge now has an occupant — the lifted col-39
    // koopa stands on [38,40,9] instead of falling through the pit, one tile
    // from where this pin lands. Put it down with a point-blank fireball on the
    // FIRST frame after the teleport: a settle before the throw lets the koopa
    // reach Mario first, and hurt() strips fire to small — the flame never
    // fires, the koopa stays alive, and it kills the staging Mario once the
    // invuln blink ends (measured, #12577 probe). A flipped koopa is
    // collisionless, so the ledge is clear and the one-way law below is what
    // stays under test.
    await toAthletic()
    await page.evaluate(() => window.__marioTest.setPower('fire'))
    await page.evaluate(() => window.__marioTest.teleport(38, 9))
    await page.evaluate(() => window.__marioTest.throwFire())
    try { await page.waitForFunction(() => window.__marioTest.enemies().every((e) => e.type !== 'koopa' || e.col < 37 || e.col > 41 || e.flip), null, { timeout: 4000 }) } catch { /* the fire never reached: the pin reports it */ }
    await page.waitForTimeout(200)   // settle: the jump latch needs a grounded frame
    try { await page.waitForFunction(() => window.__marioTest.lifts()[0].col >= 35.7, null, { timeout: 6000 }) } catch { /* patrol never reached the end: the pin reports it */ }
    await page.keyboard.press('Space')
    let apex = 9999
    for (let i = 0; i < 30; i++) { const s = await st(); apex = Math.min(apex, s.y + s.h); await page.waitForTimeout(30) }
    r.check('[lift 1-3] rising passes through the deck (one-way, no head bump)',
        apex <= 108 && (await st()).state === 'play',
        `apexFeet=${apex} (deck top 112) state=${(await st()).state}`)

    // Pin 4 — the coin rides: the trail coin over the segment keeps a fixed
    // offset from its deck while the deck patrols (the route hint stays true).
    await toAthletic()
    const C0 = await page.evaluate(() => window.__marioTest.liftCoins())
    const lA = (await lifts())[0]
    await page.waitForTimeout(700)
    const C1 = await page.evaluate(() => window.__marioTest.liftCoins())
    const lB = (await lifts())[0]
    const off0 = C0.length ? C0[0].col - lA.col : NaN
    const off1 = C1.length ? C1[0].col - lB.col : NaN
    r.check('[lift 1-3] the trail coin rides its deck at a fixed offset',
        C0.length === 1 && C1.length === 1 && !C1[0].taken &&
        Math.abs(off0 - off1) < 0.05 && Math.abs(lB.col - lA.col) > 0.2,
        `offs=[${off0.toFixed(2)},${off1.toFixed(2)}] deckMoved=${Math.abs(lB.col - lA.col).toFixed(2)}`)
}

// ---- #10113: the 1-4 entry maze — rooms connect on foot, the walkway is real ----
// The maze cut cols 0-52 into three rooms with doorway dividers (solid rows 3-9
// under the brick ceiling, open rows 10-12 at the ground). Laws the pins hold:
// every door is a ground-level walk-through (the slab above has no headroom, so
// it is never a climb); room 1 -> room 2 -> room 3 -> the approach all connect
// on foot with real keys; and room 3's high walkway (row 10, cols 44-47) is a
// standable floor a running tap jump mounts from the cols 39-41 run-up — at row
// 9 the tap-jump rise (~68px) is a 2px knife-edge over the lava, at row 10 every
// tap from 39/40/41 lands on the deck and a held jump flies over to safe ground.
{
    const toCastle = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(2))
        await page.waitForTimeout(200)
    }
    const cellAt = (c, rr) => page.evaluate(([c, rr]) => window.__marioTest.cell(c, rr), [c, rr])
    const solidT = (t) => t > 0 && t !== 7 && t !== 9   // levelcheck's own solid law
    const st = () => page.evaluate(() => window.__marioTest.getState())

    // Pin 1 — the door geometry: D1 18, D2 38, D3 52 are one slab from the ceiling
    // to row 9, open at rows 10-12, ground at 13 — a door, never a climb.
    await toCastle()
    let doorsSolid = true, doorsOpen = true
    for (const c of [18, 38, 52]) {
        for (let rr = 3; rr <= 9; rr++) if (!solidT(await cellAt(c, rr))) doorsSolid = false
        for (let rr = 10; rr <= 12; rr++) if ((await cellAt(c, rr)) !== 0) doorsOpen = false
        if ((await cellAt(c, 13)) !== 1) doorsOpen = false
    }
    r.check('[maze 1-4] the three doors are slabs over ground-level openings',
        doorsSolid && doorsOpen, `D1/D2/D3 rows 3-9 solid=${doorsSolid} rows 10-13 open+ground=${doorsOpen}`)

    // Pin 2 — the walkway geometry: row 10 cols 43-47 solid brick, rows 8-9 open
    // above it (big Mario's headroom on the deck), and the cols 39-42 run-up open
    // at deck height (the tap-jump approach clears the lava's west lip). The deck
    // must start at col 43: an edge closer than two columns to the run-up gets
    // head-bumped mid-rise (collideX tests the body's whole height).
    await toCastle()
    let walkSolid = true
    for (let c = 43; c <= 47; c++) if (!solidT(await cellAt(c, 10))) walkSolid = false
    let headOpen = true
    for (let c = 43; c <= 47; c++) for (let rr = 8; rr <= 9; rr++) if ((await cellAt(c, rr)) !== 0) headOpen = false
    let runOpen = true
    for (let c = 39; c <= 42; c++) for (let rr = 10; rr <= 12; rr++) if ((await cellAt(c, rr)) !== 0) runOpen = false
    r.check('[maze 1-4] the walkway is brick at row 10 with headroom and a clear run-up',
        walkSolid && headOpen && runOpen, `walkway solid=${walkSolid} headroom=${headOpen} run-up=${runOpen}`)

    // Pin 3 — room 1 -> room 2 on foot: walk through D1 (big, so the room-1 goomba
    // cannot kill the probe; the door is the thing under test, not the fight).
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(15, 13))
    await page.keyboard.down('ArrowRight')
    let crossed1 = true
    try { await page.waitForFunction(() => window.__marioTest.getState().col >= 19, null, { timeout: 5000 }) } catch { crossed1 = false }
    await page.keyboard.up('ArrowRight')
    await page.waitForTimeout(300)
    {
        const s = await st()
        r.check('[maze 1-4] room 1 connects to room 2 through D1 on foot',
            crossed1 && s.state === 'play' && s.lives === 3 && s.col >= 19,
            `col=${s.col} state=${s.state} lives=${s.lives}`)
    }

    // Pin 4 — room 2 -> room 3 on foot: through D2 (teleport east of the col-31
    // firebar, west of the door; big absorbs the wandering koopa).
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(36, 13))
    await page.keyboard.down('ArrowRight')
    let crossed2 = true
    try { await page.waitForFunction(() => window.__marioTest.getState().col >= 39, null, { timeout: 5000 }) } catch { crossed2 = false }
    await page.keyboard.up('ArrowRight')
    await page.waitForTimeout(300)
    {
        const s = await st()
        r.check('[maze 1-4] room 2 connects to room 3 through D2 on foot',
            crossed2 && s.state === 'play' && s.lives === 3 && s.col >= 39,
            `col=${s.col} state=${s.state} lives=${s.lives}`)
    }

    // Pin 5 — room 3 -> the approach on foot: through D3 (east of the wall-50 hop;
    // big, so a koopa wandering out of the firebar country cannot kill the probe).
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(51, 13))
    await page.keyboard.down('ArrowRight')
    let crossed3 = true
    try { await page.waitForFunction(() => window.__marioTest.getState().col >= 53, null, { timeout: 5000 }) } catch { crossed3 = false }
    await page.keyboard.up('ArrowRight')
    await page.waitForTimeout(300)
    {
        const s = await st()
        r.check('[maze 1-4] room 3 connects to the approach through D3 on foot',
            crossed3 && s.state === 'play' && s.lives === 3 && s.col >= 53,
            `col=${s.col} state=${s.state} lives=${s.lives}`)
    }

    // Pin 6 — the high route is real: the walkway stands (feet pin to row 10's top,
    // y+h = 160) and a running tap jump mounts it — run from col 39, tap on crossing
    // x=652 (two columns of runway behind, vx ~3.0 ahead), land mid-deck. The tap is
    // dispatched in-page on an 8ms poll (the listeners live on window) so there is no
    // CDP round-trip to race: a held jump would fly clean over the deck to the safe
    // ground at 48-49, and at row 9 the same tap is a 2px knife-edge over the lava.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(45, 10))
    await page.waitForTimeout(250)
    {
        const s = await st()
        r.check('[maze 1-4] the walkway is a standable floor (feet at row 10 top)',
            s.state === 'play' && s.y + s.h === 160, `feet=${s.y + s.h} state=${s.state}`)
    }
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(39, 13))
    await page.waitForTimeout(200)   // settle: the jump latch needs a grounded frame
    await page.keyboard.down('ArrowRight')
    const tapX = await page.evaluate(() => new Promise((resolve) => {
        const T = window.__marioTest
        const iv = setInterval(() => {
            const s = T.getState()
            if (s.state !== 'play') { clearInterval(iv); return resolve(-2) }
            if (s.x >= 652 && s.onGround) {
                clearInterval(iv)
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', cancelable: true }))
                window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', cancelable: true }))
                return resolve(s.x)
            }
            if (s.x > 671) { clearInterval(iv); return resolve(-1) }   // ran past the lip: no jump
        }, 8)
    }))
    let mounted = true
    try {
        await page.waitForFunction(() => {
            const s = window.__marioTest.getState()
            return s.onGround && s.y + s.h === 160 && s.col >= 43 && s.col <= 47
        }, null, { timeout: 3000 })
    } catch { mounted = false }
    await page.keyboard.up('ArrowRight')
    {
        const s = await st()
        r.check('[maze 1-4] a running tap jump from the run-up mounts the walkway',
            tapX >= 0 && mounted && s.state === 'play' && s.col >= 43 && s.col <= 47,
            `tapX=${tapX} mounted=${mounted} col=${s.col} feet=${s.y + s.h} state=${s.state}`)
    }
}

// ---- #10133: the 1-4 warp zone — the marked pipe warps to the vault and back ----
// Laws the pins hold: the pipe stands exactly on vaultCol (rows 11-12, open above,
// ground below) clear of the lava pool and both firebar sweeps, and the return
// pocket at col 75 is open ground; a real Down press on the pipe descends into the
// VAULT (a detour room); the vault pays (a punched ?-block adds a coin and turns
// to USED); walking east to the exit pipe warps home to 1-4 at col 75 with power
// and lives kept; and a Down press anywhere else warps nothing — the trigger is
// the pipe, not a global crouch.
{
    const toCastle = async () => {
        await fresh()
        await page.evaluate(() => window.__marioTest.start())
        await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
        await page.evaluate(() => window.__marioTest.gotoLevel(2))
        await page.waitForTimeout(200)
    }
    const cellAt = (c, rr) => page.evaluate(([c, rr]) => window.__marioTest.cell(c, rr), [c, rr])
    const st = () => page.evaluate(() => window.__marioTest.getState())

    // Pin 1 — the geometry: PIPE at (71..72, 11..12) on ground, rows 9-10 open
    // above (the stand law), lava [66,70] still a hole west of it, and the col-75
    // return pocket open at rows 9-12 over ground. The pipe must sit exactly on
    // vaultCol: the entry trigger is positional, so a pipe off the declared column
    // is a dead warp.
    await toCastle()
    const info = await page.evaluate(() => window.__marioTest.levelInfo())
    let pipeOk = info.vaultCol === 71
    for (const c of [71, 72]) for (const rr of [11, 12]) if ((await cellAt(c, rr)) !== 6) pipeOk = false
    for (const c of [71, 72]) for (const rr of [9, 10]) if ((await cellAt(c, rr)) !== 0) pipeOk = false
    for (const c of [71, 72]) if ((await cellAt(c, 13)) !== 1) pipeOk = false
    let lavaOk = true
    for (let c = 66; c <= 70; c++) if ((await cellAt(c, 13)) !== 0) lavaOk = false
    let pocketOk = (await cellAt(75, 13)) === 1
    for (let rr = 9; rr <= 12; rr++) if ((await cellAt(75, rr)) !== 0) pocketOk = false
    r.check('[warp 1-4] the marked pipe stands at cols 71-72 over ground, clear of the lava',
        pipeOk && lavaOk && pocketOk,
        `vaultCol=${info.vaultCol} pipe=${pipeOk} lavaHole=${lavaOk} pocket75=${pocketOk}`)

    // Pin 2 — the real descent: big Mario (the maze law — a wandering foe costs
    // size, not the pin), settled on the pipe top, a real ArrowDown. The warp is
    // 34 ticks of descent, then the VAULT loads as a detour room.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(71, 11))
    await page.waitForTimeout(250)
    await page.keyboard.down('ArrowDown')
    let descended = true
    try {
        await page.waitForFunction(() => window.__marioTest.getState().level === 'VAULT', null, { timeout: 8000 })
    } catch { descended = false }
    await page.keyboard.up('ArrowDown')
    await page.waitForTimeout(300)
    {
        const s = await st()
        const detour = await page.evaluate(() => window.__marioTest.isDetour())
        r.check('[warp 1-4] pressing down on the marked pipe warps into the vault',
            descended && s.level === 'VAULT' && s.state === 'play' && detour && s.lives === 3,
            `level=${s.level} state=${s.state} detour=${detour} lives=${s.lives}`)
    }

    // Pin 3 — the vault pays: the punched ?-block at (4,9) adds a coin and turns
    // to USED (BONUS's law, in the castle's room). The star leg's punch pattern:
    // teleport under the block, settle for the jump latch, press Space.
    await toCastle()
    await page.evaluate(() => window.__marioTest.enterVault())
    await page.waitForFunction(() => window.__marioTest.getState().level === 'VAULT', null, { timeout: 8000 })
    await page.waitForTimeout(200)
    {
        const before = (await st()).coins
        await page.evaluate(() => window.__marioTest.teleport(4, 13))
        await page.waitForTimeout(200)
        await page.keyboard.press('Space')
        let paid = true
        try {
            await page.waitForFunction(() => window.__marioTest.cell(4, 9) === 5, null, { timeout: 4000 })
        } catch { paid = false }
        const after = await st()
        r.check('[warp 1-4] the vault pays: a punched ?-block adds a coin',
            paid && after.coins === before + 1 && after.lives === 3,
            `paid=${paid} coins ${before}->${after.coins}`)
    }

    // Pin 4 — the way home: walk east to the exit pipe; completeLevel routes the
    // detour back — warpUp lands Mario on the open pocket at col 75, power kept.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.enterVault())
    await page.waitForFunction(() => window.__marioTest.getState().level === 'VAULT', null, { timeout: 8000 })
    await page.waitForTimeout(200)
    await page.keyboard.down('ArrowRight')
    let homed = true
    try {
        await page.waitForFunction(() => {
            const s = window.__marioTest.getState()
            return s.level === '1-4' && s.state === 'play' && s.onGround && s.col >= 74 && s.col <= 77
        }, null, { timeout: 12000 })
    } catch { homed = false }
    await page.keyboard.up('ArrowRight')
    await page.waitForTimeout(300)
    {
        const s = await st()
        r.check('[warp 1-4] walking to the exit pipe warps home to 1-4 at col 75',
            homed && s.level === '1-4' && s.state === 'play' && s.col >= 74 && s.col <= 77 &&
            s.onGround && s.power === 'big' && s.lives === 3,
            `level=${s.level} col=${s.col} power=${s.power} lives=${s.lives} onGround=${s.onGround}`)
    }

    // Pin 5 — the negative control: a Down press on open ground west of the lava
    // warps nothing. The trigger is the pipe's column, not a global crouch.
    await toCastle()
    await page.evaluate(() => window.__marioTest.setPower('big'))
    await page.evaluate(() => window.__marioTest.teleport(65, 13))
    await page.waitForTimeout(250)
    await page.keyboard.down('ArrowDown')
    await page.waitForTimeout(400)
    await page.keyboard.up('ArrowDown')
    {
        const s = await st()
        r.check('[warp 1-4] a down press off the pipe warps nothing',
            s.level === '1-4' && s.state === 'play' && s.lives === 3,
            `level=${s.level} state=${s.state} lives=${s.lives}`)
    }
}

await page.screenshot({ path: 'scripts/.shots/mariocheck.png' }).catch(() => {})
r.exit(browser)
