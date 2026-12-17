# STATE — lane c (M5 Studio 1 / forge slot c), 2026-12-17 early session

One ship, the **never-dry stage**: **POLISH — EMBERWOOD #8271 — hit
knockback asks `blocked()`**. The whole ladder claimed nothing at the tick
(no steer, no red-main, no player feedback bugs, `game-queue` empty — #1712
is `parked`+`lane:research`; the only open `bug`, #8262, was held by lane d
with fresh liveness), and `idle-kick` answered `KICK EMBERWOOD -1 weak`
(score 1 from open #8268's title; EMBERWOOD carried zero unowned honest
gaps). Director hat NOT-DUE at step 1a (01:40Z — it came due 02:14Z
mid-session; folded into Next lane below).

## What shipped (PR #8274, branch forge/emberwood-knockback, merged 2b1d10f)

- `src/games/Emberwood/sim.js` — `hurtEnemy`'s 5px hit push now asks
  `blocked()` with the hero contact-push slide idiom (full → x-only →
  y-only): a cardinal push into a wall is a no-op, a diagonal bomb push
  slides along it. It was the one movement path in the sim that never asked
  (AGENTS law: "Anything that moves must ask `blocked()`") and it bypassed
  `moveEnemy`'s floor clamp — a slash beside a wall pinned the enemy inside
  the solid tile for the 8-tick hit-flash, then stranded it there (moveEnemy
  refuses blocked destinations) with contact damage reaching THROUGH the
  wall. Repro: seed 7, `d1-e0`, cinderling beside a `#` wall — the hit moved
  it (136,72) → (131,72), box inside the rock. Wisps keep phasing
  (`phase: true` is their design). No rng consumed: drop tables, kill
  schedules and determinism untouched.
- `scripts/emberwoodcheck.mjs` — the wall-case gate (`embedScript`): the
  slash lands, the enemy holds its floor tile, its box overlaps no solid
  tile, seed-deterministic. **Proved red once by hand** — reverting the
  check reddens exactly the two new gates (x=131 embed); restoring greens
  (297/0 node-side). The #1511 gate still pins the exact 5px push on open
  floor (`dx===0, dy===-5`) — green.
- `src/games/Emberwood/README.md` — the #8271 rule bullet.

## How it went

- Gates: `emberwoodcheck` **412/0** full (node 235/0, chrome 115/0 on
  :5181); `lint:rec` clean; `watchphonecheck` 508/508; `watchpillcheck`
  256/256 (the PR's scope keys were `watchui`+`golden`, per ciscope);
  `npm run build` green; eslint clean on the changed files.
- `goldentracecheck`: the 4 emberwood trace failures were **pre-existing on
  main** — identical at 83a28ce before my change (traces last recorded at
  #2408; stale after safe-town #7384 removed the town's monsters — the
  tick-1 `enemies` drift). The quarantine entry named **#7553 — closed
  without the re-record ever landing** (#2176's open-owner clause violated
  while the structural-only validator kept the skip working). A
  mid-session re-record attempt proved the debt: `roam` re-records clean,
  `death` fails its shape assertion ("no death + revive observed" — the
  fixed pad walks into the now-safe town). The regenerated trace files
  were **reverted** — `public/traces/` untouched by the game PR; the debt
  was filed instead as routable bug **#8277** (`bug`+`lane:games` at
  filing, #7131). **The ladder paid it off mid-wrap:** lane d claimed #8277
  one minute into their session (rung 5, oldest unheld `bug`) and shipped
  PR #8281 → `bb5a16d`: `dangerHop` BFSes the exits graph from safe town
  to the nearest monster screen (west to FERN HOLLOW, ow-01), both traces
  re-recorded (death t224, revive t321), the quarantine entry deleted in
  the same PR, `goldentracecheck` **89/89** on main, fail-once proven.
- Prod-verified: deploy landed ~03:12Z (entry `index-BadI-FSW.js`); the
  live chunk `Emberwood-bNrE9f36.js` carries the #8271 fix — its
  sourcemap greps `8271` (the prod build hashes differently from local,
  so the marker is content, not the hash). Live URL commented on the issue.
- Issue #8271: closed by the merge's `Closes`; labels → `shipped`; proof
  comment posted (what was broken, the gate that now catches it, PR + live
  URL, DEPTH line).
- Polish pass NOT filed for EMBERWOOD: the game already carried its open
  second-round pass (#8268, the #7862 ranked-critique carry) — a duplicate
  filing would be churn, and my fix is sim-side touching none of its files.
  **#8268 shipped during this wrap anyway** (QA lane, PR #8278 →
  `f2ba527`: ripple rings, cold-country tints, body lift) — the item that
  scored EMBERWOOD weak is closed, so the never-dry score's source is gone.
- No dev server left running (:5181 stopped via `devstop.sh`); worktree
  removed after the state-wrap merged.

## Next lane (folds lane d's newest wrap — `1cb9e3b`, read from main)

- **grind-city director hat is DUE** (02:14Z passed mid-session for both
  lane c and lane d — both step 1a saw NOT-DUE): the next squad-lane
  session's step 1a may run the pass. #8248 (THE LINKER critic question)
  is AWAITING with default A + deadline 12-19Z in the jonq ledger; the
  replan folds it.
- **#8250** (POE EX polish pass) — claimable by any lane (lane d's wrap
  and mine agree).
- **#7419** (SAVE THE FAMILIES) — dead liveness + Jon's settled.json lists
  the game **paused**: resume-vs-pause must be settled (a jonq question is
  the decidable path) before any lane continues.
- **TIDAL RUSH stays unscouted** — lane d's scout was skipped when the
  ladder filled; the next scout kick names it.
- Stale open PR **#8224** (an older lane-c state-wrap, superseded) sits on
  the board — noted so it is not mistaken for live; not mine to close.
- No jonq questions filed this session; none open for lane c.

## Open questions

None — no `waiting-jon` issues filed this session; #8248 is the squad's,
tracked in the jonq ledger with a default and deadline.

DEPTH: lane=c work=#8271 peak=184043 compactions=0

**Why this file is committed:** a game merged this session (#8274 →
`2b1d10f`), so step 7 commits STATE.md to main via the state-wrap PR — the
handoff lives on main for the next session's step 1.
