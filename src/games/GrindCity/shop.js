// GRIND CITY — the skate shop (#3941 slice 16, #4080's "come back for it" gap;
// shelf v2 from slice 17: the store dresses the skater, not just the board;
// slice 19 deepens it: 24 rows, wall-to-wall, ladder gaps filled; slice 218
// (#7970) opens the deck ladder past THE GAME and the store card answers v3).
// THPS's meta, ours: the gems you grab outlive the run. A strict, tiny store
// (grindcity.shop.v3) holds a gem wallet, four gear slots — decks, helms,
// pads, skates — what you own per slot and what you're wearing; the cabinet
// owns the timers and the paint, the sim never hears about any of this
// (presentation-by-construction — RUN_V stays 7).
// The homage is doubled: own THE GAME and you have bought back the game;
// sell your socks and you've made your first skate money.

export const SHOP_KEY = 'grindcity.shop.v3'
// yesterday's keys: the cabinet probes v2, then v1, when the v3 store is
// absent — slice 218's door is the v1→v2 precedent (slice 17) one rung
// further out, so real players keep their wallets across the upgrade.
export const SHOP_KEY_V2 = 'grindcity.shop.v2'
export const SHOP_KEY_V1 = 'grindcity.shop.v1'
export const WALLET_CAP = 999
export const SOCKS_PRICE = 2 // the create-a-skater's genesis asset (THPS1)

