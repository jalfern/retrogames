// STOMPTOWN autopilot — the attract demo and the pilot stompcheck grades are the
// SAME brain: walk to the nearest standing tower, punch its facade until it falls,
// eat when hurt. Pure function of the sim state, so seed + autopilot replays to
// identical hashes; the harness proves the game is winnable through this pilot.

export function plan(gs) {
    const p = gs.player
    if (gs.end || gs.state !== 'play' || p.reverting || p.stunT > 0) return {}

    // hurt and a meal within reach: the combo says eat. The crowd FLEES now
    // (#6336), so a truly hungry giant (hp < 60) hunts the nearest living
    // civilian down instead of waiting for it to blunder into reach.
    if (p.hp < 85) {
        let prey = null, pd = 1e9
        for (const c of gs.civilians) {
            if (c.corpse) continue
            const d = Math.abs(c.x - p.x)
            if (d < pd) { prey = c; pd = d }
        }
        if (prey && pd < 90) return { b: gs.tick % 6 === 0 }
        if (prey && p.hp < 60 && pd < 620) return prey.x > p.x ? { right: true } : { left: true }
    }

    const standing = gs.buildings.filter((b) => b.alive && !b.crumbling)
    if (!standing.length) return {}
    let b = standing[0]
    for (const s of standing) if (Math.abs(s.x + s.w / 2 - p.x) < Math.abs(b.x + b.w / 2 - p.x)) b = s

    if (p.climb) {
        // peel off the wall with the away-push
        return p.climbSide === -1 ? { left: true } : { right: true }
    }

    const onLeft = p.x <= b.x + b.w / 2
    const tx = onLeft ? b.x - p.w / 2 - 8 : b.x + b.w + p.w / 2 + 8
    const dx = tx - p.x
    if (dx > 12) return { right: true }
    if (dx < -12) return { left: true }
    return { a: gs.tick % 8 === 0 }
}
