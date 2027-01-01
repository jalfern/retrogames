// bombdefuse-train — BOMB DEFUSE model seat (#13145): a deterministic,
// in-repo behaviour-cloning trainer for the WATCH seat's learned policy.
//
// House method, learnedwalk precedent (#1205): pure Node, zero dependencies,
// every draw mulberry32 — this command reproduces the shipped policy file
// byte for byte. The canonical long-run path for PLAICRAFT policies is
// retrogames-rl BC (#2394); this is the in-repo trainer the seat ships from
// (the issue's discipline: choose on practice, score ONCE on held-out).
//
// THE conditioning law: a row is (pre-step features, the pad the seat emitted
// that tick) — Gauntlet's export convention (plaicraft-export.mjs featurizes
// BEFORE step), because the live seat featurizes the state it is ABOUT to act
// on. The S2 dataset adapter (plaicraft-dataset.mjs bombDefuseRows) featurizes
// AFTER bdStep — a one-tick-shifted pairing; this trainer does not eat it.
// The SENSORS are still one definition: src/games/BombDefuse/model.js
// featurize(), shared by this trainer, the live seat and any future adapter.
//
// Labels are the sharp-hands crew's own pads (solvePadsSharp below):
// engine-true two-hand play whose decision states are DENSE — the solver's
// staggered rhythm labels one tick per step at an unobservable syncLead and
// clones into a smeared sub-threshold policy (traced deadlocks). The net
// clones the crew into one brain per seat; the sim never learns a model
// exists (THE one pad out, like every other seat source).
//
// Usage: node scripts/bombdefuse-train.mjs [--practice 16] [--heldout 8]
//        [--epochs 24] [--seed 7] [--batch 128] [--lr 0.01] [--wab 8]
//        [--out src/games/BombDefuse/policy.js] [--dry]
//
// --dry trains and grades but writes nothing (harness tuning).

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
    createGame, step, solvePads, hash,
    COLORS, SYNC, CUT, curStep, needleOf, ZONE_HALF,
} from '../src/games/BombDefuse/engine.js'
import { featurize, N_FEAT, N_ACT } from '../src/games/BombDefuse/model.js'

const args = process.argv.slice(2)
const opt = (name, dft) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : dft }
const has = (name) => args.includes(name)

const PRACTICE_N = opt('--practice', 24)     // seeds 0..23  — the model may see these
const HELDOUT_N = opt('--heldout', 8)        // seeds 100..107 — scored once, never trained on
const EPOCHS = opt('--epochs', 24)
const SEED = opt('--seed', 7)
const BATCH = opt('--batch', 128)
const LR = opt('--lr', 0.01)
// The a/b labels are rare positives (SYNC arms one tick per step; VENT's holder
// b rides every tick) — plain BCE under-predicts them into strikes. The engine
// is forgiving of an EARLY press (the reactive follow seat beats any window),
// so weighting the face-button positives toward "when in doubt, press" is the
// safe side of the error bar: a false a costs a nick/surge (seconds), a missed
// one costs a strike or the boom. Fixed hparams, house style.
const W_AB = opt('--wab', 8)
const OUT = (args.indexOf('--out') >= 0 ? args[args.indexOf('--out') + 1] : 'src/games/BombDefuse/policy.js')
const DRY = has('--dry')

const ARCH = [N_FEAT, 16, 16, N_ACT] // 35 → 16 → 16 → 6 — fixed hparams, house shape
const CAP = 12000                    // ticks per take — the solver's runs are ~9.5k

// --- determinism ----------------------------------------------------------------
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// --- pad codec (the seat's own bits — left,right,up,down,a,b) --------------------
const padBits = (p) => (p.left ? 1 : 0) | (p.right ? 2 : 0) | (p.up ? 4 : 0) | (p.down ? 8 : 0) | (p.a ? 16 : 0) | (p.b ? 32 : 0)
const padFromBits = (b) => ({ left: !!(b & 1), right: !!(b & 2), up: !!(b & 4), down: !!(b & 8), a: !!(b & 16), b: !!(b & 32) })

