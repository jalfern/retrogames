// ONLINE 2P RELAY (#531) — pure room logic, shared by three hosts:
//   relay/worker.js   Cloudflare Worker + Durable Object (production)
//   relay/server.mjs  plain Node/ws server (netcheck browser tier)
//   scripts/netcheck.mjs  in-process unit tier
// The relay NEVER runs the game: it forwards JSON pads between exactly two
// browsers. Lockstep, seeds and desync checks live client-side (src/utils/
// lockstep.js); the relay only moves bytes and guards the free tier:
// 4-letter codes (no I/O/0/1), 512B messages, a per-room rate window, an
// idle-room alarm and a global room cap.

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/
export const MAX_MSG = 512
export const RATE_MAX = 240
export const RATE_WINDOW = 1000
export const IDLE_MS = 90000
export const REG_TTL_MS = 3600000
export const MAX_ROOMS = 120
export const MAX_MEMBERS = 2
export const ROOM_CAP_MAX = 4
// 'pad','hs','start' are the lockstep wire (#531, Gauntlet). The rest are the
// reusable ROOM layer (#845): 'roster' is server->all presence, 'go' host->all
// kickoff, 'st' every-racer->others live state, 'fin' racer->host finish report,
// 'res' host->all per-heat results, 'pod' host->all final podium, 'bye' graceful
// leave. 'pick' (#2476) is the char-select handshake the fighting cabinets run
// (ViperPit, IronRing): challenger -> host, before 'go'. It was missing from
// the allowlist, so the relay silently dropped every challenger pick — the
// gate and README both believed the packet shipped; only the two-Chrome live
// drive (vipernet) could see it. Every room type is forwarded to ALL OTHER
// members (see relay()), which is what makes the same relay serve a 2P
// lockstep AND a 4P ghost race.
// 'spec'/'sv0'/'sh' (#3244 item 2, TidalRush spectate): a watcher announces
// itself with 'spec'; the host answers mid-race with 'sv0' (seed, bay, tick,
// rider roster) plus 'sh' chunks — the pad history that lets the watcher
// fast-forward its own deterministic sim to the live tick.
export const FORWARD_TYPES = ['pad', 'hs', 'start', 'roster', 'go', 'st', 'fin', 'res', 'pod', 'bye', 'pick', 'spec', 'sv0', 'sh']

export function makeCode(rand) {
    let s = ''
    for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)]
    return s
}

export function newRoom(code, maxMembers = MAX_MEMBERS) {
    const max = Math.max(1, Math.min(ROOM_CAP_MAX, maxMembers | 0 || MAX_MEMBERS))
    return { code, members: [], rate: 0, win: 0, max }
}

// rosterOf builds the server->all presence broadcast: which seats are live and
// the room's capacity, so every client can fill the remaining seats with CPUs.
export function rosterOf(room) {
    return { t: 'roster', n: room.members.length, cap: room.max, slots: room.members.map((m) => m.slot) }
}

// join returns { ok, slot, peers } or { ok:false, err }. A rejoin of the same
// id reclaims its seat (browser reload mid-room); otherwise a full room refuses.
export function join(room, id) {
    const again = room.members.find((m) => m.id === id)
    if (again) return { ok: true, slot: again.slot, peers: room.members.length, rejoin: true }
    if (room.members.length >= room.max) return { ok: false, err: 'full' }
    // #12088: first FREE slot, not members.length — leave() splices a hole when
    // a ghost twin's close lands after its reconnect already took a slot, and an
    // append-only slot then handed the NEXT joiner a seat two members already
    // held ([0,2,2] on the wire). Seats never move; holes get reused.
    let slot = 0
    while (room.members.some((m) => m.slot === slot)) slot++
    room.members.push({ id, slot })
    return { ok: true, slot, peers: room.members.length }
}

export function leave(room, id) {
    const i = room.members.findIndex((m) => m.id === id)
    if (i < 0) return { gone: false, empty: room.members.length === 0 }
    room.members.splice(i, 1)
    return { gone: room.members.length > 0, empty: room.members.length === 0 }
}

