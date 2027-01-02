import { useReducer, useEffect, useCallback, useRef, useState } from 'react'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { audioController } from '../../utils/AudioController'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import AttractMessage from '../../components/AttractMessage'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import {
  COLORS,
  createInitialState, stepGame, buildGrid, watchStep,
  getItemName, playerAC, runScore, done, hash, isThrowable, qaSeatLevel, shackles,
} from './sim.js'

// ROGUE (1980, Eglit/Upl — the ur-dungeon). The whole game logic lives in
// sim.js (Node-provable, zero entropy of its own): every dice roll, dungeon
// layout, item dice, monster roll, the potion-colour and scroll-title ciphers
// draw from the seedRng(seed) stream. #1473 seed-param port: the seed is drawn
// at every human start honoring ?seed=N (pin), reported via __feedbackInfo with
// the turn count, so a filed run replays room-for-room, kestrel-for-kestrel.

// #9476 — ONE source of truth for the menu letters. The render lists a
// FILTERED subset of the pack (potions under `q`, scrolls under `r`, …) with
// letters a) b) c)… over the FILTERED positions; the keydown handler must
// dispatch the pack index of the item that letter SHOWS, never the raw letter
// index (a non-matching item earlier in the pack used to shift the hit and
// the press silently no-opped). Both sides go through menuEntries so they can
// never drift again.
const MENU_TYPE_FILTER = {
  drop: null, inventory: null,
  quaff: '!', read: '?', wield: ')', wear: '[', eat: ':',
  wear_ring: '=', // #9414
  throw: isThrowable, // #3491: a predicate, not one glyph — missiles live on `/` and `)`
}

// ART.md rule 6 / shell law: attract first. ONE line on screen at a time,
// cycling, in the cart's own message-line voice (the declared RETRO bar);
// the press prompt stays its own line, never stacked over the copy.
const ATTRACT_LINES = [
  'Welcome to the Dungeons of Doom!',
  'Find the stairs (%) and descend — the Amulet of Yendor waits on depth 20.',
  'Wield the sword, wear the armor, quaff the potion — or die never knowing.',
  'Eat when hungry, rest when hurt: the dark keeps no promises.',
]
const menuEntries = (inventory, phase) => {
  const filterType = MENU_TYPE_FILTER[phase]
  const entries = inventory.map((item, i) => ({ item, i }))
  if (typeof filterType === 'function') return entries.filter(({ item }) => filterType(item))
  if (filterType) return entries.filter(({ item }) => item.type === filterType)
  return entries
}

// #9500 — the letter/tap → reducer-action table for every menu that picks
// from a filtered pack list. The keydown arm and the render's TAP arm read
// the SAME table, so letter and tap can never disagree about what an entry
// does (#9476's law, extended to touch). wear_ring joins here (#9414's
// letter-maps-to-nth-ring branch folds into the generic one).
const MENU_SELECT_ACTION = {
  drop: 'DROP_ITEM', quaff: 'QUAFF_ITEM', read: 'READ_ITEM',
  wield: 'WIELD_ITEM', wear: 'WEAR_ITEM', eat: 'EAT_ITEM',
  throw: 'AIM_THROW', wear_ring: 'WEAR_RING',
}

// Roll the seed for the next world: the pin wins, else fresh entropy.
function freshSeed() {
  return seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
}

// #3592 — ?dlvl=N QA pin: seat at the mouth of level N (the amulet-hunt legs
// drive the real reducer from there; see sim.js qaSeatLevel).
function dlvlPin() {
  const v = parseInt(new URLSearchParams(window.location.search).get('dlvl') || '', 10)
  return Number.isFinite(v) && v >= 1 ? Math.min(v, 60) : 1
}

// #1502: the sim RECORDS audible moments in state.fx (the audibility gate in
// roguecheck asserts they fire); the view turns them into synth (Emberwood's
// #1512 pattern). Green-phosphor machine, so the palette is low square/saw
// blips — a dragon's death roars, the door creak is a thud.
const fxSound = (e) => {
  const ac = audioController
  try {
    switch (e.k) {
      case 'hit':       ac.playNoise(0.06, 0.10); ac.playTone(170, 0.05, 'square', 0.06); break
      case 'kill':      ac.playSweep(520, 110, 0.18, 'square', 0.07); break
      case 'hurt':      ac.playSweep(220, 90, 0.16, 'sawtooth', 0.09); break
      case 'die':
        if (e.killer === 'D') { ac.playSweep(150, 35, 0.6, 'sawtooth', 0.13); ac.playNoise(0.45, 0.09) }
        else ac.playSweep(300, 50, 0.5, 'sawtooth', 0.1)
        break
      // #3709 — the fanfare stretches with Δ: four notes for one rung, one
      // extra step of the same rising ladder per rung gained (a 4-rung jump
      // from #3697's dice now SOUNDS bigger); past five rungs the tempo
      // tightens so the whole run still fits one breath.
      case 'levelup': {
        const rungs = Math.max(1, e.n || 1)
        const ladder = [440, 550, 660, 880, 990, 1100, 1320, 1480, 1760]
        const notes = ladder.slice(0, Math.min(3 + rungs, ladder.length))
        const gap = rungs > 4 ? 0.055 : 0.08
        notes.forEach((f, i) => ac.playTone(f, 0.09, 'square', 0.05, i * gap))
        break
      }
      case 'win':       [660, 880, 1320].forEach((f, i) => ac.playTone(f, 0.12, 'square', 0.06, i * 0.09)); ac.playSweep(880, 1760, 0.3, 'sine', 0.04, 0.28); break
      case 'quaff':     ac.playSweep(320, 720, 0.18, 'sine', 0.06); break
      case 'shoot':     ac.playSweep(900, 220, 0.09, 'square', 0.05); break
      case 'zap':       ac.playSweep(1200, 140, 0.14, 'sawtooth', 0.07); ac.playNoise(0.04, 0.08); break
      case 'eat':       ac.playNoise(0.05, 0.05); ac.playTone(200, 0.07, 'triangle', 0.05); break
      case 'gold':      ac.playTone(988, 0.05, 'square', 0.05); ac.playTone(1319, 0.07, 'square', 0.05, 0.05); break
      case 'descend':   ac.playSweep(420, 110, 0.3, 'triangle', 0.06); break
      // #3601 — the deep floors ring lower and slower: the dungeon's
      // halfway-mark beat, not just a deeper copy of the same sweep.
      case 'deep-descend': ac.playSweep(180, 42, 0.85, 'sawtooth', 0.09); ac.playTone(64, 0.6, 'sine', 0.06, 0.15); break
      case 'door-open': ac.playNoise(0.05, 0.06); ac.playTone(260, 0.07, 'triangle', 0.05); break
      case 'door-found': ac.playTone(660, 0.06, 'triangle', 0.05); ac.playTone(990, 0.09, 'triangle', 0.05, 0.06); break
      // #3579 → #3588: the cabinet names the trap by ear — every kind gets
      // its own voice. The door keeps the metallic snap (the floor cracking),
      // and the trapdoor wail sinks deeper with every unpaid fall grudge.
      case 'trap':
        switch (e.kind) {
          // darts: three razor ticks, quick and high
          case 'darts': [1500, 1900, 2300].forEach((f, i) => ac.playTone(f, 0.02, 'square', 0.05, i * 0.035)); break
          // teleport: a shimmer that folds down under itself
          case 'teleport': ac.playSweep(980, 190, 0.18, 'sine', 0.05); ac.playSweep(1240, 240, 0.18, 'triangle', 0.035, null, 0.05); break
          // sleep: a slow low glide, the eyelids of the 1980 joke
          case 'sleep': ac.playSweep(210, 55, 0.5, 'triangle', 0.05); break
          // snare: a three-tooth ratchet tightening
          case 'snare': [300, 350, 410].forEach((f, i) => ac.playTone(f, 0.03, 'square', 0.05, i * 0.05)); break
          // strength: the wind let out of you
          case 'str': ac.playSweep(330, 110, 0.28, 'sawtooth', 0.05); break
          // confusion: a gas hiss wobbling off-pitch
          case 'confuse': ac.playNoise(0.22, 0.05); ac.playSweep(520, 360, 0.32, 'sine', 0.04); break
          // door: the snap under your foot
          default: ac.playNoise(0.05, 0.10); ac.playTone(150, 0.09, 'square', 0.07)
        }
        break
      case 'trapdoor': {
        const g = Math.min(Math.max(e.falls || 1, 1), 4)
        ac.playSweep(480 - (g - 1) * 110, Math.max(35, 55 - (g - 1) * 8), 0.35 + (g - 1) * 0.1, 'sawtooth', 0.08)
        break
      }
      // #3514: the break — a nervous rising chirp then a drop, unlike any other
      // cue in this kit (kill falls long, door-found rises steady in two notes).
      case 'flee': ac.playSweep(700, 980, 0.09, 'triangle', 0.05); ac.playTone(520, 0.07, 'triangle', 0.04, 0.09); break
      default: break
    }
  } catch { /* audio is best-effort — never break a turn over a tone */ }
}

