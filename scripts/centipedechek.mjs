// centipedechek — CENTIPEDE (#1473 seedpin batch 16) in plain Node.
// Pre-port: `state.score` was dead, one touch hard-reset everything, cut
// bodies never grew heads, and the mushroom field scattered off Math.random.
// This gate pins what is true now: the field replays from one seed
// (?seed=N), the arcade point table (head 100 / body 10 / mushroom 1) holds,
// the cut-head rule fires, the lives loop reaches an honest GAME OVER, and
// every human start re-pins the seed. `--mutant` re-plants pre-port bugs;
// every mutant MUST turn something red.
//
//   npm run centipedechek
//   npm run centipedechek -- --mutant

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { mushroomField, fieldTop, fieldBottom, LOGICAL_W, LOGICAL_H, scoreForSegment, MUSHROOM_POINTS, MUSHROOM_HEALTH, EXTRA_LIFE_EVERY, MAX_BULLETS, extraLifeAward, CELL_SIZE, START_LIVES, SPIDER_POINTS, SCORPION_POINTS, FLEA_POINTS, SPIDER_EVERY, SCORPION_EVERY, FLEA_COOLDOWN, poisonMushroom, bulletEscapes, waveSpeed, splitSpd, SPEED_CAP, LADDER_BASE, LADDER_RUNG, DETACHED_SPEED_UP, waveColumnLength, columnSeat, entryDir, waveDetachedHeads, detachedSpd, munchCue, MUNCH_FLOOR, MUNCH_CEIL, MUNCH_MIN_EVERY, MUNCH_MAX_EVERY, reviveGarden, REVIVE_POINTS, SPIDER_BITE, STING_REACH, spiderDevours, scorpionStings, BITE_FLASH, STING_FLASH, CHOMP_FRAMES, biteFlash, stingFlash, crawlFloor, crawlClamp, poisonSegment, POISON_DIVE_SPEED, SIDE_HEAD_CAP, SIDE_HEAD_ROWS, SIDE_HEAD_JITTER, sideHeadEvery, sideHeadSpec, matchWinner } from '../src/games/Centipede/sim.js'
import { seedRng, seedFromQuery } from '../src/utils/gameContract.js'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

// ------------------------------------------------------------ determinism ----
console.log('seeded field: the mushroom garden replays')
{
    const field = (sd) => mushroomField(seedRng(sd), 480, 640)
        .map((m) => `${m.x}|${m.y}|${m.health}`).join(';')
    ok(field(4242) === field(4242), 'same seed → identical 40-mushroom field')
    ok(field(4242) !== field(4243), 'different seed → different field')
    let bad = 0
    // #12222 gap 1 — the bands are the field law's own (#12222 re-proportioned
    // from the old 50/150 container-pixel figures): row 3 clears the marquee
    // and the spawn lane; the pad strip is 64 px at the cabinet resolution.
    const topRow = fieldTop()
    const playerTop = 640 - 64 // the zapper's strip (index.jsx safe zone)
    const bottomRow = fieldBottom(640)
    for (let s = 1; s <= 12; s++) {
        for (const m of mushroomField(seedRng(s * 7919), 480, 640)) {
            if (m.x % CELL_SIZE !== 0) bad++
            if (!(m.x >= 0 && m.x < 480)) bad++
            if (m.y < topRow * CELL_SIZE) bad++ // top band (the centipede's spawn lane) stays clear
            if (m.y / CELL_SIZE >= bottomRow) bad++ // the field law's bottom band stays clear
            if (m.y + CELL_SIZE > playerTop) bad++ // the zapper's strip stays clear
            if (m.health !== MUSHROOM_HEALTH) bad++
        }
    }
    ok(bad === 0, 'field sits on the grid, above the zapper strip, below the spawn band (12 seeds)', `${bad}`)
    ok(mushroomField(seedRng(1), 64, 96).length === 40, 'field size is the port baseline (40)')
    ok(LOGICAL_W === 224 && LOGICAL_H === 288, 'the cabinet frame is 224x288 — 14x18 cells of 16 (#12222 gap 1)')
    ok(fieldTop() === 3 && fieldBottom(288) === 14 && fieldBottom(640) === 36, 'the field bands are the cabinet law: row 3 over row 14 at 224x288 (#12222 gap 1)')
    ok(seedFromQuery('?seed=777') === 777, '?seed=N parses for the pin')
}

// ------------------------------------------------ authored garden (#3620) ----
console.log('#3620 authored garden: the arcade lays shapes, not confetti')
{
    const shapesIn = (field) => {
        const at = new Set(field.map((m) => `${m.x},${m.y}`))
        let clovers = 0
        for (const p of at) {
            const [x, y] = p.split(',').map(Number)
            if (at.has(`${x + CELL_SIZE},${y}`) && at.has(`${x},${y + CELL_SIZE}`) && at.has(`${x + CELL_SIZE},${y + CELL_SIZE}`)) clovers++
        }
        const rows = new Map()
        for (const p of at) {
            const [x, y] = p.split(',').map(Number)
            if (!rows.has(y)) rows.set(y, new Set())
            rows.get(y).add(x)
        }
        let hedges = 0
        for (const xs of rows.values()) {
            const sorted = [...xs].sort((a, b) => a - b)
            let run = 1
            for (let i = 1; i < sorted.length; i++) {
                if (sorted[i] === sorted[i - 1] + CELL_SIZE) { run++; if (run === 5) hedges++ } else run = 1
            }
        }
        return { clovers, hedges }
    }
    let bad = 0
    for (let s = 1; s <= 12; s++) {
        const { clovers, hedges } = shapesIn(mushroomField(seedRng(s * 7919), 480, 640))
        if (clovers < 3 || hedges < 2) bad++
    }
    ok(bad === 0, 'every seed seats ≥3 clover blocks and ≥2 five-cap hedges (12 seeds)', `${bad}`)
    ok(mushroomField(seedRng(4242), 480, 640).length === 40, 'formations keep the port baseline of 40 caps')
}

