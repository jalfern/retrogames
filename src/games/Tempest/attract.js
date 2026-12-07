// TEMPEST attract layout — the single source of truth the shell draws from
// and attractcheck audits. Rule 6 (#365): one informational message at a
// time, cycling, nothing clipped. The old attract stacked the tagline over the
// cycling rules message at a fixed offset; the tagline is now the first stop
// in the cycle.

import { cycleAttract } from '../../utils/attractLines.js'
import { WATCH_ATTRACT_HINT } from '../../utils/watch.js'

export const HOLD = 144

export const INFO_MSGS = [
    'ATARI 1981 · VECTOR CLASSIC',
    'SLIDE THE RIM · FIRE DOWN',
    'NOTHING REACHES THE RIM',
    'EDGE SHOTS PIERCE FACES',
]

export const PRESS = 'PRESS ANY KEY TO START'
export const DIM = 'rgba(3,4,12,0.55)'

const CHAR_EM = 0.6

const fitSize = (text, w, max) => Math.max(9, Math.min(max, Math.floor((w * 0.92) / (CHAR_EM * text.length))))

export function attractFrame(tick, w, h, hi = 0) {
    const msg = cycleAttract(tick, INFO_MSGS, HOLD)
    const title = 'TEMPEST'
    const hiLine = `HI-SCORE ${String(hi).padStart(6, '0')}`
    const lines = [
        { text: title, x: w / 2, y: h * 0.26, size: fitSize(title, w, Math.floor(h * 0.057)), col: '#7df0ff', glow: 18 },
        // legibility floor (#5309): the info lines carried the cabinet's
        // instructions at 9-10px in dim steel — sub-legible at canvas scale.
        // 12-14px in the HUD's own steel tone keeps them readable at a glance
        // without out-shouting the title or the press line.
        { text: msg, x: w / 2, y: h * 0.42, size: fitSize(msg, w, 14), col: '#8fa3d8', glow: 0 },
        { text: PRESS, x: w / 2, y: h * 0.58, size: fitSize(PRESS, w, 18), col: '#e9f7ff', glow: 4, blink: true },
        { text: WATCH_ATTRACT_HINT, x: w / 2, y: h * 0.64, size: fitSize(WATCH_ATTRACT_HINT, w, 12), col: '#8fa3d8', glow: 0 },
        { text: hiLine, x: w / 2, y: h * 0.70, size: fitSize(hiLine, w, 13), col: '#ffd76b', glow: 3 },
    ]
    return lines.filter((l) => !l.blink || Math.floor(tick / 24) % 2 === 0)
}

export const estWidth = (l) => CHAR_EM * l.size * l.text.length
