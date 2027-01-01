// #2121 — is a lane's box already driven by a session the warden cannot see?
//
// The warden's idle detector is `pgrep -f "opencode run.*..."`. A session
// hosted by `opencode serve` never appears in that signature: its prompt
// lives inside the serve process, and only its CHILDREN (the lane's pinned
// `vite --port <DEV> --strictPort`, its check scripts) touch the box. The
// warden then kicks a duplicate session onto the same worktree and port
// (#2036 slot a, 2026-11-14 studio QA: the duplicate's own vite died on
// strictPort while the ghost committed minutes later).
//
// The pinned port is the witness: a dev server listening on a lane's fixed
// DEV port, spawned by a live opencode process and YOUNG, means that lane
// has a driver this tick — regardless of what pgrep can name.
//
// #6163 — BUSY is not always ALIVE. A session can end (forge.sh / forge-qa.sh
// write `session exit=N` as the log's last line) and leave its dev server
// listening: the `opencode serve` host that spawned it stays in the server's
// ancestor chain forever, so the port witness reads BUSY for the whole 5400 s
// cap while the slot sits idle (2026-12-10: both builders blocked ~30 min past
// their sessions' deaths, cleared by hand). zombieVerdict answers the sharp
// question: is the BUSY driver an orphan of a PROVABLY DEAD session? Death =
// no pid for the slot's pattern AND the log tail carries the exit line. The
// orphan must also PREDATE the death — a server that started after the exit
// line is newer than the corpse and might be a live serve-hosted driver
// (#2121: pgrep is blind to those) — HOLD, the port witness keeps its veto.
//
// Pure decisions (laneVerdict, zombieVerdict): injected listeners,
// deterministic, pinned by lanecheck. The collectors (laneBusy, deadEvidence)
// only translate lsof/ps/pgrep/stat into that shape and print
// `BUSY <pid>` / `ZOMBIE <pid>` / `FREE`.

const OPENCODE = /(opencode|opencode\.exe)/

// Driven listeners: young enough AND descended from a live opencode process.
// Orphans reparented to launchd (chain without opencode) are FREE: that is
// the normal dead-lane state the kick must recover from.
const drivenListeners = (listeners, capSec, nowSec) => (listeners || []).filter((l) => {
    const age = nowSec - l.startedSec
    return age >= 0 && age <= capSec && (l.chain || []).some((cmd) => OPENCODE.test(cmd))
})

// listeners: [{ pid, startedSec, chain: [cmdAncestorOldest...cmdSelf] }]
// capSec: max age of the dev server that still counts as live work
//         (session cap 75 min + tick slack; pass it explicitly).
// Returns { driven, pid, age } — driven=true only when some listener on the
// lane's port descends from a live opencode process and started within capSec.
export function laneVerdict(listeners, capSec, nowSec) {
    let best = null
    for (const l of drivenListeners(listeners, capSec, nowSec)) {
        if (!best || l.startedSec > best.startedSec) best = l
    }
    return best
        ? { driven: true, pid: best.pid, age: Math.round(nowSec - best.startedSec) }
        : { driven: false, pid: 0, age: -1 }
}

// death: { pidAlive: bool, exitSec: number|null, done: bool|null } — exitSec
// is the session log's mtime (seconds) when its tail carries the launcher's
// `session exit=N` line; null = no death evidence. done (#13036): whether the
// SESSION proved its own end — the done-marker exists, or the exit code is
// nonzero (a forced kill is recovery). null = the caller passed no marker path
// (pre-#13036 behaviour: the exit tail alone is death evidence). Returns
// { zombie, pid, age } or null: null is HOLD — anything less than provable
// death keeps the BUSY veto.
export function zombieVerdict(listeners, capSec, nowSec, death) {
    if (!death || death.pidAlive || death.exitSec == null) return null
    // #13036: the exit tail is the CLIENT's death — a session waiting on a
    // background notification outlives it. With a marker argument, an
    // exit=0 tail and no stamp is DETACHED, not dead: HOLD, and the server
    // the session left behind is not an orphan to stop.
    if (death.done === false) return null
    const driven = drivenListeners(listeners, capSec, nowSec)
    if (!driven.length) return null
    // Every driven listener must predate the death: the dead session started
    // its server while alive and exited after it. A listener that started
    // AFTER the exit line belongs to whoever came next — possibly a live
    // serve-hosted driver (#2121) — HOLD.
    if (driven.some((l) => l.startedSec > death.exitSec)) return null
    const youngest = driven.reduce((a, b) => (b.startedSec > a.startedSec ? b : a))
    return { zombie: true, pid: youngest.pid, age: Math.round(nowSec - youngest.startedSec) }
}

// --- collector (thin, OS-shaped; the logic above is what gets pinned) ------
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'

