// ZELDA (#11245 gap 6) — the bed map (pure, testable). The 1986 cabinet
// changed its music per area; this build answers with two ORIGINAL beds
// composed for it in AudioController's MUSIC table (the header law: original
// work, never a transcription of any cabinet's theme). trackFor is the whole
// policy: the overworld keeps the pastoral bed, and so do the safe interiors
// nested in it — the sword cave, the bomb shop, the secret cave are ground
// floors, not the dark; LEVEL-1's halls get the dungeon's. No DOM, no audio
// calls here — the component reads screenOf(g.scr).kind and starts the bed.
export const TRACKS = ['zeldaOver', 'zeldaDungeon']

export function trackFor(kind) {
    return kind === 'dungeon' ? 'zeldaDungeon' : 'zeldaOver'
}
