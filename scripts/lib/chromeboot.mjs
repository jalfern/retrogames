// chromeboot — #1622: launch a browser that WORKS on nodes where full Chrome dies.
//
// The Studio (and any launchd-kicked session with no Aqua GUI session — no
// WindowServer, no gui/<uid> domain) cannot run full Google Chrome headless:
// Chrome aborts inside TransformProcessType/_RegisterApplication trying to
// register with the window server, and even chrome-headless-shell dies on
// `bootstrap_check_in` of its Mach port rendezvous unless started with
// `--single-process`. That silently killed every lane's screenshots for days
// (PR #1583: "blocked by dead Chrome on this box").
//
// Fix: try, in order —
//   1. the configured channel (default 'chrome'), as before
//   2. same channel + --single-process
//   3. playwright's bundled headless shell (channel omitted)
//   4. headless shell + --single-process
// The first mode that boots is recorded in a mode file; later launches hoist
// it to the front (fast path) until it fails or the file goes stale. The
// successful mode is stamped on the browser object as `browser.__bootMode`.
//
// #7776 boot validation: "boots" used to mean "one page opened" — but a
// --single-process shell on a node WITHOUT an Aqua session survives one page
// and then aborts the WHOLE browser (SIGTRAP in CrBrowserMain) when a second
// browsing context is created: browser.newPage() #2. Measured deterministic on
// gpu3090 (crash report chrome-headless-shell.real-2026-12-15-135545.ips;
// browser.isConnected() is already false right after the throw), and the
// one-page-only constraint has been documented in tmdlinkdrive.mjs since
// #1622. The 30-min mode cache could hoist such a shell as "healthy", and
// every multi-page check then died mid-run (ddragoncheck: yard leg open,
// movie leg's second page aborts the browser). So every NON-natural ladder
// rung is now validated before it is cached or returned (validateBoot below):
// 'ok' rungs cache as before, 'dead' rungs are skipped, 'weak' rungs (the
// +sp-on-headless case) are never cached — they come back only as last resort,
// relaunched fresh and unvalidated, when nothing else on the node boots. The
// natural rung (the caller's own channel, first or hoisted) skips validation
// and re-caches on use exactly as before, so healthy nodes pay nothing.
//
// Pure parts (bootLadder, shotsField) are pinned by scripts/chromesmokecheck.mjs.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const MODE_FILE = process.env.CHROME_MODE_FILE || '/tmp/forge/chromeboot.mode'
export const SMOKE_FILE = process.env.CHROME_SMOKE_FILE || '/tmp/forge/chrome-smoke.json'
// cached mode trusted for 30 min; smoke status shown on the pulse for 12 h
const MODE_TTL_S = 30 * 60
const SMOKE_TTL_S = 12 * 3600

const chanName = (c) => (c ? String(c) : 'shell')

// Ordered attempts: [{ mode, channel|null, single }]. `channel` null means
// playwright's bundled headless shell. Cached mode (if it names an attempt)
// is hoisted to the front; duplicates collapse.
export function bootLadder(channel = 'chrome', cached = null) {
    const attempts = [
        { mode: chanName(channel), channel, single: false },
        { mode: chanName(channel) + '+sp', channel, single: true },
        { mode: 'shell', channel: null, single: false },
        { mode: 'shell+sp', channel: null, single: true },
    ]
    const seen = new Set()
    const list = attempts.filter((a) => !seen.has(a.mode) && seen.add(a.mode))
    if (cached) {
        const i = list.findIndex((a) => a.mode === cached)
        if (i > 0) list.unshift(...list.splice(i, 1))
    }
    return list
}

function readCachedMode(nowS = Date.now() / 1000) {
    try {
        const [mode, stamp] = readFileSync(MODE_FILE, 'utf8').trim().split(/\s+/)
        if (mode && stamp && nowS - Number(stamp) < MODE_TTL_S) return mode
    } catch { /* no cache */ }
    return null
}

function writeMode(mode, nowS = Math.floor(Date.now() / 1000)) {
    try { mkdirSync(dirname(MODE_FILE), { recursive: true }); writeFileSync(MODE_FILE, `${mode} ${nowS}\n`) } catch { /* best effort */ }
}

// Launch with the ladder. Throws the LAST attempt's error when every mode
// fails. Never process.exit here — callers own the failure UX.
export const MUTE_ARGS = process.env.SHOT_AUDIO === '1' ? [] : ['--mute-audio']

