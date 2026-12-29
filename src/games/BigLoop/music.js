// BIG LOOP music law — which bed the moment deserves. One pure function: the
// cabinet's screen, the sim's phase and the zone in, a bed name (or null for
// silence) out. The beds themselves live in AudioController's MUSIC table
// (original compositions, header law); this module is the SEAM only — the
// same shape PrinceOfPersia's music.js plays for its courts.
//
// The laws, in the order the player meets them:
//  - attract rides the title bed: the ring invites, the bed shimmers.
//  - each RING has its own bed: the rush re-voices per ring, so RING THREE
//    does not sound like RING ONE at a higher score.
//  - THE LONG gets the boss bed: the serpent's fight is heavier than the rail.
//  - silence is a beat, not a bug: the death tumble, the continue ask and the
//    over screen drop the bed — the fall reads silent, and the bed answering
//    on respawn is the promise that the run goes on.
//  - the clear flash keeps the ring bed: the hop into the next ring is one
//    breath (the next rail's bed takes over on the following frame).

export const BEDS = {
    title: 'loopTitle',
    rings: ['loopRing1', 'loopRing2', 'loopRing3'],
    boss: 'loopLong',
}

// screen: 'attract' | 'play' | 'over'; phase: the sim's; zone: zoneIdx.
// Returns a MUSIC table name, or null for silence.
export function bedFor({ screen, phase, zone }) {
    if (screen === 'attract') return BEDS.title
    if (screen === 'over') return null
    if (phase === 'boss') return BEDS.boss
    // dead tumble + the continue ask + the won frame: the bed steps aside
    if (phase === 'dead' || phase === 'gameover' || phase === 'won') return null
    // rail, clear, title-held: the current ring's bed
    return BEDS.rings[Math.min(Math.max(zone | 0, 0), BEDS.rings.length - 1)]
}