// ============================================================
// VIEW (index.jsx keeps only presentation — buildGrid lives in sim.js so the
// harness can fingerprint the drawn grid against the logical state)
// ============================================================

// ── CRT phosphor dressing (visual only — no sim changes) ─────────────────────
// A CRT phosphor tube: scanline veil, radial vignette, subtle flicker, and a
// soft text-shadow glow with the glyph's own color. Class-scoped to .rogue-crt.
const CRT_CSS = `
.rogue-crt { position: relative; }
.rogue-crt div, .rogue-crt span, .rogue-crt pre { text-shadow: 0 0 5px currentColor; }
.rogue-crt-overlay {
  position: absolute; inset: 0; pointer-events: none; z-index: 40;
  background:
    /* #5925 — ambient phosphor haze: the tube interior reads as a tube, not a
       void. #13550 art pass re-dosed it DOWN (0.16→0.08, 0.07→0.035): at play
       scale the old dose put the unexplored void at the brightest large area
       on the screen — level with the PHOS_MEMORY tier — so sparse floor dots
       read as a dark stamp in milk and the ramp (#5925: void blackest, glyphs
       the light) inverted. Re-dosed (with the base radial's own core, see
       base below), the void sits under every glyph tier and the glass keeps
       its whisper of light. (No backticks in this comment: the block lives
       inside a JS template literal.) */
    radial-gradient(ellipse at 50% 42%, rgba(70,255,140,0.05) 0%, rgba(70,255,140,0.02) 45%, rgba(0,0,0,0) 78%),
    /* #: the scanline veil re-dosed to a 4px period — a dark line plus a lit
       phosphor line — so the glass texture reads at desktop 1x, not only at
       phone scale (the 3px dark-only veil vanished on a wide tube). */
    repeating-linear-gradient(0deg, rgba(0,0,0,0.26) 0px, rgba(0,0,0,0.26) 1px, rgba(125,255,174,0.028) 1px, rgba(125,255,174,0.028) 2px, transparent 2px, transparent 4px),
    radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.66) 100%);
  animation: rogueCrtFlicker 3.6s ease-in-out infinite;
}
@keyframes rogueCrtFlicker {
  0%,100% { opacity: 1 } 31% { opacity: 0.96 } 32% { opacity: 1 } 63% { opacity: 0.97 } 64% { opacity: 1 } 88% { opacity: 0.94 } 89% { opacity: 1 }
}
@media (pointer: coarse) { .rogue-crt div, .rogue-crt span, .rogue-crt pre { text-shadow: 0 0 3px currentColor } }
@media (prefers-reduced-motion: reduce) { .rogue-crt-overlay { animation: none } }
/* #3588: the spring flinch — the whole grid shudders twice when a mine
   fires, the cabinet's "you were wrong". Remounted per event via key. */
.rogue-map-jitter { animation: rogueSpringJitter 0.09s linear 2; }
@keyframes rogueSpringJitter {
  0%,100% { transform: translate(0,0) } 25% { transform: translate(-2px,1px) } 50% { transform: translate(2px,-1px) } 75% { transform: translate(-1px,-1px) }
}
@media (prefers-reduced-motion: reduce) { .rogue-map-jitter { animation: none } }
/* #3601 — the WIN card's golden bloom: one 0.5s radial flash under the text,
   a pure CSS animation (no sim state), respecting the reduced-motion bar. */
@keyframes rogueWinBloom {
  0% { opacity: 0; transform: scale(0.6) }
  35% { opacity: 1 }
  100% { opacity: 0; transform: scale(1.35) }
}
.rogue-win-bloom {
  position: absolute; inset: 0; pointer-events: none; z-index: 0;
  background: radial-gradient(ellipse at center, rgba(255,215,0,0.34) 0%, rgba(255,215,0,0.12) 42%, transparent 72%);
  animation: rogueWinBloom 0.5s ease-out 1 both;
}
@media (prefers-reduced-motion: reduce) { .rogue-win-bloom { animation: none; opacity: 0.22 } }
/* #5275 item 2 — material body: walls read as cut stone (a chisel shadow on
   the face the segment runs along + a faint masonry mass), floors carry a
   faint grain (two deterministic variants so the field is not one flat
   texture), doors a wood double-glow. Draw-side dressing only — the cell
   stays {char,color}; these classes only layer shadows/tints. */
.rogue-crt .m-wall-h {
  font-weight: 700;
  text-shadow: 0 0 5px currentColor, 0 0 9px currentColor, 0 1px 0 rgba(0,0,0,.5), 0 -1px 0 rgba(255,255,255,.08);
  background: rgba(60,226,115,.05);
  position: relative;
}
/* #11209 gap 2 — a horizontal wall is a course of stone, not a row of dashes.
   The dash glyph is a short mark centered in its cell, so a wall run drew as
   detached floating dashes while the vertical walls read continuous. The
   ::after lays a full-cell-width phosphor bar at the dash's height, fusing
   the run into one solid wall line — draw-side only: the glyph, its color
   and the cell contract are untouched. (No backticks in this comment: the
   block lives inside a JS template literal.) */
.rogue-crt .m-wall-h::after {
  content: ''; position: absolute; left: 0; right: 0;
  top: calc(50% - 0.15em); height: 2px; transform: translateY(-50%);
  background: currentColor; opacity: .9;
  box-shadow: 0 0 5px currentColor;
}
.rogue-crt .m-wall-v {
  font-weight: 700;
  text-shadow: 0 0 5px currentColor, 0 0 9px currentColor, 1px 0 0 rgba(0,0,0,.5), -1px 0 0 rgba(255,255,255,.08);
  background: rgba(60,226,115,.05);
}
.rogue-crt .m-floor { text-shadow: 0 0 6px currentColor }
.rogue-crt .m-floor-b { text-shadow: 0 0 6px currentColor, 0 1px 0 rgba(90,160,90,.18) }
/* #6374: the walked tunnel reads as ground mass — a faint green tint, never a
   neutral gray micro-glow on a one-hue tube. */
.rogue-crt .m-corridor { text-shadow: 0 0 4px currentColor, 0 0 1px rgba(42,156,85,.5); background: rgba(42,156,85,.045) }
.rogue-crt .m-door {
  text-shadow: 0 0 6px currentColor, 0 0 2px rgba(125,255,174,.45), 0 1px 0 rgba(0,0,0,.4);
  background: rgba(125,255,174,.07);
}
.rogue-crt .m-door-open { text-shadow: 0 0 4px currentColor, 0 0 1px rgba(125,255,174,.35) }
/* #5275 item 3 — idle motion: the stairs breathe (the dungeon's standing
   invitation) and the message caret blinks, re-armed on every turn (the view
   keys it off state.turn — a turn-bound cue, not a timer). */
.rogue-crt .m-stairs { animation: rogueStairPulse 2.6s ease-in-out infinite }
@keyframes rogueStairPulse { 0%,100% { opacity: 1 } 50% { opacity: .7 } }
.rogue-caret { animation: rogueCaretBlink 1.1s step-end infinite; margin-left: 1px }
@keyframes rogueCaretBlink { 0%,55% { opacity: 1 } 56%,100% { opacity: 0 } }
/* #: the hero's per-turn tick — the one moving thing gets a motion cue
   (a bright pop that settles back to rest). Turn-keyed, reduced-motion-guarded. */
.rogue-crt .rogue-hero-tick { animation: rogueHeroTick 0.24s cubic-bezier(.2,.9,.3,1) 1 both; will-change: transform, filter }
@keyframes rogueHeroTick {
  0% { transform: scale(1.5); filter: brightness(1.9) }
  45% { transform: scale(1.12); filter: brightness(1.3) }
  100% { transform: scale(1); filter: brightness(1) }
}
@media (prefers-reduced-motion: reduce) {
  .rogue-crt .m-stairs, .rogue-caret, .rogue-crt .rogue-hero-tick { animation: none }
}
`

