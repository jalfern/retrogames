// PAC-MAN player movement — the arcade input rules, pure and Node-testable.
//
// #472: the original decode read the one pad's axes in a fixed priority
// (up > down > left > right), so a held diagonal kept ONE axis: heading up or
// down, the horizontal pre-turn was lost, and a turn could only ever start
// exactly on a tile centre. The classic rules this module implements:
//
//   * a held DIAGONAL means "keep my heading, pre-turn the other axis" —
//     the along-axis keeps the heading, the other axis is the buffered turn,
//   * a tap or hold is BUFFERED until the first opening in that direction
//     (or until a newer input replaces it),
//   * a 180 is instant, anywhere in the tile,
//   * cornering: the buffered turn starts a few px (CORNER) BEFORE the tile
//     centre, not on it.
//
// The module owns the maze, the tile-lookup and one fixed tick of the player.
// Ghosts, sound and drawing stay in the component; it calls stepPlayer once
// per tick with the pad's held directions and plays the returned event.

export const CELL_SIZE = 16
export const TUNNEL_ROW = 14
// arcade cornering: the turn may start this many px before the tile centre
export const CORNER_PX = 4
export const CORNER = CORNER_PX / CELL_SIZE

// The power pellet is 600 ticks of scared ghosts. The arcade keeps them solid
// blue for the bulk of that and only flashes white in the final seconds to warn
// the power is expiring — a two-stage tell, not a constant strobe. Driven by the
// world timer (powerTimer), never wall-clock, so a clock-driven harness sees both
// stages at deterministic ticks (pacmancheck gates this). (#1508)
export const POWER_TICKS = 600
export const SCARED_FLASH_AT = 180
export const SCARED_BLINK = 20
export function scaredSkin(powerTimer) {
    if (powerTimer > SCARED_FLASH_AT) return 'blue'
    return Math.floor(powerTimer / SCARED_BLINK) % 2 === 0 ? 'blue' : 'white'
}

