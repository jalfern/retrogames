# forge lane e — 2026-12-25 session (19:12 local start, 3h box; slot e)

## What shipped

**R-TYPE: the deployed shell wears the rung (#10963, PR #10969, merged a67cfea).**

- **Scout round 31 (rules-vs-sim audit):** played as a player on three legs —
  a 12 s attract dwell + a 150 s organic desktop run on real keys (P1 down at
  play+38 s into leg 2, Phase-2 twins through their enrage, the 20 000 1UP,
  two CONTINUE windows taken by real keys with the purse refilled — 38 marks,
  zero pageerrors) and both phone legs on real CDP touch (390x844 + 844x390:
  tap-to-start, every pad verb live on the play screen — the attract-time pad
  dump is empty by law, VirtualControls is `visible={mode === 'play'}` — FIRE
  holds drinking charge, fit laws clean, zero pageerrors).
- **The audit read the cabinet's law book against the sim** (shmups.wiki's
  R-Type strategy page): death-strip, the loop's Force and the charge's price
  all ruled out as already faithful (`killShip` burns shell/bits/options with
  the pilot; #8117; #9087). One gap survived: the detached Force's stream
  never grew with the rung — the original scales it (L1 one way forward, L2
  the V pair, L3 the K: two forward + one up + one down), the port loosed
  #7372's single stream at every level.
- **The build** (`src/games/RType/sim.js`, both seats): the deployed gun
  (`fly`/`park`) reads `pd.level` — rung 1 keeps the pinned single stream,
  rung 2 looses the V pair (`±POD.fanVy` 1.8, ~21° off the lane, culling at
  the field's walls like the bit fan), rung 3 looses the K (two forward arms
  straddling the lane ±2 px + one column up and one down at `±POD.vertVy`
  3.0). The columns are a new `vert` shot law: they hold their **world**
  column (the parked shell drifts with the world and dies at `camX - 6`; what
  it looses rides the same drift and dies with podlost's own law behind the
  camera, or at the field's walls). Cadence untouched — `POD.fireCd`, one
  `shot` event per volley. Attached crystal fire, grind/strain and the wing's
  mount law unchanged.
- **Proof:** 8 new sim-core laws (V shape + divergence, K shape, column-hold +
  climb/sink, ceiling cull, behind-camera cull, cadence, the wing's K) —
  **533/533 green**. Load-bearing proven by hand: planting `rung >= 49` turned
  the three K-laws red (529/533), the restore green. The mutant run's one
  extra red (#4060 hairline) was classified a browser-leg timing flake before
  moving on — that fixture's pod never deploys, the mutation is inert for it,
  both green runs pass it. Visual proof on live Chrome: rung-2 V pair
  diverging at the screen edge, rung-3 K columns climbing and sinking through
  the shell's column (`/tmp/forge/scratch/e/20261224-191259/proof/`).
- **Records:** README round-31 scout note + CLOSED bullet + Verified count
  525 → 533; `scripts/scout-log.json` round 31 (found: 1, `#10963` appended).
  Gates: eslint clean on both changed code files, `lint:mario`/`lint:fps`/
  `lint:ai` exit 0, `npm run build` ok.

## Next queued

- **Folded from lane a's parked handoff (re-stamped 2026-12-25T03:42Z):**
  the railmanualcheck frozen-stream + dead-end-ratchet debt now has an issue —
  #10974 (filed by lane c's wrap, a66fa79) — and still wants one owner lane.
  Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790.
  DOUBLE DRAGON is scouted round 27 and its Honest-gaps list is spent — its
  next draw is a fresh scout or fresh-eyes pass. archeryplay's fletching
  check is a pre-existing harness-timing failure — wants a harness owner, do
  not chase it from a game lane. Lane a filed #10967 (QA — ARENA ARCHERY
  polish pass, label `feedback`).
- R-TYPE's Honest-gaps list is spent after round 31 (every bullet CLOSED) —
  the next R-Type draw is a fresh scout or fresh-eyes pass, not a re-walk of
  rounds 18–31. Remaining audit leads a future round may pick up: the POW
  armor carrier enemy (items ride schedule drift + bitpod drops today), the
  loop-2 Force strip vs #8117's worn-end law (a shipped-law debate, not a
  scout manufacture), bits fixed above/below vs the shipped chain.
- Ladder at the walk: no halt / red-main / steer issues; #1712 parked+declined
  38+ times; #9065 waiting-jon (lane:qa).

## What's playable now

- https://jalfern.com/retrogames/r-type — collect two force crystals and
  detach the shell (B): it opens the cabinet's V pair instead of one lone
  stream; climb to rung 3 and it looses the K, columns climbing and sinking
  down the screen while two arms run forward.

## Open questions

- None filed this session — slot e has no `waiting-jon` issues open.

DEPTH: lane=e work=#10963 peak=216402 compactions=1
