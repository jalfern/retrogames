// SIMCITY-MIN attract copy — single source of truth the shell renders
// through <AttractMessage> and attractcheck audits. Rule 6 (#365): one
// informational message at a time, cycling. The old attract stacked a tagline,
// the press prompt and a five-line rules wall over the undimmed city, and
// ended with "the demo is the autopilot's own proven run" — harness meta as
// copy.
//
// #6055 item 1: the watch door used to ride as a static span STACKED over the
// cycle — three messages on screen at once. It cycles now, last (the door of
// last resort, Tetris #4584 order: rules facts, then doors). The .js extension
// is load-bearing: attractcheck imports this module in Node, which does not
// resolve extensionless relative paths (SmashTV attract.js precedent).

import { WATCH_ATTRACT_HINT } from '../../utils/watch.js'

export const PRESS = 'TAP / PRESS ANY KEY'

export const MESSAGES = [
    'ROADS CONDUCT THE GRID',
    'JOBS SUMMON THE PEOPLE',
    'POWER TRAVELS THE ROAD GRAPH',
    'ZONE RES NEXT TO IND/COM',
    'T OR B CYCLES TOOLS · [ ] STEER TAX',
    'FIRES BURN · A TORNADO WANDERS',
    'CHARTER THE CITY BY YEAR 45',
    '1 · 2 · 3 PICK A MAP',
    WATCH_ATTRACT_HINT,
]
