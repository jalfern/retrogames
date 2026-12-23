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
                 formed, dryRun, lastPass, passCount, shelfDryAt, lastSheet
  PLAN.md      — the plan: ONE short file per squad, not an issue thread
                 (the Grind City steer thread carries 995 comments)
```

Outside every repo, on mac-studio: every lane session reads the same copy
without a fetch, and the public repo never carries squad state. **Every squad
session reads `PLAN.md` first.** Fixture/test mode: `--store <dir>` overrides
the root; `--issues` serves a fake GitHub from `<store>/<slug>/issues.json`.

## The pass

```
node scripts/director.mjs status  --game <slug>     # DUE (reason) / NOT-DUE — is it time?
node scripts/director.mjs begin   --game <slug> --lane <l>  # take the hat (one director at a time)
node scripts/director.mjs context --game <slug>     # the inputs as one digest
# … the director judges (below) …
node scripts/director.mjs plan    --game <slug> --body-file plan.md
node scripts/director.mjs slice   --game <slug> --lane <l> --quality <q> --area <a> --run <id> --title "…" [--body-file slice.md]
node scripts/director.mjs record  --game <slug>     # stamp the pass when it completes (lifts the hat)
node scripts/director.mjs end     --game <slug>     # lift the hat without recording (pass abandoned)
node scripts/director.mjs sheet   --game <slug>     # the daily sheet on the goal issue (#8295)
```

**When a replan is due (#8295, #10461 fix 3).** The clock (`lastPass +
replanHours`) **or** a stamped change-trigger: a squad slice merged/
rejected/closed, Jon commented on the goal issue, or a slice added to the
shelf since the last pass. **An unchanged world is not a trigger** — a claim
(a lane picking up its slice) is not a change, and a dry shelf alone no
longer votes due. One pass per trigger: the warden's pulse is the change
watcher — every cycle it diffs the world (open slice ids + the goal issue's
human comment count) against the last recorded pass's signature and stamps
`squad.pendingTriggers`; the first observation stamps the baseline without
triggers. `record` consumes the triggers and stamps the new signature.
`status` prints the reason (`DUE (clock)`, `DUE (trigger slice-left:1)`,
`DUE (clock+trigger …)`). A trigger stamped this tick fires on the next
reader — one pulse cycle of latency.

The shelf count still matters two ways: it starts the `shelfDryAt` wait
window (#8295) — the window squadgate's fallback wait reads — and the stamp
marks the dry **episode** (#9709): `record` does NOT clear it, only a reader
that sees the shelf wet again does. And an empty pass (no slice filed since
the pass began) is counted: `status` reports `passes/day: N today (M empty)`
and the store keeps `emptyPassCount`, so the <10-empty-passes/day law is
readable where step 1a reads. After an empty pass the NEXT replan waits for
a trigger while free lanes go to the squad scout (fix 1) instead of idling.

**The hat (#7806).** A squad lane runs the pass only when `status` says
`DUE`, and `begin` is the lock that makes one-director-at-a-time law: it
refuses when no pass is due or another lane holds a fresh `directing` lock
in the squad store (stale after 2h — a dead session's hat may be taken).
`record` lifts the hat; so does `end`. The session procedure that tells a
squad lane to check is `scripts/LANES.md` step 1a. `pulse --game <slug>`
prints one line for the warden's squad loop — passes, last pass, open
slices, `replan DUE`/`not-due`, the director, and the squad lanes holding no
slice while a replan is not due — and prints nothing at all when the squad
store does not exist (fail-open). When the pulse says `replan DUE` with
`director=none`, the warden logs a `squad-replan:` trigger line: the next
free squad lane runs the director pass.

**The wait rule (#8295, #9709).** A squad lane with no slice of its own does
not drift to the default queue while a replan is merely *pending*: the
warden's first dry-shelf tick stamps `shelfDryAt`, and `squadgate` refuses
the fallback for lanes with a fresh stamp (10-minute warden-pass window, or
`FORGE_FALLBACK_WAIT_MS`) unless they hold the hat themselves. After the
window, the fallback is allowed — a dry shelf must never stall the factory.
The wait is measured from the stamp **once per dry episode** (#9709): a lane
that waited a full warden pass is not re-fenced by the same dry shelf — not
by a re-stamp (the stamp survives an empty `record`), and not by a hat
re-taken inside the episode (the re-take *is* the stall: every answered pass
used to re-arm the fence against the lanes that already waited it out). Only
the shelf changing state — wet again — resets it; the claimant's own hat
still ends its claim, waited or not.

`context` prints the pass's inputs as one digest, in the order #10461's
plan law reads them — **the goal issue first, in Jon's words, including
comments since the last pass; then the gap vs the reference set
(`~/Dev/forge-reference/<slug>/` — play the game beside the sheets; CLIPS.md
maps each clip to the qualities it is the bar for); then the README honest
-gaps list, last — an empty or missing list never ends the plan.** The
operational state follows: the shelf, the plan, what merged since the last
pass, the open slices with their lane/quality/area, the critic's latest gaps
**when a critic exists** (it does not yet — the digest says so), the
saturation state, and any open `steer` issue naming the game. It closes
with the planning law. When the shelf is wet it prints the **filing
target**: `lanes + 1` slices at the next replan — every lane covered plus
one spare, filed `--lane any` (the first lane to free takes it; both #7558
invariants hold — the spare names no lane, so it cannot collide with a
lane's slice, and its area is distinct like any other).

**Planning from the goal and the references (#10461).** The director plans
from Jon's goal and the reference set, not from the README: the sources
read in order — (1) the goal issue in Jon's words, comments since the last
pass included; (2) the gap between the live game and the reference set;
(3) the README honest-gaps list, last. An empty README list never ends the
plan — it is the weakest source, not a veto. Jon's direction still outranks
anything found by scouting, and the gap list stays ordered — index 0 is the
next slice; a slice that is polish while the goal's next item is unstarted
needs a one-line reason in the plan's Notes. Breadth (levels, riders,
boards) is **counted, not scored** — the plan reports the counts at every
replan, and the baseline runs must include one run in every level so a new
level shows up in front of the critic the day it lands.

**Not manufactured (#10461):** every filed slice must satisfy both — a
player would notice the change, and the slice traces to one of the three
sources above (a quality in CLIPS.md's table, a line in the README list,
or Jon's own words). Scouting finds the gap; it does not license
invention.

**Never parked on Jon (#10461).** A squad slice and the goal issue never
take `waiting-jon` from the squad — that label is Jon's ball, not the
squad's parking lot. (The reference-approval freeze in Reference clips and
the saturation freeze — `saturate` LAW 1 — are one-time setup flows, not
planning parks.) A question for Jon goes through `scripts/jonq.mjs ask`
with a default that keeps the lanes building; past the deadline the
default runs and the squad keeps moving.

**Never NIL and wait (#10461).** If a pass truly cannot name a slice, say
so once in the plan with what was looked at, hand the free lanes the squad
scout (the `SQUADSCOUT` kick), and file whatever can be filed — never
record an empty pass and wait for a trigger that may not come.

## Slices

A slice is an issue labeled `squad:<slug>` carrying a machine-readable meta
block — the flags to `slice` are the law, the block is stamped for you:

```
<!-- squad-slice
lane: e
quality: tricks-and-combos
area: rails-and-grinding
run: rail
-->
```

Each slice names **the one quality it targets** (a rubric quality —
skater-animation, board, camera, park, momentum, tricks-and-combos, look,
feedback-effects — or `breadth`), **the recorded run that shows its change**
(#8294 — `--run`: one of the recorder's runs, flat, rail, flip, ramp, line,
or a stream a PR added), **changes something a player notices**, and
**touches a different area of the code from the other open slices**. The
filing engine refuses at creation time if the lane already holds an open
slice, the area is taken, or the slice names no quality or run (#8294: a
slice without both is not filed — the director fixes it first); `npm run
directorcheck` re-proves the refusals, live where a store exists. The one
exception is the spare: `lane: any` (#8295), filed so a fast lane never idles
between replans — see the filing target in `context`. A slice whose change a
picture cannot show may name an evidence class at filing instead of relying
on the canvas pair-leg: `--evidence automated --check <alias>` (#8342/#8459,
the DOM-UI menus) or `--evidence measured --check <alias>` (#8522 item 4, a
slice whose change is a measured number — speed, time to recover, hills
crested — passes on the posted before/after numbers from its pinned check).

The critic then holds the slice to its name (#8522, Jon 2026-12-17 — "that
rule is clearly too strict. Relax it."): **the critic advises more than it
blocks.** It blocks a merge only when something a player sees got **worse** —
a quality reads below its before recording on the slice's named run. BETTER,
SAME and "can't tell" pass with the critic's note attached, so Jon can read
what it thought, and BETTER / SAME / WORSE is recorded on every verdict so
the trend stays visible. A slice that names no run — or a run the recording
does not carry — is judged on the standard recorded runs at the low bar with
the note on the verdict (filing still asks for a quality and a run; a missing
one is a note, not a wall). A slice a player cannot see is still skipped.
Rejections never park work on Jon (#8522 item 3): three rejects move the lane
to another slice and leave the PR open with the verdicts on it — no
`waiting-jon`, no question; Jon is asked only for taste, never to referee
the gate.

## The daily sheet (#8295)

```
node scripts/director.mjs sheet --game <slug>   # once per day, posts to the goal issue
```

The director's standing report to Jon: the last 24 h of merged work in the
squad game's directory (git log on `origin/main`, capped), composed as a
contact sheet image (`scripts/contactsheet.mjs`, #7548) when a dev server and
Chrome are available, posted to the squad's **goal issue** with `gh`. Once a
day, stamped in `squad.json`'s `lastSheet`. It degrades to a text-only
comment (the same lines, no image) when the capture is unavailable — the
sheet never blocks on the screenshot. Fixture mode (`--issues`) composes and
prints but never posts or captures, so `directorcheck` can prove the shape
without touching GitHub.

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
