# JOUST — `/joust`

Williams' 1982 cabinet, rebuilt to the rules that made it recognisable: two
riders on flying mounts, one lance each, and the one law — **the lower lance
loses**. No enemy bullets, no power-ups: a joust, a troll hand, or the lava.

## Look

- **Remember seeing:** two riders crossing lances over a prehistoric dusk
  arena, lava light rising from below the stone.
- **Technique:** chunky pixel sprites at arcade resolution, every sprite
  generated in code at runtime; no 3D, no vector.
- **Palette and light:** indigo-to-violet night gradient with deterministic
  stars; grey chipped-stone ledges; tan ground band; lava orange. The light
  source is the lava below, not the sky — ridge lines and ledge feet sit in
  its warm shade.
- **The one thing that gets real care:** the joust — the rider-and-lance
  silhouette at the moment the lances meet, the rule the cabinet is built
  around.
- **Must not look like:** the shelf's generic navy-and-stars night titles
  (space, not dusk), and GRIND CITY's 3D neon (chipped stone and pixel, not
  vector light).
- **Ours:** our own pterosaur mounts, knights and arena; the named cabinet is
  the bar for feel, never a model sheet.

## Files

| File | What it is |
|------|-----------|
| `sim.js` | The whole game as pure `step(gs, input)` at 60 Hz. Zero `Math.random`, zero DOM, zero `Date` — the same tick sequence in Node and in the tab. This is what `scripts/joustcheck.mjs` imports. |
| `waves.js` | The endless wave schedule as DATA (ten wave types, cycled for ever): ledge segments, hand columns, spawn rosters, rider start lines. Terrain is geometry, not tiles, so the harness can audit pit widths offline. |
| `planner.js` | The deterministic autopilot. It scripts the attract demo and *is* the winnability proof the harness runs. Threat-first: dodge the hand, escape the lava, leave the column of a rider that could arrive above you, then bank the egg, then joust — in that strict order. |
| `sounds.js` | The SFX table, as pure data. Each event class maps to a recipe of `AudioController` voices — the cabinet's growl, wing-flap crash and egg-tinkle grain — so `joustcheck` can pin the timbres in Node (a recipe is a list of `tone`/`sweep`/`noise`/`fanfare`/`death` voices; no two event classes may share one). `index.jsx` plays it, it owns no inline audio params. |
| `art.js` | Every sprite drawn at runtime: pterodactyl riders (3 wing frames per palette), speckled eggs with late cracks, the three-fingered troll hand, brickledges, lava with flicker crust, gradient sky with deterministic stars and two mountain ridges, 3x5 font. |
| `index.jsx` | The React shell: fixed timestep (250 ms catch-up cap), attract/pause/over screens, keyboard + touch, the `__joustTest` DEV hook and the DebugKit panel (F1: live state; cheats: smite foes, next wave, drop ledge). |

## The rules that are load-bearing

1. **The joust.** On any rider-vs-rider contact, the rider whose centre is
   lower on screen dies; within ±3 px both fall. The winner bounces. There is
   no other way to kill a rider except lava/hands *for hazards* — eggs come
   from joust kills only.
