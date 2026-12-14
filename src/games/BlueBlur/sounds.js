// BLUE BLUR sounds — every recipe plays through audioController only
// (playTone / playSweep / playNoise / playFanfare / playDeath). Nothing is
// sampled; the whole cabinet is synthesized. The acceleration hiss is the
// soft noise tick the shell fires as speed thresholds are crossed.

export const SFX = {
    ring: [
        { k: 'tone', f: 1568, d: 0.05, w: 'square', v: 0.055 },
        { k: 'tone', f: 2093, d: 0.09, w: 'square', v: 0.055, delay: 0.05 },
    ],
    scatter: [
        { k: 'sweep', f0: 1600, f1: 300, d: 0.22, w: 'square', v: 0.06 },
        { k: 'noise', d: 0.12, v: 0.06 },
    ],
    jump: [{ k: 'sweep', f0: 380, f1: 820, d: 0.11, w: 'triangle', v: 0.08 }],
    land: [{ k: 'noise', d: 0.04, v: 0.07 }],
    hit: [
        { k: 'sweep', f0: 800, f1: 180, d: 0.2, w: 'square', v: 0.08 },
        { k: 'noise', d: 0.1, v: 0.08 },
    ],
    stomp: [
        { k: 'sweep', f0: 500, f1: 140, d: 0.09, w: 'square', v: 0.08 },
        { k: 'noise', d: 0.05, v: 0.06 },
    ],
    draft: [{ k: 'sweep', f0: 180, f1: 900, d: 0.3, w: 'sawtooth', v: 0.045 }],
    accel: [{ k: 'noise', d: 0.05, v: 0.022 }],
    loopEnter: [{ k: 'sweep', f0: 240, f1: 700, d: 0.18, w: 'triangle', v: 0.07 }],
    loopClear: [
        { k: 'tone', f: 1046, d: 0.07, w: 'square', v: 0.06 },
        { k: 'tone', f: 1318, d: 0.07, w: 'square', v: 0.06, delay: 0.07 },
        { k: 'tone', f: 1568, d: 0.14, w: 'square', v: 0.07, delay: 0.14 },
    ],
    loopFail: [{ k: 'sweep', f0: 600, f1: 160, d: 0.28, w: 'triangle', v: 0.07 }],
    goal: [{ k: 'fanfare' }],
    death: [{ k: 'death' }],
    gameOver: [{ k: 'death' }],
}
