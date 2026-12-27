// ARMOR OPTIONAL sounds — every action has a voice, synthesized at runtime
// through the shared AudioController (no assets, nothing before the first
// gesture unlocks the context). Recipes are data: the shell walks them.
// The strip is the signature sound: a rattle of loose plates over a falling
// pair of square-wave notes — the armor leaving is louder than the hit.

export const SFX = {
    jump: [{ k: 'sweep', f0: 210, f1: 540, d: 0.09, w: 'square', v: 0.14 }],
    throw: [{ k: 'fnoise', d: 0.1, v: 0.12, freq: 1500 }, { k: 'sweep', f0: 720, f1: 300, d: 0.1, w: 'triangle', v: 0.12 }],
    torchland: [{ k: 'tone', f: 138, d: 0.04, w: 'square', v: 0.1 }],
    // the gift's settle (#8142 item 4): a soft upper partial, quieter than the
    // torch's landing — the drop's last beat before the pickup's own voice
    iconland: [{ k: 'tone', f: 208, d: 0.05, w: 'triangle', v: 0.08 }],
    pop: [{ k: 'sweep', f0: 440, f1: 90, d: 0.12, w: 'sawtooth', v: 0.18 }, { k: 'noise', d: 0.08, v: 0.16 }],
    // scout round 2 (#12051): the soul's landing — a pale rising fifth over a
    // held low tone, quieter than the pop that opened the beat
    soulrise: [
        { k: 'sweep', f0: 660, f1: 990, d: 0.22, w: 'sine', v: 0.1 },
        { k: 'tone', f: 132, d: 0.18, w: 'triangle', v: 0.08 },
    ],
    strip: [
        { k: 'noise', d: 0.14, v: 0.22 },
        { k: 'tone', f: 196, d: 0.06, w: 'square', v: 0.2 },
        { k: 'tone', f: 147, d: 0.09, w: 'square', v: 0.18, delay: 0.06 },
    ],
    death: [{ k: 'noise', d: 0.4, v: 0.4 }, { k: 'sweep', f0: 420, f1: 30, d: 0.5, w: 'sawtooth', v: 0.3 }],
    // the collapse's own voices (#7505): the thud when the stagger lands, and
    // the peel — the strip rattle dropped a register darker, the plates leaving
    // mid-fall rather than mid-run
    deathland: [
        { k: 'tone', f: 66, d: 0.09, w: 'sine', v: 0.26 },
        { k: 'noise', d: 0.05, v: 0.1 },
    ],
    deathstrip: [
        { k: 'noise', d: 0.15, v: 0.24 },
        { k: 'tone', f: 165, d: 0.07, w: 'square', v: 0.2 },
        { k: 'tone', f: 110, d: 0.12, w: 'square', v: 0.18, delay: 0.07 },
    ],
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
    // the polish pass: the pot's dry crack — clay shards over a low thud,
    // one step quieter than the bell's break (the pot is smaller, the
    // walkway carries it)
    potbreak: [
        { k: 'noise', d: 0.08, v: 0.18 },
        { k: 'tone', f: 165, d: 0.05, w: 'square', v: 0.13 },
        { k: 'tone', f: 110, d: 0.08, w: 'square', v: 0.11, delay: 0.05 },
    ],
    // slice 19: the secret's break — stone over mortar. The pot's dry crack
    // dropped a register deeper and a shade rougher: the niche is bigger than
    // the pot and it lives in the WALL, so the crack carries a stone tail and
    // the shard cache lands as two cool upper partials (the find, not the fall)
    secretbreak: [
        { k: 'noise', d: 0.1, v: 0.2 },
        { k: 'tone', f: 131, d: 0.06, w: 'square', v: 0.15 },
        { k: 'tone', f: 98, d: 0.1, w: 'square', v: 0.13, delay: 0.05 },
        { k: 'tone', f: 659, d: 0.07, w: 'triangle', v: 0.09, delay: 0.09 },
        { k: 'tone', f: 880, d: 0.1, w: 'triangle', v: 0.08, delay: 0.15 },
    ],
    over: [
        { k: 'tone', f: 294, d: 0.16, w: 'square', v: 0.2 },
        { k: 'tone', f: 233, d: 0.16, w: 'square', v: 0.2, delay: 0.18 },
        { k: 'tone', f: 155, d: 0.3, w: 'square', v: 0.22, delay: 0.36 },
    ],
    // slice 5: the keeper's yard — stone, ember and bone
    gate: [
        { k: 'noise', d: 0.18, v: 0.3 },
        { k: 'sweep', f0: 130, f1: 36, d: 0.3, w: 'sawtooth', v: 0.26 },
        { k: 'tone', f: 62, d: 0.24, w: 'square', v: 0.2, delay: 0.04 },
    ],
    keeperhit: [
        { k: 'noise', d: 0.05, v: 0.16 },
        { k: 'tone', f: 196, d: 0.05, w: 'square', v: 0.14 },
    ],
    keeperbreak: [
        { k: 'noise', d: 0.25, v: 0.34 },
        { k: 'sweep', f0: 320, f1: 60, d: 0.3, w: 'sawtooth', v: 0.24 },
        { k: 'tone', f: 147, d: 0.12, w: 'square', v: 0.18, delay: 0.08 },
        { k: 'tone', f: 110, d: 0.16, w: 'square', v: 0.16, delay: 0.18 },
    ],
    revive: [
        { k: 'sweep', f0: 70, f1: 330, d: 0.35, w: 'sawtooth', v: 0.22 },
        { k: 'tone', f: 220, d: 0.14, w: 'square', v: 0.14, delay: 0.12 },
        { k: 'noise', d: 0.1, v: 0.08 },
    ],
    keeperdown: [
        { k: 'noise', d: 0.3, v: 0.36 },
        { k: 'sweep', f0: 240, f1: 40, d: 0.45, w: 'sawtooth', v: 0.28 },
        { k: 'tone', f: 82, d: 0.3, w: 'square', v: 0.2, delay: 0.1 },
    ],
    bonethrow: [
        { k: 'fnoise', d: 0.08, v: 0.1, freq: 2200 },
        { k: 'sweep', f0: 500, f1: 900, d: 0.08, w: 'triangle', v: 0.1 },
    ],
    boneland: [
        { k: 'tone', f: 174, d: 0.04, w: 'square', v: 0.12 },
        { k: 'noise', d: 0.03, v: 0.1 },
    ],
    bonehit: [
        { k: 'noise', d: 0.06, v: 0.2 },
        { k: 'tone', f: 311, d: 0.05, w: 'square', v: 0.14 },
    ],
    // slice 11: the bound's three beats — the coil's wind (a low ratchet
    // click under a held note), the bound's rise (a short heavy sweep over
    // the launch), and the landing's thud (the heaviest footfall on the
    // rampart: the bound falls back under its own pure-solution arc)
    coil: [
        { k: 'sweep', f0: 88, f1: 132, d: 0.06, w: 'square', v: 0.09 },
        { k: 'noise', d: 0.03, v: 0.06 },
    ],
    leap: [
        { k: 'sweep', f0: 150, f1: 420, d: 0.13, w: 'triangle', v: 0.13 },
        { k: 'noise', d: 0.05, v: 0.08 },
    ],
    leapland: [
        { k: 'tone', f: 78, d: 0.09, w: 'sine', v: 0.24 },
        { k: 'noise', d: 0.06, v: 0.14 },
    ],
    // slice 17: the shrike's fall — a tearing screech over the wind's cut
    // (the sky kind's voice: higher and thinner than the pop's slam)
    shrikedie: [
        { k: 'sweep', f0: 880, f1: 220, d: 0.16, w: 'sawtooth', v: 0.16 },
        { k: 'fnoise', d: 0.07, v: 0.12, freq: 2400 },
    ],
    // slice 18: the husk's voices — struck IRON, not stone. The keeper's
    // chip is masonry; the suit's bite is a hollow plate ring (a fifth
    // above, thin — nothing inside to absorb it), the charge is a grinding
    // sweep under the dust, and the fall is iron hitting iron one last
    // time: the heaviest register on the rampart, and the only colossus
    // whose fall carries no fire.
    huskhit: [
        { k: 'noise', d: 0.04, v: 0.14 },
        { k: 'tone', f: 247, d: 0.07, w: 'square', v: 0.13 },
        { k: 'tone', f: 370, d: 0.05, w: 'square', v: 0.07, delay: 0.01 },
    ],
    huskcharge: [
        { k: 'sweep', f0: 60, f1: 150, d: 0.22, w: 'sawtooth', v: 0.2 },
        { k: 'noise', d: 0.12, v: 0.16 },
    ],
    huskdown: [
        { k: 'noise', d: 0.3, v: 0.34 },
        { k: 'sweep', f0: 200, f1: 36, d: 0.4, w: 'sawtooth', v: 0.26 },
        { k: 'tone', f: 74, d: 0.26, w: 'square', v: 0.18, delay: 0.08 },
    ],
}

export const SFX_IDS = Object.keys(SFX)