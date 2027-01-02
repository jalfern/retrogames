// watchphonecheck — #1656 phone-WATCH contract, browser-free (this box has no
// Chrome — #1622 lineage; the layout contract is proven from source geometry
// instead of pixels, and CI advisories carry the pixel side). For every title
// the registry advertises WATCH, the gate proves:
//   1. the in-play pill is phone-sized (≥44pt, solid emerald, top-anchored —
//      never under the touch pad, which owns the bottom band);
//   2. the attract screen carries its own ▶ WATCH (Space start + Y seat,
//      or a named, justified skip for multi-screen/no-attract titles);
//   3. PauseOverlay offers the WATCH row for watched titles;
//   4. the gate itself is wired (alias, ci.yml, checks.mjs CORE).
// Run: npm run watchphonecheck   (~1 s, no dev server, no browser)
import { readFileSync } from 'node:fs'
import { Report } from './lib/harness.mjs'

const R = new Report('watchphonecheck')
const ok = (cond, label) => R.check(label, cond)
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

const PILL_MIN_H = 44

// ── registry: every title that advertises WATCH, mapped to its game dir ─────
const games = read('src/config/games.js')
const lazy = {}
for (const m of games.matchAll(/const (\w+) = (?:lazy\(\(\) => )?import\('\.\.\/games\/(\w+)'\)/g)) lazy[m[1]] = m[2]
for (const m of games.matchAll(/import (\w+) from '\.\.\/games\/(\w+)'/g)) lazy[m[1]] = m[2] // static default imports (Invaders, Defender)
for (const m of games.matchAll(/import \{([^}]+)\} from '\.\.\/games\/(\w+)'/g)) for (const n of m[1].split(',')) lazy[n.trim()] = m[2]
const entries = []
{
    let buf = null
    const flush = () => {
        if (!buf) return
        const comp = buf.match(/component: (\w+)/)?.[1]
        const dir = comp && lazy[comp]
        const p = buf.match(/path: '([^']+)'/)?.[1]
        if (dir && p && buf.includes('WATCH_HELP')) entries.push({ path: p, dir })
        buf = null
    }
    for (const line of games.split('\n')) {
        if (/^    \{/.test(line)) { flush(); buf = line; continue }
        if (buf != null) buf += '\n' + line
        if (/^    \},?$/.test(line)) flush()
    }
    flush()
}
ok(entries.length >= 58, `registry advertises WATCH on ${entries.length} titles (>=58 tripwire)`)
ok(new Set(entries.map((e) => e.dir)).size === entries.length, 'each WATCH title maps to exactly one game dir')

// Titles honestly without an attract ▶ WATCH — see PR #<this>. Multi-screen
// boots (title → hero-select) must not promise "watch" from a button that
// only inserts a coin; Zork has no attract screen at all.
// #4367 — titles whose shell geometry diverges from the canvas stage: the shared
// shell-relative bottom:'24%' lands ON the canvas content (the HI-SCORE line).
// Each named exception carries its justification; the pill anchors to the
// stage instead, riding the canvas's own safe strip (root-caused to #4367:
// SmashTV's shell is taller than its stage, which is why the shell-relative
// anchor swallows a canvas line — and which the toast and the HUD band make
// impossible to fix from the shell side).
const ATTRACT_ANCHOR_OVERRIDE = {
    SmashTV: { re: /bottom: '16%'/, note: 'stage-anchored safe strip (shell band overflows the stage) — #4367' },
    SpaceInvaders: { re: /bottom: bandBottom/, note: 'stage-anchored px from resize() — the integer-letterboxed stage makes shell-% land on the bunkers (measured pill-on-fort at 1280×720 and 390×844) — #4454' },
    IceClimber: { re: /bottom-3[\s\S]{0,120}right: 'calc\(0\.75rem \+ var\(--rail-w, 0px\)\)'|right-3\s+bottom-3/, note: 'corner pill in the bottom-right gutter (rail-inset since #5170: identical at phone widths where --rail-w is 0px) — the demo route never leaves the left floor, the shaft band and the shelf, so the only empty floor is well right of the massif (measured pill-over-climber at 390×667) — #4665' },
    RallyCoDriver: { re: /bottom: pillBox\.bottom/, note: 'stage-anchored px from the measured canvas box — the 480x270 canvas letterboxes inside the inset-0 shell, so a shell-% bottom rides the poster copy (measured pill-on-start-line at 1280x720) — #6052' },
    CometDrift: { re: /bottom: '21%'/, note: 'the 24% anchor merged the pill with the canvas 0.695H hint into one green band at 16:9 (measured 487..544); 21% separates the bands (hint 487..522, pill 527..566) — #8440' },
    CometDriftHD: { re: /bottom: 'calc\(22% - 50px\)'/, note: 'pill top pinned at 0.78H+6 at every height (offset = 0.22H − 50) — the old 24% anchor bisected the attract msg/blink band the canvas draws full-corridor at short heights (measured pill-on-msg at 440×420) — #5419' },
    Excitebike: { re: /bottom: pillBottom/, note: 'measured px: min(24% of the stage, the copy block\'s bottom + 12 px gap − 44 px pill) — the shell-% 24% float landed the pill on the PRESS/hint/AttractMessage lines at short stage heights (measured 7.7 px overlap at 1280×720, 38.5 px at 1280×500, 15.1 px at 375×667) — #13329' },
}

