// attractcheck — the shared ART.md rule-6 attract gate (#365).
//
// One audit for every canvas attract screen that follows the attract.js
// contract {attractFrame(tick, w, h), INFO_MSGS, HOLD, PRESS, DIM, estWidth}:
// the shell draws exactly what this reads, so it cannot rot away from the
// pixels. Invariants, checked over several viewports and a full message
// cycle:
//   - exactly ONE informational message on screen at a time (never a wall);
//   - every message in INFO_MSGS is shown (the slot truly cycles);
//   - no line clips the frame edge;
//   - the press prompt blinks;
//   - the demo dims behind the text.
//
// `--mutate` re-plants the broken behaviours in the swept titles' attract.js
// files; each child run MUST go red — that is the proof this gate has teeth.
//
// React shells (AttractMessage overlays) hold their copy in an attract.js
// {PRESS, MESSAGES} module; those are audited statically: one cycling slot,
// short single lines, dimmed scrim, blinking prompt, no harness leaks.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const MODULES = [
    { label: 'PONG', file: 'src/games/Pong/attract.js', import: '../src/games/Pong/attract.js' },
    { label: 'FROGGER', file: 'src/games/Frogger/attract.js', import: '../src/games/Frogger/attract.js' },
    { label: 'DEFENDER', file: 'src/games/Defender/attract.js', import: '../src/games/Defender/attract.js' },
    { label: 'SPACE INVADERS', file: 'src/games/SpaceInvaders/attract.js', import: '../src/games/SpaceInvaders/attract.js' },
    { label: 'CENTIPEDE', file: 'src/games/Centipede/attract.js', import: '../src/games/Centipede/attract.js' },
    { label: 'GAUNTLET', file: 'src/games/Gauntlet/attract.js', import: '../src/games/Gauntlet/attract.js' },
    { label: 'DONKEY KONG', file: 'src/games/DonkeyKong/attract.js', import: '../src/games/DonkeyKong/attract.js' },
    { label: 'PITFALL', file: 'src/games/Pitfall/attract.js', import: '../src/games/Pitfall/attract.js' },
    { label: 'MISSILE COMMAND', file: 'src/games/MissileCommand/attract.js', import: '../src/games/MissileCommand/attract.js' },
    { label: 'LUNAR LANDER', file: 'src/games/LunarLander/attract.js', import: '../src/games/LunarLander/attract.js' },
    { label: 'TEMPEST', file: 'src/games/Tempest/attract.js', import: '../src/games/Tempest/attract.js' },
    { label: 'OUT RUN', file: 'src/games/OutRun/attract.js', import: '../src/games/OutRun/attract.js' },
    { label: 'SMASH TV', file: 'src/games/SmashTV/attract.js', import: '../src/games/SmashTV/attract.js' },
    { label: 'ASTEROIDS', file: 'src/games/Asteroids/attract.js', import: '../src/games/Asteroids/attract.js' },
    { label: 'FOUR HALLS', file: 'src/games/FourHalls/attract.js', import: '../src/games/FourHalls/attract.js' },
    { label: 'ADVENTURE', file: 'src/games/Adventure/attract.js', import: '../src/games/Adventure/attract.js' },
]

