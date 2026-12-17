# SAVE THE FAMILIES — *one room, two verbs*

Slice 1: one room, two verbs. Slice 2: the BLOCKER GLOOM. Slice 3: the
CARAPACE GLOOM. Slice 4: the TELEPORTER GLOOM. Slice 5: THE CROWD. The first
slices of the shelf's dual-stick horde game, in the spirit of
Robotron: 2084 (Williams, 1982) — **our own cast, our own house, our own
look**. The mechanics are rebuilt to the classic's bar; the characters, the
stages and the names are invented here (docs/ART.md: never copy the
original's sprites or art).

## The look (the page this game owed — ART.md rule 1, written at slice 3)

- **Remember seeing:** a dark living room where the only bright things are
  the people you must reach and the eyes of the things that must not.
- **Technique:** RETRO bar — 320×240, chunky code-generated pixel sprites
  (string maps, one map px = one canvas px), `imageSmoothingEnabled = false`.
- **Palette and light:** night. The field is dark wood and violet wall under
  a vignette; ONE warm light source — the door's spill — because the door is
  where the family slips in. The horde carries cold cyan eyes; the family
  carries warm halos. Warm = worth reaching, cold = worth fearing.
- **The one thing with real care:** the GLOOM lurch — a two-frame squash on
  a seeded walk cycle, every shambler out of phase, so the horde breathes
  instead of slides. The plated castes ride the same lurch in their own ink
  (the blocker's steel crest, the carapace's sealed bone shell, the
  teleporter's void-violet rune): the horde reads as a caste, never as noise.
- **Must NOT look like:** JOUST's bright arena sky (our field IS the dark —
  the shapes are legible by what they are, not by a sky) and BUBBLE BOBBLE's
  saturated cave glow (our dark is warm wood and one doorway, not cave light).
- **Ours:** the MARLOW family, the GLOOM, the bolt-thrower, the house —
  invented here; Robotron is the bar for feel and depth, never a model sheet.

## What slice 1 is

The MARLOW family hides in the living room while **the GLOOM** — shuffling
dark things — picks the house apart. You are the last one awake, with the
house's bolt-thrower. The people you're supposed to save are the hardest
thing to protect.

- **Two verbs, two sticks**: WASD moves, IJKL/arrows is the firing stick
  (hold = auto-fire that way, independently of the move); Space/Z fires the
  way you face. A gamepad's right stick feeds the pad's analog aim — true
  360°. Phone: the stick moves, ✕ fires along your last move.
- **The rescue**: touch a family member to save them — **+100 × the
  multiplier**, and the streak climbs (×2 … ×9). MOM, POP, the KID, GRAN and
  UNCLE RAY rotate through the door, each with a palette and a line.
- **The loss**: a GLOOM that reaches them takes them — **and so does your
  own ammo** (the issue's named tension: every shot is a line you draw
  around the people). The room flashes red, the streak dies, the horde grows
  by one, and another slips in through the door after a breather.
- **The GLOOM law** (slice 1's one enemy type): constant-velocity drift in
  8 directions, wall bounces that turn the axis inward, direction changes
  only at a seeded cadence ([60,139] ticks). Speed scales with the round
  (+0.06/round, capped 1.25).
- **The rounds**: rescue to clear the room — the next round re-garrisons at
  min(1+round, 6) GLOOM. A GLOOM that reaches YOU costs a life (three);
  zero lives is game over → the marquee.

The autopilot (`bot.js`) that runs the attract demo is the **same brain**
`savefamiliescheck` graduates on: it clears the room on seeds 0–4 with ≥3
rescues and zero deaths in 3600 ticks — the issue's proof that a room can be
cleared by fleeing in a safe pattern. It protects the family first: it never
fires a line that crosses them, and never fires with them at its feet.

## What slice 2 is — THE BLOCKER GLOOM

The horde is not one enemy. From **round 2** the garrison carries one plated
GLOOM per two (`garrisonPlan`, capped at three) — the issue's second named
law: *"one blocks your shots until flanked."*

- **The plate**: the blocker's facing IS its drift axis, and a bolt that hits
  the facing hemisphere is **EATEN** — consumed with a spark, zero damage,
  the blocker stands. Only a bolt from the side or behind kills it. The
  hemisphere test is the bolt's **direction** against the facing (dot < 0 =
  coming at the plate), never proximity.
- **The read**: the blocker rides slice 1's lurch in a colder steel shell, and
  its facing carries a drawn **crest** — a pulsing crossbar with bright rivets
  — so which way it faces is legible at a glance. The eaten bolt sparks on the
  plate; the flank kill pops like the others.
- **The sound split**: a metallic tick (`sfxEat`) when the plate eats, the
  splat when it falls — "why didn't that die" is a sound before it is a
  thought.
- **The autopilot learned to flank**: the bot never fires at a facing plate
  (the same direction-dot test); when a plated GLOOM is the only thing
  guarding the family it **orbits** — a wall-safe tangent swing around the
  plate — until the flank opens, then the clean-line shot falls. Survival
  still wins: the orbit only rides the move-to-kin branch, never the flee.
- **Slice 1's room is untouched**: round 1 garrisons pure drifters and the
  run hashes **byte-identical** to slice 1's (the check pins it — the
  pure-drifter room is the regression witness).

