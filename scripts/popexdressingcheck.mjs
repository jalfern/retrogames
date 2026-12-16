// popexdressingcheck — the throne room's dressing law (#8212).
//
// The twelfth court is the run's climax and the only court that wears the
// vizier's ink over gold: alcove, pilasters, throne on its dais, the door's
// frame and the carpet runner. This gate proves the law at the data level,
// with a recording stub context (no browser, no canvas):
//
//   1. no court but the last one draws a line of the dressing;
//   2. the last court draws the wall layer (ink + gold) and the carpet;
//   3. the fury flips the court's trim to the vizier's ember and the calm
//      court never carries that color;
//   4. the layer is tick arithmetic — the same tick draws the same ops.
//
// Advisory from the lane: npm run popexdressingcheck.

import { makeGame } from '../src/games/PrinceOfPersiaEx/sim.js'
import { drawThroneCourt, drawThroneCarpet } from '../src/games/PrinceOfPersiaEx/art.js'

let pass = 0
let fail = 0
const ok = (name, cond) => {
    if (cond) { pass++; console.log(`PASS ${name}`) } else { fail++; console.log(`FAIL ${name}`) }
}

// A recording stub: every draw op lands in `ops` tagged with the style
// active at the call, so a pin can read what the layer painted, not just
// that it ran. Gradients are inert (addColorStop only).
function stubCtx() {
    const ops = []
    const style = { fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1 }
    const grad = () => ({ addColorStop() {} })
    const ctx = {
        save() {}, restore() {}, translate() {}, rotate() {}, clip() {},
        beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
        arc() {}, ellipse() {}, quadraticCurveTo() {},
        fill() { ops.push(['fill', String(style.fillStyle)]) },
        stroke() { ops.push(['stroke', String(style.strokeStyle)]) },
        fillRect() { ops.push(['fillRect', String(style.fillStyle)]) },
        createRadialGradient: grad, createLinearGradient: grad,
    }
    for (const k of Object.keys(style)) {
        Object.defineProperty(ctx, k, {
            get: () => style[k],
            set: (v) => { style[k] = v },
        })
    }
    return { ctx, ops }
}

const draw = (g, fury = false) => {
    if (fury) {
        for (const gd of g.guards) if (gd.boss) { gd.phase2 = true; gd.hp = 3 }
    }
    const wall = stubCtx()
    drawThroneCourt(wall.ctx, g, 0, {})
    const carpet = stubCtx()
    drawThroneCarpet(carpet.ctx, g, 0)
    return { wall: wall.ops, carpet: carpet.ops }
}

const has = (ops, color) => ops.some(([kind, v]) => kind !== 'beginPath' && v === color)

// 1. the other eleven courts draw nothing — the dressing is the last court's
const night = makeGame(0)
const nightDraw = draw(night)
ok('the night court wears no ink', nightDraw.wall.length === 0 && nightDraw.carpet.length === 0)
const gallery = makeGame(10)
const galleryDraw = draw(gallery)
ok('the gallery wears no ink', galleryDraw.wall.length === 0 && galleryDraw.carpet.length === 0)

// 2. the last court wears it: ink behind, gold over, the carpet on the floor
const throne = makeGame(11)
const calm = draw(throne)
ok('the throne room draws the wall layer', calm.wall.length > 20)
ok('the alcove is ink', has(calm.wall, '#241436') || has(calm.wall, '#1a0e28'))
ok('the trim is the court gold', has(calm.wall, '#c8a038'))
ok('the carpet rides the floor plane', calm.carpet.length > 0 && has(calm.carpet, '#7e2030'))

// 3. the fury: the trim smoulders to the vizier's ember, the calm never has it
const furyGame = makeGame(11)
const fury = draw(furyGame, true)
ok('the fury smoulders the trim', has(fury.wall, '#d47a2e'))
ok('the calm court carries no ember', !has(calm.wall, '#d47a2e'))
ok('the fury still paints the carpet', fury.carpet.length > 0)

// 4. determinism: tick arithmetic, twice the same ops
const again = draw(makeGame(11))
ok('the layer is deterministic', JSON.stringify(again.wall) === JSON.stringify(calm.wall)
    && JSON.stringify(again.carpet) === JSON.stringify(calm.carpet))

console.log(`\npopexdressingcheck: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
