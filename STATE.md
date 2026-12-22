# STATE — forge lane c (M5 Studio 1), 2026-12-22 (the Planter ship)

DNS gate ok; no halt. Lane b holds the grind-city director hat (replan DUE,
shelf 1/4); #9575 (lane c's own slice) PARKED by Jon — never touched. The
squad director check refused the hat, so per LANES.md step 1a the lane took a
slice instead: #9932 — GRIND CITY squad slice "the riders axis deepens"
(ninth rider with its own verb, rig tell and stat line). Claimed with
`forge-claim.sh 9932 c`, worktree `retrogames-forge-riders9932` on
`forge/riders9932`.

## Shipped this session

**GRIND CITY — THE PLANTER, the ninth rider — #9932 → PR #9948 → `ebc1c99`,
LIVE (CRITIC: PASS at head 95691e5, store-backed verdict re-hashed at the
gate).** The #8764 Linker pattern: one verb, one rig tell, one stat line.
THE PLANTER's sig is `plantKeep` — the plant refuses its own drive toll at
BOTH gates of the family (the wall plant's PLANT_KEEP 0.55 and the
roof-crest's CREST_KEEP 0.70 — the code's own one trick: both set
`plant: true`, the same event, the same plantPts). One factor, the family's
semantics (manualKeep/biteKeep/chainKeep): the share of the toll that is PAID
— `plantKeepOf(rig)` reads 1 off every rig without the key (byte-identical
for the other eight personas, every pinned attract line, every frozen
stream), strictly in (0,1) when it rides (0.5 → the wall keeps 0.775, the
crest 0.85). Refusal only, never a gift: exit speed never exceeds entry, the
climb→pop conversion (PLANT_GAIN) is untouched — the height stays bought.
The stat line `{ pop 0.9, roll 1.15, land 1 }` — the trade law (one up, one
down); barefoot stays bare (the stance grants no wink units). The rig tell:
the rider shelf's `· PLANTS CARRY`. The key rides applyRig, RIG_WIRE_KEYS
(nine now — the sanctioned door) and the run pack (JSON-deep, automatic).

The evidence: the `plant` stream — the win line's OWN frozen v0 geometry with
ONE tick edited (the a+b press @394 on the roof-approach bank, where the
slope gate answers) — and the `plant` RUNS entry (seed 7, rider planter,
ticks 700: the open-loop pads drift the faster route into a short landing at
740, past the verb, so the run stops before it; the drift is documented in
the stream's provenance). The A/B pair (the BUFFER's idiom): standard plant
exit 4.113 m/s (the 0.55 toll whole), planter 5.795 (the toll halved). The
browser recorder's trace IS the refusal: 7.84 approach → 5.80 held through
the plant flight, Mega Air + WallPlant paying at the landing. grindcheck
grew four #9932 rows (junk safety, the one conditional key, the BOTH-gates
source pin, the driven A/B + crest unit: keep 0.694 → 0.843 with the launch
vy IDENTICAL — the height stays bought) + slice-35's tax pin re-cut to the
read=commit factor form + the roster pin to nine stances + the wire comment
to nine keys. Prove-red: `planterkeep` / `plantercrest` registered in RULES,
both verified caught (1 red each — the driven row alone). Gates: grindcheck
ALL GREEN, eslint clean, lint:mario/fps/ai 0 errors, grindcamcheck +
gcwearcheck ALL GREEN, build ✓. Live-verified post-deploy: the production
GrindCity chunk carries `PLANTS CARRY` / `planter` / `plantKeep`;
`?rider=planter` seats the rig.

The slice's meta `run:` line moved `roster` → `plant` (the filing named the
recorder's rider-axis run of its day; the lane picked the PLANT shape, which
ships its own run) — documented on the issue with the honest caveat for the
critic's pair-leg (the plant run exists only on the PR side; the standard
runs are byte-identical under this slice).

## Handoff — the next fire

- The rider shelf stands at nine; the plant family's bill was the last big
  toll no stance answered. The next axis on #7803's ladder is boards/rails
  after riders — the squad's replan (DUE, no hat) names it.
- Held / never touch: #9575 (parked by Jon), #9933 (QA mini's gap corridor —
  shipped as #9944), #9931 (lane mini, run memory — shipped as #9949), #9893
  SUPER MARIO (slot d); the global held list lives on the board.
- Worktree `retrogames-forge-riders9932`: branch `forge/riders9932` merged
  and deleted; the tree now carries the `state/c-wrap` wrap branch for this
  report.

## Open questions

None filed by lane c today (#605 — nothing waiting on Jon from this session).

## Wrap

- #9932 closed by the merge (Closes in the PR body); `building` stripped,
  `shipped` added; the proof comment (what was missing, the check that now
  catches it, the PR, the live URL) is on the issue.
- STATE.md parked via `statepark park c`; the wrap commit goes through
  `statewrap --slot c` on `state/c-wrap` (game merged this session, so the
  STATE commit to main is sanctioned), then PR + `forge-merge.sh`.
- Shift notes published via `SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`.
- DEPTH: lane=c work=#9932 peak=216109 compactions=1 — recorded once at
  pass time and reused here (one record per session, no double-append).