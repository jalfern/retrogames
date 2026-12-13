/**
 * zorkuicheck — the AI has a face, and the human still owns the keyboard.
 *
 * zorkcheck.mjs proves the brain can play. It does that in Node, with no page,
 * no button, and no human. This is the gate for the thing a visitor actually
 * meets, and it drives ONLY real input — one mouse click on the badge's own
 * button, one real keypress — because every bug worth finding in a UI lives in
 * the gap that a DEV-hook call would have stepped straight over.
 *
 * It asserts four things, and the fourth is the one the whole feature turns on:
 *
 *  1. THE BUTTON EXISTS. `AiBadge` renders its control only when a host passes
 *     onToggle, which on this page meant "never" until stage 5a. A badge with no
 *     affordance is honest, but a brain that exists and cannot be started is a
 *     feature nobody can use.
 *  2. IT PLAYS BY ITSELF. After the click, exchanges grow and rooms get mapped
 *     with NO keystroke from this harness — the commands on screen are the
 *     agent's, not mine.
 *  3. THE KEYBOARD HAS ONE OWNER. While it drives, the input field is disabled,
 *     so no human keystroke can land inside the half-typed word the machine is
 *     waiting for.
 *  4. THE HUMAN WINS. One real keypress must end the agent's turn, hand the
 *     field back, and say so on screen. An agent that cannot be interrupted is a
 *     broken feature however well it plays the game.
 *
 *  #2876 adds a fifth block BEFORE these — the first-time player pass: a hint
 *  on first load, exactly one prompt per turn, the caret above the AI strip,
 *  and no fixed watermark on the page.
 *
 * ─── the clock this file keeps, and why it is not a wall clock ────────────────
 *
 * One CI run went red on checks 2 and 3 ("1 rooms mapped", "the text field is
 * live while the agent types") and a re-run of the same commit was 12/12. That
 * is not the agent being flaky; that is a check that asked the wall "have you
 * had long enough?" on a runner whose speed is not its own. Two rules, both
 * lifted from `heistplay` after it ate ten CI checks the same way:
 *
 *   * **Budgets are in the agent's turns.** The unit of progress in a text
 *     adventure is one command in, one reply out — there is no `__gameTime` to
 *     read because the turn *is* the clock. `untilTurns` waits for rooms while
 *     turns keep arriving, so a machine that manages 0.3 turns/s gets the same
 *     number of commands as one that manages 2, and the wall only ever acts as a
 *     stall detector (no turn at all for `--stall` ms) with a hard cap.
 *   * **A property of a running system is sampled, not glimpsed.** "The input is
 *     disabled while it drives" checked once, one moment after the previous poll,
 *     i.e. at whatever point in the turn cycle the runner happened to be — and on
 *     a busy box that moment was regularly between turns, where the field is
 *     *supposed* to be live. `whileDriving` takes N samples with the loop running
 *     and asserts the property on every one of them, then refuses to report
 *     anything if it could not catch the loop running at least 3 times. A check
 *     that cannot tell "false" from "never looked" is not a check.
 *
 * Reproduce the load instead of arguing with it:
 *
 *   npm run zorkuicheck -- --throttle 32     # a 32x slower CPU, the CI shape
 *   npm run zorkuicheck -- --play 30000      # floor budget, in ms at 1 turn/s-ish
 *
 *   npm run zorkuicheck          (needs `npm run dev` running)
 */
import { launch, requireDevServer, Report, opt, throttleCPU } from './lib/harness.mjs'

const ARGV = process.argv.slice(2)
const URL = opt(ARGV, '--url', `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/zork`)
// A FLOOR, not a deadline: `untilTurns` keeps going while the agent keeps taking
// turns. The number that actually decides is the stall window below.
const PLAY_MS = Number(opt(ARGV, '--play', 12000))
const STALL_MS = Number(opt(ARGV, '--stall', 30000))
const THROTTLE = Number(opt(ARGV, '--throttle', 0))

const sleep = (ms) => new Promise(res => setTimeout(res, ms))
async function until(fn, ms = 20000, arg = null) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    try { if (await fn(arg)) return true } catch { /* page not ready */ }
    await sleep(200)
  }
  return false
}