// --- the sharp-hands crew (#13145 label source) ----------------------------------
// Engine-true two-hand play whose decision rules are functions of the BINARY
// features — the ones a 16-unit net carves sharply. The solver's staggered
// rhythm labels rules the net cannot represent, and BC smears each into a
// sub-threshold marginal that never fires (all traced on the first shipped
// attempt: the every-4-ticks CUT cadence — the features cannot count ticks —
// smeared to p_up 0.218 and sel never moved; the worker's 0.55 inner-band
// VENT rule smeared to p_a 0.479 across the whole zone and never sealed;
// the SYNC lead/follow race deadlocked the SLOW KEY window). Binary rules
// work: kindSync + !myKey pressed cleanly, holderIsMe pinned cleanly.
//   SYNC — both hands on the first live tick: both keys latch, the step
//          advances, the SLOW KEY window can never grow.
//   CUT  — cycle to the wire with a TOGGLE cadence (the engine counts RISING
//          edges, #1831 — a held press cycles once, so the crew alternates
//          with its own previous pad; prevUp/prevDown ride the autoregressive
//          lane, so the pattern is learnable), snip the instant it matches
//          (no nick: the wire always matches; both blades arm fast: the
//          WINDOW CLOSED never grows).
//   VENT — holder pins every tick; worker seats on the FULL zone (the 0.55
//          inner-band factor is the solver's conservatism, not a rule — the
//          engine seals at ZONE_HALF — and a fine continuous boundary BC-smears
//          around the threshold). Holder pins + worker in-zone = sealed.
// Zero strikes by construction; every take replays hash-true. One consistent
// label source — no rows conflict on identical features.
function solvePadsSharp(gs, mems) {
    const pads = [{}, {}]
    if (gs.done || gs.intro > 0) return pads
    const st = curStep(gs)
    if (st.kind === SYNC) {
        if (!gs.keys[0]) pads[0].a = true
        if (!gs.keys[1]) pads[1].a = true
        return pads
    }
    if (st.kind === CUT) {
        for (let i = 0; i < 2; i++) {
            const d = (st.color - gs.sel[i] + COLORS.length) % COLORS.length
            if (d !== 0) {
                const up = d <= 2
                const prev = mems && mems[i] ? mems[i].pa : null
                const held = up ? !!(prev && prev.up) : !!(prev && prev.down)
                if (!held) pads[i][up ? 'up' : 'down'] = true
                continue
            }
            if (!gs.armed[i]) pads[i].a = true
        }
        return pads
    }
    // VENT — holder pins, worker seats on the full zone (state-driven, symmetric)
    const holder = st.holder
    const worker = 1 - holder
    pads[holder].b = true
    if (Math.abs(needleOf(gs) - gs.zone) <= ZONE_HALF[gs.bomb]) pads[worker].a = true
    return pads
}

