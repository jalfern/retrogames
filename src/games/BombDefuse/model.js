// BOMB DEFUSE MODEL (#1712 S2) — the seat's own senses, the same doctrine as
// Gauntlet's model.js (#2299 lineage) and FloorBoss's (#2805): features are
// what a player AT THIS SEAT can NOTICE on the shared panel. Bomb Defuse
// splits EFFORT, not information (engine header): both seats see the fuse, the
// gauge, the cutter lamps and the window bar — so both read the same board,
// plus their own seat facts (which role THIS step asks of them).
//
// One definition: the S2 dataset featurizes with THIS file (scripts/
// plaicraft-dataset.mjs ADAPTERS['bomb-defuse']), a trainer eats these rows,
// and a seat agent that drops in later runs the same senses — a model can
// never train on one world and play on another (the silent-teacher bug class).
//
// `seat` is 0|1 — the seats here are roles, not positions, so no entity
// argument is needed; everything else rides gs. `mem.pa` is the seat's own pad
// last tick (the autoregressive lane), same discipline as Gauntlet/FloorBoss.
//
// Hash-clean: pure reads of gs only — never gs.write, never rng. When the run
// is OVER (done), the live-step reads (kind, window, cutter, gauge) go quiet
// at 0 — gs.bomb may have walked past the last bomb on a win, and the closing
// row must not index it (the end state still reads: fuse, strikes, done bits).

import {
    BOMBS, COLORS, SYNC, CUT, VENT,
    curStep, curWindow, needleOf, ZONE_HALF, seatAsk,
} from './engine.js'
import { POLICY } from './policy.js' // #13145: the trained BC weights (generated — scripts/bombdefuse-train.mjs)

export const FEAT_NAMES = [
    'bombFrac', 'stepFrac', 'fuseFrac', 'strikesFrac',
    'kindSync', 'kindCut', 'kindVent', 'intro', 'stepWFrac', 'winTimer',
    'myKey', 'partnerKey', 'myArmed', 'partnerArmed', 'myAsk', 'partnerAsk',
    'targetRed', 'targetBlue', 'targetGreen', 'targetYellow', 'cutterDist', 'cutterDir',
    'needle', 'zone', 'inZone', 'held', 'holderIsMe', 'soloCrew', 'seatId',
    'prevLeft', 'prevRight', 'prevUp', 'prevDown', 'prevA', 'prevB',
]
export const N_FEAT = FEAT_NAMES.length // 35
export const N_ACT = 6 // left, right, up, down, A, B — the dpad six

const clamp01 = (v) => Math.max(0, Math.min(1, v))

