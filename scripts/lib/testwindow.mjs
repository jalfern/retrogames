// testwindow.mjs — the PURE core of #8348 test windows: a scheduled,
// forge-aware slot where one machine leaves the lanes to try models,
// settings and updates. Decisions only; the IO shell is scripts/testwindow.mjs
// (bin) and the gate is scripts/testwindowcheck.mjs.
//
// The laws this file carries (each is an assertion in the check):
//   1. DRAIN, DON'T CUT (#8348 item 1) — a window stops handing its
//      machine's lanes new work; running sessions finish (a cap, then skip
//      the night rather than kill). outLanes() is the drain's carrier: the
//      warden, forge status and both launchers read it, never a label.
//   2. ONE MACHINE AT A TIME, NEVER TWO (item 3) — startRefusal() refuses a
//      second active window on ANY machine, and orderGate() keeps the M3
//      Studio (forge home, serves the critic's judge) last: every earlier
//      machine in `order` needs one PROVEN window before its turn.
//   3. REFUSE BEFORE STARTING IF IT DOES NOT FIT (item 4) — fitVerdict():
//      model size plus real prompt depth against free memory with margin;
//      swap already in use; a model server that admits the model within a
//      few GB of its ceiling. Any one condition refuses.
//   4. HARD TIMEBOX + AUTOMATIC RESTORE (item 5) — the window carries an
//      `until` (the trap restores at it however the runner died: clean
//      exit, TERM, or SIGKILL the warden's tick rescues). The restore
//      puts back the SNAPSHOT taken at start — never a hardcoded value.
//      Restore is followed by PROOF: a real lane session completes on the
//      machine (sessionCompletedAfter), not just "the server answers".
//   5. ONE CHANGE PER WINDOW (item 6) — a window names exactly one
//      experiment; the registry holds the shelf, start() refuses anything
//      else. Attribution is the point.
//
// Phase machine: draining → active → restored → proven (record written);
// draining → skipped (the drain cap passed with a session still running —
// "skip tonight rather than kill"); restore failure keeps the window ACTIVE
// with restoreAttempts++ — a failed restore is an alarm, never a silent
// close (the lanes stay out until the trap puts them back).

export const ACTIVE_PHASES = ['draining', 'active']
export const OPEN_PHASES = [...ACTIVE_PHASES, 'restored']
export const DRAIN_CAP_MIN_DEFAULT = 45

// --- registry readers ------------------------------------------------------
export const machineOf = (reg, id) => (reg.machines || []).find((m) => m.id === id) || null
export const expOf = (reg, id) => (reg.experiments || []).find((e) => e.id === id) || null
export const lanesOfMachine = (reg, id) => {
    const m = machineOf(reg, id)
    return m ? (m.lanes || []) : []
}

// Session identity lives in the prompt (forge.sh's SLOT_PAT / forge-qa.sh's
// node word), so "is a session of this lane running?" is a pgrep on this.
// Deliberate duplication of lib/lanes.mjs lanePattern for the builder ids —
// the runner must not carry the lanes.mjs import closure (settled/squads)
// into the materialised /tmp/forge copy; the check pins the two together.
export const sessionPat = (lane) => (/^[a-e]$/.test(lane)
    ? (lane === 'a' ? 'opencode run.*THE FORGE( on slot a)?\\.'
        : `opencode run.*THE FORGE on slot ${lane}\\.`)
    : `opencode run.*QA MASTER on node ${lane}\\.`)

// Lane log paths under /tmp/forge — the forge table (lib/lanes.mjs LOG) for
// builder ids, the warden's QA naming (last-qa.log for mini, last-qa-<node>.
// log for the rest). Pinned by the check against both sources.
export const laneLogs = (lane) => (/^[a-e]$/.test(lane)
    ? (lane === 'a' ? 'last.log' : `last-forge-${lane}.log`)
    : (lane === 'mini' ? 'last-qa.log' : `last-qa-${lane}.log`))

// --- the drain (#8348 item 1) -----------------------------------------------
// Lanes a live window has taken out: draining or active windows (the drain
// holds until the restore lifts it; a restored window's lanes are BACK —
// the proof session is what the restored lane runs next).
export function outLanes(state, reg, nowSec = Math.floor(Date.now() / 1000)) {
    const out = []
    for (const w of state?.windows || []) {
        if (!ACTIVE_PHASES.includes(w.phase)) continue
        for (const l of w.outLanes || lanesOfMachine(reg, w.machine)) {
            if (!out.includes(l)) out.push(l)
        }
    }
    return out
}

// --- refuse-if-it-does-not-fit (#8348 item 4) --------------------------------
// probe: { availGb, modelGb, swapUsedGb, serverCapGb } — the machine's own
// numbers (the registry `probe` command; studio-infra owns them).
// exp: { promptDepthGb, nearCapGb }. machine: { marginGb }.
// needsGb = model size + the real prompt depth at the experiment's cap.
export function fitVerdict(probe, exp, machine) {
    const reasons = []
    const p = probe || {}
    const needs = (p.modelGb || 0) + (exp?.promptDepthGb || 0)
    const margin = machine?.marginGb || 0
    if (!Number.isFinite(p.availGb)) reasons.push('probe gave no availGb — the machine cannot say what it can hold')
    else if (p.availGb - margin < needs) {
        reasons.push(`memory: needs ${needs.toFixed(1)} GB (model ${p.modelGb} + depth ${exp?.promptDepthGb}), free ${p.availGb} GB with ${margin} GB margin`)
    }
    if ((p.swapUsedGb || 0) > 0) reasons.push(`swap already in use (${p.swapUsedGb} GB)`)
    if (!Number.isFinite(p.serverCapGb)) reasons.push('probe gave no serverCapGb — the server cannot say its ceiling')
    else if (p.serverCapGb - needs < (exp?.nearCapGb ?? 4)) {
        reasons.push(`ceiling: the model server admits the model with ${(p.serverCapGb - needs).toFixed(1)} GB to spare (< ${exp?.nearCapGb ?? 4} GB)`)
    }
    return { fit: reasons.length === 0, needsGb: needs, reasons }
}

