// IRONKEEP — level definitions.
//
// Levels are *carved*, not drawn: the grid starts as solid rock and rooms/corridors
// are hollowed out of it. That makes an enclosed level the default — a hand-typed
// ASCII maze can leak to the void through one missing wall character, and a leak in
// a software raycaster means the player sees garbage and walks out of the world.
//
// The result is still a plain char grid the engine reads:
//   '#' brick   '=' stone   '%' moss   '*' tapestry   '|' iron
//   'D' door    'L' iron-locked door   'G' gold-locked door   'X' exit
//   '.' floor   ' ' solid rock
// Props (enemies / pickups / the player start) live in their own list so the grid
// stays a pure description of geometry.

// ---- enemy archetypes (#10862: this table lives here so the node-side audit
// compares against the engine's real baselines, not a copy) --------------------
export const KINDS = {
    grunt: { hp: 14, speed: 1.75, sight: 13, range: 9.5, cool: 1.25, score: 100, fire: 'bolt', r: 0.34, hold: 3.2 },
    hound: { hp: 10, speed: 3.15, sight: 13, range: 0.85, cool: 0.85, score: 80, fire: 'bite', r: 0.3, hold: 0 },
    mage: { hp: 22, speed: 1.5, sight: 15, range: 12, cool: 1.9, score: 220, fire: 'fire', r: 0.34, hold: 4.5 },
    boss: { hp: 220, speed: 1.75, sight: 22, range: 16, cool: 1.05, score: 3000, fire: 'fire3', r: 0.55, hold: 0 },
}

// #10862 — the convoy hardens as you descend: a level def may carry a `harden`
// multiplier set ({ hp, cool, score }) that the spawn factory applies to each
// enemy copy — more bolts to kill, faster shots back, more score per kill.
// The Warden (boss) never scales: his 220 hp is the signature the "dies to the
// Lancer" promise is measured against. The copy carries its own maxHp /
// coolBase so the dead's rise (demoRise) and the cooldown reset read the
// hardened stats, never KINDS.
export function hardenStats(base, kind, hard) {
    if (!hard || kind === 'boss') return { ...base, maxHp: base.hp, coolBase: base.cool }
    const hp = Math.round(base.hp * hard.hp)
    return { ...base, hp, maxHp: hp, coolBase: base.cool * hard.cool, score: Math.round(base.score * hard.score) }
}

const L1 = {
    name: 'I · THE GATEHOUSE',
    short: 'GATEHOUSE',
    hint: 'FIND THE GOLD KEY IN THE ARMOURY',
    w: 32, h: 24,
    fog: 1,
    rooms: [
        { x: 2, y: 14, w: 8, h: 8, wall: '#' },      // courtyard (start)
        { x: 13, y: 14, w: 10, h: 8, wall: '#' },    // gatehouse
        { x: 12, y: 3, w: 16, h: 9, wall: '*' },     // great hall (locked)
        { x: 2, y: 3, w: 7, h: 7, wall: '%' },       // armoury
        { x: 25, y: 14, w: 5, h: 8, wall: '=' },     // crypt
    ],
    corridors: [
        { x: 10, y: 17, w: 3, h: 1, wall: '#', door: [11, 17] },
        { x: 17, y: 12, w: 1, h: 2, wall: '#', door: [17, 12], lock: 'G' },
        { x: 5, y: 10, w: 1, h: 4, wall: '%', door: [5, 11] },
        { x: 23, y: 17, w: 2, h: 1, wall: '=', door: [23, 17] },
        // Both doors into the great hall are gold-locked, and the key is in the
        // armoury — so the hall cannot be reached without doing the errand. The
        // level audit in scripts/fpscheck.mjs is what proves that.
        { x: 9, y: 6, w: 3, h: 1, wall: '%', door: [10, 6], lock: 'G' },
    ],
    start: { x: 5.5, y: 19.5, a: -Math.PI / 2 },
    // Wolf3D hid its loot behind walls you found by walking into them (#10782
    // scout round 1). A secret is a wall tile that looks like every other wall
    // and opens on a bump; the pockets behind it are dead ends carved into the
    // rock, so no secret can ever shortcut a key-gated door.
    secrets: [[3, 13]],
    pockets: [[2, 12], [3, 12]],
    props: [
        ['grunt', 7.5, 16.5], ['grunt', 3.5, 20.5],
        ['grunt', 15.5, 16.5], ['grunt', 19.5, 15.5], ['hound', 20.5, 19.5],
        ['bolts', 14.5, 20.5], ['potion', 18.5, 20.5],
        ['hound', 26.5, 18.5], ['hound', 28.5, 20.5],
        ['chest', 27.5, 15.5], ['potion', 25.5, 21.5], ['banner', 29.5, 14.5],
        ['repeater', 3.5, 4.5], ['keyGold', 7.5, 3.5],
        ['potion', 7.5, 8.5], ['bolts', 4.5, 8.5], ['bolts', 6.5, 6.5],
        // #10862: Hall I is the garrison it pretends to be — bolts and teeth.
        // The great hall's two occultists came out; its three-grunt garrison
        // still holds the loot. No `harden` here: Hall I is the baseline.
        ['grunt', 20.5, 8.5], ['grunt', 22.5, 10.5], ['grunt', 16.5, 10.5],
        ['goblet', 13.5, 4.5], ['goblet', 18.5, 4.5], ['chest', 21.5, 4.5],
        // the courtyard secret's pocket (dead end behind the seam at 3,13)
        ['chest', 2.5, 12.5], ['bolts', 3.5, 12.5],
    ],
    exit: [28, 7],
}

