// GRIND CITY — the shop keeper (#3941 slice 18). THPS1's pro-shop clerk, in
// plaza idiom: a face behind the counter who greets by context, reacts to every
// transaction, and has something to say when nothing's happening. Pure module:
// no timers, no DOM, no audio — the cabinet reads these lines and paints them;
// the sim never hears about any of this (presentation-by-construction stays
// frozen, RUN_V 7). Lines are session-only — speech is not property, so no
// store version moves for a joke.

import { GEAR, SLOTS, SOCKS_PRICE, allOwned, wornSet } from './shop.js'

export const KEEPER_MOODS = ['hello', 'happy', 'no', 'wow', 'idle']

// The crown price is the game's own punchline — the rich-greeting threshold is
// the buy-back cost, read from the shelf rather than duplicated.
const GAME_COST = (GEAR.find((g) => g.id === 'game') || { cost: 40 }).cost

const ownedCount = (shop) => SLOTS.reduce((n, s) => n + ((shop?.owned?.[s.key]) || []).length, 0)

/** The greeting, by context. PRECEDENCE IS A RULE, pinned by grindcheck:
 *  buyback > barefoot > rich > new > regular. (The socks row learned this the
 *  hard way in slice 17 — a UI decision chain that checks late checks never.) */
export function keeperGreet(shop, visit) {
    if (allOwned(shop)) return { id: 'greet-buyback', mood: 'wow', text: 'The whole wall is yours. Thanks for keeping the plaza alive.' }
    if (wornSet(shop).barefoot) return { id: 'greet-barefoot', mood: 'no', text: 'No shoes, no skating in here. Those socks were worth two gems.' }
    if ((shop?.wallet || 0) >= GAME_COST) return { id: 'greet-rich', mood: 'happy', text: 'Enough gems for the whole wall. You know what that does, right?' }
    if (ownedCount(shop) === 0 && shop?.socks) return { id: 'greet-new', mood: 'hello', text: 'First time at the counter? Gems off the line buy the gear.' }
    return { id: visit > 1 ? 'greet-back' : 'greet-hi', mood: 'hello', text: visit > 1 ? 'Back again? The shelf remembered you.' : 'Welcome to the shop at the end of the line.' }
}

const TOP_RUNGS = { halo: 1, fullkit: 1, flats: 1 } // slot crowns (deck's crown is the buy-back flip)

/** A purchase spoke. `flip` = the buy-back badge landed with this very buy,
 *  which outranks every other reaction — the joke is the loudest thing in
 *  the store. Top rungs get their own line; everything else speaks by slot. */
export function keeperBuy(id, flip) {
    if (flip) return { id: 'buy-flip', mood: 'wow', text: 'You bought back the GAME. The plaza salutes you.' }
    if (TOP_RUNGS[id]) return { id: `buy-top-${id}`, mood: 'wow', text: `${(GEAR.concat(SLOTS.flatMap((s) => s.items)).find((g) => g.id === id) || {}).name || id} — top of its shelf. Respect.` }
    const slot = SLOTS.find((s) => s.items.some((g) => g.id === id))
    const bySlot = {
        deck: 'That graphic will turn heads at the hub stairs.',
        helm: 'Helmet on — head built for the highlight reel.',
        pad: 'Padding in the crash zones. Smart AND loud.',
        skate: 'New shoes, first push is a gift. Make it a big one.',
    }
    return { id: `buy-${slot ? slot.key : 'gear'}`, mood: 'happy', text: bySlot[slot ? slot.key : 'deck'] || 'Off the shelf, onto the skater.' }
}

/** Try-on of something already owned. Putting the born-wearing basics back on
 *  gets its own wink — the keeper has seen this before. */
export function keeperEquip(id) {
    const slot = SLOTS.find((s) => s.items.some((g) => g.id === id))
    if (slot && id === slot.free) return { id: 'equip-back', mood: 'idle', text: 'Back to the basics. They never let you down.' }
    if (slot && slot.key === 'deck') return { id: 'equip-deck', mood: 'happy', text: 'Different plank, same legs.' }
    return { id: 'equip-wear', mood: 'happy', text: 'Out of the box, onto the skater.' }
}

/** The socks sold — the till's oldest joke, told with the money on the counter. */
export const keeperSell = () => ({ id: 'sell-socks', mood: 'happy', text: `${SOCKS_PRICE} gems for the socks you slept in. Best deal of the century.` })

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
    'greet-buyback', 'greet-barefoot', 'greet-rich', 'greet-new', 'greet-back', 'greet-hi',
    'buy-flip', 'buy-top-halo', 'buy-top-fullkit', 'buy-top-flats',
    'buy-deck', 'buy-helm', 'buy-pad', 'buy-skate',
    'equip-back', 'equip-deck', 'equip-wear', 'sell-socks',
    'refuse-socks', 'refuse-short',
    ...CHATTER.map((c) => c.id),
]
