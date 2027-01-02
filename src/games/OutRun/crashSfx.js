// OUT RUN — the crash voice law (#13289 item 1). The cabinet never repeats a
// crash: a bog into traffic clacks and droops, a roadside tumble is heavy and
// long with a second scrape, and WHAT you hit colours it — wood knocks, stone
// thuds, metal clangs. This build shipped exactly two one-shots (one flip +
// one bog sound, the README gap line). Same law shape as engineVoice.js
// (#13222): pure numbers, no AudioController import, side-effect free —
// outruncheck pins the contract in Node, and nothing here may ever produce a
// non-finite value (the #3300 lesson: a non-finite AudioParam setter throws).
//
// VARIETY IS DETERMINISTIC. The sim's crash counter picks the variant
// (crashes % 3), so replays and the harness hear the same sequence every
// time — no Math.random in the voice path (#391: state must survive JSON).

// Every step's vol stays under this — a crash is punctuation, not the whole
// mix. The toast queue caps the words; this caps the ears.
export const CRASH_MAX_GAIN = 0.12

// The prop registers: what you hit colours the crash. Mutable like the sim's
// CFG and ENGINE_RULES so outruncheck's --mutate run can flatten them.
export const CRASH_RULES = {
  woodHz: 175,   // knock register — trees, palms, flowers, bushes, cactus
  stoneHz: 92,   // thud register — rocks, boulders, mesas
  metalHz: 640,  // clang register — signs, billboards, lamps, towers, windmills
}

// What-you-hit registers. Anything else (traffic, unknown props) gets the
// bare base voice — the law degrades to "a crash happened", never to a guess.
const WOOD = ['tree', 'pine', 'flower', 'bush', 'palm', 'cactus']
const STONE = ['rock', 'boulder', 'mesa']
const METAL = ['sign', 'billboard', 'lamp', 'tower', 'windmill']

// The three variants: a pitch/time spread per crash, picked by the crash
// counter. Mutants flatten these to prove the variety pin is load-bearing.
export const CRASH_VARIANTS = [
    { f: 1.0, d: 1.0 },
    { f: 1.13, d: 0.9 },
    { f: 0.88, d: 1.12 },
]

// One crash's step list, sorted by `at` (seconds from the crash). flip=true
// is the roadside tumble (heavy, long, second scrape); false is the traffic
// bog (sharp clack, short droop). variant picks the spread (anything folds
// into 0|1|2). Returns steps of { at, kind: 'noise'|'tone'|'sweep', dur,
// vol, ... } — every field finite by construction for any input.
export function crashVoice(what, flip, variant) {
    const vi = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) % 3 : 0
    const v = CRASH_VARIANTS[vi]
    const f = (hz) => hz * v.f
    const d = (s) => s * v.d
    const steps = []
    if (flip) {
        // the tumble: weight first, the droop under it, a scrape as it slides
        steps.push({ at: 0, kind: 'noise', dur: d(0.34), vol: 0.12 })
        steps.push({ at: d(0.02), kind: 'sweep', from: f(170), to: f(48), dur: d(0.5), type: 'sawtooth', vol: 0.11 })
        steps.push({ at: d(0.3), kind: 'noise', dur: d(0.18), vol: 0.07 })
    } else {
        // the bog: a clack, then the engine drooping to a stall
        steps.push({ at: 0, kind: 'noise', dur: d(0.16), vol: 0.09 })
        steps.push({ at: d(0.01), kind: 'sweep', from: f(240), to: f(75), dur: d(0.26), type: 'sawtooth', vol: 0.09 })
    }
    const w = typeof what === 'string' ? what : ''
    if (WOOD.includes(w)) steps.push({ at: 0, kind: 'tone', freq: f(CRASH_RULES.woodHz), dur: d(0.08), type: 'square', vol: 0.06 })
    else if (STONE.includes(w)) steps.push({ at: 0, kind: 'tone', freq: f(CRASH_RULES.stoneHz), dur: d(0.14), type: 'sine', vol: 0.1 })
    else if (METAL.includes(w)) steps.push({ at: 0, kind: 'tone', freq: f(CRASH_RULES.metalHz), dur: d(0.09), type: 'square', vol: 0.05 })
    return steps
}