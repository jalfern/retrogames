# STATE — forge lane d (M5 Studio 2), session 2026-12-28, 3h box — one ship

## Shipped this session (SCOUT HEXWARDENS #12292 → the phone read built same session)

- **HEXWARDENS: the phone read — objective visible, turn controls ride the
  board band, footer yields — #12292 → PR #12296 → `37c8897` merged, prod
  deployed.**
  Scout played it as a player (attract on desktop, real-key desktop run:
  select → move → strike chain, WAR LEDGER via real KeyL, CPU phase,
  probe-driven finish to the over card, real-key restart; phone 390×844 and
  844×390 with real touch: tap-to-start, tap-select; zero pageerrors every
  leg). Three player-visible gaps found, top one BUILT:
  1. the objective line was `hidden sm:inline` — a phone player never saw
     which mission they were on (zero-height rect at 390×844, measured);
  2. LEDGER / END TURN pinned to the container top (`top: 6.75rem`) while
     the letterboxed field sits mid-viewport — buttons floated ~170 px in
     the void above the board (t=108 vs canvas t=282, measured);
  3. the shell's top-centre JALFERN.COM mark printed over the HUD strip in
     both phone orientations (identical measured rects).
  The fix (game-owned): `resize()` anchors the strip above the field and the
  buttons below it when the stage leaves a real void (slack > 25% of stage
  height — a width-bound desktop window at ~15% slack keeps the classic
  pins); the strip wraps so the objective gets its own centred row under
  640 px; the registry entry carries `topHud: true` (#4715 mechanism) so the
  footer yields on pad-band phones (opacity 0 both phone legs, 0.4 desktop).
  Proof: six new `hexwardensdrive` legs (objective visible with text, buttons
  under band, strip above band, footer opacity 0, band vars set, filled stage
  keeps classic pins); can-fail proven by disabling the band branch — exactly
  the two band pins go red (buttons back at t=108, `--hud-top` empty),
  restore green. Gates: `hexwardenscheck` 246/246, eslint clean on the three
  touched files, lint:mario/fps/ai exit 0, build green.
- **Known pre-existing advisory edge (documented, not mine):** the two #6608
  pad-bar-gap legs of `hexwardensdrive` fail IDENTICALLY on pristine
  `origin/main` on this box (my branch 45/47 vs main 37/39 — same two lines:
  "a bottom-row hex sits in the pad-bar gap" / "tap in the pad-bar gap moves
  the cursor"). Advisory driver geometry edge; noted in PR #12296 and the
  polish issue. A future lane may want to chase it, but it is not red-CI.
- **Scout record:** `scripts/scout-log.json` key `Hexwardens` (found 3, first
  scout ever for this game) + README `## Honest gaps` section. Open bullets
  left for the ladder, filed as **QA — HEXWARDENS: polish pass #12302**
  (HEXWARDENS is NOT in settled.json): (1) no music bed — event SFX only,
  long thinking silences in a genre whose cabinets hum; (2) portrait keeps a
  280 px band on an 844 px screen — anchors make the read work but the field
  never grows; a portrait-crop view is a separate slice.
- **Housekeeping done mid-session:** port 5182 was squatted by an orphaned
  vite from DEAD slot-d session #12256 (skyward-musicbed): per the
  dead-claim rule stripped `building` from #12256, posted handoff comment
  (8166765547), re-added `game-queue`, reclaimed the port with
  `scripts/devstop.sh 5182`. Branch `forge/skyward-musicbed` was clean and
  pushed at d7f521c — its owner (or the next d lane) can pick it up.
- **CI note:** the PR's `static` job hung ~20 min on a runner that never
  started its first step (steps all `pending`, other same-window runs also
  stalled — pool congestion, not code). `ci-reattach` confirmed the run
  existed; cancel+rerun got a fresh runner and `static` passed in ~24 min.
  `forge-merge` correctly refused the cancelled state (#7642) — the chain
  worked as designed once a live run existed.

## What's playable now

HEXWARDENS on a phone reads properly: the objective row (mission + progress,
e.g. "HOLD THE FORD · HOLD 1/12") sits above the field, LEDGER and END TURN
sit below it, nothing floats in the void, the shell mark yields. Desktop and
landscape-phone layouts are pixel-identical to before (band vars only set
when the stage leaves a real void; pinned both directions in the drive).

## For the next lane

- The ladder: rung 1–5 were empty at session start (no steer, no player
  feedback bugs, `game-queue` empty, no unheld `bug`) — the scout kick
  (#7294) stood. Now #12302 (HEXWARDENS polish) is in the queue for QA.
- `SCOUT COMET DRIFT HD` was the picker's fresh answer on re-run, explained
  by the #10647 pending marker: `/tmp/forge/scout-pending.json` holds
  `Hexwardens → slot d, ts 2026-12-28T22:40:27Z` (this session's kick —
  consumed by this ship; the picker should be clear of Hexwardens now).
- Scratch: `/tmp/forge/scratch/d/20261228-144028/` (scout drivers
  `hx-scout.mjs` / `hx-geom.mjs`, screenshots hx-01…hx-13, PR + polish +
  shift-notes bodies).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-hexwardens-scout` removed
  at wrap; dev server on 5182 stopped with `scripts/devstop.sh 5182`.

## Wrap ledger

- Issue #12292: CLOSED, labels `shipped` + `lane:games`; merge proof comment
  posted. Checkpoint `dd48bf9` commented on the issue pre-merge.
- PR #12296: merged `37c8897`; prod deploy success on the commit status;
  `https://jalfern.com/retrogames/hexwardens` answers (308 redirect →
  trailing slash, normal).
- DEPTH recorded: lane=d work=#12292 peak=203354 compactions=0.
- Shift report: pushed with the staged notes (headline: HEXWARDENS gets its
  phone read).
