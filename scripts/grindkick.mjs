#!/usr/bin/env node
// grindkick — THE PURSE BUYS SPEED AND THE KICK GETS ITS CALL, PROVEN ON THE PAGE
// (#3941 slices 155 + 156). grindcheck pins the mapping headlessly; this drives
// the LIVE cabinet in two legs.
// LEG 1 (attract, NO KEYS AT ALL): ?style=12 origins the attract ladder on the
// DARE loop and the untouched page shows the hunt cash its purse — and the
// settle tick's roll BUYS the kick the byte bought. The wire grades what the
// wire can honestly show: the speed jump at the cash stands inside the family's
// band (≥ 1.0 m/s — BASE 1.2 minus the tick's own friction, ≤ CAP + 0.1 for a
// straddled downhill sample), the score still moves by the byte ALONE (read =
// commit — the kick is momentum, never money), and the roll never breaches the
// ceiling (MAXV 11.5 + sampler slack — the clamp lives in the physics, so the
// wire can never exceed it). The lobby also carries NO kick face by structure:
// the msg/flash channels mount inside the play gate alone.
// LEG 2 (play, THE DOM FACE — slice 156): the honest gap slice 155 left ("the
// kick is invisible on the cabinet beyond the sfx") is closed — a real tap
// starts a run, armTell seats the board on premium steel at a held balance, the
// ride settles and the paid `darekick:<k>` byte dresses BOTH tells on the SAME
// tick: the shout tail on the msg channel (`DAREDEVIL +N · KICK +k`) and the
// suffix on the green flash third (`+N · KICK +k · SRC`). The leg grades the
// DRESSING, not the mapping (grindcheck owns the mapping): the tail rides only
// a lit DAREDEVIL shout, the wire's raw msg stays pure (the cabinet dresses,
// the sim never hears), both channels speak the SAME number — the law-side gift
// of the wire's last spoken byte within a cent when the clamp cannot bite (the
// float straddle of the (sp+gift)−sp voice at a half-cent boundary is the only
// honest slack) — and the clock retires BOTH tells ~1.2 s after the cash while
// the shout itself is still lit (msgT 1.6 s): the tail-off window is the timer's
// proof. Advisory: only the CI `static` job blocks merges.
// Run: npm run grindkick (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?style=12`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindkick')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// ── LEG 1 — the attract hunt buys the speed (slice 155's leg, unchanged) ──
// the 16 ms sampler rides the WHOLE hunt: the wire's purse (dare), the roll
// (speed — the stateOf wire carries it rounded to 2dp), the score and the
// wreck flag. Waits are world-state conditions, never setTimeout.
await page.evaluate(() => {
    window.__kp = []
    window.__ki = setInterval(() => {
        const s = window.__grindTest.state()
        if (s) window.__kp.push({ d: s.dare || 0, sp: s.speed || 0, sc: s.score, wk: s.wreck })
    }, 16)
})

// the cash: the wire's purse dies (>0 → 0) exactly when the feet pay.
let settled = false
try {
    await page.waitForFunction(() => {
        const p = window.__kp
        return p.some((q) => q.d > 0) && p.some((q, i) => i > 0 && p[i - 1].d > 0 && q.d === 0)
    }, { timeout: 60000 })
    settled = true
} catch { /* report through samples */ }
await page.waitForTimeout(3000)   // the ride-out keeps rolling — sample it too
const out = await page.evaluate(() => { clearInterval(window.__ki); return window.__kp })

{
    const armedS = out.filter((p) => p.d > 0)
    const lastW = armedS.length ? armedS[armedS.length - 1].d : 0
    const cashI = out.findIndex((p, i) => i > 0 && out[i - 1].d > 0 && p.d === 0)
    const payTick = cashI > 0 ? out[cashI] : null
    const spJump = payTick ? Math.round((payTick.sp - out[cashI - 1].sp) * 100) / 100 : 0
    const scJump = payTick ? payTick.sc - out[cashI - 1].sc : 0
    // the kick band: BASE 1.2 minus the cash tick's friction (measured 1.81–1.94
    // on the sim's own wire; the band keeps slack for a sampler straddling two
    // ticks) below, the CAP's word plus a downhill straddle's slack above.
    const bandOk = spJump >= 1.0 && spJump <= 2.6
    r.check(`the LIVE hunt's cash buys the roll — the board cashes the purse on its own (no keys): ${armedS.length} armed wire samples, the settle tick paying the byte into the score (read = commit — +${scJump} for a wire purse of ${lastW}, the kick is momentum, never money) AND the SAME tick's roll standing inside the kick's band (+${spJump} m/s; ≥ 1.0 = BASE 1.2 minus the tick's friction, ≤ CAP + 0.1 = the family's safety word with straddle slack)`,
        settled && armedS.length > 200 && payTick && scJump === lastW && lastW > 0 && bandOk,
        `armed=${armedS.length} lastW=${lastW} scJump=${scJump} spJump=${spJump} bandOk=${bandOk} settled=${settled}`)
}

