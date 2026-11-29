// GRIND CITY — the skate shop (#3941 slice 16, #4080's "come back for it" gap).
// THPS2's meta, ours: the gems you grab outlive the run. A strict, tiny store
// (grindcity.shop.v1) holds a gem wallet, the decks you own and the one you
// ride; the cabinet owns the timers and the paint, the sim never hears about
// any of this (presentation-by-construction — RUN_V stays 7).
// The homage is the point: own every deck and you have bought back the game.

export const SHOP_KEY = 'grindcity.shop.v1'
export const WALLET_CAP = 999

// Six paintjobs, costs strictly up. `plain` is the board the plaza shipped
// with — free, always owned, never asked for. The paid tiers climb the
// game's own trick vocabulary (Crooked/Feeble are the lip grabs, Mega the
// air, Midnight the top rung) and the crown price is the buy-back gag.
// Colors are the art's own language: deck underside + grip tape + wheels,
// `metal`/`glow` nudge the material so gold reads gold and midnight hums.
export const GEAR = [
    { id: 'plain', name: 'PLAIN PLAZA', cost: 0, deck: 0x18b9a5, tape: 0x22242c, wheels: 0xf7d948, metal: 0, glow: 0 },
    { id: 'neon', name: 'NEON LINE', cost: 6, deck: 0x7dffb0, tape: 0x102018, wheels: 0x36e0ff, metal: 0, glow: 0x0d2f22 },
    { id: 'canary', name: 'CROOKED CANARY', cost: 10, deck: 0xffd35e, tape: 0x2a2410, wheels: 0xffffff, metal: 0.1, glow: 0 },
    { id: 'feeble', name: 'FEEBLE GOLD', cost: 18, deck: 0xf2c14e, tape: 0x302308, wheels: 0xffe9a8, metal: 0.75, glow: 0x1c1200 },
    { id: 'midnight', name: 'MEGA MIDNIGHT', cost: 26, deck: 0x232a4d, tape: 0x0b0e1c, wheels: 0x8f6bff, metal: 0.2, glow: 0x141c44 },
    { id: 'game', name: 'THE GAME', cost: 40, deck: 0xffd700, tape: 0x1a1200, wheels: 0xff5ea8, metal: 0.9, glow: 0x3a2a00 },
]

export const gearOf = (id) => GEAR.find((g) => g.id === id) || null
export const isKnown = (id) => gearOf(id) !== null

/** The shop a fresh device gets: an empty wallet and the plaza's own board.
 *  Carries its version so it passes the same strict codec every store must. */
export const freshShop = () => ({ v: 1, wallet: 0, owned: [], deck: 'plain', buyback: false })

/** Is this deck on this shop card? `plain` is owned by right of birth. */
export const owns = (shop, id) => id === 'plain' || !!(shop && Array.isArray(shop.owned) && shop.owned.includes(id))

/** Every paid deck on the shelf? The badge may only mean this. */
export const allOwned = (shop) => GEAR.every((g) => owns(shop, g.id))

/** Strict read: a store may be missing, never lying. Junk reads as null so
 *  the cabinet falls back to a fresh shop (every gc store earns its trust). */
export function validShop(o) {
    if (!o || typeof o !== 'object' || o.v !== 1) return false
    if (!Number.isInteger(o.wallet) || o.wallet < 0 || o.wallet > WALLET_CAP) return false
    if (!Array.isArray(o.owned)) return false
    const seen = new Set()
    for (const id of o.owned) {
        if (!isKnown(id) || id === 'plain' || seen.has(id)) return false
        seen.add(id)
    }
    if (!isKnown(o.deck) || !owns(o, o.deck)) return false
    if (typeof o.buyback !== 'boolean' || o.buyback !== allOwned(o)) return false
    return true
}

export const packShop = (s) => JSON.stringify({ v: 1, wallet: s.wallet, owned: s.owned, deck: s.deck, buyback: s.buyback })

/** Bank the gems this run grabbed — once, at the end, whole. A wallet at the
 *  cap takes nothing; `added` is what actually landed, so the card can say
 *  the true number (read = commit, #3233). */
export function bankGems(shop, n) {
    const got = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
    const added = Math.min(got, WALLET_CAP - shop.wallet)
    if (added <= 0) return { shop, added: 0 }
    return { shop: { ...shop, wallet: shop.wallet + added }, added }
}

export const canBuy = (shop, id) => {
    const g = gearOf(id)
    return !!g && g.cost > 0 && !owns(shop, id) && shop.wallet >= g.cost
}

/** Buy and ride it — the classic shop joy is wearing it out the door. The
 *  buy-back badge flips exactly here: the tick the last deck is paid for. */
export function buy(shop, id) {
    if (!canBuy(shop, id)) return null
    const g = gearOf(id)
    const next = { ...shop, wallet: shop.wallet - g.cost, owned: [...shop.owned, id], deck: id }
    next.buyback = allOwned(next)
    return next
}

/** Switch paint — only off the shelf you actually own. */
export function equip(shop, id) {
    return owns(shop, id) ? { ...shop, deck: id } : null
}

/** The paintjob the rider wears right now; junk falls back to the plaza. */
export const styleOf = (shop) => gearOf(shop && shop.deck) || GEAR[0]
