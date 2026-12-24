// #4583 stage C leg — the LEASE truth on the live page (slice 80):
// the three leases card their word, and FOOT's chip honestly lights
// K moved because home slid down the lip row while FOOT keeps the point.
// #5697 ladder leg — the browser proof where the sim proof already is
// (grindcheck's #3941 blocks): every rung replays the lobby with REAL keys —
// ArrowUp selection from a FRESH shelf, the real Space drop-in — wears its
// own chip face, then closes the tour through the REAL gate.
// #8321 — the gate is gone: the lobby is ONE tier (no hub, no park hop, no
// ESC round trip), every card rides a fresh shelf, and the grid is the
// phone's picker. The ladder leg therefore seeds NOTHING — a fresh shelf
// climbs to every rung exactly like a crowned one — and the legs below
// prove the tap-driven grid (card tap → seat, mode chip → drop-in, canvas
// tap → the seat's card) on both a phone viewport and the desktop.
// Rungs 2-6's last gate is a counter or a flag: the teleport seeds the run
// at chal=2 and the real chalCheck closes the open gate on the next tick
// (slice 169's proof pattern). Rung 1's ROOF MEGA is a landing-context gate
// (OBJ_CTX — and the teleport forces air off), so its launch rides the
// resume wire: a snapshot re-stamped to the grindcheck SK roof-deck launch
// (vy 7.3 → apex ≈2.7 m over MEGA_RISE 1.90). The landing is real physics;
// the gate closes on the real end-of-land chalCheck, like every other rung.
// One-off stage verification (the standing laws live in grindcheck).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
// #9768 — the roster reads the LIVE registry (#9607's law: the check counts
// what the cabinet counts). The ladder legs ride the RUNGS seed table behind
// its table-vs-registry guard; the lease's movers read the park's own pure
// seed math (the chip's truth IS leaseMoversAt — grindcheck WORDS71 pins the
// table itself, this leg pins the chip's wiring to it).
import { STAGES, PARKS, LADDER, numWord } from '../src/games/GrindCity/levels.js'
import { leaseMoversAt, YARDS_SEAT, groundHeightAt } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindstagesc')

// #9768 — the movers are the park's pure seed math, read live (#9607's
// law): the seed-2 row's hardcoded pattern was stale the day the park table
// moved FOOT's letters (leaseMoversAt's own comment tells that story) — a
// mirror of a mirror. The chip's wiring to the math is what this leg pins;
// grindcheck WORDS71 pins the table.
const CASES = [
    { seed: 3, tag: 'THE DRAIN', line: 'S DRAIN · K LIP · A LAND · T FLOOR · E DOOR', movers: leaseMoversAt(3) },
    { seed: 1, tag: 'THE TIP', line: 'S TIP · K LAND · A FLOOR · T RAIL · E DOOR', movers: leaseMoversAt(1) },
    { seed: 2, tag: 'THE FOOT', line: 'S FOOT · K LIP · A LAND · T FLOOR · E DOOR', movers: leaseMoversAt(2) },
]

