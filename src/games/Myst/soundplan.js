// MYST — the sound plan. Pure: an event name maps to a list of cue descriptors.
// It is deliberately free of audioController and three.js so
// scripts/mystcheck.mjs imports it under Node and asserts on what a sound
// event schedules. A cue that never schedules — or that schedules identically
// to its neighbour — is a silent regression the gate catches.
//
// Cue shape: { type: 'tone' | 'sweep' | 'noise' | 'fnoise', ... }
//   tone   { f, dur, wave, vol, delay? }
//   sweep  { f0, f1, dur, wave, vol }
//   noise  { dur, vol }                       (raw crackle)
//   fnoise { dur, vol, freq }                 (lowpassed: paper, whoosh)

import { SEA_VIEWS } from './sea.js'
import { seatWeight } from './gears.js'
import { NODES } from './nodes.js'

export const TONES = [196, 262, 330, 392]
// The sounding path of SELENITIC: six stones, biggest sings lowest. Strictly
// ascending and distinct — the puzzle IS the pitch order.
export const STONE_TONES = [110, 131, 147, 165, 196, 220]
// #1014 — the star-wheel's three rings answer the finger with their own
// weight: the outer ring clunks lowest, the inner ring clicks highest.
export const WHEEL_TONES = [98, 131, 165]
// #1027 — each SPECTATOR lens that thaws for the first time sings its own
// colour note: four distinct pitches, so the "picture arrives" moment is
// per-Age and never a repeat of a neighbour's voice.
export const THAW_TONES = { selenitic: 262, stoneship: 330, mechanical: 392, channelwood: 494 }

// #1587 — the swell has a voice. A low rumble whose volume and roll length
// scale with the Age's swell (sea.js `SEA_VIEWS[view].swell`): the Stoneship
// Atlantic slams, Selenitic chops, the island washes, Channelwood's glass is
// barely a whisper. A view with no sea entry (the indoor Ages) gets silence —
// the rumble is per-view, not a global ambience.
export function swellCues(view) {
  const v = SEA_VIEWS[view]
  if (!v) return []
  const k = v.swell / 0.6
  if (k <= 0) return []
  return [
    { type: 'fnoise', dur: 1.4 + 2.0 * k, vol: 0.015 + 0.075 * k, freq: 220 },
    { type: 'sweep', f0: 46 + 24 * k, f1: 32, dur: 1.8 + 1.8 * k, wave: 'sine', vol: 0.012 + 0.05 * k },
  ]
}

// #838 item 8 — thunder: the storm sits INSIDE the caldera, close. The crack
// comes first — raw, loud, sharp — then a long low rumble rolls around the
// dome. Two laws the harness proves: thunder is never silent and never a swell
// voice (surf has no raw crack, and the rumble sits an octave under the sea's
// 220 Hz wash at higher volume). It lands STORM.rumbleDelay seconds AFTER the
// flash — you see the strike, then the rocks answer.
export function thunderCues() {
  return [
    { type: 'noise', dur: 0.16, vol: 0.17 },
    { type: 'fnoise', dur: 2.2, vol: 0.12, freq: 110 },
    { type: 'sweep', f0: 64, f1: 34, dur: 2.4, wave: 'sine', vol: 0.075 },
  ]
}

// #838 item 15 — the gull's cry (stone.js cadence, Stoneship harbour): two
// thin high syllables, the second a third lower a hand-beat after the first —
// the classic kye-ow. Nothing else in Myst's palette sits up here: thunder is
// crack-and-bass, the swell is a 220 Hz wash, so the cry reads over both and
// never doubles as either (the harness proves the pitches and the gap).
export function gullCues() {
  return [
    { type: 'tone', f: 1150, dur: 0.12, wave: 'sawtooth', vol: 0.045 },
    { type: 'tone', f: 900, dur: 0.16, wave: 'sawtooth', vol: 0.035, delay: 0.14 },
  ]
}

// #838 item 10 — the ambience wears the Age. Every node carries an `amb` kind
// (sea, wind, fire, …), but the 1993 original never sounded the same in two
// Ages: wind in the dusk bay is a soft wash, wind in green Selenitic is a low
// caldera moan, wind on the Stoneship Atlantic is a bright salt breeze. These
// voices live HERE (pure) so the harness can prove a kind resolves, no two
// kinds collapse into one another, and the SAME kind reads apart across the
// Ages. The old browser-layer table could be silently identical for every view
// and no gate would ever know.

// Each sky tunes the shared voice: `pitch` bends every frequency, `gain` scales
// every volume. Seven families, seven distinct pitches — no two Ages agree.
export const SKY_TUNE = {
  dusk:        { pitch: 1.00, gain: 1.00 }, // Myst at sunset
  day:         { pitch: 1.08, gain: 0.90 }, // the landing above the tree line
  selenitic:   { pitch: 0.80, gain: 1.15 }, // low, loud, the green caldera
  stoneship:   { pitch: 1.12, gain: 1.05 }, // bright salt Atlantic breeze
  channelwood: { pitch: 1.25, gain: 0.80 }, // thin air on a cloud world
  mechanical:  { pitch: 0.70, gain: 1.00 }, // deep forge rumble under everything
  interior:    { pitch: 0.90, gain: 0.60 }, // muffled behind stone and timber
}

