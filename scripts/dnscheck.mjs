#!/usr/bin/env node
// dnscheck — #7524 the name-lookup self-check: the warden's pulse witness and
// the lane session-start gate.
//
//   node scripts/dnscheck.mjs             # live: getaddrinfo(api.github.com)
//   node scripts/dnscheck.mjs --pulse     # dns=ok / dns=DEAD from the last status
//   node scripts/dnscheck.mjs --gate      # lane gate: 0 = alive, 1 = dead (prints the sentence)
//   node scripts/dnscheck.mjs --plan --verdict dead|ok --open <csv> [--stamp N]
//                                         # the alarm decision: file / bump N / close N / none
//   node scripts/dnscheck.mjs --selftest  # the #7524 done-when simulation (npm run dnscheck)
//
// Options: --host NAME (default api.github.com, or $DNSCHECK_HOST when set —
// the simulation injects an unresolvable name through it), --out PATH (default
// /tmp/forge/dns-smoke.json), --simulate-dead (test injection only; it REFUSES
// the live status file, so a simulation can never masquerade as a real verdict).
//
// Why getaddrinfo: the 2026-12-14 outage was the RESOLUTION step — raw UDP DNS
// and direct-IP connects worked, so only the system resolver's own answer is
// the witness. dns.lookup() IS getaddrinfo: not a proxy, not a cached address,
// the same path every gh call takes. A hung resolver is capped at 5 s so a
// dead box never stalls the warden tick (the pending lookup dies with the
// process).
//
// The wiring (pinned by the selftest's source layer; the engines below run
// for real in it — #3836's law, never a pinned string alone):
//   - warden.sh step 0b runs the live check BEFORE its first gh call, rides
//     dns=ok / dns=DEAD on every pulse line, logs one unmistakable line, and
//     opens-or-bumps ONE dns-alarm issue through --plan (closed on recovery) —
//     never one per pass. A dead gh files nothing: the log line and the pulse
//     field are the witnesses that survive (#7499's fail-closed shape).
//   - forge.sh / forge-qa.sh run --gate at session start: a dead verdict logs
//     "name lookups are dead in this shell" and exits cleanly, so nobody
//     builds or rides a proxy workaround (#7524 retired them — the mac-studio
//     files are gone and no STATE/doc carries the advice any more).
//   - LANES.md step 0 runs --gate from the SESSION's own shell — the context
//     the warden's process cannot see (2026-12-14: the machine resolved fine
//     while the OpenCode-service shells did not).

import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import dns from 'node:dns'

export const LIVE_FILE = '/tmp/forge/dns-smoke.json'
export const GATE_MESSAGE = 'name lookups are dead in this shell'
const TIMEOUT_MS = 5000

/** The witness itself: one fresh getaddrinfo, capped. → { ok, host, reason, at }. */
export function lookup(host, { simulateDead = false } = {}) {
    return new Promise((resolve) => {
        const now = () => Math.floor(Date.now() / 1000)
        if (simulateDead) return resolve({ ok: false, host, reason: 'simulated-dead', at: now() })
        let done = false
        const finish = (ok, reason) => {
            if (done) return
            done = true
            resolve({ ok, host, reason: reason ?? null, at: now() })
        }
        const timer = setTimeout(() => finish(false, 'timeout'), TIMEOUT_MS)
        dns.lookup(host, (err) => {
            clearTimeout(timer)
            if (err) finish(false, String(err.code ?? err.message ?? 'lookup-failed').slice(0, 80))
            else finish(true)
        })
    })
}

export function writeStatus(file, status) {
    try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(status) + '\n') } catch { /* best effort */ }
}

export function readStatus(file) {
    try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return null }
}

/** The pulse field: dns=ok / dns=DEAD; no status yet = no field, never a lie. */
export function pulseField(status) {
    if (!status || typeof status.ok !== 'boolean') return ''
    return status.ok ? 'dns=ok' : 'dns=DEAD'
}

/**
 * The alarm decision — pure, so the selftest runs it for real. The invariant
 * is ONE alarm issue per outage: a dead verdict files only when no dns-alarm
 * issue is open and otherwise bumps the newest; a healthy verdict closes the
 * alarm this box owns (its stamp) exactly once, then says none. A stale stamp
 * (the issue is gone) files a fresh alarm — recovery-then-death is a new
 * outage, and the board never carries two.
 */
export function alarmPlan({ verdict, open = [], stamp = '' }) {
    if (verdict === 'dead') return open.length > 0 ? `bump ${open[0]}` : 'file'
    if (verdict === 'ok') return stamp ? `close ${stamp}` : 'none'
    throw new Error(`alarmPlan: verdict must be dead|ok, got ${verdict}`)
}

