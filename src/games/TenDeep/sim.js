// TEN-DEEP — the pure heart: state + discrete command -> new state + events.
// Zero Math.random (the only dice are dungeon.js's seeded mulberry, and only
// at floor generation). Every combat round is a ledger entry the harness
// recomputes independently: damage dealt == damage taken, always.
//
// The party of six walks a grid in first person. Commands are human cadence:
//   map:    fwd back left right use potion
//   combat: attack fire heal potion flee  (targets: target+ / target-)
// Each combat command resolves ONE full round (all survivors act in SPD
// order, heroes before monsters on a tie). Combat is chess with HP pools:
// focus fire, MP and potions are the resource puzzle — which is exactly what
// the slack rule re-grades with one fewer of every supply consumed.

import { genFloor, MOBS, FLOORS, SIZE, mulberry32 } from './dungeon.js'
import { BUILDINGS, SERVICES, rollRecruit, serviceHeroOk, TOWN, RIM_STREET, rimBlocked, rimDoorAt, makeRimFolk, rimFolkAt, rimFolkShares, RIM_FOLK_NAMES, RIM_FOLK_BARKS, RIM_FLAMES, RIM_WELL_FLAME, rimFlame, RIM_WIND, rimWind, RIM_WELL_HUM, rimWellNear, RIM_CUT, rimCut, RIM_TRAIL_N, rimTrail } from './town.js'
import { SPELLS, ALIGN_ORDER, compose, rollCandidates, canCast } from './people.js'
import { packNotices } from './view.js'

export { SIZE, BUILDINGS, SERVICES, TOWN, RIM_STREET, rimBlocked, rimDoorAt, makeRimFolk, rimFolkAt, rimFolkShares, RIM_FOLK_NAMES, RIM_FOLK_BARKS, RIM_FLAMES, RIM_WELL_FLAME, rimFlame, RIM_WIND, rimWind, RIM_WELL_HUM, rimWellNear, RIM_CUT, rimCut, RIM_TRAIL_N, rimTrail }
export { SPELLS, CLASSES, ALIGN_ORDER, canCast, classOkHero } from './people.js'
export const W = 256
export const H = 224
export const VIEWD = 6

export const CFG = {
    dmgFloor: 1,        // every honest swing lands at least this
    potionHeal: 26,
    springMp: 10,
    fleeCost: 6,        // monsters' parting shot when the party runs (normal fights)
    guardDiv: 2,        // a held shield halves what it eats (floor 1)
    wardAmt: 3,         // WARD: eyes peeled — the wardens' first round strikes blind
    xpBase: 100,        // next level at xpBase * lvl^2
    lvlHp: 8, lvlMp: 3, lvlAtk: 2, lvlDef: 1,
    // --- THE RIM (stage 2, #1127): gold prices and the wipe tax -----------
    goldPerXp: 4,       // every mob pays goldPerXp gold per XP it grants
    hireCost: 40,       // tavern: replace a fallen hero with a fresh roll
    createCost: 60,     // tavern bench: roll papers, choose alignment, accept
    mournCost: 200,     // temple: 200 × lvl — the dead return at 1 hp
    restoreCost: 400,   // temple: 400 × lvl — the dead return whole
    mendCost: 30,       // temple: fill one hero's HP
    refreshCost: 25,    // temple: fill one hero's MP
    trainCost: 100,     // grounds: 100 × next level, and the XP is spent
    potionCost: 25,     // alchemist: one crimson vial
    wipeTax: 2,         // a wipe costs half the purse (the dead-body tax)
}

export const purse = (st) => st.party.reduce((n, h) => n + h.gold, 0)

// #1275 — the mode-aware B button. The touch pad budget is arrows + A + B,
// so B carries the verb this mode actually misses on a phone: DRINK in the
// corridor (P was keyboard-only), LEAVE inside a town building (L was the
// only way out — a phone had none), DESCEND on the street, and in battle the
// company's fire — or GUARD when no living hero can work a letter. Pure, so
// tendeepcheck pins all five cases without a browser.
export const padB = (st, dmgId) => {
    if (st.mode === 'combat') return dmgId ? { label: SPELLS[dmgId].name, code: 'KeyF' } : { label: 'GUARD', code: 'KeyG' }
    if (st.mode === 'town') return st.town.b ? { label: 'LEAVE', code: 'KeyL' } : { label: 'DESCEND', code: 'KeyF' }
    return { label: 'DRINK', code: 'KeyP' }
}

// #11092 — the A face's mode verb, the A-side of #1275's law: the chip must
// carry what the A key actually performs, never the arcade default FIRE (which
// fires nothing here). Mirrors the Space handler's own branches in index.jsx
// exactly: battle → ATTACK; bench open → ACCEPT; building → OPEN on the
// creation bench, BUY elsewhere; street → ENTER at a door tile, USE off one
// (the resting verb); corridor → USE (stairs, spring, throne). Pure — one
// walk in, one label out, no step consumed — so tendeepcheck pins every case
// without a browser; the chip render is graded in tendeepplay.
export const padA = (st) => {
    if (st.mode === 'combat') return 'ATTACK'
    if (st.mode !== 'town') return 'USE'
    const t = st.town
    if (t.b) {
        if (t.b === 'T' && t.cand) return 'ACCEPT'
        return SERVICES[t.b]?.[t.svc]?.id === 'create' ? 'OPEN' : 'BUY'
    }
    return rimDoorAt(t.tx, t.ty) ? 'ENTER' : 'USE'
}

// the founding six — every one now a person on paper: race, class, alignment,
// affinity. The spellbook is whatever the class ladder has unlocked at their
// level; the preset company starts as the stage-1/2 roster grew it.
export const HEROES0 = [
    { name: 'THANREL', race: 'VASK',    cls: 'FECHT',     ali: 'OATH',   aff: 5, hp: 40, mp: 4,  atk: 9, def: 5, spd: 3, gold: 20 },
    { name: 'MIRABEL', race: 'ELPHAME', cls: 'MAGUS',     ali: 'WANDER', aff: 12, hp: 26, mp: 16, atk: 6, def: 2, spd: 6, gold: 20 },
    { name: 'OSRIC',   race: 'DURROW',  cls: 'FECHT',     ali: 'OATH',   aff: 3, hp: 36, mp: 3,  atk: 8, def: 6, spd: 5, gold: 20 },
    { name: 'GWENDA',  race: 'KNUM',    cls: 'CLERIC',     ali: 'OATH',   aff: 9, hp: 22, mp: 22, atk: 4, def: 3, spd: 8, gold: 20 },
    { name: 'BORAM',   race: 'VASK',    cls: 'FOOTPAD',   ali: 'RUIN',   aff: 4, hp: 33, mp: 6,  atk: 11, def: 2, spd: 4, gold: 20 },
    { name: 'ELARA',   race: 'HOB',     cls: 'CLERIC',     ali: 'WANDER', aff: 8, hp: 23, mp: 12, atk: 6, def: 1, spd: 9, gold: 20 },
]