export function laneListeners(port) {
    let pids = []
    try {
        const out = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'],
            { encoding: 'utf8', timeout: 5000 })
        pids = out.split('\n').map((s) => s.trim()).filter(Boolean).map(Number)
    } catch { /* nothing listening = FREE, and a missing lsof must never block a kick */ }
    const listeners = []
    for (const pid of pids) {
        const chain = []
        let startedSec = 0
        try {
            let p = pid
            for (let hops = 0; p > 1 && hops < 12; hops++) {
                const cmd = execFileSync('ps', ['-o', 'command=', '-p', String(p)],
                    { encoding: 'utf8', timeout: 5000 }).trim()
                if (!cmd) break
                chain.unshift(cmd)
                if (p === pid) {
                    // lstart is locale-shaped; hand the whole string to Date.
                    const st = execFileSync('ps', ['-o', 'lstart=', '-p', String(p)],
                        { encoding: 'utf8', timeout: 5000 }).trim()
                    const t = Date.parse(st)
                    if (Number.isFinite(t)) startedSec = Math.floor(t / 1000)
                }
                const pp = Number(execFileSync('ps', ['-o', 'ppid=', '-p', String(p)],
                    { encoding: 'utf8', timeout: 5000 }).trim())
                if (!Number.isFinite(pp) || pp <= 1) break
                p = pp
            }
        } catch { continue }
        listeners.push({ pid, startedSec, chain })
    }
    return listeners
}

export function laneBusy(port, capSec) {
    return laneVerdict(laneListeners(port), capSec, Math.floor(Date.now() / 1000))
}

// Death evidence (#6163): the pid witness + the launcher's exit line. The
// optional doneMarker (#13036) turns the exit tail into provable death only
// when the session proved its end: nonzero exit, or the done-marker exists.
export function deadEvidence(pat, log, doneMarker) {
    let pidAlive = false
    if (pat) {
        // pgrep -f also sees THIS process: the pattern rides in our own argv
        // (--dead-pat). Same self+parent filter as slotlive's collector.
        try {
            const out = execFileSync('pgrep', ['-f', pat],
                { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })
            pidAlive = out.split('\n').map((s) => Number(s.trim()))
                .some((pid) => Number.isFinite(pid) && pid > 1 && pid !== process.pid && pid !== process.ppid)
        } catch (e) {
            // exit 1 = no match (the witness says nothing); ANY other failure
            // (missing pgrep, timeout) is unknown — HOLD, never claim death on
            // a blind witness.
            pidAlive = !(e && e.status === 1)
        }
    }
    let exitSec = null
    let done = null // #13036: null = no marker argument — pre-fix behaviour
    try {
        const text = readFileSync(log, 'utf8')
        // Same tail rule as slotlive: only the launcher's FINAL line counts —
        // a session that *read* forge.sh has the unevaluated `$STATUS`
        // somewhere in the middle.
        if (/session exit=\d/.test(text.slice(-200))) {
            exitSec = Math.floor(statSync(log).mtimeMs / 1000)
            if (doneMarker !== undefined) {
                const m = text.slice(-200).match(/session exit=(\d+)/)
                const rc = m ? Number(m[1]) : 0
                let stamped = false
                try { statSync(doneMarker); stamped = true } catch { /* no stamp */ }
                done = rc !== 0 || stamped
            }
        }
    } catch { /* no log = no death evidence */ }
    return { pidAlive, exitSec, done }
}

if (process.argv[1] && process.argv[1].endsWith('lanebusy.mjs')) {
    const a = process.argv.slice(2)
    const arg = (k) => a[a.indexOf(k) + 1]
    const port = Number(arg('--port') || 0)
    const cap = Number(arg('--cap') || 5400)
    if (!port) { console.log('usage: lanebusy.mjs --port <n> [--cap <sec>] [--dead-pat <pat> --dead-log <log> [--done-marker <path>]]'); process.exit(2) }
    const nowSec = Math.floor(Date.now() / 1000)
    const listeners = laneListeners(port)
    const v = laneVerdict(listeners, cap, nowSec)
    const deadPat = arg('--dead-pat')
    const deadLog = arg('--dead-log')
    // Absent flag -> undefined (the arg() idiom's indexOf miss would hand
    // back a[0], a truthy string — sessionlive's own note).
    const doneMarker = a.includes('--done-marker') ? arg('--done-marker') : undefined
    if (v.driven && deadPat !== undefined && deadLog !== undefined) {
        const z = zombieVerdict(listeners, cap, nowSec, deadEvidence(deadPat, deadLog, doneMarker))
        if (z) { console.log(`ZOMBIE ${z.pid} age=${z.age}s`); process.exit(0) }
    }
    console.log(v.driven ? `BUSY ${v.pid} age=${v.age}s` : 'FREE')
}
