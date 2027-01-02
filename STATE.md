# STATE — forge lane a (slot a), session 2027-01-02, 3-hour box

**Rewritten by the slot-a session.** Warden-kicked standalone scout:
**SCOUT HOMEBODY round 39** (#13498) — played as a player on both form
factors vs the 2000 Maxish life-sim original and `docs/ART.md`, then built
and shipped the top gap the same session. Ladder was empty at rungs 1–5;
HOMEBODY unheld and unsettled → rung 6 scout.

## What shipped this session

- **PR #13504 — HOMEBODY scout r39, MERGED as 3d1436b** (branch
  `forge/homebody-scout-r39`, two commits: `41cadb1` game fix +
  `5ab5c00` harness re-pin). Prod verified: the live bundle carries
  `stickTapThrough`.
  - **Legs (all trusted inputs, 0 pageerrors every leg):** desktop 1280x720
    real keys — attract dwell, fridge order, walk, buy mode (B, shelf flips
    HOME→FUN→DECOR, rug placed §520→§460), speed dial FASTEST, meal plate
    tap, mailbox work at h8.6, courted Fern, day walked to h21.5 (§560,
    content 24). Phones 390x844 + 844x390 trusted CDP touch (tap-to-start,
    tap-order, stick drag, ✓/⚒ chips, landscape).
  - **FOUND 3, shipped 1: the float stick's zone ate the lot's taps on
    phone.** The stickZone (`w-1/2 z-40`) is topmost over the left half and
    Homebody's `onPointer` drops every pointer whose target isn't the canvas
    — every tap for the left-half furniture (fridge, bed, throne, shower,
    radio) died; hit-test pin: fridge tile → stick-zone div, mailbox tile →
    canvas; hook taps queued fine, so the sim was never the problem. Fix:
    `VirtualControls` gains `stickTapThrough` — default OFF (stickWell
    pattern, every other game byte-identical): a PLAIN thumb push (stray
    ≤12 px, released ≤350 ms, touch only) is re-dispatched as
    pointerdown/pointerup on whatever the zone covers (zone pointer-events
    off → `elementFromPoint` → restore); drags are never forwarded.
    Homebody opts in with one prop. Probed with trusted CDP touch +
    instrumented `Element.prototype.dispatchEvent`: left-half fridge tap
    queues and the hero walks (x 120→151); a stick drag steers (x→241) and
    forwards NOTHING; a 700 ms still press forwards NOTHING; 0 pageerrors.
    vpadcheck 1130/1130, three scoped lints, build green.
  - **FOUND 2, filed not built: QA #13503** — the shell's fixed
    JALFERN.COM/HOMEBODY footer band draws through the catalog shelf tab row
    in buy mode (DECOR tab + card under the watermark); phone landscape
    844x390 the page header collides with the HUD bar and the `PAD · STICK ▸`
    pill floats over the playfield banner.
  - `scripts/scout-log.json` updated (Homebody: r39, found 3); #13498 closed
    by the merge with the outcome proof-commented; #13503 open for the next
    pass.
  - **Harness re-pin rode along (`5ab5c00`):** plain `attractcheck` had been
    deterministically red on main since a951660 (#13502 re-curled OUTPOST's
    attract veil — 0.82→0.55@22% became 0.9→0.84@14% — but left the
    attractcheck table's `dimFrom`/`dimZero` pins on the old curve; 729/1
    "OUTPOST: the demo dims behind the attract text", reproduced locally on
    this tree matching CI exactly). Harness-only calibration, no
    game-behaviour change, taken under rule 5a: the table pins re-bound to
    the #13495 r3 curve, the `dimZero` mutant mirror follows the new stops
    (the nightly's "demo stops dimming" plant still dies), attractcheck
    730/0. Precedent: #5873 (same stale-anchor pattern, closed).

## Lane state

- No questions filed by this lane this session; nothing blocked, nothing
  waiting. (Open `question` issues #13182/#13170/#13027 belong to other
  lanes — never waited on, per law.)
- **Red main at ship time — freeze was up; this lane waited it out, not
  diagnosed it.** The last DECIDED nightly verdict (13:32Z, run
  53304309648) was the joust/goldentrace/smash mutate legs, already fixed on
  main by a0a3a2a (#13520); studio lane owns it under #13533 and dispatched
  the targeted replay (run 53326014137, `only=` the four labels) which
  decided **success** — freeze lifted, `main-ok` exit 0, merge at 17:52Z.
  The plain-attractcheck red surfaced by THIS PR's static was the stale
  OUTPOST dim anchor above — fixed here under 5a, so main is green on merge.
- Advisory legs red on the PR run, pre-existing, never waited on (rule 3):
  `smoke`/`prsmokes` = papersplay 187/191 — the same four checks as open
  **#13296** (finale quota, night-7 money, mugshot paper), zero overlap with
  this diff; `homebodyqueuecheck` 104/106 identically on main.
- Worktree `retrogames-forge-homebody-scout-r39` detached at `origin/main`
  (3d1436b) after the merge; remote branch deleted; dev server stopped via
  `scripts/devstop.sh` (port 5173); scratch kept at
  `/tmp/forge/scratch/a/20270102-062348/` for the warden's prune.
- **Next session:** HOMEBODY scout cadence is r39 (scout-log). Ruled-out
  lists live in the README `## Honest gaps` (rounds 38–39) — do not re-file:
  tap-order toast naming (BUILT), career rank panel (BUILT #11778),
  free-will gating (CLOSED #11763), bin chore demo-only (by design),
  left-half tap swallow (BUILT #13504). The queued HOMEBODY chrome gap is
  **#13503**. #1712 carries `next`+`parked` — never pick.

## Open questions

None filed by this lane this session (nothing `waiting-jon`).

DEPTH: lane=a work=#13498 peak=85299 compactions=6