// tiny deterministic string hash → 0..1 (the pure law never calls Math.random)
const h01 = (s) => {
  let x = 2166136261 >>> 0
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) }
  return ((x >>> 0) % 1000) / 1000
}

// the nine ambience kinds every node resolves to — a kind is a voice SHAPE.
const KINDS = {
  sea:    () => [{ type: 'fnoise', dur: 1.4, vol: 0.05, freq: 300 }, { type: 'sweep', f0: 70, f1: 50, dur: 1.6, wave: 'sine', vol: 0.04 }],
  wind:   () => [{ type: 'fnoise', dur: 1.8, vol: 0.045, freq: 520 }],
  birds:  () => [{ type: 'sweep', f0: 1600, f1: 2400, dur: 0.12, wave: 'sine', vol: 0.04 }, { type: 'sweep', f0: 2100, f1: 1500, dur: 0.1, wave: 'sine', vol: 0.03 }],
  fire:   () => [{ type: 'fnoise', dur: 0.25, vol: 0.05, freq: 800 }],
  drip:   () => [{ type: 'tone', dur: 0.06, wave: 'sine', vol: 0.05 }],
  gears:  () => [{ type: 'tone', f: 90, dur: 0.05, wave: 'square', vol: 0.05 }, { type: 'noise', dur: 0.08, vol: 0.04 }],
  sphere: () => [{ type: 'tone', f: 174, dur: 1.2, wave: 'sine', vol: 0.03 }],
  stones: () => [{ type: 'fnoise', dur: 1.8, vol: 0.035, freq: 600 }],
  falls:  () => [{ type: 'fnoise', dur: 1.6, vol: 0.07, freq: 700 }],
}

// bend a cue by the sky tune — frequencies (and volume) wear the Age.
function tuneCue(c, tune) {
  const out = { ...c }
  if (c.vol != null) out.vol = +(c.vol * tune.gain).toFixed(4)
  if (c.f != null) out.f = +(c.f * tune.pitch).toFixed(2)
  if (c.f0 != null) out.f0 = +(c.f0 * tune.pitch).toFixed(2)
  if (c.f1 != null) out.f1 = +(c.f1 * tune.pitch).toFixed(2)
  if (c.freq != null) out.freq = Math.round(c.freq * tune.pitch)
  return out
}

// The view's own ambience voice. Unknown kind is silent (never a fallback hum —
// the same law the thaw and gear-seat voices keep); an unknown view keeps the
// base voice at neutral tune so ambience never dies entirely.
export function ambCues(kind, view) {
  const base = KINDS[kind]
  if (!base) return []
  const node = NODES[view]
  const tune = SKY_TUNE[node ? node.sky : ''] || { pitch: 1, gain: 1 }
  const cues = base().map((c) => tuneCue(c, tune))
  // The sounding field of stones hums under the wind — the corridor of rock is
  // alive before you touch it, and it wears the green sky like everything else.
  if (kind === 'stones') cues.push(...plan('hum').map((c) => tuneCue(c, tune)))
  // Selenitic's wind is a caldera moan: the green dome throws it back a fifth
  // under, an extra sub-tone no other Age has.
  if (kind === 'wind' && node && node.sky === 'selenitic') {
    cues.push({ type: 'tone', f: +(58 * tune.pitch).toFixed(2), dur: 2.0, wave: 'triangle', vol: +(0.02 * tune.gain).toFixed(3) })
  }
  // Each stone chamber drips at its own pitch (deterministic per view, so the
  // cave, the library and the silo never fall the same drop).
  if (kind === 'drip') {
    const f = Math.round((900 + h01(String(view)) * 500) * tune.pitch)
    cues.forEach((c) => { if (c.type === 'tone') c.f = f })
  }
  return cues
}

