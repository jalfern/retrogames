// RELAY PROBE GATE + CACHE (#7491) — one /status probe per tab session, shared
// by the feedback button (probeFeedback) and the session store (probeStore).
//
// The live Cloudflare worker bills a Worker request AND a Durable Object
// request per /status probe, and the lanes' test browsers were the bulk of the
// volume: every game page in every check probed the production relay on load,
// hundreds of times a day, with no real visitor behind any of it (Cloudflare
// hit the free-plan Durable Objects ceiling on 12-11 and 12-14). Two laws here
// keep that from recurring:
//
//   GATE  — a probe only fires where the reply is read by someone who wants
//           it: an origin the worker CORS-accepts AND that has real readers
//           (jalfern.com), or an explicit QA opt-in (?relay=/?store= relocates
//           the probe to a stub the check controls). Plain Node — the harness
//           checks — has no window, so the gate stands down and the caller's
//           own base/fetchImpl runs untouched.
//   CACHE — the reply is cached in sessionStorage, so a reload in the same tab
//           re-reads the capability without re-fetching, and the feedback +
//           store probes mounting on one page load share a single in-flight
//           request (#7491 D: one probe per page).
//
// Failures are NEVER cached: a relay that was down retries on the next page
// load instead of pinning "off" for the rest of the tab session.

export const RELAY_ORIGINS = [
    'https://jalfern.com',
    'https://www.jalfern.com',
    'https://retrogames.jalfern.workers.dev',
]

const CACHE_KEY = 'rg.relayStatus'
const HAS_WIN = typeof window !== 'undefined'

// One in-flight probe per base: the feedback button and the session store
// mounting on the same page load share a single /status request (#7491 D).
const inflight = new Map()

// Where does this page's probe point? ?relay=/?store= relocate (ws->http, the
// same mapping storeFromQuery uses); otherwise the caller's default host.
export function probeBase(search, fallback) {
    try {
        const q = new URLSearchParams(String(search || ''))
        const s = q.get('store') || q.get('relay')
        if (s) return s.replace(/^ws/, 'http')
    } catch { /* malformed query: keep the default */ }
    return fallback
}

// May this page probe at all? See the GATE law above. ?feedback=1 is NOT an
// opt-in here — it is the feedback button's own force-on override (probeFeedback
// returns true without ever reaching a fetch); the store must not start
// billing the live relay just because the button was forced on.
export function probeAllowed({ search = '', origin = null, fetchImpl = null } = {}) {
    if (fetchImpl) return true                       // a check owns the network — never gated
    if (!HAS_WIN) return true                        // plain Node — the caller's base/fetch runs
    if (/[?&](relay|store)=/.test(search)) return true // QA relocated to a stub it controls
    return RELAY_ORIGINS.indexOf(origin) >= 0        // only origins with real readers
}

function readCache(base) {
    if (!HAS_WIN) return null
    try {
        const raw = window.sessionStorage.getItem(CACHE_KEY)
        if (!raw) return null
        const j = JSON.parse(raw)
        return j && j.base === base && j.status && typeof j.status === 'object' ? j.status : null
    } catch { return null }
}

function writeCache(base, status) {
    if (!HAS_WIN) return
    try { window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ base, status })) } catch { /* private mode */ }
}

// The shared probe. Returns { ok, status, err?, gated? }; `status` is the full
// /status JSON on success. Never throws — a relay that is down reads as
// { ok:false }, the same practical answer the clients already handled. Only a
// successful read is cached (#7491: a failure must not pin "off" for the tab).
export async function probeStatus({ base, search = '', origin = null, fetchImpl = null } = {}) {
    const cached = readCache(base)
    if (cached) return { ok: true, status: cached }
    if (!probeAllowed({ search, origin, fetchImpl })) return { ok: false, status: null, gated: true }
    // globalThis.fetch: Node 22+ has it (the harness checks probe a local sim
    // with no fetchImpl), browsers have window.fetch. The GATE above — not this
    // fallback — is what keeps a test browser off the live relay.
    const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null)
    if (!doFetch) return { ok: false, status: null, err: 'no fetch' }
    if (inflight.has(base)) return inflight.get(base)
    const p = (async () => {
        try {
            const res = await doFetch(`${base}/status`)
            if (!res.ok) return { ok: false, status: null, err: `http ${res.status}` }
            const j = await res.json().catch(() => null)
            if (!j) return { ok: false, status: null, err: 'bad status body' }
            writeCache(base, j)
            return { ok: true, status: j }
        } catch (e) {
            return { ok: false, status: null, err: String((e && e.message) || e) }
        } finally {
            inflight.delete(base)
        }
    })()
    inflight.set(base, p)
    return p
}