{
    const cashI = out.findIndex((p, i) => i > 0 && out[i - 1].d > 0 && p.d === 0)
    const tail = cashI >= 0 ? out.slice(cashI) : []
    const maxSp = tail.length ? Math.max(...tail.map((p) => p.sp)) : 0
    const wrecked = tail.some((p) => p.wk > 0.5)
    r.check('the kicked roll never breaches the ceiling — across every post-cash sample the wire\'s speed stays at or below MAXV 11.5 + sampler slack (the clamp lives in the physics — the kick adds to the roll, never past the ceiling), the board keeps riding (no wreck in the tail)',
        tail.length > 30 && maxSp <= 11.51 && !wrecked,
        `tail=${tail.length} maxSp=${maxSp} wrecked=${wrecked}`)
}

// slice 156's structural proof on the SAME untouched page: the kick's home
// channels mount inside the play gate alone — the attract lobby carries no
// msg/flash element at all, so the lobby stays clean by structure (the arm
// needs no screen gate of its own; the mount IS the gate).
{
    const lobby = await page.evaluate(() => ({
        screen: window.__grindTest.state().screen,
        msg: !!document.querySelector('[data-q="msg"]'),
        flash: !!document.querySelector('[data-q="flash"]'),
    }))
    r.check('the attract lobby carries no kick face by structure (#3941 slice 156) — on the untouched ?style=12 page the msg and flash channels are NOT MOUNTED (the play gate owns them alone), so the shout tail and the flash suffix cannot bleed into the lobby no matter what the wire pays',
        lobby.screen !== 'play' && !lobby.msg && !lobby.flash,
        `screen=${lobby.screen} msg=${lobby.msg} flash=${lobby.flash}`)
}

// ── LEG 2 — THE DOM FACE: the paid byte dresses both tells (slice 156) ──
const page2 = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const errors2 = []
page2.on('pageerror', (e) => errors2.push(String(e)))
await page2.evaluate(() => window.localStorage.clear())
await page2.reload()
await page2.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page2.keyboard.press('Space')
await page2.waitForTimeout(700)
const playing = await page2.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' })
r.check('a real tap starts the run the kick face lives on (#3941 slice 156)', playing, `playing=${playing}`)

// seat the board on premium steel at a held balance (grinddare's hot seat):
// the wire arms, the ride settles, the feet pay — and the paid byte voices.
await page2.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 && !s.grinding }, { timeout: 20000 })
const armed = await page2.evaluate(() => window.__grindTest.armTell('deckedge', 0.9))
if (!armed) r.check('armTell(deckedge, 0.9) seated the live board', false, 'armTell refused')

// the sampler rides the cash AND the two windows after it: the wire's purse,
// the roll, the score, the RAW wire msg (state()), and the DRESSED DOM faces
// of both channels (msg tail + flash suffix), wall-stamped for the windows.
await page2.evaluate(() => {
    window.__kq = []
    window.__qi = setInterval(() => {
        const s = window.__grindTest.state()
        if (!s) return
        const m = document.querySelector('[data-q="msg"]')
        const f = document.querySelector('[data-q="flash"]')
        window.__kq.push({ d: s.dare || 0, sp: s.speed || 0, sc: s.score, msg: s.msg, dm: m ? m.textContent : null, df: f ? f.textContent : null, t: Date.now() })
    }, 16)
})

let settled2 = false
try {
    await page2.waitForFunction(() => {
        const p = window.__kq
        return p.some((q) => q.d > 0) && p.some((q, i) => i > 0 && p[i - 1].d > 0 && q.d === 0)
    }, { timeout: 45000 })
    settled2 = true
} catch { /* report through samples */ }
await page2.waitForTimeout(2600)   // ride past BOTH windows: tail-off + msgT expiry
const q2 = await page2.evaluate(() => { clearInterval(window.__qi); return window.__kq })

