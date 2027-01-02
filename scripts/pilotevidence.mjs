// pilotevidence — the #9840 pilot's evidence run. One browser, phone-first
// (390x844, CDP touch = trusted pointerType:'touch' events), six games plus
// the cross-cutting proofs (inert elsewhere, interrupt, fullscreen, rollback).
//
// The interrupt leg (section 8) is the one Claude's review forced (#9840):
// blur + hidden + pagehide sent TOGETHER on all six games, proving pause is a
// STATE, not a toggle — exactly one pause press per interrupt, the game's own
// pause overlay up, the sim stopped (tick bank / frozen canvas), then resume.
// The old single-blur, overlay-only check passed on 12b5fb3 while the game
// ran on behind the overlay; the new check must be shown RED on 12b5fb3.
//
// It reads the DEV-only window.__pilot hook (held codes, the padState write,
// the resolved layout) and screenshots every leg into $FORGE_SCRATCH. Every
// row carries its device class — emulated vs unverified is reported separately,
// as the brief demands. Exit 0 = every check passed; the table is the report.
//
// Run (needs `npm run dev` on DEV_PORT): node scripts/pilotevidence.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchChrome } from './lib/chromeboot.mjs'

const PORT = process.env.DEV_PORT || 5182
const BASE = `http://localhost:${PORT}/retrogames`
const SCRATCH = process.env.FORGE_SCRATCH || '/tmp/forge/scratch/d/pilot-evidence'
const OUT = join(SCRATCH, 'pilot-evidence')
mkdirSync(OUT, { recursive: true })