// --- one machine at a time + the order (#8348 item 3) ------------------------
export function startRefusal(state, reg, machineId, expId, nowSec = Math.floor(Date.now() / 1000)) {
    const m = machineOf(reg, machineId)
    if (!m) return `unknown machine "${machineId}" — the registry names ${reg.machines.map((x) => x.id).join(', ')}`
    const e = expOf(reg, expId)
    if (!e) return `unknown experiment "${expId}" — the shelf holds ${reg.experiments.map((x) => x.id).join(', ')}`
    if (e.machine !== machineId) return `experiment "${expId}" belongs to ${e.machine}, not ${machineId} — one change per window, on its own machine (item 6)`
    const live = (state?.windows || []).filter((w) => OPEN_PHASES.includes(w.phase))
    const onThis = live.find((w) => w.machine === machineId)
    if (onThis) return `${machineId} already has a window (${onThis.id}, phase ${onThis.phase}) — one machine at a time, never two (item 3)`
    const other = live.find((w) => ACTIVE_PHASES.includes(w.phase))
    if (other) return `another window is ACTIVE on ${other.machine} (${other.id}) — one machine at a time, never two (item 3)`
    // orderGate: the M3 Studio is last — every earlier machine needs a PROVEN
    // window (a record with proven set) before this machine's turn.
    const order = reg.order || []
    const idx = order.indexOf(machineId)
    if (idx > 0) {
        const records = state?.records || []
        for (const earlier of order.slice(0, idx)) {
            const proven = records.some((r) => r.machine === earlier && r.proven)
            if (!proven) return `order: ${earlier} has no proven window yet — machines go in order ${order.join(' → ')} and the M3 Studio is last, only after the others have run clean for a week (item 3)`
        }
    }
    return null
}

// --- the timebox (#8348 item 5) ----------------------------------------------
export const windowExpired = (w, nowSec = Math.floor(Date.now() / 1000)) =>
    ACTIVE_PHASES.includes(w.phase) && w.untilSec != null && nowSec > w.untilSec

// Drain cap: a draining window whose sessions will not finish within the cap
// is skipped tonight — "wait for running sessions to finish (cap, then skip
// tonight rather than kill)".
export const drainCapExceeded = (w, nowSec = Math.floor(Date.now() / 1000), capMin = DRAIN_CAP_MIN_DEFAULT) =>
    w.phase === 'draining' && w.startedSec != null && nowSec > w.startedSec + capMin * 60

// The runner is dead and the window is not finished — the warden's tick
// rescues what the runner's trap could not (SIGKILL fires no trap).
export const runnerLost = (w, pidAlive, nowSec = Math.floor(Date.now() / 1000)) =>
    ACTIVE_PHASES.includes(w.phase) && w.runnerPid != null && !pidAlive

// --- the proof (#8348 item 5) -------------------------------------------------
// A real lane session COMPLETED on the machine after the restore: the
// launcher's final `session exit=N` line (the same tail rule as lanebusy's
// deadEvidence) with the log written after restoredAt. "The server answers"
// is explicitly not the proof.
export function sessionCompletedAfter(tailText, mtimeSec, restoredAtSec) {
    if (!tailText || restoredAtSec == null) return false
    if (mtimeSec == null || mtimeSec <= restoredAtSec) return false
    return /session exit=\d/.test(String(tailText).slice(-200))
}

// --- records (the output Jon and the viewer can read) --------------------------
export function recordFor(w, extra = {}) {
    return {
        id: w.id,
        machine: w.machine,
        experiment: w.experiment,
        title: extra.title || '',
        started: w.started || null,
        until: w.until || null,
        ended: extra.ended || new Date().toISOString(),
        killedMidway: !!w.killedMidway,
        restored: !!w.restoredAt,
        proven: !!extra.proven,
        verdict: extra.verdict || 'restored',
        restoreAttempts: w.restoreAttempts || 0,
        restoreError: w.restoreError || null,
        depthBaseline: w.depthBaseline || null,
        notes: extra.notes || '',
        source: extra.source || '',
        ...extra.record,
    }
}

// --- state file IO (atomic: temp + rename; the lock lives in the bin) ---------
import { readFileSync, writeFileSync, renameSync, mkdirSync, appendFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const EMPTY_STATE = { windows: [], records: [] }

export function loadState(path) {
    try {
        const s = JSON.parse(readFileSync(path, 'utf8'))
        return { windows: s.windows || [], records: s.records || [] }
    } catch {
        return { windows: [], records: [] }
    }
}

export function saveState(path, state) {
    mkdirSync(dirname(path), { recursive: true })
    const tmp = `${path}.tmp-${process.pid}`
    writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n')
    renameSync(tmp, path)
}

export function appendRecord(path, rec) {
    mkdirSync(dirname(path), { recursive: true })
    appendFileSync(path, JSON.stringify(rec) + '\n')
}