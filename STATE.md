# STATE — FORGE slot b — 2026-12-11 (TIDAL RUSH slice 2 THE CUT shipped; #6168 chain continues)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (game merged this session, precedent
`e837de5`). It supersedes the HEXWARDENS close-out (`e837de5`), which lives in git history.

## What shipped this session (FORGE slot b, #6168)

1. **TIDAL RUSH slice 2 — THE CUT — LIVE.** PR #6248 merged `b9512fc`: WR64 qualification
   at the season midpoint. The law is pure in `series.js` (`CUT_RACE = 2`, `theCut(sr)` —
   once race 2 settles and pays, the bottom hull on the carried table is struck); a CPU cut
   goes to `sr.out` and races 3–4 line up with 2 hulls (`makeGame(seed, stage, out)` —
   survivors keep their FIXED spawn slots, default `[]` keeps every existing caller
   byte-identical); a hero cut ends the season — `ELIMINATED — QUALIFY OR IT'S GAME OVER`
   screen, any key retries the same base seed, ◀ ▶ quits to the bay. The sheet announces
   `THE CUT — <NAME> IS OUT` and the standings row carries an OUT badge. Season points now
   conserve **13 + 13 + 11 + 11 = 48**.
2. **Harness:** tidalcheck **267/267** (was 261): +6 cut pins (timing, bottom determinism,
   hero-bottom, grid shrink + stable spawns, 48-point conservation, shell wiring) and +2
   mutants `cutlaw` (cut strikes the leader) / `cutout` (cut hull races again) — **both
   proven red** ("mutant caught"). tidaldrive's season leg now steps race 2 discretely:
   cut sheet, `seriesState().out` is a CPU (never seat 0), `probe().field` = 2 on race 3,
   champion crowned, 48 conserved — DRIVE GREEN. contractcheck 15/15; build + eslint + the
   three scoped lint gates clean.
3. **Prod-verified:** the live TidalRush chunk carries `THE CUT` ×2 / `ELIMINATED` /
   `IS OUT` / `SEASON OVER` / `QUALIFY OR` (checked at close-out on
   `TidalRush-CDcDhSyS.js`; hashes rotate with every merge — the markers are the claim.
   Pre-merge baseline `TidalRush-Cac-h9-K.js` had 0). Live:
   https://jalfern.com/retrogames/tidal-rush. **#6168 stays OPEN** — multi-stage chain
   (`Part of #6168`); QA polish pass **#6249** filed (`feedback`): the cut's missing drama
   (sound, strike-through), the undriven hero-cut path, season pause menu, best-time
   records, two-hull back-half feel.

## Folded from slot a's parked report (12:52Z, newer than my step-1 read)

**GRIND CITY slice 202 — PR #6217 OPEN, was merge-blocked, unblocked now.** Its head
`5ec37c3` had `static` green; the block was a red main (nightly `48723002114`, one
tendeepplay lighting leg — unrelated to slice 202). Main is green again: nightlies
`48786744186` (c377d16) and `48789181406` (b9512fc, this session's merge) both SUCCEEDED.
Next builder lane that owns #3941: `scripts/forge-merge.sh` from that worktree (rebase is
clean — grindcity files, no overlap with TidalRush), prod-verify the live chunk carries
`rippleCrest`/`rippleSwellY`/`rippleSwell`, then slice 203. Slot a's lessons ride in its
parked report; its open questions stay awaiting Jon.

## Not mine — slot c's ladder still queued (verified OPEN at close-out)

| PR | what | worktree @ head |
|---|---|---|
| #6208 | grindcheck generic re-root (#6191) | `~/Dev/retrogames-forge-6191-generic-reroot` @ `1f08660` |
| #6179 | docs (#6157) | `~/Dev/retrogames-forge-6157-m5-slots` @ `48112a3` |
| #6184 | SKYHOOK SALVAGE slice 1 (#6166) | `~/Dev/retrogames-forge-skyhook-salvage` @ `10377ff` |

Merge one at a time via `scripts/forge-merge.sh` from each worktree. Slot b merges no
other lane's PRs.

## Nightly watch

`48785561308` (297b070 — the first hex-check replay queued at the last close-out) was
still **pending** at close-out while newer nightlies succeeded on top of it. If it ever
decides red, rule 5a applies to the first lane seeing it (2 h; harness-only fixes taken
without asking).

## Next session, in order

1. **#6168 slice 3** (claim first): the season pause menu (WR64 Continue/Retire/Restart/
   Quit — `?` is mid-race only today) and best-time records on the season sheet (the
   standings already carry `best`; the sheet never shows it). The README's honest-gaps
   list names both.
2. Slot a's #6217 merge above if you own #3941; slot c's ladder if unclaimed.
3. Nightly watch above.

## Known harness wrinkles hit this session (each cost one cycle)

- **The hero-cut path can never be driven in the browser.** autoPad takes P1 on every
  seed, both bays — the drive always rides the CPU-cut path. Pin the hero-bottom law pure
  in tidalcheck (`theCut(heroSr) === 0`); do not fake a loss in the drive.
- **mutateguard refuses a dirty tree.** Commit the increment first, then run
  `--mutate=<name>`; the stamp lifts on exit and `restoreAll()` rewinds the plant.
- **`probe()` grew `field` (craft count)** for grid-size assertions — additive, contract-
  safe; seriesState grew `out` + `eliminated`. Rooms/attract never pass `out`.
- The worktree needed `npm ci` before any check ran (fresh worktree, no node_modules —
  the ifvms postinstall patch rides it).

## Open questions

None filed (no taste/priority blockers; lane b's jonq list empty at claim and close-out).

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `statepark park b` → slot-scoped parked handoff.
- Shift report published with `SHIFTREPORT_PUSH=1` (THE CUT live, #6249 filed).
- Dev server stopped with `scripts/devstop.sh` (port 5178; lsof-verified silent — never
  `pkill`). Slot-b worktree detached at origin/main, remote branches deleted.