const HX = [1, 0, -1, 0], HY = [0, 1, 0, -1]    // dir: 0=E 1=S 2=W 3=N

// the throne on the last deep: the King and his two wyrm wardens
const BOSS_GROUP = ['KING', 'WYRM', 'WYRM']

// opts.skipPots / skipSprings: ["floor,x,y", ...] tiles the harness can delete
// to grade the SLACK RULE — the campaign must still be winnable with one
// fewer of every supply the winning script actually consumed.
// the street state for a fresh (or re-entered) RIM: an empty hall, no bench,
// the hero standing at the west end of the walkable street (#1751).
export const freshTown = () => ({
    b: null, svc: 0, hero: 0, cand: null, ci: 0, ali: 0,
    tx: RIM_STREET.start.x, ty: RIM_STREET.start.lane, face: 1,
})

export function makeRun(opts = {}) {
    const st = {
        tick: 0, floor: 0, x: 1, y: 1, dir: 0,
        mode: 'town', end: null, potions: 1,
        strict: !!opts.strict,
        party: HEROES0.map(h => ({ ...h, lvl: 1, xp: 0, alive: true, fresh: false, maxHp: h.hp, maxMp: h.mp })),
        explored: new Set(),
        marks: [],
        skipPots: new Set(opts.skipPots || []),
        skipSprings: new Set(opts.skipSprings || []),
        // per-floor mutable state, filled by enterFloor
        pots: new Set(), springs: new Set(), ambushes: new Set(), traps: new Set(),
        // #12866 — piles = the floor-treasure tiles STILL GLITTERING (the step
        // that lands on one coins the purse; the set only ever shrinks)
        piles: new Set(),
        // #11050 — doorsLocked = the locks still standing (a locked door is
        // stone); keys = the key tiles STILL ON THE FLOOR (the satchel is
        // holdsKey — stepping on a key tile pockets it, walking into a lock
        // spends it); seenDoors = the torch's door record (walls never enter
        // explored, so the automap inks doors from here). All shrink / reset
        // per floor.
        doorsLocked: new Set(), keys: new Set(), holdsKey: false, seenDoors: new Set(),
        combat: null, target: 0, ward: 0,
        // THE RIM: street or building interior; wipe = bodies just carried home;
        // cand = the creation bench is open (six papers, chosen alignment).
        // tx/ty (#1751) = the hero's tile on the walkable street, face the
        // way they last walked — the RIM is a place you walk now.
        town: freshTown(),
        wipe: false,
        townSeed: opts.townSeed || 0x5EED,
        ledger: { dealt: 0, taken: 0, casts: 0, potionsUsed: 0, springsUsed: 0, trapHits: 0, doorsOpened: 0, keysFound: 0, potTiles: [], springTiles: [], goldIn: HEROES0.reduce((n, h) => n + h.gold, 0), goldSpent: 0, tx: [] },
        events: [],
    }
    markViewTown(st)
    return st
}

function markViewTown(st) {
    st.explored = new Set()
    st.map = null
}

export function enterDungeon(st) {
    st.mode = 'map'
    st.wipe = false
    st.town = freshTown()
    st.ward = 0
    enterFloor(st, 0)
}

// #11050 — bind a freshly generated map to its LIVE door set. The grid never
// changes: a locked door cell reads as stone, an opened door cell reads as
// floor. enterFloor and cloneState both ride this wrap, so a cloned run
// agrees with the original about which doors stand — and the solver's
// goal-seeded BFS (which walks raw grid stone) never sees a door at all.
function bindDoors(map, doorsLocked) {
    const rawWall = map.wall
    const doorTiles = map.doorCells.map(d => d.y * SIZE + d.x)
    map.wall = (x, y) => {
        const t = y * SIZE + x
        // a door cell is stone ONLY while its lock stands — once turned it is
        // floor, whatever the raw grid says (the grid is never mutated).
        if (doorTiles.includes(t)) return doorsLocked.has(t)
        return rawWall(x, y)
    }
}

function enterFloor(st, fi) {
    st.floor = fi
    st.x = 1; st.y = 1; st.dir = 0
    st.map = genFloor(fi)
    st.explored = new Set()
    st.pots = new Set(st.map.pots.filter(p => !st.skipPots.has(`${fi},${p.x},${p.y}`)).map(p => p.y * SIZE + p.x))
    st.springs = new Set(st.map.springs.filter(p => !st.skipSprings.has(`${fi},${p.x},${p.y}`)).map(p => p.y * SIZE + p.x))
    st.ambushes = new Set(st.map.ambushes.map(a => a.y * SIZE + a.x))
    // #11034 — live plates on this floor. A plate fires once under the rear of
    // the column and is disarmed (settleTile); the set only ever shrinks.
    st.traps = new Set(st.map.trapCells.map(t => t.y * SIZE + t.x))
    // #11050 — this floor's locks and its key. A locked door is stone: the
    // wall() wrap below is the only thing that ever lets a door cell be
    // walked, and only once the lock has turned. Keys live on open cells
    // (settleTile pockets them); the grid itself is never mutated.
    st.doorsLocked = new Set(st.map.doorCells.map(d => d.y * SIZE + d.x))
    st.keys = new Set(st.map.keyCells.map(k => k.y * SIZE + k.x))
    st.holdsKey = false
    st.seenDoors = new Set()
    // #12866 — this floor's piles: live treasure tiles, one coin each when the
    // column lands on them (settleTile); off the proven path like the plates.
    st.piles = new Set(st.map.pileCells.map(p => p.y * SIZE + p.x))
    bindDoors(st.map, st.doorsLocked)
    // #2321 — roaming packs: live tile per pack, keyed by spawn tile. An
    // entry exists only once a pack has left home; sprung packs freeze.
    st.packPos = {}
    st.combat = null
    markView(st)
}

