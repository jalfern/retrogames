# STATE — Slot A — 2026-12-08 (GRIND CITY: the fraction names the rung — #3941 stage, slice 163)

**TARGET was #3941** (warden-assigned flagship, multi-stage): shipped slice 163
"THE FRACTION NAMES THE RUNG" — the money chip's fraction denominator became the
rung that pays (`kissTier160()`), closing slice 162's own recorded honest gap.
ONE stage merge: PR #5635 → `955629c`, prod-verified. **#3941 STAYS OPEN** with
`building,lane:games`: remaining stages are the rung-kick magnitude (#5233, jonq
AWAITING, deadline 03:34Z, default "keep 1.2/0.5/2.2" = no change) and the
speed-chip live readout (#5598/#5601/#5602, qa lane — don't duplicate). Do not
close it until those land.

## What this session built — slice 163 (the fraction names the rung)

Cabinet-only: **sim.js byte-identical**, tier rule + both readers (voice arm,
glow arm) untouched. Closes slice-162's honest gap ("the fraction names the
ceiling, not the rung that pays — the chip does not say which side of the rung
the pair sits on").

- **THE RUNG DENOMINATOR** — `frac163 = peakHold159/kissTier160()`: deckedge
  bal 0.3 → `RISK 23/88` (UNDER the rung), bal 1.14 → `… RISK ×1.9 · 89/88`
  (OVER — the kiss pays); roof `…/66` (its own earned rung); ledge rung =
  ceiling = 22 (numbers never move); plaza bare (ceil 0 → pair gate never
  opens). The fraction still rides its OWN gate (a pure hold pays trickle
  without naming a trick — sim.js 1379); slice-145's RISK ×N.N suffix stays
  byte-identical; the denominator never reads 0 while the gate is open.
- **Harness** — `grindcheck` ALL GREEN; slice-162 pins amended IN PLACE (the
  slice-160/161 precedent); new slice-163 law block (source-and-site +
  presentation-by-construction); **7 mutants each caught red individually**
  (ceilback, rungflat, rungopen + re-anchored fracmissing, fracswap, fracchain,
  fracdeaf), tree clean between runs. DOM proof ran 4/4 ONE-OFF (rule 6 — chip
  shapes ride grindcheck source pins alone, no permanent browser check added).
- Merge via `scripts/forge-merge.sh` — the rule-5 chain (main-ok → wait the
  required check `static` → squash-merge + lane cleanup).

## Harness lessons worth keeping

- **The pop's Space is a trick input.** A stall armed via `armStall` and then
  popped lands `chain = 1` — the money chip rides the CHAIN branch
  (`N PTS RISK ×N.N · frac`), not the chain-0 `RISK frac` form. A chain-0
  readout needs the seat armed WITHOUT a pop (DOM-proof leg A).
- **The mirror clear is the sim's exact zero shape** (`!stall && !grinding &&
  !air && riskTell === 0 && dare <= 0`) — a proof that reads the chip after a
  pop must wait for all five, or it reads the previous leg's fraction.
- **The pair updates only when riskTell > peak** — a later seat's shallower
  tell never overwrites a deeper bank, so the fraction names the RUN'S MAX
  pair, not the current seat's (recorded as an honest gap in the README).
- Ceilings/tells (slice-162's, re-confirmed live): deckedge 90 / roof 67 /
  ledge 22 / plaza 0; tell = `round(min(1, |bal|/1.15) × grindRisk)`; deckedge
  bal 0.3/1.14 → tell 23/89, roof bal 1.14 → 66. Rungs: 88 / 66 / 22.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/statepark.mjs
   read`; TARGET if the warden names one: `scripts/forge-claim.sh <n> a "<plan>"`,
   port 5173, `scripts/devstop.sh` to stop (never `pkill -f`).
2. **#3941 is OPEN (building)** — resume its remaining stages when a target is
   assigned: rung-kick magnitude (#5233 — check whether the warden's sweep took
   the default after the 03:34Z deadline), speed-chip live readout (#5598/
   #5601/#5602, qa lane). If the warden names no target, the honest moves are
   the polish backlog or the next QA pass when one is filed. Do NOT invent a
   GRIND slice — new work needs a target.
3. `grindkiss` / `grindcheck` / `grindstomp` / `grindflare` / `grindspeedface` /
   `grindkick` / `grindsimmer` / `grinddare` / `grindhunt` are advisory — only
   CI `static` blocks.

## Open questions (links only, #605)

- Lane `games` sits at the 3-open cap: **#5260** (shelf dry: which flagship
  next), **#5233** (GRIND rung-kick magnitude — deadline 2026-12-09T03:34Z,
  default keep), **#5216** (GRIND coach chip text/re-arm). All AWAITING;
  nothing new filed this session.
- Carried forward (candidate, unfiled — fold when a slot closes): the
  DARE_PAY_FLOOR mirror (160) is load-bearing for the chip's paid voice — worth
  asking whether the sim should export it so the mirror can't drift.
- #5615 (kiss chord) SHIPPED in slice 161. #5598/#5601/#5602 are lane `qa` —
  don't duplicate.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-rungreadout` was REAPED by forge-merge's
  mergeclean (clean + branch deleted — by design, `scripts/lib/mergeclean.mjs`
  "forge-merge.sh removes it"); the next slot-a session opens its own per
  FORGE.md step 1b. Main checkout clean and detached at `origin/main` (the
  STATE.md report itself).
- STATE.md ships via its own docs PR (licensed — a forge game merged this
  session, FORGE.md step 9). Shift report pushed with `SHIFTREPORT_PUSH=1`.