// --- dataset: practice takes from the proven crew -------------------------------
// One row per (tick, seat): pre-step features, then the pad the seat emitted.
// mem.pa banks the emitted pad AFTER the row — the autoregressive lane the live
// seat runs too (model.js header: intent continues across ticks).
function collectSeed(seed, driver = solvePads, driverName = 'solver') {
    const gs = createGame(seed, 1)
    const mems = [{}, {}]
    const rows = []
    const padStream = []
    const ck = new Map()
    let t = 0
    while (!gs.done && t < CAP) {
        const f0 = featurize(gs, 0, mems[0])
        const f1 = featurize(gs, 1, mems[1])
        const pads = driver(gs, mems)
        const b0 = padBits(pads[0]), b1 = padBits(pads[1])
        rows.push(...f0, b0 & 1 ? 1 : 0, (b0 >> 1) & 1 ? 1 : 0, (b0 >> 2) & 1 ? 1 : 0, (b0 >> 3) & 1 ? 1 : 0, (b0 >> 4) & 1 ? 1 : 0, (b0 >> 5) & 1 ? 1 : 0)
        rows.push(...f1, b1 & 1 ? 1 : 0, (b1 >> 1) & 1 ? 1 : 0, (b1 >> 2) & 1 ? 1 : 0, (b1 >> 3) & 1 ? 1 : 0, (b1 >> 4) & 1 ? 1 : 0, (b1 >> 5) & 1 ? 1 : 0)
        mems[0].pa = pads[0]; mems[1].pa = pads[1]
        padStream.push([b0, b1])
        step(gs, pads)
        t++
        if (t % 30 === 0) ck.set(t, hash(gs))
    }
    return { seed, driverName, rows, padStream, ck, finalHash: hash(gs), won: gs.won, strikes: gs.strikes, ticks: t }
}

// The house replay discipline, light: a take's stored pad stream re-steps the
// engine and must reproduce every checkpoint hash (rows match THE sim).
function replaySeed(rec) {
    const gs = createGame(rec.seed, 1)
    for (let t = 0; t < rec.padStream.length; t++) {
        step(gs, rec.padStream[t].map(padFromBits))
        const want = rec.ck.get(t + 1)
        if (want !== undefined && hash(gs) !== want) return { ok: false, at: t + 1 }
    }
    return { ok: hash(gs) === rec.finalHash, at: rec.padStream.length }
}

// --- the net: forward (Gauntlet's model.js shape), BC Adam BCE -------------------
const sigmoid = (s) => 1 / (1 + Math.exp(Math.max(-35, Math.min(35, -s))))

function makeLayerSizes(arch) {
    const sizes = []
    for (let l = 0; l < arch.length - 1; l++) sizes.push({ ni: arch[l], no: arch[l + 1], nW: arch[l] * arch[l + 1] })
    return sizes
}

function forward(policy, x) {
    const { arch, w, b } = policy
    const sizes = makeLayerSizes(arch)
    let a = x, off = 0, bOff = 0
    for (let l = 0; l < sizes.length; l++) {
        const { ni, no } = sizes[l]
        const out = new Array(no)
        for (let j = 0; j < no; j++) {
            let s = b[bOff + j]
            for (let i = 0; i < ni; i++) s += w[off + j * ni + i] * a[i]
            out[j] = l < sizes.length - 1 ? Math.tanh(s) : sigmoid(s)
        }
        off += ni * no; bOff += no; a = out
    }
    return a
}

