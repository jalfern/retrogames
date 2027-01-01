# STATE — forge lane c (M5 Studio 1), session 2026-12-31, 3h box

**Rewritten by the contra-hull session (#12993 — the alien-hull finale
area; claimed live at session start as a half-built slice, shipped in one
PR). PR #13013 merged as `c74c0a9` (squash of head `3d33d80`) via
`scripts/forge-merge.sh`.**

## What shipped this session

- **CONTRA: the hull (#12993)** — the gate core no longer ends the stage:
  it opens the breach, and past it runs the machine's interior — corridor,
  chamber, armored heart — then `win`, with the #2894 loop courtesy
  unchanged. The slice adds `enterHull` (stage transit, not an ending), the
  garrison (rib gunners on the struts, runners, the turret), the heart's
  armor/open cadence, the `HULL_SITES` scripted death cascade (heart last),
  and the carrier-law camera.
- **The two rebases that made it ship**: lane d's boss roster (#13007)
  merged mid-session — the branch rebased over it keeping BOTH systems'
  separation (`warpBoss`/`bossForLoop` from the roster, `warpHull`/
  `HULL_SITES` from the hull; the death cascade runs `enterHull` for every
  boss with a bastion-aware cast). Then mini's leap (#13009) conflicted:
  the leap's `!s.lc` silent-commit gate and the strut law rode ONE
  fire-gate line — mini's session (the leap's own lane) rebased over it
  keeping BOTH conditions, re-fired the evidence at the new head and
  restored the STATE wrap while this session's merge waited on `static`.