for (const c of CASES) {
    const page = await openGame(browser, { url: `${BASE}?seed=${c.seed}`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // REAL key to start (tap-to-start law: any key on attract)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 15000 })
    // the card reveals on the world clock — wait for all five words
    let spell = null
    try {
        spell = await page.waitForFunction(() => {
            const s = window.__grindTest.leaseSpell()
            return s && s.n >= 5 ? s : null
        }, null, { timeout: 20000 }).then((h) => h.jsonValue())
    } catch { spell = null }
    r.check(`seed ${c.seed}: the spell completes five words on the card clock`, !!spell, JSON.stringify(spell))
    r.check(`seed ${c.seed}: the chip's movers tell the slice-80 truth`,
        !!spell && JSON.stringify(spell.movers) === JSON.stringify(c.movers),
        `got ${JSON.stringify(spell && spell.movers)} want ${JSON.stringify(c.movers)}`)
    const dom = await page.evaluate(() => ({
        tag: document.querySelector('[data-q="lease-tag"]')?.textContent || '',
        line: document.querySelector('[data-q="lease-line"]')?.textContent || '',
    }))
    r.check(`seed ${c.seed}: the card names ${c.tag}`, dom.tag === c.tag, `tag="${dom.tag}"`)
    r.check(`seed ${c.seed}: the card line reads the lease`, dom.line === c.line, `line="${dom.line}"`)
    r.check(`seed ${c.seed}: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

// ── #5697 the LADDER leg — every rung, real keys, real gates ────────────────
// #8321: the shelf is seeded NOTHING — a fresh shelf is the proof. The lobby
// is one tier: ArrowUp ×n climbs the whole ring to the rung (the seat starts
// at card 1), Space is the real drop-in; the chip and the lobby line are read
// from the DOM; the crown closes through the sim's own gate law; the shelf
// write is read back (the store still RECORDS the crown — it gates nothing).
// The resume wire's launch shapes (the snapshot wire's own law: a mid-launch
// pack IS a paused-then-resumed run) — the landing-context gates can't ride
// the teleport, which cannot carry air. Rung 1's ROOF MEGA: the roof-deck
// launch (vy 7.3 → apex ≈2.7 m over MEGA_RISE 1.90). Rung 8's CANAL FLIGHT
// (#8095, gapAir — grindcheck's SK gapAir driver shape): BIG AIR + GAP on
// the same landing, y = parkHeight(0, 2.4) + 0.2 — the proven launch over
// the trench (GAP z 4..10.5, the flight lands past it). Rung 9's DOCK STEEL
// TWICE (#8219) is the grab2 counter gate — the same seed shape rung 3 rides.
const LAUNCH_ROOF = { x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, airVXZ: 10, air: true, vy: 7.3, launchY: 0, airTop: 0, airTrick: { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 } }
const LAUNCH_GAP = { x: 0, z: 2.4, y: 0.3500493867804704, heading: Math.PI / 2, speed: 11, airVXZ: 11, air: true, vy: 6.6, launchY: 0.3500493867804704, airTop: 0.3500493867804704, airTrick: { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 } }
// #10858 — the YARDS re-cut, derived from the park's own exports (the #9234
// re-cut law: re-derive, don't retune feel). The #9768 fromSeat wire rode
// wherever the drop-in ROLL left the rider at snapshot time — measured: the
// seat-pop off stack A1 (5.2 m) rolls into the A2/A3 cross-lane within seconds
// (FLAT COAST: zero drag), and the wire caught it at z −26.28 on A2's top
// (clears) or z −23.76 mid-fall in the gap (the boundary land fires at rise
// ≈0.19 < BIG_RISE — amp null, the gate never closes: #10858's five failures).
// The re-cut launches from the SEAT itself: x/z from YARDS_SEAT, y from the
// park's own groundHeightAt (5.2 — the stack tops are terrain), the drop-in's
// own heading (+z, sim.js DROPIN_OF), vy derived for a measured rise over
// MEGA_RISE 1.90: 7.3 → rise 1.95 (margin 0.05 — too thin for a pinned
// law); 7.8 → rise 2.23 (margin 0.33), landing on A3's edge band or the gap
// floor — rise is airTop − launchY, surface-independent, so ±0.1 m landing
// drift cannot demote the tier.
const LAUNCH_YARDS = { x: YARDS_SEAT.x, z: YARDS_SEAT.z, y: groundHeightAt(YARDS_SEAT.x, YARDS_SEAT.z), heading: Math.PI / 2, speed: 10, airVXZ: 10, air: true, vy: 7.8, launchY: groundHeightAt(YARDS_SEAT.x, YARDS_SEAT.z), airTop: groundHeightAt(YARDS_SEAT.x, YARDS_SEAT.z), airTrick: { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 } }
const RUNGS = [
    { n: 0, name: 'DOWNTOWN PLAZA', short: 'PLAZA', wire: true, launch: LAUNCH_ROOF },   // roofMega — the resume wire carries the launch
    { n: 1, name: 'SUNSET BASIN', short: 'BASIN', seed: { chal: 2, railGrabCnt: 1 } },              // HOLD THE LINE · RAIL GRAB
    { n: 2, name: 'MIDNIGHT MEGA', short: 'MEGA', seed: { chal: 2, megaCnt: 2 } },                  // DOUBLE DECKER · MEGA ×2
    { n: 3, name: 'RUSH HOUR', short: 'RUSH', seed: { chal: 2, railGrabCnt: 2 } },                  // GRAB ×2
    { n: 4, name: 'OVERTIME', short: 'OVERTIME', seed: { chal: 2, megaCnt: 3 } },                   // TRIPLE DECKER · MEGA ×3
    { n: 5, name: 'THE FINAL CARD', short: 'CARD', seed: { chal: 2, spotDone: true } },             // THE SENTENCE · SPOT LINE — PLAZA's capstone
    { n: 6, name: 'THE DOCKS LINE', short: 'DOCKS', seed: { chal: 2, specialCount: 2 } },            // SODIUM NIGHT · SPELL ×2 — the EAST branch's first card (#7814); the branch deepened twice and the crown moved on (#8095, #8219)
    { n: 7, name: 'THE ROOF LINE', short: 'ROOFS', wire: true, launch: LAUNCH_GAP },                // THE CANAL FLIGHT · BIG AIR — the EAST branch's second card (#8095); the gap gate is a landing-context gate, the launch rides the resume wire
    { n: 8, name: 'THE BOWL LINE', short: 'BOWL', seed: { chal: 2, railGrabCnt: 2 } },               // DOCK STEEL TWICE · GRAB ×2 — the EAST branch's third card and crown (#8219); the grab2 counter gate, the same seed shape rung 3 rides
    { n: 9, name: 'THE QUARRY LINE', short: 'QUARRY', seed: { chal: 2, railGrabCnt: 2 } },               // OLD STEEL TWICE · GRAB ×2 — THE QUARRY (#7770), the ladder's new end and the quarry branch's capstone; the grab2 counter gate closes the tour               // DOCK STEEL TWICE · GRAB ×2 — the EAST branch's third card and crown (#8219); the grab2 counter gate, the same seed shape rung 3 rides
    { n: 10, name: 'THE COMMONS LINE', short: 'COMMONS', seed: { chal: 2, railGrabCnt: 2 } },             // K4 LAW — same grammar, the green's ground (#8727): the commons branch's capstone; the grab2 counter gate closes the tour
    // #9768 — the table extends to the registry's end: the LOT, TERMINAL and
    // YARDS branches (#9761's scout found the lobby gap ON these parks' cards).
    // LOT's capstone gate is grab2 — the counter shape rung 4 rides. TERMINAL's
    // and YARDS's are roofMega — a LANDING-CONTEXT gate (OBJ_CTX), so the tour
    // rides the resume wire like rung 1. TERMINAL keeps #9768's fromSeat (its
    // seat is flat ground — the rider stays put); YARDS re-cut at #10858: its
    // seat is a 5.2 m stack top the drop-in rolls off within seconds, so the
    // wire launches from the seat itself, derived from YARDS_SEAT +
    // groundHeightAt (see LAUNCH_YARDS).
    { n: 11, name: 'THE LOT LINE', short: 'LOT', seed: { chal: 2, railGrabCnt: 2 } },                     // THE LONG RIDE WEST · GRAB ×2 — the LOT branch's card and capstone; the grab2 counter gate, the same shape rung 4 rides
    { n: 12, name: 'THE TERMINAL LINE', short: 'TERMINAL', wire: true, fromSeat: true, launch: LAUNCH_ROOF }, // THE SHAFT ANSWERS · MEGA AIR — landing-context gate; rung 1's launch shape from the terminal's seat
    { n: 13, name: 'THE YARDS LINE', short: 'YARDS', wire: true, launch: LAUNCH_YARDS },                 // THE STACKS ANSWER · MEGA AIR — landing-context gate; the seat-stack pop re-cut at #10858 (LAUNCH_YARDS — derived, not fromSeat)
]

// #9768 — the seed table and the registry must agree: the walk reads RUNGS,
// the cabinet reads STAGES (#9607's law). A divergence is a stale table, not
// a new world — the table extends with the registry or the check stops here.
if (RUNGS.length !== STAGES.length) throw new Error(`grindstagesc: RUNGS table has ${RUNGS.length} rungs, the registry has ${STAGES.length} — extend the table (#9607)`)

// #9768 — the branch read is derived from the LIVE registry, never a stale
// table (#9607's law): a rung's park line is the lobby's own grammar over
// LADDER + PARKS. The ladder legs assert this string; the grid legs read the
// same registry the cabinet renders.
const parkLine = (n) => {
    const br = LADDER.find((b) => b.cards.includes(n))
    if (!br) return ''
    const park = PARKS.find((p) => p.id === br.park)
    const cards = br.cards.length
    return `${park ? park.name : br.park} · BRANCH ${br.branch + 1} OF ${LADDER.length} · ${cards} ${cards === 1 ? 'CARD' : 'CARDS'}`
}
for (const g of RUNGS) g.park = parkLine(g.n)

const waitOr = async (page, fn, arg, timeout) => {
    try { return await page.waitForFunction(fn, arg, { timeout }).then((h) => h.jsonValue()) } catch { return null }
}

for (const g of RUNGS) {
    const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    // #8321 — a FRESH shelf for every rung: the gate is gone, so the climb
    // needs no crown behind it. Clear, reload, climb the ring with real keys.
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    for (let i = 0; i < g.n; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(40) }
    // the lobby line names the rung — and every capstone wears the crown's
    // face (#7814: branch-aware, not just the last index — #8095: the EAST
    // branch's crown rides its LAST card, so rung 7's lobby line is a plain
    // rung now); the branch read names the park the selection rides (#8321:
    // no ESC PARKS suffix — the hub tier is gone)
    const lobby = await page.evaluate(() => ({
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
        final: document.querySelector('[data-q="stage-final"]')?.textContent || '',
        park: document.querySelector('[data-q="stage-park"]')?.textContent || '',
    }))
    r.check(`rung ${g.n + 1}: the lobby line names the rung`,
        lobby.line.includes(`STAGE ${g.n + 1}/${STAGES.length} · ${g.name}`), `"${lobby.line}"`)
    r.check(`rung ${g.n + 1}: the lobby reads the branch the card rides`,
        lobby.park === g.park, `"${lobby.park}" want "${g.park}"`)
    // #9768 — the crown reads off the registry, never a hardcoded rung list
    // (#9607's law): the capstone seats (STAGES' own flag, which agrees with
    // LADDER) wear the crown's face in the detail line; every plain rung's
    // line wears none (#8219 — the crown rides the branch's LAST card).
    const cap = STAGES[g.n].capstone || g.n === STAGES.length - 1
    if (cap) {
        r.check(`rung ${g.n + 1}: the lobby line wears the crown (#5697 + #7814 — a capstone reads as picking THE moment)`,
            lobby.final.includes('👑') && lobby.final.includes(g.name), `"${lobby.final}"`)
    } else {
        r.check(`rung ${g.n + 1}: the lobby line wears no crown (#8219 — the branch's crown moved to its last card)`,
            lobby.final === '', `"${lobby.final}"`)
    }
    await page.keyboard.press('Space')
    const dropped = await waitOr(page, () => window.__grindTest.state().screen === 'play', null, 15000)
    r.check(`rung ${g.n + 1}: Space drops into the picked rung`, dropped === true, `screen=${dropped}`)
    if (dropped !== true) { await page.close(); continue }
    const st = await page.evaluate(() => window.__grindTest.state())
    r.check(`rung ${g.n + 1}: the run rides the picked rung`, st.stage === g.n, `stage=${st.stage}`)
    // the in-play chip wears the rung's own name — the TOP rung (the ladder's
    // end) wears the 👑 in pure gold; the capstones and the branch's middle
    // cards keep plain-rung chips. #9768: the end is the registry's end — the
    // yards' card, rung 14 of 14 — and the denominator reads STAGES.length,
    // so the next park's card just extends the table.
    const chipWant = g.n === STAGES.length - 1
        ? `👑 STAGE ${g.n + 1}/${STAGES.length} · ${g.short}`
        : `STAGE ${g.n + 1}/${STAGES.length} · ${g.short}`
    const chipGot = await waitOr(page,
        (w) => { const el = document.querySelector('[data-q="stage-chip"]'); return (el?.textContent || '') === w ? el.textContent : null },
        chipWant, 5000)
    r.check(`rung ${g.n + 1}: the stage chip wears the rung's face`, chipGot === chipWant, `got "${chipGot}" want "${chipWant}"`)
    if (g.n === STAGES.length - 1) {
        const gold = await page.evaluate(() => getComputedStyle(document.querySelector('[data-q="stage-chip"]')).color)
        r.check(`rung ${g.n + 1}: the chip wears pure gold (#8219 — the ladder's end card no longer looks like a plain rung; #9768 — the end is the registry's end, the yards)`,
            gold === 'rgb(255, 215, 0)', gold)
    }
    // close the tour through the REAL gate
    let wire = null
    if (g.wire) {
        // The landing-context gates (rung 1's ROOF MEGA, rung 8's CANAL
        // FLIGHT) can't ride the teleport — it cannot carry air — so the
        // launch rides the resume wire (the snapshot wire's own law: a
        // mid-launch pack IS a paused-then-resumed run). The apex is real
        // physics; the gate closes on the real end-of-land chalCheck.
        wire = await page.evaluate(({ launch, fromSeat }) => {
            const p = window.__grindTest.snapshot()
            Object.assign(p.sim, {
                ...launch,
                // #9768 — fromSeat: the launch rides the park's OWN drop-in
                // seat (the run just dropped there) instead of the plaza's
                // calibrated spot; the amplitude base follows the seat's y.
                ...(fromSeat ? { x: p.sim.x, z: p.sim.z, y: p.sim.y, launchY: p.sim.y, airTop: p.sim.y } : {}),
                grind: null, stall: null, manual: null,
                specialT: 0, grindCd: 0, manualT: 0, chal: 2,
            })
            window.__grindTest.restore(p)
            const s = window.__grindTest.state()
            return { x: s.x, z: s.z, air: s.air, vy: s.vy }
        }, { launch: g.launch, fromSeat: !!g.fromSeat })
    } else {
        await page.evaluate((seed) => window.__grindTest.teleport(seed), g.seed)
    }
    const cleared = await waitOr(page, () => window.__grindTest.state().stageClear === true, null, 8000)
    r.check(`rung ${g.n + 1}: the real gate law crowns the tour`, cleared === true,
        `stageClear=${cleared}${wire ? ` wire=${JSON.stringify(wire)}` : ''}`)
    // the cleared chip turns green and drops the "/N" — the run's fact
    const chipCleared = g.n === STAGES.length - 1
        ? `👑 STAGE ${g.n + 1} ✓ ${g.short}`
        : `STAGE ${g.n + 1} ✓ ${g.short}`
    const chipDone = await waitOr(page,
        (w) => { const el = document.querySelector('[data-q="stage-chip"]'); return (el?.textContent || '') === w ? el.textContent : null },
        chipCleared, 5000)
    r.check(`rung ${g.n + 1}: the cleared chip tells the run's fact`, chipDone === chipCleared, `got "${chipDone}" want "${chipCleared}"`)
    // the ceremony's face (#5697) — the crown card answers the crown, live play only.
    // #8321 — the sub names the NEXT card (the unlock line is gone with the gate:
    // every card was open before the crown ever landed).
    const card = await waitOr(page, () => {
        const el = document.querySelector('[data-q="crown-card"]')
        if (!el || parseFloat(getComputedStyle(el).opacity) <= 0.5) return null
        return { title: el.querySelector('[data-q="crown-title"]')?.textContent || '', sub: el.querySelector('[data-q="crown-sub"]')?.textContent || '' }
    }, null, 5000)
    const titleWant = g.n === STAGES.length - 1 ? '★ THE PARK IS YOURS ★' : `RUNG ${g.n + 1} CLEARED — ${g.name} ✓`
    r.check(`rung ${g.n + 1}: the crown card names the crown (#5697)`,
        !!card && card.title === titleWant, card ? `"${card.title}"` : '(no card)')
    const subWant = g.n === STAGES.length - 1 ? 'EVERY RUNG CROWNED · THE LADDER IS YOURS' : `${g.short} TOUR · ${RUNGS[g.n + 1].name} NEXT`
    r.check(`rung ${g.n + 1}: the ceremony speaks the next card (#8321 — NEXT, not UNLOCKED)`,
        !!card && card.sub === subWant, card ? `"${card.sub}"` : '(no card)')
    // the shelf remembers: the crown still records (it gates nothing now);
    // the ladder's end stamps done
    const store = await page.evaluate(() => {
        try { return JSON.parse(window.localStorage.getItem('grindcity.stages.v1')) } catch { return null }
    })
    r.check(`rung ${g.n + 1}: the shelf remembers the climb`,
        !!store && store.v === 1 && store.unlocked === Math.min(g.n + 1, STAGES.length - 1) && store.done === (g.n === STAGES.length - 1),
        JSON.stringify(store))
    r.check(`rung ${g.n + 1}: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

// ── #8321 — the ungated select: one tier, every card, no hub anywhere ───────
// The fresh shelf IS the proof: the grid shows every card of the registry
// with the capstones' crowns, ESC opens nothing (the select is the first
// tier — the pre-#7814 fresh-shelf behavior, for everyone now), ArrowUp ×(N−1)
// climbs from card 1 to the ladder's end, the ring wraps, and Space drops
// into the last card with no crown ever landing. (#9768 — the counts read
// the registry; the ladder legs above ride the seed table behind its
// table-vs-registry guard.)
{
    const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    const grid = await page.evaluate(() => ({
        rows: [...document.querySelectorAll('[data-q="stage-row"]')].map((el) => ({
            text: el.textContent || '', gold: el.className.includes('border-[#ffd35e]'),
        })),
        hub: !!document.querySelector('[data-q="park-select"]'),
        hint: document.querySelector('[data-q="stage-grid-hint"]')?.textContent || '',
    }))
    const caps = LADDER.map((b) => b.capstone)
    r.check('#9768: the fresh shelf shows every card of the registry, none locked',
        grid.rows.length === STAGES.length && grid.rows.every((x) => x.text.trim() !== '' && !/LOCKED/.test(x.text)),
        JSON.stringify(grid.rows.map((x) => x.text)))
    r.check('#9768: the grid wears the branch crowns off LADDER (every capstone, never hardcoded)',
        grid.rows.filter((x) => x.text.includes('👑')).length === caps.length
        && grid.rows.every((x, i) => x.text.includes('👑') === caps.includes(i)),
        JSON.stringify(grid.rows.map((x) => x.text)))
    r.check('#8321: the seat card fills gold, the rest stay plain',
        grid.rows[0].gold && grid.rows.slice(1).every((x) => !x.gold),
        JSON.stringify(grid.rows.map((x) => x.gold)))
    r.check('#8321: the hub tier is gone — no park-select anywhere (#8321)', !grid.hub, `hub=${grid.hub}`)
    r.check('#9768: the grid hint counts the registry, not a stale table',
        grid.hint === `${numWord(STAGES.length)} CARDS · ${numWord(PARKS.length)} PARKS — TAP A CARD TO PICK IT`, `"${grid.hint}"`)
    // #9768 — the slice's verdict: every card wears its park's FACE and its
    // name BEFORE selection. The faces hash: identical within a park (one
    // face per park — the byte-identical law), distinct across parks (the
    // sameness test, at thumbnail size).
    const faces = await page.evaluate(() => [...document.querySelectorAll('[data-q="stage-row"]')].map((row) => ({
        face: row.querySelector('[data-q="stage-face"]')?.toDataURL() || '',
        name: row.querySelector('[data-q="stage-name"]')?.textContent || '',
    })))
    r.check('#9768: every card shows its face before selection',
        faces.length === STAGES.length && faces.every((f) => f.face.startsWith('data:image/png') && f.face.length > 500),
        `painted=${faces.filter((f) => f.face.length > 500).length}/${faces.length}`)
    r.check('#9768: every card names its stage up front',
        faces.length === STAGES.length && faces.every((f, i) => f.name === STAGES[i].short || f.name === `👑 ${STAGES[i].short}`),
        JSON.stringify(faces.map((f) => f.name)))
    const byPark = new Map()
    let withinPark = true
    for (let i = 0; i < STAGES.length; i++) {
        const p = STAGES[i].park
        if (byPark.has(p)) { if (byPark.get(p) !== faces[i].face) withinPark = false } else byPark.set(p, faces[i].face)
    }
    const distinct = new Set(byPark.values()).size
    r.check('#9768: the faces are distinct per park — one face per park, no two parks alike',
        withinPark && distinct === byPark.size && byPark.size === new Set(STAGES.map((s) => s.park)).size,
        `parks=${byPark.size} distinct=${distinct} withinPark=${withinPark}`)
    // ESC in the attract answers nothing — the select IS the first tier
    await page.keyboard.press('Escape'); await page.waitForTimeout(80)
    const esc = await page.evaluate(() => ({
        hub: !!document.querySelector('[data-q="park-select"]'),
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
    }))
    r.check('#8321: ESC in the attract opens no hub (#8321 — one tier, no round trip)',
        !esc.hub && esc.line.includes(`STAGE 1/${STAGES.length} · ${STAGES[0].name}`), JSON.stringify(esc))
    // ArrowUp ×(N−1) climbs the whole ring from a fresh shelf — no crown needed
    const last = STAGES.length - 1
    for (let i = 0; i < last; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(40) }
    const top = await page.evaluate(() => ({
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
        final: document.querySelector('[data-q="stage-final"]')?.textContent || '',
        park: document.querySelector('[data-q="stage-park"]')?.textContent || '',
        gold: [...document.querySelectorAll('[data-q="stage-row"]')].map((el) => el.className.includes('border-[#ffd35e]')),
    }))
    r.check('#9768: a fresh shelf climbs to the ladder\u2019s end (ArrowUp ×13, no crown behind it)',
        top.line.includes(`STAGE ${STAGES.length}/${STAGES.length} · ${STAGES[last].name}`) && top.final.includes('👑') && top.final.includes(STAGES[last].name),
        JSON.stringify(top))
    r.check('#9768: the climb reads the branch it rides',
        top.park === parkLine(last), `"${top.park}" want "${parkLine(last)}"`)
    r.check('#9768: the seat fills the last card and only the last',
        top.gold[last] === true && top.gold.slice(0, last).every((x) => !x), JSON.stringify(top.gold))
    // the ring wraps — ArrowUp past the crown lands on card 1
    await page.keyboard.press('ArrowUp'); await page.waitForTimeout(40)
    const wrap = await page.evaluate(() => document.querySelector('[data-q="stage-select"]')?.textContent || '')
    r.check('#9768: the ring wraps — ArrowUp past the crown lands on STAGE 1/N',
        wrap.includes(`STAGE 1/${STAGES.length} · ${STAGES[0].name}`), `"${wrap}"`)
    // …and Space drops into the last card from the fresh shelf: the issue's
    // own ask, end to end, with nothing crowned
    for (let i = 0; i < last; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(40) }
    await page.keyboard.press('Space')
    const ungated = await waitOr(page, () => {
        const s = window.__grindTest.state()
        return s.screen === 'play' ? { stage: s.stage } : null
    }, null, 15000)
    r.check('#8321: Space drops into the last card from a fresh shelf (the gate is gone)',
        !!ungated && ungated.stage === last, JSON.stringify(ungated))
    r.check('#8321: the ungated select leg: zero page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

// ── #8321 — the phone's picker: tap a card, tap the mode chip, ride ─────────
// The grid is the phone's answer to "I don't know if I can jump to other
// levels": every card is a real <button> (App's tapStart skips button
// targets — no synthetic Space ever follows a card tap), the mode chips are
// the drop-in, and the canvas tap still rides the seat's card (#6001's guard
// swallows the synthetic follow-up).
{
    const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400, viewport: { width: 390, height: 780 }, touch: true, dsf: 1 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    const tapAt = async (handle) => {
        const box = await handle.boundingBox()
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
        await page.waitForTimeout(150)
    }
    // #8341 (#8329) REMOVED the first-run controls card: on a phone the fresh
    // first run meets the grid directly — the picker is the first thing the
    // finger meets. (The old #8296 sheet and its tap law are gone with it.)
    const sheet = await page.$('[data-controls-card]')
    r.check('#8321 phone: the first-run controls card is gone (#8341 — the lobby meets the grid directly)', !sheet, 'a controls card rode the fresh first run')
    const gridLive = await page.evaluate(() => ({
        rows: document.querySelectorAll('[data-q="stage-row"]').length,
        faces: document.querySelectorAll('[data-q="stage-face"]').length,
    }))
    r.check('#9768 phone: the grid is live on the fresh first run — no sheet in the way, every face painted',
        gridLive.rows === STAGES.length && gridLive.faces === STAGES.length, JSON.stringify(gridLive))
    // tap the sixth card — PLAZA's capstone — the seat follows the finger
    const cards = await page.$$('[data-q="stage-row"]')
    await tapAt(cards[5])
    const picked = await page.evaluate(() => ({
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
        final: document.querySelector('[data-q="stage-final"]')?.textContent || '',
        gold: [...document.querySelectorAll('[data-q="stage-row"]')].map((el) => el.className.includes('border-[#ffd35e]')),
    }))
    r.check('#8321 phone: tapping a card picks it (the seat follows the finger)',
        picked.line.includes(`STAGE 6/${STAGES.length} · ${STAGES[5].name}`) && picked.final.includes('👑')
        && picked.gold[5] === true && picked.gold.filter(Boolean).length === 1,
        JSON.stringify(picked))
    // tap FREE SKATE — the drop-in rides the tapped card, in free mode
    await tapAt(await page.$('[data-q="mode-free"]'))
    const freeDrop = await waitOr(page, () => {
        const s = window.__grindTest.state()
        return s.screen === 'play' ? { stage: s.stage, mode: s.mode } : null
    }, null, 15000)
    r.check('#8321 phone: FREE SKATE drops into the tapped card, in free mode',
        !!freeDrop && freeDrop.stage === 5 && freeDrop.mode === 'free', JSON.stringify(freeDrop))
    // back to the lobby: reload (reset() drops into PLAY — the reload is the
    // way home), tap card 3, tap RUN — run mode, card 3
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // #8341 — nothing to remember, nothing to nag: the reload meets the grid
    // directly, exactly like the first run
    const sheet2 = await page.evaluate(() => !!document.querySelector('[data-controls-card]'))
    r.check('#8321 phone: the reload keeps the lobby clean (#8341 — no card, nothing to nag)', !sheet2, 'a controls card came back on reload')
    const cards2 = await page.$$('[data-q="stage-row"]')
    await tapAt(cards2[2])
    await tapAt(await page.$('[data-q="mode-run"]'))
    const runDrop = await waitOr(page, () => {
        const s = window.__grindTest.state()
        return s.screen === 'play' ? { stage: s.stage, mode: s.mode } : null
    }, null, 15000)
    r.check('#8321 phone: RUN rides the tapped card, in run mode',
        !!runDrop && runDrop.stage === 2 && runDrop.mode === 'run', JSON.stringify(runDrop))
    r.check('#8321 phone: zero page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

// ── #8321 — the canvas tap: the tap-through path still rides the seat ───────
// Desktop viewport, so the plate's flanks are open board: a tap there is a
// canvas tap. The seat was picked by a card tap; the canvas tap drops into
// it, and #6001's guard swallows App's synthetic follow-up Space.
{
    const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    const cards = await page.$$('[data-q="stage-row"]')
    const box = await cards[3].boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)   // pick card 4
    await page.waitForTimeout(150)
    const seat = await page.evaluate(() => document.querySelector('[data-q="stage-select"]')?.textContent || '')
    r.check('#8321: a card click picks the card on desktop too', seat.includes(`STAGE 4/${STAGES.length} · ${STAGES[3].name}`), `"${seat}"`)
    await page.mouse.click(60, 380)   // open board, left of the plate — a canvas tap
    const canvasDrop = await waitOr(page, () => {
        const s = window.__grindTest.state()
        return s.screen === 'play' ? { stage: s.stage } : null
    }, null, 8000)
    r.check('#8321: the canvas tap drops into the seat\'s card (#6001 — one tap, one drop-in)',
        !!canvasDrop && canvasDrop.stage === 3, JSON.stringify(canvasDrop))
    r.check('#8321: the canvas-tap leg: zero page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

r.exit(browser)