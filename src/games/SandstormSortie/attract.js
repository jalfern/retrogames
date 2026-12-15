// SANDSTORM SORTIE — attract.js · the cycling copy and the radio voice.
// Our own lines: the theater is the Zeref Basin, the base is HORIZON BASE,
// the ship is SANDSTORM 1-1. One message at a time (ART.md bar 6).

export const MESSAGES = [
    'SANDSTORM SORTIE',
    'MISSION 1 — THE RELAY MAST, ZEREF BASIN.',
    'TWO PRIMARIES OWN THIS MISSION — MAST AND BUNKER.',
    'THE SHIP DRIFTS AND SETTLES. LEAD EVERY TURN.',
    'EVERY SHELL COMES FROM THE RACK. TWENTY-TWO.',
    'FUEL BURNS WHILE YOU FLY. DEPOT F1 TOPS YOU OFF.',
    'SAM PICKETS COVER THE CORRIDOR. KILL ONE, OR SLIP IT.',
    'THE AMMO DUMP PAYS — IF THE RACK STILL FITS.',
    'THE DIRECT ROUTE IS A CRASH. THE DEPOT IS THE MISSION.',
    'HORIZON BASE IS LISTENING.',
]

export const PRESS = 'PRESS ANY KEY — TAP TO PLAY'

// The task-force chatter, keyed by the sim's events. The ticker carries one
// line at a time above the HUD; the radio squelch rides with it. Lines stay
// under 59 characters — the ticker must not reach the RWR lamp at x=254.
export const CHATTER = {
    brief: 'HORIZON BASE: 1-1, CLEARED HOT. TWO PRIMARIES. KNOCK BOTH DOWN.',
    lowfuel: "HORIZON BASE: YOU'RE ON THE FUMES. DEPOT F1 IS MARKED.",
    refuel: "SANDSTORM 1-1: TANK'S FULL. ROLLING IN.",
    dry: "HORIZON BASE: FUEL'S DRY, 1-1! EJECT!",
    down: "HORIZON BASE: 1-1 DOWN. THAT'S A HERO.",
    onemore: 'HORIZON BASE: ONE DOWN. FINISH THE OTHER, 1-1.',
    kill: 'HORIZON BASE: SPLASH! BOTH PRIMARIES DUST. WELL FLOWN.',
    dumpkill: 'SANDSTORM 1-1: DUMP COOKED OFF. BONUS BANKED.',
    samlock: 'HORIZON BASE: SAM LOCK — 1-1, PICKET ACTIVE. BREAK OR KILL.',
    missile: 'HORIZON BASE: MISSILE IN THE AIR — 1-1, BREAK NOW!',
    samkill: 'SANDSTORM 1-1: PICKET SILENCED. GOOD SHELLS.',
    missilehit: "SANDSTORM 1-1: WE'RE HIT! MAYDAY — MAYDAY!",
}