// Decks — slice 16, verbatim. Six paintjobs, costs strictly up. `plain` is the
// board the plaza shipped with — free, always owned, never asked for. The paid
// tiers climb the game's own trick vocabulary (Crooked/Feeble are the lip
// grabs, Mega the air, Midnight the top rung) and the crown price is the
// buy-back gag. Colors are the art's own language: deck underside + grip tape
// + wheels, `metal`/`glow` nudge the material so gold reads gold and midnight
// hums.
// Slice 19 fills the ladder gaps (wall-to-wall, see the deeper-shelf note):
// maple reads raw wood, panda is a blank-and-red street brand, violet hums
// between feeble gold and mega midnight. The old rungs never renumber —
// yesterday's receipts stay honest.
// Slice 22 (#3941) brands the ladder: `st` is the row's stat vector — the
// exact units the physics pays while it's worn (THPS1's select-card stats,
// ours on the shelf row). Sum(st) == rung by law: brands TRADE stats, the
// economy never inflates. Personalities: LINE rolls, CANARY pops, HIGHWAY
// is pure road, ALLEY is the speed board, CRASH keeps you rolling, the FULL
// KIT absorbs. Decks carry pop/roll, skates roll/land, pads land/roll; the
// helm's line is the save law (slice 20), so helms wear no vector.
// Slice 23 (QA #4147) brands the COPY too: every paid row carries a `voice` —
// the brand's own promise, printed ahead of its units on the shelf row (the
// exact numbers the model pays by stay pinned; only the adjective is the
// brand's). Born-wearing rows carry neither wink nor voice.
//
// #8592 (goal #7803 item 3, the boards half) — every rung also carries its
// SHAPE: the deck group in rider.js builds each row's silhouette from it, so
// the ladder reads as twelve boards, not one board in twelve colours. The
// fields are the silhouette's own: len/halfW (metres, the on-screen read —
// #7715's proportion lesson), kick/kickAt (the curl's rise and where it
// starts, fractions of half-length), nose/tail (the tip profile: round |
// square | point | blunt), wheelR/truckX (the urethane and the bolt circle —
// the ground kiss is rider.js's law: wheelY = -0.120 + wheelR, so a bigger
// wheel lifts the axle and the deck height never moves), and `graphic` (the
// underside brand's key — DECK_MARKS' language at 3D scale). `thick` and
// `dished` stay board constants: the rider's stance is poseSkater's frozen
// territory, and the deck top must not move under it. PURE CATALOG DATA —
// the sim never hears about any of it, and the paint contract (applyDeck on
// rig.mats) is untouched: the shape rides the row, the colour rides the
// material, and rider.js's paint-watch couples the two at render time.
export const GEAR = [
    // #12370 — the deck legibility pass: the tape lifts out of pure black so
    // the top surface reads charcoal in the body's own shadow at chase scale
    // (the sliver's dark-on-dark merge), and the street curl starts earlier
    // and rises taller so the tail face + ply band present a board signature
    // above the wheel line to the rear lens (the side view already read).
    // The #8592 law keeps twelve distinct kicks: 0.060 slots between canary's
    // 0.058 and nightbus's 0.062 — the legibility curl, the ladder intact.
    { id: 'plain', name: 'PLAIN PLAZA', cost: 0, deck: 0x18b9a5, tape: 0x31363f, wheels: 0xf7d948, metal: 0, glow: 0, shape: { len: 0.80, halfW: 0.103, kick: 0.060, kickAt: 0.64, nose: 'round', tail: 'round', wheelR: 0.028, truckX: 0.245, graphic: 'roundel' } },
    { id: 'neon', voice: 'NIGHT GLOW', name: 'NEON LINE', cost: 6, deck: 0x7dffb0, tape: 0x102018, wheels: 0x36e0ff, metal: 0, glow: 0x0d2f22, st: { roll: 1 }, shape: { len: 0.85, halfW: 0.094, kick: 0.034, kickAt: 0.76, nose: 'point', tail: 'point', wheelR: 0.025, truckX: 0.260, graphic: 'line' } },
    { id: 'maple', voice: 'RAW WOOD', name: 'MAPLE DISTRICT', cost: 8, deck: 0xc98f52, tape: 0x241a10, wheels: 0xf1f1f1, metal: 0.05, glow: 0, st: { pop: 1, roll: 1 }, shape: { len: 0.78, halfW: 0.099, kick: 0.050, kickAt: 0.70, nose: 'round', tail: 'round', wheelR: 0.028, truckX: 0.240, graphic: 'grain' } },
    { id: 'canary', voice: 'PURE POPPERS', name: 'CROOKED CANARY', cost: 10, deck: 0xffd35e, tape: 0x2a2410, wheels: 0xffffff, metal: 0.1, glow: 0, st: { pop: 3 }, shape: { len: 0.73, halfW: 0.112, kick: 0.058, kickAt: 0.64, nose: 'round', tail: 'round', wheelR: 0.031, truckX: 0.228, graphic: 'wing' } },
    { id: 'panda', voice: 'STREET RED', name: 'PANDA PAL', cost: 14, deck: 0xf2f4f8, tape: 0x14161c, wheels: 0xe8503a, metal: 0, glow: 0, st: { pop: 2, roll: 2 }, shape: { len: 0.80, halfW: 0.101, kick: 0.042, kickAt: 0.72, nose: 'square', tail: 'square', wheelR: 0.028, truckX: 0.245, graphic: 'split' } },
    { id: 'feeble', voice: 'GRITTY GOLD', name: 'FEEBLE GOLD', cost: 18, deck: 0xf2c14e, tape: 0x302308, wheels: 0xffe9a8, metal: 0.75, glow: 0x1c1200, st: { pop: 4, roll: 1 }, shape: { len: 0.82, halfW: 0.109, kick: 0.052, kickAt: 0.68, nose: 'round', tail: 'round', wheelR: 0.031, truckX: 0.252, graphic: 'hatch' } },
    { id: 'violet', voice: 'SPEED CRAZE', name: 'VIOLET ALLEY', cost: 22, deck: 0x8f6bff, tape: 0x161033, wheels: 0x36e0ff, metal: 0.1, glow: 0x1c1050, st: { pop: 3, roll: 3 }, shape: { len: 0.88, halfW: 0.090, kick: 0.030, kickAt: 0.78, nose: 'point', tail: 'point', wheelR: 0.024, truckX: 0.268, graphic: 'hum' } },
    { id: 'midnight', voice: 'QUIET PLAZA', name: 'MEGA MIDNIGHT', cost: 26, deck: 0x232a4d, tape: 0x0b0e1c, wheels: 0x8f6bff, metal: 0.2, glow: 0x141c44, st: { pop: 5, roll: 2 }, shape: { len: 0.79, halfW: 0.105, kick: 0.044, kickAt: 0.70, nose: 'blunt', tail: 'blunt', wheelR: 0.028, truckX: 0.242, graphic: 'moon' } },
    { id: 'game', voice: 'BUY IT BACK', name: 'THE GAME', cost: 40, deck: 0xffd700, tape: 0x1a1200, wheels: 0xff5ea8, metal: 0.9, glow: 0x3a2a00, st: { pop: 6, roll: 2 }, shape: { len: 0.82, halfW: 0.105, kick: 0.054, kickAt: 0.66, nose: 'round', tail: 'round', wheelR: 0.029, truckX: 0.248, graphic: 'crown' } },
    // Slice 218 (#7970) — the ladder opens PAST the crown. THE GAME keeps its
    // joke, its price and its single badge flip; these three ride past it with
    // differences you can feel (pop 8 = +0.40 m/s on the first ollie, roll 9 =
    // +36% pump gain — RIG_POP/RIG_ROLL in sim.js carry the units, no caps).
    // The badge law narrows to the CROWN: buyback === owns('game') — the badge
    // means "bought THE GAME", stable under catalog growth, so a saved finale
    // of any era grandfathers through the v2→v3 door below. allOwned stays the
    // WALL law (the counter greets "The whole wall is yours" by it) — badge and
    // wall part ways on purpose. 12 rows is the hard shelf ceiling: music.js's chime
    // caps the rung at 12 and the top rung must stay under one octave
    // (k < 2) — deck rung 11 gives 2^(11/12), a 13th row would break both.
    { id: 'credits', voice: 'THE SHOW GOES ON', name: 'AFTER CREDITS', cost: 52, deck: 0xcfd6de, tape: 0x23262e, wheels: 0xffd700, metal: 0.6, glow: 0x2a2410, st: { pop: 8, roll: 1 }, shape: { len: 0.86, halfW: 0.097, kick: 0.038, kickAt: 0.74, nose: 'square', tail: 'square', wheelR: 0.026, truckX: 0.262, graphic: 'roll' } },
    { id: 'nightbus', voice: 'NO STOPS TONIGHT', name: 'NIGHT BUS', cost: 70, deck: 0x1c2740, tape: 0x0b0e1c, wheels: 0xf7d948, metal: 0.1, glow: 0x101a2e, st: { pop: 1, roll: 9 }, shape: { len: 0.71, halfW: 0.115, kick: 0.062, kickAt: 0.62, nose: 'blunt', tail: 'blunt', wheelR: 0.035, truckX: 0.222, graphic: 'windows' } },
    { id: 'city', voice: 'THE WHOLE PLAZA', name: 'GRIND CITY', cost: 92, deck: 0x14161c, tape: 0x0a0c12, wheels: 0x36e0ff, metal: 0.35, glow: 0x0a1a22, st: { pop: 5, roll: 6 }, shape: { len: 0.84, halfW: 0.102, kick: 0.056, kickAt: 0.66, nose: 'point', tail: 'round', wheelR: 0.030, truckX: 0.255, graphic: 'skyline' } },
]