const REACT_TITLES = [
    {
        label: 'GALAGA',
        jsx: 'src/games/Galaga/index.jsx',
        mf: 'src/games/Galaga/attract.js',
        import: '../src/games/Galaga/attract.js',
        slot: '<AttractMessage className="text-cyan-100/85" messages={MESSAGES} />',
        dimFrom: 'absolute inset-0 bg-black/40',
        wrap: `    'DIVE PATHS ARE SCRIPTED AND READABLE',\n`,
        leak: `    "DON'T GET CORNERED AT THE WALLS",\n`,
    },
    {
        label: 'MINESWEEPER',
        jsx: 'src/games/Minesweeper/index.jsx',
        mf: 'src/games/Minesweeper/attract.js',
        import: '../src/games/Minesweeper/attract.js',
        // #5525 stacked the attract copy into one bottom-anchored column behind a
        // 3-stop gradient veil (top /25 keeps the board readable, /50 under the
        // text). The generic first-stop scan read /25 and called the veil bright;
        // pin the exact veil — its terminal /50 is what sits behind the copy.
        dimFrom: 'from-black/25 via-black/10 to-black/50',
        slot: '<AttractMessage className="mb-2 text-amber-100/80" messages={MESSAGES} />',
        wrap: `    'DIG A MATCHED NUMBER TO CHORD THE REST',\n`,
        leak: `    'EVERY BOARD IS PROVEN GUESS-FREE',\n`,
    },
    {
        label: 'SSX',
        jsx: 'src/games/SSX/index.jsx',
        mf: 'src/games/SSX/attract.js',
        import: '../src/games/SSX/attract.js',
        slot: '<AttractMessage className="mb-6 text-cyan-100/80" messages={MESSAGES} />',
        wrap: `    'X GRAB · Z/C FLIP · SHIFT BOOST',\n`,
        leak: `    'CHAINS PAY UP TO x4',\n`,
    },
    {
        label: 'ARENA ARCHERY',
        jsx: 'src/games/ArenaArchery/index.jsx',
        mf: 'src/games/ArenaArchery/attract.js',
        import: '../src/games/ArenaArchery/attract.js',
        slot: '<AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />',
        wrap: `    'ARROWS STUCK IN STONE ARE TERRAIN',\n`,
        leak: `    'ONE STICK TO MOVE AND AIM · LOB ARCS',\n`,
    },
    {
        label: 'WWI DOGFIGHT',
        jsx: 'src/games/Dogfight/index.jsx',
        mf: 'src/games/Dogfight/attract.js',
        import: '../src/games/Dogfight/attract.js',
        slot: '<AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />',
        wrap: `    'SPACE FIRES THE SYNCHRONIZED VICKERS',\n`,
        leak: `    'A ZOOM CLIMB BUYS METRES WITH M/S',\n`,
    },
    {
        label: 'BOULDER DASH',
        jsx: 'src/games/BoulderDash/index.jsx',
        mf: 'src/games/BoulderDash/attract.js',
        import: '../src/games/BoulderDash/attract.js',
        slot: '<AttractMessage className="mt-2 text-amber-100/80" messages={MESSAGES} />',
        wrap: `    'REACH THE GEM QUOTA, THEN THE EXIT',\n`,
        leak: `    'THE FIREFLY BURNS ALL BUT STEEL',\n`,
    },
    {
        label: 'METROID-LITE',
        jsx: 'src/games/MetroidLite/index.jsx',
        mf: 'src/games/MetroidLite/attract.js',
        import: '../src/games/MetroidLite/attract.js',
        slot: '<AttractMessage className="mb-6 text-cyan-100/80" messages={MESSAGES} />',
        wrap: `    'THE WAY BACK IS THE WAY FORWARD',\n`,
        leak: `    'BOMBS DROP THROUGH BULKHEADS',\n`,
    },
    {
        label: 'MOMENTUM RUNNER',
        jsx: 'src/games/MomentumRunner/index.jsx',
        mf: 'src/games/MomentumRunner/attract.js',
        import: '../src/games/MomentumRunner/attract.js',
        slot: '<AttractMessage className="text-cyan-200/85 mt-2" messages={MESSAGES} />',
        wrap: `    'SPEED IS THE ONLY CURRENCY — NEVER STOP',\n`,
        leak: `    'FAST SECTORS + CARRIED RINGS = GATE BONUS',\n`,
    },
    {
        label: 'EXCITEBIKE',
        jsx: 'src/games/Excitebike/index.jsx',
        mf: 'src/games/Excitebike/attract.js',
        import: '../src/games/Excitebike/attract.js',
        slot: '<AttractMessage className="text-cyan-100/80 mt-1 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        // #5589: veil lifted 55 → 25 so the demo race reads — the copy block
        // anchors to COPY_BELOW (the dirt band under the terrain surface), so
        // no text rides over the race and the veil is a vignette, not a
        // readability scrim. Pin the new value; excitecheck owns the
        // two-sided contract (never back to /55, copy stays anchored).
        dimFrom: 'bg-black/25',
        dimMin: 25,
        wrap: `    'LEAN THE BIKE OR EAT DIRT',\n`,
        leak: `    'REDLINE TOO LONG AND THE ENGINE BOILS',\n`,
    },
    {
        label: 'PAPERBOY',
        jsx: 'src/games/Paperboy/index.jsx',
        mf: 'src/games/Paperboy/attract.js',
        import: '../src/games/Paperboy/attract.js',
        slot: '<AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />',
        wrap: `    'RIDE THE ROUTE · THROW THE PAPERS',\n`,
        leak: `    'THREE ROUTES · 77 DOORS · DELIVER THEM ALL',\n`,
    },
    {
        label: 'SPY HUNTER',
        jsx: 'src/games/SpyHunter/index.jsx',
        mf: 'src/games/SpyHunter/attract.js',
        import: '../src/games/SpyHunter/attract.js',
        slot: '<AttractMessage className="text-cyan-100/80 mt-3 px-8" messages={MESSAGES} />',
        wrap: `    'THE G-6155 IS HOT-WIRED',\n`,
        leak: `    'END EACH STAGE WITH THE BONUS CAR',\n`,
    },
    {
        label: 'LEMMINGS-LITE',
        jsx: 'src/games/Lemmings/index.jsx',
        mf: 'src/games/Lemmings/attract.js',
        import: '../src/games/Lemmings/attract.js',
        slot: '<AttractMessage className="text-amber-100/90 mt-2 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        // #6678 lightened the attract veil 55 → 40 so the RETRO scene shows;
        // pin the pin so the dimming mutant replays against the real veil
        // instead of a stale bg-black/55 anchor (the #4808 pattern above).
        dimFrom: 'bg-black/40',
        wrap: `    'TAP A SKILL BUTTON TO PICK IT',\n`,
        leak: `    'ARROWS AIM · SPACE ASSIGNS · 1-6 PICK SKILL',\n`,
    },
    {
        label: 'MISSILE BATTLE',
        jsx: 'src/games/MissileBattle/index.jsx',
        mf: 'src/games/MissileBattle/attract.js',
        import: '../src/games/MissileBattle/attract.js',
        slot: '<AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        wrap: `    'EVERY KILL CHAINS A SMALLER BLAST',\n`,
        leak: `    'LOSE ALL SIX CITIES AND THE MAP GOES DARK',\n`,
    },
    {
        label: 'LODE RUNNER-LITE',
        jsx: 'src/games/LodeRunnerLite/index.jsx',
        mf: 'src/games/LodeRunnerLite/attract.js',
        import: '../src/games/LodeRunnerLite/attract.js',
        dimFrom: 'from-black/75',   // veil became a gradient in #3881 (old solid /55 default rotted)
        slot: '<AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        // #12597 gap 3: the watch hint rode as a static span STACKED over the
        // cycle and a caption span under the pads — #6055's SimCityMin disease.
        // The hint rides MESSAGES now; forbid the token so the stack cannot return
        // (the <p> census misses a block <span>).
        stack: 'WATCH_ATTRACT_HINT',
        wrap: `    'TAKE EVERY GOLD FOR THE LADDER',\n`,
        leak: `    '1 · 2 · 3 PICK A VAULT',\n`,
    },
    {
        label: 'SIMCITY-MIN',
        jsx: 'src/games/SimCityMin/index.jsx',
        mf: 'src/games/SimCityMin/attract.js',
        import: '../src/games/SimCityMin/attract.js',
        slot: '<AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        // #6055 item 1: the watch hint was a stacked span over the cycle; it
        // rides MESSAGES now. Forbid the token so the stack cannot return.
        stack: 'WATCH_ATTRACT_HINT',
        // #5289: the scrim is a top-anchored gradient now — pin the gradient itself
        dimFrom: 'linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.42) 34%, rgba(0,0,0,0) 62%)',
        dimZero: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 34%, rgba(0,0,0,0) 62%)',
        wrap: `    'POWER TRAVELS THE ROAD GRAPH',\n`,
        leak: `    '1 · 2 · 3 PICK A MAP',\n`,
    },
    {
        label: 'OUTPOST',
        jsx: 'src/games/Outpost/index.jsx',
        mf: 'src/games/Outpost/attract.js',
        import: '../src/games/Outpost/attract.js',
        slot: '<AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        // #5873: the scrim is a top-anchored gradient since #5683 — pin the gradient itself.
        // #13495 r3 (#13502) re-curves it: the plate holds ~0.85 through the whole title
        // stack and falls off faster below, so the lit surface rows stop sheeting under copy.
        dimFrom: 'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.84) 14%, rgba(0,0,0,0.55) 30%, rgba(0,0,0,0.2) 48%, transparent 68%)',
        dimZero: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 14%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 48%, transparent 68%)',
        wrap: `    'X MARKS DIGS · THE SEAM LEADS TO THE BEACON',\n`,
        leak: `    '1 · 2 · 3 · 4 PICK A DEPTH SEED',\n`,
    },
    {
        label: 'PAPERS, PLEASE-MIN',
        jsx: 'src/games/PapersPleaseMin/index.jsx',
        mf: 'src/games/PapersPleaseMin/attract.js',
        import: '../src/games/PapersPleaseMin/attract.js',
        slot: '<AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        wrap: `    'A ADMIT · D DENY · THE SCALE READS TRUTH',\n`,
        leak: `    '1 · 2 · 3 · 4 PICK A WEEK',\n`,
    },
    {
        label: 'TETRIS',
        jsx: 'src/games/Tetris/index.jsx',
        mf: 'src/games/Tetris/attract.js',
        import: '../src/games/Tetris/attract.js',
        // #4584 — the slot reads the FULL attract cycle (six rules facts,
        // then the WATCH door, then the B/setup door) via ATTRACT_TEXTS,
        // not the bare MESSAGES export. `copy` tells the shared checks and
        // mutants which slot expression the slot pins.
        copy: 'ATTRACT_TEXTS',
        // #7545: re-pinned to the #7324 line (mb-6 → mb-3, tap-scaled fontSize);
        // the stale slot redlined attractcheck --mutate on nightly 49438084324.
        slot: '<AttractMessage className={`mb-3 ${ATTRACT_COLORS[atIdx % ATTRACT_TEXTS.length]}`} messages={ATTRACT_TEXTS} onIndex={setAtIdx} style={{ fontSize: `${tapGeom ? Math.min(15, Math.max(11, Math.round(tapGeom.s * 8))) : 15}px`, lineHeight: \'1.4\' }} />',
        dimFrom: 'absolute inset-0 bg-black/40',
        blinkFrom: `animate-pulse text-cyan-300">{PRESS}</p>`,
        wrap: `    'SCORE 40 / 100 / 300 / 1200 × LEVEL',\n`,
        leak: `    '0-9 PICKS THE START LEVEL',\n`,
    },
    {
        label: 'JOUST',
        jsx: 'src/games/Joust/index.jsx',
        mf: 'src/games/Joust/attract.js',
        import: '../src/games/Joust/attract.js',
        slot: '<AttractMessage className="mb-6 text-yellow-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse text-yellow-300">{PRESS}</p>`,
        wrap: `    'THE LOWER LANCE LOSES · EVEN IS A WIPEOUT',\n`,
        leak: `    'PRESS 2 FOR TWO RIDERS',\n`,
    },
    {
        label: 'Q*BERT',
        jsx: 'src/games/QBert/index.jsx',
        mf: 'src/games/QBert/attract.js',
        import: '../src/games/QBert/attract.js',
        slot: '<AttractMessage className="mb-6 text-yellow-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse text-yellow-300">{PRESS}</p>`,
        wrap: `    'RED BALLS RICOCHET · UGG & WRONGWAY RUN',\n`,
        leak: `    'SPELL COINUP ON THE TOP ROW FOR A LIFE',\n`,
    },
    {
        label: 'SONAR ABYSS',
        jsx: 'src/games/Sonar/index.jsx',
        mf: 'src/games/Sonar/attract.js',
        import: '../src/games/Sonar/attract.js',
        slot: '<AttractMessage className="relative mb-4 text-cyan-100/85" messages={MESSAGES} />',
        // #6830 lightened the attract scrim 55 → 40 so the cave reads behind
        // the title (radial 0.95 → 0.82); pin the pin so the dimming mutant
        // replays against the real scrim instead of a stale bg-black/55
        // anchor (the #6678/#4808 pattern).
        dimFrom: 'bg-black/40',
        wrap: `    'EELS ARE REAL EVEN WHEN UNHEARD',\n`,
        leak: `    'EVERY DEATH CARVES A NEW CAVE',\n`,
    },
    {
        label: 'POLARITY',
        jsx: 'src/games/Polarity/index.jsx',
        mf: 'src/games/Polarity/attract.js',
        import: '../src/games/Polarity/attract.js',
        // #7545: re-pinned — an attract-art pass dropped mb-5; the stale slot
        // redlined attractcheck --mutate on nightly 49438084324.
        slot: '<AttractMessage className="text-cyan-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse">{PRESS}</p>`,
        // #11874 item 2: the veil is POLARITY's own top-weighted gradient — the
        // title keeps its dark ground, the field band (61% of the canvas) clears
        // to zero so the stage answers in attract. Pinned so the generic scrim
        // scan can't be satisfied by an unrelated badge and the mutate run has
        // a real anchor (the flat bg-black/55 bury is gone).
        dimFrom: 'linear-gradient(to bottom, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.48) 40%, rgba(0,0,0,0.24) 60%, rgba(0,0,0,0.06) 76%, rgba(0,0,0,0) 88%)',
        dimZero: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0) 60%, rgba(0,0,0,0) 76%, rgba(0,0,0,0) 88%)',
        wrap: `    'THE CORE TAKES ONLY ITS OPPOSITE COLOR',\n`,
        leak: `    'TELEGRAPHS READ WALLS AND STORMS EARLY',\n`,
    },
    {
        label: 'ICE CLIMBER CO-OP',
        jsx: 'src/games/IceClimber/index.jsx',
        mf: 'src/games/IceClimber/attract.js',
        import: '../src/games/IceClimber/attract.js',
        slot: '<AttractMessage className="mb-5 text-sky-100/80" messages={MESSAGES} />',
        wrap: `    'EVERY TILE YOU PUNCH IS GONE FOREVER',\n`,
        leak: `    'TOUCH REVIVES · ALONE, NO SUMMIT',\n`,
    },
    {
        label: 'MYST',
        jsx: 'src/games/Myst/index.jsx',
        mf: 'src/games/Myst/attract.js',
        import: '../src/games/Myst/attract.js',
        slot: `<AttractMessage className="mb-8 text-amber-200/70 max-w-xl tracking-wide" messages={MESSAGES} />`,
        blinkFrom: `animate-pulse text-amber-300">{PRESS}</p>`,
        dimFrom: 'from-black/80',
        wrap: `    'No map. No hints. Take notes, as in 1993.',\n`,
        leak: `    'Four Ages hidden in plain sight',\n`,
    },
    {
        label: 'TEN-DEEP',
        jsx: 'src/games/TenDeep/index.jsx',
        mf: 'src/games/TenDeep/attract.js',
        import: '../src/games/TenDeep/attract.js',
        slot: '<AttractMessage className="text-indigo-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse text-white">{PRESS}</p>`,
        wrap: `    'TEN FLOORS · SUPPLIES ARE REAL',\n`,
        leak: `    'ARROWS WALK AND TURN · SPACE USES STAIRS',\n`,
    },
    {
        label: "BARD'S TALE",
        jsx: 'src/games/BardsTale/index.jsx',
        mf: 'src/games/BardsTale/attract.js',
        import: '../src/games/BardsTale/attract.js',
        slot: '<AttractMessage className="mb-6 text-violet-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse text-white">{PRESS}</p>`,
        dimFrom: 'bg-black/60',
        wrap: `    'PROVE EVERY FLOOR FOR THE TOWER KEY',\n`,
        leak: `    'SPELL AT RANGE · ADVANCE TO STEEL',\n`,
    },
    {
        label: 'BEEZEE',
        jsx: 'src/games/Beezee/index.jsx',
        mf: 'src/games/Beezee/attract.js',
        import: '../src/games/Beezee/attract.js',
        slot: '<AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse text-white">{PRESS}</p>`,
        // #4808: veil lifted 55 → 40 so the sunlit meadow reads through the
        // attract (bomb-defuse #4518 pattern); pin the pin so the file-first
        // anchor is the veil, not the HUD timer track (bg-black/45).
        // #10468 (#10427 item 5): the veil is a tinted vertical gradient now —
        // the flat black/40 turned the declared pastel sky into murky
        // grey-brown on the first paint.
        // #13123 (forge slot c): the pin re-grounds onto the veil #13125
        // shipped — the radial vignette (centre 0.32 → edge 0) that opens on
        // the meadow the attract advertises. The linear pin went stale with
        // that rework and turned attractcheck red on every branch cut since
        // (verified on a clean origin/main: 729/1, this check the only fail);
        // the pinned-gradient audit now accepts a radial pin under the same
        // tinted-stop grammar — a declared stop carrying real alpha (≥ 0.10;
        // the vignette's centre carries it), the unpinned path untouched.
        dimFrom: 'radial-gradient(ellipse 58% 42% at 50% 48%, rgba(8,12,22,0.32) 0%, rgba(8,12,22,0.18) 50%, rgba(8,12,22,0) 75%)',
        dimZero: 'radial-gradient(ellipse 58% 42% at 50% 48%, rgba(8,12,22,0) 0%, rgba(8,12,22,0) 50%, rgba(8,12,22,0) 75%)',
        wrap: `    'WIND DRIFTS YOUR HOVER',\n`,
        leak: `    'BANK AT THE HIVE BEFORE SUNSET',\n`,
    },
    {
        label: 'FIRE CREW',
        jsx: 'src/games/FireCrew/index.jsx',
        mf: 'src/games/FireCrew/attract.js',
        import: '../src/games/FireCrew/attract.js',
        slot: '<AttractMessage className="mb-6 text-orange-100/80" messages={MESSAGES} />',
        blinkFrom: `animate-pulse text-white">{PRESS}</p>`,
        dimFrom: 'bg-black/55',
        wrap: `    'BURNED FLOORS GIVE WAY',\n`,
        leak: `    'FIRE SPREADS WITH THE WIND',\n`,
    },
]

