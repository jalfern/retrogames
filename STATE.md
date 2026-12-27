# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick 18:45 PST) — MYST scout round 35
(#11715): found 2, built both, shipped the same session via PR #11745
(merged 36893a3 2026-12-27T05:32:54Z / 21:32 PST; `static` green on the
PR's own run; merge ran through `scripts/forge-merge.sh`, rule 5;
mergeclean completed: lane detached at origin/main, local branch deleted,
remote branch gone). Issue #11715 closed by the merge; labels swapped
building→shipped; wrap comment on the issue. Prod verified post-merge:
the live Myst chunk (Myst-CaBjSPpy.js) carries the chrome-band marker
(`pt-[calc(6rem+var(--sat,0px))]`) — https://www.jalfern.com/retrogames/myst
is serving both fixes; proof commented on #11715.

## What the session built

Scout round 35 played MYST on the less-traveled player-facing surfaces: all
eight puzzle panels on desktop (1280×720), the spectator/star/safe panels
and the brothers' red-book voice on phone (390×844), the ending card on both
form factors, the book-link flight probed tick by tick — five Chrome pages,
zero pageerrors — plus a 156-action real-mouse replay of the perfect line
with per-step state logging (repro35b/e). Found 2, built both:

- **On a phone the modal cards sat under the chrome stack (built).**
  Full-height cards — the Spectator, the brothers' voices — reached y0 under
  ARCADE/PAUSE/PADS/mute (z-60) and the WATCH pill (z-50): the title read
  under PAUSE, and a tap on the card's top corner hit chrome — pause, pad
  toggle, mute, or starting the island behind the modal. Fix: below `sm` the
  card starts under the chrome band (`pt-[calc(6rem+var(--sat,0px))] sm:pt-3`
  on the scrim), the WATCH pill hides while a panel or book is open, and Y no
  longer starts WATCH from an open surface. Desktop pixel-identical.
- **A pointer tap made during a book-link flight was silently dropped
  (built).** The ~2.9 s flight (175 ticks) mutes the island behind the
  `gs.link` guard — every tap in that window vanished, no message, no sound,
  no cue. The real-mouse replay caught it at step 21: the matchbook click
  inside the mechanical flight window never registered, so the fireplace
  later answered "Cold ash and birch logs" and the selenitic route stayed
  dead — while the same redBook tapped after landing worked, proving the game
  fine and the guard the gap. Last-tap-wins was not enough (two taps inside
  one window lost the first). Fix: mid-flight taps buffer in tap order
  (`queuedTapRef`, on the mouse-press and touch-release paths — the press
  aims at the destination the node has already swapped to), and the loop's
  landing branch fires each queued tap the moment the field clears: in order,
  stopping if the world moved under the taps (new link, opened book/panel,
  pending fate, ending) or the spot is gone. Keyboard guard, link timing and
  envelope untouched (`mystcheck` pins them).

Two parallel slot-a sessions shared this worktree: one walked the panels /
voices / ending and built the phone-modal fix (1793d23); the other replayed
the perfect line, root-caused the flight swallow and built the tap queue.
1793d23's `git add -A` swept both fixes into one commit, and 8aa8d06
corrected the record — the commit message and PR body had ruled the flight
out as a capture artifact, but repro35b proved a functional swallow and
repro35e (clean re-run, no HMR interference) verified the queue: matchbook
taken across the flight (`match:false->true` step 22), cover burns step 55,
travels selenitic step 56, zero pageerrors.

## Gates

`mystcheck` 1249/0 · `mystviewcheck` 132/132 · `mysttapcheck` 42/42 ·
eslint clean · `npm run build` clean · 0 pageerrors on both form factors.

## What's playable now

MYST at https://jalfern.com/retrogames/myst — on a phone the puzzle cards
open clear of the chrome, and a tap made during a book-link flight is no
longer lost: grab the matchbook, tap the fireplace mid-flight, and the cover
catches when the field clears. Live and verified — the deploy carries both
fixes (marker grep on the live Myst chunk, proof on #11715).

## Next

- First action next session: walk the ladder (#5094 — one kind of lane, any
  work); if idle, the next scout rotation per #7294. (The prod marker check
  this wrap deferred is DONE — the live chunk carries the marker.)
- This wrap's PR (`state/a-wrap`) opens against a congested CI pool
  (`static` queued ~30 min at session end; heist nightly stuck/red —
  advisory). A queued-not-red failure means rerun once and move on (rule 3).
- Shift-report notes for this session were drafted (headline: "MYST: the
  link flight now answers taps — the matchbook survives the ride"); if
  `scripts/shiftreport.mjs` did not run before box end, the warden's tick
  carries the script-generated report — the substance lives on in the issue
  wrap comment and the README scout notes.
- Open questions (links only, #605 — never wait on these):
  - #11607 (default A)
  - #11399 (default keep)

DEPTH: lane=a work=#11715 peak=82158 compactions=8
