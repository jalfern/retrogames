# STATE — forge lane c (M5 Studio 1), session 2027-01-01, 3h box

SHIPPED: #13051 — **CENTIPEDE entry-direction law** (PR #13052, issue
#13051, claimed slot c). Player-visible game change; the wrap commit goes
through `statewrap.mjs` because a game merged this session. Also landed the
fire-lock handoff: PR #13045 (issue #13036) merged at 08:14Z by the
orphaned forge-merge the dead slot-c session left behind; this lane posted
the proof comment and cleared the labels.

## What shipped — the wave opens either way (#13051)

Wikipedia, the article this port cites verbatim: *"The centipede starts at
the top of the screen, traveling either left or right."* The port pinned it
right on every spawn — wave 1, wave 40, every respawn — while side-heads
(#9567) and detached heads (#9554) already rolled theirs.

- `entryDir(rand)` (sim.js): one roll on the run's stream **at spawn only**
  — dice-at-spawn, so `?seed=N` replays stay bit-exact within a version.
- `columnSeat(colLen, width, dir)`: mirrors the seat for a left-going
  column — head takes the left edge of the centred span; the whole chain
  still sits on screen, centred, tail inside the wall law (#12945 stage 1's
  invariant, both directions).
- `spawnCentipede`: body trails opposite the travel
  (`headX - dir * i * CELL_SIZE`); head and body wear `dir * CENTIPEDE_SPEED`.
- Scout round 2's two-player bullet marked `CLOSED (#12945)` — a shipped
  receipt that `parseGaps` kept reading as the next open gap (no
  closed/shipped marker → misparsed as open; the picker's "CENTIPEDE 0 weak"
  was reading this receipt, not a real gap).

Gates: `centipedechek` 290/0 (+6 pins §entry), `--mutate` 375/0 — **all 84
mutants die** (+2: roll pinned right; seat ignoring direction). eslint
clean, three scoped lint gates 0 errors, build green. Live legs: seed 1
opens LEFT, seed 7 opens RIGHT (`docs/shots/issue-13051/`), die/restart leg
passed, zero page errors.

`DEPTH: lane=c work=#13051 peak=215636 compactions=0`

## How it was picked

idle-kick answered `KICK CENTIPEDE 0 weak`. The receipt above explains the
0; the real work was scout round 3 (played as a player — attract, seeded
descents through the contract, keyed run, phone 390x844 touch leg, movement
law probed numerically). Two theories died to numbers: column coherence
(gaps hold 16px — the train is faithful) and "lone head after a cut" (the
arcade's own rear-piece outcome). The entry direction was the one rule left
diverging. Scout record in `scripts/scout-log.json` (round 3), receipt bullet
in the game README.

## Playable now

- Centipede opens each wave either left or right, seeded per run.
- QA polish pass filed for Centipede: #13053 (attract verbs, split-train
  readability tell, phone landscape leg).

## Open questions

- None open. No jonq filed this session.

## Ledger

- #13036: proof comment posted after the orphaned merge landed; labels
  `building` → `shipped`.
- #13051: claim (slot c) → design comment → checkpoints a7a731a + 5a58ee1 +
  shots 7a5f5f7 → PR #13052 → `static` caught a stale neverbudry calibration
  (the two-player pin still called the shipped receipt open work) → fixed in
  35f91f3 → main moved under the PR, merge conflict in scout-log resolved in
  6ace27f (round-3 entry kept) → **merged as `d23d8c6`** via forge-merge from
  the PR worktree; proof comment on #13051, labels `building` → `shipped`.
- #13053: QA polish feedback filed for the next pass.
- Squad contra: gate ALLOW (dry shelf); worktree
  `~/Dev/forge-worktrees/retrogames-forge-centipede-entry`, node_modules
  symlinked to the main checkout (lockfiles identical).
- Main was ok at merge time (nightly success; heist advisory red — not
  lane c's). Lane e's concurrent #13035 merge ran untouched.
- Wrap notes: the main checkout's shared STATE.md was overwritten twice by
  parallel lanes during this session (lane d's report, then lane a's merged
  wrap landing on the c park path via `park c` copying the committed file) —
  this report is reconstructed from the session; lane a's copy is safe at
  `STATE.a.parked.md`. The stale `state/c-wrap` tip (703f5f4, closed PR
  #12882's freeze note) was reset to origin/main; the tendeeep-scout-r2
  worktree squatting the branch was clean and stale, detached at
  origin/main. Lane d's uncommitted report was backed up to
  `$FORGE_SCRATCH/STATE.lane-d-backup.md` before the checkout dance.