// 0: Path, 1: Wall Block, 2: Dot, 3: Power, 4: Ghost-house Door
export const MAP = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
    [1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 1],
    [1, 3, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 3, 1],
    [1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 1],
    [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
    [1, 2, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 1],
    [1, 2, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 1],
    [1, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 1],
    [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 2, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 1, 0, 0, 4, 4, 0, 0, 1, 0, 1, 1, 2, 1, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 2, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 2, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 2, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 2, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 2, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 2, 1, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 2, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 2, 1, 1, 1, 1, 1, 1],
    [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
    [1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 1],
    [1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 1],
    [1, 3, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 0, 0, 2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 3, 1],
    [1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1],
    [1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1],
    [1, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 1],
    [1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
    [1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
    [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
]

export const ROWS = MAP.length
export const COLS = MAP[0].length

// ---------------------------------------------------------------------------
// PROGRESSION (#3661) — the arcade escalates as the player climbs. The LAWS are
// sourced (Wikipedia, "Pac-Man" gameplay: ghosts become faster as the game
// progresses; ghosts become slower entering/exiting the warp tunnels; the
// energizers' effect decreases in duration, eventually disappearing entirely;
// a fruit bonus appears after a number of dots; levels are marked by fruit
// icons). The exact rates, thresholds and the fruit value table are THIS REPO's
// pinned spec, in the centipede #3631 tradition: dice-free constants, so
// `?seed=N` replay determinism holds and round 1 below 700 points outside the
// tunnels is byte-identical to the pre-#3661 game. pacmancheck §progression
// gates the ladder, the monotone law, the tunnel span and the round-1 identity.
// ---------------------------------------------------------------------------

// Score stages (the classic 80/75 → 85/80 → 90/85 → 95/90 % table, mapped onto
// this repo's speeds: pac 0.15 = 80 %, ghost base = each ghost's own 75 %).
export const SPEED_STAGES = [
    { at: 0, pac: 0.15, ghost: 1.0 },     // stage 1 — today's baseline, unchanged
    { at: 700, pac: 0.16, ghost: 1.067 }, // 85 % / 80 %
    { at: 2000, pac: 0.169, ghost: 1.133 }, // 90 % / 85 %
    { at: 5000, pac: 0.178, ghost: 1.2 }, // 95 % / 90 %
]
export function speedStage(score) {
    const s = score || 0
    let stage = 0
    for (let i = 0; i < SPEED_STAGES.length; i++) if (s >= SPEED_STAGES[i].at) stage = i
    return stage
}
export function pacSpeedForScore(score) {
    return SPEED_STAGES[speedStage(score)].pac
}

// #3679 — the attract autopilot's panic horizon must track the #3661 ladder.
// The fixed 8-tile radius predates the ghost lift: at stage 4 the ghosts close
// at ×1.2 and a panic that starts 8 tiles out arrives too late (measured
// 10.3 deaths/min vs a 3.1/min stage-0 baseline, pacwatchdrive). The horizon
// widens 2 tiles per stage; stage 0 keeps the old 8 exactly. Ghost rates are
// untouched — the pinned #3661 spec is the law.
export function watchHorizon(stage) {
    return 8 + 2 * (stage || 0)
}

// ---------------------------------------------------------------------------
// CRUISE ELROY (#9546) — the Dossier's red surge: Blinky alone outpaces the
// pack while he is HUNTING, once the board's remaining dots fall under the
// round's threshold. The #3661 ladder lifts every ghost equally; this is the
// one ghost-specific lift, and it is the end-of-level pressure a veteran
// expects. The exact machine table is UNVERIFIED in-repo (the same stance as
// FRUIT's value table and the 1UP chime): this repo pins its own spec, in the
// #3631 tradition — round 1 surges with 24 dots left, the threshold tightens
// one dot per round, floor 8, so the surge stays an end-of-level event on
// every round. Dice-free and pure: no rand draw, so the seed stream stands;
// and below 700 points at most 70 pellets are gone (≥170 left), far above any
// threshold, so the round-1 identity floor is untouched.
// ---------------------------------------------------------------------------
export const ELROY_ROUND1_DOTS = 24
export const ELROY_FLOOR_DOTS = 8
export const ELROY_FACTOR = 1.25 // +25 % — clears the pack (0.06–0.075), never past Pac-Man (0.15)
export function elroyThreshold(round) {
    const r = Math.max(1, round || 1)
    return Math.max(ELROY_FLOOR_DOTS, ELROY_ROUND1_DOTS - (r - 1))
}
export function elroyActive(g, gs) {
    const left = gs.dotsLeft || 0
    return g.type === 'blinky' && g.state === 'chase' && left > 0 && left <= elroyThreshold(gs.round)
}

// Ghosts crawl on the tunnel mouths — row 14 OUTSIDE the ghost-house walls
// (x ≤ 9 / x ≥ 18). The house interior (x 11–16) is not a tunnel.
export const TUNNEL_X_MAX = 9
export const TUNNEL_X_MIN = 18
export function ghostSlowsAt(x, y) {
    return y === TUNNEL_ROW && (x <= TUNNEL_X_MAX || x >= TUNNEL_X_MIN)
}

// #3677 item 1: tunnel-crawl audio. The half-speed law above is otherwise only
// visible; this pure tracker tells the component when to pulse a low rumble —
// on the tick a ghost ENTERS the crawl zone, then every RUMBLE_PULSE ticks
// while at least one ghost stays in (the bursts are ~0.5 s, so the crawl reads
// as a sustained rumble). Ghost state is untouched and no dice roll here: the
// round-1 identity pins and the seeded stream stay byte-identical.
export const RUMBLE_PULSE = 30 // 0.5 s at the fixed 60 Hz timestep
export function makeTunnelRumble() {
    return { crawling: false, cd: 0 }
}
export function stepTunnelRumble(tr, ghosts) {
    const now = ghosts.some(g => ghostSlowsAt(Math.round(g.x), Math.round(g.y)))
    if (tr.cd > 0) tr.cd--
    let fire = false
    if (now && (!tr.crawling || tr.cd <= 0)) {
        fire = true
        tr.cd = RUMBLE_PULSE
    }
    tr.crawling = now
    return fire
}

// ------------------------------------------------------------- the siren ----
// #9377 — the arcade's background voice: the warble the maze hums between
// cues. An oscillating two-tone whose pitch AND tempo climb as the dots run
// out, a faster fright band while the energizer burns, and silence once every
// ghost has been eaten (eyes on the road home). Laws sourced to the Pac-Man
// Dossier (siren pitch/tempo with the dot count, the fright tone, the silence
// with all ghosts eaten); the exact bands and cadence are this repo's pinned
// spec. Pure + dice-free like the #3677 rumble: the component answers each
// fire with a short sweep — the sim, the seed stream and the hash never see
// it, so the round-1 identity floor stands.
export const SIREN_PULSE_FULL = 26    // ticks between warble halves, full board
export const SIREN_PULSE_EMPTY = 10   // …empty board (the tempo law)
export const SIREN_FREQ_LOW = 170     // Hz, full board (the pitch law)
export const SIREN_FREQ_HIGH = 430    // Hz, empty board
export const SIREN_FREQ_FRIGHT = 520  // Hz, the fright band
export const TOTAL_PELLETS = MAP.flat().filter(v => v === 2 || v === 3).length

export function makeSiren() {
    return { cd: 0, up: true, mode: 'silent' }
}

// the eaten fraction 0..1 — the single axis every law below reads
export function sirenEaten(dotsLeft, dotsTotal) {
    const t = dotsTotal > 0 ? dotsLeft / dotsTotal : 1
    return Math.max(0, Math.min(1, 1 - t))
}

// silent once every ghost is eyes; the fright band while the energizer burns;
// the climb warble in between
export function sirenMode(dotsLeft, power, hunting) {
    if (!hunting) return 'silent'
    return power > 0 ? 'fright' : 'normal'
}

export function sirenPulseEvery(dotsLeft, dotsTotal, mode) {
    const e = sirenEaten(dotsLeft, dotsTotal)
    const every = Math.round(SIREN_PULSE_FULL - (SIREN_PULSE_FULL - SIREN_PULSE_EMPTY) * e)
    return mode === 'fright' ? Math.max(4, Math.round(every * 0.6)) : every
}

export function sirenFreq(dotsLeft, dotsTotal, mode, round) {
    const e = sirenEaten(dotsLeft, dotsTotal)
    const lift = 1 + 0.05 * Math.max(0, (round || 1) - 1) // the arcade's per-level base
    if (mode === 'fright') return Math.round(SIREN_FREQ_FRIGHT * lift)
    return Math.round((SIREN_FREQ_LOW + (SIREN_FREQ_HIGH - SIREN_FREQ_LOW) * e) * lift)
}

// one call per world tick; {mode, up, freq, every} on a pulse tick, null
// otherwise. `up` alternates so the component can warble two tones.
export function stepSiren(tr, st) {
    const mode = sirenMode(st.dotsLeft, st.power, st.hunting)
    tr.mode = mode
    if (mode === 'silent') { tr.cd = 0; return null }
    if (tr.cd > 0) tr.cd--
    if (tr.cd > 0) return null
    const every = sirenPulseEvery(st.dotsLeft, st.dotsTotal, mode)
    tr.cd = every
    tr.up = !tr.up
    return { mode, up: tr.up, freq: sirenFreq(st.dotsLeft, st.dotsTotal, mode, st.round), every }
}

// Energizer duration decays with the round and vanishes entirely from round 14
// (the pellet still scores — the fright does not come back). Round 1 = the old
// POWER_TICKS exactly.
export function energizerTicks(round) {
    const r = Math.max(1, round || 1)
    if (r >= 14) return 0
    return Math.max(120, POWER_TICKS - (r - 1) * 100) // 600, 500, 400, 320…
}

// #5087 — THE ENERGIZER BITES. In the arcade, eating an energizer turns the
// tables instantly: every ghost already on the board flips on the spot (it
// mirrors the player's own instant-180 law #472 — swap the tile reference when
// mid-tile, mirror the progress, position preserved, tunnel wrap honoured).
// Ghosts still in the pen, in the door funnel, or already dead are untouched,
// and a ghost inside the warp tunnel is direction-locked — the tunnel law
// ./move already applies to its crawl: a crawling ghost keeps its heading
// until it leaves the tunnel. Every other outside ghost turns scared (blue,
// edible). Pure and dice-free: the seed stream and the round-1 identity pins
// are untouched; the component calls this the tick the pellet is eaten.
export function frighten(ghosts) {
    for (const g of ghosts) {
        if (g.state === 'pen' || g.state === 'exiting' || g.state === 'dead') continue
        g.state = 'scared'
        const d = g.nextDir
        if (!d || (d.x === 0 && d.y === 0)) continue // not committed to a heading yet
        if (ghostSlowsAt(Math.round(g.x), Math.round(g.y))) continue // locked in the tunnel
        if (g.progress > 0) {
            g.x += d.x
            g.y += d.y
            g.progress = 1 - g.progress
        }
        if (g.x <= -1) g.x = COLS - 1
        else if (g.x >= COLS) g.x = 0
        g.nextDir = { x: -d.x, y: -d.y }
    }
}

// #5087: the escalating ghost chain. The arcade pays 200/400/800/1600 for
// ghosts eaten in one frighten window — double the last ghost, capped at the
// top rung — and the counter lives with the energizer: a fresh pellet and a
// death reset it (wired in index.jsx, the arithmetic pinned here). The chain
// is what makes the arcade's 3000-point energizer combination add up; rule
// three of #5087 (the house opens blue, in stepGhost) makes it reachable.
export const GHOST_CHAIN = [200, 400, 800, 1600]
export function makeGhostChain() { return { n: 0 } }
export function ghostChainEat(tr) {
    const pts = GHOST_CHAIN[Math.min(tr.n, GHOST_CHAIN.length - 1)]
    tr.n++
    return pts
}
export function ghostChainReset(tr) { tr.n = 0 }

// #5095 item 2: the kill tone climbs with the chain. The arcade raises the
// pitch with each ghost eaten inside one frighten window; FRUIT_TONES above is
// the in-repo precedent for value-keyed audio. Rung 1 keeps the classic 800 Hz
// first bite (the pre-#5095 tone), each rung has its own pitch, and the cap
// rung keeps the top tone — the fifth ghost sounds like the fourth. Pure: the
// component asks for a pitch, the sim never sees audio.
export const GHOST_EAT_TONES = [800, 1000, 1250, 1600]
export function ghostEatTone(rung) {
    return GHOST_EAT_TONES[Math.max(0, Math.min(rung, GHOST_EAT_TONES.length - 1))]
}

// #9628: THE 1UP — the arcade's default dip-switch pays one extra life at
// 7,000 points: the moment a game's score REACHES the threshold, the cabinet
// grants a fourth wedge with its chime, once per game. The law is the
// crossing (`score >= threshold`, never yet paid) — a dot, a fruit or a big
// chain that carries the score over the line all pay it, and the award never
// repeats for the rest of the game. The human-start door re-arms the tracker
// with the fresh run (index.jsx); rounds within one game never re-arm it —
// the score, and with it the paid flag, rides through the ladder. The chime's
// exact arcade pitches stay UNVERIFIED in-repo (the same stance as
// GHOST_EAT_TONES: the ladder is this repo's pinned spec).
export const EXTRA_LIFE_SCORE = 7000
export const EXTRA_LIFE_TONES = [1047, 1568] // C6 → G6: a crisp rising pay chirp
export function makeExtraLife() { return { awarded: false } }
export function stepExtraLife(tr, score) {
    if (tr.awarded || (score || 0) < EXTRA_LIFE_SCORE) return false
    tr.awarded = true
    return true
}
export function resetExtraLife(tr) { tr.awarded = false }

// ---- two-player ALTERNATE (#9546 round 4) --------------------------------
// The cabinet's second coin slot: P1 rides the run; on P1's last death the
// seat passes to P2 with a fresh set of lives on the SAME maze — the score
// and the dots carry; the ride ends on P2's last death. Pure seat law: the
// lives counter, the keyboard seats and the announce stay in the shell.
export const ALTERNATE_LIVES = 3 // the cabinet's default set, per seat
export function makeAlternate() { return { on: false, turn: 1 } }
export function alternateJoin(alt) { alt.on = true; alt.turn = 1 }
export function resetAlternate(alt) { alt.on = false; alt.turn = 1 }
export function alternateDeath(alt) {
    if (!alt.on) return 'over' // one player: the last life ends the ride
    if (alt.turn === 1) { alt.turn = 2; return 'p2' }
    return 'over' // P2's last death ends the ride
}

// ---------------------------------------------------------------------------
// FRUIT (#1517, stage-keyed #3661) — the arcade drops bonus fruit twice per
// stage: it appears the moment Pac-Man eats the 70th and 170th pellet (of 240),
// sits just below the ghost house for ~10 s (600 fixed ticks), blinks near the
// end, then vanishes. The KIND and its value follow the round: cherry 100 (r1),
// strawberry 300 (r2), peach 500 (r3–4), galaxian 1000 (r5–6), bell 2000
// (r7–8), key 5000 (r9–10), then the bell/key pair cycles (the commonly
// published arcade table; the exact machine table is UNVERIFIED in-repo).
// The timer is WORLD ticks — never wall-clock — so the harness sees the blink
// phase and the lifetime exactly (AGENTS rule: waits/budgets are world seconds).
// Pure + Node-testable: pacmancheck gates thresholds, lifetime, eating and the
// maze placement.
// ---------------------------------------------------------------------------
export const FRUIT_TICKS = 600            // ~10 s at the fixed 60 Hz timestep
export const FRUIT_BLINK = 120          // blink for the last 2 s before expiry
export const FRUIT_AT = [70, 170]       // pellet counts that drop the fruit
// tile just below the ghost house, on the open corridor under it (arcade spot,
// mapped onto this maze; pacmancheck asserts it is open floor)
export const FRUIT_POS = { x: 13, y: 17 }

// first round that shows each kind (rounds between entries keep the previous
// kind — peach covers 3–4, galaxian 5–6, bell 7–8, key 9–10)
export const FRUIT_TABLE = [
    { at: 1, kind: 'cherry', points: 100 },
    { at: 2, kind: 'strawberry', points: 300 },
    { at: 3, kind: 'peach', points: 500 },
    { at: 5, kind: 'galaxian', points: 1000 },
    { at: 7, kind: 'bell', points: 2000 },
    { at: 9, kind: 'key', points: 5000 },
]
export function fruitForRound(round) {
    const r = Math.max(1, round || 1)
    if (r >= 11) {
        return Math.floor((r - 11) / 2) % 2 === 0
            ? { kind: 'bell', points: 2000 }
            : { kind: 'key', points: 5000 }
    }
    let pick = FRUIT_TABLE[0]
    for (const f of FRUIT_TABLE) if (r >= f.at) pick = f
    return pick
}

export function makeFruitTracker() {
    return { pellets: 0, dropped: 0, fruit: null }
}

// One tick of the fruit state machine.
// ate     : true when THIS tick consumed a pellet (dot or power)
// pacPos  : Pac-Man's current tile { x, y } (rounded)
// round   : stage number (default 1 — pre-#3661 callers keep cherry behaviour)
// returns fruit points scored this tick (0 when nothing happens).
export function stepFruit(tr, ate, pacPos, hooks = {}, round = 1) {
    if (ate) {
        tr.pellets++
        if (!tr.fruit && tr.dropped < FRUIT_AT.length && tr.pellets >= FRUIT_AT[tr.dropped]) {
            tr.dropped++
            const pick = fruitForRound(round)
            tr.fruit = { x: FRUIT_POS.x, y: FRUIT_POS.y, timer: FRUIT_TICKS, kind: pick.kind, points: pick.points }
            hooks.drop?.()
            return 0 // the drop tick does not also age the fruit
        }
    }
    if (!tr.fruit) return 0
    tr.fruit.timer--
    if (pacPos && Math.round(pacPos.x) === tr.fruit.x && Math.round(pacPos.y) === tr.fruit.y) {
        const paid = tr.fruit.points
        const kind = tr.fruit.kind
        tr.fruit = null
        hooks.eat?.(kind) // #3667 item 2: the cue follows the KIND, not one fixed jingle
        return paid
    }
    if (tr.fruit.timer <= 0) tr.fruit = null
    return 0
}

export const cloneMap = () => MAP.map(row => [...row])

// ---------------------------------------------------------------------------
// FRUIT EAT CUES (#3667 item 2) — the arcade's bonuses ring a rising arpeggio
// and the big ones ring longer. The round-1 cherry keeps the EXACT old two-tone
// (identity floor); every higher kind adds notes and climbs higher, so a 5000
// key can never sound like a 100 cherry. Monotone law (checked in pacmancheck):
// note count and top pitch never fall as the value rises.
// ---------------------------------------------------------------------------
export const FRUIT_TONES = {
    cherry: [1200, 1600],
    strawberry: [1200, 1600, 2000],
    peach: [1300, 1750, 2200, 2650],
    galaxian: [1400, 1900, 2400, 2900],
    bell: [1500, 2000, 2500, 3000, 3500],
    key: [1700, 2200, 2700, 3200, 3700, 4200],
}
export function fruitEatTones(kind) {
    return FRUIT_TONES[kind] || FRUIT_TONES.cherry
}

// ---------------------------------------------------------------------------
// ROUND CLEAR + INTERMISSION BRIEF (#3667 item 1) — when the last pellet and
// energizer go, the town FREEZES (a maze flash, the arcade's between-screen
// beat), then screens a wordless comic short: our Pac runs down Blinky, hops
// the tripped ghost, and coasts off while the chaser rights himself and gives
// chase again. The arcade ran a story screen after EVERY level, and so do we
// (#12400: the old r1-r2 cutoff was the gap — the short now rides the whole
// run). Everything is scripted by WORLD ticks — dice-free, so the seed stream
// rides through untouched and `?seed=N` replays include the brief. The actors
// are our own drawn glyphs; no original artwork is copied.
// ---------------------------------------------------------------------------
export const CLEAR_FREEZE = 90                 // maze flash before the lift (~1.5 s)
export const BRIEF_TICKS = 360                 // one intermission short (~6 s)

export function mazeCleared(map) {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (map[r][c] === 2 || map[r][c] === 3) return false
        }
    }
    return true
}

export function briefForRound(round) {
    // Every round earns the short — the arcade's story screen ran after every
    // level, not just the first two (#12400). The round keys the panel cycle
    // (#12429): intermissionVariant(round) picks which short rides the clear.
    return round >= 1
}

// ---------------------------------------------------------------------------
// #12429: the panel cycle. The arcade ran roughly ten different story screens
// between levels so the run never repeated the same panel; ours keys FOUR
// panels off the round — ((round - 1) % 4): round 1 keeps the classic hop
// (the first-run identity), then the stumble, the power reversal and the
// text story screen (#12434 gap 1, scout-named) ride in rotation. Every
// panel is a pure tick-scripted frame set — WORLD ticks only, dice-free, so
// ?seed=N replays include the panel and pacmancheck can pin every beat.
// intermissionFrame(t) with no variant IS the classic hop, byte-identical —
// the identity floor the pre-#12429 pins read.
// ---------------------------------------------------------------------------
export function intermissionVariant(round) {
    return ((round - 1) % 4 + 4) % 4
}

// Scene frame — pure, deterministic, u clamped to 0..1. All coords are
// fractions of the draw box (the component maps them to the maze canvas).
// Panel 0 beats: chase (Blinky outruns and fades), leap (Pac arcs over the
// tumbling ghost at hop=1), run (Pac ahead; Blinky up and chasing — endless).
// Panel 1 beats: sprint, stumble (Blinky trips flat early, Pac leaps over
// him), limp (Blinky crawls after while Pac coasts off) — a night run.
// Panel 2 beats: taunt (Pac strolls to mid-road), charge (Blinky charges him
// blind), flee (Blinky eats the energizer in his path, turns blue and panics
// right while Pac gives chase).
// Panel 3 (#12434 gap 1): the text story screen — the era's cabinets led with
// type between levels. Four lines in the run's own voice, revealed on the
// world clock; the actors rest and the type IS the panel. Pure: u only.
export function intermissionFrame(t, variant = 0) {
    const u = Math.min(1, Math.max(0, t / BRIEF_TICKS))
    if (variant === 1) return stumbleFrame(u, t)
    if (variant === 2) return reversalFrame(u)
    if (variant === 3) return storyFrame(u)
    let blinkyX
    if (u < 0.45) blinkyX = 0.18 + (u / 0.45) * 0.46
    else if (u < 0.68) blinkyX = 0.64
    else blinkyX = 0.64 + ((u - 0.68) / 0.32) * 0.30
    const blinkyTilt = u >= 0.45 && u < 0.68 ? 1 : 0
    let pacX
    if (u < 0.5) pacX = 0.04 + (u / 0.5) * 0.41
    else if (u < 0.68) pacX = 0.45 + ((u - 0.5) / 0.18) * 0.27
    else pacX = 0.72 + ((u - 0.68) / 0.32) * 0.23
    let hop = 0
    if (u >= 0.5 && u < 0.68) hop = Math.sin(((u - 0.5) / 0.18) * Math.PI)
    const phase = u < 0.5 ? 'chase' : u < 0.68 ? 'leap' : 'run'
    const stars = blinkyTilt === 1 && Math.floor(t / 8) % 2 === 0 // tick-twinkle, no dice
    return { pacX, hop, blinkyX, blinkyTilt, stars, phase }
}

// Panel 1 — the stumble & limp. Pure: u and t only, no dice.
function stumbleFrame(u, t) {
    let blinkyX
    let blinkyTilt = 0
    if (u < 0.30) blinkyX = 0.18 + (u / 0.30) * 0.52 // sprint ahead
    else if (u < 0.55) { blinkyX = 0.70; blinkyTilt = 1 } // trips, flat on his side
    else if (u < 0.62) blinkyX = 0.70 + ((u - 0.55) / 0.07) * 0.08 // rights himself
    else blinkyX = 0.78 + ((u - 0.62) / 0.38) * 0.10 // the limp crawl
    let pacX
    let hop = 0
    if (u < 0.42) pacX = 0.04 + (u / 0.42) * 0.51
    else if (u < 0.58) { // the leap over the stumbling ghost
        const k = (u - 0.42) / 0.16
        pacX = 0.55 + k * 0.25
        hop = Math.sin(k * Math.PI)
    } else pacX = 0.80 + ((u - 0.58) / 0.42) * 0.15 // coast off
    const phase = u < 0.30 ? 'sprint' : u < 0.55 ? 'stumble' : 'limp'
    const stars = blinkyTilt === 1 && Math.floor(t / 8) % 2 === 0 // tick-twinkle, no dice
    return { pacX, hop, blinkyX, blinkyTilt, stars, phase, night: 1, ghostDir: 1 }
}

// Panel 2 — the power reversal. Pure: u only, no dice.
function reversalFrame(u) {
    const pellet = u < 0.50 ? 1 : 0 // the energizer waits until mid-short
    const pelletPulse = 0.5 + 0.5 * Math.sin((u * BRIEF_TICKS) / 6) // pulsed off CLAMPED time — the tail clamp stays identical
    let blinkyX
    let scared = 0
    if (u < 0.50) blinkyX = 0.95 - (u / 0.50) * 0.43 // charge left, blind
    else { scared = 1; blinkyX = 0.52 + ((u - 0.50) / 0.50) * 0.46 } // panic right
    let pacX
    let hop = 0
    if (u < 0.38) pacX = 0.06 + (u / 0.38) * 0.29 // the stroll to mid-road
    else if (u < 0.54) { // the hop over the pellet — airborne as Blinky reaches it
        const k = (u - 0.38) / 0.16
        pacX = 0.35 + k * 0.27
        hop = Math.sin(k * Math.PI)
    } else pacX = 0.62 + ((u - 0.54) / 0.46) * 0.24 // give chase
    const phase = u < 0.38 ? 'taunt' : u < 0.50 ? 'charge' : 'flee'
    const ghostDir = u < 0.50 ? -1 : 1
    return { pacX, hop, blinkyX, blinkyTilt: 0, stars: 0, phase, scared, pellet, pelletPulse, ghostDir }
}

// Panel 3 — the text story screen (#12434 gap 1). Pure: u only, no dice.
// The story count reveals the four lines in order (a line per quarter of the
// short); the actors keep in-box coords so the generic frame pins hold, but
// the draw pass lets the type carry the panel — no road, no leap.
function storyFrame(u) {
    const story = u < 0.25 ? 1 : u < 0.5 ? 2 : u < 0.75 ? 3 : 4
    const pacX = 0.10 + u * 0.24
    const blinkyX = pacX + 0.42
    return { pacX, hop: 0, blinkyX, blinkyTilt: 0, stars: 0, phase: 'story', story, ghostDir: 1 }
}


// The spawn sits on the two-tile gap under the ghost house (the classic
// position), snapped to a tile centre so the tile+progress invariant holds —
// the old 13.5 start cost a half-cell hitch on the first step.
export function makePacman() {
    return {
        x: 14, y: 23,
        dir: { x: -1, y: 0 },
        nextDir: { x: -1, y: 0 },
        progress: 0,
        speed: 0.15,
        poweredUp: false,
        powerTimer: 0
    }
}

// Can a player leave tile (x, y) in direction d? The tunnel row wraps; the
// ghost-house door (4) is solid for the player. Dimensions come from the map
// (not the module maze) so pacmancheck's alternate mazes (CROSS / CORRIDOR)
// work too — a small grid must not be indexed against the big maze's rows.
export function tileOpen(map, x, y, d) {
    const rows = map.length, cols = map[0].length
    const nx = x + d.x, ny = y + d.y
    if (ny === TUNNEL_ROW && (nx < 0 || nx >= cols)) return true
    return nx >= 0 && nx < cols && ny >= 0 && ny < rows && map[ny][nx] !== 1 && map[ny][nx] !== 4
}

const same = (a, b) => a.x === b.x && a.y === b.y
const opposite = (a, b) => a.x === -b.x && a.y === -b.y

// One fixed tick of the player.
//
// gs    : { map, pacman, score } — mutated in place (score on a dot/power).
// held  : the pad's held directions as {x, y} vectors, in pad priority order
//         (up, down, left, right) — the component builds this from the one pad.
// returns 'dot' | 'power' | null for the component's audio.
export function stepPlayer(gs, held) {
    const P = gs.pacman
    // #3661: the score stage sets Pac-Man's speed every tick (stage 1 = the
    // classic 0.15; the ladder only bites past 700 points).
    P.speed = pacSpeedForScore(gs.score)
    if (held.length === 2 && opposite(held[0], held[1])) held.length = 1
    const moving = P.dir.x !== 0 || P.dir.y !== 0
    let reversed = false

    if (held.length && moving) {
        const rev = held.find(d => opposite(d, P.dir))
        if (rev) {
            // the classic 180: instant, anywhere in the tile. Keep the position:
            // x + dir*p is unchanged when the tile ref moves one ahead and the
            // progress mirrors. The reversal IS the whole tick — no turn, no
            // advance (advancing would break that invariant); the pre-turn rides
            // nextDir into the next tick.
            P.x += P.dir.x
            P.y += P.dir.y
            P.progress = 1 - P.progress
            if (P.x <= -1) P.x = COLS - 1
            else if (P.x >= COLS) P.x = 0
            P.dir = { x: -P.dir.x, y: -P.dir.y }
            const pre = held.find(d => d !== rev)
            if (pre) P.nextDir = pre
            reversed = true
        } else if (held.length > 1) {
            // diagonal: keep the heading, pre-turn the other axis
            const along = held.find(d => same(d, P.dir))
            P.nextDir = along ? held.find(d => !same(d, along)) : held[0]
        } else {
            P.nextDir = held[0]
        }
    } else if (!moving && held.length) {
        // stopped (wall guard): any held direction that is open restarts the run
        for (const d of held) if (tileOpen(gs.map, P.x, P.y, d)) { P.dir = d; break }
    }

    let eaten = null
    if (!reversed) {
        // Take the buffered turn at the first opening — cornering lets it start
        // CORNER px before the tile centre.
        if (P.dir.x !== 0 || P.dir.y !== 0) {
            const nd = P.nextDir
            if (nd && !same(nd, P.dir)) {
                if (P.progress === 0) {
                    if (tileOpen(gs.map, P.x, P.y, nd)) P.dir = nd
                } else if (P.progress >= 1 - CORNER) {
                    const tx = P.x + P.dir.x, ty = P.y + P.dir.y
                    if (tileOpen(gs.map, tx, ty, nd)) {
                        P.x = tx; P.y = ty
                        P.progress = 0
                        P.dir = nd
                    }
                }
            }
            if (P.progress === 0 && !tileOpen(gs.map, P.x, P.y, P.dir)) {
                P.dir = { x: 0, y: 0 }
            }
        }

        if (P.dir.x !== 0 || P.dir.y !== 0) {
            P.progress += P.speed
            if (P.progress >= 1) {
                P.x += P.dir.x
                P.y += P.dir.y
                P.progress = 0
                P.x = Math.round(P.x)
                P.y = Math.round(P.y)
                if (P.x <= -1) P.x = COLS - 1
                else if (P.x >= COLS) P.x = 0
                const mx = P.x, my = P.y
                if (mx >= 0 && mx < COLS && my >= 0 && my < ROWS) {
                    const tile = gs.map[my][mx]
                    if (tile === 2) {
                        gs.map[my][mx] = 0
                        gs.score += 10
                        eaten = 'dot'
                    } else if (tile === 3) {
                        gs.map[my][mx] = 0
                        gs.score += 50
                        // #3661: the fright window decays with the round and is
                        // gone entirely from round 14 — the pellet still scores.
                        const ticks = energizerTicks(gs.round)
                        if (ticks > 0) {
                            P.poweredUp = true
                            P.powerTimer = ticks
                        }
                        eaten = 'power'
                    }
                }
            }
        }
    }
    return eaten
}

// ---------------------------------------------------------------------------
// SCATTER / CHASE WAVES (#5095 item 1) — the arcade does not chase forever:
// ghosts alternate scatter waves (each ghost paths to its OWN corner of the
// maze) and chase waves (the per-ghost behaviours below). The alternation is
// the sourced law (Wikipedia "Pac-Man" §Gameplay; the level-1 opening pattern
// is the commonly published arcade table); the exact tick table is THIS REPO's
// pinned spec, in the #3661 tradition — dice-free WORLD ticks, so the seed
// stream stays intact and `?seed=N` replay holds. After the table the chase
// never ends (the arcade's level-1 final chase runs to the maze clear).
// ---------------------------------------------------------------------------
export const WAVE_TABLE = [
    { mode: 'scatter', ticks: 420 },   // 7 s
    { mode: 'chase', ticks: 1200 },    // 20 s
    { mode: 'scatter', ticks: 420 },   // 7 s
    { mode: 'chase', ticks: 1200 },    // 20 s
    { mode: 'scatter', ticks: 300 },   // 5 s
    { mode: 'chase', ticks: 1200 },    // 20 s
    { mode: 'scatter', ticks: 300 },   // 5 s
]
export function makeWaveTimer() { return { i: 0, t: 0 } }
export function waveMode(tr) {
    return tr.i >= WAVE_TABLE.length ? 'chase' : WAVE_TABLE[tr.i].mode
}
// advance ONE world tick's worth of wave — the component calls this once per
// tick (never per ghost), so the phase clock is exact.
export function stepWave(tr) {
    if (tr.i >= WAVE_TABLE.length) return
    tr.t++
    if (tr.t >= WAVE_TABLE[tr.i].ticks) { tr.i++; tr.t = 0 }
}
// the arcade restarts the wave pattern when Pac is caught — resetPositions
// calls this next to the chain reset.
export function resetWave(tr) { tr.i = 0; tr.t = 0 }
// per-ghost scatter corners (the arcade's four): Blinky top-right, Pinky
// top-left, Inky bottom-right, Clyde bottom-left. Each is an open pellet tile
// of our own maze, reachable by BFS from anywhere on the board.
export const SCATTER_CORNERS = {
    blinky: { x: COLS - 2, y: 1 },
    pinky: { x: 1, y: 1 },
    inky: { x: COLS - 2, y: ROWS - 2 },
    clyde: { x: 1, y: ROWS - 2 },
}

// #12380 scout round 2 — CLYDE'S NERVE. The cabinet's pokey one is a
// push-and-pull, not a hunter: he paths at Pac while FAR and falls back to his
// own scatter corner inside the radius (the Dossier's four personalities).
// The radius is this repo's pinned spec, dice-free like the wave table.
export const CLYDE_NERVE_TILES = 8

// #12380 scout round 2 — THE FOUR HUNTS. The chase branch is four laws, not
// one coin: blinky paths at Pac's tile; pinky at the tile four ahead of him;
// INKY AMBUSHES by the vector rule — Blinky's tile mirrored through the tile
// two ahead of Pac, the cut-across a veteran reads as his personality; CLYDE
// has nerve only at range (chase beyond CLYDE_NERVE_TILES, his own corner
// inside). Sourced: Wikipedia "Pac-Man" §Gameplay; the Dossier's personalities.
// Pure and dice-free — the old inky/clyde coin draw leaves the seed stream.
// gs.ghosts is component-set (the waveTr precedent of #5095): a hand-built gs
// without it falls back to Pac's tile for inky, so replay traces stay pure.
export function chaseTarget(g, gs) {
    const { pacman } = gs
    const px = Math.round(pacman.x), py = Math.round(pacman.y)
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
    if (g.type === 'pinky') {
        return { x: clamp(px + pacman.dir.x * 4, 0, COLS - 1), y: clamp(py + pacman.dir.y * 4, 0, ROWS - 1) }
    }
    if (g.type === 'inky') {
        const bl = gs.ghosts ? gs.ghosts.find((q) => q.type === 'blinky') : null
        if (!bl) return { x: px, y: py } // no vector on the board: the shadow's own law
        const bx = Math.round(bl.x)
        const by = Math.round(bl.y)
        const ax = clamp(px + pacman.dir.x * 2, 0, COLS - 1)
        const ay = clamp(py + pacman.dir.y * 2, 0, ROWS - 1)
        return { x: clamp(2 * ax - bx, 0, COLS - 1), y: clamp(2 * ay - by, 0, ROWS - 1) }
    }
    if (g.type === 'clyde') {
        const far = Math.hypot(g.x - pacman.x, g.y - pacman.y) > CLYDE_NERVE_TILES
        return far ? { x: px, y: py } : { x: SCATTER_CORNERS.clyde.x, y: SCATTER_CORNERS.clyde.y }
    }
    return { x: px, y: py } // blinky — the shadow, on Pac's tile
}

// #12396 — THE PEN'S DOT GATES. The cabinet's level-1 law (the published
// table; the Dossier carries it): the house's first three are released by
// dots eaten — Pinky at 0, Inky at 30, Clyde at 60 — with a stall budget
// behind each gate so a passive player still empties the house. The budgets
// reuse the repo's pre-#12396 per-ghost house timers (120/360/600 ticks of
// eating NOTHING), so total silence paces exactly as the old absolute clock
// did. Eaten-ghost re-entry is NOT gated: the cabinet regenerates eyes on a
// fixed timer and this repo's re-entry path keeps `penTimer = 120`. Dots ride
// through lives (this repo's death semantics — #1517), so a passed gate stays
// passed for the round; deeper rounds keep the level-1 gates (per-level
// tables UNVERIFIED in-repo, the #3661 pinned-spec stance). Pure and
// dice-free: the gate law draws no rand, the seed stream is intact.
export const PEN_DOT_GATES = { pinky: 0, inky: 30, clyde: 60 }
export const PEN_STALL_TICKS = { pinky: 120, inky: 360, clyde: 600 }

// ---------------------------------------------------------------------------
// GHOST AI — #1473 seedpin batch 15. The whole ghost brain lives here as pure
// functions: the map, pacman and the ghosts arrive through gs, every die roll
// comes from the injected rand (seedRng(seed) upstream). stepGhost is exactly
// what the shipped loop runs per ghost per tick, so the Node harness proves the
// real thing: same seed → byte-identical wander; seeded worlds replay.
// ---------------------------------------------------------------------------

export function validMoves(map, x, y) {
    const moves = []
    if (y === 14) {
        if (x <= 1) { moves.push({ x: -1, y: 0 }); moves.push({ x: 1, y: 0 }); }
        else if (x >= COLS - 2) { moves.push({ x: 1, y: 0 }); moves.push({ x: -1, y: 0 }); }
    }
    if (x < COLS - 1 && map[y][x + 1] !== 1) moves.push({ x: 1, y: 0 })
    if (x > 0 && map[y][x - 1] !== 1) moves.push({ x: -1, y: 0 })
    if (y < ROWS - 1 && map[y + 1][x] !== 1 && map[y + 1][x] !== 4) moves.push({ x: 0, y: 1 })
    if (y > 0 && map[y - 1][x] !== 1) moves.push({ x: 0, y: -1 })
    return moves
}

export function bfsDir(map, startX, startY, targetType, targetPos = null, pacPos = null) {
    let queue = [{ x: startX, y: startY, path: [] }]
    let visited = new Set(`${startX},${startY}`)
    let iterations = 0
    const MAX_ITER = 600

    while (queue.length > 0 && iterations++ < MAX_ITER) {
        let curr = queue.shift()
        if (targetType === 'dot' && map[curr.y][curr.x] === 2) return curr.path[0]
        if (targetType === 'power' && map[curr.y][curr.x] === 3) return curr.path[0]
        if (targetType === 'pacman' && pacPos && curr.x === pacPos.x && curr.y === pacPos.y) return curr.path[0]
        if (targetType === 'home' && curr.x === 13 && curr.y === 14) return curr.path[0]
        if (targetType === 'pos' && curr.x === targetPos.x && curr.y === targetPos.y) return curr.path[0]

        const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]
        for (let d of dirs) {
            let nx = curr.x + d.x, ny = curr.y + d.y
            if (ny === 14 && (nx < 0 || nx >= COLS)) continue
            if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && map[ny][nx] !== 1 && !visited.has(`${nx},${ny}`)) {
                visited.add(`${nx},${ny}`)
                queue.push({ x: nx, y: ny, path: [...curr.path, d] })
            }
        }
    }
    return null
}