// #7776: prove a rung can carry MORE than one page before caching it or
// handing it out. Tier 1: one probe page, held VALIDATE_HOLD_MS — a rung that
// cannot hold a single page is 'dead'. Tier 2: a second page on top — on
// --single-process builds without an Aqua session the second context aborts
// the whole browser, so a rung that dies here is 'weak': single-page only.
// `newPage` opens the probe page (browser.newPage for the launch path;
// context.newPage for the persistent path — extra TABS in the caller's own
// context, the surface tmdlinkdrive's two-tab pattern uses; a second CONTEXT
// would false-'dead' a persistent shell). Probe pages are always closed;
// the browser is never touched beyond that.
export const VALIDATE_HOLD_MS = 6000   // single-page stability window (observed: 6 s+ holds)
export const VALIDATE_SETTLE_MS = 1500 // settle for the second page: a survivor stays alive

export async function validateBoot(browser, newPage) {
    let first = null
    let second = null
    // Page has no isConnected() in this playwright-core build; isClosed() is
    // the page-level liveness, browser.isConnected() the browser-level one.
    const alive = (p) => p && !p.isClosed() && browser.isConnected()
    try {
        first = await newPage(browser)
        await new Promise((r) => setTimeout(r, VALIDATE_HOLD_MS))
        if (!alive(first)) return 'dead'
        second = await newPage(browser)
        await new Promise((r) => setTimeout(r, VALIDATE_SETTLE_MS))
        return alive(second) ? 'ok' : 'weak'
    } catch {
        return first ? 'weak' : 'dead' // probe threw: the browser died mid-probe
    } finally {
        for (const p of [second, first]) {
            try { if (p && !p.isClosed()) await p.close() } catch { /* best effort */ }
        }
    }
}

export async function launchChrome({ channel, headless = true, extraArgs = [], quiet = false } = {}) {
    const ch = channel ?? (process.env.SHOT_CHANNEL || 'chrome')
    const ciArgs = process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []
    const envArgs = (process.env.SHOT_EXTRA_ARGS || '').split(/\s+/).filter(Boolean)
    const frameArgs = [
        '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        // #7792: test browsers must not play game audio through the machine's speakers. --mute-audio only
        // silences the output device (the Web Audio graph still runs); SHOT_AUDIO=1 opts a run back in.
        ...MUTE_ARGS,
    ]
    const { chromium } = await import('playwright-core')
    const launchOptsFor = (a) => ({
        ...(a.channel ? { channel: a.channel } : {}),
        headless,
        args: [...frameArgs, ...ciArgs, ...envArgs, ...(a.single ? ['--single-process'] : []), ...extraArgs],
    })
    let lastErr = null
    let lastResort = null // { mode, browser } — a rung that validated 'weak' (#7776)
    for (const a of bootLadder(ch, readCachedMode())) {
        const natural = a.mode === chanName(ch)
        try {
            const browser = await chromium.launch(launchOptsFor(a))
            if (!natural) {
                const verdict = await validateBoot(browser, (b) => b.newPage())
                if (verdict === 'dead') {
                    browser.close().catch(() => {})
                    lastErr = new Error(`chromeboot: ${a.mode} died on first boot (#7776)`)
                    continue
                }
                if (verdict === 'weak') {
                    // The second probe page took the browser down (+sp on a node
                    // without Aqua). Never cache it. Remember the rung even with
                    // the dead browser in hand — the observed case is a dead
                    // browser, and the post-ladder relaunch below rebuilds it.
                    if (!lastResort) lastResort = { mode: a.mode, browser }
                    lastErr = new Error(`chromeboot: ${a.mode} boots single-page only (#7776)`)
                    continue
                }
            }
            if (lastResort) lastResort.browser.close().catch(() => {}) // a better rung booted; drop the weak hold
            writeMode(a.mode)
            try { Object.defineProperty(browser, '__bootMode', { value: a.mode, configurable: true }) } catch { /* frozen impl */ }
            if (!natural && !quiet) {
                console.error(`chromeboot: ${chanName(ch)} cannot boot here — using ${a.mode} (#1622)`)
            }
            return browser
        } catch (e) {
            lastErr = e
        }
    }
    if (lastResort) {
        // Nothing multi-page booted on this node: a single-page browser still
        // beats no browser (the pre-#7776 behavior on Aqua-less nodes). Return
        // the held one if it somehow survived, else relaunch the rung FRESH,
        // unvalidated — single-page use of a +sp shell is stable, and the mode
        // is never written to the cache, so the next natural boot self-heals.
        if (lastResort.browser.isConnected()) {
            try { Object.defineProperty(lastResort.browser, '__bootMode', { value: lastResort.mode, configurable: true }) } catch { /* frozen impl */ }
            if (!quiet) console.error(`chromeboot: no multi-page mode here — ${lastResort.mode} is single-page only (#7776)`)
            return lastResort.browser
        }
        const a = bootLadder(ch).find((x) => x.mode === lastResort.mode)
        if (a) {
            try {
                const fresh = await chromium.launch(launchOptsFor(a))
                try { Object.defineProperty(fresh, '__bootMode', { value: a.mode, configurable: true }) } catch { /* frozen impl */ }
                if (!quiet) console.error(`chromeboot: no multi-page mode here — ${a.mode} relaunched fresh, single-page only (#7776)`)
                return fresh
            } catch (e) {
                lastErr = e
            }
        }
    }
    throw lastErr ?? new Error('chromeboot: no launch attempts')
}