// Slice 17 — the rest of the counter. Every slot opens with what the skater
// was born wearing (cost 0, always owned, never sold): the plaza cap, bare
// knees and the socks. Paid tiers stay inside the art's palette; the chrome
// HALO is the slot's flex, the FULL KIT the armored top rung.
export const HELMS = [
    { id: 'cap', name: 'PLAZA CAP', cost: 0, color: 0xf7a51b, metal: 0 },
    { id: 'cranium', voice: 'HARD KNOCK', name: 'CRANIUM CAP', cost: 4, color: 0xe8503a, metal: 0 },
    { id: 'swim', voice: 'THE POOL DECK', name: 'SWIM CAP', cost: 6, color: 0x36e0ff, metal: 0 },        // slice 19: the pro-shop junk-brand classic
    { id: 'bucket', voice: 'HARDWARE DIY', name: 'BUCKET HELM', cost: 8, color: 0x9aa4b0, metal: 0.4 },  // hardware-store armour, DIY era
    { id: 'halo', voice: 'GLORIOUS GLARE', name: 'HALO CHROME', cost: 12, color: 0xcfd6de, metal: 0.95 },
]
export const PADS = [
    { id: 'none', name: 'BARE BONES', cost: 0, color: 0x000000, kit: 0 },
    { id: 'shell', voice: 'ALL THE STYLE', name: 'SHELL SHINS', cost: 5, color: 0xf7a51b, kit: 1, st: { land: 1 } },
    { id: 'knees', voice: 'THE KNEE BEAT', name: 'KNEE ARMOUR', cost: 8, color: 0x23262e, kit: 1, st: { land: 1, roll: 1 } },
    { id: 'crash', voice: 'WALK AWAY', name: 'CRASH TEST', cost: 12, color: 0x7dffb0, kit: 2, st: { land: 1, roll: 2 } },   // crash and keep rolling
    { id: 'fullkit', voice: 'ABSORB IT', name: 'FULL KIT', cost: 18, color: 0x1c1f27, kit: 2, st: { land: 4 } },             // absorbs everything
]
export const SKATES = [
    { id: 'socks', name: 'HOUSE SOCKS', cost: 0, color: 0xeef1f5, sole: 0xc9ced6, metal: 0 },
    { id: 'foam', voice: 'SOFT START', name: 'FOAM RUNNERS', cost: 4, color: 0x36e0ff, sole: 0xffffff, metal: 0, st: { land: 1 } },
    { id: 'hiway', voice: 'THE ROAD TRIP', name: 'HIGHWAY HIGH', cost: 7, color: 0xffd35e, sole: 0x2a2410, metal: 0, st: { roll: 2 } },   // slice 19: hi-top, road-trip yellow — pure road
    { id: 'court', voice: 'THE OLD COURT', name: 'COURT KING', cost: 9, color: 0xffffff, sole: 0xe8503a, metal: 0.1, st: { roll: 1, land: 2 } },  // slice 19: the basketball holdover — stable ankles
    { id: 'flats', voice: 'GOLD TOES', name: 'GOLD FLATS', cost: 12, color: 0xffd700, sole: 0x1a1200, metal: 0.85, st: { roll: 2, land: 2 } },
]

