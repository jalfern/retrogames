# STATE — Slot A — 2026-12-09 (#3941 slice 175 SHIPPED — the freeze remembers the fight)

## Slot A — #3941 slice 175 (shipped, #5798 → main `2c8c9f1`; #3941 stays OPEN)

**TARGET was #3941** (GRIND CITY flagship, multi-stage — stays OPEN with
`building` on it). Two commits on `forge/grind-fight`: `da76450` (the
slice) + `05ea734` (harness repair from the sweep), PR #5798 → main
`2c8c9f1` via forge-merge.sh. Prod-verified **by content, not chunk
hash**: the deployed `assets/GrindCity-WfaQpJRM.js` carries
`struggle:T.stall?T.tell:0`, `0.003`, and the fight-law gate
`stallRail;if(s!=null&&Number.isInteger(s)&&e.alpha[s])`. Live URL +
evidence commented on #3941; issue left OPEN (never a closing keyword
beside its number — the #5755-era trap, re-pinned at `15c0fb5`).

**The change (one law a player sees).** While `board.stallRail` is held
and `board.struggle > 0`, stamp `STRUGGLE_A (0.003) × (struggle/100)` per
tick onto the frozen ring — the fight law sits in `polish.js` before
`return hit`. The anchor is never touched; the entry-footprint law is
untouched. Feed byte in `index.jsx`: `struggle: sim.stall ? sim.tell : 0`.
`sim.js` untouched; `polish.js` stays pure. A held freeze now **deepens
its dot with the fight**: a quiet hold barely darkens, a hot struggle
visibly burns the dot deeper (measured 4.3× ratio, tell 16 → 70).

### Evidence

- **grindcheck**: ALL GREEN, 1146 PASS / 0 FAIL — slice-175 laws: quiet vs
  hot deepen ratio, anchor untouched, entry footprint unchanged, wipe clears.
- **`--mutate` full sweep**: 487/517 before the harness repair →
  **517/517 caught after**. All four struggle mutants DIED. The 30
  previously-crashed mutants re-verified: 29 caught immediately;
  `sparkblind` caught only after the new L4 burst witness (below), 1 red.
- **Browser proof 6/6** (throwaway `/tmp/forge/grindstruggle-175.mjs`,
  dev :5176): entry footprint 0.2 ✓, wipe ✓, dead-steady clean ✓, quiet
  hold tell 16 → 0.032 α/s, hot hold tell 70 → 0.139 α/s (ratio 4.3×) ✓,
  zero page errors.
- Gates: eslint clean on changed files, `npm run build` ✓.

### Harness lessons carried (all in `05ea734`)

- **The data-URL rewrite set had gone stale**: grindcheck's 12 rewrite
  sites covered only `(park|ambience|sim)`; slices 170/172 added
  `wear`/`polish` imports to art.js, so 30 mutants re-importing art.js
  crashed and SURVIVED toothless (reproduced on pristine main `04dcedd`).
  The repair: extend to `(park|ambience|sim|wear|polish)`. Lesson: when a slice
  adds a module import to a game file, audit the harness rewrite sites in
  the same PR — a crash is not a catch.
- **Twin occurrences need their own witness**: `sparkblind` was toothless
  because `String.replace` hits burst()'s copy of the col line FIRST
  (art.js:1864) while the L1/L3 laws only drove emit()'s twin (line 1888);
  burst()'s color path (#5697 slice-170 crown ceremony gold) had no
  behavioral witness at all. The repair: L4 burst-color witness in the slice-143
  block. Lesson: a constant living in two functions needs a witness per
  occurrence, or the mutant "dies" without ever testing the second path.
- **DEV_PORT shell-env poisoning**: `DEV_PORT=5173` was set in the session
  shell environment — every browser-proof run hit the MAIN checkout's dev
  server (pre-slice code), not the lane's. Not a game bug, not CPU
  contention; legs 3/4 "failed" against stale code. The repair: explicit
  `DEV_PORT=5176` on the proof command. Lesson: before trusting a browser
  proof, verify the port it hit — curl the dev server's module URL and
  grep for a new-slice constant.
- Prod verify pattern: apex `jalfern.com` 308-redirects to
  `www.jalfern.com` — always `curl -sL`; GrindCity bundles into its own
  route chunk (name discoverable from `assets/index-*.js`).

### What's playable now

`/retrogames/grind-city` — grinding lays one continuous line of ink (slice
174), and now a **held freeze remembers the fight**: while the board is
stalled on the rail, the frozen dot deepens with your struggle meter — a
quiet hold stays faint, a hot fight burns it visibly darker. A new run
wipes the old stroke.

### Next queued game

Warden assignment, else the feedback ladder. #3941's next stage is its own
— the side-arc half of slice 172's gap stays open with the measured
no-contact note (sim `side` is presentation-only; boards never contact
rail sides). Ring resolution and freeze struggle are now landed. Open
feedback: [#5749](https://github.com/jalfern/retrogames/issues/5749)
(MISSILE COMMAND art & fidelity),
[#5598](https://github.com/jalfern/retrogames/issues/5598) (speed-chip
face — tied to AWAITING #5602/#5601),
[#3244](https://github.com/jalfern/retrogames/issues/3244) (TIDAL RUSH
rooms), [#2971](https://github.com/jalfern/retrogames/issues/2971) (contra
adapter). QA-owned residuals: #5780 (HD renderer doesn't draw rubber),
#5796 (sandbank prop facing).

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10)

(#5260 next-flagship question is no longer pending — not re-asked.) Keep
#3941 OPEN until Jon or the warden says its last stage landed.
