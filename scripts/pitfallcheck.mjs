// pitfallcheck — the jungle can finally be WON (#4894).
//
// PITFALL shipped without an ending: `gameOver` could only ever mean the clock
// hit zero or the last life went out. This gate proves the escape endings the
// 1982 original scored at the canopy ladder:
//
//   * screen 0 is the way home — plain ground, a cream ladder at the left edge,
//     a dark opening punched in the canopy above it (pixel-proven, not asserted);
//   * climbing to the canopy ENDS the run escaped, and the bonus is the law:
//     0–9 treasures → no bonus, exactly 10 → +10,000, 31 → +10,000,
//     all 32 → +20,000;
//   * the ladder cannot be reached by jumping (apex check), climbing it mid-run
//     can be broken off sideways or downward without escaping, and the
//     attract-mode AI can never escape (it climbs the wall ladder when
//     underground — the ladder's top is the jungle floor, not the way out;
//     a self-winning demo is a broken demo);
//   * a keypress after the win restarts a clean run, and the state hash is
//     honest: same script twice → same hash;
//   * any key OUT OF THE ATTRACT starts a fresh run, not the demo's mid-run
//     (#4964: the AI's Harry is mid-run with the clock burning — joining
//     him is not starting; every run drops new on screen 0, on the surface);
//   * every score drain is SEEN (#4964: the readout flashes and the deduction
//     floats where the loss happened — a raw clamp site is a silent drain, and
//     the source gate keeps drainScore the one path);
//   * the first run is legible (#4964: a six-second goal card on screen 0
//     names what ends the run — never in attract, never off screen 0 — and a
//     ladder within reach-but-not-lined-up lights a column and says LINE UP;
//     the 15px grab law itself is untouched);
//   * the screen fuse pays once (#4995: every screen is a 30-second countdown,
//     crossing its border pays secsLeft × 10, and the law is FIRST-VISIT-ONLY —
//     the paid set makes the border ping-pong unfarmable; death does not refund
//     a screen, only a fresh run does; the burn bar under the lives reads it);
//   * the jungle raises its pace every trip (#5035: 26 distinct screens = one
//     trip around the original's circuit, and each trip steps the world clock
//     up 12.5% to a cap of 1.5× — logs roll faster, gators snap faster, the
//     fuse burns faster and pays less; derived from the paid set, so border
//     ping-pong can't farm the ramp either);
//
// `--mutate` re-plants its load-bearing lies (tiers swapped, 10-threshold
// moved, escape disabled, the four river laws — sunk mount, swim-not-
// cave, width-coupled gangs, mercy; #4915/#4921 — the four cavern laws —
// floor-open, swim entry, route honesty, cave stagger; #4930 — the depth tier
// both ways; #4943 — and the death-reset at the landing and the eased
// squash; #4951 — the vine/spin laws; #4985 — and the screen fuse's
// first-visit law; #4995; #5035 — farmable trip counting and the opened
// pace cap; #5052 — the reopened grab net, the silenced near-miss and the
// blinded reel; #5062 — the wail, the ping, the glug and the yodel, each
// deafened in its own event; #4930 — the quick-climb opening from the
// surface; #7163 — the wall read backwards, the pits' ladder forgotten, the
// cave floor's hop closed, the border's depth forgotten, the ladder's way up
// and way down, the bottom dismount's flag and the fall gate);
// each MUST turn this file red. Commit before running mutants (plant()
// rewrites tracked files — mutateguard, #2047).
//
//   npm run dev            (slot port; DEV_PORT is read)
//   npm run pitfallcheck
//   npm run pitfallcheck -- --mutate

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { launch, requireDevServer, Report, opt } from './lib/harness.mjs'
import { plant, pull } from './lib/mutateguard.mjs'

const ARGV = process.argv.slice(2)
const GAME_URL = opt(ARGV, '--url', `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/pitfall`)
const GAME_FILE = 'src/games/Pitfall/index.jsx'
const RIVER_FILE = 'src/games/Pitfall/river.js'

const sleep = (ms) => new Promise(res => setTimeout(res, ms))
await requireDevServer(GAME_URL)
const browser = await launch()
const r = new Report('pitfallcheck')
const errors = []
const page = await browser.newPage()
page.on('pageerror', (e) => errors.push(String(e.message || e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(GAME_URL, { waitUntil: 'networkidle' })

// wait for the contract to expose itself
let up = false
for (let i = 0; i < 100 && !up; i++) {
    try { up = await page.evaluate(() => window.__game?.meta?.id === 'pitfall') } catch { /* booting */ }
    if (!up) await sleep(100)
}
r.check('boots: contract __game.meta.id === pitfall', up)
r.check('page errors: none', errors.length === 0, errors.slice(0, 3).join(' | '))

const S = () => page.evaluate(() => window.__game.state())

{ // #12278 — the attract opens where a run opens: screen 0, on the surface.
    // The old #4936 cavern drop trapped the reel (no surfacing law + pinned
    // Up/Down + the underground 3-hop wrap = a ~1.2s two-screen strobe with
    // the score frozen), so the shelf card now reads the jungle floor — the
    // same first frame a player's run gets. The sample must land at the boot
    // moment, and a wall-clock sample is not
    // that — the page's own real-time rAF loop runs the attract at display
    // pace from mount, so by the time a sample lands the reel can have walked
    // far off screen 0 (the observed s=253 — the reel had crossed the
    // 3-screen shortcut before the sample ran). Hold every rAF callback with
    // an init script, so no free frame can advance the game before the
    // contract latch lands; re-seat the page, latch at gameTime === 0, tick
    // the attract twice (the opening is the surface start — two ticks prove
    // the drop-in, not a cavern reposition), sample, restore the real rAF,
    // then hand the loop back — harness-only, the game file is untouched.
    // Hold rAF the honest way: patch requestAnimationFrame AND cancelAnimationFrame
    // together, so the React cleanup of the StrictMode double-mount actually
    // drops the stale loop from the queue (a bare rAF shim can't be canceled —
    // native cancel can't see fake ids — and resurrected the stale loop,
    // doubling the sim and freezing the canvas).
    const rafShim = await page.addInitScript(() => {
        window.__pitRafSeq = 0
        window.__pitRaf = []
        window.__realRaf = window.requestAnimationFrame.bind(window)
        window.__realCancel = window.cancelAnimationFrame.bind(window)
        window.requestAnimationFrame = (cb) => {
            const id = ++window.__pitRafSeq
            window.__pitRaf.push({ id, cb })
            return id
        }
        window.cancelAnimationFrame = (id) => {
            window.__pitRaf = window.__pitRaf.filter((p) => p.id !== id)
        }
        window.__restoreRaf = () => {
            window.requestAnimationFrame = window.__realRaf
            window.cancelAnimationFrame = window.__realCancel
            const pending = window.__pitRaf.splice(0)
            for (const { cb } of pending) window.__realRaf(cb)
        }
    })
    await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 100; i++) {
        try {
            if (await page.evaluate(() => window.__game?.meta?.id === 'pitfall')) break
        } catch { /* booting */ }
        await sleep(100)
    }
    const a0 = await page.evaluate(() => {
        const g = window.__game
        g.step({}, 0) // zero-tick: latch the loop at gameTime === 0
        try {
            g.step({}, 2) // two ticks: the reposition law fires at gameTime === 1
            return g.state()
        } finally {
            g.release() // hand the loop back — the later pixel gates need it
        }
    })
    // Hand the loop its first frames back (the init script held it), or the
    // later pixel gates would sample a frozen canvas.
    await page.evaluate(() => window.__restoreRaf())
    // The shim must not leak into the later lite=1 re-navigations at the end
    // of this file — a stale hold would freeze their canvases.
    await rafShim.dispose()
    r.check('#12278 the attract opens on the surface of screen 0 (the shelf card reads the jungle floor)',
        a0.screen === 0 && a0.y <= 460, JSON.stringify({ s: a0.screen, y: a0.y }))
}

{ // #12278 — the reel surfaces: an underground episode ends at the ladder.
    // The trapped reel walked borders forever; the dance reel that replaced
    // it grabbed and dropped the ladder at the first right key (the surface
    // branch pinned ArrowRight mid-climb, and the ladder's step-off law took
    // it). Both died here: a fall under must come back up.
    const page1b = await browser.newPage()
    await page1b.goto(GAME_URL, { waitUntil: 'networkidle' })
    let up1b = false
    for (let i = 0; i < 100 && !up1b; i++) {
        try { up1b = await page1b.evaluate(() => !!window.__game) } catch { /* booting */ }
        if (!up1b) await sleep(100)
    }
    const surf = await page1b.evaluate(() => {
        const g = window.__game
        let sawUnder = false, surfaced = false
        for (let i = 0; i < 400; i++) {
            g.step({})
            const y = g.state().y
            if (y > 530) sawUnder = true
            else if (sawUnder && y <= 460) { surfaced = true; break }
        }
        return { sawUnder, surfaced }
    })
    r.check('#12278 the reel surfaces from a cave fall (the underground episode ends at the ladder)',
        up1b && surf.sawUnder && surf.surfaced, JSON.stringify(surf))
    await page1b.close()
}

// drive helper: walk to the ladder and climb until done or guard ticks run out
const climbToTop = (guard = 500) => page.evaluate(async (g) => {
    const g1 = window.__game
    let s = g1.state()
    let n = 0
    while (s.x > 42 && n < 40 && !s.done) { g1.step({ left: true }); s = g1.state(); n++ }
    while (!s.done && n < g) { g1.step({ up: true }); s = g1.state(); n++ }
    return s
}, guard)

const escapeWith = async (nTreasures) => {
    await page.evaluate((n) => {
        window.__game.reset(0)
        if (n > 0) window.__pitfallTest.collect(n)
    }, nTreasures)
    return climbToTop()
}

// ------------------------------------------------------------------- rules ----
r.check('screen 0 is plain ground (the way home is not a trap)', (await S()).room === 'ground' || (await page.evaluate(() => window.__game.reset(0).room)) === 'ground')

{ // up-key at the start (x=50, outside the ladder zone) must grab nothing
    const s0 = await page.evaluate(() => window.__game.reset(0))
    const s = await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__game.step({ up: true }); return window.__game.state() })
    r.check('no accidental escape: Up at spawn climbs nothing', !s.escaped && !s.done && s.pstate !== 'climb', `pstate=${s.pstate} x=${s.x}`)
    r.check('reset is clean (score 2000, lives 3, screen 0, tick 0)', s0.tick === 0 && s0.score === 2000 && s0.lives === 3 && s0.screen === 0 && !s0.done)
}

{ // #5069 — the reach trio belongs to the run. The contract's seed-7 drive
  //   fires a near-miss cue at tick 60; restartRun used to leave
  //   reachT/reachBlip/reachFires behind, so a second reset(7) on one page
  //   started with a stale counter (contractcheck's two-runs law went
  //   non-deterministic: reachFires 2 vs 4). Drive to a fire, reset, demand zero.
    const fired = await page.evaluate(() => {
        const g = window.__game
        // the contract's own seed-7 drive pattern (scripts/lib/contractGames.mjs)
        const pad = (i) => ({ right: i % 240 < 40, left: i % 240 >= 48 && i % 240 < 56,
            up: i % 240 >= 64 && i % 240 < 128, down: i % 240 >= 128 && i % 240 < 136,
            a: i % 24 < 3 })
        g.reset(7)
        for (let i = 0; i < 100; i++) g.step(pad(i))
        return g.state().reachFires
    })
    const fresh = await page.evaluate(() => window.__game.reset(7))
    r.check('#5069 reset clears the reach trio after a near-miss fired',
        fired >= 1 && fresh.reachT === 0 && fresh.reachFires === 0,
        `fired=${fired} reachT=${fresh.reachT} reachFires=${fresh.reachFires}`)
}

{ // ------------------------------------------- #9336 the liana's body ----
    // The hairline draw (6px bezier rope, 5px dot knot, 6x2 wink tick) read as
    // a crack in the sky at the letterbox scale — a phone and the 1280 deck
    // both run ~0.4-0.7, so 6 world px landed at ~2-4 device px. The fix is
    // draw-only (the pendulum, the honest grab box and the hash hear zero
    // bytes), so the proof is the draw's own source pinned here in the same
    // idiom as the #5052 pins below, plus the before/after stills in
    // docs/shots/pitfall/. A canvas look-leg was attempted four times and
    // dropped: this harness boots the page behind a held-rAF shim for the
    // attract sample and the drawing loop never comes back for a live frame
    // (g.step moves the sim, never the canvas), so a held-canvas proof would
    // be a flake factory — the stills carry the picture, these pins carry the
    // regression.
    const src = readFileSync(GAME_FILE, 'utf8')
    r.check('#9336 the band is a stepped 8px color-RAM chain (the old rope was a 6px stroke)',
        src.includes('ctx.fillRect(cx - 4, cy - 4, 8, 8)') &&
        src.includes('for (let s = 0; s <= obj.length; s += 6)'))
    r.check('#9336 the band carries a continuous dark spine (rope texture, not a flat stick)',
        src.includes('ctx.fillRect(cx - 1, cy - 1, 3, 3)'))
    // #9819 r4 item 3 supersedes the 40px bead law: the round-4 frame read the
    // rope as a bare diagonal with six beads, so the leaves now step every 24px
    // with a clumped tooth and a darker interclump on the far side (the
    // canopy's own tooth language). Still draw-time only — the pins below the
    // band/spine/wink keep proving #9336's chain, spine and knot.
    r.check('#9819 r4 leaf nodes step every 24px down the swing with an interclump (the 40px beads read as bare rope)',
        src.includes('for (let s = 24; s < obj.length - 16; s += 24)') &&
        src.includes('const side = (Math.floor(s / 24) % 2 === 0) ? 1 : -1') &&
        src.includes('ctx.fillRect(mx - 3, my - 3, 6, 6)'))
    r.check('#9336 the tip knot is a 12px node and the wink flashes it 16px white',
        src.includes('const k = wink ? 16 : 12') &&
        src.includes("ctx.fillStyle = wink ? '#FFFFFF' : '#646410'") &&
        src.includes('ctx.fillRect(tipX - k / 2, tipY - k / 2, k, k)'))
    r.check('#9336 the wink gate is the #4964 law untouched (lead window, grounded, returning)',
        src.includes('tipX - player.x > VINE_LEAD_LO && tipX - player.x < VINE_LEAD_HI &&') &&
        src.includes('tipY > VINE_OFFER_Y && obj.vAngle < 0 && (gameTime % 8) < 4'))
}

{ // the ladder is DRAWN — cream rungs on screen 0, dark canopy hole above.
    // The canvas letterboxes the 800x600 world at scale*0.9 with trans offsets
    // (draw()'s own math) — reproduce it exactly, then sample a rung (24px of
    // world width survives device scaling) and the hole's centre well inside
    // the content box, so letterbox black can never answer for either.
    await page.evaluate(() => window.__game.reset(0))
    await sleep(120)
    const px = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        const g = c.getContext('2d')
        const dpr = window.devicePixelRatio || 1
        const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
        const tx = (c.width / dpr - 800 * sc) / 2
        const ty = (c.height / dpr - 600 * sc) / 2
        const at = (wx, wy) => {
            const x = Math.round((tx + wx * sc) * dpr)
            const y = Math.round((ty + wy * sc) * dpr)
            const p = g.getImageData(x, y, 2, 2).data
            return [p[0], p[1], p[2]]
        }
        // #9336 — the rung anchor was a fixed y=269 and the rung phase moved:
        // the gate sampled a 1px gap between rungs and read sky. Scan the
        // ladder column's y-window instead: a cream rung anywhere in it is
        // the rung the law paints, at any phase.
        let rung = at(30, 269)
        for (let wy = 250; wy <= 290 && !(rung[0] > 220 && rung[1] > 220 && rung[2] > 220); wy += 1) {
            rung = at(30, wy)
        }
        return { rung, hole: at(30, 135), ground: at(60, 420) }
    })
    const near = (c, t) => Math.abs(c[0] - t[0]) <= 16 && Math.abs(c[1] - t[1]) <= 16 && Math.abs(c[2] - t[2]) <= 16
    r.check('the WAY OUT ladder paints cream rungs on screen 0', near(px.rung, [0xEC, 0xEC, 0xEC]), JSON.stringify(px.rung))
    r.check('a dark opening sits above the ladder top, in content not letterbox', near(px.hole, [0, 0, 0]) && px.ground[0] + px.ground[1] + px.ground[2] > 90, JSON.stringify(px))
}


{ // escape with nothing: ends the run, no bonus (a finish, not a win-tier)
    const s = await escapeWith(0)
    r.check('climb to canopy ends the run escaped', s.done && s.escaped, `done=${s.done} escaped=${s.escaped}`)
    r.check('0 treasures → no bonus', s.bonus === 0 && s.score === 2000, `bonus=${s.bonus} score=${s.score}`)
    r.check('0 treasures escapes the tier below ten (9 → no bonus)', (await escapeWith(9)).bonus === 0)
    r.check('exactly 10 → +10,000', await (async () => { const s = await escapeWith(10); return s.bonus === 10000 && s.score === 12000 })())
    r.check('31 treasures → still the 10k tier', (await escapeWith(31)).bonus === 10000)
    const sAll = await escapeWith(32)
    r.check('ALL 32 → +20,000', sAll.bonus === 20000 && sAll.score === 22000, `bonus=${sAll.bonus} score=${sAll.score}`)
}

{ // climbing is breakable: sideways step-off at mid-height must not escape
    await page.evaluate(() => window.__game.reset(0))
    const s = await page.evaluate(() => {
        const g = window.__game
        let st = g.state()
        let n = 0
        while (st.x > 42 && n < 40) { g.step({ left: true }); st = g.state(); n++ }
        for (let i = 0; i < 30; i++) g.step({ up: true }) // ~60px up the ladder
        g.step({ right: true })
        return g.state()
    })
    r.check('step-off sideways mid-climb leaves the ladder, run continues', s.pstate === 'jump' && !s.escaped && !s.done, `pstate=${s.pstate}`)
}

{ // Down at the foot grabs and immediately steps off — no fall, no escape
    const s = await page.evaluate(() => {
        window.__game.reset(0)
        for (let i = 0; i < 6; i++) window.__game.step({ down: true })
        return window.__game.state()
    })
    r.check('Down at the ladder foot grabs and steps off (bottom IS the ground)', s.pstate === 'idle' && !s.done && !s.escaped, `pstate=${s.pstate}`)
}

