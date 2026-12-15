// SANDSTORM SORTIE sounds — every action has a voice, synthesized at runtime
// through the shared AudioController (no assets, nothing before the first
// gesture unlocks the context). Recipes are data: the shell walks them.
// The signature is the rotor: a soft whop under everything else, and the
// cannon is a crack with a tail, not a bang.

export const SFX = {
    start: [
        { k: 'sweep', f0: 70, f1: 230, d: 0.45, w: 'sawtooth', v: 0.16 },
        { k: 'noise', d: 0.3, v: 0.1 },
    ],
    rotor: [
        { k: 'tone', f: 52, d: 0.05, w: 'sine', v: 0.05 },
        { k: 'fnoise', d: 0.05, v: 0.035, freq: 300 },
    ],
    shot: [
        { k: 'noise', d: 0.07, v: 0.2 },
        { k: 'sweep', f0: 320, f1: 90, d: 0.09, w: 'sawtooth', v: 0.15 },
    ],
    hit: [
        { k: 'tone', f: 170, d: 0.045, w: 'square', v: 0.14 },
        { k: 'noise', d: 0.05, v: 0.12 },
    ],
    kill: [
        { k: 'noise', d: 0.5, v: 0.42 },
        { k: 'sweep', f0: 220, f1: 28, d: 0.6, w: 'sawtooth', v: 0.3 },
        { k: 'tone', f: 60, d: 0.4, w: 'sine', v: 0.2, delay: 0.05 },
    ],
    crashstart: [{ k: 'sweep', f0: 400, f1: 120, d: 0.3, w: 'square', v: 0.15 }],
    explode: [
        { k: 'noise', d: 0.6, v: 0.45 },
        { k: 'sweep', f0: 180, f1: 20, d: 0.7, w: 'sawtooth', v: 0.32 },
    ],
    dryfire: [
        { k: 'tone', f: 1150, d: 0.02, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.02, v: 0.05 },
    ],
    // --- slice 2: the pickets have voices too ---
    rwr: [
        { k: 'tone', f: 1400, d: 0.045, w: 'square', v: 0.075 },
    ],
    samlaunch: [
        { k: 'noise', d: 0.25, v: 0.2 },
        { k: 'sweep', f0: 140, f1: 760, d: 0.3, w: 'sawtooth', v: 0.16 },
    ],
    samkill: [
        { k: 'noise', d: 0.35, v: 0.3 },
        { k: 'sweep', f0: 200, f1: 30, d: 0.42, w: 'sawtooth', v: 0.24 },
    ],
    // --- slice 3: the graph's sites have voices too ---
    bunkerkill: [
        // heavier than the mast's: reinforced concrete takes longer to lose
        { k: 'noise', d: 0.6, v: 0.45 },
        { k: 'sweep', f0: 160, f1: 20, d: 0.7, w: 'sawtooth', v: 0.32 },
        { k: 'tone', f: 48, d: 0.5, w: 'sine', v: 0.24, delay: 0.05 },
    ],
    dumpkill: [
        // the cook-off: a crack, a fall, and a secondary walking after it
        { k: 'noise', d: 0.32, v: 0.32 },
        { k: 'sweep', f0: 340, f1: 50, d: 0.38, w: 'square', v: 0.2 },
        { k: 'sweep', f0: 900, f1: 200, d: 0.12, w: 'sawtooth', v: 0.1, delay: 0.22 },
    ],
    missilehit: [
        { k: 'noise', d: 0.3, v: 0.4 },
        { k: 'tone', f: 90, d: 0.35, w: 'sine', v: 0.3 },
        { k: 'sweep', f0: 300, f1: 40, d: 0.4, w: 'square', v: 0.18 },
    ],
    refuel: [{ k: 'sweep', f0: 420, f1: 660, d: 0.12, w: 'triangle', v: 0.12 }],
    refuelpulse: [
        { k: 'tone', f: 210, d: 0.03, w: 'sine', v: 0.06 },
        { k: 'tone', f: 250, d: 0.03, w: 'sine', v: 0.05, delay: 0.04 },
    ],
    lowfuel: [
        { k: 'tone', f: 880, d: 0.06, w: 'square', v: 0.1 },
        { k: 'tone', f: 880, d: 0.06, w: 'square', v: 0.1, delay: 0.12 },
    ],
    chatter: [
        { k: 'noise', d: 0.03, v: 0.05 },
        { k: 'tone', f: 1000, d: 0.025, w: 'square', v: 0.05 },
    ],
    clear: [{ k: 'fanfare' }, { k: 'sweep', f0: 300, f1: 900, d: 0.3, w: 'triangle', v: 0.14 }],
    over: [
        { k: 'tone', f: 330, d: 0.18, w: 'triangle', v: 0.2 },
        { k: 'tone', f: 262, d: 0.18, w: 'triangle', v: 0.2, delay: 0.2 },
        { k: 'tone', f: 196, d: 0.34, w: 'triangle', v: 0.2, delay: 0.4 },
        { k: 'tone', f: 131, d: 0.5, w: 'triangle', v: 0.22, delay: 0.6 },
    ],
}

export const SFX_IDS = Object.keys(SFX)