// The four slots, in shelf order. `free` is the born-wearing id — never
// sellable, never in `owned`, always equip-able.
export const SLOTS = [
    { key: 'deck', label: 'DECKS', items: GEAR, free: 'plain', wearWord: 'RIDING' },
    { key: 'helm', label: 'HELMS', items: HELMS, free: 'cap', wearWord: 'WORN' },
    { key: 'pad', label: 'PADS', items: PADS, free: 'none', wearWord: 'WORN' },
    { key: 'skate', label: 'SKATES', items: SKATES, free: 'socks', wearWord: 'WORN' },
]
export const slotOf = (id) => SLOTS.find((s) => s.items.some((g) => g.id === id)) || null
export const gearIn = (slotKey, id) => (SLOTS.find((s) => s.key === slotKey)?.items || []).find((g) => g.id === id) || null
export const gearOf = (id) => (slotOf(id)?.items || []).find((g) => g.id === id) || null
export const isKnown = (id) => gearOf(id) !== null

/** The shop a fresh device gets: an empty wallet, the plaza board, the cap and
 *  the socks. Carries its version so it passes the same strict codec every
 *  store must. */
export const freshShop = () => ({
    v: 3, wallet: 0, socks: true, deck: 'plain', buyback: false,
    owned: { deck: [], helm: [], pad: [], skate: [] },
    wear: { helm: 'cap', pad: 'none', skate: 'socks' },
})