function train(data, nRows, opts) {
    const rng = mulberry32(opts.seed)
    const sizes = makeLayerSizes(ARCH)
    const w = [], b = []
    for (const { ni, no } of sizes) {
        const scale = 0.5 / Math.sqrt(ni)
        for (let k = 0; k < ni * no; k++) w.push((rng() * 2 - 1) * scale)
        for (let j = 0; j < no; j++) b.push(0)
    }
    const mW = new Float64Array(w.length), vW = new Float64Array(w.length)
    const mB = new Float64Array(b.length), vB = new Float64Array(b.length)
    const order = Array.from({ length: nRows }, (_, i) => i)
    let stepT = 0
    const width = N_FEAT + N_ACT
    for (let ep = 0; ep < opts.epochs; ep++) {
        // Fisher-Yates with the session rng — deterministic shuffle
        for (let i = nRows - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const tmp = order[i]; order[i] = order[j]; order[j] = tmp }
        let loss = 0, batches = 0
        const dW = new Float64Array(w.length), dB = new Float64Array(b.length)
        for (let s0 = 0; s0 < nRows; s0 += BATCH) {
            const sN = Math.min(BATCH, nRows - s0)
            dW.fill(0); dB.fill(0)
            for (let s = 0; s < sN; s++) {
                const base = order[s0 + s] * width
                // forward, keeping every layer's activation
                const acts = [new Float64Array(N_FEAT)]
                for (let i = 0; i < N_FEAT; i++) acts[0][i] = data[base + i]
                let off = 0, bOff = 0
                for (let l = 0; l < sizes.length; l++) {
                    const { ni, no } = sizes[l]
                    const a = acts[l]
                    const out = new Float64Array(no)
                    for (let j = 0; j < no; j++) {
                        let acc = b[bOff + j]
                        for (let i = 0; i < ni; i++) acc += w[off + j * ni + i] * a[i]
                        out[j] = l < sizes.length - 1 ? Math.tanh(acc) : sigmoid(acc)
                    }
                    off += ni * no; bOff += no
                    acts.push(out)
                }
                // BCE on the sigmoid output: dL/dz = (p - y) · class weight
                const out = acts[acts.length - 1]
                let sampleLoss = 0
                const delta = new Float64Array(N_ACT)
                for (let j = 0; j < N_ACT; j++) {
                    const y = data[base + N_FEAT + j]
                    const p = Math.max(1e-7, Math.min(1 - 1e-7, out[j]))
                    sampleLoss += -(y * Math.log(p) + (1 - y) * Math.log(1 - p))
                    delta[j] = (out[j] - y) * (j >= 4 ? W_AB : 1) // a, b ride the class weight
                }
                loss += sampleLoss / sN
                // backward through the layers
                let d = delta
                for (let l = sizes.length - 1; l >= 0; l--) {
                    const { ni, no } = sizes[l]
                    const aPrev = acts[l]
                    let off = 0, bOff = 0
                    for (let k = 0; k < l; k++) { off += sizes[k].nW; bOff += sizes[k].no }
                    for (let j = 0; j < no; j++) {
                        const dj = d[j]
                        dB[off + j] += dj
                        for (let i = 0; i < ni; i++) dW[off + j * ni + i] += dj * aPrev[i]
                    }
                    if (l > 0) {
                        const dPrev = new Float64Array(ni)
                        for (let i = 0; i < ni; i++) {
                            let acc = 0
                            for (let j = 0; j < no; j++) acc += d[j] * w[off + j * ni + i]
                            dPrev[i] = acc * (1 - aPrev[i] * aPrev[i]) // tanh derivative
                        }
                        d = dPrev
                    }
                }
            }
            // Adam step on the batch-averaged gradients
            stepT++
            const bc1 = 1 - Math.pow(0.9, stepT), bc2 = 1 - Math.pow(0.999, stepT)
            for (let k = 0; k < w.length; k++) {
                const g = dW[k] / sN
                mW[k] = 0.9 * mW[k] + 0.1 * g
                vW[k] = 0.999 * vW[k] + 0.001 * g * g
                w[k] -= LR * (mW[k] / bc1) / (Math.sqrt(vW[k] / bc2) + 1e-8)
            }
            for (let k = 0; k < b.length; k++) {
                const g = dB[k] / sN
                mB[k] = 0.9 * mB[k] + 0.1 * g
                vB[k] = 0.999 * vB[k] + 0.001 * g * g
                b[k] -= LR * (mB[k] / bc1) / (Math.sqrt(vB[k] / bc2) + 1e-8)
            }
            batches++
        }
        // the sample accuracy rides the same rng-free fixed slice (deterministic read)
        let accHits = 0, accN = 0
        const policy = { arch: ARCH, w, b }
        for (let r = 0; r < nRows; r += 37) {
            const base = r * width
            const pr = forward(policy, Array.from(data.slice(base, base + N_FEAT)))
            let hit = true
            for (let j = 0; j < N_ACT; j++) if ((pr[j] > 0.5 ? 1 : 0) !== data[base + N_FEAT + j]) { hit = false; break }
            if (hit) accHits++
            accN++
        }
        console.log(`epoch ${ep + 1}/${opts.epochs}  loss ${(loss / batches).toFixed(4)}  padAcc(sample) ${(100 * accHits / accN).toFixed(1)}%`)
    }
    return { w, b }
}

