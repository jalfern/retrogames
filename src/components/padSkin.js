// padSkin.js — ONE visual family for every touch surface (#3127).
//
// The game-side pad bar (VirtualControls, #885/#3108) and the phone half of
// link pads (pages/PadLink.jsx, #893) drew the same glass, the same pressed
// language (sinks + brightens, fades back) and the same knob independently —
// two pages that happened to match drift apart. This module owns the class
// strings both import, so the phone-as-controller page is provably wearing the
// SAME parts as the pad bar, not a copy.
//
// Class strings only: no state, no event bindings. Each surface passes its own
// held flag and handlers — the skin is dumb, the wiring stays local.

// #885 "glass" skin (Apple / Xbox Cloud reference): thin bright ring, faint
// fill with an inner top highlight, and a pressed state that sinks + brightens
// then fades back (the transition lives here so every chip fades the same).
export const GLASS = 'select-none backdrop-blur-md border border-white/10 shadow-[inset_0_1px_2px_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.45)] transition-all duration-150'

// Chip: the pressed language of the family — tinted fill, bright ring, sinks
// (scale-95) and brightens while held, fades back via GLASS. `shape` covers
// the shoulder chip (rounded-xl), the round face buttons (rounded-full) and
// the phone page's wider shoulders (rounded-2xl) — one law, any silhouette.
export const chipCls = (held, tintOn, tintOff, shape = 'rounded-xl') =>
    `${shape} px-2 flex items-center justify-center ring-1 ${GLASS} ${held ? `${tintOn} ring-white/90 scale-95 brightness-150` : `${tintOff} ring-white/50`}`

// The analog knob: bright core, thin ring, blur + double shadow — the glass
// law gone circular. Shared by every stick on both pages (5 call sites).
export const KNOB = 'rounded-full bg-white/25 ring-1 ring-white/70 backdrop-blur-md shadow-[inset_0_1px_2px_rgba(255,255,255,0.4),0_2px_8px_rgba(0,0,0,0.4)]'

// The stick well/travel ring: the bright circle a thumb travels inside
// (#885: a visible bright ring, not a ghost). The well also carries a faint
// glass floor (#7444 item 1): at rest the zone must read as a dim disc a thumb
// can find, not a hairline — the action chips sit as solid discs beside it.
export const STICK_RING = 'rounded-full border-2 border-white/55 bg-white/10 shadow-[inset_0_0_14px_rgba(255,255,255,0.12)]'

// --- Fixed-stick idle ghost law (#7239) ---
// The fixed stick (#420) is a control, not chrome: with no finger down it
// ghosts to a dim-but-definite well (ring dimmed, knob faint) and wakes to
// FULL strength the instant a touch lands, re-ghosting IDLE_GHOST_MS after
// release. This refines #885, it does not reverse it — the ring stays a ring,
// just dimmed while idle, and the floor stays visible enough that a first-time
// thumb can find the zone at rest (#7444 item 1). Opacity-only, on the GLASS
// 150ms fade: the knob's thumb-tracking transform is set imperatively and must
// never lag, so the fade must NOT be transition-all (pinned by padtypecheck).
// Pure classes — the component owns the idle flag and the timer.
export const IDLE_GHOST_MS = 1500
export const STICK_FADE = 'transition-opacity duration-150'
export const RING_GHOST = 'opacity-75'
export const KNOB_GHOST = 'opacity-40'

// #12100 — the WHOLE bar ghosts, not just the stick. A landscape phone's
// d-pad / action clusters sit ON the playfield they drive (Talk Me Down at
// 844x390: the d-pad over the first wire lane, PAGE/DO over the rail's COLOR
// MAP footer), so an opaque bar literally hides part of the bomb. When a game
// opts in (idleGhost), the bar rests at this opacity — the playfield reads
// straight through it — and wakes to FULL on the first touch, re-ghosting
// IDLE_GHOST_MS after the last release (the stick's law, one dimmer step:
// 0.35 keeps the clusters findable at rest while ~2/3 of the canvas light
// passes through). Opacity-only, on the same 150ms GLASS fade; the root stays
// pointer-events-none with the clusters opted back in, so a ghosted pad is
// still tappable. A raw number, not a class: the bar's opacity is an inline
// style merged with its fixed-position box.
export const BAR_GHOST = 0.35

// The law as a function: in use -> full strength exactly as before; idle ->
// ghosted. One pair of call sites keeps ring and knob fading together.
export const stickRingCls = (idle) => `${STICK_RING} ${STICK_FADE}${idle ? ` ${RING_GHOST}` : ''}`
export const stickKnobCls = (idle) => `${KNOB} ${STICK_FADE}${idle ? ` ${KNOB_GHOST}` : ''}`

// The POSITION carries the PlayStation glyph, so □/△/○/✕ prefixes in labels
// are stripped — what's left is what the button DOES in this game (#906 law).
export const verbOf = (label) => (label || '').replace(/^(?:[□△○✕×]|L1|L2|R1|R2)\s*/, '')