export function nearestGhostDist(ghosts, x, y) {
    let minDist = Infinity
    ghosts.forEach(g => {
        const dist = Math.sqrt(Math.pow(g.x - x, 2) + Math.pow(g.y - y, 2))
        if (dist < minDist) minDist = dist
    })
    return minDist
}

// attract autopilot panic: move away from the nearest ghost, no instant reverse
export function safeMove(map, pacman, ghosts, x, y) {
    const moves = validMoves(map, x, y)
    if (moves.length === 0) return { x: 0, y: 0 }
    let bestMove = null
    let maxScore = -Infinity
    moves.forEach(m => {
        const nx = x + m.x
        const ny = y + m.y
        const ghostDist = nearestGhostDist(ghosts, nx, ny)
        const isReverse = (m.x === -pacman.dir.x && m.y === -pacman.dir.y)
        const score = ghostDist - (isReverse ? 2 : 0)
        if (score > maxScore) { maxScore = score; bestMove = m }
    })
    return bestMove
}

// ---------------------------------------------------------------------------
// ATTRACT AUTOPILOT (#5095 item 3) — the demo must keep showing the capture +
// respawn beat like the arcade's attract; since #5087 the board-flip made the
// old inline driver near-immortal (0 captures across 24 seeds × 120 s at
// stage 1). The handicap lives ENTIRELY in the driver — the sim (stepPlayer,
// stepGhost) never sees it, and no new dice are drawn: the dare is a tick
// window, not a roll. Every DARE_EVERY dots of a ride, the driver spends a
// DARE_TICKS window walking TOWARD the nearest hunting ghost — the deliberate
// risk (pac is the faster body, so ignoring the flee branch alone would never
// be caught). A capture resets the ride (resetAttractDriver beside
// resetPositions), re-arming the next dare, so the demo shows the beat again
// and again.
// ---------------------------------------------------------------------------
export const DARE_EVERY = 40   // dots of a ride between dare windows
export const DARE_TICKS = 180  // ~3 s of deliberate risk
export function makeAttractDriver() { return { dots: 0, armed: 0, dare: 0 } }
export function resetAttractDriver(tr) { tr.dots = 0; tr.armed = 0; tr.dare = 0 }
// one decision for one tick (the component gates it on the tile centre, as
// before). Pure read of the world + the driver's own window state; the only
// rand draw is the pre-existing dead-end fallback.
export function attractStep(gs, ghosts, driver, rand) {
    const { map, pacman } = gs
    const mapX = Math.round(pacman.x)
    const mapY = Math.round(pacman.y)
    // arm a dare when the dot count crosses a DARE_EVERY boundary
    const armedAt = Math.floor(driver.dots / DARE_EVERY)
    if (armedAt > driver.armed) { driver.armed = armedAt; driver.dare = DARE_TICKS }
    const daring = driver.dare > 0
    if (daring) driver.dare--
    if (daring) {
        // The deliberate risk: walk TOWARD the nearest hunting ghost. Pac is
        // the faster body (0.15 vs 0.075–0.08), so ignoring the flee branch
        // alone would never be caught — the dare has to close the gap on
        // purpose. A scared/dead/pen ghost is not a hunter; with no hunter the
        // window simply falls through to normal pathing (still no flee).
        let best = null, bestD = Infinity
        for (const g of ghosts) {
            if (g.state !== 'chase') continue
            const d = (g.x - mapX) * (g.x - mapX) + (g.y - mapY) * (g.y - mapY)
            if (d < bestD) { bestD = d; best = g }
        }
        if (best) {
            const toward = bfsDir(map, mapX, mapY, 'pacman', null, { x: Math.round(best.x), y: Math.round(best.y) })
            if (toward) return toward
        }
    }
    const horizon = watchHorizon(speedStage(gs.score)) // #3679 — panic earlier as the ladder climbs
    const dangerGhost = !daring && ghosts.find(g => g.state === 'chase' &&
        Math.sqrt(Math.pow(g.x - mapX, 2) + Math.pow(g.y - mapY, 2)) < horizon)
    if (dangerGhost) return safeMove(map, pacman, ghosts, mapX, mapY)
    const nearbyPower = bfsDir(map, mapX, mapY, 'power')
    if (nearbyPower && !pacman.poweredUp) return nearbyPower
    const nextDot = bfsDir(map, mapX, mapY, 'dot')
    if (nextDot) return nextDot
    const moves = validMoves(map, mapX, mapY)
    if (moves.length > 0) return moves[Math.floor(rand() * moves.length)]
    return null
}

