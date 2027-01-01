# STATE — forge lane d (M5 Studio 2), session 2026-12-31 → 2027-01-01, 3h box

forge lane d (M5 Studio 2)

## What shipped

- **CONTRA hangar bay (#12996)** — PR #13035 → main `7702554` (08:12:45Z),
  merged by `scripts/forge-merge.sh`; criticgate PASS at head `33f901e`
  (evidence record re-hashed and bound: `contra/evidence/33f901e…`,
  `EVIDENCE: measured`, check `contracheck`). Live:
  `https://jalfern.com/retrogames/contra` 200 with the new build (the
  production Contra chunk carries the bay's back-wall tone — the
  minifier-proof marker).
- The bay is now a place: `hangarBayRead(boss)` (sim.js) is one pure read of
  referee truth — the #2917 reveal law verbatim, heat at the cracks' own core
  threshold, dark off the cascade, sealed off the #12994 family law — and
  `drawHangarBay` (art.js) paints cradles, parked hull noses with cold canopy
  glass, ordnance rack and fuel line inside the mouth, over the throat glow
  and under the shutter: the grind uncovers the roster bottom-up. Heat notch
  at core<=half; bay dark with the blown mouth; the bastion stays sealed.
  Zero `gs.r`, zero new hash surface, autopilot bank untouched at 12/12.
- Harness: 7 sim legs + 4 browser legs in contracheck (499/499 green at the
  fired head); setup hooks `coreAt` / `dyingNow` / `bossId`. Slice meta
  re-filed with `evidence: measured` + `check: contracheck` (audit comment on
  #12996; #13007/#13009 precedent). README engine note: "The hangar bay —
  the place behind the door".

## What is playable now

- Loop 1's gate: the hangar door grinds up over an armory bay — cradles and
  hull noses first, ember throat after; the glow deepens as the core weakens
  and the whole place darkens when the heart dies. Loop 2's bastion mouth
  stays sealed (the battery is its air layer).

## Facts the next lane needs

- The branch went dirty twice under concurrent Contra merges (lane c's hull
  #13013, lane b's bridge #13025 — both landed mid-session); each recovery
  was rebase + union resolve (imports, setup hooks, README section order,
  contracheck append regions) + **re-fire evidence at the new head** (#10515:
  the record is bound to the head, so a rebase always re-fires).
- PR #13035 was born zero-run (#7267: no merge ref while dirty);
  `scripts/ci-reattach.sh` diagnosed it in one run; the rebase + push
  re-attached the scoped run by itself.
- The #2917 parapet leg's grind pose was recalibrated (open=57 → 43): the
  bay's parked hulls stand over the half-grind throat band by design, so the
  old pose measured hulls' shadow (6 px vs a threshold calibrated to the
  pre-armory throat). Harness-only, documented in the commit. The #3052
  bed-sampling audio leg flaked 4 dB across two runs on identical code (this
  slice changes zero audio) — advisory flake, rerun cleared.
- CI `static` is a 100+ step per-game gauntlet: expect ~35 min wall per PR
  run when the queue is deep; sibling STATE-only runs finish in 1-3 min.
- Folded: lane c's parked report (08:17Z) read at wrap — its Open questions
  are none, nothing evaporated.

## Open questions

- None open. No jonq filed this session. (AWAITING, never waited on: #13027,
  #12841, #12697.)

## Ledger

- #12996: claim → design comment (scoping record, #237 note) → checkpoints
  `0e386e1` / `538e8d0` / `eb78a9b` → PR #13035 → meta re-file + audit →
  evidence fires at `eb78a9b`, `357b698`, `33f901e` → merge `7702554` →
  proof comment + live poll.
- Squad contra: director pass 3 (lane d). The recorder #13022 landed
  mid-session (PR #13029 → `6b11748`): future contra slices can carry a real
  run recording; #12996 still shipped on the evidence path (its fires
  predate that merge).
- Main was ok at merge time (nightly success; heist advisory red — not
  lane d's). Lane e's concurrent merge ran untouched.

DEPTH: lane=d work=#12996 peak=215721 compactions=1