// Shared plumbing for the self-verifying harness (see AGENTS.md > Self-verifying).
//
// Every check in scripts/*.mjs drives the DEV-only `window.__marioTest` hook in
// system Chrome. This module factors out the boilerplate that used to be
// copy-pasted into one-off drivers: dev-server preflight, browser launch, the
// "press a key to leave attract mode" gesture, and pass/fail reporting.
//
// Conventions:
//   - Browser comes from SHOT_CHANNEL (default 'chrome'), never a hardcoded
//     executable path, so the checks work off macOS too.
//   - Target URL comes from MARIO_URL (default localhost dev server).
//   - Checks exit non-zero on failure so npm run verify / CI can gate on them.

import { launchChrome } from './chromeboot.mjs'

export const URL_DEFAULT = process.env.MARIO_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/mario`
export const KEEP_URL_DEFAULT = process.env.KEEP_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/ironkeep`

export function opt(args, name, d) {
    const i = args.indexOf(name)
    return i >= 0 ? (args[i + 1] ?? true) : d
}

// #829/#836: the #737 feedback SDK (GameChrome's FeedbackButton) polls the relay's
// /status on EVERY game page. Off jalfern.com origins that request is CORS-rejected
// by design (the worker's Access-Control-Allow-Origin is prod-only), so a non-prod
// origin — the CI localhost, any dev server — ALWAYS logs two console.error lines:
// the CORS block (carries the relay URL in the message text) and "Failed to load
// resource" (carries it only in the resource location). That noise is not a game
// defect; a zero-page-error gate must not count it. Match it strictly on the relay
// URL so a genuine console.error elsewhere still fails the gate.
export const relayNoise = (text, loc) =>
    String(text || '').includes('retrogames.jalfern.workers.dev/status') ||
    (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))

// Fail fast when playwright-core is missing (the ladder imports it lazily).
try {
    await import('playwright-core')
} catch {
    console.error('playwright-core is not installed. Run `npm install` in the repo root first.')
    process.exit(1)
}

// Fail early with an actionable message instead of a 30s Playwright timeout.
export async function requireDevServer(url = URL_DEFAULT) {
    // #4807: retry/backoff, not a lone probe. The CI workflow proves vite is up
    // by curling ONE route, but Vite dev compiles each route's module graph on
    // its FIRST request. The first smoke check to run (tapstartcheck) pays that
    // cold transform for its own route inside a single 2s window; on software-
    // rendered CI that transform exceeds 2s, the abort fires, and the whole
    // nightly dies "No dev server at …/pacman" while every later check — warm —
    // passes. Poll across the same budget the CI readiness gate allows before
    // declaring the server absent (per-attempt timeout is generous so a slow
    // cold compile still counts as "up"; DEV_WAIT_MS overrides, for tests).
    const budgetMs = Number(process.env.DEV_WAIT_MS) || 60_000
    const deadline = Date.now() + budgetMs
    let lastStatus = null
    for (;;) {
        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
            if (res.ok) return
            lastStatus = res.status
        } catch { /* not listening yet, or Vite still compiling this route — retry */ }
        if (Date.now() >= deadline) break
        await new Promise(r => setTimeout(r, 1000))
    }
    if (lastStatus != null) {
        console.error(`Dev server answered ${lastStatus} at ${url} — restart \`npm run dev\`.`)
    } else {
        console.error(`No dev server at ${url} (waited ${Math.round(budgetMs / 1000)}s).`)
        console.error('Start it in another terminal: `npm run dev`')
        console.error('(Or point the check elsewhere: MARIO_URL=http://localhost:4173/retrogames/mario)')
    }
    process.exit(1)
}

export async function launch(opts = {}) {
    const channel = opts.channel || process.env.SHOT_CHANNEL || 'chrome'
    try {
        // #1622: the ladder in lib/chromeboot.mjs falls back to --single-process
        // and/or the bundled headless shell where full Chrome dies (no Aqua
        // session on launchd-kicked Studio sessions). browser.__bootMode carries
        // whichever mode booted. chromeboot also owns the CI sandbox flags and the
        // anti-throttling frame args (no page should tick in slow motion).
        return await launchChrome({
            channel,
            headless: opts.headless ?? true,
            extraArgs: ['--autoplay-policy=no-user-gesture-required', ...(opts.extraArgs || [])],
        })
    } catch (e) {
        console.error(`Could not launch browser (channel="${channel}" + single-process + headless shell all failed).`)
        console.error('Install Google Chrome, or run `npx playwright install chromium` and set SHOT_CHANNEL=chromium.')
        console.error(e.message)
        process.exit(1)
    }
}

// Open a game and wait until its DEV hook exists. The hook is import.meta.env.DEV
// only, so a production build makes this fail loudly rather than silently no-op.
// `hook` defaults to Mario's `__marioTest`; other titles pass their own name
// (IronKeep uses `__keepTest`) — see openGame below.
export async function openMario(browser, { url = URL_DEFAULT, viewport = { width: 900, height: 760 }, start = false, wait = 400 } = {}) {
    return openGame(browser, { url, viewport, start, wait, hook: '__marioTest' })
}

