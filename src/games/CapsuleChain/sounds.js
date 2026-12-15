// CAPSULE CHAIN sounds — every action has a voice, synthesized at runtime
// through the shared AudioController (no assets, nothing before the first
// gesture unlocks the context). Recipes are data: the shell walks them.
// The speed-bar chime is three pitches — one per notch, the bar climbing.

export const SFX = {
    fire: [{ k: 'sweep', f0: 880, f1: 260, d: 0.06, w: 'square', v: 0.22 }, { k: 'tone', f: 1320, d: 0.02, w: 'square', v: 0.08 }],
    missile: [{ k: 'noise', d: 0.1, v: 0.16 }, { k: 'sweep', f0: 300, f1: 720, d: 0.12, w: 'sawtooth', v: 0.18 }],
    speed0: [{ k: 'tone', f: 587, d: 0.05, w: 'square', v: 0.2 }],
    speed1: [{ k: 'tone', f: 784, d: 0.05, w: 'square', v: 0.2 }],
    speed2: [{ k: 'tone', f: 1046, d: 0.05, w: 'square', v: 0.2 }],
    upgrade: [{ k: 'tone', f: 523, d: 0.07, w: 'square', v: 0.22 }, { k: 'tone', f: 784, d: 0.09, w: 'square', v: 0.22 }, { k: 'tone', f: 1046, d: 0.14, w: 'square', v: 0.2 }],
    podsOn: [{ k: 'tone', f: 587, d: 0.07, w: 'square', v: 0.2 }, { k: 'tone', f: 880, d: 0.07, w: 'square', v: 0.2 }, { k: 'tone', f: 1174, d: 0.12, w: 'square', v: 0.18 }, { k: 'tone', f: 110, d: 0.3, w: 'triangle', v: 0.05 }],
    podhum: [{ k: 'tone', f: 110, d: 0.16, w: 'triangle', v: 0.05 }],
    shieldOn: [{ k: 'sweep', f0: 330, f1: 990, d: 0.18, w: 'triangle', v: 0.2 }, { k: 'tone', f: 1320, d: 0.1, w: 'sine', v: 0.12 }],
    shieldPop: [{ k: 'noise', d: 0.12, v: 0.2 }, { k: 'sweep', f0: 880, f1: 180, d: 0.16, w: 'triangle', v: 0.24 }],
    beamOn: [{ k: 'tone', f: 659, d: 0.06, w: 'square', v: 0.2 }, { k: 'tone', f: 988, d: 0.06, w: 'square', v: 0.2 }, { k: 'sweep', f0: 494, f1: 1478, d: 0.16, w: 'sawtooth', v: 0.14 }],
    beamFire: [{ k: 'sweep', f0: 1400, f1: 500, d: 0.07, w: 'sawtooth', v: 0.16 }, { k: 'tone', f: 2093, d: 0.02, w: 'square', v: 0.07 }],
    bomb: [{ k: 'noise', d: 0.4, v: 0.5 }, { k: 'sweep', f0: 60, f1: 30, d: 0.45, w: 'triangle', v: 0.3 }, { k: 'sweep', f0: 900, f1: 120, d: 0.25, w: 'sawtooth', v: 0.2 }],
    dud: [{ k: 'tone', f: 330, d: 0.06, w: 'square', v: 0.14 }],
    tell: [{ k: 'tone', f: 1318, d: 0.05, w: 'square', v: 0.2 }, { k: 'tone', f: 1318, d: 0.05, w: 'square', v: 0.16 }],
    shrineOpen: [{ k: 'noise', d: 0.18, v: 0.2 }, { k: 'sweep', f0: 130, f1: 62, d: 0.2, w: 'triangle', v: 0.26 }],
    shrineShot: [{ k: 'sweep', f0: 420, f1: 190, d: 0.12, w: 'sawtooth', v: 0.2 }],
    shrineHit: [{ k: 'tone', f: 196, d: 0.05, w: 'square', v: 0.26 }],
    shrineBoom: [{ k: 'noise', d: 0.3, v: 0.4 }, { k: 'sweep', f0: 260, f1: 42, d: 0.26, w: 'triangle', v: 0.32 }],
    death: [{ k: 'noise', d: 0.5, v: 0.44 }, { k: 'sweep', f0: 460, f1: 32, d: 0.55, w: 'sawtooth', v: 0.34 }],
    respawn: [{ k: 'sweep', f0: 200, f1: 660, d: 0.2, w: 'triangle', v: 0.2 }],
    gate: [{ k: 'fanfare' }],
}

export const SFX_IDS = Object.keys(SFX)