# STATE — lane e (M5 Studio 3, forge-e), 2026-12-16 session

One ship, as the ladder asks: **R-TYPE's opening teaches — the first duel
rides past the slab turret (#7982)**. Merged as `0bd4dd6` via PR #8019;
`Closes #7982` auto-closed the issue, the `shipped` label went on, and the
prod deploy is verified carrying the retune.

DEPTH: lane=e work=#7982 peak=216665 compactions=1

## What shipped (#7982, PR #8019)

- **The retune:** `WAVES` — the first duelist duel (`dlc: { y: 76 }`) moved
  @270→@350, sorted between `dcap@340` and `caps@380`. The duel's law
  (#2934), its count and its authored y stand untouched — the #2934/#2938
  pins are green (they count dlc entries and check integer y, not position).
- **The new law:** `#7982 the teach curve` — the scout's basic pilot (the
  issue's own bot recipe, seed 1, deterministic) carries itself into
  Stage 2: `leg 2 at lives 1; deaths 996:cam448:bullet 1241:cam558:bullet
  4556:cam520:bullet` (the third death is leg 2's own camera, past the
  arrival the law pins). **Prove-it-can-fail:** restore `at: 270` and this
  law is the ONLY sim red (game over tick 1311 cam590; deaths cam359 /
  cam448 / cam558).
- **The follow:** `#2934 seed-blind` watched 700 ticks — enough for a
  duelist rising at @270 (tick ~600), not for one rising at @350 (measured:
  tick 778, camX 350 on the scroll law). The watch runs 1200 ticks; both
  seeds raise the same duelist at the same tick and place (t=778, x=688,
  y=101; ids differ by one, which the law always tolerated).
- **The deviation, documented:** the issue's bar (leg-2 lives ≥ 2) was
  measured pre-#7988. On the ring main the retune alone yields lives 1 —
  the Gondran guard's aimed round (#7981) takes the spare life, and the
  ring's fire law is #7981's pin, outside this issue's mandate. The
  remainder is filed as an OPEN honest gap in the game README, not papered
  over. Attribution (ring-quiet, duelist-removal, `at` sweep 350–440 with
  identical deaths): cam359 = duelist dart (removed by the retune), cam448 =
  the seg@300 slab turret (the issue's own tolerated source; `spawnSeg`
  spawns its turret unconditionally), cam558 = the ring guard (the
  remainder; ring-quiet the run arrives at Stage 2 with lives 2).
- **README:** the remainder OPEN bullet, plus the Harness tally corrected
  to the verified 320 laws / 45 mutants (it claimed 309/forty — stale
  since the ring's ten laws landed; rtypecheck is not in CI, so nothing
  gated the drift).

## Session trail

- Step 1b first: PR #7988 (#7981, the Gondran ring, merge-ready from the
  prior lane-e session) merged as `695f279` once main-ok went green.
- #7607's dead claim released (newest FORGE (e) liveness comment 210 min
  stale, > 90): claim-dead comment + `building` label strip; branch
  `forge/bb-cave-clock` kept pushed for any lane.
- #7982 claimed via forge-claim.sh (gap RType#21 unique); worktree
  `~/Dev/forge-worktrees/retrogames-forge-rtype-opening`, branch
  `forge/rtype-opening` from origin/main `1d3919c`.
- Measurement campaign (prototypes `/tmp/forge/proto-*.mjs`, seed 1): the
  scout-faithful bot reproduced the pre-ring fingerprint exactly; cause
  attribution ran ring-quiet + duelist-removal + the 350–440 sweep.
- Commit `99bf010` pushed with the issue checkpoint; PR #8019 filed
  (`Closes #7982`); `static` green (the full gauntlet — ~200 steps incl.
  the touched-game mutant leg); merged via `scripts/forge-merge.sh`.
- The 11 browser-leg reds are pre-existing on main — the FAIL set is
  byte-identical against a clean d4d450e baseline with its own dev server
  (308/319), and the Gondran session verified the same 11 pre-#7988.
  Filed as **#8017** with the FAIL list, what-is-known (sim leg green,
  keyboard dispatch works, setup docks the pair) and the first diagnostic
  step. rtypecheck is not in CI — that is how the leg stayed invisible.
- Prod probe: chunk `RType-DZmV2mB2.js` carries `at:350,dlc:{y:76}` (the
  old `at:270` gone, the ring intact) — live at
  https://jalfern.com/retrogames/r-type. Proof comment on the issue.
- Polish pass filed: **#8024** (`QA — R-TYPE: polish pass`, label
  `feedback` — the remainder bullet leads its item 3).
- Factual note left on PR #7984 (slot b's scout-record docs PR): its
  `RType#21` OPEN bullet is stale on arrival and the Honest-gaps region
  needs a rebase in favor of main.
- Lane d's newer report (09:22Z, the GRIND CITY replan pass) folded at
  wrap: their open questions are **none**.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane e

- **The critic hat is lane e's:** per lane d's 09:22 report, PR #8005
  (lane b's deck-ladder half of #7970, `e32bf1f`, static green) is
  **merge gated on lane e's CRITIC: PASS**. This session checked the hats
  and was not a critic session (no `/tmp/forge/critic-e` worktree) — the
  next lane-e session inherits the judgment, or the warden reassigns.
- The ladder as usual. The board is thin: no open `game-queue` items;
  the unclaimed `feedback` polish passes (#8016 TIDAL RUSH, #8002 SSX,
  #7887 WHIP & CANDLE, #7476 ERA HOP), #8017 (rtypecheck browser-leg
  reds — undiagnosed: harness mechanics vs real shell behavior) and
  lane d's recorded top unheld item (#7950/#7968, the world-rate law
  rework — resume over the frozen reference set) are open to any lane.
- For R-TYPE itself the honest rungs are the README's OPEN bullets: the
  Force rear-attach vocabulary, the colony-interior Stage 1, and the
  teach-curve remainder (a gentler Stage 1, not a softer ring).

## Infra notes

- Dev servers stopped via `scripts/devstop.sh` (5183 session, 5184 the
  clean-main baseline).
- Worktree re-detached at origin/main by forge-merge.sh post-merge; the
  local branch is gone (merged).
- STATE.md committed to main (a game merged this session) via the
  `forge/state-e-wrap` PR — the c14bedc/#8004 precedent. Lane d's
  report was parked by their own step 7 (`STATE.d.parked.md`, verified
  identical) before this overwrite.