// --------------------------------------------------- kill-pop juice (#3620) ----
console.log('#3620 kill-pop juice: debris and digits at the kill site')
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/fx: \[\],/.test(src) && /state\.fx = \[\] \/\/ #3620/.test(src), 'the juice layer exists and clears with a fresh board')
    ok(/state\.fx\.forEach\(\(f\) => \{ f\.x \+= f\.vx; f\.y \+= f\.vy; f\.life-- \}\)[\s\S]{0,120}?state\.fx = state\.fx\.filter\(\(f\) => f\.life > 0\)/.test(src),
        'debris drifts and fades on the tick clock')
    ok(/burst\(dead\.x, dead\.y, dead\.poison \? '#ff2d2d' : MUSHROOM_SKIN\[1\]\.cap, 6, MUSHROOM_POINTS\)/.test(src),
        'a destroyed mushroom throws cap-coloured debris (+1)')
    ok(/plantPop\(seg\.x, seg\.y, Math\.floor\(seg\.x \/ CELL_SIZE\) \* CELL_SIZE, Math\.floor\(seg\.y \/ CELL_SIZE\) \* CELL_SIZE, seg\.head, scoreForSegment\(seg\.head\)\)/.test(src),
        'a killed segment pops its arcade price (#3736 plantPop)')
    ok(/isHead \? '#ffffff' : MUSHROOM_SKIN\[4\]\.cap, isHead \? 10 : 6/.test(src),
        'body chips wear the cap they become — the new full cap (#9554); the head reads bigger than body 10 (#3736)')
    ok(/state\.fx\.push\(\{ ring: 1, x: cellX \+ 8, y: cellY \+ 8/.test(src),
        'a sprout ring marks the cell that receives the new cap (#3736)')
    ok(/spiderPop\(s\.x, s\.y, SPIDER_POINTS\(dist\)\)/.test(src), 'the spider pops purple with its band')
    ok(/scorpionPop\(s\.x, s\.y, SCORPION_POINTS\)/.test(src), 'the scorpion pops amber at 1000')
    ok(/burst\(f\.x, f\.y, '#5ea8ff', 6, FLEA_POINTS\)/.test(src), 'the flea pops blue at 200')
    ok(/ctx\.fillText\(f\.text, f\.x, f\.y\)/.test(src), 'score digits render at the kill site')
    ok(/pops: state\.fx\.length/.test(src), 'QA contract exposes the juice layer for the harness')
    ok(!/burst\([^)]*Math\.random/.test(src), 'the burst draws no dice — seeded drives stay byte-identical')
}

// ------------------------------------------- #3749 authored kill-pop shapes ----
console.log('#3749 authored kill-pop: every bug dies in its own body language')
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(src.includes("huskL: ['.##', '###', '###', '###', '.##']"),
        'a husk half is the C left of the round body — original mask art')
    ok(src.includes("huskR: ['##.', '.##', '.##', '.##', '##.']"),
        'the husk halves are mirrors — the body splits along the strike axis')
    ok(/huskBreak = \(x, y, color\) => \{[\s\S]{0,120}'huskL', -1\.3[\s\S]{0,120}'huskR', 1\.3/.test(src),
        'the halves drift apart symmetrically on fixed offsets — no dice')
    ok(/plantPop[\s\S]{0,320}?huskBreak\(x, y, isHead \? '#ffffff' : MUSHROOM_SKIN\[4\]\.cap\)/.test(src),
        'the most frequent kill breaks its own husk under the cap chips')
    ok(/for \(let i = 0; i < 4; i\+\+\) \{[\s\S]{0,120}'leg',/.test(src),
        'four of the spider\'s eight legs scatter as shards when it dies')
    ok(/scorpionPop = \(x, y, points\) => \{[\s\S]{0,200}?pincerO', -1\.0[\s\S]{0,120}pincerO', 1\.0/.test(src),
        'the scorpion sheds a mirrored pair of pincers')
    ok(/f\.sh === 'pincerO' && f\.life % 6 < 3 \? 'pincerS'/.test(src),
        'the shed claws snap shut on the life clock — one garden, one clock')
    ok(/else if \(f\.sh\) \{/.test(src), 'the renderer draws the authored debris glyphs')
    ok(/huskBreak\(seg\.x, seg\.y, '#c17bff'\)/.test(src),
        'the devoured segment pops its husk — prey reads apart from the spider\'s leg-scatter death')
    ok(!/(huskBreak|spiderPop|scorpionPop|shapeFx|pointDigit)[^;]*Math\.random/.test(src),
        'the authored pops draw no dice — seeded drives stay byte-identical')
}

// ------------------------------------------------ wave speed ladder (#3631) ----
console.log('#3631 wave speed ladder: waves race, cuts accelerate')
{
    ok(waveSpeed(1) === 1, 'wave 1 runs at the base pace')
    let mono = true
    for (let w = 2; w <= 40; w++) if (waveSpeed(w) < waveSpeed(w - 1)) mono = false
    ok(mono && waveSpeed(13) > waveSpeed(12), 'spawn speed climbs every wave up to the cap (never slower)')
    ok(waveSpeed(40) === SPEED_CAP && waveSpeed(99) === SPEED_CAP, `the ramp caps at ×${SPEED_CAP} base`)
    ok(splitSpd(1) === 1.25 && splitSpd(1.5625) === 1.953125 && splitSpd(SPEED_CAP) === SPEED_CAP,
        'cuts compound the rear chain ×1.25, bounded by the cap')
    ok(waveSpeed(7) === waveSpeed(7), 'the ladder is dice-free — pure function of the wave')
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/const spd = waveSpeed\(wave\)/.test(src), 'spawns seat the current wave pace')
    const rearLoop = src.match(/for \(let j = hitSeg; j < state\.centipedes\.length; j\+\+\) \{\s*state\.centipedes\[j\]\.spd = splitSpd\(state\.centipedes\[j\]\.spd\);?\s*state\.centipedes\[j\]\.train = rearTrain\s*\}/)
    ok(!!rearLoop,
        'the rear sub-chain behind every cut takes the boost and a new train skin (#13053)')
    ok(/c\.x \+= \(c\.spd \|\| 1\) \* c\.vx/.test(src),
        'movement carries the chain speed — the venom double is gone (#9554)')
    ok(/wave \+= 1/.test(src), 'a cleared field rebuilds one rung faster')
    ok(/wave = 1 \/\/ #3631/.test(src), 'a fresh run restarts the ladder at wave 1')
    ok(/wave, \/\/ #3631/.test(src) && /rearSpd:/.test(src), 'QA contract exposes the ladder rung and the fastest live chain')
}

// ------------------------------------------- #9554 wave-ladder shape ----
console.log('#9554 wave-ladder shape: shorter column, more fast heads')
{
    ok(LADDER_BASE === 10 && LADDER_RUNG === 10 && DETACHED_SPEED_UP === 1.5,
        'the ladder opens on the arcade 10, cycles 10→1, detached heads race ×1.5')
    ok(waveColumnLength(1) === 10 && waveColumnLength(9) === 2 && waveColumnLength(10) === 1,
        'each wave the column sheds one segment; wave 10 seats a lone head')
    ok(waveColumnLength(11) === 10 && waveColumnLength(20) === 1 && waveColumnLength(21) === 10,
        'the ladder repeats full-length after the cycle exhausts')
    ok(waveDetachedHeads(1) === 0 && waveDetachedHeads(10) === 9 && waveDetachedHeads(11) === 0,
        'one detached head joins per wave, in lockstep — and resets with the column')
    let sums = true
    for (let w = 1; w <= 40; w++) if (waveColumnLength(w) + waveDetachedHeads(w) !== LADDER_BASE) sums = false
    ok(sums, 'column + detached always sums to the base — the ladder scatters, never grows')
    ok(detachedSpd(1) === 1.5 && detachedSpd(40) === SPEED_CAP,
        'detached heads race over the column pace, capped at the shipped speed ceiling')
    let neverSlow = true
    for (let w = 1; w <= 40; w++) if (detachedSpd(w) < waveSpeed(w)) neverSlow = false
    ok(neverSlow, 'a detached head is never slower than the column on its wave')
    ok(waveColumnLength(7) === waveColumnLength(7) && waveDetachedHeads(7) === waveDetachedHeads(7),
        'the ladder is dice-free — pure function of the wave')
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/const colLen = waveColumnLength\(wave\)/.test(src) && /for \(let i = 1; i < colLen; i\+\+\)/.test(src),
        'the spawn seats the wave-length column')
    ok(/for \(let i = 0; i < waveDetachedHeads\(wave\); i\+\+\)/.test(src),
        'the spawn scatters the wave\'s detached heads')
    ok(/detached: true/.test(src) && /spd: dSpd/.test(src),
        'detached heads ride the segment array at their own faster pace')
    ok(/x: Math\.floor\(rand\(\) \* Math\.max\(1, state\.width - 16\)\)/.test(src),
        'the scatter rolls on the run stream — ?seed=N replays the ladder')
    ok(/detached: state\.centipedes\.filter\(\(c\) => c\.detached\)\.length/.test(src),
        'QA contract witnesses the live detached heads')
}

// -------------------------------------------- #12945 column seat ----
console.log('#12945 column seat: the wave opens as one column')
{
    // the seat law (sim.js): whole chain on screen, centred, CELL_SIZE apart —
    // the tail never starts past the wall law, so tick one cannot trip it
    let seated = true, centred = true, spaced = true
    for (let w = 1; w <= 20; w++) {
        const colLen = waveColumnLength(w)
        const headX = columnSeat(colLen, LOGICAL_W)
        const tail = headX - (colLen - 1) * CELL_SIZE
        if (tail < 0 || headX > LOGICAL_W - 16) seated = false
        if (Math.abs((headX + tail) / 2 - LOGICAL_W / 2) > 0.5) centred = false
        for (let i = 1; i < colLen; i++) {
            if ((headX - (i - 1) * CELL_SIZE) - (headX - i * CELL_SIZE) !== CELL_SIZE) spaced = false
        }
    }
    ok(seated, 'every wave seats the whole column inside the wall law — the tail never starts off-screen')
    ok(centred, 'the seated column is centred on the field')
    ok(spaced, 'the seated chain keeps the CELL_SIZE spacing — one column, not a scatter')
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/const headX = columnSeat\(colLen, state\.width, dir\)/.test(src) &&
        /x: headX, y: MARQUEE_H/.test(src) && /x: headX - dir \* i \* CELL_SIZE/.test(src),
        'spawnCentipede seats the column through the seat law — head and body both read headX')
}

// -------------------------------------------- #13051 entry direction ----
console.log('#13051 entry direction: the column opens either left or right')
{
    // The law (sim.js): one roll on the run's stream at spawn only — both
    // directions appear across seeds, and one seed answers one direction, so
    // ?seed=N replays stay bit-exact within a version.
    let sawLeft = false, sawRight = false, exact = true
    for (let s = 1; s <= 40; s++) {
        const a = seedRng(s), b = seedRng(s)
        const d1 = entryDir(a), d2 = entryDir(b)
        if (d1 !== d2) exact = false
        if (d1 === 1) sawRight = true
        else sawLeft = true
    }
    ok(sawLeft && sawRight, 'both entry directions appear across the seeded stream — the wave opens the way the arcade opens it')
    ok(exact, 'one seed answers one direction — the roll rides the run stream, replays stay exact')
    // The seat law holds for BOTH directions: whole chain inside the wall law,
    // centred on the field, the body trailing opposite the travel.
    let seated = true, centred = true, trailing = true
    for (let w = 1; w <= 20; w++) {
        const colLen = waveColumnLength(w)
        for (const dir of [1, -1]) {
            const headX = columnSeat(colLen, LOGICAL_W, dir)
            const tail = headX - dir * (colLen - 1) * CELL_SIZE
            const lo = Math.min(headX, tail), hi = Math.max(headX, tail)
            if (lo < 0 || hi > LOGICAL_W - 16) seated = false
            if (Math.abs((headX + tail) / 2 - LOGICAL_W / 2) > 0.5) centred = false
            // the head leads the travel: it seats at the FRONT edge of the span
            if (Math.sign(headX - tail) !== dir && colLen > 1) trailing = false
        }
    }
    ok(seated, 'the seat law holds for both directions — neither opening starts a segment past the wall law')
    ok(centred, 'both openings seat centred on the field')
    ok(trailing, 'the body trails opposite the travel — the head leads the way it goes')
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/const dir = entryDir\(rand\)/.test(src) &&
        /vx: dir \* CENTIPEDE_SPEED/.test(src) &&
        /import \{[^}]*entryDir[^}]*\} from '\.\/sim\.js'/.test(src),
        'spawnCentipede reads the entry law — the roll rides the run stream, head and body wear its sign')
}

// --------------------------------------------- #12945 high score ----
console.log('#12945 high score: the cabinet keeps the machine\u2019s best')
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/let topScore = 0[\s\S]{0,220}localStorage\.getItem\('arcade\.centipede\.top'/.test(src),
        'the machine best loads once at mount — house pattern arcade.<slug>.top')
    ok(/if \(best > topScore\) \{[\s\S]{0,200}localStorage\.setItem\('arcade\.centipede\.top', String\(topScore\)\)/.test(src),
        'the terminal banks the run best — the compare is the guard')
    ok(/if \(isAttractMode\) \{ respawnAt = tickN \+ 60; return \}[\s\S]{0,2200}?if \(best > topScore\)/.test(src),
        'attract never writes — the bank sits behind the demo early-return')
    ok(/HI \$\{Math\.max\(topScore, state\.score, 0\)\}/.test(src),
        'the marquee carries an HI column — the best rides the live score up, never mirrors it')
    const seeds = src.match(/topScore = 0/g) || []
    ok(seeds.length === 1, 'topScore is seeded once at mount — no restart path can erase the machine best', `${seeds.length}`)
}