## What slice 3 is — THE CARAPACE GLOOM

The horde is not one enemy, and not two. From **round 3** the garrison
carries carapaces too (`garrisonPlan` — one at the debut, a pair from
round 4, capped at two) — the issue's third named law: *"one is
invulnerable until hit"*, read as **armored until its first hit** (the
README's gap left two readings open; the playtest and the win proof back
this one — an unkillable enemy roaming with the family is punishing, not
tense, and the two-hit shell stays distinct from the blocker's WHERE).

- **The shell**: the carapace rides slice 1's drift law unchanged — the
  armor changes how it DIES, never how it moves. Any bolt from ANY
  direction CRACKS the sealed shell: consumed with a brittle snap, zero
  score, zero death — and the NEXT bolt kills. Omnidirectional, never a
  plate: the blocker's hemisphere test is its alone.
- **The read**: a sealed pale-bone shell with a bright seam glint — the
  one horde member that reads as ARMORED at a glance (the blocker's
  crest says WHERE, the carapace's shell says HOW MANY). Cracked: a
  jagged dark split across the lower shell, the dark inside pulsing
  through — "already cracked, the next bolt pays".
- **The sound split**: a dry brittle snap (`sfxCrack`) — lower and fuller
  than the plate's metallic tick. "It broke, not bounced." The kill still
  lands as the splat.
- **The autopilot learned the shell**: an uncracked carapace carries a
  preference penalty — the bot shoots soft targets and cracked shells
  first and cracks what it must (the bolt is progress, not waste). No
  orbit: the carapace has no plate to flank. The win proof rides it live:
  seeds 0-4 reach rounds 24-28 with two shells alive, 8-12 cracks each,
  zero deaths.
- **Rounds 1-2 are untouched**: the pure-drifter room and slice 2's
  garrison stand byte-identical (the round-1 hash pin is the regression
  witness; the plan pins prove rounds 1-2 carapace-free).

## What slice 4 is — THE TELEPORTER GLOOM

The horde is not one enemy, and not three. From **round 4** the garrison
carries one blinker too (`garrisonPlan` — **capped at ONE**: the bomb never
multiplies, one per room is the law) — the issue's fourth named law: *"one
teleports and explodes"*.

- **The blink**: the teleporter rides slice 1's drift law unchanged, then on
  a seeded cadence (110+[0,70) ticks) it **blinks** — it repositions **beside
  the family** (the hero, when nobody is at the door) at `blinkDist` 18 and
  **never on top** of them: the landing is outside contact range, so the
  telegraph can never be skipped by a touch. A cornered target falls back to
  the room-center direction — the guarantee holds unconditionally.
- **The fuse**: the blink lights it — the GLOOM **stands still** for
  `telegraphTicks` 66 (the standstill is the law: it cannot drift into the
  family mid-fuse), flashing white-hot on an accelerating cadence, with two
  drawn rings: the outer at **exactly** `blastR` 30 ("this far"), the inner
  contracting to the body as the beat runs out. The outrun window, drawn and
  heard (a slow rise through the whole window — when it stops, the ring
  lands).
- **The ring**: at detonation, kin inside are **lost** — by `'blast'`, the
  same ledger as any loss (the flash, the streak, the horde grows); the hero
  inside (unprotected) pays a life through the death path. Other GLOOM
  **stand**: the blast is the GLOOM's against the family and YOU, never a
  horde weapon. The teleporter **survives its own ring** and starts the
  cadence over — a persistent hazard, not a one-shot.
- **The outrun law, measured**: the hero at full speed covers ~138px inside
  the 66-tick wind-up — the ring is 30. The check pins the promise: the hero
  holds RUN and the ring never catches him. The family often flees it too
  (kin flee at 1.2) — cornered kin is why the kill window matters.
- **The defuse**: ONE bolt kills it at any time — mid-fuse the kill lands and
  the ring never does. The bolt is the answer.
- **The read**: void-violet ink with a pulsing rune at the heart and a ghost
  a step away — the blinker is never quite here. Fused: the white-hot flash
  and the drawn rings own the room's attention. The sound split: a fall-then-
  snap warble for the blink, a slow rise for the fuse, noise and a low body
  for the ring — the loudest thing in the house since a rescue was lost.
- **The autopilot learned the fuse**: a fused teleporter is a **ring, not a
  body** — the bot's threat reach becomes `blastR + 12` and it outruns the
  reach; a target bonus makes the defuse the first shot (the hold-fire laws
  still rule — a line across the family is never drawn, even at a bomb). The
  stress proof rides it live: hold fire and the bombs ARM — across seeds 0-4
  the bot's feet still outrun every ring (zero deaths), with blinks and
  booms in the run.
- **Rounds 1-3 are untouched**: the pure-drifter room and slices 2-3's
  garrisons stand byte-identical (the round-1 hash pin is the regression
  witness; the plan pins prove rounds 1-3 blinker-free). From round 4 the
  castes eat the whole slate (the founding drifters hit zero) — a lost rescue
  still feeds plain drifters back in through the respawns.

## What slice 5 is — THE CROWD (multi-kin herding)

The room rescued ONE person at a time; the classic's wave is a crowd. Now the
MARLOW family seats a **crowd**: `kinSeat(round) = min(1+round, 4)` slip in
through the door — the first at round start, the rest one per `kinReentry`
breather while the room seats below the crowd AND the round still needs
saving — and the room clears when `kinQuota(round) = kinSeat(round)` rescues
land: **rescue the whole seated crowd**.

- **Every kin carries slice 1's law** — wander, and FLEE the nearest GLOOM
  within `kinFleeR`: the crowd scatters the moment the horde presses and
  clusters while it doesn't. The panic "!" and the halo ride EVERY kin.
- **The loss ledger is per-kin**: a GLOOM, your own bolt, or a blinker's ring
  takes THAT kin — the streak dies, the horde grows by one (capped), and the
  door seats the replacement after the breather. The ring takes **every** kin
  inside it, one ledger line each.
- **The herding play** (the gap's namesake): the crowd is the fuel. Stand
  between a GLOOM and a kin and the fleeing kin runs to your arms; mass the
  GLOOM at the cluster and mow them while the crowd scatters outward. Every
  MARLOW is a line your own ammo must not draw — the issue's tension, scaled
  by the crowd.
- **The teleporter's law is unchanged**: it blinks BESIDE the **nearest** kin
  (the hero when none is in the room), never on top, fuse lit, ring the same.
- **The bot grew two laws from the crowd** (attract + win proof): blink
  vigilance — a bomb about to blink lands beside its target kin, so the
  landing point is a threat **before it exists** (the bot reads `blinkT`);
  and soft avoidance — the rescue path curves AROUND GLOOM instead of
  oscillating at the threat boundary into the wall corner. The stress proof
  rides it live: hold fire, seeds 0-4, zero deaths.
- **The HUD reads the crowd**: the bottom-right family status carries the
  count (`HIDDEN ×2`), and AT RISK means ANY kin is under a GLOOM's nose.
- **The garrison laws stand**: slices 2-4's plans are untouched — round 1
  reseats (the crowd IS the slice), and the round-1 hash pin retires with the
  byte-identical era it witnessed.

## Engine notes

- `sim.js` is **pure and deterministic**: no `Math.random`, no `Date`, no
  DOM — every pick rides the seeded LCG (`gs.rng`), so the same seed + pad
  stream hashes hash-for-hash (the determinism law). Juice (particles,
  shake, the flash, the popups) is render-side only and never reaches
  `state()`.
- One fixed timestep (`SIM_MS = 1000/60`); the loop owns its clock; the
  contract's first `step` closes the loop lock.
- 320×240 at pixel scale, `imageSmoothingEnabled = false`, CSS fit scaling.
  The HUD rides top-CENTER (score + ×mult) and the bottom band (lives ·
  round · family status) — the corner-clearance law (#2899): no meaningful
  ink in the canvas's top corners.
- The room is drawn, not decorated: seeded plank grain, a two-tone rug, a
  vignette, and a door in the right wall with a warm light spill — the door
  is where family members slip in (the re-entry story is the room's own).
- Contract-wired (`exposeGame`, id `save-the-families`, `reads` includes the
  aim fields). DEV hooks: `window.__stfTest` (state/hash/step/reset, plus the
  test-seat hooks `lastLife`/`hurt`/`plateFront`/`carapaceFront`) and the
  DebugKit F1 panel (spawn a GLOOM / plate a GLOOM / carapace a GLOOM / lose
  the kin / clear the room / next round). `?seed=N` is honored at the
  human-start site (seed pinning, #737) and reported through `exposeFeedbackState`.
- All art generated in code (`art.js` — string-map sprites, a cached floor
  per seed), all sound synthesized at runtime (`audio.js` →
  `AudioController`): the rescue arpeggio RISES with the multiplier — the
  streak you can hear — and the lost rescue lands as a falling sting under
  noise.
- Slice 2's blocker law lives in the sim (`garrisonPlan`, the eat branch of
  the bullet×horde collision) — the art and the sound only READ the event;
  the crest is painted from the entity's live facing. `stateHash` carries a
  blocker's kind and no drifter's, so a pure-drifter room's hash never moves.
- Slice 3's carapace law lives in the same two places (`garrisonPlan`'s
  carapaces, the crack branch of the bullet×horde collision) — but the seal
  is **sim state, not sight**: `stateHash` carries the carapace's kind AND
  its cracked state (`,C0`/`,C1`), because whether the next bolt pays is the
  run's truth. The pure-drifter room's hash still never moves.
- Slice 4's blinker law lives in the same places again (`garrisonPlan`'s
  teleporters, the cadence branch of the horde loop) — and the fuse is
  **sim state, not sight**: `stateHash` carries the blinker's kind AND its
  fuse (`,T0,<blinkT>` while it drifts, `,T1,<tg>` while the ring is coming).
  The art only READS the fuse (the rings, the flash); the pure-drifter room's
  hash still never moves. DEV benches: the `teleFront(dist)` hook and the
  `BLINK A GLOOM` DebugKit seat.
- Slice 5's crowd law lives in the sim (`kinList`, `kinSeat`/`kinQuota`, the
  door's breather cadence) — membership IS aliveness (a kin leaves the list
  the moment it is rescued or lost; the re-entry timer seats the
  replacement). The art and the HUD only READ the list. `stateHash` carries
  every kin's live fields AND `rescuedRound` — the crowd and the quota are
  the run's truth. DEV hooks: `__stfTest.state().kins` (the crowd's positions)
  and the DebugKit's quota readout.

