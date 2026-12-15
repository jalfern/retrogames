// CRATER HOP planner — the attract demo's driver and the traversability
// proof: a policy that reaches the world end on any seed is the winnability
// law, checked offline in craterhopcheck.mjs. Pure function (state) -> pad.
//
// Policy: hold right; jump when a crater, a steep rise or a crawler sits just
// ahead; fire whenever a pod, a crawler or the UFO is roughly level with the
// muzzle. No randomness — the same state always yields the same pad.

import { groundAt, WORLD_W } from './sim.js'

export function plan(gs) {
    const j = gs.jeep
    const pad = { right: true }

    // look ahead: the next 40 world units
    const ahead = groundAt(gs.terrain, j.x + 26)
    const here = groundAt(gs.terrain, j.x)
    const steep = ahead - here // positive = ground rises (a wall or crater rim)

    if (j.grounded && j.vx > 0.8) {
        // jump over a crater lip or steep rise ahead
        if (steep > 3 || (ahead < here - 6 && steep > 1.5)) pad.a = true
        // or clear an incoming pod shell / bomb
        for (const p of gs.pods) {
            if (p.shot && Math.abs(p.bx - j.x) < 30 && p.by > j.y - 26 && p.by < j.y + 4) pad.a = true
        }
        for (const b of gs.bombs) {
            if (Math.abs(b.x - j.x) < 24 && b.y > j.y - 30 && b.y < j.y) pad.a = true
        }
        // or hop a crawler that is almost on top of us (the cannon is the
        // first answer; the hop is the last-resort one, up close only)
        for (const c of gs.crawlers) {
            if (c.grounded && c.x > j.x && c.x - j.x < 26) pad.a = true
        }
    }

    // fire: any pod within range and roughly level, or the UFO overhead
    const muzzle = j.y - 5
    for (const p of gs.pods) {
        const py = groundAt(gs.terrain, p.x) - 10
        if (p.x > j.x && p.x - j.x < 180 && Math.abs(py - muzzle) < 16) pad.b = true
    }
    // fire: crawlers track the ground, so level-with-muzzle is the same test
    for (const c of gs.crawlers) {
        if (c.x > j.x && c.x - j.x < 180 && Math.abs(c.y - 5 - muzzle) < 14) pad.b = true
    }
    if (gs.ufo && gs.ufo.x > j.x && gs.ufo.x - j.x < 200 && Math.abs(gs.ufo.y - muzzle) < 10) {
        pad.b = true
    }

    // never drive off the world end without clearing it
    if (j.x >= WORLD_W - 40) pad.right = j.vx >= 0
    return pad
}