// BAY SERIES — the WR64-faithful championship law (#6168, slice 1).
//
// Wave Race 64's Championship is the signature mode this cabinet was missing:
// a season of races against the same field, points carried across the races,
// a champion crowned at the end. The law lives here, pure and seeded — the
// shell only reads it and paints it.
//
// Fidelity notes (the sources we could check, 2026-12):
//   - WR64 championship scoring is 1st = 7, 2nd = 4, 3rd = 2, 4th = 1 (a
//     GameFAQs review and Ray0ken's custom-stat run agree). Our field is
//     three hulls (KAI / MAKO / TUNDRA), so the table truncates to the top
//     three — the fourth row stays in this comment, not in the code.
//   - WR64 seasons run four-plus distinct courses. We have two bays, so the
//     honest mapping is ALTERNATION: the bay is the weather theme, the seed
//     is the course layout (buildCourse(seed)), so [sunny, storm, sunny,
//     storm] with four distinct seeds is four distinct races.
//   - WR64 gates progression on qualification ("qualify or it's game
//     over"). Slice 2 (#6168) lands it as THE CUT: at the season midpoint
//     the bottom hull on the carried table is struck from the championship
//     (CUT_RACE / theCut below).
//   - Slice 3 (#6168): the championship pause menu — Continue / Retire /
//     Start From Beginning / Quit The Game — and the record law: "whenever
//     a record time occurs, it will be recorded" (recordRows below). Retire
//     abandons the round: the hull settles last and is paid ZERO (WR64's
//     retire law); a retired hull stays on the table at 0 pts, so THE CUT
//     can still strike it — faithful, qualify or it's game over.
//   - WR64's championship tie-break is not documented in our sources; the
//     law below (points → wins → best race time → seat) is the honest
//     adaptation, deterministic by construction.

export const GP_RACES = 4

// WR64 championship table, truncated to the three-hull field (see header).
export const GP_POINTS = [7, 4, 2]

// THE CUT (#6168 slice 2): WR64's qualification law. With a three-hull
// field a cut after every race would collapse the season, so the honest
// mapping lands it at the MIDPOINT: once CUT_RACE races have settled, the
// bottom hull on the carried table is out. Hero cut → the season ends
// (ELIMINATED — retry the same base seed); a CPU cut → the back half runs
// with the field the cut leaves (sr.out feeds makeGame).
export const CUT_RACE = 2

// Safety valve, not a rule: WR64 had no DNF, but a stalled bay must not hang
// the series. Once the hero has crossed, if the field has not all settled
// within SETTLE_CAP_S world seconds, the race settles with the unfinished
// hulls ranked by progress. World seconds — never wall-clock (AGENTS law).
export const SETTLE_CAP_S = 90

// Four distinct, deterministic course seeds from one base. Splitmix-style
// finalizer: same base → same season, on every cabinet and in every check.
export function seriesSeeds(base) {
    const out = []
    for (let i = 0; i < GP_RACES; i++) {
        let x = ((base >>> 0) + Math.imul(i + 1, 0x9e3779b9)) >>> 0
        x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
        x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
        out.push((x ^ (x >>> 16)) >>> 0)
    }
    return out
}

// The season's bays: start from the picked bay, then alternate. Race 1 is
// the bay the player chose on the attract screen — the picker still means
// something in a series.
export function seriesBays(startBay) {
    const other = startBay === 'sunny' ? 'storm' : 'sunny'
    return Array.from({ length: GP_RACES }, (_, i) => (i % 2 === 0 ? startBay : other))
}

// One season. `race` is the index of the race now running (it advances only
// when a race settles); `results[i]` is the settled sheet of race i;
// `standings` carries points across the field, keyed by seat id.
export function createSeries(baseSeed, startBay) {
    const seeds = seriesSeeds(baseSeed)
    const bays = seriesBays(startBay)
    return {
        base: baseSeed >>> 0,
        schedule: seeds.map((seed, i) => ({ seed, bay: bays[i] })),
        race: 0,
        results: [],
        standings: {},
        out: [],           // #6168 slice 2: seat ids struck by THE CUT
        eliminated: false, // the hero was the cut hull — the season is over
        // #6168 slice 3: transient retire flag (WR64 pause menu). The shell
        // sets it when the hero RETIREs mid-race; the settle reads it (the
        // hero row settles last, paid zero) and clears it. Never persisted.
        retired: false,
    }
}