// relay is the ONLY data path: rate-window guard, size is the caller's job
// (workers get bytes first), type allowlist, forward to the other member only.
export function relay(room, fromId, obj) {
    const now = Date.now()
    if (now - room.win > RATE_WINDOW) { room.win = now; room.rate = 0 }
    room.rate++
    if (room.rate > RATE_MAX) return { ok: false, err: 'rate' }
    if (!obj || typeof obj !== 'object' || FORWARD_TYPES.indexOf(obj.t) < 0) return { ok: false, err: 'type' }
    const to = room.members.filter((m) => m.id !== fromId).map((m) => m.id)
    return { ok: true, to }
}

export function newRegistry() {
    return { rooms: new Map() }
}

// registry guards the free tier: at most MAX_ROOMS live codes. Entries older
// than REG_TTL_MS are stale leases (crashed rooms) and get reclaimed.
export function registryAdd(reg, code, now) {
    if (reg.rooms.has(code)) return true
    if (reg.rooms.size >= MAX_ROOMS) {
        for (const [c, at] of reg.rooms) if (now - at > REG_TTL_MS) reg.rooms.delete(c)
        if (reg.rooms.size >= MAX_ROOMS) return false
    }
    reg.rooms.set(code, now)
    return true
}

// CORS (#886) — the FEEDBACK button lives on jalfern.com pages but talks to this
// worker on *.workers.dev, so every /status fetch and /feedback POST is
// cross-origin: without Access-Control-Allow-Origin the browser kills the request
// (the button never shows) and the POST preflight never reaches GitHub. Allowed
// origins are the arcade and its deploy surface plus localhost for dev/QA. An
// unknown origin gets NO ACAO header — the browser blocks it, which is the point:
// this endpoint files GitHub issues, so the allowlist is its only front door.

export const CORS_ALLOW = [
    'https://jalfern.com',
    'https://www.jalfern.com',
    'https://retrogames.jalfern.workers.dev',
]
export const CORS_ALLOW_METHODS = 'GET,PATCH,POST,OPTIONS'
// x-session-key (#1711 S8): reads of the private store carry the key as a
// custom header, so the preflight must allow it or the browser kills the
// admin read before it ever reaches the worker.
export const CORS_ALLOW_HEADERS = 'content-type,x-session-key'
export const CORS_MAX_AGE = '86400'

export function corsOrigin(origin) {
    if (!origin || typeof origin !== 'string') return null
    if (CORS_ALLOW.indexOf(origin) >= 0) return origin
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin
    return null
}

export function corsHeaders(origin) {
    const allow = corsOrigin(origin)
    if (!allow) return {}
    return {
        'access-control-allow-origin': allow,
        'access-control-allow-methods': CORS_ALLOW_METHODS,
        'access-control-allow-headers': CORS_ALLOW_HEADERS,
        'access-control-max-age': CORS_MAX_AGE,
        vary: 'Origin',
    }
}

// FEEDBACK (#737) — the in-game feedback button files GitHub issues THROUGH this
// relay so the GitHub token stays server-side and never reaches the browser. The
// payload is a game report: a note plus a screenshot, game/build/state metadata,
// and — the core of it — the last 30 seconds of input in the SAME
// retrogames-rec/v1 shape QA already replays. validateFeedback() is the single
// gate on that payload (size caps so a tester can't POST a 10 MB screenshot); it
// is pure so the token-free part of filing is provable in plain Node.

export const FB_MAX_NOTE = 2000
export const FB_MAX_SCREENSHOT = 1_500_000 // base64 data-url bytes
export const FB_MAX_STATE = 4000
export const FB_MAX_DIAG = 8000
export const FB_MAX_INPUT = 200_000
export const FB_MAX_PADS = 30 * 60 // hard ceiling: 30 s @ 60 fps
export const FB_LABELS = ['feedback']
export const FB_AWAIT_LABEL = 'needs-approval'

