// #8296 — situation verbs: what the on-screen buttons mean RIGHT NOW.
//
// Jon on his iPhone, playing GRIND CITY: "It's not clear what buttons are what
// tricks." The registry `pad` declaration says what a button means at rest
// (aLabel / buttons[0].label); this store is the live half — a game whose
// buttons change meaning by situation (on a rail, in the air, on the ground)
// publishes the current words, and VirtualControls swaps the button faces
// without a re-render cascade through the game tree.
//
// Same one-line contract as the padtype / chipdock stores: a window
// CustomEvent 'retrogames:padverbs' with { detail: { verbs } }. Kept out of
// React state so publisher and pad stay decoupled. Pure module (no DOM before
// call time), so the harness can pin it in plain Node.
//
// Shape: { a: 'JUMP', b: 'KICK' } — any subset of the face slots; a missing
// slot keeps the registry label. Publishers should only fire on CHANGE (the
// store dedupes shallow-equal writes, but a per-frame publisher is still a
// per-frame event).

export const PADVERBS_EVENT = 'retrogames:padverbs'

let live = null

const same = (x, y) => {
    if (x === y) return true
    if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return false
    const kx = Object.keys(x)
    if (kx.length !== Object.keys(y).length) return false
    return kx.every((k) => x[k] === y[k])
}

// Publish the situation's verbs (null clears back to the registry labels).
export function setPadVerbs(verbs) {
    const next = verbs && typeof verbs === 'object' ? verbs : null
    if (same(next, live)) return live
    live = next
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(PADVERBS_EVENT, { detail: { verbs: live } }))
    }
    return live
}

// The current verbs (single source of truth for useSyncExternalStore —
// stable between events, never mutated in place).
export function getPadVerbs() {
    return live
}

// Route change / game exit: buttons fall back to the registry declaration.
export function clearPadVerbs() {
    setPadVerbs(null)
}

// The React-side subscribe half (useSyncExternalStore): the callback only
// signals "re-read me".
export function subscribePadVerbs(cb) {
    const on = () => cb()
    if (typeof window === 'undefined') return () => {}
    window.addEventListener(PADVERBS_EVENT, on)
    return () => window.removeEventListener(PADVERBS_EVENT, on)
}

// Read one slot with the registry label as fallback. Verbs are strings; a
// non-string or empty slot never reaches a button face.
export function verbFor(verbs, slot, fallback) {
    const v = verbs && verbs[slot]
    return typeof v === 'string' && v.trim() ? v : fallback
}