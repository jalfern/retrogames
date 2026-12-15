// THE AUTOBATTLE — the sound (#7427). Everything synthesized at runtime via
// audioController (no assets): the board's clack, the jump's whoosh, the
// clash's ring, the blow's thud, the possession's flip, the snap's tear.

import { audioController } from '../../utils/AudioController.js'

export function playWorldStep() {
  audioController.playTone(180, 0.05, 'square', 0.12)
}

export function playSnap() {
  audioController.playTone(90, 0.5, 'sawtooth', 0.2)
  audioController.playSweep(120, 640, 0.4, 'triangle', 0.15)
}

export function playJump() {
  audioController.playSweep(300, 520, 0.14, 'triangle', 0.14)
}

export function playLand() {
  audioController.playNoise(0.06, 0.1)
}

export function playClash(first) {
  audioController.playTone(first === 'light' ? 660 : 330, 0.16, 'square', 0.18)
  audioController.playNoise(0.1, 0.08)
}

export function playBlow(side) {
  audioController.playNoise(0.09, 0.16)
  audioController.playTone(side === 'light' ? 220 : 160, 0.1, 'sawtooth', 0.14)
}

export function playPossess() {
  audioController.playSweep(220, 880, 0.6, 'triangle', 0.22)
  audioController.playTone(1046, 0.3, 'square', 0.14, 0.1)
}

export function playOver() {
  audioController.playSweep(440, 110, 0.8, 'triangle', 0.2)
}

// The roster swap (slice 3): a mechanical clack plus a rising blip when the
// rook answers, a falling one when the knight returns.
export function playToggle(toRook) {
  audioController.playNoise(0.05, 0.12)
  if (toRook) audioController.playSweep(220, 660, 0.18, 'square', 0.14)
  else audioController.playSweep(660, 220, 0.18, 'square', 0.14)
}