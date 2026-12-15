// TOYBOX GP — the sound table. The countdown beeps climb into the start horn;
// the lap chime resets with the clock; the turbo bolt zips up an arpeggio and
// returns with a blip; the walls scrape, the cars thud, the tile squeals
// under a drift. The win is the fanfare, the loss the dirge.
// Pure data — the shell plays recipes voice by voice.
//
// Recipes are lists of voices (the AudioController primitives):
//   { k:'tone',  f, d, w, v }   { k:'sweep', f0, f1, d, w, v }
//   { k:'noise', d, v }         { k:'fanfare' }   { k:'death' }

export const SFX = {
    // the select screen: a tick as the cards move, a chirp on the confirm
    pick: [
        { k: 'tone', f: 494, d: 0.04, w: 'square', v: 0.05 },
    ],
    select: [
        { k: 'tone', f: 660, d: 0.06, w: 'square', v: 0.08 },
        { k: 'tone', f: 990, d: 0.09, w: 'square', v: 0.07 },
    ],
    // the grid: three beeps climbing into the horn
    beep3: [
        { k: 'tone', f: 523, d: 0.1, w: 'square', v: 0.08 },
    ],
    beep2: [
        { k: 'tone', f: 659, d: 0.1, w: 'square', v: 0.08 },
    ],
    beep1: [
        { k: 'tone', f: 784, d: 0.12, w: 'square', v: 0.09 },
    ],
    // GO!: the start horn — a fifth that opens up
    go: [
        { k: 'tone', f: 880, d: 0.16, w: 'square', v: 0.09 },
        { k: 'tone', f: 1318, d: 0.22, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.06, v: 0.05 },
    ],
    // crossing the line: two rising chimes (the clock resets with them)
    lap: [
        { k: 'tone', f: 660, d: 0.07, w: 'square', v: 0.08 },
        { k: 'tone', f: 990, d: 0.12, w: 'square', v: 0.08 },
    ],
    // the rival crosses: a low acknowledgement blip, quieter
    rlap: [
        { k: 'tone', f: 330, d: 0.05, w: 'triangle', v: 0.04 },
    ],
    // the bolt grabbed: a zip up an arpeggio
    turbo: [
        { k: 'tone', f: 523, d: 0.05, w: 'square', v: 0.08 },
        { k: 'tone', f: 784, d: 0.05, w: 'square', v: 0.08 },
        { k: 'tone', f: 1046, d: 0.09, w: 'square', v: 0.09 },
        { k: 'sweep', f0: 400, f1: 1600, d: 0.12, w: 'sawtooth', v: 0.05 },
    ],
    // the bolt returns: a rising blip at the socket
    turboback: [
        { k: 'sweep', f0: 400, f1: 820, d: 0.09, w: 'triangle', v: 0.05 },
    ],
    // the wall bites: a gritty scrape
    scrape: [
        { k: 'noise', d: 0.07, v: 0.07 },
        { k: 'tone', f: 170, d: 0.04, w: 'sawtooth', v: 0.05 },
    ],
    // cars touch: a toy thud
    bump: [
        { k: 'tone', f: 120, d: 0.07, w: 'square', v: 0.1 },
        { k: 'noise', d: 0.05, v: 0.07 },
    ],
    // the tile lets go: a squeal under the drift
    drift: [
        { k: 'sweep', f0: 1100, f1: 700, d: 0.16, w: 'triangle', v: 0.045 },
        { k: 'noise', d: 0.05, v: 0.03 },
    ],
    // the flag: the fanfare
    win: [
        { k: 'fanfare' },
        { k: 'tone', f: 1568, d: 0.22, w: 'square', v: 0.08 },
    ],
    // the race is lost: the dirge
    lose: [
        { k: 'death' },
    ],
}

export const SFX_IDS = Object.keys(SFX)