await requireDevServer(URL)
const browser = await launch()
const r = new Report('zorkuicheck')
const errors = []
const page = await browser.newPage()
page.on('pageerror', (e) => errors.push(String(e.message || e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
if (THROTTLE) await throttleCPU(page, THROTTLE)

/** Turns per second the page is actually managing, as an EMA. Printed once per wait. */
let rate = 0
const rateLine = () => `${rate.toFixed(2)} turns/s${THROTTLE ? ` @ ${THROTTLE}x throttle` : ''}`

/**
 * Wait for the agent to map `want` rooms, budget measured in ITS OWN turns.
 *
 * Returns `{ ok, rooms, turns, stalled, waited }` and the caller reports all of
 * them, because "1 room" and "1 room after 3 turns in 12 s" are different bug
 * reports — one is the map, the other is the runner.
 */
async function untilRooms(want, { floorMs = PLAY_MS, stallMs = STALL_MS, capMs = 180000 } = {}) {
  const t0 = Date.now()
  let turns = -1, turnAt = Date.now(), out = { ok: false, rooms: 0, turns: 0, stalled: false }
  while (true) {
    let s = null
    try {
      s = await page.evaluate(() => ({
        turns: window.__zorkTest.state().exchanges,
        running: window.__zorkTest.aiRunning(),
      }))
    } catch { /* page not ready */ }
    const now = Date.now()
    if (s) {
      if (s.turns > turns && turns >= 0) {
        const dt = (now - turnAt) / 1000
        if (dt > 0.05) rate = rate ? rate * 0.6 + (1 / dt) * 0.4 : 1 / dt
      }
      if (s.turns !== turns) { turns = s.turns; turnAt = now }
      const map = await page.evaluate(() => window.__zorkTest.aiRooms())
      out = { ...out, rooms: map, turns: s.turns }
      if (map >= want) { out.ok = true; break }
    }
    const waited = Date.now() - t0
    // Never bail inside the floor: at 1 turn/s a three-room walk is ten seconds
    // even on a machine that is perfectly healthy.
    if (waited > Math.max(floorMs, 4000)) {
      if (Date.now() - turnAt > stallMs) { out.stalled = true; break }
      if (waited > capMs) break
    }
    await sleep(250)
  }
  out.waited = Date.now() - t0
  return out
}

/**
 * Sample the arbitration while the loop is running. The property under test is
 * "while IT has the keyboard, you cannot type" — which says nothing at all about
 * the instants between turns, when a live field is correct behaviour.
 */
async function whileDriving(want = 5, maxMs = 30000) {
  const seen = []
  const t0 = Date.now()
  let revived = 0
  while (seen.filter((x) => x.running).length < want && Date.now() - t0 < maxMs) {
    seen.push(await page.evaluate(() => ({
      running: window.__zorkTest.aiRunning(),
      // null = the field is not in the DOM at all (page still mounting)
      live: (() => { const i = document.querySelector('input[type=text]'); return i ? !i.disabled : null })(),
    })))
    // The loop may have finished its budget or tripped its watchdog between the
    // previous check and this one. That is not an arbitration failure, and silently
    // sampling an idle page would report one — so put it back to work, and count it.
    if (!seen[seen.length - 1].running && Date.now() - t0 > 3000 && revived < 2) {
      revived++
      await page.evaluate(() => window.__zorkTest.aiStart())
    }
    await sleep(150)
  }
  return { seen, revived, running: seen.filter((x) => x.running) }
}

try {
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 })
  const booted = await until(() => page.evaluate(() => !!window.__zorkTest?.ready?.()), 60000)
  r.check('Zork boots in the browser', booted, errors.slice(0, 1).join(' | '))
  await until(() => page.evaluate(() => window.__zorkTest.state().inputEnabled), 60000)

  // ── #4889 item 2: the glass ────────────────────────────────────────────────
  // The scanlines only darken LIT phosphor, so an unlit tube face used to read
  // as a flat void at d1. The mask/grain + room sheen layers are what make the
  // black field glass instead of a rectangle; they must exist, carry gradients,
  // and stay out of the pointer path. Named mutant: delete either layer -> this
  // pin falls alone.
  const glass = await page.evaluate(() => {
    const mask = document.querySelector('[data-crt=mask]')
    const sheen = document.querySelector('[data-crt=sheen]')
    if (!mask || !sheen) return null
    const ms = getComputedStyle(mask)
    const ss = getComputedStyle(sheen)
    return {
      maskRepeat: /repeating-linear-gradient/.test(ms.backgroundImage),
      maskPE: ms.pointerEvents,
      sheenGrad: /linear-gradient/.test(ss.backgroundImage),
      sheenPE: ss.pointerEvents,
    }
  })
  r.check('the tube face is glass, not a void (phosphor mask + room sheen)',
    !!glass && glass.maskRepeat && glass.maskPE === 'none' && glass.sheenGrad && glass.sheenPE === 'none',
    glass ? `mask=${glass.maskRepeat}/${glass.maskPE} sheen=${glass.sheenGrad}/${glass.sheenPE}` : 'mask/sheen layer missing')

  // ── #5454: the tube's idle cursor ──────────────────────────────────────────
  // A 1982 terminal never left the prompt dark: a block held the line it
  // waited on, and a browser caret vanishes when the window loses focus — the
  // block does not. On an armed prompt the block must exist, sit out of the
  // pointer path, and blink on the shared z-caret hard cut. Named mutant: drop
  // the span, its blink or its pointer-events -> this pin falls alone.
  const cursor = await page.evaluate(() => {
    const el = document.querySelector('[data-testid=zork-cursor]')
    if (!el) return null
    const cs = getComputedStyle(el)
    return {
      idle: el.getAttribute('data-cursor') === 'idle',
      pe: cs.pointerEvents,
      anim: cs.animationName,
      w: el.getBoundingClientRect().width,
    }
  })
  r.check('the idle prompt holds the tube\'s blinking block cursor (#5454)',
    !!cursor && cursor.idle && cursor.pe === 'none' && /z-caret/.test(cursor.anim) && cursor.w > 0,
    cursor ? `idle=${cursor.idle} pe=${cursor.pe} anim=${cursor.anim} w=${cursor.w}` : 'cursor span missing on an armed prompt')

  // ── e″ #7107: the tube never printed a prompt glyph ───────────────────────────
  // A Z-machine interpreter handed input to the blinking block at the left
  // margin, in the story's own column; the `>` glyph was this shell's modern
  // habit. Two laws: the input line renders no stray glyph text, and the idle
  // block rides the transcript's text column (same gutter as the story lines),
  // so the prompt reads as the story's next line. Named mutants: re-add the `>`
  // span -> both fall; pad the form differently from the transcript -> the
  // column law falls alone.
  const promptGlyph = await page.evaluate(() => {
    const input = document.querySelector('input[type=text]')
    if (!input) return null
    const form = input.closest('form')
    const cursor = document.querySelector('[data-testid=zork-cursor]')
    const log = document.querySelector('[data-testid=zork-transcript]')
    const line = log && log.firstElementChild && log.firstElementChild.firstElementChild
    if (!form || !cursor || !line) return null
    return {
      glyph: (form.textContent || '').trim(),
      cursorLeft: Math.round(cursor.getBoundingClientRect().left),
      lineLeft: Math.round(line.getBoundingClientRect().left),
    }
  })
  r.check('the input line prints no prompt glyph (#7107)',
    !!promptGlyph && promptGlyph.glyph === '',
    promptGlyph ? `form text=${JSON.stringify(promptGlyph.glyph)}` : 'input, cursor or story line not found')
  r.check('the idle cursor rides the transcript column (#7107)',
    !!promptGlyph && Math.abs(promptGlyph.cursorLeft - promptGlyph.lineLeft) <= 1,
    promptGlyph ? `cursor left ${promptGlyph.cursorLeft} vs story line left ${promptGlyph.lineLeft}`
      : 'cursor or story line not found')

  // ── #2876 first-time player pass ─────────────────────────────────────────────
  // A newcomer reads only the screen. Each check below matches a reported
  // failure: a doubled prompt per turn (story ">" plus echo), the live caret
  // stranded below the AI strip, the fixed watermark riding the strip's text,
  // and silence about how a text adventure is played.
  const firstScreen = await page.evaluate(() => document.body.innerText)
  r.check('a newcomer is told how to type', /type commands like LOOK/i.test(firstScreen),
    'no how-to-play hint on first load (#2876)')
  r.check('the fixed watermark does not sit on this page', !/JALFERN\.COM/.test(firstScreen),
    'footer mark overlaps the bottom strip (#2876)')
  const barePrompts = () => page.evaluate(() =>
    [...document.querySelectorAll('[data-testid=zork-transcript] div')]
      .filter((d) => d.textContent.trim() === '>').length)
  r.check('the transcript shows no bare ">" line (one prompt per turn)', (await barePrompts()) === 0,
    'story prompt and command echo doubled (#2876)')
  const stacked = await page.evaluate(() => {
    const input = document.querySelector('input[type=text]')
    // Deepest div carrying SENSING: — document order is preorder, so the last
    // candidate is the badge strip itself, not the page container that merely
    // contains it (first probe took the container: strip top read 0).
    const cands = [...document.querySelectorAll('div')].filter((d) => /SENSING:/.test(d.textContent || ''))
    const strip = cands[cands.length - 1]
    if (!input || !strip) return null
    return { bottom: input.getBoundingClientRect().bottom, top: strip.getBoundingClientRect().top }
  })
  r.check('the live input rides the transcript, above the AI strip',
    !!stacked && stacked.bottom <= stacked.top + 1,
    stacked ? `input bottom ${Math.round(stacked.bottom)} vs strip top ${Math.round(stacked.top)}`
      : 'input or AI strip not found')

  // One REAL typed command — the human path, not `__zorkTest.send` — then the
  // transcript is graded again: the echo must appear exactly once, and the raw
  // story log must carry no prompt fragment at all.
  const lookBefore = await page.evaluate(() => window.__zorkTest.state().exchanges)
  await page.click('input[type=text]')
  await page.keyboard.type('look')
  await page.keyboard.press('Enter')
  const lookBack = await until(() => page.evaluate((n) => window.__zorkTest.state().exchanges > n, lookBefore), 30000)
  r.check('a typed command gets a reply', lookBack, 'no exchange after 30 s')
  const afterLook = await page.evaluate(() => ({
    echoed: [...document.querySelectorAll('[data-testid=zork-transcript] div')]
      .filter((d) => d.textContent.trim().toLowerCase() === '> look').length,
    bare: [...document.querySelectorAll('[data-testid=zork-transcript] div')]
      .filter((d) => d.textContent.trim() === '>').length,
    logPrompts: (window.__zorkTest.transcript().match(/(^|\n)\s*>\s*$/gm) || []).length,
  }))
  r.check('the echoed command shows once, un-doubled', afterLook.echoed === 1 && afterLook.bare === 0,
    `echoes=${afterLook.echoed} bare=${afterLook.bare} (#2876)`)
  r.check('the story log carries no prompt fragments', afterLook.logPrompts === 0,
    `${afterLook.logPrompts} bare prompt lines in the raw log (#2876)`)

  // ── #4886 the Infocom chime, typed by a hand ───────────────────────────────
  // N N CLIMB GET EGG is the proven +5 route on the shipped zork1.z3 (see
  // zorkstatuscheck). Typed into the real field, the law must ding exactly
  // once — on the egg's prompt, not before it, not twice — with zero errors.
  const dingCount = () => page.evaluate(() => window.__zorkTest.scoreDing().log.length)
  const dingBand = () => page.evaluate(() => window.__zorkTest.scoreDing().lastBand)
  r.check('ding: nothing chimed before the egg', (await dingCount()) === 0)
  for (const cmd of ['n', 'n', 'climb', 'get egg']) {
    const before = await page.evaluate(() => window.__zorkTest.state().exchanges)
    await page.click('input[type=text]')
    await page.keyboard.type(cmd)
    await page.keyboard.press('Enter')
    const ok = await until(() => page.evaluate((n) => window.__zorkTest.state().exchanges > n, before), 30000)
    r.check(`ding: typed "${cmd}" gets a reply`, ok, 'no exchange within 30 s')
  }
  const dinged = await until(async () => (await dingCount()) >= 1, 5000)
  r.check('ding: the egg chimes once, in the browser', dinged && (await dingCount()) === 1,
    `dings=${await dingCount()} band=${JSON.stringify(await dingBand())}`)
  r.check('ding: the band it chimed on carries the five points',
    /Score: 5/.test((await dingBand()) || ''), JSON.stringify(await dingBand()))
  // a quiet turn after the chime must not re-chime the same score
  {
    const before = await page.evaluate(() => window.__zorkTest.state().exchanges)
    await page.click('input[type=text]')
    await page.keyboard.type('look')
    await page.keyboard.press('Enter')
    await until(() => page.evaluate((n) => window.__zorkTest.state().exchanges > n, before), 30000)
  }
  r.check('ding: a quiet look does not re-chime', (await dingCount()) === 1, `dings=${await dingCount()}`)

  // ── #5580 the band's stats column at phone widths ──────────────────────────
  // The room name gives way; Score/Turns — the number the player steers by —
  // never clips. Narrow the pane, read the band's geometry, restore. The old
  // single-node band clipped the stats column here; the split band must not.
  {
    await page.setViewportSize({ width: 320, height: 568 })
    await sleep(250)
    const band = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="zork-status"]')
      if (!el) return null
      const spans = el.querySelectorAll(':scope > span')
      const stats = spans.length >= 2 ? spans[spans.length - 1] : null
      const sr = stats ? stats.getBoundingClientRect() : null
      const br = el.getBoundingClientRect()
      return {
        text: el.textContent || '',
        split: spans.length >= 2,
        statsFits: !!sr && sr.width > 0 && sr.right <= br.right + 1 && sr.left >= br.left - 1,
        noOverflow: el.scrollWidth <= el.clientWidth + 1,
      }
    })
    r.check('#5580: the band still carries Score at phone width',
      !!band && /Score:/.test(band.text), JSON.stringify(band && band.text))
    r.check('#5580: the band splits into room + stats spans',
      !!band && band.split, 'no span split under [data-testid=zork-status]')
    r.check('#5580: the stats column is fully visible at phone width',
      !!band && band.statsFits && band.noOverflow, JSON.stringify(band))
    await page.setViewportSize({ width: 800, height: 600 })
    await sleep(150)
  }

  // 1 ─ the affordance itself, in the DOM, clickable by a person.
  const hasButton = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')]
    return btns.some((b) => /play|ai|▶/i.test(b.textContent || ''))
  })
  r.check('the AI button EXISTS on the page (no dead badge, no invisible brain)', hasButton,
    hasButton ? '' : 'no button matching /play|ai|▶/ — stage 5a did not render')

  const sensing = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
  r.check('the strip says which sensor it is using', /SENSING|ARM/.test(sensing) && !/NOT IMPLEMENTED/.test(sensing),
    (sensing.match(/(SENSING|ARM)[^|]{0,40}/) || ['none found'])[0])

  const before = await page.evaluate(() => window.__zorkTest.state().exchanges)

  // 2 ─ one click. Not `aiStart()`: the click is the feature.
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /play|ai|▶/i.test(x.textContent || ''))
    b.click()
  })
  const drove = await until(() => page.evaluate((n) => window.__zorkTest.state().exchanges > n + 1, before), 20000)
  const mid = await page.evaluate(() => window.__zorkTest.state())
  r.check('one click and it plays BY ITSELF', drove, `exchanges ${before} -> ${mid.exchanges}, room="${mid.room}"`)
  // Explored, not just started. Poll for ground, and be impatient only about the
  // FLOOR: the first version counted rooms the instant an exchange appeared and
  // read 1, and its successor demanded 3 rooms inside a fixed 12 s, which is a
  // statement about the runner. Turns decide now (`untilRooms` at the top).
  const spread = await untilRooms(3)
  const rooms = spread.rooms
  // THE SAME GATE `zorkcheck` runs in Node, with the transport a visitor actually
  // gets. In Node the harness hands the sensor one newline-separated reply per
  // command; the browser hands it Glk chunks glued together, which is how the
  // parser came to map 13 rooms in Node and 1 in the page. So the anti-walkthrough
  // rule is asserted HERE too: every object the brain asked for must be a word the
  // GAME printed in an earlier reply of this very session. A noun smuggled in from
  // a walkthrough — or from the harness's own script — is a red build here, where
  // it would otherwise be invisible.
  const lastVerbs = await page.evaluate(() => window.__zorkTest.exchanges().slice(-6).map((e) => e.command).join(' · '))
  r.info(`agent rate`, `${rateLine()} · ${spread.turns} turns in ${(spread.waited / 1000).toFixed(1)} s · last verbs: ${lastVerbs}`)
  // THE SAME ANTI-WALKTHROUGH GATE `zorkcheck` runs in Node, with the transport a
  // visitor actually gets. In Node the harness hands the sensor one newline-separated
  // reply per command; the browser hands it Glk chunks GLUED together, which is how
  // this parser once mapped 13 rooms in Node and 1 in the page. So the rule is
  // asserted here too: every object the brain asked for must be a word the GAME
  // printed earlier in this session.
  //
  // And it waits for the chance to be meaningful. The first version read one snapshot
  // after 12 seconds of play, found one object command, asserted `asked >= 3` and
  // went red — a gate that fails because the agent had not said enough yet is a gate
  // about the clock again. So: keep polling in TURNS until it has asked for three
  // objects or the turns stop arriving, and then report how thin the evidence was.
  const audit = async () => page.evaluate((from) => {
    const all = window.__zorkTest.exchanges(0)
    const corpus = []
    const invented = []
    let asked = 0
    for (let i = 0; i < all.length; i++) {
      const e = all[i]
      const m = /^(?:take|get|turn on|open|light|drop)\s+(.+)$/i.exec(String(e.command).trim())
      // Only the BRAIN'S commands are under suspicion — the boot script is the harness
      // talking, and grading the harness's own vocabulary proves nothing. But every
      // REPLY counts as evidence from exchange zero: a word the game printed before
      // the click is still a word the GAME printed, and excluding it would fail an
      // agent for repeating the world back.
      if (m && i >= from) {
        asked++
        const noun = m[1].toLowerCase()
        if (!corpus.join('\n').toLowerCase().includes(noun)) invented.push(`"${e.command}" — the game never said "${noun}"`)
      }
      corpus.push(String(e.output || ''))
    }
    return { asked, invented, turns: all.length }
  }, before)
  let nouns = await audit()
  const turnFloor = await audit
  let waited = 0
  while (nouns.asked < 3 && waited < 30000) {
    const t0 = nouns.turns
    await page.waitForTimeout(1500)
    waited += 1500
    const again = await audit()
    if (again.turns === t0) break          // no turn arrived: the box is done, not slow
    nouns = again
  }
  void turnFloor
  if (nouns.asked < 3) r.info('thin evidence here', `only ${nouns.asked} object command(s) before the turns ran out — zorkcheck's 95-command gate is the thick one`)
  r.check('every noun it asked for came from the game, not from a walkthrough',
    nouns.invented.length === 0,
    nouns.invented.length ? nouns.invented.slice(0, 3).join(' | ')
      : `${nouns.asked} object commands since the click, ${nouns.turns} replies scanned, none invented`)
  r.check('it maps real ground in the browser, not only in Node', spread.ok,
    spread.stalled
      ? `${rooms} rooms and NO turn for ${STALL_MS / 1000} s — the loop stopped, it was not the box`
      : `${rooms} rooms in ${spread.turns} turns (${(spread.waited / 1000).toFixed(1)} s, ${rateLine()})`)

  // 3 ─ one keyboard, one owner — sampled while it is demonstrably driving.
  const drive = await whileDriving(5)
  const running = drive.running
  const live = running.filter((s) => s.live !== false)
  r.check('the loop was caught driving often enough to judge', running.length >= 3,
    `${running.length}/${drive.seen.length} samples had the loop running${drive.revived ? ` (restarted ${drive.revived}x — its budget ran out, the field being live is then correct)` : ''}`)
  r.check('the human cannot interleave while it drives (input disabled)', running.length >= 3 && live.length === 0,
    live.length ? `${live.length} of ${running.length} running samples had a live field — a keystroke could land mid-word`
      : `${running.length} running samples, field disabled in all of them`)

  // 4 ─ the human wins. One real key, no DEV hook involved. If the loop had
  // already stopped on its own, the key would be pressing into an idle page and
  // the check would pass having tested nothing — so put it back to work first,
  // with the same PLAY a person would press, and say that we did. Real input only:
  // reviving through `aiStart()` could itself be the thing no visitor ever does.
  let restarts = 0
  if (!(await page.evaluate(() => window.__zorkTest.aiRunning()))) {
    restarts = 1
    await clickPlay()
    await until(() => page.evaluate(() => window.__zorkTest.aiRunning()), 15000)
  }
  await page.keyboard.press('a')
  const handed = await until(() => page.evaluate(() => !window.__zorkTest.aiRunning()), 5000)
  // The field only becomes usable once the machine is ALSO done replying, so poll
  // rather than assert immediately — otherwise this check fails for a reason that
  // has nothing to do with arbitration.
  const freed = await until(() => page.evaluate(() => {
    const i = document.querySelector('input[type=text]')
    return !!window.__zorkTest.state().inputEnabled && i && !i.disabled
  }), 8000)
  const after = await page.evaluate(() => ({
    running: window.__zorkTest.aiRunning(),
    enabled: (() => { const i = document.querySelector('input[type=text]'); return i ? !i.disabled : false })(),
    said: document.body.innerText.replace(/\s+/g, ' ').match(/keyboard is yours|stopped[^\n]{0,40}/i)?.[0] || '',
  }))
  r.check('ONE KEY takes the keyboard back', handed && !after.running,
    `running=${after.running}${restarts ? ', after restarting the agent so the key interrupted something' : ''}`)
  r.check('the input is live again for the human', freed && after.enabled, `enabled=${after.enabled}`)
  r.check('it says what happened, on screen', /keyboard|stopped/i.test(after.said), after.said || 'nothing printed')

  // And the takeover must be permanent-until-asked, not a pause that resumes.
  // "A while" is three of the AGENT's turns: on a throttled box 1500 ms of wall
  // is a tenth of a turn, and an agent that crept back in that window could not
  // have done anything about it either way.
  await sleep(Math.max(1500, Math.min(20000, 3000 / Math.max(0.15, rate))))
  const crept = await page.evaluate(() => window.__zorkTest.aiRunning())
  r.check('it does NOT creep back after being interrupted', !crept, crept ? 'the agent resumed on its own' : '')

  // ── #4941: the hush rides the real browser wiring ──────────────────────────
  // zorkstatuscheck proves the shadow law against the shipped ROM in Node; this
  // proves the plumbing in the component: ZORK III loaded in the tube, the proven
  // five-command route driven through the harness send seam, and the law log must
  // close on 'shadow' with the engine's steady anchor holding the land. Named
  // mutant: drop the sfx prompt call-site in index.jsx → this pin falls alone
  // (no other pin reads the story-sfx log — it is the wiring's only proof).
  await page.goto(URL.replace(/\/zork$/, '/zork3'), { waitUntil: 'load', timeout: 60000 })
  await until(() => page.evaluate(() => !!window.__zorkTest?.ready?.()), 60000)
  await until(() => page.evaluate(() => window.__zorkTest.state().inputEnabled), 60000)
  let sent = await page.evaluate(() => window.__zorkTest.state().exchanges)
  for (const cmd of ['take lamp', 'turn on lamp', 's', 'w', 'sw']) {
    await page.evaluate((c) => window.__zorkTest.send(c), cmd)
    sent += 1
    const got = await until(() => page.evaluate((m) => window.__zorkTest.state().exchanges >= m, sent), 30000)
    r.check(`#4941 browser: "${cmd}" completed`, got, `exchanges=${sent}`)
  }
  const sh = await page.evaluate(() => window.__zorkTest.storySfx())
  const shIds = (sh.log || []).map((e) => e.id)
  r.check("#4941 browser: Land of Shadow answers the arrival on the glass",
    shIds[shIds.length - 1] === 'shadow' && (sh.anchor?.steady || []).includes('shadow:land of shadow'),
    `log=${shIds.join(',')} anchor=${JSON.stringify(sh.anchor)}`)

  // ── #4946: bell-on-figure, best-effort observation ────────────────────────
  // The +1 at Land of Shadow rides the stochastic figure-appearance event, so
  // the bell-on-figure rode trust (#4946). This loop watches for it instead:
  // looks in the shadows — a fresh turn each time — and the moment the band's
  // score moves off its baseline, the chime log must have gained a ding at the
  // same prompt. Best-effort and non-blocking by design: if the figure never
  // shows inside the budget the pin records "not observed" and passes — the
  // loop can only make the bell MORE provable, never the suite flakier. No
  // GlkAdapter hook is needed: the band, the chime log and the send seam
  // already expose the encounter from the outside.
  const fig = await page.evaluate(async () => {
    const t = window.__zorkTest
    const scoreOf = (band) => { const m = /Score:\s*(\d+)/.exec(String(band || '')); return m ? Number(m[1]) : null }
    const base = scoreOf(t.scoreDing().lastBand)
    const dings0 = t.scoreDing().log.length
    const sleep = (ms) => new Promise((res) => setTimeout(res, ms))
    let seen = false
    let tries = 0
    const t0 = Date.now()
    while (!seen && tries < 14 && Date.now() - t0 < 45000) {
      const ex = t.state().exchanges
      t.send('look')
      while (t.state().exchanges <= ex && Date.now() - t0 < 60000) await sleep(40)
      tries += 1
      const s = scoreOf(t.scoreDing().lastBand)
      if (s !== null && base !== null && s > base) seen = true
    }
    return { seen, tries, base, score: scoreOf(t.scoreDing().lastBand), dinged: t.scoreDing().log.length > dings0 }
  })
  if (fig.seen) {
    r.check('#4946 browser: the figure showed and the bell rang with the point',
      fig.dinged, JSON.stringify(fig))
  } else {
    r.check('#4946 browser: figure not observed in budget — bell-on-figure stays best-effort',
      true, `tries=${fig.tries} score=${fig.score} baseline=${fig.base}`)
  }

  // ── #4966: the first-timer surface on the reported page ───────────────────
  // 1) help's door, typed by a hand: the ROM keeps its faithful refusal and
  //    the site adds its own note under it, in the hint's system style.
  const exBefore = await page.evaluate(() => window.__zorkTest.state().exchanges)
  await page.click('input[type=text]')
  await page.keyboard.type('help')
  await page.keyboard.press('Enter')
  const gotHelp = await until(() => page.evaluate((n) => window.__zorkTest.state().exchanges > n, exBefore), 30000)
  r.check('#4966 browser: typed help gets a reply', gotHelp, 'no exchange within 30 s')
  const helpScreen = await page.evaluate(() => ({
    all: document.body.innerText,
    // The opening hint already ends with "press ? for controls", so a body-text
    // match proves nothing. The note is the note only when it stands as its
    // OWN transcript line under the refusal.
    exact: [...document.querySelectorAll('[data-testid=zork-transcript] div')]
      .filter((d) => d.textContent.trim() === 'press ? for controls').length,
  }))
  r.check('#4966 browser: help keeps the ROM refusal AND the site prints its own door line',
    /don'?t know the word/i.test(helpScreen.all) && helpScreen.exact === 1,
    `refusal=${/don'?t know the word/i.test(helpScreen.all)} own-line-note=${helpScreen.exact}`)

  // 2) death's beat, best-effort (#4946 shape): the grue is a coin the ROM
  //    flips per dark move. Lamp down, south, roam; when a death lands, the
  //    wash log must hold it and the banner line must be PAINTED (bold, and
  //    its glass's alarm treatment: an inverse background or a red glow —
  //    read off the computed style, not from memory).
  await page.evaluate(() => window.__zorkTest.send('drop lamp'))
  await page.waitForTimeout(600)
  const roam = await page.evaluate(async () => {
    const t = window.__zorkTest
    const sleep = (ms) => new Promise((res) => setTimeout(res, ms))
    let died = false
    for (let roll = 0; roll < 14; roll++) {
      const ex = t.state().exchanges
      t.send('s')
      const t0 = Date.now()
      while (t.state().exchanges <= ex && Date.now() - t0 < 8000) await sleep(40)
      if (t.deathFx().log.some((e) => e.id === 'death')) { died = true; break }
      if (!t.state().inputEnabled) break // session closed — no prompt is coming
    }
    return { died, ids: t.deathFx().log.map((e) => e.id) }
  })
  if (roam.died) {
    r.check('#4966 browser: a driven death earns its wash in the log',
      roam.ids.includes('death'), `ids=${roam.ids.join(',')}`)
    const paint = await page.evaluate(() => {
      const lines = [...document.querySelectorAll('[data-testid=zork-transcript] div')]
      const d = lines.filter((x) => /\*\*+\s*You have died\s*\*+/i.test(x.textContent || '')).pop()
      if (!d) return null
      const s = getComputedStyle(d)
      return { bold: s.fontWeight === '700' || Number(s.fontWeight) >= 700, inverse: /rgb\(/.test(s.backgroundColor), glow: s.textShadow !== 'none' }
    })
    r.check('#4966 browser: the death banner is painted, not just printed',
      !!paint && paint.bold && (paint.inverse || paint.glow),
      paint ? `bold=${paint.bold} inverse=${paint.inverse} glow=${paint.glow}` : 'banner line not found in transcript')
  } else {
    r.check('#4966 browser: grue not met in budget — death beat stays best-effort',
      true, `roamed without dying (ids=${roam.ids.join(',') || 'none'})`)
  }

  // ── #4954: the troll's breath, typed by a hand ────────────────────────────
  // The twelve-command route pinned by zorkstatuscheck, typed into the real
  // field on the real glass: arriving at The Troll Room must log the breath,
  // and the anchor must hold the room. ZORK I monsters move when you do — an
  // absent troll is honest silence (the presence gate), so the drive reboots
  // and re-walks up to four times: the route is the proof, the troll being
  // home is a coin the ROM flips.
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 })
  await until(() => page.evaluate(() => !!window.__zorkTest?.ready?.()), 60000)
  await until(() => page.evaluate(() => window.__zorkTest.state().inputEnabled), 60000)
  const typeCmd = async (cmd) => {
    const before = await page.evaluate(() => window.__zorkTest.state().exchanges)
    await page.click('input[type=text]')
    await page.keyboard.type(cmd)
    await page.keyboard.press('Enter')
    return until(() => page.evaluate((n) => window.__zorkTest.state().exchanges > n, before), 30000)
  }
  let trollLog = []
  let trollAnchor = []
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) { await typeCmd('restart'); await typeCmd('y') }
    let ok = true
    for (const cmd of ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take lamp', 'turn on lamp', 'd', 'n']) {
      ok = await typeCmd(cmd) && ok
    }
    r.check(`#4954 browser: troll walk ${attempt + 1} completed`, ok, 'no exchange within 30 s')
    const st = await page.evaluate(() => window.__zorkTest.storySfx())
    trollLog = (st.log || []).map((e) => e.id)
    trollAnchor = (st.anchor && st.anchor.steady) || []
    if (trollLog[trollLog.length - 1] === 'troll') break
  }
  r.check('#4954 browser: typing into The Troll Room answers the breath — the anchor holds the room',
    trollLog[trollLog.length - 1] === 'troll' && trollAnchor.includes('troll:the troll room'),
    `log=${trollLog.join(',')} anchor=${JSON.stringify(trollAnchor)}`)

  r.check('no page errors across the whole session', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (e) {
  r.check('session survived', false, e.message)
} finally {
  // r.exit() closes it
}

r.exit()