// ── #5275 item 2 — material lookup (draw side only) ───────────────────────────
// The material is derived from the glyph the cell already carries, so the
// sim's {char,color} contract (roguecheck fingerprints buildGrid) is untouched.
// The floor variant hash is deterministic per cell — no RNG, no state.
function materialClass(ch, x, y) {
  if (ch === '-') return 'm-wall-h'
  if (ch === '|') return 'm-wall-v'
  if (ch === '.') return (x * 7 + y * 13) % 4 === 0 ? 'm-floor m-floor-b' : 'm-floor'
  if (ch === '#') return 'm-corridor'
  if (ch === '+') return 'm-door'
  if (ch === "'") return 'm-door-open'
  if (ch === '%') return 'm-stairs'
  return undefined
}

// ── #5925 — the phosphor ramp: the machine is ONE green tube, so every glyph is
// a luminance tier of a single hue — the 1980 terminal's own trick, structure
// reads by brightness and identity by glyph. Draw side only: the cell keeps its
// {char,color} (roguecheck fingerprints buildGrid); the view chooses the hue.
const PHOS_HERO = '#e6fff1'     // hero: phosphor overdrive, top of the ramp
const PHOS_BRIGHT = '#7dffae'   // doors, stairs, items, monsters
const PHOS_STRUCT = '#3ce273'   // walls — the blockers, brightest structure
const PHOS_CORRIDOR = '#2a9c55' // dug corridor: walkable ground, under the walls
const PHOS_FLOOR = '#2a8a4d'    // room floor, dim — two grain variants
const PHOS_FLOOR_B = '#217340'
const PHOS_MEMORY = '#12402a'   // explored ground: phosphor afterglow, deepest tier
// #11209: a whisper of haze over the void — a near-transparent tint of the
// memory hue laid across the screen area so the frame reads as a lit tube at
// play scale instead of a stamp in dead black. Uniform (no glyph, no position
// in it): fog readability holds — unseen glass, not absence — and the
// single-hue law (#5925) holds, the haze being the deepest tier's own rgb.
const PHOS_HAZE = '18, 64, 42'
function phosphorColor(ch, x, y, dim, blind) {
  if (ch === '@') return blind ? PHOS_FLOOR : PHOS_HERO    // blinded hero: the tube dims
  if (dim) return ch === '.' ? PHOS_MEMORY : PHOS_FLOOR_B // memory: ground sinks deepest
  if (ch === '-' || ch === '|') return PHOS_STRUCT
  // #6374: a '#' run is the dug corridor — walkable ground, not rock. At the wall
  // tier the solid glyph line out-shouted the blockers and buried the hero in it;
  // the ramp reads structure by brightness, so ground sits under structure.
  if (ch === '#') return PHOS_CORRIDOR
  if (ch === '.') return (x * 7 + y * 13) % 4 === 0 ? PHOS_FLOOR_B : PHOS_FLOOR
  return PHOS_BRIGHT
}