const WIDTHS = [320, 600]
const HEIGHTS = [426, 800]

let fails = 0
let passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

async function audit({ label, import: spec }) {
    const m = await import(spec)
    const { attractFrame, INFO_MSGS, HOLD, PRESS, DIM, estWidth } = m
    console.log(`attract (rule 6) — ${label}`)
    if (!attractFrame || !Array.isArray(INFO_MSGS) || !HOLD || typeof PRESS !== 'string' || !DIM || !estWidth) {
        ok(false, `${label}: exports the attract.js contract`)
        return
    }
    ok(true, `${label}: exports the attract.js contract`)
    ok(INFO_MSGS.length >= 2, `${label}: has more than one message to cycle`, `${INFO_MSGS.length}`)
    ok(INFO_MSGS.every((s) => s.length <= 28), `${label}: every message fits one short line`,
        INFO_MSGS.filter((s) => s.length > 28).join(' | '))
    ok(!INFO_MSGS.some((s) => /attract mode|scripts?\/|\.mjs|audit/i.test(s)),
        `${label}: no harness leak in a visible message`)

    const span = HOLD * INFO_MSGS.length + 5
    for (const w of WIDTHS) for (const h of HEIGHTS) {
        let stacked = 0
        let clipped = 0
        let offMsg = 0
        const seen = new Set()
        for (let t = 0; t < span; t++) {
            const lines = attractFrame(t, w, h)
            const info = lines.filter((l) => INFO_MSGS.includes(l.text))
            if (info.length !== 1) { if (info.length > 1) stacked++; else offMsg++ }
            info.forEach((l) => seen.add(l.text))
            for (const l of lines) if (estWidth(l) > w || l.y + l.size > h || l.y - l.size < 0) clipped++
        }
        ok(stacked === 0, `${label}: one informational message at a time (${w}x${h})`, `${stacked} stacked frames`)
        ok(offMsg === 0, `${label}: an informational message is always on screen (${w}x${h})`, `${offMsg} empty frames`)
        ok(clipped === 0, `${label}: no attract line clips the frame edge (${w}x${h})`, `${clipped} clipped lines`)
        ok(seen.size === INFO_MSGS.length, `${label}: the slot cycles every message (${w}x${h})`, `${seen.size}/${INFO_MSGS.length}`)
    }

    let on = 0
    let off = 0
    for (let t = 0; t < 48; t++) (attractFrame(t, 600, 480).some((l) => l.text === PRESS) ? on++ : off++)
    ok(on > 0 && off > 0, `${label}: the press prompt blinks`, `on ${on} off ${off}`)
    ok(parseFloat(DIM.match(/([\d.]+)\)/)?.[1]) >= 0.3, `${label}: the demo dims behind the text`, DIM)
}

