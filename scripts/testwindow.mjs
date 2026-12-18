#!/usr/bin/env node
// testwindow.mjs — the IO shell of #8348 test windows: one machine leaves
// the lanes for a fixed window to try a model, setting or version. The pure
// decisions live in lib/testwindow.mjs (the gate is testwindowcheck.mjs);
// this file is the launcher, the trap and the warden's rescue path.
//
//   testwindow start <machine> --experiment <id> [--minutes N] [--dry]
//   testwindow status
//   testwindow end <machine>
//   testwindow tick          (the warden calls this every tick — the trap's
//                             suspenders: an expired or SIGKILLed window is
//                             restored here, however the runner died)
//   testwindow runner <id>   (internal: the window's own process — drains,
//                             applies, holds to the timebox, restores on trap)
//   testwindow out [--shell|--json]   (readers: which lanes are out)
//   testwindow history [-n N]
//   testwindow measure <machine> [--days N] [--experiment <id>] [--json]
//                             (measurement at real depth: the lanes' own
//                             recorded prompt peaks — #8348 "Measure at the
//                             depth the lanes really run"; lib/testwindow-
//                             measure.mjs is the pure core)
//
// State: /tmp/forge/testwindows-state.json (runtime, never committed);
// records append to /tmp/forge/testwindow-records.jsonl. Registry (machines,
// experiment shelf, order): scripts/testwindows.json — the machine-side
// commands inside it are reviewed and owned by studio-infra.
//
// Fail-open is the law of every reader (a broken probe never blocks a kick,
// #7524's shape): `out` on a missing/empty state answers NOBODY is out.
// The one thing that must never fail open is the RESTORE: a window whose
// restore command dies stays active with restoreAttempts++ and an error on
// the record — an alarm, never a silent close (the lanes stay out until the
// trap puts them back; status says so).

import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, openSync, readFileSync, rmSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
    ACTIVE_PHASES, DRAIN_CAP_MIN_DEFAULT,
    machineOf, expOf, lanesOfMachine, sessionPat, laneLogs,
    outLanes, fitVerdict, startRefusal, windowExpired, drainCapExceeded,
    runnerLost, sessionCompletedAfter, recordFor,
    loadState, saveState, appendRecord,
} from './lib/testwindow.mjs'
import { measureMachine, measureLines, DEPTH_LOG_DEFAULT } from './lib/testwindow-measure.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const cmd = argv[0] || 'status'
const arg = (k, dflt) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt }
const has = (k) => argv.includes(k)
const REG = arg('--registry', join(HERE, 'testwindows.json'))
const LOGDIR = arg('--log-dir', '/tmp/forge')
const nowSec = () => Math.floor(Date.now() / 1000)

const reg = JSON.parse(readFileSync(REG, 'utf8'))
const statePath = has('--state') ? arg('--state') : (reg.stateFile || '/tmp/forge/testwindows-state.json')
const recordPath = has('--record') ? arg('--record') : (reg.recordFile || '/tmp/forge/testwindow-records.jsonl')
// The depth.mjs contract: --depth-log overrides, then DEPTH_LOG, then the
// same default depth.mjs itself reads (lib/testwindow-measure.mjs pins it).
const depthLogPath = arg('--depth-log', process.env.DEPTH_LOG || DEPTH_LOG_DEFAULT)

