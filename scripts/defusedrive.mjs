// defusedrive.mjs — real-key browser drive for BOMB DEFUSE (#1800).
// Boots the page, starts it with genuine key events, verifies the drawn
// canvas is real pixels, drives the sim to a win through the DEV hook, and
// restarts from the over screen. Kept SHORT: full Chrome can't boot on the
// launchd-kicked box (#1622) and long live captures kill headless-shell.
//
// npm run defusedrive   (needs `npm run dev` on $DEV_PORT, default 5173)
import { launchChrome } from './lib/chromeboot.mjs'
import { Report } from './lib/harness.mjs'
import { createGame, VENT, CUT } from '../src/games/BombDefuse/engine.js'

const URL = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/bomb-defuse`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await launchChrome({ channel: process.env.SHOT_CHANNEL || 'chrome', extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 900, height: 760 } })
const r = new Report('defusedrive')
const errs = []
page.on('pageerror', (e) => errs.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|DevTools|AutoPlayback|ERR_NAME_NOT_RESOLVED/i.test(m.text())) errs.push(m.text()) })

await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction('!!window.__bdTest', null, { timeout: 30000 })
r.check('boots: __bdTest present', errs.length === 0, errs.join(' | '))
r.check('attract shows', (await page.evaluate(() => window.__bdTest.screen())) === 'attract')

// #1812 item 8: the marquee films the demo for real. Let the attract self-play
// a while and watch the cut law + the eased camera: the demo must cycle through
// its cuts (never stuck wide) and the camera must arrive at its hero zoom.
{
    const seen = new Set()
    let maxZ = 1
    const t0 = Date.now()
    while (Date.now() - t0 < 9000) {
        const m = await page.evaluate(() => (window.__bdTest.marquee ? window.__bdTest.marquee() : null))
        if (!m) break
        seen.add(m.shot.focus)
        maxZ = Math.max(maxZ, m.cam.z)
        await sleep(200)
    }
    const legal = ['wide', 'keys', 'late-key', 'blades', 'arm', 'wires', 'bar', 'gauge']
    r.check('attract stayed attract through the marquee watch', (await page.evaluate(() => window.__bdTest.screen())) === 'attract')
    r.check('every marquee cut is a named shot', [...seen].every((f) => legal.includes(f)), [...seen].join(','))
    r.check('the demo gets close-ups — the camera really zooms in', maxZ > 1.25, `max cam z ${maxZ.toFixed(2)}`)
    r.check('the marquee cycles: more than one shot in one demo loop', [...seen].length >= 2, [...seen].join(','))
}

await page.keyboard.press('Space')
await sleep(300)
r.check('Space opens the crew-size select', (await page.evaluate(() => window.__bdTest.screen())) === 'select')
await page.screenshot({ path: '/tmp/forge/bd-select.png' })
await page.keyboard.press('Space')
// consent gate: on a virgin origin askConsent goes up before seed-birth —
// Escape declines ("play on"); either answer lands the run.
await sleep(600)
if (await page.evaluate(() => !!document.querySelector('[data-auto-record-gate]'))) await page.keyboard.press('Escape')
await sleep(900)
r.check('Space starts a run (play, integer seed)', await page.evaluate(() => {
    const s = window.__bdTest.state()
    return window.__bdTest.screen() === 'play' && !!s && Number.isInteger(s.seed)
}))

// real-key SYNC clear: the solo partner leads the key turn at stepT>=20;
// join with genuine Space presses until the step advances.
let syncCleared = false
for (let i = 0; i < 40 && !syncCleared; i++) {
    await page.keyboard.press('Space')
    await sleep(220)
    syncCleared = await page.evaluate(() => {
        const s = window.__bdTest.state()
        return !!s && (s.step > 0 || s.bomb > 0)
    })
}
r.check('Space joins the partner key turn -> step clears', syncCleared)
await page.screenshot({ path: '/tmp/forge/bd-play.png' })

const px = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    const g = c.getContext('2d')
    const d = g.getImageData(0, 0, c.width, c.height).data
    let lit = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) lit++
    return lit
})
r.check('canvas draws real content (not black)', px > 4000, `${px} lit samples`)

// #1812 item 10 — the powered-device bed in the REAL clock: pings accrue while
// armed (the partner leads at stepT>=20, so the run joins in ~1 s), pause
// freezes them, resume wakes them. This ride also live-proves pause itself:
// the overlay prop bug (gameEntry vs game) crashed the whole app on Escape
// at main (pageerror reading 'label', __bdTest gone with the tree).
const bedPlay = await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)
r.check('bed hums while armed (pings accrue during live play)', bedPlay >= 2, `pings=${bedPlay}`)
await page.keyboard.press('Escape')
await sleep(250)
r.check('pause does not crash the app (tree + probes alive, screen still play)',
    await page.evaluate(() => !!window.__bdTest && window.__bdTest.screen() === 'play'))
const pPauseA = await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)
await sleep(900)
const pPauseB = await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)
r.check('pause silences the bed (pings frozen while paused)', pPauseB === pPauseA && pPauseA >= 0, `pA=${pPauseA} pB=${pPauseB}`)
await page.keyboard.press('Escape')
await sleep(250)
const pWakeA = await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)
await sleep(700)
const pWakeB = await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)
r.check('resume wakes the bed (pings accrue again)', pWakeB > pWakeA, `pA=${pWakeA} pB=${pWakeB}`)

// #1812 item 1 — the first-vent TEACH PANEL on the real clock: open a fresh
// run WITHOUT any real input (a real press would honestly dismiss it), walk the
// solver to the run's first VENT, prove the panel rises and reads honest, then
// kill it with one genuine key and prove nothing re-teaches this run.
await page.evaluate(() => window.__bdTest.start(7, 1))
await sleep(700) // consent is stored by now; the run seeds and the clock arms
r.check('panel ride: fresh run opens play', (await page.evaluate(() => window.__bdTest.screen())) === 'play')
const ventArrived = await page.evaluate(() => {
    for (let i = 0; i < 900; i++) {
        window.__bdTest.solve(1)
        const st = window.__bdTest.probeStep()
        if (st && st.kind === 2) return { ok: true, holder: st.holder }
    }
    return { ok: false }
})
await sleep(150) // one real paint frame computes hud.panel from the law
const pd = await page.evaluate(() => window.__bdTest.panel())
r.check('the first vent raises the teach panel', ventArrived.ok && !!pd, `arrived=${ventArrived.ok} pd=${JSON.stringify(pd)}`)
// #12033 solo law: this is a SOLO run (start(7, 1)) — seat 2 is the CPU
// partner, so the rows name YOU / CPU PARTNER, never P1/P2 seat numbers.
r.check('the panel is honest: solo rows name YOU / CPU PARTNER with the real keys',
    !!pd && ventArrived.holder === pd.holder
    && pd.bar === (pd.holder === 0 ? 'YOU PIN THE BAR' : 'CPU PARTNER PINS THE BAR')
    && pd.needle === (pd.holder === 0 ? 'CPU PARTNER SEATS THE NEEDLE' : 'YOU SEAT THE NEEDLE')
    && pd.barSub.startsWith(pd.holder === 0 ? 'LEFT' : 'IT')
    && pd.barSub.includes(pd.holder === 0 ? 'HOLD PAD' : 'NOTHING TO PRESS')
    && pd.needleSub.includes(pd.holder === 0 ? 'NOTHING TO PRESS' : 'SPACE WHEN NEEDLE CROSSES GREEN'), JSON.stringify(pd))
await page.keyboard.press('KeyJ') // a genuine, unmapped key — dismiss only
await sleep(150)
const pAfter = await page.evaluate(() => ({ panel: window.__bdTest.panel(), gone: window.__bdTest.panelGone() }))
r.check('one real key dismisses the panel (and does not act: still mid-vent)',
    pAfter.panel === null && pAfter.gone === true, JSON.stringify(pAfter))
const secondVent = await page.evaluate(() => {
    for (let i = 0; i < 900; i++) {
        window.__bdTest.solve(1)
        const st = window.__bdTest.probeStep()
        if (st && st.kind === 2 && window.__bdTest.ventTaught()) return true
    }
    return false
})
await sleep(150)
const pLatch = await page.evaluate(() => ({ panel: window.__bdTest.panel(), gone: window.__bdTest.panelGone(), taught: window.__bdTest.ventTaught() }))
r.check('the latch holds: a later vent in the same run stays quiet',
    secondVent && pLatch.panel === null && pLatch.gone === true && pLatch.taught === true, JSON.stringify(pLatch))
await page.evaluate(() => window.__bdTest.start(7, 1))
await sleep(700)
const pReArm = await page.evaluate(() => ({ panel: window.__bdTest.panel(), gone: window.__bdTest.panelGone() }))
r.check('a new run re-arms the lesson (the latch is per-run)', pReArm.gone === false && pReArm.panel === null, JSON.stringify(pReArm))

const win = await page.evaluate(() => {
    const s = window.__bdTest.solve(9000)
    return s && s.done && s.won
})
r.check('solver-driven run reaches WON', !!win)
await sleep(150)
r.check('over screen shows', (await page.evaluate(() => window.__bdTest.screen())) === 'over')
// #1812 item 6: the salad — mid-roll the total is short, by the deadline it
// lands exactly on the score, line by line honest.
const talEarly = await page.evaluate(() => window.__bdTest?.tally() || null)
const talLedger = await page.evaluate(() => {
    const t = window.__bdTest?.winTally() || []
    const s = window.__bdTest?.state?.() || null
    return t.length && s ? { n: t.length, sum: t.reduce((a, l) => a + l.value, 0), score: s.score } : null
})
r.check('#1812 item 6 salad: three honest lines sum to the score', !!talLedger && talLedger.n === 3 && talLedger.sum === talLedger.score, JSON.stringify(talLedger))
r.check('#1812 item 6 salad: it is still rolling when the screen lands (not a raw dump)', !!talEarly && !talEarly.done, JSON.stringify(talEarly))
await sleep(2800)
const talFinal = await page.evaluate(() => window.__bdTest?.tally() || null)
r.check('#1812 item 6 salad: total lands on the score within its window', !!talFinal && talFinal.done && talFinal.total === (talLedger ? talLedger.score : -1), JSON.stringify(talFinal))
const pOverA = await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)
await page.screenshot({ path: '/tmp/forge/bd-win.png' })
await sleep(750)
r.check('the over screen silences the bed (pings frozen)', (await page.evaluate(() => window.__bdTest?.bedPings() ?? -1)) === pOverA && pOverA >= 0, `p=${pOverA}`)
await page.keyboard.press('KeyX')
await sleep(1200)
r.check('any key restarts (play again)', (await page.evaluate(() => window.__bdTest.screen())) === 'play')

// #1812 item 3 — THE BOOM films itself in the REAL clock: lid flies and
// shrapnel arcs on the kill, and the scorch decals survive the restart —
// the chassis carries the soot into the next run (module memory, per-mount).
await page.evaluate(() => window.__bdTest.boomNow())
await sleep(150)
const fxLive = await page.evaluate(() => window.__bdTest.boomFx())
r.check('boom launches the lid and arcing shrapnel', fxLive.lid && fxLive.shrap >= 6 && fxLive.scorch >= 3, `lid=${fxLive.lid} shrap=${fxLive.shrap} scorch=${fxLive.scorch}`)
// #2357: the BODY breaks too — plate chunks fly with the lid, and a moment
// later at least one has hit the deck and bounced (vy flipped sign).
r.check('#2357 boom breaks the body: chassis chunks launch with it (#2363: BOMB 1 spits 3)', fxLive.chunks === 3, `chunks=${fxLive.chunks}`)
const clank = await page.evaluate(() => window.__bdTest.clankProbe())
r.check('#2363 clankProbe: a falling chunk clanks off the seat column (vy flips, counted, stays up)', clank.hit >= 1 && clank.banked === clank.hit && clank.vyUp && clank.settled, JSON.stringify(clank))
await sleep(900)
const fxB = await page.evaluate(() => window.__bdTest.boomFx())
r.check('#2357 chunks hit the deck and bounce (damped, vy sign flipped)', fxB.bounced >= 1, `bounced=${fxB.bounced} chunks=${fxB.chunks}`)
r.check('the FX ride across the screen change (over while soot lands)', (await page.evaluate(() => window.__bdTest.screen())) === 'over')
await page.keyboard.press('KeyX')
await sleep(1200)
const fxAft = await page.evaluate(() => window.__bdTest.boomFx())
const scrAft = await page.evaluate(() => window.__bdTest.screen())
r.check('next run opens scorched but lid-free (decals carry, fx expire)', scrAft === 'play' && fxAft.scorch >= 3 && fxAft.lid === false && fxAft.shrap === 0 && fxAft.chunks === 0 && fxAft.bounced === 0, `scr=${fxAft.scorch} lid=${fxAft.lid} shrap=${fxAft.shrap} chunks=${fxAft.chunks}`)

// #2363: bursts read MIXED and scale with the bomb — deterministic probe
// across bomb indices 0-5 (no screen restarts: the gates below keep their
// own untouched timeline). Union of families ≥ 2 with ~30 rolls is certain.
const mp = await page.evaluate(() => window.__bdTest.matProbe())
r.check('#2363 booms spit more than one material family (probe union ≥2)', mp.mats.split(',').filter(Boolean).length >= 2, mp.mats)
r.check('#2363 chunk count grows 3→6 with the bomb (ceiling 6)', JSON.stringify(mp.counts) === JSON.stringify([3, 4, 5, 6, 6, 6]), JSON.stringify(mp.counts))

// #1812 item 2 — the press-tick law in the REAL view stack, stepped tick-exact
// (wall-clock rAF sampling is too coarse on software-rendered Chrome — the
// first observed frame can land after the spring; sim ticks are the law here).
// #1932 session re-anchor: consent resolving instantly (and faster machines)
// let the partner lead on an RAF tick BEFORE the probe's first read, so
// reading pose beside the first observed truth measured puppeteer round-trip,
// not the law (three partial values on this box, red also on clean main).
// Deterministic instead: park at a clean baseline (no turned key, spring home,
// step 0 — a lone lead strikes itself out and the partner re-leads every 24),
// then capture the whole spring tick-by-tick INSIDE one sync evaluate and
// test the sequence against the STAGGER law: held 4 ticks at the rising edge,
// a mid-swing frame, home under the still-held truth.
const probe = await page.evaluate(() => {
    const T = window.__bdTest
    let parked = false
    for (let t = 0; t < 400 && !parked; t++) {
        T.step(1)
        parked = !T.keyOn()[1] && T.keyPoses()[1] < 0.06 && T.state() && T.state().step === 0 && T.state().bomb === 0
    }
    if (!parked) return null
    const seq = []
    for (let t = 0; t < 300; t++) {
        T.step(1)
        seq.push({ k: T.keyOn()[1], p: T.keyPoses()[1] })
    }
    const i = seq.findIndex((s, j) => s.k && j > 0 && !seq[j - 1].k) // rising edge
    if (i < 0 || i + 26 > seq.length) return null
    return {
        hold: seq.slice(i, i + 4).every((s) => s.p < 0.06), // STAGGER+lag: 4 ticks frozen at the edge (pose rides home, not exactly zero)
        mid: seq[i + 4].p,                                    // first moving frame
        home: seq[i + 25].p,
        truth: seq[i + 25].k,
    }
})
r.check('press tick: seat-1 barrel holds four sim ticks at the truth edge (STAGGER law)',
    probe !== null && probe.hold, probe ? `hold=${probe.hold}` : 'partner never led / never parked')
r.check('mid-swing frame exists then the barrel homes (|pose−1|<=0.06) under the held truth',
    probe !== null && probe.mid > 0.05 && probe.mid < 0.6 && Math.abs(probe.home - 1) <= 0.06 && probe.truth === true,
    probe ? `mid=${probe.mid.toFixed(3)} home=${probe.home.toFixed(3)} truth=${probe.truth}` : 'no span')

// #1812 item 4 — window pre-flash LIVE. hud.pf is cooked by the RAF loop, so
// the probe waits between reads (the #1932 round-trip lesson: sync stepping
// would measure stale frames). Fresh run → the untouched SYNC window answers;
// the partner lead (the first turned key) retires it — the hand-off moment the
// SYNC WINDOW bar takes over.
const pfLive = await page.evaluate(async () => {
    const settle = (ms) => new Promise((res) => setTimeout(res, ms))
    const T = window.__bdTest
    T.start(1207, 1)
    let seen = null
    for (let t = 0; t < 12 && !seen; t++) {
        await settle(100)
        const pf = T.preFlash()
        if (pf && pf.kind === 0) seen = pf
    }
    if (!seen) return null
    let retired = false
    for (let t = 0; t < 30 && !retired; t++) { await settle(100); retired = T.preFlash() === null }
    return { introAtLoad: seen.intro, retired, keyTurned: T.keyOn().some(Boolean) }
})
r.check('#1812 item 4 pre-flash live: untouched SYNC flashes, the first turned key retires it',
    !!pfLive && pfLive.retired && pfLive.keyTurned, JSON.stringify(pfLive))

// #1932 — first-VENT coaching LIVE. The seeded holder law is `(b*7+k)%2`, so
// bomb 0 step 1 always seats holder 1 (worker pattern) and step 2 always
// holder 0 (holder pattern) — the seed picks which kind lands where. One run
// where YOUR seat holds the first vent's bar (amber ring until the real-key
// pin silences it, pixels prove the ring draws), one where the CPU holds and
// YOU seat (the gauge nudge fires exactly on the sim's zone, and your tap
// seals the lesson — after the seal the plate stays quiet).
const ventSeed = (want) => {
    for (let s = 1; s < 19999; s++) {
        const st = createGame(s, 1).bombs[0].steps
        // 'H': step2 VENT (holder 0) behind a step1 CUT to walk through
        // 'W': step1 VENT (holder 1, CPU pins)
        if (want === 'H' && st[1].kind === CUT && st[2].kind === VENT) return s
        if (want === 'W' && st[1].kind === VENT) return s
    }
    return null
}
const seedH = ventSeed('H')
const seedW = ventSeed('W')
r.check('coach seeds found (holder-vent behind a CUT, and worker-vent)', seedH !== null && seedW !== null, `H=${seedH} W=${seedW}`)

const coachProbe = await page.evaluate(async ({ seedH, seedW }) => {
    const T = window.__bdTest
    const settle = (ms) => new Promise((rs) => setTimeout(rs, ms))
    const ringBand = () => {
        const cv = document.querySelector('canvas')
        const g = cv.getContext('2d')
        let n = 0
        // columns OUTSIDE the holder bar's own amber border (x=118/138):
        // only the coach ring (stroke at x=112/144 + glow) lights these.
        for (const [x0, x1] of [[104, 116], [140, 152]]) {
            const d = g.getImageData(x0, 178, x1 - x0, 94).data
            for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] > 110 && d[i] - d[i + 2] > 70) n++
        }
        return n
    }
    const out = { ringMax: 0, ringAfter: 0 }
    // solo seats need the HUMAN hand — join SYNC key turns and walk/snip the
    // CUT with real edges until the step machine hands us the vent (KIND ids:
    // SYNC 0 / CUT 1 / VENT 2 — the same integers probeStep reports).
    const joinSmart = async () => {
        const t = Date.now()
        while (Date.now() - t < 12000) {
            const ps = T.probeStep()
            if (!ps) return false
            if (ps.kind === 2) return true
            if (ps.kind === 0) {
                // join the partner's lead, never pre-turn our own key (a lone
                // key self-strikes on the window — blind spam was a strike farm)
                if (ps.keys[1] && !ps.keys[0]) { T.press('Space'); await settle(20); T.release('Space'); await settle(40) }
                else await settle(16)
            } else if (ps.sel[0] !== ps.color) { T.press('ArrowUp'); await settle(20); T.release('ArrowUp'); await settle(80) }
            else { T.press('Space'); await settle(20); T.release('Space'); await settle(80) }
        }
        return false
    }
    // — holder run: you ring, you pin, partner seals —
    T.start(seedH, 1)
    await settle(250)
    const reachedH = await joinSmart()
    // #1812 item 1: the teach panel covers the board while it is up — a real
    // player dismisses it with any press; fire one now (KeyJ maps to nothing)
    // so the ring pixels we sample are the ring, not the panel.
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }))
    await settle(80)
    const hLog = []
    let pinned = false
    const t0 = Date.now()
    while (Date.now() - t0 < 14000) {
        const c = T.coach()
        hLog.push({ c, ta: T.ventTaught() })
        if (c && c.pulseBar && !c.intro && !pinned) {
            // live & unpinned: let the ring pulse a few frames, prove it on
            // pixels, THEN obey it — a player reads the card during READ-STEP
            // first, and the ring only draws on live ticks.
            out.ringMax = Math.max(out.ringMax, ringBand())
            await settle(140)
            out.ringMax = Math.max(out.ringMax, ringBand())
            await settle(140)
            out.ringMax = Math.max(out.ringMax, ringBand())
            T.press('KeyB'); pinned = true
            await settle(140)
            out.ringAfter = ringBand()
        }
        if (pinned && T.ventTaught()) break
        if (T.state() && T.state().done) break
        await settle(16)
    }
    if (pinned) T.release('KeyB')
    out.reachedH = reachedH
    const hc = hLog.map((x) => x.c).filter(Boolean)
    const firstHeld = hc.findIndex((x) => x.held)
    let quietAfterTaught = T.ventTaught()
    for (let i = 0; i < 6 && quietAfterTaught; i++) { quietAfterTaught = quietAfterTaught && T.coach() === null; await settle(16) }
    out.holder = {
        n: hc.length,
        allHold: hc.length > 0 && hc.every((x) => x.role === 'HOLD' && x.card.includes('YOU HOLD')),
        introSeen: hc.some((x) => x.intro),
        pulseBefore: hc.some((x) => x.pulseBar === true),
        pinSeen: firstHeld >= 0,
        silentAfterPin: firstHeld >= 0 && hc.slice(firstHeld).every((x) => x.pulseBar === false),
        taught: T.ventTaught(),
        quietAfterTaught,
    }
    // — worker run: CPU pins, the nudge fires in-zone, your tap seals —
    T.start(seedW, 1)
    await settle(250)
    const reachedW = await joinSmart()
    // #1812 item 1: same courtesy before the worker lesson (the panel would
    // otherwise sit over the dial for the whole first vent).
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }))
    await settle(80)
    const wLog = []
    const t1 = Date.now()
    let tapped = false
    while (Date.now() - t1 < 14000) {
        const c = T.coach()
        wLog.push({ c, ta: T.ventTaught() })
        if (c && c.inZone && !T.ventTaught()) {
            tapped = true
            T.press('Space'); await settle(20); T.release('Space'); await settle(20)
        } else if (!T.ventTaught()) await settle(16)
        if (T.ventTaught()) break
        if (T.state() && T.state().done) break
    }
    out.reachedW = reachedW
    const wc = wLog.map((x) => x.c).filter(Boolean)
    out.worker = {
        n: wc.length, tapped,
        allSeat: wc.length > 0 && wc.every((x) => x.role === 'SEAT' && x.card.includes('YOU SEAT')),
        cpuHeld: wc.some((x) => x.held === true),
        tapPulse: wc.some((x) => x.pulseGauge === true),
        outPulse: wc.some((x) => x.pulseGauge === false),
        taught: T.ventTaught(),
    }
    return out
}, { seedH, seedW })

r.check('#1932 holder lesson live: coach says YOU HOLD the whole window, card shows through READ-STEP',
    !!coachProbe.holder && coachProbe.reachedH && coachProbe.holder.n > 0 && coachProbe.holder.allHold && coachProbe.holder.introSeen,
    JSON.stringify(coachProbe.holder))
r.check('#1932 the bar rings before the pin and goes silent under it (state + pixels)',
    coachProbe.holder.pulseBefore && coachProbe.holder.pinSeen && coachProbe.holder.silentAfterPin
    && coachProbe.ringMax >= 60 && coachProbe.ringAfter <= 10,
    `ringMax=${coachProbe.ringMax} ringAfter=${coachProbe.ringAfter}`)
r.check('#1932 sealing latches the lesson — the plate stays quiet after',
    coachProbe.holder.taught && coachProbe.holder.quietAfterTaught, JSON.stringify(coachProbe.holder))
r.check('#1932 worker lesson live: YOU SEAT + CPU pin visible + tap nudge fires exactly in/out of zone',
    !!coachProbe.worker && coachProbe.reachedW && coachProbe.worker.allSeat && coachProbe.worker.cpuHeld
    && coachProbe.worker.tapPulse && coachProbe.worker.outPulse && coachProbe.worker.tapped && coachProbe.worker.taught,
    JSON.stringify(coachProbe.worker))
await page.screenshot({ path: '/tmp/forge/bd-coach.png' })

// #12080 gap-0 slice 2 — THE PHONE RELAY CARRIES THE FIRST-VENT LESSON.
// A real phone context (390x844, touch, portrait): the strip mounts under the
// letterboxed face, the solver walks to the run's first VENT, and the panel's
// own rows appear in the DOM at phone sizes — the face's 7-9px plate type is
// the 3-4-screen-px band this relays. The only key pressed after the run
// opens is ShiftLeft — before the panel rises, it is unmapped in S1 and
// cannot dismiss a panel that is not up (it only hides the pad the tap
// re-showed); no lesson input is ever spent while the panel is up.
{
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    const ppage = await pctx.newPage()
    ppage.on('pageerror', (e) => errs.push(String(e)))
    ppage.on('console', (m) => { if (m.type() === 'error' && !/favicon|DevTools|AutoPlayback|ERR_NAME_NOT_RESOLVED/i.test(m.text())) errs.push(m.text()) })
    await ppage.goto(URL, { waitUntil: 'load' })
    await ppage.waitForFunction('!!window.__bdTest', null, { timeout: 30000 })
    await ppage.keyboard.press('Space') // attract -> select
    await sleep(300)
    await ppage.keyboard.press('Space') // select (solo) -> start
    await sleep(600)
    // consent gate: fresh context = virgin storage — Escape declines ("play on")
    if (await ppage.evaluate(() => !!document.querySelector('[data-auto-record-gate]'))) await ppage.keyboard.press('Escape')
    await sleep(900)
    r.check('phone: the run opens on the portrait page', (await ppage.evaluate(() => window.__bdTest.screen())) === 'play')
    // #1147 RotateHint rides portrait + wide canvas, and ANY pointerdown on
    // the page answers it (#8732 capture-phase law) — including the tap
    // itself, which unmounts the card before its own dismiss button's click
    // can land (page.tap(selector) times out on the detached element — the
    // button is answered out from under itself by design). This leg starts
    // with trusted KEYS, so the card a real player's start-tap already
    // answered would sit over the live run. A bare touchscreen.tap answers
    // it the way a real phone's tap does — and it stays honest: the panel is
    // not up yet (the solver has not reached VENT), so no lesson input is
    // spent. The tap's touchstart re-shows the pad (#290); a trusted
    // ShiftLeft keydown hides it again — ShiftLeft is unmapped in S1 and the
    // panel is not up, so nothing else moves.
    await ppage.touchscreen.tap(195, 422)
    await sleep(200)
    await ppage.keyboard.press('ShiftLeft')
    await sleep(150)
    const pVent = await ppage.evaluate(() => {
        for (let i = 0; i < 900; i++) {
            window.__bdTest.solve(1)
            const st = window.__bdTest.probeStep()
            if (st && st.kind === 2) return { ok: true, holder: st.holder }
        }
        return { ok: false }
    })
    r.check('phone: the solver walks to the first VENT', pVent.ok, JSON.stringify(pVent))
    await sleep(600) // one paint frame + the relay's 150ms poll
    const relay = await ppage.evaluate(() => {
        // the finder reads the panel's OWN bar line, not a hardcoded verb: the
        // solo panel says `YOU PIN THE BAR` when the human holds and `CPU
        // PARTNER PINS THE BAR` when the partner does — a fixed string missed
        // half the seeds (#12080 gap-0 slice 3 found it flaking).
        const p = window.__bdTest.panel()
        if (!p) return null
        const strip = [...document.querySelectorAll('div')]
            .find((d) => typeof d.className === 'string' && d.className.includes('z-40') && d.textContent.includes(p.bar))
        const rect = strip ? strip.getBoundingClientRect() : null
        const cv = document.querySelector('canvas').getBoundingClientRect()
        if (!strip) return null
        return {
            text: strip.textContent,
            panel: p,
            width: Math.round(rect.width),
            below: rect.top >= cv.bottom - 1,
            events: getComputedStyle(strip).pointerEvents,
        }
    })
    r.check('phone: the relay mounts under the face and stays pointer-transparent',
        !!relay && relay.below && relay.events === 'none' && relay.width >= 300 && relay.width <= 390,
        relay ? `w=${relay.width} below=${relay.below} pe=${relay.events}` : 'no strip')
    // the strip must carry E.ventPanel's OWN words, verbatim — holder-aware
    // (a CPU-holder run says "IT HOLDS THE BAR FOR YOU", no side row)
    r.check('phone: the relay carries the lesson rows — bar, subs, needle, dismissal',
        !!relay && relay.text.includes(relay.panel.bar) && relay.text.includes(relay.panel.barSub)
        && relay.text.includes(relay.panel.needle) && relay.text.includes(relay.panel.needleSub)
        && relay.text.includes('PRESS ANY KEY TO DEFUSE THE LESSON'),
        relay ? relay.text.slice(0, 140) : 'no strip')
    // the panel branch owns the slot: its dismissal line is up, and the coach
    // card ('YOU HOLD THE BAR' when the human holds) is NOT stacked under it.
    r.check('phone: the panel REPLACES the coach card — one lesson block, never two',
        !!relay && relay.text.includes('PRESS ANY KEY TO DEFUSE THE LESSON') && !relay.text.includes('YOU HOLD THE BAR'),
        relay ? relay.text.slice(0, 140) : 'no strip')
    // let the solver's last cut banner (50 ticks) expire before the proof
    // shot — the banner rides over the panel's dim, and the shot is for the
    // relay's readability, not the walk's tail. The panel stays up: no input.
    await sleep(1200)
    await ppage.screenshot({ path: '/tmp/forge/bd-relay-panel.png' })
    await pctx.close()
}