## Verify

```bash
npm run savefamiliescheck     # 141 pins: boot, the GLOOM law, the rules,
                              # the CROWD law (the seat ramps 2/3/4 and caps,
                              # the quota is the whole seated crowd, the
                              # door's breather seats and resets on a
                              # departure, the per-kin flee, the ring-takes-
                              # the-crowd ledger), the BLOCKER law (garrison
                              # plan, front-eaten / flank-killed, plated
                              # containment), the CARAPACE law (garrison ramp,
                              # crack-from-four-directions, omnidirectional-
                              # never-a-plate, the hash watches the seal), the
                              # TELEPORTER law (garrison ramp, the blink beside
                              # the nearest kin / the hero and never on top,
                              # the standstill, the ring by 'blast', the
                              # MEASURED outrun, the defuse, the hash watches
                              # the fuse, containment, and the live stress —
                              # hold fire, the bombs arm, the feet outrun
                              # them), the ledger, the win proof (seeds 0-4),
                              # the determinism law and the round-1 hash pin —
                              # plain Node, no browser
CONTRACT_ONLY=save-the-families npm run contractcheck   # the __game contract
```

Fail-once proof (the build track, no mutant suite for a new game): removing
the GLOOM's left-wall clamp turns `savefamiliescheck` red on containment
(50/1); restored, it is green again. Slice 2: flipping the plate's eat
condition (`dot < 0` → `dot < -99`) turns it red on exactly the three front-
bolt pins (62/3); restored, it is green again. Slice 3: flipping the
carapace's crack condition (`!e.cracked` → `e.cracked`) turns exactly the
fourteen crack-law pins red (74/14) — the plan, containment and round-1
hash pins stand, because the flip touches only the crack branch; restored,
it is green again. Slice 4: flipping the standstill (`e.tg > 0` → `e.tg < 0`
— a fused bomb that keeps drifting) turns exactly the fifteen fuse-law pins
red (108/15) — the stress seeds die with it, because a drifting bomb catches
the family — the plan, blink, containment and round-1 hash pins stand;
restored, it is green again. Slice 5: pinning the quota check
(`rescuedRound >= kinQuota` → `>= 99` — the room never clears) turns ten pins
red — the rescue/quota law and everything downstream of round progression
(the stress and win proofs die with it, because no round ever deepens);
restored, 141/141 green again.

## Honest gaps (the issue's remaining laws — one slice each)

1. **GLOOM reactions** — the classic's horde presses and scatters around a
   confident hero; the GLOOM is blind to you (its law is the drift).
   Threat-aware movement (and the herding it enables) is a gap.
2. **The house beyond the room** — the original's signature look is the
   split view of the arena; our room is one screen. Doors onward (a house
   with rooms behind it, or a second viewport on the horde) are a look gap.
3. **Per-member flavor** — the roster rotates palettes and lines, but each
   family member could carry a small habit (the KID bolts for the door, GRAN
   hides) — readability of WHO is at risk is a feel gap.