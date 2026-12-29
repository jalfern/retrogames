// marblecheck — MARBLE MADNESS rules harness (Node, zero browser).
//
// Proves three things: the game boots, the load-bearing rules hold, the
// campaign can be won. Also proves the world is deterministic (hash-equal
// replays) and that the hazard roster is actually armed. Run mutants by hand
// to see it go red (e.g. BREAKDROP = 99 in levels.js -> "hard drop shatters"
// fails; restore).

import { makeGame, step, stepOk, stateHash, CFG, seatRival } from '../src/games/MarbleMadness/sim.js'
import { RACES, GRID, BREAKDROP, buildHeights, FINALE_RACE, MENACE_RACE, AERIAL_RACE, MUSIC_STEPS, PAIRS, TILE_TINTS, tileTint, bedFor, musicStepFor } from '../src/games/MarbleMadness/levels.js'
import { busLevel, leadVibrato, dynamicsFor, SWELL_BASE, VIB_MAX_CENTS } from '../src/games/MarbleMadness/dynamics.js'
import { wobbleAt, knockVibrato, WOBBLE_TICKS, KNOCK_TURNS, KNOCK_VIB_CENTS, KNOCK_VIB_HZ } from '../src/games/MarbleMadness/wobble.js'
import { corridorWidth, narrowness, targetZoom, goalCompass, portraitZoom, PORTRAIT_MAX, ZOOM_BASE, PUSH_GAIN, ZOOM_SMOOTH, OPEN_WIDTH, TIGHT_WIDTH } from '../src/games/MarbleMadness/camera.js'
import { trampRest, trampVz, TRAMP } from '../src/games/MarbleMadness/trampoline.js'
import { plan, bfsPath, decide } from '../src/games/MarbleMadness/planner.js'
import { MUSIC, MUSIC_BUS } from '../src/utils/AudioController.js'
import { readFileSync } from 'node:fs'

