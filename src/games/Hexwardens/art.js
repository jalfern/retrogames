// HEXWARDENS — the painter. GBA-era tactics language: flat-shaded hex plates
// with elevation walls, hard pixel grain, puck units with class glyphs, and
// juice (sparks, damage popups, hit flash, shake) drained from gs.events.
// Everything is code-drawn; the terrain layer is cached and only repainted
// when the fog signature changes.
import {
    COLS, ROWS, HEX, LIFT, TILES, key, hexX, hexY, inBounds,
    visibleTo, reachable, targetsFrom, grudgeWeight, grudgeHunt, grudgeGhost,
    CLASSES, previewOf, unitAt, dangerZone,
} from './sim.js'

export const VIEW_W = 480
export const VIEW_H = 344

// map footprint: hexX spans 0..sqrt(3)*HEX*(COLS+0.5); center it, leave
// headroom for lifted plates (elev 3 = 12px) and wall skirts below.
const MAP_W = HEX * Math.sqrt(3) * (COLS + 0.5)
const OX = (VIEW_W - MAP_W) / 2
const OY = 38

// #12642 — the map's own band in view space (row-0 plate top with its lift,
// row-11 plate bottom with its skirt). The portrait crop view derives its
// canvas height and camera clamps from THIS, so a change to the map
// constants moves the view law with it instead of stranding the camera.
export const MAP_EXTENT = {
    x0: OX,
    x1: OX + MAP_W,
    y0: OY + hexY(0) - HEX - LIFT * 3,
    y1: OY + hexY(ROWS - 1) + HEX + LIFT * 3,
}

const VOID = '#070a13'
const FOG = '#05070f'
// #8873 fix 1: unobserved ground is fog over LAND, not dead canvas — one step
// above the void so the hex field whispers through instead of reading as a
// missing render at turn 1.
const FOG_LAND = '#0a0e1a'
const FOG_LATTICE = 'rgba(126,148,190,0.12)'
const GOLD = '#ffd23e'
const CRIMSON = '#e5484d'
// plate tops by elevation level (lowland slate → highland pale stone).
// #10958 gap 1: GBA-era chroma — the field pops out of the void at a glance;
// the blue-slate hue stays so the gold pucks sit on their complement.
const ELEV_TOP = ['#3d5070', '#4b6183', '#5b7496', '#6d87aa']
// #9980 terrain identity: each terrain carries its own hue and value so the
// field reads at a glance — grove deep green, ruin pale bone-stone, marsh dark
// wet teal — while plains stay the neutral slate the gold pucks pop on.
// #10958 gap 1: same hues, saturated — muted chroma was the sameness gap.
const GROVE_TOP = '#2e7d4f'
const RUIN_TOP = '#87798f'
const MARSH_TOP = '#1f5a66'

// ------------------------------------------------------------ color tools ---
// #10958 gap 1: shade() accepted '#rrggbb' only, so shading an already-shaded
// plate top ('rgb(...)') parsed NaN and collapsed to rgb(0,0,0) — the elevation
// walls had been drawing BLACK all along, which is why high ground never read.
// It now takes both forms, so walls and bevels get real shades of the plate.
function shade(hex, d) {
    let r, g, b
    if (hex.charCodeAt(0) === 35) {
        const n = parseInt(hex.slice(1), 16)
        r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255
    } else {
        const m = hex.match(/\d+/g)
        r = +m[0]; g = +m[1]; b = +m[2]
    }
    r = Math.max(0, Math.min(255, r + d))
    g = Math.max(0, Math.min(255, g + d))
    b = Math.max(0, Math.min(255, b + d))
    return `rgb(${r},${g},${b})`
}
const tileHash = (c, r) => (((c + 1) * 73856093) ^ ((r + 1) * 19349663)) >>> 0

// vertex of a pointy-top hex at angle deg, lifted h px
function vAt(cx, cy, deg, h = 0) {
    const a = (Math.PI / 180) * deg
    return [cx + HEX * Math.cos(a), cy + HEX * Math.sin(a) + h]
}
function hexPath(ctx, cx, cy) {
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
        const [x, y] = vAt(cx, cy, 60 * i - 30)
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    }
    ctx.closePath()
}

// ------------------------------------------------------------- terrain ------
function topColor(gs, c, r) {
    const t = gs.tiles[key(c, r)]
    const base = t.terr === 'grove' ? GROVE_TOP : t.terr === 'ruin' ? RUIN_TOP
        : t.terr === 'marsh' ? MARSH_TOP : ELEV_TOP[t.elev]
    return shade(base, (tileHash(c, r) % 9) - 4 + t.elev * 3)
}