export function cloneState(st) {
    const c = JSON.parse(JSON.stringify({ ...st, map: null, explored: [...st.explored], pots: [...st.pots], springs: [...st.springs], ambushes: [...st.ambushes], traps: [...st.traps], doorsLocked: [...st.doorsLocked], keys: [...st.keys], piles: [...st.piles], seenDoors: [...st.seenDoors], skipPots: [...st.skipPots], skipSprings: [...st.skipSprings], events: [] }))
    c.map = genFloor(st.floor)   // seeded — identical grid, and the wall() fn survives
    c.explored = new Set(st.explored)
    c.pots = new Set(st.pots)
    c.springs = new Set(st.springs)
    c.ambushes = new Set(st.ambushes)
    c.traps = new Set(st.traps)
    c.doorsLocked = new Set(st.doorsLocked)
    c.keys = new Set(st.keys)
    c.piles = new Set(st.piles)
    c.seenDoors = new Set(st.seenDoors)
    c.skipPots = new Set(st.skipPots)
    c.skipSprings = new Set(st.skipSprings)
    bindDoors(c.map, c.doorsLocked)   // #11050 — the clone's doors stand where the original's do
    return c
}

export const at = (st, dx, dy) => st.map.wall(st.x + dx, st.y + dy)

function markView(st) {
    for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            if (!st.map.wall(st.x + dx, st.y + dy)) st.explored.add((st.y + dy) * SIZE + (st.x + dx))
        }
    }
    // #11050 — a door is a WALL cell and never enters explored; the automap
    // inks it from this record instead. Same 5x5 torch blob as the rooms —
    // no line of sight was ever claimed, and none is invented here.
    for (const d of st.map.doorCells) {
        if (automapRing(d.x, d.y, st.x, st.y) <= 2) st.seenDoors.add(d.y * SIZE + d.x)
    }
    if (st.map.stairs && st.explored.has(st.map.stairs.y * SIZE + st.map.stairs.x) &&
        !st.marks.some(m => m.floor === st.floor && m.kind === 'stairs')) {
        st.marks.push({ floor: st.floor, kind: 'stairs', x: st.map.stairs.x, y: st.map.stairs.y })
    }
    if (st.map.throne && st.explored.has(st.map.throne.y * SIZE + st.map.throne.x) &&
        !st.marks.some(m => m.floor === st.floor && m.kind === 'throne')) {
        st.marks.push({ floor: st.floor, kind: 'throne', x: st.map.throne.x, y: st.map.throne.y })
    }
}

export const automapRing = (x, y, hx, hy) => Math.max(Math.abs(x - hx), Math.abs(y - hy))
export const automapShade = (ring) => (ring <= 2 ? '#3c466e' : '#20284a')

export const fireDmg = (h) => SPELLS.firebolt.power(h.lvl)
export const healPow = (h) => SPELLS.heal.power(h.lvl)
export const xpNext = (lvl) => CFG.xpBase * lvl * lvl

function gainXp(st, n) {
    for (const h of st.party) {
        if (!h.alive) continue
        h.xp += n
        while (h.xp >= xpNext(h.lvl)) {
            h.xp -= xpNext(h.lvl)
            h.lvl++
            h.maxHp += CFG.lvlHp; h.hp = Math.min(h.maxHp, h.hp + CFG.lvlHp)
            h.maxMp += CFG.lvlMp; h.mp = Math.min(h.maxMp, h.mp + CFG.lvlMp)
            h.atk += CFG.lvlAtk
            h.def += CFG.lvlDef
            st.events.push({ type: 'levelup', who: h.name, lvl: h.lvl })
        }
    }
}

function startCombat(st, group, boss) {
    st.combat = {
        boss: !!boss,
        mobs: group.map((k, i) => {
            const m = MOBS[k]
            return { id: i, key: k, name: m.name, art: m.art, hp: m.hp, maxHp: m.hp, atk: m.atk, def: m.def, spd: m.spd, xp: m.xp }
        }),
        round: 0,
    }
    st.target = 0
    st.mode = 'combat'
    st.events.push({ type: 'ambush', boss: !!boss, group: group.map(k => MOBS[k].name) })
}

function firstAliveEnemy(st) {
    for (const m of st.combat.mobs) if (m.hp > 0) return m
    return null
}