{ // the canopy is out of jump-reach: no accidental escapes via the top
    const apex = await page.evaluate(() => {
        window.__game.reset(0)
        let minY = 999
        for (let i = 0; i < 40; i++) { window.__game.step({ a: i < 2 }); const y = window.__game.state().y; if (y < minY) minY = y }
        return minY
    })
    r.check('jump apex stays below the canopy rung (y > 140)', apex > 140, `apex y=${apex}`)
}

{ // attract mode can never win: fresh page, contract up-steps must climb nothing
    const page2 = await browser.newPage()
    await page2.goto(GAME_URL, { waitUntil: 'networkidle' })
    let up2 = false
    for (let i = 0; i < 100 && !up2; i++) {
        try { up2 = await page2.evaluate(() => !!window.__game) } catch { /* booting */ }
        if (!up2) await sleep(100)
    }
    const s2 = await page2.evaluate(() => { for (let i = 0; i < 200; i++) window.__game.step({ up: true }); return window.__game.state() })
    r.check('attract mode cannot escape (self-winning demo is a broken demo)', up2 && !s2.escaped && !s2.done, `done=${s2.done}`)
    await page2.close()
}

{ // #4964 — any key out of the attract starts a FRESH run: the demo leaves
    // Harry mid-run with the clock burning (since #12278 that is the surface
    // of screen 0, not the cavern), so joining him is not starting. Fresh
    // page, drive the attract through the contract (the loop
    // latch holds it), then a REAL keypress — the human path, not a hook.
    const page3 = await browser.newPage()
    await page3.goto(GAME_URL, { waitUntil: 'networkidle' })
    let up3 = false
    for (let i = 0; i < 100 && !up3; i++) {
        try { up3 = await page3.evaluate(() => !!window.__game) } catch { /* booting */ }
        if (!up3) await sleep(100)
    }
    // Let the demo play its opening act: the reel walks the surface of screen
    // 0 (#12278 — the opening is the run's opening) and the clock burns a
    // tick per second of world time.
    const a = await page3.evaluate(() => { for (let i = 0; i < 150; i++) window.__game.step({}); return window.__game.state() })
    // #12278 amendment: the premise moved with the opening. The demo's Harry
    // is on the surface (y === 450) of screen 0 with the clock burning — the
    // layer a fresh run starts on, not the cavern layer of the trapped reel.
    const premise = up3 && a.tick >= 140 && a.screen === 0 && a.y === 450 && a.timeLeft <= 1198
    await page3.keyboard.press('Enter')
    await sleep(50)
    const s = await page3.evaluate(() => window.__game.state())
    r.check('#4964 attract premise: the demo leaves Harry on the surface of screen 0, clock burning',
        premise, JSON.stringify({ tick: a.tick, y: a.y, tl: a.timeLeft, s: a.screen }))
    r.check('#4964 any key starts a FRESH run (screen 0, surface y=450, score 2000, lives 3, clock full)',
        s.screen === 0 && s.y === 450 && s.score === 2000 && s.lives === 3 && s.timeLeft >= 1190 && s.tick < 30 && !s.done,
        JSON.stringify({ s: s.screen, y: s.y, sc: s.score, lv: s.lives, tl: s.timeLeft, t: s.tick }))
    // and the started run stays a run: idle Harry plays on the surface, no
    // teleport back into the cavern theater.
    const s2 = await page3.evaluate(() => { for (let i = 0; i < 120; i++) window.__game.step({}); return window.__game.state() })
    r.check('#4964 the started run plays on screen 0 on the surface (no mid-run join)',
        s2.screen === 0 && s2.y === 450 && s2.score === 2000 && s2.tick >= 120,
        JSON.stringify({ s: s2.screen, y: s2.y, sc: s2.score, t: s2.tick }))
    await page3.close()
}

{ // #4964 — the score drain is visible: the readout flashes and the deduction
    // floats where the loss happened, then both expire. The DEV lever pulls
    // the real drainScore path; the source gate keeps that path single.
    const d = await page.evaluate(() => {
        window.__game.reset(0)
        const before = window.__game.state().score
        const r = window.__pitfallTest.drain(100)
        return { before, r }
    })
    r.check('#4964 a drain pulls the score, flashes the readout, floats the deduction',
        d.r.score === d.before - 100 && d.r.flash > 0 && d.r.pops >= 1, JSON.stringify(d))
    const exp = await page.evaluate(() => {
        for (let i = 0; i < 60; i++) window.__game.step({})
        const s = window.__game.state()
        return { flash: s.drainFlash, pops: s.pops, score: s.score }
    })
    r.check('#4964 the drain feedback expires (flash and pops decay to nothing)',
        exp.flash === 0 && exp.pops === 0 && exp.score === d.r.score, JSON.stringify(exp))
    // the one drain path: no silent raw `score = Math.max(0, score - n)` sites
    // (drainScore's own clamp uses a different form on purpose — #4964).
    const src = readFileSync(GAME_FILE, 'utf8')
    const raw = (src.match(/score = Math\.max\(0, score -/g) || []).length + (src.match(/score -=/g) || []).length
    r.check('#4964 no silent drains: every score loss routes through drainScore', raw === 0, `${raw} raw drain site(s)`)
}

{ // #4964 — the first run is legible: a six-second goal card on screen 0 names
    // what ends the run (never in attract — the demo does not burn the card),
    // and a ladder Harry can reach but has not lined up with lights a soft
    // column and says LINE UP. The grab law itself is untouched: inside 15px
    // Up grabs, outside 45px the light stays silent.
    const p4 = await browser.newPage()
    await p4.goto(GAME_URL, { waitUntil: 'networkidle' })
    let up4 = false
    for (let i = 0; i < 100 && !up4; i++) {
        try { up4 = await p4.evaluate(() => !!window.__game) } catch { /* booting */ }
        if (!up4) await sleep(100)
    }
    const attract = await p4.evaluate(() => { for (let i = 0; i < 30; i++) window.__game.step({}); return window.__game.state() })
    r.check('#4964 the goal card never shows in attract (the demo does not burn the card)',
        up4 && attract.goalCard === false, JSON.stringify({ goalCard: attract.goalCard }))
    await p4.close()

    const gc = await page.evaluate(() => {
        window.__game.reset(0)
        const fresh = window.__game.state().goalCard
        for (let i = 0; i < 361; i++) window.__game.step({})
        const expired = window.__game.state().goalCard
        window.__game.reset(0)
        window.__pitfallTest.warpScreen(3)
        const elsewhere = window.__game.state().goalCard
        return { fresh, expired, elsewhere }
    })
    r.check('#4964 a fresh run names the goal on screen 0 (grab treasure, climb out)',
        gc.fresh === true, JSON.stringify(gc))
    r.check('#4964 the goal card expires after six seconds and never shows off screen 0',
        gc.expired === false && gc.elsewhere === false, JSON.stringify(gc))

    const hz = await page.evaluate(() => {
        window.__game.reset(0)
        const at = (x) => { window.__pitfallTest.warpTo(x); window.__game.step({}); return window.__game.state().ladderHints }
        return { near: at(50), far: at(80), inside: at(40) }
    })
    r.check('#4964 the way out invites from 15–45px out (dx=20 lights the column)',
        hz.near.includes('escape@30'), JSON.stringify(hz.near))
    r.check('#4964 the way out stays silent beyond the reach (dx=50)',
        hz.far.length === 0, JSON.stringify(hz.far))
    r.check('#4964 inside the grab range no invitation is needed (dx=10)',
        hz.inside.length === 0, JSON.stringify(hz.inside))

    // the cavern branch of the reach law: the quick-climb grabs from the cave
    // floor only, so its light lives there too — and only there.
    const cav = await page.evaluate(() => {
        window.__pitfallTest.enterCavern()
        const y0 = window.__game.state().y
        const at = (x) => { window.__pitfallTest.warpTo(x, y0); window.__game.step({}); return window.__game.state().ladderHints }
        return { near: at(150), far: at(180) }
    })
    r.check('#4964 the quick-climb invites from the cave floor (dx=20 lights the column)',
        cav.near.includes('quickclimb@130'), JSON.stringify(cav.near))
    r.check('#4964 the quick-climb stays silent beyond the reach (dx=50)',
        cav.far.length === 0, JSON.stringify(cav.far))
    await page.evaluate(() => window.__game.reset(0))

    // source law: the light covers every ladder kind, and both exit signs read
    // at the HUD's size language (the old 10px was a 6px speck in playtests).
    const src = readFileSync(GAME_FILE, 'utf8')
    // #7163 — the shaft kind died with the cave network; the three kinds left
    // are the ROM ladder, the way out and the quick-climb.
    r.check('#4964 the near-miss light covers every ladder kind (pit ladder, way out, quick-climb)',
        src.includes("obj.type === 'ladder' || obj.type === 'escape' || obj.type === 'quickclimb'")
        && (src.match(/drawLadderHint\(ctx,/g) || []).length === 3, 'source')
    const signPx = (label) => {
        const at = src.indexOf(`fillText('${label}'`)
        if (at < 0) return -1
        const m = src.slice(src.lastIndexOf("ctx.font = '", at), at).match(/(\d+)px/)
        return m ? parseInt(m[1], 10) : -1
    }
    r.check('#4964 the WAY OUT sign reads at HUD size (>= 12px)', signPx('WAY OUT') >= 12, `${signPx('WAY OUT')}px`)
    r.check('#4964 the QUICK-CLIMB sign reads at HUD size (>= 12px)', signPx('QUICK-CLIMB') >= 12, `${signPx('QUICK-CLIMB')}px`)
}

{ // real keypress after the win restarts a clean run (human path, real event)
    await escapeWith(10)
    await page.keyboard.press('Enter')
    await sleep(50)
    const s = await S()
    r.check('keypress after ESCAPED! restarts clean (score 2000, tick 0, not escaped)', s.tick === 0 && s.score === 2000 && !s.done && !s.escaped && s.treasures === 0, JSON.stringify({ t: s.tick, sc: s.score, d: s.done, e: s.escaped }))
}

{ // determinism: same script twice → same hash (the fixed jungle promises this)
    const script = []
    for (let i = 0; i < 240; i++) {
        const p = i % 72
        script.push({ left: p < 5, up: p >= 8 && p < 38, down: p >= 38 && p < 68, right: p >= 68, a: p % 24 === 4 })
    }
    const runOnce = () => page.evaluate((sc) => {
        window.__game.reset(0)
        for (const pad of sc) window.__game.step(pad)
        return window.__game.state()
    }, script)
    const a = await runOnce()
    const b = await runOnce()
    r.check('same script twice → same tick and hash', a.tick === b.tick && a.hash === b.hash, `${a.tick} vs ${b.tick}`)
    r.check('the smoke script itself stays win-free and death-free (ticks flow, lives 3)', a.lives === 3 && !a.done)
}

{ // ------------------------------------- the screen fuse (#4995) — pay law ----
    // Walking onto a NEW screen pays secsLeft × 10 (fuse starts at 30s). The
    // walk is deterministic: reset(0) then step({right:true}) until screen 1.
    const walk = await page.evaluate(() => {
        window.__game.reset(0)
        const s0 = window.__game.state()
        let steps = 0
        let s = s0
        while (s.screen === 0 && s.pstate !== 'dead' && steps < 900) {
            window.__game.step({ right: true })
            steps++
            s = window.__game.state()
        }
        return { steps, screen: s.screen, score: s.score, crossBonus: s.crossBonus, fuseSecs: s.fuseSecs, pstate: s.pstate }
    })
    r.check('walk east off screen 0 lands on screen 1 alive', walk.screen === 1 && walk.pstate !== 'dead', JSON.stringify(walk))
    r.check(`first crossing pays secsLeft × 10 (${walk.steps} ticks walked)`,
        walk.crossBonus === Math.max(0, Math.floor((30 * 60 - walk.steps) / 60)) * 10 &&
        walk.score === 2000 + walk.crossBonus,
        `bonus=${walk.crossBonus} expected=${Math.floor((30 * 60 - walk.steps) / 60) * 10} score=${walk.score}`)
    r.check('fuse bar counts down after the crossing', walk.fuseSecs > 0 && walk.fuseSecs <= 30, `fuseSecs=${walk.fuseSecs}`)

    // 2) the fuse window closes: after 1800 ticks the burn is gone, nothing pays
    const late = await page.evaluate(() => {
        window.__game.reset(0)
        for (let i = 0; i < 1800; i++) window.__game.step({})
        const before = window.__game.state()
        let steps = 0
        let s = before
        while (s.screen === 0 && s.pstate !== 'dead' && steps < 900) {
            window.__game.step({ right: true })
            steps++
            s = window.__game.state()
        }
        return { screen: s.screen, score: s.score, crossBonus: s.crossBonus, fuseSecs: s.fuseSecs, pstate: s.pstate, t: before.tick }
    })
    r.check('idle 1800 ticks then walk east pays nothing (window closed)',
        late.screen === 1 && late.crossBonus === 0 && late.score === 2000,
        JSON.stringify(late))

    // 3) first-visit only: east pays once, west back pays nothing, east again nothing
    const visits = await page.evaluate(() => {
        window.__game.reset(0)
        let s = window.__game.state()
        while (s.screen === 0 && s.pstate !== 'dead') { window.__game.step({ right: true }); s = window.__game.state() }
        const east1 = s.crossBonus
        while (s.screen === 1 && s.pstate !== 'dead') { window.__game.step({ left: true }); s = window.__game.state() }
        const west = s.crossBonus
        while (s.screen === 0 && s.pstate !== 'dead') { window.__game.step({ right: true }); s = window.__game.state() }
        const east2 = s.crossBonus
        return { east1, west, east2, screen: s.screen, pstate: s.pstate }
    })
    r.check('re-crossing a visited screen never pays again (first-visit law)',
        visits.east1 > 0 && visits.west === 0 && visits.east2 === 0 && visits.screen === 1,
        JSON.stringify(visits))

    // 4) death does not reopen the farm: restartRun resets the paid set
    const farm = await page.evaluate(() => {
        window.__game.reset(0)
        let s = window.__game.state()
        while (s.screen === 0 && s.pstate !== 'dead') { window.__game.step({ right: true }); s = window.__game.state() }
        window.__game.reset(0)
        s = window.__game.state()
        while (s.screen === 0 && s.pstate !== 'dead') { window.__game.step({ right: true }); s = window.__game.state() }
        return { crossBonus: s.crossBonus, score: s.score }
    })
    r.check('a fresh run re-pays (restartRun clears the visited set)', farm.crossBonus > 0 && farm.score > 2000, JSON.stringify(farm))
}

{ // --------------------------------- the trip speed-ramp (#5035) ----
    // The original raises the pace every trip around the jungle: logs roll
    // faster, gators snap faster, the bonus timer tightens. Ours: 26 DISTINCT
    // screens = one trip; pace = 1 + 0.125 × min(trip, 4). The walk uses the
    // bank warps (same allowance the river gates use) but crosses every border
    // for real — payCrossing, loadScreen and bumpTrip all run — so trip, fuse
    // burn and snap cycle are measured, never faked. 1.125/1.25/1.375/1.5 are
    // exact binary fractions, so every phase and fuse expectation below is an
    // exact integer, no fuzz.
    const walk = await page.evaluate((TRIP) => {
        const g = window.__game, T = window.__pitfallTest
        const marks = {}
        g.reset(0)
        let s = g.state()
        const borders = (n, dir) => {
            let done = 0
            for (let c = 0; c < n; c++) {
                const before = s.screen
                for (let i = 0; i < 40 && s.screen === before; i++) {
                    if (dir === 'e') T.warpTo(797)
                    else T.warpTo(3)
                    g.step(dir === 'e' ? { right: true } : { left: true })
                    s = g.state()
                    if (s.screen === before && i > 3) T.warpTo(dir === 'e' ? 790 : 10) // knockback recovery
                }
                done++
            }
            return done
        }
        let dead = 0
        for (const c of [TRIP, TRIP * 2, TRIP * 3, TRIP * 4, TRIP * 5]) {
            borders(TRIP, 'e')
            marks[`at${c}`] = { trip: s.trip, pace: s.pace, crossings: s.crossings, lives: s.lives, screen: s.screen }
            if (s.lives < 3) dead++
        }
        return { marks, dead, alive: s.lives }
    }, 26)
    r.check('#5035 one trip lands at 26 distinct screens (trip 1, pace 1)',
        walk.marks.at26.trip === 1 && walk.marks.at26.pace === 1 && walk.marks.at26.crossings === 26 && walk.marks.at26.lives === 3,
        JSON.stringify(walk.marks.at26))
    r.check('#5035 the ramp climbs trip by trip: pace 2/3/4 at trips 2/3/4',
        walk.marks.at52.trip === 2 && walk.marks.at52.pace === 2 &&
        walk.marks.at78.trip === 3 && walk.marks.at78.pace === 3 &&
        walk.marks.at104.trip === 4 && walk.marks.at104.pace === 4,
        JSON.stringify([walk.marks.at52, walk.marks.at78, walk.marks.at104]))
    r.check('#5035 the pace is capped: trip 5 still runs pace level 4 (1.5×)',
        walk.marks.at130.trip === 5 && walk.marks.at130.pace === 4,
        JSON.stringify(walk.marks.at130))

    // Walk back home (paid screens — revisits advance neither trip nor pace),
    // and measure the ramps the player feels: snap cycle and fuse burn.
    const meas = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        let s = g.state()
        for (let c = 0; c < 130; c++) {
            const before = s.screen
            for (let i = 0; i < 40 && s.screen === before; i++) {
                T.warpTo(3)
                g.step({ left: true })
                s = g.state()
                if (s.screen === before && i > 3) T.warpTo(10)
            }
        }
        const home = { screen: s.screen, trip: s.trip, pace: s.pace, lives: s.lives }
        const ph0 = s.crocPhases.slice()
        const fuse0 = s.fuseSecs
        for (let i = 0; i < 48; i++) { g.step({}); s = g.state() }
        const ph1 = s.crocPhases.slice()
        for (let i = 0; i < 592; i++) { g.step({}); s = g.state() } // total 640 ticks
        return { home, ph0, fuse0, ph1, fuse640: s.fuseSecs, lives: s.lives, t: s.tick }
    })
    r.check('#5035 the walk home revisits: trip holds at 5 all the way back',
        meas.home.screen === 0 && meas.home.trip === 5 && meas.home.pace === 4 && meas.home.lives === 3 && meas.lives === 3,
        JSON.stringify(meas.home))
    r.check('#5035 gators snap 1.5× at the cap: 48 ticks carry the stagger by exactly 72',
        JSON.stringify(meas.ph0) === JSON.stringify([0, 60, 120]) &&
        JSON.stringify(meas.ph1) === JSON.stringify([72, 132, 12]),
        JSON.stringify({ ph0: meas.ph0, ph1: meas.ph1 }))
    r.check('#5035 the fuse burns 1.5× at the cap: 640 ticks = 960 fuse-ticks, 16s gone',
        meas.fuse0 === 30 && meas.fuse640 === 14,
        JSON.stringify({ fuse0: meas.fuse0, fuse640: meas.fuse640 }))

    // Farm-proof: ping-pong one border 40 times — screensPaid never grows, so
    // the trip never moves (the #4995 unfarmable family, now guarding pace too).
    const farm5035 = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        let s = g.state()
        const ping = () => {
            for (let i = 0; i < 40 && s.screen === 0; i++) { T.warpTo(797); g.step({ right: true }); s = g.state() }
            for (let i = 0; i < 40 && s.screen === 1; i++) { T.warpTo(3); g.step({ left: true }); s = g.state() }
        }
        for (let k = 0; k < 40; k++) ping()
        return { trip: s.trip, crossings: s.crossings, screen: s.screen, lives: s.lives }
    })
    r.check('#5035 the ramp is unfarmable: 40 border ping-pongs add 80 crossings, zero trips',
        farm5035.trip === 5 && farm5035.crossings === 340 && farm5035.lives === 3,
        JSON.stringify(farm5035))

    // A fresh run resets the jungle's clock, and the ramp rides determinism:
    // same script twice → same trip count and hash.
    const clean = await page.evaluate(() => {
        const g = window.__game
        g.reset(0)
        const s = g.state()
        return { trip: s.trip, crossings: s.crossings, pace: s.pace }
    })
    r.check('#5035 a fresh run starts at trip 0, pace 1 (the ramp resets with the run)',
        clean.trip === 0 && clean.crossings === 0 && clean.pace === 0,
        JSON.stringify(clean))
    const rampDet = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        const script = () => {
            g.reset(0)
            let s = g.state()
            for (let c = 0; c < 30; c++) {
                const before = s.screen
                for (let i = 0; i < 40 && s.screen === before; i++) {
                    T.warpTo(797); g.step({ right: true }); s = g.state()
                    if (s.screen === before && i > 3) T.warpTo(790)
                }
            }
            return { trip: s.trip, crossings: s.crossings, hash: s.hash }
        }
        const a = script(); const b = script()
        return { a, b }
    })
    r.check('#5035 same walk twice → same trip, crossings and hash (the ramp is deterministic)',
        rampDet.a.trip === rampDet.b.trip && rampDet.a.crossings === rampDet.b.crossings && rampDet.a.hash === rampDet.b.hash,
        JSON.stringify(rampDet))

    // Source gates: the ramp must sit on the three clocks it promises, and only
    // on distinct screens — one grep catches a clock quietly dropped.
    const SRC = readFileSync(GAME_FILE, 'utf8')
    r.check('#5035 the ramp scales the log roll too (source)',
        SRC.includes('obj.x += obj.vx * paceMul()'), '')
    r.check('#5035 trip derives from distinct screens, not raw borders (source)',
        SRC.includes('(screensPaid.size - 1) / TRIP_CROSSINGS'), '')
}