function paintTerrain(ctx, gs) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H)
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const k = key(c, r)
            const t = gs.tiles[k]
            const seen = gs.observed[0][k] === 1
            const live = seen && gs.vis[0].has(k)
            const cx = OX + hexX(c, r)
            const cy = OY + hexY(r) - t.elev * LIFT
            const hsh = tileHash(c, r)

            // elevation walls toward the two lower neighbours (odd-r)
            const nbs = (r & 1) ? [[c, r + 1, 90, 150], [c + 1, r + 1, 30, 90]]
                : [[c - 1, r + 1, 90, 150], [c, r + 1, 30, 90]]
            const top = seen ? topColor(gs, c, r) : FOG_LAND
            for (const [nc, nr, a1, a2] of nbs) {
                const be = inBounds(nc, nr) ? gs.tiles[key(nc, nr)].elev : 0
                const h = Math.max(0, t.elev - be) * LIFT
                if (!h) continue
                const [x1, y1] = vAt(cx, cy, a1)
                const [x2, y2] = vAt(cx, cy, a2)
                ctx.beginPath()
                ctx.moveTo(x1, y1); ctx.lineTo(x2, y2)
                ctx.lineTo(x2, y2 + h); ctx.lineTo(x1, y1 + h)
                ctx.closePath()
                ctx.fillStyle = seen ? shade(top, a1 === 90 ? -34 : -18) : shade(FOG_LAND, -2)
                ctx.fill()
                // #11991 gap 2: the wall's contact shadow — light from above
                // cannot reach the junction where the wall meets the lower
                // ground, so the foot sinks toward the void. The gradient runs
                // the wall's own height (top edge → foot), darkest exactly at
                // the seam with the lower plate, so a raised cap reads as
                // RAISED at a glance instead of waiting for the ledger.
                if (seen) {
                    const wg = ctx.createLinearGradient(0, Math.min(y1, y2), 0, Math.max(y1, y2) + h)
                    wg.addColorStop(0, 'rgba(4,6,14,0)')
                    wg.addColorStop(1, 'rgba(4,6,14,0.5)')
                    ctx.fillStyle = wg
                    ctx.fill()
                }
            }

            // plate top
            hexPath(ctx, cx, cy)
            ctx.fillStyle = top
            ctx.fill()
            // #8873 fix 1: observed plates keep the dark seam; unobserved ones
            // carry a mist lattice so the fog reads as fog over land.
            ctx.strokeStyle = seen ? 'rgba(5,7,15,0.5)' : FOG_LATTICE
            ctx.lineWidth = 1
            ctx.stroke()

            // #10958 gap 1: chiselled bevel — light falls from above, so every
            // observed plate carries a lit upper rim and a shadowed lower rim.
            // The lattice itself becomes the signature, and elevation reads:
            // each raised cap outlines itself against the wall below it.
            // #11991 gap 2: the rim contrast widens per elevation step — a
            // cap at elev 3 wears a brighter crest and a deeper shadow bed
            // than one at elev 1, so the height ladder is legible at play
            // scale, not just in the strike ledger ("high ground buys the
            // strike" reads before the player opens a number).
            if (seen) {
                const [ux, uy] = vAt(cx, cy, 210)
                const [vx, vy] = vAt(cx, cy, 270)
                const [wx, wy] = vAt(cx, cy, 330)
                ctx.strokeStyle = shade(top, 44 + t.elev * 9)
                ctx.beginPath()
                ctx.moveTo(ux, uy); ctx.lineTo(vx, vy); ctx.lineTo(wx, wy)
                ctx.stroke()
                const [lx, ly] = vAt(cx, cy, 30)
                const [mx, my] = vAt(cx, cy, 90)
                const [nx, ny] = vAt(cx, cy, 150)
                ctx.strokeStyle = shade(top, -(36 + t.elev * 9))
                ctx.beginPath()
                ctx.moveTo(lx, ly); ctx.lineTo(mx, my); ctx.lineTo(nx, ny)
                ctx.stroke()
            }

            if (!seen) {
                // unobserved: night land with a whisper of static
                ctx.fillStyle = 'rgba(255,255,255,0.06)'
                ctx.fillRect(cx - 4 + (hsh % 8), cy - 3 + ((hsh >> 3) % 6), 1, 1)
                ctx.fillRect(cx + 2 - ((hsh >> 5) % 7), cy + 4 - ((hsh >> 7) % 5), 1, 1)
                continue
            }

            // terrain identity (#9980): each terrain carries its own texture —
            // two-tone canopy, mortar seams, water sheen — readable at a glance
            // while staying flat-shaded GBA language.
            if (t.terr === 'grove') {
                // canopy blobs first so the tree reads on top of them
                ctx.fillStyle = '#2c5638'
                ctx.beginPath()
                ctx.arc(cx - 3, cy - 1, 5, 0, Math.PI * 2)
                ctx.arc(cx + 4, cy + 2, 4, 0, Math.PI * 2)
                ctx.fill()
                for (let i = 0; i < 2; i++) {
                    const tx = cx - 5 + ((hsh >> (i * 4)) % 10)
                    const ty = cy - 2 + ((hsh >> (i * 4 + 2)) % 6)
                    ctx.fillStyle = '#1e3527'
                    ctx.beginPath()
                    ctx.moveTo(tx, ty - 5); ctx.lineTo(tx + 3, ty + 1); ctx.lineTo(tx - 3, ty + 1)
                    ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#5c9a70'   // lit crown edge
                    ctx.fillRect(tx - 1, ty - 4, 1, 2)
                    ctx.fillStyle = '#1a2418'
                    ctx.fillRect(tx - 0.5, ty + 1, 1, 2)
                }
            } else if (t.terr === 'ruin') {
                // masonry: dark mortar seams break the pale plate into slabs
                ctx.save()
                hexPath(ctx, cx, cy)
                ctx.clip()
                ctx.strokeStyle = '#443e50'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(cx - HEX, cy - 3); ctx.lineTo(cx + HEX, cy - 3)
                ctx.moveTo(cx - HEX, cy + 5); ctx.lineTo(cx + HEX, cy + 5)
                ctx.moveTo(cx - 4 + (hsh % 4), cy - HEX); ctx.lineTo(cx - 4 + (hsh % 4), cy - 3)
                ctx.moveTo(cx + 3 - ((hsh >> 3) % 4), cy - 3); ctx.lineTo(cx + 3 - ((hsh >> 3) % 4), cy + 5)
                ctx.stroke()
                ctx.restore()
                // a standing column stub and a fallen block on top
                ctx.fillStyle = '#8b8496'
                ctx.fillRect(cx - 5, cy - 4, 2, 6)
                ctx.fillStyle = '#37323f'
                ctx.fillRect(cx - 3, cy - 4, 1, 6)
                ctx.fillStyle = '#57515f'
                ctx.fillRect(cx + 2, cy - 1, 2, 4)
                ctx.fillStyle = '#4a4552'
                ctx.fillRect(cx - 1, cy + 2, 3, 1)
            } else if (t.terr === 'marsh') {
                // shallow water: pale sheen streaks over dark ground, bright reeds
                ctx.strokeStyle = 'rgba(126,196,205,0.4)'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(cx - 6 + (hsh % 4), cy + 3); ctx.lineTo(cx - 1 + (hsh % 4), cy + 3)
                ctx.moveTo(cx + 1 - ((hsh >> 4) % 4), cy - 3); ctx.lineTo(cx + 5 - ((hsh >> 4) % 4), cy - 3)
                ctx.stroke()
                ctx.strokeStyle = '#54836f'
                for (let i = 0; i < 3; i++) {
                    const rx = cx - 4 + ((hsh >> (i * 3)) % 9)
                    const ry = cy + ((hsh >> (i * 3 + 1)) % 5) - 2
                    ctx.beginPath(); ctx.moveTo(rx, ry + 3); ctx.lineTo(rx + 1, ry - 2); ctx.stroke()
                }
                ctx.fillStyle = 'rgba(96,168,178,0.22)'
                ctx.fillRect(cx - 3 + (hsh % 5), cy + 2 - ((hsh >> 4) % 4), 4, 1)
                ctx.fillRect(cx + 1 - ((hsh >> 6) % 4), cy - 3 + ((hsh >> 2) % 5), 3, 1)
            }

            // grain: three dark specks + one highlight, hashed per tile
            ctx.fillStyle = 'rgba(0,0,0,0.16)'
            for (let i = 0; i < 3; i++) {
                ctx.fillRect(cx - 6 + ((hsh >> (i * 5)) % 12), cy - 4 + ((hsh >> (i * 5 + 3)) % 9), 1, 1)
            }
            ctx.fillStyle = 'rgba(255,255,255,0.06)'
            ctx.fillRect(cx - 3 + ((hsh >> 11) % 7), cy - 3 + ((hsh >> 13) % 6), 1, 1)

            // remembered-but-not-seen: dim to memory
            if (!live) {
                hexPath(ctx, cx, cy)
                ctx.fillStyle = 'rgba(5,7,15,0.55)'
                ctx.fill()
            }
        }
    }
}

// #11991 gap 3: fog is LAND, not dead canvas (#8873) — but the lamp's shadow
// side (the vignette, gap 1) ate that whisper at the rim: past the pool's
// reach the crushed FOG_LAND fell within a luma or two of true void, so the
// field's edge read as "the map ends" instead of "the light ends". The mist
// lattice gets a second pass OVER the vignette — the same cool hue, a wash on
// the plate body and a stroke on its seam — so unobserved ground keeps its
// step above the void everywhere: the table's edge stays visible as mist over
// land even where the lamp never reaches. Cached like the terrain; it
// repaints on the same fog signature, never per frame.
function paintMist(ctx, gs) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H)
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const k = key(c, r)
            if (gs.observed[0][k] === 1) continue
            const cx = OX + hexX(c, r)
            const cy = OY + hexY(r) - gs.tiles[k].elev * LIFT
            hexPath(ctx, cx, cy)
            ctx.fillStyle = 'rgba(126,148,190,0.035)'
            ctx.fill()
            ctx.strokeStyle = 'rgba(126,148,190,0.1)'
            ctx.lineWidth = 1
            ctx.stroke()
        }
    }
}

// fog signature: repaint the cache only when observation or vision changes
function terrainSig(gs) {
    let v = gs.seed * 31 + gs.turn
    let acc = 0
    for (let i = 0; i < TILES; i++) {
        if (gs.observed[0][i]) acc += i + 1
        if (gs.vis[0].has(i)) acc += (i + 1) * 97
    }
    return (v * 1000003 + acc) >>> 0
}

// unit anim lifetimes (ms): snappy GBA tactics — a hop, a thrust, a wobble
const ANIM = { move: 240, lunge: 300, hit: 180, counter: 220, ghost: 800, release: 700, max: 360 }