// One command = one full round. cmd: 'attack' | 'guard' | 'potion' |
// `cast <spellId>`. Only a hero whose CLASS LADDER has unlocked the letter
// and whose MP covers the cost may work it — spells are earned, not free with
// a full spirit. Spells ignore armour; a held shield (guard) halves what it
// eats; WARD blinds the monsters' eyes for three rounds.
function resolveRound(st, cmd) {
    const c = st.combat
    c.round++
    const dealt = [], taken = []
    const heros = st.party.filter(h => h.alive)
    const mobs = c.mobs.filter(m => m.hp > 0)
    const order = [...heros.map(h => ({ h, m: null, s: h.spd, hero: true })), ...mobs.map(m => ({ m, h: null, s: m.spd, hero: false }))]
        .sort((a, b) => b.s - a.s || (a.hero ? -1 : b.hero ? 1 : 0))
    const spellId = cmd.startsWith('cast ') ? cmd.slice(5) : null
    const guardOn = cmd === 'guard'
    // the working caster: richest MP among the living who actually know the letter
    const caster = spellId
        ? heros.filter(h => canCast(h, spellId)).sort((a, b) => b.mp - a.mp || b.name.localeCompare(a.name))[0]
        : null
    const spell = spellId && caster ? SPELLS[spellId] : null
    const potionHero = cmd === 'potion'
        ? [...heros].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp) || a.name.localeCompare(b.name))[0]
        : null
    const potionOk = cmd === 'potion' && st.potions > 0 && !!potionHero

    const tgt = () => {
        const t = c.mobs[st.target]
        if (t && t.hp > 0) return t
        return firstAliveEnemy(st)
    }

    for (const o of order) {
        if (st.mode !== 'combat') break
        if (o.m && o.m.hp <= 0) continue   // killed before its turn never strikes
        if (o.hero) {
            if (o.h === potionHero && potionOk) {
                st.potions--
                st.ledger.potionsUsed++
                const got = Math.min(CFG.potionHeal, o.h.maxHp - o.h.hp)
                o.h.hp += got
                dealt.push({ to: null, heal: got })
                st.events.push({ type: 'potion', who: o.h.name, got })
                continue
            }
            if (o.h === caster && spell) {
                o.h.mp -= spell.cost
                st.ledger.casts++
                if (spell.kind === 'damage') {
                    const t = tgt()
                    if (t) {
                        const d = Math.min(t.hp, spell.power(o.h.lvl))
                        t.hp -= d
                        dealt.push({ to: t.id, d })
                        st.events.push({ type: 'spell', who: o.h.name, spell: spellId, mob: t.id, d })
                        if (t.hp <= 0) mobDeath(st, t)
                    }
                } else if (spell.kind === 'healOne') {
                    const hurt = [...heros].filter(h => h.alive && h.hp < h.maxHp).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp) || a.name.localeCompare(b.name))[0]
                    if (hurt) {
                        const got = Math.min(spell.power(o.h.lvl), hurt.maxHp - hurt.hp)
                        hurt.hp += got
                        dealt.push({ to: null, heal: got })
                        st.events.push({ type: 'heal', who: o.h.name, on: hurt.name, got })
                    } else {
                        st.events.push({ type: 'spellDry', who: o.h.name, spell: spellId })
                    }
                } else if (spell.kind === 'healAll') {
                    let sum = 0
                    for (const h of heros) {
                        if (!h.alive || h.hp >= h.maxHp) continue
                        const got = Math.min(spell.power(o.h.lvl), h.maxHp - h.hp)
                        h.hp += got
                        sum += got
                        dealt.push({ to: null, heal: got })
                    }
                    st.events.push({ type: 'prayer', who: o.h.name, got: sum })
                } else if (spell.kind === 'ward') {
                    st.ward = CFG.wardAmt
                    st.events.push({ type: 'ward', who: o.h.name })
                } else if (spell.kind === 'subdue') {
                    const t = tgt()
                    if (t) {
                        if (t.hp > 1) dealt.push({ to: t.id, d: t.hp - 1, subdue: true })
                        st.events.push({ type: 'subdue', mob: t.id, name: t.name })
                        mobDeath(st, t)   // kneeling is dying by the ledger: XP paid, zero overkill
                    }
                }
                continue
            }
            const t = tgt()
            if (t) {
                const d = Math.min(t.hp, Math.max(CFG.dmgFloor, o.h.atk - t.def))
                t.hp -= d
                dealt.push({ to: t.id, d })
                if (t.hp <= 0) mobDeath(st, t)
            }
        } else {
            if (m_ended(st)) break
            const alive = st.party.filter(h => h.alive)
            if (!alive.length) break
            const prey = [...alive].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp) || a.name.localeCompare(b.name))[0]
            // overkill does not carry over: the ledger counts damage ACTUALLY
            // lost, so a kill cannot book more than the prey had to give
            let d = Math.min(prey.hp, Math.max(CFG.dmgFloor, o.m.atk - prey.def))
            if (st.ward > 0) d = Math.max(CFG.dmgFloor, Math.floor(d / 2))
            if (guardOn) d = Math.max(CFG.dmgFloor, Math.floor(d / CFG.guardDiv))
            prey.hp -= d
            taken.push({ from: o.m.id, to: prey.name, d })
            st.events.push({ type: 'hit', mob: o.m.id, who: prey.name, d })
            if (prey.hp <= 0) {
                prey.alive = false; prey.hp = 0
                st.events.push({ type: 'fall', who: prey.name })
            }
        }
    }

    const dSum = dealt.filter(e => e.d).reduce((n, e) => n + e.d, 0)
    const tSum = taken.reduce((n, e) => n + e.d, 0)
    st.ledger.dealt += dSum
    st.ledger.taken += tSum
    if (guardOn) st.events.push({ type: 'guard' })
    if (st.ward > 0) st.ward--
    st.events.push({ type: 'round', n: c.round, dealt: dealt.filter(e => e.d), taken, dSum, tSum })

    if (!c.mobs.some(m => m.hp > 0)) winCombat(st)
    else if (!st.party.some(h => h.alive)) carryHome(st)
}

// a wipe is not the end any more (stage 2): the bodies are carried back to
// THE RIM and the purse pays the dead-body tax. A strict run (the Node
// proof, the slack re-grade, the determinism pins) has no second life —
// the campaign must still win or die on its own supplies, exactly as in
// stage 1. Only the player gets the temple's bargain.
function carryHome(st) {
    st.ward = 0
    let lost = 0
    for (const h of st.party) {
        const take = Math.floor(h.gold / CFG.wipeTax)
        h.gold -= take
        lost += take
    }
    st.ledger.goldSpent += lost
    st.combat = null
    if (st.strict) { st.mode = 'over'; st.end = 'dead'; return }
    st.mode = 'town'
    st.wipe = true
    st.town = freshTown()
    markViewTown(st)
    st.events.push({ type: 'wipe', lost })
    // dead and broke at the gate: nobody left to call and nothing to pay with
    if (!st.party.some(h => h.alive) && purse(st) < CFG.hireCost) {
        st.mode = 'over'; st.end = 'dead'
    }
}

function m_ended(st) { return !st.combat || st.mode !== 'combat' }

function mobDeath(st, m) {
    m.hp = 0
    const gold = Math.max(1, Math.round(m.xp / CFG.goldPerXp))
    st.party[m.id % st.party.length].gold += gold
    st.ledger.goldIn += gold
    st.events.push({ type: 'slay', mob: m.id, name: m.name, xp: m.xp, gold })
    gainXp(st, m.xp)
}

function winCombat(st) {
    const boss = st.combat.boss
    st.events.push({ type: 'victory', boss })
    st.combat = null
    st.ward = 0
    if (boss) { st.mode = 'over'; st.end = 'win'; return }
    st.mode = 'map'
}

export const DX = HX
export const DY = HY