/** Is this item on this shop card? Born-wearing gear owns it by right. */
export const owns = (shop, id) => {
    const slot = slotOf(id)
    if (!slot) return false
    if (id === slot.free) return true
    return !!(shop && shop.owned && Array.isArray(shop.owned[slot.key]) && shop.owned[slot.key].includes(id))
}

/** Every deck on the shelf? THE WALL law — the counter greets "The whole wall
 *  is yours" by it (slice 218: the buy-back badge and the wall part ways; the
 *  badge is the crown law, owns('game'), in validShop and buy below). */
export const allOwned = (shop) => GEAR.every((g) => owns(shop, g.id))

const okList = (arr, slot) => {
    if (!Array.isArray(arr)) return false
    const seen = new Set()
    for (const id of arr) {
        if (gearIn(slot.key, id) === null || id === slot.free || seen.has(id)) return false
        seen.add(id)
    }
    return true
}

/** The structural half of the codec, shared by the strict read and both
 *  migration doors: everything except the version stamp and the badge law.
 *  A store may be missing, never lying — every field present, honest and
 *  checked against its slot. */
function honestShape(o) {
    if (!o || typeof o !== 'object') return false
    if (!Number.isInteger(o.wallet) || o.wallet < 0 || o.wallet > WALLET_CAP) return false
    if (typeof o.socks !== 'boolean') return false
    if (!o.owned || typeof o.owned !== 'object') return false
    for (const slot of SLOTS) if (!okList(o.owned[slot.key], slot)) return false
    if (!isKnown(o.deck) || !owns(o, o.deck)) return false
    if (!o.wear || typeof o.wear !== 'object') return false
    if (!gearIn('helm', o.wear.helm) || !owns(o, o.wear.helm)) return false
    if (!gearIn('pad', o.wear.pad) || !owns(o, o.wear.pad)) return false
    if (!gearIn('skate', o.wear.skate) || !owns(o, o.wear.skate)) return false
    return true
}

/** Strict read of the CURRENT version: a store may be missing, never lying.
 *  Junk reads as null so the cabinet falls back to a fresh shop (every gc
 *  store earns its trust). The badge is the CROWN law — buyback === owns
 *  ('game') — derived, never stored truth: a v3 store whose badge lies is
 *  junk here (tamper = reset, and the game itself can never write one). An
 *  older honest v2/v1 is junk *here* — migrateShop / loadShop are the door
 *  it actually walks through. */
export function validShop(o) {
    if (!o || typeof o !== 'object' || o.v !== 3) return false
    if (!honestShape(o)) return false
    if (typeof o.buyback !== 'boolean' || o.buyback !== owns(o, 'game')) return false
    return true
}

/** Honest older stores still speak to us — slice 17's v1→v2 precedent, one
 *  rung further out (#7970). A v2 finale grandfathers through here: wallet,
 *  shelf and wear carry over whole, and the badge is RE-DERIVED by the crown
 *  law, so any era's saved finale (6-deck or 9-deck, badge true) lands v3
 *  with the badge it earned — a saved finale never breaks. A lying or
 *  missing badge is healed, never refused; structural junk (bad wallet,
 *  ghost deck, unowned wear) still returns null, the same trust bar one
 *  version back. The v1 door keeps its structural checks but drops the old
 *  buyback-consistency demand: the badge is derived from what's owned. */
export function migrateShop(o) {
    if (!o || typeof o !== 'object') return null
    if (o.v === 2) {
        if (!honestShape(o)) return null
        return {
            v: 3, wallet: o.wallet, socks: o.socks, deck: o.deck,
            buyback: owns(o, 'game'),
            owned: { deck: [...o.owned.deck], helm: [...o.owned.helm], pad: [...o.owned.pad], skate: [...o.owned.skate] },
            wear: { helm: o.wear.helm, pad: o.wear.pad, skate: o.wear.skate },
        }
    }
    if (o.v === 1) {
        if (!Number.isInteger(o.wallet) || o.wallet < 0 || o.wallet > WALLET_CAP) return null
        if (!Array.isArray(o.owned)) return null
        const seen = new Set()
        for (const id of o.owned) {
            if (gearIn('deck', id) === null || id === 'plain' || seen.has(id)) return null
            seen.add(id)
        }
        if (!gearIn('deck', o.deck) || (o.deck !== 'plain' && !seen.has(o.deck))) return null
        return {
            v: 3, wallet: o.wallet, socks: true, deck: o.deck,
            buyback: owns({ owned: { deck: o.owned } }, 'game'),
            owned: { deck: [...o.owned], helm: [], pad: [], skate: [] },
            wear: { helm: 'cap', pad: 'none', skate: 'socks' },
        }
    }
    return null
}

