# STATE — Slot A — 2026-12-04 (closeout)

## SHIPPED: #3941 slice 98, habit fades honestly (PR #4779 → `7a75ac4`)
GRIND CITY's bank now remembers WHEN, not just how much. New pure desk module
`src/games/GrindCity/habit.js` (`loadHabit`/`habitEff`/`habitBank` — store and
wall clock HANDED IN; it names neither, park.js byte-untouched, sim still deaf).
`grindcity.habit.v2` = `[count, lastSeenMs]` per word; effective counts
`round(n·2^(−age/14d))`; banks FOLD (kept+1): daily rider settles 11 (past the
engine's own saturation — settle-vs-33 = 0.0054 ≤ slice-97's 0.0082 residual),
weeklies 2, month-ends 1; 60 days off empties the store and the recap flies
BYTE-IDENTICAL to a stranger's first (96 legs); 30 days in the fade bites 16
legs yet ZERO crown later than fresh. Skew never punishes: future stamps read
age 0, invalid stamps (null/epoch-zero/NaN/words — `Number(null)` IS 0, 1970 is
a wrong clock) heal to now at full credit; DST story costs nothing. v1 migrates
at FULL credit (same sanitizer policy) — the upgrade itself changes no flight
(96 legs byte-equal); retired key deleted at landing AND reset. Fresh profile
byte-identical to slices 96/97.
**825 laws green** (SLICE98 block: 7 laws — raw-form fade over −500…+365 d ×
1…999, never-grants + monotone + exact halves, skew grid + DST, migration
parity desk+flights, folded-rehearse settle ladder, JSON round-trip +
stamp-once, purity seam, vacation story; slice-75 arming pin and slice-97 desk
law amended to the v2 shape; `habitdouble`/`habitpass` plants re-grounded).
Mutants 299→**307, all caught**. Live: posedrive 4/4, hold 6/6, linedrive
19/19 (one advisory flake, clean twice), camcheck ALL GREEN 38/0, arcdrive
**47/47 clean**. Prod: Vercel check "Deployment has completed" + Native sync at
`7a75ac4`; jalfern.com is answering the Vercel bot checkpoint to curl AND
headless Chrome today, so the hash-level chunk grep could not run (documented on
#3941; replay it whenever the checkpoint lifts: live GrindCity chunk must carry
`grindcity.habit.v2`). Prod :5173 stopped via devstop.

## Questions for Jon (filed, not waiting — #605)
- **#4769** (default "no"): attract shows returning players their habits? The
  fade strengthens the "yes" case (a spoken habit would now fade too).
  AWAITING — attract stays fresh until the sweep rules.

## Board snapshots
- **PRs:** open (this lane) = **#4769** (question). Merged this session:
  **#4779**. Other lanes rode main during the shift (#4772, #4777/#4778 qbert).
- **Issues:** #3941 stays OPEN (multi-stage umbrella, `Part of` rule). QA still
  holds grind-city polish (#4754/#4755/#4756, `building-qa`) — untouched here;
  no new polish-pass issue (QA's pass covers the game).

## Where the next slice starts — `#3941` GRIND CITY (flagship)
Slice 99 candidates, in order:
1. **time-decay on habit counts — DONE at the word level**; the honest next
   step is the **`dwells` map** (recaps held >2 s) feeding the look-vote line
   at n=3 — the v2 store shape already carries tuples, a second tagged map fits
   (`[dwells, stamp]` entries or a `d` prefix), and it separates "glanced" from
   "stared".
2. **per-park half-life / crown thresholds** — one global H=14 and one global
   crown-lift 1.8 today; DRAIN's low spawn weight makes its habit arrive late.
   Gate any raise on two clean `grindarcdrive` runs — this session's 47/47 is
   ONE data point (three prior sessions saw 44–47 box-swing; it has now passed
   clean twice counting slice-96's run — if the next session also drives 47/47
   the gate for #4754-item-5 (QA's) may finally be met: that's QA's job to
   take, not ours).
3. **storage failure UX** — corrupt v2 store → silent reset today; a "saved
   habits reset" flash on the recap plate would make the rule visible (#3096's
   cold-rebuild precedent).
- If #4769 answers YES at the sweep: attract habit names + the fade together
  become slice 99's head item.
- The recap store trio (JSON-validate + backup + quiet-reset) is liftable —
  lift to `src/utils/` when a SECOND game wants persistence (README slice-97
  note stands).

## Ladder & housekeeping
- Ladder at claim: warden pointed **#3941** at slot a (claim succeeded; no
  never-dry kick needed).
- Gates: eslint + lint:mario/fps/ai + build green; `static` was the only
  required check on #4779 (green; advisory jobs green too).
- `main-ok` green all session; nothing quarantined (quarantine.json unchanged).
- Worktrees: lane worktree `retrogames-forge-grind-city-habitdecay` was swept
  by mergeclean (server truth MERGED); state docs ride `docs/state-a-98`;
  never onto main directly. Main checkout: detached at origin/main, clean.
- Ports: slot a = 5173, stopped via `scripts/devstop.sh`; no other port touched.

## Harness notes for the next session (rules that bit or learned)
1. **A crashed mutant child escapes the wall.** `--mutate` children must reach
   the verdict exit; an uncaught TypeError (law probing a property a mutant
   deleted) exits non-zero and the parent misreads it as SURVIVES. Guard probes
   with `!!x &&` — red must be a verdict, not an exception (`migratekill`, cost
   one full re-run).
2. **Source-scan laws hit your own comments.** "localStorage", "Date.now",
   "half-life" written in prose comments trip the purity regexes that scan the
   same file (slice-97 parkstorage-style law + new 98-6). Re-word comments
   ("owns no store", "keeps no wall clock") before blaming the code.
3. **`Math.pow(2, x)` is not unique to decay** — semitone pitch math already
   borrows base 2 at the desk; discriminator laws must pin the SHAPE
   (`HABIT_HALF|half-life|2 **`), not the primitive.
4. **JS `round` pulls the fold down**: the daily-bank asymptote is
   n=round(n·r)+1 stable at 11, not the analytic 1/(1−r)=20 — measure settles,
   don't derive them. And `Number(null)===0` sneaks past `Number.isFinite && ≥0`
   — stamps need `>0` + the heal path, or junk stamps become 1970 punishments.
5. **Don't hammer jalfern.com with curl polls** — repeated hits trip the Vercel
   bot checkpoint and lock out every later hash-grep for the day (headless
   Chrome too). Deploy state is already proven by the PR's Vercel check; grep
   the chunk ONCE, politely, or defer with a note.

## Rules recap
- Rule 4: game code merged (`7a75ac4`) — counter reset.
- Rule 5: merged with `scripts/forge-merge.sh` (PR state MERGED, remote gone,
  lane re-detached, squatters swept).
- Rule 5a: no red main seen; nothing quarantined.
- Rule 7: no new jonq (one open inherited: #4769; nothing taste-blocking came
  up — every decision this slice was mechanical).
- Steps 8/8b: live URL + prod note commented on #3941; umbrella stays open;
  QA's grind-city issues untouched.
