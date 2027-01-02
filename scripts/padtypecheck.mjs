// padtypecheck — #3108 controller-type decision layer, in Node (<1s).
//
// Proves:
//   1. The default type DERIVES from what a game already declared (method
//      #420 / legacy layout #384) — untouched games keep today's pad.
//   2. supports/resolve: the default is always in the list, unknown/unsupported
//      saved values fall back, the ?padtype override only honours supported types.
//   3. The live store persists per game under retrogames:padtype:<path> and
//      configure() RE-FIRES the switch event (the fresh-load bug: the route
//      effect runs after the pad's first render — without this a saved choice
//      only applied after the player touched the switch).
//   4. Tilt math: screen-angle rotation (portrait steers on gamma, landscape
//      on −beta, the same physical roll felt as the same steer), magnitude
//      clamp, re-centre zeroes, the shared radial dead zone.
//   5. The registry pilots declare their schemes (SSX full, MARBLE MADNESS
//      stick+tilt, PAC-MAN dpad+stick), the #3118 rollout grants (supports
//      without type — defaults stay derived) are pinned, and validPad accepts
//      them / rejects nonsense types.
//   6. VirtualControls source carries the five rails (data-vc markers), the
//      full cluster keeps the vpadboot-required fixedstick tag, and the TILT
//      affordances exist; PauseOverlay carries the CONTROLLER row.
//   7. The #7239 idle-ghost law: the fixed stick ghosts while idle and wakes
//      to full strength on touch — pure in padSkin, wired in VirtualControls,
//      and scoped to the fixed stick only (floating stick / phone page stay).
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { validPad } from '../src/components/gamepadMap.js'
import { dirsFrom, STICK_TRAVEL } from '../src/components/virtualDir.js'
import { chipDocked, CHIP_DOCK_BAND, CHIP_DOCK_TOP_PX, chipHome, CHIP_TOP_BAND_MIN_PX, CHIP_SIDE_MIN_PX, CHIP_SIDE_TOP_MIN_PX, CHIP_SIDE_CHIP_H, footerYields, chipLaneReserve, CHIP_LANE_MAX } from '../src/components/padFit.js'
import {
    STICK_RING, KNOB, IDLE_GHOST_MS, STICK_FADE, RING_GHOST, KNOB_GHOST,
    stickRingCls, stickKnobCls,
} from '../src/components/padSkin.js'
// padTypes imports its siblings extensionless (Vite style) — bundle it the
// way the browser gets it, then import the result.
const bundle = await build({
    entryPoints: [new URL('../src/components/padTypes.js', import.meta.url).pathname],
    bundle: true, format: 'esm', write: false, platform: 'neutral',
})
const padTypesMod = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const {
    PAD_TYPES, PAD_TYPE_LABELS, defaultTypeFor, typesFor, resolveType,
    configurePadTypes, currentPadType, setPadType, padTypeConfig,
    getChipDocked, setChipDocked, subscribeChipDocked,
    TILT_MAX_DEG, TILT_DEAD, tiltVec, tiltDeadZoned,
} = padTypesMod
const tiltDirs = (v) => v * STICK_TRAVEL
void dirsFrom

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) { pass++ } else { fail++; console.error(`  FAIL: ${msg}`) } }
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps

// --- 1. defaults derive from the existing declarations ---
ok(defaultTypeFor({ method: 'pointer', buttons: [] }) === 'pointer', 'method pointer -> pointer')
ok(defaultTypeFor({ method: 'stick', buttons: [] }) === 'stick', 'method stick -> stick')
ok(defaultTypeFor({ method: 'dpad', buttons: [] }) === 'dpad', 'method dpad -> dpad')
ok(defaultTypeFor({ layout: 'stick', buttons: [] }) === 'stick', 'legacy layout stick -> stick')
ok(defaultTypeFor({ layout: 'dpad', buttons: [] }) === 'dpad', 'legacy layout dpad -> dpad')
ok(defaultTypeFor(null) === 'stick', 'no pad -> stick (the #384 default)')
ok(defaultTypeFor({ layout: 'stick', buttons: [], type: 'full' }) === 'stick', 'explicit type is not a derivation input')

// --- 2. supports + resolve ---
ok(PAD_TYPES.join(',') === 'dpad,stick,full,pointer,tilt', 'the five types')
ok(Object.keys(PAD_TYPE_LABELS).length === PAD_TYPES.length, 'every type has a label')
{
    const ssx = { layout: 'stick', buttons: [], type: 'full', supports: ['stick', 'full'] }
    ok(typesFor(ssx).join(',') === 'full,stick', 'explicit default leads the list')
    const plain = { layout: 'stick', buttons: [] }
    ok(typesFor(plain).join(',') === 'stick', 'no supports -> single type (no switch row)')
    const dup = { layout: 'stick', buttons: [], supports: ['stick', 'tilt', 'tilt'] }
    ok(typesFor(dup).join(',') === 'stick,tilt', 'supports deduped')
    const junk = { layout: 'stick', buttons: [], supports: ['nonsense', 'tilt'] }
    ok(typesFor(junk).join(',') === 'stick,tilt', 'invalid supports entries dropped')
    ok(resolveType(junk, 'nonsense') === 'stick', 'unsupported saved value falls back')
    ok(resolveType(junk, 'tilt') === 'tilt', 'supported saved value applies')
    ok(resolveType(junk, null, 'tilt') === 'tilt', 'url override applies when supported')
    ok(resolveType(junk, null, 'full') === 'stick', 'url override ignored when unsupported')
    ok(resolveType({ layout: 'stick', buttons: [], type: 'nope', supports: ['dpad'] }, null) === 'stick', 'invalid explicit type falls to derivation, default still first')
}