{ // ------------------------------------------------ the river (#4915/#4921) ----
    // The timed swim, in real contract ticks: entering the croc scene is
    // water, not a cave fall; surfaced backs ride, the sink warns, submersion
    // takes the rider; the banks release you. Screens 1–2 are pinned away with
    // the DEV warp — these legs test the crossing law itself. #4921 removed
    // the uniform pool; #5027 replaced its hash with three authored river ROMs
    // cycling period-3, so these legs read pool, croc positions and phases
    // from state — and the shelf-wide legs below prove the cycle is real,
    // deterministic, and always fair enough to cross.
    const W = (n) => page.evaluate((w) => { window.__game.reset(0); return window.__pitfallTest.warpScreen(w) }, n)
    const stepIdle = (k) => page.evaluate((k) => {
        const g = window.__game
        for (let i = 0; i < k; i++) g.step({})
        return g.state()
    }, k)
    // the east-crossing bot, river-agnostic (#4921): stroke when swimming,
    // hop off a mount before its sink, run otherwise, stop at the far bank.
    const crossEast = (screen, budget = 1400) => page.evaluate(({ screen, budget }) => {
        const g = window.__game
        g.reset(0)
        window.__pitfallTest.warpScreen(screen)
        let s = g.state(), n = 0
        const bank = s.pool.right
        while (n < budget && s.screen === screen && s.lives === 3) {
            if (s.pstate === 'swim') g.step({ right: true })
            else if (s.pstate === 'ride') {
                const cx = Math.round(s.x)
                const ph = s.crocPhases[s.crocXs.findIndex((x) => Math.abs(x - cx) < 2)] ?? 0
                g.step(ph >= 98 ? { right: true, a: true } : {})
            } else if (s.x >= bank && (s.pstate === 'run' || s.pstate === 'idle')) break
            else g.step({ right: true })
            s = g.state(); n++
        }
        return { ...s, n, bank }
    }, { screen, budget })

    await W(3)
    const geo = await S()
    r.check('the screen carries its own pool geometry (#4921)', !!geo.pool && geo.pool.width >= 160 && geo.pool.width <= 320 && geo.crocXs.length === geo.crocPhases.length, JSON.stringify(geo.pool))
    const expPhases = geo.crocPhases.map((_, i) => Math.round((i * 180) / geo.crocPhases.length) % 180)
    r.check('the gang staggers i·(180/count) on the 180-tick clock', JSON.stringify(geo.crocPhases) === JSON.stringify(expPhases), JSON.stringify(geo.crocPhases))
    await stepIdle(145) // stand on the bank — the gang cycles untouched
    const cyc1 = await S()
    r.check('the cycle holds: croc0 at the sinking/sunk boundary at t=145', cyc1.crocPhases[0] === 145, JSON.stringify(cyc1.crocPhases))
    await stepIdle(60)
    r.check('the cycle wraps: croc0 back at 25 after 205 ticks', (await S()).crocPhases[0] === 25)

    // #4995 — river-agnostic walk-in: step right until the water takes him.
    // The tuned screen 3 is a narrow pool, so a hardcoded tick count would
    // strand this check on the bank; walk until the state changes instead.
    await W(3)
    const enter = await page.evaluate(() => {
        const g = window.__game
        let s = g.state(), n = 0
        while (n < 150 && s.screen === 3 && s.lives === 3 && s.pstate !== 'swim' && s.pstate !== 'ride') { g.step({ right: true }); s = g.state(); n++ }
        return { ...s, n }
    })
    r.check('walking into the river puts you in water, not the cave',
        ['swim', 'ride'].includes(enter.pstate) && enter.room === 'croc_pit' && enter.lives === 3, `pstate=${enter.pstate} ticks=${enter.n}`)

    // swim back out onto the near bank: walk in, and the moment the water
    // takes him stroke west — the near bank releases a swimmer unharmed.
    {
        await W(3)
        const out = await page.evaluate(() => {
            const g = window.__game
            let s = g.state(), swam = false
            const left = s.pool.left
            for (let i = 0; i < 200 && s.screen === 3 && s.lives === 3; i++) {
                if (swam && (s.pstate === 'run' || s.pstate === 'idle') && s.x < left) break // back on solid ground
                if (s.pstate === 'swim') { swam = true; g.step({ left: true }) }
                else if (s.pstate === 'ride') g.step({ left: true, a: true }) // hop off, drifting west
                else g.step({ right: true })
                s = g.state()
            }
            return { ...s, swam, left }
        })
        r.check('the bank releases a swimmer without harm',
            out.swam && out.pstate !== 'swim' && out.pstate !== 'ride' && out.x < out.left && out.lives === 3,
            `pstate=${out.pstate} x=${out.x} swam=${out.swam}`)
    }

    // ride: board and sit — surfaced backs hold until the sink takes them.
    // #4995 — adaptive too: walk until a surfaced back takes the rider (the
    // tuned chain moved screen 3's crocs; a fixed tick count lands anywhere).
    await W(3)
    await page.evaluate(() => {
        const g = window.__game
        let s = g.state(), n = 0
        while (n < 150 && s.screen === 3 && s.lives === 3 && !s.riding) { g.step({ right: true }); s = g.state(); n++ }
        return s
    })
    const ride = await S()
    r.check('a surfaced croc carries its rider (ride state holds)',
        ride.riding && ride.lives === 3 && ride.x === geo.crocXs[0], `riding=${ride.riding} x=${ride.x}`)
    {
        const sunk = await page.evaluate(() => {
            const g = window.__game
            let s = g.state()
            for (let i = 0; i < 260 && s.lives === 3; i++) { g.step({}); s = g.state() } // never hop
            return s
        })
        r.check('a mount that sinks takes its rider (a life, not a splash)', sunk.lives === 2 && sunk.room === 'croc_pit', `lives=${sunk.lives}`)
    }

    // a sunk croc is fatal to touch: walk to the brink, hold croc0 under, go in
    await W(3)
    {
        const touched = await page.evaluate(() => {
            const g = window.__game
            let s = g.state()
            for (let i = 0; i < 120 && s.pstate === 'idle'; i++) { g.step({ right: true }); s = g.state() } // to the brink
            for (let i = 0; i < 80 && s.pstate !== 'dead' && s.lives === 3; i++) {
                window.__pitfallTest.setCrocPhase(0, 145) // croc0 stays under as we enter
                g.step({ right: true }); s = g.state()
            }
            return s
        })
        r.check('swimming into a sunk croc is fatal', touched.pstate === 'dead' || touched.lives === 2, `pstate=${touched.pstate} lives=${touched.lives}`)
    }

    // the crossing is crossable: hop the gang east on contract ticks
    {
        const crossed = await crossEast(3)
        r.check('the swim crosses east: far bank reached alive',
            crossed.x >= crossed.bank && crossed.lives === 3 && ['run', 'idle'].includes(crossed.pstate),
            `x=${crossed.x} lives=${crossed.lives} pstate=${crossed.pstate}`)
    }

    // #4921 — the shelf-wide layout law: ROM-fixed, width-coupled, staggered.
    const shelf = await page.evaluate(() => {
        const rows = []
        for (let i = 0; i < 255; i++) {
            window.__pitfallTest.warpScreen(i)
            const s = window.__game.state()
            if (s.room === 'croc_pit' && s.pool) {
                rows.push({ i, width: s.pool.width, left: s.pool.left, right: s.pool.right, deep: s.pool.deep, xs: s.crocXs, phases: s.crocPhases, variants: s.crocVariants, scales: s.crocScales })
            }
        }
        window.__game.reset(0)
        return rows
    })
    {
        const widths = new Set(), counts = new Set()
        let bad = null
        for (const row of shelf) {
            widths.add(row.width); counts.add(row.xs.length)
            if (row.width < 160 || row.width > 320 || row.width % 40 !== 0) bad = bad || `w${row.width}@${row.i}`
            if (row.xs.length < 1 || row.xs.length > 7) bad = bad || `n${row.xs.length}@${row.i}`
            for (let k = 1; k < row.xs.length; k++) {
                if (row.xs[k] - row.xs[k - 1] < 39) bad = bad || `tight@${row.i}` // step >= 40px
            }
            if (row.xs[0] - row.left < 26 || row.right - row.xs[row.xs.length - 1] < 26) bad = bad || `edge@${row.i}`
            const exp = row.phases.map((_, k) => Math.round((k * 180) / row.phases.length) % 180)
            if (JSON.stringify(row.phases) !== JSON.stringify(exp)) bad = bad || `phase@${row.i}`
        }
        r.check(`all ${shelf.length} croc screens obey the layout law (width 160-320 step 40, gangs 1-7 coupled, step >= 40, phases staggered)`, !bad, bad || '')
        // #5027 — the original's per-level ROM: three designed crossings,
        // cycling period-3 over the shelf. Not variety for its own sake — the
        // jungle's law is that every third river is the same crossing.
        const ROM_W = [160, 240, 320], ROM_N = [2, 4, 7]
        r.check('#5027 the shelf carries exactly the three river ROMs: 160/2, 240/4, 320/7',
            widths.size === 3 && counts.size === 3
            && ROM_W.every((w) => widths.has(w)) && ROM_N.every((n) => counts.has(n)),
            `widths=${[...widths].sort((a, b) => a - b)} counts=${[...counts].sort((a, b) => a - b)}`)
        r.check('#5027 the crossings cycle period-3 along the shelf: A,B,C,A,B,C in visit order',
            shelf.every((row, k) => row.width === ROM_W[k % 3] && row.xs.length === ROM_N[k % 3]),
            JSON.stringify(shelf.slice(0, 5).map((row) => `${row.i}:${row.width}/${row.xs.length}`)))
        // #4927 — identity law: the scale follows the river's width (big slow
        // backs on the wide ones), and a gang of 3+ never repeats one silhouette.
        let idBad = null
        for (const row of shelf) {
            const wantScale = row.width >= 280 ? 4 : 3
            if (row.scales.some(sc => sc !== wantScale)) idBad = idBad || `scale@${row.i}`
            if (row.xs.length >= 3 && new Set(row.variants).size < 2) idBad = idBad || `flat@${row.i}`
        }
        r.check('#4927 the gang reads as individuals: scale follows width, gangs >= 3 rotate silhouettes', !idBad, idBad || '')
    }

    // #5027 — the original's law at the road's opening: three designed
    // crossings teach, then the jungle loops. The LFSR's first three scene-4
    // screens (3, 10, 18) carry ROM A (160/2 — the easy rhythm), B (240/4 —
    // that rhythm under pressure) and C (320/7 — the deep gauntlet, #4943
    // class); the fourth crossing (screen 21) repeats the first, forever. The
    // #4995 four-screen crescendo retires into the cycle: repeat, not fresh
    // variety, is what the runner takes east.
    {
        const want = [[3, 160, 2, false], [10, 240, 4, false], [18, 320, 7, true], [21, 160, 2, false]]
        const rows = []
        for (const [i] of want) {
            await W(i)
            const s = await S()
            rows.push({ i, width: s.pool.width, count: s.crocXs.length, deep: s.pool.deep })
        }
        r.check('#5027 the first three rivers teach the three lessons: 160/2, 240/4, 320/7 deep',
            rows.slice(0, 3).every((row, k) => row.width === want[k][1] && row.count === want[k][2] && row.deep === want[k][3]),
            JSON.stringify(rows))
        r.check('#5027 the fourth river repeats the first: the cycle is the law, not new variety',
            rows[3].width === rows[0].width && rows[3].count === rows[0].count && rows[3].deep === rows[0].deep
            && rows[3].width === want[3][1] && rows[3].count === want[3][2] && rows[3].deep === want[3][3],
            JSON.stringify(rows))
    }

    // #4927 — weight and escape: boarding squashes the back (and decays), and
    // hopping a mount paddles off (and decays).
    {
        const weight = await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            let target = -1
            for (let i = 0; i < 255; i++) {
                T.warpScreen(i)
                if (g.state().room === 'croc_pit') { target = i; break }
            }
            T.warpScreen(target)
            T.setCrocPhase(0, 20) // croc0 up and waiting
            let s = g.state(), boarded = null
            for (let i = 0; i < 200 && !boarded; i++) { g.step({ right: true }); s = g.state(); if (s.riding) boarded = s }
            const squashAtBoard = !!boarded && boarded.crocSquash.some(q => q > 0)
            for (let i = 0; i < 14; i++) g.step({})
            const squashGone = g.state().crocSquash.every(q => q === 0)
            g.step({ a: true })
            const hop = g.state()
            const paddled = hop.paddling && hop.pstate === 'jump'
            for (let i = 0; i < 20; i++) g.step({})
            const paddleGone = !g.state().paddling
            window.__game.reset(0)
            return { target, squashAtBoard, squashGone, paddled, paddleGone }
        })
        r.check('#4927 boarding squashes the back and the squash decays', weight.squashAtBoard && weight.squashGone, JSON.stringify(weight))
        r.check('#4927 hopping a mount paddles off and the strokes decay', weight.paddled && weight.paddleGone, JSON.stringify(weight))
    }

    // #4921 — same screen, same river: the layout is ROM-fixed, not rolled.
    {
        const twice = await page.evaluate(() => {
            const screens = []
            for (let i = 0; i < 255 && screens.length < 8; i++) {
                window.__pitfallTest.warpScreen(i)
                if (window.__game.state().room === 'croc_pit') screens.push(i)
            }
            const grab = () => screens.map((i) => {
                window.__pitfallTest.warpScreen(i)
                const s = window.__game.state()
                return `${s.pool.width}|${s.crocXs.join(',')}|${s.crocPhases.join(',')}`
            }).join(' ')
            const a = grab(), b = grab()
            window.__game.reset(0)
            return { a, b }
        })
        r.check('the river is ROM-fixed: the same screens lay out identically twice', twice.a === twice.b, twice.a.slice(0, 60))
    }

    // #4921 — the mercy law: straddling a sunk back beside a dry one mounts
    // the dry back; the order of the gang array must not decide who drowns.
    {
        const crowd = shelf.find((row) => row.xs.length > 1 && row.xs[1] - row.xs[0] < 52)
        const verdict = await page.evaluate(({ i, k }) => {
            window.__game.reset(0)
            window.__pitfallTest.warpScreen(i)
            window.__pitfallTest.setCrocPhase(k, 145)    // the near back stays under
            window.__pitfallTest.setCrocPhase(k + 1, 5)   // the next one is up
            const s = window.__game.state()
            const mid = (s.crocXs[k] + s.crocXs[k + 1]) / 2
            return { straddle: window.__pitfallTest.mercyProbe(mid),
                aloneUnder: window.__pitfallTest.mercyProbe(s.crocXs[k]),
                xs: s.crocXs }
        }, { i: crowd.i, k: 0 })
        r.check('mercy: a sunk back beside a surfaced one mounts the dry back',
            verdict.straddle.mountX === verdict.xs[1] && !verdict.straddle.fatal,
            JSON.stringify(verdict.straddle))
        r.check('no mercy when nothing is up: a lone sunk back drowns you',
            verdict.aloneUnder.mountX === null && verdict.aloneUnder.fatal,
            JSON.stringify(verdict.aloneUnder))
    }

    // #4921 — the biggest river on the shelf still crosses alive. #4943
    // rewrote what "crossing" means on the deep tier: the water carries no
    // one there — the big gangs are the road east, and the banks hold the
    // retreat. The bot rides its own timing; the river still gives.
    {
        const widest = shelf.reduce((a, b) =>
            (b.xs.length > a.xs.length || (b.xs.length === a.xs.length && b.width > a.width)) ? b : a, shelf[0])
        const crossed = await crossEast(widest.i, 2000)
        r.check(`the widest river (screen ${widest.i}, ${widest.width}px x ${widest.xs.length} crocs) crosses east alive`,
            crossed.x >= crossed.bank && crossed.lives === 3 && ['run', 'idle'].includes(crossed.pstate),
            `x=${crossed.x} lives=${crossed.lives} pstate=${crossed.pstate} n=${crossed.n}`)
    }

    // #4943 — the deep tier: wide rivers (>= 280px) run deep and the water
    // does not carry you. One second of open water, mercy live every tick,
    // the banks holding the retreat; streams (<= 240px) and the cavern keep
    // the #4915 safe swim.
    {
        const depthLaw = shelf.every(row => !!row.deep === (row.width >= 280))
        const deepN = shelf.filter(row => row.deep).length
        const shallowN = shelf.length - deepN
        r.check(`#4943 the depth tier is the width tier — deep iff >= 280px, across ${shelf.length} screens`,
            depthLaw && deepN > 0 && shallowN > 0, `deep=${deepN} shallow=${shallowN}`)

        // #4995 — the deep tier lives on a screen the shelf names, not a
        // hardcoded one: the tuned chain moved screen 3 off the deep tier, so
        // these legs take the first deep row the sweep found.
        const deepRow = shelf.find(row => row.deep)

        // open-water drown: every back pinned sinking (never a mount, never a
        // fatal — the verdict cannot rule here), enter a DEEP pool and watch
        // the timer alone take the life, one second after the swim.
        const drown = await page.evaluate(({ i }) => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0)
            T.warpScreen(i)
            let s = g.state()
            const deepPool = !!(s.pool && s.pool.deep)
            let swamAt = -1, deadAt = -1, sinkMax = 0
            for (let n = 0; n < 400; n++) {
                for (let k = 0; k < s.crocXs.length; k++) T.setCrocPhase(k, 120) // sinking forever: no mount, no fatal — open water
                g.step({ right: true })
                s = g.state()
                if (swamAt < 0 && s.pstate === 'swim') swamAt = n
                if (s.pstate === 'swim') sinkMax = Math.max(sinkMax, s.sinkT)
                if (deadAt < 0 && (s.lives === 2 || s.pstate === 'dead')) { deadAt = n; break }
            }
            // the life is paid when the death anim finishes — step it home.
            for (let n = 0; n < 150 && s.lives === 3; n++) { g.step({}); s = g.state() }
            return { deepPool, swamAt, deadAt, sinkMax, lives: s.lives }
        }, { i: deepRow.i })
        r.check('#4943 deep water drowns a swimmer no back can reach — one second, then the river takes him',
            drown.deepPool && drown.swamAt >= 0 && drown.deadAt - drown.swamAt >= 55 && drown.deadAt - drown.swamAt <= 65 &&
            drown.sinkMax >= 55 && drown.sinkMax <= 60 && drown.lives === 2,
            JSON.stringify(drown))

        // the bank holds and the plunge is fresh: dip into open water (backs
        // pinned sinking so only the timer rules), stroke west onto the near
        // bank alive with the count cleared, step back in — the sink starts
        // again from zero, not from where it left off.
        const retreat = await page.evaluate(({ i }) => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0)
            T.warpScreen(i)
            let s = g.state()
            const pinSinking = () => { for (let k = 0; k < s.crocXs.length; k++) T.setCrocPhase(k, 120) }
            let sankTo = 0
            for (let n = 0; n < 200 && s.pstate !== 'swim'; n++) { pinSinking(); g.step({ right: true }); s = g.state() }
            for (let n = 0; n < 20 && s.pstate === 'swim'; n++) { pinSinking(); g.step({ right: true }); s = g.state(); sankTo = Math.max(sankTo, s.sinkT) }
            let outAt = -1
            for (let n = 0; n < 80 && s.pstate === 'swim'; n++) { pinSinking(); g.step({ left: true }); s = g.state(); if (s.pstate === 'run' || s.pstate === 'idle') { outAt = n; break } }
            const cleared = s.sinkT === 0 && s.lives === 3
            let re = -1
            for (let n = 0; n < 120 && !(re >= 0); n++) { pinSinking(); g.step({ right: true }); s = g.state(); if (s.pstate === 'swim') re = s.sinkT }
            return { sankTo, outAt, cleared, re, lives: s.lives }
        }, { i: deepRow.i })
        r.check('#4943 the bank holds a retreater alive and the next plunge counts fresh',
            retreat.sankTo >= 15 && retreat.outAt >= 0 && retreat.cleared && retreat.re >= 0 && retreat.re <= 2 && retreat.lives === 3,
            JSON.stringify(retreat))

        // the tier boundary is real: the same no-back stroke that drowns on
        // the deep is the old law on a stream — bank to bank alive. On a
        // 240px pool the crossing costs ~85 strokes: deeper-tier water would
        // have taken the life at sixty.
        const stream = shelf.find(row => row.width === 240) || shelf.find(row => row.width <= 240)
        const carry = await page.evaluate(({ i }) => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0)
            T.warpScreen(i)
            let s = g.state()
            const wide = s.pool.width, deepFlag = !!s.pool.deep
            let swam = false, dead = false
            for (let n = 0; n < 400; n++) {
                for (let k = 0; k < s.crocXs.length; k++) T.setCrocPhase(k, 120) // no mounts, no fatals: pure carry
                g.step({ right: true })
                s = g.state()
                if (s.pstate === 'swim') swam = true
                if (s.lives === 2 || s.pstate === 'dead') { dead = true; break }
                if (swam && (s.pstate === 'run' || s.pstate === 'idle') && s.x > s.pool.right) break
            }
            return { i, wide, deepFlag, swam, dead, x: Math.round(s.x), right: s.pool.right, lives: s.lives }
        }, { i: stream.i })
        r.check('#4943 the tier boundary is real: a <=240px stream carries the same no-back stroke across alive',
            !carry.deepFlag && carry.swam && !carry.dead && carry.x >= carry.right && carry.lives === 3,
            JSON.stringify(carry))

        // #4951 — landing fairness, verified and pinned: the drop lands x=80,
        // >=160px west of every pool (pool left >= 240), and dead ticks return
        // before the croc pre-pass — so the spawn-stagger reset killPlayer
        // plants at the death tick is frozen across the flash and still fresh
        // at the landing, west handhold surfaced. The mutant (reset off) makes
        // the drop read the stale sinking phases.
        const land = await page.evaluate(({ i }) => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0)
            T.warpScreen(i)
            let s = g.state()
            const left = s.pool.left
            let deadSeen = false
            for (let n = 0; n < 400; n++) {
                for (let k = 0; k < s.crocXs.length; k++) T.setCrocPhase(k, 120) // drown in open water: sinking backs only
                g.step({ right: true }); s = g.state()
                if (s.pstate === 'dead') { deadSeen = true; break }
            }
            let drop = null
            for (let n = 0; n < 150 && !drop; n++) {
                g.step({}); s = g.state()
                if (s.pstate === 'jump') drop = { x: s.x, y: s.y, phases: s.crocPhases.slice() }
            }
            return { deadSeen, left, drop }
        }, { i: deepRow.i })
        const spawnStag = land.drop ? land.drop.phases.map((_, k) => Math.round((k * 180) / land.drop.phases.length) % 180) : null
        r.check('#4951 respawn lands upstream on the bank — the drop sits >=160px west of the pool line',
            land.deadSeen && !!land.drop && land.drop.x === 80 && land.left - land.drop.x >= 160,
            JSON.stringify(land))
        r.check('#4951 the gang is fresh at the landing — spawn stagger from its top, the west back surfaced',
            !!land.drop && JSON.stringify(land.drop.phases) === JSON.stringify(spawnStag) && land.drop.phases[0] < 110,
            JSON.stringify({ ph: land.drop && land.drop.phases, want: spawnStag }))

        // #4951 — the boarding squash eases: full depth at the landing and
        // decaying tick-by-tick to nothing within twelve (the field drives the
        // eased render; the source law below pins the curve).
        const weight = await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0)
            T.warpScreen(3)
            let s = g.state()
            for (let k = 0; k < s.crocXs.length; k++) T.setCrocPhase(k, 5) // surfaced gang at the bank
            for (let i = 0; i < 200 && !s.riding; i++) { for (let k = 0; k < s.crocXs.length; k++) T.setCrocPhase(k, 5); g.step({ right: true }); s = g.state() }
            const atBoard = Math.max(...s.crocSquash)
            const trace = []
            for (let i = 0; i < 14; i++) {
                g.step({}); s = g.state()
                trace.push(Math.max(...s.crocSquash))
                if (trace[trace.length - 1] === 0) break
            }
            return { riding: s.riding, atBoard, trace, gone: trace[trace.length - 1] === 0 }
        })
        r.check('#4951 boarding squash: full depth at the landing, eased down to zero within 12 ticks',
            weight.riding && weight.atBoard >= 8 && weight.gone && weight.trace.length <= 12 &&
            weight.trace.every((q, k) => k === 0 || q <= weight.trace[k - 1]),
            JSON.stringify(weight))

        // #4951 — a sunk croc's ring is the ONLY read: sample it through draw's
        // own letterbox math (the ladder-check pattern) and prove the bright
        // wide stroke actually paints, not just exists in source.
        await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0); T.warpScreen(3)
            T.setCrocPhase(0, 150) // submerged: rings only
        })
        await sleep(120)
        const ring = await page.evaluate(() => {
            const c = document.querySelector('canvas')
            const ctx = c.getContext('2d')
            const dpr = window.devicePixelRatio || 1
            const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
            const tx = (c.width / dpr - 800 * sc) / 2
            const ty = (c.height / dpr - 600 * sc) / 2
            const cx = window.__game.state().crocXs[0]
            let hits = 0
            for (let wx = cx - 34; wx <= cx + 34; wx += 1) {
                for (let wy = 454; wy <= 470; wy += 1) {
                    const x = Math.round((tx + wx * sc) * dpr)
                    const y = Math.round((ty + wy * sc) * dpr)
                    const p = ctx.getImageData(x, y, 1, 1).data
                    if (Math.abs(p[0] - 0x6C) <= 24 && Math.abs(p[1] - 0x9C) <= 24 && Math.abs(p[2] - 0xC4) <= 16) hits++
                }
            }
            return { cx, hits }
        })
        r.check('#4951 a sunk croc paints bright wide ripple rings — sampled through the letterbox, not asserted',
            ring.hits >= 8, JSON.stringify(ring))

        const src4951 = readFileSync(GAME_FILE, 'utf8')
        r.check('#4951 the deep sink keeps a struggle-bob and the water closes over it (dark mouth, thick ring, 3px bubbles)',
            src4951.includes('const bob = deepSink && sinkOff > 0') &&
            src4951.includes('rgba(16,42,62,0.5)') &&
            src4951.includes("ctx.strokeStyle = sinkOff > 13 ? '#C8E0F0' : '#9FC4DC'"), 'source')
        r.check('#4951 the drown cue climbs and shortens, its bubble tail delayed under the death motif (never the old masking rumble)',
            src4951.includes('playFilteredNoise(0.28, 0.09, 340, 0.04)') &&
            src4951.includes("playSweep(200, 70, 0.22, 'sine', 0.09, null, 0.08)") &&
            !src4951.includes('playSweep(180, 55, 0.4,'), 'source')
        r.check('#4951 the boarding squash is an eased q^2 spring, not one flat held frame',
            src4951.includes('const q = obj.squash / 10') && src4951.includes('const ease = q * q') &&
            !src4951.includes('ctx.scale(1.12, 0.78)'), 'source')
        r.check('#4951 the attract takes a half-step back at a deep bank — the wait has a shape',
            src4951.includes('if (player.x > river.left - 26) keys.ArrowLeft = true'), 'source')
    }

    // #5107 — the death-drop resets the WHOLE scene (never-dry audit of the
    // stale "lives" gap). The original's law is that the retry resumes the
    // fixed screen (de.WP §Handlung: the life-loss drop sits at the left edge
    // "so the scene is easier to run afterwards"); #4951 wrote that law for
    // the gang — these gates extend it to the logs and the scorpion, and pin
    // the stamps the landing restores from.
    {
        const fixes = await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            const out = []
            for (let i = 0; i < 26; i++) {
                g.reset(0); T.warpScreen(i)
                const s = g.state()
                out.push({
                    i, room: s.room,
                    logs: s.logXs.length,
                    roll: s.logRoll.join(''),
                    fresh: s.logXs.every((x, k) => x === s.logSpawnXs[k] && x !== undefined) &&
                         s.scorpXs.every((x, k) => x === s.scorpSpawnXs[k]),
                    sp: s.scorpXs.length,
                })
            }
            return out
        })
        const bad = fixes.filter(f => !f.fresh)
        r.check('#5107 every log and scorpion stamps its spawn at scene build — a fresh screen reads at its fixes',
            bad.length === 0, JSON.stringify(bad.slice(0, 3)))

        const killable = fixes.find(f => f.roll.includes('1') && ['quicksand', 'tar_pit'].includes(f.room) && f.sp > 0)
        const drop = await page.evaluate(({ i }) => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0); T.warpScreen(i)
            let s = g.state(), deadAt = null, land = null, t0 = s.timeLeft, tDead = null
            for (let n = 0; n < 500; n++) {
                g.step({ right: true }); s = g.state()
                if (s.pstate === 'dead') { deadAt = { logs: s.logXs.slice(), spawns: s.logSpawnXs.slice(), scorp: s.scorpXs.slice(), sSpawns: s.scorpSpawnXs.slice() }; tDead = s.timeLeft; break }
            }
            if (!deadAt) return { i, fail: 'never died', room: s.room }
            for (let n = 0; n < 150 && !land; n++) {
                g.step({}); s = g.state()
                if (s.pstate !== 'dead' && s.pstate !== 'idle') land = { pstate: s.pstate, x: s.x, logs: s.logXs.slice(), spawns: s.logSpawnXs.slice(), scorp: s.scorpXs.slice(), sSpawns: s.scorpSpawnXs.slice() }
            }
            return { i, deadAt, land, clockHonest: tDead !== null && tDead < t0 }
        }, { i: killable.i })
        r.check('#5107 the walk-up rolls the logs west of their fixes before the death (the drift the retry used to inherit)',
            !!drop.deadAt && drop.deadAt.logs.some((x, k) => x !== drop.deadAt.spawns[k]) &&
            drop.deadAt.scorp.every((x, k) => x !== drop.deadAt.sSpawns[k]), JSON.stringify(drop.deadAt))
        r.check('#5107 the drop lands at x=80 and the logs sit back at their fixes — the whole scene resumes fixed',
            !!drop.land && drop.land.x === 80 && drop.land.logs.every((x, k) => x === drop.land.spawns[k]), JSON.stringify(drop.land))
        r.check('#5107 the scorpion snaps back to its anchor at the landing too',
            !!drop.land && drop.land.scorp.every((x, k) => x === drop.land.sSpawns[k]), JSON.stringify(drop.land && drop.land.scorp))
        r.check('#5107 death stays clock-honest — the 20:00 clock burns through the dying (the #4995 law rides on)',
            drop.clockHonest === true, JSON.stringify(drop.clockHonest))

        const src5107 = readFileSync(GAME_FILE, 'utf8')
        r.check('#5107 the restore rides the landing (not the death tick) and covers logs AND scorpions',
            src5107.includes("(o.type === 'log' || o.type === 'scorpion') && o.spawnX !== undefined"), 'source')
    }

    { // ------------------------------------------------ #9395 scorpion reads ----
        // Scout round (#9395): the cave's hunter was drawn under the crocs'
        // cave shade (#4936, the pool's shadow) — at 0.35 the dark-end
        // palette alpha-blends to luma ~62 over the ~40 strata: a smudge a
        // player walks into. The scorpion now draws undimmed and the dark-end
        // palette carries the cave mood on its own. This gate samples the live
        // canvas through draw's own letterbox math and pins that the silhouette
        // actually reads: sprite luma >= 75 and >= 30 above the bare strata
        // beside it. The old 0.35 dim measures 62 / +22 and dies here.
        await page.evaluate(() => { window.__game.reset(0); window.__pitfallTest.warpScreen(2) })
        await sleep(150)
        const read = await page.evaluate(() => {
            const c = document.querySelector('canvas')
            const ctx = c.getContext('2d')
            const dpr = window.devicePixelRatio || 1
            const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
            const tx = (c.width / dpr - 800 * sc) / 2
            const ty = (c.height / dpr - 600 * sc) / 2
            const sx = window.__game.state().scorpXs[0]
            const luma = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
            const scan = (x0, x1) => {
                let max = 0
                for (let wx = x0; wx <= x1; wx += 1) for (let wy = 526; wy <= 547; wy += 1) {
                    const L = luma(ctx.getImageData(Math.round((tx + wx * sc) * dpr), Math.round((ty + wy * sc) * dpr), 1, 1).data)
                    if (L > max) max = L
                }
                return max
            }
            return { sprite: Math.round(scan(sx - 19, sx + 19)), strata: Math.round(scan(sx + 70, sx + 130)) }
        })
        r.check('#9395 the cave scorpion reads against the strata — luma >= 75 and >= 30 above the bare rock beside it (the 0.35 cave shade was a smudge)',
            read.sprite >= 75 && read.sprite - read.strata >= 30, JSON.stringify(read))
    }

    await page.evaluate(() => window.__game.reset(0))
    await sleep(100)
}

