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
//
// #8764 — the roster grows to seven: THE BUFFER's sig is `biteKeep` — the
// bite REFUSES its own loss. Every latch prices the kept share on the
// slice-140/141/142 curve (steelToll → STOMP_KEEP, the compress window);
// the BUFFER's one factor refuses half of whatever loss is left (the factor
// is the share that SURVIVES — the Linker's shape spoken at the steel). The
// trade law holds across seven: `{ pop 1, roll 1.15, land 0.85 }` — the
// roster's unused one-up-one-down shape (momentum above, landings rougher).
// Refusal only, never a gift: the kept share stays < 1 on every steel, exit
// speed never exceeds entry, the curve's own literals and the `sq` wire never
// move, and a rig without the key reads 1 — the six existing personas' bites,
// every pinned attract line and every frozen stream read the share they always
// did, bit for bit. SAVE stays the helmet law: the stance never touches it.
//
// #9234 — the roster grows to eight: THE KEEPER's sig is `chainKeep` — the
// slam refuses its own toll on the chain. The chain died at EVERY slam ("the
// rules are the rules", spoken twice — the kit's save and the ground's bill)
// and no rider refused it, though the chain is the run's currency (mult =
// chain length, chainPts = raw sparks, the bank pays chainPts × mult): one
// slam annihilated everything the run built, and no stance changed that. THE
// KEEPER's one factor refuses a share of that death at the GROUND bail: the
// sparks pay the refused share's toll (chainPts × (1 − chainKeep), rounded),
// the line's RECORD — its names, its multiplier — stands, and the bank clock
// restarts as it always did. The factor is the share of the death that is PAID
// (manualKeep/biteKeep's own semantics): 1 = the chain dies whole, byte-exact
// — the seven other personas, every pinned line and every frozen stream — and
// it is strictly in (0, 1): the chain never survives whole. The ground's cut
// reads the LIVING chain untouched (slice 148 never moves), the save path stays
// the helmet's law (a persona never touches it — the kit still eats the slam
// whole), and a rig without the key dies byte-identically. The trade law holds
// across eight: `{ pop 1.15, roll 0.9, land 1 }` — air pays a little more,
// ground drag a little more. Refusal only, never a gift: the stance grants no
// wink units of its own, so a bare rig rides zero under the Keeper too. SAVE
// stays the helmet law: the stance never touches it.
//
// #9932 — the roster grows to nine: THE PLANTER's sig is `plantKeep` — the
// plant refuses its own drive toll at BOTH gates of the family. The wall plant
// spends 45 % of the ride (PLANT_KEEP 0.55) and the roof-crest plant spends
// 30 % (CREST_KEEP 0.70) — the code's own one trick (`plant: true`, the same
// event, the same plantPts, the crest branch's "Rides airTrick exactly like
// the wall plant") — and the last big toll no stance answered: the Linker owns
// the manual's losses, the Buffer the steel latch, the Keeper the chain's
// death. THE PLANTER's one factor refuses a share of the plant's bill at both
// gates (the factor is the share that is PAID — manualKeep/biteKeep/chainKeep's
// own semantics): 1 = the toll whole, byte-exact — the eight other personas,
// every pinned attract line and every frozen stream — and it is strictly in
// (0, 1): the height stays bought, the ride never survives whole. The trade
// law holds across nine: `{ pop 0.9, roll 1.15, land 1 }` — the ride pays a
// little more, the deck pops a little less: height is bought at the wall,
// where this rider pays less. Refusal only, never a gift: the climb→pop
// conversion (PLANT_GAIN) is untouched, exit speed never exceeds entry, and
// the stance grants no wink units of its own, so a bare rig rides zero under
// the Planter too. SAVE stays the helmet law: the stance never touches it.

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
    { id: 'buffer', name: 'THE BUFFER', tag: 'the steel never keeps it', k: { pop: 1, roll: 1.15, land: 0.85 }, sig: { biteKeep: 0.5 } },
    { id: 'keeper', name: 'THE KEEPER', tag: 'the chain outlives the slam', k: { pop: 1.15, roll: 0.9, land: 1 }, sig: { chainKeep: 0.5 } },
    { id: 'planter', name: 'THE PLANTER', tag: 'the wall pays the ride back', k: { pop: 0.9, roll: 1.15, land: 1 }, sig: { plantKeep: 0.5 } },
]

