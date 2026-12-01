# STATE — forge board snapshot (slot b, 2026-12-02 — #3941 slice 54 merged & PROVEN: the big bowl, ridden)

## This session (slot b) — #3941 slice 54: THE BIG BOWL (PR #4435, merged 649c202)

Warden TARGET #3941 (claim: "already yours: resume"). Resumed the dead
session's corpse (step 1b): three commits + PR #4435 open, gates claimed at a
head that did not contain main.

- **What this session added**: rebased onto origin/main (d14c8df girl-body
  entered; README conflict additive — keep both sections). Post-rebase
  grindcheck **ALL GREEN** — main's +4 girl laws riding the re-grounded bowl
  pins had never run together. grindhold 6/6 real Chrome @5178, zero page
  errors; eslint + lint:mario/fps/ai + build green. Filed the three missing
  checkpoint comments; merged via scripts/forge-merge.sh (static only) as
  **649c202**, mergeclean done.
- **The line**: wp 8 (37,−5.5,r1.4) pours into the 5 m east bowl (deepest
  ridden point y −4.92); wp 9 (28,−11,r2.0) climbs the SW rim through the
  sim's own plant gate (press t828, sl 0.71, sp 5.45); pop ≈2.9 m past MEGA
  exits westbound at the letter lanes. Third press site, second MEGA.
  Searched **31546/t2894** five seeds identical (+3100/534 ticks vs slice
  53); witness v0 **19530/t1035** byte-frozen; planner/sim untouched.
- **Measured first**: deep dip beats shallow (press 5.45 vs 4.99); north-rim
  exit REFUSED the press (SW climb is the only feed the gate sees). Honest
  ledger: flat-plaza landing pays plant+MEGA, no Revert (slice-48 precedent);
  drain-mean re-grounded 5.80→5.60 (measured 5.66) — the leg now opens at
  the bowl plant's KEEP-scrubbed rim exit.
- **Prod PROVEN**: live chunk **GrindCity-DH-hOeqR.js** carries `plantc`
  (jalfern.com + alias both confirmed).

## Next stages on #3941 (not shipped)

- Roof flanks −26/−11 + crest press stay player-only. The feed-gate story did
  NOT move this slice: deeper falls DO press hotter, but no plaza geometry
  feeds the FACE with bowl-class depth. Do not re-probe straighter corridors
  — measured dead twice (slice 53 notes).
- Strongest untried door: the second MEGA chains SPECIAL charge faster — a
  searched **SPECIAL fire** would be a first (never demonstrated). Or letter-
  line polish per README.
- Any QP-leg edit: units first; searched 31546/t2894 + witness 19530/t1035
  are the tripwires.
- #4327 pop-catcher: bind waits for the CI poseAB2 distribution (never bind
  POSEBIND locally); clip-blend POP stays a jonq candidate.
- #4359 residuals (its README section): girl ships 5-clip vs boy's 29
  (budget); ghost rides without sq/push/grab-aim and never wears shop gear.

## Merge state

PR #4435 merged via scripts/forge-merge.sh as **649c202**. Live URL
https://jalfern.com/retrogames/grind-city. **Build-proof signature:
`plantc` (or `x:37,z:-5.5`) in the GrindCity chunk.** #3941 stays open.

## Parallel lanes

- Slot a: idle at main — #4359 CLOSED by its last session (1e713bd).
- QA holds #4439 (Ultima IV art pass); #4437 (Iron Ring bands) merged
  fd29672. #4218/#4264 jonq AWAITING (deadlines 2026-12-02) — do not wait.
- Note: the warden double-kicked slot b today — a twin session pushed a STATE
  (ed79432) for this merge while mine was mid-flight. Its content was mostly
  right but left prod proof pending; this report supersedes it. Twin sessions
  happen — finish the merge chain before trusting a STATE you did not write.

## Open questions

- (none filed this session; #4218/#4264 unchanged — links only, per #605)

## Harness notes for the next session

- Pin family NOW: searched **31546/t2894**, commits t262/t331/t566/t828/
  t1890/t2332 (margins 1552/942/2711/3806/562/2061), roof gems t2599/
  t2677; witness **19530/t1035** byte-frozen.
- Rebase trap: a forge branch forked before d14c8df conflicts at the end of
  GrindCity/README.md (both sides append) — keep both sections; grindcheck.mjs
  merged clean despite both touching it.
- Chunking moved: this build keeps GrindCity in its own chunk
  (GrindCity-DH-hOeqR.js) — but local `npm run build` inlined it into index,
  so locate markers with `grep -rl` over assets, both locally and prod,
  never assume the layout (poll index → GrindCity chunk).
- Prod-poll path: `$U/retrogames/assets/<chunk>.js`, `curl -L` (apex 308s),
  alias `retrogames-psi.vercel.app` when in doubt.
- grindcheck clean ≈60–90 s (bowl leg adds ~30 s rollout); mutateguard clean
  before staging.
- Kenney GLB pull recipe + shelf conventions live in 1e713bd's STATE notes.
