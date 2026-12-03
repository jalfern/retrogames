// ADVENTURE attract layout — the single source of truth the shell draws from
// and attractcheck audits. Rule 6 (#365): one informational message at a time,
// cycling. The old attract stacked "PRESS ANY KEY" over "TO START" and cycled
// nothing. The canvas is 160x192 (Atari 2600); every line here lands inside
// the frame at real size, sized down by fitSize at narrow widths.
//
// Layout law (#4586): nothing may sit below 0.72*h. The shell draws the
// WATCH hint + pill as a flow stack anchored to the bottom edge (pb-24),
// so the SELECT GAME block needs its own air above it — label, dot-matrix
// variant number and cycle hint all live on or above 0.71*h, leaving a
// clear band (0.72h -> 0.86h) of empty DIM canvas for the pill stack and
// the pad zone below the frame.

import { cycleAttract } from '../../utils/attractLines.js'

export const HOLD = 144

export const INFO_MSGS = [
    'FIND THE GOLDEN CHALICE',
    'CARRY IT TO THE GOLD CASTLE',
    'YORGLES HUNT THE CHALICE',
    'THE DRAGON WATCHES THE LAIR',
    'KEYS OPEN THE GATES',
]

export const PRESS = 'PRESS ANY KEY TO START'
export const DIM = 'rgba(0,0,0,0.55)'

const CHAR_EM = 0.6

const fitSize = (text, w, max) => Math.max(9, Math.min(max, Math.floor((w * 0.92) / (CHAR_EM * text.length))))

export function attractFrame(tick, w, h, variant = 1) {
    const msg = cycleAttract(tick, INFO_MSGS, HOLD)
    const lines = [
        { text: msg, x: w / 2, y: h * 0.37, size: fitSize(msg, w, 10), col: '#ffff00', glow: 0 },
        { text: PRESS, x: w / 2, y: h * 0.45, size: fitSize(PRESS, w, 18), col: '#ffffff', glow: 0, blink: true },
        // #1572 item 3 — SELECT GAME: the cart boots to its variant screen.
        // The number (dot matrix, big) stays above the DOM WATCH pill the
        // shell draws at the bottom edge (#4586: it used to sit half-hidden
        // behind the pill at y=0.82h; the pill now has clear air below).
        { text: 'SELECT GAME', x: w / 2, y: h * 0.54, size: fitSize('SELECT GAME', w, 10), col: '#ffff00', glow: 0 },
        { text: String(variant), x: w / 2, y: h * 0.63, size: 24, col: '#ffff00', glow: 0 },
        { text: '< > TO CHANGE', x: w / 2, y: h * 0.71, size: 7, col: '#ffffff', glow: 0 },
    ]
    return lines.filter((l) => !l.blink || Math.floor(tick / 24) % 2 === 0)
}

export const estWidth = (l) => CHAR_EM * l.size * l.text.length