const byteLen = (v) => {
    try { return new TextEncoder().encode(JSON.stringify(v)).length } catch { return Infinity }
}

// validateFeedback returns { ok:true } or { ok:false, err }. Every cap is a
// cheap type/size check — no game runs here, the relay only ever files text.
export function validateFeedback(body) {
    if (!body || typeof body !== 'object') return { ok: false, err: 'body must be an object' }
    const note = typeof body.note === 'string' ? body.note.trim() : ''
    if (!note) return { ok: false, err: 'note required' }
    if (note.length > FB_MAX_NOTE) return { ok: false, err: `note too long (>${FB_MAX_NOTE})` }
    if (typeof body.gameId !== 'string' || !body.gameId || body.gameId.length > 64) {
        return { ok: false, err: 'gameId required' }
    }
    if (body.build !== undefined && (typeof body.build !== 'string' || body.build.length > 40)) {
        return { ok: false, err: 'bad build' }
    }
    if (body.route !== undefined && (typeof body.route !== 'string' || body.route.length > 200)) {
        return { ok: false, err: 'bad route' }
    }
    if (body.ua !== undefined && (typeof body.ua !== 'string' || body.ua.length > 200)) {
        return { ok: false, err: 'bad ua' }
    }
    if (body.screenshot !== undefined) {
        if (typeof body.screenshot !== 'string' || !body.screenshot.startsWith('data:image/')
            || body.screenshot.length > FB_MAX_SCREENSHOT) {
            return { ok: false, err: 'bad screenshot' }
        }
    }
    if (body.state !== undefined) {
        if (!body.state || typeof body.state !== 'object' || byteLen(body.state) > FB_MAX_STATE) {
            return { ok: false, err: 'bad state' }
        }
    }
    if (body.diag !== undefined) {
        if (!body.diag || typeof body.diag !== 'object' || byteLen(body.diag) > FB_MAX_DIAG) {
            return { ok: false, err: 'bad diag' }
        }
    }
    if (body.input !== undefined) {
        const inp = body.input
        if (!inp || typeof inp !== 'object') return { ok: false, err: 'bad input' }
        if (inp.seed !== undefined && !Number.isInteger(inp.seed)) return { ok: false, err: 'bad seed' }
        if (inp.ticks !== undefined && (!Number.isInteger(inp.ticks) || inp.ticks < 1)) return { ok: false, err: 'bad ticks' }
        if (!Array.isArray(inp.pads)) return { ok: false, err: 'input.pads must be an array' }
        if (inp.pads.length > FB_MAX_PADS) return { ok: false, err: 'too many pads' }
        for (let i = 0; i < inp.pads.length; i++) {
            const f = inp.pads[i]
            // #737: the stream is per-tick — frames are DENSE (t = i+1), one pad
            // per 60 Hz tick. A sparse event list (the pre-fix shape, #1088) drops
            // the gaps between presses and cannot be replayed, so it is refused.
            if (!f || typeof f !== 'object' || f.t !== i + 1) {
                return { ok: false, err: 'pad frames must be per-tick dense (t = i+1)' }
            }
            if (f.pad !== undefined && typeof f.pad !== 'string' && typeof f.pad !== 'object') {
                return { ok: false, err: 'bad pad codec' }
            }
        }
        if (inp.ticks !== undefined && inp.ticks !== inp.pads.length) return { ok: false, err: 'ticks must equal pads.length' }
        if (byteLen(inp) > FB_MAX_INPUT) return { ok: false, err: 'input too large' }
    }
    return { ok: true }
}

// A tester key other than Jon's quarantines the report behind needs-approval
// "as today" (the phone-friend tier). Jon's key files straight into feedback.
export function feedbackLabels(isJon) {
    return isJon ? FB_LABELS.slice() : FB_LABELS.concat(FB_AWAIT_LABEL)
}