// one ghost, one tick: pen timers, exit path, per-tile decision (all rand
// draws), grid movement, tunnel wrap, and the touch predicate — in the same
// order, with the same rand consumption as before the extraction (scared rolls
// its die even on an empty move list; the fallback roll only fires when the
// decision came up empty).
export function stepGhost(g, gs, rand, hooks = {}) {
    const { map, pacman } = gs
    if (g.state === 'pen') {
        // #12396: the cabinet's dot gates — a round-start ghost (penGate) is
        // released by dots eaten, with the stall budget behind it (a passive
        // player still empties the house); a ghost that re-entered as eyes
        // keeps the fixed timer, ungated, as the cabinet regenerates them.
        const gate = g.penGate ? PEN_DOT_GATES[g.type] : undefined
        let released
        if (gate !== undefined) {
            const dots = gs.dotsEaten || 0
            if (dots > (g.penSawDots || 0)) g.penStall = 0
            else g.penStall = (g.penStall || 0) + 1
            g.penSawDots = dots
            released = dots >= gate || g.penStall >= (PEN_STALL_TICKS[g.type] || 0)
            if (released) g.penGate = false
        } else {
            g.penTimer--
            released = g.penTimer <= 0
        }
        if (released) {
            g.state = 'exiting'
        } else {
            if (g.progress === 0) {
                if (!g.penBounceDir) g.penBounceDir = -1
                const ny = Math.round(g.y) + g.penBounceDir
                if (ny < 13 || ny > 15 || map[ny][Math.round(g.x)] === 1) g.penBounceDir *= -1
                g.nextDir = { x: 0, y: g.penBounceDir }
            }
            g.progress += g.speed * 0.5
            if (g.progress >= 1) {
                g.y += g.nextDir.y
                g.y = Math.round(g.y)
                g.progress = 0
            }
            return
        }
    }

    if (g.state === 'exiting') {
        if (g.progress === 0) {
            const gx = Math.round(g.x)
            const gy = Math.round(g.y)
            // #5087: the house opens BLUE — a ghost walking out of the door
            // while the energizer is still live re-emits scared (blue, edible),
            // not chasing. This is what makes one energizer worth the arcade's
            // 200+400+800+1600 = 3000: sent-home ghosts come back vulnerable.
            if (gy <= 11) g.state = pacman.poweredUp ? 'scared' : 'chase'
            else if (gx < 13) g.nextDir = { x: 1, y: 0 }
            else if (gx > 13) g.nextDir = { x: -1, y: 0 }
            else g.nextDir = { x: 0, y: -1 }
        }
        if (g.state === 'exiting') {
            g.progress += g.speed
            if (g.progress >= 1) {
                g.x += g.nextDir.x
                g.y += g.nextDir.y
                g.x = Math.round(g.x)
                g.y = Math.round(g.y)
                g.progress = 0
            }
            return
        }
    }

    if (g.progress === 0) {
        let move = null
        const rx = Math.round(g.x), ry = Math.round(g.y)
        const pacPos = { x: Math.round(pacman.x), y: Math.round(pacman.y) }
        if (g.state === 'dead') {
            move = bfsDir(map, rx, ry, 'home')
            if (!move) { g.state = 'pen'; g.penTimer = 120 }
        } else if (g.state === 'scared') {
            const moves = validMoves(map, rx, ry)
            move = moves[Math.floor(rand() * moves.length)]
        } else if (gs.waveTr && waveMode(gs.waveTr) === 'scatter' && SCATTER_CORNERS[g.type]) {
            // #5095 item 1: scatter wave — the ghost paths to its OWN corner
            // instead of chasing. Scared/dead are handled above (the wave never
            // touches them); with no waveTr on gs the chase behaviours below are
            // the whole law, byte-identical to the pre-#5095 brain.
            move = bfsDir(map, rx, ry, 'pos', SCATTER_CORNERS[g.type], pacPos)
        } else {
            // #12380 scout round 2: the four hunts — one pure target law per
            // personality (chaseTarget), no coin. The fallback keeps the old
            // law for a target tile no path reaches.
            move = bfsDir(map, rx, ry, 'pos', chaseTarget(g, gs), pacPos)
            if (!move) move = bfsDir(map, rx, ry, 'pacman', null, pacPos)
        }
        if (move) g.nextDir = move
        else {
            const moves = validMoves(map, rx, ry)
            if (moves.length > 0) g.nextDir = moves[Math.floor(rand() * moves.length)]
        }
    }
    if (g.nextDir) {
        let currentSpeed = g.speed
        // #3661: the score stage lifts every ghost's base speed (stage 1 = 1×,
        // today's baseline); scared/dead multipliers and the tunnel crawl then
        // stack on top, in this fixed order.
        currentSpeed *= SPEED_STAGES[speedStage(gs.score)].ghost
        // #9546: Cruise Elroy stacks after the ladder — the ladder lifts every
        // ghost, the surge lifts the red one alone, and elroyActive's state
        // check keeps it a hunt law (never scared, never dead).
        if (elroyActive(g, gs)) currentSpeed *= ELROY_FACTOR
        if (g.state === 'scared') currentSpeed *= 0.6
        if (g.state === 'dead') currentSpeed *= 3.0
        if (ghostSlowsAt(Math.round(g.x), Math.round(g.y))) currentSpeed *= 0.5
        g.progress += currentSpeed
        if (g.progress >= 1) {
            g.x += g.nextDir.x
            g.y += g.nextDir.y
            g.progress = 0
            g.x = Math.round(g.x)
            g.y = Math.round(g.y)
            if (g.x <= -1) g.x = COLS - 1
            if (g.x >= COLS) g.x = 0
        }
    }
    const dx = (g.x + (g.nextDir?.x || 0) * g.progress) - (pacman.x + pacman.dir.x * pacman.progress)
    const dy = (g.y + (g.nextDir?.y || 0) * g.progress) - (pacman.y + pacman.dir.y * pacman.progress)
    if (Math.sqrt(dx * dx + dy * dy) < 0.8) {
        if (g.state === 'scared') {
            g.state = 'dead'
            hooks.eat?.()
        } else if (g.state === 'chase') {
            hooks.hit?.()
        }
    }
}