// --- 3. live store: persistence + re-fire on configure ---
{
    const store = {}
    globalThis.localStorage = {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => { store[k] = String(v) },
    }
    const listeners = []
    globalThis.CustomEvent = class { constructor(name, init) { this.detail = init?.detail } }
    globalThis.window = {
        location: { search: '' },
        dispatchEvent: (e) => { listeners.push(e) },
        addEventListener: () => {},
        removeEventListener: () => {},
    }
    const marble = { layout: 'stick', buttons: [], analog: true, supports: ['stick', 'tilt'] }
    configurePadTypes('/marble-madness', marble)
    ok(currentPadType(marble) === 'stick', 'fresh game resolves to the default')
    const t = setPadType(marble, 'tilt')
    ok(t === 'tilt', 'setPadType returns the resolved type')
    ok(store['retrogames:padtype:/marble-madness'] === 'tilt', 'persisted under the dotted key')
    ok(currentPadType(marble) === 'tilt', 'the saved choice now resolves')
    ok(listeners.some((e) => e.detail && e.detail.type === 'tilt'), 'switch event fired with the type')
    // the fresh-load contract: configure() must re-fire so a pad that already
    // rendered its default picks the saved value up without user input
    const before = listeners.length
    configurePadTypes('/marble-madness', marble)
    ok(listeners.length > before, 'configure re-fires (fresh load applies the saved choice)')
    ok(currentPadType(marble) === 'tilt', 'saved choice survives reconfigure')
    // a foreign pad must NOT write this game's key
    setPadType({ layout: 'stick', buttons: [] }, 'dpad')
    ok(store['retrogames:padtype:/marble-madness'] === 'tilt', 'a foreign pad cannot scribble the stored choice')
    ok(!!padTypeConfig(), 'config readable')
    // #7040 — the chip-dock store: write lands in the snapshot, fires the
    // one-line event, and a repeat write is a no-op (no event storm). The
    // subscribe half binds that event for useSyncExternalStore's re-read.
    ok(getChipDocked() === false, 'the chip starts above the bar — nothing docked (#7040)')
    let dockBinds = 0
    globalThis.window.addEventListener = (name) => { if (name === 'retrogames:chipdock') dockBinds++ }
    const unsubDock = subscribeChipDocked(() => {})
    ok(dockBinds === 1 && typeof unsubDock === 'function', 'subscribeChipDocked binds the chipdock event and returns its unsubscribe (#7040)')
    setChipDocked(true)
    ok(getChipDocked() === true, 'the dock write lands in the snapshot (#7040)')
    ok(listeners.some((e) => e.detail && e.detail.docked === true), 'the dock event fires with the state (#7040)')
    const beforeDock = listeners.length
    setChipDocked(true)
    ok(listeners.length === beforeDock, 'a repeat write is a no-op — no event storm (#7040)')
    setChipDocked(false)
    ok(getChipDocked() === false, 'the unmount reset frees the snapshot (#7040)')
}

// --- 4. tilt math ---
{
    const P = tiltVec(0, 7, 0, 0, 0)
    ok(near(P.x, 7 / TILT_MAX_DEG) && near(P.y, 0), 'portrait: roll right steers +x')
    const L = tiltVec(-7, 0, 90, 0, 0)
    ok(near(L.x, 7 / TILT_MAX_DEG) && near(L.y, 0, 1e-9), 'landscape-left: tip right edge down steers +x (same physical roll)')
    const R = tiltVec(-7, 0, -90, 0, 0)
    ok(near(R.x, -7 / TILT_MAX_DEG, 1e-9), 'landscape-right mirrors the steer axis')
    const RY = tiltVec(0, 7, 90, 0, 0)
    ok(near(RY.x, 0, 1e-9) && near(RY.y, 7 / TILT_MAX_DEG, 1e-9), 'landscape puts gamma on the vertical axis')
    const C = tiltVec(0, 90, 0, 0, 0)
    ok(near(C.x, 1) && near(C.mag, 1), 'over-tilt clamps to 1')
    const RC = tiltVec(-3, 0, 90, -3, 0)
    ok(near(RC.x, 0) && near(RC.y, 0), 're-centre zeroes the held pose')
    const D = tiltDeadZoned(tiltVec(0, TILT_MAX_DEG * TILT_DEAD * 0.5, 0, 0, 0))
    ok(D.x === 0 && D.mag === 0, 'dead zone swallows the jitter')
    const G = tiltDeadZoned(tiltVec(0, TILT_MAX_DEG, 0, 0, 0))
    ok(near(G.mag, 1), 'full tilt passes the dead zone whole')
    ok(near(tiltDirs(0.5), 0.5 * 56), 'tilt dirs scale into the sector quantizer')
    ok(TILT_DEAD === 0.12, 'the shared radial dead zone (#431)')
}

