// ADVENTURE attract layout — the single source of truth the shell draws from
// and attractcheck audits. Rule 6 (#365): one informational message at a time,
// cycling. #8611: the attract stacked five lines over the dimmed room (title,
// quest line, SELECT GAME, variant number, hint) while the canvas start hint
// duplicated the DOM WATCH pill. Now the cycling quest line is the single
// message, starting belongs to the DOM (WATCH pill + hint, #4586/#1656), and
// the SELECT GAME chrome collapsed to the dot-matrix number plus one blinking
// prompt that doubles as label and cycle hint. The canvas is 160x192 (Atari
// 2600); every line here lands inside the frame at real size, sized down by
// fitSize at narrow widths.
//
// #10792 gap 1 (art pass round 2): the shell used to draw an ADVENTURE title
// line OVER this frame, so the wall read title + quest + numeral + prompt —
// four lines at once against bar 6. The title now cycles as the first message
// of the slot and the shell draws no line of its own over the frame; the
// variant picker (dot-matrix number + blinking prompt) stays the persistent
// chrome, so the picker remains reachable while one message turns at a time.
//
// Layout law (#4586): nothing may sit below 0.72*h. The shell draws the
// WATCH hint + pill as a flow stack anchored to the bottom edge (pb-24),
// so the attract chrome needs its own air above it — number and prompt live
// on or above 0.71*h, leaving a clear band (0.72h -> 0.86h) of empty DIM
// canvas for the pill stack and the pad zone below the frame.

import { cycleAttract } from '../../utils/attractLines.js'

export const HOLD = 144

export const INFO_MSGS = [
    'ADVENTURE',
    'FIND THE GOLDEN CHALICE',
    'CARRY IT TO THE GOLD CASTLE',
    'YORGLES HUNT THE CHALICE',
    'THE DRAGON WATCHES THE LAIR',
    'KEYS OPEN THE GATES',
]

export const PRESS = 'SELECT GAME · < >'
export const DIM = 'rgba(0,0,0,0.55)'

const CHAR_EM = 0.6

const fitSize = (text, w, max) => Math.max(9, Math.min(max, Math.floor((w * 0.92) / (CHAR_EM * text.length))))

export function attractFrame(tick, w, h, variant = 1) {
    const msg = cycleAttract(tick, INFO_MSGS, HOLD)
    const lines = [
        { text: msg, x: w / 2, y: h * 0.4, size: fitSize(msg, w, 10), col: '#ffff00', glow: 0 },
        // #1572 item 3 — SELECT GAME: the cart boots to its variant screen.
        // The number (dot matrix, big) is the pick; #8611 collapsed the label
        // and the cycle hint into the one blinking prompt under it, and the
        // start hint moved to the DOM WATCH pill the shell draws at the bottom
        // edge (#4586: the pill stack owns the 0.72h -> 0.86h band below).
        { text: String(variant), x: w / 2, y: h * 0.54, size: 24, col: '#ffff00', glow: 0 },
        { text: PRESS, x: w / 2, y: h * 0.66, size: fitSize(PRESS, w, 10), col: '#ffffff', glow: 0, blink: true },
    ]
    return lines.filter((l) => !l.blink || Math.floor(tick / 24) % 2 === 0)
}

export const estWidth = (l) => CHAR_EM * l.size * l.text.length