const SKIP_ATTRACT = {
    Zork: 'no attract screen (vm boots into the story)',
    IronRing: 'title → fighter select (a WATCH tap would not land in a run)',
    Gauntlet: 'title → hero select',
    FourHalls: 'title → hero select',
    BombDefuse: 'title → crew select (a WATCH tap would stop at the picker; the attract already self-drives the solver demo)',
    GravelYard: 'title → hands select (a WATCH tap would stop at the picker; the attract already self-drives the CPU crew demo)',
    ShortOrderShout: 'title → cooks select (a WATCH tap would stop at the picker; the attract already self-drives the CPU cooks demo)',
    FireCrew: 'title → crew select (a WATCH tap would stop at the picker; the attract already self-drives the CPU crew demo — the in-run pill seats seat 1)',
    ViperPit: 'title → fighter select (a WATCH tap would stop at the picker; the attract already self-drives the CPU bout demo — the in-run pill seats seat 1)',
    Rogue: 'no attract screen — the dungeon boots straight into play, so the pill sits on live ground from the first frame',
}

// ── shared chrome ─────────────────────────────────────────────────────────────
const pill = read('src/components/WatchButton.jsx')
const h = Number(pill.match(/height: (\d+)/)?.[1] ?? 0)
const mw = Number(pill.match(/minWidth: (\d+)/)?.[1] ?? 0)
ok(h >= PILL_MIN_H && mw >= 96, `pill is phone-sized (${h}px tall >= ${PILL_MIN_H}, min width ${mw})`)
ok(/bg-emerald-500 border-emerald-200 text-white/.test(pill), 'off state is solid emerald (not white/10 glass)')
ok(pill.includes("'▶ WATCH'") && pill.includes("'◼ TAKE'"), 'button text contract preserved (watchcheck reads it)')
ok(pill.includes('data-watch-toggle="1"'), 'in-play pill keeps data-watch-toggle (takeover listeners)')

