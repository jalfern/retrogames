// GRIND CITY — the shop keeper (#3941 slice 18). THPS1's pro-shop clerk, in
// plaza idiom: a face behind the counter who greets by context, reacts to every
// transaction, and has something to say when nothing's happening. Pure module:
// no timers, no DOM, no audio — the cabinet reads these lines and paints them;
// the sim never hears about any of this (presentation-by-construction stays
// frozen, RUN_V 7). Lines are session-only — speech is not property, so no
// store version moves for a joke.

import { GEAR, SLOTS, SOCKS_PRICE, allOwned, fullyDressed, wornSet } from './shop.js'

export const KEEPER_MOODS = ['hello', 'happy', 'no', 'wow', 'idle']

// The crown price is the game's own punchline — the rich-greeting threshold is
// the buy-back cost, read from the shelf rather than duplicated.
const GAME_COST = (GEAR.find((g) => g.id === 'game') || { cost: 40 }).cost

const ownedCount = (shop) => SLOTS.reduce((n, s) => n + ((shop?.owned?.[s.key]) || []).length, 0)

/** #4121 item 6 — the fitout read. A skater in paid helm, pads AND shoes
 *  LOOKS the part, and the counter says so: at the door (below) and the tick
 *  the fitout completes (keeperBuy). Mood wow, but it still loses to the
 *  buy-back flip — the joke stays the loudest thing in the store. */
export function keeperCombo(shop) {
    if (!fullyDressed(shop)) return null
    return { id: 'greet-fitout', mood: 'wow', text: 'Helm, pads and real shoes — you look the part today.' }
}

/** The greeting, by context. PRECEDENCE IS A RULE, pinned by grindcheck:
 *  buyback > barefoot > fitout > rich > new > regular. (The socks row learned this the
 *  hard way in slice 17 — a UI decision chain that checks late checks never.)
 *  Fitout sits under barefoot by construction (sock feet are the free tier, so a
 *  barefoot skater never qualifies) and over the wallet: reading what someone WEARS
 *  beats reading what they carry (#4121 item 6). */
export function keeperGreet(shop, visit) {
    if (allOwned(shop)) return { id: 'greet-buyback', mood: 'wow', text: 'The whole wall is yours. Thanks for keeping the plaza alive.' }
    if (wornSet(shop).barefoot) return { id: 'greet-barefoot', mood: 'no', text: 'No shoes, no skating in here. Those socks were worth two gems.' }
    const dressed = keeperCombo(shop)
    if (dressed) return dressed
    if ((shop?.wallet || 0) >= GAME_COST) return { id: 'greet-rich', mood: 'happy', text: 'Enough gems for the whole wall. You know what that does, right?' }
    if (ownedCount(shop) === 0 && shop?.socks) return { id: 'greet-new', mood: 'hello', text: 'First time at the counter? Gems off the line buy the gear.' }
    return { id: visit > 1 ? 'greet-back' : 'greet-hi', mood: 'hello', text: visit > 1 ? 'Back again? The shelf remembered you.' : 'Welcome to the shop at the end of the line.' }
}

const TOP_RUNGS = { halo: 1, fullkit: 1, flats: 1 } // slot crowns (deck's crown is the buy-back flip)

// #4121 item 3 — the two hero decks speak for themselves. These are the decks
// the poster is printed on: NEON glows after dark, MEGA MIDNIGHT is the rung
// right under THE GAME. Named lines, mood happy — the wow tier stays the
// crowns' alone, and every other deck keeps the by-slot voice.
const HERO_DECKS = {
    neon: 'NEON LINE glows after dark — the night shift is yours.',
    midnight: 'MEGA MIDNIGHT — the plaza goes quiet for that plank.',
}

