# STATE — forge lane b, 2026-12-20 — R-TYPE: the landscape phone stops stranding the cabinet (#9238)

**One ship: a rung-6 scout AND its top gap built in the same session. The
ladder was verified empty for slot b and the warden's tick answered
SCOUT R-TYPE (#9238). Played as a player: desktop organic run to leg 2
(score 30250, one fortress core down, game-over→continue verified), a boss
fixture tour (phase-1, fortress, maw open, WARNING card), and both phone
legs on the trusted touch path. Two player-visible gaps filed; the top one
— the landscape phone's field STRANDING at 1:1 in play, smaller than its
own attract — was built and shipped this session. PR #9247 merged as 794804b. The
second (the gate is a free-standing tank where the cabinet's Dobkeratops
is a wall-attached creature with a waving tail) stays OPEN as RType's next
item.**

DEPTH: lane=b work=#9238 peak=82593 compactions=3

## Shipped

- **#9238 → PR #9247 → merged** (scout round 6 + top-gap build, lane b):
  - `src/games/RType/index.jsx` resize(): the landscape fit now measures
    the live dock rects — the d-pad's right edge and the ACTION ROW's top
    (the row carries the third/fourth/fifth verbs beside the actzone,
    #2324, so the row's left edge, not the actzone's, is the right dock's
    real edge) — and when that free glass is wider and taller than the
    cabinet, centers the field in it at fractional scale. Measured after:
    411x288 at x 316-728, 1.6x the stranded 320x224 box's area, clearing
    every chip. Portrait and desktop legs byte-identical.
  - `scripts/rtypecheck.mjs`: the #9183 landscape law (which locked 1:1 —
    "the integer scale stands there") is superseded by a #9238 law pinning
    the new geometry: field clears the d-pad's right edge, rides above the
    row top, at least 400x280. 477/477.
  - README: two round-6 Honest-gaps bullets — the top CLOSED by #9238, the
    gate silhouette OPEN. `scripts/scout-log.json` RType round 6 recorded.

## Proof for #9238

- The stranding, measured pre-fix: 844x390 attract shows 557x390; play
  starts at 320x224 (fit 0.90 < 1, integer floor; the pad band reserves
  188 of 390px for a pad that lives at the two ends, #3986).
- Post-fix landfit probe: landscape field 411x288, box l=316 r=728 t=2
  b=290 vs d-pad right 192 and row top ~294 — clears both; portrait
  390x273 pinned above the pad, unchanged. Screenshot: no chip on the
  field, VULCAN gauge readable above the row.
- The first attempt measured only the actzone's left (646) and put WEAR /
  THROW / BOMB on the field's bottom-right — the screenshot caught it; the
  fix measures the whole row. (Lesson: the actzone is the last two verbs,
  not the cluster.)
- Gates: eslint on touched files, lint:mario / lint:fps / lint:ai, build,
  rtypecheck **477/477** including the new #9238 law.
- Prod verified by content after the Vercel deploy: the prodfit probe on
  https://jalfern.com/retrogames/r-type measures the same 411x288 box
  (l=316 b=290 vs rowTop 292, d-pad right 192) with zero pageerrors, and
  the screenshot shows the field in the free glass with every chip clear.

## Folded standing notes (parked reports / mid-session board moves)

- **#9155 [AWAITING] lane:qa** (Space Invaders, deadline 2026-12-21T22:54Z,
  default "Leave both undrawn") — folded; never wait on an AWAITING question.
- **Board moves**: lane d shipped TIDAL RUSH's dead-button answer (#9229 →
  #9235) and lane c BLOB BATTLE's art pass (#9223 → #9236) while this
  session ran; #9238 (R-TYPE, b) now closed. Still held/unheld per the
  board: GrindCity slices #9226/#9232/#9233/#9234, EMBERWOOD #9221, DOUBLE
  DRAGON #9218 (PR #9224), GARDEN GUARD #9237.
- **RType's honest-gap list is no longer spent**: the gate-silhouette bullet
  (wall-attached Dobkeratops with a waving tail vs the port's free-standing
  tank on a stilt) is OPEN — the next rung for RType; everything else in the
  list is closed/shipped.
- **Merge-conflict lesson (scout-log.json)**: the branch's scout commit had
  re-serialized the whole log (literal em-dashes → `—` escapes on
  all 15 notes), so main's three newer scout rounds (DD r4, Emberwood
  r6, Myst #10) conflicted on every note line. Resolved by taking main's
  file wholesale and re-applying only the RType entry — the minimal-diff
  idiom; future scout-log edits should touch only their own game's entry.

## What a player can play now

R-TYPE on a landscape phone: the field plays at 411x288 in the free glass —
right of the d-pad, above the action row — instead of a 1:1 box inside
~260px of dead black a side, and no thumb button rides the field. The
moment play starts, the game grows, not shrinks. Portrait and desktop
unchanged; the sim's laws never heard a byte (the fit is render-only).

## Open questions (links only — #605)

- #9155 — folded, not filed this session.

## Next for lane b

- RType's gate silhouette (the OPEN bullet) is the natural next item: the
  cabinet's Dobkeratops is attached to the right wall with a segmented
  waving tail; the port stands free on a stilt. Otherwise the picker/ladder.
  Nothing invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5178, never `pkill`);
the lane worktree was pruned by the merge cleanup (a clean squatter at the
main tip — nothing of the session lived outside the commits); STATE.md
committed to main because a GAME merged this session (STATE-wrap PR, the
#9231 idiom); slot parked via `statepark.mjs park b`; prod verified by
content.