// ------------------------------------------------------------------ fx ------
export function makeFx() {
    const cache = document.createElement('canvas')
    cache.width = VIEW_W; cache.height = VIEW_H
    // #11991 gap 3: the mist pass — fog over land re-drawn OVER the vignette
    // so the whisper survives the lamp's shadow side (see paintMist).
    const mist = document.createElement('canvas')
    mist.width = VIEW_W; mist.height = VIEW_H
    return {
        cache, tctx: cache.getContext('2d'), cacheSig: -1,
        mist, mctx: mist.getContext('2d'), mistSig: -1,
        parts: [], pops: [], flash: new Map(),
        anim: new Map(), ghosts: [],
        grudge: new Map(),   // uid → { prey, turn, stung } — grudge-episode dedup (#6504 item 1)
        // #6553 item 4 — the memory ghost's release: ghostSeen holds where the
        // last drawn telegraph ghost stood (uid → {c, r, a}); when a ghost
        // stops drawing (the grudge cools — fast under the toll — or the killer
        // walks into view) it moves to ghostOut and fades over ANIM.release
        // instead of popping off the board.
        ghostSeen: new Map(), ghostOut: [],
        // #6944 item 2 — the enemy-turn tells: attacker holds uid → t0 of the
        // beat in which the unit last acted (the ring the eye follows), and
        // lastLog is the board's receipt line — the newest strike or fall,
        // kept until the next one lands.
        attacker: new Map(), lastLog: null,
        shake: 0, shakeUntil: 0, s: (Date.now() >>> 0) || 7,
    }
}
// visual-only rng (never touches the sim's seed stream)
const vrnd = (fx) => { fx.s = (Math.imul(fx.s, 1664525) + 1013904223) >>> 0; return fx.s / 4294967296 }

function burst(fx, x, y, now, color, n, life = 420) {
    for (let i = 0; i < n; i++) {
        const a = vrnd(fx) * Math.PI * 2
        const sp = 0.02 + vrnd(fx) * 0.05
        fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.03, t0: now, life: life + vrnd(fx) * 160, color, big: n > 10 })
    }
}

export function consumeEvents(fx, gs, now) {
    for (const ev of gs.events) {
        if (ev.type === 'attack') {
            const [tc, tr] = ev.at
            const tx = OX + hexX(tc, tr)
            const ty = OY + hexY(tr) - gs.tiles[key(tc, tr)].elev * LIFT
            // #6944 item 2 — the last-turn receipt: who struck whom, and who
            // fell. The enemy turn used to pass with no trace on the board;
            // this line is what happened while the player looked away.
            const attU = gs.units.find((u) => u.id === ev.att)
            const defU = gs.units.find((u) => u.id === ev.def)
            if (attU && defU) {
                const dn = CLASSES[defU.cls].name
                fx.lastLog = {
                    side: attU.side,
                    text: `T${gs.turn} · ${CLASSES[attU.cls].name} struck ${dn} -${ev.dmg}${ev.killed ? ` · ${dn} FELL` : ''}`,
                }
            }
            burst(fx, tx, ty, now, ev.cpu ? CRIMSON : GOLD, ev.killed ? 14 : 8)
            fx.pops.push({ x: tx, y: ty - 12, text: `-${ev.dmg}`, color: ev.killed ? '#ff8a5c' : '#ffffff', t0: now, life: 650 })
            fx.anim.set(ev.att, { kind: 'lunge', tc, tr, t0: now })
            if (ev.killed) {
                // a fall reads differently from a graze: dark shards + a sinking shade
                burst(fx, tx, ty, now + 60, '#2a2f3d', 8, 520)
                const du = gs.units.find((u) => u.id === ev.def)
                if (du) fx.ghosts.push({ side: du.side, cls: du.cls, c: du.c, r: du.r, t0: now })
            } else {
                fx.anim.set(ev.def, { kind: 'hit', t0: now })
            }
            if (ev.counter) {
                const au = gs.units.find((u) => u.id === ev.att)
                if (au) {
                    const ax = OX + hexX(au.c, au.r)
                    const ay = OY + hexY(au.r) - gs.tiles[key(au.c, au.r)].elev * LIFT
                    fx.pops.push({ x: ax, y: ay - 12, text: `-${ev.counter}`, color: '#9fb4ff', t0: now + 130, life: 550 })
                    // the counter-thrust lands with the counter popup, not before
                    fx.anim.set(ev.def, { kind: 'counter', tc: au.c, tr: au.r, t0: now + 130 })
                }
            }
            fx.flash.set(ev.def, { x: tx, y: ty, t0: now })
            fx.shake = Math.max(fx.shake, ev.killed ? 6 : 2.5)
            fx.shakeUntil = now + (ev.killed ? 320 : 180)
        } else if (ev.type === 'move') {
            const [tc, tr] = ev.to
            fx.anim.set(ev.id, { kind: 'move', fc: ev.from[0], fr: ev.from[1], tc, tr, t0: now })
            burst(fx, OX + hexX(tc, tr), OY + hexY(tr) - gs.tiles[key(tc, tr)].elev * LIFT + 4, now, '#8b93a5', 4, 240)
        } else if (ev.type === 'cpuact') {
            // #6944 item 2 — the attacker's tell: stamp the beat so paint can
            // pulse a crimson ring on the unit that just acted.
            fx.attacker.set(ev.id, now)
            const u = gs.units.find((x) => x.id === ev.id)
            if (u && u.alive && ev.res && (ev.res.moved || ev.res.perch)) {
                burst(fx, OX + hexX(u.c, u.r), OY + hexY(u.r) - gs.tiles[key(u.c, u.r)].elev * LIFT + 4, now, '#6d7688', 3, 200)
            }
        } else if (ev.type === 'denied') {
            // #6944 item 5 — the ground refused: a dry red pop where the tap
            // landed, so a confirm outside reach reads as an answer, not a
            // dropped click. Clamped in from the board edge so it stays whole
            // (#12642: the visible crop's edge in portrait — CLAMP is the
            // full view in landscape, the same law).
            const [tc, tr] = ev.at
            const tx = Math.max(CLAMP.x0 + 44, Math.min(CLAMP.x1 - 44, OX + hexX(tc, tr)))
            const ty = OY + hexY(tr) - gs.tiles[key(tc, tr)].elev * LIFT
            fx.pops.push({ x: tx, y: ty - 12, text: 'OUT OF REACH', color: '#e5484d', t0: now, life: 520 })
            burst(fx, tx, ty, now, '#e5484d', 4, 200)
        } else if (ev.type === 'heal') {
            // grove mending: a soft green burst + a +N popup on the mended unit
            const [tc, tr] = ev.at
            const tx = OX + hexX(tc, tr)
            const ty = OY + hexY(tr) - gs.tiles[key(tc, tr)].elev * LIFT
            burst(fx, tx, ty, now, '#5ad462', 6, 420)
            fx.pops.push({ x: tx, y: ty - 12, text: `+${ev.amount}`, color: '#5ad462', t0: now, life: 600 })
        } else if (ev.type === 'grudge') {
            // #6504 item 1 — when the sting sounded, light the remembered tile:
            // a few spectre embers tie the cry to the trail the pack follows.
            const st = fx.grudge.get(ev.id)
            if (st && st.stung) {
                const [tc, tr] = ev.at
                burst(fx, OX + hexX(tc, tr), OY + hexY(tr) - gs.tiles[key(tc, tr)].elev * LIFT, now, '#9fb4ff', 6, 380)
            }
        } else if (ev.type === 'end') {
            fx.shake = 6; fx.shakeUntil = now + 420
        }
    }
    gs.events.length = 0
}

