// Arcade OS pilot — the six opt-in profiles (#9840).
//
// Isolated pilot: this file is only read when the pilot is opted in
// (?pilot=1 / store enabled). No catalog entry, no default change: every
// game outside this map keeps its existing input path untouched.
//
// Each profile is bound to the game's ACTUAL consumption (audited in-repo,
// 2026-12-22 — see the consumption note per profile), declares the actions
// every required move needs, the layouts that can make them, and the
// recommended default. Controller / response / presentation stay three
// separate decisions (the pilot handoff law from the round-two README).

export const PRES_DEFAULTS = {
  size: 1,        // 0.8..1.4 — pad scale
  opacity: 0.85,  // 0.3..1   — pad transparency
  hand: 'right',  // 'left'|'right' — which side the pad hugs
  place: 'bottom', // 'bottom'|'middle' — vertical placement
}

export const PILOT_PROFILES = {
  '/pacman': {
    slug: 'pacman',
    label: 'PAC-MAN',
    // consumption: keys — press('up'|'down'|'left'|'right'), buffered turns.
    // Digital 4-way only; the pilot gate emits ONE dominant axis, never a diagonal.
    consumption: 'keys-4way',
    actions: [
      { id: 'up', code: 'ArrowUp', label: 'UP', button: true },
      { id: 'down', code: 'ArrowDown', label: 'DN', button: true },
      { id: 'left', code: 'ArrowLeft', label: 'LT', button: true },
      { id: 'right', code: 'ArrowRight', label: 'RT', button: true },
    ],
    layouts: ['stick4', 'keys'],
    recommended: 'stick4',
    prove: 'Four-way buffered turns without unwanted diagonals',
  },
  '/double-dragon': {
    slug: 'double-dragon',
    label: 'DOUBLE DRAGON',
    // consumption: keys — arrows (l/r/u/d booleans) + Space jump + KeyZ punch.
    // A chord game: movement HELD while an attack fires.
    consumption: 'keys-chord',
    actions: [
      { id: 'jump', code: 'Space', label: 'JUMP', button: true },
      { id: 'punch', code: 'KeyZ', label: 'PUNCH', button: true },
    ],
    layouts: ['stick4+buttons', 'ribbon-zone+buttons'],
    recommended: 'stick4+buttons',
    prove: 'Simultaneous movement and attacks',
  },
  '/comet-drift-hd': {
    slug: 'comet-drift-hd',
    label: 'COMET DRIFT HD',
    // consumption: analog — the game reads padState every tick and runs its own
    // steerPedals pipeline (steer = x, pedals = triggers or the y axis: push
    // forward = throttle, pull back = brake). The pilot writes padState; the
    // game's shaping (soft-center curve, gain, smoothing) stacks on top — that
    // is the existing path, and the pilot does not bypass it.
    consumption: 'analog',
    actions: [],
    layouts: ['analog', 'ribbon'],
    recommended: 'analog',
    // The brief's racer baseline: fixed stick, linear response, 9% dead zone.
    // Provisional — the blind trial is pending; do not infer a universal preference.
    baseline: { dead: 0.09, curve: 'Linear', gain: 1 },
    prove: 'Accurate analog corrections with stick and Ribbon, drift reachable',
  },
  '/marble-madness': {
    slug: 'marble-madness',
    label: 'MARBLE MADNESS',
    // consumption: analog-vector — arrows are the digital read; padState.engaged
    // means the stick is pushed and its {x,y} vector IS the trackball.
    consumption: 'analog-vector',
    actions: [],
    layouts: ['analog', 'tilt'],
    recommended: 'analog',
    prove: 'Tilt permission, recenter, safe alternative',
  },
  '/ssx': {
    slug: 'ssx',
    label: 'SSX',
    // consumption: analog + chord — steer reads padState.x (the analog line),
    // jump is Space, grab is KeyX; all three together mid-run.
    consumption: 'analog+chord',
    actions: [
      { id: 'jump', code: 'Space', label: 'JUMP', button: true },
      { id: 'grab', code: 'KeyX', label: 'GRAB', button: true },
    ],
    layouts: ['analog+buttons', 'ribbon+buttons'],
    recommended: 'analog+buttons',
    prove: 'Steer, jump and grab together',
  },
  '/missilecommand': {
    slug: 'missilecommand',
    label: 'MISSILE COMMAND',
    // consumption: coordinates — the canvas listens for pointerdown
    // (pointerType 'touch') and maps clientX/Y through its own clientToBoard
    // scale transform, then fires. The pilot adds an occlusion-corrected aim
    // layer: the crosshair rides ABOVE the finger so the target is visible,
    // and the shot lands where the crosshair shows.
    consumption: 'coordinates',
    actions: [],
    layouts: ['occlusion'],
    recommended: 'occlusion',
    prove: 'Touch targeting that accounts for canvas scale and finger occlusion',
  },
}

// Layout catalogue — what each layout surface is and where it emits.
export const LAYOUTS = {
  'stick4': { name: '4-way stick', emits: 'keys', note: 'Dominant-axis gate with hysteresis — one direction at a time, never a diagonal.' },
  'stick4+buttons': { name: '4-way stick + keys', emits: 'keys', note: 'Movement gate plus action chips; chords are multi-touch.' },
  'keys': { name: 'Keyboard only', emits: 'keys', note: 'No pilot surface — the native keyboard path, verified as-is.' },
  'ribbon-zone+buttons': { name: 'Ribbon zones + keys', emits: 'keys', note: 'One-thumb strip; the thumb quadrant emits the direction.' },
  'analog': { name: 'Fixed stick', emits: 'analog', note: 'Relative knob; the pilot response (dead zone, curve, gain) shapes the write.' },
  'analog+buttons': { name: 'Fixed stick + keys', emits: 'analog+keys', note: 'Analog steer plus action chips held on other fingers.' },
  'ribbon': { name: 'Ribbon', emits: 'analog', note: 'One-thumb absolute strip: position IS the vector, no knob.' },
  'ribbon+buttons': { name: 'Ribbon + keys', emits: 'analog+keys', note: 'Absolute strip plus action chips.' },
  'tilt': { name: 'Tilt', emits: 'analog', note: 'Device orientation as the vector. Permission, recenter, and an on-screen stick fallback when tilt is refused.' },
  'occlusion': { name: 'Occlusion-corrected tap', emits: 'coordinates', note: 'Drag to place the crosshair above the finger, release to fire through the game\'s own scale mapping.' },
}
