# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26, 3h box (kick 21:40 PST) — warden-assigned #11763
(HOMEBODY free will, scout round 38's designed fix from #11718). Shipped via
PR #11771 (merged `5d56e41` 2026-12-27T06:34:01Z; `static` green on the PR's
own run; merge ran through `scripts/forge-merge.sh`, rule 5; mergeclean:
remote branch gone, lane re-detached at origin/main, local branch deleted).
Issue #11763 closed by the merge, `building`→`shipped`, proof commented.
Prod verified post-merge: the live chunk `Homebody-CbdtppZq.js` carries all
four markers — the commute/meal/urgency branches with NO `demo&&` adjacency
(zero `demo…workedToday` matches) and the decay pause
(`if(!(l.use&&!i))for(const o of Te)` after `l.use&&l.use.def.sleep`, the
minifier's loop inversion of `if (p.use && !sleeping) continue`);
https://www.jalfern.com/retrogames/homebody is serving the fix.

## What shipped (#11763 / PR #11771)

**Free will left the attract — every run's residents now mind themselves.**
`autonomous()`'s meal-priority, urgency need-scan and work-commute branches
no longer sit behind `s.demo` (The Sims' defining rule: the hand steers, it
does not babysit), and `applyHourAt` pauses physical decay while a resident
is mid-use — a 3-sim-hour fridge errand no longer drains the OTHER needs to
red underneath the walk. The hand still outranks everything (the guard returns
while a human order flies); the bin chore stays demo-only by design (#2303's
eve law is the attract's).

**The moving lot got an isolation bank.** Free will commuting in play broke
every law measured on a quiet lot: the x8 work clock raced hours past the
windows, the commute pay moved tills the checks hold byte-still, errand
content raced runs to early wins that froze multi-day laws, and free will
sent residents AT WORK when the meal bells rang (`cmdUse` refuses a worker).
peoplecheck grew `stripNeeds` / `retireCommute` (parity included — `worksOn
= -1` survives the `newDay` reset that re-armed it on day 2+) / `quietVisits`,
and 14 scenarios were re-grounded on the pre-free-will shape: gift basket,
paper step, meal bells, garbage cycle, sneak alarm, even-night prowl, hygiene
windows, BONDS crossings. The #2752 WINNABLE roster re-phased honestly: the
decay pause kept the demo bot fed and the faster wings re-phased the economy
— seeds 7/1234 ring the surplus clause; 42 wins with ONE wing, 99/20261023
win without a surplus refill. Condition-honest silences, no threshold bumps.

## The check

Live drive on the dev server (headless Chrome, seed 11, NO commands after
start): play mode confirmed (`demo: false`); Mira serves her own breakfast;
Otto commutes on his own hours (the idle-stroll roll pushes the 8:00
departure to ~h10, then the x8 work clock runs — h8 → h13.9 in one 2s
sample); shift pay lands (520 → 620); the toilet cycle completes (bladder
drops AND recovers); zero page errors across 60s / 30 samples. (Prod has no
DEV hooks — `exposeGame` is a no-op outside dev — hence the bundle-marker
proof above.)

## Gates

peoplecheck **1118 pass / 0 fail**; lint:mario / lint:fps / lint:ai 0 errors
(pre-existing warnings only); eslint clean on both touched files;
`npm run build` green. Dev server stopped via `scripts/devstop.sh`.

## Next in the queue

Folded from the newer parked report (lane e, 06:04Z — its wrap is on main as
`5e2275e`): the board holds #11757 (GRIND CITY viaduct chain, lane any — the
first free hand's item), #11765 (QA — CIVILIZATION V: polish pass, fresh),
the QA polish/art items #11752 (MYST), #11731 (IRON RING), #11671 (DONKEY
KONG), #11654 (COMET DRIFT), #11633 (TOYBOX GP — paused list: skip where it
sits), #11245 (ZELDA), #9065 (GRIND CITY), and bug #11742 (lane d). #11744
(QA — BRITANNIA: polish pass — the glass strips' dead keys) stays a candidate
too. Otherwise the warden's next kick; squad hat for grind-city was NOT-DUE
at claim time.

## Open questions

None filed this session. Standing (defaults standing — never wait on them;
set confirmed identical to lane e's newer report — nothing to fold):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default
  path RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=c work=#11763 peak=215082 compactions=1