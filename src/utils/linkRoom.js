// LINK ROOM (#4321) — one room per site visit, surviving route changes.
//
// The host half of link pads (padlink.js) is created ONCE and kept in module
// scope: the room code, the QR and the phone roster all live on — the card
// CLOSE and the pill CLOSE are the ONLY ways to end it. A game route mount
// never closes the room; it only re-injects its per-game values into the SAME
// opts object the host reads per call, so a switch is live before the next
// game even paints.
//
// Nothing here renders React — LinkPads.jsx subscribes to getState() and
// renders. The `retrogames:linkpads { count }` event (the harness contract)
// is published exactly as LinkPads does today.

import { createPadHost } from './padlink.js'
import { makeHostPeer, makeTransport, RELAY_DEFAULT } from './linkPeers.js'

let host = null
let hostOpts = null
let phase = 'idle'
let raf = 0
let poll = 0

let state = {
  open: false, phase: 'idle', code: '', pads: [], relay: '', labels: '', games: [],
}

const listeners = new Set()

function publish() {
  const pads = host ? host.pads : []
  state = {
    open: !!host && host.code !== '',
    phase: host ? phase : 'idle',
    code: host ? host.code : '',
    pads,
    relay: hostOpts?.relayParam || '',
    labels: hostOpts?.labels || '',
    games: hostOpts?.games || [],
  }
  for (const cb of [...listeners]) { try { cb(state) } catch { /* noop */ } }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('retrogames:linkpads', { detail: { count: pads.length } }))
  }
}

// Keyboard-event sink for seat 1 — identical to the old LinkPads dispatch.
function defaultDispatch(code, type) {
  const key = code === 'Space' ? ' ' : code === 'Enter' ? 'Enter' : code
  window.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true }))
}

function relayParamFrom(o) {
  if (o && o.relay) return o.relay
  try {
    return new URLSearchParams(window.location.search).get('relay') || ''
  } catch { return '' }
}

function persistentOpts(o) {
  const relayParam = relayParamFrom(o)
  return {
    relayParam,
    relay: (relayParam || RELAY_DEFAULT).replace(/^http/, 'ws'),
    makeTransport,
    secondAction: o?.secondAction || '',
    labels: o?.labels || '',
    games: o?.games || [],
    onSwitch: o?.onSwitch || null,
    makePeer: typeof RTCPeerConnection !== 'undefined' ? makeHostPeer : null,
    dispatch: defaultDispatch,
    onPhase: (p) => { phase = p; publish() },
    onPads: () => publish(),
  }
}

// Re-inject the mounting game's values into the room (only used while open).
// The host reads secondAction/games/onSwitch per call from this object, so
// the latest game wins without recreating a single socket.
export function inject(o = {}) {
  if (!hostOpts) return
  Object.assign(hostOpts, o)
  publish()
}

export function isOpen() { return !!host }

export function getState() { return state }

// Open the room. The per-game values arrive here (auto-open and pill tap);
// re-injecting an open room re-assigns the same opts — the host is created
// once, the room lives on.
export function ensureOpen(o = {}) {
  if (host) {
    Object.assign(hostOpts, o)
    publish()
    return state
  }
  hostOpts = persistentOpts(o)
  host = createPadHost(hostOpts)
  phase = 'connecting'
  host.open()
  const loop = () => { raf = requestAnimationFrame(loop); host.pump() }
  raf = requestAnimationFrame(loop)
  poll = setInterval(publish, 700)
  publish()
  return state
}

// The pill/card CLOSE — the only way to end the room. Game unmounts never
// call this.
export function close() {
  if (!host) return
  cancelAnimationFrame(raf); raf = 0
  clearInterval(poll); poll = 0
  try { host.close() } catch { /* gone */ }
  host = null
  hostOpts = null
  phase = 'idle'
  publish()
}

export function subscribe(cb) {
  listeners.add(cb)
  cb(state)
  return () => { listeners.delete(cb) }
}