// ------------------------------------------------------------------ mutants ----
// The shared anchors below appear verbatim in every title this slice swept; each
// mutant re-plants one rule-6 regression into a real attract.js and the child
// audit (no --mutate) must go red.
const MUTANTS = [
    ['stacks a second message',
        `        { text: msg, x: w / 2, y: h * 0.42,`,
        `        { text: msg, x: w / 2, y: h * 0.42,
        { text: 'EXTRA RULE LINE', x: w / 2, y: h * 0.46, size: 12, col: '#ffffff', glow: 0 },`],
    ['the message never cycles',
        `cycleAttract(tick, INFO_MSGS, HOLD)`,
        `INFO_MSGS[0]`],
    ['the press prompt never blinks',
        `!l.blink || Math.floor(tick / 24) % 2 === 0`,
        `true`],
    ['a line clips the frame edge',
        `size: fitSize(PRESS, w, 18),`,
        `size: 30,`],
    ['no dim behind the attract text',
        `0.55)'`,
        `0)'`],
]

const MUTATE_FILES = MODULES.filter((m) => /Defender|SpaceInvaders|Centipede|Gauntlet|DonkeyKong|Pitfall|MissileCommand|LunarLander|Tempest|OutRun|SmashTV|Asteroids/.test(m.file)).map((m) => m.file)