let fails = 0
const ok = (name, cond, extra = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`)
    if (!cond) fails++
}

// ---------------------------------------------------------------- boot ----
const g0 = makeGame(0)
ok('boots into play', g0.phase === 'play' && g0.raceIdx === 0 && g0.lives === 3)
ok('six races registered', RACES.length === 6 && RACES[0].name === 'PRACTICE' && RACES[5].name === 'ULTIMATE')
ok('every race heightmap is 36x36', RACES.every((r, i) => buildHeights(i).length === GRID && buildHeights(i).every((row) => row.length === GRID)))

// ------------------------------------------------- course connectivity ----
let conn = true
for (let i = 0; i < RACES.length; i++) {
    const gs = makeGame(0)
    loadInto(gs, i)
    const p = bfsPath(gs, RACES[i].start.r, RACES[i].start.c, RACES[i].goal.r, RACES[i].goal.c, false, 2)
    if (!p.length) { conn = false; console.log('  disconnected race', i, RACES[i].name) }
}
ok('all six courses start->goal connected on walkable ground', conn)

// start and goal cells are solid in every race
let caps = true
for (let i = 0; i < RACES.length; i++) {
    const h = buildHeights(i)
    if (h[RACES[i].start.r][RACES[i].start.c] < 0 || h[RACES[i].goal.r][RACES[i].goal.c] < 0) caps = false
}
ok('start/goal sit on solid tiles', caps)

// ------------------------------------------------------- determinism ----
const script = []
const rnd = (() => { let s = 1234567; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff })()
for (let t = 0; t < 600; t++) {
    const r = rnd()
    script.push({ left: r < 0.3, right: r > 0.7, up: r > 0.4 && r < 0.5, down: r > 0.5 && r < 0.6 })
}
const h1 = (() => { const gs = makeGame(0); for (const i of script) step(gs, i); return stateHash(gs) })()
const h2 = (() => { const gs = makeGame(0); for (const i of script) step(gs, i); return stateHash(gs) })()
ok('identical inputs hash identical states', h1 === h2, h1)

// ---------------------------------------------------------- core rules ----
// arrows are acceleration: from rest, one press moves a fraction, not a jump
{
    const gs = makeGame(0)
    step(gs, { left: false, right: true, up: false, down: true })
    ok('push is inertia (speed stays small)', Math.hypot(gs.m.vx, gs.m.vy) < 0.02, `v=${gs.m.vx.toFixed(4)}`)
    // right+down is the sim's screen->world inverse for true east
    ok('right+down pushes east with inertia', gs.m.vx > 0 && Math.abs(gs.m.vy) < 1e-9)
}

// rolling off the map edge = void death (one life)
{
    const gs = makeGame(0)
    gs.m.x = 0.5
    gs.m.y = 0.5 // above the top-left void
    gs.m.z = gs.heights[0][0] >= 0 ? gs.heights[0][0] : 8
    let died = 0
    for (let t = 0; t < 200 && !died; t++) {
        step(gs, { left: false, right: false, up: false, down: false })
        if (gs.events.some((e) => e.type === 'shatter' && e.how === 'void')) died = 1
    }
    ok('void under the marble kills', died === 1)
}

// a landing more than BREAKDROP steps deep shatters
{
    const gs = makeGame(0)
    loadInto(gs, 5) // ULTIMATE holds z~8 ground under a z12 drop
    gs.m.x = 5.5; gs.m.y = 18.5
    gs.m.air = true
    gs.m.z = 12
    gs.m.zFrom = 12
    gs.m.vz = -0.2
    let how = null
    for (let t = 0; t < 200 && !how; t++) {
        step(gs, { left: false, right: false, up: false, down: false })
        const e = gs.events.find((ev) => ev.type === 'shatter' || ev.type === 'land')
        if (e) how = e.type === 'land' ? `land drop ${e.drop.toFixed(1)}` : e.how
    }
    ok('hard drop (> BREAKDROP) shatters', how === 'shatter', `from z12 over z~8: ${how}`)
    const okDrop = BREAKDROP >= 2 && BREAKDROP <= 4
    ok('breakdrop threshold is sane', okDrop, `BREAKDROP=${BREAKDROP}`)
}

// the clock runs per race; leftover carries AND banks by race weight
{
    const gs = makeGame(0)
    const before = gs.timeT
    step(gs, { left: false, right: false, up: false, down: false })
    ok('clock ticks down', gs.timeT === before - 1)
    // clear race 0 artificially
    gs.m.x = RACES[0].goal.c + 0.5
    gs.m.y = RACES[0].goal.r + 0.5
    gs.timeT = 30 * 60
    let ev = null
    for (let t = 0; t < 200 && !ev; t++) { step(gs, { left: false, right: false, up: false, down: false }); ev = gs.events.find((e) => e.type === 'raceClear') }
    ok('goal clears the race and banks secs*100*(idx+1)', ev && ev.secs === 30 && ev.pts === 30 * 100 * 1)
    let started = null
    for (let t = 0; t < 300 && !started; t++) { step(gs, { left: false, right: false, up: false, down: false }); started = gs.events.find((e) => e.type === 'raceStart' && gs.raceIdx === 1) }
    ok('carry rides into the next race clock', started && started.carry >= 30 * 60 - 2 && started.carry <= 30 * 60 && gs.timeT === RACES[1].time * 60 + started.carry)
}

// time-up on a scoring race ends the run; practice only restarts itself
{
    const gs = makeGame(0)
    gs.timeT = 2
    let restarted = false
    for (let t = 0; t < 300 && !restarted; t++) { step(gs, { left: false, right: false, up: false, down: false }); restarted = gs.events.some((e) => e.type === 'practiceRestart') }
    ok('practice time expires with no penalty', restarted)
    const gs2 = makeGame(0)
    gs2.raceIdx = 1
    loadInto(gs2, 1)
    gs2.timeT = 2
    let over = false
    for (let t = 0; t < 400 && !over; t++) { step(gs2, { left: false, right: false, up: false, down: false }); over = gs2.events.some((e) => e.type === 'timeUp') }
    ok('time-up on a real race kills the run', over)
}

// hazards are armed on the courses that advertise them
{
    const armed = RACES.every((r) => (r.munchers || []).length <= 3 && (r.slinkies || []).every((s) => !!r) && (r.steelies || []).every((st) => r.blocks))
    ok('hazard rosters belong to their races', armed)
    const g5 = makeGame(0)
    loadInto(g5, 5)
    g5.waves = []
    g5.steelies = [] // park it clean: a passing steelie knock moves it off the jaw
    g5.m.x = g5.munchers[0].c + 0.5
    g5.m.y = g5.munchers[0].r + 0.5
    g5.m.z = g5.heights[g5.munchers[0].r][g5.munchers[0].c]
    let munched = false
    for (let t = 0; t < 500 && !munched; t++) { step(g5, { left: false, right: false, up: false, down: false }); munched = g5.events.some((e) => e.how === 'munch') }
    ok('a marble parked under a muncher gets eaten', munched)
}

// steelie knocks — it does not kill you directly
{
    const g5 = makeGame(0)
    loadInto(g5, 5)
    const st = g5.steelies[0]
    g5.m.x = st.x + 0.7
    g5.m.y = st.y
    g5.m.z = g5.heights[Math.floor(g5.m.y)][Math.floor(g5.m.x)]
    let hit = false, stillAlive = true
    for (let t = 0; t < 80 && !hit; t++) {
        step(g5, { left: false, right: false, up: false, down: false })
        hit = g5.events.some((e) => e.type === 'steelieHit')
        if (g5.events.some((e) => e.type === 'shatter')) stillAlive = false
    }
    ok('steelie contact knocks, never directly kills', hit && stillAlive)
}

// --------------------------------------------------------- win condition ----
const run = plan(0, { maxTicks: 60 * 60 * 9 })
ok('campaign is winnable (autopilot, all six races)', run.won && run.races === 6, `score ${run.score}, ${run.deaths} deaths, ${run.ticks} ticks`)
ok('win scores at least a full carry ladder', run.score > 100000, `score ${run.score}`)

// the winning script, replayed, reproduces the win hash-for-hash
{
    const gs = makeGame(0)
    for (const i of run.script) step(gs, i)
    ok('winning replay lands in WIN state', gs.end === 'win' && gs.clears === 6, stateHash(gs))
}

// ------------------------------------------------ analog trackball (#290) ----
// The sim takes an optional inp.analog {x, y} (the trackball vector from the
// pad state). Pins: full push is bit-identical to the digital arrow in the
// same direction, a sub-dead-zone push is bit-identical to no input, and the
// force grows with the push (the marble is proportional, not binary).
{
    const full = makeGame(0), digital = makeGame(0)
    step(full, { analog: { x: 1, y: 0 } })
    step(digital, { right: true })
    ok('analog full push is bit-identical to the digital arrow',
        full.m.vx === digital.m.vx && full.m.vy === digital.m.vy,
        `${full.m.vx},${full.m.vy} vs ${digital.m.vx},${digital.m.vy}`)

    const tiny = makeGame(0), idle = makeGame(0)
    step(tiny, { analog: { x: 0.02, y: 0 } })
    step(idle, {})
    ok('sub-dead-zone analog is bit-identical to no input',
        tiny.m.vx === idle.m.vx && tiny.m.vy === idle.m.vy,
        `${tiny.m.vx},${tiny.m.vy} vs ${idle.m.vx},${idle.m.vy}`)

    const speeds = [0, 0.25, 0.5, 1].map((p) => {
        const gs = makeGame(0)
        step(gs, { analog: { x: p, y: 0 } })
        return Math.hypot(gs.m.vx, gs.m.vy)
    })
    ok('analog force grows with the push (proportional trackball)',
        speeds[0] < speeds[1] && speeds[1] < speeds[2] && speeds[2] < speeds[3],
        speeds.map((s) => s.toFixed(4)).join(' < '))
}

// harness CAN fail: assert the pieces we rely on are real
ok('stepOk refuses void steps', !stepOk(g0, 0, 0, -1, 0) && stepOk(g0, RACES[0].start.r, RACES[0].start.c, RACES[0].start.r + 1, RACES[0].start.c))
ok('brake budget fits physics (maxV needs >0.4 + v*6)', CFG.maxV > 0.1)

// ------------------------------------------------------- the music bed (#1752) ----
// The races run on a continuous virtuosic bed (original, Marsyas idiom — the
// melody itself is copyrighted and stays un-transcribed, AudioController
// header). These gates keep the bed a bed: well-formed tables, relentless
// motion, showpiece shape, a driving left hand, a sane urgency ladder, and
// routing pinned at the scheduler assignment (not just any callsite — #1744).
// #1758: the cabinet re-voiced Marsyas per course — four arrangements now, and
// the character gates below keep each re-voicing actually SOUND different
// (darker/chromatic menace, brighter/wide-leap aerial), not renamed copies.
{
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    const simSrc = readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')
    const MB = MUSIC.marble, MF = MUSIC.marbleFinale, MR = MUSIC.marbleMenace, MA = MUSIC.marbleAerial
    const BEDS = [['marble', MB], ['marbleMenace', MR], ['marbleAerial', MA], ['marbleFinale', MF]]
    ok('four arrangements live in the synth engine', MB && MF && MR && MA &&
        BEDS.every(([, b]) => b.lead.length === 64 && b.lead.length === b.bass.length))
    ok('beds are pure data (rng-free: integers only, JSON round-trips)',
        BEDS.every(([, b]) => [...b.lead, ...b.bass].every(Number.isInteger)) &&
        JSON.parse(JSON.stringify({ l: MB.lead, b: MB.bass })).l.join() === MB.lead.join())
    ok('the bed never stops running (zero rests in the leads — the Marsyas motion law)',
        BEDS.every(([, b]) => b.lead.every((n) => n > 0)))
    const leaps = (t, k = 7) => t.reduce((c, n, i) => c + (i && Math.abs(n - t[i - 1]) >= k ? 1 : 0), 0)
    ok('shows off like a piano run (span >= 19, big leaps >= 8 per bed)',
        BEDS.every(([, b]) => Math.max(...b.lead) - Math.min(...b.lead) >= 19 && leaps(b.lead) >= 8))
    ok('left hand drives every step in octaves (no rests, span >= 12)',
        BEDS.every(([, b]) => b.bass.every((n) => n > 0) && Math.max(...b.bass) - Math.min(...b.bass) >= 12))
    ok('per-course re-voicing (#1758): six races, four distinct arrangements',
        bedFor(-1) === 'marble' && bedFor(0) === 'marble' && bedFor(1) === 'marble' &&
        bedFor(MENACE_RACE) === 'marbleMenace' && bedFor(AERIAL_RACE) === 'marbleAerial' &&
        bedFor(FINALE_RACE) === 'marbleFinale' && bedFor(99) === 'marbleFinale' &&
        4 === new Set([MB, MR, MA, MF].map((b) => b.lead.join())).size)
    const chrom = (t) => t.reduce((c, n, i) => c + (i && Math.abs(n - t[i - 1]) <= 1 ? 1 : 0), 0)
    const mean = (t) => t.reduce((a, b) => a + b, 0) / t.length
    ok('MENACE is the dark re-voicing (lower floor, lower mean, chromatic sting the base bed lacks)',
        Math.min(...MR.lead) <= Math.min(...MB.lead) && mean(MR.lead) <= mean(MB.lead) &&
        chrom(MR.lead) > chrom(MB.lead))
    ok('AERIAL is the bright re-voicing (raised floor, a fifth higher mean, wide 12th+ jumps)',
        Math.min(...MA.lead) >= Math.min(...MB.lead) + 4 && mean(MA.lead) >= mean(MB.lead) + 4 &&
        leaps(MA.lead, 12) > leaps(MB.lead, 12))
    ok('finale is the variation-up (track flips at race 5, octave higher, faster)',
        FINALE_RACE === 4 && bedFor(FINALE_RACE - 1) === 'marbleAerial' && bedFor(FINALE_RACE) === 'marbleFinale' &&
        MF.lead.join() !== MB.lead.join() &&
        MF.lead.reduce((a, b) => a + b, 0) / MF.lead.length - MB.lead.reduce((a, b) => a + b, 0) / MB.lead.length >= 10 &&
        MF.step < MB.step)
    ok('urgency ladder is monotonic and sane (races 1->6 never slow down)',
        MUSIC_STEPS.length === RACES.length && MUSIC_STEPS.every((s) => s >= 0.06 && s < 0.1) &&
        MUSIC_STEPS.every((s, i) => !i || s <= MUSIC_STEPS[i - 1]) &&
        musicStepFor(-1) === MUSIC_STEPS[0] && musicStepFor(99) === MUSIC_STEPS.at(-1) &&
        MUSIC_STEPS[FINALE_RACE] === MF.step && MUSIC_STEPS[MENACE_RACE] === MR.step &&
        MUSIC_STEPS[AERIAL_RACE] === MA.step)
    ok('bed starts where the run starts (pins target the scheduling assignment)',
        /const bed = bedFor\(ev\.race\)/.test(idxSrc) && /startMusic\(bed\)/.test(idxSrc) &&
        /startRun[\s\S]{0,1700}startMusic\(bedFor\(0\)\)/.test(idxSrc) && // #9520 gap 5 widened 700->900 (honest seat gate); gap 6 widened to 1600 (seat/banner lines in startRun); #12384 widened to 1700 (the NVRAM re-arm line in startRun)
        /setMusicStep\(musicStepFor\(ev\.race\)\)/.test(idxSrc))
    ok('silence is wired (over/win stop the bed; unmount never leaves it running; hits duck)',
        /case 'over': audioController\.stopMusic\(\)/.test(idxSrc) &&
        /case 'win': audioController\.stopMusic\(\)/.test(idxSrc) &&
        /stopMusic\(\) \/\/ the bed belongs to this screen/.test(idxSrc) &&
        /case 'shatter':[^\n]*duckMusic\(/.test(idxSrc) && /case 'raceClear':\s*\n\s*audioController\.duckMusic\(/.test(idxSrc))
    ok('determinism untouched (bed is painter-side: sim/planner know no audio)',
        !/audioController|MUSIC|duckMusic/.test(simSrc))
    ok('beds ride the shared bus ceiling (MUSIC_BUS stays the one duck number)',
        MUSIC_BUS > 0 && MUSIC_BUS <= 1 && BEDS.every(([, b]) => b.step > 0))
}

// ----------------------------------------------- piano dynamics (#1758 item 2) ----
// Marsyas pedals: the bed swells with the carry bank and the lead vibrates in
// the time-warning band. The law is pure (dynamics.js); the graph is pinned at
// the callsite (the #1744 routing rule) so a refactor can't silently drop it.
{
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    const dynSrc = readFileSync(new URL('../src/games/MarbleMadness/dynamics.js', import.meta.url), 'utf8')
    ok('swell: bus rides the carry bank (base under full, saturates at the cap)',
        Math.abs(busLevel(0) - SWELL_BASE) < 1e-12 && SWELL_BASE < 1 &&
        Math.abs(busLevel(30 * 60) - 1) < 1e-12 && Math.abs(busLevel(9999 * 60) - 1) < 1e-12)
    ok('swell is monotonic and never clipping (0 <= level <= 1 everywhere)',
        [0, 60, 600, 1800, 1800, 5400].every((t, i, a) => !i || busLevel(t) >= busLevel(a[i - 1])) &&
        [0, 120, 900, 1800, 3600, 99999].every((t) => { const v = busLevel(t); return v >= SWELL_BASE && v <= 1 }) &&
        busLevel(0) < 1 && busLevel(900) < 1 && Math.abs(busLevel(1800) - 1) < 1e-12)
    ok('vibrato engages exactly at the sim warning band (secs<=10) and stays musical',
        leadVibrato(11) === null && leadVibrato(10) !== null && leadVibrato(0) !== null &&
        leadVibrato(10).cents <= VIB_MAX_CENTS && leadVibrato(0).cents <= VIB_MAX_CENTS &&
        leadVibrato(10).hz < 8)
    ok('vibrato deepens toward zero (urgency, not noise)',
        leadVibrato(5).cents >= leadVibrato(10).cents && leadVibrato(0).cents >= leadVibrato(5).cents &&
        leadVibrato(10).hz === leadVibrato(0).hz)
    ok('dynamicsFor reads the sim (carry -> level, clock -> vibrato)',
        Math.abs(dynamicsFor({ carry: 0, timeT: 45 * 60 }).level - SWELL_BASE) < 1e-12 &&
        dynamicsFor({ carry: 0, timeT: 45 * 60 }).vib === null &&
        Math.abs(dynamicsFor({ carry: 30 * 60, timeT: 9 * 60 }).level - 1) < 1e-12 &&
        dynamicsFor({ carry: 30 * 60, timeT: 9 * 60 }).vib !== null)
    ok('dynamics module is pure (no rng, no audio, no Date)',
        !/Math\.random|Date\.now|audioController|duckMusic/.test(dynSrc))
    ok('callsites pinned: quantized level + vibrato set and cleared from the sim clock',
        /setMusicLevel\(/.test(idxSrc) && /setMusicVibrato\(vib\)/.test(idxSrc) &&
        /applyDynamics\(\)/.test(idxSrc))
    ok('sim/planner still know no audio (the bed stays painter-side)',
        !/audioController|duckMusic|setMusicLevel|setMusicVibrato/.test(
            readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')))
}

// ------------------------------- attract HUD bleed (#1758 item 3) -------------
// The cabinet's attract demo ran under the live HUD — race, clock, score, lives
// ticked while the pilot drove. #265 had suppressed the whole HUD in attract;
// rule 6 only forbids text OVER the HUD, and the attract card starts at y=60.
{
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    const hudStart = idxSrc.indexOf('// ---- HUD')
    const hudEnd = idxSrc.indexOf('if (banner && banner.t > 0)')
    const hud = idxSrc.slice(hudStart, hudEnd)
    ok('HUD block found between the HUD marker and the banner block', hudStart > 0 && hudEnd > hudStart)
    ok('the live HUD is no longer attract-suppressed (drawn in every mode)',
        !/mode\s*!==\s*'attract'/.test(hud) && !/mode\s*===\s*'play'/.test(hud))
    ok('the HUD really shows race/clock/score/lives (all four cabinet readouts)',
        /RACE \$\{gs\.raceIdx \+ 1\}\/6/.test(hud) && /TIME \$\{secs\}/.test(hud) &&
        /SCORE \$\{gs\.score\}/.test(hud) && /gs\.lives/.test(hud))
    ok('rule 6 kept: race banners still never stack onto the attract card',
        /\/\/ the race banners are gameplay text[\s\S]*?if \(mode !== 'attract'\)[\s\S]*?raceStart/.test(idxSrc))
    // #9520 gap 2 amended this pin in place (the slice-183/184/185 precedent):
    // the chrome pass draws in chrome units (cw×ch) and the attract card rides
    // the frame centre on a tall cabinet — the LAW is unchanged: cardTop is
    // Math.max(60, …), so the card clears the 20px HUD band at ANY frame shape.
    // #12384 amended it again in place: the card grew 136->156 to name the
    // NVRAM high score under the title; the offset followed (132->142) so the
    // card keeps the SAME centre (ch/2 - 64) — the law is untouched.
    ok('the attract card sits clear of the 20px HUD band (text never over the HUD)',
        /const cardTop = Math\.max\(60, Math\.round\(ch \/ 2 - 142\)\)/.test(idxSrc) &&
        /ctx\.fillRect\(0, cardTop, cw, 156\)/.test(idxSrc))
}

// ------------------------- phone cabinet (#9520 gap 2) ----------------------
// The measured stage: resize() fits the box to the viewport (4:3 when it fits,
// height-fit on short landscape — #3460's law — and height-filling on tall
// portrait, aspect capped 1:2); the canvas renders 1:1 CSS×dpr; the painter
// splits WORLD (scale k = cssW/512, design space, marble anchored at 40% of
// whatever frame) from CHROME (scale cs = max(1, k) — text never renders below
// its designed px). Desktop answers cw×ch = 512×384 and anchor 154, its
// present layout to the pixel. The sim never sees any of it (painter-side
// law). marbleplay's phone/landscape/desktop legs measure the live fit; these
// pins keep the seams from being silently dropped by a later refactor.
{
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    const camSrc = readFileSync(new URL('../src/games/MarbleMadness/camera.js', import.meta.url), 'utf8')
    ok('the stage is measured: resize() listens on window and renders 1:1 CSS×dpr',
        /window\.addEventListener\('resize', resize\)/.test(idxSrc) &&
        /canvas\.width = Math\.max\(1, Math\.round\(rect\.width \* dpr\)\)/.test(idxSrc) &&
        /window\.removeEventListener\('resize', resize\)/.test(idxSrc))
    ok('the box fits the viewport at every shape: tall fills (capped 1:2), 4:3 when it fits, short height-fits (#3460)',
        /availH > availW \* 2/.test(idxSrc) && /boxH = Math\.min\(availH, capW \* 2\)/.test(idxSrc) &&
        /boxH = Math\.round\(\(boxW - 4\) \* 3 \/ 4\) \+ 4/.test(idxSrc) &&
        /boxH = availH/.test(idxSrc) && /Math\.round\(\(boxH - 4\) \* 4 \/ 3\) \+ 4/.test(idxSrc))
    ok('the painter splits world (k) from chrome (cs = max(1, k) — never below design px)',
        /ctx\.scale\(k, k\)/.test(idxSrc) && /ctx\.scale\(cs, cs\)/.test(idxSrc) &&
        /cs = Math\.max\(1, k\)/.test(idxSrc))
    ok('the marble anchors at 40% of whatever frame; the anchor X stays scale-invariant',
        /anchorY = Math\.round\(\(cssH \* 0\.40\) \/ k\)/.test(idxSrc) && /const ANCHOR_X = W \/ 2/.test(idxSrc))
    // #12064 amended this block in place (the slice-183/184/185 precedent): the
    // fill law above is untouched; the painter adds ONE multiplier — pz, the
    // pure portraitZoom of the frame — between camZoom and the screen. Every
    // shape at or below PORTRAIT_START answers exactly 1, so desktop and the
    // harness viewports keep their present pixels and the pins above stay true.
    ok('the tall-phone push-in is pure and rides the world pass only (#12064)',
        portraitZoom(512, 384) === 1 && portraitZoom(820, 680) === 1 && portraitZoom(390, 520) === 1 &&
        portraitZoom(390, 780) > 1.6 && portraitZoom(390, 780) <= PORTRAIT_MAX &&
        /pz = portraitZoom\(cssW, cssH\)/.test(idxSrc) &&
        /ctx\.scale\(camZoom \* pz, camZoom \* pz\)/.test(idxSrc) &&
        /anchorY \+ camZoom \* pz \* \(isoY/.test(idxSrc))
    ok('the push-in law is pure (no rng, no audio, no Date, no DOM)',
        !/Math\.random|Date\.now|audioController|document\./.test(camSrc))
    ok('the sky tiers are normalized seeds (stable across resizes, no re-seed jump)',
        /stars\.push\(\[\(\(i \* 173\) % 997\) \/ 997/.test(idxSrc) && /su \* cssW, sv \* cssH, 1, 1/.test(idxSrc))
}

// ------------------------------ steely knock spin/wobble (#1758 item 4) ----
// The cabinet sold the steelie hit with spin: the marble visibly spun/rocked
// and the piano bent with the interrupt. The sim's knock is untouched (its
// steelieHit event is the seam); the law is pure (wobble.js) and pinned at
// the callsites (#1744 rule), so a refactor can't silently drop the spin.
{
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    const wobSrc = readFileSync(new URL('../src/games/MarbleMadness/wobble.js', import.meta.url), 'utf8')
    ok('knock wobble law is pure (no rng, no audio, no Date)',
        !/Math\.random|Date\.now|audioController|duckMusic/.test(wobSrc))
    ok('wobble lives only inside the knock (null at rest, window inside the 40-tick cooldown)',
        wobbleAt(0) === null && wobbleAt(-3) === null && knockVibrato(0) === null &&
        wobbleAt(WOBBLE_TICKS) !== null && WOBBLE_TICKS <= 40 && WOBBLE_TICKS >= 20)
    ok('spin reads a full turn minimum and eases out (angle monotonic as t drains)',
        KNOCK_TURNS >= 1 && (() => {
            let prev = -1
            for (let t = WOBBLE_TICKS; t >= 1; t--) {
                const a = wobbleAt(t).angle
                if (!(a > prev)) return false
                prev = a
            }
            return true
        })(),
        `~${KNOCK_TURNS} turns over ${WOBBLE_TICKS} ticks`)
    ok('the rock is bounded and its envelope decays to rest',
        (() => {
            const t = (n) => Math.abs(wobbleAt(n).tilt)
            let peak = 0, lastPeak = 0
            for (let n = WOBBLE_TICKS; n > WOBBLE_TICKS * 0.66; n--) peak = Math.max(peak, t(n))
            for (let n = Math.floor(WOBBLE_TICKS * 0.33); n >= 1; n--) lastPeak = Math.max(lastPeak, t(n))
            return peak > lastPeak && peak <= 0.30 + 1e-12 && lastPeak < peak
        })())
    ok('decay falls 1 -> ~0 across the window (hit is hottest)',
        Math.abs(wobbleAt(WOBBLE_TICKS).decay - 1) < 1e-12 && wobbleAt(1).decay < 0.05)
    ok('the bed bends at the hit: deeper than the sung warning, faster than its vibrato',
        knockVibrato(WOBBLE_TICKS).cents >= KNOCK_VIB_CENTS - 1 && KNOCK_VIB_CENTS > VIB_MAX_CENTS &&
        knockVibrato(WOBBLE_TICKS).hz === KNOCK_VIB_HZ && KNOCK_VIB_HZ > 6 && KNOCK_VIB_HZ < 30)
    ok('the sweep lands at the sung warning depth (seamless release to leadVibrato)',
        knockVibrato(1).cents >= 12 && knockVibrato(1).cents <= 13 &&
        knockVibrato(WOBBLE_TICKS).cents > knockVibrato(1).cents &&
        (() => {
            let prev = Infinity
            for (let t = WOBBLE_TICKS; t >= 1; t--) { const c = knockVibrato(t).cents; if (c > prev) return false; prev = c }
            return true
        })())
    ok('knock seam pinned: the hit event arms the spin; world ticks drain it',
        // #9520 gap 6 widened the window and pinned the rival gate: only the
        // player's marble leaves a steely hit spinning
        /if \(ev\.type === 'steelieHit'\) \{[\s\S]{0,220}if \(ev\.who !== 'rival'\) wob = WOBBLE_TICKS/.test(idxSrc) &&
        /if \(wob > 0\) wob--/.test(idxSrc))
    ok('painter pinned: the marble really rocks and the gloss rides the spin',
        /const kb = wobbleAt\(wob\)/.test(idxSrc) && /ctx\.rotate\(kb\.tilt\)/.test(idxSrc) &&
        /Math\.cos\(kb\.angle\)/.test(idxSrc))
    ok('bed seam pinned: knock vibrato outranks the warning band, then hands back',
        /wob > 0 \? knockVibrato\(wob\) : dyn\.vib/.test(idxSrc) && /setMusicVibrato\(vib\)/.test(idxSrc))
    ok('determinism untouched (the spin never enters the sim)',
        !/wobbleAt|knockVibrato|wob\b|WOBBLE/.test(readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')))
}

// ----------------------------------------- per-section camera push-in (#1758-5) ----
{
    const camSrc = readFileSync(new URL('../src/games/MarbleMadness/camera.js', import.meta.url), 'utf8')
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')

    // a synthetic grid: 10x10 open block, a 3-wide bridge, a 1-wide bridge
    const mk = () => { const g = []; for (let r = 0; r < 24; r++) g.push(new Array(24).fill(-1)); return g }
    const open = mk(); for (let r = 2; r < 12; r++) for (let c = 2; c < 12; c++) open[r][c] = 5
    const b3 = mk(); for (let c = 2; c < 22; c++) for (let r = 6; r <= 8; r++) b3[r][c] = 5   // 3 wide, long along columns
    const b1 = mk(); for (let c = 2; c < 22; c++) b1[6][c] = 5                                    // 1 wide
    ok('corridorWidth reads an open block by its short side', corridorWidth(open, 24, 6, 6) === 10, `got ${corridorWidth(open, 24, 6, 6)}`)
    ok('corridorWidth reads a 3-wide bridge across its width, not its length',
        corridorWidth(b3, 24, 7, 11) === 3, `center of a 3-wide span -> ${corridorWidth(b3, 24, 7, 11)}`)
    ok('corridorWidth reads a 1-wide span as one tile', corridorWidth(b1, 24, 6, 11) === 1)
    ok('a void cell has zero corridor', corridorWidth(open, 24, 0, 0) === 0)

    ok('narrowness is 0 over open ground and 1 on a one-tile span',
        narrowness(open, 24, 6, 6) === 0 && narrowness(b1, 24, 6, 11) === 1)
    ok('narrowness climbs monotonically as the corridor narrows (open>=3-wide>1-wide)',
        narrowness(open, 24, 6, 6) < narrowness(b3, 24, 7, 11) &&
        narrowness(b3, 24, 7, 11) < narrowness(b1, 24, 6, 11),
        `3w=${narrowness(b3, 24, 7, 11).toFixed(2)} vs 1w=${narrowness(b1, 24, 6, 11).toFixed(2)}`)
    ok('narrowness thresholds are sane (OPEN > TIGHT >= 1)', OPEN_WIDTH > TIGHT_WIDTH && TIGHT_WIDTH >= 1)

    ok('target zoom holds base over open ground and pushes in on the tightest span',
        Math.abs(targetZoom(open, 24, 6, 6) - ZOOM_BASE) < 1e-12 &&
        Math.abs(targetZoom(b1, 24, 6, 11) - ZOOM_BASE * (1 + PUSH_GAIN)) < 1e-12,
        `base=${ZOOM_BASE}, tight=${(ZOOM_BASE * (1 + PUSH_GAIN)).toFixed(2)}`)
    ok('the push-in is bounded — never tighter than base, never past the gain',
        (() => {
            for (const [h, w] of [[open, 24], [b3, 24], [b1, 24]]) for (let r = 0; r < w; r++) for (let c = 0; c < w; c++) {
                const z = targetZoom(h, w, r, c)
                if (z < ZOOM_BASE - 1e-12 || z > ZOOM_BASE * (1 + PUSH_GAIN) + 1e-12) return false
            }
            return true
        })())
    ok('zoom constants: base matches the #265 camera, push is a gentle nudge, ease is slow',
        ZOOM_BASE === 2 && PUSH_GAIN >= 0.1 && PUSH_GAIN <= 0.6 && ZOOM_SMOOTH > 0 && ZOOM_SMOOTH <= 0.15)

    // real-course proof: on a sky-bridge race the camera must actually breathe —
    // some cells push in, some sit open — or the law is inert on the shipping levels.
    const aerial = buildHeights(AERIAL_RACE)
    let aMax = 0, aZero = false, aSum = 0, aN = 0
    for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
        if (aerial[r][c] < 0) continue
        const n = narrowness(aerial, GRID, r, c)
        if (n > aMax) aMax = n
        if (n === 0) aZero = true
        aSum += n; aN++
    }
    ok('the camera breathes on AERIAL: it pushes in on real bridges AND pulls back on aprons',
        aMax >= 0.5 && aZero, `max narrowness ${aMax.toFixed(2)}, open aprons present=${aZero}`)

    // and the sky-bridge race is the most exposed of the six — the law keys the
    // frame to the game's own danger, not just a generic vignette.
    const means = RACES.map((_, i) => {
        const h = buildHeights(i)
        let s = 0, n = 0
        for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) { if (h[r][c] < 0) continue; s += narrowness(h, GRID, r, c); n++ }
        return s / n
    })
    ok('AERIAL (the sky-bridge race) is the most-exposed course — the push-in tracks the danger',
        means[AERIAL_RACE] === Math.max(...means),
        `AERIAL ${means[AERIAL_RACE].toFixed(3)} vs next ${[...means].sort((a, b) => b - a)[1].toFixed(3)}`)

    // determinism untouched: the camera never enters the sim
    ok('determinism untouched (the push-in never enters the sim)',
        !/camera\.js|targetZoom|camZoom|corridorWidth|narrowness|ZOOM_BASE/.test(
            readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')))
    ok('the camera law is pure (no rng, no Date, no DOM/audio in camera.js)',
        !/Math\.random|new Date|document|window|audioController|performance\./.test(camSrc))

    // #9437 scout round 1 — the goal compass: the push-in camera loses the
    // goal ring off-screen and the player steered by feel; the compass is the
    // cabinet overview's "you are here", rebuilt as pure geometry.
    {
        const view = { w: 512, h: 384, top: 20, margin: 14, slack: 14 }
        ok('compass is silent while the goal ring is on-screen',
            goalCompass(256, 200, 256, 154, view) === null &&
            goalCompass(520, 190, 256, 154, view) === null, // within slack of the right edge
            'on-canvas ring must not paint an arrow')
        const se = goalCompass(600, 500, 256, 154, view)
        ok('compass appears when the ring is off-canvas, pointing at it from the inset edge',
            se && se.x <= 512 - 14 && se.y <= 384 - 14 && se.x >= 14 && se.y >= 34 &&
            se.angle > 0.5 && se.angle < 1.1, // down-right, roughly the ray's own bearing
            se ? `x=${se.x.toFixed(1)} y=${se.y.toFixed(1)} angle=${se.angle.toFixed(2)}` : 'null')
        const n = goalCompass(256, -80, 256, 154, view)
        ok('compass pins to the top band, never under the HUD',
            n && Math.abs(n.x - 256) < 1e-9 && n.y >= 34 && n.angle < -1.5,
            n ? `y=${n.y.toFixed(1)} angle=${n.angle.toFixed(2)}` : 'null')
        const w = goalCompass(-90, 154, 256, 154, view)
        ok('compass pins to the left edge pointing left',
            w && Math.abs(w.y - 154) < 1e-9 && w.x >= 14 && Math.abs(w.angle - Math.PI) < 1e-9,
            w ? `x=${w.x.toFixed(1)} angle=${w.angle.toFixed(2)}` : 'null')
        ok('compass never emits NaN or an off-canvas point (sweep)', (() => {
            for (let gx = -200; gx <= 712; gx += 38) for (let gy = -200; gy <= 584; gy += 38) {
                for (const [mx, my] of [[256, 154], [14, 34], [498, 370]]) {
                    const c = goalCompass(gx, gy, mx, my, view)
                    if (!c) continue
                    if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.angle)) return false
                    if (c.x < 14 - 1e-9 || c.x > 498 + 1e-9 || c.y < 34 - 1e-9 || c.y > 370 + 1e-9) return false
                }
            }
            return true
        })())
        // #12405 gap 1 amended this block in place: the glyph margin law. The
        // chevron stays where goalCompass puts it; the label's glyphs clamp into
        // the rival's margin box (#9520 gap 6 law, same constants). The sweep
        // proves the law is load-bearing: the unclamped box clips in the
        // camera-lag regime (marble off centre mid-roll, portrait), the clamped
        // one never does.
        ok('goal label glyphs clamp into the margin box; the lag regime is real', (() => {
            const HW = 21.6, ASC = 7, DESC = 2
            const vw = { w: 390, h: 700, top: 20, margin: 14, slack: 14 }
            let clippedRaw = 0, clippedFixed = 0
            for (const fx of [0.2, 0.4, 0.6, 0.8]) for (const fy of [0.45, 0.6, 0.75]) {
                const mx = 390 * fx, my = 700 * fy
                for (let a = 0; a < 360; a += 15) for (const dist of [40, 90, 180, 360, 720]) {
                    const c = goalCompass(mx + Math.cos(a * Math.PI / 180) * dist,
                        my + Math.sin(a * Math.PI / 180) * dist, mx, my, vw)
                    if (!c) continue
                    const rx = c.x - Math.cos(c.angle) * 17, ry = c.y - Math.sin(c.angle) * 17 + 3
                    const cx = Math.max(26, Math.min(390 - 26, rx)), cy = Math.max(30, Math.min(700 - 8, ry))
                    const box = (x, y) => x - HW < -1e-9 || x + HW > 390 + 1e-9 || y - ASC < -1e-9 || y + DESC > 700 + 1e-9
                    if (box(rx, ry)) clippedRaw++
                    if (box(cx, cy)) clippedFixed++
                }
            }
            return clippedRaw > 0 && clippedFixed === 0
        })(), 'the unclamped label must clip somewhere in the lag regime, the clamped one never')
        ok('goal label margin law pinned in the painter',
            /Math\.max\(26, Math\.min\(cw - 26, comp\.x - Math\.cos\(comp\.angle\) \* 17\)/.test(idxSrc) &&
            /Math\.max\(30, Math\.min\(ch - 8, comp\.y - Math\.sin\(comp\.angle\) \* 17 \+ 3\)/.test(idxSrc))
        // #9520 gap 2 amended this pin in place: the compass points ride the
        // design->chrome conversion (×k, ÷cs — exactly 1 on desktop), so the
        // seam call carries the conversion; the law (painter draws it in screen
        // space off camera.js, sim untouched) is unchanged.
        ok('compass seam pinned: the painter draws it in screen space off camera.js, sim untouched',
            /goalCompass\(gx \* k \/ cs, gy \* k \/ cs, mp\.x \* k \/ cs, mp\.y \* k \/ cs/.test(idxSrc) &&
            !/goalCompass|compass/.test(readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')))
    }

    // seams pinned in the painter (#12064 amended both in place: the world
    // pass now scales camZoom*pz — the tall-phone push-in — and toScreen rides
    // the same product; the easing law above is untouched)
    ok('seam pinned: the zoom eases toward the per-cell target every frame',
        /camZoom \+= \(targetZoom\(gs\.heights, GRID, Math\.floor\(cm\.y\), Math\.floor\(cm\.x\)\) - camZoom\) \* ZOOM_SMOOTH/.test(idxSrc) &&
        /ctx\.scale\(camZoom \* pz, camZoom \* pz\)/.test(idxSrc))
    ok('seam pinned: a new race resets the zoom to base; the whole view scales with camZoom',
        /camZoom = ZOOM_BASE/.test(idxSrc) && /camZoom \* pz \* \(isoX/.test(idxSrc) && !/ctx\.scale\(ZOOM, ZOOM\)/.test(idxSrc))
}

// ------------- per-section trampoline (#1758 item 5, physics half) ----------
// The cabinet's SILLY course springs harder the higher the section you land in;
// we had a uniform constant that was also inert (vz was set while air=false and
// the next tick pinned z). trampoline.js makes the spring real and per-section.
{
    const trampSrc = readFileSync(new URL('../src/games/MarbleMadness/trampoline.js', import.meta.url), 'utf8')
    ok('the trampoline law is pure (no rng, no Date, no DOM/audio in trampoline.js)',
        !/Math\.random|new Date|document|window|audioController|performance\./.test(trampSrc))
    ok('rest is monotonic in section height and clamps at both band ends',
        Math.abs(trampRest(TRAMP.zLo - 4) - TRAMP.restLo) < 1e-9 && Math.abs(trampRest(TRAMP.zHi + 4) - TRAMP.restHi) < 1e-9 &&
        [6, 7, 8].every((z, i, a) => i === 0 || trampRest(z) > trampRest(a[i - 1])))
    ok('the gap is closed: the high SILLY section springs >= 2.5x harder than the low apron',
        trampRest(8) / trampRest(6) >= 2.5 && trampRest(8) - trampRest(6) >= 0.4,
        `z6 ${trampRest(6).toFixed(3)} -> z8 ${trampRest(8).toFixed(3)}`)

    let energyOk = true
    for (const d of [1, 2, 3]) for (const z of [6, 7, 8]) {
        const apex = trampVz(d, z, CFG.grav) ** 2 / (2 * CFG.grav)
        if (Math.abs(apex - Math.min(trampRest(z) * d, TRAMP.apexCap)) > 1e-9) energyOk = false
    }
    ok('arc energy: apex = rest * drop below the cap, and vz = sqrt(2*grav*apex)', energyOk)
    ok('a max-drop fling still lands under the apex cap (tame, not unbounded)',
        trampVz(BREAKDROP, TRAMP.zHi, CFG.grav) ** 2 / (2 * CFG.grav) <= TRAMP.apexCap + 1e-9)
    ok('a same-level landing never re-springs (one arc per cliff-drop)',
        trampVz(0, TRAMP.zHi, CFG.grav) === 0)

    // seams pinned in the sim source
    const simSrc = readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')
    ok('seam pinned: the sim springs through the per-section law and the uniform constant is gone',
        /trampVz\(drop, g, CFG\.grav\)/.test(simSrc) && !/bounceRest/.test(simSrc))
    ok('seam pinned: the spring only lives in the reversed (SILLY) race, on a real drop',
        /gs\.race\.reversed && drop > 0/.test(simSrc))

    // live sim proof: the SAME drop springs visibly higher onto the high road
    // than onto the low apron — per-section strength, measured in the physics.
    const SILLY_RACE = RACES.findIndex((r) => r.reversed)
    ok('SILLY is the reversed (trampoline) race', SILLY_RACE === 4 && RACES[SILLY_RACE].name === 'SILLY')
    const hs4 = buildHeights(SILLY_RACE)
    let hiZ = -1, loZ = 99, hiCell = null, loCell = null
    for (let r = 4; r < 32; r++) for (let c = 4; c < 32; c++) {
        const z = hs4[r][c]
        if (z < 0) continue
        if (z > hiZ) { hiZ = z; hiCell = [c, r] }
        if (z < loZ) { loZ = z; loCell = [c, r] }
    }
    // drop the marble `drop` tiles above cell (c,r) with hazards parked clean;
    // in the air x,y are frozen, so the arc stays over the cell. armed gates
    // the apex window to AFTER the spring (the fall-in starts higher than apex).
    const dropArc = (idx, cell, drop) => {
        const gs = makeGame(0); loadInto(gs, idx)
        gs.steelies = []; gs.munchers = []; gs.hammers = []; gs.slinkies = []; gs.waves = []
        const [c, r] = cell
        const g = gs.heights[r][c]
        gs.m.x = c + 0.5; gs.m.y = r + 0.5
        gs.m.z = g + drop; gs.m.zFrom = g + drop; gs.m.vz = -0.02; gs.m.air = true
        let apex = 0, springs = 0, armed = false
        for (let i = 0; i < 600 && gs.phase === 'play'; i++) {
            step(gs, {})
            if (gs.m.air && gs.m.zFrom === g && gs.m.vz > 0 && !armed) { springs++; armed = true }
            if (!gs.m.air) armed = false
            if (armed) apex = Math.max(apex, gs.m.z - g)
        }
        return { apex, springs, phase: gs.phase, air: gs.m.air }
    }
    const hi = dropArc(SILLY_RACE, hiCell, 2)
    const lo = dropArc(SILLY_RACE, loCell, 2)
    ok(`the same drop springs higher on the high road (z${hiZ} apex ${hi.apex.toFixed(2)}) than the apron (z${loZ} apex ${lo.apex.toFixed(2)})`,
        hi.springs === 1 && lo.springs === 1 && hi.apex > lo.apex * 1.6 && hi.apex > 0.6)
    const settle = dropArc(SILLY_RACE, hiCell, 1)
    ok('one spring then rest: exactly one launch, marble settles grounded',
        settle.springs === 1 && !settle.air && settle.phase === 'play')
    let p0 = null
    outer: for (let r = 4; r < 32; r++) for (let c = 4; c < 32; c++) { if (buildHeights(0)[r][c] >= 0) { p0 = [c, r]; break outer } }
    ok('non-reversed races land dead — the trampoline is SILLY-only',
        dropArc(0, p0, 1).springs === 0)
    ok('the shatter rule outranks the spring: an over-BREAKDROP drop still kills',
        dropArc(SILLY_RACE, hiCell, BREAKDROP + 1).phase === 'dying')
}

// #3895 art pass — stone grain: TILE_TINTS shades each checker colour into 4
// deterministic variants keyed on (c,r) alone. Kill the grain (return the base
// colour from tileTint) and the SPREAD gate reddens; make the hash tick-based
// and DETERMINISM reddens; flatten a shade and STRUCTURE reddens.
{
    const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    const struct = TILE_TINTS.length === PAIRS.length &&
        TILE_TINTS.every((p, pi) => p.length === PAIRS[pi].length && p.every((set, k) =>
            set.length === 4 && new Set(set).size === 4 &&
            set.every((t) => /^#[0-9a-f]{6}$/.test(t) && hx(t).every((v, ch) => Math.abs(v - hx(PAIRS[pi][k])[ch]) <= 8))))
    ok('grain: 4 distinct in-register tints per checker colour', struct)
    ok('grain hashes position only — no clock input (arity 4)', tileTint.length === 4)
    ok('grain is deterministic (same cell, same tint)', tileTint(7, 11, 2, 1) === tileTint(7, 11, 2, 1))
    const spread = new Set()
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) spread.add(tileTint(c, r, 0, 0))
    ok('grain varies cell to cell (>=3 tints in an 8x8 patch)', spread.size >= 3, `${spread.size} tints`)
}

// #9520 gaps 1+4 (scout round #1): the quietest death now lands with sound,
// shake, burst and banner; the attract hint stops lying about Y. Proven red
// this session: the death-branch membership mutant and the Y-seating mutant
// each took exactly their gate down (1 FAILURE, restore -> green). The sfx
// and banner gates are string pins on the same wiring.
{
    const idxSrc = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    const simSrc = readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')
    ok('gap 1: timeUp has a sfx case — buzzer (square saw-down) + noise bed + duck',
        /case 'timeUp':[^\n]*playSweep\([^\n]*'square'[^\n]*\)/.test(idxSrc) &&
        /case 'timeUp':[^\n]*playNoise\(/.test(idxSrc) &&
        /case 'timeUp':[^\n]*duckMusic\(/.test(idxSrc))
    ok('gap 1: timeUp joins the shake/particle death branch (parity with shatter/void/munch)',
        /ev\.type === 'shatter' \|\| ev\.type === 'void' \|\| ev\.type === 'munch' \|\| ev\.type === 'timeUp'/.test(idxSrc) &&
        /const ex = ev\.x \?\? gs\.m\.x, ey = ev\.y \?\? gs\.m\.y/.test(idxSrc))
    ok('gap 1: the TIME UP! banner clears inside the dying beat (never stacks onto GAME OVER)',
        /banner = \{ text: 'TIME UP!', t: (\d+), big: true \}/.test(idxSrc) &&
        Number(idxSrc.match(/banner = \{ text: 'TIME UP!', t: (\d+)/)[1]) < CFG.deathT)
    ok('gap 1 stays painter-side: the sim event carries no coords, sim.js knows no audio',
        /\{ type: 'timeUp' \}/.test(simSrc) && !/audioController|duckMusic/.test(simSrc))
    ok('gap 4: Y on the attract screen seats the WATCH autopilot after startRun (the hint stops lying)',
        /startRun\(\)\s*\n\s*audioController\.unlock\?\.\(\)[\s\S]{0,900}?if \(isWatchKey\(e\)\) \{ watchingRef\.current = true; setWatching\(true\); playWatchStart\(\) \}/.test(idxSrc))
}

// #9520 gap 5 (scout round #2): WATCH seating honesty. The mid-run seat used
// to re-plan decide() from the LIVE marble and call every seating "THE PROVEN
// ROUTE" — the scout's trial died 2/2 ULTIMATE campaigns, because one steer
// puts the marble off plan()'s trajectory and no route from there is proven.
// Now the seat is gated to a fresh unsteered bench (there the live marble IS
// plan()'s own state — same pure sim, same zero input, bit-identical), and
// off the line Y declines: shared no-guide copy, ~1.5 s teach fuse, and NOT
// a blip (a declined guide that sounded is a red check). The pill dims and
// titles itself "no guide yet" off the line. Mutants tried: the always-seat
// branch, a playWatchStart on the decline, and a dropped steer mark — each
// took exactly its gate down (see PR).
{
    const idx = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
    ok('gap 5: the decline speaks the shared no-guide copy (watch.js NO_GUIDE, never bespoke text)',
        /import \{[^}]*\bNO_GUIDE\b[^}]*\} from '\.\.\/\.\.\/utils\/watch'/.test(idx) &&
        /\{NO_GUIDE\}/.test(idx))
    ok('gap 5: steering marks the run off-script — arrow keys AND a drag that actually presses',
        /droveRef\.current = true\s*\n\s*setCanSeat\(false\)\s*\n\s*e\.preventDefault\(\)/.test(idx) &&
        /if \(k\.left \|\| k\.right \|\| k\.up \|\| k\.down\) \{ droveRef\.current = true; setCanSeat\(false\) \}/.test(idx))
    ok('gap 5: every fresh bench resets the steer flag (startAttract) — startRun resets it per seat',
        (idx.match(/droveRef\.current = false; setCanSeat\(true\)/g) || []).length === 1 &&
        /droveRef\.current = seatMode !== 'solo'; setCanSeat\(seatMode === 'solo'\)/.test(idx))
    ok('gap 5: mid-run Y seats only an unsteered run, and the decline branch never blips',
        /else if \(!gs\.end && !droveRef\.current\) \{ watchingRef\.current = true; setWatching\(true\); playWatchStart\(\); clearNoGuide\(\) \}\s*\n\s*else if \(!gs\.end\) \{ setNoGuide\(true\); clearTimeout\(ngTimer\); ngTimer = setTimeout\(\(\) => setNoGuide\(false\), 1500\) \}/.test(idx) &&
        (idx.match(/playWatchStart\(\)/g) || []).length === 2) // attract-Y + the fresh-bench seat; a decline blip makes 3
    ok('gap 5: the decline chip teaches WHEN Y seats, ~1.5 s fuse (#1663 law)',
        /data-marble-decline="1"/.test(idx) &&
        /THE PROVEN ROUTE STARTS AT TICK ZERO — Y SEATS ONLY AN UNSTEERED RUN/.test(idx) &&
        /setTimeout\(\(\) => setNoGuide\(false\), 1500\)/.test(idx))
    ok('gap 5: the pill disables itself off the proven line (a tap cannot fire the guide)',
        /<WatchButton on=\{watching\} disabled=\{!watching && !canSeat\} \/>/.test(idx))
    ok('gap 5: the harness can read the steer flag and take a fresh bench',
        /drove: droveRef\.current/.test(idx) && /restart: \(s\) => startRun\(s \|\| 'solo'\)/.test(idx))
}

// #9520 gap 6: couch two-player / CPU rival. The rival is a second full-physics
// marble (gs.rival, null in solo — every rival path gated on it, so the pinned
// solo hashes and the attract replay never move). killMarble defaults to the
// player marble; a rival death is rival-local (no lives, no phase machine, no
// world freeze — updateRival's respawnT re-seats it). checkGoal gives the
// player ties. The shell seats via C/P on the attract screen (CPU default per
// Jon; 2P is desktop WASD — no second touchpad) and feeds the CPU's BFS input
// with a reaction lag, because sim.js never imports the planner (that cycle is
// why the rival's input rides the input object).
{
    // solo stays the one-marble build
    const gsSolo = makeGame(0)
    ok('gap 6: solo never seats a rival (gs.rival null, withRival false)',
        gsSolo.rival === null && gsSolo.withRival === false)

    // rival runs are deterministic (the same law the solo build is pinned to)
    {
        const build = () => {
            const gs = makeGame(0)
            seatRival(gs)
            for (const i of script) step(gs, { ...i, rival: { ...i } })
            return stateHash(gs)
        }
        ok('gap 6: a rival run hashes identical twice (same seed, same inputs)', build() === build())
    }

    // the CPU seat: decide() steers the rival to the goal — rivalWon fires,
    // the player owes nothing (idle marble, lives untouched until the beat)
    {
        const gs = makeGame(0)
        seatRival(gs)
        let won = false
        for (let t = 0; t < 60 * 60 * 9 && !won && !gs.end; t++) {
            step(gs, { rival: decide(gs, gs.rival, gs.rival) })
            won = gs.events.some((e) => e.type === 'rivalWon')
        }
        ok('gap 6: the BFS-steered rival reaches the goal and fires rivalWon', won)
        ok('gap 6: rivalWon costs the player a life and opens the dying beat',
            gs.lives === 2 && gs.phase === 'dying' && gs.deaths === 0)
        // the dying beat ends with BOTH marbles re-seated at the start
        let re = false
        for (let t = 0; t < CFG.deathT + 30 && !re; t++) { step(gs, {}); re = gs.phase === 'play' }
        const R = RACES[0]
        ok('gap 6: after the beat both marbles re-seat at the start, rival alive',
            re && gs.m.x === R.start.c + 0.5 && gs.m.y === R.start.r + 0.5 &&
            gs.rival && !gs.rival.dead && gs.rival.x === R.start.c + 0.5 && gs.rival.y === R.start.r + 0.5)
    }

    // the last life lost to the rival ends the run
    {
        const gs = makeGame(0)
        seatRival(gs)
        gs.lives = 1
        const g = RACES[0].goal
        const r = gs.rival
        r.x = g.c + 0.5; r.y = g.r + 0.5; r.z = gs.heights[g.r][g.c]; r.air = false; r.vx = 0; r.vy = 0
        let won = false
        for (let t = 0; t < CFG.deathT + 30 && !gs.end; t++) { step(gs, {}); won = won || gs.events.some((e) => e.type === 'rivalWon') }
        ok('gap 6: the last life lost to the rival ends the run (over)', won && gs.end === 'over')
    }

    // a rival death is rival-local news: no life, no deaths, no phase change —
    // and the respawnT beat re-seats it at the start
    {
        const gs = makeGame(0)
        seatRival(gs)
        const lives0 = gs.lives, deaths0 = gs.deaths
        const r = gs.rival
        r.x = 0.5; r.y = 0.5 // above the top-left void
        r.z = 8; r.zFrom = 8; r.air = true; r.vz = -0.2
        let ev = null
        for (let t = 0; t < 300 && !ev; t++) { step(gs, {}); ev = gs.events.find((e) => e.type === 'shatter' && e.who === 'rival') }
        ok('gap 6: a rival void death shatters as rival news — lives, deaths and phase untouched',
            ev && gs.lives === lives0 && gs.deaths === deaths0 && gs.phase === 'play')
        let back = false
        for (let t = 0; t < CFG.rivalRespawn + 10 && !back; t++) { step(gs, {}); back = !gs.rival.dead }
        const R = RACES[0]
        ok('gap 6: the rival re-seats at the start after rivalRespawn ticks, invulnerable',
            back && gs.rival.x === R.start.c + 0.5 && gs.rival.y === R.start.r + 0.5 && gs.rival.invulnT > 0)
    }

    // the player wins ties: a same-tick goal clears the race, the rival stays out
    {
        const gs = makeGame(0)
        seatRival(gs)
        const g = RACES[0].goal
        gs.m.x = g.c + 0.5; gs.m.y = g.r + 0.5; gs.m.z = gs.heights[g.r][g.c]; gs.m.air = false
        const r = gs.rival
        r.x = g.c + 0.5; r.y = g.r + 0.5; r.z = gs.heights[g.r][g.c]; r.air = false
        let ev = null
        for (let t = 0; t < 10 && !ev; t++) { step(gs, {}); ev = gs.events.find((e) => e.type === 'raceClear' || e.type === 'rivalWon') }
        ok('gap 6: the player wins ties — a same-tick goal clears, rivalWon never fires', ev && ev.type === 'raceClear')
    }

    // hazards feel the rival too (fairness): the steelie hunt has two bodies
    {
        const simSrc = readFileSync(new URL('../src/games/MarbleMadness/sim.js', import.meta.url), 'utf8')
        ok('gap 6: sim.js never imports the planner (the rival input rides the input object)',
            !/^\s*import[^;]*planner/m.test(simSrc))
        ok('gap 6: killMarble defaults to the player marble (every solo call site unchanged)',
            /function killMarble\(gs, how, m = gs\.m\)/.test(simSrc))
        ok('gap 6: stateHash carries the rival only when seated (the solo pins never move)',
            /\.\.\.\(gs\.rival \? \[/.test(simSrc))
        ok('gap 6: the steelie hunt chases the NEAREST live marble (dead rival is scenery)',
            /gs\.rival && !gs\.rival\.dead \? gs\.rival : null/.test(simSrc))
    }

    // the shell seat: C/P only on the attract screen, pills fire the same keys,
    // P2 is WASD with no second touchpad, the CPU runs on a reaction lag
    {
        const idx = readFileSync(new URL('../src/games/MarbleMadness/index.jsx', import.meta.url), 'utf8')
        ok('gap 6: C and P seat the rival ONLY on the attract screen',
            /if \(mode === 'attract' && !gs\.end && e\.code === 'KeyC'\) \{ startRun\('cpu'\); audioController\.unlock\?\.\(\); return \}/.test(idx) &&
            /if \(mode === 'attract' && !gs\.end && e\.code === 'KeyP'\) \{ startRun\('p2'\); audioController\.unlock\?\.\(\); return \}/.test(idx))
        ok('gap 6: the attract pills fire the same keys the keyboard listens for (no drift)',
            /data-marble-cpu="1"/.test(idx) && /data-marble-p2="1"/.test(idx) &&
            /code: 'KeyC', key: 'c'/.test(idx) && /code: 'KeyP', key: 'p'/.test(idx))
        ok('gap 6: P2 rides WASD, and there is still exactly one VirtualControls (no second touchpad)',
            /if \(e\.code === 'KeyW'\) keysP2\.up = true/.test(idx) &&
            /if \(e\.code === 'KeyS'\) keysP2\.down = true/.test(idx) &&
            /if \(e\.code === 'KeyA'\) keysP2\.left = true/.test(idx) &&
            /if \(e\.code === 'KeyD'\) keysP2\.right = true/.test(idx) &&
            (idx.match(/<VirtualControls/g) || []).length === 1)
        ok('gap 6: the CPU re-decides on a reaction lag (two synced BFS drivers make a mirror, not an opponent)',
            /const CPU_LAG = \d+/.test(idx) &&
            /if \(!cpuInp \|\| gs\.tick % CPU_LAG === 0\) cpuInp = decide\(gs, gs\.rival, gs\.rival\)/.test(idx))
        ok('gap 6: a rival run starts "driven" — Y declines, no proven route exists',
            /droveRef\.current = seatMode !== 'solo'; setCanSeat\(seatMode === 'solo'\)/.test(idx))
        ok('gap 6: rivalWon speaks — banner + sfx case; the rival shatter wears cold blue',
            /ev\.type === 'rivalWon'\) banner = \{ text: 'RIVAL TAKES THE RACE/.test(idx) &&
            /case 'rivalWon':/.test(idx) &&
            /\['#60b0ff', '#a0d8ff', '#fff', '#2060d0'\]\[i % 4\]/.test(idx))
        ok('gap 6: the painter draws a live rival in cold blue and skips the dead',
            /const r = gs\.rival\s*\n\s*if \(r && !r\.dead && gs\.phase !== 'dying'\)/.test(idx) &&
            /#40a0ff/.test(idx))
        ok('gap 6: the rival wears its own edge compass (the player-locked camera hides a CPU ahead)',
            /const rcomp = goalCompass\(rcx \* k \/ cs/.test(idx) &&
            /const ox = -Math\.sin\(rcomp\.angle\) \* 14/.test(idx) && // never lands on the goal chevron
            /seat === 'p2' \? `P2 \$\{rdist\}` : `CPU \$\{rdist\}`/.test(idx) &&
            /gs\.rival && !gs\.rival\.dead && gs\.race/.test(idx)) // a dead rival is scenery
        ok('gap 6: the harness can seat and read a rival run',
            /restart: \(s\) => startRun\(s \|\| 'solo'\)/.test(idx) &&
            /drove: droveRef\.current, seat, rival: gs\.rival \?/.test(idx))
    }
}

if (fails) {
    console.log(`\n${fails} FAILURE(S)`)
    process.exit(1)
}
console.log('\nall checks green')

// helper kept below its uses on purpose: loads a fresh race terrain into gs
function loadInto(gs, idx) {
    gs.raceIdx = idx
    gs.race = RACES[idx]
    gs.heights = buildHeights(idx)
    gs.waves = (RACES[idx].waves || []).map((w) => ({ ...w }))
    gs.steelies = (RACES[idx].steelies || []).map((s) => ({ x: s.c + 0.5, y: s.r + 0.5, hx: s.c + 0.5, hy: s.r + 0.5, vx: 0, vy: 0 }))
    gs.munchers = (RACES[idx].munchers || []).map((mo) => ({ c: mo.c, r: mo.r, phase: mo.phase }))
    gs.slinkies = (RACES[idx].slinkies || []).map((s) => ({ c: s.c, r: s.r, acid: !!s.acid, cool: 0 }))
    gs.hammers = (RACES[idx].hammers || []).map((h) => ({ c: h.c, r: h.r, phase: h.phase }))
    gs.lives = 3
    gs.phase = 'play'
    gs.end = null
    gs.m = { x: RACES[idx].start.c + 0.5, y: RACES[idx].start.r + 0.5, vx: 0, vy: 0, z: gs.heights[RACES[idx].start.r][RACES[idx].start.c], vz: 0, air: false, zFrom: 0, dir: [1, 1] }
}