{ // ------------------------------------------------ #5818 scorpion chase ----
    // The ROM's law (moveScorpion, Jentzsch v0.9): the scorpion tracks
    // Harry's x at one ROM px per eight frames, faces him every evaluation,
    // and stops on arrival (`beq` on a zero difference) — no edge pause, no
    // reversal (#5230's invention, retired here). ×5 scale: SCORP_STEP (5px)
    // per SCORP_GATE (8 ticks), the global gate mirroring frameCnt & $07;
    // arrival is "gap under one step" because 5px steps can't land exactly on
    // Harry's x the way 1px steps do. Pinned off live traces: the cadence (a
    // 5px step exactly every 8 ticks — never the old 24-tick freeze), the
    // facing (tracks Harry, the ROM's reflectScorpion), the arrival (the
    // chase ends in the kill line, not a pause), the re-track (Harry runs —
    // the scorpion follows), and determinism (same screen twice → same trace).

    const src5818 = readFileSync(GAME_FILE, 'utf8')
    r.check('#5818 the chase law is wired — step, gate, arrive check, facing — and the #5230 pause is gone',
        src5818.includes('const SCORP_STEP = 5') &&
        src5818.includes('const SCORP_GATE = 8') &&
        src5818.includes('Math.abs(d) >= SCORP_STEP') &&
        src5818.includes('gameTime % SCORP_GATE === 0') &&
        src5818.includes('obj.face = d >= 0 ? 1 : -1') &&
        !src5818.includes('SCORP_PAUSE') &&
        !src5818.includes('scorpPauseTs'), 'source')

    // Sweep the fixed LFSR: every scorpion screen starts the chase fresh —
    // x at its centre anchor, the ROM's default facing (NOREFLECT, right).
    const sweep = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        const out = []
        for (let i = 0; i < 26; i++) {
            g.reset(0); T.warpScreen(i)
            const s = g.state()
            if (s.scorpXs.length > 0) out.push({
                i, room: s.room, sp: s.scorpXs.length, sx: s.scorpSpawnXs[0],
                fresh: s.scorpXs.every((x, k) => x === s.scorpSpawnXs[k]) &&
                       s.scorpFaces.every(f => f === 1),
            })
        }
        return out
    })
    r.check('#5818 every scorpion screen stamps a fresh chase — spawn fixed, face right',
        sweep.length > 0 && sweep.every(f => f.fresh), JSON.stringify(sweep.slice(0, 4)))

    // Drive a scorpion screen with Harry parked at a known x: per-tick
    // (x, face, px, dead). The scorpion closes in 5px steps every 8 ticks
    // until the kill line takes the life — cadence, facing and arrival read
    // off one trace.
    const capture = (i, warpX, run) => page.evaluate(({ i, warpX, run }) => {
        const g = window.__game, T = window.__pitfallTest
        g.reset(0); T.warpScreen(i)
        T.warpTo(warpX, 550)
        const samples = []
        for (let n = 0; n < 430; n++) {
            g.step(run ? { right: true } : {})
            const s = g.state()
            samples.push({ x: s.scorpXs[0], f: s.scorpFaces[0], px: s.x, scr: s.screen, dead: s.pstate === 'dead' })
            if (s.pstate === 'dead') break
        }
        return samples
    }, { i, warpX, run })

    // The chase law off a trace: every x change is a `step` px move in the
    // facing's direction, the face tracks Harry's side throughout, and no
    // still run outlasts the gate — the #5230 freeze ran 24 ticks, the ROM
    // law's longest hold is the 7-tick gap between steps.
    const audit = (sm, step, face) => {
        let steps = 0, maxStill = 0, still = 0, ok = true
        for (let k = 1; k < sm.length; k++) {
            if (sm[k].dead) break
            if (sm[k].f !== face) ok = false
            if (sm[k].x !== sm[k - 1].x) {
                if (sm[k].x - sm[k - 1].x !== step) ok = false
                steps++
                if (still > maxStill) maxStill = still
                still = 0
            } else still++
        }
        if (still > maxStill) maxStill = still
        return { ok, steps, maxStill }
    }

    const chaseScreen = sweep.length > 0 ? sweep[0].i : null

    // West chase: Harry parked at 200, the scorpion at its 380 anchor tracks
    // west (face −1), 5px per 8 ticks, ending in the kill line — the chase
    // closes on Harry; it does not rest at an edge.
    const west = chaseScreen !== null ? await capture(chaseScreen, 200, false) : []
    const westAudit = audit(west, -5, -1)
    const westEnd = west.length > 0 ? west[west.length - 1] : null
    r.check('#5818 the scorpion tracks Harry west in 5px steps every 8 ticks — no freeze outlives the gate',
        westAudit.ok && westAudit.steps > 20 && westAudit.maxStill <= 8,
        `steps=${westAudit.steps} maxStill=${westAudit.maxStill} face=${west.length > 0 ? west[0].f : null}`)
    r.check('#5818 the west chase ends in the kill line — the scorpion closes, it does not pause',
        !!westEnd && westEnd.dead && Math.abs(westEnd.px - westEnd.x) < 15,
        `end=${JSON.stringify(westEnd)}`)

    // East chase: the mirror — Harry parked at 500, the scorpion tracks east
    // (face +1, the ROM's inc path with the carry surviving), same cadence.
    const east = chaseScreen !== null ? await capture(chaseScreen, 500, false) : []
    const eastAudit = audit(east, 5, 1)
    r.check('#5818 the east chase mirrors — 5px steps east, face +1, the inc path walks',
        eastAudit.ok && eastAudit.steps > 10 && eastAudit.maxStill <= 8,
        `steps=${eastAudit.steps} maxStill=${eastAudit.maxStill}`)

    // The re-track: Harry RUNS east away from the scorpion — the chase
    // follows him (face +1, 5px steps every 8 ticks) until he leaves the
    // screen at its east border. The ROM's identity is the pursuit: a
    // scorpion that gives up is a patrol. The window is ONE screen — past
    // the border the next screen's scorpion takes over (spawn 380, fresh
    // face), and auditing that chase against this screen's facing is a
    // category error; the run used to die there, head-on, at tick ~153.
    // The border cut IS the law: the chase is pinned on the screen it
    // starts on, and the escape proves the scorpion never caught him.
    const runTrace = chaseScreen !== null ? await capture(chaseScreen, 500, true) : []
    let borderK = runTrace.length
    for (let k = 0; k < runTrace.length; k++) {
        if (runTrace[k].scr !== chaseScreen) { borderK = k; break }
    }
    const runAudit = audit(runTrace.slice(0, borderK), 5, 1)
    const escaped = borderK < runTrace.length && !runTrace[borderK].dead
    r.check('#5818 the scorpion re-tracks a running Harry — the chase follows, it does not give up',
        runAudit.ok && runAudit.steps > 6 && runAudit.maxStill <= 8 && escaped,
        `steps=${runAudit.steps} maxStill=${runAudit.maxStill} len=${borderK} escaped=${escaped}`)

    // Determinism: the same screen twice gives the same trace — the chase is
    // a law of the screen, not of the run.
    if (chaseScreen !== null) {
        const west2 = await capture(chaseScreen, 200, false)
        r.check('#5818 the chase is deterministic — same screen, same trace',
            west.length > 0 && JSON.stringify(west2) === JSON.stringify(west),
            `len=${west2.length}`)
    } else {
        r.check('#5818 the chase is deterministic — same screen, same trace', false, 'no screen captured')
    }
}

