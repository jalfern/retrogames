// BEEZEE attract copy — the single source of truth the shell renders through
// <AttractMessage> and attractcheck audits. Rule 6 (#365): one informational
// message at a time, cycling. The old attract stacked the tagline, the press
// prompt and a two-line rules block over the undimmed meadow.

export const PRESS = 'TAP / PRESS ANY KEY'

// #4410 opening pose — the attract camera lifts off the hive axis so the first
// paint reads the meadow (flower heads with their petal rings, sky band, the
// dome off-centre as the goal) instead of a brown blob over the footer
// watermark. Presentation-only: the sim, autopilot path and difficulty never
// hear about it. The shell multiplies these by a weight that holds 1 at first
// paint, decays to 0 over `settle` attract seconds, and tails out on takeover
// — so the pose is an establishing shot, not a camera bias (attractcheck
// proves the settled view centres the dome again).
export const ESTABLISH = { yaw: 0.45, pitch: -0.12, lift: 0.2, settle: 4 }

export const MESSAGES = [
    'HOVER FLOWER CENTERS TO DRINK NECTAR',
    'DEEP CUPS ONLY ANSWER UNDER UV — HOLD V',
    'WIND DRIFTS YOUR HOVER',
    'A STING DROPS YOUR LOAD',
    'BANK AT THE HIVE BEFORE SUNSET',
]