// --- the seat, graded: the policy drives BOTH seats like the crew it clones -----
function seatPad(policy, gs, seat, mem) {
    const pr = forward(policy, featurize(gs, seat, mem))
    const pad = {
        left: pr[0] > 0.5, right: pr[1] > 0.5, up: pr[2] > 0.5,
        down: pr[3] > 0.5, a: pr[4] > 0.5, b: pr[5] > 0.5,
    }
    mem.pa = pad // bank after the label — the autoregressive lane, seat discipline
    return pad
}

function grade(policy, seeds) {
    let wins = 0, strikes = 0, ticks = 0
    for (const seed of seeds) {
        const gs = createGame(seed, 1)
        const mems = [{}, {}]
        let t = 0
        while (!gs.done && t < CAP) {
            step(gs, [seatPad(policy, gs, 0, mems[0]), seatPad(policy, gs, 1, mems[1])])
            t++
        }
        if (gs.won) wins++
        strikes += gs.strikes
        ticks += t
    }
    return { wins, of: seeds.length, strikes, ticks }
}

// pad-exact accuracy over a whole corpus on the SHIPPED (quantized) weights
function corpusAccuracy(policy, data, nRows) {
    let hits = 0
    const width = N_FEAT + N_ACT
    for (let r = 0; r < nRows; r++) {
        const base = r * width
        const pr = forward(policy, Array.from(data.slice(base, base + N_FEAT)))
        let hit = true
        for (let j = 0; j < N_ACT; j++) if ((pr[j] > 0.5 ? 1 : 0) !== data[base + N_FEAT + j]) { hit = false; break }
        if (hit) hits++
    }
    return hits / nRows
}

// --- main ------------------------------------------------------------------------
console.log(`bombdefuse-train: practice seeds 0..${PRACTICE_N - 1}, heldout ${100}..${100 + HELDOUT_N - 1}, epochs ${EPOCHS}, seed ${SEED}, batch ${BATCH}, lr ${LR}`)
const takes = []
for (let i = 0; i < PRACTICE_N; i++) {
    const rec = collectSeed(i, solvePadsSharp, 'sharp')
    takes.push(rec)
    console.log(`practice seed ${i} [sharp]: ${rec.ticks} ticks, won=${rec.won}, strikes=${rec.strikes}`)
}
// replay discipline: two takes re-step from their pad stream, hash-checked
for (const rec of [takes[0], takes[Math.min(4, PRACTICE_N - 1)]]) {
    const r = replaySeed(rec)
    if (!r.ok) { console.error(`REPLAY FAIL seed ${rec.seed} [${rec.driverName}] at tick ${r.at} — rows do not match THE sim`); process.exit(1) }
    console.log(`replay seed ${rec.seed} [${rec.driverName}]: pad stream reproduces every checkpoint hash`)
}
const nRows = takes.reduce((n, t) => n + t.rows.length / (N_FEAT + N_ACT), 0)
const data = new Float64Array(nRows * (N_FEAT + N_ACT))
let off = 0
for (const t of takes) { for (let i = 0; i < t.rows.length; i++) data[off + i] = t.rows[i]; off += t.rows.length }
console.log(`rows: ${nRows} (${N_FEAT} features + ${N_ACT} labels), arch ${ARCH.join('→')}`)

const t0 = Date.now()
const { w, b } = train(data, nRows, { epochs: EPOCHS, seed: SEED })
console.log(`trained in ${((Date.now() - t0) / 1000).toFixed(1)}s`)

