// LODE RUNNER-LITE attract copy — single source of truth the shell renders
// through <AttractMessage> and attractcheck audits. Rule 6 (#365): one
// informational message at a time, cycling. The old attract stacked a tagline,
// the press prompt and a five-line rules wall over an undimmed demo.
//
// #12597 gap 3: the watch door rode as a static span STACKED over the cycle
// (and a vault caption span sat under the pads) — three messages on screen at
// once. The hint cycles now, last (the door of last resort, Tetris #4584
// order: rules facts, then doors), and the caption is retired: the tappable
// pads, the press prompt and the '1 · 2 · 3 PICK A VAULT' line already say
// it. The .js extension is load-bearing: attractcheck imports this module in
// Node, which does not resolve extensionless relative paths (SimCityMin
// attract.js precedent).

import { WATCH_ATTRACT_HINT } from '../../utils/watch.js'

export const PRESS = 'TAP / PRESS ANY KEY'

export const MESSAGES = [
    'NO JUMP — DIG THE FLOOR',
    'FACE A WAY, PUSH DOWN TO DIG',
    'HOLES CLOSE IN 5s — STUFF THEM',
    'BURIED GUARDS PAY 500',
    'ONE HOLE, TWO GUARDS — DOUBLE',
    'DEEPER GRAVES PAY DEEPER',
    'GUARDS LEARN THE SAME PHYSICS',
    'TAKE EVERY GOLD FOR THE LADDER',
    '1 · 2 · 3 PICK A VAULT',
    'R REPLAYS YOUR LOST VAULT',
    WATCH_ATTRACT_HINT,
]
