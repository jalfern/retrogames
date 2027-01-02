// watchpillcheck — #1653 part 1, browser-free: the WATCH pill/toast never
// falls into the #437 chrome column on a phone, and the two top-right game
// HUD corners the QA issue named (LunarLander ALT/HORIZ, MarioKart place)
// keep measurable margins off the pill.
//
// #1622 keeps Chrome dead on this studio host, so "capture at 390x844 and
// eyeball it" is not a thing here. What IS provable: every pill wrapper rides
// the same safe-area insets as GameChrome (PAUSE lives at 12px + var(--sat),
// ~29px tall — the band CometDrift's scene.js already pins as CHROME_BAND
// 78), the toast default clears the pill and clamps to the viewport, and the
// HUD-corner geometry for LL/Kart can be re-derived at Node from constants
// parsed straight out of the shipped source (the pins below). Computed
// margins, not eyeballed ones. The "does it look nice" capture stays the QA
// lane's job on a healthy node (#1650 lineage) — everything here is law.
// #4048 adds the PADS rect: the fleet dock moved 3.5→4.75rem so pills no
// longer hang through the PADS pill's band, and the toast default followed
// one notch (6.75→8rem) to keep its gap over the lifted pill.
import { Report } from './lib/harness.mjs'
import { readFileSync, readdirSync } from 'node:fs'

const rep = new Report('WATCH pill/toast chrome law (#1653 p1, browser-free)')
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const REM = 16

// ---- shared law -------------------------------------------------------------
const PILL_W = 112, PILL_H = 44         // WatchButton's fixed size (pinned below; #1656 44pt solid pill)
const CHROME_INSET = 0.75 * REM        // #437 corner inset (GameChrome literals, pinned)
const CHROME_H = 29                    // ~29px chrome button (CometDrift scene.js, pinned)
const GAP = 8                          // thumb gap between stacked tappable chrome
const BAND = 78                        // CometDrift CHROME_BAND (pinned below)
const TOAST_H1 = 24, TOAST_H2 = 38    // one/two wrapped lines of the banner (py-1 + border + 13px lines)
const MONO_ADV = 0.58                  // conservative monospace advance (em); real UI mono ≥ 0.6
const TRACK = 0.1                      // tracking-widest = 0.1em

// Viewports: portrait + its landscape rotation. sat/sab from device reality
// (iPhone 12/13: 47 top / 34 home indicator; 14 Pro: 59/34; Pixel-ish: 24).
// In landscape the notch moves SIDEWAYS: top inset drops to 0 and the same
// inset lands on sal/sar (modelled symmetric — the honest worst case).
const DEVICES = [
    { name: 'se', w: 375, h: 667, sat: 0, sab: 0 },
    { name: 'iphone12', w: 390, h: 844, sat: 47, sab: 34 },
    { name: 'iphone14pro', w: 393, h: 852, sat: 59, sab: 34 },
    { name: 'pixel', w: 412, h: 915, sat: 24, sab: 24 },
]
const VPS = DEVICES.flatMap((d) => [
    { ...d, mode: 'portrait' },
    { name: `${d.name}-land`, w: d.h, h: d.w, sat: 0, sab: d.sat > 0 ? 0 : d.sat,
      sal: d.sat > 0 ? Math.min(d.sat, 59) : 0, sar: d.sat > 0 ? Math.min(d.sat, 59) : 0, mode: 'landscape' },
])

const intersect = (a, b) =>
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0 &&
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0

// #437 corner chrome at a viewport (fixed-position, viewport-anchored).
const pauseRect = (vp) => ({ x: vp.w - CHROME_INSET - (vp.sar || 0) - 62, y: CHROME_INSET + vp.sat, w: 62, h: CHROME_H })
const feedbackRect = (vp) => ({ x: CHROME_INSET + (vp.sal || 0), y: 2.75 * REM + vp.sat, w: 86, h: CHROME_H })

// ---- pins: the law cannot drift silently --------------------------------------
const btn = read('../src/components/WatchButton.jsx')
rep.check('pin: WatchButton size 112x44 matches model',
    btn.includes('minWidth: 112, height: 44'))