// #737 follow-up ("what happened to my test?"): a quarantined report must SAY why.
// Jon's iPhone report landed behind needs-approval with zero explanation and both
// lanes skip quarantine, so it looked like the button swallowed his test. The body
// now carries a self-diagnosis line — key-present-but-rejected (JON_KEY missing or
// stale in the worker env) vs no-key-at-all (device never opened the link).
// The key value itself NEVER appears; only its presence is described.
export function quarantineNote(body, isJon) {
    if (isJon) return null
    return body && typeof body.key === 'string' && body.key
        ? 'Quarantined: a tester key was offered but did not match — check the relay JON_KEY secret is deployed.'
        : 'Quarantined: no tester key from this device — open the one-time key link (or paste the key in the panel) to skip approval.'
}

// #905: the filed issue used to SAY "data URL attached" and then attach nothing —
// a screenshot QA could never view. The body now carries a placeholder instead;
// the worker uploads the PNG as a real issue asset (uploads.github.com) and
// patches the placeholder with the CDN markdown. If the upload fails the
// placeholder becomes an honest note, never a fake claim. The HTTP status rides
// along so the failure is debuggable from the issue alone (#737: uploads failed
// silently on Jon's report).
export const FB_SHOT_PLACEHOLDER = '{{SCREENSHOT}}'

// #1295: a bare status is not a diagnosis — every production upload since #1222
// failed with a bare "(http 403)" and the reason (the relay's GITHUB_TOKEN lacks
// push access for release assets) was unprovable from the issue. GitHub's error
// BODY is the diagnosis: a scope gap says "Must have push access…", a rate limit
// says so too. Capture it (one body read: JSON `message` when JSON, raw text
// otherwise) and carry it in the honest line, truncated — the line stays one
// sentence. The body is read exactly ONCE (a consumed Response cannot be read
// twice), so text comes first and JSON is parsed from it when possible.
export async function screenshotErrorReason(res) {
    if (!res || typeof res !== 'object') return ''
    let body = null
    if (typeof res.text === 'function') {
        try { body = String(await res.text()) } catch { return '' }
    } else if (typeof res.json === 'function') {
        try { body = await res.json() } catch { return '' }
    } else {
        return ''
    }
    if (body === null) return ''
    if (typeof body === 'object') {
        return typeof body.message === 'string' && body.message ? body.message.slice(0, 160) : ''
    }
    let text = String(body)
    try {
        const j = JSON.parse(text)
        if (j && typeof j.message === 'string' && j.message) return j.message.slice(0, 160)
    } catch { /* not JSON — raw snippet below */ }
    return text.replace(/\s+/g, ' ').trim().slice(0, 160)
}