// --- small IO helpers ---------------------------------------------------------
// The registry's machine commands run in zsh where zsh exists (every lane
// machine is a Mac — the warden's production shell); the CI ubuntu runners
// have NO zsh, so a hardcoded /bin/zsh dies ENOENT there and reddened the
// night (#8419, nightly 50096394634) — fall back to bash, the same
// detection lanecheck.mjs uses since its own first zsh-less red run. The
// check's sandbox fixture commands are POSIX (they run on CI); the real
// registry commands (zsh-specific `print -r --`) only ever run on the Macs
// that have zsh.
const SHELL = (() => {
    try { execFileSync('zsh', ['-c', 'true'], { stdio: 'ignore', timeout: 5000 }); return 'zsh' } catch { return 'bash' }
})()
const sh = (script) => execFileSync(SHELL, ['-c', script], { encoding: 'utf8', timeout: 120000 })
const runCmds = (cmds) => (cmds || []).map((c) => sh(c))
const pidAlive = (pid) => {
    if (!pid) return false
    try { process.kill(pid, 0); return true } catch { return false }
}
const liveSessions = (lanes) => lanes.filter((l) => {
    try {
        execFileSync('pgrep', ['-f', sessionPat(l)], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })
        return true
    } catch { return false } // no match, or a blind witness: never claim a session
})
const hhmm = (sec) => new Date(sec * 1000).toISOString().slice(11, 16) + 'Z'

// A mkdir lock: the runner and the warden's tick both move the state, and
// mkdir is the only atomic primitive both can share. Stale lock (>120 s) is
// stolen — a dead holder must never wedge the trap.
function withLock(fn) {
    const lock = `${statePath}.lock`
    for (let i = 0; i < 2; i++) {
        try {
            mkdirSync(lock)
            break
        } catch (e) {
            if (e.code !== 'EEXIST') throw e
            let age = Infinity
            try { age = (nowSec() * 1000 - statSync(lock).mtimeMs) / 1000 } catch { age = Infinity }
            if (age > 120) { rmSync(lock, { recursive: true, force: true }); continue }
            throw new Error(`state lock held (${lock}, ${Math.round(age)}s old) — retry`)
        }
    }
    try { return fn() } finally {
        rmSync(lock, { recursive: true, force: true })
    }
}

// The runner's mutating paths wait for the lock instead of racing the tick
// (a restore that crosses a tick must serialize, or a stale copy re-arms a
// restore that already ran — a false alarm loop). 20 x 1.5 s covers a tick's
// ssh restore; past that the window stays active and the next tick rescues.
function withLockRetry(fn, tries = 20) {
    for (let i = 0; ; i++) {
        try { return withLock(fn) } catch (e) {
            if (!/state lock held/.test(String(e.message)) || i >= tries) throw e
            execFileSync('/bin/sleep', ['1.5'])
        }
    }
}

// State helpers that always write through the CURRENT state file (the state
// is the owner; in-memory copies go stale — the runner's trap handlers read
// the phase from here, never from a closure).
const curWin = (id) => loadState(statePath).windows.find((x) => x.id === id) || null
function persistWin(w) {
    const s = loadState(statePath)
    s.windows = s.windows.map((x) => (x.id === w.id ? w : x))
    saveState(statePath, s)
}

// --- the restore (the trap's hand) ---------------------------------------------
// Puts back the SNAPSHOT taken at start — never a hardcoded value. Returns
// { ok, error }. A failed restore leaves the window ACTIVE (retry next tick,
// alarm on the record); it never closes silently.
function doRestore(w) {
    // Idempotent: a window that already carries a restore is restored —
    // never re-run the commands over a settings file that is already back.
    if (w.restoredAt) return { ok: true, already: true }
    const e = expOf(reg, w.experiment)
    try {
        runCmds(e?.restore)
        w.phase = 'restored'
        w.restoredAt = new Date().toISOString()
        w.restoredAtSec = nowSec()
        w.restoreError = null
        return { ok: true }
    } catch (err) {
        w.restoreAttempts = (w.restoreAttempts || 0) + 1
        w.restoreError = String(err.message || err).slice(0, 300)
        return { ok: false, error: w.restoreError }
    }
}

// Move a finished window out of `windows` into the record file (one record
// per window — the output Jon and the viewer can read).
function closeWindow(w, extra) {
    const rec = recordFor(w, extra)
    appendRecord(recordPath, rec)
    const st = loadState(statePath)
    st.records.push(rec)
    st.windows = st.windows.filter((x) => x.id !== w.id)
    saveState(statePath, st)
    return rec
}