// The finish sheet law: finished hulls first, swift-course-first (finish time
// up, seat up as the tie — the same law as the room podium); any hull that
// never crossed (only reachable via SETTLE_CAP_S) follows, ranked by progress.
// #6168 slice 3: a RETIRED hull (WR64 pause menu — round abandoned) settles
// after everyone still racing, finished or not. Input rows: { id, finished,
// finishT, rank, retired? }. Output: seat ids, in pay order.
export function settleOrder(crafts) {
    return crafts.slice()
        .sort((a, b) => {
            if (!!a.retired !== !!b.retired) return a.retired ? 1 : -1
            if (a.finished !== b.finished) return a.finished ? -1 : 1
            if (a.finished) return (a.finishT - b.finishT) || (a.id - b.id)
            return (a.rank - b.rank) || (a.id - b.id)
        })
        .map((c) => c.id)
}

// Pay the WR64 table onto the field and carry it. Mutates `standings`
// (seat → { pts, wins, best }); returns the points paid per finishing row.
// #6168 slice 3: a retired row is paid ZERO — the hull keeps its table entry
// (0 pts, no win, no best) so THE CUT can still reach it, but the round pays
// nothing. Rows without the flag settle byte-for-byte as before.
export function awardRace(rows, standings) {
    const points = rows.map((_, i) => GP_POINTS[Math.min(i, GP_POINTS.length - 1)])
    rows.forEach((r, i) => {
        const s = standings[r.id] || (standings[r.id] = { pts: 0, wins: 0, best: Infinity })
        if (r.retired) { points[i] = 0; return }
        s.pts += points[i]
        if (i === 0) s.wins += 1
        if (r.finished && r.finishT < s.best) s.best = r.finishT
    })
    return points
}

// #6168 slice 3 — WR64: "whenever a record time occurs, it will be recorded."
// A hull that crossed and beat its OWN carried best set a record; a hull with
// no carried entry yet (first crossing) records too — best starts at
// Infinity, so the first finish IS the record. Pure: call it BEFORE
// awardRace, which carries the new bests forward. Retired and never-crossed
// rows never record. Input rows: { id, finished, finishT, retired? };
// standings: the carried table (seat → { best }). Output: seat ids.
export function recordRows(rows, standings) {
    const out = []
    for (const r of rows) {
        if (r.retired || !r.finished) continue
        const s = standings[r.id]
        if (r.finishT < (s ? s.best : Infinity)) out.push(r.id)
    }
    return out
}

// The carried table, sorted: points down → wins down → best race time up →
// seat up. A hull that never finished (best = Infinity) loses the time
// tie-break to any hull that did.
export function standingsTable(standings, names) {
    return Object.keys(standings).map((k) => {
        const id = +k
        const s = standings[k]
        return { id, name: (names && names[id]) || `SEAT ${id}`, pts: s.pts, wins: s.wins, best: s.best }
    }).sort((a, b) => {
        if (b.pts !== a.pts) return b.pts - a.pts
        if (b.wins !== a.wins) return b.wins - a.wins
        if (a.best !== b.best) {
            if (a.best === Infinity) return 1
            if (b.best === Infinity) return -1
            return a.best - b.best
        }
        return a.id - b.id
    })
}

// THE CUT (#6168 slice 2), pure: once exactly CUT_RACE races have settled,
// return the seat id of the bottom hull on the carried table — the hull
// struck from the championship. Null at any other point (or once a cut has
// already landed). The table is the source of truth: points ↓ → wins ↓ →
// best time ↑ → seat ↑, last row out. A field of one cannot be cut.
export function theCut(sr) {
    if (sr.results.length !== CUT_RACE || sr.out.length > 0) return null
    const table = standingsTable(sr.standings, null)
    return table.length > 1 ? table[table.length - 1].id : null
}

export function champion(table) {
    return table.length ? table[0] : null
}

// The season is done once every race has settled.
export function seriesDone(sr) {
    return sr.results.length >= GP_RACES
}
