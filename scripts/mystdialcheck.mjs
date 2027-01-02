// mystdialcheck — #13408: the iron safe's dials must answer EVERY click.
//
// The safe dial button used to set the dial from the stale React HUD snapshot
// (v: (Number(hud.dial[i]) + 1) % 10). hud.dial only updates on the next render,
// so two clicks inside one frame read the same stale digit and dispatched the
// same v; the reducer SET the dial to it, the second click was dropped, and a
// lagging HUD could even turn the dial backwards — the round-#44 scout's "dials
// took input that never landed" watch item. The fix passes no v, so the reducer
// increments the LIVE digit (the law the sphere/star/wheel/markers buttons
// already ride). This pin drives the REAL button: N synchronous clicks on one
// dial must advance it by exactly N. It fails on the old button (N clicks moved
// it by 1) and passes on the new.
// Needs `npm run dev` running (MYST_URL / DEV_PORT override the URL).

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.MYST_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/myst`
const r = new Report('mystdialcheck')
const browser = await launch({ headless: true })

try {
  const page = await openGame(browser, { url: URL, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  const state = () => page.evaluate(() => { const s = window.__mystTest.state(); return { node: s.node, panelOpen: s.panelOpen, safeDial: s.safeDial } })
  // The safe panel's three dial buttons are the only single-digit buttons in it.
  const dialBtns = () => page.evaluate(() => [...document.querySelectorAll('.myst-panel button')].filter((b) => /^\d$/.test(b.textContent.trim())))

  // The opening book act owns the world (#11978) and dispatch refuses clicks
  // while it runs; fresh() resets to the bookless state so the cabin safe is
  // reachable, then goto/click walk to it by the DEV hooks.
  await page.evaluate(() => window.__mystTest.fresh(42))
  await page.evaluate(() => window.__mystTest.goto('cabin'))
  await page.evaluate(() => window.__mystTest.click('safe'))
  await page.waitForFunction(() => window.__mystTest.state().panelOpen === 'safe' && document.querySelectorAll('.myst-panel button').length > 0, { timeout: 8000 })

  r.check('the cabin safe opens its panel', (await state()).panelOpen === 'safe')
  r.check('the safe shows three dial buttons', (await dialBtns()).length === 3)

  // N synchronous clicks on dial 0 — no render between them, so the button's
  // closure reads one HUD. The dial must advance by exactly N (live increment).
  const N = 3
  const burst = await page.evaluate((n) => {
    const b = [...document.querySelectorAll('.myst-panel button')].filter((x) => /^\d$/.test(x.textContent.trim()))[0]
    const before = window.__mystTest.state().safeDial
    for (let k = 0; k < n; k++) b.click()
    return { before, after: window.__mystTest.state().safeDial }
  }, N)
  const step = ((Number(burst.after[0]) - Number(burst.before[0])) + 10) % 10
  r.check(`${N} rapid clicks on dial 0 advance it by ${N}`, step === N, `${burst.before} -> ${burst.after} (step ${step})`)

  // One click still turns a dial one notch — the normal case is unchanged, and
  // dial 1 is independent of the dial 0 burst.
  const single = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.myst-panel button')].filter((x) => /^\d$/.test(x.textContent.trim()))[1]
    const before = window.__mystTest.state().safeDial
    b.click()
    return { before, after: window.__mystTest.state().safeDial }
  })
  const singleStep = ((Number(single.after[1]) - Number(single.before[1])) + 10) % 10
  r.check('one click on dial 1 advances it by one', singleStep === 1, `${single.before} -> ${single.after}`)
} catch (e) {
  r.check('the run completed without throwing', false, e && e.message ? e.message : String(e))
}

r.exit(browser)