export function step(st, cmd) {
    st.tick++
    if (st.end) return
    if (st.mode === 'combat') {
        if (cmd === 'target+' || cmd === 'target-') {
            const n = st.combat.mobs.length
            let t = st.target
            for (let i = 1; i <= n; i++) {
                const cand = (t + (cmd === 'target+' ? i : n - i)) % n
                if (st.combat.mobs[cand].hp > 0) { t = cand; break }
            }
            st.target = t
            st.events.push({ type: 'target', to: t })
            return
        }
        if (cmd === 'flee') {
            if (st.combat.boss) { st.events.push({ type: 'noback' }); return }
            const rear = [...st.party].filter(h => h.alive).sort((a, b) => a.spd - b.spd)[0]
            if (rear) {
                const d = Math.min(rear.hp, CFG.fleeCost)
                rear.hp -= d
                st.ledger.taken += d
                st.events.push({ type: 'fleeHit', who: rear.name, d })
                if (rear.hp === 0) { rear.alive = false; st.events.push({ type: 'fall', who: rear.name }) }
            }
            st.events.push({ type: 'fled' })
            st.combat = null
            st.ward = 0
            st.mode = 'map'
            if (!st.party.some(h => h.alive)) carryHome(st)
            return
        }
        if (cmd === 'guard') { resolveRound(st, cmd); return }
        if (cmd.startsWith('cast ')) {
            const id = cmd.slice(5)
            const sp = SPELLS[id]
            if (!sp) { st.events.push({ type: 'nothing' }); return }
            if (sp.noBoss && st.combat.boss) { st.events.push({ type: 'noback', spell: id }); return }
            if (!st.party.some(h => canCast(h, id))) { st.events.push({ type: 'noLetter', spell: id }); return }
            resolveRound(st, cmd)
            return
        }
        resolveRound(st, cmd)
        return
    }
    if (st.mode === 'town') {
        townStep(st, cmd)
        return
    }
    if (st.mode !== 'map') return

    if (cmd === 'potion') {
        if (st.potions <= 0) { st.events.push({ type: 'empty' }); return }
        const hurt = st.party.filter(h => h.alive).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0]
        if (!hurt) return
        st.potions--
        st.ledger.potionsUsed++
        const got = Math.min(CFG.potionHeal, hurt.maxHp - hurt.hp)
        hurt.hp += got
        st.events.push({ type: 'potion', who: hurt.name, got })
        return
    }
    if (cmd === 'left' || cmd === 'right') {
        st.dir = (st.dir + (cmd === 'left' ? 3 : 1)) % 4
        markView(st)
        return
    }
    if (cmd === 'fwd' || cmd === 'back') {
        const s = cmd === 'fwd' ? 0 : 2
        const nx = st.x + HX[(st.dir + s) % 4], ny = st.y + HY[(st.dir + s) % 4]
        const dt = ny * SIZE + nx
        // #11050 — THE KEYHOLE. Walking into a locked door while CARRYING a
        // key (pocketed from a floor key tile in settleTile) turns the lock:
        // the door leaves doorsLocked forever (one shot — the next step walks
        // through the now-floor cell), the key leaves the satchel, and both
        // are booked. Without a key the door refuses and the step is spent.
        // The door never moves the column. Keys are floor-local: a key left
        // unspent at the bottom of the stairs is left behind.
        if (st.doorsLocked.has(dt)) {
            if (st.holdsKey) {
                st.holdsKey = false
                st.doorsLocked.delete(dt)
                st.ledger.doorsOpened++
                st.events.push({ type: 'doorOpen', x: nx, y: ny })
            } else {
                st.events.push({ type: 'doorLocked', x: nx, y: ny })
            }
            return
        }
        if (!st.map.wall(nx, ny)) { st.x = nx; st.y = ny; markView(st); settleTile(st); patrolPacks(st) }
        else st.events.push({ type: 'bump' })
        return
    }
    if (cmd === 'use') {
        const t = st.y * SIZE + st.x
        if (st.map.stairs && st.map.stairs.x === st.x && st.map.stairs.y === st.y) {
            st.events.push({ type: 'descend', to: st.floor + 1 })
            enterFloor(st, st.floor + 1)
            return
        }
        if (st.springs.has(t)) {
            const full = st.party.every(h => !h.alive || h.mp >= h.maxMp)
            if (full) { st.events.push({ type: 'springFull' }); return }
            st.springs.delete(t)
            st.ledger.springsUsed++
            st.ledger.springTiles.push({ floor: st.floor, x: st.x, y: st.y })
            for (const h of st.party) if (h.alive) h.mp = Math.min(h.maxMp, h.mp + CFG.springMp)
            st.events.push({ type: 'spring' })
            return
        }
        const fx = st.x + HX[st.dir], fy = st.y + HY[st.dir]
        if (st.map.throne && st.map.throne.x === fx && st.map.throne.y === fy) {
            startCombat(st, BOSS_GROUP, true)
            return
        }
        st.events.push({ type: 'nothing' })
    }
}

// --------------------------------------------------------------- THE RIM ----
// Town commands: enter-<B> | leave | down | sel+/sel- (hero) | svc+/svc- |
// buy | wait. Money is conserved loudly: every purchase books into
// ledger.goldSpent and ledger.tx, so the harness can recompute the purse.
// With the creation bench open (tavern CREATE): roll | shift+/shift- | accept.
export const servicePrice = (st, svc) =>
    svc.id === 'mourn' || svc.id === 'restore'
        ? CFG[svc.priceKey] * st.party[st.town.hero].lvl
        : svc.id === 'train'
            ? CFG[svc.priceKey] * (st.party[st.town.hero].lvl + 1)
            : CFG[svc.priceKey]

// the bench charges its flat fee only when a paper is ACCEPTED; the roll and
// the alignment shift are free look-around (what you see is what you pay)
export const createPriceFor = () => CFG.createCost

export const isVacant = (st, i) => {
    const h = st.party[i]
    return !h.alive || !!h.fresh
}

export function currentService(st) {
    return st.town.b ? SERVICES[st.town.b][st.town.svc] : null
}

export function canBuy(st) {
    const t = st.town
    if (!t.b) return false
    const svc = SERVICES[t.b][t.svc]
    const h = st.party[t.hero]
    if (t.b === 'T' && t.cand) {
        return serviceHeroOk('create', h, isVacant(st, t.hero)) && purse(st) >= createPriceFor(st)
    }
    if (!serviceHeroOk(svc.id, h, isVacant(st, t.hero))) return false
    if (svc.id === 'train') return h.xp >= xpNext(h.lvl)
    return purse(st) >= servicePrice(st, svc)
}

function charge(st, price, h) {
    let left = price
    for (const p of st.party) {
        const take = Math.min(p.gold, left)
        p.gold -= take
        left -= take
        if (!left) break
    }
    st.ledger.goldSpent += price
    void h
}