// #7200 item 2 — the Ages have ambience, but ambience is weather; the original
// gave every Age a musical COLOUR of its own. This is that bed: a slow drone
// under a sparse motif, one period per Age, invented here (never another
// score's notes) and bent by the same SKY_TUNE the ambience wears — the green
// caldera sings low and woody, the cloud world high and thin, the forge under
// a deep square pulse. Pure like everything above: no clock of its own, no
// Math.random — the browser layer (sound.js `ageBed`) fires a bed's events on
// the sim clock, the way storm.js gave Selenitic one storm clock. Unknown sky
// is silent (never a fallback hum — the same law the thaw and gear voices keep).
// Note shape: { f, at, dur, wave, vol } — `at` is seconds into the period;
// `drone` is the sustained chord under it, `motif` the sparse figure on top.
export const BEDS = {
  // Myst at sunset: warm, open, unresolved — a G that never quite settles.
  dusk: { period: 9.6,
    drone: [{ f: 98, at: 0, dur: 3.6, wave: 'sine', vol: 0.026 }, { f: 147, at: 0.5, dur: 2.8, wave: 'sine', vol: 0.014 }],
    motif: [{ f: 196, at: 3.6, dur: 1.0, wave: 'sine', vol: 0.028 }, { f: 262, at: 6.0, dur: 0.9, wave: 'sine', vol: 0.024 }, { f: 247, at: 7.8, dur: 1.3, wave: 'sine', vol: 0.022 }] },
  // The landing above the tree line: the island in daylight — brighter, C major, a step up.
  day: { period: 8.8,
    drone: [{ f: 131, at: 0, dur: 3.2, wave: 'sine', vol: 0.024 }, { f: 196, at: 0.4, dur: 2.6, wave: 'sine', vol: 0.013 }],
    motif: [{ f: 330, at: 3.0, dur: 0.8, wave: 'sine', vol: 0.026 }, { f: 392, at: 4.8, dur: 0.7, wave: 'sine', vol: 0.022 }, { f: 440, at: 6.8, dur: 1.0, wave: 'sine', vol: 0.020 }] },
  // The green caldera: low, woody, minor — the dome holds the note under everything.
  selenitic: { period: 11.2,
    drone: [{ f: 73, at: 0, dur: 4.2, wave: 'triangle', vol: 0.030 }, { f: 110, at: 0.6, dur: 3.2, wave: 'triangle', vol: 0.016 }],
    motif: [{ f: 147, at: 4.4, dur: 1.1, wave: 'triangle', vol: 0.028 }, { f: 175, at: 6.8, dur: 0.9, wave: 'triangle', vol: 0.024 }, { f: 220, at: 9.0, dur: 1.4, wave: 'triangle', vol: 0.022 }] },
  // D'ni, deep under the earth: the deepest voice in the score — an open fifth
  // that never resolves (the city endures), and a slow motif that surfaces the
  // way the gold-green glow does: from below, and unhurried.
  dni: { period: 13.6,
    drone: [{ f: 55, at: 0, dur: 5.4, wave: 'sine', vol: 0.030 }, { f: 82.4, at: 0.8, dur: 4.0, wave: 'sine', vol: 0.016 }],
    motif: [{ f: 110, at: 5.4, dur: 1.4, wave: 'sine', vol: 0.026 }, { f: 131, at: 8.6, dur: 1.2, wave: 'sine', vol: 0.022 }, { f: 165, at: 11.2, dur: 1.8, wave: 'sine', vol: 0.020 }] },
  // The Stoneship Atlantic: seaward and rising — a shanty line over the swell.
  stoneship: { period: 9.0,
    drone: [{ f: 110, at: 0, dur: 3.8, wave: 'sine', vol: 0.026 }, { f: 165, at: 0.5, dur: 3.0, wave: 'sine', vol: 0.014 }],
    motif: [{ f: 220, at: 3.6, dur: 0.9, wave: 'sine', vol: 0.028 }, { f: 262, at: 5.4, dur: 0.8, wave: 'sine', vol: 0.024 }, { f: 294, at: 7.2, dur: 1.2, wave: 'sine', vol: 0.022 }] },
  // Channelwood's cloud world: thin air — high, airy, almost nothing at all.
  channelwood: { period: 7.6,
    drone: [{ f: 220, at: 0, dur: 2.8, wave: 'sine', vol: 0.018 }, { f: 330, at: 0.4, dur: 2.2, wave: 'sine', vol: 0.010 }],
    motif: [{ f: 440, at: 2.8, dur: 0.7, wave: 'sine', vol: 0.020 }, { f: 494, at: 4.6, dur: 0.6, wave: 'sine', vol: 0.017 }, { f: 587, at: 6.2, dur: 0.9, wave: 'sine', vol: 0.015 }] },
  // The Mechanical: the forge under everything — a deep square pulse, metal answers.
  mechanical: { period: 10.4,
    drone: [{ f: 65, at: 0, dur: 4.4, wave: 'square', vol: 0.020 }, { f: 98, at: 0.7, dur: 3.4, wave: 'square', vol: 0.011 }],
    motif: [{ f: 131, at: 4.8, dur: 0.5, wave: 'square', vol: 0.024 }, { f: 156, at: 7.0, dur: 0.4, wave: 'square', vol: 0.020 }, { f: 98, at: 8.8, dur: 0.6, wave: 'square', vol: 0.018 }] },
  // Behind stone and timber: muffled, sparse — one voice in the dark, no fifth.
  interior: { period: 12.0,
    drone: [{ f: 87, at: 0, dur: 4.0, wave: 'sine', vol: 0.020 }],
    motif: [{ f: 131, at: 5.6, dur: 1.6, wave: 'sine', vol: 0.022 }, { f: 175, at: 9.4, dur: 0.9, wave: 'sine', vol: 0.014 }] },
}

// One Age's bed, bent by its own sky: the same tuneCue law the ambience wears,
// so the bed and the weather of an Age can never disagree about its colour.
export function bedForSky(sky) {
  const bed = BEDS[sky]
  if (!bed) return null
  const tune = SKY_TUNE[sky] || { pitch: 1, gain: 1 }
  const ev = (n) => ({ at: n.at, cue: tuneCue({ type: 'tone', f: n.f, dur: n.dur, wave: n.wave, vol: n.vol }, tune) })
  return { sky, period: bed.period, events: [...bed.drone.map(ev), ...bed.motif.map(ev)] }
}

// The bed a view wears: resolved through the node graph, silent for a view
// that is not in any Age (the law ambCues keeps for an unknown kind).
export function bedFor(view) {
  const node = NODES[view]
  return node ? bedForSky(node.sky) : null
}

