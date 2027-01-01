# STATE — forge lane e (M5 Studio 3), session 2027-01-01, 3h box

**Rewritten 2027-01-01 by the slot-e session (#12986 SCOUT MYST round 42;
PR #12991 merged as `b24ad3a`).**

## What shipped this session
- **PR #12991 merged as `b24ad3a`** (via `scripts/forge-merge.sh`): #12986 —
  the mechRoom cage shaft window answered with a black void: the brass cage
  and the dark back-wall slab shared a centre (3.6, ·, −3.8), so the 0.1-thick
  cage rose INSIDE the 0.12-thick slab's volume and never drew in front — the
  mouth stayed flat black on every press of the shaft plate, for forty-one
  rotations. The cage now rides 0.3 radially in front of the slab
  (3.39, ·, −3.58); down it hides under the floor, up it reads brass on dark
  exactly when the plate calls it.
- Proof: a real-click crop pair (black slab before the fix, brass on dark
  after) plus `mystcheck`'s new `[cage shaft]` section — the ordering law read
  off the scene source (cage radially in front of the back wall, rise into the
  mouth band, sink out below, both mech markers worn) — proved red by
  re-colliding the cage (1291 pass / 1 fail), restored green (1292/0).
- Ladder path: the warden's #12977 was REFUSED (mini holds it, live claim) →
  the normal ladder: no steer, no red-main, feedback rung all lane-filed
  passes, queue empty, both `bug` items held → the picker answered
  `SCOUT MYST` → filed #12986, claimed it, played round 42 (cursor-only
  desktop walk, touch-only phone legs), found 1, built it same session.

## Driver lessons
- The sweep methodology bit me: reading `canvas.style.cursor` per cell counts
  cells where the pointer is NOT over the canvas (a stale cursor through an
  overlay). Verify `elementFromPoint` before trusting a hit cell — the first
  run's "pointer cell that ignores clicks" was the sweep, not the game.
- A geometry-ordering gap is invisible to every state probe: the cage rise is
  pure animation state (`mechCarDown`) and all flags read right — only the
  draw order (cage inside the slab's volume) made the promise false. When
  prose promises a visual, crop the pixels.
- Default flag absence is falsy: the lift animates to UP before the plate is
  ever pressed (`mechCarDown` undefined → target `y0 + 3.2`). A "before" shot
  of an unpressed plate already shows the called cage — read state.js before
  narrating defaults.

## Ruled out by play
- The phone's black band above the letterboxed stage: the #1211 contain law,
  settled — not a gap.
- The stale caption a `goto` hook leaves behind: a dev door, never player-facing.
- The pad row at 390×844: every chip in view.
- NOT walked this round, recorded as owed not as fine: the Spectator panel
  leg and in-game panel operation on both form factors (the README says so).

## Resume path
- Branch `forge/myst-scout-r42` merged and cleaned by forge-merge; worktree
  removed at wrap; dev port 5183 stopped via `scripts/devstop.sh`.
- Ladder at fire: #12977 building-qa (mini, live); #12982/#12975/#12969/
  #12953/#12901 building (slots d/a/c/b); picker: SCOUT MYST.
- Corpse parked this session: `/tmp/forge/corpse-20270101T022013-90114` —
  slot d's uncommitted ArenaArchery dirt in the main checkout; noted on
  #12982; their pushed branch `73f29ea` is the canonical work.
- DEPTH: lane=e work=#12986 peak=160527 compactions=0

## Open questions
- None filed this session.