// --- proof: a real lane session completed on the machine (#8348 item 5) -------
function proofOf(w) {
    const restoredAtSec = w.restoredAtSec || (w.restoredAt ? Math.floor(Date.parse(w.restoredAt) / 1000) : null)
    for (const lane of w.outLanes || lanesOfMachine(reg, w.machine)) {
        const log = join(LOGDIR, laneLogs(lane))
        try {
            const text = readFileSync(log, 'utf8')
            if (sessionCompletedAfter(text, Math.floor(statSync(log).mtimeMs / 1000), restoredAtSec)) return lane
        } catch { /* no log yet */ }
    }
    return null
}
const PROOF_TIMEOUT_SEC = 24 * 3600 // a restore no session ever proves: record it honest, unblock the machine

// --- start ----------------------------------------------------------------------
function start() {
    const machineId = argv[1]
    const expId = arg('--experiment')
    if (!machineId || !expId) {
        console.log('usage: testwindow start <machine> --experiment <id> [--minutes N] [--dry]')
        process.exit(2)
    }
    const minutes = Number(arg('--minutes', 120))
    if (!(minutes > 0)) { console.log(`REFUSED: --minutes must be positive (got ${arg('--minutes')})`); process.exit(1) }
    const st = loadState(statePath)
    const refusal = startRefusal(st, reg, machineId, expId, nowSec())
    if (refusal) { console.log(`REFUSED: ${refusal}`); process.exit(1) }
    const m = machineOf(reg, machineId)
    const e = expOf(reg, expId)
    // Refuse before starting if the experiment does not fit (#8348 item 4).
    // --dry runs exactly this and nothing else: the verdict without the drain.
    let probe = null
    try {
        const out = sh((e.probe || '').replaceAll('__MODELDIR__', e.modelDir || '~/.omlx/models'))
        probe = JSON.parse(out.trim().split('\n').pop())
    } catch (err) {
        console.log(`REFUSED: the machine probe died (${String(err.message || err).slice(0, 200)}) — a window never starts on a machine that cannot answer (item 4)`)
        process.exit(1)
    }
    const verdict = fitVerdict(probe, e, m)
    // Measurement at real depth (#8348): the machine's lanes' own recorded
    // prompt peaks — the record's "numbers before" and the confirmation
    // input for the experiment's declared promptDepthGb. Fail-open: a depth
    // log that cannot be read annotates honest-empty, it never blocks.
    let baseline = null
    try { baseline = measureMachine(depthLogPath, reg, machineId, { days: 1, experiment: e }) }
    catch (err) { baseline = { machine: machineId, error: String(err.message || err).slice(0, 120) } }
    if (has('--dry')) {
        console.log(`DRY: ${machineId} / ${expId} — needs ${verdict.needsGb.toFixed(1)} GB (model ${probe.modelGb} + depth ${e.promptDepthGb}), avail ${probe.availGb} GB, swap ${probe.swapUsedGb} GB, ceiling ${probe.serverCapGb} GB`)
        console.log(verdict.fit ? 'DRY: FITS — the window would start' : `DRY: DOES NOT FIT — ${verdict.reasons.join('; ')}`)
        if (baseline && !baseline.error) for (const line of measureLines(baseline)) console.log(line)
        process.exit(verdict.fit ? 0 : 1)
    }
    if (!verdict.fit) { console.log(`REFUSED: the experiment does not fit ${machineId} — ${verdict.reasons.join('; ')} (item 4)`); process.exit(1) }

    const stamp = new Date().toISOString().replace(/[:]/g, '').slice(0, 13)
    const w = {
        id: `${machineId}-${stamp}`,
        machine: machineId,
        experiment: expId,
        started: new Date().toISOString(),
        startedSec: nowSec(),
        until: new Date((nowSec() + minutes * 60) * 1000).toISOString(),
        untilSec: nowSec() + minutes * 60,
        phase: 'draining',
        outLanes: lanesOfMachine(reg, machineId),
        depthBaseline: baseline,
        runnerPid: null,
        restoreAttempts: 0,
        killedMidway: false,
    }
    st.windows.push(w)
    saveState(statePath, st)
    console.log(`WINDOW ${w.id} — ${e.title} on ${m.name} (${machineId})`)
    console.log(`DRAIN: ${w.outLanes.join(', ')} out — the warden skips them, forge status shows "out: test window until ${hhmm(w.untilSec)}"; running sessions finish (cap ${DRAIN_CAP_MIN_DEFAULT} min, then skip tonight — never killed)`)
    // Spawn the runner (the trap's own hand): it drains, applies, holds to
    // the timebox and restores on EXIT/TERM/INT. A SIGKILL fires no trap —
    // the warden's tick is the suspenders (runnerLost → restore).
    const rlog = join(LOGDIR, `testwindow-${w.id}.log`)
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'runner', w.id, '--registry', REG, '--state', statePath, '--record', recordPath, '--log-dir', LOGDIR], {
        detached: true, stdio: ['ignore', openSync(rlog, 'a'), openSync(rlog, 'a')],
    })
    child.unref()
    const w2 = curWin(w.id)
    if (w2) { w2.runnerPid = child.pid; persistWin(w2) }
    console.log(`RUNNER pid ${child.pid} — log ${rlog}; END: forge testwindow end ${machineId} (the timebox ${hhmm(w.untilSec)}Z restores it automatically)`)
}

