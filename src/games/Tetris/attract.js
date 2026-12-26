// TETRIS attract copy — the single source of truth the shell renders through
// <AttractMessage> and tetrischeck audits. Rule 6 (#365): one informational
// message at a time, cycling. The old attract stacked a long prompt over a
// three-line rules paragraph that wrapped twice at narrow panes — a wall of
// controls text over the demo, never dimmed.

export const PRESS = 'PRESS ANY KEY OR TAP'

// #4265 — the door to the cartridge's setup flow (GAME TYPE → MUSIC TYPE →
// LEVEL/HEIGHT), reached from the attract with B (the NES's second button,
// unused here for rotation). #11482 — the attract now also wears a SETUP tap
// pill, so the hint names both doors: the key for the keyboard, the pill for
// the phone.
export const MODE_HINT = 'B OR TAP SETUP: TYPE / MUSIC / LEVEL / HEIGHT'

export const MESSAGES = [
    'ARROWS SLIDE · X / UP / SPACE TURNS',
    'B TURNS BACK — THE CART\'S SECOND BUTTON',
    'DOWN SOFT-DROPS · NO HARD DROP, NO HOLD',
    'DAS 16/6 · SOFT DROP EVERY 2 FRAMES',
    'SCORE 40 / 100 / 300 / 1200 × LEVEL',
    'A NEW LEVEL EVERY 10 LINES',
    '0-9 PICKS THE START LEVEL',
    'SELECT HIDES THE NEXT PIECE',
]