function townStep(st, cmd) {
    const t = st.town
    if (cmd === 'wait') return
    // ---- walking the street (#1751) --------------------------------------
    // Arrows move the hero tile by tile on the two-lane RIM. The blocked()
    // law: a hedge, the well curb or the map edge refuses, the hero stays put
    // and the walk event says so — an unmoved frame is a refusal, not a bug.
    if (cmd === 'walk-left' || cmd === 'walk-right' || cmd === 'walk-far' || cmd === 'walk-near') {
        if (t.b) return // interiors have their own verbs; walk only on the street
        let nx = t.tx, ny = t.ty
        if (cmd === 'walk-left') nx = t.tx - 1
        else if (cmd === 'walk-right') nx = t.tx + 1
        else if (cmd === 'walk-far') ny = 1
        else ny = 0
        if (nx === t.tx && ny === t.ty) return
        if (rimBlocked(nx, ny)) { st.events.push({ type: 'walkBlocked', x: nx, y: ny }); return }
        t.tx = nx; t.ty = ny
        if (cmd === 'walk-left') t.face = -1
        if (cmd === 'walk-right') t.face = 1
        st.events.push({ type: 'walk', x: nx, y: ny })
        return
    }
    if (cmd === 'potion') {
        if (st.potions <= 0) { st.events.push({ type: 'empty' }); return }
        const hurt = st.party.filter(h => h.alive).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0]
        if (!hurt) { st.events.push({ type: 'empty' }); return }
        st.potions--
        st.ledger.potionsUsed++
        const got = Math.min(CFG.potionHeal, hurt.maxHp - hurt.hp)
        hurt.hp += got
        st.events.push({ type: 'potion', who: hurt.name, got })
        return
    }
    if (cmd === 'down') {
        if (t.b) { st.events.push({ type: 'townNo' }); return }
        if (!st.party.some(h => h.alive)) { st.events.push({ type: 'noBreathers' }); return }
        st.events.push({ type: 'descend', to: 0 })
        enterDungeon(st)
        return
    }
    if (cmd === 'leave') {
        if (!t.b) return
        const out = t.b
        t.b = null; t.svc = 0; t.cand = null; t.ci = 0; t.ali = 0
        // you step out onto your own threshold, not onto the map at large
        t.tx = RIM_STREET.doors[out] ?? RIM_STREET.start.x
        t.ty = 1
        // #1756: the leave-beat still has to paint the room it came from for
        // a few frames after b cleared — the event carries the key (events
        // are transient; stateHash never reads them).
        st.events.push({ type: 'townStreet', b: out })
        return
    }
    const ent = BUILDINGS.find(b => b.key === cmd.replace('enter-', ''))
    if (cmd.startsWith('enter-')) {
        if (!ent) { st.events.push({ type: 'townNo' }); return }
        // #1751: doors are where they are — walk to the threshold first. The
        // street law is strict by design: an enter from across the road would
        // make the walk (and every gate that proves it) a lie.
        if (rimDoorAt(t.tx, t.ty) !== ent.key) { st.events.push({ type: 'townNo', why: 'DOORAWAY' }); return }
        t.b = ent.key; t.svc = 0; t.cand = null; t.ci = 0; t.ali = 0
        st.events.push({ type: 'townEnter', b: ent.key, name: ent.name })
        return
    }
    if (!t.b) { st.events.push({ type: 'townNo' }); return }
    const list = SERVICES[t.b]

    // ---- the creation bench: six papers, free rerolls, alignment shift,
    // accept pays the flat fee. Race/class gates are printed on the paper —
    // FAIL stays FAIL no matter how much you want that MAGUS.
    if (t.b === 'T' && t.cand) {
        if (cmd === 'roll') {
            t.cand = rollCandidates(mulberry32(st.townSeed), st.party)
            st.townSeed = (st.townSeed + 104729) >>> 0
            t.ci = 0
            st.events.push({ type: 'townRoll', n: t.cand.length })
            return
        }
        if (cmd === 'shift+' || cmd === 'shift-') {
            t.ali = (t.ali + (cmd === 'shift+' ? 1 : ALIGN_ORDER.length - 1)) % ALIGN_ORDER.length
            st.events.push({ type: 'shift', ali: ALIGN_ORDER[t.ali] })
            return
        }
        if (cmd === 'sel+' || cmd === 'sel-') {
            t.ci = (t.ci + (cmd === 'sel+' ? 1 : t.cand.length - 1)) % t.cand.length
            return
        }
        if (cmd === 'accept') {
            const body = t.cand[t.ci]
            if (!body.pass) { st.events.push({ type: 'townNo', why: body.cls }); return }
            const price = createPriceFor()
            if (purse(st) < price) { st.events.push({ type: 'broke', price }); return }
            charge(st, price, st.party[t.hero])
            st.ledger.tx.push({ b: 'T', id: 'create', hero: t.hero, price })
            const hero = compose(body, ALIGN_ORDER[t.ali])
            Object.assign(st.party[t.hero], hero, { maxHp: hero.hp, maxMp: hero.mp, lvl: 1, xp: 0, alive: true, fresh: false, gold: st.party[t.hero].gold })
            t.cand = null; t.ci = 0; t.ali = 0; t.svc = 0
            st.events.push({ type: 'create', who: hero.name, cls: hero.cls, race: hero.race, ali: hero.ali, price,
                hp: hero.hp, mp: hero.mp, atk: hero.atk, def: hero.def, spd: hero.spd })
            if (st.wipe && !st.party.some(h2 => h2.alive) && purse(st) < CFG.hireCost) {
                st.mode = 'over'; st.end = 'dead'
            }
            return
        }
        if (cmd === 'svc+' || cmd === 'svc-') return   // the bench holds the room
        st.events.push({ type: 'townNo' })              // buy/down belong to the street, not the table
        return
    }

    if (cmd === 'svc+' || cmd === 'svc-') {
        t.svc = (t.svc + (cmd === 'svc+' ? 1 : list.length - 1)) % list.length
        return
    }
    if (cmd === 'sel+' || cmd === 'sel-') {
        t.hero = (t.hero + (cmd === 'sel+' ? 1 : st.party.length - 1)) % st.party.length
        return
    }
    if (cmd === 'open') {
        const svc = list[t.svc]
        if (svc.id !== 'create') { st.events.push({ type: 'townNo' }); return }
        if (!serviceHeroOk('create', st.party[t.hero], isVacant(st, t.hero))) { st.events.push({ type: 'townNo', why: 'create' }); return }
        if (purse(st) < createPriceFor()) { st.events.push({ type: 'broke', price: createPriceFor() }); return }
        t.cand = rollCandidates(mulberry32(st.townSeed), st.party)
        st.townSeed = (st.townSeed + 104729) >>> 0
        t.ci = 0
        st.events.push({ type: 'townOpenBench', n: t.cand.length })
        return
    }
    if (cmd !== 'buy') return
    const svc = list[t.svc]
    const h = st.party[t.hero]
    if (!serviceHeroOk(svc.id, h, isVacant(st, t.hero))) { st.events.push({ type: 'townNo', why: svc.id }); return }
    if (svc.id === 'train' && h.xp < xpNext(h.lvl)) { st.events.push({ type: 'townNo', why: 'xp' }); return }
    const price = servicePrice(st, svc)
    if (purse(st) < price) { st.events.push({ type: 'broke', price }); return }
    charge(st, price, h)
    st.ledger.tx.push({ b: t.b, id: svc.id, hero: t.hero, price })
    st.events.push({ type: 'townBuy', id: svc.id, who: h.name, price })
    switch (svc.id) {
        case 'post': {
            const rnd = mulberry32(st.townSeed + st.ledger.tx.length * 7919)
            st.townSeed = (st.townSeed + 104729) >>> 0
            const r = rollRecruit(rnd)
            Object.assign(h, r, { maxHp: r.hp, maxMp: r.mp, lvl: 1, xp: 0, alive: true, fresh: true, gold: h.gold })
            st.events.push({ type: 'hire', who: h.name, cls: h.cls, race: h.race, ali: h.ali,
                hp: r.hp, mp: r.mp, atk: r.atk, def: r.def, spd: r.spd })
            break
        }
        case 'mourn':
            h.alive = true; h.hp = 1
            st.events.push({ type: 'mourn', who: h.name })
            break
        case 'restore':
            h.alive = true; h.hp = h.maxHp; h.mp = h.maxMp
            st.events.push({ type: 'restore', who: h.name })
            break
        case 'mend':
            h.hp = h.maxHp
            break
        case 'refresh':
            h.mp = h.maxMp
            break
        case 'train': {
            h.xp -= xpNext(h.lvl)
            h.lvl++
            h.maxHp += CFG.lvlHp; h.hp = Math.min(h.maxHp, h.hp + CFG.lvlHp)
            h.maxMp += CFG.lvlMp; h.mp = Math.min(h.maxMp, h.mp + CFG.lvlMp)
            h.atk += CFG.lvlAtk
            h.def += CFG.lvlDef
            st.events.push({ type: 'levelup', who: h.name, lvl: h.lvl, trained: true })
            break
        }
        case 'potion':
            st.potions++
            st.events.push({ type: 'buyPotion', potions: st.potions })
            break
        default:
            break
    }
    // broke and fallen: no service can lift this company — that is the run's end
    if (st.wipe && !st.party.some(h2 => h2.alive) && purse(st) < CFG.hireCost) {
        st.mode = 'over'; st.end = 'dead'
    }
}