// --- the runner (internal) -------------------------------------------------------
function runner() {
    const id = argv[1]
    const first = curWin(id)
    if (!first) { console.log(`runner ${id}: no such window — exit`); process.exit(0) }
    const e = expOf(reg, first.experiment)
    let finished = false
    // Terminal without a restore: nothing was applied (cancelled/skipped).
    const finishBare = (phase, extra) => {
        if (finished) return
        finished = true
        withLockRetry(() => {
            const w = curWin(id)
            if (!w) return // ended by hand or by the tick — the state is the owner
            w.phase = phase
            closeWindow(w, { title: e.title, source: e.source, ...extra })
        })
    }
    // The trap's restore hand: reload the window (the phase lives in the
    // state, never in a closure), run the restore, persist. The window stays
    // `restored` — the warden's tick proves it (a real lane session
    // completing) and writes the record at the close.
    const finishRestore = (extra) => {
        if (finished) return
        finished = true
        withLockRetry(() => {
            const w = curWin(id)
            if (!w) return
            const r = doRestore(w)
            persistWin(w)
            if (r.ok) console.log(`runner ${id}: settings restored — proof pending (the tick records a completed lane session as the proof)`)
            else console.log(`runner ${id}: RESTORE FAILED (${r.error}) — the window stays active, the tick retries`)
        })
    }
    // The trap: clean exit and TERM/INT restore whatever was applied; a
    // SIGKILL fires nothing — the warden's tick rescues that shape. The
    // phase is read from the STATE at signal time, never from a closure.
    process.on('SIGTERM', () => {
        if (curWin(id)?.phase === 'active') finishRestore({ verdict: 'restored', notes: 'trap: SIGTERM' })
        else finishBare('cancelled', { verdict: 'cancelled: drained before apply', notes: 'trap: SIGTERM' })
    })
    process.on('SIGINT', () => {
        if (curWin(id)?.phase === 'active') finishRestore({ verdict: 'restored', notes: 'trap: SIGINT' })
        else finishBare('cancelled', { verdict: 'cancelled: drained before apply', notes: 'trap: SIGINT' })
    })
    process.on('exit', () => { if (!finished && curWin(id)?.phase === 'active') finishRestore({ verdict: 'restored', notes: 'trap: exit' }) })

    // 1. DRAIN, DON'T CUT: wait for running sessions to finish — cap, then
    //    skip tonight rather than kill (item 1).
    const capUntil = first.startedSec + DRAIN_CAP_MIN_DEFAULT * 60
    while (nowSec() < capUntil) {
        const cur = curWin(id)
        if (!cur || cur.phase !== 'draining') return // ended by hand / tick
        if (liveSessions(cur.outLanes || []).length === 0) break
        if (windowExpired(cur, nowSec())) { finishBare('cancelled', { verdict: 'skipped: timebox passed while draining — nothing applied', notes: 'drain cap' }); return }
        execFileSync('/bin/sleep', ['60'])
    }
    let cur = curWin(id)
    if (!cur || cur.phase !== 'draining') return
    if (liveSessions(cur.outLanes || []).length > 0) {
        finishBare('skipped', { verdict: 'skipped: a session would not finish within the cap — skip tonight, never kill (item 1)', notes: 'drain cap' })
        return
    }
    // 2. Snapshot the current settings, THEN apply the one change (item 6).
    //    The restore puts the snapshot back — whatever the cap was before.
    //    Under the lock: snapshot→apply→active is one atomic experiment
    //    start, and the tick can never interleave a restore mid-apply.
    let diedIn = 'snapshot'
    try {
        withLockRetry(() => {
            try { runCmds(e.snapshot) } catch (err) { diedIn = 'snapshot'; throw err }
            diedIn = 'apply'
            runCmds(e.apply)
            const w = curWin(id)
            if (w) { w.phase = 'active'; w.appliedAt = new Date().toISOString(); persistWin(w) }
        })
    } catch (err) {
        if (diedIn === 'snapshot') {
            // Nothing changed — close honest, no restore to run.
            finishBare('cancelled', { verdict: `cancelled: snapshot failed (${String(err.message || err).slice(0, 160)}) — nothing changed`, notes: 'snapshot' })
            return
        }
        // The experiment may be half-applied — still an applied experiment:
        // restore first. Restore OK -> close honest. Restore FAILED -> the
        // window stays ACTIVE (the tick retries; the lanes stay out until
        // the settings are back — an alarm, never a silent close).
        let restored = false
        try {
            withLockRetry(() => {
                const w = curWin(id)
                if (!w) return
                const r = doRestore(w)
                persistWin(w)
                restored = r.ok
            })
        } catch { restored = false }
        if (restored) {
            finishBare('cancelled', { verdict: `failed: apply error (${String(err.message || err).slice(0, 160)}) — settings restored`, notes: 'apply' })
        } else {
            console.log(`runner ${id}: apply failed AND restore did not complete (${String(err.message || err).slice(0, 160)}) — the window stays active, the tick retries`)
        }
        return
    }
    const applied = curWin(id)
    if (!applied) return
    console.log(`runner ${id}: experiment APPLIED (${e.title}) — holding to ${hhmm(applied.untilSec)}Z`)
    // 3. Hold to the timebox. The trap restores on the way out. The state
    //    is re-read every wake: an external timebox change (`end`, a hand
    //    edit) takes effect on the next wake, never on a stale copy.
    for (;;) {
        const c2 = curWin(id)
        if (!c2 || (c2.phase !== 'active' && c2.phase !== 'draining')) return // ended by hand / tick
        if (nowSec() >= c2.untilSec) break
        execFileSync('/bin/sleep', ['5'])
    }
    finishRestore({ verdict: 'restored', notes: 'trap: timebox reached' })
}

