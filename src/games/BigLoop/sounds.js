// BIG LOOP sounds — the synthesized cabinet. Every action has a voice:
// shots, kills, hurts, skyrings, the loop's whoosh, the boss's horn, the
// ring-clear jingle. All through AudioController; no assets, no unlock needed
// before the first user gesture (App.jsx owns the AudioContext).

import { audioController } from '../../utils/AudioController.js'

let lastShot = 0

export function sfxShoot() {
    const now = performance.now()
    if (now - lastShot < 60) return // cap the machine-gun blizzard
    lastShot = now
    audioController.playSweep(880, 220, 0.09, 'square', 0.06)
    audioController.playTone(1760, 0.04, 'square', 0.03)
}

export function sfxKill() {
    audioController.playNoise(0.18, 0.16)
    audioController.playSweep(440, 60, 0.22, 'sawtooth', 0.09)
}

export function sfxHurt() {
    audioController.playSweep(300, 40, 0.5, 'sawtooth', 0.14)
    audioController.playNoise(0.3, 0.12)
}

export function sfxRing() {
    audioController.playTone(1046, 0.07, 'triangle', 0.09)
    audioController.playTone(1318, 0.07, 'triangle', 0.09, 0.07)
    audioController.playTone(1568, 0.12, 'triangle', 0.1, 0.14)
}

export function sfxPower() {
    // the spread orb: a rising three-note fan — the gun opening up
    audioController.playTone(659, 0.08, 'square', 0.08)
    audioController.playTone(988, 0.08, 'square', 0.08, 0.08)
    audioController.playTone(1318, 0.16, 'square', 0.09, 0.16)
}

export function sfxLoop() {
    // the whoosh of entering the big loop: filtered noise rising then falling
    audioController.playFilteredNoise(1.1, 0.14, 900)
    audioController.playSweep(120, 480, 0.55, 'triangle', 0.07)
    audioController.playSweep(480, 90, 0.55, 'triangle', 0.06, null, 0.55)
}

export function sfxBoss() {
    // THE LONG's horn: a low brass-ish call with an octave shadow
    audioController.playTone(73, 0.6, 'sawtooth', 0.12)
    audioController.playTone(146, 0.6, 'sawtooth', 0.07, 0.05)
    audioController.playTone(58, 0.8, 'square', 0.08, 0.15)
}

export function sfxWisp() {
    // RING TWO's wisp let-off (#7599): a thin glass ping — a high sine with a
    // shimmering octave above it, light as the foe that fires it.
    audioController.playTone(2350, 0.09, 'sine', 0.06)
    audioController.playTone(3520, 0.14, 'sine', 0.03, 0.03)
}

export function sfxAnvil() {
    // RING THREE's anvil volley (#7599): an iron strike — a noise transient
    // over a low square thud with an octave shadow, heavy as the shells.
    audioController.playNoise(0.08, 0.1)
    audioController.playTone(96, 0.16, 'square', 0.09)
    audioController.playTone(192, 0.1, 'square', 0.04, 0.01)
}

export function sfxEnrage() {
    // THE LONG's enrage roar (#7711): the boss horn torn downward — a
    // dissonant sawtooth dive with a square shadow under a noise growl. The
    // voice of the cadence tightening: you hear the fight change, not just
    // see the serpent redden.
    audioController.playSweep(220, 55, 0.5, 'sawtooth', 0.13)
    audioController.playTone(110, 0.45, 'square', 0.07, 0.05)
    audioController.playNoise(0.4, 0.1)
}

export function sfxClear() {
    const notes = [523, 659, 784, 1046, 1318]
    notes.forEach((f, i) => audioController.playTone(f, 0.16, 'square', 0.08, i * 0.11))
    audioController.playTone(1568, 0.5, 'triangle', 0.09, notes.length * 0.11)
}

export function sfxGameover() {
    const notes = [392, 330, 262, 196]
    notes.forEach((f, i) => audioController.playTone(f, 0.3, 'triangle', 0.1, i * 0.24))
}