function settleTile(st) {
    const t = st.y * SIZE + st.x
    if (st.map.throne && st.map.throne.y === st.y && st.map.throne.x === st.x) {
        startCombat(st, BOSS_GROUP, true)
        return
    }
    if (st.pots.has(t)) {
        st.pots.delete(t)
        st.potions++
        st.ledger.potTiles.push({ floor: st.floor, x: st.x, y: st.y })
        st.events.push({ type: 'pickup', potions: st.potions })
    }
    // #11050 — the key lies on an open cell: walking onto it pockets it into
    // the satchel (holdsKey), one shot, booked to the ledger. The key sits OFF
    // the solver's proven path like the plates (dungeon.js), so the witness
    // never pockets it and every shipped ledger total rides.
    if (st.keys.has(t)) {
        st.keys.delete(t)
        st.holdsKey = true
        st.ledger.keysFound++
        st.events.push({ type: 'key', x: st.x, y: st.y })
    }
    // #12866 — THE PILE COINS ON THE STEP. The haul goes into the purse of the
    // foremost living hero (slay's law: one holder, and the ledger books it),
    // one shot — the tile leaves st.piles and stepping back is quiet. Piles sit
    // off the solver's proven path (dungeon.js), so the witness never pockets
    // one and every shipped ledger total rides. Wizardry's corridors glittered
    // with floor treasure; the purse grew from the dead AND the floor.
    if (st.piles.has(t)) {
        st.piles.delete(t)
        const pile = st.map.pileCells.find(q => q.y * SIZE + q.x === t)
        const amt = pile ? pile.gold : 0
        const holder = st.party.find(h => h.alive)
        if (holder) holder.gold += amt
        st.ledger.goldIn += amt
        st.events.push({ type: 'gold', amount: amt, who: holder ? holder.name : null, x: st.x, y: st.y })
    }
    if (st.springs.has(t)) st.events.push({ type: 'seeSpring' })
    // #11034 — THE PLATE FIRES. One-shot: the tile leaves st.traps (disarmed —
    // stepping back on it is quiet). The bite is the tile's own seeded damage
    // (dungeon.js trapDmg), capped at what the victim had (the overkill law:
    // the ledger never books more than the wound), booked into ledger.taken
    // and ledger.trapHits. It lands on the REAR of the column — the last
    // living hero in party order — so damage spreads toward the front as the
    // party shrinks. Plates sit off the solver's proven path (dungeon.js), so
    // every proof rides; the trap can still end a run like any wound can.
    if (st.traps.has(t)) {
        st.traps.delete(t)
        const tr = st.map.trapCells.find(q => q.y * SIZE + q.x === t)
        const bite = tr ? tr.dmg : CFG.dmgFloor
        st.ledger.trapHits++
        const rear = [...st.party].reverse().find(h => h.alive)
        const got = rear ? Math.min(bite, rear.hp) : 0
        if (rear) {
            rear.hp -= got
            st.ledger.taken += got
            st.events.push({ type: 'trap', dmg: got, who: rear.name, x: st.x, y: st.y })
            if (rear.hp === 0) { rear.alive = false; st.events.push({ type: 'fall', who: rear.name }) }
        }
        if (!st.party.some(h => h.alive)) {
            // the last hero fell to the plate: the run ends like any other wipe
            if (st.strict) { st.mode = 'over'; st.end = 'dead'; return }
            st.wipe = true
            st.mode = 'town'
            st.town = freshTown()
            markViewTown(st)
            let lost = 0
            for (const h of st.party) { const take = Math.floor(h.gold / CFG.wipeTax); h.gold -= take; lost += take }
            st.ledger.goldSpent += lost
            st.events.push({ type: 'wipe', lost })
            if (purse(st) < CFG.hireCost) { st.mode = 'over'; st.end = 'dead' }
            return
        }
    }
    // #2321 — the ambush springs where the PACK STANDS — and on its POST.
    // st.packPos maps spawn key -> live tile (no entry = at home); a pack
    // that sidesteps as you walk onto its post still lunges (the tether
    // keeps it one tile away — it is right there, and it is visible). This
    // keeps every encounter the seeded layout promised: XP never leaks.
    for (const k of [...st.ambushes]) {
        const p = st.packPos[k] != null ? st.packPos[k] : k
        if (p !== t && k !== t) continue
        const amb = st.map.ambushes.find(q => q.y * SIZE + q.x === k)
        st.ambushes.delete(k)
        startCombat(st, amb.group, false)
    }
}

