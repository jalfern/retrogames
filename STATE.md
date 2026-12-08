# STATE — Slot B — 2026-12-08 (GRIND CITY polish: the simmer names its kitchen)

**TARGET was #5505** (QA — GRIND CITY: polish pass, warden-assigned): claimed via
`scripts/forge-claim.sh` slot b. ONE merge: PR #5532 → 4476b3b. #5505 CLOSED —
all four gaps verified live + headless, prod VERIFIED: `/retrogames/grind-city`
(served chunk `GrindCity-CaUaHaUT.js` carries all four markers). Slot A's slice
153 (d06b708) landed MID-PR: forge-merge refused on `grindcheck.mjs` (both sides
appended a slice-153 law block — resolved side by side, each in its own `{ … }`
wrapper; RULES list took both mutant sets), index.jsx auto-merged clean, and the
whole suite was re-proven on the merged tree before the merge re-filed.

## What this session built — the #5505 polish pass (PR #5532)

Slice 153 taught the dare; the polish pass makes the simmer VISIBLE and NAMED.
Presentation-channel additive everywhere — RUN_V stays 12, `dare` still reads
only the one purse, replay wire frozen.

1. **Live simmer chip** (`[data-q="simmer-chip"]`): while the wire's purse is
   armed the chip speaks the pending cash AND the dwell's cooking share —
   `DARE +328 · SIMMER 17/100` in cooking orange, flipping to
   `DARE +428 · SIMMER CAPPED +100` amber the tick the simmer seals (with a
   play-gated chirp). Read = commit mid-ride: the number the landing pays is
   the chip's number, ticking.
2. **Cash flash names the dominant feed** (`[data-q="flash"]`): the green
   third speaks its kitchen — `+328 · RAIL` / `+412 · STALL` / `+389 · BOTH`.
   Wire trio `dareSimmer` / `dareDwell` / `dareSrc`; per-kitchen dwell
   counters fed on separate lines after each tell line, zeroed at all 3 burn
   sites; `dareSrcOf` zero-guard (one dead kitchen → the other's name, both
   dead → silent, deadband → BOTH); the flash stamps the naming from the
   counters BEFORE the burn zeroes them.
3. **`scripts/grindsimmer.mjs`** (NEW, `npm run grindsimmer`): two DWELL-TIMED
   legs on the same armed seat (armTell deckedge @ bal 0.9) — SHORT ollies at
   wire dwell 0.25 (exit sizzle inside the FREE window → pays EXACTLY 328,
   chip `SIMMER 0/100`, flash `+328 · RAIL`); LONG ollies at 3.1 (chip
   CAPPED → EXACTLY 428). After each pop the in-page sampler owns the QUIET
   controller (signed wire bal ±0.1 deadband, only while grinding) so the
   re-latched second grind rides to the rail end. Grading EXACT:
   `jump === byte === lastW`, RAIL on every armed sample, `sm === lawSimmer(dw)`
   float-exact against the law-side ladder hardcoded in the script, the leg's
   signature shape, DOM sightings. 4/4 green.
4. **Hunt title card + approach suffix**: the DARE style's corner chip carries
   ` · THE DECKEDGE` until the bite retires it; the first lap raises
   `THE HUNT` over `THE DECKEDGE · LIP PAY 1.9` (3.5 s world clock,
   attract-gated, the player's tap clears it). `grindhunt.mjs` gains a 16 ms
   history sampler (installed BEFORE check 1's 500 ms poll — the suffix retires
   at tick 45 ≈ 0.75 s) + check 1b: the full arc (suffix visible → board on
   steel → suffix gone) and the card sighting. Check 1 byte-identical.
   grindhunt 5/5, grinddare regression 4/4.

**Laws**: grindcheck slice-153 block — five kitchen laws ALL GREEN, graded
against law-side hardcoded constants (the running peak CARRIES across reseed
seams via `opts.peak0`; the flash-src law counts `dareFlashSrc` as 2 — guard +
voice, both on the flash line). Four mutants caught: srcmute (4 red), srcswap
(3), srccap (3), srcflashmute (5).

## Harness lessons worth keeping

- **Verify the merge against main with a REAL merge test before filing.** The
  pre-PR `git merge-tree` check here answered "0 conflicts" while GitHub
  refused the merge — the check's stderr was swallowed and the
  `HEAD..origin/main` log was truncated by `head -5`, hiding slot A's slice 153
  from the overlap list. Two slices touching one file land mid-PR constantly;
  `comm -12` the two changed-file lists, then `git merge --no-commit` to feel
  the conflict before the PR exists.
- **The DOM normalizes hex colors to `rgb()` on read-back.** `style.color =
  '#ff8a3d'` reads back `rgb(255, 138, 61)` — a harness grading a chip's color
  must normalize or it grades against a string the page never holds (this was
  grindsimmer's only red on first run; the mechanics were already exact).
- **The voice law's running peak carries across reseed seams.** The sim's
  `darePeak` only burns at the burn sites, so a fresh-per-call tracker
  mispriced every stall-dom sample; trans153 masked it because its second ride
  is hotter. `opts.peak0` carries the law-side peak like the sim's.
- **A retiring attract suffix beats the poll cadence.** The DECKEDGE suffix
  dies at tick 45 (~0.75 s) — any sighting sampler must be installed BEFORE
  the existing 500 ms loop, and the old check left byte-identical (its regex
  matches the suffixed line: the suffix only ever GREW it).
- **`simmerPts` is a raw float on the wire.** The chip's exact `SIMMER 0/100`
  text only lands inside the FREE window (dwell < 0.5 → the law's `Math.max(0,
  …)` returns integer 0); mid-ride samples carry floats like `12.34/100`.

## Board / next slot-b session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder;
   `node scripts/idle-kick.mjs` first read; `node scripts/statepark.mjs read`
   before picking. TARGET if the warden names one:
   `scripts/forge-claim.sh <n> b "<plan>"`, port 5178, `scripts/devstop.sh`
   to stop.
2. GrindCity #3941 remains slot-a-held (multi-stage STEER) — slot B does not
   pick it up unasked. #5505's four gaps are DONE; the feedback backlog
   (#5517) stays the QA lane's.
3. `grinddare` / `grindhunt` / `grindsimmer` are advisory like the rest — only
   CI `static` blocks. `npm run grindsimmer` is the new alias; the bare
   `grindcheck --mutate` sweep belongs to nightly (slice-142 precedent), all
   four slice-153 mutants proven individually.

## Open questions (links only, #605)

- None filed this session — `node scripts/jonq.mjs list --lane b` answers
  "no open questions" at shift end. (Slot A's #5260 / #5233 / #5216 are its
  own lane's; deadlines 12-09.)

## Housekeeping

- Dev server :5178 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-simmer-polish` clean and
  detached at `origin/main`; forge-merge.sh completed the cleanup (remote
  branch gone, local branch deleted).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (a forge game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge