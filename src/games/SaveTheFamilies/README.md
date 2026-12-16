# SAVE THE FAMILIES — *one room, two verbs*

Slice 1: one room, two verbs. Slice 2: the BLOCKER GLOOM. Slice 3: the
CARAPACE GLOOM. The first slices
of the shelf's dual-stick horde game, in the spirit of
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
  (the blocker's steel crest, the carapace's sealed bone shell): the horde
  reads as a caste, never as noise.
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

## Verify

```bash
npm run savefamiliescheck     # 88 pins: boot, the GLOOM law, the rules,
                              # the BLOCKER law (garrison plan, front-eaten /
                              # flank-killed, plated containment), the CARAPACE
                              # law (garrison ramp, crack-from-four-directions,
                              # omnidirectional-never-a-plate, the hash watches
                              # the seal), the ledger, the win proof (seeds
                              # 0-4), the determinism law and the round-1 hash
                              # pin — plain Node, no browser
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
it is green again.

## Honest gaps (the issue's remaining laws — one slice each)

1. **The teleporter GLOOM** — "one teleports and explodes": blink-repositions
   beside the family (or the hero) and detonates — a telegraphed blast the
   player can outrun.
2. **A family worth herding** — the game rescues ONE person at a time; the
   classic's wave is a crowd of humanoids, and the herding play (mass the
   GLOOM, then mow) needs the crowd. Multi-kin rooms are the next slice.
3. **GLOOM reactions** — the classic's horde presses and scatters around a
   confident hero; the GLOOM is blind to you (its law is the drift).
   Threat-aware movement (and the herding it enables) is a gap.
4. **The house beyond the room** — the original's signature look is the
   split view of the arena; our room is one screen. Doors onward (a house
   with rooms behind it, or a second viewport on the horde) are a look gap.
5. **Per-member flavor** — the roster rotates palettes and lines, but each
   family member could carry a small habit (the KID bolts for the door, GRAN
   hides) — readability of WHO is at risk is a feel gap.