2. **The egg chain.** Every joust-killed bounder drops a bounder-egg, every
   hunter a hunter-egg; touch banks it — the wave's egg chain climbs
   250→500→750→1000 and caps, a death or a new wave resets it, and an egg
   caught before it touches ground pays a +500 catch bonus on top (the
   cabinet's table — Mastering Joust / Coin Slot #V8N4). A left egg does NOT
   become a rider directly: after resting 4 s it cracks into a **harmless
   hatchling** (#10951 — the cabinet: "this hatchling is harmless and may also
   be destroyed by touch before the knight mounts a new buzzard"). Two seconds
   later a riderless buzzard descends and carries it off as the next-stronger
   rider (bounder→hunter, hunter→shadow lord) — or the player touch-kills the
   hatchling first, which pays through the same chain ladder with **no catch
   bonus** (TV Tropes: "the award for destroying eggs and hatchlings
   progresses with each one collected"; the +500 is egg-only). Lava and
   crumbling ledges claim hatchlings too, with no score. Shadow lords drop
   nothing — the chain ends there.
3. **Flap vs glide.** Thrust (net −0.067 px/t²) beats gravity; sideways
   travel is a lean-and-glide (a tilted mount slides down its own tilt even
   unpowered). Flapping to steer is the anti-pattern this build learned the
   hard way: net lift while steering pinned the autopilot to the ceiling for
   a whole wave while eggs fell past it.
4. **Hazards.** Lava kills anything with feet past y=212 over a pit; troll
   hands CATCH riders below their tip — and (since #4206) *sinking* riders
   whose feet cross the tip, because the cabinet's hand catches the feet, not
   the centre; riders rising through the column stay legal. The catch is the
   **grip** (#13198, scout round 4): the cabinet does not kill on contact, it
   draws the mount toward the lava and lets the rider fight free ("escape by
   flying away fast and breaking his grip" — 7800 manual; "repeatedly
   pressing the 'Flap' button" — the arcade walkthrough). A gripped rider
   hangs upside down under the tip while the hand keeps its cycle; over a pit
   the drag ends in the well unless the grip breaks — four flap presses for a
   player, a deterministic struggle budget per foe kind (bounder 36 / hunter
   54 / shadow 72 ticks); a hand that retracts empty-handed throws the rider
   down. Foe knights are caught too ("if any player or enemy knight flies too
   close to the lava, the troll's hand will emerge") — the pterodactyl never
   lands and is never caught. Landing crooked (>0.87*0.6 rad ≈ 30°) is a
   crash; ledges marked crumble fall 100 ticks into any ride.
5. **Credit.** A terrain kill pays 50 **only while a rider is alive** to be
   the hand's target (`targetOf`); the kill event carries the amount actually
   credited, so the popup and the score can never disagree (#4206 — a bounder
   walking into lava during a respawn used to wave a phantom +50). The
   player's own death pays the cabinet's mercy 50 (GameFAQs / TV Tropes:
   "death by lava costs 50 points"); the death event carries the credited
   amount so the popup and the ledger stay honest (#10913).

## Honest deviations from the cabinet (ledger)

- **One mount.** The issue asks for "the pterodactyl"; the original cycled
  ostrich→vulture→bat→stork→dragon across levels. The mount stays the
  pterodactyl and the *waves* carry the difficulty curve instead.
- **Named archetypes.** The issue names them Bounder / Hunter / Shadow Lord —
  those names ship (they map to the cabinet's lander/helter+stalker/shuttle
  family; "Shadow Lord" is the Joust 2 name the issue chose).
- ~~**Waves end at five** with a victory screen; the cabinet looped
  forever.~~ **CLOSED by #10911**: the schedule loops for ever and the run
  ends only when the lives do (spec: the ROM disassembly `JOUSTRV4.ASM` —
  waves 1–80 unique, 81–90 loop; the port cycles its ten wave types). Two
  standing deviations ride along: the cabinet fields **80 unique waves**, the
  port cycles 10; and the cabinet's wave 7 fields a **team of identical
  riders** — no team wave is built here, so wave 7 fields as standard `S`
  (letter kept faithful, roster shape a known gap). Score keeps its
  1UP-every-10k anyway.
- **Scores**: the enemy table is the documented cabinet one — Bounder 500 /
  Hunter 750 / Shadow Lord 1500 (7800 manual scoring; StrategyWiki; #13317
  item 2 replaced the port's 200/400/800). Terrain 50, death mercy 50, wave
  bonus 500·n and PERFECT 1000 remain the port's own value family. Eggs
  follow the documented chain (250→500→750→1000 per wave, reset on a death
  or a new wave, +500 caught mid-air); the old flat +100 was never a cabinet
  value (#10816 round 3).
- **Crumbling ledges** are the issue's request (the cabinet's are static);
  the ride tolerance is 100 ticks, then the ledge is gone for the wave.
- **Hands** rise from fixed columns with per-wave periods (360→210 ticks);
  the cabinet's hands track the player more cleverly.
- Music is an original D-minor march — deliberately **not** the Rachmaninoff
  quote the cabinet used.
- **Hatchling behaviour** (#10951): the cabinet's hatchlings hop about
  aimlessly; ours fidget in place with deterministic hops (the sim's law:
  zero `Math.random` anywhere — the period seeds from tick parity). And a
  riderless buzzard whose hatchling was destroyed en route flies off empty
  instead of waiting forever — the cabinet's docs are silent on it, and the
  choice keeps the wave clearable.

## Verifying

```bash
npm run joustcheck    # Node, no browser: 182 checks — physics literals, joust
                      # rule, egg chain + egg score chain, the egg's ledge
                      # bounce (#11095 — damped restitution, damp-out,
                      # point-blank settle, no mid-air bonus after the touch),
                      # wrap, hands (the catch is the grip #13198: hang under
                      # the tip, four presses break it, the well burns the
                      # rider who never fights, foe struggle budgets, sinking
                      # feet-grab, feet-clear + rising crossings, terrain
                      # credit #4206), lava,
                      # crumble, wave ledger recomputed event-by-event, the
                      # endless-schedule loop audit (#10911 — a forced-clear
                      # pilot cycles the whole schedule by hand: letters
                      # S,S,S,G,E,S,S,P,G,E then replay, bonus 500×display wave
                      # for ever, wave 8 fields and survives with its own
                      # pterodactyl, wave 11 fields wave 1's literal content),
                      # the frozen wave-3 ambush
                      # world (#4182), hash-for-hash determinism, egg-blind pilot
                      # proof that the hatch chain is live, the SFX table
                      # (every event class present, no two share a recipe, the
                      # growl / wing-flap / egg-tinkle are the pinned timbres),
                      # and the carved-rock ledge gates (#5200 — chip notch,
                      # stepped seam, broken strata, no rivet-mirror glints,
                      # per-position variety, renderer wiring)
npm run joustdive     # Chrome, real keys only (advisory tier, JOUST_URL to
                      # point at another port): attract alive → 1P start →
                      # wings+arrow travel → flap climbs → pixels where the
                      # sim says → three honest lava deaths → GAME OVER →
                      # Enter restarts clean → 2P mounts → zero page errors
npm run lint:joust    # the scoped eslint gate (also runs in CI `static`)
```

Fail-proven: inverting the joust sign (`diff < -CFG.joustTol`) turns
`joustcheck` red 9 ways; the girder trio (`--mutate` straight seam /
same-stamp-for-every-tile / zeroed cap notch) reddens the carved-rock
gates (#5200).

## Honest gaps

- **The troll's grip has no struggle beat** (scout round 4, #13198): the
  cabinet's hand does not simply kill — it catches a low rider and draws the
  mount toward the lava, and the grip can be broken by flapping ("If the
  Troll captures you, you may be able to escape by flying away fast and
  breaking his grip" — Joust manual, Atari 7800 CO24857; the arcade
  walkthrough: "Players can escape the troll's grip by repeatedly pressing
  the 'Flap' button"). This port's hand kills on contact below the tip
  (sim.js's hand path), so the cabinet's signature hazard has no skill beat
  and the death reads as arbitrary. CLOSED (#13201), same session: a
  gripped rider hangs from the tip, the hand's descent drags them to the
  lava, and flap presses (or a foe's struggle budget) break the grip.
- ~~**A dead-even joust is a DRAW in the cabinet, a mutual kill here**~~
  **CLOSED (#13317)** (scout round 4): "If the mounts are at the same
  level, the joust is a draw" (7800 manual); the arcade walkthrough has a
  same-level collision "knock you both backwards a little and turn you both
  around" — nobody dies. Both pair passes (foes AND the other seat) now meet
  a tie clash inside `joustTol` with `joustDraw()`: both mounts keep their
  lives, the clash pays nobody, each vx turns away from the other (the
  sprite mirrors on travel, so both visibly turn), a small pop lifts them
  clear, and a 24-tick joust grace makes one collision one bump. The
  `joustdraw` event carries the grey burst, the DRAW popup and its own dull
  double-thock; the joustcheck legs pin the draw in both paths, the grace
  and the timbre.
- ~~**The enemy score table is not the cabinet's**~~ **CLOSED (#13317
  item 2)** (scout round 4): every documented table reads 500 / 750 / 1500
  for Bounder / Hunter / Shadow Lord (7800 manual scoring; StrategyWiki;
  TV Tropes reads 500/750/1000 — the 1500 shadow price wins as the more
  widely documented). `CFG.score` now ships that table, every popup and the
  final score agree with it, and the joustcheck wave-ledger audit reads the
  SAME `CFG.score` the sim prices with — the hard-coded copy that hid the
  200/400/800 drift is gone.
- ~~**No gray spawn pads and no materialize beat**~~ **CLOSED (#13317
  item 3)** (scout round 4): the cabinet's riders "materialize for the first
  time in the gray spaces on top of the ledges", protected from attack until
  fully materialized (7800 manual); enemy knights appear "at one of four gray
  'spawn points' … noted by the gray platforms". The port now derives 2-4
  gray pads per wave from its own terrain (`padsOf` — ground slabs first,
  then floating ledges), paints them as cool-grey slabs with a lit top edge
  and a slow glint (`paintPads`), and the roster materializes on them in
  order: the wait delay expires into a 45-tick `mate` beat — the sprite fades
  in under a grey scanline veil — and the joust path refuses a `mate` rider
  outright; the beat ends in flight (`hunt`). Two deliberate residuals: the
  PLAYER side still respawns with the invuln blink rather than a pad
  materialize (the respawn-protection law predates this round and its pins
  stay), and the egg-hatch mount stays immediate (the cabinet gives that
  mount no materialize beat of its own).
- ~~**The hazard progression starts at full strength** (scout round 4): the
  cabinet's waves 1–2 sit on a floor covering the lava pit, the floor burns
  away on wave 3, and the troll inhabits the pit from wave 4 ("After the
  second wave of attacking Buzzard Riders, the Troll's fire burns away the
  bridges"; the walkthrough agrees). This port fields the lava and two
  troll hands from wave 1 (`WAVES[0]`), so the opening waves are harsher
  than the cabinet's gentle introduction.~~ **CLOSED by #13317**: waves 1–2
  now sit on a full floor with no troll hands; wave 3 burns the floor away
  (the pit opens, still no hands); the hands ride from wave 4 on — the
  cabinet's gentle introduction, per the 7800 manual and the walkthrough.
- ~~**The phone's A button reads FIRE in a game with no firing** (scout round
  4): the pad's face button carries the default FIRE glyph, while the
  cabinet's button is the wing-beat control and this game's own controls
  list calls it "beat the wings". On a phone the one visible control
  mislabels the game's core verb.~~ **CLOSED by #13317 item 5**: the
  registry pad declares `aLabel: 'FLAP'` — the cabinet's wing-beat, in the
  game's own word — and `vpadcheck` pins the face; the glyph rides
  THRUST's wing-sweeps (one meaning — sustained lift — one silhouette,
  per `docs/art/pad-verb-glyphs.md`).

- ~~The autopilot clears waves 1–2 and dies in wave 3; the attract demo
  therefore loops the first two waves' worth.~~ **CLOSED by #4182**: the
  pilot now carries a collision look-ahead (`planner.js` flies 13 candidate
  courses through a cloned live sim for one second and takes the line that
  survives, preferring one that wins the joust). The wave-3 bounder ambush
  that killed the reactive pilot — a foe rising from below into the column,
  unseen until the meeting was already lance-height — is frozen in
  `joustcheck` as a tick-2870 snapshot: the old planner dies +39 ticks in,
  the new one survives, and the demo pilot now wins all five waves
  (hash-for-hash deterministic). Costs ~0.3 ms/tick in Node.
- ~~Hands do not punish riders *above* the tip while sinking; the tip-only kill
  rule is simpler and readable.~~ **CLOSED by #4206**: the hand now catches a
  sinking rider whose feet (`CFG.foot`) cross an outstretched tip in the same
  ±9 column — matching the cabinet, whose rising hand catches the feet, not the
  centre. Riders rising through the column and riders with feet clear of the tip
  are untouched; the pilot's bail trigger was rewritten to respect the arrest
  distance that costs (net lift 0.067 px/t² against a tip that climbs 1 px/tick
  during the brake), so the autopilot still clears all five waves. Kill events
  now report the **credited** points, fixing the phantom +50 popup for terrain
  kills during a respawn.
- ~~The floating ledges read as steel girders~~ **CLOSED by the #5200 art
  pass**: `stoneCarve(ti)` gives every 16 px tile its own chip notch in the
  cap, a stepped seam, a broken strata line, an asymmetric glint pair and one
  chisel facet, so no two neighbours stamp alike and no machined straight
  line survives. The warm ground row wears the same carve in its own palette.
  Gaps 2 and 3 of #5200 (troll hand, TOP line) live on as #5255 and #5256.
- ~~**Eggs hatch straight to a mounted rider** (#10912): the cabinet's resting
  egg hatches into a harmless hatchling that a riderless buzzard later mounts;
  the port skips the whole beat.~~ **CLOSED by #10951**: the two-stage hatch
  is in — the egg cracks into a fidgeting, harmless hatchling; a riderless
  buzzard descends to mount it into the next rider, or the player
  touch-kills it first for chain points. Lava and crumbled ledges claim
  hatchlings (no score), a buzzard whose target is gone flies off empty, and
  a live hatchling blocks the wave clear.
- ~~**No special waves** (#10910): the cabinet pre-places eggs on every fifth
  wave, shows S/G/E/P letters between rounds, and fields a pterodactyl as a
  1000-point enemy~~ **CLOSED by #10982** (the G/P letters and the P wave
  they mark moved to #10911 — wave types this port does not run): wave 5 is now the
  cabinet's egg wave — twelve pre-placed eggs and no roster, sitting at rest
  on their ledges and riding the same two-stage hatch a dropped egg does
  (#10951). The kinds climb with reachability: the easy ground holds bounder
  eggs (they crack into hunters), the crumble ledges hold hunter eggs (into
  Shadow Lords), and the top ledge's two shadow eggs are the chain's cap —
  `nextEggKind('shadow')` is null, so they expire silently with no rider. The
  hatch clock is staggered by ledge (ground 240 / crumble 400 / top 560) so
  the wave builds in stages the way the roster waves do. Every wave now
  carries its between-rounds letter (S×4, then E) on the wave event, and the
  letter paints bottom-right during the banner and the clear→next-wave
  handoff. The cabinet's pterodactyl shipped with the same issue as the
  **stall punisher** (#10982 — this repo's reading of the cabinet's
  schedule, per TV Tropes / the arcade FAQ: the flyer appears after a
  predetermined time WITHIN any wave, up to three per wave, deadly on
  contact, 1000 to the lance that meets its beak): a wave that drags on
  draws one — the first after 20 s of play, 10 s between each after. It is
  riderless, tracks the rider's body a shade slower than the mount flies
  (maxV 2.1 vs 2.3), so altitude is the escape: meet it from above and the
  lance wins (+1000, and no egg — it is not on the egg chain); meet it level
  or below and the rider dies (cause `ptero`). It never blocks the wave
  clear: the field wipes to it alone and the wave still ends, the creature
  leaving with the transition — the cabinet's "flies offscreen when the wave
  is cleared", approximated by the wave transition wiping `gs.riders`.
  **Remainder**: ~~the G/P letters and the P wave they mark belong to the
  cabinet loop this port does not run — #10911 owns them.~~ **CLOSED by
  #10911** — the G letter rides wave 4 (the ROM's GLADIATOR arena), the P
  letter wave 8, which fields its own pterodactyl at +8 s, staggered,
  sharing the stall punisher's 3-ptero cap; destroying it is optional (the
  clear check's `foes` filter has always excluded pteros — the cabinet, per
  the AtariAge tip above).
- ~~**The run ends at wave five** (#10911): the cabinet's schedule looped
  forever~~ **CLOSED by #10911** (spec: the ROM disassembly `JOUSTRV4.ASM`):
  the ten-wave schedule loops for ever — the display wave and the 500×n
  clear bonus climb without end, the G/P letters and the P wave they mark
  now ride the loop (wave 4 = G per the ROM, wave 8 = P fielding its own
  pterodactyl), and there is no victory state anywhere: the run finishes
  only when the lives do. The same shape as the open #10871 (DIG DUG).
- ~~**Seat 2 never mounts, and players can never joust each other**
  (#10914)~~ **CLOSED**: pressing `2` on the attract screen mounts the
  second seat (desktop keyboard: seat 1 arrows + `UP`/`X`/`SPACE` flap,
  seat 2 `A`/`D` turn + `W`/`F` flap — the cabinet's second pair), and the
  sim now runs the seat-vs-seat joust on the same rule as foes (`sim.js`
  pair pass): the lower lance loses, dead-even inside `joustTol` was a
  wipeout (#13317 turned it into the cabinet's draw bump), and unseating
  another PLAYER pays the manual's 2000 — 3000 in a
  Gladiator wave (AtariAge manual, label 253; the G waves are display waves
  4 and 9). The 19 new `joustcheck` legs pin win/lose/mutual, both prices,
  the seam wrap, the invuln refusal and the no-egg rule. **Remainder**:
  ~~the CPU autopilot's threat model only knows `gs.riders`, so two CPU
  seats still fly blind at each other~~ — closed by #11035: the planner
  reads the rival mount now (see the gap below).
- ~~**The CPU autopilot flies blind at the rival seat** (#11035): `planRider`'s
  threat model reads `gs.riders` only, and player riders live in `p.rider` —
  so with both seats on the autopilot (the `joust-2p` golden trace, WATCH
  mode on a 2P game) each seat treats the other as scenery: the recorded
  joust-2p run met dead-even twice (t≈247, t≈593) instead of one seat
  winning the clash.~~ **CLOSED by #11035**: `nearestFoe` (the threat and
  joust-from-above rules), `bestCourse`'s near-gate and `simCourse`'s scorer
  now read the rival seat's alive mount when `gs.players.length === 2` — the
  same shape the pair pass reads, so the pilot dodges a level rival, climbs
  above to win the clash, and prices the won unseat (+150, the joustwin
  credit) instead of scoring it 0. The recorded 1100-tick window now jousts
  for real: seat 1 climbs above and banks the 2000 at t≈474, seat 0 returns
  the favour at t≈736 — the trace's shape assertion demands `unseats ≥ 1`,
  and four new `joustcheck` legs plus two mutants pin the won/lost pricing
  and the end-to-end run. **Remainder**: ~~one dead-even meeting still
  occurs in the window — the ceiling mirror trap~~ closed by #11041, next.
- ~~**Two CPU seats can still meet dead-even at the ceiling** (#11035
  remainder): a symmetric mirror trap — both seats run the same rule 5
  ("aim 32 px above the rival"), both pin to the ceiling and converge
  head-on, and the 44 px threat window wakes only ~4 ticks before contact,
  too late to arrest the momentum.~~ **CLOSED by #11041**: rule 3 now
  negotiates the lane on the trap's own signature — both mounts rising
  (`vy < -0.5`), level and closing within 96 px. The higher seat claims it
  (holds column, aims `foe.y - 32`); a dead heat breaks on seat parity. The
  other yields, holds the column and sinks below the pair-pass band, so the
  meeting prices as a WON joust (+2000). It is a hard reflex so the
  look-ahead — whose clone flies the rival passively and would sink both
  mounts into a phantom dead-even death — stays out. The climb gate fires
  ~40 ticks out (enough for the yielder to sink) and only on the symmetric
  ceiling climb; an altitude gate wakes ~7 ticks out (too late) and no gate
  overrides the mid-air hunt, stalling wave-0 clear. `joustcheck` tightens
  the bound to `wipeouts === 0` and adds a mutant that re-arms the trap.
- ~~**Eggs stop dead on landing** (#10915): Mastering Joust — "an egg bounces
  when it hits a ledge"; the port sets `rest` on first contact.~~ **CLOSED by
  #11095**: contact is now checked every tick of the fall (the old
  terminal-velocity-only gate let a short drop tunnel through the surface and
  pop back), the first touch sets `touched` — the +500 catch bonus stays a
  before-it-touches-ground law — and a touch at or above `eggBounceMin`
  returns upward with `eggBounce` restitution: a kill-drop rises ~9 px and
  settles after two hops, so the landing is readable the way the manual
  describes. The resting bob, the crumble law, the hatch clock (#10951) and
  the wave-5 placement are unchanged; `joustcheck` pins the bounce, the
  damp-out, the point-blank settle and the no-bonus-after-touch, proved red
  once by planting the dead stop.
- ~~**A resting egg bobs ~31 px into the rock** (#11098): the resting bob's
  sink carries the egg below the ground row — and below the lava line —
  before the terminal-velocity snap puts it back, so the egg reads as
  buried.~~ **CLOSED by #11098**: a resting egg's y is now its rest pose,
  unchanged while the surface holds — the fall speed no longer cycles under
  `rest`. A surface that leaves under it (a rider-triggered crumble) drops it
  to fall like any other, the same law the hatchling follows (#10951). The
  pin was not free: the bob's oscillating y was part of the deterministic
  geometry the attract pilot's egg-chase flies against, and the pinned run
  died early — so the fix owns the pair. The planner gains a momentum-aware
  threat window (widened by the rider's carry into a diver's column over the
  reversal horizon) and a single-player carry escape (rider-relative aim, a
  level ty that flaps the tilt back at rotFast); the pilot now loops to wave
  42 in 900 s. `joustcheck` pins the resting egg and the crumble drop, proved
  red once by planting the cycling bob.
- ~~**Dying pays nothing** (#10913): the cabinet awarded the dying rider 50
  points (GameFAQs war doc, TV Tropes); the port's `hurtPlayer` credits none.~~
  **CLOSED by a083cdc** (#10994): `hurtPlayer` now credits `CFG.score.death`
  (the cabinet's mercy 50) and the death event carries the credited amount.

## Joust

**JOUST** (`/joust`) is the 1982 Williams lance duel, rebuilt on a pure
deterministic sim (`sim.js`): flap-vs-glide momentum physics where the
**lower lance always loses** (dead-even is a DRAW — both mounts bump apart
and turn, nobody dies (#13317); the lower lance loses against foes *and*
the other seat, which pays the manual's 2000 to unseat a player, 3000 in a
Gladiator wave), an endless wave
schedule (ten wave types cycled for ever — Bounder/Hunter/Shadow Lord,
egg and pterodactyl waves included), and the egg chain — kills drop eggs,
touch banks them, left resting they hatch into the next-stronger rider.
Terrain (ledges, lava pits, troll-hand columns) is data (`waves.js`), which
is what lets `npm run joustcheck` pin the joust rule, the hatch timer,
crumble timing and the wave score ledger before a browser exists; the
attract demo is `planner.js`'s own proven run (since #4182 it outlives the
old five-wave finish — see Honest gaps; the pilot ceiling-pin
bug and its fix are documented in the game README). Verify with
`npm run joustcheck` (`static` gate) and `npm run joustdive` (Chrome, real
keys; advisory tier).

## The look-ahead (#4182)

`planRider` picks its aim with rules (hand > lava > threat > egg > joust),
then `bestCourse` re-thinks it: every candidate course is flown for 60 ticks
in a `structuredClone`d world driven by the REAL `step()` (so bounder
sit-hop timing, seekers, hands, lava and crumble all answer honestly — no
second physics model to drift). Deaths cost 1000+ (earlier worse), a won
joust 150, a won seat clash 150 (#11035 — the pair pass's `unseat` event,
priced like a joustwin), an egg 60; a small deviation weight keeps the
pilot from wandering when nothing threatens. Since #11035 the threat model
and the near-gate also read the rival seat's alive mount (`players[]` never
enters `gs.riders`): in a two-player world the pilot dodges a level rival,
climbs above to win the clash, and banks the manual's 2000. Candidates
include absolute altitudes
(ceiling/floor lines), not just baseline offsets — the wave-3 lesson was
that the surviving line can be the ceiling itself and a relative-only list
loses it when the baseline moves. Hand and lava bails are *hard* reflexes:
the look-ahead defers to them. Crooked-landing unwind now outranks every
soft aim (it fires during threat escapes too, unless the landing spot sits
in an outstretched hand's kill column). `simCourse`/`bestCourse` are
exported so `joustcheck` can interrogate the choice directly; the whole
thing is pure — the determinism pin holds.

## Golden traces (#2402 — the Apple TV port spec)

`public/traces/joust-{1p,2p,death}.{json,trace.json}` are the committed
golden runs: a `retrogames-rec/v1` pad recording plus the full sim state at
EVERY tick (`retrogames-trace/v1`, spec in `scripts/lib/trace.mjs` and
docs/GAME-SHELL.md). The native tvOS port replays the seed + pad stream and
diffs its own state field-by-field — `node scripts/goldentrace.mjs diff
public/traces/joust-1p.trace.json port.trace.json` names the first differing
tick and field.

- `joust-1p` — planner autopilot, 1300 ticks: wave-1 clear, the wave-2
  banner and spawn (the level-change shape), kills + the egg chain.
- `joust-2p` — both seats on the planner, 1100 ticks: the two-seat pad
  contract (`l/r/f` + `l2/r2/f2`), the seats jousted each other — each
  climbs above, wins the clash and banks the 2000 (#11035; the shape
  assertion demands `unseats ≥ 1`) — and the wave-2 banner, with the ceiling
  mirror trap broken (#11041 — no dead-even wipeout in the window).
  Re-recorded after #11041 (pre-#11035 the run met dead-even twice).
- `joust-death` — real keyboard inputs: scripted lean-right-no-flap slide
  off the ledge into lava (~t245), death, respawn, planner resume.

Regenerate: `npm run goldentrace record joust` (deterministic — the files
must come back byte-identical; capture stamps on a feature branch are
`unknown` per the #527 stamp law). Gate: `npm run goldentracecheck` replays
every committed pair and fails naming tick+field when behaviour drifts;
`--mutate` plants a sim bug and proves the gate catches it.

`excludes: ["events"]` — `gs.events` is the shell-drained output channel
(`index.jsx`'s `handleEvents` empties it; the sim itself never consumes it),
so it is a side-effect queue, not state a port must reproduce. Every other
sim field — physics, wave ledger, crumble timers, hands — rides every row.