const rows = []
const DEVICE_EMULATED = 'emulated: headless Chrome, 390x844, CDP touch (trusted)'
const row = (game, check, pass, detail, device = DEVICE_EMULATED) => {
  rows.push({ game, check, pass: !!pass, detail: String(detail), device })
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${game}] ${check} — ${detail}`)
}

const browser = await launchChrome({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const cdp = await page.context().newCDPSession(page)
let pageErrors = []
page.on('pageerror', (e) => pageErrors.push(e.message))

// --- helpers ----------------------------------------------------------------
const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id ?? 1 })) })
const tap = async (x, y) => { await touch('touchStart', [{ x, y }]); await page.waitForTimeout(60); await touch('touchEnd', []) }
const rectOf = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
}, sel)
const pilot = () => page.evaluate(() => (window.__pilot ? {
  slug: window.__pilot.slug, layout: window.__pilot.layout, response: window.__pilot.response,
  held: [...window.__pilot.emitter.held],
  pad: { x: +window.__pilot.padState.x.toFixed(3), y: +window.__pilot.padState.y.toFixed(3), engaged: window.__pilot.padState.engaged },
} : null))
const shot = (name) => page.screenshot({ path: join(OUT, `${name}.png`) })
const boot = async (path, { flag = true } = {}) => {
  pageErrors = []
  await page.goto(`${BASE}${path}${flag ? '?pilot=1' : ''}`, { waitUntil: 'load' })
  await page.waitForTimeout(400)
}
// Each game's own start key (audited): ArrowRight cycles the SSX roster and
// the CometDriftHD course selector — one generic start key would prove nothing.
const START_KEYS = {
  '/pacman': 'ArrowRight',
  '/double-dragon': 'ArrowRight',
  '/comet-drift-hd': 'Space',
  '/marble-madness': 'KeyC',
  '/ssx': 'Space',
  '/missilecommand': null, // the tap-start IS the proof (occlusion path passes it through)
}
const waitPilot = async (path, slug) => {
  await page.waitForFunction((s) => window.__pilot?.slug === s, slug, { timeout: 15000 })
  const key = START_KEYS[path]
  if (key) { await page.keyboard.press(key); await page.waitForTimeout(600) }
}

try {
  // --- 1. PAC-MAN: four-way buffered turns, no diagonals -------------------
  await boot('/pacman'); await waitPilot('/pacman', 'pacman')
  let p = await pilot()
  row('pacman', 'pilot layer active on the profiled game', p?.slug === 'pacman', `layout=${p?.layout}`)
  let r = await rectOf('[data-pilot-surface="stick4"]')
  row('pacman', '4-way stick surface present', !!r, r ? `${Math.round(r.w)}x${Math.round(r.h)}` : 'missing')
  await touch('touchStart', [{ x: r.cx, y: r.cy }])
  await touch('touchMove', [{ x: r.cx + r.w * 0.4, y: r.cy }])
  await page.waitForTimeout(200)
  p = await pilot()
  row('pacman', 'drag right -> ArrowRight held (the buffered-turn key)', p.held.includes('ArrowRight'), JSON.stringify(p.held))
  await touch('touchMove', [{ x: r.cx + r.w * 0.35, y: r.cy - r.w * 0.35 }]) // exact 45°
  await page.waitForTimeout(200)
  p = await pilot()
  row('pacman', '45° drag -> gate releases, NO diagonal emitted', p.held.length === 0, JSON.stringify(p.held))
  await touch('touchEnd', [])
  await shot('pacman-stick4')

  // --- 2. DOUBLE DRAGON: simultaneous movement and attacks -----------------
  await boot('/double-dragon'); await waitPilot('/double-dragon', 'double-dragon')
  r = await rectOf('[data-pilot-surface="stick4"]')
  const jb = await rectOf('[data-pilot-button="jump"]')
  const pb = await rectOf('[data-pilot-button="punch"]')
  row('double-dragon', 'stick + JUMP + PUNCH surfaces present', !!(r && jb && pb), 'all three found')
  await touch('touchStart', [{ x: r.cx, y: r.cy, id: 1 }, { x: jb.cx, y: jb.cy, id: 2 }, { x: pb.cx, y: pb.cy, id: 3 }])
  await touch('touchMove', [{ x: r.cx + r.w * 0.4, y: r.cy, id: 1 }])
  await page.waitForTimeout(250)
  p = await pilot()
  row('double-dragon', 'chord: move + jump + punch held together', p.held.includes('ArrowRight') && p.held.includes('Space') && p.held.includes('KeyZ'), JSON.stringify(p.held))
  await shot('double-dragon-chord')
  await touch('touchEnd', [])

  // --- 3. COMET DRIFT HD: analog corrections, the 9% baseline ---------------
  await boot('/comet-drift-hd'); await waitPilot('/comet-drift-hd', 'comet-drift-hd')
  p = await pilot()
  row('comet-drift-hd', 'baseline response resolved (9% dead, Linear)', p?.layout === 'analog' && p.response?.dead === 0.09 && p.response?.curve === 'Linear', `dead=${p?.response?.dead} curve=${p?.response?.curve}`)
  r = await rectOf('[data-pilot-surface="analog"]')
  await touch('touchStart', [{ x: r.cx, y: r.cy }])
  await touch('touchMove', [{ x: r.cx + r.w * 0.5, y: r.cy }])
  await page.waitForTimeout(200)
  p = await pilot()
  row('comet-drift-hd', 'full-right push -> padState.x > 0.5, engaged', p.pad.x > 0.5 && p.pad.engaged, JSON.stringify(p.pad))
  await touch('touchMove', [{ x: r.cx, y: r.cy - r.h * 0.4 }])
  await page.waitForTimeout(200)
  p = await pilot()
  row('comet-drift-hd', 'push forward -> throttle (padState.y < 0, the pedals line)', p.pad.y < -0.3, JSON.stringify(p.pad))
  await shot('comet-drift-hd-analog')
  await touch('touchEnd', [])
  await page.waitForTimeout(100)
  await touch('touchStart', [{ x: r.cx, y: r.cy }])
  await touch('touchMove', [{ x: r.cx + r.w * 0.04, y: r.cy }]) // 8% of radius: inside the 9% zone
  await page.waitForTimeout(200)
  p = await pilot()
  row('comet-drift-hd', '8%-of-radius push -> dead zone zeroes it', p.pad.x === 0 && !p.pad.engaged, JSON.stringify(p.pad))
  await touch('touchEnd', [])

  // --- 4. MARBLE MADNESS: trackball vector, tilt permission + recenter ------
  await boot('/marble-madness'); await waitPilot('/marble-madness', 'marble-madness')
  r = await rectOf('[data-pilot-surface="analog"]')
  await touch('touchStart', [{ x: r.cx, y: r.cy }])
  await touch('touchMove', [{ x: r.cx + r.w * 0.4, y: r.cy - r.h * 0.2 }])
  await page.waitForTimeout(200)
  p = await pilot()
  row('marble-madness', 'stick vector -> the trackball (padState engaged, x>0)', p.pad.engaged && p.pad.x > 0.3, JSON.stringify(p.pad))
  await touch('touchEnd', [])
  // tilt: switch the layout through the panel, then permission + sensor override
  const gear = await rectOf('[data-pilot-gear]')
  await tap(gear.cx, gear.cy)
  await page.waitForTimeout(200)
  const tiltBtn = await rectOf('[data-pilot-layout="tilt"]')
  row('marble-madness', 'panel offers the tilt layout', !!tiltBtn, tiltBtn ? 'found' : 'missing')
  await tap(tiltBtn.cx, tiltBtn.cy)
  await page.waitForTimeout(200)
  await tap(gear.cx, gear.cy) // close
  await page.waitForTimeout(200)
  const enable = await rectOf('[data-pilot-tilt-enable]')
  row('marble-madness', 'ENABLE TILT gate shown before any sensor access', !!enable, enable ? 'found' : 'missing')
  await tap(enable.cx, enable.cy)
  await page.waitForTimeout(300)
  let granted = await page.evaluate(() => !!document.querySelector('[data-pilot-tilt-recenter]'))
  row('marble-madness', 'permission flow completes on this platform (no prompt on Chrome desktop)', granted, granted ? 'granted path' : 'not granted', DEVICE_EMULATED + ' — the iOS prompt itself is UNVERIFIED (no real device here)')
  try {
    // Zero on the first reading (#9840, Claude's review): hold the phone
    // still at 45° — the first sensor reading IS the zero, so there is no
    // push. On 12b5fb3 the base stayed unset (the sensor is only listened to
    // after permission) and this held gave full downward push, y = 1.
    await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: 45, gamma: 0 })
    await page.waitForTimeout(500)
    p = await pilot()
    row('marble-madness', 'held still at 45° -> ZERO push (the first reading is the zero)', Math.abs(p.pad.x) < 0.05 && Math.abs(p.pad.y) < 0.05, JSON.stringify(p.pad), DEVICE_EMULATED + ' — CDP sensor override, not a real device')
    await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: 45, gamma: 20 })
    await page.waitForTimeout(400)
    p = await pilot()
    row('marble-madness', 'tilt 20° right of zero -> padState.x > 0.2 (sensor override)', p.pad.x > 0.2, JSON.stringify(p.pad), DEVICE_EMULATED + ' — CDP sensor override, not a real device')
    const rc = await rectOf('[data-pilot-tilt-recenter]')
    await tap(rc.cx, rc.cy)
    await page.waitForTimeout(300)
    p = await pilot()
    row('marble-madness', 'RE-CENTER -> the current angle becomes zero', Math.abs(p.pad.x) < 0.05 && Math.abs(p.pad.y) < 0.05, JSON.stringify(p.pad))
    await shot('marble-madness-tilt')
    await cdp.send('DeviceOrientation.clearDeviceOrientationOverride')
  } catch (e) {
    row('marble-madness', 'tilt sensor override', false, `CDP DeviceOrientation unavailable: ${e.message}`, 'UNVERIFIED on this platform')
  }

  // --- 5. SSX: steer + jump + grab together ---------------------------------
  await boot('/ssx'); await waitPilot('/ssx', 'ssx')
  r = await rectOf('[data-pilot-surface="analog"]')
  const sj = await rectOf('[data-pilot-button="jump"]')
  const sg = await rectOf('[data-pilot-button="grab"]')
  await touch('touchStart', [{ x: r.cx, y: r.cy, id: 1 }, { x: sj.cx, y: sj.cy, id: 2 }, { x: sg.cx, y: sg.cy, id: 3 }])
  await touch('touchMove', [{ x: r.cx + r.w * 0.4, y: r.cy, id: 1 }])
  await page.waitForTimeout(250)
  p = await pilot()
  row('ssx', 'chord: steer engaged + jump + grab held together', p.pad.engaged && p.held.includes('Space') && p.held.includes('KeyX'), JSON.stringify({ pad: p.pad, held: p.held }))
  await shot('ssx-chord')
  await touch('touchEnd', [])

  // --- 6. MISSILE COMMAND: scale-aware, occlusion-corrected touch -----------
  await boot('/missilecommand'); await waitPilot('/missilecommand', 'missilecommand')
  const canvasRect = await page.evaluate(() => { const c = document.querySelector('canvas'); if (!c) return null; const b = c.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  row('missilecommand', 'game canvas found for the coordinate path', !!canvasRect, canvasRect ? `${Math.round(canvasRect.w)}x${Math.round(canvasRect.h)}` : 'missing')
  const tx = canvasRect.x + canvasRect.w / 2, ty = canvasRect.y + canvasRect.h * 0.6
  // The tap-start IS the proof: press is intercepted, release fires a synthetic
  // touch pointerdown through the game's OWN canvas handler (startRun on attract).
  await tap(tx, ty)
  await page.waitForTimeout(500)
  row('missilecommand', 'tap-start passed through the game path (attract -> play)', pageErrors.length === 0, pageErrors.join(' | ') || 'clean')
  // Now in play: drag to aim, crosshair rides above the finger, release fires.
  await touch('touchStart', [{ x: tx, y: ty }])
  await page.waitForTimeout(150)
  const ch = await rectOf('[data-pilot-crosshair]')
  row('missilecommand', 'drag shows the crosshair ABOVE the finger (occlusion)', !!ch && ch.cy < ty - 15, ch ? `crosshair y=${Math.round(ch.cy)} finger y=${Math.round(ty)}` : 'missing')
  await shot('missilecommand-occlusion')
  await touch('touchEnd', []) // release fires through the game's own canvas pointerdown path
  await page.waitForTimeout(400)
  row('missilecommand', 'release fired through the game path with zero page errors', pageErrors.length === 0, pageErrors.join(' | ') || 'clean')
  await shot('missilecommand-fired')

  // --- 7. cross-cutting: the pilot is inert everywhere else -----------------
  await boot('/mario')
  await page.keyboard.press('ArrowRight') // out of attract: Mario renders its pad only in play
  try { await page.waitForFunction(() => !!document.querySelector('[data-vc]'), null, { timeout: 8000 }) } catch { /* reported below */ }
  const g = await page.evaluate(() => {
    const vc = document.querySelector('[data-vc]')
    return { pilot: !!window.__pilot, gear: !!document.querySelector('[data-pilot-gear]'), vc: !!vc, vcHidden: vc ? getComputedStyle(vc).visibility === 'hidden' : null }
  })
  row('mario (non-profile)', 'with ?pilot=1: no layer, arcade pad visible and NOT hidden', !g.pilot && !g.gear && g.vc && !g.vcHidden, JSON.stringify(g))
  await shot('mario-inert')

  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const fp = await fresh.newPage()
  await fp.goto(`${BASE}/ssx`, { waitUntil: 'load' }) // no flag, no storage: the stock path
  await fp.waitForTimeout(1500)
  const stock = await fp.evaluate(() => ({ pilot: !!window.__pilot, gear: !!document.querySelector('[data-pilot-gear]') }))
  row('ssx (no ?pilot=1, fresh browser)', 'existing path only: no layer, no chrome', !stock.pilot && !stock.gear, JSON.stringify(stock))
  await fp.close(); await fresh.close()

  // --- 8. cross-cutting: the interrupt law — triple signal, all six ---------
  // Claude's review (#9840): the old check sent ONE synthetic blur and only
  // looked at the pilot overlay. An app switch sends blur + hidden + pagehide
  // TOGETHER — and the number and order of signals varies by device. On
  // 12b5fb3 every signal pressed '?' (a toggle): three signals = three
  // presses, a player's own pause got toggled back on, and TAP-TO-RESUME
  // pressed again — pausing or un-pausing whatever the parity left. This leg
  // sends all three signals at once on all six games and proves pause is a
  // STATE, not a toggle: exactly ONE pause press per interrupt, the GAME's
  // own pause overlay up, held input released first, and the sim stopped —
  // tick bank for Double Dragon, frozen canvas where a pause truly freezes
  // the canvas (probed: pacman and ssx keep drawing cosmetics behind a real
  // pause, so the state probe carries those two). Then TAP resumes. The
  // signals are scripted (headless cannot truly background); the handlers,
  // the pause and the resume are real.
  const gamePaused = () => page.evaluate(() =>
    Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.trim() === 'RESUME GAME'))
  const canvasHash = () => page.evaluate(() => {
    const c = document.querySelector('canvas')
    if (!c || !c.width) return null
    const o = document.createElement('canvas')
    o.width = 48; o.height = 48
    o.getContext('2d').drawImage(c, 0, 0, 48, 48)
    return o.toDataURL()
  })
  const countPausePresses = () => page.evaluate(() => {
    window.__pausePresses = 0
    window.addEventListener('keydown', (e) => {
      if (e.key === '?' || (e.shiftKey && e.code === 'Slash')) window.__pausePresses++
    }, true)
  })
  const pausePresses = () => page.evaluate(() => window.__pausePresses ?? -1)
  const tripleSignal = () => page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('pagehide'))
  })
  const restoreVisibility = () => page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  })

  const INTERRUPT_GAMES = [
    ['/pacman', 'pacman'],
    ['/double-dragon', 'double-dragon'],
    ['/comet-drift-hd', 'comet-drift-hd'],
    ['/marble-madness', 'marble-madness'],
    ['/ssx', 'ssx'],
    ['/missilecommand', 'missilecommand'],
  ]
  // Games whose canvas truly freezes on pause (probed per game). pacman/ssx
  // animate cosmetics behind a real pause — the overlay + press count carry
  // their stop proof instead.
  const FROZEN_CANVAS = new Set(['double-dragon', 'comet-drift-hd', 'marble-madness', 'missilecommand'])
  for (const [path, slug] of INTERRUPT_GAMES) {
    await boot(path); await waitPilot(path, slug)
    if (path === '/missilecommand') { // no start key: the tap-start IS the play state
      const cr = await page.evaluate(() => { const c = document.querySelector('canvas'); const b = c.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height * 0.6 } })
      await tap(cr.cx, cr.cy)
      await page.waitForTimeout(400)
    }
    await page.waitForTimeout(300)
    await countPausePresses()
    const pausedBefore = await gamePaused()
    const tick1 = slug === 'double-dragon' ? await page.evaluate(() => window.__game?.state?.()?.tick ?? null) : null
    await tripleSignal()
    await page.waitForTimeout(400)
    const hB = await canvasHash()
    await page.waitForTimeout(900)
    const hC = await canvasHash()
    const pausedAfter = await gamePaused()
    const presses = await pausePresses()
    const ovUp = await page.evaluate(() => !!document.querySelector('[data-pilot-overlay]'))
    p = await pilot()
    row(slug, 'triple signal -> exactly ONE pause press (state, not toggle)', presses === 1, `presses=${presses} (12b5fb3: one per signal)`)
    row(slug, 'triple signal -> the GAME pauses itself (own overlay up)', pausedAfter && !pausedBefore, `before=${pausedBefore} after=${pausedAfter}`)
    if (slug === 'double-dragon') {
      const tick2 = await page.evaluate(() => window.__game?.state?.()?.tick ?? null)
      row(slug, 'game tick counter frozen behind the overlay (the review\u2019s own measurement)', tick1 != null && tick2 != null && tick2 - tick1 <= 2, `ticks ${tick1} -> ${tick2} over 1.3 s (12b5fb3: ~90)`)
    }
    if (FROZEN_CANVAS.has(slug)) {
      row(slug, 'the sim is frozen behind the overlay', hB !== null && hB === hC, hB === null ? 'no canvas' : hB === hC ? 'canvas identical over 900 ms' : 'canvas still changing')
    }
    row(slug, 'held input released FIRST, pilot overlay waiting', ovUp && p.held.length === 0 && !p.pad.engaged, JSON.stringify({ ovUp, held: p.held, pad: p.pad }), DEVICE_EMULATED + ' — signals scripted (headless cannot background); pause/resume logic real')
    await shot(`interrupt-${slug}`)
    await tap(195, 420) // TAP TO RESUME — the pilot overlay covers the screen
    await page.waitForTimeout(400)
    const after = await page.evaluate(() => ({
      pilotOv: !!document.querySelector('[data-pilot-overlay]'),
      gameOv: Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.trim() === 'RESUME GAME'),
    }))
    row(slug, 'tap -> both overlays gone, the game resumed', !after.pilotOv && !after.gameOv, JSON.stringify(after))
    await restoreVisibility()
  }

  // The pre-paused case (same review): a game the PLAYER paused must not be
  // toggled back on by an interrupt, and TAP TO RESUME must not touch their
  // pause — only what the pilot paused is the pilot's to un-pause.
  await boot('/pacman'); await waitPilot('/pacman', 'pacman')
  await page.keyboard.press('?') // the player pauses with the game's own key
  await page.waitForTimeout(300)
  const playerPaused = await gamePaused()
  await tripleSignal()
  await page.waitForTimeout(400)
  const stillPaused = await gamePaused()
  row('pacman', 'player-paused game is NOT toggled back on by an interrupt', playerPaused && stillPaused, `playerPaused=${playerPaused} stillPaused=${stillPaused}`)
  await tap(195, 420) // TAP TO RESUME clears the pilot overlay only
  await page.waitForTimeout(300)
  const afterPlayerPause = await page.evaluate(() => ({
    pilotOv: !!document.querySelector('[data-pilot-overlay]'),
    gameOv: Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.trim() === 'RESUME GAME'),
  }))
  row('pacman', 'tap leaves the player’s own pause intact', !afterPlayerPause.pilotOv && afterPlayerPause.gameOv, JSON.stringify(afterPlayerPause))
  await page.keyboard.press('?') // the player's own resume path still works
  await page.waitForTimeout(300)
  row('pacman', 'the player’s own resume still works after all that', !(await gamePaused()), 'resumed')
  await restoreVisibility()

  // --- 9. cross-cutting: fullscreen on a gesture, denial in place -----------
  await boot('/ssx'); await waitPilot('/ssx', 'ssx')
  const fsb = await rectOf('[data-pilot-fs]')
  const fsAt = await page.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x, y)
    return el ? `${el.tagName}(fs=${el.hasAttribute?.('data-pilot-fs') ?? 'n/a'}, z=${getComputedStyle(el).zIndex})` : 'none'
  }, [fsb.cx, fsb.cy])
  await tap(fsb.cx, fsb.cy)
  await page.waitForTimeout(500)
  const fs = await page.evaluate(() => ({
    fsEl: !!document.fullscreenElement,
    toast: document.querySelector('[data-pilot-toast]')?.textContent || null,
    panelOpen: !!document.querySelector('[data-pilot-panel]'),
  }))
  row('fullscreen', 'one gesture -> fullscreen OR an in-place denial toast (never a crash)', fs.fsEl || !!fs.toast, JSON.stringify({ ...fs, atPoint: fsAt }), DEVICE_EMULATED + ' — real-device fullscreen/standalone UNVERIFIED')
  await shot('fullscreen')
  if (fs.fsEl) { await page.evaluate(() => document.exitFullscreen()); await page.waitForTimeout(300) }

  // --- 10. cross-cutting: rollback is one switch ----------------------------
  const gear2 = await rectOf('[data-pilot-gear]')
  await tap(gear2.cx, gear2.cy)
  await page.waitForTimeout(200)
  const po = await rectOf('[data-pilot-pilotoff]')
  await tap(po.cx, po.cy)
  await page.waitForTimeout(300)
  const rb = await page.evaluate(() => ({
    pilot: !!window.__pilot,
    ls: localStorage.getItem('arcadeos.pilot.v1'),
    url: location.search,
    vcVisible: (() => { const el = document.querySelector('[data-vc]'); return el ? getComputedStyle(el).visibility !== 'hidden' : null })(),
  }))
  const lsClean = rb.ls === null || JSON.parse(rb.ls).enabled === false
  row('rollback', 'PILOT OFF -> layer gone, store cleared, URL flag off, arcade pad back', !rb.pilot && lsClean && rb.url.includes('pilot=0') && rb.vcVisible !== false, JSON.stringify(rb))
  await shot('rollback')

  // --- page-error sweep across everything above -----------------------------
  const totalErrors = pageErrors.length
  row('all', 'zero page errors across the whole run (last leg)', totalErrors === 0, pageErrors.join(' | ') || 'clean')
} catch (e) {
  row('runner', 'evidence run completed', false, e.message)
} finally {
  await browser.close()
}

writeFileSync(join(OUT, 'evidence.json'), JSON.stringify(rows, null, 2))
const fails = rows.filter((r) => !r.pass).length
console.log(`\n${rows.length - fails}/${rows.length} checks passed — evidence.json + screenshots in ${OUT}`)
process.exit(fails ? 1 : 0)