{ // ------------------------------------------------ alligator cavern (#4930) ----
    // Screen 0's underground: the cave river whose only dry ground is gator
    // backs, and the quick-climb on the far bank up through the canopy. The
    // route that reaches it is pinned straight from the jungle's generator
    // (no browser); the laws reuse the river machinery — same clock, same
    // mercy verdict — so the legs run the same way: walk off the bank,
    // cross west, climb out.

    { // the route home, from the LFSR itself: screen 12 is a pit+ladder room
      // whose underground wall stands right of the ladder foot (the ladder
      // lands at x=400, west of the wall at x=680 — #5817 put the walls at
      // the screen edges), and rooms 9/6/3 are wall-free — a westbound caver
      // rides the 3-screen shortcut to home.
        const lfsr = (b) => ((b << 1) & 0xFF) | (((b >> 3) & 1) ^ ((b >> 4) & 1) ^ ((b >> 5) & 1) ^ ((b >> 7) & 1))
        const byteAt = (n) => { let b = 0xC4; for (let i = 0; i < n; i++) b = lfsr(b); return b }
        const scene = (n) => (byteAt(n) >> 3) & 7
        const s12 = scene(12)
        const wallRight = (byteAt(12) & 0x80) !== 0
        const openChain = [9, 6, 3].every((q) => scene(q) >= 2)
        r.check('#4930 the LFSR routes westbound underground to home: screen 12 is a ladder pit, its wall sits right of the ladder foot, rooms 9/6/3 stand wall-free',
            (s12 === 0 || s12 === 1) && wallRight && openChain,
            `scene12=${s12} wallRight=${wallRight} open=${openChain}`)
    }

    const ENTER = () => page.evaluate(() => {
        window.__game.reset(0)
        window.__pitfallTest.enterCavern()
        return window.__game.state()
    })

    const s0 = await ENTER()
    r.check('#4930 screen 0 underground is the Alligator Cavern: a 280px pool, 3 crocs thirdwise-staggered, banks kept clear',
        s0.cavern && !!s0.pool && s0.pool.left === 240 && s0.pool.right === 520 &&
        s0.crocXs.length === 3 && JSON.stringify(s0.crocPhases) === JSON.stringify([0, 60, 120]) &&
        s0.crocXs[0] - s0.pool.left >= 28 && s0.pool.right - s0.crocXs[2] >= 28,
        JSON.stringify({ pool: s0.pool, xs: s0.crocXs, ph: s0.crocPhases }))

    { // walking off the cave bank lands in water or on a back — never solid
        const enter = await page.evaluate(() => {
            const g = window.__game
            let s = g.state()
            for (let i = 0; i < 62 && s.crocPhases[2] > 97; i++) { g.step({}); s = g.state() } // wait for the near back to surface
            for (let i = 0; i < 120 && s.pstate === 'idle'; i++) { g.step({ left: true }); s = g.state() }
            return s
        })
        r.check('#4930 walking off the cave bank lands on water or a back, not solid ground',
            ['swim', 'ride'].includes(enter.pstate) && enter.lives === 3 && enter.cavern,
            `pstate=${enter.pstate} lives=${enter.lives}`)
    }

    { // ride a surfaced back, hold, never hop — the sink takes the rider, and
      // the gang resets to its spawn stagger for whoever drops in next
        const sunk = await page.evaluate(() => {
            const g = window.__game
            g.reset(0); window.__pitfallTest.enterCavern()
            let s = g.state()
            for (let i = 0; i < 62 && s.crocPhases[2] > 97; i++) { g.step({}); s = g.state() } // wait for the near back
            for (let i = 0; i < 140 && !s.riding; i++) { g.step({ left: true }); s = g.state() }
            const rode = s.riding
            for (let i = 0; i < 400 && s.lives === 3; i++) { g.step({}); s = g.state() } // never hop
            return { rode, lives: s.lives, phases: s.crocPhases }
        })
        r.check('#4930 a mount that sinks in the cavern takes its rider (a life, not a splash)',
            sunk.rode && sunk.lives === 2, `rode=${sunk.rode} lives=${sunk.lives}`)
        const stagger = sunk.phases.map((p) => (((p - sunk.phases[0]) % 180) + 180) % 180)
        r.check('#4930 the cavern gang resets to its thirdwise stagger when it takes a life',
            JSON.stringify(stagger.slice(0, 3)) === JSON.stringify([0, 60, 120]),
            JSON.stringify(sunk.phases))
    }

    { // mercy over the cave gang: a sunk back beside a dry one mounts the dry
        const verdict = await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0); T.enterCavern()
            T.setCrocPhase(0, 145) // croc0 stays under
            T.setCrocPhase(1, 5)   // croc1 is up
            const s = g.state()
            const mid = (s.crocXs[0] + s.crocXs[1]) / 2
            return { straddle: T.mercyProbe(mid), aloneUnder: T.mercyProbe(s.crocXs[0]), xs: s.crocXs }
        })
        r.check('#4930 the mercy law rules the cavern too: sunk beside dry mounts the dry back, alone-under still drowns',
            verdict.straddle.mountX === verdict.xs[1] && !verdict.straddle.fatal &&
            verdict.aloneUnder.mountX === null && verdict.aloneUnder.fatal,
            JSON.stringify(verdict))
    }

    { // the full original route, contract-ticked: wait for the near back, walk
      // on, cross the pool west (stroke when swimming, hop a mount before it
      // sinks), reach the west bank, quick-climb to the canopy. The prize law
      // is the treasure-count law — same tiers as the surface ladder.
        const cavernEscape = (nT) => page.evaluate((n) => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0)
            if (n > 0) T.collect(n)
            T.enterCavern()
            let s = g.state()
            for (let i = 0; i < 62 && s.crocPhases[2] > 97; i++) { g.step({}); s = g.state() } // wait for the near back
            let crossed = false
            for (let i = 0; i < 2000 && !crossed && s.lives === 3; i++) {
                if (s.pstate === 'swim') g.step({ left: true })
                else if (s.pstate === 'ride') {
                    const cx = Math.round(s.x)
                    const ph = s.crocPhases[s.crocXs.findIndex((x) => Math.abs(x - cx) < 2)] ?? 0
                    g.step(ph >= 98 ? { left: true, a: true } : {})
                } else if (s.x <= s.pool.left && (s.pstate === 'run' || s.pstate === 'idle')) crossed = true
                else g.step({ left: true })
                s = g.state()
            }
            if (!crossed) return { fail: `cross pstate=${s.pstate} lives=${s.lives} x=${s.x}` }
            for (let i = 0; i < 40 && g.state().x > 132; i++) g.step({ left: true }) // walk to the quick-climb
            const atLadder = Math.abs(g.state().x - 130) < 15
            for (let i = 0; i < 400 && !g.state().done; i++) g.step({ up: true })
            const f = g.state()
            return { atLadder, done: f.done, escaped: f.escaped, route: f.route, bonus: f.bonus, lives: f.lives, treasures: f.treasures }
        }, nT)
        const esc0 = await cavernEscape(0)
        r.check('#4930 the cavern route escapes alive: west bank, quick-climb, canopy — no bonus under ten treasures',
            esc0.atLadder && esc0.done && esc0.escaped && esc0.route === 'cavern' && esc0.bonus === 0 && esc0.lives === 3,
            JSON.stringify(esc0))
        const esc10 = await cavernEscape(10)
        r.check('#4930 the cavern escape pays the ten-tier (+10,000)',
            esc10.done && esc10.route === 'cavern' && esc10.bonus === 10000, JSON.stringify(esc10))
        const esc32 = await cavernEscape(32)
        r.check('#4930 the cavern escape pays the all-treasure tier (+20,000) — the route the original routed it by',
            esc32.done && esc32.route === 'cavern' && esc32.bonus === 20000 && esc32.treasures === 32,
            JSON.stringify(esc32))
    }

    { // the quick-climb opens from the cave only — the surface keeps screen
      // 0's cream ladder as the casual way out (and it reports its route too)
        const surf = await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            g.reset(0); T.warpScreen(0)
            let s = g.state()
            for (let i = 0; i < 40 && s.x < 126; i++) { g.step({ right: true }); s = g.state() }
            for (let i = 0; i < 120; i++) { g.step({ up: true }); s = g.state() }
            return { x: s.x, pstate: s.pstate, escaped: s.escaped, done: s.done, lives: s.lives }
        })
        r.check('#4930 the quick-climb cannot be grabbed from the surface (no canopy shortcut at x=130)',
            !surf.escaped && !surf.done && surf.pstate !== 'climb' && surf.lives === 3, JSON.stringify(surf))
        const canopy = await escapeWith(0)
        r.check('#4930 the surface ladder reports route canopy (the two ways out stay told apart)',
            canopy.done && canopy.route === 'canopy', JSON.stringify({ r: canopy.route }))
    }

    { // #4936 — the cavern's juice: scale-4 backs on the 280px pool (the
      // surface width law), a three-band pool that darkens toward the floor,
      // a drip in the cave band, the door named on the escape screen, and the
      // sign hung at the canopy where the surface can read it. State and
      // pixels where they can fail; source laws for the render-only rests.
        await page.evaluate(() => { const T = window.__pitfallTest; window.__game.reset(0); T.enterCavern() })
        await sleep(120)
        const cav = await page.evaluate(() => {
            const g = window.__game
            let s = g.state()
            for (let i = 0; i < 30; i++) { g.step({}); s = g.state() }
            const c = document.querySelector('canvas')
            const ctx = c.getContext('2d')
            const dpr = window.devicePixelRatio || 1
            const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
            const tx = (c.width / dpr - 800 * sc) / 2
            const ty = (c.height / dpr - 600 * sc) / 2
            // x=270 keeps clear of the gang's backs (308-452) and of every
            // shimmer dash row; the three y's walk the pool top to bottom.
            const at = (wx, wy) => {
                const x = Math.round((tx + wx * sc) * dpr)
                const y = Math.round((ty + wy * sc) * dpr)
                const p = ctx.getImageData(x, y, 2, 2).data
                return [p[0], p[1], p[2]]
            }
            return { scales: s.crocScales, line: at(270, 551), body: at(270, 570), deep: at(270, 580) }
        })
        const near = (c, t) => Math.abs(c[0] - t[0]) <= 16 && Math.abs(c[1] - t[1]) <= 16 && Math.abs(c[2] - t[2]) <= 16
        r.check('#4936 the cave gang carries scale-4 backs on the 280px pool (the surface width law)',
            cav.scales.length === 3 && cav.scales.every(v => v === 4), JSON.stringify(cav.scales))
        r.check('#4936 the cavern pool darkens toward the floor: waterline, body, bottomless band',
            near(cav.line, [0x38, 0x68, 0x90]) && near(cav.body, [0x2C, 0x58, 0x78]) && near(cav.deep, [0x20, 0x4A, 0x68]),
            JSON.stringify({ line: cav.line, body: cav.body, deep: cav.deep }))
        const src = readFileSync(GAME_FILE, 'utf8')
        r.check('#4936 the escape screen names the door (the deep way vs the plain way)',
            src.includes("escapeRoute === 'cavern' ? 'ESCAPED! THE DEEP WAY' : 'ESCAPED!'"), 'source')
        r.check('#4936 the cave band drips: a slow sine drip with the ceiling answering',
            src.includes('playSweep(1500, 420, 0.09') && src.includes('playSweep(1100, 360, 0.12'), 'source')
        r.check('#4936 the quick-climb sign hangs at the canopy, not in the brick',
            src.includes("ctx.fillText('QUICK-CLIMB', obj.x + 70, CANOPY_Y - 3)")
            && !src.includes("ctx.fillText('QUICK-CLIMB', obj.x + 70, UNDERGROUND_Y - 14)"), 'source')
    }

    { // #5817 — the ROM's hole bands (HoleBoundsTab ×5) still catch Harry.
      // #7163 retired the #4995 shelf/riser cave network (the ROM has no
      // multi-level caves — one flat cave floor per room), so the shelf
      // geometry, riser-foot and climb-law pins go with it. What survives is
      // the hole law itself: the bands are the ROM's, and they still toll.
        // #5817 — the bands are literally the ROM's HoleBoundsTab ×5.
        const srcBands = readFileSync(GAME_FILE, 'utf8')
        r.check('#5817 HOLE_BANDS are the ROM HoleBoundsTab x5 (single 360-395, triple 220/360/480)',
            /single:\s*\[\[360,\s*395\]\]/.test(srcBands) &&
            /triple:\s*\[\[220,\s*275\],\s*\[360,\s*395\],\s*\[480,\s*535\]\]/.test(srcBands), 'source')
        // #5817 — the narrow bands actually catch Harry at the ROM's x: warp to
        // pit screens, walk him east from the west edge (x=50), and capture where
        // the pit toll first fires. Each toll must land inside the FIRST band of
        // its room's HoleBoundsTab x5 — the crack, not the old wide band. A fresh
        // reset per screen keeps score/lives/isFalling clean (the proven pattern).
        const bandDrive = await page.evaluate(() => {
            const g = window.__game
            const results = []
            for (let n = 1; n <= 15 && results.length < 3; n++) {
                g.reset(0)
                window.__pitfallTest.warpScreen(n)
                const s0 = g.state()
                if (s0.room !== 'pit' || !s0.pitHoles) continue
                const score0 = s0.score
                for (let i = 0; i < 260; i++) {
                    g.step({ right: true })
                    const s = g.state()
                    if (s.score < score0) { results.push({ n, pattern: s0.pitHoles, x: s.x, lives: s.lives }); break }
                }
            }
            g.reset(0)
            return results
        })
        r.check('#5817 the narrow bands catch Harry at the ROM HoleBoundsTab x5 x',
            bandDrive.length > 0 && bandDrive.every(t => {
                const first = t.pattern === 'triple' ? [220, 275] : [360, 395]
                return t.x > first[0] && t.x <= first[1] && t.lives === 3
            }),
            JSON.stringify(bandDrive))
        await page.evaluate(() => window.__game.reset(0))
    }

    await page.evaluate(() => window.__game.reset(0))
    await sleep(100)
}

