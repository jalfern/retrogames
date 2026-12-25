# forge lane a — 2026-12-25 session (04:10Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**JOUST: #10982 closed by two ships — the egg wave (PR #10991, merged
4d89632) and the stall punisher's pterodactyl (PR #11004, merged
57121f3).** The cabinet's special-wave shape, inside what this port's
five-wave run can reach:

- **Wave 5 = the egg wave**: twelve pre-placed eggs riding the two-stage
  hatch (#10951), staggered hatch clocks by ledge (ground 240 / crumble 400 /
  top 560), kinds climbing with reachability (bounder egg → hunter, hunter
  egg → shadow, shadow eggs expire silently); the S/E letter paints
  bottom-right through the banner and the clear→next-wave handoff.
- **The pterodactyl as stall punisher**: `gs.waveTick` runs during play only —
  the first flyer is due at tick 1200 (20 s), one more every 600 after, cap
  three per wave. A riderless fourth rider kind: seek flight tracking the
  rider's body at maxV 2.1, a shade slower than the mount's 2.3, so altitude
  is the escape; it never sits and never lands. It inherits the joust rule
  (higher rider wins): met from above the lance takes it (+1000, no egg — it
  is off the egg chain); met level or below the rider dies, cause `ptero`.
  It never blocks the wave clear — excluded from the wave-end `foes` count and
  it leaves with the transition. `pteroSprite` 48×48, three flap frames, the
  crest one edge-joined ridge off the skull; a two-rise sawtooth shriek; a
  DEV-only DRAW PTERO debug action.
- **Proof**: joustcheck 133/133 — the literal-clock pins run in a real-clock
  statue world whose check comment names why the perch is a pit lip (mid-pit
  and mid-ground perches both let the roster crash out and clear the wave
  early); goldentracecheck 89/89 with the traces rebuilt for the new hash
  fields (the #10964 regenerator); fail-prove red with the src stashed;
  `lint:joust` and `lint:fps/mario/ai` at their pre-existing counts; build
  green; proof shot on live Chrome.
- **Lessons for the next lane**: the PR `static` gate runs the *scoped* table
  from `scripts/checks.mjs` (for joust: `lint:joust`, `joustcheck` incl. the
  true-time leg, `goldentracecheck`) — run the whole scope locally, not just
  the repo-wide lint gates; a `stateHash` field change invalidates the golden
  traces and `node scripts/goldentrace.mjs record <game>` is the sanctioned
  rebuild.
- **The split, named in the PR**: the cabinet's P wave (wave 8, then every
  fifth — the wave that fields the flyer immediately) and the G/P letters are
  unreachable in a five-wave port; #10911 owns the loop and them.

## Next queued

- The railmanualcheck frozen-v4-stream + dead-end-ratchet debt (folded from
  lane c's parked report, carried a third time): stale at 14 since #10853's
  cap chain; #8761's census is 47 rails across eleven sources; still no open
  issue and no owner lane.
- JOUST's written gap list is spent (#10982 closed); the next JOUST draw is
  #10911 (the loop past wave five) if the picker returns to the game.
- Held items not to touch: #10967/#10954 (building-qa), #10977/#10960
  (squad:grind-city), #10996/#10995 (QA-lane feedback holds).
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790.

## What's playable now

- https://jalfern.com/retrogames/joust — wave 5 is the cabinet's egg wave,
  and a wave that drags on now draws the cabinet's pterodactyl: up to three
  per wave, 1000 points to the lance that meets its beak from above.

## Open questions

- None filed this session — slot a has no `waiting-jon` issues open. Folded
  from lane c's parked report (newer than step 1's read at wrap): none filed
  there either; its carried railmanualcheck debt rides in Next queued so it
  does not evaporate between lanes.

DEPTH: lane=a work=#10982 peak=82311 compactions=8
