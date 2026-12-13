// statepark.mjs — the #1430 STATE.md handoff, race-proof. Pure core; the IO
// shell is scripts/statepark.mjs (park/read CLI for the playbooks), the gate
// is lanecheck.mjs section D (offline a/b race simulation).
import * as nodefs from 'node:fs'
//
// The bug (#1430, bit live 2026-11-01 and twice again 2026-11-02): step 9
// deliberately leaves the session report written-but-uncommitted in the main
// checkout's STATE.md, and step 1 of every later session parks it to the ONE
// shared path /tmp/forge/STATE.parked.md before `git checkout -- STATE.md`.
// Two lanes kicked on the same tick interleave freely: one lane's checkout (or
// its park of older content) lands between another lane's write and its read,
// and the report is gone — replaced in the park by a previous session's copy.
//
// The fix is two properties:
//   1. WRITE is slot-scoped — a report lands in STATE.<slot>.parked.md, so
//      no lane can ever overwrite another lane's park. The legacy shared path
//      keeps being written during migration (old playbook text still reads it).
//   2. READ is newest-of-all — the report is whatever is newest among
//      {STATE.md, every STATE.*.parked.md in the park dir}, EXCLUDING
//      candidates whose content equals the committed HEAD copy (a
//      checkout-revert makes STATE.md the newest file on disk and it is by
//      definition NOT a fresh report). If nothing differs from HEAD, there is
//      no pending report — honest silence, never a stale one served as fresh.
//      "Every" means every: the glob covers the slot-scoped parks of ALL slots
//      (a–d, #6156, QA node slots) AND named-stamp recovery copies
//      (STATE.d.cure-<stamp>.parked.md). #7071: the old slots=['a','b']
//      enumeration made slot c/d parks write-only — park wrote where read
//      could never see, defeating #1430's whole protection on the M5 slots.

export const PARK_DIR = '/tmp/forge'
export const LEGACY_PARK = 'STATE.parked.md'

export const parkPath = (slot, dir = PARK_DIR) => {
    if (!/^[a-z0-9-]+$/.test(String(slot || ''))) throw new Error(`statepark: bad slot ${JSON.stringify(slot)}`)
    return `${dir}/STATE.${slot}.parked.md`
}

// Every park file in the dir: anything named STATE.*.parked.md — slot-scoped
// parks for ALL slots (STATE.a.parked.md … STATE.d.parked.md, the M5 slots
// #6156, QA node slots) AND named-stamp recovery copies
// (STATE.d.cure-20261213T1605Z.parked.md, the #7071 shape). Near-miss scratch
// files in the same dir (STATE-main.md, STATE.c.draft.md, state-d.md) are NOT
// parks: the suffix is load-bearing. Sorted for a deterministic candidate
// order when mtimes tie. The legacy shared path is NOT covered by the glob
// (nothing sits between "STATE." and ".parked.md") — readers add it explicitly.
export function parkFiles({ parkDir = PARK_DIR, fs = nodefs } = {}) {
    let names
    try { names = fs.readdirSync(parkDir) } catch { return [] }
    return names
        .filter((n) => /^STATE\..+\.parked\.md$/.test(n))
        .sort()
        .map((n) => `${parkDir}/${n}`)
}

// Pure read: given {path, mtimeMs, content} candidates (missing files omitted)
// and the committed HEAD copy of STATE.md, return the newest candidate whose
// content is non-empty and differs from HEAD — the handoff. null = no report.
export function newestReport(candidates, headContent = null) {
    const fresh = (candidates || []).filter((c) =>
        c && typeof c.content === 'string' && c.content.trim() !== '' &&
        (headContent === null || c.content !== headContent))
    if (!fresh.length) return null
    return fresh.slice().sort((x, y) => y.mtimeMs - x.mtimeMs)[0]
}

// IO: collect candidates from disk (skips unreadable) and resolve the report.
// Every STATE.*.parked.md in the park dir is a candidate (#7071 — the old
// a/b-only enumeration could never see slot c/d parks or named stamps).
// `fs` is injectable for the gate.
export function readReport({ statePath = 'STATE.md', parkDir = PARK_DIR,
    headContent = null, fs = nodefs } = {}) {
    const candidates = []
    const seen = new Set()
    const consider = (p) => {
        if (seen.has(p)) return
        seen.add(p)
        try {
            const content = fs.readFileSync(p, 'utf8')
            candidates.push({ path: p, mtimeMs: fs.statSync(p).mtimeMs, content })
        } catch { /* missing park file is normal */ }
    }
    consider(statePath)
    for (const p of parkFiles({ parkDir, fs })) consider(p)
    consider(`${parkDir}/${LEGACY_PARK}`)
    return { report: newestReport(candidates, headContent), candidates }
}

// IO: park a report content slot-scoped (+ legacy during migration). Writes
// STATE.md alongside when asked (the forge lane's step 9 keeps STATE.md as the
// law requires; the park is the extra copy that cannot be raced away).
export function parkReport({ content, slot, parkDir = PARK_DIR, legacy = true,
    fs = nodefs } = {}) {
    const written = []
    const dest = parkPath(slot, parkDir)
    fs.mkdirSync(parkDir, { recursive: true })
    fs.writeFileSync(dest, content)
    written.push(dest)
    if (legacy) {
        const leg = `${parkDir}/${LEGACY_PARK}`
        fs.writeFileSync(leg, content)
        written.push(leg)
    }
    return written
}