// #12080 gap-0 slice 3 — THE PHONE RELAY CARRIES THE RESULT CARD.
// The card that closes a run was the one screen a phone player could not
// read: facts() used to answer null the moment gs.done flipped and the
// strip mounted play-only, so the KABOOM / win-tally words (8-9px on the
// face, 3-4 screen px inside the letterbox) vanished with the strip. This
// leg walks both endings at 390x844: a forced boom to the KABOOM card,
// then a retry + solver win to the tally salad's landing.
{
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    const ppage = await pctx.newPage()
    ppage.on('pageerror', (e) => errs.push(String(e)))
    ppage.on('console', (m) => { if (m.type() === 'error' && !/favicon|DevTools|AutoPlayback|ERR_NAME_NOT_RESOLVED/i.test(m.text())) errs.push(m.text()) })
    await ppage.goto(URL, { waitUntil: 'load' })
    await ppage.waitForFunction('!!window.__bdTest', null, { timeout: 30000 })
    await ppage.keyboard.press('Space') // attract -> select
    await sleep(300)
    await ppage.keyboard.press('Space') // select (solo) -> start
    await sleep(600)
    // consent gate: fresh context = virgin storage — Escape declines ("play on")
    if (await ppage.evaluate(() => !!document.querySelector('[data-auto-record-gate]'))) await ppage.keyboard.press('Escape')
    await sleep(900)
    // RotateHint answers any pointerdown (#8732 capture-phase law) — the bare
    // tap is the phone's way, same as the slice-2 leg above.
    await ppage.touchscreen.tap(195, 422)
    await sleep(200)
    await ppage.keyboard.press('ShiftLeft')
    await sleep(150)
    // ---- LOSS: force the fuse, step to the KABOOM card
    await ppage.evaluate(() => window.__bdTest.boomNow())
    const loss = await ppage.evaluate(() => {
        for (let i = 0; i < 900; i++) {
            window.__bdTest.step(1)
            const s = window.__bdTest.state()
            if (s && s.done) return s
        }
        return null
    })
    r.check('phone: the forced boom ends the run on the loss card', !!loss && loss.done && !loss.won, JSON.stringify(loss))
    await sleep(500) // the loop flips play -> over
    await sleep(700) // the card's 700 ms lockout + a blink frame
    const kaboom = await ppage.evaluate(() => {
        const strip = [...document.querySelectorAll('div')]
            .find((d) => typeof d.className === 'string' && d.className.includes('z-40') && d.textContent.includes('KABOOM'))
        if (!strip) return null
        const rect = strip.getBoundingClientRect()
        const cv = document.querySelector('canvas').getBoundingClientRect()
        return { text: strip.textContent, below: rect.top >= cv.bottom - 1, events: getComputedStyle(strip).pointerEvents }
    })
    r.check('phone: the relay mounts under the face on the OVER screen, pointer-transparent',
        !!kaboom && kaboom.below && kaboom.events === 'none', kaboom ? `below=${kaboom.below} pe=${kaboom.events}` : 'no strip')
    r.check('phone: the KABOOM card relays — title, the bomb that ate the clock, score, retry',
        !!kaboom && kaboom.text.includes('KABOOM') && kaboom.text.includes(`THE CLOCK WON ON BOMB ${loss.bomb + 1}`)
        && kaboom.text.includes(String(loss.score).padStart(5, '0')) && kaboom.text.includes('TRY AGAIN — ANY KEY'),
        kaboom ? kaboom.text.slice(0, 140) : 'no strip')
    await ppage.screenshot({ path: '/tmp/forge/bd-relay-kaboom.png' })
    // ---- WIN: retry with an unmapped key, solve to the salad's landing
    await ppage.keyboard.press('KeyZ')
    await sleep(900)
    const win = await ppage.evaluate(() => {
        for (let i = 0; i < 30000; i++) {
            window.__bdTest.solve(1)
            const s = window.__bdTest.state()
            if (s && s.done) return s
        }
        return null
    })
    r.check('phone: the solver walks the retry to a win', !!win && win.done && win.won, JSON.stringify(win))
    await sleep(400)
    await sleep(3300) // the salad rolls: 3 lines * 620 + 780 total = 2640 ms
    const tally = await ppage.evaluate(() => window.__bdTest.tally())
    const won = await ppage.evaluate(() => {
        const strip = [...document.querySelectorAll('div')]
            .find((d) => typeof d.className === 'string' && d.className.includes('z-40') && d.textContent.includes('ALL BOMBS DEFUSED'))
        if (!strip) return null
        return { text: strip.textContent }
    })
    const ledger = await ppage.evaluate(() => window.__bdTest.winTally().map((l) => String(l.value).padStart(5, '0')))
    r.check('phone: the win card relays — title, the honest reason line, TOTAL',
        !!won && won.text.includes('ALL BOMBS DEFUSED') && (won.text.includes('CLEAN RUN') || won.text.includes('RUN CLEARED'))
        && won.text.includes('TOTAL') && won.text.includes(String(tally.total).padStart(5, '0')),
        won ? won.text.slice(0, 160) : 'no strip')
    r.check('phone: every landed tally row relays the ledger value — BOMB 1..3',
        !!won && ledger.length === 3 && ledger.every((v) => won.text.includes(v)) && won.text.includes('BOMB 1') && won.text.includes('BOMB 3'),
        won ? `ledger=${ledger.join(',')} text=${won.text.slice(0, 120)}` : 'no strip')
    await ppage.screenshot({ path: '/tmp/forge/bd-relay-win.png' })
    await pctx.close()
}

r.check('zero page errors across the drive', errs.length === 0, errs.join(' | '))

await r.exit(browser)