export function screenshotMarkdown(url, status, err) {
    if (typeof url === 'string' && /^https:\/\//.test(url)) return `![feedback screenshot](${url})`
    let why = ''
    if (Number.isInteger(status)) why = ` (http ${status}`
    if (err) why += `: ${String(err)}`
    if (why) why += ')'
    return `Screenshot captured but the relay upload failed${why} — ask the reporter to re-send.`
}

// #1222: the endpoint above USED to upload to `POST /repos/{repo}/issues/{n}/assets`
// on uploads.github.com. That path is dead for server-side uploads — reproduced live
// with a valid repo-scoped token: raw bodies answer 400 "Multipart form data required"
// and canonical multipart answers 422 "Bad Size" at ANY size (254 B … 14 KB, with or
// without X-GitHub-Api-Version). It now serves only the browser-session flow.
// Release assets still take raw binary (documented) and a PUBLISHED release's
// browser_download_url renders in issue markdown, so every feedback screenshot rides
// one persistent, published `feedback-assets` release, created on first use.
// The token needs repo write (classic `repo` / fine-grained Contents:write) — a
// token that can file issues but not releases gets the honest failure line.

export const FB_ASSET_TAG = 'feedback-assets'

const SHOT_EXT = { png: 'png', jpg: 'jpg', jpeg: 'jpg', gif: 'gif', webp: 'webp' }

export function screenshotContentType(dataUrl) {
    const m = /^data:image\/(png|jpe?g|gif|webp)[;,]/.exec(String(dataUrl || ''))
    const t = m ? m[1] : 'png'
    return t === 'jpg' || t === 'jpeg' ? 'image/jpeg' : `image/${t}`
}

export function screenshotAssetName(number, ts, dataUrl) {
    const m = /^data:image\/(png|jpe?g|gif|webp)[;,]/.exec(String(dataUrl || ''))
    const ext = SHOT_EXT[m ? m[1] : 'png'] || 'png'
    return `feedback-${number >>> 0}-${ts}.${ext}`
}

// uploadScreenshot never throws: { url } on success, { url: null, status?, err? }
// on any failure (status = the HTTP status when GitHub answered; err = the
// server's own words on why, #1295). `fetchImpl` is injectable so feedbackcheck
// drives the whole flow against a fake GitHub.
export async function uploadScreenshot({ fetchImpl, apiUrl, repo, number, dataUrl, headers, now = Date.now() }) {
    const doFetch = fetchImpl || fetch
    const jsonHeaders = { ...headers, 'content-type': 'application/json' }
    let release = null
    try {
        const res = await doFetch(`${apiUrl}/repos/${repo}/releases/tags/${FB_ASSET_TAG}`, { headers: jsonHeaders })
        if (res.ok) release = await res.json()
    } catch { /* probe failed: try to create below */ }
    if (!release || !release.id) {
        try {
            const res = await doFetch(`${apiUrl}/repos/${repo}/releases`, {
                method: 'POST',
                headers: jsonHeaders,
                body: JSON.stringify({
                    tag_name: FB_ASSET_TAG,
                    name: 'Feedback screenshots',
                    body: 'Screenshots filed by players through the in-game FEEDBACK button. Managed by the relay — do not delete.',
                    draft: false,
                    prerelease: false,
                }),
            })
            if (res.ok) release = await res.json()
        } catch { /* honest line below */ }
    }
    if (!release || !release.id) return { url: null }
    if (release.draft) {
        // A draft release's download URLs are NOT public — publishing is mandatory,
        // not cosmetic (verified: draft asset fetch 404s without auth).
        try {
            await doFetch(`${apiUrl}/repos/${repo}/releases/${release.id}`, {
                method: 'PATCH',
                headers: jsonHeaders,
                body: JSON.stringify({ draft: false }),
            })
        } catch { /* url may still be public if the tag was already published */ }
    }
    let bin
    try {
        const b64 = String(dataUrl).split(',')[1] || ''
        bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    } catch { return { url: null } }
    if (!bin.length) return { url: null }
    const base = release.upload_url
        ? String(release.upload_url).replace(/\{[^}]*\}$/, '')
        : `https://uploads.github.com/repos/${repo}/releases/${release.id}/assets`
    const name = screenshotAssetName(number, now, dataUrl)
    try {
        const res = await doFetch(`${base}?name=${encodeURIComponent(name)}`, {
            method: 'POST',
            headers: { ...headers, 'content-type': screenshotContentType(dataUrl) },
            body: bin,
        })
        if (res.ok) {
            const j = await res.json().catch(() => null)
            return j && j.browser_download_url ? { url: j.browser_download_url } : { url: null }
        }
        return { url: null, status: res.status, err: await screenshotErrorReason(res) }
    } catch { return { url: null } }
}