async function auditReact({ label, jsx: jsxPath, mf, import: spec, slot, wrap, leak, blinkFrom, dimFrom, dimZero, dimMin = 40, copy = 'MESSAGES', stack }) {
    const { MESSAGES, PRESS } = await import(spec)
    console.log(`attract (rule 6) — ${label}`)
    if (!Array.isArray(MESSAGES) || typeof PRESS !== 'string') {
        ok(false, `${label}: exports the React attract contract {PRESS, MESSAGES}`)
        return
    }
    ok(true, `${label}: exports the React attract contract {PRESS, MESSAGES}`)
    ok(MESSAGES.length >= 2, `${label}: has more than one message to cycle`, `${MESSAGES.length}`)
    ok(new Set(MESSAGES).size === MESSAGES.length, `${label}: no attract message repeats`)
    ok(MESSAGES.every((s) => s.length > 0 && s.length <= 44), `${label}: every message fits one line`,
        MESSAGES.filter((s) => s.length > 44).join(' | '))
    ok(!MESSAGES.some((s) => /attract mode|scripts?\/|\.mjs|audit|autopilot/i.test(s)),
        `${label}: no harness leak in a visible message`)
    ok(PRESS.length <= 24 && /ANY KEY/i.test(PRESS), `${label}: the press prompt is short and clear`, PRESS)

    const jsx = readFileSync(jsxPath, 'utf8')
    const attractAt = jsx.indexOf("{screen === 'attract'")
    const block = jsx.slice(attractAt, jsx.indexOf('{screen ===', attractAt + 1))
    ok(block.length > 0, `${label}: attract block found`)
    ok((block.match(/<AttractMessage/g) || []).length === 1, `${label}: exactly one cycling message slot`,
        `${(block.match(/<AttractMessage/g) || []).length}`)
    ok((block.match(/<p\b/g) || []).length === 1, `${label}: only the press prompt is a raw paragraph (no stacked rules)`,
        `${(block.match(/<p\b/g) || []).length}`)
    // #6055: the <p> census misses a stacked line that renders as a block
    // <span> — SimCityMin's watch hint rode over the cycle unnoticed. A title
    // that pins `stack` forbids that token anywhere inside its attract block.
    if (stack) ok(!block.includes(stack), `${label}: no stacked extra line over the cycle`, stack)
    ok(block.includes(`{${copy}}`) && block.includes(`messages={${copy}}`), `${label}: the attract reads copy from the shared module (${copy})`)
    ok(block.includes('{PRESS}'), `${label}: the press prompt comes from the shared module`)
    ok(block.includes('animate-pulse'), `${label}: the press prompt blinks`)
    // When a label pins its veil (dimFrom), audit the pin itself — a generic
    // first-scrim scan can be satisfied by an unrelated HUD badge while the
    // real attract veil goes bright (mutant survivor found on LodeRunnerLite,
    // whose VAULT badge sits in the block with /40 ahead of the veil).
    const scrimRe = /(?:bg|from)-black\/(\d+)/
    // #5289/#5292-era scrims are inline top-anchored gradients ("not a mud
    // wash") — accept a leading rgba(0,0,0,α) stop >= 0.40 as dimming too.
    const gradRe = /linear-gradient\([^)]*rgba\(0\s*,\s*0\s*,\s*0\s*,\s*(0?\.\d+)/
    const scrimHit = block.match(scrimRe)
    const gradHit = block.match(gradRe)
    // dimMin: a title may pin a veil lighter than the shared 40 floor only
    // when its copy does NOT ride over the demo (#5589: Excitebike's copy
    // anchors below the terrain band, so the veil is a vignette, not a
    // readability scrim). The floor still applies to every unpinned title.
    // A PINNED gradient is the title's own declaration of its veil, so the
    // audit asks only that the declared stops carry real alpha — tinted
    // rgba (Beezee #10468: rgba(8,12,22,…) over the pastel sky) counts;
    // the unpinned scan above stays pure-black >= 0.40.
    const dimOk = dimFrom
        ? block.includes(dimFrom) && (/(?:linear|radial)-gradient/.test(dimFrom) ? /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0\.(?:[1-9]\d|[4-9])/.test(dimFrom) : +dimFrom.split('/').pop() >= dimMin)
        : !!(scrimHit ? +scrimHit[1] >= 40 : gradHit && +gradHit[1] >= 0.4)
    ok(dimOk, `${label}: the demo dims behind the attract text`,
        dimFrom || (scrimHit || gradHit || ['no scrim'])[0].slice(0, 72))

    if (process.argv.includes('--mutate')) {
        const mutants = [
            ['the slot pins one message (never cycles)', jsxPath, `messages={${copy}}`, `messages={[${copy}[0]]}`],
            ['a second rules slot stacks over the demo', jsxPath, slot, `${slot}\n                    <AttractMessage className="text-white/70" messages={${copy}} />`],
            ['the demo stops dimming', jsxPath, dimFrom || 'bg-black/55',
                dimZero || (dimFrom || 'bg-black/55').replace(/\/\d+$/, '/0')],
            ['the press prompt stops blinking', jsxPath, blinkFrom || 'animate-pulse',
                (blinkFrom || 'animate-pulse').replace('animate-pulse', 'opacity-100')],
            ['a message wraps the pane again', mf, wrap, `    'EVERY RULE AT ONCE: ARROWS FLY, SPACE FIRES, THE FLAGSHIP DROPS A TRACTOR BEAM THAT CAPTURES YOUR FIGHTER',\n`],
            ['a harness leak lands in a visible line', mf, leak, `    'attractcheck.mjs audits this attract screen',\n`],
            // #6055: only titles that pin a stack token get this mutant — the
            // stacked line it forbids is the one to re-plant.
            ...(stack ? [['a stacked extra line rides over the cycle again', jsxPath,
                blinkFrom, `${blinkFrom}\n                        <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>`]] : []),
        ]
        let died = 0
        for (const [name, file, from, to] of mutants) {
            const orig = readFileSync(file, 'utf8')
            if (!orig.includes(from)) { ok(false, `${label} anchor: ${name}`, `missing: ${from}`); continue }
            plant(file, orig.replace(from, to))
            const res = spawnSync(process.execPath, ['scripts/attractcheck.mjs'], { encoding: 'utf8' })
            if (res.status !== 0) { died++; ok(true, `${label} mutant dies: ${name}`) }
            else { ok(false, `${label} mutant dies: ${name}`, 'child passed despite the bug') }
            pull(file)
        }
        ok(died === mutants.length, `${label}: all ${mutants.length} attract mutants die`, `${died}/${mutants.length}`)
    }
}

// ---- BeeZee #4410 — the attract opening pose reads the meadow -----------------
// First paint used to face the hive dome head-on: a brown blob over the footer
// watermark, the run-about meadow reduced to horizon specks (QA #4410).
// ESTABLISH (attract.js) yaws/pitch/lifts the attract camera off the hive
// axis; the shell gates it to attract and decays it over `settle` seconds, so
// it is an establishing shot, not a camera bias. Laws below: the pose values,
// the shell wiring, and the geometry — dome off-centre but on-screen with
// ≥3 unoccluded flower heads low-centre at k=1, dome re-centred at k=0.
// The projection mirrors index.jsx exactly (rotation.set, then rotateY, then
// rotateX; θ = PI + yaw, φ = -pitch) at the 16:9 audit viewport.
async function checkEstablish() {
    const { ESTABLISH } = await import('../src/games/Beezee/attract.js')
    const { newGame } = await import('../src/games/Beezee/sim.js')
    console.log('attract — BEEZEE opening pose (#4410)')
    const E = ESTABLISH || {}
    ok(E.yaw >= 0.4 && E.yaw <= 0.6, 'ESTABLISH yaws the view 23-34° off the hive axis', JSON.stringify(E))
    ok(E.pitch <= -0.08 && E.pitch >= -0.25, 'ESTABLISH tilts down onto the meadow', String(E.pitch))
    ok(E.lift >= 0.15 && E.lift <= 0.3, 'ESTABLISH lifts the camera a touch', String(E.lift))
    ok(E.settle >= 2 && E.settle <= 6, 'the pose settles within seconds (not a bias)', String(E.settle))

    const jsx = readFileSync('src/games/Beezee/index.jsx', 'utf8')
    ok(/import \{ PRESS, MESSAGES, ESTABLISH \} from '\.\/attract\.js'/.test(jsx), 'the shell imports ESTABLISH from attract.js')
    ok(/screenRef\.current === 'attract' \? Math\.max\(0, 1 - gs\.t \/ ESTABLISH\.settle\) : 0/.test(jsx),
        'the weight decays only while attract owns the screen (play target = 0)')
    ok(jsx.includes('ESTABLISH.yaw * estK') && jsx.includes('ESTABLISH.pitch * estK') && jsx.includes('ESTABLISH.lift * estK'),
        'all three axes ride the single decaying weight estK')
    // the projection below mirrors the dome art and the sim spawn — pin both.
    ok(jsx.includes('SphereGeometry(1.15 - i * 0.22') && jsx.includes('s.position.y = 0.3 + i * 0.72'),
        'hive tier art unchanged (coM ≈ (0, 1.15, 0), occluder sphere r 1.2 hold)')

    const gs = newGame(0) // CLOVER MEADOW — the attract garden
    const b = gs.bee
    ok(b.x === 0 && b.z === 5.5 && b.yaw === Math.PI, 'sim spawn unchanged (camera math mirrors it)', `${b.x},${b.y},${b.z}`)
    const TAN_V = Math.tan(38 * Math.PI / 180), ASP = 16 / 9
    const proj = (p, k) => {
        const th = Math.PI + b.yaw + E.yaw * k
        const ph = -b.pitch + E.pitch * k
        const v = [p[0] - b.x, p[1] - (b.y + 0.04 + E.lift * k), p[2] - b.z]
        const ca = Math.cos(-th), sa = Math.sin(-th)
        const X = v[0] * ca + v[2] * sa, Y = v[1], Z = -v[0] * sa + v[2] * ca
        const cb = Math.cos(-ph), sb = Math.sin(-ph)
        const uY = Y * cb + Z * sb
        const uZ = -Y * sb + Z * cb
        return uZ >= -0.05 ? null : { x: X / (-uZ * TAN_V * ASP), y: uY / (-uZ * TAN_V) }
    }
    const OC = [0, 0.35, 0] // front tier sphere (art-pinned above)
    const behindDome = (p) => {
        const d = [p[0] - b.x, p[1] - b.y - 0.04, p[2] - b.z]
        const f = [OC[0] - b.x, OC[1] - b.y - 0.04, OC[2] - b.z]
        const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]
        const t = (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]) / dd
        if (t <= 0 || t >= 1) return false
        return Math.hypot(f[0] - d[0] * t, f[1] - d[1] * t, f[2] - d[2] * t) < 1.2
    }
    const domeK = proj([0, 1.15, 0], 1)
    ok(domeK && Math.abs(domeK.x) >= 0.25 && Math.abs(domeK.x) <= 0.9,
        'opening frame: the hive reads off-centre but stays on-screen (goal visible)', domeK && domeK.x.toFixed(2))
    let bloom = 0
    for (const f of gs.world.flowers) {
        if (behindDome([f.x, f.stemH + 0.09, f.z])) continue
        const s = proj([f.x, f.stemH + 0.09, f.z], 1)
        if (s && s.x > -0.85 && s.x < 0.85 && s.y > -0.85 && s.y < 0.1) bloom++
    }
    ok(bloom >= 3, 'opening frame: ≥3 flower heads sit low-centre, unoccluded, rings toward the bee', `${bloom}`)
    const dome0 = proj([0, 1.15, 0], 0)
    ok(dome0 && Math.abs(dome0.x) <= 0.06 && Math.abs(dome0.y) <= 0.12,
        'settled view centres the dome again — the pose is an opening shot, not a bias', dome0 && `${dome0.x.toFixed(3)},${dome0.y.toFixed(3)}`)
}

