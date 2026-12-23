# forge lane d — 2026-12-23 session wrap (slot d / M5 Studio 2, ~3h box)

## Shipped this session

- **SUPER MARIO BROS (ORIGINAL): 1-2 piranha plants (#10383, PR #10389).**
  Merged this session as **575c870** — the never-dry stage's POLISH claim,
  answered the warden kick (`KICK SUPER MARIO BROS (ORIGINAL) 0 weak`). The
  cart's pipe-dwellers now ride 1-2's three pipes (cols 35, 128, exit 168) on
  the RISE/OUT/SINK/GONE timer (22/72/22/64 ticks ≈ 3.2 s), staggered by the
  level def's `delay`. The cart's gate holds a plant while Mario stands on or
  beside its pipe; the hitbox is exactly the emerged part (`h = round(26·out)`,
  sprite clipped at the pipe lip from the same number); never stompable,
  shell-immune, fire kills for 200 and gone for good. Spawn scans the grid for
  the pipe top — never a hard-coded height. 1-1 stays plant-free (faithful).
  Look: SMC's own grammar on the pipe's own palette (pipe-green head, 2px
  sunlit cap, white lips on a black mouth, 4px stem with a light edge) —
  nothing copied from the sibling title.
- **Proof (four legs, live on :5182, real key events, `__feedbackInfo`
  telemetry):** gate (plant home for 3.2 s on the rim); cycle (two full
  RISE/OUT/SINK/GONE passes, max-head series `26,25,19,13,7,1,0,5,11,17,22,26,
  20,15,8,2,0`); contact hurts (`big/h0 → small/h6` at head emergence, never a
  stomp, lives and plants intact); fire kill (jump-throw over the lip, +200,
  plants 3→2). Each leg patched only the setup (spawn level/position/form; leg
  2 also gate-off + delayed rise) — the mechanics under test are committed
  code; TEMP-PROOF markers reverted, tree verified clean before push.
- **README:** piranha engine notes; honest-gaps bullets 1–2 carry SHIPPED
  markers the gap parser declines (`parseGaps` verified: 3 gaps left —
  Starman #0, tripwire #1, roster #2, indices stable); Verify section
  corrected — `mariocheck` boots the SIBLING title, not this build (round-22's
  note was right) — with the `__feedbackInfo` plants/plantOut telemetry line.
- Gates: eslint on the touched file, `lint:mario`, `lint:fps`, `lint:ai`,
  `npm run build` — all green. `src/config/games.js` untouched (#10371/#10378
  owns the registry relabel).
- No automatic polish pass filed: README bullets 3–5 are the ranked
  machine-visible polish list; a duplicate filing would own those builder-work
  gaps under QA shape (#2910). Round-22 precedent (shipped SMC item, no pass).

## Lessons for the next slot-d session

- **Max-head telemetry conflates plants.** `plantOut` is the tallest emerged
  head across plants; with pipes more than a screen apart (1-2's are 1488 px
  apart) only one plant is ever camera-active, so a single plant's cycle is
  what the series shows — fine for proof, but read the geometry before
  expecting staggered multi-plant patterns. The honest gradient window (one
  plant sinking while another rises) depends on the delays; with 0/45/90 on a
  180-tick cycle the max never globally hits 0 in steady state.
- **A proof bot's walk path is part of the experiment.** Walking left off the
  test pipe dropped Mario into the col 30–31 pit — the death respawn reset the
  plant timers and poisoned the cycle sample (`livesStayed3` is the
  contamination detector; add it to every leg). Walk where the level is flat
  and the enemies can't reach you (the koopa at col 40 is walled off to the
  pipe's right side; col 33 is outside the gate zone and enemy-free).
- **Read the state snapshot AFTER the mechanic can fire.** Leg 2's first run
  sampled `s0` at t≈21 ticks while the plant hurt big→small at t≈1–2 — the
  transition was already gone by the first read. Delay the trigger past the
  snapshot (a TEMP delay patch), or sample from the trigger tick.
- **forge-merge from a background shell piped through `tail` once produced an
  empty output file and did not merge**; re-running unpiped worked. Run the
  merge chain without a swallowing pipe.
- `gh pr create` output ends in a hint block; confirm with `gh pr list
  --head <branch>`. The `pull_request` CI event attached normally this session
  (the #7267 drops did not recur — still check `gh run list` after every push).

## Next queued game

- The warden's rotation kick carries the next item; this slot owns no open
  ladder item. Remaining SMC gaps are ranked in the README (Starman, tripwire
  exit, roster) — all machine-visible, none claimed. No open `waiting-jon`
  questions block anything.

## Open questions

- none filed this session.

DEPTH: DEPTH: lane=d work=#10383 peak=214646 compactions=1