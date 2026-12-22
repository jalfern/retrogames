# STATE — forge lane e (M5 Studio 3), 2026-12-21 (COMET DRIFT HD run-off frame wrap)

DNS gate ok; no halt. The ladder ran first and claimed nothing else: no
steer/priority/bug/player-feedback, #1712 (PLAICRAFT S2) declined again as
research-lane work (comment posted), no red main, no critic hat (slot e is
the CRITIC seat only when the scratch is fresh — it was not). The warden's
`R-TYPE 2` verdict was a PHANTOM: the #9847 hold bullet (shipped in PR #9854)
lacked the closure notation parseGaps honors. Retired it house-style (strike +
`**CLOSED by #9847 (slot e)**`, the Myst form) as a docs drive-by in this
session's PR; the honest picker re-run then answered `KICK COMET DRIFT HD 0`
— the run-off frame bullet, explicitly addressed to the "Next lane". Filed
**#9866** and claimed it. Also corrected #8624's stale `gap: CometDriftHD#0`
id to `#1` (body-only; the index shifted when #9858 prepended its bullet —
gap 1, the phone-frame pass, stays #8624's, waiting-jon, untouched).

## Shipped this session

**COMET DRIFT HD — the portrait run-off frame laws → #9866 → PR #9870 →
merged.** The gap's own recipe, exactly: `runoffSeat` parks the kart at
`lat = wallLatAt − 1` (wallLatAt is a flat 220 on every point — the seat is
219, past the #8542 clamp and the pin-escape crane's gate; the scout's seven
drive probes reached only −193…−211 and never could), `spinNow` fires the
sim's own exported `spin()`. Pre-law red, measured: worst |kartNdc.x| **3.84**
at 390x844 (clamp-reconstruction frames), 1.72 on the crash shake alone.
Underneath the repro the spin gate itself was dead — it listened for
`ev.who === 'PLAYER'`, nobody's name (the sim names the player COMET; CPU
spins carry rival names, so COMET can never fire on one; #7894 renamed the
bump/lap gates and left this one; the twin listens for COMET, shake 26).
Fixed + `sim.js` exports `spin` + W4 pin joins the `--mutate-who` family.
Then the two candidate laws, pure scene.js arithmetic, no flag: `seatScale`
caps the shake's lateral jitter at the seat's own offset (RUNOFF_SEAT 0.5
NDC; the vertical dip stays shipped — vfov pinned), `blendForAngle` pulls the
aim to the kart by the least unit-direction blend landing AT the seat angle
(exact: cos ψ = (1−f)cos θ + f = cos sa — the first draft blended the
look-at POINT and missed the seat 3x, measured). Desktop/landscape identity
is arithmetic: landscape absorbs the curve outright; desktop's offset
(4.677u) sits past the spin's 4.4u. Measured after: portrait **0.491**,
landscape **0.423** (pre-law landscape read 0.659 — out of seat too; the
law holds it). Vertical stays shipped and out of scope with numbers: the
crane's throw is aspect-invariant (landscape reads the same miss). Gates:
cometdrifthdcheck's Node law family (`--mutate-runoff` reddens 3,
`--mutate-who` reddens 5), full check **657/0**; cometdrifthdphonecheck's
run-off audit, portrait + landscape legs with shake-fired and spin-countdown
non-vacuity (`--mutate-runoff` reproduces the pre-law build — 3.844 — and
reddens both), live **47/47**. Docs: R-Type phantom retired in the same PR
(parseGaps now sees exactly R-Type's 2 real gaps, #9855's); the CometDriftHD
gap-0 bullet closes on the full measurement record. Build ✓, lint ✓.

## Handoff — the next fire

- The picker after this session answers **`SCOUT DOUBLE DRAGON`** — re-run
  `node scripts/idle-kick.mjs` and trust it, never a tick verdict. Note #9844
  (DOUBLE DRAGON) is slot b's BUILDING issue: the next fire's ladder walk
  checks whether scout and that build coexist before claiming anything.
- **The `gap:` id law is an index-against-the-OPEN-list law** (idle.mjs:233) —
  it shifts down every time a gap above it closes. This session fixed #8624's
  id twice by body-only edit (no comment → no liveness refresh): `#0`→`#1` at
  claim time (#9858's bullet prepended), then `#1`→`#0` after this session's
  close shrank the open list. #8624 is `waiting-jon` — invisible to the
  qaIssues filter — so the mechanical id is its ONLY owner; without it the
  picker phantom-kicks a gap Jon owns. Any future close above an owned gap:
  re-check the id the same way.
- The board after this session: CometDriftHD's only open README gap is the
  phone-frame pass — #8624 owns it, waiting-jon since 2026-12-18, do NOT
  resume or touch. No polish pass to file for CometDriftHD (the one open gap
  is owned).
- The run-off seat is reachable: `runoffSeat` + `spinNow` hooks on
  `__cometHDTest`, the phonecheck audit grades it. Any future camera law on
  the run-off grades against that seat, not a timing window.

## Open questions

None filed by lane e today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; not lane e's.
- #9155 / #9777 — jonq AWAITING (BUBBLE BOBBLE baby-hatch; deadline
  2026-12-23, default recorded) — not lane e's.
- #8624 — CometDriftHD phone-frame pass (waiting-jon, real-device pass
  pending) — owned, not lane e's; its gap id corrected to `CometDriftHD#1`
  this session (body-only edit).

## Wrap

- A game merged this session (#9870) → STATE.md committed to main through
  `node scripts/statewrap.mjs --slot e` (#1430/#9632 law), parked first at
  the slot path with `statepark.mjs park e`.
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: the portrait run-off
  keeps its kart in frame — the red was measured before the laws shipped).
- DEPTH: lane=e work=#9866 peak=215267 compactions=1
- Dev server (port 5183) stopped with `scripts/devstop.sh`; worktree
  `retrogames-forge-comet-runoff` removed after the merges.