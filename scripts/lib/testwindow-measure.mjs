// testwindow-measure.mjs — the MEASUREMENT core of #8348 test windows:
// "Measure at the depth the lanes really run (take prompt sizes from that
// lane's last day, not a fixed corpus)" (#8348, What runs inside).
//
// Slice 1 (#8385) shipped the mechanism; the registry's promptDepthGb is
// still the placeholder its own _numbersNote calls "the first measured
// number to confirm before the first real window". This module replaces the
// guesswork with the lanes' own recorded numbers: the depth.mjs ledger
// (/tmp/forge/depth.jsonl, DEPTH_LOG override — the same contract depth.mjs
// itself uses) carries per-session PEAK PROMPT TOKENS per lane, timestamped.
//
// The laws this file carries (each is an assertion in testwindowcheck):
//   1. REAL DEPTH, NOT A FIXED CORPUS — the numbers come from the machine's
//      own lanes' last-day records; a lane with no records SAYS SO (n=0),
//      it never borrows another lane's numbers and never invents a default.
//   2. ALIASES FROM THE REPO'S OWN MAP — the LANES.md table names each QA
//      node's job (forge-qa = mini, forge-qa-3090's node = gpu3090 on PC
//      3090 1, whose machine id lanes record as pc3090-1). A log id that is
//      neither a registry lane nor a known alias is REPORTED, never dropped
//      and never guessed into a lane.
//   3. THE WINDOW IS THE ISSUE'S WORD — "that lane's last day": a trailing
//      --days window (default 1), entries outside it do not count.
//   4. CAP STRESS IS A PREDICTION, NOT A VERDICT — sessions whose peak
//      exceeds an experiment's cap (its `value`) are counted so the window's
//      premise is testable before it runs; the fit gate stays fitVerdict's.
//   5. MEASUREMENT NEVER BLOCKS — every read is fail-open (a missing or
//      unreadable log answers honest-empty); the token→GB conversion is
//      model-architecture fact and stays with studio-infra, who confirm
//      promptDepthGb against the measured peaks.

import { readFileSync } from 'node:fs'

// The depth.mjs contract, pinned by the check against depth.mjs itself.
export const DEPTH_LOG_DEFAULT = '/tmp/forge/depth.jsonl'
export const DAY_MS = 24 * 3600 * 1000

// Registry lane id -> log ids the repo's own documents record it under
// (LANES.md: "M5 mini 1 | m5mini-1 | QA node `mini` (forge-qa)";
// "PC 3090 1 | pc3090-1 | QA node `gpu3090` (forge-qa-3090)" — the 3090
// lane's records carry both the node id and the machine id).
export const LANE_ALIASES = { mini: ['forge-qa'], gpu3090: ['pc3090-1'] }

export const canonicalLane = (laneId, aliases = LANE_ALIASES) => {
    if (aliases[laneId]) return laneId
    for (const [lane, alts] of Object.entries(aliases)) {
        if (alts.includes(laneId)) return lane
    }
    return null
}

// Lenient parse: one JSON object per line; an entry needs a parseable ts, a
// lane and a numeric peak. Anything else is malformed — counted, never silent.
export function parseDepthLog(text) {
    const entries = []
    let malformed = 0
    for (const line of String(text ?? '').split('\n')) {
        if (!line.trim()) continue
        let e = null
        try { e = JSON.parse(line) } catch { malformed++; continue }
        const ts = e && typeof e.ts === 'string' ? Date.parse(e.ts) : NaN
        if (!e || !e.lane || typeof e.lane !== 'string' || !Number.isFinite(ts) || !Number.isFinite(e.peak)) {
            malformed++
            continue
        }
        entries.push({ ts, lane: e.lane, peak: e.peak, issue: e.issue ?? null, game: e.game ?? null })
    }
    return { entries, malformed }
}

const median = (sorted) => {
    const n = sorted.length
    if (!n) return null
    return n % 2 ? sorted[(n - 1) / 2] : Math.round((sorted[n / 2 - 1] + sorted[n / 2]) / 2)
}

// Per-lane stats over the trailing `days` window, plus the unmatched report.
// opts: { nowMs, days = 1, aliases, malformed }. Every registry lane appears
// (n=0 when the log holds nothing for it — law 1).
export function depthForLanes(entries, lanes, opts = {}) {
    const nowMs = opts.nowMs ?? Date.now()
    const days = Number.isFinite(opts.days) && opts.days > 0 ? opts.days : 1
    const fromMs = nowMs - days * DAY_MS
    const aliases = opts.aliases ?? LANE_ALIASES
    const perLane = new Map(lanes.map((l) => [l, []]))
    const unmatched = new Map()
    let inWindow = 0
    for (const e of entries) {
        if (e.ts < fromMs) continue
        inWindow++
        // exact registry lane first, then the alias map (law 2)
        const lane = perLane.has(e.lane) ? e.lane : canonicalLane(e.lane, aliases)
        if (lane && perLane.has(lane)) { perLane.get(lane).push(e.peak); continue }
        const u = unmatched.get(e.lane) || { lane: e.lane, n: 0, max: 0 }
        u.n++; u.max = Math.max(u.max, e.peak)
        unmatched.set(e.lane, u)
    }
    const stats = lanes.map((lane) => {
        const peaks = perLane.get(lane).sort((a, b) => a - b)
        return {
            lane,
            n: peaks.length,
            med: median(peaks),
            max: peaks.length ? peaks[peaks.length - 1] : null,
            last: null,
        }
    })
    // last-record ts per lane (needs the entries, not just the peaks)
    for (const e of entries) {
        if (e.ts < fromMs) continue
        const lane = perLane.has(e.lane) ? e.lane : canonicalLane(e.lane, aliases)
        if (lane && perLane.has(lane)) {
            const s = stats.find((x) => x.lane === lane)
            if (s && (s.last == null || e.ts > s.last)) s.last = e.ts
        }
    }
    return {
        days,
        fromMs,
        inWindow,
        perLane: stats,
        unmatched: [...unmatched.values()],
        malformed: opts.malformed ?? 0,
    }
}

