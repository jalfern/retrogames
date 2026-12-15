// SESSION STORE client (#1711) — PLAICRAFT S1: a recorded human session can
// leave the phone and reach the Studio. The store is a private Cloudflare R2
// bucket behind the existing relay worker (retrogames/relay): POST /sessions
// puts one recording object, GET /sessions lists them, GET /sessions/<key>
// reads one back. Until Jon creates the bucket + binding and redeploys the
// worker, the capability flag (GET /status -> sessions: true) stays false and
// this module refuses uploads honestly — a client never sees a broken button
// (#737 pattern: capability-gate, don't guess).
//
// Consent is enforced HERE, at the last moment before bytes leave the device,
// on top of whatever the caller already checked (defence in depth):
//   - no motion consent  -> nothing happens at all (zero fetch calls);
//   - motion yes, voice no -> the upload goes WITHOUT the voice section and
//     without voiceCmd (spoken words are voice-derived), as an honest v1 file.
// The gate lives in consent.js#uploadAllowed so Node can pin it with mutants.

import { validate } from './recording.js'
import { uploadAllowed } from './consent.js'
import { playerId } from './player.js'
import { probeBase, probeStatus } from './relayStatus.js'

export const STORE_DEFAULT = 'https://retrogames.jalfern.workers.dev'

// storeFromQuery mirrors relayFromQuery: ?relay=wss://host also relocates the
// store (same worker answers both), ?store=https://host overrides alone.
export function storeFromQuery(search, fallback = STORE_DEFAULT) {
    const q = new URLSearchParams(String(search || ''))
    const s = q.get('store')
    if (s) return s.replace(/^ws/, 'http')
    const r = q.get('relay')
    if (r) return r.replace(/^ws/, 'http')
    return fallback
}

// probeStore reads the capability flag. Never throws: a relay that is down
// reads as "not configured", which is the same practical answer.
// #7491: gated + cached in relayStatus — a test browser never bills the live
// worker, and the feedback + store probes on one page load share one request.
// The harness checks (Node) pass their own base and the gate stands down.
export async function probeStore(base = STORE_DEFAULT, { fetchImpl = null } = {}) {
    let search = ''
    let origin = null
    if (typeof window !== 'undefined' && typeof location !== 'undefined') {
        search = location.search || ''
        origin = location.origin
        if (base === STORE_DEFAULT) base = probeBase(search, STORE_DEFAULT) // ?relay=/?store= relocate
    }
    const r = await probeStatus({ base, search, origin, fetchImpl })
    if (!r.ok) return { ok: false, sessions: false, err: r.gated ? 'probe gated off this origin' : (r.err || 'relay unreachable') }
    return { ok: true, sessions: !!(r.status && r.status.sessions) }
}

// uploadSession(rec, { player, consent, base, fetchImpl }) — the only path to
// the store. Returns { ok, uploaded, reason?, key? }; `uploaded:false` with a
// reason is a normal outcome (no consent / store absent), not a throw.
// #1711 audit 1: the player label has NO default anymore — a valid named
// identity (from opts or the take's own stamp) is required before the fetch
// (no-fallback, the same ruling as #2142's write door). The store stays
// lenient so cached old bundles keep working; the client can no longer send
// the fixed label 'player'.
export async function uploadSession(rec, opts = {}) {
    const { consent = null, base = STORE_DEFAULT, fetchImpl = null } = opts
    const bad = validate(rec)
    if (bad) return { ok: false, uploaded: false, reason: `invalid recording: ${bad}` }
    const pid = opts.player ? playerId(opts.player) : (rec.player ? playerId(rec.player) : null)
    if (!pid) return { ok: false, uploaded: false, reason: 'named player required' }
    const gate = uploadAllowed(rec, consent)
    if (!gate.ok) return { ok: false, uploaded: false, reason: gate.reason }
    const strips = gate.strips || []
    const payload = strips.length ? (() => {
        const clone = { ...rec }
        for (const k of strips) delete clone[k]
        // voice stripped from a v2 file -> the remainder IS a v1 file by the
        // format rule (v2 requires a voice section), so retag honestly.
        if (clone.voice === undefined && clone.format === 'retrogames-rec/v2') clone.format = 'retrogames-rec/v1'
        return clone
    })() : rec
    const recheck = validate(payload)
    if (recheck) return { ok: false, uploaded: false, reason: `strip produced invalid file: ${recheck}` }
    const f = fetchImpl || globalThis.fetch
    try {
        const res = await f(`${base}/sessions`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                recording: payload,
                player: pid,
                consent: { motion: true, voice: consent ? !!consent.voice : false, at: (consent && consent.at) || null },
            }),
        })
        if (!res.ok) {
            let err = `http ${res.status}`
            try { const j = await res.json(); if (j && j.err) err = j.err } catch { /* non-json error body */ }
            return { ok: false, uploaded: false, reason: err }
        }
        const j = await res.json()
        return { ok: true, uploaded: true, key: j.key || null, stripped: strips }
    } catch (e) {
        return { ok: false, uploaded: false, reason: `store unreachable: ${String((e && e.message) || e)}` }
    }
}

