// delivery.mjs — prove a mutation actually REACHED the dev server (#8051).
//
// Want-string markers cannot prove delivery. Vite serves modules through
// esbuild, which constant-folds conditions like `false && X` down to `false`
// before the bytes ever hit the wire — so a marker written as
// `false && st.screen === "attract"` is absent from a correctly-served mutant
// no matter how fresh it is (slot c's MUTATE_ATTRACTHUD abort, #8047).
// esbuild also re-quotes string literals and reflows lines, and Vite stamps
// HMR/dep-optimize query params (?t=, ?v=) that change every round-trip.
// None of that means the dev server is stale — the proof was comparing a
// string against a transformed program.
//
// The witness that cannot be folded away: the served module's BYTES changed.
// mutateguard guarantees nothing else on disk moves mid-run, so if the module
// the server serves flips its content hash after a plant(), the plant landed.
// A plant that leaves the served bytes untouched never landed (no-op
// mutation, wrong file, or a dead server) — fail loudly rather than measure
// clean code and report greens that proved nothing (#7978's philosophy).
//
// Baseline discipline: snapshotServed() must run BEFORE the plant, while the
// clean module is on disk. A null baseline (server unreachable) means
// delivery is unprovable — callers must exit(2), not pretend.

import { createHash } from 'node:crypto'

// Vite stamps cache-busting params (?t=<timestamp> / ?v=<hash>) on import
// specifiers — BOTH in the module URL and rewritten INTO the served body on
// every transform round-trip. They are not module content and would make
// every re-transform read as a "change", so strip them before hashing.
const STRIP_STAMPS = /[?&](?:t|v)=[0-9a-zA-Z_-]+/g

const hashOf = (body) => createHash('sha1').update(body.replace(STRIP_STAMPS, '')).digest('hex')

// SHA1 of the module the dev server serves right now (HMR/dep-optimize
// stamps stripped), or null if it could not be fetched (server down, 404,
// transform error page).
export async function snapshotServed(modUrl) {
    try {
        const res = await fetch(modUrl, { cache: 'no-store' })
        if (!res.ok) return null
        return hashOf(await res.text())
    } catch {
        return null
    }
}

// Poll until the served module's hash differs from prevHash. Returns true the
// moment the bytes change (the plant landed); false on timeout or if the
// baseline was null. Fetch failures never count as a change — a server that
// goes dark mid-run has not delivered anything.
//
// The window is 60s because watcher→served latency is real and wide: measured
// landings on this box were 5.4s, 8s and 27.5s for the same plant (#8051 —
// the old 20s want-string polls aborted on the slow tail, which is the
// "delivery proofs abort" symptom in the issue title). A failed run pays the
// full window before exiting 2; mutate runs are rare, CI budgets are wide.
export async function awaitServedChange(prevHash, modUrl, { timeoutMs = 60000, intervalMs = 500 } = {}) {
    if (prevHash == null) return false
    const deadline = Date.now() + timeoutMs
    for (;;) {
        const now = await snapshotServed(modUrl)
        if (now != null && now !== prevHash) return true
        if (Date.now() > deadline) return false
        await new Promise((r) => setTimeout(r, intervalMs))
    }
}