// --- tick: the warden's rescue path -----------------------------------------------
// Called every warden tick. Moves every window that needs moving:
//   draining + cap passed      -> skipped (skip tonight, never kill)
//   draining + runner dead     -> cancelled (nothing was applied)
//   active + expired           -> restore
//   active + runner dead       -> restore (killedMidway: the SIGKILL shape)
//   restored + session proved  -> proven, record written, machine unblocked
//   restored + 24 h no proof   -> recorded honest, unproven
//   restore failed             -> retried (attempts++, error on the record)
function tick() {
    const moved = []
    withLock(() => {
        const st = loadState(statePath)
        for (const w of [...st.windows]) {
            if (w.phase === 'draining') {
                if (drainCapExceeded(w, nowSec())) {
                    closeWindow(w, { verdict: 'skipped: drain cap passed — skip tonight, never kill (item 1)', notes: 'tick: drain cap' })
                    moved.push(`${w.id}:skipped`)
                } else if (runnerLost(w, pidAlive(w.runnerPid), nowSec())) {
                    w.killedMidway = true
                    closeWindow(w, { verdict: 'cancelled: runner died while draining — nothing applied', notes: 'tick: runner lost' })
                    moved.push(`${w.id}:cancelled(runner-lost)`)
                }
                continue
            }
            if (w.phase === 'active') {
                const dead = runnerLost(w, pidAlive(w.runnerPid), nowSec())
                if (windowExpired(w, nowSec()) || dead) {
                    if (dead) w.killedMidway = true
                    const r = doRestore(w)
                    persistWin(w)
                    if (r.ok) {
                        // Restored, NOT closed: the window waits in `restored`
                        // until a real lane session completes (the proof —
                        // "the server answers" is not it) or the 24 h proof
                        // timeout closes it honest. The record rides the close.
                        moved.push(`${w.id}:restored${dead ? '(killed-midway)' : '(expired)'} — proof pending`)
                    } else {
                        moved.push(`${w.id}:RESTORE-FAILED(${r.error})`)
                    }
                }
                continue
            }
            if (w.phase === 'restored') {
                const lane = proofOf(w)
                if (lane) {
                    closeWindow(w, { proven: true, verdict: 'restored+proven: a real lane session completed after the restore', notes: `proof: ${lane}` })
                    moved.push(`${w.id}:proven(${lane})`)
                } else if (w.restoredAtSec && nowSec() > w.restoredAtSec + PROOF_TIMEOUT_SEC) {
                    closeWindow(w, { proven: false, verdict: 'restored but UNPROVEN — no lane session completed within 24 h', notes: 'tick: proof timeout' })
                    moved.push(`${w.id}:restored-unproven`)
                }
                continue
            }
        }
    })
    const st = loadState(statePath)
    const out = outLanes(st, reg, nowSec())
    console.log(`tick: ${moved.length ? moved.join(' ') : 'no movement'}${out.length ? ` — out: ${out.join(', ')}` : ''}`)
}