// listSessions is the admin read (scripts/sessions.mjs and any future admin
// page ride it). Returns { ok, sessions: [ { key, game, player, seed, ticks,
// players, audio, uploadedAt } ] }. Since the read lockdown (#1711 S8) the
// store answers reads only with the JON_KEY in x-session-key; `opts.key`
// carries it (callers read it from env — keys never hardcode). Without it
// the honest answer is ok:false reason:'unauthorized'.
export async function listSessions(opts = {}) {
    const { base = STORE_DEFAULT, limit = 50, key = null, fetchImpl = null } = opts
    const f = fetchImpl || globalThis.fetch
    try {
        const res = await f(`${base}/sessions?limit=${encodeURIComponent(String(limit))}`,
            key ? { headers: { 'x-session-key': String(key) } } : undefined)
        if (!res.ok) {
            let err = `http ${res.status}`
            try { const j = await res.json(); if (j && j.err) err = j.err } catch { /* ignore */ }
            return { ok: false, sessions: [], reason: err }
        }
        const j = await res.json()
        return { ok: true, sessions: Array.isArray(j.sessions) ? j.sessions : [] }
    } catch (e) {
        return { ok: false, sessions: [], reason: `store unreachable: ${String((e && e.message) || e)}` }
    }
}

// fetchSession (#1712) — read ONE stored take back as a parsed recording
// (the dataset builder pulls every listed key through here). Same read
// lockdown as listSessions: the JON_KEY rides x-session-key; honest
// ok:false with a reason when the store refuses or is unreachable.
export async function fetchSession(key, opts = {}) {
    const { base = STORE_DEFAULT, key: jonKey = null, fetchImpl = null } = opts
    const f = fetchImpl || globalThis.fetch
    try {
        const res = await f(`${base}/sessions/${encodeURIComponent(String(key))}`,
            jonKey ? { headers: { 'x-session-key': String(jonKey) } } : undefined)
        if (!res.ok) {
            let err = `http ${res.status}`
            try { const j = await res.json(); if (j && j.err) err = j.err } catch { /* ignore */ }
            return { ok: false, reason: err }
        }
        const rec = await res.json()
        return { ok: true, recording: rec }
    } catch (e) {
        return { ok: false, reason: `store unreachable: ${String((e && e.message) || e)}` }
    }
}

// tickSeconds converts a tick count to world-seconds for the admin listing
// (fixed timestep 60 Hz — WORLD seconds, per the harness law).
export const tickSeconds = (ticks) => Math.round((ticks / 60) * 10) / 10

// relabelSession (#2093 item 1) — the admin write: repair seat provenance on
// a stored take (model→human, the ONE operation the worker's PATCH route
// allows — core.applySessionRelabel grades every edit). Rides the same read
// lockdown as the listing: `key` carries JON_KEY in x-session-key, so this is
// run as `JON_KEY=<secret> npm run sessions -- relabel <key> --seat 0`, never
// from a phone. Returns { ok, reason? }; the store's own refusal (422 'kind
// is ...' etc.) surfaces verbatim in `reason`.
export async function relabelSession(key, opts = {}) {
    const { seat = 0, base = STORE_DEFAULT, key: jonKey = null, fetchImpl = null } = opts
    const f = fetchImpl || globalThis.fetch
    try {
        const res = await f(`${base}/sessions/${encodeURIComponent(String(key))}`, {
            method: 'PATCH',
            headers: jonKey ? { 'content-type': 'application/json', 'x-session-key': String(jonKey) } : { 'content-type': 'application/json' },
            body: JSON.stringify({ seat }),
        })
        let j = null
        try { j = await res.json() } catch { /* non-json answer is itself the finding */ }
        if (!res.ok) return { ok: false, reason: (j && j.err) || `http ${res.status}` }
        return { ok: true, key: (j && j.key) || key, seat: (j && j.seat) ?? seat, relabeledAt: (j && j.relabeledAt) || null }
    } catch (e) {
        return { ok: false, reason: `store unreachable: ${String((e && e.message) || e)}` }
    }
}
