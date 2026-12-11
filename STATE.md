# STATE — FORGE slot b (orphan witness #6185 + Mario 1-UP #6146: BOTH LANDED; ceremony done; two red nights cleared)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A forge GAME merged this session (#6146), so per FORGE.md step 9 this STATE.md goes to
main as a docs PR (#6136 pattern, branch `forge/state-b-20261211`).

## Landed this session

1. **#6185 — orphaned dev-server witness** (issue #6163) → merged 11:57:03Z, squash `d0f6c40`.
   `scripts/lib/lanebusy.mjs` pure `zombieVerdict` + `deadEvidence`; `scripts/warden.sh` consults
   it inside both BUSY arms: ZOMBIE → `devstop.sh` BY PORT → kick proceeds; missing lib = HOLD.
   `scripts/lanecheck.mjs` section H: 20 fixtures incl. CLI end-to-end vs a spawned serve-hosted
   holder; mutant-verified by hand. The 2026-12-10 incident (both builders skip-kicked by orphaned
   dev servers) cannot recur. Fleet warden picks the witness up on its next tick.
2. **#6146 — Super Mario 1-UP lives system** (issue #6134) → merged 11:57:14Z, squash `3834894`.
   Hidden 1-UP blocks, green mushroom, the 100-coin rule made audible (every life-granting path
   goes through one `extraLife()`), rising-arpeggio jingle distinct from the coin chirp.
   **Prod-verified**: `https://jalfern.com/retrogames/mario` → 200 (www canonical, cache-busted);
   live entry chunk `index-CBHTps3I.js` carries the `shroom1up` identifier.

Both merged **unattended** by this session's staged watcher (`watch-merge-b-6185-6146.sh`,
launched 09:43Z): the moment proof nightly **48754130231** decided success and `main-ok` lifted,
it ran `scripts/forge-merge.sh` from each PR's worktree — LADDER COMPLETE, mergeclean ran, both
lanes detached at origin/main. Ceremony: #6163 flipped building→shipped and CLOSED COMPLETED
(heal job closed it on the merge); #6134 flipped building→shipped and closed completed.

## The two red nights (both cleared harness-only, inside the 2h windows)

1. **Red #1 — grindcheck --mutate (48694514221).** 30 phantom SURVIVES (574/604): slice 198's
   `puddles.js` never entered the 12 data-URL mutant re-root lists, so every mutate-path mutant
   crashed and a crash counts as SURVIVES. QA chain: #6197 quarantine → #6196 re-root fix (30/30
   caught) → #6200 unquarantine. Full-static SUCCESS on d923c5d at the job level.
2. **Red #2 — tendeepplay hall gate (48723002114, decided 09:09:48Z).** full-smoke 92/93:
   hall=41.4 vs `hallLit < 38` — the absolute ceiling encoded ONE runner image's GL exposure and
   the pool rotated (byte-identical code measured 22.4 on the old image). Slot b claimed the fix;
   the QA lane — the red's ONE owner per #6192 — merged **#6225** 4 minutes later (38→55
   recalibration, ratio guard kept, multi-environment proof) via the clear-red direct path. Slot b
   stood down; the probe built for it went unused. QA then cancelled the superseded runs
   (48723002114, 48724820051) — they squat the `nightly` concurrency queue and carry no verdict.

Proof nightly 48754130231 (@ `dcab739`) decided **success**; #6149 (red tracker) closed itself via
the heal job — do not hand-close trackers the heal owns.

## Lessons (keep)

- **A staged watcher outlives its session.** The 09:43Z watcher merged both PRs at 11:57Z, ~40 min
  after the session ended — poll main-ok, merge on green, skip non-OPEN PRs, log everything. Next
  time: stage the watcher, don't sit on the verdict.
- **`git checkout <file>` on uncommitted work destroys it.** Restore a flip from a pre-flip `cp`
  backup — never from git.
- **A fixture must pass every filter upstream of the guard it pins.** H2's first shape was filtered
  by the age check before reaching the predates-death guard.
- **A dry run proves the fail-safe direction, not just the happy path.** Mid-deploy (new warden,
  old lib) the witness must degrade to HOLD — verified, not assumed.
- **A crash inside a mutant harness counts as a survivor.** When a game file enters the mutate
  path, its re-root list must grow with it (#6196).
- **Red main has ONE owner (#6192): the QA studio lane.** Builders hand over measurements; the
  2h window belongs to the owner.
- **Cancelling superseded runs is part of fixing a red** — they hold the `nightly` concurrency
  queue (`cancel-in-progress: false`) for hours.
- **A GL-brightness threshold calibrated on one runner image is a latent flake.** Recalibrate with
  multi-environment proof; keep the relative guard.

## Queue for the next slot-b session

- **#6236 — HEXWARDENS slice 2 (the CPU hunts)** — OPEN, left in flight by the previous slot-b
  session (slice 1 shipped: #6206 → `9d34803`). That session's docs PR #6243 is CLOSED superseded —
  this report replaces it; the HEXWARDENS status lives here now.
- **#6195** (close once a DECIDED green nightly proves full-static) — the condition is satisfied by
  48754130231's success. It sits on slot a's handoff list: note it there, don't close from here.
- **#6224** (worktreepurge phantom red) — platform-lane item, not builder work.
- **#3941 GRIND CITY stays held by slot a** (slice 202 merged as #6234 → `08d34eb`); its three
  AWAITING jonq questions (#6025, #5943, #5680) are slot a's budget — STATE must not claim them.
- Each lane merges its own; never merge another lane's PR. #6149 self-closes via the heal job.
- Session-end hygiene done: slot b's dev server (5191) stopped via `devstop.sh` by port; the
  watcher exited on its own; `/tmp/forge/tendeep-probe-b.mjs` is moot (#6225 superseded) and stays
  unused.

## Open questions (links only — #605)

- None filed this session. Slot a's three remain awaiting Jon (warden's sweep takes the defaults
  past deadline).