// --- 5. registry pilots + validPad ---
{
    const src = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const blockOf = (path) => {
        const i = src.indexOf(`path: '${path}'`)
        if (i === -1) return ''
        const j = src.indexOf('path: ', i + 1)
        return src.slice(i, j === -1 ? src.length : j)
    }
    ok(/type: 'full', supports: \['stick', 'tilt', 'full'\]/.test(blockOf('/ssx')), 'SSX pilots the full pad (TILT offered #3129 audit)')
    ok(/supports: \['stick', 'tilt', 'full'\]/.test(blockOf('/marble-madness')), 'MARBLE MADNESS pilots tilt (#4323 adds FULL)')
    // #12402 — the declaration that rides the #9537 law: MARBLE MADNESS paints
    // its own 20px HUD band (race · time · score, #1758 item 3 / ART.md rule 6)
    // at the canvas top at every width, and the #9520 fill law height-fills the
    // stage on padBand phones (landscape 844×390: canvas y 18..372) straight up
    // under the JALFERN.COM mark the Layout pins to the top band — measured 34px
    // of text-over-text on the HUD band and the sky. The route declares topHud
    // so the watermark yields there (#7040 law extended by #9537); drop the
    // declaration and the overlap returns.
    ok(/topHud: true/.test(blockOf('/marble-madness')), 'MARBLE MADNESS declares topHud — it owns the canvas HUD band, so the footer yields on padBand phones and the landscape stage reads clear (#12402)')
    ok(/supports: \['dpad', 'stick', 'full'\]/.test(blockOf('/pacman')), 'PAC-MAN pilots the switch (#4323 adds FULL)')
    // #3118 rollout grants — supports WITHOUT type: the default stays derived,
    // so an untouched game renders its shipped pad byte-for-byte. R-TYPE's
    // △ THROW entry keeps the #2931 third verb reachable in the diamond.
    for (const [p, kinds, why] of [
        ['/galaga', 'stick', 'full'], ['/joust', 'stick', 'full'], ['/spy-hunter', 'stick', 'full'],
        ['/r-type', 'dpad', 'full'], ['/double-dragon', 'dpad', 'full'], ['/contra', 'dpad', 'full'],
    ]) {
        const block = blockOf(p)
        ok(new RegExp(`supports: \\['${kinds}', 'full'\\]`).test(block), `${p} offers the full pad (#3118 rollout)`)
        ok(!/\btype: '/.test(block), `${p} grants supports without overriding the derived default (${why} stays default)`)
    }
    ok(/label: 'THROW', code: 'KeyN', pad: 3/.test(blockOf('/r-type')), 'R-TYPE throws on △ in the full diamond (#2931 verb survives the switch)')
    ok(/code: 'KeyZ', pad: 2/.test(blockOf('/double-dragon')), 'DOUBLE DRAGON punches on □ — diamond renders, PUNCH never orphaned')
    // #3132 — chrome audit grants: ZELDA + LEMMINGS join the rollout ONLY with
    // their bottom-edge chrome moved out of the pad zone (SSX #894 law). The
    // pins below are the audit: a chrome move back to the bottom edge is red.
    {
        ok(/supports: \['stick', 'full'\]/.test(blockOf('/zelda')), 'ZELDA offers the full pad (#3132)')
        ok(!/\btype: '/.test(blockOf('/zelda')), 'ZELDA grant keeps the derived stick default')
        const zelda = readFileSync(new URL('../src/games/Zelda/index.jsx', import.meta.url), 'utf8')
        ok(zelda.includes('ctx.fillRect(0, 0, W, HUD)'), 'ZELDA HUD band is the canvas TOP strip (#3132)')
        ok(!zelda.includes('fillRect(0, PLAY_H, W, HUD)'), 'ZELDA HUD never returns to the bottom edge (#3132)')
        ok(zelda.includes('c.translate(0, HUD)'), 'ZELDA scene renders under the top band (#3132)')
        ok(/supports: \['pointer', 'full'\]/.test(blockOf('/lemmings')), 'LEMMINGS offers the full pad (#3132)')
        ok(!/\btype: '/.test(blockOf('/lemmings')), 'LEMMINGS grant keeps the derived pointer default')
        const lem = readFileSync(new URL('../src/games/Lemmings/index.jsx', import.meta.url), 'utf8')
        ok(!/bottom: 'calc\(0\.5rem \+ env\(safe-area-inset-bottom\)\)'/.test(lem), 'LEMMINGS skill panel left the pad zone (#3132)')
        // #3948 docked the panel further down under the shared chrome: 0.5rem
        // became a fixed 80px, and the stage reserve became a px calc. The audit
        // is unchanged — panel top-anchored with the inset, reserve rides it.
        // #12647: 5d66636 (#12507, with #12512/#12516) made the dock values
        // DATA — LAYOUT.dockShort on short viewports, panelWrapExtra /
        // hudNarrowExtra on narrow ones — so the two literals moved from the
        // inline `80px` / `LAYOUT.panelReserve` to the dock's own `${dock.panelTop}px`
        // / `${dock.reserve}px`. The re-anchored regexes are dock-form-only: a
        // chrome move back to the bottom edge drops the `top:` anchor (and the
        // inset) and still dies here — the audit's law is unchanged.
        ok(/top: `calc\(\$\{dock\.panelTop\}px \+ env\(safe-area-inset-top\)\)`/.test(lem), 'LEMMINGS panel docks at the top edge (#3132, #3948 chrome dock; #12507 dock data)')
        ok(/top: play \? `calc\(\$\{dock\.reserve\}px \+ env\(safe-area-inset-top\)\)` : 0/.test(lem), 'LEMMINGS stage reserve moved with the panel (#3132, #3948 chrome dock; #12507 dock data)')
        const verbs = ["label: 'BLOCK', code: 'Digit1'", "code: 'Digit2', pad: 2", "code: 'Digit3', pad: 3", "code: 'Digit4', pad: 5"]
        ok(verbs.every((v) => blockOf('/lemmings').includes(v)), 'LEMMINGS full diamond carries BLOCK/BOMB/CLIMB + R DIG (#3132)')
        ok(/reads: \['pointer', 'a', 'b'\]/.test(blockOf('/lemmings')), 'LEMMINGS pad shows ✕ ACT + ○ BLOCK in full (#3132)')
    }
    // #3129 rollout tail 2 — tilt beyond MARBLE MADNESS. The blocker (the
    // #3107 roller) has landed, and its own pad reason promised this shape:
    // tilt drives the SAME stick pipeline the floating stick writes (holder
    // x/y + dirsFrom), so a tilt grant is honest only where the game
    // consumes the analog vector — MARBLE RUSH (lean steers AND throttles) and
    // the COMET DRIFT pair (lean racer; DRIFT stays an actzone chip) do.
    // Supports-only grants: no type: — the default stays derived (#3118 law).
    {
        ok(/supports: \['stick', 'tilt', 'dpad', 'full'\]/.test(blockOf('/marble-rush')), 'MARBLE RUSH offers TILT (#3129 — the shelf was shaped for it; #4323 adds FULL)')
        ok(/supports: \['stick', 'tilt', 'full'\]/.test(blockOf('/comet-drift')), 'COMET DRIFT offers TILT (#3129 lean racer, full stays offered)')
        ok(/supports: \['stick', 'tilt', 'full'\]/.test(blockOf('/comet-drift-hd')), 'COMET DRIFT HD offers TILT (#3129 lean racer, full stays offered)')
        for (const p of ['/marble-rush', '/comet-drift', '/comet-drift-hd']) {
            ok(!/\btype: '/.test(blockOf(p)), `${p} grant keeps the derived default (no type:)`)
            ok(/analog: true/.test(blockOf(p)), `${p} consumes the analog vector tilt writes`)
        }
        ok(defaultTypeFor({ layout: 'stick', buttons: [], analog: true, method: 'stick', supports: ['stick', 'tilt', 'dpad'] }) === 'stick', 'tilt grant keeps the derived stick default')
        const vcTilt = readFileSync(new URL('../src/components/VirtualControls.jsx', import.meta.url), 'utf8')
        ok(vcTilt.includes('setStickVec(v.x, v.y)') && vcTilt.includes('setStick(v.x, v.y, v.mag'), 'tilt feeds the holder path method-stick games read (not just arrow codes)')
    }
    // #3129 SSX chrome audit (studio QA tail): SSX is the one tilt title with
    // game-side chrome. Its #894 stick is type-gated; it must yield to TILT
    // exactly as it yields to FULL — the lean writes the same padState vector,
    // and one verb gets one driver (#3118 law). The trick row STAYS: the tilt
    // pad draws only A/B + the pill (the Sony diamond is full-only), so
    // GRAB/FLIP/INV would orphan without it.
    {
        ok(/supports: \['stick', 'tilt', 'full'\]/.test(blockOf('/ssx')), 'SSX offers TILT (#3129 audit — declared full default stays)')
        ok(/analog: true/.test(blockOf('/ssx')), '/ssx consumes the analog vector tilt writes')
        const ssxIdx = readFileSync(new URL('../src/games/SSX/index.jsx', import.meta.url), 'utf8')
        const stickAt = ssxIdx.indexOf('data-ssx-stick=')
        ok(stickAt > 0 && /padTypeUI !== 'full' && padTypeUI !== 'tilt'/.test(ssxIdx.slice(stickAt - 300, stickAt)), 'SSX game-side stick yields to TILT (the gate sits right above data-ssx-stick)')
        ok((ssxIdx.match(/padTypeUI !== 'tilt'/g) || []).length === 1, 'exactly the stick chrome yields — the trick row stays mounted in tilt')
        ok(ssxIdx.includes('padState.engaged ? padState.x'), 'SSX steer reads the padState holder tilt writes')
    }
    // #3131 rollout tail 3 — the ladder's next title: the ladder said #3107's
    // roller first (done, #3129), then the next title per #3118's candidates —
    // the RACERS lean, and MARIO KART is the analog racer that was left. Its
    // pad reads currentPad('stick') through steerPedals, the exact rail the
    // tilt path writes (holder x/y): roll steers on x, lean forward (−y) is
    // throttle and lean back (+y) brakes — the same sign law SSX tucks and
    // COMET DRIFT throttles under. DRIFT + ITEM stay chips: the tilt pad
    // draws A/B, so nothing is orphaned. Supports-only grant (#3118 law).
    {
        ok(/supports: \['stick', 'tilt', 'full'\]/.test(blockOf('/mario-kart')), 'MARIO KART offers TILT (#3131 lean racer, full stays offered)')
        ok(!/\btype: '/.test(blockOf('/mario-kart')), 'mario-kart grant keeps the derived stick default')
        ok(/analog: true/.test(blockOf('/mario-kart')), 'mario-kart consumes the analog vector tilt writes')
        ok(defaultTypeFor({ method: 'stick', buttons: [], analog: true, supports: ['stick', 'tilt', 'full'] }) === 'stick', 'mario-kart tilt grant keeps the derived stick default')
        // shouldUseStick consistency (#3131): every tilt-capable title must be
        // a stick game — the gamepad bridge already drives those titles with
        // the left-stick axes, so pad, stick and tilt all mean one vector. A
        // tilt grant on a layout: 'dpad' title would fork the semantics.
        // #7238: a pad block does not have to sit directly under `path:` — the
        // flagship sweep slipped `showcase: 'flagship'` between them (MM, SSX),
        // and the adjacency regex went blind to exactly those two titles. Pair
        // every registry path with its entry block (blockOf) instead.
        const padBlocks = [...src.matchAll(/path: '([^']+)'/g)]
            .map((m) => [m[1], blockOf(m[1])])
            .filter(([, block]) => /pad: \{/.test(block))
        const tiltPaths = padBlocks.filter(([, block]) => /supports: \[[^\]]*'tilt'[^\]]*\]/.test(block)).map(([p]) => p).sort()
        ok(tiltPaths.join(',') === '/comet-drift,/comet-drift-hd,/marble-madness,/marble-rush,/mario-kart,/ssx', `exactly the tilt shelf: ${tiltPaths.join(',')}`)
        for (const [p, block] of padBlocks) {
            if (!/supports: \[[^\]]*'tilt'[^\]]*\]/.test(block)) continue
            ok(!/method: 'dpad'|layout: 'dpad'/.test(block), `${p} is tilt-capable AND stick-based (shouldUseStick true — one stick semantic across pad and tilt)`)
            ok(/analog: true/.test(block), `${p} consumes the analog vector tilt writes`)
        }
    }
    // #3129 rollout tail 2 — pointer supports (taste calls). A game may offer
    // POINTER only when its canvas taps already ARE the verbs; these three
    // shipped touch play long before the pad knew about it. supports-only
    // grants: no type: — the default stays derived (#3118 law).
    for (const [p, kinds, file, verb, why] of [
        ['/minesweeper', 'dpad', '../src/games/Minesweeper/index.jsx', "addEventListener('pointerdown', onPointer)", 'tap digs, press-and-hold flags (#1353)'],
        ['/garden-guard', 'dpad', '../src/games/GardenGuard/index.jsx', 'pointerPx(', 'tap the lawn directly'],
        ['/homebody', 'stick', '../src/games/Homebody/index.jsx', 'pointerPx(', 'tap-to-order the lot'],
    ]) {
        const block = blockOf(p)
        ok(new RegExp(`supports: \\['${kinds}', 'pointer', 'full'\\]`).test(block), `${p} offers POINTER (#3129; #4323 adds FULL)`)
        ok(!/\btype: '/.test(block), `${p} grant keeps the derived ${kinds} default`)
        const src = readFileSync(new URL(file, import.meta.url), 'utf8')
        ok(src.includes(verb), `${p} canvas tap verb exists (${why}) — without it POINTER would be a dead pad`)
    }
    // grants must not disturb the derived defaults
    ok(defaultTypeFor({ layout: 'stick', buttons: [], analog: false, supports: ['stick', 'full'] }) === 'stick', 'galaga-style grant keeps stick default')
    ok(defaultTypeFor({ layout: 'dpad', aLabel: 'JUMP', buttons: [], supports: ['dpad', 'full'] }) === 'dpad', 'dd-style grant keeps dpad default')
    ok(validPad({ method: 'dpad', ways: 4, supports: ['dpad', 'stick'], buttons: [], reads: ['up'] }), 'validPad accepts supports')
    ok(validPad({ layout: 'stick', buttons: [], type: 'full', supports: ['stick', 'full'] }), 'validPad accepts type+supports')
    ok(!validPad({ layout: 'stick', buttons: [], type: 'wheel' }), 'validPad rejects a nonsense type')
    ok(!validPad({ layout: 'stick', buttons: [], supports: [] }), 'validPad rejects an empty supports')
    ok(!validPad({ layout: 'stick', buttons: [], supports: ['dpad', 'vibes'] }), 'validPad rejects a nonsense support')
    ok(validPad({ layout: 'stick', buttons: [] }), 'validPad still accepts pads without the new fields')
    // every registry pad declaration stays parseable under the new rules
    const pads = src.match(/pad: \{/g) || []
    ok(pads.length > 10, `registry still declares ${pads.length} pads`)
}

// --- 6. the five rails are wired in the shell ---
{
    const vc = readFileSync(new URL('../src/components/VirtualControls.jsx', import.meta.url), 'utf8')
    ok(vc.includes('data-vc="fixedstick"') && vc.includes('data-vc="dpad"') && vc.includes('data-vc="facediamond"'), 'full-pad cluster markers')
    ok(vc.includes('data-vc="tilt-enable"') && vc.includes('data-vc="tilt-recenter"'), 'TILT affordances exist')
    ok(vc.includes("addEventListener('retrogames:padtype'"), 'VirtualControls subscribes to the switch event')
    ok(vc.includes("from './padTypes'"), 'VirtualControls runs on padTypes')
    ok(vc.includes('floatWays') && vc.includes('dpadDirs'), 'dpad->stick switch keeps the gate quantizer')
    const po = readFileSync(new URL('../src/components/PauseOverlay.jsx', import.meta.url), 'utf8')
    ok(po.includes('data-padtype') && po.includes('CONTROLLER'), 'pause menu carries the CONTROLLER row')
    ok(po.includes('min-h-11'), 'switch chips meet the 44px pill law')
    const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
    ok(app.includes('configurePadTypes(game.path'), 'the route configures the store per game')
    const ssx = readFileSync(new URL('../src/games/SSX/index.jsx', import.meta.url), 'utf8')
    ok(ssx.includes("padTypeUI !== 'full'"), 'SSX game-side stick yields to the full pad (#894 x #3108)')
    // #4323 — the type switch lives ON the pad, and the d-pad is one moulded
    // cross. These rails are the whole contract of the stage: a silent revert
    // to "hidden in the pause menu + four pills" must go RED here.
    ok(vc.includes('data-vc="typecycle"'), 'the pad itself carries the type-cycle chip (not only the pause menu)')
    ok(/data-vc="typecycle"[\s\S]{0,400}setPadType\(pad, next\)/.test(vc), 'the chip cycles through the declared types via setPadType')
    ok(vc.includes('typesFor(pad).length > 1'), 'the chip only appears when the game offers a real choice')
    ok(/data-vc="typecycle"[\s\S]{0,600}fixed left-1\/2/.test(vc), 'the chip is FIXED, so measureFit never counts it as a flex kid (#3939 width law)')
    // #7019 — the chip's home is a law, not a constant: above the bar while
    // that keeps it in the bottom band, docked in the top chrome band when a
    // tall bar (landscape full pad) would lift it over the centre text. The
    // law itself is pure in padFit — pinned here as arithmetic on the four
    // canonical viewports, then the wiring is pinned in the source.
    ok(chipDocked(199, 426) === true, '640x426 landscape FULL pad (~199px bar) docks the chip (#7019 — the QA collision)')
    ok(chipDocked(140, 426) === false, '640x426 landscape STICK (~140px bar) keeps the chip above the bar (#7019)')
    ok(chipDocked(238, 667) === false, '375x667 portrait stack (~238px bar) keeps the chip above the bar — the top-centre footer band is never competed with (#7019)')
    ok(chipDocked(200, 720) === false, 'a roomy viewport keeps the #4323 look (#7019)')
    ok(CHIP_DOCK_BAND > 0 && CHIP_DOCK_BAND < 0.5 && CHIP_DOCK_TOP_PX > 0, 'the dock law constants are sane (band inside the bottom half, a real top padding)')
    ok(vc.includes('chipHomeOf(barH, vp.h, vp.w'), 'VirtualControls derives the chip home from the pure law (#7019, extended by #8880)')
    // #11520 — the opt-in: a game whose own playfield owns bottom-centre
    // declares it and the chip takes the top chrome band. Additive and
    // default-off: the chipHome law above stands byte for byte otherwise.
    ok(/chipTop = false/.test(vc) && /const chipHome = chipTop\s*\?\s*'top'/.test(vc), 'the chip top-dock is an additive default-off game declaration (#11520) — every other title keeps the law')
    ok(/data-vc="typecycle"[\s\S]{0,1400}?chipHome === 'top'[\s\S]{0,400}?top: 'calc\(0\.75rem \+ env\(safe-area-inset-top\)\)'[\s\S]{0,900}?bottom: `calc\(0\.5rem/.test(vc), 'the chip branches: top chrome band / side letterbox / above the bar (#8880 extends #7019)')
    // #10367 — the law above is pure and was always right; the landscape bug
    // was live: on a rotation the game re-lays-out its canvas on its own rAF,
    // AFTER the last resize fired, so the measured stage stayed portrait and
    // the docked chip parked on the HI row for the whole session. The canvas
    // box is now observed, so the law re-measures when the canvas moves.
    ok(vc.includes('new ResizeObserver(() => { if (measureRef.current) measureRef.current() })') && vc.includes('ro.observe(cv)') && vc.includes('canvasRO.current'), 'the chip-home law re-measures when the canvas itself re-lays-out, not only on viewport events (#10367)')
    // #8880 — the docked home must be CHROME, never the game surface. #7019's
    // law cannot see the canvas: on a full-height canvas (the landscape phone)
    // the top band IS the playfield — DD's 1UP/HI score row lives at canvas
    // y=6 and the docked chip parked on it for the whole landscape session.
    // The law: a docked chip whose top band is playfield rides the side
    // letterbox (compact label — the widest, 'FULL PAD ▸', measures 105px) in
    // the free band between the corner pills and the bar; where no chrome home
    // exists the #7019 dock stands, never worse. Pinned as arithmetic on the
    // measured DD landscape geometry, then the wiring (stage scan, compact
    // label, footer-yield semantics) in the source.
    ok(chipHome(199, 390, 844, { x: 144, y: 0, w: 557, h: 390 }, 202) === 'left', 'DD landscape 844x390: full-height canvas side-docks the chip in the left letterbox, off the HI score row (#8880)')
    ok(chipHome(199, 390, 844, { x: 144, y: 0, w: 557, h: 390 }, 202, 47, 0) === 'right', 'a landscape notch eats the left inset: the chip docks the roomier right letterbox (#8880)')
    ok(chipHome(199, 426, 640, { x: 16, y: 0, w: 608, h: 426 }, 246) === 'top', 'narrow side bars (16px): no chrome home — the #7019 top dock stands, never worse (#8880)')
    ok(chipHome(199, 426, 640, { x: 0, y: 100, w: 640, h: 300 }, 246) === 'top', 'width-bound canvas: the top band IS chrome — the #7019 dock is the right home (#8880)')
    ok(chipHome(140, 426, 640, { x: 16, y: 0, w: 608, h: 426 }, 286) === 'bar', 'an undocked chip keeps the above-bar anchor — the side law never reaches it (#8880)')
    ok(chipHome(199, 426, 640, null, 0) === 'top', 'nothing measured yet: the law keeps the #7019 dock — it never makes a home out of nothing (#8880)')
    ok(chipHome(199, 390, 844, { x: 144, y: 0, w: 557, h: 390 }, 100) === 'top', 'no free side band (bar crowds the pills): the #7019 dock stands (#8880)')
    ok(CHIP_SIDE_MIN_PX > 105, 'the side letterbox must clear the widest compact label (FULL PAD ▸ measures 105px) by a thumb margin (#8880)')
    // #13015 — the side-letterbox law extends to the UNDOCKED chip. #8880 only
    // guarded the docked one: ARENA ARCHERY at 844x390 (the #10073 side-band
    // release makes the canvas height-bound: {x:122,y:0,w:600,h:390}) kept the
    // #4323 above-bar anchor and the PAD·STICK pill floated over the stone row
    // while the letterboxes stayed empty. Same chrome logic: a chip whose bar
    // home lands on a height-bound canvas rides the side letterbox compact.
    // `leftFull` — the stickWell well floor or the float stick's left-half zone
    // is a full-height drag band — hands the chip the RIGHT band instead.
    ok(chipHome(140, 390, 844, { x: 122, y: 0, w: 600, h: 390 }, 292) === 'left', 'archery 844x390 undocked: the height-bound canvas side-docks the chip in the left letterbox, off the stone row (#13015)')
    ok(chipHome(140, 390, 844, { x: 122, y: 0, w: 600, h: 390 }, 292, 0, 0, true) === 'right', 'a full-height stick well owns the left drag band: the chip takes the right letterbox (#13015)')
    ok(chipHome(140, 390, 844, { x: 102, y: 0, w: 640, h: 390 }, 292) === 'bar', 'narrow side bars (102px): no chrome home — the #4323 above-bar anchor stands, never worse (#13015)')
    ok(chipHome(140, 390, 844, { x: 122, y: 0, w: 600, h: 360 }, 292) === 'bar', 'width-bound canvas (ends above the bar): the bar home IS chrome — the side law never reaches it (#13015)')
    ok(chipHome(140, 390, 844, { x: 122, y: 0, w: 600, h: 390 }, 100) === 'bar', 'no free side band (the bar crowds the corner pills): the above-bar anchor stands (#13015)')
    // #13503 — the -8 breathing slack. The shell's resize convention keeps 8px
    // of slack (Homebody, GardenGuard: (r.width - 8) / W, (r.height - 8) / H),
    // so a height-bound canvas ends 4px above the viewport bottom — the old 2px
    // slack read that as width-bound and HOMEBODY's PAD·STICK pill kept the
    // above-bar anchor over the lot at 844x390 while both side bands sat empty
    // (measured: bar {y:292,h:90}, canvas {x:168,y:4,w:509,h:382}, chip y269).
    // 386 >= 390 - 8: height-bound; the floating stick (no registry pad → the
    // legacy default, floatMode) owns the left drag band → the chip docks RIGHT.
    ok(chipHome(90, 390, 844, { x: 168, y: 4, w: 509, h: 382 }, 292, 0, 0, true) === 'right', 'homebody 844x390 undocked: the 8px breathing margin makes the canvas height-bound — the floating-stick well owns the left drag band, the chip takes the right letterbox off the lot (#13503)')
    ok(chipHome(90, 390, 844, { x: 168, y: 4, w: 509, h: 382 }, 292) === 'left', 'same geometry without a full left band: symmetric letterboxes — the chip takes the left (#13503)')
    ok(chipHome(90, 390, 844, { x: 168, y: 4, w: 509, h: 377 }, 292, 0, 0, true) === 'bar', 'a canvas that truly ends above the bar (381 < 382) keeps the bar home — the slack widened, the law did not invert (#13503)')
    ok(vc.includes('stickWell || floatMode'), 'the well floor and the float stick zone are declared as full-height left drag bands (#13015)')
    ok(CHIP_TOP_BAND_MIN_PX >= 34 && CHIP_SIDE_TOP_MIN_PX > 73 && CHIP_SIDE_CHIP_H >= 22, 'the chrome thresholds are sane: past the chip box, past the corner-pill stack, a real chip height (#8880)')
    ok(/data-vc="typecycle"[\s\S]{0,1600}?chipSide \? `\$\{PAD_TYPE_LABELS/.test(vc), 'the side-docked chip wears the compact label — the full PAD · form (154px) cannot fit a 144px letterbox (#8880)')
    ok(/data-vc="typecycle"[\s\S]{0,1600}?translate: 'none'/.test(vc), "the side home clears Tailwind v4's native-translate centering explicitly — transform:none alone leaves the chip half off-screen (#8880)")
    ok(vc.includes("querySelector('canvas')") && vc.includes('env(safe-area-inset-left'), 'the chip-home law measures its stage: the canvas rect + the safe-area insets (#8880)')
    ok(vc.includes("setChipDocked(chipHome === 'top' && chipShown)"), 'only the top home competes for the footer band — a side-letterbox chip never touches it (#8880 refines #7040)')
    // #12648 — the chip-lane reserve. PINBALL at 390x844 measured the type
    // chip at y 633..654 over a canvas bottom of 651: the #12495 reserve
    // seats the table above the pad's GLASS, but the chip rides fixed ABOVE
    // that glass and the scan never sees it — the chip parked on the drain
    // mouth, and the chip is glass (a table tap cycled the controls). No
    // chrome home existed (canvas.y=1, full-width canvas), so the table
    // yields: on a portrait PHONE the reserve takes the shelf's published
    // band (--vcpad-h, which #4323x#8920 already lifts over the chip's top
    // edge) instead of the scan alone. Pinned as arithmetic on the measured
    // geometry, then the wiring on both ends.
    ok(chipLaneReserve(46, 211, true, true, 844) === 211, '390x844 PINBALL: the glass-only scan (46px) yields to the published chip band (211px = viewport - chip top) — the drain mouth clears (#12648)')
    ok(chipLaneReserve(46, 900, true, true, 844) === 844 * CHIP_LANE_MAX, 'a band taller than the cap is clipped: the table never yields more than CHIP_LANE_MAX of the column (#12648)')
    ok(chipLaneReserve(300, 211, true, true, 844) === 300, 'a scan already taller than the band stands — the law only ever lifts, never shrinks (#12648)')
    ok(chipLaneReserve(46, 211, false, true, 390) === 46, 'landscape keeps the scan byte-for-byte — the chip lives in the side letterbox there, off the canvas (#12648)')
    ok(chipLaneReserve(46, 211, true, false, 844) === 46, 'a fine pointer keeps the scan — the chip lane is a phone-thumb problem (#12648)')
    ok(chipLaneReserve(46, 0, true, true, 844) === 46 && chipLaneReserve(46, NaN, true, true, 844) === 46, 'no band published (desktop, pad unmounted, pre-publish frame): the scan stands — the law never makes a reserve out of nothing (#12648)')
    ok(chipLaneReserve(46, 211, true, true, 0) === 46, 'column height unknown: the scan stands (#12648)')
    ok(CHIP_LANE_MAX > 0.35 && CHIP_LANE_MAX < 0.5, 'the chip lane may lift past the glass-only 0.35 cap but never takes half the column (#12648)')
    const pb = readFileSync(new URL('../src/games/Pinball/index.jsx', import.meta.url), 'utf8')
    ok(/import \{ chipLaneReserve \} from '\.\.\/\.\.\/components\/padFit\.js'/.test(pb), 'PINBALL reserves through the pure law — no inline arithmetic (#12648)')
    ok(pb.includes("getPropertyValue('--vcpad-h')") && /chipLaneReserve\(reserve, band, window\.innerHeight > window\.innerWidth,\s*window\.matchMedia\('\(pointer: coarse\)'\)\.matches, pr\.height\)/.test(pb), 'the fit() reserve reads the published band and gates it on portrait + coarse (#12648)')
    ok(/settleRaf = requestAnimationFrame\(fit\)/.test(pb) && pb.includes('cancelAnimationFrame(settleRaf)') && pb.includes("removeEventListener('resize', onResize)"), 'the settle-frame re-fit is tracked and cancelled on unmount like fitRaf — --vcpad-h republishes one rAF later (#8920), a rotation must not fit against the old band (#12648)')
    ok(/sr\.height > 0 && sr\.top > window\.innerHeight \* 0\.5 && sr\.top < top/.test(vc), 'the publish side already rides the chip: a fixed sibling in the lower half pulls the band up over it (#4323 x #8920, pinned for #12648)')
    // #7040 — the footer-yield law: the JALFERN.COM footer owns the TOP band
    // on padBand phones; the #7019-docked chip competes there on short
    // landscape (480×320-class). Decoration yields to function — and only
    // then. Pinned as the pure law on all four combinations, then the
    // wiring on both ends of the chipdock store.
    ok(footerYields(true, true) === true, 'padBand phone + docked chip: the footer yields its band (#7040)')
    ok(footerYields(false, true) === false, 'desktop (footer owns the BOTTOM band): the docked chip never competes — no yield (#7040)')
    ok(footerYields(true, false) === false, 'padBand phone + chip above the bar: the footer keeps the band (#7040)')
    ok(footerYields(false, false) === false, 'nothing docked, desktop footer: no yield (#7040)')
    // #9537 — a registry topHud route owns the top band on EVERY phone, so the
    // mark yields there even with no chip docked; desktop keeps it regardless.
    ok(footerYields(true, false, true) === true, 'padBand phone + topHud route: the footer yields its band (#9537)')
    ok(footerYields(false, false, true) === false, 'desktop + topHud route: the footer owns the BOTTOM band — no yield (#9537)')
    // #13503 — the game's OWN bottom band: HOMEBODY's buy-mode catalog (tab
    // row + cards on the canvas's bottom rows) sits exactly where the desktop
    // footer lives. While the shelf is open the watermark fades on EVERY form
    // factor; closing it brings the mark home. Pinned as the pure law on the
    // busy combinations, then the wiring on all three ends.
    ok(footerYields(false, false, false, true) === true, 'desktop + the game bottom band busy: the footer yields the shelf — the desktop home IS the band (#13503)')
    ok(footerYields(true, false, false, true) === true, 'padBand phone + the game bottom band busy: the footer yields the shelf (#13503)')
    ok(footerYields(false, false, false, false) === false, 'nothing claimed: the footer keeps its band (#13503)')
    // (the publish expression itself is pinned in the #8880 block below: the
    // store now carries chipHome === 'top', not the old bare chipDock)
    ok(vc.includes('useEffect(() => () => setChipDocked(false), [])'), 'unmounting the pad frees the top band for the next route (#7040)')
    ok(app.includes('useSyncExternalStore(subscribeChipDocked, getChipDocked)'), 'Layout subscribes through the external-store contract — the snapshot re-read catches the pad-fires-first race, no setState-in-effect (#7040)')
    ok(/footerYields\(padBand, chipDock, info\.topHud, bandBusy\)/.test(app), 'the footer yield is the pure law gated on padBand + the band claim — not a raw boolean (#7040, #9537, #13503)')
    ok(app.includes('data-footer="1"'), 'the footer carries a probe hook so the live arm can find it (#7040)')
    const by = readFileSync(new URL('../src/utils/bandYield.js', import.meta.url), 'utf8')
    ok(/retrogames:bandyield/.test(by) && /export function setBandYield/.test(by) && /export function getBandYield/.test(by) && /export function subscribeBandYield/.test(by), 'the band-yield store: module state + CustomEvent + get/subscribe — the same one-line contract as the chip-dock store (#13503)')
    const hb = readFileSync(new URL('../src/games/Homebody/index.jsx', import.meta.url), 'utf8')
    ok(hb.includes('setBandYield(gs.build)') && hb.includes('setBandYield(false)'), 'HOMEBODY publishes the shelf claim on toggle, on a new street and on unmount (#13503)')
    ok(app.includes('useSyncExternalStore(subscribeBandYield, getBandYield)'), 'Layout subscribes to the band claim through the external-store contract — the pad-fires-first race, same as chipDock (#13503)')
    const pcx = readFileSync(new URL('../src/components/padCross.jsx', import.meta.url), 'utf8')
    ok(pcx.includes('data-vc="dpadcross"') && pcx.includes('function crossPath('), 'padCross.jsx draws the moulded cross (visual only)')
    ok(pcx.includes('crossPath(a, R, r)') && pcx.includes("'Z'"), 'the plus path is one closed shape')
    ok(vc.includes('<CrossVisual size={sz.stick}') && vc.includes('<CrossVisual size={dFull}'), 'both d-pads (cross mode + full-pad left) wear the moulded cross')
    ok(!/dBtnCls\(/.test(vc), 'the four separate pills are gone (no dBtnCls call sites left)')
}

// --- 7. the #7239 idle-ghost law (fixed stick) ---
{
    // The pure law: in use -> full strength byte-for-byte as before; idle ->
    // ghosted. The ghost must be OPACITY-only on the GLASS fade: the knob's
    // thumb-tracking transform is imperative, so transition-all would lag it.
    ok(IDLE_GHOST_MS >= 1000 && IDLE_GHOST_MS <= 2000, `the re-ghost delay sits in the 1-2s window (#7239: ${IDLE_GHOST_MS}ms)`)
    const ringOn = stickRingCls(false), knobOn = stickKnobCls(false)
    ok(ringOn.startsWith(STICK_RING) && !ringOn.includes('opacity-'), 'the awake ring is the #885 ring, undimmed')
    ok(knobOn.startsWith(KNOB) && !knobOn.includes('opacity-'), 'the awake knob is the family knob, undimmed')
    const ringOff = stickRingCls(true), knobOff = stickKnobCls(true)
    ok(ringOff.includes(STICK_RING) && ringOff.includes(RING_GHOST), 'the idle ring keeps the #885 shape, dimmed (refines it, does not reverse it)')
    ok(knobOff.includes(KNOB) && knobOff.includes(KNOB_GHOST), 'the idle knob keeps the family knob, dimmed')
    const op = (c) => Number(c.match(/opacity-(\d+)/)[1])
    ok(op(KNOB_GHOST) < op(RING_GHOST), 'the idle knob is fainter than the idle ring (knob nearly invisible, ring faint)')
    ok(ringOn.includes(STICK_FADE) && knobOn.includes(STICK_FADE), 'both states fade on the GLASS 150ms opacity transition')
    ok(!ringOn.includes('transition-all') && !knobOn.includes('transition-all'), 'no transition-all — the thumb-tracking knob transform must never lag')
    // The wiring: wake on touchstart, re-ghost on release (and on the forced
    // release path), render through the pure law, cancel the timer on unmount.
    const vc = readFileSync(new URL('../src/components/VirtualControls.jsx', import.meta.url), 'utf8')
    ok(/const fsStart = \(cx, cy, id\) => \{ fsWake\(\)/.test(vc), 'touching the fixed stick wakes it immediately (#7239)')
    ok(/const fsEnd = \(id\) => \{[\s\S]{0,400}fsReGhost\(\)/.test(vc), 'releasing re-ghosts after the idle delay (#7239)')
    ok(/const releaseAll = useCallback[\s\S]{0,1600}fsReGhost\(\)/.test(vc), 'the forced release (blur/pause/touchcancel) re-ghosts too (#7239)')
    ok(vc.includes('stickRingCls(fsIdle)') && vc.includes('stickKnobCls(fsIdle)'), 'the fixed stick renders through the pure skin law (#7239)')
    ok(vc.includes("data-fsghost={fsIdle ? '1' : '0'}"), 'the stick zone carries a ghost probe for the browser arm (#7239)')
    ok(/useEffect\(\(\) => \(\) => \{ if \(fsGhostTimer\.current\) clearTimeout/.test(vc), 'unmounting the pad cancels the re-ghost timer (#7239)')
    // Scope: the law is the FIXED stick only. The floating stick's halo, the
    // full-pad left stick and the diamond gate keep the #885 full strength, and
    // the phone page's knob is untouched (five KNOB call sites, one law each).
    ok(vc.includes('${STICK_RING}') && vc.includes('${KNOB}'), 'the floating/full/diamond sticks still wear the raw #885 skin (#7239 scope)')
    const pl = readFileSync(new URL('../src/pages/PadLink.jsx', import.meta.url), 'utf8')
    ok(pl.includes('KNOB') && !pl.includes('stickKnobCls'), 'the phone page keeps its own knob — the ghost law never reaches PadLink (#7239 scope)')
}

console.log(`padtypecheck: ${pass}/${pass + fail} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
