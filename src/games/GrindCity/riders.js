// riders.js — the rider becomes a choice (#7970, #7801 option C).
//
// A persona is a STANCE: a multiplier vector over the wink units the gear rig
// pays (pop / roll / land). The GLB shelf carries two bodies and one of them is
// the rival ghost's (#4359 — "his sister"), so a rider is never a new body: it
// is how the SAME rig is ridden. docs/MODELS.md holds the line — a new GLB only
// from the shelf, never a copied character — so the roster differentiates by
// feel, not by mesh.
//
// THE LOCAL is the flat baseline; every other persona specializes AND pays for
// it (exactly one channel above 1, exactly one below), so no stance is a free
// upgrade and none strictly dominates. SAVE stays the helmet law (slice 20): a
// persona never touches it.
//
// The stance SCALES what you earned — rigOf still sums rungs, the economy never
// inflates. It grants no units of its own, so a bare rig rides zero under every
// persona: the barefoot floor holds byte-exact (#3941 slice 20).
//
// #8097 — a persona may also carry a `sig`: a SIGNATURE VERB the rider alone
// does well, grown onto the schema as a field (not a wink unit). THE PIVOT's
// sig is `manualMax` — the manual ladder's ceiling is its own, so the ground
// ladder climbs past the standard 720° while the steer is held. The ceiling is
// a CEILING, not a unit: the stance still grants no wink units, so a bare rig
// rides zero under the Pivot too, and the four flat personas carry no sig —
// their rig shape stays byte-identical (#3941 slice 20 holds under all five).
//
// #8220 — the roster grows to six: THE LINKER's sig is `manualKeep` — the
// manual carries the line (Jon's #8248-C answer: an ability that visibly works
// in the park as it is today; the railWindow reach this slot first carried is
// CLOSED — the park has no steel-to-steel geometry to span, measured, #8284).
// While the Linker is committed to a manual, the manual's OWN losses are
// refused by the one flow factor: the entry toll and the hold's carve/roll
// resistance (slice 139's long-crouch law — BOTH losses shrink by the ONE
// factor — spoken at the manual). The verb only ever refuses a loss, never
// adds speed: the rung kick stays the game's only exit kick. Same law as the
// ceiling: the factor is a REFUSAL, never a wink unit — the stance grants
// nothing of its own, and a bare rig rides zero under the Linker too.

/** The roster. `k` is the stance multiplier per wink channel; `sig` (optional)
 *  is the signature verb's own field. Order is shelf order (THE LOCAL first —
 *  the default a fresh card rides). */
export const RIDERS = [
    { id: 'local', name: 'THE LOCAL', tag: 'the city is your board', k: { pop: 1, roll: 1, land: 1 } },
    { id: 'bomber', name: 'THE BOMBER', tag: 'air first', k: { pop: 1.6, roll: 0.85, land: 1 } },
    { id: 'flow', name: 'THE FLOWRIDER', tag: 'momentum is everything', k: { pop: 0.85, roll: 1.5, land: 1 } },
    { id: 'grinder', name: 'THE GRINDER', tag: 'land soft, ride long', k: { pop: 1, roll: 0.9, land: 1.5 } },
    { id: 'pivot', name: 'THE PIVOT', tag: 'the ladder never ends', k: { pop: 0.85, roll: 1, land: 1.15 }, sig: { manualMax: 1080 } },
    { id: 'linker', name: 'THE LINKER', tag: 'the line never dies', k: { pop: 1.15, roll: 1, land: 0.85 }, sig: { manualKeep: 0.35 } },
]

export const RIDER_IDS = RIDERS.map((r) => r.id)
export const defaultRider = 'local'

/** Is this a rider on the roster? */
export const isRider = (id) => RIDER_IDS.includes(id)

/** The persona by id — an unknown id rides THE LOCAL, never a hole. */
export const riderOf = (id) => RIDERS.find((r) => r.id === id) || RIDERS[0]

/** Apply a persona's stance to a gear rig. Junk-safe by law: a missing,
 *  non-finite or negative unit reads 0 (barefoot is the floor), an unknown
 *  rider rides THE LOCAL (k = 1, no change), and SAVE passes through as the
 *  helmet's 0/1 — the stance never scales it. The stance MULTIPLIES; it adds
 *  nothing, so a bare rig stays bare under every persona. The sig keys are
 *  CEILINGS/REFUSALS, never wink units (#8097, #8220): `ladderMax` rides the rig
 *  for the rider that owns it — a ceiling — and `manualKeep` for the rider that
 *  owns it — the manual's own loss factor — so the four flat personas' rigs are
 *  byte-identical and a bare rig still rides zero under the Pivot and the
 *  Linker. */
export function applyRider(rig, id) {
    const r = riderOf(id)
    const u = (v) => (Number.isFinite(v) && v > 0 ? v : 0)
    const out = {
        pop: u(rig?.pop) * r.k.pop,
        roll: u(rig?.roll) * r.k.roll,
        save: rig?.save > 0 ? 1 : 0,
        land: u(rig?.land) * r.k.land,
    }
    if (Number.isFinite(r.sig?.manualMax) && r.sig.manualMax > 0) out.ladderMax = r.sig.manualMax
    if (Number.isFinite(r.sig?.manualKeep) && r.sig.manualKeep > 0) out.manualKeep = r.sig.manualKeep
    return out
}

// Persistence: the rider is its own store, not the shop card — who you ride as
// is not what you bought. One honest string; junk falls back to THE LOCAL, the
// same trust bar the shop door holds.
export const RIDER_KEY = 'grindcity.rider.v1'
export const loadRider = (raw) => (typeof raw === 'string' && isRider(raw) ? raw : defaultRider)
export const packRider = (id) => (isRider(id) ? id : defaultRider)