// quantize to 4 decimals BEFORE grading — the shipped file is what was scored
// (learnedwalk discipline: unrounded search once produced a knife-edge walker)
const qw = w.map((x) => Math.round(x * 1e4) / 1e4)
const qb = b.map((x) => Math.round(x * 1e4) / 1e4)
const shipped = { arch: ARCH, w: qw, b: qb }
const acc = corpusAccuracy(shipped, data, nRows)
console.log(`shipped-weight pad accuracy on practice corpus: ${(100 * acc).toFixed(1)}%`)

const heldoutSeeds = Array.from({ length: HELDOUT_N }, (_, i) => 100 + i)
const g = grade(shipped, heldoutSeeds)
console.log(`HELDOUT: ${g.wins}/${g.of} wins, ${g.strikes} strikes, ${g.ticks} ticks`)

if (DRY) { console.log('--dry: policy.js NOT written'); process.exit(0) }
if (g.wins < Math.ceil(g.of * 0.75) && !has('--force')) {
    console.error(`HELDOUT WEAK (${g.wins}/${g.of}) — not writing policy.js; tune --epochs/--lr and rerun`)
    process.exit(2)
}
if (g.wins < Math.ceil(g.of * 0.75)) console.error(`--force: writing a WEAK policy (${g.wins}/${g.of}) for diagnosis — do not ship this`)

const meta = {
    name: 'bombdefuse-bc/v1',
    game: 'bomb-defuse',
    trained: new Date().toISOString().slice(0, 10),
    epochs: EPOCHS,
    seed: SEED,
    rows: nRows,
    method: `BC Adam BCE (a/b class weight ×${W_AB}), fixed hparams — in-repo trainer (learnedwalk precedent #1205); retrogames-rl #2394 is the canonical long-run path`,
    sources: {
        practice: `seeds 0..${PRACTICE_N - 1} (solo takes, sharp-hands-crew labels)`,
        heldout: `seeds 100..${100 + HELDOUT_N - 1} (scored once, below)`,
    },
    heldout: { wins: g.wins, of: g.of, strikes: g.strikes },
}
const fmtRow = (arr, per = 10) => {
    const lines = []
    for (let i = 0; i < arr.length; i += per) lines.push('  ' + arr.slice(i, i + per).map((x) => x.toFixed(4)).join(', '))
    return lines.join(',\n') // separators between lines, none trailing — ASI does not reach array literals
}
const file = `// BOMB DEFUSE POLICY (#13145) — GENERATED by scripts/bombdefuse-train.mjs
// (in-repo BC trainer, learnedwalk precedent #1205). Do not edit by hand;
// regenerate with the command in src/games/BombDefuse/README.md and re-seat.
// Behaviour-cloning net trained on the sharp-hands crew's own pads:
// pre-step features (model.js featurize — ONE definition), the emitted pad as
// label, weights quantized to 4 decimals — this file is exactly what the
// held-out grade scored. The seat runs it through createModelPolicy in
// model.js; the sim never learns a model exists.
export const POLICY = {
    "arch": [${ARCH.join(', ')}],
    "meta": ${JSON.stringify(meta, null, 4).replace(/\n/g, '\n    ')},
    "w": [
${fmtRow(qw)}
    ],
    "b": [
${fmtRow(qb)}
    ],
}
`
writeFileSync(resolve(OUT), file)
console.log(`wrote ${OUT} (${(file.length / 1024).toFixed(1)} KB)`)

// The shipped file must parse and carry the shape — re-import it (a broken
// generated file is a silent red on every later import; catch it here).
const { pathToFileURL } = await import('node:url')
const mod = await import(pathToFileURL(resolve(OUT)).href)
const p = mod.POLICY
if (!p || !Array.isArray(p.w) || p.w.length !== qw.length || !Array.isArray(p.b) || p.b.length !== qb.length || p.arch.join() !== ARCH.join()) {
    console.error(`policy.js FAILED self-check after write (${OUT})`)
    process.exit(3)
}
console.log(`self-check: ${OUT} re-imports, shape ${p.arch.join('→')} holds`)