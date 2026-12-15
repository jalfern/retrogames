// CHAIN REACTION sounds — every action has a voice, synthesized at runtime
// through the shared AudioController (no assets, nothing before the first
// gesture unlocks the context). Recipes are data: the shell walks them.
// The pop pitch climbs one step per chain — the classic's rising ladder.

export const SFX = {
    move: [{ k: 'tone', f: 660, d: 0.025, w: 'square', v: 0.05 }],
    turn: [{ k: 'tone', f: 880, d: 0.035, w: 'square', v: 0.07 }],
    land: [{ k: 'noise', d: 0.05, v: 0.1 }, { k: 'tone', f: 150, d: 0.07, w: 'sine', v: 0.12 }],
    hold: [{ k: 'tone', f: 587, d: 0.045, w: 'square', v: 0.09 }],
    pop1: [{ k: 'tone', f: 330, d: 0.08, w: 'square', v: 0.14 }, { k: 'noise', d: 0.05, v: 0.08 }],
    pop2: [{ k: 'tone', f: 392, d: 0.08, w: 'square', v: 0.15 }, { k: 'noise', d: 0.05, v: 0.08 }],
    pop3: [{ k: 'tone', f: 466, d: 0.09, w: 'square', v: 0.16 }, { k: 'noise', d: 0.05, v: 0.09 }],
    pop4: [{ k: 'tone', f: 554, d: 0.09, w: 'square', v: 0.17 }, { k: 'noise', d: 0.06, v: 0.09 }],
    pop5: [{ k: 'tone', f: 659, d: 0.1, w: 'square', v: 0.18 }, { k: 'noise', d: 0.06, v: 0.1 }],
    pop6: [{ k: 'tone', f: 784, d: 0.11, w: 'square', v: 0.2 }, { k: 'noise', d: 0.07, v: 0.11 }],
    chain: [{ k: 'sweep', f0: 420, f1: 940, d: 0.16, w: 'square', v: 0.12 }],
    bigchain: [{ k: 'fanfare' }],
    send: [{ k: 'tone', f: 196, d: 0.06, w: 'square', v: 0.09 }, { k: 'tone', f: 262, d: 0.09, w: 'square', v: 0.09 }],
    stone: [{ k: 'noise', d: 0.09, v: 0.12 }, { k: 'tone', f: 88, d: 0.13, w: 'sine', v: 0.16 }],
    topout: [{ k: 'sweep', f0: 520, f1: 70, d: 0.5, w: 'sawtooth', v: 0.16 }],
    win: [{ k: 'tone', f: 523, d: 0.09, w: 'square', v: 0.18 }, { k: 'tone', f: 659, d: 0.09, w: 'square', v: 0.18 }, { k: 'tone', f: 784, d: 0.16, w: 'square', v: 0.2 }],
    lose: [{ k: 'sweep', f0: 400, f1: 120, d: 0.4, w: 'triangle', v: 0.16 }],
}

export const SFX_IDS = Object.keys(SFX)
