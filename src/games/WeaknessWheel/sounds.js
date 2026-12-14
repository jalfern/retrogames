// WEAKNESS WHEEL sounds — every action has a voice, synthesized at runtime
// through the shared AudioController (no assets, nothing before the first
// gesture unlocks the context). Recipes are data: the shell walks them.

export const SFX = {
    jump: [{ k: 'sweep', f0: 240, f1: 520, d: 0.09, w: 'square', v: 0.2 }],
    fire: [{ k: 'sweep', f0: 920, f1: 240, d: 0.07, w: 'square', v: 0.24 }, { k: 'tone', f: 1400, d: 0.02, w: 'square', v: 0.1 }],
    slide: [{ k: 'noise', d: 0.16, v: 0.15 }],
    land: [{ k: 'noise', d: 0.05, v: 0.1 }],
    hit: [{ k: 'tone', f: 190, d: 0.05, w: 'square', v: 0.28 }],
    boom: [{ k: 'noise', d: 0.28, v: 0.4 }, { k: 'sweep', f0: 220, f1: 40, d: 0.24, w: 'triangle', v: 0.34 }],
    hurt: [{ k: 'sweep', f0: 320, f1: 90, d: 0.18, w: 'sawtooth', v: 0.28 }],
    death: [{ k: 'noise', d: 0.5, v: 0.46 }, { k: 'sweep', f0: 420, f1: 30, d: 0.55, w: 'sawtooth', v: 0.36 }],
    pickup: [{ k: 'tone', f: 660, d: 0.06, w: 'square', v: 0.22 }, { k: 'tone', f: 990, d: 0.09, w: 'square', v: 0.22 }],
    empty: [{ k: 'tone', f: 110, d: 0.04, w: 'square', v: 0.13 }],
    respawn: [{ k: 'sweep', f0: 180, f1: 640, d: 0.22, w: 'triangle', v: 0.2 }],
    gate: [{ k: 'fanfare' }],
}

export const SFX_IDS = Object.keys(SFX)