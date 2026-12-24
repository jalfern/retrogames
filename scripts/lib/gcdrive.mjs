// drive grind-city end to end in headless Chrome via the contract.
import { openGame, launch } from './harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5178}/retrogames`
const browser = await launch()
try {
    const page = await openGame(browser, { url: `${BASE}/grind-city`, hook: '__grindTest' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })
    const out = []
    const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
    const STEP_MIN = 3   // eighths expected in ~700ms at real speed, halved for slow CI Chrome
    // Space with the focus dance the older legs learned — a click also advances
    // replay/over screens. Checks before it presses: an auto-finishing replay
    // must not be stepped past its screen.
    const skipTo = async (want) => {
        for (let i = 0; i < 4; i++) {
            const s0 = await page.evaluate(() => window.__grindTest.state())
            if (s0.screen === want) return s0
            await page.keyboard.press('Space')
            await new Promise(r => setTimeout(r, 250))
            const s1 = await page.evaluate(() => window.__grindTest.state())
            if (s1.screen === want) return s1
            await page.mouse.click(300, 300)
            await new Promise(r => setTimeout(r, 250))
        }
        return page.evaluate(() => window.__grindTest.state())
    }

    ok('boots clean', errors.length === 0, errors.join(';'))
    const attract = await page.evaluate(() => window.__game.state())
    await new Promise(r => setTimeout(r, 1200))
    const attract2 = await page.evaluate(() => window.__game.state())
    ok('attract skates on its own', attract2.tick > attract.tick + 30 && attract.phase === 'play' && attract.attract === true, `${attract.tick}→${attract2.tick} phase=${attract.phase} speed=${attract.speed}`)
    // #3167: the music bed ticks with the sim clock (its scheduler position)
    const bedA = await page.evaluate(() => window.__grindTest.state().bed)
    await new Promise(r => setTimeout(r, 700))
    const bedB = await page.evaluate(() => window.__grindTest.state().bed)
    ok('music bed runs in attract', bedB > bedA + STEP_MIN, `bed ${bedA}→${bedB}`)
    // #3379: attract must duck its SFX with the bed, street play not at all
    const duckAttract = await page.evaluate(() => window.__grindTest.state().sfxDuck)
    ok('#3379 attract ducks the sfx bank (lobby sits under the title)', duckAttract > 0 && duckAttract < 1, `duck=${duckAttract}`)
    const res = await page.evaluate(async () => {
        const g = window.__game
        const zero = g.reset(7)
        const padDrive = (n, p) => g.step(p, n)
        padDrive(240, { right: false })
        const mid = g.state()
        padDrive(60, { a: true })          // ollies
        padDrive(120, { b: true })        // pumps
        const before = g.state()
        // #6009: clock out EXACTLY. The run's last tick arms the replay tape
        // synchronously (simTick → checkEnd → startReplay), and every locked
        // step after arming drains the tape through this very hook (#4806:
        // under drive, tick() IS the loop — `else if (replayMode) stepReplay()`).
        // The old fixed padDrive(7400) overshot the clock by ~619 steps and ate
        // ~580 of the tape's 600 ticks INSIDE the drive, so the replay legs
        // inherited a corpse (the last ~20 ticks then burned out during the bed
        // wait). Drive in chunks and stop the instant `done` flips — done and
        // phase='over' flip atomically at clock-out (sim.js), so the run-end
        // assertion still holds and the tape is left genuinely mid-replay
        // (worst case: one chunk of drain, ~99 of 600 ticks).
        let end = g.state()
        for (let k = 0; k < 120 && !end.done; k++) { padDrive(100, {}); end = g.state() }
        // #6009: NO release() in here — the loop stays LOCKED through the slow
        // PNG/lum capture below, so the tape's real-time window starts with the
        // replay-screen legs instead of under the capture reads; the release
        // moves after the lum check.
        return { zero, mid, before, end }
    })
    ok('driving moves the skater', Math.abs(res.mid.x - res.zero.x) + Math.abs(res.mid.z - res.zero.z) > 3)
    ok('#3379 street play keeps the sfx bank at full gain', res.mid.sfxDuck === 1, `duck=${res.mid.sfxDuck}`)
    ok('tricks score', res.before.score >= 0 && res.before.stats.tricks >= 0, `score=${res.before.score} tricks=${res.before.stats.tricks}`)
    ok('gems visible in the contract (#3246)', typeof res.mid.gems === 'number' && res.mid.gemTotal === 14, `gems=${res.mid.gems}/${res.mid.gemTotal}`)
    ok('run ends at the clock', res.end.done === true && res.end.phase === 'over', `t=${res.end.timeLeft}`)

    const png = await page.evaluate(() => window.__game.frame())
    ok('frame is a real PNG', png.startsWith('data:image/png') && png.length > 40000, `${png.length}b`)
    // pixels: the drawn frame is not a black screen (renderer alive)
    const lum = await page.evaluate(async () => {
        const img = new Image()
        img.src = window.__game.frame()
        await img.decode()
        const c = document.createElement('canvas')
        c.width = 64; c.height = 40
        const x = c.getContext('2d')
        x.drawImage(img, 0, 0, 64, 40)
        const d = x.getImageData(0, 0, 64, 40).data
        let s = 0
        for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]
        return s / (d.length / 4)
    })
    ok('scene renders (not black)', lum > 40, `mean lum=${lum.toFixed(1)}`)

    // #6009: the loop was locked through the capture above — open it HERE, so
    // the tape's ~10 s real-time window starts with the replay-screen legs,
    // not under the PNG/lum reads.
    await page.evaluate(() => window.__game.release())

    // #3225: a finished run shows the REPLAY screen on the replay cam
    const rp = await page.evaluate(() => window.__grindTest.state())
    ok('run over shows the replay', rp.screen === 'replay' && !!rp.replay && rp.cam === 'replay',
        `cam=${rp.cam} i=${rp.replay ? rp.replay.i : '-'}/${rp.replay ? rp.replay.n : '-'}`)
    // #3167: the replay runs silent — the bed scheduler stands still
    const bedR1 = rp.bed
    await new Promise(r => setTimeout(r, 350))
    const bedR2 = await page.evaluate(() => window.__grindTest.state())
    ok('bed stands still through the replay', bedR2.screen === 'replay' && bedR2.bed === bedR1, `bed ${bedR1}→${bedR2.bed}`)
    // #3325: the replay free cam — C toggles the orbit, hold an arrow to swing the camera
    const orbitPre = await page.evaluate(() => window.__grindTest.state())
    ok('replay starts with the free cam off', orbitPre.orbit === false && orbitPre.screen === 'replay', `orbit=${orbitPre.orbit} screen=${orbitPre.screen}`)
    await page.keyboard.press('KeyC')
    await new Promise(r => setTimeout(r, 200))
    const orbitOn = await page.evaluate(() => window.__grindTest.state())
    ok('C toggles the free cam on', orbitOn.orbit === true && orbitOn.screen === 'replay', `orbit=${orbitOn.orbit}`)
    const a0 = orbitOn.orbitA
    await page.keyboard.down('ArrowRight')
    // nominal swing is 0.4 rad/s; a 500 ms hold lands exactly on the +0.2 bar
    // and flakes whenever software-rendered Chrome drops frames — hold long
    // enough that the nominal value clears the bar with real headroom.
    await new Promise(r => setTimeout(r, 800))
    const a1 = await page.evaluate(() => window.__grindTest.state().orbitA)
    await page.keyboard.up('ArrowRight')
    await new Promise(r => setTimeout(r, 250))
    const a2 = await page.evaluate(() => window.__grindTest.state().orbitA)
    ok('arrows swing the orbit camera', a1 > a0 + 0.2, `orbitA ${a0}→${a1}`)
    ok('orbit holds still with no input', Math.abs(a2 - a1) < 0.05, `${a1}→${a2}`)
    const chip = await page.evaluate(() => {
        const el = document.querySelector('[class~="right-4"]')
        return el ? el.textContent.trim() : null
    })
    ok('HUD chip shows ORBIT', !!chip && /ORBIT/.test(chip), `chip=${chip}`)
    await page.keyboard.press('KeyC')
    await new Promise(r => setTimeout(r, 150))
    const orbitOff = await page.evaluate(() => window.__grindTest.state())
    ok('C toggles the free cam off', orbitOff.orbit === false, `orbit=${orbitOff.orbit}`)

    await page.keyboard.press('Space')   // skip the replay
    await new Promise(r => setTimeout(r, 250))
    let ov = await page.evaluate(() => window.__grindTest.state())
    if (ov.screen === 'replay') {       // focus dance: a tap also skips
        await page.mouse.click(300, 300)
        await new Promise(r => setTimeout(r, 250))
        ov = await page.evaluate(() => window.__grindTest.state())
    }
    ok('Space skips the replay to the results', ov.screen === 'over' && !ov.replay, `screen=${ov.screen}`)

    // keyboard restart from the over screen
    await page.keyboard.press('Space')
    await new Promise(r => setTimeout(r, 700))
    let back = await page.evaluate(() => window.__game.state())
    if (back.phase === 'over') {   // focus dance: click the stage, then Space again
        await page.mouse.click(300, 300)
        await new Promise(r => setTimeout(r, 300))
        back = await page.evaluate(() => window.__game.state())
    }
    ok('over → restart returns to attract', back.phase === 'play' && back.attract === true, `phase=${back.phase} attract=${back.attract}`)

    // #3225: the fisheye action cam cuts in while an air-grab is held
    const ac = await page.evaluate(async () => {
        const g = window.__game
        g.reset(11)
        g.step({ a: true }, 1); g.step({}, 30); g.step({ a: true }, 2)   // ollie → re-press A = grab
        await new Promise(r => setTimeout(r, 150))
        const st = window.__grindTest.state()
        g.release()
        return st
    })
    ok('fisheye action cam on an air grab', ac.cam === 'action' && ac.screen === 'play', `cam=${ac.cam} air=${ac.air}`)

    // #3289 live stall: crouch+A at the coping locks, the action cam cuts in,
    // the balance meter leans, and the pop pays. Real key events throughout.
    const sl = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        g.reset(7)
        t.teleport({ x: -24.6, z: 0, y: 0, heading: Math.PI, speed: 2 })
        await new Promise(r => setTimeout(r, 150))
        t.press('ArrowDown'); t.press('Space')
        await new Promise(r => setTimeout(r, 120))
        t.release('Space')
        const lock = t.state()
        let balSeen = 0
        for (let i = 0; i < 14; i++) {
            const st = t.state()
            if (!st.stall) break
            balSeen = Math.max(balSeen, Math.abs(st.stallBal))
            t.release('ArrowLeft'); t.release('ArrowRight')
            if (st.stallBal > 0) t.press('ArrowLeft'); else t.press('ArrowRight')
            await new Promise(r => setTimeout(r, 60))
        }
        const held = t.state()
        t.release('ArrowLeft'); t.release('ArrowRight'); t.release('ArrowDown')
        t.press('Space'); await new Promise(r => setTimeout(r, 120)); t.release('Space')
        const popped = t.state()
        g.release()
        return { lock, held, popped, balSeen }
    })
    ok('#3289 crouch+A at the lip locks a live stall', sl.lock.stall === true && sl.lock.speed === 0, `speed=${sl.lock.speed} cam=${sl.lock.cam}`)
    ok('#3289 action cam cuts in for the stall', sl.lock.cam === 'action' && sl.lock.screen === 'play', `cam=${sl.lock.cam}`)
    ok('#3289 the balance meter builds while held', sl.held.stall === true && sl.balSeen > 0.01, `bal=${sl.balSeen.toFixed(3)} t=${sl.held.stallT}`)
    ok('#3289 the pop pays trickle + commit', sl.popped.chainPts >= 100 || sl.popped.score > 0, `chainPts=${sl.popped.chainPts}`)

    // #3289 live rail grab: latch, hold B, release — Feeble lands in the chain
    const rg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        g.reset(7)
        t.teleport({ x: -11, z: -2, y: 1.4, heading: 0, speed: 7 })
        // Press only once the latch is REAL: a fixed 300 ms wait races the
        // fall, and a B that lands mid-air is a kickflip, never a grab.
        let latchWait = 0
        while (latchWait++ < 20 && !t.state().grinding) await new Promise(r => setTimeout(r, 50))
        const latched = t.state()
        t.press('ShiftLeft')
        // Same lesson as the latch wait above: sim ticks freeze for a frame at
        // the grind cam-cut, so the grab flag lands 2-3 ticks late. Poll it.
        let grabWait = 0
        while (grabWait++ < 12 && !t.state().railGrab) await new Promise(r => setTimeout(r, 25))
        const grabbing = t.state()
        for (let i = 0; i < 8; i++) {
            const st = t.state()
            t.release('ArrowLeft'); t.release('ArrowRight')
            if (st.grindBal > 0) t.press('ArrowLeft'); else t.press('ArrowRight')
            await new Promise(r => setTimeout(r, 50))
        }
        const held = t.state()
        t.release('ShiftLeft')
        await new Promise(r => setTimeout(r, 120))
        const paid = t.state()
        g.release()
        return { latched, grabbing, held, paid }
    })
    ok('#3289 B on the rail engages the grab live', rg.grabbing.grinding && rg.grabbing.railGrab === 'Feeble',
        `grind=${rg.grabbing.grinding} grab=${rg.grabbing.railGrab} cam=${rg.grabbing.cam}`)
    ok('#3289 the grab doubles the trickle live', rg.paid.chainPts > rg.latched.chainPts + 30 || rg.paid.score > 0,
        `${rg.latched.chainPts}→${rg.paid.chainPts}`)

    // #3941 slice 3 live SWITCH: a steered ollie completes its 180 in the air,
    // lands rolling → stance flips, the honest chip lights, and a second rolled
    // 180 straightens it back. The physics ride is contract-driven (same
    // step() the player's pads feed — precedent: the grab leg) so the launch
    // edge can never race rAF pacing between legs; the CHIP read stays real —
    // it is painted by the cabinet's own frames from stance alone.
    const sw = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const chipOpacity = () => +getComputedStyle(document.querySelector('[data-q="switch-chip"]')).opacity
        const frame = () => new Promise(r => setTimeout(r, 120))
        g.reset(5)
        await frame()
        t.teleport({ x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10 })
        g.step({ a: true, right: true }, 1)          // steered ollie — 180 commits mid-air
        g.step({}, 70)                                // land rolling (~k57) + roll on
        const flipped = { st: t.state(), chip: chipOpacity() }
        await frame(); await frame()                 // let the cabinet paint the chip
        const heldChip = chipOpacity()
        g.step({ a: true, right: true }, 1)          // straighten: another rolled 180
        g.step({}, 70)
        const straight = { st: t.state(), chip: chipOpacity() }
        g.release()
        return { flipped: { stance: flipped.st.stance, tick: flipped.st.tick, chip: flipped.chip }, heldChip, straight: { stance: straight.st.stance, tick: straight.st.tick, chip: straight.chip } }
    })
    ok('#3941 live: a steered ollie lands SWITCH — stance flips and the chip lights',
        sw.flipped.stance === 'switch' && sw.heldChip > 0.5,
        `chip=${sw.flipped.chip.toFixed(2)} held=${sw.heldChip.toFixed(2)} ticks=${sw.flipped.tick}`)
    ok('#3941 live: the second rolling 180 straightens — stance back to regular, chip fades',
        sw.straight.stance === 'regular',
        `chip=${sw.straight.chip.toFixed(2)} ticks=${sw.flipped.tick}→${sw.straight.tick}`)

    // #3941 slice 4 live SPECIAL meter: the chip counts honest segments, a
    // full meter says READY and WAITS on the ground, and a REAL key pop fires
    // the spell — gold ×2 countdown on the chip, warm tint on the screen,
    // and the world measurably at half real rate while the cabinet's own
    // accumulator halves the feed. One fill buys exactly one spell.
    const spc = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const chip = () => {
            const el = document.querySelector('[data-q="special-meter"]')
            return el ? { txt: el.textContent.trim(), op: Number(el.style.opacity) } : null
        }
        const tint = () => {
            const el = document.querySelector('[data-q="special-tint"]')
            return el ? Number(el.style.opacity) : -1
        }
        g.reset(5)
        await new Promise(r => setTimeout(r, 200))
        t.teleport({ x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, charge: 5 })
        await new Promise(r => setTimeout(r, 200))
        const segs = chip()
        const t0 = t.state().tick
        await new Promise(r => setTimeout(r, 1000))          // baseline real-time tick rate (grounded, no spell)
        const tickBase = t.state().tick - t0
        g.step({ a: true, right: true }, 1); g.step({}, 70)   // Spin + Big Air land → meter crosses the cap
        const ready = { st: t.state(), chip: chip(), tint: tint() }
        g.release()                                            // back to real rAF pacing — the fire must be a REAL key through live frames
        await new Promise(r => setTimeout(r, 150))            // let frames paint READY
        const readyChip = chip()
        t.press('Space'); await new Promise(r => setTimeout(r, 160)); t.release('Space')   // the pop is a real key
        const fired = { st: t.state(), chip: chip(), tint: tint() }
        const t1 = t.state().tick
        await new Promise(r => setTimeout(r, 1000))          // slow-mo window, measured in real time
        const tickSpell = t.state().tick - t1
        const burn = { st: t.state(), chip: chip() }
        g.release()
        return { segs, ready: { ...ready, chip2: readyChip }, fired, burn, tickBase, tickSpell }
    })
    ok('#3941 live: the chip counts the charge in segments', spc.segs && spc.segs.op > 0 && /\u25a0/.test(spc.segs.txt), JSON.stringify(spc.segs))
    ok('#3941 live: crossing the cap says SPECIAL READY — on the ground, and it WAITS (no spell without air)',
        spc.ready.st.charge === 6 && spc.ready.st.specialT === 0 && spc.ready.st.specialCount === 0 &&
        spc.ready.chip2 && /READY/.test(spc.ready.chip2.txt) && spc.ready.chip2.op > 0.5,
        `charge=${spc.ready.st.charge} chip=${JSON.stringify(spc.ready.chip2)}`)
    ok('#3941 live: the next pop fires it — gold ×2 countdown on the chip, warm tint lit',
        spc.fired.st.specialCount === 1 && spc.fired.st.charge === 0 && spc.fired.st.specialT > 2.4 &&
        spc.fired.chip && /SPECIAL \u00d72/.test(spc.fired.chip.txt) && spc.fired.tint > 0.02,
        `spT=${spc.fired.st.specialT} chip=${JSON.stringify(spc.fired.chip)} tint=${spc.fired.tint}`)
    ok('#3941 live: while the spell burns the world runs at half real speed',
        spc.tickSpell < spc.tickBase * 0.72 && spc.tickBase >= 20,
        `ticks/s base=${spc.tickBase} spell=${spc.tickSpell}`)
    ok('#3941 live: one fill buys exactly one spell — the gold countdown is still burning real-time slow',
        spc.burn.st.specialCount === 1 && spc.burn.st.specialT > 1.5,
        `n=${spc.burn.st.specialCount} spT=${spc.burn.st.specialT} charge=${spc.burn.st.charge}`)

    // #3941 slice 5 live challenge chip: the chip names the objective the run
    // is on, mirrors the revert counter toward TWIN FLOW, and turns gold after
    // the crown — live DOM painted by the cabinet's own frames reading the
    // exact chal/revCount flags the payouts fired by (the sim laws are Node's;
    // this leg proves the tell is honest and wired).
    const chalLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const chip = () => {
            const el = document.querySelector('[data-q="chal-chip"]')
            return el ? { txt: el.textContent.trim(), op: Number(el.style.opacity) } : null
        }
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(5)
        t.start()
        await frame(); await frame()
        const open = chip()                                    // live run — objective 1 open
        t.teleport({ chal: 1, revCount: 1 })
        await frame()
        const twin = chip()                                  // progress mirrored
        t.teleport({ chal: 3 })
        await frame()
        const crown = chip()
        return { open, twin, crown }
    })
    ok('#3941 live: the challenge chip names the open objective on a live run',
        chalLeg.open && chalLeg.open.op > 0.5 && /GOAL 1\/3 \u00b7 GAP BIG AIR/.test(chalLeg.open.txt), JSON.stringify(chalLeg.open))
    ok('#3941 live: the chip mirrors the revert counter toward TWIN FLOW',
        chalLeg.twin && /GOAL 2\/3 \u00b7 TWIN REVERTS 1\/2/.test(chalLeg.twin.txt), JSON.stringify(chalLeg.twin))
    ok('#3941 live: after the crown the chip turns to the gold completion line',
        chalLeg.crown && /CHALLENGE \u2713 3\/3/.test(chalLeg.crown.txt), JSON.stringify(chalLeg.crown))

    // ── #3941 slice 6 rival ghost, live ─────────────────────────────────────
    // Attract skates alone (no ghost); a started run arms the chase, paints its
    // pink chip from live DOM, and the rival ticks with the sim. A cold store
    // (reset clears it) means the source is the witness-bot recital — and the
    // SAME seed + pads prove the rival re-lives its line identically, no matter
    // what the player does. Everything the chip shows is the ghost sim's truth.
    const ghostLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const chip = () => {
            const el = document.querySelector('[data-q="rival-chip"]')
            return el ? { txt: el.textContent.trim(), op: Number(el.style.opacity) } : null
        }
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7)
        t.start()
        await frame(); await frame()
        const arm = t.state().ghost
        const chipOn = chip()
        g.step({}, 300)                             // five seconds — the rival skates too
        const mid = t.state().ghost
        return { arm, chipOn, mid }
    })
    ok('#3941 live: a run arms the rival — the PRO recital when the store is cold',
        ghostLeg.arm && ghostLeg.arm.src === 'THE PRO' && ghostLeg.arm.done === false && ghostLeg.arm.score >= 0,
        JSON.stringify(ghostLeg.arm))
    ok('#3941 live: the rival chip paints live DOM on the run',
        ghostLeg.chipOn && ghostLeg.chipOn.op > 0.5 && /^RIVAL \d+ \u00b7 \d\/5( \u00b7 CLOSE)?( \u00b7 (\u25b2|\u25bc)[+-]\d+(L)?| \u00b7 =EVEN)?( \u00b7 (GAINING|FALLING BACK|STEADY))?$/.test(ghostLeg.chipOn.txt),
        JSON.stringify(ghostLeg.chipOn))
    ok('#3941 live: the rival ticks with the sim — its line pays while you skate',
        ghostLeg.mid && ghostLeg.mid.score >= 50 && ghostLeg.mid.letters >= 1, JSON.stringify(ghostLeg.mid))
    const ghostDet = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const runIt = async () => {
            g.reset(7); t.start(); g.step({}, 300)
            const gh = t.state().ghost
            g.release()
            return gh ? { src: gh.src, score: gh.score, letters: gh.letters } : null
        }
        const a = await runIt(); const b = await runIt()
        return { a, b }
    })
    ok('#3941 live: the rival re-lives the same record identically',
        !!ghostDet.a && !!ghostDet.b && ghostDet.a.src === 'THE PRO' && ghostDet.a.score === ghostDet.b.score && ghostDet.a.letters === ghostDet.b.letters,
        JSON.stringify(ghostDet))

    // ── #3941 slice 182 THE RACE READS, live ────────────────────────────────
    // The chip's delta voice must say what the LIVE facts say. The leg
    // re-derives the read from state() at the same instant it reads the DOM —
    // no frame between (the sim only steps inside RAF, so chip and facts are
    // ONE snapshot) — and it never imports the game's own text law: it
    // recomputes what the chip MUST show. Then teleport forces the lead and
    // the overtake counter proves the beat is one-shot: it fires once per
    // run and never re-arms, however many times the race turns.
    const deltaLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        const snap = () => {
            const st = t.state()
            const gh = st.ghost
            if (!gh) return null
            const el = document.querySelector('[data-q="rival-chip"]')
            const sd = st.score - gh.score
            const ld = Object.keys(st.letters).length - gh.letters
            const want = sd !== 0 ? `${sd > 0 ? '\u25b2' : '\u25bc'}${sd > 0 ? '+' : '-'}${Math.abs(sd)}`
                : ld !== 0 ? `${ld > 0 ? '\u25b2' : '\u25bc'}${ld > 0 ? '+' : '-'}${Math.abs(ld)}L`
                : '=EVEN'
            const m = el ? el.textContent.trim().match(/ \u00b7 ((?:\u25b2|\u25bc)[+-]\d+(?:L)?|=EVEN)(?: \u00b7 (?:GAINING|FALLING BACK|STEADY))?$/) : null
            return { chip: m ? m[1] : null, want, lead: gh.lead, overtake: gh.overtake, sd, ld }
        }
        g.reset(7); t.start()
        await frame(); await frame()
        g.step({}, 300)
        await frame()
        const live = snap()
        g.step({}, 60); await frame()
        const live2 = snap()
        t.teleport({ score: 0 }); await frame()
        const behind = snap()
        t.teleport({ score: 1000000 }); await frame()
        const ahead = snap()
        t.teleport({ score: 0 }); await frame()
        const behind2 = snap()
        t.teleport({ score: 1000000 }); await frame()
        const ahead2 = snap()
        return { live, live2, behind, ahead, behind2, ahead2 }
    })
    ok('#3941 live: the chip delta voice says what the live facts say — every snapshot, both axes',
        [deltaLeg.live, deltaLeg.live2].every(s => s && s.chip === s.want &&
            s.lead === (s.want.startsWith('\u25b2') ? 'AHEAD' : s.want.startsWith('\u25bc') ? 'BEHIND' : 'EVEN')),
        JSON.stringify({ live: deltaLeg.live, live2: deltaLeg.live2 }))
    ok('#3941 live: forcing the facts turns the voice — money ahead paints \u25b2, behind \u25bc',
        deltaLeg.behind && deltaLeg.behind.lead === 'BEHIND' && deltaLeg.behind.chip === deltaLeg.behind.want && deltaLeg.behind.want.startsWith('\u25bc') &&
        deltaLeg.ahead && deltaLeg.ahead.lead === 'AHEAD' && deltaLeg.ahead.chip === deltaLeg.ahead.want && deltaLeg.ahead.want.startsWith('\u25b2+'),
        JSON.stringify({ behind: deltaLeg.behind, ahead: deltaLeg.ahead }))
    ok('#3941 live: the overtake beat is one-shot per run — the counter fires once, never re-arms',
        deltaLeg.ahead && deltaLeg.ahead.overtake === 1 &&
        deltaLeg.behind2 && deltaLeg.behind2.overtake === 1 && deltaLeg.behind2.lead === 'BEHIND' &&
        deltaLeg.ahead2 && deltaLeg.ahead2.overtake === 1 && deltaLeg.ahead2.lead === 'AHEAD',
        JSON.stringify({ ahead: deltaLeg.ahead, behind2: deltaLeg.behind2, ahead2: deltaLeg.ahead2 }))

    // ── #3941 slice 183 THE PACE VOICE, live ────────────────────────────────
    // The chip's second voice: the drift of the money delta itself, per
    // second. Early in a run the window is thin and the voice stays SILENT
    // (null — never a guess) even though the chip is painted; once real race
    // time has passed it speaks a word, and the chip's suffix is the SAME
    // word state() carries at that one snapshot (two witnesses, no frame
    // between). Teleport forces the drift both ways — the surge says GAINING,
    // the dump says FALLING BACK — proving the word follows the RATE's sign,
    // never the lead (slice 182's colour law stays the lead's alone).
    const paceLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        const snap = () => {
            const st = t.state()
            const gh = st.ghost
            const el = document.querySelector('[data-q="rival-chip"]')
            const m = el ? el.textContent.trim().match(/ \u00b7 (GAINING|FALLING BACK|STEADY)$/) : null
            return { chip: m ? m[1] : null, op: el ? Number(el.style.opacity) : 0, word: gh && gh.pace ? gh.pace.word : null, rate: gh && gh.pace ? gh.pace.rate : null }
        }
        g.reset(7); t.start()
        await frame()
        const early = snap()
        g.step({}, 300)
        await frame()
        const racing = snap()
        // The contract's loop lock is CLOSED while the driver steps — the rAF
        // loop keeps drawing but the sim clock stands still, so a teleport
        // alone never stamps a new sample (the ring dedupes on sim.tick).
        // The drive owns the clock: step the ticks the forced drift needs,
        // then let the frame paint them.
        t.teleport({ score: 1000000 }); g.step({}, 3); await frame()
        const surged = snap()
        t.teleport({ score: -1000000 }); g.step({}, 3); await frame()
        const dumped = snap()
        g.release()
        return { early, racing, surged, dumped }
    })
    ok('#3941 live: the pace voice is silent while the window is thin — chip painted, no word, no guess',
        paceLeg.early && paceLeg.early.op > 0.5 && paceLeg.early.chip === null && paceLeg.early.word === null,
        JSON.stringify(paceLeg.early))
    ok('#3941 live: the chip pace suffix matches the state pace word — one snapshot, two witnesses',
        paceLeg.racing && paceLeg.racing.word !== null &&
        ['GAINING', 'FALLING BACK', 'STEADY'].includes(paceLeg.racing.word) &&
        paceLeg.racing.chip === paceLeg.racing.word,
        JSON.stringify(paceLeg.racing))
    ok('#3941 live: the word follows the drift sign — a surge says GAINING, a dump FALLING BACK',
        paceLeg.surged && paceLeg.surged.word === 'GAINING' && paceLeg.surged.chip === 'GAINING' && paceLeg.surged.rate > 0 &&
        paceLeg.dumped && paceLeg.dumped.word === 'FALLING BACK' && paceLeg.dumped.chip === 'FALLING BACK' && paceLeg.dumped.rate < 0,
        JSON.stringify({ surged: paceLeg.surged, dumped: paceLeg.dumped }))

    // ── #3941 slice 184 THE PACE HEARS THE WORD, live ──────────────────────
    // The voice listens to the DECIDING axis: while the money deltas differ,
    // the money ring speaks; on a money tie the word ring speaks — with the
    // word axis's own quantum (zero deadband: one landing inside the window
    // is motion). The leg forces the tie (the ghost scores in CHUNKS, so a
    // tie needs a quiet tick — teleport to its score, step one, accept only
    // while the delta is exactly zero) and then forces a LETTERS-ONLY surge
    // on the tie: the word ring must say GAINING at letter quantum (< 1 /s —
    // a money surge pays hundreds of thousands), while the money ring stands
    // tied STEADY. Two rings, one instant, different words — and the chip's
    // suffix is the state's spoken word at that same snapshot (two witnesses,
    // no frame between). The voice never picks an axis by loudness: a
    // letters surge cannot outshout a money gap — and here there is no money
    // gap to outshout, only the tie the word decides.
    const wordPaceLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        const snap = () => {
            const st = t.state()
            const gh = st.ghost
            const el = document.querySelector('[data-q="rival-chip"]')
            const m = el ? el.textContent.trim().match(/ \u00b7 (GAINING|FALLING BACK|STEADY)$/) : null
            return {
                chip: m ? m[1] : null,
                axis: gh ? gh.paceAxis : null,
                word: gh && gh.pace ? gh.pace.word : null,
                rate: gh && gh.pace ? gh.pace.rate : null,
                wordPace: gh && gh.wordPace ? gh.wordPace.word : null,
                wordRate: gh && gh.wordPace ? gh.wordPace.rate : null,
                moneyPace: gh && gh.moneyPace ? gh.moneyPace.word : null,
                paceEqWord: !!(gh && gh.pace && gh.wordPace && gh.pace.word === gh.wordPace.word && gh.pace.rate === gh.wordPace.rate),
                sd: gh ? st.score - gh.score : null,
                ld: gh ? Object.keys(st.letters).length - gh.letters : null,
            }
        }
        // #5977 — LOCK FIRST, THEN A FIXED TICK. The old setup free-ran two
        // frames before the first step, so the world landed at a jittered tick
        // (t0 21–24) and the tie snapshot inherited that jitter: the word ring
        // reads first-vs-last of the window, the ghost's first letter lands at
        // tick 331 on seed 7, and a snapshot under 331 read STEADY — the tie
        // leg flipped on a coin flip. The clock is now locked at tick 1 (one
        // leading sample, both deltas zero), then stepped to a FIXED tick past
        // the landing (332) — the same tick law grindcheck re-sims — so the
        // tie snapshot witnesses the landed letter every run. The retry loops
        // below stay: they guarantee the forced facts, not paper over jitter.
        g.reset(7); t.start()
        g.step({}, 1)
        await frame()
        g.step({}, Math.max(0, 332 - t.state().tick))
        await frame()
        let racing = snap()
        // At the fixed tick the racing world is ONE fact (seed 7, empty pad,
        // locked clock): the law needs the money ring DECIDING a FALLING BACK
        // drift. When the natural lead sits with the player, force the gap
        // under the rival and re-witness — money decides either way, and the
        // tie loop below retries from any state.
        for (let i = 0; i < 8 && !(racing.sd < 0 && racing.word === 'FALLING BACK'); i++) {
            const gh = t.state().ghost
            if (!gh) break
            t.teleport({ score: gh.score - 1000 })
            g.step({}, 2)
            await frame()
            racing = snap()
        }
        // The drive owns the clock (the loop lock is closed while it steps):
        // a teleport alone never stamps a sample — step the tick, let the
        // frame paint it. The ghost scores in chunks, so the tie takes quiet
        // ticks — retry until one lands with the delta exactly zero.
        let tied = null
        for (let i = 0; i < 12 && !tied; i++) {
            t.teleport({ score: t.state().ghost.score })
            g.step({}, 1)
            await frame()
            const s = snap()
            if (s.sd === 0) tied = s
        }
        // A letters-only surge on the tie: one letter ahead of the rival
        // (capped at four — the fifth lands the word, and this leg is about
        // the voice, not the buzzer), money held tied beside it.
        let surged = null
        for (let i = 0; i < 12 && !surged; i++) {
            const gh = t.state().ghost
            const keys = ['S', 'K', 'A', 'T', 'E'].slice(0, Math.min(gh.letters + 1, 4))
            const letters = {}
            for (const k of keys) letters[k] = true
            t.teleport({ score: gh.score, letters })
            g.step({}, 1)
            await frame()
            const s = snap()
            if (s.sd === 0 && s.ld > 0) surged = s
        }
        g.release()
        return { racing, tied, surged }
    })
    ok('#3941 live: while money decides the voice rides the money ring — the drift says FALLING BACK',
        wordPaceLeg.racing && wordPaceLeg.racing.sd < 0 && wordPaceLeg.racing.axis === 'money' &&
        wordPaceLeg.racing.word === 'FALLING BACK' && wordPaceLeg.racing.chip === 'FALLING BACK',
        JSON.stringify(wordPaceLeg.racing))
    ok('#3941 live: a money tie hands the voice to the word — the word ring FALLS BACK while the money ring stands tied STEADY',
        wordPaceLeg.tied && wordPaceLeg.tied.sd === 0 && wordPaceLeg.tied.axis === 'word' &&
        wordPaceLeg.tied.word === 'FALLING BACK' && wordPaceLeg.tied.chip === 'FALLING BACK' &&
        wordPaceLeg.tied.paceEqWord && wordPaceLeg.tied.moneyPace === 'STEADY',
        JSON.stringify(wordPaceLeg.tied))
    ok('#3941 live: a letters-only surge on the tie speaks at letter quantum — GAINING under 1/s while money stands tied',
        wordPaceLeg.surged && wordPaceLeg.surged.sd === 0 && wordPaceLeg.surged.ld > 0 &&
        wordPaceLeg.surged.axis === 'word' && wordPaceLeg.surged.word === 'GAINING' &&
        wordPaceLeg.surged.wordRate < 1 && wordPaceLeg.surged.chip === 'GAINING' &&
        wordPaceLeg.surged.paceEqWord && wordPaceLeg.surged.moneyPace === 'STEADY',
        JSON.stringify(wordPaceLeg.surged))

    // ── #3941 slice 185 THE PACE SPEAKS IN TONE, live ──────────────────────
    // The word's sign gets a voice: when the spoken word TURNS — a DIRECT
    // GAINING↔FALLING BACK change — the race calls it, and the refractory
    // (PACE_FLIP_CD = PACE_WINDOW / 3 = 120 ticks) spaces the calls. The leg
    // forces the facts the way the pace legs do — the drive owns the clock,
    // the racing world is FORCED under the rival before the voice speaks (the
    // natural world is a gem-vs-chunk race that lands sd at −50, 0 or +50 at
    // the same tick), and the ring rides the RENDER pass (a locked step feeds
    // it no samples, so the sustain is fed in chunks with frames between) —
    // and witnesses the CALL in the contract state beside the chip's word at
    // every snapshot:
    // the surge turns the word and calls (FALLING BACK → GAINING), the
    // sustained word never re-fires, the dump past the refractory calls back
    // (GAINING → FALLING BACK), and a wobble inside the refractory is
    // SILENCE — suppressed, not queued.
    const paceFlipLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        const snap = () => {
            const st = t.state()
            const gh = st.ghost
            const el = document.querySelector('[data-q="rival-chip"]')
            const m = el ? el.textContent.trim().match(/ · (GAINING|FALLING BACK|STEADY)$/) : null
            return {
                chip: m ? m[1] : null,
                word: gh && gh.pace ? gh.pace.word : null,
                rate: gh && gh.pace ? gh.pace.rate : null,
                flip: gh ? gh.paceFlip : null,
                flipN: gh ? gh.paceFlipN : null,
                done: gh ? gh.done : null,
                tick: st.tick,
            }
        }
        g.reset(7); t.start()
        await frame(); await frame()
        // Force the racing world BEFORE the voice speaks: the player is
        // teleported under the rival while the window is still thin (the
        // first spoken word only arrives past PACE_MIN_SPAN), so the voice's
        // FIRST word is FALLING BACK — null → FALLING is not a TURN
        // (paceFlipTurn), so the call stays un-fired and the racing witness
        // (word FALLING BACK, flip null) is deterministic. The natural world
        // is a race between the player's gem landings and the rival's chunk
        // payouts — free-tick jitter decides which leads at the snapshot (the
        // same setup has been witnessed at sd −50, 0 and +50).
        t.teleport({ score: -1000 })
        g.step({}, 180)
        await frame()
        const racing = snap()
        // FIRE #1: the surge turns the word — the ring's head is still the
        // run-start silence (win[0] predates the teleport, delta ≈ 0), so the
        // rate rides +1e6 over it and the word turns.
        t.teleport({ score: 1000000 }); g.step({}, 3); await frame()
        const fired = snap()
        // The sustained word: the ring is fed by the RENDER pass — one
        // tick-stamped sample per rendered frame, deduped on the tick — so a
        // locked step feeds it NOTHING and one long step would leave the
        // window thin (span < PACE_MIN_SPAN) and the voice SILENT. Feed the
        // sustain in chunks with a frame between, the way the tie loop does,
        // until 130 stepped ticks have passed AND the ring still speaks
        // GAINING — win[0] still predates the surge (delta ≈ 0, then the
        // forced −1000), so the rate rides +1e6 over it and GAINING never
        // turns. The counter stands at one.
        let heldTicks = 0
        let held = null
        for (let i = 0; i < 20; i++) {
            g.step({}, 10)
            heldTicks += 10
            await frame()
            const s = snap()
            if (heldTicks >= 130 && s.word === 'GAINING' && s.chip === 'GAINING') { held = s; break }
        }
        // FIRE #2: the dump turns the word back — the sustain ran ≥130 stepped
        // ticks (plus the frames' own drift), well past the 120-tick
        // refractory, so the second call fires.
        t.teleport({ score: -1000000 }); g.step({}, 3); await frame()
        const fired2 = snap()
        // The wobble: 3 ticks later the word turns back to GAINING — inside
        // the refractory, so the turn is SUPPRESSED: the counter holds at 2
        // and the last call still says FALLING BACK.
        t.teleport({ score: 1000000 }); g.step({}, 3); await frame()
        const wob = snap()
        g.release()
        return { racing, fired, held, heldTicks, fired2, wob }
    })
    ok('#3941 live: the pace tone calls the first turn — the racing word FALLS BACK, the surge turns it and the call fires with from/to',
        paceFlipLeg.racing && paceFlipLeg.racing.word === 'FALLING BACK' && paceFlipLeg.racing.chip === 'FALLING BACK' && paceFlipLeg.racing.flip === null &&
        paceFlipLeg.fired && paceFlipLeg.fired.word === 'GAINING' && paceFlipLeg.fired.chip === 'GAINING' &&
        paceFlipLeg.fired.flip && paceFlipLeg.fired.flip.from === 'FALLING BACK' && paceFlipLeg.fired.flip.to === 'GAINING' &&
        paceFlipLeg.fired.flipN === 1,
        JSON.stringify({ racing: paceFlipLeg.racing, fired: paceFlipLeg.fired }))
    ok('#3941 live: the sustained word never re-fires — GAINING held 130 ticks on, the counter stands at one',
        paceFlipLeg.held && paceFlipLeg.held.word === 'GAINING' && paceFlipLeg.held.chip === 'GAINING' &&
        paceFlipLeg.held.flip && paceFlipLeg.held.flip.to === 'GAINING' && paceFlipLeg.held.flipN === 1,
        JSON.stringify(paceFlipLeg.held))
    ok('#3941 live: the dump turns the word back PAST the refractory — the second call fires, ≥ 120 ticks after the first',
        paceFlipLeg.fired2 && paceFlipLeg.fired2.word === 'FALLING BACK' && paceFlipLeg.fired2.chip === 'FALLING BACK' &&
        paceFlipLeg.fired2.flip && paceFlipLeg.fired2.flip.from === 'GAINING' && paceFlipLeg.fired2.flip.to === 'FALLING BACK' &&
        paceFlipLeg.fired2.flipN === 2 && paceFlipLeg.fired2.flip.tick - paceFlipLeg.fired.flip.tick >= 120,
        JSON.stringify({ fired: paceFlipLeg.fired, fired2: paceFlipLeg.fired2 }))
    ok('#3941 live: a wobble inside the refractory is silence — the turn is suppressed, the counter holds at two',
        paceFlipLeg.wob && paceFlipLeg.wob.word === 'GAINING' && paceFlipLeg.wob.chip === 'GAINING' &&
        paceFlipLeg.wob.flipN === 2 && paceFlipLeg.wob.flip && paceFlipLeg.wob.flip.to === 'FALLING BACK',
        JSON.stringify(paceFlipLeg.wob))

    // #3941 slice 186 — THE FLOW STATE live: the chip speaks the ride's own
    // state off the SAME bytes the economy pays by. The leg is a FORCED WORLD,
    // measured against the sim's real dynamics: the loop is LOCKED the instant
    // it starts (one step before any frame can tick real time — before the
    // first step the loop is NOT locked and frames tick on real time with
    // jitter, which diverges run to run), and every teleport re-forces the
    // bytes the tier reads: speed, chain AND chainClean. The chain only banks
    // when chainClean crosses 0.6 s (36 ticks), so forcing chainClean keeps a
    // line alive across a whole window. Speed is the one byte the world moves
    // (terrain gravity + flat-ground push against rolling resistance), so every
    // TIER TRANSITION is a 3-tick step at the forced bytes (drift < 0.05 m/s —
    // the read lands where the law says) and every refractory window is a run
    // of 10-tick sub-steps that re-force speed and chain, so the drift can
    // never lift the read out of its band. COLD hides (no call ever), the
    // first rise fires at once, the rise past the window fires, a wobble
    // inside the refractory is SUPPRESSED (the tracker followed the fall), and
    // the next real rise past the window still fires.
    const flowLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        const snap = () => {
            const st = t.state()
            const el = document.querySelector('[data-q="flow-chip"]')
            return {
                flow: st.flow.flow, tier: st.flow.tier, calls: st.flow.calls, lastCall: st.flow.lastCall,
                speed: st.speed, chain: st.chain,
                word: el ? el.textContent.trim() : null,
                opacity: el ? parseFloat(el.style.opacity) : null,
                color: el ? el.style.color : null,
                tick: st.tick,
            }
        }
        // a refractory window: 10-tick sub-steps that re-force the WARM line so
        // the speed drift cannot lift the read past the band
        const burnWindow = (n) => { for (let i = 0; i < n; i++) { t.teleport({ speed: 6.7, chain: [1, 2], chainClean: 0 }); g.step({}, 10) } }
        // LOCK the loop at once, before any frame can tick real time
        g.reset(7); t.start(); g.step({}, 1); await frame()
        // BEAT 1 — COLD: cruise speed, no line. The chain axis is empty and the
        // speed cannot lift the read past FLOW_CHIP_AT: the chip hides and no
        // call has ever fired (the counter is zero, the last call null).
        t.teleport({ speed: 5.5, chain: [], chainClean: 0 }); g.step({}, 3); await frame()
        const cold = snap()
        // BEAT 2 — WARM fire #1: a two-trick line at cruise. The first rise of
        // a run has no last call, so it fires at once — the chip's arrival IS
        // the announcement.
        t.teleport({ speed: 6.5, chain: [1, 2], chainClean: 0 }); g.step({}, 3); await frame()
        const warm = snap()
        // BEAT 3 — the window: the same WARM line held 50 stepped ticks in
        // 10-tick sub-steps that re-force speed and chain, burning the
        // refractory without a second call.
        burnWindow(5); await frame()
        const hold = snap()
        // BEAT 4 — REDLINE fire #2: top speed + the full line, 3 stepped ticks
        // past the window — 53 since the first call, so the refractory (45) is
        // clear and the rise fires.
        t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 3); await frame()
        const red = snap()
        // BEAT 5 — the fall: the line banks back to two at cruise (WARM),
        // observed in silence — the tracker follows the fall, the counter holds.
        t.teleport({ speed: 6.7, chain: [1, 2], chainClean: 0 }); g.step({}, 3); await frame()
        const fall = snap()
        // BEAT 6 — the wobble: the rise comes back 6 ticks later (REDLINE
        // again) — inside the refractory: SUPPRESSED, the tracker follows.
        t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 3); await frame()
        const wob = snap()
        // BEAT 7 — fire #3: the fall is re-observed and the window burned (50
        // stepped ticks at the stable WARM line), so the next real rise past
        // the refractory fires from wherever the wobble settled — the slice-185
        // lesson: a wobble never machine-guns.
        burnWindow(5); await frame()
        const hold2 = snap()
        t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 3); await frame()
        const fired3 = snap()
        g.release()
        return { cold, warm, hold, red, fall, wob, hold2, fired3 }
    })
    ok('#3941 live: COLD is silence — cruise speed with no line hides the chip and the counter has never fired',
        flowLeg.cold && flowLeg.cold.tier === 0 && flowLeg.cold.flow < 0.35 &&
        flowLeg.cold.word === 'COLD' &&
        flowLeg.cold.calls === 0 && flowLeg.cold.lastCall === null && flowLeg.cold.opacity === 0,
        JSON.stringify(flowLeg.cold))
    ok('#3941 live: the first rise fires at once — the two-trick line at cruise reads WARM in gold and the call is stamped on the rise tick itself',
        flowLeg.warm && flowLeg.warm.tier === 1 && flowLeg.warm.flow >= 0.4 && flowLeg.warm.flow < 0.6 &&
        flowLeg.warm.word === 'WARM' && flowLeg.warm.color === 'rgb(255, 211, 94)' &&
        flowLeg.warm.opacity === 0.85 && flowLeg.warm.calls === 1 &&
        flowLeg.warm.lastCall && flowLeg.warm.lastCall.tier === 1 && flowLeg.warm.lastCall.tick === flowLeg.warm.tick,
        JSON.stringify(flowLeg.warm))
    ok('#3941 live: the held line stays silent — 50 ticks at the same WARM tier burn the refractory without a second call',
        flowLeg.hold && flowLeg.hold.tier === 1 && flowLeg.hold.word === 'WARM' &&
        flowLeg.hold.calls === 1 &&
        flowLeg.hold.lastCall && flowLeg.hold.lastCall.tick === flowLeg.warm.lastCall.tick,
        JSON.stringify(flowLeg.hold))
    ok('#3941 live: the rise past the refractory fires — top speed + the full line reads REDLINE, the chip breathes in red, the call is 45+ ticks after the first',
        flowLeg.red && flowLeg.red.tier === 3 && flowLeg.red.flow >= 0.95 &&
        flowLeg.red.word === 'REDLINE' && flowLeg.red.color === 'rgb(255, 77, 77)' &&
        flowLeg.red.opacity >= 0.85 && flowLeg.red.opacity <= 1 && flowLeg.red.calls === 2 &&
        flowLeg.red.lastCall && flowLeg.red.lastCall.tier === 3 &&
        flowLeg.red.lastCall.tick - flowLeg.warm.lastCall.tick >= 45,
        JSON.stringify({ red: flowLeg.red, warmCall: flowLeg.warm.lastCall }))
    ok('#3941 live: a fall is silence — the line banks back to two, the chip says WARM, the counter holds at two',
        flowLeg.fall && flowLeg.fall.tier === 1 && flowLeg.fall.word === 'WARM' &&
        flowLeg.fall.flow >= 0.45 && flowLeg.fall.flow < 0.6 &&
        flowLeg.fall.calls === 2 && flowLeg.fall.lastCall && flowLeg.fall.lastCall.tick === flowLeg.red.lastCall.tick,
        JSON.stringify(flowLeg.fall))
    ok('#3941 live: a wobble inside the refractory is suppressed — the rise comes back 6 ticks later, the counter STILL holds at two and the last call is unchanged',
        flowLeg.wob && flowLeg.wob.tier === 3 && flowLeg.wob.word === 'REDLINE' && flowLeg.wob.flow >= 0.95 &&
        flowLeg.wob.calls === 2 && flowLeg.wob.lastCall && flowLeg.wob.lastCall.tick === flowLeg.red.lastCall.tick,
        JSON.stringify({ wob: flowLeg.wob, redCall: flowLeg.red.lastCall }))
    ok('#3941 live: the next real rise past the window fires — the fall re-observed and the window burned, the rise to REDLINE calls a THIRD time',
        flowLeg.fired3 && flowLeg.fired3.tier === 3 && flowLeg.fired3.word === 'REDLINE' &&
        flowLeg.fired3.calls === 3 && flowLeg.fired3.lastCall && flowLeg.fired3.lastCall.tier === 3 &&
        flowLeg.fired3.lastCall.tick - flowLeg.red.lastCall.tick >= 45,
        JSON.stringify({ fired3: flowLeg.fired3, redCall: flowLeg.red.lastCall }))

    // #3941 slice 188 — THE FLOW KEEPS live: the gift pays the tier the run
    // KEPT (held ≥ FLOW_KEEP_AT ticks), not the tier it touched. Same FORCED
    // WORLD as the slice-186/187 legs (loop locked with one step before the
    // first frame, every teleport re-forces the bytes the tier reads): force
    // REDLINE and HOLD it 70 stepped ticks in 10-tick sub-steps that re-force
    // the bytes (drift < 0.05 m/s — the read lands where the law says), so the
    // chip block's own read credits a full second to tier 3, then force the
    // clock out — checkEnd banks the KEPT gift in the SAME bankGems call as
    // the collected gems (wallet, never score). The touchLeg is the honest gap
    // slice 187 left: touch REDLINE for 3 ticks, fall to WARM and hold 70 —
    // the peak stays 3 (the chip's truth) but the payment follows the ride:
    // kept 1, gift 1, card says WARM. The COLD leg forces cruise speed with no
    // line for a whole run: nothing is kept and the over card carries NO
    // flow-gift line at all.
    const giftLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7); t.start(); g.step({}, 1); await frame()
        const wallet0 = t.state().shop.wallet
        // REDLINE held a full second: 7 sub-steps of 10 stepped ticks, each
        // re-forcing top speed + the full line, then a frame — the chip block
        // credits the elapsed ticks to the tier the read NOW speaks
        for (let i = 0; i < 7; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()
        const kept = t.state().flow
        // force the clock out — checkEnd banks gems + KEPT gift in ONE call
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const mid = t.state()
        g.release()
        return { wallet0, kept, screen: mid.screen }
    })
    ok('#3941 live: the forced REDLINE is KEPT — held 70 stepped ticks, the contract says peak 3, kept 3, gift 4',
        giftLeg.kept && giftLeg.kept.tier === 3 && giftLeg.kept.peak === 3 &&
        giftLeg.kept.kept === 3 && giftLeg.kept.gift === 4,
        JSON.stringify(giftLeg.kept))
    await skipTo('over')
    const giftOver = await page.evaluate(() => {
        const t = window.__grindTest
        const el = document.querySelector('[data-q="flow-gift"]')
        const st = t.state()
        return {
            txt: el ? el.textContent.trim() : null,
            color: el ? el.style.color : null,
            wallet: st.shop.wallet, flowKept: st.flow.kept,
        }
    })
    ok('#3941 live: the over card pays the KEPT tier — FLOW REDLINE +4 in the chip\'s own red, and the wallet holds the gift',
        giftOver.txt === 'FLOW REDLINE +4 ◆' && giftOver.color === 'rgb(255, 77, 77)' &&
        giftOver.wallet - giftLeg.wallet0 >= 4 && giftOver.flowKept === 3,
        JSON.stringify(giftOver))

    // The touchLeg — slice 187's own honest gap, now the law: a summit you
    // TOUCH and coast away from pays what you KEPT. Touch REDLINE for 3
    // stepped ticks (the chip speaks the summit, the ride never lands there —
    // the first read starts the clock and credits NOTHING to the touch),
    // fall to WARM and hold 70 stepped ticks in sub-steps: the peak stays 3
    // (the chip's truth, still tracked) but kept is 1 and the gift pays 1.
    const touchLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7); t.start(); g.step({}, 1); await frame()
        const wallet0 = t.state().shop.wallet
        // TOUCH: REDLINE for 3 stepped ticks — the chip speaks the summit,
        // the ride never lands there (the touch's own 3 ticks fall far below
        // FLOW_KEEP_AT; only the peak tracks them)
        t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 3); await frame()
        // …then fall to WARM and HOLD it a full second (7 sub-steps of 10,
        // each re-forcing the three-trick line below the HOT edge). The hold
        // rides 6.3 m/s on a saturated chain axis (FLOW_CHAIN_AT of 3 — the
        // axis can only grow, never shrink under a forced chainClean): flow
        // reads 0.54 WARM, and the HOT edge needs 6.67 m/s. The seed-7 line
        // pumps the board upward ~0.7 m/s per 10-tick window, so each sub-step
        // RE-PINS the state after the step — the credit-bearing read must see
        // the forced ride, not the drift (the same saturation giftLeg rides).
        for (let i = 0; i < 7; i++) {
            const pin = { speed: 6.3, chain: [1, 2, 3], chainClean: 0 }
            t.teleport(pin); g.step({}, 10); t.teleport(pin); await frame()
        }
        await frame()
        const kept = t.state().flow
        // force the clock out — checkEnd banks the KEPT gift, not the touched peak
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const mid = t.state()
        g.release()
        return { wallet0, kept, screen: mid.screen }
    })
    ok('#3941 live: a touched summit pays what you kept — peak stays 3 (the chip\'s truth), kept 1 and gift 1 follow the ride, not the touch',
        touchLeg.kept && touchLeg.kept.tier === 1 && touchLeg.kept.peak === 3 &&
        touchLeg.kept.kept === 1 && touchLeg.kept.gift === 1,
        JSON.stringify(touchLeg.kept))
    await skipTo('over')
    const touchOver = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flow-gift"]')
        const st = window.__grindTest.state()
        return {
            txt: el ? el.textContent.trim() : null,
            color: el ? el.style.color : null,
            wallet: st.shop.wallet, flowKept: st.flow.kept,
        }
    })
    ok('#3941 live: the over card says the KEPT tier — FLOW WARM +1 in gold (a peak-paying build would say REDLINE +4)',
        touchOver.txt === 'FLOW WARM +1 ◆' && touchOver.color === 'rgb(255, 211, 94)' &&
        touchOver.wallet - touchLeg.wallet0 >= 1 && touchOver.flowKept === 1,
        JSON.stringify(touchOver))
    const coldLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7); t.start(); g.step({}, 1); await frame()
        const wallet0 = t.state().shop.wallet
        // COLD: cruise speed, no line — the peak never leaves 0 all run
        t.teleport({ speed: 5.5, chain: [], chainClean: 0 }); g.step({}, 3); await frame()
        const peak = t.state().flow
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const mid = t.state()
        g.release()
        return { wallet0, peak, screen: mid.screen }
    })
    ok('#3941 live: a cold run tracks no peak — the gift law reads 0 off the empty tier',
        coldLeg.peak && coldLeg.peak.tier === 0 && coldLeg.peak.peak === 0 && coldLeg.peak.gift === 0,
        JSON.stringify(coldLeg.peak))
    await skipTo('over')
    const coldOver = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flow-gift"]')
        return { txt: el ? el.textContent.trim() : null, wallet: window.__grindTest.state().shop.wallet }
    })
    ok('#3941 live: COLD pays silence — no flow-gift line on the card, and the wallet only ever moved by collected gems',
        coldOver.txt === null && coldOver.wallet - coldLeg.wallet0 < 4,
        JSON.stringify(coldOver))

    // #3941 slice 189 — THE KEEP BONUS live: the kept tier's DURATION
    // compounds. Same FORCED WORLD as the slice-186/187/188 legs (loop locked,
    // every teleport re-forces the bytes the tier reads): force REDLINE and
    // HOLD it 190 stepped ticks in 10-tick sub-steps — three full seconds
    // held: the first second the keep law already paid, TWO EXTRA full seconds
    // at the summit's +2 rate — gift 4 + 4 = 8, and the contract previews the
    // SAME 8 (the gift and bonus keys agree with the card: one number, two
    // witnesses). The capLeg is the law's boundary: 360 stepped ticks is six
    // seconds held, past the cap's five (FLOW_KEEP_AT × (CAP + 1) = 300) —
    // the gift stops growing at 12 (4 + 2×4), a marathon mints no further.
    // 360 (not 300) is the discriminating hold: at exactly 300 the cap and
    // no-cap both pay 8 extra.
    //
    // REACHING THE CARD (#6001): the tape is replay-worthy (191/361 stepped
    // ticks ≥ REPLAY_MIN), so a finished run parks on 'replay' — Space skips
    // it, but ONLY while the screen still reads 'replay' (nothing auto-
    // advances the tape inside the window, so that press can never race).
    // A run that banked TWO letters earns the recap flight (capLeg banks
    // S+A; bonusLeg only S), and the flight must NOT be pressed: App's
    // tapStart answers every canvas tap with a synthetic Space (#6001), so
    // a click that lands the flight also presses Space on the card that
    // just opened — over → attract, one tap past the user's own verdict.
    // Poll the flight's natural landing instead (it lands on its own clock,
    // ~2.6 s); the card is read on a screen the leg never races to see.
    const reachOver = async () => {
        for (let i = 0; i < 20; i++) {
            const s = await page.evaluate(() => window.__grindTest.state().screen)
            if (s === 'over') return true
            if (s === 'replay') await page.keyboard.press('Space')
            await new Promise(r => setTimeout(r, 300))
        }
        return false
    }
    const bonusLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7); t.start(); g.step({}, 1); await frame()
        const wallet0 = t.state().shop.wallet
        // REDLINE held three full seconds: 19 sub-steps of 10 stepped ticks,
        // each re-forcing top speed + the full line
        for (let i = 0; i < 19; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()
        const flow = t.state().flow
        // force the clock out — checkEnd banks gems + table + bonus in ONE call
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const mid = t.state()
        g.release()
        return { wallet0, flow, screen: mid.screen }
    })
    ok('#3941 live: the kept summit\'s duration compounds — held 190 stepped ticks, the contract says peak 3, kept 3, gift 8, bonus 4',
        bonusLeg.flow && bonusLeg.flow.tier === 3 && bonusLeg.flow.peak === 3 &&
        bonusLeg.flow.kept === 3 && bonusLeg.flow.gift === 8 && bonusLeg.flow.bonus === 4,
        JSON.stringify(bonusLeg.flow))
    await reachOver()
    const bonusOver = await page.evaluate(() => {
        const t = window.__grindTest
        const el = document.querySelector('[data-q="flow-gift"]')
        const st = t.state()
        return {
            txt: el ? el.textContent.trim() : null,
            color: el ? el.style.color : null,
            screen: st.screen,
            wallet: st.shop.wallet, flowKept: st.flow.kept, flowGift: st.flow.gift,
        }
    })
    ok('#3941 live: the over card pays table + bonus — FLOW REDLINE +8 in the chip\'s own red, and the wallet holds the full gift',
        bonusOver.txt === 'FLOW REDLINE +8 ◆' && bonusOver.color === 'rgb(255, 77, 77)' &&
        bonusOver.wallet - bonusLeg.wallet0 >= 8 && bonusOver.flowKept === 3 && bonusOver.flowGift === 8,
        JSON.stringify(bonusOver))

    const capLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7); t.start(); g.step({}, 1); await frame()
        const wallet0 = t.state().shop.wallet
        // REDLINE held six full seconds: 36 sub-steps of 10 — past the cap's
        // five. The law counts at most FLOW_KEEP_CAP extra seconds.
        for (let i = 0; i < 36; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()
        const flow = t.state().flow
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const mid = t.state()
        g.release()
        return { wallet0, flow, screen: mid.screen }
    })
    ok('#3941 live: the cap binds at five seconds held — 360 stepped ticks still pay gift 12, bonus 8 (a marathon mints no further)',
        capLeg.flow && capLeg.flow.kept === 3 && capLeg.flow.gift === 12 && capLeg.flow.bonus === 8,
        JSON.stringify(capLeg.flow))
    await reachOver()
    const capOver = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flow-gift"]')
        const st = window.__grindTest.state()
        return {
            txt: el ? el.textContent.trim() : null,
            screen: st.screen,
            wallet: st.shop.wallet, flowGift: st.flow.gift,
        }
    })
    ok('#3941 live: the over card pays the capped gift — FLOW REDLINE +12, the wallet holds it',
        capOver.txt === 'FLOW REDLINE +12 ◆' &&
        capOver.wallet - capLeg.wallet0 >= 12 && capOver.flowGift === 12,
        JSON.stringify(capOver))

    // #3941 slice 190 — THE WALLET TELLS live: the 999 cap stops eating in
    // silence. Force the till two gems from the cap (DEV setWallet), ride the
    // SAME kept-REDLINE tape as bonusLeg (190 stepped ticks → gift 8, so the
    // ask is ≥ 8 into room 2 — the landing is deterministic: +2 BANKED, the
    // till at 999), force the clock out: the card says what landed AND what
    // the cap ate (SHOP FULL — N ◆ LOST, N = ask − 2 ≥ 6). The economy's own
    // truth makes the wording honest: a loss > 0 happens exactly when the
    // till ended AT the cap. The control beat restores the till and re-rides
    // the same tape: with room, the lost line never appears and the full
    // ask banks.
    const walletLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        const wallet0 = t.state().shop.wallet
        t.setWallet(997)   // room for exactly 2 — the ask (gems + 8) overfills it
        g.reset(7); t.start(); g.step({}, 1); await frame()
        for (let i = 0; i < 19; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()
        const flow = t.state().flow
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const mid = t.state()
        g.release()
        return { wallet0, flow, screen: mid.screen }
    })
    ok('#3941 live: the near-cap till rides the same kept summit — gift 8 into room 2, the ask overfills the cap',
        walletLeg.flow && walletLeg.flow.kept === 3 && walletLeg.flow.gift === 8,
        JSON.stringify(walletLeg.flow))
    await reachOver()
    const walletOver = await page.evaluate(() => {
        const t = window.__grindTest
        const bank = document.querySelector('[data-q="gem-bank"]')
        const lost = document.querySelector('[data-q="gem-lost"]')
        const st = t.state()
        return {
            bank: bank ? bank.textContent.trim() : null,
            lost: lost ? lost.textContent.trim() : null,
            lostColor: lost ? getComputedStyle(lost).color : null,
            screen: st.screen, wallet: st.shop.wallet,
        }
    })
    ok('#3941 live: the cap stops eating in silence — +2 BANKED into a till at 999, and the card names what the cap ate',
        walletOver.screen === 'over' &&
        walletOver.bank === '+2 ◆ BANKED — 999 IN THE SHOP' &&
        /^SHOP FULL — \d+ ◆ LOST$/.test(walletOver.lost || '') &&
        parseInt((walletOver.lost || '').match(/\d+/)[0], 10) >= 6 &&
        walletOver.lostColor === 'rgb(255, 77, 77)' &&
        walletOver.wallet === 999,
        JSON.stringify(walletOver))
    // The control — room in the till: the lost line never appears, the full
    // ask banks (the line is the truncation's voice, not a decoration).
    const walletCtrl = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        t.setWallet(0)
        g.reset(7); t.start(); g.step({}, 1); await frame()
        for (let i = 0; i < 19; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        g.release()
        return true
    })
    await reachOver()
    const walletCtrlOver = await page.evaluate(() => {
        const bank = document.querySelector('[data-q="gem-bank"]')
        const lost = document.querySelector('[data-q="gem-lost"]')
        return {
            bank: bank ? bank.textContent.trim() : null,
            lost: lost ? lost.textContent.trim() : null,
            wallet: window.__grindTest.state().shop.wallet,
        }
    })
    ok('#3941 live: with room in the till the card says nothing lost — no gem-lost line, the full ask banks',
        walletCtrl && walletCtrlOver.lost === null &&
        walletCtrlOver.bank !== null && walletCtrlOver.wallet < 999,
        JSON.stringify(walletCtrlOver))

    // #3941 slice 191 — THE SOCKS TELL live: the genesis gag's silent
    // truncation gets a voice. From the over card, force the till one gem
    // from the cap (DEV setWallet — room for exactly 1) and cash in the
    // born-wearing socks: the sale still happens (the till's oldest joke
    // never breaks), but the card names what the cap ate (TILL FULL — 1 ◆
    // LOST, slice 190's loss red) and the keeper's bubble tells the truth —
    // 1 gem landed, 1 lost, never "2 gems". The control beat restores a
    // fresh store and re-sells from the plaza chip: with room, no lost line
    // appears and the classic two-gem joke lands whole.
    const sockPre = await page.evaluate(() => {
        window.__grindTest.setWallet(998)   // room for exactly 1 — the price is 2
        return window.__grindTest.state().shop
    })
    await page.waitForFunction(() => !!document.querySelector('[data-q="shop-chip"]'), { timeout: 3000 })
    await page.click('[data-q="shop-chip"]')
    await page.waitForFunction(() => !!document.querySelector('[data-q="shop-screen"]'), { timeout: 3000 })
    await page.click('[data-q="gear-socks"] [role="button"]')
    await page.waitForFunction(() => window.__grindTest.state().shop.socks === false, { timeout: 3000 })
    const sockLeg = await page.evaluate(() => {
        const lost = document.querySelector('[data-q="sock-lost"]')
        const k = document.querySelector('[data-q="keeper"]')
        const l = document.querySelector('[data-q="keeper-line"]')
        const st = window.__grindTest.state()
        return {
            lost: lost ? lost.textContent.trim() : null,
            lostColor: lost ? getComputedStyle(lost).color : null,
            keeperId: st.keeper ? st.keeper.id : null,
            keeperMood: st.keeper ? st.keeper.mood : null,
            keeperMoodDom: k ? k.getAttribute('data-mood') : null,
            keeperText: l ? l.textContent.trim() : null,
            wallet: st.shop.wallet,
            socks: st.shop.socks,
        }
    })
    ok('#3941 live: the socks tell — one gem of room sells the socks anyway, the till ends at the cap, and the card names the gem the cap ate',
        sockPre.wallet === 998 && sockPre.socks === true &&
        sockLeg.lost === 'TILL FULL — 1 ◆ LOST' &&
        sockLeg.lostColor === 'rgb(255, 77, 77)' &&
        sockLeg.wallet === 999 && sockLeg.socks === false,
        JSON.stringify(sockLeg))
    ok('#3941 live: the keeper tells the truncation truth — the bubble names the gem that landed AND the gem the cap ate, contract and frame agree, never the full price',
        sockLeg.keeperId === 'sell-socks' && sockLeg.keeperMood === 'happy' &&
        sockLeg.keeperMoodDom === 'happy' &&
        sockLeg.keeperText === '1 gem for the socks — the till was full, 1 ◆ lost.',
        JSON.stringify(sockLeg))
    // The control — a fresh store (both generations wiped, page reloaded), the
    // till opened from the plaza chip: a first-timer with two gems sells whole.
    // No lost line ever appears; the classic joke lands with the full price.
    await page.keyboard.press('Escape')   // the customer leaves; the line retires
    await page.evaluate(() => {
        try { window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v1') } catch { /* no store */ }
    })
    await page.reload()
    await page.waitForFunction(() => !!window.__game && !!window.__grindTest, { timeout: 20000 })
    await new Promise(r => setTimeout(r, 400))
    const sockCtrlPre = await page.evaluate(() => {
        const st = window.__grindTest.state()
        window.__grindTest.setWallet(2)
        return { chipBefore: !!document.querySelector('[data-q="shop-chip"]'), wallet: st.shop.wallet, socks: st.shop.socks }
    })
    ok('#3941 slice 191 setup: the wiped store is born again — no wallet, no chip, socks in hand',
        sockCtrlPre.chipBefore === false && sockCtrlPre.wallet === 0 && sockCtrlPre.socks === true,
        JSON.stringify(sockCtrlPre))
    await page.waitForFunction(() => !!document.querySelector('[data-q="shop-chip"]'), { timeout: 3000 })
    await page.click('[data-q="shop-chip"]')
    await page.waitForFunction(() => !!document.querySelector('[data-q="gear-socks"]'), { timeout: 3000 })
    await page.click('[data-q="gear-socks"] [role="button"]')
    await page.waitForFunction(() => window.__grindTest.state().shop.socks === false, { timeout: 3000 })
    const sockCtrl = await page.evaluate(() => {
        const lost = document.querySelector('[data-q="sock-lost"]')
        const l = document.querySelector('[data-q="keeper-line"]')
        const st = window.__grindTest.state()
        return {
            lost: lost ? lost.textContent.trim() : null,
            keeperText: l ? l.textContent.trim() : null,
            wallet: st.shop.wallet,
        }
    })
    ok('#3941 live: with room in the till the classic sale lands whole — no lost line, +2 ◆, and the keeper still tells the oldest joke',
        sockCtrl.lost === null && sockCtrl.wallet === 4 &&
        sockCtrl.keeperText === '2 gems for the socks you slept in. Best deal of the century.',
        JSON.stringify(sockCtrl))
    await page.keyboard.press('Escape')   // leave the till clean for the legs that follow

    // #3941 slice 192 — THE GIFT LANDS live: the banked gift gets its own
    // voice. The contract state carries the gift's NUMBER (kept, gift) but
    // never its SOUND, so this leg spies the oscillator itself: every
    // AudioContext.createOscillator logs its first frequency strike (playTone
    // does exactly one setValueAtTime per tone). The harness runs with
    // --autoplay-policy=no-user-gesture-required and the till's Escape just
    // unlocked the context, so the spy hears everything. The kept-REDLINE tape
    // (the SAME one walletLeg rode) announces with the flow CALL rising C6→E6
    // [1046.5, 1318.51] on the first frame after the ride, then checkEnd —
    // synchronous with the last drive step — pays the gift and the LANDING
    // falls E6→C6 [1318.51, 1046.5], the call's pair reversed. The ORDERED
    // pairs are the proof: 1046.5/1318.51 occur in no other GrindCity voice
    // (the bed's RIFF tops out at 880, every gem/challenge SFX uses integers),
    // so a DESCENDING pair can only be the landing. The COLD control never
    // kept a tier: the gate (flowGiftN > 0) is false and giftLand answers null
    // — neither float enters the log, silence twice over.
    const giftVoiceLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        // the spy: one log entry per oscillator's first frequency strike
        if (!window.__oscSpy) {
            window.__oscSpy = true
            window.__oscLog = []
            const AC = window.AudioContext || window.webkitAudioContext
            const orig = AC.prototype.createOscillator
            AC.prototype.createOscillator = function () {
                const o = orig.call(this)
                const f = o.frequency
                const sv = f.setValueAtTime.bind(f)
                f.setValueAtTime = (v, when) => { window.__oscLog.push(v); return sv(v, when) }
                return o
            }
        }
        const pairAt = (log, a, b) => {
            for (let i = 0; i + 1 < log.length; i++) if (log[i] === a && log[i + 1] === b) return i
            return -1
        }
        t.setWallet(0)
        g.reset(7); t.start(); g.step({}, 1); await frame()
        window.__oscLog.length = 0   // the ride's own SFX are not the claim
        for (let i = 0; i < 19; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()   // the first frame after the ride: the CALL rises C6→E6
        const flow = t.state().flow
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)   // checkEnd: the gift LANDS E6→C6
        const log = window.__oscLog.slice()
        g.release()
        return {
            flow,
            keptLand: pairAt(log, 1318.51, 1046.5),
            callRise: pairAt(log, 1046.5, 1318.51),
        }
    })
    ok('#3941 live: the kept summit\'s gift speaks at the till — REDLINE lands E6→C6 (1318.51→1046.5, ordered descending) at bank time, off the contract\'s own kept 3 / gift 8',
        giftVoiceLeg.flow && giftVoiceLeg.flow.kept === 3 && giftVoiceLeg.flow.gift === 8 && giftVoiceLeg.keptLand >= 0,
        JSON.stringify(giftVoiceLeg.flow))
    ok('#3941 live: the call answered the gift — the same log carries the REDLINE call RISING C6→E6 (1046.5→1318.51) ahead of the landing FALLING: announce, then land, never alike',
        giftVoiceLeg.callRise >= 0 && giftVoiceLeg.callRise < giftVoiceLeg.keptLand,
        JSON.stringify({ callRise: giftVoiceLeg.callRise, keptLand: giftVoiceLeg.keptLand }))
    // The control — a run that never kept a tier pays silence twice over: the
    // gate IS the gift (flowGiftN 0) and giftLand answers tier 0 null. No
    // ride, no rise, no landing: neither summit float ever enters the log.
    const giftVoiceCold = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        t.setWallet(0)
        g.reset(7); t.start(); g.step({}, 1); await frame()
        window.__oscLog.length = 0
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const log = window.__oscLog.slice()
        const flow = t.state().flow
        g.release()
        return { flow, top: log.includes(1318.51), low: log.includes(1046.5) }
    })
    ok('#3941 live: COLD pays silence twice over — a run that never kept a tier speaks no landing and no call: the gift is 0 and neither summit float (1318.51 / 1046.5) enters the log',
        giftVoiceCold.flow && giftVoiceCold.flow.kept === 0 && giftVoiceCold.flow.gift === 0 &&
        giftVoiceCold.top === false && giftVoiceCold.low === false,
        JSON.stringify(giftVoiceCold.flow))

    // #6001 — ONE TAP, ONE SCREEN: the tapStart double-fire is guarded. App's
    // tapStart answers every canvas tap with a synthetic Space; before the
    // guard, a tap on a transition screen ALSO pressed that Space on the
    // screen the tap just opened — a tap on the replay blew past the recap
    // flight AND the card into the plaza, and a tap on the over card started
    // a brand-new run (the issue's exact repro). The guard (Pinball's
    // tapSpaceGuard precedent) arms on every transition tap and swallows the
    // synthetic follow-up; trusted keys outrank it. Fresh flight-worthy run
    // first: the 360-tick REDLINE hold banks S+A (two letters earn the recap
    // crane), the same tape capLeg proved above.
    const tapLeg = await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        const frame = () => new Promise(r => setTimeout(r, 180))
        g.reset(7); t.start(); g.step({}, 1); await frame()
        for (let i = 0; i < 36; i++) { t.teleport({ speed: 9, chain: [1, 2, 3], chainClean: 0 }); g.step({}, 10) }
        await frame()
        t.teleport({ timeLeft: 0.01 }); g.step({}, 2)
        const screen = t.state().screen
        g.release()
        return { screen }
    })
    ok('#6001 setup: the flight-worthy run parks on the replay screen', tapLeg.screen === 'replay', `screen=${tapLeg.screen}`)
    await page.mouse.click(300, 300)
    await new Promise(r => setTimeout(r, 200))
    const tapReplay = await page.evaluate(() => window.__grindTest.state().screen)
    ok('#6001 one tap on the replay advances exactly one screen — the flight, not past it', tapReplay === 'flight', `screen=${tapReplay}`)
    await new Promise(r => setTimeout(r, 300))
    const tapReplayHold = await page.evaluate(() => window.__grindTest.state().screen)
    ok('#6001 the flight is watched, not skipped — still the flight 500 ms after the tap', tapReplayHold === 'flight', `screen=${tapReplayHold}`)
    await page.mouse.click(300, 300)
    await new Promise(r => setTimeout(r, 200))
    const tapFlight = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flow-gift"]')
        return { screen: window.__grindTest.state().screen, card: el ? el.textContent.trim() : null }
    })
    ok('#6001 one tap on the flight lands the card — FLOW REDLINE +12 readable, no blow-past to the plaza',
        tapFlight.screen === 'over' && tapFlight.card === 'FLOW REDLINE +12 ◆', JSON.stringify(tapFlight))
    await new Promise(r => setTimeout(r, 300))
    const tapFlightHold = await page.evaluate(() => window.__grindTest.state().screen)
    ok('#6001 the card is the verdict — still the over screen 500 ms after the tap', tapFlightHold === 'over', `screen=${tapFlightHold}`)
    await page.mouse.click(300, 300)
    await new Promise(r => setTimeout(r, 200))
    const tapOver = await page.evaluate(() => window.__grindTest.state().screen)
    ok('#6001 one tap on the over card goes home — attract, not a brand-new run', tapOver === 'attract', `screen=${tapOver}`)
    await new Promise(r => setTimeout(r, 300))
    const tapOverHold = await page.evaluate(() => { const s = window.__grindTest.state(); const g = window.__game.state(); return { screen: s.screen, attract: g.attract } })
    ok('#6001 the plaza holds — still attract 500 ms after the tap (the synthetic Space never started a run)',
        tapOverHold.screen === 'attract' && tapOverHold.attract === true, JSON.stringify(tapOverHold))
    await page.mouse.click(300, 300)
    await new Promise(r => setTimeout(r, 200))
    const tapAttract = await page.evaluate(() => window.__grindTest.state().screen)
    ok('#6001 one tap on the plaza drops in — play (tap-to-ollie stays a PLAY-screen job, unguarded)', tapAttract === 'play', `screen=${tapAttract}`)
    // #6001 invariant, mid-run: a tap on a LIVE run skips nothing — App ignores
    // it in 'play' (no arm), and the synthetic pair is a same-task no-op for the
    // sim, which reads HELD Space. Three taps must leave the run flying.
    await new Promise(r => setTimeout(r, 400))
    await page.mouse.click(300, 300); await page.mouse.click(300, 300); await page.mouse.click(300, 300)
    await new Promise(r => setTimeout(r, 300))
    const tapMidRun = await page.evaluate(() => window.__grindTest.state().screen)
    ok('#6001 mid-run: three canvas taps on a live run skip nothing — still play', tapMidRun === 'play', `screen=${tapMidRun}`)

    await page.evaluate(async () => {
        const g = window.__game, t = window.__grindTest
        g.reset(5)
        t.start()
        t.teleport({ letters: { S: true, K: true, A: true, T: true, E: true }, timeLeft: 0.01 })
        g.step({}, 4)
    })
    await skipTo('over')
    const raceOver = await page.evaluate(() => {
        const t = window.__grindTest
        const txt = document.body.innerText
        return { race: t.state().race, hasCard: /RIVAL \d+/.test(txt) && /FINISHED S-K-A-T-E FIRST/.test(txt) }
    })
    ok('#3941 live: the race card lands on the over screen — the letter-faster verdict reads true',
        raceOver.race && raceOver.race.verdict === 'YOU FINISHED S-K-A-T-E FIRST' &&
        raceOver.race.src === 'THE PRO' && raceOver.race.pAllTick > 0 && raceOver.hasCard,
        JSON.stringify(raceOver.race))
    const backHome = await skipTo('attract')
    ok('#3941 live: attract skates alone — no ghost, no stale race card on the menu',
        backHome.screen === 'attract' && backHome.ghost === null && backHome.race === null,
        `screen=${backHome.screen}`)

    // #3374 near-miss live: a run that banks a letter and dies inside the 2 s
    // floor still watches its line — badged. Letter + clock-out via DEV hooks;
    // everything after that is the real screen flow.
    await page.evaluate(() => { window.__game.reset(5); window.__game.release() })
    await new Promise(r => setTimeout(r, 1500))   // coast ~90 ticks at real speed — under the 2 s floor
    await page.evaluate(() => {
        window.__grindTest.teleport({ letters: { S: true }, timeLeft: 0.01 })
    })
    await new Promise(r => setTimeout(r, 300))
    const nm = await page.evaluate(() => window.__grindTest.state())
    ok('#3374 a sub-2 s lettered run still earns its replay',
        nm.screen === 'replay' && !!nm.replay && nm.replay.near === true,
        `screen=${nm.screen} near=${nm.replay ? nm.replay.near : '-'} n=${nm.replay ? nm.replay.n : '-'}`)
    const badge = await page.evaluate(() => {
        // #6009: the crown card (#5697 slice 170) shares top-[30%] and mounts
        // FIRST in the DOM — a bare class selector grabs the empty, dark crown
        // instead of the badge. Anchor on the badge's own words, the phone
        // legs' txt() precedent: only the NEAR MISS div starts with them.
        const els = [...document.querySelectorAll('div')]
            .filter((d) => d.textContent.trim().startsWith('NEAR MISS'))
            .sort((a, b) => a.textContent.length - b.textContent.length)
        const el = els[0]
        return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null
    })
    ok('#3374 the near replay wears its badge', !!badge && /NEAR MISS/.test(badge.txt) && badge.op > 0.5, JSON.stringify(badge))
    await skipTo('over')
    const fbAttract = await skipTo('attract')
    const fb = await page.evaluate(() => window.__game.state())
    ok('#3374 short-only history keeps the bot line on attract',
        fb.attractLine === false && fb.attract === true && fbAttract.screen === 'attract',
        `attractLine=${fb.attractLine} screen=${fbAttract.screen}`)

    // #3374 attract remembers: a full-window line banks its seed + pads, and
    // the plaza re-rides it behind the title — and loops. Seed 7 is the proven
    // 2-minute coast (the boot leg rides it clock-out without a bail).
    await page.evaluate(() => {
        const g = window.__game, t = window.__grindTest
        g.reset(7)
        g.step({}, 300)                 // five seconds of line
        t.teleport({ timeLeft: 0 })    // clock it out
        g.release()
    })
    await new Promise(r => setTimeout(r, 450))
    const fr = await page.evaluate(() => window.__grindTest.state())
    ok('#3374 the full line replays without the badge',
        fr.screen === 'replay' && !!fr.replay && fr.replay.near === false,
        `screen=${fr.screen} n=${fr.replay ? fr.replay.n : '-'}`)
    await skipTo('over')
    await skipTo('attract')
    const ar = await page.evaluate(() => window.__game.state())
    ok('#3374 attract re-rides the banked line (seed + pads)',
        ar.attractLine === true && ar.seed === 7 && ar.attract === true && ar.phase === 'play',
        `seed=${ar.seed} tick=${ar.tick}`)
    const chipTxt = await page.evaluate(() => (document.body.innerText.match(/BEST LINE [^\n]+/) || [''])[0])
    ok('#3374 the attract card says it out loud', /BEST LINE \d+ PTS · \d\/5/.test(chipTxt), chipTxt)
    let prevT = 0, wrapped = false
    for (let i = 0; i < 50 && !wrapped; i++) {
        await new Promise(r => setTimeout(r, 250))
        const s = await page.evaluate(() => window.__game.state())
        if (s.attract !== true) break
        if (s.tick < prevT - 50) wrapped = true
        prevT = Math.max(prevT, s.tick)
    }
    ok('#3374 attract loops the remembered line without stalling', wrapped, `max tick ${prevT}`)

    // #3381 all-time: the seed-7 line skated above is the best — it must be in
    // the store, survive a reload, and re-ride the plaza marked ALL-TIME.
    const st0 = await page.evaluate(() => window.__game.state())
    ok('#3381 the record line lands in the store', st0.stored !== null && !!st0.best && st0.stored === st0.best.score, `stored=${st0.stored}`)
    const rawStore = await page.evaluate(() => { try { return JSON.parse(window.localStorage.getItem('grindcity.best.v1') || 'null') } catch { return null } })
    ok('#3381 the store holds a seed + the whole pad log', !!rawStore && rawStore.v === 1 && rawStore.seed === 7 && Array.isArray(rawStore.log) && rawStore.log.length >= 120, `log=${rawStore && rawStore.log ? rawStore.log.length : '-'} ticks`)
    await page.reload()
    await page.waitForFunction('window.__game', { timeout: 20000 })
    await new Promise(r => setTimeout(r, 400))
    const st1 = await page.evaluate(() => window.__game.state())
    ok('#3381 reload remembers: attract re-rides the stored line, marked all-time',
        st1.attract === true && st1.attractLine === true && st1.seed === 7 && st1.allTime === true && st1.stored === st1.best.score,
        `seed=${st1.seed} allTime=${st1.allTime} stored=${st1.stored}`)
    const chipAll = await page.evaluate(() => (document.body.innerText.match(/(ALL-TIME )?BEST LINE [^\n]+/) || [''])[0])
    ok('#3381 the chip says ALL-TIME after a reload', /ALL-TIME BEST LINE \d+ PTS/.test(chipAll), chipAll)

    // #3381 a tie does NOT rewrite history: start a real game, coast, and bank
    // a score EQUAL to the record — no badge, and the store keeps its line.
    await skipTo('attract')
    await skipTo('play')
    await new Promise(r => setTimeout(r, 2500))   // ~150 real ticks of line
    await page.evaluate(({ s, l }) => { window.__grindTest.teleport({ score: s, letters: l ? { S: true } : {}, timeLeft: 0 }) }, { s: st0.stored, l: st0.best.letters >= 1 })
    await new Promise(r => setTimeout(r, 450))
    await skipTo('over')
    const tieBadge = await page.evaluate(() => /NEW ALL-TIME LINE/.test(document.body.innerText))
    const stTie = await page.evaluate(() => window.__game.state())
    ok('#3381 an equal line fakes neither the badge nor the store',
        tieBadge === false && stTie.stored === st0.stored, `stored=${stTie.stored} badge=${tieBadge}`)

    // #3381 beat it for real: +5000 over the record earns the badge, rewrites
    // the store, and S on the replay flashes a copy of the share link.
    await skipTo('attract')
    await skipTo('play')
    await new Promise(r => setTimeout(r, 2500))
    await page.evaluate(({ s, l }) => { window.__grindTest.teleport({ score: s, letters: l ? { S: true } : {}, timeLeft: 0 }) }, { s: st0.stored + 5000, l: st0.best.letters >= 1 })
    await new Promise(r => setTimeout(r, 450))
    const recRp = await page.evaluate(() => window.__grindTest.state())
    ok('#3381 the beating line reaches the replay screen', recRp.screen === 'replay' && !!recRp.replay, `screen=${recRp.screen}`)
    await page.keyboard.press('KeyS')
    await new Promise(r => setTimeout(r, 250))
    const flashRp = await page.evaluate(() => {
        const el = document.querySelector('[class~="top-[38%]"]')
        return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null
    })
    const shareCode = await page.evaluate(() => window.__game.state().shareCode)
    ok('#3381 S on the replay flashes the copy verdict',
        !!flashRp && flashRp.op > 0.5 && /^(LINE COPIED — SEND IT|CLIPBOARD BLOCKED|LINE TOO LONG TO SHARE)$/.test(flashRp.txt),
        JSON.stringify(flashRp))
    ok('#3381 the share code is a real link back to this line',
        typeof shareCode === 'string' && shareCode.split('.').length === 4 && shareCode.length > 4,
        `${shareCode ? shareCode.length : 0} chars`)
    await skipTo('over')
    const recBadge = await page.evaluate(() => /NEW ALL-TIME LINE/.test(document.body.innerText))
    const stRec = await page.evaluate(() => window.__game.state())
    ok('#3381 the strict beat earns the badge and rewrites the store',
        recBadge === true && stRec.stored === st0.stored + 5000, `stored=${stRec.stored} badge=${recBadge}`)

    // #3381 the deep link: open the shared code — the plaza re-rides THAT line
    // (its own seed) behind a SHARED LINE banner until the guest keys in.
    const sharedUrl = await page.evaluate((c) => `${location.origin}${location.pathname}?line=${c}`, shareCode)
    const errs2 = []
    const p2 = await openGame(browser, { url: sharedUrl, hook: '__grindTest' })
    p2.on('pageerror', (e) => errs2.push(e.message))
    await p2.waitForFunction('window.__game', { timeout: 20000 })
    await new Promise(r => setTimeout(r, 600))
    const sh = await p2.evaluate(() => window.__game.state())
    ok('#3381 ?line= rides the guest line on its own seed, banner and all',
        sh.attract === true && sh.shared === st0.stored + 5000 && errs2.length === 0,
        `shared=${sh.shared} seed=${sh.seed} expectPts=${st0.stored + 5000}`)
    const shBanner = await p2.evaluate(() => (document.body.innerText.match(/SHARED LINE [^\n]+/) || [''])[0])
    ok('#3381 the banner says SHARED LINE with the honest score', /SHARED LINE · \d+ PTS/.test(shBanner), shBanner)
    await p2.keyboard.press('Space')
    await new Promise(r => setTimeout(r, 300))
    const shStart = await p2.evaluate(() => window.__game.state())
    ok('#3381 any key hands the plaza back — guest mode ends at first touch',
        shStart.attract === false && shStart.shared === null, `attract=${shStart.attract} shared=${shStart.shared}`)
    await p2.close()

    // #3381 junk in the URL is silence, not a crash: the plaza rides its own.
    const errs3 = []
    const p3 = await openGame(browser, { url: `${BASE}/grind-city?line=zz!!nope`, hook: '__grindTest' })
    p3.on('pageerror', (e) => errs3.push(e.message))
    await p3.waitForFunction('window.__game', { timeout: 20000 })
    await new Promise(r => setTimeout(r, 800))
    const junk = await p3.evaluate(() => window.__game.state())
    ok('#3381 a garbage line code boots to a clean plaza, no shared mode, no page errors',
        junk.shared === null && junk.attract === true && errs3.length === 0, `shared=${junk.shared} errs=${errs3.join(';')}`)
    await p3.close()

    // #3233 tail — phone-width HUD collision gate: the goal/trick banner must clear the
    // persistent S-K-A-T-E checklist, stay on-screen at small-phone widths, and the tall
    // score must not brush the combo line. Worst-case strings the sim actually renders.
    // #5918: 360×640 joins the loop — the short-phone window (~540–652px tall) where the
    // 46% callout band climbed across the 280px banner line and the two shouts overlapped.
    // #6053: 320×540 joins, and the loop now gates callout×letters too — the callout band
    // (46% of H) crosses the content-sized letters column (bottom ≈273px) whenever
    // 0.46·H < 273 (H ≤ 594): measured 1086px² at 320×568, 2245px² at 320×540 with the
    // worst-case callout string ('ROOF GRIND!') mounted at full opacity.
    for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 320, height: 540 }, { width: 360, height: 640 }]) {
        const pg = await openGame(browser, { url: `${BASE}/grind-city`, viewport: vp, hook: '__grindTest', touch: true })
        await pg.waitForFunction('window.__game', { timeout: 20000 })
        await pg.evaluate(() => window.__grindTest.start())
        await new Promise(r => setTimeout(r, 200))
        const hud = await pg.evaluate(() => {
            const msg = document.querySelector('[data-q="msg"]')
            if (msg) msg.textContent = 'OFF THE MAP! SECRET SPOT +2500'   // longest goal banner
            const co = document.querySelector('[class~="top-[46%]"]')
            if (co) { co.textContent = 'ROOF GRIND!'; co.style.opacity = 1; co.style.transform = 'translate(-50%,0)' }
            const rc = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, sw: el.scrollWidth, cw: el.clientWidth } }
            const M = rc(msg), C = rc(co), L = rc(document.querySelector('[data-q="letters-chip"]')?.parentElement)
            const S = rc(document.querySelector('[class~="bottom-3"]')), CO = rc(document.querySelector('[class~="bottom-[3.75rem]"]'))
            const vw = window.innerWidth
            const ov = (a, b) => (!a || !b) ? 0 : Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y))
            return { vw, hasMsg: !!M, hasLetters: !!L, msgLetters: ov(M, L), msgCallout: ov(M, C), calloutLetters: ov(C, L), scoreCombo: ov(S, CO),
                msgOver: M ? Math.max(0, -M.x, M.r - vw) : 1e3, calloutOver: C ? Math.max(0, -C.x, C.r - vw) : 1e3, msgClip: M ? M.sw - M.cw : 1e3 }
        })
        ok(`phone ${vp.width}×${vp.height}px: goal banner clears the S-K-A-T-E checklist`, hud.hasMsg && hud.hasLetters && hud.msgLetters === 0 && hud.msgCallout === 0, `msg×letters=${Math.round(hud.msgLetters)} msg×callout=${Math.round(hud.msgCallout)} msg=${hud.hasMsg} letters=${hud.hasLetters}`)
        ok(`phone ${vp.width}×${vp.height}px: trick callout clears the S-K-A-T-E checklist`, hud.hasLetters && hud.calloutLetters === 0, `callout×letters=${Math.round(hud.calloutLetters)}`)
        ok(`phone ${vp.width}×${vp.height}px: banners stay on-screen`, hud.msgOver === 0 && hud.calloutOver === 0, `msgOverflow=${Math.round(hud.msgOver)} calloutOverflow=${Math.round(hud.calloutOver)}`)
        ok(`phone ${vp.width}×${vp.height}px: banner text fits its box`, hud.msgClip <= 1, `clip=${Math.round(hud.msgClip)}px`)
        ok(`phone ${vp.width}×${vp.height}px: score clears the combo line`, hud.scoreCombo === 0, `score×combo=${Math.round(hud.scoreCombo)}`)
        // #3379 — the replay tail earned surfaces the old loop never saw: the widest
        // attract chip (ALL-TIME prefix) and the near-miss replay's badge/chip/hint stack.
        // A 25-char badge on nowrap at 0.2em tracking is wider than a 320px screen, and
        // the SHARE chip is pinned into the same corner the skip hint runs through.
        const RC = `(() => {
            const rc = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, sw: el.scrollWidth, cw: el.clientWidth } }
            const txt = (s) => [...document.querySelectorAll('div,span')].filter(d => d.textContent.trim().startsWith(s) && d.children.length <= 6).sort((a, b) => a.textContent.length - b.textContent.length)[0]
            return { rc, txt }
        })()`
        // bank a line (reset wipes, the run rewrites the store), skip to attract,
        // reload so the chip wears its longest variant: ALL-TIME BEST LINE … ★ GOALS
        await pg.evaluate(() => { const g = window.__game; g.reset(7); g.step({}, 300); window.__grindTest.teleport({ timeLeft: 0 }); g.release() })
        await new Promise(r => setTimeout(r, 700))
        for (let i = 0; i < 4; i++) {
            const sc = await pg.evaluate(() => window.__grindTest.state().screen)
            if (sc === 'attract') break
            await pg.keyboard.press('Space')
            await new Promise(r => setTimeout(r, 300))
        }
        await pg.reload({ waitUntil: 'load' })
        await pg.waitForFunction('window.__grindTest', { timeout: 20000 })
        await new Promise(r => setTimeout(r, 450))
        const chip = await pg.evaluate(`(() => { const { rc, txt } = ${RC}
            const c = rc(txt('ALL-TIME BEST LINE'))
            return c ? { x: c.x, r: c.r, b: c.b, vw: window.innerWidth } : null })()`)
        ok(`phone ${vp.width}×${vp.height}px: attract bank chip exists and keeps its side margins`, !!chip && chip.x > 6 && chip.r <= chip.vw - 6,
            chip ? `chip x=${Math.round(chip.x)} r=${Math.round(chip.r)} vw=${chip.vw}` : 'chip missing')
        // near-miss replay: badge + SPEED chip + SHARE chip + skip hint all on at once
        await pg.evaluate(() => { const g = window.__game; g.reset(5); g.release() })
        await new Promise(r => setTimeout(r, 900))
        await pg.evaluate(() => { window.__grindTest.teleport({ letters: { S: true }, timeLeft: 0.01 }) })
        await new Promise(r => setTimeout(r, 450))
        const rp = await pg.evaluate(`(() => { const { rc, txt } = ${RC}
            const badge = rc(txt('NEAR MISS')), speed = rc(txt('SPEED')), share = rc(txt('SHARE — S')), hint = rc(txt('TAP — SKIP') || txt('SPACE / TAP'))
            const vw = window.innerWidth
            const ov = (a, b) => (!a || !b) ? 0 : Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y))
            const st = window.__grindTest.state()
            return { vw, screen: st.screen, near: !!(st.replay && st.replay.near), shareHint: ov(share, hint), badgeSpeed: ov(badge, speed),
                badgeOver: badge ? Math.max(0, -badge.x, badge.r - vw) : 1e3, badgeClip: badge ? badge.sw - badge.cw : 1e3 } })()`)
        ok(`phone ${vp.width}×${vp.height}px: near-miss replay reached with its badge`, rp.screen === 'replay' && rp.near, `screen=${rp.screen} near=${rp.near}`)
        ok(`phone ${vp.width}×${vp.height}px: NEAR MISS badge on-screen and inside its box`, rp.badgeOver === 0 && rp.badgeClip <= 1, `overflow=${Math.round(rp.badgeOver)} clip=${Math.round(rp.badgeClip)}px`)
        ok(`phone ${vp.width}×${vp.height}px: badge clears SPEED, SHARE clears the skip hint`, rp.badgeSpeed === 0 && rp.shareHint === 0, `badge×speed=${Math.round(rp.badgeSpeed)} share×hint=${Math.round(rp.shareHint)}`)
        await pg.close()
    }

    // ── #3394 the thinking bot rides attract ─────────────────────────────
    // ?style=3 puts the searcher on the FIRST attract loop; a cleared store
    // keeps attract bot-driven (no banked best to re-ride). Sample the live
    // cabinet: the searcher must plan (nSearch), commit (nCommit), score, and
    // never come home on a tumble.
    const errsT = []
    const p4 = await openGame(browser, { url: `${BASE}/grind-city?style=3`, hook: '__grindTest' })
    p4.on('pageerror', (e) => errsT.push(e.message))
    await p4.waitForFunction('window.__game', { timeout: 20000 })
    await p4.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
    await p4.reload()
    await p4.waitForFunction('window.__game', { timeout: 20000 })
    let thinksSeen = false, commits = 0, bestScore = 0, tumble = 0, searchMax = 0
    // #3401 style tell — the corner chip must name the thinker and wear each commit.
    let chipNamed = false, chipFlash = false, chipOver = 0
    const chipOf = (pg) => pg.evaluate(() => {
        const el = document.querySelector('[data-q="attract-style"]')
        if (!el) return null
        const b = el.getBoundingClientRect()
        return { txt: el.textContent, op: Number(el.style.opacity), r: b.right, vw: window.innerWidth }
    })
    // #5914 — the chip reads `LOOP <n>/<STYLE_N> · <RIDER>` off the live ring;
    // parse it instead of pinning a ring size or rider name (the ring grew
    // 4→13 and the fresh-plaza default moved off CLASSIC).
    const chipParse = (txt) => {
        const m = /^LOOP (\d+)\/(\d+) · (\S+)/.exec(txt || '')
        return m ? { loop: +m[1], ring: +m[2], rider: m[3] } : null
    }
    for (let k = 0; k < 24; k++) {
        await new Promise(r => setTimeout(r, 500))
        const st = await p4.evaluate(() => window.__grindTest.state())
        if (st.thinks && st.screen === 'attract') thinksSeen = true
        const chip = await chipOf(p4)
        if (chip && chip.op > 0.5) {
            const cp = chipParse(chip.txt)
            if (cp && cp.rider === 'THINKING' && cp.ring >= 4) chipNamed = true
            if (/✓ COMMIT/.test(chip.txt)) chipFlash = true
            chipOver = Math.max(chipOver, chip.r - (chip.vw - 6))
        }
        if (st.screen !== 'attract') break   // the human took the plaza (shouldn't happen)
        commits = Math.max(commits, st.nCommit || 0)
        searchMax = Math.max(searchMax, st.nSearch || 0)
        bestScore = Math.max(bestScore, st.score)
        if (st.phase === 'tumble') tumble++
    }
    ok('#3394 attract rides the thinking bot (?style=3, clears the bank)', thinksSeen, `thinks=${thinksSeen}`)
    ok('#3394 the searcher plans and commits on the live cabinet', searchMax > 0 && commits > 0, `searched=${searchMax} committed=${commits}`)
    ok('#3394 the searched attract line scores and never bails', bestScore > 0 && tumble === 0, `score=${bestScore} tumble-samples=${tumble}`)
    ok('#3394 zero page errors on the thinking attract', errsT.length === 0, errsT.join(';'))
    ok('#3401 the attract corner names the thinking rider', chipNamed, `named=${chipNamed}`)
    ok('#3401 every searched commit flashes on the chip (0.6 s flash > 0.5 s sampling)', chipFlash && commits > 0, `flash=${chipFlash} commits=${commits}`)
    ok('#3401 the style chip stays inside the frame', chipOver <= 0, `right overflow=${Math.round(chipOver)}px`)
    await p4.close()

    // #3401 — the corner names EVERY rider, not just the thinker; and at phone
    // width the chip must fit while the searcher rides and tap must still start
    // the game mid-search (the long-lived searched line is no hostage).
    const p5 = await openGame(browser, { url: `${BASE}/grind-city`, hook: '__grindTest' })
    await p5.waitForFunction('window.__game', { timeout: 20000 })
    await p5.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
    await p5.reload()
    await p5.waitForFunction('window.__game', { timeout: 20000 })
    await new Promise(r => setTimeout(r, 450))
    const chip0 = await chipOf(p5)
    const cp0 = chip0 ? chipParse(chip0.txt) : null
    // #5914 — the default rider is a design constant (RAIL today, whatever the
    // ring says tomorrow): assert a live ring + a named rider, never the name.
    ok('#3401 a fresh plaza names the default rider on the live ring', !!chip0 && chip0.op > 0.5 && !!cp0 && cp0.ring >= 4 && cp0.loop >= 1 && /^[A-Z]+$/.test(cp0.rider), JSON.stringify(chip0))
    await p5.close()

    const p6 = await openGame(browser, { url: `${BASE}/grind-city?style=3`, viewport: { width: 390, height: 844 }, hook: '__grindTest', touch: true })
    await p6.waitForFunction('window.__game', { timeout: 20000 })
    await p6.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
    await p6.reload()
    await p6.waitForFunction('window.__game', { timeout: 20000 })
    let chipPhone = null
    for (let k = 0; k < 8; k++) {
        await new Promise(r => setTimeout(r, 400))
        const c = await chipOf(p6)
        if (c && c.op > 0.5) { chipPhone = c; break }
    }
    const cpPh = chipPhone ? chipParse(chipPhone.txt) : null
    ok('#3401 phone 390px: the thinker wears its chip', !!chipPhone && !!cpPh && cpPh.rider === 'THINKING' && cpPh.ring >= 4 && chipPhone.r <= chipPhone.vw - 6,
        chipPhone ? `txt="${chipPhone.txt}" r=${Math.round(chipPhone.r)}/${chipPhone.vw}` : 'chip missing')
    // the first cut drew the chip into the ARCADE button — pin that corner peace
    // forever: the chip's box must not intersect any chrome button it shares with.
    const coll = await p6.evaluate(() => {
        const q = document.querySelector('[data-q="attract-style"]')
        if (!q) return null
        const qb = q.getBoundingClientRect()
        const hits = [...document.querySelectorAll('button,div,span,a')].filter(el => el.children.length === 0 && ['ARCADE', 'FEEDBACK', 'PAUSE', 'PADS'].includes(el.textContent.trim()))
        let bad = 0
        for (const el of hits) {
            const b = el.getBoundingClientRect()
            if (qb.left < b.right && qb.right > b.left && qb.top < b.bottom && qb.bottom > b.top) bad++
        }
        return { chrome: hits.length, overlaps: bad }
    })
    ok('#3401 the rider chip shares no ink with the chrome buttons', !!coll && coll.chrome >= 2 && coll.overlaps === 0, JSON.stringify(coll))
    await p6.touchscreen.tap(195, 420)
    await new Promise(r => setTimeout(r, 400))
    const tapScreen = await p6.evaluate(() => window.__grindTest.state().screen)
    ok('#3401 phone tap still preempts the search mid-attract', tapScreen === 'play', `screen=${tapScreen}`)
    await p6.close()

    console.log(out.join('\n'))
    console.log(out.every(l => l.startsWith('PASS')) ? 'DRIVE GREEN' : 'DRIVE RED')
    process.exitCode = out.every(l => l.startsWith('PASS')) ? 0 : 1
} finally {
    await browser.close()
}
