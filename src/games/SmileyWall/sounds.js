// THE SMILEY WALL — the cabinet's voice. Every sound is synthesized at
// runtime through the shared AudioController; the "digitized voice" of the
// original becomes a square-wave syllable synth — flat rhythm, stepped pitch,
// no vowels to fool anyone. SFX recipes and voice phrases share ONE shape
// ({k:'tone'|'sweep'|'noise', ...}) so the shell's single player drives both.

const phrase = (pairs, v = 0.085) => {
    // pairs: [freq, dur] — 0 freq is a rest; delays are accumulated here so
    // the shell can play the recipe with one pass
    let delay = 0
    return pairs.map(([f, d]) => {
        const note = { k: 'tone', f: f || 0, d, w: 'square', v, delay: Number(delay.toFixed(3)) }
        delay += d + 0.015
        return note
    })
}

export const SFX = {
    shot: [{ k: 'tone', f: 880, d: 0.05, w: 'square', v: 0.1 }],
    wallBreak: [{ k: 'noise', d: 0.08, v: 0.09 }, { k: 'sweep', f0: 300, f1: 80, d: 0.1, w: 'square', v: 0.07 }],
    robotDie: [{ k: 'sweep', f0: 620, f1: 100, d: 0.15, w: 'square', v: 0.09 }, { k: 'noise', d: 0.1, v: 0.07 }],
    spawn: [{ k: 'tone', f: 440, d: 0.05, w: 'square', v: 0.06 }, { k: 'tone', f: 660, d: 0.05, w: 'square', v: 0.06, delay: 0.06 }],
    eshot: [{ k: 'tone', f: 220, d: 0.06, w: 'sawtooth', v: 0.06 }],
    ottoSpawn: [{ k: 'sweep', f0: 130, f1: 40, d: 0.5, w: 'square', v: 0.09 }],
    death: [{ k: 'death' }],
    mazeClear: [{ k: 'fanfare' }],
    gameOver: [
        { k: 'tone', f: 200, d: 0.3, w: 'square', v: 0.09 },
        { k: 'tone', f: 150, d: 0.3, w: 'square', v: 0.09, delay: 0.3 },
        { k: 'tone', f: 100, d: 0.5, w: 'square', v: 0.09, delay: 0.6 },
    ],
}

// the voice lines, in the order the cabinet says them
export const VOICES = {
    danger: phrase([[320, 0.09], [360, 0.09], [320, 0.09], [360, 0.09], [320, 0.09], [400, 0.16]]),
    coming: phrase([[280, 0.07], [300, 0.07], [260, 0.07], [240, 0.07], [260, 0.07], [280, 0.07], [300, 0.07], [320, 0.1], [300, 0.1], [280, 0.14]]),
    otto: phrase([[500, 0.1], [450, 0.08], [400, 0.08], [350, 0.1], [300, 0.1], [250, 0.16]]),
    taunt: phrase([[300, 0.08], [320, 0.08], [280, 0.08], [300, 0.08], [340, 0.08], [360, 0.08], [320, 0.13]]),
    why: phrase([[260, 0.1], [240, 0.1], [280, 0.08], [300, 0.08], [260, 0.08], [240, 0.08], [220, 0.1], [200, 0.15]]),
    victory: phrase([[400, 0.08], [440, 0.08], [480, 0.08], [520, 0.22]]),
}

export const VOICE_TEXT = {
    danger: 'DANGER! DANGER!',
    coming: 'ANOTHER ROBOT... COMING THROUGH!',
    otto: "I'M EVIL OTTO!",
    taunt: 'COME AND GET ME!',
    why: 'WHY DO YOU KEEP PLAYING?',
    victory: 'VICTORY!',
}