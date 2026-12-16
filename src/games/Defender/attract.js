// DEFENDER attract layout — the single source of truth the shell draws from
// and attractcheck audits. Rule 6 (#365): one informational message at a time,
// cycling, nothing clipped. The old attract stacked "ATTRACT MODE" over
// "PRESS ANY KEY TO START" at once — a wall of text on the demo, plus the
// harness-y "ATTRACT MODE" label leaked onto the title screen.

import { cycleAttract } from '../../utils/attractLines.js'

export const HOLD = 144

export const INFO_MSGS = [
    'ARROWS: THRUST & TURN',
    'SPACE: FIRE',
    'SHIFT: SMART BOMB',
    'RESCUE THE HUMANS',
    'WATCH THE MINIMAP',
]

export const PRESS = 'PRESS ANY KEY TO START'
export const DIM = 'rgba(0,0,0,0.55)'

const CHAR_EM = 0.6

const fitSize = (text, w, max) => Math.max(9, Math.min(max, Math.floor((w * 0.92) / (CHAR_EM * text.length))))

export function attractFrame(tick, w, h, bands) {
    const msg = cycleAttract(tick, INFO_MSGS, HOLD)
    // #7969: `bands` keeps the lines off the cabinet chrome — `topLimit` is the
    // bottom of the HUD score row and `pillTop` the top of the DOM WATCH pill,
    // both in canvas units (index.jsx measures them per frame). Without bands
    // (attractcheck's three-arg calls) the classic fixed layout is returned
    // exactly as before.
    const titleSize = fitSize('DEFENDER', w, Math.floor(h * 0.16))
    const msgSize = fitSize(msg, w, 15)
    const pressSize = fitSize(PRESS, w, 18)
    let titleY = h * 0.26
    let msgY = h * 0.42
    let pressY = h * 0.58
    if (bands) {
        if (bands.topLimit != null) titleY = Math.max(h * 0.26, bands.topLimit + titleSize * 0.75)
        if (bands.pillTop != null) {
            pressY = Math.min(h * 0.58, bands.pillTop - 18) // all-caps: the baseline is the lowest glyph
            msgY = Math.min(h * 0.42, pressY - pressSize - 12)
            // squeeze guard: no room between title and PRESS for the info line — drop it
            if (msgY - msgSize < titleY + titleSize * 0.25) msgY = -1
        }
    }
    const lines = [
        { text: 'DEFENDER', x: w / 2, y: titleY, size: titleSize, col: '#ff4d4d', glow: 0 },
        ...(msgY >= 0 ? [{ text: msg, x: w / 2, y: msgY, size: msgSize, col: '#9fe39f', glow: 0 }] : []),
        { text: PRESS, x: w / 2, y: pressY, size: pressSize, col: '#ffd23f', glow: 0, blink: true },
    ]
    return lines.filter((l) => !l.blink || Math.floor(tick / 24) % 2 === 0)
}

export const estWidth = (l) => CHAR_EM * l.size * l.text.length
