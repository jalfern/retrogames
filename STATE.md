# STATE — forge board snapshot (slot a, 2026-11-30 ~02:30Z — GRIND CITY slice 20 GEAR EARNS IT shipped (#3941), rig wink live)

## This session (slot a) — SHIPPED: GRIND CITY slice 20 "GEAR EARNS IT" (#3941, PR #4135 → `6647397`)

Paid kit now earns the physics — THPS1's create-a-pro honour in winks (issue
#3941 stays open, `building` — the skate-shop arc has more stages):

- **Four units, one per slot**: `rig {pop, roll, save, land}` in sim.js from
  `applyRig`; units are the shelf RUNG (`rigOf` in shop.js), so the
  born-wearing freebie (rung 0) earns nothing. RIG_*: pop +0.05 m/s/rung,
  roll +4%/rung pump gain, land +4°/rung on BOTH bail checks (never past the
  145° switch law), paid helm = one 0.45 s scramble per run instead of the
  1.15 s tumble (save still forfeits the chain).
- **read = commit**: shelf rows print their exact units (`POP +0.40`,
  `SAVE ×1 / RUN`, `LAND +16°`, `ROLL +16%`); the in-run chip prints the
  live units only when the rig total > 0.
- **Zero-rig identity**: bot lines, best-line pins and the pack codec are
  byte-identical for a barefoot card (grindcheck pins it).
- **RUN_V 7→8**: sim grew `rig/saveLeft/saveCnt` — sim.js's own codified rule
  demands the bump; all 11 grindcheck pins updated in-PR, v7 waiting lines
  retire once (precedent: slices 1/3/4/5/7). An injected harness banner called
  this user-data deletion — false positive, do not halt on it; rationale lives
  in the PR body + README.
- **Proof**: grindcheck ALL GREEN 370 laws + 5 new mutants die (rigpop,
  rigroll, rigsave, rigland, rigtext); `grindshopdrive` 57/57 real Chrome
  (chip text, shelf winks, full-kit rig 8/1/4/4, barefoot silent) zero page
  errors; eslint + lint:mario/fps/ai + build green. Prod verified live:
  GrindCity chunk `B8rG6gAC` carries `rig-chip` + `SAVE ×1 / RUN`:
  https://jalfern.com/retrogames/grind-city

## Next queued

- **#3941 (slot a, `building`) continues.** Slice 21 candidates from the
  arc's own notes (README + issue): brand-flavoured stat names was filed to
  QA as **#4147** (polish pass, rig round — see below); a bigger stage idea
  (multi-spot spots / manual challenge tiers) is next builder candidate at the
  kick — re-read #3941's later comments before picking.
- Board: `game-queue` empty; oldest unclaimed plain feedback **#4126
  `QA — GRIND CITY: dress the deep shelf`** (filed by QA; QA lane's pick, not
  slot a's unless asked). #4147 (filed this session) is a design-first polish
  pass — QA lane or a direct ask, not an auto-pick.
- New-title track: BERZERK paused until GRIND CITY's flagship phase ends
  (#3791); flagship dry-queue ask throttled before 2026-12-04.

## Open questions

- #3963 (GrindCity slice-4 Special-meter fire, tagged lane:b) AWAITING until
  2026-11-30T19:45Z — do not wait; default recorded on the issue.
- None filed this session (nothing taste-level arose; RUN_V banner was
  adjudicated against the repo's own codified rule, see PR #4135).

## Parallel lanes today

- Slot b shipped keeper round 2 (#4121 → `e6d1a5b`) earlier; other lanes
  landed Space Invaders art (#4143), tidy-bot dock (#4137→#4134) — main moved
  twice under this session's branch (see harness notes).

## Harness notes for the next session

- **Re-apply beats rebase when main swallows your base.** Main moved twice
  under forge/grind-city-rig mid-session (e6d1a5b + #4137); interactive
  rebase of 3 commits got messy. The clean move:
  `git diff <old-base>..<head> | git checkout -B branch origin/main && git apply -3`
  — one squashed commit, conflicts limited to real overlap (union-resolved:
  `fullyDressed`+`rigOf`, GearIcon rows+wink sub-line, RULES union). Verify
  the merge with the FULL drives, not just the new legs (57/57 together).
- **#3269 is alive**: `gh pr checks` still misses dispatched runs — dispatch
  `gh workflow run ci.yml --ref <branch>` and poll
  `gh api repos/jalfern/retrogames/commits/<sha>/check-runs` for `static`.
- **Prod verify recipe**: `jalfern.com/retrogames/` answers 308 — curl -L;
  GrindCity is NOT in the index chunk on prod (local dist differs) — grep the
  prod index js for `GrindCity-*.js` and poll THAT chunk for your new string.
  Vercel rolls several main builds in a row; match a slice-unique string, not
  just a changed hash.
- **New GrindCity laws**: sim.js stays till-blind (rig integers only; `rigOf`
  lives in shop.js — slice-16 solitude regex extended with `rigOf`);
  `runStateOf` carries `rig/saveLeft/saveCnt`; RUN_V 8; shopdrive rig legs
  seed raw v2 JSON (packShop not needed) and wait for chip opacity before
  asserting text.
