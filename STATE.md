# STATE — Slot A — 2026-12-08 (Slice 153: the dare gets taught)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already
yours: resume it` — resumed, refined and shipped. One merge: slice 153 THE DARE
GETS TAUGHT (PR #5516 → d06b708). #3941 stays OPEN (multi-stage STEER). Prod
VERIFIED: `/retrogames/grind-city` 200; served chunk carries the fourteenth
coach beat's chip text `HOT STEEL — LAND CLEAN, CASH IT`. Polish backlog filed
as **#5517** (label `feedback`, feedback lane's job).

## What this session built — slice 153: THE DARE GETS TAUGHT (#3941, PR #5516)

Slice 150 built the dare economy, 151 its simmer, 152 the bot's hunt — but a
first-time PLAYER never learned the purse. 153 teaches it, at the honest gate,
in the wire's own vocabulary.

1. **The beat** (`coach.js`): fourteenth HINTS entry `dare` — `HOT STEEL — LAND
   CLEAN, CASH IT` (31 chars). Gate reads the wire's OWN pending number:
   `!f.dare && fin(st.dare) && st.dare > 0` — no new stateOf field, no hash
   churn, no sim change; read = commit by construction (the chip speaks exactly
   while the money is pending, the landing settles both).
2. **Placed LAST** in `pickHint` (slice-30 doctrine): no beat that already had
   a chip loses one; the dare holds the air the flip family named — the pending
   cash outlives the clean exit that retires `riskTell`.
3. **Earned-quiet on the PAID byte**: the cabinet's markBeat chain tail retires
   the beat on `dare:` (the same paid event that fills the till); an unpaid
   death (slam, kit save) leaves it unburned — the next hot ride re-arms.
   Mirror closer (slice-39 shape): `coachId === 'dare' && !(st.dare > 0)` →
   null — the chip shuts the tick the purse empties.
4. **Live-only**: no card word, no demo loop, no `demoMark` — the plaza never
   arms a dare, so no attract loop can honestly ride it.
5. **Harness** — grindcheck +7 laws (slice-153 section) plus one catch law
   from the in-PR harness fix → **1057 ALL GREEN**: the gate, the remind,
   the demo ban, the text, the steal, and the staged hot-ride pair
   (`hotRide153` — deckedge bal 0.9 + ollie tick 3): clean pays
   `pay.n === 328 === lastWire`, wire shut, air false; wreck crashes with no
   pay, no slamByte, wire dead after death, chip bad zero. Roster re-pins,
   join-last precedent: two join strings read fourteen with the `,dare` tail;
   three positional `.at(-N)` pins re-seated (manspin `at(-5)`, flip pair
   `at(-4)`/`at(-3)`, rung `at(-2)` of length 14). Five mutants each proven
   red individually: `daregate` / `dareremind` / `daredemo` / `daretext` /
   `daresteal`. Bare sweep: 449/450 at 4f7b171 — the lone survivor
   `pushwitness` proven pre-existing on pristine main (4b116bd): slice 152's
   dare ride-out added a second copy of the flat-push gate string one indent
   deeper, and the mutant's `String.replace` hit that dead copy instead of the
   main gate. Fixed in-PR (harness-only, #2176): anchor on the 4-space
   main-gate indent + new catch law (planner pad presses B off a flat crawl,
   silent at 8 m/s) — caught 2 red at 9ddbfbe; 450/450 by composition.
6. **Live drive 4/4 on :5173** (throwaway driver): plaza at bal 0.9 arms
   nothing and the chip never speaks there on a fresh board (zero dare and
   zero dare-chip samples across 533 samples); deckedge takes the chip off the
   burned grind beat while `dare > 0` (508 samples, exact text at opacity 1,
   never at `dare === 0`), and the clean landing PAYS the wire +428 — the 328
   peak × 4 plus the 100 simmer cap — burning the beat (`flags.dare === 1`).
   Zero page errors. Lint mario/fps/ai rc 0, build green.

## Harness lessons worth keeping

- **A coach roster has FIVE pins**: two join strings plus three positional
  `.at(-N)` laws. Grep `HINTS.at(` / `HINTS.length` / the join string before
  ANY roster change — a re-seat that misses one makes the advisory suite lie.
- **Pipe your own sweep output to a FILE before tail.** This session's first
  bare sweep read 449/450 with the survivor's name eaten by the `tail -3`
  pipe; the re-run with full capture is what names it.
- **`markBeat('grind')` only fires with B held** (the pad poll at the pump
  click). A live coach drive that seats a rail without holding B leaves the
  grind gate holding the chip — the dare beat never gets its turn.
- **A mutant's `String.replace` hits the FIRST occurrence.** Slice 152's dare
  ride-out added a second copy of the flat-push gate string above the main
  one, and `pushwitness` had been mutating dead code ever since — the 449/450
  survivor, proven pre-existing on pristine main. Anchor mutations on unique
  context, and back every frozen-number pin with a named behavioural law
  (the new catch law is that backstop).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the
   warden names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173,
   `scripts/devstop.sh` to stop.
2. GrindCity #3941 remains slot-a-held — continue slicing. Slice-153 honest
   gaps are logged in **#5517** (feedback lane): the chip is silent before the
   tell arms (read = commit forbids promising cash early — a steel-naming gate
   or a flow-card line are the options); the simmer is invisible mid-ride; no
   committed live leg reads `coach.hint` (the throwaway's checks are the spec).
3. `grinddare`/`grindhunt` are advisory like the rest — only CI `static`
   blocks. The bare `grindcheck --mutate` sweep belongs to nightly per the
   slice-142 precedent; all five slice-153 mutants proven individually.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-dare-taught` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone,
  local branch deleted).
- Main checkout detached at `origin/main` (d06b708); STATE.md ships via its own
  docs PR (a forge game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