// #4126 — the deep shelf finds its voice. Slice 19 raised nine new rungs that
// borrowed the plain slot line; every brand now speaks for itself. Same laws as
// the hero decks: mood happy (the wow tier stays the crowns'), the line quotes
// the catalog name, 64-char bubble budget, id `buy-brand-<id>`. The crown-pin
// law is untouched — buy-top-* remains halo/fullkit/flats only.
const BRANDS = {
    maple: 'MAPLE DISTRICT — raw wood, honest grip.',
    panda: 'PANDA PAL — black, white and street red.',
    violet: 'VIOLET ALLEY — hums between gold and midnight.',
    swim: 'SWIM CAP — the pool deck taught you speed.',
    bucket: 'BUCKET HELM — hardware-store armour, DIY soul.',
    shell: 'SHELL SHINS — half the armour, all the style.',
    crash: 'CRASH TEST — walk away from every stair set.',
    hiway: 'HIGHWAY HIGH — hi-tops built for the road trip.',
    court: 'COURT KING — basketball retired, skating hired.',
}

/** A purchase spoke. `flip` = the buy-back badge landed with this very buy,
 *  which outranks every other reaction — the joke is the loudest thing in
 *  the store. `fit` = this buy COMPLETED the fitout (helm+pads+skates all
 *  paid, #4121 item 6) — the rarest beat under the flip, above even the
 *  crowns. Top rungs get their own awe; the hero decks and the deep-shelf
 *  brands (#4126) speak for themselves; everything else speaks by slot. */
export function keeperBuy(id, flip, fit) {
    if (flip) return { id: 'buy-flip', mood: 'wow', text: 'You bought back the GAME. The plaza salutes you.' }
    if (fit) return { id: 'buy-fitout', mood: 'wow', text: 'And that is the full fitout. Helm, pads, shoes — go wreck it.' }
    if (TOP_RUNGS[id]) return { id: `buy-top-${id}`, mood: 'wow', text: `${(GEAR.concat(SLOTS.flatMap((s) => s.items)).find((g) => g.id === id) || {}).name || id} — top of its shelf. Respect.` }
    if (HERO_DECKS[id]) return { id: `buy-hero-${id}`, mood: 'happy', text: HERO_DECKS[id] }
    if (BRANDS[id]) return { id: `buy-brand-${id}`, mood: 'happy', text: BRANDS[id] }
    const slot = SLOTS.find((s) => s.items.some((g) => g.id === id))
    const bySlot = {
        deck: 'That graphic will turn heads at the hub stairs.',
        helm: 'Helmet on — head built for the highlight reel.',
        pad: 'Padding in the crash zones. Smart AND loud.',
        skate: 'New shoes, first push is a gift. Make it a big one.',
    }
    return { id: `buy-${slot ? slot.key : 'gear'}`, mood: 'happy', text: bySlot[slot ? slot.key : 'deck'] || 'Off the shelf, onto the skater.' }
}

// #4173 — the deep shelf finds its voice a second time: the original's clerk
// reacts to the TRY-ON too, not just the till. Every branded row (the two hero
// decks and the nine deep-shelf brands) greets a re-wear by name — "back
// again" variants of the purchase lines, same laws: mood happy, the catalog
// name quoted, 64-char bubble budget, id mirrors the buy tier (`equip-hero-*`
// / `equip-brand-*`). Precedence under the basics-wink, over the slot lines:
// the born-wearing wink stays the rarest beat, and the crowns and unbranded
// rows keep speaking by slot (their awe is the crown's, not the clerk's).
const HERO_TRYONS = {
    neon: 'NEON LINE back underfoot — the night shift knows you.',
    midnight: 'MEGA MIDNIGHT again — the plaza goes quiet for you.',
}
const BRAND_TRYONS = {
    maple: 'MAPLE DISTRICT — honest wood, back for another season?',
    panda: 'PANDA PAL — the blank-and-red split rides again.',
    violet: 'VIOLET ALLEY — humming back onto your board.',
    swim: 'SWIM CAP back on — pool speed, plaza streets.',
    bucket: 'BUCKET HELM — DIY armour, fitted and ready.',
    shell: 'SHELL SHINS — half the armour, all the style, again.',
    crash: 'CRASH TEST — back out there to walk away again.',
    hiway: 'HIGHWAY HIGH — hi-tops back on the road.',
    court: 'COURT KING — re-signed, not retired.',
}

/** Try-on of something already owned. Putting the born-wearing basics back on
 *  gets its own wink — the keeper has seen this before. Since #4173 the
 *  branded rows answer the fitting-room mirror by name (see HERO_TRYONS /
 *  BRAND_TRYONS); everything else still speaks by slot. */