// launchPersistentChrome — same ladder as launchChrome, but with a stable
// profile directory (#1711 S6: IndexedDB must SURVIVE the browser closing —
// that is the phone kill-test; a plain launch gets a fresh ephemeral profile
// every time). Returns the BrowserContext (persistent contexts own their
// browser; close via ctx.close(), the browser via ctx.browser()).
export async function launchPersistentChrome({ userDataDir, channel, headless = true, extraArgs = [], quiet = false, ...ctxOpts } = {}) {
    if (!userDataDir) throw new Error('chromeboot: launchPersistentChrome needs userDataDir')
    const ch = channel ?? (process.env.SHOT_CHANNEL || 'chrome')
    const ciArgs = process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []
    const envArgs = (process.env.SHOT_EXTRA_ARGS || '').split(/\s+/).filter(Boolean)
    const frameArgs = [
        '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        // #7792: test browsers must not play game audio through the machine's speakers. --mute-audio only
        // silences the output device (the Web Audio graph still runs); SHOT_AUDIO=1 opts a run back in.
        ...MUTE_ARGS,
    ]
    const { chromium } = await import('playwright-core')
    const ctxOptsFor = (a) => ({
        ...(a.channel ? { channel: a.channel } : {}),
        headless,
        args: [...frameArgs, ...ciArgs, ...envArgs, ...(a.single ? ['--single-process'] : []), ...extraArgs],
        ...ctxOpts,
    })
    let lastErr = null
    let lastResort = null // { mode, ctx } — a rung that validated 'weak' (#7776)
    for (const a of bootLadder(ch, readCachedMode())) {
        const natural = a.mode === chanName(ch)
        try {
            const ctx = await chromium.launchPersistentContext(userDataDir, ctxOptsFor(a))
            if (!natural) {
                // Probe the surface persistent callers actually use: extra TABS
                // in this context (tmdlinkdrive's two-tab pattern), not a second
                // context — a second context would false-'dead' the rung.
                const verdict = await validateBoot(ctx.browser(), () => ctx.newPage())
                if (verdict === 'dead') {
                    ctx.close().catch(() => {})
                    lastErr = new Error(`chromeboot: ${a.mode} died on first boot (#7776, persistent)`)
                    continue
                }
                if (verdict === 'weak') {
                    if (!lastResort) lastResort = { mode: a.mode, ctx }
                    lastErr = new Error(`chromeboot: ${a.mode} boots single-page only (#7776, persistent)`)
                    continue
                }
            }
            if (lastResort) lastResort.ctx.close().catch(() => {}) // a better rung booted; drop the weak hold
            writeMode(a.mode)
            try { Object.defineProperty(ctx, '__bootMode', { value: a.mode, configurable: true }) } catch { /* frozen impl */ }
            return ctx
        } catch (e) {
            lastErr = e
        }
    }
    if (lastResort) {
        // Same last-resort contract as launchChrome: held context if it
        // survived, else relaunch the rung fresh, unvalidated, never cached.
        if (lastResort.ctx.browser().isConnected()) {
            try { Object.defineProperty(lastResort.ctx, '__bootMode', { value: lastResort.mode, configurable: true }) } catch { /* frozen impl */ }
            if (!quiet) console.error(`chromeboot: no multi-page mode here — ${lastResort.mode} is single-page only (#7776, persistent)`)
            return lastResort.ctx
        }
        const a = bootLadder(ch).find((x) => x.mode === lastResort.mode)
        if (a) {
            try {
                const fresh = await chromium.launchPersistentContext(userDataDir, ctxOptsFor(a))
                try { Object.defineProperty(fresh, '__bootMode', { value: a.mode, configurable: true }) } catch { /* frozen impl */ }
                if (!quiet) console.error(`chromeboot: no multi-page mode here — ${a.mode} relaunched fresh, single-page only (#7776, persistent)`)
                return fresh
            } catch (e) {
                lastErr = e
            }
        }
    }
    throw lastErr ?? new Error('chromeboot: no persistent launch attempts')
}

// Pulse field (#1622 rule): say so on the pulse instead of quietly skipping
// screenshots. `status` is the parsed SMOKE_FILE (null/absent/stale → unknown).
export function shotsField(status, nowS = Math.floor(Date.now() / 1000)) {
    if (!status || typeof status.at !== 'number' || nowS - status.at > SMOKE_TTL_S) return 'shots=unknown'
    if (status.ok) return `shots=ok(${status.mode || '?'})`
    return `shots=broken(${status.reason || 'launch'})`
}