// --- status / end / out / history ---------------------------------------------------
function status() {
    const st = loadState(statePath)
    const out = outLanes(st, reg, nowSec())
    if (!st.windows.length) { console.log('test windows: none — every machine is in the lanes'); return }
    for (const w of st.windows) {
        const age = Math.round((nowSec() - (w.startedSec || 0)) / 60)
        console.log(`${w.id} — ${w.machine} — ${w.experiment} — phase ${w.phase} (${age}m in, until ${w.untilSec ? hhmm(w.untilSec) + 'Z' : '?'}${w.killedMidway ? ', KILLED MIDWAY' : ''}${w.restoreError ? `, RESTORE ERROR: ${w.restoreError}` : ''})`)
        if (w.phase === 'restored') console.log(`  restore done ${w.restoredAt} — proof pending: a real lane session must complete on ${w.machine} (the server answering is not the proof)`)
    }
    console.log(`out: ${out.length ? out.join(', ') : 'nobody'} — lanes a live window has taken out (the warden skips them, forge status shows it)`)
    const recent = st.records.slice(-3)
    if (recent.length) {
        console.log('recent records:')
        for (const r of recent) console.log(`  ${r.ended} ${r.machine} ${r.experiment} — ${r.verdict}${r.killedMidway ? ' (killed midway)' : ''}${r.proven ? ' [proven]' : ''}`)
    }
}

