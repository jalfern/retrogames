// ARMOR OPTIONAL sounds — every action has a voice, synthesized at runtime
// through the shared AudioController (no assets, nothing before the first
// gesture unlocks the context). Recipes are data: the shell walks them.
// The strip is the signature sound: a rattle of loose plates over a falling
// pair of square-wave notes — the armor leaving is louder than the hit.

export const SFX = {
    jump: [{ k: 'sweep', f0: 210, f1: 540, d: 0.09, w: 'square', v: 0.14 }],
    throw: [{ k: 'fnoise', d: 0.1, v: 0.12, freq: 1500 }, { k: 'sweep', f0: 720, f1: 300, d: 0.1, w: 'triangle', v: 0.12 }],
    torchland: [{ k: 'tone', f: 138, d: 0.04, w: 'square', v: 0.1 }],
    pop: [{ k: 'sweep', f0: 440, f1: 90, d: 0.12, w: 'sawtooth', v: 0.18 }, { k: 'noise', d: 0.08, v: 0.16 }],
    strip: [
        { k: 'noise', d: 0.14, v: 0.22 },
        { k: 'tone', f: 196, d: 0.06, w: 'square', v: 0.2 },
        { k: 'tone', f: 147, d: 0.09, w: 'square', v: 0.18, delay: 0.06 },
    ],
    death: [{ k: 'noise', d: 0.4, v: 0.4 }, { k: 'sweep', f0: 420, f1: 30, d: 0.5, w: 'sawtooth', v: 0.3 }],
    clear: [{ k: 'fanfare' }],
    // slice 3: the act's cry — a war horn rising over a drum click (law 4:
    // the rampart quickens and the watches take the ledges)
    loopup: [
        { k: 'sweep', f0: 98, f1: 196, d: 0.4, w: 'sawtooth', v: 0.2 },
        { k: 'tone', f: 147, d: 0.22, w: 'square', v: 0.16, delay: 0.1 },
        { k: 'noise', d: 0.08, v: 0.1 },
    ],
    // slice 2: the bell's ring (a struck bronze partial pair over a click),
    // the gift's grab (a rising grab), and the shield taking one for the plates
    bell: [
        { k: 'tone', f: 1046, d: 0.3, w: 'sine', v: 0.2 },
        { k: 'tone', f: 1568, d: 0.22, w: 'sine', v: 0.1, delay: 0.01 },
        { k: 'noise', d: 0.04, v: 0.06 },
    ],
    pickup: [
        { k: 'tone', f: 523, d: 0.07, w: 'square', v: 0.15 },
        { k: 'tone', f: 659, d: 0.07, w: 'square', v: 0.15, delay: 0.07 },
        { k: 'tone', f: 784, d: 0.12, w: 'square', v: 0.17, delay: 0.14 },
    ],
    shieldpop: [
        { k: 'sweep', f0: 320, f1: 960, d: 0.12, w: 'square', v: 0.16 },
        { k: 'noise', d: 0.06, v: 0.1 },
    ],
    over: [
        { k: 'tone', f: 294, d: 0.16, w: 'square', v: 0.2 },
        { k: 'tone', f: 233, d: 0.16, w: 'square', v: 0.2, delay: 0.18 },
        { k: 'tone', f: 155, d: 0.3, w: 'square', v: 0.22, delay: 0.36 },
    ],
}

export const SFX_IDS = Object.keys(SFX)