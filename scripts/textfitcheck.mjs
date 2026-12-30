// textfitcheck — the #1099 regression gate: no help, title or caption text
// may overflow the viewport, get clipped, or cover the chrome / pad / credits
// badge on ANY game or demo.
//
//   npm run textfitcheck            (needs `npm run dev`, or TEXTFIT_URL)
//
// Three layers:
//   1. BOOTS  — the shared machinery exists: src/utils/textFit.js (packPages,
//               unit-tested in-process), PauseOverlay wired to it with a
//               thumb-sized pager + pinned RESUME, credits.js caption-fit.
//   2. RULES  — every registry game and every demo, at phone-portrait
//               (390x844), phone-landscape (844x390) and desktop (1280x800):
//               attract/title text sits inside the viewport and clear of the
//               pad and corner chrome; the help overlay (if the title mounts
//               one) reports fit=single|paged and its body never scrolls past
//               its box; on paged help the pager walks to the last page and
//               back with every page inside the box; demo captions stay inside
//               the viewport and out from under the BUILT BY badge, and the
//               credits card fits. DOS/IF emulator arms are skipped (their
//               text is the emulator's own, covered by doscheck).
//   3. WIN    — at least one title genuinely pages on a landscape phone and
//               the walk flips it (the mechanism is exercised, not just present).
//
// Proven-fail (ran by hand, restore after): replace the packPages call in
// src/components/PauseOverlay.jsx with `const g = [heights.map((_, i) => i)]`
// -> every landscape game with long controls goes red (clipped body).

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { relayNoise } from './lib/harness.mjs'
import { packPages } from '../src/utils/textFit.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
await import('playwright-core').catch(() => {
    console.error('playwright-core is not installed. Run `npm install` first.')
    process.exit(1)
})