const L2 = {
    name: 'II · THE UNDERCROFT',
    short: 'UNDERCROFT',
    hint: 'THE KENNELS HOLD THE IRON KEY',
    w: 34, h: 26,
    fog: 0.82,
    // #10862: the Undercroft is where the occultist first joins the field —
    // and where the convoy starts to harden.
    harden: { hp: 1.3, cool: 0.85, score: 1.5 },
    rooms: [
        { x: 2, y: 19, w: 7, h: 5, wall: '=' },      // landing (start)
        { x: 12, y: 19, w: 14, h: 5, wall: '#' },    // long hall
        { x: 28, y: 16, w: 5, h: 9, wall: '%' },     // flooded gallery
        { x: 2, y: 11, w: 5, h: 6, wall: '=' },      // west passage
        { x: 11, y: 9, w: 10, h: 6, wall: '|' },     // forge
        { x: 24, y: 4, w: 8, h: 7, wall: '*' },      // reliquary (iron-locked)
        { x: 2, y: 3, w: 8, h: 5, wall: '%' },       // kennels
        { x: 13, y: 2, w: 6, h: 4, wall: '=' },      // deep cell (gold-locked, exit)
    ],
    corridors: [
        { x: 9, y: 21, w: 3, h: 1, wall: '#', door: [10, 21] },
        { x: 26, y: 20, w: 2, h: 1, wall: '%', door: [26, 20] },
        { x: 15, y: 15, w: 1, h: 4, wall: '|', door: [15, 17] },
        { x: 4, y: 17, w: 1, h: 2, wall: '=', door: [4, 18] },
        { x: 4, y: 8, w: 1, h: 3, wall: '%', door: [4, 9] },
        { x: 21, y: 9, w: 3, h: 1, wall: '*', door: [22, 9], lock: 'L' },
        { x: 16, y: 6, w: 1, h: 3, wall: '=', door: [16, 7], lock: 'G' },
        { x: 30, y: 11, w: 1, h: 5, wall: '%', door: [30, 13] },
        { x: 7, y: 13, w: 4, h: 1, wall: '|', door: [8, 13] },
    ],
    start: { x: 3.5, y: 22.5, a: 0 },
    secrets: [[20, 18]],
    pockets: [[20, 17], [21, 17]],
    props: [
        ['potion', 6.5, 20.5], ['bolts', 4.5, 19.5],
        ['grunt', 14.5, 21.5], ['grunt', 18.5, 20.5], ['mage', 22.5, 22.5],
        ['hound', 24.5, 20.5], ['bolts', 13.5, 23.5], ['potion', 19.5, 19.5],
        ['hound', 29.5, 18.5], ['hound', 30.5, 22.5], ['chest', 28.5, 24.5],
        ['grunt', 3.5, 13.5], ['bolts', 5.5, 15.5],
        ['hound', 4.5, 5.5], ['hound', 7.5, 4.5], ['hound', 3.5, 4.5],
        ['keyIron', 8.5, 6.5], ['bolts', 6.5, 3.5],
        ['mage', 13.5, 10.5], ['grunt', 18.5, 12.5], ['grunt', 16.5, 10.5],
        ['launcher', 12.5, 13.5], ['bolts', 19.5, 10.5], ['potion', 17.5, 13.5],
        ['mage', 26.5, 6.5], ['mage', 29.5, 8.5], ['grunt', 28.5, 5.5],
        ['goblet', 24.5, 9.5], ['goblet', 30.5, 5.5], ['chest', 27.5, 4.5],
        ['keyGold', 25.5, 5.5], ['potion', 30.5, 9.5],
        ['banner', 14.5, 3.5], ['chest', 17.5, 2.5],
        // the long-hall secret's pocket (dead end behind the seam at 20,18)
        ['chest', 20.5, 17.5], ['goblet', 21.5, 17.5],
    ],
    exit: [19, 3],
}