// GitHub issue payload from a validated report. No secrets, no network here — the
// worker attaches the Authorization header. The token NEVER appears in the body.
export function buildFeedbackIssue(body, isJon) {
    const note = body.note.trim()
    const title = `FEEDBACK ${body.gameId}: ${note.split('\n')[0].slice(0, 68)}`
    const lines = [note, '']
    lines.push('```', `game:  ${body.gameId}`, `build: ${body.build || '?'}`, `route: ${body.route || '?'}`)
    if (body.ua) lines.push(`ua:    ${body.ua}`)
    lines.push('```')
    if (body.state) lines.push('', 'State:', '```json', JSON.stringify(body.state, null, 2), '```')
    if (body.diag) lines.push('', 'Diagnostics:', '```json', JSON.stringify(body.diag, null, 2), '```')
    if (body.input) {
        const ticks = body.input.ticks ?? body.input.pads.length
        lines.push('', `Last ${body.input.durationSec || 30}s of input (seed ${body.input.seed ?? '?'}, ${ticks} ticks @ ${body.input.tickRate || 60} Hz, retrogames-rec/v1):`, '```json', JSON.stringify(body.input), '```')
    }
    if (body.screenshot) lines.push('', FB_SHOT_PLACEHOLDER)
    const why = quarantineNote(body, isJon)
    if (why) lines.push('', why)
    return { title, body: lines.join('\n'), labels: feedbackLabels(!!isJon) }
}

export function registryRemove(reg, code) {
    reg.rooms.delete(code)
}

export function registryCount(reg) {
    return reg.rooms.size
}

// SESSION STORE (#1711) — PLAICRAFT S1: human recordings leave the phone into
// a private R2 bucket behind this worker. The rules live HERE (pure, Node-
// provable); worker.js is only the R2 plumbing and scripts/recordcheck.mjs
// drives the same envelope contract against a stub. The store is private:
// reads answer only from this worker (the bucket is never public), and an
// upload without a motion grant is refused at the door even if a buggy client
// sent one — the consent rule is enforced twice on purpose.

export const SES_MAX_BODY = 20_000_000 // 30 min of opus base64 is ~8 MB; cap generously

// validateSessionEnvelope({ recording, player, consent }) — {ok} or {ok:false,
// err}. Light structural checks (the deep recording validation is client-side
// and in recordcheck); the CONSENT rules are the load-bearing part:
//   recording must be a rec/v1|v2 file with a sane game id + seed + ticks;
//   consent.motion must be true — a store write without it is refused;
//   a recording carrying a voice section requires consent.voice as well.
export function validateSessionEnvelope(env) {
    if (!env || typeof env !== 'object') return { ok: false, err: 'not an object' }
    const rec = env.recording
    if (!rec || typeof rec !== 'object') return { ok: false, err: 'recording required' }
    if (rec.format !== 'retrogames-rec/v1' && rec.format !== 'retrogames-rec/v2') return { ok: false, err: 'bad format tag' }
    if (typeof rec.game !== 'string' || !/^[a-z0-9][a-z0-9-]{0,40}$/.test(rec.game)) return { ok: false, err: 'bad game id' }
    if (!Number.isInteger(rec.seed)) return { ok: false, err: 'seed must be an integer' }
    if (!Number.isInteger(rec.ticks) || rec.ticks < 1) return { ok: false, err: 'ticks must be a positive integer' }
    if (!Number.isInteger(rec.players) || rec.players < 1 || rec.players > 4) return { ok: false, err: 'players must be 1..4' }
    if (typeof env.player !== 'string' || !env.player || env.player.length > 64) return { ok: false, err: 'player label required (1..64 chars)' }
    const consent = env.consent
    if (!consent || consent.motion !== true) return { ok: false, err: 'consent.motion required' }
    if (rec.voice !== undefined && consent.voice !== true) return { ok: false, err: 'voice section without voice consent' }
    return { ok: true }
}

// sessionKey: game/date-seedN-<rand>.json — prefixes group by game (R2 list
// is prefix-first) and the human-readable part makes a leaked key explain
// itself. `stamp` is the server upload time (ISO), `randHex` server entropy.
export function sessionKey(rec, stamp, randHex) {
    const day = String(stamp).slice(0, 10)
    return `${rec.game}/${day}-seed${rec.seed}-${String(randHex).slice(0, 10)}.json`
}

