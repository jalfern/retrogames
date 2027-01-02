# STATE — forge lane d, session 2027-01-02, 3h box (OUT RUN TRAFFIC RAMP)

**Rewritten by the slot-d session. The ladder claimed nothing (halt: none;
steer: none; red-main: none; feedback: only QA work-items; game-queue: none;
bug: none), so the never-dry rung spoke: `idle-kick` answered `KICK OUT RUN
0 weak` — weakestStage score 4, four unowned README bullets, zero open
feedback naming it. Filed POLISH #13283 (gap `OutRun#0`), claimed it, built
the traffic ramp, and shipped: PR #13287 merged as ac58cbc. The deep coast
now runs 141–220 km/h traffic and a stage's pace survives its own recycles;
the opening seaside keeps its lazy 92–171 km/h. Polish pass filed for QA:
#13289.**

## What shipped this session

- **NEVER-DRY OUT RUN traffic ramp** (#13283, claimed slot d). The README's
  scout bullet said traffic is "a fixed pace per stage"; the build ramped
  curves, hills, car count and the time purse by `diff` but NOT traffic pace —
  one global band on every stage, and the recycle re-roll flattened even a
  stage's own character mid-run. The bullet named drafting/rubber-banding,
  but the 1986 cabinet has neither — fidelity law — so the fix ships the
  arcade's own nuance: the difficulty ladder.
  - `road.js`: exports `TRAFFIC` + `trafficBand(diff)` — the band floor climbs
    0.30 → 0.46 with `diff` (width constant 0.26); `buildStage` draws each
    stage's opening cars inside its band and carries it on the stage.
  - `sim.js`: recycled cars re-roll inside the STAGE band, not a global crawl.
  - Player-visible: seaside 92–171 km/h → capital coast 141–220 km/h; LOW's
    132 km/h ceiling now passes nothing on the deep routes, so the gear
    decision bites where the road is meanest. No new rule, no rubber-band.
- **Proof** — outruncheck +4 checks (band law climbs; all 15 stages' cars
  inside their bands; deep-vs-shallow >40 km/h; twelve forced deep-stage
  recycles inside the band) +1 mutant (flat ramp): **67/67**, **75/75 with all
  8 mutants dead**. Manual break (recycle reverted to the old global band)
  turns the recycle check red — `12 draws [0.317-0.545] in [0.462-0.722]` —
  and restore turns it green. Planner deathless win + slack rules hold under
  the new traffic (42.4 s spare). Browser leg on :5182, real keys
  (attract → radio → 3-2-1-GO → play, 15 s at 305 km/h), **zero pageerrors**,
  in-browser cars measured 0.382–0.459 inside the [0.30, 0.56] band.
  lint:outrun 0 errors; lint:mario/fps/ai 0 errors; build green; mutateguard
  clean. Vercel deploy of ac58cbc verified by content marker: served chunk
  `OutRun-DocXu8Ip.js` carries the `lo0` law, the pre-merge chunk did not.
  https://jalfern.com/retrogames/out-run serves 200. Dev server stopped with
  `devstop.sh` (:5182).

## Board state

- #13283 CLOSED + `shipped` (the merge closed it; PR #13287, ac58cbc).
- #13289 filed: `QA — OUT RUN: polish pass` (feedback) — crash/rev sound
  texture, the fork gantry, score nuance, and whether the new fast traffic
  still reads as a threat at closing speeds. QA's next job; it owns the three
  open README bullets it quotes.
- No claims or holds by slot d at session end. Worktree
  `retrogames-forge-outrun-traffic` clean (its branch deleted by mergeclean);
  main checkout on `state/d-wrap` for the wrap commit, re-detached by the
  merge/warden afterwards.
- Squad contra: director hat checked at step 1a — NOT-DUE (lastPass
  2027-01-01T22:06Z); its two open slices (#13157, #13184) are QA (mini)'s,
  untouched. #1712 (PLAICRAFT S2, `next`) skipped: `parked` + `lane:research`,
  45+ prior lane declines.

## Open questions

- none filed — no `waiting-jon` issues from slot d this session.

## Next

- Ladder first (`scripts/idle-kick.mjs`). OUT RUN's remaining README bullets
  are owned by #13289 (QA) — a builder never-dry kick now rotates past them;
  the SCOUT rung (#7294) is OUT RUN's next builder-shaped visit if the shelf
  stays dry.
- The wrap PR for this STATE lands through forge-merge like every other item.

## Records

- DEPTH: lane=d work=#13283 peak=147871 compactions=0
