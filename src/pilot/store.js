// Arcade OS pilot — the per-game override store (#9840).
//
// One localStorage key holds the whole pilot state: the opt-in flag and the
// per-game overrides (layout, response, presentation). The store is the
// rollback: `?pilot=0` or the panel's reset clears it, and the branch itself
// is isolated — nothing here ever reaches the catalog or a default.
//
// Pure module with an injectable storage (Node-checkable).

import { RESPONSE_DEFAULTS, validResponse } from './response.js'
import { PRES_DEFAULTS, PILOT_PROFILES } from './profiles.js'

export const STORE_KEY = 'arcadeos.pilot.v1'

export function defaultStore() {
  return { enabled: false, games: {} }
}

export function loadStore(storage) {
  try {
    const raw = storage?.getItem(STORE_KEY)
    if (!raw) return defaultStore()
    const parsed = JSON.parse(raw)
    return normalize(parsed)
  } catch {
    return defaultStore()
  }
}

export function saveStore(store, storage) {
  try { storage?.setItem(STORE_KEY, JSON.stringify(normalize(store))) } catch { /* private mode: pilot still runs, nothing persists */ }
}

// Normalize on every read/write: a corrupt or foreign blob can never hand the
// pilot an invalid layout or response, and an override for a game outside the
// six is dropped (the pilot is limited to six opt-in profiles).
export function normalize(store) {
  const out = defaultStore()
  out.enabled = store?.enabled === true
  const games = store?.games && typeof store.games === 'object' ? store.games : {}
  for (const [path, profile] of Object.entries(PILOT_PROFILES)) {
    const g = games[path]
    if (!g || typeof g !== 'object') continue
    const entry = {}
    if (profile.layouts.includes(g.layout)) entry.layout = g.layout
    const resp = { ...RESPONSE_DEFAULTS, ...(profile.baseline || {}), ...(g.response || {}) }
    if (validResponse(resp)) entry.response = resp
    const pres = { ...PRES_DEFAULTS, ...(g.presentation || {}) }
    if (typeof pres.size === 'number' && pres.size >= 0.8 && pres.size <= 1.4) entry.presentation = { ...entry.presentation, size: pres.size }
    if (typeof pres.opacity === 'number' && pres.opacity >= 0.3 && pres.opacity <= 1) entry.presentation = { ...entry.presentation, opacity: pres.opacity }
    if (pres.hand === 'left' || pres.hand === 'right') entry.presentation = { ...entry.presentation, hand: pres.hand }
    if (pres.place === 'bottom' || pres.place === 'middle') entry.presentation = { ...entry.presentation, place: pres.place }
    out.games[path] = entry
  }
  return out
}

export function gameOverride(store, path) {
  return store?.games?.[path] || {}
}

export function setGameOverride(store, path, patch) {
  const next = normalize({
    ...store,
    games: { ...store.games, [path]: { ...gameOverride(store, path), ...patch } },
  })
  return next
}

export function resetGame(store, path) {
  const games = { ...store.games }
  delete games[path]
  return normalize({ ...store, games })
}

export function resetAll() {
  return defaultStore()
}

// The opt-in switch. `?pilot=1` opts in for this browser and keeps it across
// navigations (a pilot the player chose once); `?pilot=0` rolls it back.
// Neither touchs the catalog, any default, or any other game.
export function applyUrlFlag(store, search) {
  try {
    const p = new URLSearchParams(search)
    const v = p.get('pilot')
    if (v === '1') return { ...store, enabled: true }
    if (v === '0') return resetAll()
  } catch { /* no URLSearchParams: ignore */ }
  return store
}
