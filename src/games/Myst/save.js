// MYST — the expedition notebook (#7193). The 1993 original kept a copy's
// progress for the lifetime of its SAVE FILE; #1008 kept the seed — the
// island — but the expedition itself (flags, pages, gears, dials, where you
// stood and what you last read) lived only in the component's closure, and a
// reload erased it. This module is the pure half of the save: a JSON-safe
// snapshot of the state with the moment's fields stripped, over an injectable
// storage. DOM-free by the same law as state.js: mystcheck drives it in Node
// with a fake store; index.jsx passes the real one. A blocked store (private
// mode) degrades to per-visit play, exactly like the seed notebook (#1008).

import { NODES } from './nodes.js'
import { deriveCodes } from './codes.js'

export const EXPEDITION_KEY = 'myst:expedition-v1'

// The moment, not the expedition: a leap in flight, a trap's parked fate, an
// open panel or book. Stripped on the way in, so the save never carries them.
// The node already swapped under the cover (#1031), so a resumed leap lands
// where it was headed; the panels are re-opened by the player, never resumed
// over the world.
const MOMENT_FIELDS = ['link', 'linkT', 'linkCaption', 'pending', 'panelOpen', 'bookOpen']

// A ride in flight belongs to the moment too — the rocket drives you, and a
// tab that dies mid-ascent re-boards at the silo. 'seated' (in the saddle,
// ignition not thrown) and 'landed' (the surface ending owns it) are the
// expedition's own.
const inFlightRide = (ride) => !!ride && ride !== 'seated' && ride !== 'landed'

// The state is plain data by law (dispatch copies it; watchResume stringifies
// it) — serialize deep-copies through JSON so the stored snapshot can never
// alias the live state.
export function serialize(st) {
  const out = {}
  for (const k of Object.keys(st)) {
    if (MOMENT_FIELDS.includes(k)) continue
    out[k] = st[k]
  }
  if (inFlightRide(out.ride)) { out.ride = null; out.rideT = 0 }
  // #9911 — a leap saved in flight resumes landed AND READ: the held arrival
  // line takes the place of the line before the book (the moment fields are
  // stripped, so no flight remains to read it on the landing tick).
  if (st.link && st.linkCaption != null) out.message = st.linkCaption
  return JSON.parse(JSON.stringify(out))
}

// The codes law (#1005): same seed, same island. A save whose codes do not
// ride its seed is corrupt or foreign — no save. Compared field-wise so key
// order in a hand-edited store cannot false-reject.
function codesRideSeed(st) {
  const dc = deriveCodes(st.seed >>> 0)
  const c = st.codes
  return !!c && c.safe === dc.safe
    && Array.isArray(c.star) && c.star.join() === dc.star.join()
    && Array.isArray(c.sphere) && c.sphere.join() === dc.sphere.join()
    && Array.isArray(c.wheel) && c.wheel.join() === dc.wheel.join()
}

// #7967 — the carry rule survives the reload. A save written before the rule
// can hold more than one page in hand; the new law allows one. The hand keeps
// its FIRST page (JSON preserves key order — the oldest lift wins), and every
// dropped page rides back to the spot that pinned it: its gone flag is cleared
// so the page shows again, ready to be lifted in its own round trip.
function clampHand(st) {
  const held = Object.keys(st.pages || {})
  if (held.length <= 1) return st
  const flags = { ...st.flags }
  for (const key of held.slice(1)) {
    for (const n of Object.values(NODES)) {
      const spot = n.spots.find((x) => x.page === key)
      if (spot && spot.gone) delete flags[spot.gone]
    }
  }
  return { ...st, pages: { [held[0]]: true }, flags }
}

export function loadExpedition(storage) {
  let raw = null
  try { raw = (storage || globalThis.localStorage).getItem(EXPEDITION_KEY) } catch { return null }
  if (raw == null) return null
  let st = null
  try { st = JSON.parse(raw) } catch { return null }
  if (!st || typeof st !== 'object' || Array.isArray(st)) return null
  if (typeof st.seed !== 'number' || !(st.seed >>> 0 === st.seed)) return null
  if (!NODES[st.node]) return null
  if (!codesRideSeed(st)) return null
  // Moment fields can never be present in a serialized save; a hand-edited
  // store gets the same treatment as the serializer gives.
  return clampHand({
    ...st,
    link: null, linkT: 0, linkCaption: null, pending: null, panelOpen: null, bookOpen: null,
    ride: inFlightRide(st.ride) ? null : (st.ride ?? null),
    rideT: inFlightRide(st.ride) ? 0 : (st.rideT ?? 0),
  })
}

export function storeExpedition(st, storage) {
  try {
    (storage || globalThis.localStorage).setItem(EXPEDITION_KEY, JSON.stringify(serialize(st)))
  } catch { /* ephemeral island: a blocked store degrades to per-visit play */ }
}

export function clearExpedition(storage) {
  try { (storage || globalThis.localStorage).removeItem(EXPEDITION_KEY) } catch { /* nothing to clear */ }
}