const L3 = {
    name: 'III · THE BLACK HALL',
    short: 'BLACK HALL',
    hint: 'THE VAULT HOLDS THE IRON KEY',
    w: 34, h: 22,
    fog: 0.7,
    // #10862: the Black Hall fields the full trio plus the Warden — and the
    // keep's deepest hardening. The Warden himself never scales.
    harden: { hp: 1.6, cool: 0.75, score: 2 },
    rooms: [
        { x: 2, y: 15, w: 9, h: 6, wall: '=' },      // approach (start)
        { x: 14, y: 13, w: 16, h: 8, wall: '#' },    // the black hall (warden)
        { x: 2, y: 4, w: 7, h: 7, wall: '%' },       // west vault
        { x: 13, y: 3, w: 8, h: 7, wall: '*' },      // shrine
        { x: 24, y: 3, w: 8, h: 8, wall: '|' },      // throne room (exit)
    ],
    // The Black Hall opens barred (#4073): both gates are iron-locked, so the horde
    // field genuinely dead-ends at the Warden and the smash route ends at the main
    // gate. The iron key in the west vault keeps the quiet route honest — open it
    // yourself on your own terms and the Warden never touches a standing door.
    corridors: [
        { x: 11, y: 17, w: 3, h: 1, wall: '#', door: [12, 17], lock: 'L' },
        { x: 5, y: 11, w: 1, h: 4, wall: '%', door: [5, 12] },
        { x: 16, y: 10, w: 1, h: 3, wall: '*', door: [16, 11], lock: 'L' },
        { x: 27, y: 11, w: 1, h: 2, wall: '|', door: [27, 11], lock: 'G' },
        { x: 9, y: 6, w: 4, h: 1, wall: '*', door: [10, 6] },
    ],
    start: { x: 3.5, y: 18.5, a: 0 },
    secrets: [[8, 14]],
    pockets: [[8, 13], [9, 13]],
    props: [
        ['bolts', 4.5, 16.5], ['potion', 8.5, 16.5], ['grunt', 8.5, 19.5],
        ['hound', 5.5, 20.5], ['potion', 2.5, 15.5],
        // The Warden sentinels just inside the barred main gate (#4073), so the
        // guaranteed opening skirmish (approach hound, vault mage) lands inside its
        // 11-tile wall-piercing hearing radius: wake blocked → smash route → the
        // batter beat fires in normal play, at the gate the player is standing at.
        ['boss', 15.5, 16.5],
        ['mage', 16.5, 19.5], ['mage', 27.5, 19.5],
        ['grunt', 18.5, 15.5], ['grunt', 25.5, 14.5], ['grunt', 28.5, 16.5],
        ['hound', 19.5, 20.5], ['hound', 24.5, 20.5],
        ['bolts', 14.5, 13.5], ['potion', 29.5, 13.5],
        ['mage', 4.5, 6.5], ['grunt', 7.5, 9.5], ['chest', 3.5, 5.5],
        ['keyIron', 6.5, 8.5],
        ['bolts', 6.5, 4.5], ['potion', 7.5, 6.5],
        ['mage', 14.5, 5.5], ['mage', 18.5, 5.5], ['hound', 17.5, 8.5],
        ['keyGold', 15.5, 4.5], ['goblet', 19.5, 4.5], ['banner', 13.5, 8.5],
        ['chest', 18.5, 3.5], ['bolts', 20.5, 8.5],
        ['grunt', 25.5, 5.5], ['grunt', 30.5, 5.5], ['chest', 30.5, 9.5],
        // the approach secret's pocket (dead end behind the seam at 8,14)
        ['chest', 8.5, 13.5], ['bolts', 9.5, 13.5],
    ],
    exit: [32, 6],
}

// Carve one level def into a char grid + prop list.
export function buildLevel(def) {
    const { w, h } = def
    const g = Array.from({ length: h }, () => Array(w).fill(' '))
    const paint = (x, y, ww, hh, wall) => {
        for (let j = y - 1; j <= y + hh; j++) {
            for (let i = x - 1; i <= x + ww; i++) {
                if (i < 1 || j < 1 || i >= w - 1 || j >= h - 1) continue
                if (g[j][i] === ' ') g[j][i] = wall
            }
        }
    }
    for (const r of def.rooms) {
        for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) g[j][i] = '.'
        paint(r.x, r.y, r.w, r.h, r.wall || '#')
    }
    const doors = []
    for (const c of def.corridors) {
        for (let j = c.y; j < c.y + c.h; j++) for (let i = c.x; i < c.x + c.w; i++) g[j][i] = '.'
        paint(c.x, c.y, c.w, c.h, c.wall || '#')
        if (c.door) {
            const [dx, dy] = c.door
            g[dy][dx] = c.lock || 'D'
            doors.push({ x: dx, y: dy, lock: c.lock || null, open: 0, target: 0 })
        }
    }
    const [ex, ey] = def.exit
    g[ey][ex] = 'X'
    // Pocket rooms behind the secret seams (#10782): carved out of the rock
    // after every room and corridor, so they can only ever open onto a seam.
    for (const [px, py] of def.pockets || []) g[py][px] = '.'
    const props = def.props.map(([t, x, y]) => ({ t, x, y }))
    return {
        name: def.name, hint: def.hint, short: def.short || '', w, h, fog: def.fog ?? 1,
        rows: g.map(r => r.join('')), doors, props, start: def.start, exit: def.exit,
        secrets: def.secrets || [], pockets: def.pockets || [],
        harden: def.harden || null,
    }
}

export const LEVELS = [L1, L2, L3].map(def => ({ def, ...buildLevel(def) }))

export const WALL_TEX = {
    '#': 'brick', '=': 'stone', '%': 'moss', '*': 'tapestry', '|': 'iron',
    D: 'door', L: 'doorIron', G: 'doorGold', X: 'exit',
}
