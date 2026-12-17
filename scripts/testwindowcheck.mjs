#!/usr/bin/env node
// TESTWINDOWCHECK — the #8348 test-window gate, offline and sandboxed.
//
//   npm run testwindowcheck
//
// The issue's own check, made real: "start a window, kill the experiment
// halfway, assert the lane is back and a session completes." Everything runs
// in a temp sandbox — a fake machine whose "settings" are a local file, a
// fake experiment whose apply/restore/snapshot/probe are local file ops, and
// lane ids no real session can ever match (the drain's pgrep is safe here).
// NO ssh, NO network, NO real machine, NO real lane is touched.
//
// It proves four things (the harness law, platform shape):
//   BOOTS   — every subcommand answers; empty state fails open (nobody out).
//   RULES   — refuse-if-it-does-not-fit (all three item-4 conditions),
//             one machine at a time, the M3-Studio-last order gate, one
//             change per window, the drain carrier the warden/forge/
//             launchers read, the drain cap ("skip tonight, never kill"),
//             the restore that puts back the SNAPSHOT, a failed restore that
//             alarms instead of closing silent, and the wiring pins across
//             warden.sh / forge / forge.sh / forge-qa.sh.
//   MEASURES — measurement at real depth (#8348 stage 2): the lanes' own
//             recorded prompt peaks (depth.mjs's ledger), the last-day
//             window, the LANES.md alias map, cap stress, honest-empty,
//             and the baseline the record carries as its numbers before.
//   WINS    — the full lifecycle: start → drain → apply → SIGKILL the
//             experiment halfway → the warden's tick restores (killed
//             midway) → the lane is BACK → a real lane session completing
//             is the proof → one record written.
//
// Proven able to fail: gutting the drain's phase filter in lib/testwindow.mjs
// (outLanes counting `restored`) reddens the "lane is back" assertion — the
// mutation was run by hand once at filing (#8348), as the harness law asks.

import { spawnSync, execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const BIN = join(HERE, 'testwindow.mjs')
const WARDEN = join(HERE, 'warden.sh')
const FORGE = join(HERE, 'forge')
const FORGESH = join(HERE, 'forge.sh')
const FORGEQA = join(HERE, 'forge-qa.sh')
const REGISTRY = join(HERE, 'testwindows.json')

let passes = 0, fails = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const nap = (sec) => execFileSync('/bin/sleep', [String(sec)])
const pidAlive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true } catch { return false } }

// The warden's TW_OUT reader — the SAME program the warden runs (pinned
// verbatim against warden.sh in S8, and run here against sandbox state so
// the carrier's behavior is proven, not just its text).
const WARDEN_JQ = '[(.windows[]? | select(.phase == "draining" or .phase == "active") | (.outLanes // [])[])] | unique | join(" ")'
const wardenOut = (statePath) => {
    const r = spawnSync('jq', ['-r', WARDEN_JQ, statePath], { encoding: 'utf8', timeout: 10000 })
    return r.status === 0 ? r.stdout.trim() : null
}