rep.check('pin: toast default rides --sat',
    /style=\{\{ top: 'calc\(8rem \+ var\(--sat, 0px\)\)'/.test(btn))
rep.check('pin: toast clamps to 94vw and wraps (no nowrap)',
    btn.includes('max-w-[94vw]') && btn.includes('whitespace-normal') && !btn.includes('whitespace-nowrap'))
const TOAST_TEXT = 'WATCHING — THE PROVEN ROUTE · ANY INPUT TAKES OVER'
rep.check('pin: toast text unchanged (watchcheck contract)', btn.includes(TOAST_TEXT))
const chrome = read('../src/components/GameChrome.jsx')
rep.check('pin: PAUSE stays at 0.75rem + --sat/--sar (model still holds)',
    /top: 'calc\(0\.75rem \+ var\(--sat, 0px\)\)', right: 'calc\(0\.75rem \+ var\(--sar, 0px\)\)'/.test(chrome))
const comet = read('../src/games/CometDriftHD/scene.js')
rep.check('pin: CometDrift CHROME_BAND 78 unchanged (shared chrome law)',
    comet.includes('CHROME_BAND = 78'))

// The banner's real width at 11px mono + tracking-widest + px-3 padding.
const toastTextW = TOAST_TEXT.length * 11 * (MONO_ADV + TRACK) + 24
rep.info('banner real width ≈', `${Math.round(toastTextW)}px at text-[11px] (clamped to 94vw)`)
rep.check('pin: banner at its 50-char length overflows a 360px viewport unwrapped — clamp is load-bearing',
    toastTextW > 360 * 0.94)

// ---- per-game pill + toast ----------------------------------------------------
// style literal → rem offset + required inset var.
// #4836: the rail-aware HUD passes (#4822 Excitebike, #4827 MissileBattle) pad
// viewport pins by a RUNTIME rail offset, rendered as a template literal —
// `right: \`calc(0.75rem + var(--sar, 0px) + ${rail}px)\``. The interpolated
// term is always ≥ 0 (railPad / letterbox ox are non-negative), so the pinned
// base rem stays the CONSERVATIVE lower bound at every collision edge below:
// pills are never closer to PAUSE/the viewport than this model says. The inset
// var is demanded in both quote styles — a mutant dropping --sat/--sar still
// lands in the failed branch, the law keeps its teeth (#1663's lesson).
const OFF = (s, key) => {
    const m = s.match(new RegExp(`${key}: (['\`])calc\\(([\\d.]+)rem \\+ var\\(--([a-z]{3}), 0px\\)(?: \\+ (?:\\$\\{[^}]+\\}px|var\\(--rail-w, 0px\\)))?\\)\\1`))
    return m ? { base: parseFloat(m[2]) * REM, has: m[3] } : null
}

// #4048: the filter must catch BOTH renderings — `<WatchButton on={` (the
// fleet) and `<WatchButton on />` (BoulderDash's TAKE switch, which hid from
// this law for 800 PRs because the old literal filter demanded `on=`).
const PILL_USE = /<WatchButton on[ ={]/
const games = readdirSync(new URL('../src/games/', import.meta.url), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .filter((d) => PILL_USE.test(read(`../src/games/${d.name}/index.jsx`)))
    .map((d) => d.name)
rep.check('shelf: every watching title still renders the pill', games.length >= 48, `${games.length} games`)

// ---- PADS pill column (#4048) -----------------------------------------------
// The shell's PADS pill (LinkPads) anchors the right column at 2.75rem —
// PAUSE row below, toast above. A pill docked at the old 3.5rem default hung
// straight through its band (y56-100 vs y44-73): every watching game clipped
// `PA…S`. The fleet now docks at 4.75rem (GardenGuard #4037's local fix made
// the house pattern), and this rect makes the clip unforgivable shelf-wide.
// PADS_W is deliberately generous: the CONNECTED pill ("PADS 4G7K · P1~ P2~")
// is the widest state; the vertical law is what the clip was, and a wide rect
// keeps right-anchored pills honest about the column they share.
const lp = read('../src/components/LinkPads.jsx')
const PADS_W = 176, PADS_H = 29
const PADS_DOCK = "top: 'calc(2.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))"
rep.check('pin: PADS pill rides 2.75rem + --sat/--sar in all three states (#4048)',
    lp.split(PADS_DOCK).length - 1 >= 3)
const padsRect = (vp) => ({ x: vp.w - CHROME_INSET - (vp.sar || 0) - PADS_W, y: 2.75 * REM + vp.sat, w: PADS_W, h: PADS_H })

const REQUIRED_INSET = { top: 'sat', right: 'sar', bottom: 'sab', left: 'sal' }
// #1663: a DOCKED pill sits inside an in-flow chrome band (Zork's status strip)
// — not a float — so there is no PAUSE column to clear and no vertical inset to
// ride. The exemption is pinned positively (dock + --sar must be present) so it
// can never rot into a silent hole.
const DOCKED = ['Zork']
// #7754: a HUDDOCKED pill sits IN FLOW inside the game's HUD column — not a
// float at a fixed top — because the HUD's own height is unbounded (Emberwood's
// secret shop sells repeatable heart containers, so the heart row wraps at ≥12
// hearts and no fixed rem anchor can honestly clear it). Exemption pinned
// positively, Zork-style: the WatchButton must be provably INSIDE the left
// column's div walk, the column keeps its 220px cap, the dock wrapper rides
// `mt-2 w-fit`, and the strip's own top must ride --sat — dropping any part
// lands in the failed branch, never a silent hole.
const HUDDOCKED = ['Emberwood']
// #3960: a CORRIDOR pill docks between the portrait-stacked pad clusters at
// short landscape heights (centred, bottom-anchored on --sab). Exemption pinned
// positively — corridor marker + centred transform + --sab-carrying bottom must
// all be present — and padfitcheck section 3 proves clearance live per engine.
const CORRIDOR = (src) => /watch-wrapper-corridor/.test(src)
// #3982: a SYMMETRIC top-centre pill (#3977 moved TALK ME DOWN's here) is a
// placement no corner anchor can express — `left: 50%` rides no inset because it
// needs none: the pill's edges sit at 50% ± PILL_W/2 on every viewport, so no
// notch can reach it and the top-right PAUSE column stays clear by symmetry.
// Like DOCKED (#1663) the exemption is pinned positively — top+--sat AND
// left:'50%' AND the translateX(-50%) must ALL be present, and the centred
// rect is still fit-checked + PAUSE-checked per viewport below — so dropping
// any single part lands in the failed branch, never a silent hole.
// #11227: ViperPit's canvas HUD owns BOTH top corners (the fighter nameplate
// row), so the fleet's top-right dock painted the P2 name + tagline out at
// every viewport taller than ~484px; the centred zone under the round timer
// is the only corner-free anchor its HUD leaves.
// PrinceOfPersiaEx left this group in the #11529 scout round: its canvas FILLS
// the container, so "centred top" is not a chrome column there — it is the
// hourglass HUD row. The pill now edge-docks top-right below the chrome column
// (QBert's 4.75rem precedent) and rides --sat/--sar under the edge law.
const CENTERED = ['TalkMeDown', 'ViperPit']
let worstChromeGap = Infinity, worstChromeGame = ''
let worstPadsGap = Infinity, worstPadsGame = ''
for (const g of games) {
    const src = read(`../src/games/${g}/index.jsx`)
    if (DOCKED.includes(g)) {
        // Real containment: the pill must sit INSIDE the strip's relative wrapper
        // — walk from the wrapper's open tag to the matching close, counting
        // nested divs. The old char-distance proxy (#1663, bumped for the strip
        // rework) broke whenever the wrapper legitimately grew. The anchor takes
        // attributes on the div: 012d176 added paddingBottom to the strip
        // wrapper and the exact-string indexOf rotted to -1 — red main with the
        // #1653 law itself untouched (containment + --sar teeth identical).
        const open = src.search(/<div className="relative"[ >]/)
        const pill = src.indexOf('WatchButton on=', open)
        let close = -1
        if (open !== -1 && pill !== -1 && pill > open) {
            let depth = 0, i = open
            while (i < src.length) {
                const nextOpen = src.indexOf('<div', i)
                const nextClose = src.indexOf('</div>', i)
                if (nextClose === -1) break
                if (nextOpen !== -1 && nextOpen < nextClose) { depth++; i = nextOpen + 4 }
                else { depth--; i = nextClose + 6
                    if (depth === 0) { close = nextClose + 6; break } }
            }
        }
        rep.check(`${g}: docked pill sits in the strip wrapper (in-flow, --sar still rides)`,
            open !== -1
            && pill !== -1
            && close !== -1
            && pill > open && pill < close
            && /right: .calc\(0\.5rem \+ var\(--sar, 0px\)\)./.test(src))
        continue
    }
    if (CORRIDOR(src)) {
        // #11187 (scout r29): the corridor's base was the footer's own 2rem
        // anchor — measured 844×390, the pill painted 38×44px over the
        // JALFERN.COM / SSX footer line. With lift room it docks at 5.25rem,
        // the clear strip between the footer text (top 4.875rem) and the
        // compact meter / TILT trick row; below 321px of height the strip does
        // not exist and the base anchor stays. Horizontally the corridor
        // follows the pad-type chip's home (corridorLeft): 9rem right of
        // centre while the chip bottom-docks into the corridor (the TILT arm,
        // measured x361..482 y269..291 at 844×390), 10.5rem while it top-docks
        // (the FULL arm) — scout r42 (#13346): the old 4.5 home put the pill's
        // left edge 7px inside the rider's right edge (x445 vs x438), every
        // landscape ride slid the hero under the pill; 10.5 lands the pill in
        // the rider↔GRAB gap (x534..646, 89px / 10px clearances measured).
        // The pin reads the corridor object itself (marker -> ? { ... }) plus
        // the two anchor consts, so the stick branch's 2rem literal can never
        // pass for the corridor and a silent revert goes red.
        rep.check(`${g}: corridor pill clears the rider lane and the footer band, rides --sab (#3960, #11187, #13346)`,
            /watch-wrapper-corridor \*\/\s*\? \{ left: corridorLeft, transform: 'translateX\(-50%\)', bottom: corridorBottom \}/.test(src)
            && /const corridorLeft = `calc\(50% \+ \$\{!chipDocked && liftRoom \? 9 : liftRoom \? 10\.5 : 4\.5\}rem\)`/.test(src)
            && /const corridorBottom = `calc\(\$\{liftRoom \? 5\.25 : 2\}rem \+ var\(--sab, 0px\)\)`/.test(src))
        continue
    }
    if (HUDDOCKED.includes(g)) {
        // Real containment, Zork-style div walk: the pill must sit INSIDE the
        // left HUD column — count nested divs from the column's open tag to its
        // matching close. The strip's top rides --sat, the column keeps its
        // 220px cap, and the dock wrapper is `mt-2 w-fit` (no wider than the
        // pill). The generic loop's checks are structural here: the pill is in
        // flow under the chrome band (the strip's own top), inside the strip's
        // bounds, and cannot reach the right-anchored PAUSE/PADS columns.
        const open = src.indexOf('<div data-hud="left"')
        const pill = open !== -1 ? src.indexOf('<WatchButton on=', open) : -1
        let close = -1
        if (open !== -1 && pill !== -1) {
            let depth = 0, i = open
            while (i < src.length) {
                const nextOpen = src.indexOf('<div', i)
                const nextClose = src.indexOf('</div>', i)
                if (nextClose === -1) break
                if (nextOpen !== -1 && nextOpen < nextClose) { depth++; i = nextOpen + 4 }
                else { depth--; i = nextClose + 6
                    if (depth === 0) { close = nextClose + 6; break } }
            }
        }
        const strip = src.split('\n').find((l) => l.includes('data-hud="strip"')) || ''
        const stripTop = OFF(strip, 'top')
        rep.check(`${g}: pill huddle-docks in flow inside the left HUD column (#7754)`,
            open !== -1 && pill !== -1 && close !== -1 && pill > open && pill < close &&
            src.includes('data-hud="left" className="max-w-[220px]"') &&
            src.includes('className="mt-2 w-fit" data-hud="watch"') &&
            Boolean(stripTop) && stripTop.has === 'sat')
        rep.info(`${g} ok (hud-docked)`, `${vpSummary()}`)
        continue
    }
    const i = src.search(PILL_USE)
    const before = src.slice(Math.max(0, i - 600), i).split('\n')
    const wrapper = before.reverse().find((l) => l.includes('style={{')) || ''
    // #5132 wrote RobotLab's anchor as a hoisted `const pillRight = a ? calc…
    // : calc…`, off the wrapper line the law scans. The wrapper became a plain
    // identifier, the parser saw no horizontal edge, and the gate went red on a
    // chrome change that never dropped an inset. Resolve the identifier against
    // its own declaration in the same file, and accept it ONLY when every
    // branch rides the edge's required inset. Teeth hold: the resolved {base,
    // has} still feeds the same fit and PAUSE-clear checks, a const that drops
    // --sar (or hides a plain rem) resolves to null and lands the FAIL branch,
    // and branches that disagree on the base stay unresolvable by design.
    const OFFH = (s, key) => {
        const lit = OFF(s, key)
        if (lit) return lit
        const m = s.match(new RegExp(`${key}:\\s*([A-Za-z_$][\\w$]*)`))
        if (!m) return null
        const decl = src.match(new RegExp(`(?:const|let)\\s+${m[1]}\\s*=\\s*([^;\\n]+)`))
        if (!decl) return null
        // grammar mirrors OFF() (rem base + var(--s??, 0px) + optional extra
        // px), applied to EVERY quoted literal in the declaration — a hoisted
        // ternary passes only if all its branches ride the edge's inset.
        const lits = [...decl[1].matchAll(/(['"`])calc\(([\d.]+)rem \+ var\(--([a-z]{3}), 0px\)(?: \+ \$\{[^}]+\}px)?\)\1/g)]
        if (!lits.length) return null
        const offs = lits.map((x) => ({ base: parseFloat(x[2]) * REM, has: x[3] }))
        if (offs.some((o) => o.has !== REQUIRED_INSET[key])) return null
        if (new Set(offs.map((o) => o.base)).size !== 1) return null
        return offs[0]
    }
    const top = OFFH(wrapper, 'top'), bottom = OFFH(wrapper, 'bottom')
    const right = OFFH(wrapper, 'right'), left = OFFH(wrapper, 'left')
    if (!rep.check(`${g}: pill wrapper has a parsed edge style`, wrapper.includes('style={{'))) continue
    // #3982 SYMMETRIC top-centre pill: left:50% + translateX(-50%) needs no
    // horizontal inset (edges ride 50% ± PILL_W/2). Pinned positively — the
    // vertical anchor must ride its inset AND left:'50%' AND the transform must
    // all be present — then the centred rect is fit-checked + PAUSE-checked per
    // viewport, so dropping any part fails rather than silently skipping.
    if (CENTERED.includes(g)) {
        const centredOk = Boolean(top || bottom)
            && (top ? top.has === 'sat' : bottom.has === 'sab')
            && /left:\s*'50%'/.test(wrapper)
            && /transform:\s*'translateX\(-50%\)'\s*[,}]/.test(wrapper)
        rep.check(`${g}: centred pill pinned (vertical inset + left:'50%' + translateX(-50%))`,
            centredOk, wrapper.trim().slice(0, 110))
        if (!centredOk) continue
        for (const vp of VPS) {
            const y = top ? vp.sat + top.base : vp.h - (bottom.base + (vp.sab || 0)) - PILL_H
            const pill = { x: vp.w / 2 - PILL_W / 2, y, w: PILL_W, h: PILL_H }
            if (!(pill.x >= 0 && pill.y >= vp.sat && pill.x + pill.w <= vp.w && pill.y + pill.h <= vp.h)) {
                rep.check(`${g}: pill inside ${vp.name}`, false, JSON.stringify(pill))
            }
            if (top) {
                const pz = pauseRect(vp)
                if (intersect(pill, pz)) rep.check(`${g}: centred pill clears PAUSE on ${vp.name}`, false, JSON.stringify(pill))
            }
        }
        rep.info(`${g} ok (centred)`, `${vpSummary()}`)
        continue
    }
    // the wrapper must anchor on one vertical and one horizontal edge, and EVERY
    // anchor must ride its inset. (A mutant that drops --sat must land in the
    // failed branch — silently skipping an unparseable edge was a hole in the
    // first version of this gate.)
    const anchorsOk = Boolean(top || bottom) && Boolean(left || right)
    const insetsOk = anchorsOk && [['top', top], ['bottom', bottom], ['right', right], ['left', left]]
        .filter(([, v]) => v)
        .every(([k, v]) => v.has === REQUIRED_INSET[k])
    rep.check(`${g}: pill anchors one vertical + one horizontal edge, each riding its safe-area inset`,
        insetsOk, wrapper.trim().slice(0, 110))
    if (!insetsOk) continue

    for (const vp of VPS) {
        // bottom-anchored pills (#1637 b10: Lemmings docks above its skill
        // panel) compute y from the bottom edge; the PAUSE column only needs
        // clearing by TOP-anchored pills — a bottom-right pill can't reach it.
        const y = top ? vp.sat + top.base : vp.h - (bottom.base + (vp.sab || 0)) - PILL_H
        const pill = right
            ? { x: vp.w - right.base - (vp.sar || 0) - PILL_W, y, w: PILL_W, h: PILL_H }
            : { x: left.base + (vp.sal || 0), y, w: PILL_W, h: PILL_H }
        // fits the viewport
        if (!(pill.x >= 0 && pill.y >= vp.sat && pill.x + pill.w <= vp.w && pill.y + pill.h <= vp.h)) {
            rep.check(`${g}: pill inside ${vp.name}`, false, JSON.stringify(pill))
        }
        if (right && top) {
            const pz = pauseRect(vp)
            const gap = pill.y - (pz.y + pz.h)
            if (gap < worstChromeGap) { worstChromeGap = gap; worstChromeGame = `${g}/${vp.name}` }
            if (intersect(pill, pz)) rep.check(`${g}: pill clears PAUSE on ${vp.name}`, false, `gap ${gap}`)
            // #4048 — the same column carries the PADS pill; a docked pill must
            // sit below it, never through it.
            const pd = padsRect(vp)
            const pgap = pill.y - (pd.y + pd.h)
            if (pgap < worstPadsGap) { worstPadsGap = pgap; worstPadsGame = `${g}/${vp.name}` }
            if (intersect(pill, pd)) rep.check(`${g}: pill clears PADS on ${vp.name}`, false, `gap ${pgap}`)
        }
    }
    rep.info(`${g} ok`, `${vpSummary()}`)
}
// top-right pills all clear PAUSE with a thumb gap on every modelled viewport
rep.check(`all top-right pills clear PAUSE with ≥${GAP}px gap (worst ${worstChromeGap}px, ${worstChromeGame})`,
    worstChromeGap >= GAP)
// #4048: the dock sits below the PADS band on every modelled viewport — the
// house dock is 4.75rem, PADS ends at 2.75rem+29px, so the real worst gap is
// 3px; zero is the law, and a game re-dropping to 3.5rem lands here red.
rep.check(`all top-right pills clear PADS on every viewport (worst ${worstPadsGap}px, ${worstPadsGame})`,
    worstPadsGap >= 0)

function vpSummary() { return `${VPS.length} viewports` }

// ---- toast: explicit overrides must ride --sat; default clears the column ----
for (const g of games) {
    const src = read(`../src/games/${g}/index.jsx`)
    const line = src.split('\n').find((l) => l.includes('<WatchToast'))
    if (!line) continue // some titles toast via their own UI; nothing to pin here
    const clsTop = line.match(/top-\[calc\(([\d.]+)rem \+ var\(--sat/)
    const styTop = line.match(/style=\{\{[^}]*top: 'calc\(([\d.]+)rem \+ var\(--sat/)
    if (clsTop || styTop) {
        rep.check(`${g}: explicit toast top rides --sat`, true, `${(clsTop || styTop)[1]}rem`)
        // explicit overrides must still clear PAUSE + the feedback row
        const y = parseFloat((clsTop || styTop)[1]) * REM
        rep.check(`${g}: toast override clears the chrome band`, y >= BAND + GAP, `${y}px ≥ ${BAND + GAP}px`)
    } else {
        rep.check(`${g}: toast carries no stale top-* class (component law default)`,
            !/\btop-\d/.test(line))
    }
    // the game's own pill, for toast-vs-pill clearance
    const pi = src.search(PILL_USE)
    const pw = pi >= 0 ? src.slice(Math.max(0, pi - 600), pi).split('\n').reverse().find((l) => l.includes('style={{')) || '' : ''
    const pTop = OFF(pw, 'top'), pBottom = OFF(pw, 'bottom')
    for (const vp of VPS) {
        const y = (clsTop || styTop ? parseFloat((clsTop || styTop)[1]) * REM : 8 * REM) + vp.sat
        const bandW = Math.min(toastTextW, vp.w * 0.94)
        const h = toastTextW > vp.w * 0.94 ? TOAST_H2 : TOAST_H1
        const toast = { x: (vp.w - bandW) / 2, y, w: bandW, h }
        if (intersect(toast, pauseRect(vp))) rep.check(`${g}: toast clears PAUSE on ${vp.name}`, false)
        if (intersect(toast, feedbackRect(vp))) rep.check(`${g}: toast clears FEEDBACK on ${vp.name}`, false)
        if (intersect(toast, padsRect(vp))) rep.check(`${g}: toast clears PADS on ${vp.name}`, false)
        if (toast.y + toast.h > vp.h) rep.check(`${g}: toast inside ${vp.name}`, false)
        if (pTop) {
            const pill = { x: vp.w - 0.75 * REM - (vp.sar || 0) - PILL_W, y: vp.sat + pTop.base, w: PILL_W, h: PILL_H }
            if (intersect(toast, pill)) rep.check(`${g}: toast clears its pill on ${vp.name}`, false, `toast y ${y} vs pill y ${pill.y}`)
        }
        void pBottom
    }
}

// ---- named HUD corners (the exact crowding #1653 flagged) ---------------------
// LunarLander: right-column readouts ALT(y16)/HORIZ(y40) in a 512x384 stage,
// aspect box centred in the root, HUD text rows (~24px) below it; the canvas
// flex-shrinks no further than its intrinsic height (384).
const llIdx = read('../src/games/LunarLander/index.jsx')
const llSim = read('../src/games/LunarLander/sim.js')
const llWrap = llIdx.slice(0, llIdx.indexOf('WatchButton on=')).split('\n').reverse().find((l) => l.includes('style={{')) || ''
const llPillTop = (OFF(llWrap, 'top') || { base: 3.5 * REM }).base
// #3566 — the gauges moved from the corners (the FEEDBACK/PADS chrome covered
// them at every viewport) to one centred token row, play-screen only; #7902
// turned the row into beam glyphs at y=38 (cap 9, stroke ±0.75, no glow).
// #10030 — the art pass split the row into two centred sub-rows (FUEL+ALT at
// y=38, VERT+HORIZ at y=50): one centred row is wider than the chrome-free
// centre at every viewport the stage scales to, so its HORIZ token rode under
// the WATCH pill. The pin keeps both sub-rows where the check below measures
// them, and keeps the stage.
rep.check('pin: LL stage 512x384 + centred gauge sub-rows (#10030)',
    llSim.includes('export const W = 512') && llSim.includes('export const H = 384') &&
    llIdx.includes('aspect-[512/384]') &&
    llIdx.includes("drawGlyphText(ctx, s, x, y, 9, col, 0, 'left')") &&
    llIdx.includes('const rows = [tokens.slice(0, 2), tokens.slice(2)]') &&
    llIdx.includes("screenRef.current === 'play'"))
const LL_BANDS = [[37, 48], [49, 60]] // both beam gauge sub-rows incl. round-cap stroke
const LL_HALF_W = 175                // canvas units, half the token row worst case (~348 wide)
const ROWS = 24
let llWorst = Infinity
for (const vp of VPS) {
    const stageW = Math.min(vp.w, 900)
    const natural = stageW * 384 / 512
    const h = natural <= vp.h - ROWS ? natural : Math.max(vp.h - ROWS, 384)
    const top = (vp.h - (h + ROWS)) / 2
    const ys = h / 384
    const pill = { x: vp.w - 0.75 * REM - (vp.sar || 0) - PILL_W, y: vp.sat + llPillTop, w: PILL_W, h: PILL_H }
    for (const [b0, b1] of LL_BANDS) {
        const hud = { x: (vp.w - stageW) / 2 + (256 - LL_HALF_W) * (stageW / 512), y: top + b0 * ys, w: 2 * LL_HALF_W * (stageW / 512), h: (b1 - b0) * ys }
        if (intersect(hud, pill)) rep.check(`LunarLander HUD clears pill on ${vp.name}`, false, JSON.stringify({ hud, pill }))
        const vertGap = hud.y + hud.h <= pill.y ? pill.y - (hud.y + hud.h) : hud.y - (pill.y + pill.h)
        if (hud.x + hud.w > pill.x && vertGap < llWorst) llWorst = vertGap
    }
}
rep.check(`LunarLander ALT/HORIZ keep ≥4px off the pill everywhere (worst ${llWorst.toFixed(1)}px)`, llWorst >= 4)

// MarioKart: place text at canvas (W-10-w, y22), 20px bold mono; backing
// store adapts host aspect, CSS object-contain letterboxes into the viewport.
const mk = read('../src/games/MarioKart/index.jsx')
rep.check('pin: Kart adaptive backing + right-edge place text unchanged',
    mk.includes('LAND_W_MAX = 512') && mk.includes('PORT_W = 256') && mk.includes('PORT_H_MAX = 576') &&
    // #4493 docked the HUD clear of the chrome strap — the place text moved
    // from y22 onto the docked band under the playfield. Re-grounded by #4492
    // (found on this PR's CI merge ref; #4493 shipped before it was re-run).
    // #8152 re-grounded again: the width is now pre-measured into psW so the
    // speed-bar track can clamp to the space left of the readout. Right-dock
    // geometry is unchanged — same W-10-minus-width, same PLAY_H+19 baseline,
    // same bold 16px mono, and the margin model below still passes.
    // #11411 re-grounded once more: the MATCH RACE half-view band rides the
    // 6px margin (the compact HUD drops the speed bar, so the readout hugs
    // the right edge); the solo dock keeps W-10. Same baseline, same font —
    // the margin model below still passes (worst gap was 26.3px, the compact
    // shift is 4px).
    mk.includes("const psW = inOverlay ? ctx.measureText(ps).width : 0") &&
    mk.includes("ctx.fillText(ps, compact ? W - 6 - psW : W - 10 - psW, PLAY_H + 19)"))
let mkWorst = Infinity
for (const vp of VPS) {
    let W, H
    if (vp.w / vp.h >= 1) { H = 224; W = Math.max(256, Math.min(512, Math.round(224 * vp.w / vp.h))) }
    else { W = 256; H = Math.min(576, Math.max(224, Math.round(256 * vp.h / vp.w))) }
    const s = Math.min(vp.w / W, vp.h / H)
    const yoff = (vp.h - H * s) / 2
    const pill = { x: vp.w - 0.75 * REM - (vp.sar || 0) - PILL_W, y: vp.sat + 4.75 * REM, w: PILL_W, h: PILL_H }
    const hud = { x: (vp.w - W * s) / 2 + (W - 48) * s, y: yoff + 4 * s, w: 38 * s, h: 23 * s }
    const vertGap = hud.y + hud.h <= pill.y ? pill.y - (hud.y + hud.h) : hud.y - (pill.y + pill.h)
    if (intersect(hud, pill)) rep.check(`MarioKart place text clears pill on ${vp.name}`, false, JSON.stringify({ hud, pill }))
    if (hud.x + hud.w > pill.x && vertGap < mkWorst) mkWorst = vertGap
}
rep.check(`MarioKart place keeps ≥4px off the pill everywhere (worst ${mkWorst.toFixed(1)}px)`, mkWorst >= 4)
rep.info('landscape note', 'LL/Kart margins are 4–14px in landscape by this model — the "looks nice" capture stays a QA job on a healthy node (#1650 lineage)')

// ---- SimCity-MIN #3882 — in-play HUD docks clear of the pill column ----------
// The HUD row painted at top-2 straight through the ARCADE/FEEDBACK column (the
// pop readout — the game's primary stat — was half-hidden; QA #3882). It must
// ride --sat below the FEEDBACK row with its insets, and the registry must keep
// footer:'none' so the tool strip owns the canvas bottom band (#3436 lineage).
const scIdx = read('../src/games/SimCityMin/index.jsx')
const scCfg = read('../src/config/games.js')
const scHud = scIdx.split('\n').find((l) => l.includes('text-white font-mono text-xs') && l.includes('style={{')) || ''
const scTop = OFF(scHud, 'top')
rep.check('pin: SimCity HUD wrapper rides --sat/--sal/--sar (#3882)',
    Boolean(scTop) && scTop.has === 'sat' && scHud.includes('var(--sal, 0px)') && scHud.includes('var(--sar, 0px)'),
    scHud.trim().slice(0, 110))
let scWorst = Infinity
for (const vp of VPS) {
    const y = (scTop ? scTop.base : 0) + vp.sat
    const fb = feedbackRect(vp)
    scWorst = Math.min(scWorst, y - (fb.y + fb.h))
    if (y < fb.y + fb.h) rep.check(`SimCity HUD clears FEEDBACK on ${vp.name}`, false, `hud y ${y.toFixed(1)} vs feedback bottom ${(fb.y + fb.h).toFixed(1)}`)
}
rep.check(`SimCity HUD clears the FEEDBACK row on every viewport (worst gap ${scWorst.toFixed(1)}px)`, scWorst >= 0)
const scEntry = scCfg.slice(scCfg.indexOf("path: '/simcity-min'"), scCfg.indexOf("path: '/", scCfg.indexOf("path: '/simcity-min'") + 10))
rep.check("pin: /simcity-min keeps footer:'none' — the tool strip owns the bottom band (#3882)",
    /path: '\/simcity-min',[\s\S]{0,200}footer: 'none'/.test(scCfg), scEntry.slice(0, 80))

// ---- Pick Rush #4506 — the attract marquee owns the bottom band ----------------
// QA art pass: the shell footer painted JALFERN.COM + PICK RUSH grey text straight
// over the game's own attract marquee (CONVEYOR LIVE…) and the WATCH prompt — same
// class as #3436 / adventure #4479 / garden-guard #4495. The registry opts the
// footer out; this pin keeps it out.
rep.check("pin: /pick-rush keeps footer:'none' — the marquee owns the bottom band (#4506)",
    /path: '\/pick-rush',[\s\S]{0,500}footer: 'none'/.test(scCfg))

// ---- Arena Archery #5656 — the masonry floor owns the bottom band ----------------
// QA art pass: the shell footer painted JALFERN.COM + ARENA ARCHERY grey text
// straight over the arena's floor row — the last grid row the archers stand on,
// both viewports, attract and play — hiding the #4362 masonry under the print;
// same class as #3436 / #3882 / #4506. The registry opts the footer out; this
// pin keeps it out.
rep.check("pin: /arena-archery keeps footer:'none' — the masonry floor owns the bottom band (#5656)",
    /path: '\/arena-archery',[\s\S]{0,400}footer: 'none'/.test(scCfg))

// ---- Polarity #6623 — the flight band owns the bottom ------------------------------
// QA art pass: the shell footer painted JALFERN.COM + POLARITY grey text straight
// over the play field's bottom strip — the attract demo ship hid under the print
// and the player's flight band (the controls say "Fly the bottom band") shared it;
// same class as #3436 / #3882 / #4506 / #5656. The registry opts the footer out;
// this pin keeps it out. Sliced to the entry's closing brace so a NEIGHBOUR entry's
// footer:'none' (missile-battle puts its opt-out above its path line) cannot
// satisfy the pin.
const poAt = scCfg.indexOf("path: '/polarity'")
const poEntry = scCfg.slice(poAt, scCfg.indexOf('\n    },', poAt))
rep.check("pin: /polarity keeps footer:'none' — the flight band owns the bottom (#6623)",
    poEntry.includes("footer: 'none'"))

// ---- BeeZee #4408 — HUD row docks below the WATCH pill column ----------------------
// #3916 dropped the row (SUN bar, nectar pips, pollen, ml-auto score) to 6.5rem —
// clear of the old pill band, but #4048 lifted the docked pill to 4.75rem (y76-120)
// and the top-right score stayed half-swallowed at every viewport (QA shots). The
// row now rides the WatchToast law: 8rem = pill bottom 120 + the 8px thumb gap.
// Pins: the dock + the score lane identity; clearance re-derived at every viewport.
const bzIdx = read('../src/games/Beezee/index.jsx')
const bzHud = bzIdx.split('\n').find((l) => l.includes('left-4 right-4 flex items-center') && l.includes('style={{')) || ''
const bzTop = OFF(bzHud, 'top')
rep.check('pin: BeeZee HUD row docks ≥8rem below --sat with the ml-auto score (#4408)',
    Boolean(bzTop) && bzTop.base >= 8 * REM && bzTop.has === 'sat' &&
    bzIdx.includes('ml-auto text-2xl font-bold') && bzIdx.includes('id="bee-score"'),
    bzHud.trim().slice(0, 110))
let bzWorst = Infinity
for (const vp of VPS) {
    const pill = { x: vp.w - 0.75 * REM - (vp.sar || 0) - PILL_W, y: vp.sat + 4.75 * REM, w: PILL_W, h: PILL_H }
    const w = 5 * 24 * MONO_ADV   // "00000" at text-2xl mono, right-4 anchored
    const hud = { x: vp.w - REM - (vp.sar || 0) - w, y: (bzTop ? bzTop.base : 2 * REM) + vp.sat, w, h: 32 }
    if (intersect(hud, pill)) rep.check(`BeeZee score clears pill on ${vp.name}`, false, JSON.stringify({ hud, pill }))
    const vertGap = hud.y + hud.h <= pill.y ? pill.y - (hud.y + hud.h) : hud.y - (pill.y + pill.h)
    if (hud.x + hud.w > pill.x && vertGap < bzWorst) bzWorst = vertGap
}
rep.check(`BeeZee score keeps ≥4px off the pill everywhere (worst ${bzWorst.toFixed(1)}px)`, bzWorst >= 4)

// ---- Emberwood #7754 — in-flow pill dock + toast clears the WRAPPED HUD ----------
// The pill's old 7.9rem float sat on the item row's wrapped second line at
// 390px, and the toast's class-only top was dead — WatchToast's inline
// `top: calc(8rem...)` default beats a Tailwind class (inline style beats
// class), so in watch mode the toast rendered at 8rem, ON the pill row ("the
// takeover pill + TAKE button pile"). The pill now docks in flow inside the
// left column (HUDDOCKED branch above); this section re-derives the toast's
// clearance over the wrapped envelope at every viewport:
//   left column (wrap-worst): strip 78.4 + 2 heart rows 2×16 + mt-1 4 + 2
//     ember lines 2×17.5 = 149.4  (17 hearts never fit the 220px column:
//     17×20 = 340 — the wrap is structural, not a narrow-viewport fluke)
//   pill dock row: 149.4 + mt-2 8 → 157.4, + 44 pill → 201.4
//   right column (generous worst): 78.4 + room name wrapped to 2×20 at the
//     375px flex-shrink + vents/5 flag rows 6×16 = 214.4
// Toast at 13.75rem = 220 clears the pill row by 18.6 (≥ GAP) and the right
// column by 5.6 (≥ 4). The toast is centre-band, so it overlaps both columns
// horizontally at every viewport — the vertical gap IS the clearance law. The
// message box (bottom-24) is NOT modeled: house precedent (no toast section
// here models it), and in se-landscape the band between HUD bottom and message
// box is empty for any toast that clears the HUD.
const ewIdx = read('../src/games/Emberwood/index.jsx')
const EW_STRIP = 4.9 * REM
const EW_HEART_ROW = 16, EW_LINE = 17.5, EW_XS = 16
const EW_LEFT_BOTTOM = EW_STRIP + 2 * EW_HEART_ROW + 4 + 2 * EW_LINE      // 149.4
const EW_PILL_BOTTOM = EW_LEFT_BOTTOM + 8 + PILL_H                        // 201.4 (mt-2 + pill)
const EW_RIGHT_BOTTOM = EW_STRIP + 40 + 6 * EW_XS                         // 214.4
rep.check('pin: Emberwood dock is mt-2 w-fit under the ember row, old 7.9rem float gone (#7754)',
    ewIdx.includes('className="mt-2 w-fit" data-hud="watch"') && !ewIdx.includes("top: 'calc(7.9rem"))
const ewToastTop = (ewIdx.match(/<WatchToast[^>]*?style=\{\{[^}]*top: 'calc\(([\d.]+)rem \+ var\(--sat, 0px\)\)'/) || [])[1]
rep.check('pin: Emberwood toast top rides the style prop, not a dead class (#7754)', Boolean(ewToastTop))
// #11608: the pill's SEAT is law (#7754), its PRESENCE is not — while the hero
// walks the dock fades to a ghost so the vale reads through it and the hero
// never walks under an opaque slab. Pin the fade contract in source: the HUD
// carries the sim's moving flag, the ghost gate excludes watching (#9684's
// standing ◼ TAKE indicator) and death, and the dock wrapper carries the
// opacity. Opacity ONLY — the pill stays tappable (#1656 discoverability) and
// no geometry moves, so the toast-clearance math above stays byte-true.
rep.check('pin: Emberwood pill ghosts while the hero walks, dock seat untouched (#11608)',
    ewIdx.includes('moving: sim.moving') &&
    ewIdx.includes('const pillGhost = !watching && hud.moving && !hud.death') &&
    ewIdx.includes("style={{ opacity: pillGhost ? 0.25 : 1, transition: 'opacity 240ms ease' }}"))
let ewWorstPill = Infinity, ewWorstRight = Infinity, ewWorstLeft = Infinity
for (const vp of VPS) {
    if (!ewToastTop) continue // the pin above is the red; nothing to model
    const y = parseFloat(ewToastTop) * REM // sat-free: every layer rides the same --sat
    const pillGap = y - EW_PILL_BOTTOM
    const rightGap = y - EW_RIGHT_BOTTOM
    const leftGap = y - EW_LEFT_BOTTOM
    if (pillGap < ewWorstPill) ewWorstPill = pillGap
    if (rightGap < ewWorstRight) ewWorstRight = rightGap
    if (leftGap < ewWorstLeft) ewWorstLeft = leftGap
    if (pillGap < GAP) rep.check(`Emberwood toast clears the pill dock row on ${vp.name}`, false, `gap ${pillGap.toFixed(1)}px < ${GAP}`)
    if (rightGap < 4) rep.check(`Emberwood toast clears the room column on ${vp.name}`, false, `gap ${rightGap.toFixed(1)}px < 4`)
    if (leftGap < 4) rep.check(`Emberwood toast clears the heart column on ${vp.name}`, false, `gap ${leftGap.toFixed(1)}px < 4`)
}
const ewGap = (v) => (Number.isFinite(v) ? v.toFixed(1) : 'n/a') + 'px'
rep.check(`Emberwood toast keeps ≥${GAP}px off the pill dock row everywhere (worst ${ewGap(ewWorstPill)})`, ewWorstPill >= GAP)
rep.check(`Emberwood toast keeps ≥4px off the wrapped HUD columns everywhere (worst right ${ewGap(ewWorstRight)}, left ${ewGap(ewWorstLeft)})`,
    ewWorstRight >= 4 && ewWorstLeft >= 4)

// ---- PickRush #4042 — fuse chip centred; nothing game-inked under the pill ----------
// The fuse box + REC beacon sat in the canvas top-right corner, and the docked
// WATCH pill hangs over exactly that viewport column at mid-size windows (QA
// reproduced FUSES buried at 640x520, REC buried at 700x500). They now ride a
// centred dark chip below QUOTA — the wave-pip backing language, and the LL
// #3566 lesson: a centred element cannot reach the right-anchored pill column
// at any viewport. Pins + a re-derived clearance over every viewport whose
// stage fits (the collision window included, plus the tightest small-width
// windows, which are stricter than any real phone landscape.
// #6051: the REC beacon moved to its own row inside the chip, so the chip is
// one width (half 31) in both states and only grows DOWN while recording
// (band [27,49]); the clearance law below is re-derived over that taller
// envelope, which is the worst case for both the pill column and PAUSE.
const prIdx = read('../src/games/PickRush/index.jsx')
const PR_HALF = 31, PR_BAND = [27, 49]  // canvas units (pinned below)
rep.check('pin: PickRush fuse box + REC left the top-right corner (#4042)',
    !prIdx.includes("ctx.fillText('FUSES', VIEW_W - 8, 9)") &&
    !prIdx.includes("ctx.fillText('REC', VIEW_W - 8, 26)"))
rep.check('pin: PickRush fuse chip is centred with the pinned widths (#6051: one width, row two for REC)',
    prIdx.includes('const half = 31') &&
    prIdx.includes('const ch = rec ? 22 : 13') &&
    prIdx.includes('const cx = VIEW_W / 2') &&
    prIdx.includes("ctx.fillText('FUSES', cx - 5, 36)") &&
    prIdx.includes('circle(ctx, cx - 8, 44.5, 2.6)') &&
    prIdx.includes("ctx.fillText('REC', cx - 2, 47)"))
const PR_VPS = [
    ...VPS,
    { w: 640, h: 520 }, { w: 640, h: 480 }, { w: 700, h: 500 }, { w: 800, h: 600 },
    { w: 1024, h: 768 }, { w: 1280, h: 720 }, { w: 440, h: 340 }, { w: 320, h: 280 }, { w: 320, h: 240 },
]
let prWorst = Infinity, prWorstVp = ''
for (const vp of PR_VPS) {
    const sar = vp.sar || 0
    const stageW = Math.min(vp.w, 900)
    const s = stageW / 426
    const top = (vp.h - stageW * 240 / 426) / 2
    const xoff = (vp.w - stageW) / 2
    const chip = { x: xoff + (213 - PR_HALF) * s, y: top + PR_BAND[0] * s, w: PR_HALF * 2 * s, h: (PR_BAND[1] - PR_BAND[0]) * s }
    const pill = { x: vp.w - CHROME_INSET - sar - PILL_W, y: (vp.sat || 0) + 4.75 * REM, w: PILL_W, h: PILL_H }
    if (intersect(chip, pill)) rep.check(`PickRush fuse chip clears the pill on ${vp.w}x${vp.h}`, false, JSON.stringify({ chip, pill }))
    const gap = pill.x - (chip.x + chip.w)
    if (gap < prWorst) { prWorst = gap; prWorstVp = `${vp.w}x${vp.h}` }
    const pz = pauseRect(vp)
    if (intersect(chip, pz)) rep.check(`PickRush fuse chip clears PAUSE on ${vp.w}x${vp.h}`, false)
}
rep.check(`PickRush fuse chip keeps ≥4px off the pill column everywhere (worst ${prWorst.toFixed(1)}px at ${prWorstVp})`, prWorst >= 4)

// ---- registration audit ---------------------------------------------------------
for (const [f, why] of [['../package.json', 'npm alias'], ['./checks.mjs', 'CORE table'], ['../.github/workflows/ci.yml', 'static job']]) {
    rep.check(`registration: watchpillcheck in ${why}`, read(f).includes('watchpillcheck'))
}

rep.exit()