async function run() {
    for (const mod of MODULES) await audit(mod)
    for (const t of REACT_TITLES) await auditReact(t)
    await checkEstablish()

    if (process.argv.includes('--mutate')) {
        console.log('mutants (each MUST die)')
        // Per-file anchor overrides: a title whose call site evolved keeps the
        // DISEASE but not the literal. Gauntlet's ticker takes the message list as
        // a parameter since #1641 (net lines), so the shared INFO_MSGS anchor
        // drifted — re-pinned 2026-11-06 in the #601 main-fix. `to` still pins
        // the first line, which kills the cycle for the same reason.
        const ANCHOR_OF = {
            'src/games/Gauntlet/attract.js': { 'cycleAttract(tick, INFO_MSGS, HOLD)': 'cycleAttract(tick, msgs, HOLD)' },

            // #6774 moved the marquee into the void band (0.42 → 0.50) after the
            // slice's shared anchor was cut — the disease (a stacked second
            // message) is the same, the literal moved. Re-pinned like Gauntlet's
            // ticker in #601; `to` still plants the extra line for the same reason.
            'src/games/SpaceInvaders/attract.js': { '        { text: msg, x: w / 2, y: h * 0.42,': '        { text: msg, x: w / 2, y: h * 0.50,' },
        }
        for (const file of MUTATE_FILES) {
            const label = file.split('/').slice(-2, -1)[0]
            let died = 0
            for (const [name, from0, to] of MUTANTS) {
                const from = (ANCHOR_OF[file] && ANCHOR_OF[file][from0]) || from0
                const orig = readFileSync(file, 'utf8')
                if (!orig.includes(from)) { ok(false, `${label} anchor: ${name}`, `missing: ${from}`); continue }
                plant(file, orig.replace(from, to))
                const res = spawnSync(process.execPath, ['scripts/attractcheck.mjs'], { encoding: 'utf8' })
                if (res.status !== 0) { died++; ok(true, `${label} mutant dies: ${name}`) }
                else { ok(false, `${label} mutant dies: ${name}`, 'child passed despite the bug') }
                pull(file)
            }
            ok(died === MUTANTS.length, `${label}: all ${MUTANTS.length} attract mutants die`, `${died}/${MUTANTS.length}`)
        }
    }

    if (process.argv.includes('--mutate')) {
        console.log('mutants (#4410 opening pose — each MUST die)')
        const mf = 'src/games/Beezee/attract.js'
        const bzi = 'src/games/Beezee/index.jsx'
        const bzMutants = [
            ['the opening pose is dead', mf, 'yaw: 0.45', 'yaw: 0'],
            ['the opening pose swings the wrong shoulder', mf, 'yaw: 0.45', 'yaw: -0.45'],
            ['the opening pose never settles', mf, 'settle: 4', 'settle: 4000'],
            ['the offset leaks past attract (no screen gate)', bzi,
                "screenRef.current === 'attract' ? Math.max(0, 1 - gs.t / ESTABLISH.settle) : 0",
                'Math.max(0, 1 - gs.t / ESTABLISH.settle)'],
        ]
        let bzDied = 0
        for (const [name, file, from, to] of bzMutants) {
            const orig = readFileSync(file, 'utf8')
            if (!orig.includes(from)) { ok(false, `#4410 anchor: ${name}`, `missing: ${from}`); continue }
            plant(file, orig.replace(from, to))
            const res = spawnSync(process.execPath, ['scripts/attractcheck.mjs'], { encoding: 'utf8' })
            if (res.status !== 0) { bzDied++; ok(true, `#4410 mutant dies: ${name}`) }
            else { ok(false, `#4410 mutant dies: ${name}`, 'child passed despite the bug') }
            pull(file)
        }
        ok(bzDied === bzMutants.length, `#4410: all ${bzMutants.length} opening-pose mutants die`, `${bzDied}/${bzMutants.length}`)
    }

    console.log(`\n${passes} passed, ${fails} failed`)
    process.exit(fails ? 1 : 0)
}

run()
