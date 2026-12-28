// ASTEROIDS attract layout — the single source of truth the shell draws from
// and attractcheck audits. Rule 6 (#365): one informational message at a time,
// cycling, nothing clipped, the demo dims behind the text. The old attract
// stacked "ATTRACT MODE" + "HIGH SCORE" + the start prompt at once — a
// harness-y label wall — and pinned the prompt at height-50, underneath the
// virtual pad (#12198).

import { cycleAttract } from '../../utils/attractLines.js'
import { measureStrokeText } from './strokefont.js'

export const HOLD = 144

export const INFO_MSGS = [
    'ROCKS SPLIT WHEN SHOT',
    'BIG SAUCERS FIRE BACK',
    'THE SAUCER LEARNS TO AIM',
    'SMALL SAUCERS PAY 1000',
    'EXTRA LIFE EVERY 10,000',
    'SHIFT: HYPERSPACE JUMP',
]

export const PRESS = 'PRESS ANY KEY TO START'
export const DIM = 'rgba(0,0,0,0.55)'

// The stroke font advances TRACK=5 per glyph on a CAP=6 grid (strokefont.js),
// so one character is 5/6 em wide — not the 0.6 em a fillText font would give.
// fitSize and estWidth must both use the real metric or narrow viewports clip.
const EM = 5 / 6

const fitSize = (text, w, max) => Math.max(9, Math.min(max, Math.floor((w * 0.92) / (EM * text.length))))

export function attractFrame(tick, w, h) {
    const msg = cycleAttract(tick, INFO_MSGS, HOLD)
    const lines = [
        { text: 'ASTEROIDS', x: w / 2, y: h * 0.26, size: fitSize('ASTEROIDS', w, Math.floor(h * 0.16)), col: '#cfe3ff', glow: 0 },
        { text: msg, x: w / 2, y: h * 0.42, size: fitSize(msg, w, 15), col: '#9aa4b2', glow: 0 },
        // 0.52h: clear of the WATCH hint column below it (bottom: 24% of the
        // frame, top edge ~0.58h on short canvases) and of the virtual pad.
        { text: PRESS, x: w / 2, y: h * 0.52, size: fitSize(PRESS, w, 18), col: '#eaf6ff', glow: 0, blink: true },
    ]
    return lines.filter((l) => !l.blink || Math.floor(tick / 24) % 2 === 0)
}

export const estWidth = (l) => measureStrokeText(l.text, l.size)