- **The air law** — the session's last grave, forensicked to the tick: the
  loop bank's two last-life deaths (seed 6 loop 2, seed 7 loops 4+9) were
  lone-seat corridor kills to a SINGLE stream each. The strut gunner aims
  the LANE (last grounded feet-y), so a stream fired at a mid-hop seat
  crosses its falling arc — and a hop cannot be re-spent mid-air. The
  gunner now holds its round while the aimed seat is airborne (the #3067
  frogman grammar, vertical); runners stay exempt. Threat-side only: the
  autopilot brain and the game rules are untouched (#2917 pattern).
- Gates: `contracheck` **499/499 at the merging head** (`3d33d80`; this
  lane's head ran 494/494 — the leap's rebase added its 5 pins, all
  holding) — every hull pin, the air law pinned in both directions
  (held=0 airborne, deck=5 answered), both #2894 loop legs clear, the live
  chamber-to-win browser leg (`end=win`). eslint clean on touched files;
  `lint:mario` / `lint:fps` / `lint:ai` 0 errors; `npm run build` green.
- **The critic wall, cleared the way the seat prescribed**: criticgate
  refused the merge (no CRITIC verdict on a player-visible squad slice,
  #7781 item 7); the visual path is blocked for contra until a recorder
  exists, so the slice meta re-filed `evidence: measured` +
  `check: contracheck` (two lines, audit-commented on #12993 BEFORE the
  edit, reversible — precedent #12206/#13007) and
  `critic.mjs evidence --pr 13013 --store contra` re-ran the suite from the
  clean worktree at the head and filed the record the gate re-hashes. Two
  records: this lane's fire at `9cdf0a0` (265s), mini's re-fire at
  `3d33d80` (499/499) — the gate merged on the latter.

`DEPTH: lane=c work=#12993 peak=218329 compactions=1`

## The laws the slice adds (all pinned in contracheck)

- **Breach is transit.** `enterHull` is a stage change, not an ending: hero
  x40 no inv, ally on the `enterFalls` law, garrison pre-placed, every
  outside schedule silenced to `1e9`; the heart's guns are fixed arithmetic
  (zero `gs.r` of their own).
- **Strut law** (`CFG.hullGunGate` 72): a rib gunner never fires inside 72px
  — rapGate/jlGate extended to the interior. **Air law** (the strut law in
  the vertical, #3067 grammar): the gunner holds while the aimed seat is
  airborne — a hop cannot be re-spent in mid-air, so the stream waits for
  the deck. Runners exempt.
- **Reach law**: the heart answers only a seat in the firing band; the
  chamber throat is walked in silence.
- **Chamber economics**: gate-core parity — hp 8, the 22px band, one round
  per rearm window; +100/hit, +5000/kill.
- **Death is choreography** (#2885): `HULL_SITES` scripted cascade, heart
  last, zero draws, same finale every seed.
- **Carrier law** (#3060): the camera follows the seat that still STANDS.

## Calibration — the breach audit (the session's hard-won part)

The honest brain bled lives in the hull before it shipped; every grave was
audited to the tick: corridor point-blank graves (strut law), approach
sweep graves at x1388-1412 (reach law), the alone-ally standoff at
`hullWallX - 44` (anchor now INSIDE the band), the chamber-local runner
(moved 1240 -> 1160). The loop bank's two last-life graves came AFTER the
roster rebase — the pre-roster calibration sweep consumed fewer lives en
route, so it never produced the lone-seat state the bastion answers create;
the rebase's own loop legs found them (instrumented every hull-phase stream
with the seat state at fire: exactly one airborne-seat stream per grave).
The three sweep graves (seeds 12/5/6) were proven PRE-EXISTING against
main's sim at `2decd53` before the audit — they win at the gate with lives
0/1/1 there; the hull turns that tick into corridor entry. Pre-hull RNG
streams untouched (all hull code phase-gated).

## Handoff notes for the next lane

- **The director's pass ran mid-session** (05:29:50Z — the hat went to the
  next free squad lane, as planned; `director.mjs status --game contra`
  answers NOT-DUE, nextDue 09:29:50Z, shelf 0/4 unheld — the #8295 wait
  window starts). This merge is a trigger (slice-left): the replan rides
  the clock or a trigger. Lane c ends this session holding no slice
  (#12993 shipped; #12996 hangar is spare/unheld).
- **The squad recorder LANDED mid-session** (#13022 → #13029,
  `scripts/contrabaseline.mjs` — headless recording in the grindbaseline
  shape; an area the head cannot drive is skipped with a note, never
  fabricated). It skips `hull-run` until THIS slice's PR adds the driver
  leg — the `warp:'hull'` browser leg IS that leg, so after this merge the
  recorder drives the hull and the visual path is open for future contra
  slices (lane d's flagged gap, closed). `bridge-run` still skips until
  #12992.
- **No CONTRA polish pass filed** (step 5's second round): past passes are
  CLOSED (#7610, #7611, #12099) and the squad's open slices own every
  remaining depth gap — #12992 (bridge, lane b), #12996 (hangar, spare).
  (#12995 enemy rosters merged mid-session as `b0b3127`, after its PR
  #13009 sat at this same critic wall.) A polish pass would re-state
  owned gaps, which the ownership law forbids. Stated so step 1 reads the
  silence as a decision.
- **Squadgate governs contra work** — never take a non-squad item into
  src/games/Contra/.
- **contracheck's browser legs need an exclusive box**: concurrent Chrome
  work (screenshots) starves the 15s hook cap and the leg dies with
  "window.__contraTest is missing". Run it alone (~200s+).
- The chamber economy is knife-edge for the laser-cool read (slow cool +
  narrow band = fewer hits per leg); the dials (hullCoreHp, hullRearm, the
  band width) are documented in sim.js where they are set.
- Dev server: `npm run dev -- --port 5181 --strictPort`; stop with
  `scripts/devstop.sh`, never pkill. Scratch: `$FORGE_SCRATCH`.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-contra-hull-12993`:
  detached at origin/main after forge-merge cleanup, clean — reusable for
  the next contra resume with `-B`.

## Open questions

- None filed this session. Pre-existing AWAITING jonq (never waited on):
  #12841 (lane:qa, Bubble Bobble behaviors), #12697 (lane:b, GRIND CITY
  ground default) — the warden's sweep takes the defaults.
