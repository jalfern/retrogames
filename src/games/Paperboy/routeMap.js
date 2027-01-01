// PAPERBOY — the daily route map (#12807): the original's between-deliveries
// street overview. The 1989 week (Wikipedia; the GameFAQs Amiga manual) opens
// each day with an overhead view of the street the round rides; ours dropped
// the player straight onto the street with the day's shape unknown until the
// boy was pedalling. This module is the map's DATA — a pure derivation from
// the same levels.js the sim loads, so the map cannot disagree with the ride:
// one source of truth, testable in Node (papercheck's ROUTE MAP section pins
// it). The drawing lives in index.jsx (paintMap) — the pixel language stays
// with the painter, the law stays here.
//
// Shell state only, never enters gs (#2863's law): stateHash is untouched and
// every witness hash stays byte-identical.

import { STAGES, DAYS, WEEK } from './levels.js'
import { CFG, houseList } from './sim.js'

// The day's plan: the street the week sends the boy to, its doors and the
// ones that ordered, where the resupply stands, and what the stack holds.
// Every field is read from the route's own data — the wants string, the
// bundle list, and the paper deal (sim.js's loadStage deals
// `houseCount + CFG.sparePapers`; the PAPERS line here reads the SAME key, so
// the budget the player reads on the map is the budget they ride with).
export function routeMapFor(day) {
    const si = WEEK[day]
    const st = STAGES[si]
    return {
        day,
        dayName: DAYS[day],                 // MON..SUN — the week's own chip
        si,
        street: st.name,                    // MAPLE STREET / RADISH DOWNTOWN / IRON HILL
        theme: st.theme,                    // the day's light carries onto the sheet
        len: st.len,
        houses: houseList(st).map((h) => ({ i: h.i, s: h.s, side: h.side, want: h.want })),
        wantCount: st.wantCount,            // doors that ordered — the stack's real cost
        houseCount: st.houseCount,
        papers: st.houseCount + CFG.sparePapers, // the sim's own deal — one CFG key
        smashCount: st.houseCount - st.wantCount, // non-want doors: the smash bonus lives here
        bundles: st.bundles.map((b) => ({ s: b.s, side: b.side })),
        crates: st.crates.map((c) => ({ s: c.s, x: c.x, w: c.w })),
        crossings: st.crossings.map((c) => ({ s: c.s, from: c.from })),
        dogs: st.dogs.map((d) => ({ s0: d.s0, side: d.side })),
        riders: (st.riders ?? []).map((r) => ({ s: r.s, side: r.side })), // #12827 gap 1: the map reads the same trigger list the sim rides
        tires: (st.tires ?? []).map((t) => ({ s: t.s, x: t.x })), // #12827: the tire's anchor — the map reads the same trigger list the sim rides
        mowers: (st.mowers ?? []).map((m) => ({ s: m.s, x0: m.x0, x1: m.x1 })), // #12827 family four: the mower's band — the map reads the same patrol list the sim rides
        cars: (st.cars ?? []).map((c) => ({ s: c.s, x: c.x })), // #12827 family five: the car's anchor and lane — the map reads the same trigger list the sim rides
        drunks: (st.drunks ?? []).map((d) => ({ s: d.s, from: d.from })), // #12827 family six: the drunkard's anchor and kerb — the map reads the same trigger list the sim rides
        weekDays: CFG.weekDays,
    }
}
