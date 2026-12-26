// Q*BERT — the pure SFX recipe table: one sim event -> a list of player ops.
// Zero DOM, zero audioController — scripts/qbertcheck.mjs pins the contract
// against THIS table in plain Node, both ways: every event the sim emits is
// either voiced (VOICED) or explicitly silent (SILENT), and every voice in
// the table is heard in the sim. The shell (index.jsx) is a dumb player: it
// runs each op through audioController and nothing else.
//
// Op shapes (all times in seconds):
//   tone:  { k: 'tone',  at, f, d, type, v }        fixed pitch, starts at `at`
//   sweep: { k: 'sweep', f0, f1, d, type, v }       linear f0 -> f1, now (playSweep
//                                                   has no delay seam, so sweeps
//                                                   never carry `at`)
//   fanfare / jingle: { k: 'fanfare' } | { k: 'jingle' }  -> playFanfare / playDeath

const note = (at, f, d = 0.06, type = 'square', v = 0.08) => ({ k: 'tone', at, f, d, type, v })
const sweep = (f0, f1, d, type = 'triangle', v = 0.08) => ({ k: 'sweep', f0, f1, d, type, v })

// Contract: the event types that MUST make a sound. `points` is voiced per
// score (25 / 50 / 100); every other type is keyed on `t` alone.
export const VOICED = [
    'hop', 'points', 'discride', 'snakespawn', 'snakelure', 'ballspawn',
    'runnerspawn', 'slickspawn', 'slickwipe', 'death', 'clear', 'over',
    'oneup', 'coilyhop', 'coilyball', 'coilyhatch', 'nope', 'bonusstart',
    'bonuspick', 'bonusclear',
]

// Contract: events the sim emits that are silent on purpose.
export const SILENT = ['land', 'fall']

export function sfxFor(e) {
    if (!e || typeof e.t !== 'string') return []
    switch (e.t) {
        case 'hop':
            return [sweep(520, 880, 0.07, 'square', 0.05)]
        case 'points':
            // the ledger's three voices, each its own shape:
            if (e.pts === 100) {
                // heli-jump: coin-timbre up-arpeggio, four bright staccato notes
                return [note(0, 880), note(0.045, 1109), note(0.09, 1319), note(0.135, 1760, 0.12)]
            }
            if (e.pts === 50) {
                // round trip: a two-note up-arpeggio — audible, but plainly
                // smaller than the heli
                return [note(0, 988), note(0.05, 1319, 0.1)]
            }
            return [note(0, 980, 0.05, 'square', 0.06)]
        case 'discride':
            return [sweep(300, 900, 0.25, 'triangle', 0.08)]
        case 'snakespawn':
            return [sweep(180, 90, 0.25, 'sawtooth', 0.08)]
        case 'snakelure':
            return [sweep(900, 200, 0.3, 'triangle', 0.09)]
        case 'ballspawn':
            return [note(0, 240, 0.05, 'square', 0.05)]
        case 'runnerspawn':
            return [sweep(220, 320, 0.12, 'square', 0.05)]
        case 'slickspawn':
            return [sweep(140, 60, 0.3, 'sawtooth', 0.07)]
        case 'slickwipe':
            return [note(0, 180, 0.04, 'triangle', 0.04)]
        case 'death':
            return [sweep(600, 120, 0.4, 'square', 0.1)]
        case 'clear':
            return [{ k: 'fanfare' }]
        case 'over':
            return [{ k: 'jingle' }]
        case 'oneup':
            // the 1-up jingle: four rising notes, the classic "you earned a life"
            return [note(0, 784), note(0.05, 988), note(0.1, 1175), note(0.15, 1568, 0.12)]
        case 'coilyhop':
            // Coily's iconic drop tick: one soft descending boing
            return [sweep(392, 110, 0.26, 'triangle', 0.07)]
        case 'coilyball':
            // the purple ball's bounce: a short, soft low boing — quieter than
            // the hop's, so the descent reads as gravity, not as Coily hopping
            return [sweep(260, 140, 0.1, 'triangle', 0.055)]
        case 'coilyhatch':
            // the hatch: a bright rising burst — the ball is gone, the snake is
            // here, and the player hears the change of rules
            return [note(0, 330, 0.05, 'square', 0.07), note(0.05, 494, 0.05, 'square', 0.07), note(0.1, 659, 0.1, 'square', 0.08)]
        case 'nope':
            // #3145 — a rejected press answers itself: a muted little "uh-uh",
            // plainly quieter and shorter than the hop so real moves stay loud.
            return [sweep(280, 190, 0.06, 'square', 0.045)]
        case 'bonusstart':
            // the field's opening fanfare: four rising notes, the biggest
            // welcome the cabinet gives outside a 1-up
            return [note(0, 523), note(0.07, 659), note(0.14, 784), note(0.21, 1047, 0.14)]
        case 'bonuspick': {
            // a pickup chime that climbs with the value tier — the player
            // hears the 900 land brighter than the 100
            const tier = Math.min(8, Math.max(0, Math.round((e.value || 100) / 100) - 1))
            const f = 660 + tier * 55
            return [note(0, f, 0.05), note(0.05, f * 1.25, 0.09)]
        }
        case 'bonusclear':
            return [{ k: 'fanfare' }]
        default:
            return []
    }
}
