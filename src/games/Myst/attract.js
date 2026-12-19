// MYST attract copy — the single source of truth the shell renders and
// mystcheck audits. Rule 6 (#365): one informational message at a time,
// cycling. The old attract stacked the CYAN byline, a long lore paragraph and
// a separate hint paragraph at once — a wall of rules text over the dock scene.
// MYST's attract is React DOM, so it renders these through <AttractMessage>,
// which shows one at a time.

// #8906 — the prompt must name an input the player has: the title and the
// ending now answer taps (the overlays used to swallow them), and a phone has
// no keys for "PRESS ANY KEY" to mean. Coarse pointer gets the tap line;
// everything else keeps the shell's original. The typeof guard keeps node
// (mystcheck / attractcheck, which import this module) on the desktop string.
export const PRESS = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
    ? 'TAP TO START'
    : 'PRESS ANY KEY TO START'

export const MESSAGES = [
    'CYAN · 1993 · REBUILT IN CODE',
    'Living books · two imprisoned brothers',
    'Four Ages hidden in plain sight',
    'No map. No hints. Take notes, as in 1993.',
    'Click what you see · arrows step and turn',
]