/** The load door: parse what's in storage, keep v3, migrate honest v2 and
 *  v1, and answer null for anything that lies. */
export function loadShop(raw) {
    if (typeof raw !== 'string') return null
    let o
    try { o = JSON.parse(raw) } catch { return null }
    if (validShop(o)) return o
    return migrateShop(o)
}

export const packShop = (s) => JSON.stringify({
    v: 3, wallet: s.wallet, socks: s.socks, deck: s.deck, buyback: s.buyback,
    owned: { deck: s.owned.deck, helm: s.owned.helm, pad: s.owned.pad, skate: s.owned.skate },
    wear: { helm: s.wear.helm, pad: s.wear.pad, skate: s.wear.skate },
})

/** Bank the gems this run grabbed — once, at the end, whole. A wallet at the
 *  cap takes nothing; `added` is what actually landed, so the card can say
 *  the true number (read = commit, #3233). */
export function bankGems(shop, n) {
    const got = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
    const added = Math.min(got, WALLET_CAP - shop.wallet)
    if (added <= 0) return { shop, added: 0 }
    return { shop: { ...shop, wallet: shop.wallet + added }, added }
}

/** #3941 slice 190 — THE WALLET TELLS: what the cap ATE. The honest
 *  difference between what the run asked to bank and what actually landed
 *  (the README's standing gap 2: truncation at 999 was silent — a capped
 *  gift was lost, not banked, and the card never said so). The law never
 *  guesses: junk on either side answers 0, whole gems only, and a loss is
 *  never negative (landed ≥ asked means the cap ate nothing). Note the
 *  economy's own truth: a loss > 0 happens exactly when the till ended AT
 *  the cap (added = min(got, CAP − wallet) fills it), so the card's
 *  "SHOP FULL" wording is true by construction, not decoration. */
export function capLoss(asked, added) {
    if (!Number.isFinite(asked) || !Number.isFinite(added)) return 0
    const a = Math.max(0, Math.floor(asked))
    const d = Math.max(0, Math.floor(added))
    return Math.max(0, a - d)
}

/** The genesis gag, made liquid: cash in the socks you were born in. Once
 *  per skater, forever — the money is seed money, and until the first pair
 *  of skates the plaza sees bare feet. A wallet too full to hold the price
 *  says no, so `added` never lies about what the till handed over.
 *  #3941 slice 191 — THE SOCKS TELL: when the cap eats part of the price,
 *  the sale says so. `lost` rides the SAME pure capLoss law slice 190 gave
 *  the bank line (added + lost === SOCKS_PRICE by construction, and a loss
 *  > 0 happens exactly when the till ended AT the cap — the card's "TILL
 *  FULL" is true by construction, not decoration). The economy's shape is
 *  untouched: the sale still happens at one gem of room; the truncation
 *  finally gets a voice. */
export function sellSocks(shop) {
    if (!shop.socks) return null
    const added = Math.min(SOCKS_PRICE, WALLET_CAP - shop.wallet)
    if (added <= 0) return null
    return { shop: { ...shop, wallet: shop.wallet + added, socks: false }, added, lost: capLoss(SOCKS_PRICE, added) }
}

export const canBuy = (shop, id) => {
    const g = gearOf(id)
    return !!g && g.cost > 0 && !owns(shop, id) && shop.wallet >= g.cost
}