export const RIDER_IDS = RIDERS.map((r) => r.id)
export const defaultRider = 'local'

// #12293 — THE RIDER'S FACE ON THE TILL. The roster differentiated by feel and
// the park showed none of it: every persona rode one look (the hunt's read —
// the till lists nine personas, the park knows one). This is the look's FIRST
// HALF: four ORIGINAL hues per persona (shirt / sleeve / pants / skin),
// code-generated, worn by the rider-select rows as a small drawn glyph — the
// kit the park rig is meant to wear. The in-park channels are the NEXT slice
// (the hunt's stone 3): the hues live here first so the row and the rig can
// never drift. DATA ONLY: the stance math never reads it — applyRider,
// stanceRead and stanceTell stay byte-identical, and a rig without the paint
// rides its atlas colors.
// The hues are the persona's voice in color: the Local wears indigo denim — the
// city is your board — the Bomber safety orange over black, the Flowrider teal,
// the Keeper deep green: each kit distinct at chase distance, none borrowed from
// any other game's characters (docs/ART.md). THE LOCAL is the baseline, so its
// kit is grounded, not loud — but denim reads as a CHOSEN kit at play scale,
// never the flat grey an unpainted rider would wear (#12293's park half).
export const RIDER_LOOK = {
    local: { shirt: 0x4f76b0, sleeve: 0x36517c, pants: 0x2f4166, skin: 0xe8b48c },
    bomber: { shirt: 0xff7a29, sleeve: 0x23262e, pants: 0x2b2e36, skin: 0xd99a6c },
    flow: { shirt: 0x29c8b4, sleeve: 0x0f6e63, pants: 0x14343c, skin: 0xe8b48c },
    grinder: { shirt: 0x7ba23f, sleeve: 0x3f5a1e, pants: 0x33402a, skin: 0xc98d5f },
    pivot: { shirt: 0x9a6cff, sleeve: 0x4a2f86, pants: 0x261c3e, skin: 0xe8b48c },
    linker: { shirt: 0xffc23d, sleeve: 0x8a5a12, pants: 0x3a2c14, skin: 0xd99a6c },
    buffer: { shirt: 0xe0483a, sleeve: 0x5a1a14, pants: 0x2a2e36, skin: 0xe8b48c },
    keeper: { shirt: 0x2e8b57, sleeve: 0x14422a, pants: 0x1e2a22, skin: 0xc98d5f },
    planter: { shirt: 0xd9704a, sleeve: 0x7a3a22, pants: 0x34281e, skin: 0xe8b48c },
}

/** The persona's look by id — junk and the unknown ride THE LOCAL's kit, the
 *  same trust bar as riderOf. */
export const riderLook = (id) => RIDER_LOOK[id] || RIDER_LOOK[defaultRider]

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
    if (Number.isFinite(r.sig?.biteKeep) && r.sig.biteKeep > 0) out.biteKeep = r.sig.biteKeep
    if (Number.isFinite(r.sig?.chainKeep) && r.sig.chainKeep > 0) out.chainKeep = r.sig.chainKeep
    // #9932: the ninth rider's sig rides the same door — `plantKeep` only when
    // the rider carries it, so the eight other personas' rigs are byte-identical.
    if (Number.isFinite(r.sig?.plantKeep) && r.sig.plantKeep > 0) out.plantKeep = r.sig.plantKeep
    return out
}