function end() {
    const machineId = argv[1]
    if (!machineId) { console.log('usage: testwindow end <machine>'); process.exit(2) }
    withLock(() => {
        const st = loadState(statePath)
        const w = st.windows.find((x) => x.machine === machineId && (ACTIVE_PHASES.includes(x.phase) || x.phase === 'restored'))
        if (!w) { console.log(`end: ${machineId} has no window — nothing to end`); return }
        if (w.phase === 'restored') {
            const lane = proofOf(w)
            if (lane) { closeWindow(w, { proven: true, verdict: 'restored+proven', notes: `proof: ${lane} (end)` }); console.log(`end: ${machineId} closed — proven by ${lane}`) }
            else { console.log(`end: ${machineId} is restored but UNPROVEN — a real lane session has not completed since the restore; the record waits (or the 24 h proof timeout closes it honest)`) }
            return
        }
        const killed = w.phase === 'active'
        if (killed) {
            const r = doRestore(w)
            persistWin(w)
            if (!r.ok) { console.log(`end: RESTORE FAILED (${r.error}) — the window stays active, the tick retries; the lanes stay out until the settings are back`); return }
            console.log(`end: ${machineId} settings restored, lanes back — proof pending: a real lane session must complete on the machine (the tick records it)`)
            return
        }
        closeWindow(w, { verdict: 'cancelled (ended by hand, nothing applied)', notes: `end ${machineId}` })
        console.log(`end: ${machineId} closed — nothing was applied, lanes back`)
    })
}

function out() {
    const st = loadState(statePath)
    const lanes = outLanes(st, reg, nowSec())
    if (has('--json')) { console.log(JSON.stringify({ out: lanes })); return }
    // shell mode: eval-ready, single-quoted literal only (the lane-table shape)
    console.log(`TW_OUT='${lanes.join(' ')}'`)
}

function history() {
    const n = Number(arg('-n', 10))
    let lines = []
    try { lines = readFileSync(recordPath, 'utf8').trim().split('\n').filter(Boolean) } catch { /* no records yet */ }
    if (!lines.length) { console.log('history: no windows recorded yet'); return }
    for (const l of lines.slice(-n)) {
        try {
            const r = JSON.parse(l)
            console.log(`${r.ended} ${r.machine} ${r.experiment} — ${r.verdict}${r.killedMidway ? ' (killed midway)' : ''}${r.proven ? ' [proven]' : ''}${r.restoreError ? ` RESTORE-ERROR: ${r.restoreError}` : ''}`)
        } catch { console.log(l.slice(0, 200)) }
    }
}

// --- measure: real depth for one machine's lanes (#8348 What runs inside) ------
function measure() {
    const machineId = argv[1]
    if (!machineId) { console.log('usage: testwindow measure <machine> [--days N] [--experiment <id>] [--json] [--depth-log path]'); process.exit(2) }
    if (!machineOf(reg, machineId)) { console.log(`REFUSED: unknown machine "${machineId}" — the registry names ${reg.machines.map((m) => m.id).join(', ')}`); process.exit(2) }
    let exp = null
    const expId = arg('--experiment')
    if (expId) {
        exp = expOf(reg, expId)
        if (!exp) { console.log(`REFUSED: unknown experiment "${expId}" — the shelf holds ${reg.experiments.map((e) => e.id).join(', ')}`); process.exit(2) }
        if (exp.machine !== machineId) { console.log(`REFUSED: experiment "${expId}" belongs to ${exp.machine}, not ${machineId} — measurement follows the same one-change-per-machine law`) ; process.exit(2) }
    }
    const days = Number(arg('--days', 1))
    const m = measureMachine(depthLogPath, reg, machineId, { days: days > 0 ? days : 1, experiment: exp })
    if (has('--json')) { console.log(JSON.stringify(m)); return }
    for (const line of measureLines(m)) console.log(line)
}

if (cmd === 'start') start()
else if (cmd === 'runner') runner()
else if (cmd === 'tick') tick()
else if (cmd === 'status') status()
else if (cmd === 'end') end()
else if (cmd === 'out') out()
else if (cmd === 'history') history()
else if (cmd === 'measure') measure()
else { console.log('usage: testwindow start <machine> --experiment <id> [--minutes N] [--dry] | status | end <machine> | tick | out [--shell|--json] | history [-n N] | measure <machine> [--days N] [--experiment <id>] [--json]'); process.exit(2) }