// --- sandbox -------------------------------------------------------------------
const sandboxes = []
const runnerPids = new Set()
function mkSandbox() {
    const dir = mkdtempSync(join(tmpdir(), 'tw-check-'))
    sandboxes.push(dir)
    writeFileSync(join(dir, 'config.json'), '{"max_context_window": 262144}\n')
    writeFileSync(join(dir, 'probe.json'), JSON.stringify({ availGb: 56, modelGb: 22, swapUsedGb: 0, serverCapGb: 64 }))
    return dir
}
function sandboxRegistry(dir, { machines, experiments, order } = {}) {
    const reg = {
        stateFile: join(dir, 'state.json'),
        recordFile: join(dir, 'records.jsonl'),
        order: order || ['sandbox'],
        machines: machines || [{ id: 'sandbox', name: 'Sandbox', host: 'localhost', lanes: ['zx', 'zy'], totalMemGb: 64, marginGb: 8 }],
        experiments: experiments || [sandboxExp(dir)],
    }
    const p = join(dir, 'registry.json')
    writeFileSync(p, JSON.stringify(reg, null, 2))
    return p
}
// The fake machine's experiment: snapshot copies the settings file, apply
// sets the new cap, restore puts the SNAPSHOT back. The prior value (262144)
// is deliberately NOT the applied value and NOT a round default — a restore
// that hardcoded anything but the snapshot cannot pass.
function sandboxExp(dir, opts = {}) {
    return {
        id: 'sandbox-ctx',
        machine: 'sandbox',
        title: 'sandbox context cap',
        value: 200000,
        promptDepthGb: 24,
        nearCapGb: 4,
        snapshot: [`cp "${dir}/config.json" "${dir}/config.json.bak"`],
        apply: [`printf '{"max_context_window": 200000}\\n' > "${dir}/config.json"`],
        restore: opts.badRestore
            ? [`mv "${dir}/config.json.bak-missing" "${dir}/config.json"`]
            : [`mv "${dir}/config.json.bak" "${dir}/config.json"`],
        probe: `cat "${dir}/probe.json"`,
        source: 'test fixture (#8348 check)',
    }
}
const cfg = (dir) => { try { return JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')).max_context_window } catch { return null } }
const rdState = (dir) => { try { return JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')) } catch { return { windows: [], records: [] } } }
const rdRecords = (dir) => {
    try { return readFileSync(join(dir, 'records.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) } catch { return [] }
}
function tw(dir, args) {
    // --depth-log keeps every invocation hermetic: the sandbox owns the depth
    // log, so measurement never reads the real /tmp/forge/depth.jsonl (#8348
    // stage 2 — a missing fixture log answers honest-empty, law 5).
    const r = spawnSync(process.execPath, [BIN, ...args, '--registry', join(dir, 'registry.json'), '--state', join(dir, 'state.json'), '--record', join(dir, 'records.jsonl'), '--log-dir', dir, '--depth-log', join(dir, 'depth.jsonl')], { encoding: 'utf8', timeout: 60000 })
    return { rc: r.status ?? -1, out: (r.stdout || '') + (r.stderr || '') }
}
function writeState(dir, mutate) {
    const p = join(dir, 'state.json')
    const st = rdState(dir)
    mutate(st)
    writeFileSync(p, JSON.stringify(st, null, 2))
}
const win = (dir, id) => rdState(dir).windows.find((w) => w.id === id) || rdState(dir).windows[0] || null
function poll(dir, fn, ms = 20000) {
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
        if (fn()) return true
        nap(0.1)
    }
    return false
}
function trackRunner(dir) {
    // #8417 red-night: `start` spawns the runner as a subprocess and the window
    // lands a beat later; on a loaded CI box that beat can outlast a single read
    // of state.json (the 13:13Z nightly crash dereferenced a window that had not
    // landed yet). Wait for the window to EXIST instead of racing it — and never
    // hand back null: a window that never appears is a failed gate below, not a
    // crashed suite taking the other 100 with it. The pid is claimed a beat after
    // the window, so callers that need it use pidOf() rather than a stale read.
    let w = win(dir)
    const t0 = Date.now()
    while (!w && Date.now() - t0 < 10000) { nap(0.1); w = win(dir) }
    if (w?.runnerPid) runnerPids.add(w.runnerPid)
    return w
}
// The pid of a window's runner, polled: the window lands first, the pid a beat
// later. Returns null when the window (or its pid) never appears, so callers
// fail a gate instead of dereferencing null.
function pidOf(dir, id, ms = 8000) {
    const got = poll(dir, () => { const w = win(dir, id); if (w?.runnerPid) { runnerPids.add(w.runnerPid); return true } return false }, ms)
    return got ? win(dir, id)?.runnerPid || null : null
}
function cleanup() {
    for (const pid of runnerPids) { try { process.kill(pid, 'SIGKILL') } catch { /* gone */ } }
    for (const d of sandboxes) { try { rmSync(d, { recursive: true, force: true }) } catch { /* gone */ } }
}

// A window injection helper (the warden-tick scenarios need windows in
// states a live runner would never produce: mid-drain corpses, expired caps).
function injectWindow(dir, over = {}) {
    const now = Math.floor(Date.now() / 1000)
    return {
        id: over.id || `inj-${now}-${Math.random().toString(36).slice(2, 6)}`,
        machine: 'sandbox', experiment: 'sandbox-ctx',
        started: new Date(now * 1000).toISOString(), startedSec: now,
        until: new Date((now + 3600) * 1000).toISOString(), untilSec: now + 3600,
        phase: 'draining', outLanes: ['zx', 'zy'], runnerPid: null,
        restoreAttempts: 0, killedMidway: false, ...over,
    }
}

try {
    // === S1 — BOOTS: every subcommand answers; empty state fails open ======
    console.log('S1. boots + fail-open readers')
    {
        const dir = mkSandbox()
        const reg = sandboxRegistry(dir)
        const st = tw(dir, ['status'])
        ok(st.rc === 0 && /none/.test(st.out), 'status on no state: "none", rc 0', st.out.slice(0, 80))
        const o = tw(dir, ['out', '--shell'])
        ok(o.rc === 0 && o.out.trim() === "TW_OUT=''", 'out --shell on no state: nobody out (fail-open)', o.out.trim())
        const oj = tw(dir, ['out', '--json'])
        ok(oj.rc === 0 && JSON.parse(oj.out).out.length === 0, 'out --json on no state: empty list')
        const h = tw(dir, ['history'])
        ok(h.rc === 0 && /no windows recorded/.test(h.out), 'history on no records')
        const bad = tw(dir, ['nonsense'])
        ok(bad.rc === 2, 'unknown subcommand: usage, rc 2')
        const ms = tw(dir, ['measure', 'sandbox'])
        ok(ms.rc === 0 && /could not be read/.test(ms.out) && /zx: n=0/.test(ms.out), 'measure on no depth log: honest-empty, rc 0, nothing invented', ms.out.slice(0, 120))
        rmSync(reg) // the registry path is per-sandbox; cleanup covers the dir
    }

    // === S2 — refuse before starting if the experiment does not fit (item 4) ==
    console.log('S2. refuse-if-it-does-not-fit')
    {
        const dir = mkSandbox()
        sandboxRegistry(dir)
        const dry = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx', '--dry'])
        ok(dry.rc === 0 && /FITS/.test(dry.out), 'healthy probe: DRY says FITS', dry.out.slice(0, 100))
        ok(rdState(dir).windows.length === 0, 'DRY drains nothing')
        const probe = (json) => writeFileSync(join(dir, 'probe.json'), JSON.stringify(json))
        probe({ availGb: 30, modelGb: 22, swapUsedGb: 0, serverCapGb: 64 })
        const mem = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx'])
        ok(mem.rc === 1 && /REFUSED.*memory/.test(mem.out), 'memory short: REFUSED before drain', mem.out.slice(0, 100))
        probe({ availGb: 56, modelGb: 22, swapUsedGb: 2, serverCapGb: 64 })
        const swap = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx'])
        ok(swap.rc === 1 && /REFUSED.*swap/.test(swap.out), 'swap in use: REFUSED', swap.out.slice(0, 100))
        probe({ availGb: 56, modelGb: 22, swapUsedGb: 0, serverCapGb: 26 })
        const cap = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx'])
        ok(cap.rc === 1 && /REFUSED.*ceiling/.test(cap.out), 'server within a few GB of ceiling: REFUSED', cap.out.slice(0, 100))
        probe({ availGb: 56, modelGb: 22 })
        const dead = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx'])
        ok(dead.rc === 1 && /does not fit/.test(dead.out) && /serverCapGb/.test(dead.out), 'probe missing fields: REFUSED (a machine that cannot answer never starts)', dead.out.slice(0, 100))
        writeFileSync(join(dir, 'probe.json'), 'not json')
        const junk = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx'])
        ok(junk.rc === 1 && /REFUSED/.test(junk.out), 'probe junk: REFUSED')
        const um = tw(dir, ['start', 'nosuch', '--experiment', 'sandbox-ctx'])
        ok(um.rc === 1 && /unknown machine/.test(um.out), 'unknown machine: REFUSED')
        const ue = tw(dir, ['start', 'sandbox', '--experiment', 'nosuch'])
        ok(ue.rc === 1 && /unknown experiment/.test(ue.out), 'unknown experiment: REFUSED')
        ok(rdState(dir).windows.length === 0, 'every refusal drained nothing')
    }

    // === S3 — one machine at a time + the order gate + one change per window ==
    console.log('S3. one machine at a time, order gate, experiment-machine law')
    {
        const dir = mkSandbox()
        sandboxRegistry(dir, {
            machines: [
                { id: 'early', name: 'Early', host: 'localhost', lanes: ['ze1'], totalMemGb: 64, marginGb: 8 },
                { id: 'late', name: 'Late', host: 'localhost', lanes: ['ze2'], totalMemGb: 64, marginGb: 8 },
            ],
            experiments: [
                { ...sandboxExp(dir), id: 'exp-early', machine: 'early' },
                { ...sandboxExp(dir), id: 'exp-late', machine: 'late' },
            ],
            order: ['early', 'late'],
        })
        const order = tw(dir, ['start', 'late', '--experiment', 'exp-late'])
        ok(order.rc === 1 && /order: early has no proven window/.test(order.out), 'order gate: "late" refused until "early" is proven', order.out.slice(0, 120))
        writeState(dir, (st) => { st.records.push({ machine: 'early', proven: true }) })
        const dryOk = tw(dir, ['start', 'late', '--experiment', 'exp-late', '--dry'])
        ok(dryOk.rc === 0 && /FITS/.test(dryOk.out), 'order gate opens once "early" has a proven record')
        const wrong = tw(dir, ['start', 'late', '--experiment', 'exp-early'])
        ok(wrong.rc === 1 && /belongs to early/.test(wrong.out), 'experiment on the wrong machine: REFUSED (one change per window, item 6)')
        const early = tw(dir, ['start', 'early', '--experiment', 'exp-early', '--minutes', '30'])
        ok(early.rc === 0 && /WINDOW/.test(early.out), 'early window starts')
        trackRunner(dir)
        ok(poll(dir, () => win(dir)?.phase === 'active', 15000), 'early runner reaches active')
        const two = tw(dir, ['start', 'early', '--experiment', 'exp-early'])
        ok(two.rc === 1 && /already has a window/.test(two.out), 'second window on the same machine: REFUSED (item 3)')
        const other = tw(dir, ['start', 'late', '--experiment', 'exp-late'])
        ok(other.rc === 1 && /another window is ACTIVE on early/.test(other.out), 'window on another machine while one is active: REFUSED (item 3)')
    }

    // === S4 — the lifecycle: start → kill halfway → lane back → session proves ==
    console.log('S4. THE CHECK: start a window, kill the experiment halfway, assert the lane is back and a session completes')
    {
        const dir = mkSandbox()
        sandboxRegistry(dir)
        // Measurement at real depth (#8348 stage 2): the sandbox's own depth
        // fixture — the record's "numbers before" must carry the real peaks.
        const fxNow = Date.now()
        writeFileSync(join(dir, 'depth.jsonl'), [
            JSON.stringify({ ts: new Date(fxNow - 3600e3).toISOString(), lane: 'zx', peak: 150000, issue: 1, game: 'X' }),
            JSON.stringify({ ts: new Date(fxNow - 7200e3).toISOString(), lane: 'zy', peak: 90000 }),
        ].join('\n') + '\n')
        const st = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx', '--minutes', '30'])
        ok(st.rc === 0 && /WINDOW/.test(st.out) && /DRAIN: zx, zy out/.test(st.out), 'start: window opened, drain announced')
        const w0 = trackRunner(dir)
        ok(w0 && w0.phase === 'draining' && (w0.outLanes || []).join() === 'zx,zy', 'state: draining, lanes recorded')
        ok(poll(dir, () => win(dir)?.phase === 'active', 20000), 'runner drains (no live sessions) and applies')
        ok(cfg(dir) === 200000, 'experiment applied: cap is 200000')
        const out1 = tw(dir, ['out', '--shell'])
        ok(out1.out.includes('zx zy'), 'drain carrier: lanes out while the window is active', out1.out.trim())
        const wjq = wardenOut(join(dir, 'state.json'))
        ok(wjq === 'zx zy', 'the WARDEN\'s own jq reader sees the same lanes', String(wjq))
        // Kill the experiment halfway: SIGKILL fires no trap — the state stays
        // active with the experiment applied. That is the shape the tick must rescue.
        const killPid = w0?.runnerPid || pidOf(dir, w0?.id)
        if (killPid) { try { process.kill(killPid, 'SIGKILL') } catch { /* already gone */ } }
        nap(0.3)
        ok(!!killPid && !pidAlive(killPid), 'runner is dead (SIGKILL)')
        ok(cfg(dir) === 200000, 'kill fires no trap: settings still the experiment\'s')
        ok(win(dir)?.phase === 'active', 'state still active — the tick owes a rescue')
        // The warden's tick restores.
        const t1 = tw(dir, ['tick'])
        ok(/restored\(killed-midway\)/.test(t1.out), 'tick: runner lost -> restored (killed midway)', t1.out.slice(0, 120))
        ok(cfg(dir) === 262144, 'THE SNAPSHOT IS BACK: 262144, not a hardcoded value')
        ok(win(dir)?.phase === 'restored' && win(dir)?.killedMidway === true, 'window: restored, killedMidway recorded')
        // The lane is BACK — the drain lifted at restore.
        const out2 = tw(dir, ['out', '--shell'])
        ok(out2.out.trim() === "TW_OUT=''", 'THE LANE IS BACK: out is empty after restore', out2.out.trim())
        ok(wardenOut(join(dir, 'state.json')) === '', 'the warden\'s reader sees nobody out anymore')
        // Proof pending: "the server answers" is NOT the proof — no session log yet.
        const t2 = tw(dir, ['tick'])
        ok(/no movement/.test(t2.out), 'tick: no proof yet, no movement', t2.out.slice(0, 80))
        ok(rdRecords(dir).length === 0, 'no record yet — the record waits for the proof')
        // A real lane session completes on the machine (the log witness: the
        // launcher's final `session exit=` line, written after the restore).
        nap(1.2) // the log's mtime must postdate restoredAtSec
        writeFileSync(join(dir, 'last-qa-zx.log'), '... work ...\nsession exit=0\n')
        const t3 = tw(dir, ['tick'])
        ok(/proven\(zx\)/.test(t3.out), 'tick: session completed -> proven', t3.out.slice(0, 120))
        const recs = rdRecords(dir)
        ok(recs.length === 1, 'exactly one record written at the close')
        const r = recs[0] || {}
        ok(r.proven === true && r.killedMidway === true && r.machine === 'sandbox' && /restored\+proven/.test(r.verdict), 'record: proven, killed midway, one per window', JSON.stringify(r).slice(0, 140))
        const db = r.depthBaseline
        ok(db && db.machine === 'sandbox' && db.perLane?.find((x) => x.lane === 'zx')?.med === 150000 && db.perLane?.find((x) => x.lane === 'zy')?.n === 1, 'record carries the real-depth baseline — the numbers before', JSON.stringify(db ?? null).slice(0, 160))
        ok(rdState(dir).windows.length === 0, 'state: window closed after proof')
        const h = tw(dir, ['history'])
        ok(/sandbox-ctx/.test(h.out) && /\[proven\]/.test(h.out), 'history shows the record')
    }

    // === S5 — the hard timebox (#8348 item 5), both hands ====================
    console.log('S5. hard timebox: the runner\'s own trap, and the tick\'s expiry rescue')
    {
        // S5a: the runner's clean exit at the timebox restores via its trap.
        const dir = mkSandbox()
        sandboxRegistry(dir)
        tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx', '--minutes', '30'])
        const w = trackRunner(dir)
        ok(poll(dir, () => win(dir)?.phase === 'active', 20000), 'S5a: active')
        const sPid = w?.runnerPid || pidOf(dir, w?.id)
        writeState(dir, (st) => { const x = st.windows.find((y) => y.id === w?.id); if (x) x.untilSec = Math.floor(Date.now() / 1000) + 1 })
        ok(poll(dir, () => win(dir)?.phase === 'restored', 15000), 'S5a: the timebox passes — the runner\'s trap restores on its own')
        ok(cfg(dir) === 262144, 'S5a: snapshot back after the clean-exit trap')
        ok(!!sPid && poll(dir, () => !pidAlive(sPid), 8000), 'S5a: the runner exits after restoring')
        // S5b: an EXPIRED window with the runner still alive — the tick restores.
        const dir2 = mkSandbox()
        sandboxRegistry(dir2)
        tw(dir2, ['start', 'sandbox', '--experiment', 'sandbox-ctx', '--minutes', '30'])
        const w2 = trackRunner(dir2)
        ok(poll(dir2, () => win(dir2)?.phase === 'active', 20000), 'S5b: active')
        writeState(dir2, (st) => { const x = st.windows.find((y) => y.id === w2?.id); if (x) x.untilSec = Math.floor(Date.now() / 1000) - 10 })
        const t = tw(dir2, ['tick'])
        ok(/restored\(expired\)/.test(t.out), 'S5b: tick restores an expired window', t.out.slice(0, 100))
        ok(cfg(dir2) === 262144 && win(dir2)?.phase === 'restored', 'S5b: settings back, window restored')
    }

    // === S6 — drain, don't cut: the cap skips tonight, never kills (item 1) ==
    console.log('S6. drain cap + runner lost while draining')
    {
        const dir = mkSandbox()
        sandboxRegistry(dir)
        const now = Math.floor(Date.now() / 1000)
        writeState(dir, (st) => { st.windows.push(injectWindow(dir, { id: 'cap-1', startedSec: now - 46 * 60, phase: 'draining' })) })
        const t = tw(dir, ['tick'])
        ok(/cap-1:skipped/.test(t.out), 'drain cap passed: skipped tonight', t.out.slice(0, 100))
        const rec = rdRecords(dir)[0] || {}
        ok(/skipped/.test(rec.verdict || '') && /never kill/.test(rec.verdict || ''), 'record: skipped, never killed', rec.verdict)
        ok(rdState(dir).windows.length === 0 && tw(dir, ['out', '--shell']).out.trim() === "TW_OUT=''", 'skipped window: lanes back, state clean')
        // A runner that died while draining: nothing was applied — cancelled, not restored.
        const dummy = spawnSync('/bin/sleep', ['0.05'])
        const dir2 = mkSandbox()
        sandboxRegistry(dir2)
        writeState(dir2, (st) => { st.windows.push(injectWindow(dir2, { id: 'lost-1', runnerPid: dummy.pid, phase: 'draining' })) })
        const t2 = tw(dir2, ['tick'])
        ok(/lost-1:cancelled\(runner-lost\)/.test(t2.out), 'runner lost while draining: cancelled (nothing applied)', t2.out.slice(0, 100))
        const rec2 = rdRecords(dir2)[0] || {}
        ok(rec2.killedMidway === true && !rec2.restored, 'record: killed midway, no restore was needed')
        ok(cfg(dir2) === 262144, 'settings untouched — the experiment never ran')
    }

    // === S7 — a failed restore alarms, never closes silent ====================
    console.log('S7. restore failure is an alarm, not a silent close')
    {
        const dir = mkSandbox()
        sandboxRegistry(dir, { experiments: [sandboxExp(dir, { badRestore: true })] })
        tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx', '--minutes', '30'])
        const w = trackRunner(dir)
        ok(poll(dir, () => win(dir)?.phase === 'active', 20000), 'active')
        writeState(dir, (st) => { const x = st.windows.find((y) => y.id === w?.id); if (x) x.untilSec = Math.floor(Date.now() / 1000) - 10 })
        const t1 = tw(dir, ['tick'])
        ok(/RESTORE-FAILED/.test(t1.out), 'tick: restore failure named', t1.out.slice(0, 140))
        ok(win(dir)?.phase === 'active' && win(dir)?.restoreAttempts === 1 && win(dir)?.restoreError, 'window stays ACTIVE with attempts + error — never a silent close')
        ok(tw(dir, ['out', '--shell']).out.includes('zx zy'), 'lanes stay OUT until the settings are back')
        ok(rdRecords(dir).length === 0, 'no record yet — the window is not done')
        const t2 = tw(dir, ['tick'])
        ok(win(dir)?.restoreAttempts === 2, 'the tick RETRIES (attempts 2)', t2.out.slice(0, 80))
        // Fix the registry's restore (the operator does; the tick converges).
        sandboxRegistry(dir, { experiments: [sandboxExp(dir)] })
        const t3 = tw(dir, ['tick'])
        ok(win(dir)?.phase === 'restored' && cfg(dir) === 262144, 'once the restore works: restored, settings back', t3.out.slice(0, 100))
    }

    // === S8 — the wiring pins: the factory actually reads the drain ===========
    console.log('S8. wiring pins (warden / forge / forge.sh / forge-qa.sh)')
    {
        const warden = readFileSync(WARDEN, 'utf8')
        ok(warden.includes('testwindow.mjs') && /\$TWJS" tick/.test(warden), 'warden materialises + runs the tick (the trap\'s suspenders)')
        ok(warden.includes(WARDEN_JQ), 'warden carries the pinned TW_OUT jq reader, verbatim')
        ok(warden.includes('[[ " ${=TW_OUT} " == *" $lid "* ]]'), 'warden freeness: an out lane is idle 0 — never a target, never never-dry\'d')
        ok(warden.includes('[[ " ${=TW_OUT} " == *" $s "* ]]'), 'kick_lane skips out lanes (the warden does not restart them)')
        ok(warden.includes('[[ " ${=TW_OUT} " == *" $node "* ]]'), 'the QA loop skips out nodes')
        ok(warden.includes('[[ " ${=TW_OUT} " == *" studio "* ]] && STUDIO_UP=0') && warden.includes('[[ " ${=TW_OUT} " == *" mini "* ]] && MINI_UP=0'), 'out nodes reserve nothing')
        ok(/testwindow-out:\$s/.test(warden) && /testwindow-out:qa-\$node/.test(warden), 'the skips ride ACTIONS (visible on the pulse, never silent)')
        const forge = readFileSync(FORGE, 'utf8')
        ok(forge.includes('out: test window until') && forge.includes('testwindows-state.json'), 'forge status shows "out: test window until HH:MM"')
        ok(forge.includes('testwindow)') && forge.includes('testwindow.mjs'), 'forge testwindow subcommand delegates to the bin')
        const fg = readFileSync(FORGESH, 'utf8')
        ok(fg.includes('testwindows-state.json') && fg.includes('--arg l "$SLOT"'), 'forge.sh launch gate: launchd\'s timer cannot start a slot on a machine under experiment')
        const fq = readFileSync(FORGEQA, 'utf8')
        ok(fq.includes('testwindows-state.json') && fq.includes('--arg l "$NODE"'), 'forge-qa.sh launch gate: same for QA nodes')
        // Pattern + log parity: the drain's witnesses are the factory's own.
        const L = await import('./lib/testwindow.mjs')
        const B = await import('./lib/lanes.mjs')
        ok(['a', 'b', 'c', 'd', 'e'].every((id) => L.sessionPat(id) === B.lanePattern(id)), 'sessionPat parity with lib/lanes.mjs lanePattern (a–e)')
        ok(B.BUILDER_LANES.every((l) => L.laneLogs(l.id) === l.log), 'laneLogs parity with the BUILDER_LANES table')
        ok(L.laneLogs('mini') === 'last-qa.log' && L.laneLogs('studio') === 'last-qa-studio.log' && L.laneLogs('gpu3090') === 'last-qa-gpu3090.log', 'laneLogs parity with the warden\'s QA log naming')
    }

    // === S9 — the registry's own laws =========================================
    console.log('S9. registry laws (the real testwindows.json)')
    {
        const reg = JSON.parse(readFileSync(REGISTRY, 'utf8'))
        ok(reg.order[0] === 'm5mini', 'first machine is the M5 mini (item 3)')
        ok(reg.order[reg.order.length - 1] === 'm3studio', 'the M3 Studio (forge home, the critic\'s judge) goes LAST')
        ok(reg.machines.every((m) => m.lanes?.length), 'every machine names its lanes')
        const B = await import('./lib/lanes.mjs')
        const builderIds = B.BUILDER_LANES.map((l) => l.id)
        const covered = reg.machines.flatMap((m) => m.lanes)
        ok(builderIds.every((id) => covered.filter((c) => c === id).length === 1), 'every builder lane belongs to exactly one machine')
        ok(['studio', 'mini', 'mini2', 'gpu3090'].every((n) => covered.includes(n)), 'every QA node belongs to a machine')
        for (const e of reg.experiments) {
            ok(reg.machines.some((m) => m.id === e.machine), `experiment ${e.id}: machine exists`)
            ok(e.snapshot?.length && e.apply?.length && e.restore?.length && e.probe && e.source, `experiment ${e.id}: snapshot/apply/restore/probe/source all present`)
            ok(typeof e.value === 'number' && e.promptDepthGb > 0, `experiment ${e.id}: one change, with a measured depth (item 6)`)
        }
        const ctx = reg.experiments.find((e) => e.id === 'ctx-256k-vs-200k')
        ok(ctx && ctx.machine === 'm5mini' && ctx.value === 200000, 'the fixed experiment: context cap 256K vs 200K on the M5 mini')
        ok(reg.stateFile?.startsWith('/tmp/forge/') && reg.recordFile?.startsWith('/tmp/forge/'), 'state + records live under /tmp/forge (runtime, never committed)')
    }

    // === S10 — measurement at real depth (#8348 "Measure at the depth the lanes really run") ====
    console.log('S10. measurement at real depth')
    {
        const M = await import('./lib/testwindow-measure.mjs')
        // Pins: the depth-log contract and the alias map come from the repo's own sources.
        const depthSrc = readFileSync(join(HERE, 'depth.mjs'), 'utf8')
        ok(M.DEPTH_LOG_DEFAULT === '/tmp/forge/depth.jsonl' && depthSrc.includes(M.DEPTH_LOG_DEFAULT), "the depth-log contract is depth.mjs's own (path pinned)")
        const lanesDoc = readFileSync(join(HERE, 'LANES.md'), 'utf8')
        ok(lanesDoc.includes('forge-qa') && lanesDoc.includes('pc3090-1'), "the alias map's ids come from LANES.md's own table")
        ok(M.canonicalLane('forge-qa') === 'mini' && M.canonicalLane('mini') === 'mini', 'forge-qa is mini (the LANES.md job name)')
        ok(M.canonicalLane('pc3090-1') === 'gpu3090' && M.canonicalLane('qa') === null, 'pc3090-1 is gpu3090; an unknown id is never guessed into a lane')
        // Parse: malformed is counted, never silent.
        const parsed = M.parseDepthLog([
            JSON.stringify({ ts: new Date().toISOString(), lane: 'mini', peak: 100 }),
            'not json',
            JSON.stringify({ ts: 'nope', lane: 'mini', peak: 1 }),
            JSON.stringify({ ts: new Date().toISOString(), lane: 'mini' }),
            '',
        ].join('\n'))
        ok(parsed.entries.length === 1 && parsed.malformed === 3, 'parse: good entry kept, malformed counted', JSON.stringify({ e: parsed.entries.length, m: parsed.malformed }))
        // Window + stats + stress on fixtures: the 30h-old entry must NOT count.
        const nowMs = Date.now()
        const iso = (msAgo) => new Date(nowMs - msAgo).toISOString()
        const entries = M.parseDepthLog([
            JSON.stringify({ ts: iso(3600e3), lane: 'mini', peak: 100000 }),
            JSON.stringify({ ts: iso(2 * 3600e3), lane: 'mini', peak: 190000 }),
            JSON.stringify({ ts: iso(3 * 3600e3), lane: 'forge-qa', peak: 300000 }),
            JSON.stringify({ ts: iso(30 * 3600e3), lane: 'mini', peak: 999999 }),
            JSON.stringify({ ts: iso(4 * 3600e3), lane: 'zzz', peak: 5000 }),
        ].join('\n'))
        const lanes = ['mini', 'mini2']
        const stats = M.depthForLanes(entries.entries, lanes, { nowMs, days: 1 })
        const mini = stats.perLane.find((x) => x.lane === 'mini')
        ok(mini.n === 3 && mini.med === 190000 && mini.max === 300000, 'window: last day only, alias folded in (n=3 med=190000 max=300000)', JSON.stringify(mini))
        ok(stats.perLane.find((x) => x.lane === 'mini2').n === 0, 'a lane with no records says n=0 — borrows nothing')
        ok(stats.unmatched.length === 1 && stats.unmatched[0].lane === 'zzz', 'unmatched id reported, never dropped')
        const stress = M.capStress(entries.entries, lanes, { cap: 200000, nowMs, days: 1 })
        ok(stress.over === 1 && stress.near === 1 && stress.maxPeak === 300000 && stress.headroomPct === -50, 'cap stress: over=1 near=1 headroom=-50%', JSON.stringify(stress))
        // Bin level: the CLI on a sandbox with its own fixture log.
        const dir = mkSandbox()
        sandboxRegistry(dir, { machines: [{ id: 'sandbox', name: 'Sandbox', host: 'localhost', lanes: ['mini', 'mini2'], totalMemGb: 64, marginGb: 8 }] })
        writeFileSync(join(dir, 'depth.jsonl'), [
            JSON.stringify({ ts: iso(3600e3), lane: 'mini', peak: 100000 }),
            JSON.stringify({ ts: iso(2 * 3600e3), lane: 'mini', peak: 150000 }),
            JSON.stringify({ ts: iso(3 * 3600e3), lane: 'forge-qa', peak: 190000 }),
            JSON.stringify({ ts: iso(5 * 3600e3), lane: 'mini2', peak: 80000 }),
            JSON.stringify({ ts: iso(30 * 3600e3), lane: 'mini', peak: 999999 }),
            JSON.stringify({ ts: iso(4 * 3600e3), lane: 'zzz', peak: 5000 }),
            'not json at all',
            JSON.stringify({ ts: 'bad', lane: 'mini', peak: 5 }),
        ].join('\n') + '\n')
        const m1 = tw(dir, ['measure', 'sandbox', '--experiment', 'sandbox-ctx'])
        ok(m1.rc === 0 && /mini: n=3 med=150000 max=190000/.test(m1.out), 'measure: per-lane stats, alias folded, window applied', m1.out.slice(0, 200))
        ok(/mini2: n=1 med=80000/.test(m1.out) && /zzz: n=1 max=5000/.test(m1.out) && /2 malformed/.test(m1.out), 'measure: second lane counted, unmatched report, malformed count', m1.out.slice(0, 200))
        ok(/cap stress vs 200000 \(sandbox-ctx\): over=0 near=1 max=190000 headroom=5%/.test(m1.out), 'measure: cap stress line', m1.out.slice(0, 240))
        ok(/promptDepthGb declared 24/.test(m1.out) && /studio-infra confirms/.test(m1.out), 'measure: the confirmation seam is named, not invented')
        const mj = tw(dir, ['measure', 'sandbox', '--experiment', 'sandbox-ctx', '--json'])
        let j = null
        try { j = JSON.parse(mj.out) } catch { /* the gate below says so */ }
        ok(j && j.machine === 'sandbox' && j.stress?.over === 0 && j.experiment?.id === 'sandbox-ctx', 'measure --json: machine-readable for records and scoring')
        const mbad = tw(dir, ['measure', 'nosuch'])
        ok(mbad.rc === 2 && /unknown machine/.test(mbad.out), "measure: unknown machine refused with the registry's names")
        const mex = tw(dir, ['measure', 'sandbox', '--experiment', 'nosuch'])
        ok(mex.rc === 2 && /unknown experiment/.test(mex.out), 'measure: unknown experiment refused')
        const mdry = tw(dir, ['start', 'sandbox', '--experiment', 'sandbox-ctx', '--dry'])
        ok(mdry.rc === 0 && /DRY: FITS/.test(mdry.out) && /MEASURE sandbox/.test(mdry.out) && /mini: n=3/.test(mdry.out), 'start --dry prints the depth line beside the fit verdict', mdry.out.slice(0, 160))
    }

    console.log(`\ntestwindowcheck: ${passes} gates, ${fails} failures`)
    process.exitCode = fails ? 1 : 0
} catch (e) {
    console.log(`testwindowcheck: CRASH — ${e.stack || e}`)
    process.exitCode = 1
} finally {
    cleanup()
}