// ---- CLI ---------------------------------------------------------------------

const args = process.argv.slice(2)
const has = (f) => args.includes(f)
const val = (f, dflt) => {
    const i = args.indexOf(f)
    return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : dflt
}

const outFile = val('--out', LIVE_FILE)
const host = val('--host', process.env.DNSCHECK_HOST || 'api.github.com')
const simulate = has('--simulate-dead')

if (has('--selftest')) {
    process.exit(await selftest())
}

if (has('--pulse')) {
    const f = pulseField(readStatus(outFile))
    if (f) console.log(f)
    process.exit(0)
}

if (has('--plan')) {
    const verdict = val('--verdict', '')
    if (verdict !== 'dead' && verdict !== 'ok') { console.error('dnscheck: --plan needs --verdict dead|ok'); process.exit(2) }
    const open = val('--open', '').split(',').map((s) => s.trim()).filter(Boolean)
    console.log(alarmPlan({ verdict, open, stamp: val('--stamp', '') }))
    process.exit(0)
}

if (simulate && outFile === LIVE_FILE) {
    console.error('dnscheck: --simulate-dead refuses the live status file — pass --out (a test path)')
    process.exit(2)
}

const status = await lookup(host, { simulateDead: simulate })
writeStatus(outFile, status)
if (status.ok) {
    console.log(`DNSCHECK ok host=${host}`)
    process.exit(0)
}
console.log(`DNSCHECK fail reason=${status.reason} host=${host}`)
if (has('--gate')) console.log(GATE_MESSAGE)
process.exit(1)

// ---- the #7524 done-when simulation ------------------------------------------

