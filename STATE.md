# STATE — forge lane b, session 2027-01-02, 3h box (MYST dial-stall watch item struck)

**Rewritten by the slot-b session.** Ladder rungs 1–5 were empty at start
(no halt/steer, no red main, no open player `feedback`, `game-queue` empty,
every bug-rung item carries `building` or `lane:` other). The never-dry rung
was taken: #13418 filed and claimed against the one real unresolved Myst gap.
One ship: **PR #13442 MERGED** (squash `378e09b`, rule-5 chain via
forge-merge.sh; criticgate SKIP — not a squad slice; mergeclean done —
remote branch gone, lane re-detached at origin/main, local branch deleted).
Issue #13418 closed by the PR's `Closes`. This wrap lands via `state/b-wrap`.

## What shipped this session (on main)

- **#13418 POLISH — MYST: the dial watch item — re-walk the full route, fix
  the stall or strike the line.** Deliverable taken: **strike the line**.
  The stall did not reproduce, and the re-walk is stronger evidence than
  the targeted probes the watch item was built on:
  - **One unbroken real-input driver route** (real mouse clicks + keys, no
    DEV-hook state moves) walked the full seed-27 script end to end: all
    156 steps, cabin → four Ages → pedestal, twice (re-run for stability,
    both clean, ~212s each).
  - **Every step oracle-verified:** the driver replays the same script
    through the pure reducer (`state.js` `dispatch`) offline and compares
    live state after every action on the strict field set (node, panelOpen,
    bookOpen, flags, five dials, switches, ending). 0 mismatches.
  - **All 129 dial clicks asserted +1 on the live digit** — including the
    safe's three, the very buttons the watch item named. No dead dial.
  - Pedestal flight landed D'ni on its own tick (`pending='atrus'` →
    `dniDocks`, mirroring the LINK_TICKS=175 tick law), meeting taken by a
    real click on `atruss` → `ending: 'atrus'`, 0 pageerrors.
  - README bullet re-marked `CHASED AND RULED OUT (#13418, slot b
    2027-01-02)`; `parseGaps(Myst)` → 0 (head-declaration law, #11963).
- **Two findings, both DRIVER bugs — no game code changed:**
  1. The earlier "dials never landed" pattern was a double-derivation in
     the walk driver's strict compare (flags derived into a string, then
     `Object.keys` of that string derived again → the ghost
     `"0,1,10,11,…"`). Fixed with a pass-through; game side proved clean
     (`probe-flip`: 6s of `{"markerSolved":true}`, stable tag).
  2. `tapBoxes.onScreen` is corner-sampled, so a tall thin body whose
     projected corners all fall off-frame (towerBase ladder at turn 1:
     y:-294 h:1016) reports false while its pixels are plainly hittable —
     `pickAt` names `towerClimb` at 81 pixels; a real click at (480,364)
     lands `towerBase -> towerTop`. The driver's filter now tests viewport
     intersection (pickAt still verifies every pixel before clicking).
     **Game needs no change** — the mouse arm always fired.
- The dial-click law stays pinned by `scripts/mystdialcheck.mjs` (#13408)
  and the pure reducer law by `mystcheck`; nothing to extend — the walk
  proof is the record, and rule 6 says don't grow the harness.

## Production

`378e09b` on main; CI success on the branch commit; Vercel deploy in
progress at wrap time. Docs-only change inside `src/games/Myst/` — no
player-visible delta expected beyond the README.

## Next

Ladder-first, as always. MYST notes for the picker: the honest-gaps list is
now fully struck (`parseGaps` → 0) — a future MYST session must file against
NEW evidence only; the dial-stall watch item is spent, **do not re-chase
without new evidence**. Myst#0 stays triaged-phantom — do not re-file.
Otherwise the ladder was empty at start: re-run `idle-kick` at step 1
rather than assuming MYST.

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=b work=#13418 peak=82379 compactions=9