{ // HUD urgency + treasure tiers (#4901) — the clock flashes heat under 1:00,
    // and the count colors by its tier. Pinned via the DEV warp hook; the pixels
    // are sampled through the letterbox math like the ladder checks.
    const sampleHud = () => page.evaluate(() => {
        const c = document.querySelector('canvas')
        const g = c.getContext('2d')
        const dpr = window.devicePixelRatio || 1
        const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
        const tx = (c.width / dpr - 800 * sc) / 2
        const ty = (c.height / dpr - 600 * sc) / 2
        const scan = (wx0, wy0, wx1, wy1) => {
            const out = []
            for (let wx = wx0; wx <= wx1; wx += 2)
                for (let wy = wy0; wy <= wy1; wy += 2) {
                    const x = Math.round((tx + wx * sc) * dpr)
                    const y = Math.round((ty + wy * sc) * dpr)
                    const p = g.getImageData(x, y, 1, 1).data
                    out.push([p[0], p[1], p[2]])
                }
            return out
        }
        return { timer: scan(360, 10, 440, 28), counter: scan(360, 33, 440, 46) }
    })
    const red = (px) => px[0] > 200 && px[1] < 120 && px[2] < 110
    const amber = (px) => px[0] > 220 && px[1] > 120 && px[1] < 210 && px[2] < 60
    const green = (px) => px[0] > 90 && px[0] < 160 && px[1] > 160 && px[1] < 200 && px[2] > 90 && px[2] < 160
    await page.evaluate(() => window.__game.reset(0))
    await page.evaluate(() => window.__pitfallTest.warpTime(45))
    await sleep(150)
    const hud = await sampleHud()
    r.check('timer flashes heat under 1:00', hud.timer.some(red), `${hud.timer.filter(red).length} red px / ${hud.timer.length} scanned`)
    await page.evaluate(() => window.__pitfallTest.warpTime(1200))
    await page.evaluate(() => window.__pitfallTest.collect(10))
    await sleep(150)
    const hud2 = await sampleHud()
    r.check('treasure counter tiers amber at 10+', hud2.counter.some(amber), `${hud2.counter.filter(amber).length} amber px / ${hud2.counter.length} scanned`)
    await page.evaluate(() => window.__pitfallTest.collect(32))
    await sleep(150)
    const hud3 = await sampleHud()
    r.check('treasure counter tiers green at 32', hud3.counter.some(green), `${hud3.counter.filter(green).length} green px / ${hud3.counter.length} scanned`)
    await page.evaluate(() => window.__game.reset(0))
    await sleep(100)
}

// ------------------------------------------------- #4985 the vine's law ----
// The late-release law: let go near the bottom of the arc and the swing
// carries you; let go PAST it — the vine pulling back against your travel —
// and the grip slips into a tumble, a face-first landing, and half a second
// of dizziness that takes no input. Pinned behaviorally (the pendulum phase
// is exposed, so the release is timed off the law, not off tick counts) and
// off the source (threshold, reach, both landing floors, the demo's window).
{
    const results = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        const out = []
        const ok = (name, cond, detail = '') => out.push({ name, pass: !!cond, detail })
        const S = () => g.state()
        const late = (s) => {
            if (s.vineAngle == null) return false
            const dir = Math.sign(s.vineVAngle) || Math.sign(s.vineAngle) || 1
            return Math.sin(s.vineAngle) * dir > 0.19
        }
        const wait = (pred, budget, pad = {}) => {
            for (let t = 0; t < budget; t++) {
                g.step(pad)
                const s = S()
                if (s.pstate === 'dead') return { dead: true, t, s }
                if (pred(s)) return { done: true, t, s }
            }
            return { done: false, t: budget, s: S() }
        }
        const fresh = () => { g.reset(0); T.warpScreen(2); T.warpTo(400) }
        // Grab: stand under the vine in the tar-safe window (tick%300 < 50
        // keeps the swell under 0.45 through the jump), jump when the tip is
        // coming home to the bottom of its arc.
        const grab = () => {
            for (let attempt = 0; attempt < 30; attempt++) {
                const r = wait(s => (s.tick % 300) < 50 && s.tarPhase <= 0.45 &&
                    s.vineAngle != null && Math.abs(s.vineAngle) > 0.08 && Math.abs(s.vineAngle) < 0.3 &&
                    s.vineAngle * s.vineVAngle < 0, 400)
                if (!r.done) { fresh(); continue }
                if (r.dead) { fresh(); continue }
                g.step({ a: true })
                g.step({})
                const r2 = wait(s => s.pstate === 'swing', 35)
                if (r2.done) return r2.s
                fresh()
            }
            return null
        }

        fresh()
        // A — the reach and the clean release
        const sA = grab()
        ok('#4985 the vine is grabbable from a standing jump (the 280px tip bottoms out in reach)', !!sA, sA ? '' : 'never grabbed')
        if (sA) {
            ok('#4985 the grab pays the swing its 100', sA.score >= 2100, `score=${sA.score}`)
            const rel = wait(s => s.pstate !== 'swing', 3, { a: true })
            ok('#4985 a release near the bottom of the arc is clean — it stays a jump',
                rel.s.pstate === 'jump', `got ${rel.s.pstate}`)
        }

        // B — the late release, the tumble, the dizzy, the stand-up
        fresh()
        const sB = grab()
        ok('#4985 the vine can be taken a second time (the law does not spend itself)', !!sB, sB ? '' : 'never grabbed')
        if (sB) {
            const w = wait(late, 140)
            ok('#4985 the late phase comes round (the swing does not stall)', w.done && !w.dead, `done=${w.done} dead=${w.dead}`)
            if (w.done) {
                const rel = wait(s => s.pstate !== 'swing', 3, { a: true })
                ok('#4985 a release past the arc\'s bottom slips — the grip gives a spin',
                    rel.s.pstate === 'spin', `got ${rel.s.pstate}`)
                const tum = wait(s => s.spinT > 3, 6)
                ok('#4985 the tumble turns (spinT counts)', tum.s.spinT > 3, `spinT=${tum.s.spinT}`)
                const land = wait(s => s.pstate === 'stun' || s.pstate === 'dead', 90)
                ok('#4985 the spin lands on its feet of nobody — face first into a stun',
                    land.s.pstate === 'stun', `got ${land.s.pstate}`)
                if (land.s.pstate === 'stun') {
                    ok('#4985 the dizzy starts at half a second and counts down',
                        land.s.stunT > 0 && land.s.stunT <= 30, `stunT=${land.s.stunT}`)
                    const x0 = land.s.x
                    const lock = wait(s => false, 10, { left: true, a: true })
                    ok('#4985 the dizzy takes no input — no steering, no hop',
                        lock.s.pstate === 'stun', `got ${lock.s.pstate}`)
                    ok('#4985 the dizzy holds its ground', lock.s.x === x0, `${x0} → ${lock.s.x}`)
                    const rec = wait(s => s.pstate === 'idle', 40)
                    ok('#4985 the dizzy lifts and Harry stands', rec.done && rec.s.pstate === 'idle', `got ${rec.s.pstate}`)
                }
            }
        }
        return out
    })
    for (const t of results) r.check(t.name, t.pass, t.detail)

    // The source side of the law: the threshold, the reach, both landing
    // floors, the stun's clock, and the demo's own release window (the old
    // `angle < -0.2 && x > 450` could never be true at once — x IS the tip's
    // x — and now that the vine is grabbable the reel would hang on it).
    const src = readFileSync(GAME_FILE, 'utf8')
    r.check('#4985 the release law reads the pendulum off the 0.19 threshold',
        src.includes('const late = Math.sin(v.angle) * dir > 0.19'))
    r.check('#4985 the vine hangs to grab height (280px, tip bottoms at y=360)',
        src.includes('length: 280, angle: Math.PI / 4'))
    // #4995 — the shelf landing is a third tumble floor: surface, cave floor
    // and cave floor all call spinLand (#7163: the shelf floors went with the
    // cave network; the two landing floors left are the surface and the cave).
    r.check('#7163 both landing floors take the tumble (surface and cave floor call spinLand)',
        (src.match(/=== 'spin'\) spinLand\(\)/g) || []).length === 2)
    r.check('#4985 the dizzy counts itself out (stunT drains to standing)',
        src.includes("if (player.state === 'stun' && --player.stunT <= 0) {"))
    r.check('#4985 spin and stun sit outside the input and jump gates',
        src.includes("player.state !== 'spin' && player.state !== 'stun') {") &&
        src.includes("player.state !== 'spin' && player.state !== 'stun' && // #4985"))
    r.check('#4985 the demo releases in the clean window, never the dead branch',
        src.includes('v.angle > 0.04 && v.angle < 0.18 && v.vAngle > 0.02') && // #5052 — crest window
        !src.includes('player.vine.angle < -0.2 && player.x > 450'))
}

// --------------------------------------------- #5052 the honest grab ----
// The 40×60 net is gone: the vine is CAUGHT, not netted (box 20×40). Pinned
// live — a timed bank catch flies the whole tar crossing and lands clean; an
// overpass 45px above the hand is refused (the old net took it) while the
// reach throws the arms and blips exactly once — and pinned in the source
// (constants, the reel's lead law, the crest window, the reach pose). Three
// mutants: open the net, deafen the cue, blind the reel.
{
    const results = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        const out = []
        const ok = (name, cond, detail = '') => out.push({ name, pass: !!cond, detail })
        const S = () => g.state()
        const wait = (pred, budget, pad = {}) => {
            for (let t = 0; t < budget; t++) {
                g.step(pad)
                const s = S()
                if (s.pstate === 'dead') return { dead: true, t, s }
                if (pred(s)) return { done: true, t, s }
            }
            return { done: false, t: budget, s: S() }
        }
        const fresh = (x) => { g.reset(0); T.warpScreen(2); T.warpTo(x) }

        // A — the DENY at x=515 (east of the kill zone): jump so the eastbound
        // tip passes at its eastern height, ~45px over the hand. The old net
        // caught this; the honest box refuses. The reach must throw the arms
        // and blip EXACTLY ONCE for the pass.
        fresh(515)
        let denied = true, sawReach = false, blipOnce = false
        for (let attempt = 0; attempt < 25 && denied; attempt++) {
            const w = wait(s => s.pstate === 'idle' && s.tarPhase <= 0.45 &&
                s.vineAngle > 0.0 && s.vineAngle < 0.12 && s.vineVAngle > 0, 300)
            if (!w.done) { fresh(515); continue }
            const pre = S().reachFires
            g.step({ a: true })
            let swung = false, reach = false, fires = 0
            for (let t = 0; t < 40; t++) {
                g.step({})
                const s = S()
                if (s.reachT > 0) reach = true
                if (s.pstate === 'swing') { swung = true; break }
                if (s.pstate === 'dead') break
            }
            fires = S().reachFires - pre
            fresh(515)
            if (swung) { denied = false; break }
            if (reach) { sawReach = true; blipOnce = fires === 1; break }
        }
        ok('#5052 the honest box DENIES a tip 45px over the hand (the 40x60 net took it)', denied)
        ok('#5052 the near-miss throws the arms — the miss is legible', sawReach)
        ok('#5052 the blip fires exactly once per jump, not per tick', blipOnce)

        // B — the timed catch from the bank pays, and the crest release throws
        // the whole crossing: lands east of the tar (x > 500) with its life.
        let grabbed = false, flew = false, paid = 0
        for (let attempt = 0; attempt < 25 && !flew; attempt++) {
            const w = wait(s => s.pstate === 'idle' && s.tarPhase <= 0.45 &&
                s.vineAngle > 0.09 && s.vineAngle < 0.39 && s.vineVAngle < 0, 300)
            if (!w.done) { fresh(296); continue }
            const preScore = w.s.score
            g.step({ a: true, right: true }) // the reel jumps running: Space + Right together
            const w2 = wait(s => s.pstate === 'swing', 40, { right: true }) // the reel's jump is a running jump
            if (!w2.done) { fresh(296); continue }
            grabbed = true
            paid = S().score - preScore
            // The reel holds Right through the whole flight (attract default),
            // and the game's air steering overwrites vx with it — the crossing
            // is a RUN, from the bank hop to the landing stride.
            const w3 = wait(s => s.vineAngle > 0.04 && s.vineAngle < 0.18 && s.vineVAngle > 0.02, 200, { right: true })
            if (!w3.done) { fresh(296); continue }
            g.step({ a: true, right: true }) // the crest release
            const w4 = wait(s => s.pstate === 'idle' || s.pstate === 'run', 70, { right: true })
            if (!w4.dead && w4.done && w4.s.x > 500) { flew = true; break }
            fresh(296)
        }
        ok('#5052 a bank jump timed to the lead catches the vine and pays its 100', grabbed && paid >= 100, `paid=${paid}`)
        ok('#5052 the crest release carries Harry clean over the tar — the vine is a route', flew)
        return out
    })
    for (const t of results) r.check(t.name, t.pass, t.detail)

    // The source side: the box is named and tight, the net and the blind hop
    // are gone, the reel reads the arc, the reach is drawn, the wink is wired.
    const src = readFileSync(GAME_FILE, 'utf8')
    r.check('#5052 the grab box is contact size, named (20x40)',
        src.includes('const VINE_GRAB_DX = 20, VINE_GRAB_DY = 40'))
    r.check('#5052 the 40x60 net is gone from the grab law',
        !src.includes('< 40 && Math.abs(player.y - tipY) < 60'))
    r.check('#5052 the blind bank hop is gone (the reel reads the arc)',
        !src.includes('player.x > 250 && player.x < 350') &&
        src.includes('vtx - player.x > VINE_LEAD_LO && vtx - player.x < VINE_LEAD_HI'))
    r.check('#5052 the reach pose is drawn when the near-miss fires',
        src.includes("pSprite = 'harry_reach'"))
    r.check('#5052 the bank gets its offer wink (the take-off is taught)',
        src.includes('tipX - player.x > VINE_LEAD_LO && tipX - player.x < VINE_LEAD_HI'))
    r.check('#5052 a fresh jump re-arms the blip (one reach per episode)',
        src.includes('player.reachBlip = true // #5052'))
}