// #11752 gap 3 — the Age bed answers the sky; this answers the PLACE. The
// original's score carries the island under everything: a sea that never stops
// working at the dock, a hearth muttering in the library, a machine breathing
// in the tower. A bed is sparse by law (a period, a drone, a motif); these
// are the texture under it — three to six low cues a period, every voice at
// or under 0.016: inside the bed's own register (0.010–0.030) and half the
// quietest ambience burst (0.03), so the texture carries and never fights an
// action cue (0.04 and up). Keyed by view, not sky: the dock and the stoneship deck both wear the sea, but they
// are not the same place. A view with no entry is silent — never a fallback
// hum, the law ambCues and BEDS keep. No sky bend: a place wears its own
// voice, and the bed above it already wears the Age's colour.
// Cue shape: { type, at, ... } — `at` is seconds into the period, the shape
// BEDS keeps. Only delay-able voices (tone, sweep, fnoise) may sit at
// `at > 0`: raw noise has no delay ear (sound.js `play`).
export const PLACE_BEDS = {
  // The dock at dusk: the sea working under the piles — two slow washes and
  // a deep sub that rises with each swell.
  dock: { period: 8.4, cues: [
    { type: 'fnoise', at: 0, dur: 3.2, vol: 0.016, freq: 280 },
    { type: 'tone', at: 1.2, f: 55, dur: 3.0, wave: 'sine', vol: 0.010 },
    { type: 'fnoise', at: 3.8, dur: 2.8, vol: 0.013, freq: 240 },
    { type: 'tone', at: 5.6, f: 62, dur: 2.4, wave: 'sine', vol: 0.009 },
  ] },
  // The library: the hearth muttering — a warm low voice under scattered
  // crackle and the odd settling pop.
  library: { period: 7.2, cues: [
    { type: 'tone', at: 0, f: 98, dur: 2.6, wave: 'triangle', vol: 0.011 },
    { type: 'fnoise', at: 1.4, dur: 0.12, vol: 0.012, freq: 1100 },
    { type: 'fnoise', at: 2.9, dur: 0.09, vol: 0.009, freq: 1300 },
    { type: 'tone', at: 4.0, f: 87, dur: 1.8, wave: 'triangle', vol: 0.008 },
    { type: 'fnoise', at: 4.6, dur: 0.14, vol: 0.013, freq: 950 },
    { type: 'sweep', at: 5.8, f0: 190, f1: 70, dur: 0.5, wave: 'triangle', vol: 0.008 },
  ] },
  // The tower base: the machine breathing — a deep square hum, a third above
  // it, and a tick every few seconds as something turns.
  towerBase: { period: 9.6, cues: [
    { type: 'tone', at: 0, f: 65, dur: 3.6, wave: 'square', vol: 0.009 },
    { type: 'tone', at: 0.6, f: 98, dur: 3.0, wave: 'triangle', vol: 0.008 },
    { type: 'fnoise', at: 2.6, dur: 0.06, vol: 0.007, freq: 600 },
    { type: 'fnoise', at: 5.2, dur: 0.06, vol: 0.007, freq: 600 },
    { type: 'fnoise', at: 7.8, dur: 0.06, vol: 0.007, freq: 600 },
  ] },
}

// The texture a place wears: null for a view with no entry of its own.
export function placeBedFor(view) {
  const bed = PLACE_BEDS[view]
  if (!bed) return null
  return { view, period: bed.period, events: bed.cues.map(({ at, ...cue }) => ({ at, cue })) }
}