async function selftest() {
    const { spawnSync } = await import('node:child_process')
    let bad = 0
    const ok = (name, cond, extra = '') => {
        console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`)
        if (!cond) bad++
    }
    const me = fileURLToPath(import.meta.url)
    const root = join(dirname(me), '..')
    const tmp = join(tmpdir(), `dnscheck-selftest-${process.pid}.json`)
    const run = (extraArgs, opts) => spawnSync(process.execPath, [me, ...extraArgs], { encoding: 'utf8', timeout: 20000, ...opts })

    // T1 — Jon's injection: an unresolvable name through the REAL getaddrinfo
    // path. RFC 2606 reserves .invalid — a conforming resolver answers
    // NXDOMAIN and a dead resolver answers nothing: both prove the failure
    // path. (A resolver that ANSWERS .invalid is outside the contract; the
    // deterministic proofs below carry on regardless.)
    const inj = await lookup('dnscheck-selftest.invalid')
    ok('T1 injected unresolvable name fails getaddrinfo', !inj.ok, `reason=${inj.reason}`)

    // T2 — the dead verdict rides the pulse as dns=DEAD, end to end through
    // the CLI the warden and the board actually run.
    const dead = run(['--simulate-dead', '--out', tmp])
    ok('T2a dead verdict exits 1', dead.status === 1, `rc=${dead.status}`)
    ok('T2b dead verdict names the reason', /DNSCHECK fail reason=simulated-dead/.test(dead.stdout))
    const field = run(['--pulse', '--out', tmp])
    ok('T2c pulse says dns=DEAD', field.stdout.trim() === 'dns=DEAD', field.stdout.trim())
    ok('T2d the simulation refuses the live status file', run(['--simulate-dead']).status === 2)
    ok('T2e healthy status says dns=ok', pulseField({ ok: true }) === 'dns=ok')
    ok('T2f no status says no field', pulseField(null) === '')

    // T3 — ONE alarm, never one per pass: the plan matrix, run for real.
    ok('T3a dead + none open -> file', alarmPlan({ verdict: 'dead', open: [] }) === 'file')
    ok('T3b dead + open -> bump the newest', alarmPlan({ verdict: 'dead', open: [43, 42] }) === 'bump 43')
    ok('T3c the one-alarm invariant: after filing, the next dead pass bumps',
        alarmPlan({ verdict: 'dead', open: [] }) === 'file' && alarmPlan({ verdict: 'dead', open: [7] }) === 'bump 7')
    ok('T3d stale stamp + dead -> file a fresh alarm', alarmPlan({ verdict: 'dead', open: [], stamp: '7' }) === 'file')
    ok('T3e ok + stamp -> close once', alarmPlan({ verdict: 'ok', stamp: '7' }) === 'close 7')
    ok('T3f ok + no stamp -> none', alarmPlan({ verdict: 'ok' }) === 'none')
    const plan = run(['--plan', '--verdict', 'dead', '--open', '42,43'])
    ok('T3g the --plan CLI agrees', plan.stdout.trim() === 'bump 42', plan.stdout.trim())

    // T4 — the lane session-start gate: dead lookups exit with the message,
    // the exact sentence LANES.md step 0 and both launchers print.
    const gate = run(['--gate', '--simulate-dead', '--out', tmp])
    ok('T4a gate exits 1 on dead lookups', gate.status === 1, `rc=${gate.status}`)
    ok('T4b gate says the sentence', gate.stdout.includes(GATE_MESSAGE))

    // T5 — the wiring: the engines above are pinned to their call sites
    // (source level, lanelivecheck's layer-C pattern — the strings ARE the
    // contract here; the engines ran for real in T1-T4).
    const warden = readFileSync(join(root, 'scripts/warden.sh'), 'utf8')
    ok('T5a warden materialises dnscheck from origin/main', warden.includes('origin/main:scripts/dnscheck.mjs'))
    ok('T5b warden runs the check before its first gh call',
        warden.indexOf('node "$DNSC"') > -1 && warden.indexOf('node "$DNSC"') < warden.indexOf('repos/$GH/issues?state=open&per_page=100'))
    ok('T5c the pulse rides dns=ok / dns=DEAD', warden.includes('suf="$suf $DNSFIELD"'))
    ok('T5d a dead verdict logs the unmistakable line', warden.includes('DNS DEAD — name lookups fail'))
    ok('T5e the alarm goes through --plan, one issue', warden.includes('--plan --verdict dead') && warden.includes('labels[]=dns-alarm'))
    ok('T5f the follow-up pulse carries dns:dead', warden.includes('ACTIONS+=("dns:dead")'))
    ok('T5g recovery closes the alarm', warden.includes('--verdict ok') && warden.includes('dns-alarm.num'))
    for (const f of ['scripts/forge.sh', 'scripts/forge-qa.sh']) {
        const src = readFileSync(join(root, f), 'utf8')
        ok(`T5h ${f} gates session start`, src.includes('dnscheck.mjs" --gate') && src.includes(GATE_MESSAGE) && src.includes('no proxy workaround'))
    }
    ok('T5i LANES.md step 0 runs the gate from the session shell',
        readFileSync(join(root, 'scripts/LANES.md'), 'utf8').includes('dnscheck.mjs --gate'))

    // T6 — no lane is reported alive from an unreadable record: the lanelive
    // engine (run for real — spawned DIRECTLY, `run` would prepend this file
    // and prove nothing) never says LIVE on an unreadable or a conclusive
    // empty page, and the warden's dead-record branch says UNREADABLE and
    // fails closed (#7499's shape, pinned so it can never drift again).
    const lanelive = join(root, 'scripts/lib/lanelive.mjs')
    const un = spawnSync(process.execPath, [lanelive, '--lane', 'a'], { input: 'not json', encoding: 'utf8', timeout: 10000 })
    ok('T6a lanelive on an unreadable record never says LIVE', !/^LIVE/m.test(un.stdout || ''), (un.stdout || un.stderr || '').trim())
    const empty = spawnSync(process.execPath, [lanelive, '--lane', 'a'], { input: '[]', encoding: 'utf8', timeout: 10000 })
    ok('T6b lanelive on a conclusive empty page never says LIVE', !/^LIVE/m.test(empty.stdout || ''), (empty.stdout || '').trim())
    ok('T6c the warden fails closed on an unreadable record', warden.includes('|| return 2') && warden.includes('lane record UNREADABLE'))

    // T7 — the retired workaround stays retired: no STATE/doc carries the
    // proxy advice any more (Jon's item 4). Top-level docs only — the archive
    // is history and is never rewritten.
    const advice = /(127\.0\.0\.1:18234|dns-proxy\.mjs|dnsproxy\.mjs|SSL_CERT_FILE|https_proxy)/
    const docs = ['STATE.md', 'scripts/LANES.md']
    for (const e of readdirSync(join(root, 'docs'), { withFileTypes: true })) {
        if (e.isFile() && e.name.endsWith('.md')) docs.push(join('docs', e.name))
    }
    const dirty = docs.filter((f) => advice.test(readFileSync(join(root, f), 'utf8')))
    ok('T7 no proxy advice in STATE.md / LANES.md / docs/*.md', dirty.length === 0, dirty.join(','))

    try { rmSync(tmp, { force: true }) } catch { /* best effort */ }
    console.log(bad === 0 ? 'DNSCHECK SELFTEST ALL GREEN' : `DNSCHECK SELFTEST ${bad} FAIL`)
    return bad === 0 ? 0 : 1
}