// KARATEKA — the sound table. Punches land as a low wooden thock under a
// crack; kicks are a deeper whoosh; throws are a hard thud with a gasp of
// grunt; the guard rings a short steel clink. Deaths read as a falling thud,
// the win as the fanfare, the fall as a long doppler sweep. Pure data —
// scripts/karatekacheck.mjs pins the timbres in Node.
//
// Recipes are lists of voices (the AudioController primitives):
//   { k:'tone',  f, d, w, v }   { k:'sweep', f0, f1, d, w, v }
//   { k:'noise', d, v }         { k:'fanfare' }   { k:'death' }

export const SFX = {
    // the punch lands: a thock under a rising crack
    punch: [
        { k: 'tone', f: 140, d: 0.05, w: 'square', v: 0.1 },
        { k: 'sweep', f0: 320, f1: 720, d: 0.09, w: 'sawtooth', v: 0.06 },
    ],
    // the kick lands: a deeper, heavier whoosh
    kick: [
        { k: 'tone', f: 90, d: 0.06, w: 'triangle', v: 0.12 },
        { k: 'sweep', f0: 240, f1: 560, d: 0.14, w: 'sawtooth', v: 0.08 },
    ],
    // the throw lands: a hard thud + a short descending gasps of breath
    throw: [
        { k: 'tone', f: 70, d: 0.09, w: 'triangle', v: 0.13 },
        { k: 'noise', d: 0.08, v: 0.08 },
    ],
    // a blocked swing: the guard rings — one short steel clink
    block: [
        { k: 'tone', f: 1300, d: 0.04, w: 'square', v: 0.07 },
        { k: 'tone', f: 880, d: 0.06, w: 'triangle', v: 0.05 },
    ],
    // whiffing: a thin air whoosh, no hit
    whiff: [
        { k: 'noise', d: 0.05, v: 0.05 },
    ],
    // the enforcer is down: the impact under a short release sweep
    ko: [
        { k: 'noise', d: 0.12, v: 0.11 },
        { k: 'sweep', f0: 300, f1: 160, d: 0.16, w: 'sawtooth', v: 0.07 },
    ],
    // Akira is hurt: a low thud under a falling thud
    hurt: [
        { k: 'tone', f: 100, d: 0.07, w: 'square', v: 0.1 },
        { k: 'sweep', f0: 220, f1: 90, d: 0.13, w: 'sawtooth', v: 0.07 },
    ],
    // the crumble take: falling rock — granular rumble
    fall: [
        { k: 'noise', d: 0.28, v: 0.12 },
        { k: 'sweep', f0: 400, f1: 60, d: 0.3, w: 'triangle', v: 0.08 },
    ],
    // the far ledge: the fanfare
    win: [
        { k: 'fanfare' },
        { k: 'tone', f: 1568, d: 0.22, w: 'square', v: 0.08 },
    ],
    // the duel lost: the death dirge
    lose: [
        { k: 'death' },
    ],
    // the banner: one rising clear tone
    banner: [
        { k: 'sweep', f0: 330, f1: 660, d: 0.16, w: 'triangle', v: 0.07 },
    ],
}

export const SFX_IDS = Object.keys(SFX)
