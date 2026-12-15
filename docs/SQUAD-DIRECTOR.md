# SQUAD-DIRECTOR — the planning pass (#7558, brief 4/5)

A **squad** is a goal plus the lanes assigned to it (Jon's plan:
`~/Dev/infra/platforms/forge-squads.md`). The **director** is a hat, not a
lane: one of a squad's builder lanes runs a planning pass every
`replanHours`. It owns the plan. It does not build while planning, and it
will not overrule the critic once there is one (brief 5, unfiled).

Squads do not exist yet — **Jon says when** (#7558). What ships here is the
machinery plus a GRIND CITY dry run, so the hat is ready the day a squad forms.

## Where the state lives

```
~/Dev/forge-squads/<slug>/
  squad.json   — game, label, dir, goalIssue, replanHours, lanes, criticIssue,
                 formed, dryRun, lastPass, passCount
  PLAN.md      — the plan: ONE short file per squad, not an issue thread
                 (the Grind City steer thread carries 995 comments)
```

Outside every repo, on mac-studio: every lane session reads the same copy
without a fetch, and the public repo never carries squad state. **Every squad
session reads `PLAN.md` first.** Fixture/test mode: `--store <dir>` overrides
the root; `--issues` serves a fake GitHub from `<store>/<slug>/issues.json`.

## The pass

```
node scripts/director.mjs status  --game <slug>     # DUE / NOT-DUE — is it time?
node scripts/director.mjs begin   --game <slug> --lane <l>  # take the hat (one director at a time)
node scripts/director.mjs context --game <slug>     # the inputs as one digest
# … the director judges (below) …
node scripts/director.mjs plan    --game <slug> --body-file plan.md
node scripts/director.mjs slice   --game <slug> --lane <l> --quality <q> --area <a> --title "…" [--body-file slice.md]
node scripts/director.mjs record  --game <slug>     # stamp the pass when it completes (lifts the hat)
node scripts/director.mjs end     --game <slug>     # lift the hat without recording (pass abandoned)
```

**The hat (#7806).** A squad lane runs the pass only when `status` says
`DUE`, and `begin` is the lock that makes one-director-at-a-time law: it
refuses when no pass is due or another lane holds a fresh `directing` lock
in the squad store (stale after 2h — a dead session's hat may be taken).
`record` lifts the hat; so does `end`. The session procedure that tells a
squad lane to check is `scripts/LANES.md` step 1a. `pulse --game <slug>`
prints one line for the warden's squad loop — passes, last pass, open
slices, `replan DUE`/`not-due`, the director, and the squad lanes holding no
slice while a replan is not due — and prints nothing at all when the squad
store does not exist (fail-open).

`context` prints exactly the four inputs the pass reads, nothing else: the
goal issue (Jon's words), what merged since the last pass (the squad game's
directory), the open slices with their lane/quality/area, and the critic's
latest gaps **when a critic exists** (it does not yet — the digest says so).
It also lists any open `steer` issue naming the game.

**Judging the gap list:** Jon's direction outranks anything found by
scouting. The gap list is ordered — index 0 is the next slice. A slice that
is polish while the goal's next item is unstarted needs a one-line reason in
the plan's Notes. Breadth (levels, riders, boards) is **counted, not
scored** — the plan reports the counts at every replan, and the baseline runs
must include one run in every level so a new level shows up in front of the
critic the day it lands.

## Slices

A slice is an issue labeled `squad:<slug>` carrying a machine-readable meta
block — the flags to `slice` are the law, the block is stamped for you:

```
<!-- squad-slice
lane: e
quality: tricks-and-combos
area: rails-and-grinding
-->
```

Each slice names **the one quality it targets** (a rubric quality —
skater-animation, board, camera, park, momentum, tricks-and-combos, look,
feedback-effects — or `breadth`), **changes something a player notices**, and
**touches a different area of the code from the other open slices**. The
filing engine refuses at creation time if the lane already holds an open
slice or the area is taken; `npm run directorcheck` re-proves both, live
where a store exists.

## The three invariants (done-when, #7558)

1. A planning pass files **no more than one slice per lane**.
2. **No two open slices name the same code area.**
3. **The pass makes no game-code change** — `scripts/director.mjs` contains
   no filesystem write at all; every byte lands through `lib/squadplan.mjs`'s
   store helpers, rooted at the squad store. `directorcheck` proves the
   write-surface structurally and behaviorally (sandbox pass, byte-identical
   tree) and the refusals with fixtures. Proven able to fail: disabling the
   lane invariant in `checkSliceInvariants` turns it red (three failures).

## Reference clips (setup, once per squad)

The bar for GRIND CITY is **Tony Hawk's Pro Skater, PS2 era** (Jon,
2026-12-14). The director proposes up to four short clips; scored on
qualities (animation, camera, tricks, look, feel), never on likeness. No
copied characters, logos, levels or music.

**This repo is public.** Clips are never committed, attached to an issue or
PR, or copied into the checkout. They live in `~/Dev/forge-reference/<game>/`
on mac-studio (rules in that folder's README). Lanes cannot fetch commercial
footage, so the director proposes what each clip should show and where a
candidate came from; Jon (or studio-infra) supplies the files. The issue gets
the list — what each clip shows and where it came from, nothing more. When Jon
checks one or two and approves, the set is frozen for the run: a `FROZEN`
file with the date in the clip folder, and the squad's goal issue labeled
`waiting-jon` until then.

## Formation (when Jon says so)

```
node scripts/director.mjs init --game <slug> --formed --replan-hours 4 \
    --goal-issue <n> --lanes a,b,c,d [--critic-issue <n>]
```

`init` resolves the game's label and directory from the registry. When
#7557's `forge focus <game> --lanes N` lands, it owns the squad *config*; the
director keeps the *plan* — studio-infra bridges the two at formation (one
word from Jon's plan: the director reads the goal, the plan file, the merged
history and the critic's gaps; `forge focus` assigns the lanes).

## Dry run (#7558's done-when)

```
node scripts/director.mjs dry-run --game grind-city --replan-hours 4 --body-file plan.md
```

No squad, no GitHub calls: store + plan file only. The GRIND CITY dry run
shipped with #7558: its first two gaps are **rails and grinding, then a
second level — Jon's order**. `directorcheck`'s live proof re-checks that
order whenever the store exists.