// ── Mobile d-pad ──────────────────────────────────────────────────────────────
function DPad({ onAction }) {
  const btn = (label, action, style = {}) => {
    const press = (e) => { e.preventDefault(); onAction(action) }
    return (
      <button onPointerDown={press}
              style={{
                background: '#111', border: '1px solid #333', color: '#888',
                fontFamily: 'monospace', fontSize: 18, borderRadius: 6,
                width: 52, height: 52, cursor: 'pointer', userSelect: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                WebkitTapHighlightColor: 'transparent', touchAction: 'none',
                ...style
              }}>
        {label}
      </button>
    )
  }

  const ab = (label, action, color = '#446') => {
    const press = (e) => { e.preventDefault(); onAction(action) }
    return (
      <button onPointerDown={press}
              style={{
                background: '#0a0a14', border: `1px solid ${color}`, color: color,
                fontFamily: 'monospace', fontSize: 12, borderRadius: 6,
                padding: '4px 8px', cursor: 'pointer', userSelect: 'none',
                WebkitTapHighlightColor: 'transparent', touchAction: 'none',
              }}>
        {label}
      </button>
    )
  }

  return (
    <div style={{ flexShrink: 0, background: '#0a0a0a', borderTop: '1px solid #222', padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Action buttons — row 1: items */}
      <div style={{ display: 'flex', gap: 5, justifyContent: 'center', flexWrap: 'wrap' }}>
        {ab('i inv',   { type: 'SHOW_INVENTORY' }, '#446')}
        {ab(', pick',  { type: 'PICKUP' },          '#464')}
        {ab('q drink', { type: 'SHOW_QUAFF' },      '#446')}
        {ab('r read',  { type: 'SHOW_READ' },       '#446')}
        {ab('e eat',   { type: 'SHOW_EAT' },        '#464')}
        {ab('d drop',  { type: 'SHOW_DROP' },       '#644')}
      </div>
      {/* Action buttons — row 2: equip / movement */}
      <div style={{ display: 'flex', gap: 5, justifyContent: 'center', flexWrap: 'wrap' }}>
        {ab('w wield',  { type: 'SHOW_WIELD' },  '#446')}
        {ab('W wear',   { type: 'SHOW_WEAR' },   '#446')}
        {ab('P ring',   { type: 'SHOW_WEAR_RING' },   '#446')}
        {ab('f fire',   { type: 'SHOW_THROW' },  '#464')}
        {ab('T takeoff',{ type: 'TAKE_OFF' },    '#446')}
        {ab('R ringoff',{ type: 'SHOW_TAKE_OFF_RING' }, '#446')}
        {ab('s srch',   { type: 'SEARCH' },      '#664')}
        {ab('. rest',   { type: 'MOVE', dx:0, dy:0 }, '#444')}
        {ab('> down',   { type: 'DESCEND' },     '#644')}
        {ab('? help',   { type: 'SHOW_HELP' },   '#444')}
      </div>
      {/* D-pad */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 52px)', gridTemplateRows: 'repeat(3, 52px)', gap: 3 }}>
          {btn('↖', { type: 'MOVE', dx:-1, dy:-1 })}
          {btn('↑', { type: 'MOVE', dx: 0, dy:-1 }, { color: '#aaa' })}
          {btn('↗', { type: 'MOVE', dx: 1, dy:-1 })}
          {btn('←', { type: 'MOVE', dx:-1, dy: 0 }, { color: '#aaa' })}
          {btn('·', { type: 'SEARCH' },              { color: '#555' })}
          {btn('→', { type: 'MOVE', dx: 1, dy: 0 }, { color: '#aaa' })}
          {btn('↙', { type: 'MOVE', dx:-1, dy: 1 })}
          {btn('↓', { type: 'MOVE', dx: 0, dy: 1 }, { color: '#aaa' })}
          {btn('↘', { type: 'MOVE', dx: 1, dy: 1 })}
        </div>
      </div>
    </div>
  )
}

// #3514: the flee-moment flash lives in the view layer's reducer — the fx the
// sim just recorded get stamped onto the next state with the turn they belong
// to, so the glyph tint ages out exactly when turn advances (no timer, no
// setState-in-effect; the sim and its replay hash stay untouched).
function stepWithFlash(state, action) {
  const next = stepGame(state, action)
  const prevLen = state.fx.length
  if (next.fx.length > prevLen) {
    const fresh = next.fx.slice(prevLen)
    const broke = fresh.filter(e => e.k === 'flee').map(e => e.id)
    // #3588: the spring moment — cells where a mine just fired, stamped the
    // same turn-age way the flee tint is (view-only; the sim hash untouched).
    const mines = fresh.filter(e => e.k === 'trap' && Number.isFinite(e.x)).map(e => `${e.x},${e.y}`)
    if (broke.length) return { ...next, fleeFlashIds: broke, fleeFlashTurn: next.turn }
    if (mines.length) return { ...next, trapFlashCells: mines, trapFlashTurn: next.turn }
  }
  return next
}

export default function RogueGame() {
  const [state, dispatch] = useReducer(stepWithFlash, null, () => {
    const s0 = createInitialState(freshSeed())
    const pin = dlvlPin()
    return pin > 1 ? qaSeatLevel(s0, pin) : s0
  })
  const containerRef = useRef(null)
  const [isMobile, setIsMobile] = useState(false)
  const [mapScale, setMapScale] = useState(1)
  // #12596 scout: the phone map was 80 columns squeezed into ~4.9px each —
  // unreadable. The grid now keeps a legible character cell and the view
  // carries a hero-centred camera over the overflow (view layer only; the
  // sim, its grid contract and every hash are untouched). `stage` is the
  // map box as laid out, measured after each scale change.
  const [stage, setStage] = useState({ w: 0, h: 0 })
  // ART.md rule 6 / shell law: attract first. The sim is already seated
  // (turn 0, ?seed / ?dlvl pins honored at create) and a turn-based dungeon
  // cannot move itself — the attract screen only masks it until the first
  // key or tap, so starting never re-dispatches NEW_GAME and never loses a
  // pin. The ref mirrors the state for the keydown closure (effect deps are
  // [state, releaseWatch], so a state-only read would go stale).
  const [attract, setAttract] = useState(true)
  const attractRef = useRef(true)
  const leaveAttract = () => { attractRef.current = false; setAttract(false) }
  const mapRef = useRef(null)
  const touchStartRef = useRef(null)

  // latest state for the feedback report (mounted once, read per report)
  const stateRef = useRef(state)
  useEffect(() => { stateRef.current = state })

  // #1637 batch 23 WATCH: Y hands the dungeon to sim.js's own BFS crawler.
  // A turn-based seat runs on its own clock, not the frame clock: one reducer
  // action per SEAT_MS, so the route keeps pace while the browser is idle.
  const [watching, setWatching] = useState(false)
  const watchingRef = useRef(false)
  const releaseWatch = useCallback((silent) => {
    if (!watchingRef.current) return
    watchingRef.current = false
    setWatching(false)
    if (!silent) playWatchStop()
  }, [])

  useEffect(() => {
    if (!watching) return undefined
    const SEAT_MS = 140
    const id = setInterval(() => {
      const s = stateRef.current
      if (done(s)) { releaseWatch(true); return }   // the dungeon keeps the run; the guide releases
      const act = watchStep(s)
      if (!act) { releaseWatch(false); return }      // no route from here — hand back honestly
      dispatch(act)                                   // the state effect carries stateRef onward
    }, SEAT_MS)
    return () => clearInterval(id)
  }, [watching, releaseWatch])

  // #1502: drain the sim's fx log into audio. The log grows through the run
  // and resets to [] on NEW_GAME — the length compare handles both.
  const fxSeenRef = useRef(0)
  useEffect(() => {
    const n = state.fx.length
    let seen = fxSeenRef.current
    if (seen > n) seen = 0
    if (seen < n) {
      state.fx.slice(seen, n).forEach(fxSound)
      fxSeenRef.current = n
    }
  }, [state])

  useEffect(() => {
    // #12596: the map box as laid out — the camera pans over whatever the
    // grid exceeds. Measured post-paint (double rAF) so the rect is the
    // committed layout, never the pre-update one.
    const measure = () => {
      const r = mapRef.current?.getBoundingClientRect()
      if (r) setStage((p) => (Math.abs(p.w - r.width) < 2 && Math.abs(p.h - r.height) < 2 ? p : { w: r.width, h: r.height }))
    }
    const later = () => requestAnimationFrame(() => requestAnimationFrame(measure))
    const check = () => {
      later()
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      // Scale the map to the viewport: the grid is 80 chars × 9.6px = 768px wide
      // and 22 rows × 19px = 418px tall. Mobile keeps its width-only fit; desktop
      // fills the area between the message line and the status bar, capped so the
      // grid never balloons past a readable terminal.
      if (mobile) {
        // Legibility floor: 80 columns at <0.85 scale is a smudge, not a
        // dungeon (#12596). Over-wide grids pan with the camera instead.
        setMapScale(Math.min(1, Math.max(0.85, window.innerWidth / 768)))
        return
      }
      // #5272: the rails are fixed overlays — the stage is the window minus
      // two --rail-w boards, and the desktop grid also carries 1px of letter
      // spacing per column (+80px across 80 columns). Fit the box a player
      // actually sees, so no column or text line slides under the cabinet.
      const railW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rail-w')) || 0
      const stageW = window.innerWidth - 2 * railW
      const availH = window.innerHeight - 84 // message line + status bar + breathing room
      const fit = Math.min((stageW - 80) / 768, availH / 418)
      setMapScale(Math.max(0.5, Math.min(fit, 1.6)))
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // #12596: the map mounts when attract unmasks and re-flows when the scale
  // or form factor changes — remeasure the box after each (post-paint).
  useEffect(() => {
    const measure = () => {
      const r = mapRef.current?.getBoundingClientRect()
      if (r) setStage((p) => (Math.abs(p.w - r.width) < 2 && Math.abs(p.h - r.height) < 2 ? p : { w: r.width, h: r.height }))
    }
    requestAnimationFrame(() => requestAnimationFrame(measure))
  }, [attract, mapScale, isMobile])

  useEffect(() => {
    containerRef.current?.focus()
  }, [])

  // production report carries the seed + turn count (#1473)
  useEffect(() => {
    exposeFeedbackState(() => ({
      tick: stateRef.current.turn,
      score: runScore(stateRef.current),
      done: done(stateRef.current),
      seed: stateRef.current.seed,
      dungeon: stateRef.current.dungeonLevel,
      hp: stateRef.current.player.hp,
    }))

    mountDbg({
      title: 'ROGUE',
      getState: () => {
        const s = stateRef.current
        return [
          `dlvl ${s.dungeonLevel}  hp ${s.player.hp}/${s.player.maxHp}  gold ${s.player.gold}  xl ${s.player.level}  hunger ${s.player.hunger}`,
          `pos ${s.player.x},${s.player.y}  monsters ${s.monsters.length}  items ${s.items.length}  inv ${s.player.inventory.length}`,
          `seed ${s.seed}  turn ${s.turn}  hash ${hash(s)}`,
        ]
      },
      actions: [
        // Real reducer actions only — the panel cheats through the same door
        // the keyboard does, so what DebugKit proves is the shipped path.
        { label: 'Rest x10', run: () => { for (let i = 0; i < 10; i++) dispatch({ type: 'MOVE', dx: 0, dy: 0 }) } },
        { label: 'Descend (>)', run: () => dispatch({ type: 'DESCEND' }) },
        { label: 'Force game over (Q)', run: () => dispatch({ type: 'QUIT' }) },
      ],
    })

    // #1637 WATCH probes (DEV-only): seat state, the shared blip log, and a
    // prover-only view — `turn` only moves when the sim takes a turn, which an
    // idle watcher never does.
    if (import.meta.env.DEV) {
      window.__rogueTest = {
        watching: () => watchingRef.current,
        watchSfx: watchSfxLog,
        probe: () => {
          const s = stateRef.current
          return {
            turn: s.turn, dlvl: s.dungeonLevel, gold: s.player.gold, score: runScore(s),
            x: s.player.x, y: s.player.y, hp: s.player.hp, phase: s.phase,
            monsters: s.monsters.length, done: done(s),
            // #3491 ranged drive legs: the pack (type/missile/qty/charges) and
            // the last message lines, so the browser proof sees what the sim saw.
            inv: s.player.inventory.map((i) => ({ t: i.type, m: !!i.missile, q: i.qty || 0, ch: i.charges || 0 })),
            floor: s.items.filter((i) => i.missile).map((i) => ({ q: i.qty, x: i.x, y: i.y })),
            // #3509 mobility drive leg: per-monster state, so the browser
            // proof watches real energy accrual and real flees.
            mob: s.monsters.map((mm) => ({ x: mm.x, y: mm.y, l: mm.letter, hp: mm.hp,
              en: mm.energy || 0, fl: !!mm.fleeing, ch: !!mm.chasing })),
            // #3579 trap leg: what the hero knows (sprung traps), the hidden
            // count, and the body's shackles — sleep/snare/fall grudge.
            traps: s.traps.map((tt) => ({ x: tt.x, y: tt.y, seen: tt.seen, armed: tt.armed })),
            falls: s.falls || 0, held: s.player.held || 0, sleeping: s.player.sleeping || 0,
            // #3592 amulet legs: the goal's seat on this level, and the truth
            // the browser proof reads at the terminal.
            won: !!s.won,
            am: (() => { const a = s.items.find(i => i.amulet); return a ? { x: a.x, y: a.y } : null })(),
            msgs: s.messages.slice(-4),
          }
        },
        hash: () => hash(stateRef.current),
      }
    }

    return () => {
      unexposeFeedbackState()
      unmountDbg()
      if (import.meta.env.DEV && window.__rogueTest) delete window.__rogueTest
    }
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handleKey = (e) => {
      const { phase } = state

      // Prevent page scrolling for game keys
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) {
        e.preventDefault()
      }

      // ART.md rule 6 / shell law: attract first — the first key un-masks the
      // seated dungeon (nothing has moved; see the attract state above).
      if (attractRef.current) { leaveAttract(); return }

      // #1637 batch 23 WATCH: Y seats the game's OWN BFS crawler (the route
      // roguecheck descends 20/20 seeds with) at any live position — it plans
      // from the state it is handed, never a bench script. Y again hands back;
      // any ordinary key/tap takes over first. Lowercase `y` is the 1980 NW
      // key — the shared Y contract wins, numpad 7 keeps the compass whole.
      if (isWatchKey(e)) {
        e.preventDefault()
        if (watchingRef.current) releaseWatch(false)
        else if (phase === 'playing' && !done(state)) { watchingRef.current = true; setWatching(true); playWatchStart() }
        return
      }
      if (watchingRef.current && isTakeoverKey(e)) releaseWatch(false)

      if (phase === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') {
          // every human start rolls a fresh world — the pin wins when set
          dispatch({ type: 'NEW_GAME', seed: freshSeed() })
        }
        return
      }

      if (phase === 'inventory') {
        if (e.key === 'Escape' || e.key === 'i' || e.key === ' ') dispatch({ type: 'CLOSE_MENU' })
        return
      }

      if (phase === 'help') {
        if (e.key === 'Escape' || e.key === '?' || e.key === ' ') dispatch({ type: 'CLOSE_MENU' })
        return
      }

      // #3491 aim prompt: the next direction key fires the chosen missile.
      if (phase === 'aim') {
        if (e.key === 'Escape' || e.key === ' ' || e.key === '.') { dispatch({ type: 'CLOSE_MENU' }); return }
        const dirBy = {
          ArrowUp: [0, -1], k: [0, -1], 8: [0, -1],
          ArrowDown: [0, 1], j: [0, 1], 2: [0, 1],
          ArrowLeft: [-1, 0], h: [-1, 0], 4: [-1, 0],
          ArrowRight: [1, 0], l: [1, 0], 6: [1, 0],
          y: [-1, -1], 7: [-1, -1], u: [1, -1], 9: [1, -1],
          b: [-1, 1], 1: [-1, 1], n: [1, 1], 3: [1, 1],
        }
        const dir = dirBy[e.key]
        if (dir) dispatch({ type: 'THROW', index: state.aimIndex ?? -1, dx: dir[0], dy: dir[1] })
        return
      }

      // Ring menus (#9414) + every select menu (#9500): the letter maps to
      // the nth entry of the SAME filtered list the render draws (menuEntries,
      // #9476), and dispatches that entry's pack index. wear_ring folds into
      // the generic arm via MENU_SELECT_ACTION — its letter-maps-to-nth-RING
      // law is just the filter at work (MENU_TYPE_FILTER.wear_ring = '=').
      if (MENU_SELECT_ACTION[phase]) {
        if (e.key === 'Escape') { dispatch({ type: 'CLOSE_MENU' }); return }
        const shown = menuEntries(state.player.inventory, phase)
        const idx = e.key.charCodeAt(0) - 97 // 'a' = 97
        if (idx >= 0 && idx < shown.length) dispatch({ type: MENU_SELECT_ACTION[phase], index: shown[idx].i })
        return
      }
      if (phase === 'wear_hand' || phase === 'takeoff_ring') {
        const k = e.key.toLowerCase()
        if (k === 'l' || k === 'r') {
          dispatch(phase === 'wear_hand'
            ? { type: 'WEAR_HAND', hand: k === 'l' ? 'left' : 'right' }
            : { type: 'TAKE_OFF_RING', hand: k === 'l' ? 'left' : 'right' })
        } else if (e.key === 'Escape') {
          dispatch({ type: 'CLOSE_MENU' })
        }
        return
      }

      // Playing
      switch (e.key) {
        case 'ArrowUp':    case 'k': case '8': dispatch({ type: 'MOVE', dx: 0,  dy: -1 }); break
        case 'ArrowDown':  case 'j': case '2': dispatch({ type: 'MOVE', dx: 0,  dy:  1 }); break
        case 'ArrowLeft':  case 'h': case '4': dispatch({ type: 'MOVE', dx: -1, dy:  0 }); break
        case 'ArrowRight': case 'l': case '6': dispatch({ type: 'MOVE', dx:  1, dy:  0 }); break
        case 'y': case '7': dispatch({ type: 'MOVE', dx: -1, dy: -1 }); break
        case 'u': case '9': dispatch({ type: 'MOVE', dx:  1, dy: -1 }); break
        case 'b': case '1': dispatch({ type: 'MOVE', dx: -1, dy:  1 }); break
        case 'n': case '3': dispatch({ type: 'MOVE', dx:  1, dy:  1 }); break
        case ',': case 't': dispatch({ type: 'PICKUP' }); break
        case 'i': dispatch({ type: 'SHOW_INVENTORY' }); break
        case 'd': dispatch({ type: 'SHOW_DROP' }); break
        case 'q': dispatch({ type: 'SHOW_QUAFF' }); break
        case 'r': dispatch({ type: 'SHOW_READ' }); break
        case 'w': dispatch({ type: 'SHOW_WIELD' }); break
        case 'W': dispatch({ type: 'SHOW_WEAR' }); break
        case 'T': dispatch({ type: 'TAKE_OFF' }); break
        // #9414 — the cart's P/R (command.c:166-167). Uppercase only: the
        // lowercase r is the 1980 read key, and no ring key clashes with it.
        case 'P': dispatch({ type: 'SHOW_WEAR_RING' }); break
        case 'R': dispatch({ type: 'SHOW_TAKE_OFF_RING' }); break
        case 'f': dispatch({ type: 'SHOW_THROW' }); break
        case '>': dispatch({ type: 'DESCEND' }); break
        case 'e': dispatch({ type: 'SHOW_EAT' }); break
        case 's': dispatch({ type: 'SEARCH' }); break
        case '?': dispatch({ type: 'SHOW_HELP' }); break
        case 'Q': dispatch({ type: 'QUIT' }); break
        default: break
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [state, releaseWatch])

  // Swipe to move on mobile
  const handleTouchStart = useCallback((e) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }, [])

  const handleTouchEnd = useCallback((e) => {
    if (!touchStartRef.current) return
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y
    touchStartRef.current = null
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return // too small
    const adx = Math.abs(dx), ady = Math.abs(dy)
    const mx = adx > ady * 2 ? (dx > 0 ? 1 : -1) : (adx > ady * 0.5 ? (dx > 0 ? 1 : -1) : 0)
    const my = ady > adx * 2 ? (dy > 0 ? 1 : -1) : (ady > adx * 0.5 ? (dy > 0 ? 1 : -1) : 0)
    if (mx !== 0 || my !== 0) { releaseWatch(false); dispatch({ type: 'MOVE', dx: mx, dy: my }) } // #1637: a swipe takes over
  }, [releaseWatch])

  const handleMobileAction = useCallback((action) => {
    releaseWatch(false) // #1637: the pad takes over before it acts
    // #9475: the aim prompt is the one menu that lives on the play screen —
    // the pad stays mounted, so make it mobile-native there: the direction
    // keys fire the missile (desktop's arrows), the centre · cancels
    // (desktop's `.`), mirroring the keydown arm at the aim branch.
    if (state.phase === 'aim') {
      if (action.type === 'MOVE') {
        dispatch({ type: 'THROW', index: state.aimIndex ?? -1, dx: action.dx, dy: action.dy })
        return
      }
      if (action.type === 'SEARCH') { dispatch({ type: 'CLOSE_MENU' }); return }
    }
    dispatch(action)
  }, [releaseWatch, state])

  const { player, phase, messages, dungeonLevel, finalScore, killer, won } = state
  // #1637: the dungeon only drives while phase is playing — every menu/help/
  // death screen already returned above, so this also mirrors the pill's door.
  const paused = phase !== 'playing'

  const base = {
    // #6844: the tube's interior — a deep green-black radial, not a dead
    // void (one hue, the phosphor family the #5925 pass first dosed).
    // #13550 art pass: re-dosed darker (#07190d→#040d07 core). The old core
    // was itself a green tint, so with the vignette's clear middle the void
    // sat at ~rgb(15,55,31) — level with the floor mass — and the dungeon
    // read as a stamp in milk. At the new dose the void centre is ~rgb(9,34,19):
    // under every glyph tier (#5925's ramp: void blackest, glyphs the light),
    // still one hue, still lit glass rather than dead black (#11209).
    background: 'radial-gradient(ellipse at 50% 42%, #040d07 0%, #020704 58%, #010302 100%)',
    color: '#aaa',
    fontFamily: '"Courier New", Courier, monospace',
    fontSize: '15px',
    lineHeight: '19px',
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    userSelect: 'none',
    outline: 'none',
    boxSizing: 'border-box',
    // #1833: the fixed ARCADE/PAUSE chrome sat right on the message line —
    // give every screen a band clear of it (buttons top out ~40px + safe area).
    paddingTop: 'calc(4.75rem + var(--sat, 0px))',
  }

  // #9475 — the phone soft-lock: every menu screen is an early return, so the
  // d-pad unmounts with it and the only cancel was Escape (a phone has none).
  // A tap anywhere on a menu now cancels it — the same action as Escape.
  const closeMenu = () => dispatch({ type: 'CLOSE_MENU' })

  // ── ATTRACT ────────────────────────────────────────────────
  // ART.md rule 6: the attract shows the game off, not a static title — a
  // dim sample of the glyph grammar (the game's own look) under one cycling
  // line in the cart's message voice, the press prompt on its own line. No
  // HUD is drawn here, so no text can stack over one (the rule-6 law).
  if (attract) {
    return (
      <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
           onPointerDown={leaveAttract}>
        <div style={{ flex: 1, position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', padding: '0 16px', textAlign: 'center' }}>
          <div style={{ color: PHOS_HERO, fontSize: '34px', letterSpacing: '10px', textShadow: '0 0 18px rgba(125,255,174,0.45)' }}>ROGUE</div>
          <pre aria-hidden="true" style={{
            margin: 0, color: PHOS_FLOOR, fontFamily: '"Courier New", Courier, monospace',
            fontSize: '14px', lineHeight: '18px', letterSpacing: '1px',
            textShadow: '0 0 8px rgba(60,226,115,0.25)',
          }}>
{[
  [['-------+----', PHOS_STRUCT]],
  [['|..', PHOS_FLOOR], ['@', PHOS_HERO], ['....', PHOS_FLOOR], ['!', PHOS_BRIGHT], ['..|', PHOS_FLOOR]],
  [['|....', PHOS_FLOOR], ['B', PHOS_BRIGHT], ['..', PHOS_FLOOR], ['[', PHOS_BRIGHT], ['..|', PHOS_FLOOR]],
  [['-------%----', PHOS_STRUCT]],
].map((row, ri) => (
  <div key={ri}>{row.map(([t, c], ci) => (
    <span key={ci} style={{ color: c }}>{t}</span>
  ))}</div>
))}
          </pre>
          <AttractMessage messages={ATTRACT_LINES} style={{
            color: PHOS_BRIGHT, fontFamily: '"Courier New", Courier, monospace',
            fontSize: '13px', lineHeight: '18px', margin: 0,
          }} />
          <div style={{ color: PHOS_STRUCT, fontSize: '12px', letterSpacing: '2px' }}>
            PRESS ANY KEY — OR TAP — TO BEGIN THE DESCENT
          </div>
        </div>
        <div className="rogue-crt-overlay" aria-hidden="true" />
        <style>{CRT_CSS}</style>
      </div>
    )
  }

  // ── GAME OVER ──────────────────────────────────────────────
  if (phase === 'gameover') {
    return (
      <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
           onPointerDown={() => dispatch({ type: 'NEW_GAME', seed: freshSeed() })}>
        {won && <div className="rogue-win-bloom" aria-hidden="true" />}
        <div style={{ flex: 1, position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
          {won ? (
            <>
              {/* #3592 — the cart's other terminal: the Amulet, recovered. */}
              <div style={{ color: '#ffd700', fontSize: '30px', letterSpacing: '4px' }}>✦  YOU WIN  ✦</div>
              <div style={{ color: '#ffee88', fontSize: '20px', letterSpacing: '1px' }}>
                You have found the Amulet of Yendor!!
              </div>
              <div style={{ color: '#aaa', marginTop: '8px' }}>The Amulet leaves the Dungeons of Doom… with you.</div>
            </>
          ) : (
            <>
              <div style={{ color: '#ff4444', fontSize: '30px', letterSpacing: '4px' }}>✝  GAME OVER  ✝</div>
              <div style={{ color: '#ff6644', fontSize: '20px', letterSpacing: '1px' }}>
                {killer === 'starvation' ? 'Starved to death' : killer ? `Killed by a ${killer}` : ''}
              </div>
              <div style={{ color: '#aaa', marginTop: '8px' }}>Slain in the Dungeons of Doom!</div>
            </>
          )}
          <div style={{ marginTop: '16px', color: '#ccc' }}>
            <div>Dungeon Level: <span style={{ color: '#ffff55' }}>{dungeonLevel}</span></div>
            <div>Gold: <span style={{ color: '#ffff00' }}>{player.gold}</span></div>
            <div>Experience Level: <span style={{ color: '#88ff88' }}>{player.level}</span></div>
          </div>
          <div style={{ color: '#ffffff', fontSize: '22px', marginTop: '12px' }}>
            Final Score: {finalScore}
          </div>
          <div style={{ color: '#555', marginTop: '20px', fontSize: '13px' }}>Press ENTER or SPACE — or tap — to try again</div>
        </div>
      <div className="rogue-crt-overlay" aria-hidden="true" />
      <style>{CRT_CSS}</style>
      </div>
    )
  }

  // ── INVENTORY / MENU SCREENS ───────────────────────────────
  const menuPhaseTitle = {
    inventory: 'Inventory',
    drop:   'Drop which item? (letter or tap, ESC to cancel)',
    quaff:  'Quaff which potion?',
    read:   'Read which scroll?',
    wield:  'Wield which weapon?',
    wear:   'Wear which armor?',
    eat:    'Eat which food?',
    throw:  'Fire which missile? (arrows or a staff)',
    wear_ring:    'Put on which ring? (letter or tap, ESC to cancel)',
    takeoff_ring: 'Take off which ring? (L/R or tap, ESC to cancel)',
  }

  // #9476 — the filter table lives at module scope (MENU_TYPE_FILTER) so the
  // keydown dispatcher and this render can never drift apart.
  // #9414 — the ring hand menus. wear_hand asks L/R for the ring chosen in
  // wear_ring; takeoff_ring lists the WORN rings (they left the pack when
  // worn, so the inventory filter below would show nothing).
  if (phase === 'wear_hand') {
    return (
      <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
           onPointerDown={closeMenu}>
        <div style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>
          <div style={{ color: '#ffff55', fontSize: '16px', marginBottom: '12px', borderBottom: '1px solid #333', paddingBottom: '6px' }}>
            Left hand or right hand?
          </div>
          {/* #9500 — the phone arm of the hand choice: the L/R keys have no
              touch twin today, so the buttons carry the same dispatch. */}
          <div style={{ display: 'flex', gap: '10px', margin: '14px 0' }}>
            {[['L', 'left'], ['R', 'right']].map(([label, hand]) => (
              <button key={hand}
                      onPointerDown={(e) => { e.stopPropagation(); dispatch({ type: 'WEAR_HAND', hand }) }}
                      style={{
                        background: '#0a0a14', border: '1px solid #446', color: '#446',
                        fontFamily: 'monospace', fontSize: 16, padding: '10px 26px',
                        cursor: 'pointer', userSelect: 'none', borderRadius: 6,
                        touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
                      }}>
                {label}
              </button>
            ))}
          </div>
          <div style={{ color: '#444', fontSize: '12px' }}>Press L or R, or tap — ESC to cancel</div>
        </div>
      <div className="rogue-crt-overlay" aria-hidden="true" />
      <style>{CRT_CSS}</style>
      </div>
    )
  }

  if (phase === 'takeoff_ring') {
    const worn = []
    if (player.rings.left) worn.push({ hand: 'left', ring: player.rings.left })
    if (player.rings.right) worn.push({ hand: 'right', ring: player.rings.right })
    return (
      <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
           onPointerDown={closeMenu}>
        <div style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>
          <div style={{ color: '#ffff55', fontSize: '16px', marginBottom: '12px', borderBottom: '1px solid #333', paddingBottom: '6px' }}>
            {menuPhaseTitle.takeoff_ring}
          </div>
          {/* #9500 — the phone arm: tapping a worn ring's row IS its L/R key. */}
          {worn.map(({ hand, ring }) => (
            <div key={hand}
                 onPointerDown={(e) => { e.stopPropagation(); dispatch({ type: 'TAKE_OFF_RING', hand }) }}
                 style={{ marginBottom: '3px', display: 'flex', gap: '8px', cursor: 'pointer' }}>
              <span style={{ color: '#888', minWidth: '24px' }}>{hand === 'left' ? 'l)' : 'r)'}</span>
              <span style={{ color: COLORS['='] }}>{'='}</span>
              <span style={{ color: '#ddd' }}>{getItemName(ring, state)}</span>
            </div>
          ))}
          <div style={{ marginTop: '12px', color: '#444', fontSize: '12px' }}>Press L or R, or tap — ESC to cancel</div>
        </div>
      <div className="rogue-crt-overlay" aria-hidden="true" />
      <style>{CRT_CSS}</style>
      </div>
    )
  }

  if (menuPhaseTitle[phase]) {
    // #9476 — the same filtered entries (item + pack index) the keydown
    // dispatcher letters, in render order.
    const shown = menuEntries(player.inventory, phase)

    return (
      <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
           onPointerDown={closeMenu}>
        <div style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>
          <div style={{ color: '#ffff55', fontSize: '16px', marginBottom: '12px', borderBottom: '1px solid #333', paddingBottom: '6px' }}>
            {menuPhaseTitle[phase]}
          </div>
          {shown.length === 0 ? (
            <div style={{ color: '#666' }}>Nothing here.</div>
          ) : (
            // #9500 — the phone arm: tapping an entry IS the letter.
            // stopPropagation keeps the container's tap-anywhere-cancels
            // (#9475) for taps OUTSIDE the list; inventory rows stay inert.
            shown.map(({ item, i }, listIdx) => (
              <div key={i}
                   onPointerDown={MENU_SELECT_ACTION[phase] ? (e) => {
                     e.stopPropagation()
                     dispatch({ type: MENU_SELECT_ACTION[phase], index: i })
                   } : undefined}
                   style={{ marginBottom: '3px', display: 'flex', gap: '8px',
                            cursor: MENU_SELECT_ACTION[phase] ? 'pointer' : 'default' }}>
                <span style={{ color: '#888', minWidth: '24px' }}>{String.fromCharCode(97 + listIdx)})</span>
                <span style={{ color: item.amulet
                  ? (Math.floor(state.turn / 2) % 2 ? '#fff2a0' : '#ffd700')
                  : (COLORS[item.type] || '#aaa') }}>{item.type}</span>
                <span style={{ color: '#ddd' }}>{getItemName(item, state)}</span>
                {item === player.weapon && <span style={{ color: '#888' }}> (wielding)</span>}
                {item === player.armor  && <span style={{ color: '#888' }}> (wearing)</span>}
              </div>
            ))
          )}
          {phase === 'inventory' && (
            <>
              <div style={{ marginTop: '16px', borderTop: '1px solid #222', paddingTop: '8px' }}>
                <div style={{ color: '#888', fontSize: '13px' }}>Wielding: <span style={{ color: '#aaa' }}>{player.weapon?.name || 'nothing'}</span></div>
                <div style={{ color: '#888', fontSize: '13px' }}>Wearing:  <span style={{ color: '#aaa' }}>{player.armor?.name || 'nothing'}</span></div>
                {/* #9414 — worn rings live outside the pack; the footer names
                    them (the reference-identity suffix prints the hand). */}
                <div style={{ color: '#888', fontSize: '13px' }}>Rings:     <span style={{ color: '#aaa' }}>{[player.rings.left, player.rings.right].filter(Boolean).map(r => getItemName(r, state)).join(', ') || 'nothing'}</span></div>
              </div>
              <div style={{ marginTop: '12px', color: '#444', fontSize: '12px' }}>Press i, SPACE, or ESC to close</div>
            </>
          )}
          {phase !== 'inventory' && (
            <div style={{ marginTop: '12px', color: '#444', fontSize: '12px' }}>Press letter or tap an entry to select, ESC or tap outside to cancel</div>
          )}
        </div>
      <div className="rogue-crt-overlay" aria-hidden="true" />
      <style>{CRT_CSS}</style>
      </div>
    )
  }

  // ── HELP SCREEN ────────────────────────────────────────────
  if (phase === 'help') {
    const keys = [
      ['h/j/k/l', 'Move left/down/up/right'],
      ['y/u/b/n', 'Move diagonally (NW/NE/SW/SE)'],
      ['Arrow Keys', 'Move (also numpad 1-9)'],
      [',  or  t', 'Pick up item'],
      ['i', 'Show inventory'],
      ['d', 'Drop item'],
      ['e', 'Eat food'],
      ['q', 'Quaff (drink) a potion'],
      ['r', 'Read a scroll'],
      ['w', 'Wield a weapon'],
      ['W', 'Wear armor'],
      ['T', 'Take off armor'],
      ['P', 'Put on a ring'],
      ['R', 'Take off a ring'],
      ['f', 'Fire: throw arrows / zap a staff (then a direction)'],
      ['>', 'Go down stairs (%)'],
      ['s', 'Search for hidden doors'],
      ['careful', 'Traps hide until sprung — search finds doors, never traps'],
      ['?', 'This help screen'],
      ['Q', 'Quit the game'],
      ['GOAL', 'Descend as deep as you dare — gold multiplies with depth'],
    ]
    const syms = [
      ['@', COLORS['@'], 'You, the adventurer'],
      ['-', COLORS['-'], 'Wall — SOLID, you cannot walk through it'],
      ['|', COLORS['|'], 'Wall (vertical stroke)'],
      ['#', COLORS['#'], 'Corridor'],
      ['.', '#3a5a3a', 'Floor'],
      ['+', COLORS['+'], 'Door (bump to open)'],
      ["'", COLORS["'"], 'Open doorway'],
      ['%', COLORS['%'], 'Stairs down'],
      ['`', '#dd6644', 'Trap — sprung once, still armed. Step aside.'],
      ['*', COLORS['*'], 'Gold'],
      ['!', COLORS['!'], 'Potion'],
      ['?', COLORS['?'], 'Scroll'],
      [')', COLORS[')'], 'Weapon or arrows (f to throw)'],
      ['/', COLORS['/'], 'Magic staff (f to fire)'],
      ['[', COLORS['['], 'Armor'],
      [':', COLORS[':'], 'Food'],
      ['A-Z', '#ff4444', 'Monsters — wounded ones (¼ hp or less) flee for good'],
    ]
    // #3514: honest legibility — the speed roster was invisible before it moved.
    // The help screen is the port's teaching voice (like the wall grammar legend),
    // so the 1980 energy clocks get stated, not guessed at mid-dungeon.
    const mobility = [
      ['K B C L J', 'Swift races — act 1½× (they double-step)'],
      ['T M', 'Heavy races — act ¾× (they hesitate one turn in four)'],
      ['all others', 'Act at your pace, one action per turn'],
      ['wounded', 'A creature at ¼ hp that sees you breaks and runs — forever'],
      ['S', 'The snake recoils and flees for good after it bites you'],
    ]
    return (
      <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
           onPointerDown={closeMenu}>
        {/* #12596: the arcade boards are opaque fixed overlays (--rail-w); the
            main view insets for them, the help page did not — key labels hid
            under the left board and descriptions under the right one. */}
        <div style={{ padding: '16px calc(16px + var(--rail-w, 0px))', overflowY: 'auto', flex: 1, display: 'flex', gap: '40px', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0, maxWidth: '100%', flex: '1 1 420px' }}>
            <div style={{ color: '#ffff55', fontSize: '16px', marginBottom: '12px' }}>Commands</div>
            {keys.map(([k, d], i) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '3px' }}>
                <span style={{ color: '#ffcc44', minWidth: '100px', fontSize: '13px' }}>{k}</span>
                <span style={{ color: '#bbb', fontSize: '13px', flex: '1 1 240px', minWidth: 0, overflowWrap: 'break-word' }}>{d}</span>
              </div>
            ))}
          </div>
          <div style={{ minWidth: 0, maxWidth: '100%', flex: '1 1 420px' }}>
            <div style={{ color: '#ffff55', fontSize: '16px', marginBottom: '12px' }}>Symbols</div>
            {syms.map(([sym, col, name], i) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '3px' }}>
                <span style={{ color: col, minWidth: '30px', fontWeight: 'bold', fontSize: '14px' }}>{sym}</span>
                <span style={{ color: '#bbb', fontSize: '13px', flex: '1 1 240px', minWidth: 0, overflowWrap: 'break-word' }}>{name}</span>
              </div>
            ))}
            <div style={{ color: '#ffff55', fontSize: '16px', margin: '16px 0 12px' }}>Mobility</div>
            {mobility.map(([k, d], i) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '3px' }}>
                <span style={{ color: '#88ddaa', minWidth: '90px', fontSize: '13px' }}>{k}</span>
                <span style={{ color: '#bbb', fontSize: '13px', flex: '1 1 240px', minWidth: 0, overflowWrap: 'break-word' }}>{d}</span>
              </div>
            ))}
            <div style={{ marginTop: '16px', color: '#444', fontSize: '12px' }}>Press ?, SPACE, or ESC to close</div>
          </div>
        </div>
      <div className="rogue-crt-overlay" aria-hidden="true" />
      <style>{CRT_CSS}</style>
      </div>
    )
  }

  // ── MAIN GAME VIEW ─────────────────────────────────────────
  const grid = buildGrid(state)
  const lastMsg = messages[messages.length - 1] || ''
  const hungerStr = player.hunger !== 'full' ? ` [${player.hunger.toUpperCase()}]` : ''
  const statusStr = `Dlvl:${dungeonLevel}  Gold:${player.gold}  Hp:${player.hp}(${player.maxHp})  Str:${player.str}(${player.maxStr})  Arm:${playerAC(player)}  Exp:${player.level}/${player.exp}${hungerStr}${shackles(player)}`

  const charW = 9.6 * mapScale
  const charH = 19 * mapScale
  const fontSize = 15 * mapScale
  // #12596 scout: hero-centred camera. The grid keeps its legible character
  // cell on every form factor; when the map is wider or taller than its box
  // the view pans so the hero stays centred, clamped to the map edges.
  // View layer only — buildGrid, the sim and every replay hash untouched.
  const mapW = 80 * charW + (isMobile ? 0 : 80)
  const mapH = 22 * charH
  const camOn = stage.w > 40 && stage.h > 40 && (mapW > stage.w || mapH > stage.h)
  const camX = camOn ? Math.max(0, Math.min(mapW - stage.w, player.x * charW + charW / 2 - stage.w / 2)) : 0
  const camY = camOn ? Math.max(0, Math.min(mapH - stage.h, player.y * charH + charH / 2 - stage.h / 2)) : 0

  // #3514: the flee-break tint — a creature that broke under the hero's eye
  // this turn burns amber for exactly one turn (the port's accent, cf. the
  // amber door jambs). Turn-stamped, so the next hero action ages it out.
  const flashCells = new Set()
  if (state.fleeFlashTurn === state.turn) {
    for (const m of state.monsters) if (state.fleeFlashIds?.includes(m.id)) flashCells.add(`${m.x},${m.y}`)
  }
  // #3588: the spring beat — the cell the hero was wrong on burns white for
  // exactly one turn; the grid shudder is keyed off the same stamp.
  const springCells = state.trapFlashTurn === state.turn ? new Set(state.trapFlashCells) : null

  return (
    <div ref={containerRef} style={base} tabIndex={0} className="rogue-crt"
         onClick={() => containerRef.current?.focus()}
         onTouchStart={handleTouchStart}
         onTouchEnd={handleTouchEnd}>

      {/* Message line */}
      <div style={{
        padding: '1px calc(6px + var(--rail-w, 0px))', flexShrink: 0, // #5272: clear the left rail
        paddingRight: 'calc(124px + var(--sar, 0px) + var(--rail-w, 0px))', // clear the fixed WATCH pill (112px min + 0.75rem inset) + right rail
        // #11209: the message line is a terminal line, not app chrome — it
        // grows with the tube's character cell (charH) and never shrinks
        // below the old desktop floor, so the voice stays the same size as
        // the glyphs it narrates at every viewport.
        color: PHOS_BRIGHT, fontSize: isMobile ? 11 : Math.max(13, Math.round(13 * mapScale)),
        lineHeight: isMobile ? '18px' : `${Math.max(18, Math.round(charH))}px`,
        // #12261: the cart's voice is not cut mid-word. The line reserved 124px
        // of right padding for the fixed WATCH pill, so the goal line (~920px of
        // 16px Courier) ellipsized at desktop 1x and worse on a phone; the
        // terminal line now wraps to as many rows as the voice needs. Draw-side
        // layout only — sim, pads and the {char,color} contract untouched.
        overflow: 'hidden', whiteSpace: 'normal', overflowWrap: 'break-word',
      }}>
        {lastMsg || '\u00A0'}
        {/* #5275 item 3 — the terminal caret: blinks while idle, re-arms on
            every turn (key = turn), the machine's "awaiting input". */}
        <span key={state.turn} className="rogue-caret" aria-hidden="true">{'▌'}</span>
      </div>

      {/* Map — full-screen terminal: the grid is scaled to the viewport and
          centred in the void between the message line and the status bar. */}
      <div ref={mapRef} style={{
        flex: 1, overflow: 'hidden',
        display: 'flex', flexDirection: 'column',
        alignItems: camOn ? 'flex-start' : 'center',
        justifyContent: camOn ? 'flex-start' : 'center',
        // #5272: centre the grid in the stage, not the window — the rails
        // overlay the outer --rail-w strips of a full-bleed root.
        paddingLeft: 'var(--rail-w, 0px)', paddingRight: 'var(--rail-w, 0px)',
        // #11209: the screen area carries the phosphor haze — lit glass between
        // the two terminal lines, so the void reads as "unseen", not "absent".
        // #13550: halved with the overlay's ambient so the combined void stays
        // under PHOS_MEMORY — unseen glass, never a milk wash over the glyphs.
        background: `radial-gradient(125% 135% at 50% 50%, rgba(${PHOS_HAZE},0.15) 0%, rgba(${PHOS_HAZE},0.09) 55%, rgba(${PHOS_HAZE},0.03) 100%)`,
      }}>
        <pre key={state.trapFlashTurn || 0}
             className={springCells ? 'rogue-map-jitter' : undefined}
             style={{
          margin: 0, padding: 0,
          fontFamily: '"Courier New", Courier, monospace',
          fontSize, lineHeight: `${charH}px`,
          letterSpacing: isMobile ? 0 : '1px',
          transformOrigin: 'top left',
          transform: camOn ? `translate(${-camX}px, ${-camY}px)` : undefined,
          width: camOn ? mapW : '100%',
          display: 'flex', flexDirection: 'column',
        }}>
          {grid.map((row, y) => (
            <div key={y} style={{ height: charH, display: 'flex', justifyContent: camOn ? 'flex-start' : 'center' }}>
              {row.map((cell, x) => {
                const isHero = cell.char === '@'
                // #5925: explored-but-not-visible = phosphor memory (read the sim's
                // own fog arrays; the {char,color} contract stays untouched).
                const dim = !!state.explored?.[y]?.[x] && !state.visible?.[y]?.[x]
                // #: the hero re-mounts each turn so its tick pulse re-fires
                return (
                <span key={isHero ? `hero-${state.turn}` : x} className={isHero ? 'rogue-hero-tick' : materialClass(cell.char, x, y)} style={{ color: springCells?.has(`${x},${y}`) ? '#ffffff' : flashCells.has(`${x},${y}`) && /[A-Z]/.test(cell.char) ? '#ffd75e' : phosphorColor(cell.char, x, y, dim, state.player.blind > 0), minWidth: charW, display: 'inline-block', textAlign: 'center' }}>
                  {cell.char}
                </span>
                )
              })}
            </div>
          ))}
        </pre>
      </div>

      {/* Status bar */}
      <div style={{
        padding: '1px calc(6px + var(--rail-w, 0px))', flexShrink: 0, // #5272: clear both rails
        // #11209: the status bar was the dimmest, smallest text in the frame
        // while carrying the lifeline (Hp, Dlvl, hunger) — the original kept
        // it a full-width terminal line as bright as the dungeon. Same
        // character-cell scaling as the message line, bright phosphor.
        color: PHOS_BRIGHT, fontSize: isMobile ? 10 : Math.max(12, Math.round(12 * mapScale)),
        lineHeight: isMobile ? '18px' : `${Math.max(18, Math.round(charH))}px`,
        borderTop: '1px solid #222', overflow: 'hidden', whiteSpace: 'nowrap',
      }}>
        {statusStr}
      </div>

      {/* #1637 WATCH — the crawler's banner; top-anchored pill (#1656 law) */}
      {watching && <WatchToast className="fixed z-50" />}
      {!paused && (
        <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
          <WatchButton on={watching} />
        </div>
      )}

      {/* Mobile controls */}
      {isMobile && <DPad onAction={handleMobileAction} />}
      <div className="rogue-crt-overlay" aria-hidden="true" />
      <style>{CRT_CSS}</style>
    </div>
  )
}