const PORT = process.env.DEV_PORT || '5173'
const BASE = process.env.TEXTFIT_URL || `http://localhost:${PORT}/retrogames`
// TEXTFIT_ONLY=path[,path…] runs a subset (game routes by path w/o leading /
// OR by registry dir name, case-insensitive; demos by name) so a single-title
// fix can be verified in seconds instead of replaying all ~74 games x 3 viewports.
// The coverage + WIN gates are about the whole sweep, so they are skipped while
// filtered. #12563: the filter used to be a case-sensitive exact path match —
// TEXTFIT_ONLY=GrindCity matched NOTHING (the route is /grind-city) and the
// "green" run was 33 static gates over an empty sweep, a false pass that hid a
// deterministic clip for a whole QA cycle. An empty match set now exits 1 loud.
const ONLY = (process.env.TEXTFIT_ONLY || '').split(',').map((s) => s.trim().replace(/^\//, '')).filter(Boolean)
const onlyLower = ONLY.map((s) => s.toLowerCase())

const VIEWPORTS = [
    { name: 'phone-portrait', width: 390, height: 844 },
    { name: 'phone-landscape', width: 844, height: 390 },
    { name: 'desktop', width: 1280, height: 800 },
]

const DEMOS = readdirSync(resolve(ROOT, 'public/demos'))
    .filter((f) => f.endsWith('.html') && f !== 'index.html')
    .map((f) => f.replace(/\.html$/, ''))
    .filter((d) => !ONLY.length || onlyLower.includes(d.toLowerCase()))

const results = []
const ok = (name, pass, detail) => {
    results.push({ name, pass, detail })
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

// ---- static layer -----------------------------------------------------------

const util = readFileSync(resolve(ROOT, 'src/utils/textFit.js'), 'utf8')
ok('textFit.js exists and exports packPages', /export const packPages/.test(util))
const P = packPages([100, 100, 100], 210, 10)
ok('packPages: 3x100 into 210(+gap10) => 2 pages', JSON.stringify(P) === '[[0,1],[2]]', JSON.stringify(P))
ok('packPages: everything fits => single page', JSON.stringify(packPages([50, 40], 400, 8)) === '[[0,1]]')
ok('packPages: block taller than avail claims its own page', JSON.stringify(packPages([500, 10], 100, 0)) === '[[0],[1]]')
ok('packPages: empty input => no pages', packPages([], 100, 8).length === 0)
// #4964 item 5 — `together` ranges: a section joins the current page when it
// still fits, else takes a page of its own; one taller than avail can never
// fit, so greedy splits it.
ok('packPages: together-range that fits moves whole onto one page',
    JSON.stringify(packPages([100, 30, 30, 30, 40], 120, 8, [{ from: 1, to: 3 }])) === '[[0],[1,2,3],[4]]',
    JSON.stringify(packPages([100, 30, 30, 30, 40], 120, 8, [{ from: 1, to: 3 }])))
ok('packPages: together-range takes its own page when the join would overflow',
    JSON.stringify(packPages([70, 30, 30, 60], 120, 8, [{ from: 1, to: 2 }])) === '[[0],[1,2],[3]]',
    JSON.stringify(packPages([70, 30, 30, 60], 120, 8, [{ from: 1, to: 2 }])))
ok('packPages: together-range taller than avail splits greedily (#1099 kept)',
    JSON.stringify(packPages([100, 100, 100, 100], 120, 8, [{ from: 0, to: 2 }])) === '[[0],[1],[2],[3]]',
    JSON.stringify(packPages([100, 100, 100, 100], 120, 8, [{ from: 0, to: 2 }])))
ok('packPages: oversized block still claims its own page beside a whole range',
    JSON.stringify(packPages([500, 10, 10], 100, 0, [{ from: 1, to: 2 }])) === '[[0],[1,2]]',
    JSON.stringify(packPages([500, 10, 10], 100, 0, [{ from: 1, to: 2 }])))
ok('packPages: together-range joins the current page when it still fits',
    JSON.stringify(packPages([20, 30, 30, 16], 120, 8, [{ from: 1, to: 2 }])) === '[[0,1,2,3]]',
    JSON.stringify(packPages([20, 30, 30, 16], 120, 8, [{ from: 1, to: 2 }])))
ok('packPages: together-range never overflows the page it joins (#1099 kept)',
    JSON.stringify(packPages([60, 20, 20, 10], 100, 5, [{ from: 1, to: 2 }])) === '[[0],[1,2,3]]',
    JSON.stringify(packPages([60, 20, 20, 10], 100, 5, [{ from: 1, to: 2 }])))

const po = readFileSync(resolve(ROOT, 'src/components/PauseOverlay.jsx'), 'utf8')
ok('PauseOverlay packs via the shared util', /packPages\(/.test(po) && /from '\.\.\/utils\/textFit'/.test(po))
ok('PauseOverlay reports fit mode', /data-help-fit=\{/.test(po))
ok('PauseOverlay pager: prev/next + page counter + 44px targets',
    /data-help-prev=""/.test(po) && /data-help-next=""/.test(po) &&
    /data-help-page=\{/.test(po) && /min-h-\[44px\]/.test(po))
ok('PauseOverlay keeps RESUME pinned outside the pages',
    /RESUME GAME/.test(po) && po.indexOf('data-help-body') < po.indexOf('RESUME GAME'))
// #4964 item 5 — the CONTROLS section packs as one atomic range, tagged for
// the mirror-measured gate below.
ok('PauseOverlay packs the CONTROLS section as one atomic range (#4964.5)',
    /data-ctl="head"/.test(po) && /data-ctl="row"/.test(po) && /data-ctl="end"/.test(po) &&
    /packPages\(heights, avail, 8, together\)/.test(po) &&
    /b\.key === 'ch'/.test(po) && /b\.key === 'cq'/.test(po))

const cj = readFileSync(resolve(ROOT, 'public/demos/credits.js'), 'utf8')
ok('credits.js reserves the badge column (#1078 kept)', /function reserveCaption\(\)/.test(cj) && /maxWidth/.test(cj))
ok('credits.js caption-fit: tighten then clamp (#1099)',
    /fontSize = fs \+ 'px'/.test(cj) && /webkitLineClamp = String\(lines\)/.test(cj))

// titles that used to stack rule-walls now narrate in ONE caption line: the
// shared AttractMessage cycling slot, or (MagicCarpet, #2568/#4516) its own
// attract.js caption line. Either mechanism counts; a <br> rule-wall never does.
const captionMech = /import AttractMessage|import \{ attractCaption/
for (const g of ['MagicCarpet', 'CivilizationV']) {
    const src = readFileSync(resolve(ROOT, `src/games/${g}/index.jsx`), 'utf8')
    ok(`${g}: attract narrates in one caption line, no rule-wall`,
        captionMech.test(src) && !/<br\s*\/>/.test(src))
}

// #2187: fire-crew/metroid/robot-lab attract copy sat over the RotateHint
// card's dismiss button at CI font widths (the sweep's chrome rule). The
// #1748 fix — hide centered attract copy while data-rotate-hint is published
// — must stay wired on the titles that went red (#5010 added blob-battle,
// whose "TAP CPU · ARROWS PICK THE OPPONENT" line covered the dismiss button
// at phone-portrait; #8316 added blue-blur/era-hop/big-loop/save-the-families/
// crater-hop/autobattle, whose centered PRESS-ANY-KEY copy did the same).
const rh = readFileSync(resolve(ROOT, 'src/components/useRotateHint.js'), 'utf8')
ok('the #1748 hide-hook exists', /export function useRotateHint/.test(rh))
for (const g of ['FireCrew', 'MetroidLite', 'RobotLab', 'BlobBattle',
    'BlueBlur', 'EraHop', 'BigLoop', 'SaveTheFamilies', 'CraterHop', 'Autobattle']) {
    const src = readFileSync(resolve(ROOT, `src/games/${g}/index.jsx`), 'utf8')
    ok(`${g}: attract copy steps aside for the rotate hint (#2187)`,
        /useRotateHint/.test(src) && /!rotHint/.test(src))
}

// #5012: /bards-tale @phone-landscape reported `ARFI MAGIC ARROW over chrome
// button` — the attract screen's opacity-0 play-HUD wrapper hid the action bar
// from the eye but not from hit-testing (invisible buttons swallowed taps meant
// for the chrome stack, and the audit read the hidden children as live text).
// Two wiring laws: the HUD mounts only for play, and on short viewports the
// action grid docks below the chrome stack instead of centring into it.
const btSrc = readFileSync(resolve(ROOT, 'src/games/BardsTale/index.jsx'), 'utf8')
ok("bards-tale: play HUD mounts only for play (#5012)", /\{play && \(/.test(btSrc))
ok('bards-tale: short viewport docks the action grid below the chrome (#5012)',
    /innerHeight <= 480/.test(btSrc) && /top-\[7\.25rem\]/.test(btSrc))

// ---- games list ------------------------------------------------------------

const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
const imports = [...reg.matchAll(/import\s+(\w+)\s+from\s+'\.\.\/games\/(\w+)'/g)]
    .map(([, comp, dir]) => [comp, dir])
    .concat([...reg.matchAll(/import\s*\{([^}]+)\}\s*from\s*'\.\.\/games\/(\w+)'/g)]
        .flatMap(([, names, dir]) => names.split(',').map((n) => [n.trim().split(/\s+as\s+/).pop(), dir])))
    // #5009: `lazy(() => import('../games/X'))` is the third shape a route
    // component takes — BRITANNIA (an emulator arm) rides it, so the
    // component->dir map must know that shape or the emulator filter misses
    // it and the sweep tries to fit-test an emulator shell.
    .concat([...reg.matchAll(/const\s+(\w+)\s*=\s*lazy\(\(\)\s*=>\s*import\('\.\.\/games\/(\w+)'\)\)/g)]
        .map(([, comp, dir]) => [comp, dir]))
const compDir = Object.fromEntries(imports)
const emuDirs = new Set(
    readdirSync(resolve(ROOT, 'src/games')).filter((d) => {
        const p = resolve(ROOT, `src/games/${d}/index.jsx`)
        if (!existsSync(p)) return false
        const s = readFileSync(p, 'utf8')
        return /\.jsdos|ifvms|zvm|DosGame|bundleUrl|js-dos|storyFile|\.z3|zorkvm/i.test(s)
    }),
)
// #5009: parse the registry structurally. Every GAMES entry is a `    {`
// object whose keys sit at the 8-space key position; pad blocks, comments and
// flags may sit between `path:` and `component:` with no bound, and the Ultima
// arms quote their path with double quotes. The old proximity regex
// (`component:` within 400 chars of `path:`) silently skipped 40 titles whose
// entries carry a pad/comment block and never matched the Ultima paths at all
// — 50 of 90 titles swept, the other half never checked at any viewport.
const body = reg.slice(reg.indexOf('export const GAMES = ['))
const cuts = [...body.matchAll(/^ {4}\{$/gm)].map((m) => m.index).concat(body.length)
const entries = []
for (let i = 0; i < cuts.length - 1; i++) {
    const chunk = body.slice(cuts[i], cuts[i + 1])
    const path = (chunk.match(/^ {8}path:\s*['"]([^'"]+)['"]/m) || [])[1]
    const comp = (chunk.match(/^ {8}component:\s*(\w+)/m) || [])[1]
    if (path && comp) entries.push({ path, dir: compDir[comp] || comp })
}
const games = entries
    .filter((g) => !emuDirs.has(g.dir))
    .filter((g) => !ONLY.length || onlyLower.includes(g.path.replace(/^\//, '').toLowerCase()) || onlyLower.includes(String(g.dir).toLowerCase()))

// #12563 — a filter that matches nothing must die loud, never read as a pass.
if (ONLY.length && !games.length && !DEMOS.length) {
    console.error(`TEXTFIT_ONLY="${process.env.TEXTFIT_ONLY}" matched no game route, registry dir or demo — ` +
        `the sweep would be empty and an empty sweep once read as green (#12563). ` +
        `Match the registry path (e.g. grind-city) or the games/ dir name (e.g. GrindCity), case-insensitive.`)
    process.exit(1)
}

// The gate is exact now, not a floor: every registry path is either swept or
// a declared emulator arm. A proximity-style parse that drops titles fails
// here instead of silently shrinking the sweep (#5009).
if (!ONLY.length) {
    const pathKeys = (reg.match(/^ {8}path:\s*['"]/gm) || []).length
    const emuEntries = entries.filter((g) => emuDirs.has(g.dir)).length
    ok('sweep covers every non-emulator title',
        games.length === pathKeys - emuEntries && games.length >= 60,
        `${games.length} games (${emuDirs.size} emulator arms skipped, ${pathKeys} registry paths)`)
}

// ---- browser layer ----------------------------------------------------------

const FIT_AUDIT = () => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const R = (el) => el.getBoundingClientRect()
    const vis = (el) => {
        const s = getComputedStyle(el)
        const r = R(el)
        return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 &&
            r.width > 2 && r.height > 2
    }
    const clip = { out: [], cover: [] }
    // Only controls the player can actually see/press count as covered —
    // the pad's full-screen invisible catchers (stick layers) must not
    // produce false positives.
    const pads = [...document.querySelectorAll('[data-vc="dpad"], [data-vc="diag"], [data-vc="fixedstick"], [data-vc] button')].filter(vis).map(R)
    // Corner chrome (#437) is DESIGNED to float over game art on wide screens;
    // it only becomes a fit problem on phones, where a centered title spans
    // behind both buttons. Enforce the chrome rule on phones only.
    const phone = Math.max(window.innerWidth, window.innerHeight) < 1000
    const chrome = phone
        ? [...document.querySelectorAll('[data-nav], [data-feedback="open"]')].filter(vis).map(R)
        : []
    const covBy = (r, p) => {
        const w = Math.min(r.right, p.right) - Math.max(r.left, p.left)
        const h = Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top)
        return w > 0 && h > 0 ? w * h : 0
    }
    for (const el of document.querySelectorAll('div,p,h1,h2,li,span,button')) {
        if (el.closest('[data-vc],[data-nav],[data-feedback],[data-help-fit]')) continue
        const t = (el.textContent || '').trim()
        if (t.length < 16 || t.length > 400) continue
        if (el.children.length && el.tagName !== 'P') continue
        if (!vis(el)) continue
        const r = R(el)
        if (r.top < -2 || r.left < -2 || r.bottom > vh + 2 || r.right > vw + 2) {
            clip.out.push(`${t.slice(0, 40)}@${Math.round(r.top)}..${Math.round(r.bottom)}`)
            continue
        }
        for (const p of pads) {
            const area = (p.right - p.left) * (p.bottom - p.top)
            if (covBy(r, p) > 0.6 * area) {
                clip.cover.push(`${t.slice(0, 40)} over pad control`)
                break
            }
        }
        for (const p of chrome) {
            const area = (p.right - p.left) * (p.bottom - p.top)
            if (covBy(r, p) > 0.5 * area) {
                clip.cover.push(`${t.slice(0, 40)} over chrome button`)
                break
            }
        }
    }
    let help = null
    const root = document.querySelector('[data-help-fit]')
    if (root && vis(root)) {
        const body = root.querySelector('[data-help-body]')
        const br = R(body)
        // #9529: scrollHeight > clientHeight alone is no longer a clip — an
        // oversized page MARKS itself scrollable (overflow-y auto/scroll) and
        // every pixel stays reachable. Unreachable text is the #1099 law.
        const scrollable = /auto|scroll/.test(getComputedStyle(body).overflowY)
        help = {
            fit: root.getAttribute('data-help-fit'),
            clipped: (body.scrollHeight > body.clientHeight + 2 && !scrollable) ||
                br.top < -2 || br.bottom > vh + 2 || br.left < -2 || br.right > vw + 2,
            pages: root.querySelectorAll('[data-help-pager]').length ? root.querySelector('[data-help-page]').getAttribute('data-help-page') : null,
            resume: (() => {
                const r = [...root.querySelectorAll('button')].find((b) => /RESUME/.test(b.textContent || ''))
                return r ? R(r).bottom <= vh + 2 && R(r).top >= -2 : false
            })(),
        }
    }
    return { clip, help, vw, vh }
}

// #4964 item 5 — read the help sheet's CONTROLS section: how tall it is in the
// mirror (against the body's available height, same formula measure() uses) and
// how many of its rows landed on the page currently shown. The mirror is the
// body's previous sibling and always renders every block, which is what makes
// the section height measurable while paging hides most of it.
const HELP_CTL_AUDIT = () => {
    const root = document.querySelector('[data-help-fit]')
    const body = root && root.querySelector('[data-help-body]')
    const mirror = body && body.previousElementSibling
    const rowsShown = body ? body.querySelectorAll('[data-ctl="row"]').length : 0
    if (!mirror) return { totalRows: 0, fits: true, rows: rowsShown }
    const kids = [...mirror.children]
    const hi = kids.findIndex((el) => el.getAttribute('data-ctl') === 'head')
    const ei = kids.findIndex((el) => el.getAttribute('data-ctl') === 'end')
    if (hi < 0 || ei < hi) return { totalRows: 0, fits: true, rows: rowsShown }
    let h = 0
    for (let i = hi; i <= ei; i++) h += kids[i].getBoundingClientRect().height + (i > hi ? 8 : 0)
    return {
        totalRows: kids.filter((el) => el.getAttribute('data-ctl') === 'row').length,
        fits: h <= body.clientHeight - 12,
        rows: rowsShown,
    }
}

// #9529 — per-page reachability of the CURRENT help page. The #1099 law is
// "no text unreachable": a page taller than the body must mark itself
// scrollable AND the scroll must actually move (probe it), or its bottom
// pixels are clipped. Pages that fit are never clipped.
const HELP_PAGE_AUDIT = () => {
    const root = document.querySelector('[data-help-fit]')
    const body = root && root.querySelector('[data-help-body]')
    if (!body) return null
    const scrollable = /auto|scroll/.test(getComputedStyle(body).overflowY)
    const overflows = body.scrollHeight > body.clientHeight + 2
    let unreachable = false
    if (scrollable && overflows) {
        const before = body.scrollTop
        body.scrollTop = body.scrollHeight
        unreachable = !(body.scrollTop > before)
        body.scrollTop = before
    }
    const pageEl = root.querySelector('[data-help-page]')
    return {
        page: pageEl ? pageEl.getAttribute('data-help-page') : null,
        clipped: (overflows && !scrollable) || unreachable,
    }
}

// ---- in-play leg (#5078) ----------------------------------------------------
// The sweep above reads attract screens; THE BARD'S TALE's crowding lived
// mid-run — its party bar sat in the band the pad clusters own (portrait
// buried heroes 1–3 under the dpad, landscape 1–2 and 6, desktop hero 1:
// this title mounts the pad at every size). Drive into play on touch
// contexts and replay the geometry law against LIVE controls: every game
// HUD block inside the viewport, no HUD text leaf >10% over a pad (or over
// the corner chrome on phones, same phone-only chrome rule as FIT_AUDIT),
// and all six hero cells still readable (≥52px — the readout is the game).
const INPLAY_LAWS = () => {
    const vw = window.innerWidth, vh = window.innerHeight
    const phoneMode = Math.max(vw, vh) < 1000
    const R = (el) => el.getBoundingClientRect()
    const vis = (el) => {
        const s = getComputedStyle(el)
        const r = R(el)
        return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && r.width > 2 && r.height > 2
    }
    const obstacles = [...document.querySelectorAll('[data-vc="dpad"], [data-vc="dpadgate"], [data-vc="diag"], [data-vc="fixedstick"], [data-vc] button, [data-nav], [data-watch-toggle]')]
        .filter((el) => vis(el) && !el.closest('[data-hud]'))
        .map((el) => ({ r: R(el), pad: el.hasAttribute('data-vc') }))
        .filter((o) => o.pad || phoneMode)
        .map((o) => o.r)
    const cov = (a, p) => {
        const w = Math.min(a.right, p.right) - Math.max(a.left, p.left)
        const h = Math.min(a.bottom, p.bottom) - Math.max(a.top, p.top)
        return w > 0 && h > 0 ? w * h : 0
    }
    const bad = []
    for (const el of document.querySelectorAll('[data-hud]')) {
        if (!vis(el)) continue
        const k = el.getAttribute('data-hud')
        if (k === 'toast') continue // transient message text, not a docked block
        const r = R(el)
        if (r.top < -2 || r.left < -2 || r.bottom > vh + 2 || r.right > vw + 2) bad.push(`${k} outside viewport`)
        for (const lf of [...el.querySelectorAll('*')].filter((c) => !c.querySelector('*') && (c.textContent || '').trim().length > 0)) {
            const lr = R(lf)
            const la = (lr.right - lr.left) * (lr.bottom - lr.top)
            if (la <= 0) continue
            if (obstacles.some((p) => cov(lr, p) > 0.1 * la)) {
                bad.push(`${k} "${(lf.textContent || '').trim().slice(0, 14)}" over a control`)
                break
            }
        }
    }
    const bar = document.querySelector('[data-hud="party"]')
    const cells = bar ? [...bar.children].map((c) => Math.round(R(c).width)) : []
    // top-docked: never stretch to the bottom band again (top+bottom both set
    // stretches the element — a dock regression looks like a full-screen bar).
    if (bar && R(bar).height > 90) bad.push(`party bar stretched ${Math.round(R(bar).height)}px`)
    return { bad, heroes: bar ? bar.children.length : 0, minCell: cells.length ? Math.min(...cells) : 0, obs: obstacles.length }
}

async function inPlayLeg(browser) {
    if (ONLY.length && !onlyLower.some((s) => s.includes('bards-tale'))) return
    for (const vp of VIEWPORTS) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: vp.name !== 'desktop' })
        const page = await ctx.newPage()
        const errs = []
        const onErr = (e) => { if (!relayNoise(e.text?.() || String(e), null)) errs.push(String(e).slice(0, 80)) }
        page.on('pageerror', onErr)
        try {
            await page.goto(`${BASE}/bards-tale`, { waitUntil: 'domcontentloaded', timeout: 20000 })
            await page.waitForFunction('!!window.__bardsTest', null, { timeout: 30000 })
            await page.evaluate(() => window.__bardsTest.start())
            await page.waitForTimeout(700)
            const r = await page.evaluate(INPLAY_LAWS)
            ok(`bards-tale in-play @${vp.name}: HUD clear of live pads/chrome`,
                r.bad.length === 0 && errs.length === 0,
                r.bad.concat(errs).slice(0, 3).join(' | ') || `minCell=${r.minCell}, ${r.obs} live controls`)
            ok(`bards-tale in-play @${vp.name}: six hero cells stay readable (#5078)`,
                r.heroes === 6 && r.minCell >= 52,
                `heroes=${r.heroes} minCell=${r.minCell}`)
        } catch (e) {
            ok(`bards-tale in-play @${vp.name}`, false, String(e).slice(0, 60))
        }
        page.off('pageerror', onErr)
        await ctx.close()
    }
}

async function auditView(pages) {
    const paged = []
    const ctlAudits = []
    for (const { page, vp } of pages) {
        for (const { path } of games) {
            const label = `${path} @${vp.name}`
            const localErrs = []
            const onErr = (e) => { if (!relayNoise(e.text?.() || String(e), null)) localErrs.push(String(e).slice(0, 80)) }
            page.on('pageerror', onErr)
            try {
                await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 20000 })
                await page.waitForSelector('canvas', { timeout: 5000 }).catch(() => {})
                await page.waitForTimeout(700)
                const a = await page.evaluate(FIT_AUDIT)
                let help = null
                // overlays mount only once play has begun: start first, then '?'
                await page.keyboard.press('Space').catch(() => {})
                await page.waitForTimeout(500)
                // #4984: the games' handler is `e.key === '?'` (or shift+'/');
                // press('Slash', {modifiers:['Shift']}) delivers key='/'
                // shift=false on this Chrome build, so the overlay never
                // opened and every help/ctl gate silently skipped. The key the
                // handler listens for is the CHARACTER — press it directly
                // (shot.mjs --steps already does).
                await page.keyboard.press('?').catch(() => {})
                await page.waitForTimeout(350)
                {
                    const b = await page.evaluate(FIT_AUDIT)
                    if (b.help) {
                        help = b.help
                        help.clipped = help.clipped || help.resume === false
                        // #4964 item 5 — walk the pages once and record how many
                        // control rows land on each: the CONTROLS section must
                        // stay whole on one page whenever it fits the body.
                        const firstCtl = await page.evaluate(HELP_CTL_AUDIT)
                        const perPage = [firstCtl.rows]
                        // #9529: walk EVERY page auditing reachability — page 1
                        // alone was the old coverage, and an oversized page
                        // (TIDAL RUSH's 1233px description) slipped through.
                        const pageAudits = []
                        const aud1 = await page.evaluate(HELP_PAGE_AUDIT)
                        if (aud1) pageAudits.push(aud1)
                        const total = parseInt((b.help.pages || '1/1').split('/')[1], 10)
                        for (let i = 1; i < total; i++) {
                            await page.click('[data-help-next]').catch(() => {})
                            await page.waitForTimeout(120)
                            perPage.push((await page.evaluate(HELP_CTL_AUDIT)).rows)
                            const aud = await page.evaluate(HELP_PAGE_AUDIT)
                            if (aud) pageAudits.push(aud)
                        }
                        ctlAudits.push({ label, ...firstCtl, perPage })
                        const badPages = pageAudits.filter((p) => p.clipped)
                        ok(`${label}: help pages all reachable (#9529)`,
                            badPages.length === 0,
                            badPages.map((p) => `page ${p.page} clipped`).join(', ') ||
                            `${pageAudits.length} walked`)
                        if (b.help.fit === 'paged') {
                            paged.push({ label })
                            await page.click('[data-help-prev]').catch(() => {})
                        }
                    }
                }
                // #4984: the games' handler is `e.key === '?'` (or shift+'/');
                // press('Slash', {modifiers:['Shift']}) delivers key='/'
                // shift=false on this Chrome build, so the overlay never
                // opened and every help/ctl gate silently skipped. The key the
                // handler listens for is the CHARACTER — press it directly
                // (shot.mjs --steps already does).
                await page.keyboard.press('?').catch(() => {})
                const badHelp = help && help.clipped
                ok(`${label}: text fits viewport, clear of pad+chrome`,
                    a.clip.out.length === 0 && a.clip.cover.length === 0 && localErrs.length === 0 && !badHelp,
                    a.clip.out.concat(a.clip.cover, localErrs).concat(badHelp ? ['HELP CLIPPED'] : []).slice(0, 4).join(' | '))
                if (help) ok(`${label}: help overlay ${help.fit}${help.fit === 'paged' ? ` (${help.pages})` : ''} fits`, !badHelp)
            } catch (e) {
                ok(`${label}: loads and fits`, false, String(e).slice(0, 60))
            } finally {
                page.off('pageerror', onErr)
            }
        }
    }
    // #4964 item 5 — the CONTROLS section whole-on-one-page law. A section
    // taller than the body can never fit any page (#1099), so splitting is the
    // only honest option there; the rows must still all land somewhere.
    for (const c of ctlAudits) {
        if (!c.totalRows) continue
        const sum = c.perPage.reduce((a, b) => a + b, 0)
        const pagesWith = c.perPage.filter((r) => r > 0).length
        if (c.fits) {
            ok(`${c.label}: CONTROLS section whole on one page (#4964.5)`,
                pagesWith === 1 && sum === c.totalRows,
                `rows/page ${c.perPage.join(',')} of ${c.totalRows}`)
        } else {
            ok(`${c.label}: CONTROLS section taller than the body — greedy split allowed, rows complete (#1099)`,
                sum === c.totalRows,
                `rows/page ${c.perPage.join(',')} of ${c.totalRows}`)
        }
    }
    return paged
}

// CI runners (ubuntu): sandbox off + bigger shm, or Chromium dies on startup
// before the CDP port opens (same args as launch() in lib/harness.mjs).
// #1748: boot through the chromeboot ladder (like shot.mjs/harness.mjs) — a
// raw headless spawn SIGABRTs on nodes without a GUI session (#1622), which
// hard-blocked this whole gate on those boxes.
import { launchChrome } from './lib/chromeboot.mjs'
let browser
try {
    browser = await launchChrome({ headless: true })
} catch (e) {
    console.error(`chromeboot exhausted — cannot boot headless Chrome: ${String(e).slice(0, 120)}`)
    process.exit(1)
}

let paged = []
let demoErrs = 0
try {
    const pages = []
    for (const vp of VIEWPORTS) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
        const page = await ctx.newPage()
        pages.push({ page, vp })
    }

    paged = await auditView(pages)

    if (!ONLY.length) {
        ok('WIN: at least one title pages on a landscape phone',
            paged.some((r) => r.label.includes('phone-landscape')),
            paged.map((r) => r.label).slice(0, 3).join(', ') || 'nothing paged anywhere')
    }

    await inPlayLeg(browser)

    for (const d of DEMOS) {
        const perView = await Promise.all(pages.map(async ({ page, vp }) => {
            const errs = []
            const onErr = (e) => { if (!relayNoise(e.text?.() || String(e), null)) errs.push(String(e).slice(0, 60)) }
            page.on('pageerror', onErr)
            try {
                await page.goto(`${BASE}/demos/${d}.html`, { waitUntil: 'domcontentloaded', timeout: 20000 })
                await page.waitForTimeout(800)
                const r = await page.evaluate(() => {
                    const hud = document.getElementById('hud')
                    const tag = document.getElementById('credits-tag')
                    const out = { vw: innerWidth, vh: innerHeight }
                    if (hud) {
                        const h = hud.getBoundingClientRect()
                        out.hudOut = h.top < -2 || h.left < -2 || h.bottom > innerHeight + 2 || h.right > innerWidth + 2
                        if (tag && hud.style.display !== 'none') {
                            const t = tag.getBoundingClientRect()
                            out.overlap = h.left < t.right - 1 && t.left < h.right - 1 && h.top < t.bottom - 1 && t.top < h.bottom - 1
                        }
                    }
                    if (tag) {
                        tag.click()
                        const card = document.getElementById('credits-card')
                        const open = card && card.classList.contains('open')
                        const box = open && card.querySelector('.cc-box')
                        if (open && box) {
                            const b = box.getBoundingClientRect()
                            out.cardOut = b.top < -2 || b.left < -2 || b.bottom > innerHeight + 2 || b.right > innerWidth + 2
                        }
                        card.click()
                    }
                    return out
                })
                return { vp: vp.name, r, errs }
            } finally {
                page.off('pageerror', onErr)
            }
        }))
        const bad = perView.filter(({ r, errs }) => r.hudOut || r.overlap || r.cardOut || errs.length)
        demoErrs += perView.reduce((a, p) => a + p.errs.length, 0)
        ok(`demo ${d}: caption inside viewport, clear of badge; card fits (3 viewports)`,
            bad.length === 0, bad.map((p) => `${p.vp}${p.r.hudOut ? ' HUD-OVERFLOW' : ''}${p.r.overlap ? ' BADGE-OVERLAP' : ''}${p.r.cardOut ? ' CARD-OVERFLOW' : ''}${p.errs.length ? ' errs' : ''}`).join(' | '))
    }
} finally {
    await browser.close().catch(() => {})
}

const failed = results.filter((r) => !r.pass)
console.log(`\ntextfitcheck: ${results.length - failed.length}/${results.length} gates green`)
process.exit(failed.length ? 1 : 0)