const attract = pill.match(/export const AttractWatchButton[\s\S]*?\n\}/)?.[0] || ''
ok(attract.includes('data-watch-attract="1"'), 'AttractWatchButton exists with data-watch-attract')
ok(/fire\('keydown', 'Space'/.test(attract) && /fire\('keyup', 'Space'/.test(attract), 'attract tap dispatches Space (shell any-key start)')
ok(/setTimeout\([\s\S]*?fire\('keydown', WATCH_KEY/.test(attract), 'attract tap seats the watcher (KeyY) after the run is up')
ok(attract.includes('e.stopPropagation()'), 'attract tap stopPropagations (no double tap-to-start)')
ok(/style=\{PILL\}/.test(attract), 'attract button shares the phone-size pill geometry')

const pause = read('src/components/PauseOverlay.jsx')
ok(pause.includes('data-watch-pause="1"'), 'PauseOverlay has the WATCH row')
ok(/gameHasWatch\(game\)/.test(pause), 'WATCH row gated on the registry (watched titles only)')
ok(pause.includes('onResume()'), 'pause WATCH resumes before seating')
ok(/onResume\(\)[\s\S]*?fire\('keydown', WATCH_KEY/.test(pause), 'pause WATCH seats the watcher after resume')
ok(pause.includes('min-h-[44px] mt-2'), 'pause WATCH row is touch-sized')

const wj = read('src/utils/watch.js')
ok(/export const gameHasWatch/.test(wj) && wj.includes("startsWith('Y / WATCH')"), 'gameHasWatch keys off WATCH_HELP')
ok(wj.includes("WATCH_KEY = 'KeyY'"), 'WATCH key contract unchanged')

// ── per-title contract ────────────────────────────────────────────────────────
let mounted = 0
for (const { path, dir } of entries) {
    const src = read(`src/games/${dir}/index.jsx`)
    const short = path.replace('/', '')
    // in-play pill: mounted, !paused-scoped, top-anchored (never in the pad band)
    const wi = src.indexOf('<WatchButton')
    ok(wi >= 0, `${short}: in-play pill mounted`)
    if (wi >= 0) {
        // window around the pill's wrapper, minus any attract block inserted above it (#1656).
        // Strip from the whole source first: once comments grow between the block's
        // marker and the pill, the marker can fall outside the 600-char window and the
        // block's `bottom:` anchors leak into the measurement (#7656).
        const bare = src.replace(/\{\/\* #1656[\s\S]*?<\/div>\s*\)\}/g, '')
        const bi = bare.indexOf('<WatchButton')
        const around = bare.slice(Math.max(0, bi - 600), bi)
        ok(/!paused|padOn|attractUi/.test(around), `${short}: pill hides behind pause/attract screens`)
        // clear of the pad: top-anchored, or bottom lifted past the stick's
        // reach (vpadSize: stick ≈ 2.14·btn ≤ 180 px ≈ 11.5rem + margin).
        // Accept both plain rem and the safe-area calc form (#1653p1 law).
        // Or the #3960 short-viewport centre corridor (left: calc(50% ± …) +
        // translateX(-50%)) — at compact heights the pad stacks portrait and the
        // corridor between its clusters is the only clear band; padfitcheck
        // section 3 proves live, per engine, that it clears every leaf button.
        const b = around.match(/bottom: '(?:calc\()?([\d.]+)rem/)
        const corridor = /translateX\(-50%\)/.test(around) && /watch-wrapper-corridor/.test(src)
        ok(!/bottom:/.test(around) || corridor || (b && Number(b[1]) >= 12), `${short}: pill clear of the pad band`)
    }
    // attract button
    if (SKIP_ATTRACT[dir]) {
        ok(!src.includes('AttractWatchButton'), `${short}: attract WATCH skipped — ${SKIP_ATTRACT[dir]}`)
        continue
    }
    mounted++
    ok(src.includes('<AttractWatchButton'), `${short}: attract ▶ WATCH mounted`)
    const ai = src.indexOf('<AttractWatchButton')
    const ab = src.slice(Math.max(0, ai - 400), ai + 200)
    ok(/(screen|phase|uiMode) === 'attract'|attractUi/.test(ab), `${short}: attract button scoped to the attract screen`)
    const anchorOverride = ATTRACT_ANCHOR_OVERRIDE[dir]
    // #4489 — a title may ride the WATCH pill inside its copy-stack flow
    // (marker `watch-in-flow`) instead of floating a % anchor: a flow sibling
    // cannot cross the neighbouring copy at any viewport, and the overlay's
    // own pb- lift (>= pb-24 = 6rem) is its clearance from the bottom edge.
    const inFlow = /watch-in-flow/.test(ab)
    ok(anchorOverride ? anchorOverride.re.test(ab)
        : inFlow ? /pb-(?:2[4-9]|[3-9][0-9])\b/.test(src)
        : ab.includes("bottom: '24%'"),
    anchorOverride
        ? `${short}: attract button sits in the canvas safe strip — ${anchorOverride.note}`
        : inFlow
            ? `${short}: attract button rides the copy stack — flow pb clears the bottom edge (#4489)`
            : `${short}: attract button sits in the clear band above the pad zone`)
    // A flow child stacks above its overlay background by paint order; the
    // z-[70] wrapper law only guards the % float (nothing later in the DOM
    // covers the attract copy stack).
    ok(inFlow || ab.includes('z-[70]'), `${short}: attract button stacks above the attract overlay`)
    if (src.includes('net.active') || src.includes('netUi')) {
        ok(/!net\.active|!netUi/.test(ab), `${short}: net play excludes the attract WATCH (no guide online)`)
    }
}
ok(mounted === entries.length - Object.keys(SKIP_ATTRACT).length,
    `attract WATCH on ${mounted} titles = all advertised minus the named skips`)

// ── #2875 BOULDER DASH first-timer geometry (browser-free) ──────────────────
// The first-time pass moved chrome off the cave and labelled the clock. Each
// law is pinned from source so the layout cannot drift back: the HUD strip
// starts/ends clear of the fixed corner buttons (ARCADE ends ≈4.25rem, PAUSE+
// mute end ≈7.75rem), the in-play pill hides while a human drives (it used to
// sit on the spawn chamber for the whole run), and an open exit door FLASHES
// on the CA's own beat instead of staying a dark square with one green pixel.
// #5159: the left inset moved from an inline style to a Tailwind class and
// gained a >=1200px override — the shell's SideRails (#4688, 124px boards at
// z-45) ride over the canvas edge at that width, so the HUD must clear them.
{
    const src = read('src/games/BoulderDash/index.jsx')
    // #9537: the dock stacks into two rows below sm and the insets tighten to
    // the phone chrome — but the #2875 clearance is the law at EVERY width:
    // the phone floor is left 4.75rem (ARCADE ends ≈4.25rem) / right 7.75rem
    // (PAUSE+mute end ≈7.75rem), and sm-and-up keeps the old 5.5/8.25rem.
    ok(/left-\[calc\(4\.75rem[_+]+var\(--sal,0px\)\)\]/.test(src)
        && /right-\[calc\(7\.75rem[_+]+var\(--sar,0px\)\)\]/.test(src)
        && /sm:right-\[calc\(8\.25rem[_+]+var\(--sar,0px\)\)\]/.test(src),
        'bd: HUD strip is inset clear of the ARCADE / PAUSE+mute chrome cluster — the #2875 clearance holds at the phone floor too (#9537)')
    ok(/min-\[1200px\]:left-\[8\.5rem\]/.test(src),
        'bd: HUD clears the >=1200px SideRails (#5159 — the left board used to sit on the cave name)')
    ok(/>TIME</.test(src) && /hud\.timeSec/.test(src),
        'bd: the time bar carries a TIME label and a live seconds readout')
    ok(/screen === 'play' && !paused && watching &&/.test(src),
        'bd: the in-play pill hides while a human drives (seats via attract pill, pause row or Y)')
    ok(!/bottom: 'calc\(12\.5rem/.test(src),
        'bd: no pill floating over the spawn chamber any more')
    const door = src.slice(src.indexOf('// exit door'), src.indexOf('// exit door') + 1800)
    ok(/if \(open\) \{/.test(door) && /gs\.tick % 8/.test(door) && /rgba\(89,224,94/.test(door),
        'bd: the open exit door flashes and wears a halo (readable from across the cave)')
}

// ── self-wiring ───────────────────────────────────────────────────────────────
ok(JSON.parse(read('package.json')).scripts.watchphonecheck === 'node scripts/watchphonecheck.mjs', 'npm alias registered')
ok(read('.github/workflows/ci.yml').includes('npm run watchphonecheck'), 'ci.yml runs it (static job)')
ok(read('scripts/checks.mjs').includes("'watchphonecheck'"), 'checks.mjs CORE lists it')
// #3102: game-scope PRs must face these pins too — #3098 (a SuperMario-only diff
// moving the attract cluster into the pad zone) passed `static` because only
// `core` selected this check. Pin the route so deleting it reddens the nightly.
ok(read('scripts/checks.mjs').includes("keys.add('watchui')") && read('scripts/checks.mjs').includes('watchui: {'),
    'checks.mjs routes src/games/** diffs to this gate (#3102)')
ok(read('.github/workflows/ci.yml').includes("contains(fromJSON(env.KEYS), 'watchui')"),
    'ci.yml fires this gate for game-scope PRs (#3102)')

R.exit()
