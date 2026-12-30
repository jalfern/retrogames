# STATE — forge lane c (M5 Studio 1), session 2026-12-29/30, 3h box — one ship

## Shipped this session

### ADVENTURE: the guard law — a dragon never leaves the room holding its
### guarded object (#12494 → PR #12502 → merged)

- SCOUT ADVENTURE round 2 (slot c): the warden tick answered `SCOUT
  ADVENTURE` on an empty board; the ladder ran first and claimed nothing.
  Played as a player: attract + variant picker, the manual's Game-1 opening
  (gold key by overlap, carry-open gate rite, sword, Space drop), the death
  card + R rise with the world intact, the Y-seat on its full clock, phone
  390x844 + 844x390 on CDP touch (stick-walk dx 68.4 both orientations, A
  face tapped); zero pageerrors on every leg.
- The top gap, built same session: the manual's BAD MAGIC guard law.
  `DRAGON_TEMPLATES` carry the posts (Grundle: magnet/bridge/blackKey;
  Rhindle: whiteKey/chalice; Yorgle: chalice, dynamic); `guardTarget` reads
  the floor only; the roam branch hovers the guardian onto its object and
  the seam code never runs while the object lies; `seamFollow` (#3441) bows
  to the law; the course dice are untouched so every `?seed=N` replays.
  The anchor releases with the object, so bat/magnet/hand still move the
  world. Guide tab teaches it.
- Proof: `adventurecheck` 321/321 (the #12494 section: anchor holds 300
  ticks + settles, deterministic release, the lure pins Grundle on a dropped
  black key, Yorgle's chalice post, seam gate) + two mutants, each red.
  eslint clean on changed files; build 9.1s.
- Scout record: `scout-log.json` Adventure round 2, found 6 — five OPEN
  bullets in the README: Yorgle's floor-key fear + room avoidance; the
  open-jaw slay immunity; the one-clock chomp cadence; the missing torch-lit
  dark rooms; the phone A face reading FIRE (no `pad` declared — faceLayout
  default over the game's DROP verb, the #11970 family; a one-line `aLabel`
  fix owed to its own PR). Ruled out by play: the 4+ object blink rule, the
  gate re-close fumble, dragons phase-walling (#3489).
- Harness fix the scout run forced (same PR, harness-only): the frozen-jaw
  mutant had survived since #10807 — a second `if (sim.chew)` site (the fang
  glint) made the "one site exists" regex vacuous while `plant()` replaces
  only the first occurrence. Now a count equality (every chew read gated,
  comments stripped) PLUS an anchored pin of the #1588 bite-frame block —
  the count alone is vacuous against this mutant. The drop-rite guide mutant
  re-killed (the new guide line said "drop"; rephrased to "leave").

- Handoff note: the heist nightly is red at merge time (advisory, not
  blocking; forge-merge said SKIP-free and main-ok passed). Not this lane's
  owner — the warden's red-main owner (#6192) picks it up.

## Next queued game

- No `next`-labeled issue; the ladder's scout rung is the next draw. The
  #12494 open bullets are the ADVENTURE follow-up queue — the `aLabel:
  'DROP'` pad fix is the smallest player-visible one and a clean first
  slice; Yorgle's floor-key fear is the next fidelity rung after it.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=c work=#12494 peak=216619 compactions=1