/** Buy and wear it — the classic shop joy is leaving the store dressed. The
 *  purchase auto-equips its own slot (and only its slot); the buy-back badge
 *  is the crown law: it flips on the tick THE GAME lands and stays earned on
 *  the rungs past it (slice 218 — the badge means THE GAME, not the wall). */
export function buy(shop, id) {
    if (!canBuy(shop, id)) return null
    const slot = slotOf(id)
    const g = gearOf(id)
    const next = {
        ...shop,
        wallet: shop.wallet - g.cost,
        owned: { ...shop.owned, [slot.key]: [...shop.owned[slot.key], id] },
    }
    if (slot.key === 'deck') next.deck = id
    else next.wear = { ...shop.wear, [slot.key]: id }
    next.buyback = owns(next, 'game')
    return next
}

/** Switch gear — only off the shelf you actually own; the deck slot rides on
 *  the slice-16 `deck` field so drivers keep reading it. */
export function equip(shop, id) {
    if (!owns(shop, id)) return null
    const slot = slotOf(id)
    if (slot.key === 'deck') return { ...shop, deck: id }
    return { ...shop, wear: { ...shop.wear, [slot.key]: id } }
}

/** The paintjob the rider wears right now; junk falls back to the plaza. */
export const styleOf = (shop) => gearOf(shop && shop.deck) || GEAR[0]

/** What the rig wears besides the board — resolved once per paint call. With
 *  the socks sold and still wearing them, the feet read barefoot: `barefoot`
 *  is the art's switch, derived here so the rule lives in one place. */
export const wornSet = (shop) => ({
    helm: gearIn('helm', shop?.wear?.helm) || HELMS[0],
    pad: gearIn('pad', shop?.wear?.pad) || PADS[0],
    skate: gearIn('skate', shop?.wear?.skate) || SKATES[0],
    barefoot: shop ? !shop.socks && shop.wear.skate === 'socks' : false,
})

/** The fitout law (#4121 item 6): helm, pads AND skates all above the free
 *  tier — what it takes to "look the part". Derived, never stored: it reads
 *  what the skater actually wears, so dropping back to the cap or the bare
 *  basics undresses. The sock feet cost nothing, so barefoot never qualifies. */
export const fullyDressed = (shop) => ['helm', 'pad', 'skate'].every((k) => {
    const g = gearIn(k, shop?.wear?.[k])
    return !!g && g.cost > 0
})
/** The wink units the worn kit earns (#3941 slice 20, branded by slice 22).
 *  Slice 20 paid one unit per rung — flat; slice 22 put the units on the
 *  LABEL: every row spends exactly its rung worth of units across stats
 *  (`st`, below), each brand with its own personality — CANARY is pure pop,
 *  HIGHWAY is pure road, ALLEY is the speed board. The economy never
 *  inflates: brands redistribute, never add (grindcheck pins sum(st) ==
 *  rung for every paid row, and no paid row is strictly dominated by a
 *  cheaper row in its slot). The born-wearing freebie sits at rung 0 with
 *  no vector: what you were born wearing winks nothing. Junk stores ride
 *  barefoot. Save stays the helmet law (slice 20): any paid helm banks one
 *  save per run — protection, not personality. The sim multiplies these
 *  units by its own RIG_* numbers — the counter and the physics never share
 *  more than four integers. */
const STAT_KEYS = ['pop', 'roll', 'land']
const addSt = (acc, g) => {
    if (g && g.st) for (const k of STAT_KEYS) acc[k] += g.st[k] || 0
    return acc
}
export function rigOf(shop) {
    if (!validShop(shop)) return { pop: 0, roll: 0, save: 0, land: 0 }
    const worn = addSt(addSt(addSt({
        pop: 0, roll: 0, land: 0,
        save: gearIn('helm', shop.wear.helm)?.cost > 0 ? 1 : 0,
    }, gearOf(shop.deck)), gearIn('skate', shop.wear.skate)), gearIn('pad', shop.wear.pad))
    return worn
}