export function keeperEquip(id) {
    const slot = SLOTS.find((s) => s.items.some((g) => g.id === id))
    if (slot && id === slot.free) return { id: 'equip-back', mood: 'idle', text: 'Back to the basics. They never let you down.' }
    if (HERO_TRYONS[id]) return { id: `equip-hero-${id}`, mood: 'happy', text: HERO_TRYONS[id] }
    if (BRAND_TRYONS[id]) return { id: `equip-brand-${id}`, mood: 'happy', text: BRAND_TRYONS[id] }
    if (slot && slot.key === 'deck') return { id: 'equip-deck', mood: 'happy', text: 'Different plank, same legs.' }
    return { id: 'equip-wear', mood: 'happy', text: 'Out of the box, onto the skater.' }
}

/** The socks sold — the till's oldest joke, told with the money on the counter.
 *  #3941 slice 191 — THE SOCKS TELL: when the cap ate part of the price the
 *  keeper says so; the bubble never claims gems the till did not hand over.
 *  The truncated sale always lands exactly what was left of SOCKS_PRICE (the
 *  cap fills the till), so the honest line is short — and both sentences fit
 *  the 64-char bubble budget. Same id: one beat, two truthful shapes. */
export const keeperSell = (r = { added: SOCKS_PRICE, lost: 0 }) => r.lost > 0
    ? { id: 'sell-socks', mood: 'happy', text: `${r.added} gem${r.added > 1 ? 's' : ''} for the socks — the till was full, ${r.lost} ◆ lost.` }
    : { id: 'sell-socks', mood: 'happy', text: `${SOCKS_PRICE} gems for the socks you slept in. Best deal of the century.` }

/** The till says no — and says it honestly, with the true shortfall printed.
 *  Selling already-sold socks is its own refusal; a purchase is short cash. */
export function keeperRefuse(shop, id) {
    if (id === 'socks') return { id: 'refuse-socks', mood: 'no', text: 'Once those socks are sold, they are history.' }
    const g = GEAR.concat(SLOTS.flatMap((s) => s.items)).find((x) => x.id === id)
    const short = g ? Math.max(0, g.cost - (shop?.wallet || 0)) : 0
    return { id: 'refuse-short', mood: 'no', text: `Short by ${short} ◆. The line spits gems — go collect.` }
}

// Idle chatter, cycled by the cabinet's visit clock (the keeper talks when the
// customer shops). Every line stays inside the bubble budget (64 chars).
const CHATTER = [
    { id: 'chat-rails', text: 'Polished the rails this morning. Feeble-friendly.' },
    { id: 'chat-roof', text: 'Someone spelled a letter on the roof deck. Four down.' },
    { id: 'chat-sock', text: 'Best trade I ever made: socks for gems. Ask the kid.' },
    { id: 'chat-fountain', text: 'The fountain runs on gems. Do not drink the fountain.' },
    { id: 'chat-ghost', text: 'A skater with better lines came through yesterday.' },
]

/** The n-th idle beat of a visit — deterministic, cycles the pool. */
export function keeperChatter(n) {
    const c = CHATTER[Math.abs(Math.floor(n) || 0) % CHATTER.length]
    return { id: c.id, mood: 'idle', text: c.text }
}

export const KEEPER_LINES = [
    'greet-buyback', 'greet-barefoot', 'greet-fitout', 'greet-rich', 'greet-new', 'greet-back', 'greet-hi',
    'buy-flip', 'buy-fitout', 'buy-top-halo', 'buy-top-fullkit', 'buy-top-flats',
    'buy-hero-neon', 'buy-hero-midnight',
    ...Object.keys(BRANDS).map((id) => `buy-brand-${id}`),
    'buy-deck', 'buy-helm', 'buy-pad', 'buy-skate',
    'equip-back', 'equip-deck', 'equip-wear', 'sell-socks',
    ...Object.keys(HERO_TRYONS).map((id) => `equip-hero-${id}`),
    ...Object.keys(BRAND_TRYONS).map((id) => `equip-brand-${id}`),
    'refuse-socks', 'refuse-short',
    ...CHATTER.map((c) => c.id),
]
