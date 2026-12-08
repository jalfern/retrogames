# STATE — Slot A — 2026-12-07 (Slice 149: the steel tells you first — pre-crash tell, live)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 149 shipped and merged via PR #5437. #3941
stays OPEN (multi-stage). Prod VERIFIED: served chunk carries `riskTell` and `armTell`.

## What this session built — slice 149: THE STEEL TELLS YOU FIRST (#3941, PR #5437)

Danger was priced at the meter, the money and the fall — but only *after* the crash.
Now the metal speaks before it: a tell = how close × how expensive.

1. **Two steel meters** (`sim.js`) — `riskTell` rises on `|grindBal|/GRIND_BAL_THRESH`
   and `lipPay(s.y)−1`; `tell = round(min(1,|bal|/thresh) × round((lipPay(s.y)−1)·100))`
   at both steel meters (grind tick + lip tick). Plaza/pipe stay silent (lipPay 1).
   Event byte `tell:<n>` in `bail()` after `fall:`/`cut:` — 0 stays unlogged.
   Wire `riskTell` additive alive-only; RUN_V stays 12; old packs read undefined → 0.
2. **The body leans into it** (`art.js`) — grind body lean grows
   `g.rotation.z = bal×(0.10+0.18·(lipPay−1))`; stall base 0.22 scaled
   `×(1+0.12·(lipPay−1))` (plaza byte-exact); carve guard exempts `s.grind` so the
   lean can't be argued away. Spark flare at ≥ `TELL_WARN` (exported 40); groan
   sweep 190→560 Hz once per ride, re-arms ≤ 20 (the park never groans twice).
3. **Zero discipline** — tell zeroes on bail land, ride start, rig save; alive-only
   wire so a wreck can't whisper.
4. **Harness** — grindcheck ALL GREEN 1034 laws (+7 slice-149: source&site with
   `lipPay(s.y)` count 8→10, both meters, byte order, lean lines, flare/groan,
   zero discipline, rideable). 8 mutants red individually: `tellflat`(6),
   `tellinvert`(6), `tellblind`(6), `tellunscaled`(3), `tellmute`(4), `tellstale`(2),
   `groanmute`(1), `leanmute`(1). Count law re-anchored 8→10; slice-115 carve-guard
   regex, slice-118 art-import and slice-142 cab-import laws re-anchored to the new
   lines. Witnesses 32560/t2913 and 19530/t1035 intact. lint mario/fps/ai rc 0,
   build green.
5. **Live leg `npm run grindfallprice` 12/12** — new DEV hook `armTell(id)` seats
   the board on plaza/roof/deckedge; wire climbs 67 (roof) / 90 (deckedge) at bal
   0.5, plaza stays silent, tumble goes tell-dead; lean readout 0.050/0.111/0.132
   via `rigFacing.lean`; zero page errors.

## Red main cleared at source (#601/#2176)

Nightly 47898300404 @ `10ca461` was RED (attractcheck --mutate + grindcamcheck) —
both stale pins from slice 148, fixed in PR #5439 which was merged directly at
`735b05a` (freeze-clear precedent #5155: a red-main-clearing fix cannot wait on its
own freeze). Replacement nightly dispatched (`gh workflow run ci-nightly.yml --ref
master`, run 47924161980 @ 735b05a); grindcamcheck ALL GREEN locally at that tip.

## Harness lessons worth keeping

- **The freeze blocks its own cure.** #5439 could not pass main-ok while main was
  red from the very failures it fixes — the documented #5155 precedent (merge the
  clear directly, then dispatch the proving nightly) is the only way through.
- **Taste gates the tell's voice, not its existence.** The number ships on wire +
  byte + body + spark + groan; a HUD *text* warning was left out deliberately —
  it changes how the game reads on screen and is Jon's call, not a slice's.
- **Re-anchor import/count laws in the same commit** that adds an import or a
  `lipPay` site, or the count law fails for the wrong reason and wastes a probe.
- **A 2 h silent wait reads as idle.** While waiting on nightly 47924161980 the warden
  kicked two duplicate slot-a sessions (00:17, 00:28) and re-claimed #3941 at 00:33 —
  liveness is measured in issue comments. Before any wait > ~30 min, post a
  `FORGE (a): waiting on <run>` heartbeat on the issue (and one at merge time).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. GrindCity #3941 remains slot-a-held — continue slicing. Slice-149 honest gaps:
   **HUNT still never climbs premium lips** (tell only speaks where the driver goes —
   driver learning out of scope), tell is metal-only with no HUD text (taste-adjacent,
   see above), stall has no spark flare (only grind flares), groan is once-per-ride by
   design, and the tell is not yet a *scored* thing (no daredevil bonus for riding a
   hot tell out clean — Node-provable, natural slice 150).
3. Full `grindcheck --mutate` sweep belongs to nightly per the slice-142 precedent;
   all 8 slice-149 mutants proven individually; clean grindcheck re-passes every
   older law unchanged.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-chainburn` (slice 148) is a clean squatter;
  forge-merge.sh prunes it automatically.
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
