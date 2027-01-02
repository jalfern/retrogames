// JOUST (Williams, 1982) — the sound table. The cabinet's SFX had grain: a
// distinct growl, a wing-flap crash, an egg-tinkle. This build collapsed each
// event to one noise burst or one tone, which reads as a flat beep. Every
// event class now maps to a small RECIPE of voices (the AudioController
// primitives: tone / sweep / noise / fanfare / death) that index.jsx plays in
// order. Kept as pure data so scripts/joustcheck.mjs can pin the timbres in
// Node — the same contract as Tetris/music.js. A recipe is a list of voices:
//   { k:'tone',  f, d, w, v }   { k:'sweep', f0, f1, d, w, v }
//   { k:'noise', d, v }         { k:'fanfare' }   { k:'death' }
// No two event classes may share an identical recipe — the distinction is the
// whole point of the grain.

export const SFX = {
    // the lance meets a rider: a low wooden thock under a short rising growl
    joust: [
        { k: 'tone', f: 180, d: 0.05, w: 'square', v: 0.09 },
        { k: 'sweep', f0: 320, f1: 760, d: 0.13, w: 'sawtooth', v: 0.07 },
    ],
    // two mounts meet dead-even and bounce off each other (#13317): a dull
    // double thock — the joust's wooden thock with the rising growl taken
    // out, both notes low (the clash resolved into nothing)
    joustdraw: [
        { k: 'tone', f: 150, d: 0.05, w: 'square', v: 0.08 },
        { k: 'tone', f: 112, d: 0.07, w: 'square', v: 0.06 },
    ],
    // a foe smitten by lava / hand / crumble (+50): a sharper, shorter crack
    smite: [
        { k: 'tone', f: 520, d: 0.04, w: 'square', v: 0.07 },
        { k: 'sweep', f0: 480, f1: 240, d: 0.11, w: 'square', v: 0.06 },
    ],
    // the rider dies: the wing-flap crash — a noise burst under a falling thud
    death: [
        { k: 'noise', d: 0.22, v: 0.16 },
        { k: 'sweep', f0: 300, f1: 90, d: 0.2, w: 'triangle', v: 0.1 },
    ],
    // bank an egg: the egg-tinkle — two quick bright high notes
    'egg-get': [
        { k: 'tone', f: 880, d: 0.04, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 1320, d: 0.06, w: 'triangle', v: 0.07 },
    ],
    // an egg drops: one short dull plop
    'egg-drop': [
        { k: 'sweep', f0: 300, f1: 180, d: 0.06, w: 'triangle', v: 0.06 },
    ],
    // the shell splits: the low growl of the thing already inside (#10951 —
    // what cracks out is a hatchling, not a rider)
    hatch: [
        { k: 'sweep', f0: 150, f1: 70, d: 0.22, w: 'sawtooth', v: 0.09 },
    ],
    // the hatchling's chirp: two tiny high square notes — small, not worse
    // (distinct from the 1-up's ding: shorter, higher, quieter)
    hatchling: [
        { k: 'tone', f: 1568, d: 0.04, w: 'square', v: 0.05 },
        { k: 'tone', f: 2093, d: 0.05, w: 'square', v: 0.04 },
    ],
    // the pterodactyl's shriek (#10982): a hard RISING cry — two sawtooth
    // sweeps, the second an octave above the first. A cry, not a growl: it
    // climbs where every other threat sound falls.
    ptero: [
        { k: 'sweep', f0: 620, f1: 1240, d: 0.16, w: 'sawtooth', v: 0.08 },
        { k: 'sweep', f0: 930, f1: 1860, d: 0.12, w: 'sawtooth', v: 0.05 },
    ],
    // the riderless buzzard's wingfall: a rushing noise under a falling sweep
    // (the death crash is longer and lands lower — this one is a descent)
    mount: [
        { k: 'noise', d: 0.12, v: 0.08 },
        { k: 'sweep', f0: 900, f1: 420, d: 0.14, w: 'triangle', v: 0.06 },
    ],
    // the hatchling pop: a dry snap under a high blip
    hatchkill: [
        { k: 'noise', d: 0.04, v: 0.09 },
        { k: 'tone', f: 1975, d: 0.05, w: 'square', v: 0.06 },
    ],
    // a ledge crumbles under a rider: a short granular rumble
    crumble: [
        { k: 'noise', d: 0.16, v: 0.1 },
    ],
    // a wave clears: the fanfare
    clear: [
        { k: 'fanfare' },
    ],
    // a 1-up: a bright double ding
    oneup: [
        { k: 'tone', f: 1046, d: 0.06, w: 'square', v: 0.08 },
        { k: 'tone', f: 1568, d: 0.08, w: 'square', v: 0.07 },
    ],
    // game over: the descending dirge
    over: [
        { k: 'death' },
    ],
    // the troll's grip closes (#13198): a wet low grab — noise under a falling
    // sawtooth, shorter and lower than the death crash (the mount is caught,
    // not killed, yet)
    grip: [
        { k: 'noise', d: 0.1, v: 0.12 },
        { k: 'sweep', f0: 140, f1: 60, d: 0.18, w: 'sawtooth', v: 0.09 },
    ],
    // the grip breaks (#13198): a rising whoosh under a bright blip — the
    // only threat sound that CLIMBS like the ptero cry but lands on a note
    gripbreak: [
        { k: 'sweep', f0: 400, f1: 1100, d: 0.12, w: 'triangle', v: 0.07 },
        { k: 'tone', f: 1760, d: 0.05, w: 'square', v: 0.05 },
    ],
    // the wing-beat (#11056 rule 4): the most-frequent action in the game was
    // silent. A short soft whoosh per flap PRESS — quieter and drier than the
    // death crash (half the length, a third the volume), a falling triangle
    // under it like air moved by a wing.
    flap: [
        { k: 'noise', d: 0.05, v: 0.045 },
        { k: 'sweep', f0: 210, f1: 130, d: 0.06, w: 'triangle', v: 0.035 },
    ],
}

export const SFX_IDS = Object.keys(SFX)
