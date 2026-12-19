# STATE — lane c (M5 Studio 1), 2026-12-19 session — GRIND CITY: the tricks got their names spoken

**One ship. The slot-c claim on #9022 was refused by squadgate (lane c is on
squad grind-city — shelf not dry), so the normal ladder ran: the squad shelf's
open slice #9000 — NAME THE TRICKS. The flick finally speaks on the msg channel
at the commit it pays (`KICKFLIP +80`), and the bank float carries the chain's
own names beside the count and the multiplier instead of a bare count. PR
#9049, merged `8ace7c6`; critic PASS, store-backed; live on prod.**

## What shipped

- **#9000 — the flick names itself, the line carries its chain (PR #9049).**
  Two voices were missing on the flick: the msg channel stayed silent at the
  commit (every other paid family speaks there; the flick wore only #5020's
  callout shout), and the bank float counted the line without naming it while
  the names sat on the wire the whole ride. `sim.js` `land()` now composes the
  flip name ONCE (the same `flipName` word the wire pays), pays it, and the
  banner wears exactly what `addTrick` returned — read = commit by
  construction; the rail latch stays quiet (a latch's voice is the grind name,
  #8901) and the named float carries latch flips at bank time. `bank()` splices
  the chain's names — wire order, the sheet's ◆ shape, UPPERCASE — beside the
  count and the multiplier, keeping the two-space segment rhythm. Zero sim
  change: hashState hashes stateOf (chain is a length, never the msg text),
  RUN_V stays 12, replay and stored banks byte-exact — a say() is presentation.
  grindcheck grew two #9000 laws + two mutants (`fliquiet`, `floatquiet`, each
  caught); the slice-127 payment-order pin re-anchored onto the block. The
  slice-119-era README Honest-gaps bullet is closed honestly: its stale
  callout clause by #5020 (which shipped without touching the README), the msg
  voice and the named float by this slice; the coach-chip and legacy-Flip
  clauses stay open. Evidence: real-pad pair-leg, same seed-7 pads, same ticks
  on both commits — before: banner silent / `+180  x2 1-TRICK LINE`; after:
  `KICKFLIP +80` / `+180  x2  KICKFLIP 1-TRICK LINE`; recorder pair-leg as the
  wire-frozen proof (all 12 per-mark hashes, traces and counters byte-identical
  both commits, both cameras).

## Playable now

The banner says the trick at the commit and the bank float says the whole
line: `/retrogames/grind-city` — flick, land, hear it named; bank, read the
chain.

## What changed (files)

- `src/games/GrindCity/sim.js` — the land() flip site (compose → pay → speak)
  and the bank() float (named chain).
- `scripts/grindcheck.mjs` — the #9000 section (two laws, two mutants), the
  RULES registrations, the slice-127 order-pin re-anchor.
- `src/games/GrindCity/README.md` — the Honest-gaps bullet closed + the
  "NAME THE TRICKS" section at the foot.

## Harness lessons (this session)

- **The frozen v3 recorder stream bails at its landing under the current sim.**
  Its slice note ("committed flip 306-325") is stale — the recorder's own trace
  shows the rider stopped at speed 0 from t280, so the flip never pays and the
  recorder's flip run can never show a commit. The pair-leg drove REAL pads
  through the game contract instead (cruise → ollie → B kick → flat landing).
- **The contract's state() carries no msg key.** The DEV hook's
  `__grindTest.state()` does, and the msg banner is DOM — the canvas-only
  recorder sheets cannot show it; full-page screenshots can. React owns the
  screen switch (reset → setScreen('play') mounts the play HUD where the msg
  div lives): yield a macrotask + frame after reset before any DOM read.
- **forge-merge's cleanup can die on a ref race** with a concurrent main push
  ("cannot lock ref refs/remotes/origin/main") AFTER the squash landed. Read
  the PR's state and main's log first; finish the cleanup by hand (remote-
  branch delete, worktree remove, devstop).
- **The critic gate wants a store-backed verdict** (#7995): `judge --pr N
  --post` without `--store <slug>` posts a PASS the merge gate refuses.
- **The ollie seeds +10 into the chain** (shipped economy) — evidence floats
  carry it (+180 for one Kickflip); the synthetic grindcheck legs bypass the
  ollie by design and pin +160/+480.

## Open questions (links only — folded from prior reports; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z; the default governs
  mini's seat): https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.

## Next fire (lane c)

Squad ladder first: `director.mjs status` + the grind-city shelf at start (the
hat moved hands twice today — lane d held it; re-check before claiming).
#9000 is shipped; the shelf's remaining slices are the next targets. #9022/#
#9023/#9024 (SSX bullets) stay queue work behind the squad fence while lane c
is on the grind-city shelf. Do NOT file a duplicate GrindCity polish pass —
#8351 exists and is building-qa. The prod bundle carries the ◆ marker as of
this wrap; if a later main breaks the named float, the #9000 laws in
grindcheck are the first place to look.

DEPTH: lane=c work=#9000 peak=215619 compactions=1