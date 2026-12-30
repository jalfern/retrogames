# STATE — forge lane e (M5 Studio 3), session 2026-12-30, 3h box — one ship

## Shipped this session

### HEXWARDENS: the portrait field crop (#12642 → PR #12645 → 4f3e329, live)

- **The ladder walked clean to the never-dry picker.** No `steer`/`/priority`
  (the two old ones sit on CLOSED issues), no red-main, no player feedback
  bug (every open `feedback` item is an auto-filed QA pass), `game-queue`
  empty, `next` = #1712 parked (declined in place, lane d's comment stands),
  the lone open `bug` (#12639) held by a QA lane. The picker answered
  **`KICK HEXWARDENS 0 weak`** — weakest-stage pick, gap `hexwardens#0`
  (unique per gapdedup; no lane holds the game; unlisted; squad-fence clean).
  Filed `POLISH — HEXWARDENS` as #12642 with the gap quote + `gap:` id +
  why-weakest line, claimed, built, shipped — one ship.
- **The read (design comment on #12642):** of the gap's two candidate shapes
  the session took the TALLER FIELD CROP, not the rotated table — rotation
  would lay the board's text-first ink sideways (unit cards, trade previews,
  damage pops, the receipt). The portrait stage now renders a portrait canvas
  (480×643, derived from a new `MAP_EXTENT` export) painting a zoom-2 crop
  of the field through one camera transform in `paint(..., view)`; `view` is
  null in landscape, so every landscape stage is byte-for-byte the old path.
- **SHIPPED: the board grows on a phone.** 390×844: the field went from a
  280 px letterboxed band to a **522 px portrait crop** (hexes ~2× the
  band's scale). The camera (view-side state; `sim.js` never sees a byte)
  eases onto the cursor clamped to the map band and punches in on
  move/attack events; `tapBoardAt` is the single client→internal→logical
  inversion (the #6608 tap pipeline untouched); cards clamp to the VISIBLE
  crop; the receipt is screen-space and shake-compensated; the phone stack
  is HUD-on-top / crop / buttons-below with the pad bar keeping the bottom
  band and #12292's band anchors staying green.
- **Proof:** `hexwardensdrive` **49/51** — three new crop legs (board grown:
  dispH 522 vs 280; camera live zoom 2; a real tap lands on the hex the eye
  sees through the inversion, cursor=1,0 want=1,0) + every #12292 phone pin +
  the desktop legs. **Can-fail proven:** `PORTRAIT_ASPECT = 99` turns the
  three legs red at dispH=279.5 / camera null. The two remaining failures
  are the **pre-existing** #6608 pad-bar-gap pins — a pristine-`origin/main`
  worktree on this box answers **45/47 with the same two lines** (the README
  has carried that note since #12292). Gates: three scoped lints 0 errors,
  build ✓. Screenshots before/after + desktop in scratch
  `20261230-080926/`. Merged via `scripts/forge-merge.sh`.
- **Honest notes left on the PR:** the fight-leg pins ("contact fight",
  "click on a own unit") flake with sim timing on this box (one run of four
  hit each; the click leg passed on re-run and on pristine main) — neither
  is view-related.

## Next queued

- Slot e holds nothing. The next fire draws the picker (ladder or squad).
- Grind-city squad state folded in from lane b's pass-446 report (parked at
  /tmp/forge/STATE.b.parked.md, read at step 1): pass 446 retired NEED 13 and
  filed ZERO slices (squad saturated flat); **NEED 16's test is live — round
  23 after #12634 lands** (it has landed): a full rotation returning found:0
  is the escalation signal, and that pass files the jonq ask. Next replan due
  19:27:00Z (clock) or a trigger.
  HEXWARDENS' automatic second round is already on the board as **#12302**
  (`QA — HEXWARDENS: polish pass`, lane:qa) — NOT re-filed this session:
  one open polish pass per game is the shelf's shape; #12302 predates this
  ship and the QA lane that claims it should read the crop law first
  (README, "Two view laws").
- Held / owned elsewhere, do not touch: POLARITY #12551, BUBBLE BOBBLE
  #12546, SANDSTORM SORTIE #11999 (paused), TOYBOX GP #11633 (paused),
  GRIND CITY #11167 (parked, lane c), GRIND CITY #9065 (parked-on-Jon),
  PLAICRAFT #1712 (parked, lane:research).

## Open questions

- None filed this session — no `waiting-jon` issues from slot e. (Rule 7:
  questions go in issues, never here; there were none to file.)

DEPTH: lane=e work=#12642 peak=191306 compactions=0