export async function openGame(browser, { url, viewport = { width: 900, height: 760 }, start = false, wait = 400, hook = '__marioTest', touch = false, decline = false, dsf = 2, relay = false, hookWait = 15000 } = {}) {
    // `touch: true` is the phone driver's way in: hasTouch flips the
    // page's touch capabilities and isMobile makes the primary pointer
    // coarse, so a game that withholds its pad from desktops still shows
    // it here — and a game that shows it everywhere fails the desktop page.
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch })
    page.setDefaultTimeout(60000)
    // #7491 C: belt and braces — a test browser never reaches the live relay
    // worker. The client gate (relayStatus.probeAllowed) already skips /status
    // probes off jalfern.com, so on a localhost page this aborts nothing; it
    // exists so any code path that bypasses the gate still cannot bill the
    // Worker + Durable Object. A check that needs the relay itself (a stub it
    // controls, or a deliberate production probe) opts in with relay:true.
    if (!relay) await page.route((u) => u.hostname === 'retrogames.jalfern.workers.dev', (r) => r.abort())
    page.on('pageerror', e => console.log('[pageerror]', e.message))
    page.on('console', m => { if (m.type() === 'error') console.log('[console.error]', m.text()) })
    // `decline: true` — the robot is not a consenting human (#1711): seed the
    // stored anonymous decline (watchcheck/bombdrive pattern) so a consent-gated
    // entry answers itself and never parks a modal over the tested world.
    if (decline) await page.addInitScript(() => {
        try { localStorage.setItem('retrogames-consent-v1', JSON.stringify({ anon: { motion: false, voice: false, at: Date.now() } })) } catch { /* private mode: the gate stays, as on a real declined-to-store device */ }
    })
    await page.goto(url, { waitUntil: 'load' })
    try {
        // hookWait is a CAP, not a delay — a fast node still answers in under a
        // second. Lane d's node mounts a dsf-2 WebGL first frame in ~27.5 s
        // (software GL in the headless shell; the #7294 scout note's recipe), so
        // callers that record there pass a patient cap (#9543).
        await page.waitForFunction((h) => !!window[h], hook, { timeout: hookWait })
    } catch {
        console.error(`window.${hook} is missing.`)
        console.error('That hook only exists on the DEV server — this check must target `npm run dev`, not a built bundle.')
        await browser.close()
        process.exit(1)
    }
    if (start) {
        await page.keyboard.press('ArrowRight') // gesture: unlocks audio + leaves attract
        await page.waitForTimeout(wait)
    }
    return page
}

/**
 * Slow the CPU down on purpose. `--throttle 8` is how a laptop reproduces a GitHub
 * runner: without it every timing-shaped check here passes at 60 fps on this machine and
 * reds on CI, which is the worst failure mode a check can have — green where it is looked
 * at most often. So the 3D drivers take a throttle flag, the slow box gets reproduced
 * locally, and "does this still hold when the machine cannot keep up?" is a flag rather
 * than a surprise.
 */
export async function throttleCPU(page, rate = 1) {
    if (!rate || rate <= 1) return null
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate })
    console.log(`  ..    CPU throttled ${rate}x — a low frame rate is the point, not a failure`)
    return cdp
}

// Tiny assertion recorder. Usage:
//   const r = new Report('audcheck')
//   r.check('music advancing', s1.step !== s2.step, `${s1.step} -> ${s2.step}`)
//   r.exit()
export class Report {
    constructor(name) { this.name = name; this.rows = []; this.failed = 0; this.skipped = 0 }
    /**
     * A question this machine could not ask is not a question the game answered wrong.
     * `heistplay` skips the checks shaped like seconds once the runner has been measured
     * under its frame-rate floor — because the alternative is twenty red rows about a
     * stealth model that was never given a chance to be seen, filed against the game.
     * Skips are counted and printed, so a green run still says what it did not look at.
     */
    skip(label, detail = '') {
        this.rows.push({ label, pass: null, detail })
        this.skipped++
        console.log(`  SKIP  ${label}${detail ? '  (' + detail + ')' : ''}`)
    }
    check(label, pass, detail = '') {
        this.rows.push({ label, pass: !!pass, detail })
        if (!pass) this.failed++
        console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`)
        return !!pass
    }
    info(label, detail) { console.log(`  ..    ${label}${detail !== undefined ? '  ' + detail : ''}`) }
    exit(browser) {
        const total = this.rows.length - this.skipped
        console.log(`\n${this.name}: ${total - this.failed}/${total} checks passed` +
            (this.skipped ? `, ${this.skipped} SKIPPED` : '') +
            (this.failed ? `  — ${this.failed} FAILED` : '  — OK'))
        if (browser?.close) return browser.close().then(() => process.exit(this.failed ? 1 : 0))
        process.exit(this.failed ? 1 : 0)
    }
}