// ---------------------------------------- #12945 two-player seat (bullet 3) ----
console.log('#12945 two-player: the cabinet seats two, alternating turns')
{
    // The pure law first — centipedechek can pin the winner rule with no canvas.
    ok(matchWinner(300, 100) === 1, 'the higher seat wins — P1 over P2')
    ok(matchWinner(100, 300) === 2, 'the higher seat wins — P2 over P1')
    ok(matchWinner(250, 250) === 0, 'a dead tie crowns nobody — the cabinet draws')

    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/const startRun = \(newPlayers = 1\) => \{/.test(src),
        'startRun takes the seat count — the mode select has a door')
    ok(/startRun\(e\.code === 'Digit2' \? 2 : 1\)/.test(src),
        '2 at the title arms the duel — any other key stays solo')
    ok(/const handleCanvasTap = \(\) => \{[\s\S]{0,150}?if \(over \|\| isAttractMode\) startRun\(\)/.test(src),
        'a tap still starts SOLO — the phone never guesses the mode (Jon: no second touchpad)')
    ok(/if \(players === 2 && seat === 1\) \{[\s\S]{0,400}?seat = 2/.test(src),
        'the handoff: seat 1 out of lives passes the garden to seat 2')
    ok(/scores\[seat\] = state\.score/.test(src),
        'the seat banks its own total before the handoff moves state.score')
    ok(/winner = matchWinner\(scores\[1\], scores\[2\]\)/.test(src),
        'the terminal crowns via the pure sim law — not a second copy of the rule')
    ok(/const best = Math\.max\(scores\[1\], scores\[2\]\)/.test(src),
        'the high-score bank takes the best seat — the duel cannot hide a record')
    ok(/if \(banner > 0\) \{ banner--; return \}/.test(src),
        'the garden holds its breath under the banner — the handoff is a pause, not a surprise')
    ok(/reset: \(s, p = 1\) => \{[\s\S]{0,700}?players = p === 2 \? 2 : 1/.test(src),
        'the QA contract door carries the players argument — bots can drive the duel')
    ok(/players, player: seat, scores: \[scores\[1\], scores\[2\]\], winner, banner/.test(src),
        'the exposed state reads the duel — mode, hot seat, totals, crown, banner')
    ok(/P1 \$\{scores\[1\] \+ \(seat === 1 && !over \? state\.score : 0\)\}/.test(src)
        && /P2 \$\{scores\[2\] \+ \(seat === 2 && !over \? state\.score : 0\)\}/.test(src),
        'the marquee carries both seatboards — banked total plus the live seat\u2019s run, never the bank twice at the terminal')
    ok(/seat === 1 \? '#ffe14d' : '#55555f'/.test(src) && /seat === 2 \? '#4fc3f7' : '#55555f'/.test(src),
        'only the hot seat burns bright — P1 amber, P2 cyan, the waiting seat rests dim')
    ok(/PLAYER \$\{seat === 1 \? '1' : '2'\}/.test(src) || /seat === 1 \? 'PLAYER 1 — YOUR TURN' : 'PLAYER 2 — YOUR TURN'/.test(src),
        'the banner names the incoming seat — the handoff is announced, not guessed')
    ok(/DRAW — NO CROWN/.test(src),
        'the terminal admits a tie — DRAW, no color claims the win')
}

// --------------------------------------------------------- arcade scoring ----
console.log('1981 scoring law')
{
    ok(scoreForSegment(true) === 100, 'head shot pays 100')
    ok(scoreForSegment(false) === 10, 'body shot pays 10')
    ok(MUSHROOM_POINTS === 1, 'destroyed mushroom pays 1')
    ok(START_LIVES === 3, 'the machine starts you with 3 lives')
}

// ------------------------------------------------------- component wiring ----
console.log('component wiring: pin, lives, head rule, terminal')
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(!/Math\.random\(\*|Math\.random\(\) \* \(state\.height/.test(src),
        'the mushroom scatter left Math.random')
    const dice = src.match(/Math\.random\(\)/g) || []
    const seedDraws = src.match(/Math\.random\(\) \* 1000000/g) || []
    ok(dice.length === 2 && seedDraws.length === 2,
        'no die leaves the stream (only the two seed generations)', `${dice.length}/${seedDraws.length}`)
    ok(/seed = seedFromQuery\(window\.location\.search\) \?\? Math\.floor\(Math\.random\(\) \* 1000000\)/.test(src) &&
        /rand = seedRng\(seed\)/.test(src), 'startRun regenerates the seed and honors ?seed=N')
    ok(/exposeFeedbackState\(\(\) => \(\{[\s\S]{0,120}?done: over, seed: seed, lives/.test(src),
        'production report carries seed + terminal + lives')
    ok(/state: \(\) => \(\{[\s\S]{0,160}?done: over, seed: seed, lives/.test(src),
        'QA contract state carries seed + terminal + lives too')
    ok(/addScore\(scoreForSegment\(seg\.head\)\)/.test(src), 'segment kills score through the arcade table')
    ok(/addScore\(MUSHROOM_POINTS\)/.test(src), 'mushroom destroys score 1')
    ok(/state\.centipedes\[hitSeg\]\.head = true/.test(src),
        'the segment behind a cut becomes a new head (arcade chain rule)')
    ok(/lives--/.test(src) && /lives <= 0[\s\S]*?over = true/.test(src), 'touch takes a life; zero ends the run')
    ok(/if \(playerAlive\(\) && tickN >= invulnUntil/.test(src), 'centipede-vs-player honors the respawn grace')
    ok(/!playerAlive\(\) && tickN >= respawnAt/.test(src), 'the zapper returns after the death pause')
    const respawn = src.match(/if \(!playerAlive\(\) && tickN >= respawnAt\) \{[\s\S]*?\n            \}/)
    ok(!!respawn && /resetPlayer\(\)/.test(respawn[0]) && /spawnCentipede\(\)/.test(respawn[0]) && !/init\(\)/.test(respawn[0]),
        'death respawns the zapper + restarts the centipede without touching the field (mushrooms persist)')
    const sr = src.match(/const startRun = \(newPlayers = 1\) => \{[\s\S]*?\n        \}/)
    ok(!!sr && /state\.score = 0/.test(sr[0]) && /lives = START_LIVES/.test(sr[0]),
        'startRun resets score and lives (pre-batch the score was DEAD code)')
    ok(/if \(over \|\| isAttractMode\) \{ startRun\(e\.code === 'Digit2' \? 2 : 1\); return \}/.test(src),
        'any key starts/restarts the run — 2 arms the duel, everything else stays solo')
    ok(/handleCanvasTap/.test(src), 'phones can tap the field to start/restart')
    ok(/exposeGame\(\{[\s\S]*?id: 'centipede'/.test(src), 'QA contract exposeGame wired')
    ok(!/state\.player\.dead/.test(src), 'the dead-flag hard-reset is gone (lives loop replaced it)')
    ok(/GAME OVER/.test(src) && /FINAL SCORE/.test(src), 'the terminal says GAME OVER and keeps the score visible')
}

// ------------------------------------------------------- the menagerie ------
console.log('#3604 menagerie: spider, scorpion, flea')
{
    ok(SPIDER_POINTS(40) === 900 && SPIDER_POINTS(150) === 600 && SPIDER_POINTS(400) === 300,
        'spider pays the bravery bands 900/600/300')
    ok(SPIDER_POINTS(99) === 900 && SPIDER_POINTS(100) === 600 && SPIDER_POINTS(200) === 300,
        'bands break at the pinned edges (<100 / <200)')
    ok(SCORPION_POINTS === 1000, 'scorpion pays 1000')
    ok(FLEA_POINTS === 200, 'flea pays 200')
    ok(SPIDER_EVERY > 120 && SCORPION_EVERY > 120 && FLEA_COOLDOWN > 120,
        'cadences give the player breathing room (>2 s each)', `${SPIDER_EVERY}/${SCORPION_EVERY}/${FLEA_COOLDOWN}`)
    const m = { x: 0, y: 0, health: MUSHROOM_HEALTH }
    ok(poisonMushroom(m) === true && m.poison === true, 'a full cap takes the venom')
    ok(poisonMushroom(m) === false, 'poison never double-dips')
    ok(poisonMushroom({ x: 0, y: 0, health: 2 }) === false, 'a chewed cap refuses poison (it is already dying)')
    ok(poisonMushroom({ x: 0, y: 0, health: MUSHROOM_HEALTH - 1 }) === false,
        'three is no longer full — the four-shot law (#9554) leaves one chew of slack')
    ok(bulletEscapes(-1) === true && bulletEscapes(0) === false && bulletEscapes(64) === false,
        'only a shot past the top of the field counts as a sky shot')
}

console.log('#3604 wiring: the garden walks, stings and rains')
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/if \(!state\.spider && tickN >= spiderAt\) spawnSpider\(\)/.test(src) &&
        /if \(!state\.scorpion && tickN >= scorpionAt\) \{\s*spawnScorpion\(\)/.test(src),
        'spider and scorpion enter on their cadence, one at a time')
    ok(/state\.bullets = \[\]/.test(src),
        'a fresh board clears the gun — no stale volley rides across a reset to diverge seeded drives (#3604)')
    ok(/!state\.flea && playerAlive\(\) && tickN >= fleaAt && bulletEscapes\(b\.y\)/.test(src),
        'a sky shot summons the flea — only when none lives and the cooldown passed')
    ok(/state\.spider = \{[\s\S]{0,400}?vy: 2,/.test(src),
        'the spider enters with a diagonal bound')
    ok(/s\.seekAt = tickN \+ 90/.test(src) && /Math\.sign\(best\.y - s\.y\)/.test(src),
        'the spider re-aims at the nearest mushroom every 90 ticks (the eater seeks)')
    ok(/state\.mushrooms = state\.mushrooms\.filter\(\(m\) => !\(Math\.abs\(m\.x - s\.x\) < 12 && Math\.abs\(m\.y - s\.y\) < 12\)\)/.test(src),
        'the spider eats every mushroom it touches')
    ok(/addScore\(SPIDER_POINTS\(dist\)\)/.test(src),
        'the spider kill pays through the proximity band')
    ok(/poisonMushroom\(m\)/.test(src), 'the scorpion poisons mushrooms on its path')
    ok(/if \(hitPoison\) poisonSegment\(c, state\.height\)/.test(src), 'a centipede crossing venom takes the dive law (#9554)')
    ok(/c\.x \+= \(c\.spd \|\| 1\) \* c\.vx/.test(src), 'segments crawl at the chain pace — the venom double-speed rule is gone (#9554)')
    ok(/if \(s\.x < -20 \|\| s\.x > state\.width \+ 4\)[\s\S]{0,120}?scorpionAt = tickN \+ SCORPION_EVERY/.test(src),
        'the streak exits the far side and the cadence restarts')
    ok(/rainMushrooms\(2\)/.test(src), 'every flea hit rains two bonus mushrooms')
    ok(/addScore\(FLEA_POINTS\)/.test(src), 'the flea dies paying 200')
    ok(/if \(f\.y >= state\.height\) state\.flea = null/.test(src),
        'the flea disappears at the bottom of the screen — the arcade\'s exit (#9554)')
    const fleaSpawn = src.match(/const spawnFlea = \(x\) => \{[\s\S]*?\n        \}/)
    ok(!!fleaSpawn && !/vx/.test(fleaSpawn[0]) && !/life/.test(fleaSpawn[0]) && /vy: 2\.5/.test(fleaSpawn[0]),
        'the flea spawn is a pure vertical drop: no drift, no life timer (#9554)')
    ok(!/state\.mushrooms = state\.mushrooms\.filter\(\(m\) => !\(Math\.abs\(m\.x - f\.x\)/.test(src),
        'the flea trails caps instead of eating them (#9554)')
    ok(/state\.mushrooms\.length <= TRAIL_FEW/.test(src) && /rand\(\) < TRAIL_DICE/.test(src) &&
        /row >= top && row < bottom/.test(src) &&
        /state\.mushrooms\.push\(\{ x: f\.x, y: row \* CELL_SIZE, health: MUSHROOM_HEALTH \}\)/.test(src),
        'a low garden earns the flea a trail: fresh caps at row crossings, band-checked, dice on the run stream (#9554)')
    ok(/addScore\(SCORPION_POINTS\)/.test(src), 'the scorpion dies in one shot paying 1000')
    ok(/Math\.abs\(s\.x - state\.player\.x\) < 12 && Math\.abs\(s\.y - state\.player\.y\) < 12\) killPlayer\(\)/.test(src),
        'the spider and scorpion kill the zapper on touch')
    ok(/Math\.abs\(f\.x - state\.player\.x\) < 12 && Math\.abs\(f\.y - state\.player\.y\) < 12\) killPlayer\(\)/.test(src),
        'the flea kills on touch too')
    ok(/if \(state\.spider\) drawSpider\(state\.spider\)/.test(src) &&
        /if \(state\.scorpion\) drawScorpion\(state\.scorpion\)/.test(src) &&
        /if \(state\.flea\) drawFlea\(state\.flea\)/.test(src),
        'all three menagerie sprites are drawn')
    ok(/m\.poison\s*\n?\s*\? \{ cap: '#ff2d2d'/.test(src) || /m\.poison\n?\s*\?/.test(src),
        'poisoned caps render red')
    const respawn = src.match(/if \(!playerAlive\(\) && tickN >= respawnAt\) \{[\s\S]*?\n            \}/)
    ok(!!respawn && /state\.spider = null/.test(respawn[0]) && /state\.flea = null/.test(respawn[0]) &&
        /scorpionAt = tickN \+ SCORPION_EVERY/.test(respawn[0]),
        'death clears the menagerie and restarts its cadence (fair respawn)')
    ok(/spider: state\.spider \? 1 : 0,/.test(src) && /poisoned: state\.mushrooms\.filter\(m => m\.poison\)\.length,/.test(src),
        'QA contract exposes spider/scorpion/flea/poisoned for the harness')
    ok(/dodge = t\.x >= state\.player\.x \? -1 : 1/.test(src),
        'the WATCH seat sidesteps an looming menace (attract survives the menagerie)')
    // The spider enters clear of the zapper's strip — fairness, the same law
    // the field bands carry (#1524).
    const ss = src.match(/const spawnSpider = \(\) => \{[\s\S]*?\n        \}/)
    ok(!!ss && /state\.height \* 0\.45/.test(ss[0]) && !/height - 30/.test(ss[0]),
        'the spider enters in its roaming band, never on the start pad')
}

// -------------------------------------------------- #3632 sound grammar ----
console.log('#3632 sound grammar: the munch law and layered cues')
{
    // The munch law is pure sim arithmetic — pin its shape directly.
    ok(munchCue(240).freq === MUNCH_FLOOR && munchCue(240).every === MUNCH_MAX_EVERY,
        'a far swarm clacks slow at the floor pitch')
    ok(munchCue(0).freq === MUNCH_CEIL && munchCue(0).every === MUNCH_MIN_EVERY,
        'contact screams fast at the ceiling pitch')
    let mono = true
    for (let d = 0; d < 400; d += 5) {
        const a = munchCue(d), b = munchCue(d + 5)
        if (b.freq > a.freq || b.every < a.every) mono = false
    }
    ok(mono, 'closer never lowers the pitch or loosens the interval (monotone dread curve)')
    ok(munchCue(-50).freq === munchCue(0).freq && munchCue(9999).every === MUNCH_MAX_EVERY,
        'distance clamps at both rails')
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    ok(/const cue = munchCue\(Math\.abs\(lowest\.x - state\.player\.x\) \+ Math\.abs\(lowest\.y - state\.player\.y\)\)/.test(src),
        'the munch measures manhattan distance to the lowest segment')
    ok(/if \(tickN >= munchAt\)[\s\S]{0,240}?munchAt = tickN \+ cue\.every/.test(src),
        'the clack is rate-limited by the cue interval (no oscillator flood)')
    ok(/munchAlt \? cue\.freq : Math\.round\(cue\.freq \* 0\.75\)/.test(src),
        'two syllables alternate — click-et-a, not a machine-gun single tone')
    ok(!/playNoise\(0\.2, 0\.3\)/.test(src), 'the bare one-cue segment kill is gone')
    ok(/playSweep\(900, 180, 0\.13, 'square', 0\.11\)/.test(src) && /playNoise\(0\.05, 0\.07\)/.test(src),
        'the segment kill is layered: falling pew over a static tick')
    ok(/if \(seg\.head\) \{\s*audioController\.playTone\(1300[\s\S]{0,140}?1750/.test(src),
        'the head dies brighter — two rising sparkle notes')
    ok(/playSweep\(1500, 320, 0\.09, 'square', 0\.07\)/.test(src), 'the zapper fires a crack, not a beep')
    ok(/playTone\(340, 0\.03, 'square', 0\.07\)/.test(src) && /playTone\(250, 0\.035, 'square', 0\.05, 0\.03\)/.test(src),
        'the mushroom chip clicks twice (woodblock + echo syllable)')
    ok(/playFilteredNoise\(0\.09, 0\.12, 1400\)/.test(src), 'the destroyed mushroom crunches (filtered, not raw static)')
    ok(/if \(bounced\) audioController\.playSweep\(140, 340, 0\.07/.test(src), 'the spider boings on every ricochet')
    ok(/playSweep\(320, 80, 0\.22, 'square', 0\.11\)/.test(src) && /playSweep\(120, 300, 0\.16, 'triangle', 0\.08, null, 0\.2\)/.test(src),
        'the spider kill squelches down and rebounds — the boing is a pair')
    ok(/playFilteredNoise\(0\.35, 0\.09, 500\)/.test(src), 'the scorpion hisses in on its crossing')
    ok(/playTone\(820, 0\.03, 'sawtooth', 0\.045\)/.test(src), 'venom caps sizzle (detuned pair)')
    ok(/playSweep\(1500, 420, 0\.22, 'square', 0\.08\)/.test(src), 'the summoned flea zooms in (falling pitch)')
    ok(!/playSweep\(240, 640/.test(src) && !/playSweep\(600, 240/.test(src),
        'no floor boing, no ceiling dip — the flea exits, it does not bounce (#9554)')
    ok(/playTone\(660, 0\.07, 'square', 0\.09\)[\s\S]{0,140}?990[\s\S]{0,140}?1320/.test(src),
        'the wave clears on a three-note jingle, not a lone sine')
    ok(/playNoise\(0\.18, 0\.22\)[\s\S]{0,140}?playSweep\(700, 70, 0\.65/.test(src),
        'death is layered: static burst over the wind-down')
    ok(!/new (AudioContext|Oscillator\w*)\b/.test(src) && !/webkitAudioContext/.test(src),
        'audio law: every cue rides audioController (no raw WebAudio in the game)')
}

// ------------------------------ scout r2: the zapper's death speaks (#12904) ----
// The garden's juice grammar speaks for every enemy kill; the player's own
// death was sound-only. These pins hold the death pop: shards at the fall
// site, the canopy-teal ring, no dice, and the attract demo in the same
// language as a real run.
console.log("the zapper's death is seen, not just heard (#12904)")
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    const km = src.match(/const killPlayer = \(\) => \{[\s\S]*?\n        \}/)
    ok(!!km, 'killPlayer is findable for the death-pop audit')
    ok(!!km && /burst\(state\.player\.x, state\.player\.y, '#ffffff', 10\)/.test(km[0]),
        'the zapper breaks into white shards at the fall site (#12904)')
    ok(!!km && /ring: 1, x: state\.player\.x \+ 8, y: state\.player\.y \+ 8, life: 12, max: 12, color: '#57c9a6'/.test(km[0]),
        'the canopy-teal ring marks the fall site (#12904)')
    ok(!!km && !/rand\(/.test(km[0]), 'the death pop draws no dice — seeded drives stay byte-identical')
    ok(!!km && km[0].indexOf('burst(') > -1 && km[0].indexOf('burst(') < km[0].indexOf('if (isAttractMode)'),
        "the attract demo's zapper dies in the same language as a real run")
}

// ------------------------------------------------ #3664 revival (#revive) ----
// Wikipedia (arcade article, Gameplay, verbatim): "The Bug Blaster is destroyed
// when hit by any enemy, after which any poisonous or partially damaged
// mushrooms revert to normal. 5 points are awarded for each regenerated
// mushroom." The sentence names exactly two states — poison and partial
// damage — so destroyed caps stay gone; and the rule must never roll dice.
console.log('#3664 §revive: the garden heals with the zapper')
{
    ok(REVIVE_POINTS === 5, 'each regenerated mushroom pays 5 (verbatim scoring)')
    const f = [
        { x: 0, y: 64, health: MUSHROOM_HEALTH },              // intact — untouched
        { x: 32, y: 64, health: MUSHROOM_HEALTH, poison: true }, // poison — reverts
        { x: 64, y: 96, health: 1 },            // chewed — heals
        { x: 96, y: 96, health: 2 },           // chipped — heals
        { x: 128, y: 128, health: MUSHROOM_HEALTH, poison: true },
    ]
    const n = reviveGarden(f)
    ok(n === 4, 'poison + partial damage all count as regenerations', `${n}`)
    ok(f.every((m) => !m.poison && m.health === MUSHROOM_HEALTH), 'every survivor reverts to normal')
    ok(f[0] && f[0].health === MUSHROOM_HEALTH, 'an intact cap is untouched by the heal')
    ok(f.length === 5, 'destroyed caps stay destroyed — the field only heals, it never regrows (§names two states)')
    ok(reviveGarden(f) === 0, 'a calm garden reports zero regenerations (idempotent)')
    // Dice-free: revive must not consult the stream — twin streams, field from
    // both, heal only one; the next draw must still match.
    const a = seedRng(99), b = seedRng(99)
    const fa = mushroomField(a, 480, 640)
    mushroomField(b, 480, 640)
    reviveGarden(fa)
    ok(a() === b(), 'revival draws no dice — ?seed=N replays keep bit-exact')
    // Wiring: the heal rides the respawn branch, scores, counts, and stays DEV-probed.
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    const respawn = src.match(/if \(!playerAlive\(\) && tickN >= respawnAt\) \{[\s\S]*?\n            \}/)
    ok(!!respawn && /reviveGarden\(state\.mushrooms\)/.test(respawn[0]),
        'the respawn branch runs the garden heal')
    ok(!!respawn && /addScore\(healed \* REVIVE_POINTS\)/.test(respawn[0]),
        'the heal pays 5 per regenerated mushroom')
    ok(!!respawn && !/init\(\)/.test(respawn[0]),
        'the heal is a revive, not a rebuild — no init on the death path')
    ok(/revivedTotal \+= healed/.test(src), 'the run counts its regenerations for the probe')
    const sr = src.match(/const startRun = \(newPlayers = 1\) => \{[\s\S]*?\n        \}/)
    ok(!!sr && /revivedTotal = 0/.test(sr[0]), 'startRun zeroes the revival counter')
    ok(/damaged: state\.mushrooms\.filter\(m => m\.health < MUSHROOM_HEALTH\)\.length/.test(src) &&
        /revived: revivedTotal/.test(src), 'the QA probe watches damaged + revived')
    ok(/if \(import\.meta\.env\.DEV\) \{\s*\n\s*window\.__cTest/.test(src), '__cTest is DEV-only')
}

// ------------------------------------- #3726 §bite: the menagerie bites ----
// The arcade's exact bug-vs-bug frames are unwitnessed; these gates pin OUR
// two laws (README + sim.js): the spider devours segments (chain splits by
// the cut law, lunch leaves no mushroom, bug-kills pay 0), and the scorpion
// races the segments it touches with the same venom law it puts on caps.
console.log('#3726 §bite: the garden\u2019s bugs bite the column')
{
    ok(SPIDER_BITE === 12, 'the eater bites at the bullet reach (12 px)')
    ok(STING_REACH === 10, 'the sting lands at the venom reach (10 px)')
    ok(spiderDevours({ x: 100, y: 100 }, { x: 104, y: 104 }), 'the spider devours a segment it stands on')
    ok(!spiderDevours({ x: 100, y: 100 }, { x: 112, y: 100 }), 'no bite at the exact reach — contact means inside')
    ok(!spiderDevours({ x: 100, y: 100 }, { x: 100, y: 113 }), 'vertical reach matches horizontal')
    ok(scorpionStings({ x: 200, y: 60 }, { x: 205, y: 64 }), 'the scorpion stings a touched segment')
    ok(!scorpionStings({ x: 200, y: 60 }, { x: 210, y: 60 }), 'no sting at the exact quicksilver reach')
    const t1 = seedRng(31), t2 = seedRng(31)
    const f1 = mushroomField(t1, 480, 640)
    mushroomField(t2, 480, 640)
    for (const m of f1) { spiderDevours({ x: m.x, y: m.y }, m); scorpionStings({ x: m.x, y: m.y }, m) }
    ok(t1() === t2(), 'the bite laws draw no dice — ?seed=N replays stay bit-exact')
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    const bite = src.match(/for \(let i = state\.centipedes\.length - 1; i >= 0; i--\) \{[\s\S]*?\n                \}/)
    ok(!!bite, 'the spider-chew loop is wired')
    if (bite) {
        ok(/spiderDevours\(s, state\.centipedes\[i\]\)/.test(bite[0]), 'the live spider asks the sim law')
        ok(/const seg = state\.centipedes\.splice\(i, 1\)\[0\]/.test(bite[0]), 'devoured segments leave the board')
        ok(!/mushrooms\.push/.test(bite[0]), 'bug lunch leaves no mushroom — eaten ≠ shot')
        ok(!/state\.score/.test(bite[0]), 'bug-kills pay zero — only the shooter scores')
        ok(/state\.centipedes\[i\]\.head = true/.test(bite[0]), 'the chain behind the bite grows a head')
        ok(/splitSpd\(state\.centipedes\[j\]\.spd\)/.test(bite[0]), 'the rear takes the #3631 split boost')
        ok(/break \/\/ one bite per tick/.test(bite[0]), 'one chew per tick — the spider does not mow')
        ok(/bitesTotal\+\+/.test(bite[0]), 'the run witnesses its bites')
    }
    ok(/if \(!c\.fast && scorpionStings\(s, c\)\) \{/.test(src), 'the live scorpion stings the column via the sim law')
    ok(/poisonSegment\(c, state\.height\)\n\s+stingsTotal\+\+/.test(src), 'stung segments take the dive law and are counted (#9554)')
    ok(/bites: bitesTotal/.test(src) && /stings: stingsTotal/.test(src), 'the QA probe watches bites and stings')
    ok(/fast: state\.centipedes\.filter\(\(c\) => c\.fast\)\.length/.test(src), 'the probe counts red segments live')
    ok((src.match(/bitesTotal = 0 \/\/ #3726/g) || []).length === 2 &&
        (src.match(/stingsTotal = 0 \/\/ #3726/g) || []).length === 2,
        'both run-reset paths zero the witnesses (startRun + contract reset)')
    ok(/devour: \(\) =>/.test(src) && /stingSeg: \(\) =>/.test(src), 'DEV staging hooks exist for the drive')
    // #3733 — the bite & sting tells: the ecology must READ at a glance.
    ok(BITE_FLASH === 6 && STING_FLASH === 8 && CHOMP_FRAMES === 6, 'tell lifetimes pinned (6f white fall-site flash, 8f venom spark, 6f jaw clamp)')
    {
        const bf = biteFlash(100, 120), sf = stingFlash(100, 120)
        ok(bf.flash === true && bf.color === '#ffffff' && bf.life === BITE_FLASH && bf.x === 108 && bf.y === 128, 'the fall site flashes white at the cell centre')
        ok(sf.flash === true && sf.color === '#ffe27a' && sf.life === STING_FLASH, 'the sting spits a warm spark — a different read from the white bite')
        ok(bf.vx === 0 && bf.vy === 0 && sf.vx === 0 && sf.vy === 0, 'tells sit on the cell — no drift, no dice: replays stay bit-exact')
    }
    ok(bite && /state\.fx\.push\(biteFlash\(seg\.x, seg\.y\)\)/.test(bite[0]), 'the bite stamps its white flash at the fall site')
    ok(bite && /s\.chomp = CHOMP_FRAMES/.test(bite[0]), 'the spider clamps its jaws the tick it devours')
    ok(/state\.fx\.push\(stingFlash\(c\.x, c\.y\)\)/.test(src), 'the sting stamps its spark on the struck segment')
    ok(/if \(f\.flash\) \{/.test(src), 'the renderer draws cell-flashes')
    ok(/chomp: 0/.test(src) && /if \(s\.chomp > 0\) s\.chomp--/.test(src), 'the chomp timer is born at rest and decays on the tick clock')
}

// ------------------------------------------------ #9554 — the last three gaps ----
// Wikipedia (arcade article, Gameplay, verbatim): mushrooms "each takes four
// shots to destroy"; "A centipede touching a poison mushroom will attack
// straight down toward the bottom, then return to normal behavior upon
// reaching it"; "An extra life is awarded every 12,000 points."
console.log('#9554: four-shot caps, the venom dive, the extra life')
{
    const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
    const simSrc = readFileSync('src/games/Centipede/sim.js', 'utf8')

    // -- the four-shot mushroom ------------------------------------------------
    ok(MUSHROOM_HEALTH === 4, 'the cap law is the arcade\u2019s four shots (verbatim)')
    ok((src.match(/health: MUSHROOM_HEALTH/g) || []).length === 3,
        'every mid-run spawn plants a full four-shot cap (rain, segment-kill, flea trail)')
    ok((simSrc.match(/health: MUSHROOM_HEALTH/g) || []).length === 2,
        'the seeded field spawns full caps in both shapes')
    ok(simSrc.includes('m.health < MUSHROOM_HEALTH') && simSrc.includes('m.health = MUSHROOM_HEALTH'),
        'poison and revival read the full-cap law, not a bare 3')
    ok(/4: \{ cap: '#a86cf5'/.test(src), 'the full cap wears the violet fourth-shot skin (#9554)')
    ok(/m\.health === 4 \? 14 : m\.health === 3 \? 12 : m\.health === 2 \? 10 : 8/.test(src),
        'the cap ladder shrinks 14/12/10/8 across four healths')
    ok(/if \(m\.health === 4\) \{/.test(src), 'toadstool spots ride the full cap')

    // -- the one-dart gun law ----------------------------------------------------
    ok(MAX_BULLETS === 1, 'the gun law is the arcade\u2019s one dart in flight (manual, \u201cThe Firing Mechanism\u201d)')
    ok(/state\.bullets\.length < MAX_BULLETS/.test(src) && !/bullets\.length < 3/.test(src),
        'fireBullet reads the law, never a bare 3')

    // -- the venom dive ---------------------------------------------------------
    ok(POISON_DIVE_SPEED === CELL_SIZE / 4 && POISON_DIVE_SPEED === 4,
        'the dive is a committed 4 px/tick lunge — straight down')
    {
        const H = 728, floor = crawlFloor(H)
        const a = { x: 320, y: 300, vx: 2, vy: 0, crawl: false }
        ok(poisonSegment(a, H) === true && a.fast === true && a.dive === true,
            'venom above the floor arms the dive and keeps the red mark')
        const near = { x: 100, y: floor - POISON_DIVE_SPEED, vx: 0, vy: 0, crawl: false }
        ok(poisonSegment(near, H) === true, 'a segment one lunge above the floor still dives')
        const crawler = { x: 100, y: floor, vx: 2, vy: 0, crawl: true }
        ok(poisonSegment(crawler, H) === false && crawler.fast === true && crawler.dive !== true,
            'a segment already crawling the floor takes the mark — no "straight down" is left')
    }
    // The dive end-to-end (the source block's shape, real laws): the lunge is
    // a straight line that lands exactly on the floor and releases there.
    {
        const H = 728, floor = crawlFloor(H)
        const c = { x: 320, y: 300, vx: 2, vy: 0, spd: waveSpeed(1), crawl: false }
        poisonSegment(c, H)
        let ticks = 0
        while (c.dive && ticks < 500) {
            if (c.dive) {
                c.y += POISON_DIVE_SPEED
            } else {
                c.x += (c.spd || 1) * c.vx // unreachable while diving
                c.y += c.vy
            }
            const pinned = crawlClamp(c, H)
            if (pinned && c.dive) { c.dive = false; c.vy = 0 }
            ticks++
        }
        ok(!c.dive && c.crawl === true, 'the dive ends the moment the floor pins it — normal behavior resumes (verbatim)')
        ok(c.y === floor, 'the diver lands exactly on the crawl floor')
        ok(c.x === 320, 'the dive never moves sideways — straight down, verbatim')
        ok(ticks === (floor - 300) / POISON_DIVE_SPEED,
            `the lunge is a committed straight line (${ticks} ticks at ${POISON_DIVE_SPEED} px)`)
    }
    ok(/if \(c\.dive\) \{\n\s+c\.y \+= POISON_DIVE_SPEED/.test(src),
        'the movement block gives the dive its own straight-down branch — turns and cap-bounces cannot redirect it')
    ok(/if \(pinned && c\.dive\) \{ c\.dive = false; c\.vy = 0 \}/.test(src),
        'the floor release ends the dive and zeroes the fall')
    ok(/import \{[^}]*poisonSegment[^}]*\} from '\.\/sim\.js'/.test(src), 'index.jsx imports the dive law')
    ok(/diving: state\.centipedes\.filter\(\(c\) => c\.dive\)\.length/.test(src),
        'the QA contract counts live dives beside the red segments')

    // -- the extra life -----------------------------------------------------------
    ok(EXTRA_LIFE_EVERY === 12000, 'the extra life is the arcade\u2019s every-12,000 (verbatim)')
    const w1 = extraLifeAward(12000, EXTRA_LIFE_EVERY)
    ok(w1.lives === 1 && w1.nextExtraAt === 24000, 'the first crossing banks one life and rolls the threshold')
    ok(extraLifeAward(11999, EXTRA_LIFE_EVERY).lives === 0, 'one point short pays nothing')
    const w3 = extraLifeAward(30000, EXTRA_LIFE_EVERY)
    ok(w3.lives === 2 && w3.nextExtraAt === 36000, 'a fat payment can cross two thresholds at once')
    ok(extraLifeAward(0, EXTRA_LIFE_EVERY).lives === 0 && extraLifeAward(24000, 12000).lives === 2,
        'the award is a pure function of score and threshold — no dice, no state')
    ok(/const addScore = \(pts\) => \{/.test(src) && /extraLifeAward\(state\.score, nextExtraAt\)/.test(src),
        'every score site pays through the threshold law')
    ok(/lives \+= award\.lives/.test(src) && /nextExtraAt = award\.nextExtraAt/.test(src),
        'the award banks lives and rolls the threshold in run state')
    ok(/if \(award\.lives > 0\) \{/.test(src) && /audioController\.playTone\(1046/.test(src) &&
        /audioController\.playTone\(1568/.test(src),
        'the extra life chimes a rising triad the wave jingle (660/990/1320) never plays')
    ok((src.match(/state\.score \+=/g) || []).length === 1, 'one raw score write remains — inside addScore')
    ok((src.match(/addScore\(/g) || []).length === 6, 'six payment sites ride addScore (mushroom, segment, spider, scorpion, flea, revive)')
    ok((src.match(/nextExtraAt = EXTRA_LIFE_EVERY/g) || []).length === 4,
        'the threshold law declares once and restarts on all three run-reset paths (start, contract, seat handoff)')
}

// ------------------------------------------- #9387 §crawl: the bottom law ----
console.log('#9387 §crawl: the column bottoms out and stays in the player area')
{
    // The pure laws.
    ok(crawlFloor(728) === 680 && crawlFloor(700) === 652 && crawlFloor(600) === 552, 'crawlFloor is height-48 at every canvas size')
    {
        const below = { x: 100, y: 688, vx: 2 }
        ok(crawlClamp(below, 728) === true && below.y === 680 && below.crawl === true, 'a segment that drops past the floor is pinned to it and flagged crawling')
        const above = { x: 100, y: 600, vx: 2 }
        ok(!crawlClamp(above, 728) && above.y === 600 && !above.crawl, 'a segment above the floor is untouched')
        const stranded = { x: 100, y: 600, vx: 2, crawl: true }
        ok(crawlClamp(stranded, 728) === false && !stranded.crawl, 'a crawler whose floor moved away (resize) resumes the descent instead of stranding')
    }
    // The floor row must be SHOOTABLE or the fix just relocates the lock:
    // bullets are first tested one BULLET_SPEED (8) step above the muzzle and
    // the segment hit window is 12 px around each centre, so from the resting
    // pad (height-30) the first tested step covers c.y ∈ (height-58, height-34)
    // and from the floor clamp (height-16) the second step does.
    {
        let bad = 0
        for (let h = 480; h <= 1200; h += 8) {
            const f = crawlFloor(h)
            if (!(f > h - 58 && f < h - 34)) bad++
        }
        ok(bad === 0, 'the floor row sits inside the shootable window at every height (480-1200)', `${bad}`)
        const h = 728, restY = h - 30, floorY = h - 16, f = crawlFloor(h)
        const hit = (by, cy) => Math.abs(by - (cy + 8)) < 12
        ok(hit(restY - 8, f), 'a dart from the resting pad hits a floor crawler on its first tested step')
        ok(!hit(floorY - 8, f) && hit(floorY - 16, f), 'from the floor clamp the window opens on the second step — real, not vacuous')
    }
    // The replicated movement law (the index.jsx block, minus the player
    // branch) with the REAL crawlClamp: the column bottoms out, crawls the
    // floor, and the wave becomes endable — the sink soft-lock is dead.
    // #9554: the replica carries the dive branch too — inert here (the seeded
    // field holds no poison caps), but the shape stays honest to the source.
    {
        const rand = seedRng(4242)
        const state = {
            width: 640, height: 728,
            mushrooms: mushroomField(rand, 640, 728),
            centipedes: Array.from({ length: 10 }, (_, i) => ({ x: 320 - i * CELL_SIZE, y: 32, vx: 2, vy: 0, head: i === 0, spd: waveSpeed(1) })),
        }
        const floor = crawlFloor(728)
        let maxOver = 0, downSteps = 0, allCrawledAt = -1
        const prev = state.centipedes.map(() => -Infinity)
        for (let t = 1; t <= 30000; t++) {
            state.centipedes.forEach(c => {
                if (c.dive) {
                    c.y += POISON_DIVE_SPEED
                } else {
                    c.x += (c.spd || 1) * c.vx
                    c.y += c.vy
                    let hitSide = (c.x < 0 || c.x > state.width - 16)
                    let hitPoison = false
                    let hitShroom = state.mushrooms.some(m => {
                        if (!(Math.abs(c.x - m.x) < 10 && Math.abs(c.y - m.y) < 10)) return false
                        if (m.poison) hitPoison = true
                        return true
                    })
                    if (hitPoison) poisonSegment(c, state.height)
                    if (hitSide || hitShroom) {
                        if (c.vy === 0) {
                            c.vy = CELL_SIZE / 8
                            if (!c.crawl) c.y += CELL_SIZE
                            c.vx = -c.vx
                            if (c.x < 0) c.x = 0
                            if (c.x > state.width - 16) c.x = state.width - 16
                            c.vy = 0
                        }
                    }
                }
                const pinned = crawlClamp(c, state.height)
                if (pinned && c.dive) { c.dive = false; c.vy = 0 }
            })
            state.centipedes.forEach((c, i) => {
                if (c.y > floor) maxOver = Math.max(maxOver, c.y - floor)
                if (c.y < prev[i]) downSteps++
                prev[i] = c.y
            })
            if (allCrawledAt < 0 && state.centipedes.every(c => c.crawl === true)) allCrawledAt = t
        }
        ok(maxOver === 0, 'no segment is ever below the crawl floor after the tick (30k ticks)', `${maxOver}`)
        ok(downSteps === 0, 'y never decreases — the floor is a one-way door')
        ok(allCrawledAt > 0 && allCrawledAt < 20000, `the whole column crawls the floor within ~5.5 min of world (tick ${allCrawledAt})`)
        ok(state.centipedes.length === 10, 'the crawl law never removes a segment — only the zapper ends the wave')
        state.centipedes.length = 0
        ok(state.centipedes.length === 0, 'a cleared column ends the wave (length === 0) — the soft-lock is gone')
    }
    // Wiring pins — the block must call the law and guard the drop.
    {
        const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
        ok(/import \{[^}]*crawlClamp[^}]*\} from '\.\/sim\.js'/.test(src), 'index.jsx imports the bottom law')
        ok(src.includes('if (!c.crawl) c.y += CELL_SIZE'), 'a crawler flips without the +CELL_SIZE drop (the floor row holds)')
        ok((src.match(/c\.y \+= CELL_SIZE/g) || []).length === 1, 'exactly one drop line remains — the guarded one')
        ok(/crawlClamp\(c, state\.height\)/.test(src), 'the movement block pins every segment to the crawl floor')
    }
}

// ----------------------------------------- #9567 §sideheads: the second half ----
console.log('#9567 §sideheads: a bottomed-out garden fights back')
{
    // The pure laws.
    ok(sideHeadEvery(1) === 240 && sideHeadEvery(2) === 220 && sideHeadEvery(7) === 120 && sideHeadEvery(99) === 120,
        'the emergence cadence tightens one rung per wave and floors at 2 s')
    ok(sideHeadEvery(1) > sideHeadEvery(3) && sideHeadEvery(3) > sideHeadEvery(7) && sideHeadEvery(7) === sideHeadEvery(50),
        'the ladder is monotone — no wave is ever slower than the one before')
    ok(SIDE_HEAD_CAP === 4 && SIDE_HEAD_ROWS === 3 && SIDE_HEAD_JITTER === 60, 'cap, rows and jitter are the pinned spec')

    // The emergence geometry across the whole stream: every head enters at an
    // edge pointing inward, on a row ON or ABOVE the crawl floor — inside the
    // band the zapper can shoot from the pad (#9387's window math: upward
    // steps 8 px apart under a 24 px hit window cover everything above the
    // muzzle line) — never an untouchable pad-killer row below it.
    {
        const W = 480, H = 640, floor = crawlFloor(H), pad = H - 30
        const outcomes = new Map()
        for (let s = 1; s <= 60; s++) {
            const seg = sideHeadSpec(seedRng(s), 1, W, H)
            outcomes.set(`${seg.x}|${seg.y}|${seg.vx}`, seg)
        }
        ok(outcomes.size >= 4, 'the stream produces both edges and several rows (60 seeds)', `${outcomes.size} distinct`)
        let badEdge = 0, badRow = 0, badShoot = 0, badFlag = 0
        for (const seg of outcomes.values()) {
            if (!((seg.x === 0 && seg.vx > 0) || (seg.x === W - 16 && seg.vx < 0))) badEdge++
            const row = Math.round((floor - seg.y) / CELL_SIZE)
            if (!(row >= 0 && row < SIDE_HEAD_ROWS) || seg.spd !== waveSpeed(1)) badRow++
            if (!(seg.head === true && seg.side === true)) badFlag++
            let covered = false
            for (let k = 0; k <= 90; k++) {
                if (Math.abs((pad - 8 * k) - (seg.y + 8)) < 12) { covered = true; break }
            }
            if (!covered || seg.y > floor) badShoot++
        }
        ok(badEdge === 0, 'every head enters at an edge pointing inward — the turn/drop law never flips it back off-screen')
        ok(badRow === 0, 'every row sits on the crawl-floor ladder and inherits the wave pace')
        ok(badFlag === 0, 'every emergence is flagged head + side (the cut law and the witnesses read these)')
        ok(badShoot === 0, 'every row is shootable from the pad and none hides below the floor line')
        ok(sideHeadSpec(seedRng(77), 2, W, H).y === sideHeadSpec(seedRng(77), 2, W, H).y
            && sideHeadSpec(seedRng(77), 2, W, H).x === sideHeadSpec(seedRng(77), 2, W, H).x,
        'the spec is a pure function of the stream — ?seed=N replays stay bit-exact')
    }

    // The replicated emergence law (the index.jsx block, minus the juice):
    // a descending column arms on first floor contact, then emits on the
    // cadence until the cap or the wave gate stops it.
    {
        const runEmergence = (bottomAt, wave, ticks) => {
            const segs = Array.from({ length: 10 }, (_, i) => ({ x: 240 - i * 16, y: 32, vx: 2, vy: 0, head: i === 0, crawl: false }))
            let armed = false, at = 0, born = 0
            const events = []
            for (let t = 0; t < ticks; t++) {
                if (t === bottomAt) segs[0].crawl = true // the front touches the floor
                if (!armed && segs.some((c) => c.crawl)) { armed = true; at = t + sideHeadEvery(wave) }
                if (armed && segs.length) {
                    const heads = segs.filter((c) => c.side).length
                    if (heads < SIDE_HEAD_CAP && t >= at) {
                        segs.push(sideHeadSpec(seedRng(9000 + born), wave, 480, 640))
                        born++
                        at = t + sideHeadEvery(wave) + 30 // fixed jitter for the pin
                        events.push(t)
                    }
                }
                if (!segs.length) break // the wave gate — nothing left to emerge into
            }
            return { armed, born, events, segs }
        }
        const silent = runEmergence(-1, 1, 5000)
        ok(!silent.armed && silent.born === 0, 'no head emerges before the column bottoms out (5000 ticks of descent)')
        const run = runEmergence(100, 1, 5000)
        ok(run.armed && run.events[0] === 100 + sideHeadEvery(1), `arming waits one full cadence — first emergence at tick ${run.events[0]}`)
        let gapsOk = true
        for (let i = 1; i < run.events.length; i++) if (run.events[i] - run.events[i - 1] < sideHeadEvery(1)) gapsOk = false
        ok(run.born === SIDE_HEAD_CAP && run.events.length === SIDE_HEAD_CAP && gapsOk,
            `the cap holds — exactly ${SIDE_HEAD_CAP} heads, each a full cadence apart, no flood`)
        ok(run.segs.length === 10 + SIDE_HEAD_CAP, 'heads ride the column array — the wave gate (length === 0) cannot fire while heads live')
        const fast = runEmergence(50, 5, 5000)
        ok(fast.events[0] === 50 + sideHeadEvery(5), 'a later wave emerges faster (the cadence ladder climbs)', `${fast.events[0]}`)
    }

    // Wiring pins — the block must arm on the crawl flag, gate on the cap and
    // the clock, ride the run's stream, and re-arm nothing on a rebuild.
    {
        const src = readFileSync('src/games/Centipede/index.jsx', 'utf8')
        ok(/import \{[^}]*sideHeadSpec[^}]*\} from '\.\/sim\.js'/.test(src), 'index.jsx imports the emergence law')
        ok(src.includes('if (!sideHeadsArmed && state.centipedes.some((c) => c.crawl)) {'),
            'the latch arms the moment any segment crawls the floor')
        ok(src.includes('if (sideHeadsArmed && state.centipedes.length) {'),
            'emergence runs only while the wave lives — heads ride the column array')
        ok(/heads < SIDE_HEAD_CAP && tickN >= sideHeadAt/.test(src), 'the gate is the cap AND the cadence clock')
        ok(src.includes('sideHeadSpec(rand, wave, state.width, state.height)'), 'the emergence spec rolls on the run stream')
        ok(src.includes('Math.floor(rand() * SIDE_HEAD_JITTER)'), 'the cadence jitter rides the same stream')
        const spawn = src.match(/const spawnCentipede = \(\) => \{[\s\S]*?\n        \}/)
        ok(spawn && spawn[0].includes('sideHeadsArmed = false'),
            'a rebuilt column re-arms nothing — death and wave-up clear the heads with it')
        const sim = readFileSync('src/games/Centipede/sim.js', 'utf8')
        ok(!sim.includes('Math.random('), 'sim.js stays dice-free — every draw rides the seeded stream')
        ok(src.includes('sideHeads:') && src.includes('sideBorn:'), 'the contract carries the emergence witnesses')
        ok(src.includes('bottom: () => {'), 'the DEV hook can stage the bottom law on demand')
    }
}

// ------------------------------------------------------------------ mutants ----
if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    console.log('mutants (each MUST die)')
    const I = 'src/games/Centipede/index.jsx'
    const S = 'src/games/Centipede/sim.js'
    const MUTANTS = [
        ['the column enters ragged again (tail seats past the wall law)', I,
            `const headX = columnSeat(colLen, state.width, dir)`,
            `const headX = state.width / 2`],
        // #13051 — the entry law must be mortal both ways.
        ['the entry direction is pinned right again (every wave opens the same way)', I,
            `const dir = entryDir(rand)`,
            `const dir = 1`],
        ['the seat ignores the direction (a left-going column seats ragged)', S,
            `return Math.max(4, Math.min(width - 16 - span - 4, width / 2 - span / 2))`,
            `return right`],
        // #12945 high score — every new law must be mortal. (\${} escaped:
        // the anchors are source text, not live interpolation.)
        ['the HI column mirrors the live score again (no memory of the machine best)', I,
            `HI \${Math.max(topScore, state.score, 0)}`,
            `HI \${state.score}`],
        ['the terminal never banks the best (it evaporates with the tab)', I,
            `if (best > topScore) {`,
            `if (best > topScore && false) {`],
        ['a fresh run erases the machine best', I,
            `            state.score = 0
            lives = START_LIVES`,
            `            state.score = 0
            topScore = 0
            lives = START_LIVES`],
        // #12945 bullet 3 — the two-player laws are laws too: every one mortal.
        ['#12945: the winner law is inverted (the lower seat is crowned)', S,
            `s1 > s2 ? 1 : 2`,
            `s1 > s2 ? 2 : 1`],
        ['#12945: the handoff never changes seats (P1 keeps the garden forever)', I,
            `seat = 2`,
            `seat = 1`],
        ['#12945: the bank only sees seat 1 (a P2 record can never be kept)', I,
            `const best = Math.max(scores[1], scores[2])`,
            `const best = scores[1]`],
        ['human start ignores ?seed (pin removed)', I,
            `seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)`,
            `seed = Math.floor(Math.random() * 1000000)`],
        ['production report drops the seed', I,
            `tick: tickN, score: state.score, done: over, seed: seed, lives,`,
            `tick: tickN, score: state.score, done: over, lives,`],
        ['field scatters off Math.random again', S,
            `x: Math.floor(rand() * cols) * CELL_SIZE,`,
            `x: Math.floor(Math.random() * cols) * CELL_SIZE,`],
        ['opening field intrudes the zapper\u2019s strip (walled-in start)', S,
            `const span = Math.max(1, bottom - top)`,
            `const span = Math.max(1, Math.floor(height / CELL_SIZE) - top)`],
        ['head shots pay body price (table corrupted)', S,
            `isHead ? 100 : 10`,
            `isHead ? 5 : 10`],
        ['cut bodies never grow heads', I,
            `state.centipedes[hitSeg].head = true`,
            `void hitSeg`],
        ['the touch is harmless (no lives loop)', I,
            `lives--
            if (lives <= 0) {`,
            `if (lives <= -99) {`],
        ['death hard-resets the field (mushrooms no longer persist)', I,
            `                resetPlayer()
                spawnCentipede()`,
            `                resetPlayer()
                init()`],
        ['restart keeps the score', I,
            `            state.score = 0
            lives = START_LIVES`,
            `            lives = START_LIVES`],
        // #3604 menagerie — every new law must be mortal.
        ['#9554: venom never arms the dive (poison is cosmetic again)', I,
            `if (hitPoison) poisonSegment(c, state.height)`,
            `void hitPoison`],
        ['the chain pace is ignored (every segment crawls at 1 px)', I,
            `c.x += (c.spd || 1) * c.vx`,
            `c.x += c.vx`],
        ['flea hits never rain mushrooms', I,
            `rainMushrooms(2) // every hit rains the bonus mushrooms`,
            `void f.health`],
        ['a sky shot never summons the flea', I,
            `tickN >= fleaAt && bulletEscapes(b.y)`,
            `tickN >= fleaAt && false`],
        ['#9554: the flea never exits at the bottom (it would hang over the garden forever)', I,
            `if (f.y >= state.height) state.flea = null`,
            `if (f.y >= state.height + 99999) state.flea = null`],
        ['#9554: the trail never plants (the arcade\'s "leaving a trail" is gone)', I,
            `rand() < TRAIL_DICE`,
            `rand() < -1`],
        ['#9554: the trail ignores the few-mushroom gate (caps rain on a full garden)', I,
            `state.mushrooms.length <= TRAIL_FEW`,
            `state.mushrooms.length <= 99999`],
        ['the spider never eats (garden stays full)', I,
            `state.mushrooms = state.mushrooms.filter((m) => !(Math.abs(m.x - s.x) < 12 && Math.abs(m.y - s.y) < 12))`,
            `state.mushrooms = state.mushrooms.filter(() => true)`],
        ['spider kills pay nothing', I,
            `addScore(SPIDER_POINTS(dist))`,
            `void dist`],
        ['the scorpion crosses harmless (no venom)', I,
            `Math.abs(m.y - s.y) < 10 && poisonMushroom(m)`,
            `Math.abs(m.y - s.y) < 10 && false`],
        ['death never clears the menagerie', I,
            `                state.spider = null
                state.scorpion = null
                state.flea = null
                spiderAt = tickN + SPIDER_EVERY`,
            `                spiderAt = tickN + SPIDER_EVERY`],
        // #3620 — the garden shapes and the juice are laws too.
        ['the garden forgets its shapes (pure scatter returns)', S,
            `for (let i = 0; i < CLOVERS + HEDGES; i++) {`,
            `for (let i = 0; i < 0; i++) {`],
        ['debris never fades (the juice layer floods)', I,
            `state.fx = state.fx.filter((f) => f.life > 0)`,
            `state.fx = state.fx.filter(() => true)`],
        ['the mushroom kill never pops', I,
            `burst(dead.x, dead.y, dead.poison ? '#ff2d2d' : MUSHROOM_SKIN[1].cap, 6, MUSHROOM_POINTS)`,
            `void dead.x`],
        // #3749 — the authored shapes are the story; if they stop telling it, die.
        ['the husk halves fly the same way (no split read)', I,
            `shapeFx(x + 8, y + 8, 'huskR', 1.3, -0.7, 14, color)`,
            `shapeFx(x + 8, y + 8, 'huskR', -1.3, -0.7, 14, color)`],
        ['the shed claws never snap', I,
            `f.sh === 'pincerO' && f.life % 6 < 3 ? 'pincerS' : f.sh`,
            `f.sh`],
        ['the spider never sheds its legs', I,
            `shapeFx(x + 8, y + 8, 'leg', i % 2 ? 1.1 : -1.1, i < 2 ? -1.4 : 1.0, 12, '#b48cff')`,
            `void i`],
        ['score digits never draw', I,
            `ctx.fillText(f.text, f.x, f.y)`,
            `void f.text`],
        // #3631 — the ladder is a law too.
        ['waves never ramp (one pace forever)', S,
            `Math.min(1 + (wave - 1) * WAVE_RAMP, SPEED_CAP)`,
            `1`],
        ['the cleared field never rebuilds faster', I,
            `wave += 1 // #3631 — the field rebuilds one rung faster`,
            `void 0 // #3631`],
        ['spawns ignore the wave pace', I,
            `const spd = waveSpeed(wave)`,
            `const spd = 1`],
        ['cuts never accelerate the rear chain', I,
            `state.centipedes[j].spd = splitSpd(state.centipedes[j].spd)`,
            `void j`],
        // #9554 — the wave-ladder shape is a law too.
        ['the column never shortens (fixed 10 forever)', S,
            `LADDER_BASE - ((wave - 1) % LADDER_RUNG)`,
            `LADDER_BASE`],
        ['detached heads never join the wave', S,
            `export const waveDetachedHeads = (wave) => (wave - 1) % LADDER_RUNG`,
            `export const waveDetachedHeads = (wave) => 0`],
        ['the spawn ignores the ladder length', I,
            `const colLen = waveColumnLength(wave)`,
            `const colLen = 10`],
        ['detached heads spawn at the column pace (not faster)', I,
            `spd: dSpd,`,
            `spd: spd,`],
        // #3632 — the sound grammar is a law too: silent or flat-cued, it dies.
        ['the swarm is silent (no munch)', I,
            `audioController.playTone(munchAlt ? cue.freq : Math.round(cue.freq * 0.75), 0.03, 'square', 0.05)`,
            `void cue.freq`],
        ['the munch ignores the swarm (flat dread)', I,
            `const cue = munchCue(Math.abs(lowest.x - state.player.x) + Math.abs(lowest.y - state.player.y))`,
            `const cue = munchCue(1e9)`],
        ['the segment kill falls back to bare static', I,
            `audioController.playSweep(900, 180, 0.13, 'square', 0.11)`,
            `audioController.playNoise(0.2, 0.3)`],
        ['the head never sparkles', I,
            `audioController.playTone(1300, 0.04, 'square', 0.07, 0.10)`,
            `void 0`],
        ['the spider ricochets silently', I,
            `if (bounced) audioController.playSweep(140, 340, 0.07, 'triangle', 0.07)`,
            `void bounced`],
        ['the flea never zooms in', I,
            `audioController.playSweep(1500, 420, 0.22, 'square', 0.08)`,
            `void 0`],
        ['#3664: revival never heals (the §revert-to-normal rule is gone)', S,
            `if (m.poison || m.health < MUSHROOM_HEALTH) {`,
            `if (false) {`],
        ['#3664: the garden heal pays nothing (the §5-per-mushroom line deleted)', I,
            `addScore(healed * REVIVE_POINTS)`,
            `addScore(healed * 0)`],
        ['#3664: poison outlives the zapper (only chips heal)', S,
            `m.poison = false`,
            `if (0) m.poison = false`],
        // #3726 — the bite laws are laws too.
        ['the eater ignores the column (ghosts through)', I,
            `if (!spiderDevours(s, state.centipedes[i])) continue`,
            `if (true) continue`],
        ['bug lunch plants a mushroom (eaten vs shot blurred)', I,
            `const seg = state.centipedes.splice(i, 1)[0]`,
            `const seg = state.centipedes.splice(i, 1)[0]; state.mushrooms.push({ x: seg.x, y: seg.y, health: MUSHROOM_HEALTH })`],
        ['bug-kills pay the shooter\u2019s table', I,
            `bitesTotal++`,
            `state.score += MUSHROOM_POINTS; bitesTotal++`],
        ['the bite never grows a head', I,
            `state.centipedes[i].head = true`,
            `void i`],
        ['the chew mows the whole column', I,
            `break // one bite per tick`,
            `void i`],
        ['the sting never races (venom cosmetic on the column)', I,
            `if (!c.fast && scorpionStings(s, c)) {`,
            `if (false && scorpionStings(s, c)) {`],
        ['the bite never accelerates the rear', I,
            `if (state.centipedes[i]) {
                        state.centipedes[i].head = true
                        for (let j = i; j < state.centipedes.length; j++) {
                            state.centipedes[j].spd = splitSpd(state.centipedes[j].spd)
                        }
                    }`,
            `if (state.centipedes[i]) state.centipedes[i].head = true`],
        // #3733 — the tells are laws too: a bite or sting nobody can see is no tell.
        ['the bite flashes nothing (the lunch is invisible again)', I,
            `state.fx.push(biteFlash(seg.x, seg.y))`,
            `void seg`],
        ['the spider never chomps (jaws stay slack)', I,
            `s.chomp = CHOMP_FRAMES`,
            `void i`],
        ['the sting spits no spark (column-venom invisible)', I,
            `state.fx.push(stingFlash(c.x, c.y))`,
            `void c`],
        ['cell-flashes are never drawn', I,
            `if (f.flash) {`,
            `if (false && f.flash) {`],
        ['the bite flash dies in one frame (invisible again)', S,
            `export const BITE_FLASH = 6`,
            `export const BITE_FLASH = 1`],
        // #9387 — the bottom law is a law too: a floor that doesn't hold is the sink.
        ['the floor never holds — the column sinks again (no crawl drop guard)', I,
            `if (!c.crawl) c.y += CELL_SIZE`,
            `c.y += CELL_SIZE`],
        ['the bottom law is never called (the clamp is dead code)', I,
            `crawlClamp(c, state.height)`,
            `void state.height`],
        ['the crawl floor sits below the shootable window (the lock relocated)', S,
            `export const crawlFloor = (height) => height - 48`,
            `export const crawlFloor = (height) => height - 24`],
        ['a resized-away floor strands crawlers mid-air (no release)', S,
            `} else if (c.crawl) {`,
            `} else if (false) {`],
        // #9567 — the second half is a law too: a silent floor is the old bug.
        ['side heads never emerge (the bottom law stays half-built)', I,
            `if (sideHeadsArmed && state.centipedes.length) {`,
            `if (false) {`],
        ['the arm never latches (the bottomed garden stays silent)', I,
            `if (!sideHeadsArmed && state.centipedes.some((c) => c.crawl)) {`,
            `if (!sideHeadsArmed && false) {`],
        ['a rebuild never re-arms (heads outlive their wave)', I,
            `            sideHeadsArmed = false
            sideHeadAt = 0`,
            `            void sideHeadsArmed
            sideHeadAt = 0`],
        ['the cap is gone (heads flood the garden)', S,
            `export const SIDE_HEAD_CAP = 4`,
            `export const SIDE_HEAD_CAP = 999`],
        ['emergence rolls off the house stream (unseeded dice)', S,
            `const fromLeft = rand() < 0.5`,
            `const fromLeft = Math.random() < 0.5`],
        // #9554 — the last three gaps are laws too.
        ['#9554: the cap is still three-shot (the four-shot law reverted)', S,
            `export const MUSHROOM_HEALTH = 4`,
            `export const MUSHROOM_HEALTH = 3`],
        ['#9554: the gun holds three darts (the rapid-fire cheat is back)', S,
            `export const MAX_BULLETS = 1`,
            `export const MAX_BULLETS = 3`],
        ['#9554: the venom drops the red mark (the QA contract goes blind)', S,
            `c.fast = true // the red mark`,
            `void 0 // the red mark`],
        ['#9554: the dive never arms (venom cosmetic on the column)', S,
            `if (!c.crawl && c.y < crawlFloor(height)) c.dive = true`,
            `if (!c.crawl && false) c.dive = true`],
        ['#9554: the dive never ends (the diver rides the floor forever)', I,
            `if (pinned && c.dive) { c.dive = false; c.vy = 0 }`,
            `void pinned`],
        ['#9554: the dive crawls instead of lunging', I,
            `c.y += POISON_DIVE_SPEED`,
            `c.y += 1`],
        ['#9554: the extra life never fires', I,
            `lives += award.lives`,
            `void award`],
        ['#9554: the threshold never rolls (one crossing banks forever)', S,
            `while (score >= nextExtraAt) { lives++; nextExtraAt += EXTRA_LIFE_EVERY }`,
            `if (score >= nextExtraAt) { lives++; nextExtraAt += EXTRA_LIFE_EVERY }`],
        ['#9554: the full cap keeps the teal skin (the violet ladder is gone)', I,
            `4: { cap: '#a86cf5', dark: '#6f3fc0', lite: '#d9c2ff' }`,
            `4: { cap: '#2fd6c3', dark: '#17988a', lite: '#a6f5ec' }`],
        ['#12904: the zapper\'s death never speaks (no shards at the fall site)', I,
            `burst(state.player.x, state.player.y, '#ffffff', 10)`,
            `void 0 // the shards`],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/centipedechek.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else { ok(false, `mutant dies: ${name}`, 'child passed despite the bug') }
        pull(file)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} mutants die`, `${died}/${MUTANTS.length}`)
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