// #11921 — THE SHELF READS THE RIG: the stance MULTIPLIES the gear rig, so the
// shelf's trade line says what the trade does to YOUR rig at the moment of
// choice. The abstract factor ("SPEED ×1.5") never said what it multiplies —
// and a fresh run rides BAREFOOT (#3941 slice 20: the stance grants no wink
// units), where every persona is byte-identical and the factor is a promise the
// ride cannot cash. Now: barefoot the line says GEAR FIRST — the trade pays
// nothing yet, honestly; geared it reads the player's own rungs (OLLIE 2 → 1.7
// · SPEED 4 → 6); a traded channel with no rungs yet says GEAR FIRST beside its
// name; THE LOCAL trades nothing and keeps its baseline line. The arithmetic is
// applyRider's — the sim's own ONE door — so the words can never drift from the
// physics (read = commit). The helper GRANTS nothing: words over the shelf, the
// barefoot floor byte-exact, SAVE the helmet's.
const READ_NAME = { pop: 'OLLIE', roll: 'SPEED', land: 'LAND' }
const readUnits = (v) => String(Math.round(v * 100) / 100)

/** The shelf's trade line for one rider against one rig: the player's own
 *  rungs, before → after the stance. Junk-safe by law — a missing, null or
 *  non-positive rig is the barefoot floor (GEAR FIRST), an unknown id reads
 *  THE LOCAL's baseline line, and the numbers ride applyRider so the read and
 *  the physics are one arithmetic. */
export function stanceRead(rig, id) {
    const r = riderOf(id)
    const traded = ['pop', 'roll', 'land'].filter((k) => r.k[k] !== 1)
    if (traded.length === 0) return 'NO TRADE — THE BASELINE'
    const units = (k) => (Number.isFinite(rig?.[k]) && rig[k] > 0 ? rig[k] : 0)
    if (traded.every((k) => units(k) === 0)) return 'GEAR FIRST — THE TRADE PAYS NOTHING YET'
    const eff = applyRider(rig, id)
    return traded.map((k) => (units(k) > 0
        ? `${READ_NAME[k]} ${readUnits(units(k))} → ${readUnits(eff[k])}`
        : `${READ_NAME[k]} GEAR FIRST`)).join(' · ')
}

/** The run's own stance tell (#11932): what the chosen stance multiplies,
 *  spoken off the SAME read the shelf uses — one source owns the word. Bare
 *  rig: the shelf's own GEAR FIRST line, byte-identical (#11921's law; the
 *  barefoot floor is untouched — zero units ride zero under every stance, and
 *  the tell never grants one). Geared: each traded channel's own multiplier,
 *  and the channel the ride is exercising NOW wears a NOW marker — the tell
 *  never promises a payoff the sim isn't applying this tick (chan is read off
 *  stateOf: rising air = pop, the landing-grace counter = land, a held kick
 *  on the ground = roll). Baseline stance: null — the plaza stays quiet, as
 *  every barefoot law holds. */
export function stanceTell(rig, id, chan) {
    const r = riderOf(id)
    const traded = ['pop', 'roll', 'land'].filter((k) => r.k[k] !== 1)
    if (traded.length === 0) return null
    const units = (k) => (Number.isFinite(rig?.[k]) && rig[k] > 0 ? rig[k] : 0)
    if (traded.every((k) => units(k) === 0)) return stanceRead(rig, id)
    const pay = chan && r.k[chan] !== 1 && units(chan) > 0 ? chan : null
    const parts = traded.map((k) => `${READ_NAME[k]} ×${r.k[k]}${k === pay ? ' NOW' : ''}`)
    return parts.join(' · ')
}

// Persistence: the rider is its own store, not the shop card — who you ride as
// is not what you bought. One honest string; junk falls back to THE LOCAL, the
// same trust bar the shop door holds.
export const RIDER_KEY = 'grindcity.rider.v1'
export const loadRider = (raw) => (typeof raw === 'string' && isRider(raw) ? raw : defaultRider)
export const packRider = (id) => (isRider(id) ? id : defaultRider)