{
    // windows: the tail lives 1.2 s of SIM from the cash (the dare flash's own
    // breath), the shout 1.6 s — the sim rides real time here (fixed step,
    // catch-up, throttling off), so wall windows with generous margins grade
    // it: ON = [cash+60ms, cash+1080ms], OFF = [cash+1300ms, cash+1500ms]
    // (tail retired, shout still lit).
    const cashI = q2.findIndex((p, i) => i > 0 && q2[i - 1].d > 0 && p.d === 0)
    const preS = cashI > 0 ? q2.slice(0, cashI) : []
    const t0 = cashI > 0 ? q2[cashI].t : 0
    const onS = q2.filter((q) => q.t >= t0 + 60 && q.t <= t0 + 1080)
    const offS = q2.filter((q) => q.t >= t0 + 1300 && q.t <= t0 + 1500)
    const spPre = cashI > 0 ? q2[cashI - 1].sp : 0

    // the pre-cash silence: the tail is born from the byte alone — before the
    // feet pay, neither channel speaks a kick.
    const preQuiet = preS.length > 100 && !preS.some((q) => (q.dm || '').includes('KICK') || (q.df || '').includes('KICK'))

    // the ON window: both tells wear the byte's word.
    const tailS = onS.filter((q) => q.dm && q.dm.includes('KICK +') && /^DAREDEVIL/.test(q.dm))
    const flashS = onS.filter((q) => q.df && q.df.includes('KICK +'))
    const kickOf = (s) => { const m = s && (s.dm || s.df || '').match(/KICK \+(\d+\.\d{2})/); return m ? Number(m[1]) : null }
    const kickMsg = tailS.length ? kickOf(tailS[0]) : null
    const kickFlash = flashS.length ? kickOf(flashS[0]) : null
    // the dressing proof: the wire's RAW msg stays pure — the DOM face is the
    // raw voice + the tail verbatim (the cabinet dresses, the sim never hears).
    const dressed = tailS.length > 0 && tailS[0].msg && /^DAREDEVIL/.test(tailS[0].msg)
        && tailS[0].dm.startsWith(tailS[0].msg) && tailS[0].dm.slice(tailS[0].msg.length) === ` · KICK +${kickMsg.toFixed(2)}`

    // the number: the law-side gift of the wire's LAST spoken byte (the paid
    // byte — read = commit), constants hardcoded law-side as always. Unclamped
    // (pre-cash roll ≤ 8.5 → 8.5 + CAP 2.5 < MAXV 11.5): the number is the
    // gift's word within a cent — the (sp+gift)−sp voice's float straddle at a
    // half-cent boundary is the only honest slack (grindcheck pins the mapping
    // exact on the tested bytes). Clamped: the number never exceeds the gift.
    const armedS = q2.filter((p) => p.d > 0)
    const lastW = armedS.length ? armedS[armedS.length - 1].d : 0
    const gift = Math.min(2.5, 1.2 + lastW * 0.003)
    const unclamped = spPre <= 8.5
    const numOk = kickMsg !== null && kickMsg === kickFlash
        && (unclamped ? Math.abs(kickMsg - gift) <= 0.011 : kickMsg <= gift + 0.005)
        && kickMsg >= 1.0 && kickMsg <= 2.6

    r.check(`the paid byte dresses BOTH tells on the cabinet (#3941 slice 156) — the settle tick's DAREDEVIL shout grows its tail and the green flash third grows the SAME suffix (one byte, two voices, the SAME number on both: KICK +${kickMsg === null ? '?' : kickMsg.toFixed(2)}; the wire's raw msg stays pure "${tailS.length ? tailS[0].msg : '?'}" and the DOM face is that voice dressed verbatim — the cabinet dresses, the sim never hears), the number is the law-side gift of the wire's last spoken byte ${lastW} (min(2.5, 1.2 + ${lastW} × 0.003) = ${gift.toFixed(2)}${unclamped ? ', within a cent — the pre-cash roll ' + spPre + ' cannot reach the ceiling, so the clamp cannot shave' : ' — the clamp may shave, never overpay'}), and before the feet pay neither channel spoke a kick (${preS.length} silent samples)`,
        settled2 && onS.length > 30 && offS.length >= 5 && tailS.length > 0 && flashS.length > 0 && dressed && numOk && preQuiet,
        `on=${onS.length} off=${offS.length} tails=${tailS.length} flashes=${flashS.length} dressed=${dressed} lastW=${lastW} kick=${kickMsg}/${kickFlash} gift=${gift.toFixed(2)} spPre=${spPre} unclamped=${unclamped} preQuiet=${preQuiet} settled=${settled2}`)
}

{
    // the OFF window: the clock retires the tail ~1.2 s after the cash while
    // the shout itself is still lit (msgT 1.6 s) — the timer's proof.
    const cashI = q2.findIndex((p, i) => i > 0 && q2[i - 1].d > 0 && p.d === 0)
    const t0 = cashI > 0 ? q2[cashI].t : 0
    const offS = q2.filter((q) => q.t >= t0 + 1300 && q.t <= t0 + 1500)
    const kickGone = !offS.some((q) => (q.dm || '').includes('KICK +') || (q.df || '').includes('KICK +'))
    const shoutLit = offS.some((q) => q.msg && /^DAREDEVIL/.test(q.msg))
    // where the wire still carries the shout, the DOM face is the RAW voice —
    // dressed, but never tailed after the clock retires.
    const litPure = offS.filter((q) => q.msg && /^DAREDEVIL/.test(q.msg)).every((q) => q.dm === q.msg)
    r.check(`the clock retires the kick face while the shout is still lit (#3941 slice 156) — 1.3–1.5 s after the cash (the tail's 1.2 s breath is OVER, the shout's 1.6 s msgT is not), neither channel wears a KICK suffix on any sample${shoutLit ? ' — and the wire still carries the DAREDEVIL shout through the window, its DOM face back to the RAW voice (the tail upgraded the shout verbatim; the retirement strips it verbatim)' : ''} (${offS.length} samples, ${offS.filter((q) => q.msg && /^DAREDEVIL/.test(q.msg)).length} with the shout still lit)`,
        offS.length >= 5 && kickGone && litPure,
        `off=${offS.length} kickGone=${kickGone} shoutLit=${shoutLit} litPure=${litPure}`)
}

r.check('the live pages threw no errors across the attract hunt and the kicked DOM-face ride', errors.length === 0 && errors2.length === 0, errors.concat(errors2).slice(0, 3).join(' | '))

r.exit(browser)