// featurize(gs, seat, mem) — see header. The caller banks mem.pa with the
// seat's decoded pad after the label, so intent continues across ticks.
export function featurize(gs, seat, mem) {
    const f = new Array(N_FEAT)
    const other = 1 - seat
    const over = !!gs.done
    // the case ledger — the numbers both seats read off the plate
    f[0] = clamp01(Math.min(gs.bomb, BOMBS) / BOMBS)
    f[1] = over ? 1 : clamp01(gs.step / gs.bombs[Math.min(gs.bomb, BOMBS - 1)].steps.length)
    f[2] = over ? (gs.won ? 1 : 0) : clamp01(gs.fuse / gs.bombs[Math.min(gs.bomb, BOMBS - 1)].fuse0)
    f[3] = clamp01(gs.strikes / 3)
    // the live step: kind one-hot, read-grace, window progress
    const st = over ? null : curStep(gs)
    f[4] = st && st.kind === SYNC ? 1 : 0
    f[5] = st && st.kind === CUT ? 1 : 0
    f[6] = st && st.kind === VENT ? 1 : 0
    f[7] = !over && gs.intro > 0 ? 1 : 0
    f[8] = over ? 0 : clamp01(gs.stepT / curWindow(gs))
    f[9] = over ? 0
        : st.kind === SYNC ? clamp01(gs.keyT / curWindow(gs))
            : st.kind === CUT ? clamp01(gs.armedT / curWindow(gs))
                : 0
    // the seat lamps on the plate (both seats' latches are visible to both)
    f[10] = gs.keys[seat] ? 1 : 0
    f[11] = gs.keys[other] ? 1 : 0
    f[12] = gs.armed[seat] ? 1 : 0
    f[13] = gs.armed[other] ? 1 : 0
    // whose debt is outstanding — THE law of this game (engine.seatAsk),
    // already the HUD's own chip logic; the model reads the same ask the crew reads
    const ask = seatAsk(gs)
    f[14] = ask && ask.ask[seat] ? 1 : 0
    f[15] = ask && ask.ask[other] ? 1 : 0
    // the CUT plate: target one-hot + the shortest walk from this seat's blade
    const d = st && st.kind === CUT ? (st.color - gs.sel[seat] + COLORS.length) % COLORS.length : 0
    for (let c = 0; c < COLORS.length; c++) f[16 + c] = st && st.kind === CUT && st.color === c ? 1 : 0
    f[20] = st && st.kind === CUT ? d / (COLORS.length - 1) : 0
    f[21] = st && st.kind === CUT ? (d === 0 ? 0 : d <= 2 ? 1 : -1) : 0 // +1 up-cycles, −1 down-cycles
    // the VENT gauge — the needle rides the same integer sine the sim hashes
    f[22] = over ? 0 : needleOf(gs) / 1000
    f[23] = gs.zone / 700
    f[24] = st && st.kind === VENT && Math.abs(needleOf(gs) - gs.zone) <= ZONE_HALF[gs.bomb] ? 1 : 0
    f[25] = gs.held ? 1 : 0
    f[26] = st && st.kind === VENT && st.holder === seat ? 1 : 0
    // crew facts: solo (CPU partner) vs two humans changes what the partner lamp MEANS
    f[27] = gs.players === 1 ? 1 : 0
    f[28] = seat === 1 ? 1 : 0
    // autoregressive: the last emitted pad
    if (mem && mem.pa) {
        const pa = mem.pa
        f[29] = pa.left ? 1 : 0
        f[30] = pa.right ? 1 : 0
        f[31] = pa.up ? 1 : 0
        f[32] = pa.down ? 1 : 0
        f[33] = pa.a ? 1 : 0
        f[34] = pa.b ? 1 : 0
    } else { f.fill(0, 29, N_FEAT) }
    return f
}

// --- #13145: the trained policy as a seat ---------------------------------------
// forward pass over { arch, w, b } — tanh hidden layers, sigmoid outputs
// (Gauntlet's model.js shape, #1625 lineage — one house forward).
export function forward(policy, x) {
    const { arch, w, b } = policy
    let a = x
    let off = 0, bOff = 0
    for (let l = 0; l < arch.length - 1; l++) {
        const ni = arch[l], no = arch[l + 1]
        const out = new Array(no)
        for (let j = 0; j < no; j++) {
            let s = b[bOff + j]
            for (let i = 0; i < ni; i++) s += w[off + j * ni + i] * a[i]
            out[j] = l < arch.length - 2 ? Math.tanh(s) : 1 / (1 + Math.exp(Math.max(-35, Math.min(35, -s))))
        }
        off += ni * no
        bOff += no
        a = out
    }
    return a // N_ACT sigmoids: left, right, up, down, A, B
}

// Make the WATCH seat's model brain: decide(gs, seat) -> THE one pad for that
// seat. `policy` defaults to the shipped weights; the harness injects mutants
// through the argument. The seat reads featurize() — the same sensors the
// solver crew's seat reads — and banks its emitted pad into mem.pa after the
// label (the autoregressive lane the dataset rows were trained with, one
// discipline). The sim never learns a model exists: pads out, like every
// seat source. The seat laws (take-back, the #1656 online no-op, the run-end
// release) live upstream in the WATCH wiring — shared with the solver seat.
export function createModelPolicy(policy = POLICY) {
    const mems = [{}, {}]
    const off = () => ({ up: false, down: false, left: false, right: false, a: false, b: false })
    return {
        name: policy.meta ? policy.meta.name : 'model/v1',
        meta: policy.meta || null,
        reset() { mems[0] = {}; mems[1] = {} },
        decide(gs, seat) {
            const s = seat === 1 ? 1 : 0
            if (!gs || gs.done) return off()
            const pr = forward(policy, featurize(gs, s, mems[s]))
            const pad = {
                left: pr[0] > 0.5, right: pr[1] > 0.5, up: pr[2] > 0.5,
                down: pr[3] > 0.5, a: pr[4] > 0.5, b: pr[5] > 0.5,
            }
            mems[s].pa = pad // bank after the label — intent continues across ticks
            return pad
        },
    }
}