// #2321 — Wizardry's groups drift in the corridor; ours now do too. Once per
// honest party step, every UNSPRUNG pack takes at most one tile. Determinism
// law: no RNG — the choice is a hash of (spawn key, st.tick), so replaying
// the same commands reproduces every drift (stateHash mixes pack positions in,
// and tendeepcheck pins legality + determinism + the notice rule). Rules:
//  - never through walls, out of bounds, onto springs, thrones, the party's
//    own tile, or a tile another live pack holds;
//  - never further than 1 tile from the spawn (the pack keeps its beat, and
//    a pack seeded on the road stays findable on the road);
//  - a pack that NOTICES the party (view.js's honest sight test — in front,
//    within the torch, nothing through stone) closes the gap one tile; the
//    meeting springs whenever either side steps onto the other's tile.
// Sprung packs are frozen forever. The solver never dodges, each pack still
// fights at most once, so every proof, the slack rule and determinism ride.
function packStepOk(st, nx, ny, sx, sy) {
    if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) return false
    if (st.map.wall(nx, ny)) return false
    const t = ny * SIZE + nx
    if (st.springs.has(t)) return false
    if (st.ambushes.has(t)) return false       // a live pack's spawn tile is its ground
    if (st.map.throne && st.map.throne.x === nx && st.map.throne.y === ny) return false
    if (nx === st.x && ny === st.y) return false
    if (Math.abs(nx - sx) + Math.abs(ny - sy) > 1) return false           // one-tile beat: a pack on the road stays visible on the road
    return true
}

// Exported for tendeepcheck's synthetic patrol gates (the game drives it via
// fwd/back; the harness pokes the rule directly at synthetic states).
export function patrolPacks(st) {    if (st.mode !== 'map' || st.combat || !st.map) return
    const occ = new Set()
    for (const k of st.ambushes) occ.add(st.packPos[k] != null ? st.packPos[k] : k)
    for (const k of [...st.ambushes]) {
        const cur = st.packPos[k] != null ? st.packPos[k] : k
        const cx = cur % SIZE, cy = (cur - cx) / SIZE
        const sx = k % SIZE, sy = (k - sx) / SIZE
        occ.delete(cur)
        let nx = cx, ny = cy
        if (packNotices(st, cx, cy)) {
            const dx = st.x - cx, dy = st.y - cy
            const tries = Math.abs(dx) >= Math.abs(dy)
                ? [[Math.sign(dx), 0], [0, Math.sign(dy)]]
                : [[0, Math.sign(dy)], [Math.sign(dx), 0]]
            for (const [ox, oy] of tries) {
                if (ox === 0 && oy === 0) continue
                const t = (cy + oy) * SIZE + cx + ox
                if (!occ.has(t) && packStepOk(st, cx + ox, cy + oy, sx, sy)) { nx = cx + ox; ny = cy + oy; break }
            }
        } else {
            const cand = []
            for (let d = 0; d < 4; d++) {
                const mx = cx + HX[d], my = cy + HY[d]
                const t = my * SIZE + mx
                if (!occ.has(t) && packStepOk(st, mx, my, sx, sy)) cand.push([mx, my, t])
            }
            if (cand.length) {
                let h = (k ^ Math.imul(st.tick + 1, 0x9E3779B1)) >>> 0
                h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
                const pick = cand[h % cand.length]
                nx = pick[0]; ny = pick[1]
            }
        }
        const nt = ny * SIZE + nx
        if (nt !== cur) st.packPos[k] = nt
        occ.add(nt)
    }
}

export function stateHash(st) {
    let h = 0x811c9dc5
    const mix = (n) => { h ^= Math.round(n * 100) | 0; h = Math.imul(h, 0x01000193) }
    mix(st.tick); mix(st.floor); mix(st.x); mix(st.y); mix(st.dir); mix(st.potions)
    mix(st.mode === 'town' ? (st.town.b ? 300 + st.town.svc : 299) : st.mode === 'combat' ? 2 : st.mode === 'over' ? 4 : 1)
    // #1751: where the hero stands on the walkable RIM is sim state — the
    // hash changes when the walk changes, so replays pin every step.
    mix(st.town.tx); mix(st.town.ty); mix(st.town.face)
    mix(purse(st)); mix(st.town.hero); mix(st.wipe ? 1 : 0); mix(st.townSeed)
    mix(st.town.cand ? 500 + st.town.ci + st.town.ali * 17 : 0)
    mix(st.ward)
    if (st.end) mix(st.end === 'win' ? 777 : 666)
    for (const p of st.party) {
        mix(p.hp); mix(p.mp); mix(p.lvl); mix(p.alive ? 1 : 0)
        mix(p.gold); mix(p.fresh ? 3 : 1)
        const k = p.race.charCodeAt(0) + p.cls.charCodeAt(0) * 31 + p.ali.charCodeAt(1) * 101
        mix(k); mix(p.aff)
    }
    if (st.combat) for (const m of st.combat.mobs) mix(m.hp)
    // #2321 — the drift is sim truth: two runs that disagree on where the
    // packs stand must not hash alike. Sorted spawn keys keep it order-free.
    for (const k of [...st.ambushes].sort((a, b) => a - b))
        mix(st.packPos && st.packPos[k] != null ? st.packPos[k] : k)
    // #11034 — live plates are sim truth: a triggered trap must not hash
    // alike with one still armed. Sorted keys keep it order-free.
    for (const k of [...st.traps].sort((a, b) => a - b)) mix(k)
    // #11050 — live keys and locks are sim truth: a pocketed key or a turned
    // lock must not hash alike with one still on the floor / still standing.
    // Sorted keys keep it order-free; holdsKey rides the satchel.
    for (const k of [...st.keys].sort((a, b) => a - b)) mix(k)
    for (const k of [...st.doorsLocked].sort((a, b) => a - b)) mix(k)
    // #12866 — live piles are sim truth: a coinied pile and one still
    // glittering must not hash alike even if the purse happens to match.
    // Sorted keys keep it order-free.
    for (const k of [...st.piles].sort((a, b) => a - b)) mix(k)
    mix(st.holdsKey ? 7 : 3)
    mix(st.ledger.dealt * 131 + st.ledger.taken)
    mix(st.ledger.doorsOpened * 131 + st.ledger.keysFound)
    return (h >>> 0).toString(16)
}