// sessionMeta: what the admin listing shows WITHOUT downloading bodies
// (stored as R2 customMetadata at put time).
export function sessionMeta(rec, player) {
    return {
        game: rec.game,
        seed: String(rec.seed),
        ticks: String(rec.ticks),
        players: String(rec.players),
        // #1711 audit trail (Chrome 157, 2026-11-18): a take whose voice section
        // exists but holds ZERO track bytes has no audio — the section is the
        // RECORD of the ask (consent, declines), not proof of capture. Deriving
        // the flag from the section's presence listed broken-capture takes as
        // audio:true and the admin view lied. Flag = bytes present.
        audio: rec.voice && Array.isArray(rec.voice.tracks) && rec.voice.tracks.length > 0 ? '1' : '0',
        player: String(player),
    }
}

// READ LOCKDOWN (#1711 S8, Jon 2026-11-11 19:14Z) — "anyone with the URL
// could list and download voice recordings": GET /sessions and
// GET /sessions/<key> answer only to a caller presenting the deployed
// JON_KEY in the x-session-key header. Uploads keep the consent door and
// nothing else ("Uploads stay as they are"). Constant-time compare so the
// answer-time does not grade how close a guess was; MISSING is refused too.
// Fail-closed: if the worker has no JON_KEY secret, nobody reads — the
// bucket is never readable un-authenticated, capability or not.
export const SES_READ_HEADER = 'x-session-key'

function constTimeEq(aStr, bStr) {
    const a = new TextEncoder().encode(aStr)
    const b = new TextEncoder().encode(bStr)
    let diff = a.length ^ b.length
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i % b.length]
    return diff === 0
}

export function sessionReadOk(provided, jonKey) {
    if (typeof jonKey !== 'string' || !jonKey) return false
    if (typeof provided !== 'string' || !provided) return false
    return constTimeEq(provided, jonKey)
}

// WRITE DOOR SEPARATION (audit #2142 finding 1b; NO-FALLBACK per the #1711
// audit of 2026-11-14, item 1) — the relabel PATCH must not ride the same key
// the lanes hold. #2157 puts JON_KEY (the READ key) into a lane-readable file;
// if reads and writes shared it, that file would open the store's only write.
// PATCH authenticates ONLY against `writeKey` (worker secret SESSION_WRITE_KEY):
//   - writeKey deployed -> ONLY the write key opens PATCH; the read key is
//     refused there (lanes holding it stay read-only);
//   - writeKey NOT deployed -> NOTHING opens it. The old jonKey fallback is
//     removed: while `writeKey:false` on /status, the store takes no edits at
//     all, and a caller waving the read key at the write door gets the same
//     refusal as any wrong key. A deploy window must never be a side door.
export function sessionWriteOk(provided, writeKey) {
    if (typeof writeKey !== 'string' || !writeKey) return false
    if (typeof provided !== 'string' || !provided) return false
    return constTimeEq(provided, writeKey)
}

export function sessionRow(key, meta, uploadedAt) {
    const m = meta || {}
    return {
        key,
        game: m.game || '',
        player: m.player || '',
        seed: Number(m.seed || 0),
        ticks: Number(m.ticks || 0),
        players: Number(m.players || 1),
        audio: m.audio === '1',
        uploadedAt: m.uploadedAt || uploadedAt || '',
    }
}

// RELABEL (#1711, #2093 item 1) — the store's one permitted write-after-upload:
// repair a seat's provenance from 'model' to 'human'. Why this exists: auto-
// record (#2058/#2090) only ever captures HUMAN starts, so takes stored before
// the source-stamp fix (Jon's three iPhone takes, 2026-11-11) label seat 0
// `model` when the evidence says a human drove. The operation is FIXED so the
// door can never become a general editor:
//   - body is exactly { seat } — any other field is refused (SHAPE law,
//     fail-closed: an unknown patch field means a client we did not design);
//   - the only kind that may change is 'model', and only to 'human';
//   - model→human IS the laundering direction (audit #2142): a bot drive that
//     gets relabelled would otherwise read as human play forever. So the edit
//     is NOT silent — the seat carries `relabeledFrom: 'model'`, the old
//     `modelId` (kept, not dropped: evidence of what drove it) and
//     `relabeledAt`. Grading (auditTakeSources) never counts a stamped seat
//     as human evidence; the human→model reverse is refused outright.
//   - pads, raw, ping, voice and metadata live outside the patch entirely.
// The route authenticates with the separate write key (sessionWriteOk above,
// audit #2142 finding 1b) — constant-time, fail-closed: without any key
// deployed the worker can write nothing.