export function plan(ev) {
  // #838 item 8 — the storm's voice (pure, above): the caldera crack + roll.
  if (ev === 'thunder') return thunderCues()
  if (ev === 'gull') return gullCues()
  // #838 item 10 — the ambience layer asks for one view's voice: `amb:wind:dock`.
  if (typeof ev === 'string' && ev.startsWith('amb:')) {
    const [, kind, view] = ev.split(':')
    return ambCues(kind, view)
  }
  // #1587 — per-view swell rumble: `swell:stoneship` is louder than
  // `swell:channelwood`, the pitch is the Age's water (pure, above).
  if (typeof ev === 'string' && ev.startsWith('swell:')) {
    return swellCues(ev.split(':')[1])
  }
  // #11978 — the Book of Myst opening act: the heavy cover swings open (a low
  // slow hinge creak under the page sheet), and the touch that pulls the
  // reader in is a fall INTO the page — a deep rising sweep under a soft
  // rumble, the book's own version of a link's whoosh.
  if (ev === 'bookOpen') return [
    { type: 'sweep', f0: 160, f1: 70, dur: 0.55, wave: 'triangle', vol: 0.055 },
    { type: 'fnoise', dur: 0.28, vol: 0.09, freq: 900 },
  ]
  if (ev === 'bookTouch') return [
    { type: 'sweep', f0: 80, f1: 520, dur: 1.0, wave: 'sine', vol: 0.07 },
    { type: 'fnoise', dur: 0.7, vol: 0.09, freq: 240 },
  ]
  // #838 — a trap book does not carry you somewhere: it takes you IN. So the
  // trap flights answer apart from an Age leap (#1031's rising whoosh): a
  // heavier cover SLAM, a rush that FALLS instead of rising, and a low stone
  // rumble held under it for the whole crimson/cobalt pull.
  if (typeof ev === 'string' && /^link:trap/.test(ev)) {
    return [
      { type: 'fnoise', dur: 0.2, vol: 0.16, freq: 850 },
      { type: 'sweep', f0: 1250, f1: 65, dur: 1.05, wave: 'sawtooth', vol: 0.09 },
      { type: 'fnoise', dur: 0.7, vol: 0.11, freq: 300 },
    ]
  }
  // A linking-book leap is a whole other event than a walk. #1035 splits it into
  // two audible phases: first the page cover SNAPS up (a short, bright lowpass
  // sheet — the book's face whipping over the view), then the long rising WHOOSH
  // of the flight under a soft mid rumble. The snap must read apart from the
  // whoosh (higher, drier, quicker), so the cover phase is never the same voice
  // as the mid-flight rush — the harness proves they are distinct.
  if (typeof ev === 'string' && ev.startsWith('link:')) {
    return [
      { type: 'fnoise', dur: 0.14, vol: 0.11, freq: 2200 },
      { type: 'sweep', f0: 90, f1: 1400, dur: 0.9, wave: 'sine', vol: 0.1 },
      { type: 'fnoise', dur: 0.5, vol: 0.12, freq: 600 },
    ]
  }
  // Each ring of the CHANNELWOOD wheel answers with its own weight (#1014):
  // a stone clunk whose pitch says which ring turned, biggest ring lowest.
  if (typeof ev === 'string' && ev.startsWith('wheelTick:')) {
    const i = Math.max(0, Math.min(WHEEL_TONES.length - 1, Number(ev.split(':')[1]) || 0))
    return [{ type: 'tone', f: WHEEL_TONES[i], dur: 0.09, wave: 'square', vol: 0.06 }, { type: 'noise', dur: 0.05, vol: 0.04 }]
  }
  // Stepping a sounding stone rings ITS tone: the pitch is the progress.
  if (typeof ev === 'string' && ev.startsWith('stone:')) {
    const i = Math.max(0, Math.min(STONE_TONES.length - 1, Number(ev.split(':')[1]) || 0))
    return [{ type: 'tone', f: STONE_TONES[i], dur: 0.8, wave: 'sine', vol: 0.1 }, { type: 'tone', f: STONE_TONES[i] * 2, dur: 0.5, wave: 'sine', vol: 0.03, delay: 0.05 }]
  }
  // The sphere's posts sing THIS save's ring order (#1005): `sing:2031` is a
  // different island's clue than `sing:0123`. The player reads the code by
  // ear, so the sequence must ride the seed, not a hardcoded chirp.
  if (typeof ev === 'string' && ev.startsWith('sing:')) {
    const order = (ev.split(':')[1] || '').split('').map(Number).filter((n) => n >= 0 && n < TONES.length)
    return order.map((r, i) => ({ type: 'tone', f: TONES[r], dur: 0.4, wave: 'sine', vol: 0.09, delay: i * 0.34 }))
  }
  // #1027 — a lens thawing: a soft warm-up sweep into its own colour note, a
  // little behind the sweep so the picture feels like it settles as the tone
  // lands. One voice per Age; an unknown age is silent (never a fallback hum).
  if (typeof ev === 'string' && ev.startsWith('thaw:')) {
    const f = THAW_TONES[ev.split(':')[1]]
    if (!f) return []
    return [{ type: 'sweep', f0: f * 0.5, f1: f, dur: 0.7, wave: 'sine', vol: 0.05 }, { type: 'tone', f, dur: 0.6, wave: 'sine', vol: 0.05, delay: 0.18 }]
  }
  // #838 item 9 — a gear dropping into its slot. Each of the five seats answers
  // at its own depth (gears.js `SEAT_TONES`), square clunk over the drive's
  // rising shudder: the wall is five keys, and a gear in the wrong ear is the
  // wrong seat. An unknown key is silent (never a fallback clank).
  if (typeof ev === 'string' && ev.startsWith('gearSeat:')) {
    const f = seatWeight(ev.split(':')[1])
    if (!f) return []
    return [{ type: 'tone', f, dur: 0.14, wave: 'square', vol: 0.09 }, { type: 'sweep', f0: f * 2.2, f1: f * 1.5, dur: 0.5, wave: 'triangle', vol: 0.05 }, { type: 'noise', dur: 0.22, vol: 0.08 }]
  }
  const P = []
  switch (ev) {
    case 'turn': P.push({ type: 'tone', f: 220, dur: 0.05, wave: 'triangle', vol: 0.05 }); break
    case 'travel': P.push({ type: 'sweep', f0: 140, f1: 420, dur: 0.5, wave: 'sine', vol: 0.08 }); break
    case 'look': P.push({ type: 'tone', f: 520, dur: 0.06, wave: 'sine', vol: 0.05 }); break
    case 'blocked': P.push({ type: 'tone', f: 110, dur: 0.12, wave: 'square', vol: 0.06 }); break
    case 'reveal': P.push({ type: 'sweep', f0: 330, f1: 180, dur: 0.35, wave: 'triangle', vol: 0.09 }, { type: 'noise', dur: 0.2, vol: 0.1 }); break
    case 'takePage': P.push({ type: 'noise', dur: 0.18, vol: 0.12 }, { type: 'tone', f: 660, dur: 0.12, wave: 'sine', vol: 0.07, delay: 0.08 }); break
    case 'placePage': P.push({ type: 'tone', f: 392, dur: 0.18, wave: 'sine', vol: 0.09 }, { type: 'tone', f: 523, dur: 0.22, wave: 'sine', vol: 0.08, delay: 0.12 }); break
    case 'pickup': P.push({ type: 'tone', f: 587, dur: 0.1, wave: 'square', vol: 0.06 }); break
    case 'dial': P.push({ type: 'tone', f: 150 + Math.random() * 40, dur: 0.04, wave: 'square', vol: 0.05 }); break
    case 'safeOpen': P.push({ type: 'sweep', f0: 90, f1: 300, dur: 0.6, wave: 'sawtooth', vol: 0.1 }, { type: 'noise', dur: 0.3, vol: 0.12 }); break
    // The iron switch panel's per-toggle clack: a bright mechanical snap over a
    // low thunk of the lever bottoming out. Fires on EVERY toggle; the solved
    // arpeggio below is the panel's reward, this is the lever's own voice.
    // Distinct from the latch's double click, the plate's tick, the bolt's clank.
    case 'switch': P.push({ type: 'tone', f: 740, dur: 0.035, wave: 'square', vol: 0.07 }, { type: 'noise', dur: 0.05, vol: 0.09 }, { type: 'tone', f: 110, dur: 0.13, wave: 'square', vol: 0.07, delay: 0.04 }); break
    case 'switchSolved': P.push({ type: 'tone', f: 196, dur: 0.1, wave: 'square', vol: 0.07 }, { type: 'tone', f: 294, dur: 0.1, wave: 'square', vol: 0.07, delay: 0.09 }, { type: 'tone', f: 392, dur: 0.16, wave: 'square', vol: 0.07, delay: 0.18 }); break
    case 'starSolved': P.push({ type: 'sweep', f0: 300, f1: 900, dur: 0.7, wave: 'sine', vol: 0.08 }); break
    case 'sphereSolved': P.push({ type: 'tone', f: 262, dur: 0.25, wave: 'sine', vol: 0.08 }, { type: 'tone', f: 330, dur: 0.25, wave: 'sine', vol: 0.08, delay: 0.1 }, { type: 'tone', f: 392, dur: 0.3, wave: 'sine', vol: 0.08, delay: 0.2 }, { type: 'noise', dur: 0.4, vol: 0.1 }); break
    case 'burn': P.push({ type: 'noise', dur: 0.9, vol: 0.16 }, { type: 'sweep', f0: 200, f1: 80, dur: 0.8, wave: 'sawtooth', vol: 0.08 }); break
    case 'whitePage': [523, 659, 784, 1046].forEach((f, i) => P.push({ type: 'tone', f, dur: 0.35, wave: 'sine', vol: 0.09, delay: i * 0.14 })); break
    case 'endGood': [392, 494, 587, 784, 988].forEach((f, i) => P.push({ type: 'tone', f, dur: 0.5, wave: 'triangle', vol: 0.1, delay: i * 0.16 })); break
    // The walkable D'ni's landing: the field settles, low and green — not a
    // fanfare (the meeting saves that for the player's own step).
    case 'landDni': P.push({ type: 'sweep', f0: 220, f1: 110, dur: 1.1, wave: 'sine', vol: 0.09 }, { type: 'tone', f: 165, dur: 0.6, wave: 'sine', vol: 0.06, delay: 0.35 }); break
    case 'endBad': P.push({ type: 'sweep', f0: 300, f1: 60, dur: 1.2, wave: 'sawtooth', vol: 0.12 }, { type: 'noise', dur: 0.8, vol: 0.14 }); break
    case 'restart': P.push({ type: 'sweep', f0: 600, f1: 200, dur: 0.4, wave: 'triangle', vol: 0.08 }); break
    // A book or panel turning over: a short, dry sheet of paper, lowpassed so
    // it reads as paper rather than static. Fired on every open and close.
    case 'page': P.push({ type: 'fnoise', dur: 0.16, vol: 0.08, freq: 1400 }); break
    case 'panel': P.push({ type: 'fnoise', dur: 0.2, vol: 0.09, freq: 1100 }, { type: 'tone', f: 240, dur: 0.1, wave: 'sine', vol: 0.05, delay: 0.03 }); break
    // The reading stand's book SPEAKS (fired with `page` when a brother's line
    // arrives): a low descending murmur with a soft overtone — the island's
    // written voice given a throat. A triangle sweep, not the paper-turn's
    // fnoise nor the book-opening chord's bright sines, and never the field's
    // sustained hum (a static drone, not a falling intonation).
    case 'bookVoice': P.push({ type: 'sweep', f0: 130, f1: 98, dur: 0.8, wave: 'triangle', vol: 0.06 }, { type: 'tone', f: 196, dur: 0.5, wave: 'sine', vol: 0.035, delay: 0.2 }); break
    // The Mechanical cage and door: the cage motor is a low cable-hiss under a
    // rising brake whine, held for the length of a cage slide (#9752 — the
    // glide runs ~2 s and the hiss used to cut a third of it short); bolts are
    // a hard clank — also the rail clank the ride's shudder schedules; the
    // plates thud; the latch bites with a double click. Each distinct, so the
    // harness can tell them.
    case 'motor': P.push({ type: 'sweep', f0: 70, f1: 150, dur: 1.3, wave: 'sawtooth', vol: 0.07 }, { type: 'noise', dur: 1.2, vol: 0.05 }); break
    case 'clank': P.push({ type: 'tone', f: 140, dur: 0.12, wave: 'square', vol: 0.08 }, { type: 'noise', dur: 0.18, vol: 0.1 }); break
    case 'plate': P.push({ type: 'tone', f: 320, dur: 0.07, wave: 'triangle', vol: 0.05 }); break
    case 'latch': P.push({ type: 'noise', dur: 0.1, vol: 0.1 }, { type: 'tone', f: 90, dur: 0.09, wave: 'square', vol: 0.07, delay: 0.07 }); break
    case 'spectator': [330, 440, 550].forEach((f, i) => P.push({ type: 'tone', f, dur: 0.5, wave: 'sine', vol: 0.07, delay: i * 0.22 })); break
    // SELENITIC: a wrong stone is a sour buzz — two detuned saws beating against
    // each other, nothing sweet in it. The throne swivels on oiled bronze; the
    // alignment rings a sun-moon fifth; the gear lifts free with a slot's hiss.
    case 'buzz': P.push({ type: 'tone', f: 82, dur: 0.7, wave: 'sawtooth', vol: 0.09 }, { type: 'tone', f: 87, dur: 0.7, wave: 'sawtooth', vol: 0.07, delay: 0.02 }, { type: 'noise', dur: 0.4, vol: 0.06 }); break
    case 'swivel': P.push({ type: 'sweep', f0: 120, f1: 190, dur: 0.28, wave: 'triangle', vol: 0.06 }, { type: 'tone', f: 96, dur: 0.08, wave: 'square', vol: 0.05, delay: 0.26 }); break
    case 'alignOpen': P.push({ type: 'tone', f: 220, dur: 0.9, wave: 'sine', vol: 0.09 }, { type: 'tone', f: 330, dur: 0.9, wave: 'sine', vol: 0.08, delay: 0.12 }, { type: 'sweep', f0: 70, f1: 130, dur: 1.1, wave: 'sawtooth', vol: 0.06 }); break
    case 'gateOpen': P.push({ type: 'sweep', f0: 60, f1: 110, dur: 1.2, wave: 'sawtooth', vol: 0.08 }, { type: 'noise', dur: 0.9, vol: 0.09 }); break
    // #1014 — the hub of the star-wheel: three heavy bolts thunk free in
    // sequence under a long stone grind, then a bell rings out of the dark
    // centre. Distinct from the cliff gate (saw + noise) and the safe.
    case 'wheelOpen': P.push({ type: 'tone', f: 90, dur: 0.1, wave: 'square', vol: 0.08 }, { type: 'tone', f: 90, dur: 0.1, wave: 'square', vol: 0.08, delay: 0.14 }, { type: 'tone', f: 90, dur: 0.12, wave: 'square', vol: 0.08, delay: 0.28 }, { type: 'sweep', f0: 80, f1: 170, dur: 1.0, wave: 'triangle', vol: 0.06 }, { type: 'tone', f: 523, dur: 0.7, wave: 'sine', vol: 0.05, delay: 0.7 }); break
    case 'gearTake': P.push({ type: 'fnoise', dur: 0.35, vol: 0.09, freq: 900 }, { type: 'tone', f: 440, dur: 0.25, wave: 'sine', vol: 0.07, delay: 0.18 }); break
    // #838 item 9 — the gallery: a gear lifted back out is the seat-clunk run
    // backwards (a rising scrape, no shudder under it); the niche's seal is the
    // heaviest thing the tower has ever ground — wax, then bronze, then a long
    // stone breath, and a cold low note when the dark behind it opens.
    case 'gearLift': P.push({ type: 'sweep', f0: 150, f1: 320, dur: 0.3, wave: 'sawtooth', vol: 0.05 }, { type: 'noise', dur: 0.2, vol: 0.07 }); break
    case 'nicheOpen': P.push({ type: 'fnoise', dur: 0.25, vol: 0.1, freq: 700 }, { type: 'sweep', f0: 55, f1: 130, dur: 1.6, wave: 'sawtooth', vol: 0.09 }, { type: 'noise', dur: 1.3, vol: 0.1 }, { type: 'tone', f: 65, dur: 1.1, wave: 'sine', vol: 0.07, delay: 1.2 }); break
    case 'nicheRead': P.push({ type: 'fnoise', dur: 0.2, vol: 0.08, freq: 1200 }, { type: 'tone', f: 392, dur: 0.5, wave: 'sine', vol: 0.04 }, { type: 'tone', f: 466, dur: 0.6, wave: 'sine', vol: 0.04, delay: 0.2 }); break
    // The field of stones hums before you touch it: a low drone under a soft
    // fifth, so the corridor of rock feels alive as you cross it, not silent.
    // Distinct from the sour buzz (detuned saws) and the gate grind — a sweet,
    // sustained hum, which is the point of the tell.
    case 'flood': P.push({ type: 'sweep', f0: 90, f1: 240, dur: 1.2, wave: 'sine', vol: 0.06 }, { type: 'noise', dur: 1.1, vol: 0.05 }); break
    // THE STAR-WHEEL (#1017): a fifth-turn of stone grinds low and gritty; the
    // BITE is water catching the vanes under a rising hum, then the shelter's
    // old lock dropping with a square clack — distinct from the flood sweep.
    case 'wheel': P.push({ type: 'sweep', f0: 60, f1: 96, dur: 0.55, wave: 'sawtooth', vol: 0.05 }, { type: 'noise', dur: 0.5, vol: 0.045 }); break
    case 'wheelBite': P.push({ type: 'sweep', f0: 70, f1: 210, dur: 0.9, wave: 'sawtooth', vol: 0.08 }, { type: 'noise', dur: 0.8, vol: 0.06 }, { type: 'tone', f: 88, dur: 0.18, wave: 'square', vol: 0.09, delay: 0.75 }, { type: 'noise', dur: 0.3, vol: 0.08, delay: 0.78 }); break
    // #10727 — the shelter latch's own tell: a wooden groan as the hinge takes
    // the panel's weight, then the old lock dropping a second time under it.
    // Distinct from the bite's square clack, which is the wheel's, not the lid's.
    case 'chanLatch': P.push({ type: 'sweep', f0: 160, f1: 84, dur: 0.4, wave: 'triangle', vol: 0.05 }, { type: 'noise', dur: 0.1, vol: 0.07, delay: 0.28 }, { type: 'tone', f: 132, dur: 0.09, wave: 'square', vol: 0.05, delay: 0.3 }); break
    case 'hum': P.push({ type: 'tone', f: 98, dur: 1.6, wave: 'sine', vol: 0.035 }, { type: 'tone', f: 147, dur: 1.2, wave: 'sine', vol: 0.02, delay: 0.25 }); break
    // THE ROCKET (#1010): each stage of the ride gets its own shape — the
    // seam unseals with a hydraulic hiss and a clack; the saddle takes your
    // weight with a leather creak; ignition is a rising sub-hum; liftoff is
    // the loudest thing in the game (a saw climbing out of a roar); ascent
    // thins to wind; the dark COAST is deliberately, provably silent (the
    // harness asserts the silence — it is the point of the stage, not an
    // accident); reentry rushes down; the splash closes; the surf at dawn is
    // a slow major chord over a long shimmer, distinct from the atrus fanfare.
    case 'rocketOpen': P.push({ type: 'fnoise', dur: 0.7, vol: 0.12, freq: 500 }, { type: 'tone', f: 96, dur: 0.14, wave: 'square', vol: 0.08, delay: 0.5 }, { type: 'noise', dur: 0.25, vol: 0.1, delay: 0.5 }); break
    case 'straddle': P.push({ type: 'sweep', f0: 180, f1: 140, dur: 0.22, wave: 'triangle', vol: 0.05 }, { type: 'tone', f: 120, dur: 0.07, wave: 'square', vol: 0.04, delay: 0.2 }); break
    case 'ignite': P.push({ type: 'sweep', f0: 38, f1: 120, dur: 1.6, wave: 'sawtooth', vol: 0.09 }, { type: 'noise', dur: 1.4, vol: 0.06 }); break
    case 'rocketLift': P.push({ type: 'sweep', f0: 55, f1: 190, dur: 1.8, wave: 'sawtooth', vol: 0.14 }, { type: 'noise', dur: 1.8, vol: 0.16 }, { type: 'tone', f: 74, dur: 1.4, wave: 'square', vol: 0.07, delay: 0.15 }); break
    case 'ascent': P.push({ type: 'fnoise', dur: 1.6, vol: 0.1, freq: 900 }, { type: 'sweep', f0: 240, f1: 820, dur: 1.5, wave: 'sine', vol: 0.06 }); break
    case 'coast': break
    case 'reentry': P.push({ type: 'fnoise', dur: 1.4, vol: 0.11, freq: 1200 }, { type: 'sweep', f0: 760, f1: 160, dur: 1.3, wave: 'sine', vol: 0.07 }); break
    case 'splash': P.push({ type: 'noise', dur: 0.9, vol: 0.16 }, { type: 'fnoise', dur: 0.7, vol: 0.12, freq: 400 }, { type: 'sweep', f0: 300, f1: 80, dur: 0.8, wave: 'sine', vol: 0.06 }); break
    case 'endSurface': [294, 370, 440, 587].forEach((f, i) => P.push({ type: 'tone', f, dur: 0.9, wave: 'sine', vol: 0.08, delay: i * 0.3 })); P.push({ type: 'fnoise', dur: 1.6, vol: 0.05, freq: 700 }); break
    case 'soundbook': P.push({ type: 'fnoise', dur: 0.22, vol: 0.09, freq: 1300 }, { type: 'tone', f: 330, dur: 0.18, wave: 'sine', vol: 0.05, delay: 0.06 }, { type: 'tone', f: 440, dur: 0.18, wave: 'sine', vol: 0.04, delay: 0.18 }); break
    // #7937 — Atrus's first message: his word arriving whole — a warm rising
    // figure over a long shimmer. The island's first voice, written not
    // spoken: the 1993 original carries no voice acting, and this is the
    // game's established voice for Atrus (the notes and captions in his
    // careful hand). Distinct from the endGood fanfare he saves for the end.
    case 'atrusFirst': [330, 415, 494, 659].forEach((f, i) => P.push({ type: 'tone', f, dur: 0.6, wave: 'sine', vol: 0.08, delay: i * 0.22 })); P.push({ type: 'fnoise', dur: 1.4, vol: 0.04, freq: 800, delay: 0.3 }); break
    default: break
  }
  return P
}

// #1008 — while the posts sing, each slot also VISUALLY ticks the ring it
// answers: slot i lights ring i and post `order[i]`. Pure, so the gate can
// prove the tick carries the same seeded order the audio carries.
export function singTicks(orderStr) {
  const order = String(orderStr).split('').map(Number)
  return plan(`sing:${orderStr}`).map((c, i) => ({ ring: i, tone: order[i], at: c.delay || 0 }))
}
