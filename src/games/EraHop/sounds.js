// ERA HOP sounds — synthesized recipes played through the shared
// AudioController (no assets, nothing before the first user gesture).
// The biplane plods (low square blips); the jet barks (higher, with a crack);
// the hop itself is a rising saw into a fanfare.

export const SFX = {
  shot1: [
    { k: 'tone', f: 190, d: 0.07, w: 'square', v: 0.10 },
    { k: 'noise', d: 0.03, v: 0.05 },
  ],
  shot2: [
    { k: 'sweep', f0: 480, f1: 300, d: 0.05, w: 'square', v: 0.08 },
    { k: 'noise', d: 0.04, v: 0.07 },
  ],
  // PHOENIX YEARS (#7476 #1): the guns spit flame — higher than the jet's
  // bark, with a longer crack.
  shot3: [
    { k: 'sweep', f0: 640, f1: 380, d: 0.06, w: 'square', v: 0.08 },
    { k: 'noise', d: 0.06, v: 0.08 },
  ],
  kill: [
    { k: 'noise', d: 0.14, v: 0.16 },
    { k: 'sweep', f0: 320, f1: 70, d: 0.2, w: 'sawtooth', v: 0.10 },
  ],
  death: [{ k: 'death' }],
  wave: [
    { k: 'tone', f: 440, d: 0.09, w: 'square', v: 0.09 },
    { k: 'tone', f: 660, d: 0.12, w: 'square', v: 0.09, delay: 0.09 },
  ],
  ring: [
    { k: 'sweep', f0: 220, f1: 660, d: 0.4, w: 'sine', v: 0.10 },
    { k: 'tone', f: 880, d: 0.2, w: 'sine', v: 0.06, delay: 0.35 },
  ],
  transform: [
    { k: 'sweep', f0: 160, f1: 980, d: 0.55, w: 'sawtooth', v: 0.12 },
    { k: 'fanfare' },
  ],
  gameover: [
    { k: 'sweep', f0: 400, f1: 60, d: 0.8, w: 'triangle', v: 0.12 },
  ],
  // #7476 item 5 — the extra ship: a rising three-note gift.
  extra: [
    { k: 'tone', f: 523, d: 0.08, w: 'square', v: 0.09 },
    { k: 'tone', f: 659, d: 0.08, w: 'square', v: 0.09, delay: 0.08 },
    { k: 'tone', f: 784, d: 0.16, w: 'square', v: 0.09, delay: 0.16 },
  ],
}