export const SES_KEY_RE = /^[a-z0-9][a-z0-9-]{0,40}\/[0-9-]{10}-seed\d+-[a-f0-9]{10}\.json$/
export const SES_MAX_SEATS = 4

export function validateSessionPatch(body) {
    if (!body || typeof body !== 'object') return { ok: false, err: 'body must be an object' }
    for (const k of Object.keys(body)) {
        if (k !== 'seat') return { ok: false, err: `unknown patch field: ${k}` }
    }
    const seat = body.seat
    if (!Number.isInteger(seat) || seat < 0 || seat >= SES_MAX_SEATS) return { ok: false, err: `seat must be an integer 0..${SES_MAX_SEATS - 1}` }
    return { ok: true, seat }
}

// applySessionRelabel returns { ok, rec } with a NEW object (the stored parse
// is never half-mutated) or { ok:false, err } naming why the edit is refused.
// opts.now (epoch ms) pins relabeledAt for deterministic Node pins; the worker
// passes Date.now(), and omitting it still stamps real time — the trace is
// never omissible, only testable.
export function applySessionRelabel(rec, seat, opts = {}) {
    if (!rec || typeof rec !== 'object') return { ok: false, err: 'bad recording' }
    if (!Array.isArray(rec.slots)) return { ok: false, err: 'recording has no slots array' }
    const slot = rec.slots[seat]
    if (!slot || typeof slot !== 'object') return { ok: false, err: `seat ${seat}: no such seat in this take` }
    if (!slot.source || typeof slot.source !== 'object') return { ok: false, err: `seat ${seat}: source missing — nothing to relabel` }
    if (slot.source.relabeledFrom !== undefined) return { ok: false, err: `seat ${seat}: already relabeled (${slot.source.relabeledFrom}->${slot.source.kind}) — one-way repair, only 'model' may become 'human'` }
    if (slot.source.kind !== 'model') return { ok: false, err: `seat ${seat}: kind is '${slot.source.kind}', only 'model' may become 'human'` }
    // The audit stamp (#2142 finding 1a): the edit leaves a trace IN THE FILE.
    const stamp = { kind: 'human', relabeledFrom: 'model' }
    if (slot.source.modelId !== undefined) stamp.modelId = slot.source.modelId
    const at = Number(opts.now)
    stamp.relabeledAt = new Date(Number.isFinite(at) ? at : Date.now()).toISOString()
    const out = { ...rec }
    out.slots = rec.slots.map((s, i) => (i === seat ? { ...s, source: stamp } : s))
    return { ok: true, rec: out, stamped: stamp }
}

// HUMAN EVIDENCE (#1711 acceptance, audit #2142 finding 1c) — "Jon plays 3
// sessions" counts NATIVE human seats only. A relabeled seat carries the audit
// stamp, so grading sees it as what it is: repaired provenance, not proof of
// thumbs. auditTakeSources splits a take's seats three ways so the evidence
// report can flag relabeled takes instead of counting them.
export function countsAsHumanSource(source) {
    return !!(source && typeof source === 'object' && source.kind === 'human' && source.relabeledFrom === undefined)
}

export function auditTakeSources(rec) {
    const out = { human: 0, relabeled: 0, other: 0 }
    for (const s of ((rec && rec.slots) || [])) {
        if (s && s.source && s.source.kind === 'human') {
            if (s.source.relabeledFrom === undefined) out.human++
            else out.relabeled++
        } else out.other++
    }
    return out
}
