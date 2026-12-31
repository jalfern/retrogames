// MINESWEEPER attract copy — the single source of truth the shell renders
// through <AttractMessage> and attractcheck audits. Rule 6 (#365): one
// informational message at a time, cycling. The old attract stacked a
// three-line rules wall plus a wrapping difficulty prompt over the marquee,
// clipped at both frame edges and undimmed.
// #12780: the verb lines split by input device. Mouse verbs (CLICK /
// RIGHT-CLICK / B / SHIFT) tell a touch player how to do things a finger
// cannot do; the TOUCH list says the same rules in finger verbs. The three
// input-neutral lines (field sizes, the guess-free promise) ride both lists
// verbatim so the cycling facts never drift between devices. The window
// guard keeps the Node audit (attractcheck imports this module) on the MOUSE
// list — the copy the desktop ship actually cycles.

export const PRESS = 'PRESS ANY KEY OR TAP'

const SHARED = [
    '1 COLT 9×9 · 2 SAPPER 16×12',
    '3 GENERAL 22×13 · 4 OR C CUSTOM FIELD',
    'EVERY BOARD IS PROVEN GUESS-FREE',
]

const MOUSE = [
    'CLICK TO DIG · RIGHT-CLICK TO FLAG',
    'B OR SHIFT ALSO PLANTS A FLAG',
    'DIG A MATCHED NUMBER TO CHORD THE REST',
    ...SHARED,
]

const TOUCH = [
    'TAP A TILE TO DIG IT',
    'HOLD A TILE TO PLANT A FLAG',
    'TAP A NUMBER TO CHORD THE REST',
    ...SHARED,
]

// Capability-based, never event-based (the SSX convention): a coarse pointer
// or touch support means the player's hand has no right button.
export const MESSAGES = typeof window !== 'undefined'
    && (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)
    ? TOUCH : MOUSE