// ---------------------------------------------------------------- paint -----
// Class glyphs are FILLED SILHOUETTES at puck scale (#7971 fix 1): the old
// hairline strokes read as a smudge on an 8px disc, so every class looked
// like a colored dot. Each shape fills its ~9px box in dark ink on the puck;
// `accent` (the side's own color) opens one window per glyph — the vigil's
// pupil, the cart's hubs — so the silhouette keeps an inner light and never
// collapses to a blob.
function glyph(ctx, cls, x, y, accent) {
    ctx.fillStyle = VOID
    switch (cls) {
        case 'warden': // heater shield
            ctx.beginPath()
            ctx.moveTo(x - 3.6, y - 4); ctx.lineTo(x + 3.6, y - 4); ctx.lineTo(x + 3.6, y - 0.5)
            ctx.lineTo(x, y + 4.6); ctx.lineTo(x - 3.6, y - 0.5)
            ctx.closePath(); ctx.fill()
            ctx.fillStyle = accent
            ctx.fillRect(x - 0.7, y - 2.6, 1.4, 3.4)
            break
        case 'lancer': // spear: filled shaft + head
            ctx.beginPath()
            ctx.moveTo(x - 3.2, y + 3.2); ctx.lineTo(x + 1.4, y - 1.4)
            ctx.lineTo(x + 2.4, y - 0.4); ctx.lineTo(x - 2.2, y + 4.2)
            ctx.closePath(); ctx.fill()
            ctx.beginPath()
            ctx.moveTo(x + 4.6, y - 4.6); ctx.lineTo(x + 1.2, y - 3.4); ctx.lineTo(x + 3.4, y - 1.2)
            ctx.closePath(); ctx.fill()
            break
        case 'skirmisher': // bow crescent + arrow
            ctx.beginPath()
            ctx.arc(x - 1.5, y, 4.6, -Math.PI / 2.6, Math.PI / 2.6)
            ctx.arc(x - 1.5, y, 2.9, Math.PI / 2.6, -Math.PI / 2.6, true)
            ctx.closePath(); ctx.fill()
            ctx.beginPath()
            ctx.moveTo(x - 4.2, y - 0.7); ctx.lineTo(x + 2.6, y - 0.7); ctx.lineTo(x + 2.6, y + 0.7); ctx.lineTo(x - 4.2, y + 0.7)
            ctx.closePath(); ctx.fill()
            ctx.beginPath()
            ctx.moveTo(x + 5, y); ctx.lineTo(x + 2.4, y - 1.8); ctx.lineTo(x + 2.4, y + 1.8)
            ctx.closePath(); ctx.fill()
            break
        case 'vigil': // almond eye, pupil in the side's color
            ctx.beginPath()
            ctx.moveTo(x - 4.6, y)
            ctx.quadraticCurveTo(x, y - 3.8, x + 4.6, y)
            ctx.quadraticCurveTo(x, y + 3.8, x - 4.6, y)
            ctx.closePath(); ctx.fill()
            ctx.fillStyle = accent
            ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill()
            break
        case 'general': // crown
            ctx.beginPath()
            ctx.moveTo(x - 4.2, y + 2.6); ctx.lineTo(x - 4.2, y - 1.4); ctx.lineTo(x - 2, y + 0.4)
            ctx.lineTo(x, y - 3.6); ctx.lineTo(x + 2, y + 0.4); ctx.lineTo(x + 4.2, y - 1.4)
            ctx.lineTo(x + 4.2, y + 2.6)
            ctx.closePath(); ctx.fill()
            break
        case 'brute': // three talons, curved
            for (let i = -1; i <= 1; i++) {
                ctx.beginPath()
                ctx.moveTo(x + i * 3 - 1.3, y - 3.6)
                ctx.quadraticCurveTo(x + i * 3 + 1.6, y - 0.5, x + i * 3 + i * 0.8, y + 3.6)
                ctx.lineTo(x + i * 3 - 1.3 + i * 0.8, y + 3.6)
                ctx.quadraticCurveTo(x + i * 3 - 0.4, y - 0.5, x + i * 3 - 1.3, y - 3.6)
                ctx.closePath(); ctx.fill()
            }
            break
        case 'cart': // filled box on two wheels, hubs in the side's color
            ctx.fillRect(x - 4.4, y - 3.8, 8.8, 5.4)
            ctx.beginPath(); ctx.arc(x - 2.3, y + 3, 1.9, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.arc(x + 2.3, y + 3, 1.9, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = accent
            ctx.beginPath(); ctx.arc(x - 2.3, y + 3, 0.8, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.arc(x + 2.3, y + 3, 0.8, 0, Math.PI * 2); ctx.fill()
            break
        default: // fighter: sword
            ctx.beginPath()
            ctx.moveTo(x, y - 4.6); ctx.lineTo(x + 1.4, y - 1.2); ctx.lineTo(x + 1.4, y + 1.6)
            ctx.lineTo(x - 1.4, y + 1.6); ctx.lineTo(x - 1.4, y - 1.2)
            ctx.closePath(); ctx.fill()
            ctx.fillRect(x - 3.2, y + 1.6, 6.4, 1.5)
            break
    }
}

function drawUnit(ctx, gs, u, now, anim) {
    let x = OX + hexX(u.c, u.r)
    let y = OY + hexY(u.r) - gs.tiles[key(u.c, u.r)].elev * LIFT
    let squash = 0
    if (anim) {
        const e = now - anim.t0
        if (anim.kind === 'move' && e >= 0 && e < ANIM.move) {
            // hop from the old plate to the new one, slight arc
            const t = e / ANIM.move
            const x0 = OX + hexX(anim.fc, anim.fr)
            const y0 = OY + hexY(anim.fr) - gs.tiles[key(anim.fc, anim.fr)].elev * LIFT
            x = x0 + (x - x0) * t
            y = y0 + (y - y0) * t - Math.sin(Math.PI * t) * 3.5
        } else if ((anim.kind === 'lunge' || anim.kind === 'counter') && e >= 0 && e < ANIM[anim.kind]) {
            // thrust toward the target plate, snap back
            const t = e / ANIM[anim.kind]
            const dx = OX + hexX(anim.tc, anim.tr) - x
            const dy = OY + hexY(anim.tr) - gs.tiles[key(anim.tc, anim.tr)].elev * LIFT - y
            const d = Math.hypot(dx, dy) || 1
            const k = Math.sin(Math.PI * t) * (anim.kind === 'lunge' ? 4.5 : 3.5)
            x += (dx / d) * k
            y += (dy / d) * k
        } else if (anim.kind === 'hit' && e >= 0 && e < ANIM.hit) {
            // knocked back: squash-and-stretch plus a wobble that settles
            const t = e / ANIM.hit
            squash = Math.sin(Math.PI * t)
            x += Math.sin(e * 0.9) * 1.4 * (1 - t)
        }
    }

    const col = u.side === 0 ? GOLD : CRIMSON
    const sel = gs.sel && gs.sel.id === u.id

    // #11991 gap 4 — idle settle: the squad breathes between turns. A player
    // pack with no live anim rides a slow ±0.8px sine (per-unit phase, so the
    // squad never pulses in unison); the shadow stays on the plate, so the
    // puck settles INTO its contact instead of hovering. Status ink (the
    // selection ring, the ready chevron) stays plate-locked — it belongs to
    // the tile, not the body. The warband stays stone: their tells are the
    // attacker ring and the ember, not breath. Draw-only — gs is never read
    // for state and never written; the sim hash cannot feel it.
    let yb = y
    if (u.side === 0 && (!anim || now - anim.t0 >= ANIM[anim.kind])) {
        yb = y + Math.sin(now / 360 + u.id * 2.4) * 0.8
    }

    ctx.save()
    if (squash > 0) {
        ctx.translate(x, y)
        ctx.scale(1 + 0.16 * squash, 1 - 0.13 * squash)
        ctx.translate(-x, -y)
    }

    // shadow + puck — the shadow is plate-locked (y); the body rides (yb).
    // The puck is a PIECE (#13547): a shaded side wall, a top face lit from
    // the one lamp above, a chiselled ring and a glint on the lit rim — the
    // same light language as the plate bevels, so pucks sit ON the table
    // instead of floating as stickers. Draw-only; the sim never sees it.
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath(); ctx.ellipse(x, y + 5, 7.5, 3, 0, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = u.side === 0 && u.acted ? 0.5 : 1
    const face = u.side === 0
        ? { light: '#ffe27a', dark: '#9c7a14' }
        : { light: '#f2777b', dark: '#8f2529' }
    // side wall: the dark shade shows as a crescent under the top face
    ctx.beginPath(); ctx.arc(x, yb, 8, 0, Math.PI * 2)
    ctx.fillStyle = face.dark; ctx.fill()
    ctx.strokeStyle = 'rgba(5,7,15,0.8)'; ctx.lineWidth = 1.5; ctx.stroke()
    // top face, raised 0.8px so the wall reads beneath it; lamp from above
    const fg = ctx.createLinearGradient(x, yb - 8, x, yb + 8)
    fg.addColorStop(0, face.light); fg.addColorStop(0.55, col); fg.addColorStop(1, face.dark)
    ctx.beginPath(); ctx.arc(x, yb - 0.8, 6.8, 0, Math.PI * 2)
    ctx.fillStyle = fg; ctx.fill()
    ctx.strokeStyle = 'rgba(5,7,15,0.55)'; ctx.lineWidth = 1; ctx.stroke()
    // glint on the lit rim, upper-left — the lamp's direction, twice
    ctx.beginPath(); ctx.arc(x, yb - 0.8, 5.4, Math.PI * 1.05, Math.PI * 1.6)
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2; ctx.stroke()
    glyph(ctx, u.cls, x, yb - 0.8, col)

    // the general's banner
    if (u.cls === 'general') {
        const wave = Math.sin(now / 280) * 1.2
        ctx.strokeStyle = '#2a2f3d'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(x + 5, yb - 4); ctx.lineTo(x + 5, yb - 16); ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x + 5, yb - 16); ctx.lineTo(x + 12 + wave, yb - 13.5); ctx.lineTo(x + 5, yb - 11)
        ctx.closePath()
        ctx.fillStyle = col; ctx.fill()
        ctx.strokeStyle = 'rgba(5,7,15,0.7)'; ctx.lineWidth = 1; ctx.stroke()
    }

    // hp bar — an inset well in the puck's light language: dark slot, fill
    // with a lit upper edge, so health reads as carved into the piece
    const ratio = u.hp / u.maxHp
    const bw = 14
    ctx.fillStyle = 'rgba(5,7,15,0.85)'
    ctx.fillRect(x - bw / 2 - 1, yb - 14, bw + 2, 4)
    ctx.fillStyle = ratio > 0.6 ? '#5ad462' : ratio > 0.3 ? GOLD : CRIMSON
    const fw = Math.max(1, Math.round(bw * ratio))
    ctx.fillRect(x - bw / 2, yb - 13, fw, 2)
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.fillRect(x - bw / 2, yb - 13, fw, 1)

    // selection ring / ready chevron
    if (sel) {
        ctx.beginPath(); ctx.arc(x, y, 10.5 + Math.sin(now / 120) * 0.8, 0, Math.PI * 2)
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke()
        ctx.beginPath(); ctx.arc(x, y, 12.5, 0, Math.PI * 2)
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1; ctx.stroke()
    } else if (u.side === 0 && !u.acted && gs.phase === 'player' && !gs.end) {
        const bob = Math.sin(now / 250) * 1.5
        ctx.fillStyle = GOLD
        ctx.beginPath()
        ctx.moveTo(x - 3, y - 17 + bob); ctx.lineTo(x + 3, y - 17 + bob); ctx.lineTo(x, y - 13.5 + bob)
        ctx.closePath(); ctx.fill()
    }
    ctx.restore()
}

// death crumble: the fallen puck lingers as a fading, sinking shade
function drawGhost(ctx, g, x, y, t) {
    ctx.globalAlpha = (1 - t) * 0.55
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2)
    ctx.fillStyle = shade(g.side === 0 ? GOLD : CRIMSON, -70)
    ctx.fill()
    ctx.strokeStyle = 'rgba(5,7,15,0.7)'; ctx.lineWidth = 1.5; ctx.stroke()
    glyph(ctx, g.cls, x, y, g.side === 0 ? GOLD : CRIMSON)
    ctx.globalAlpha = 1
}

// #6944 item 1 — the unit card: one small plate of class, vitals and law,
// in the frame's own language (hard rect, 1px border, monospace caps — the
// damage pops' family). cx/uy anchor the plate to a unit's hex; preferBelow
// flips it under the puck when the strip above is the HUD's or the board's edge.
// `avoid` is a plate already on screen (the selected warden's file): when the
// first choice would bury it, the card takes the other side — two plates must
// not read as one smudge. Returns the rect it claimed.
// #12642 — the rect a card clamps to: the visible crop in portrait, the full
// view in landscape. paint() sets it every frame; the landscape default keeps
// the exact old constants (view rect, top guard 40 = the HUD strip), so the
// classic path is byte-for-byte unchanged.
let CLAMP = { x0: 0, y0: 0, x1: VIEW_W, y1: VIEW_H, top: 40 }

function drawCard(ctx, cx, uy, lines, accent, preferBelow, avoid) {
    ctx.font = 'bold 8px monospace'
    let w = 0
    for (const l of lines) w = Math.max(w, ctx.measureText(l.text).width)
    const bw = Math.ceil(w) + 10
    const bh = lines.length * 10 + 6
    const x = Math.max(CLAMP.x0 + 2, Math.min(CLAMP.x1 - bw - 2, Math.round(cx - bw / 2)))
    let y = preferBelow ? Math.round(uy) + 18 : Math.round(uy) - 20 - bh
    if (y < CLAMP.top) y = Math.round(uy) + 18   // the top strip belongs to the HUD
    if (y + bh > CLAMP.y1 - 4) y = CLAMP.y1 - bh - 4
    if (avoid && x < avoid.x + avoid.w && x + bw > avoid.x &&
        y < avoid.y + avoid.h && y + bh > avoid.y) {
        y = preferBelow ? Math.round(uy) - 20 - bh : Math.round(uy) + 18
        if (y < CLAMP.top) y = CLAMP.top
        if (y + bh > CLAMP.y1 - 4) y = CLAMP.y1 - bh - 4
    }
    ctx.fillStyle = 'rgba(5,7,15,0.88)'
    ctx.fillRect(x, y, bw, bh)
    ctx.strokeStyle = accent
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    for (let i = 0; i < lines.length; i++) {
        ctx.fillStyle = lines[i].color
        ctx.fillText(lines[i].text, x + 5, y + 4 + i * 10)
    }
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'center'
    return { x, y, w: bw, h: bh }
}

// #12642 — `view` is the portrait crop's camera: { w, h, zoom, x, y } in
// canvas px, x/y the camera center in logical view space. null (every
// landscape stage) is the identity — the classic 480x344 path, byte for
// byte. The scene draws in logical space; one transform maps the crop.
export function paint(ctx, gs, fx, now, view) {
    const sig = terrainSig(gs)
    if (fx.cacheSig !== sig) { paintTerrain(fx.tctx, gs); fx.cacheSig = sig }
    if (fx.mistSig !== sig) { paintMist(fx.mctx, gs); fx.mistSig = sig }

    const vw = view ? view.w : VIEW_W
    const vh = view ? view.h : VIEW_H
    const z = view && view.zoom ? view.zoom : 1
    const cx = view ? view.x : VIEW_W / 2
    const cy = view ? view.y : VIEW_H / 2
    // the visible logical rect — cards clamp to WHAT THE EYE SEEES, not to a
    // frame the crop may not show. Landscape keeps the old constants exactly.
    CLAMP = view
        ? {
            x0: cx - vw / (2 * z), x1: cx + vw / (2 * z),
            y0: cy - vh / (2 * z), y1: cy + vh / (2 * z),
            top: cy - vh / (2 * z) + 4,   // no in-canvas HUD strip in the crop
        }
        : { x0: 0, y0: 0, x1: VIEW_W, y1: VIEW_H, top: 40 }

    ctx.save()
    ctx.fillStyle = VOID
    ctx.fillRect(0, 0, vw, vh)

    let sx = 0, sy = 0
    if (now < fx.shakeUntil) {
        const k = (fx.shakeUntil - now) / 220
        sx = Math.sin(now * 0.9) * fx.shake * k
        sy = Math.cos(now * 1.3) * fx.shake * 0.6 * k
    }
    ctx.save()
    ctx.translate(vw / 2, vh / 2)
    ctx.scale(z, z)
    ctx.translate(-cx, -cy)
    ctx.translate(sx, sy)
    ctx.drawImage(fx.cache, 0, 0)

    // #10958 gap 1: the light pool — one lamp over the table, additive: plates
    // nearest the centre lift, the field falls into the void at the edges and
    // the fog whispers under the same light. Drawn under the units, so pucks
    // keep their own clean ink.
    // #11991 gap 1: the pool was add-only and too faint to see — a lamp nobody
    // can see is not a lamp, and an evenly-lit grey-blue grid on black is the
    // MINESWEEPER-family read the look page refuses. The pool is now an
    // ellipse hugging the table with a stronger core, and a paired darkening
    // vignette (the lamp's shadow side) sinks the rim plates into the void, so
    // one light from above reads at a glance: bright saturated middle, falloff
    // at the rim — "night room, one light", paid for in pixels.
    const LX = VIEW_W / 2, LY = OY + 139
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.translate(LX, LY)
    ctx.scale(1.45, 1)
    const pg = ctx.createRadialGradient(0, 0, 26, 0, 0, 235)
    pg.addColorStop(0, 'rgba(84,102,158,0.34)')
    pg.addColorStop(0.55, 'rgba(52,66,112,0.16)')
    pg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = pg
    ctx.fillRect(-VIEW_W, -VIEW_H, VIEW_W * 2, VIEW_H * 2)
    ctx.restore()

    // the same lamp's shadow side: past the pool's shoulder the plates sink
    // toward the void — the table ends where the light ends. Drawn under the
    // units and overlays like the pool, so ink stays clean.
    ctx.save()
    ctx.translate(LX, LY)
    ctx.scale(1.45, 1)
    const vg = ctx.createRadialGradient(0, 0, 90, 0, 0, 175)
    vg.addColorStop(0, 'rgba(4,5,12,0)')
    vg.addColorStop(0.62, 'rgba(4,5,12,0.12)')
    vg.addColorStop(1, 'rgba(4,5,12,0.62)')
    ctx.fillStyle = vg
    ctx.fillRect(-VIEW_W, -VIEW_H, VIEW_W * 2, VIEW_H * 2)
    ctx.restore()

    // #11991 gap 3: the mist pass over the vignette — fog over land keeps its
    // step above the void past the lamp's reach: the field's edge reads as
    // "the light ends", not "the map ends". Drawn under the units and
    // overlays like the pool and the vignette, so ink stays clean.
    ctx.drawImage(fx.mist, 0, 0)

    // #6944 item 2 — blood memory on the board: the ground where OUR wardens
    // fell keeps a dark stain. gs.blood[0] is the sim's own map (the CPU's
    // step law already shuns it); now the human eye reads the same ground.
    // Deterministic splatter from the tile hash — deeper stain, more deaths.
    for (const [k, n] of gs.blood[0]) {
        const c = k % COLS, r = (k / COLS) | 0
        const bx = OX + hexX(c, r)
        const by = OY + hexY(r) - gs.tiles[k].elev * LIFT
        const h = tileHash(c, r)
        const a = Math.min(0.5, 0.2 + 0.09 * n)
        ctx.fillStyle = `rgba(96,28,34,${a})`
        for (let i = 0; i < 5; i++) {
            const ang = (((h >> (i * 3)) & 7) / 8) * Math.PI * 2 + i * 1.3
            const rad = 2 + ((h >> (i * 5)) & 3)
            ctx.beginPath()
            ctx.arc(bx + Math.cos(ang) * rad * 1.5, by + Math.sin(ang) * rad, i === 0 ? 1.8 : 1.1, 0, Math.PI * 2)
            ctx.fill()
        }
    }

    // the shrine's exit beacon: a pulsing gold mark on the mission's target
    // tile — drawn only once observed, so the fog stays honest
    if (gs.mission && gs.mission.exit && gs.observed[0][key(gs.mission.exit.c, gs.mission.exit.r)] === 1) {
        const ec = gs.mission.exit.c, er = gs.mission.exit.r
        const ex = OX + hexX(ec, er)
        const ey = OY + hexY(er) - gs.tiles[key(ec, er)].elev * LIFT
        const pulse = Math.sin(now / 240)
        hexPath(ctx, ex, ey)
        ctx.strokeStyle = `rgba(255,210,62,${0.45 + 0.3 * pulse})`
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.beginPath(); ctx.arc(ex, ey, 3 + pulse, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,210,62,${0.3 + 0.18 * pulse})`
        ctx.fill()
    }

    // #12663 — the enemy danger zone: a faint crimson wash on the hexes a
    // visible warband warden can act on (its move reach plus the swing from
    // each of those tiles). Ground-level and static so it reads as terrain
    // risk, not as an order: the gold move range and the pulsing red strike
    // rings draw over it, and a hex that is BOTH tinted and gold-ringed is a
    // move that walks into enemy reach. Fog-honest — dangerZone only counts
    // wardens side 0 can see.
    if (gs.phase === 'player' && !gs.end) {
        const danger = dangerZone(gs)
        if (danger.size) {
            // fill only — a per-hex stroke meshes the whole zone into red line
            // work and competes with the gold move range; the wash reads as
            // ground risk without the noise
            ctx.fillStyle = 'rgba(229,72,77,0.13)'
            for (const k of danger) {
                const c = k % COLS, r = (k / COLS) | 0
                hexPath(ctx, OX + hexX(c, r), OY + hexY(r) - gs.tiles[k].elev * LIFT)
                ctx.fill()
            }
        }
    }

    // tactical overlays: move range + strike targets (player phase only)
    if (gs.phase === 'player' && !gs.end && gs.sel) {
        const u = gs.units.find((x) => x.id === gs.sel.id)
        if (u && u.alive) {
            if (!gs.sel.moved) {
                for (const k of reachable(gs, u).keys()) {
                    const c = k % COLS, r = (k / COLS) | 0
                    hexPath(ctx, OX + hexX(c, r), OY + hexY(r) - gs.tiles[k].elev * LIFT)
                    ctx.fillStyle = 'rgba(255,210,62,0.14)'
                    ctx.fill()
                    ctx.strokeStyle = 'rgba(255,210,62,0.4)'
                    ctx.lineWidth = 1
                    ctx.stroke()
                }
            }
            const threat = new Set()
            const scan = (cc, rr) => { for (const t of targetsFrom(gs, u, cc, rr)) threat.add(key(t.c, t.r)) }
            scan(u.c, u.r)
            if (!gs.sel.moved) for (const k of reachable(gs, u).keys()) scan(k % COLS, (k / COLS) | 0)
            const pulse = 0.55 + 0.35 * Math.sin(now / 150)
            for (const k of threat) {
                const c = k % COLS, r = (k / COLS) | 0
                const tx = OX + hexX(c, r)
                const ty = OY + hexY(r) - gs.tiles[k].elev * LIFT
                ctx.beginPath(); ctx.arc(tx, ty, 11, 0, Math.PI * 2)
                ctx.strokeStyle = `rgba(229,72,77,${pulse})`
                ctx.lineWidth = 1.5
                ctx.stroke()
                ctx.beginPath()
                ctx.moveTo(tx - 13, ty); ctx.lineTo(tx - 9, ty)
                ctx.moveTo(tx + 9, ty); ctx.lineTo(tx + 13, ty)
                ctx.moveTo(tx, ty - 13); ctx.lineTo(tx, ty - 9)
                ctx.moveTo(tx, ty + 9); ctx.lineTo(tx, ty + 13)
                ctx.stroke()
            }
        }
    }

    // cursor: white hex outline with corner ticks
    if (gs.phase === 'player' && !gs.end) {
        const { c, r } = gs.cursor
        const cx = OX + hexX(c, r)
        const cy = OY + hexY(r) - gs.tiles[key(c, r)].elev * LIFT
        hexPath(ctx, cx, cy)
        ctx.strokeStyle = `rgba(255,255,255,${0.7 + 0.25 * Math.sin(now / 200)})`
        ctx.lineWidth = 1.5
        ctx.stroke()
        for (const deg of [-30, 90, 210]) {
            const a = (Math.PI / 180) * deg
            const vx = cx + HEX * Math.cos(a)
            const vy = cy + HEX * Math.sin(a)
            ctx.beginPath()
            ctx.moveTo(vx, vy)
            ctx.lineTo(vx + Math.cos(a) * 4, vy + Math.sin(a) * 4)
            ctx.stroke()
        }
    }

    // expire unit anims; death shades sink under the living pucks
    for (const [id, a] of fx.anim) if (now - a.t0 > ANIM.max) fx.anim.delete(id)
    fx.ghosts = fx.ghosts.filter((g) => {
        const t = (now - g.t0) / ANIM.ghost
        if (t < 0) return true
        if (t >= 1) return false
        const x = OX + hexX(g.c, g.r)
        const y = OY + hexY(g.r) - gs.tiles[key(g.c, g.r)].elev * LIFT + t * 5
        drawGhost(ctx, g, x, y, t)
        return true
    })

    // #6504 item 1 — grudge telegraph, part 1: the memory ghost. Where the
    // player's watchers last saw a grudged killer, a faint spectre marks the
    // trail — fresher memory, stronger ghost (the grudge's own fade clock
    // dims it; grudgeGhost goes null when the memory cools). Skipped while
    // the killer is in view — the puck IS the marker then. Drawn under the
    // living pucks so it never fights them; distinct from the death shades
    // above, which are a moment, this is a memory.
    const drawn = new Set()
    for (const f of gs.units) {
        if (!f.alive || f.side !== 1) continue
        if (visibleTo(gs, 0, f.c, f.r)) continue
        const g = grudgeGhost(gs, 0, f.id)
        if (!g) continue
        const dn = Math.min(g.n || 1, 3) // 7082: depth — the memory ghost carries the grudge's weight
        const a = Math.min(0.9, (0.08 + 0.3 * g.fresh) * (1 + 0.35 * (dn - 1)))
        const gx = OX + hexX(g.c, g.r)
        const gy = OY + hexY(g.r) - gs.tiles[key(g.c, g.r)].elev * LIFT
        fx.ghostSeen.set(f.id, { c: g.c, r: g.r, a })
        drawn.add(f.id)
        hexPath(ctx, gx, gy)
        ctx.strokeStyle = `rgba(159,180,255,${a})`
        ctx.lineWidth = 1 + 0.4 * (dn - 1)
        ctx.stroke()
        ctx.beginPath(); ctx.arc(gx, gy, 2.5 + 1.0 * (dn - 1), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(159,180,255,${a * 0.9})`
        ctx.fill()
    }
    // #6553 item 4 — the release: a memory ghost that stops drawing (the
    // grudge cools — fast under the toll, where the window compresses to 2 —
    // or the killer walks into view and the puck becomes the marker) fades
    // out over ANIM.release instead of popping off the board. The release IS
    // the toll's whole point, so it must be seen happening: same pale hue,
    // same layer (under the living pucks), thinning as it rises — death
    // shades sink, a released memory lifts away.
    for (const [id, pos] of fx.ghostSeen) {
        if (!drawn.has(id)) { fx.ghostOut.push({ c: pos.c, r: pos.r, a: pos.a, t0: now }); fx.ghostSeen.delete(id) }
    }
    fx.ghostOut = fx.ghostOut.filter((o) => {
        const t = (now - o.t0) / ANIM.release
        if (t < 0) return true
        if (t >= 1) return false
        const gx = OX + hexX(o.c, o.r)
        const gy = OY + hexY(o.r) - gs.tiles[key(o.c, o.r)].elev * LIFT - t * 4
        const a = o.a * (1 - t)
        hexPath(ctx, gx, gy)
        ctx.strokeStyle = `rgba(159,180,255,${a})`
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.beginPath(); ctx.arc(gx, gy, 2.5, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(159,180,255,${a * 0.9})`
        ctx.fill()
        return true
    })

    // units, painter order (rows top→bottom so lower pucks overlap)
    for (let r = 0; r < ROWS; r++) {
        for (const u of gs.units) {
            if (!u.alive || u.r !== r) continue
            if (u.side === 1 && !visibleTo(gs, 0, u.c, u.r)) continue
            drawUnit(ctx, gs, u, now, fx.anim.get(u.id))
        }
    }

    // #6944 item 2 — the attacker's tell: a crimson ring pulses on the unit
    // that just acted, beat by beat, so the enemy turn can be FOLLOWED and
    // not just survived. Fog-honest: a unit the player cannot see gets no ring.
    for (const [id, t0] of fx.attacker) {
        const age = now - t0
        if (age < 0) continue
        if (age > 700) { fx.attacker.delete(id); continue }
        const u = gs.units.find((x) => x.id === id)
        if (!u || !u.alive) { fx.attacker.delete(id); continue }
        if (u.side === 1 && !visibleTo(gs, 0, u.c, u.r)) continue
        const ux = OX + hexX(u.c, u.r)
        const uy = OY + hexY(u.r) - gs.tiles[key(u.c, u.r)].elev * LIFT
        hexPath(ctx, ux, uy)
        ctx.strokeStyle = `rgba(229,72,77,${0.85 * (1 - age / 700)})`
        ctx.lineWidth = 2
        ctx.stroke()
    }

    // #6504 item 1 — grudge telegraph, part 2: the ember. A visible foe at
    // feud wears a small pulsing spectre ember over the puck, one style for
    // both directions: the pack hunting the player's remembered loss
    // (grudgeHunt has a live trail to follow), or the player hunting that
    // killer back (the side grudge book still holds its name). Same pale
    // hue as the memory ghost — one grudge language: ghost is where the
    // memory stands, ember is the feud lit up now.
    for (const u of gs.units) {
        if (!u.alive || u.side !== 1) continue
        if (!visibleTo(gs, 0, u.c, u.r)) continue
        if (grudgeWeight(gs, 0, u.id) <= 0 && !grudgeHunt(gs, u)) continue
        const mx = OX + hexX(u.c, u.r)
        const my = OY + hexY(u.r) - gs.tiles[key(u.c, u.r)].elev * LIFT - 11
        const g = grudgeGhost(gs, 0, u.id)
        const dn = Math.min((g && g.n) || 1, 3) // 7082: the ember gains weight + opacity with the grudge
        const pulse = 0.5 + 0.5 * Math.sin(now / 180 + u.id * 2.1)
        ctx.beginPath(); ctx.arc(mx, my, 1.6 + pulse * 0.7 + 0.6 * (dn - 1), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(159,180,255,${Math.min(1, (0.35 + 0.35 * pulse) * (1 + 0.35 * (dn - 1)))})`
        ctx.fill()
    }

    // #6421 — the scar: a living player unit the CPU still remembers wears a
    // scratch across the puck, in the same pale spectre tint as the ghost and
    // the ember. The CPU's grudge on a player unit is its memory of one of
    // YOUR blades — never read by any law (the scar never hunts, never costs,
    // never changes a trade) but rendered so the human half can read the same
    // memory the CPU brain hunts by. The weight is the law's own — the scar
    // fades with the grudge, and never shows once the memory cools.
    for (const u of gs.units) {
        if (!u.alive || u.side !== 0) continue
        const w = grudgeWeight(gs, 1, u.id)
        if (w <= 0) continue
        const mx = OX + hexX(u.c, u.r)
        const my = OY + hexY(u.r) - gs.tiles[key(u.c, u.r)].elev * LIFT
        const a = Math.min(0.85, 0.3 + 0.4 * Math.min(1, w / 18))
        ctx.strokeStyle = `rgba(159,180,255,${a})`
        ctx.lineWidth = 1.6
        ctx.beginPath(); ctx.moveTo(mx - 4.5, my - 2.5); ctx.lineTo(mx + 4.5, my + 2.5); ctx.stroke()
        ctx.strokeStyle = `rgba(5,7,15,${a * 0.9})`
        ctx.lineWidth = 0.8
        ctx.beginPath(); ctx.moveTo(mx - 4.5, my - 2.5); ctx.lineTo(mx + 4.5, my + 2.5); ctx.stroke()
    }

    // #6944 item 1 — the unit cards. The selected warden carries its file
    // above its head (class · HP · MOV · RNG · ATK — the numbers the controls
    // list only describes in words, finally matched to the icons); the enemy
    // under the cursor reads its own plate below, plus the strike preview when
    // a warden is selected and the law can compute the trade (item 3): what
    // the strike deals, what the counter takes back.
    if (gs.phase === 'player' && !gs.end) {
        let selRect = null
        if (gs.sel) {
            const su = gs.units.find((x) => x.id === gs.sel.id)
            if (su && su.alive) {
                const cls = CLASSES[su.cls]
                const sy = OY + hexY(su.r) - gs.tiles[key(su.c, su.r)].elev * LIFT
                selRect = drawCard(ctx, OX + hexX(su.c, su.r), sy, [
                    { text: cls.name, color: GOLD },
                    { text: `HP ${su.hp}/${su.maxHp}  MOV ${cls.mov}`, color: '#ffffff' },
                    { text: `RNG ${cls.rng[0]}-${cls.rng[1]}  ATK ${cls.atk}`, color: 'rgba(255,255,255,0.72)' },
                ], 'rgba(255,210,62,0.8)', false)
            }
        }
        const cu = unitAt(gs, gs.cursor.c, gs.cursor.r)
        if (cu && cu.alive && cu.side === 1 && visibleTo(gs, 0, cu.c, cu.r)) {
            const cls = CLASSES[cu.cls]
            const lines = [
                { text: cls.name, color: CRIMSON },
                { text: `HP ${cu.hp}/${cu.maxHp}`, color: '#ffffff' },
            ]
            if (gs.sel) {
                const su = gs.units.find((x) => x.id === gs.sel.id)
                const pv = su && su.alive ? previewOf(gs, su, cu) : null
                if (pv) lines.push({
                    text: pv.counter > 0 ? `deal ${pv.dmg} · take ${pv.counter}` : `deal ${pv.dmg} · safe`,
                    color: pv.counter > 0 ? '#ff8a5c' : '#5ad462',
                })
            }
            const ey = OY + hexY(cu.r) - gs.tiles[key(cu.c, cu.r)].elev * LIFT
            drawCard(ctx, OX + hexX(cu.c, cu.r), ey, lines, 'rgba(229,72,77,0.8)', true, selRect)
        }
    }

    // hit flashes
    for (const [id, f] of fx.flash) {
        const age = now - f.t0
        if (age > 130) { fx.flash.delete(id); continue }
        if (age < 0) continue
        ctx.beginPath(); ctx.arc(f.x, f.y, 9, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${(1 - age / 130) * 0.85})`
        ctx.fill()
    }

    // particles
    fx.parts = fx.parts.filter((p) => {
        const e = now - p.t0
        if (e < 0) return true
        const age = e / p.life
        if (age >= 1) return false
        const x = p.x + p.vx * e
        const y = p.y + p.vy * e + 0.00045 * e * e
        ctx.globalAlpha = 1 - age
        ctx.fillStyle = p.color
        const s = p.big ? 3 : 2
        ctx.fillRect(x - s / 2, y - s / 2, s, s)
        ctx.globalAlpha = 1
        return true
    })

    // damage popups
    ctx.font = 'bold 11px monospace'
    ctx.textAlign = 'center'
    fx.pops = fx.pops.filter((p) => {
        const e = now - p.t0
        if (e < 0) return true
        const age = e / p.life
        if (age >= 1) return false
        const y = p.y - 16 * age
        ctx.globalAlpha = age < 0.65 ? 1 : (1 - age) / 0.35
        ctx.strokeStyle = 'rgba(0,0,0,0.8)'
        ctx.lineWidth = 3
        ctx.strokeText(p.text, p.x, y)
        ctx.fillStyle = p.color
        ctx.fillText(p.text, p.x, y)
        ctx.globalAlpha = 1
        return true
    })

    ctx.restore()   // camera

    // #6944 item 2 — the last-turn receipt rides the board's bottom shelf
    // until the next strike or fall replaces it: the enemy turn's one-line
    // log, readable at a glance instead of reconstructed from memory.
    // #12642: screen space now — the canvas's own bottom shelf, shake-
    // compensated so the landscape receipt keeps its exact old pixels.
    // #12687: the phone bar reads it at the plates' class — the crop's zoom
    // doubles the 8px logical type (≈13 CSS px on a 390-wide phone, the
    // landing #12302's plates cleared), and a line longer than the shelf
    // wraps at its ' · ' joints the way the objective line wraps under
    // 640px. Landscape keeps z = 1, so its receipt is byte-for-byte the old
    // single 8px line.
    if (fx.lastLog) {
        const fs = 8 * z
        ctx.font = `bold ${fs}px monospace`
        ctx.textAlign = 'center'
        ctx.strokeStyle = 'rgba(0,0,0,0.75)'
        ctx.lineWidth = 2.5 * z
        const maxW = vw - 24
        const lines = []
        let cur = ''
        for (const seg of fx.lastLog.text.split(' · ')) {
            const next = cur ? `${cur} · ${seg}` : seg
            if (cur && ctx.measureText(next).width > maxW) { lines.push(cur); cur = seg }
            else cur = next
        }
        lines.push(cur)
        const lineH = fs + 4
        ctx.fillStyle = fx.lastLog.side === 1 ? 'rgba(229,72,77,0.9)' : 'rgba(255,210,62,0.85)'
        lines.forEach((ln, i) => {
            const y = vh - 6 - (lines.length - 1 - i) * lineH + sy
            ctx.strokeText(ln, vw / 2 + sx, y)
            ctx.fillText(ln, vw / 2 + sx, y)
        })
    }

    ctx.restore()
}

// view-space center of a hex plate, lifted by its elevation. The ONE place
// the painter and the pointer path agree on where a hex sits (#6167 audit:
// hitTest and the DEV hexXY hook both read this, so a tap cannot drift).
export function hexCenter(gs, c, r) {
    return { x: OX + hexX(c, r), y: OY + hexY(r) - gs.tiles[key(c, r)].elev * LIFT }
}

// pointer → hex (lifted centers, so a tap lands on the plate you SEE)
export function hitTest(gs, x, y) {
    let best = null, bd = Infinity
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const { x: cx, y: cy } = hexCenter(gs, c, r)
            const d = (x - cx) ** 2 + (y - cy) ** 2
            if (d < bd) { bd = d; best = { c, r } }
        }
    }
    return bd <= (HEX * 0.95) ** 2 ? best : null
}