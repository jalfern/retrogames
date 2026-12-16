// SAVE THE FAMILIES — the sound. Everything synthesized at runtime through the
// shared AudioController (no assets, and nothing plays before the first user
// gesture unlocks the context — App.jsx owns that gate).
//
// The palette of the room: a dry blip per bolt, a pop per falling GLOOM, a
// rescue arpeggio that RISES with the multiplier (the streak you can hear),
// the named dread — a falling sting plus noise when a rescue is lost — and a
// long slide for the hero's own fall.

import { audioController } from '../../utils/AudioController'

const at = audioController

export function sfxShoot() {
    at.playSweep(1150, 850, 0.05, 'square', 0.025)
}

export function sfxKill() {
    at.playNoise(0.07, 0.07)
    at.playSweep(420, 180, 0.09, 'triangle', 0.05)
}

export function sfxRescue(mult = 1) {
    // the arpeggio climbs with the multiplier — the streak becomes audible
    const base = 392 + Math.min(mult, 9) * 28
    at.playTone(base, 0.09, 'square', 0.05)
    at.playTone(base * 1.26, 0.09, 'square', 0.05, 0.07)
    at.playTone(base * 1.5, 0.14, 'square', 0.06, 0.14)
}

export function sfxKinLost() {
    // the room's flash, heard: a fall, then the noise of the dark closing in
    at.playSweep(520, 110, 0.4, 'sawtooth', 0.06)
    at.playNoise(0.3, 0.09, 0.05)
    at.playTone(98, 0.35, 'triangle', 0.05, 0.1)
}

export function sfxDeath() {
    at.playSweep(700, 90, 0.55, 'sawtooth', 0.07)
    at.playNoise(0.4, 0.12, 0.08)
}

export function sfxClear() {
    const base = 523
    at.playTone(base, 0.12, 'square', 0.05)
    at.playTone(base * 1.26, 0.12, 'square', 0.05, 0.1)
    at.playTone(base * 1.5, 0.12, 'square', 0.05, 0.2)
    at.playTone(base * 2, 0.22, 'square', 0.06, 0.3)
}

export function sfxRound() {
    at.playTone(330, 0.09, 'triangle', 0.05)
    at.playTone(440, 0.14, 'triangle', 0.05, 0.08)
}

export function sfxSpawn() {
    at.playTone(110, 0.09, 'sine', 0.05)
    at.playNoise(0.05, 0.03)
}

export function sfxReenter() {
    // the door: a soft two-note knock — someone new slipped in
    at.playTone(294, 0.07, 'triangle', 0.04)
    at.playTone(392, 0.1, 'triangle', 0.04, 0.09)
}

export function sfxClink() {
    at.playTone(1600, 0.02, 'square', 0.012)
}

export function sfxEat() {
    // the metallic tick — the plate eats the bolt. Not the splat: the sound
    // of "why didn't that die", so the player hears the law before they read it.
    at.playTone(2350, 0.035, 'square', 0.032)
    at.playTone(3140, 0.025, 'square', 0.018, 0.012)
    at.playNoise(0.02, 0.015)
}

export function sfxCrack() {
    // the shell takes the bolt — a dry brittle snap, lower and fuller than
    // the plate's metallic tick: "it broke, not bounced". The kill lands after.
    at.playNoise(0.06, 0.07)
    at.playSweep(760, 320, 0.08, 'square', 0.045)
}

export function sfxBlink() {
    // the departure and the arrival — a warble that falls, then a soft snap
    // up where it landed. The room's eye is yanked across it in one beat.
    at.playSweep(880, 240, 0.1, 'sine', 0.035)
    at.playNoise(0.04, 0.03)
    at.playSweep(320, 1250, 0.09, 'sine', 0.03, null, 0.06)
}

export function sfxFuse() {
    // the wind-up you can hear: a slow rise through the whole window — the
    // outrun time, audible. When it stops, the ring lands.
    at.playSweep(200, 1500, 0.9, 'sawtooth', 0.026)
}

export function sfxBoom() {
    // THE RING: noise, a low body, and the room's shake you can hear — the
    // loudest thing in the house since a rescue was lost.
    at.playNoise(0.32, 0.13)
    at.playSweep(180, 42, 0.4, 'triangle', 0.085)
    at.playTone(58, 0.3, 'sine', 0.075, 0.02)
}

export function sfxStart() {
    at.playTone(262, 0.1, 'square', 0.05)
    at.playTone(330, 0.1, 'square', 0.05, 0.09)
    at.playTone(392, 0.1, 'square', 0.05, 0.18)
    at.playTone(523, 0.2, 'square', 0.06, 0.27)
}