// Cap stress: the experiment's premise, tested against the real peaks BEFORE
// the window runs (law 4). Pooled over the machine's lanes; `near` is the
// 10%-under-cap band — where a cap change starts biting.
export function capStress(entries, lanes, opts = {}) {
    const cap = opts.cap
    if (!Number.isFinite(cap)) return null
    const nowMs = opts.nowMs ?? Date.now()
    const days = Number.isFinite(opts.days) && opts.days > 0 ? opts.days : 1
    const fromMs = nowMs - days * DAY_MS
    const aliases = opts.aliases ?? LANE_ALIASES
    const peaks = entries
        .filter((e) => e.ts >= fromMs)
        .filter((e) => { const l = lanes.includes(e.lane) ? e.lane : canonicalLane(e.lane, aliases); return l && lanes.includes(l) })
        .map((e) => e.peak)
    if (!peaks.length) return { cap, n: 0, over: 0, near: 0, maxPeak: null, headroomPct: null }
    const max = Math.max(...peaks)
    return {
        cap,
        n: peaks.length,
        over: peaks.filter((p) => p > cap).length,
        near: peaks.filter((p) => p <= cap && p >= cap * 0.9).length,
        maxPeak: max,
        headroomPct: Math.round(((cap - max) / cap) * 1000) / 10,
    }
}

// The whole measurement for one machine: read the log (fail-open), window it,
// stat it, stress it. Returns the same shape the bin prints and start()
// attaches as depthBaseline — one code path for CLI and record annotation.
export function measureMachine(depthLogPath, reg, machineId, opts = {}) {
    const machine = (reg?.machines || []).find((m) => m.id === machineId) || null
    const lanes = machine ? (machine.lanes || []) : []
    const days = Number.isFinite(opts.days) && opts.days > 0 ? opts.days : 1
    const exp = opts.experiment || null
    let text = null
    let readError = null
    try { text = readFileSync(depthLogPath, 'utf8') } catch (err) { readError = String(err.message || err).slice(0, 120) }
    const { entries, malformed } = parseDepthLog(text ?? '')
    const base = depthForLanes(entries, lanes, { nowMs: opts.nowMs, days, malformed })
    const stress = exp ? capStress(entries, lanes, { cap: exp.value, nowMs: opts.nowMs, days }) : null
    return {
        machine: machineId,
        lanes,
        days,
        depthLog: depthLogPath,
        readError,
        perLane: base.perLane,
        unmatched: base.unmatched,
        malformed,
        inWindow: base.inWindow,
        stress,
        experiment: exp ? { id: exp.id, title: exp.title, cap: exp.value } : null,
        promptDepthGbDeclared: exp ? (exp.promptDepthGb ?? null) : null,
        nowMs: opts.nowMs ?? Date.now(),
    }
}

// The human-readable verdict lines (the bin prints one per line; --dry prints
// them beside the fit verdict). Honest-empty is a verdict, not an error.
export function measureLines(m) {
    const lines = []
    const when = new Date(m.nowMs).toISOString().slice(0, 16).replace('T', ' ') + 'Z'
    lines.push(`MEASURE ${m.machine} — real depth, last ${m.days} day(s) to ${when} (${m.depthLog})`)
    if (m.readError) lines.push(`  the depth log could not be read (${m.readError}) — no numbers, none invented`)
    for (const s of m.perLane) {
        lines.push(s.n
            ? `  ${s.lane}: n=${s.n} med=${s.med} max=${s.max} last=${new Date(s.last).toISOString().slice(0, 16).replace('T', ' ') + 'Z'}`
            : `  ${s.lane}: n=0 — no depth records in the window (says so; borrows nothing)`)
    }
    for (const u of m.unmatched) {
        lines.push(`  ${u.lane}: n=${u.n} max=${u.max} — NOT a registry lane of this machine and not a known alias: reported, not dropped`)
    }
    if (m.malformed) lines.push(`  ${m.malformed} malformed line(s) skipped (counted, never silent)`)
    if (m.stress) {
        const s = m.stress
        lines.push(s.n
            ? `  cap stress vs ${s.cap} (${m.experiment.id}): over=${s.over} near=${s.near} max=${s.maxPeak} headroom=${s.headroomPct}%`
            : `  cap stress vs ${s.cap} (${m.experiment.id}): no records in the window — the premise is untestable from this log`)
        lines.push(`  promptDepthGb declared ${m.promptDepthGbDeclared} — studio-infra confirms it against these peaks; token→GB is model architecture, machine-side`)
    }
    return lines
}
