// MYST — synthesized audio. The WHAT is in soundplan.js (pure, audited by
// mystcheck); this file is the thin browser layer that plays each scheduled
// cue. Ambience is a slow layer scheduled off the fixed-timestep loop
// (wind, surf, gears, drips) — never setTimeout. #838 item 10 moved the
// per-Age voices into soundplan.js (`ambCues`) so the harness can prove a
// kind resolves, kinds stay distinct, and the same wind reads apart across the
// Ages — this layer only dispatches and keeps the re-trigger timer.

import { audioController as A } from '../../utils/AudioController'
import { plan, TONES, bedFor, placeBedFor } from './soundplan.js'

// one cue → one sound. Shared by every event and the ambience layer. Delay
// rides through where the controller takes it (tone, sweep, filtered noise);
// raw noise has no delay ear, so a cue that needs one carries a tone.
function play(c) {
  switch (c.type) {
    case 'tone': A.playTone(c.f, c.dur, c.wave, c.vol, c.delay || 0); break
    case 'sweep': A.playSweep(c.f0, c.f1, c.dur, c.wave, c.vol, null, c.delay || 0); break
    case 'noise': A.playNoise(c.dur, c.vol); break
    case 'fnoise': A.playFilteredNoise(c.dur, c.vol, c.freq, c.delay || 0); break
    default: break
  }
}

export function sfx(ev) { for (const c of plan(ev)) play(c) }

export function sfxTone(i) { A.playTone(TONES[i] || 262, 0.4, 'sine', 0.09) }

let ambT = 0
// #1587/#838 — `view` (the node id) rides with the ambience so every view
// wears its own Age: `amb:wind:dock` is the dusk wash, `amb:wind:selThrone`
// the caldera moan; and every open sea layers its swell rumble underneath
// (`swell:${view}` is silent for a dry view — swellCues returns [] there).
export function ambience(kind, dt, view) {
  ambT -= dt
  if (ambT <= 0) {
    for (const c of plan(`amb:${kind}:${view}`)) play(c)
    for (const c of plan(`swell:${view}`)) play(c)
    ambT = 2.4 + Math.random() * 1.6
  }
}

// #7200 item 2 — every Age wears a slow musical bed of its own: a drone under
// a sparse motif (soundplan.js BEDS), bent by the Age's sky tune like the
// ambience. The bed restarts from the top the moment the player crosses into a
// new Age — the song IS the arrival — and repeats on the sim clock: `wt` is
// the loop's own world time, never setTimeout, the storm's law. Within one Age
// the bed runs unbroken across views (one Age, one song); an unknown view is
// silent, never a fallback hum.
let bedSky = ''
let bedIdx = -1
export function ageBed(wt, view) {
  const bed = bedFor(view)
  if (!bed) { bedSky = ''; bedIdx = -1; return }
  const idx = Math.floor(wt / bed.period)
  if (bed.sky !== bedSky || idx !== bedIdx) {
    bedSky = bed.sky
    bedIdx = idx
    for (const e of bed.events) play({ ...e.cue, delay: e.at })
  }
}

// #11752 gap 3 — the place's own voice under the Age's song: the sea working
// at the dock, the hearth in the library, the machine in the tower
// (soundplan.js PLACE_BEDS). The same sim-clock law as the bed — no
// setTimeout, a view without an entry is silent, never a fallback hum — and
// every voice at or under 0.016, inside the bed's register and half the
// quietest ambience burst, so the texture carries the island the way the
// original's score does without ever fighting an action.
let placeView = ''
let placeIdx = -1
export function placeBed(wt, view) {
  const bed = placeBedFor(view)
  if (!bed) { placeView = ''; placeIdx = -1; return }
  const idx = Math.floor(wt / bed.period)
  if (view !== placeView || idx !== placeIdx) {
    placeView = view
    placeIdx = idx
    for (const e of bed.events) play({ ...e.cue, delay: e.at })
  }
}
