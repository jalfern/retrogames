// ── run-end recap (#3941 slice 9, #4018 — QA #3964 finding 3) ──────────────
// The over screen used to end cold: score yes, tape no. This folds the tick
// events the shell already drains — `trick:NAME:PTS`, `bank:PTS`,
// `bigair`/`megair` — into the run's story: banked lines, biggest air, best
// combo. PURE and presentation-only: the sim never imports this file, so the
// save schema, RUN_V and the score pins are untouched by construction (the
// slice 8 squash precedent, #4016).
//
// Honesty law (the lastAir law's sibling, sim.js): only BANKED points are the
// run's. A chain the bail ate is not a line and is not shown as one; the
// trick count counts commits that landed in a banked line. Biggest air names a
// feat (tier + rise) — its points ride the line that banked them.
//
// Zero dependencies on purpose: the grindcheck folds synthetic streams against
// this file directly and mutates it via a data-URL re-import.

export const RECAP_MAX_LINES = 24       // the card lists the latest rungs…
export const RECAP_MAX_TRICKS = 16      // …and each line shows its last moves

// #3941 slice 75 — the RIDE RECORD. `letter:k` fires the tick a station is
// actually banked (once per letter, the sim's own first-bank gate), so the
// drained stream IS the ride order — no clock, no position, no trust. The
// recap flight (park.recapPathAt) flies exactly these stops, in this order.
// ≤5 entries by construction (five letters, dedup kept here anyway so a junk
// stream can't grow it). Still zero deps, still invisible to the sim.
export const LETTER_KEYS = 'SKATE'

export function newRecap() {
    return { cur: [], curN: 0, lines: [], bestAir: null, banked: 0, bankTricks: 0, ridden: [] }
}

// One tick of the player's run: the drained events, plus the air observation
// the shell carries (sim.lastAir — it is stamped the same tick bigair/megair
// fires, so reading it on that event can never chase a stale air).
// Caps bound the card, not the truth: `banked`, `bankTricks` and `bestAir`
// stay exact however long the run gets.
export function foldRecap(r, events, air) {
    if (!r || !Array.isArray(events)) return r
    for (const e of events) {
        if (typeof e !== 'string') continue
        if (e.startsWith('trick:')) {
            const i = e.lastIndexOf(':')
            if (i <= 6) continue
            const pts = Number.parseInt(e.slice(i + 1), 10)
            if (!Number.isInteger(pts) || pts <= 0) continue
            r.curN++
            r.cur.push({ name: e.slice(6, i), pts })
            if (r.cur.length > RECAP_MAX_TRICKS) r.cur.shift()
        } else if (e.startsWith('bank:')) {
            const pts = Number.parseInt(e.slice(5), 10)
            if (Number.isInteger(pts) && pts > 0 && r.curN > 0) {
                r.lines.push({ pts, n: r.curN, tricks: r.cur })
                if (r.lines.length > RECAP_MAX_LINES) r.lines.shift()
                r.banked += pts
                r.bankTricks += r.curN
            }
            r.cur = []; r.curN = 0
        } else if (e === 'bigair' || e === 'megair') {
            if (air && Number.isFinite(air.rise)) {
                const a = { tier: String(air.tier ?? 'AIR'), rise: air.rise, pts: Number.isFinite(air.pts) ? air.pts : 0 }
                if (!r.bestAir || a.rise > r.bestAir.rise || (a.rise === r.bestAir.rise && a.pts > r.bestAir.pts)) r.bestAir = a
            }
        } else if (e.startsWith('letter:')) {
            const k = e.slice(7)
            if (LETTER_KEYS.includes(k) && k.length === 1 && !r.ridden.includes(k)) r.ridden.push(k)
        }
    }
    return r
}

// The card's facts. Best line = the banked line that scored most; ties break
// toward the longer trick list (more tricks, more story).
export function recapSummary(r) {
    if (!r) return null
    let best = null
    for (const l of r.lines) {
        if (!best || l.pts > best.pts || (l.pts === best.pts && l.n > best.n)) best = l
    }
    return { lines: r.lines.length, banked: r.banked, bankTricks: r.bankTricks, bestLine: best, bestAir: r.bestAir, ridden: r.ridden.slice() }
}

// Merge consecutive repeats for display: two KERRYTs in a row become one chip.
export function mergeTricks(list) {
    const out = []
    for (const t of (Array.isArray(list) ? list : [])) {
        const p = out[out.length - 1]
        if (p && p.name === t.name) { p.n++; p.pts += t.pts }
        else out.push({ name: t.name, n: 1, pts: t.pts })
    }
    return out
}

// The exact strings the card renders (2–3 lines). Text lives here so the
// harness can prove the card's voice without a browser.
export const RECAP_MAX_SHOWN = 5
export function recapText(rc) {
    if (!rc) return null
    const out = []
    if (rc.bestLine) {
        out.push(`YOUR RUN — ${rc.bankTricks} TRICK${rc.bankTricks === 1 ? '' : 'S'} · ${rc.lines} LINE${rc.lines === 1 ? '' : 'S'} · ${rc.banked} PTS BANKED`)
        const merged = mergeTricks(rc.bestLine.tricks)
        const shown = merged.slice(0, RECAP_MAX_SHOWN).map(t => `${t.name}${t.n > 1 ? `×${t.n}` : ''} +${t.pts}`)
        if (merged.length > RECAP_MAX_SHOWN) shown.push(`+${merged.length - RECAP_MAX_SHOWN} MORE`)
        out.push(`BEST LINE ${rc.bestLine.pts} — ${shown.join(' · ')}`)
    } else {
        out.push('YOUR RUN — NO LINES BANKED')
    }
    out.push(rc.bestAir
        ? `BIGGEST AIR ${rc.bestAir.tier.toUpperCase()} · ${rc.bestAir.rise.toFixed(1)}m`
        : 'BIGGEST AIR — NOT YET')
    return out
}
