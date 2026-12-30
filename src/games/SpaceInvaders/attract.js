// SPACE INVADERS attract layout — the single source of truth the shell draws
// from and attractcheck audits. Rule 6 (#365): one informational message at a
// time, cycling, nothing clipped. The old attract stacked "ATTRACT MODE" over
// "PRESS ANY KEY TO START" at once — a wall of text on the demo, plus the
// harness-y "ATTRACT MODE" label leaked onto the title screen.

import { cycleAttract } from '../../utils/attractLines.js'
import { GLYPH_H, GLYPH_ADV } from './font.js'

export const HOLD = 144

export const INFO_MSGS = [
    'ARROWS: MOVE',
    'SPACE: FIRE',
    'BLAST ALL INVADERS',
    'ONE SHOT ON SCREEN',
]

export const PRESS = 'PRESS ANY KEY TO START'
// #12665 — veil lifted 0.55 → 0.35 (the #6678 / #5589 move) so the demo
// fleet reads at near-arcade luminance; the shared attractcheck floor is 0.3
// ("the demo dims behind the text"), and the per-line prose wells in
// index.jsx carry the rest of the text separation.
export const DIM = 'rgba(0,0,0,0.35)'

// #6549 — the canvas speaks one pixel language: lines carry a 5x7 font size
// (a whole multiple of GLYPH_H) and estWidth reports the stamped width, so
// the prose wells fit the glyphs exactly instead of a smooth font's metrics.
const pxScale = (size) => Math.max(1, Math.round(size / GLYPH_H))

const fitSize = (text, w, max) => {
    const s = Math.max(1, Math.min(Math.floor(max / GLYPH_H), Math.floor((w * 0.92) / (GLYPH_ADV * text.length))))
    return s * GLYPH_H
}

export function attractFrame(tick, w, h) {
    const msg = cycleAttract(tick, INFO_MSGS, HOLD)
    const lines = [
        { text: 'SPACE INVADERS', x: w / 2, y: h * 0.26, size: fitSize('SPACE INVADERS', w, Math.floor(h * 0.16)), col: '#33ff33', glow: 0 },
        { text: msg, x: w / 2, y: h * 0.50, size: fitSize(msg, w, 17), col: '#cdd5df', glow: 0 },
        { text: PRESS, x: w / 2, y: h * 0.585, size: fitSize(PRESS, w, 18), col: '#ffd23f', glow: 0, blink: true },
    ]
    return lines.filter((l) => !l.blink || Math.floor(tick / 24) % 2 === 0)
}

export const estWidth = (l) => (l.text.length * GLYPH_ADV - 1) * pxScale(l.size)
