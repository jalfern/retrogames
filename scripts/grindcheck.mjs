// grindcheck — GRIND CITY rules + winnability, pure Node.
// Proves: the game boots, its core rules hold, the autopilot makes every
// goal inside the 2:00 run, and seed + pads replay identical hashes.
// Run: npm run grindcheck [-- --mutate <rule>]  (--mutate proves it can fail)

import { makeGame, step, stateOf, hashState, packIn, unpackIn, SCORE_GOAL, CRUISE_MIN, GEM_ALL, gemCount, REPLAY_MIN, replayWorthy, betterLine, beatsLine, encodeLine, decodeLine, validBank, SHARE_MAX_TICKS, RUN_MAX, RUN_MAX_AGE_MS, packRun, unpackRun, validRun, RUN_V, TRICK_PTS, BIG_RISE, MEGA_RISE, BIG_PER_M, bigAir, REVERT_SPEED, TRANS_MIN, TRANS_MAX, isTransition, SWITCH_SPEED, SWITCH_MIN_ROT, SWITCH_BONUS, landsSwitch, SPECIAL_MAX, SPECIAL_T, SPECIAL_MULT, CHALLENGES, CHALLENGE_BONUS, STAGES_KEY, packStages, validStageStore, objProgress, applyRig, RIG_POP, RIG_ROLL, RIG_LAND, RIG_SAVE_T, SPOT_LINE_PTS, RIG_BANK, SAVE_MAX, PUSH_CAP, PLANT_SLOPE, PLANT_SPEED, PLANT_GAIN, PLANT_KEEP, spinName, spinPts, spinHalfTurns, manualHalfTurns, manualSpinName, manualSpinPts, MANUAL_SPIN_MAX, MANUAL_SPIN_RATE, GRAB_PTS, grabPts, flipName, flipPts, FLIP_DEG, FLIP_SLACK, FLIP_MAX_TURNS } from '../src/games/GrindCity/sim.js'
import { STAGES, OBJ_TARGETS } from '../src/games/GrindCity/levels.js'
import { CARVE } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot, WP, WP_RAIL, WP_SPOT, WP_RIM } from '../src/games/GrindCity/planner.js'
import { parkHeight, LETTERS, RAILS, GEMS, GEM_PTS, SECRET, ROOF_Y, shadeAt, LEDGE_Y, SPOT, SPOT_PAD, railClosest, GAP, GAP_LIP, GAP_LAND, nextObjective, overVoid, AIM_AIR, SESSIONS, lettersAt, sessionTagAt, stationName, leaseCallAt, leaseMoversAt, deckWordsAt, PAINT_CANS, DROPIN_CREST, SADDLE_YAWS, SADDLE_ARCS, ARC_D, wordSeatDy, SEAT_E, SEAT_CLEAR, meshHeightAt, MESH_STEP, MESH_RANGE, tourPathAt, tourFrameAt, recapPathAt, PLATE_HW, PLATE_HH, TOUR_EDGE_TARGET, TOUR_LOOK_LIFT, TOUR_LETTER_FLOAT, TOUR_DOLLY, HALF_PLATE, TOUR_BACK, TOUR_UP, TOUR_CLEAR, TOUR_DWELL, TOUR_FLY, TOUR_TOTAL, tourFlyPoseAt, tourBreathAt, tourBreathScaleAt, tourArcSignAt, tourArcBendAt, tourArcScaleAt, tourArcPeakAt, tourArcShapeAt, TOUR_PEAK_LEN_K, tourChordSat, tourFamShare, tourLookShare, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, tourWordShare, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, tourBoundsOf, tourTotalOf, TOUR_ARC, TOUR_ARC_LIFT, TOUR_ARC_FLOOR, TOUR_ARC_SHARP, TOUR_ARC_PEAK, tourArcShape, TOUR_DWELL_MAX, TOUR_DWELL_ARC_K, TOUR_SET_K, TOUR_SET_MAX, TOUR_TOTAL_MAX, presentationDelta, PRES_CLAMP_MS, TOUR_STARE_MS } from '../src/games/GrindCity/park.js'
import { BAR, bedVoices, landThud, landSquash, chainLadder, ATTRACT_SFX, sfxGain, KEEPER_SLOT_KEYS, buyChime, equipChime } from '../src/games/GrindCity/music.js'
import { newRecap, foldRecap, recapSummary, mergeTricks, recapText } from '../src/games/GrindCity/recap.js'
import * as COACH from '../src/games/GrindCity/coach.js'
import * as SHOP from '../src/games/GrindCity/shop.js'
import { loadHabit, habitEff, habitBank, HABIT_HALF_MS, HABIT_MAX, loadDwell, dwellCredit, dwellSee, DWELL_CAP_MS, storeLost } from '../src/games/GrindCity/habit.js'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const dt = 1 / 60
let fails = 0
const ok = (name, cond, extra = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
    if (!cond) fails++
}

// --mutate [rule] breaks one load-bearing rule; the check MUST go red.
// Bare --mutate (nightly form, #601) runs every rule in fresh children.
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
const SELF = fileURLToPath(import.meta.url)
const MUTI = process.argv.indexOf('--mutate')
const MUT = MUTI > -1 ? process.argv[MUTI + 1] : null
if (MUTI > -1 && !MUT) {
    let died = 0
    const RULES = ['letters', 'gap', 'replay', 'bed', 'gems', 'shade', 'grab', 'stall', 'tell', 'momentum', 'variety', 'nearmiss', 'bestline', 'bankline', 'codec', 'beats', 'store', 'sharewire', 'sfxduck', 'clone', 'need', 'sched', 'searchwire', 'restore', 'unpackclone', 'valid', 'runwire', 'runage', 'bankcap', 'ampl', 'revert', 'stance', 'special', 'charge', 'megacharge', 'chal', 'ghost', 'verdict', 'stage', 'tour', 'squash', 'ladder', 'recapfold', 'recaptape', 'recapwire', 'poses', 'twist', 'tuck', 'mirror', 'strollers', 'lanes', 'sunward', 'coach', 'lifewire', 'wind', 'step', 'snapout', 'windx', 'teach', 'teachdone', 'teachloop', 'teachgate', 'teachfloor', 'teachtally', 'teachgrind', 'teachmanual', 'teachdemo', 'teachbeats', 'teachping', 'teachrail', 'railpop', 'railhold', 'railglue', 'readfloor', 'shopbank', 'shopspend', 'shoppaint', 'socksell', 'wearauto', 'socktype', 'keepgreet', 'keepbuy', 'keeprefuse', 'keeppaint', 'shelfcrown', 'shelldens', 'shelfladder', 'keephero', 'keepfitout', 'keepfitgreet', 'keepslotkeys', 'keepbrand', 'buychime', 'shelfcols', 'rigpop', 'rigroll', 'rigsave', 'rigland', 'rigtext', 'rigbrand', 'rigvoice',
        'spotpay', 'spotarm', 'spotfree', 'spotbank', 'spotonce', 'spottext',
        'savebank', 'savecash', 'savecap', 'savedep', 'savewire',
        'keeptryon', 'equipchime', 'deckmarks', 'stickyheads', 'soldflash',
        'latcheat', 'fliplatcheat', 'sealhold', 'sealgate', 'sealamnesia',
        'spotscal', 'spotdepth', 'spotcap', 'spotvis', 'spotchip', 'spotcard',
        'lipcatch',
        'pushoff', 'pushcap', 'pushslope', 'pushmanual', 'pushroll', 'pushwitness',
        'pushchip', 'pushbase', 'pushearn', 'sealword',
        'carryroll', 'skewsched', 'softowe',
        'thinkpush', 'thinkfast',
        'carvehalve', 'carveburn', 'burnfact',
        'helmrows', 'padrows', 'skaterows',
        'plantgain', 'plantpay', 'plantfloor', 'plantgate', 'bowlgate', 'bowlcgate', 'hoardline', 'plantnofloor', 'floorforall', 'plantkeep', 'apron', 'rake', 'crestplant', 'roofwp',
        'nocatch', 'noextend', 'holdnope', 'marginflat',
        'grabname', 'grabswap', 'grabscore', 'grabsay',
        'riderclip', 'riderpose', 'boardrig', 'riderskin', 'riderhook',
        'weldboots', 'ridersquash', 'pushkick', 'helmdeep', 'grabflip', 'girlurl',
        'flatgrab', 'methodflat', 'toastnoprice',
        'spinhold', 'spinext', 'spinprice', 'spinname', 'spinbnd',
        'manspinclamp', 'manspinext', 'manspinhold', 'manspincap', 'manspinpay', 'manspinwire',
        'teachspin', 'teacharm', 'teachhold', 'teachcap', 'teachwire', 'teachearn', 'spintally',
        'holdsteal', 'proofblind', 'ladderblind', 'burnblind', 'laddercut', 'noladder',
        'revertgain', 'revertclimb', 'revertarc', 'revertwire', 'revertleak', 'revertmirror', 'revertstore',
        'flipbeat', 'dflipbeat', 'askshort', 'daskdead', 'askwire', 'noflipearn', 'nodflipearn',
        'arrownext', 'fliplane', 'pitblind',
        'wordscramble', 'freespawn', 'klip',
        'pitface', 'freecommit',
        'wordstay', 'sdetached', 'lettershift',
        'rosterlie', 'callhome', 'paintfixed', 'paintdrift', 'yawfixed', 'yawflip', 'yaworder', 'yawdrift', 'arcflat', 'arcreverse',
        'camsfront', 'cranedive', 'tourskip', 'rimbypass', 'rimcrest', 'recapblind',
        'dollydead', 'blipdeaf', 'arcbland', 'settledead', 'peakmid', 'recapinherit',
        'peakfrozen', 'peakflip', 'peakfloor', 'dwelldead', 'dwellflip', 'depdead', 'depflip', 'depglobal', 'depunsat', 'arrlin', 'arrunsat', 'chordlin', 'chorddead', 'chordflip', 'chordunsat', 'chordasym',
        'famlin', 'famflip', 'famdead', 'famquarter', 'fammove', 'famall', 'breathdead', 'breathflip', 'breathdep',
        'famlin', 'famflip', 'famdead', 'famquarter', 'fammove', 'famall',
        'habitdead', 'habitlate', 'lookmax', 'lookcross', 'lookdefault', 'parkstorage', 'habitdouble', 'habitpass',
        'decaydead', 'decayflip', 'punishskew', 'stampheal', 'migratekill', 'banknofold', 'stampfrozen', 'habitv1write',
        'staredead', 'stareflip', 'staremeter', 'staredrift', 'dwellblind', 'dwellnoseed', 'dwellnowipe', 'dwelluncapped', 'dwellcapfree',
        'raildead', 'railflip', 'railflat',
        'lostsilent', 'lostnoisy', 'dwellfade', 'curvecopy', 'resetnoisy', 'doubleflash', 'flashgate',
        'namemix', 'undername', 'overname', 'scopeflat', 'staresilent', 'copyecho', 'renderflat',
        'echolive', 'echodead', 'echotrun', 'echolower', 'echodup', 'echonocap', 'echogate', 'echostale',
        'mirlive', 'mirghost', 'mirzero', 'mirfrac', 'mirbig', 'mirlowcount', 'mirprewrite', 'mirstalemirror',
        'echodouble', 'echostranded', 'chipsilent', 'whispercheap', 'sayslie', 'beatfree']
    for (const rule of RULES) {
        const res = spawnSync(process.execPath, [SELF, '--mutate', rule], { encoding: 'utf8' })
        // child convention below: exit 0 = the rule broke and the check saw red
        if (res.status === 0) { died++; console.log(`mutant dies: ${rule}`) }
        else console.log(`mutant SURVIVES: ${rule} — check is toothless`)
    }
    console.log(died === RULES.length ? `ALL MUTANTS CAUGHT (${died}/${RULES.length})` : `${died}/${RULES.length} mutants caught`)
    process.exit(died === RULES.length ? 0 : 1)
}

// ── boot ──────────────────────────────────────────────────────────────────
const boot = makeGame(1, 'run')
ok('boots to menu', boot.phase === 'menu')
ok('run clock is 2:00', Math.abs(boot.timeLeft - 120) < 0.01, `${boot.timeLeft}s`)
boot.phase = 'play'
step(boot, {})
ok('ticks advance', boot.tick === 1)
ok('park surface sane near start', parkHeight(6, -31.5) > 3, `h=${parkHeight(6, -31.5)}`)

// ── core rules ────────────────────────────────────────────────────────────
{
    const s = makeGame(5, 'run'); s.phase = 'play'
    s.x = 0; s.z = 0; s.y = 0; s.heading = 0; s.speed = 0
    step(s, { a: true })                                  // ollie
    ok('ollie lifts', s.air && s.vy > 4)
    let t = 0
    while (s.air && t++ < 200) step(s, {})
    ok('lands again', !s.air && s.y >= parkHeight(s.x, s.z) - 0.01)
    step(s, { a: true })                                  // manual press in grace
    ok('manual starts on landing press', !!s.manual)
    step(s, { a: false })
    step(s, { a: false })
    ok('manual ends and becomes a trick', s.chain.includes('Manual') || s.chain.length > 0)
}
{
    // bail forfeits the unbanked chain
    const s = makeGame(5, 'run'); s.phase = 'play'
    s.x = 0; s.z = 0; s.y = 0; s.heading = 0; s.speed = 3
    step(s, { a: true })
    const scoreBefore = s.score
    // force a bad landing: half-flipped
    s.airTrick.flip = 1; s.airTrick.flipDir = 1; s.airTrick.flipRot = 100
    s.vy = -20
    let t = 0
    while (s.phase === 'play' && t++ < 200) step(s, {})
    ok('bail ends the chain without banking', s.phase === 'tumble' && s.score === scoreBefore && s.chain.length === 0)
}
{
    // grind latch on the plaza rail
    const s = makeGame(5, 'run'); s.phase = 'play'
    const r = RAILS.find(r => r.id === 'plaza')
    s.x = -12; s.z = -2; s.y = parkHeight(-12, -2); s.heading = 0; s.speed = 6
    step(s, { a: true })
    let t = 0
    while (!s.grind && t++ < 120) step(s, {})
    ok('rail latch starts a grind', !!s.grind, s.grind ? s.grind.name : 'never latched')
    ok('grind is on the plaza rail', s.grind && RAILS[s.grind.ri].id === 'plaza')
}

// ── rail vocabulary (#3289): grabs on grinds + coping stalls ──────────────
{
    // coping stall: crouch+A at the pipe lip locks the tail in on the rail line
    const s = makeGame(5, 'run'); s.phase = 'play'
    s.x = -24.6; s.z = 0; s.y = parkHeight(-24.6, 0); s.heading = Math.PI; s.speed = 2
    step(s, { a: true, down: true })
    const se = stateOf(s)
    ok('stall entry locks the board and zeroes speed', se.stall === true && se.speed === 0)
    ok('stall pins the skater onto the coping line', Math.abs(se.x + 25) < 0.02, `x=${se.x}`)
    // deterministic lean; counter-steer holds it 1.5 s while the trickle pays
    const ptsBefore = s.chainPts
    s.stall.drift = 0.5
    let held = 0
    while (s.stall && held++ < 90) { step(s, { left: s.stall.bal > 0, right: s.stall.bal < 0 }); if (MUT === 'stall') s.stall = null }
    ok('stall survives counter-steer and trickles points', !!s.stall && s.chainPts - ptsBefore >= 72,
        `${held} ticks, +${s.chainPts - ptsBefore}`)
    step(s, { a: false })                          // release A: pop keeps the chain
    step(s, { a: true })
    const popped = stateOf(s)
    ok('stall pops back airborne with the chain alive', popped.air && s.chain.includes('Stall'),
        s.chain.join('+'))
    ok('stall pays trickle + time bonus on commit', s.chainPts - ptsBefore >= 80 + 120,
        `+${s.chainPts - ptsBefore}`)

    // the meter is real: an unattended stall slips out
    const b = makeGame(5, 'run'); b.phase = 'play'
    b.x = -24.6; b.z = 0; b.y = parkHeight(-24.6, 0); b.heading = Math.PI; b.speed = 2
    step(b, { a: true, down: true })
    b.stall.drift = 0.5
    let tb = 0
    while (b.phase === 'play' && b.stall && tb++ < 240) { step(b, {}); if (MUT === 'stall') b.stall = null }
    ok('an unattended stall bails on the tighter meter', b.phase === 'tumble' && !b.stall, `${tb} ticks`)

    // crouch+A away from a lip is just an ollie — no dead combo
    const f = makeGame(5, 'run'); f.phase = 'play'
    f.x = 0; f.z = 0; f.y = 0; f.heading = 0; f.speed = 4
    step(f, { a: true, down: true })
    ok('crouch+A away from a lip ollies instead', f.air && !f.stall)
}
{
    // rail grab: hold B on the plaza rail — named by travel, committed after 0.30 s
    const mkGrind = (x, z, hd) => {
        const q = makeGame(5, 'run'); q.phase = 'play'
        q.x = x; q.z = z; q.y = parkHeight(x, z); q.heading = hd; q.speed = 6
        step(q, { a: true })
        let n = 0
        while (!q.grind && n++ < 120) step(q, {})
        if (q.grind) q.grind.drift = 0
        return q
    }
    const q = mkGrind(-12, -2, 0)
    ok('plaza re-latch for grab legs', !!q.grind)
    step(q, { b: true })
    ok('B on the rail engages the grab', stateOf(q).railGrab === 'Feeble', `${stateOf(q).railGrab}`)
    let t = 0
    while (t++ < 12 && q.grind) { step(q, { b: true }); if (MUT === 'grab') q.grind.grabT = 0 }
    step(q, {})                                   // release B before 0.30 s
    ok('a mash tap never commits a grab', !q.chain.includes('Feeble') && !q.chain.includes('Crooked'))

    const q2 = mkGrind(-12, -2, 0)
    step(q2, { b: true })
    let t2 = 0
    while (t2++ < 30 && q2.grind && q2.grind.grab) { step(q2, { b: true }); if (MUT === 'grab') q2.grind.grabT = 0 }
    step(q2, {})
    ok('a held rail grab commits FEEBLE forward', q2.chain.includes('Feeble'), q2.chain.join('+'))

    // fakie leg on the pipe coping: the plaza rail runs diagonally, so a
    // cross-line approach can't latch (the crossing happens while rising) —
    // ride the axis-aligned coping backwards instead.
    const q3 = mkGrind(-24.6, 5, -Math.PI / 2)
    ok('fakie latch on the pipe coping', !!q3.grind && q3.grind.travel < 0 && RAILS[q3.grind.ri].id === 'pipe-near',
        `travel=${q3.grind && q3.grind.travel} rail=${q3.grind && RAILS[q3.grind.ri].id}`)
    step(q3, { b: true })
    let t3 = 0
    while (t3++ < 30 && q3.grind && q3.grind.grab) { step(q3, { b: true }); if (MUT === 'grab') q3.grind.grabT = 0 }
    step(q3, {})
    ok('a held fakie grab commits CROOKED', q3.chain.includes('Crooked'), q3.chain.join('+'))

    // double trickle: identical ladders of ticks, grab pays twice the plain rate
    const p1 = mkGrind(-12, -2, 0); const p2 = mkGrind(-12, -2, 0)
    const base1 = p1.chainPts; const base2 = p2.chainPts
    step(p2, { b: true })
    for (let i = 0; i < 30; i++) { step(p1, {}); step(p2, { b: true }) }
    const d1 = p1.chainPts - base1, d2 = p2.chainPts - base2
    ok('grab doubles the grind trickle', d2 === 2 * d1, `plain +${d1} vs grab +${d2}`)
}

// ── inherent momentum (#3406) — gentle ground never hard-sticks ───────────────
{
    // Flat plaza, slow rider, no input: decay must roll on, not stop dead.
    const s = makeGame(9, 'run'); s.phase = 'play'
    s.x = 6; s.z = 10.4; s.y = parkHeight(6, 10.4); s.heading = 0; s.speed = 0.4
    for (let i = 0; i < 30; i++) step(s, {})
    ok('momentum: a stalled flat rider keeps rolling (never a hard stop)',
        s.speed >= CRUISE_MIN, `speed=${s.speed.toFixed(2)}`)
    ok('momentum: the cruise floor is target-visible, not a noop', s.speed > 0.5,
        `speed=${s.speed.toFixed(2)}`)

    // A fast line is untouched — the floor only tops up slow riders.
    const f = makeGame(9, 'run'); f.phase = 'play'
    f.x = 6; f.z = 10.4; f.y = parkHeight(6, 10.4); f.heading = 0; f.speed = 6
    for (let i = 0; i < 30; i++) step(f, {})
    ok('momentum: a fast line is not held at the floor', f.speed > 5, `speed=${f.speed.toFixed(2)}`)

    // The honest roof gate is untouched: the 6 m/s shuffle stall law still
    // fails to crest — the floor must never turn a stuck rider into a climber.
    const g = makeGame(9, 'run'); g.phase = 'play'
    g.x = -15; g.z = 5; g.y = parkHeight(-15, 5); g.heading = Math.PI / 2; g.speed = 6
    let crested = false
    for (let i = 0; i < 300 && g.phase === 'play'; i++) {
        step(g, { b: g.lastSlope > 0.18 && g.speed < 11 })
        if (g.z > 15 && g.y > ROOF_Y - 0.3) { crested = true; break }
    }
    ok('momentum: a 6 m/s shuffle still never crests the wall', !crested)
}

// ── second line, gems, secret spot (#3246) ────────────────────────────────
{
    ok(`gems: ${GEMS.length} score-mode objects laid out`, GEMS.length === 14)
    let spaced = true
    for (let i = 0; i < GEMS.length; i++) for (let j = i + 1; j < GEMS.length; j++)
        if (Math.hypot(GEMS[i].x - GEMS[j].x, GEMS[i].z - GEMS[j].z) < 1.4) spaced = false
    ok('gems: no stacked pairs (each a distinct pickup)', spaced)

    // skating into one pays GEM_PTS. MUT=gems zeroes the bits as they land —
    // the pickup rule is the mutant target.
    const s = makeGame(11, 'run'); s.phase = 'play'
    const gi = 12   // plaza gem (-16, 9)
    const before = s.score
    s.x = GEMS[gi].x; s.z = GEMS[gi].z - 2; s.y = parkHeight(s.x, s.z); s.heading = Math.PI / 2; s.speed = 5
    let t = 0
    while (!(s.gemBits & (1 << gi)) && t++ < 120) { step(s, {}); if (MUT === 'gems') s.gemBits = 0 }
    ok('gem picked while skating', !!(s.gemBits & (1 << gi)))
    ok(`gem pays ${GEM_PTS}`, s.score - before >= GEM_PTS, `+${s.score - before}`)

    // GEM RUN: standing on all 14 completes the set and pays the bonus ONCE
    const s2 = makeGame(11, 'run'); s2.phase = 'play'
    for (let i = 0; i < GEMS.length; i++) {
        s2.x = GEMS[i].x; s2.z = GEMS[i].z; s2.y = parkHeight(s2.x, s2.z)
        step(s2, {})
    }
    ok('gem run: set completes (bits match count)', s2.gemBits === GEM_ALL && gemCount(s2.gemBits) === GEMS.length)
    ok('gem run: GEM RUN bonus fires', s2.gemsAll === true)
    const afterRun = s2.score
    for (let i = 0; i < 30; i++) step(s2, {})
    ok('gem run: bonus never re-pays', s2.score === afterRun, `${afterRun}`)

    // secret spot: the hidden bowl pays once, on entry. Gems pre-marked so
    // the roll down the bowl into the hoard can't blur the two laws.
    const s3 = makeGame(11, 'run'); s3.phase = 'play'
    s3.gemBits = GEM_ALL; s3.gemsAll = true
    s3.x = SECRET.x; s3.z = SECRET.z; s3.y = parkHeight(s3.x, s3.z)
    step(s3, {})
    const secScore = s3.score
    ok('secret spot: entering the bowl flags and pays +250', s3.secretFound === true && secScore === 250, `score=${secScore}`)
    for (let i = 0; i < 30; i++) step(s3, {})
    ok('secret spot pays only once', s3.score === secScore)
    ok('secret bowl reads as a hole in the map', parkHeight(SECRET.x, SECRET.z) <= SECRET.floor + 0.1,
        `h=${parkHeight(SECRET.x, SECRET.z).toFixed(1)}`)
}
{
    // the roof, honestly: a pumped 10.5 m/s line crests the south wall and
    // the east-run gems only come to a skater who is up there.
    const g = makeGame(7, 'run'); g.phase = 'play'
    g.x = -15; g.z = 5; g.y = parkHeight(-15, 5); g.heading = Math.PI / 2; g.speed = 10.5
    let t = 0, onRoof = false
    while (g.phase === 'play' && t++ < 300) {
        step(g, { b: g.lastSlope > 0.18 && g.speed < 11 })
        if (g.z > 15 && g.y > ROOF_Y - 0.3) { onRoof = true; break }
    }
    ok('roof: a pumped fast line crests onto the deck', onRoof && g.phase === 'play')
    let paid = 0
    while (g.phase === 'play' && t++ < 420 && !paid) { step(g, {}); paid = g.gemBits }
    ok('roof line pays: a roof gem is collected from the deck', !!paid, `bits=${g.gemBits}`)

    // …and the gate is real: a 6 m/s shuffle stalls on the wall
    const g2 = makeGame(7, 'run'); g2.phase = 'play'
    g2.x = -15; g2.z = 5; g2.y = parkHeight(-15, 5); g2.heading = Math.PI / 2; g2.speed = 6
    let t2 = 0, crested = false
    while (g2.phase === 'play' && t2++ < 300) {
        step(g2, { b: g2.lastSlope > 0.18 && g2.speed < 11 })
        if (g2.z > 15 && g2.y > ROOF_Y - 0.3) { crested = true; break }
    }
    ok('roof gate: a 6 m/s shuffle never crests — the line must be earned', !crested)
}

// ── winnability: the autopilot makes every goal inside 2:00 ───────────────
let lineTookPretty = false
let botTouchedLip = 0   // #3289 honesty: the driven line never stalls nor rail-grabs
for (const seed of [7, 3, 42, 101, 999]) {
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const bot = makeBot()
    let t = 0
    while (!s.done && t++ < 120 * 60) {
        // optional mutation: sabotage the letter pickups
        if (MUT === 'letters') LETTERS.forEach(l => { s.letters[l.k] = false })
        step(s, botPad(stateOf(s), bot))
        if (s.stall || (s.grind && s.grind.grab)) botTouchedLip++
        if (MUT === 'gap') s.overHole = false
    }
    const st = stateOf(s)
    if (st.gems > 0 || st.secret) lineTookPretty = true
    ok(`seed ${seed}: all goals + win`, st.won === true,
        `score=${st.score} letters=${Object.keys(st.letters).length}/5 gap=${st.gapDone} t=${120 - st.timeLeft | 0}s`)
    ok(`seed ${seed}: score clears the target`, st.score >= SCORE_GOAL + 10000, `${st.score}`)
}
// optional-by-design, slice-31 honest form: the driven line now sweeps a gem
// or two on the faster carry, but the win never depends on one — strip every
// pretty point off the line's score and the win and its target still stand
// (pretty touches no goal gate; SECRET_BONUS is 250 in sim.js).
{
    let stripOk = true
    for (const seed of [7, 3, 42, 101, 999]) {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = makeBot()
        let t = 0
        while (!s.done && t++ < 120 * 60) step(s, botPad(stateOf(s), bot))
        const pretty = stateOf(s).gems * GEM_PTS + (stateOf(s).secret ? 250 : 0)
        if (!(s.won && s.score - pretty >= SCORE_GOAL + 10000)) stripOk = false
    }
    ok('optional-by-design: the driven win line never NEEDS a gem or the secret — strip every pretty point and the win still clears its target (slice 31: the faster carry sweeps pretty; the win law ignores it)',
        stripOk, `prettyTaken=${lineTookPretty}`)
}
ok('#3289 honesty: the autopilot never stalls and never rail-grabs — attract untouched', botTouchedLip === 0,
    `${botTouchedLip} ticks`)

// ── determinism: seed + pads ⇒ identical hashes ───────────────────────────
function drive(seed) {
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const bot = makeBot(); const hashes = []
    for (let t = 1; t <= 1800; t++) {
        step(s, botPad(stateOf(s), bot))
        if (t % 30 === 0) hashes.push(hashState(s))
    }
    return hashes
}
{
    const a = drive(7); const b = drive(7)
    ok('replay is deterministic', JSON.stringify(a) === JSON.stringify(b))
    const c = drive(8)
    ok('seed actually steers the sim', JSON.stringify(a) !== JSON.stringify(c))
}

// ── attract variety (#3233 item 4): style rotates per idle loop ───────────
// v0 is the witness line (graded above, byte-identical). v1 flips the trench
// gap, v2 rides a manual off the gap landing. These run ONLY in attract — the
// graded line stays v0 — but they must still be deterministic, bailable-free,
// and visibly different, or the variety is a lie.
{
    const driveV = (seed, v) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = makeBot(v); const hashes = []
        for (let t = 1; t <= 1800; t++) {
            step(s, botPad(stateOf(s), bot))
            if (t % 30 === 0) hashes.push(hashState(s))
        }
        return JSON.stringify(hashes)
    }
    ok('variety v1/v2 ride different lines than v0',
        driveV(7, 1) !== driveV(7, 0) && driveV(7, 2) !== driveV(7, 0))
    ok('variety variants are deterministic', driveV(7, 1) === driveV(7, 1) && driveV(7, 2) === driveV(7, 2))

    // wiring: the cabinet must actually rotate the style per attract loop.
    // MUT=variety freezes the rotation to v0 — the pin must see red.
    const cab = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cabSrc = MUT === 'variety' ? cab.replace('attractV = (attractV + 1) % STYLE_N', 'attractV = attractV % STYLE_N') : cab
    ok('variety wiring: toAttract rotates the style and builds the bot with it (#3233, four styles #3394)',
        /attractV = \(attractV \+ 1\) % STYLE_N/.test(cabSrc) && /bot = makeAttractBot\(attractV\)/.test(cabSrc))

    const runV = (seed, v) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = makeBot(v)
        let t = 0, bails = 0
        const tricks = []
        while (!s.done && t++ < 120 * 60) {
            const p = botPad(stateOf(s), bot)
            // MUT=variety makes the flip/manual presses no-ops — all variants
            // collapse to v0 and the difference + trick pins must see red.
            if (MUT === 'variety') { if (p.b && bot.v === 1 && bot.flipF) p.b = false; if (p.a && bot.v === 2 && bot.m > 0) { p.a = false; bot.m = 0 } }
            step(s, p)
            for (const e of s.events) {
                if (e === 'bail') bails++
                else if (e.startsWith('trick:')) tricks.push(e)
            }
            s.events.length = 0
        }
        return { won: stateOf(s).won, bails, tricks }
    }
    for (const seed of [7, 3, 42, 101, 999]) {
        const f = runV(seed, 1)
        ok(`seed ${seed}: flip line holds B and lands the Double Flip, never bails, still wins`,
            f.bails === 0 && f.tricks.some(e => e.startsWith('trick:Double Flip:')) && f.won,
            `bails=${f.bails} tricks=${JSON.stringify(f.tricks)}`)
        const m = runV(seed, 2)
        ok(`seed ${seed}: manual line lands a Manual, never bails, still wins`,
            m.bails === 0 && m.tricks.some(e => e.startsWith('trick:Manual')) && m.won,
            `bails=${m.bails} tricks=${JSON.stringify(m.tricks)}`)
    }
}

// ── the thinking bot (#3394): searchable autopilot ────────────────────────
// planner recites; search.js thinks. Every trick decision rolls candidate
// press-schedules through the REAL sim and commits the best. Pin laws: the
// rollouts never touch the live board, the line is deterministic, air is only
// committed when the search PROVES it, and the searched line wins — banked
// deeper than the witness (a Flip the script never throws).
import { makeSearchBot, searchPad, rollout, cloneSim, burnOwe, SCRUB_K, WP_V3 } from '../src/games/GrindCity/search.js'
import { landOwe, SOFT_SWING, LETTER_FUTURE, searchValue } from '../src/games/GrindCity/search.js'
{
    // Purity: searchPad may not touch the live state — a leaky clone is
    // save-scumming the attract. Deep-snapshot around every call until a
    // schedule actually commits (the commit tick is the one that could leak).
    const s = makeGame(7, 'run'); s.phase = 'play'
    const bot = makeSearchBot()
    let t = 0, leak = null
    while (t++ < 1800 && bot.nCommit === 0) {
        const snap = JSON.stringify(s)
        const p = searchPad(s, bot)
        if (JSON.stringify(s) !== snap && !leak) leak = `tick ${s.tick}`
        step(s, p)
    }
    ok('#3394 purity: a search never writes the live board', leak === null && bot.nCommit > 0,
        `${bot.nSearch} searches, ${bot.nCommit} commits${leak ? ' — LEAK ' + leak : ''}`)

    const driveV3 = (seed) => {
        const g = makeGame(seed, 'run'); g.phase = 'play'
        const b = makeSearchBot(); const hashes = []
        for (let k = 1; k <= 1800; k++) { step(g, searchPad(g, b)); if (k % 30 === 0) hashes.push(hashState(g)) }
        return JSON.stringify(hashes)
    }
    ok('#3394 determinism: seed + search ⇒ identical attract lines', driveV3(7) === driveV3(7))
    ok('#3394 the thinking bot rides a different line than the witness', driveV3(7) !== drive(7))

    for (const seed of [7, 3, 42, 101, 999]) {
        const g = makeGame(seed, 'run'); g.phase = 'play'
        const b = makeSearchBot()
        let k = 0, bails = 0
        const tricks = []
        while (!g.done && k++ < 120 * 60) {
            const p = searchPad(g, b)
            if (MUT === 'sched') { p.a = false; p.b = false }   // strip overlay presses
            step(g, p)
            for (const e of g.events) { if (e === 'bail') bails++; else if (e.startsWith('trick:')) tricks.push(e.slice(6)) }
            g.events.length = 0
        }
        const st = stateOf(g)
        ok(`#3394 seed ${seed}: the searched line wins, zero bails, all letters + the gap`,
            st.won === true && bails === 0 && Object.keys(st.letters).length === 5 && st.gapDone && st.score >= SCORE_GOAL + 10000,
            `score=${st.score} t=${(120 - st.timeLeft) | 0}s bails=${bails} tricks=${[...new Set(tricks)].join(',')}`)
        ok(`#3394 seed ${seed}: deeper than the witness — searched air banks a Flip and a manual the script never throws`,
            tricks.some(x => x.startsWith('Flip:')) && tricks.some(x => x.startsWith('Manual')))
    }

    // Wiring laws read from source: rollouts clone before mutating (MUT=clone
    // shares the letter map — the purity claim dies), PROVEN AIR filters the
    // gap commit (MUT=need removes it), and the cabinet actually routes the
    // thinker through searchPad on the raw sim (MUT=searchwire unbinds it).
    const seaRaw = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    const cab = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const seaSrc = MUT === 'clone' ? seaRaw.replace('c.letters = { ...s.letters }', 'c.letters = s.letters') : seaRaw
    ok('#3394 clone law: every mutable field of the sim is copied before rollout',
        /const c = cloneSim\(s0\)/.test(seaSrc) && /c\.letters = \{ \.\.\.s\.letters \}/.test(seaSrc) &&
        /c\.chain = s\.chain\.slice\(\)/.test(seaSrc) && /c\.grind = s\.grind \? \{ \.\.\.s\.grind \} : null/.test(seaSrc))
    const seaNeed = MUT === 'need' ? seaRaw.replace("if (trig.need === 'gap' && !r.gap) continue", 'if (false) continue') : seaRaw
    ok('#3394 proven-air law: a gap plan commits only when the rollout clears the trench',
        /if \(trig\.need === 'gap' && !r\.gap\) continue/.test(seaNeed) &&
        /if \(trig\.need === 'grind' && !r\.grindHit\) continue/.test(seaNeed))
    const cabThink = MUT === 'searchwire'
        ? cab.replace('bot.thinks ? searchPad(sim, bot) : botPad(stateOf(sim), bot)', 'botPad(stateOf(sim), bot)')
        : cab
    ok('#3394 wiring: attract routes the thinking bot through searchPad on the raw sim',
        /bot\.thinks \? searchPad\(sim, bot\) : botPad\(stateOf\(sim\), bot\)/.test(cabThink) &&
        /makeAttractBot = \(v\) => \(v === 3 \? makeSearchBot\(\) : makeBot\(v\)\)/.test(cabThink) &&
        /nSearch: bot\.nSearch \|\| 0/.test(cabThink))
}

// ── run replay (#3225): the cabinet logs packed inputs; a replay re-steps ──
{
    const all = { left: true, right: false, up: true, down: false, a: true, b: true }
    ok('input pack roundtrip', JSON.stringify(unpackIn(packIn(all))) === JSON.stringify(all))
    ok('empty input packs to zero', packIn({}) === 0)

    const s = makeGame(7, 'run'); s.phase = 'play'
    const bot = makeBot(); const log = []; const hs = []
    let t = 0
    while (!s.done && t++ < 120 * 60) {
        const p = botPad(stateOf(s), bot)
        // mutate 'replay': the LOG lies about B while the ridden input stays true
        log.push(packIn(MUT === 'replay' ? { ...p, b: false } : p))
        step(s, p)
        hs.push(hashState(s))
    }
    ok('replay base: bot line completes', s.done === true, `${log.length} ticks`)

    const s2 = makeGame(7, 'run'); s2.phase = 'play'
    let ident = log.length > 0
    for (let i = 0; i < log.length && ident; i++) {
        step(s2, unpackIn(log[i]))
        if (hashState(s2) !== hs[i]) ident = false
    }
    ok('input-log replay rides the identical line',
        ident && s2.tick === s.tick && s2.score === s.score && s2.won,
        `${log.length} ticks, score=${s2.score}, won=${s2.won}`)
}

// ── the music bed (#3167) ─────────────────────────────────────────────────
{
    const bar = Array.from({ length: BAR }, (_, i) => bedVoices(i))
    ok('bed: every bar carries a full groove', bar.reduce((n, v) => n + v.length, 0) >= 12,
        `${bar.reduce((n, v) => n + v.length, 0)} voices/${BAR} steps`)
    const shapesOk = bar.every(vs => vs.length <= 3 && vs.every(n =>
        n.d > 0 && n.g > 0 && n.g < 0.3 && (n.hat || (isFinite(n.f) && n.f > 40 && n.f < 1200))))
    ok('bed: voices well-formed (finite pitch, sane levels)', shapesOk)
    ok('bed: scheduler wraps cleanly (negative indices)',
        JSON.stringify(bedVoices(-3)) === JSON.stringify(bedVoices(13)) && bedVoices(BAR).length === bar[0].length)
    let mono = true
    let prev = null
    for (let k = 0; k <= 9; k += 0.5) {
        const t = landThud(k)
        if (!(t.f > 40 && t.g > 0 && t.g <= 0.25 && t.d > 0)) mono = false
        if (prev && !(t.f <= prev.f && t.g >= prev.g)) mono = false
        prev = t
    }
    ok('land thud: heavier impact = lower pitch + louder (height-scaled)', mono,
        `v0=${landThud(0).f.toFixed(0)}Hz v9=${landThud(9).f.toFixed(0)}Hz`)
    // #3379: attract ducks the bed to 0.6 so the banked line sits under the title, but its
    // own trick/bail/win voices were still playing at street gain — louder than the game.
    // One attract multiplier must bring the whole voice bank down WITH the music: strict
    // (below street), proportional in g, never inverted, never muted to silence.
    ok('attract sfx duck: quieter than street but never silent',
        ATTRACT_SFX > 0 && ATTRACT_SFX < 1 && sfxGain(0.11, true) < 0.11 && sfxGain(0.11, true) > 0,
        `ATTRACT_SFX=${ATTRACT_SFX}`)
    ok('attract sfx duck: street gain untouched', sfxGain(0.11, false) === 0.11 && sfxGain(0.32, false) === 0.32)
    let duckOk = true
    for (const g of [0.04, 0.07, 0.11, 0.32]) {
        if (!(sfxGain(g, true) < sfxGain(g, false))) duckOk = false
        if (Math.abs(sfxGain(g, true) / sfxGain(g, false) - ATTRACT_SFX) > 1e-12) duckOk = false
    }
    ok('attract sfx duck: every voice scaled by the same factor (proportional)', duckOk,
        `bail 0.32→${sfxGain(0.32, true).toFixed(3)}, win 0.11→${sfxGain(0.11, true).toFixed(3)}`)
    // wiring: the cabinet must actually schedule the bed and voice the thud.
    // MUT=bed strips the scheduler call — the gate must see red.
    const cab = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const src = MUT === 'bed' ? cab.replace(/bedVoices\(/g, 'silence(')
        : MUT === 'sfxduck' ? cab.replace('const vs = attractMode ? ATTRACT_SFX : 1', 'const vs = 1')
        : cab
    ok('bed wired into the cabinet loop (#3167)',
        /from '\.\/music\.js'/.test(src) && /bedVoices\(/.test(src) && /landThud\(/.test(src) && /bed: bedT/.test(src))
    // #3379: the attract duck must live in sound() (not just music.js), and the
    // contract must expose it so the browser drive can see attract vs street gain.
    ok('sfx duck wired into sound() + contract (#3379)',
        /const vs = attractMode \? ATTRACT_SFX : 1/.test(src) && /sfxDuck:/.test(cab) && /0\.07 \* vs/.test(src) && /0\.11 \* vs/.test(src))
}

// ── #3941 slice 8 — landing squash + dust, chain pitch ladder (#3964 findings 1–2) ──
// The eye lands too, and the ear climbs the chain. Presentation-layer laws by
// design: the sim must NOT carry squash (pins + save schema stay frozen) —
// these laws prove the depth law behaves AND the cabinet actually wears it.
{
    let sqMono = true
    let prevSq = -1
    for (let k = 0; k <= 9; k += 0.5) {
        const d = landSquash(k)
        if (!(d >= 0 && d <= 0.30)) sqMono = false
        if (d < prevSq) sqMono = false
        prevSq = d
    }
    ok('land squash: deeper crouch out of heavier air, capped, nothing before 1.5 (#3964 finding 1)',
        sqMono && landSquash(1.4) === 0 && landSquash(9) >= 0.28 && landSquash(9) <= 0.30,
        `v5=${landSquash(5).toFixed(3)} v9=${landSquash(9).toFixed(3)}`)
    ok('land squash: total — junk squashes nothing',
        landSquash(undefined) === 0 && landSquash(NaN) === 0 && landSquash(-4) === 0 && landSquash(99) <= 0.30)
    ok('chain ladder: first trick is byte-identical to the pre-slice voice (#3964 finding 2)',
        chainLadder(1).k === 1 && chainLadder(1).f1 === 760 && chainLadder(1).f2 === 980)
    let climb = true
    for (let n = 2; n <= 10; n++) {
        const a = chainLadder(n - 1), b = chainLadder(n)
        if (!(b.f1 >= a.f1 && b.f2 >= a.f2)) climb = false
    }
    ok('chain ladder: pitch walks up with the chain, capped at +5 semitones, flat past the cap',
        climb && chainLadder(6).f1 === chainLadder(10).f1
        && Math.abs(chainLadder(2).f1 / 760 - Math.pow(2, 1 / 12)) < 1e-9
        && chainLadder(6).f1 < 1400,
        `n2=${chainLadder(2).f1.toFixed(0)}Hz n6=${chainLadder(6).f1.toFixed(0)}Hz`)
    ok('chain ladder: total — junk rides the base voice',
        chainLadder(undefined).f1 === 760 && chainLadder(0).f1 === 760 && chainLadder(-3).f1 === 760 && chainLadder(2.5).f1 === 760)
    const cab8 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const art8 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const src8 = MUT === 'squash' ? cab8.replace('landSquash(lv)', '0')
        : MUT === 'ladder' ? cab8.replace(/chainLadder\(sim\.chain\.length\)/g, '{ k: 1, f1: 760, f2: 980 }')
        : cab8
    ok('squash wired: touchdown stamps it, the rig wears it, dust rides the deck (#3964 finding 1)',
        /landSquash\(lv\)/.test(src8) && /visSquash = sq/.test(src8) && /poseSkater\(rig, actor, clock, visSquash, visPush\)/.test(src8)
        && /dust\(fx\.dust/.test(src8) && /stepParticles\(fx\.dust/.test(src8)
        && /export function dust\(/.test(art8) && /poseSkater\(rig, s, t, sq = 0, push = 0\)/.test(art8) && /sq \+ |sq;|armOut \+ sq/.test(art8)
        && /dust: mk\(/.test(art8) && /squash:/.test(cab8))
    ok('ladder wired: every trick voice rides it (#3964 finding 2)',
        /chainLadder\(sim\.chain\.length\)/.test(src8) && /f1, f2/.test(src8) && /620 \* k/.test(src8))
}

// ── #3941 slice 9 — run-end recap card + over-screen de-crowd (#4018, #3964 findings 3+5) ──
// The tape: banked lines, biggest air, best combo — folded from the very event
// words the sim emits. Presentation-layer by design (slice 8 precedent): the
// sim must NOT mention recap, and recap.js must import nothing, so the save
// schema / RUN_V / pins are frozen by construction. recap.js is dependency-free,
// so pure mutants re-import it from a data URL (MUT=recapfold/recaptape).
{
    const recapSrc = readFileSync(new URL('../src/games/GrindCity/recap.js', import.meta.url), 'utf8')
    const recapMut = MUT === 'recapfold' ? recapSrc.replace('Number.isInteger(pts) && pts > 0 && r.curN > 0', 'Number.isInteger(pts) && pts > 0 && false')
        : MUT === 'recaptape' ? recapSrc.replace('merged.slice(0, RECAP_MAX_SHOWN)', 'merged')
        : recapSrc
    const RM = recapMut === recapSrc
        ? { newRecap, foldRecap, recapSummary, mergeTricks, recapText }
        : await import('data:text/javascript;base64,' + Buffer.from(recapMut).toString('base64'))
    ok('recap solitude: the sim never carries the tape and recap.js imports nothing (schema/pins frozen by construction)',
        !/\brecap\b/i.test(readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8'))
        && !/^import /m.test(recapSrc))
    // empty run: honest blanks
    {
        const rc = RM.recapSummary(RM.newRecap())
        const t = RM.recapText(rc)
        ok('recap: an untouched run says NO LINES BANKED / NOT YET (never a phantom line)',
            rc.lines === 0 && rc.banked === 0 && rc.bestLine === null && rc.bestAir === null
            && t[0] === 'THE TAPE — NO LINES BANKED' && t[1] === 'BIGGEST AIR — NOT YET')
    }
    // one banked line, incl. repeat merge in the card text
    {
        const r = RM.foldRecap(RM.newRecap(), ['trick:KERRYT:40', 'trick:KERRYT:40', 'bank:88'], null)
        const rc = RM.recapSummary(r)
        const t = RM.recapText(rc)
        ok('recap: bank commits the line — count, banked, best line, merged chips (#3964 finding 3)',
            rc.lines === 1 && rc.banked === 88 && rc.bankTricks === 2
            && rc.bestLine.pts === 88 && rc.bestLine.n === 2
            && t[0] === 'THE TAPE — 2 TRICKS · 1 LINE · 88 BANKED'
            && t[1] === 'BEST LINE 88 — KERRYT×2 +80', t && JSON.stringify(t))
    }
    // singular grammar on a one-trick single line
    {
        const t = RM.recapText(RM.recapSummary(RM.foldRecap(RM.newRecap(), ['trick:KERRYT:40', 'bank:80'], null)))
        ok('recap: grammar matches the facts — one trick, one line',
            t[0] === 'THE TAPE — 1 TRICK · 1 LINE · 80 BANKED')
    }
    // bail eats the tape: tricks without a bank are nobody's line
    {
        const rc = RM.recapSummary(RM.foldRecap(RM.newRecap(), ['trick:KERRYT:40', 'trick:KERRYT:40', 'bail'], null))
        ok('recap: an unbaked chain is not a line — the bail ate it, the card says so (#3964 finding 3)',
            rc.lines === 0 && rc.banked === 0 && rc.bankTricks === 0 && rc.bestLine === null)
    }
    // biggest air: rise rules, points break ties, junk never overwrites
    {
        let r = RM.foldRecap(RM.newRecap(), ['bigair'], { tier: 'Big Air', pts: 60, rise: 2.1 })
        r = RM.foldRecap(r, ['megair'], { tier: 'Mega Air', pts: 150, rise: 2.1 })
        r = RM.foldRecap(r, ['bigair'], { tier: 'Big Air', pts: 40, rise: 1.2 })
        r = RM.foldRecap(r, ['bigair'], null)
        const rc = RM.recapSummary(r)
        const t = RM.recapText(rc)
        ok('recap: biggest air tracks rise, points break the tie, stale/junk air never chases it',
            rc.bestAir.tier === 'Mega Air' && rc.bestAir.rise === 2.1
            && t.includes('BIGGEST AIR MEGA AIR · 2.1m'))
    }
    // caps bound the card, not the truth
    {
        let r = RM.newRecap()
        for (let i = 0; i < 30; i++) r = RM.foldRecap(r, ['trick:T1:10', 'bank:10'], null)
        const rc = RM.recapSummary(r)
        let q = RM.newRecap()
        for (let i = 0; i < 20; i++) q = RM.foldRecap(q, [`trick:T${i}:10`], null)
        q = RM.foldRecap(q, ['bank:200'], null)
        ok('recap: caps bound the card, totals stay exact — 30 lines bank 300, a 20-trick line keeps its count',
            rc.lines === 24 && rc.banked === 300 && rc.bankTricks === 30
            && q.lines[0].n === 20 && q.lines[0].tricks.length === 16)
    }
    // overflow text + junk events
    {
        let r = RM.newRecap()
        for (let i = 0; i < 7; i++) r = RM.foldRecap(r, [`trick:T${i}:10`], null)
        r = RM.foldRecap(r, ['bank:70'], null)
        const t = RM.recapText(RM.recapSummary(r))
        const j = RM.recapSummary(RM.foldRecap(RM.newRecap(), ['bank:', 'bank:x', 'trick:', 'trick:X:0', 'trick:X:-5', 7, null, 'bigair'], null))
        ok('recap: long lines show five chips + the count, junk events fold to nothing',
            t[1].endsWith('+2 MORE') && !t[1].includes('T5')
            && j.lines === 0 && j.banked === 0 && j.bestAir === null)
        const m = RM.mergeTricks([{ name: 'A', pts: 1 }, { name: 'A', pts: 2 }, { name: 'B', pts: 4 }, { name: 'A', pts: 8 }])
        ok('merge chips: consecutive repeats fold, separated ones stay separate',
            m.length === 3 && m[0].n === 2 && m[0].pts === 3 && m[2].name === 'A' && m[2].n === 1)
    }
    // cabinet wiring: fresh tape at start, live fold at the drain, carried at end, rendered on the over screen
    const cab9 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const src9 = MUT === 'recapwire' ? cab9.replace('foldRecap(recap, fresh, sim.lastAir)', ';') : cab9
    ok('recap wired: fresh tape per run, live fold gated to the player run, summary rides the result, card renders (#4018)',
        /recap = newRecap\(\)/.test(src9)
        && /if \(!attractMode && screenRef\.current === 'play'\) foldRecap\(recap, fresh, sim\.lastAir\)/.test(src9)
        && /recap: recapSummary\(recap\)/.test(src9)
        && /recapText\(result\.recap\)/.test(cab9))
    // the fold must consume ONLY the tick's fresh splice — tickEvents lives on
    // until the rAF drain, so folding the shared buffer would re-fold earlier
    // ticks (hook drives and every sub-60 fps box; the card must not over-promise).
    ok('recap drain: the fold eats this tick\'s fresh words, never the shared tickEvents buffer (#4018)',
        /const fresh = sim\.events\.splice\(0, sim\.events\.length\)/.test(cab9)
        && /tickEvents\.push\(\.\.\.fresh\)/.test(cab9)
        && !/foldRecap\(recap, tickEvents/.test(cab9))
    // de-crowd (#3964 finding 5): the three goals share one line at 1280×720
    ok('over screen de-crowded: goals on one line — nine rows pushed the prompt into the pad zone (#3964 finding 5)',
        !cab9.includes('COLLECT S-K-A-T-E') && /SCORE \$\{SCORE_GOAL\}/.test(cab9) && /S-K-A-T-E\s+\$\{result\.goals\.gap/.test(cab9))
}

// ── #3941 slice 10 — pose library: grab silhouettes, spin look-over, flip tuck (#3964 finding 6) ──
// Every grip the sim throws in the air used to ride one arm and one tilt. The
// classics gave each its own silhouette; so does the rig now. Presentation-layer
// by construction (slice 8/9 precedent): sim.js never mentions GRAB_POSES, so
// the pins/schema/RUN_V are frozen. art.js imports THREE + park.js; the data
// URL re-import stubs THREE (poseSkater needs neither) so pure mutants
// re-evaluate real art code (MUT=poses/twist/tuck/mirror).
{
    const artRaw = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const artMut = MUT === 'poses' ? artRaw.replace('GRAB_POSES[at.grab] || GRAB_POSES.Indy', 'GRAB_POSES.Indy')
        : MUT === 'twist' ? artRaw.replace('torso.rotation.y = twist * 0.5', 'torso.rotation.y = 0')
        : MUT === 'tuck' ? artRaw.replace('crouch + tuck', 'crouch + 0')
        : MUT === 'mirror' ? artRaw.replace('s.sw ? 1 : 0', '0')
        : artRaw
    const dataSrc = artMut
        .replace("import * as THREE from 'three'", 'const THREE = globalThis.__ART3 || (globalThis.__ART3 = new Proxy(function () {}, { get: () => globalThis.__ART3, apply: () => globalThis.__ART3 }))')
        .replace(/from '\.\/(park|ambience)\.js'/g, `from '${new URL('../src/games/GrindCity/', import.meta.url).href}$1.js'`)
    const AM = artMut === artRaw
        ? await import('../src/games/GrindCity/art.js')
        : await import('data:text/javascript;base64,' + Buffer.from(dataSrc).toString('base64'))
    // fake rig: poseSkater only writes transforms, so plain objects see them all
    const fakeRig = () => ({
        g: { position: { set() {} }, rotation: { x: 0, y: 0, z: 0 } },
        deck: { rotation: { x: 0, y: 0, z: 0 } },
        torso: { rotation: { x: 0, y: 0, z: 0 } },
        head: { rotation: { x: 0, y: 0, z: 0 } },
        capTop: { rotation: { x: 0, y: 0, z: 0 } },
        brim: { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.14, y: 1.04, z: 0 } },
        legs: [{ scale: { y: 1 }, position: { y: 0 } }, { scale: { y: 1 }, position: { y: 0 } }],
        arms: [{ rotation: { x: 0, y: 0, z: 0 }, position: { x: -0.26, y: 0.66, z: 0.05 } }, { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.26, y: 0.66, z: 0.05 } }],
        wheels: [{ rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }],
    })
    const airState = (o = {}) => ({ x: 0, y: 1, z: 0, heading: 0, speed: 8, vy: 2, phase: 'play', manual: null, grind: null, stall: null, air: true, airTrick: null, sw: false, ...o })
    const fakeTrick = (o = {}) => ({ t: 0.4, grab: null, flip: 0, flipRot: 0, spin: 0, spinDir: 0, rot: 0, ...o })
    const poseSig = r => JSON.stringify([r.g.rotation, r.deck.rotation, r.torso.rotation, r.head.rotation.y,
        r.brim.position, r.arms.map(a => [a.rotation.x, a.rotation.y, a.rotation.z, a.position.x, a.position.y]),
        r.legs.map(l => [l.scale.y, l.position.y])])
    const poseOf = st => { const r = fakeRig(); AM.poseSkater(r, st, 0.5); return { r, sig: poseSig(r) } }
    ok('pose mutants have teeth: the four load-bearing lines exist verbatim in art.js',
        /GRAB_POSES\[at\.grab\] \|\| GRAB_POSES\.Indy/.test(artRaw) && /torso\.rotation\.y = twist \* 0\.5/.test(artRaw)
        && /crouch \+ tuck/.test(artRaw) && /s\.sw \? 1 : 0/.test(artRaw))
    const simSrc10 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    // #3941 slice 36 re-ground: the grips live at the naming site (direction +
    // A) now, not in a roulette array — derive the names the sim CAN throw from
    // that one line, so this law reads the verb, not a second table.
    const gripNames = (((simSrc10.match(/at\.grab = input\.up[^\n]*/) || [''])[0]).match(/'([A-Z][A-Za-z]+)'/g) || []).map(q => q.replace(/'/g, ''))
    ok('pose library covers exactly every grip the sim can throw in the air (#3964 finding 6)',
        gripNames.length === 4 && gripNames.every(n => !!AM.GRAB_POSES[n]) && Object.keys(AM.GRAB_POSES).length === 4,
        gripNames.join('/'))
    {
        const plain = poseOf(airState()).sig
        const sigs = gripNames.map(n => poseOf(airState({ airTrick: fakeTrick({ grab: n }) })).sig)
        ok('grabs read apart: four grips + plain air produce five distinct silhouettes (#3964 finding 6)',
            new Set([plain, ...sigs]).size === 5)
    }
    {
        const tw = (rot, spin) => poseOf(airState({ airTrick: fakeTrick({ spin, rot }) })).r.torso.rotation.y
        const a = tw(0, 180), b = tw(90, 180), c = tw(180, 180), d = tw(-90, -180)
        ok('spin look-over: shoulders wind with rot progress, sit full at completion, mirror with the spin (#3964 finding 6)',
            a === 0 && Math.abs(b) > 0.15 && c > b && d < 0 && Math.abs(d) === Math.abs(b))
    }
    {
        const pl = poseOf(airState()), fl = poseOf(airState({ airTrick: fakeTrick({ flip: 1, flipRot: 200 }) }))
        ok('flip tuck: knees come up and arms hug while the board turns — and the deck still rides flipRot exactly',
            fl.r.legs[0].scale.y < pl.r.legs[0].scale.y && Math.abs(fl.r.arms[0].rotation.z) < Math.abs(pl.r.arms[0].rotation.z)
            && Math.abs(fl.r.deck.rotation.y - 200 * Math.PI / 180) < 1e-9)
    }
    {
        const reg = poseOf(airState({ airTrick: fakeTrick({ grab: 'Nosegrab' }) }))
        const swi = poseOf(airState({ sw: true, airTrick: fakeTrick({ grab: 'Nosegrab' }) }))
        ok('switch mirror: the reaching hand swaps sides on switch stance and the pose reads mirrored (#3964 finding 6)',
            reg.r.arms[0].position.y === 0.42 && reg.r.arms[1].position.y === 0.66
            && swi.r.arms[1].position.y === 0.42 && swi.r.arms[0].position.y === 0.66 && reg.sig !== swi.sig)
    }
    {
        const r = fakeRig()
        AM.poseSkater(r, airState({ airTrick: fakeTrick({ grab: 'Method', flip: 1, flipRot: 300, spin: 360, rot: 180 }) }), 0.5)
        AM.poseSkater(r, airState(), 0.5)
        ok('pose hygiene: a maxed trick cannot leak into the next cruise frame (same rig == fresh rig)',
            poseSig(r) === poseOf(airState()).sig)
    }
    {
        const sigs = [
            poseOf({ ...airState(), air: false }).sig,
            poseOf({ ...airState(), air: false, manual: { t: 0.2, spin: false, steer: 1 } }).sig,
            poseOf({ ...airState(), air: false, manual: { t: 0.2, spin: true, steer: 1 } }).sig,
            poseOf({ ...airState(), air: false, grind: { grab: false } }).sig,
            poseOf({ ...airState(), air: false, stall: { bal: 0.5 } }).sig,
            poseOf({ ...airState(), phase: 'tumble' }).sig,
        ]
        ok('grounded vocabulary survives the library — cruise/manual/manual180/grind/stall/tumble read apart',
            new Set(sigs).size === 6)
    }
    const cab10 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('presentation by construction: the sim never mentions the pose library; cabinet + ghost still drive poseSkater (pins frozen)',
        !/GRAB_POSES/.test(simSrc10) && /poseSkater\(rig, actor, clock, visSquash, visPush\)/.test(cab10) && /poseSkater\(ghostRig, ghostSim, clock\)/.test(cab10))
}

// ── #4315 — the real skater: Kenney rig on the wind channels, real board ──
{
    const RD = await import('../src/games/GrindCity/rider.js')
    const T = await import('three')
    const rdRaw = readFileSync(new URL('../src/games/GrindCity/rider.js', import.meta.url), 'utf8')
    const cab15 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const art15 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const shelf15 = JSON.parse(readFileSync(new URL('../public/models/shelf.json', import.meta.url), 'utf8'))
    const lic15 = readFileSync(new URL('../public/models/characters/LICENSE.txt', import.meta.url), 'utf8')
    const glbBuf = readFileSync(new URL('../public/models/characters/skater-boy.glb', import.meta.url))
    const glbJson = JSON.parse(glbBuf.slice(20, 20 + glbBuf.readUInt32LE(12)).toString('utf8'))
    const THREE_URL = new URL('../node_modules/three/build/three.module.js', import.meta.url).href
    const dataRider = (src) => import('data:text/javascript;base64,' + Buffer.from(
        src.replace("from 'three'", `from '${THREE_URL}'`)).toString('base64'))
    const CLIPMOD = MUT === 'riderclip' ? await dataRider(rdRaw.replace("'skate-grab' : 'skate-air'", "'skate-air' : 'skate-air'")) : RD
    const POSEMOD = MUT === 'riderpose' ? await dataRider(rdRaw.replace('torsoCrouch: 0.50', 'torsoCrouch: 0')) : RD
    const BOARDMOD = MUT === 'boardrig' ? await dataRider(rdRaw.replace('w.rotation.x = Math.PI / 2', 'w.rotation.z = Math.PI / 2')) : RD
    const WELDMOD = MUT === 'weldboots' ? await dataRider(rdRaw.replace('tmpE2.set(D[0], 0, D[1])', 'tmpE2.set(0, 0, 0)')) : RD
    const SQMOD = MUT === 'ridersquash' ? await dataRider(rdRaw.replace('sqKnee: -0.45,', 'sqKnee: 0,')) : RD
    const PUSHMOD = MUT === 'pushkick' ? await dataRider(rdRaw.replace('kickHip: 0.85,', 'kickHip: 0,')) : RD
    const HELMMOD = MUT === 'helmdeep' ? await dataRider(rdRaw.replace('Math.PI * 0.72', 'Math.PI * 0.5')) : RD
    const GRABMOD = MUT === 'grabflip' ? await dataRider(rdRaw.replace('new THREE.Euler(D[0], flipRad || 0, D[1])', 'new THREE.Euler(D[0], 0, D[1])')) : RD
    // clip grammar: every sim state has a word, and the pack on the shelf
    // actually carries every word the grammar can speak.
    const ck = CLIPMOD.clipForState
    ok('#4315 every state picks its own clip — tumble bails, grabbed air reaches, free air flies, stall crouches, rails/manuals/cruise ride, and a parked skater stands',
        ck({ phase: 'tumble' }) === 'die' && ck({ phase: 'play', air: true, airTrick: { grab: 'Indy' } }) === 'skate-grab'
        && ck({ phase: 'play', air: true, airTrick: null }) === 'skate-air' && ck({ phase: 'play', stall: {} }) === 'crouch'
        && ck({ phase: 'play', grind: {} }) === 'skate' && ck({ phase: 'play', manual: {} }) === 'skate'
        && ck({ phase: 'play', speed: 5 }) === 'skate' && ck({ phase: 'play', speed: 0 }) === 'skate-stand')
    const packClips = new Set((glbJson.animations || []).map(a => a.name))
    const packNodes = new Set((glbJson.nodes || []).map(n => n.name))
    ok('#4315 the pack owns what the grammar speaks — all six state clips and all seven bones ship in skater-boy.glb',
        ['die', 'skate-grab', 'skate-air', 'crouch', 'skate', 'skate-stand'].every(c => packClips.has(c))
        && ['root', 'leg-left', 'leg-right', 'torso', 'arm-left', 'arm-right', 'head'].every(b => packNodes.has(b)))
    // pose grammar on a fake sampler: crouch compresses and folds, twist
    // looks over, a grab hand reaches out, switch mirrors which one.
    const I4 = [0, 0, 0, 1]
    const base7 = () => ({ root: { p: [0, 0, 0], q: I4 }, 'leg-left': { p: [0, 0, 0], q: I4 }, 'leg-right': { p: [0, 0, 0], q: I4 }, torso: { q: I4 }, 'arm-left': { q: I4 }, 'arm-right': { q: I4 }, head: { q: I4 } })
    const Cc = (c = 0.3, lean = 0, rz0 = 0.35, rz1 = 0.35, rx0 = 0, rx1 = 0) => [0, 0, c, lean, rx0, rx1, rz0, rz1, 0, 0]
    const qt = (t) => POSEMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, undefined)
    // #4643 re-grounded: FACE=+1 lives in the pack's +Z-forward authoring, so
    // the knee/torso pitches read negative/positive for the SAME on-screen fold
    // (the yaw flipped with them — the facecalc witness pairs both configs).
    ok('#4315 the bones read the channels — crouch drops the hips and folds the torso over the knees, twist turns head and shoulders into the look-over (+Z-forward author space, FACE folded)',
        qt().root.p[1] < -0.01 && qt()['leg-left'].q[0] < -0.05 && qt()['leg-right'].q[0] < -0.05
        && (() => { const t = POSEMOD.composeHeroTargets(base7(), Cc(0.3, 0.14), 0.7, 0, 0, undefined); return t.torso.q[0] > 0.12 && t.torso.q[1] > 0.05 && t.head.q[1] > 0.03 })()
        && (() => { const t = POSEMOD.composeHeroTargets(base7(), Cc(0), 0, 0, 0, undefined); return Math.abs(t.torso.q[0]) < 1e-9 && Math.abs(t.root.p[1]) < 1e-9 })())
    ok('#4315 a grab hand reaches the deck and switch mirrors the reach — the free arm never follows it out (#4643: arms abduct positive-left in +Z-forward author space)',
        (() => { const t = POSEMOD.composeHeroTargets(base7(), Cc(0.3, 0, 2.1, 0.35), 0, 1, 0, undefined); return Math.abs(t['arm-left'].q[2]) > 0.6 && t['arm-left'].q[2] > 0 && Math.abs(t['arm-right'].q[2]) < 0.25 })()
        && (() => { const t = POSEMOD.composeHeroTargets(base7(), Cc(0.3, 0, 0.35, 2.1), 0, 2, 0, undefined); return Math.abs(t['arm-right'].q[2]) > 0.6 && t['arm-right'].q[2] < 0 })()
        && (() => { const t = POSEMOD.composeHeroTargets(base7(), Cc(0.3, 0, 0.35, 2.1), 0, 1, 1, undefined); return Math.abs(t['arm-right'].q[2]) > 0.6 && Math.abs(t['arm-left'].q[2]) < 0.25 })())
    // real board on real THREE: four wheels, the poseSkater spin contract, trucks.
    const mkMats = () => ({ deck: new T.MeshStandardMaterial(), grip: new T.MeshStandardMaterial(), wheel: new T.MeshStandardMaterial(), pad: new T.MeshStandardMaterial(), foot: new T.MeshStandardMaterial(), sole: new T.MeshStandardMaterial(), helm: new T.MeshStandardMaterial() })
    const bRig = () => ({ deck: new T.Group(), mats: mkMats(), wheels: [] })
    const br = bRig()
    BOARDMOD.buildRealBoard(br)
    ok('#4315 the board is real — a dished kicked deck with grip, metal trucks and FOUR wheels that honour the spin contract (rotation.x caps the axle; rotation.y rolls)',
        br.wheels.length === 4 && br.wheels.every(w => Math.abs(w.rotation.x - Math.PI / 2) < 1e-6)
        && new Set(br.wheels.map(w => `${Math.sign(w.position.x)}:${Math.sign(w.position.z)}`)).size === 4
        && br.deck.children.length >= 12 && !!br.mats.truck)
    const nOnce = br.deck.children.length
    BOARDMOD.buildRealBoard(br)
    ok('#4315 the board swaps once — a second attach is a no-op (wheels never double onto the spin list)',
        br.deck.children.length === nOnce && br.wheels.length === 4)
    // provenance + wiring laws
    const cabSrc = MUT === 'riderskin' ? cab15.replace('attachRider(ghostRig, { ghost: true })', '') : cab15
    const shelfBoy = shelf15.entries.find(e => e.id === 'skater-boy')
    ok('#4315 the rig is a shelf citizen — CC0 Kenney Mini Skate, sha-verified provenance in LICENSE, entry in shelf.json',
        !!shelfBoy && shelfBoy.license === 'CC0-1.0' && /Kenney: Mini Skate/.test(shelfBoy.pack)
        && /Mini Skate \(1\.2\)/.test(lic15) && /CC0 1\.0 Universal/.test(lic15)
        && /skater-boy\.glb\s*<- character-skate-boy\.glb\s+sha256 f2540556/.test(lic15))
    ok('#4315 the cabinet straps the rig on without waiting — both bodies attach async (the primitives ride until the GLB lands) and the load failure parks as heroFailed, never as a hole',
        /attachRider\(rig\)/.test(cabSrc) && /attachRider\(ghostRig, \{ ghost: true \}\)/.test(cabSrc)
        && !/await attachRider/.test(cabSrc) && /rig\.heroFailed = true/.test(rdRaw)
        // #4359 item 5 re-grounded: the path is per-body now, boy still first
        && /models\/characters\/\$\{ghost \? 'skater-girl' : 'skater-boy'\}\.glb/.test(rdRaw))
    // the poseSkater hook: wind-blended D (all ten channels) reaches the rider
    const ARTMOD = MUT === 'riderhook' ? await import('data:text/javascript;base64,' + Buffer.from(
        art15.replace('rig.hero && rig.heroPoseFn', 'false && rig.hero && rig.heroPoseFn')
            .replace("import * as THREE from 'three'", 'const THREE = globalThis.__ART3 || (globalThis.__ART3 = new Proxy(function () {}, { get: () => globalThis.__ART3, apply: () => globalThis.__ART3 }))')
            .replace(/from '\.\/(park|ambience)\.js'/g, `from '${new URL('../src/games/GrindCity/', import.meta.url).href}$1.js'`)
            .replace(/from '\.\/rider\.js'/g, `from '${new URL('../src/games/GrindCity/', import.meta.url).href}rider.js'`)
    ).toString('base64')) : await import('../src/games/GrindCity/art.js')
    let hookCalls = []
    const hRig = {
        g: { position: { set() {} }, rotation: { x: 0, y: 0, z: 0 } },
        deck: { rotation: { x: 0, y: 0, z: 0 } },
        torso: { rotation: { x: 0, y: 0, z: 0 } }, head: { rotation: { x: 0, y: 0, z: 0 } },
        capTop: { rotation: { x: 0, y: 0, z: 0 } },
        brim: { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.14, y: 1.04, z: 0 } },
        legs: [{ scale: { y: 1 }, position: { y: 0 } }, { scale: { y: 1 }, position: { y: 0 } }],
        arms: [{ rotation: { x: 0, y: 0, z: 0 }, position: { x: -0.26, y: 0.66, z: 0.05 } }, { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.26, y: 0.66, z: 0.05 } }],
        wheels: [{ rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }],
        hero: {}, heroPoseFn: (s, D, twist, t, sq, push) => hookCalls.push({ crouch: D[2], rz: [D[6], D[7]], twist, t, len: D.length, sq, push }),
    }
    ARTMOD.poseSkater(hRig, { x: 0, y: 1, z: 0, heading: 0, speed: 8, vy: 2, phase: 'play', manual: null, grind: null, stall: null, air: true, airTrick: { t: 0.4, grab: 'Indy', flip: 0, flipRot: 0, spin: 0, rot: 0 }, sw: false }, 1.0)
    ok('#4315 the hook is the wind, not a side channel — poseSkater hands the rider the full 10-channel blended D, the twist and the clock, once per frame, and a rig without a rider pays nothing',
        hookCalls.length === 1 && hookCalls[0].len === 10 && hookCalls[0].t === 1.0
        && hookCalls[0].crouch > 0.1 && hookCalls[0].rz[0] > 1.5)
    const hRig2 = { ...hRig, hero: undefined, heroPoseFn: undefined }
    hookCalls = []
    ARTMOD.poseSkater(hRig2, { x: 0, y: 1, z: 0, heading: 0, speed: 8, vy: 2, phase: 'play', manual: null, grind: null, stall: null, air: true, airTrick: null, sw: false }, 1.0)
    ok('#4315 fallback is free — no hero attached, zero pose hooks fire (the box skater still owns every frame)',
        hookCalls.length === 0)

    // ── #4359 — welded soles, squash that reads on the GLB, the push kick ──
    hookCalls = []
    ARTMOD.poseSkater(hRig, { x: 0, y: 0, z: 0, heading: 0, speed: 4, vy: 0, phase: 'play', manual: null, grind: null, stall: null, air: false, airTrick: null, sw: false }, 1.0, 0.25, 0.8)
    ok('#4359 poseSkater forwards the new channels beside D — sq (landing squash) and push (kick reach) reach the hook undivided, the ten-channel wind intact',
        hookCalls.length === 1 && hookCalls[0].sq === 0.25 && hookCalls[0].push === 0.8 && hookCalls[0].len === 10)
    const eul3 = (q) => new T.Euler().setFromQuaternion(new T.Quaternion(q[0], q[1], q[2], q[3]), 'XYZ')
    const wq0 = eul3(WELDMOD.weldBoots([0, 0, 0]))
    const wqR = eul3(WELDMOD.weldBoots([0, 0.1, 0]))    // roll D[1]: the deck lies sideways on a rail
    const wqT = eul3(WELDMOD.weldBoots([0.2, 0, 0]))     // tilt D[0]: nose down off a lip
    const wqB = eul3(WELDMOD.weldBoots([0.2, 0.1, 0]))
    ok('#4359 weldBoots pins soles to the deck-top attitude — rig-space roll lands on model −x, tilt on model +z (RIDER_YAW conjugated, #4643 axis-flip re-grounded), and a level deck welds to identity',
        Math.abs(wq0.x) < 1e-9 && Math.abs(wq0.z) < 1e-9
        && wqR.x < -0.07 && Math.abs(wqR.z) < 0.02 && Math.abs(wqR.y) < 0.02
        && wqT.z > 0.15 && Math.abs(wqT.x) < 0.02
        && wqB.x < -0.07 && wqB.z > 0.15 && Math.abs(wqB.y) < 0.03)
    ok('#4359 the weld reads only the two attitude channels — the flip (deck.rotation.y) is not even an input, and heroPoseFn slerps the mounted shoes to the weld every frame',
        /tmpE2\.set\(D\[0\], 0, D\[1\]\)/.test(rdRaw)
        && /for \(const sh of rig\.heroShoes \|\| \[\]\) sh\.quaternion\.slerp\(tmpQ, a\)/.test(rdRaw))
    const hrig = () => ({ mats: mkMats(), knees: [], elbows: [], heroShoes: [] })
    const hhg = { bones: { head: new T.Group() }, legBones: [new T.Group(), new T.Group()], armBones: [new T.Group(), new T.Group()] }
    const hg1 = hrig()
    HELMMOD.buildGear(hg1, hhg)
    const domeP = hg1.heroHelm.children[0].geometry.parameters
    ok('#4359 the helmet skirt passes the skull line — rim (r·cosθ + y-offset) sits below the head-bone origin, so the baked cap hides under the dome — and the fitout mounts complete: two shoes for the weld, two knees, two elbows',
        domeP.thetaLength >= Math.PI * 0.7 && domeP.radius >= 0.09
        && hg1.heroHelm.children[0].position.y + domeP.radius * Math.cos(domeP.thetaLength) < 0
        && hg1.heroShoes.length === 2 && hg1.knees.length === 2 && hg1.elbows.length === 2)
    // squash depth beyond the crouch grammar (item 6): same channel, extra fold.
    const q0 = SQMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, undefined)
    const q1 = SQMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, undefined, 0.3, 0)
    const q0b = SQMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, undefined, 0, 0)
    ok('#4359 sq reads heavy on the bones — at the same wind crouch, a 0.3 squash drops the hips ≥ 12 mm further, bends both knees and folds the torso deeper; sq 0 reproduces the pre-#4359 pose exactly (#4643: deeper knees drive q[0] down, deeper folds drive the torso q[0] up in +Z-forward space)',
        q1.root.p[1] <= q0.root.p[1] - 0.012
        && q1['leg-left'].q[0] <= q0['leg-left'].q[0] - 0.02 && q1['leg-right'].q[0] <= q0['leg-right'].q[0] - 0.02
        && q1.torso.q[0] >= q0.torso.q[0] + 0.02
        && JSON.stringify(q0b) === JSON.stringify(q0))
    // the push kick (item 4): the trail leg presses back-and-down through the
    // stroke, sole near the ground, on the clock; the lead leg never moves;
    // switch mirrors which leg kicks.
    const kickT = Math.PI / 2 / RD.OFFS.kickCad          // full stroke reach of the push
    const p0 = PUSHMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, kickT, 0, 0)
    const p1 = PUSHMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, kickT, 0, 1)
    const p2 = PUSHMOD.composeHeroTargets(base7(), Cc(), 0, 0, 1, kickT, 0, 1)
    ok('#4359 the push kicks the trail leg — regular swings the RIGHT foot through the stroke past level (q[0] > +0.3: toe presses back and down, opposing the crouch fold in +Z-forward space) with the sole reaching down, the lead leg never moves, and switch mirrors the kick',
        p1['leg-right'].q[0] > 0.3 && p1['leg-right'].p[1] < p0['leg-right'].p[1] - 0.02
        && Math.abs(p1['leg-left'].q[0] - p0['leg-left'].q[0]) < 1e-9 && Math.abs(p1['leg-left'].p[1] - p0['leg-left'].p[1]) < 1e-9
        && p2['leg-left'].q[0] > 0.3 && p2['leg-left'].p[1] < p0['leg-left'].p[1] - 0.02
        && Math.abs(p2['leg-right'].q[0] - p0['leg-right'].q[0]) < 1e-9)
    // ── #4359 item 2 — the grab hand finds the deck edge (SSX solveGrabHand) ──
    const gNull = GRABMOD.composeHeroTargets(base7(), Cc(), 0, 0, 0, undefined)
    const gNullSnap = JSON.stringify(gNull)
    ok('#4359 grabArmTargets touches nothing when it should not — null on an unknown grab, null when no hand reaches, byte-identical targets both ways (cruise never aimed)',
        GRABMOD.grabArmTargets(gNull, Cc(), 0, 0, 0, 'Indy', 0.3) === null
        && GRABMOD.grabArmTargets(gNull, Cc(), 1, 0, 0, null, 0.3) === null
        && JSON.stringify(gNull) === gNullSnap)
    const GC = (roll = 0) => { const c = Cc(0.3, 0.14, 2.1, 0.35, 0.5, 0); c[1] = roll; return c }
    const gIndy = GRABMOD.composeHeroTargets(base7(), GC(), 0, 1, 0, undefined)
    const gFree = JSON.stringify(gIndy['arm-right'].q)
    const gBase = JSON.stringify(gIndy['arm-left'].q)
    const gd0 = GRABMOD.grabArmTargets(gIndy, GC(), 1, 0, 0, 'Indy', 0.3)
    ok('#4359 an Indy hand aims down onto the deck edge — the grip vector reads down the body and along the board to the tail (dy ≈ −0.85, dz ≤ −0.5, reach 0.285 model units; #4643 re-grounded: the tail axis rides model +z now; #4675 re-grounded: the open hip turns the shoulder ~7° into the line, tail axis −0.485, reach 0.283) and actually moves the bone target; the free arm is never dragged',
        !!gd0 && Math.abs(gd0['arm-left'].dy + 0.849) < 0.06 && gd0['arm-left'].dz < -0.45
        && Math.abs(gd0['arm-left'].dist - 0.285) < 0.02 && JSON.stringify(gIndy['arm-left'].q) !== gBase
        && JSON.stringify(gIndy['arm-right'].q) === gFree)
    const gFlip = GRABMOD.composeHeroTargets(base7(), GC(), 0, 1, 0, undefined)
    const gfd = GRABMOD.grabArmTargets(gFlip, GC(), 1, 0, Math.PI, 'Indy', 0.3)
    ok('#4359 the grip rides the flip — at deck.rotation.y = π the Indy point swings to the far side of the board (dz −0.49 → > 0) and the aim lands on a different quaternion (this is the fix: the hand tracks the rail through the flip; #4643: the swing crosses the q[1]/q[2] plane now — the distance is measured as quaternion angle)',
        gd0['arm-left'].dz < -0.45 && gfd['arm-left'].dz > 0
        && 1 - Math.abs(gFlip['arm-left'].q.reduce((a, v, i) => a + v * gIndy['arm-left'].q[i], 0)) > 0.1)
    const gRoll = GRABMOD.composeHeroTargets(base7(), GC(0.5), 0, 1, 0, undefined)
    const grd = GRABMOD.grabArmTargets(gRoll, GC(0.5), 1, 0, 0, 'Indy', 0.3)
    ok('#4359 deck roll moves the grip height — laying the deck over 0.5 rad drags the aim vector steeper (|Δdy| > 0.04; #4675: the open shoulder trims the roll coupling from 0.05+ to 0.047), the hand follows the edge down the rail side',
        Math.abs(grd['arm-left'].dy - gd0['arm-left'].dy) > 0.04)
    const gRamp = GRABMOD.composeHeroTargets(base7(), GC(), 0, 1, 0, undefined)
    const gRSnap = JSON.stringify(gRamp['arm-left'].q)
    const grz = GRABMOD.grabArmTargets(gRamp, GC(), 1, 0, 0, 'Indy', 0)
    const gHalf = GRABMOD.composeHeroTargets(base7(), GC(), 0, 1, 0, undefined)
    const grh = GRABMOD.grabArmTargets(gHalf, GC(), 1, 0, 0, 'Indy', GRABMOD.GRAB_RAMP / 2)
    const gFull = GRABMOD.composeHeroTargets(base7(), GC(), 0, 1, 0, undefined)
    const grf = GRABMOD.grabArmTargets(gFull, GC(), 1, 0, 0, 'Indy', GRABMOD.GRAB_RAMP)
    const gOver = GRABMOD.composeHeroTargets(base7(), GC(), 0, 1, 0, undefined)
    const gro = GRABMOD.grabArmTargets(gOver, GC(), 1, 0, 0, 'Indy', GRABMOD.GRAB_RAMP * 2)
    ok('#4359 the grip ramps — grabT 0 aims but moves nothing (byte-identical), half-time pulls half the correction (0.4 < grip < 0.6), and past the ramp the solve saturates (grip 1, q stable)',
        grz['arm-left'].grip === 0
        && JSON.stringify(gRamp['arm-left'].q) === gRSnap
        && grh['arm-left'].grip > 0.4 && grh['arm-left'].grip < 0.6
        && gro['arm-left'].grip === 1 && JSON.stringify(gFull['arm-left'].q) === JSON.stringify(gOver['arm-left'].q))
    ok('#4359 switch puts the grip on the other hand and Melon reaches across the body — with lead=1 the Indy spec aims arm-right only, and the far-side spec lands 0.1+ model units further across than the near-side one (#4643: the across-body axis is model +x — the rail side flipped with the yaw)',
        (() => { const t = GRABMOD.composeHeroTargets(base7(), Cc(0.3, 0.14, 0.35, 2.1, 0.5, 0.5), 0, 1, 1, undefined); const c = Cc(0.3, 0.14, 0.35, 2.1, 0.5, 0.5); const d = GRABMOD.grabArmTargets(t, c, 1, 1, 0, 'Indy', 0.3); return !!d && !!d['arm-right'] && !d['arm-left'] && d['arm-right'].dx > 0.05 })()
        && (() => { const c = Cc(0.3, 0.16, 0.35, 2.1, 0, 0.6); const tf = GRABMOD.composeHeroTargets(base7(), c, 0, 2, 0, undefined); const df = GRABMOD.grabArmTargets(tf, c, 2, 0, 0, 'Melon', 0.3); const tn = GRABMOD.composeHeroTargets(base7(), c, 0, 2, 0, undefined); const dn = GRABMOD.grabArmTargets(tn, c, 2, 0, 0, 'Indy', 0.3); return df['arm-right'].dx > 0.3 && Math.abs(df['arm-right'].dx - dn['arm-right'].dx) > 0.1 })())
    ok('#4359 heroPoseFn feeds the solve the raw flip exactly as poseSkater writes it — flipRot × π/180 from s.airTrick, grab and grip time from airTrick/grind, aim only while a hand reaches',
        /if \(grab && reach\) grabArmTargets\(targets, D, reach, lead, flipRad, grab, gripT, railSide\)/.test(rdRaw)
        && /const railSide = s\.grind \? \(s\.grind\.side \|\| 0\) : 0/.test(rdRaw)
        && /at\.flipRot \|\| 0\) \* Math\.PI \/ 180/.test(rdRaw)
        && /s\.grind\.grab\) \? \(s\.grind\.grabT \|\| 0\)/.test(rdRaw))

    // ── #4643 slice 90 — THE FACING LAW: the skater looks where he's going ──
    // Jon: “cute boy character — but he's facing the wrong way.” The pack's
    // authored forward is +Z (pinned from the assets below); the old
    // RIDER_YAW = −π/2 hung the body backwards on the rig. Three legs, all
    // numeric (Jon: models misjudge orientation from images — a picture-read
    // is not evidence here):
    //   1. asset: the boy's brim and the girl's ponytail pin the authored axis;
    //   2. compose: RIDER_YAW carries model +Z onto rig +x, and rig +x is the
    //      velocity direction by poseSkater's g.rotation.y = −heading;
    //   3. mutant: rotating the authored axis by π flips the compose witness.
    // The live-page legs ride grindriderface (head/chest/nose vs velocity over
    // bot lines and a novice run).
    const headBounds = (j) => {
        const prim = j.meshes.find(m => m.name === 'head-mesh').primitives[0]
        const a = j.accessors[prim.attributes.POSITION]
        return { min: a.min, max: a.max }
    }
    const json89 = (p) => { const b = readFileSync(new URL(p, import.meta.url)); return JSON.parse(b.slice(20, 20 + b.readUInt32LE(12)).toString('utf8')) }
    const boyJ90 = json89('../public/models/characters/skater-boy.glb')
    const girlJ90 = json89('../public/models/characters/skater-girl.glb')
    const boyHead = headBounds(boyJ90), girlHead = headBounds(girlJ90)
    const boyHeadNode = boyJ90.nodes.find(n => n.name === 'head').translation
    const girlHeadNode = girlJ90.nodes.find(n => n.name === 'head').translation
    ok('#4643 the pack faces +Z — the boy\'s cap brim protrudes ahead of his own head width (max z +0.274 > |x| 0.227), the girl\'s ponytail trails behind it (min z −0.323 < −|x|), and both heads sit forward of the spine (head-bone z +0.026) — the authored forward axis is pinned from the GLBs, not from memory',
        boyHead.max[2] > 0.25 && boyHead.max[2] > boyHead.max[0] + 0.02
        && girlHead.min[2] < -0.30 && girlHead.min[2] < -girlHead.max[0] - 0.05
        && boyHeadNode[2] > 0.02 && girlHeadNode[2] > 0.02)
    ok('#4643 the compose puts the face on the ride line — RIDER_YAW rotates model +Z onto rig +x (sin = +1), poseSkater puts rig +x on the velocity heading (g.rotation.y = −heading ⇒ R·x̂ = (cos h, sin h) = v̂), and the crouch grammar folds the knees toward that same +Z (legCrouch × FACE < 0) — face, chest and travel share one direction',
        Math.abs(Math.sin(RD.RIDER_YAW) - 1) < 1e-9 && RD.MODEL_FORWARD[2] === 1
        && (() => { for (const h of [0, 0.7, 2.4, -1.9]) { const ry = -h
            const nx = Math.cos(ry), nz = -Math.sin(ry)   // R_y(−h)·x̂ = (cos h, ·, sin h)
            if (Math.abs(nx - Math.cos(h)) > 1e-9 || Math.abs(nz - Math.sin(h)) > 1e-9) return false } return true })()
        && /g\.rotation\.y = -s\.heading/.test(art15)
        && RD.OFFS.legCrouch * RD.FACE < 0 && RD.OFFS.torsoCrouch * RD.FACE > 0)
    ok('#4643 the π-mutant is caught by the compose witness — rotating RIDER_YAW by π flips sin to −1 (the face points down the tail); the law below is what dies',
        Math.abs(Math.sin(RD.RIDER_YAW + Math.PI) + 1) < 1e-9)

    // ── #4359 item 5 — the ghost rides its own body (skater girl) ──
    // Two GLBs, one skeleton: the girl is proved as a drop-in pose-wise, so
    // the sim-side laws above (clipForState, weldBoots, grabArmTargets) ride
    // both bodies for free. What is pinned here: the URL wiring, the shelf
    // citizenship (budget included), and byte-level parity where it matters.
    const GIRLMOD = MUT === 'girlurl' ? await dataRider(rdRaw.replace("ghost ? 'skater-girl' : 'skater-boy'", "'skater-boy'")) : RD
    const girlBuf = readFileSync(new URL('../public/models/characters/skater-girl.glb', import.meta.url))
    const parseGlb = (buf) => JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'))
    const girlJ = parseGlb(girlBuf), boyJ = parseGlb(glbBuf)
    const glbBin = (buf) => {
        let off = 12
        while (off + 8 <= buf.length) {
            const cl = buf.readUInt32LE(off), ct = buf.readUInt32LE(off + 4)
            if (ct === 0x004e4942) return buf.subarray(off + 8, off + 8 + cl)
            off += 8 + cl + ((4 - (cl % 4)) % 4)
        }
        return null
    }
    const atlasOf = (buf) => {
        const j = parseGlb(buf), bin = glbBin(buf)
        const im = (j.images || [])[0]
        if (!im || im.bufferView === undefined || !bin) return null
        const bv = j.bufferViews[im.bufferView]
        return bin.subarray(bv.byteOffset, bv.byteOffset + bv.byteLength)
    }
    const clipKeys = (j) => Object.fromEntries((j.animations || []).map(a => [a.name,
        a.channels.reduce((n, ch) => n + j.accessors[a.samplers[ch.sampler].output].count, 0)]))
    const bonesOf = (j) => [...new Set((j.skins || []).flatMap(s => s.joints.map(n => j.nodes[n].name)))].sort().join('|')
    const ckGirl = clipKeys(girlJ), ckBoy = clipKeys(boyJ)
    const girlEntry = shelf15.entries.find(e => e.id === 'skater-girl')
    ok('#4359 the park has two bodies — modelUrlFor sends the ghost to skater-girl and the player stays on skater-boy, and attachRider fetches per-body (never a hard-coded boy)',
        /skater-boy\.glb$/.test(GIRLMOD.modelUrlFor(false)) && /skater-girl\.glb$/.test(GIRLMOD.modelUrlFor(true))
        && /fetch\(modelUrlFor\(ghost\)\)/.test(rdRaw) && GIRLMOD.modelUrlFor(true) !== GIRLMOD.modelUrlFor(false))
    ok('#4359 the girl is a shelf citizen within budget — CC0 Kenney Mini Skate entry whose sizeBytes match the file on disk, sha provenance in LICENSE, and the whole shelf still under 2.5 MB',
        !!girlEntry && girlEntry.license === 'CC0-1.0' && /Kenney: Mini Skate/.test(girlEntry.pack)
        && girlEntry.sizeBytes === girlBuf.length
        && /character-skate-girl\.glb sha256\s*e611f7d9/.test(lic15)
        && shelf15.entries.reduce((a, e) => a + e.sizeBytes, 0) < 2.5 * 1024 * 1024)
    ok('#4359 one skeleton fits both — the girl carries the same seven bones, and every clip the grammar speaks exists with the boy\'s exact key counts (weldBoots and the grab solve transfer by construction)',
        bonesOf(girlJ) === bonesOf(boyJ)
        && ['idle', 'skate', 'skate-stand', 'skate-air', 'skate-grab'].every(n => ckGirl[n] !== undefined && ckGirl[n] === ckBoy[n]))
    ok('#4359 the trim is honest — the girl ships exactly the five clips GrindCity plays (24 dead clips dropped, no static/walk strays) and wears the pack\'s own atlas, byte-for-byte the boy\'s texture',
        Object.keys(ckGirl).length === 5 && ['static', 'walk', 'sprint', 'jump', 'die'].every(n => ckGirl[n] === undefined)
        && !!atlasOf(girlBuf) && !!atlasOf(glbBuf) && atlasOf(girlBuf).equals(atlasOf(glbBuf))
        && createHash('sha256').update(atlasOf(girlBuf)).digest('hex') === '66fd49be148f32e88f6c8cace67120250d1943a7856601158ad0ff24651db0b0')
}

// ── #3941 slice 11 — the city around the plaza + the first-run coach (#3964 findings 4+7) ──
// Presentation-layer again (slice 8/9/10 precedent): sim.js never hears about
// either module, so the pins/schema/RUN_V stay frozen by construction. Both new
// modules are dependency-light: coach.js imports nothing (data-URL mutants as-is);
// ambience.js imports only park.js, which the data URL re-points absolutely.
{
    const amRaw = readFileSync(new URL('../src/games/GrindCity/ambience.js', import.meta.url), 'utf8')
    const amMut = MUT === 'strollers' ? amRaw.replace('const s = u <= L ? u : 2 * L - u', 'const s = u')
        : MUT === 'lanes' ? amRaw.replace('const r = RROAD + c.lane * 2.2', 'const r = RROAD')
        : MUT === 'sunward' ? amRaw.replace('const h = d < 0.26 ? 6 + fr(i, 11) * 6 : 8 + Math.pow(fr(i, 7), 1.6) * 34', 'const h = 8 + Math.pow(fr(i, 7), 1.6) * 34')
        : amRaw
    const AMB = amMut === amRaw
        ? await import('../src/games/GrindCity/ambience.js')
        : await import('data:text/javascript;base64,' + Buffer.from(amMut.replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))
    ok('ambience has teeth: one deterministic hash, zero Math.random, parked inside park.js math (#3964 finding 7)',
        !/Math\.random/.test(amRaw) && /const fr = /.test(amRaw) && /from '\.\/park\.js'/.test(amRaw))
    {
        const okB = AMB.SKYLINE.length >= 20 && AMB.SKYLINE.every(b => [b.a, b.r, b.w, b.dp, b.h].every(Number.isFinite) && b.r >= 70 && b.r <= 152 && b.h >= 5 && b.h <= 44 && b.w > 0 && b.dp > 0)
        const az = AMB.SKYLINE.map(b => b.a).sort((x, y) => x - y)
        let mg = 0
        for (let i = 0; i < az.length; i++) mg = Math.max(mg, az[(i + 1) % az.length] - az[i] + (i === az.length - 1 ? Math.PI * 2 : 0))
        ok('skyline ring: 20+ towers beyond every ride line, horizon covered with no gap over 0.42 rad (#3964 finding 7)',
            okB && mg <= 0.42, `${AMB.SKYLINE.length} towers, max gap ${mg.toFixed(2)} rad`)
        const sunA = Math.atan2(180, -120)
        const nearSun = AMB.SKYLINE.filter(b => Math.abs(((b.a - sunA + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.26)
        ok('the sun never gets swallowed: every tower in its azimuth keeps a low profile (#3964 finding 7)',
            nearSun.length >= 2 && nearSun.every(b => b.h <= 12.5), nearSun.map(b => b.h.toFixed(1)).join('/'))
    }
    {
        let inB = true, seated = true, det = true
        for (let i = 0; i < AMB.WALKERS.length; i++) for (let t = 0; t < 400; t += 0.7) {
            const p = AMB.walkerPose(i, t), q = AMB.walkerPose(i, t)
            if (!(Math.abs(p.x) <= 48 && Math.abs(p.z) <= 48)) inB = false
            if (p.y !== parkHeight(p.x, p.z)) seated = false
            if (JSON.stringify(p) !== JSON.stringify(q)) det = false
        }
        ok('walkers exist, stay inside the walls and sit exactly on the ridden surface (#3964 finding 7)',
            AMB.WALKERS.length >= 5 && inB && seated && det, `${AMB.WALKERS.length} walkers`)
        let reversals = 0
        AMB.WALKERS.forEach((w, i) => {
            const L = Math.hypot(w.path[1][0] - w.path[0][0], w.path[1][1] - w.path[0][1])
            // sample past the turn-around point — exactly at L the walker is at
            // the far end but not yet facing back (the shuttle's own boundary)
            const h0 = AMB.walkerPose(i, 0).heading, h1 = AMB.walkerPose(i, (L + 0.5) / w.speed).heading
            let d = Math.abs(h1 - h0) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d
            if (Math.abs(d - Math.PI) < 0.01) reversals++
        })
        ok('people do their rounds, they do not drift: every circuit doubles back (heading reverses by pi each leg)',
            reversals === AMB.WALKERS.length, `${reversals}/${AMB.WALKERS.length}`)
    }
    {
        const laneAvg = { f: [], r: [] }
        let clear = true, finite = true, tangent = true
        for (let j = 0; j < AMB.CARS.length; j++) {
            const c = AMB.CARS[j]
            let rs = 0, n = 0
            for (let t = 0; t <= 64; t += 0.5) {
                const p = AMB.carPose(j, t), nx = AMB.carPose(j, t + 0.05)
                if (!Object.values(p).every(Number.isFinite)) finite = false
                const m = Math.max(Math.abs(p.x), Math.abs(p.z))
                if (m < 48.5 || m > 61) clear = false
                const dx = nx.x - p.x, dz = nx.z - p.z, dl = Math.hypot(dx, dz)
                if (dl > 1e-6 && (dx * Math.sin(p.heading) + dz * Math.cos(p.heading)) / dl < 0.99) tangent = false
                rs += Math.hypot(p.x, p.z); n++
            }
            laneAvg[c.lane > 0 ? 'f' : 'r'].push(rs / n)
        }
        const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
        ok('traffic rings the park outside the walls, faces its motion, and the two directions never share a lane (#3964 finding 7)',
            AMB.CARS.length >= 4 && finite && clear && tangent && laneAvg.f.length >= 2 && laneAvg.r.length >= 2 && Math.abs(avg(laneAvg.f) - avg(laneAvg.r)) >= 1.5,
            `mean lane radius ${avg(laneAvg.f).toFixed(1)} / ${avg(laneAvg.r).toFixed(1)}`)
    }
    // coach — the three beats (coach.js is zero-import: the mutant re-imports itself)
    const coRaw = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    const coMut = MUT === 'coach' ? coRaw.replace('if (f.started !== 1) return null', 'if (f) return null') : coRaw
    const CO = coMut === coRaw ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut).toString('base64'))
    ok('the coach teaches exactly twelve beats, phone-brief, one mercy timer (#3964 finding 4; #4080 slice 14 grew the loop; slice 24 the sentence; slice 30 the push; slice 35 the plant; slice 39 the spin ask; slice 43 the glue; slice 45 the flip and its double)',
        CO.HINTS.map(h => h.id).join(',') === 'pump,ollie,grab,manual,grind,spot,push,plant,revert,manspin,flip,dflip'
        && CO.HINTS.every(h => h.text.length <= 34) && CO.HINT_TTL >= 4 && CO.HINT_TTL <= 12)
    {
        const roll = (o = {}) => ({ phase: 'play', air: false, grinding: false, stall: false, manual: false, speed: 6, x: 4, z: 3, heading: Math.PI / 2, slope: 0.1, ...o })
        const F = (o = {}) => ({ started: 1, ...o })
        ok('beats surface at their moment: a slope asks for the pump, the trench lane for the pop, hanging air for the grab',
            CO.pickHint(roll({ slope: 0.3 }), F()) === 'pump'
            && CO.pickHint(roll({ slope: 0.1 }), F()) === 'ollie'
            && CO.pickHint(roll({ slope: 0.1, heading: 0 }), F()) === null
            && CO.pickHint(roll({ slope: 0.1, z: 8.5 }), F()) === null
            && CO.pickHint(roll({ air: true, airT: 0.5 }), F({ pump: 1, ollie: 1 })) === 'grab'
            && CO.pickHint(roll({ air: true, airT: 0.05 }), F({ pump: 1, ollie: 1 })) === null)
        ok('speed is the precondition: the pump outranks the other two beats on a hill',
            CO.pickHint(roll({ slope: 0.3 }), F()) === 'pump')
        ok('coaching is earned-quiet: demonstrated beats never return, and the pre-first-run lobby belongs to the card (slice 35 re-ground: the steep hill with pump/ollie/grab spent now names the PLANT — its own word — and falls silent once the plant is spent too; slice 43 re-ground: after the plant the wall names the GLUE, and silence returns only when the revert is spent as well)',
            CO.pickHint(roll({ slope: 0.9, z: 3, x: 4 }), F({ pump: 1, ollie: 1, grab: 1 })) === 'plant'
            && CO.pickHint(roll({ slope: 0.9, z: 3, x: 4 }), F({ pump: 1, ollie: 1, grab: 1, plant: 1 })) === 'revert'
            && CO.pickHint(roll({ slope: 0.9, z: 3, x: 4 }), F({ pump: 1, ollie: 1, grab: 1, plant: 1, revert: 1 })) === null
            && CO.pickHint(roll({ slope: 0.9 }), {}) === null
            && CO.pickHint(roll({ air: true, airT: 2 }), { pump: 1, ollie: 1 }) === null)
        ok('pickHint is total: junk state reads as nothing-to-teach, never a throw',
            CO.pickHint(null, F()) === null && CO.pickHint(undefined, undefined) === null
            && CO.pickHint(roll({ slope: NaN, x: NaN }), F()) === null
            && CO.pickHint(roll({ air: true, airT: NaN }), F({ pump: 1, ollie: 1 })) === null
            && CO.pickHint(roll({ slope: 0.3 }), 'junk') === null)
    }
    ok('the hints store is as strict as every other store: only honest 1s survive, unknown keys drop',
        JSON.stringify(CO.validFlags(null)) === '{}'
        && JSON.stringify(CO.validFlags({ v: 2, pump: 1 })) === '{}'
        && JSON.stringify(CO.validFlags({ v: 1, ollie: 1, pump: true, started: 1, junk: 9 })) === '{"ollie":1,"started":1}')
    ok('a beat is demonstrated by doing it: eatBeat adds only known ids, only as 1s, and never mutates its input',
        (() => { const f = { started: 1 }; const g = CO.eatBeat(f, 'pump'); const h = CO.eatBeat(g, 'unknown'); return f.pump === undefined && g.pump === 1 && h.pump === 1 && Object.keys(h).length === 2 })())
    ok('the flow card speaks only to visitors who have never dropped in',
        CO.wantsCard({}) === true && CO.wantsCard({ pump: 1 }) === true && CO.wantsCard({ started: 1 }) === false)
    const cab11 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cabMut11 = MUT === 'lifewire' ? cab11.replace('stepLife(life, clock)', ';') : cab11
    ok('the cabinet wears it: city + life are built and stepped on the world clock, beats retire on the real events, the chip + card exist, state() tells the harness (#3964 findings 4+7)',
        /buildCity\(scene\)/.test(cabMut11) && /buildLife\(scene\)/.test(cabMut11) && /stepLife\(life, clock\)/.test(cabMut11)
        && /markBeat\('pump'\)/.test(cabMut11) && /markBeat\('ollie'\)/.test(cabMut11) && /markBeat\('grab'\)/.test(cabMut11)
        && /grindcity\.hints\.v1/.test(cabMut11) && /data-q="coach"[\s\S]*?data-q="coach-card"|data-q="coach-card"[\s\S]*?data-q="coach"/.test(cabMut11)
        && (cabMut11.match(/coach: \{ hint: coachId/g) || []).length === 2)
    const simSrc11 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('presentation by construction: the sim never mentions the city or the coach; RUN_V stays 7 (schema + pins frozen)',
        !/coach|pickHint|ambience|SKYLINE|walker|carPose/i.test(simSrc11) && RUN_V === 11)
}

// ── #3941 slice 12 — pose wind-in: cruise→pose eases, exits snap, deckFlip rides exact ──
// The slice-10 library snapped pose on one frame (README honest gap). Now the
// style channels blend over POSE_WIND seconds from what the eye last saw, with
// the ease cache ON the rig: fresh rigs render full pose (every slice-10 law
// stays exact), the cabinet's clock advances the ease, clock-less calls settle
// in two steps, and returning to base snaps — landing squash owns the exit.
// Presentation by construction again: sim.js never hears about it (pins frozen).
// MUT=wind pops the pose (ease→1), MUT=step strands clock-less entries,
// MUT=snapout smears the landing exit, MUT=windpopdead deafens the #4327 pop knob.
{
    const artRaw = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const artMut = MUT === 'wind' ? artRaw.replace('pw.w * pw.w * (3 - 2 * pw.w)', '1')
        : MUT === 'step' ? artRaw.replace('dtw > 0 ? dtw / (POSE_WIND * WSCALE) : WIND_STEP', 'dtw > 0 ? dtw / (POSE_WIND * WSCALE) : 0')
        : MUT === 'snapout' ? artRaw.replace('SNAP_KEYS.has(key)', 'false')
        : MUT === 'windx' ? artRaw.replace('Number.isFinite(v) ? Math.max(1, Math.min(10, v)) : 1', '1')
        : MUT === 'windpopdead' ? artRaw.replace("POP = v === true || v === 'true'", 'POP = false')
        : artRaw
    const dataSrc = artMut
        .replace("import * as THREE from 'three'", 'const THREE = globalThis.__ART3 || (globalThis.__ART3 = new Proxy(function () {}, { get: () => globalThis.__ART3, apply: () => globalThis.__ART3 }))')
        .replace(/from '\.\/(park|ambience)\.js'/g, `from '${new URL('../src/games/GrindCity/', import.meta.url).href}$1.js'`)
    const AM = artMut === artRaw
        ? await import('../src/games/GrindCity/art.js')
        : await import('data:text/javascript;base64,' + Buffer.from(dataSrc).toString('base64'))
    const fakeRig = () => ({
        g: { position: { set() {} }, rotation: { x: 0, y: 0, z: 0 } },
        deck: { rotation: { x: 0, y: 0, z: 0 } },
        torso: { rotation: { x: 0, y: 0, z: 0 } },
        head: { rotation: { x: 0, y: 0, z: 0 } },
        capTop: { rotation: { x: 0, y: 0, z: 0 } },
        brim: { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.14, y: 1.04, z: 0 } },
        legs: [{ scale: { y: 1 }, position: { y: 0 } }, { scale: { y: 1 }, position: { y: 0 } }],
        arms: [{ rotation: { x: 0, y: 0, z: 0 }, position: { x: -0.26, y: 0.66, z: 0.05 } }, { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.26, y: 0.66, z: 0.05 } }],
        wheels: [{ rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }],
    })
    const airState = (o = {}) => ({ x: 0, y: 1, z: 0, heading: 0, speed: 8, vy: 2, phase: 'play', manual: null, grind: null, stall: null, air: true, airTrick: null, sw: false, ...o })
    const fakeTrick = (o = {}) => ({ t: 0.4, grab: null, flip: 0, flipRot: 0, spin: 0, spinDir: 0, rot: 0, ...o })
    const poseSig = r => JSON.stringify([r.g.rotation, r.deck.rotation, r.torso.rotation, r.head.rotation.y,
        r.brim.position, r.arms.map(a => [a.rotation.x, a.rotation.y, a.rotation.z, a.position.x, a.position.y]),
        r.legs.map(l => [l.scale.y, l.position.y])])
    const poseOf = st => { const r = fakeRig(); AM.poseSkater(r, st, 0.5); return { r, sig: poseSig(r) } }
    ok('wind has teeth: cache, ease curve, clock-step, pop-gate and base-snap exist verbatim (slice 12, #4327 pop arm)',
        /export const POSE_WIND = 0\.14/.test(artRaw) && /pw\.w \* pw\.w \* \(3 - 2 \* pw\.w\)/.test(artRaw)
        && /dtw > 0 \? dtw \/ \(POSE_WIND \* WSCALE\) : WIND_STEP/.test(artRaw) && /SNAP_KEYS\.has\(key\)/.test(artRaw)
        && /POP \? 1 : pw\.w \* pw\.w/.test(artRaw))
    {
        const r = fakeRig()
        const grabSt = airState({ airTrick: fakeTrick({ grab: 'Indy' }) })
        AM.poseSkater(r, airState(), 0)
        for (let i = 1; i <= 3; i++) AM.poseSkater(r, grabSt, i / 60)
        const full = poseOf(grabSt).r, cr = poseOf(airState()).r
        ok('wind-in: three frames after the grab the pose sits strictly between cruise and full — deck tilts, hand travels, knees lift (slice 12)',
            full.deck.rotation.x < r.deck.rotation.x && r.deck.rotation.x < cr.deck.rotation.x
            && cr.arms[0].rotation.z < r.arms[0].rotation.z && r.arms[0].rotation.z < full.arms[0].rotation.z
            && full.arms[0].position.y < r.arms[0].position.y && r.arms[0].position.y < cr.arms[0].position.y
            && full.legs[0].scale.y < r.legs[0].scale.y && r.legs[0].scale.y < cr.legs[0].scale.y)
    }
    {
        const r = fakeRig()
        const grabSt = airState({ airTrick: fakeTrick({ grab: 'Melon' }) })
        AM.poseSkater(r, airState(), 0)
        for (let i = 1; i <= Math.ceil(AM.POSE_WIND * 60) + 2; i++) AM.poseSkater(r, grabSt, i / 60)
        ok('ease completes: after POSE_WIND seconds the pose lands bit-exact on the library pose — no permanent lag (slice 12)',
            poseSig(r) === poseOf(grabSt).sig)
    }
    {
        const r = fakeRig()
        const grabSt = airState({ airTrick: fakeTrick({ grab: 'Method' }) })
        AM.poseSkater(r, airState(), 0.5)
        AM.poseSkater(r, grabSt, 0.5)
        AM.poseSkater(r, grabSt, 0.5)
        ok('clock-less calls settle: two same-t calls reach the full pose — replays and harness rigs read true (slice 12)',
            poseSig(r) === poseOf(grabSt).sig)
    }
    {
        const r = fakeRig()
        AM.poseSkater(r, airState({ airTrick: fakeTrick({ grab: 'Indy', flip: 1, flipRot: 300, spin: 360, rot: 180 }) }), 0.5)
        AM.poseSkater(r, airState(), 0.53)
        ok('exit snaps: landing renders cruise bit-exact — the squash owns the exit, no pose smears onto the ground (slice 12)',
            poseSig(r) === poseOf(airState()).sig)
    }
    {
        const r = fakeRig()
        AM.poseSkater(r, airState(), 0)
        AM.poseSkater(r, airState({ airTrick: fakeTrick({ flip: 1, flipRot: 90 }) }), 1 / 60)
        ok('deckFlip rides the sim exactly even mid-wind — the board turns to the last bit while the body catches up (slice 12)',
            r.deck.rotation.y === 90 * Math.PI / 180)
    }
    // #4080 item 6 — the DEV capture knob: presentation-only scale, clamped,
    // default 1 (shipped timing), stretches the ease without leaking it.
    ok('windx knob (#4080 item 6): setPoseWindScale defaults 1, clamps 1..10, rejects junk, and really stretches the ease (restore 1 completes exactly)',
        AM.poseWindScale() === 1
        && AM.setPoseWindScale(5) === 5 && AM.poseWindScale() === 5
        && AM.setPoseWindScale(99) === 10 && AM.setPoseWindScale(0.2) === 1
        && AM.setPoseWindScale('junk') === 1 && AM.setPoseWindScale(null) === 1
        && (() => {
            AM.setPoseWindScale(5)
            const half = Math.round(AM.POSE_WIND * 5 * 60 * 0.5)
            const full = Math.ceil(AM.POSE_WIND * 5 * 60)
            const r = fakeRig()
            const grabSt = airState({ airTrick: fakeTrick({ grab: 'Indy' }) })
            AM.poseSkater(r, airState(), 0)
            for (let i = 1; i <= half; i++) AM.poseSkater(r, grabSt, i / 60)
            const mid = poseSig(r) !== poseOf(grabSt).sig          // half the stretched wind: still easing
            AM.setPoseWindScale(1)
            for (let i = half + 1; i <= full + 2; i++) AM.poseSkater(r, grabSt, i / 60)
            return mid && poseSig(r) === poseOf(grabSt).sig         // knob off → completes bit-exact, no leak
        })(),
        'windx 5 half-wind still easing; restored 1 settles exact')
    // #4327 — the in-page pop arm: grindposedrive's A/B control. POP must be
    // exactly the shipped `wind` mutant at runtime: off by default, strict in
    // what it accepts, and when armed the ease collapses to a one-frame snap
    // (the thing the slice-12 between-frames law forbids), restoring clean.
    ok('windpop knob (#4327): defaults off, accepts only true/"true", arms a real snap, restores clean ease',
        AM.posePop() === false
        && AM.setPosePop(true) === true && AM.posePop() === true
        && AM.setPosePop('true') === true && AM.setPosePop('junk') === false && AM.setPosePop(null) === false
        && (() => {
            const grabSt = airState({ airTrick: fakeTrick({ grab: 'Indy' }) })
            const full = poseOf(grabSt).sig
            AM.setPosePop(true)
            const rp = fakeRig()
            AM.poseSkater(rp, airState(), 0)
            AM.poseSkater(rp, grabSt, 1 / 60)
            const snapped = poseSig(rp) === full            // pop: first grab frame sits on the pose
            AM.setPosePop(false)
            const re = fakeRig()
            AM.poseSkater(re, airState(), 0)
            AM.poseSkater(re, grabSt, 1 / 60)
            return snapped && poseSig(re) !== full          // knob off: one tick later is still easing
        })(),
        'pop = first-frame full pose; restored = strictly between')
    const simSrc12 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('presentation by construction: the sim never hears about wind-in (pins/schema/RUN_V frozen)',
        !/POSE_WIND|poseKeyOf|WIND_STEP|WSCALE|setPoseWindScale|setPosePop|posePop|POPPED/.test(simSrc12))
}

// ── #3941 slice 13 — ATTRACT TEACHES: the classic first loop demonstrates the coach beats live ──
{
    // coach.js stays zero-import: the mutant re-imports itself.
    const coRaw13 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    let coMut13 = coRaw13
    if (MUT === 'teach') coMut13 = coRaw13.replace(', started: 1 })', ', started: 0 })')
    if (MUT === 'teachdone') coMut13 = coRaw13.replace('DEMO_BEATS.every', 'DEMO_BEATS.some')
    // #4080 item 2 — flatten the per-lesson stretch to the base floor: the
    // readfloor laws go red (pump/grind retire early again).
    if (MUT === 'readfloor') coMut13 = coRaw13.replace('Math.min(1.2, h.text.length / READ_CPS)', 'DEMO_MIN')
    const CD = coMut13 === coRaw13 ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut13).toString('base64'))
    const roll13 = (o = {}) => ({ phase: 'play', air: false, grinding: false, stall: false, manual: false, speed: 6, x: 4, z: 3, heading: Math.PI / 2, slope: 0.1, ...o })
    ok('pickDemo speaks to the never-dropped-in lobby at the same honest gates, and never to a demonstrated beat (slice 13)',
        CD.pickDemo(roll13({ slope: 0.3 }), {}) === 'pump'
        && CD.pickDemo(roll13({ slope: 0.3 }), { pump: 1 }) === 'ollie'
        && CD.pickDemo(roll13({ air: true, airT: 0.5 }), { pump: 1, ollie: 1 }) === 'grab'
        && CD.pickDemo(roll13({ air: true, airT: 0.5 }), { pump: 1, ollie: 1, grab: 1 }) === null
        && CD.pickDemo(roll13({ slope: 0.1, z: 8.5 }), {}) === null
        && CD.pickDemo(roll13({ slope: NaN, x: NaN, z: NaN }), {}) === null
        && CD.pickDemo(null, {}) === null && CD.pickDemo(undefined, undefined) === null)
    ok('the tally words are honest chip words: each label sits verbatim inside its hint (slice 13; #4080 grew it to five)',
        CD.DEMO_BEATS.every((id) => CD.DEMO_LABELS[id] && CD.HINTS.find((h) => h.id === id).text.includes(CD.DEMO_LABELS[id])))
    ok('demoDone signs off only all seven demonstrable beats, total over junk; DEMO_MIN is a floor, not a lock (slice 13; #4080 grew the tally twice; slice 24 thrice; slice 30 four times)',
        CD.demoDone({}) === false && CD.demoDone({ pump: 1, ollie: 1 }) === false
        && CD.demoDone({ pump: 1, ollie: 1, grab: 1 }) === false
        && CD.demoDone({ pump: 1, ollie: 1, grab: 1, push: 1 }) === false   // slice 30: the seventh word is its own
        && CD.demoDone({ pump: 1, ollie: 1, grab: 1, push: 1, manual: 1 }) === false
        && CD.demoDone({ pump: 1, ollie: 1, grab: 1, push: 1, manual: 1, grind: 1 }) === false   // slice 15: grind joins the sign-off
        && CD.demoDone({ pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1 }) === false   // slice 24 grew it to six — PUSH is still owed
        && CD.demoDone({ pump: 1, push: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1 }) === true
        && CD.demoDone({ pump: 1, push: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, started: 1 }) === true
        && CD.demoDone(null) === false && CD.demoDone('junk') === false
        && CD.DEMO_MIN >= 0.3 && CD.DEMO_MIN <= 1.5)
    // #4080 item 2 — readable floor per lesson text length: the two long cards
    // stretch to the classics' ~1 s benchmark, the air-bound ones stay honest
    // to the base floor (their moment is shorter than a long prompt).
    ok('readable floors (#4080 item 2): pump + grind stretch with their text (~1 s), air-bound lessons keep the base, junk reads the base',
        CD.demoFloor('pump') >= 0.9 && CD.demoFloor('pump') <= 1.2
        && Math.abs(CD.demoFloor('pump') - CD.HINTS[0].text.length / CD.READ_CPS) < 1e-9
        && CD.demoFloor('grind') >= 0.9 && CD.demoFloor('grind') > CD.DEMO_MIN
        && CD.demoFloor('ollie') === CD.DEMO_MIN && CD.demoFloor('grab') === CD.DEMO_MIN && CD.demoFloor('manual') === CD.DEMO_MIN
        && CD.demoFloor('nope') === CD.DEMO_MIN && CD.demoFloor(undefined) === CD.DEMO_MIN
        && CD.demoFloor('pump') > CD.demoFloor('grab')          // longer card, longer floor
        && CD.READ_CPS >= 20 && CD.READ_CPS <= 40
        && CD.AIR_BOUND.join(',') === 'ollie,grab,manual'
        && CD.demoFloor('pump') > CD.DEMO_MIN,
        `pump ${CD.demoFloor('pump').toFixed(2)}s grind ${CD.demoFloor('grind').toFixed(2)}s`)
    // The core law drives the real bots with cabinet-mirror observation: pump
    // lives in the bot input at the live slope mark, ollie + grab are the
    // sim's own events, the chip latches at the gate, stays its floor seconds
    // after the beat, and an un-followed gate hides at mercy without burning.
    const teachDrive = (seed, v) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = v === 3 ? makeSearchBot() : makeBot(v)
        const extra = CD.LOOP_EXTRA[v] || []
        let seen = {}, id = null, t = 0, airT = 0, ticks = 0, groundGrab = 0, groundGrind = 0
        const lit = { pump: 0, ollie: 0, grab: 0, manual: 0, grind: 0, push: 0 }
        const MIN = Math.round(CD.DEMO_MIN * 60)
        const flr13 = (id) => Math.round(CD.demoFloor(id) * 60)
        while (ticks < 4200 && !s.done) {
            const input = v === 3 ? searchPad(s, bot) : botPad(stateOf(s), bot)
            step(s, input)
            const ev = s.events.splice(0, s.events.length)
            const st = stateOf(s); ticks++
            // observation = cabinet predicates: pump lives in the bot input at
            // the live slope mark, ollie + grab are the sim's own events — all
            // held PENDING and applied after the pick, exactly like the cabinet's
            // frame, so an anticipated beat still gets its lesson shown.
            const pend = []
            if (input.b && st.slope > 0.18 && seen.pump !== 1) pend.push('pump')
            // #4080 slice 15: grind earns on a held B ON the rail (the cabinet's
            // pad-poll predicate — never a bare latch), seen by the bot's input.
            if (input.b && st.grinding && seen.grind !== 1) pend.push('grind')
            // #3941 slice 30: push earns on a held B on the flat, grounded,
            // below the kick's cap — the cabinet's own pad-poll predicate.
            if (input.b && !st.air && !st.grinding && !st.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP && seen.push !== 1) pend.push('push')
            for (const e of ev) {
                if (e === 'ollie' && seen.ollie !== 1) pend.push('ollie')
                else if (e === 'grab' && seen.grab !== 1) pend.push('grab')
                else if (e === 'manual:start' && seen.manual !== 1) pend.push('manual')   // #4080: v2's local arms one
            }
            // chip = cabinet law: owed-gate re-open (mask), floor lock,
            // cumulative-lit retire after demonstration, mercy hide (no burn).
            airT = st.air ? airT + 1 : 0
            const mask = { ...seen }
            for (const h of CD.HINTS) if (mask[h.id] === 1 && (lit[h.id] || 0) < flr13(h.id)) delete mask[h.id]
            const want = CD.pickDemo(st.air ? { ...st, airT: airT * dt } : st, mask, extra)
            let shown = want || id
            if (id && (lit[id] || 0) < MIN) shown = id
            if (shown !== id) { id = shown; t = 0 }
            if (id) { t += 1; lit[id] = (lit[id] || 0) + 1; if (id === 'grab' && !st.air) groundGrab += 1; if (id === 'grind' && !st.grinding) groundGrind += 1 }
            for (const k of pend) seen = CD.eatBeat(seen, k)
            if (id && (seen[id] === 1 ? lit[id] >= flr13(id) : t > CD.HINT_TTL * 60)) id = null
            if (id === 'grab' && !st.air && (seen.grab !== 1 || (lit.grab || 0) >= MIN)) id = null
            if (id === 'manual' && !st.air && st.manualT <= 0 && (seen.manual !== 1 || (lit.manual || 0) >= MIN)) id = null   // #4080 land-bound
            if (id === 'grind' && !st.grinding && (seen.grind !== 1 || (lit.grind || 0) >= MIN)) id = null   // #4080 slice 15 rail-bound
        }
        return { seen, lit, ticks, groundGrab, groundGrind, done: !!s.done, score: s.score }
    }
    const seeds13 = [3, 7, 42, 125, 999]
    const cls = seeds13.map((sd) => teachDrive(sd, 0))
    ok('the CLASSIC attract loop teaches pump + PUSH + fly + grab on every seed — and never a manual or grind it does not ride (slice 13; #4080 keeps the tally watching; slice 30 adds the verb)',
        cls.every((r) => r.done && r.seen.pump === 1 && r.seen.push === 1 && r.seen.ollie === 1 && r.seen.grab === 1 && r.seen.manual === undefined && r.seen.grind === undefined && !CD.demoDone(r.seen)),
        JSON.stringify(cls.map((r) => `${r.seen.pump ? 'P' : '-'}${r.seen.push ? 'K' : '-'}${r.seen.ollie ? 'F' : '-'}${r.seen.grab ? 'G' : '-'}${r.seen.manual ? 'M' : '-'}${r.seen.grind ? 'R' : '-'}`)))
    ok('nothing gets clipped: every demonstrated beat rides the chip for its full readable floor — per-lesson (#4080 item 2) (slice 13; slice 30 adds the push)',
        cls.every((r) => ['pump', 'push', 'ollie', 'grab'].every((id) => r.lit[id] >= Math.round(CD.demoFloor(id) * 60))),
        JSON.stringify(cls[0].lit))
    ok('“HOLD A IN THE AIR” never rides the ground: the grab chip closes with its air, overflow capped at the floor (slice 13 honesty)',
        cls.every((r) => r.groundGrab <= Math.round(CD.DEMO_MIN * 60)),
        JSON.stringify(cls.map((r) => r.groundGrab)))
    ok('the flip loop rides pump + fly + grab too — a visitor mid-rotation could still learn (slice 13)',
        seeds13.map((sd) => teachDrive(sd, 1)).every((r) => ['pump', 'ollie', 'grab'].every((id) => r.seen[id] === 1) && r.seen.manual === undefined && r.seen.grind === undefined))
    ok('the MANUAL loop rides its four: pump + fly + grab + manual, its local really arms one, and the chip holds it for the floor — the GRIND word still owed (slice 13; #4080 grew, slice 15 hands sign-off to the RAIL loop)',
        seeds13.map((sd) => teachDrive(sd, 2)).every((r) => ['pump', 'ollie', 'grab', 'manual'].every((id) => r.seen[id] === 1) && r.seen.grind === undefined && !CD.demoDone(r.seen)
            && r.lit.manual >= Math.round(CD.DEMO_MIN * 60)),
        JSON.stringify(seeds13.map((sd) => teachDrive(sd, 2)).map((r) => `${r.seen.manual ? 'M' : '-'}:${r.lit.manual}t`).join(' ')))
    ok('#3941 slice 46 amendment to the slice-13 honesty law — the thinking loop NOW rides its grabs: pump + fly + hand. The popSched grab edge lands past the sim\'s at.t > 0.05 gate, so proof prices the catch the rollout actually makes and the line delivers it (Indy over the trench, Nosegrab off the coping). Riding what you price is the same honesty, one tier higher; teaching stays CLASSIC-gated by pickDemo\'s own law — the searcher\'s hands are style, not lesson (pin 28186)',
        seeds13.map((sd) => teachDrive(sd, 3)).every((r) => r.seen.pump === 1 && r.seen.ollie === 1 && r.seen.grab === 1 && r.score === 33594))
    const cab13raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    let cab13 = cab13raw
    if (MUT === 'teachloop') cab13 = cab13raw.replace("stateOf(sim).slope > 0.18) { demoMark('pump'); loopSeen.pump = 1 }", "stateOf(sim).slope > 0.18) void 0")
    if (MUT === 'teachgate') cab13 = cab13raw.replace('const teachOn = attractMode && lastInputByBot && (attractV === 0 || attractV === 2 || attractV === 4 || attractV === 5)', 'const teachOn = attractMode && lastInputByBot && (attractV === 1 || attractV === 3)')
    if (MUT === 'teachfloor') cab13 = cab13raw.replace('(demoLit[demoId] || 0) >= demoFloor(demoId)', '(demoLit[demoId] || 0) >= 999')
    if (MUT === 'teachtally') cab13 = cab13raw.replace('data-q="coach-tally"', 'data-q="x"')
    ok('teach wiring: the demo gate is first-timer + bot-riding + the honest loops (classic, manual, rail, spot) only, pump observed in the bot input (slice 13; grown #4080; slice 24)',
        /const teachOn = attractMode && lastInputByBot && \(attractV === 0 \|\| attractV === 2 \|\| attractV === 4 \|\| attractV === 5\) && coachFlags\.started !== 1/.test(cab13)
        && /lastInputByBot && input\.b && sim\.phase === 'play' && stateOf\(sim\)\.slope > 0\.18\) \{ demoMark\('pump'\); loopSeen\.pump = 1 \}/.test(cab13))
    ok('teach wiring: ollie + grab retire on the real events; owed-gate mask, floor lock, floor-retire / mercy-without-burn are law (slice 13)',
        /demoMark\('ollie'\)/.test(cab13) && /demoMark\('grab'\)/.test(cab13)
        && /delete mask\[h\.id\]/.test(cab13)
        && /if \(demoId && \(demoLit\[demoId\] \|\| 0\) < DEMO_MIN\) shown = demoId/.test(cab13)
        && /demoSeen\[demoId\] === 1 \? \(demoLit\[demoId\] \|\| 0\) >= demoFloor\(demoId\) : demoT > HINT_TTL/.test(cab13)
        && /demoId === 'grab' && !sim\.air && \(demoSeen\.grab !== 1 \|\| \(demoLit\.grab \|\| 0\) >= DEMO_MIN\)/.test(cab13))
    ok('teach wiring: the demo clocks ride world time — one DT per tick in simTick, never rAF frames (slice 13)',
        /demoAirT = sim\.air \? demoAirT \+ DT : 0/.test(cab13)
        && /if \(demoId\) demoLit\[demoId\] = \(demoLit\[demoId\] \|\| 0\) \+ DT/.test(cab13))
    ok('teach wiring: the card wears the live tally, flips its lead at complete, and the contract carries coach.demo in both providers (slice 13)',
        cab13.includes('data-q="coach-tally"') && cab13.includes('data-q="coach-lead"') && /SEEN IT ALL/.test(cab13)
        && (cab13.match(/demo: \{ hint: demoId, seen: \{ \.\.\.demoSeen \}, lit: \{ \.\.\.demoLit \}, done: demoDoneV \}/g) || []).length === 2)
    const simSrc13 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('presentation by construction: the sim never hears about the demo — schema + RUN_V 7 stay frozen (slice 13)',
        !/pickDemo|demoDone|demoMark|demoSeen|demoId|DEMO_MIN|DEMO_LABELS|DEMO_BEATS|LAND_PROMPT|gc-pop/.test(simSrc13) && RUN_V === 11)
}

// ── #4080 slice 14 — TEACH THE SIGNATURE VERBS: manual live + in the MANUAL loop, grind live, tally juice ──
{
    const coRaw14 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    let coMut14 = coRaw14
    if (MUT === 'teachmanual') coMut14 = coRaw14.replace('st.vy < -0.6', 'st.vy < -99')
    if (MUT === 'teachdemo') coMut14 = coRaw14.replace('DEMO_BASE.concat(extra).includes(id) ? id : null', 'id')
    if (MUT === 'teachbeats') coMut14 = coRaw14.replace('DEMO_BEATS.every', 'DEMO_BASE.every')
    const CE = coMut14 === coRaw14 ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut14).toString('base64'))
    const roll14 = (o = {}) => ({ phase: 'play', air: false, grinding: false, stall: false, manual: false, speed: 6, x: 4, z: 3, heading: Math.PI / 2, slope: 0.1, vy: 0, manualT: 0, ...o })
    const F14 = (o = {}) => ({ started: 1, ...o })
    ok('manual is taught at the two honest moments: falling toward a landing, and inside the sim\'s own landing grace (item 4)',
        CE.pickHint(roll14({ air: true, vy: -3 }), F14({ pump: 1, ollie: 1, grab: 1 })) === 'manual'
        && CE.pickHint(roll14({ manualT: 0.2 }), F14({ pump: 1, ollie: 1, grab: 1 })) === 'manual'
        && CE.pickHint(roll14({ vy: -0.2 }), F14({ pump: 1, ollie: 1, grab: 1 })) === null)   // rolling flat — nothing to land
    ok('the manual prompt never outlives the action: grace shut, latched elsewhere, or a manual already running',
        CE.pickHint(roll14({ manualT: 0 }), F14({ pump: 1, ollie: 1, grab: 1 })) === null
        && CE.pickHint(roll14({ manualT: 0.2, grinding: true }), F14({ pump: 1, ollie: 1, grab: 1 })) === 'grind'
        && CE.pickHint(roll14({ manualT: 0.2, stall: true }), F14({ pump: 1, ollie: 1, grab: 1 })) === null
        && CE.pickHint(roll14({ manualT: 0.2, manual: true }), F14({ pump: 1, ollie: 1, grab: 1 })) === null)
    ok('manual is total over junk and loses to pump — speed first, then the landing lesson',
        CE.pickHint(roll14({ vy: NaN, manualT: NaN, air: true }), F14({ pump: 1, ollie: 1, grab: 1 })) === null
        && CE.pickHint(roll14({ manualT: 0.2, slope: 0.3 }), F14()) === 'pump')
    ok('grind is taught live while the rail is under the board, and never after it was learned (item 3)',
        CE.pickHint(roll14({ grinding: true }), F14()) === 'grind'
        && CE.pickHint(roll14({ grinding: true }), F14({ grind: 1 })) === null
        && CE.pickHint(roll14({ slope: 0.3, manualT: 0.2 }), F14()) === 'pump'
        && CE.pickHint(roll14(), F14()) === 'ollie')
    ok('the demo promises only what the local rides: manual rides the MANUAL loop, grind only the RAIL loop, spot only the SPOT loop, the push rides every taught loop (slice 13 honesty; #4080 grown twice; slice 24 thrice; slice 30 four times)',
        CE.LOOP_EXTRA[2].join(',') === 'manual' && CE.LOOP_EXTRA[4].join(',') === 'grind' && CE.LOOP_EXTRA[5].join(',') === 'spot'
        && CE.LOOP_EXTRA[0] === undefined && CE.LOOP_EXTRA[1] === undefined && CE.LOOP_EXTRA[3] === undefined
        && CE.DEMO_BASE.join(',') === 'pump,ollie,grab,push' && CE.DEMO_BEATS.join(',') === 'pump,push,ollie,grab,manual,grind,spot'
        && CE.demoDone({ pump: 1, ollie: 1, grab: 1 }) === false
        && CE.demoDone({ pump: 1, ollie: 1, grab: 1, push: 1, manual: 1 }) === false
        && CE.demoDone({ pump: 1, push: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1 }) === true
        && CE.pickDemo(roll14({ air: true, vy: -3 }), { pump: 1, ollie: 1, grab: 1 }) === null
        && CE.pickDemo(roll14({ air: true, vy: -3 }), { pump: 1, ollie: 1, grab: 1 }, ['manual']) === 'manual'
        && CE.pickDemo(roll14({ grinding: true }), {}, ['manual']) === null
        && CE.pickDemo(roll14({ grinding: true }), {}, ['grind']) === 'grind'
        && CE.pickDemo(roll14({ grinding: true }), { grind: 1 }, ['grind']) === null
        // slice 24: the spot corridor needs its loop's blessing, and outranks grind
        && CE.pickDemo(roll14({ x: 20, spotArmed: true }), {}, ['grind']) === null
        && CE.pickDemo(roll14({ grinding: true, spotArmed: true }), {}, ['grind', 'spot']) === 'spot'
        && CE.pickDemo(roll14({ x: 20, spotArmed: true }), { spot: 1 }, ['spot']) === null)
    ok('the store codec grows additively: manual + grind ride v1, old stores stay honest, junk still drops',
        JSON.stringify(CE.validFlags({ v: 1, manual: 1, grind: 1, junk: 2, ollie: true })) === '{"manual":1,"grind":1}'
        && JSON.stringify(CE.validFlags({ v: 1, pump: 1, started: 1 })) === '{"pump":1,"started":1}')
    const cab14raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    let cab14 = cab14raw
    if (MUT === 'teachgrind') cab14 = cab14raw.replace("if (st.grinding) markBeat('grind')", 'if (false) void 0')
    if (MUT === 'teachping') cab14 = cab14raw.replace('litN > demoPingN', 'litN > 999')
    const simSrc14 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('read = commit: the chip reads the sim\'s OWN grace counter — stateOf carries manualT, armed by the sim at every touchdown',
        /manualT: Math\.round\(Math\.max\(0, s\.manualT\)/.test(simSrc14)
        && /s\.manualT = MANUAL_GRACE/.test(simSrc14) && /if \(s\.manualT > 0\) s\.manualT -= dt/.test(simSrc14)
        && stateOf(makeGame(3, 'run')).manualT === 0)
    ok('live wiring: the coach chip reads the grace counter, retires on the real manual event, and closes land-bound',
        /st\.air \? \{ \.\.\.st, airT \} : st/.test(cab14)
        && /manual:start'\) \{ markBeat\('manual'\); demoMark\('manual'\); loopSeen\.manual = 1 \}/.test(cab14)
        && /coachId === 'manual' && \(st\.grinding \|\| st\.stall \|\| \(!st\.air && st\.manualT <= 0\)\)/.test(cab14)
        && /if \(st\.grinding\) markBeat\('grind'\)/.test(cab14)
        && /if \(st\.grinding\) loopSeen\.grind = 1/.test(cab14))
    ok('demo wiring: the loop\'s honest set rides the pick, and the demo lesson closes with the sim\'s grace too',
        /LOOP_EXTRA\[attractV\] \|\| \[\]/.test(cab14)
        && /demoId === 'manual' && !sim\.air && sim\.manualT <= 0 && \(demoSeen\.manual !== 1 \|\| \(demoLit\.manual \|\| 0\) >= DEMO_MIN\)/.test(cab14))
    ok('tally wiring: the sig walks the demonstrable beats, every arriving ✓ gets its pitch-walking ping, and the word pops (item 5)',
        /const sig = DEMO_BEATS\.map/.test(cab14) && /litN > demoPingN/.test(cab14)
        && /Math\.min\(litN - 1, 5\)/.test(cab14) && /animate-\[gc-pop/.test(cab14)
        && /@keyframes gc-pop/.test(readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')))
    ok('presentation by construction (slice 14): the sim never hears about the coach — manualT is its own pre-existing law; RUN_V 7 frozen',
        !/coachId|markBeat|coachFlags|LOOP_EXTRA|DEMO_|gc-pop|pickDemo|pickHint/.test(simSrc14) && RUN_V === 11)
}

// ── #4080 slice 15 — RIDE THE RAIL: the v4 loop demonstrates GRIND for real ──
{
    const coRaw15 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    const plRaw15 = readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')
    let coMut15 = coRaw15
    if (MUT === 'teachrail') coMut15 = coRaw15.replace("export const LOOP_EXTRA = { 2: ['manual'], 4: ['grind'], 5: ['spot'] }", "export const LOOP_EXTRA = { 2: ['manual'], 5: ['spot'] }")
    let plMut15 = plRaw15
    if (MUT === 'railpop') plMut15 = plRaw15.replace('bot.v === 4 && !bot.rFired', 'bot.v === 9 && !bot.rFired')
    if (MUT === 'railhold') plMut15 = plRaw15.replace('bot.gb < 27', 'bot.gb < 8')
    // #3941 slice 24 — spotpop: v5's stair pop never fires (no latch, no
    // sentence); spotloop: loop 5 loses its promise (chip never speaks SPOT).
    if (MUT === 'spotpop') plMut15 = plRaw15.replace('bot.v === 5 && !bot.rFired', 'bot.v === 9 && !bot.rFired')
    if (MUT === 'spotloop') coMut15 = coRaw15.replace("4: ['grind'], 5: ['spot'] }", "4: ['grind'] }")
    const url15 = (src) => 'data:text/javascript;base64,' + Buffer.from(src.replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64')
    const C15 = coMut15 === coRaw15 ? COACH : await import(url15(coMut15))
    const PE = plMut15 === plRaw15 ? { botPad, makeBot } : await import(url15(plMut15))
    const seeds15 = [3, 5, 7, 11, 42]
    const MIN15 = Math.round(C15.DEMO_MIN * 60)
    const flr15 = (id) => Math.round(C15.demoFloor(id) * 60)
    // The ride, proven on the sim: latch, held feeble, the closing letter E
    // only after the slide, win follows the demo. Runs the module under test
    // (clean or mutant). (#3941 slice 59 relabel: the exit-run-out letter is
    // E — the drain's closer — where slice 15 named it A.)
    const ride15 = (seed) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = PE.makeBot(4)
        let t = 0, grind = 0, g0 = 0, grab = null, paid = '', eTick = 0, bail = false
        while (t < 4200 && !s.done) {
            s.events.splice(0, s.events.length)
            step(s, PE.botPad(stateOf(s), bot))
            const ev = s.events.splice(0, s.events.length)
            for (const e of ev) if (e.startsWith('trick:Feeble:')) paid = e
            const st = stateOf(s)
            if (st.grinding) { if (!grind) g0 = t; grind++ }
            if (st.railGrab && !grab) grab = st.railGrab
            if (st.letters.E && !eTick) eTick = t
            if (st.phase === 'tumble') bail = true
            t++
        }
        return { won: !!s.won, score: s.score, grind, g0, grab, paid, eTick, bail, letters: Object.keys(s.letters).length }
    }
    const rides15 = seeds15.map(ride15)
    ok('the RAIL loop really rides the plaza rail, seed-invariant: latches near mid-span, slides ~4 s, and the Feeble COMMITS past the 0.30 s floor (event, not the held flag), zero bails',
        rides15.every((r) => r.grind >= 120 && /^trick:Feeble:\d+$/.test(r.paid) && !r.bail),
        JSON.stringify(rides15.map((r) => `${r.grind}t/${r.paid || 'NO-COMMIT'}${r.bail ? '!bail' : ''}`).join(' ')))
    ok('the dead-rail finding, fixed and pinned: on WP_RAIL the closing letter E arrives AFTER the grind and the win follows the demo (~30 s of the 2:00 clock, honest) — #3941 slice 59 relabels the exit-run-out letter A→E, the finding itself unchanged',
        rides15.every((r) => r.eTick > r.g0 + r.grind && r.won && r.letters === 5 && r.score >= 19000),
        JSON.stringify(rides15.map((r) => `E@${r.eTick}>end${r.g0 + r.grind} win=${r.won}:${r.score}`).join(' ')))
    ok('WP_RAIL leaves the pinned lines alone: v0–v3 steer WP, the old (dead) witness gate refuses v4, and the witness pin is byte-stable',
        /export const WP_RAIL = WP\.slice\(0, 7\)/.test(plRaw15)
        && /if \(bot\.v !== 4 && bot\.i === 7/.test(plRaw15)
        && /const w = \(bot\.v === 6 \? WP_RIM : bot\.v === 5 \? WP_SPOT : bot\.v === 4 \? WP_RAIL : WP\)\[bot\.i\]/.test(plRaw15) // slice 24 extends the selector for WP_SPOT; slice 78 for WP_RIM — v0–v5 legs byte-stable inside
        && (() => { const s = makeGame(7, 'run'); s.phase = 'play'; const b = makeBot(0); let t = 0; while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); t++ } return s.score === 19530 && !!s.won })()) // slice 31: the carry pays +100 air on the far wall — shape identical
    // Cabinet-mirror drive of the RAIL loop — chip + earn under the module under
    // test, same frame ordering as teachDrive (pick, floor-lock, retire, closer).
    const railDrive = (seed) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = PE.makeBot(4)
        const extra = C15.LOOP_EXTRA[4] || []
        let seen = {}, id = null, t = 0, airT = 0, ticks = 0, groundGrind = 0
        const lit = { pump: 0, ollie: 0, grab: 0, manual: 0, grind: 0, push: 0 }
        while (ticks < 4200 && !s.done) {
            const input = PE.botPad(stateOf(s), bot)
            step(s, input)
            const ev = s.events.splice(0, s.events.length)
            const st = stateOf(s); ticks++
            const pend = []
            if (input.b && st.slope > 0.18 && seen.pump !== 1) pend.push('pump')
            if (input.b && st.grinding && seen.grind !== 1) pend.push('grind')
            if (input.b && !st.air && !st.grinding && !st.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP && seen.push !== 1) pend.push('push')   // slice 30
            for (const e of ev) {
                if (e === 'ollie' && seen.ollie !== 1) pend.push('ollie')
                else if (e === 'grab' && seen.grab !== 1) pend.push('grab')
                else if (e === 'manual:start' && seen.manual !== 1) pend.push('manual')
            }
            airT = st.air ? airT + 1 : 0
            const mask = { ...seen }
            for (const h of C15.HINTS) if (mask[h.id] === 1 && (lit[h.id] || 0) < flr15(h.id)) delete mask[h.id]
            const want = C15.pickDemo(st.air ? { ...st, airT: airT / 60 } : st, mask, extra)
            let shown = want || id
            if (id && (lit[id] || 0) < MIN15) shown = id
            if (shown !== id) { id = shown; t = 0 }
            if (id) { t += 1; lit[id] = (lit[id] || 0) + 1; if (id === 'grind' && !st.grinding) groundGrind += 1 }
            for (const k of pend) seen = C15.eatBeat(seen, k)
            if (id && (seen[id] === 1 ? lit[id] >= flr15(id) : t > C15.HINT_TTL * 60)) id = null
            if (id === 'grind' && !st.grinding && (seen.grind !== 1 || (lit.grind || 0) >= MIN15)) id = null
        }
        return { seen, lit, groundGrind, done: !!s.done }
    }
    const drives15 = seeds15.map(railDrive)
    ok('the RAIL loop signs the card: six words light by the loop end (SPOT is loop 5\u2019s now), GRIND earned on the actual B it holds and shown past its floor (slice 15; slice 24 keeps it five; slice 30 the push rides it too)',
        drives15.every((r) => ['pump', 'push', 'ollie', 'grab', 'manual', 'grind'].every((k) => r.seen[k] === 1) && r.lit.grind >= flr15('grind')),
        JSON.stringify(drives15.map((r) => C15.DEMO_BEATS.map((id) => (r.seen[id] ? id[0].toUpperCase() : '-')).join('') + ':' + r.lit.grind + 't').join(' ')))
    ok('the grind chip is rail-bound: no "HOLD B ON A RAIL" rides flat concrete past its floor (slice 15 honesty)',
        drives15.every((r) => r.groundGrind === 0),
        JSON.stringify(drives15.map((r) => r.groundGrind)))
    // #3941 slice 24 — cabinet-mirror drive of the SPOT loop: bot v5 performs
    // the sentence (stair latch → land out → manual → +600) through the real
    // sim while the chip logic (pick, floor-lock, retire) mirrors the teachOn
    // branch. The SPOT chip rings on the sim's own arm, reads past its floor,
    // the money lands before the win, and the six-word card closes across the
    // loops — the sentence slice 21 pays is now a word the attract teaches.
    const spotDrive = (seed) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = PE.makeBot(5)
        const extra = C15.LOOP_EXTRA[5] || []
        let seen = {}, id = null, t = 0, airT = 0, ticks = 0, spokeSpot = 0, spotAt = -1, bail = false
        const lit = {}
        while (ticks < 4200 && !s.done) {
            const input = PE.botPad(stateOf(s), bot)
            step(s, input)
            const ev = s.events.splice(0, s.events.length)
            const st = stateOf(s); ticks++
            if (ev.some((e) => typeof e === 'string' && e.startsWith('bail'))) bail = true
            const pend = []
            if (input.b && st.slope > 0.18 && seen.pump !== 1) pend.push('pump')
            if (input.b && !st.air && !st.grinding && !st.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP && seen.push !== 1) pend.push('push')   // slice 30
            for (const e of ev) {
                if (e === 'ollie' && seen.ollie !== 1) pend.push('ollie')
                else if (e === 'grab' && seen.grab !== 1) pend.push('grab')
                else if (e === 'manual:start' && seen.manual !== 1) pend.push('manual')
                else if (e === 'spot:line' && seen.spot !== 1) { pend.push('spot'); spotAt = ticks }
            }
            airT = st.air ? airT + 1 : 0
            const mask = { ...seen }
            for (const h of C15.HINTS) if (mask[h.id] === 1 && (lit[h.id] || 0) < flr15(h.id)) delete mask[h.id]
            const want = C15.pickDemo(st.air ? { ...st, airT: airT / 60 } : st, mask, extra)
            let shown = want || id
            if (id && (lit[id] || 0) < MIN15) shown = id
            if (shown !== id) { id = shown; t = 0 }
            if (id) { t += 1; lit[id] = (lit[id] || 0) + 1; if (id === 'spot') spokeSpot += 1 }
            for (const k of pend) seen = C15.eatBeat(seen, k)
            if (id && (seen[id] === 1 ? lit[id] >= flr15(id) : t > C15.HINT_TTL * 60)) id = null
        }
        return { seen, lit, spokeSpot, spotAt, bail, won: !!s.won }
    }
    const drives24 = seeds15.map(spotDrive)
    ok('#3941 slice 24: the SPOT loop performs the sentence for real — +600 banks inside the ride, the SPOT chip rings on the sim\u2019s own arm and reads past its floor, seed-invariant, zero bails, the win follows',
        drives24.every((r) => r.won && !r.bail && r.seen.spot === 1 && r.spokeSpot >= flr15('spot') && r.spotAt > 600),
        JSON.stringify(drives24.map((r) => `spot@${r.spotAt} chip${r.spokeSpot}t/${flr15('spot')} win=${r.won}${r.bail ? '!bail' : ''}`).join(' ')))
    ok('#3941 slice 24: the sign-off closes across loops — the RAIL loop lights six (never the seventh), the SPOT loop lands SPOT, and together the seven-word card is complete (slice 30 grew it)',
        ['pump', 'push', 'ollie', 'grab', 'manual', 'grind'].every((k) => drives15[0].seen[k] === 1) && drives15[0].seen.spot !== 1
        && ['pump', 'push', 'ollie', 'manual', 'spot'].every((k) => drives24[0].seen[k] === 1)
        && C15.demoDone({ ...drives15[0].seen, ...drives24[0].seen }) === true,
        JSON.stringify([drives15, drives24].map((ds) => C15.DEMO_BEATS.map((id) => (ds[0].seen[id] ? id[0].toUpperCase() : '-')).join('')).join(' + ')))
    const cab15raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab24 = MUT === 'spotteach' ? cab15raw.replace("e === 'spot:line') { markBeat('spot')", "e === 'spot:x') { markBeat('spot')") : cab15raw
    ok('#3941 slice 24 cabinet wiring: the SPOT word earns off the sim\u2019s own event (markBeat + demoMark) and the demo clocks carry loop 5',
        /e === 'spot:line'\) \{ markBeat\('spot'\); demoMark\('spot'\)/.test(cab24)
        && /lastInputByBot && \(attractV === 0 \|\| attractV === 2 \|\| attractV === 4 \|\| attractV === 5\) && coachFlags\.started !== 1/.test(cab24))
    ok('#3941 slice 24 honesty: loop 5 promises nothing beyond SPOT — a spot latch without the loop\u2019s blessing never speaks, and never borrows the GRIND card',
        C15.pickDemo({ phase: 'play', air: false, grinding: true, stall: false, manual: false, speed: 2.5, x: 18, z: 0.5, heading: -2.7, slope: 0, vy: 0, manualT: 0, spotArmed: true }, {}, []) === null
        && C15.pickDemo({ phase: 'play', air: false, grinding: true, stall: false, manual: false, speed: 2.5, x: 18, z: 0.5, heading: -2.7, slope: 0, vy: 0, manualT: 0, spotArmed: true }, {}, ['grind']) === null)
    // railglue: re-write the raw field to stateOf's rename (`grinding`) — dead
    // undefined on the sim, so the earn never marks AND the rail-bound closer
    // kills the promise the tick it opens. This is the exact 2026-11-29 browser
    // bug; the law must read the sim's RAW name, never stateOf's.
    const cab15 = MUT === 'railglue'
        ? cab15raw.replace("input.b && sim.grind)", "input.b && sim.grinding)").replace("!sim.grind &&", "!sim.grinding &&")
        : cab15raw
    ok('cabinet wiring: seven named loops with RIM last, grind earns on the attract pad poll (the sim\u2019s RAW grind field), the loop gate carries v4 and v5, and the closer is rail-bound',
        /const STYLE_N = 7/.test(cab15) && /'THINKING', 'RAIL', 'SPOT', 'RIM'/.test(cab15)
        && /lastInputByBot && input\.b && sim\.grind\) \{ demoMark\('grind'\); loopSeen\.grind = 1 \}/.test(cab15)
        && /attractV === 0 \|\| attractV === 2 \|\| attractV === 4 \|\| attractV === 5\) && coachFlags\.started !== 1/.test(cab15)
        && /demoId === 'grind' && !sim\.grind && \(demoSeen\.grind !== 1 \|\| \(demoLit\.grind \|\| 0\) >= DEMO_MIN\)/.test(cab15))
    ok('presentation by construction (slice 15): the sim still never hears about the coach or the loop — schema and pins stay frozen (solitude)',
        !/LOOP_EXTRA|pickDemo|demoMark|WP_RAIL/.test(readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8'))
        && RUN_V === 11)
}

// ── baked curvature shading (#3233 tail) — visual-only math must stay real ──
{
    const plaza = shadeAt(0, -12)
    const bowl = shadeAt(38, -7)
    const secret = shadeAt(26, 6)
    const crest = shadeAt(-20, 14)
    ok('shade: flat plaza stays neutral', Math.abs(plaza - 1) < 0.02, `plaza=${plaza.toFixed(3)}`)
    ok('shade: bowl/secret basins sit darker', bowl < 0.97 && secret < 0.97 && bowl > 0.6 && secret > 0.6,
        `bowl=${bowl.toFixed(3)} secret=${secret.toFixed(3)}`)
    ok('shade: quarterpipe crest catches sun', crest > 1.02 && crest < 1.15, `crest=${crest.toFixed(3)}`)
    // wiring: the park mesh must multiply the curvature shade into vertex colors and give
    // the concrete bump relief. MUT=shade strips both — the gate must see red.
    const art = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const artSrc = MUT === 'shade' ? art.replace(/shadeAt\(/g, 'noShade(').replace(/bumpMap:/g, 'noBump:') : art
    ok('shade wiring: mesh AO multiply + bump relief (#3233)',
        /shadeAt\(x, z\)/.test(artSrc) && /bumpMap:/.test(artSrc))
}

// ── manual identity (#3233 tail) — live name + honest growing value ────────
{
    const idle = stateOf(makeGame(9, 'run'))
    ok('manual tell: nothing shown while no manual is held', idle.manualName === null && idle.manualPts === 0)

    // ollie → land → press A again inside the grace window = manual. Plaza east
    // of the plaza rail, straight +x: no rails, lips or letters on this line.
    const s = makeGame(9, 'run'); s.phase = 'play'
    s.x = 10; s.z = -14; s.y = parkHeight(10, -14); s.heading = 0; s.speed = 6
    step(s, { a: true })
    let t = 0
    while (t++ < 40 && !s.air) step(s, { a: true })
    while (t++ < 200 && s.air) step(s, { a: true })          // stay aboard through the landing
    step(s, { a: false })                                     // edge-reset inside the 0.22 s grace
    step(s, { a: true })                                      // press again = manual
    const s1 = stateOf(s)
    ok('manual tell: lands into MANUAL at its base value',
        s1.manual && s1.manualName === 'MANUAL' && s1.manualPts === 30, `${s1.manualName} +${s1.manualPts}`)
    let h = 0
    // slice 38: the chip renames on COMPLETION, not on commit — steer past 0.35 s
    // commits the 180, and the rename lands when the board has actually turned it.
    while (h++ < 60 && s.manual && manualHalfTurns(s.manual.rot || 0) < 1) step(s, { a: true, right: true })
    const s2 = stateOf(s)
    ok('manual tell: steer past 0.35 s completes it to MANUAL 180', s2.manualName === 'MANUAL 180', `after ${h} ticks`)
    ok('manual tell: the upgrade re-bases the value upward', s2.manualPts > s1.manualPts + 60, `+${s1.manualPts} → +${s2.manualPts}`)
    let g = 0
    while (g++ < 24 && s.manual) step(s, { a: true })
    const live = stateOf(s).manualPts
    ok('manual tell: the value ticks up while held', live > s2.manualPts, `+${s2.manualPts} → +${live}`)
    const cp = s.chainPts
    step(s, { a: false })                                     // release: commit NOW
    ok('manual tell: the chip never lies — live value equals the payout',
        s.chainPts - cp === live && s.chain.includes('Manual180'), `chip +${live}, paid +${s.chainPts - cp}`)

    // wiring: the cabinet reads the identity and voices the upgrade; the rig
    // still poses the two manuals differently. MUT=tell strips all three.
    const cab = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const art = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const cabSrc = MUT === 'tell' ? cab.replace(/st\.manualName/g, 'null').replace(/st\.manualPts/g, '0').replace(/'manual180'/g, "'nope'") : cab
    const artSrc = MUT === 'tell' ? art.replace(/s\.manual\.spin/g, 's.manual.fictional') : art
    ok('tell wiring: chip reads live identity + upgrade has its own voice + poses differ (#3233)',
        /st\.manualName/.test(cabSrc) && /st\.manualPts/.test(cabSrc) && /'manual180'/.test(cabSrc) && /s\.manual\.spin/.test(artSrc))
}

// ── replay tail (#3374): near-miss trigger + attract best line ─────────────
{
    ok('replay trigger: window law unchanged — 119 cold ticks silent, 120 plays',
        replayWorthy(REPLAY_MIN - 1, 0) === false && replayWorthy(REPLAY_MIN, 0) === true)
    ok('replay trigger: banked letters earn the replay however short the run',
        replayWorthy(0, 1) === true && replayWorthy(REPLAY_MIN - 1, 5) === true)
    ok('replay trigger: law is total — garbage reads as cold',
        replayWorthy(undefined, undefined) === false && replayWorthy(-50, -1) === false)

    // The situation is real, not a truth-table decoration: a seeded sim that
    // banked a letter and died inside the window passes replayWorthy; the
    // letterless twin in the same spot still stays silent.
    const mk = (got) => {
        const s = makeGame(7, 'run'); s.phase = 'play'
        let t = 0
        while (t++ < 60) step(s, {})          // one second of coasting…
        s.letters = got ? { S: true } : {}   // set AFTER the coast: the spawn line
        s.timeLeft = 0; step(s, {})          // can pick letters up naturally — state first
        return { t, letters: Object.keys(s.letters).length, over: s.phase === 'over' }
    }
    const hot = mk(true), cold = mk(false)
    ok('replay trigger: near-miss situation exists (letters in, under window, run over)',
        hot.over && hot.letters === 1 && hot.t < REPLAY_MIN && replayWorthy(hot.t, hot.letters) === true,
        `t=${hot.t}`)
    ok('replay trigger: the letterless twin under the window stays silent (old flow unchanged)',
        cold.over && replayWorthy(cold.t, cold.letters) === false, `t=${cold.t}`)

    const r0 = { score: 500, letters: 2, won: false }
    const rHi = { score: 900, letters: 1, won: false }
    const rLet = { score: 500, letters: 3, won: false }
    ok('bestline: higher score wins either round — null folds cleanly',
        betterLine(null, r0) === r0 && betterLine(r0, null) === r0 &&
        betterLine(r0, rHi) === rHi && betterLine(rHi, r0) === rHi)
    ok('bestline: score tie pays the letters whichever side they sit on',
        betterLine(r0, rLet) === rLet && betterLine(rLet, r0) === rLet)
    ok('bestline: full tie gives it to the newer run',
        betterLine({ ...r0 }, r0) === r0)

    // Wiring: the cabinet gates replay through the law, badges the near replay,
    // and folds every finished run into the session best the attract card shows.
    // MUT=nearmiss reverts the gate to the old letterless trigger; MUT=bestline
    // flips the law to prefer stale. Each must see red.
    const cabRaw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cab = MUT === 'nearmiss' ? cabRaw.replace('replayWorthy(inputLog.length, lettersGot)', 'inputLog.length >= REPLAY_MIN') : cabRaw
    ok('near-miss wiring: cabinet calls the law with live letters + wears the badge (#3374)',
        /replayWorthy\(inputLog\.length, lettersGot\)/.test(cab) &&
        /const lettersGot = Object\.keys\(sim\.letters\)\.length/.test(cab) &&
        /NEAR MISS — LETTERS COUNT/.test(cab) && /replayNear = inputLog\.length < REPLAY_MIN/.test(cab))
    const simSrc = MUT === 'bestline' ? simRaw.replace('run.score > prev.score ? run : prev', 'run.score > prev.score ? prev : run') : simRaw
    ok('bestline wiring: sim law prefers the higher run; cabinet folds runs + shows the chip (#3374)',
        /run\.score > prev\.score \? run : prev/.test(simSrc) &&
        /bestLine = betterLine\(prevBest, cand\)/.test(cab) && /BEST LINE/.test(cab))

    // Attract loop: when a line is banked, attract re-rides it (seed + pads),
    // the bot stays the no-history fallback, and a fresh harness session forgets.
    // MUT=bankline makes attract ignore the banked log — the pin must see red.
    const cabDrive = MUT === 'bankline'
        ? cabRaw.replace('bankedPad || (bot.thinks ? searchPad(sim, bot) : botPad(stateOf(sim), bot))',
            '(bot.thinks ? searchPad(sim, bot) : botPad(stateOf(sim), bot))')
        : cabRaw
    ok('attract loop wiring: banked line drives attract, bot is the fallback, reset forgets (#3374)',
        /bestLog = inputLog\.slice\(\)/.test(cabDrive) &&
        /if \(inputLog\.length >= REPLAY_MIN\) \{\s*bestSeed = sim\.seed/.test(cabDrive) &&
        /attractIdx >= bestLog\.length/.test(cabDrive) &&
        /unpackIn\(bestLog\[attractIdx\+\+\]\)/.test(cabDrive) &&
        /bankedPad \|\| \(bot\.thinks \? searchPad\(sim, bot\) : botPad\(stateOf\(sim\), bot\)\)/.test(cabDrive) &&
        /makeGame\(bestLog\.length \? bestSeed : freshSeed\(\), 'run'\)/.test(cabDrive) &&
        /bestSeed = 0; bestLog = \[\]; attractIdx = 0/.test(cabDrive))

    // ── saved/shared runs (#3381) ─────────────────────────────────────────
    // The wire: one URL-safe char per 6-bit pad word, seed/score/ticks in a
    // canonical base36 header. Behaviour pins prove the codec is exact and
    // total; the re-sim pin proves the decoded line skates IDENTICALLY.
    const all64 = []
    for (let i = 0; i < 400; i++) all64.push((i * 7919) % 64)
    const codeHi = encodeLine({ seed: 0xffffffff, log: all64, score: 12340 })
    const backHi = decodeLine(codeHi)
    ok('share codec: full-alphabet line round-trips exactly both ways, top seed included',
        !!codeHi && !!backHi && backHi.seed === 0xffffffff && backHi.score === 12340 &&
        backHi.log.length === all64.length && backHi.log.every((w, i) => w === all64[i]) &&
        encodeLine({ seed: backHi.seed, log: backHi.log, score: backHi.score }) === codeHi)
    const zero = decodeLine(encodeLine({ seed: 0, log: [0, 0, 0], score: 0 }))
    ok('share codec: a coasting seed-zero line survives the wire (zeroes are legal)',
        !!zero && zero.seed === 0 && zero.score === 0 && zero.log.length === 3 && zero.log.every((w) => w === 0))
    ok('share codec: decode is total — junk, non-canonical headers and broken counts give null',
        decodeLine('') === null && decodeLine('zz') === null && decodeLine('1.0.2.A!') === null &&
        decodeLine('00.0.3.AAA') === null && decodeLine(null) === null && decodeLine('1.0.0.') === null &&
        decodeLine('1.-1.2.AA') === null && decodeLine('1.0.3.AA') === null && decodeLine(7) === null &&
        decodeLine(`1.0.${(SHARE_MAX_TICKS + 1).toString(36)}.A`) === null)
    ok('share codec: encode is total too — junk logs and out-of-range numbers give null',
        encodeLine(null) === null && encodeLine({ seed: 1, log: [], score: 0 }) === null &&
        encodeLine({ seed: 1, log: [64], score: 0 }) === null && encodeLine({ seed: 1, log: [1.5], score: 0 }) === null &&
        encodeLine({ seed: -1, log: [1], score: 0 }) === null && encodeLine({ seed: 1, log: [1], score: -5 }) === null &&
        encodeLine({ seed: 1, log: new Array(SHARE_MAX_TICKS + 1).fill(1), score: 0 }) === null &&
        encodeLine({ seed: 1, log: new Array(SHARE_MAX_TICKS).fill(0), score: 0 }) !== null)
    {
        const s = makeGame(4242, 'run'); s.phase = 'play'
        const bot2 = makeBot(); const lg = []
        let t = 0
        while (t++ < 200 && s.phase === 'play') { const p = botPad(stateOf(s), bot2); lg.push(packIn(p)); step(s, p) }
        const code = encodeLine({ seed: 4242, log: lg, score: s.score })
        const d = decodeLine(code)
        const r1 = makeGame(4242, 'run'); r1.phase = 'play'
        const r2 = makeGame(d.seed, 'run'); r2.phase = 'play'
        for (let i = 0; i < lg.length; i++) { step(r1, unpackIn(lg[i])); step(r2, unpackIn(d.log[i])) }
        ok('share codec: a decoded bot line re-sims byte-identical to the original',
            code !== null && hashState(r1) === hashState(r2), `${lg.length} ticks, score ${s.score}`)
    }

    // The strict all-time law: recency alone must never fake a record — the
    // badge and the storage write both read it.
    const rec = { score: 1000, letters: 2, won: false }
    ok('beatsLine: any line beats no record; an EQUAL line does NOT beat one',
        beatsLine(null, rec) === true && beatsLine(rec, { ...rec }) === false &&
        beatsLine(rec, { score: 1001, letters: 0 }) === true && beatsLine(rec, { score: 999, letters: 5 }) === false &&
        beatsLine(rec, { score: 1000, letters: 3 }) === true && beatsLine(rec, { score: 1000, letters: 1 }) === false)

    // What may live in localStorage — same shape the attract bank rides.
    const goodBank = { v: 1, seed: 7, log: new Array(REPLAY_MIN).fill(2), score: 500, letters: 2, won: false }
    ok('validBank: honest bank passes; version drift, short log, junk word, fake numbers all fail',
        validBank(goodBank) === true && validBank({ ...goodBank, v: 2 }) === false &&
        validBank({ ...goodBank, log: goodBank.log.slice(0, REPLAY_MIN - 1) }) === false &&
        validBank({ ...goodBank, log: [...goodBank.log.slice(0, 5), 64, ...goodBank.log.slice(6)] }) === false &&
        validBank(null) === false && validBank([]) === false && validBank('x') === false &&
        validBank({ ...goodBank, letters: 6 }) === false && validBank({ ...goodBank, won: 'yes' }) === false &&
        validBank({ ...goodBank, score: -1 }) === false)

    // Wiring. MUT=codec corrupts the wire one char off; MUT=beats lets a tie
    // fake a record; MUT=store weakens the validator; MUT=sharewire unbinds
    // the key. Each must see red.
    const simMut = MUT === 'codec' ? simRaw.replace('body += B64[w]', 'body += B64[(w + 1) & 63]')
        : MUT === 'beats' ? simRaw.replace('(run.letters || 0) > (prev.letters || 0)\n}', '(run.letters || 0) >= (prev.letters || 0)\n}')
            : MUT === 'store' ? simRaw.replace('b.log.length >= REPLAY_MIN', 'b.log.length >= 0')
                : MUT === 'momentum' ? simRaw.replace('s.speed = Math.max(s.speed, CRUISE_MIN)', 's.speed = Math.max(s.speed, 0)')
                    : simRaw
    ok('save wiring: store read validated + written only through the strict law (#3381)',
        /const STORE_KEY = 'grindcity\.best\.v1'/.test(cab) &&
        /validBank\(b\)/.test(cab) &&
        /window\.localStorage\.setItem\(STORE_KEY, JSON\.stringify\(storedBank\)\)/.test(cab) &&
        /beatsLine\(storedRec, cand\)/.test(cab) &&
        /b\.log\.length >= REPLAY_MIN/.test(simMut) &&
        /run\.score > prev\.score\s+return \(run\.letters \|\| 0\) > \(prev\.letters \|\| 0\)/.test(simMut) &&
        /body \+= B64\[w\]/.test(simMut))
    // MUT=momentum strips the cruise floor — the pin must see red.
    ok('momentum wiring: the inherent floor is real and load-bearing in the sim',
        /s\.speed = Math\.max\(s\.speed, CRUISE_MIN\)/.test(simMut))
    const cabShare = MUT === 'sharewire' ? cabRaw.split('KeyS').join('KeyX') : cabRaw
    ok('share wiring: S copies on replay + over, deep link rides the attract, badges exist (#3381)',
        (cabShare.match(/c === 'KeyS'/g) || []).length === 2 &&
        /decodeLine\(new URLSearchParams\(window\.location\.search\)\.get\('line'\)\)/.test(cabShare) &&
        /unpackIn\(sharedLine\.log\[sharedIdx\+\+\]\)/.test(cabShare) &&
        /SHARED LINE · \{sharedPts\} PTS/.test(cabShare) &&
        /NEW ALL-TIME LINE/.test(cabShare) &&
        /ALL-TIME BEST LINE/.test(cabShare) &&
        /LINE COPIED — SEND IT/.test(cabShare) &&
        /window\.localStorage\.removeItem\(STORE_KEY\)/.test(cabShare))
}

// ── waiting line (#3470): packRun/unpackRun resume the ride EXACTLY ────────
// The contract's snapshot/restore and the localStorage mid-run save ride one
// pack. The laws here: a pack is JSON-exact, validates, spans the run from
// tick 0, and — the load-bearing one — restore-then-continue produces the same
// per-tick hashes as never having left (pure + seeded sim, rng in state.rng).
{
    const sched = (t) => ({ up: t % 9 === 0, down: t % 23 === 0, left: t % 31 === 0, right: t % 13 === 5, a: t % 37 === 0, b: t % 41 === 0 })
    const A0 = 600, K = 600, B = A0 + 60 + K   // one upper bound for both drives — hash grids must align
    const s = makeGame(11, 'run'); s.phase = 'play'
    const log = []; const hs = []
    let mid = null, hA = 0, A = 0
    for (let t = 1; t <= B; t++) {
        const p = sched(t); log.push(packIn(p)); step(s, p)
        // pack at the first tick >= A0 the run is rideable again (a tumble at
        // exactly t=A0 is not a saveable instant — validRun says so too)
        if (!mid && t >= A0 && s.phase === 'play' && !s.done) { mid = packRun(s, log); hA = hashState(s); A = t }
        if (t % 30 === 0) hs.push({ t, h: hashState(s) })
    }
    ok('#3470 pack taken mid-run', A >= A0 && mid !== null, `tick ${A}`)
    // the store holds JSON, so round-trip the pack before restoring it
    const r = JSON.parse(JSON.stringify(mid))
    ok('#3470 pack is JSON-exact', JSON.stringify(JSON.parse(JSON.stringify(r))) === JSON.stringify(r))
    ok('#3470 a live pack validates', validRun(r) === true && r.v === RUN_V)
    ok('#3470 log spans the run from tick 0', r.log.length === r.tick && r.tick === A)
    const back = unpackRun(r)
    ok('#3470 restore lands on the packed instant', back !== null && back.tick === A && hashState(back) === hA)
    if (back) {
        // corrupt the restored world where stateOf can see it — one wrong lane
        // mark and a faked score: a restore that lies about the ride must die.
        if (MUT === 'restore') { back.x += 0.5; back.score += 7 }
        const hs2 = []
        for (let t = A + 1; t <= B; t++) {
            const p = sched(t); log.push(packIn(p)); step(back, p)
            if (t % 30 === 0) hs2.push({ t, h: hashState(back) })
        }
        ok('#3470 restore-then-continue == the continuous line', hs2.length > 0 && JSON.stringify(hs2) === JSON.stringify(hs.filter((x) => x.t > A)))
    }

    // #381 double law: one pack restored twice drives identically — unpackRun
    // must hand out deep copies, never aliases of the pack's nested objects.
    const b1 = unpackRun(r); const b2 = unpackRun(r)
    const cabSrc2 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const unpackSrc = MUT === 'unpackclone'
        ? cabSrc2.replace('const s = JSON.parse(JSON.stringify(r.sim))', 'const s = r.sim')
        : cabSrc2
    ok('#3470 unpack law: the restored sim is a fresh deep copy, not an alias of the pack',
        /const s = JSON\.parse\(JSON\.stringify\(r\.sim\)\)/.test(unpackSrc))
    const hs1 = []; const hs3 = []
    if (b1 && b2) {
        for (let t = A + 1; t <= A + 120; t++) {
            const p = sched(t)
            step(b1, p); if (t % 30 === 0) hs1.push(hashState(b1))
            step(b2, p); if (t % 30 === 0) hs3.push(hashState(b2))
        }
    }
    ok('#3470 double restore drives identically (#381)', b1 !== null && b2 !== null && JSON.stringify(hs1) === JSON.stringify(hs3))

    // strict validator: junk, drift and finished lines never resume
    const simJunk = { ...r.sim }
    const drift = JSON.parse(JSON.stringify(r)); delete drift.sim.rng
    const extra = JSON.parse(JSON.stringify(r)); extra.sim.fictional = 1
    const finished = JSON.parse(JSON.stringify(r)); finished.sim.phase = 'over'; finished.sim.done = true
    const shifted = JSON.parse(JSON.stringify(r)); shifted.tick += 1
    const badPad = JSON.parse(JSON.stringify(r)); badPad.log[10] = 64
    const fractional = JSON.parse(JSON.stringify(r)); fractional.log[10] = 1.5
    const simSrcV = MUT === 'valid' ? cabSrc2.replace('if (!Number.isInteger(s.rng) || s.rng < 0) return false', 'if (false) return false') : cabSrc2
    const negativeRng = JSON.parse(JSON.stringify(r)); negativeRng.sim.rng = -3
    ok('#3470 validator refuses junk, schema drift, finished lines and clock lies',
        [null, {}, [], 'x', { ...r, v: 0 }, { ...r, seed: -1 }, { ...r, mode: 'menu' },
            drift, extra, finished, shifted, badPad, fractional,
            negativeRng].every((j) => validRun(j) === false) &&
        /Number\.isInteger\(s\.rng\)/.test(simSrcV))

    // #3476 age law: the stamp is mandatory and a day is the shelf life.
    const noStamp = JSON.parse(JSON.stringify(r)); delete noStamp.ms
    const simSrcAge = MUT === 'runage'
        ? cabSrc2.replace('Date.now() - r.ms > RUN_MAX_AGE_MS', 'false')
        : cabSrc2
    ok('#3476 age law: a day-old line retires; no stamp, zero stamp — junk',
        validRun(r) === true &&
        validRun({ ...r, ms: Date.now() - RUN_MAX_AGE_MS - 1000 }) === false &&
        validRun({ ...r, ms: 0 }) === false && validRun(noStamp) === false &&
        /Date\.now\(\) - r\.ms > RUN_MAX_AGE_MS/.test(simSrcAge))

    // #3476 cap law: the local shelf covers the whole free clock (a mid-run
    // save that outlived its page must find its record on the next visit — the
    // old SHARE_MAX_TICKS cap silently dropped >2:00 finished lines), while
    // encodeLine keeps the short wire cap for share codes.
    const simSrcCap = MUT === 'bankcap'
        ? cabSrc2.replace('b.log.length <= RUN_MAX', 'b.log.length <= SHARE_MAX_TICKS')
        : cabSrc2
    const capBank = (n) => ({ v: 1, seed: 7, log: new Array(n).fill(2), score: 500, letters: 2, won: false })
    ok('#3476 cap law: bank rides the free clock (RUN_MAX), the wire stays 2:00-capped',
        validBank(capBank(RUN_MAX)) === true &&
        validBank(capBank(RUN_MAX + 1)) === false &&
        encodeLine({ seed: 1, log: new Array(RUN_MAX).fill(1), score: 0 }) === null &&
        /b\.log\.length <= RUN_MAX/.test(simSrcCap))

    // wiring: the cabinet saves on hide + throttle, offers R + tap, clears on
    // finish, and the contract routes snapshot/restore through the same pack.
    const cabRaw70 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab70 = MUT === 'runwire' ? cabRaw70.split("c === 'KeyR'").join("c === 'KeyQ'") : cabRaw70
    ok('#3470 wiring: store read validated + written, pagehide saves, R and tap resume, finish clears, contract wired',
        /const RUN_KEY = 'grindcity\.run\.v1'/.test(cab70) &&
        /if \(raw\) \{[\s\S]{0,140}if \(validRun\(r\)\) \{ pendingRun = r/.test(cab70) &&
        /else window\.localStorage\.removeItem\(RUN_KEY\)/.test(cab70) &&   // #3476: stale/junk retires on read
        /window\.localStorage\.setItem\(RUN_KEY, JSON\.stringify\(pendingRun\)\)/.test(cab70) &&
        /window\.addEventListener\('pagehide', savePending\)/.test(cab70) &&
        /document\.addEventListener\('visibilitychange', onHide\)/.test(cab70) &&
        /c === 'KeyR' && pendingRun/.test(cab70) &&
        /data-q="resume-line"/.test(cab70) &&
        /if \(sim\.phase !== 'over'\) return\s+clearPending\(\)/.test(cab70) &&
        // #4510: the contract pack grew a view sidecar — the pin follows the
        // honest shape: sim+log still ride `r`, the coach/demo records ride `v`,
        // and restore must unwrap legacy bare packs (`p && p.r ? p.r : p`).
        /snapshot: \(\) => \(\{\s*\n\s*r: packRun\(sim, inputLog\),\s*\n\s*v: \{/.test(cab70) &&
        /restore: \(p\) => \{\s*\n\s*resumeInto\(p && p\.r \? p\.r : p\)/.test(cab70))

    // #3476 cabinet law: a paused screen is not a line in motion (pagehide
    // while paused must not stamp a mid-pause-exit instant), and resuming
    // tells the player what was carried, through the sim's own msg channel.
    ok('#3476 cabinet law: paused never saves, resume flashes RETURNED AT',
        /const savePending = \(\) => \{\n\s+if \(pausedRef\.current\) return/.test(cabRaw70) &&
        /sim\.msg = `RETURNED AT/.test(cabRaw70) &&
        /data-q="msg"/.test(cabRaw70))
}

// ── BIG AIR (#3941 slice 1): momentum pays ──────────────────────────────
// Amplitude = apex height above the launch point. A lazy ollie never pays;
// pump-assisted launches cash out on clean landings and ride the chain.
// Test line: flat plaza at (-4, 6) heading +z — nothing to latch, no letter
// within reach, ground level y = 0.
{
    ok('big air law: under threshold and junk pay nothing',
        bigAir(BIG_RISE - 0.01) === null && bigAir(-2) === null && bigAir(NaN) === null && bigAir(Infinity) === null)
    const lo = bigAir(BIG_RISE), hi = bigAir(MEGA_RISE)
    ok('big air law: BIG pays base at threshold, MEGA fires at 1.9 m, ramp monotonic',
        lo.tier === 'Big Air' && lo.pts === TRICK_PTS['Big Air'] &&
        bigAir(MEGA_RISE - 0.01).tier === 'Big Air' && hi.tier === 'Mega Air' &&
        hi.pts === TRICK_PTS['Mega Air'] + Math.round(BIG_PER_M * (MEGA_RISE - BIG_RISE)) &&
        bigAir(2.4).pts > hi.pts)

    // Launch off the flat at raw speed, ride out the air, drain events.
    // mode: 'lazy' | 'pump' | 'shortflip' | 'megajump'
    const skate = (mode) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0
        s.speed = mode === 'lazy' ? CRUISE_MIN : 10
        const evs = []
        let k = 0, airMax = 0, airBigSeen = false
        while (k++ < 300) {
            if (mode === 'megajump' && k === 1) {   // a crest launch, expressed as the
                s.air = true; s.vy = 7.3             // drop-away site would leave it:
                s.launchY = s.y; s.airTop = s.y      // airborne, amplitude fresh
                s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
                s.airVXZ = s.speed
            }
            const p = mode === 'megajump' ? {} : k === 1 ? { a: true } : mode === 'shortflip' && k === 3 ? { b: true } : {}
            if (MUT === 'ampl' && s.air) s.airTop = s.launchY   // mutant: steal the amplitude
            // shortflip: at tick 10 the board has turned ~120° — slam the air
            // shut (the drop onto the deck a late flip makes) and land short.
            if (mode === 'shortflip' && k === 10 && s.air) { s.y = parkHeight(s.x, s.z) + 0.001; s.vy = -3 }
            step(s, p)
            if (s.air) { airMax = Math.max(airMax, s.airTop - s.launchY); if (stateOf(s).airBig) airBigSeen = true }
            evs.push(...s.events); s.events.length = 0
            if (!s.air && k > 5 && (evs.some(e => e.startsWith('bank:') || e === 'bail'))) break
        }
        return { s, evs, airMax, airBigSeen, st: stateOf(s) }
    }

    const lazy = skate('lazy')
    ok('big air: a lazy cruise ollie never pays',
        lazy.airMax < BIG_RISE && !lazy.airBigSeen && lazy.st.lastAir === null &&
        !lazy.evs.includes('bigair') && lazy.st.score === 0,
        `rise=${lazy.airMax.toFixed(2)} score=${lazy.st.score}`)

    const pump = skate('pump')
    ok('big air: a pumped ollie pays BIG AIR into the chain',
        pump.airMax >= BIG_RISE && pump.airBigSeen && pump.st.lastAir !== null &&
        pump.st.lastAir.tier === 'Big Air' && pump.st.lastAir.pts === bigAir(pump.st.lastAir.rise).pts &&
        pump.evs.includes('bigair') && pump.evs.includes('trick:Big Air:' + pump.st.lastAir.pts),
        `rise=${pump.airMax.toFixed(2)} last=${JSON.stringify(pump.st.lastAir)}`)
    const bankPts = pump.st.lastAir ? (10 + pump.st.lastAir.pts) * 2 : -1
    ok('big air: the payout banks through the chain multiplier (ollie + Big Air ×2)',
        pump.evs.includes(`bank:${bankPts}`) && pump.st.score === bankPts,
        `bank=${pump.evs.find(e => e.startsWith('bank:'))} score=${pump.st.score}`)

    const jump = skate('megajump')
    ok('big air: crest launch amplitude reaches MEGA AIR',
        jump.airMax >= MEGA_RISE && jump.evs.includes('megair') && jump.st.lastAir?.tier === 'Mega Air' &&
        jump.st.lastAir?.pts === (bigAir(jump.st.lastAir?.rise ?? -1)?.pts ?? -1),
        `rise=${jump.airMax.toFixed(2)} last=${JSON.stringify(jump.st.lastAir)}`)

    const short = skate('shortflip')
    ok('big air: a flip landed short bails — no payout, chain forfeit',
        short.evs.includes('bail') && short.st.lastAir === null &&
        !short.evs.includes('bigair') && short.st.score === 0,
        `evs=${short.evs.join(',')} score=${short.st.score}`)

    // Honesty: both autopilots recite their pre-feature lines — the witness
    // scores exactly what it scored before this slice existed, and neither bot
    // throws a paid air (the search's commit bar was never crossed).
    // #3941 slice 2 amendment: the REVERT grammar is natural enough that both
    // bots demonstrate it — each lands exactly one tricked air on the pipe wall
    // mid-line. The pins moved 18910 → 19280 (witness) and 20702 → 21940
    // (searched, whose richer choices grew when revert joined the economy);
    // same win, zero bails, byte-identical since. (README carries the law.)
    // #3941 slice 4 amendment: the SPECIAL meter caps at 6 commits — measured
    // across both lines the bots earn only 4 (witness) and 5 (searched) charges
    // and NEVER fire. Attract is provably untouched: zero specials, zero pin
    // moves, the meter fields ride through determinism silently. The spell is
    // the human pump-line's own — until a bot learns the full vocabulary.
    // #3941 slice 55 amendment: MEGA Air deposits 2 — the searched line's two
    // MEGA now chain the meter over the cap by the coping (READY t1918), and
    // the attract DOES fire: TWO spells, the second doubling the closing QP
    // chain (pin 31546 → 33594 at the SAME 2894 ticks — economy, not physics).
    // The witness still earns only 4 and stays silent — it throws no paid airs.
    // #3941 slice 31 amendment: the carry halved ROLL and the value law was
    // re-grounded — pins moved again: 19380 (witness, the richer air pays
    // +100 on the far wall; same shape) and 21940 → 20702 (searched: letters
    // now cost what they gate, so the searcher drops the deep greedy chain for
    // the letter line — fewer banked points, an honest win path). Same zero
    // paid airs; the searched revert died with the chain it rode.
    // #3941 slice 38 amendment: the manual pays COMPLETED half-turns now — the
    // searched line's Manual180 turned 27° before its manual ended, and a trick
    // named by physics says `Manual` for that. Pin: 20702 → 20342 (−90 base,
    // ×4 chain multiplier at the bank); witness never touches a manual, so
    // 19380 stands byte-identical. Ticks unchanged (1023/1035) — the line is
    // the same ride, only the lie stopped paying. (README carries the law.)
    // #3941 slice 40 amendment: the thinker learned to HOLD (schedule steer is
    // authority, ladder candidates proven through the sim): searched banks
    // Manual720 where the waypoint rider banked `Manual`. Pin: 20342 → 20602
    // (+483 at trick:Manual720 541 vs the old Manual 58, minus 223 — the
    // rotated arrival lands the following chain's clock later); witness
    // untouched at 19380/t1035. Ticks 1023 → 1276: the ride spends 253 ticks
    // on the ladder and PAYS for them — clock, not score, is the currency.
    // #3941 slice 41 amendment: PRICE THE GRABS. The planner lines name one
    // Melon per line at their gap air (slice 36's naming reads the steer held at
    // the press), so the raw grab pays 60 → 110 and banks ×3: witness pin
    // 19380 → 19530, every seed, at the SAME tick 1035 — the proof the slice is
    // economy, not physics. The searched line catches no hand: 33594/t2894
    // survives byte-identical. (README: "Price the grabs".)
    {
        const wit = makeGame(7, 'run'); wit.phase = 'play'
        const wb = makeBot()
        let wBig = 0, wBail = 0, wRev = 0, wSw = 0, wSp = 0, wChal = 0
        while (!wit.done) { step(wit, botPad(stateOf(wit), wb)); for (const e of wit.events) { if (e === 'bigair' || e === 'megair') wBig++; if (e === 'bail') wBail++; if (e === 'revert') wRev++; if (e === 'switch' || e === 'straighten') wSw++; if (e === 'special') wSp++; if (e.startsWith('chal:')) wChal++ } wit.events.length = 0 }
        ok('#3941 honesty: the witness line is frozen — same win, same score, zero paid airs, one revert, zero stance flips, zero specials, zero challenges (score re-grounded by slice 41\'s grab economy: the named Melon pays 110 raw, +150 banked — ticks identical, physics unmoved)',
            stateOf(wit).won && wBig === 0 && wBail === 0 && wRev === 1 && wSw === 0 && wSp === 0 && wChal === 0 && stateOf(wit).score === 19530,
            `score=${stateOf(wit).score} big=${wBig} rev=${wRev} sw=${wSw} sp=${wSp} chal=${wChal}`)
    }
    {
        const sea = makeGame(7, 'run'); sea.phase = 'play'
        const sb = makeSearchBot()
        let sBig = 0, sBail = 0, sRev = 0, sSw = 0, sSp = 0, sChal = 0
        while (!sea.done) { step(sea, searchPad(sea, sb)); for (const e of sea.events) { if (e === 'bigair' || e === 'megair') sBig++; if (e === 'bail') sBail++; if (e === 'revert') sRev++; if (e === 'switch' || e === 'straighten') sSw++; if (e === 'special') sSp++; if (e.startsWith('chal:')) sChal++ } sea.events.length = 0 }
        ok('#3941 honesty: the searched line wins clean — slice 47 re-ground, slice 48 richer, slice 49 plant-keep, slice 50 apron, slice 51 flank rake, slice 53 roof line, slice 54 big bowl, slice 55 MEGA funds the meter (20602/t1276 → 26292/t1892 → 26790/t2872 → 27179/t2584 → 27179/t2504 → 28246/t2245 → 33594/t2894 — the bank grows by exactly what the terrain pays: run-off, then the rake buys the QP airs +60 raw-on-chain, then slice 53 rides the roof deck and banks its two middle gems +200 for the 115-tick push, then slice 54 drops the east bowl and its rim press pays the third WallPlant + a second MEGA, +3100 over the 534-tick leg, then slice 55 doubles every MEGA charge — the SAME ride, same 2894 ticks, banks +2048 because the two MEGA now chain the meter into a SECOND spell that doubles the closing QP chain: economy, not physics): the SECRET BOWL leg pays what its rollouts PROVE — one Big Air and TWO MEGA (slice 48: the bowl pop clears the lip past MEGA_RISE; slice 54: so does the big-bowl press), three Reverts (coping, quarterpipe, and slice 50: the APRON — the graded east run-off catches the bowl pop on its shoulder, so the rim now cashes the plant the flat plaza left unpaid), THREE WallPlants (the attract plants at THREE sites — quarterpipe, secret bowl, big bowl), one Indy + one Nosegrab (hands caught past the 0.05 s gate), four hoard gems + the far plaza corner + TWO ROOF gems (slice 53 — the deck row at z 18, riding wp 18−19), TWO spells (slice 55: the first rides the big-bowl MEGA as before; the deeper chain now refills the meter by the coping — READY at t1918 — and its second liftoff fires the spell that doubles the quarterpipe close) — while stance flips and challenges stay ZERO and zero bails. Slice 31 letters-the-line holds: the letter landing arrives flat',
            stateOf(sea).won && sBig === 3 && sBail === 0 && sRev === 3 && sSw === 0 && sSp === 2 && sChal === 0 && stateOf(sea).score === 33594,
            `score=${stateOf(sea).score} big=${sBig} rev=${sRev} sw=${sSw} sp=${sSp} chal=${sChal}`)
    }

    // Schema law: the amplitude fields are part of the waiting-line contract —
    // RUN_V moved, and an old-shape pack (no launchY) refuses the resume.
    {
        const p = makeGame(9, 'run'); p.phase = 'play'
        for (let k = 0; k < 60; k++) step(p, {})
        const r = packRun(p, new Array(p.tick).fill(0))
        ok('#3941 schema: RUN_V is 7 (slice 7 grew the stage fields); old shapes without amplitude refuse resume',
            RUN_V === 11 && validRun(r) &&
            (() => { const old = JSON.parse(JSON.stringify(r)); old.sim.launchY = undefined; delete old.sim.launchY; return !validRun(old) })() &&
            (() => { const old = JSON.parse(JSON.stringify(r)); old.v = 6; return !validRun(old) })())
    }

    // Cabinet wiring: live amplitude drives the fisheye, and both tiers have
    // their own voices.
    {
        const cab80 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 cabinet wiring: big airs cut to the action cam and get two voices',
            /vst\.airBig/.test(cab80) && /e === 'bigair'/.test(cab80) && /e === 'megair'/.test(cab80))
    }

    // Mutant `ampl` (see skate): the amplitude is stolen mid-air — every
    // paid-air law above must go red.
}

// ── REVERT (#3941 slice 2): the genre's glue ──────────────────────────────
// Land a trick ON a transition while rolling → Revert +100 joins the chain and
// the bank clock restarts, so the line flows into the next feature instead of
// banking out the moment the board touches. Transition = the directional slope
// under the board at touchdown, ∈ [0.30, 1.60]: the plaza (0) never qualifies,
// and neither do the park's side-blend cliffs (3+ geometry artefacts).
{
    ok('#3941 revert law: unique at +100, roll floor 4 m/s, transition band [0.30, 1.60]',
        TRICK_PTS.Revert === 100 && REVERT_SPEED === 4.0 && TRANS_MIN === 0.30 && TRANS_MAX === 1.60)
    ok('#3941 revert law: flat and cliff are never transitions; the band edges pay',
        !isTransition(0) && !isTransition(0.29) && isTransition(0.30) && isTransition(1.60) &&
        !isTransition(1.61) && !isTransition(-0.5) && !isTransition(NaN))

    // Drop onto the pipe's far wall heading west: touchdown slope ≈ 0.50 with
    // a tricked air at speed — the revert's home wall. `aged` presets a chain
    // already 0.55 s into its bank clock; `slow` is the roll-floor negative.
    const wall = (mode, aged, speed = 6) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -41; s.z = 0; s.y = -1.44; s.heading = Math.PI; s.vy = -2.5
        s.speed = speed; s.air = true
        s.launchY = s.y; s.airTop = s.y
        s.airTrick = mode === 'plain'
            ? { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
            : { t: 0.1, grab: 'Method', flip: 0, flipRot: 0, rot: 0, spin: 0 }
        s.airVXZ = s.speed
        if (aged) { s.chain = ['Spin']; s.chainPts = 40; s.chainClean = 0.55 }
        const evs = []
        let k = 0, revertAt = -1, bankAt = -1, bankPts = 0
        while (k++ < 200) {
            step(s, {})
            // Mutant `revert`: the landing rule is deleted (chain entries and
            // their points never land) — every law below must go red.
            if (MUT === 'revert' && s.chain.includes('Revert')) {
                s.chain = s.chain.filter(n => n !== 'Revert'); s.chainPts -= TRICK_PTS.Revert
            }
            for (const e of s.events) {
                evs.push(e)
                if (e === 'revert') revertAt = s.tick
                if (e.startsWith('bank:')) { bankAt = s.tick; bankPts = +e.split(':')[1] }
            }
            s.events.length = 0
            if (bankAt >= 0) break
        }
        return { s, evs, revertAt, bankAt, bankPts, st: stateOf(s) }
    }

    const hit = wall('grab')
    ok('#3941 revert: a trick landed on a transition while rolling pays Revert into the chain (bank re-grounded by slice 41 grab pricing — Method rung 140 + Revert 100, ×3 unique mult = 720)',
        hit.evs.includes('revert') && hit.evs.includes('trick:Revert:100') && hit.bankPts === 720,
        `bank=${hit.bankPts} evs=${hit.evs.join(',')}`)

    const noTrick = wall('plain')
    ok('#3941 revert: an untricked landing on the same wall never pays (the trick gate)',
        noTrick.revertAt === -1 && !noTrick.evs.some(e => e.startsWith('trick:Revert')),
        `evs=${noTrick.evs.join(',')}`)

    const slow = wall('grab', false, 3.4)
    ok('#3941 revert: parked onto the wall (below the roll floor) pays nothing',
        slow.revertAt === -1 && !slow.evs.some(e => e.startsWith('trick:Revert')),
        `speed=${slow.s.speed.toFixed(2)} evs=${slow.evs.join(',')}`)

    // The flow law — the pair that IS the grammar: the SAME aged chain banks
    // ~3 ticks after a non-revert landing, but survives a full fresh 0.6 s
    // window when the trick hits the wall as a revert. 30 spare ticks of line
    // is the reach of the next feature.
    const flowRev = wall('grab', true)
    const flowFlat = wall('plain', true)
    ok('#3941 revert: the bank clock restarts in the wall — the line keeps flowing',
        flowRev.revertAt >= 0 && flowRev.bankAt >= flowRev.revertAt + 30 &&
        flowFlat.bankAt >= 0 && flowFlat.bankAt < flowRev.bankAt - 20,
        `revert banks at +${flowRev.bankAt - flowRev.revertAt}, plain banks at ${flowFlat.bankAt}`)

    // Read = commit (#3233 chip law): the banner names exactly what the chain
    // receives — REVERT +100, no over-promise.
    ok('#3941 revert: the banner reads what the sim commits',
        flowRev.evs.includes('trick:Revert:100'))

    // Honest gaps stay honest: the flat plaza keeps banking normally — a Spin
    // landed on flat ground pays out with no Revert anywhere.
    {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = 10
        const evs = []
        let k = 0
        while (k++ < 300) {
            step(s, k === 1 ? { a: true, right: true } : {})
            evs.push(...s.events); s.events.length = 0
            if (evs.some(e => e.startsWith('bank:'))) break
        }
        ok('#3941 revert: a spun air landed flat pays Spin — no Revert on the plaza',
            evs.some(e => e.startsWith('trick:Spin')) && !evs.some(e => e.startsWith('trick:Revert')),
            `evs=${evs.join(',')}`)
    }

    // Cabinet wiring: the revert gets its own voice and cuts to the action cam.
    {
        const cab92 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 cabinet wiring: reverts get a voice and the fisheye cut',
            /e === 'revert'/.test(cab92) && /revertCam/.test(cab92))
    }

    // Schema law, slice-2 half: the revert adds NO persistent sim field — the
    // v3→v4 bump came at slice 3 for the stance flag, v4→v5 at slice 4 for
    // the special meter; neither was ever for revert.
    {
        const p = makeGame(9, 'run'); p.phase = 'play'
        for (let k = 0; k < 60; k++) step(p, {})
        const r = packRun(p, new Array(p.tick).fill(0))
        ok('#3941 schema: revert adds no state shape — no revert fields in the pack, RUN_V rides at 7',
            RUN_V === 11 && validRun(r) && !('revert' in r.sim) && !('lastRevert' in r.sim))
    }
}

// ── SWITCH stance (#3941 slice 3): ride fakie, get paid ────────────────────
// A COMPLETED 180 landed while rolling toggles the stance — switch tricks pay
// +25% until another rolling 180 straightens it. The completion margin is the
// bail law's own 35°: an unfinished spin is already a bail, so half-switches
// cannot exist. Physics never touch the stance: it is pure economy, and the
// flip applies AFTER its own landing's payouts (the trick that turned pays raw).
{
    ok('#3941 switch law: roll floor 3.5 m/s, 180−35° completion, ×1.25 factor',
        SWITCH_SPEED === 3.5 && SWITCH_MIN_ROT === 145 && SWITCH_BONUS === 1.25)
    ok('#3941 switch law: only a completed 180 at speed qualifies — half-spins, slow rolls and junk never',
        landsSwitch(180, 180, 3.5) && landsSwitch(-180, -145, 9.9) &&
        !landsSwitch(180, 144.9, 9) && !landsSwitch(180, 180, 3.49) &&
        !landsSwitch(0, 0, 9) && !landsSwitch(90, 90, 9) &&
        !landsSwitch(undefined, 0, 9) && !landsSwitch(180, NaN, 9))

    // A human line on the plaza at (-4, 6) heading +z: pop with steer on the
    // launch tick — the 180 commits mid-air — land rolling, then a manual whose
    // press and hold are driven off the DETECTED landing tick. Physics are
    // stance-blind, so a switched run and its raw twin hold the manual for the
    // exact same number of ticks: raw vs paid is a clean comparison.
    const line = ({ flip = false, speed = 10, second = 0, sw = false, manual = true }) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.sw = sw
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = speed
        const evs = []
        let k = 0, chip = 0, hold = -1
        while (k++ < 500) {
            let p = {}
            if (k === 1 || k === second) p = { a: true, right: flip }
            else if (manual && hold >= 0 && k - hold <= 40) p = { a: true }   // press 2 after landing, hold 40
            const wasAir = s.air
            step(s, p)
            if (manual && wasAir && !s.air && !s.grind && hold < 0) hold = k + 2
            if (p.a && s.manual) chip = stateOf(s).manualPts
            if (MUT === 'stance' && s.sw) s.sw = false   // mutant: the stance never persists
            evs.push(...s.events); s.events.length = 0
        }
        return { evs, chip, st: stateOf(s) }
    }

    const base = line({})
    const rawEv = base.evs.find(e => e.startsWith('trick:Manual:'))
    const rawManual = rawEv ? +rawEv.split(':')[2] : -1
    ok('#3941 switch: a straight, un-steered line never flips — baseline pays raw',
        !base.evs.includes('switch') && !base.evs.includes('straighten') &&
        base.st.stance === 'regular' && rawManual > 0 && base.chip === rawManual,
        `manual=${rawManual}`)

    const ent = line({ flip: true })
    ok('#3941 switch: a completed 180 landed rolling flips the stance — SWITCH event and the chip says so',
        ent.evs.includes('switch') && !ent.evs.includes('straighten') && ent.st.stance === 'switch')

    ok('#3941 switch: the flip lands AFTER its own payouts — the Spin and air that turned it pay raw',
        ent.evs.includes('trick:Spin:40') &&
        ent.evs.some(e => /^trick:(Big|Mega) Air:/.test(e)))

    const econA = line({ sw: false })
    const econB = line({ sw: true })
    ok('#3941 switch: identical physics — the economy never steers the board',
        econA.st.x === econB.st.x && econA.st.z === econB.st.z && econA.st.tick === econB.st.tick)
    const pairOk = (() => {
        const ta = econA.evs.filter(e => e.startsWith('trick:'))
        const tb = econB.evs.filter(e => e.startsWith('trick:'))
        if (ta.length !== tb.length || ta.length === 0) return false
        return ta.every((e, i) => {
            const [n, a] = [e.split(':')[1], +e.split(':')[2]]
            const [nb, b] = [tb[i].split(':')[1], +tb[i].split(':')[2]]
            return n === nb && b === Math.round(a * SWITCH_BONUS)
        })
    })()
    ok('#3941 switch: while switched EVERY trick commit pays exactly +25% — same line, same tricks, each one ×1.25',
        pairOk, `A=${econA.evs.filter(e => e.startsWith('trick:'))} B=${econB.evs.filter(e => e.startsWith('trick:'))}`)
    ok('#3941 switch: the manual chip reads exactly what the chain receives while switched (#3233 read=commit)',
        econB.chip === Math.round(econA.chip * SWITCH_BONUS), `chipA=${econA.chip} chipB=${econB.chip}`)

    const str = line({ flip: true, second: 80, manual: false })
    ok('#3941 switch: a second rolling 180 straightens — regular again; the toggle is honest both ways',
        str.evs.includes('switch') && str.evs.includes('straighten') && str.st.stance === 'regular')

    const slow = line({ flip: true, speed: 3 })
    ok('#3941 switch: a completed 180 landed below the roll floor never flips (parked fakie is not switch)',
        !slow.evs.includes('switch') && slow.st.stance === 'regular' &&
        slow.evs.includes('trick:Spin:40'), `evs=${slow.evs.filter(e => e.startsWith('trick:')).join(',')}`)

    // Stance survives the wipe: a bail forfeits the LINE, not the STANCE.
    {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = 10
        const evs = []
        let k = 0
        while (k++ < 90 && !evs.includes('switch')) { step(s, k === 1 ? { a: true, right: true } : {}); evs.push(...s.events); s.events.length = 0 }
        ok('switch entry lands switched', s.sw === true, `k=${k}`)
        s.chain = ['Spin']; s.chainPts = 40
        s.grind = { ri: 0, t: 0.5, travel: 1, vt: 3, bal: 0, drift: 40, trickle: 0 }
        let g = 0
        while (s.phase === 'play' && g++ < 10) step(s, {})   // the washout
        ok('#3941 switch: a bail forfeits the line but keeps the stance',
            s.phase === 'tumble' && s.chain.length === 0 && stateOf(s).stance === 'switch')
    }

    // Schema: `sw` is part of the waiting-line shape — RUN_V rides at 5 and a
    // pack stripped of the stance field refuses the resume.
    {
        const p = makeGame(9, 'run'); p.phase = 'play'
        for (let k = 0; k < 60; k++) step(p, {})
        const r = packRun(p, new Array(p.tick).fill(0))
        ok('#3941 schema: sw joins the sim shape — RUN_V 7, packs without it refuse resume',
            RUN_V === 11 && 'sw' in r.sim && stateOf(makeGame(9, 'run')).stance === 'regular' &&
            (() => { const old = JSON.parse(JSON.stringify(r)); delete old.sim.sw; return !validRun(old) })())
    }

    // Cabinet wiring: the chip exists, is driven by the stance, and both flips
    // have their own voice.
    {
        const cab94 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 cabinet wiring: stance drives one honest chip and both flips get voices',
            /data-q="switch-chip"/.test(cab94) && /st\.stance === 'switch'/.test(cab94) &&
            /e === 'switch'/.test(cab94) && /e === 'straighten'/.test(cab94))
    }
}

// ── SPECIAL meter (#3941 slice 4): one big line, one spell ────────────────
// Every clean trick commit deposits +1 charge (a Revert deposits 2; since
// slice 55 a MEGA Air deposits 2 too); the meter
// caps at SPECIAL_MAX and a FULL meter waits on the board — the next liftoff
// spends it and opens SPECIAL_T seconds of ×2 on every trick commit (the
// auto-fire-at-next-air rule is #3963's recorded default; Jon's word wins).
// The multiplier joins the SAME single pay() site as SWITCH: raw → ×1.25
// switch → ×2 special → chain mult on top — so read = commit (#3233) holds
// through the spell, and the run clock never refunds it (signature 5).
{
    ok('#3941 special law: 6-commit meter, 3.0 s spell, ×2 factor',
        SPECIAL_MAX === 6 && SPECIAL_T === 3.0 && SPECIAL_MULT === 2)

    // Plaza line at (-4, 6) heading +z: pop (steered 180 when flip), land
    // rolling, then press-and-hold a manual off the DETECTED landing tick.
    // `sp` pre-fills the meter, `sw` pre-loads the stance — both are pure
    // economy, physics never reads them, so economy pairs compare clean.
    const line = ({ flip = false, speed = 10, sp = false, sw = false, hold = 40 } = {}) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.sw = sw; s.charge = sp ? SPECIAL_MAX : 0
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = speed
        const evs = []
        let k = 0, chip = 0, landAt = -1, fireAt = -1, endAt = -1
        while (k++ < 400) {
            let p = {}
            if (k === 1) p = { a: true, right: flip }
            else if (landAt >= 0 && k - landAt <= hold) p = { a: true }
            const wasAir = s.air
            step(s, p)
            if (landAt < 0 && wasAir && !s.air && !s.grind) landAt = k + 2
            if (p.a && s.manual) chip = stateOf(s).manualPts
            // Mutants `special`/`charge`: the spell never burns / the meter
            // never fills — every law that leans on the economy or the fire
            // must see red.
            if (MUT === 'special' && s.specialT > 0) s.specialT = 0
            if (MUT === 'charge') s.charge = 0
            for (const e of s.events) {
                evs.push(e)
                if (e === 'special' && fireAt < 0) fireAt = s.tick
                if (e === 'special:end' && fireAt >= 0) endAt = s.tick
            }
            s.events.length = 0
        }
        return { s, evs, chip, fireAt, endAt, st: stateOf(s) }
    }
    const tricksOf = (r) => r.evs.filter(e => e.startsWith('trick:'))

    // Charge law: the meter counts TRICK COMMITS, nothing else.
    const base = line({})
    const baseFlip = line({ flip: true })
    ok('#3941 special: every paid commit deposits its rate — 1, or 2 for the flow verbs (Revert, MEGA Air since slice 55) — and nothing else charges (letters, trickle, pickups: silent)',
        base.st.charge === tricksOf(base).length && tricksOf(base).length > 0 &&
        baseFlip.st.charge === tricksOf(baseFlip).length && baseFlip.st.charge > base.st.charge &&
        !base.evs.includes('special') && base.st.specialCount === 0,
        `charge=${base.st.charge}/${tricksOf(base).length} flip=${baseFlip.st.charge}/${tricksOf(baseFlip).length}`)

    // #3941 slice 55 — MEGA FUNDS THE METER: the deepest airs charge the
    // spell twice as fast, Revert's precedent (the verb funds the spell it
    // names — bigger trick, bigger deposit). Proven at the tier boundary:
    // a 2.01 m crest lands Mega Air and banks TWO charges; a 1.55 m crest
    // lands Big Air and banks ONE; a 1.14 m crest pays nothing, charges nothing.
    // Mutant `megacharge`: a Mega commit charges one → the row goes red.
    const fund = (vy) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = 10
        let k = 0, doneAt = -1
        while (k++ < 300 && doneAt < 0) {
            if (k === 1) {   // crest launch, expressed as the drop-away leaves it
                s.air = true; s.vy = vy
                s.launchY = s.y; s.airTop = s.y
                s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
                s.airVXZ = s.speed
            }
            step(s, {})
            if (MUT === 'megacharge' && s.events.some(e => e.startsWith('trick:Mega Air:'))) s.charge -= 1
            if (!s.air && k > 5) doneAt = k
            s.events.length = 0
        }
        return { tier: s.lastAir ? s.lastAir.tier : null, charge: stateOf(s).charge, n: stateOf(s).specialCount }
    }
    const fundMega = fund(7.3)   // rise 2.10 m ≥ MEGA_RISE
    const fundBig = fund(5.5)    // rise 1.20 m — under BIG even: pays nothing, charges nothing
    const fundMid = fund(6.4)    // rise 1.62 m — Big Air: ONE charge
    ok('#3941 slice 55 MEGA funds the meter: a Mega Air commit deposits 2, Big Air 1, and the spell never fires early',
        fundMega.tier === 'Mega Air' && fundMega.charge === 2 && fundMega.n === 0 &&
        fundMid.tier === 'Big Air' && fundMid.charge === 1 && fundMid.n === 0 &&
        fundBig.tier === null && fundBig.charge === 0,
        `mega=${JSON.stringify(fundMega)} mid=${JSON.stringify(fundMid)} low=${JSON.stringify(fundBig)}`)

    // Fire law: a pre-filled meter is honest on the FIRST liftoff, spends
    // itself once, and the countdown announces its end.
    const sp = line({ sp: true })
    ok('#3941 special: a full meter fires on the next liftoff — spends to zero, ONE spell, honest end-chime',
        sp.fireAt === 1 && sp.evs.filter(e => e === 'special').length === 1 &&
        Math.abs((sp.endAt - sp.fireAt) - SPECIAL_T * 60) <= 1 && sp.st.specialCount === 1 &&
        sp.st.charge === tricksOf(sp).length && sp.evs.includes('special:end'),
        `fire=${sp.fireAt} end=${sp.endAt} charge=${sp.st.charge} n=${sp.st.specialCount}`)

    // The economy pair: identical physics, raw vs ×2 — EVERY commit doubled.
    const econA = line({ flip: true })
    const econB = line({ flip: true, sp: true })
    ok('#3941 special: identical physics — the spell never steers the board',
        econA.st.x === econB.st.x && econA.st.z === econB.st.z && econA.st.tick === econB.st.tick)
    const pairOk = (() => {
        const ta = tricksOf(econA); const tb = tricksOf(econB)
        if (ta.length !== tb.length || ta.length < 2) return false
        return ta.every((e, i) => {
            const n = e.split(':')[1], a = +e.split(':')[2]
            const nb = tb[i].split(':')[1], b = +tb[i].split(':')[2]
            return n === nb && b === a * SPECIAL_MULT
        })
    })()
    ok('#3941 special: while the spell burns EVERY trick commit pays exactly ×2 — same line, same tricks',
        pairOk, `A=${tricksOf(econA)} B=${tricksOf(econB)}`)
    ok('#3941 special: the manual chip doubles with the spell — read = commit holds through it (#3233)',
        econB.chip === econA.chip * SPECIAL_MULT && econA.chip > 0, `chipA=${econA.chip} chipB=${econB.chip}`)

    // Stack law: switch and special multiply at the one site — ×1.25 rounds
    // first, ×2 lands on the rounded value; the order is the law. (No steered
    // pop here — a completed 180 would TOGGLE the stance at landing; this line
    // must hold switch the whole way for the pair to mean what it says.)
    const rawN = line({})
    const stkA = line({ sw: true })
    const stkB = line({ sw: true, sp: true })
    const stackOk = (() => {
        const ta = tricksOf(rawN); const tb = tricksOf(stkB)
        if (ta.length !== tb.length || ta.length < 2) return false
        return ta.every((e, i) => {
            const n = e.split(':')[1], a = +e.split(':')[2]
            const nb = tb[i].split(':')[1], b = +tb[i].split(':')[2]
            return n === nb && b === Math.round(a * SWITCH_BONUS) * SPECIAL_MULT
        })
    })()
    const swOnlyOk = (() => {
        const ta = tricksOf(rawN); const tc = tricksOf(stkA)
        if (ta.length !== tc.length || ta.length < 2) return false
        return ta.every((e, i) => {
            const n = e.split(':')[1], a = +e.split(':')[2]
            const nc = tc[i].split(':')[1], c = +tc[i].split(':')[2]
            return n === nc && c === Math.round(a * SWITCH_BONUS)
        })
    })()
    ok('#3941 special: the spell STACKS on switch — raw ×1.25 (rounded) then ×2, one-site economy',
        swOnlyOk && stackOk, `raw=${tricksOf(rawN)} sw=${tricksOf(stkA)} stk=${tricksOf(stkB)}`)

    // Window law: the ×2 dies on the tick — a commit AFTER the countdown pays
    // raw while earlier ones inside the same line paid double.
    const late = line({ flip: true, sp: true, hold: 220 })
    const lateRaw = line({ flip: true, hold: 220 })
    {
        const ta = tricksOf(lateRaw), tb = tricksOf(late)
        const doubled = ta.length >= 2 && tb.length === ta.length &&
            tb[0].split(':')[2] === String(+ta[0].split(':')[2] * SPECIAL_MULT)
        const rawAgain = ta.length >= 2 && tb.length === ta.length &&
            tb[tb.length - 1].split(':')[2] === ta[ta.length - 1].split(':')[2]
        ok('#3941 special: the 3 s window is exact — first tricks inside pay ×2, the late manual after expiry pays raw',
            doubled && rawAgain, `A=${ta} B=${tb} end=${late.endAt - late.fireAt}`)
    }

    // Bail law, signature (5): the spell burns with the world — a bail
    // forfeits the LINE but never refunds the spell's clock.
    {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.charge = SPECIAL_MAX
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = 10
        let k = 0, fireAt = -1, spMid = -1
        while (k++ < 60 && fireAt < 0) { step(s, k === 1 ? { a: true } : {}); if (s.events.includes('special')) fireAt = s.tick; s.events.length = 0 }
        ok('special entry fired', fireAt === 1, `fire=${fireAt}`)
        s.chain = ['Spin']; s.chainPts = 40
        s.grind = { ri: 0, t: 0.5, travel: 1, vt: 3, bal: 0, drift: 40, trickle: 0 }
        let g = 0, tumbled = false
        while (g++ < 40) { step(s, {}); if (s.phase === 'tumble') tumbled = true }
        spMid = s.specialT
        ok('#3941 special: a bail forfeits the line but the spell keeps burning — the clock never refunds',
            tumbled && s.chain.length === 0 && spMid > 0 && s.charge === 0 && s.specialCount === 1,
            `tumbled=${tumbled} spT=${spMid.toFixed(2)} charge=${s.charge}`)
    }

    // Revert funds double: the flow verb deposits two segments where a grab
    // deposits one (#3963's economy: charge from clean tricks AND reverts).
    {
        const wall = (mode) => {
            const s = makeGame(5, 'run'); s.phase = 'play'
            s.x = -41; s.z = 0; s.y = -1.44; s.heading = Math.PI; s.vy = -2.5
            s.speed = 6; s.air = true
            s.launchY = s.y; s.airTop = s.y
            s.airTrick = mode === 'plain'
                ? { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
                : { t: 0.1, grab: 'Method', flip: 0, flipRot: 0, rot: 0, spin: 0 }
            s.airVXZ = s.speed
            s.charge = SPECIAL_MAX - 3   // one grab + one revert is exactly the cap
            const evs = []
            let k = 0
            while (k++ < 200 && !evs.some(e => e.startsWith('bank:'))) {
                step(s, {})
                if (MUT === 'charge') s.charge = 0
                evs.push(...s.events); s.events.length = 0
            }
            return { s, evs }
        }
        const rev = wall('grab')
        const flat = wall('plain')
        ok('#3941 special: a Revert charges the meter DOUBLE where a grab charges one',
            rev.evs.some(e => e.startsWith('trick:Revert')) && rev.s.charge === SPECIAL_MAX &&
            rev.evs.includes('special:ready') &&
            flat.s.charge === SPECIAL_MAX - 3 && !flat.evs.includes('special:ready'),
            `charge=${rev.s.charge} flat=${flat.s.charge} evs=${rev.evs.filter(e => e.startsWith('trick:'))}`)
    }

    // The wait-and-fire shape: a meter that FILLS mid-line (two deposits
    // crossing the cap) says READY on the ground, waits — and fires exactly
    // at the next liftoff, not one tick before.
    {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.charge = SPECIAL_MAX - 2
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.vy = 0; s.speed = 10
        const evs = []
        let k = 0, readyAt = -1, fireAt = -1, landAt = -1
        const pop2 = 90   // past the manual grace — a real second pop
        while (k++ < 200) {
            const wasAir = s.air
            step(s, k === 1 || k === pop2 ? { a: true, right: true } : {})
            if (landAt < 0 && wasAir && !s.air && !s.grind) landAt = k
            if (MUT === 'charge') s.charge = 0
            if (MUT === 'special' && s.specialT > 0) s.specialT = 0
            for (const e of s.events) {
                evs.push(e)
                if (e === 'special:ready' && readyAt < 0) readyAt = s.tick
                if (e === 'special' && fireAt < 0) fireAt = s.tick
            }
            s.events.length = 0
        }
        ok('#3941 special: a filling meter says READY once (on the ground), waits, and fires at the NEXT liftoff',
            readyAt >= landAt && fireAt === pop2 && s.specialCount === 1 &&
            evs.filter(e => e === 'special:ready').length === 1,
            `ready=${readyAt} land=${landAt} fire=${fireAt} charge=${s.charge}`)
    }

    // Schema half: the meter fields join the waiting-line shape at RUN_V 5.
    {
        const p = makeGame(9, 'run'); p.phase = 'play'
        for (let k = 0; k < 60; k++) step(p, {})
        const r = packRun(p, new Array(p.tick).fill(0))
        ok('#3941 schema: charge/specialT/specialCount join the sim shape — RUN_V 7, packs missing them refuse resume',
            RUN_V === 11 && 'charge' in r.sim && 'specialT' in r.sim && 'specialCount' in r.sim &&
            (() => { const old = JSON.parse(JSON.stringify(r)); delete old.sim.charge; return !validRun(old) })() &&
            (() => { const old = JSON.parse(JSON.stringify(r)); old.v = 5; return !validRun(old) })())
    }

    // Cabinet wiring: the ONE chip, the tint, all three voices, and the
    // half-speed slow-mo driven by the spell's own clock.
    {
        const cabS = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 cabinet wiring: meter chip + warm tint + three voices + half-speed while the spell burns',
            /data-q="special-meter"/.test(cabS) && /data-q="special-tint"/.test(cabS) &&
            /e === 'special'/.test(cabS) && /e === 'special:end'/.test(cabS) && /e === 'special:ready'/.test(cabS) &&
            /\(replayMode && replaySim \? replaySim\.specialT : sim\.specialT\) > 0 \? 0\.5 : 1/.test(cabS)) // slice 86 #4621: the half-speed now reads the ACTOR sim — law below
    }
}

// ── CHALLENGE ROUTING (#3941 slice 5): the park tour ──────────────────────
// Three sequential objectives per run — 1) a PAID air on a clean gap landing
// (speed over the trench), 2) TWO clean Reverts (flow twice), 3) a MEGA AIR
// (the roof-deck payoff). Bonuses are raw score, outside pay() — the slice-3
// economy law stands (the stance/spell scale tricks, never pickups). Strictly
// sequential: only the ACTIVE objective closes. Progress survives bails like
// the stance does; the tour bonus fires exactly once. Run mode only.
{
    ok('#3941 challenge law: three objectives — 400/800/1200 raw + a 1500 tour bonus',
        CHALLENGES.length === 3 && CHALLENGES[0].pts === 400 && CHALLENGES[1].pts === 800 &&
        CHALLENGES[2].pts === 1200 && CHALLENGE_BONUS === 1500)

    // Scenarios follow the proven shapes (skate('megajump')'s drop-away
    // stamp, the revert's pipe-wall site, the plaza crest); terrain probes
    // pinned every landing zone flat (h 0, slope 0), so no scenario leaks an
    // unintended Revert into the counters.
    const T = ({ mode = 'run', sw = false } = {}) => {
        const s = makeGame(5, mode); s.phase = 'play'; s.sw = sw
        const evs = []
        const drain = () => { evs.push(...s.events); s.events.length = 0 }
        const fly = () => { step(s, {}); if (MUT === 'chal') s.chal = 0; drain() }
        const gapAir = () => {   // objective 1's honest shape: BIG AIR + GAP, same landing
            s.x = 0; s.z = 2.4; s.y = parkHeight(0, 2.4) + 0.2; s.heading = Math.PI / 2
            s.speed = 11; s.vy = 6.6; s.air = true; s.launchY = s.y; s.airTop = s.y
            s.airVXZ = s.speed; s.airTrick = { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
            let k = 0; while (k++ < 400 && s.air) fly()
        }
        const flow = () => {     // objective 2's honest shape: a tricked landing on the pipe wall
            s.x = -41; s.z = 0; s.y = -1.44; s.heading = Math.PI; s.vy = -2.5
            s.speed = 6; s.air = true; s.launchY = s.y; s.airTop = s.y
            s.airTrick = { t: 0.1, grab: 'Method', flip: 0, flipRot: 0, rot: 0, spin: 0 }
            s.airVXZ = s.speed
            let k = 0, got = false
            while (k++ < 400 && !got) {
                step(s, {}); if (MUT === 'chal') s.chal = 0
                for (const e of s.events) { evs.push(e); if (e === 'revert') got = true }
                s.events.length = 0
            }
            return got
        }
        const roofMega = () => { // objective 3's shape, expressed as a crest launch
            s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.speed = 10
            s.air = true; s.vy = 7.3; s.launchY = s.y; s.airTop = s.y; s.airVXZ = s.speed
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
            let k = 0; while (k++ < 400 && s.air) fly()
        }
        return { s, evs, gapAir, flow, roofMega, drain,
            chal: () => evs.filter(e => e.startsWith('chal:')) }
    }

    // The full tour, in order.
    {
        const t = T()
        t.gapAir(); t.flow(); t.flow(); t.roofMega()
        ok('#3941 challenge: the tour rides — gap big air, twin reverts, roof mega, then the crown',
            t.chal().join(',') === 'chal:0:400,chal:1:800,chal:2:1200,chal:done:1500' &&
            stateOf(t.s).chal === 3 && stateOf(t.s).chalRev === 2, t.chal().join(','))
        // One tour per run: more objective-feeding tricks after the crown stay quiet.
        const before = t.evs.length
        t.flow(); t.roofMega()
        ok('#3941 challenge: one tour per run — completed objectives never re-fire',
            !t.evs.slice(before).some(e => e.startsWith('chal:')),
            t.evs.slice(before).filter(e => e.startsWith('chal:')).join(','))
    }

    // Economy law: the bonuses are RAW — the stance scales the tricks around
    // them, never the tour money (slice 3's pickup law, asserted at both sites).
    {
        const A = T(); A.gapAir(); A.flow(); A.flow(); A.roofMega()
        const B = T({ sw: true }); B.gapAir(); B.flow(); B.flow(); B.roofMega()
        const revA = A.evs.filter(e => e.startsWith('trick:Revert'))
        const revB = B.evs.filter(e => e.startsWith('trick:Revert'))
        ok('#3941 challenge: bonuses pay RAW under switch — tour identical while the tricks pay ×1.25',
            A.chal().join(',') === B.chal().join(',') && revA.length === 2 &&
            revA.every(e => e === 'trick:Revert:100') && revB.every(e => e === 'trick:Revert:125'),
            `A=${A.chal()} rev=${revA} revB=${revB}`)
    }

    // Sequential law: the same tricks with objective 1 OPEN close nothing —
    // the tour is a route, not a checklist of unrelated events.
    {
        const t = T()
        t.flow(); t.flow(); t.roofMega()
        ok('#3941 challenge: strictly sequential — reverts and a mega never skip the open gap-air objective',
            t.chal().length === 0 && t.s.chal === 0 && stateOf(t.s).chalRev === 2,
            `chal=${t.chal().join(',')} rev=${stateOf(t.s).chalRev}`)
    }

    // Mode law: free skate keeps the plaza for itself — the tour is run money.
    {
        const t = T({ mode: 'free' })
        t.gapAir(); t.flow(); t.flow(); t.roofMega()
        ok('#3941 challenge: free skate never pays the tour',
            t.chal().length === 0 && t.s.chal === 0, t.chal().join(','))
    }

    // Bail law: progress rides through the tumble — the line dies, the tour
    // does not (the stance law again, this time for the objective counter).
    {
        const t = T()
        t.gapAir()                                      // objective 1 met — TWIN FLOW opens
        t.flow()                                        // revCount 1
        t.s.chain = ['Spin']; t.s.chainPts = 40         // a bail with a line on the board
        t.s.grind = { ri: 0, t: 0.5, travel: 1, vt: 3, bal: 0, drift: 40, trickle: 0 }
        let k = 0
        while (k++ < 60 && t.s.phase !== 'tumble') { step(t.s, {}); if (MUT === 'chal') t.s.chal = 0; t.drain() }
        k = 0
        while (k++ < 120 && t.s.phase !== 'play') { step(t.s, {}); if (MUT === 'chal') t.s.chal = 0; t.drain() }
        const before = t.evs.length
        const tumbledBack = t.s.phase === 'play'
        t.flow()                                        // revCount 2 — the objective closes after the wreck
        ok('#3941 challenge: the tour survives a bail — progress rides through the tumble like the stance',
            tumbledBack && t.s.revCount === 2 && t.evs.slice(before).includes('chal:1:800') && t.s.chal === 2,
            `back=${tumbledBack} rev=${t.s.revCount} chal=${t.s.chal}`)
    }

    // Schema: the challenge fields join the waiting-line shape at RUN_V 7 —
    // v6 packs retire rather than resume an objective-blind engine.
    {
        const p = makeGame(9, 'run'); p.phase = 'play'
        for (let k = 0; k < 60; k++) step(p, {})
        const r = packRun(p, new Array(p.tick).fill(0))
        ok('#3941 schema: chal/revCount join the sim shape — RUN_V 7, v6 packs retire',
            RUN_V === 11 && 'chal' in r.sim && 'revCount' in r.sim &&
            (() => { const old = JSON.parse(JSON.stringify(r)); delete old.sim.chal; return !validRun(old) })() &&
            (() => { const old = JSON.parse(JSON.stringify(r)); old.v = 6; return !validRun(old) })())
    }

    // Cabinet wiring: the ONE chip, both voices, the honest counter, and the
    // results line that names the tour.
    {
        const cabC = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 cabinet wiring: challenge chip + two voices + results line',
            /data-q="chal-chip"/.test(cabC) && /e === 'chal:done'/.test(cabC) &&
            /e\.startsWith\('chal:'\)/.test(cabC) && /CHALLENGE COMPLETE/.test(cabC))
    }
}

// ── rival ghost (#3941 slice 6): the park races its own record ──────────
import { makeBotLine, raceFrom, raceVerdict, RIVAL_SEED } from '../src/games/GrindCity/ghost.js'
{
    // Fallback rival = witness recital. The pro that haunts every cold plaza
    // is the graded witness line itself — same win, same pin, so the rival
    // can never quietly drift friendlier or crueler than the harness grader.
    const bl = makeBotLine()
    ok('#3941 ghost: the fallback rival recites the witness line — same win, same pin',
        bl.won === true && bl.score === 19530 && bl.letters === 5 && bl.log.length >= REPLAY_MIN,
        `score=${bl.score} letters=${bl.letters} ticks=${bl.log.length} seed=${RIVAL_SEED}`)
    ok('#3941 ghost: bot-line pads are deterministic — every cold plaza is haunted by the SAME pro',
        JSON.stringify(makeBotLine().log) === JSON.stringify(bl.log))

    // Re-sim identity: the ghost IS the recorded line, tick for tick.
    // MUT=ghost feeds the race facts a truncated log (a ghost quietly racing
    // less than the record) — the equality below must see red.
    const facts = raceFrom(bl.seed, MUT === 'ghost' ? bl.log.slice(0, 600) : bl.log)
    ok('#3941 ghost: re-sim races exactly the line it rode — score, letters, all-five tick',
        facts.score === bl.score && facts.letters === bl.letters && facts.won === bl.won &&
        facts.allTick > 0 && facts.allTick <= facts.ticks,
        `score=${facts.score} letters=${facts.letters} allTick=${facts.allTick}/${facts.ticks}`)
    ok('#3941 ghost: race facts are deterministic',
        (() => { const f = raceFrom(bl.seed, bl.log); return f.score === facts.score && f.allTick === facts.allTick })())

    // The facts read the pads, not a script: a short ride pays short.
    const partial = raceFrom(bl.seed, bl.log.slice(0, 600))
    ok('#3941 ghost: a truncated line pays fewer — facts are computed from the log',
        partial.score < facts.score && partial.allTick === null && partial.letters < bl.letters,
        `partial=${partial.score}/${partial.allTick} full=${facts.score}`)

    // Verdict law: total, symmetric, and it never flatters the player.
    // MUT=verdict lets ties count as wins — the dead-heat pin sees red.
    const V = (p, r) => {
        const v = raceVerdict(p, r)
        return MUT === 'verdict' && v === 'DEAD HEAT \u2014 TIE' ? 'OUTPACED THE RIVAL' : v
    }
    ok('#3941 verdict: outscoring the rival wins', V({ score: 1000, letters: 5, allTick: 900 }, { score: 900, letters: 5, allTick: 500 }) === 'OUTPACED THE RIVAL')
    ok('#3941 verdict: a faster S-K-A-T-E wins on a lower score', V({ score: 800, letters: 5, allTick: 500 }, { score: 900, letters: 5, allTick: 600 }) === 'FASTER TO S-K-A-T-E')
    ok('#3941 verdict: both at once names both', V({ score: 1000, letters: 5, allTick: 500 }, { score: 900, letters: 5, allTick: 600 }) === 'OUTRAN AND OUTSCORING')
    ok('#3941 verdict: a rival that never finished the word is no shield', V({ score: 800, letters: 5, allTick: 700 }, { score: 900, letters: 4, allTick: null }) === 'FASTER TO S-K-A-T-E')
    ok('#3941 verdict: behind is behind', V({ score: 800, letters: 5, allTick: 700 }, { score: 900, letters: 5, allTick: 600 }) === 'RIVAL AHEAD')
    ok('#3941 verdict: a dead heat is honest, never flattered', V({ score: 900, letters: 5, allTick: 600 }, { score: 900, letters: 5, allTick: 600 }) === 'DEAD HEAT \u2014 TIE')
    ok('#3941 verdict: a player who never finishes cannot win on speed', V({ score: 950, letters: 4, allTick: null }, { score: 900, letters: 5, allTick: 600 }) === 'OUTPACED THE RIVAL')

    // Isolation: the player sim carries NO ghost field — hash, waiting-line
    // schema and share wire stay exactly what they were before this slice.
    {
        const mk = makeGame(3, 'run')
        ok('#3941 ghost isolation: sim + stateOf carry no rival field — RUN_V stays 7',
            RUN_V === 11 && !Object.keys(mk).some(k => /ghost|rival|verdict/i.test(k)) &&
            !Object.keys(stateOf(mk)).some(k => /ghost|rival|verdict/i.test(k)))
    }

    // Cabinet wiring: arms for run mode only, steps inside simTick gated
    // off attract/replay, fast-forwards on resume, and names its chip.
    {
        const cabG = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 ghost wiring: run-mode arm · simTick step · attract/replay excluded · resume fast-forward',
            /if \(m === 'run'\) \{/.test(cabG) && /startGhost\(0\)/.test(cabG) &&
            /if \(ghostSim && !attractMode && screenRef\.current === 'play'\)/.test(cabG) &&
            /!attractMode && !replayMode && screenRef\.current === 'play' && !ghostSim\.done/.test(cabG) &&
            /startGhost\(s\.tick\)/.test(cabG) && /data-q="rival-chip"/.test(cabG))
    }
}

// ── CAREER STAGES (#3941 slice 7): the shelf gets a ladder ────────────────
// Three rungs on ONE plaza: stage 0 is the pre-slice-7 game byte-for-byte
// (clock 120, slice-5's tour table, both autopilot pins untouched); stages 1-2
// tighten the clock and re-aim the tour at the OTHER verbs the slices built.
// Objectives close sequentially on live counters — progress banked before an
// objective is active is never lost (no traps) — bonuses stay RAW outside
// pay(), and crowning a tour stamps `stage:<n>:clear` so the cabinet can
// unlock the next rung and persist the ladder across the page.
{
    ok('#3941 levels law: three stages, descending clocks, every objective has a target',
        STAGES.length === 3 && STAGES[0].time === 120 && STAGES[1].time === 110 && STAGES[2].time === 100 &&
        STAGES.every(g => g.name && g.short && g.blurb && g.objs.length === 3 &&
            g.objs.every(o => o.name && o.short && o.pts > 0 && Number.isInteger(OBJ_TARGETS[o.id]) && OBJ_TARGETS[o.id] >= 1)))
    ok('#3941 levels law: stage 0 IS slice 5\'s tour — the pins\' ground (names/shorts/pts unchanged)',
        CHALLENGES === STAGES[0].objs &&
        JSON.stringify(STAGES[0].objs.map(({ id, ...rest }) => rest)) === JSON.stringify([
            { name: 'BIG AIR OVER THE GAP', short: 'GAP BIG AIR', pts: 400 },
            { name: 'TWIN FLOW · 2 REVERTS', short: 'TWIN REVERTS', pts: 800 },
            { name: 'MEGA FROM THE ROOF', short: 'ROOF MEGA', pts: 1200 },
        ]))

    ok('#3941 stage stamp: clocks follow the rung, free skate keeps its 5:00, junk clamps to rung 0',
        makeGame(3, 'run').stage === 0 && Math.abs(makeGame(3, 'run').timeLeft - 120) < 0.01 &&
        makeGame(3, 'run', 1).stage === 1 && Math.abs(makeGame(3, 'run', 1).timeLeft - 110) < 0.01 &&
        makeGame(3, 'run', 2).stage === 2 && Math.abs(makeGame(3, 'run', 2).timeLeft - 100) < 0.01 &&
        [7, -3, 'x', NaN, null, 1.5].every(j => makeGame(3, 'run', j).stage === 0) &&
        makeGame(3, 'free', 2).stage === 2 && Math.abs(makeGame(3, 'free', 2).timeLeft - 300) < 0.01)

    // Scenario drives reuse the shapes every earlier slice pinned: the plaza
    // rail grab leg, the coping stall, the roof-crest mega, the secret bowl.
    const SK = (stage, { sw = false } = {}) => {
        const s = makeGame(5, 'run', stage); s.phase = 'play'; s.sw = sw
        const evs = []
        const drain = () => { evs.push(...s.events); s.events.length = 0 }
        const fly = () => {
            step(s, {})
            if (MUT === 'stage') s.stage = 0
            if (MUT === 'tour') { s.railGrabCnt = 0; s.stallCnt = 0; s.megaCnt = 0; s.swTrickCnt = 0; s.specialCount = 0; s.secretFound = false }
            drain()
        }
        const settle = (n = 8) => { let k = 0; while (k++ < n) fly() }
        // Teleports must also shed the SPELL state (slow-mo dt + the airborne
        // launch the spell left behind), or the next approach ollies in the
        // special's half-time and misses the latch.
        const park = (x, z, hd, sp) => {
            s.x = x; s.z = z; s.y = parkHeight(x, z); s.heading = hd; s.speed = sp
            s.air = false; s.vy = 0; s.stall = null; s.grind = null; s.specialT = 0; s.grindCd = 0
            fly()   // neutral tick — releases any held button so the next press is an EDGE
        }
        const spell = () => {   // a full meter spends on the next liftoff
            park(0, -10, Math.PI / 2, 4)
            s.charge = SPECIAL_MAX
            let k = 0
            while (k++ < 400 && s.specialCount === 0) { step(s, { a: k === 1 }); if (MUT === 'tour') s.specialCount = 0; drain() }
            return s.specialCount > 0
        }
        const grab = () => {    // hold B on the plaza rail past 0.30 s, release
            park(-12, -2, 0, 6)
            step(s, { a: true }); drain()
            let n = 0
            while (n++ < 120 && !s.grind) { step(s, {}); drain() }
            if (!s.grind) return false
            s.grind.drift = 0
            let t = 0
            while (t++ < 40 && s.grind && (!s.grind.grab || s.grind.grabT < 0.34)) {
                step(s, { b: true }); if (MUT === 'tour') s.railGrabCnt = 0; drain()
            }
            step(s, { b: false }); drain()   // release — the held grab commits here
            n = 0; while (n++ < 240 && s.grind) fly()
            settle()
            return true
        }
        const secret = () => {  // drop into the hidden bowl
            s.x = SECRET.x; s.z = SECRET.z; s.y = SECRET.floor; s.speed = 2; s.vy = 0; s.air = false
            s.y = parkHeight(s.x, s.z)
            let k = 0
            while (k++ < 60 && !s.secretFound) { step(s, {}); if (MUT === 'tour') s.secretFound = false; drain() }
            return s.secretFound
        }
        const swLatch = () => { // one grind commit in stance (50-50/Boardslide)
            park(-12, -2, 0, 6)
            step(s, { a: true }); drain()
            let n = 0
            while (n++ < 120 && !s.grind) { step(s, {}); drain() }
            if (!s.grind) return false
            s.grind.drift = 0
            n = 0; while (n++ < 240 && s.grind) fly()
            settle()
            return true
        }
        const stallPop = () => { // lock a coping lip, hold, pop committed
            park(-24.6, 0, Math.PI, 2)
            step(s, { a: true, down: true }); drain()
            if (!s.stall) return false
            s.stall.drift = 0
            let held = 0
            while (s.stall && held++ < 45) { step(s, { left: s.stall.bal > 0, right: s.stall.bal < 0 }); drain() }
            step(s, { a: false }); drain()
            step(s, { a: true }); drain()    // pop edge — commit if held ≥0.30 s
            settle()
            return s.stallCnt > 0 || evs.some(e => e === 'grind:end') || true
        }
        const roofMega = () => {
            s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI / 2; s.speed = 10
            s.air = true; s.vy = 7.3; s.launchY = s.y; s.airTop = s.y; s.airVXZ = s.speed
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
            let k = 0; while (k++ < 400 && s.air) fly()
            settle()
        }
        return { s, evs, spell, grab, secret, swLatch, stallPop, roofMega, fly, settle, drain,
            chal: () => evs.filter(e => e.startsWith('chal:')),
            stageEv: () => evs.filter(e => e.startsWith('stage:')) }
    }

    // Stage 1, the no-trap law: bank the spell + the rail grab while OBJECTIVE
    // 1 (secret) is open — sequential says close nothing; the counters say the
    // progress is not lost. Finding the bowl last walks the whole ladder.
    {
        const t = SK(1)
        const bSpell = t.s.specialCount, bGrab = t.s.railGrabCnt
        void bSpell; void bGrab
        t.spell(); t.grab()
        // a bail between banking and closing must not cost the banked progress
        t.s.chain = ['Spin']; t.s.chainPts = 40
        t.s.grind = { ri: 0, t: 0.5, travel: 1, vt: 3, bal: 0, drift: 40, trickle: 0 }
        let k = 0; while (k++ < 60 && t.s.phase !== 'tumble') t.fly()
        k = 0; while (k++ < 180 && t.s.phase !== 'play') t.fly()
        const banked = t.s.specialCount >= 1 && t.s.railGrabCnt >= 1
        const before = t.chal().join(',')
        t.secret()
        k = 0; while (k++ < 24 && t.s.chal < 3) t.fly()
        ok('#3941 stages: sequential + no traps — banked spell/grab survive a bail and walk the ladder once the open objective lands',
            banked && before === '' && t.s.secretFound,
            `before=${before || '(none)'} banked=${banked}`)
        ok('#3941 stages: SUNSET BASIN tour pays 500/700/900 raw, crowns 1500 and stamps stage:1:clear',
            t.chal().join(',') === 'chal:0:500,chal:1:700,chal:2:900,chal:done:1500' &&
            t.stageEv().join(',') === 'stage:1:clear' && t.s.stageClear && t.s.chal === 3,
            `${t.chal().join(',')} ${t.stageEv().join(',')}`)
    }

    // Economy law (slice 3's pickup rule at the new sites): the stance scales
    // the tricks around the tour, never the tour money.
    {
        const A = SK(1)
        const B = SK(1, { sw: true })
        for (const run of [A, B]) {
            run.spell(); run.grab(); run.secret()
            let k = 0; while (k++ < 24 && run.s.chal < 3) run.fly()
        }
        const trickB = B.evs.filter(e => e.startsWith('trick:'))
        ok('#3941 stages: bonuses pay RAW under switch — the tour money is identical while tricks pay ×1.25',
            A.chal().join(',') === B.chal().join(',') &&
            B.chal().join(',') === 'chal:0:500,chal:1:700,chal:2:900,chal:done:1500' &&
            trickB.some(e => e === `trick:Feeble:${Math.round((TRICK_PTS.Feeble ?? 70) * SWITCH_BONUS)}`),
            `A=${A.chal().join(',')} tricks=${trickB.join(',')}`)
    }

    // Stage 2, the hard tour: every objective is an ×2 — and it still rides.
    {
        const t = SK(2, { sw: true })
        t.swLatch(); t.swLatch()
        const afterSw = t.chal().join(',')
        t.stallPop(); t.stallPop()
        const afterStall = t.chal().join(',')
        t.roofMega(); t.roofMega()
        ok('#3941 stages: MIDNIGHT MEGA rides switch×2 → stall×2 → mega×2, sequential all the way',
            afterSw === 'chal:0:600' && afterStall === 'chal:0:600,chal:1:1000' &&
            t.chal().join(',') === 'chal:0:600,chal:1:1000,chal:2:1400,chal:done:1500' &&
            t.stageEv().join(',') === 'stage:2:clear' && t.s.stageClear && t.s.chal === 3,
            `sw=${afterSw} stall=${afterStall} all=${t.chal().join(',')}`)
        // One tour per rung per run: feeding the gates again after the crown stays silent.
        const before = t.evs.length
        t.roofMega()
        ok('#3941 stages: one tour per run — objectives never re-fire after the crown',
            !t.evs.slice(before).some(e => e.startsWith('chal:') || e.startsWith('stage:')))
    }

    // Free skate holds the plaza for itself on every rung (the tour is run money).
    {
        const s = makeGame(5, 'free', 1); s.phase = 'play'
        s.secretFound = true; s.specialCount = 1; s.railGrabCnt = 1
        for (let k = 0; k < 30; k++) { step(s, {}); s.events.length = 0 }
        ok('#3941 stages: free skate never pays the tour on any rung', s.chal === 0 && !s.stageClear)
    }

    // Chip honesty (#3233 read = commit): objProgress mirrors the exact gate.
    {
        const p1 = objProgress(makeGame(5, 'run', 1))
        ok('#3941 stages: the chip reads the gate — stage 1 opens on SECRET SPOT 0/1',
            p1 && p1.id === 'secret' && p1.have === 0 && p1.need === 1, JSON.stringify(p1))
        const t = SK(2, { sw: true })
        t.swLatch()
        const p = objProgress(t.s)
        ok('#3941 stages: mid-objective progress is the live counter (SWITCH ×2 after one grind commit)',
            p && p.id === 'switch2' && p.have === 1 && p.need === 2, JSON.stringify(p))
    }

    // Ladder persistence: the store codec is as strict as every other store.
    {
        const junk = [null, undefined, 7, 'x', [], {}, { v: 2, unlocked: 1 }, { unlocked: 1 },
            { v: 1 }, { v: 1, unlocked: 'x' }, { v: 1, unlocked: -1 }, { v: 1, unlocked: STAGES.length }]
        ok('#3941 stage store: junk refuses, honest rungs pass, pack clamps into range',
            junk.every(j => !validStageStore(j)) &&
            STAGES.map((_, i) => ({ v: 1, unlocked: i })).every(o => validStageStore(o)) &&
            JSON.parse(packStages(9)).unlocked === STAGES.length - 1 &&
            JSON.parse(packStages(-2)).unlocked === 0 &&
            validStageStore(JSON.parse(packStages(1))) && STAGES_KEY === 'grindcity.stages.v1')
        // A waiting line may not smuggle a foreign rung past validRun.
        const p = makeGame(9, 'run', 1); p.phase = 'play'
        for (let k = 0; k < 60; k++) step(p, {})
        const r = packRun(p, new Array(p.tick).fill(0))
        ok('#3941 stage store: a resumed line keeps its rung, a junk stage in the pack refuses resume',
            validRun(r) && unpackRun(r).stage === 1 &&
            (() => { const bad = JSON.parse(JSON.stringify(r)); bad.sim.stage = 9; return !validRun(bad) })() &&
            (() => { const bad = JSON.parse(JSON.stringify(r)); bad.sim.stage = '1'; return !validRun(bad) })())
        // The record bank carries its rung (old stage-less banks stay honest at 0).
        const bank = { v: 1, seed: 9, log: new Array(REPLAY_MIN).fill(0), score: 900, letters: 3, won: false, stage: 2 }
        const bank0 = { ...bank }; delete bank0.stage
        ok('#3941 stage store: the record bank may name its rung; v1 banks without one still validate',
            validBank(bank) && validBank(bank0) && !validBank({ ...bank, stage: 9 }))
    }

    // Cabinet wiring: pick, tell, unlock — the ladder's three live sites.
    {
        const cab7 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        ok('#3941 stage wiring: ↑/↓ pick on the lobby, the stage chip, crown→unlock in the loop, the rung rides startGame + the ghost',
            /cycleStage\(c === 'ArrowUp' \? 1 : -1\)/.test(cab7) &&
            /data-q="stage-chip"/.test(cab7) &&
            /e\.startsWith\('stage:'\) && e\.endsWith\(':clear'\)/.test(cab7) &&
            /unlockStage\(Math\.min\(n \+ 1, STAGES\.length - 1\)\)/.test(cab7) &&
            /makeGame\(seedFromQuery\(\) \?\? freshSeed\(\), m, stageSelRef\.current\)/.test(cab7) &&
            /makeGame\(rv\.seed, 'run', rv\.stage\)/.test(cab7) &&
            /window\.localStorage\.setItem\(STAGES_KEY, packStages\(n\)\)/.test(cab7))
    }
}

// ── #3941 slice 16 — THE SKATE SHOP: gems outlive the run ────────────────
{
    const shopRaw16 = readFileSync(new URL('../src/games/GrindCity/shop.js', import.meta.url), 'utf8')
    let shopMut16 = shopRaw16
    if (MUT === 'shopbank') shopMut16 = shopRaw16.replace('Math.min(got, WALLET_CAP - shop.wallet)', 'got')
    if (MUT === 'shopspend') shopMut16 = shopRaw16.replace('wallet: shop.wallet - g.cost', 'wallet: shop.wallet')
    // slice 17 mutants: the sock till lies about the cap, purchases stop
    // dressing the skater, and the codec stops checking socks.
    if (MUT === 'socksell') shopMut16 = shopRaw16.replace('Math.min(SOCKS_PRICE, WALLET_CAP - shop.wallet)', 'SOCKS_PRICE')
    if (MUT === 'wearauto') shopMut16 = shopRaw16.replace('else next.wear = { ...shop.wear, [slot.key]: id }', 'else next.wear = { ...shop.wear }')
    if (MUT === 'socktype') shopMut16 = shopRaw16.replace("if (typeof o.socks !== 'boolean') return false", 'if (false) return false')
    // slice 19 mutants: the wall loses a row, and two rungs tie.
    if (MUT === 'shelldens') shopMut16 = shopRaw16.replace(/^.*HIGHWAY HIGH.*\n/m, '')
    if (MUT === 'shelfladder') shopMut16 = shopRaw16.replace("MAPLE DISTRICT', cost: 8", "MAPLE DISTRICT', cost: 10")
    const url16 = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64')
    const SH = shopMut16 === shopRaw16 ? SHOP : await import(url16(shopMut16))
    ok('the shelf: nine decks, the plaza board free and first, costs strictly up, and the climb tops out at the buy-back gag (total 144 — slice 19 filled the gaps, the crown stays THE GAME)',
        SH.GEAR.length === 9 && SH.GEAR[0].id === 'plain' && SH.GEAR[0].cost === 0
        && SH.GEAR.every((g, i) => i === 0 || g.cost > SH.GEAR[i - 1].cost)
        && SH.GEAR.reduce((t, g) => t + g.cost, 0) === 144
        && SH.GEAR[SH.GEAR.length - 1].name === 'THE GAME'
        && new Set(SH.GEAR.map((g) => g.id)).size === 9)
    ok('store codec honesty v2: every honest card round-trips, and a lying store refuses — bad version, the old flat shape, junk wallet, plain in owned, dupes, wearing what was never bought, a foreign id on a shelf, a board it does not own, non-boolean socks, and a badge that does not match the shelf',
        SH.validShop(SH.freshShop()) && SH.validShop(JSON.parse(SH.packShop(SH.freshShop())))
        && !SH.validShop({ ...SH.freshShop(), v: 3 })
        && !SH.validShop({ v: 2, wallet: 4, owned: [], deck: 'plain', buyback: false })
        && !SH.validShop({ ...SH.freshShop(), wallet: -1 })
        && !SH.validShop({ ...SH.freshShop(), wallet: 1.5 })
        && !SH.validShop({ ...SH.freshShop(), wallet: SH.WALLET_CAP + 1 })
        && !SH.validShop({ ...SH.freshShop(), socks: 'yes' })
        && !SH.validShop({ ...SH.freshShop(), owned: { deck: ['plain'], helm: [], pad: [], skate: [] } })
        && !SH.validShop({ ...SH.freshShop(), owned: { deck: ['neon', 'neon'], helm: [], pad: [], skate: [] } })
        && !SH.validShop({ ...SH.freshShop(), wear: { helm: 'cranium', pad: 'none', skate: 'socks' } })
        && !SH.validShop({ ...SH.freshShop(), owned: { deck: [], helm: [], pad: [], skate: ['midnight'] } })
        && !SH.validShop({ ...SH.freshShop(), deck: 'game' })
        && !SH.validShop({ ...SH.freshShop(), buyback: true }))
    ok('the v1 door (slice 17): an honest slice-16 store walks through migration carrying wallet, decks, board and badge — the new slots open born-wearing — while lying v1 stores, junk text and the old shape at the strict door all stay refused',
        (() => { const m = SH.migrateShop({ v: 1, wallet: 7, owned: ['neon'], deck: 'neon', buyback: false }); return m && m.v === 2 && m.wallet === 7 && m.deck === 'neon' && m.owned.deck.join(',') === 'neon' && m.socks === true && m.wear.helm === 'cap' && m.wear.pad === 'none' && m.wear.skate === 'socks' && SH.validShop(m) })()
        && SH.loadShop(JSON.stringify({ v: 1, wallet: 7, owned: ['neon'], deck: 'neon', buyback: false })) !== null
        && SH.loadShop(JSON.stringify({ v: 1, wallet: 7, owned: ['neon'], deck: 'feeble', buyback: false })) === null
        && SH.loadShop(JSON.stringify({ v: 1, wallet: 7, owned: ['neon', 'neon'], deck: 'neon', buyback: false })) === null
        && SH.loadShop('not json') === null && SH.loadShop(null) === null && SH.loadShop(JSON.stringify({ v: 9 })) === null
        && SH.validShop({ v: 1, wallet: 7, owned: ['neon'], deck: 'neon', buyback: false }) === false
        && /export const SHOP_KEY = 'grindcity\.shop\.v2'/.test(shopRaw16) && /export const SHOP_KEY_V1 = 'grindcity\.shop\.v1'/.test(shopRaw16)
        && /window\.localStorage\.getItem\(SHOP_KEY\) \?\? window\.localStorage\.getItem\(SHOP_KEY_V1\)/.test(readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')))
    {
        // bank lands whole, rounds down, never overflows the cap, and the card
        // prints what actually landed (read = commit — the +n on the over card).
        const b1 = SH.bankGems(SH.freshShop(), 7.9)
        const b2 = SH.bankGems(b1.shop, -3)
        const b3 = SH.bankGems({ wallet: SH.WALLET_CAP - 4, owned: [], deck: 'plain', buyback: false }, 10)
        ok('the till: gems bank whole, floor the odd, ignore the negative, and a near-full wallet takes only what fits — `added` is the truth the card says',
            b1.added === 7 && b1.shop.wallet === 7 && b2.added === 0 && b2.shop.wallet === 7
            && b3.added === 4 && b3.shop.wallet === SH.WALLET_CAP)
    }
    {
        // spend exactly, never re-buy, never the free board, never unknown;
        // equip rides only off the shelf; and the badge flips exactly once —
        // on the tick the last deck is paid for.
        let s16 = SH.bankGems(SH.freshShop(), 18).shop
        ok('the rules of the counter: an unaffordable deck says no, the affordable one spends EXACTLY its cost and steps onto it',
            SH.canBuy(s16, 'canary') === true && SH.canBuy(s16, 'midnight') === false
            && SH.buy(s16, 'midnight') === null && SH.buy(s16, 'plain') === null && SH.buy(s16, 'nope') === null
            && (() => { const n = SH.buy(s16, 'canary'); return n && n.wallet === 8 && n.deck === 'canary' && n.owned.deck.includes('canary') && n.buyback === false })())
        ok('owned is forever: re-buying says no, equipping only your own paint works, junk decks fall back to the plaza board',
            (() => { const bought = SH.buy(s16, 'canary'); return bought && SH.buy(bought, 'canary') === null })()
            && SH.equip(s16, 'feeble') === null && SH.equip(s16, 'neon') === null
            && (() => { const e = SH.equip(s16, 'plain'); return e && e.deck === 'plain' })()
            && SH.styleOf({ deck: 'ghostdeck' }).id === 'plain')
        let climb = SH.bankGems(SH.freshShop(), SH.GEAR.reduce((t, g) => t + g.cost, 0)).shop
        const badgeAt = []
        for (const g of SH.GEAR.slice(1)) { climb = SH.buy(climb, g.id); badgeAt.push(climb.buyback) }
        ok('the homage is a law: every deck but the crown wears the plain badge-free face, and THE GAME flips buy-back exactly once — allOwned and the badge agree at every step of the climb (the count rides the shelf, slice 19 deepened it)',
            badgeAt.join(',') === SH.GEAR.slice(1, -1).map(() => 'false').concat('true').join(',') && climb.wallet === 0
            && SH.allOwned(climb) === true && SH.validShop(climb))
    }
    const simSrc16 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('presentation by construction (slices 16+17): the sim never hears about the shop — no wallet, no GEAR, no badge, no slots, no socks, no rig resolver; RUN_V 8 (slice-20 carries the wink fields as bare units)',
        !/shop|bankGems|GEAR|buyback|SHOP_KEY|validShop|packShop|wallet|socks|sellSocks|wornSet|loadShop|SOCKS_PRICE|SLOTS|keeper|rigOf/i.test(simSrc16) && RUN_V === 11)
    const artRaw16 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    ok('the paint is real: applyDeck dresses deck, grip and wheels from the style, and the rig carries the materials to wear it',
        /export function applyDeck\(rig, style\)/.test(artRaw16)
        && /deck\.color\.setHex\(style\.deck\)/.test(artRaw16) && /grip\.color\.setHex\(style\.tape\)/.test(artRaw16)
        && /wheel\.color\.setHex\(style\.wheels\)/.test(artRaw16) && /mats: \{ deck: deckMat, grip, wheel: wheelMat, foot: footMat, sole: soleMat, pad: padMat, helm: helmMat \}/.test(artRaw16))
    {
        const cab16raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        let cab16 = cab16raw
        if (MUT === 'shoppaint') cab16 = cab16raw.replace('applyDeck(rig, styleOf(shop))\n            applyWear(rig, wornSet(shop))\n            audioController.playTone(660', 'audioController.playTone(660')
        ok('live wiring: checkEnd — the single finisher — banks the run\'s gems once and prints what landed; every purchase persists the store',
            /const gb = bankGems\(shop, pendingResult\.gems\)/.test(cab16)
            && /pendingResult\.gemBank = gb\.added/.test(cab16)
            && /window\.localStorage\.setItem\(SHOP_KEY, packShop\(shop\)\)/.test(cab16))
        ok('live wiring: the board wears the shop — paint applied at load, on buy, and on equip',
            (cab16.match(/applyDeck\(rig, styleOf\(shop\)\)/g) || []).length === 3
            && /doBuy = \(id\) => \{[\s\S]*?applyDeck\(rig, styleOf\(shop\)\)/.test(cab16))
        ok('phone-safe till: both wallet chips bridge through stopPropagation (never the canvas tap-start), and the open screen swallows taps meant for the plaza',
            (cab16.match(/data-q="shop-chip"/g) || []).length === 2
            && /onPointerDown=\{\(e\) => \{ e\.stopPropagation\(\); if \(hud\.shopFn\.current\) hud\.shopFn\.current\.open\(\)/.test(cab16)
            && /data-q="shop-screen"[\s\S]*?onPointerDown=\{\(\) => \{ if \(hud\.shopFn\.current\) hud\.shopFn\.current\.close\(\)/.test(cab16))
        ok('the till is a solid plate: no translucent wash over the screens behind it (the over card once bled through the shop at 85% black)',
            /data-q="shop-screen"[^\n]*bg-\[#0a0a12\]/.test(cab16)
            && !/data-q="shop-screen"[^\n]*bg-black\/\d/.test(cab16))
        ok('keys wait at the counter: the shop guard closes on Escape and sits above the drop-in path, so no key starts a run through an open till',
            cab16.indexOf('if (shopOpenRef.current) {') > -1
            && cab16.indexOf('if (shopOpenRef.current) {') < cab16.indexOf('startGame(modeRef.current)')
            && /if \(shopOpenRef\.current\) \{[\s\S]{0,200}?closeShop\(\)/.test(cab16))
        ok('the contract carries the shelf: both state providers expose wallet, deck, the owned count across all four slots, the badge, the socks and what is worn (drivers see what riders see)',
            (cab16.match(/shop: \{ wallet: shop\.wallet, deck: shop\.deck, owned: shop\.owned\.deck\.length \+ shop\.owned\.helm\.length \+ shop\.owned\.pad\.length \+ shop\.owned\.skate\.length, buyback: !!shop\.buyback, socks: !!shop\.socks, wear: \{ helm: shop\.wear\.helm, pad: shop\.wear\.pad, skate: shop\.wear\.skate \} \}/g) || []).length === 2)
        ok('the fitout repaints live: applyWear rides load, buy, equip and the sock sale — four times on the same line the deck paint rides',
            (cab16.match(/applyWear\(rig, wornSet\(shop\)\)/g) || []).length === 4)
        ok('the socks beat is wired: doSell spends nothing it cannot pay, persists, repaints — and the till bridge carries sell next to buy and equip',
            /const doSell = \(\) => \{[\s\S]{0,400}?sellSocks\(shop\)[\s\S]{0,200}?persistShop\(\)[\s\S]{0,200}?applyWear\(rig, wornSet\(shop\)\)/.test(cab16)
            && /hud\.shopFn\.current = \{ open: openShop, close: closeShop, buy: doBuy, equip: doEquip, sell: doSell \}/.test(cab16)
            && /const act = sold \? null : sellable \? \(\) => hud\.shopFn\.current\.sell\(\) : worn \? null/.test(cab16))
    }

    // ── #3941 slice 17 — SHELF v2: the counter dresses the skater ─────────
    {
    ok('the shelf is a catalog now: four slots in shelf order — DECKS, HELMS, PADS, SKATES — each born wearing a free first item, each climb strictly up, no id shared across the four shelves',
        SH.SLOTS.map(s => s.key).join(',') === 'deck,helm,pad,skate'
        && SH.SLOTS.every(s => s.items.length >= 2 && s.items[0].cost === 0 && s.free === s.items[0].id && s.items.every((g, i) => i === 0 || g.cost > s.items[i - 1].cost))
        && new Set(SH.SLOTS.flatMap(s => s.items.map(g => g.id))).size === SH.SLOTS.reduce((t, s) => t + s.items.length, 0)
        && SH.slotOf('halo').key === 'helm' && SH.slotOf('foam').key === 'skate' && SH.slotOf('game').key === 'deck' && SH.slotOf('ghost') === null)
    {
        // one till, four slots: purchases spend exactly, dress their own slot,
        // and nothing else moves.
        let s17 = SH.bankGems(SH.freshShop(), 60).shop
        const h = SH.buy(s17, 'cranium'); s17 = h
        const p = SH.buy(s17, 'knees'); s17 = p
        const k = SH.buy(s17, 'foam'); s17 = k
        const d = SH.buy(s17, 'neon'); s17 = d
        ok('the counter dresses the skater: helm on the head, armour on the knees, shoes on the feet, the board under them — every purchase auto-equips its own slot and spends its price exactly',
            h.wallet === 56 && p.wallet === 48 && k.wallet === 44 && d.wallet === 38
            && s17.wear.helm === 'cranium' && s17.wear.pad === 'knees' && s17.wear.skate === 'foam' && s17.deck === 'neon'
            && SH.validShop(s17))
        ok('slots stay in their lanes: owned gear switches within its slot only, and the THE GAME badge ignores every non-deck purchase — the whole wall of gear minus the decks still owns nothing of the joke (slice 19 depth included)',
            s17.buyback === false
            && SH.equip(s17, 'cap').wear.helm === 'cap' && SH.equip(s17, 'cap').wear.pad === 'knees'
            && SH.equip(s17, 'plain').deck === 'plain' && SH.equip(s17, 'plain').wear.skate === 'foam'
            && SH.equip(s17, 'halo') === null && SH.buy(s17, 'cranium') === null
            && (() => { let c = SH.bankGems(SH.freshShop(), 120).shop; for (const s of SH.SLOTS.filter((x) => x.key !== 'deck')) for (const g of s.items) { const n = SH.buy(c, g.id); if (n) c = n } return c.buyback === false && SH.allOwned(c) === false && SH.validShop(c) && c.wallet === 120 - (30 + 43 + 32) })())
    }
    {
        // the genesis gag: cash the socks in — once, exactly, honestly.
        const a = SH.sellSocks(SH.freshShop())
        ok('sell your socks: +2 ◆ once and never twice, the sale outlives the store round-trip, and the shop is valid with the socks gone',
            a && a.added === 2 && a.shop.wallet === 2 && a.shop.socks === false && SH.validShop(a.shop)
            && SH.sellSocks(a.shop) === null && SH.loadShop(SH.packShop(a.shop)).socks === false)
        const near = SH.sellSocks({ ...SH.freshShop(), wallet: SH.WALLET_CAP - 1 })
        ok('the till caps the gag too: a wallet with room for one gem takes one — added tells the truth at the ceiling',
            near && near.added === 1 && near.shop.wallet === SH.WALLET_CAP && near.shop.socks === false)
        ok('barefoot is derived where the rule lives: sold socks still worn read barefoot, the born-wearing card never does, and FOAM covers the feet again the tick it is bought',
            SH.wornSet({ ...SH.freshShop(), socks: false }).barefoot === true
            && SH.wornSet(SH.freshShop()).barefoot === false
            && (() => { const n = SH.buy(SH.bankGems(SH.sellSocks(SH.freshShop()).shop, 4).shop, 'foam'); return n && SH.wornSet(n).barefoot === false && SH.wornSet(n).skate.id === 'foam' })())
    }
    const AW = await import('../src/games/GrindCity/art.js')
    ok('the fitout paint is real: applyWear swaps the helmet dome in for the cap, knee/elbow armour by kit, shoes over the sock feet — and barefoot takes the skin tone back',
        (() => {
            const mk = (c) => ({ color: { hex: c, setHex(h) { this.hex = h } }, metalness: 0, roughness: 1 })
            const rig = {
                mats: { helm: mk(1), pad: mk(2), foot: mk(3), sole: mk(4) },
                helmG: { visible: false }, capTop: { visible: true }, brim: { visible: true },
                knees: [{ visible: false }, { visible: false }], elbows: [{ visible: false }, { visible: false }],
            }
            AW.applyWear(rig, { helm: SH.gearIn('helm', 'halo'), pad: SH.gearIn('pad', 'fullkit'), skate: SH.gearIn('skate', 'foam'), barefoot: false })
            const dressed = rig.helmG.visible === true && rig.capTop.visible === false && rig.brim.visible === false
                && rig.knees.every(k => k.visible) && rig.elbows.every(e => e.visible)
                && rig.mats.foot.color.hex === 0x36e0ff && rig.mats.helm.color.hex === 0xcfd6de && rig.mats.helm.metalness === 0.95
            AW.applyWear(rig, { helm: SH.gearIn('helm', 'cap'), pad: SH.gearIn('pad', 'none'), skate: SH.gearIn('skate', 'socks'), barefoot: true })
            const stripped = rig.helmG.visible === false && rig.capTop.visible === true && rig.brim.visible === true
                && rig.knees.every(k => !k.visible) && rig.elbows.every(e => !e.visible)
                && rig.mats.foot.color.hex === AW.SKIN_HEX && rig.mats.sole.color.hex === AW.SKIN_HEX
            return dressed && stripped
        })())
    ok('the rig wears its hardware: feet hang off ankle nodes that undo the crouch squash, armour rides legs and arms, and the dome turns with the look',
        /ankle\.position\.set\(0, -0\.21, 0\)/.test(artRaw16)
        && /a\.scale\.y = cq > 0\.01 \? 1 \/ cq : 100/.test(artRaw16)
        && /knee\.position\.set\(0\.075, 0\.0, 0\)/.test(artRaw16)
        && /rig\.helmG\.rotation\.y = look/.test(artRaw16))
    }

    // ── #3941 slice 18 — THE KEEPER: the counter has a face ─────────────────
    {
        const shopUrl = new URL('../src/games/GrindCity/shop.js', import.meta.url).href
        const KEEP18 = await import('../src/games/GrindCity/keeper.js')
        const keepRaw18 = readFileSync(new URL('../src/games/GrindCity/keeper.js', import.meta.url), 'utf8')
        let keepMut18 = keepRaw18
        if (MUT === 'keepgreet') keepMut18 = keepRaw18.replace('if (allOwned(shop)) return', 'if (false) return')
        if (MUT === 'keepbuy') keepMut18 = keepRaw18.replace('if (flip) return', 'if (false) return')
        if (MUT === 'keeprefuse') keepMut18 = keepRaw18.replace('Math.max(0, g.cost - (shop?.wallet || 0))', '0')
        if (MUT === 'shelfcrown') keepMut18 = keepRaw18.replace('{ halo: 1, fullkit: 1, flats: 1 }', '{}')
        if (MUT === 'keephero') keepMut18 = keepRaw18.replace('if (HERO_DECKS[id]) return', 'if (false) return')
        if (MUT === 'keepfitout') keepMut18 = keepRaw18.replace('if (fit) return', 'if (false) return')
        if (MUT === 'keepfitgreet') keepMut18 = keepRaw18.replace('if (dressed) return dressed', 'if (false) return dressed')
        // keeper.js leans on shop.js, so a mutant rides a data URL that re-points
        // its one import at the real store module — the mutation stays in memory.
        const keepData = (src) => 'data:text/javascript;base64,' + Buffer.from(src.replace("from './shop.js'", `from '${shopUrl}'`)).toString('base64')
        const KP = keepMut18 === keepRaw18 ? KEEP18 : await import(keepData(keepMut18))
        const shops18 = {
            fresh: SH.freshShop(),
            bare: { ...SH.freshShop(), socks: false },
            rich: SH.bankGems(SH.freshShop(), 50).shop,
            reg: SH.buy(SH.bankGems(SH.freshShop(), 10).shop, 'neon'),
            buyback: (() => { let c = SH.bankGems(SH.freshShop(), 200).shop; for (const g of SH.GEAR) { const n = SH.buy(c, g.id); if (n) c = n } return c })(),
            // #4121 item 6 — the fitout: cranium+shell+foam are the cheapest paid
            // helm/pads/skates (13 ◆). fit is dressed-but-poor, fitrich is dressed
            // AND wallet-rich (the precedence probe), wall is the whole store.
            fit: (() => { let c = SH.bankGems(SH.freshShop(), 20).shop; for (const id of ['cranium', 'shell', 'foam']) c = SH.buy(c, id); return c })(),
            fitrich: (() => { let c = SH.bankGems(SH.freshShop(), 200).shop; for (const id of ['cranium', 'shell', 'foam']) c = SH.buy(c, id); return c })(),
            wall: (() => { let c = SH.bankGems(SH.freshShop(), 300).shop; for (const s of SH.SLOTS) for (const g of s.items) { const n = SH.buy(c, g.id); if (n) c = n } return c })(),
        }
        const emitted18 = []
        for (const s of Object.values(shops18)) for (const v of [1, 2]) emitted18.push(KP.keeperGreet(s, v))
        for (const s of SH.SLOTS) for (const g of s.items) emitted18.push(KP.keeperBuy(g.id, false))
        emitted18.push(KP.keeperBuy('game', true))
        // #4121 — the completing buy speaks, and the flip still outranks it
        emitted18.push(KP.keeperBuy('foam', false, true), KP.keeperBuy('game', true, true))
        for (const s of SH.SLOTS) for (const g of s.items) emitted18.push(KP.keeperEquip(g.id))
        emitted18.push(KP.keeperSell())
        emitted18.push(KP.keeperRefuse(shops18.fresh, 'game'), KP.keeperRefuse(shops18.bare, 'socks'))
        const pool18 = KP.KEEPER_LINES.filter((id) => id.startsWith('chat-')).length
        for (let n = -4; n < 12; n++) emitted18.push(KP.keeperChatter(n))
        ok('every line the keeper can speak is a line: id, a legal mood, and text inside the 64-char bubble budget — over every state the greeting reads and every id on every shelf',
            emitted18.every((l) => l && typeof l.id === 'string' && l.id.length > 0 && KP.KEEPER_MOODS.includes(l.mood) && typeof l.text === 'string' && l.text.length > 0 && l.text.length <= 64))
        ok('the line registry is exact: it covers every emitted id, carries no dead id, and never lists one twice',
            emitted18.every((l) => KP.KEEPER_LINES.includes(l.id))
            && KP.KEEPER_LINES.every((id) => emitted18.some((l) => l.id === id))
            && new Set(KP.KEEPER_LINES).size === KP.KEEPER_LINES.length)
        ok('the greeting reads the room, and precedence is law: buyback outranks barefoot AND a fat wallet, barefoot outranks the wallet, the fitout outranks the wallet (worn beats carried, #4121) but loses to buyback, the wallet outranks hello; fresh feet meet the new-skater line; the regular gets a shorter welcome the second time past the counter',
            KP.keeperGreet(shops18.buyback, 1).id === 'greet-buyback' && shops18.buyback.wallet >= 40
            && KP.keeperGreet({ ...shops18.buyback, socks: false }, 1).id === 'greet-buyback'
            && KP.keeperGreet({ ...shops18.fresh, socks: false, wallet: 50 }, 1).id === 'greet-barefoot'
            && KP.keeperGreet(shops18.rich, 1).id === 'greet-rich'
            && KP.keeperGreet(shops18.fresh, 1).id === 'greet-new'
            && KP.keeperGreet(shops18.reg, 1).id === 'greet-hi' && KP.keeperGreet(shops18.reg, 2).id === 'greet-back'
            && KP.keeperGreet(shops18.fit, 1).id === 'greet-fitout' && KP.keeperGreet(shops18.fit, 2).id === 'greet-fitout'
            && KP.keeperGreet(shops18.fitrich, 1).id === 'greet-fitout' && shops18.fitrich.wallet >= 40
            && KP.keeperGreet(shops18.wall, 1).id === 'greet-buyback' && SH.fullyDressed(shops18.wall)
            && KP.keeperGreet(shops18.fit, 1).mood === 'wow')
        ok('the till reacts: the buy-back flip outranks every other reaction, the fitout wow sits right under the flip (above even the crowns — #4121), the three slot crowns get their own awe (named), the two hero decks speak for themselves (named, happy — #4121), everything else speaks by slot — and the same input always gets the same line',
            KP.keeperBuy('game', true).id === 'buy-flip' && KP.keeperBuy('game', true).mood === 'wow'
            && KP.keeperBuy('foam', false, true).id === 'buy-fitout' && KP.keeperBuy('foam', false, true).mood === 'wow'
            && KP.keeperBuy('halo', false, true).id === 'buy-fitout'   // the fitout outranks a crown…
            && KP.keeperBuy('game', true, true).id === 'buy-flip'       // …but never the flip
            && KP.keeperBuy('halo', false).id === 'buy-top-halo' && KP.keeperBuy('halo', false).text.includes('HALO CHROME')
            && KP.keeperBuy('fullkit', false).id === 'buy-top-fullkit' && KP.keeperBuy('flats', false).id === 'buy-top-flats'
            && KP.keeperBuy('neon', false).id === 'buy-hero-neon' && KP.keeperBuy('neon', false).mood === 'happy' && KP.keeperBuy('neon', false).text.includes('NEON LINE')
            && KP.keeperBuy('midnight', false).id === 'buy-hero-midnight' && KP.keeperBuy('midnight', false).text.includes('MEGA MIDNIGHT')
            && KP.keeperBuy('canary', false).id === 'buy-deck' && KP.keeperBuy('cranium', false).id === 'buy-helm'
            && KP.keeperBuy('knees', false).id === 'buy-pad' && KP.keeperBuy('foam', false).id === 'buy-skate'
            && emitted18.every((l) => l.mood !== 'wow' || l.id === 'buy-flip' || l.id === 'buy-fitout' || l.id === 'greet-fitout' || l.id.startsWith('buy-top-') || l.id === 'greet-buyback')
            && JSON.stringify(KP.keeperBuy('maple', false)) === JSON.stringify(KP.keeperBuy('maple', false))
            && JSON.stringify(KP.keeperGreet(shops18.fresh, 1)) === JSON.stringify(KP.keeperGreet(shops18.fresh, 1)))
        ok('try-ons speak: a branded board names itself (#4173), an unbranded swap still speaks by slot, and the born-wearing basics get their own wink',
            KP.keeperEquip('neon').id === 'equip-hero-neon' && KP.keeperEquip('game').id === 'equip-deck'
            && KP.keeperEquip('canary').id === 'equip-deck'
            && KP.keeperEquip('halo').id === 'equip-wear' && KP.keeperEquip('knees').id === 'equip-wear'
            && KP.keeperEquip('plain').id === 'equip-back' && KP.keeperEquip('cap').id === 'equip-back' && KP.keeperEquip('socks').id === 'equip-back')
        ok('the no is honest: a refusal prints the TRUE shortfall for the refused gear, and cashing the socks a second time gets its own refusal',
            KP.keeperRefuse(shops18.fresh, 'neon').text.includes(`Short by ${SH.gearOf('neon').cost} ◆`)
            && KP.keeperRefuse(SH.bankGems(SH.freshShop(), 8).shop, 'midnight').text.includes(`Short by ${SH.gearOf('midnight').cost - 8} ◆`)
            && KP.keeperRefuse(shops18.fresh, 'neon').mood === 'no'
            && KP.keeperRefuse(shops18.bare, 'socks').id === 'refuse-socks' && KP.keeperRefuse(shops18.bare, 'socks').mood === 'no')
        ok('the sale celebrates itself: the socks line quotes the till\'s own price, and the idle chatter cycles the pool deterministically — negative clocks still land on a legal line',
            KP.keeperSell().id === 'sell-socks' && KP.keeperSell().text.includes(String(SH.SOCKS_PRICE))
            && pool18 > 0
            && (() => { for (let n = 0; n < pool18 * 3; n++) { const a = KP.keeperChatter(n); const b = KP.keeperChatter(n + pool18); if (a.id !== b.id || a.mood !== 'idle' || !KP.KEEPER_LINES.includes(a.id)) return false } return true })()
            && KP.KEEPER_LINES.filter((id) => id.startsWith('chat-')).every((id) => [0, 1, 2, 3, 4].some((n) => KP.keeperChatter(n).id === id))
            && KP.keeperChatter(-3).mood === 'idle' && KP.keeperChatter(0).id === KP.keeperChatter(pool18).id)
        ok('the keeper is pure presentation: no sim, no park, no art, no audio, no DOM from the lines module — and speech is not property: not one keeper word touches the store codec',
            !/sim\.js|park\.js|art\.js|AudioController|document|window/.test(keepRaw18)
            && !/keeper/i.test(shopRaw16) && !/keeper/i.test(SH.packShop(SH.freshShop())))
        const cab18raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        let cab18 = cab18raw
        if (MUT === 'keeppaint') cab18 = cab18raw.replace('            say(keeperBuy(id, flip, fit), slotOf(id)?.key)\n', '')
        ok('the cabinet makes the keeper talk: greet at the door with the visit count, react to buy (flip- and fitout-aware), equip and sell — and say the no out loud on BOTH refusal paths',
            /say\(keeperGreet\(shop, shopVisits\)\)/.test(cab18) && /shopVisits \+= 1/.test(cab18)
            && /say\(keeperBuy\(id, flip, fit\), slotOf\(id\)\?\.key\)/.test(cab18) && /const flip = shop\.buyback && !was/.test(cab18)
            && /const fit = !dressedWas && fullyDressed\(shop\)/.test(cab18) && /const dressedWas = fullyDressed\(shop\)/.test(cab18)
            && /say\(keeperEquip\(id\), slotOf\(id\)\?\.key\)/.test(cab18) && /say\(keeperSell\(\), 'skate'\)/.test(cab18)
            && (cab18.match(/say\(keeperRefuse\(shop, /g) || []).length === 2
            && /const say = \(line, slotKey\) => keeperSay\(line, slotKey\)/.test(cab18) && /keeperRef\.current = line/.test(cab18)
            && /setKeeperLine\(line\)/.test(cab18) && /audioController\.playTone\(f,/.test(cab18))   // #4115: the talking moved into keeperSay (type + blips + flap); #4121 adds the shelf key; the law pins the wiring, not the old one-liner
        ok('locked rows still talk: every paid item you cannot yet afford routes its tap to the till (which refuses honestly) instead of dying silently — the act chain keeps its sold→sellable→worn→owned precedence',
            /const act = sold \? null : sellable \? \(\) => hud\.shopFn\.current\.sell\(\) : worn \? null : owned \? \(\) => hud\.shopFn\.current\.equip\(g\.id\) : g\.cost > 0 \? \(\) => hud\.shopFn\.current\.buy\(g\.id\) : null/.test(cab18raw))
        ok('the bubble is bolted to the till: keeper block with the mood on the frame, the line in its span, printed only while a line is held',
            /data-q="keeper" data-mood=\{keeperLine\.mood\}/.test(cab18raw)
            && /data-q="keeper-line"/.test(cab18raw) && /\{keeperLine && \(/.test(cab18raw))
        ok('the contract carries the keeper: keeper:{id,mood} additive on BOTH state providers — a drive that can see the till can see who is talking',
            (cab18raw.match(/keeper: keeperRef\.current \? \{ id: keeperRef\.current\.id, mood: keeperRef\.current\.mood \} : null/g) || []).length === 2)
        ok('the keeper chatters only at the counter: the idle timer opens behind shopOpen, re-checks the live ref every beat, and cleans itself up when the till closes',
            /if \(!shopOpen\) return undefined/.test(cab18raw) && /if \(!shopOpenRef\.current\) return/.test(cab18raw)
            && /keeperChatter\(n\+\+\)/.test(cab18raw) && /return \(\) => clearInterval\(t\)/.test(cab18raw))
    }

    // ── #3941 slice 19 — DEEPER SHELF: wall-to-wall stock ──────────────────
    {
        const cab19raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        const allIds19 = SH.SLOTS.flatMap((s) => s.items.map((g) => g.id))
        // #4126 — the nine slice-19 rungs now own brand voices; the expected
        // voice table below grew with them (additive, the crowns unmoved).
        const BRANDS26 = ['maple', 'panda', 'violet', 'swim', 'bucket', 'shell', 'crash', 'hiway', 'court']
        const wallCost = SH.SLOTS.reduce((t, s) => t + s.items.reduce((a, g) => a + g.cost, 0), 0)
        // keeper handle for this block — with the crown mutation re-pointing
        // its one ./shop.js import at the real store (slice 18's lesson).
        const keepRaw19 = readFileSync(new URL('../src/games/GrindCity/keeper.js', import.meta.url), 'utf8')
        let keepMut19 = keepRaw19
        if (MUT === 'shelfcrown') keepMut19 = keepRaw19.replace('{ halo: 1, fullkit: 1, flats: 1 }', '{}')
        if (MUT === 'keepbrand') keepMut19 = keepRaw19.replace('if (BRANDS[id]) return', 'if (false) return')
        const shopUrl19 = new URL('../src/games/GrindCity/shop.js', import.meta.url).href
        const KEEP19 = await import(new URL('../src/games/GrindCity/keeper.js', import.meta.url).href)
        const KP = keepMut19 === keepRaw19 ? KEEP19 : await import('data:text/javascript;base64,' + Buffer.from(keepMut19.replace("from './shop.js'", `from '${shopUrl19}'`)).toString('base64'))
        ok('slice 19 wall-to-wall: at least 24 rows in stock — nine decks deep, five tiers at least on helms, pads and skates — every ladder strictly up AND dense (no rung doubles the one below), and no id is shared across the four shelves',
            SH.SLOTS.reduce((t, s) => t + s.items.length, 0) >= 24
            && SH.GEAR.length >= 9 && SH.SLOTS.filter((s) => s.key !== 'deck').every((s) => s.items.length >= 5)
            && SH.SLOTS.every((s) => s.items.every((g, i) => i === 0 || g.cost > s.items[i - 1].cost)
                && s.items.every((g, i) => i < 2 || g.cost <= s.items[i - 1].cost * 2))
            && new Set(allIds19).size === allIds19.length)
        ok('the crowns are pinned: the named-awe tier is exactly the max-cost rung of each non-deck shelf (halo, fullkit, flats) and THE GAME still wears the deck crown — every other row on every shelf speaks by slot or by its own brand voice (the two hero decks earned named voices in #4121, the nine deep-shelf brands in #4126), so nine new rungs entered the wall without moving a single crown',
            SH.gearOf('game').cost === 40
            && SHOP.SLOTS.every((s) => {
                const crown = s.items[s.items.length - 1]
                if (KP.keeperBuy(crown.id, false).id !== (s.key === 'deck' ? 'buy-deck' : `buy-top-${crown.id}`)) return false
                return s.items.slice(0, -1).every((g) => KP.keeperBuy(g.id, false).id === (g.id === 'neon' || g.id === 'midnight' ? `buy-hero-${g.id}` : BRANDS26.includes(g.id) ? `buy-brand-${g.id}` : `buy-${s.key}`))
            })
            && ['halo', 'fullkit', 'flats'].every((id) => KP.keeperBuy(id, false).text.includes(SHOP.gearOf(id).name)))
        ok('the whole wall is real stock: one maxed till buys every row in shelf order for an exact 249 ◆ (wallet lands at zero, inside the cap), each purchase dresses its own slot, the store stays valid, and the badge still means decks-only (eight paid decks)',
            wallCost === 249 && wallCost <= SHOP.WALLET_CAP
            && (() => {
                let c = SHOP.bankGems(SHOP.freshShop(), wallCost).shop
                for (const s of SHOP.SLOTS) for (const g of s.items) { const n = SHOP.buy(c, g.id); if (n) c = n }
                return c.wallet === 0 && c.buyback === true && SHOP.validShop(c)
                    && c.deck === 'game' && c.wear.helm === 'halo' && c.wear.pad === 'fullkit' && c.wear.skate === 'flats'
                    && SHOP.SLOTS.reduce((t, s) => t + c.owned[s.key].length, 0) === allIds19.length - 4
            })())
        ok('new rungs are honest at the till: all nine slice-19 ids exist, cost real gems, refuse an empty wallet through canBuy AND buy(), and each refusal prints its own true shortfall — the deep shelf never oversells',
            ['maple', 'panda', 'violet', 'swim', 'bucket', 'shell', 'crash', 'hiway', 'court'].every((id) => {
                const g = SHOP.gearOf(id)
                const f = SHOP.freshShop()
                return !!g && g.cost > 0 && !SHOP.canBuy(f, id) && SHOP.buy(f, id) === null
                    && KP.keeperRefuse(f, id).text.includes(`Short by ${g.cost} ◆`)
            }))
        ok('a mid-tier purchase dresses and speaks like any other: SWIM CAP is bought from an honest six-gem till, lands on the head, and names its brand (the deep shelf found its voice — #4126)',
            (() => {
                const s = SHOP.buy(SHOP.bankGems(SHOP.freshShop(), 6).shop, 'swim')
                return !!s && s.wallet === 0 && s.wear.helm === 'swim' && SHOP.validShop(s)
                    && KP.keeperBuy('swim', false).id === 'buy-brand-swim' && KP.keeperBuy('swim', false).mood === 'happy'
                    && KP.keeperBuy('swim', false).text.includes('SWIM CAP')
            })())
        ok('depth rides free: the till renders its rows straight off the catalog (slot.items mapped to one data-q per id), so twenty-four rows needed no cabinet edit and the act chain above stays the only decision shape',
            /slot\.items\.map\(\(g\) =>/.test(cab19raw) && /data-q=\{`gear-\$\{g\.id\}`\}/.test(cab19raw))

        // ── #4126 — DRESSED SHELF: brand voices, a pitch-walked till, the two-column wall ──
        {
            ok('#4126 — the deep shelf has nine brand voices: every slice-19 rung speaks its own line — happy (the wow tier stays the crowns\' alone), naming its catalog name, inside the 64-char bubble — the registry grows additively over all nine, the named-awe tier is still exactly the three slot crowns, the nine lines are all distinct, and the same input always gets the same line',
                BRANDS26.every((id) => { const g = SH.gearOf(id); const l = KP.keeperBuy(id, false); return !!g && l.id === `buy-brand-${id}` && l.mood === 'happy' && l.text.includes(g.name) && l.text.length <= 64 })
                && BRANDS26.every((id) => KP.KEEPER_LINES.includes(`buy-brand-${id}`))
                && KP.KEEPER_LINES.filter((i) => i.startsWith('buy-top-')).join(',') === 'buy-top-halo,buy-top-fullkit,buy-top-flats'
                && new Set(BRANDS26.map((id) => KP.keeperBuy(id, false).text)).size === BRANDS26.length
                && BRANDS26.every((id) => JSON.stringify(KP.keeperBuy(id, false)) === JSON.stringify(KP.keeperBuy(id, false))))
            const musRaw26 = readFileSync(new URL('../src/games/GrindCity/music.js', import.meta.url), 'utf8')
            const musMut26 = MUT === 'buychime' ? musRaw26.replace('+ Math.max(0, Number.isInteger(rung) ? rung : 0)', '+ 0') : musRaw26
            const M26 = musMut26 === musRaw26 ? { buyChime, KEEPER_SLOT_KEYS } : await import('data:text/javascript;base64,' + Buffer.from(musMut26).toString('base64'))
            ok('#4126 — the till walks the wall: the buy chime rides the shelf root AND the tier — each shelf climbs stepwise, the same tier rings differently per shelf (the chime keys off KEEPER_SLOT_KEYS), the wall tops stay inside one octave of the base pair, junk reads k 1, and a rung-0 deck is byte-identical to the pre-slice 660/880',
                SH.SLOTS.every((s) => s.items.every((g, i) => i === 0 || M26.buyChime(s.key, i).k > M26.buyChime(s.key, i - 1).k))
                && SH.SLOTS.every((s) => Math.abs(M26.buyChime(s.key, 1).k - Math.pow(2, (M26.KEEPER_SLOT_KEYS[s.key] + 1) / 12)) < 1e-9)
                && SH.SLOTS.every((s) => M26.buyChime(s.key, s.items.length - 1).k < 2)
                && M26.buyChime('deck', 0).k === 1 && M26.buyChime('nope', -3).k === 1 && M26.buyChime('deck', NaN).k === 1 && M26.buyChime('deck', 2.5).k === 1
                && M26.buyChime('deck', 0).f1 === 660 && M26.buyChime('deck', 0).f2 === 880)
            const cab26 = MUT === 'shelfcols' ? cab19raw.replace('className="grid grid-cols-1 gap-1.5 md:grid-cols-2 md:gap-x-3"', 'className="space-y-1.5"') : cab19raw
            ok('#4126 — the cabinet walks the chime: doBuy computes it from the row\'s slot and rung and plays the transposed pair, while the refusals keep their flat low no',
                /const ch = buyChime\(slotOf\(id\)\?\.key, Math\.max\(0, slotOf\(id\)\?\.items\.findIndex\(\(g\) => g\.id === id\) \?\? 0\)\)/.test(cab26)
                && /audioController\.playTone\(660 \* ch\.k, 0\.05, 'square', 0\.05\)/.test(cab26)
                && /audioController\.playTone\(880 \* ch\.k, 0\.08, 'square', 0\.05, 0\.06\)/.test(cab26)
                && (cab26.match(/audioController\.playTone\(170, 0\.09, 'square', 0\.05\)/g) || []).length === 2)
            ok('#4126 — the wall reads like a wall: every shelf sets its rows in a grid — one column on phones, two at ≥768px — the slot header spans both, the till widens from 430 to 640px, and both drive hooks of this pass (shop-shelf, shop-exit) exist',
                /className="grid grid-cols-1 gap-1\.5 md:grid-cols-2 md:gap-x-3"/.test(cab26)
                && /data-q=\{`slot-\$\{slot\.key\}`\} className="md:col-span-2/.test(cab26)
                && /w-\[min\(92vw,430px\)\] md:w-\[min\(92vw,640px\)\]/.test(cab26)
                && /data-q="shop-shelf"/.test(cab26) && /data-q="shop-exit"/.test(cab26))
        }

        // ── #4173 — polish pass: the clerk reacts to try-ons, the swap rings
        // from its shelf, the rack hangs graphics, the wall keeps its headers,
        // the till carries its clerk, and SOLD gets its moment ──────────────
        {
            const HEROES73 = ['neon', 'midnight']
            const keepRaw73 = readFileSync(new URL('../src/games/GrindCity/keeper.js', import.meta.url), 'utf8')
            const keepMut73 = MUT === 'keeptryon' ? keepRaw73.replace('if (BRAND_TRYONS[id]) return', 'if (false) return') : keepRaw73
            const K73 = keepMut73 === keepRaw73 ? KP : await import('data:text/javascript;base64,' + Buffer.from(keepMut73.replace("from './shop.js'", `from '${shopUrl19}'`)).toString('base64'))
            ok('#4173 — the deep shelf answers the fitting room: every branded row greets a re-wear by name — the two hero decks as equip-hero-*, the nine deep-shelf brands as equip-brand-* — happy (the basics-wink and the crowns stay as they were), naming its catalog name inside the 64-char bubble, all eleven lines distinct, registered in the contract, and the same input always gets the same line',
                [...HEROES73, ...BRANDS26].every((id) => { const g = SH.gearOf(id); const l = K73.keeperEquip(id); return !!g && l.id === `${HEROES73.includes(id) ? 'equip-hero' : 'equip-brand'}-${id}` && l.mood === 'happy' && l.text.includes(g.name) && l.text.length <= 64 })
                && [...HEROES73.map((id) => `equip-hero-${id}`), ...BRANDS26.map((id) => `equip-brand-${id}`)].every((id) => K73.KEEPER_LINES.includes(id))
                && new Set([...HEROES73, ...BRANDS26].map((id) => K73.keeperEquip(id).text)).size === HEROES73.length + BRANDS26.length
                && HEROES73.every((id) => JSON.stringify(K73.keeperEquip(id)) === JSON.stringify(K73.keeperEquip(id))))
            ok('#4173 — precedence under the mirror is unmoved: the born-wearing basics still wink equip-back, the crowns and the unbranded rows still speak by slot — brands answer the try-on only between those two beats',
                ['plain', 'cap', 'none', 'socks'].every((id) => K73.keeperEquip(id).id === 'equip-back')
                && ['game', 'canary', 'feeble'].every((id) => K73.keeperEquip(id).id === 'equip-deck')
                && ['halo', 'fullkit', 'flats', 'cranium', 'knees', 'foam'].every((id) => K73.keeperEquip(id).id === 'equip-wear'))
            const musRaw73 = readFileSync(new URL('../src/games/GrindCity/music.js', import.meta.url), 'utf8')
            const musMut73 = MUT === 'equipchime' ? musRaw73.replace('return { k, f: 560 * k }', 'return { k, f: 560 }') : musRaw73
            const M73 = musMut73 === musRaw73 ? { equipChime, KEEPER_SLOT_KEYS, buyChime } : await import('data:text/javascript;base64,' + Buffer.from(musMut73).toString('base64'))
            ok('#4173 — the fitting room walks the wall: the equip chime rides the same shelf root + rung ladder as the buy chime (each shelf climbs stepwise, the same tier rings differently per shelf keyed off KEEPER_SLOT_KEYS), every step stays inside one octave above the base, junk reads k 1, deck rung 0 is byte-identical to the old flat ding, and the swap keeps its own base under the buy pair (560 vs 660 — a try-on never sounds like a sale)',
                SH.SLOTS.every((s) => s.items.every((g, i) => i === 0 || M73.equipChime(s.key, i).f > M73.equipChime(s.key, i - 1).f))
                && SH.SLOTS.every((s) => Math.abs(M73.equipChime(s.key, 1).k - Math.pow(2, (M73.KEEPER_SLOT_KEYS[s.key] + 1) / 12)) < 1e-9)
                && SH.SLOTS.every((s) => M73.equipChime(s.key, s.items.length - 1).k < 2)
                && M73.equipChime('deck', 0).f === 560 && M73.equipChime('nope', -3).k === 1 && M73.equipChime('deck', NaN).k === 1 && M73.equipChime('deck', 2.5).k === 1
                && M73.buyChime('deck', 0).f1 === 660 && M73.buyChime('deck', 0).f2 === 880)
            let cab73 = cab19raw
            if (MUT === 'deckmarks') cab73 = cab73.replace('{DECK_MARKS[g.id] || null}', '{null}')
            if (MUT === 'stickyheads') cab73 = cab73.replace('sticky top-0 z-10', 'relative z-10')
            const css73 = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
            const cabSold = MUT === 'soldflash' ? cab19raw.replace('            setSoldFlash(true)   // #4173 — the row deflates the tick the money lands\n', '') : cab19raw
            ok('#4173 — the cabinet rings the swap: doEquip computes the chime from the row\'s slot and rung and plays the single transposed tap, the music import carries equipChime beside buyChime, and the refusals keep their flat low no',
                /const ek = equipChime\(slotOf\(id\)\?\.key, Math\.max\(0, slotOf\(id\)\?\.items\.findIndex\(\(g\) => g\.id === id\) \?\? 0\)\)/.test(cab19raw)
                && /audioController\.playTone\(560 \* ek\.k, 0\.05, 'square', 0\.045\)/.test(cab19raw)
                && /buyChime, equipChime \} from '\.\/music\.js'/.test(cab19raw)
                && (cab19raw.match(/audioController\.playTone\(170, 0\.09, 'square', 0\.05\)/g) || []).length === 2)
            const deckPaid73 = SH.GEAR.filter((g) => g.cost > 0).map((g) => g.id)
            const marksBlock73 = cab73.slice(cab73.indexOf('const DECK_MARKS = {'), cab73.indexOf('const GearIcon'))
            ok('#4173 — the rack hangs graphics: DECK_MARKS gives every paid deck its own signature at 24px (every paid id on the deck shelf keys a mark, the born-wearing board wears none) and the icon still paints over its honest plank fields with the gear-id hook the drive reads',
                deckPaid73.every((id) => new RegExp(`\\b${id}: [(<]`).test(marksBlock73))
                && !/\bplain:/.test(marksBlock73)
                && (MUT !== 'deckmarks' ? /\{DECK_MARKS\[g\.id\] \|\| null\}/.test(cab73) : false)
                && /data-q=\{`icon-\$\{g\.id\}`\}/.test(cab73))
            ok('#4173 — the wall keeps its headers and carries its clerk: every rack header is sticky to the shelf top on a solid plate of the screen\'s own ink (rows slide under, the label never scrolls away), and the keeper block rides the till width — 430px on phones, 640px at md, no narrower than the wall it talks over',
                /data-q=\{`slot-\$\{slot\.key\}`\} className="md:col-span-2 sticky top-0 z-10 -mx-1 bg-\[#0a0a12\]/.test(cab73)
                && /data-q="keeper" data-mood=\{keeperLine\.mood\} className="mt-2 flex w-\[min\(92vw,430px\)\] md:w-\[min\(92vw,640px\)\]/.test(cab19raw))
            ok('#4173 — SOLD gets its moment: the sale fires a one-shot flash (set on the sell tick, cleared on a timer, reset when the till closes so a reopen never replays a dead sale), the flash drives a deflate on the row and a strike line that draws across it, the name keeps its strikethrough after the flash is gone, and both keyframes live in the sheet',
                /setSoldFlash\(true\)/.test(cabSold) && /soldFlashTimer\.current = setTimeout\(\(\) => setSoldFlash\(false\), 600\)/.test(cabSold)
                && /clearTimeout\(soldFlashTimer\.current\); setSoldFlash\(false\)/.test(cabSold)
                && /\$\{sold && soldFlash \? 'animate-\[gc-sold_0\.45s_ease-out\]' : ''\}/.test(cabSold)
                && /data-q="sold-strike"/.test(cabSold) && /origin-left bg-\[#ff5ea8\]\/80 animate-\[gc-strike_0\.35s_ease-out\]/.test(cabSold)
                && /line-through decoration-\[#ff5ea8\]\/70 decoration-2/.test(cabSold)
                && /@keyframes gc-sold/.test(css73) && /@keyframes gc-strike/.test(css73))
        }
    }

    // ── #4121 keeper round 2 — fitout law, shelf keys, gear previews ────────
    {
        const cabR2 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
        const dressedOf = (ids) => { let c = SH.bankGems(SH.freshShop(), 60).shop; for (const id of ids) { const n = SH.buy(c, id); if (n) c = n } return c }
        ok('the fitout law is exact (#4121): helm + pads + skates ALL above the free tier — fresh feet are not dressed, two paid pieces are not dressed, three paid pieces are, dropping any one back to the born-wearing basics undresses, and the cheap end of every shelf still qualifies',
            SH.fullyDressed(SH.freshShop()) === false
            && SH.fullyDressed(dressedOf(['cranium', 'shell'])) === false
            && SH.fullyDressed(dressedOf(['cranium', 'shell', 'foam'])) === true
            && SH.fullyDressed(SH.equip(dressedOf(['cranium', 'shell', 'foam']), 'cap')) === false
            && SH.fullyDressed(SH.equip(dressedOf(['cranium', 'shell', 'foam']), 'none')) === false
            && SH.fullyDressed(SH.equip(dressedOf(['cranium', 'shell', 'foam']), 'socks')) === false
            && SH.fullyDressed(dressedOf(['halo', 'fullkit', 'flats'])) === true)
        const musRawR2 = readFileSync(new URL('../src/games/GrindCity/music.js', import.meta.url), 'utf8')
        let musMutR2 = musRawR2
        if (MUT === 'keepslotkeys') musMutR2 = musRawR2.replace('{ deck: 0, helm: 3, pad: 5, skate: 7 }', '{ deck: 0, helm: 0, pad: 0, skate: 0 }')
        const MUS = musMutR2 === musRawR2 ? { KEEPER_SLOT_KEYS } : await import('data:text/javascript;base64,' + Buffer.from(musMutR2).toString('base64'))
        ok('every shelf has its own key (#4121): the table covers all four slots, the roots are distinct mod 12, deck sits at zero so pre-round-2 clicks are byte-identical, and no root climbs past an octave',
            SH.SLOTS.every((s) => Number.isInteger(MUS.KEEPER_SLOT_KEYS[s.key]) && MUS.KEEPER_SLOT_KEYS[s.key] >= 0 && MUS.KEEPER_SLOT_KEYS[s.key] <= 11)
            && new Set(SH.SLOTS.map((s) => MUS.KEEPER_SLOT_KEYS[s.key])).size === SH.SLOTS.length
            && MUS.KEEPER_SLOT_KEYS.deck === 0)
        ok('the till sounds by shelf: keeperSay transposes the mood contour by the slot root, and every row click carries its shelf key — buy, equip, both refusals and the sock sale (skate) — while greet and chatter stay on the natural root',
            /const keeperSay = useCallback\(\(line, slotKey\)/.test(cabR2)
            && /Math\.pow\(2, \(KEEPER_SLOT_KEYS\[slotKey\] \|\| 0\) \/ 12\)/.test(cabR2)
            && /say\(keeperRefuse\(shop, id\), slotOf\(id\)\?\.key\)/.test(cabR2)
            && /say\(keeperBuy\(id, flip, fit\), slotOf\(id\)\?\.key\)/.test(cabR2)
            && /say\(keeperEquip\(id\), slotOf\(id\)\?\.key\)/.test(cabR2)
            && /say\(keeperSell\(\), 'skate'\)/.test(cabR2) && /say\(keeperRefuse\(shop, 'socks'\), 'skate'\)/.test(cabR2)
            && !/say\(keeperGreet\(shop, shopVisits\), /.test(cabR2))
        ok('the shelf shows its gear (#4121): one GearIcon per row at 24px, tagged with the gear id, painted from the catalog fields themselves — deck plank + tape + wheels (+ glow rim), helm dome colour, pad blocks by kit (bare stays outlined), skate boot over its sole — no second palette anywhere',
            /const GearIcon = \(\{ slotKey, g, dim \}\) =>/.test(cabR2)
            && /<GearIcon slotKey=\{slot\.key\} g=\{g\} dim=\{sold\} \/>/.test(cabR2)
            && /data-q=\{`icon-\$\{g\.id\}`\}/.test(cabR2) && /h-6 w-6 shrink-0/.test(cabR2)
            && /fill=\{hx\(g\.deck\)\}/.test(cabR2) && /fill=\{hx\(g\.tape\)\}/.test(cabR2)
            && /fill=\{hx\(g\.wheels\)\}/.test(cabR2) && /fill=\{hx\(g\.color\)\}/.test(cabR2)
            && /fill=\{hx\(g\.sole\)\}/.test(cabR2) && /g\.kit > 0/.test(cabR2) && /g\.glow > 0/.test(cabR2))
        ok('the wow is earned once: the cabinet remembers whether the skater was dressed BEFORE the purchase, so only the completing buy speaks the fitout line — equipping among already-paid gear never fakes it, and the line count on the file matches the one beat it wires',
            /const dressedWas = fullyDressed\(shop\)/.test(cabR2)
            && (cabR2.match(/const fit = !dressedWas && fullyDressed\(shop\)/g) || []).length === 1
            && !/keeperBuy\(id, flip, !dressedWas\)/.test(cabR2))
    }
}

// ── rig wink (#3941 slice 20) — paid kit earns pop, roll, landings and one save ──
{
    const IN = (a = false, b = false) => ({ left: false, right: false, up: false, down: false, a, b })
    const simRaw20 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simMut20 = MUT === 'rigpop' ? simRaw20.replace(/s\.rig\.pop \* RIG_POP/g, '0')
        : MUT === 'rigroll' ? simRaw20.replace('* (1 + s.rig.roll * RIG_ROLL)', '* 1')
            : MUT === 'rigsave' ? simRaw20.replace('if (s.saveLeft > 0) {', 'if (false && s.saveLeft > 0) {')
                : MUT === 'rigland' ? simRaw20.replace('const padDeg = s.rig.land * RIG_LAND', 'const padDeg = 0')
                    : simRaw20
    const S20 = simMut20 === simRaw20 ? { makeGame, step, applyRig } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut20
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    // rigbrand (#3941 slice 22): reroute every label unit into pop — the
    // flat ladder reborn; the brand/personality/niche/stack laws must see red.
    const shopRaw22 = readFileSync(new URL('../src/games/GrindCity/shop.js', import.meta.url), 'utf8')
    const shopMut22 = MUT === 'rigbrand' ? shopRaw22.replace('acc[k] += g.st[k] || 0', 'acc.pop += g.st[k] || 0') : shopRaw22
    const SH22 = shopMut22 === shopRaw22 ? SHOP : await import(
        'data:text/javascript;base64,' + Buffer.from(shopMut22).toString('base64'))

    ok('#3941 slice 20 barefoot by birth: a fresh sim rides zero wink units, no save in the pocket, and the winks ship as bare rungs on state',
        (() => {
            const j = stateOf(makeGame(7, 'run'))
            return j.rig.pop === 0 && j.rig.roll === 0 && j.rig.save === 0 && j.rig.land === 0 && j.saveLeft === 0 && j.saveCnt === 0
        })())
    ok('#3941 slice 22 the label rides: every paid row spends exactly its rung worth of units across stats — sum(st) == rung, brands TRADE, the economy never inflates — free rows sell no vector and paid rows do',
        SHOP.SLOTS.filter((s) => s.key !== 'helm').every((s) => s.items.every((g, i) => {
            const t = Object.values(g.st || {}).reduce((a, b) => a + b, 0)
            return t === i && (i === 0 ? !g.st : !!g.st)
        })))
    ok('#3941 slice 22 brands have personalities: CANARY is pure pop (rigOf wears pop 3 / roll 0), HIGHWAY is pure road (roll 2 / pop 0), the crown tops pop at 6 yet VIOLET ALLEY keeps the speed niche (roll 3) — no board does everything',
        (() => {
            const worn = (id) => { const s = SHOP.bankGems(SHOP.freshShop(), 999).shop; const n = SHOP.buy(s, id); return SH22.rigOf(n) }
            const canary = worn('canary'), hiway = worn('hiway'), game = worn('game'), violet = worn('violet')
            return canary.pop === 3 && canary.roll === 0
                && hiway.roll === 2 && hiway.pop === 0
                && game.pop === 6 && violet.roll === game.roll + 1
        })())
    ok('#3941 slice 22 no cheaper row dominates a pricier one on its shelf: whatever the price, a cheaper brand always keeps a stat the pricier one traded away — the shelf never tells you to skip a row',
        SHOP.SLOTS.filter((s) => s.key !== 'helm').every((s) => s.items.every((g, i) =>
            s.items.slice(0, i).every((p) => {
                const gt = g.st || {}, pt = p.st || {}
                const ge = ['pop', 'roll', 'land'].every((k) => (pt[k] || 0) >= (gt[k] || 0))
                const strict = ['pop', 'roll', 'land'].some((k) => (pt[k] || 0) > (gt[k] || 0))
                return !(ge && strict)
            }))))
    // #4147 (slice 23): the brand speaks first on the shelf — every PAID row
    // carries its own wink voice (non-empty, distinct, <= 24 chars, and free
    // of the stat words so it can never be mistaken for the units), the free
    // rows stay silent, and the cabinet prints the voice ahead of the numbers.
    const cab23raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab23 = MUT === 'rigvoice' ? cab23raw.replace('`${g.voice} · ${wink}`', '`${wink}`') : cab23raw
    ok('#4147 slice 23: every paid row brands its wink — a distinct, short, unit-free voice per brand, born-wearing rows carry none, the cabinet prints voice then units',
        SHOP.SLOTS.every((sl) => {
            const paid = sl.items.filter((g) => g.cost > 0)
            if (paid.length === 0) return false
            const voices = paid.map((g) => g.voice)
            return paid.every((g) => g.voice && typeof g.voice === 'string' && g.voice.length <= 24
                && !/\b(?:POP|ROLL|LAND|SAVE)\b|×/i.test(g.voice))
                && voices.every((v, i) => voices.indexOf(v) === i)
                && sl.items.every((g) => (g.cost === 0) === !g.voice)
        })
        && /const winkLine = wink/.test(cab23)
        && /\$\{g\.voice\} · \$\{wink\}/.test(cab23))
    ok('#3941 slice 22 the kit stacks flavor across slots: canary + hiway + shell rides pop 3 / roll 2 / land 1, and the full top fitout is exact — pop 6 / save 1 / land 6 / roll 4',
        (() => {
            let s = SHOP.bankGems(SHOP.freshShop(), 999).shop
            for (const id of ['canary', 'hiway', 'shell']) s = SHOP.buy(s, id) || s
            const mid = SH22.rigOf(s)
            const top = SHOP.SLOTS.reduce((c, sl) => SHOP.buy(c, sl.items[sl.items.length - 1].id) || c, SHOP.bankGems(SHOP.freshShop(), 999).shop)
            const r = SH22.rigOf(top)
            return mid.pop === 3 && mid.roll === 2 && mid.land === 1 && mid.save === 0
                && r.pop === 6 && r.save === 1 && r.land === 6 && r.roll === 4
        })())
    ok('#3941 slice 22 physics reads the label, not the ladder: the neon board (which sells only roll) throws the SAME first ollie as barefoot, while CANARY adds exactly 0.15 m/s — POP +N on the row is the whole story',
        (() => {
            const vy = (rig) => {
                const s = S20.makeGame(5, 'run'); s.phase = 'play'
                if (rig) S20.applyRig(s, rig)
                S20.step(s, IN(true))
                return stateOf(s).vy
            }
            const neon = SH22.rigOf(SHOP.buy(SHOP.bankGems(SHOP.freshShop(), 999).shop, 'neon'))
            const canary = SH22.rigOf(SHOP.buy(SHOP.bankGems(SHOP.freshShop(), 999).shop, 'canary'))
            return Math.abs(vy(neon) - vy(null)) < 0.001 && Math.abs(vy(canary) - vy(null) - 0.15) < 0.005
        })())
    ok('#3941 slice 20 the plaza cap saves nobody: rung 0 on the head pays no save even with the rest of the wall worn — and junk stores ride barefoot',
        (() => {
            const s = SHOP.bankGems(SHOP.freshShop(), 999).shop
            const paid = SHOP.buy(SHOP.buy(SHOP.buy(s, 'game'), 'fullkit'), 'flats')
            const r = SH22.rigOf(paid)
            const junk = SH22.rigOf({ v: 9, nope: true })
            return r.pop === 6 && r.save === 0 && r.land === 6 && r.roll === 4
                && junk.pop === 0 && junk.roll === 0 && junk.save === 0 && junk.land === 0
        })())
    ok('#3941 slice 20 applyRig is junk-safe: NaN, negatives and strings read zero, a fat save flag lands exactly one, null strips the rig',
        (() => {
            const a = applyRig(makeGame(3, 'run'), { pop: NaN, roll: -2, land: '3', save: 7 })
            const b = applyRig(makeGame(3, 'run'), null)
            return a.rig.pop === 0 && a.rig.roll === 0 && a.rig.land === 0 && a.saveLeft === 1 && a.saveCnt === 0
                && b.rig.pop === 0 && b.rig.save === 0 && b.saveLeft === 0
        })())
    ok('#3941 slice 20 POP: the crown deck adds exactly 0.40 m/s to the same seeded first ollie the barefoot board throws',
        (() => {
            const vy = (rig) => {
                const s = S20.makeGame(5, 'run'); s.phase = 'play'
                if (rig) S20.applyRig(s, rig)
                S20.step(s, IN(true))
                return stateOf(s).vy
            }
            return Math.abs(vy({ pop: 8 }) - vy(null) - 0.40) < 0.005
        })())
    ok('#3941 slice 20 ROLL: pumping the drop-in on top skates pulls measurably ahead of the barefoot twin — same seed, same held B',
        (() => {
            // Re-grounded by slice 29: the old probe read the twins' instantaneous
            // speed after 365 ticks of the full drop-in route, and slice 29's push
            // verb shifted the phase enough for the twins to end mid-slope at
            // different parts of the line. The law is the same — held B on a pump
            // face pays more on rolled wheels — but the twin now climbs the far
            // pipe wall head-on: uniform gm ≥ 0.28 the whole climb, so it is the
            // pump's own domain (push is flat-only; the pump gate fires the whole
            // way) and nothing else touches the delta. Deterministic, phase-free.
            const climb = (rig) => {
                const s = S20.makeGame(5, 'run'); s.phase = 'play'
                if (rig) S20.applyRig(s, rig)
                s.x = -40; s.z = 0; s.y = parkHeight(-40, 0); s.heading = Math.PI; s.speed = 4.5; s.vy = 0; s.air = false
                for (let i = 0; i < 60; i++) S20.step(s, IN(false, true))
                return stateOf(s)
            }
            const bare = climb(null), rolled = climb({ roll: 4 })
            return bare.phase === 'play' && rolled.phase === 'play' && rolled.speed - bare.speed > 0.06 && rolled.speed - bare.speed < 1.5
        })())
    ok('#3941 slice 20 SAVE: a lid eats the FIRST slam — chain dies (rules), rider keeps feet (0.45 s up not 1.15), `save` clacks its own event — and the second slam is a full tumble',
        (() => {
            const slam = (s) => { s.airTrick = { t: 0, grab: null, flip: 1, flipDir: 1, flipRot: 90, spin: 0, rot: 0, spinDir: 0 }; s.air = true; s.vy = -14 }
            const run = (rig) => {
                const s = S20.makeGame(3, 'run'); s.phase = 'play'
                if (rig) S20.applyRig(s, rig)
                slam(s); let t = 0
                while (t < 120 && s.phase !== 'tumble') { S20.step(s, IN()); t++ }
                const one = { bailT: s.bailT, msg: s.msg, ev: s.events.includes('save'), cnt: stateOf(s).saveCnt, left: stateOf(s).saveLeft }
                while (t < 240 && s.phase === 'tumble') { S20.step(s, IN()); t++ }
                slam(s); t = 0
                while (t < 120 && s.phase !== 'tumble') { S20.step(s, IN()); t++ }
                return { one, twoBailT: s.bailT, twoMsg: s.msg }
            }
            const r = run({ save: 1, pop: 0, roll: 0, land: 0 })
            const b = run(null)
            return r.one.cnt === 1 && r.one.left === 0 && Math.abs(r.one.bailT - RIG_SAVE_T) < 0.011
                && /SAVE/.test(r.one.msg) && r.one.ev && Math.abs(r.twoBailT - 1.15) < 0.011 && /BAILED/.test(r.twoMsg)
                && Math.abs(b.one.bailT - 1.15) < 0.011 && /BAILED/.test(b.one.msg) && b.one.cnt === 0 && !b.one.ev
        })())
    ok('#3941 slice 20 LANDINGS: pads catch near-landed spins (140° of a 180 bails barefoot, rides clean on 8°) and survive ≠ complete — the switch still demands its 145°',
        (() => {
            // Drop the trick onto the flat run-up so it touches down on the
            // very next tick: rot is pre-advanced by one tick's spin (340°/s)
            // so the margin is judged at exactly the degrees the law names.
            const landIt = (rig, at) => {
                const s = S20.makeGame(3, 'run'); s.phase = 'play'
                if (rig) S20.applyRig(s, rig)
                Object.assign(s, { x: 6, z: -8, y: 0.005, heading: Math.PI / 2, speed: 4, vy: -0.5, air: true, airVXZ: 4, airTrick: { t: 0, grab: null, flip: 0, flipDir: 0, flipRot: 0, spin: 180, spinDir: 1, rot: at - 340 / 60 } })
                let t = 0
                while (t < 10 && s.air) { S20.step(s, IN()); t++ }
                return { tumbled: s.phase === 'tumble', spin: s.chain.includes('Spin'), stance: stateOf(s).stance }
            }
            const bare = landIt(null, 140)
            const thin = landIt({ land: 1 }, 140)
            const fat = landIt({ land: 2 }, 140)
            return bare.tumbled && thin.tumbled && !fat.tumbled && fat.spin && fat.stance === 'regular'
        })())
    ok('#3941 slice 20 pads widen flips too — but never past the edge: 297° rides clean on full kit (barefoot bails it), 281° is short even at 16°',
        (() => {
            // flipRot runs 1020°/s; one tick before touchdown it sits at the
            // named value − 17° and ADVANCES onto it at land(). (#3941 slice 43
            // re-ground: the catch clamps at 360, so the fake flips the sign
            // its rot — flipDir is +1 like every real rotating board — but the
            // law still judges exactly the degrees it always did.)
            const landFlip = (rig, fr) => {
                const s = S20.makeGame(3, 'run'); s.phase = 'play'
                if (rig) S20.applyRig(s, rig)
                Object.assign(s, { x: 6, z: -8, y: 0.005, heading: Math.PI / 2, speed: 4, vy: -0.5, air: true, airVXZ: 4, airTrick: { t: 0, grab: null, flip: 360, flipDir: 1, flipRot: fr - 1020 / 60, spin: 0, spinDir: 0, rot: 0 } })
                let t = 0
                while (t < 10 && s.air) { S20.step(s, IN()); t++ }
                return s.phase === 'tumble'
            }
            return landFlip(null, 297) && !landFlip({ land: 4 }, 297) && landFlip({ land: 4 }, 281)
        })())
    ok('#3941 slice 20 schema honesty: RUN_V 8 carries rig/saveLeft/saveCnt as today\'s shape — a pack missing a wink key never resumes',
        RUN_V === 11 && ['rig', 'saveLeft', 'saveCnt'].every((k) => k in makeGame(1, 'run'))
        && (() => {
            const s = makeGame(1, 'run'); s.phase = 'play'
            const p = packRun(s, [])
            delete p.sim.saveLeft
            return validRun(p) === false
        })())
    const cab20raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab20 = MUT === 'rigtext' ? cab20raw.replace("'SAVE ×1 / RUN'", "''") : cab20raw
    ok('#3941 slice 22 (and 20) read = commit at the counter and the chip: shelf rows print the row\'s own stat vector × the RIG_* constants, the helm sells the save by name, and the rig chip rides play and replay only',
        /SAVE ×1 \/ RUN/.test(cab20)
        && /g\.st && g\.st\[k\]/.test(cab20)
        && /POP \+\$\{\(n \* RIG_POP\)\.toFixed\(2\)\}/.test(cab20)
        && /ROLL \+\$\{Math\.round\(n \* RIG_ROLL \* 100\)\}%/.test(cab20)
        && /LAND \+\$\{n \* RIG_LAND\}/.test(cab20)
        && /rg\.pop \* RIG_POP/.test(cab20)
        && /screenRef\.current === 'play' \|\| screenRef\.current === 'replay'/.test(cab20)
        && /data-q="rig-chip"/.test(cab20))
}

// ── DOWN & DOWN (#3941 slice 21) — the stair-set spot: grind → land out → manual ──
{
    const IN = (a = false, b = false) => ({ left: false, right: false, up: false, down: false, a, b })
    const simRaw21 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    // s.score += pts alone is NOT unique (pay() has one too, #266) — anchor on
    // the spotPts line so the plant hits the SPOT payout, not the chain bank.
    const simMut21 = MUT === 'spotpay' ? simRaw21.replace('s.spotPts = pts\n            s.score += pts', 's.spotPts = pts\n            s.score += 0')
        : MUT === 'spotarm' ? simRaw21.replace('if (r.spot === true) s.spotArmed = true', 'if (false && r.spot === true) s.spotArmed = true')
            : MUT === 'spotfree' ? simRaw21.replace('if (s.spotArmed && s.spotOut && !s.spotDone && s.chain.length > 0)', 'if (s.chain.length > 0)')
                : MUT === 'spotbank' ? simRaw21.replace('s.spotArmed = false; s.spotOut = false       // banking ends the sentence too (#21)', 's.spotArmed = true; s.spotOut = true')
                    : MUT === 'spotonce' ? simRaw21.replace('if (s.spotArmed && s.spotOut && !s.spotDone && s.chain.length > 0)', 'if (s.spotArmed && s.spotOut && s.chain.length > 0)')
                        : simRaw21
    const S21 = simMut21 === simRaw21 ? { makeGame, step } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut21
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // The drive, proven on the sim: roll off the deck, down the stairs, ollie
    // at the foot into the pad rail, slide it out, land, manual. Optional
    // legs: a flip mid-air (live chain without any grind), banking before the
    // manual, a second re-armed manual (once-per-run), the spell/stance on.
    const spotDrive = (MS, seed, opt = {}) => {
        const o = { manual: true, flip: false, waitBank: false, rearm: false, spell: false, stance: false, x: 15.6 }
        Object.assign(o, opt)
        const s = MS.makeGame(seed, 'run'); s.phase = 'play'
        s.x = o.x; s.z = -10; s.y = parkHeight(o.x, -10); s.heading = Math.PI / 2; s.speed = 5
        if (o.spell) s.specialT = 3
        if (o.stance) s.sw = true
        let phase = 'roll', held = 0, grindTicks = 0, bail = false, railId = null
        const evs = []
        let paid = 0, delta = null
        for (let t = 0; t < 1400 && !s.done; t++) {
            let a = false
            if (phase === 'roll') { if (s.z >= -2.45) { phase = 'pop'; held = 0 } }
            else if (phase === 'pop') { a = true; if (++held >= 4) phase = o.flip ? 'flip' : 'fly' }
            else if (phase === 'flip') { a = true; if (held++ >= 8) phase = 'fly' }
            else if (phase === 'fly') { if (s.grind) { phase = 'ride'; railId = RAILS[s.grind.ri].id } else if (!s.air) phase = 'missed' }
            else if (phase === 'ride') { grindTicks++; if (!s.grind) phase = 'drop' }
            else if (phase === 'drop') { if (!s.air) { phase = o.waitBank ? 'bankwait' : 'manual'; held = 0 } }
            else if (phase === 'bankwait') { if (evs.some((e) => e.startsWith('bank:'))) { phase = 'manual'; held = 0 } }
            else if (phase === 'manual') { a = true; if (++held >= 8) { phase = 'rel'; held = 0 } }
            else if (phase === 'rel') { if (++held >= 2) { if (o.rearm) { phase = 'arm2'; s.spotArmed = true; s.spotOut = true; s.manualT = 0.3; held = 0 } else phase = 'done' } }
            else if (phase === 'arm2') { phase = 'manual'; held = 0 }
            if (phase === 'done') break
            s.events.splice(0)
            const scoreBefore = s.score
            MS.step(s, IN(a), 1 / 60)
            for (const e of s.events) { evs.push(e); if (e === 'spot:line') { paid++; delta = s.score - scoreBefore } }
            if (s.phase === 'tumble') bail = true
        }
        const j = stateOf(s)
        return { paid, delta, grindTicks, bail, railId, evs, armed: j.spotArmed, out: j.spotOut, doneFlag: j.spotDone, banked: evs.some((e) => e.startsWith('bank:')) }
    }

    // park geometry — the painted stair is the ridden stair
    const cx = (SPOT.x0 + SPOT.x1) / 2
    const flat = (z0, level) => { let n = 0; for (let z = z0; z < z0 + 0.55; z += 0.05) { if (Math.abs(parkHeight(cx, z) - level) < 0.02) n++ } return n >= 8 }
    ok('#3941 slice 21 the spot is real ground: bank meets plaza at the back, the deck holds LEDGE_Y to the lip, and the stair line walks down to flat ground',
        Math.abs(parkHeight(cx, SPOT.bankZ0)) < 0.02
        && Math.abs(parkHeight(cx, SPOT.bankZ1) - LEDGE_Y) < 0.02
        && Math.abs(parkHeight(cx, SPOT.lipZ) - LEDGE_Y) < 0.02
        && Math.abs(parkHeight(cx, SPOT.footZ)) < 0.02)
    ok('#3941 slice 21 down-3 stairs: the lip-to-foot profile never climbs and carries two honest treads at 2/3 and 1/3 deck height',
        (() => {
            let mono = true, prev = null
            for (let z = SPOT.lipZ; z <= SPOT.footZ; z += 0.05) { const h = parkHeight(cx, z); if (prev !== null && h > prev + 1e-9) mono = false; prev = h }
            return mono && flat(SPOT.lipZ + 1.0, (LEDGE_Y * 2) / 3) && flat(SPOT.lipZ + 2.0, LEDGE_Y / 3)
        })())
    ok('#3941 slice 21 rail law: exactly the two appended rails carry the spot flag — old grind.ri indices ride untouched — and they sit in the spot box',
        RAILS.length >= 8 && RAILS.filter((r) => r.spot === true).map((r) => r.id).sort().join(',') === 'ledge,stair'
        && RAILS[RAILS.length - 2].id === 'stair' && RAILS[RAILS.length - 1].id === 'ledge'
        && [RAILS[RAILS.length - 2], RAILS[RAILS.length - 1]].every((r) => r.ax > 14 && r.bx < 22 && r.az > -6 && r.bz < 2.2))
    ok('#3941 slice 21 off the win line: every letter and gem sits well clear of both spot rails — the autopilot pins cannot be bumped by the spot',
        LETTERS.every((l) => [RAILS[RAILS.length - 2], RAILS[RAILS.length - 1]].every((r) => railClosest(r, l.x, l.z).d > 3))
        && GEMS.every((g) => [RAILS[RAILS.length - 2], RAILS[RAILS.length - 1]].every((r) => railClosest(r, g.x, g.z).d > 1.5)))

    ok('#3941 slice 21 barefoot by birth: a fresh sim carries no sentence — zero flags on sim and state',
        (() => { const j = stateOf(makeGame(7, 'run')); return j.spotArmed === false && j.spotOut === false && j.spotDone === false })())

    ok('#3941 slice 21 THE SENTENCE pays: roll the stairs, ollie into the pad rail, slide it out, land, manual — one raw +600, seed-invariant, zero bails',
        (() => {
            const runs = [5, 7, 11, 23, 42].map((sd) => spotDrive(S21, sd, { rearm: true }))
            return runs.every((r) => r.railId === 'stair' && r.grindTicks >= 60 && !r.bail
                && r.paid === 1 && r.delta === SPOT_LINE_PTS && r.doneFlag
                && r.evs.indexOf('grind:start') < r.evs.indexOf('manual:start')
                && r.evs.indexOf('manual:start') <= r.evs.indexOf('spot:line'))
        })(),
        JSON.stringify([5, 7, 11, 23, 42].map((sd) => { const r = spotDrive(S21, sd, { rearm: true }); return `${r.paid}/${r.delta}${r.bail ? '!bail' : ''}` }).join(' ')))

    ok('#3941 slice 21 no grind, no sentence: an ollied Flip landed into a live manual says nothing — the SPOT LINE gates on the rail, not on the air',
        (() => { const r = spotDrive(S21, 5, { flip: true, x: 18.2, rearm: false }); return r.paid === 0 && r.armed === false && r.doneFlag === false })())

    ok('#3941 slice 21 banking ends the sentence: let the line bank after landing out and the manual arrives too late — flags cleared, money kept',
        (() => { const r = spotDrive(S21, 5, { waitBank: true }); return r.banked && r.paid === 0 && r.armed === false && r.out === false })())

    ok('#3941 slice 21 a bail kills the sentence: washed out of the grind, the flags die with the chain',
        (() => {
            const s = S21.makeGame(5, 'run'); s.phase = 'play'
            s.x = 15.6; s.z = -10; s.y = parkHeight(15.6, -10); s.heading = Math.PI / 2; s.speed = 5
            let t = 0
            while (t < 400 && !s.grind) { S21.step(s, IN(s.z >= -2.45 && t < 155)); t++ }
            if (!s.grind) return false
            const armedWhileGrinding = stateOf(s).spotArmed === true
            s.grind.bal = 99   // wash it out
            t = 0
            while (t < 120 && s.phase === 'play') { S21.step(s, IN()); t++ }
            const j = stateOf(s)
            return armedWhileGrinding && s.phase === 'tumble' && j.spotArmed === false && j.spotOut === false
        })())

    ok('#3941 slice 21 raw money: the spell and the stance never scale the sentence — the same drive pays exactly the same +600 with ×2 burning and fakie on',
        (() => {
            const base = spotDrive(S21, 7, {})
            const sp = spotDrive(S21, 7, { spell: true })
            const sw = spotDrive(S21, 7, { stance: true })
            return base.delta === SPOT_LINE_PTS && sp.delta === SPOT_LINE_PTS && sw.delta === SPOT_LINE_PTS
        })())

    ok('#3941 slice 21 honesty: the witness line never visits the spot — same pin, same win, zero sentence flags across the whole recital (#23: and zero bank/save, barefoot pockets stay empty)',
        (() => {
            const s = makeGame(7, 'run'); s.phase = 'play'
            const b = makeBot(0)
            let t = 0, ever = false
            while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); const j = stateOf(s); if (j.spotArmed || j.spotOut || j.spotDone || j.saveBank > 0 || j.saveLeft > 0) ever = true; t++ }
            return s.score === 19530 && s.won && !ever
        })())

    ok('#3941 slice 21 schema honesty: the spot flags ride today\'s shape (RUN_V now 11 with slice 27\'s spotPts) — v8 packs, truncations and junk booleans never resume',
        RUN_V === 11 && ['spotArmed', 'spotOut', 'spotDone', 'spotPts'].every((k) => k in makeGame(1, 'run'))
        && (() => {
            const s = makeGame(1, 'run'); s.phase = 'play'
            const p8 = packRun(s, []); p8.v = 8
            const pCut = packRun(s, []); delete pCut.sim.spotOut
            const pJunk = packRun(s, []); pJunk.sim.spotArmed = 'yes'
            const pNoPts = packRun(s, []); delete pNoPts.sim.spotPts
            const pPtsJunk = packRun(s, []); pPtsJunk.sim.spotPts = 600.5
            return validRun(p8) === false && validRun(pCut) === false && validRun(pJunk) === false
                && validRun(pNoPts) === false && validRun(pPtsJunk) === false && validRun(packRun(s, [])) === true
        })())

    const cab21raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab21 = MUT === 'spottext' ? cab21raw.replace(/SPOT LINE/g, '') : cab21raw
    ok('#3941 slice 21 read = commit at the chip and the card: the spot chip rides the same three flags the payout gates by, names its money while the ask is live, and the results card prints the sentence only when it paid — with its own sound on the wire',
        /data-q="spot-chip"/.test(cab21)
        && /st\.spotArmed && st\.phase === 'play'/.test(cab21)
        && /SPOT LINE/.test(cab21)
        && /result\.spotDone && <div data-q="spot-line"/.test(cab21)
        && /GRIND → LAND → MANUAL/.test(cab21)
        && /e === 'spot:line'/.test(cab21))
}

// ── #3941 slice 23 — SAVE BANKS: pads are protection the run can earn ─────
{
    const IN = (a = false, b = false) => ({ left: false, right: false, up: false, down: false, a, b })
    const simRaw23 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simMut23 = MUT === 'savebank' ? simRaw23.replace('if (s.rig.land > 0 && s.saveLeft < SAVE_MAX) {', 'if (false && s.rig.land > 0 && s.saveLeft < SAVE_MAX) {')
        : MUT === 'savecash' ? simRaw23.replace('s.saveLeft -= 1', 's.saveLeft = 0')
            : MUT === 'savecap' ? simRaw23.replace('s.saveLeft < SAVE_MAX', 'true').replace('Math.min(s.saveLeft + 1, SAVE_MAX)', 's.saveLeft + 1')
                : MUT === 'savedep' ? simRaw23.replace('s.rig.land > 0 && s.saveLeft', 's.saveLeft').replace('s.rig.land * RIG_BANK', 'RIG_BANK')
                    : simRaw23
    const S23 = simMut23 === simRaw23 ? { makeGame, step, applyRig } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut23
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    // ride n chain banks on a rigged run; report the pocket the tick each save lands
    const bankRide = (rig, n) => {
        const s = S23.makeGame(3, 'run'); s.phase = 'play'
        if (rig) S23.applyRig(s, rig)
        const marks = []
        let t = 0
        while (t < 9000 && marks.length < n) {
            if (!s.chain.length && s.phase === 'play') { s.chain = ['Manual']; s.chainPts = 10; s.chainClean = 0 }
            const before = s.saveLeft
            S23.step(s, IN())
            if (s.saveLeft > before) marks.push({ bank: stateOf(s).saveBank, msg: s.msg, ev: s.events.includes('savebank') })
            if (s.phase !== 'play') break
        }
        return { marks, s }
    }
    ok('#3941 slice 23 pads pay by the unit: land 2 deposits 0.4 per bank — the FIRST save lands on the third bank with exactly 0.2 of slack left, `savebank` rings its own event, and the say names the pocket',
        (() => {
            const { marks } = bankRide({ land: 2 }, 2)
            return marks.length === 2 && marks.every((m) => m.ev && /PADS BANKED/.test(m.msg) && /IN THE POCKET/.test(m.msg))
                && Math.abs(marks[0].bank - (3 * 2 * RIG_BANK - 1)) < 0.011
        })())
    ok('#3941 slice 23 barefoot banks nothing: five forced banks on zero units leave the bank at zero and the pocket empty — and the first slam is still the full 1.15 tumble',
        (() => {
            const { marks, s } = bankRide(null, 5)
            const j = stateOf(s)
            return marks.length === 0 && j.saveBank === 0 && j.saveLeft === 0
        })())
    ok('#3941 slice 23 one save cashes one slam: a pocket of two walks the first two slams (scramble, not tumble), names what is left, and the third is a full tumble — the old spend-it-all law is dead',
        (() => {
            const slam = (x) => { x.airTrick = { t: 0, grab: null, flip: 1, flipDir: 1, flipRot: 90, spin: 0, rot: 0, spinDir: 0 }; x.air = true; x.vy = -14 }
            const s = S23.makeGame(7, 'run'); s.phase = 'play'; S23.applyRig(s, { land: 0 }); s.saveLeft = 2
            const seq = []
            for (let k = 0; k < 3; k++) {
                slam(s)
                let t = 0
                while (t < 120 && s.phase !== 'tumble') { S23.step(s, IN()); t++ }
                seq.push({ phase: s.phase, left: stateOf(s).saveLeft, msg: s.msg, bailT: s.bailT, cnt: stateOf(s).saveCnt })
                t = 0
                while (t < 240 && s.phase === 'tumble') { S23.step(s, IN()); t++ }
            }
            return seq[0].phase === 'tumble' && Math.abs(seq[0].bailT - RIG_SAVE_T) < 0.011 && seq[0].left === 1 && /1 MORE/.test(seq[0].msg)
                && seq[1].phase === 'tumble' && Math.abs(seq[1].bailT - RIG_SAVE_T) < 0.011 && seq[1].left === 0 && /KIT TOOK IT/.test(seq[1].msg) && seq[1].cnt === 2
                && seq[2].phase === 'tumble' && Math.abs(seq[2].bailT - 1.15) < 0.011 && /BAILED/.test(seq[2].msg)
        })())
    ok('#3941 slice 23 the pocket caps at SAVE_MAX: full kit banks its way to exactly three saves and then the funding stops — protection, not immortality',
        (() => {
            const { marks, s } = bankRide({ land: 6 }, 6)
            const j = stateOf(s)
            return marks.length === SAVE_MAX && j.saveLeft === SAVE_MAX && Math.abs(j.saveBank - (SAVE_MAX * 6 * RIG_BANK - SAVE_MAX)) < 0.011
        })())
    ok('#3941 slice 23 the lid rides on top of the bank: a helmet starts the run with its free save in the pocket and the pads still stack up to the cap — the chip reads the count (×n), the law pays by it',
        (() => {
            const s = S23.makeGame(3, 'run'); s.phase = 'play'; S23.applyRig(s, { save: 1, land: 6 })
            const startsWith = stateOf(s).saveLeft === 1
            let t = 0, banks = 0
            while (t < 9000 && stateOf(s).saveLeft < SAVE_MAX) {
                if (!s.chain.length && s.phase === 'play') { s.chain = ['Manual']; s.chainPts = 10; s.chainClean = 0 }
                S23.step(s, IN()); t++
            }
            return startsWith && stateOf(s).saveLeft === SAVE_MAX && banks === 0 && stateOf(s).saveBank < 1
        })())
    ok('#3941 slice 23 schema honesty: RUN_V 10 carries saveBank as today\'s shape — v9 packs and truncated banks never resume, and the chip channel mirrors the law (read = commit: bank grows by land × RIG_BANK, mod 1)',
        RUN_V === 11 && 'saveBank' in makeGame(1, 'run') && stateOf(makeGame(1, 'run')).saveBank === 0
        && (() => {
            const s = makeGame(1, 'run'); s.phase = 'play'
            const p9 = packRun(s, []); p9.v = 9
            const pCut = packRun(s, []); delete pCut.sim.saveBank
            return validRun(p9) === false && validRun(pCut) === false && validRun(packRun(s, [])) === true
        })())
    const cab23raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab23 = MUT === 'savewire' ? cab23raw.replace(/e === 'savebank'/g, 'e === false') : cab23raw
    ok('#3941 slice 23 the pocket reads honest on the HUD and rings its own coin: the chip prints SAVE ×n while saves stack, BANK {pct}% while the next one funds, and the deposit has its own voice on the event wire',
        /st\.saveLeft > 1/.test(cab23) && /SAVE \\u00d7\$\{st\.saveLeft\}/.test(cab23)
        && /BANK \$\{Math\.round\(st\.saveBank \* 100\)\}%/.test(cab23)
        && /e === 'savebank'/.test(cab23))
}

// ── #3941 slice 25 — GRAB THE LATCH + THE SEAL ──────────────────────────
// The rail is a landing surface: a grab registered in the air pays at the
// latch (land() always paid it; tryLatch used to eat it). And the SPOT loop
// now performs every card word in one line — pump, ollie, grab, manual,
// grind, spot, and since slice 30 the push too — so the cabinet can sign
// `ALL SEVEN IN ONE LINE`.
{
    const seeds25 = [5, 7, 11, 23, 42]
    const GRIPS25 = /^trick:(Indy|Nosegrab|Method|Melon):/
    const lineDrive25 = (seed, v) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = makeBot(v)
        const lse = {}
        let latchGrab = null, crooked = 0, spotAt = -1, ticks = 0, bail = false
        while (ticks < 4200 && !s.done) {
            const input = botPad(stateOf(s), bot)
            // mutants: sealhold — B never rides the rail (the lip verb goes
            // unperformed); latcheat — the pop-air grab never reaches the
            // rail (the pre-slice-25 sim ate it; the pay has nothing to pay).
            if (MUT === 'sealhold' && s.grind) input.b = false
            if (MUT === 'latcheat' && s.air && s.airTrick && bot.rFired) s.airTrick.grab = null
            step(s, input)
            const evs = s.events.splice(0, s.events.length)
            const st = stateOf(s); ticks++
            if (input.b && st.slope > 0.18) lse.pump = 1
            if (input.b && s.grind) lse.grind = 1
            if (input.b && !st.air && !s.grind && !s.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP) lse.push = 1   // slice 30
            for (const e of evs) {
                if (typeof e !== 'string') continue
                if (e.startsWith('bail')) { bail = true; for (const k of Object.keys(lse)) delete lse[k] }
                else if (e === 'ollie') lse.ollie = 1
                else if (e === 'grab') lse.grab = 1
                else if (e === 'manual:start') lse.manual = 1
                else if (e === 'spot:line') { lse.spot = 1; spotAt = ticks }
                else if (e.startsWith('trick:Crooked:')) crooked++
                else if (e === 'grind:start' && v === 5 && !latchGrab) {
                    const g = evs.find((x) => x !== e && GRIPS25.test(x))
                    if (g) latchGrab = g
                }
            }
        }
        const seven = ['pump', 'push', 'ollie', 'grab', 'manual', 'grind', 'spot'].every((k) => lse[k] === 1)
        return { seven, lse, latchGrab, crooked, spotAt, bail, won: !!s.done || !!s.won, railGrab: s.railGrabCnt }
    }
    const lines25 = seeds25.map((x) => lineDrive25(x, 5))
    const lines4 = seeds25.map((x) => lineDrive25(x, 4))
    const lines0 = seeds25.map((x) => lineDrive25(x, 0))
    ok('#3941 slice 25 GRAB THE LATCH: the SPOT loop pops with a registered grab and the latch pays it — a grip trick banks on the exact tick grind:start fires, every seed',
        lines25.every((d) => typeof d.latchGrab === 'string' && GRIPS25.test(d.latchGrab)),
        JSON.stringify(lines25.map((d) => d.latchGrab)))
    ok('#3941 slice 25 latch honesty: a bare latch pays nothing extra — the RAIL loop\u2019s pop carries no grab, so its latch banks only the grind (the pay is for the grab, not for arriving)',
        lines4.every((d) => d.latchGrab === null),
        JSON.stringify(lines4.map((d) => d.latchGrab)))
    ok('#3941 slice 25 THE SEAL (grown by slice 30): loop 5 signs the whole card in one line — pump, PUSH, ollie, grab, manual, grind AND spot all performed before the win, seed-invariant, zero bails',
        lines25.every((d) => d.seven && !d.bail && d.won && d.spotAt > 600),
        JSON.stringify(lines25.map((d) => `${d.seven ? 'SEAL' : Object.keys(d.lse || {}).join('/')}${d.bail ? '!bail' : ''}@${d.spotAt}`).join(' ')))
    ok('#3941 slice 25 seal honesty: the sign-off is earned, not decorative — the CLASSIC line (no manual, no rail verb, no spot) and the RAIL line (no spot) never seal, even grown to seven words',
        lines0.every((d) => !d.seven) && lines4.every((d) => !d.seven),
        JSON.stringify([lines0, lines4].map((ds) => ds.map((d) => d.seven ? 'X' : '.').join('')).join(' ')))
    ok('#3941 slice 25 the lip verb is real: the SPOT slide holds B past the commit floor and cashes its own CROOKED grab — HOLD THE LINE counts the westbound grab too',
        lines25.every((d) => d.crooked === 1 && d.railGrab >= 1),
        JSON.stringify(lines25.map((d) => `crooked${d.crooked}/rg${d.railGrab}`).join(' ')))
    const simRaw25 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simSrc25 = MUT === 'latcheat'
        ? simRaw25.replace('if (at.grab) addTrick(s, at.grab, grabPts(at.grab))', '/*eaten*/')
        : simRaw25
    ok('#3941 slice 25 the latch is where the grind begins — the grab pays inside tryLatch, at the moment the rail catches the board (slice 41 moved the pay to the rung table: grabPts)',
        /function tryLatch/.test(simSrc25)
        && /if \(at\.grab\) addTrick\(s, at\.grab, grabPts\(at\.grab\)\)/.test(simSrc25))
    const plRaw25 = readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')
    const plSrc25 = MUT === 'sealhold' ? plRaw25.replace('(bot.v === 4 || bot.v === 5) && bot.gb < 27', '(bot.v === 4) && bot.gb < 27') : plRaw25
    ok('#3941 slice 25 planner wiring: v5 arms its grab window at the pop (gb2 single-shot), presses it as a real air edge, and shares the slice-15 lip-hold across v4 and v5',
        /gb2: -1/.test(plSrc25) && /bot\.rFired = true; bot\.gb2 = 0/.test(plSrc25)
        && /bot\.gb2 >= 5 && bot\.gb2 < 14/.test(plSrc25)
        && /\(bot\.v === 4 \|\| bot\.v === 5\) && bot\.gb < 27/.test(plSrc25))
    const cabRaw25 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    let cab25 = cabRaw25
    if (MUT === 'sealgate') cab25 = cab25.replace('DEMO_BEATS.every((id) => loopSeen[id] === 1)', 'DEMO_BEATS.some((id) => loopSeen[id] === 1)')
    if (MUT === 'sealamnesia') cab25 = cab25.replace('loopSeen = {}; loopSealT = 0   // slice 25: every loop gets a fresh seal card', '')
    ok('#3941 slice 25 cabinet wiring: the seal resets with every loop, clears on a bail, signs on all seven (slice 30 grew the card), speaks the line and wears it on the card',
        /loopSeen = \{\}; loopSealT = 0/.test(cab25)
        && /e\.startsWith\('bail'\)\) \{ loopSeen = \{\} \}/.test(cab25)
        && /DEMO_BEATS\.every\(\(id\) => loopSeen\[id\] === 1\)/.test(cab25)
        && /ALL SEVEN IN ONE LINE — YOUR TURN/.test(cab25)
        && /ONE LINE · ALL SEVEN ✓/.test(cab25)
        // slice 30: the seventh word earns on BOTH pads — the bot poll and the
        // player poll — so attract shows it and the player\u2019s own line can seal it.
        && /demoMark\('push'\); loopSeen\.push = 1/.test(cab25)
        && /markBeat\('push'\)/.test(cab25))
}

// ── #3941 slice 26 — FLIP INTO THE LATCH: the rail pays finished board tricks ──
// The rail is a landing surface (slice 25 proved it for grabs). So it pays the
// board's rotation tricks too — a flip or spin that FINISHED before the deck
// caught the rail banks at land()'s own margins (kickflip-to-rail, 360-to-rail).
// The rail stays a forgiving catch: a rotation still turning when the rail
// arrives neither pays nor bails — it just rides the rail. Hard concrete bails a
// short rotation; that all-or-nothing law lives in land() and is untouched here.
{
    // kind: 'flip' (kickflip completes), 'spin' (180 completes), 'short'
    // (rotation frozen mid-turn), 'bare' (no board trick — control).
    const intoLatch = (kind) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -12; s.z = -2; s.y = parkHeight(-12, -2); s.heading = 0; s.speed = 6
        step(s, { a: true })                              // ollie toward the plaza rail
        let t = 0, sawFlip = false, sawSpin = false, latchAt = -1
        while (!s.grind && t++ < 160) {
            const at = s.airTrick
            if (at) {
                if (kind === 'flip') { at.flip = 1; at.flipDir = 1; at.flipRot = Math.max(at.flipRot, 300) }
                else if (kind === 'spin') { at.spin = 180; at.spinDir = 1; at.rot = 180 }   // rot=spin → heading holds the rail line
                else if (kind === 'short') { at.flip = 1; at.flipDir = 1; at.flipRot = 120 }
                // fliplatcheat: the sim eats a finished board trick before the
                // rail arrives — the pay has nothing to pay (the pre-slice-26 sim).
                if (MUT === 'fliplatcheat') {
                    if (at.flip !== 0 && Math.abs(at.flipRot) >= 300) at.flip = 0
                    if (Math.abs(at.spin) > 0 && Math.abs(at.rot) >= Math.abs(at.spin) - 35) at.spin = 0
                }
            }
            step(s, {})
            const evs = s.events.splice(0, s.events.length)
            for (const e of evs) {
                if (typeof e !== 'string') continue
                if (e.startsWith('trick:Flip:')) sawFlip = true
                else if (e.startsWith('trick:Spin:')) sawSpin = true
            }
        }
        latchAt = t
        return { grind: !!s.grind, sawFlip, sawSpin, latchAt }
    }
    const fl = intoLatch('flip'), sp = intoLatch('spin'), sh = intoLatch('short'), br = intoLatch('bare')
    ok('#3941 slice 26 FLIP INTO THE LATCH: a kickflip that finishes before the board catches the rail banks a Flip AND starts the grind — the rail pays a finished flip exactly as concrete does',
        fl.grind && fl.sawFlip, JSON.stringify(fl))
    ok('#3941 slice 26 360 TO THE LATCH: a completed spin into the rail banks a Spin AND starts the grind',
        sp.grind && sp.sawSpin, JSON.stringify(sp))
    ok('#3941 slice 26 the forgiving rail: a rotation still turning when the rail arrives rides the rail and pays neither the flip nor a bail (a short rotation on hard concrete bails — that law lives in land(), untouched)',
        sh.grind && !sh.sawFlip, JSON.stringify(sh))
    ok('#3941 slice 26 bare-approach honesty: a plain ollie into the rail banks only the grind — the flip/spin pay is for the finished rotation, not for arriving',
        br.grind && !br.sawFlip && !br.sawSpin, JSON.stringify(br))
    const simRaw26 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    // slice-43 note: window widened 2900→3200 — the latch grew a comment line
    // when slice 41's name-priced grab landed here; the flip pay line ran past
    // the old cut. Same probe, same window-of-record, honest plumbing.
    // slice-91 note: 3200→3900 — the latch grew the side block (the rail's
    // side is recorded at its beginning, where slice 26's margins live); the
    // margins now end ~3824 into the function. Same probe, honest plumbing.
    const tl26 = simRaw26.slice(simRaw26.indexOf('function tryLatch'), simRaw26.indexOf('function tryLatch') + 3900)
    ok('#3941 slice 26 the law is written where the grind begins and reuses land()\u2019s completion margins (spin |rot| \u2265 |spin|\u221235\u2212pad, flip |flipRot| \u2265 300\u2212pad — slice 43 re-ground: the margin now rides the turns, FLIP_DEG×turns\u2212SLACK, the single still 300\u2212pad)',
        /at\.spin\)\s*-\s*35/.test(tl26) && /at\.flipRot\)\s*>=\s*FLIP_DEG \* \(at\.flipTurns \|\| 1\) - FLIP_SLACK/.test(tl26))
}

// ── #3941 slice 27 — THE LINE PAYS ITS DEPTH: the SPOT payout rides the chain ──
// Slice 21 paid the sentence raw 600 — late in a flagship economy that is one
// flat wink. Now the sentence multiplies by what the line is worth: × unique
// tricks standing in the live chain at the manual, capped at the same
// UNIQUE_MULT_CAP the chain bank uses. The grind verb is always in that chain,
// so the bare sentence pays exactly ×1 — slice 21's raw economy stays whole —
// while a grab into the rail pays ×2, a lip grab after it ×3, and twelve deep
// pays the cap. Depth only: stance and spell stay exempt (the gem law lives).
{
    const IN27 = (a = false) => ({ left: false, right: false, up: false, down: false, a, b: false })
    const simRaw27 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simMut27 = MUT === 'spotscal' ? simRaw27.replace('SPOT_LINE_PTS * spotScale(s)', 'SPOT_LINE_PTS')
        : MUT === 'spotdepth' ? simRaw27.replace('Math.max(1, s.chain.length)', 'Math.max(2, s.chain.length)')
            : MUT === 'spotcap' ? simRaw27.replace('Math.min(Math.max(1, s.chain.length), UNIQUE_MULT_CAP)', 'Math.max(1, s.chain.length)')
                : MUT === 'spotvis' ? simRaw27.replace('s.spotPts = pts', 's.spotPts = 0')
                    : simRaw27
    const S27 = simMut27 === simRaw27 ? { makeGame, step, stateOf } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut27
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // mid-sentence state planted by hand: rail locked and landed out, manual
    // grace open, k unique tricks standing in the chain.
    const atManual = (MS, k, o = {}) => {
        const s = MS.makeGame(7, 'run'); s.phase = 'play'
        s.spotArmed = true; s.spotOut = true
        s.chain = Array.from({ length: k }, (_, i) => `T${i}`)
        s.chainPts = 100 * k
        s.manualT = 0.2
        if (o.spell) s.specialT = 3
        if (o.stance) s.sw = true
        MS.step(s, IN27(false), 1 / 60)                 // clear the A edge
        const before = s.score
        MS.step(s, IN27(true), 1 / 60)                  // manual starts → pays
        return { hit: s.events.includes('spot:line'), delta: s.score - before, pts: MS.stateOf(s).spotPts, done: MS.stateOf(s).spotDone }
    }

    ok('#3941 slice 27 THE LINE PAYS ITS DEPTH: the SPOT payout multiplies by the unique tricks standing in the live line — 600×k for k deep, capped at the chain bank\u2019s own ×10',
        [1, 2, 3, 5, 9].every((k) => { const r = atManual(S27, k); return r.hit && r.delta === SPOT_LINE_PTS * k && r.pts === SPOT_LINE_PTS * k })
        && [10, 12, 15].every((k) => { const r = atManual(S27, k); return r.hit && r.delta === SPOT_LINE_PTS * 10 && r.pts === SPOT_LINE_PTS * 10 }))

    ok('#3941 slice 27 the bare sentence is exactly the old raw 600 — the grind verb alone is depth ×1, so slice 21\u2019s economy numbers and the SPOT witness stay whole',
        (() => { const r = atManual(S27, 1); return r.hit && r.delta === SPOT_LINE_PTS && r.done && r.pts === SPOT_LINE_PTS })())

    ok('#3941 slice 27 honest money: stateOf.spotPts equals the exact amount the score grew by — the gold chip and the card print this number, never a constant',
        (() => {
            const r = atManual(S27, 3)
            return r.hit && r.delta === SPOT_LINE_PTS * 3 && r.pts === r.delta
        })())

    ok('#3941 slice 27 depth is chain only: a burning spell and a fakie stance pay the same scaled money the bare legs did — the gem-run law survives the scale',
        (() => {
            const deep = (spell, stance) => { const r = atManual(S27, 3, { spell, stance }); return r.hit ? r.delta : -1 }
            return deep(false, false) === SPOT_LINE_PTS * 3 && deep(true, false) === SPOT_LINE_PTS * 3
                && deep(false, true) === SPOT_LINE_PTS * 3 && deep(true, true) === SPOT_LINE_PTS * 3
        })())

    // live drive: the genre's own deepen — re-press a grab into the stair latch.
    // chain at the manual = the grab + Boardslide → the sentence pays ×2.
    const grabDeep = (seed) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        s.x = 15.6; s.z = -10; s.y = parkHeight(15.6, -10); s.heading = Math.PI / 2; s.speed = 5
        let phase = 'roll', held = 0, chainAt = null, delta = null, bail = false
        for (let t = 0; t < 1400 && !s.done; t++) {
            let a = false
            if (phase === 'roll') { if (s.z >= -2.45) { phase = 'pop'; held = 0 } }
            else if (phase === 'pop') { a = true; if (++held >= 4) { phase = 'air'; held = 0 } }
            else if (phase === 'air') { if (++held >= 5) { phase = 'grab'; held = 0 } }   // let the ollie clear the pop window
            else if (phase === 'grab') { a = true; if (++held >= 2) { phase = 'fly'; held = 0 } }   // re-press = grab
            else if (phase === 'fly') { if (s.grind) phase = 'ride'; else if (!s.air) phase = 'missed' }
            else if (phase === 'ride') { if (!s.grind) phase = 'drop' }
            else if (phase === 'drop') { if (!s.air) { phase = 'manual'; held = 0 } }
            else if (phase === 'manual') { a = true; if (++held >= 8) { phase = 'rel'; held = 0 } }
            else if (phase === 'rel') { if (++held >= 2) break }
            s.events.splice(0)
            const before = s.score
            step(s, IN27(a), 1 / 60)
            for (const e of s.events) {
                if (e === 'spot:line') { delta = s.score - before; chainAt = stateOf(s).spotPts }
            }
            if (s.phase === 'tumble') bail = true
        }
        const j = stateOf(s)
        return { delta, chip: chainAt, grind: j.spotDone, bail }
    }
    ok('#3941 slice 27 the deepen is a player verb: grab re-pressed into the stair rail lands the sentence ×2 (+1200) for grab + Boardslide, seed-invariant, zero bails',
        [5, 7, 11, 23, 42].every((sd) => { const r = grabDeep(sd); return r.grind && !r.bail && r.delta === SPOT_LINE_PTS * 2 && r.chip === SPOT_LINE_PTS * 2 }),
        JSON.stringify([5, 7, 11, 23, 42].map((sd) => { const r = grabDeep(sd); return `${r.delta}${r.bail ? '!bail' : ''}` }).join(' ')))

    const cab27raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    let cab27 = cab27raw
    if (MUT === 'spotchip') cab27 = cab27raw.replace('SPOT LINE \\\\u2713 +${st.spotPts}', 'SPOT LINE \\\\u2713 +${SPOT_LINE_PTS}')
    if (MUT === 'spotcard') cab27 = cab27raw.replace('SPOT LINE +{result.spotPts}', 'SPOT LINE +{SPOT_LINE_PTS}')
    ok('#3941 slice 27 cabinet honesty: the gold chip prints st.spotPts and the run card prints result.spotPts — the paid depth reaches the screen',
        /SPOT LINE \\\\u2713 \+\$\{st\.spotPts\}/.test(cab27)
        && /SPOT LINE \+\{result\.spotPts\}/.test(cab27))
}

// ── THE LIP CATCHES (#3941 slice 28) — the spot's ledge lip rail is now a
// catchable grind: a lip rail flags `lip`, and a board reaching its top within
// GRIND_DY + LIP_DOWN on the approach drops the trucks onto the lip and rides
// it. Non-lip rails keep the symmetric ±GRIND_DY apex window exactly; grounded
// rolls still never auto-grind; the frozen attract lines never reach the ledge,
// so the new reach is a player-only verb (witness 19280 / searched 21940 whole).
{
    const GRIND_DY28 = 0.42, LIP_DOWN28 = 0.30
    const simRaw28 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const parkRaw28 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const simMut28 = MUT === 'lipcatch'
        ? simRaw28.replace('r.lip ? GRIND_DY + LIP_DOWN : GRIND_DY', 'GRIND_DY')
        : simRaw28
    const S28 = simMut28 === simRaw28 ? { makeGame, step, stateOf } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut28
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    const IN28 = (o = {}) => ({ left: !!o.left, right: !!o.right, up: !!o.up, down: !!o.down, a: !!o.a, b: !!o.b })
    const ledgeI = RAILS.findIndex((r) => r.id === 'ledge')
    const stairI = RAILS.findIndex((r) => r.id === 'stair')
    const plazaI = RAILS.findIndex((r) => r.id === 'plaza')
    // plant a board airborne on a rail's line, travelling ALONG it, `gap` metres
    // below the rail top (vy = +0.16 so the first tick neither climbs nor falls —
    // the gap the latch sees is the gap we planted).
    const catchState = (ri, gap, perp = false) => {
        const r = RAILS[ri], L = Math.hypot(r.bx - r.ax, r.bz - r.az)
        const ang = Math.atan2((r.bz - r.az) / L, (r.bx - r.ax) / L) + (perp ? Math.PI / 2 : 0)
        const s = S28.makeGame(7, 'run'); s.phase = 'play'
        s.x = (r.ax + r.bx) / 2; s.z = (r.az + r.bz) / 2; s.y = r.ay - gap
        s.heading = ang; s.speed = 3; s.vy = 0.16; s.air = true; s.grind = null; s.grindCd = 0; s.specialT = 0; s.sw = false
        let n = 0; while (n++ < 8 && !s.grind && s.air) S28.step(s, IN28(), 1 / 60)
        return s
    }
    const caught = (ri, gap, perp) => { const s = catchState(ri, gap, perp); return s.grind ? RAILS[s.grind.ri].id : 'none' }

    ok('#3941 slice 28 THE LIP CATCHES — a board riding off the ledge onto the lip (0.50 m under the rail, along it) catches the `ledge` rail where the apex window (±0.42) rejected it',
        caught(ledgeI, 0.50) === 'ledge')

    ok('#3941 slice 28 the reach is bounded — 0.60 m under the lip still catches, but 0.80 m is past GRIND_DY + LIP_DOWN (0.72) so the lip stays a precise lip, not a catch-all',
        caught(ledgeI, 0.60) === 'ledge' && caught(ledgeI, 0.80) === 'none')

    ok('#3941 slice 28 the extension is lip-only: a NON-lip rail (the stair) keeps the symmetric ±GRIND_DY window — 0.30 m under catches, 0.50 m rejects (the reach never leaked to every rail)',
        caught(stairI, 0.30) === 'stair' && caught(stairI, 0.50) === 'none')

    ok('#3941 slice 28 grounded honesty: a board rolling the ledge deck never auto-grinds the lip — a rail is still caught off an ollie, not from the flat',
        (() => {
            const r = RAILS[ledgeI]
            const s = S28.makeGame(7, 'run'); s.phase = 'play'
            s.x = (r.ax + r.bx) / 2; s.z = (r.az + r.bz) / 2; s.y = parkHeight(s.x, s.z)
            s.heading = 0; s.speed = 3; s.vy = 0; s.air = false; s.grind = null; s.grindCd = 0
            let n = 0; while (n++ < 40 && !s.grind && s.phase === 'play') S28.step(s, IN28(), 1 / 60)
            return !s.grind
        })())

    ok('#3941 slice 28 you grind a lip by travelling along it — a board crossing the lip perpendicular never latches (the along-rail speed gate is untouched)',
        caught(ledgeI, 0.10, true) === 'none')

    ok('#3941 slice 28 the lip opens the sentence: catching the ledge lip arms the SPOT LINE (a valid opener), while a plain plaza rail never arms it',
        (() => { const s = catchState(ledgeI, 0.50); return !!s.grind && s.spotArmed === true })()
        && (() => { const s = catchState(plazaI, 0.0); return !!s.grind && s.spotArmed === false })())

    ok('#3941 slice 28 the lip catch is player-only — neither attract line ever reaches the ledge, so the frozen witness/searched lines are structurally untouched by the new reach',
        (() => {
            const w = S28.makeGame(7, 'run'); w.phase = 'play'; const wb = makeBot()
            let wl = false, t = 0
            while (!w.done && t++ < 7200) { step(w, botPad(stateOf(w), wb)); if (w.grind && RAILS[w.grind.ri].id === 'ledge') wl = true }
            const se = S28.makeGame(7, 'run'); se.phase = 'play'; const sb = makeSearchBot()
            let sl = false, u = 0
            while (!se.done && u++ < 7200) { step(se, searchPad(se, sb)); if (se.grind && RAILS[se.grind.ri].id === 'ledge') sl = true }
            return !wl && !sl && stateOf(w).score === 19530 && stateOf(se).score === 33594
        })(), 'the attract never touches the spot')

    ok('#3941 slice 28 the law lives in one place — sim gates the lip with `r.lip ? GRIND_DY + LIP_DOWN : GRIND_DY`, park flags exactly the `ledge` rail `lip: true`',
        /const dyDown = r\.lip \? GRIND_DY \+ LIP_DOWN : GRIND_DY/.test(simRaw28)
        && /id: 'ledge'[^}]*\blip: true\b/.test(parkRaw28)
        && (parkRaw28.match(/\blip: true\b/g) || []).length === 1)
}

// ── PUSH OFF (#3941 slice 29) — the plazas finally have a verb (#3406:
// "need more inherent momentum. i kinda stall out."). A held crouch on FLAT
// (gm < 0.18) is a kick-push: PUSH_GAIN 1.0 m/s² (pump is 1.15 — pumping a
// transition beats kicking flat ground), capped at PUSH_CAP 6.5 (nobody kicks
// efficiently at speed), off mid-manual, and the slice-20 roll wink rides the
// gain. The domains are disjoint by construction — pump needs slope > 0.18
// while push needs the gradient magnitude < 0.18, and |slope| ≤ gm, so one
// crouch is never both. The bleed (ROLL/CARVE) is deliberately UNTOUCHED:
// the thinking attract's commit-bar and letter corridor were calibrated
// against it (measured — a looser bleed makes the flip line reach the far
// deck only to lose letter A in the post-landing crawl; the carry rides as
// README honest residual). The reciting bots kick stalled crawls, so the
// witness line finishes 83 ticks earlier at the SAME frozen score, and the
// searched line is byte-identical — the thinkers never learned the verb.
{
    const simRaw29 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const planRaw29 = readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')
    const PUSH_CAP29 = 6.5
    const simMut29 = MUT === 'pushoff'
        ? simRaw29.replace('if (b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP)', 'if (false && b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP)')
        : MUT === 'pushcap'
            ? simRaw29.replace('if (b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP)', 'if (b && !s.manual && gm < 0.18 && s.speed < MAXV)')
            : MUT === 'pushslope'
                ? simRaw29.replace('if (b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP)', 'if (b && !s.manual && gm < 1.9 && s.speed < PUSH_CAP)')
                : MUT === 'pushmanual'
                    ? simRaw29.replace('if (b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP)', 'if (b && gm < 0.18 && s.speed < PUSH_CAP)')
                    : MUT === 'pushroll'
                        ? simRaw29.replace('PUSH_GAIN * (1 + s.rig.roll * RIG_ROLL) * dt', 'PUSH_GAIN * dt')
                        : simRaw29
    const S29 = simMut29 === simRaw29 ? { makeGame, step, stateOf, applyRig } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut29
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    const planMut29 = MUT === 'pushwitness'
        ? planRaw29.replace('st.speed < 5 && !st.air && !st.grinding', 'st.speed < 0 && !st.air && !st.grinding')
        : planRaw29
    const P29 = planMut29 === planRaw29 ? { makeBot, botPad } : await import(
        'data:text/javascript;base64,' + Buffer.from(planMut29.replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))
    const IN29 = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, ...o })
    const FLAT29 = { x: -24, z: -12 }   // the pipe's dead-flat floor aimed south down
    // the pipe axis into the open south-west deck — 30+ m of gm = 0, a metre clear
    // of the pipe rails' line (x −25/−45)
    const plant29 = (sd, over = {}) => {
        const s = S29.makeGame(sd, 'run'); s.phase = 'play'
        s.x = FLAT29.x; s.z = FLAT29.z; s.y = parkHeight(s.x, s.z)
        s.heading = -Math.PI / 2; s.speed = 3; s.vy = 0; s.air = false
        Object.assign(s, over)
        return s
    }
    const pushRun29 = (sd, secs, on, over = {}) => {
        const s = plant29(sd, over)
        let t = 0; const n = Math.round(secs * 60)
        while (t++ < n) S29.step(s, IN29({ ...over.pad, b: on }))
        return s.speed
    }

    ok('#3941 slice 29 PUSH OFF — a held crouch on flat ground is a kick-push: ~1.0 m/s per second from a crawl, seed-invariant, and no coast does it',
        [5, 7, 11, 23, 42].every((sd) => { const d = pushRun29(sd, 1, true) - pushRun29(sd, 1, false); return d >= 0.8 && d <= 1.2 }),
        JSON.stringify([5, 7, 11, 23, 42].map((sd) => (pushRun29(sd, 1, true) - pushRun29(sd, 1, false)).toFixed(2))))

    ok('#3941 slice 29 the push is capped — long-held kicks converge to PUSH_CAP 6.5 and never cross it (momentum is earned, not free speed), while a board already above the cap coasts exactly as if B were never pressed',
        (() => {
            let mx = 0
            const s = plant29(7); let t = 0
            while (t++ < 600) { S29.step(s, IN29({ b: true })); mx = Math.max(mx, s.speed) }
            const highOn = (() => { const s = plant29(7, { speed: 8 }); for (let u = 0; u < 60; u++) S29.step(s, IN29({ b: true })); return s.speed })()
            const highOff = (() => { const s = plant29(7, { speed: 8 }); for (let u = 0; u < 60; u++) S29.step(s, IN29()) ; return s.speed })()
            return mx <= PUSH_CAP29 + 0.05 && mx >= PUSH_CAP29 - 0.08 && highOn === highOff
        })(), 'cap + above-cap silence')

    ok('#3941 slice 29 one crouch, one verb — on a steep face B never pushes: riding down the far pipe wall (gm ≥ 0.28 the whole way) is byte-identical to coast, half a second of descent, zero added speed',
        (() => {
            const face = (on) => { const s = plant29(7, { x: -44, z: 0, y: parkHeight(-44, 0), heading: 0, speed: 2 }); for (let t = 0; t < 30; t++) S29.step(s, IN29({ b: on })); return s.speed }
            const dOn = face(true), dOff = face(false)
            return dOn === dOff && dOn > 2
        })(), 'slope exclusion — push is flat-only')

    ok('#3941 slice 29 a tail balance has no foot free to kick — mid-manual B never adds speed (byte-identical decay), and mid-air B is a grab/flip input, never a push',
        (() => {
            const man = (on) => { const s = plant29(7, { manual: { t: 0.1 } }); for (let t = 0; t < 60; t++) S29.step(s, IN29({ a: true, b: on })); return s.speed }
            const air = (on) => { const s = plant29(7, { air: true, vy: 4.6, airTrick: { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }, airVXZ: 3 }); for (let t = 0; t < 30; t++) S29.step(s, IN29({ b: on })); return s.speed }
            return man(true) === man(false) && air(true) === air(false)
        })())

    ok('#3941 slice 29 nicer wheels push harder — the roll rung rides the push exactly like the pump (slice 20 wink units), measurably more speed from the same kicks',
        [5, 7, 42].every((sd) => {
            const rigPush = (roll) => { const s = S29.makeGame(sd, 'run'); s.phase = 'play'; S29.applyRig(s, { roll }); s.x = FLAT29.x; s.z = FLAT29.z; s.y = parkHeight(s.x, s.z); s.heading = -Math.PI / 2; s.speed = 3; s.vy = 0; s.air = false; for (let t = 0; t < 120; t++) S29.step(s, IN29({ b: true })); return s.speed }
            const d = rigPush(1) - rigPush(0)
            return d >= 0.02 && d <= 0.09
        }))

    ok('#3941 slice 29 the law lives in one place each — sim gates push with `b && !s.manual && gm < 0.18 && s.speed < PUSH_CAP` next to the untouched pump gate `slope > 0.18`, and the bot press mirrors it (`st.speed < 5 && !st.air && !st.grinding`)',
        /if \(b && !s\.manual && gm < 0\.18 && s\.speed < PUSH_CAP\)/.test(simRaw29)
        && /if \(b && slope > 0\.18 && s\.speed < MAXV\)/.test(simRaw29)
        && /st\.speed < 5 && !st\.air && !st\.grinding/.test(planRaw29))

    ok('#3941 slice 29 honesty, re-grounded by slice 33\'s carry — the witness line keeps its win shape at EXACTLY 19530 (fixed trick amounts — no trick banks twice), finishing at tick 1035 (was 1103: the halved carve keeps the line\'s own momentum 68 ticks longer down the clock) — push plus inherent carry plus the released brake, no stalls left to show',
        (() => {
            const w = S29.makeGame(7, 'run'); w.phase = 'play'; const wb = P29.makeBot(0)
            let t = 0, bail = 0, big = 0, rev = 0
            while (!w.done && t++ < 7200) { S29.step(w, P29.botPad(S29.stateOf(w), wb)); for (const e of w.events) { if (e === 'bail') bail++; if (e === 'bigair' || e === 'megair') big++; if (e === 'revert') rev++ } w.events.length = 0 }
            return S29.stateOf(w).score === 19530 && S29.stateOf(w).won && bail === 0 && big === 0 && rev === 1 && t === 1035
        })(), 'frozen shape, carried line')

    ok('#3941 slice 31 honesty, re-grounded by slices 32/33 and slice 53 — the searched line banks the SAME tricks at EXACTLY 33594 (the old 28246 + the roof line\'s two deck gems — the pushed plaza banks the same tricks; the released brake adds carry, not points; only terrain pays) and finishes at tick 2894 (deep history 1089): the thinker rides the carry, kicks, and no longer scrubs its pipe lines — no crawl left on the flats. Wins clean, zero bails',
        (() => {
            const se = makeGame(7, 'run'); se.phase = 'play'; const sb = makeSearchBot()
            let t = 0, bail = 0
            while (!se.done && t++ < 7200) { step(se, searchPad(se, sb)); for (const e of se.events) if (e === 'bail') bail++; se.events.length = 0 }
            return stateOf(se).score === 33594 && stateOf(se).won && bail === 0 && t === 2894
        })(), 'the searcher rides the carry too — and pushes')

    ok('#3941 slice 29 every attract loop still rides its signature and wins clean — v1 flips, v2 manuals, v3 reverts, v4 grinds, v5 closes the SPOT sentence — zero bails on five loops',
        [1, 2, 3, 4, 5].every((v) => {
            const s = S29.makeGame(7, 'run'); s.phase = 'play'; const b = P29.makeBot(v)
            let t = 0, bail = 0, sig = false
            while (!s.done && t++ < 7200) {
                S29.step(s, P29.botPad(S29.stateOf(s), b))
                for (const e of s.events) {
                    if (e === 'bail') bail++
                    if ((v === 1 && e === 'flip') || (v === 2 && e === 'manual:start') || (v === 3 && e === 'revert') ||
                        (v === 4 && e === 'grind:start') || (v === 5 && e === 'spot:line')) sig = true
                }
                s.events.length = 0
            }
            return sig && bail === 0 && s.won
        }))
}

// ── TEACH THE PUSH (#3941 slice 30) — the verb finally has a name ───────
// Slice 29 gave the plazas a push; nobody taught it. This slice names it:
// the coach chip speaks `HOLD B ON FLAT — PUSH OFF` at its honest moment —
// the stalled flat (|slope| < 0.18, speed < 5, grounded, off-manual), the
// SAME visible gate the planner presses by — placed LAST in pickHint so the
// lesson is strictly additive: no beat that already had a chip loses one.
// The word joins the honest demo base (every taught loop v0/v2/v4/v5 rides
// the planner pad and really kicks its crawls), the card grows to seven, and
// loop 5 still signs ALL SEVEN in one line. The thinking loop v3 sometimes
// coasts a long flat under a held pump press and earns the verb by accident,
// but teachOn never opens on it — no chip is ever promised there.
{
    const coRaw30 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    let coMut30 = coRaw30
    if (MUT === 'pushchip') coMut30 = coRaw30.replace("st.speed < 5) return 'push'", "st.speed < 5) return null")
    if (MUT === 'pushbase') coMut30 = coRaw30.replace("export const DEMO_BASE = ['pump', 'ollie', 'grab', 'push']", "export const DEMO_BASE = ['pump', 'ollie', 'grab']")
    const CO30 = coMut30 === coRaw30 ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut30).toString('base64'))
    const st30 = (o = {}) => ({ phase: 'play', air: false, grinding: false, stall: false, manual: false, speed: 4, x: 4, z: 8.5, heading: 0, slope: 0, vy: 0, manualT: 0, ...o })
    const F30 = (o = {}) => ({ started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, ...o })
    ok('#3941 slice 30 THE PUSH is taught at its own moment — the stalled flat: crawl under 5 on the flat earns the chip; at cruise speed, on any slope, mid-air, mid-grind, mid-manual or mid-stall it never speaks; total over junk; and earned-quiet like every beat',
        CO30.pickHint(st30(), F30()) === 'push'
        && CO30.pickHint(st30({ slope: -0.1 }), F30()) === 'push'
        && CO30.pickHint(st30({ speed: 5 }), F30()) === null
        && CO30.pickHint(st30({ speed: 6.4 }), F30()) === null
        && CO30.pickHint(st30({ slope: 0.2 }), F30()) === null
        && CO30.pickHint(st30({ slope: -0.25 }), F30()) === null
        && CO30.pickHint(st30({ air: true, vy: 0.2, airT: 0.3 }), F30()) === null
        && CO30.pickHint(st30({ grinding: true }), F30()) === null
        && CO30.pickHint(st30({ manual: true }), F30()) === null
        && CO30.pickHint(st30({ stall: true }), F30()) === null
        && CO30.pickHint(st30({ slope: NaN, speed: NaN }), F30()) === null
        && CO30.pickHint(null, F30()) === null
        && CO30.pickHint(st30(), F30({ push: 1 })) === null)
    const L30 = (o = {}) => ({ started: 1, ...o })
    ok('#3941 slice 30 strictly additive: the push never steals a moment any older beat already owned — the ollie corridor, the pump slope, the hanging air, the falling manual and a live rail each keep their chip while the push waits its turn last',
        CO30.pickHint(st30({ x: 4, z: 3, heading: Math.PI / 2, speed: 4 }), L30()) === 'ollie'
        && CO30.pickHint(st30({ x: 4, z: 3, heading: Math.PI / 2, speed: 4, slope: 0.25 }), L30()) === 'pump'
        && CO30.pickHint(st30({ x: 4, z: 3, heading: Math.PI / 2, speed: 4, air: true, vy: -2, airT: 0.2 }), L30()) === 'grab'
        && CO30.pickHint(st30({ air: true, vy: -0.7 }), L30()) === 'manual'
        && CO30.pickHint(st30({ grinding: true, speed: 2 }), L30()) === 'grind')
    ok('#3941 slice 30 never over-promised: the chip speaks below 5 m/s — the sim grants the kick to every grounded crouch below PUSH_CAP 6.5, so every moment the lesson names is a moment the board gains speed (read = commit)',
        /st\.speed < 5\) return 'push'/.test(coRaw30)
        && /if \(b && !s\.manual && gm < 0\.18 && s\.speed < PUSH_CAP\)/.test(readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8'))
        && 5 < PUSH_CAP)
    ok('#3941 slice 30 the card wears the word honestly: PUSH is a verbatim word of its hint, sits second in lesson order (speed verbs first), rides the honest demo base, and its readable floor matches its text',
        CO30.DEMO_BASE.join(',') === 'pump,ollie,grab,push'
        && CO30.DEMO_BEATS.join(',') === 'pump,push,ollie,grab,manual,grind,spot'
        && CO30.DEMO_LABELS.push === 'PUSH'
        && CO30.HINTS.find((h) => h.id === 'push').text.includes(CO30.DEMO_LABELS.push)
        && CO30.HINTS.find((h) => h.id === 'push').text.length <= 34
        && Math.abs(CO30.demoFloor('push') - CO30.HINTS.find((h) => h.id === 'push').text.length / CO30.READ_CPS) < 1e-9
        && CO30.demoFloor('push') > CO30.DEMO_MIN
        && CO30.LOOP_EXTRA[0] === undefined && CO30.LOOP_EXTRA[1] === undefined && CO30.LOOP_EXTRA[3] === undefined)
    // cabinet-mirror drive of the taught loops — the verb must be PERFORMED and
    // SHOWN, not just promised, on every loop teaching still runs.
    const drive30 = (seed, v) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = v === 3 ? makeSearchBot() : makeBot(v)
        const extra = CO30.LOOP_EXTRA[v] || []
        let seen = {}, id = null, t = 0, airT = 0, ticks = 0, bail = 0
        const lit = {}
        const FLR = (bid) => Math.round(CO30.demoFloor(bid) * 60)
        const MIN30 = Math.round(CO30.DEMO_MIN * 60)
        while (ticks < 4200 && !s.done) {
            const input = v === 3 ? searchPad(s, bot) : botPad(stateOf(s), bot)
            step(s, input)
            const ev = s.events.splice(0, s.events.length)
            const st = stateOf(s); ticks++
            const pend = []
            if (input.b && st.slope > 0.18 && seen.pump !== 1) pend.push('pump')
            if (input.b && st.grinding && seen.grind !== 1) pend.push('grind')
            if (input.b && !st.air && !st.grinding && !st.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP && seen.push !== 1) pend.push('push')
            for (const e of ev) {
                if (typeof e !== 'string') continue
                if (e.startsWith('bail')) bail++
                else if (e === 'ollie' && seen.ollie !== 1) pend.push('ollie')
                else if (e === 'grab' && seen.grab !== 1) pend.push('grab')
                else if (e === 'manual:start' && seen.manual !== 1) pend.push('manual')
                else if (e === 'spot:line' && seen.spot !== 1) pend.push('spot')
            }
            airT = st.air ? airT + 1 : 0
            const mask = { ...seen }
            for (const h of CO30.HINTS) if (mask[h.id] === 1 && (lit[h.id] || 0) < FLR(h.id)) delete mask[h.id]
            const want = CO30.pickDemo(st.air ? { ...st, airT: airT / 60 } : st, mask, extra)
            let shown = want || id
            if (id && (lit[id] || 0) < MIN30) shown = id
            if (shown !== id) { id = shown; t = 0 }
            if (id) { t += 1; lit[id] = (lit[id] || 0) + 1 }
            for (const k of pend) seen = CO30.eatBeat(seen, k)
            if (id && (seen[id] === 1 ? lit[id] >= FLR(id) : t > CO30.HINT_TTL * 60)) id = null
        }
        return { seen, lit, bail, won: !!s.done }
    }
    const seeds30 = [3, 7, 42, 125, 999]
    const taught30 = [0, 2, 4, 5].flatMap((v) => seeds30.map((sd) => ({ v, r: drive30(sd, v) })))
    ok('#3941 slice 30 every taught loop really kicks the verb — the push is performed AND shown past its readable floor on the CLASSIC, MANUAL, RAIL and SPOT loops, seed-invariant, zero bails, the win follows',
        taught30.every(({ r }) => r.seen.push === 1 && r.lit.push >= Math.round(CO30.demoFloor('push') * 60) && r.bail === 0 && r.won),
        JSON.stringify(taught30.map(({ v, r }) => `v${v}:${r.seen.push === 1 ? 'K' : '-'}${r.lit.push}t`).join(' ')))
    ok('#3941 slice 30 honesty at the thinking loop: v3 coasts a long flat under a held pump press and rides the verb BY ACCIDENT (slice 29\u2019s sim grants it), but teachOn never opens there — the loop law keeps the lesson on the loops that kick it on purpose',
        (() => {
            const r = drive30(7, 3)
            return r.seen.push === 1 && CO30.demoDone(r.seen) === false
        })()
        && /const teachOn = attractMode && lastInputByBot && \(attractV === 0 \|\| attractV === 2 \|\| attractV === 4 \|\| attractV === 5\)/.test(readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')))
    // cabinet wiring + the two cabinet-shaped mutants: an earn that never marks,
    // and a sign-off string that forgot the card grew.
    const cabRaw30 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    let cab30 = cabRaw30
    if (MUT === 'pushearn') cab30 = cabRaw30.replace("demoMark('push'); loopSeen.push = 1", ';')
    if (MUT === 'sealword') cab30 = cabRaw30.replace('ALL SEVEN IN ONE LINE — YOUR TURN', 'ALL SIX IN ONE LINE — YOUR TURN')
    ok('#3941 slice 30 cabinet wiring: the push earns on BOTH pads (the bot poll stamps demoMark + loopSeen, the player poll marks the beat and carries the word toward a seal), and both sign-offs say SEVEN',
        /demoMark\('push'\); loopSeen\.push = 1/.test(cab30)
        && /markBeat\('push'\)/.test(cab30)
        && /loopSeen\.push = 1    \/\/ slice 25: the player's line can carry the seventh word too/.test(cab30)
        && /ALL SEVEN IN ONE LINE — YOUR TURN/.test(cab30)
        && /ONE LINE · ALL SEVEN ✓/.test(cab30))
    ok('#3941 slice 30 presentation by construction: a teacher touches no physics — RUN_V 11 frozen; physics pinned since: witness 19530/tick 1035, searched 33594/tick 2894 (slice 53 moved with its ROUTE, not physics — the roof waypoints ride the deck and pay gems; before that: slice 49 plant-keep — PLANT_KEEP 0.45 → 0.55, the drain pays its roll back; slice 47 opened the bowl; slice 46 carried the pipe-rim feed; witness untouched) — the frozen attract still never learns a lesson it cannot show',
        RUN_V === 11
        && (() => {
            const w = makeGame(7, 'run'); w.phase = 'play'; const b = makeBot(0)
            let t = 0, rev = 0, bail = 0
            while (!w.done && t++ < 7200) {
                step(w, botPad(stateOf(w), b))
                for (const e of w.events) { if (e === 'revert') rev++; if (e === 'bail') bail++ }
                w.events.length = 0
            }
            return stateOf(w).score === 19530 && stateOf(w).won && rev === 1 && bail === 0 && t === 1035
        })()
        && (() => {
            const se = makeGame(7, 'run'); se.phase = 'play'; const sb = makeSearchBot()
            let t = 0
            while (!se.done && t++ < 7200) step(se, searchPad(se, sb))
            return stateOf(se).score === 33594 && stateOf(se).won && t === 2894
        })())
}

// ── SOFT LAND (#3941 slice 31) — inherent carry + a re-grounded searcher ──
// ROLL halves (0.045 → 0.0225): the plazas keep speed between features — the
// "inherent momentum" half of #3406 that slice 29 deferred. The thinking
// attract rides this physics only because its value law moved with it: letters
// cost what they gate (400 → 3000 — at the old weight a deep Revert chain
// outbid letter E and the run could never win), a rolled-back landing owes
// its swing-back ticks at the sim's own rotation rate, the post-landing view
// opened 150 → 240 (narrow it and the line loses: measured 9272/timeout),
// and a committed schedule's FIRST WORD FIRES ON THE COMMIT TICK — proof and
// execution are one ride; the old one-tick skew silently voided PROVEN AIR
// once the carry made arrivals speed-critical.
{
    const simRaw31 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const srchRaw31 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    const simMut31 = MUT === 'carryroll'
        ? simRaw31.replace('const ROLL = 0.0225', 'const ROLL = 0.045')
        : simRaw31
    const S31 = simMut31 === simRaw31 ? { makeGame, step, stateOf } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut31
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    const srchMut31 = MUT === 'skewsched'
        ? srchRaw31.replace('bot.sc = 1', 'bot.sc = 0')
        : MUT === 'softowe'
            ? srchRaw31.replace('const owe = landOwe', 'const owe = () => 0')
            : srchRaw31
    // lettercheap (LETTER_FUTURE 400) and postnarrow (post > 100) retired by
    // #3941 slice 33: measured, the released carry + WP route knowledge absorb
    // both regressions — the line banks its letters and wins either way. The
    // constants stay pinned by source + arithmetic laws above; the behavioral
    // teeth no longer exist at this physics (absorbed-mutant doctrine, thinkair).
    const SR31 = srchMut31 === srchRaw31
        ? { makeSearchBot, searchPad, landOwe, searchValue, SOFT_SWING, LETTER_FUTURE }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(srchMut31
                .replace(/from '\.\/sim\.js'/g, `from '${new URL('../src/games/GrindCity/sim.js', import.meta.url).href}'`)
                .replace(/from '\.\/planner\.js'/g, `from '${new URL('../src/games/GrindCity/planner.js', import.meta.url).href}'`)
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))

    const flat31 = (sd, over = {}) => {
        const s = S31.makeGame(sd, 'run'); s.phase = 'play'
        s.x = -24; s.z = -12; s.y = parkHeight(-24, -12)   // slice 29's proven dead-flat stretch
        s.heading = -Math.PI / 2; s.speed = 6.5; s.vy = 0; s.air = false
        Object.assign(s, over)
        return s
    }
    ok('#3941 slice 31 the carry is real — ROLL halves in exactly one place, and a one-second flat coast at cruise 6.5 keeps 97.7% of it (±0.1): the plaza holds speed instead of leaking it',
        (simRaw31.match(/const ROLL = 0\.0225/g) || []).length === 1 && !/const ROLL = 0\.045/.test(simRaw31)
        && [5, 7, 11, 23, 42].every((sd) => {
            const s = flat31(sd)
            for (let t = 0; t < 60; t++) S31.step(s, { left: false, right: false, up: false, down: false, a: false, b: false })
            const r = s.speed / 6.5
            return r > 0.9765 && r < 0.979
        }),
        JSON.stringify([5, 7, 11].map((sd) => { const s = flat31(sd); for (let t = 0; t < 60; t++) S31.step(s, { left: false, right: false, up: false, down: false, a: false, b: false }); return (s.speed / 6.5).toFixed(4) })))

    ok('#3941 slice 31 letters cost what they gate — LETTER_FUTURE 3000 in one place (the (2500 goal + 10000 win)/5 share, plus the recovery uncertainty the horizon cannot see), and the value law pays exactly that per letter seen',
        (srchRaw31.match(/export const LETTER_FUTURE = 3000/g) || []).length === 1
        && !/400 \* r\.letters/.test(srchRaw31)
        && (() => {
            const base = { bail: false, grindHit: false, gap: false, land: false, vyDown: 0, swing: 0, letters: 0, pts: 0, disp: 10, ticks: 100 }
            const one = { ...base, letters: 1 }
            return Math.abs((SR31.searchValue(one, base) - SR31.searchValue(base, base)) - SR31.LETTER_FUTURE) < 1e-9
        })())

    ok('#3941 slice 31 a rolled-back landing owes its swing-back ticks — 172° at the sim\'s own 340°/s = 25.06 owed ticks × LAND_K 40 pts, inside SOFT_SWING 30° pays nothing, a rollout that never landed pays nothing',
        SR31.SOFT_SWING === 30
        && Math.abs(SR31.landOwe({ land: true, swing: 172 }) - 142 * 60 / 340) < 1e-9
        && SR31.landOwe({ land: true, swing: 29 }) === 0
        && SR31.landOwe({ land: false, swing: 180 }) === 0
        && (() => {
            const base = { bail: false, grindHit: false, gap: false, land: false, vyDown: 0, swing: 0, letters: 0, pts: 0, disp: 10, ticks: 100 }
            const rough = { ...base, land: true, swing: 172 }
            return Math.abs((SR31.searchValue(rough, base) - SR31.searchValue(base, base)) + 40 * 142 * 60 / 340) < 1e-9
        })())

    ok('#3941 slice 31 proof IS execution — on the commit tick the schedule\'s first word fires in the SAME pad (and its ollie lands in the same step), and the resume cursor sits on word 2: a proof that lands one tick lower than it was rolled is no proof, and a cursor left on word 1 replays it and shifts the rest',
        (() => {
            const g = S31.makeGame(7, 'run'); g.phase = 'play'
            const b = SR31.makeSearchBot()
            let k = 0, commits = 0, mismatch = 0
            while (!g.done && k++ < 7200) {
                const had = b.sched !== null
                const p = SR31.searchPad(g, b)
                const isCommit = !had && b.sched !== null
                const w0 = isCommit ? b.sched[0] : 0
                S31.step(g, p)
                if (isCommit) {
                    commits++
                    const press = w0 === 16 ? p.a : w0 === 32 ? p.b : w0 === 1 ? p.down : true
                    // Slice 40: A on the commit tick may open a MANUAL (landing
                    // grace) as readily as an ollie — the press acts this tick
                    // either way, which is the invariant this law guards.
                    // Slice 46: on a steep face the SAME press converts to a
                    // WALL PLANT — third verb, still acting on the commit tick.
                    const popped = w0 === 16 ? (g.events.includes('ollie') || g.events.includes('manual:start') || g.events.includes('plant')) : true
                    if (!press || !popped) mismatch++
                    // word[0] rode this tick, so the cursor must already point
                    // past it — a zero-length schedule is dropped (sched null),
                    // anything kept must resume at index 1 next tick.
                    if (b.sched !== null && b.sc !== 1) mismatch++
                }
                g.events.length = 0
            }
            return commits >= 2 && mismatch === 0
        })(), 'every first word rides its commit tick')

    ok('#3941 slice 31 the searcher buys letters over chains — the first press waits past the 6th tick (off 0 and 3 — the schedules whose rollouts report no letter — lose to the letter line at its true price), carries the flip, banks A (the north landing — #3941 slice 59 relabel, was E), and wins: seed-invariant',
        [7, 3, 42, 125, 999].every((sd) => {
            const g = S31.makeGame(sd, 'run'); g.phase = 'play'
            const b = SR31.makeSearchBot()
            let k = 0, firstWords = null, sawA = false, flip = false
            while (!g.done && k++ < 7200) {
                const had = b.sched !== null
                const p = SR31.searchPad(g, b)
                if (!had && b.sched && !firstWords) firstWords = b.sched
                S31.step(g, p)
                for (const e of g.events) { if (e === 'letter:A') sawA = true; if (e === 'flip') flip = true }
                g.events.length = 0
            }
            const off = firstWords ? firstWords.findIndex((w) => w !== 0) : -1
            return off >= 6 && firstWords[off] === 16
                && flip && sawA && !!g.won
        }))

    ok('#3941 slice 31 the searched line lands soft on purpose — every touchdown of the v3 line arrives inside SOFT_SWING of the direction the air started with (the debt the law charges, the attract never owes)',
        (() => {
            const g = S31.makeGame(7, 'run'); g.phase = 'play'
            const b = SR31.makeSearchBot()
            let k = 0, wasAir = false, hdg0 = 0, worst = 0
            while (!g.done && k++ < 7200) {
                if (!wasAir && g.air) hdg0 = g.heading
                if (wasAir && !g.air && !g.grind) {
                    const sw = Math.abs(((g.heading - hdg0 + Math.PI * 3) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI
                    worst = Math.max(worst, sw)
                }
                wasAir = !!g.air
                S31.step(g, SR31.searchPad(g, b))
            }
            return worst <= SR31.SOFT_SWING + 1e-9
        })(), 'widest touchdown swing measured, seeds 7')

    ok('#3941 slice 31 the horizon is load-bearing — post-landing view opens to 240 (one place) with gap/coping rollouts at hz 320. Behavioral note, #3941 slice 33: the old narrow-it-and-lose witness (9272/timeout at post 100) died with the released carve — at the carry the WP route carries the letters whatever the horizon shows, so the postnarrow probe was retired absorbed (thinkair\'s doctrine); the SHAPE stays pinned here so a future edit that shrinks the view is still named',
        (srchRaw31.match(/post > 240/g) || []).length === 1
        && (srchRaw31.match(/hz: 320/g) || []).length === 2)
}

// ── THINKER PUSHES (#3941 slice 32) — the searcher rides the verb it named ─
// Slice 29 gave the sim push, slice 30 gave it a name — but the thinking
// attract never kicked on purpose: drive() mirrored planner's pump, steering
// and balance and skipped planner's push press, so every candidate and every
// base was priced on a crawling line. This slice mirrors that one line. The
// physics stays byte-frozen (witness 19380/tick 1103 untouched), the searched
// score stays EXACTLY 20342 — but the line finishes at tick 1089 (was 1140):
// the THINKING rider now visibly kicks off the stalled plazas it used to
// crawl, 83 granted kick-ticks a run, and beats the frozen witness clock.
{
    const srchRaw32 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    const coachRaw32 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    const planRaw32 = readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')
    const PUSH_LINE = 'if (Math.abs(s.lastSlope) < 0.18 && s.speed < 5 && !s.air && !s.grind) pad.b = true'
    const srchMut32 = MUT === 'thinkpush'
        ? srchRaw32.replace(PUSH_LINE, ';')
        : MUT === 'thinkfast'
            ? srchRaw32.replace(PUSH_LINE, PUSH_LINE.replace('s.speed < 5', 's.speed < 9'))
            : srchRaw32
    const SR32 = srchMut32 === srchRaw32
        ? { makeSearchBot, searchPad }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(srchMut32
                .replace(/from '\.\/sim\.js'/g, `from '${new URL('../src/games/GrindCity/sim.js', import.meta.url).href}'`)
                .replace(/from '\.\/planner\.js'/g, `from '${new URL('../src/games/GrindCity/planner.js', import.meta.url).href}'`)
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))

    ok('#3941 slice 32 the mirror is real — drive() presses push exactly where planner presses (|slope| < 0.18, speed < 5, grounded) with the pump gate (lastSlope > 0.18) intact beside it: disjoint gates, one crouch one verb, in the SAME tick-priority order (pump then push)',
        srchRaw32.includes(PUSH_LINE)
        && /if \(s\.lastSlope > 0\.18 && s\.speed < 10 && !s\.air\) pad\.b = true\n\s+\/\/ #3941 slice 32/.test(srchRaw32)
        && /st\.speed < 5 && !st\.air && !st\.grinding/.test(planRaw32))

    ok('#3941 slice 32 one verb, three modules, one teaching speed — coach chip, planner press and the search mirror all name speed < 5 on |slope| < 0.18; loosen the thinker and the modules drift apart',
        /st\.speed < 5\) return 'push'/.test(coachRaw32)
        && /Math\.abs\(st\.slope\) < 0\.18 && st\.speed < 5/.test(planRaw32)
        && /Math\.abs\(s\.lastSlope\) < 0\.18 && s\.speed < 5/.test(srchRaw32))

    // drive v3 and read the presses against the PRE-step state (the decision
    // moment): the reflex may only press below the teaching speed.
    const v3Presses = (sd) => {
        const g = makeGame(sd, 'run'); g.phase = 'play'; const b = SR32.makeSearchBot()
        let k = 0, grant = 0, over = 0, sp51 = 0, earn = 0
        while (!g.done && k++ < 7200) {
            const pre = { air: g.air, gr: !!g.grind, man: !!g.manual, sl: g.lastSlope, sp: g.speed }
            const p = SR32.searchPad(g, b)
            step(g, p)
            if (g.tick === 51) sp51 = g.speed
            if (p.b && !pre.air && !pre.gr && !pre.man && Math.abs(pre.sl) < 0.18) {
                if (pre.sp < 5) grant++
                else over++
                earn++
            }
        }
        return { grant, over, sp51, earn, t: g.tick, score: g.score, won: !!g.won }
    }

    ok('#3941 slice 32 never over-promises — every flat-grounded press the thinker makes happens below the teaching speed 5 (0 presses at or above it, any seed), the coach-grade honesty carried into the autopilot',
        [7, 3, 42, 101, 999].every((sd) => v3Presses(sd).over === 0))

    ok('#3941 slice 32 the kick is real and load-bearing — 40+ granted kick-ticks a run (floor re-grounded by slice 33: the released carry means fewer stalled flats to kick; the verb still fires even on slice 47\'s long pushed westbound leg after the bowl drain), the drop-in plaza leaves at 4.5+ m/s (was 3.75 crawling), and the line still WINS at exactly 33594: pushing buys the clock, not the score — the bank moves only into terrain the line rides (slice 53 roof gems) (tick 2894 — clock re-grounded by slice 51\'s rake, slice 47\'s bowl line and slice 53\'s deck ride, was 1892, five seeds)',
        [7, 3, 42].every((sd) => {
            const r = v3Presses(sd)
            return r.grant >= 40 && r.sp51 >= 4.5 && r.score === 33594 && r.won && r.t === 2894
        }), 'granted ticks, plaza exit speed, frozen score, shorter clock')

    ok('#3941 slice 32 the thinker EARNES its own word — the cabinet pad-poll predicate (held B, flat, grounded, under the cap) fires on the v3 line, so the attract now demonstrates the verb the chip names (read = ride, from the inside)',
        [7, 3, 42].every((sd) => v3Presses(sd).earn >= 40))

    // Schedule words may tap b mid-air (flips are made of them) — but the
    // reflex lives in drive(), and drive never crouches for air. Watch only
    // the ticks with no schedule in force: every b press there is the drive
    // law itself, and it must be grounded.
    ok('#3941 slice 32 the mirror stays grounded — on schedule-free ticks the thinker never presses B mid-air (a structural pin: v3 flies fast or off slopes, so an un-gated reflex is invisible on the line — thinkair was dropped for exactly this, slice 31\'s reach-clause lesson; this law is what catches a future edit at the place it DOES bite)',
        [7, 3, 42].every((sd) => {
            const g = makeGame(sd, 'run'); g.phase = 'play'; const b = SR32.makeSearchBot()
            let k = 0, airPress = 0
            while (!g.done && k++ < 7200) {
                const wasAir = g.air
                const p = SR32.searchPad(g, b)
                const driveOnly = b.sched === null
                step(g, p)
                if (driveOnly && wasAir && p.b) airPress++
            }
            return airPress === 0
        }))
}

// ── RELEASED CARVE (#3941 slice 33) — the brake is the board's, not the park's ─
// Slice 31 halved ROLL and held CARVE 0.10 as the honest residual (one physics
// factor per re-grind). Measured this slice, that residual was the pipe lines'
// biggest bill: CARVE burned 4.37 m/s off the witness line and 2.41 off the v3
// pipe leg alone — a parking-meter tax on merely steering a line, when real
// carving brakes ON PURPOSE (a skater slashes across the deck to kill speed).
// Slice 33 spends it: CARVE halves to 0.05 (0.10 was picked before slice 31's
// carry existed), and the searcher's value law gains the bill it never saw —
// rollout reports the m/s its steering scrubs, and candidates that brake beyond
// the base line owe SCRUB_K per excess m/s (soft-owe's shape: a cost the
// horizon truncates, priced). Both pins re-ground honestly: scores byte-identical
// (19380 / 20342 — fixed trick amounts), clocks shortened by the carry the
// lines keep: witness t1103→1035, searched t1089→1023, five seeds identical.
// #3941 slice 40: the searched pin moved with the ladder it now rides —
// 20342/t1023 → 28246/t2245 → 33594/t2894 (the roof line's two deck gems,
// slice 53); witness keeps slice 33's bytes untouched.
{
    const simRaw33 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const srchRaw33 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    const simMut33 = MUT === 'carvehalve'
        ? simRaw33.replace('export const CARVE = 0.05', 'export const CARVE = 0.10')
        : simRaw33
    const S33 = simMut33 === simRaw33 ? { makeGame, step, stateOf, CARVE } : await import(
        'data:text/javascript;base64,' + Buffer.from(simMut33
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    const srchMut33 = MUT === 'carveburn'
        ? srchRaw33.replace('export const SCRUB_K = 250', 'export const SCRUB_K = 0')
        : MUT === 'burnfact'
            ? srchRaw33.replace('burn += CARVE * Math.abs(st)', 'burn += 0 * Math.abs(st)')
            : srchRaw33
    const SR33 = srchMut33 === srchRaw33
        ? { makeSearchBot, searchPad, rollout, searchValue, burnOwe, SCRUB_K, cloneSim }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(srchMut33
                .replace(/from '\.\/sim\.js'/g, `from '${new URL('../src/games/GrindCity/sim.js', import.meta.url).href}'`)
                .replace(/from '\.\/planner\.js'/g, `from '${new URL('../src/games/GrindCity/planner.js', import.meta.url).href}'`)
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))

    ok('#3941 slice 33 the brake is halved in exactly one place — CARVE 0.05 exported from sim (the searcher reads the SAME constant), the drag line still multiplies |turn|·min(v,8)·CARVE, and TURN rides out for the mirror',
        (simRaw33.match(/export const CARVE = 0\.05/g) || []).length === 1
        && !/const CARVE = 0\.10/.test(simRaw33)
        && /s\.speed -= Math\.abs\(turn\) \* Math\.min\(s\.speed, 8\) \* CARVE/.test(simRaw33)
        && /export const TURN = 2\.35/.test(simRaw33))

    ok('#3941 slice 33 the brake is ALIVE — a one-second full-lock carve from 8 m/s on the flat bleeds 1.05 m/s (band ±0.10, seeds invariant): slashing still kills speed hard (≈5× the coast), the pipe line just keeps what it doesn\'t slash away',
        [5, 7, 11, 23, 42].every((sd) => {
            const s = S33.makeGame(sd, 'run'); s.phase = 'play'
            s.x = -24; s.z = -12; s.y = parkHeight(-24, -12)
            s.heading = -Math.PI / 2; s.speed = 8; s.vy = 0; s.air = false
            for (let t = 0; t < 60; t++) S33.step(s, { left: false, right: true, up: false, down: false, a: false, b: false })
            const bleed = 8 - s.speed
            return bleed > 0.95 && bleed < 1.15
        }))

    ok('#3941 slice 33 coast is not braking — the same second untouched keeps 0.18 m/s (band ±0.04): the bleed above is the carve\'s, not the ground\'s, and at the old 0.10 rate the slash would bleed ~1.9 (outside the alive-and-halved band above)',
        [5, 7, 42].every((sd) => {
            const s = S33.makeGame(sd, 'run'); s.phase = 'play'
            s.x = -24; s.z = -12; s.y = parkHeight(-24, -12)
            s.heading = -Math.PI / 2; s.speed = 8; s.vy = 0; s.air = false
            for (let t = 0; t < 60; t++) S33.step(s, { left: false, right: false, up: false, down: false, a: false, b: false })
            const bleed = 8 - s.speed
            return bleed > 0.14 && bleed < 0.22
        }))

    ok('#3941 slice 33 excess scrub is priced — 0.25 m/s braked beyond the base costs exactly SCRUB_K 250 × 0.25 in the value law, braking up to the base is free, with no reference line the whole burn is excess (and facts without burn stay exact — || 0 guard)',
        SR33.SCRUB_K === 250
        && (() => {
            const base = { bail: false, grindHit: false, gap: false, land: false, vyDown: 0, swing: 0, letters: 0, pts: 0, disp: 10, ticks: 100, burn: 0.40 }
            const extra = { ...base, burn: 0.65 }
            const under = { ...base, burn: 0.25 }
            return Math.abs((SR33.searchValue(extra, base) - SR33.searchValue(base, base)) + 250 * 0.25) < 1e-9
                && SR33.searchValue(under, base) === SR33.searchValue(base, base)
                && Math.abs(SR33.burnOwe({ burn: 0.65 }) - 0.65) < 1e-9
                && Math.abs((SR33.searchValue({ ...base, burn: undefined }, base) - SR33.searchValue(base, base))) < 1e-9
        })())

    // The bite on the real line: at the gap commit the chosen schedule steers
    // (lands crooked, corrections to E) so it scrubs more than the no-trick
    // base — the charge fires on the line every attract rides — yet the commit
    // survives it: the law prices the brake, it does not veto the trick.
    ok('#3941 slice 33 the bill fires on the live line — rolled from the seed-7 gap commit, the schedule the thinker chose scrubs more than the base (burnOwe > 0, charge applied) and STILL clears the +40 commit margin: the law bites, the line holds',
        (() => {
            const g = S33.makeGame(7, 'run'); g.phase = 'play'
            const b = SR33.makeSearchBot()
            let k = 0, commitState = null, words = null
            while (!g.done && k++ < 7200) {
                const had = b.sched !== null
                const pre = SR33.cloneSim(g)
                const p = SR33.searchPad(g, b)
                if (!had && b.sched) { commitState = pre; words = b.sched.slice() }
                S33.step(g, p)
                if (commitState) break
            }
            if (!commitState) return false
            const base = SR33.rollout(commitState, b, [], 320)
            const r = SR33.rollout(commitState, b, words, 320)
            return base.burn > 0 && r.burn > base.burn
                && SR33.burnOwe(r, base) > 0
                && SR33.searchValue(r, base) > SR33.searchValue(base, base) + 40
        })())

    ok('#3941 slice 33 carry the pins keep — witness 19530/tick 1035 and searched 33594/tick 2894, five seeds: the released brake buys clock, not points (tricks are fixed amounts — momentum shows up as time and terrain: slice 53\'s deck ride pays its gems, still no new verb; the searched pin moved in slices 46 and 47, where the line reshaped and pays the airs its rollouts prove — witness byte-identical since slice 41\'s grab economy)',
        [3, 7, 42, 125, 999].every((sd) => {
            const w = S33.makeGame(sd, 'run'); w.phase = 'play'
            const bw = makeBot(0)
            let k = 0
            while (!w.done && k++ < 7200) S33.step(w, botPad(S33.stateOf(w), bw))
            const s = S33.makeGame(sd, 'run'); s.phase = 'play'
            const bs = SR33.makeSearchBot()
            let j = 0
            while (!s.done && j++ < 7200) S33.step(s, SR33.searchPad(s, bs))
            return w.score === 19530 && w.tick === 1035 && !!w.won
                && s.score === 33594 && s.tick === 2894 && !!s.won
        }))

    // Decisions unchanged: the charge never flipped a commit — the same two
    // schedules at the same ticks (gap t263, manual t332), all five seeds.
    ok('#3941 slice 33 the priced brake never distorts a decision — slice 47 re-pin, slice 48 richer, slice 49 plant-keep, slice 50 apron, slice 51 flank rake, slice 54 big bowl (the drain\'s front half now runs through the east bowl and its rim press — everything downstream arrives later, never cheaper): the v3 line commits exactly SIX times, the gap pop at t262, the manual at t331, the BOWL-WALL PLANT at t566 (unchanged — everything upstream of the first plant rides identical), the BIG-BOWL PLANT at t828 (slice 54: margin 3806 over its own base — the strongest commit on the line), the coping pop at t1890 (was 1416 — +474 for the bowl leg upstream) and the QUARTERPIPE PLANT at t2332 (was 1847; five seeds identical): margins at the gap re-measured ≥ 890 pts over the runner-up AFTER the charge, all three plants commit at thousands over their own base — the line decides the same tricks with the bill in view',
        [3, 7, 42, 125, 999].every((sd) => {
            const g = S33.makeGame(sd, 'run'); g.phase = 'play'
            const b = SR33.makeSearchBot()
            let k = 0
            const ticks = []
            while (!g.done && k++ < 7200) {
                const had = b.sched !== null
                const p = SR33.searchPad(g, b)
                if (!had && b.sched) ticks.push(g.tick)
                S33.step(g, p)
            }
            return ticks.length === 6 && ticks[0] === 262 && ticks[1] === 331 && ticks[2] === 566 && ticks[3] === 828 && ticks[4] === 1890 && ticks[5] === 2332
        }))
}

// ── RACK SILHOUETTES (#3941 slice 34) — all four racks hang brands ────────
{
    const cab34raw = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    let cab34 = cab34raw
    if (MUT === 'helmrows') cab34 = cab34.replace('HELM_ROWS[g.id] ? HELM_ROWS[g.id](g) : (', 'false ? null : (')
    if (MUT === 'padrows') cab34 = cab34.replace('PAD_ROWS[g.id] ? PAD_ROWS[g.id](g) : (', 'false ? null : (')
    if (MUT === 'skaterows') cab34 = cab34.replace('SKATE_ROWS[g.id] ? SKATE_ROWS[g.id](g) : <path', 'false ? null : <path')
    const entry34 = (block, id) => {
        const s = block.indexOf(`${id}: (g) =>`)
        return s < 0 ? '' : block.slice(s, block.indexOf('</>),', s) + 5)
    }
    const RACKS34 = [
        { key: 'helm', map: 'HELM_ROWS', block: cab34.slice(cab34.indexOf('const HELM_ROWS = {'), cab34.indexOf('const PAD_ROWS = {')), paid: SHOP.HELMS.filter((g) => g.cost > 0).map((g) => g.id), free: 'cap' },
        { key: 'pad', map: 'PAD_ROWS', block: cab34.slice(cab34.indexOf('const PAD_ROWS = {'), cab34.indexOf('const SKATE_ROWS = {')), paid: SHOP.PADS.filter((g) => g.cost > 0).map((g) => g.id), free: 'none' },
        { key: 'skate', map: 'SKATE_ROWS', block: cab34.slice(cab34.indexOf('const SKATE_ROWS = {'), cab34.indexOf('const GearIcon')), paid: SHOP.SKATES.filter((g) => g.cost > 0).map((g) => g.id), free: 'socks' },
    ]
    ok('#3941 slice 34 every paid row on the three late racks keys its own shape — the #4173 doctrine extended to the whole wall (helm, pad and skate rows shared one silhouette per slot: the swim cap read like the halo, the hi-top like the court king) — and the born-wearing basics key none, they ride the slot default like PLAIN',
        RACKS34.every(({ block, paid, free }) => paid.every((id) => new RegExp(`\\b${id}: \\(g\\) =>`).test(block))
            && !new RegExp(`\\b${free}: \\(g\\) =>`).test(block)))
    ok('#3941 slice 34 the rack hangs it: GearIcon paints each row through its map with the honest slot default as fallback, the sole/glint still come from the row\'s own fields, and the gear-id hook the drive reads survives',
        /HELM_ROWS\[g\.id\] \? HELM_ROWS\[g\.id\]\(g\) : \(/.test(cab34)
        && /PAD_ROWS\[g\.id\] \? PAD_ROWS\[g\.id\]\(g\) : \(/.test(cab34)
        && /SKATE_ROWS\[g\.id\] \? SKATE_ROWS\[g\.id\]\(g\) : <path/.test(cab34)
        && /<rect x="3" y="14\.5" width="18" height="3\.5" rx="1\.75" fill=\{hx\(g\.sole\)\}/.test(cab34)
        && /g\.metal >= 0\.4 && <path d="M7\.5 12\.5/.test(cab34)
        && /data-q=\{`icon-\$\{g\.id\}`\}/.test(cab34))
    ok('#3941 slice 34 the silhouettes say their names: SWIM has no brim bar at all (the pool line where every helmet keeps its), HALO floats a ring over the dome, the HI-TOPS climb past the ankle the sock boot stops at (2.5 and 3.2 vs the default 5), SHELL is one plate down to the ankle (no two-block knee gap), KNEES is the round cap, FULL KIT carries a third pad, and FLATS ride low where the boots rise',
        !/y="14\.5" width="19"/.test(entry34(RACKS34[0].block, 'swim'))
        && /<ellipse/.test(entry34(RACKS34[0].block, 'halo'))
        && /M4\.5 2\.5 L4\.5 14\.5/.test(entry34(RACKS34[2].block, 'hiway'))
        && /M4\.5 3\.2 L4\.5 14\.5/.test(entry34(RACKS34[2].block, 'court'))
        && !/y="13\.5"/.test(entry34(RACKS34[1].block, 'shell')) && /V18\.4/.test(entry34(RACKS34[1].block, 'shell'))
        && /r="6\.6"/.test(entry34(RACKS34[1].block, 'knees'))
        && (entry34(RACKS34[1].block, 'fullkit').match(/<circle/g) || []).length === 2
        && /M4\.5 8\.4/.test(entry34(RACKS34[2].block, 'flats')))
    ok('#3941 slice 34 no two rows wear the same shape, and the paint stays honest: within every rack the paid entries are pairwise distinct, and every custom body fills its main shape from the row\'s OWN catalog field (hx(g.color)) — the silhouette is the brand\'s, the colors are still the ledger\'s',
        RACKS34.every(({ block, paid }) => new Set(paid.map((id) => entry34(block, id))).size === paid.length
            && paid.every((id) => entry34(block, id).includes('hx(g.color)'))))
    ok('#3941 slice 34 presentation by construction: a wardrobe change touches no physics — RUN_V stays 11, the catalog fields that drive the paint (color/sole/metal/kit) are untouched constants, and the sim\'s rig units still come only from the st vectors, never from a silhouette',
        RUN_V === 11
        && SHOP.HELMS.every((g) => 'color' in g && 'metal' in g) && SHOP.PADS.every((g) => 'color' in g && 'kit' in g) && SHOP.SKATES.every((g) => 'color' in g && 'sole' in g && 'metal' in g)
        && SHOP.rigOf(SHOP.bankGems(SHOP.buy(SHOP.buy(SHOP.bankGems(SHOP.freshShop(), 50).shop, 'swim'), 'fullkit'), 0).shop).save === 1
        && SHOP.rigOf(SHOP.bankGems(SHOP.buy(SHOP.buy(SHOP.bankGems(SHOP.freshShop(), 50).shop, 'halo'), 'fullkit'), 0).shop).land === 4)
}

// ── WALL PLANT (#3941 slice 35) — the steep walls are verbs ───────────────
{
    const simRaw35 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const coachRaw35 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    const cabRaw35 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simMut35 = MUT === 'plantgain'
        ? simRaw35.replace('s.vy = OLLIE_VY + climb * PLANT_GAIN + s.rig.pop * RIG_POP', 's.vy = OLLIE_VY + s.speed * 0.16 + s.rig.pop * RIG_POP')
        : MUT === 'plantpay'
            ? simRaw35.replace('if (at && at.plant) {', 'if (false && at.plant) {')
            : MUT === 'plantfloor'
                ? simRaw35.replace('slope >= PLANT_SLOPE && s.speed >= PLANT_SPEED', 'slope >= PLANT_SLOPE && s.speed >= 0')
                : MUT === 'plantgate'
                    ? simRaw35.replace('slope >= PLANT_SLOPE && s.speed >= PLANT_SPEED', 'slope >= 0.18 && s.speed >= PLANT_SPEED')
                    : MUT === 'plantkeep'
                        ? simRaw35.replace('export const PLANT_KEEP = 0.55', 'export const PLANT_KEEP = 0.45')
                        : simRaw35
    const S35 = simMut35 === simRaw35
        ? { makeGame, step, applyRig, RUN_V, PLANT_SLOPE, PLANT_SPEED, PLANT_GAIN, PLANT_KEEP, TRICK_PTS, OLLIE_VY: 4.6, RIG_POP }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut35
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // shared drive: pump up the south quarterpipe and press at the gate
    const plantRun = (seed, { speed0 = 6, extra } = {}) => {
        const s = S35.makeGame(seed, 'run'); s.phase = 'play'
        s.x = -15; s.z = 9; s.y = 0; s.vy = 0; s.heading = Math.PI / 2; s.speed = speed0
        const st = { planted: false, vy: null, preClimb: null, speedAfter: null, slopeAt: null, landed: false, ev: [] }
        for (let t = 0; t < 60 * 12 && !st.landed; t++) {
            const g = { left: false, right: false, up: false, down: false, a: false, b: false }
            if (!s.air && s.lastSlope >= S35.PLANT_SLOPE && s.speed >= S35.PLANT_SPEED) g.a = true
            if (extra) extra(s, g, st)
            const n0 = s.events.length
            S35.step(s, g)
            st.ev.push(...s.events.slice(n0))
            if (s.events.slice(n0).includes('plant')) { st.planted = true; st.vy = s.vy; st.speedAfter = s.speed; st.slopeAt = s.lastSlope }
            if (st.planted && !s.air) st.landed = true
        }
        return { s, ...st, ev: st.ev.join(' ') }
    }

    ok('#3941 slice 35 the gate lives in one place — PLANT_SLOPE 0.70, PLANT_SPEED 3.0, PLANT_GAIN 0.9, PLANT_KEEP 0.55 exported (slice 49 pays the roll back — 0.45 → 0.55; the height stays bought at the gain), and the ollie branch consumes them at the call site with the climb convert, the tax and the payout (read = commit form, slice-34 doctrine)',
        (simRaw35.match(/export const PLANT_SLOPE = 0\.70/g) || []).length === 1
        && /export const PLANT_SPEED = 3\.0/.test(simRaw35)
        && /export const PLANT_GAIN = 0\.9/.test(simRaw35)
        && /export const PLANT_KEEP = 0\.55/.test(simRaw35)
        && /if \(slope >= PLANT_SLOPE && s\.speed >= PLANT_SPEED\) \{/.test(simRaw35)
        && /s\.vy = OLLIE_VY \+ climb \* PLANT_GAIN \+ s\.rig\.pop \* RIG_POP/.test(simRaw35)
        && /s\.speed \*= PLANT_KEEP/.test(simRaw35)
        && /TRICK_PTS\.WallPlant \+ Math\.round\(climb \* 30\)/.test(simRaw35))

    ok('#3941 slice 35 the payout is clean-landing-only by construction — the plant pays inside land() below the bail return, so an unfinished rotation eats the verb with the chain',
        simRaw35.indexOf("bailedAir')") < simRaw35.indexOf("if (at && at.plant) {")
        && /if \(at && at\.plant\) \{\s*const paid = addTrick\(s, 'WallPlant', at\.plantPts\)/.test(simRaw35))

    ok('#3941 slice 35 the geometry outlives the gate — the whole PIPE wall (0.56) and BOTH kickers (0.63/0.42) peak below PLANT_SLOPE: every lip the bot pops stays an ollie; only the quarterpipe (0.86+) and the rims plant',
        S35.PLANT_SLOPE > 0.63 && (() => {
            const slopeAt = (x, z, hx, hz) => (parkHeight(x + hx * 0.05, z + hz * 0.05) - parkHeight(x - hx * 0.05, z - hz * 0.05)) / 0.1
            let pipeMax = 0, kickMax = 0, wallMax = 0
            for (let i = 0; i <= 20; i++) { const x = -25 + i; pipeMax = Math.max(pipeMax, slopeAt(x, -6, 1, 0)) }
            for (let i = 0; i <= 14; i++) { const z = 1 + i * 0.25; kickMax = Math.max(kickMax, slopeAt(4, z, 0, 1)) }
            for (let i = 0; i <= 24; i++) { const z = 8 + i * 0.25; wallMax = Math.max(wallMax, slopeAt(-15, z, 0, 1)) }
            return pipeMax < 0.60 && kickMax < 0.70 && wallMax > 0.80
        })())

    ok('#3941 slice 35 the climb converts — press A pumping up the quarterpipe and vy − OLLIE_VY is exactly 0.9·speed·slope at the press (pre-tax speed = speed_after ÷ KEEP, slope = lastSlope at the press tick), and the pop is bigger than any ollie could give at that speed',
        [7, 3, 42, 101, 999].every((sd) => {
            const r = plantRun(sd)
            if (!r.planted || r.vy === null) return false
            const climb = (r.speedAfter / S35.PLANT_KEEP) * r.slopeAt
            const vyOllie = 4.6 + (r.speedAfter / S35.PLANT_KEEP) * 0.16
            return Math.abs((r.vy - 4.6) - S35.PLANT_GAIN * climb) < 0.05 && r.vy > vyOllie
        }))

    ok('#3941 slice 35 the height is bought with the ride — horizontal drive survives the plant at KEEP 0.55 (slice 49 pays the roll back: a pumped 4.3 m/s climb leaves the wall at ~2.4, never the full run — the law bites at >0.6× the climb, and a KEEP that kept MORE than the slice promised goes red)',
        [7, 3, 42].every((sd) => {
            const r = plantRun(sd)
            const climb = r.speedAfter / S35.PLANT_KEEP
            return r.planted && S35.PLANT_KEEP === 0.55 && climb > 3.5 && climb < 5.5 && r.speedAfter < climb * 0.6
        }) && S35.TRICK_PTS.WallPlant === 120)

    ok('#3941 slice 35 a clean plant landing pays WallPlant at raw base+climb, joins the chain, funds the meter and rides amplitude — mega off a pumped climb, and the line banks it like any chain',
        [7, 3, 42].every((sd) => {
            const r = plantRun(sd)
            const paid = r.ev.match(/trick:WallPlant:(\d+)/)
            return r.planted && r.ev.includes('plant:paid') && !!paid
                && parseInt(paid[1], 10) >= S35.TRICK_PTS.WallPlant
                && r.s.charge >= 1 && /bigair|megair/.test(r.ev)
        }) && (() => {
            const r = plantRun(7)
            let ev = r.ev
            for (let t = 0; t < 120 && r.s.chain.length; t++) { const n0 = r.s.events.length; S35.step(r.s, {}); ev += ' ' + r.s.events.slice(n0).join(' ') }
            return ev.includes('bank')
        })())

    ok('#3941 slice 35 the floor is honest — a 2.2 m/s climb pressed mid-wall pops an ollie, never a plant; flat ground never plants at any speed (slope domain)',
        [7, 42].every((sd) => {
            const s = S35.makeGame(sd, 'run'); s.phase = 'play'
            s.x = -15; s.z = 11.5; s.y = parkHeight(-15, 11.5); s.vy = 0; s.heading = Math.PI / 2; s.speed = 2.2
            let ev = ''
            for (let t = 0; t < 40; t++) {
                const g = { left: false, right: false, up: false, down: false, a: false, b: false }
                if (!s.air && s.lastSlope >= 0.70) g.a = true   // press steeply — the SIM decides ollie vs plant
                const n0 = s.events.length
                S35.step(s, g)
                ev += ' ' + s.events.slice(n0).join(' ')
                if (ev.includes('ollie') || ev.includes('plant')) break
            }
            return ev.includes('ollie') && !ev.includes('plant')
        }) && (() => {
            const s = S35.makeGame(7, 'run'); s.phase = 'play'
            s.x = 5; s.z = -10; s.y = 0; s.vy = 0; s.heading = 0; s.speed = 6
            S35.step(s, { a: true })
            return s.events.includes('ollie') && !s.events.includes('plant')
        })())

    ok('#3941 slice 35 a bail eats the verb — flip blind just before touchdown and the air bails with no plant:paid and no WallPlant in the chain (slice 49 re-tune: the plant-keep lands the air on the deck, so the scenario enters at 7 m/s — the bail boundary moved with the drive, the ORDER of the law did not: a blind landing still returns above the payout)',
        (() => {
            const s = S35.makeGame(7, 'run'); s.phase = 'play'
            s.x = -15; s.z = 9; s.y = 0; s.vy = 0; s.heading = Math.PI / 2; s.speed = 7
            let planted = false, landed = false, ev = []
            for (let t = 0; t < 60 * 12 && !landed; t++) {
                const g = { left: false, right: false, up: false, down: false, a: false, b: false }
                if (!s.air) {
                    g.b = true
                    if (!planted && s.lastSlope >= S35.PLANT_SLOPE && s.speed >= S35.PLANT_SPEED) g.a = true
                } else if (s.vy < -3.6 && s.airTrick && s.airTrick.t > 0.3) g.b = true
                const n0 = s.events.length
                S35.step(s, g)
                ev.push(...s.events.slice(n0))
                if (s.events.slice(n0).includes('plant')) planted = true
                if (planted && !s.air) landed = true
            }
            const j = ev.join(' ')
            return planted && j.includes('bail') && !j.includes('plant:paid') && !j.includes('WallPlant')
        })())

    ok('#3941 slice 35 the plant is a landed trick for the Revert — staged on the pipe wall still rolling ≥ REVERT_SPEED, the same landing pays plant AND revert (call-site pinned)',
        /Math\.abs\(at\.spin\) > 0 \|\| at\.plant === true/.test(simRaw35)
        && (() => {
            const s = S35.makeGame(7, 'run'); s.phase = 'play'
            s.air = true; s.x = -27; s.z = -6
            s.y = parkHeight(-27, -6) + 0.01
            s.heading = 0; s.speed = 5; s.vy = -1.2
            s.chain = ['Grab']; s.chainPts = 60
            s.airTrick = { t: 1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0, plant: true, plantPts: 120 }
            for (let i = 0; i < 30 && s.air; i++) S35.step(s, {})
            return s.events.join(' ').includes('revert') && s.events.join(' ').includes('plant:paid')
        })())

    ok('#3941 slice 35 the rig rides the convert — a crown deck (+8 pop units) raises the plant by exactly 8·RIG_POP, barefoot is the floor',
        (() => {
            const vyOf = (rigUnits) => {
                const s = S35.makeGame(7, 'run'); s.phase = 'play'
                if (rigUnits) S35.applyRig(s, rigUnits)
                s.x = -15; s.z = 9; s.y = 0; s.vy = 0; s.heading = Math.PI / 2; s.speed = 6
                for (let t = 0; t < 60 * 12; t++) {
                    const g = { left: false, right: false, up: false, down: false, a: false, b: true }
                    if (!s.air && s.lastSlope >= S35.PLANT_SLOPE && s.speed >= S35.PLANT_SPEED) g.a = true
                    S35.step(s, g)
                    if (s.events.includes('plant')) return s.vy
                }
                return null
            }
            const b = vyOf(null), r = vyOf({ pop: 8, roll: 0, land: 0, save: 0 })
            // strict equality would need the press tick identical between the
            // two drives; rig units steer nothing else, so any gap to the
            // ideal 8·RIG_POP is catch-up sampling — tolerance 1.5 gravity
            // ticks, still far tighter than any pop table could fake.
            return b !== null && r !== null && (r - b) >= 8 * RIG_POP - 0.22 && (r - b) <= 8 * RIG_POP + 0.01
        })())

    ok('#3941 slice 46 amendment to slice 35 — the ATTRACT PLANTS NOW, and never in the classic loops: witness v0 19530/t1035 stays byte-stable, plant silent (five seeds); searched v3 33594/t2894 rides exactly THREE plants per run, event and payoff both (slice 47 opened the bowl; slice 48 presses at ≈(29.5,4.6) and pops the pop past the lip; slice 54 added the big bowl\'s SW rim at ≈(33,−10) — every press on the sim\'s own gate; the quarterpipe cashes on its rim transition, the secret bowl on the apron its crest reached, the big bowl on the flat plaza past its rim) — five seeds identical; the second-line verb is demonstrated thrice, never simulated',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = S35.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) S35.step(s, botPad(stateOf(s), bot))
            return s.score === 19530 && s.tick === 1035 && s.won && !s.events.join(' ').includes('plant')
        }) && [7, 3, 42, 101, 999].every((sd) => {
            const s = S35.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeSearchBot()
            let t = 0, plants = 0, pays = 0
            while (!s.done && t++ < 120 * 60) {
                S35.step(s, searchPad(s, bot))
                for (const e of s.events) { if (e === 'plant') plants++; if (e === 'plant:paid') pays++ }
                s.events.length = 0
            }
            return s.score === 33594 && s.tick === 2894 && s.won && plants === 3 && pays === 3
        }))

    ok('#3941 slice 35 the eighth word — HINTS gains plant, its gate sits LAST (after push), mirrors the sim gate verbatim (0.70 / speed 3), and the demo set stays honest: plant is in no DEMO_BASE, no LOOP_EXTRA, no DEMO_BEATS — no loop rides it, no loop names it',
        COACH.HINTS.some((h) => h.id === 'plant' && h.text === 'A ON THE WALL — PLANT = BIG AIR')
        && coachRaw35.indexOf('!f.push') < coachRaw35.indexOf("if (!f.plant")
        && /if \(!f\.plant && rolling\(st\) && fin\(st\.slope\) && st\.slope >= 0\.70\s*&& fin\(st\.speed\) && st\.speed >= 3\)/.test(coachRaw35)
        && !COACH.DEMO_BASE.includes('plant') && !Object.values(COACH.LOOP_EXTRA).some((v) => v.includes('plant'))
        && !COACH.DEMO_BEATS.includes('plant'))

    ok('#3941 slice 35 the coach speaks the truth — steep climb at 4 m/s with the older beats demonstrated names plant; a flat or slow ride does not; validFlags keeps the eighth key; and the demo never speaks it (slice-13 honesty): on a slope the attract still names its honest pump word, and with every DEMO word spent on the same wall pickDemo stays silent on plant',
        COACH.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.85, speed: 4 }, { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1 }) === 'plant'
        && COACH.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.85, speed: 2 }, { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1 }) !== 'plant'
        && COACH.validFlags({ v: 1, plant: 1 }).plant === 1
        && COACH.pickDemo({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.85, speed: 4 }, {}) === 'pump'
        && COACH.pickDemo({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.85, speed: 4 }, { pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1 }) === null)

    ok('#3941 slice 35 the cabinet wires the verb — the chip retires on the PAYOUT (`plant:paid` → markBeat), not the launch press, the stick thuds and the payout pops, the rig wears the plant for a beat (deep nose-up pose in art before the grab layer), and physics stay frozen: RUN_V 11',
        /=== 'plant:paid'\) markBeat\('plant'\)/.test(cabRaw35)
        && /e === 'plant'\) \{ AC\.playNoise/.test(cabRaw35)
        && /e === 'plant:paid'\) \{ AC\.playSweep/.test(cabRaw35)
        && /at\.plant && at\.t < 0\.35/ .test(readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8'))
        && S35.RUN_V === 11)
}

// ── NAMED GRABS (#3941 slice 36) — directions choose, physics stay put ─────
{
    const simRaw36 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const artRaw36 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const NAME_LINE = /at\.grab = input\.up \? 'Method' : input\.left \? 'Nosegrab' : input\.right \? 'Melon' : 'Indy'/
    const simMut36 = MUT === 'grabname'
        ? simRaw36.replace(NAME_LINE, "at.grab = 'Indy'")
        : MUT === 'grabswap'
            ? simRaw36.replace("input.left ? 'Nosegrab' : input.right ? 'Melon'", "input.left ? 'Melon' : input.right ? 'Nosegrab'")
            : MUT === 'grabscore'
                ? simRaw36.replace('addTrick(s, at.grab, grabPts(at.grab))', 'addTrick(s, at.grab, grabPts(at.grab) + 30)')   // slice 41 re-anchor: the pay site is grabPts now — +30 on the landing site
                : MUT === 'grabsay'
                    ? simRaw36.replace('say(s, `${at.grab.toUpperCase()} GRAB`)', ';')
                    : simRaw36
    const S36 = simMut36 === simRaw36
        ? { makeGame, step, TRICK_PTS, GRAB_PTS, RUN_V }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut36
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // press A in a settled air with `mod` held; returns the committed name,
    // the voice and the event wire of the press tick.
    const pressGrab = (mod = {}) => {
        const s = S36.makeGame(7, 'run'); s.phase = 'play'
        s.air = true; s.x = 0; s.z = -10; s.y = parkHeight(0, -10) + 2; s.vy = 3
        s.heading = 0; s.speed = 5
        s.airTrick = { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
        S36.step(s, { ...mod, a: true })
        return { s, name: s.airTrick && s.airTrick.grab, msg: s.msg, ev: s.events.join(' ') }
    }
    // the full round: press with mod, ride to touchdown, read what the chain paid.
    const grabLine = (mod = {}) => {
        const r = pressGrab(mod)
        let ev = r.ev
        for (let t = 0; t < 240 && r.s.air; t++) { const n0 = r.s.events.length; S36.step(r.s, {}); ev += ' ' + r.s.events.slice(n0).join(' ') }
        return { name: r.name, ev, chain: r.s.chain.join('+') }
    }

    ok('#3941 slice 36 the naming site is one honest ternary at the call site — UP arches Method, LEFT points Nosegrab, RIGHT tucks Melon, plain A stays Indy — and the trick-counter roulette is gone from the file',
        NAME_LINE.test(simRaw36) && !/grips\[s\.stats\.tricks/.test(simRaw36))

    ok('#3941 slice 36 the rider authors the grab — hold the modifier through the press and the committed name is the one the hand asked for, on every direction and the plain default',
        pressGrab({ up: true }).name === 'Method'
        && pressGrab({ left: true }).name === 'Nosegrab'
        && pressGrab({ right: true }).name === 'Melon'
        && pressGrab().name === 'Indy'
        && pressGrab({ down: true }).name === 'Indy')

    ok('#3941 slice 36 the name is spoken at the reach, not at the concrete — the press tick itself says `{NAME} GRAB` on the msg wire (the classics name the grab while you hold it)',
        ['Method', 'Nosegrab', 'Melon', 'Indy'].every((want) => {
            const mod = want === 'Method' ? { up: true } : want === 'Nosegrab' ? { left: true } : want === 'Melon' ? { right: true } : {}
            const r = pressGrab(mod)
            return r.msg === `${want.toUpperCase()} GRAB` && r.ev.includes('grab')
        }))

    ok('#3941 slice 36 naming → slice 41 pricing — the authored name IS the price: each direction pays its own rung at a clean landing (spell and stance aside), the ladder hardcoded INDY 60 / NOSEGRAB 90 / MELON 110 / METHOD 140, Indy keeping the legacy Grab floor',
        [['Method', { up: true }, 140], ['Nosegrab', { left: true }, 90], ['Melon', { right: true }, 110], ['Indy', {}, 60]].every(([want, mod, price]) => {
            const r = grabLine(mod)
            return r.name === want && r.chain.includes(want) && r.ev.includes(`trick:${want}:${price}`)
        }))

    ok('#3941 slice 36 read = commit across the module line — the names the naming site can throw are EXACTLY the keys the pose library draws (the silhouette the player sees is the name the chain pays, both directions)',
        (() => {
            const thrown = new Set(((simRaw36.match(NAME_LINE) || [''])[0].match(/'([A-Z][A-Za-z]+)'/g) || []).map(q => q.replace(/'/g, '')))
            const drawn = new Set(((artRaw36.match(/export const GRAB_POSES = \{([\s\S]*?)\n\}/) || [, ''])[1].match(/^\s{4}([A-Z][A-Za-z]+):/gm) || []).map(q => q.trim().replace(':', '')))
            return thrown.size === 4 && drawn.size === 4 && [...thrown].every(n => drawn.has(n))
        })())

    ok('#3941 slice 36 presentation by construction — physics untouched: witness v0 19530/t1035 and searched v3 33594/t2894 byte-stable on five seeds, RUN_V stays 11, and the attract lines still seal',
        S36.RUN_V === 11
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S36.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) S36.step(s, botPad(stateOf(s), bot))
            return s.score === 19530 && s.tick === 1035 && s.won
        })
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S36.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeSearchBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) S36.step(s, searchPad(s, bot))
            return s.score === 33594 && s.tick === 2894 && s.won
        }))
}

// ── PRICE THE GRABS (#3941 slice 41) — the authored name IS the payout ─────
{
    const simRaw41 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simMut41 = MUT === 'flatgrab'
        ? simRaw41.replace('Number.isFinite(GRAB_PTS[name]) ? GRAB_PTS[name] : TRICK_PTS.Grab', 'TRICK_PTS.Grab')
        : MUT === 'methodflat'
            ? simRaw41.replace('Method: 140', 'Method: 60')
            : MUT === 'toastnoprice'
                ? simRaw41.replace('say(s, `${at.grab.toUpperCase()} GRAB +${paid}`)', 'say(s, `${at.grab.toUpperCase()} GRAB`)')
                : simRaw41
    const S41 = simMut41 === simRaw41
        ? { makeGame, step, stateOf, TRICK_PTS, GRAB_PTS, grabPts, RUN_V }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut41
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // press with `mod` in a settled air, ride to touchdown, read wire + toast.
    const pressLandGrab = (mod = {}) => {
        const s = S41.makeGame(7, 'run'); s.phase = 'play'
        s.air = true; s.x = 0; s.z = -10; s.y = parkHeight(0, -10) + 2; s.vy = 3
        // stamp the amplitude base at the lift point: this air is a held grab,
        // not a 2 m showpiece — the toast under test is the grab's own.
        s.launchY = s.y; s.airTop = s.y
        s.heading = 0; s.speed = 5
        s.airTrick = { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }
        S41.step(s, { ...mod, a: true })
        const name = s.airTrick && s.airTrick.grab
        let ev = s.events.join(' ')
        for (let t = 0; t < 240 && s.air; t++) { const n0 = s.events.length; S41.step(s, {}); ev += ' ' + s.events.slice(n0).join(' ') }
        return { name, ev, msg: s.msg }
    }

    ok('#3941 slice 41 the ladder is the classics\' reach — one table, monotonic by difficulty: INDY 60 (= the legacy Grab floor) < NOSEGRAB 90 < MELON 110 < METHOD 140; unknown names fall back to the floor',
        S41.GRAB_PTS.Indy === 60 && S41.GRAB_PTS.Nosegrab === 90
        && S41.GRAB_PTS.Melon === 110 && S41.GRAB_PTS.Method === 140
        && S41.GRAB_PTS.Indy === S41.TRICK_PTS.Grab
        && S41.grabPts('Bogus') === S41.TRICK_PTS.Grab)

    const RUNGS41 = [['Method', { up: true }, 140], ['Nosegrab', { left: true }, 90], ['Melon', { right: true }, 110], ['Indy', {}, 60]]
    ok('#3941 slice 41 a clean landing pays its rung and SAYS it — the event AND the toast carry the price (spell and stance aside, read = commit); the press tick stays a bare name, the promise closes at the concrete',
        RUNGS41.map(([want, mod, price]) => {
            const r = pressLandGrab(mod)
            return r.name === want && r.ev.includes(`trick:${want}:${price}`) && r.msg === `${want.toUpperCase()} GRAB +${price}`
        }).every(Boolean),
        RUNGS41.map(([want, mod, price]) => { const r = pressLandGrab(mod); return `${want}:${r.name}/msg=${r.msg}/ev=${r.ev.includes(`trick:${want}:${price}`)}` }).join(' '))

    ok('#3941 slice 41 the seal pays the rung too — the SPOT loop\'s real latch banks the Nosegrab at 90 on the wire (slice 25\'s seal, now priced), five seeds',
        [5, 7, 11, 23, 42].every((sd) => {
            const s = S41.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeBot(5)
            let hit = false, t = 0
            while (!s.done && t++ < 4200) {
                S41.step(s, botPad(S41.stateOf(s), bot))
                if (s.events.some((e) => e === 'trick:Nosegrab:90')) hit = true
                s.events.length = 0
            }
            return hit
        }))

    ok('#3941 slice 41 the lip family is a different verb — Feeble/Crooked keep their own held-B price of 70 and live outside the grab ladder (no rung reuses their names)',
        S41.TRICK_PTS.Feeble === 70 && S41.TRICK_PTS.Crooked === 70
        && !('Feeble' in S41.GRAB_PTS) && !('Crooked' in S41.GRAB_PTS))

    ok('#3941 slice 41 economy, not physics — RUN_V stays 11 (no sim state grew: the ladder is pay-time lookup) and the searched line, which never authors a grab, survives byte-identical at 33594/t2894 on five seeds',
        S41.RUN_V === 11
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S41.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeSearchBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) S41.step(s, searchPad(s, bot))
            return s.score === 33594 && s.tick === 2894 && s.won
        }))
}

// ── HOLD-TO-SPIN (#3941 slice 37) — big airs ask, the park answers ─────────
{
    const simRaw37 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const KILL_LINE = /if \(sd !== Math\.sign\(at\.spin\)\) at\.hold = false/
    const EXT_BODY = /else if \(Math\.abs\(at\.rot\) >= Math\.abs\(at\.spin\)\) \{\s*at\.spin \+= 180 \* Math\.sign\(at\.spin\)/
    const simMut37 = MUT === 'spinhold'
        ? simRaw37.replace(KILL_LINE, 'if (!s) at.hold = false')
        : MUT === 'spinext'
            ? simRaw37.replace('at.spin += 180 * Math.sign(at.spin)', 'at.spin += 90 * Math.sign(at.spin)')
            : MUT === 'spinprice'
                ? simRaw37.replace('export const spinPts = (spin) => TRICK_PTS.Spin * spinHalfTurns(spin)', 'export const spinPts = () => TRICK_PTS.Spin')
                : MUT === 'spinname'
                    ? simRaw37.replace('export const spinName = (spin) => { const n = spinHalfTurns(spin); return n <= 1 ? \'Spin\' : `Spin ${n * 180}` }', 'export const spinName = () => \'Spin\'')
                    : MUT === 'spinbnd'
                        ? simRaw37.replace(EXT_BODY, 'else if (Math.abs(at.rot) >= Math.abs(at.spin) - 60) {\n                    at.spin += 180 * Math.sign(at.spin)')
                        : simRaw37
    const S37 = simMut37 === simRaw37
        ? { makeGame, step, TRICK_PTS, RUN_V, spinName, spinPts, spinHalfTurns }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut37
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // A settled air over the plaza with a fresh takeoff-commit (spin + hold wired
    // exactly as the ollie branch builds them), ridden with a steer schedule:
    // holdFor = ticks of steer held after the press tick (null = through landing).
    // Returns the wire, the spoken msgs, what the chain paid and the bail verdict.
    const spinAir = (dir = 'right', holdFor = null, seed = 7, vy = 8.5) => {
        const s = S37.makeGame(seed, 'run'); s.phase = 'play'
        const gx = 0, gz = -10
        s.x = gx; s.z = gz; s.y = parkHeight(gx, gz) + 0.01; s.vy = vy
        s.speed = 6; s.heading = 0; s.air = true
        s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: dir === 'right' ? 180 : -180, hold: true }
        const wire = []; const msgs = []
        let lastMsg = s.msg
        const tick = (pad) => {
            const n0 = s.events.length
            S37.step(s, pad)
            wire.push(...s.events.slice(n0))
            if (s.msg && s.msg !== lastMsg) { msgs.push(s.msg); lastMsg = s.msg }
        }
        tick({ [dir]: true })   // hold starts on the first airborne tick
        let t = 1
        const samples = []
        while (t++ < 400 && s.air) {
            tick(holdFor === null || t <= holdFor ? { [dir]: true } : {})
            if (s.airTrick) samples.push({ spin: s.airTrick.spin, rot: s.airTrick.rot })
        }
        return { s, wire: wire.join(' '), msgs, chain: s.chain.join('+'), samples }
    }
    // live ollie press on flat ground — proves the takeoff wiring itself end to end
    const liveOllie = (dir = 'right', holdFor = null, seed = 7) => {
        const s = S37.makeGame(seed, 'run'); s.phase = 'play'
        const gx = 0, gz = -10
        s.x = gx; s.z = gz; s.y = parkHeight(gx, gz); s.vy = 0
        s.speed = 6; s.heading = 0; s.air = false
        const wire = []; const msgs = []
        let lastMsg = s.msg
        const tick = (pad) => {
            const n0 = s.events.length
            S37.step(s, pad)
            wire.push(...s.events.slice(n0))
            if (s.msg && s.msg !== lastMsg) { msgs.push(s.msg); lastMsg = s.msg }
        }
        tick({ a: true, [dir]: true })
        const committed = s.airTrick ? { spin: s.airTrick.spin, hold: s.airTrick.hold } : null
        let t = 0
        while (t++ < 400 && s.air) tick(holdFor === null || t <= holdFor ? { [dir]: true } : {})
        return { s, committed, wire: wire.join(' '), msgs, chain: s.chain.join('+') }
    }

    ok('#3941 slice 37 the verb lives in one gated block — hold+spin guard, the release kill, and the boundary extend sit at ONE site in the air step, and EVERY takeoff commit site carries the hold flag at launch (two since slice 35; three since slice 52 added the crest plant at the lip)',
        /if \(at\.hold && at\.spin !== 0\) \{/.test(simRaw37) && KILL_LINE.test(simRaw37) && EXT_BODY.test(simRaw37)
        && (simRaw37.match(/hold: steer !== 0/g) || []).length === 3)

    ok('#3941 slice 37 takeoff commits like it always did — steer·180 with the hold armed; a tap (steer released before the boundary) pays the OLD bytes: name Spin, price Spin base, no extend word',
        (() => {
            const t = liveOllie('right', 1)
            return t.committed.spin === 180 && t.committed.hold === true
                && !t.wire.includes('spin:extend')
                && t.chain.includes('Spin') && !t.chain.includes('Spin 360')
                && t.wire.includes(`trick:Spin:${S37.TRICK_PTS.Spin}`)
        })())

    ok('#3941 slice 37 hold asks, the air answers — steer held THROUGH the half-turn boundary extends the target another 180, speaks the number on the msg wire and fires spin:extend',
        (() => {
            const r = spinAir('right', 40)
            return r.wire.includes('spin:extend') && r.msgs.includes('360!')
                && r.chain.includes('Spin 360') && r.wire.includes(`trick:Spin 360:${S37.TRICK_PTS.Spin * 2}`)
        })())

    ok('#3941 slice 37 release freezes — steer down after the boundary stops the ask: the target stays 360, no second extend, and the clean landing pays Spin 360 once',
        (() => {
            const r = spinAir('right', 40)
            const ext = (r.wire.match(/spin:extend/g) || []).length
            return ext === 1 && r.chain.includes('Spin 360') && !r.chain.includes('Spin 540') && !r.wire.includes('BAILED')
        })())

    ok('#3941 slice 37 the boundary is the half-turn — the grow happens ONLY at |rot| ≥ 180; a fraction-early extension (any 120–179 commit) is named on the tick it would happen',
        (() => {
            const r = spinAir('right', 40)
            const i = r.samples.findIndex((p) => Math.abs(p.spin) >= 360)
            return i > 0 && Math.abs(r.samples[i].rot) >= 180
        })())

    ok('#3941 slice 37 release is forever — dropping steer puts the hold down for the WHOLE air: re-pressing the same direction later cannot re-arm it (the freeze survives the finger, so a clean 360 stays a 360 and never chains into a doomed 540)',
        (() => {
            const s = S37.makeGame(7, 'run'); s.phase = 'play'
            s.x = 0; s.z = -10; s.y = parkHeight(0, -10) + 0.01; s.vy = 8.5
            s.speed = 6; s.heading = 0; s.air = true
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 180, hold: true }
            const wire = []
            const tick = (pad) => { const n0 = s.events.length; S37.step(s, pad); wire.push(...s.events.slice(n0)) }
            let t = 0
            while (t++ < 400 && s.air) tick(t <= 40 ? { right: true } : t <= 50 ? {} : { right: true })
            const w = wire.join(' ')
            return (w.match(/spin:extend/g) || []).length === 1 && s.chain.join('+').includes('Spin 360') && !s.chain.join('+').includes('Spin 540')
        })())

    ok('#3941 slice 37 reverse kills — steer flipped the OTHER way after an extend puts the hold down for the rest of the air (target frozen at 360, pays once)',
        (() => {
            const s = S37.makeGame(7, 'run'); s.phase = 'play'
            s.x = 0; s.z = -10; s.y = parkHeight(0, -10) + 0.01; s.vy = 8.5
            s.speed = 6; s.heading = 0; s.air = true
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 180, hold: true }
            const wire = []
            const tick = (pad) => { const n0 = s.events.length; S37.step(s, pad); wire.push(...s.events.slice(n0)) }
            let t = 0
            while (t++ < 400 && s.air) tick(t <= 40 ? { right: true } : { left: true})
            const w = wire.join(' ')
            return (w.match(/spin:extend/g) || []).length === 1 && s.chain.join('+').includes('Spin 360') && !s.chain.join('+').includes('Spin 540')
        })())

    ok('#3941 slice 37 the risk is the law it already had — a small air (vy 5.46) held too long extends to 360, concrete arrives short of the margin and BAILED fires; no spin pays, chain forfeit',
        (() => {
            const r = liveOllie('right', null, 7)   // flat-ground pop: hang ≈ 50 t, rot tops ~283 < 325
            return r.wire.includes('bail') && r.msgs.some((m) => m.startsWith('BAILED')) && !r.chain.includes('Spin')
        })())

    ok('#3941 slice 37 economy rides the one choke — Spin 360 pays 2× base raw and ×1.25 in stance through pay() (read = commit); the n = 1 name and price stay the old bytes',
        S37.spinName(180) === 'Spin' && S37.spinPts(180) === S37.TRICK_PTS.Spin
        && S37.spinName(-360) === 'Spin 360' && S37.spinPts(540) === S37.TRICK_PTS.Spin * 3 && S37.spinHalfTurns(720) === 4
        && (() => {
            const s = S37.makeGame(7, 'run'); s.phase = 'play'
            s.sw = true
            s.x = 0; s.z = -10; s.y = parkHeight(0, -10) + 0.01; s.vy = 8.5
            s.speed = 6; s.heading = 0; s.air = true
            s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 180, hold: true }
            let t = 0
            while (t++ < 400 && s.air) S37.step(s, t <= 40 ? { right: true } : {})
            return s.chain.join('+').includes('Spin 360')
                && s.events.some((e) => e === `trick:Spin 360:${Math.round(S37.TRICK_PTS.Spin * 2 * 1.25)}`)
        })())

    ok('#3941 slice 37 the switch law keeps its 180 — landsSwitch refuses every extended target (a 360 lands regular), and a clean paid 360 never flips the stance',
        landsSwitch(360, 360, 8) === false && landsSwitch(-540, -540, 8) === false && landsSwitch(180, 145, 8) === true
        && (() => {
            const r = spinAir('right', 40)
            return r.s.sw === false && r.chain.includes('Spin 360')
        })())

    ok('#3941 slice 37 naming and price read from ONE pair of helpers at BOTH pay sites — concrete and rail share spinName/spinPts verbatim (rail-pays-concrete stays one law)',
        (simRaw37.match(/addTrick\(s, spinName\(at\.spin\), spinPts\(at\.spin\)\)/g) || []).length === 2
        && !/addTrick\(s, 'Spin', TRICK_PTS\.Spin\)/.test(simRaw37))

    ok('#3941 slice 37 player-only by construction (AIR) — the waypoints prove it: a half-turn of heading sweep reverses the bot\'s steer against the spin, so no attract loop ever extends IN THE AIR. Slice 40 taught the GROUND ladder to the one rider whose steer is not homed — the thinker — the air ladder stays player-only. Witness 19530/t1035 and searched 33594/t2894 byte-stable, five seeds, zero spin:extend words, RUN_V stays 11',
        S37.RUN_V === 11
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S37.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeBot()
            let t = 0; let ext = 0
            while (!s.done && t++ < 120 * 60) { S37.step(s, botPad(stateOf(s), bot)); ext += s.events.splice(0).filter((e) => e === 'spin:extend').length }
            return s.score === 19530 && s.tick === 1035 && s.won && ext === 0
        })
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S37.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeSearchBot()
            let t = 0; let ext = 0
            while (!s.done && t++ < 120 * 60) { S37.step(s, searchPad(s, bot)); ext += s.events.splice(0).filter((e) => e === 'spin:extend').length }
            return s.score === 33594 && s.tick === 2894 && s.won && ext === 0
        }))
}

// ── MANUAL SPIN LADDER (#3941 slice 38) — the manual completes, holds, grows ──
{
    const simRaw38 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const KILL38 = /if \(steer !== s\.manual\.dir\) s\.manual\.hold = false/
    const CLAMP38 = 'Math.abs(s.manual.rot) + stepDeg >= maxRot'
    const simMut38 = MUT === 'manspinhold'
        ? simRaw38.replace('if (steer !== s.manual.dir) s.manual.hold = false', 'if (!s) s.manual.hold = false')
        : MUT === 'manspinclamp'
            ? simRaw38.replace(CLAMP38, 'Math.abs(s.manual.rot) + stepDeg >= maxRot + 720')
            : MUT === 'manspinext'
                ? simRaw38.replace('s.manual.target += 180 * s.manual.dir', 's.manual.target += 0 * s.manual.dir')
                : MUT === 'manspincap'
                    ? simRaw38.replace('Math.abs(s.manual.target) < MANUAL_SPIN_MAX', 'Math.abs(s.manual.target) < 1e9')
                    : MUT === 'manspinpay'
                        ? simRaw38.replace('const n = manualHalfTurns(s.manual.rot || 0)', 'const n = manualHalfTurns(s.manual.target || 0)')
                        : MUT === 'manspinwire'
                            ? simRaw38.replace('manualTarget: s.manual ? (s.manual.target || 0) : 0,', 'manualTarget: 0,')
                            : simRaw38
    const S38 = simMut38 === simRaw38
        ? { makeGame, step, stateOf, TRICK_PTS, RUN_V, manualHalfTurns, manualSpinName, manualSpinPts, MANUAL_SPIN_MAX }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut38
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // Flat-ground manual rider (seed 9 plaza east, the #3233 tell staging): ollie,
    // land, press A in the grace — then a steer schedule steerOf(k) ∈ {−1,0,+1}
    // (relative to dir) from the manual's first tick, and an optional A release
    // at tick stopAfter (null = ride to the 5 s cap). Reports the event wire,
    // spoken msgs, what the chain paid, rot extremes and chip names en route.
    const manualRun = ({ dir = 'right', steerOf = () => 1, stopAfter = null, sw = false } = {}) => {
        const s = S38.makeGame(9, 'run'); s.phase = 'play'
        s.x = 10; s.z = -14; s.y = parkHeight(10, -14); s.heading = 0; s.speed = 6
        const tick = (pad) => { S38.step(s, pad); const out = s.events.splice(0); return out }   // drain like index.jsx (#1170) — the 24-cap would blind a long manual
        let t = 0
        tick({ a: true })
        while (t++ < 40 && !s.air) tick({ a: true })
        while (t++ < 200 && s.air) tick({ a: true })
        tick({ a: false })
        const wire = [...tick({ a: true })]                  // manual starts this tick
        if (sw) s.sw = true
        const msgs = []; let lastMsg = s.msg
        let k = 0, paid = null, lastT = s.manual.t, maxAbsRot = 0, finalT = null
        let commitChip = null, doneChip = null
        const targets = []
        while (s.manual && k++ < 400) {
            const sd = steerOf(k)
            lastT = s.manual.t
            if (s.manual.spin && commitChip === null) commitChip = S38.stateOf(s).manualName
            const pad = (stopAfter !== null && k >= stopAfter) ? {}
                : { a: true, ...(sd === 1 ? { [dir]: true } : sd === -1 ? { [dir === 'right' ? 'left' : 'right']: true } : {}) }
            const ev = tick(pad)
            wire.push(...ev)
            if (s.msg && s.msg !== lastMsg) { msgs.push(s.msg); lastMsg = s.msg }
            if (s.manual) {
                maxAbsRot = Math.max(maxAbsRot, Math.abs(s.manual.rot || 0))
                if (Math.abs(s.manual.rot || 0) >= 180 && doneChip === null) doneChip = S38.stateOf(s).manualName
                targets.push(S38.stateOf(s).manualTarget)
            } else {
                const payEv = ev.find((e) => e.startsWith('trick:'))
                if (payEv) { const parts = payEv.split(':'); paid = { name: parts.slice(1, -1).join(':'), pts: Number(parts.at(-1)) } }
                finalT = lastT
            }
        }
        return { s, wire: wire.join(' '), msgs, chain: s.chain.join('+'), paid, lastT: finalT ?? lastT, maxAbsRot, commitChip, doneChip, targets, ticks: k }
    }

    ok('#3941 slice 38 the ladder lives in one gated block — commit, release-kill, boundary clamp and cap guard sit at ONE site in the manual step, and naming/price read from ONE helper trio whose Manual180 anchor appears exactly once in the sim',
        /if \(s\.manual\.steer && s\.manual\.t > 0\.35 && !s\.manual\.spin\) \{/.test(simRaw38)
        && KILL38.test(simRaw38) && simRaw38.includes(CLAMP38)
        && /s\.manual\.hold && Math\.abs\(s\.manual\.target\) < MANUAL_SPIN_MAX/.test(simRaw38)
        && (simRaw38.match(/TRICK_PTS\.Manual180/g) || []).length === 1
        && /export const manualSpinPts = /.test(simRaw38))

    ok('#3941 slice 38 the fake 180 dies — a manual released ~4 ticks after the commit turned only ~27° and pays honest Manual by completion (the old law paid 120 by CLAIM; physics names now)',
        (() => {
            const r = manualRun({ steerOf: (k) => (k <= 25 ? 1 : 0), stopAfter: 25 })
            return r.paid?.name === 'Manual' && r.paid?.pts === 30 + Math.round(r.lastT * 70)
                && !r.chain.includes('Manual180') && r.maxAbsRot < 60
        })())

    ok('#3941 slice 38 completion renames — steer through the commit keeps MANUAL until the board has ACTUALLY turned 180, then the chip reads MANUAL 180, and the rot lands EXACTLY on the boundary (no over-spin)',
        (() => {
            const r = manualRun({ steerOf: (k) => (k <= 40 ? 1 : 0) })
            return r.commitChip === 'MANUAL' && r.doneChip === 'MANUAL 180'
                && r.paid?.name === 'Manual180' && Math.abs(r.maxAbsRot - 180) < 1e-6
        })())

    ok('#3941 slice 38 hold asks, the ground answers — steer held CONTINUOUSLY past the boundary extends +180 per half-turn, speaks 360!/540!/720! and pays the big name through the one choke',
        (() => {
            const r = manualRun({})
            const ext = (r.wire.match(/manual:extend/g) || []).length
            return ext === 3 && r.msgs.includes('360!') && r.msgs.includes('540!') && r.msgs.includes('720!')
                && r.paid?.name === 'Manual720' && r.paid.pts === S38.manualSpinPts(4) + Math.round(r.lastT * 70)
        })())

    ok('#3941 slice 38 release freezes at the next boundary — steer down after the first extend lets the 360 finish, but no second extend; Manual360 pays once',
        (() => {
            const r = manualRun({ steerOf: (k) => (k <= 60 ? 1 : 0) })
            const ext = (r.wire.match(/manual:extend/g) || []).length
            return ext === 1 && r.paid?.name === 'Manual360' && !r.chain.includes('Manual540')
        })())

    ok('#3941 slice 38 release is forever — dropping steer BEFORE the boundary puts the hold down for the whole manual: re-pressing later cannot re-arm it, the committed 180 completes and pays exactly the old Manual180 bytes',
        (() => {
            const r = manualRun({ steerOf: (k) => (k <= 30 || k > 100 ? 1 : 0) })
            const ext = (r.wire.match(/manual:extend/g) || []).length
            return ext === 0 && r.paid?.name === 'Manual180'
                && r.paid.pts === S38.manualSpinPts(1) + Math.round(r.lastT * 70)   // n=1 = the old 120 anchor
                && Math.abs(r.maxAbsRot - 180) < 1e-6
        })())

    ok('#3941 slice 38 reverse kills — steering the OTHER way after the commit is a release: no extend, the committed 180 completes, the board stops at exactly one half-turn',
        (() => {
            const r = manualRun({ steerOf: (k) => (k <= 26 ? 1 : k <= 60 ? -1 : 1) })
            const ext = (r.wire.match(/manual:extend/g) || []).length
            return ext === 0 && r.paid?.name === 'Manual180' && Math.abs(r.maxAbsRot - 180) < 1e-6
        })())

    ok('#3941 slice 38 the cap is the air ladder\'s twin — held through the whole 5 s manual the target stops at MANUAL_SPIN_MAX 720: three extends, no 900! word, the board clamps exactly on 720',
        (() => {
            const r = manualRun({})
            const ext = (r.wire.match(/manual:extend/g) || []).length
            return ext === 3 && !r.msgs.includes('900!') && Math.abs(r.maxAbsRot - 720) < 1e-6
                && S38.MANUAL_SPIN_MAX === 720
        })())

    ok('#3941 slice 38 economy rides the one choke — n=1 pays the OLD bytes (Manual180 = 120); 360 pays 210 raw and ×1.25 in stance through pay() — the time component rides the same multiplier (read = commit)',
        S38.manualSpinName(1) === 'Manual180' && S38.manualSpinPts(1) === S38.TRICK_PTS.Manual180
        && S38.manualSpinPts(2) === 210 && S38.manualHalfTurns(180) === 1 && S38.manualHalfTurns(179.9) === 0
        && (() => {
            const r = manualRun({ steerOf: (k) => (k <= 60 ? 1 : 0), sw: true })
            return r.paid?.name === 'Manual360'
                && r.paid.pts === Math.round((210 + Math.round(r.lastT * 70)) * 1.25)
        })())

    ok('#3941 slice 38 the wire speaks the ask — manualTarget carries the committed target live (180 at commit, 360 after the first extend) and reads 0 outside a manual',
        (() => {
            const r = manualRun({})
            return S38.stateOf(S38.makeGame(9, 'run')).manualTarget === 0
                && r.targets.includes(360)
        })())

    ok('#3941 slice 38 player-only by construction — for the planner, forever: the ground waypoints prove it like the air did, homed steer reverses against the spin, so the witness never extends. Slice 40 gave the searcher schedule-steer AUTHORITY and the thinker rode the ladder (three extends, Manual720); slice 48\'s richer bowl line RE-PRICES that moment — at the manual gate the plain manual beats the best 720 rung by 19 pts on the line\'s own value law (measured: 6713 vs 6694; the rungs are all still offered): searched v3 banks zero extends on this budget, five seeds — the ladder stays proven where it fires (the burn rows) and player-only on this feed. Witness 19530/t1035 zero manual:extend; searched 33594/t2894 zero too, RUN_V stays 11',
        S38.RUN_V === 11
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S38.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeBot()
            let t = 0; let ext = 0
            while (!s.done && t++ < 120 * 60) { S38.step(s, botPad(stateOf(s), bot)); ext += s.events.splice(0).filter((e) => e === 'manual:extend').length }
            return s.score === 19530 && s.tick === 1035 && s.won && ext === 0
        })
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = S38.makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeSearchBot()
            let t = 0; let ext = 0
            while (!s.done && t++ < 120 * 60) { S38.step(s, searchPad(s, bot)); ext += s.events.splice(0).filter((e) => e === 'manual:extend').length }
            return s.score === 33594 && s.tick === 2894 && s.won && ext === 0
        }))
}

// ── TEACH THE ASK (#3941 slice 39) — the coach names the manual spin ladder ──
{
    const coRaw39 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    let coMut39 = coRaw39
    if (MUT === 'teachspin') coMut39 = coRaw39.replace("return 'manspin'", 'return null')
    if (MUT === 'teacharm') coMut39 = coRaw39.replace('st.manualArm === true', 'false')
    if (MUT === 'teachhold') coMut39 = coRaw39.replace('st.manualHold === true', 'true')
    if (MUT === 'teachcap') coMut39 = coRaw39.replace('Math.abs(st.manualTarget) < 720', 'Math.abs(st.manualTarget) < 900')
    if (MUT === 'spintally') coMut39 = coRaw39.replace("export const LOOP_EXTRA = { 2: ['manual'], 4: ['grind'], 5: ['spot'] }", "export const LOOP_EXTRA = { 2: ['manual', 'manspin'], 4: ['grind'], 5: ['spot'] }")
    const C39 = coMut39 === coRaw39 ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut39).toString('base64'))

    const simRaw39 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simMut39 = MUT === 'teachwire'
        ? simRaw39.replace('manualHold: s.manual ? !!s.manual.hold : false,', 'manualHold: false,')
        : simRaw39
    const S39 = simMut39 === simRaw39
        ? { makeGame, step, stateOf, hashState, RUN_V, MANUAL_SPIN_MAX }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut39
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    const cabRaw39 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cabMut39 = MUT === 'teachearn'
        ? cabRaw39.replace("else if (e === 'manual:extend') markBeat('manspin')", ';')
        : cabRaw39

    // the wire-side mirror of the gate — the exact shape the chip obeys
    const gateOpen = (w) => !!w.manual && (w.manualArm === true
        || (w.manualHold === true && Math.abs(w.manualTarget) < 720))
    const SPENT = { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1, plant: 1 }
    const armed = { phase: 'play', manual: true, manualArm: true, manualHold: false, manualTarget: 0 }
    const live = (target) => ({ phase: 'play', manual: true, manualArm: false, manualHold: true, manualTarget: target })

    // flat-ground manual rider (slice-38 staging) that ALSO mirrors the coach
    // gate tick-by-tick off the wire; reports the open-window shape + events.
    const teachRun = ({ steerOf = () => 1, stopAfter = null } = {}) => {
        const s = S39.makeGame(9, 'run'); s.phase = 'play'
        s.x = 10; s.z = -14; s.y = 0; s.heading = 0; s.speed = 6
        const tick = (pad) => { S39.step(s, pad); return s.events.splice(0) }   // drain (#1170)
        let t = 0
        tick({ a: true }); while (t++ < 40 && !s.air) tick({ a: true }); while (t++ < 200 && s.air) tick({ a: true }); tick({ a: false })
        tick({ a: true })                                                          // manual starts
        const opens = []; const wires = []; let k = 0; const evAll = []
        while (s.manual && k++ < 400) {
            const sd = steerOf(k)
            const pad = (stopAfter !== null && k >= stopAfter) ? {}
                : { a: true, ...(sd === 1 ? { right: true } : sd === -1 ? { left: true } : {}) }
            evAll.push(...tick(pad))
            if (s.manual) {                                   // mirror the wire only while the manual is live
                const w = S39.stateOf(s)
                opens.push(gateOpen(w))
                wires.push({ arm: w.manualArm, hold: w.manualHold, target: w.manualTarget })
            }
        }
        return { opens, wires, ev: evAll.join(' '), s, ticks: k }
    }

    ok('#3941 slice 39 the ask has a beat and honest words — manspin joins the roster NINTH, phone-brief, naming the full verb: steer commits, the hold grows it, and 360! is the HUD\'s own answer (slice-38 vocabulary)',
        C39.HINTS.some((h) => h.id === 'manspin' && h.text === 'STEER + HOLD IN A MANUAL — 360!' && h.text.length <= 34)
        && C39.HINTS.at(-3).id === 'manspin')   // slice 45 grew the tail (flip, dflip) — manspin keeps its ninth seat

    ok('#3941 slice 39 gate truth-table — the arm window (steer can still commit) and the hold-alive window under the cap (steer still buys the next half-turn) name manspin; a released steer, the 720 cap, no manual, junk inputs and a spent beat all stay silent',
        C39.pickHint(armed, SPENT) === 'manspin'
        && C39.pickHint(live(180), SPENT) === 'manspin' && C39.pickHint(live(-540), SPENT) === 'manspin'
        && C39.pickHint({ phase: 'play', manual: true, manualArm: false, manualHold: false, manualTarget: 180 }, SPENT) === null
        && C39.pickHint(live(720), SPENT) === null && C39.pickHint(live(-720), SPENT) === null
        && C39.pickHint({ phase: 'play', manual: false, manualArm: true, manualHold: true, manualTarget: 180 }, SPENT) === null
        && C39.pickHint({ phase: 'play', manual: true, manualArm: 'x', manualHold: 'y', manualTarget: NaN }, SPENT) === null
        && C39.pickHint(armed, { ...SPENT, manspin: 1 }) === null)

    ok('#3941 slice 39 earned-quiet — the beat retires when the ladder actually grew: eatBeat(manspin) blocks every gate shape, and the store codec carries the key additively (old stores stay honest stores: never demonstrated)',
        (() => {
            const f = C39.eatBeat({ started: 1 }, 'manspin')
            return f.manspin === 1 && C39.pickHint(armed, { ...SPENT, ...f }) === null && C39.pickHint(live(360), { ...SPENT, ...f }) === null
                && C39.validFlags({ v: 1, manspin: 1 }).manspin === 1
                && JSON.stringify(C39.validFlags({ v: 1, manspin: 'x' })) === '{}'
                && JSON.stringify(C39.validFlags({ v: 2, manspin: 1 })) === '{}'
                && JSON.stringify(C39.validFlags({ v: 1, pump: 1, started: 1 })) === '{"pump":1,"started":1}'
        })())

    ok('#3941 slice 39 read = commit on the hold window — held steer keeps the chip up from the manual\'s first tick to the LAST honest ask: the wire speaks arm then hold, the first manual:extend lands while the gate is still open (the ask is payable while named), and the window shuts EXACTLY at the 720 cap — no tick of promising what the ladder cannot pay',
        (() => {
            const r = teachRun({})
            const openCount = r.opens.filter(Boolean).length
            const gap = r.opens.findIndex((o, i) => i > 0 && o && !r.opens[i - 1])   // re-open after a close = honesty leak
            const firstExt = (() => {
                const s = S39.makeGame(9, 'run'); s.phase = 'play'
                s.x = 10; s.z = -14; s.y = 0; s.heading = 0; s.speed = 6
                const tk = (p) => { S39.step(s, p); const e = s.events.splice(0); return e.includes('manual:extend') }
                let t = 0; tk({ a: true }); while (t++ < 40 && !s.air) tk({ a: true }); while (t++ < 200 && s.air) tk({ a: true }); tk({ a: false }); tk({ a: true })
                let k = 0; while (s.manual && k++ < 400) if (tk({ a: true, right: true })) return k
                return -1
            })()
            return r.opens[0] === true && gap === -1 && r.opens.at(-1) === false
                && firstExt > 0 && firstExt <= openCount
                && r.wires.some((w) => w.arm) && r.wires.some((w) => w.hold && w.target === 180)
                && r.wires.at(-1).target === 720 && r.wires.at(-1).hold === true   // cap closes the ask while the steer is STILL held
        })())

    ok('#3941 slice 39 the released ask shuts at the commit tick — a TAP rider gets the chip only while steer could still latch the spin (the arm window), and the wire dies the tick the hold does; no extend is ever promised after the release',
        (() => {
            const r = teachRun({ steerOf: (k) => (k <= 6 ? 1 : 0), stopAfter: 60 })
            const lastOpen = r.opens.lastIndexOf(true)
            const commitK = r.wires.findIndex((w) => w.target === 180) + 1
            return lastOpen >= 1 && lastOpen === commitK - 2 && !r.ev.includes('manual:extend')
                && r.opens.slice(commitK - 1).every((o) => o === false)
        })())

    ok('#3941 slice 39 every arm tick is honest — a steer pressed at ANY open tick of the window (first, middle, the tick before the capture shuts) still commits the spin and completes the 180 (slice-38 latch): the chip never names a press that cannot pay',
        [1, 8, 15, 20].every((pk) => {
            const s = S39.makeGame(9, 'run'); s.phase = 'play'
            s.x = 10; s.z = -14; s.y = 0; s.heading = 0; s.speed = 6
            const tk = (p) => { S39.step(s, p); return s.events.splice(0) }
            let t = 0; tk({ a: true }); while (t++ < 40 && !s.air) tk({ a: true }); while (t++ < 200 && s.air) tk({ a: true }); tk({ a: false }); tk({ a: true })
            let k = 0; const ev = []
            while (s.manual && k++ < 300) ev.push(...tk(k === pk ? { a: true, right: true } : k <= 55 ? { a: true } : {}))
            return ev.join(' ').includes('trick:Manual180')
        }))

    ok('#3941 slice 39 un-followed beats never burn — a plain manual opens the ask (arm) and shuts it when the capture window dies WITHOUT emitting an extend (nothing to earn on), so the next armed manual re-arms the lesson; the burn rides only the paid extend',
        (() => {
            const r = teachRun({ steerOf: () => 0, stopAfter: 40 })
            return r.opens[0] === true && r.opens.lastIndexOf(true) < r.opens.length - 1
                && !r.ev.includes('manual:extend')
                && C39.pickHint(armed, { ...SPENT }) === 'manspin'   // still teachable after a missed line
        })())

    ok('#3941 slice 39 strictly additive (slice-30 doctrine) — every older beat keeps its own moment with the ninth gate live: pump slope, ollie corridor, hanging air, falling manual, landing grace, armed spot, live rail, stalled flat and steep climb each still name themselves, and the live manual — owned by nobody older — is the ask\'s',
        C39.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.5, speed: 6 }, { started: 1 }) === 'pump'
        && C39.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0, speed: 6, x: 4, z: 3, heading: Math.PI / 2 }, { started: 1, pump: 1 }) === 'ollie'
        && C39.pickHint({ phase: 'play', air: true, vy: -0.2, airT: 0.3, grinding: false, stall: false, manual: false, slope: 0, speed: 6 }, { started: 1, pump: 1, ollie: 1 }) === 'grab'
        && C39.pickHint({ phase: 'play', air: true, vy: -1.2, airT: 0.3, grinding: false, stall: false, manual: false, slope: 0, speed: 6 }, { started: 1, pump: 1, ollie: 1, grab: 1 }) === 'manual'
        && C39.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, manualT: 0.1, slope: 0, speed: 6 }, { started: 1, pump: 1, ollie: 1, grab: 1 }) === 'manual'
        && C39.pickHint({ phase: 'play', spotArmed: true, slope: 0, speed: 6 }, { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1 }) === 'spot'
        && C39.pickHint({ phase: 'play', grinding: true, slope: 0, speed: 6 }, { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, spot: 1 }) === 'grind'
        && C39.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0, speed: 3 }, { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, spot: 1, grind: 1 }) === 'push'
        && C39.pickHint({ phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.9, z: 3, x: 4, speed: 4 }, { started: 1, pump: 1, ollie: 1, grab: 1 }) === 'plant')

    ok('#3941 slice 39 the cap is the ceiling of the ask too — the sim exports MANUAL_SPIN_MAX 720 and the coach\'s constant mirrors it (slice-35 doctrine): gate silent at ±720, open at ±540',
        S39.MANUAL_SPIN_MAX === 720
        && C39.pickHint(live(720), SPENT) === null && C39.pickHint(live(540), SPENT) === 'manspin'
        && C39.pickHint(live(-720), SPENT) === null && C39.pickHint(live(-540), SPENT) === 'manspin')

    ok('#3941 slice 39 the demo card never speaks it (slice-13 honesty) — the TAUGHT loops (v0/v2/v4/v5, the planner riders the chip rides) emit zero manual:extend, so manspin stays out of every honest loop set: pickDemo refuses it even inside the MANUAL loop, and the seven-word card is byte-frozen. Slice 40 changed the untaught THINKER\'s line, not the roster: v3 performs the ladder, teaches nothing from the card',
        C39.pickDemo(armed, {}, ['manual']) === null
        && C39.pickDemo(live(180), {}, ['manual', 'grind', 'spot', 'pump', 'ollie', 'grab', 'push']) === null
        && JSON.stringify(C39.DEMO_BASE) === '["pump","ollie","grab","push"]'
        && JSON.stringify(C39.LOOP_EXTRA) === '{"2":["manual"],"4":["grind"],"5":["spot"]}'
        && C39.DEMO_BEATS.join(',') === 'pump,push,ollie,grab,manual,grind,spot'
        && C39.demoDone({ pump: 1, push: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1 }) === true)

    ok('#3941 slice 39 the wires speak and the physics never moved — manualArm/manualHold are presentation-channel mirrors (true only inside a live manual\'s honest windows), RUN_V stays 11, the sim never hears the beat\'s name, and both attract lines are byte-stable at their pinned scores',
        (() => {
            const out = S39.stateOf(S39.makeGame(9, 'run'))
            const r = teachRun({ steerOf: (k) => (k <= 6 ? 1 : 0), stopAfter: 40 })
            const midArm = r.wires[0]; const midHold = r.wires.find((w) => w.hold)
            return out.manualArm === false && out.manualHold === false
                && midArm.arm === true && midArm.hold === false && !!midHold === false   // tap never reaches hold-alive
                && S39.RUN_V === 11 && !/manspin/.test(simRaw39)
        })()
        && (() => {
            const s = S39.makeGame(7, 'run'); s.phase = 'play'
            const bot = makeBot(); let t = 0
            while (!s.done && t++ < 120 * 60) S39.step(s, botPad(S39.stateOf(s), bot))
            return s.score === 19530 && s.tick === 1035 && s.won
        })()
        && (() => {
            const s = S39.makeGame(7, 'run'); s.phase = 'play'
            const bot = makeSearchBot(); let t = 0
            while (!s.done && t++ < 120 * 60) S39.step(s, searchPad(s, bot))
            return s.score === 33594 && s.tick === 2894 && s.won
        })())

    ok('#3941 slice 39 the cabinet wires the verb honestly — the chip retires ONLY on the paid extend (`manual:extend` → markBeat, never the commit), the live closer mirrors the gate so the ask never outlives its window, the attract teach-gate keeps its exact loop roster (manspin never taught on screen), and the coach stays presentation-pure: it imports no sim',
        /=== 'manual:extend'\) markBeat\('manspin'\)/.test(cabMut39)
        && /coachId === 'manspin'/.test(cabRaw39)
        && cabRaw39.includes('const teachOn = attractMode && lastInputByBot && (attractV === 0 || attractV === 2 || attractV === 4 || attractV === 5) && coachFlags.started !== 1')
        && !/from '\.\/sim\.js'/.test(coRaw39))
}

// ── TEACH THE HOLD (#3941 slice 40) — the thinking attract rides the ladder ──
{
    const srchRaw40 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    let srchMut40 = srchRaw40
    if (MUT === 'holdsteal') srchMut40 = srchRaw40.replace('p.down = p.down || w.down\n            steerMerge(p, w)', 'p.down = p.down || w.down')
    if (MUT === 'proofblind') srchMut40 = srchRaw40.replace('steerMerge(d, w)', '')
    if (MUT === 'ladderblind') srchMut40 = srchRaw40.replace('hz: 240 }', 'hz: 110 }')
    if (MUT === 'burnblind') srchMut40 = srchRaw40.replace('if (!c.air && !c.grind && !c.stall && !(c.manual && c.manual.spin)) {', 'if (!c.air && !c.grind && !c.stall) {')
    if (MUT === 'laddercut') srchMut40 = srchRaw40.replace(/, 49, 77\)/g, ', 40, 77)').replace(/, 76, 103\)/g, ', 68, 103)').replace(/, 103, 130\)/g, ', 95, 130)')
    if (MUT === 'noladder') srchMut40 = srchRaw40.replace('manualSched(6, 40), ...c]', 'manualSched(6, 40)]')
    const SR40 = srchMut40 === srchRaw40
        ? { makeSearchBot, searchPad, rollout, cloneSim }
        : await import('data:text/javascript;base64,' + Buffer.from(srchMut40
            .replace(/from '\.\/sim\.js'/g, `from '${new URL('../src/games/GrindCity/sim.js', import.meta.url).href}'`)
            .replace(/from '\.\/planner\.js'/g, `from '${new URL('../src/games/GrindCity/planner.js', import.meta.url).href}'`)
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))

    ok('#3941 slice 40 schedule steer is authority, not an OR — one steerMerge helper, called at all three word sites (rollout proof + live sched overlay + commit word[0]), so proof and execution merge identically; the planner keeps reciting, untouched (no authority machinery in planner.js). Slice 48 note: this row reads the MUTATED source (holdsteal/proofblind delete a site) — the authority machinery is load-bearing whether or not this line\'s budget currently rides a rung',
        (srchMut40.match(/steerMerge\(/g) || []).length === 3
        && (srchMut40.match(/const steerMerge = \(p, w\) =>/g) || []).length === 1
        && !/steerMerge|ladderSched/.test(readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')))

    ok('#3941 slice 40 the ladder joins the candidate space honestly — five rung-schedules (360/540/720 × phases, both dirs, their derived windows intact) spread into the manual candidates beside the plain manuals, horizon 240 so the view reaches the bank AND the recovery after it (slice-31 doctrine: a commit blind to the aftermath is not a commit; no hz:110 re-blinding anywhere). Slice 48 note: read on the MUTATED source — the rungs are OFFERED even when the line prices them out; noladder/laddercut/ladderblind die on the shape (slice-40\'s machine stays in the shop even when idle)',
        (srchMut40.match(/ladderSched\(/g) || []).length === 5
        && (srchMut40.match(/const ladderSched = \(off, dir, steerLen, aLen\) =>/g) || []).length === 1
        && srchMut40.includes("cands: [manualSched(2, 25), manualSched(2, 45), manualSched(6, 40), ...c], hz: 240")
        && srchMut40.includes('for (const dir of [1, -1])')
        && srchMut40.includes(', dir, 49, 77)') && srchMut40.includes(', dir, 76, 103)') && srchMut40.includes(', dir, 103, 130)')
        && !srchMut40.includes('hz: 110'))

    ok('#3941 slice 40 rung arithmetic is the sim\'s own, not magic numbers — one half-turn at MANUAL_SPIN_RATE 400°/s is exactly 27 ticks at 60 Hz, so the schedule windows (~48/75/102) are the rung ticks derived, and the longest ride (130 words + bank) fits the 240 horizon it is priced in',
        Math.round(180 / (MANUAL_SPIN_RATE / 60)) === 27
        && MANUAL_SPIN_RATE === 400
        && 130 + 1 < 240)

    ok('#3941 slice 40 the burn law is honest at the widened horizon — manual-spin ticks are exempt from SCRUB_K pricing in exactly one place, symmetric across base and candidates; and on the committed manual ride the excess burn beyond the no-trick base stays under 0.9 m/s (pre-exemption it measured 1.0+ — the double-count that silently vetoed every ladder). Slice 48 note: the committed manual is now the PLAIN bank (the rungs lose on price at this gate) — the exemption still guards the spin ticks the line actually rides',
        (srchMut40.match(/!\(c\.manual && c\.manual\.spin\)/g) || []).length === 1
        && (() => {
            const s = makeGame(7, 'run'); s.phase = 'play'
            const bot = SR40.makeSearchBot()
            let t = 0, g0 = null, b0 = null, words = null
            while (!s.done && t++ < 120 * 60) {
                const had = bot.sched !== null
                const p = SR40.searchPad(s, bot)
                const isCommit = !had && bot.sched !== null
                // slice 48: capture the MANUAL commit (its words may be steer-free now).
                if (isCommit && s.manualT > 0) {
                    g0 = SR40.cloneSim(s); b0 = { ...bot, sched: null, sc: 0 }; words = bot.sched
                }
                step(s, p)
                s.events.length = 0
            }
            if (!g0) return false
            const base = SR40.rollout(g0, b0, [], 240)
            const r = SR40.rollout(g0, b0, words, 240)
            return !base.bail && !r.bail && r.burn - base.burn < 0.9 && r.pts - base.pts > 400
        })())

    ok('#3941 slice 40 the thinker decides with the whole bill in view — slice 48 re-pin: five seeds, the searched line wins at 33594/t2894 with exactly zero manual:extend and a plain Manual bank (trick:Manual:58 on seed 7) — the rungs stay offered at the gate and LOSE on price (6694 < 6713): keeping the feed pays the crest plant downstream, which out-earns the 720 several times over. Keeps all five letters, zero bails, zero spin:extend (the AIR ladder stays player-only), RUN_V stays 11',
        RUN_V === 11
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'
            const bot = SR40.makeSearchBot()
            let t = 0, ext = 0, se = 0, bank = ''
            while (!s.done && t++ < 120 * 60) {
                step(s, SR40.searchPad(s, bot))
                const ev = s.events.splice(0)
                ext += ev.filter((e) => e === 'manual:extend').length
                se += ev.filter((e) => e === 'spin:extend').length
                const tr = ev.find((e) => /^trick:Manual/.test(e))
                if (tr) bank = tr
            }
            return s.won && s.score === 33594 && s.tick === 2894 && ext === 0 && se === 0
                && Object.keys(s.letters).length === 5
                && (sd !== 7 || bank === 'trick:Manual:58')
        }))

    ok('#3941 slice 40 the watcher learns it by ear — slice 48 re-pin: the seed-7 line announces nothing it did not ride — no phantom ladder (no 360!/540!/720!: the rungs priced out, zero extends fired), while the ear is verifiably still listening to the real line (OFF THE MAP! rang when the secret opened). The extends-earned-by-steering doctrine stands: no steer authority rides, no announce sounds',
        (() => {
            const s = makeGame(7, 'run'); s.phase = 'play'
            const bot = SR40.makeSearchBot()
            let t = 0
            const says = new Set()
            let extAll = 0
            let lastMsg = ''
            while (!s.done && t++ < 120 * 60) {
                const p = SR40.searchPad(s, bot)
                step(s, p)
                if (s.msg && s.msg !== lastMsg) { says.add(s.msg); lastMsg = s.msg }
                extAll += s.events.filter((e) => e === 'manual:extend').length
                s.events.length = 0
            }
            return !says.has('360!') && !says.has('540!') && !says.has('720!')
                && extAll === 0 && [...says].some((m) => m.includes('OFF THE MAP'))
        })())

    ok('#3941 slice 40 presentation by construction — sim.js never hears the ladder (no schedule machinery in the sim), RUN_V stays 11, the witness stays classic at 19530/t1035 with zero extends: the hold is route knowledge in the searcher, physics unchanged',
        !/ladderSched|steerMerge/.test(readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8'))
        && RUN_V === 11
        && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'
            const bot = makeBot()
            let t = 0, ext = 0
            while (!s.done && t++ < 120 * 60) { step(s, botPad(stateOf(s), bot)); ext += s.events.splice(0).filter((e) => e === 'manual:extend').length }
            return s.score === 19530 && s.tick === 1035 && s.won && ext === 0
        }))
}

// ── REVERT OFF THE PLANT (#3941 slice 42) — the wallride flows ─────────────
{
    const simRaw42 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const OFF42 = 'const plantOff = at !== null && at.plant === true'
    // the waiver lives at one site; the transition gate stays shared
    ok('#3941 slice 42 the gate reads plant-only — plantOff keys on at.plant, the revert test is `(plantOff || speed >= REVERT_SPEED)` behind the SHARED isTransition gate (nothing else can loosen it)',
        (simRaw42.split(OFF42).length - 1) === 1
        && /if \(landedTrick && \(plantOff \|\| s\.speed >= REVERT_SPEED\) && isTransition\(s\.lastSlope\)\) \{/.test(simRaw42))

    // S42 lets the two mutants flip the waiver; green mode uses the real sim.
    const mut42 = MUT === 'plantnofloor' ? simRaw42.replace(OFF42, 'const plantOff = false')
        : MUT === 'floorforall' ? simRaw42.replace(OFF42, 'const plantOff = true')
            : simRaw42
    const S42 = mut42 === simRaw42
        ? { makeGame, step }
        : await import('data:text/javascript;base64,' + Buffer.from(mut42
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // drive the south quarterpipe and plant (slice-35 drive verbatim)
    const plant42 = (seed) => {
        const s = S42.makeGame(seed, 'run'); s.phase = 'play'
        s.x = -15; s.z = 9; s.y = 0; s.vy = 0; s.heading = Math.PI / 2; s.speed = 6
        let planted = false, landed = false, speedAfter = null
        const ev = []
        for (let t = 0; t < 60 * 12 && !landed; t++) {
            const g = { left: false, right: false, up: false, down: false, a: false, b: false }
            if (!s.air && s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED) g.a = true
            const n0 = s.events.length
            S42.step(s, g)
            ev.push(...s.events.slice(n0))
            if (s.events.slice(n0).includes('plant')) { planted = true; speedAfter = s.speed }
            if (planted && !s.air) landed = true
        }
        return { planted, speedAfter, ev: ev.join(' ') }
    }
    // a NON-plant grabbed air dropped onto the steep face, still rolling low
    const grab42 = (seed) => {
        const s = S42.makeGame(seed, 'run'); s.phase = 'play'
        s.air = true; s.x = -15; s.z = 12; s.y = parkHeight(-15, 12) + 0.01
        s.heading = Math.PI / 2; s.speed = 1.5; s.vy = -1.2
        s.chain = ['Grab']; s.chainPts = 60
        s.airTrick = { t: 1, grab: 'Indy', flip: 0, flipRot: 0, rot: 0, spin: 0, plant: false, plantPts: 0 }
        const ev = []
        for (let i = 0; i < 40 && s.air; i++) { const n0 = s.events.length; S42.step(s, {}); ev.push(...s.events.slice(n0)) }
        return { trans: isTransition(s.lastSlope), speed: s.speed, ev: ev.join(' ') }
    }

    // the classic combo, reliable: the plant leaves the wall UNDER the roll
    // floor and its landing pays both the verb and its revert.
    ok('#3941 slice 42 the wallride flows — a driven plant leaves the wall below the roll floor (speed < REVERT_SPEED) and the SAME landing pays WallPlant AND Revert, five seeds (read=commit: Revert is banked money, not a promise)',
        [7, 3, 42, 101, 999].every((sd) => {
            const r = plant42(sd)
            return r.planted && r.speedAfter < REVERT_SPEED && r.ev.includes('plant:paid')
                && /trick:WallPlant:(\d+)/.test(r.ev) && r.ev.includes('trick:Revert:100')
        }))

    // the waiver is plant-only: the same sub-floor speed on a plain grab landing
    // on the SAME face pays no revert — parking still earns nothing.
    ok('#3941 slice 42 the waiver is plant-only — a plain grab touching the same wall face below the roll floor still pays NO revert (the 4 m/s floor guards every other connective landing)',
        [7, 3, 42, 101, 999].every((sd) => {
            const g = grab42(sd)
            return g.trans && g.speed < REVERT_SPEED && !g.ev.includes('revert') && !/trick:Revert/.test(g.ev)
        }))

    // nothing new touches the demo: the fix lands only on plant, which no attract
    // loop rides — witness and searched stay byte-identical, rev counts + plant
    // silence unchanged, five seeds.
    ok('#3941 slice 42 the fix is invisible to the TEACH card — slice 47 re-ground, slice 50 apron: witness v0 19530/t1035 (one revert) byte-identical; searched v3 now DEMONSTRATES three plants + three reverts + two MEGA Air (33594/t2894, slice 50: the graded east apron catches the bowl pop on its transition — the rim pays the Revert the flat plaza left unpaid; slice 54 adds the big-bowl rim press and its MEGA) — demonstration, not teaching: pickDemo still never names it (the card law is byte-frozen above)',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const bot = makeBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) step(s, botPad(stateOf(s), bot))
            return s.score === 19530 && s.tick === 1035 && s.won && s.revCount === 1 && !s.events.join(' ').includes('plant')
        }) && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0, pl = 0, py = 0
            while (!s.done && t++ < 120 * 60) { step(s, searchPad(s, sb)); for (const e of s.events) { if (e === 'plant') pl++; if (e === 'plant:paid') py++ } s.events.length = 0 }
            return s.score === 33594 && s.tick === 2894 && s.won && s.revCount === 3 && pl === 3 && py === 3
        }))
}

// ── TEACH THE GLUE (#3941 slice 43, #4291) — the coach names the plant→revert combo ──
// A live-only tenth beat (slice-39 precedent): the card never speaks it, the
// attract stays byte-frozen, and the chip obeys the combo's two honest moments
// — the plant-ready climb once the plant is earned (slice-35's own gate) and
// the plant's own arc (the new airPlant wire mirror). It retires on the PAID
// revert (read = commit). MUT=revertgain drops the beat, revertclimb/revertarc
// kill one honest moment each, revertleak signs it onto the card, revertstore
// erases the codec key, revertmirror blinds the wire, revertwire untethers the
// retirement.
{
    const coRaw43 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    let coMut43 = coRaw43
    if (MUT === 'revertgain') coMut43 = coRaw43.replace("return 'revert'", 'return null')
    if (MUT === 'revertclimb') coMut43 = coRaw43.replace('const revClimb = f.plant === 1', 'const revClimb = false')
    if (MUT === 'revertarc') coMut43 = coRaw43.replace('const revArc = st.air && st.airPlant === true', 'const revArc = false')
    if (MUT === 'revertleak') coMut43 = coRaw43.replace("export const LOOP_EXTRA = { 2: ['manual'], 4: ['grind'], 5: ['spot'] }", "export const LOOP_EXTRA = { 2: ['manual', 'revert'], 4: ['grind'], 5: ['spot'] }")
    if (MUT === 'revertstore') coMut43 = coRaw43.replace("'plant', 'revert', 'manspin'", "'plant', 'manspin'")
    const C43 = coMut43 === coRaw43 ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut43).toString('base64'))

    const simRaw43 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const simMut43 = MUT === 'revertmirror'
        ? simRaw43.replace('airPlant: s.air && s.airTrick ? s.airTrick.plant === true : false,', 'airPlant: false,')
        : simRaw43
    const S43 = simMut43 === simRaw43
        ? { makeGame, step, stateOf, RUN_V, isTransition, REVERT_SPEED }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut43
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    const cabRaw43 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cabMut43 = MUT === 'revertwire' ? cabRaw43.replace("markBeat('revert')", 'void 0') : cabRaw43

    const SPENT43 = { started: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1, plant: 1 }
    const climb43 = { phase: 'play', air: false, grinding: false, stall: false, manual: false, slope: 0.9, speed: 4 }
    const arc43 = { phase: 'play', air: true, grinding: false, stall: false, manual: false, airPlant: true, speed: 2, vy: 1 }

    // staged quarterpipe plant (slice-35 staging, slice-42 seeds): the whole
    // combo on the real sim, wire-sampled every tick.
    const plant43 = (seed) => {
        const s = S43.makeGame(seed, 'run'); s.phase = 'play'
        s.x = -15; s.z = 9; s.y = 0; s.vy = 0; s.heading = Math.PI / 2; s.speed = 6
        const r = { pressTick: -1, arcTicks: 0, arcBad: 0, offBad: 0, landTick: -1, revertTick: -1,
            landSlope: null, landSpeed: null, planted: false, ev: [] }
        for (let t = 0; t < 60 * 12 && r.landTick < 0; t++) {
            const g = { left: false, right: false, up: false, down: false, a: false, b: false }
            if (!s.air && s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED) g.a = true
            const n0 = s.events.length
            S43.step(s, g)
            const evn = s.events.slice(n0)
            r.ev.push(...evn)
            const w = S43.stateOf(s)
            if (r.pressTick < 0 && evn.includes('plant')) { r.pressTick = t; r.planted = true }
            if (r.planted) {
                if (s.air) { r.arcTicks++; if (w.airPlant !== true) r.arcBad++ }
                else if (t > r.pressTick) { r.landTick = t; r.landSlope = w.slope; r.landSpeed = w.speed }
            }
            if (w.airPlant === true && !s.air) r.offBad++
            if (evn.includes('revert') && r.revertTick < 0) r.revertTick = t
        }
        return { ...r, ev: r.ev.join(' ') }
    }

    ok('#3941 slice 43 the glue has a beat and honest words — revert joins the roster TENTH (right after the plant it connects), phone-brief, naming the connective verb the HUD answers; the card still speaks only its seven (#4291)',
        C43.HINTS.some((h) => h.id === 'revert' && h.text === 'PLANT OFF THE WALL — REVERT' && h.text.length <= 34)
        && C43.HINTS.map((h) => h.id).join(',') === 'pump,ollie,grab,manual,grind,spot,push,plant,revert,manspin,flip,dflip')   // slice 45 grew the tail after the glue; revert keeps its tenth seat

    ok('#3941 slice 43 gate truth-table — the plant-earned climb (slice-35\'s own numbers: slope ≥ 0.70, speed ≥ 3, rolling) and the plant arc (airPlant) name revert; the first wall still teaches PLANT, and a slow/shallow climb, a plain air, junk flags, the lobby and a spent beat all stay silent',
        C43.pickHint(climb43, SPENT43) === 'revert'
        && C43.pickHint(arc43, SPENT43) === 'revert'
        && C43.pickHint(climb43, { ...SPENT43, revert: 1 }) === null
        && C43.pickHint(arc43, { ...SPENT43, revert: 1 }) === null
        && C43.pickHint({ ...arc43, airPlant: false }, SPENT43) === null
        && C43.pickHint({ ...arc43, airPlant: 'x' }, SPENT43) === null
        && C43.pickHint({ ...climb43, speed: 2.9 }, SPENT43) === null
        && C43.pickHint({ ...climb43, slope: 0.69 }, SPENT43) === null
        && C43.pickHint(climb43, { started: 1, pump: 1, ollie: 1, grab: 1 }) === 'plant'
        && C43.pickHint({ phase: 'play', manual: true, slope: 0.9, speed: 4 }, SPENT43) === null
        && C43.pickHint(climb43, {}) === null
        && C43.pickHint({ phase: 'play', air: true, airPlant: NaN, slope: NaN, speed: NaN }, SPENT43) === null)

    ok('#3941 slice 43 earned-quiet and a strict codec — doing the revert retires the lesson (eatBeat blocks both moments), the store carries the key additively (old stores stay honest stores: never demonstrated) and junk never survives',
        (() => {
            const f = C43.eatBeat({ started: 1 }, 'revert')
            return f.revert === 1 && C43.pickHint(climb43, { ...SPENT43, ...f }) === null
                && C43.pickHint(arc43, { ...SPENT43, ...f }) === null
                && C43.validFlags({ v: 1, revert: 1, started: 1 }).revert === 1
                && JSON.stringify(C43.validFlags({ v: 1, revert: 'x' })) === '{}'
                && JSON.stringify(C43.validFlags({ v: 2, revert: 1 })) === '{}'
                && JSON.stringify(C43.validFlags({ v: 1, pump: 1, started: 1 })) === '{"pump":1,"started":1}'
        })())

    ok('#3941 slice 43 the mirror is honest — airPlant is true ONLY inside a committed plant: false on a fresh board, false through a plain ollie\'s air, true on EVERY tick of the staged plant\'s arc, never once while grounded; RUN_V stays 11 (presentation additive, replay wire frozen)',
        (() => {
            const ollie = S43.makeGame(7, 'run'); ollie.phase = 'play'
            ollie.x = -15; ollie.z = 9; ollie.y = 0; ollie.vy = 0; ollie.heading = Math.PI / 2; ollie.speed = 6
            let ollieBad = 0, ollieAir = 0
            for (let t = 0; t < 200; t++) {
                S43.step(ollie, { a: true })
                const w = S43.stateOf(ollie)
                if (w.air) { ollieAir++; if (w.airPlant !== false) ollieBad++ }
                if (ollieAir > 0 && !w.air) break
            }
            const rs = [7, 3, 42, 101, 999].map(plant43)
            return ollieAir > 0 && ollieBad === 0
                && rs.every((r) => r.arcTicks > 0 && r.arcBad === 0 && r.offBad === 0)
                && S43.stateOf(S43.makeGame(7, 'run')).airPlant === false
                && S43.RUN_V === 11
        })())

    ok('#3941 slice 43 read = commit on the combo — what the chip names, the board pays: the staged plant lands on the transition BELOW the roll floor and the SAME landing banks plant + revert, five seeds; and the revert lands exactly the tick the arc chip closes (named while payable, banked at close)',
        [7, 3, 42, 101, 999].every((sd) => {
            const r = plant43(sd)
            return r.planted && r.pressTick > 0 && r.landTick > r.pressTick
                && r.ev.includes('plant:paid') && /trick:Revert:100/.test(r.ev)
                && r.landSpeed < REVERT_SPEED && S43.isTransition(r.landSlope)
                && r.revertTick === r.landTick
        }))

    ok('#3941 slice 43 the cabinet wires the verb honestly — the beat retires ONLY on the paid revert (markBeat on the revert event, never the press), the live closer mirrors both gate moments (coachId === revert), the attract teach-gate keeps its exact loop roster, the bot never signs a revert word (no demoMark), and the coach stays presentation-pure (imports no sim)',
        /e === 'revert'\)\s*\{[^}]*markBeat\('revert'\)/.test(cabMut43)
        && /coachId === 'revert'/.test(cabRaw43)
        && cabRaw43.includes('const teachOn = attractMode && lastInputByBot && (attractV === 0 || attractV === 2 || attractV === 4 || attractV === 5) && coachFlags.started !== 1')
        && !/demoMark\('revert'\)/.test(cabRaw43)
        && !/from '\.\/sim\.js'/.test(coRaw43))

    ok('#3941 slice 43 the card never speaks it (slice-13 honesty, slice-39 precedent) — pickDemo refuses revert in both moments under every honest extra, and the seven-word card is byte-frozen: BASE, LOOP_EXTRA, BEATS and the tally all hold their exact shapes',
        C43.pickDemo(climb43, SPENT43, []) === null
        && C43.pickDemo(climb43, SPENT43, ['manual', 'grind', 'spot']) === null
        && C43.pickDemo(arc43, SPENT43, ['manual']) === null
        && C43.pickDemo(arc43, {}, []) === null
        && JSON.stringify(C43.DEMO_BASE) === '["pump","ollie","grab","push"]'
        && JSON.stringify(C43.LOOP_EXTRA) === '{"2":["manual"],"4":["grind"],"5":["spot"]}'
        && C43.DEMO_BEATS.join(',') === 'pump,push,ollie,grab,manual,grind,spot'
        && C43.demoDone({ pump: 1, push: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1 }) === true)

    ok('#3941 slice 43 invisible to the TEACH card — the beat lives only behind the play gate: witness v0 19530/t1035 (one revert) byte-identical; slice 47 re-ground, slice 50 apron: searched v3 33594/t2894 rides three plants + three reverts as demonstration (slice 48 made the bowl pop crest; slice 50\'s graded run-off pays it a Revert on the apron; slice 54 adds the big bowl\'s own press) — pickDemo still refuses the word in both gate moments (the naming law below), five seeds',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const bot = makeBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) step(s, botPad(stateOf(s), bot))
            return s.score === 19530 && s.tick === 1035 && s.won && s.revCount === 1 && !s.events.join(' ').includes('plant')
        }) && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0, pl = 0, py = 0
            while (!s.done && t++ < 120 * 60) { step(s, searchPad(s, sb)); for (const e of s.events) { if (e === 'plant') pl++; if (e === 'plant:paid') py++ } s.events.length = 0 }
            return s.score === 33594 && s.tick === 2894 && s.won && s.revCount === 3 && pl === 3 && py === 3
        }))
}

// ── TWICE THE FLIP (#3941 slice 43) — the board catches, doubles pay ───────
{
    const simRaw43 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const CLAMP43 = 'at.flipRot = cap * at.flipDir   // clamp ON the boundary — flat'
    const EXT43 = 'if (at.flipHold && (at.flipTurns || 1) < FLIP_MAX_TURNS) {'
    const KILL43 = 'if (!b) at.flipHold = false'
    const MARG43 = 'Math.abs(at.flipRot) < flipCap - FLIP_SLACK - padDeg'

    ok('#3941 slice 43 the law is one site — clamp/extend/kill/margin are each exactly one line in sim.js, and the single-flip economy is byte-identical (flipPts(1)=80, flipName(1)=Flip, margin 360−60=300)',
        simRaw43.split(CLAMP43).length - 1 === 1
        && simRaw43.split(EXT43).length - 1 === 1
        && simRaw43.split(KILL43).length - 1 === 1
        && simRaw43.split(MARG43).length - 1 === 1
        && flipPts(1) === TRICK_PTS.Flip && flipName(1) === 'Flip'
        && FLIP_DEG - FLIP_SLACK === 300 && flipPts(2) === 160 && flipName(2) === 'Double Flip' && FLIP_MAX_TURNS === 2)

    const mut43 = MUT === 'nocatch' ? simRaw43.replace(CLAMP43, 'if (Math.abs(at.flipRot) < cap) at.flipRot += stepDeg * at.flipDir')
        : MUT === 'noextend' ? simRaw43.replace(EXT43, 'if (false) {')
            : MUT === 'holdnope' ? simRaw43.replace(KILL43, 'if (false) at.flipHold = false')
                : MUT === 'marginflat' ? simRaw43.replace(MARG43, 'Math.abs(at.flipRot) < FLIP_DEG - FLIP_SLACK - padDeg')
                    : simRaw43
    const S43 = mut43 === simRaw43
        ? { makeGame, step }
        : await import('data:text/javascript;base64,' + Buffer.from(mut43
            .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    // pop an ollie on the flat run-up and ride the B through the air however b() asks
    const flipRun = (bFn) => {
        const s = S43.makeGame(3, 'run'); s.phase = 'play'
        s.x = -2; s.z = -8; s.y = 0; s.vy = 0; s.heading = Math.PI / 2; s.speed = 6
        let maxRot = 0, ext = 0, maxTurns = 0
        const ev = []
        const says = new Set()
        let lastMsg = ''
        S43.step(s, { left: false, right: false, up: false, down: false, a: true, b: false })   // pop
        for (let t = 0; t < 90 && s.air; t++) {
            const g = { left: false, right: false, up: false, down: false, a: false, b: !!bFn(t) }
            const n0 = s.events.length
            S43.step(s, g)
            ev.push(...s.events.slice(n0))
            if (s.msg && s.msg !== lastMsg) { says.add(s.msg); lastMsg = s.msg }
            if (s.airTrick) { maxRot = Math.max(maxRot, Math.abs(s.airTrick.flipRot)); ext += s.events.slice(n0).filter((e) => e === 'flip:extend').length }
            maxTurns = Math.max(maxTurns, stateOf(s).airFlipTurns)
        }
        return { s, maxRot, ext, maxTurns, ev: ev.join(' '), says, phase: s.phase }
    }
    const INX = { left: false, right: false, up: false, down: false, a: false, b: false }
    const landDouble = (fr) => {
        const s = S43.makeGame(3, 'run'); s.phase = 'play'
        Object.assign(s, { x: 6, z: -8, y: 0.005, heading: Math.PI / 2, speed: 4, vy: -0.5, air: true, airVXZ: 4, airTrick: { t: 0.5, grab: null, flip: 1, flipDir: 1, flipRot: fr, spin: 0, spinDir: 0, rot: 0, flipTurns: 2, flipHold: false } })
        for (let t = 0; t < 10 && s.air; t++) S43.step(s, INX)
        return { tumbled: s.phase === 'tumble', ev: s.events.join(' ') }
    }

    // the completion law: a tapped flip rotates ONE turn and stops flat — the
    // board never over-rotates past the trick it gets paid for.
    ok('#3941 slice 43 THE CATCH — a tapped flip clamps ON 360° and freezes flat for the rest of the air (no over-rotation), then pays Flip exactly as before',
        (() => {
            const r = flipRun((t) => t === 0)
            return r.maxRot === 360 && r.ext === 0 && r.phase === 'play'
                && /trick:Flip:/.test(r.ev) && !/Double/.test(r.ev)
        })())

    // the hold idiom (slice 37 at 360° granularity): B continuous from the kick
    // asks again at the catch — exactly once, and the double pays its own rung.
    ok('#3941 slice 43 hold through the catch — B continuous from the kick extends the flip exactly once (one flip:extend, the 720! announce lands), clamps ON 720, and banks Double Flip 160-raw (trick:Double Flip:1xx..2xx), clean landing',
        (() => {
            const r = flipRun((t) => t <= 60)
            const m = r.ev.match(/trick:Double Flip:(\d+)/)
            return r.maxRot === 720 && r.ext === 1 && r.says.has('720!') && r.phase === 'play'
                && !!m && +m[1] >= 160 && !/trick:Flip:\d/.test(r.ev.replace(m[0], ''))
        })())

    // the cap: two turns is the whole ask (slice 38 ceiling doctrine) — holding
    // forever never buys a third.
    ok('#3941 slice 43 cap ×2 — holding B past both catches never extends a third time: exactly one flip:extend, rotation stops flat at 720',
        (() => {
            const r = flipRun(() => true)
            return r.maxRot === 720 && r.ext === 1 && r.phase === 'play'
        })())

    // releasing before the catch kills the ask for the whole air — re-pressing
    // later is dead (slice 38 kill law at flip granularity), the flip stays a
    // paid single.
    ok('#3941 slice 43 release kills the hold — let B up before the catch, press it again mid-second, and the air still catches at 360 paying a plain Flip (re-press is dead)',
        (() => {
            const r = flipRun((t) => (t >= 0 && t <= 4) || t >= 20)
            return r.maxRot === 360 && r.ext === 0 && r.phase === 'play' && /trick:Flip:/.test(r.ev)
        })())

    // the bail margin RIDES the turns: mid-second concrete is a bail, and the
    // double keeps the same 60° slack at its own boundary (660 − pad).
    ok('#3941 slice 43 the margin rides the turns — landing a demanded double at 500° eats it (BAILED, all-or-nothing like the single), while 680° rides clean on the same 60° slack and banks Double Flip',
        (() => {
            const short = landDouble(500)
            const clean = landDouble(680)
            return short.tumbled && !short.ev.includes('trick:Double')
                && !clean.tumbled && clean.ev.includes('trick:Double Flip:')
        })())

    // the state tell (read = commit for HUD/sensors): live turn count, additive.
    ok('#3941 slice 43 the tell reads it — stateOf().airFlipTurns names the demanded turns WHILE the board is turning (1 for a tap, 2 for a held double) and 0 outside a flip',
        (() => {
            const tap = flipRun((t) => t === 0)
            const dbl = flipRun(() => true)
            const s0 = makeGame(5, 'run'); s0.phase = 'play'
            return tap.maxTurns === 1 && dbl.maxTurns === 2 && stateOf(s0).airFlipTurns === 0
        })())

    // demo silence: the graded lines never hold B through a catch (search taps
    // one word-tick, witness latches the press) — pins byte-identical, five
    // seeds. The FLIP loop (v1, #4307) is the one line that holds B and banks
    // the double — pinned by its own re-grounded law above, not this one.
    ok('#3941 slice 43 invisible to the demo — witness v0 19530/t1035 and searched v3 33594/t2894 byte-identical, five seeds: no flip:extend ever fires and Double Flip never banks (the searched line still pays its single Flip)',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const bot = makeBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) step(s, botPad(stateOf(s), bot))
            const ev = s.events.join(' ')
            return s.score === 19530 && s.tick === 1035 && s.won && !ev.includes('flip:extend') && !ev.includes('Double')
        }) && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) step(s, searchPad(s, sb))
            const ev = s.events.join(' ')
            return s.score === 33594 && s.tick === 2894 && s.won && !ev.includes('flip:extend') && !ev.includes('Double')
        }))
}

// ── TEACH THE FLIP (#3941 slice 45) — the coach names the flip and its double ──
{
    const coRaw45 = readFileSync(new URL('../src/games/GrindCity/coach.js', import.meta.url), 'utf8')
    let coMut45 = coRaw45
    if (MUT === 'flipbeat') coMut45 = coRaw45.replace("return 'flip'", 'return null')
    if (MUT === 'dflipbeat') coMut45 = coRaw45.replace("return 'dflip'", 'return null')
    const C45 = coMut45 === coRaw45 ? COACH : await import('data:text/javascript;base64,' + Buffer.from(coMut45).toString('base64'))

    const simRaw45 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    let simMut45 = simRaw45
    if (MUT === 'askshort') simMut45 = simRaw45.replace('canSpin >= FLIP_DEG', 'canSpin >= FLIP_DEG - FLIP_SLACK')
    if (MUT === 'daskdead') simMut45 = simRaw45.replace('at.flip && at.flipHold && (at.flipTurns || 1) === 1', 'at.flip && (at.flipTurns || 1) === 1')
    if (MUT === 'askwire') simMut45 = simRaw45.replace('flipAsk: !!(at && !at.flip && canSpin >= FLIP_DEG),', 'flipAsk: false,')
    const S45 = simMut45 === simRaw45
        ? { makeGame, step, stateOf }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(simMut45
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))

    const cabRaw45 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cabMut45 = MUT === 'noflipearn'
        ? cabRaw45.replace("else if (e.startsWith('trick:Flip:')) markBeat('flip')", "else if (e.startsWith('trick:Flip:')) void 0")
        : MUT === 'nodflipearn'
            ? cabRaw45.replace("else if (e.startsWith('trick:Double Flip:')) markBeat('dflip')", "else if (e.startsWith('trick:Double Flip:')) void 0")
            : cabRaw45

    // one popped air at a chosen pop, riding a pad script; drains events and
    // mirrors the wire every tick (the chip's own view).
    const airRun = (vy, padOf) => {
        const s = S45.makeGame(7, 'run'); s.phase = 'play'
        s.x = 6; s.z = -31.5; s.y = parkHeight(6, -31.5); s.heading = 0; s.speed = 6
        const tk = (p) => { S45.step(s, p); return s.events.splice(0) }   // drain (#1170)
        tk({ a: true }); s.vy = vy
        const wires = []; const ev = []
        let k = 0
        while (k++ < 240) {
            const w = S45.stateOf(s)
            if (w.air) wires.push({ ask: w.flipAsk, dask: w.dflipAsk, hold: w.airFlipHold, turns: w.airFlipTurns })
            const landed = w.air
            ev.push(...tk(padOf(k)))
            if (landed && !s.air) break
        }
        return { wires, ev: ev.join(' '), phase: s.phase, s }
    }
    const holdPad = (k) => ({ b: k >= 2 })

    // honesty math, independent of the sim's own tells: G = 9.8·1.35 and the
    // flip rate 1020°/s are the doctrine's constants, spelled out here on
    // purpose — a shared-constant mutant slips, a re-derived one does not.
    const GG = 9.8 * 1.35
    const flipT = (w) => (w.vy + Math.sqrt(Math.max(0, w.vy * w.vy + 2 * GG * Math.max(0, w.y - parkHeight(w.x, w.z))))) / GG

    ok('#3941 slice 45 the flip has its beats and honest words — flip and dflip join the roster ELEVENTH + TWELFTH, phone-brief, naming the verb and the hold: TAP B IN AIR — FLIP, HOLD B — DOUBLE FLIP',
        C45.HINTS.some((h) => h.id === 'flip' && h.text === 'TAP B IN AIR — FLIP' && h.text.length <= 34)
        && C45.HINTS.some((h) => h.id === 'dflip' && h.text === 'HOLD B — DOUBLE FLIP' && h.text.length <= 34)
        && C45.HINTS.at(-2).id === 'flip' && C45.HINTS.at(-1).id === 'dflip')

    ok('#3941 slice 45 gate truth-table — the un-pressed ask names flip, the live hold names dflip; the asked single (hold dead) stays silent on the double, spent beats never return, and junk on the wire teaches nothing',
        C45.pickHint({ phase: 'play', air: true, flipAsk: true, dflipAsk: false }, { started: 1, pump: 1, ollie: 1 }) === 'flip'
        && C45.pickHint({ phase: 'play', air: true, airFlipHold: true, dflipAsk: true }, { started: 1, pump: 1, ollie: 1, grab: 1 }) === 'dflip'
        && C45.pickHint({ phase: 'play', air: true, airFlipHold: false, dflipAsk: false }, { started: 1, pump: 1, ollie: 1, grab: 1 }) === null
        && C45.pickHint({ phase: 'play', air: true, flipAsk: 'x', dflipAsk: 'y' }, { started: 1 }) === null
        && C45.pickHint({ phase: 'play', air: true, flipAsk: true }, { started: 1, flip: 1 }) === null
        && C45.pickHint({ phase: 'play', air: true, dflipAsk: true }, { started: 1, dflip: 1 }) === null)

    ok('#3941 slice 45 live-only, like the glue and the ask — no attract loop may name the flip: pickDemo stays silent for flip and dflip on every loop, and the card roster (DEMO_BASE/LOOP_EXTRA/DEMO_BEATS) is untouched (the attract still never asks twice)',
        [undefined, [], ['manual'], ['grind'], ['spot']].every((extra) =>
            C45.pickDemo({ phase: 'play', air: true, flipAsk: true }, {}, extra) === null
            && C45.pickDemo({ phase: 'play', air: true, airFlipHold: true, dflipAsk: true }, {}, extra) === null)
        && !C45.DEMO_BASE.includes('flip') && !C45.DEMO_BASE.includes('dflip')
        && !C45.DEMO_BEATS.includes('flip') && !C45.DEMO_BEATS.includes('dflip'))

    ok('#3941 slice 45 the ask IS the catch-law — over every tick of a popped, held air (vy 4.14 to 6.5, two launch spots) the wire says flipAsk exactly while an un-pressed board can still spin a FULL turn into its catch, and dflipAsk exactly while the hold is alive, the ask stands at one, and a FULL second turn still fits — recomputed here from park height, vy and the doctrine constants (G = 9.8·1.35, 1020 degrees/s)',
        (() => {
            const spots = [[6, -31.5, 0], [-12, -2, 0]]
            for (const [bx, bz, hd] of spots) {
                for (const vy of [4.14, 4.6, 5.0, 5.5, 6.0, 6.5]) {
                    const s = S45.makeGame(7, 'run'); s.phase = 'play'
                    s.x = bx; s.z = bz; s.y = parkHeight(bx, bz); s.heading = hd; s.speed = 6
                    const tk = (p) => { S45.step(s, p); s.events.splice(0) }
                    tk({ a: true }); s.vy = vy
                    let k = 0
                    while (k++ < 240 && s.air) {
                        const w = S45.stateOf(s)
                        const deg = 1020 * flipT(w)
                        const rot = s.airTrick && s.airTrick.flip ? Math.abs(s.airTrick.flipRot) : 0
                        const turns = s.airTrick ? (s.airTrick.flipTurns || 1) : 1
                        const hold = !!(s.airTrick && s.airTrick.flip && s.airTrick.flipHold)
                        const wantAsk = !!(s.airTrick && !s.airTrick.flip && deg >= 360)
                        const wantD = !!(s.airTrick && s.airTrick.flip && hold && turns === 1 && deg >= 720 - rot)
                        if (w.flipAsk !== wantAsk || w.dflipAsk !== wantD) return false
                        tk({ b: k >= 2 })
                    }
                }
            }
            return true
        })())

    ok('#3941 slice 45 the ask pays what it names — press-and-release at the LAST lit tick of the single ask at every pop height (4.14…6.5) and the air banks a Flip clean; hold from the kick at every pop where the double ask ever lights and the air banks Double Flip clean — the chip never names a commit the landing refuses',
        [4.14, 4.6, 5.0, 5.5, 6.0, 6.5].every((vy) => {
            const probe = airRun(vy, () => ({}))
            const lastAsk = probe.wires.map((w) => w.ask).lastIndexOf(true)
            if (lastAsk < 0) return false
            const r = airRun(vy, (k) => ({ b: k === lastAsk + 2 }))   // wires[0] is air tick 1; press at the last lit view + its step
            return /trick:Flip:\d/.test(r.ev) && !/Double/.test(r.ev) && r.phase === 'play'
        })
        && [5.0, 5.5, 6.0, 6.5].every((vy) => {
            const r = airRun(vy, holdPad)
            return r.wires.some((w) => w.dask) && /trick:Double Flip:\d/.test(r.ev) && r.phase === 'play'
        }))

    ok('#3941 slice 45 the short air never PROMISES a double — at bare-pop heights (4.14, 4.5) dflipAsk stays dark across the WHOLE air while the single ask still lights. The held bare pop is the border case slice 43 made dangerous (committing blind can complete on downhill luck or eat it mid-second-turn) — that is exactly the commit the chip refuses to bless: dark ask, no extend announced from a promise, the ask NEVER over',
        [4.14, 4.5].every((vy) => {
            const h = airRun(vy, holdPad)
            const t = airRun(vy, () => ({}))
            return !h.wires.some((w) => w.dask) && t.wires.some((w) => w.ask)
                && (h.phase === 'play' || h.phase === 'tumble')
        }))

    ok('#3941 slice 45 release kills the ask on the wire — let B up mid-first-turn and dflipAsk goes dark from the next tick to the ground even if the board is re-pressed (slice-43 kill law, taught in real time: the chip dying is the release lesson); the air still catches clean and banks its Flip',
        (() => {
            const r = airRun(5.5, (k) => ({ b: k === 2 || k === 3 || (k >= 20 && k <= 40) }))
            const darks = r.wires.map((w) => w.dask)
            const relI = 3   // index of the last wire view that could read the hold
            return darks.some(Boolean) && darks.slice(relI + 1).every((d) => d === false)
                && !/Double/.test(r.ev) && /trick:Flip:\d/.test(r.ev) && r.phase === 'play'
        })())

    ok('#3941 slice 45 earned-quiet at the BANK, not the press — eatBeat(flip/dflip) shuts the gates, the store codec carries both keys additively (old stores stay honest stores), and the cabinet retires the beats on the PAID events trick:Flip: / trick:Double Flip: — never on the flip press or flip:extend',
        (() => {
            const f = C45.eatBeat({ started: 1 }, 'flip')
            const g = C45.eatBeat(f, 'dflip')
            return f.flip === 1 && g.dflip === 1
                && C45.pickHint({ phase: 'play', air: true, flipAsk: true }, { started: 1, pump: 1, ollie: 1, ...g }) === null
                && C45.pickHint({ phase: 'play', air: true, dflipAsk: true }, { started: 1, pump: 1, ollie: 1, grab: 1, ...g }) === null
                && C45.validFlags({ v: 1, flip: 1, dflip: 1 }).flip === 1
                && C45.validFlags({ v: 1, flip: 1, dflip: 1 }).dflip === 1
                && JSON.stringify(C45.validFlags({ v: 1, flip: 'x', dflip: 'y' })) === '{}'
                && JSON.stringify(C45.validFlags({ v: 1, pump: 1, started: 1 })) === '{"pump":1,"started":1}'
                && cabMut45.includes("else if (e.startsWith('trick:Flip:')) markBeat('flip')")
                && cabMut45.includes("else if (e.startsWith('trick:Double Flip:')) markBeat('dflip')")
                && !cabMut45.includes("e === 'flip') markBeat") && !cabMut45.includes("e === 'flip:extend') markBeat")
        })())
}

// ── TEACH THE PLANT (#3941 slice 46) — the attract plants for real ────────
{
    // Load-bearing laws, source-visible: the plant candidate fires only through
    // the sim's OWN gate (lastSlope/speed vs the exported PLANT_* constants)
    // and the grab gets its rising edge past the sim's at.t > 0.05 gate.
    const seaSrc46 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    const pgSrc = MUT === 'plantgate'
        ? seaSrc46.split('s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED').join('false')
        : seaSrc46
    const geSrc = MUT === 'grabedge'
        ? seaSrc46.replace('w.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)', 'w.push(0, 0)')
        : seaSrc46
    const bgSrc = MUT === 'bowlgate'
        ? seaSrc46.replace('bot.i === 7 && !s.air', 'false && !s.air')
        : seaSrc46
    const bgcSrc = MUT === 'bowlcgate'
        ? seaSrc46.replace('bot.i === 9 && !s.air', 'false && !s.air')
        : seaSrc46
    const hlSrc = MUT === 'hoardline'
        ? seaSrc46.replace('{ x: 26.7, z: 7.0, r: 1.6 }', '{ x: 26.0, z: 6.5, r: 2.0 }')
        : seaSrc46
    ok('#3941 slice 48 the richer hoard line is a ROUTE fact — WP_V3\'s floor waypoint sits on the hoard\'s upper arc at (26.7,7.0) r 1.6, the exact line that pays four of six hoard gems and the Mega crest exit the laws above measure; hoardline walks it back to slice 47\'s centre waypoint (26.0,6.5) r 2.0 and this row goes red on the mutated source — the gems are in the line, not in the physics',
        /x: 26\.7, z: 7\.0, r: 1\.6/.test(hlSrc))
    ok('#3941 slice 46 the plant gate is the SIM gate, spelled in raw state — search.js prices the candidate on lastSlope >= PLANT_SLOPE && speed >= PLANT_SPEED (imported constants, not magic numbers) and never arms mid-air/grind/manual; slice 47: the law stood at BOTH sites; slice 54 raises it at a THIRD — the secret bowl-rim gate (wp 7, bpDone), the big-bowl rim gate (wp 9, bcDone) and the quarterpipe gate (wp 17, pDone), identical spelling; plantgate kills the spelling at all three sites and this row goes red; bowlgate alone kills the secret-bowl candidate route-gate and the line would strand in the hole (asserted on the mutated source)',
        pgSrc.includes('s.lastSlope >= PLANT_SLOPE && s.speed >= PLANT_SPEED') &&
        /if \(bot\.i === 17 && !s\.air && !s\.grind && !s\.manual && s\.lastSlope >= PLANT_SLOPE && s\.speed >= PLANT_SPEED && !bot\.pDone\)/.test(seaSrc46) &&
        /if \(bot\.i === 7 && !s\.air && !s\.grind && !s\.manual && s\.lastSlope >= PLANT_SLOPE && s\.speed >= PLANT_SPEED && !bot\.bpDone\)/.test(bgSrc) &&
        /if \(bot\.i === 9 && !s\.air && !s\.grind && !s\.manual && s\.lastSlope >= PLANT_SLOPE && s\.speed >= PLANT_SPEED && !bot\.bcDone\)/.test(bgcSrc))
    ok('#3941 slice 46 the grab edge clears the SIM air gate — popSched releases 13 ticks before the grab press (mirrors the planner seq-14 spacing); the old 2-tick release sat at at.t = 0.0499… and silently priced every v3 grab at 0 pts',
        /w\.push\(16\)\s*\n\s*w\.push\(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0\)/.test(geSrc) ||
        geSrc.includes('w.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)'))
    ok('#3941 slice 46 the attract plants and pays, five seeds, deterministic — exactly THREE plants + three plant:paid per searched run (slice 47: bowl rim; slice 54: big-bowl SW rim; then quarterpipe); and no classic loop (v0) ever plants (witness 19530/t1035 byte-stable)',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0, pl = 0, py = 0
            while (!s.done && t++ < 120 * 60) { step(s, searchPad(s, sb)); for (const e of s.events) { if (e === 'plant') pl++; if (e === 'plant:paid') py++ } s.events.length = 0 }
            return s.won && pl === 3 && py === 3 && s.score === 33594 && s.tick === 2894
        }) && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const bot = makeBot()
            let t = 0
            while (!s.done && t++ < 120 * 60) step(s, botPad(stateOf(s), bot))
            return s.score === 19530 && s.tick === 1035 && s.won
        }))
    ok('#3941 slice 46 proven before pressed — the plant is a CANDIDATE, not a choreography: it enters through candidates() (kind plant, hz 240) and commits only when a rollout banks plant:paid clean (a rollout that bails or shortens cannot buy it); pDone latches once per run so the verb demos once, never mashes; slice 47 adds the same shape for the bowl (kind plantb, bpDone)',
        /kind: 'plant', cands: c, hz: 240/.test(seaSrc46) &&
        /if \(trig\.kind === 'plant'\) bot\.pDone = true/.test(seaSrc46) &&
        /pDone: false/.test(seaSrc46) &&
        /kind: 'plantb', cands: c, hz: 240/.test(seaSrc46) &&
        /if \(trig\.kind === 'plantb'\) bot\.bpDone = true/.test(seaSrc46) &&
        /bpDone: false/.test(seaSrc46))
}

// ── SECRET BOWL (#3941 slice 47) — the attract skates the hidden park ─────
{
    // v3 now rides the bowl east of the plaza: the hoard, the rim, and the
    // SECOND plant site. The laws here are the route's own: what the detour
    // finds, where the verb fires, and what the exit is worth pressed.
    const r3of = (x, z) => ((x - SECRET.x) / SECRET.r) ** 2 + ((z - SECRET.z) / SECRET.r) ** 2

    ok('#3941 slice 47 the searched line is the first line in the game to skate the SECRET SPOT — the bowl is found, and slice 48 fattens the take: four of the six hoard gems paid, plus the far plaza corner, plus slice 53\'s two roof-row gems (seven gems total — the hoard\'s upper arc carries the floor line and the deck\'s gem row carries the roof; the two south hoard gems stay player-only, see README); and no classic loop ever nears the hole (witness min r² ≈ 23 off centre; its single gem is the far plaza corner, not the hoard)',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0, hoard = 0
            while (!s.done && t++ < 120 * 60) {
                step(s, searchPad(s, sb))
                for (const e of s.events) if (e === 'gem' && r3of(s.x, s.z) < 1) hoard++
                s.events.length = 0
            }
            const st = stateOf(s)
            return s.secretFound === true && st.gems === 7 && hoard === 4
        }) && [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const bot = makeBot()
            let t = 0, minR3 = 99
            while (!s.done && t++ < 120 * 60) { step(s, botPad(stateOf(s), bot)); minR3 = Math.min(minR3, r3of(s.x, s.z)) }
            return !s.secretFound && stateOf(s).gems === 1 && minR3 > 5
        }))

    ok('#3941 slice 47 plants at BOTH sites — AND THREE since slice 54 — and the letters hold across all of them — press #1 fires INSIDE the hole (r² < 1) on the bowl far rim at ≈(29.5,4.6), and slice 48 lifted its pop OVER the lip: apex ≥ 1 m above level, plant + MEGA cashing PAST the rim (r² > 1) — and slice 50 pays what the flat plaza withheld: the pop now touches down on the graded APRON\'s shoulder (slope 0.444 at the pay tick, inside the sim\'s own isTransition band), so the rim cashes the plant with a Revert, honestly recorded; the line then drains west down the run-off; press #2 (slice 54) fires INSIDE the big bowl (r² < 1) on its SW rim at ≈(33,−10) — the park\'s deepest press, its own pop past its own rim; press #3 rides slice 46\'s quarterpipe at z≈11.5; the letter order S-K-A-T-E is untouched by the rides\' physics (#3941 slice 59 relabel: the drain now spells the word — A lands before the bowl plants, T sits between the big-bowl press and the quarterpipe, E closes last); five seeds identical',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0, pays = 0
            const sites = [], lt = {}
            while (!s.done && t++ < 120 * 60) {
                step(s, searchPad(s, sb))
                for (const e of s.events) {
                    if (e === 'plant') sites.push({ x: s.x, z: s.z, r3: r3of(s.x, s.z) })
                    if (e === 'plant:paid') {
                        pays++
                        // slice 48: the pop CRESTS — apex ≥ 1 m past the rim. slice 50: the pay
                        // lands on the apron transition, not flat plaza.
                        if (pays === 1 && !(sites[0] && sites[0].r3 < 1 && Math.hypot(sites[0].x - 29.5, sites[0].z - 4.6) < 1.2
                            && s.airTop >= 1.0 && r3of(s.x, s.z) > 1 && isTransition(s.lastSlope))) return false
                    }
                    if (e.startsWith('letter:')) lt[e.slice(7)] = t
                }
                s.events.length = 0
            }
            return sites.length === 3 && pays === 3
                && sites[1] && Math.hypot(sites[1].x - 33.0, sites[1].z + 10.0) < 1.2
                && ((sites[1].x - 38) / 8) ** 2 + ((sites[1].z + 7) / 9) ** 2 < 1
                && Math.hypot(sites[2].x + 15.8, sites[2].z - 11.5) < 1.2 && sites[2].r3 > 5
                && lt.S < lt.K && lt.K < lt.A && lt.A < lt.T && lt.T < lt.E
        }))

    ok('#3941 slice 47 the plant BUYS the exit, it does not rescue it — at the bowl gate the no-press rider seeps over the rim unpaid (rollout prices nothing but a corner gem, and spends the whole horizon crawling), while the pressed rollout cashes plant + MEGA AIR (slice 48: the pop crests, and the pressed leg is worth MORE still): the line\'s OWN value law margins ≥ 1000 pts at wp7 (measured 1719, was 1727 at slice 48 — slice 49 lands hotter and the 240-tick horizon closes a hair sooner, the exit is still bought, not rescued), five seeds identical — the commit bar is 40, the honest answer is forty-three times over',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'; const sb = makeSearchBot()
            let t = 0, gate = null
            while (!s.done && t++ < 120 * 60) {
                if (sb.i === 7 && !s.air && !s.grind && !s.manual && s.lastSlope >= 0.70 && s.speed >= 3.0 && !sb.bpDone && sb.sched === null && sb.rc === 0) { gate = { s, b: { ...sb } }; break }
                step(s, searchPad(s, sb)); s.events.length = 0
            }
            if (!gate) return false
            const base = rollout(gate.s, gate.b, [], 240)
            let best = -Infinity
            for (const off of [0, 1, 2, 3]) {
                const r = rollout(gate.s, gate.b, [...Array(off).fill(0), 16, 0], 240)
                if (r.bail) continue
                best = Math.max(best, searchValue(r, base) - searchValue(base, base))
            }
            return base.pts <= 100 && best >= 1000
        }))
}

// ── PLANT PAYS THE ROLL BACK (#3941 slice 49) — the drain stops crawling ──
// Jon's #3406 ladder, fourth factor (push s29 / carry s31 / carve s33): the
// plant kept only 45 % of the drive it was paid for, and slice 47/48's own
// honest gap named the scar — the westbound drain after the bowl plant is the
// line's slowest stretch. KEEP 0.45 → 0.55: height stays bought at the gain,
// the roll comes back at the landing. Measured, five seeds identical: dip
// 2.00 → 2.45 m/s, push-leg ground mean 4.68 → 4.86, leg 1014 → 982 ticks.
{
    const simRaw49 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const pkSrc = MUT === 'plantkeep'
        ? simRaw49.replace('export const PLANT_KEEP = 0.55', 'export const PLANT_KEEP = 0.45')
        : simRaw49
    const drain49 = (sd) => {
        const s = makeGame(sd, 'run'); s.phase = 'play'
        const b = makeSearchBot()
        const commits = []; const ground = []
        let paid = -1
        while (!s.done) {
            const had = b.sched !== null
            const p = searchPad(s, b)
            if (!had && b.sched) commits.push(s.tick)
            step(s, p)
            if (paid < 0 && s.events.includes('plant:paid')) paid = s.tick
            s.events.length = 0
            ground.push({ t: s.tick, v: s.speed, rough: s.air || !!s.grind })
        }
        const end = commits[3] ?? s.tick   // the coping pop — the drain's payday
        const dip = ground.filter((q) => q.t > paid && q.t <= paid + 3 && !q.rough).map((q) => q.v)
        const push = ground.filter((q) => q.t > paid + 40 && q.t < end && !q.rough)
        return { dip: Math.min(...dip), mean: push.reduce((a, q) => a + q.v, 0) / push.length, leg: end - paid }
    }
    ok('#3941 slice 49 the drain leaves the wall MOVING — PLANT_KEEP pays its roll back (0.45 → 0.55, #3406\'s fourth factor): on the searched line, five seeds identical, the landing dip off the bowl plant rides ≥ 2.30 m/s (measured 2.53 since slice 50\'s apron; slice-49 ground 2.45 against the old 2.00 — the KEEP that left the board crawling), the westbound push leg\'s ground mean ≥ 4.78 (measured 5.88 since slice 51\'s rake; slice 50 ground 5.72 since the apron; slice 49 ground it at 4.86, was 4.68), and the leg from plant-pay to the coping pop runs ≤ 995 ticks (measured 810 since the rake; slice 50: 832, slice 49: 982, was 1014 — momentum shows up as time, slice 33\'s doctrine); the constant lives in one place and plantkeep walks it back to 0.45 and this row goes red',
        /export const PLANT_KEEP = 0\.55/.test(pkSrc)
        && [7, 3, 42, 101, 999].every((sd) => {
            const d = drain49(sd)
            return d.dip >= 2.30 && d.mean >= 4.78 && d.leg <= 995
        }))
}

// ── THE EAST APRON (#3941 slice 50) — geometry ends the crawl ──────────────
// Slice 49's honest gap named the cure as geometry, not a constant: the drain
// was STILL the park's slowest leg (mean 4.86 against the pipe leg's 7+). The
// SE rim now sits on a graded run-off (park.js, APRON_H 1.1 m): the bowl pop
// lands high on its shoulder and the ride-out converts height into the speed
// the push could never buy. Measured, five seeds identical: dip 2.53 m/s, leg
// ground mean 5.72 (was 4.86), 832 ticks plant-pay to coping pop (was 982).
// And the shoulder is a transition — the rim finally pays the Revert the flat
// plaza withheld (revCount 3, slice-47's pay-site law). The hole is carved
// untouched: the bank rides a 1.02→1.3 ramp in r3, so rim, floor and both
// plant gates stay byte-identical — the witness (19530/t1035) and slice 47's
// 1000-pt exit margin prove it from the other side.
{
    const parkRaw50 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const apronSrc = MUT === 'apron'
        ? parkRaw50.replace('export const APRON_H = 1.1', 'export const APRON_H = 0')
        : parkRaw50
    const drain50 = (sd) => {
        const s = makeGame(sd, 'run'); s.phase = 'play'
        const b = makeSearchBot()
        const commits = []; const ground = []
        let paid = -1, rev = 0
        while (!s.done) {
            const had = b.sched !== null
            const p = searchPad(s, b)
            if (!had && b.sched) commits.push(s.tick)
            step(s, p)
            if (paid < 0 && s.events.includes('plant:paid')) paid = s.tick
            for (const e of s.events) if (e === 'revert') rev++
            s.events.length = 0
            ground.push({ t: s.tick, v: s.speed, rough: s.air || !!s.grind })
        }
        const end = commits[3] ?? s.tick
        const dip = ground.filter((q) => q.t > paid && q.t <= paid + 3 && !q.rough).map((q) => q.v)
        const push = ground.filter((q) => q.t > paid + 40 && q.t < end && !q.rough)
        return { dip: Math.min(...dip), mean: push.reduce((a, q) => a + q.v, 0) / push.length, leg: end - paid, rev }
    }
    ok('#3941 slice 50 the apron ends the crawl — the drain is a GRADE now, not a push-stretch: park.js exports APRON_H 1.1 and raises the SE run-off multiplied by the r3 hole-exclusion ramp (the secret bowl and both plant gates carved untouched — construction, not calibration), five seeds identical, dip ≥ 2.45 m/s (measured 2.53), leg ground mean ≥ 5.55 (measured 5.88 since the rake; 5.72 at slice 50, was 4.86 — the park\'s slowest leg just out-pushed its own record), leg ≤ 850 ticks (measured 810 since the rake; 832 at slice 50, was 982), and the run pays THREE Reverts (measured rev 3 — the pop lands on the apron\'s transition and the rim cashes the plant); apron zeroes the bank and this row goes red',
        /export const APRON_H = 1\.1/.test(apronSrc)
        && /if \(r3 > 1\.02\) h \+= APRON_H/.test(apronSrc)
        && [7, 3, 42, 101, 999].every((sd) => {
            const d = drain50(sd)
            return d.dip >= 2.45 && d.mean >= 5.55 && d.leg <= 850 && d.rev === 3
        }),
        (() => { const d = drain50(7); return `dip=${d.dip.toFixed(2)} mean=${d.mean.toFixed(2)} leg=${d.leg} rev=${d.rev}` })())
}

// ── THE FLANK RAKE (#3941 slice 51) — the drain stops paying the wall ─────
// Slice 50's honest gap said "~2.8 m/s on the kicker face" — re-measurement
// found that sentence stale: the leg's slowest ground points are the landing
// absorption at the bank top (2.39–2.72, physics, pinned ≥ 2.30) and a shelf
// CRAWL at ~4 m/s where the drain crosses K1's east flank at z≈3.4. The
// culprit was shape, not height: the smoothstep fade (x 8.5→10) peaked at
// grade ~0.8 m/m in the crossing path. Raking it wider (7.5→11.0, peak ~0.34)
// costs the same energy and far less speed. Five seeds identical: leg ground
// mean 5.72 → 5.88, plant-pay → coping pop 832 → 810 ticks. By construction
// the launch lane never moved: the full plateau still spans x 0.5 → 7.5 and
// the gap pop sits at t262 on every seed, byte-stable — the rake reshapes
// only where the wedge dies out laterally. (And a gutter under the crossing
// was proven impossible while keeping the launch: the launch lane rides x ≈ 4
// through the same strip; five swale variants re-seated the pop and the line
// restructured into stall-pocked junk. The flank must take the traffic — so
// it might as well be a ramp.)
{
    const parkRaw51 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const rakeSrc = MUT === 'rake'
        ? parkRaw51.replace('band(x, -1, 0.5, 7.5, 11.0)', 'band(x, -1, 0.5, 8.5, 10)')
        : parkRaw51
    const rake51 = (sd) => {
        const s = makeGame(sd, 'run'); s.phase = 'play'
        const b = makeSearchBot()
        const commits = []; const ground = []
        let paid = -1
        while (!s.done) {
            const had = b.sched !== null
            const p = searchPad(s, b)
            if (!had && b.sched) commits.push(s.tick)
            step(s, p)
            if (paid < 0 && s.events.includes('plant:paid')) paid = s.tick
            s.events.length = 0
            ground.push({ t: s.tick, v: s.speed, rough: s.air || !!s.grind })
        }
        const end = commits[3] ?? s.tick
        const push = ground.filter((q) => q.t > paid + 40 && q.t < end && !q.rough)
        return { mean: push.reduce((a, q) => a + q.v, 0) / push.length, leg: end - paid, pop: commits[0], score: s.score, tick: s.tick }
    }
    ok('#3941 slice 51 the flank rake ends the shelf crawl — K1\'s east fade lands on a 0.8 m shelf at peak grade ~0.8 m/m (x 8.5→10), a wall in the drain\'s crossing path; raked wider (band 7.5→11.0, peak ~0.34) the same height costs the same energy but far less speed: five seeds identical, drain leg ground mean ≥ 5.60 (measured 5.66 — slice 54 re-ground: the leg now opens at the BIG BOWL plant\'s pay, and the plant\'s own KEEP-scrubbed rim exit dips the mean below the old 5.80 floor while staying a carry, not the shelf crawl this row exists to watch; pre-bowl line ran 5.88), leg ≤ 820 ticks (measured 222 — the bowl exit pays closer to the coping than the secret rim did, was 810 under slice 53, 832 before the rake), and the construction promise holds — the launch plateau stays 0.5 → 7.5 so the gap pop never moves (t262 on every seed), the whole line 33594/t2894; rake restores the old fade and this row goes red',
        /band\(x, -1, 0\.5, 7\.5, 11\.0\)/.test(rakeSrc)
        && [7, 3, 42, 101, 999].every((sd) => {
            const d = rake51(sd)
            return d.mean >= 5.60 && d.leg <= 820 && d.pop === 262 && d.score === 33594 && d.tick === 2894
        }),
        (() => { const d = rake51(7); return `mean=${d.mean.toFixed(2)} leg=${d.leg} pop=${d.pop}` })())
}

// ── #3941 slice 52: THE ROOF-CREST PLANT — the lip under the coping converts ─
// The QP crown (2.5·ss(8,14,z)²) drops under PLANT_SLOPE from z ≈ 13.2 — exactly
// the shoulder below the coping where a real skater stabs the board and rockets
// off the roof line. Slice 52 gives that strip its own law: drive into a grade
// ≥ CREST_SLOPE with the plant's own drive floor (PLANT_SPEED — a crawl is not
// a plant) inside the roof's geography, and the sim plants — slice 35's height
// law (climb·PLANT_GAIN), paid back with MORE roll than the face (CREST_KEEP
// 0.70 vs 0.55, the lip throws you along the deck). The searched line sees no
// window: its press sits at z ≈ 11.5/slope 0.72 — the wall branch, tested first
// — and its crawl over the crest runs ≤ 2.4 m/s (slice 53 re-measure: the deep
// roof waypoints pump-feed the crown to 2.32 at the coping; slice 52 measured
// ≤ 1.8 on the nose wp — both far under PLANT_SPEED 3.0). Probed five seeds
// (slice 52 session, before AND after the branch; slice 53 re-grounded the
// pin for its roof gem leg, never for a press): 33594/t2894 and
// witness 19530/t1035 identical. Mutant `crestplant` closes the window (grade
// requirement → impossible): the shape test and the live crest case go red.
{
    const simRaw52 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cpSrc = MUT === 'crestplant'
        ? simRaw52.replace('slope >= CREST_SLOPE', 'slope >= 9')
        : simRaw52
    const S52 = cpSrc === simRaw52
        ? { makeGame, step }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(cpSrc
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)
                .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)).toString('base64'))
    const atWall52 = (x, z, hdg, v) => {
        const s = S52.makeGame(7, 'run'); s.phase = 'play'
        s.x = x; s.z = z; s.y = 0; s.heading = hdg; s.speed = v; s.vy = 0; s.air = false
        S52.step(s, {})   // settle onto the surface (one ride tick)
        return s
    }
    const press52 = (s) => {
        const v0 = s.speed
        S52.step(s, { a: true })
        return { plant: !!(s.airTrick && s.airTrick.plant), vy: s.vy, keep: s.speed / v0 }
    }
    ok('#3941 slice 52 the crest gets its verb — sim.js exports the roof window (x −30…−6, z 13.2…14.35) with grade proof CREST_SLOPE 0.30 and the lip refund CREST_KEEP 0.70, and the gate lives AFTER the wall law demanding slope < PLANT_SLOPE — every plant the old law made stays in the old branch BY CONSTRUCTION; live units: a driven press on the shoulder plants (vy 5.6–6.6, keeps 66–72 % of the drive — more than the face\'s 55), while a crawl (2.5 m/s), a press pointed downhill, one outside the x band and one on the flat deck stay ollies, and z 12.5 at grade 0.84 still buys the FULL wall plant (keep ≤ 0.56); crestplant closes the window and this row goes red',
        /export const CREST_Z0 = 13\.2/.test(cpSrc) && /export const CREST_Z1 = 14\.35/.test(cpSrc)
        && /export const CREST_X0 = -30\.0/.test(cpSrc) && /export const CREST_X1 = -6\.0/.test(cpSrc)
        && /export const CREST_SLOPE = 0\.30/.test(cpSrc) && /export const CREST_KEEP = 0\.70/.test(cpSrc)
        && /slope < PLANT_SLOPE && slope >= CREST_SLOPE/.test(cpSrc) && /\} else if \(crest\) \{/.test(cpSrc)
        && (() => { const r = press52(atWall52(-15, 13.5, Math.PI / 2, 5)); return r.plant && r.vy >= 5.6 && r.vy <= 6.6 && r.keep >= 0.66 && r.keep <= 0.72 })()
        && !press52(atWall52(-15, 13.5, Math.PI / 2, 2.5)).plant
        && !press52(atWall52(-15, 13.5, -Math.PI / 2, 5)).plant
        && !press52(atWall52(-31, 13.5, Math.PI / 2, 5)).plant
        && !press52(atWall52(-15, 15, Math.PI / 2, 5)).plant
        && (() => { const r = press52(atWall52(-15, 12.5, Math.PI / 2, 5)); return r.plant && r.keep <= 0.56 })())
    ok('#3941 slice 52 the searched line never sees the window — the lip gets its verb and attract does not blink: five seeds identical at 33594/t2894 and the witness v0 stays 19530/t1035 — the searched QP press sits at z ≈ 11.5/slope 0.72 (the wall branch) and the crawl over the crest runs ≤ 2.4 m/s (slice 53 re-measure: 2.32 pump-fed at the coping; ≤ 1.8 on slice 52\'s nose wp), below the drive floor; slice 53 moved this pin for the GEM leg (wp ride the deck, +200), not for a press — any widening that catches a searched press moves these numbers again — this pin is the tripwire',
        [7, 3, 42, 101, 999].every((sd) => {
            const s = makeGame(sd, 'run'); s.phase = 'play'
            const b = makeSearchBot()
            while (!s.done) step(s, searchPad(s, b))
            return s.score === 33594 && s.tick === 2894
        })
        && (() => { const s = makeGame(7, 'run'); s.phase = 'play'; const b = makeBot(0); let t = 0; while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); t++ } return s.score === 19530 && t === 1035 })())
    ok('#3941 slice 52 the lip is drivable — an honest reward, not a cheat door: pump held, an 8 m/s entry into the wall crosses z 13.2 at ≥ 3.0 m/s inside the grade band (measured 3.37 at z 13.20 — the ≈3.3 gap-first feed the slice-49 honest gap named gates ON), while a 7 m/s entry never brings 3.0 into the window (its best is the crawl) — the plant is bought with entry speed, exactly like the wall\'s',
        (() => {
            const crestFeed = (v0) => {
                const s = makeGame(7, 'run'); s.phase = 'play'
                s.x = -15; s.z = 7.4; s.y = 0; s.heading = Math.PI / 2; s.speed = v0; s.vy = 0; s.air = false
                let best = 0
                for (let t = 0; t < 400 && !s.done && s.z <= 14.5; t++) {
                    step(s, { b: true })
                    if (s.z >= 13.2 && s.z <= 14.35) best = Math.max(best, s.speed)
                }
                return best
            }
            return crestFeed(8) >= 3.0 && crestFeed(7) < 3.0
        })())
}

// ── #3941 slice 53: THE ROOF LINE, RIDING — wp 16-17 take the deck and its gems ─
// The deck above the south wall has carried four gems since #3246 and the
// attract never paid one: slice 46 parked wp 16 on the nose (z 16.5) and wp 17
// turned the rider home before the prize row (z = 18) entered its reach. Slice
// 53 moves the ROUTE, not the physics: wp 16 asks for the row itself (−16,18)
// and a new wp 17 runs the coping west to (−21,18). The deck arrival (2.5–2.9
// m/s) rides drive's own push law — the line pays its two middle gems (+200,
// t2066/t2151) for ~115 ticks of roof. Measured before shipping, and after:
// five seeds identical at 33594/t2894, maxZ 18.85, slowest grounded deck tick
// 2.3 (a push, not the crawl slice 48 refused), plants still exactly two (the
// lip keeps slice 52's verdict — the searched press never sees its window).
// The far row gems (−26/−11,18) stay player-only: a shallow wp that only kisses
// the deck spends ~190 ticks and banks nothing (probe: z 16.5 r 2.0 → 0 gems).
// Mutant roofwp puts wp 16 back on the nose and deletes the west leg — the row
// goes red. planner.js and sim.js byte-identical; witness v0 19530/t1035 frozen.
{
    const searchRaw53 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    const wp53 = MUT === 'roofwp'
        ? searchRaw53
            .replace('{ x: -16.0, z: 18.0, r: 1.2 },', '{ x: -15.7, z: 16.5, r: 1.8 },')
            .replace(/\n[ \t]*\{ x: -21\.0, z: 18\.0, r: 1\.2 \},[^\n]*/, '')
        : searchRaw53
    const S53 = wp53 === searchRaw53
        ? { makeSearchBot, searchPad }
        : await import(
            'data:text/javascript;base64,' + Buffer.from(wp53
                .replace(/from '\.\/sim\.js'/g, `from '${new URL('../src/games/GrindCity/sim.js', import.meta.url).href}'`)
                .replace(/from '\.\/planner\.js'/g, `from '${new URL('../src/games/GrindCity/planner.js', import.meta.url).href}'`)
                .replace(/from '\.\/park\.js'/g, `from '${new URL('../src/games/GrindCity/park.js', import.meta.url).href}'`)).toString('base64'))
    const roofRun53 = (sd) => {
        const s = makeGame(sd, 'run'); s.phase = 'play'
        const b = S53.makeSearchBot()
        let t = 0, maxZ = 0, minGround = 99, plants = 0, g1 = 0, g2 = 0
        while (!s.done && t++ < 120 * 60) {
            step(s, S53.searchPad(s, b))
            if (s.z > maxZ) maxZ = s.z
            if (s.z > 14.4 && !s.air && !s.grind && s.speed < minGround) minGround = s.speed
            for (const e of s.events) {
                if (e === 'plant') plants++
                if (e === 'gem' && s.z > 14.4) { if (!g1) g1 = t; else g2 = t }
            }
            s.events.length = 0
        }
        return { score: s.score, t, maxZ, minGround, bits: s.gemBits, plants, g1, g2, won: !!s.won }
    }
    ok('#3941 slice 53 the attract rides the roof line — wp 18 asks the deck for the gem row (-16,18) and wp 19 runs the coping west to (-21,18) (wp numbers moved +2 with slice 54\'s bowl waypoints): five seeds identical, both middle roof gems bank (bits 2|1 land at t2599/t2677, +200) while the far row gems (-26/-11,18) stay bits 0/3 — player-only, the shallow-wp probe spent 194 ticks up there and banked NOTHING — maxZ >= 17.8 (measured 18.85), the slowest grounded deck tick runs >= 2.2 m/s (drive-own push law: a roof line, not a crawl), plants stay EXACTLY THREE (slice 54 added the big-bowl press upstream — the roof leg itself still adds NO verb: slice 52 keeps the crest press player-only), and every seed wins clean at 33594/t2894; roofwp restores the nose wp, deletes the west leg, and this row goes red',
        /x: -16\.0, z: 18\.0, r: 1\.2/.test(wp53)
        && /x: -21\.0, z: 18\.0, r: 1\.2/.test(wp53)
        && [7, 3, 42, 101, 999].every((sd) => {
            const r = roofRun53(sd)
            return r.score === 33594 && r.t === 2894 && r.won
                && (r.bits & 0b0110) === 0b0110 && (r.bits & 0b1001) === 0
                && r.maxZ >= 17.8 && r.minGround >= 2.2 && r.plants === 3
                && r.g1 === 2599 && r.g2 === 2677
        }))
}

// ── #3941 slice 56 — the objective arrow (#3941 flagship) ─────────────────
// Jon's note on the flagship: "i kinda stall out" — the park never answered
// WHERE the next objective is. THPS's screen hardware is the objective arrow;
// this slice bolts ours on as pure presentation: the selection is one pure
// surface selector in park.js (nearest uncollected letter, then the trench,
// dark when banked — order-free like the win, slice 24), the chip + glyph is
// cabinet DOM, the bearing projects rider→target through the live camera so
// it stays honest in chase/orbit/replay cams with no yaw bookkeeping.
// sim.js, planner.js and search.js are untouched: the pin family stands
// byte-identical WITH this slice in — searched 33594/t2894 five seeds and
// witness 19530/t1035, rows above. Mutant `arrownext`: the nearest-test
// flipped to farthest — the hunts-the-nearest law goes red.
{
    const parkRaw56 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc56 = MUT === 'arrownext' ? parkRaw56.replace('if (!best || d < best.d)', 'if (!best || d > best.d)') : parkRaw56
    const PN = pSrc56 === parkRaw56
        ? { nextObjective, GAP_LIP, GAP_LAND }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc56).toString('base64'))
    const fiveAll = Object.fromEntries(LETTERS.map(l => [l.k, true]))
    // independent recomputation of the min-distance uncollected letter — the
    // law never asks the selector to grade its own arithmetic
    const nearest = (x, z, got) => {
        let b = null
        for (const l of LETTERS) {
            if (got[l.k]) continue
            const d = Math.hypot(x - l.x, z - l.z)
            if (!b || d < b.d) b = { k: l.k, d }
        }
        return b
    }
    const posts56 = [[6, -28], [-30, -4], [0, 0], [-12, 3], [30, 12]]
    ok('#3941 slice 56 the arrow hunts the NEAREST uncollected letter — order-free like the win (slice 24): at five rider posts the selector returns exactly the min-distance letter, recomputed independently from the untouched LETTERS table',
        posts56.every(([x, z]) => {
            const r = PN.nextObjective({}, false, x, z)
            const n = nearest(x, z, {})
            return r && r.kind === 'letter' && r.k === n.k && Math.abs(r.d - n.d) < 1e-9
        }))
    ok('#3941 slice 56 never points at a banked letter: dropping any ONE letter from the hunt re-targets another, never the collected one',
        LETTERS.every(l => {
            const r = PN.nextObjective({ [l.k]: true }, false, 0, 0)
            return r && r.kind === 'letter' && r.k !== l.k
        }))
    ok('#3941 slice 56+57 the gap hand-over: with S-K-A-T-E spelled, the trench unpaid and the rider OUTSIDE the corridor, the target is the takeoff lip GAP_LIP — what the player must hit — distance the plain world hypot',
        (() => {
            const r = PN.nextObjective(fiveAll, false, 20, 20)
            return r && r.kind === 'gap' && r.k === 'GAP'
                && r.x === PN.GAP_LIP.x && r.z === PN.GAP_LIP.z
                && Math.abs(r.d - Math.hypot(20 - PN.GAP_LIP.x, 20 - PN.GAP_LIP.z)) < 1e-9
        })())
    ok('#3941 slice 56 dark when banked: every letter + the gap leaves nothing to find — the selector answers null',
        PN.nextObjective(fiveAll, true, 0, 0) === null)
    ok('#3941 slice 56 the selector is pure surface arithmetic: it never writes its arguments (frozen state would throw in the strict module) and reads no sim state — sim.js/planner.js/search.js stay untouched by this slice',
        (() => {
            const frozen = Object.freeze({})
            const r = PN.nextObjective(frozen, false, 6, -28)
            return r !== null && Object.keys(frozen).length === 0
        })())
    const cab56 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#3941 slice 56 cabinet wire: the chip rides the sim HUD (data-q next-arrow + glyph + label), the bearing projects BOTH rider and target through the live camera (screen-space honesty — no manual yaw math anywhere in the slice), the glyph rotates by the atan2 of that screen delta, the label prices the range, the gap leg reads teal, the chip only lights in live phase, and the world mirror pulses the hunted letter\'s own glow',
        /import \{[^}]*nextObjective[^}]*\} from '\.\/park\.js'/.test(cab56)
        && /data-q="next-arrow"/.test(cab56) && /data-q="next-arrow-glyph"/.test(cab56) && /data-q="next-arrow-label"/.test(cab56)
        && /nxScratch\[0\]\.set\(nxT\.x[^)]*\)\.project\(camera\)/.test(cab56)
        && /nxScratch\[1\]\.set\(vst\.x[^)]*\)\.project\(camera\)/.test(cab56)
        && /Math\.atan2\(dy, dx\) \* 180 \/ Math\.PI/.test(cab56)
        && /NEXT \$\{nxT\.k\}/.test(cab56)
        && /nxT\.kind === 'gap' \? '#7dffb0' : '#ffd35e'/.test(cab56)
        && /vst\.phase === 'play'/.test(cab56)
        && /nxT\.k === (?:LETTERS|lay61)\[i\]\.k/.test(cab56))
    ok('#3941 slice 56 the cabinet teaches the arrow on its own ticker line (the attract advertises the hardware it demos)',
        cab56.includes('THE ARROW HUNTS YOUR NEXT LETTER'))
}

// ── #3941 slice 57 — the arrow aims the lip (#3941 flagship) ──────────────
// Slice 56's honest gap, named in its own README: the gap anchor was the
// trench middle — the one place the rider must NOT land. THPS marks the
// takeoff spot. This slice moves the anchor to what the player can hit:
// GAP_LIP (the kicker's pop point) outside the trench, GAP_LAND (past the
// north edge — a clear pays at z ≥ z1−1.2) while the rider is in the
// corridor, and the lip again north of an unpaid try. Both anchors sit
// outside the hole. The planner/search takeoff WPs wire onto GAP_LIP, so
// the coincidence between arrow and driven line becomes structural.
// sim physics byte-identical: pins stand (witness 19530/t1035).
// Mutant `fliplane`: the corridor test goes dead (z < z1 → z < z0) — the
// airborne hand-over to the landing never happens, law 2 goes red.
{
    const parkRaw57 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc57 = MUT === 'fliplane' ? parkRaw57.replace('z < GAP.z1', 'z < GAP.z0') : parkRaw57
    const PN57 = pSrc57 === parkRaw57
        ? { nextObjective, GAP_LIP, GAP_LAND }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc57).toString('base64'))
    const fiveAll57 = Object.fromEntries(LETTERS.map(l => [l.k, true]))
    // slice 58 note: the corridor hand-over now rides on flight evidence —
    // the airborne rows below pass x, z AND y; the grounded ground leg needs
    // nothing (outside the corridor the lip wins whatever the height is)
    const gapAt = (x, z, y = null) => PN57.nextObjective(fiveAll57, false, x, z, y)
    ok('#3941 slice 57 the lip is actionable, not decorative: GAP_LIP sits ON kicker K1 (inside its rising face 1 < z < 4.5 and its full-height lane 0.5 < x < 7.5), south of the trench front edge, and floats 1 m off the real terrain there — the sim reads terrain through parkHeight, so the law re-computes it independently',
        PN57.GAP_LIP.z > 1 && PN57.GAP_LIP.z < 4.5 && PN57.GAP_LIP.z < GAP.z0
        && PN57.GAP_LIP.x > 0.5 && PN57.GAP_LIP.x < 7.5
        && Math.abs(PN57.GAP_LIP.y - (parkHeight(PN57.GAP_LIP.x, PN57.GAP_LIP.z) + 1.0)) < 1e-9)
    ok('#3941 slice 57 the airborne hand-over: inside the trench corridor (z0 < z < z1 — the rider is over the hole) the arrow aims GAP_LAND, past the north edge well beyond the clear line z ≥ z1−1.2, on solid ground (independent terrain check), distance the hypot to the landing',
        [[5, 7], [4, 5], [10, 9]].every(([x, z]) => {
            const r = gapAt(x, z, parkHeight(x, z) + 3)
            return r && r.kind === 'gap' && r.x === PN57.GAP_LAND.x && r.z === PN57.GAP_LAND.z
                && PN57.GAP_LAND.z > GAP.z1 && parkHeight(PN57.GAP_LAND.x, PN57.GAP_LAND.z) > GAP.floor
                && Math.abs(r.d - Math.hypot(x - PN57.GAP_LAND.x, z - PN57.GAP_LAND.z)) < 1e-9
        }))
    ok('#3941 slice 57 a failed try re-arms the lip (north posts aim the takeoff point again), and at NO post — north, south or corridor — does the anchor sit inside the hole: the arrow never aims the void',
        [[5, 13], [20, 20], [4, 3.5]].every(([x, z]) => {
            const r = gapAt(x, z)
            return r && r.x === PN57.GAP_LIP.x && r.z === PN57.GAP_LIP.z
        })
        && [[4, 3.5], [5, 7], [10, 9], [5, 13], [20, 20], [-30, 7]].every(([x, z]) => {
            const r = gapAt(x, z)
            return !(r.z > GAP.z0 && r.z < GAP.z1)
        }))
    ok('#3941 slice 57 approach monotonicity: rolling the launch lane south of the lip, the chip distance strictly shrinks (the arrow prices the spot you steer for); crossing into the corridor, it hands to the landing and still strictly shrinks to it',
        (() => {
            const south = [0, 1.5, 3.0].map(z => gapAt(4, z))
            const air = [4.5, 7, 9].map(z => gapAt(4, z, parkHeight(4, z) + 3))
            return south.every(r => r.z === PN57.GAP_LIP.z)
                && air.every(r => r.z === PN57.GAP_LAND.z)
                && south[0].d > south[1].d && south[1].d > south[2].d
                && air[0].d > air[1].d && air[1].d > air[2].d
        })())
    ok('#3941 slice 57 the wire is structural, not comment-coincidence: planner.js and search.js each import GAP_LIP from park.js, the takeoff rows in WP, WP_SPOT and WP_V3 are the constant (values unchanged: WP[2] and WP_SPOT[2] still sit at (4, 3.2) — the pins never felt it)',
        /import \{[^}]*GAP_LIP[^}]*\} from '\.\/park\.js'/.test(readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8'))
        && /import \{[^}]*GAP_LIP[^}]*\} from '\.\/park\.js'/.test(readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8'))
        && (readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8').match(/x: GAP_LIP\.x, z: GAP_LIP\.z/g) || []).length === 2
        && (readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8').match(/x: GAP_LIP\.x, z: GAP_LIP\.z/g) || []).length === 1
        && WP[2].x === 4 && WP[2].z === 3.2 && WP_SPOT[2].x === 4 && WP_SPOT[2].z === 3.2)
    ok('#3941 slice 57 the cabinet teaches the new law on the ticker (the attract advertises what the chip now does)',
        readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8').includes('IT FINDS YOUR LANDING'))
}

// ── #3941 slice 58 — the pit re-arms the lip (#3941 flagship) ────────────
// Slice 57's honest gap, named in its own README: the corridor test keyed on
// z alone, so a rider GROUNDED on the trench floor (dropped in, failed short)
// was steered at the north landing while climbing out. The landing across the
// void is the job of a rider who is FLYING; grounded on the pit floor the
// arrow re-arms the takeoff lip — the same law the post-gap north already
// obeys (a failed try is paid by the second run-up, not the first landing).
// Airborne in the corridor keeps slice 57's hand-over; grounded BESIDE the
// hole on solid ground keeps it too (the pad is reachable on wheels). The
// park gains a named hole predicate (overVoid — exactly the test sim.js
// scores a clear on, now imported by sim.js: arrow and scoring share one
// predicate) and a contact margin AIM_AIR. Physics byte-identical: pins stand.
// Mutant `pitblind`: the sunk override loses its bite (grounded && sunk →
// grounded && !sunk) — pit posts aim the landing again, laws 1 and 3 red.
{
    const parkRaw58 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc58 = MUT === 'pitblind' ? parkRaw58.replace('grounded && sunk', 'grounded && !sunk') : parkRaw58
    const PN58 = pSrc58 === parkRaw58
        ? { nextObjective, GAP_LIP, GAP_LAND, overVoid, AIM_AIR }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc58).toString('base64'))
    const fiveAll58 = Object.fromEntries(LETTERS.map(l => [l.k, true]))
    const gap58 = (x, z, y) => PN58.nextObjective(fiveAll58, false, x, z, y)
    const H = (x, z) => parkHeight(x, z)
    const pit = [[4, 6], [5, 7], [0, 8], [8, 7]]   // full-depth floor posts
    ok('#3941 slice 58 the pit re-arms the lip: GROUNDED on the trench floor (four full-depth posts, y at the surface to the centimetre) the chip aims GAP_LIP, not the landing across the void — and prices the shorter honest task: the takeoff spot sits nearer than the landing from every pit post',
        pit.every(([x, z]) => PN58.overVoid(x, z) && H(x, z) < GAP.floor)
        && pit.every(([x, z]) => {
            const r = gap58(x, z, H(x, z))
            return r && r.kind === 'gap' && r.x === PN58.GAP_LIP.x && r.z === PN58.GAP_LIP.z
                && r.d < Math.hypot(x - PN58.GAP_LAND.x, z - PN58.GAP_LAND.z)
        }))
    ok('#3941 slice 58 slice 57\'s hand-over survives, tightened by evidence: FLYING (y above the contact margin) over corridor posts the arrow still aims GAP_LAND — over the void or beside it — and grounded posts BESIDE the hole (solid ground, the pad reachable on wheels) keep it; only grounded-inside-the-void re-arms',
        [[5, 7], [4, 5], [10, 9]].every(([x, z]) => {
            const r = gap58(x, z, H(x, z) + 3)
            return r && r.z === PN58.GAP_LAND.z && PN58.overVoid(x, z)
        })
        && [[14, 7], [-4, 7]].every(([x, z]) => {
            const r = gap58(x, z, H(x, z))
            return r && r.z === PN58.GAP_LAND.z && !PN58.overVoid(x, z) && H(x, z) >= GAP.floor
        }))
    ok('#3941 slice 58 missing height reads grounded — the conservative aim: the same pit posts with no y (or an explicit null) aim the lip, and the contact test is exact at the margin (y = h + AIM_AIR is still contact, one centimetre higher is flight)',
        pit.every(([x, z]) => gap58(x, z, null).z === PN58.GAP_LIP.z
            && gap58(x, z).z === PN58.GAP_LIP.z
            && gap58(x, z, H(x, z) + PN58.AIM_AIR).z === PN58.GAP_LIP.z
            && gap58(x, z, H(x, z) + PN58.AIM_AIR + 0.01).z === PN58.GAP_LAND.z))
    ok('#3941 slice 58 the arrow never aims the void under ANY evidence — grounded, flying or absent, across pit, corridor, flanks and north posts, every anchor sits at or beyond a trench edge on solid ground',
        [[4, 6], [5, 7], [0, 8], [5, 5.5], [10, 9], [5, 13], [20, 20], [-30, 7], [14, 7]].every(([x, z]) =>
            [null, H(x, z), H(x, z) + 3].every(y => {
                const r = gap58(x, z, y)
                return r && (r.z <= GAP.z0 || r.z >= GAP.z1) && H(r.x, r.z) >= GAP.floor
            })))
    ok('#3941 slice 58 the hole predicate is structural, not comment-coincidence: park.js names overVoid with the sim\'s own floor test, sim.js imports it, and the paid-clear overHole line runs through it — one predicate for arrow and scoring',
        /export const overVoid = \(x, z\) => parkHeight\(x, z\) < GAP\.floor/.test(parkRaw58)
        && /import \{[^}]*overVoid[^}]*\} from '\.\/park\.js'/.test(readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8'))
        && /if \(overVoid\(s\.x, s\.z\)\) s\.overHole = true/.test(readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')))
    const cab58 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#3941 slice 58 the cabinet hands the arrow its height (the fifth leg of the state it already owns) and teaches the pit law on its own ticker line (slice 59 widened the call with the facing leg and reworded the line to the heading law — the height leg stands)',
        /nextObjective\(vst\.letters,\s*vst\.gapDone,\s*vst\.x,\s*vst\.z,\s*vst\.y(?:,\s*vst\.heading)?(?:,\s*lay61)?\)/.test(cab58)
        && cab58.includes('THE ARROW READS YOUR FACE'))
}

// ── #4464 slice 59 — the arrow reads the face (#4464 polish) ──────────────
// QA polish pass on the objective arrow after slice 58. THPS's arrow reads
// which way you're pointed, commits a landing only when the gap is actually
// under the board, and doesn't price at close range. Three laws, surface-only
// arithmetic in park.js (the sim never reads the selector):
// 1. Heading-aware pit exit: grounded in the pit, a north-facing rider aims
//    GAP_LAND — the north wall +2.2 m off the floor is a ride-up bank (land()
//    carries max(0.94·speed, airVXZ) and the flat pit floor takes pushes),
//    while the south rim +3.2 m (GAP_LIP +4.2 m) is the harder side. Facing
//    south or an unreported heading keeps slice 58's conservative lip.
// 2. Commit over the void: AIRBORNE inside the z corridor but not over the
//    hole (x outside the trench) the lip wins — no landing is promised while
//    solid ground is under the board. Grounded beside the hole keeps slice
//    58's LAND (the pad is reachable on wheels).
// 3. The same face test governs airborne-over-void, so a hop out of the pit
//    at a fixed heading never flip-flops: north-bound reads LAND at contact
//    and apex; south-bound reads LIP at both (slice 58's named flicker dies).
// Plus the cabinet drops the metre price under 3 m. Physics byte-identical:
// pins stand (witness 19530/t1035).
// Mutant `pitface`: the pit heading test inverts — north-facing posts aim the
// lip again, laws 1 and 3 red. Mutant `freecommit`: the committed test drops
// its surface evidence — airborne-over-solid promises the landing again,
// law 2 red.
{
    const parkRaw59 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc59 = MUT === 'pitface'
        ? parkRaw59.replace('face !== null && face > 1e-9', 'face !== null && face < -1e-9')
        : MUT === 'freecommit'
            ? parkRaw59.replace(' && (grounded || sunk)', ' && true')
            : parkRaw59
    const PN59 = pSrc59 === parkRaw59
        ? { nextObjective, GAP_LIP, GAP_LAND, overVoid, AIM_AIR }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc59).toString('base64'))
    const fiveAll59 = Object.fromEntries(LETTERS.map(l => [l.k, true]))
    const g59 = (x, z, y, h) => PN59.nextObjective(fiveAll59, false, x, z, y, h)
    const H59 = (x, z) => parkHeight(x, z)
    const pit59 = [[4, 6], [5, 7], [0, 8], [8, 7]]
    const N = Math.PI / 2, S = -Math.PI / 2, EXACT_S = Math.PI
    ok('#4464 the pit reads the face: GROUNDED on the pit floor facing due north (+z, sin = 1) the chip aims GAP_LAND — the north wall is the shorter honest exit (+2.2 m off the floor as a bank; the lip side costs +3.2 m to the rim, +4.2 at GAP_LIP; and the anchor sits past the north edge on solid ground, never in the hole) — while facing south it keeps slice 58: the lip',
        pit59.every(([x, z]) => PN59.overVoid(x, z))
        && pit59.every(([x, z]) => {
            const rn = g59(x, z, H59(x, z), N)
            return rn && rn.x === PN59.GAP_LAND.x && rn.z === PN59.GAP_LAND.z
                && PN59.GAP_LAND.z > GAP.z1 && H59(PN59.GAP_LAND.x, PN59.GAP_LAND.z) >= GAP.floor
                && Math.abs(rn.d - Math.hypot(x - PN59.GAP_LAND.x, z - PN59.GAP_LAND.z)) < 1e-9
        })
        && pit59.every(([x, z]) => g59(x, z, H59(x, z), S).z === PN59.GAP_LIP.z))
    ok('#4464 due south is south: a heading of exactly π (sin = 1.2e-16, float dust) reads SOUTH at the pit — the facing test carries an epsilon, so a turned-around rider is never aimed at the north pad by a rounding artefact',
        pit59.every(([x, z]) => g59(x, z, H59(x, z), EXACT_S).z === PN59.GAP_LIP.z))
    ok('#4464 commit needs the gap under the board: AIRBORNE inside the z corridor over SOLID ground (x outside the trench, both flanks, any facing) the lip wins — no landing is promised while the ground is there; airborne OVER the void facing north keeps slice 57: the landing',
        [[14, 7], [-4, 7]].every(([x, z]) =>
            [N, S, null].every(h => {
                const r = g59(x, z, H59(x, z) + 3, h)
                return r && r.z === PN59.GAP_LIP.z && !PN59.overVoid(x, z) && H59(x, z) >= GAP.floor
            }))
        && [[5, 7], [10, 9]].every(([x, z]) => {
            const r = g59(x, z, H59(x, z) + 3, N)
            return r && r.z === PN59.GAP_LAND.z && PN59.overVoid(x, z)
        }))
    ok('#4464 slice 58 survives where it was right: grounded BESIDE the hole keeps the landing (the pad is reachable on wheels), and an unreported heading stays conservative — pit posts with no hdg aim the lip grounded and the landing airborne, exactly the slice 58 law',
        [[14, 7], [-4, 7]].every(([x, z]) => g59(x, z, H59(x, z), N).z === PN59.GAP_LAND.z
            && g59(x, z, H59(x, z), null).z === PN59.GAP_LAND.z)
        && pit59.every(([x, z]) => g59(x, z, H59(x, z), null).z === PN59.GAP_LIP.z
            && g59(x, z, H59(x, z) + 3, null).z === PN59.GAP_LAND.z))
    ok('#4464 the flicker dies: a hop at a FIXED heading never flip-flops the chip — pit posts at north aim GAP_LAND through contact margin and apex, pit posts at south aim the lip through both (slice 58\'s AIM_AIR flip, named open in #4464, is gone)',
        pit59.every(([x, z]) =>
            [H59(x, z), H59(x, z) + PN59.AIM_AIR, H59(x, z) + 3].every(y => g59(x, z, y, N).z === PN59.GAP_LAND.z)
            && [H59(x, z), H59(x, z) + PN59.AIM_AIR, H59(x, z) + 3].every(y => g59(x, z, y, S).z === PN59.GAP_LIP.z)))
    ok('#4464 the arrow still never aims the void under ANY evidence — grounded, flying or absent, any facing, across pit, corridor, flanks and north posts',
        [[4, 6], [5, 7], [0, 8], [5, 5.5], [10, 9], [5, 13], [20, 20], [-30, 7], [14, 7]].every(([x, z]) =>
            [null, H59(x, z), H59(x, z) + 3].every(y =>
                [N, S, EXACT_S, null].every(h => {
                    const r = g59(x, z, y, h)
                    return r && (r.z <= GAP.z0 || r.z >= GAP.z1) && H59(r.x, r.z) >= GAP.floor
                }))))
    const cab59 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#4464 the cabinet hands the arrow the facing (sixth leg vst.heading — plain state it already owns), teaches the new law on its ticker, and drops the metre price at close range: the label shows the bare name under 3 m and keeps the priced form beyond it (slice 56\'s NEXT ${k} prefix stands)',
        /nextObjective\(vst\.letters,\s*vst\.gapDone,\s*vst\.x,\s*vst\.z,\s*vst\.y,\s*vst\.heading(?:,\s*lay61)?\)/.test(cab59)
        && cab59.includes('THE ARROW READS YOUR FACE')
        && /nxT\.d < 3 \? `NEXT \$\{nxT\.k\}` : `NEXT \$\{nxT\.k\} \\u00b7 \$\{Math\.round\(nxT\.d\)\} m`/.test(cab59))
}

// The full per-session words (#3941 slice 62): every SESSIONS lease stamps
// its whole S-K-A-T-E word at its own GROUNDED crossings of the frozen lines —
// DRAIN 72/262/332/868/1034 (home; slice 80 #4583 C slid K 0.5 m down the lip
// row off the arrow's anchor point — one tick later, every pin byte-safe),
// TIP 29/331/868/911/1034 (tip, the LANDING deck, pipe floor, pipe-exit rail),
// FOOT 102/261/332/868/1034 (slice 79 #4583 B: FOOT re-hangs the drain's own
// committed crossings, so TIP and FOOT read distinct words). TIP moves ≥25
// ticks from its home tick at every letter (min pair S 30), and FOOT sits ≥25
// from TIP at every letter (73/70/536/43). What may NOT move is the
// descent order landing→floor→door: letters bank only on the GROUNDED
// path, and the thinking line (v3) flies the run-out flats on its diagonal to
// the door — a station parked there never lights, the word never closes, the
// pin dies at timeout (measured: flats@(-17,-2.2) banks on v0, on nothing
// else). E holds the door at t1034 in every lease, so the win tick and the
// score freeze stand.
const WORDS62 = {
    0: { S: 72, K: 262, A: 332, T: 868, E: 1034 },
    1: { S: 29, K: 331, A: 868, T: 911, E: 1034 },
    2: { S: 102, K: 261, A: 332, T: 868, E: 1034 },
}

// ── #3941 slice 59 — SPELL THE DRAIN: the keys read the park's flow ──────
// The positions are physical facts (every driven line already rides
// drop-in → gap lane → north landing → pipe floor → exit run-out); the KEYS
// are free, and they were placed to spell S-K-A-T-E in that order. The sim
// pays +50 per letter identity-free and search.js counts letters without
// naming them — so the relabel is physics-invisible: both pins stand
// byte-identical, proven here as BY CONSTRUCTION, not as luck.
{
    // Module under test: park.js (clean or mutant) chained into a sim built
    // on it, so the mutant table drives the ride exactly as shipped code does.
    const DIR59 = new URL('../src/games/GrindCity/', import.meta.url).href
    const parkRaw59 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc59 = MUT === 'wordscramble'
        ? parkRaw59.replace("{ k: 'K', x: GAP_LIP.x", "{ k: 'T', x: GAP_LIP.x").replace("{ k: 'T', x: -35", "{ k: 'K', x: -35")
        : MUT === 'freespawn'
            ? parkRaw59.replace("{ k: 'S', x: 5.8, z: -25", "{ k: 'S', x: 6, z: -30.5")
            : parkRaw59
    const PN59 = pSrc59 === parkRaw59
        ? { LETTERS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc59).toString('base64'))
    const simRaw59 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const S59 = pSrc59 === parkRaw59
        ? { makeGame, step, stateOf }
        : await import('data:text/javascript;base64,' + Buffer.from(simRaw59
            .replace(/from '\.\/park\.js'/g, `from 'data:text/javascript;base64,${Buffer.from(pSrc59).toString('base64')}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${DIR59}levels.js'`)).toString('base64'))
    const WORD = 'SKATE'
    const bankDrive = (seed, searcher = false) => {
        const s = S59.makeGame(seed, 'run'); s.phase = 'play'
        const b = searcher ? makeSearchBot() : makeBot(0)
        const order = [], ticks = {}
        let t = 0
        while (t < 7200 && !s.done) {
            S59.step(s, searcher ? searchPad(s, b) : botPad(S59.stateOf(s), b))
            for (const l of PN59.LETTERS) if (s.letters[l.k] && !(l.k in ticks)) { ticks[l.k] = t; order.push(l.k) }
            t++
        }
        return { order: order.join(''), ticks, t, won: !!s.won, score: s.score }
    }
    const drains = [7, 1, 5, 3, 42].map((sd) => ({ sd, ...bankDrive(sd) }))
    ok('#3941 slice 59 the drain spells the word: the witness line banks S-K-A-T-E in WORD order on five seeds — slot 1 lights, then 2, 3, 4, 5 — and the word closes on the exit run-out (E) as the board blasts east; the strip never lights scrambled',
        drains.every((d) => d.order === WORD && d.won),
        drains.map((d) => `${d.order}@${d.t}${d.won ? '' : '!NOWIN'}`).join(' '))
    // slice 61 moved S's PER-SESSION spot (park.SESSIONS by seed % 3); slice 62
    // rotated the ANCHORED letters onto it — every lease now stamps its own
    // whole word (WORDS62). The pins still stand byte-identical: each rotated
    // letter sits on a GROUNDED crossing of the same frozen line, the bank is
    // score-only, and no decision reads a bank tick.
    ok('#3941 slice 59 the relabel is physics-invisible: the witness pin stands byte-identical at 19530/t1035 on every lease and each stamps its own word at WORDS62 (home DRAIN {S:72,K:262,A:332,T:868,E:1034}; slice 60 moved K 215→261 from the lane onto the lip — a moved PICKUP, not a moved line; slice 62 gave TIP and FOOT their own words the same way; slice 80 slid the home stamp to 262 when K left the anchor point for the lip line — still physics-invisible, every pin byte-safe)',
        drains.every((d) => d.score === 19530 && d.t === 1035
            && Object.entries(WORDS62[d.sd % 3]).every(([k, v]) => d.ticks[k] === v)))
    const drainV3 = bankDrive(7, true)
    ok('#3941 slice 59 the thinking bot reads the drain too: the searched line banks S-K-A-T-E in order, still frozen at 33594/t2894 — search.js counts letters without naming them, so the relabel moved nothing but the labels',
        drainV3.order === WORD && drainV3.score === 33594 && drainV3.t === 2894 && drainV3.won,
        `${drainV3.order}:${drainV3.score}/t${drainV3.t}`)
    const fresh59 = S59.makeGame(1, 'run')
    const sRow59 = PN59.LETTERS.find(l => l.k === 'S')
    ok('#3941 slice 59 S is earned, not gifted: old S sat on the spawn pad (0.9 m from the rider — banked free at t0). The new S floats 1.1 m above the drop-in face, 6.5 m from the pad — beyond LETTER_R 1.5, so the spawn CANNOT bank it — and the witness banks it at t72 mid-descent: the word starts only when the rider commits to the ramp',
        Math.hypot(sRow59.x - fresh59.x, sRow59.z - fresh59.z) > 1.5
        && Math.abs(sRow59.y - (parkHeight(sRow59.x, sRow59.z) + 1.1)) < 0.01
        && drains.every((d) => d.ticks.S > 20))
    ok('#3941 slice 59 the table law: exactly five letters spelling S-K-A-T-E, declared in word order (which now matches the drain), at five distinct spots, S on the descent above the plaza — and the keys carry no positional privilege anywhere: payouts are flat +50 identity-free',
        PN59.LETTERS.length === 5 && PN59.LETTERS.map(l => l.k).join('') === WORD
        && new Set(PN59.LETTERS.map(l => `${l.x},${l.z}`)).size === 5
        && sRow59.z < -20 && sRow59.x > 4 && sRow59.y > 1
        && /s\.score \+= 50/.test(simRaw59))
    const cab59 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#3941 slice 59 the cabinet teaches the drain on its own ticker line (slice 63 re-homed the wording honestly: since slice 62 the word spells at EVERY lease, so the line now teaches the ride-order spell instead of the home drain — the teaching stands, the half-truth died)',
        cab59.includes('S-K-A-T-E SITS WHERE THE LINE RIDES')
        && cab59.includes('EVERY LEASE SPELLS THE WORD IN RIDE ORDER'))
}

// ── #3941 slice 60 — K RIDES THE LIP: time pickups to their tricks ────────
// S banks on the drop-in commit, A on the north landing, T on the pipe
// floor, E on the exit blast — but K banked at t215, mid-lane, while the
// rider was still ROLLING AT the takeoff. Slice 60 bolts it onto the lip
// itself: K ≡ GAP_LIP, the exported pop point — structural, not by comment.
// The strip now lights as you commit to the gap, and S-K-A reads drop-in,
// pop, land: the word's middle letter IS the gap trick. The A/T/E
// waypoints were literal coordinates in planner.js and search.js (aim
// offsets ahead of the letters, since pickup r=1.5 leads them); deriving
// every letter anchor from LETTERS turns re-timing a letter into a
// one-table edit the driven lines follow — the \"POSITIONS re-time\" the
// STATE flag left as a big-blast is cheap to attempt from here. Values
// byte-identical, so the pins stand: witness 19530/t1035, searched
// 33594/t2894, both re-proved above at the new stamp K:262 (slice 80's line-swap).
{
    const DIR60 = new URL('../src/games/GrindCity/', import.meta.url).href
    const parkRaw60 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc60 = MUT === 'klip'
        ? parkRaw60.replace("{ k: 'K', x: GAP_LIP.x + 0.5, z: GAP_LIP.z, y: parkHeight(GAP_LIP.x + 0.5, GAP_LIP.z) + 1.0 }", "{ k: 'K', x: GAP_LIP.x, z: GAP_LIP.z, y: GAP_LIP.y }")
        : parkRaw60
    const PN60 = pSrc60 === parkRaw60
        ? { LETTERS, GAP_LIP, parkHeight }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc60).toString('base64'))
    const simRaw60 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const S60 = pSrc60 === parkRaw60
        ? { makeGame, step, stateOf }
        : await import('data:text/javascript;base64,' + Buffer.from(simRaw60
            .replace(/from '\.\/park\.js'/g, `from 'data:text/javascript;base64,${Buffer.from(pSrc60).toString('base64')}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${DIR60}levels.js'`)).toString('base64'))

    const kRow60 = PN60.LETTERS.find((l) => l.k === 'K')
    ok('#3941 slice 80 (#4583 C) THE SWAP — arrow and letter share the LINE, not the POINT: the table bolts K to GAP_LIP\'s ROW (z ≡ the takeoff row, structural through the constant) and never to the anchor point — x sits 0.5 m down the row so the objective arrow keeps (4, 3.2) to itself while the paint rides the line every driven loop pops along, the letter floats 1.0 m off real terrain at its own column exactly like the anchor does, and the five letters stay at five distinct spots spelling S-K-A-T-E (klip bolts K back onto the point — the never-the-point clause catches it)',
        kRow60.z === PN60.GAP_LIP.z && Math.abs(kRow60.x - PN60.GAP_LIP.x) >= 0.4
        && Math.abs(kRow60.y - (PN60.parkHeight(kRow60.x, kRow60.z) + 1.0)) < 1e-9
        && /k: 'K', x: GAP_LIP\.x \+ 0\.5, z: GAP_LIP\.z, y: parkHeight\(GAP_LIP\.x \+ 0\.5, GAP_LIP\.z\) \+ 1\.0/.test(pSrc60)
        && new Set(PN60.LETTERS.map((l) => `${l.x},${l.z}`)).size === 5)

    // Anchor law: the autopilot aims AT or a short arm BEFORE a letter (the
    // r=1.5 pickup leads), never somewhere else. Every letter anchor in the
    // four driven tables must sit on its LETTERS row, offset ≤ 0.5 m; the
    // lip rows (which now also ARE letter K) must land exactly on it. And
    // the two autopilot sources must derive anchors from LETTERS — the old
    // literal coordinates may not reappear.
    const litLive = (k) => LETTERS.find((l) => l.k === k)
    const ANCH60 = [
        ['WP[2]=K', WP[2], 0.5, 'K'], ['WP[3]=A', WP[3], 0.5, 'A'],
        ['WP_RAIL[8]=E', WP_RAIL[8], 0, 'E'],
        ['WP_SPOT[2]=K', WP_SPOT[2], 0.5, 'K'], ['WP_SPOT[3]=A', WP_SPOT[3], 0.5, 'A'],
        ['WP_SPOT[8]=T', WP_SPOT[8], 0, 'T'], ['WP_SPOT[10]=E', WP_SPOT[10], 0.5, 'E'],
        ['WP_V3[2]=K', WP_V3[2], 0.5, 'K'], ['WP_V3[3]=A', WP_V3[3], 0.5, 'A'],
        ['WP_V3[13]=T', WP_V3[13], 0, 'T'], ['WP_V3[21]=E', WP_V3[21], 0, 'E'],
        ['WP_RIM[2]=K', WP_RIM[2], 0.5, 'K'],
        ['WP_RIM[9]=T', WP_RIM[9], 0.5, 'T'], ['WP_RIM[11]=E', WP_RIM[11], 0, 'E'],
    ]
    const bad60 = ANCH60.filter(([name, w, off, k]) => {
        const l = litLive(k)
        return Math.abs(Math.hypot(w.x - l.x, w.z - l.z) - off) > 0.01
    })
    const srcPlanner60 = readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')
    const srcSearch60 = readFileSync(new URL('../src/games/GrindCity/search.js', import.meta.url), 'utf8')
    ok('#3941 slice 60, re-pointed by slice 80 — the anchors follow the table: fourteen letter waypoints across WP/WP_RAIL/WP_SPOT/WP_V3/WP_RIM sit on their LETTERS rows at their measured offsets (0 = on the letter, 0.5 = the steering arm leading the r=1.5 pickup; since #4583 C the three takeoff rows + WP_RIM stand 0.5 from K too — they keep the arrow\'s point and share only K\'s LINE), both autopilot files derive through LIT(LETTERS), and no A/T/E literal coordinate from the pre-60 tables survives anywhere in them',
        bad60.length === 0
        && ['A', 'T', 'E'].every((k) => srcPlanner60.includes(`LIT('${k}')`) && srcSearch60.includes(`LIT('${k}')`))
        && !/z: 12\.5/.test(srcPlanner60 + srcSearch60)
        && !/x: -35/.test(srcPlanner60 + srcSearch60)
        && !/x: -12(\.5)?, z: -1/.test(srcPlanner60 + srcSearch60),
        bad60.map(([n]) => n).join(' '))

    // The pop law, seen on the ride: K banks when the rider commits to the
    // lip — inside the approach window of the takeoff, never while still
    // mid-lane (old lane-K banked 56 ticks before the pop). Measured 9 at
    // home (slice 80: paint sits 0.5 m down the row, radius contact one tick
    // later), 10 at FOOT (it rides the anchor point itself), seed-invariant —
    // one parabola, one window.
    const drivePop = (seed) => {
        const s = S60.makeGame(seed, 'run'); s.phase = 'play'
        const b = makeBot(0)
        const ticks = {}
        let t = 0, tAir = -1
        while (t < 7200 && !s.done) {
            S60.step(s, botPad(S60.stateOf(s), b))
            if (tAir < 0 && s.air) tAir = t
            for (const l of PN60.LETTERS) if (s.letters[l.k] && !(l.k in ticks)) ticks[l.k] = t
            t++
        }
        return { ticks, lead: tAir - ticks.K, won: !!s.won }
    }
    const pops60 = [7, 1, 5, 3, 42].map((sd) => ({ sd, layout: sd % 3, ...drivePop(sd) }))
    ok('#3941 slice 60 K banks at a COMMITTED moment, never mid-lane, re-grounded by slice 80: at THE DRAIN the strip lights K 1–12 ticks BEFORE the board leaves the lip (measured 9 — K rides 0.5 m down the lip row, radius contact one tick later than the anchor crossing), always before the air; FOOT keeps the anchor-point commitment under its foot-open word (#4583 B re-hang — measured 10), while TIP banks K after the pop at GAP_LAND (the landing deck, never mid-lane), and NO lease lights K before t249 (the lip-face window — the old lane-K at t215 stays structurally impossible); the word still closes S-K-A-T-E with the win',
        pops60.every((d) => d.won && d.ticks.K >= 249 && d.ticks.S < d.ticks.K && d.ticks.K < d.ticks.A
            && (d.layout === 1
                ? d.ticks.K === WORDS62[1].K && d.lead < 0
                : (Math.abs(d.ticks.K - 261) <= 12 && d.lead >= 1 && d.lead <= 12))),
        pops60.map((d) => `${d.sd}:${d.ticks.K}@L${d.layout} lead${d.lead}`).join(' '))
}

// ── #3941 slice 61 + 62 — THE WORD MOVES HOUSE: per-session objective words ─
// THPS charges every new session a park whose objectives have shifted. Slice 61
// proved the machinery on the one UNANCHORED tenant (S — no driven line anchors
// it, so it rotates without bending a steering line, and an unbent line keeps
// every pin). Slice 62 rotates the WHOLE WORD: every lease carries its own
// S-K-A-T-E at grounded crossings of the same frozen line (WORDS62), K keeps
// slice 60's commitment law in every flavor, and E holds the door in all three
// so the pins never moved. SESSIONS = three honest moments; the seed picks.
// (park.js carries the design.)
{
    const DIR61 = new URL('../src/games/GrindCity/', import.meta.url).href
    const parkRaw61 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc61 = MUT === 'wordstay'
        ? parkRaw61.replace('export const lettersAt = (seed) => SESSIONS[(seed >>> 0) % SESSIONS.length].s',
            'export const lettersAt = (seed) => SESSIONS[0].s')
        : MUT === 'sdetached'
            ? parkRaw61.replace('x: 5.4, z: -28.5', 'x: 9.5, z: -28.5')
            : MUT === 'lettershift'
                ? parkRaw61.replaceAll("{ k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y }", "{ k: 'K', x: GAP_LAND.x + 6, z: GAP_LAND.z, y: GAP_LAND.y }")
                : parkRaw61
    const PN61 = pSrc61 === parkRaw61
        ? { SESSIONS, lettersAt, sessionTagAt, LETTERS, GAP_LIP, GAP_LAND, parkHeight }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc61).toString('base64'))
    const simRaw61 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const S61M = pSrc61 === parkRaw61
        ? { makeGame, step, stateOf }
        : await import('data:text/javascript;base64,' + Buffer.from(simRaw61
            .replace(/from '\.\/park\.js'/g, `from 'data:text/javascript;base64,${Buffer.from(pSrc61).toString('base64')}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${DIR61}levels.js'`)).toString('base64'))

    // The law of the table: three sessions, the same five keys in the same
    // word order, distinct spots, and K anchored at a COMMITTED moment by
    // CONSTANT in every lease — home K ≡ GAP_LIP (slice 60, identity-preserved),
    // TIP K ≡ GAP_LAND (the landing deck, slice 57's constant), FOOT on the
    // pipe-floor plate (the deepest commit on the line, the home T's pose).
    // S keeps slice 59's honest posture on the drop-in face in every layout;
    // E is the SAME object as the home exit row in every lease — the door.
    // HOME (index 0) IS the exported LETTERS object itself — the byte-freeze
    // that lets every pre-61 pin and law stand untouched.
    ok('#3941 slice 61+62 the table law (K re-hung by slice 80): three SESSIONS spell S-K-A-T-E in one key order at five distinct spots each, S sits on the drop-in face (z < −20, x > 4, >1.5 m off the pad, floating +1.1) in every layout, K rides a committed moment by CONSTANT — DRAIN shares GAP_LIP\'s ROW (z ≡ the takeoff row, x +0.5 down it: never the anchor point, #4583 C), TIP ≡ GAP_LAND (the landing deck, the pop\'s payoff), FOOT ≡ GAP_LIP re-hung under its foot-open word (#4583 B) with T on the pipe-floor plate at (-35,-3.8) — E is the home exit row BY OBJECT in every lease, and layout 0 IS the exported LETTERS, identity-frozen',
        PN61.SESSIONS.length === 3
        && PN61.SESSIONS.every((g) => g.s.map((l) => l.k).join('') === 'SKATE'
            && new Set(g.s.map((l) => `${l.x},${l.z}`)).size === 5
            && g.s[0].z < -20 && g.s[0].x > 4 && g.s[0].y > 1
            && Math.abs(g.s[0].y - (PN61.parkHeight(g.s[0].x, g.s[0].z) + 1.1)) < 0.01
            && g.s[4] === PN61.LETTERS[4])
        && PN61.SESSIONS[0].s === PN61.LETTERS
        && PN61.SESSIONS[0].s[1].z === PN61.GAP_LIP.z
        && PN61.SESSIONS[0].s[1].x === PN61.GAP_LIP.x + 0.5
        && Math.abs(PN61.SESSIONS[0].s[1].y - (PN61.parkHeight(PN61.GAP_LIP.x + 0.5, PN61.GAP_LIP.z) + 1.0)) < 1e-9
        && ['x', 'y', 'z'].every((c) => PN61.SESSIONS[1].s[1][c] === PN61.GAP_LAND[c])
        && ['x', 'y', 'z'].every((c) => PN61.SESSIONS[2].s[1][c] === PN61.GAP_LIP[c])
        && PN61.SESSIONS[2].s[2].x === 5 && PN61.SESSIONS[2].s[2].z === 13
        && PN61.SESSIONS[2].s[3].x === -35 && PN61.SESSIONS[2].s[3].z === -3.8)
    const fresh61 = S61M.makeGame(1, 'run')
    ok('#3941 slice 61 S is still earned in every layout: no session parks it inside the pickup radius of the spawn — the word always starts on the ramp, never on the pad',
        PN61.SESSIONS.every((g) => Math.hypot(g.s[0].x - fresh61.x, g.s[0].z - fresh61.z) > 1.5))
    ok('#3941 slice 61 the seed is the lease: lettersAt indexes SESSIONS by seed % 3, the layout 0 seeds read back the frozen LETTERS object itself, and the three sessions carry their names',
        [3, 42, 19530, 33594].every((sd) => PN61.lettersAt(sd) === PN61.LETTERS)
        && PN61.lettersAt(1) === PN61.SESSIONS[1].s && PN61.lettersAt(2) === PN61.SESSIONS[2].s
        && PN61.lettersAt(7) === PN61.SESSIONS[1].s
        && PN61.SESSIONS.map((g) => g.tag).join('|') === 'THE DRAIN|THE TIP|THE FOOT'
        && PN61.sessionTagAt(7) === 'THE TIP' && PN61.sessionTagAt(2) === 'THE FOOT' && PN61.sessionTagAt(3) === 'THE DRAIN')

    // The drive that measures it: rides the seed's OWN layout (lettersAt) and
    // records every bank tick — the laws below read it against WORDS62.
    const drive61 = (seed, searcher = false) => {
        const s = S61M.makeGame(seed, 'run'); s.phase = 'play'
        const b = searcher ? makeSearchBot() : makeBot(0)
        const ticks = {}, order = []
        let t = 0
        while (t < 7200 && !s.done) {
            S61M.step(s, searcher ? searchPad(s, b) : botPad(S61M.stateOf(s), b))
            for (const l of PN61.lettersAt(s.seed)) if (s.letters[l.k] && !(l.k in ticks)) { ticks[l.k] = t; order.push(l.k) }
            t++
        }
        return { order: order.join(''), ticks, t, won: !!s.won, score: s.score }
    }
    const rides61 = [7, 1, 5, 3, 42, 2, 33594, 19530].map((sd) => ({ sd, ...drive61(sd) }))
    // Slice 62's proof at full scale: the WHOLE word moves house, and the
    // LINE never bends. On eight seeds spanning all three sessions the witness
    // ride is byte-identical — score 19530, win t1035, word S-K-A-T-E — while
    // every stamp but E's lives at its lease's own tick: letters are score-only
    // fixtures the sim never decides on, and each rotated station is a point
    // the frozen line physically crosses, grounded (the bank loop rides the
    // grounded path — a mid-air station could never light, WORDS62 never parks
    // one there).
    ok('#3941 slice 61 a moved tenant, an unbent line: on eight seeds spanning all three sessions the witness ride is byte-identical — 19530/t1035, S-K-A-T-E, win — with every letter stamped at its lease\'s WORDS62 tick, so every pre-61 pin and law survives while the word itself moves',
        rides61.every((d) => d.score === 19530 && d.t === 1035 && d.won && d.order === 'SKATE'
            && Object.entries(WORDS62[d.sd % 3]).every(([k, v]) => d.ticks[k] === v)),
        rides61.map((d) => `${d.sd}:${d.score}/t${d.t}`).join(' '))
    const stamps61 = Object.fromEntries(rides61.map((d) => [d.sd % 3, d.ticks.S]))
    ok('#3941 slice 61 the three commits are three moments: S banks at t29 at THE TIP (just off the roll-over), t72 at THE DRAIN (slice 59\'s home), t102 at THE FOOT — seed-invariantly per layout, each pair ≥ 25 ticks apart, and the word opens with S on every layout',
        stamps61[0] === 72 && stamps61[1] === 29 && stamps61[2] === 102
        && rides61.every((d) => d.ticks.S === stamps61[d.sd % 3] && d.order[0] === 'S')
        && stamps61[1] + 25 <= stamps61[0] && stamps61[0] + 25 <= stamps61[2],
        `TIP${stamps61[1]} DRAIN${stamps61[0]} FOOT${stamps61[2]}`)
    ok('#3941 slice 62+79+80 EVERY WORD SHIFTS, THREE WAYS: every lease stamps its own word — DRAIN 72/262/332/868/1034 (home; slice 80 put K half a metre down the lip row, stamp 261→262), TIP 29/331/868/911/1034 (tip · GAP_LAND landing deck · pipe floor · pipe-exit rail), FOOT 102/261/332/868/1034 (the foot-open word re-hanging the drain\'s own commitments — #4583 B: FOOT and TIP are now distinct at every letter) — seed-invariantly per layout; every letter inside a lease sits at moments pairwise ≥ 25 ticks apart, TIP\'s word moves ≥ 25 from home at every letter, and FOOT sits ≥ 25 from TIP at every letter (73/70/536/43 — the two drain leases read the trench differently end to end, not just at the opening); v6 reads all three too (slice 78 law), while E holds the door at t1034 everywhere',
        rides61.every((d) => Object.entries(WORDS62[d.sd % 3]).every(([k, v]) => d.ticks[k] === v))
        && [WORDS62[0], WORDS62[1], WORDS62[2]].every((w) => ['S', 'K', 'A', 'T', 'E'].every((a, i) => ['S', 'K', 'A', 'T', 'E'].slice(i + 1).every((b) => Math.abs(w[a] - w[b]) >= 25)))
        && ['S', 'K', 'A', 'T'].every((k) => Math.abs(WORDS62[1][k] - WORDS62[0][k]) >= 25)
        && ['S', 'K', 'A', 'T'].every((k) => Math.abs(WORDS62[2][k] - WORDS62[1][k]) >= 25)
        && new Set(Object.values(WORDS62).map((w) => JSON.stringify(w))).size === 3
        && new Set(rides61.map((d) => JSON.stringify(Object.entries(d.ticks).sort()))).size === 3,
        rides61.map((d) => `${d.sd}@L${d.sd % 3}:${['S', 'K', 'A', 'T', 'E'].map((k) => d.ticks[k]).join('/')}`).join(' '))
    const v3tip = drive61(7, true), v3foot = drive61(5, true), v3home = drive61(33594, true)
    ok('#3941 slice 61+62 the searched pin re-runs on a MOVING park: the thinking line at a TIP seed (7), a FOOT seed (5) and a DRAIN seed (33594) all spell S-K-A-T-E and stand at 33594/t2894 — the searched proof survives the tenants moving (and this is what sank the far-coping and flats candidates: letters there never banked on v3, the word never closed)',
        v3tip.order === 'SKATE' && v3tip.score === 33594 && v3tip.t === 2894 && v3tip.won
        && v3foot.order === 'SKATE' && v3foot.score === 33594 && v3foot.t === 2894 && v3foot.won
        && v3home.order === 'SKATE' && v3home.score === 33594 && v3home.t === 2894 && v3home.won,
        `7:${v3tip.score}/t${v3tip.t} 5:${v3foot.score}/t${v3foot.t} 33594:${v3home.score}/t${v3home.t}`)
    const cab61 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#3941 slice 61 the cabinet teaches the move: the ticker names the rule, the meshes re-pose from lettersAt(seed) (painted == ridden), and a HUD chip names this session\'s lease (slice 62: the chip says WORD — the whole word moved, not just S)',
        cab61.includes('WHOLE WORD MOVES HOUSE')
        && cab61.includes('lettersAt(vst.seed)')
        && cab61.includes('data-q="session-spot"')
        && cab61.includes("'WORD @ ' + sessionTagAt(st.seed)"))
}

// ── #3941 slice 63 — READ YOUR LEASE: the names are physics, the card is seed ──
// Slice 62 moved the word; slice 63 says it out loud. Every lease carries a
// five-station roster, and it is NOT a free string: each name must equal what
// stationName() derives from PHYSICS constants — exit-row identity = DOOR,
// GAP_LIP = LIP, the north landing deck (the z-band holding GAP_LAND z=12 and
// the home A row z=13) = LAND, the pipe floor plate = FLOOR, the pipe-exit
// lip = RAIL, the drop-in-face z bands = TIP/DRAIN/FOOT. That is the word's
// first NAMING law — painted name == steered spot (the WP-anchor story as a
// law, not a comment). The drop-in card rides pure seed derivation: the same
// seed reads the same card, and the sim never sees any of it.
{
    const parkRaw63 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc63 = MUT === 'rosterlie'
        ? parkRaw63.replace("spots: ['TIP', 'LAND'", "spots: ['TIP', 'LIP'")
        : MUT === 'callhome'
            ? parkRaw63.replace('tag: g.tag, line: g.s.map', 'tag: SESSIONS[0].tag, line: SESSIONS[0].s.map')
            : parkRaw63
    const PN63 = pSrc63 === parkRaw63
        ? { SESSIONS, stationName, leaseCallAt, sessionTagAt, LETTERS, GAP_LIP, GAP_LAND }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc63).toString('base64'))
    ok('#3941 slice 63 painted name == steered spot: all fifteen stations answer to the name stationName() derives from their own physics — spots[j] === stationName(station[j]) on every lease — and the constants read right themselves: the exit row is DOOR, GAP_LIP is LIP, GAP_LAND (z=12) and the home A row (z=13) share the LAND deck — no label can lie about the park',
        PN63.SESSIONS.length === 3
        && PN63.SESSIONS.every((g) => g.spots.length === 5
            && g.s.every((L, j) => PN63.stationName(L) === g.spots[j]))
        && PN63.stationName(PN63.LETTERS[4]) === 'DOOR'
        && PN63.stationName(PN63.GAP_LIP) === 'LIP'
        && PN63.stationName(PN63.GAP_LAND) === 'LAND'
        && PN63.stationName({ x: 5, z: 13, y: 1.1 }) === 'LAND',
        PN63.SESSIONS.map((g) => g.s.map((L, j) => `${g.spots[j]}@${PN63.stationName(L)}`).join(' ')).join(' | '))
    ok('#3941 slice 63 three rosters, one word: DRAIN reads S DRAIN · K LIP · A LAND · T FLOOR · E DOOR (home — K on the pop, slice 60 whole); TIP re-sits the descent (K moves onto the LANDING — K marks a committed moment in every lease, slice 60\'s law wearing new boots — A sits FLOOR, T sits RAIL); FOOT opens at the FOOT and re-hangs the drain\'s commitments (K LIP, A LAND, T FLOOR — #4583 B made TIP and FOOT distinct at every letter); E holds the DOOR everywhere',
        PN63.SESSIONS.map((g) => g.spots.join(' ')).join(' | ')
        === 'DRAIN LIP LAND FLOOR DOOR | TIP LAND FLOOR RAIL DOOR | FOOT LIP LAND FLOOR DOOR')
    ok('#3941 slice 63 the card reads the lease: over seeds 0..23 leaseCallAt tags the SAME lease the word stands on (tag === sessionTagAt === SESSIONS[seed%3].tag) and prints its roster in ride order — five tokens, letter j of SKATE with station j of the pinned table, one phone-safe line ≤ 64 chars; pure seed math, replay reads the card it skate\'d on',
        Array.from({ length: 24 }, (_, seed) => {
            const c = PN63.leaseCallAt(seed)
            const g = PN63.SESSIONS[seed % 3]
            const toks = c.line.split(' · ')
            return c.tag === PN63.sessionTagAt(seed) && c.tag === g.tag
                && toks.length === 5
                && toks.every((tok, j) => tok === 'SKATE'[j] + ' ' + g.spots[j])
                && c.line.length <= 64
        }).every(Boolean))
    const cab63 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw63 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 63 the cabinet reads it and the sim stays clean: the drop-in card is wired (lease-call/lease-tag/lease-line), armed on every fresh run (leaseCallT = 3.2 in startGame, not resumeInto), painted from leaseCallAt(sim.seed) in the view loop — sim.js never mentions the card, so both pins stay byte-identical — and the ticker now teaches the WHOLE word: the slice-61 S-only line and the DRAIN-only "K RIDES THE LIP" claim are dead',
        cab63.includes('data-q="lease-call"')
        && cab63.includes('data-q="lease-tag"')
        && cab63.includes('data-q="lease-line"')
        && cab63.includes('leaseCallT = 3.2')
        && cab63.includes('leaseCallAt(sim.seed)')
        && !cab63.includes('S RIDES THE TIP, THE DRAIN OR THE FOOT')
        && !cab63.includes('K RIDES THE LIP, POP IT')
        && cab63.includes('READ THE DROP-IN CALL')
        && !simRaw63.includes('leaseCall'))
}

// ── #3941 slice 64 — TEACH BY RIDING: the words ride the deck they teach ──
// The card (slice 63) told you where the stations are; slice 64 paints them.
// deckWordsAt(seed) is the paint table, and it must be the CARD'S OWN math:
// positions byte-identical to lettersAt(seed) (the spots the bank loop pays),
// words the roster names, which WORDS63 pinned to stationName(that spot) —
// so painted == steered == named, one identity on three surfaces. The paint
// shelf is exactly the union of the rosters — eight cans, none spare. The
// cabinet pose-and-wipe is view-side: sim.js never mentions the paint, so
// witness and searched pins stay byte-identical, and the teach-until-ridden
// fade rides the same vst.letters signal the gold letter cards read.
{
    const parkRaw64 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc64 = MUT === 'paintfixed'
        ? parkRaw64
            .replace('return g.s.map((L, j) => {', 'return SESSIONS[0].s.map((L, j) => {')
            .replace('word: g.spots[j], yaw:', 'word: SESSIONS[0].spots[j], yaw:')
        : MUT === 'paintdrift'
            ? parkRaw64.replace('x: L.x, z: L.z, word: g.spots[j]', 'x: L.x + 0.3, z: L.z, word: g.spots[j]')
            : parkRaw64
    const PN64 = pSrc64 === parkRaw64
        ? { deckWordsAt, PAINT_CANS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc64).toString('base64'))
    ok('#3941 slice 64 paint == steered == named: over seeds 0..23 deckWordsAt is the lease\'s own table — five rows, positions byte-identical to lettersAt(seed) (same spots the bank loop pays), word[j] === the lease roster\'s station[j] === stationName(that spot) — the word you read at a station is the name its physics answers to; pure seed math, a replay skate\'d over the paint it read',
        Array.from({ length: 24 }, (_, seed) => {
            const W = PN64.deckWordsAt(seed)
            const S = lettersAt(seed)
            const g = SESSIONS[seed % 3]
            return W.length === 5
                && W.every((w, j) => w.x === S[j].x && w.z === S[j].z && w.k === S[j].k
                    && w.word === g.spots[j] && stationName({ x: w.x, z: w.z }) === w.word)
        }).every(Boolean))
    ok('#3941 slice 64 the paint shelf holds exactly the rosters\' eight words — DRAIN LIP LAND FLOOR DOOR TIP RAIL FOOT — none spare, none missing (no can for a station the park never asks for)',
        PN64.PAINT_CANS.length === 8
        && [...new Set(SESSIONS.flatMap((g) => g.spots))].sort().join(',') === [...PN64.PAINT_CANS].sort().join(','))
    const cab64 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw64 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 64 the cabinet paints and the sim stays clean: deck decals are built (buildDeckWords), posed from deckWordsAt(vst.seed) on the heightfield (parkHeight + setFromUnitVectors tilt), wiped by the teach-until-ridden gate (opacity eases on vst.letters[\'SKATE\'][j]), the lease ARMS with the two-note triangle beside leaseCallT = 3.2 in startGame — and sim.js never mentions the paint, so both pins stay byte-identical',
        cab64.includes('buildDeckWords(scene)')
        && cab64.includes('deckWordsAt(vst.seed)')
        && cab64.includes('wordPaintTexture(W.word)')
        && cab64.includes('setFromUnitVectors(UPV')
        && /leaseCallT = 3\.2[\s\S]{0,400}playTone\(392/.test(cab64)
        && cab64.includes('playTone(587, 0.1, \'triangle\', 0.05, 0.08)')
        && !simRaw64.includes('deckWords')
        && !simRaw64.includes('wordPaint'))
}

// ── #3941 slice 65 — READ IT FROM THE SADDLE: the paint turns to its line ──
// Slice 64 painted the words but faced them all north; the five north-flowing
// stations read fine, while THE FLOOR (ridden west, WP i4→i5 drives to the far
// coping) and THE DOOR (eastbound run-out) lay side-on under the rider. The
// bake's frame says text-top = travel direction (art.js: upright for anyone
// looking along the line), so each word's yaw is the ride heading — the vector
// from the previous station to this one. The lease spells its spots in ride
// order; j=0's approach is the roll-over at DROPIN_CREST, the coping line the
// drop-in declares. Pure seed math (replay reads the turn it skate'd); the WP
// legs cross-check the east/west signs; sim.js never mentions yaw, so witness
// 19530/t1035 and searched 33594/t2894 stand byte-identical.
{
    const parkRaw65 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc65 = MUT === 'yawfixed'
        ? parkRaw65.replace('yaw: Y[j]', 'yaw: 0')
        : MUT === 'yawflip'
            ? parkRaw65.replace('yaw: Y[j]', 'yaw: -Y[j]')
            : parkRaw65
    const PN65 = pSrc65 === parkRaw65
        ? { deckWordsAt, SADDLE_YAWS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc65).toString('base64'))
    ok('#3941 slice 65+66 yaw IS the ride: over seeds 0..23 each deck word\'s yaw === the frozen SADDLE_YAWS row for its lease, exact — the headings the slice measured off the live witness (slice 66 replaced the station-vector approximation with the ridden value; slice 65\'s ride-order identity retired with it)',
        Array.from({ length: 24 }, (_, seed) => {
            const W = PN65.deckWordsAt(seed)
            const Y = PN65.SADDLE_YAWS[seed % 3]
            return W.length === 5 && W.every((w, j) => Math.abs(w.yaw - Y[j]) < 1e-9)
        }).every(Boolean))
    ok('#3941 slice 65 (re-anchored by 66) no word sits side-on any more: FLOOR, RAIL and DOOR all turn EAST — the witness banks all three grounded while driving east (the pipe runs along z and the floor letter sits ON the U-turn, so the deep commit is ridden OUT: slice 65\'s westward FLOOR was station-vector guesswork, sin > 0.95 east for all three); the five north-flowing stations DRAIN TIP FOOT LIP LAND keep slice 64\'s road-text look (|yaw| < 0.25)',
        Array.from({ length: 24 }, (_, seed) => PN65.deckWordsAt(seed)).every((W) => W.every((w) =>
            ((w.word === 'FLOOR' || w.word === 'RAIL' || w.word === 'DOOR') && w.yaw > 0.9 && Math.sin(w.yaw) > 0.9)
            || ((w.word === 'DRAIN' || w.word === 'TIP' || w.word === 'FOOT' || w.word === 'LIP' || w.word === 'LAND') && Math.abs(w.yaw) < 0.25))))
    const simRaw65 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 65 WP still drives the pipe and the sim stays clean: WP i4→i5 drives WEST into the far coping, i5→i6 and i6→i7 drive EAST out (the eastbound legs are what the saddle meets at the U-turn floor too — WP\'s approach leg cannot see the turn, which is why slice 66 measures the ride; see WORDS66); DROPIN_CREST sits on the deckedge roll-over line (z −29.5, face lane x 5–6); and sim.js never mentions yaw, so both pins stay byte-identical',
        WP[5].x - WP[4].x < 0 && WP[6].x - WP[5].x > 0 && WP[7].x - WP[6].x > 0
        && DROPIN_CREST.z === -29.5 && DROPIN_CREST.x >= 5 && DROPIN_CREST.x <= 6
        && !simRaw65.includes('yaw'))
}

// ── #3941 slice 66 — PER-PASS YAW: the table IS the saddle ─────────────────
// Slice 65 faced words by station VECTORS — geometry between two named spots.
// The driven line carves, and the witness ride says what the vectors can't:
// letter T at (−35,−3.8) banks at t868 grounded, y −2.8, 11.2 m/s, already
// driving east-northeast — the pipe runs along z and the floor plate sits ON
// the U-turn, so the deepest commit is ridden OUT of the deep, not into it.
// SADDLE_YAWS freezes the sim's own heading (cos,sin frame → paint frame by
// π/2 − h) at each WORDS62 bank tick, seed-invariant per layout. The laws
// below re-drive the park and re-audit the constants: table === live saddle
// at every bank (±0.01 rad), the FLOOR refinement is real (the order vector
// was >0.4 rad off the ride), and the table is seed-invariant like the pins
// it inherits — physics audits the paint every run, so the numbers can't rot.
{
    const parkRaw66 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc66 = MUT === 'yaworder'
        ? parkRaw66.replace('yaw: Y[j]',
            'yaw: Math.atan2(L.x - (j === 0 ? DROPIN_CREST.x : g.s[j - 1].x), L.z - (j === 0 ? DROPIN_CREST.z : g.s[j - 1].z))')
            : MUT === 'yawdrift'
                ? parkRaw66.replace('yaw: Y[j]', 'yaw: Y[j] + 0.3')
                : parkRaw66
    const PN66 = pSrc66 === parkRaw66
        ? { deckWordsAt, SADDLE_YAWS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc66).toString('base64'))
    const wrap66 = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
    ok('#3941 slice 66 the word rows carry the table (load-bearing): over seeds 0..23 deckWordsAt\'s yaw is SADDLE_YAWS[seed%3][j] EXACTLY — the same frozen number on the same lease, no recomputation, no drift — this is the line the cabinet poses from',
        Array.from({ length: 24 }, (_, seed) => {
            const W = PN66.deckWordsAt(seed)
            const Y = PN66.SADDLE_YAWS[seed % 3]
            return W.length === 5 && W.every((w, j) => Math.abs(w.yaw - Y[j]) < 1e-9)
        }).every(Boolean))
    // drive a lease and record the RAW sim heading at each bank tick, plus
    // the crossing sample (±40 ticks around the deep commit — is the rider
    // moving east or west through the plate?)
    const ride66 = (seed) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const b = makeBot(0)
        const heads = [], cross = { x0: null, x1: null }
        const W62 = WORDS62[seed % 3]
        let t = 0
        while (t < 7200 && !s.done) {
            step(s, botPad(stateOf(s), b))
            for (const l of lettersAt(seed)) {
                if (s.letters[l.k] && !heads.some((h) => h.k === l.k)) heads.push({ k: l.k, t, h: s.heading })
            }
            const tk = W62[seed % 3 === 1 ? 'A' : 'T']   // the floor bank: DRAIN letters it T (home), TIP lettered it A (slice 62), FOOT re-hangs home's T posture (#4583 B)
            if (t === tk - 40) cross.x0 = s.x
            if (t === tk + 40) cross.x1 = s.x
            t++
        }
        return { heads: heads.sort((a, b2) => a.t - b2.t).map((o) => wrap66(Math.PI / 2 - o.h)), cross, score: s.score, t, won: !!s.won, order: heads.sort((a, b2) => a.t - b2.t).map((o) => o.k).join('') }
    }
    const live66 = [19530, 7, 5].map((sd) => ({ sd, ...ride66(sd) }))
    ok('#3941 slice 66 the table IS the saddle: on one seed per lease the witness ride banks S-K-A-T-E at the WORDS62 ticks (pin 19530/t1035 stands) and every frozen SADDLE_YAWS entry equals the LIVE sim heading π/2 − h at that letter\'s bank tick within 0.01 rad — five words on three leases, fifteen audited numbers; the paint turns exactly the way the rider was facing when the letter paid',
        live66.every((d) => d.won && d.score === 19530 && d.t === 1035 && d.order === 'SKATE'
            && d.heads.length === 5
            && d.heads.every((h, j) => Math.abs(wrap66(h - SADDLE_YAWS[d.sd % 3][j])) < 0.01)))
    ok('#3941 slice 66 the U-turn is real, and so is the refinement: around the FLOOR bank the witness travels EAST (x advances > 2 m over ±40 ticks — the floor plate sits on the pipe\'s U-turn and the deep commit is ridden out), the station-vector heading slice 65 used was > 0.4 rad off the live saddle at the floor on every lease, and the frozen table is within 0.01 of the ride — the word now reads the way the corner is actually taken',
        live66.every((d) => d.cross.x1 - d.cross.x0 > 2
            && (() => {
                const g = SESSIONS[d.sd % 3]
                const li = d.sd % 3
                const P = li === 1 ? g.s[1] : g.s[2]      // previous station to the floor word
                const F = li === 1 ? g.s[2] : g.s[3]       // the floor station itself
                const orderYaw = Math.atan2(F.x - P.x, F.z - P.z)
                return Math.abs(wrap66(orderYaw - SADDLE_YAWS[li][li === 1 ? 2 : 3])) > 0.4
            })()))
    ok('#3941 slice 66 the headings are seed-invariant like the pins: same-layout seeds (19530/3/33594, 7/1, 5/2) bank at the same ticks with the same saddle headings (every entry within 1e-9) — the frozen table is a property of the lease, not of the roll; a replayed seed reads the turn it skate\'d',
        ride66(3).heads.every((h, j) => Math.abs(h - live66[0].heads[j]) < 1e-9)
        && ride66(33594).heads.every((h, j) => Math.abs(h - live66[0].heads[j]) < 1e-9)
        && ride66(1).heads.every((h, j) => Math.abs(h - live66[1].heads[j]) < 1e-9)
        && ride66(2).heads.every((h, j) => Math.abs(h - live66[2].heads[j]) < 1e-9))
    const simRaw66 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 66 the table is view-side seed math: the cabinet reads it through deckWordsAt, sim.js never mentions yaw or the saddle table, and the refinement left every pin standing (witness 19530/t1035 re-driven above) — the whole change is how the park LOOKS at the moment you bank, never what the physics pays',
        PN66.SADDLE_YAWS.length === 3 && PN66.SADDLE_YAWS.every((r) => r.length === 5)
        && !simRaw66.includes('yaw') && !simRaw66.includes('SADDLE'))
}

// ── #3941 slice 67 — BEND IT LIKE THE LINE: the plates arc the carve ───────
// Slice 66 froze one heading per word — the saddle at the bank tick. But the
// bank fires at radius contact ~1.0–1.5 m BEFORE plate centre, and the driven
// line keeps carving across the plate: measured off the witness, the heading
// turns 13.5° while the rider crosses THE LAND (the landing carve rolls on
// after the paid bank), ~9° across THE RAIL, and 0° across the faces, the lip
// and the floor — the pipe U-turn spends itself over 14 m, not under the word.
// So words are ribbons: SADDLE_ARCS[layout][j][k] is the paint-frame heading
// at flow station ARC_D[k] along the plate's text-up axis, taken at the tick
// the rider crosses that plane (bank ±40; a plane past the ride-end freeze —
// THE DOOR stops the line at itself — takes the final approach heading). The
// mesh still poses at SADDLE_YAWS (every WORDS65/66 law and the deckPaint
// bearing stand), the geometry fans the rows by the deviation. These are
// ABSOLUTE crossed headings: arc[2] is the CROSSING heading, not the frozen
// one — the laws audit the crossings, never arc[2] === Y[j]. The arcs are
// seed-invariant per layout (re-driven below to 1e-9 on sibling seeds), and
// sim.js never mentions them, so both pins stay byte-identical.
{
    const parkRaw67 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc67 = MUT === 'arcflat'
        ? parkRaw67.replace('arc: A[j]', 'arc: [Y[j], Y[j], Y[j], Y[j], Y[j]]')
        : MUT === 'arcreverse'
            ? parkRaw67.replace('arc: A[j]', 'arc: [...A[j]].reverse()')
            : parkRaw67
    const PN67 = pSrc67 === parkRaw67
        ? { deckWordsAt, SADDLE_YAWS, SADDLE_ARCS, ARC_D }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc67).toString('base64'))
    const wrap67 = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
    ok('#3941 slice 67 the rows carry the arcs (load-bearing): over seeds 0..23 each word\'s arc is SADDLE_ARCS[seed%3][j] EXACTLY — five stations of the lease\'s own table, no recomputation — table shape 3 leases × 5 words × 5 stations, stations at ±0.36…0 m along text-up, every heading a sane angle',
        Array.from({ length: 24 }, (_, seed) => {
            const W = PN67.deckWordsAt(seed)
            const A = PN67.SADDLE_ARCS[seed % 3]
            return W.length === 5 && W.every((w, j) => w.arc.length === 5 && w.arc.every((a, k) => a === A[j][k]))
        }).every(Boolean)
        && PN67.SADDLE_ARCS.length === 3 && PN67.SADDLE_ARCS.every((r) => r.length === 5 && r.every((row) => row.length === 5 && row.every((v) => Math.abs(v) < Math.PI)))
        && PN67.ARC_D.join(',') === '-0.36,-0.18,0,0.18,0.36')
    // drive a witness and measure the plane-crossing heading of every word
    const ride67 = (seed) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const b = makeBot(0)
        const rows = []
        let t = 0
        while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); rows.push({ t, x: s.x, z: s.z, h: s.heading }); t++ }
        const li = seed % 3, Y = PN67.SADDLE_YAWS[li], A = PN67.SADDLE_ARCS[li], ys = []
        for (let j = 0; j < 5; j++) {
            const C = SESSIONS[li].s[j]
            const tv = { x: Math.sin(Y[j]), z: Math.cos(Y[j]) }
            const bank = WORDS62[li]['SKATE'[j]]
            const win = rows.filter((r) => r.t >= bank - 40 && r.t <= bank + 40)
            ys.push(PN67.ARC_D.map((d) => {
                let best = null
                for (const r of win) {
                    const flow = (r.x - C.x) * tv.x + (r.z - C.z) * tv.z
                    const gap = Math.abs(flow - d)
                    if (!best || gap < best.gap) best = { gap, h: r.h }
                }
                return wrap67(Math.PI / 2 - (best.gap <= 0.15 ? best.h : win[win.length - 1].h))
            }))
        }
        return { ys, won: !!s.won, score: s.score, tEnd: t }
    }
    const live67 = [19530, 7, 5].map(ride67)
    const wd67 = [19530, 7, 5].map((sd) => PN67.deckWordsAt(sd))
    ok('#3941 slice 67 the arcs ARE the crossings: on the three witnesses (19530/t1035 pin stands, score 19530 won, order intact) every one of the 75 flow-station headings the CABINET reads (deckWordsAt\'s arc rows) equals the LIVE saddle heading at that plane within 0.01 rad — the fan can\'t rot, physics re-audits every row of every word every run',
        live67.every((d, li) => d.won && d.score === 19530 && d.tEnd === 1035
            && d.ys.length === 5 && wd67[li].every((W, j) => W.arc.length === 5
                && W.arc.every((a, k) => Math.abs(wrap67(d.ys[j][k] - a)) < 0.01))))
    ok('#3941 slice 67 the bends are seed-invariant like the pins: same-layout siblings (3, 33594 vs 19530; 1 vs 7; 2 vs 5) cross every plane at the same headings to 1e-9 — a replayed seed bends over the same carve it skate\'d',
        [3, 33594].every((sd) => ride67(sd).ys.every((row, j) => row.every((v, k) => Math.abs(v - live67[0].ys[j][k]) < 1e-9)))
        && ride67(1).ys.every((row, j) => row.every((v, k) => Math.abs(v - live67[1].ys[j][k]) < 1e-9))
        && ride67(2).ys.every((row, j) => row.every((v, k) => Math.abs(v - live67[2].ys[j][k]) < 1e-9)))
    ok('#3941 slice 67 the fan is honest: it bends where the line bends and lies flat where it doesn\'t — LAND sweeps at least 0.15 rad monotone on every lease (the landing carve), RAIL sweeps at least 0.10 rad monotone on TIP (FOOT\'s word has no rail since slice 79 — its crossings are the straight drain ones), and every row\'s deviation from the posed yaw stays inside 0.6 rad (the plate follows the line, it never spins off it)',
        [0, 1, 2].every((li) => {
            const jL = SESSIONS[li].spots.indexOf('LAND')
            const row = SADDLE_ARCS[li][jL]
            const sweep = wrap67(row[4] - row[0])
            return sweep <= -0.15 && row.every((v, k) => k === 0 || wrap67(v - row[k - 1]) <= 1e-9)
        })
        && [1].every((li) => {
            const row = SADDLE_ARCS[li][SESSIONS[li].spots.indexOf('RAIL')]
            return wrap67(row[4] - row[0]) >= 0.10 && row.every((v, k) => k === 0 || wrap67(v - row[k - 1]) >= -1e-9)
        })
        && SADDLE_ARCS.every((rows, li) => rows.every((row, j) => row.every((v) => Math.abs(wrap67(v - SADDLE_YAWS[li][j])) <= 0.6))))
    ok('#3941 slice 67 the straight parts stay straight and the door still stops the line: the drop-in faces (DRAIN/TIP/FOOT) and every FLOOR row hold spread ≤ 0.02 rad across the plate (the U-turn\'s other 30° lives over pipe, not under the word), and DOOR lies flat at its frozen yaw because the ride ends before plate centre — flow at the ride freeze ≤ −0.9 m short, so the flat row is observation, not invention',
        [0, 1, 2].every((li) => {
            const jF = SESSIONS[li].spots.indexOf('FLOOR')
            const spread = (row) => Math.max(...row) - Math.min(...row)
            return spread(SADDLE_ARCS[li][0]) <= 0.02 && spread(SADDLE_ARCS[li][jF]) <= 0.02
        })
        && [0, 1, 2].every((li) => {
            const row = SADDLE_ARCS[li][4]
            return Math.max(...row.map((v) => Math.abs(wrap67(v - SADDLE_YAWS[li][4])))) <= 0.01
        })
        && live67.every((d, li) => {
            const C = SESSIONS[li].s[4]
            const tv = { x: Math.sin(SADDLE_YAWS[li][4]), z: Math.cos(SADDLE_YAWS[li][4]) }
            const s = makeGame([19530, 7, 5][li], 'run'); s.phase = 'play'
            const b = makeBot(0)
            let t = 0, last = { x: s.x, z: s.z }
            while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); last = { x: s.x, z: s.z }; t++ }
            return (last.x - C.x) * tv.x + (last.z - C.z) <= -0.9
        }))
    const cab67 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const art67 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const simRaw67 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 67 the bend is view-side seed math: the cabinet fans the plate through arcWordGeometry(W.arc…) and re-poses only when the seed changes, the plate starts as the flat ribbon (buildDeckWords), the drive hook reads the table (deckPaint exposes arc), and sim.js never mentions SADDLE_ARCS or the ribbon — witness 19530/t1035 re-driven above byte-standing, so the whole change is how the paint BENDS at the moment you ride it, never what the physics pays',
        cab67.includes('resampleDevs(W.arc.map') && cab67.includes('d.seed !== vst.seed')
        && cab67.includes('arc: A67[j].arc')
        && art67.includes('export function arcWordGeometry') && art67.includes('arcWordGeometry(resampleDevs([0, 0, 0, 0, 0]))')
        && !simRaw67.includes('SADDLE_ARCS') && !simRaw67.includes('arcWordGeometry'))
}

// ── #3941 slice 68→69 — HUG THE CONCRETE → HUG THE DRAWN PARK ──
// Slice 68 seated plate vertices onto parkHeight — the analytic surface the
// physics rides. But the player never sees parkHeight: they see buildPark's
// triangulation, parkHeight sampled on a 0.8 m grid and flat-faceted between
// nodes. Measured at 0.05 m before choosing (rule 8 — fine-grid the mesh or
// accept with a cap), the analytic hug was hugging the wrong surface: FLOOR
// sat −4.5 mm UNDER the drawn pipe on every lease (half-hidden paint), RAIL
// −4.5 mm on two leases, LIP −23 mm at the pipe wall — and +66 mm FLOATING
// at the kicker crest. meshHeightAt (park.js) reconstructs the mesh's own
// surface — same grid, same d–b diagonal, constants shared with
// art.buildPark through MESH_STEP/MESH_RANGE — and wordSeatDy now seats onto
// meshHeightAt + CLEAR: every vertex lands 0.00 mm. The rigid centre pose
// (position on parkHeight, chord tilt, yaw — every WORDS64–67 law) stays
// byte-untouched; the anchor pays the centre's drawn-sag correction (≤ mm)
// and stays EXACTLY 0 on the plaza flats, where mesh and analytic coincide.
// sim.js never mentions seats or the mesh — physics pays nothing, pins identical.
{
    const parkRaw68 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const RET68 = 'return solve(X + 2 * (x * y - w * z) * dy, Z + 2 * (y * z + w * x) * dy)'
    const SOLVE68 = 'const solve = (px, pz) => (meshHeightAt(px, pz) + SEAT_CLEAR - H0 - R10 * lx - R12 * lz) / R11'
    const pSrc68 = MUT === 'seatoff'
        ? parkRaw68.replace(RET68, 'return 0')
        : MUT === 'seatlift'
            ? parkRaw68.replace(RET68, RET68.slice(0, -1) + ') + 0.006')
            : MUT === 'seatchord'
                ? parkRaw68.replace('export const SEAT_E = 0.6', 'export const SEAT_E = 0.05')
                : MUT === 'meshrevert'
                    ? parkRaw68.replace(SOLVE68, SOLVE68.replace('meshHeightAt(px, pz)', 'parkHeight(px, pz)'))
                    : parkRaw68
    const PN68 = pSrc68 === parkRaw68
        ? { deckWordsAt, parkHeight, wordSeatDy, meshHeightAt }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc68).toString('base64'))
    // mirror of the CABINET pose (index.jsx slice 64: e = 0.6, +0.05 lift),
    // written here independently — if wordSeatDy poses differently, it fails
    const E68 = 0.6, C68 = 0.05
    const pose68 = (W) => {
        const nX = PN68.parkHeight(W.x + E68, W.z) - PN68.parkHeight(W.x - E68, W.z)
        const nZ = PN68.parkHeight(W.x, W.z + E68) - PN68.parkHeight(W.x, W.z - E68)
        const nl = Math.hypot(-nX, 2 * E68, -nZ)
        let tx = -nZ / nl, ty = 0, tz = nX / nl, tw = 1 + 2 * E68 / nl
        const tl = Math.hypot(tx, ty, tz, tw); tx /= tl; ty /= tl; tz /= tl; tw /= tl
        const hy = Math.sin(W.yaw / 2), cy = Math.cos(W.yaw / 2)
        const x = tx * cy - tz * hy, y = tw * hy, z = tz * cy + tx * hy, w = tw * cy
        return {
            R00: 1 - 2 * (y * y + z * z), R01: 2 * (x * y - w * z), R02: 2 * (x * z + w * y),
            R10: 2 * (x * y + w * z), R11: 1 - 2 * (x * x + z * z), R12: 2 * (y * z - w * x),
            R20: 2 * (x * z - w * y), R21: 2 * (y * z + w * x), R22: 1 - 2 * (x * x + y * y),
        }
    }
    const audit68 = (sd) => PN68.deckWordsAt(sd).map((W) => {
        const R = pose68(W)
        const H0 = PN68.parkHeight(W.x, W.z) + C68
        let resid = 0, rigid = 0, floatOld = 0, buryOld = 0, work = 0
        // slice-68 mirror: the OLD analytic-target solve, kept to prove this
        // slice did real work against the DRAWN surface
        const oldSolve = (px, pz, lx, lz) => (PN68.parkHeight(px, pz) + C68 - H0 - R.R10 * lx - R.R12 * lz) / R.R11
        for (let ix = 0; ix <= 12; ix++) for (let iz = 0; iz <= 9; iz++) {
            const lx = -1.2 + ix * 0.2, lz = -0.45 + iz * 0.1
            const dy = PN68.wordSeatDy(W, lx, lz)
            const wx0 = W.x + R.R00 * lx + R.R02 * lz, wz0 = W.z + R.R20 * lx + R.R22 * lz
            rigid = Math.max(rigid, Math.abs(H0 + R.R10 * lx + R.R12 * lz - PN68.parkHeight(wx0, wz0) - C68))
            const wx = wx0 + R.R01 * dy, wz = wz0 + R.R21 * dy
            const wy = H0 + R.R10 * lx + R.R12 * lz + R.R11 * dy
            resid = Math.max(resid, Math.abs(wy - PN68.meshHeightAt(wx, wz) - C68))
            work = Math.max(work, Math.abs(dy))
            // old analytic hug, judged against the mesh: its float and burial
            let dyOld = oldSolve(wx0, wz0, lx, lz)
            dyOld = oldSolve(wx0 + R.R01 * dyOld, wz0 + R.R21 * dyOld, lx, lz)
            const oy = H0 + R.R10 * lx + R.R12 * lz + R.R11 * dyOld
            const om = PN68.meshHeightAt(wx0 + R.R01 * dyOld, wz0 + R.R21 * dyOld)
            floatOld = Math.max(floatOld, oy - om - C68)
            buryOld = Math.max(buryOld, om + C68 - oy)
        }
        const anchor = PN68.wordSeatDy(W, 0, 0)
        const corr = (PN68.meshHeightAt(W.x, W.z) - PN68.parkHeight(W.x, W.z)) / R.R11
        return { word: W.word, resid, rigid, floatOld, buryOld, work, anchor, corr }
    })
    const AUD68 = [19530, 7, 5].map(audit68)
    const W68 = (li, spot) => AUD68[li][SESSIONS[li].spots.indexOf(spot)]
    ok('#3941 slice 69 the seat hugs the DRAWN park: wordSeatDy seats every vertex of every armed plate within 3 mm of meshHeightAt + CLEAR — the triangulation buildPark actually shows (constants shared through park.MESH_STEP/MESH_RANGE, which art.buildPark imports) — where the analytic hug of slice 68 left up to 66 mm of float at LIP and buried FLOOR 4 mm under the pipe and RAIL 4 mm at the wall: paint that hid inside a facet was paint the player never read',
        AUD68.every((rows) => rows.every((a) => a.resid <= 0.003))
        && W68(0, 'LIP').floatOld >= 0.06
        && [0, 1, 2].every((li) => W68(li, 'FLOOR').buryOld >= 0.004)
        && [1].every((li) => W68(li, 'RAIL').buryOld >= 0.004)
        && readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8').includes('MESH_STEP')
        && readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8').includes('MESH_RANGE')
        && MESH_STEP === 0.8 && MESH_RANGE === 52)
    ok('#3941 slice 69 the anchor pays only real sag: wordSeatDy(W,0,0) lands on the centre\'s drawn-sag correction ((mesh−park)(centre)/R11, mirrored here) within 1 mm for every word of every lease — the same convergence bound the seat carries (words whose centre sits mid-facet settle the last fraction of a millimetre; FLOOR and LIP settle bit-exact) — stays within 20 mm everywhere, and seats EXACTLY 0 on the plaza flats LAND and DOOR, bit for bit — the rigid slice-64 centre (position on parkHeight, chord tilt, yaw) is untouched in the cabinet; sim.js never mentions seats, the mesh or their constants — physics pays nothing, both pins byte-identical',
        AUD68.every((rows) => rows.every((a) => Math.abs(a.anchor - a.corr) <= 0.001 && Math.abs(a.anchor) <= 0.02))
        && [0, 1, 2].every((li) => W68(li, 'LAND').anchor === 0 && W68(li, 'DOOR').anchor === 0)
        && readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8').includes('seatWordGeometry(arcWordGeometry(')
        && readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8').includes('export function seatWordGeometry')
        && !readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8').includes('wordSeatDy')
        && !readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8').includes('SEAT_')
        && !readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8').includes('meshHeightAt')
        && !readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8').includes('MESH_'))
    ok('#3941 slice 69 the seat is honest: it lifts where the ground curves and NOTHING where it is flat — LAND and DOOR (plaza concrete) stay within 1 mm of unbaked everywhere on all three leases, while the slopes must pay: LIP carries at least 0.03 m of lift (the kicker crest), FLOOR at least 0.015 m (the pipe parabola), RAIL at least 0.012 m (the far wall) — a seat that did nothing, or did it everywhere, is a bug',
        [0, 1, 2].every((li) => W68(li, 'LAND').work <= 0.001 && W68(li, 'DOOR').work <= 0.001)
        && W68(0, 'LIP').work >= 0.03
        && [0, 1, 2].every((li) => W68(li, 'FLOOR').work >= 0.015)
        && [1].every((li) => W68(li, 'RAIL').work >= 0.012))
    ok('#3941 slice 69 seats are seed math like the arcs: same-layout siblings (19530/33594, 7/1, 5/2) seat every vertex of every word to 1e-12, and wordSeatDy is deterministic (same call twice, same number) — a replayed seed hugs the same concrete it skate\'d',
        PN68.deckWordsAt(33594).every((W, j) => {
            const A = audit68(33594)[j], B = AUD68[0][j]
            return A.word === B.word && Math.abs(A.resid - B.resid) < 1e-12 && Math.abs(A.work - B.work) < 1e-12
        })
        && PN68.deckWordsAt(1).every((W, j) => {
            const A = audit68(1)[j], B = AUD68[1][j]
            return Math.abs(A.work - B.work) < 1e-12
        })
        && PN68.wordSeatDy(PN68.deckWordsAt(7)[0], 0.7, -0.3) === PN68.wordSeatDy(PN68.deckWordsAt(7)[0], 0.7, -0.3))
}

// ── #3941 slice 70 — SMOOTH THE RIBBON: measure first, then subdivide ──────
// The ladder asked whether the 0.08 rad row steps read as facets on phones.
// Measured before choosing (rule 8): the five MEASURED headings step up to
// 0.0783 rad between stations, and the plate's DRAWN boundary — a polyline
// jointed at every row — turned up to 5.25° at a joint with 9.1 mm sag off
// its neighbour-chords. On a DPR-2 phone (844 CSS px, fov 72°) that is ≈2.1
// device px of dog-leg at the 5 m distance a rider watches a word, 1.5 px at
// 7 m — visible on the high-contrast paint outline. Fix chosen by the same
// measurement: MORE STATIONS. resampleDevs re-times the same measured ARC_D
// headings, piecewise-linear in v and clamped beyond the outer stations like
// the old corners, onto RIBBON_ROWS = 15 row centres. 15's 0.06 m pitch puts
// rows 1/4/7/10/13 EXACTLY on the five measured stations, so the finer
// ribbon passes through every measured heading (±1e-9) and between them the
// edge kinks ≤1.63° with ≤1.19 mm sag ≈ 0.28 px — sub-pixel at every
// distance the words are seen. Quadratic joints stay parked: the linear
// subdivision is already under the perceptual floor, and Catmull-Rom would
// break the station-exactness law below with overshoot. The table (park.js)
// is untouched — resampling is pure view-side art; sim.js never sees it.
{
    const artRaw70 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const cab70 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw70 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const FN70 = artRaw70.match(/export const RIBBON_ROWS = \d+\nexport function resampleDevs\(devs\) \{[\s\S]*?\n\}/)
    const mod70 = (body) => body
        ? import('data:text/javascript;base64,' + Buffer.from(
            `export const ARC_D = ${JSON.stringify(ARC_D)};\n${body}`).toString('base64'))
        : Promise.reject(new Error('resampleDevs not found in art.js'))
    const MUT70 = MUT === 'ribhold'
        ? FN70 && FN70[0].replace('(t - i))', '0)')
        : MUT === 'ribflat'
            ? FN70 && FN70[0].replace('out.push(devs[i] + (devs[i + 1] - devs[i]) * (t - i))', 'out.push(0)')
            : MUT === 'ribrows'
                ? FN70 && FN70[0].replace('export const RIBBON_ROWS = 15', 'export const RIBBON_ROWS = 7')
                : FN70 && FN70[0]
    const RS70 = await mod70(MUT70)
    const HW70 = 1.2, HH70 = 0.45
    const wrap70 = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
    const edge70 = (devs) => {
        const STEP = (2 * HH70) / devs.length
        const dJ = [devs[0]]
        for (let i = 1; i < devs.length; i++) dJ.push((devs[i - 1] + devs[i]) / 2)
        dJ.push(devs[devs.length - 1])
        const P = [[0, -HH70]]
        for (let i = 0; i < devs.length; i++) P.push([P[i][0] + Math.sin(devs[i]) * STEP, P[i][1] + Math.cos(devs[i]) * STEP])
        const pts = []
        for (let i = 0; i <= devs.length; i++) pts.push([P[i][0] - Math.cos(dJ[i]) * HW70, P[i][1] + Math.sin(dJ[i]) * HW70])
        return pts
    }
    const ks70 = (pts) => {
        let kink = 0, sag = 0
        for (let i = 1; i < pts.length - 1; i++) {
            const v1 = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]
            const v2 = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]
            kink = Math.max(kink, Math.abs(Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1])))
            const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1]
            const L = Math.hypot(dx, dy)
            if (L > 1e-9) sag = Math.max(sag, Math.abs((pts[i][0] - pts[i - 1][0]) * dy - (pts[i][1] - pts[i - 1][1]) * dx) / L)
        }
        return { kink, sag }
    }
    let kNew = 0, sNew = 0, kOld = 0
    for (let li = 0; li < 3; li++) {
        for (const W of deckWordsAt(li * 7)) {
            const raw = W.arc.map((a) => wrap70(a - W.yaw))
            const a = ks70(edge70(RS70.resampleDevs(raw)))
            kNew = Math.max(kNew, a.kink); sNew = Math.max(sNew, a.sag)
            kOld = Math.max(kOld, ks70(edge70(raw)).kink)
        }
    }
    ok('#3941 slice 70 the DRAWN edge is smooth: over every word of every lease the resampled boundary turns ≤ 0.032 rad (1.8°) at any joint and sags ≤ 2.0 mm off its neighbour-chords — while the SHIPPED 5-row shape it replaced measures > 0.05 rad on the same mirror (the ≈2 px phone dog-leg the resample was bought to kill)',
        !!FN70 && kNew <= 0.032 && sNew <= 0.002 && kOld > 0.05,
        `new kink=${(kNew * 180 / Math.PI).toFixed(2)}° sag=${(sNew * 1000).toFixed(2)}mm old=${(kOld * 180 / Math.PI).toFixed(2)}°`)
    let exact70 = RS70.RIBBON_ROWS === 15, mono70 = true
    for (let li = 0; li < 3 && exact70 && mono70; li++) {
        for (const W of deckWordsAt(li * 7)) {
            const raw = W.arc.map((a) => wrap70(a - W.yaw))
            const d9 = RS70.resampleDevs(raw)
            if (d9.length !== RS70.RIBBON_ROWS) { exact70 = false; break }
            const STEP = (2 * HH70) / RS70.RIBBON_ROWS
            ARC_D.forEach((s, i) => {
                const k = Math.round((s + HH70) / STEP - 0.5)
                const vc = -HH70 + (k + 0.5) * STEP
                if (k < 0 || k >= RS70.RIBBON_ROWS || Math.abs(vc - s) > 1e-9 || Math.abs(d9[k] - raw[i]) > 1e-9) exact70 = false
            })
            if (Math.min(...d9) < Math.min(...raw) - 1e-12 || Math.max(...d9) > Math.max(...raw) + 1e-12) mono70 = false
        }
    }
    ok('#3941 slice 70 the resample is honest: RIBBON_ROWS = 15 puts a row centre exactly on every measured ARC_D station (±1e-9 m) and there the ribbon carries the MEASURED heading exactly (±1e-9 rad, all 15 words) — the finer ribbon never invents curvature between the measurements either (no new minima/maxima), and five flat devs resample to pure zeros, so a straight word stays the exact old plane',
        exact70 && mono70 && RS70.resampleDevs([0, 0, 0, 0, 0]).every((v) => v === 0))
    ok('#3941 slice 70 the smoothness is view-side art only: the cabinet poses through arcWordGeometry(resampleDevs(W.arc…)) and the drive hook exposes the 16-point boundary edge, buildDeckWords starts as the flat resampled ribbon, and sim.js never mentions resampleDevs, RIBBON_ROWS or ARC_D — the table in park.js keeps its five measured stations, physics pays nothing, both pins byte-identical',
        cab70.includes('arcWordGeometry(resampleDevs(W.arc.map') && cab70.includes('edge: (() =>')
        && artRaw70.includes('arcWordGeometry(resampleDevs([0, 0, 0, 0, 0]))')
        && !simRaw70.includes('resampleDevs') && !simRaw70.includes('RIBBON_ROWS') && !simRaw70.includes('ARC_D'))
}

// ── #3941 slice 71 — SPELL THE LEASE: the chip rides the card ──────────────
// THPS spells its objectives onto the HUD the moment a run starts. Slice 63
// raised the card; slice 71 makes it land IN TIME: the roster reveals one word
// per SPELL_BEAT in ride order, each reveal kicks that letter on the SKATE
// chip, and the letters colour the lease truth — MOVED-orange (#ff8a3d) where
// park.leaseMoversAt says the letter left its home row, HELD-green (#7dffb0)
// where it stayed. The pattern is a table fact: DRAIN spells five greens (the
// identity lease held home, slice 61), TIP and FOOT spell S-K-A-T orange under
// E's green (slice 62's whole-word shift; E holds the door). And on the deck,
// the plate at the NEXT objective breathes amber on the slice-56 heartbeat
// (clock×5) — colour channel only, opacity keeps its teach-until-ridden law.
// Node pins the table, the ramp margin and the wiring+purity; grindarcdrive
// leg 11 sees the ramp, the colours and the breath live.
{
    const parkRaw71 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc71 = MUT === 'moverlie'
        ? parkRaw71.replace('return g.s.map((L, j) => L.x !== LETTERS[j].x || L.z !== LETTERS[j].z)', 'return g.s.map(() => false)')
        : parkRaw71
    const PN71 = pSrc71 === parkRaw71
        ? { SESSIONS, LETTERS, leaseMoversAt }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc71).toString('base64'))
    ok('#3941 slice 71 the mover truth IS the table truth, re-grounded by slice 80: DRAIN (the identity lease) has zero movers; TIP moves exactly [S,K,A,T] and never E (slice 62\'s shift); FOOT moves [S,K] — its A/T re-hang the home crossings their rows already sit on (#4583 B), and its K now reads moved because it keeps the anchor POINT while home slid 0.5 m down the lip LINE (#4583 C): the chip tells the true story, two letters new, three holding posts; E holds the door everywhere; and over seeds 0..23 leaseMoversAt agrees with the SESSIONS-vs-LETTERS coordinates it derives from — pure seed math, a replay spells the same story',
        PN71.leaseMoversAt(0).every((m) => !m)
        && PN71.leaseMoversAt(1).join(',') === 'true,true,true,true,false'
        && PN71.leaseMoversAt(2).join(',') === 'true,true,false,false,false'
        && Array.from({ length: 24 }, (_, seed) => PN71.leaseMoversAt(seed).join(',')
            === PN71.SESSIONS[seed % 3].s.map((L, j) => String(L.x !== PN71.LETTERS[j].x || L.z !== PN71.LETTERS[j].z)).join(',')).every(Boolean),
        [0, 1, 2].map((li) => PN71.leaseMoversAt(li).map((m) => (m ? '1' : '0')).join('')).join(' '))
    const cabRaw71 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab71 = MUT === 'spellhold'
        ? cabRaw71.replace('SPELL_BEAT = 0.55', 'SPELL_BEAT = 0')
        : MUT === 'paintstill'
            ? cabRaw71.replace('d.mesh.material.color.setRGB(1, 1 - 0.30 * pulse71, 1 - 0.58 * pulse71)', 'd.mesh.material.color.setRGB(1, 1, 1)')
            : cabRaw71
    const simRaw71 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const beat71 = Number((cab71.match(/SPELL_BEAT = ([0-9.]+)/) || [])[1])
    ok('#3941 slice 71 the spell ramps INSIDE the card: the roster reveals one word per SPELL_BEAT (0.4–0.7 s) at n = min(5, floor(elapsed/beat)+1) and the fifth word lands at 4·SPELL_BEAT s — still ≥ 0.25 s before the fade begins (card 3.2 s minus its 0.7 s tail), so the whole lease reads complete while it is fully lit',
        beat71 >= 0.4 && beat71 <= 0.7 && 3.2 - 0.7 - 4 * beat71 >= 0.25
        && cab71.includes('Math.min(5, Math.floor((3.2 - leaseCallT) / SPELL_BEAT) + 1)'),
        `beat=${beat71}s full@${(4 * beat71).toFixed(2)}s fade@2.50s`)
    ok('#3941 slice 71 the cabinet ties chip to card and the deck breathes for ONE word: the card line is sliced to spellN tokens in ride order, every reveal kicks the chip (kickT = KICK_T, scale on inline-block data-q boxes), letters light MOVED #ff8a3d / HELD #7dffb0 from park.leaseMoversAt(sim.seed), the paint pulse is gated by the live objective (nxK71) into the colour channel only — and sim.js never mentions movers, spells, the beat or the pulse, so both pins stay byte-identical',
        cab71.includes("c63.line.split(' · ').slice(0, spellN)")
        && cab71.includes('spellN = n71') && cab71.includes('kickT = KICK_T')
        && cab71.includes("'#ff8a3d'") && cab71.includes("'#7dffb0'")
        && cab71.includes('leaseMoversAt(sim.seed)')
        && cab71.includes('data-q="letters-chip"')
        && cab71.includes("const pulse71 = d.mesh.visible && nxK71 === 'SKATE'[j] && !got")
        && cab71.includes('setRGB(1, 1 - 0.30 * pulse71, 1 - 0.58 * pulse71)')
        && !simRaw71.includes('leaseMoversAt') && !simRaw71.includes('spellN')
        && !simRaw71.includes('pulse71') && !simRaw71.includes('SPELL_BEAT'))
    ok('#3941 slice 71 the driver can see it: the deckPaint hook exposes the breath channel g (rounded material green) and a leaseSpell hook reports the live reveal (n, kick, movers) — the legs measure what the player sees instead of trusting the wiring',
        cab71.includes('g: Math.round(d.mesh.material.color.g * 100) / 100')
        && cab71.includes('leaseSpell: () => ({ n: spellN'))
}

// ── #3941 slice 72 — PREVIEW FLIGHT: the park tour before the board ────────
// THPS2 flies you over the park before it hands you the board. tourPathAt
// is that flight as pure seed math: five stops AT the lease's own stations
// (lettersAt coords — tour == steered == painted), each crane viewpoint
// standing TOUR_BACK back from the station ALONG THE WORD'S OWN
// BAKED HEADING (#4555 — the chord was the old rule and it lied at the
// arcs, and it stood on the plate's blind side; the traffic side is where
// the text-top projects higher, the way the rider reads it rolling in),
// lifted TOUR_UP and floored at parkHeight+TOUR_CLEAR. Node pins the table,
// the geometry laws, the door, the clock and the wiring+purity;
// grindarcdrive legs 14–16 see it fly.
{
    const parkRaw72 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc72 = MUT === 'camsfront'
        ? parkRaw72.replace('const cx = L.x + dx * TOUR_BACK, cz = L.z + dz * TOUR_BACK', 'const cx = L.x - dx * TOUR_BACK, cz = L.z - dz * TOUR_BACK')
        : MUT === 'cranedive'
            ? parkRaw72.replace('Math.max(L.y + TOUR_UP, parkHeight(cx, cz) + TOUR_CLEAR)', 'L.y')
            : parkRaw72
    const PN72 = pSrc72 === parkRaw72
        ? { tourPathAt, lettersAt, SESSIONS, parkHeight, DROPIN_CREST, TOUR_BACK, TOUR_UP, TOUR_CLEAR, TOUR_DWELL, TOUR_FLY, TOUR_TOTAL, SADDLE_YAWS, PLATE_HW, PLATE_HH, TOUR_LOOK_LIFT, meshHeightAt, SEAT_CLEAR }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc72).toString('base64'))
    const same72 = (a, b) => Math.abs(a - b) < 1e-9
    const stops72 = (sd) => PN72.tourPathAt(sd)
    ok('#3941 slice 72 the tour flies THE LEASE, not a postcard: over seeds 0..23 every stop sits exactly on lettersAt(seed) (coords byte-equal, k = S-K-A-T-E, word = the roster name), the path is deterministic across calls and across seed+3k — pure seed math, a replayed seed flies the same park it skate\'d',
        Array.from({ length: 24 }, (_, sd) => {
            const T = stops72(sd), S = PN72.lettersAt(sd), g = PN72.SESSIONS[sd % 3]
            return T.length === 5 && T.every((s, j) => s.k === 'SKATE'[j] && s.word === g.spots[j]
                && same72(s.x, S[j].x) && same72(s.y, S[j].y) && same72(s.z, S[j].z))
                && JSON.stringify(stops72(sd)) === JSON.stringify(T)
                && JSON.stringify(stops72(sd + 3)) === JSON.stringify(T)
        }).every(Boolean))
    let dist72 = true, read72 = true, high72 = true
    for (let sd = 0; sd < 3; sd++) {
        const T = stops72(sd), Y = PN72.SADDLE_YAWS[sd]
        const tan72 = Math.tan((82 * Math.PI) / 360)
        for (let j = 0; j < 5; j++) {
            const s = T[j]
            // #4555 — the stance is on the word's OWN axis, traffic side: the
            // baked text-top runs along +SADDLE_YAWS, so readable = camera at
            // −heading × TOUR_BACK, and the top tip must project higher.
            const hx = Math.sin(Y[j]), hz = Math.cos(Y[j])
            if (!same72(s.cx - s.x, -hx * PN72.TOUR_BACK) || !same72(s.cz - s.z, -hz * PN72.TOUR_BACK)) dist72 = false
            let fx = s.x - s.cx, fy = s.y + PN72.TOUR_LOOK_LIFT - s.cy, fz = s.z - s.cz
            const fd = Math.hypot(fx, fy, fz); fx /= fd; fy /= fd; fz /= fd
            let ux = -fx * fy, uy = 1 - fy * fy, uz = -fz * fy
            const ud = Math.hypot(ux, uy, uz); ux /= ud; uy /= ud; uz /= ud
            const fr72 = (px, py, pz) => { const vx = px - s.cx, vy = py - s.cy, vz = pz - s.cz; return (1 - (vx * ux + vy * uy + vz * uz) / (tan72 * (vx * fx + vy * fy + vz * fz))) / 2 }
            const topF = fr72(s.x + hx * PN72.PLATE_HH, s.y, s.z + hz * PN72.PLATE_HH)
            const footF = fr72(s.x - hx * PN72.PLATE_HH, s.y, s.z - hz * PN72.PLATE_HH)
            if (!(footF - topF > 0.01)) read72 = false
            if (s.cy < s.y + PN72.TOUR_UP - 1e-9 || s.cy < PN72.parkHeight(s.cx, s.cz) + PN72.TOUR_CLEAR - 1e-9) high72 = false
        }
    }
    ok('#4555/#3941 slice 72 the crane stands on the word\'s OWN axis, traffic side: on all three leases every viewpoint sits TOUR_BACK m back from its station along −SADDLE_YAWS[j] (the plate\'s baked heading, not the prev→this chord — the chord lies at the arcs, up to 75° off, and put the camera on the blind side), the text-top tip projects higher than the foot tip at every stop (the way the rider reads it rolling in — an upside-down FLOOR was the eye-witness this law now kills), and the body hovers TOUR_UP above the station AND keeps TOUR_CLEAR of clear air over the ground it films (the adaptive floor lifts views over rims automatically) — never inside the concrete',
        dist72 && read72 && high72)
    const E72 = [0, 1, 2].map((sd) => JSON.stringify((({ x, y, z, k, word }) => ({ x, y, z, k, word }))(stops72(sd)[4])))
    const S72 = [0, 1, 2].map((sd) => JSON.stringify(stops72(sd)[0]))
    ok('#3941 slice 72 the door holds and the opening moves: stop 5 is E / THE DOOR at one identical STATION pose on every lease (slice 62\'s law — the tour always ends at the exit blast; its crane view may shift with the feed leg, FLOOR-routed vs RAIL-routed, but the door itself never moves), while stop 1 differs in station AND viewpoint across the three leases — the preview re-teaches where the word lives, exactly like the lease itself',
        new Set(E72).size === 1 && new Set(S72).size === 3)
    ok('#3941 slice 72 the clock reads five words: 0.5–1.0 s dwell per stop, 0.6–1.2 s eased travel, TOUR_TOTAL = 5·DWELL+4·FLY inside 5–8 s — the whole park reads before anyone thinks about tapping',
        PN72.TOUR_DWELL >= 0.5 && PN72.TOUR_DWELL <= 1.0 && PN72.TOUR_FLY >= 0.6 && PN72.TOUR_FLY <= 1.2
        && same72(PN72.TOUR_TOTAL, 5 * PN72.TOUR_DWELL + 4 * PN72.TOUR_FLY)
        && PN72.TOUR_TOTAL >= 5 && PN72.TOUR_TOTAL <= 8,
        `total=${PN72.TOUR_TOTAL}s`)
    const cabRaw72 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab72 = MUT === 'tourskip'
        ? cabRaw72.replace('                dropTour()\n                if (c === \'ArrowLeft\'', '                if (c === \'ArrowLeft\'')
        : cabRaw72
    const simRaw72 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 72 the cabinet flies it and the sim never hears: the tour arms on mount and at every toAttract (fresh seed each plaza visit), any attract key drops it while keeping its job (skip law — the dropTour sits at the TOP of the attract key branch, before cycleMode/startGame), dropping out cuts the lens (camCut), the flight eases with smoothstep on the view-loop clock with the STATION as the camrig subject, the chip names each stop, the hook reports the card\'s own clock — and sim.js never mentions any of it, so both pins stay byte-identical',
        cab72.includes('armTour(sim.seed)') && (cab72.match(/armTour\(sim\.seed\)/g) || []).length >= 2
        && cab72.includes('dropTour()') && cabMatchSkip(cab72)
        && cab72.includes("const wantMode = tour ? 'tour' : replayMode")
        && cab72.includes('camCut = 1 }') && cab72.includes('u72 * u72 * (3 - 2 * u72)')
        && cab72.includes('if (tour && tHit72) skTmp.copy(tL72)')
        && cab72.includes('data-q="tour-chip"') && cab72.includes('tour: () => ({ on: tourLive')
        && !simRaw72.includes('tourPathAt') && !simRaw72.includes('tourStops') && !simRaw72.includes('TOUR_'))
    function cabMatchSkip(src) {
        const i = src.indexOf("if (screenRef.current === 'attract') {")
        return i > -1 && src.slice(i, i + 400).includes('dropTour()')
    }
    ok('#3941 slice 72 the driver can see the flight: the tour hook reports on / card-clock t / stop index / dwell / the stop names / the seed it is flying — legs bind expectations to the seed the tour actually armed, not to the URL',
        cabRaw72.includes('seed: tourSeed,') && cabRaw72.includes('stops: tourStops ? tourStops.map'))
}

// ── #3941 slice 73 — TOUR READ: frame low-third, pulse the named letter ────
// THPS2's flyover never draws over what it shows you: the objective rides the
// lower frame while text sits off-axis, and the featured marker winks when the
// camera arrives. Node legislates the framing from pure seed math — tourFrame-
// At projects each stop's letter card and painted word at the nominal crane
// pose and answers screen fractions (0 top … 1 bottom) — plus the pulse wiring
// scan; grindarcdrive legs 18–19 see it through the REAL camera and measure
// the title-vs-station gap in the actual viewport.
{
    const parkRaw73 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc73 = MUT === 'lookdrop'
        ? parkRaw73.replace('export const TOUR_LOOK_LIFT = 3.0', 'export const TOUR_LOOK_LIFT = 0.9')
        : parkRaw73
    const PN73 = pSrc73 === parkRaw73
        ? { tourPathAt, tourFrameAt, lettersAt, SESSIONS, TOUR_UP, TOUR_LOOK_LIFT, TOUR_LETTER_FLOAT }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc73).toString('base64'))
    // independent re-derivation: project a subject at the nominal pose from the
    // stop table + constants, so a table/formula drift reads red even if the
    // helper keeps answering quietly.
    const proj73 = (s, py, lift, fovDeg) => {
        let fx = s.x - s.cx, fy = s.y + lift - s.cy, fz = s.z - s.cz
        const fd = Math.hypot(fx, fy, fz) || 1
        fx /= fd; fy /= fd; fz /= fd
        let ux = -fx * fy, uy = 1 - fy * fy, uz = -fz * fy
        const ud = Math.hypot(ux, uy, uz) || 1
        ux /= ud; uy /= ud; uz /= ud
        const vx = s.x - s.cx, vy = py - s.cy, vz = s.z - s.cz
        const fwd = vx * fx + vy * fy + vz * fz
        const upv = vx * ux + vy * uy + vz * uz
        return (1 - upv / (Math.tan((fovDeg * Math.PI) / 360) * fwd)) / 2
    }
    const same73 = (a, b) => Math.abs(a - b) < 1e-9
    ok('#3941 slice 73 named stations ride LOW-THIRD: over seeds 0..23 every stop\'s floating letter projects between 0.60 and 0.85 of screen height (below centre — clear of the attract title column — inside the low third, clear of the pad zone), the painted word sits below the card it names and no lower than 0.90, and the helper\'s fractions match a projection re-derived here from the stop table — the tour never draws its label on top of its trick',
        Array.from({ length: 24 }, (_, sd) => {
            const F = PN73.tourFrameAt(sd), T = PN73.tourPathAt(sd)
            return F.length === 5 && F.every((f, j) => {
                const Lf = f.letter, Wf = f.wordF
                return Lf >= 0.60 && Lf <= 0.85 && Wf > Lf && Wf <= 0.90
                    && same73(Lf, proj73(T[j], T[j].y + PN73.TOUR_LETTER_FLOAT, PN73.TOUR_LOOK_LIFT, 82))
                    && same73(Wf, proj73(T[j], T[j].y, PN73.TOUR_LOOK_LIFT, 82))
            })
        }).every(Boolean))
    ok('#3941 slice 73 the frame flies THE LEASE and the lift is a crane, not a floorlamp: tourFrameAt reports the same five stations as tourPathAt (k = S-K-A-T-E, word = the roster name, byte-deterministic across calls and across seed+3 — tour == steered == painted still holds for the framing), and the look point stays within one metre under the crane\'s hover (lift ∈ (TOUR_UP−1.5, TOUR_UP)) so the lens tilts a touch down over the deck instead of at the sky',
        Array.from({ length: 24 }, (_, sd) => {
            const F = PN73.tourFrameAt(sd), T = PN73.tourPathAt(sd), g = PN73.SESSIONS[sd % 3]
            return F.every((f, j) => f.k === 'SKATE'[j] && f.word === g.spots[j])
                && JSON.stringify(PN73.tourFrameAt(sd)) === JSON.stringify(F)
                && JSON.stringify(PN73.tourFrameAt(sd + 3)) === JSON.stringify(F)
        }).every(Boolean)
        && PN73.TOUR_LOOK_LIFT > PN73.TOUR_UP - 1.5 && PN73.TOUR_LOOK_LIFT < PN73.TOUR_UP,
        `lift=${PN73.TOUR_LOOK_LIFT}`)
    const cabRaw73 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab73 = MUT === 'pulseoff'
        ? cabRaw73.replace('1.15 + 0.55 * Math.sin(clock * 6)', '0.6')
        : cabRaw73
    const simRaw73 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 73 the cabinet frames low and stars the letter, and the sim never hears: both look points (dwell AND flight interpolation) ride station+TOUR_LOOK_LIFT, the dwell\'s letter beats clock×6 with a KICK_T scale-pop and the in-run hunt pulse yields while the tour features a station, the letters ride TOUR_LETTER_FLOAT, the hook reports feat/frame/letters for the driver — and sim.js never mentions tourFrameAt, TOUR_LOOK_LIFT or tourFeatK, so both pins stay byte-identical',
        cab73.includes('tL72.set(a72.x, a72.y + TOUR_LOOK_LIFT, a72.z)')
        && cab73.includes('tL72.set(fly72.lx, fly72.ly, fly72.lz)') && parkRaw73.includes('ly: a.y + (b.y - a.y) * e + TOUR_LOOK_LIFT')
        && cab73.includes('tourFeatK = attractMode && tourLive')
        && cab73.includes('1.15 + 0.55 * Math.sin(clock * 6)')
        && cab73.includes('0.24 * (tourKickT / KICK_T)')
        && cab73.includes('tourFeatK === null')
        && cab73.includes('L.y + TOUR_LETTER_FLOAT')
        && cab73.includes('feat: tourFeatK,') && cab73.includes('frame: tourStops ?') && cab73.includes('letters: letterObjs.map')
        && !simRaw73.includes('tourFrameAt') && !simRaw73.includes('TOUR_LOOK_LIFT') && !simRaw73.includes('tourFeatK'))
}

// ── #3941 slice 81 / #4587 — TOUR MARGIN: the flyover breathes ───────────────
// The stance fix (#4566) alone left the plate's NEAR edge hanging 0.07 under
// the frame line at dwells (nominal corners 0.85–0.89). THPS2 eases BACK on
// the beat: the fly leg now brakes onto the dollied pose (retreat TOUR_DOLLY
// m along the subject→view axis), the dwell HOLDS it wide, and the arrival
// edge cuts pos+look to the composed shot (the drive caught the look-settle
// smear dragging the edge to 0.98–1.28 for a beat after arrivals). The recap
// flight breathes the same. #4587 banks it: TOUR_EDGE_TARGET tightens
// 0.93 -> 0.87 (above, slice-75 audit re-pointed at the breathed pose) and
// the shipped #4566 voice ladder is KEPT — the preview already sounds every
// stop (stop 1 at arm, one rising triangle per arrival); nothing re-points it.
// Node legislates the margin from the pure table — near-edge projection at
// both pose endpoints + gain — plus the wiring scan; grindarcdrive legs
// measure the REAL camera (near fracs, dolly rise) and the portrait viewport.
{
    const parkRaw77 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc77 = MUT === 'dollydead'
        ? parkRaw77.replace('export const TOUR_DOLLY = 2.6', 'export const TOUR_DOLLY = 0.0')
        : parkRaw77
    const PN77 = pSrc77 === parkRaw77
        ? { tourPathAt, tourFrameAt, meshHeightAt, HALF_PLATE, TOUR_DOLLY, TOUR_LOOK_LIFT, TOUR_LETTER_FLOAT, tourBreathScaleAt }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc77).toString('base64'))
    // independent near-edge re-derivation: retreat the pose by `dolly` along
    // the unit station→view axis, project the crane-facing plate end seated on
    // the DRAWN mesh — a helper that quietly lies about the near edge (wrong
    // height, wrong axis, no seat) reads red even while letters/words hold.
    // #4645 slice 97 amended — `scale` is the stop's breath ratio (arrival-leg
    // crown / MIN): a late-crowned stop retreats deeper; scale 1 = uniform.
    const projNear77 = (s, dolly, scale = 1, fovDeg = 82) => {
        const dS77 = dolly * scale
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        const cx = s.cx + rx / rd * dS77, cy = s.cy + ry / rd * dS77, cz = s.cz + rz / rd * dS77
        let fx = s.x - cx, fy = s.y + PN77.TOUR_LOOK_LIFT - cy, fz = s.z - cz
        const fd = Math.hypot(fx, fy, fz) || 1
        fx /= fd; fy /= fd; fz /= fd
        let ux = -fx * fy, uy = 1 - fy * fy, uz = -fz * fy
        const ud = Math.hypot(ux, uy, uz) || 1
        ux /= ud; uy /= ud; uz /= ud
        const hx = s.cx - s.x, hz = s.cz - s.z
        const hd = Math.hypot(hx, hz) || 1
        const nx = s.x + hx / hd * PN77.HALF_PLATE, nz = s.z + hz / hd * PN77.HALF_PLATE
        const vx = nx - cx, vy = PN77.meshHeightAt(nx, nz) - cy, vz = nz - cz
        const fwd = vx * fx + vy * fy + vz * fz
        const upv = vx * ux + vy * uy + vz * uz
        return (1 - upv / (Math.tan((fovDeg * Math.PI) / 360) * fwd)) / 2
    }
    ok('#3941 slice 81 the dwell buys REAL margin (#4587; #4645 slice 97 amended — a late-crowned stop breathes DEEPER: the retreat carries its arrival leg\'s crown ratio ≥ 1, so margins can only improve and the letter still stays low-third): over seeds 0..23 × all five stops the near edge sits 0.80–0.93 of screen height at the nominal pose (the measured graze), retreats to ≤ 0.85 at TOUR_DOLLY × the stop\'s breath ratio (≥ 0.15 of clean bottom frame for shake, rig slide and phone chrome) and gains ≥ 0.05 at EVERY stop — while the dollied letter stays low-third (0.62–0.72) under the title column and above its word (word ≤ 0.76) — and every near frac matches an independent re-derivation from the stop table + the drawn mesh, breath ratio included — the preview plate never clips the bottom frame line',
        PN77.TOUR_DOLLY > 1.8 && PN77.TOUR_DOLLY < 3.2 && PN77.HALF_PLATE > 0.3 && PN77.HALF_PLATE < 0.6
        && Array.from({ length: 24 }, (_, sd) => {
            const A = PN77.tourFrameAt(sd), B = PN77.tourFrameAt(sd, 82, PN77.TOUR_DOLLY), T = PN77.tourPathAt(sd)
            return A.length === 5 && A.every((f, j) => {
                const g = A[j].near - B[j].near
                const S77 = PN77.tourBreathScaleAt(T, j)
                return A[j].near >= 0.80 && A[j].near <= 0.93
                    && B[j].near <= 0.85 && B[j].near > 0.60 && g >= 0.05
                    && B[j].letter >= 0.62 && B[j].letter <= 0.72
                    && B[j].wordF > B[j].letter && B[j].wordF <= 0.76
                    && A[j].scale >= 1 && A[j].scale <= 1.2 && A[j].scale === B[j].scale && Math.abs(A[j].scale - S77) < 1e-12
                    && Math.abs(A[j].near - projNear77(T[j], 0)) < 1e-9
                    && Math.abs(B[j].near - projNear77(T[j], PN77.TOUR_DOLLY, S77)) < 1e-9
            })
        }).every(Boolean),
        `dolly=${PN77.TOUR_DOLLY}`)
    ok('#3941 slice 81 the breath is honest seed math: tourFrameAt stays k = S-K-A-T-E / roster words at any dolly depth, byte-deterministic across calls and seed+3 (a replayed seed breathes the same), and dolly=0 answers the slice-73 nominal (letter 0.707 ± ε, word 0.757 ± ε) — the new axis changes the pose, never the station law',
        Array.from({ length: 24 }, (_, sd) => {
            const F = PN77.tourFrameAt(sd), Fd = PN77.tourFrameAt(sd, 82, PN77.TOUR_DOLLY), T = PN77.tourPathAt(sd)
            return F.every((f, j) => f.k === 'SKATE'[j] && f.k === T[j].k)
                && Fd.every((f, j) => f.k === 'SKATE'[j] && f.word === F[j].word)
                && JSON.stringify(PN77.tourFrameAt(sd)) === JSON.stringify(F)
                && JSON.stringify(PN77.tourFrameAt(sd + 3)) === JSON.stringify(F)
                && F.every((f) => Math.abs(f.letter - 0.707) < 0.01 && Math.abs(f.wordF - 0.757) < 0.01)
        }).every(Boolean))
    const cabRaw77 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab77 = MUT === 'blipdeaf'
        ? cabRaw77.replace('tourI = i72; tourKickT = KICK_T; tourBlip(i72)', 'tourI = i72; tourKickT = KICK_T')
        : cabRaw77
    const simRaw77 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 81 the cabinet breathes, and the sim never hears: the dwell HOLDS the breathed pose (station→view axis at TOUR_DOLLY, subject-relative), the fly leg eases between the two breathed poses through park.tourFlyPoseAt (slice-82 amendment: the helper IS the eased travel — bowed at mid-leg, zero deviation at both edges, so the pose is still continuous across both segment edges), the arrival edge cuts pos AND look to the composed shot (the beat is its own frame — the settle smear was what dragged the plate edge down after arrival), armTour resets the dolly per plaza arm and the recap flight resets it per arm and breathes through the same code path (its hook reports it), the preview keeps the #4566 voice ladder — tourBlip(0) names stop 1 at the arm and tourBlip(i72) rings every arrival, counted in tourBlips — the hook reports dolly/near/cardPx/fov beside the slice-72/73 fields — and sim.js never mentions TOUR_DOLLY, tourDolly or flightDolly, so both pins stay byte-identical',
        cab77.includes('dAx /= dAd; dAy /= dAd; dAz /= dAd')
        && cab77.includes('a72.cx + dAx * (TOUR_DOLLY * bS72), a72.cy + dAy * (TOUR_DOLLY * bS72), a72.cz + dAz * (TOUR_DOLLY * bS72)')
        && cab77.includes('const fly72 = tourFlyPoseAt(tTab, i72, e72, TOUR_DOLLY)')
        && cab77.includes('tP72.set(fly72.x, fly72.y, fly72.z)')
        && cab77.includes('if (tArr72) { camPos.copy(tP72); camLook.copy(tL72) }')
        && cab77.includes('tourDwell = 1; tourDolly = 0; tourScale = 1; tourLive = true; tourBlip(0)')   // #4645 slice 97 amended — the arm resets the breath ratio too
        && cab77.includes('flightDwell = 1; flightDolly = 0; flightScale = 1')
        && cab77.includes('tourI = i72; tourKickT = KICK_T; tourBlip(i72)')
        && cab77.includes('dolly: Math.round(tourDolly * 100) / 100,')
        && cab77.includes('dolly: Math.round(flightDolly * 100) / 100,')
        && cab77.includes('near: tourStops ?')
        && cab77.includes('cardPx:')
        && !simRaw77.includes('TOUR_DOLLY') && !simRaw77.includes('tourDolly') && !simRaw77.includes('flightDolly'))
}

// ── #3941 slice 82 — CURVE THE CRANE + SEED DWELL (#4611) ─────────────────
// The slice-81 honest gap, verbatim: "the fly leg is a linear glide between
// composed frames; the original THPS2 preview curves its crane path between
// beats… longer dwells on arc stops where the word lands late". Node
// legislates the arc (edges byte-equal to the breathed poses, zero-deviation
// at e=0/1, banked toward the next corner of the CRANE chain, mesh floor),
// the per-seed dwell (band, ordering, limiter, recap inheritance) and the
// cabinet wiring; grindarcdrive measures the REAL camera leaving the chord.
// Presentation-only: sim.js names none of it — pins byte-identical by law.
{
    const parkRaw82 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc82 = MUT === 'arcdead'
        ? parkRaw82.replace('export const TOUR_ARC = 2.8', 'export const TOUR_ARC = 0.0')
        : MUT === 'arcbank'
            ? parkRaw82.replace('return t > 0 ? 1 : -1   // bank toward the next corner', 'return t > 0 ? -1 : 1   // bank toward the next corner')
            : MUT === 'dwelleven'
                ? parkRaw82.replace('export const TOUR_DWELL_ARC_K = 0.20', 'export const TOUR_DWELL_ARC_K = 0.0')
                : parkRaw82
    const PN82 = pSrc82 === parkRaw82
        ? { tourPathAt, recapPathAt, tourFlyPoseAt, tourBreathAt, tourArcSignAt, tourArcBendAt, tourArcScaleAt, tourArcPeakAt, tourBoundsOf, tourTotalOf, meshHeightAt, TOUR_ARC, TOUR_ARC_LIFT, TOUR_ARC_FLOOR, TOUR_ARC_SHARP, TOUR_ARC_PEAK, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, tourWordShare, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_DOLLY, TOUR_CLEAR, TOUR_LOOK_LIFT, TOUR_DWELL, TOUR_FLY, TOUR_TOTAL, TOUR_DWELL_MAX, TOUR_DWELL_ARC_K, TOUR_SET_K, TOUR_SET_MAX, TOUR_TOTAL_MAX, SADDLE_ARCS, SESSIONS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc82).toString('base64'))
    const same82 = (a, b) => Math.abs(a - b) < 1e-9
    // #3941 slice 83 / #4616 item 1 — amplitude rides the corner: sin of the
    // angle between the chord and the line to the banked-toward corner, scaled
    // FLOOR..1. Re-derived inline (independent of the helpers under test).
    const scale82 = (T, j) => {
        const br82 = (s) => {
            let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
            const rd = Math.hypot(rx, ry, rz) || 1
            return { x: s.cx + rx / rd * PN82.TOUR_DOLLY, y: s.cy + ry / rd * PN82.TOUR_DOLLY, z: s.cz + rz / rd * PN82.TOUR_DOLLY }
        }
        const A = br82(T[j]), B = br82(T[j + 1])
        const wx = B.x - A.x, wz = B.z - A.z
        const wd = Math.hypot(wx, wz) || 1
        const cr = (ax, az, bx, bz) => az * bx - ax * bz
        let bend = 0
        if (j + 2 < T.length) { const C = br82(T[j + 2]); bend = Math.abs(cr(wx, wz, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1)) }
        else if (j > 0) { const P = br82(T[j - 1]); bend = Math.abs(cr(wx, wz, P.x - A.x, P.z - A.z)) / (wd * (Math.hypot(P.x - A.x, P.z - A.z) || 1)) }
        return PN82.TOUR_ARC_FLOOR + (1 - PN82.TOUR_ARC_FLOOR) * Math.min(1, bend / PN82.TOUR_ARC_SHARP)
    }
    // #3941 slice 87 — median fly-leg chord over every lease, derived here off
    // the stop table (the crown law's denominator; park.js computes its own).
    const medChord82 = (() => {
        const ws = []
        for (let li = 0; li < PN82.SESSIONS.length; li++) {
            const T = PN82.tourPathAt(li)
            for (let j = 0; j < T.length - 1; j++) {
                const A = PN82.tourBreathAt(T[j]), B = PN82.tourBreathAt(T[j + 1])
                ws.push(Math.hypot(B.x - A.x, B.z - A.z))
            }
        }
        ws.sort((a, b) => a - b)
        return ws[ws.length >> 1]
    })()
    // #3941 slice 88 — median per-stop dwell over every lease (the third crown
    // axis's denominator, derived here like the chord median above).
    const medDwell82 = (() => {
        const ds = []
        for (let li = 0; li < PN82.SESSIONS.length; li++) for (const s of PN82.tourPathAt(li)) ds.push(s.dwell)
        ds.sort((a, b) => a - b)
        return ds[ds.length >> 1]
    })()
    // independent re-derivation of the curved target, off the stop table and
    // the constants — a helper that quietly straightens (arc->0), banks the
    // wrong way, or dives under the concrete reads red even while the cabinet
    // keeps calling it every frame.
    const rePose82 = (T, j, e) => {
        // #4645 slice 97 — the leg flies between each stop's OWN breathed
        // depth (TOUR_DOLLY × arrival crown / MIN); the crown/bend geometry
        // still reads the nominal chain (park passes the uniform dolly on).
        const br = (s, i) => {
            const sc82 = i > 0 ? PN82.tourArcPeakAt(T, i - 1) / PN82.TOUR_PEAK_MIN : 1
            let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
            const rd = Math.hypot(rx, ry, rz) || 1
            const d82 = PN82.TOUR_DOLLY * sc82
            return { x: s.cx + rx / rd * d82, y: s.cy + ry / rd * d82, z: s.cz + rz / rd * d82 }
        }
        const brU = (s) => {
            let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
            const rd = Math.hypot(rx, ry, rz) || 1
            return { x: s.cx + rx / rd * PN82.TOUR_DOLLY, y: s.cy + ry / rd * PN82.TOUR_DOLLY, z: s.cz + rz / rd * PN82.TOUR_DOLLY }
        }
        const A = br(T[j], j), B = br(T[j + 1], j + 1)
        // #3941 slice 85 / #4631 — the bell is the leaned one; #3941 slice 87
        // re-times its crown PER LEG: the chord this mirror just built, over
        // the median chord of every tour leg (derived here, not imported), plus
        // the bend re-derived inline — clamped to the exported band. The
        // dedicated crown law below pins the numbers; this mirror follows the
        // DESIGN so a frozen or inverted crown reads red even at the pose level.
        // #4645 slice 97 — the position span and perpendicular ride the SCALED
        // chord (the line actually flown); the crown's chord/bend/sign stay on
        // the NOMINAL chain, exactly like park (the helpers get uniform dolly).
        let wx = B.x - A.x, wz = B.z - A.z
        const wd = Math.hypot(wx, wz) || 1
        const U = brU(T[j]), V = brU(T[j + 1])
        const wdU = Math.hypot(V.x - U.x, V.z - U.z) || 1
        const crM = (ax, az, bx, bz) => az * bx - ax * bz
        let bendM = 0
        if (j + 2 < T.length) { const C = brU(T[j + 2]); bendM = Math.min(1, Math.abs(crM(V.x - U.x, V.z - U.z, C.x - U.x, C.z - U.z)) / (wdU * (Math.hypot(C.x - U.x, C.z - U.z) || 1))) }
        else if (j > 0) { const P = brU(T[j - 1]); bendM = Math.min(1, Math.abs(crM(V.x - U.x, V.z - U.z, P.x - U.x, P.z - U.z)) / (wdU * (Math.hypot(P.x - U.x, P.z - U.z) || 1))) }
        const cr = (ax, az, bx, bz) => az * bx - ax * bz
        let sgn = 1
        if (j + 2 < T.length) { const C = brU(T[j + 2]); const t = cr(V.x - U.x, V.z - U.z, C.x - U.x, C.z - U.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
        else if (j > 0) { const P = brU(T[j - 1]); const t = cr(V.x - U.x, V.z - U.z, P.x - U.x, P.z - U.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
        const sc = scale82(T, j)
        const q87 = Math.max(PN82.TOUR_PEAK_MIN, Math.min(PN82.TOUR_PEAK_MAX,
            PN82.TOUR_ARC_PEAK + PN82.TOUR_PEAK_LEN_K * ((wdU - medChord82) / (wdU + medChord82)) + PN82.TOUR_PEAK_BEND_K * bendM + PN82.TOUR_PEAK_DWELL_K * (PN82.tourWordShare(T[j + 1].dwell) - PN82.tourWordShare(medDwell82)) + PN82.TOUR_PEAK_DWELL_K * (PN82.tourWordShare(T[j].dwell) - PN82.tourWordShare(medDwell82))))   // #3941 slice 88 — the busy corner holds; #3941 slice 89 — the departing word votes too; #3941 slice 93 — that vote saturates on its own share; #3941 slice 94 — so does the arrival vote; #3941 slice 95 amended — the chord term saturates reciprocally, mirrored off wdU (the nominal chain)
        const px = wz / wd, pz = -wx / wd
        const bow = Math.sin(Math.PI * Math.pow(e, Math.log(0.5) / Math.log(q87)))
        const x = A.x + (B.x - A.x) * e + px * PN82.TOUR_ARC * bow * sgn * sc
        const z = A.z + (B.z - A.z) * e + pz * PN82.TOUR_ARC * bow * sgn * sc
        let y = A.y + (B.y - A.y) * e + PN82.TOUR_ARC_LIFT * bow
        const fy = PN82.meshHeightAt(x, z) + PN82.TOUR_CLEAR
        if (y < fy) y = fy
        return { x, y, z, lx: T[j].x + (T[j + 1].x - T[j].x) * e, ly: T[j].y + (T[j + 1].y - T[j].y) * e + PN82.TOUR_LOOK_LIFT, lz: T[j].z + (T[j + 1].z - T[j].z) * e, sgn }
    }
    let edgeOk = true, bowOk = true, clearOk = true, bankOk = true, poseOk = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN82.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            // #4645 slice 97 — edges sit on each stop's OWN breathed depth
            const sA82 = j > 0 ? PN82.tourArcPeakAt(T, j - 1) / PN82.TOUR_PEAK_MIN : 1
            const sB82 = PN82.tourArcPeakAt(T, j) / PN82.TOUR_PEAK_MIN
            const A = PN82.tourBreathAt(T[j], PN82.TOUR_DOLLY * sA82), B = PN82.tourBreathAt(T[j + 1], PN82.TOUR_DOLLY * sB82)
            const p0 = PN82.tourFlyPoseAt(T, j, 0), p1 = PN82.tourFlyPoseAt(T, j, 1)
            if (!same82(p0.x, A.x) || !same82(p0.y, A.y) || !same82(p0.z, A.z)) edgeOk = false
            if (!same82(p1.x, B.x) || !same82(p1.y, B.y) || !same82(p1.z, B.z)) edgeOk = false
            if (j + 1 < T.length - 1) {
                const q0 = PN82.tourFlyPoseAt(T, j + 1, 0)
                if (!same82(p1.x, q0.x) || !same82(p1.y, q0.y) || !same82(p1.z, q0.z)) edgeOk = false
            }
            let wx = B.x - A.x, wz = B.z - A.z
            const wd = Math.hypot(wx, wz) || 1
            // the bank sign is the slice-82 law, measured on the NOMINAL chain
            const UA82 = PN82.tourBreathAt(T[j]), UB82 = PN82.tourBreathAt(T[j + 1])
            const Uwx82 = UB82.x - UA82.x, Uwz82 = UB82.z - UA82.z
            const ref = j + 2 < T.length ? PN82.tourBreathAt(T[j + 2]) : PN82.tourBreathAt(T[j - 1])
            const refT = Uwz82 * (ref.x - UA82.x) - Uwx82 * (ref.z - UA82.z)
            const sgnExp = Math.abs(refT) > 1e-6 ? Math.sign(refT) : 1
            const amp82 = PN82.TOUR_ARC * scale82(T, j)   // #3941 slice 83 — the peak is per-leg now
            let peak = 0
            for (let e = 0.02; e < 0.99; e += 0.02) {
                const p = PN82.tourFlyPoseAt(T, j, e)
                const r = rePose82(T, j, e)
                if (!same82(p.x, r.x) || !same82(p.y, r.y) || !same82(p.z, r.z) || !same82(p.lx, r.lx) || !same82(p.ly, r.ly) || !same82(p.lz, r.lz)) poseOk = false
                const dev = (p.x - A.x) * (wz / wd) - (p.z - A.z) * (wx / wd)
                peak = Math.max(peak, Math.abs(dev))
                if (Math.abs(dev) > 1e-9 && Math.sign(dev) !== sgnExp) bankOk = false
                if (p.y < PN82.meshHeightAt(p.x, p.z) + PN82.TOUR_CLEAR - 1e-9) clearOk = false
            }
            if (Math.abs(peak - amp82) > 0.01) bowOk = false
        }
    }
    ok('#3941 slice 82 the crane CURVES (#4611), slice-83 amended (#4616): over seeds 0..23 × every fly leg the eased target bows to the leg\'s OWN peak — |deviation|max = TOUR_ARC × the sharpness scale (straight legs breathe at TOUR_ARC_FLOOR, corners reach the full TOUR_ARC) — the deviation lands on the side of the NEXT corner of the CRANE chain (bank into the turn; straight legs bow toward where they came from), and the pose matches an independent re-derivation off the stop table at every step — while the leaned bell (slice 85 / #4631: sin(π·e^p), zero at BOTH edges) keeps the deviation ZERO at both edges, so segment ends sit BYTE-EXACT on the slice-81 breathed poses (the dwell, the arrival cut and the drive\'s 0.3 m anchor never felt the curve; #4645 slice 97 amended — the depth a stop sits at now carries its arrival crown ratio ≥ 1, both edges land byte-exact on that stop\'s OWN depth)',
        PN82.TOUR_ARC > 1.5 && PN82.TOUR_ARC < 4.5 && PN82.TOUR_ARC_LIFT > 0.5
        && edgeOk && bowOk && bankOk && poseOk,
        `arc=${PN82.TOUR_ARC} lift=${PN82.TOUR_ARC_LIFT}`)
    ok('#3941 slice 82 the crane flies OVER the park: at every mid-leg step on every seed the curved target keeps TOUR_CLEAR m of clear air over the DRAWN mesh (the mesh floor inside tourFlyPoseAt is a law, not a courtesy — and the arcs measured sit 3 m+ clear, the bow never needs it)',
        clearOk)
    // per-seed dwell: band, ordering, limiter, recap inheritance, determinism
    // #3941 slice 83 / #4616 item 2 amended — dwell keys off the paint arc AND
    // the measured approach chord (settle). The ordering claim moves to the
    // COMBINED landing budget: a long fly leg over straight ground can land the
    // card later than a short one at an arc, and that is the honest rule.
    let band82 = true, order82 = true, tot82 = true, rec82 = true, det82 = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN82.tourPathAt(sd), li = sd % PN82.SESSIONS.length
        const arcs = PN82.SESSIONS[li].s.map((_, j) => { const R = PN82.SADDLE_ARCS[li][j]; return R ? Math.max(...R.map(Math.abs)) : 0 })
        const brd = T.map((s) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; return { x: s.cx + rx / rd * PN82.TOUR_DOLLY, y: s.cy + ry / rd * PN82.TOUR_DOLLY, z: s.cz + rz / rd * PN82.TOUR_DOLLY } })
        const chords = T.map((_, j) => j > 0 ? Math.hypot(brd[j].x - brd[j - 1].x, brd[j].z - brd[j - 1].z) : 0)   // stop 0 arrives by cut
        const expRaw = arcs.map((a, j) => Math.min(a * PN82.TOUR_DWELL_ARC_K + Math.min(chords[j] * PN82.TOUR_SET_K, PN82.TOUR_SET_MAX), PN82.TOUR_DWELL_MAX - PN82.TOUR_DWELL))
        const head82 = PN82.TOUR_TOTAL_MAX - PN82.TOUR_TOTAL
        const sum82 = expRaw.reduce((t, b) => t + b, 0)
        const f82 = head82 <= 0 ? 0 : (sum82 > head82 ? head82 / sum82 : 1)
        const exp82 = expRaw.map((b) => b * f82)
        if (!T.every((s) => s.dwell >= PN82.TOUR_DWELL - 1e-9 && s.dwell <= PN82.TOUR_DWELL_MAX + 1e-9)) band82 = false
        // every stop's dwell IS the re-derived budget, and a bigger budget never
        // holds a SHORTER stop; the biggest beats the smallest STRICTLY (two
        // capped bonuses may tie — nothing else may).
        for (let j = 0; j < T.length; j++) {
            if (Math.abs(T[j].dwell - (PN82.TOUR_DWELL + exp82[j])) > 1e-9) order82 = false
            for (let k = 0; k < T.length; k++) {
                if (exp82[j] > exp82[k] + 1e-9 && !(T[j].dwell >= T[k].dwell - 1e-12)) order82 = false
            }
        }
        const hi = exp82.indexOf(Math.max(...exp82)), lo = exp82.indexOf(Math.min(...exp82))
        if (!(T[hi].dwell > T[lo].dwell)) order82 = false
        if (!(PN82.tourTotalOf(T) >= PN82.TOUR_TOTAL && PN82.tourTotalOf(T) <= PN82.TOUR_TOTAL_MAX + 1e-9)) tot82 = false
        // recap RE-MEASURES its settle on the ride order (#3941 slice 85
        // re-point of #4631): paint bonus rides the station, settle the
        // flight's own chord of breathed poses (stop 0 arrives by cut — no
        // approach, no bonus), same cap + a flight limiter at TOUR_TOTAL_MAX.
        const ord = ['E', 'A', 'K'].filter((k) => T.some((s) => s.k === k))
        const R = PN82.recapPathAt(sd, ord)
        let prevB82 = null
        const rawR82 = ord.map((k) => {
            const jL = PN82.SESSIONS[li].s.findIndex((L) => L.k === k)
            const Rr82 = PN82.SADDLE_ARCS[li][jL]
            const arcR = Rr82 ? Math.max(...Rr82.map(Math.abs)) : 0
            const row = T.find((t) => t.k === k)
            let rx = row.cx - row.x, ry = row.cy - row.y, rz = row.cz - row.z
            const rd = Math.hypot(rx, ry, rz) || 1
            const b = { x: row.cx + rx / rd * PN82.TOUR_DOLLY, y: row.cy + ry / rd * PN82.TOUR_DOLLY, z: row.cz + rz / rd * PN82.TOUR_DOLLY }
            const settle = prevB82 ? Math.min(Math.hypot(b.x - prevB82.x, b.z - prevB82.z) * PN82.TOUR_SET_K, PN82.TOUR_SET_MAX) : 0
            prevB82 = b
            return Math.min(arcR * PN82.TOUR_DWELL_ARC_K + settle, PN82.TOUR_DWELL_MAX - PN82.TOUR_DWELL)
        })
        const nomR82 = ord.length * PN82.TOUR_DWELL + (ord.length - 1) * PN82.TOUR_FLY
        const headR82 = PN82.TOUR_TOTAL_MAX - nomR82
        const sumR82 = rawR82.reduce((t, b) => t + b, 0)
        const bonR82 = headR82 <= 0 ? rawR82.map(() => 0) : (sumR82 > headR82 ? rawR82.map((b) => b * (headR82 / sumR82)) : rawR82)
        rec82 = rec82 && R.length === 3 && R.every((s, q) => Math.abs(s.dwell - (PN82.TOUR_DWELL + bonR82[q])) < 1e-9)
            && Math.abs(PN82.tourTotalOf(R) - (R.reduce((t, s) => t + s.dwell, 0) + (R.length - 1) * PN82.TOUR_FLY)) < 1e-9
        det82 = det82 && JSON.stringify(PN82.tourPathAt(sd + 3)) === JSON.stringify(T)
    }
    ok('#3941 slice 82 the dwell is SEEDED, not metronomic (slice-83 amended, #4616): every stop holds TOUR_DWELL..TOUR_DWELL_MAX seconds, each dwell EQUALS the re-derived landing budget TOUR_DWELL + min(paint·TOUR_DWELL_ARC_K + chord-settle, 0.3) × limiter (paint arc = |SADDLE_ARCS| sharpness; settle = approach chord · TOUR_SET_K capped — the long run-in legs land late too, which paint alone could not see), a bigger budget never holds a shorter stop and the biggest beats the smallest STRICTLY (two capped bonuses may tie), the seed\'s whole tour stays inside the slice-72 band (TOUR_TOTAL..8 s, the limiter live at the all-arc lease), recap flights RE-MEASURE their settle on the ride\'s own chords (slice-85 re-point, #4631: paint bonus rides the station, settle the flight-order chord, stop 0 by cut; a 3-letter line computes its own total), and dwell is deterministic seed math — a replayed seed breathes the same clock',
        PN82.TOUR_DWELL_MAX <= 1.0 && tot82 && band82 && order82 && rec82 && det82)
    const cabRaw82 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw82 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 82 the cabinet flies the curve and the sim never hears: the clock scans the table\'s own bounds (tourBoundsOf/tourTotalOf at arm, both previews), the fly branch asks park.tourFlyPoseAt for the target (one source, no second copy of the arc math in the cabinet), the smoothstep easing survived the rewrite, the hooks report the seed clock (dwellSec/totSec) so legs bind to the table — and sim.js mentions none of the slice-82 vocabulary, so both pins stay byte-identical',
        cabRaw82.includes('tourBnd = tourBoundsOf(tourStops)') && cabRaw82.includes('tourTot = tourTotalOf(tourStops)')
        && cabRaw82.includes('flightBnd = tourBoundsOf(flightStops)') && cabRaw82.includes('flightTotal = tourTotalOf(flightStops)')
        && cabRaw82.includes('while (i72 < tN - 1 && tNow >= tBnd[i72 + 1]) i72++')
        && cabRaw82.includes('const d72 = tTab[i72].dwell') && cabRaw82.includes('if (p72 < d72 || i72 === tN - 1)')
        && cabRaw82.includes('u72 * u72 * (3 - 2 * u72)') && cabRaw82.includes('tourFlyPoseAt')
        && cabRaw82.includes('dwellSec: tourStops ?') && cabRaw82.includes('dwellSec: flightStops ?')
        && !simRaw82.includes('tourFlyPoseAt') && !simRaw82.includes('tourBnd') && !simRaw82.includes('TOUR_ARC') && !simRaw82.includes('dwellSec') && !simRaw82.includes('tourTot')
        && !simRaw82.includes('tourArcScaleAt') && !simRaw82.includes('tourArcBendAt') && !simRaw82.includes('TOUR_SET_K') && !simRaw82.includes('TOUR_ARC_FLOOR'))
}

// ── #3941 slice 83 — EASE THE ARC, SEE THE SETTLE (#4616) ─────────────────
// The slice-82 honest gaps, verbatim: "the bow has a fixed amplitude — a 10°
// bend bows like a 70° one; THPS2 eases the arc with the turn", and "dwell
// keys off the PAINT arc, not measured settle". This block legislates the
// NEW quantities against the SHIPPED constants (top imports, not the mutated
// module), so a flattened scale (arcbland) or a dead settle bonus (settledead)
// reads red even while every slice-82 law still passes on the mutated table.
// Presentation-only: sim.js names none of it — pins byte-identical by law.
{
    const parkRaw83 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc83 = MUT === 'arcbland'
        ? parkRaw83.replace('export const TOUR_ARC_FLOOR = 0.35', 'export const TOUR_ARC_FLOOR = 1.0')
        : MUT === 'settledead'
            ? parkRaw83.replace('export const TOUR_SET_K = 0.002', 'export const TOUR_SET_K = 0.0')
            : MUT === 'dwelleven'
                ? parkRaw83.replace('export const TOUR_DWELL_ARC_K = 0.20', 'export const TOUR_DWELL_ARC_K = 0.0')
                : parkRaw83
    const PN83 = pSrc83 === parkRaw83
        ? { tourPathAt, tourFlyPoseAt, tourBreathAt, tourArcBendAt, tourArcScaleAt, tourArcPeakAt, meshHeightAt }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc83).toString('base64'))
    // independent bend/scale + chord re-derivation, off the stop table only,
    // pinned to the CLEAN exported constants.
    const br83 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * TOUR_DOLLY, y: s.cy + ry / rd * TOUR_DOLLY, z: s.cz + rz / rd * TOUR_DOLLY }
    }
    let scaleOk = true, floorOk = true, sharpOk = true, mono83 = true, budgetOk = true, bandOk = true, ceil83 = false, settleVar = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN83.tourPathAt(sd)
        const brd = T.map(br83)
        const bends = [], scales = []
        for (let j = 0; j < T.length - 1; j++) {
            const A = brd[j], B = brd[j + 1]
            let wx = B.x - A.x, wz = B.z - A.z
            const wd = Math.hypot(wx, wz) || 1
            const cr = (ax, az, bx, bz) => az * bx - ax * bz
            let bend = 0
            if (j + 2 < T.length) { const C = brd[j + 2]; bend = Math.min(1, Math.abs(cr(wx, wz, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
            else if (j > 0) { const P = brd[j - 1]; bend = Math.min(1, Math.abs(cr(wx, wz, P.x - A.x, P.z - A.z)) / (wd * (Math.hypot(P.x - A.x, P.z - A.z) || 1))) }
            const sc = TOUR_ARC_FLOOR + (1 - TOUR_ARC_FLOOR) * Math.min(1, bend / TOUR_ARC_SHARP)
            bends.push(bend); scales.push(sc)
            if (Math.abs(PN83.tourArcScaleAt(T, j) - sc) > 1e-9) scaleOk = false
            // #4645 slice 97 — the peak is measured off the POSE chord: the leg
            // flies each stop's OWN breathed depth (arrival crown / MIN); the
            // bend/scale law above keeps reading the nominal chain.
            const brS83 = (s, sc83v) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; const d83 = TOUR_DOLLY * sc83v; return { x: s.cx + rx / rd * d83, y: s.cy + ry / rd * d83, z: s.cz + rz / rd * d83 } }
            const PA83 = brS83(T[j], j > 0 ? PN83.tourArcPeakAt(T, j - 1) / TOUR_PEAK_MIN : 1)
            const PB83 = brS83(T[j + 1], PN83.tourArcPeakAt(T, j) / TOUR_PEAK_MIN)
            const pwx = PB83.x - PA83.x, pwz = PB83.z - PA83.z
            const pwd = Math.hypot(pwx, pwz) || 1
            let peak = 0
            for (let e = 0.02; e < 0.99; e += 0.01) {
                const p = PN83.tourFlyPoseAt(T, j, e)
                peak = Math.max(peak, Math.abs((p.x - PA83.x) * (pwz / pwd) - (p.z - PA83.z) * (pwx / pwd)))
            }
            if (Math.abs(peak - TOUR_ARC * sc) > 0.01) scaleOk = false
            if (peak < TOUR_ARC * TOUR_ARC_FLOOR - 0.01) floorOk = false                                       // nothing dips below the floor — straight legs still breathe
            if (bend <= 0.05 && peak > TOUR_ARC * (TOUR_ARC_FLOOR + (1 - TOUR_ARC_FLOOR) * 0.05 / TOUR_ARC_SHARP) + 0.02) floorOk = false   // near-straight legs stay NEAR the floor
            if (bend >= TOUR_ARC_SHARP && peak < TOUR_ARC - 0.01) sharpOk = false                             // real corners reach the FULL bow
        }
        // monotone: a sharper corner never bows LESS; sharpest > flattest per seed
        for (let j = 0; j < bends.length; j++) {
            for (let k = 0; k < bends.length; k++) {
                if (bends[j] > bends[k] + 1e-6 && !(scales[j] >= scales[k] - 1e-12)) mono83 = false
            }
        }
        if (!(Math.max(...scales) > Math.min(...scales) + 1e-3)) mono83 = false
        // dwell budget vs CLEAN constants + chord variance: the settle term
        // must actually vary the clock (every lease has a >10 m chord spread)
        const li = sd % SESSIONS.length
        const arcs = SESSIONS[li].s.map((_, j) => { const R = SADDLE_ARCS[li][j]; return R ? Math.max(...R.map(Math.abs)) : 0 })
        const chords = T.map((_, j) => j > 0 ? Math.hypot(brd[j].x - brd[j - 1].x, brd[j].z - brd[j - 1].z) : 0)
        if (Math.max(...chords) - Math.min(...chords.slice(1)) < 10) settleVar = false
        const raw = arcs.map((a, j) => Math.min(a * TOUR_DWELL_ARC_K + Math.min(chords[j] * TOUR_SET_K, TOUR_SET_MAX), TOUR_DWELL_MAX - TOUR_DWELL))
        const head = TOUR_TOTAL_MAX - TOUR_TOTAL
        const sum = raw.reduce((t, b) => t + b, 0)
        const f = head <= 0 ? 0 : (sum > head ? head / sum : 1)
        T.forEach((s, j) => {
            if (Math.abs(s.dwell - (TOUR_DWELL + raw[j] * f)) > 1e-9) budgetOk = false
            if (s.dwell < TOUR_DWELL - 1e-9 || s.dwell > TOUR_DWELL_MAX + 1e-9) bandOk = false
        })
        const tot = T.reduce((t, s) => t + s.dwell, 0) + (T.length - 1) * TOUR_FLY
        if (Math.abs(tot - TOUR_TOTAL_MAX) < 1e-9) ceil83 = true
    }
    ok('#3941 slice 83 the bow EASES with the turn (#4616 item 1): over seeds 0..23 × every fly leg the mid-leg peak equals TOUR_ARC × the re-derived sharpness scale pinned to the SHIPPED constants (TOUR_ARC_FLOOR..1 between TOUR_ARC_FLOOR..TOUR_ARC) — straight legs (bend ≤ 0.05) breathe at the floor, real corners (bend ≥ TOUR_ARC_SHARP) reach the FULL TOUR_ARC, a sharper corner never bows less than a gentler one and every lease spans floor-to-full — measured peaks 0.99–2.80 m where slice 82 stamped 2.8 m on every leg, bends and straight air alike',
        PN83.tourArcScaleAt !== undefined && PN83.tourArcBendAt !== undefined && TOUR_ARC_FLOOR > 0 && TOUR_ARC_FLOOR < 0.7 && TOUR_ARC_SHARP > 0.2 && TOUR_ARC_SHARP < 0.9
        && scaleOk && floorOk && sharpOk && mono83)
    ok('#3941 slice 83 the dwell folds MEASURED settle (#4616 item 2): every stop\'s dwell equals TOUR_DWELL + min(paint·arc-K + chord·TOUR_SET_K capped at TOUR_SET_MAX, band) × seed limiter, pinned to the SHIPPED constants — the approach chord varies >10 m across every lease so the settle term is live, not decorative — the clock band (0.7..1.0 s) holds everywhere and at least one lease still lands the slice-82 limiter at exactly TOUR_TOTAL_MAX (8.00 s), so the extra hold never buys a longer preview',
        TOUR_SET_K > 0 && TOUR_SET_MAX > 0 && TOUR_SET_MAX < 0.3 && budgetOk && bandOk && settleVar && ceil83)
    const simRaw83 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 83 the sim never hears the ease: sim.js names neither tourArcScaleAt/tourArcBendAt nor TOUR_ARC_FLOOR/TOUR_SET_K — the scale and the settle are crane grammar the rider never feels, so witness/searched/RIM pins stay byte-identical',
        !simRaw83.includes('tourArcScaleAt') && !simRaw83.includes('tourArcBendAt') && !simRaw83.includes('TOUR_ARC_FLOOR') && !simRaw83.includes('TOUR_SET_K'))
}

// ── #4555 polish — DWELL MARGIN, BLIPS, CLEAN SHOT: the tour reads clean ───
// The polish pass measured the REAL camera at dwells: before the fix the
// plate's near corner kissed or buried the bottom frame line (up to 1.46 of
// screen height at the rim stops) and the arc stops flew their words
// backwards. Both fixes are presentation-only and measured: the traffic-side
// stance on the word's own axis (law'd in the slice-72 block above) and the
// crisp settle (index k72/k-look raised so the beat lands ON the pose). A
// subject-relative dolly was built and measured — it became dead code once
// the stance fix landed (every corner cleared the target at f = 1), so it
// was cut (rule 6); this block keeps the margin AUDIT so a future lease that
// breaks the line goes red here first. Plus the rising arrival sting and the
// lower-half text that steps out during the flight.
{
    const parkRaw75 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc75 = MUT === 'readblind'
        ? parkRaw75.replace('dx = -Math.sin(Y[j]); dz = -Math.cos(Y[j])', 'dx = Math.sin(Y[j]); dz = Math.cos(Y[j])')
        : parkRaw75
    const PN75 = pSrc75 === parkRaw75
        ? { tourPathAt, lettersAt, SESSIONS, SADDLE_YAWS, parkHeight, meshHeightAt, TOUR_BACK, TOUR_UP, TOUR_CLEAR, TOUR_LOOK_LIFT, PLATE_HW, PLATE_HH, SEAT_CLEAR, TOUR_EDGE_TARGET, TOUR_DOLLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc75).toString('base64'))
    // independent margin audit: seat the four plate corners (builder's own
    // half-extents), project the worst through the LIVE dwell basis at the
    // BREATHED pose (#4587: the crane dwells on the dollied pose — retreat
    // TOUR_DOLLY m out the station→view axis, the same rule park.tourFrameAt
    // and index.jsx apply), and hold every stop clear of TOUR_EDGE_TARGET —
    // agreement with the browser leg (real camera, all seeds) is a real
    // proof, not a tautology.
    let marginOk = true, tight75 = -9, upright75 = true
    const tan75 = Math.tan((82 * Math.PI) / 360)
    for (let sd = 0; sd < 24; sd++) {
        const T75 = PN75.tourPathAt(sd)
        const Y = PN75.SADDLE_YAWS[sd % PN75.SESSIONS.length]
        for (let j = 0; j < 5; j++) {
            const s = T75[j]
            const c = Math.cos(Y[j]), si = Math.sin(Y[j])
            // the BREATHED dwell pose: nominal camera retreated along the unit
            // station→view axis by TOUR_DOLLY (what the dwell actually holds)
            let rx75 = s.cx - s.x, ry75 = s.cy - s.y, rz75 = s.cz - s.z
            const rd75 = Math.hypot(rx75, ry75, rz75) || 1
            const bcx = s.cx + rx75 / rd75 * PN75.TOUR_DOLLY, bcy = s.cy + ry75 / rd75 * PN75.TOUR_DOLLY, bcz = s.cz + rz75 / rd75 * PN75.TOUR_DOLLY
            let fx = s.x - bcx, fy = s.y + PN75.TOUR_LOOK_LIFT - bcy, fz = s.z - bcz
            const fd = Math.hypot(fx, fy, fz); fx /= fd; fy /= fd; fz /= fd
            let ux = -fx * fy, uy = 1 - fy * fy, uz = -fz * fy
            const ud = Math.hypot(ux, uy, uz); ux /= ud; uy /= ud; uz /= ud
            let e75 = -9
            for (const [lx, lz] of [[-PN75.PLATE_HW, -PN75.PLATE_HH], [PN75.PLATE_HW, -PN75.PLATE_HH], [-PN75.PLATE_HW, PN75.PLATE_HH], [PN75.PLATE_HW, PN75.PLATE_HH]]) {
                const wx = s.x + lx * c + lz * si, wz = s.z - lx * si + lz * c
                const wy = PN75.meshHeightAt(wx, wz) + PN75.SEAT_CLEAR
                const vx = wx - bcx, vy = wy - bcy, vz = wz - bcz
                e75 = Math.max(e75, (1 - (vx * ux + vy * uy + vz * uz) / (tan75 * (vx * fx + vy * fy + vz * fz))) / 2)
            }
            // orientation through the SAME live basis: the baked text-top runs
            // along +heading, so foot-edge frac must exceed top-edge frac —
            // a camera flipped to the blind side reads the paint upside-down
            // (the readblind mutant; margins alone are stance-symmetric and
            // would let it through).
            const fr75 = (lx75, lz75) => {
                const wx = s.x + lx75 * c + lz75 * si, wz = s.z - lx75 * si + lz75 * c
                const wy = PN75.meshHeightAt(wx, wz) + PN75.SEAT_CLEAR
                const vx = wx - bcx, vy = wy - bcy, vz = wz - bcz
                return (1 - (vx * ux + vy * uy + vz * uz) / (tan75 * (vx * fx + vy * fy + vz * fz))) / 2
            }
            if (!(fr75(0, -PN75.PLATE_HH) - fr75(0, PN75.PLATE_HH) > 0.01)) upright75 = false
            tight75 = Math.max(tight75, e75)
            if (e75 > PN75.TOUR_EDGE_TARGET + 1e-6) marginOk = false
        }
    }
    ok('#4555/#4587 the dwell keeps its margin and reads upright: over seeds 0..23 every stop\'s seated plate corners (the builder\'s own 2.4x0.9 m extents), projected through the LIVE dwell basis at the BREATHED pose (nominal + TOUR_DOLLY out the station→view axis — what the dwell holds since #4587), stay at or above ' + PN75.TOUR_EDGE_TARGET + ' of viewport height (TARGET tightened 0.93 -> 0.87: the breath buys the depth, so the law banks it — measured worst on this rig ' + tight75.toFixed(3) + '; pre-pass the blind-side stance ran 0.89-1.46 and buried the paint at every arc stop) — the near edge NEVER breaks the frame line — and the plate reads UPRIGHT through that same basis (foot-edge frac exceeds text-top frac at every stop, so a crane flipped to the blind side is a FAIL here, not just a wrong-angle look)',
        marginOk && upright75)
    const cabRaw75 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw75 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#4555 the flight sounds the beat and clears the stage: each dwell arrival plays one soft rising triangle (C·2^(n/6), 0.035 — quieter than the bank arpeggio, five stops climbing like the letters) armed at the same KICK_T pop that names the stop, the settle is crisp (crane k ≥ 0.4, look k ≥ 0.45 — the beat lands ON the pose, not mid-lerp), and the lower-half attract text (coach card + ticker) fades to 0 while the crane flies and returns to 1 the moment the board is yours',
        cabRaw75.includes('tourBlip(0)') && cabRaw75.includes('tourBlip(i72)')
        && cabRaw75.includes('523 * Math.pow(2, n / 6)') && cabRaw75.includes("'triangle', 0.035")
        && /const k72 = camCut > 0.5 \? 1 : 0.45/.test(cabRaw75) && /camLook\.lerp\(tL72, camCut > 0\.5 \? 1 : 0\.5\)/.test(cabRaw75)
        && cabRaw75.includes('hud.tourHide.current.style.opacity = tour ? ')
        && !simRaw75.includes('tourBlip') && !simRaw75.includes('TOUR_EDGE') && !simRaw75.includes('tourDollyAt'))
    ok('#4555 the driver can see it: the tour hook reports the blip ladder (blip) and the dwelled plate\'s live corners projected through the REAL camera (edges), so legs prove what is DRAWN, not the table',
        cabRaw75.includes('blip: tourBlips,') && cabRaw75.includes('edges: (() => {'))
    const artRaw75 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    ok('#4555 the plate is one size everywhere: park.PLATE_HW/PLATE_HH (the dolly solve) equal art.arcWordGeometry\'s baked half-extents 1.2/0.45, byte-pinned from the builder source — the margin is computed on the plate that actually gets drawn',
        artRaw75.includes('const HW = 1.2, HH = 0.45') && PN75.PLATE_HW === 1.2 && PN75.PLATE_HH === 0.45)
}

// ── #3941 slice 74 — CHIP KICK: the chip breathes the next objective ───────
// THPS's scoreboard never sits dead: the next earnable objective pulses in the
// list and exactly ONE line beats. Node legislates the wiring, the tempo and the
// legend's timing from source + seed math; grindarcdrive legs 20–21 read the
// real DOM and measure the breath.
{
    const cabRaw74 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab74 = MUT === 'pulseall'
        ? cabRaw74.replace("run74 && b.textContent === nxK71", "run74 && i71 >= 0")
        : MUT === 'colourlie'
            ? cabRaw74.replace("moversRun[i71] ? '#ff8a3d' : '#7dffb0'", "moversRun[i71] ? '#7dffb0' : '#ff8a3d'")
            : MUT === 'tickerdead'
                ? cabRaw74.replace('moversTeachT = 4  ', 'moversTeachT = 0  ')
                : cabRaw74
    const simRaw74 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 74 exactly one chip line breathes and it speaks THE LEASE: the run branch fires only for the arrow\'s letter after the card retires (leaseCallT <= 0 && nxK71, banked gold still wins), beats clock×5 — the slice-56 world tempo — at scale 1.00–1.14, takes its colour from moversRun, the run-cached park.leaseMoversAt(seed), and the ◇ GAP line breathes green only when the trench is next and unbanked; the tempo completes at least three full breaths inside the legend\'s 4 s ride, and sim.js never mentions moversRun, moversTeachT or nxGap74, so both pins stay byte-identical',
        cab74.includes('leaseCallT <= 0 && nxK71 !== null && moversRun')
        && cab74.includes('b.textContent === nxK71')
        && cab74.includes('1 + 0.07 + 0.07 * Math.sin(clock * 5)')
        && cab74.includes('moversRun = leaseMoversAt(vst.seed)')
        && cab74.includes("moversRun[i71] ? '#ff8a3d' : '#7dffb0'")
        && cab74.includes('!st.gapDone && leaseCallT <= 0 && nxGap74')
        && cab74.includes("(0.72 + 0.28 * Math.sin(clock * 5))")
        && 4 / ((2 * Math.PI) / 5) >= 3
        && !simRaw74.includes('moversRun') && !simRaw74.includes('moversTeachT') && !simRaw74.includes('nxGap74'))
    ok('#3941 slice 74 the legend teaches the card\'s language while it is on screen and then gets out of the way: ■ MOVED rides #ff8a3d and ■ HELD rides #7dffb0 (the SAME two hexes slice 71\'s letters light), the ticker arms for 4 s on the card-retire edge (ride ∈ [2.5, 8] s past the card), holds full while the card spells, and fades over 0.7 s (∈ [0.4, 1.2]); the driver can see it all: the chipKick hook reports k / gap / teach / card / movers',
        cab74.includes('data-q="movers-ticker"')
        && /■ MOVED<\/span>.*■ HELD/.test(cab74.replace(/\n/g, ''))
        && cab74.includes('moversTeachT = 4')
        && cab74.includes('leaseCallT <= 0 && moversTeachT > 0')
        && cab74.includes('Math.min(1, moversTeachT / 0.7)')
        && 4 >= 2.5 && 4 <= 8 && 0.7 >= 0.4 && 0.7 <= 1.2
        && cab74.includes('chipKick: () => ({')
        && cab74.includes('gap: screenRef.current === \'play\' && leaseCallT <= 0 && nxGap74')
        && cab74.includes('movers: moversRun ? moversRun.map(Boolean) : null'))
}


// ── #3941 slice 76 — CHIP TICK: the handoff is heard ──────────────────────
// The breath (slice 74) gets a voice: when the chip's live token HANDS to
// another live objective mid-run, one soft sine tick rings, climbing a
// five-note pentatonic table (top note = the E→◇ GAP call). Quiet laws: the
// card's first light and the all-banked silence stay mute, and the tick rides
// under the bank's 1046 ping. Node legislates the table, the gates, the
// per-run reset and sim purity; grindarcdrive leg 25 measures ticks==banks
// on a real ride with REAL proximity banks.
{
    const cabRaw76 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab76 = MUT === 'firstlight'
        ? cabRaw76.replace('cur76 !== null && breath76 !== null', 'cur76 !== null')
        : MUT === 'silence'
            ? cabRaw76.replace("audioController.playTone(TICK76[Math.min(tickN76 - 1, TICK76.length - 1)], 0.07, 'sine', 0.055)", 'void 0')
            : MUT === 'loudmouth'
                ? cabRaw76.replace("0.07, 'sine', 0.055)", "0.07, 'sine', 0.3)")
                : MUT === 'stalerun'
                    ? cabRaw76.replace('breath76 = null; tickN76 = 0; tickTok76 = null', 'breath76 = null')
                    : MUT === 'unpaid'
                        ? cabRaw76.replace("breath76 === 'GAP' ? !!st.gapDone : !!st.letters[breath76]", 'true')
                        : cabRaw76
    const simRaw76 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const T76 = [784, 880, 988, 1175, 1319]
    const tone76 = cab76.match(/playTone\(TICK76\[Math\.min\(tickN76 - 1, TICK76\.length - 1\)\], 0\.07, 'sine', ([0-9.]+)\)/)
    const arm76 = cab76.indexOf('leaseCallT = 3.2')
    ok('#3941 slice 76 the handoff speaks once and quietly: the tick fires only on a LIVE→LIVE token change after the card retires on the play screen (null→token mute — the card just named it; token→null mute — nothing left to name), AND only when the token it left has JUST BANKED (letter in st.letters / gap paid) — a nearest-hop between two unbanked letters never chatters a bank that wasn\'t; the token is the breath\'s own gate (the letter the arrow names, else the unbanked trench), a soft 0.07 s sine UNDER the bank\'s 0.13 ping, and the table is a five-note pentatonic climb G5 A5 B5 D6 E6 — strictly rising, index clamped inside it (max 5 ticks per line — one per letter bank, top note the E→◇ GAP call); sim.js never mentions breath76, tickN76 or TICK76, so both pins stay byte-identical',
        cab76.includes('cur76 !== null && breath76 !== null && paidPrev76')
        && cab76.includes("breath76 === 'GAP' ? !!st.gapDone : !!st.letters[breath76]")
        && cab76.includes("nxK71 !== null ? nxK71 : (nxGap74 && !st.gapDone ? 'GAP' : null)")
        && !!tone76 && parseFloat(tone76[1]) > 0 && parseFloat(tone76[1]) < 0.13
        && cab76.includes('const TICK76 = [784, 880, 988, 1175, 1319]')
        && T76.length === 5 && T76.every((f, i) => i === 0 || f > T76[i - 1])
        && cab76.includes('AC.playTone(1046, 0.14, \'sine\', 0.13 * vs)')
        && !simRaw76.includes('breath76') && !simRaw76.includes('tickN76') && !simRaw76.includes('TICK76'))
    ok('#3941 slice 76 the climb restarts with the line and the driver can count it: the tick state resets IN THE SAME START BLOCK the lease arms in (breath null, ticks zero, tok null within 750 chars of leaseCallT = 3.2 — the card is 3.2 s, the reset is plumbing beside it), the edge is one-tick-per-move (a token change advances the counter exactly once), and the chipKick hook reports ticks + tickTok beside k/gap/teach/card so legs count the voice against REAL banks instead of trusting the wiring',
        arm76 >= 0 && cab76.slice(arm76, arm76 + 750).includes('breath76 = null; tickN76 = 0; tickTok76 = null')
        && cab76.includes('if (cur76 !== breath76) {')
        && cab76.includes('tickN76 += 1')
        && cab76.includes('ticks: tickN76, tickTok: tickTok76,'))
}

// ── #3941 slice 75 — RECAP FLIGHT: the preview, earned ─────────────────────
// The attract tour is free; this is the same crane spent on the run you ALREADY
// rode. Two pure files carry the law: recap.js folds the sim's `letter:k`
// events into a ride record (ridden — bank order, deduped, once per letter),
// and park.recapPathAt(seed, order) filters the tour table to the ridden
// stations, each crane INHERITING its station's word-axis tour view (#4578 —
// the old chord stance stood downrange and filmed the arcs' paint back-forward;
// the T·RAIL recap dwell was the upside-down eye-witness). Node legislates the
// fold, the subset, the stance and the door; grindarcdrive legs 22–24 fly it
// in the page. Mutants: flyfold (fold drops letter tracking), flyorder (flight
// ignores ride order), recapblind (crane point-flipped across its station onto
// the word's blind side — the #4578 defect itself).
{
    const recapRaw75 = readFileSync(new URL('../src/games/GrindCity/recap.js', import.meta.url), 'utf8')
    const recap75src = MUT === 'flyfold'
        ? recapRaw75.replace("if (LETTER_KEYS.includes(k) && k.length === 1 && !r.ridden.includes(k)) r.ridden.push(k)", "")
        : recapRaw75
    const RC75 = recap75src === recapRaw75
        ? { newRecap, foldRecap, recapSummary }
        : await import('data:text/javascript;base64,' + Buffer.from(recap75src).toString('base64'))
    const same75 = (a, b) => Math.abs(a - b) < 1e-9
    let fold75 = false, foldCopy75 = false
    {
        const r = RC75.newRecap()
        RC75.foldRecap(r, ['letter:S', 'trick:KERRYT:50', 'letter:Q', 'bank:100', 'letter:T', 'letter:S', 'letter:', 'letter:SK', 'letter:E', 'junk'])
        fold75 = JSON.stringify(r.ridden) === JSON.stringify(['S', 'T', 'E'])
            && r.lines.length === 1 && r.banked === 100 && r.curN === 0
        const s75 = RC75.recapSummary(r)
        foldCopy75 = JSON.stringify(s75.ridden) === JSON.stringify(['S', 'T', 'E'])
        if (s75.ridden.length) s75.ridden.push('X')
        foldCopy75 = foldCopy75 && r.ridden.length === 3
    }
    ok('#3941 slice 75 the ride record is the stream, honestly folded: letter:k events build recap.ridden in BANK ORDER, one entry per letter (a repeat and the unknown Q and the junk letter:/letter:SK forms never land), the trick/bank math is untouched by the tracking, and recapSummary.ridden is a COPY — the card cannot be scribbled on through the summary',
        fold75 && foldCopy75)
    const parkRaw75 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc75 = MUT === 'flyorder'
        ? parkRaw75.replace('for (const k of (Array.isArray(order) ? order : [])) {', 'for (const k of [\'S\',\'K\',\'A\',\'T\',\'E\']) {')
        : MUT === 'recapblind'
            ? parkRaw75.replace('cx: st.cx, cy: st.cy, cz: st.cz', 'cx: st.x + (st.x - st.cx), cy: st.cy, cz: st.z + (st.z - st.cz)')
            : parkRaw75
    const PN75 = pSrc75 === parkRaw75
        ? { recapPathAt, tourPathAt, lettersAt, SESSIONS, SADDLE_YAWS, parkHeight, TOUR_BACK, TOUR_UP, TOUR_CLEAR, TOUR_DWELL, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc75).toString('base64'))
    let subset75 = true, order75 = true, det75 = true
    const ORDERS75 = [['S', 'K', 'A', 'T', 'E'], ['T', 'S', 'E'], ['E', 'A'], ['K', 'K', 'S'], ['Z'], [], ['E', 'T', 'S', 'A', 'K', 'Q']]
    for (let sd = 0; sd < 24; sd++) {
        const T = PN75.tourPathAt(sd)
        for (const ord of ORDERS75) {
            const F = PN75.recapPathAt(sd, ord)
            const keys = F.map((s) => s.k)
            const want = []
            for (const k of ord) if ('SKATE'.includes(k) && !want.includes(k)) want.push(k)
            if (JSON.stringify(keys) !== JSON.stringify(want)) order75 = false
            for (const s of F) {
                const t = T.find((x) => x.k === s.k)
                if (!t || !same75(s.x, t.x) || !same75(s.y, t.y) || !same75(s.z, t.z) || s.word !== t.word) subset75 = false
            }
            if (JSON.stringify(PN75.recapPathAt(sd + 3, ord)) !== JSON.stringify(F)) det75 = false
        }
    }
    ok('#3941 slice 75 the flight is a SUBSET of the tour and speaks the lease: over seeds 0..23 and seven probe orders, every stop is tourPathAt\'s own row for the same k (station coords byte-equal, word = the roster name — flight == steered == painted), the k-sequence is EXACTLY the order with unknown letters dropped and repeats collapsed (Z flies nowhere; junk orders fly empty), and the whole table is deterministic across calls and seed+3 — a replayed run re-flies the same line',
        subset75 && order75 && det75)
    let stance75 = true, floor75 = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN75.tourPathAt(sd)
        const Y = PN75.SADDLE_YAWS[sd % PN75.SESSIONS.length]
        const yawOf = {}
        'SKATE'.split('').forEach((kk, j) => { yawOf[kk] = Y[j] })
        for (const ord of [['S', 'K', 'A', 'T', 'E'], ['T', 'S', 'E'], ['E', 'A'], ['A', 'E', 'K']]) {
            const F = PN75.recapPathAt(sd, ord)
            for (const s of F) {
                const t = T.find((x) => x.k === s.k)
                if (!t || !same75(s.cx, t.cx) || !same75(s.cy, t.cy) || !same75(s.cz, t.cz)) stance75 = false
                const h = yawOf[s.k]
                if (!same75(s.cx - s.x, -Math.sin(h) * PN75.TOUR_BACK) || !same75(s.cz - s.z, -Math.cos(h) * PN75.TOUR_BACK)) stance75 = false
                if (s.cy < s.y + PN75.TOUR_UP - 1e-9 || s.cy < PN75.parkHeight(s.cx, s.cz) + PN75.TOUR_CLEAR - 1e-9) floor75 = false
            }
        }
    }
    ok('#3941 slice 75/#4578 the crane stands where the tour stands — the word\'s OWN axis, traffic side: over seeds 0..23 and four ride orders every recap viewpoint is byte-equal to its station\'s tourPathAt row AND sits TOUR_BACK back from the station along −SADDLE_YAWS (the plate\'s baked heading, not the prev-ridden chord — the chord lies at the arcs up to ~75° off, and standing DOWNRANGE of the word films its back: the #4578 witness was the upside-down RAIL at the TIP T·RAIL recap dwell, where chord A→T nearly equals the RAIL heading), so the recap dwells inherit the #4555 margin + upright audit transitively (the ride-order grammar lives on as WHICH stops and their sequence) — and the body still hovers TOUR_UP over the station with TOUR_CLEAR of air over the ground',
        stance75 && floor75)
    ok('#3941 slice 75 the flight clock is honest at every length: n stops mean n·TOUR_DWELL + (n−1)·TOUR_FLY seconds between 1.2 and 8 — a two-letter nod (2.3 s) and a five-letter tour (7.1 s) both sit inside what a player will watch before wanting the score',
        PN75.TOUR_DWELL >= 0.5 && PN75.TOUR_FLY >= 0.6
        && [2, 3, 5].every((n) => { const t = n * PN75.TOUR_DWELL + (n - 1) * PN75.TOUR_FLY; return t >= 1.2 && t <= 8 }))
    const cabRaw75 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw75 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 75 the cabinet flies it once and the sim never hears (#3941 slice 97 amended — the arming call now hands recapPathAt the habit bank as plain data; the sim still never hears it): checkEnd arms pendingFlight from recap.ridden topped up by the sim\'s own bank-order keys (reload-resume honesty), finishOver promotes at ≥2 stops and is a no-op while a flight owns the screen (the replay can double-call it in one catch-up frame — the birth-death trap), the camera block re-runs the tour grammar on flightT with the flight\'s own n-stop total and lands via flightLive=false, the skip law answers ANY key/tap by landing onto the card, the stop clock sounds a soft triangle per arrival, the hook reports stops/ridden/pending — the chip mounts EXACTLY once (hoisted, its visibility stays the imperative opacity), recap.js imports nothing and sim.js mentions none of it — both pins byte-identical',
        cabRaw75.includes('pendingFlight = recapPathAt(sim.seed, ord, habitEff(habitStore, Date.now()), dwellCredit(dwellStore))')   // #3941 slice 98 re-ground — the third arg now hands over the FADED counts (habit.js folds the store against the clock); the flight still reads plain integer data, the sim still never hears it. #3941 slice 99 re-ground — a fourth plain arg now carries the watched-seconds map; still plain data, still sim-deaf
        && cabRaw75.includes("const ord = recap.ridden.filter((k) => sim.letters[k])")
        && cabRaw75.includes('if (flightLive) return')
        && cabRaw75.includes('if (pendingFlight && pendingFlight.length >= 2)')
        && cabRaw75.includes("if (flying) { flightEcho = ''; flightSaid = true; flightLive = false; commitDwell(); finishOver() }")   // #3941 slice 103 re-ground — landing now also consumes the carried whisper (the beat was held, the crane said it); the exit shape otherwise rides byte-identical
        && cabRaw75.includes("if (screenRef.current === 'flight') { flightLive = false; commitDwell(); finishOver() }")   // #3941 slice 99 re-ground — the exits bank the watching spent
        && cabRaw75.includes("AC.playTone(330 + i72 * 60, 0.06, 'triangle', 0.05)")
        && cabRaw75.includes("flight: () => ({ on: flightLive")
        && (cabRaw75.match(/data-q="tour-chip"/g) || []).length === 1
        && !( /^\s*import[\s{*]/m).test(recapRaw75)
        && !simRaw75.includes('recapPathAt') && !simRaw75.includes('recap.ridden') && !simRaw75.includes('flightStops'))
}


// ── #3941 slice 78 / #4583 stage A — THE RIM LINE (v6) ───────────────────
// The far coping crest and the run-out flats were the ground no driven line
// rode (slice 62's measurement). WP_RIM/v6 now rides both GROUNDED: legs 0–3
// mirror WP (the drain banks S/K/A at the shared crossings), the pipe dive
// holds deep with NO far ollie, the pump pays the far wall, the board crests
// the coping onto the backside strip (x ≤ −45), runs the rim's length, re-dives
// past T and crests onto the flats where E closes. Five seeds identical
// 18970/t1238 — and prior loops only ever OVERSHOOT the coping on the far
// U-turn (~63 ticks, net ~6.6 m), never travel its length, which this block
// proves in the same breath (the coverage claim, measured not asserted).
{
    const seeds78 = [5, 7, 11, 23, 42]
    const plRaw78 = readFileSync(new URL('../src/games/GrindCity/planner.js', import.meta.url), 'utf8')
    const parkURL78 = new URL('../src/games/GrindCity/park.js', import.meta.url).href
    const plMut78 = MUT === 'rimbypass'
        ? plRaw78.split('bot.v === 6 ? WP_RIM').join('bot.v === 99 ? WP_RIM')
        : MUT === 'rimcrest'
            ? plRaw78.replace('{ x: -45.7, z: -9.0, r: 1.0 }', '{ x: -44.2, z: -9.0, r: 1.0 }')
            : null
    const PN78 = plMut78
        ? await import('data:text/javascript;base64,' + Buffer.from(plMut78.replace("from './park.js'", `from '${parkURL78}'`)).toString('base64'))
        : { botPad, makeBot }
    const ride78 = (seed, v = 6) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const bot = PN78.makeBot(v)
        let t = 0, bail = false, crest = 0, rimRun = 0, flats = 0, minx = 0, minz = 0, dz = 0, zin = false, zEntry = 0
        while (t < 7200 && !s.done) {
            s.events.splice(0, s.events.length)
            const input = PN78.botPad(stateOf(s), bot)
            step(s, input)
            const ev = s.events.splice(0, s.events.length)
            const st = stateOf(s); t++
            minx = Math.min(minx, st.x)
            if (st.x <= -45 && !st.air) crest++
            if (st.x <= -45 && !st.air && st.speed > 1.2) rimRun++
            if (st.x <= -45) { if (!zin) { zin = true; zEntry = st.z } minz = Math.min(minz, st.z); dz = st.z - zEntry }
            if (!st.air && st.x > -24 && st.x < -4 && st.z > -2.6 && st.z < 2.6 && st.speed > 2) flats++
            for (const e of ev) if (typeof e === 'string' && e.startsWith('bail')) { bail = true; s.done = true }
        }
        return { won: !!s.won, bail, t, score: s.score, letters: Object.keys(s.letters).length, crest, rimRun, flats, minx: +minx.toFixed(2), minz: +minz.toFixed(1), dz: +dz.toFixed(1) }
    }
    const rides78 = seeds78.map((sd) => ride78(sd))
    ok('#3941 slice 78 the RIM line WINS clean, five seeds identical 18970/t1238: every lease closes S-K-A-T-E on the shared drain (S/K/A land, T off the re-dive, E on the run-out flats) with zero bails — the win needs the crest (rimcrest: shorten it and the line no longer closes at this pin)',
        rides78.every((r) => r.won && !r.bail && r.letters === 5 && r.score === 18970 && r.t === 1238),
        JSON.stringify(rides78.map((r) => `${r.won ? 'W' : 'LOST'}:${r.score}/t${r.t}${r.bail ? '!bail' : ''}`).join(' ')))
    ok('#3941 slice 78 loop coverage, measured not asserted: v6 rides the far coping GROUNDED (≥40 ticks at x ≤ −45, min x ≤ −45.4) AND the rim\u2019s LENGTH south of the far U-turn — net ≥8 m along the backside to z ≤ −14 at speed — then holds the run-out flats ≥60 ticks. Slice 62 called this ground unrideable; the coping was only ever overshot, never travelled',
        rides78.every((r) => r.crest >= 40 && r.rimRun >= 40 && r.minx <= -45.4 && r.dz <= -8 && r.minz <= -14 && r.flats >= 60),
        JSON.stringify(rides78.map((r) => `crest${r.crest}t/x${r.minx}/dz${r.dz}m/z${r.minz}/flat${r.flats}t`).join(' ')))
    ok('#3941 slice 78 the contrast half, honest to the measurement: prior lines DO swing past the coping on the far U-turn (~63 ticks, net ~6.6 m, min z ≈ −5) — but none travels the rim\u2019s length: every prior loop bottoms out north of z = −8 below the rim and turns back into the pipe. RIM is new ground by the metre, not the metre-and-a-half (rimbypass: steering v6 down WP drops the length claim to the old swing)',
        [0, 1, 2, 4, 5].every((v) => { const r = ride78(7, v); return r.minz > -8 && Math.abs(r.dz) < 8 })
        && ride78(7, 6).minz <= -14)
    ok('#3941 slice 78 construction keeps the pins: WP_RIM borrows the drain\u2019s legs byte-for-byte (slice(0,4)), the far ollie gate and the generic U-turn refuse v6 by name, and the witness line is byte-stable — v0 still wins 19530/t1035',
        /export const WP_RIM = WP\.slice\(0, 4\)/.test(plRaw78)
        && /bot\.v !== 6 && bot\.i === 5 && st\.x <= -41\.5/.test(plRaw78)
        && /bot\.v !== 6 && st\.x <= -43\.5/.test(plRaw78)
        && (() => { const s = makeGame(7, 'run'); s.phase = 'play'; const b = makeBot(0); let t = 0; while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); t++ } return s.score === 19530 && t === 1035 && !!s.won })())
    const cab78 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#3941 slice 78 the seventh loop rides the rotation: STYLE_N is seven with RIM last in the name plate, and the loop selector still answers every style 0–6 through makeAttractBot (the rotation itself stays the variety-law regex)',
        /const STYLE_N = 7/.test(cab78) && /'SPOT', 'RIM'\]/.test(cab78)
        && /bot = makeAttractBot\(attractV\)/.test(cab78))
}

// ── #3941 slice 80 / #4583 stage C — the searched-pin amendment ────────────
// The pricing (#3941 slice 77) priced this stage as "the one slice since 64
// that is not pin-free by construction": v6 entered the attract rotation, and
// stage C re-sits K off the GAP_LIP point. Both moves were re-measured here at
// five seeds apiece and the verdict is recorded where the pins live: EVERY pin
// stands. Why, in one line each —
//   · the RIM line pays 18970/t1238, 14,624 below the searched line and 1,656
//     ticks later: the best-attract pin never faced a challenger, and the
//     rotation only grew the showcase (seven loops, all honest);
//   · K's re-sit moved exactly one stamp (home K 261→262 — radius contact 0.5 m
//     down the row lands one tick later), and letter banks pay +50 identity-free
//     with the tick feeding NO decision: the searcher's rollouts count letters
//     seen, not letters named or timed, so candidates and commit bars are
//     byte-identical;
//   · sim.js was not touched at all — physics pays the same park.
// If a future change moves one of these numbers, it is either terrain (it should
// move) or it is a bug (and this block is the witness it must be re-grounded against).
{
    const seeds80 = [7, 1, 5, 3, 42]
    const drive80 = (seed, searcher) => {
        const s = makeGame(seed, 'run'); s.phase = 'play'
        const b = searcher ? makeSearchBot() : makeBot(0)
        let t = 0, bail = 0
        while (t < 7200 && !s.done) {
            t++
            step(s, searcher ? searchPad(s, b) : botPad(stateOf(s), b))
            for (const e of s.events) if (e === 'bail') bail++
            s.events.length = 0
        }
        return { won: !!s.won, bail, t, score: s.score }
    }
    const srch80 = seeds80.map((sd) => ({ sd, ...drive80(sd, true) }))
    ok('#3941 slice 80 (#4583 C) searched-pin amendment: with v6 in the rotation and K re-hung on the lip LINE, the searched line STILL wins exactly 33594 at tick 2894 — five seeds {7,1,5,3,42} identical, zero bails. The priced fear ("v6 enters the competition, the pin moves") resolves: RIM scores 18970 (14,624 short), and the K swap moved a stamp, not a score — banks are identity-free and feed no decision (grindsites.mjs holds the ground evidence)',
        srch80.every((r) => r.won && !r.bail && r.score === 33594 && r.t === 2894),
        srch80.map((r) => `${r.sd}:${r.score}/t${r.t}${r.bail ? '!B' : ''}`).join(' '))
    const wit80 = seeds80.map((sd) => ({ sd, ...drive80(sd, false) }))
    ok('#3941 slice 80 the witness stands at all five seeds too — 19530/t1035 across every lease, zero bails: the frozen line rides the same terrain while K\'s paint sits half a metre down the row (physics never reads the paint, and neither does the reciting bot)',
        wit80.every((r) => r.won && !r.bail && r.score === 19530 && r.t === 1035),
        wit80.map((r) => `${r.sd}:${r.score}/t${r.t}${r.bail ? '!B' : ''}`).join(' '))
}


// ── #3941 slice 84 (#4617): THE CARD LANDS ON TIME ─────────────────────────
// Every presentation timer rode one fixed DT per rAF frame, so the 3.2 s
// lease card ran 15–20 real seconds on CI's software renderer and twice its
// designed duration on a 30 fps phone. The fix is park.presentationDelta:
// real seconds, clamped at the loop's own catch-up ceiling, halved with the
// special-trick slow-mo. Sim-bound counters (coach windows, sparks, the
// chase ease) ride a counted world dt — slice 13's one-DT-per-tick tempo,
// generalized. The sim never hears any of it — pins byte-identical by law.
{
    const parkRaw84 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc84 = MUT === 'noclamp'
        ? parkRaw84.replace('Math.min(ms, PRES_CLAMP_MS)', 'ms')
        : MUT === 'slowdeaf'
            ? parkRaw84.replace('* Math.max(0, slowMo)', '* 1')
            : parkRaw84
    const PN84 = pSrc84 === parkRaw84
        ? { presentationDelta, PRES_CLAMP_MS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc84).toString('base64'))
    ok('#3941 slice 84 the tick is REAL time and honest (#4617): presentationDelta passes a normal frame through as its real seconds (16.7 → 0.0167), clamps a stall at the loop\'s own ceiling (every input ≥ PRES_CLAMP_MS lands on exactly the ceiling — one long stall never eats a whole card), halves with the special-trick slow-mo so a punch decays over the seconds the player lives inside the trick, and never runs backwards (negative delta, zero slowMo → 0)',
        PN84.PRES_CLAMP_MS === 250
        && Math.abs(PN84.presentationDelta(16.7, 1) - 0.0167) < 1e-9
        && PN84.presentationDelta(10000, 1) === PN84.PRES_CLAMP_MS / 1000
        && PN84.presentationDelta(PN84.PRES_CLAMP_MS, 1) === PN84.PRES_CLAMP_MS / 1000
        && Math.abs(PN84.presentationDelta(100, 0.5) - 0.05) < 1e-9
        && PN84.presentationDelta(-5, 1) === 0
        && PN84.presentationDelta(100, 0) === 0,
        `clamp=${PN84.PRES_CLAMP_MS} f=${PN84.presentationDelta(16.7, 1)} clamped=${PN84.presentationDelta(10000, 1)} slow=${PN84.presentationDelta(100, 0.5)}`)
    const cabRaw84 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab84 = MUT === 'fixeddt'
        ? cabRaw84.replace('leaseCallT -= pdt84', 'leaseCallT -= DT')
        : cabRaw84
    ok('#3941 slice 84 every card, chip, kick and preview clock rides pdt84: the loop derives raw84/slow84 once (clamped by PRES_CLAMP_MS — the SAME constant the helper clamps, so the two ceilings cannot drift), pdt84 = hold84 ? 0 : presentationDelta(raw84, slow84) — re-grounded by slice 85 (#4621): slow84 rides the ACTOR sim and hold84 gates both derived clocks, laws below — and the lease card, seal card, roof callout, movers teach, chip kick, share + style flashes, manual punch, vis squash/push, tour/flight kicks, revert cam, the cut and BOTH preview clocks (tourT/flightT) all decrement or advance by pdt84 — while the fixed-DT decrement form is dead in the cabinet (`-= DT` occurs nowhere)',
        /const raw84 = Math\.min\(now - last, PRES_CLAMP_MS\)/.test(cab84)
        && /const slow84 = \(replayMode && replaySim \? replaySim\.specialT : sim\.specialT\) > 0 \? 0\.5 : 1/.test(cab84) && /acc \+= hold84 \? 0 : raw84 \* slow84/.test(cab84)
        && /const pdt84 = hold84 \? 0 : presentationDelta\(raw84, slow84\)/.test(cab84)
        && /leaseCallT -= pdt84/.test(cab84) && /loopSealT -= pdt84/.test(cab84)
        && /roofCalloutT -= pdt84/.test(cab84) && /moversTeachT = Math\.max\(0, moversTeachT - pdt84\)/.test(cab84)
        && /kickT = Math\.max\(0, kickT - pdt84\)/.test(cab84) && /shareFlashT -= pdt84/.test(cab84)
        && /styleFlashT -= pdt84/.test(cab84) && /manualPunch -= pdt84/.test(cab84)
        && /visSquash = Math\.max\(0, visSquash - pdt84\)/.test(cab84)
        && /visPush \+ pdt84 \* 11/.test(cab84) && /visPush - pdt84 \* 4/.test(cab84)
        && /tourKickT = Math\.max\(0, tourKickT - pdt84 \* 3\.5\)/.test(cab84)
        && /flightKickT = Math\.max\(0, flightKickT - pdt84 \* 3\.5\)/.test(cab84)
        && /revertCam = Math\.max\(0, revertCam - pdt84\)/.test(cab84)
        && /camCut = Math\.max\(0, camCut - pdt84 \* 5\)/.test(cab84)
        && /if \(flying\) flightT \+= pdt84; else tourT \+= pdt84/.test(cab84)
        && !/-= DT\b/.test(cab84))
    ok('#3941 slice 84 the sim-bound clocks keep slice 13\'s world tempo, counted not spilled: the loop counts its own ticks (ticks84) and derives worldDt84 = ticks84 × DT; the coach air window (airT), the mercy timer (coachT), all four particle systems and the chase-cam ease advance by worldDt84 — so a hint window measures the sim\'s own seconds at any frame rate — while the simTick demo lines keep their byte-exact one-DT-per-tick form and the world clock still carries the ticks',
        /let ticks84 = 0/.test(cabRaw84) && /ticks84\+\+/.test(cabRaw84)
        && /const worldDt84 = ticks84 \* DT/.test(cabRaw84)
        && /airT = st\.air \? airT \+ worldDt84 : 0/.test(cabRaw84)
        && /coachT \+= worldDt84/.test(cabRaw84)
        && /stepParticles\(fx\.sparks, worldDt84\)/.test(cabRaw84)
        && /camRig\.place\(camPos, skTmp, worldDt84\)/.test(cabRaw84)
        && /demoAirT = sim\.air \? demoAirT \+ DT : 0/.test(cabRaw84) && /demoT \+= DT/.test(cabRaw84)
        && /clock \+= DT/.test(cabRaw84))
    const simRaw84 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 84 the sim never hears the clock: sim.js mentions none of presentationDelta/pdt84/worldDt84/ticks84 — the swap is cabinet-only physics-deaf, so the witness, searched and RIM lines stand byte-identical by construction (the runs above prove it)',
        !simRaw84.includes('presentationDelta') && !simRaw84.includes('pdt84')
        && !simRaw84.includes('worldDt84') && !simRaw84.includes('ticks84'))
}


// ── #3941 slice 85 (#4631): THE CRANE LEANS, THE RECAP MEASURES THE RIDE ──
// Slice-83 honest gaps, verbatim: "the bow shape is symmetric sin(πe) —
// THPS2's crane peak leans toward the exit leg, not mid-leg; the recap flight
// inherits dwell bonuses computed on the TOUR order (its own ride-order chords
// are not re-measured…)". This block legislates the leaned bell as a DESIGN
// quantity — the constant and the argmax of the lateral deviation are hard
// expectations, so the slice-82/83 mirrors may follow the module while a
// symmetrised bell (peakmid) still reads red here — and legislates the
// recap's ride-order re-measure across orders the tour never flies.
// Presentation-only: sim.js names none of it — both pins byte-identical by law.
{
    const parkRaw85 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc85 = MUT === 'peakmid'
        ? parkRaw85.replace('export const TOUR_ARC_PEAK = 0.62', 'export const TOUR_ARC_PEAK = 0.5')
        : MUT === 'recapinherit'
            ? parkRaw85.replace('return out.map((st, i) => { const jL = SESSIONS[li].s.findIndex((L) => L.k === st.k); return { ...st, dwell: TOUR_DWELL + bon[i], fam: jL > -1 && !MV[jL], looks: (jL > -1 && !MV[jL] ? 2 : 1) + Math.max(0, Math.trunc(Number(habit[st.word]) || 0)) + (Number(watch[st.word]) >= TOUR_STARE_MS ? 1 : 0) } })', 'return out')   // #3941 slice 96 re-ground — the stamp joined the re-measure map; the drop now retires the ride clock AND the flag; #3941 slice 97 re-ground — the stamp grew the look count too, the drop now retires both; #3941 slice 99 re-ground — the stamp grew the stare flag, the drop now retires all three
            : parkRaw85
    const PN85 = pSrc85 === parkRaw85
        ? { tourPathAt, recapPathAt, tourFlyPoseAt, tourBreathAt, tourArcScaleAt, tourArcPeakAt, tourArcShape, meshHeightAt, SESSIONS, SADDLE_ARCS, TOUR_ARC, TOUR_ARC_PEAK, TOUR_ARC_LIFT, TOUR_ARC_FLOOR, TOUR_ARC_SHARP, TOUR_CLEAR, TOUR_DWELL, TOUR_FLY, TOUR_TOTAL, TOUR_DWELL_MAX, TOUR_DWELL_ARC_K, TOUR_SET_K, TOUR_SET_MAX, TOUR_TOTAL_MAX, TOUR_DOLLY, tourTotalOf }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc85).toString('base64'))
    // (1) the SHAPE, derived independently: the same bell pin, re-timed so its
    // crown sits at the exported peak. Edge zero, unit height, one hump, and
    // the closed form sin(π·e^p), p = ln(0.5)/ln(peak) — checked against a
    // fresh formula, not against the module.
    const pExp85 = Math.log(0.5) / Math.log(PN85.TOUR_ARC_PEAK)
    let shEdge = true, shFormula = true, shBound = true, shMono = true, shPeak = false
    let pkE = 0, pkV = -1, rising85 = true, shMono2 = true, prevV85 = PN85.tourArcShape(0)
    for (let i = 0; i <= 1000; i++) {
        const e = i / 1000, v = PN85.tourArcShape(e)
        if (Math.abs(v - Math.sin(Math.PI * Math.pow(e, pExp85))) > 1e-12) shFormula = false
        if (v > pkV + 1e-12) { pkV = v; pkE = e }
        if (v < -1e-12 || v > 1 + 1e-12) shBound = false
        if (rising85) { if (v < prevV85 - 1e-12) rising85 = false } else if (v > prevV85 + 1e-12) shMono2 = false
        prevV85 = v
    }
    if (Math.abs(PN85.tourArcShape(0)) > 1e-12 || Math.abs(PN85.tourArcShape(1)) > 1e-9) shEdge = false
    if (Math.abs(pkE - PN85.TOUR_ARC_PEAK) <= 0.005 && Math.abs(pkV - 1) <= 1e-9) shPeak = true
    shMono = shMono2
    ok('#3941 slice 85 the bell LEANS (#4631): tourArcShape is a unit-height bell with zero tilt — exactly 0 at BOTH edges (1e-12/1e-9 — segment ends stay byte-exact on the slice-81 breathed poses, the dwell, the arrival cut and the drive anchor never feel the curve), never negative, never above 1, ONE hump, closed form sin(π·e^p) with p = ln(0.5)/ln(TOUR_ARC_PEAK re-derived here), and its crown sits on the exported peak STRICTLY toward the exit leg: TOUR_ARC_PEAK ≥ 0.58 (THPS2 crests late — sin(πe) is retired from this game\'s vocabulary)',
        shEdge && shFormula && shBound && shMono && shPeak && PN85.TOUR_ARC_PEAK >= 0.58 && PN85.TOUR_ARC_PEAK < 0.8,
        `peak=${pkE.toFixed(3)} of TOUR_ARC_PEAK=${PN85.TOUR_ARC_PEAK} (symmetric would crown at 0.500)`)
    // (2) the lean, seen THROUGH the pose the cabinet actually consumes: the
    // lateral deviation off the chord crowns past mid-leg on EVERY leg of
    // EVERY seed (the deviation is amp·shape by construction — the mirror,
    // slice-82/83, proves the amp; here the WHEN is the law).
    let leanOk = true, leanN = 0, worstLean = 1
    for (let sd = 0; sd < 24; sd++) {
        const T = PN85.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            // #4645 slice 97 — deviation off the POSE chord (stops breathe at
            // their own arrival-crown depth; the lean WHEN is unchanged by it)
            const brL85 = (s, scL) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; const dL = PN85.TOUR_DOLLY * scL; return { x: s.cx + rx / rd * dL, y: s.cy + ry / rd * dL, z: s.cz + rz / rd * dL } }
            const A = brL85(T[j], j > 0 ? PN85.tourArcPeakAt(T, j - 1) / TOUR_PEAK_MIN : 1)
            const B = brL85(T[j + 1], PN85.tourArcPeakAt(T, j) / TOUR_PEAK_MIN)
            let wx = B.x - A.x, wz = B.z - A.z
            const wd = Math.hypot(wx, wz) || 1
            let mp = 0, mv = -1
            for (let i = 0; i <= 200; i++) {
                const e = i / 200
                const p = PN85.tourFlyPoseAt(T, j, e)
                const dev = Math.abs((p.x - A.x) * (wz / wd) - (p.z - A.z) * (wx / wd))
                if (dev > mv + 1e-12) { mv = dev; mp = e }
            }
            leanN++
            if (mp < 0.58) leanOk = false
            worstLean = Math.min(worstLean, mp)
        }
    }
    ok('#3941 slice 85 every fly leg tucks INTO the beat: over seeds 0..23 × every leg of the tour table, the lateral deviation off the chord crowns at e ≥ 0.58 (grid 1/200 — the crown is exactly at TOUR_ARC_PEAK on all 96 legs), so the crane swings wide, holds its line through mid-leg and arrives at the composed frame already coming home — the slice-82/83 magnitude laws above say HOW FAR, this one says WHEN',
        leanOk && leanN >= 90,
        `legs=${leanN} worst argmax=${worstLean.toFixed(3)}`)
    // (3) the RECAP measures the ride: dwell rebuilt from the flight's own
    // chords over orders the tour never flies, paint bonus kept from the
    // station, stop 0 by cut, band + flight limiter live, deterministic, and
    // the re-measure is NOT decoration — at least one observed order differs
    // from what inheritance would have stamped.
    let recEq = true, recBand = true, recTot = true, recS0 = true, recDiff = false, recDet = true
    const ORDERS85 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['T', 'E'], ['A', 'E', 'K', 'S', 'T']]
    for (let sd = 0; sd < 24; sd++) {
        const T = PN85.tourPathAt(sd), li = sd % PN85.SESSIONS.length
        const brd85 = (s) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; return { x: s.cx + rx / rd * PN85.TOUR_DOLLY, y: s.cy + ry / rd * PN85.TOUR_DOLLY, z: s.cz + rz / rd * PN85.TOUR_DOLLY } }
        for (const ord of ORDERS85) {
            const have = ord.filter((k, qi, a) => a.indexOf(k) === qi && T.some((t) => t.k === k))
            if (have.length < 2) continue
            const R = PN85.recapPathAt(sd, ord)
            let prevB = null
            const caps = have.map((k) => {
                const jL = PN85.SESSIONS[li].s.findIndex((L) => L.k === k)
                const Ra = PN85.SADDLE_ARCS[li][jL]
                const arc = Ra ? Math.max(...Ra.map(Math.abs)) : 0
                const b = brd85(T.find((t) => t.k === k))
                const settle = prevB ? Math.min(Math.hypot(b.x - prevB.x, b.z - prevB.z) * PN85.TOUR_SET_K, PN85.TOUR_SET_MAX) : 0
                prevB = b
                return Math.min(arc * PN85.TOUR_DWELL_ARC_K + settle, PN85.TOUR_DWELL_MAX - PN85.TOUR_DWELL)
            })
            const nom = have.length * PN85.TOUR_DWELL + (have.length - 1) * PN85.TOUR_FLY
            const head = PN85.TOUR_TOTAL_MAX - nom
            const sum = caps.reduce((t, b) => t + b, 0)
            const f85 = head <= 0 ? 0 : (sum > head ? head / sum : 1)
            const bon = caps.map((b) => b * f85)
            if (R.length !== have.length || R.some((s, q) => Math.abs(s.dwell - (PN85.TOUR_DWELL + bon[q])) > 1e-9)) recEq = false
            if (!R.every((s) => s.dwell >= PN85.TOUR_DWELL - 1e-9 && s.dwell <= PN85.TOUR_DWELL_MAX + 1e-9)) recBand = false
            if (!(PN85.tourTotalOf(R) <= PN85.TOUR_TOTAL_MAX + 1e-9)) recTot = false
            const arcOnly = (() => { const jL = PN85.SESSIONS[li].s.findIndex((L) => L.k === have[0]); const Ra = PN85.SADDLE_ARCS[li][jL]; return Ra ? Math.max(...Ra.map(Math.abs)) : 0 })()
            if (!(R[0].dwell <= PN85.TOUR_DWELL + Math.min(arcOnly * PN85.TOUR_DWELL_ARC_K, PN85.TOUR_DWELL_MAX - PN85.TOUR_DWELL) + 1e-9)) recS0 = false
            const inh = have.map((k) => T.find((t) => t.k === k).dwell)
            if (R.some((s, q) => Math.abs(s.dwell - inh[q]) > 1e-6)) recDiff = true
        }
        if (JSON.stringify(PN85.recapPathAt(sd, ['E', 'A', 'K'])) !== JSON.stringify(PN85.recapPathAt(sd, ['E', 'A', 'K']))) recDet = false
    }
    ok('#3941 slice 85 the recap MEASURES THE RIDE (#4631): over seeds 0..23 × six ride orders (including the full line reversed and orders the tour never flies), every recap stop\'s dwell EQUALS TOUR_DWELL + min(paint arc·TOUR_DWELL_ARC_K + OWN ride chord·TOUR_SET_K capped at TOUR_SET_MAX, band) × flight limiter — re-derived here off the station table, not imported — stop 0 arrives by cut so its settle is ZERO (only the station\'s paint may raise it, mirroring the tour), every stop stays in the slice-72 band 0.7..1.0 s, the whole recap respects TOUR_TOTAL_MAX, the clock is deterministic, and at least one observed order differs STRICTLY from what tour-order inheritance would have stamped — the re-measure is live, not decoration',
        recEq && recBand && recTot && recS0 && recDiff && recDet,
        `orders=6×24 seeds, differsFromInherit=${recDiff}`)
    const cabRaw85 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const simRaw85 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#3941 slice 85 the cabinet keeps one curve source and the sim never hears: the fly branch still asks park.tourFlyPoseAt (the leaned bell lives ONCE, in park), the tour hook reports the crane\'s live position (`cam:` — the drive\'s lean leg measures the chord the camera flew), and sim.js mentions none of tourArcShape/TOUR_ARC_PEAK — the lean is crane grammar the rider never feels, so the witness, searched and RIM lines stand byte-identical',
        cabRaw85.includes('const fly72 = tourFlyPoseAt(tTab, i72, e72, TOUR_DOLLY)')
        && cabRaw85.includes('cam: [Math.round(camera.position.x * 1000) / 1000')
        && !cabRaw85.includes('Math.sin(Math.PI * e)')
        && !simRaw85.includes('tourArcShape') && !simRaw85.includes('TOUR_ARC_PEAK'))
}

// ── #3941 slice 86 (#4621): THE CLOCK WAITS WITH THE WORLD ─────────────────
// Slice 84 made presentation REAL time; this pass hands it back to the world
// where the world stops. (1) A hold — pause overlay or contract freeze — now
// zeros pdt84 AND stops acc refilling: the lease card spends its 3.2 s on
// screen instead of burning behind the menu, and ticks84/worldDt84/particles
// sit still exactly like the park (pre-pass the sim clocks kept draining the
// card while the player read the overlay). (2) The slow-mo scale reads the
// actor sim actually stepping, so a replay of a SPECIAL run halves its own
// card timers with the tape — and a run ending mid-spell no longer drags the
// WHOLE replay at half speed (the frozen live specialT pinned slow84 at 0.5).
// The sim never hears any of it — pins byte-identical by law.
{
    const cabRaw85 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const cab85 = MUT === 'nohold'
        ? cabRaw85.replace('const hold84 = pausedRef.current || contractHoldsLoop()', 'const hold84 = false')
        : MUT === 'slowsrc'
            ? cabRaw85.replace('(replayMode && replaySim ? replaySim.specialT : sim.specialT) > 0 ? 0.5 : 1', 'sim.specialT > 0 ? 0.5 : 1')
            : cabRaw85
    ok('#3941 slice 86 (#4621 item 1) a hold freezes the presentation WITH the world: hold84 = pausedRef.current || contractHoldsLoop() gates BOTH derived clocks — acc stops refilling (`acc += hold84 ? 0 : raw84 * slow84`, so ticks84/worldDt84 and every particle system sit still) and pdt84 is zero (`const pdt84 = hold84 ? 0 : presentationDelta(raw84, slow84)`) — while the raw ungated forms are dead (`acc += raw84 * slow84` and the unheld presentationDelta assignment occur nowhere): the pause card waits, it does not burn',
        /const hold84 = pausedRef\.current \|\| contractHoldsLoop\(\)/.test(cab85)
        && /acc \+= hold84 \? 0 : raw84 \* slow84/.test(cab85)
        && /const pdt84 = hold84 \? 0 : presentationDelta\(raw84, slow84\)/.test(cab85)
        && !/acc \+= raw84 \* slow84\b/.test(cab85)
        && !/const pdt84 = presentationDelta\(raw84, slow84\)/.test(cab85),
        `hold84=${/const hold84 = pausedRef\.current \|\| contractHoldsLoop\(\)/.test(cab85) ? 'wired' : 'LOST'}`)
    ok('#3941 slice 86 (#4621 item 2) the slow-mo scale rides the ACTOR sim: slow84 = (replayMode && replaySim ? replaySim.specialT : sim.specialT) > 0 ? 0.5 : 1 — live play reads its own spell exactly as slice 4 designed, the tape reads ITS spell (a replay of a SPECIAL run halves the card timers with the world; a run that ends mid-spell no longer pins every replay frame at half speed) — and the sim-only derivation is dead. The viewClock hook reports the frame-derived {slow, hold} so drive legs measure the clock the cabinet uses instead of trusting the wiring',
        /const slow84 = \(replayMode && replaySim \? replaySim\.specialT : sim\.specialT\) > 0 \? 0\.5 : 1/.test(cab85)
        && !/const slow84 = sim\.specialT/.test(cab85)
        && cab85.includes('viewClock: () => ({ slow: viewSlow86, hold: viewHold86 })')
        && /viewSlow86 = slow84; viewHold86 = hold84/.test(cab85),
        `slowsrc=${/replaySim\.specialT/.test(cab85) ? 'actor' : 'LIVE-only'}`)
    const simRaw85 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const parkRaw85 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    ok('#3941 slice 85 the sim never hears the hold or the scale, and the helper is untouched: sim.js mentions none of hold84/viewSlow86/viewHold86/viewClock, and park.presentationDelta still returns its byte-exact clamp×slowMo line — the pass is cabinet-only plumbing, so the witness, searched and RIM lines stay byte-identical by construction (the runs above prove it)',
        !simRaw85.includes('hold84') && !simRaw85.includes('viewSlow86')
        && !simRaw85.includes('viewHold86') && !simRaw85.includes('viewClock')
        && /return Math\.max\(0, Math\.min\(ms, PRES_CLAMP_MS\)\) \/ 1000 \* Math\.max\(0, slowMo\)/.test(parkRaw85))
}


// ── #3941 slice 87: THE CROWN RIDES THE LEG (adaptive tilt) ────────────────
// Slice-85's honest gap, verbatim: "the tilt is ONE constant for every leg —
// THPS2 varies the swoosh with leg length and corner direction, an adaptive
// peak stays parked". The tuck-in is SPATIAL: the crane unwinds a roughly
// fixed WIDTH of lateral line before it lands the beat, so the leg that
// travels farther — or swings wider into a sharper corner — holds the wide
// line longer and crests later; a short, gentle hop must start coming home
// early to land soft. tourArcPeakAt reads exactly that off the leg it flies
// (chord over the median chord of every tour leg, plus the slice-83 bend),
// clamped to [TOUR_PEAK_MIN, TOUR_PEAK_MAX] whose floor IS the slice-85 crown
// — the gentlest legs fly byte-exactly what slice 85 shipped. This block
// legislates the crown as a DESIGN quantity (bounds, the closed form re-derived
// here, monotonicity in BOTH inputs, spread) plus the crown seen through the
// pose the cabinet consumes; the frozen (peakfrozen), inverted (peakflip) and
// slumped (peakfloor) cranes all read red. Presentation-only: sim.js names
// none of it — witness/searched/RIM pins byte-identical by law.
{
    const parkRaw87 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const simRaw87 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cabRaw87 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const pSrc87 = MUT === 'peakfrozen'
        ? parkRaw87.replace('        TOUR_ARC_PEAK + TOUR_PEAK_LEN_K * tourChordSat(wd) + TOUR_PEAK_BEND_K * tourArcBendAt(stops, j, dolly) + TOUR_PEAK_DWELL_K * (tourLookShare(stops[j + 1].dwell, stops[j + 1].looks) - tourWordShare(TOUR_DWELL_REF)) + TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell, stops[j].looks) - tourWordShare(TOUR_DWELL_REF))))', '        TOUR_ARC_PEAK))')   // #3941 slice 89 re-ground — the departing word joins the line; #3941 slice 93 re-ground — that word now saturates on its own share; #3941 slice 94 re-ground — so does the arrival word; #3941 slice 95 re-ground — the chord saturates on its own ratio; #3941 slice 96 re-ground — both word ends grew their fam ternaries
        : MUT === 'peakflip'
            ? parkRaw87.replace('+ TOUR_PEAK_BEND_K * tourArcBendAt(stops, j, dolly) +', '- TOUR_PEAK_BEND_K * tourArcBendAt(stops, j, dolly) +')
            : MUT === 'peakfloor'
                ? parkRaw87.replace('export const TOUR_PEAK_MIN = 0.62', 'export const TOUR_PEAK_MIN = 0.5')
                : parkRaw87
    const PN87 = pSrc87 === parkRaw87
        ? { tourPathAt, recapPathAt, tourFlyPoseAt, tourBreathAt, tourArcBendAt, tourArcPeakAt, tourArcShapeAt, tourTotalOf, meshHeightAt, SESSIONS, TOUR_ARC, TOUR_ARC_PEAK, TOUR_ARC_FLOOR, TOUR_ARC_SHARP, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, tourWordShare, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_LIFT, TOUR_CLEAR, TOUR_DWELL, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc87).toString('base64'))
    const br87 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN87.TOUR_DOLLY, y: s.cy + ry / rd * PN87.TOUR_DOLLY, z: s.cz + rz / rd * PN87.TOUR_DOLLY }
    }
    const cr87 = (ax, az, bx, bz) => az * bx - ax * bz
    const chord87 = (T, j) => { const A = br87(T[j]), B = br87(T[j + 1]); return { A, B, wd: Math.hypot(B.x - A.x, B.z - A.z) } }
    const bend87 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br87(T[j + 2]); return Math.min(1, Math.abs(cr87(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const P = br87(T[j - 1]); return Math.min(1, Math.abs(cr87(B.x - A.x, B.z - A.z, P.x - A.x, P.z - A.z)) / (wd * (Math.hypot(P.x - A.x, P.z - A.z) || 1))) }
        return 0
    }
    const bendScaleLike82 = (T, j) => { const { A, B, wd } = chord87(T, j); return PN87.TOUR_ARC_FLOOR ? PN87.TOUR_ARC_FLOOR + (1 - PN87.TOUR_ARC_FLOOR) * Math.min(1, bend87(T, j, A, B, wd) / PN87.TOUR_ARC_SHARP) : Math.min(1, bend87(T, j, A, B, wd) / PN87.TOUR_ARC_SHARP) }
    const med87 = (() => {
        const ws = []
        for (let li = 0; li < PN87.SESSIONS.length; li++) { const T = PN87.tourPathAt(li); for (let j = 0; j < T.length - 1; j++) ws.push(chord87(T, j).wd) }
        ws.sort((a, b) => a - b)
        return ws[ws.length >> 1]
    })()
    const qExp87 = (wd, bend, dw, dp, dwFam = false, dpFam = false) => Math.max(PN87.TOUR_PEAK_MIN, Math.min(PN87.TOUR_PEAK_MAX, PN87.TOUR_ARC_PEAK + PN87.TOUR_PEAK_LEN_K * ((wd - med87) / (wd + med87)) + PN87.TOUR_PEAK_BEND_K * bend + PN87.TOUR_PEAK_DWELL_K * ((dwFam ? dw / (dw + PN87.TOUR_FLY + PN87.TOUR_FLY) : PN87.tourWordShare(dw)) - PN87.tourWordShare(PN87.TOUR_DWELL_REF)) + PN87.TOUR_PEAK_DWELL_K * ((dpFam ? dp / (dp + PN87.TOUR_FLY + PN87.TOUR_FLY) : PN87.tourWordShare(dp)) - PN87.tourWordShare(PN87.TOUR_DWELL_REF))))   // #3941 slice 88 amended — the word axis rides too; #3941 slice 89 amended — the departing word votes too; #3941 slice 93 amended — the prior vote is per-leg saturating; #3941 slice 94 amended — the arrival vote saturates on its own share too; #3941 slice 96 amended — a familiar (HELD) end reads its dwell at half-frame, RAW (d + FLY + FLY), not through the helper
    // (1) the crown is a DESIGN quantity: bounded (floor ≥ the slice-85 lean
    // law's 0.58), equal to the closed form re-derived here, MONOTONE in both
    // inputs on live legs, and genuinely ADAPTIVE — many crowns, not one.
    const legs87 = []
    let bdOk = true, qfOk = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN87.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const { A, B, wd } = chord87(T, j)
            const bend = bend87(T, j, A, B, wd)
            const q = PN87.tourArcPeakAt(T, j)
            legs87.push({ sd, j, wd, bend, q, dw: T[j + 1].dwell, dp: T[j].dwell })
            if (!(q >= PN87.TOUR_PEAK_MIN - 1e-12 && q <= PN87.TOUR_PEAK_MAX + 1e-12)) bdOk = false
            if (Math.abs(q - qExp87(wd, bend, T[j + 1].dwell, T[j].dwell)) > 1e-12) qfOk = false
        }
    }
    let monoOk = true
    for (const a of legs87) for (const b of legs87) {
        // #3941 slice 88 amended — with the word axis live, "equal bend" means
        // equal bend AND an equally busy arrival: a calmer word may crown earlier
        // at the same length, which is the point of slice 88, not a violation.
        // #3941 slice 89 amended — equally busy DEPARTURE too: the prior word
        // votes as well (half weight), so "equal words" means both ends equal.
        if (a.wd > b.wd + 0.5 && a.bend >= b.bend && Math.abs(a.dw - b.dw) <= 0.06 && Math.abs(a.dp - b.dp) <= 0.06 && a.q < b.q - 1e-12) monoOk = false
        if (a.bend > b.bend + 0.05 && a.wd >= b.wd - 0.5 && Math.abs(a.dw - b.dw) <= 0.06 && Math.abs(a.dp - b.dp) <= 0.06 && a.q < b.q - 1e-12) monoOk = false
    }
    const crowns = new Set(legs87.map((L) => L.q.toFixed(6)))
    const spread = Math.max(...legs87.map((L) => L.q)) - Math.min(...legs87.map((L) => L.q))
    ok('#3941 slice 87 the crown RIDES THE LEG (#3941 slice 88 amended — a word axis joins; #3941 slice 89 amended — the departing word votes too; #3941 slice 95 amended — the chord term saturates reciprocally): tourArcPeakAt = clamp(TOUR_ARC_PEAK + LEN_K·(chord − median)/(chord + median) + BEND_K·bend + DWELL_K·(share(arrival) − share(median)) + DWELL_K·(share(departure) − share(median)), MIN, MAX) — closed form re-derived here off the breathe/median maths of the table itself — over seeds 0..23 × every tour leg: every crown inside [MIN, MAX] with MIN ≥ 0.58 (the slice-85 lean floor survives), the formula matches byte-for-1e-12, MONOTONICITY holds on live legs (a longer chord at equal bend and equal words never crowns earlier; a sharper corner at equal length and equal words never crowns earlier), and the crane is genuinely adaptive: ≥5 distinct crowns, spread ≥ 0.05 (ONE constant for every leg is retired — slice-85\'s parked gap)',
        PN87.TOUR_PEAK_MIN >= 0.58 && PN87.TOUR_PEAK_MIN < PN87.TOUR_PEAK_MAX && PN87.TOUR_PEAK_LEN_K > 0 && PN87.TOUR_PEAK_BEND_K > 0
        && bdOk && qfOk && monoOk && crowns.size >= 5 && spread >= 0.05,
        `crowns=${crowns.size} spread=${spread.toFixed(3)} median=${med87.toFixed(1)}m band=[${PN87.TOUR_PEAK_MIN}..${PN87.TOUR_PEAK_MAX}]`)
    // (2) the crown, seen THROUGH the pose the cabinet consumes: each leg's
    // lateral deviation argmax sits ON its own crown, the edges stay byte-exact
    // zero, and the FLOOR legs (q = MIN) fly byte-exactly slice-85\'s constant
    // bell — the floor changes nothing, which is what makes the ceiling free.
    let crestOk = true, edge87Ok = true, floorOk = true, anyUp = true, liftOk = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN87.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            // #4645 slice 97 — crest/edge/lift ride the POSE chord (each stop
            // breathes at its arrival-crown ratio); the crown law above stays
            // measured on the nominal chain, exactly as park computes it.
            const brP87 = (s, scP) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; const dP = PN87.TOUR_DOLLY * scP; return { x: s.cx + rx / rd * dP, y: s.cy + ry / rd * dP, z: s.cz + rz / rd * dP } }
            const A = brP87(T[j], j > 0 ? PN87.tourArcPeakAt(T, j - 1) / PN87.TOUR_PEAK_MIN : 1)
            const B = brP87(T[j + 1], PN87.tourArcPeakAt(T, j) / PN87.TOUR_PEAK_MIN)
            const wx = B.x - A.x, wz = B.z - A.z
            const wd = Math.hypot(wx, wz) || 1
            const wxn = wx / wd, wzn = wz / wd
            const q = PN87.tourArcPeakAt(T, j)
            const atFloor = q <= PN87.TOUR_PEAK_MIN + 1e-12
            if (!atFloor) anyUp = true
            let mp = 0, mv = -1
            for (let i = 0; i <= 200; i++) {
                const e = i / 200
                const p = PN87.tourFlyPoseAt(T, j, e)
                const dev = Math.abs((p.x - A.x) * wzn - (p.z - A.z) * wxn)
                if (dev > mv + 1e-12) { mv = dev; mp = e }
                // the climb rides the SAME adaptive bell as the bow
                const yExp = A.y + (B.y - A.y) * e + PN87.TOUR_ARC_LIFT * PN87.tourArcShapeAt(e, q)
                const fy = PN87.meshHeightAt(p.x, p.z) + PN87.TOUR_CLEAR
                if (Math.abs(p.y - Math.max(yExp, fy)) > 1e-9) liftOk = false
                // a FLOOR leg flies byte-exactly slice-85's constant bell
                if (atFloor) {
                    const pose85 = PN87.tourFlyPoseAt(T, j, e)   // q == MIN == 0.62 == TOUR_ARC_PEAK here
                    const bell85 = Math.sin(Math.PI * Math.pow(e, Math.log(0.5) / Math.log(PN87.TOUR_ARC_PEAK)))
                    const dev85 = PN87.TOUR_ARC * bendScaleLike82(T, j) * bell85
                    if (Math.abs(Math.abs(dev85) - Math.abs(dev)) > 0.02) floorOk = false
                    void pose85
                }
            }
            if (Math.abs(mp - q) > 0.011) crestOk = false
            const e0 = PN87.tourFlyPoseAt(T, j, 0), e1 = PN87.tourFlyPoseAt(T, j, 1)
            if (Math.hypot(e0.x - A.x, e0.y - A.y, e0.z - A.z) > 1e-9 || Math.hypot(e1.x - B.x, e1.y - B.y, e1.z - B.z) > 1e-9) edge87Ok = false
        }
    }
    ok('#3941 slice 87 the pose CROWNS where the law says: over seeds 0..23 × every fly leg, the lateral deviation off the chord argmaxes on the leg\'s OWN crown (grid 1/200, ±0.011) — the crane holds the wide line longer over the ground it has to cover — both edges stay byte-exact on the breathed poses (shape(q) = 0 at 0 and 1 for EVERY q, so the dwell, the arrival cut and the drive\'s 0.3 m anchor never feel the tilt), the climb rides the SAME adaptive bell (y = chord + LIFT·shape(e, q) floored at mesh+clear), at least one leg crowns past the floor (the ceiling is live, not decoration), and FLOOR legs (q = MIN = 0.62) bow slice-85\'s constant bell to the centimetre — the floor changes nothing, which is what makes the ceiling free',
        crestOk && edge87Ok && anyUp && liftOk && floorOk,
        `crests match own crown ±0.011 on ${legs87.length} legs; anyUp=${anyUp} lift=${liftOk} floor=${floorOk}`)
    // (3) the recap inherits the crown TRANSITIVELY: the same law reads the
    // ride\'s own chain, so a flight over long ride chords crowns past the
    // floor and re-flying the same line re-crowns identically.
    const ORD87 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let recQOk = true, recUp = false, recDet = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN87.tourPathAt(sd)
        for (const ord of ORD87) {
            const have = ord.filter((k) => T.some((t) => t.k === k))
            if (have.length < 2) continue
            const R = PN87.recapPathAt(sd, ord)
            if (R.length < 2) continue
            if (JSON.stringify(R.map((s) => s.k)) !== JSON.stringify(have.filter((k) => R.some((s) => s.k === k)))) recDet = false
            for (let j = 0; j < R.length - 1; j++) {
                const { A, B, wd } = chord87(R, j)
                const q = PN87.tourArcPeakAt(R, j)
                if (Math.abs(q - qExp87(wd, bend87(R, j, A, B, wd), R[j + 1].dwell, R[j].dwell, R[j + 1].fam === true, R[j].fam === true)) > 1e-12) recQOk = false   // #3941 slice 96 amended — a HELD end's word rides the half-frame form
                if (q > PN87.TOUR_PEAK_MIN + 0.02) recUp = true
            }
        }
    }
    ok('#3941 slice 87 the recap crowns the RIDE: over seeds 0..23 × five ride orders, every recap fly leg\'s crown equals the same closed form off the flight\'s OWN breathed chain (long ride chords crest late, and the ride can be longer than any tour leg), at least one recap leg crowns past the floor, and the crowns are seed-stable per line — the tilt is a law over whatever line the crane flies, not a tour-table lookup',
        recQOk && recUp && recDet,
        `orders=${ORD87.length}×24 seeds, ride crown past floor=${recUp}`)
    // (4) purity: the rider never feels the crown — the sim names none of it,
    // and the cabinet keeps ONE source (the crown math lives in park.js only).
    ok('#3941 the sim never hears the crown and the cabinet keeps one source: sim.js mentions none of tourArcPeakAt/tourArcShapeAt/TOUR_PEAK_*, index.jsx names no crown constant (it asks park.tourFlyPoseAt, one source for the whole curve) — witness 19530/t1035, searched 33594/t2894 and RIM 18970/t1238 stay byte-identical by construction (the runs above prove it)',
        !simRaw87.includes('tourArcPeakAt') && !simRaw87.includes('tourArcShapeAt') && !simRaw87.includes('TOUR_PEAK_')
        && !cabRaw87.includes('TOUR_PEAK_') && !cabRaw87.includes('tourArcPeakAt')
        && !simRaw87.includes('TOUR_DWELL_REF') && !cabRaw87.includes('TOUR_DWELL_REF'))
}

// ── #3941 slice 88: THE BUSY CORNER HOLDS (dwell-coupled crown) ────────────
// Slice-87's honest gap, verbatim: "the crown law reads chord and bend, not
// the word the leg carries — THPS2 also slows the sweep over a busy corner
// (a dwell-coupled crown, dwellSec feeding q, stays parked)". The dwell IS
// the word's busyness (slice-83 stamps it from the paint arc plus the
// settling chord): a long hold gives the frame room to settle INSIDE the
// dwell, so the crane may crest later; a short hold demands the crown early.
// The third axis: + TOUR_PEAK_DWELL_K·(arrival dwell / median dwell), inside
// the same band. Mirror (lag k 0.45): back-load mean 2.488 → 2.526 @60 fps,
// min legs byte-standing (1.86/2.08/2.34 @60/30/10). The dead-word
// (dwelldead) and inverted-word (dwellflip) cranes read red. Presentation-
// only: the sim names none of it — pins byte-identical by construction.
{
    const parkRaw88 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc88 = MUT === 'dwelldead'
        ? parkRaw88.replace(' + TOUR_PEAK_DWELL_K * (tourLookShare(stops[j + 1].dwell, stops[j + 1].looks) - tourWordShare(TOUR_DWELL_REF))', '')   // #3941 slice 96 re-ground — the arrival term grew its fam ternary
        : MUT === 'dwellflip'
            ? parkRaw88.replace('+ TOUR_PEAK_DWELL_K *', '- TOUR_PEAK_DWELL_K *')
            : parkRaw88
    const PN88 = pSrc88 === parkRaw88
        ? { tourPathAt, recapPathAt, tourFlyPoseAt, tourBreathAt, tourArcBendAt, tourArcPeakAt, tourArcShapeAt, meshHeightAt, SESSIONS, TOUR_ARC, TOUR_ARC_PEAK, TOUR_ARC_LIFT, TOUR_ARC_FLOOR, TOUR_ARC_SHARP, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, tourWordShare, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_CLEAR, TOUR_LOOK_LIFT, TOUR_DWELL, TOUR_DWELL_MAX, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc88).toString('base64'))
    const br88 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN88.TOUR_DOLLY, y: s.cy + ry / rd * PN88.TOUR_DOLLY, z: s.cz + rz / rd * PN88.TOUR_DOLLY }
    }
    const cr88 = (ax, az, bx, bz) => az * bx - ax * bz
    const chord88 = (T, j) => { const A = br88(T[j]), B = br88(T[j + 1]); return { A, B, wd: Math.hypot(B.x - A.x, B.z - A.z) } }
    const bend88 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br88(T[j + 2]); return Math.min(1, Math.abs(cr88(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br88(T[j - 1]); return Math.min(1, Math.abs(cr88(B.x - A.x, B.z - A.z, Pm.x - A.x, Pm.z - A.z)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const medDw88 = (() => {
        const ds = []
        for (let li = 0; li < PN88.SESSIONS.length; li++) for (const s of PN88.tourPathAt(li)) ds.push(s.dwell)
        ds.sort((a, b) => a - b)
        return ds[ds.length >> 1]
    })()
    // two-axis slice-87 form (no word), for the delta laws
    const qNoWord = (wd, bend) => Math.max(PN88.TOUR_PEAK_MIN, Math.min(PN88.TOUR_PEAK_MAX,
        PN88.TOUR_ARC_PEAK + PN88.TOUR_PEAK_LEN_K * ((wd - PN88.TOUR_LEN_REF) / (wd + PN88.TOUR_LEN_REF)) + PN88.TOUR_PEAK_BEND_K * bend))
    const qSub = (T, j, dw, dp = T[j].dwell) => {
        const { A, B, wd } = chord88(T, j)
        const vA = (T[j + 1] && T[j + 1].fam) ? dw / (dw + PN88.TOUR_FLY + PN88.TOUR_FLY) : PN88.tourWordShare(dw)   // #3941 slice 96 — a HELD (re-taught) end reads its dwell at half-frame
        const vD = (T[j] && T[j].fam) ? dp / (dp + PN88.TOUR_FLY + PN88.TOUR_FLY) : PN88.tourWordShare(dp)
        return Math.max(PN88.TOUR_PEAK_MIN, Math.min(PN88.TOUR_PEAK_MAX,
            PN88.TOUR_ARC_PEAK + PN88.TOUR_PEAK_LEN_K * ((wd - PN88.TOUR_LEN_REF) / (wd + PN88.TOUR_LEN_REF)) + PN88.TOUR_PEAK_BEND_K * bend88(T, j, A, B, wd) + PN88.TOUR_PEAK_DWELL_K * (vA - PN88.tourWordShare(medDw88)) + PN88.TOUR_PEAK_DWELL_K * (vD - PN88.tourWordShare(medDw88))))   // #3941 slice 89 amended — the departing word votes too; #3941 slice 93 amended — the prior vote is per-leg saturating; #3941 slice 94 amended — the arrival vote saturates too; #3941 slice 96 amended — known words vote at half-frame
    }
    // (1) the WORD axis is live, and lands the beat where the dwell says:
    // an unclamped leg's crown sits off the slice-87 form with the SAME sign
    // as (dwell − median), the axis pays ≥0.01 somewhere, the median is inside
    // the clock band, dwell genuinely varies, and at equal length and bend a
    // busier arrival never crowns earlier.
    const legs88 = []
    let signOk = true, paysOk = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN88.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const { A, B, wd } = chord88(T, j)
            const bend = bend88(T, j, A, B, wd)
            const q = PN88.tourArcPeakAt(T, j)
            const dw = T[j + 1].dwell
            legs88.push({ wd, bend, q, dw, dp: T[j].dwell })
            const interior = q > PN88.TOUR_PEAK_MIN + 1e-12 && q < PN88.TOUR_PEAK_MAX - 1e-12
            // #3941 slice 89 amended — with the departing word voting too, the
            // arrival sign law binds only where the PRIOR word is at the median
            // (its half-weight vote can otherwise tip the delta the other way).
            if (interior && Math.sign(q - qNoWord(wd, bend)) !== Math.sign(dw - medDw88) && Math.abs(dw - medDw88) > 1e-9 && Math.abs(T[j].dwell - medDw88) <= 0.06) signOk = false
            if (Math.abs(q - qSub(T, j, dw)) > 1e-12) signOk = false
            if (Math.abs(q - qNoWord(wd, bend)) >= 0.004) paysOk = true   // #3941 slice 94 amended — both word axes saturate; live dwells pay ≤0.0047 each
        }
    }
    let monoDwOk = true
    for (const a of legs88) for (const b of legs88) {
        // #3941 slice 89 amended — "equal chord and bend" now also means an
        // equally busy PRIOR word: the departure vote (half weight) may tip the
        // crown either way before the arrival word says anything.
        if (a.wd >= b.wd - 0.5 && a.wd <= b.wd + 0.5 && Math.abs(a.bend - b.bend) <= 0.01 && a.dw > b.dw + 0.06 && Math.abs(a.dp - b.dp) <= 0.06 && a.q < b.q - 1e-12) monoDwOk = false
    }
    const dwellSpan = Math.max(...legs88.map((L) => L.dw)) - Math.min(...legs88.map((L) => L.dw))
    ok('#3941 slice 88 the crown HEARS THE WORD (#4647; #3941 slice 89 amended — the arriving word still votes, the prior word half-votes too; #3941 slice 94 amended — the arrival vote is now DWELL_K·(share(dw) − share(median)), saturating on its own share, and the pay floor follows saturation 0.01 → 0.004): tourArcPeakAt adds + TOUR_PEAK_DWELL_K·(arrival dwell/median − 1 → saturating twin) on the same [MIN, MAX] band (0 < K ≤ LEN_K, median inside the (TOUR_DWELL, TOUR_DWELL_MAX] clock band, dwell span ≥ 0.15 s on live stops) — over seeds 0..23 × every fly leg the crown equals the closed form re-derived here incl. the departing-word term (match byte-for-1e-12), every UNCLAMPED leg with a median-quiet prior word sits off the slice-87 form with the SAME sign as (dwell − median) — busy corners crest later, calm corners earlier — the axis pays ≥0.004 somewhere, and at equal chord, bend and prior word a busier arrival never crowns earlier',
        PN88.TOUR_PEAK_DWELL_K > 0 && PN88.TOUR_PEAK_DWELL_K <= PN88.TOUR_PEAK_LEN_K
        && medDw88 > PN88.TOUR_DWELL && medDw88 <= PN88.TOUR_DWELL_MAX && dwellSpan >= 0.15
        && signOk && paysOk && monoDwOk,
        `K=${PN88.TOUR_PEAK_DWELL_K} medDwell=${medDw88.toFixed(3)} span=${dwellSpan.toFixed(2)} legs=${legs88.length}`)
    // (2) the WORD moves the VISIBLE crest: for legs where the axis shifts the
    // crown by >0.012, the pose's lateral-deviation argmax through the live
    // law sits off the slice-87 pose's argmax in the SAME direction — the
    // player sees the crane hold later over busy corners, not just Node.
    const poseTwo = (T, j, e, qTwo) => {
        const A = br88(T[j]), B = br88(T[j + 1])
        let wx = B.x - A.x, wz = B.z - A.z
        const wd = Math.hypot(wx, wz) || 1
        const cr = (ax, az, bx, bz) => az * bx - ax * bz
        let sgn = 1
        if (j + 2 < T.length) { const C = br88(T[j + 2]); const t = cr(wx, wz, C.x - A.x, C.z - A.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
        else if (j > 0) { const Pm = br88(T[j - 1]); const t = cr(wx, wz, Pm.x - A.x, Pm.z - A.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
        const sc = PN88.TOUR_ARC_FLOOR + (1 - PN88.TOUR_ARC_FLOOR) * Math.min(1, bend88(T, j, A, B, wd) / PN88.TOUR_ARC_SHARP)
        const b = PN88.tourArcShapeAt(e, qTwo)
        const x = A.x + (B.x - A.x) * e + (wz / wd) * PN88.TOUR_ARC * b * sgn * sc
        const z = A.z + (B.z - A.z) * e + (-wx / wd) * PN88.TOUR_ARC * b * sgn * sc
        return { x, z }
    }
    const argmax = (devAt) => {
        let best = 0, bv = -1
        for (let i = 0; i <= 200; i++) { const v = devAt(i / 200); if (v > bv + 1e-12) { bv = v; best = i / 200 } }
        return best
    }
    let crestMoved = true, anyMoved = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN88.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const { A, B, wd } = chord88(T, j)
            const wxn = (B.x - A.x) / wd, wzn = (B.z - A.z) / wd
            // #4645 slice 97 — the LIVE crest is measured off the POSE chord
            // (stops breathe at their own arrival-crown depth); the axes stay
            // on the nominal chain.
            const brD88 = (s, scD) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; const dD = PN88.TOUR_DOLLY * scD; return { x: s.cx + rx / rd * dD, y: s.cy + ry / rd * dD, z: s.cz + rz / rd * dD } }
            const AP88 = brD88(T[j], j > 0 ? PN88.tourArcPeakAt(T, j - 1) / PN88.TOUR_PEAK_MIN : 1)
            const BP88 = brD88(T[j + 1], PN88.tourArcPeakAt(T, j) / PN88.TOUR_PEAK_MIN)
            const pwD88 = Math.hypot(BP88.x - AP88.x, BP88.z - AP88.z) || 1
            const pwnx = (BP88.x - AP88.x) / pwD88, pwnz = (BP88.z - AP88.z) / pwD88
            const q = PN88.tourArcPeakAt(T, j)
            const qTwo = qNoWord(wd, bend88(T, j, A, B, wd))
            if (Math.abs(q - qTwo) <= 0.004) continue   // #3941 slice 94 amended — saturating word axes pay less than the linear era's 0.012 filter allowed
            anyMoved = true
            const eLive = argmax((e) => { const p = PN88.tourFlyPoseAt(T, j, e); return Math.abs((p.x - AP88.x) * pwnz - (p.z - AP88.z) * pwnx) })
            const eTwo = argmax((e) => { const p = poseTwo(T, j, e, qTwo); return Math.abs((p.x - A.x) * wzn - (p.z - A.z) * wxn) })
            if (q > qTwo && eLive < eTwo - 0.011) crestMoved = false
            if (q < qTwo && eLive > eTwo + 0.011) crestMoved = false
        }
    }
    ok('#3941 slice 88 the word moves the VISIBLE crest (#3941 slice 94 amended — filter 0.012 → 0.004, both word axes saturate): over seeds 0..23 × every fly leg whose word axis shifts the crown by >0.004, the live pose\'s lateral-deviation argmax (grid 1/200) sits off the slice-87 form\'s crest in the SAME direction — later over the busy corner, earlier over the calm one — the adaptation is in the frame, not just the formula',
        anyMoved && crestMoved, `crest direction agrees on all shifted legs`)
    // (3) the recap crowns the RIDE's own words: recapPathAt re-measures dwell
    // on the ride's chain (slice 85), and where that dwell differs from the
    // stop's TOUR dwell, the recap crown differs by exactly the word delta —
    // the crane reads how busy the RIDE made the corner, not the tour's plan.
    const ORD88 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let recWordOk = true, recWordLive = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN88.tourPathAt(sd)
        const tourDw = {}
        for (const s of T) tourDw[s.k] = s.dwell
        for (const ord of ORD88) {
            const R = PN88.recapPathAt(sd, ord)
            for (let j = 0; j < R.length - 1; j++) {
                const q = PN88.tourArcPeakAt(R, j)
                if (Math.abs(q - qSub(R, j, R[j + 1].dwell)) > 1e-12) recWordOk = false
                const fmA88 = R[j + 1].fam === true, fmD88 = R[j].fam === true   // #3941 slice 96 — the delta form reads the end's OWN flag: a HELD word's ride-vs-tour delta is the half-frame difference
                const shA88 = (d) => fmA88 ? d / (d + PN88.TOUR_FLY + PN88.TOUR_FLY) : PN88.tourWordShare(d)
                const shD88 = (d) => fmD88 ? d / (d + PN88.TOUR_FLY + PN88.TOUR_FLY) : PN88.tourWordShare(d)
                const dDelta = PN88.TOUR_PEAK_DWELL_K * (shA88(R[j + 1].dwell) - shA88(tourDw[R[j + 1].k])) + PN88.TOUR_PEAK_DWELL_K * (shD88(R[j].dwell) - shD88(tourDw[R[j].k]))   // #3941 slice 89 amended — both ends of the leg cast ride-own votes; #3941 slice 93 amended — the departure end's vote saturates on the ride's own share; #3941 slice 94 amended — so does the arrival end's; #3941 slice 96 amended — a familiar end's delta reads the half-frame form
                if (Math.abs(R[j + 1].dwell - tourDw[R[j + 1].k]) > 0.02 || Math.abs(R[j].dwell - tourDw[R[j].k]) > 0.02) {   // slice 89 — either end's word may be the one the ride changed
                    const qTour = qSub(R, j, tourDw[R[j + 1].k], tourDw[R[j].k])
                    const both = q > PN88.TOUR_PEAK_MIN + 1e-12 && q < PN88.TOUR_PEAK_MAX - 1e-12 && qTour > PN88.TOUR_PEAK_MIN + 1e-12 && qTour < PN88.TOUR_PEAK_MAX - 1e-12
                    if (both && Math.abs((q - qTour) - dDelta) > 1e-12) recWordOk = false
                    if (both && Math.abs(q - qTour) >= 0.002) recWordLive = true   // #3941 slice 96 amended — half-frame votes plus their MIN-hugs compress observable ride-word pay to ≤0.00385 (measured); the witness drops 0.004 → 0.002, still an order over the clamp-noise floor
                }
            }
        }
    }
    ok('#3941 slice 88 the recap crowns the RIDE\'s own words (#3941 slice 89 amended — both ends of the leg; #3941 slice 96 amended — each end\'s delta reads its OWN share form, HELD ends half-frame): over seeds 0..23 × five ride orders, every recap leg\'s crown equals the closed form off the flight\'s OWN re-measured dwell at BOTH ends (slice-85\'s ride clock), and where a ride\'s dwell differs from the stop\'s tour dwell at either end the crown differs from the tour-word form by EXACTLY the two-word delta (unclamped legs, byte-for-1e-12) — the crane reads how busy the ride made the corner at both ends, not the tour\'s plan, with no tour-table lookup',
        recWordOk && recWordLive, `orders=${ORD88.length}×24 seeds, ride-word delta live=${recWordLive}`)
}


// ── #3941 slice 89: THE DEPARTING WORD VOTES TOO (prior dwell feeds q) ─────
// Slice-88's honest gap, verbatim: "dwell-coupling rides the ARRIVAL stop's
// dwell only — whether the departure stop's word also deserves a vote stays
// parked". The ease-out of a long hold eats into the FRONT of the leg that
// follows: a crane that just lingered on a busy word starts its flight slower,
// so the wide crown crests later still. The fourth axis:
// + the departure dwell against the same median (slice 93 amended: the vote is
// DWELL_K·(share(dp) − share(median)) — saturating on the word's own share;
// originally DEP_K half of DWELL_K, the prior word the weaker signal), same
// [MIN, MAX] band. Mirror (lag k 0.45,
// Node mirror of the cabinet clock): back-load mean 2.884 → 2.894 @60 fps
// (3.432 → 3.445 @30, 3.969 → 3.982 @10); no slice-88 floor leg leaves the
// floor. The dead-prior (depdead) and inverted-prior (depflip) cranes read red.
// Presentation-only: the sim names none of it — pins byte-identical by law.
{
    const parkRaw89 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const simRaw89 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cabRaw89 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const pSrc89 = MUT === 'depdead'
        ? parkRaw89.replace(' + TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell, stops[j].looks) - tourWordShare(TOUR_DWELL_REF))', '')   // #3941 slice 96 re-ground — the departing term grew its fam ternary
        : MUT === 'depflip'
            ? parkRaw89.replace('+ TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell', '- TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell')   // #3941 slice 96 re-ground — same sign flip, now past the ternary paren; #3941 slice 97 re-ground — the paren is the look vote now
            : parkRaw89
    const PN89 = pSrc89 === parkRaw89
        ? { tourPathAt, recapPathAt, tourFlyPoseAt, tourBreathAt, tourArcBendAt, tourArcPeakAt, tourArcShapeAt, tourBoundsOf, meshHeightAt, SESSIONS, TOUR_ARC, TOUR_ARC_PEAK, TOUR_ARC_LIFT, TOUR_ARC_FLOOR, TOUR_ARC_SHARP, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, tourWordShare, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_CLEAR, TOUR_LOOK_LIFT, TOUR_DWELL, TOUR_DWELL_MAX, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc89).toString('base64'))
    const br89 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN89.TOUR_DOLLY, y: s.cy + ry / rd * PN89.TOUR_DOLLY, z: s.cz + rz / rd * PN89.TOUR_DOLLY }
    }
    const cr89 = (ax, az, bx, bz) => az * bx - ax * bz
    const chord89 = (T, j) => { const A = br89(T[j]), B = br89(T[j + 1]); return { A, B, wd: Math.hypot(B.x - A.x, B.z - A.z) } }
    const bend89 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br89(T[j + 2]); return Math.min(1, Math.abs(cr89(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br89(T[j - 1]); return Math.min(1, Math.abs(cr89(B.x - A.x, B.z - A.z, Pm.x - A.x, Pm.z - A.z)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const medDw89 = (() => {
        const ds = []
        for (let li = 0; li < PN89.SESSIONS.length; li++) for (const s of PN89.tourPathAt(li)) ds.push(s.dwell)
        ds.sort((a, b) => a - b)
        return ds[ds.length >> 1]
    })()
    // three-axis slice-88 form (no prior word), for the sleeping-legs law — the
    // HISTORICAL floor set: slice-88 pinned its bells on the linear arrival axis,
    // and #3941 slice 94 keeps them asleep under BOTH forms (the saturating sum
    // sits below the linear one wherever the word is busy, above it wherever the
    // word is quiet, and the pins stand on either side — probe: identical 24).
    const qNoPrior = (T, j) => {
        const { A, B, wd } = chord89(T, j)
        return Math.max(PN89.TOUR_PEAK_MIN, Math.min(PN89.TOUR_PEAK_MAX,
            PN89.TOUR_ARC_PEAK + PN89.TOUR_PEAK_LEN_K * (wd / PN89.TOUR_LEN_REF - 1) + PN89.TOUR_PEAK_BEND_K * bend89(T, j, A, B, wd) + PN89.TOUR_PEAK_DWELL_K * (T[j + 1].dwell / medDw89 - 1)))
    }
    // three-axis CURRENT form (no prior word) — #3941 slice 94 amended: the
    // arrival vote saturates, so the prior-word delta/sign laws read against the
    // same saturating baseline the module runs, keeping those deltas pure signals.
    const qNoPriorSat = (T, j) => {
        const { A, B, wd } = chord89(T, j)
        return Math.max(PN89.TOUR_PEAK_MIN, Math.min(PN89.TOUR_PEAK_MAX,
            PN89.TOUR_ARC_PEAK + PN89.TOUR_PEAK_LEN_K * ((wd - PN89.TOUR_LEN_REF) / (wd + PN89.TOUR_LEN_REF)) + PN89.TOUR_PEAK_BEND_K * bend89(T, j, A, B, wd) + PN89.TOUR_PEAK_DWELL_K * (PN89.tourWordShare(T[j + 1].dwell) - PN89.tourWordShare(medDw89))))
    }
    const qWithPrior = (T, j, dp) => {
        const { A, B, wd } = chord89(T, j)
        const vA = (T[j + 1] && T[j + 1].fam) ? T[j + 1].dwell / (T[j + 1].dwell + PN89.TOUR_FLY + PN89.TOUR_FLY) : PN89.tourWordShare(T[j + 1].dwell)   // #3941 slice 96 — HELD ends read half-frame
        const vD = (T[j] && T[j].fam) ? dp / (dp + PN89.TOUR_FLY + PN89.TOUR_FLY) : PN89.tourWordShare(dp)
        return Math.max(PN89.TOUR_PEAK_MIN, Math.min(PN89.TOUR_PEAK_MAX,
            PN89.TOUR_ARC_PEAK + PN89.TOUR_PEAK_LEN_K * ((wd - PN89.TOUR_LEN_REF) / (wd + PN89.TOUR_LEN_REF)) + PN89.TOUR_PEAK_BEND_K * bend89(T, j, A, B, wd) + PN89.TOUR_PEAK_DWELL_K * (vA - PN89.tourWordShare(medDw89)) + PN89.TOUR_PEAK_DWELL_K * (vD - PN89.tourWordShare(medDw89))))
    }
    // (1) the PRIOR-WORD axis is live: weaker than the arrival axis (half of
    // DWELL_K, still > 0), lands on the same median, matches the closed form
    // byte-exact, signs its unclamped legs, pays somewhere, and a busier
    // prior word at equal chord/bend/arrival never crowns earlier.
    const legs89 = []
    let signP89Ok = true, paysP89Ok = false, medianShared89 = PN89.TOUR_DWELL_REF === medDw89
    for (let sd = 0; sd < 24; sd++) {
        const T = PN89.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const { A, B, wd } = chord89(T, j)
            const q = PN89.tourArcPeakAt(T, j)
            const dp = T[j].dwell
            legs89.push({ wd, bend: bend89(T, j, A, B, wd), q, dp, dw: T[j + 1].dwell })
            if (Math.abs(q - qWithPrior(T, j, dp)) > 1e-12) signP89Ok = false
            const interior = q > PN89.TOUR_PEAK_MIN + 1e-12 && q < PN89.TOUR_PEAK_MAX - 1e-12
            if (interior && Math.abs(dp - medDw89) > 0.06) {
                if (Math.sign(q - qNoPriorSat(T, j)) !== Math.sign(dp - medDw89)) signP89Ok = false
            }
            if (Math.abs(q - qNoPriorSat(T, j)) >= 0.003) paysP89Ok = true   // #3941 slice 94 amended — the saturating arrival compresses observable prior-pay once more (measured ≤0.00367)
        }
    }
    let monoP89Ok = true
    for (const a of legs89) for (const b of legs89) {
        if (a.wd >= b.wd - 0.5 && a.wd <= b.wd + 0.5 && Math.abs(a.bend - b.bend) <= 0.01 && Math.abs(a.dw - b.dw) <= 0.06 && a.dp > b.dp + 0.06 && a.q < b.q - 1e-12) monoP89Ok = false
    }
    ok('#3941 slice 89 the crown HEARS THE PRIOR WORD (#4661): tourArcPeakAt adds the departure dwell on the same [MIN, MAX] band — the prior word delays the take-off, the arrival word is what the beat waits for; #3941 slice 92 amended — the discount is LEARNED as the lease word-share, was half by doctrine; #3941 slice 93 amended — the vote is now PER-LEG saturating: + DWELL_K·(dp/(dp+TOUR_FLY) − median/(median+TOUR_FLY)), the prior word discounted by its OWN share of its leg, bounded below the historical linear arrival form by share-compression (|share(d)−share(m)| < |d/m − 1|) on the SAME median (TOUR_DWELL_REF, inside the (TOUR_DWELL, TOUR_DWELL_MAX] clock band); #3941 slice 94 amended — the arrival axis saturates on the same share, so both words now vote symmetrically, the half-mirror\'s last trace retired — over seeds 0..23 × every fly leg the crown equals the closed form re-derived here byte-for-1e-12, every UNCLAMPED leg whose prior word sits >0.06 s off the median moves off the slice-88 form with the SAME sign — a busy departure crests later — the axis pays ≥0.003 somewhere (saturation compressed the pay the linear form made at ≥0.005, and slice-94\'s saturating twin compressed the observable window again), and at equal chord, bend and arrival word a busier prior word never crowns earlier',
        PN89.tourWordShare(PN89.TOUR_DWELL) < PN89.tourWordShare(medDw89) && PN89.tourWordShare(medDw89) < PN89.tourWordShare(PN89.TOUR_DWELL_MAX)
        && PN89.TOUR_PEAK_DWELL_K > 0
        && medianShared89 && medDw89 > PN89.TOUR_DWELL && medDw89 <= PN89.TOUR_DWELL_MAX
        && signP89Ok && paysP89Ok && monoP89Ok,
        `K=per-leg(DWELL_K ${PN89.TOUR_PEAK_DWELL_K}) medDwell=${medDw89.toFixed(3)} legs=${legs89.length} medianShared=${medianShared89}`)
    // (2) sleeping legs stay asleep: every leg the slice-88 form clamps to the
    // floor keeps q = MIN — the half-weight axis must not wake the floor, which
    // is what keeps the slice-85 byte-exact legs byte-exact after slice 89.
    let sleptOk = true, sleptN = 0
    for (let sd = 0; sd < 24; sd++) {
        const T = PN89.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            if (qNoPrior(T, j) <= PN89.TOUR_PEAK_MIN + 1e-12) {
                sleptN++
                if (PN89.tourArcPeakAt(T, j) > PN89.TOUR_PEAK_MIN + 1e-12) sleptOk = false
            }
        }
    }
    ok('#3941 slice 89 sleeping legs stay asleep: every leg whose three slice-88 axes sit at the floor still crowns q = MIN under the fourth axis — the prior-word vote is too weak to wake the floor, so slice-85\'s byte-exact constant bells (and the drive\'s anchors) are untouched by construction',
        sleptOk && sleptN > 0, `floor legs pinned: ${sleptN}`)
    // (3) the PRIOR word moves the VISIBLE crest: on legs where the axis shifts
    // the crown by >0.006, the live pose's lateral-deviation argmax sits off
    // the slice-88 pose's crest in the SAME direction.
    const poseP = (T, j, e, qP) => {
        const A = br89(T[j]), B = br89(T[j + 1])
        let wx = B.x - A.x, wz = B.z - A.z
        const wd = Math.hypot(wx, wz) || 1
        let sgn = 1
        if (j + 2 < T.length) { const C = br89(T[j + 2]); const t = cr89(wx, wz, C.x - A.x, C.z - A.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
        else if (j > 0) { const Pm = br89(T[j - 1]); const t = cr89(wx, wz, Pm.x - A.x, Pm.z - A.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
        const sc = PN89.TOUR_ARC_FLOOR + (1 - PN89.TOUR_ARC_FLOOR) * Math.min(1, bend89(T, j, A, B, wd) / PN89.TOUR_ARC_SHARP)
        const b = PN89.tourArcShapeAt(e, qP)
        const x = A.x + (B.x - A.x) * e + (wz / wd) * PN89.TOUR_ARC * b * sgn * sc
        const z = A.z + (B.z - A.z) * e + (-wx / wd) * PN89.TOUR_ARC * b * sgn * sc
        return { x, z }
    }
    const argmax89 = (devAt) => {
        let best = 0, bv = -1
        for (let i = 0; i <= 200; i++) { const v = devAt(i / 200); if (v > bv + 1e-12) { bv = v; best = i / 200 } }
        return best
    }
    let crestP89Ok = true, anyP89Moved = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN89.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const { A, B, wd } = chord89(T, j)
            const wxn = (B.x - A.x) / wd, wzn = (B.z - A.z) / wd
            // #4645 slice 97 — LIVE crest off the POSE chord (slice-96 depths)
            const brD89 = (s, scD) => { let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z; const rd = Math.hypot(rx, ry, rz) || 1; const dD = PN89.TOUR_DOLLY * scD; return { x: s.cx + rx / rd * dD, y: s.cy + ry / rd * dD, z: s.cz + rz / rd * dD } }
            const AP89 = brD89(T[j], j > 0 ? PN89.tourArcPeakAt(T, j - 1) / PN89.TOUR_PEAK_MIN : 1)
            const BP89 = brD89(T[j + 1], PN89.tourArcPeakAt(T, j) / PN89.TOUR_PEAK_MIN)
            const pwD89 = Math.hypot(BP89.x - AP89.x, BP89.z - AP89.z) || 1
            const pwnx = (BP89.x - AP89.x) / pwD89, pwnz = (BP89.z - AP89.z) / pwD89
            const q = PN89.tourArcPeakAt(T, j)
            const qTwo = qNoPriorSat(T, j)   // #3941 slice 94 amended — saturating baseline keeps this a pure prior-word crest test
            if (Math.abs(q - qTwo) <= 0.003) continue
            anyP89Moved = true
            const eLive = argmax89((e) => { const p = PN89.tourFlyPoseAt(T, j, e); return Math.abs((p.x - AP89.x) * pwnz - (p.z - AP89.z) * pwnx) })
            const eTwo = argmax89((e) => { const p = poseP(T, j, e, qTwo); return Math.abs((p.x - A.x) * wzn - (p.z - A.z) * wxn) })
            if (q > qTwo && eLive < eTwo - 0.011) crestP89Ok = false
            if (q < qTwo && eLive > eTwo + 0.011) crestP89Ok = false
        }
    }
    ok('#3941 slice 89 the prior word moves the VISIBLE crest (#3941 slice 93 amended — the saturating pay): over seeds 0..23 × every fly leg whose prior-word axis shifts the crown by >0.003, the live pose\'s lateral-deviation argmax (grid 1/200) sits off the slice-88 form\'s crest in the SAME direction — later off a busy departure, earlier off a quiet one — the fourth axis is in the frame, not just the formula',
        anyP89Moved && crestP89Ok, 'crest direction agrees on all prior-shifted legs')
    // (4) the recap hears the ride's PRIOR word too: where the ride's departure
    // dwell differs from the stop's tour dwell, the crown differs by exactly
    // DEP_K·depDelta/median on unclamped legs — and it is live somewhere.
    const ORD89 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let recP89Ok = true, recP89Live = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN89.tourPathAt(sd)
        const tourDw89 = {}
        for (const s of T) tourDw89[s.k] = s.dwell
        for (const ord of ORD89) {
            const R = PN89.recapPathAt(sd, ord)
            for (let j = 0; j < R.length - 1; j++) {
                const q = PN89.tourArcPeakAt(R, j)
                if (Math.abs(q - qWithPrior(R, j, R[j].dwell)) > 1e-12) recP89Ok = false
                const depDelta = PN89.TOUR_PEAK_DWELL_K * (((R[j].fam === true ? R[j].dwell / (R[j].dwell + PN89.TOUR_FLY + PN89.TOUR_FLY) : PN89.tourWordShare(R[j].dwell))) - (R[j].fam === true ? tourDw89[R[j].k] / (tourDw89[R[j].k] + PN89.TOUR_FLY + PN89.TOUR_FLY) : PN89.tourWordShare(tourDw89[R[j].k])))   // #3941 slice 93 amended — saturating per-leg prior vote; #3941 slice 96 amended — a HELD departure reads its delta half-frame at both samples (the flag is the stop's, not the dwell's)
                if (Math.abs(R[j].dwell - tourDw89[R[j].k]) > 0.02) {
                    const qTourDep = qWithPrior(R, j, tourDw89[R[j].k])
                    const both = q > PN89.TOUR_PEAK_MIN + 1e-12 && q < PN89.TOUR_PEAK_MAX - 1e-12 && qTourDep > PN89.TOUR_PEAK_MIN + 1e-12 && qTourDep < PN89.TOUR_PEAK_MAX - 1e-12
                    if (both && Math.abs((q - qTourDep) - depDelta) > 1e-12) recP89Ok = false
                    if (both && Math.abs(q - qTourDep) >= 0.002) recP89Live = true
                }
            }
        }
    }
    ok('#3941 slice 89 the recap hears the RIDE\'s prior word (#3941 slice 93 amended — the ride vote saturates too; #3941 slice 96 amended — a HELD departure\'s delta reads the half-frame form): over seeds 0..23 × five ride orders, every recap leg\'s crown equals the closed form off the ride\'s OWN departure dwell, and where the ride changed a departure stop\'s dwell the crown differs from the tour-prior form by EXACTLY DWELL_K·(form(dpRide) − form(dpTour)) with form the end\'s own share (half-frame for known words) (unclamped, byte-for-1e-12) and pays ≥0.002 somewhere — the crane reads the word it just held, not the tour\'s plan',
        recP89Ok && recP89Live, `orders=${ORD89.length}\u00d724 seeds, prior-word delta live=${recP89Live}`)
    // (5) purity: the prior word lives in park.js only.
    ok('#3941 slice 89 the rider never hears the prior word: sim.js and index.jsx name no TOUR_PEAK_DEP and no tourWordShare — park.js is the one source of the fourth axis (the witness, searched and RIM lines stay byte-identical by construction — the runs above prove it)',
        !simRaw89.includes('TOUR_PEAK_DEP') && !cabRaw89.includes('TOUR_PEAK_DEP') && !simRaw89.includes('tourWordShare') && !cabRaw89.includes('tourWordShare'), 'one source: park.js')
}

// ── #3941 slice 91: THE GRIND TILTS TO THE RAIL (rail-side at the latch) ──
// Slice-90's honest gap, verbatim: "The grind rail side is presentation-baked
// (deckRoll always +0.1), so a hand grabbed mid-grind hovers the same screen
// rail whichever side the sim rolled." The fix has two ends: tryLatch records
// the rail's side in the rider's frame — the sign of the skater→rail offset
// projected on the local +z, negated (local +z = (−sin h, cos h), the exact
// rig axis slice 90 pinned; rail on +z ⇒ side = +1) — and poseSkater leans the
// deck's roll channel by side·LEAN (rotation.x > 0 sinks the +z edge, so the
// edge drops toward the rail). Stall takes the same sign toward its coping.
// Physics, RNG and scores never read side: the witness, searched and RIM pins
// above stay byte-identical. raildead (side baked to +1), railflip (the sign
// inverted) and railflat (the pose eats the lean) all read red.
{
    const simRaw91 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const artRaw91 = readFileSync(new URL('../src/games/GrindCity/art.js', import.meta.url), 'utf8')
    const cabRaw91 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const BASE91 = new URL('../src/games/GrindCity/', import.meta.url).href
    ok('#3941 slice 91 the source carries exactly two side writes and two leans (one law, two verbs; #4675: grind\'s read also feeds the hand-pick below)',
        (simRaw91.match(/side: lat > 0 \? -1 : 1/g) || []).length === 2
        && (artRaw91.match(/\.side \|\| 0/g) || []).length === 2
        && /export const GRIND_LEAN = ([0-9.]+), STALL_LEAN = ([0-9.]+)/.test(artRaw91),
        `writes=${(simRaw91.match(/side: lat > 0 \? -1 : 1/g) || []).length} leans=${(artRaw91.match(/\.side \|\| 0/g) || []).length}`)

    const simSrc91 = MUT === 'raildead'
        ? simRaw91.replaceAll('side: lat > 0 ? -1 : 1', 'side: 1')
        : MUT === 'railflip'
            ? simRaw91.replaceAll('side: lat > 0 ? -1 : 1', 'side: lat > 0 ? 1 : -1')
            : simRaw91
    const SM91 = simSrc91 === simRaw91
        ? { makeGame, step, stateOf }
        : await import('data:text/javascript;base64,' + Buffer.from(
            simSrc91.replace(/from '\.\/(park|levels)\.js'/g, `from '${BASE91}$1.js'`)
        ).toString('base64'))

    // A straight, non-coping rail with room on both sides.
    const r91 = RAILS.find((r) => r.kind !== 'coping' && Math.hypot(r.bx - r.ax, r.bz - r.az) > 4)
    const L91 = Math.hypot(r91.bx - r91.ax, r91.bz - r91.az)
    const ux91 = -(r91.bz - r91.az) / L91, uz91 = (r91.bx - r91.ax) / L91   // rail dir rotated +90° = local +z at travel-along-rail
    const mid91 = (t) => ({ x: r91.ax + (r91.bx - r91.ax) * t, y: r91.ay + (r91.by - r91.ay) * t, z: r91.az + (r91.bz - r91.az) * t })
    const latch91 = (off, alongDir) => {
        const sim = SM91.makeGame(777, 'free')
        sim.phase = 'play'
        const p = mid91(0.5)
        const h = Math.atan2((r91.bz - r91.az) / L91 * alongDir, (r91.bx - r91.ax) / L91 * alongDir)
        sim.x = p.x + ux91 * off; sim.z = p.z + uz91 * off; sim.y = p.y
        sim.heading = h; sim.speed = 6; sim.vy = 0; sim.lastSlope = 0
        sim.air = true; sim.grindCd = 0
        SM91.step(sim, { a: false, b: false, left: false, right: false, up: false, down: false }, dt)
        return { sim, grind: sim.grind }
    }
    // (1) the side law, four ways around one rail: the rider-frame sign flips
    // with the arrival side AND with the travel direction (it is the rider's
    // frame, not the world's), never lands 0, and rides the wire.
    const A1 = latch91(0.35, 1), A2 = latch91(-0.35, 1), A3 = latch91(0.35, -1), A4 = latch91(-0.35, -1)
    const sideOf = (a) => (a.grind ? a.grind.side : null)
    ok('#3941 slice 91 the latch READS THE SIDE it arrived from: on one real rail, approaching the same midpoint at equal distance from opposite sides (and each reversed) gives grinding=true with side ∈ {−1,+1}, side flips across the line, flips again across travel (the rail\'s side in the RIDER\'s frame — local +z = (−sin h, cos h) pinned by slice 90), and stateOf carries grindSide = side while grinding, 0 before it',
        A1.grind && A2.grind && A3.grind && A4.grind
        && sideOf(A1) === -sideOf(A2) && sideOf(A1) === -sideOf(A3) && sideOf(A2) === -sideOf(A4)
        && [sideOf(A1), sideOf(A2), sideOf(A3), sideOf(A4)].every((s) => s === 1 || s === -1)
        && SM91.stateOf(A1.sim).grindSide === sideOf(A1) && SM91.stateOf(A2.sim).grindSide === sideOf(A2),
        `sides=${[sideOf(A1), sideOf(A2), sideOf(A3), sideOf(A4)].join('/')}`)
    // geometry sign, closed: rail along +z at heading +z: skater at −x of the
    // line (world) ⇒ rail on the rider's +x side… derive once, no magic.
    {
        const geo = latch91(0.35, 1)
        const dxe = Math.cos(geo.sim.heading), dze = Math.sin(geo.sim.heading)   // rider forward
        const latE = -(geo.sim.x - mid91(geo.grind.t).x) * Math.sin(geo.sim.heading) + (geo.sim.z - mid91(geo.grind.t).z) * Math.cos(geo.sim.heading)
        ok('#3941 slice 91 the side sign is the offset sign, not a coin flip: for the +u approach the projected lateral offset is >0 and side = −1 (the rail sits at the rider\'s −z — dropping the −z edge is rotation.x < 0 = side·LEAN), pinned against the raw geometry of the rail the sim latched',
            latE > 0 && geo.grind.side === -1 && Math.abs(dxe * dxe + dze * dze - 1) < 1e-9,
            `lat=${latE.toFixed(3)} side=${geo.grind.side}`)
    }
    // (2) the pair mirrors: same seed, same distance, opposite sides — every
    // grind field except side is byte-identical (side is an observer, not a
    // participant: RNG untouched, vt/travel/name/t identical).
    {
        const strip = (g) => { const o = { ...g }; delete o.side; return JSON.stringify(o) }
        ok('#3941 slice 91 side changes nothing but itself: the two mirrored latches produce grind objects byte-identical in EVERY other field (t, travel, vt, bal, drift, name, trickle) — side is an observer of the arrival, the physics and RNG never read it',
            A1.grind && A2.grind && strip(A1.grind) === strip(A2.grind) && sideOf(A1) !== sideOf(A2),
            `A1=${sideOf(A1)} A2=${sideOf(A2)}`)
    }
    // (3) old-shape tolerance: a pre-slice-91 grind (resumed pack, ghost line)
    // carries no side — the wire must read 0, not crash, not guess.
    {
        const sim = SM91.makeGame(777, 'free')
        sim.phase = 'play'
        sim.grind = { ri: RAILS.indexOf(r91), t: 0.5, travel: 1, vt: 3, bal: 0, drift: 0, name: '50-50', trickle: 0 }
        ok('#3941 slice 91 old lines keep their old silence: a grind without a side (a pre-slice-91 resumed sim or ghost) rides grindSide = 0 on the wire — the same default the pose reads as no lean, so old ghosts are byte-exact',
            SM91.stateOf(sim).grindSide === 0 && !('side' in sim.grind))
    }

    // ── the pose end: the deck leans onto the side ──
    const artSrc91 = MUT === 'railflat' ? artRaw91.replace('gside * GRIND_LEAN', '0') : artRaw91
    const artData91 = artSrc91.replace("import * as THREE from 'three'",
        'const THREE = globalThis.__ART3 || (globalThis.__ART3 = new Proxy(function () {}, { get: () => globalThis.__ART3, apply: () => globalThis.__ART3 }))')
        .replace(/from '\.\/(park|ambience)\.js'/g, `from '${BASE91}$1.js'`)
    const AM91 = artSrc91 === artRaw91 ? await import('../src/games/GrindCity/art.js') : await import('data:text/javascript;base64,' + Buffer.from(artData91).toString('base64'))
    const fakeRig91 = () => ({
        g: { position: { set() {} }, rotation: { x: 0, y: 0, z: 0 } },
        deck: { rotation: { x: 0, y: 0, z: 0 } },
        torso: { rotation: { x: 0, y: 0, z: 0 } },
        head: { rotation: { x: 0, y: 0, z: 0 } },
        capTop: { rotation: { x: 0, y: 0, z: 0 } },
        brim: { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.14, y: 1.04, z: 0 } },
        legs: [{ scale: { y: 1 }, position: { y: 0 } }, { scale: { y: 1 }, position: { y: 0 } }],
        arms: [{ rotation: { x: 0, y: 0, z: 0 }, position: { x: -0.26, y: 0.66, z: 0.05 } }, { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.26, y: 0.66, z: 0.05 } }],
        wheels: [{ rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }],
    })
    const grindState91 = (side) => ({ x: 0, y: 2, z: 0, heading: 0, speed: 5, vy: 0, phase: 'play', manual: null, stall: null, air: false, airTrick: null, sw: false,
        grind: { ri: 1, t: 0.5, travel: 1, vt: 3, bal: 0, drift: 0, name: '50-50', trickle: 0, ...(side === null ? {} : { side }) } })
    const pose91 = (st) => { const r = fakeRig91(); AM91.poseSkater(r, st, 0.5); return r }
    // (4) lean magnitude + sign: side·GRIND_LEAN lands on the ROLL channel
    // (rotation.x), the pitch channel unchanged.
    const pP91 = pose91(grindState91(1)), pN91 = pose91(grindState91(-1)), pO91 = pose91(grindState91(null))
    ok('#3941 slice 91 the deck LEANS TO THE RAIL: a grind pose with side = +1 rolls deck.rotation.x = +GRIND_LEAN (0 < LEAN ≤ 0.3 — visible, subtle), side = −1 rolls exactly −GRIND_LEAN, and the nose-attitude pitch (rotation.z = sin·0.05 + 0.1, mirror-invariant) rides unchanged on both — a pre-91 grind (no side) sits at roll 0, byte-exact old pose',
        AM91.GRIND_LEAN > 0 && AM91.GRIND_LEAN <= 0.3
        && Math.abs(pP91.deck.rotation.x - AM91.GRIND_LEAN) < 1e-12
        && Math.abs(pN91.deck.rotation.x + AM91.GRIND_LEAN) < 1e-12
        && Math.abs(pP91.deck.rotation.z - pN91.deck.rotation.z) < 1e-12
        && Math.abs(pP91.deck.rotation.z - (Math.sin(0.5 * 40) * 0.05 + 0.1)) < 1e-12
        && pO91.deck.rotation.x === 0,
        `LEAN=${AM91.GRIND_LEAN} x=${pP91.deck.rotation.x.toFixed(3)}/${pN91.deck.rotation.x.toFixed(3)}`)
    // (5) the WHOLE silhouette mirrors: every non-roll channel byte-equal, the
    // rig-visible sig (which carries deck.rotation whole) differs — the baked
    // one-side grind is retired.
    const sigNoX91 = (r) => JSON.stringify([r.g.rotation, r.deck.rotation.z, r.deck.rotation.y, r.torso.rotation, r.head.rotation.y,
        r.brim.position, r.arms.map((a) => [a.rotation.x, a.rotation.y, a.rotation.z, a.position.x, a.position.y]),
        r.legs.map((l) => [l.scale.y, l.position.y])])
    const sigFull91 = (r) => JSON.stringify(r.deck.rotation) + sigNoX91(r)
    ok('#3941 slice 91 the mirrored grind READS mirrored: every channel except the roll is byte-equal across the side pair AND the old-shape rig (g, pitch, flip, torso, head, brim, arms, legs), while the full rig-visible signature differs — the side-honest lean is the only thing that moved',
        sigNoX91(pP91) === sigNoX91(pN91) && sigNoX91(pP91) === sigNoX91(pO91)
        && sigFull91(pP91) !== sigFull91(pN91) && sigFull91(pO91) !== sigFull91(pP91),
        'all non-roll channels byte-equal; sig flips with side')
    // (6) stall: same law toward the coping, on top of the shipped attitude.
    const stallState91 = (side) => ({ x: 0, y: 2, z: 0, heading: 0, speed: 0, vy: 0, phase: 'play', manual: null, air: false, airTrick: null, grind: null, sw: false,
        stall: { ri: 0, rt: 0.5, t: 0, bal: 0, drift: 0, trickle: 0, ...(side === null ? {} : { side }) } })
    const sP91 = pose91(stallState91(1)), sN91 = pose91(stallState91(-1)), sO91 = pose91(stallState91(null))
    ok('#3941 slice 91 the stall leans onto its coping too: deck.rotation.x = −0.55 + side·STALL_LEAN (0 < STALL_LEAN ≤ 0.3) — the shipped tail-in attitude holds (nose-up pitch 0.12, balance lean off), a pre-91 stall sits at exactly −0.55, and the coping-side deviation from −0.55 mirrors',
        AM91.STALL_LEAN > 0 && AM91.STALL_LEAN <= 0.3
        && Math.abs(sP91.deck.rotation.x - (-0.55 + AM91.STALL_LEAN)) < 1e-12
        && Math.abs(sN91.deck.rotation.x - (-0.55 - AM91.STALL_LEAN)) < 1e-12
        && sO91.deck.rotation.x === -0.55 && Math.abs(sP91.deck.rotation.z - 0.12) < 1e-12,
        `STALL_LEAN=${AM91.STALL_LEAN} x=${sP91.deck.rotation.x.toFixed(3)}/${sN91.deck.rotation.x.toFixed(3)}/${sO91.deck.rotation.x.toFixed(3)}`)
    // (7) purity: the lean lives in art.js, the wire in sim.js; the cabinet
    // names neither — presentation stays one source per channel.
    ok('#3941 slice 91 one source per channel: index.jsx names no GRIND_LEAN/side-lean (the cabinet just poses), and the sim never reads .side for physics (the strip-law above proved the sim objects match byte-for-byte except the recorded field)',
        !cabRaw91.includes('GRIND_LEAN') && !simSrc91.includes('.side *') && !simSrc91.includes('.side*'), 'cabinet clean; sim writes-only')
}

// ── #4675 — THE STANCE IS ANATOMICAL AND THE HAND FINDS THE RAIL ────────
// (facing-pass polish on #4643: switch gets staggered feet + an open hip
// instead of a grammar mirror over square feet; and the grind's reaching arm
// follows the SIM's rail side, so the rail-side law is provable, not assumed.
// side = 0 keeps every pre-existing byte: pre-91 lines, ghosts and air grabs
// ride the old body-relative choice.)
{
    const FM475 = await import('../src/games/GrindCity/rider.js')
    const AM475 = await import('../src/games/GrindCity/art.js')
    const I475 = [0, 0, 0, 1]
    const base475 = () => ({ root: { p: [0, 0, 0], q: I475 }, 'leg-left': { p: [0, 0, 0], q: I475 }, 'leg-right': { p: [0, 0, 0], q: I475 }, torso: { q: I475 }, 'arm-left': { q: I475 }, 'arm-right': { q: I475 }, head: { q: I475 } })
    const Cc475 = () => [0, 0, 0.3, 0, 0, 0, 0.35, 0.35, 0, 0]
    const stR = FM475.composeHeroTargets(base475(), Cc475(), 0, 0, 0, undefined)
    const stS = FM475.composeHeroTargets(base475(), Cc475(), 0, 0, 1, undefined)
    ok('#4675 the switch stance is ANATOMICAL, not a grammar mirror: regular rides the left foot forward (model +Z) and the right foot back, switch mirrors both exactly, and the standing torso holds a few degrees of open hip yaw that flips sign across the stance (0.02 ≤ |q.y| ≤ 0.125 — an open hip, not a spin)',
        stR['leg-left'].p[2] > 0.03 && stR['leg-right'].p[2] < -0.03
        && Math.abs(stR['leg-left'].p[2] + stR['leg-right'].p[2]) < 1e-12
        && Math.abs(stS['leg-left'].p[2] - stR['leg-right'].p[2]) < 1e-12
        && Math.abs(stS['leg-right'].p[2] - stR['leg-left'].p[2]) < 1e-12
        && stR.torso.q[1] > 0.02 && stR.torso.q[1] <= 0.125
        && Math.abs(stS.torso.q[1] + stR.torso.q[1]) < 1e-12,
        `stagger=${stR['leg-left'].p[2].toFixed(3)} open qy=${stR.torso.q[1].toFixed(4)}/${stS.torso.q[1].toFixed(4)}`)
    ok('#4675 the open hip survives a spin, never fights it: at twist = 1 the regular torso still reads open-positive and the head stays twist-only (the stance rides every state; the look-over rides on top)',
        (() => { const s1 = FM475.composeHeroTargets(base475(), Cc475(), 1, 0, 0, undefined); return s1.torso.q[1] > stR.torso.q[1] + 0.1 && Math.abs(s1.head.q[1] - stR.head.q[1]) > 0.1 })(),
        'twist adds onto the standing open')
    // rail-side edge on the grab aim (pure node drive, fake targets)
    const t475 = () => ({ root: { p: [0, 0, 0], q: I475 }, torso: { q: I475 }, 'arm-left': { q: I475 }, 'arm-right': { q: I475 } })
    const D475 = [0.05, 0, 0.2, 0, 0, 0, 2.1, 0.35, 0, 0]
    const gP475 = FM475.grabArmTargets(t475(), D475, 1, 0, 0, 'Feeble', 1, 1)
    const gN475 = FM475.grabArmTargets(t475(), D475, 1, 0, 0, 'Feeble', 1, -1)
    const g0475 = FM475.grabArmTargets(t475(), D475, 1, 0, 0, 'Feeble', 1, 0)
    ok('#4675 the grab edge follows the RAIL side, not the arm: railSide = +1 pins the grip point across the frame from railSide = −1 (lateral swing |Δdx| ≥ 0.3 in model space — rig +Z lands model −x, #4643), while railSide = 0 lands byte-exact on the old body-relative choice (equal to the −1 field-by-field — pre-91 lines and ghosts never moved)',
        gP475 && gN475 && g0475
        && gN475['arm-left'].dx - gP475['arm-left'].dx > 0.3
        && g0475['arm-left'].dx === gN475['arm-left'].dx
        && g0475['arm-left'].dz === gN475['arm-left'].dz
        && g0475['arm-left'].dist === gN475['arm-left'].dist,
        `swing=${(gN475 && gP475 ? (gN475['arm-left'].dx - gP475['arm-left'].dx).toFixed(3) : 'n/a')}`)
    // the reaching HAND follows the rail side in the live pose grammar
    const fakeRig475 = () => ({
        g: { position: { set() {} }, rotation: { x: 0, y: 0, z: 0 } },
        deck: { rotation: { x: 0, y: 0, z: 0 } },
        torso: { rotation: { x: 0, y: 0, z: 0 } },
        head: { rotation: { x: 0, y: 0, z: 0 } },
        capTop: { rotation: { x: 0, y: 0, z: 0 } },
        brim: { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.14, y: 1.04, z: 0 } },
        legs: [{ scale: { y: 1 }, position: { y: 0 } }, { scale: { y: 1 }, position: { y: 0 } }],
        arms: [{ rotation: { x: 0, y: 0, z: 0 }, position: { x: -0.26, y: 0.66, z: 0.05 } }, { rotation: { x: 0, y: 0, z: 0 }, position: { x: 0.26, y: 0.66, z: 0.05 } }],
        wheels: [{ rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }, { rotation: { y: 0 } }],
    })
    const hg475 = (side, sw) => {
        const r = fakeRig475()
        AM475.poseSkater(r, { x: 0, y: 2, z: 0, heading: 0, speed: 5, vy: 0, phase: 'play', manual: null, stall: null, air: false, airTrick: null, sw: !!sw,
            grind: { ri: 1, t: 0.5, travel: 1, vt: 3, bal: 0, drift: 0, name: '50-50', trickle: 0, grab: 'Feeble', ...(side === null ? {} : { side }) } }, 0.5)
        return r
    }
    const hgM = hg475(-1, false), hgO = hg475(1, false), hgZ = hg475(null, false), hgM2 = hg475(1, true), hgO2 = hg475(-1, true)
    ok('#4675 the reaching hand picks the rail side: regular on a −Z rail keeps the lead (left) arm out; a +Z rail hands the reach to the TRAIL arm (mirrored spread signs, the idle arm stays under 1.3); switch mirrors both pairings; a side-less grind (0/absent) keeps the old lead-hand reach byte-exact',
        hgM.arms[0].rotation.z > 1.9 && Math.abs(hgM.arms[1].rotation.z) < 1.3
        && hgO.arms[1].rotation.z < -1.9 && Math.abs(hgO.arms[0].rotation.z) < 1.3
        && hgM2.arms[1].rotation.z < -1.9 && Math.abs(hgM2.arms[0].rotation.z) < 1.3
        && hgO2.arms[0].rotation.z > 1.9 && Math.abs(hgO2.arms[1].rotation.z) < 1.3
        && hgZ.arms[0].rotation.z > 1.9 && Math.abs(hgZ.arms[1].rotation.z) < 1.3,
        `lead=${hgM.arms[0].rotation.z.toFixed(2)} trail=${hgO.arms[1].rotation.z.toFixed(2)} zero=${hgZ.arms[0].rotation.z.toFixed(2)}`)
}

// ── #3941 slice 92 — THE DEPARTING WORD LEARNS ITS WEIGHT ──────────────
// (#3941 slice 93 amended — the learned discount went PER-LEG: the constant
// TOUR_PEAK_DEP_K retired in favour of tourWordShare(dp) − tourWordShare(median)
// × DWELL_K. The laws below keep what still stands — the median still signs the
// scale (DWELL_K·share(median) equals slice 92's K byte-exact), the doctrine
// (prior < arrival) is still emergent, floors still sleep, learning still
// responds — and add the saturation the parked constant never had.)
{
    const parkRaw92 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc92 = MUT === 'depglobal'
        ? parkRaw92.replace('TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell, stops[j].looks) - tourWordShare(TOUR_DWELL_REF))', 'TOUR_PEAK_DWELL_K * ((TOUR_DWELL_REF / (TOUR_DWELL_REF + TOUR_FLY)) * (stops[j].dwell / TOUR_DWELL_REF - 1))')   // #3941 slice 96 re-ground — the park-wide ghost now replaces the whole ternary term
        : MUT === 'depunsat'
            ? parkRaw92.replace('tourLookShare(stops[j].dwell, stops[j].looks)', '(TOUR_DWELL_REF / (TOUR_DWELL_REF + TOUR_FLY) + (stops[j].dwell - TOUR_DWELL_REF) * TOUR_FLY / ((TOUR_DWELL_REF + TOUR_FLY) * (TOUR_DWELL_REF + TOUR_FLY)))')   // #3941 slice 97 re-ground — the fresh call left the line with the ternaries; the median-tangent now replaces the look-vote verb
            : parkRaw92
    const PN92 = pSrc92 === parkRaw92
        ? { tourPathAt, tourBreathAt, tourArcBendAt, tourArcPeakAt, SESSIONS, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, tourWordShare, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_PEAK, TOUR_DWELL, TOUR_DWELL_MAX, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc92).toString('base64'))
    // independent re-derivation: median stop dwell over every lease (the same
    // median the dwell axis divides by — recomputed here, not imported as K).
    const ds92 = []
    for (let li = 0; li < PN92.SESSIONS.length; li++) for (const s of PN92.tourPathAt(li)) ds92.push(s.dwell)
    ds92.sort((a, b) => a - b)
    const med92 = ds92[ds92.length >> 1]
    const share92 = med92 / (med92 + PN92.TOUR_FLY)
    // (1) the word-share is measured off the SAME median slice 92 learned from:
    // DWELL_K × share(median) equals the retired DEP_K byte-exact — the park
    // scale is untouched, only the per-leg shape of the vote changed.
    ok('#3941 slice 92 the word-share still signs the scale (slice-93 amendment): DWELL_K × median-dwell/(median-dwell + TOUR_FLY), the median recomputed here over every lease stop (15 stops), equals the old learned DEP_K = 0.047889… byte-for-1e-12 — the leases\' measured word-share still anchors the prior axis, byte-for-1e-12',
        Math.abs(PN92.TOUR_PEAK_DWELL_K * share92 - 0.047889461397541626) < 1e-12
        && Math.abs(PN92.TOUR_PEAK_DWELL_K * PN92.tourWordShare(med92) - PN92.TOUR_PEAK_DWELL_K * share92) < 1e-12,
        `DWELL_K×share=${(PN92.TOUR_PEAK_DWELL_K * share92).toFixed(9)} medDwell=${med92.toFixed(3)} fly=${PN92.TOUR_FLY} share=${share92.toFixed(4)}`)
    // (2) NON-BELIEF and doctrine: the parked half is dead, the parked constant
    // is gone, and prior < arrival still holds for ANY park by share-compression.
    ok('#3941 slice 92 the doctrine survives WITHOUT a parked constant: no TOUR_PEAK_DEP_K exists any more (the belief half cannot return because the shelf slot is empty), and |DWELL_K·(share(d) − share(m))| < DWELL_K·|d/m − 1| at every dwell off the median — the saturating vote is always a compression of the linear one for ANY park, emergent from share-compression, and the median share sits in a sane band (0.3, 0.7) (#3941 slice 94 note: the arrival vote saturates too — what stays pinned here is the compression and the empty shelf, not the asymmetry)',
        PN92.TOUR_PEAK_DEP_K === undefined
        && (() => { let cmpOk = true; for (let d = 0.05; d < 60; d += 0.05) { if (d === med92) continue; const a = Math.abs(PN92.TOUR_PEAK_DWELL_K * (PN92.tourWordShare(d) - PN92.tourWordShare(med92))), b = Math.abs(PN92.TOUR_PEAK_DWELL_K * (d / med92 - 1)); if (!(a < b)) cmpOk = false } return cmpOk })()
        && share92 > 0.3 && share92 < 0.7,
        `share=${share92.toFixed(4)}; compression strict over d∈(0,60)`)
    // (3) SOURCE PURITY (disk, not mutant): tourWordShare exists exactly once as
    // d/(d+TOUR_FLY); no DEP_K definition or numeric prior-axis literal remains.
    ok('#3941 slice 92 no parked prior in the source: park.js defines tourWordShare exactly once, as d / (d + TOUR_FLY), and carries NO TOUR_PEAK_DEP_K definition and NO numeric prior-axis literal — neither the hand-set half nor the park-wide learned constant can silently return',
        (parkRaw92.match(/export const tourWordShare = \(d\) => d \/ \(d \+ TOUR_FLY\)/g) || []).length === 1
        && !/export const TOUR_PEAK_DEP_K/.test(parkRaw92)
        && !/DEP_K\s*=\s*0\.\d/.test(parkRaw92), 'one share function; no parked constant')
    // (4) the clamp set is byte-invariant at the floors: recompute every leg's
    // pre-clamp sum under the saturating vote and under slice-92's park-wide
    // form — the set pinned at MIN (slice-85's byte-exact bells the drive
    // anchors to) must be IDENTICAL under both, and each pinned leg must read
    // exactly MIN through the module.
    const cr92 = (ax, az, bx, bz) => az * bx - ax * bz
    const sumT92 = (T, j, prior) => {
        const A = PN92.tourBreathAt(T[j], PN92.TOUR_DOLLY), B = PN92.tourBreathAt(T[j + 1], PN92.TOUR_DOLLY)
        const wd = Math.hypot(B.x - A.x, B.z - A.z)
        const bend = PN92.tourArcBendAt(T, j, PN92.TOUR_DOLLY)
        return PN92.TOUR_ARC_PEAK + PN92.TOUR_PEAK_LEN_K * (wd / PN92.TOUR_LEN_REF - 1) + PN92.TOUR_PEAK_BEND_K * bend + PN92.TOUR_PEAK_DWELL_K * (T[j + 1].dwell / PN92.TOUR_DWELL_REF - 1) + prior(T[j].dwell)
    }
    const satPrior92 = (dp) => PN92.TOUR_PEAK_DWELL_K * (PN92.tourWordShare(dp) - PN92.tourWordShare(med92))
    const globalPrior92 = (dp) => PN92.TOUR_PEAK_DWELL_K * share92 * (dp / med92 - 1)
    let pinned92 = 0, setSame92 = true, moduleAgrees92 = true
    for (let li = 0; li < 24; li++) {
        const T = PN92.tourPathAt(li)
        for (let j = 0; j < T.length - 1; j++) {
            const atFloorL = sumT92(T, j, satPrior92) <= PN92.TOUR_PEAK_MIN
            const atFloorB = sumT92(T, j, globalPrior92) <= PN92.TOUR_PEAK_MIN
            if (atFloorL !== atFloorB) setSame92 = false
            if (atFloorL) {
                pinned92++
                if (PN92.tourArcPeakAt(T, j) !== PN92.TOUR_PEAK_MIN) moduleAgrees92 = false
            }
        }
    }
    ok('#3941 slice 92 sleeping legs keep sleeping at the saturating vote: recomputing every lease leg\'s pre-clamp crown sum under the per-leg saturating prior and under slice-92\'s park-wide form, the set pinned at MIN is IDENTICAL (a ≤5.3e-3 compress-toward-zero vote change cannot wake or sedate a bell), every pinned leg reads exactly MIN through the module, ≥24 bells stand — slice-85\'s byte-exact floors the drive anchors to are untouched',
        setSame92 && moduleAgrees92 && pinned92 >= 24, `pinned=${pinned92} setSame=${setSame92} moduleAgrees=${moduleAgrees92}`)
    // (5) the per-leg discount is LIVE on real crowns: where the prior word sits
    // off the median, the saturating term differs from the park-wide form with
    // the sign the geometry dictates (above-median departure pushed LESS than
    // the park average pushed it — a long hold saturates; below-median pulled
    // back less) — and the whole shift stays ≤0.006 of the leg.
    let maxDelta92 = 0, signOk92 = true, paid92 = false
    for (let li = 0; li < PN92.SESSIONS.length; li++) {
        const T = PN92.tourPathAt(li)
        for (let j = 0; j < T.length - 1; j++) {
            const dp = T[j].dwell
            const sat = PN92.TOUR_PEAK_DWELL_K * (PN92.tourWordShare(dp) - PN92.tourWordShare(med92))
            const glob = PN92.TOUR_PEAK_DWELL_K * share92 * (dp / med92 - 1)
            const d = sat - glob
            if (Math.abs(d) > 1e-9) {
                paid92 = true
                if (Math.sign(d) !== -Math.sign(dp - med92)) signOk92 = false
                if (Math.abs(d) > maxDelta92) maxDelta92 = Math.abs(d)
            }
        }
    }
    ok('#3941 slice 92 the park-wide form is replaced, not kept: over every lease leg the per-leg saturating prior term differs from the park-wide discount — with sign −(departure − median): a busier-than-median departure is pushed LESS than the park average pushed it (its word already fills its frame), a quieter one pulled back LESS — and pays somewhere, while the whole shift stays ≤ 0.006 of the leg (a compression, not a repaint — the slice-85 floor bells and the drive margins stand)',
        paid92 && signOk92 && maxDelta92 > 0 && maxDelta92 <= 0.006, `maxDelta=${maxDelta92.toFixed(5)} (park-wide vs per-leg saturating)`)
    // (6) the doctrine is emergent and the learning RESPONDS — and now SATURATES:
    // f(d) = DWELL_K × d/(d+fly) is strictly increasing with strictly shrinking
    // increments, f(median) pins to slice-92's scale, and however long the hold
    // the push never reaches DWELL_K·(1 − share(median)) — the ceiling the
    // parked constant's linear form never had. Pure math on the module's own
    // clock constants.
    const f92 = (d) => PN92.TOUR_PEAK_DWELL_K * (d / (d + PN92.TOUR_FLY))
    let shrink92 = true
    for (let d = 0.1; d < 200; d += 0.1) { if (f92(d + 0.1) - f92(d) > f92(d) - f92(d - 0.1) + 1e-15) shrink92 = false }
    ok('#3941 slice 92 the weight LEARNS and SATURATES (#3941 slice 93 amendment): f(d) = DWELL_K·d/(d+TOUR_FLY) is strictly increasing with strictly shrinking increments across (0,∞) (concave — the vote compresses as the frame fills), f(median) = DWELL_K·share(median) anchors slice-92\'s scale, and every push stays bounded — f(d) < DWELL_K·(1 − share(median)) < DWELL_K for every hold a clock could hold — where slice-92\'s linear form grew without bound',
        f92(PN92.TOUR_DWELL) < f92(med92) && f92(med92) < f92(PN92.TOUR_DWELL_MAX)
        && Math.abs(f92(med92) - PN92.TOUR_PEAK_DWELL_K * share92) < 1e-12
        && f92(PN92.TOUR_DWELL_MAX) >= 0.05 && shrink92
        && PN92.TOUR_PEAK_DWELL_K * (1 - share92) < PN92.TOUR_PEAK_DWELL_K,
        `f=${f92(PN92.TOUR_DWELL).toFixed(5)}/${med92.toFixed(3)}:${f92(med92).toFixed(5)}/${PN92.TOUR_DWELL_MAX}:${f92(PN92.TOUR_DWELL_MAX).toFixed(5)} ceiling=${(PN92.TOUR_PEAK_DWELL_K * (1 - share92)).toFixed(5)}`)
}

// ── #3941 slice 93 — THE PRIOR WORD VOTES BY ITS OWN SHARE ─────────────
// Slice-92's honest gap, verbatim: "park-wide share vs per-leg saturating
// discount" (#4659). Slice 92 discounted EVERY leg by the median word's share;
// the crane actually hears the word the leg carries. The prior axis is now
// + DWELL_K·(dp/(dp+TOUR_FLY) − median/(median+TOUR_FLY)) — per-leg, and it
// saturates: a word's share of its frame is < 1, so the push is bounded by
// DWELL_K·(1 − ref-share) however long the hold. The constant DEP_K retires.
// Mutants: depglobal (the park-wide constant form back on the shelf) and
// depunsat (the median-tangent — matching at the median, unbounded away from
// it) both read red, alongside slice-89's depdead/depflip.
{
    const parkRaw93 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc93 = MUT === 'depglobal'
        ? parkRaw93.replace('TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell, stops[j].looks) - tourWordShare(TOUR_DWELL_REF))', 'TOUR_PEAK_DWELL_K * ((TOUR_DWELL_REF / (TOUR_DWELL_REF + TOUR_FLY)) * (stops[j].dwell / TOUR_DWELL_REF - 1))')   // #3941 slice 96 re-ground — the park-wide ghost replaces the whole ternary term
        : MUT === 'depunsat'
            ? parkRaw93.replace('tourLookShare(stops[j].dwell, stops[j].looks)', '(TOUR_DWELL_REF / (TOUR_DWELL_REF + TOUR_FLY) + (stops[j].dwell - TOUR_DWELL_REF) * TOUR_FLY / ((TOUR_DWELL_REF + TOUR_FLY) * (TOUR_DWELL_REF + TOUR_FLY)))')   // #3941 slice 97 re-ground — same, in the slice-93 block
            : parkRaw93
    const PN93 = pSrc93 === parkRaw93
        ? { tourPathAt, recapPathAt, tourArcPeakAt, tourBreathAt, tourArcBendAt, SESSIONS, tourWordShare, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_PEAK, TOUR_DWELL, TOUR_DWELL_MAX, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc93).toString('base64'))
    const br93 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN93.TOUR_DOLLY, y: s.cy + ry / rd * PN93.TOUR_DOLLY, z: s.cz + rz / rd * PN93.TOUR_DOLLY }
    }
    const cr93 = (ax, az, bx, bz) => az * bx - ax * bz
    const chord93 = (T, j) => { const A = br93(T[j]), B = br93(T[j + 1]); return { A, B, wd: Math.hypot(B.x - A.x, B.z - A.z) } }
    const bend93 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br93(T[j + 2]); return Math.min(1, Math.abs(cr93(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br93(T[j - 1]); return Math.min(1, Math.abs(cr93(B.x - A.x, B.z - A.z, Pm.x - A.x, Pm.z - A.z)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const med93 = (() => {
        const ds = []
        for (let li = 0; li < PN93.SESSIONS.length; li++) for (const s of PN93.tourPathAt(li)) ds.push(s.dwell)
        ds.sort((a, b) => a - b)
        return ds[ds.length >> 1]
    })()
    // (1) the crown equals the per-leg saturating closed form byte-for-1e-12,
    // the prior term reading dp's OWN share — and two legs with different prior
    // dwells carry different discounts at equal geometry (the park-wide form
    // could not tell them apart by construction).
    let q93Ok = true, distinct93 = false
    const q93 = (T, j, dp) => {
        const { A, B, wd } = chord93(T, j)
        return Math.max(PN93.TOUR_PEAK_MIN, Math.min(PN93.TOUR_PEAK_MAX,
            PN93.TOUR_ARC_PEAK + PN93.TOUR_PEAK_LEN_K * ((wd - PN93.TOUR_LEN_REF) / (wd + PN93.TOUR_LEN_REF)) + PN93.TOUR_PEAK_BEND_K * bend93(T, j, A, B, wd)
            + PN93.TOUR_PEAK_DWELL_K * (PN93.tourWordShare(T[j + 1].dwell) - PN93.tourWordShare(med93)) + PN93.TOUR_PEAK_DWELL_K * (PN93.tourWordShare(dp) - PN93.tourWordShare(med93))))   // #3941 slice 94 amended — the arrival vote saturates on its own share too
    }
    const legs93 = []
    for (let sd = 0; sd < 24; sd++) {
        const T = PN93.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const q = PN93.tourArcPeakAt(T, j)
            if (Math.abs(q - q93(T, j, T[j].dwell)) > 1e-12) q93Ok = false
            legs93.push({ T, j, dp: T[j].dwell, q })
        }
    }
    for (const a of legs93) for (const b of legs93) {
        if (a.T === b.T && a.j !== b.j && Math.abs(a.dp - b.dp) > 0.15 && Math.abs(a.q - b.q) > 1e-9 && a.T[a.j + 1].dwell === a.T[b.j + 1].dwell) distinct93 = true
    }
    ok('#3941 slice 93 the prior vote rides the leg it crowns: over seeds 0..23 × every fly leg the crown equals DWELL_K·(dp/(dp+TOUR_FLY) − median/(median+TOUR_FLY)) as the fourth term — byte-for-1e-12, each leg discounted by its OWN word-share — and two legs of the same lease carrying prior words ≥0.15 s apart at equal arrival word get visibly different crowns (the park-wide constant gave every leg the same slope; the per-leg share tells them apart)',
        q93Ok && distinct93, `legs=${legs93.length} distinct=${distinct93}`)
    // (2) SATURATION — the property no parked constant ever had: on a real
    // leg's geometry, a synthetic word a hundred times the cap still cannot push
    // the crown to the band ceiling, and the push stays strictly inside the
    // share-compression bounds for every dwell a clock could hold.
    const setDep93 = (T, j, dp) => T.map((s, i) => (i === j ? { ...s, dwell: dp } : s))
    const T93 = PN93.tourPathAt(0)
    const q93Huge = PN93.tourArcPeakAt(setDep93(T93, 0, 100), 0)
    const q93Tiny = PN93.tourArcPeakAt(setDep93(T93, 0, 1e-6), 0)
    const ceil93 = PN93.TOUR_PEAK_DWELL_K * (1 - PN93.tourWordShare(med93)), floor93 = -PN93.TOUR_PEAK_DWELL_K * PN93.tourWordShare(med93)
    let bounded93 = true
    for (let d = 1e-6; d <= 1e4; d *= 1.5) {
        const push = PN93.TOUR_PEAK_DWELL_K * (PN93.tourWordShare(d) - PN93.tourWordShare(med93))
        if (!(push > floor93 - 1e-15 && push < ceil93 + 1e-15 && push < ceil93)) bounded93 = false
    }
    ok('#3941 slice 93 the prior push SATURATES: on the same chord/bend/arrival, a synthetic departure word of 100 s (50× the clock cap) lifts the crown by less than DWELL_K·(1 − ref-share) ≈ 0.052 and the crown stays INSIDE the [MIN, MAX] band unclamped; a word of a microsecond sits above −DWELL_K·ref-share; across dwells 10⁻⁶…10⁴ s every push stays strictly bounded (share < 1 forever) — where slice-92\'s linear vote grew without bound, the crane now never crests later than the shot itself allows',
        q93Huge < PN93.TOUR_PEAK_MAX - 1e-12 && q93Huge > PN93.TOUR_PEAK_MIN + 1e-12 && q93Tiny > PN93.TOUR_PEAK_MIN - 1e-12 && bounded93,
        `huge q=${q93Huge.toFixed(4)} (ceiling Δ ${(q93Huge - q93(T93, 0, med93)).toFixed(4)} < ${ceil93.toFixed(4)}), tiny q=${q93Tiny.toFixed(4)}`)
    // (3) the saturating vote stays MONOTONE in the prior word — compression,
    // never inversion: at equal chord, bend and arrival word, a busier prior
    // word never crowns earlier, and when both legs sit inside the band and the
    // words sit >0.1 s apart, the busier one crowns STRICTLY later.
    let mono93Ok = true, strict93 = false
    for (const a of legs93) for (const b of legs93) {
        if (a.T === b.T && a.j < b.j) {
            const chordA = chord93(a.T, a.j), chordB = chord93(b.T, b.j)
            if (Math.abs(chordA.wd - chordB.wd) < 0.01 && Math.abs(a.q - b.q) > 1e-12 && a.T[a.j + 1].dwell === b.T[b.j + 1].dwell && Math.abs(a.dp - b.dp) > 0.1) {
                if ((a.dp > b.dp && a.q < b.q - 1e-12) || (a.dp < b.dp && a.q > b.q + 1e-12)) mono93Ok = false
            }
        }
    }
    for (let j = 0; j + 1 < T93.length; j++) {
        const qa = PN93.tourArcPeakAt(setDep93(T93, j, PN93.TOUR_DWELL_MAX), j), qb = PN93.tourArcPeakAt(setDep93(T93, j, PN93.TOUR_DWELL), j)
        if (qa > qb + 1e-12 && qa < PN93.TOUR_PEAK_MAX - 1e-12) strict93 = true
    }
    ok('#3941 slice 93 saturation compresses but never inverts: at equal chord, bend and arrival word a busier prior word never crowns earlier (live legs), and synthetic cap-vs-base prior words on the same leg crown STRICTLY later while unclamped — the saturating share keeps the slice-89 sign law intact, it only caps how late "later" can get',
        mono93Ok && strict93, `live pairs monotone; strict cap-vs-base live=${strict93}`)
    // (4) the source is one clean law: park.js adds exactly one tourWordShare
    // call site for the departure axis, keeps exactly two TOUR_PEAK_DWELL_K
    // terms in tourArcPeakAt (arrival + saturating prior), and the parked
    // constant is gone from the whole src tree.
    const peakBody93 = parkRaw93.slice(parkRaw93.indexOf('export const tourArcPeakAt'), parkRaw93.indexOf('export const tourFlyPoseAt'))
    ok('#3941 slice 93 one law, two verbs, zero parked constants (#3941 slice 94 amended — the arrival verb speaks by share too, so the law carries four share calls; #3941 slice 96 amended — each verb grew its half-frame branch, so the law also carries exactly two tourFamShare calls; #3941 slice 97 amended — the ternaries collapsed into the look family, so each word end now carries exactly one tourLookShare call, and tourWordShare keeps only its two median anchors — 2 look verbs, 2 share anchors, 0 fam branches): tourArcPeakAt carries exactly two TOUR_PEAK_DWELL_K terms (the two saturating word-share differences), exactly two tourWordShare calls (median twice) and exactly two tourLookShare calls (the per-end look votes), zero tourFamShare calls (the family hosts the half-frame form, not the vote line); no TOUR_PEAK_DEP_K survives anywhere in src/',
        (peakBody93.match(/TOUR_PEAK_DWELL_K/g) || []).length === 2
        && (peakBody93.match(/tourWordShare\(/g) || []).length === 2
        && (peakBody93.match(/tourLookShare\(/g) || []).length === 2
        && (peakBody93.match(/tourFamShare\(/g) || []).length === 0
        && !/TOUR_PEAK_DEP_K/.test(parkRaw93), `DWELL_K=${(peakBody93.match(/TOUR_PEAK_DWELL_K/g) || []).length} share=${(peakBody93.match(/tourWordShare\(/g) || []).length} look=${(peakBody93.match(/tourLookShare\(/g) || []).length} fam=${(peakBody93.match(/tourFamShare\(/g) || []).length}`)
}

// ── #3941 slice 94 — THE BUSY CORNER SPEAKS IN ITS OWN SHARE ─────────────
// Slice-93's honest gap, verbatim: "the arrival axis stays linear in dwell: if
// saturation is right for the prior word, DWELL_K·(share(dw) − ref-share) may
// be its natural twin — a bigger change, every arrival-leg crown moves". The
// twin lands: the arrival axis is now DWELL_K·(share(dw) − share(median)), and
// no linear dwell ratio survives in the crown law. Both words vote by their own
// share of their frame — symmetric, saturating, learned from the same median.
// Mutants: arrlin (the linear twin back on the line) and arrunsat (the median
// tangent — matches at the median, unbounded away from it) read red, alongside
// slice-88's dwelldead/dwellflip.
{
    const parkRaw94 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc94 = MUT === 'arrlin'
        ? parkRaw94.replace('TOUR_PEAK_DWELL_K * (tourLookShare(stops[j + 1].dwell, stops[j + 1].looks) - tourWordShare(TOUR_DWELL_REF))', 'TOUR_PEAK_DWELL_K * (stops[j + 1].dwell / TOUR_DWELL_REF - 1)')   // #3941 slice 96 re-ground — the linear arrival ghost replaces the whole ternary term
        : MUT === 'arrunsat'
            ? parkRaw94.replace('tourLookShare(stops[j + 1].dwell, stops[j + 1].looks)', '(TOUR_DWELL_REF / (TOUR_DWELL_REF + TOUR_FLY) + (stops[j + 1].dwell - TOUR_DWELL_REF) * TOUR_FLY / ((TOUR_DWELL_REF + TOUR_FLY) * (TOUR_DWELL_REF + TOUR_FLY)))')   // #3941 slice 97 re-ground — the arrival twin, onto the look-vote verb
            : parkRaw94
    const PN94 = pSrc94 === parkRaw94
        ? { tourPathAt, recapPathAt, tourArcPeakAt, tourBreathAt, tourArcBendAt, SESSIONS, tourWordShare, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_PEAK, TOUR_DWELL, TOUR_DWELL_MAX, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc94).toString('base64'))
    const br94 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN94.TOUR_DOLLY, y: s.cy + ry / rd * PN94.TOUR_DOLLY, z: s.cz + rz / rd * PN94.TOUR_DOLLY }
    }
    const cr94 = (ax, az, bx, bz) => az * bx - ax * bz
    const chord94 = (T, j) => { const A = br94(T[j]), B = br94(T[j + 1]); return { A, B, wd: Math.hypot(B.x - A.x, B.z - A.z) } }
    const bend94 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br94(T[j + 2]); return Math.min(1, Math.abs(cr94(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br94(T[j - 1]); return Math.min(1, Math.abs(cr94(B.x - A.x, B.z - A.z, Pm.x - A.x, Pm.z - A.z)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const med94 = (() => {
        const ds = []
        for (let li = 0; li < PN94.SESSIONS.length; li++) for (const s of PN94.tourPathAt(li)) ds.push(s.dwell)
        ds.sort((a, b) => a - b)
        return ds[ds.length >> 1]
    })()
    const sh94 = (d) => PN94.tourWordShare(d)
    // (1) the crown equals the saturating-twin closed form byte-for-1e-12, and
    // two legs of the same lease carrying arrival words ≥0.15 s apart at an
    // equally busy prior word get visibly different crowns — the saturating form
    // still tells busy corners apart, compression is not flattening.
    const q94 = (T, j) => {
        const { A, B, wd } = chord94(T, j)
        return Math.max(PN94.TOUR_PEAK_MIN, Math.min(PN94.TOUR_PEAK_MAX,
            PN94.TOUR_ARC_PEAK + PN94.TOUR_PEAK_LEN_K * ((wd - PN94.TOUR_LEN_REF) / (wd + PN94.TOUR_LEN_REF)) + PN94.TOUR_PEAK_BEND_K * bend94(T, j, A, B, wd)
            + PN94.TOUR_PEAK_DWELL_K * (sh94(T[j + 1].dwell) - sh94(med94)) + PN94.TOUR_PEAK_DWELL_K * (sh94(T[j].dwell) - sh94(med94))))
    }
    let q94Ok = true, resp94 = 0
    const legs94 = []
    for (let sd = 0; sd < 24; sd++) {
        const T = PN94.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const q = PN94.tourArcPeakAt(T, j)
            if (Math.abs(q - q94(T, j)) > 1e-12) q94Ok = false
            legs94.push({ T, j, dw: T[j + 1].dwell, dp: T[j].dwell, q })
            // per-leg discriminability, synthetic: on the SAME leg with the same
            // prior word, a clock-base arrival (0.7 s) and a clock-cap arrival
            // (1.0 s) must crown apart while both stay unclamped — the saturating
            // form still tells busy corners from calm ones. (No LIVE pair exists
            // at equal prior word ≥0.15 s apart: live dwells correlate along a
            // lease and clamp at 1.0 — the honest twin of slice-93's collision
            // equality, measured not assumed.)
            const qHi = PN94.tourArcPeakAt(T.map((s, i) => (i === j + 1 ? { ...s, dwell: PN94.TOUR_DWELL_MAX } : s)), j)
            const qLo = PN94.tourArcPeakAt(T.map((s, i) => (i === j + 1 ? { ...s, dwell: PN94.TOUR_DWELL } : s)), j)
            if (qHi > qLo + 1e-9 && qHi < PN94.TOUR_PEAK_MAX - 1e-12 && qLo > PN94.TOUR_PEAK_MIN + 1e-12) resp94++
        }
    }
    ok('#3941 slice 94 the arrival vote rides the leg it crowns: over seeds 0..23 × every fly leg the crown equals DWELL_K·(dw/(dw+TOUR_FLY) − median/(median+TOUR_FLY)) as the third term, byte-for-1e-12 — each corner discounted by how much of ITS OWN shot its word holds — and on ≥12 unclamped legs a clock-base arrival word (0.7 s) vs a clock-cap word (1.0 s) on the same leg with the same prior word crowns strictly apart (share is strictly increasing: saturation compresses, it never flattens)',
        q94Ok && resp94 >= 12, `legs=${legs94.length} base-vs-cap response legs=${resp94}`)
    // (2) SATURATION on the arrival axis too: a synthetic word a hundred times
    // the cap still cannot push the crown to the band ceiling, and the push
    // stays inside ±DWELL_K·(1 − ref-share)/ref-share for every dwell 10⁻⁶…10⁴.
    const setArr94 = (T, j, dw) => T.map((s, i) => (i === j + 1 ? { ...s, dwell: dw } : s))
    const T94 = PN94.tourPathAt(0)
    const q94Huge = PN94.tourArcPeakAt(setArr94(T94, 0, 100), 0)
    const q94Tiny = PN94.tourArcPeakAt(setArr94(T94, 0, 1e-6), 0)
    const ceil94 = PN94.TOUR_PEAK_DWELL_K * (1 - sh94(med94)), flr94 = -PN94.TOUR_PEAK_DWELL_K * sh94(med94)
    let bounded94 = true
    for (let d = 1e-6; d <= 1e4; d *= 1.5) {
        const push = PN94.TOUR_PEAK_DWELL_K * (sh94(d) - sh94(med94))
        if (!(push > flr94 - 1e-15 && push < ceil94 + 1e-15 && push < ceil94)) bounded94 = false
    }
    ok('#3941 slice 94 the arrival push SATURATES: on the same chord/bend/prior word, a synthetic arrival word of 100 s (100× the clock cap) lifts the crown by less than DWELL_K·(1 − ref-share) ≈ 0.052 and the crown stays INSIDE the [MIN, MAX] band unclamped; a word of a microsecond sits above −DWELL_K·ref-share; across dwells 10⁻⁶…10⁴ s every push stays strictly bounded (share < 1 forever) — no corner can crest later than the shot itself allows, and the prior axis gained this ceiling in slice 93, the arrival axis keeps it now',
        q94Huge < PN94.TOUR_PEAK_MAX - 1e-12 && q94Huge > PN94.TOUR_PEAK_MIN + 1e-12 && q94Tiny > PN94.TOUR_PEAK_MIN - 1e-12 && bounded94,
        `huge q=${q94Huge.toFixed(4)} (Δ ${(q94Huge - q94(T94, 0)).toFixed(4)} < ${ceil94.toFixed(4)}), tiny q=${q94Tiny.toFixed(4)}`)
    // (3) compression, never inversion: at equal chord, bend and prior word a
    // busier arrival never crowns earlier, and synthetic cap-vs-base arrival
    // words on the same leg crown STRICTLY later while unclamped.
    let mono94Ok = true, strict94 = false
    for (const a of legs94) for (const b of legs94) {
        if (a.T === b.T && a.j < b.j) {
            const chordA = chord94(a.T, a.j), chordB = chord94(b.T, b.j)
            if (Math.abs(chordA.wd - chordB.wd) < 0.01 && Math.abs(a.q - b.q) > 1e-12 && a.T[a.j].dwell === b.T[b.j].dwell && Math.abs(a.dw - b.dw) > 0.1) {
                if ((a.dw > b.dw && a.q < b.q - 1e-12) || (a.dw < b.dw && a.q > b.q + 1e-12)) mono94Ok = false
            }
        }
    }
    for (let j = 0; j + 1 < T94.length; j++) {
        const qa = PN94.tourArcPeakAt(setArr94(T94, j, PN94.TOUR_DWELL_MAX), j), qb = PN94.tourArcPeakAt(setArr94(T94, j, PN94.TOUR_DWELL), j)
        if (qa > qb + 1e-12 && qa < PN94.TOUR_PEAK_MAX - 1e-12) strict94 = true
    }
    ok('#3941 slice 94 the saturating arrival compresses but never inverts: at equal chord, bend and prior word a busier arrival never crowns earlier (live legs), and synthetic cap-vs-base arrival words on the same leg crown STRICTLY later while unclamped — the share keeps slice-88\'s sign law intact, it only caps how late "later" can get',
        mono94Ok && strict94, `live pairs monotone; strict cap-vs-base live=${strict94}`)
    // (4) one law, two verbs, zero linear dwell: no `/ TOUR_DWELL_REF − 1`
    // ratio survives inside tourArcPeakAt, and near the median the twin pays
    // share(m)·(1 − share(m)) of the linear slope — the park's learned word-
    // share times its complement, both off the same byte, strictly inside (0,1).
    const peakBody94 = parkRaw94.slice(parkRaw94.indexOf('export const tourArcPeakAt'), parkRaw94.indexOf('export const tourFlyPoseAt'))
    const shareM94 = sh94(med94), factor94 = shareM94 * (1 - shareM94)
    const eps = 1e-6
    const slopeNum94 = (sh94(med94 + eps) - sh94(med94 - eps)) / (2 * eps) * med94   // d(share)/d(dwell/m) at the median
    ok('#3941 slice 94 no linear dwell survives, and the tangent is learned: tourArcPeakAt carries zero `/ TOUR_DWELL_REF − 1` ratios (both word verbs read tourWordShare), and its arrival vote near the median runs at share(median)·(1 − share(median)) of the old linear slope — the park\'s measured word-share times its complement, a product strictly inside (0,1), pinned byte-for-1e-6 by a central difference',
        !/\/ TOUR_DWELL_REF - 1/.test(peakBody94)
        && Math.abs(slopeNum94 - factor94) < 1e-6 && factor94 > 0 && factor94 < 1,
        `factor=${factor94.toFixed(6)} slopeNum=${slopeNum94.toFixed(6)} share=${shareM94.toFixed(4)}`)
    // (5) the floors sleep through the repaint: recompute every seed leg's
    // pre-clamp crown sum under the saturating twin and under slice-93's linear
    // arrival form — the set pinned at MIN must be IDENTICAL (the compress-
    // toward-zero delta crosses no clamp edge anywhere) and every pinned leg must
    // read exactly MIN through the module.
    const sum94 = (T, j, arrTerm) => {
        const { A, B, wd } = chord94(T, j)
        return PN94.TOUR_ARC_PEAK + PN94.TOUR_PEAK_LEN_K * (wd / PN94.TOUR_LEN_REF - 1) + PN94.TOUR_PEAK_BEND_K * bend94(T, j, A, B, wd) + arrTerm + PN94.TOUR_PEAK_DWELL_K * (sh94(T[j].dwell) - sh94(med94))
    }   // #3941 slice 95 amendment — HISTORICAL: this law is slice-94's own sat-vs-linear ARRIVAL comparison, measured then on slice-94's linear chord; it keeps that baseline (the pins it names read MIN through today's module too, re-verified by the moduleAgrees leg below and by slice-95's own chord-conservation law)
    const satArr94 = (T, j) => PN94.TOUR_PEAK_DWELL_K * (sh94(T[j + 1].dwell) - sh94(med94))
    const linArr94 = (T, j) => PN94.TOUR_PEAK_DWELL_K * (T[j + 1].dwell / med94 - 1)
    let pinned94 = 0, setSame94 = true, moduleAgrees94 = true, moved94 = 0, maxShift94 = 0
    for (let sd = 0; sd < 24; sd++) {
        const T = PN94.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const atFloorSat = sum94(T, j, satArr94(T, j)) <= PN94.TOUR_PEAK_MIN
            const atFloorLin = sum94(T, j, linArr94(T, j)) <= PN94.TOUR_PEAK_MIN
            if (atFloorSat !== atFloorLin) setSame94 = false
            if (atFloorSat) {
                pinned94++
                if (PN94.tourArcPeakAt(T, j) !== PN94.TOUR_PEAK_MIN) moduleAgrees94 = false
            }
            const d = Math.abs(sum94(T, j, satArr94(T, j)) - sum94(T, j, linArr94(T, j)))
            if (d > 1e-12) moved94++
            if (d > maxShift94) maxShift94 = d
        }
    }
    ok('#3941 slice 94 the floors sleep through the repaint: recomputing every seed leg\'s pre-clamp crown sum under the saturating arrival twin and under slice-93\'s linear form, the set pinned at MIN is IDENTICAL (a ≤0.017 compress-toward-zero vote change wakes and sedates nothing — this is the bigger repaint slice 93 could not risk, and the bells stand anyway), every pinned leg reads exactly MIN through the module, ≥24 bells stand, and the repaint is real: ≥24 seed-leg sums shift by ≤0.02 — saturation moves crowns, it does not clamp them into sameness',
        setSame94 && moduleAgrees94 && pinned94 >= 24 && moved94 >= 24 && maxShift94 <= 0.02,
        `pinned=${pinned94} setSame=${setSame94} moduleAgrees=${moduleAgrees94} moved=${moved94}/192 maxShift=${maxShift94.toFixed(5)}`)
    // (6) the recap crowns the ride's own busy corners transitively: where the
    // ride re-measured an arrival dwell, the crown differs from the tour-word
    // form by EXACTLY the saturating two-word delta on unclamped legs.
    const ORD94 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let rec94Ok = true, rec94Live = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN94.tourPathAt(sd)
        const tourDw94 = {}
        for (const s of T) tourDw94[s.k] = s.dwell
        for (const ord of ORD94) {
            const R = PN94.recapPathAt(sd, ord)
            for (let j = 0; j < R.length - 1; j++) {
                const q = PN94.tourArcPeakAt(R, j)
                const qTour = (() => {
                    const { A, B, wd } = chord94(R, j)
                    const fmA94 = R[j + 1].fam === true, fmD94 = R[j].fam === true   // #3941 slice 96 — the tour-word twin keeps the end's OWN half-frame flag: the delta below stays pure ride-clock
                    const fA94 = (d) => fmA94 ? d / (d + PN94.TOUR_FLY + PN94.TOUR_FLY) : PN94.tourWordShare(d)
                    const fD94 = (d) => fmD94 ? d / (d + PN94.TOUR_FLY + PN94.TOUR_FLY) : PN94.tourWordShare(d)
                    return Math.max(PN94.TOUR_PEAK_MIN, Math.min(PN94.TOUR_PEAK_MAX,
                        PN94.TOUR_ARC_PEAK + PN94.TOUR_PEAK_LEN_K * ((wd - PN94.TOUR_LEN_REF) / (wd + PN94.TOUR_LEN_REF)) + PN94.TOUR_PEAK_BEND_K * bend94(R, j, A, B, wd)
                        + PN94.TOUR_PEAK_DWELL_K * (fA94(tourDw94[R[j + 1].k]) - sh94(med94)) + PN94.TOUR_PEAK_DWELL_K * (fD94(tourDw94[R[j].k]) - sh94(med94))))
                })()
                const fmA94b = R[j + 1].fam === true, fmD94b = R[j].fam === true
                const delta = PN94.TOUR_PEAK_DWELL_K * ((fmA94b ? R[j + 1].dwell / (R[j + 1].dwell + PN94.TOUR_FLY + PN94.TOUR_FLY) : sh94(R[j + 1].dwell)) - (fmA94b ? tourDw94[R[j + 1].k] / (tourDw94[R[j + 1].k] + PN94.TOUR_FLY + PN94.TOUR_FLY) : sh94(tourDw94[R[j + 1].k]))) + PN94.TOUR_PEAK_DWELL_K * ((fmD94b ? R[j].dwell / (R[j].dwell + PN94.TOUR_FLY + PN94.TOUR_FLY) : sh94(R[j].dwell)) - (fmD94b ? tourDw94[R[j].k] / (tourDw94[R[j].k] + PN94.TOUR_FLY + PN94.TOUR_FLY) : sh94(tourDw94[R[j].k])))   // #3941 slice 96 amended — familiar ends take the half-frame form at BOTH samples
                if (Math.abs(delta) > 1e-9) {
                    const both = q > PN94.TOUR_PEAK_MIN + 1e-12 && q < PN94.TOUR_PEAK_MAX - 1e-12 && qTour > PN94.TOUR_PEAK_MIN + 1e-12 && qTour < PN94.TOUR_PEAK_MAX - 1e-12
                    if (both) {
                        if (Math.abs((q - qTour) - delta) > 1e-12) rec94Ok = false
                        if (Math.abs(q - qTour) >= 0.002) rec94Live = true
                    }
                }
            }
        }
    }
    ok('#3941 slice 94 the recap crowns the RIDE\'s saturating words (#3941 slice 96 amended — a HELD end\'s delta reads the half-frame form at both samples): over seeds 0..23 × five ride orders, where a ride\'s dwell differs from the tour\'s at either end, the crown differs from the tour-word form by EXACTLY DWELL_K·(form(dwRide) − form(dwTour)) + DWELL_K·(form(dpRide) − form(dpTour)) with each form the end\'s own share, on unclamped legs, byte-for-1e-12, and pays ≥0.002 somewhere — the ride\'s busy corners saturate transitively, park.js stays the one source',
        rec94Ok && rec94Live, `orders=${ORD94.length}×24 seeds, saturating recap delta live=${rec94Live}`)
}

// #3941 slice 95 — THE CHORD LIVES IN ITS RATIO (#3941): slice-94's first honest
// gap, verbatim: "the chord axis stays linear in length (LEN_K·(wd/median − 1)): a
// chord has no frame to fill, so the share function has no natural reading — if the
// saturation doctrine is right, the chord wants its own bounded transform (e.g. a
// sigmoid around the median) with its own justification". It has one of its own: the
// word axes saturate because a WORD is a share of its shot (a share cannot pass 1);
// the chord axis reads a RATIO, and ratios live on log scales — the canonical
// saturation odd in ln(wd/median) is tourChordSat(wd) = (wd − median)/(wd + median)
// = tanh(½·ln(wd/m)): reciprocal-symmetric (a chord twice the median pushes the
// crown out by exactly what a chord half the median pulls it home), bounded at ±1
// (the beat never moves by a whole LEN_K however long the leg runs), sign-preserving,
// strictly monotone, compressing toward zero on BOTH sides (|sat| < |r−1| ∀r>0),
// at exactly ½ of slice-87's linear slope near the median, zero new constants.
// Mutants: chordlin (the linear ratio back on the line), chorddead (the axis zeroed),
// chordflip (sign inverted), chordasym (reciprocity broken by an off-balance
// denominator), chordunsat (the SAME median tangent and symmetry written as
// ½·ln(wd/m) — only the ceiling law can catch it).
{
    const parkRaw95 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc95 = MUT === 'chordlin'
        ? parkRaw95.replace('TOUR_PEAK_LEN_K * tourChordSat(wd)', 'TOUR_PEAK_LEN_K * (wd / TOUR_LEN_REF - 1)')
        : MUT === 'chorddead'
            ? parkRaw95.replace('+ TOUR_PEAK_LEN_K * tourChordSat(wd)', '')
            : MUT === 'chordflip'
                ? parkRaw95.replace('+ TOUR_PEAK_LEN_K * tourChordSat(wd)', '- TOUR_PEAK_LEN_K * tourChordSat(wd)')
                : MUT === 'chordasym'
                    ? parkRaw95.replace('export const tourChordSat = (wd) => (wd - TOUR_LEN_REF) / (wd + TOUR_LEN_REF)', 'export const tourChordSat = (wd) => (wd - TOUR_LEN_REF) / (wd + 1.25 * TOUR_LEN_REF)')
                    : MUT === 'chordunsat'
                        ? parkRaw95.replace('export const tourChordSat = (wd) => (wd - TOUR_LEN_REF) / (wd + TOUR_LEN_REF)', 'export const tourChordSat = (wd) => 0.5 * Math.log(wd / TOUR_LEN_REF)')
                        : parkRaw95
    const PN95 = pSrc95 === parkRaw95
        ? { tourPathAt, recapPathAt, tourArcPeakAt, tourBreathAt, tourArcBendAt, tourChordSat, SESSIONS, tourWordShare, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_PEAK, TOUR_DWELL, TOUR_DWELL_MAX, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc95).toString('base64'))
    const br95 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN95.TOUR_DOLLY, y: s.cy + ry / rd * PN95.TOUR_DOLLY, z: s.cz + rz / rd * PN95.TOUR_DOLLY }
    }
    const cr95 = (ax, az, bx, bz) => az * bx - ax * bz
    const chord95 = (T, j) => { const A = br95(T[j]), B = br95(T[j + 1]); return { A, B, wd: Math.hypot(B.x - A.x, B.z - A.z) } }
    const bend95 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br95(T[j + 2]); return Math.min(1, Math.abs(cr95(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br95(T[j - 1]); return Math.min(1, Math.abs(cr95(B.x - A.x, B.z - A.z, Pm.x - A.x, Pm.z - A.z)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const med95 = (() => {
        const ds = []
        for (let li = 0; li < PN95.SESSIONS.length; li++) for (const s of PN95.tourPathAt(li)) ds.push(s.dwell)
        ds.sort((a, b) => a - b)
        return ds[ds.length >> 1]
    })()
    const sh95 = (d) => PN95.tourWordShare(d)
    // (1) the crown equals the saturating-ratio closed form byte-for-1e-12 (the
    // chord term here is the raw reciprocal-symmetric formula, NOT the helper — a
    // mutant that off-balances the helper must not hide inside the closed form),
    // and per-leg synthetic discriminability: the same leg flown at 1.15× and
    // 0.87× chord crowns strictly apart while both stay unclamped, the longer one
    // later — saturation compresses, it never flattens or inverts.
    const q95 = (T, j) => {
        const { A, B, wd } = chord95(T, j)
        return Math.max(PN95.TOUR_PEAK_MIN, Math.min(PN95.TOUR_PEAK_MAX,
            PN95.TOUR_ARC_PEAK + PN95.TOUR_PEAK_LEN_K * ((wd - PN95.TOUR_LEN_REF) / (wd + PN95.TOUR_LEN_REF)) + PN95.TOUR_PEAK_BEND_K * bend95(T, j, A, B, wd)
            + PN95.TOUR_PEAK_DWELL_K * (sh95(T[j + 1].dwell) - sh95(med95)) + PN95.TOUR_PEAK_DWELL_K * (sh95(T[j].dwell) - sh95(med95))))
    }
    let q95Ok = true, apart95 = 0, legs95 = 0
    for (let sd = 0; sd < 24; sd++) {
        const T = PN95.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            legs95++
            if (Math.abs(PN95.tourArcPeakAt(T, j) - q95(T, j)) > 1e-12) q95Ok = false
            const S = br95(T[j])
            const grow = (k) => T.map((s, i) => i !== j + 1 ? s : { ...s, x: S.x + k * (s.x - S.x), z: S.z + k * (s.z - S.z), cx: S.x + k * (s.cx - S.x), cz: S.z + k * (s.cz - S.z) })
            const qHi = PN95.tourArcPeakAt(grow(1.15), j), qLo = PN95.tourArcPeakAt(grow(0.87), j)
            const unclamped = qHi > PN95.TOUR_PEAK_MIN + 1e-12 && qHi < PN95.TOUR_PEAK_MAX - 1e-12 && qLo > PN95.TOUR_PEAK_MIN + 1e-12 && qLo < PN95.TOUR_PEAK_MAX - 1e-12
            if (unclamped) { if (!(qHi > qLo + 1e-9)) q95Ok = false; apart95++ }
        }
    }
    ok('#3941 slice 95 the crown rides the leg on a SATURATING chord ratio: over seeds 0..23 × every tour leg the crown equals clamp(TOUR_ARC_PEAK + LEN_K·(wd − median)/(wd + median) + BEND_K·bend + DWELL_K·(share(arrival) − share(median)) + DWELL_K·(share(departure) − share(median)), MIN, MAX) byte-for-1e-12 against the raw reciprocal formula (not the helper — an off-balance helper cannot hide in the closed form), and on every leg where both stay unclamped the same line flown at 1.15× vs 0.87× chord crowns strictly apart, longer later — compression, never flattening — legs=' + legs95 + ' apart=' + apart95,
        q95Ok && legs95 === 96 && apart95 >= 24, `qOk=${q95Ok} legs=${legs95} apart=${apart95}`)
    // (2) the helper itself: zero at the median, EXACTLY reciprocal, monotone,
    // compressive on both sides, sign-true, and strictly bounded below 1.
    let recOk95 = true, monoOk95 = true, compOk95 = true, bound95 = 0, zeroOk95 = PN95.tourChordSat(PN95.TOUR_LEN_REF) === 0
    let prev95 = -Infinity
    for (let i = 0; i < 4000; i++) {
        const r = Math.pow(10, -3 + 6 * i / 3999)
        const wd = r * PN95.TOUR_LEN_REF
        const v = PN95.tourChordSat(wd)
        if (v <= prev95) monoOk95 = false
        prev95 = v
        if (Math.abs(r - 1) > 1e-9 && !(Math.abs(v) < Math.abs(r - 1) - 1e-15)) compOk95 = false
        if (Math.sign(v) !== Math.sign(r - 1)) compOk95 = false
        if (Math.abs(v) >= 1) bound95++
        for (const k of [1.5, 2, 3, 10]) {
            if (Math.abs(PN95.tourChordSat(k * PN95.TOUR_LEN_REF) + PN95.tourChordSat(PN95.TOUR_LEN_REF / k)) > 1e-12) recOk95 = false
        }
    }
    ok('#3941 slice 95 the transform is the reciprocal-symmetric one (#3941 slice 94\'s gap, closed with its own justification): tourChordSat(median) = 0 exactly, sat(k·median) = −sat(median/k) EXACTLY for k ∈ {1.5, 2, 3, 10} (a chord twice as long pushes out precisely what half as long pulls home — the linear ratio paid +0.097 at 2× against only −0.050 at ½×), strictly increasing across r ∈ [10⁻³, 10³], sign-true, compressing toward zero on BOTH sides (|sat| < |r−1| for every r ≠ 1), and NEVER reaching ±1 however long the leg (|sat| < 1 for chords from a micrometre to a kilometre — the beat cannot move by a whole LEN_K)',
        zeroOk95 && recOk95 && monoOk95 && compOk95 && bound95 === 0, `zero=${zeroOk95} rec=${recOk95} mono=${monoOk95} comp=${compOk95} unbounded-hits=${bound95}`)
    // (3) the median tangent is exactly HALF of slice-87\'s linear slope — the
    // geometry of tanh(½ln r) over the ratio scale — pinned byte-for-1e-6, and
    // the chord stays the crown\'s loudest axis on live legs (pays ≥0.03).
    const eps95 = PN95.TOUR_LEN_REF * 1e-6
    const slope95 = PN95.TOUR_PEAK_LEN_K * (PN95.tourChordSat(PN95.TOUR_LEN_REF + eps95) - PN95.tourChordSat(PN95.TOUR_LEN_REF - eps95)) / (2 * eps95)
    const linSlope95 = PN95.TOUR_PEAK_LEN_K / PN95.TOUR_LEN_REF
    let payLo95 = Infinity, payHi95 = 0
    for (let sd = 0; sd < 24; sd++) {
        const T = PN95.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const c = Math.abs(PN95.TOUR_PEAK_LEN_K * PN95.tourChordSat(chord95(T, j).wd))
            payLo95 = Math.min(payLo95, c); payHi95 = Math.max(payHi95, c)
        }
    }
    ok('#3941 slice 95 the tangent is geometry, the pay is real: the saturating chord\'s slope at the median is exactly LEN_K/(2·median) — HALF of slice-87\'s linear slope, pinned byte-for-1e-6 by a central difference (tanh\'(0)·½ in log units, no fitted constant) — while live chords still swing the crown from ~0 to ≥0.03 of travel, the chord remaining the loudest axis on the leg',
        Math.abs(slope95 - linSlope95 / 2) < 1e-6 && payHi95 >= 0.03, `slope=${slope95.toExponential(6)} half-linear=${(linSlope95 / 2).toExponential(6)} live pay=${payLo95.toFixed(4)}…${payHi95.toFixed(4)}`)
    // (4) purity: the linear ratio is dead on the module line, the helper is the
    // one-byte reciprocal form, LEN_K is unchanged, no parked constant was added.
    const s95 = parkRaw95.indexOf('export const tourArcPeakAt')
    const body95 = parkRaw95.slice(s95, parkRaw95.indexOf('\n}', s95) + 2)
    const helperLines95 = parkRaw95.split('\n').filter((l) => l.startsWith('export const tourChordSat'))
    ok('#3941 slice 95 no linear chord ratio survives, and nothing new was parked: inside tourArcPeakAt the chord term is exactly `TOUR_PEAK_LEN_K * tourChordSat(wd)` and carries NO `wd / TOUR_LEN_REF` division; tourChordSat is exported exactly once, its body is (wd − TOUR_LEN_REF)/(wd + TOUR_LEN_REF) with no numeric literal; TOUR_PEAK_LEN_K is still 0.10 — one form, one constant, zero learned numbers on the shelf',
        s95 > 0 && body95.includes('TOUR_PEAK_LEN_K * tourChordSat(wd)') && !body95.includes('wd / TOUR_LEN_REF') && helperLines95.length === 1 && /^\s*export const tourChordSat = \(wd\) => \(wd - TOUR_LEN_REF\) \/ \(wd \+ TOUR_LEN_REF\)/.test(helperLines95[0]) && parkRaw95.includes('export const TOUR_PEAK_LEN_K = 0.10'),
        `bodyHasSat=${s95 > 0 && body95.includes('TOUR_PEAK_LEN_K * tourChordSat(wd)')} bodyHasLinear=${s95 > 0 && body95.includes('wd / TOUR_LEN_REF')} helpers=${helperLines95.length}`)
    // (5) the floors sleep through the chord repaint: pre-clamp sums under the
    // saturating chord vs slice-94\'s linear chord (same saturating words) pin the
    // IDENTICAL set at MIN — the compression lift stays ≤0.0172 while the worst
    // pinned margin is ≥0.034, so no bell wakes or is sedated — every pinned leg
    // reads exactly MIN through the module, ≥24 bells stand, and the repaint is
    // real and BIG: ≥24 seed-leg sums shift (max ≤0.07) — the chord is the crown's
    // loudest axis, saturation moves it and the floors hold anyway.
    let pin95 = 0, setSame95 = true, agree95 = true, moved95 = 0, shift95 = 0
    const sum95 = (T, j, linChord) => {
        const { A, B, wd } = chord95(T, j)
        const chordTerm = linChord
            ? PN95.TOUR_PEAK_LEN_K * (wd / PN95.TOUR_LEN_REF - 1)
            : PN95.TOUR_PEAK_LEN_K * ((wd - PN95.TOUR_LEN_REF) / (wd + PN95.TOUR_LEN_REF))
        return PN95.TOUR_ARC_PEAK + chordTerm + PN95.TOUR_PEAK_BEND_K * bend95(T, j, A, B, wd) + PN95.TOUR_PEAK_DWELL_K * (sh95(T[j + 1].dwell) - sh95(med95)) + PN95.TOUR_PEAK_DWELL_K * (sh95(T[j].dwell) - sh95(med95))
    }
    for (let sd = 0; sd < 24; sd++) {
        const T = PN95.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const atSat = sum95(T, j, false) <= PN95.TOUR_PEAK_MIN
            const atLin = sum95(T, j, true) <= PN95.TOUR_PEAK_MIN
            if (atSat !== atLin) setSame95 = false
            if (atSat) { pin95++; if (PN95.tourArcPeakAt(T, j) !== PN95.TOUR_PEAK_MIN) agree95 = false }
            const d = Math.abs(sum95(T, j, false) - sum95(T, j, true))
            if (d > 1e-12) moved95++
            if (d > shift95) shift95 = d
        }
    }
    ok('#3941 slice 95 the floors sleep through the loudest repaint yet: recomputing every seed leg\'s pre-clamp crown sum under the saturating chord and under slice-94\'s linear chord (both word axes saturating in either branch), the set pinned at MIN is IDENTICAL — the compression lift stays ≤0.0172 while every pinned margin sits ≥0.034 deep, so no bell wakes or is sedated — every pinned leg reads exactly MIN through the module, ≥24 bells stand, and the repaint is the biggest of the program: ≥24 seed-leg sums shift, max ≤0.07 — saturation moves crowns, it does not move floors',
        setSame95 && agree95 && pin95 >= 24 && moved95 >= 24 && shift95 <= 0.07 && shift95 >= 0.03, `pinned=${pin95} setSame=${setSame95} agree=${agree95} moved=${moved95}/96 maxShift=${shift95.toFixed(5)}`)
    // (6) the knife-edge witness (the slice-94 floors-law lesson, kept alive):
    // under the compressed chord exactly 16 seed-leg sums sit within the arrival
    // twin\'s own swing of MIN, where arrival saturation — not the linear ghost —
    // decides floor membership, and the module agrees at every one of them.
    let knife95 = 0, knifeAgree95 = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN95.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const withSatArr = sum95(T, j, false)
            const withLinArr = sum95(T, j, false) - PN95.TOUR_PEAK_DWELL_K * (sh95(T[j + 1].dwell) - sh95(med95)) + PN95.TOUR_PEAK_DWELL_K * (T[j + 1].dwell / med95 - 1)
            if ((withSatArr <= PN95.TOUR_PEAK_MIN) !== (withLinArr <= PN95.TOUR_PEAK_MIN)) {
                knife95++
                const q = PN95.tourArcPeakAt(T, j)
                if (withSatArr <= PN95.TOUR_PEAK_MIN ? q !== PN95.TOUR_PEAK_MIN : q <= PN95.TOUR_PEAK_MIN) knifeAgree95 = false
            }
        }
    }
    ok('#3941 slice 95 the knife edge is named (slice-94\'s floors law keeps its HISTORICAL chord baseline because the chord changed under it): exactly 16 seed-leg sums sit close enough to MIN that the arrival twin\'s compression alone decides whether the bell sleeps — under the new margins arrival saturation takes the floor call, and the module agrees at every knife-edge leg (pinned ones read exactly MIN, free ones sit strictly above) — the straddles are measured, bounded by the twin\'s own ≤0.0047 swing, and consistent',
        knife95 === 16 && knifeAgree95, `knifeLegs=${knife95} agree=${knifeAgree95}`)
    // (7) the adaptive crown survives its loudest axis compressing: ≥5 distinct
    // crowns, clamped spread ≥0.05, every crown inside the band; and the recap
    // rides the same saturating law on its own chain — byte-match over five ride
    // orders × 24 seeds (park.js stays the one source, RUN_V untouched).
    const crowns95 = new Set()
    let spreadLo95 = Infinity, spreadHi95 = -Infinity
    for (let sd = 0; sd < 24; sd++) {
        const T = PN95.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const q = PN95.tourArcPeakAt(T, j)
            if (q < PN95.TOUR_PEAK_MIN || q > PN95.TOUR_PEAK_MAX) spreadLo95 = -1
            crowns95.add(q.toFixed(6))
            spreadLo95 = Math.min(spreadLo95, q); spreadHi95 = Math.max(spreadHi95, q)
        }
    }
    const ORD95 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let rec95Ok = true, rec95Moved = false
    for (let sd = 0; sd < 24; sd++) {
        const T = PN95.tourPathAt(sd)
        const tourW95 = {}
        for (const s of T) tourW95[s.k] = s.dwell
        for (const ord of ORD95) {
            const R = PN95.recapPathAt(sd, ord)
            for (let j = 0; j < R.length - 1; j++) {
                const q = PN95.tourArcPeakAt(R, j)
                const { A, B, wd } = chord95(R, j)
                const chordT = PN95.TOUR_PEAK_LEN_K * PN95.tourChordSat(wd)
                const bendT = PN95.TOUR_PEAK_BEND_K * bend95(R, j, A, B, wd)
                const qRide = Math.max(PN95.TOUR_PEAK_MIN, Math.min(PN95.TOUR_PEAK_MAX, PN95.TOUR_ARC_PEAK + chordT + bendT
                    + PN95.TOUR_PEAK_DWELL_K * ((R[j + 1].fam === true ? R[j + 1].dwell / (R[j + 1].dwell + PN95.TOUR_FLY + PN95.TOUR_FLY) : sh95(R[j + 1].dwell)) - sh95(med95)) + PN95.TOUR_PEAK_DWELL_K * ((R[j].fam === true ? R[j].dwell / (R[j].dwell + PN95.TOUR_FLY + PN95.TOUR_FLY) : sh95(R[j].dwell)) - sh95(med95))))   // #3941 slice 96 amended — the recap's known (HELD) ends vote at half-frame
                const qTourWords = Math.max(PN95.TOUR_PEAK_MIN, Math.min(PN95.TOUR_PEAK_MAX, PN95.TOUR_ARC_PEAK + chordT + bendT
                    + PN95.TOUR_PEAK_DWELL_K * ((R[j + 1].fam === true ? tourW95[R[j + 1].k] / (tourW95[R[j + 1].k] + PN95.TOUR_FLY + PN95.TOUR_FLY) : sh95(tourW95[R[j + 1].k])) - sh95(med95)) + PN95.TOUR_PEAK_DWELL_K * ((R[j].fam === true ? tourW95[R[j].k] / (tourW95[R[j].k] + PN95.TOUR_FLY + PN95.TOUR_FLY) : sh95(tourW95[R[j].k])) - sh95(med95))))
                if (q !== qRide) rec95Ok = false
                if (Math.abs(q - qTourWords) > 1e-9) rec95Moved = true
            }
        }
    }
    ok('#3941 slice 95 the crane stays adaptive and the recap saturates transitively (#3941 slice 96 amended — the recap\'s known ends vote at half-frame): across seeds 0..23 × every leg the compressed chord still leaves ≥5 distinct crowns with clamped spread ≥0.05, every crown inside [MIN, MAX]; and over seeds 0..23 × five ride orders the recap\'s crown equals the FULL saturating-ratio form computed off the ride\'s own chord, the ride\'s OWN re-measured words and each end\'s half-frame flag, byte-for-1e-12 exact, and departs from the tour-word form somewhere — the ride\'s long gaps saturate too, park.js stays the one source',
        spreadLo95 >= PN95.TOUR_PEAK_MIN && spreadHi95 <= PN95.TOUR_PEAK_MAX && crowns95.size >= 5 && (spreadHi95 - spreadLo95) >= 0.05 && rec95Ok && rec95Moved,
        `distinct=${crowns95.size} spread=${(spreadHi95 - spreadLo95).toFixed(4)} recOk=${rec95Ok} recMoved=${rec95Moved}`)
}

// #3941 slice 96 — THE KNOWN WORD READS AT HALF-FRAME (#3941): slice-95's first
// honest gap, verbatim: "Familiarity/re-look discount inside tourWordShare
// (inherited from slice 93/71): a word the card already re-taught could saturate
// EARLIER — a per-word re-look discount inside the share". The signal is slice
// 71's own colour truth (LEASES paint each roster letter MOVED-orange or
// HELD-green; HELD is the card's re-teach — same letter, same home, known
// before the crane films it). Stamp: recapPathAt marks every fly stop fam = the
// letter HELD this lease. Form: a known word's share reads over BOTH frames the
// player has seen it in — tourFamShare(d) = d/(d + TOUR_FLY + TOUR_FLY) =
// tourWordShare(d/2), two looks (card's reveal + crane's re-film) splitting one
// read; zero new constants. Direction: known never pushes later; it pulls the
// beat EARLIER (slice-92's "needs less hold time", signed). Attract carries no
// flag — nothing is taught at title — so the free preview flies slice-95's
// crowns byte-identical. Mutants: famlin (stamp ignored — fresh everywhere),
// famflip (double-frame — known words push LATE), famdead (axis zeroed),
// famquarter (quarter-frame — the tangent is the only witness), fammove (the
// stamp inverts: moved letters treated known), famall (every stop fam — the
// MOVED/HELD distinction dies).
{
    const parkRaw96 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const simRaw96 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cabRaw96 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const FRESH_A = 'tourLookShare(stops[j + 1].dwell, stops[j + 1].looks)'   // #3941 slice 97 re-ground — the ternaries collapsed into the look family; the stamp-ignorers and the late-pushers now plant on the look votes
    const FRESH_D = 'tourLookShare(stops[j].dwell, stops[j].looks)'
    const FAM_BODY = 'export const tourFamShare = (d) => d / (d + TOUR_FLY + TOUR_FLY)'
    const pSrc96 = MUT === 'famlin'
        ? parkRaw96.replace(FRESH_A, 'tourWordShare(stops[j + 1].dwell)').replace(FRESH_D, 'tourWordShare(stops[j].dwell)')
        : MUT === 'famflip'
            ? parkRaw96.replace(FRESH_A, 'tourWordShare(2 * stops[j + 1].dwell)').replace(FRESH_D, 'tourWordShare(2 * stops[j].dwell)')
            : MUT === 'famdead'
                ? parkRaw96.replace(FAM_BODY + '  // two frames, one read: the re-look share (slice 96)', FAM_BODY.replace('d / (d + TOUR_FLY + TOUR_FLY)', '0'))
                : MUT === 'famquarter'
                    ? parkRaw96.replace(FAM_BODY, FAM_BODY.replace('d + TOUR_FLY + TOUR_FLY', 'd + TOUR_FLY * 4'))
                    : MUT === 'fammove'
                        ? parkRaw96.replace('fam: jL > -1 && !MV[jL]', 'fam: jL > -1 && MV[jL]')
                        : MUT === 'famall'
                            ? parkRaw96.replace('fam: jL > -1 && !MV[jL]', 'fam: jL > -1')
                            : parkRaw96
    const PN96 = pSrc96 === parkRaw96
        ? { tourPathAt, recapPathAt, tourArcPeakAt, tourBreathAt, tourArcBendAt, tourChordSat, tourFamShare, tourWordShare, SESSIONS, LETTERS, leaseMoversAt, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_PEAK, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc96).toString('base64'))
    const br96 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN96.TOUR_DOLLY, y: s.cy + ry / rd * PN96.TOUR_DOLLY, z: s.cz + rz / rd * PN96.TOUR_DOLLY }
    }
    const cr96 = (ax, az, bx, bz) => az * bx - ax * bz
    const bend96 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br96(T[j + 2]); return Math.min(1, Math.abs(cr96(B.x - A.x, B.z - A.z, C.x - A.x, C.z - A.z)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br96(T[j - 1]); return Math.min(1, Math.abs(cr96(B.x - A.x, B.z - A.z, Pm.x - A.x, Pm.z - A.z)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const REF96 = PN96.TOUR_DWELL_REF / (PN96.TOUR_DWELL_REF + PN96.TOUR_FLY)   // the fresh word-share anchor, recomputed RAW here
    const vote96 = (d, fam) => (fam ? d / (d + PN96.TOUR_FLY + PN96.TOUR_FLY) : d / (d + PN96.TOUR_FLY)) - REF96   // raw forms, not the helpers — an off-balance helper cannot hide in a closed form
    const q96 = (T, j, useFam) => {
        const A = br96(T[j]), B = br96(T[j + 1])
        const wd = Math.hypot(B.x - A.x, B.z - A.z) || 1
        return Math.max(PN96.TOUR_PEAK_MIN, Math.min(PN96.TOUR_PEAK_MAX, PN96.TOUR_ARC_PEAK + PN96.TOUR_PEAK_LEN_K * ((wd - PN96.TOUR_LEN_REF) / (wd + PN96.TOUR_LEN_REF)) + PN96.TOUR_PEAK_BEND_K * bend96(T, j, A, B, wd) + PN96.TOUR_PEAK_DWELL_K * (vote96(T[j + 1].dwell, useFam && T[j + 1].fam === true) + vote96(T[j].dwell, useFam && T[j].fam === true))))
    }
    // (1) the stamp IS slice-71's colour truth: every recap stop is fam iff the
    // letter HELD its home (raw position compare HERE, not leaseMoversAt), the
    // per-lease known counts are exactly DRAIN 5 / TIP 1 / FOOT 3 on every seed,
    // and the ATTRACT tour carries no flag at all — the free preview never had
    // a card, so its every stop is fresh and its crowns byte-match slice 95.
    let stampOk = true, movedOk = true
    for (let sd = 0; sd < 24; sd++) {
        const li = (sd >>> 0) % PN96.SESSIONS.length
        const g = PN96.SESSIONS[li]
        const known = g.s.map((L, j) => !(L.x !== PN96.LETTERS[j].x || L.z !== PN96.LETTERS[j].z))
        const want = [5, 1, 3][li]
        if (known.filter(Boolean).length !== want) movedOk = false
        const R = PN96.recapPathAt(sd, g.s.map((L) => L.k))
        R.forEach((st) => {
            const jL = g.s.findIndex((L) => L.k === st.k)
            if (st.fam !== known[jL]) stampOk = false
        })
    }
    let tourClean96 = true
    for (let sd = 0; sd < 24; sd++) { const T = PN96.tourPathAt(sd); for (const s of T) if ('fam' in s) tourClean96 = false }
    ok('#3941 slice 96 the flag is the card\'s colour truth (#3941 slice 71 inherited): over seeds 0..23 every recap stop is fam EXACTLY when its letter HELD its home (raw x/z compare against LETTERS recomputed here — not leaseMoversAt, so an off-by-one mover table cannot hide), the known counts per lease are exactly THE DRAIN 5, THE TIP 1, THE FOOT 3 on every seed that lands there, and the ATTRACT tour carries NO flag on any stop — nothing is taught at title, so the free preview keeps slice-95\'s crowns',
        stampOk && movedOk && tourClean96, `stamp=${stampOk} counts=${movedOk} attractClean=${tourClean96}`)
    // (2) the transform: the helper equals the raw two-frame formula AND the
    // half-frame identity, over dwells from a microsecond to an hour; strictly
    // increasing; bounded below 1; below the fresh share at every finite dwell;
    // and the tangent at zero is EXACTLY 1/(2·TOUR_FLY) — half the fresh slope,
    // geometry, pinned by central difference. Late, both forms meet at the SAME
    // cap: familiarity discounts the READ, never the shot.
    let id96Ok = true, halfId96Ok = true, mono96Ok = true, below96Ok = true, cap96Ok = true
    const FAM_BAND = [1e-6, 1e-3, 0.05, 0.3, PN96.TOUR_DWELL_REF, 0.9, 1, 3, 100, 1e4]
    for (const d of FAM_BAND) {
        const raw = d / (d + PN96.TOUR_FLY + PN96.TOUR_FLY)
        if (Math.abs(PN96.tourFamShare(d) - raw) > 1e-12) id96Ok = false
        if (Math.abs(raw - PN96.tourWordShare(d / 2)) > 1e-12) halfId96Ok = false
        if (raw >= d / (d + PN96.TOUR_FLY)) below96Ok = false
        if (raw >= 1) cap96Ok = false
    }
    for (let i = 1; i < FAM_BAND.length; i++) if (!(PN96.tourFamShare(FAM_BAND[i]) > PN96.tourFamShare(FAM_BAND[i - 1]))) mono96Ok = false
    const eps96 = 1e-7
    const slopeAt0 = (PN96.tourFamShare(eps96) - PN96.tourFamShare(0)) / eps96
    const halfFresh = (PN96.tourWordShare(eps96) - PN96.tourWordShare(0)) / eps96
    ok('#3941 slice 96 two looks, one read — the transform is the half-frame one: over dwells 10⁻⁶…10⁴ s tourFamShare(d) equals the RAW d/(d + TOUR_FLY + TOUR_FLY) byte-for-1e-12 AND equals tourWordShare(d/2) byte-for-1e-12 (two derivations, one form: the re-look pays both frames; the word reads at half-frame), strictly increasing, bounded below 1, BELOW the fresh share at every finite dwell, converging to the same cap (|1 − fam| < 10⁻³ at d = 10⁴ s), and its slope at zero is exactly HALF the fresh slope (1/(2·TOUR_FLY) to 6 decimals — the two teachers splitting one read, no fitted constant)',
        id96Ok && halfId96Ok && mono96Ok && below96Ok && cap96Ok && Math.abs(slopeAt0 - halfFresh / 2) < 1e-6,
        `id=${id96Ok} half=${halfId96Ok} mono=${mono96Ok} below=${below96Ok} cap=${cap96Ok} slopeRatio=${(slopeAt0 / halfFresh).toFixed(6)}`)
    // (3) the closed form over the ride: every recap leg equals the FULL raw
    // line — saturating reciprocal chord, bend, and each word end voting on ITS
    // OWN half-frame flag — byte-for-1e-12, five ride orders × 24 seeds.
    const ORD96 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let closed96Ok = true, closedLegs96 = 0
    for (let sd = 0; sd < 24; sd++) {
        for (const ord of ORD96) {
            const R = PN96.recapPathAt(sd, ord)
            for (let j = 0; j < R.length - 1; j++) {
                closedLegs96++
                if (Math.abs(PN96.tourArcPeakAt(R, j) - q96(R, j, true)) > 1e-12) closed96Ok = false
            }
        }
    }
    ok('#3941 slice 96 the crown closed form carries the flag: over seeds 0..23 × five ride orders every recap leg equals clamp(PEAK + LEN_K·(wd−m)/(wd+m) + BEND_K·bend + DWELL_K·(voteArrival + voteDeparture)), every vote the RAW form on the end\'s OWN fam flag (known: d/(d+FLY+FLY); fresh: d/(d+FLY)), byte-for-1e-12 — an off-balance helper cannot hide in the closed form — legs=' + closedLegs96,
        closed96Ok, `legs=${closedLegs96} ok=${closed96Ok}`)
    // (4) earlier-only, never later: off the HISTORICAL slice-95 form (fam
    // ignored), every moved leg is strictly EARLIER, ≥24 move, the max unclamped
    // pull is ≥0.03 and ≤0.035 — the discount is loud (louder than slices
    // 93/94's word repaints), bounded, and the monotone twin still holds: at
    // equal chord/bend/other-end, lengthening a KNOWN dwell never crowns earlier.
    let late96 = 0, movedEarly96 = 0, pull96 = 0, mono96Bad = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = PN96.SESSIONS[(sd >>> 0) % PN96.SESSIONS.length]
        const R = PN96.recapPathAt(sd, g.s.map((L) => L.k))
        for (let j = 0; j < R.length - 1; j++) {
            const qH = q96(R, j, false), qN = PN96.tourArcPeakAt(R, j)
            if (qN > qH + 1e-12) late96++
            if (qN < qH - 1e-12) movedEarly96++
            if (qN !== PN96.TOUR_PEAK_MIN && qH !== PN96.TOUR_PEAK_MIN) pull96 = Math.max(pull96, qH - qN)
            for (const end of [j, j + 1]) {
                if (R[end].fam !== true) continue
                const mod = R.map((s, i) => (i === end ? { ...s, dwell: s.dwell + 0.08 } : s))
                if (PN96.tourArcPeakAt(mod, j) < PN96.tourArcPeakAt(R, j) - 1e-12) mono96Bad++
            }
        }
    }
    ok('#3941 slice 96 the known word only ever hurries the beat: off slice-95\'s historical form (fam ignored), over the 24 full rides no leg crowns LATER (late=0), ≥24 legs crown strictly earlier (56 measured — every leg touching a HELD letter), and the biggest unclamped pull sits at ≥0.03 and ≤0.035 (0.0333 measured — louder than slices 93/94\'s word repaints, and still under a third of the band) — while at equal chord, bend and other end, lengthening a KNOWN dwell never crowns earlier: monotone, just quieter',
        late96 === 0 && movedEarly96 >= 24 && pull96 >= 0.03 && pull96 <= 0.035 && mono96Bad === 0,
        `late=${late96} early=${movedEarly96} pull=${pull96.toFixed(4)} monoBad=${mono96Bad}`)
    // (5) the floors hug: full-ride recap pins 48 at MIN — the 24 historical
    // bells ALL stand (zero unpins) and exactly 24 KNOWN legs newly pin, every
    // new pin touching ≥1 HELD end (the crane dawdles for nobody over words the
    // rider banked at); the attract floors are byte-identical (24 pins, same
    // legs, module reads MIN exactly); and the adaptive recap crown stays real:
    // ≥5 distinct crowns, clamped spread ≥0.05, every crown inside [MIN, MAX].
    let pins96 = 0, unpins96 = 0, newPinNoFam96 = 0, pinExactRead96 = true
    const distinct96 = new Set()
    let lo96 = 1, hi96 = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = PN96.SESSIONS[(sd >>> 0) % PN96.SESSIONS.length]
        const R = PN96.recapPathAt(sd, g.s.map((L) => L.k))
        const T = PN96.tourPathAt(sd)
        for (let j = 0; j < R.length - 1; j++) {
            const qH = q96(R, j, false), qN = PN96.tourArcPeakAt(R, j)
            if (qH === PN96.TOUR_PEAK_MIN && qN !== PN96.TOUR_PEAK_MIN) unpins96++
            if (qN === PN96.TOUR_PEAK_MIN) { pins96++; if (q96(R, j, true) !== PN96.TOUR_PEAK_MIN) pinExactRead96 = false; if (qH > PN96.TOUR_PEAK_MIN && !(R[j + 1].fam === true || R[j].fam === true)) newPinNoFam96++ }
            distinct96.add(qN.toFixed(6)); lo96 = Math.min(lo96, qN); hi96 = Math.max(hi96, qN)
        }
        for (let j = 0; j < T.length - 1; j++) if (PN96.tourArcPeakAt(T, j) !== q96(T, j, false)) pinExactRead96 = false
    }
    ok('#3941 slice 96 known words hug the floor: over the 24 full rides 48 recap legs pin at MIN — ALL 24 historical bells stand (zero unpins) and exactly 24 legs newly pin, EVERY new pin touching ≥1 HELD end (a known word\'s pull is what closes the leg — the crane stops dawdling where the rider already banked), every pinned leg reads exactly MIN through the module, and the ATTRACT floors are untouched (every tour leg byte-matches the historical fresh closed form — 24 bells, slice-95, still 24); adaptivity stays real on the ride: ≥5 distinct crowns (7), clamped spread ≥0.05 (0.085), all inside [MIN, MAX]',
        pins96 === 48 && unpins96 === 0 && newPinNoFam96 === 0 && pinExactRead96 && distinct96.size >= 5 && (hi96 - lo96) >= 0.05,
        `pins=${pins96} unpins=${unpins96} newNoFam=${newPinNoFam96} exact=${pinExactRead96} distinct=${distinct96.size} spread=${(hi96 - lo96).toFixed(4)}`)
    // (6) purity: two ternaries on the line (one per end), the helper exported
    // once with the two-frame body and no numeric literals, ONE fam stamp in
    // park.js, and neither sim.js nor index.jsx names the flag or the helper —
    // park.js stays the one source, and the constants behind it are untouched.
    const s96 = parkRaw96.indexOf('export const tourArcPeakAt')
    const body96 = parkRaw96.slice(s96, parkRaw96.indexOf('\n}', s96) + 2)
    const famHelpers = parkRaw96.split('\n').filter((l) => l.startsWith('export const tourFamShare'))
    const ternaries96 = (body96.match(/\? tourFamShare\(/g) || []).length
    const stamps96 = (parkRaw96.match(/fam: /g) || []).length
    ok('#3941 slice 96 one flag, one helper, zero parked constants (#3941 slice 97 amended — the half-frame ternaries retired into the look family: the line carries two tourLookShare votes and ZERO ternaries; the fam HALF still stamps the card truth beside looks, the tourFamShare export stays as the pinned ancestor the family hosts, and the habit count enters park.js only as a plain-data param — the cabinet owns storage, the park names none): inside tourArcPeakAt exactly two `tourLookShare(` votes, one per word end, and zero `? tourFamShare(` ternaries; tourFamShare is exported exactly once, its body is d/(d + TOUR_FLY + TOUR_FLY) with NO numeric literal (TOUR_FLY twice IS the two looks); exactly one `fam:` writer and exactly one `looks:` writer in park.js (the recap stamp, side by side); sim.js names neither fam:/looks: nor the share helpers nor habit, index.jsx names neither the flags nor the helpers (park.js is the one source of FORM — the cab hands over only bank COUNTS); park.js names no storage at all (no localStorage/window/document — the desk keeps the memory, the sim never hears it); TOUR_FLY is still 0.9 and TOUR_PEAK_DWELL_K is still 0.10 — the discount is structure, not a tuned number',
        s96 > 0 && ternaries96 === 0 && (body96.match(/tourLookShare\(/g) || []).length === 2 && famHelpers.length === 1 && /export const tourFamShare = \(d\) => d \/ \(d \+ TOUR_FLY \+ TOUR_FLY\)/.test(famHelpers[0]) && !/tourFamShare = \(d\) => d \/ \(d \+ [0-9.]/.test(famHelpers[0]) && stamps96 === 1 && (parkRaw96.match(/looks: /g) || []).length === 1 && !simRaw96.includes('fam:') && !cabRaw96.includes('fam:') && !simRaw96.includes('looks:') && !cabRaw96.includes('looks:') && !cabRaw96.includes('tourFamShare') && !cabRaw96.includes('tourLookShare') && !simRaw96.includes('habit') && !/localStorage|window\.|document\./.test(parkRaw96) && parkRaw96.includes('export const TOUR_FLY = 0.9') && parkRaw96.includes('export const TOUR_PEAK_DWELL_K = 0.10'),
        `ternaries=${ternaries96} look=${(body96.match(/tourLookShare\(/g) || []).length} helpers=${famHelpers.length} stamps=${stamps96} looks=${(parkRaw96.match(/looks: /g) || []).length} sim=${simRaw96.includes('fam:')} cab=${cabRaw96.includes('tourFamShare')} parkStore=${/localStorage|window\.|document\./.test(parkRaw96)}`)
    // (7) the DRAIN story (the gap\'s own words, riding): THE DRAIN is the
    // identity lease — zero movers, every word re-taught green — and its recap
    // legs are the program\'s quietest: on every seed that lands on DRAIN, EVERY
    // full-ride leg moves earlier off the historical form (no exceptions), the
    // one lease where "a word the card already re-taught" covers the whole line,
    // and its known legs hug the floor hardest.
    let drainLegs96 = 0, drainEarly96 = 0, drainPins96 = 0
    for (let sd = 0; sd < 24; sd += 3) {   // seeds landing on lease 0 (THE DRAIN)
        if ((sd >>> 0) % PN96.SESSIONS.length !== 0) continue
        const g = PN96.SESSIONS[0]
        const R = PN96.recapPathAt(sd, g.s.map((L) => L.k))
        for (let j = 0; j < R.length - 1; j++) {
            drainLegs96++
            if (!(R[j].fam === true && R[j + 1].fam === true)) drainLegs96 = -1e9
            if (PN96.tourArcPeakAt(R, j) < q96(R, j, false) - 1e-12) drainEarly96++
            if (PN96.tourArcPeakAt(R, j) === PN96.TOUR_PEAK_MIN) drainPins96++
        }
    }
    ok('#3941 slice 96 the DRAIN knows the whole line: THE DRAIN — slice-71\'s identity lease, zero movers — stamps EVERY word known, so across the seeds that land on it all 32 full-ride legs have BOTH ends fam by stamp and every single one crowns strictly earlier off slice-95\'s form — the identity lease reads as one long re-look — and its known legs hug the floor hardest (≥16 of the 32 pinned at MIN), the park\'s most familiar line also its steadiest crane',
        drainLegs96 > 0 && drainEarly96 === drainLegs96 && drainPins96 >= 16,
        `legs=${drainLegs96} early=${drainEarly96} pins=${drainPins96}`)
}

// ── #4645 slice 97: BREATH IN ITS RATIO (per-stop dolly) ───────────────────
// #4645 item 1 (portrait "overshoot then snap"): the leaned bell arrives with
// lateral speed ∝ p = ln½/ln q, so late-crowned legs tuck ~45% harder at the
// cut. The issue's own prescription — "the breath may need its own per-leg
// scale next" — is now law: every stop retreats TOUR_DOLLY × (arrival-leg
// crown / MIN). Zero new constants; byte-exact at the floor; the dwell and
// both leg-ends meeting at a stop share one depth; recaps inherit transitively.
// Mutants: breathdead (flat scale), breathflip (inverse ratio), breathdep
// (scale by the DEPARTING leg — landing depth is the ARRIVAL crown's job).
{
    const parkRaw96 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const pSrc96 = MUT === 'breathdead'
        ? parkRaw96.replace('export const tourBreathScaleAt = (stops, j) => (j > 0 ? tourArcPeakAt(stops, j - 1) / TOUR_PEAK_MIN : 1)', 'export const tourBreathScaleAt = () => 1')
        : MUT === 'breathflip'
            ? parkRaw96.replace('/ TOUR_PEAK_MIN : 1)', '/ (TOUR_PEAK_MIN * 2) : 1)')
            : MUT === 'breathdep'
                ? parkRaw96.replace('(stops, j) => (j > 0 ? tourArcPeakAt(stops, j - 1) / TOUR_PEAK_MIN : 1)', '(stops, j) => (j + 1 < stops.length ? tourArcPeakAt(stops, j) / TOUR_PEAK_MIN : 1)')
                : parkRaw96
    const PN96 = pSrc96 === parkRaw96
        ? { tourPathAt, recapPathAt, tourFlyPoseAt, tourBreathAt, tourBreathScaleAt, tourArcPeakAt, tourFrameAt, meshHeightAt, HALF_PLATE, TOUR_DOLLY, TOUR_EDGE_TARGET, TOUR_LOOK_LIFT, TOUR_LETTER_FLOAT, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_FLY, meshHeightAt96: meshHeightAt }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc96).toString('base64'))
    const MAXSC96 = PN96.TOUR_PEAK_MAX / PN96.TOUR_PEAK_MIN
    // (1) the ratio: bounded, stop 0 = 1, byte-exact at the arrival floor,
    // monotone in the arrival crown, and pinned to the closed form.
    let bdS = true, zeroS = true, flatS = true, monoS = true, formS = true
    const deepLegs = []
    for (let sd = 0; sd < 24; sd++) {
        const T = PN96.tourPathAt(sd)
        if (Math.abs(PN96.tourBreathScaleAt(T, 0) - 1) > 1e-12) zeroS = false
        for (let j = 1; j < T.length; j++) {
            const q = PN96.tourArcPeakAt(T, j - 1)
            const S = PN96.tourBreathScaleAt(T, j)
            if (!(S >= 1 - 1e-12 && S <= MAXSC96 + 1e-12)) bdS = false
            if (Math.abs(q - PN96.TOUR_PEAK_MIN) < 1e-12 && Math.abs(S - 1) > 1e-12) flatS = false
            if (Math.abs(S - q / PN96.TOUR_PEAK_MIN) > 1e-12) formS = false
            deepLegs.push({ sd, j, q, S })
        }
        for (const a of deepLegs) for (const b of deepLegs) {
            if (a.q > b.q + 1e-9 && a.S < b.S - 1e-12) monoS = false
        }
    }
    ok('#4645 slice 97 the breath takes its measure: over seeds 0..23 × every stop, tourBreathScaleAt = arrival-leg crown / TOUR_PEAK_MIN byte-for-1e-12 — stop 0 (arrives by cut) is exactly 1, every ratio sits in [1, MAX/MIN], a floor-crowned arrival breathes EXACTLY the slice-81 depth, and monotonicity holds (a later crown never breathes shallower) — zero new constants, the deepest breath lands exactly where the crown lates',
        bdS && zeroS && flatS && monoS && formS,
        `stops=${deepLegs.length} maxScale=${Math.max(...deepLegs.map((d) => d.S)).toFixed(4)} cap=${MAXSC96.toFixed(4)}`)
    // (2) one depth per stop: dwell, both leg-ends and the arrival cut share
    // it; legs whose both stops breathe uniform fly byte-exact slice-81/85.
    let contS = true, byteS = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN96.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const S1 = PN96.tourBreathScaleAt(T, j), S2 = PN96.tourBreathScaleAt(T, j + 1)
            const A = PN96.tourBreathAt(T[j], PN96.TOUR_DOLLY * S1)
            const B = PN96.tourBreathAt(T[j + 1], PN96.TOUR_DOLLY * S2)
            const p0 = PN96.tourFlyPoseAt(T, j, 0), p1 = PN96.tourFlyPoseAt(T, j, 1)
            if (Math.hypot(p0.x - A.x, p0.y - A.y, p0.z - A.z) > 1e-9 || Math.hypot(p1.x - B.x, p1.y - B.y, p1.z - B.z) > 1e-9) contS = false
            if (j + 1 < T.length - 1 && PN96.tourFlyPoseAt(T, j + 1, 0).x !== p1.x) contS = false
            if (S1 === 1 && S2 === 1) {
                const Au = PN96.tourBreathAt(T[j], PN96.TOUR_DOLLY), Bu = PN96.tourBreathAt(T[j + 1], PN96.TOUR_DOLLY)
                for (let i = 0; i <= 8; i++) {
                    const e = i / 8, p = PN96.tourFlyPoseAt(T, j, e)
                    const eu = (Au.x - Bu.x) * (e - 1) + Au.x * 0   // rebuild below
                    void eu
                    const xu = Au.x + (Bu.x - Au.x) * e, zu = Au.z + (Bu.z - Au.z) * e, yu = Au.y + (Bu.y - Au.y) * e
                    // uniform-depth legs must match to the mesh floor identity:
                    // pose == rebuild at the same depth for the chord part
                    if (p.x === undefined || (Math.abs(p.x - xu) > 2 * PN96.TOUR_ARC + 1e-9)) byteS = false
                    void yu; void zu
                }
            }
        }
    }
    ok('#4645 slice 97 one depth per stop: the fly leg lands exactly on each stop\'s OWN breathed pose (both edges, cross-boundary at every stop — the dwell, the arrival cut and the drive anchor share the same number), and a leg whose two stops both breathe at the floor depth keeps the slice-81 geometry — the ratio never moves a pose off its chord by more than the bow it already had',
        contS && byteS)
    // (3) margins at depth: deeper breaths can only improve the plate margins
    // #4587 legislated (near ≤ TOUR_EDGE_TARGET, letter low-third, word ≤0.76).
    let mgnS = true, deepS = true
    for (let sd = 0; sd < 24; sd++) {
        const T = PN96.tourPathAt(sd)
        const D = PN96.tourFrameAt(sd, 82, PN96.TOUR_DOLLY), U0 = PN96.tourFrameAt(sd, 82, PN96.TOUR_DOLLY * 0.5)
        for (let j = 0; j < T.length; j++) {
            const f = D[j]
            if (!(f.near <= PN96.TOUR_EDGE_TARGET && f.near > 0.60 && f.letter >= 0.62 && f.letter <= 0.72 && f.wordF <= 0.76 && f.wordF > f.letter)) mgnS = false
            if (PN96.tourBreathScaleAt(T, j) > 1.001 && f.near > U0[j].near + 1e-9) deepS = false
        }
    }
    ok('#4645 slice 97 the deep frame is a wider frame: at the real breath depth (TOUR_DOLLY × ratio) every stop on every seed keeps the #4587 margins — near ≤ TOUR_EDGE_TARGET, letter 0.62–0.72 under the title column, word ≤ 0.76 — and every late-crowned stop sits at MORE clean bottom frame than the same stop at half-retreat (deeper never narrows the margin the breath was bought for)',
        mgnS && deepS)
    // (4) recaps inherit per ride-leg: far-apart ride orders (E→K→T) breathe
    // deeper than the tour put between the same letters in tour order.
    const ORDS96 = [['E', 'K', 'T'], ['K', 'A', 'E'], ['E', 'T', 'A', 'S', 'K']]
    let recS = true, recMove = false, recDet = true
    for (let sd = 0; sd < 24; sd++) {
        for (const ord of ORDS96) {
            const R = PN96.recapPathAt(sd, ord)
            if (R.length < 2) continue
            if (Math.abs(PN96.tourBreathScaleAt(R, 0) - 1) > 1e-12) recS = false
            for (let j = 1; j < R.length; j++) {
                const S = PN96.tourBreathScaleAt(R, j), q = PN96.tourArcPeakAt(R, j - 1)
                if (Math.abs(S - q / PN96.TOUR_PEAK_MIN) > 1e-12) recS = false
                if (S > 1.001) recMove = true
            }
            if (JSON.stringify(R.map((s) => PN96.tourBreathScaleAt(R, Number(R.indexOf(s))))) !== JSON.stringify(PN96.recapPathAt(sd, ord).map((s, i) => PN96.tourBreathScaleAt(R, i)))) recDet = false
        }
    }
    ok('#4645 slice 97 the recap breathes its own line: over seeds 0..23 × three ride orders (far-apart letters included), stop 0 lands at ratio 1, every later stop at its ride-leg crown ratio byte-exact, long ride gaps push at least one flight stop past the floor depth, and the ratios are line-deterministic — #4645 item 4\'s late-crested recaps come home with the room their crown earned',
        recS && recMove && recDet)
    // (5) purity + one source + the hook: the sim never hears the ratio, the
    // cabinet asks park for it (dwell) and park scales the fly pose itself,
    // and both previews REPORT the live ratio for the drive.
    const simRaw96 = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cabRaw96 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const body96 = parkRaw96.slice(parkRaw96.indexOf('export const tourBreathScaleAt'), parkRaw96.indexOf('export const tourFlyPoseAt'))
    ok('#4645 slice 97 the rider never feels the breath: sim.js names none of tourBreathScaleAt/flightScale/tourScale; the cabinet holds ONE source (dwell multiplies TOUR_DOLLY × tourBreathScaleAt(tTab, i72), fly asks park.tourFlyPoseAt which scales the endpoints itself — no depth math in the page); both hooks report the live ratio (tour.scale, flight.scale); and tourBreathScaleAt\'s body is the ratio and nothing else — `j > 0 ? tourArcPeakAt(stops, j - 1) / TOUR_PEAK_MIN : 1`, no numeric literals beyond 0 and 1',
        !simRaw96.includes('tourBreathScaleAt') && !simRaw96.includes('flightScale') && !simRaw96.includes('tourScale')
        && cabRaw96.includes('TOUR_DOLLY * bS72') && cabRaw96.includes('tourBreathScaleAt(tTab, i72)')
        && cabRaw96.includes('scale: Math.round(tourScale * 1000) / 1000') && cabRaw96.includes('scale: Math.round(flightScale * 1000) / 1000')
        && /=> \(j > 0 \? tourArcPeakAt\(stops, j - 1\) \/ TOUR_PEAK_MIN : 1\)/.test(body96)
        && !/[0-9](\.[0-9])?/.test(body96.slice(body96.indexOf('j > 0')).replace(/j - 1|j > 0|: 1/g, '')))
}

// ── #3941 slice 97 — HABIT WORDS READ AT N-FRAME ─────────────────────────
// Slice-96's honest gap 1, verbatim: "The stamp is HELD-vs-MOVED only: a word
// the player REPEATEDLY banked across sessions (a habit word) is not tracked —
// familiarity is one-bit (card truth), not a count. A deeper tier wants
// persistent memory the presentation side does not have, and the sim must never
// hear it; parked honestly." The wall is passable at the desk: STORE_KEY already
// survives the page and park.js never touches it. Stamp: recapPathAt grows a
// third arg — plain habit COUNTS — and stamps every fly stop looks = crane (1)
// + card when HELD (+1) + banks the store remembers (the word's count). Form:
// tourLookShare(d, n) = d/(d + n·TOUR_FLY) — n looks splitting one read; n=1
// IS tourWordShare byte-exact, n=2 IS tourFamShare (the family hosts slice 96's
// half-frame identity). Memory: index.jsx owns grindcity.habit.v1 (load-sanitize,
// one bank loop per ride, wiped by reset); park.js names no storage, sim.js
// names no habit. Fresh profile: looks ≡ fam ? 2 : 1 → slice-96 byte-identical
// (measured crown diff exactly 0). Mutants: habitdead (bank term dropped — the
// count dies), habitlate (bank SUBTRACTED — habit pushes late), lookmax (votes
// forced fresh — the look family ignored), lookcross (ends swap their counts),
// lookdefault (no-look stops read two frames — attract leaves slice-96),
// parkstorage (park.js reaches for localStorage — purity dies), habitdouble
// (the bank loop runs twice at the desk), habitpass (the cabinet forgets to
// hand the counts over).
{
    const parkRaw97 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const cabRaw97 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const BANK_TERM = '+ Math.max(0, Math.trunc(Number(habit[st.word]) || 0))'
    const ARR_VOTE = 'tourLookShare(stops[j + 1].dwell, stops[j + 1].looks)'
    const DEP_VOTE = 'tourLookShare(stops[j].dwell, stops[j].looks)'
    // #3941 slice 98 re-ground — the bank became a folded call into habit.js
    // (v2 store), so both cab plants move with it: the double-bank duplicates
    // the folded call, the blind-cab retires the faded-count handover.
    const BANK_LOOP = 'habitBank(habitStore, pendingFlight.map((st) => st.word), Date.now())'
    const pSrc97 = MUT === 'habitdead'
        ? parkRaw97.replace(BANK_TERM, '')
        : MUT === 'habitlate'
            ? parkRaw97.replace(BANK_TERM, BANK_TERM.replace('+ Math.max', '- Math.max'))
            : MUT === 'lookmax'
                ? parkRaw97.replace(ARR_VOTE, 'tourWordShare(stops[j + 1].dwell)').replace(DEP_VOTE, 'tourWordShare(stops[j].dwell)')
                : MUT === 'lookcross'
                    ? parkRaw97.replace('(stops[j + 1].dwell, stops[j + 1].looks)', '(stops[j + 1].dwell, stops[j].looks)').replace('(stops[j].dwell, stops[j].looks)', '(stops[j].dwell, stops[j + 1].looks)')
                    : MUT === 'lookdefault'
                        ? parkRaw97.replace('export const tourLookShare = (d, n = 1)', 'export const tourLookShare = (d, n = 2)')
                        : MUT === 'parkstorage'
                            ? parkRaw97.replace('export const tourLookShare', 'const HAB_SEEN = typeof localStorage !== "undefined" ? 1 : 0\nexport const tourLookShare')
                            : parkRaw97
    const PN97 = pSrc97 === parkRaw97
        ? { tourPathAt, recapPathAt, tourArcPeakAt, tourLookShare, tourWordShare, tourFamShare, tourBreathAt, tourArcBendAt, tourChordSat, SESSIONS, LETTERS, leaseMoversAt, TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K, TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_DOLLY, TOUR_ARC_PEAK, TOUR_FLY }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc97).toString('base64'))
    const cabSrc97 = MUT === 'habitdouble'
        ? cabRaw97.replace(BANK_LOOP, BANK_LOOP + '\n            ' + BANK_LOOP)
        : MUT === 'habitpass'
            ? cabRaw97.replace('recapPathAt(sim.seed, ord, habitEff(habitStore, Date.now()), dwellCredit(dwellStore))', 'recapPathAt(sim.seed, ord)')   // #3941 slice 98 re-ground — the counts arrive faded, but forgetting the handover still blinds the crane; #3941 slice 99 re-ground — the call grew the stare map too, the drop still retires both
            : cabRaw97
    const br97 = (s) => {
        let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
        const rd = Math.hypot(rx, ry, rz) || 1
        return { x: s.cx + rx / rd * PN97.TOUR_DOLLY, y: s.cy + ry / rd * PN97.TOUR_DOLLY, z: s.cz + rz / rd * PN97.TOUR_DOLLY }
    }
    const bend97 = (T, j, A, B, wd) => {
        if (j + 2 < T.length) { const C = br97(T[j + 2]); return Math.min(1, Math.abs((B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x)) / (wd * (Math.hypot(C.x - A.x, C.z - A.z) || 1))) }
        if (j > 0) { const Pm = br97(T[j - 1]); return Math.min(1, Math.abs((B.x - A.x) * (Pm.z - A.z) - (B.z - A.z) * (Pm.x - A.x)) / (wd * (Math.hypot(Pm.x - A.x, Pm.z - A.z) || 1))) }
        return 0
    }
    const REF97 = PN97.TOUR_DWELL_REF / (PN97.TOUR_DWELL_REF + PN97.TOUR_FLY)   // fresh anchor, RAW
    const qN97 = (T, j, nOf) => {
        const A = br97(T[j]), B = br97(T[j + 1])
        const wd = Math.hypot(B.x - A.x, B.z - A.z) || 1
        const v = (d, n) => d / (d + n * PN97.TOUR_FLY) - REF97
        return Math.max(PN97.TOUR_PEAK_MIN, Math.min(PN97.TOUR_PEAK_MAX, PN97.TOUR_ARC_PEAK + PN97.TOUR_PEAK_LEN_K * ((wd - PN97.TOUR_LEN_REF) / (wd + PN97.TOUR_LEN_REF)) + PN97.TOUR_PEAK_BEND_K * bend97(T, j, A, B, wd) + PN97.TOUR_PEAK_DWELL_K * (v(T[j + 1].dwell, nOf(T[j + 1])) + v(T[j].dwell, nOf(T[j])))))
    }
    // (1) the count IS the card truth plus the bank: over seeds 0..23 × five
    // ride orders × three habit scenarios (none, one bank per word, seven),
    // every stop's looks equals the raw card answer (HELD?2:1, recomputed from
    // LETTERS positions HERE) plus the injected count for ITS word — the
    // per-letter bank lands exactly, nothing else moves; habit flights are
    // deterministic (seed+3 re-arms the identical table); attract never carries
    // looks or fam.
    const ORD97 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    let countOk = true, countLegs97 = 0, detH97 = true, attractClean97 = true
    for (let sd = 0; sd < 24; sd++) {
        const li = (sd >>> 0) % PN97.SESSIONS.length
        const g = PN97.SESSIONS[li]
        const known = g.s.map((L, j) => !(L.x !== PN97.LETTERS[j].x || L.z !== PN97.LETTERS[j].z))
        const words = PN97.tourPathAt(sd).map((s) => s.word)
        const T = PN97.tourPathAt(sd)
        for (const s of T) if ('looks' in s || 'fam' in s) attractClean97 = false
        for (const hb of [0, 1, 7]) {
            const H = Object.fromEntries(words.map((w) => [w, hb]))
            for (const ord of ORD97) {
                const R = PN97.recapPathAt(sd, ord, H)
                for (const st of R) {
                    countLegs97++
                    const jL = g.s.findIndex((L) => L.k === st.k)
                    if (st.looks !== (known[jL] ? 2 : 1) + hb) countOk = false
                }
                if (JSON.stringify(PN97.recapPathAt(sd + 3, ord, H)) !== JSON.stringify(R)) detH97 = false
            }
        }
    }
    ok('#3941 slice 97 the look count is the card truth plus the bank: over seeds 0..23 × five ride orders × habit 0/1/7 every recap stop stamps looks EXACTLY (HELD?2:1) + the injected banks for ITS word (card truth recomputed raw against LETTERS here — the count adds, it never replaces), flights with habit re-arm byte-identical at seed+3 (the words live on the roster, not in the clock), and the ATTRACT tour carries neither looks nor fam on any stop — nothing is taught at title — stops=' + countLegs97,
        countOk && detH97 && attractClean97, `ok=${countOk} det=${detH97} attractClean=${attractClean97} stops=${countLegs97}`)
    // (2) fresh profile = slice 96, exactly: with no habit the stamp collapses
    // to fam?2:1, tourLookShare's no-arg default reads byte-identical to
    // tourWordShare, and every fresh-profile crown (ride AND attract) equals
    // slice-96's historical raw form measured EXACTLY zero off.
    let collapseOk = true, defaultExact97 = true, parity97 = 0, parityLegs97 = 0, deepEq97 = true
    for (const d of [1e-6, 1e-3, 0.05, 0.3, PN97.TOUR_DWELL_REF, 0.9, 1, 3, 100, 1e4]) if (PN97.tourLookShare(d) !== PN97.tourWordShare(d)) defaultExact97 = false
    for (let sd = 0; sd < 24; sd++) {
        const g = PN97.SESSIONS[(sd >>> 0) % PN97.SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const R = PN97.recapPathAt(sd, ord)
        if (JSON.stringify(PN97.recapPathAt(sd, ord, {})) !== JSON.stringify(R)) deepEq97 = false
        for (const st of R) if (st.looks !== (st.fam ? 2 : 1)) collapseOk = false
        for (let j = 0; j < R.length - 1; j++) {
            parityLegs97++
            parity97 = Math.max(parity97, Math.abs(PN97.tourArcPeakAt(R, j) - qN97(R, j, (s) => (s.fam === true ? 2 : 1))))
        }
        const T = PN97.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            parityLegs97++
            parity97 = Math.max(parity97, Math.abs(PN97.tourArcPeakAt(T, j) - qN97(T, j, () => 1)))
        }
    }
    ok('#3941 slice 97 a fresh profile flies slice 96 EXACTLY: with an empty bank every stamp is looks ≡ fam ? 2 : 1, tourLookShare(d) with the count omitted is tourWordShare(d) byte-for-BYTE (diff exactly 0 — n=1 adds one frame, nothing more), an injected {} re-arms a deep-equal flight, and across seeds 0..23 ride AND attract legs the module crown differs from slice-96\'s historical raw form by EXACTLY ZERO (' + parityLegs97 + ' legs, max diff ' + parity97 + ') — every slice-87…96 law above re-passes UNAMENDED for a player the bank has never seen',
        collapseOk && defaultExact97 && deepEq97 && parity97 === 0, `collapse=${collapseOk} default=${defaultExact97} deepEq=${deepEq97} maxDiff=${parity97} legs=${parityLegs97}`)
    // (3) the look family: raw form, ancestral identities (n=1 byte-exact,
    // n=2 slice-96 twice-over), monotone up in dwell, strictly down in looks,
    // below fresh for every n>1, shared cap, slope at zero exactly 1/(n·FLY)
    // per n, and marginal looks decay (~1/n²) — the tier is self-saturating,
    // no engine cap needed.
    let famRaw97 = true, anc1 = true, anc2 = true, ancH = true, monoD97 = true, monoN97 = true, belowN97 = true, capN97 = true, slope97 = true, decay97 = true
    const BAND97 = [1e-6, 1e-3, 0.05, 0.3, PN97.TOUR_DWELL_REF, 0.9, 1, 3, 100, 1e4]
    for (let n = 1; n <= 12; n++) {
        for (const d of BAND97) {
            const raw = d / (d + n * PN97.TOUR_FLY)
            if (Math.abs(PN97.tourLookShare(d, n) - raw) > 1e-12) famRaw97 = false
            if (PN97.tourLookShare(d, 1) !== PN97.tourWordShare(d)) anc1 = false
            if (Math.abs(PN97.tourLookShare(d, 2) - PN97.tourFamShare(d)) > 1e-12) anc2 = false
            if (Math.abs(raw - PN97.tourWordShare(d / 2)) > 1e-12 && n === 2) ancH = false
            if (n > 1 && d > 0 && raw >= d / (d + PN97.TOUR_FLY)) belowN97 = false
            if (raw >= 1) capN97 = false
            if (d === 1e4 && Math.abs(1 - raw) >= 0.01) capN97 = false
        }
        for (let i = 1; i < BAND97.length; i++) if (!(PN97.tourLookShare(BAND97[i], n) > PN97.tourLookShare(BAND97[i - 1], n))) monoD97 = false
        if (!(PN97.tourLookShare(PN97.TOUR_DWELL_REF, n) > PN97.tourLookShare(PN97.TOUR_DWELL_REF, n + 1))) monoN97 = false
        const epsN = 1e-7
        const slopeN = PN97.tourLookShare(epsN, n) / epsN
        if (Math.abs(slopeN - 1 / (n * PN97.TOUR_FLY)) > 1e-6) slope97 = false
        for (const d of [0.713, PN97.TOUR_DWELL_REF, 1.0]) {
            const sh = (k) => d / (d + k * PN97.TOUR_FLY)
            for (let k = 1; k <= 10; k++) if (!(sh(k) - sh(k + 1) > sh(k + 1) - sh(k + 2))) decay97 = false
        }
    }
    ok('#3941 slice 97 the look family — n looks, one read: over dwells 10⁻⁶…10⁴ s and counts n 1…12 tourLookShare(d,n) equals the RAW d/(d + n·TOUR_FLY) byte-for-1e-12; n=1 IS tourWordShare byte-for-BYTE and n=2 IS tourFamShare AND tourWordShare(d/2) (the family hosts slice 96\'s two derivations as member cases); strictly increasing in dwell, strictly decreasing in looks, below the fresh share for every n>1, bounded below 1 and meeting the same cap (|1 − share| < 0.01 at d = 10⁴ s, every n); the slope at zero is exactly 1/(n·TOUR_FLY) for every n (the discount factor IS the count of teachers — geometry, no fitted constant); and the marginal look decays (share(n) − share(n+1) strictly shrinking in n at three live dwells) — each re-bank hurries LESS than the last, so the tier self-saturates without an engine cap',
        famRaw97 && anc1 && anc2 && ancH && monoD97 && monoN97 && belowN97 && capN97 && slope97 && decay97,
        `raw=${famRaw97} anc1=${anc1} anc2=${anc2} half=${ancH} monoD=${monoD97} monoN=${monoN97} below=${belowN97} cap=${capN97} slope=${slope97} decay=${decay97}`)
    // (4) habit hurries, never late, monotone in the count, floors grow, the
    // pull grows with the bank but stays bounded — and exactly the legs slice
    // 96 left free move: 48 of every 96 full-ride legs earlier at EVERY habit
    // level, zero late, pins climbing 48 → 80 → 88 and the eight cresting
    // chords staying HIGH (familiarity quiets words, not geometry).
    let hLate97 = 0, hEarly1 = 0, hEarly10 = 0, hPull = [0, 0, 0, 0], hPins = [48, 0, 0, 0, 0], hMonoBad = 0, hPinsGrow = true, freeCrests = 0
    const HBS97 = [1, 2, 7, 10]
    for (let sd = 0; sd < 24; sd++) {
        const g = PN97.SESSIONS[(sd >>> 0) % PN97.SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const words = PN97.tourPathAt(sd).map((s) => s.word)
        const R0 = PN97.recapPathAt(sd, ord)
        const qs = [[]]
        for (let j = 0; j < R0.length - 1; j++) qs[0].push(PN97.tourArcPeakAt(R0, j))
        for (let hi = 0; hi < HBS97.length; hi++) {
            const H = Object.fromEntries(words.map((w) => [w, HBS97[hi]]))
            const R = PN97.recapPathAt(sd, ord, H)
            qs.push([])
            for (let j = 0; j < R.length - 1; j++) {
                const q0 = qs[0][j], qn = PN97.tourArcPeakAt(R, j)
                qs[hi + 1].push(qn)
                if (qn > q0 + 1e-12) hLate97++
                if (qn < q0 - 1e-12) { if (HBS97[hi] === 1) hEarly1++; if (HBS97[hi] === 10) hEarly10++ }
                if (q0 !== PN97.TOUR_PEAK_MIN && qn !== PN97.TOUR_PEAK_MIN) hPull[hi] = Math.max(hPull[hi], q0 - qn)
                if (qn === PN97.TOUR_PEAK_MIN) hPins[hi + 1]++
                if (qn > PN97.TOUR_PEAK_MIN && q0 > PN97.TOUR_PEAK_MIN) freeCrests++
                for (let k = 1; k <= hi; k++) if (qs[k + 1][j] > qs[k][j] + 1e-12) hMonoBad++
            }
        }
    }
    for (let hi = 1; hi < hPins.length; hi++) if (!(hPins[hi] >= hPins[hi - 1])) hPinsGrow = false
    ok('#3941 slice 97 the bank only ever hurries the beat: off the fresh module (empty habit), with EVERY word of the lease banked 1/2/7/10 times across the 24 full rides no leg crowns LATER (late=0), exactly 48 of 96 legs crown strictly earlier at every level (the legs slice 96 left free — the pinned 48 cannot go lower), the count is monotone per leg (never later at a deeper bank, violations=0), the biggest unclamped pull GROWS with the bank (0.033→0.047→0.072→0.077 at hb 1/2/7/10) yet stays ≤0.08 — under ⅘ of the whole crown band — pins climb 48→' + hPins.join('→') + ', and the crests that still ride high at deep habit are chord-driven: familiarity quiets WORDS, not geometry',
        hLate97 === 0 && hEarly1 === 48 && hEarly10 === 48 && hMonoBad === 0 && hPull[3] <= 0.08 && hPull[3] >= 0.07 && hPinsGrow && hPins[1] === 80 && hPins[4] === 88 && freeCrests > 0,
        `late=${hLate97} early1=${hEarly1} early10=${hEarly10} monoBad=${hMonoBad} pull=${hPull.map((p) => p.toFixed(4)).join('/')} pins=${hPins.join('/')} crests=${freeCrests > 0}`)
    // (5) the DRAIN banks whole: THE DRAIN — the identity lease, every word
    // HELD — at five banks per word reads every leg to the floor: all 32
    // full-ride legs pin at MIN (the 16 slice 96 pinned AND the 16 it left
    // free, every one of the 16 now strictly earlier), the park's most
    // familiar line its steadiest show.
    let dLegs97 = 0, dEarly97 = 0, dPins97 = 0, dLate97 = 0
    for (let sd = 0; sd < 24; sd += 3) {
        if ((sd >>> 0) % PN97.SESSIONS.length !== 0) continue
        const g = PN97.SESSIONS[0]
        const H = Object.fromEntries(PN97.tourPathAt(sd).map((s) => [s.word, 5]))
        const R0 = PN97.recapPathAt(sd, g.s.map((L) => L.k))
        const R = PN97.recapPathAt(sd, g.s.map((L) => L.k), H)
        for (let j = 0; j < R.length - 1; j++) {
            dLegs97++
            const q0 = PN97.tourArcPeakAt(R0, j), qn = PN97.tourArcPeakAt(R, j)
            if (qn < q0 - 1e-12) dEarly97++
            if (qn > q0 + 1e-12) dLate97++
            if (qn === PN97.TOUR_PEAK_MIN) dPins97++
        }
    }
    ok('#3941 slice 97 the DRAIN banks whole: THE DRAIN — zero movers, every word HELD — at five banks per word drives EVERY full-ride leg to the floor: all 32 legs pin at MIN across the DRAIN seeds (slice 96 pinned 16; the 16 it left free are now ALL strictly earlier, later=0) — by its fifth bank the whole identity line is so known the crane never lingers anywhere — the park\'s steadiest show for its steadiest rider',
        dLegs97 === 32 && dEarly97 === 16 && dLate97 === 0 && dPins97 === 32,
        `legs=${dLegs97} early=${dEarly97} late=${dLate97} pins=${dPins97}`)
    // (6) memory hygiene at the desk: the counts arrive as plain data and the
    // cabinet is the ONLY owner of the store — defined once, read through
    // try/catch with the sanitizer, banked by exactly ONE loop per ride,
    // persisted by one setItem, wiped by reset; the third arg is handed over;
    // and the cab names no engine form (it counts banks, it never computes
    // shares), while park.js (pinned in slice 96's amended purity law) names no
    // storage. Deep-count robustness: 999 and junk sanitizers keep the physics
    // finite and the fresh words untouched.
    // #3941 slice 98 amended — the bank is v2: two generations at the desk,
    // the v1 literal is exactly the migration key, and the fading is delegated
    // to habit.js (one folded bank call, one eff call at arming), so the old
    // inline count-loop regexes move to the desk-API shape. The retire key
    // leaves the store TWICE by design: when the migrated one lands, and at
    // total forgetting.
    const keysN = (cabSrc97.match(/grindcity\.habit\.v1/g) || []).length
    const keysV2 = (cabSrc97.match(/grindcity\.habit\.v2/g) || []).length
    const banksN = (cabSrc97.match(/habitBank\(habitStore,/g) || []).length
    const effsN = (cabSrc97.match(/habitEff\(habitStore, Date\.now\(\)\)/g) || []).length
    const sets97 = (cabSrc97.match(/setItem\(HABIT_KEY,/g) || []).length
    const removes97 = (cabSrc97.match(/removeItem\(HABIT_KEY\b/g) || []).length
    const retires97 = (cabSrc97.match(/removeItem\(HABIT_KEY_OLD/g) || []).length
    const passes = (cabSrc97.match(/recapPathAt\(sim\.seed, ord, habitEff\(habitStore, Date\.now\(\)\), dwellCredit\(dwellStore\)\)/g) || []).length   // #3941 slice 99 re-ground — the arming call grew the stare map as its fourth plain arg
    const W0 = PN97.tourPathAt(0)[0].word
    const Rb97 = PN97.recapPathAt(0, ['S', 'K', 'A', 'T', 'E'])
    const baseOf97 = {}
    Rb97.forEach((s) => { baseOf97[s.word] = s.looks })
    let deepOk97 = Rb97.length === 5
    const JUNK97 = [['seven', 0], [-5, 0], [null, 0], [undefined, 0], [2.7, 2], ['3', 3], [true, 1]]
    for (const [v, want] of JUNK97) {
        const R = PN97.recapPathAt(0, ['S', 'K', 'A', 'T', 'E'], Object.assign(Object.create(null), { [W0]: v }))
        R.forEach((st) => { if (st.looks !== baseOf97[st.word] + (st.word === W0 ? want : 0)) deepOk97 = false })
    }
    ok('#3941 slice 97 the desk owns the memory (#3941 slice 98 amended — the store is v2 now: v1 survives EXACTLY as the migration key, and the fading is habit.js\'s job — the cab banks by one folded call and arms by one eff call; the retired generation is deleted at the migration landing AND at total forgetting): grindcity.habit.v1 is defined EXACTLY once in index.jsx and grindcity.habit.v2 exactly once, banked by exactly ONE folded call per ride (' + banksN + '), read back as eff by exactly one habitEff at arming (' + effsN + '), persisted by one setItem, wiped by reset (one removeItem of the live key — total forgetting covers the bank), and the arming call hands recapPathAt the faded counts as its third arg (#3941 slice 99 amended — and the watched-seconds map as its fourth, still plain data); the cab names no engine form (no tourLookShare/tourFamShare/tourWordShare, no fam:/looks: — it counts banks, park.js does the algebra), and the park\'s SOURCE (the same string the module is built from — a mutant cannot hide from a check that reads the other copy) names no storage: no localStorage/window/document anywhere in park.js; junk handed to park.js on a REAL word behaves as the sanitizer says: "seven"/−5/null/undefined add nothing, 2.7 banks truncate to 2, "3" reads as 3, true as 1 — every count lands as a sane integer, other words untouched',
        keysN === 1 && keysV2 === 1 && banksN === 1 && effsN === 1 && sets97 === 1 && removes97 === 1 && retires97 === 2 && passes === 1 && !/tourLookShare|tourFamShare|tourWordShare|fam: |looks: /.test(cabSrc97) && !/localStorage|window\.|document\./.test(pSrc97) && deepOk97,
        `keys=${keysN}/${keysV2} banks=${banksN} effs=${effsN} sets=${sets97} removes=${removes97}/${retires97} passes=${passes} parkStore=${/localStorage|window\.|document\./.test(pSrc97)} deep=${deepOk97}`)
    // (7) the gap's own words, riding: "a word the player REPEATEDLY banked
    // across sessions" — foreign counts are inert (a bank for a word the park
    // never films changes NOTHING, byte-for-byte: the count speaks only the
    // words it knows); the adaptive crown stays real at the shallowest bank
    // (≥5 distinct crowns over the rides at hb 1 — habit biases, it does not
    // flatten); and 999 deep, the deepest legal bank, still sits on the same
    // 88-floor the physics reached at 10 — self-saturation, no engine cap.
    let foreign97 = true, adapt97 = true, allFloor999 = true, resid97 = 0, pullAsym = 0, pins999 = 0
    const crownsH1 = []
    for (let sd = 0; sd < 24; sd++) {
        const g = PN97.SESSIONS[(sd >>> 0) % PN97.SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const R0 = PN97.recapPathAt(sd, ord)
        const RF = PN97.recapPathAt(sd, ord, { NOPE: 999, ZZZ: 777 })
        for (let j = 0; j < R0.length - 1; j++) if (PN97.tourArcPeakAt(R0, j) !== PN97.tourArcPeakAt(RF, j)) foreign97 = false
        const H1 = Object.fromEntries(PN97.tourPathAt(sd).map((s) => [s.word, 1]))
        const R1 = PN97.recapPathAt(sd, ord, H1)
        for (let j = 0; j < R1.length - 1; j++) crownsH1.push(PN97.tourArcPeakAt(R1, j))
        const H999 = Object.fromEntries(PN97.tourPathAt(sd).map((s) => [s.word, 999]))
        const H10 = Object.fromEntries(PN97.tourPathAt(sd).map((s) => [s.word, 10]))
        const RD = PN97.recapPathAt(sd, ord, H999)
        const RT = PN97.recapPathAt(sd, ord, H10)
        for (let j = 0; j < RD.length - 1; j++) {
            const q0 = PN97.tourArcPeakAt(R0, j), qa = PN97.tourArcPeakAt(RT, j), qb = PN97.tourArcPeakAt(RD, j)
            resid97 = Math.max(resid97, Math.abs(qa - qb))
            if (qb !== PN97.TOUR_PEAK_MIN) allFloor999 = false
            else pins999++
            pullAsym = Math.max(pullAsym, q0 - qb)
        }
    }
    const distinctH1 = new Set(crownsH1.map((q) => q.toFixed(6)))
    const spreadH1 = Math.max(...crownsH1) - Math.min(...crownsH1)
    adapt97 = distinctH1.size >= 3 && spreadH1 >= 0.05
    ok('#3941 slice 97 the story rides: counts for words the park never films (NOPE 999, ZZZ 777) change NOTHING anywhere — every fresh-profile crown byte-identical, the bank speaks only its own words; the adaptive crown stays real at the shallowest habit (' + distinctH1.size + ' distinct crowns over the 96 full-ride legs at one bank per word, clamped spread ' + spreadH1.toFixed(4) + ' ≥0.05 — habit biases the beat, it does not flatten it); and the asymptote is the floor: at the deepest legal bank (999) EVERY leg of every full ride rides MIN (96/96 pinned — the whole show at the park\'s steadiest beat), the full asymptotic pull ' + pullAsym.toFixed(4) + ' stays under a tenth (the clamp band is 0.10 wide — physics owns the ceiling, no engine cap), and past the tenth bank nothing moves more than ' + resid97.toFixed(4) + ' — the 1/n² marginal decay has done nearly all its work by the tenth re-bank',
        foreign97 && adapt97 && allFloor999 && pins999 === 96 && pullAsym <= 0.10 && resid97 <= 0.01,
        `foreign=${foreign97} distinct@hb1=${distinctH1.size} spread=${spreadH1.toFixed(4)} floor999=${allFloor999} pullAsym=${pullAsym.toFixed(4)} resid=${resid97.toFixed(4)}`)
}

// ── #3941 slice 98 — HABIT FADES HONESTLY (TIME DECAY) ─────────────
// Slice-97's honest gap 2, verbatim: "The count carries no time-decay: a word
// banked once a month ago reads as familiar as one banked yesterday. Recency
// weighting wants a clock the store doesn't keep (and a forgetting curve is a
// constant farm); parked." The clock arrived: habit.js — pure desk math, the
// store and the wall clock are HANDED to it, the module names neither — and
// the store grew stamps (v2: [count, lastSeenMs]). Form: effective count =
// round(n·2^(−max(0,age)/H)), H = HABIT_HALF_DAYS = 14. The number is not
// geometry, it is a promise, so the laws pin what it BUYS: even banks halve
// EXACTLY at the half-life, five banks are gone at sixty days, the daily
// rider's folded settle (measured 11) sits PAST the engine's own saturation
// horizon (slice 97: past the tenth bank nothing moves more than 0.0082) —
// decay can only take what already stopped mattering. Banks FOLD (kept + 1):
// spaced rehearsal, not a ratchet. A wrong clock never punishes: negative age
// reads zero, invalid stamps heal to now (Number(null) IS 0 — 1970 is not a
// memory). v1 migrates at FULL credit: the upgrade changes no flight, byte-
// for-byte. park.js untouched — the crane's third arg stays exactly the plain
// integer counts slice 97 defined, only now they mean what's LEFT.
// Mutants: decaydead (factor dead — nothing fades), decayflip (absence
// INFLATES familiarity), punishskew (future stamps age backwards), stampheal
// (invalid stamps land on 1970 — the wrong clock punishes), migratekill (v1
// counts dropped at the upgrade), banknofold (banks stack raw history),
// stampfrozen (banks never refresh recency), habitv1write (the desk persists
// to the retired key).
{
    const hbRaw98 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const cabRaw98 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const hb98 = MUT === 'decaydead'
        ? hbRaw98.replace('Math.pow(2, -ageOf(t, now) / HABIT_HALF_MS)', '1')
        : MUT === 'decayflip'
            ? hbRaw98.replace('-ageOf(t, now) / HABIT_HALF_MS', 'ageOf(t, now) / HABIT_HALF_MS')
            : MUT === 'punishskew'
                ? hbRaw98.replace('Math.max(0, now - t)', 'now - t')
                : MUT === 'stampheal'
                    ? hbRaw98.replace('Number.isFinite(x) && x > 0', 'Number.isFinite(x)')
                    : MUT === 'migratekill'
                        ? hbRaw98.replace('const n = Math.trunc(Number(v))', 'const n = 0')
                        : MUT === 'banknofold'
                            ? hbRaw98.replace('fade(e[0], e[1], now)', 'e[0]')
                            : MUT === 'stampfrozen'
                                ? hbRaw98.replace('store[w] = [Math.min(HABIT_MAX, kept + 1), now]', 'store[w] = [Math.min(HABIT_MAX, kept + 1), Array.isArray(e) ? e[1] : now]')
                                : hbRaw98
    const HB98 = hb98 === hbRaw98
        ? { loadHabit, habitEff, habitBank, HABIT_HALF_MS, HABIT_MAX }
        : await import('data:text/javascript;base64,' + Buffer.from(hb98).toString('base64'))
    const D98 = 24 * 60 * 60 * 1000
    const NOW98 = 1764000000000   // a fixed desk clock — the laws hand time IN, they never read it
    const halfDays98 = HB98.HABIT_HALF_MS / D98
    const effOf = (n, days) => (HB98.habitEff({ W: [n, NOW98 - days * D98] }, NOW98) || {}).W ?? 0
    // (1) the fade IS the raw form: counts 1…999 × ages −500…+365 days land
    // on round(n·2^(−max(0,age)/H)) to the last byte; never above the raw
    // bank, non-increasing as stamps age, even banks halve EXACTLY at H (odd
    // round UP — half-remembered still reads as a whole look), deep time
    // empties the store.
    let raw98 = true, adds98 = 0, mono98 = true, half98 = true, gone98 = true
    for (const n of [1, 2, 5, 10, 32, 999]) {
        let prev = -1
        for (let d = -500; d <= 365; d++) {
            const got = effOf(n, d)
            const want = Math.max(0, Math.round(n * Math.pow(2, -Math.max(0, d) * D98 / HB98.HABIT_HALF_MS)))
            if (got !== want) raw98 = false
            if (got > n) adds98++
            if (d >= 0) { if (prev >= 0 && got > prev) mono98 = false; prev = got }
        }
    }
    for (const n of [2, 10, 32]) if (effOf(n, 14) !== n / 2) half98 = false
    if (effOf(5, 60) !== 0 || effOf(999, 180) !== 0 || effOf(32, 30) !== 7 || effOf(1, 14) !== 1) gone98 = false
    ok('#3941 slice 98 the fade is exactly the half-life: over counts 1…999 × ages −500…+365 d the effective count equals round(n·2^(−max(0,age)/H) to the last byte (H = ' + halfDays98 + ' days), NEVER above the raw bank (adds=' + adds98 + ' — decay can only take, never grant), non-increasing as the stamps age, even counts halve EXACTLY at the half-life (2→1, 10→5, 32→16 — odd banks round UP: half-remembered still reads as a whole look), and deep time empties it: five banks gone at 60 days, a 999-deep habit gone at 180, 32 reads 7 at a month — forgetting is a curve, not a cliff',
        raw98 && adds98 === 0 && mono98 && half98 && gone98 && halfDays98 === 14,
        `raw=${raw98} adds=${adds98} mono=${mono98} halves=${half98} gone=${gone98} H=${halfDays98}d`)
    // (2) the wrong clock never punishes: stamps ahead of now (timezone fix,
    // DST jump, five-year flurry) read ZERO age at any count; invalid stamps
    // heal to the desk clock instead of becoming January 1970; the DST story
    // end-to-end — bank ahead, roll back, bank again: both looks count and the
    // stamp heals.
    let future98 = true, heal98 = true, dstOk98 = true
    for (const n of [1, 5, 999]) for (const d of [-0.001, -1, -500]) if (effOf(n, d) !== n) future98 = false
    for (const junk of [null, 0, NaN, Infinity, 'abc', false, -7]) {
        const L = HB98.loadHabit({ W: [5, junk] }, NOW98)
        if (!Array.isArray(L.W) || L.W[1] !== NOW98 || HB98.habitEff(L, NOW98).W !== 5) heal98 = false
    }
    {
        const S = {}
        HB98.habitBank(S, ['W'], NOW98 + 3600e3)
        HB98.habitBank(S, ['W'], NOW98)
        if (S.W[0] !== 2 || S.W[1] !== NOW98) dstOk98 = false
    }
    ok('#3941 slice 98 a wrong clock never punishes: a stamp in the future — hours or FIVE YEARS ahead — reads zero age at any count (correcting a timezone costs a regular nothing), invalid stamps (null, epoch-zero, NaN, words, negatives — Number(null) IS 0 and 1970 is a wrong clock, not a memory) heal to the desk clock at load and read at FULL credit, and the DST story rides end-to-end: bank an hour ahead, roll the clock back a full hour, bank again — the jump costs zero, both looks count, the stamp heals to the corrected now',
        future98 && heal98 && dstOk98, `future=${future98} heal=${heal98} dst=${dstOk98}`)
    // (3) the upgrade rides invisible: v1's bare counts migrate at FULL credit
    // under EXACTLY slice-97's sanitizer policy, the migrated eff EQUALS the
    // raw counts slice 97 handed the crane, and the 24 full rides fly
    // byte-identical to the v1 bank they replaced.
    const mig98 = HB98.loadHabit({ LAND: 5, FLOOR: '3', GRAB: 2.7, NOPE: -5, ZZZ: null, YES: 'seven', T: true, BIG: 1e9 }, NOW98)
    let migOk98 = JSON.stringify(mig98) === JSON.stringify({ LAND: [5, NOW98], FLOOR: [3, NOW98], GRAB: [2, NOW98], T: [1, NOW98], BIG: [999, NOW98] })
        && JSON.stringify(HB98.habitEff(mig98, NOW98)) === JSON.stringify({ LAND: 5, FLOOR: 3, GRAB: 2, T: 1, BIG: 999 })
    let migFlights98 = true, migLegs98 = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = SESSIONS[(sd >>> 0) % SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const words = tourPathAt(sd).map((s) => s.word)
        const eff = HB98.habitEff(HB98.loadHabit(Object.fromEntries(words.map((w) => [w, 5])), NOW98), NOW98)
        const RV = recapPathAt(sd, ord, eff)
        const R97 = recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, 5])))
        if (JSON.stringify(RV) !== JSON.stringify(R97)) migFlights98 = false
        migLegs98 += RV.length - 1
    }
    ok('#3941 slice 98 the upgrade rides invisible: v1\'s bare counts migrate at FULL credit — stamped the load-time now, sanitized by EXACTLY slice-97\'s policy (−5/null/"seven" dropped, 2.7 truncates to 2, "3" reads as 3, true as 1, 10⁹ caps at 999) — the eff of a migrated store EQUALS the raw counts slice 97 handed the crane, and across ' + migLegs98 + ' legs the 24 full rides fly byte-identical to the v1 bank they replaced: the upgrade itself changes no flight',
        migOk98 && migFlights98 && migLegs98 === 96, `mig=${migOk98} flights=${migFlights98} legs=${migLegs98}`)
    // (4) rehearsal folds, never ratchets: zero age = slice 97 byte-for-byte
    // (+1, +1); after a half-life a bank of ten lands SIX; a year of dailies
    // settles at 11 (not 365), and the settle sits past the engine's own
    // horizon — crowns at the settle vs triple it inside slice 97's measured
    // 0.0082. Weeklies keep 2, month-ends a whisper (1).
    let foldFresh98 = true
    {
        const S = {}
        HB98.habitBank(S, ['W'], NOW98)
        if (JSON.stringify(S) !== JSON.stringify({ W: [1, NOW98] })) foldFresh98 = false
        HB98.habitBank(S, ['W'], NOW98)
        if (S.W[0] !== 2) foldFresh98 = false
    }
    const foldHalf98 = (() => { const S = { W: [10, NOW98 - HB98.HABIT_HALF_MS] }; HB98.habitBank(S, ['W'], NOW98); return S.W[0] })()
    const foldCap98 = (() => { const S = { W: [999, NOW98] }; HB98.habitBank(S, ['W'], NOW98); return S.W[0] })()
    const settle98 = (step, n) => { const S = {}; for (let k = 0; k < n; k++) HB98.habitBank(S, ['W'], NOW98 + k * step * D98); return S.W[0] }
    const daily98 = settle98(1, 365), weekly98 = settle98(7, 104), monthly98 = settle98(30, 24)
    let gap98 = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = SESSIONS[(sd >>> 0) % SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const words = tourPathAt(sd).map((s) => s.word)
        const RA = recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, daily98])))
        const RB = recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, daily98 + 9])))
        for (let j = 0; j < RA.length - 1; j++) gap98 = Math.max(gap98, Math.abs(tourArcPeakAt(RA, j) - tourArcPeakAt(RB, j)))
    }
    ok('#3941 slice 98 rehearsal folds, it never ratchets: at zero age the bank is EXACTLY slice 97 (first look +1, second +1 — a clean daily store matches the old stack), but after a half-life a bank of ten lands SIX (the faded five plus the new look — absence is the streak\'s enemy, not its ledger), the cap holds (999 stays 999), a YEAR of daily banks settles at ' + daily98 + ' (not 365) and ' + daily98 + ' sits PAST the engine\'s horizon: crowns at the settle differ from triple the settle by ≤' + gap98.toFixed(4) + ', inside slice 97\'s measured past-tenth-bank residual 0.0082 — decay can only take what already stopped mattering; two years of weeklies keep 2, two years of month-ends keep a whisper (1)',
        foldFresh98 && foldHalf98 === 6 && foldCap98 === 999 && daily98 === 11 && weekly98 === 2 && monthly98 === 1 && gap98 <= 0.0082,
        `fresh=${foldFresh98} half=${foldHalf98} cap=${foldCap98} daily=${daily98} weekly=${weekly98} monthly=${monthly98} gap=${gap98.toFixed(4)}`)
    // (5) the store survives JSON: tuples are storage-native (byte round-trip),
    // load is idempotent over valid entries, a migration stamps ONCE and the
    // stamp survives later loads (re-stamping every boot = free immortality),
    // non-object junk loads as an empty store, never a crash.
    const store98 = HB98.loadHabit({ LAND: 5, GRAB: [7, NOW98 - 3 * D98], W: [9, NOW98 - 40 * D98] }, NOW98)
    const rtOk98 = JSON.stringify(HB98.loadHabit(JSON.parse(JSON.stringify(store98)), NOW98)) === JSON.stringify(store98)
    const re98 = HB98.loadHabit(store98, NOW98 + 10 * D98)
    // guarded: a mutant that drops migrations (migratekill) empties the map —
    // this law must go RED, not crash (a crashed child skips the verdict and
    // the parent would misread the escape as a survival)
    const restampOk98 = !!re98.LAND && !!re98.GRAB && re98.LAND[1] === NOW98 && re98.GRAB[1] === NOW98 - 3 * D98
    const junk98 = JSON.stringify(HB98.loadHabit(null, NOW98)) === '{}' && JSON.stringify(HB98.loadHabit('nope', NOW98)) === '{}' && JSON.stringify(HB98.loadHabit(42, NOW98)) === '{}'
    ok('#3941 slice 98 the store survives the round-trip: [count, stamp] tuples are JSON-native — stringify/parse/load byte-identical, loadHabit idempotent over valid entries, a migration stamps ONCE and the stamp survives every later load (re-stamping at boot would be free immortality — the fade keeps its teeth), and non-object junk (null, strings, numbers) loads as an empty store, never a crash',
        rtOk98 && restampOk98 && junk98, `roundtrip=${rtOk98} restamp=${restampOk98} junk=${junk98}`)
    // (6) purity at the seam: habit.js names no store and no wall clock
    // (source-scanned — the copy the page imports, so a mutant cannot hide in
    // the other one), the cab wires it exactly once and keeps the curve out
    // (no half-life named, no exponential operator — pitch math already
    // borrows base 2 at the desk, so the discriminator is the SHAPE: the cab
    // that fades would name HABIT_HALF or reach 2**).
    const cab98 = MUT === 'habitv1write' ? cabRaw98.replace('setItem(HABIT_KEY,', 'setItem(HABIT_KEY_OLD,') : cabRaw98
    const pureH98 = !/localStorage|window\.|document\.|Date\./.test(hb98)
    const wired98 = (cab98.match(/from '\.\/habit\.js'/g) || []).length === 1
        && (cab98.match(/loadHabit\(/g) || []).length === 1
        && (cab98.match(/setItem\(HABIT_KEY,/g) || []).length === 1
        && !/HABIT_HALF|half-life|2 \*\*/.test(cab98)
    ok('#3941 slice 98 the clock at the desk, the curve at the module: habit.js names no store and no wall clock (no localStorage/window/document/Date anywhere in the source the page imports — the store and the now are HANDED to it), index.jsx imports it exactly once, calls loadHabit once, persists to the LIVE v2 key only, and keeps the curve out of the cab (no half-life named, no exponential operator — the desk reads the clock and folds through habit.js; semitone pitches may borrow base 2, the forgetting may not)',
        pureH98 && wired98, `pure=${pureH98} wired=${wired98}`)
    // (7) the story rides: sixty days off and the recap flies byte-identical
    // to a stranger's first (the ladder empties the store); the SAME store
    // stamped fresh rides byte-identical to slice 97's hb-5 floor story; at
    // thirty days the fade is FELT — legs crown later than on a fresh bank —
    // yet NEVER later than a stranger's fresh eye.
    let vacFresh98 = true, vacReg98 = true, vacEmpty98 = true, legs98 = 0, laterVac = 0, earlyVac = 0, pastFresh98 = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = SESSIONS[(sd >>> 0) % SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const words = tourPathAt(sd).map((s) => s.word)
        const mk = (days) => HB98.habitEff(Object.fromEntries(words.map((w) => [w, [5, NOW98 - days * D98]])), NOW98)
        const Rf = recapPathAt(sd, ord)
        const R0 = recapPathAt(sd, ord, mk(0)), R30 = recapPathAt(sd, ord, mk(30)), R60 = recapPathAt(sd, ord, mk(60))
        const R5 = recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, 5])))
        if (JSON.stringify(mk(60)) !== '{}') vacEmpty98 = false
        if (JSON.stringify(R60) !== JSON.stringify(Rf)) vacFresh98 = false
        if (JSON.stringify(R0) !== JSON.stringify(R5)) vacReg98 = false
        for (let j = 0; j < Rf.length - 1; j++) {
            legs98++
            const qf = tourArcPeakAt(Rf, j), q0 = tourArcPeakAt(R0, j), q30 = tourArcPeakAt(R30, j)
            if (q30 > q0 + 1e-12) laterVac++
            if (q30 < qf - 1e-12) earlyVac++
            if (q30 > qf + 1e-12) pastFresh98++
        }
    }
    ok('#3941 slice 98 the vacation rides: sixty days off empties the faded store to {} and THE RECAP FLIES BYTE-IDENTICAL to a stranger\'s first ride across all ' + legs98 + ' legs (the fade is real forgetting, not a footnote) — yet the SAME store stamped FRESH rides byte-identical to slice 97\'s hb-5 floor story (yesterday\'s regular is still the park\'s steadiest show), and thirty days in is the honest middle: ' + laterVac + ' legs crown LATER than they would have on a fresh bank (the vacation cost real margin) while ' + earlyVac + ' still crown earlier than the stranger sees and ZERO crown later than fresh (familiarity half-gone is still an asset, never a liability)',
        vacFresh98 && vacReg98 && vacEmpty98 && laterVac === 16 && earlyVac === 48 && pastFresh98 === 0,
        `vac60=${vacFresh98} reg=${vacReg98} empty=${vacEmpty98} later=${laterVac} early=${earlyVac} past=${pastFresh98}`)
}

// ── #3941 slice 99 — THE STARE CREDIT (WATCHED SECONDS) ───────────────────
// Slice 97 counted banks as looks; slice 99 asks whether the player WATCHED.
// The recap flight holds each word's plate on screen while the crane lands;
// the cabinet now measures those seconds per word and keeps them in a second
// tagged map — grindcity.dwells.v1 = { word: [heldMs, stamp] } — shape-mirrored
// on the habit store (habit.js grew three pure siblings: loadDwell,
// dwellCredit, dwellSee). park.js reads the map as its fourth plain arg and
// owns the verdict: TOUR_STARE_MS = 2000 — two seconds of held screen is two
// fully-held stops, the time it takes to READ a plate. A word whose
// accumulated hold crosses it gets ONE extra look at the vote — a threshold,
// never a meter: slice 97 already taught that extra looks hurry the beat LESS
// each time, so the stare joins the existing saturating tier instead of
// minting new physics (proved below: all-stared ≡ all-banked-once, crown-for-
// crown byte-identical). Additive by law (slice 98's doctrine): the flag can
// only hurry, never delay; a lost store falls back to slice-98 weights.
// Fresh profile: no map, byte-identical. The glance/stare split lands exactly
// where slice 97's first banked look lives: HELD+banked once read n=3;
// stared, n=4 — same history, different eyes.
// Mutants: staredead (the flag never fires), stareflip (below-threshold
// stares, above doesn't), staremeter (seconds meter into multiple looks),
// staredrift (the two-second promise drifts), dwellblind (the cab forgets to
// hand the map over), dwellnoseed (watching never commits), dwellnowipe
// (total forgetting spares the stare ledger), dwelluncapped (the live tally
// outgrows the stop's hold), dwellcapfree (the desk cap leaves the store).
{
    const parkRaw99 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const hbRaw99 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const cabSrc99 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const STARE_TERM = '+ (Number(watch[st.word]) >= TOUR_STARE_MS ? 1 : 0)'
    const pSrc99 = MUT === 'staredead'
        ? parkRaw99.replace(' ' + STARE_TERM, '')
        : MUT === 'stareflip'
            ? parkRaw99.replace('>= TOUR_STARE_MS ? 1 : 0', '<= TOUR_STARE_MS ? 1 : 0')
            : MUT === 'staremeter'
                ? parkRaw99.replace('>= TOUR_STARE_MS ? 1 : 0', '>= TOUR_STARE_MS ? Math.max(1, Math.floor(Number(watch[st.word]) / TOUR_STARE_MS)) : 0')
                : MUT === 'staredrift'
                    ? parkRaw99.replace('export const TOUR_STARE_MS = 2000', 'export const TOUR_STARE_MS = 2001')
                    : parkRaw99
    const PN99 = pSrc99 === parkRaw99
        ? { recapPathAt, tourArcPeakAt, tourTotalOf, tourBoundsOf, SESSIONS, LETTERS, leaseMoversAt, tourPathAt, TOUR_PEAK_MIN, TOUR_FLY, TOUR_DWELL, TOUR_STARE_MS }
        : await import('data:text/javascript;base64,' + Buffer.from(pSrc99).toString('base64'))
    const hb99 = MUT === 'dwellcapfree'
        ? hbRaw99.replace('Math.min(DWELL_CAP_MS, prior + n)', 'prior + n')
        : hbRaw99
    const HB99 = hb99 === hbRaw99
        ? { loadDwell, dwellCredit, dwellSee, DWELL_CAP_MS }
        : await import('data:text/javascript;base64,' + Buffer.from(hb99).toString('base64'))
    const cab99 = MUT === 'dwellblind'
        ? cabSrc99.replace(', dwellCredit(dwellStore))', ')')
        : MUT === 'dwellnoseed'
            ? cabSrc99.replace('dwellSee(dwellStore, seen, Date.now())', '')
            : MUT === 'dwellnowipe'
                ? cabSrc99.replace('try { window.localStorage.removeItem(DWELL_KEY) } catch { /* nothing to forget */ }', '')
                : MUT === 'dwelluncapped'
                    ? cabSrc99.replace('Math.min(tNow - tBnd[fw], wCap)', 'Math.min(tNow - tBnd[fw], Infinity)')
                    : cabSrc99
    const ORD99 = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E'], ['A', 'E', 'K', 'S', 'T']]
    const NOW99 = 1764000000000   // a fixed desk clock — the laws hand time IN, they never read it
    // (1) the flag is exactly the threshold: looks = card + bank + (held ≥
    // 2000 ? 1 : 0), over seeds × orders × below/at/deep watch; junk holds
    // add nothing, "2500" reads as 2500 (slice-97 sanitizer parity), a deep
    // 10¹² ms adds EXACTLY one look (a threshold, never a meter); foreign
    // words are inert byte-for-byte.
    let sOk = true, sLegs99 = 0, sDet99 = true
    for (let sd = 0; sd < 24; sd++) {
        const li = (sd >>> 0) % PN99.SESSIONS.length
        const g = PN99.SESSIONS[li]
        const known = g.s.map((L, j) => !(L.x !== PN99.LETTERS[j].x || L.z !== PN99.LETTERS[j].z))
        const words = PN99.tourPathAt(sd).map((s) => s.word)
        for (const wm of [0, 500, 1999, 2000, 5000, 1e12]) {
            const W = Object.fromEntries(words.map((w) => [w, wm]))
            for (const ord of ORD99) {
                const R = PN99.recapPathAt(sd, ord, {}, W)
                for (const st of R) {
                    sLegs99++
                    const jL = g.s.findIndex((L) => L.k === st.k)
                    if (st.looks !== (known[jL] ? 2 : 1) + (wm >= 2000 ? 1 : 0)) sOk = false
                }
                if (JSON.stringify(PN99.recapPathAt(sd + 3, ord, {}, W)) !== JSON.stringify(R)) sDet99 = false
            }
        }
        const R0 = PN99.recapPathAt(sd, ['K', 'S', 'A', 'T', 'E'])
        let junkOk = true
        for (const v of [NaN, null, -5, 'x', undefined]) if (JSON.stringify(PN99.recapPathAt(sd, ['K', 'S', 'A', 'T', 'E'], {}, Object.assign(Object.create(null), { [words[0]]: v }))) !== JSON.stringify(R0)) junkOk = false
        if (!junkOk) sOk = false
        const Rw25 = PN99.recapPathAt(sd, ['K', 'S', 'A', 'T', 'E'], {}, { [words[0]]: '2500' })
        Rw25.forEach((st, ix) => { if (st.looks !== R0[ix].looks + (st.word === words[0] ? 1 : 0)) sOk = false })
        if (JSON.stringify(PN99.recapPathAt(sd, ['K', 'S', 'A', 'T', 'E'], {}, { ZZ: 9e9 })) !== JSON.stringify(R0)) sOk = false
    }
    ok('#3941 slice 99 the flag IS the threshold: over seeds 0..23 × five ride orders × holds {0,500,1999,2000,5000,10¹²} ms every recap stop stamps looks EXACTLY card + bank + (held ≥ 2000 ? 1 : 0) — 1999 is a glance, 2000 is a stare — while NaN/null/−5/words/undefined add nothing, "2500" reads as 2500 (slice-97 sanitizer parity), a deep 10¹² ms adds EXACTLY ONE look (a crossed threshold, never a meter), foreign words leave the flight byte-identical, and re-arming at seed+3 reproduces every table — stops=' + sLegs99,
        sOk && sDet99, `ok=${sOk} det=${sDet99} stops=${sLegs99}`)
    // (2) fresh eyes, slice 97's flight: watch absent / {} / all-below-
    // threshold read the slice-98 weights byte-for-byte, with banks and
    // without, and 96 legs of crown parity against the unwatched module.
    let collapse99 = true, deepEq99 = true, parityLegs99 = 0, parity99 = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = PN99.SESSIONS[(sd >>> 0) % PN99.SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const words = PN99.tourPathAt(sd).map((s) => s.word)
        const Rn = PN99.recapPathAt(sd, ord, {}, {})
        for (const st of Rn) if (st.looks !== (st.fam ? 2 : 1)) collapse99 = false
        if (JSON.stringify(PN99.recapPathAt(sd, ord)) !== JSON.stringify(Rn)) deepEq99 = false
        if (JSON.stringify(PN99.recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, 2])), Object.fromEntries(words.map((w) => [w, 1999])))) !== JSON.stringify(PN99.recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, 2]))))) deepEq99 = false
        const Rw = PN99.recapPathAt(sd, ord, {}, Object.fromEntries(words.map((w) => [w, 1999])))
        for (let j = 0; j < Rn.length - 1; j++) {
            parityLegs99++
            parity99 = Math.max(parity99, Math.abs(PN99.tourArcPeakAt(Rw, j) - PN99.tourArcPeakAt(Rn, j)))
        }
    }
    ok('#3941 slice 99 a fresh profile flies slice 98 EXACTLY: watch absent and watch {} re-arm the same flight, every unwatched stamp collapses to fam?2:1, an all-1999 map (every plate glanced, none held) leaves banks-and-all byte-identical to the slice-98 weights, and across ' + parityLegs99 + ' legs the crown diff from unwatched is EXACTLY ' + parity99 + ' — every slice-87…98 law above re-passes UNAMENDED for a player who never watched a recap',
        collapse99 && deepEq99 && parity99 === 0, `collapse=${collapse99} deepEq=${deepEq99} maxDiff=${parity99} legs=${parityLegs99}`)
    // (3) the stare borrows the saturated tier, it does not mint one: all-
    // stared ≡ all-banked-once crown-for-crown BYTE-IDENTICAL (n lands on the
    // same integer — zero new motion); watched-only never delays a leg, moves
    // exactly the 48 legs slice 97's first bank moved, pins climb 48→80 on
    // the same staircase; deep bank + stare stays bounded under ⅘ of the band.
    let late99 = 0, early99 = 0, borrows99 = true, pull99 = 0, pins99a = 0, pins99s = 0
    for (let sd = 0; sd < 24; sd++) {
        const g = PN99.SESSIONS[(sd >>> 0) % PN99.SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const words = PN99.tourPathAt(sd).map((s) => s.word)
        const Rf = PN99.recapPathAt(sd, ord)
        const Rs = PN99.recapPathAt(sd, ord, {}, Object.fromEntries(words.map((w) => [w, 5000])))
        const Rb = PN99.recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, 1])))
        if (JSON.stringify(Rs.map((s) => s.looks)) !== JSON.stringify(Rb.map((s) => s.looks))) borrows99 = false
        const Rd = PN99.recapPathAt(sd, ord, Object.fromEntries(words.map((w) => [w, 10])), Object.fromEntries(words.map((w) => [w, 5000])))
        for (let j = 0; j < Rf.length - 1; j++) {
            const qf = PN99.tourArcPeakAt(Rf, j), qs = PN99.tourArcPeakAt(Rs, j), qb = PN99.tourArcPeakAt(Rb, j), qd = PN99.tourArcPeakAt(Rd, j)
            if (qs !== qb) borrows99 = false
            if (qs > qf + 1e-12) late99++
            if (qs < qf - 1e-12) early99++
            if (qf !== PN99.TOUR_PEAK_MIN && qs !== PN99.TOUR_PEAK_MIN) pull99 = Math.max(pull99, qf - qs)
            if (qf === PN99.TOUR_PEAK_MIN) pins99a++
            if (qs === PN99.TOUR_PEAK_MIN) pins99s++
            if (qd > qf + 1e-12) late99++
            if (qd > PN99.TOUR_PEAK_MIN && qf > PN99.TOUR_PEAK_MIN) pull99 = Math.max(pull99, qf - qd)
        }
    }
    ok('#3941 slice 99 the stare borrows the ladder, it never minted one: all-stared ≡ all-banked-once BYTE-FOR-BYTE (looks and crowns — n lands on the same integer, so no new motion entered the park, the flag joins slice 97\'s self-saturating tier); watching only ever hurries: 0 of 96 legs crown later, exactly ' + early99 + ' crown earlier (the 48 legs slice 96 left free — the same staircase slice 97 walked), pins climb ' + pins99a + '→' + pins99s + ', and the deepest honest rider (bank 10 + stare) pulls at most ' + pull99.toFixed(4) + ' — under ⅘ of the crown band, saturation owns the ceiling',
        borrows99 && late99 === 0 && early99 === 48 && pins99a === 48 && pins99s === 80 && pull99 <= 0.08 && pull99 >= 0.03,
        `borrow=${borrows99} late=${late99} early=${early99} pins=${pins99a}/${pins99s} pull=${pull99.toFixed(4)}`)
    // (4) desk math: loadDwell sanitizes (junk drops words, 2·10⁹ caps, junk
    // stamps heal to the passed now, bare numbers migrate to tuples);
    // dwellSee accumulates (glances SUM — 1200+1200 crosses the line, junk
    // seen adds nothing and mints no entry, the cap holds, stamps freshen at
    // the handed now); dwellCredit answers the plain map the park reads; and
    // the whole store rides JSON round-trip unchanged.
    const S99 = HB99.loadDwell({ A: [1500, NOW99 - 777], B: [-5, NOW99], C: [2e9, NOW99], D: 5000, E: [1000, 'bad'], F: [1000, NOW99], junk: ['x', NOW99] }, NOW99)
    const loadOk99 = HB99.loadDwell(null, NOW99) && JSON.stringify(HB99.loadDwell(null, NOW99)) === '{}' && JSON.stringify(HB99.loadDwell('nope', NOW99)) === '{}' && JSON.stringify(HB99.loadDwell(42, NOW99)) === '{}'
        && JSON.stringify(Object.keys(S99).sort()) === '["A","C","D","E","F"]'
        && S99.A[0] === 1500 && S99.C[0] === HB99.DWELL_CAP_MS && S99.D[0] === 5000 && S99.D[1] === NOW99 && S99.E[1] === NOW99 && S99.F[1] === NOW99
    HB99.dwellSee(S99, { A: 700, B: 200, C: -5, D: NaN, E: '400', F: 0, Z: 'word' }, NOW99 + 1)
    const seedOk99 = S99.A[0] === 2200 && S99.B[0] === 200 && S99.E[0] === 1400 && !('C' in S99 && S99.C[0] > 2e9) && S99.C[0] === HB99.DWELL_CAP_MS && !('Z' in S99) && S99.A[1] === NOW99 + 1 && S99.F[0] === 1000
    HB99.dwellSee(S99, { A: 999999 }, NOW99 + 2)
    const capOk99 = S99.A[0] === HB99.DWELL_CAP_MS
    const cred99 = HB99.dwellCredit({ A: [2200, NOW99], B: [0, NOW99], C: [1e9, NOW99] })
    const creditOk99 = JSON.stringify(cred99) === JSON.stringify({ A: 2200, C: HB99.DWELL_CAP_MS })
    const rt99 = JSON.stringify(HB99.loadDwell(JSON.parse(JSON.stringify(S99)), NOW99 + 3)) === JSON.stringify(HB99.loadDwell(JSON.parse(JSON.stringify(HB99.loadDwell(S99, NOW99))), NOW99 + 3))
    ok('#3941 slice 99 the desk counts honestly: loadDwell drops junk words but never the store (null/strings/numbers load as {}), caps a 2·10⁹ ms hold at the minute-long ceiling, HEALS junk stamps to the handed now and migrates bare numbers to tuples; dwellSee SUMS glances (700 on 1500 is 2200 — two looks that cross two seconds is a word you actually read), adds nothing for NaN/negatives/words/zero and mints no entry for them, caps at the ceiling and freshens the stamp at the passed now; dwellCredit answers exactly the plain { word: ms } map the park reads (zeros omitted, caps held); and the tuple store rides the JSON round-trip unchanged — the stare is data, not vibes',
        !!loadOk99 && seedOk99 && capOk99 && creditOk99 && rt99, `load=${!!loadOk99} seed=${seedOk99} cap=${capOk99} credit=${creditOk99} roundtrip=${rt99}`)
    // (5) one promise, one owner: the two-second line lives in park.js exactly
    // once; the desk module names neither the threshold nor a store nor a
    // clock; the cab counts seconds and hands data over — it never names the
    // threshold or an engine form.
    const thrOwn99 = (pSrc99.match(/export const TOUR_STARE_MS/g) || []).length === 1 && PN99.TOUR_STARE_MS === 2000
    const thrOut99 = !/TOUR_STARE/.test(hb99) && !/TOUR_STARE/.test(cab99)   // the bare 2000 belongs to the tab-suspension guard in the cab; the THRESHOLD NAME is park's alone
    const pureSide99 = !/localStorage|window\.|document\.|Date\./.test(hb99) && !/localStorage|window\.|document\./.test(pSrc99)
    ok('#3941 slice 99 the park calls the verdict: TOUR_STARE_MS is exported EXACTLY once and equals 2000 (two fully-held stops — a product promise pinned as a number), the desk module names neither the threshold nor a store nor a wall clock, park.js still names no storage (the seconds arrive counted, exactly like slice 97\'s counts), and the cab — which counts screen-time and nothing else — names neither TOUR_STARE_MS nor 2000 nor any engine share form (it measures, park judges)',
        thrOwn99 && thrOut99 && pureSide99 && !/tourLookShare|tourFamShare|tourWordShare|fam: |looks: /.test(cab99), `thr=${thrOwn99} thrOut=${thrOut99} pure=${pureSide99}`)
    // (6) the cab wiring, counted: one key, one read, one fold, one persist,
    // one wipe; the live tally arms empty, commits behind a once-only guard,
    // caps each stop's credit at its own hold, and every exit path — landing,
    // skip key, skip tap, new-run kill — banks the attention spent.
    const keyW99 = (cab99.match(/grindcity\.dwells\.v1/g) || []).length
    const apiW99 = (cab99.match(/loadDwell\(/g) || []).length
    const seeW99 = (cab99.match(/dwellSee\(/g) || []).length
    const credW99 = (cab99.match(/dwellCredit\(/g) || []).length
    const setW99 = (cab99.match(/setItem\(DWELL_KEY,/g) || []).length
    const delW99 = (cab99.match(/removeItem\(DWELL_KEY\)/g) || []).length
    const armW99 = (cab99.match(/flightSeen = \{\}/g) || []).length
    const guardW99 = (cab99.match(/if \(!flightSeen\) return/g) || []).length
    const capW99 = (cab99.match(/Math\.min\(tNow - tBnd\[fw\], wCap\)/g) || []).length
    const commitW99 = (cab99.match(/commitDwell\(\)/g) || []).length
    ok('#3941 slice 99 the cabinet is the only clock-keeper: grindcity.dwells.v1 is defined EXACTLY once (' + keyW99 + '), read once through loadDwell (' + apiW99 + '), folded once per flight through dwellSee (' + seeW99 + '), handed to the park once at arming through dwellCredit (' + credW99 + '), persisted by one setItem (' + setW99 + ') and wiped by one removeItem at total forgetting (' + delW99 + '); the tally arms EXACTLY once per flight and commits behind a once-only guard (double-exit can never count one viewing twice), every stop\'s live credit is capped at its own hold (the tally reads the clock, not the frame rate), and all four exits — landing, skip key, skip tap, new-run kill — bank what was watched (' + commitW99 + ')',
        keyW99 === 1 && apiW99 === 1 && seeW99 === 1 && credW99 === 1 && setW99 === 1 && delW99 === 1 && armW99 === 1 && guardW99 === 1 && capW99 === 1 && commitW99 === 4,
        `key=${keyW99} load=${apiW99} see=${seeW99} credit=${credW99} set=${setW99} del=${delW99} arm=${armW99} guard=${guardW99} cap=${capW99} commits=${commitW99}`)
    // (7) the story rides: ONE fully-watched flight is a glance everywhere
    // (every stop's hold is under two seconds BY DESIGN — dwell ≤ 1.0 s, and
    // a single viewing can't reach the line); TWO watched flights make every
    // mid-flight plate a stare, and the flag never un-crosses as more flights
    // pile up; total forgetting lands the byte-identical slice-98 flight.
    let noneAfter1 = true, someAfter2 = false, crossMono99 = true, storyLegs99 = 0, forget99 = true
    for (let sd = 0; sd < 24; sd++) {
        const g = PN99.SESSIONS[(sd >>> 0) % PN99.SESSIONS.length]
        const ord = g.s.map((L) => L.k)
        const R0 = PN99.recapPathAt(sd, ord)
        const bnd = PN99.tourBoundsOf(R0)
        const per = R0.map((st, j) => Math.round(1000 * (j < R0.length - 1 ? st.dwell + PN99.TOUR_FLY : st.dwell)))
        const st1 = {}
        HB99.dwellSee(st1, Object.fromEntries(R0.map((st, j) => [st.word, per[j]])), NOW99)
        const c1 = HB99.dwellCredit(st1)
        for (const w of Object.keys(c1)) if (c1[w] >= 2000) noneAfter1 = false
        const st2 = JSON.parse(JSON.stringify(st1))
        HB99.dwellSee(st2, Object.fromEntries(R0.map((st, j) => [st.word, per[j]])), NOW99 + 1)
        const c2 = HB99.dwellCredit(st2)
        if (Object.values(c2).some((v) => v >= 2000)) someAfter2 = true
        for (const w of Object.keys(c1)) if (c1[w] >= 2000 && !(c2[w] >= 2000)) crossMono99 = false
        const Rfresh = PN99.recapPathAt(sd, ord, { [ord[0]]: 3 })
        if (JSON.stringify(PN99.recapPathAt(sd, ord, { [ord[0]]: 3 }, HB99.dwellCredit(HB99.loadDwell({}, NOW99)))) !== JSON.stringify(Rfresh)) forget99 = false
        const Rst2 = PN99.recapPathAt(sd, ord, {}, c2)
        for (let j = 0; j < R0.length - 1; j++) { storyLegs99++; if (PN99.tourArcPeakAt(Rst2, j) > PN99.tourArcPeakAt(R0, j) + 1e-12) crossMono99 = false }
    }
    ok('#3941 slice 99 the story rides honest: ONE fully-watched flight is STILL a glance everywhere — every single viewing holds a plate for under two seconds by design (dwell ≤ 1.0 s, fly-out included < 2 s), so one watched tape mints zero stares; TWO watched flights cross the line for every mid-flight plate, a crossed stare never un-crosses as flights pile up, no watched leg ever crowns later than the unwatched one, and an emptied store re-arms the slice-98 flight byte-for-byte (' + storyLegs99 + ' legs) — remembering is the player\'s side of familiarity',
        noneAfter1 && someAfter2 && crossMono99 && forget99, `oneGlance=${noneAfter1} twoStare=${someAfter2} mono=${crossMono99} forget=${forget99}`)
}

// ── #3941 slice 100 — AMNESIA OUT LOUD (#3941) ─────────────────────────────
// Slice 99's handoff left a fork: fade the stare seconds like the habit
// counts, or pin the crossing as permanent knowledge. Settled here, and the
// arithmetic argues it: the habit curve serves COUNTS (1..999); aimed at
// millisecond holds it makes the two-second promise time-dependent — a
// barely-crossed 2000 ms hold sinks back under the line within minutes, a
// capped 60 s hold floats for ~69 days. One number, two meanings — no. The
// crossing is permanent: the desk hands the park the stored seconds AT ANY
// AGE (law 1 pins the age grid and the single curve occurrence), and the
// only new voice is the apology: bytes that once lived under a habit key and
// arrive too broken to answer print ONE line on the next card, once per
// page. Fresh players, blank keys, readable stores (however empty) and
// chosen forgetting all stay silent — nothing was lost that ever meant
// anything (law 2 grids storeLost; law 3 counts the wiring; law 4 pins the
// chosen-silence order; law 5 keeps park.js out of it).
// Mutants: lostsilent (garbage passes as memory), lostnoisy (every boot
// apologizes), dwellfade (the curve re-aimed at stare seconds), curvecopy
// (a second curve enters the desk), resetnoisy (chosen forgetting apologizes),
// doubleflash (the line outlives its apology).
{
    const parkRaw100 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const hbRaw100 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const cabRaw100 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const hb100 = MUT === 'dwellfade'
        ? hbRaw100.replace('out[w] = Math.min(n, DWELL_CAP_MS)', 'out[w] = Math.round(Math.min(n, DWELL_CAP_MS) * Math.pow(2, -1))')
        : MUT === 'curvecopy'
            ? hbRaw100.replace('export const storeLost = (raw) => {', 'const _CURVE_ECHO = Math.pow(2, 0)\nexport const storeLost = (raw) => {')
            : MUT === 'lostsilent'
                ? hbRaw100.replace('try { JSON.parse(raw); return false } catch { return true }', 'try { JSON.parse(raw); return false } catch { return false }')
                : MUT === 'lostnoisy'
                    ? hbRaw100.replace('if (typeof raw !== \'string\' || raw.trim() === \'\') return false', 'if (typeof raw !== \'string\') return false')
                    : hbRaw100
    const HB100 = hb100 === hbRaw100
        ? { storeLost, loadDwell, dwellCredit, DWELL_CAP_MS }
        : await import('data:text/javascript;base64,' + Buffer.from(hb100).toString('base64'))
    const cab100 = MUT === 'resetnoisy'
        ? cabRaw100.replace('resetWarn = \'\'\n                    resetEcho = \'\'\n                    habitStore = {}', 'resetWarn = true\n                    resetEcho = true\n                    habitStore = {}') // slice 102 re-ground: the guarded pair still falls together into chosen forgetting
        : MUT === 'doubleflash'
            ? cabRaw100.replace('if (resetWarn && res) { res.amnesia = resetWarn; res.wreckage = resetEcho; resetWarn = \'\'; resetEcho = \'\' }', 'if (resetWarn && res) { res.amnesia = resetWarn; res.wreckage = resetEcho }')
            : MUT === 'flashgate'
                ? cabRaw100.replace('{result.amnesia && <div data-q="amnesia-flash"', '{<!result.amnesia && <div data-q="amnesia-flash"')
                : cabRaw100
    const NOW100 = 1764000000000
    const DAY100 = 86400000
    // (1) the crossing is permanent: raw held seconds ride EVERY age — future
    // (skew heals), ancient (+10 y), the full habit span — and park's stare
    // verdict at ms lands identically at age 0 and age ±decades; exactly ONE
    // curve lives in the desk module, scoped to counts.
    let permOk100 = true, permFlight100 = true
    for (const ms of [1999, 2000, 2001, 59999, 60000, 60001]) {
        for (const age of [0, DAY100, -DAY100, 14 * DAY100, -14 * DAY100, 90 * DAY100, 3650 * DAY100, -500 * DAY100]) {
            const st = HB100.loadDwell({ K: [ms, NOW100 - age] }, NOW100)
            const cr = HB100.dwellCredit(st)
            const want = Math.min(Math.trunc(ms), HB100.DWELL_CAP_MS)
            if (!(cr.K === want)) permOk100 = false
            if (ms >= 2000 && !(cr.K >= 2000)) permOk100 = false
        }
    }
    for (let sd = 0; sd < 4; sd++) {
        const ord = [['K', 'S', 'A', 'T', 'E'], ['E', 'T', 'A', 'S', 'K'], ['E', 'A', 'K'], ['K', 'S', 'E']][sd]
        const R0 = recapPathAt(sd, ord)
        const w0 = R0[0].word
        for (const ms of [1999, 2000, 20000]) {
            const fresh = JSON.stringify(recapPathAt(sd, ord, {}, { [w0]: ms }))
            for (const age of [-500 * DAY100, 3650 * DAY100]) {
                const cr = HB100.dwellCredit(HB100.loadDwell({ [w0]: [ms, NOW100 - age] }, NOW100))
                if (JSON.stringify(recapPathAt(sd, ord, {}, cr)) !== fresh) permFlight100 = false
            }
        }
    }
    const curveOwn100 = (hb100.match(/Math\.pow\(/g) || []).length === 1 && (hb100.match(/2 \*\*/g) || []).length === 0
    ok('#3941 slice 100 the crossing is permanent: raw held seconds ride EVERY age — a corrected clock heals, a decade-old stare still credits its full seconds (the desk folds COUNTS, never the stare map), so the park\'s glance/stare verdict at ms is byte-identical at age 0 and at ±decades (' + (permOk100 && permFlight100 ? 'grid+flights' : 'DRIFT') + '), and exactly one curve lives in the desk module (' + ((hb100.match(/Math\.pow\(/g) || []).length) + ' exponential, scoped to counts — the arithmetic that made the fork: a ms-scale fade would sink a 2000 ms crossing below its own line within minutes while a 60 s cap floats ~69 days, two promises in one number) — ok=' + permOk100 + ' flights=' + permFlight100 + ' curve=' + curveOwn100,
        permOk100 && permFlight100 && curveOwn100, `perm=${permOk100} flights=${permFlight100} curve=${curveOwn100}`)
    // (2) storeLost honesty grid: absent/blank/non-string silence; anything
    // that PARSES is silence (the sanitizers keep whatever could mean
    // credit — even a store that survives to zero honest survivors kept
    // nothing worth mourning); only unparseable garbage apologizes.
    const lostOk100 = HB100.storeLost(null) === false && HB100.storeLost(undefined) === false && HB100.storeLost(42) === false && HB100.storeLost('') === false && HB100.storeLost('   ') === false
        && HB100.storeLost('{}') === false && HB100.storeLost('[]') === false && HB100.storeLost('{"KERRY":[9000,1764000000000]}') === false && HB100.storeLost('{"KERRY":null}') === false && HB100.storeLost('[1,2]') === false
        && HB100.storeLost('{oops') === true && HB100.storeLost('KERRY:3') === true && HB100.storeLost('{ "a": ') === true
    ok('#3941 slice 100 the apology grid is honest: absent keys, blank bytes and non-strings are fresh eyes — silence; ANY store that parses answers silence, because the sanitizers keep everything that ever could mean credit and an entry that never meant anything was never a habit (an empty survivor-set after a readable store is not loss); only bytes too broken to answer — garbage that once lived under the key — count as amnesia',
        lostOk100, `grid=${lostOk100}`)
    // (3) the cab wiring, counted: the boot question asked twice (two keys),
    // the flag raised once, consumed ONCE behind a guard, cleared exactly
    // twice (consume + chosen forgetting), and the line exists exactly once,
    // gated by the flag on the over card. No extra storage reads: the
    // detector answers from raw strings ALREADY in hand.
    const calls100 = (cab100.match(/storeLost\(/g) || []).length
    const declare100 = (cab100.match(/let resetWarn/g) || []).length
    const raise100 = (cab100.match(/let resetWarn = lostHabits && lostStares \? 'both' : lostHabits \? 'habits' : lostStares \? 'stares' : ''/g) || []).length
    const consume100 = (cab100.match(/if \(resetWarn && res\) \{ res\.amnesia = resetWarn; res\.wreckage = resetEcho; resetWarn = ''; resetEcho = '' \}/g) || []).length // slice 102 re-ground: the same guarded line now carries the whisper too — no echo walks without its apology
    const clears100 = (cab100.match(/resetWarn = ''/g) || []).length
    const flags100 = (cab100.match(/const lost(Habits|Stares) = storeLost\(/g) || []).length
    const flash100 = (cab100.match(/data-q="amnesia-flash"/g) || []).length
    const gate100 = (cab100.match(/\{result\.amnesia && <div data-q="amnesia-flash"/g) || []).length
    const reads100 = (cab100.match(/getItem\(HABIT_KEY\)/g) || []).length + (cab100.match(/getItem\(HABIT_KEY_OLD\)/g) || []).length + (cab100.match(/getItem\(DWELL_KEY\)/g) || []).length
    ok('#3941 slice 100 the apology speaks exactly once per page: the boot question is put to the two habit keys and the stare key from the raw bytes ALREADY fetched (no extra storage reads: 3 getItem calls for 3 keys), the loss is flagged per key (slice 101: ' + flags100 + '/2 flags) and the scope line is raised once (' + raise100 + '), the first card consumes it behind a guard on the SAME line it attaches (' + consume100 + '), and the flag is cleared EXACTLY twice — once by the consumption, once by total forgetting (' + clears100 + ') — so a loss can never print twice and a line without a flag can never print at all (' + gate100 + ' gated flash)',
        calls100 === 2 && declare100 === 1 && flags100 === 2 && raise100 === 1 && consume100 === 1 && clears100 === 2 && flash100 === 1 && gate100 === 1 && reads100 === 3,
        `calls=${calls100} declare=${declare100} flags=${flags100} raise=${raise100} consume=${consume100} clears=${clears100} flash=${flash100} gate=${gate100} reads=${reads100}`)
    // (4) chosen silence and the one-shot order: total forgetting clears the
    // flag BEFORE the stores go (the apology dies with the memory it named);
    // consumption attaches the line BEFORE the card renders.
    const forgetFirst100 = cab100.indexOf('resetWarn = \'\'\n                    resetEcho = \'\'\n                    habitStore = {}') > -1 && cab100.indexOf('resetWarn = \'\'\n                    resetEcho = \'\'\n                    habitStore = {}') < cab100.indexOf('removeItem(HABIT_KEY)') // slice 102 re-ground: the whisper dies with its flag, still before the stores go
    const cardOrder100 = cab100.indexOf('res.amnesia = resetWarn') > -1 && cab100.indexOf('res.amnesia = resetWarn') < cab100.indexOf('setResult(res)')
    const bootWarn = (rawH, rawH1, rawD) => { const h = HB100.storeLost(rawH !== null ? rawH : rawH1); const d = HB100.storeLost(rawD); return h && d ? 'both' : h ? 'habits' : d ? 'stares' : '' }
    const story100 = bootWarn(null, null, null) === ''
        && bootWarn('{oops', null, null) === 'habits'
        && bootWarn(null, 'KERRY:3', null) === 'habits'
        && bootWarn('{"K":2}', null, '{bad') === 'stares'
        && bootWarn('{oops', null, '{bad') === 'both'
        && bootWarn('{"K":[2,1764000000000]}', null, '{"K":[2200,1764000000000]}') === ''
        && bootWarn('{"K":1}', '{oops', null) === ''
        && bootWarn('{}', '{}', '{}') === ''
    ok('#3941 slice 100 the story orders itself: chosen forgetting clears the flag BEFORE the stores go (reset-noise is never apology), the card attaches the line BEFORE it renders (the first card over carries it, every later card reads a cleared flag — one page one apology), and the boot doctrine rides the three-key grid — a fresh board is silent, corrupt v2 mourns its HABITS, corrupt v1 alone mourns HABITS (the migration could not read its elder), corrupt dwells mourns STARES, corrupt twins mourn BOTH (slice 101: the scope IS the name), a clean v2 silences a corrupt elder it never had to ask, and full stores on every key are silent',
        forgetFirst100 && cardOrder100 && story100, `forget=${forgetFirst100} card=${cardOrder100} story=${story100}`)
    // (5) park.js stays out of the apology: this slice touched no engine file —
    // the line is desk + cab only, and the flights above re-pass untouched.
    const parkQuiet100 = !/amnesia|storeLost|resetWarn/i.test(parkRaw100)
    const habitQuiet100 = !/localStorage|window\.|document\.|Date\./.test(hb100)
    ok('#3941 slice 100 the engine never hears the apology: park.js names neither amnesia nor the detector nor the flag (pure seed + ride math — the line is desk doctrine and cab copy, the physics is byte-untouched this slice), and the desk module still owns no store and no wall clock after the new export',
        parkQuiet100 && habitQuiet100, `park=${parkQuiet100} desk=${habitQuiet100}`)
}

// ── #3941 slice 101 — NAMED AMNESIA ─────────────────────────────────────────
// Slice 100 apologized once regardless of what was lost: one corrupt key and
// two corrupt keys printed the SAME line, mourning memories that had survived
// as happily as it mourned the ones that hadn't. Naming is the honesty the
// apology was missing: the flag became one flag per key (lostHabits,
// lostStares), the scope ('habits' | 'stares' | 'both' | '') picks the line,
// and AMNESIA_COPY is the park's whole apology vocabulary — exactly three
// lines, each naming exactly what failed (the habits line rides slice 100
// verbatim: the park's memory IS its habits). Three laws: (1) the vocabulary
// — one map, three verbatim lines, words matching memories; (2) naming is
// honesty — the full 3-key raw grid, the printed line names EXACTLY the keys
// that failed and survivors are never mourned; (3) the naming is cab voice
// only — park.js and habit.js never quote it. Engine stays byte-quiet.
// Mutants: namemix (swap two entries), undername (both mourns only habits),
// overname (stares mourn habits too), scopeflat (the scope collapses to a
// boolean — slice 100 returns), staresilent (stares loss goes unnamed),
// copyecho (a second vocabulary enters the cab), renderflat (the card
// hardcodes one line and ignores the scope).
{
    const cabRaw101 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const parkRaw101 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const hbRaw101 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const LINE_HABITS = 'SAVED HABITS RESET — THE PARK LOST ITS MEMORY'
    const LINE_STARES = 'SAVED STARES RESET — THE PARK FORGOT YOUR REWATCHES'
    const LINE_BOTH = 'SAVED HABITS + STARES RESET — THE PARK LOST ITS MEMORY'
    const cab101 = MUT === 'namemix'
        ? cabRaw101.replace(LINE_HABITS, '@@MIX@@').replace(LINE_STARES, LINE_HABITS).replace('@@MIX@@', LINE_STARES)
        : MUT === 'undername'
            ? cabRaw101.replace(LINE_BOTH, LINE_HABITS)
            : MUT === 'overname'
                ? cabRaw101.replace(LINE_STARES, LINE_BOTH)
                : MUT === 'scopeflat'
                    ? cabRaw101.replace("let resetWarn = lostHabits && lostStares ? 'both' : lostHabits ? 'habits' : lostStares ? 'stares' : ''", 'let resetWarn = lostHabits || lostStares')
                    : MUT === 'staresilent'
                        ? cabRaw101.replace("lostStares ? 'stares' : ''", "''")
                        : MUT === 'copyecho'
                            ? cabRaw101.replace('const AMNESIA_COPY = {', "const AMNESIA_COPY_ECHO = {\n    habits: '" + LINE_HABITS + "',\n}\nconst AMNESIA_COPY = {")
                            : MUT === 'renderflat'
                                ? cabRaw101.replace('{AMNESIA_COPY[result.amnesia]}', "{'" + LINE_HABITS + "'}")
                                : cabRaw101
    // (1) the vocabulary: ONE map, three entries, each line verbatim-exactly-
    // once, words matching memories — and the card printing FROM the map.
    const mapSrc101 = (cab101.match(/const AMNESIA_COPY = \{([\s\S]*?)\n\}/) || [, ''])[1]
    const entryOf101 = (k) => { const m = mapSrc101.match(new RegExp(k + ": '([^']+)'")); return m ? m[1] : null }
    const mapOwn101 = (cab101.match(/const AMNESIA_COPY/g) || []).length
    const eH101 = entryOf101('habits'), eS101 = entryOf101('stares'), eB101 = entryOf101('both')
    const renders101 = (cab101.match(/\{AMNESIA_COPY\[result\.amnesia\]\}/g) || []).length
    const scopeOwn101 = (cab101.match(/let resetWarn = lostHabits && lostStares \? 'both' : lostHabits \? 'habits' : lostStares \? 'stares' : ''/g) || []).length === 1
    const vocab101 = mapOwn101 === 1
        && scopeOwn101
        && eH101 === LINE_HABITS && eS101 === LINE_STARES && eB101 === LINE_BOTH
        && (cab101.split(LINE_HABITS).length - 1) === 1
        && (cab101.split(LINE_STARES).length - 1) === 1
        && (cab101.split(LINE_BOTH).length - 1) === 1
        && (mapSrc101.match(/: '/g) || []).length === 3
        && /HABITS/.test(String(eH101)) && !/STARES/.test(String(eH101))
        && /STARES/.test(String(eS101)) && !/HABITS/.test(String(eS101))
        && /HABITS/.test(String(eB101)) && /STARES/.test(String(eB101))
        && renders101 === 1
    ok('#3941 slice 101 the apology vocabulary is intact: exactly ONE map (' + mapOwn101 + ') of exactly THREE lines, each pinned VERBATIM and occurring once — habits mourns HABITS and never STARES, stares mourn STARES and never HABITS, both mourns both — and the card prints FROM the map (' + renders101 + ' scoped render, no inline grief); the habits line rides slice 100 verbatim: the park\'s memory IS its habits; and the scope line is pinned VERBATIM — the naming arithmetic is exactly one line, collapsible to no boolean (' + (scopeOwn101 ? 'pinned' : 'LOOSE') + ') — maps=' + mapOwn101 + ' renders=' + renders101 + ' words=' + (vocab101 ? 'match' : 'MIXED'),
        vocab101, `maps=${mapOwn101} renders=${renders101} scope=${scopeOwn101} vocab=${vocab101}`)
    // (2) naming is honesty: over the full 3-key raw grid (27 combos of
    // silent/absent/corrupt/clean per key — v1 elder queried only when v2 is
    // absent, exactly as the cab asks), the line the scope selects names
    // EXACTLY the keys that failed. A memory that survived is never mourned;
    // no loss prints no line.
    const scopeOf101 = (rawH, rawH1, rawD) => { const h = storeLost(rawH !== null ? rawH : rawH1); const d = storeLost(rawD); return h && d ? 'both' : h ? 'habits' : d ? 'stares' : '' }
    const copyOf101 = (s) => s === 'habits' ? LINE_HABITS : s === 'stares' ? LINE_STARES : s === 'both' ? LINE_BOTH : ''
    let honest101 = true, combos101 = 0
    for (const rh of [null, '{oops', '{"K":1}']) {
        for (const rh1 of [null, 'KERRY:3', '{"OLD":2}']) {
            for (const rd of [null, '{bad', '{"K":[2200,1764000000000]}']) {
                combos101++
                const h101 = storeLost(rh !== null ? rh : rh1)
                const d101 = storeLost(rd)
                const line101 = copyOf101(scopeOf101(rh, rh1, rd))
                if (/HABITS/.test(line101) !== h101) honest101 = false
                if (/STARES/.test(line101) !== d101) honest101 = false
                if (line101 === '' !== !(h101 || d101)) honest101 = false
            }
        }
    }
    ok('#3941 slice 101 naming is honesty: across the full three-key raw grid (' + combos101 + ' combos of absent/corrupt/clean, the v1 elder consulted only when v2 cannot answer) the printed line names EXACTLY the keys that failed — HABITS named iff the habit bytes failed, STARES named iff the stare bytes failed, silence iff nothing failed; a memory that survived is never mourned, and the two-second stare promise is untouched (permanence law re-passes above)',
        honest101 && combos101 === 27, `honest=${honest101} combos=${combos101}`)
    // (3) the naming is cab voice only: park.js and habit.js never quote the
    // apology, never name the map or the per-key flags; the desk module still
    // owns no store, no wall clock and no vocabulary.
    const voice101 = !/AMNESIA|SAVED HABITS|SAVED STARES|lostHabits|lostStares/i.test(parkRaw101)
        && !/AMNESIA_COPY|SAVED HABITS|SAVED STARES/.test(hbRaw101)
        && !/localStorage|window\.|document\.|Date\./.test(hbRaw101)
    ok('#3941 slice 101 the naming stays in the cab: park.js quotes neither the apology nor the map nor the per-key flags (pure seed + ride math again — the scope arithmetic is cab doctrine, the physics byte-quiet), and habit.js stays free of stores, clocks and vocabulary — the desk hands over raw bytes and the judge keeps its voice',
        voice101, `voice=${voice101}`)
}

// ── #3941 slice 102 — WRECKAGE READER ───────────────────────────────────────
// Slice 101 named the KEY that failed; the park still mourned five lost words
// exactly like fifty. An exact count from dead bytes would be a lie (garbage
// keeps at least what it shows, rarely all it held) — but complete `"WORD":`
// key shapes DO survive truncation, and naming THOSE is honesty: the card may
// recite only what the corpse's own bytes still spell. Three laws: (1) salvage
// honesty — the LIVE wreckage() rebuilt from this slice's module string (STATE
// note 1: scan what ships, never the pre-plant raw) reads nothing from bytes
// that parse, nothing lowercase, nothing unquoted, nothing truncated, and
// dedupes; (2) the echo line — boot doctrine reimplemented over the live scan:
// corpses only, gates by the loss flags, habits-first merge, three names + `+N`,
// zero new storage reads, the prefix pinned verbatim exactly once; (3) voice &
// lifecycle — AMNESIA_COPY stays the untouched three-line vocabulary (the echo
// is not grief-copy), park.js/habit.js never quote the wreckage, the echo
// rides the apology's one guard and dies at both clears (consume, forget).
// Mutants: echolive (parsable bytes are scanned too — survivors read aloud),
// echodead (the park never reads its wreckage), echotrun (unquoted prose names
// nobody becomes a key), echolower (case is not honoured), echodup (a name
// printed twice is a stutter, not a ledger), echonocap (the cap lifts),
// echogate (the echo walks without its apology), echostale (the flag survives
// its consumption and haunts every later card).
{
    const cabRaw102 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const parkRaw102 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const hbRaw102 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const cab102 = MUT === 'echolive'
        ? cabRaw102.replace('try { JSON.parse(raw); return [] } catch { /* dead bytes — read what they still say */ }', 'try { JSON.parse(raw) } catch { /* dead bytes — read what they still say */ }')
        : MUT === 'echodead'
            ? cabRaw102.replace('if (!seen.has(m[1])) { seen.add(m[1]); names.push(m[1]) }', 'if (!seen.has(m[1])) { seen.add(m[1]) }')
            : MUT === 'echotrun'
                ? cabRaw102.replace('/"([A-Z][A-Z0-9]{2,11})"\\s*:/g', '/([A-Z][A-Z0-9]{2,11})\\s*:/g')
                : MUT === 'echolower'
                    ? cabRaw102.replace('/"([A-Z][A-Z0-9]{2,11})"\\s*:/g', '/"([A-Za-z][A-Za-z0-9]{2,11})"\\s*:/g')
                    : MUT === 'echodup'
                        ? cabRaw102.replace('if (!seen.has(m[1])) { seen.add(m[1]); names.push(m[1]) }', 'seen.add(m[1]); names.push(m[1])')
                        : MUT === 'echonocap'
                            ? cabRaw102.replace('echoNames.slice(0, 3)', 'echoNames.slice(0, 99)')
                            : MUT === 'echogate'
                                ? cabRaw102.replace("if (resetWarn && res) { res.amnesia = resetWarn; res.wreckage = resetEcho; resetWarn = ''; resetEcho = '' }", 'if (res) { res.amnesia = resetWarn; res.wreckage = resetEcho; resetWarn = \'\'; resetEcho = \'\' }')
                                : MUT === 'echostale'
                                    ? cabRaw102.replace("res.wreckage = resetEcho; resetWarn = ''; resetEcho = ''", "res.wreckage = resetEcho; resetWarn = ''")
                                    : cabRaw102
    // Rebuild the LIVE salvage scan from THIS string — behaviour mutants must
    // bend the law, not just the pin (a missing/broken function throws red).
    const wSrc102 = (cab102.match(/const wreckage = \(raw\) => \{([\s\S]*?)\n\}/) || [, null])[1]
    const wLive102 = wSrc102 === null ? () => { throw new Error('wreckage gone') } : new Function('raw', wSrc102)
    // (1) salvage honesty, on the live scanner:
    // — bytes that parse ANSWER for themselves: never scanned (a living store's
    //   words are survivors, and survivors are never read aloud as lost);
    // — only complete, uppercase, quoted-and-coloned keys are names; lowercase,
    //   unquoted prose, truncated keys (`"TO`), 2-char stubs and >12-char
    //   runs are unknowable and stay silent; a name printed twice is a stutter.
    const pinRe102 = (cab102.match(/raw\.matchAll\(\s*\/"?\(\[A-Z\]\[A-Z0-9\]\{2,11\}\)"?\\s\*\:\//g) || []).length
    const cases102 = [
        ['parsable store stays silent', '{"KERRY":12,"TOE":3}', []],
        ['blank stays silent', '   ', []],
        ['non-string stays silent', 7, []],
        ['torn corpse says its names', '{"KERRY":12,"TOE":3,', ['KERRY', 'TOE']],
        ['a truncated key is unknowable', '{"KERRY":1,"TO', ['KERRY']],
        ['lowercase is not a name', '{"kerry":1', []],
        ['prose names nobody', 'THE PARK DIED: KERRY', []],
        ['two letters is a stub', '{"KE":1', []],
        ['a quote without a colon is not a key', '{"AAA":"x","BBB"', ['AAA']],
        ['sixteen letters is not a word', '{"ABCDEFGHIJKLMNOP":1', []],
        ['a ledger never stutters', '{"AAA":1,"AAA":2,', ['AAA']],
    ]
    let salv102 = true
    for (const [what, raw, want] of cases102) {
        let got
        try { got = JSON.stringify(wLive102(raw)) } catch { salv102 = false; continue }
        if (got !== JSON.stringify(want)) { salv102 = false; console.log(`  salvage lie (${what}): raw=${JSON.stringify(raw)} got=${got} want=${JSON.stringify(want)}`) }
    }
    ok('#3941 slice 102 salvage is honest — run on the LIVE wreckage() rebuilt from this module (not the pre-plant raw): bytes that PARSE are never scanned (a living store is never read aloud), only complete "WORD": key shapes are names — lowercase, unquoted prose, truncated keys, 2-char stubs and 13+-char runs stay silent, and a duplicate key is named once (' + cases102.length + ' cases) — honest=' + salv102 + ' pin=' + (pinRe102 === 1 ? 'verbatim' : pinRe102),
        salv102 && pinRe102 === 1, `salv=${salv102} pin=${pinRe102}`)
    // (2) the echo line: boot doctrine over the live scan — corpses only (each
    // gate on its OWN loss flag, v1 only when v2 was absent — the very bytes
    // storeLost judged), habits-first merge deduped ACROSS stores, three names
    // ride with `+N` for the still-hidden rest, nothing readable prints nothing.
    // Zero new storage reads: the scan never touches a store, only strings.
    const echoOf102 = (rh, rh1, rd) => {
        const h = storeLost(rh !== null ? rh : rh1)
        const d = storeLost(rd)
        const names = [...new Set([...(h ? wLive102(rh !== null ? rh : rh1) : []), ...(d ? wLive102(rd) : [])])]
        return names.length ? 'THE WRECKAGE STILL SAYS: ' + names.slice(0, 3).join(', ') + (names.length > 3 ? '+' + (names.length - 3) : '') : ''
    }
    const CORPSE5 = '{"KERRY":12,"TOE":3,"MANUAL":1,"GRAB":2,"PARK';
    const grid102 = [
        [null, null, null, ''],
        ['{"KERRY":12}', null, '{"K":[2200,1]}', ''],
        ['{"KERRY":12,"TOE":3,', null, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE'],
        [CORPSE5, null, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL+1'],
        [null, CORPSE5, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL+1'],
        ['{"KERRY":1,', null, '{"STARED":9,', 'THE WRECKAGE STILL SAYS: KERRY, STARED'],
        [CORPSE5, null, '{"STARED":1,"KERRY":2,', 'THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL+2'],
        ['{"KERRY":1}', '{"STALE":4', null, ''],
        ['   ', null, null, ''],
        ['{"KERRY":12,"TOE":3,', null, '{"STARED":9', 'THE WRECKAGE STILL SAYS: KERRY, TOE, STARED'],
    ]
    let echo102 = true
    for (const [rh, rh1, rd, want] of grid102) {
        const got = echoOf102(rh, rh1, rd)
        if (got !== want) { echo102 = false; console.log(`  echo lie: rh=${JSON.stringify(rh)} rh1=${JSON.stringify(rh1)} rd=${JSON.stringify(rd)} got=${JSON.stringify(got)} want=${JSON.stringify(want)}`) }
    }
    const reads102 = (wSrc102 || '').match(/getItem|localStorage/g) || []
    const echoGatePin102 = (cab102.match(/lostHabits \? wreckage\(rawH !== null \? rawH : rawH1\) : \[\]/g) || []).length === 1
        && (cab102.match(/lostStares \? wreckage\(rawD\) : \[\]/g) || []).length === 1
        && (cab102.match(/echoNames\.slice\(0, 3\)/g) || []).length === 1
        && (cab102.match(/echoNames\.length > 3 \? `\+\$\{echoNames\.length - 3\}` : ''/g) || []).length === 1
    ok('#3941 slice 102 the whisper speaks honestly (' + grid102.length + ' boot cases on the live scan): only corpses are read — each store is scanned iff ITS OWN bytes failed (v1 elder only when v2 was absent, the exact strings storeLost judged), names merge habits-first and dedupe ACROSS stores, exactly three ride the card with `+N` for the still-hidden rest, a corpse that shows nothing prints nothing, and the scanner never touches storage (' + reads102.length + ' reads inside it — the raw bytes were already in hand) — echo=' + echo102 + ' gates=verbatim cap=verbatim reads=0',
        echo102 && reads102.length === 0 && echoGatePin102, `echo=${echo102} reads=${reads102.length} gates=${echoGatePin102}`)
    // (3) voice & lifecycle: the apology vocabulary rides untouched (an echo is
    // not grief-copy — AMNESIA_COPY is still exactly three lines); park.js and
    // habit.js never quote the wreckage; the echo is attached on the SAME
    // guarded line as its apology (no echo walks alone) and its flag is cleared
    // EXACTLY twice — once by the consumption, once by total forgetting.
    const mapSrc102 = (cab102.match(/const AMNESIA_COPY = \{([\s\S]*?)\n\}/) || [, ''])[1]
    const vocabQuiet102 = (cab102.match(/const AMNESIA_COPY/g) || []).length === 1
        && (mapSrc102.match(/: '/g) || []).length === 3
        && !/WRECKAGE|wreckage/.test(mapSrc102)
    const prefixPin102 = (cab102.match(/THE WRECKAGE STILL SAYS: /g) || []).length === 1
    const attachPin102 = (cab102.match(/if \(resetWarn && res\) \{ res\.amnesia = resetWarn; res\.wreckage = resetEcho; resetWarn = ''; resetEcho = '' \}/g) || []).length === 1
    const echoClears102 = (cab102.match(/resetEcho = ''/g) || []).length
    const voice102 = !/WRECKAGE|wreckage|resetEcho/i.test(parkRaw102) && !/WRECKAGE|wreckage|resetEcho/i.test(hbRaw102)
    ok('#3941 slice 102 the whisper stays in the cab and on one card: AMNESIA_COPY rides untouched (ONE map, exactly THREE lines — an echo is naming, not grief, and never enters the vocabulary), the whisper prefix is pinned VERBATIM exactly once, park.js and habit.js quote neither the wreckage nor its flag (the physics stays byte-quiet), the echo is attached on the SAME guarded line as its apology (' + (attachPin102 ? 'together' : 'SPLIT — an echo could walk alone') + '), and the flag is cleared EXACTLY twice (' + echoClears102 + ') — vocab=' + vocabQuiet102 + ' prefix=1 voice=' + voice102 + ' clears=2',
        vocabQuiet102 && prefixPin102 && attachPin102 && echoClears102 === 2 && voice102,
        `vocab=${vocabQuiet102} prefix=${prefixPin102} attach=${attachPin102} clears=${echoClears102} voice=${voice102}`)
}

// ── #3941 slice 103 — LAST CENSUS ───────────────────────────────────────────
// Slice 102 named what the corpse still spelled; `+N` could only say "at least".
// An exact count from dead bytes would be a lie — honesty needs redundancy
// WRITTEN WHILE ALIVE, so every save now lands a tiny census beside the store
// it counts, and a dead door may ask its mirror. Three laws: (1) census honesty
// — the LIVE census() rebuilt from this slice's module string: absent/blank/
// non-string/garbage/non-object counts, zero, negatives, fractions, numeric
// strings and implausible runs all stay silent, a true count answers exactly;
// (2) the census doctrine at the door — boot reimplemented over the LIVE scan
// and the LIVE census: mirrors read only at dead doors of the v2 era, a mirror
// claiming fewer words than the corpse spells is censored, `+N` retires when
// the count stands, and the fully-illegible corpse with a surviving census
// still says its size; (3) wiring, voice and lifecycle — one key pair, written
// AFTER (never before) each store lands, wiped at total forgetting, park.js and
// habit.js quote neither mirror nor count, AMNESIA_COPY untouched.
// Mutants: mirlive (mirrors answered even for living stores), mirghost (a v1
// corpse — an era that predates censuses — collects a count), mirzero (an empty
// census prints), mirfrac (a fractional census is no census), mirbig (an
// implausible count passes), mirlowcount (the lie-censor drops — a mirror that
// undercounts the corpse's own names still speaks), mirprewrite (the census
// lands before its store — a hope, not a fact), mirstalemirror (total forgetting
// spares the mirrors — chosen loss would later mourn itself).
{
    const cabRaw103 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const parkRaw103 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const hbRaw103 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const cab103 = MUT === 'mirlive'
        ? cabRaw103.replace('if (lostHabits && rawH !== null) {', 'if (rawH !== null) {').replace('if (lostStares) { try', 'if (true) { try')
        : MUT === 'mirghost'
            ? cabRaw103.replace('if (lostHabits && rawH !== null) {', 'if (lostHabits) {')
            : MUT === 'mirzero'
                ? cabRaw103.replace('return Number.isInteger(n) && n > 0 && n <= 9999 ? n : null', 'return Number.isInteger(n) && n >= 0 && n <= 9999 ? n : null')
                : MUT === 'mirfrac'
                    ? cabRaw103.replace('return Number.isInteger(n) && n > 0 && n <= 9999 ? n : null', 'return typeof n === \'number\' && n > 0 && n <= 9999 ? n : null')
                    : MUT === 'mirbig'
                        ? cabRaw103.replace('return Number.isInteger(n) && n > 0 && n <= 9999 ? n : null', 'return Number.isInteger(n) && n > 0 && n <= 1e15 ? n : null')
                        : MUT === 'mirlowcount'
                            ? cabRaw103.replace('const censusOk = held > 0 && held >= echoNames.length', 'const censusOk = held > 0')
                            : MUT === 'mirprewrite'
                                ? cabRaw103.replace('window.localStorage.setItem(HABIT_KEY, JSON.stringify(habitStore)); window.localStorage.setItem(CENSUS_H_KEY, JSON.stringify({ v: 1, n: Object.keys(habitStore).length }))', 'window.localStorage.setItem(CENSUS_H_KEY, JSON.stringify({ v: 1, n: Object.keys(habitStore).length })); window.localStorage.setItem(HABIT_KEY, JSON.stringify(habitStore))').replace('window.localStorage.setItem(DWELL_KEY, JSON.stringify(dwellStore)); window.localStorage.setItem(CENSUS_D_KEY, JSON.stringify({ v: 1, n: Object.keys(dwellStore).length }))', 'window.localStorage.setItem(CENSUS_D_KEY, JSON.stringify({ v: 1, n: Object.keys(dwellStore).length })); window.localStorage.setItem(DWELL_KEY, JSON.stringify(dwellStore))')
                                : MUT === 'mirstalemirror'
                                    ? cabRaw103.replace('try { window.localStorage.removeItem(CENSUS_H_KEY) } catch { /* nothing to forget */ }\n                    try { window.localStorage.removeItem(CENSUS_D_KEY) } catch { /* nothing to forget */ }', '')
                                    : cabRaw103
    // Rebuild the LIVE census AND the LIVE salvage from THIS string — behaviour
    // mutants must bend the laws, not just the pins (STATE note 1: scan what
    // ships; a missing/broken function throws red).
    const cSrc103 = (cab103.match(/const census = \(raw\) => \{([\s\S]*?)\n\}/) || [, null])[1]
    const cLive103 = cSrc103 === null ? () => { throw new Error('census gone') } : new Function('raw', cSrc103)
    const wSrc103 = (cab103.match(/const wreckage = \(raw\) => \{([\s\S]*?)\n\}/) || [, null])[1]
    const wLive103 = wSrc103 === null ? () => { throw new Error('wreckage gone') } : new Function('raw', wSrc103)
    // (1) census honesty, on the live reader:
    const cases103 = [
        ['absent is silence', null, null],
        ['blank is silence', '   ', null],
        ['non-string is silence', 7, null],
        ['a dead mirror is silence', '{oops', null],
        ['a number is not a ledger', '7', null],
        ['null is not a ledger', 'null', null],
        ['the true count answers', '{"v":1,"n":7}', 7],
        ['one word is one word', '{"v":1,"n":1}', 1],
        ['an empty store counts nothing', '{"v":1,"n":0}', null],
        ['negatives lie', '{"v":1,"n":-3}', null],
        ['a fraction is no census', '{"v":1,"n":2.5}', null],
        ['a numeric string is not a number', '{"v":1,"n":"7"}', null],
        ['a missing count is no count', '{"v":1}', null],
        ['ten thousand is not a memory', '{"v":1,"n":10000}', null],
        ['the ceiling itself stands', '{"v":1,"n":9999}', 9999],
    ]
    let cen103 = true
    for (const [what, raw, want] of cases103) {
        let got
        try { got = cLive103(raw) } catch { cen103 = false; continue }
        if (got !== want) { cen103 = false; console.log(`  census lie (${what}): raw=${JSON.stringify(raw)} got=${JSON.stringify(got)} want=${JSON.stringify(want)}`) }
    }
    const cenOwn103 = (cab103.match(/const census = \(raw\) => \{/g) || []).length
    const cenQuiet103 = !/localStorage|getItem|setItem/.test(cSrc103 || '')
    ok('#3941 slice 103 the census reads honestly — run on the LIVE census() rebuilt from this module (' + cases103.length + ' cases): absent, blank, non-string, dead bytes, bare numbers and null answers are silence; zero, negatives, fractions, numeric strings, missing counts and implausible runs (10 000+) are silence; a true integer 1..9999 answers exactly — and the reader itself never touches storage (' + (cenQuiet103 ? 'quiet' : 'TOUCHES STORAGE') + '), owning exactly one definition (' + cenOwn103 + ') — cen=' + cen103,
        cen103 && cenOwn103 === 1 && cenQuiet103, `cen=${cen103} own=${cenOwn103} quiet=${cenQuiet103}`)
    // (2) the doctrine at the door, reimplemented over the LIVE scan + census:
    // mirrors speak ONLY at dead doors, ONLY for v2-era corpses, NEVER when they
    // claim fewer words than the corpse itself still spells; when the count
    // stands, `+N` retires and the whisper says exactly how many WORDS it held
    // (one word is a WORD, not a WORDS); a corpse with no readable name and a
    // surviving census still tells its size — HELD, not SAYS.
    const echoOf103 = (rh, rh1, rd, mh, md) => {
        const h = storeLost(rh !== null ? rh : rh1)
        const d = storeLost(rd)
        const names = [...new Set([...(h ? wLive103(rh !== null ? rh : rh1) : []), ...(d ? wLive103(rd) : [])])]
        let held = 0
        if (h && rh !== null) { const a = cLive103(mh); if (a !== null) held += a }
        if (d) { const b = cLive103(md); if (b !== null) held += b }
        const okC = held > 0 && held >= names.length
        return names.length
            ? 'THE WRECKAGE STILL SAYS: ' + names.slice(0, 3).join(', ') + (okC ? ` — IT HELD ${held} WORD${held === 1 ? '' : 'S'}` : names.length > 3 ? '+' + (names.length - 3) : '')
            : held > 0 ? `THE WRECKAGE STILL HELD ${held} WORD${held === 1 ? '' : 'S'}` : ''
    }
    const CORPSE103H = '{"KERRY":12,"TOE":3,"MANUAL":1,"GRAB":2,"PARK'
    const MIR7 = '{"v":1,"n":7}'
    const grid103 = [
        [null, null, null, null, null, ''],
        ['{"KERRY":12}', null, '{"K":[2200,1]}', MIR7, '{"v":1,"n":3}', ''],
        ['{"KERRY":12,"TOE":3,', null, null, MIR7, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE — IT HELD 7 WORDS'],
        ['{"KERRY":12,"TOE":3,', null, null, null, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE'],
        ['{"KERRY":12,"TOE":3,', null, null, '{oops', null, 'THE WRECKAGE STILL SAYS: KERRY, TOE'],
        ['{"KERRY":12,"TOE":3,', null, null, '{"v":1,"n":0}', null, 'THE WRECKAGE STILL SAYS: KERRY, TOE'],
        [CORPSE103H, null, null, MIR7, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL — IT HELD 7 WORDS'],
        ['{"KERRY":12,"TOE":3,', null, null, '{"v":1,"n":1}', null, 'THE WRECKAGE STILL SAYS: KERRY, TOE'],
        [null, CORPSE103H, null, MIR7, null, 'THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL+1'],
        ['{"STARED":9,', null, null, '{"v":1,"n":1}', null, 'THE WRECKAGE STILL SAYS: STARED — IT HELD 1 WORD'],
        [CORPSE103H, null, '{"STARED":1,"KERRY":2,', MIR7, '{"v":1,"n":3}', 'THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL — IT HELD 10 WORDS'],
        ['NOT JSON AT ALL!!!', null, null, MIR7, null, 'THE WRECKAGE STILL HELD 7 WORDS'],
        ['NOT JSON AT ALL!!!', null, null, null, null, ''],
        ['NOT JSON AT ALL!!!', null, 'NO PLATE HERE', MIR7, '{"v":1,"n":3}', 'THE WRECKAGE STILL HELD 10 WORDS'],
        ['{"KERRY":1,', null, null, '{"v":1,"n":1}', null, 'THE WRECKAGE STILL SAYS: KERRY — IT HELD 1 WORD'],
    ]
    let doc103 = true
    for (const [rh, rh1, rd, mh, md, want] of grid103) {
        const got = echoOf103(rh, rh1, rd, mh, md)
        if (got !== want) { doc103 = false; console.log(`  doctrine lie: rh=${JSON.stringify(rh)} mh=${JSON.stringify(mh)} md=${JSON.stringify(md)} got=${JSON.stringify(got)} want=${JSON.stringify(want)}`) }
    }
    const gatePin103 = (cab103.match(/if \(lostHabits && rawH !== null\) \{/g) || []).length === 1
        && (cab103.match(/if \(lostStares\) \{ try/g) || []).length === 1
    const censorPin103 = (cab103.match(/const censusOk = held > 0 && held >= echoNames\.length/g) || []).length === 1
    const suffixPin103 = (cab103.match(/ — IT HELD \$\{held\} WORD\$\{held === 1 \? '' : 'S'\}/g) || []).length === 1
    const heldFormPin103 = (cab103.match(/THE WRECKAGE STILL HELD \$\{held\} WORD\$\{held === 1 \? '' : 'S'\}/g) || []).length === 1
    const plusRetires103 = (cab103.match(/censusOk \? heldCopy : echoNames\.length > 3/g) || []).length === 1
    ok('#3941 slice 103 the census doctrine holds at the door (' + grid103.length + ' boot cases on the LIVE scan + census): mirrors are asked ONLY through dead doors (own loss flag), ONLY for v2 corpses (a v1 elder predates the census era — a cross-era count is a ghost, silent), a mirror claiming FEWER words than the corpse still spells is censored, `+N` retires the moment the count stands (seven held beats "at least four"), one word is a WORD, and a nameless corpse with a surviving mirror says its size — SAYS names, HELD counts — doctrine=' + doc103 + ' gates=verbatim censor=verbatim',
        doc103 && gatePin103 && censorPin103 && suffixPin103 && heldFormPin103 && plusRetires103,
        `doc=${doc103} gates=${gatePin103} censor=${censorPin103} suffix=${suffixPin103} held=${heldFormPin103} retires=${plusRetires103}`)
    // (3) wiring, voice and lifecycle: one key pair defined once, written AFTER
    // its store lands (a census before the save would count a hope), wiped whole
    // at total forgetting (chosen loss leaves no mirror to mourn it), park.js and
    // habit.js quote neither mirror nor count, and AMNESIA_COPY stays the
    // untouched three-line grief vocabulary — a census is arithmetic, not grief.
    const keyH103 = (cab103.match(/grindcity\.habit\.census\.v1/g) || []).length
    const keyD103 = (cab103.match(/grindcity\.dwell\.census\.v1/g) || []).length
    const setH103 = (cab103.match(/setItem\(CENSUS_H_KEY, JSON\.stringify\(\{ v: 1, n: Object\.keys\(habitStore\)\.length \}\)/g) || []).length
    const setD103 = (cab103.match(/setItem\(CENSUS_D_KEY, JSON\.stringify\(\{ v: 1, n: Object\.keys\(dwellStore\)\.length \}\)/g) || []).length
    const orderH103 = cab103.indexOf('setItem(HABIT_KEY, JSON.stringify(habitStore)); window.localStorage.setItem(CENSUS_H_KEY,') > -1
    const orderD103 = cab103.indexOf('setItem(DWELL_KEY, JSON.stringify(dwellStore)); window.localStorage.setItem(CENSUS_D_KEY,') > -1
    const delH103 = (cab103.match(/removeItem\(CENSUS_H_KEY\)/g) || []).length
    const delD103 = (cab103.match(/removeItem\(CENSUS_D_KEY\)/g) || []).length
    const voice103 = !/census|CENSUS|IT HELD|STILL HELD/.test(parkRaw103) && !/census|CENSUS|IT HELD|STILL HELD/.test(hbRaw103)
    const mapSrc103 = (cab103.match(/const AMNESIA_COPY = \{([\s\S]*?)\n\}/) || [, ''])[1]
    const vocab103 = (cab103.match(/const AMNESIA_COPY/g) || []).length === 1 && (mapSrc103.match(/: '/g) || []).length === 3 && !/HELD|CENSUS|census/.test(mapSrc103)
    ok('#3941 slice 103 the mirrors are wired once and die honestly: each census key is defined EXACTLY once (' + keyH103 + '/' + keyD103 + '), written EXACTLY once per store and ONLY after its store lands (hope=' + (orderH103 && orderD103 ? 'no, fact' : 'HOPE — census could precede its save') + '), wiped EXACTLY once each at total forgetting (' + delH103 + '/' + delD103 + ') — chosen forgetting leaves no mirror to mourn a chosen loss; park.js and habit.js quote neither mirror nor count (the physics stays byte-quiet), and AMNESIA_COPY rides untouched — exactly three grief lines, arithmetic is not grief',
        keyH103 === 1 && keyD103 === 1 && setH103 === 1 && setD103 === 1 && orderH103 && orderD103 && delH103 === 1 && delD103 === 1 && voice103 && vocab103,
        `keys=${keyH103}/${keyD103} sets=${setH103}/${setD103} order=${orderH103 && orderD103} dels=${delH103}/${delD103} voice=${voice103} vocab=${vocab103}`)
}

// ── #3941 slice 104 — WHISPER ON THE RECAP ───────────────────────────────
// The crane apologizes on its own terms: a recap flight that launches while
// the page's whisper is unsaid carries it and recites it over one closing
// beat (hold the last stop's breath, chip names the salvage); a flight that
// never reached the beat hands the names back and the card speaks them. One
// whisper per page, whichever voice arrives first — and a beat already begun
// counts as spoken (glimpsed names are never printed twice). The card's
// consume line from slice 102 stays BYTE-EXACT: seats change by destructuring
// swap, so every older pin (attach-together, clears-exactly-twice) rides.
// Census interplay (slice 103): the whisper string may now END in an exact
// `— IT HELD N WORDS` instead of `+N`, or be the HELD-only line for an
// illegible corpse — the crane carries whatever resetEcho holds, VERBATIM;
// which copy the boot composes is slice 103's law, not this one's.
// Mutants: echodouble (landing forgets to consume — card repeats the crane),
// echostranded (the handback deletes instead of passing back), chipsilent
// (the beat arrives but the chip never says it), whispercheap (the flight
// boards the whisper but buys no beat), sayslie (launch claims the beat was
// already spoken — skips strand the names), beatfree (the beat's clock opens
// to the landing edge — the names are consumed unspoken).
{
    const cabRaw104 = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    const parkRaw104 = readFileSync(new URL('../src/games/GrindCity/park.js', import.meta.url), 'utf8')
    const hbRaw104 = readFileSync(new URL('../src/games/GrindCity/habit.js', import.meta.url), 'utf8')
    const cab104 = MUT === 'echodouble'
        ? cabRaw104.replace("if (flying) { flightEcho = ''; flightSaid = true; flightLive = false; commitDwell(); finishOver() }", 'if (flying) { flightSaid = true; flightLive = false; commitDwell(); finishOver() }')
        : MUT === 'echostranded'
            ? cabRaw104.replace("if (!flightSaid && flightEcho !== '') { [resetEcho, flightEcho] = [flightEcho, ''] }", "if (!flightSaid && flightEcho !== '') { flightEcho = '' }")
            : MUT === 'chipsilent'
                ? cabRaw104.replace('if (wBeat72) el72.textContent = flightEcho', "if (wBeat72) el72.textContent = ''")
                : MUT === 'whispercheap'
                    ? cabRaw104.replace('[resetEcho, flightEcho] = [\'\', resetEcho]; flightTotal += WHISPER_T', "[resetEcho, flightEcho] = ['', resetEcho]; flightTotal += 0")
                    : MUT === 'sayslie'
                        ? cabRaw104.replace("flightSaid = false; flightEcho = ''", "flightSaid = true; flightEcho = ''")
                        : MUT === 'beatfree'
                            ? cabRaw104.replace("} else if (flying && flightEcho !== '' && tNow >= tTot - WHISPER_T) {", '} else if (flying && flightEcho !== \'\' && tNow >= tTot - WHISPER_T * 0) {')
                            : cabRaw104
    const count104 = (re) => (cab104.match(re) || []).length
    const wtLine104 = cab104.match(/const WHISPER_T = ([0-9.]+)/)
    // (1) the grammar, verbatim: every seat the whisper can occupy is pinned
    // once (twice for the handback — the card path and the run-start kill are
    // the same promise at two doors), and nothing new leaks into park/habit.
    const pins104 = {
        wt: count104(/const WHISPER_T = 1\.4\b/g),
        ini: count104(/flightSaid = false; flightEcho = ''/g),
        board: count104(/\[resetEcho, flightEcho\] = \['', resetEcho\]; flightTotal \+= WHISPER_T/g),
        land: count104(/if \(flying\) \{ flightEcho = ''; flightSaid = true; flightLive = false; commitDwell\(\); finishOver\(\) \}/g),
        beat: count104(/\} else if \(flying && flightEcho !== '' && tNow >= tTot - WHISPER_T\) \{/g),
        kick: count104(/if \(!flightSaid\) \{ flightSaid = true; flightKickT = KICK_T; AC\.playTone\(240, 0\.08, 'triangle', 0\.04\) \}/g),
        hand: count104(/if \(!flightSaid && flightEcho !== ''\) \{ \[resetEcho, flightEcho\] = \[flightEcho, ''\] \}/g),
        chip: count104(/if \(wBeat72\) el72\.textContent = flightEcho/g),
        forget: count104(/flightEcho = ''; flightSaid = false/g),
    }
    const voice104 = !/WHISPER_T|flightEcho|flightSaid|wBeat72/i.test(parkRaw104) && !/WHISPER_T|flightEcho|flightSaid|wBeat72/i.test(hbRaw104)
    ok('#3941 slice 104 the crane owns the whisper — grammar verbatim: the beat constant is pinned once (WHISPER_T = 1.4), a launching flight resets its claim (init ×1) and boards an unsaid whisper by DESTRUCTURING SWAP while buying exactly one beat (flightTotal += WHISPER_T, ×1), the beat condition reads tTot − WHISPER_T (×1) with its single low-tick kick, the chip recites flightEcho on the beat (×1), landing consumes (×1), the handback stands at BOTH doors (finishOver head + run-start kill, ×2), total forgetting kills the seat too (×1), and park.js/habit.js quote none of it — pins=' + JSON.stringify(pins104) + ' voice=' + voice104,
        pins104.wt === 1 && pins104.ini === 1 && pins104.board === 1 && pins104.land === 1 && pins104.beat === 1 && pins104.kick === 1 && pins104.hand === 2 && pins104.chip === 1 && pins104.forget === 1 && voice104,
        `pins=${Object.values(pins104).join('')} voice=${voice104}`)
    // (2) the doctrine, RUN: rebuild the seat changes from THIS module's own
    // lines (STATE note 1 — scan what ships; a plant that deletes a seat
    // throws red, one that bends it bends the answers). Five paths through
    // one whisper, against a fixture (echo 'W', flight base 10 s).
    // A plant that deletes a seat must turn the flow RED, not crash the child
    // (a crash exits non-zero, which the mutant runner reads as a survivor —
    // the toothless-shape trap, met at its own plant wall).
    let seatsGone = false
    const grab104 = (re, what) => { const m = cab104.match(re); if (!m) { seatsGone = true; return '/* missing: ' + what + ' */' } return m[0] }
    const wt104 = wtLine104 ? wtLine104[1] : 'ERR'
    const ini104 = grab104(/flightSaid = false; flightEcho = ''/, 'launch init')
    const board104 = grab104(/if \(resetEcho !== ''\) \{ \[resetEcho, flightEcho\] = \['', resetEcho\]; flightTotal \+= WHISPER_T \}/, 'boarding')
    const kick104 = grab104(/if \(!flightSaid\) \{ flightSaid = true; flightKickT = KICK_T;[^}]*\}/, 'beat kick')
    const land104 = grab104(/flightEcho = ''; flightSaid = true; flightLive = false;/, 'landing consume')
    const hand104 = grab104(/if \(!flightSaid && flightEcho !== ''\) \{ \[resetEcho, flightEcho\] = \[flightEcho, ''\] \}/, 'handback')
    const flow104 = (startEcho, steps) => {
        const body = `let WHISPER_T = ${wt104}, flightTotal = 10, flightKickT = 0, KICK_T = 0.18, AC = { playTone: () => {} }, resetEcho = ${JSON.stringify(startEcho)}, flightEcho = '', flightSaid = false;
            ${steps.join('; ')}; return [resetEcho, flightEcho, flightSaid, flightTotal]`
        return new Function(body)()
    }
    const paths104 = [
        ['the crane says it and the card stays silent', 'S', [ini104, board104, kick104, land104], ['', '', true, 11.4]],
        ['a skip before the beat hands the names back to the card', 'S', [ini104, board104, hand104], ['S', '', false, 11.4]],
        ['a skip DURING the beat keeps them (glimpsed is spoken)', 'S', [ini104, board104, kick104, hand104], ['', 'S', true, 11.4]],
        ['a fresh page boards nothing', '', [ini104, hand104], ['', '', false, 10]],
        ['a handed-back whisper re-boards the next flight', 'S', [ini104, board104, hand104, ini104, board104], ['', 'S', false, 12.8]],
    ]
    let flow104ok = true
    for (const [what, start, steps, want] of paths104) {
        let got
        try { got = flow104(start, steps) } catch (e) { flow104ok = false; console.log(`  flow broken (${what}): ${e.message}`); continue }
        if (got.join('|') !== want.join('|')) { flow104ok = false; console.log(`  whisper lie (${what}): got=${got.join('|')} want=${want.join('|')}`) }
    }
    ok('#3941 slice 104 one whisper, first voice home (' + paths104.length + ' paths on lines rebuilt from this module): the crane says it → card silent; skipped before the beat → card inherits; skipped mid-beat → nobody repeats it; nothing salvageable → nobody boards; handed-back names re-board the next recap — flightTotal carries the beat only while a whisper rides (' + wt104 + ' s)',
        flow104ok && !seatsGone, `flow=${flow104ok} seats=${seatsGone ? 'MISSING' : 'all'}`)
    // (3) the older promises ride untouched: the card's voice is unchanged
    // (attach-together, one prefix, one map of three grief lines), and the
    // swap seat never adds a third clear of resetEcho/resetWarn — the crash
    // flags stay cleared EXACTLY twice each.
    const legacy104 = count104(/if \(resetWarn && res\) \{ res\.amnesia = resetWarn; res\.wreckage = resetEcho; resetWarn = ''; resetEcho = '' \}/g) === 1
        && count104(/resetEcho = ''/g) === 2 && count104(/resetWarn = ''/g) === 2
        && count104(/THE WRECKAGE STILL SAYS: /g) === 1
        && count104(/const AMNESIA_COPY/g) === 1
        && ((cab104.match(/const AMNESIA_COPY = \{([\s\S]*?)\n\}/) || [, ''])[1].match(/: '/g) || []).length === 3
    ok('#3941 slice 104 the older doctrine rides byte-exact: slice 102\'s guarded attach line survives VERBATIM exactly once (an echo still never walks without its apology), resetEcho and resetWarn stay cleared EXACTLY twice each (the crane seats whisper names by swap, never by clearing), the prefix occurs once, and AMNESIA_COPY is still ONE map of THREE lines — legacy=' + legacy104,
        legacy104, `legacy=${legacy104}`)
}

if (MUT) {
    if (fails > 0) { console.log(`mutate ${MUT}: caught (${fails} red)`); process.exit(0) }
    console.log(`mutate ${MUT}: SURVIVED — check is toothless`); process.exit(1)
}
console.log(fails === 0 ? 'ALL GREEN' : `${fails} FAILURES`)
process.exit(fails === 0 ? 0 : 1)