// ------------------------------------------- #5062 the 2600's cues ----
// The shorthand trio (Tarzan yell, treasure fanfare, Dragnet death) is gone:
// the jungle speaks the original's onomatopoeia — ping (vine caught), bloop
// (bonus taken), yodel (into the pit), glug (into the tar), splash (into the
// water) and one two-part falling wail for every death. Live, each cue fires
// EXACTLY ONCE for its event (the counters ride the state wire — headless
// ears count cues, not hertz); in the source, every cue's voice is pinned
// and the shorthand lines are proven gone.
{
    const results = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        const out = []
        const ok = (name, cond, detail = '') => out.push({ name, pass: !!cond, detail })
        const S = () => g.state()
        const wait = (pred, budget, pad = {}) => {
            for (let t = 0; t < budget; t++) {
                g.step(typeof pad === 'function' ? pad(t) : pad)
                const s = S()
                if (pred(s)) return { done: true, t, s }
            }
            return { done: false, t: budget, s: S() }
        }
        const fresh = (screen, x) => {
            g.reset(0); T.warpScreen(screen)
            if (x !== undefined) T.warpTo(x)
            return S()
        }

        // A — the tar's swell takes you: glug, then the wail. Screen 2 is
        // the tar-and-vine screen the #5052 laws drive; standing at x=350,
        // the pit expands (phase > 0.5) and killPlayer(100, 0.24) speaks.
        let tar = null
        for (let attempt = 0; attempt < 12 && !tar; attempt++) {
            fresh(2, 350)
            const w = wait(s => s.pstate === 'dead', 300)
            if (!w.done) continue
            const s = w.s
            tar = { glug: s.cues.glug, wail: s.cues.wail, lives: s.lives, others: s.cues.ping + s.cues.yodel + s.cues.bloop + s.cues.splash }
        }
        ok('#5062 the tar takes its man with a glug then one wail (and nothing else)',
            !!tar && tar.glug === 1 && tar.wail === 1 && tar.others === 0, JSON.stringify(tar))

        // B — the timed bank catch (the #5052 lead window) pings ONCE and
        // nothing else: the catch is the ping, and the vine is silent air
        // no more.
        let caught = null
        for (let attempt = 0; attempt < 25 && !caught; attempt++) {
            fresh(2, 296)
            const w = wait(s => s.pstate === 'idle' && s.tarPhase <= 0.45 &&
                s.vineAngle > 0.09 && s.vineAngle < 0.39 && s.vineVAngle < 0, 300)
            if (!w.done) continue
            g.step({ a: true, right: true })
            const w2 = wait(s => s.pstate === 'swing', 40, { right: true })
            if (!w2.done) continue
            const s = w2.s
            caught = { ping: s.cues.ping, rest: s.cues.yodel + s.cues.bloop + s.cues.splash + s.cues.wail, paid: s.score - (w.s.score + 100) }
        }
        ok('#5062 the catch fires its ping exactly once and nothing else',
            !!caught && caught.ping === 1 && caught.rest === 0, JSON.stringify(caught))

        // C — the plunge splashes: find a live croc river, walk in between
        // the backs, and the swim entry speaks once. (Boarding a back is the
        // ride's own voice, not a splash — those attempts retry.)
        let plunge = null
        for (let attempt = 0; attempt < 40 && !plunge; attempt++) {
            const n = 1 + (attempt % 20)
            fresh(n)
            if (S().room !== 'croc_pit') continue
            const w = wait(s => s.swimming, 260, { right: true })
            if (!w.done) continue
            plunge = { splash: w.s.cues.splash, lives: w.s.lives }
        }
        ok('#5062 the plunge into the river splashes exactly once',
            !!plunge && plunge.splash === 1 && plunge.lives === 3, JSON.stringify(plunge))

        // D — the pit yodels the whole way down (the toll, not the death):
        // find a pit screen, walk into the hole, count the whistle, and the
        // life stays in your pocket.
        let yodel = null
        for (let attempt = 0; attempt < 40 && !yodel; attempt++) {
            const n = 1 + (attempt % 20)
            fresh(n)
            if (S().room !== 'pit') continue
            const w = wait(s => s.cues.yodel > 0, 260, { right: true })
            if (!w.done) continue
            yodel = { yodel: w.s.cues.yodel, lives: w.s.lives, wail: w.s.cues.wail }
        }
        ok('#5062 the pitfall yodels once on the drop — a toll, not a death',
            !!yodel && yodel.yodel === 1 && yodel.lives === 3 && yodel.wail === 0, JSON.stringify(yodel))

        // E — the bonus bloop: the take is one short blip (no fanfare).
        // #5193 — the treasure screen is the ROM's scene 5: BLACK QUICKSAND
        // with the prize beyond the sands (xPosObject 124 → 620, east of the
        // 330–470 band). The drive plays it the human way: walk the west bank,
        // read the pulse down (phase ≤ 0.05), then dash the band and the last
        // stretch to the prize — a 40-tick band crossing inside an 80+ tick
        // safe window. Non-treasure quicksand rooms (6/7) fail the dash harmlessly.
        let bloop = null
        for (let n = 1; n <= 60 && !bloop; n++) {
            fresh(n)
            if (S().room !== 'quicksand') continue
            const w1 = wait(s => s.x >= 310 || s.pstate === 'dead' || s.treasures > 0, 120, { right: true })
            if (!w1.done || w1.s.pstate === 'dead') continue
            const w2 = wait(s => s.tarPhase <= 0.05, 320, {})
            if (!w2.done) continue
            const w3 = wait(s => s.treasures > 0 || s.pstate === 'dead', 100, { right: true })
            if (!w3.done || w3.s.pstate === 'dead') continue
            bloop = { bloop: w3.s.cues.bloop, n, x: w3.s.x }
        }
        ok('#5062 a taken treasure bloops exactly once — the fanfare is gone',
            !!bloop && bloop.bloop === 1, JSON.stringify(bloop))
        return out
    })
    for (const t of results) r.check(t.name, t.pass, t.detail)

    // The source side: every cue's voice is pinned (a deafened cue can only
    // hide by EDITING the file — and then this section reddens), and every
    // shorthand voice is proven gone.
    const src = readFileSync(GAME_FILE, 'utf8')
    r.check('#5062 the catch pings on two rising square blips (988→1319)',
        src.includes("playTone(988, 0.05, 'square', 0.08)") &&
        src.includes("playTone(1319, 0.09, 'square', 0.07, 0.07)"))
    r.check('#5062 the bonus blips down once (880→660, no fanfare)',
        src.includes("playTone(880, 0.05, 'square', 0.08)") &&
        src.includes("playTone(660, 0.08, 'square', 0.08, 0.06)"))
    r.check('#5062 the pitfall is a 0.5s double yodel (880→110 saw + 440→60 tri)',
        src.includes("playSweep(880, 110, 0.5, 'sawtooth', 0.08)") &&
        src.includes("playSweep(440, 60, 0.5, 'triangle', 0.05)"))
    r.check('#5062 the tar glugs three rising blips (300/230/170)',
        src.includes("playTone(300, 0.07, 'square', 0.10)") &&
        src.includes("playTone(230, 0.07, 'square', 0.09, 0.09)") &&
        src.includes("playTone(170, 0.10, 'square', 0.08, 0.18)"))
    r.check('#5062 the death wails in two falling saw stages, tar delaying it past the glugs',
        src.includes("playSweep(560, 170, 0.34, 'sawtooth', 0.09, null, delay)") &&
        src.includes('playSweep(240, 80, 0.32, \'sawtooth\', 0.08, null, delay + 0.3)') &&
        src.includes('cueWail(wailDelay)') &&
        src.includes('cueGlug()\n                    killPlayer(100, 0.24)'))
    r.check('#5062 the shorthand is gone (no Tarzan yell, no Dragnet descent, no pickup fanfare)',
        !src.includes("playSweep(200, 600, 0.15, 'sawtooth')") &&
        !src.includes("playTone(440, 0.15, 'square')") &&
        !src.includes("playTone(262, 0.3, 'square')") &&
        !src.includes("playTone(523, 0.08, 'square')"))
    r.check('#5062 the counters ride the wire and restart silent',
        src.includes('cues: { ...cues }') && src.includes('resetCues()'))
}

// ------------------------------------------------ #7163 the two-way ladder ----
// #7163 restored the ROM's ladder law: every pit room carries ONE ladder at
// x=400 — solid ground, outside every HoleBoundsTab band — and it is TWO-WAY:
// climb UP from the cave floor, climb DOWN from the surface. The climb is
// owned by the ladder kind that grabbed it; letting go frees only that climb.
// The driven laws (pocket drive-out, sealed cycles, the wall audit) live in
// the #5194/#7163 no-soft-lock gate below; these are the clauses that ARE
// the law.
{
    const src = readFileSync(GAME_FILE, 'utf8')
    r.check('#7163 the ladder is two-way: Up grabs from the cave floor, Down from the surface',
        src.includes('(player.y >= UNDERGROUND_Y - 20 && keys.ArrowUp) ||') &&
        src.includes('(player.onGround && player.y <= GROUND_Y && keys.ArrowDown)'))
    r.check('#7163 the climb is owned by the ladder it grabbed; letting go frees only its own',
        src.includes('player.climbOn = obj') &&
        src.includes('else if (player.onLadder && player.climbOn === obj)'))
    r.check('#7163 the top dismount hops off sideways — the ladder stands on solid ground',
        src.includes('player.x = obj.x // #7163'))
}

// The down leg, DRIVEN. The pins above say the ladder is two-way; this walks
// one way across it. Stand on the surface at the ladder foot (x=400 — solid
// ground in both room types, outside every HoleBoundsTab band), hold Down:
// the ROM's second climb start (`.skipClimbUp`, Jentzsch v0.9) grabs, the
// climb steps down 2px/tick, and the bottom dismount stands Harry at
// UNDER_GROUND with the sticky flag riding down with him (#7163). This is
// also the driven leg the human-path cut removed — the harness walks the real
// input path, so the down grab and the bottom dismount answer to a test.
{
    const res = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest, S = () => g.state()
        T.warpScreen(12); T.warpTo(400) // the surface at the ladder foot
        let sawClimb = false
        for (let t = 0; t < 120; t++) {
            g.step({ down: true })
            const s = S()
            if (s.pstate === 'climb') sawClimb = true
            if (s.screen !== 12 || s.lives !== 3) break
        }
        const fin = S()
        return {
            sawClimb, y: fin.y, inCave: fin.inCave, screen: fin.screen, lives: fin.lives,
        }
    })
    r.check('#7163 the ladder answers Down from the surface: the climb carries Harry to the cave floor, the flag with him',
        res.sawClimb && res.y >= 546 && res.inCave === 1 && res.screen === 12 && res.lives === 3,
        JSON.stringify(res))
}

// ------------------------------------------------- #5194/#7163 no soft-lock ----
// The ROM's own law, restored by #7163: every pit room carries a wall (bit7),
// and the wall splits the cave floor into two pockets — the ladder (x=400)
// stands in one, the other is sealed off from it. The original seals pockets
// with the same walls, the same LFSR and the same ±3 underground hop: some
// arrival pairs cycle forever (4↔1, 15↔12, 36↔33, 90↔87, 187↔184, 245↔242)
// and the ROM ends those runs with the timer. A sealed pocket is not a bug
// to fix — it is the ROM's geometry (#7163 accepts it; the old #5194 law,
// "every pocket escapes via a shaft", is retired with the shafts). What
// #7163 still guarantees, and this gate pins, is twofold: every pocket whose
// arrival side carries the ladder drives out — walked to, grabbed, climbed —
// and the wall law itself is the ROM's, re-derived here from the LFSR
// (copied, not imported) screen by screen. A derived sealed 2-cycle is
// pinned as sealed: the driver must not walk out of it; the run ends it.
{
    const res = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest
        const GROUND = 450
        const out = []
        const ok = (name, cond, detail = '') => out.push({ name, pass: !!cond, detail })
        // #7163 — the ROM's driver: the exit is the ladder (x=400), and it is
        // in Harry's pocket iff the wall (if any) does not stand between. Walk
        // there, press Up, climb out the top onto the screen he fell under. No
        // ladder in the pocket: walk to the near edge and take the ±3 crossing
        // — the ROM's sealed cycles eat the budget and the timer ends them, so
        // 'stuck' there is the law, not a failure. Scorpion law (#5818): one
        // conditional hop clears the kill line ahead. Success = back on the
        // surface ('escaped'), or the run ended by hazard/timer ('ended') —
        // either way, not soft-locked. Screen revisits are counted on
        // transitions: six visits to one screen IS a cycle.
        const escaper = (budget) => {
            let t = 0
            const l0 = g.state().lives
            const visits = {}
            let last = g.state().screen
            visits[last] = 1
            while (t < budget) {
                const s = g.state()
                if (s.done) return 'ended'
                if (s.y < GROUND + 2) return 'escaped'
                if (s.lives < l0) return 'ended'
                if (s.screen !== last) {
                    last = s.screen
                    visits[last] = (visits[last] || 0) + 1
                    if (visits[last] > 6) return { stuck: `cycle@${last}` }
                }
                const wallX = s.wallSide === 'left' ? 85 : s.wallSide === 'right' ? 680 : null // #5817
                const ladder = (s.ladderXs || []).find((x) =>
                    wallX === null || (s.x < wallX ? x < wallX : x > wallX))
                if (ladder !== undefined) {
                    if (Math.abs(s.x - ladder) <= 12) { g.step({ up: true }); t++; continue }
                    const dir = ladder > s.x ? 1 : -1
                    const scorp = (s.scorpXs || [])[0]
                    const ahead = scorp === undefined ? -1 : (scorp - s.x) * dir
                    const hop = ahead > 0 && ahead < 40
                    g.step(dir > 0 ? { right: true, a: hop } : { left: true, a: hop }); t++
                } else {
                    g.step(s.x < 400 ? { left: true } : { right: true }); t++
                }
            }
            return { stuck: `@${g.state().screen}x${Math.round(g.state().x)}y${g.state().y}` }
        }
        // Is the ladder in the pocket Harry stands in? (x, wallSide) → bool.
        const ladderInPocket = (x, wallSide) => {
            const wallX = wallSide === 'left' ? 85 : wallSide === 'right' ? 680 : null
            return wallX === null || (x < wallX ? 400 < wallX : 400 > wallX)
        }
        // An independent re-derivation of the wall law (same LFSR as the route
        // audit, copied not imported): pit room = sceneBits 0/1, wall side =
        // bit7 (1 → right/680, 0 → left/85) — Jentzsch v0.9, straight.
        const lfsr = (b) => ((b << 1) & 0xFF) | (((b >> 3) & 1) ^ ((b >> 4) & 1) ^ ((b >> 5) & 1) ^ ((b >> 7) & 1))
        const byteAt = (n) => { let b = 0xC4; for (let i = 0; i < ((n % 255) + 255) % 255; i++) b = lfsr(b); return b }
        const isPit = (n) => ((byteAt(n) >> 3) & 7) <= 1
        const wantWall = (n) => (byteAt(n) & 0x80) ? 'right' : 'left'

        // 1 — the wall law, screen by screen: the wire matches the LFSR on
        // every pit room, the ladder stands in every one, non-pit rooms carry
        // no wall at all.
        const wallBad = []
        let pitRooms = 0
        const sealedCycles = []
        for (let n = 1; n < 255; n++) {
            g.reset(0)
            T.warpScreen(n)
            const s = g.state()
            if (!isPit(n)) {
                if (s.wallSide !== null) wallBad.push(`#${n} non-pit wall ${s.wallSide}`)
                continue
            }
            pitRooms++
            if (s.wallSide !== wantWall(n)) wallBad.push(`#${n} wall ${s.wallSide} want ${wantWall(n)}`)
            if ((s.ladderXs || []).indexOf(400) === -1) wallBad.push(`#${n} ladderless`)
            // The ROM's sealed 2-cycles, derived: wall(A)=L seals A's west
            // arrival (x=10, west of the wall) and wall(A-3)=R seals the west-
            // crossing arrival at A-3 (x=790, east of its wall) — the pair
            // eats the walker forever. Mirror: wall(A)=R / wall(A+3)=L.
            if (wantWall(n) === 'left' && isPit(n - 3) && wantWall(n - 3) === 'right')
                sealedCycles.push({ a: n, x: 10, b: n - 3 })
            if (wantWall(n) === 'right' && isPit(n + 3) && wantWall(n + 3) === 'left')
                sealedCycles.push({ a: n, x: 790, b: n + 3 })
        }
        ok('#7163 the wall law is the ROM\'s, re-derived: pit rooms carry the bit7 wall and the ladder, the rest no wall (255-screen audit)',
            wallBad.length === 0 && pitRooms >= 40, `${pitRooms} pit rooms: ${wallBad.slice(0, 6).join(' ')}`)

        // 2 — every ladder pocket drives out: the ladder-side hop arrivals and
        // the ladder-side pocket middle (#5817's four standing points, the
        // sealed half retired — the ROM seals it, #7163 accepts).
        const trapped = []
        for (let n = 1; n < 255; n++) {
            g.reset(0)
            T.warpScreen(n)
            const s = g.state()
            if (!isPit(n)) continue
            const wallL = s.wallSide === 'left'
            const entries = [10, 790, wallL ? 35 : 250, wallL ? 550 : 750]
                .filter((x) => ladderInPocket(x, s.wallSide))
            for (const x of entries) {
                T.warpTo(x, 550)
                const r0 = escaper(4000)
                if (r0 !== 'escaped' && r0 !== 'ended') trapped.push(`#${n}@${x}${r0.stuck}`)
            }
        }
        ok('#7163 every ladder pocket drives out — climb the ROM ladder from both hop arrivals and the pocket middle',
            trapped.length === 0, `${trapped.length} trapped: ${trapped.slice(0, 6).join(' ')}`)

        // 3 — the sealed cycle stays sealed: the ROM seals it with the same
        // walls, the same LFSR, the same ±3 hop. The driver must NOT walk out
        // of one; the run ends it (timer), as the original ends it.
        const cycle = sealedCycles[0]
        let cycleHeld = sealedCycles.length > 0
        let cycleDetail = `${sealedCycles.length} sealed cycles derived`
        if (cycle) {
            g.reset(0)
            T.warpScreen(cycle.a); T.warpTo(cycle.x, 550)
            const r0 = escaper(3000)
            cycleHeld = r0 !== 'escaped'
            cycleDetail = JSON.stringify({ cycle: [cycle.a, cycle.b], result: r0 === 'escaped' ? 'escaped' : r0 === 'ended' ? 'ended' : 'stuck' })
        }
        ok('#7163 a sealed 2-cycle stays sealed (the ROM\'s own pockets; the timer ends them)',
            cycleHeld, cycleDetail)
        return out
    })
    for (const q of res) r.check(q.name, q.pass, q.detail)
}

// ------------------------------------------------ #7163 border law + chains ----
// The ROM's screen-step law, restored: the underground hop is ±3 screens, the
// surface one (the scene-step runs the LFSR x+1 times above ground, x=2 below
// — RightRandom/LeftRandom). So the #4930 landing chain survives by DRIVING
// (12→9 west, 1→4 east), not derivation; the one-screen cave walk of #5213
// died with the tunnels. The cave floor still answers Space and still ticks
// its landings. Pinned where they stand.
{
    const res = await page.evaluate(() => {
        const g = window.__game, T = window.__pitfallTest, S = () => g.state()
        const out = []
        const ok = (name, pass, detail) => out.push({ name, pass: !!pass, detail })
        // A — the cave answers Space: the fall puts Harry on a cave floor with
        // a tracker on it, so the hop must open underground too. Stand on the
        // floor and press: y lifts clear of the scorpion line (540).
        T.warpScreen(3); T.warpTo(200, 550) // scorpion here tracks from 380 (#5818 chase law)
        g.step({ a: true })
        let hopped = false
        for (let t = 0; t < 12 && !hopped; t++) { hopped = S().y < 540; if (!hopped) g.step({ a: true }) }
        ok('#7163 the cave floor answers Space: a hop lifts Harry clear of the scorpion line',
            hopped, `y=${S().y}`)
        // B — the #4930 landing chain, driven. Screen 12 is a pit room; its
        // west edge must still HOP ±3 — land on 9, lives kept. Plain walk:
        // grounded at the edge, the step law is read at the crossing tick.
        // (Screen 12's wall stands right/680 — west of it is open road.)
        const walkPlain = (from, key) => {
            for (let t = 0; t < 600; t++) {
                const s = S()
                if (s.screen !== from) return s
                if (s.pstate === 'dead') return s
                g.step({ [key]: true })
            }
            return S()
        }
        T.warpScreen(12); T.warpTo(400, 550) // the ladder foot — solid ground, west of the wall
        const at9 = walkPlain(12, 'left')
        ok('#7163 a pit room still rides the ±3 hop: screen 12\'s west edge lands on 9, lives kept (#4930 route by driving)',
            at9.screen === 9 && at9.lives === 3 && at9.pstate !== 'dead',
            JSON.stringify({ screen: at9.screen, lives: at9.lives }))
        // C — the hop east too: screen 1's east edge (east of its right wall,
        // in the pocket) faces open rooms — still hops three, landing on 4.
        // Pit edges hop in both directions, whatever faces them.
        T.warpScreen(1); T.warpTo(720, 550)
        const at4 = walkPlain(1, 'right')
        ok('#7163 a pit room still hops east too: screen 1\'s east edge lands on 4, lives kept',
            at4.screen === 4 && at4.lives === 3 && at4.pstate !== 'dead',
            JSON.stringify({ screen: at4.screen, lives: at4.lives }))
        return out
    })
    for (const t of res) r.check(t.name, t.pass, t.detail)

    // Source side: the clauses that ARE the law.
    const src = readFileSync(GAME_FILE, 'utf8')
    r.check('#7163 the screen-step law is the ROM\'s: underground hops 3, the surface 1',
        src.includes('const hop = player.y > GROUND_Y ? 3 : 1'))
    r.check('#7163 the cave floor ticks its landings: one dry square, gated on impact',
        src.includes("if (player.vy > 1.5) audioController.playTone(300, 0.035, 'square', 0.045)"), 'source')
}

// ------------------------------------------------- #5819 object voices ----
// The four silent objects speak: the rolling log rumbles, the fire crackles,
// the cobra hisses, the scorpion skitters. Each voice rides its own beat
// (never the sprite's cadence alone, never another voice's), each is gated
// to Harry's near half of the screen, and each is deterministic — the beats
// are gameTime modulos, so two runs sound the same. Pinned at the source:
// a deafened identity can only hide by EDITING this file, and then this
// section reddens.
{
    const srcV = readFileSync(GAME_FILE, 'utf8')
    r.check('#5819 the rolling log rumbles once per roll cycle (58Hz sine, 12-tick beat, near-half gated)',
        srcV.includes('if (obj.rolling && gameTime % 12 === 0 && Math.abs(player.x - obj.x) < 360)') &&
        srcV.includes("audioController.playTone(58, 0.06, 'sine', 0.035)"))
    r.check('#5819 the fire crackles off the flicker (9-tick high-cutoff noise pops)',
        srcV.includes("if (obj.type === 'fire' && gameTime % 9 === 0 && Math.abs(player.x - obj.x) < 360)") &&
        srcV.includes('audioController.playFilteredNoise(0.03, 0.016, 2400)'))
    r.check('#5819 the cobra hisses on a 1.6s beat: one breath plus a quieter tail',
        srcV.includes("if (obj.type === 'snake' && gameTime % 96 === 24 && Math.abs(player.x - obj.x) < 360)") &&
        srcV.includes('audioController.playFilteredNoise(0.26, 0.026, 3000)') &&
        srcV.includes('audioController.playFilteredNoise(0.14, 0.012, 2200, 0.22)'))
    r.check('#5819 the scorpion skitters on the leg flip while it tracks — the arrival is silence, the surface is silence',
        srcV.includes('if (gameTime % SCORP_GATE === 0 && Math.abs(player.x - obj.x) >= SCORP_STEP &&') &&
        srcV.includes('player.y > UNDERGROUND_Y - 40 && Math.abs(player.x - obj.x) < 320)') &&
        srcV.includes("audioController.playTone(2100, 0.012, 'square', 0.011)"))
    r.check('#5819 the voices are deterministic — no RNG anywhere in the jungle',
        !/Math\.random\(\)/.test(srcV))
}

// --------------------------------------------------- #7065 sky language ----
// The sky family must keep the frame's stepped pixel register: dithered
// color-RAM seams between the bands, stepped wisp silhouettes, stair-step
// canopy holes. A hard band edge or a punched rect is a UI line, not jungle
// (ART.md: one consistent pixel/stroke language). Pinned at the source — the
// lie can only hide by editing this file, and then this section reddens.
{
    const srcSky = readFileSync(GAME_FILE, 'utf8')
    r.check('#7065 the band seams dither — 2px checker teeth on both sides of each seam (source)',
        srcSky.includes('for (let x = 0; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 214, 2, 4)') &&
        srcSky.includes('for (let x = 2; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 218, 2, 4)') &&
        srcSky.includes('for (let x = 0; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 280, 2, 4)') &&
        srcSky.includes('for (let x = 2; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 284, 2, 4)'))
    r.check('#7065 the cloud wisps are stepped silhouettes, not UI rects (source)',
        srcSky.includes('const wisp = (x, y, w) =>') &&
        srcSky.includes('ctx.fillRect(x + 10, y - 8, w - 26, 4)') &&
        srcSky.includes('ctx.fillRect(x + 8, y + 6, w - 20, 4)') &&
        !srcSky.includes('ctx.fillRect(120, 240, 70, 8)'))
    r.check('#7065 the canopy sky holes wear stair-step tabs, not punched chips (source)',
        srcSky.includes('ctx.fillRect(hx + 6, hy - 4, 12, 4)') &&
        srcSky.includes('ctx.fillRect(hx + hw - 26, hy + hh, 12, 4)'))
}

// --------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    await browser.close() // the child launches its own browser
    const original = readFileSync(GAME_FILE, 'utf8')
    const originalRiver = readFileSync(RIVER_FILE, 'utf8')
    const originals = { [GAME_FILE]: original, [RIVER_FILE]: originalRiver }
    const mutants = [
        ['tiers swapped (10k pays 20k, 32 pays 10k)',
            GAME_FILE,
            'n >= TOTAL_TREASURES ? 20000 : n >= 10 ? 10000 : 0',
            'n >= TOTAL_TREASURES ? 10000 : n >= 10 ? 20000 : 0'],
        ['the ten-tiers threshold moved to eleven',
            GAME_FILE,
            'n >= 10 ? 10000',
            'n >= 11 ? 10000'],
        ['the climb no longer ends the run',
            GAME_FILE,
            'escaped = true\n',
            'escaped = false\n'],
        ['a sunk mount no longer takes its rider (#4915)',
            GAME_FILE,
            'if (c.submerged) {\n                    killPlayer(100) // your mount went down',
            'if (false) {\n                    killPlayer(100) // your mount went down'],
        ['the river is a cave pit again — no swim (#4915)',
            GAME_FILE,
            'if (!handled && player.y >= GROUND_Y) {',
            'if (false && player.y >= GROUND_Y) {'],
        ['the croc count ignores the ROM and width (#5027: 7 crocs into a 160px stream)',
            GAME_FILE,
            'count = Math.min(rom.count, 7, maxCount)',
            'count = 7'],
        ['#5027 the cycle freezes: every river is ROM A and the jungle stops looping its designs',
            GAME_FILE,
            'const rom = RIVER_ROM[(CROC_ORDINAL[index] - 1 + 3) % 3]',
            'const rom = RIVER_ROM[0]'],
        ['the river leaves the ROM cycle: every screen rebuilds the old uniform pool (#4921/#5027)',
            GAME_FILE,
            'river = crocLayout(index)',
            'river = { left: 300, right: 500, width: 200, crocs: crocLayout(index).crocs.slice(0, 3) }'],
        ['mercy off: the first sunk back in reach drowns you beside a dry one (#4921)',
            RIVER_FILE,
            'if (c.submerged) { anySubmerged = true; continue }',
            'if (c.submerged) { return { mount: null, fatal: true } }'],
        ['#4930 the cavern floor never opens: walking off the bank hits solid rock',
            GAME_FILE,
            'const overCavePool = caverMode() &&',
            'const overCavePool = false &&'],
        ['#4930 the cavern water rejects swimmers: fall in and you keep falling',
            GAME_FILE,
            'if (!handled && player.y >= CAVE_SWIM_Y) {',
            'if (false && player.y >= CAVE_SWIM_Y) {'],
        ['#4930 the escape route is never recorded: the two ways out read identical',
            GAME_FILE,
            'escapeRoute = route',
            'escapeRoute = null'],
        ['#4930 the cave gang loses its stagger: croc1 spawns beside croc0',
            GAME_FILE,
            '{ x: 380, phase: 60 },',
            '{ x: 380, phase: 0 },'],
        ['#4943 the deep runs shallow: the sink timer never starts, open water carries',
            GAME_FILE,
            '} else if (w.deepWater) {',
            '} else if (false && w.deepWater) {'],
        ['#4943 every river runs deep: streams drown the stroke that must carry them',
            GAME_FILE,
            'const deep = width >= DEEP_WIDTH',
            'const deep = width >= 0'],
        // #4995 — the anchor names BOTH reset sites (killPlayer's plant and the
        // landing's re-plant, #4983); the driver mutates every occurrence, so
        // the drop reads the stale phases and the #4951 pin goes red.
        ['#4951 the sink that kills you is still there at the drop: no spawn-stagger reset on death',
            GAME_FILE,
            "if (o.type === 'croc') { o.mouthTimer = o.spawnPhase; o.sinking = false; o.submerged = false; o.squash = 0 }",
            "if (o.type === 'croc') { o.squash = 0 }"],
        ['#4951 the squash goes flat again: a held hard frame instead of the q^2 spring',
            GAME_FILE,
            'const ease = q * q',
            'const ease = 1'],
        ['#4985 the late window never comes: every release is clean again',
            GAME_FILE,
            'const late = Math.sin(v.angle) * dir > 0.19',
            'const late = Math.sin(v.angle) * dir > 99'],
        ['#4985 the dizzy leaks steering: the stun gate forgot it takes no input',
            GAME_FILE,
            "player.state !== 'spin' && player.state !== 'stun') {",
            "player.state !== 'spin') {"],
        ['#4985 the dizzy never lifts: the stand-up clock runs to minus forever',
            GAME_FILE,
            '--player.stunT <= 0',
            '--player.stunT <= -9999'],
        ['#4985 the vine hangs out of reach again: 170px, tip 123px above the apex',
            GAME_FILE,
            'length: 280, angle: Math.PI / 4',
            'length: 170, angle: Math.PI / 4'],
        ['#4985 the spin never lands: the cave floor forgets the tumble',
            GAME_FILE,
            "if (player.state === 'spin') spinLand() // #4985 — the cave floor takes the tumble too\n                    else player.state = player.vx !== 0 ? 'run' : 'idle'",
            "player.state = player.vx !== 0 ? 'run' : 'idle'"],
        ['#4995 the fuse pays every crossing: the visited set is forgotten',
            GAME_FILE,
            'if (screensPaid.has(dest)) return',
            'if (false) return'],
        ['#5035 the ramp becomes farmable: raw borders count the trip, not distinct screens',
            GAME_FILE,
            '(screensPaid.size - 1) / TRIP_CROSSINGS',
            'crossings / TRIP_CROSSINGS'],
        ['#5035 the pace cap opens: the jungle never promises a ceiling it keeps',
            GAME_FILE,
            'const paceLevel = () => Math.min(trip, PACE_MAX_LEVEL)',
            'const paceLevel = () => Math.min(trip, PACE_MAX_LEVEL + 4)'],
        ['#5052 the net opens again: a 40x60 catch makes timing a rumor',
            GAME_FILE,
            'const VINE_GRAB_DX = 20, VINE_GRAB_DY = 40',
            'const VINE_GRAB_DX = 40, VINE_GRAB_DY = 60'],
        ['#5052 the near-miss goes silent: a missed catch is invisible air again',
            GAME_FILE,
            'player.reachT = 6',
            'player.reachT = 0'],
        ['#5052 the reel goes blind again: it hops at the hole mouth, not at the arc',
            GAME_FILE,
            'vtx - player.x > VINE_LEAD_LO && vtx - player.x < VINE_LEAD_HI',
            'player.x > 250 && player.x < 350'],
        ['#5062 death goes silent: the wail leaves killPlayer',
            GAME_FILE,
            'cueWail(wailDelay)',
            'cues.wail += 0 // mutant: silent death'],
        ['#5062 the catch pays nothing: the vine is silent air again',
            GAME_FILE,
            'cuePing()',
            'cues.ping += 0 // mutant: mute the ping'],
        ['#5062 the swell takes Harry without a word: the tar forgets its glugs',
            GAME_FILE,
            'cueGlug()',
            'cues.glug += 0 // mutant: mute the tar'],
        ['#5062 the fall stubs its whistle: back to saying nothing on the way down',
            GAME_FILE,
            'cueYodel()',
            'cues.yodel += 0 // mutant: mute the yodel'],
        ['#4930 the quick-climb opens from the surface again: the exit becomes an entrance',
            GAME_FILE,
            '(player.y >= UNDERGROUND_Y - 20 && (keys.ArrowUp || keys.ArrowDown))',
            '(player.y >= GROUND_Y - 20 && (keys.ArrowUp || keys.ArrowDown))'],
        ['#7163 the wall stands on the wrong side: the ROM bit reads backwards',
            GAME_FILE,
            "undergroundWallSide = (roomByte & 0x80) ? 'right' : 'left'",
            "undergroundWallSide = (roomByte & 0x80) ? 'left' : 'right'"],
        ['#7163 the pits forget the ladder again: every pocket becomes a trap',
            GAME_FILE,
            "objects.push({ type: 'ladder', x: 400 })",
            '/* mutant: the pit rooms forget their ladder */'],
        ['#7163 the cave floor closes its hop: Space stops answering underground',
            GAME_FILE,
            "player.onGround && player.y >= UNDERGROUND_Y || // #7163 — the cave floor's own hop, ceiling-clamped above",
            "false || // #7163 — the cave floor's own hop, ceiling-clamped above"],
        ['#5819 the log\'s rumble is deafened: the roll is silent again', GAME_FILE,
            "audioController.playTone(58, 0.06, 'sine', 0.035)",
            '/* the log keeps its old silence */'],
        ['#7065 the zenith/body seam is a hard color-RAM line again', GAME_FILE,
            'for (let x = 0; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 214, 2, 4)',
            'for (let x = 0; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 214, 2, 0)'],
        ['#7065 the cloud wisps are punched UI rects again', GAME_FILE,
            'ctx.fillRect(x + 10, y - 8, w - 26, 4)',
            'ctx.fillRect(x + 10, y - 8, w - 26, 0)'],
        ['#7065 the canopy holes are punched chips again', GAME_FILE,
            'ctx.fillRect(hx + 6, hy - 4, 12, 4)',
            'ctx.fillRect(hx + 6, hy - 4, 12, 0)'],
        // #7163 — the ROM laws this rebuild restored: the border hop,
        // the two-way ladder, the sticky cave flag, the fall gate. Each
        // lies at one law site; the #7163 section's drives and the
        // 255-screen audit kill them.
        ['#7163 the border forgets the depth: every crossing hops one screen',
            GAME_FILE,
            'const hop = player.y > GROUND_Y ? 3 : 1',
            'const hop = 1'],
        ['#7163 the ladder forgets the way up: the cave pocket grabs nothing',
            GAME_FILE,
            '(player.y >= UNDERGROUND_Y - 20 && keys.ArrowUp) ||',
            'false ||'],
        ['#7163 the ladder forgets the way down: the surface never opens',
            GAME_FILE,
            '(player.onGround && player.y <= GROUND_Y && keys.ArrowDown)',
            '(false)'],
        ['#7163 the bottom dismount forgets the sticky flag: the cave never owns him',
            GAME_FILE,
            'player.inCave = true // #7163 — down in the cave',
            'player.inCave = false // #7163 — down in the cave'],
        ['#7163 the fall gate never fires: no hole swallows Harry anywhere',
            GAME_FILE,
            "} else if (roomType === 'pit' && player.onGround && player.y <= GROUND_Y) {",
            "} else if (false && roomType === 'pit' && player.onGround && player.y <= GROUND_Y) {"],
    ]
    let caught = 0
    for (const [name, file, from, to] of mutants) {
        if (!originals[file].includes(from)) { console.log(`FAIL mutant anchor: ${name}`); continue }
        // Every occurrence, not just the first: an anchor can name a law that
        // lives at more than one site (#4995 — the stagger reset sits at both
        // the kill and the landing; replace() mutated only the kill site and
        // the landing's re-plant masked it, so the mutant survived a dead law).
        plant(file, originals[file].split(from).join(to))
        try {
            const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname], { encoding: 'utf8' })
            const died = child.status !== 0
            if (died) caught++
            console.log(`  ${died ? 'caught ' : 'SURVIVED'} ${name}` +
                (died ? `  (${(child.stdout.match(/FAIL .*/) || [''])[0].trim()})` : ''))
        } finally {
            pull(file)
        }
    }
    console.log(`mutants: ${caught}/${mutants.length} caught`)
    process.exit(caught === mutants.length ? 0 : 1)
}

await r.exit(browser)
