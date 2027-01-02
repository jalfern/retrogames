# DOUBLE DRAGON — S1 "Walnuts Street" + S2 "the weapons wall" + S3 "the hideout" + S4 "the second dragon"

Jon's #2795 commission ("both flagships starting with double dragon"), the complete
Technōs 1987 arcade belt-scroller. Issue: #2807 (S1..S4 — this issue's four stages
are all shipped). A run now opens the way the arcade did: the kidnapping movie (#2891).

## The look (Rule 1 page — written at the #12691 billboard slice)

- **What the player should remember:** a night suburb brawl under sodium lamps —
  and the billboard building where the fight climbs a ladder to the roof.
- **Technique:** native 320x224 pixel sprites; every backdrop band is code-drawn
  (parallax houses, sagging wires, asphalt grain, lamp pools) — no assets anywhere.
- **Palette and light:** navy night sky over grey asphalt; sodium-orange lamp
  pools are the only warm light; moon and stars above. Night because Walnuts
  Street is after dark in the cabinet, and the lamps are what a street fight
  reads against.
- **The one thing that gets real care:** the fighter pose bank — one
  parameterised body per palette and pose, every state a drawn frame (walk,
  jump, hurt, down, grab, climb). The billboard slice adds the brick facade,
  the sign and the ladder the two-level fight stands on.
- **What it must not look like:** CONTRA (a jungle run-and-gun — it shoots, it
  has no depth lanes) and SUPER MARIO BROS (bright daylight platforming);
  DOUBLE DRAGON differs by being a night melee brawler whose dodge is the depth
  axis and whose stages can stack two fight levels.
- **Ours:** the pixel bodies, the suburb and the sign are our own design; the
  1987 cabinet is the bar for feel and depth, never a model sheet.

## Layout

- `sim.js` — the whole game, DOM-free: waves, enemy FSM (enter/walk/windup/
  attack/back/stagger/down/getup/grab, plus S3's aim/cast for the steel-
  throwers), Billy's move set, stick pickups, the wave-lock camera, scoring,
  the two-stage flow (`enterStage2`, `rescueReady`, Marian's ropes),
  `autopilot` (attract demo + harness brain), `stateHash`. The rng rides IN
  `gs` (`rngState`, `nextId`) so snapshot/restore is byte-exact (#391).
  S4 generalizes the seat: `makeFighter(tag)` — `gs.jimmy` is a second fighter
  on the same physics bank, `targetOf` picks which dragon each thug works,
  `dragonBrain(gs, self)` drives any seat (Billy's autopilot and Jimmy's CPU
  seat are literally the same function), `fighters/activeFighters` feed every
  rule that used to name Billy.
- `art.js` — night-suburb backdrop (sky gradient + stars + moon, parallax house
  silhouettes with lit windows, pylons and sagging wires, chain-link + hedge,
  asphalt with deterministic grain, sodium-lamp glow pools) and the S3 yard —
  corrugated rust wall with riveted sheet joins, transom windows wearing
  sodium light, pipes and valve wheels, swaying chain-lamps (the cast law —
  pools and grounded shadows ride them), hazard stripes, oily concrete with
  seeded swarf and a leaking drum, `DD`/`87` graffiti. The pixel fighters
  (one parameterised `fighter()` per palette/pose, incl. the duel lieutenant's
  cap-and-sweep), Marian on the post, HUD, banners, and an original 5×7 arcade
  font (43 glyphs, width-checked).
- `index.jsx` — shell per docs/GAME-SHELL.md: one rAF loop, fixed timestep,
  attract-first, `?` PauseOverlay, `tapStart`, pad, DEV hooks, contract.

## The laws this game lives by (all pinned by `ddragoncheck`)

- **Depth is the dodge.** The street is a band (`DEEP_TOP..DEEP_BOT`); a swing
  only connects when `|dy| <= 8`. That single line IS the genre — `--mutant`
  plants a depth-blind hit and the check names the harm.
- **The cabinet's meter (#8969).** Five units of health per seat — the
  strength graph at the BOTTOM of the screen, the Taito manual's own
  placement. Melee takes one unit, thrown steel and a grab's beating take
  two; an empty meter costs a life and refills with it; 3 lives; 100-tick
  respawn flicker. The cabinet's instant-death attacks skip the meter:
  Willy's magazine takes the bank outright, as the arcade did. A surviving
  blow buys a breath (#9084): `hitSeat` grants `CFG.hitIFrames` (36 ticks)
  of flicker when the seat lives through the slice, so a surround cannot eat
  the meter on consecutive ticks — one unit per beat, the cabinet's cadence.
- **The breath between fights (#9168 item 1).** Clearing a wave with road left
  drops ONE roast bird in the gap — ahead of the lead dragon, short of the
  next trigger (a fight never opens on top of it), and never doubled while one
  stands. Walk-over eats it: +1 gauge unit, capped at the cabinet's five; a
  full gauge leaves the bird standing for the next wound. The eat never
  scores — the unit IS the reward — and the bird's name takes the hand's
  column for the beat (#9091's label law, food edition: `FOOD_LABEL`/
  `FOOD_INK`, painted after the band). Original in-code prop per docs/ART.md;
  `food-blind` plants the never-eat and the pin names it.
- **Telegraphs.** `windup` (12 ticks) precedes every `attack`; hitting a goon
  in the windup staggers their turn away.
- **Crowd law.** At most two goons may windup/attack at once (`attackersMax`).
- **Spin back-heel** fires when a swing is asked for with two live goons within
  radial reach — boots both ways.
- **Grabs** (Amon/Abobo): mash KICK 3× within `grabTimeout` (52 ticks) or the
  knee takes a life.
- **The rag-doll toss** (#11139 item 1): the giant family (Abobo/Bolo/Mibobo)
  also TOSS — a second answer beside the grab, never inside it. From point-
  blank (`adx <= 26`, same depth, a grounded bare-handed seat, the attacker
  cap and a `tossCool` of 240 ticks all holding) he braces `tosswind` for 26
  ticks — the window to step out of the lane — then `toss`: the man leaves the
  floor (`tossed`, lifted 4.2 px/t, flown 3.4 px/t the way he faces, walls
  zero the flight), takes `CFG.giantToss.dmg` (2 units) on the floor via
  `hitSeat`, and sprawls `tumble` for 30 ticks before he can move. The grab
  law (#7775) is untouched — the toss is its own state pair, its own
  telegraph, its own cooldown; a seat already grabbed is never tossed and a
  tossing giant never grabs. The flight, the tumble and both enemy states
  ride the hash (the enemy bit after the flight-Hits mix, the player bit
  after the suplex mix — the settled anchors stay byte-intact).
- **The charge** (#2810): from mid-distance Abobo telegraphs 16 ticks of
  run-up (`chargewind`), then body-checks the lane at 2.8px/t until it leaves
  the frame — depth still decides; a committed dash whooses past an empty lane.
  The autopilot reads the telegraph wider than a punch's and sidesteps.
- **KO flash**: `gs.scoreFlash` rides the HUD (delta popup + three wave ticks);
  juice only — never mixed into `stateHash`.
- **Chain scoring** (#2882): consecutive takes multiply the payout — 1st KO
  ×1, then ×2, ×3, capped ×4 (Abobo pays 4000 at the cap). A take is a fighter
  KO or a barrel/crate splinter; pickups, stage bonuses and the rescue pay
  flat. The chain dies the moment a seat eats a blow (`playerDies`) or the
  ~3 s window (`chainWindow`, 180 ticks) lapses without a new take; stage
  transitions carry the score, never the streak. `chain`/`chainT` ride
  `stateHash` (pure arithmetic, zero `gs.r`); the ×N HUD tag rides the flash.
- **Stick**: armed Amon drops it on KO; reach + damage double; it dies with you.
- **Stage loop**: the street runs five waves → banner → the next place (street →
  building site → factory floor #7526 → hideout); the loop home re-runs Walnuts
  Street, score carries.
- **The closer** (#7354, #11122): the LAST wave walks in ALONE — BOLO, the
  cabinet's Mission-1 boss, the strongest strongman on the shelf (hp 16, mass
  1.85, score 1800, fist only — no stick). Announced (the banner rides, he holds
  his pose at the frame edge — the duel's own machinery). The depth law, the
  crowd law and the weight ladder rule him like any man; his fall clears the
  street to the STAGE CLEAR banner.
- **The closer's flank** (#11139 item 3): a pair of goons (left + right) walks
  just short of the announced duel as its OWN wave body — the arcade's Bolo
  walks in "with his flank of goons", and the flank arrives ADDITIVELY, never
  as a body around the closer: #7354's solo-closer law is settled.

S2 (the weapons wall, #2807):

- **Contextual PUNCH** — bare = jab; knife = THROW (the delivery, not a wave);
  whip = LASH. KICK stays a kick whatever you hold.
- **Reusable steel** — a thrown knife flies flat down its lane (4 dmg, kills a
  Williams outright) and lands back on the street as a pickup, hit or missed.
- **The whip** — reach 34, catches EVERY standing man on the line, and skips
  downed ones (standing swings don't stomp; the lash doesn't either).
- **Barrels are solid.** Three squat on the street; Billy and the goons must
  ask `blocked()` and walk round them — or hop the waist-high ones (z > 8).
  Three clean hits splinter one: +100, and it spits out the steel inside
  (knife / whip / stick, seeded). Since #7775 gap 3 the quiet street's punch
  is the hoist's grab and the kick the hurl — target practice no longer feeds
  the steel wall; the swing loop is state-agnostic, so the fight's own swing
  splinters too (a man in the lane owns the press) and so does the lash.
  Two traps this taught, both pinned: a goon
  slipping off a barrel must move AWAY from its lane (re-deriving the slide
  direction from the current y ping-pongs on the mid-line), and a body in the
  footprint corner has both axes blocked — `stuckFree` slides depth to the
  nearest open lane.
- **One weapon in hand** — walking over a second weapon while armed does
  nothing; death costs what you hold (the stick law, generalized).
- **The stick beat** (#2819 polish) — landed steel stands in the asphalt ~20
  ticks, quivering, before it becomes grabbable; a blade in the ground cannot
  be yanked out. The whip holds a white crack-flash for 4 ticks on the tick
  it bites (`b.lash`); splintered wood reports its spot (`gs.fx`, juice-only)
  so the shell showers staves there, and its cargo clatters out with two
  decaying hops (`p.clatter`). Labels tint per weapon (steel white / leather
  brown / wood gold) and a knife on the street winks steel every 24 frames.

S3 (the hideout, #2807):

- **Two stages, one run** — clearing Walnuts Street opens `stage 2`: the
  industrial yard (crates refill where barrels stood, Marian spawns tied at
  the end, banner announces `STAGE 2 / THE HIDEOUT`), score carried.
- **Casters** — an armed Williams holds mid-field and COCKS a 16-tick aim
  before the blade flies flat down its lane. On the line it costs a life;
  ten deep it whizzes past; a crate between you eats it; and every escaped
  blade lands as pickable steel — reusable in both directions. The depth law
  is the only answer, thrown edition (`blade-blind` mutant guards it).
- **The duel** — the arcade's stage-2 boss is Williams himself: 10 hp, 800
  points, faster than his namesakes. **Steel runs (#2948)** — his belt is ONE
  knife: a cast spends it, and the lieutenant walks his blade back off the
  asphalt to re-arm (the arcade's knife-retrieval duel). Whoever reaches the
  steel first owns it — the dragon can DENY the cast; denied of every blade he
  never re-aims, only brawls. A fist in the duelist's range outranks his fetch,
  and #2819's stuck-beat holds for fetchers too — a blade still quivering in
  the dirt belongs to nobody yet. The duel wave closes only when he falls, and
  the stage does NOT clear yet — the rescue must be earned.
- **Marian's rescue** (`rescueReady`) — the ropes are untouchable while any
  duelist lives (pinned). Two punches after the win free her: +1000, the
  cheer, then the run loops to Walnuts Street with `cleared` earned.
  `rescue-blind` (a run that can never end) is a named mutant.
- **Stage readout** — the HUD wears the chapter's pill (`1-1` through `4-1`,
  #7755) beside the wave ticks; the rescue pays the cabinet's THANKS, BILLY.
- **The cast law** (#2877) — the swaying chain-lamps are the yard's key
  light: the warm pools ride their lamp's sway, and every grounded shadow
  (dragons, goons, Marian, crates, drums, spilled steel) leans AGAINST the
  lamp overhead, per-spot phase. The street's sodium fittings are dead — the
  cast gates off outside the yard. Shadows are juice: they ride the render
  clock, never the sim, never `stateHash`. Same pass: 28 frozen-hash swarf
  chips by the oil seeps, and one leaking drum keeps a 72-tick drip beat.
  `same-phase`, `street-on`, `shimmer` name the harms if it breaks.

S4 (the second dragon, #2807):

- **Co-op is the default seat** (Jon's multiplayer rule): Jimmy Lee fights beside
  Billy on a fresh cabinet — same physics bank, own bank of three lives, CPU-driven
  until a human takes the keys. `?solo=1` declines the partner; the SHELL defaults
  co-op while `sim.makeGame(seed)` defaults solo so every S1..S3 law fixture still
  drives exactly one dragon.
- **The crowd splits by nearest** — a thug commits to the dragon closest and only
  switches when the other gets 24px meaningfully closer; windups, charges, casts
  and grabs finish on the dragon they started with (`ally-blind` mutant guards it).
- **The meter wears on both seats** — a blow takes the meter of the seat it
  finds, not Billy by name; lanes, blades and knees all resolve against
  whoever owns the lane, and only an empty meter (or the magazine) costs the
  bank.
- **Game over only when both banks run dry** — a drained seat goes dark, the
  partner carries the street, and the fallen dragon rides the **second wind**:
  one life back when the next stage opens (`seat-blind` mutant guards it).
- **Crowd law grows**: two attackers pile on a lone dragon, three with two
  dragons — never four.
- **Marian's ropes answer either dragon's fists**; thrown knives fly from both
  seats and blades take the dragon on the lane.
- **No friendly fire** — dragons share a lane and swing without costing each
  other (deviation from the 1987 board, recorded on the issue: the original had
  no CPU partner, and a CPU seat that could cost you a life is not a partner;
  Jon's phone-play rule points the other way).
- **Drop-in law** (Contra S4, amended by #3005): the first touch of a P2 key
  (WASD · F punch · G kick · V jump) hands Jimmy to a human — and since Jon's
  #2908/#2930 the seat is held WHILE it's driven: five seconds of silence
  hands it back to the CPU (see the #3005 section below). No second
  touchpad (Jon).
- **The crate-corner deadlock** (this stage's hard lesson): a body k-slipping
  around a prop while a lane-chaser pulls the other way froze dragons and a
  Williams for 57,000 ticks on co-op seed 2. Two laws pin the fix — the
  k-slip prefers the depth the body ALREADY wanted, and the brain closes BOTH
  axes toward a target (walk to the target's side of wood; never mash depth
  into it).

#2825 polish (QA) on S3:

- **The cast is HEARD coming** — `aim` rides a rising wind-up whoosh under
  the blip, and the cast itself rings steel (1560 Hz + a noise tick), so a
  pad player can hear the lane they must leave.
- **Throwers keep thrower's distance** — an armed Williams at punching range
  back-pedals and strafes to a fresh angle instead of idling into the fist
  fight (walk FSM; a spinner with its reload still up, or a cornered man,
  still brawls). The duel holds his distance always.
- **The duel announces itself** — the boss wave fires a `duel` cue and a
  `WILLIAMS / THE LIEUTENANT` banner; the lieutenant marches in and HOLDS his
  pose at the frame edge (`gs.duelIntro`, 90 ticks) before the exchange.
- **The yard reports in pine** — crates push `crate_hit`/`crate_break` (a
  heavier thud and split) so stage 2 sounds different from the barrels.
- **Marian lives** — she sways, flicks her hair and blinks while tied; the
  freed cheer hops, waves alternately and floats a pixel heart; the post
  wears its rope coil after the cut.

#2833 polish (QA) on co-op:

- **Jimmy has a personality now** — `dragonBrain(gs, b, ally)` runs the blue
  seat with an ally lens: he hangs half a beat outside a scrap Billy is
  already locked into (circling in at mate.x−30, not piling on), goes for the
  showy spin a notch sooner (reach+14, snapping out on a faster %5 beat), and
  on a quiet street falls in beside his brother — depth matched, a shoulder's
  width behind. Billy's brain stays the sober one; the crowd law, reach law
  and no-friendly-fire law are untouched.
- **The blue seat sounds blue** — seat-centric sim events carry a `_b` suffix
  when Jimmy acts (throw/whip/whoosh/jump/land/pickup/struggle/escape/hit/
  hit_hard/knife_hit) and the shell answers with detuned variants, so the two
  dragons sit apart at an ear. Events never ride `stateHash` (juice law).
  The `one-voice` mutant names a shared-voice regression.
- **Second wind shows its work** — a drained seat revived by `clearField`
  stamps `backAt`; the cabinet blinks its tag and headbands white for 90
  ticks so the fresh life reads at a glance. The blue seat also wears a tiny
  `2P` tag in the HUD gap between the HI score and the band column.
- **Drop-in edge: a falling seat takes no input** — buttons pressed while a
  drained dragon is tumbling must not resurrect input before stand-up;
  `updateFighter` returns at the `out` gate before any pad touch.
- **Rescue manners, honestly scoped** — the cutter answers steel still in the
  air while walking the ropes (duel knives outrun their throwers). Live goons
  can't gate the ropes: `rescueReady` already means the field is empty, so
  the "hold the guards off the post" idea was dead code by construction and
  was removed rather than pinned — guard-holding lives inside the waves, where
  the hang-back law keeps the pair arriving in order.

#2851 partner personality (forge) — the mirror stops being a mirror:

- **Guardian law** — when the seatmate is in a thug's grip, the blue seat
  abandons its own nearest mark and sprints the holder (grip identity is
  `state === 'grab' && tgt === tag`, not the id — fixtures reuse ids). The
  solo autopilot passes no ally, so attract and the WINNABLE stream keep the
  old law and their hashes.
- **Release law** — a grip is only as strong as the thug holding it: when the
  holder is staggered, dropped or killed while gripping a dragon, his prize
  comes loose (idle, unstuck, 24 ticks of mercy i-frames, a blue escape
  sweep). Symmetric across seats — a human P1 breaking a grip frees CPU
  Jimmy, and vice versa. Matches the arcade: hit the grabber, he lets go.
- **Technician's cadence** — the arcade duo split by school, Billy=power /
  Jimmy=technique. The ally seat abandons the mirror's 9-beat hammer-kick
  for a 13-beat jab-jab-cross (13 ⊥ 9): the dragons interleave instead of
  swinging the same bar in lockstep.
- The `guardian-deaf`, `grip-permanent` and `cadence-mirror` mutants name
  each law's collapse.

#2860 a friend's own pad seat (forge) — two humans stop sharing one keyboard:

- **The seat reads slot 2** — the GamepadBridge (#492) lands a second physical
  pad (and LinkPads #893 a linked iPhone) in onePad slot 2; here it merges with
  the keyboard's P2 keys — **either drives, both together union**.
  The mapping mirrors P1's physical layout: d-pad/stick walks the street,
  **A jump · B kick · square/triangle/LB punch** (the slot's third action,
  `boost`, is new plumbing in `slotFieldsFrom`/`GamepadBridge` for pads —
  a phone's Y button already lands on boost). The translation lives in
  `p2pad.js` alone, pinned by the equivalence law: the same stream through
  the keyboard and through slot 2 lands on identical state hashes.
- **Drop-in, same clause** — the first live input on slot 2 (`slotActive`
  counts boost, so punching also seats the friend) takes Jimmy and pays the
  join chime. Solo runs have no seat; a fallen dragon is not resurrected by
  a wiggle. ~~Releasing the pad does NOT hand the seat back to the CPU — the
  keyboard's drop-in law, verbatim.~~ **Amended by #3005:** the seat is held
  while it is driven — a released seat that stays silent past `CFG.seatIdle`
  returns to dragonBrain (see the #3005 section).
- The `seat-swap` mutant names the seat's translator breaking (A goes dead
  air while the hop migrates onto B).

#2863 seat greet, join shout, rumble parity (QA) — the blue seat sells itself:

- **Wake greet** — while slot 2 is alive (`connectedSlots() >= 2`) and the seat
  is still the CPU's and up, the HUD blinks `READY` under the blue `2P` tag
  (202,14; blink 24-on/16-off on `gs.tick`). A sleeping slot, a human seat, or
  a downed seat (which keeps its own READY at 254,14) never greet. Pure art.js
  law: five pins in `ddragoncheck` cover wake/sleep/dark/held/down.
- **Join shout** — every path that seats a human (`p2Seat` from pad/phone, the
  WASD keys, the dbg hook) routes through one `seatJoin`: chime + pad-2 rumble
  + `JOIN_T` (48) ticks of flare — a white core cross on Jimmy, four `#8fd0ff`
  brackets springing outward, and a blinking `PLAYER 2` on the banner row.
  The timer is shell state, never `gs` — outside `stateHash`, replay-safe.
- **Rumble parity** — `gamepadMap.rumbleSlot(slot, ms, strength)` is the twin
  of `rumble()`: slot n's nth-connected-pad actuator (same pad order as the
  GamepadBridge's slot numbering; slot 1 byte-identical to `rumble`). DD pays
  it: Billy's bites/deaths on pad 1; the blue seat's jabs, knockdowns falls and
  deaths on pad 2 — and only while a human holds the seat (the CPU's fists
  never buzz a pocket).

#2857 partner-personality read (forge) — the guardian laws now read like game-feel:

- **Guardian telegraph** — a dragon sprinting the thug who grips his brother
  wears seat-tinted speed lines off the trailing shoulder (`p.guard`, 8 ticks,
  re-stamped each tick he actually closes — a seat that ignores the grip earns
  no promise; honest like the blade law). The guard clock rides the fighter,
  never `stateHash`.
- **Grip-break impact** — when the release law fires, `gs.gripFx` reports where
  the hold broke; the shell answers with a white flash and seat-tinted sparks at
  the holder, and the freed seat throws a 9-tick arms-up relief pose (both the
  partner-freeing and the mash-freeing paths pay it).
- **Cadence readability** — the blue seat's bare jab bites as `jab_b` (294 Hz,
  snappier than the shared 233 `hit_b`) and every bare hit he lands rocks the
  thug with a wider stagger wobble (`e.wob` 7 vs Billy's 4; the draw sways 3 px
  vs 2). Technique vs power at an eye and an ear; Billy's sounds are untouched.
- **Post-KO flair** — the seat whose fist drops a fighter struts for 20 ticks:
  wrist flick (white spark) then a cocked shoulder check, with a snap `flair`
  (880 Hz red / 1175 Hz blue). A barrel or crate splinter pays score but never
  the pose — it is a KO strut (`flair-dead` mutant guards it).
- **Steel outranks the sprint** — the blade-dodge sits above the guardian law in
  the brain, and the ropes-phase QA leg (real keystrokes, duel knife still in
  the air) proves the CPU guardian keeps its lives on the way to the rescue.
- **Drop-in honesty fix** (this leg found it): the keyboard seat-take was not
  gated on P2's keys — *any* key was stealing Jimmy from his CPU for the rest
  of the run (arrows from P1 included, and the p2join chime rang on them).
  `isP2` now guards the seat line; the pad seat (#2860) is unaffected.
- The `glint-deaf` and `flair-dead` mutants name the two tells going dark.

#2889 guardian-read polish (forge) — the blue seat's tells survive the phone:

- **Chevron glint** — the guardian sprint's speed-lines were 3×2 dashes, exactly
  the shape a dock-zoomed phone averages into grey. The trail is chevrons now:
  3 wide, **5 tall**, apex toward the seat, arms swept back, at 10/16/22 px off
  the trailing shoulder. The 3-px spine is the extent that survives downscale;
  the deeper trail keeps marks lit when the outermost clips at a screen edge.
  Shimmer and the shoulder spark keep their guard-clock laws (`glintMarks` is
  pure geometry, pinned). `glint-flat` names a regression to thin marks.
- **Relief ties the HUD** — while the freed seat wears the arms-up pose, his
  blue `2P` tag blinks white on the same clock (lit on the odd ticks of the
  9-count), so the grip-break is told twice: arms on the street, tag in the
  corner. `tag-deaf` names the two halves splitting.
- **The strut walks** — the arcade let the KO pose finish through a step-back.
  Under the flourish rides a render-only back-step: one step (5 px) out in four
  ticks, held through the flick and the shoulder check, easing home in the last
  three — zero snap whether it finishes or a swing cuts it. The shadow stays
  planted (the #2857 wobble law); x truth is untouched, inputs are never
  delayed — non-blocking by construction. `strut-frozen` names the pose nailed
  to the floor.
- **KO squash** — a knocked-down man lands FLAT: the widest, lowest frame is
  the impact tick, easing back over an 8-tick beat (the #2897 proven width —
  a 2-tick beat got stepped over whole on a loaded box's frame rate, caught
  in the debug session, and the easing reads better: classic squash-and-
  stretch). About the feet; paint only — down still pins, positions never move.
  `squash-missing` names the weightless landing.
- **Phone mix** — `jab_b` kept its F#4 identity (294 Hz) but left the square
  for a triangle: the square's 3rd harmonic beat the pickup chime's 880 Hz
  middle note by 2 Hz, and on a phone's thin midrange a punch and the steel
  reward smeared into one buzz. The triangle drops that harmonic ~9.5 dB; the
  noise transient steps 0.02 → 0.03 to keep the snap. `mix-clash` replants
  the square and the source-law pin goes red. (Honest note: measured, not
  listened on a physical device — the fresh-ears pass stands until a pair of
  human ears says otherwise.)
- All five remain juice: none move `stateHash` (the #2857 juice-law pin holds).

#8288 the close play (forge) — the grapple game, walked not pressed:

- **The grab is a walk-in**: grounded, bare-handed, no prop in hand, no grip
  yet, idle or walking, a STAGGERED man in front inside the contact window
  (12 px x, 7 px depth). A standing man is never grabbed — the lean is the
  invite, and the stagger's own 14-tick window is the rhythm: hit, lean, grab.
  The trigger never fires on a press, so the move set's window law is untouched.
- **The grip's sequence**: PUNCH in the grip is the knee (one point, the man
  reels WHERE he is held — the wobble is the read, the hold never slides);
  three knees and the next punch IS the shoulder. KICK in the grip is the
  shoulder at any time. A in the grip is the suplex (below). The generic
  `fighterAttack` never sees a grip press — the grip branch owns the seat's
  inputs while the hold lives.
- **The slip-free**: hold the grip 90 ticks and the man slips out onto his
  feet, reeling into a stagger with a 12-tick press cooldown — the re-grab is
  earned, never a loop. Any other road out of the grip (a knockdown landing,
  a state flip, a life spent) drops him by the grip's own safety net; the
  enemy's grab law never touches a seat already busy with a man of its own.
- **The shoulder**: the man leaves the hands at the dragon's facing, hurled at
  `throwSpeed / mass` (#2935's weight law rides the arm — the giant flies
  short), gliding at the flight's own friction, `blocked()` holding him at
  wood. Every standing man the flight crosses (9 px window, 8 px depth) takes
  ONE knockdown blow each, his slide re-aimed along the hurl — the thrown body
  is a weapon. A kill on the release rides `killEnemy` whole (payout, fury,
  flair, dropped steel); the body still leaves the hands either way. When the
  velocity dies he lands flat with a thud.
- **The uppercut**: landed bare punches build the chain (3), and the next press
  is the rising strike that finishes it — two points, KNOCKDOWN. The chain is
  spent on the COMMIT, not the landing (a whiffed finisher costs the flurry it
  never paid for); the window cools after 40 ticks without a landed punch;
  steel never builds it. The spin's surround answered BEFORE the chain (the
  back-heel's guarantee stands), and the grip, the load and the steel keep
  their own presses.
- **The elbow**: jump + PUNCH. The close sweep — a radial in x (front AND back
  of the dragon), the depth law untouched, no knockdown (the elbow rocks; the
  finisher and the boot drop). The air KICK kept the jump-kick's own law until
  #8314 made it the spinning jump kick (below). The buffer took the elbow in
  as the punch-family strike Jeff answers.
- **The spin kick (#8314)**: KICK in the air — the air kick's press reborn as
  the spin. The heel's radial law in the air: front AND back each take one
  bite (three points, KNOCKDOWN — the spin carries the jump kick's weight,
  #2935's ladder reads through it), and the landing flips the face
  (`spinFlip` rides the commit, spent on the ground). The grounded back-heel's
  guarantee stands by construction: the heel is grounded-only (`z === 0`), the
  spin is air-only — the press never touches the surround law.
- **The head-butt (#8314)**: double-tap a direction — two presses of one
  direction inside 13 ticks. The crown's forward window: one bite, two points,
  KNOCKDOWN, and the long recover is the miss's punish. The grip outranks the
  butt (a seated hands owns the presses); the tap memory never rides the
  stateHash — a tap is a reflex, not a future.
- **The held and the flung are no one's target**: standing swings do not stomp
  them, the boot and the heel do not aim at them, the brain does not mark
  them, the pocket law does not push them, and the surround count does not
  count them. `flightHits` is JSON-safe sim truth (the snapshot carries the
  movie), and the hash carries the grip (bit + knees), the chain (+ window),
  the flight's history, and the spin and the butt (each an explicit mix — an
  8-char state name cannot ride the generic mix) — same pixel, different future.
- **The music under the fight (#8324)**: three ORIGINAL beds ride the
  AudioController MUSIC table — "WALNUTS STREET" (the E-Phrygian hook for the
  plain brawl), "THE CLOSER" (a quarter faster, the E–Bb tritone taunt for the
  named man's walk-in) and "THE RESCUE" (the fight's E minor opens to its
  relative major for the ending run). Header law: every bed is synthesized new
  work — never a transcription of the cabinet's theme (the
  joust/marble/contra/rtype precedent). The law is pure: `bedFor(gs)` in
  sim.js names the bed from the live state every tick — null = silence (the
  movie, the clear banner and the game over own their own voices), the closer
  set is the wave tables' own (#7354's law made checkable), and his fall holds
  the boss bed until the field is truly clean. The shell director only notices
  the change, so the shift lands on the walk-in frame itself; the bed is shell
  state — it never enters `gs` and the stateHash stays byte-stable. The
  clear jingle owns the clear beat (the director names silence while the
  banner reads); pause ducks the bus to 0.15 (#3047's law) and unmount stops
  the bed (#2336's law).
  Attract stays quiet; the opening movie runs on its own voices and the theme
  drops when the street opens.
- **The place beds (#9177)**: the fight changes rooms, so the room changes the
  music — two more ORIGINAL beds join the table: "THE PRESS ROOM" (`ddFactory`,
  stage 3: a low D-minor hook with the Bb machine-hall bite over a pumping D2
  bass, the kick as the press heartbeat) and "THE HIDEOUT" (`ddHideout`,
  stage 4 before the ropes: a colder, sparser A-minor descent with long air
  between the notes). The building site (stage 2) is still the street's fight.
  Precedence is unchanged: a named closer still outranks the place, and the
  ropes still lift the hideout to "THE RESCUE". Same header law, same purity —
  `bedFor` grew two stage branches, the bed stays shell state (#8324).

#8399 the continuation law (scout) — the loop walks meaner each lap:

- **The lap counts** — `gs.loop` is written by `loopRun` (the rescue loop) and
  read by two laws; before this stage `gs.cleared` was the only trace of the
  loop and NO rule read it, so every lap replays the first pass byte-identical.
- **The feet ride the lap** — `loopSpeedMul(gs)` = 1 + 0.07 per lap, capped at
  +28% (lap four is still a street a trained hand walks). `spawnEnemy` issues
  the multiplier onto the body at the door (`e.spd`) and `updateEnemy` walks,
  chases, strafes and retreats on the issued feet, never the bare table.
  **Lap 0 is exactly 1** — the first pass stays byte-identical to the table and
  every winnability pin (which plays lap 1) stands untouched.
- **The later waves walk a body fuller** — from lap 1 on, waves at index >= 2
  spawn one extra bare Williams opposite the wave's first side. The boss wave
  stays ONE named man (#7354's law untouched — the closers are excluded by the
  table's own kind list), and the crowd law caps the swing, not the street.
- **The lap rides `stateHash`** — same pixel, different lap, different future;
  the replays and the dataset streams keep their law.
- Pinned by `ddragoncheck`: the lap table (0 = one, capped), the spawned feet
  (lap 0 = the table exactly, lap 1 = the lap), the fuller wave under the
  boss-wave exception, the hash bit, and a live second lap the autopilot opens
  and walks with finite feet; `loop-flat` replants the flat lap and names the
  harm (the continuation that never gets harder).

#8093 the heavy landing (QA) — the giants answer their own weight: a
knockdown on the heavy family (`CFG.knock.mass` >= 1.45 — abobo, zack, jack,
roper, mibobo) pushes a `thud_heavy` event; the carriers and small fry (duel
and below) stay silent, the line authored off the mass table. The shell answers
with a low square thud, a shake bump and a 4-tick hit-stop — shell state only,
never `gs` (the #2857 juice-law pin holds; the exposed `tick` steps the sim
directly, so replays are untouched). `ddragoncheck` pins the mass line, the
silent street and the hash parity of identical heavy landings.

## Controls

Arrows walk (UP/DOWN = depth) · SPACE jump · X kick · Z punch · ? ops card.
Double-tap a direction = head-butt (#8314) · KICK in the air = spinning jump
kick (#8314 — the grounded kick press is the back-heel, the air one the spin).
Pad: JUMP / KICK / PUNCH (`thirdAction`, #2324).
2P drop-in (keyboard): WASD walk · F punch · G kick · V jump.
2P drop-in (pad/phone, #2860): a second gamepad or a linked phone (`?pads=1`
or the PADS pill) — A jump · B kick · square/triangle/LB punch · d-pad walk.
`?nointro=1` declines the opening movie (#2891) — any key skips it anyway.
A seated red seat that goes quiet for 5 s returns to the CPU (#3005) — any
P2 input takes it back; the cabinet says `PLAYER 2` to an arrival and
`P2 BACK` to the friend who never really left (#3007).

## The opening movie (#2891 — the kidnapping of Marian)

Technōs opened its arcade by stating the crime; so does this board, between
"PRESS ANY KEY" and the first wave:

- **A fixed script, not a game** — the movie rides `gs.intro`: the dragons
  stroll, the Black Warriors arrive (negative ids — the run's id stream never
  notices), Abobo takes Marian overhead (HELP! bubble), the dragons charge and
  LAND TWO KOS before the swarm answers, MARIAN TAKEN! stands over the emptying
  street. Determinism: zero `gs.r`, zero collisions — step() routes the whole
  game around the curtain.
- **Residue-free (the curtain law)** — at the last tick the street resets to
  exact spawn truth and `gs.tick` rewinds to 0: the run that watched the whole
  movie is **bit-identical** to the run that never played one (`stateHash`
  parity, pinned). Skipped runs land the same way.
- **Any input lifts the curtain** — after a 30-tick grace (the start tap
  settles), any key/pad press skips the movie AND lands as a real input: skip
  into gameplay, never eat the press.
- **Opt-in at sim level** — `makeGame(seed)` carries no intro: contract,
  replays' law fixtures and the seeded autopilot streams are untouched. The
  shell's human start arms it (`startPlay(introOn())`); `?nointro=1` declines
  at the cabinet. `__ddTest.start()` and `__game.reset` go straight to the
  street so harness legs never wait on a cartoon.
- **A new sound per beat** — the gang's arrival rides `wave`, Marian cries
  (`scream`, a two-part wail), the snatch is the `grabbed` growl, the caption
  pays a three-note descent (`taken`, with a shake); the curtain itself rings
  the stage sweep.
- The `movie-frozen`, `skip-deaf`, `crime-unnamed` and `curtain-stuck` mutants
  name the four ways an opening can rot.

#2897 polish (forge) on the opening movie:

- **The caption punches in** — MARIAN TAKEN! rides an eight-frame white beat
  (fast decay, first three frames ≥0.45 alpha so a software-rendered frame
  cannot step over it) and stands 124 ticks — a back-row hold — still clearing
  ~34 ticks before the curtain.
- **The street empties like the arcade's** — Amon is the straggler: still
  walking east, half out of frame, as the caption clears, gone six ticks
  before the curtain (`straggle-gone` mutant guards the empty-tail collapse).
- **KO tumble fragments, fixed at the root** — `R()` mirrors a rect's position
  but not its extent, and the down/dying sprawl is the one pose wide enough
  that at `face === -1` the head drew ~12px away from the torso against the
  asphalt (QA item 2, the same geometry under the "limbs detached" complaint).
  Down and dying now mirror extents for real (`scale(face,1)`), and the tumble
  SETTLES: an 8-tick pivot-and-flail, then the flat axis-aligned sprawl holds
  while the body fades — no held rotation fuzzing pixel edges. Both dragons
  and every goon benefit, live KOs included.
- **HELP! survives the phone** — the talk box wears a dark outline ring,
  roomier padding and a 2-frame ±1px jitter (the coin-op box wobbles as it
  talks); a 1px cream sliver downscales to nothing, an outlined box doesn't.
- **A panicked run that reads panicked** — Marian's sprint is now a 3-frame
  cycle (stretch / airborne / gather) with the skirt trailing and two streams
  of hair flicking behind her; at 1.1px/t the old 2-frame legs read as a
  stroll (QA item 4).
- The `straggle-gone` mutant names the tail collapse; the settle, the flash
  paint, the box outline/jitter and the stride airborne beat are pinned by
  five sim pins + five browser pixel legs.

#2935 weight-true knockback (forge) — hits move bodies by their weight:

- **The weight ladder** — every landed blow imparts a velocity authored in
  `CFG.knock` by strike kind: whip lash < bare jab < stick steel < spin <
  kick < flying knee (peak slides ≈ 2.5 / 5 / 6 / 5.3-per-leg / 7 / 9 px),
  divided by the man's MASS (`knock.mass`: Williams 1, Amon 1.15, duel 1.35,
  Abobo 1.7 — giants barely rock). The impulse decays with friction every
  tick, in any state — stagger reels, downed bodies skid, dying men travel.
- **Away from the striker** — the shove runs down the line of the fist
  (`sign(e.x − hero.x)`), not away from whatever way the goon faces; the spin
  back-heel shoves the crowd OUTWARD, left goes left, right goes right.
- **Depth is never the push axis** — the impulse is x-only, no k-slip on the
  shove: being hit cannot change your lane; `|dy| <= 8` stays the whole dodge
  answer (#2807's core law, untouched).
- **The street is solid, the screen is a wall** — the slide obeys `blocked()`
  (a man punched at a barrel is pressed to the wood, never through it) and
  lives inside the arena margins the thug footwork already keeps
  (`camX±16`, the thrower-retreat bounds). #found this the hard way: the
  first build parked a thug *past* Billy's camera-edge reach and three
  winnable seeds could never end the wave.
- **Down is a skid, not a glide** — flat bodies ride `downFriction` (0.62):
  short and sharp, ~1.6× the initial push. Long enough to read as thrown
  down, short enough that the classic stomp-the-downed-man beat still
  reaches him (and the stomp's foot PINs — it shoves nobody: 0 impulse).
- **The struggle shoves** — the release law (#2851) gained the push it
  visually promised: tearing free of a grip drives the grabber off the seat.
- **Hashed truth** — `kb` rides `stateHash` (same hash means the same
  future); zero rng rides the shove; pressed streams replay hash-for-hash.
- Winnability re-measured on the new physics: S1 seeds 1..12 12/12, the full
  run 12/12, co-op seeds 1..6 6/6. `knock-flat` and `bounds-off` mutants
  name the harm if the weight or the wall goes dark.

#2944 carrier rotation (forge, never-dry stage) — the later waves fight back:

- **Carriers swing what they carry.** A stick in a goon's hand reaches +7 px past
  bare knuckles with a wood-whistle telegraph (`goon_steel`); the whip's snap owns
  a line at reach 34 / depth 9 and lands its white crack-flash (`e.lash`) WITH the
  bite. Before this the board's carriers only *held* their steel — knives were the
  goons' only cast.
- **Telegraph law, stretched honestly.** The whip's windup is 14 ticks — two beats
  longer than a jab's — because a threat with twice the reach must earn twice the
  notice (`loop-cheap` names the cheap version). Point-blank the whip folds away
  and knuckles answer (`CFG.goonWhip.min`): leather at nose-range is a jab.
- **Depth is still the whole dodge** — one lane over and the snap finds asphalt
  (`leather-short` replants a whip whose line goes dark; the bare-knuckle hit law
  stands verbatim, the depth-blind mutant still plants it).
- **Escalation is the syllabus.** Walnuts wave 1 is bare-knuckled; wave 2 brings
  the stick-Amon; wave 3 answers with the arcade's whip man beside the giant. The
  yard runs the fullest rotation — steel opener, knife AND whip second wave, and
  the duel keeps ONLY his belt of knives (the pinned duel law is untouched).
  (`escalation-flat` names wave 1 arriving armed — teaching with a cliff.)
- **Carriers pay their weapon** — a dead whip man drops the leather clattering
  (same hop as barrel steel): kill the armed man, get armed (`carrier-thrift`
  guards the reward loop). The stick/KO and knife payouts stand as before.
- **Hashed truth** — what a goon carries (stick/whip/knife) and what its windup
  resolved to (`atkKind`) ride `stateHash`: same hash, same future; the whip man
  and the bare man at one pixel may not share a future under one hash.
- **The brain learns the new reads** — the autopilot answers the raised loop at
  whip range like the aim-cast: leave the lane. Winnability re-measured on the
  armed shelf: S1 seeds 1..12 12/12, full run 12/12, co-op seeds 1..6 6/6.
- The `leather-short`, `carrier-thrift`, `escalation-flat` and `loop-cheap`
  mutants name the four ways the rotation rots.

#3005 idle seat hand-back (forge) — the walked-away friend gives the seat home:

Jon's answered questions #2908/#2930 ("Yes. Computer takes over.") amend the
drop-in law: a seat is a driver's while they drive it, not the first hand's
for the run.

- **The clock lives in `step()`** — `p.idle` counts the silent ticks a
  human-held blue seat has seen; any live pad2 input (the same seven fields
  that seat it) resets it, silence past `CFG.seatIdle` (300 ticks = 5 s of
  world time) hands Jimmy back to `dragonBrain`. The clock rides the play
  path only: the movie, the stage banners and gameover return above it, so a
  friend mid-transition is never blamed for a screen they cannot steer.
- **Resume is a full re-join.** Any later live pad2 press re-seats the
  friend — live paths (keydown `isP2`, `p2Seat(slotActive(2))`) flip first
  and pay `seatJoin()` again; the in-sim flip is what makes replays and
  dataset streams reproduce the same seat timeline. #2863's join shout is
  re-scoped from once-per-run to once-per-seating: a returning friend gets
  the same flare an arriving one does.
- **The read:** the hand-back pays the join shout's inverse — grey brackets
  CLOSE onto the seat (mirror of the spring-open), a seat flash and a soft
  two-note descent, plus a short pad-2 rumble; one `CPU` line on the banner
  row. The READY blink under the blue `2P` tag (#2863) keeps inviting the
  friend back for as long as the CPU holds the seat — the flare names the
  moment, the tag names the state.
- **Edges:** idle keeps counting while the seat is DOWN — a silent friend
  and a fallen dragon both mean the computer drives at second wind — but a
  press while down still does NOT seat (the #2833 falling-seat law stands
  verbatim). A jammed-held button honestly keeps the seat. Solo runs
  (`?solo=1`) have no seat and never hear the clock.
- **Hash honesty:** `human`/`idle` never ride `stateHash` — ownership is
  stream truth (the #1712 convention: takes bank the pad pair, replay
  reconstructs the seat from it). Autopilot and WINNABLE streams feed empty
  pad2, so every existing hash pin holds untouched.
- The `idle-deaf` (hand-back never fires) and `no-resume` (a returning
  driver can't take the seat back) mutants name the two ways the law rots.

#3007 polish (QA items, built by the forge) — the hand-back measured, then made
to survive the phone:

- **The grey is phone-proof now (item 1).** Measured first: the closing
  brackets' 1-px arms at alpha 0.15–0.85 fused into the sodium night — most
  arm pixels under the asphalt-grain noise floor (Δ<12 lum), only corner
  sparks surviving, and Δ50 at worst-case 0.5x binning. The marks are the
  #2889/#2897 shape now: 2-px arms (the extent that survives dock zoom) on
  dark `#0e131c` outline plates, brighter cool grey `#c8d2dc` (lum 209 vs
  the old 163), alpha floor 0.15→0.35. Measured again: Δ134 native, Δ134
  binned, banner `CPU` 193/174 — and the browser leg fails the check if the
  marks ever drop under Δ90 on a live cabinet. `grey-thin` names a regression.
- **The descent is heard (item 2).** `seatBack`'s 880→440+330 measured buried
  under a machine-gun burst (the whoosh LP700 bed and the hits' 699 Hz third
  own that band). The octave descent moves to 1175→587 + 440 at 0.075/0.05:
  measured +17.6 dB over the burst where it lands, +26.6 dB in the 900–1400
  window phone speakers play best — and its peak still sits ~6 dB under one
  hit. The mirror holds: the join shout rises (440→880), the hand-back
  descends, now at a pitch the fight cannot swallow. `seat-deaf` replants the
  old mud-band.
- **The threshold stands at 300 (item 3).** The clock runs on *silence*; a
  thinking player (thumbs off ~3 s) carries ~2 s of slack, and the pins hold
  the seat at 299 and through nudges every 4.5 s over 20 s of street. ~5 s
  remains the shortest silence that separates thinking from walking away.
- **A return is not an arrival (item 4).** First seating shouts `PLAYER 2`
  with the join fanfare, exactly as #2863 built it. A *re*-seat after a
  hand-back answers `P2 BACK` in the brighter flare blue with a distinct
  ascent chirp (587→1175 + 1175 — the handback descent run backwards). The
  split lives in `isReSeat(seat2At)` (p2pad, pure); first seatings are
  byte-identical to every prior run. `reseat-blind` names the collapse.
- **Symmetric invites, recorded (item 5).** A first-held seat and a
  never-held seat keep the same READY invite while the CPU holds and the slot
  wakes. Making the invite's duration depend on seat history is chrome nobody
  reads — the friend who left knows they left; the flare names the moment,
  the tag names the state. No change is the answer, on the record.

#7775 roster gaps 2-5 (forge) — Linda, Roper, Mibobo and Jeff walk in:

- **The whip woman answers the alarm (site wave 2).** Linda carries her own
  leather — `hasWhip` is hers at spawn, the wave table never says it — and
  the #2944 whip law rides verbatim: the snap owns a line at reach 34 /
  depth 9, its loop runs fourteen ticks, point-blank folds to knuckles, and
  the dead woman drops the whip clattering. The hideout's first wave pairs
  her with the stick-Amon.
- **The heavy fetches the floor (Roper, factory debut).** Roper does not cast
  from a belt — he works the aisle for the nearest prop inside
  `CFG.roperFetch` (70 px), hoists it over his head for `CFG.roperHoist`
  (22 ticks, a longer read than the cast's 16 because a drum overhead is a
  bigger promise than a blade at the hip), and heaves it at 2.6 px/t. The
  drum/rock/crate flies `heavy`: it shatters where it lands
  (`roper_shatter`) and leaves no pickup — the arcade's throwers spend their
  scenery. The reload between heaves runs `CFG.roperThrow.cool` (110 ticks);
  bare hands still answer at reach 18 when a dragon crowds him.
- **The green giant clears the middle (Mibobo).** Mibobo is Abobo's fast
  cousin — the charge windup, the shoulder dash and the giant-family grab in
  a 0.95 px/t green frame worth 1500. The hideout pairs him with a BARE
  Williams: the proven giant pairing's shape, in the green man's hands.
- **The rival copies (JEFF).** Jeff is the arcade's copy-cat — the biggest
  AI item on the shelf. The read is the buffer: the newest bare strike
  (either seat, punch or kick — the prop verbs, the spin and the steel never
  enter it) stays copyable for a beat, and an engaged Jeff answers it with
  the SAME move after a human reaction (`CFG.jeffMirror`: react 10 ticks,
  window 80, range 44, cool 70). The buffer is spent on the answer — one
  copy per strike — and the answer rides the existing windup(12)→attack
  pipeline, so the bare-hand hit law and the depth-dodge hold verbatim:
  leave the belt axis during his windup and the copied strike whooses past.
  He fights CLEAN — the grab law never touches him (the grapple game is
  absent; the "breaks your grabs" answer rides the grapple family's own
  session). The hideout pairs him with a BARE Williams in the proven
  pairing's shape, between the giant and the lieutenant. Original look per
  docs/ART.md — deep violet gi, black belt, a color no one else on the
  board wears; 1.06 scale, 1.2 knock mass.
- **The twins take turns (ZACK & JACK).** The last of the scout's six walk
  as a pair — the pincer is their entrance (one from each side; the pair IS
  the wave, the crowd law holds at two). They ride the giant family's hands
  verbatim — the shoulder charge from mid-distance, the grab at point-blank
  — in two coats no other body wears (burnt orange, deep teal; one 1.36
  build, identical numbers: hp 10, speed 0.85, score 900 each, mass 1.55).
  Their law is the pair's: **the volley** — one charge is live at a time,
  the partner holds his run-up while a charge walks the lane — and **the
  fury**: one falls, the other answers (+0.25 px/t on the feet, the read
  shortens 16 → 10 ticks, the rest halves, 240 ticks; a growl under the ko,
  two ember beats over the bandana). The fury rides the hash — the survivor
  and the calm twin at the same pixel differ in what comes next.
- **The yard stops fielding generic pairs (#7775 gap 2).** The hideout's
  mid-waves answer with the roster's named hands — whip woman leads, the
  heavy fetches, the green giant clears, the twins walk as a pair, the
  rival walks the middle with him — seven waves now, and the duel and
  Willy keep their places exactly (#7745's ending stands; the rescue gate
  reads the table's length, not a number).
- **The brain learns the new reads — and three old lies.** The autopilot
  answers the heavy's `aim` at hoist range and the heavy drum's slow walk
  like any cast. But the winnable sweep bled three honest-brain gaps out of
  the new traffic, and each is now a law of its own: **the pinned punch** —
  x against the arena wall or a crate, the jab-evasion dance shifts less
  than the punch's own depth law, so the brain commits off the lane instead
  (seed 9); **the charge's 4px wall lookahead** — #7365's law in its charge
  edition, the old 16px veto oscillated a brain a breath under the lane's
  far edge, right inside Abobo's shoulder (seed 6); **the face law** — the
  attack block runs ahead of the walk block, so a same-tick turn+swing
  threw with yesterday's face; aimed swings now wait the beat the press
  toward the mark is already turning (seed 6). Winnability re-measured on
  the roster shelf: street seeds 1..12 12/12, full run 1..12 12/12, an
  unpinned sweep 13..24 12/12, co-op seeds 1..6 6/6.
- **The twins' wave bled two more out of the same sweep — and the pair's
  own pressure is why.** **The charge's read horizon**: a kick is a 19-tick
  lock with no steering and a charging giant closes 2.8 px/t, so the old
  60px threat read let the brain press a swing with a shoulder already
  inside the lock's horizon — the kick locked, the slip started a breath
  late, and the charge met it one pixel short of the lane (seed 1); the
  read now covers the lock at 96px. **The blade's wall commitment**: the
  slip off a thrown lane is a 4px commitment, not a 14px veto (the charge
  branch's own #7365 law — the old veto flipped a brain near the near edge
  UP through the knife's own lane, seed 6), and when the wall truly pins
  the feet ON the blade's lane the slip has no legs — the jump is the
  arcade's answer, because the blade reads z ≤ 6 and a hopping body is
  above the steel (seed 6, the same knife twice). Full run re-measured:
  seeds 1..12 12/12 with the twins' wave in the yard.
- The `roper-dead` and `whip-dead` mutants name the two ways the roster
  rots: the heavy forgetting his ammunition, and the leather that never
  winds up. Browser legs watch the hoist, the heave and the pair on a live
  cabinet — the drum's bite costs a life through the real key path.

#8511 the props paint back (scout) — the carry was blanking the screen:

- **The regression** — #7775's prop art read its tuning tables off the
  pose-timing local in `art.js` (`CFG.propHoist`, `CFG.propThrow`,
  `CFG.propKick`, `CFG.bat`) instead of the sim's `SIMCFG` import. The
  local carries only `punchOn`/`kickOn`, so every prop read was an
  `undefined.startup` — `drawFighter` threw on every `hoist`, `heave`,
  `kickprop` and `bat` frame. The sim kept stepping under the dead paint:
  the HUD and the fighter blanked out mid-carry while the fight went on
  invisibly. Only the paint died, so #7976's sim-level checks never saw it.
- **The fix** — the prop/bat lines read the tables off `SIMCFG`;
  `punchOn`/`kickOn` stay on the pose local where they belong.
- **The pin** — `ddragoncheck`'s render smoke draws every fighter state
  (all 19, the prop verbs and the bat swing included) through a stub ctx
  and demands no throw, plus a source-level assertion that no bare
  `CFG.prop*`/`CFG.bat` shadow read survives; the `shadow-cfg` mutant
  replants the shadowed read and must go RED.

#8513 the HUD reads the hand (scout) — the four signature weapons name
themselves:

- **The misread** — `makeTable` gives each chapter one signature weapon
  (the street's rock, the site's powder, the hideout's carton, the yard's
  club) and all four are holdable, but the HUD's label table only knew
  stick/knife/whip: holding the club read **STICK** in the stick's
  wood-gold, so #2819's at-a-glance hand law inverted on half the
  arsenal — the four weapons the later chapters are built around all
  announced themselves as the street's first pickup.
- **The fix** — `WEAPON_LABEL`/`WEAPON_INK` (exported, one table for the
  law) grow `BAT` (wood gold), `ROCK` (stone grey), `DYNAMITE` (fuse red),
  `CARTON` (cardboard tan); the `|| 'STICK'` fallback stays a safety net
  for unknown kinds, never a label.
- **The pin** — `ddragoncheck` derives the kind list from the sim's own
  `makeTable` plus the street drop trio and demands a label and an ink
  for every one, so a new signature weapon cannot ship unnamed.

#9091 the hand rides with the heart (scout round 2) — the weapon's name
leaves the score row:

- **The misread** — the hand law stamped the name at (78, 11), two rows under
  the `1UP` tag at (78, 6): the glyphs run seven rows, so the letters
  interleaved — picking up a rock painted "ROCK" through the red "1UP"
  (reproduced in Node against main: 16 rock-ink pixels landing on 1UP ink
  coordinates, both unreadable) and DYNAMITE reached x 124, through the score
  column. No seven-row glyph fits between the score row's bleed (row 12) and
  the wave-tick row (row 19, x 78 on the seven-wave yard), so the label had
  no home in the top area at all.
- **The fix** — the name rides the gauge band's own 10px pitch column:
  `(66, H - 8)`, right of the strength graph — the Taito manual's vitals band
  (#8969), the read the eye already visits on every hit — drawn after the band
  so the dark strip never dims it. Co-op safe by geometry: Jimmy's gauge rides
  the right edge (x>=264) and the label ends at x=113 at the latest.
- **The pin** — `ddragoncheck`'s #9091 trio: every kind's ink inside the
  band's column and never above row 200; no foreign ink shares the column (the
  gauges end ten pixels short, the strip's own paint excluded); the source
  order puts the strip before the name. Prove-red: the old (78, 11) stamp
  reddens the first law (ink at rows 11..17).

#9091 the scout's street leg (round 2, QA studio) — the wound bank stops
floating:

- **The misread** — a wounded goon wore the #2874 hit-count bank as a flat
  gold sliver a pixel clear of the crown: in the scout's street shot two
  yellow bars sat over two green shirts and read as pickup pips, loot to
  collect, not as men counting hits — the one visual language a detached
  bar over a head has ever had. On the phone the same sliver is two pixels
  tall and says nothing at all.
- **The fix** — the bank sits ON the man: a dark seat row (`#2a1414`, one
  pixel proud each side) grounds it to the crown so it reads as his own,
  and the fill ramps with the wound — gold above 60%, orange above 30%,
  red at the last unit — so the colour carries the count the way a bruise
  does, and the bar's job (seen before the KO popup pays) survives on the
  phone as a red crown-line instead of a gold pip. The bank yields to the
  sprawl: a downed man wears no bank (the #8767 daze spark over the prone
  body already counts him, and a bar at standing height over a flat man
  was the floating-slab read again, one pose over).
- **The pin** — none new: ddragoncheck's #9091 trio pins the weapon-name
  strip's column at the gauge band's rows, not the enemy crown; the bank's
  ink rides the enemy's own head row and the suite stays green without a
  word added. Prove-red is the scout's own shot: two gold pips, loot read.

#12083 the telegraph bang (QA studio, candidate #2) — a cocked arm is a
phone's blind spot:

- **The misread** — every committed read state (`windup` 12t, `chargewind`
  16t, `aim` 16t, `tosswind`) announced itself with pose alone: a 4x8 px arm
  pulled back on a 320x224 street. The whip's raised loop (#2944) and Willy's
  cocked gun (#7745) proved the game already carries readable-cue devices;
  fists, sticks, charges and tosses had none, and at phone scale the window
  closed before the eye found the pose.
- **The fix** — a "!" in the game's own pixel font, dark-ringed by `labelOut`
  (the HELP!-box law, #2897), grounded to the crown like the wound bank
  (#9091: a detached mark over a head reads as loot; a grounded one reads as
  the man himself), and stacking above the bank's seat row once a bank shows.
  The whip's windup keeps its loop alone — the loop IS the read, a second cue
  over it would be noise. Paint only: the sim's windows, the hash and every
  timing law are untouched; the bang keys off `e.state`, deterministic like
  the #8767 daze pixel.
- **The pin** — ddragoncheck's #12083 quartet: the bang paints over the crown
  in `windup`, the whip windup stays loop-only, a wounded man's bang stacks
  above the wound bank's seat row (never over it), `chargewind`/`aim`/
  `tosswind` mark themselves and the stroll stays silent. The repro is the
  phone-size shot: `__ddTest.setup({ foeWindup: true })` holds the nearest
  man in the window (stateT runs negative — a paint watch, allyGrip's
  lineage) so the before/after is one flag apart.

## Verify

```bash
npm run dev -- --port 5173 --strictPort   # one terminal
npm run ddragoncheck                    # 658 checks: boots, laws, casters, duel, rescue, co-op seats, personality (guardian/release/cadence), p2 pad seat, stage pill (#7755: table names all four chapters + pixel-exact decode + unknown-stage fallback), yard art (cast/swarf/drip), partner read (glint/relief/flair/jab/wobble/ropes-phase), the opening movie (gates/story-order/curtain-hash/skip/grace + #2897 flash/hold/straggler pins and settle/flash/box/jitter/stride pixel legs), weight-true knockback (ladder/mass/depth/outward/wood/bounds/shove/hash), #2889 tells (chevron geometry/reach/shimmer, strut drift curve, KO squash gate/ease, relief clock + 2P-tag ink, phone-mix source-law, + browser legs for every tell), #2942 phone-scale QA (strut cut-continuity + edge clamp, chevron non-fuse at dock zoom, tag-blink duty, squash beat width, offline-rendered mix dB), #2944 carrier rotation (escalation order, whip/stick reach + depth, airborne + point-blank folds, telegraph beat, KO payout, hash truth, brain reads the loop, heard telegraphs), #3005 idle seat hand-back (threshold 299→300, nudge-holds-at-4s, stream re-seat + steering after resume, never-held seats, fallen-seat edge, hash purity, + a real-key browser leg seat→silence→CPU→grey ink→re-seat), #3007 hand-back phone pass (arm geometry/plates/ink-lum pins, 4.5-s thinking nudge, seat-join grammar, + browser legs: frozen-scene grey contrast native & binned, offline seatBack-vs-burst dB, P2-BACK banner on a live re-seat), #7775 roster (Linda/Roper/Mibobo/Jeff/Zack&Jack: wave tables, the whip law verbatim, the fetch-hoist-heave chain, the giant-family charge + grab, the rival's mirror law — react/window/cool gates, the buffer spent on the answer, the clean fight — the twins' pair law: the volley (one charge live at a time, the partner holds his run-up), the fury (the growl under the ko, the survivor's clock, the snapped read, the faster legs, the fury rides the hash), the pincer entrance and the seven-wave yard — plus the brain's laws and cabinet legs on a ?solo=1 street where the CPU seat can't steal the wave), #8399 the continuation law (lap table, spawned feet lap-0-equals-table, the fuller wave under the boss-wave exception, the hash bit, a live second lap the autopilot walks), #8511 the props paint (render smoke draws all 19 fighter states through a stub ctx + the source-level shadow-read pin), #8513 the HUD reads the hand (the kind list derived from the sim's makeTable + the drop trio, every holdable weapon named and inked), #9091 the hand rides with the heart (every kind's name inked in the gauge band's column and never above it, no foreign ink in the column, the strip painted before the name), #12083 the telegraph bang (crown paint in windup, whip windup loop-only, the wounded bang stacks over the wound bank's seat row, chargewind/aim/tosswind mark themselves, the stroll silent), winnable, #10252 spawn order (P1 left of P2), #11139 the giant-family rag-doll toss (the scripted toss tick-by-tick, the cool-alone lock + re-fire at adx 24, both mid-windup aborts, the i-frame gate, the family answers, the cool's exact arithmetic, the hash-for-hash replay), #11139 item 2 the 2P ending (the two-human page order `twist,duel,closing`, the duel scene holds its longer beat and yields on the last tick, the browser leg reads the same order on the cabinet), browser legs
npm run ddragoncheck -- --mutant     # depth/charge/blade-blind, barrel-ghost, rescue-blind, ally-blind, seat-blind, guardian-deaf, grip-permanent, cadence-mirror, seat-swap, same-phase, street-on, shimmer, chain-frozen, glint-deaf, flair-dead, movie-frozen, skip-deaf, crime-unnamed, curtain-stuck, straggle-gone, knock-flat, bounds-off, glint-flat, strut-frozen, strut-pop, squash-missing, tag-deaf, mix-clash, leather-short, carrier-thrift, escalation-flat, loop-cheap, idle-deaf, no-resume, grey-thin, reseat-blind, seat-deaf, pill-blind, linda-plain, roper-coward, mibobo-flat, twin-volley-blind, twin-fury-dead, roper-dead, whip-dead, table-blind, dynamite-dud, bat-soft, carton-stone, casing-blind, hash-blind, loop-flat, shadow-cfg, label-drop must go RED (named)
CONTRACT_ONLY=double-dragon npm run contractcheck   # window.__game contract leg
```

Roster notes: joined BOTH lists at once — `scripts/lib/contractGames.mjs`
(and its PATTERNS) and the `nightlybot.mjs` soak roster (#1525 law, the lesson
of nightly 44762398189).

## Honest gaps (the whole commission shipped; what's still short)

- **Round 51 (2027-01-02, scout #13518, slot e, played as a player) — two
  player-visible deltas; the top built here. Found: 2.** Desktop 1280×720 on
  real keys: the attract demo fights on its own autopilot, the #2891 movie
  watched to its taken beat and the street reopened clean, then an organic
  bot run on real keys (the wave locks held, one death to the street with the
  chicken drop landing beside the fallen seat). The roster walked on tap: the
  climb to the roof with the bat goon answering it, the ropes cut on real
  punches, Bolo announced with the segmented BOSS bar, Willy's magazine
  costing a life outright, and Linda / Roper / Jeff / the twins / Mibobo all
  walking in. Phones 390×844 + 844×390 on trusted CDP touch: tap-seat, the
  held d-pad segment walks the street (x 24→90), the PUNCH/KICK/JUMP chips
  land at 150 ms holds. Zero pageerrors on every leg.
  **(1) BUILT — the phone-landscape mark printed through the canvas HUD band.**
  Measured, not eyeballed: at 844×390 the pad-band footer's two lines sit at
  y 6–52 over the canvas's own y 0–46 HUD row (both lines overHud), grey
  "DOUBLE DRAGON" glyphs through "1-1 TIME 99" — the #885/#11499 top move
  landing on a title whose HUD owns that band on every form factor. The
  registry now declares it (#4715, the Mario/#6264 precedent): the mark yields
  on pad-band phones, the shell pills recede, the desktop bottom band stays
  byte-identical; two ddragoncheck browser legs pin both ends.
  **(2) OPEN — portrait keeps a stamp field in dead glass.** At 390×844 the
  playfield is the 390×273 band pinned to the thumb row (#9218's law, which
  holds) with ~270 px of black void above it and the mark + header floating
  in the void: the sprites read at ~1.2× while the glass goes unused. A
  portrait-crop view is an app-level slice (the Hexwardens #12292 and Inklet
  precedents logged the same shape), so it is logged, not built. Ruled out by
  play, not filed: the street's dead lamp posts (#7189's law — the businesses
  are closed), the climb and the ropes (both walk on a clean field — this
  round's first read was a driver artifact: a stacked warp left a crowd that
  ate a one-life Billy off the game-over screen), Jeff's mirror and the
  steel-thrower's cast (suite-pinned laws; the round's first read missed the
  reach and spawned the thrower on the street, where cast is not its law).

- **Round 50 (2027-01-02, scout, slot d, played as a player) — no new
  player-visible delta; the round's seven anomalies all resolved into pinned
  laws. Found: 0.** Desktop 1280×720 on real keys: the attract demo fights on
  the autopilot's own brain (a down and a dying Williams read on the street
  unprompted), then a walk of stages 1–3 — the stick in hand at wave 2, the
  roast bird by the trash can, BOLO's announced card with the segmented BOSS
  bar and the ×2 chain tag on its own row, the factory floor and its closer.
  Phone 390×844 trusted CDP touch: tap-start, the held d-pad cross walks
  (x 24→204 in 2.5 s), the PUNCH/KICK/JUMP chips land. Zero pageerrors on
  every leg. Ruled out as gaps by play and source: goons only ever walking one
  way (every wave table pairs a left and a right spawn), the chain popup
  crowding the BOSS bar (the popup owns native row 26, the bar row 34 — the
  HUD's own row law), a dragon standing above the factory's walk band (the
  giant family's toss, #11139 — the seat leaves the floor mid-flight), the
  `rock`/`carton` pickups (the chapter table's own throwables, #7775 gap 3),
  the yellow bar over a goon's head (the committed hoist's carry), the empty
  street at a wave open (the spawn-inv flicker, round 46's read), and a static
  attract (the demo walks and fights unprompted). The rules matrix stays
  closed; this round ships the record.

- **Round 49 (2027-01-01, scout #13244, slot e, played as a player) — no new
  player-visible delta; the run's END was walked to its end and two close-play
  mechanics stayed inconclusive with their probe outputs posted on the issue.
  Found: 0.** (Round 48 — slot b, found 0 — sits unmerged in the freeze queue
  as PR #13178; `origin/main`'s scout-log still reads 47, so this is 49.)
  Desktop 1280×720 on real keys, solo run (`?solo=1`): the death/bank law
  walked to its end — the meter bled to zero twice with the respawn mercy read
  on every wake (inv 100 decaying), the spent bank earned its table place, the
  #10324 ceremony opened (up/down cycled the letter, a key signed it), the
  continue window took the credit and re-opened stage 1 with the score carried
  (300) and the bank full at three — the #7364 law exact, the run never
  rewound. The close-play family then walked beat by beat: the stomp pinned a
  downed man (down 2 → 1), the spin answered a two-body surround, the bat arc
  killed, the dynamite walked its fuse and blew, the knife threw flat and the
  steel came back over the walk (the street's rock proved the pickup path when
  the knife landed past the step), the whip lashed its line and named itself
  in the HUD strip, and Jeff — the rival — left his walk the tick a strike
  landed near him. Two mechanics stayed inconclusive and are posted, not
  filed: the player-side grapple chain (#8288 — stagger → walk-in grip → three
  knees → the shoulder) never showed `held` across three probes, each failing
  on its own ground (a punch whiffed off an `enter`-state man; a spawned field
  read empty; a walking man left the field the tick a blow landed) while the
  grip laws stay pinned in ddragoncheck; and the barrel took cracks under
  whip-armed kicks but stayed whole under bare ones — settled in source as
  reach geometry (applySwing's window is `dx <= reach`; the probe spawned the
  barrel at +24 and never walked into kick range), not a rule. Zero pageerrors
  on every leg.

- **Round 47 (2027-01-01, scout #13160, slot a, played as a player) — one
  gap, built here. CLOSED by #13162. The stage-clear banner's next-stage line
  rode on the street's own signage: "TO THE BUILDING SITE" and friends draw at
  game y=122, the exact band of the WALNUTS board (y=118–140, letters at 122
  in the cabinet's scale-2 face), so on every stage-1 clear the two text faces
  interleaved and neither read clean. The caption now rides below the board
  (y=146), over the facade's own brick, and the sign reads alone. Played:
  desktop 1280×720 on real keys — attract, movie, stage-1 waves, the P2
  drop-in co-op brawl (F joins the red seat, both seats trade), the stage-2
  weapons wall walked on keys (walk-over steel, dynamite at x=340); phone
  390×844 trusted CDP touch — tap-start, whole-box dpad walk, punch/kick
  chips, a full stage-1 clear by thumb (6700, 3 lives), the clear banner
  re-shot after the fix. Zero pageerrors on every leg. Friendly fire checked
  in source: `hitSeat` is only ever called from enemy-side sources — the
  seats cannot trade, as the cabinet never let them. Found: 1.**
- **Round 46 (2026-12-31, scout #12943, slot d, played as a player) — no new
  player-visible delta; the run's two payoffs were verified end to end and
  every anomaly the round chased turned out to be the harness's own. Found: 0.**
  Desktop 1280×720 on real keys: attract, movie, stage 1 walked and cleared on
  fists (7100, 3 lives), stages 2–4 warp-assisted with all four closers paid
  (foreman, vance's telegraph, willy's magazine burst ×3), Marian freed at the
  ropes — and a no-input poll then watched the whole payoff chain run itself:
  the cheer (100 ticks), the clear banner, THE END card ("BUT WALNUTS STREET
  RUNS ON / ANY KEY OR TAP SKIPS"), loopRun reopening Walnuts with the score
  carried. Phone 390×844 trusted CDP touch: pad rects, held-dpad walk x 24→155,
  two-finger walk+punch, single-tap punch, a wave fight at 500. Zero pageerrors
  on every leg. Ruled out as gaps by play and source: the "empty street" frame
  at stage open is the spawn-inv flicker (endIntro's respawn i-frames, the
  mercy law) caught mid-blink over the opening hop — the movie-skip tap
  leaking one tick into play is the arcade's held-button law (a button held
  through the skip is a button at the start), and the paint probe shows the
  seat drawn from +2 s; the wood's climb stands — ddragoncheck leg A steps the
  sim from x=566/y=164 with up held (grab, ride, step off at lift 44) and the
  browser legs proved a held up carries y from the 169 walk line into the grab
  window, so the four failed browser climbs were harness artifacts, each
  explained by its own trace: a teleport past a wave trigger is clamped to the
  locked frame's edge (x 566→315 at camX 0→3), the abobo warp sets camLock
  without a frame target (the same clamp), and the solo fight-walk was swarmed
  at wave 0. The ending reading -1 at round-45 speed is the driver's own clock:
  it read ~1.5 s after the cut, inside the cheer. The rules matrix stays
  closed; this round ships the record.
- **Round 45 (2026-12-30, scout #12682, slot a, played as a player) — two
  gaps, one big and one small. The small one is built here: the cabinet's
  go-cue was missing — the 1987 arcade flashes a pointing hand at the screen
  edge while a wave is down and the next waits (TheAlmightyGuru "Go cue";
  StrategyWiki: the thumbs-up "appears when every enemy is knocked out"),
  and this street asked the player to guess "walk right" in the wave-gap
  window with the #8994 clock running. The hand now blinks at the street's
  right edge at fighter height on the sim's own window (mode play, wave
  down, next wave in the table) — **STRUCK — built this session (#12682)**.
  The big one is recorded open below. Found: 1.**
- **STRUCK — built this session (#12691, slot a). Stage 1's billboard fight
  was single-plane; the 1987 cabinet gives Stage 1 vertical space: a
  billboard sign with a climbable ladder and a two-level fight, where the
  bat-wielding Williams climbs after the player (GameFAQs arcade guide). The
  wood now stands: the WALNUTS facade at 158, the ladder at 566, the lift at
  44, the footprint 560..760 solid street ground. The grab locks the seat to
  the wood, the ride is a commitment (the top steps off at lift 44, the
  bottom at the street), the bat answers any climb and only the bat does —
  the twin on the same street without the bat never takes the wood — a blow
  on the wood drops the rider to the asphalt, and the roof fight bites at
  the seat's own level while a swing never crosses the planes. The honest
  autopilot never climbs and the stage still clears (wave 3's bat waits on
  the street). Pinned by ddragoncheck legs A–G, 677/677, with the
  climb-blind mutant as the witness.**

- **Round 44 (2026-12-27, slot c, played as a player, MECHANICS/FELT
  lens) — no new player-visible delta; the kick's gap is a phantom. Found: 0.**
  Desktop 1280×720 on real keys and the contract hook: stage-1 waves 0→5
  walked and cleared at 6100 (the documented law), the whip pickup taken,
  stage 2 run ~192 s of world time to tick 11561; phone 390×844 with trusted
  CDP touch: held-right walk (x 24→206), wave triggers, the jump arc
  (z 0→50) and a held depth step — rounds 40/41's laws hold. Zero pageerrors
  on every leg. Ruled out as gaps by play and source: the stage timer (sim
  `timeLimit` 99*60, "zero costs a life", #8994), the chicken walk-over eat
  (#9168, spawn gate ~3229), the spin surround heel (a live probe pressed
  PUNCH once inside a two-body surround and it came out as the spin), the
  grab-mash escape and the uppercut chain. The picker's `KICK DOUBLE DRAGON 0`
  answer reads the round 43 record's own "Found: 1." sentence as a gap bullet
  — that fix shipped as #12032 / 377a106; the phantom itself is filed as
  #12139 (picker fix, unclaimed here). The rules matrix stays closed; the
  round rotates the picker — this session shipped TALK ME DOWN #12100 gap 1
  (the death moment) instead.

- **Round 43 (2026-12-27, scout #12029, slot c, played as a player, SOUND
  lens) — one real gap found and built: the blue seat's death cry. Found: 1.**
  The sound surface was audited against the events the sim pushes, and the
  audit found an orphan from S1: the sim has always pushed `billy_die` on a
  lethal blow (`efd79e1`), but the shell's sfx table named the voice `die` —
  nothing ever pushed that key, so every Billy death was a pad rumble with no
  sound and no shake, while the red seat's `jimmy_die` (S4, #2830) spoke.
  #2833's seat law wants parallel voices; the key was never renamed. Proof as
  a player: an AudioContext-patched osc-identity probe (every oscillator's
  frequency ramp logged, so each sound is identified by its table signature)
  — pre-fix, Billy's death leg logged `seat_down` only while Jimmy's leg
  logged `360→70` + `seat_down`; post-fix both legs speak (`400→60` rides the
  rename with its shake 6), zero pageerrors. `ddragoncheck` now pins the
  contract on both sides (the sim's lethal blow pushes `billy_die`; the
  shell's table carries a keyed voice) plus a generic **no-silent-events**
  net over every statically-pushed event — the net flagged a second candidate
  (`jab`) on its first run, which turned out to be a documented unreachable
  literal (its ternary guard is `seat === 'jimmy'`, and `blue()` renames every
  red-seat event to `_b`; Billy's punch keeps the shared `hit`/`hit_hard`,
  #2857's own comment). The rules matrix (rounds 38–41) and the look
  (round 42) stay closed; the round rotates the picker.

- **Round 42 (2026-12-27, scout #12029, slot c, played as a player, ART/FEEL/
  READABILITY lens) — the look holds against the original and docs/ART.md.
  Found: 0.** Desktop 1280×720 on real keys and the contract hook: attract over
  the live street, a walked stage-1 leg, the Bolo closer's announce card + boss
  bar, and the punch/grapple pose — the dragons read as distinct poses over
  sodium-lamp blue-black asphalt, lit windows and swaying lamps. Held against
  ART.md rule 2 the house bar is already in `art.js`: the headband rides a tail
  and a stride sway/lean, the trailing limb follows the fist or foot on the
  extension beat, the sprint leaves a flickering trail, and a tumble settles
  over an 8-tick beat. Juice and the KO/wound tells are pinned by
  `ddragoncheck`, and the night-street belt-scroller reads distinct beside the
  shelf (rule 3). Phone 390×844: the portrait pad and held walk are round
  40/41's law and play clean behind the rotate gate's PLAY IN PORTRAIT door.
  Zero pageerrors on every leg. The rules matrix stays closed (rounds 38–41);
  no new player-visible delta — the round rotates the picker.

- **Round 41 (2026-12-27, scout #11922, slot a, played as a player) — the
  later surfaces and the close play, both clean. Found: 0.** Desktop 1280×720:
  the warp surfaces (site, factory, hideout) each spawn their waves once
  walked (amon, roper, williams — the empty field at launch is the CPU seat's
  clearField with waves on triggerX, not a dead surface); every boss leg —
  bolo, abobo, foreman, vance, willy, the duel — ends `cleared` under the
  contract autopilot, and the twins leg clears at chunk 21 (the mid-fight
  second pair is the LOOP 2 wave table, not a respawn). The close play, driven
  to the tick through the contract: the walk-in grab lands off the jab's own
  stagger (tick 15), knees ×3 reel the man one point each (hp 12→8), the
  fourth punch IS the shoulder (the wind, then the flung man at throwDmg 2),
  and A in the grip is the suplex (lift, hang, slam at 5). A knee that ends a
  hp-1 man empties the grip by the grip's own law, and the slip-free's 90
  ticks never raced a sequence played at rhythm (holdT 52 at the shoulder
  press). Phone 390×844: the held d-pad and the round chips unchanged from
  round 40's law. Zero pageerrors on every leg. Linda's and Jeff's telegraphs
  stayed unread under wave noise — not re-hunted: the windup state rides in
  every attacker's trace, so the read is an art-depth rung, not a player
  delta.
- **Round 40 (2026-12-27, scout #11857, slot d, played as a player) — both
  legs clean end to end; no new delta. Found: 0.** Desktop 1280×720 on real
  keys: attract self-plays with the tip cycling while the demo scores, the
  #2891 movie holds HELP!/snatch/taken, and a full natural stage 1 under a
  plain human policy — waves 0→4, the between-wave roast bird, a headbutt and
  a spin kick off the cadence, the stick pickup off a stick goon, the clear at
  wave 5 (6100, lives 3). Guided weapon-economy probes: knife collect → throw →
  lands as quivering pickable steel at the stage edge (#2819's stick law), the
  barrel splinters its knife cargo at +200 ms, the site warp opens stage 2 with
  the dynamite table, and Linda walks street and yard through her full cycle
  (walk→down→getup→stagger→dying, 400 pts). Phone 390×844 on trusted CDP
  touch: tap-to-start anywhere on the page, a canvas-band tap skips the movie,
  the held d-pad walks (x 24→126) and the up arm moves depth (y 169→132), the
  three round chips fire on hold, and a touch-only stage clear runs waves 0→5
  (6700, lives 2); the 844×390 re-lay keeps the held walk in a fresh session.
  Zero page errors on every leg. The scares were all the harness's own, closed
  without touching the sim: Linda's "freeze" was a mid-cycle `down` sample; the
  knife's "never landing" was the stage-edge landing law read against real
  seconds on a half-speed headless world (it lands at +4.25 s, quivering
  steel); the phone's "missing chips" was a wrong selector — DD's round faces
  are `data-vc="a"/"b"` keyed by `data-key`, not the square `fx/sh` chip path —
  over a pre-layout canvas rect; and the two-finger "walk freeze" was the
  hold-attack law: holding the punch key (chip or desktop Z) is a punch flurry
  whose slices lock movement and the walk resumes the tick the key releases
  (verified identical on desktop keys), while the landscape "NO WALK" was the
  stage-advance wipe reading a reset spawn as a dead pad.
- **Round 39 (2026-12-26, scout #11775, slot b, played as a player) — both
  legs clean end to end; no new delta. Found: 0.** Desktop 1280×720 on real
  keys under a plain human policy (walk in, punch cadence, KICK-mash the grabs
  — three escaped — depth-shuffle when the score sticks): a full natural stage
  1, waves 0→4 with the Bolo closer and the stick pickup, the stage clear into
  a natural stage-2 head where the default CPU seat walks in beside Billy
  (`coopOn` is default-on, Jon's multiplayer default), then the site/factory/
  hideout warps and the Bolo boss bar. Phone 390×844 on trusted CDP touch:
  tap-to-start, a canvas-band tap skips the #2891 movie, the held d-pad walks,
  and the three face chips each fire on hold — PUNCH (185,805), KICK (262,805),
  JUMP (340,805), read off the portrait shot — plus a two-finger walk+punch;
  the landscape re-lay holds. Zero page errors on every leg across three
  scripts. The scares were all the harness's own: the first chip pass probed
  250 ms after tap-up — past the ~270 ms punch window — and guessed the chip
  row from the wrong band, and the stage-2 "empty street" stills are the
  camera pan-back to the spawn (the probe reads Billy at x=24, off-camera
  through it; the warp head re-arms the tip strip and freezes the same window),
  and the one frame between the two head stills never reproduced across six
  200 ms shots — harness phase, not a gap.
- **Round 38 (2026-12-26, scout #11688, slot b, played as a player + step-driven
  probes) — both legs played clean end to end; no new delta. Found: 0.** Desktop
  1280×720 on real keys: the attract self-plays over the live demo, the #2891
  movie holds walk→grab→taken→curtain and its skip door, the site/factory/hideout
  warps each open on their own street, all six named heads walk in off the debug
  panel (Bolo, MACK the foreman, Vance the machinist, Willy, Linda, the twins),
  the yard's ropes cut on KeyZ to MARIAN SAVED, the closing card tap-skips to
  LOOP 2 with the score carried (#9299 + the loop law), and the cabinet asks
  continue after gameover. Phone 390×844: the portrait pad's faces and d-pad keep
  their geometry and a held touch-walk moves Billy. Zero page errors on every
  leg. The scares were all the harness's own, closed without touching the sim:
  the stage-1 "stall" is three bot-policy shapes (the pickup dead-zone that
  parks the bot at |dx|≤8, a standing-combat stalemate with one goon left, and a
  tick-520 dump of normal combat geometry — enemy `williams:attack` 14 px out
  mid punch-cadence), and step-driven probes prove the sim's laws run under
  `__game.step()`: the #8994 time-up clock cost Billy a life, waves trigger off
  leadX, and the walk-over pickup collects at ≤10 px. Linda walks in with no
  announce card by design — the announce list is the stage closers
  (`duel|chief|foreman|vance|willy|bolo`); Linda is the armed rotation enemy
  (#2944). The pause card opens and resumes per the run log; the screenshot
  simply landed after the resume — harness timing, not a gap.
- **Round 37 (2026-12-26, scout #11645, slot a, played as a player) — both
  legs played clean end to end; no new delta. Found: 0.** Desktop 1280×720 on
  real keys: the attract self-plays over the live demo (score 0→100 in three
  seconds), ArrowRight seats, the #2891 movie holds its HELP! beat and the
  skip door, a 49 s mash loop (held-right + Z/X cadence + depth slips) clears
  Walnuts Street waves 1-0→1-5 at score 6600 with three lives kept and the
  stick in hand, the STAGE CLEAR banner pays BONUS 500 "TO THE BUILDING
  SITE", the Shift+Slash pause card opens and resumes, every named head walks
  in off the debug panel's own warp keys (abobo, bolo, vance, willy, linda,
  jeff, the twins, mibobo, roper, the foreman), the yard's ropes cut on KeyZ
  to MARIAN SAVED + BONUS 1000 and the closing card reads THE END / BUT
  WALNUTS STREET RUNS ON. The hi-score rides localStorage (`double-dragon:
  hiscore` + the eight-deep table, #1312 law). Phone 390×844 on trusted CDP
  touch: tap-to-start, tap-skip the movie, the pad's face buttons measure
  65×65 against the 44px trick-band law and the d-pad 140×140, a held CDP
  touch-walk moves x 48→205, 20 PUNCH touches score 100→500, JUMP actuates
  (state=jump), and landscape 844×390 keeps the same geometry. Zero page
  errors on every leg. Three scares, all the scout's own: the first head
  sweep sampled Abobo empty because the driver pressed `{abobo:true}` — the
  panel's button is `{warp:'abobo'}`, and on the panel's own key he walks in
  (`abobo:walk`); the "hi-score vanished on reload" was a DOM regex over a
  canvas-drawn HUD (the table persists); and the empty heads behind the first
  sweep were the stage-clear wipe my own warp rode mid-banner. ddragoncheck's
  pins still stand.
- **Round 36 (2026-12-26, scout #11585, slot b, played as a player) — both
  legs played clean; no new delta. Found: 0.** Desktop 1280×720 on real keys:
  the attract self-plays over the live demo (score 0→300) and the #2891 movie
  holds its beats to the skip door, held-right walk x 24→168, a 24 s mash loop
  scores past 500 and clears wave 1 with the chicken on the ground, the stick
  picks up and swings, the rock rides the hold law (punch with it → weapon
  null, rock back in pickups), the pause card resumes, and the rescue chain
  runs end to end — ending page, LOOP 2 with the score carried over (1600).
  The WASD drop-in flips Jimmy CPU→HUMAN (coop=1), and a warp-sampled head
  shot confirms all ten named men spawn distinct: Abobo, Bolo, the foreman,
  Vance, Willy, Linda, Mibobo, Roper, Jeff, the twins. Phone 390×844 on
  trusted CDP touch: tap-to-start, tap-skip the movie, the JUMP/KICK/PUNCH
  chips all actuate (state=jump, spinkick, punch), the d-pad hold-walks in
  portrait (x 24→112.8) and landscape (→186) with ArrowRight dispatched, and
  the typecycle→fixed-stick door keeps walking (→273.6). Three scares, all
  the scout's own: the "STUCK phone d-pad" was a `Math.min` picking a center
  touch point in the probe script — a focused dpadprobe walks in both
  orientations; the "overshot Marian" rescue leg was the same calibration
  error and the CPU Jimmy closed the cuts anyway (#9299 card + LOOP 2 fired);
  and the "weapon renders at the wrong seat" was a palette misread — the
  art.js header is explicit that Billy wears the BLUE headband, so the grey
  lump in the blue fighter's hand is the held rock and the second lump on the
  ground is the stage-1 rock pickup at sim x=150. The #8994 clock, the #8314
  spinning jump kick and the held-item HUD label law all check out as built.
  ddragoncheck's 647 pins still stand.
- **Round 35 (2026-12-26, scout #11493, slot a, played as a player) — both
  legs played clean; no new delta. Found: 0.** Desktop 1280×720 on real keys:
  attract over the live demo, Enter to seat, the #2891 movie to its snatch
  beat and skip door, held-right walk into the waves, 20 s of mashing (score
  700, three lives), the chicken after the clear, warps to site/factory/
  hideout, clean warp-sampled heads for every named man (Abobo, Bolo, the
  twins, Linda riding walk→attack, Mibobo, Roper, Jeff), the Shift+Slash
  pause card, the yard's ropes at 0/2 cuts, and the rescue chain on tap —
  cheer, clear banner, the solo run's single closing card, LOOP 2 back on
  Walnuts Street. Phone 390×844 on trusted CDP touch: tap-to-start past the
  consent gate, tap-skip the movie, the pad's typecycle door flips PAD ↔
  fixed-stick + face diamond and back, stick-hold walks x 24→241, and 25
  PUNCH touches scored 600 and cleared wave 1 — a grab combo on the way,
  three lives kept. Four scares, all the scout's own: the "ending never
  fires" wait polled the 0-based page field for >0 against the solo run's
  single closing page (the LOOP-2 capture proved the card played); "Linda
  never spawns" was the stage-advance wipe — she rode stage 1 behind the
  twins' clear and enterStage2 reset the field, and a clean stage-2 sample
  walks her straight into attack; "pause invisible" is the probe's screen
  field not naming the overlay while the card renders; "the phone scores 0"
  was six whiffs before range — the long leg scores. ddragoncheck's 647
  already pin the rescue→ending chain end to end.
- **Round 34 (2026-12-25, scout slot c, partial player walk) — the street,
  the depth band and the whip played clean on real keys; the warp-head sweep
  was invalid (seating resets the warp) and the clock ran out; no confirmed
  player-visible delta. Found: 0.** The walk's only find was the picker's
  own: this section's Round 33 build receipt phantom-answered
  `KICK DOUBLE DRAGON 0` to two lanes in one evening tick (#11252 — the
  built-from-hash receipt idiom, the seventeenth shape of the lineage; the
  picker law now declines it and neverbudrycheck pins the real bullet). A
  suspected far-band render bug was cleared by double capture: the missing
  fighter at `DEEP_TOP` was the `b.inv` mercy flicker by design, visible
  again 2.5 s later at the same y.
- **Round 33 (2026-12-25, QA lane gpu3090, built from #11139 item 3) — Bolo's
  flank walks as an additional wave. Found: 0 (a ladder item, not a scout find).
  Built: 1.** The arcade's Bolo walks in "with his flank of goons"; the port
  closes solo per #7354's settled law, and #11139's own text rules the flank
  must arrive as an ADDITIONAL wave body around the announced duel, never as a
  replacement of the solo-closer law. **Built:** a new wave at `triggerX: 665`
  — two Williams, left and right — walks just short of the 720 duel trigger;
  Bolo's line stays verbatim, still the street's last word (solo, announced,
  the table's final wave). The continuation law (#8399) treats the flank as an
  ordinary wave (lap ≥ 1, waveIdx ≥ 2 → +1 Williams, the crowd law caps the
  swing); stage-clear and the bird gap are length/index-driven and adapt by
  themselves; the `closer-light` mutant now reads the table's LAST wave as the
  closer, so its harm probe stays semantically correct at five waves. The DEV
  `opts.bolo` hook and the debug overlay follow the table (`wavesFor`), never a
  hardcoded position. The laws section's closer bullet still carried Kane's
  pre-#11122 stats ("stick in hand, twelve points, mass 1.3") — it now names
  Bolo's own weight class. ddragoncheck pins extended in place: a new flank
  check (a pair, left + right, firing before the closer's trigger), the Bolo
  walk/announce/fall checks ride index 4, the clear banner reads waveIdx 5.
- **Round 32 (2026-12-25, scout #11171, slot d, played as a player) — the
  cabinet played clean end to end; no new delta. Found: 0.** Desktop
  1280×720 on real keys: attract over the live demo (the score self-climbs
  0→700 before a hand touches it), Enter to seat, the #2891 movie watched to
  its MARIAN TAKEN beat, ~170 s of held-right mashing down Walnuts Street
  into the site and the factory floor — score 10700, three lives kept, Bolo
  and Abobo on the street, Linda and the foreman on the site, Roper on the
  factory — then warp-sampled heads for every closer and the named board
  (site, foreman, factory, vance, hideout, willy, abobo, bolo, the six-hand
  hideout roster), the yard's ropes cut on KeyZ, the ending card watched to
  its LOOP 2 turn back on Walnuts Street, the WASD drop-in taking seat 2 out
  of the CPU's hands, the pause card. Phone 390×844 and 844×390 on trusted
  CDP touch: tap-to-start seats, the d-pad hold-walks (x 24→126), JUMP lifts
  (z 42.9), every chip actuates. Zero page errors on all six legs. Ruled out
  this round, not gaps: the ending card's ANY KEY OR TAP SKIPS line carries
  the desktop JALFERN.COM mark across it at the settled #2899 / #10784
  chrome-band opacity — the hint stays fully legible and the mark is wrapper
  chrome, the same class a prior round ruled on the pause card's watermark
  ghost ("the #2899 alpha-0.9 backdrop doing its job", recorded above);
  PUNCH and KICK chips sampling idle→idle is the jab finishing inside the
  350 ms sample window (rounds 20/21 actuated them clean); zack:down on the
  hideout board is the twins' pincer entrance mid-state; the silent attract
  is the #8324 autoplay law. The cabinet's own laws all read live on the run:
  the stage clock (#8994), the weapon table (#7775), the rescue bonus and the
  LOOP 2 turn, and the toss the morning shipped (#11162).
- **Round 31 (2026-12-25, QA lane gpu3090, built from #11139 item 2) — the
  arcade's 2P ending shipped: the two human seats now read the squabble staged,
  not just announced. Found: 0 (a ladder item, not a scout find). Built: 1.**
  The cabinet closes the 2P run with the brothers turning on each other over
  Marian; #9299's card run carried the twist as a TEXT card for the human
  seats, and Round 29's scout ranked the drawn ending on the ladder. **Built:**
  `endingPages` now returns `['twist', 'duel', 'closing']` for `gs.jimmy.human`
  (a CPU Jimmy or a solo run still reads the closing card alone — the #9299
  law); the duel page is a drawn tableau — `drawDuelScene` stages the two
  brothers stepping in, facing off, lunging, sparring, hopping and settling
  around the freed Marian on the banner's own veil, the beats riding the
  banner's countdown with a longer beat of their own (`ENDING.duel` = 240,
  the page-advance hand gives the scene its length, the last beat yields the
  closing card exactly where the hold used to). Draw-only and hash-silent per
  #9299's law — the scene is synthesized from the game's own `drawFighter` /
  `drawMarian` primitives, no copied sprites. 647/647 ddragoncheck (the #9299
  pins extended in place: the two-human page order reads `twist,duel,closing`,
  the scene holds its longer beat and yields on the last tick, the browser
  leg reads the same order on the cabinet).

- **Round 30 (2026-12-25, QA lane gpu3090, built from #11139 item 1) — the
  giant family's rag-doll toss shipped: the one player-visible delta Round 29's
  scout ranked first on the ladder. Found: 0 (a ladder item, not a scout find).
  Built: 1.** The arcade's Abobo "tosses you like a rag doll" — the port's
  giants held-and-kneeled per #7775's settled law, and Round 29 ranked a throw
  as the ladder's first item without re-litigating the grip. **Built:** an
  ADDITIVE toss law for abobo/bolo/mibobo only — a 26-tick telegraph
  (`tosswind`, arms up: the window to jump or step off the lane), a release
  that leaves the man airborne on a 4.2-lift / 3.4-speed z-arc with 0.88
  friction (`tossed`), a 2-damage landing thud (`thud_heavy`) into a 30-tick
  sprawl (`tumble`), and a 240-tick cool — plus a 90-tick attack cool set at
  the same transition — between throws. The toss commits to a grounded,
  present target: a jump, a depth slip, i-frames, or a mode change mid-windup
  empty the arms. The small fry never throw; bolo and mibobo answer on the
  same opening. The settled #7775 grab/grip flow is untouched — the toss is
  its own state pair, its own telegraph, its own cooldown. 647/647
  ddragoncheck (18 new pins: the scripted toss read tick by tick, the
  cool-alone lock + re-fire at adx 24 where grab/punch/charge are all closed,
  both mid-windup aborts, the i-frame gate, family coverage, the cool's exact
  arithmetic, and a hash-for-hash replay).
- **Round 29 (2026-12-25, scout #11122, slot c, played as a player) — one
  player-visible gap found and built the same session: the street closed on a
  light stickman where the cabinet closes Mission 1 on BOLO. Found: 1.**
  Desktop 1280×720 on real keys: attract over the live demo, Enter to seat,
  the movie skipped on KeyZ, then 150 s of held-right mashing (Z/X/Space
  cadence) down stage 1 — wave 4 at ~145 s, STAGE CLEAR at score 4900 with one
  life lost, the CPU partner fighting alongside the whole way. Phone 390×844 on
  trusted CDP touch: tap-to-start seated, the chips actuated (PUNCH measured
  z 49.9), landscape 844×390 seated and started. Zero page errors on every leg.
  **The find:** the port's Walnuts Street closed on KANE, a light stick
  duelist (hp 12, mass 1.3); the arcade's Mission 1 closes on **Bolo** —
  "moves much like Abobo but is slightly stronger", the main boss with a mob
  of goons (sources: Wikipedia's *Double Dragon* article, arcadequartermaster's
  Mission-1 guide — both named below in #11122). A player comparing the
  finale to the cabinet felt it in the first run: the street's last man was
  the wrong weight class. **Built:** new kind `bolo` — the giant's laws at a
  heavier weight (hp 16 > abobo's 14, mass 1.85 > 1.7, score 1800), wave 4 now
  spawns him ALONE per #7354's settled law, announced (BOLO / THE STRONGMAN
  banner), boss-HUD bar, grip + knife-keep + rad laws of the giant family,
  own palette (the giant's body worn oxblood-dark — this file's family-
  resemblance law). 629/629 ddragoncheck + named mutant `closer-light`.
  **Seen and ranked below (not built, small or settled):** the arcade's Abobo
  "tossing you like a rag doll" — the port's giant family holds-and-knees
  per #7775's settled laws, a throw would re-litigate them; the arcade 2P
  ending (both brothers over Marian) — 2P-only and late, not a first-two-
  minutes surface; the Mission-1 closer's "flank of goons" — #7354's solo
  closer law is settled and was not re-litigated.
- **Round 28 (2026-12-25, scout #11012, slot a, played as a player) — every
  surface a player touches played again; no new player-visible delta. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle over the live demo (its
  score climbs on its own), seated with ArrowRight, the #2891 movie through its
  `MARIAN TAKEN` beat to its scripted tail, then 240 s of blind mashing down
  the campaign (stage 2 at 83 s on 6200, stage 3 at 162 s on 11000, no death),
  the pause card on a real Shift+Slash and on the chrome PAUSE button (the bed
  steps back, #8324), then every head sampled by warp: site 2-1, KANE on the
  street, factory 3-1, VANCE, the yard 4-1, WILLY with the magazine (#7745),
  ABObO, a knife walked up and thrown (blade mid-flight), and the roster
  (linda rising, mibobo walking). Phone 390×844 AND 844×390 on trusted CDP
  touch: tap-to-start seated both orientations, the movie cleared, the d-pad
  hold-walk moved Billy x 24→90 on both, PUNCH/KICK/JUMP chips all actuated (a
  jump measured z 24.3 portrait / 30.77 landscape). Zero page errors on every
  leg. **Ruled out, not gaps:** `?` not opening the card under
  `page.keyboard.press('?')` is the driver delivering Slash with shiftKey
  false — a real Shift+/ and the chrome button both open it (the handler reads
  Shift+Slash as 'Question'); the faint red "OO" on the yard wall is the
  graffiti tag "DD" (dark red, `graffiti()` in art.js, pinned to the arena
  across all three hideout frames); the roster warp's shoulder-to-shoulder
  blob is the #10252 spawn-stack law on a DEV warp (waves walk in from the
  frame edges in play); the "1UP LIVES ×2" strip is the #2874 lives flash
  after a hit, not a stray banner; both letterboxes remain the sanctioned fits
  (#9218, #10073, #10367). The campaign's stage 4 and the ending card were
  not re-run this round (the blind mash timed out mid-stage-3 at 16450 with no
  death); the ropes and the ending were ruled in earlier rounds and not
  re-litigated, as were #2807's post, #5342's grates, #8732's card, #4837's
  seat label, the curtain law and #2897's tableau. Nothing player-visible is
  missing; no bullet shipped this round.
- **Round 27 (2026-12-25, scout #10959, slot d, played as a player) — every
  surface a player touches played; no new player-visible delta. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle over the live demo, a Walnuts
  Street fight (walked the first wave in, the jab landed — the +200 popup and a
  staggered thug — the first-timer strip reading clean), then the site (2-1),
  the hideout (4-1) and Willy sampled at each head: the BOSS bar over the yard
  with the magazine in hand. Phone 390×844 AND 844×390 on the touch path:
  landscape re-lays into the sanctioned side letterbox with the HUD and the
  pad-wording tip strip readable; portrait shows the #8732 ROTATE card over a
  keyboard-started run (a real phone's tap-to-start clears it) above the
  sanctioned #9218/#10073 letterbox. Zero page errors on every leg. **Ruled
  out, not gaps:** the arms-up figure in pink on the site and the yard is
  Marian tied at her post (#2807), not a stray fixture; the portrait ROTATE
  card is the #8732 driver artifact; the pad chips not painting under a
  keyboard-start on a touch viewport is the same driver path (rounds 20-22
  measured them on trusted CDP touch); the portrait and landscape letterboxes
  are the sanctioned fits (#9218, #10073, #10367). The roster, the weapon wall
  and the stage shape all read true to Technōs 1987 at every surface.
  Nothing player-visible is missing; no bullet shipped this round.
- **Round 26 (2026-12-24, scout #10763, slot e, played as a player) — the movie's
  tail is staging, not a swapped spawn; the head-height "…" is the far curb's
  grate. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle, the #2891 movie to its
  `MARIAN TAKEN!` beat and its scripted tail, then the whole campaign on keys —
  stage 1→4 in 165 s with 20,650 on the card, one death spent (3→2 lives, the
  held whip lost with it), whip/stick/knife pickups taken and dropped, casters
  and charges answered. Phone 390×844 AND 844×390 on CDP touch: tap-to-start
  seated both orientations, the d-pad hold-walk moved the street (x 24→141.6 on
  both), the PUNCH/KICK/JUMP chips each actuated (punch landed the hit, kick
  recovered to idle, jump at z=30.77), the PAD·D-PAD pill and the controls-hint
  strip readable in both; zero page errors on every surface (the desktop surface
  re-sanityed clean after the run). **Ruled out:** the movie-tail tableau that
  reads as red-left-holding-a-stick against blue-right is the #2897 scripted
  retreat — Jimmy walks west to x=24 while Billy follows, and the "stick" is
  skin-toned walk-pose arm bars (fighters carry nothing before the street opens;
  the spawn itself stays #10252-true, verified at the street head); and the "…"
  box beside Billy's head on both phone orientations is the same #5342 curb
  grate round 25 ruled, painting at far-street depth above the near curb line —
  ruled, not re-litigated.
  Nothing player-visible is missing; no bullet shipped this round.
- **Round 25 (2026-12-24, scout #10697, slot b, played as a player) — the
  street holds no new hole; the round-19 "…" pill is a storm drain. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle, then the whole campaign on
  keys — stage 1→4 in 138 s with three lives left and 13,850 on the card —
  plus the site/factory/hideout/marian warps sampled at each stage head. Phone
  390×844 AND 844×390 on CDP touch: tap-to-start seated both orientations, the
  d-pad hold-walk moved the street (x 24→111 on both), the PUNCH/KICK/JUMP
  chips each actuated (punch pose, kick recovering to idle, jump at z=50), the
  PADS pill present; zero page errors on both surfaces. **Ruled out:** the
  small "…" box mid-street that round 19 carried as a three-dot cue is the
  #5342 curb storm grates (art.js `drawBackground`, one per 240 px block,
  11×4 px) — background hardware that walks with the street, not a cue; and
  the time-up kill plus the continue chain are present, not re-litigated.
  Nothing player-visible is missing; no bullet shipped this round.
- **Round 24 (2026-12-24, scout #7294, slot c, played as a player) — the grab
  never taught its escape; the street now says it. Found: 1, SHIPPED (#10673).**
  Desktop 1280×720 on real keys: the attract cycle, the #2891 movie to its
  `MARIAN TAKEN!` beat, then the whole game-over ceremony end to end — the
  score table, initials typed and signed, the continue window spent with the
  score carried and lives refilled at the stage head, a second game-over
  lapsing to the GAME OVER card and home to attract, and the hi-score table
  surviving a reload. The 2P seat took the first key (KeyF → HUMAN), walked
  under a real hand and handed back to the CPU on idle; `?pads=1` opened the
  linked-phone sheet. Phone 390×844 AND 844×390 on CDP touch: tap-to-start
  seated both orientations, the d-pad hold-walk moved the street (x 24→91
  portrait, 39→90 landscape), the PUNCH chip actuated, the PADS pill present;
  zero page errors. **Found:** when a seat is grabbed, nothing on screen
  teaches the escape — the TIP strip names PUNCH, punch-mashing under the grip
  fails silently (the sim counts presses on B only), and the 52-tick timeout
  knee lands before the player learns the verb; the ropes phase already proves
  the prompt pattern (`CUT HER LOOSE!`). **Shipped:** `drawGrabPrompt` (art.js)
  hovers `MASH KICK!` over the grabbed seat — per-seat (co-op grabs stack and
  the label must say WHICH dragon), outlined at the HELP! talk-box height,
  solid rather than blinking because the grip resolves in under a second; the
  wording reads on both surfaces (the X KICK row, the KICK chip). Pinned by
  ddragoncheck: a positive paint leg (grabbed wears it, idle silent,
  off-screen culled, edge seat whole) plus the `grabprompt-blind` mutant.
  The label is clamped inside the street: the camera rests at 0 near the
  spawn end, so a seat grabbed at the left edge first wore the lesson
  centered half off-screen (`ASH KICK!`) — the edge seat now keeps the word
  whole. Driver lessons this
  round: the grab escape is B/KICK mashes (3 presses), never Z; relief poses
  9 ticks after a free; a bare-hand punch by a barrel HOISTS it (the quiet
  street's verb — the splinter's +100 and steel drop need steel-in-hand, the
  spin, or a man in the lane); the spin wants two grounded goons inside
  30px/10px at the swing; the flourish window is 20 ticks; and a wave anchor
  re-seats the player on its first tick, so standstill probes stage after the
  wave settles.

- **Round 23 (2026-12-24, scout #7294, slot c, played as a player) — every
  surface a player touches played; no new player-visible delta. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle with the demo's score
  climbing on its own, the #2891 movie through its `MARIAN TAKEN!` beat, then
  a blind mash-run of the whole commission — street waves 0-3 and the
  champion, the site (a life spent to a grab, another to the meter), the
  factory (the stick lost on the death, as the cabinet's law says), the
  hideout with the duel answered and the yard's cast cleared, Marian met tied
  at the yard's end, the ending tableau and the Loop-2 tag with the score
  carried (25 150); the pause card; a knife taken up and thrown live with the
  projectile riding its lane. The CPU seat walked every stage and never lost
  a life, and cut the ropes on the either-dragon law a moment after the
  human seat's held punches had not landed. Phone 390×844 AND 844×390 on real
  CDP touch: tap-to-start seated both orientations (the band published 212px
  portrait, 0px landscape), the d-pad hold-walk moved the street (x 94→312),
  the PUNCH / KICK / JUMP chips actuated with the score and states riding,
  zero page errors on every leg. Ruled out this round, not gaps: the
  first-timer strip reading `ARROWS WALK Z PUNCH X KICK SPACE JUMP` on the
  phone leg was THIS DRIVER'S artifact — CDP-injected touch without
  page-level touch emulation leaves `IS_TOUCH` (#7365 item 4) false at module
  load, and a real touch device gets the pad-wording strip rounds 20-22
  measured; the ropes not cutting under 60 s of held punches was
  `rescueReady`'s yard-clear gate (`enemies.length === 0`) plus the round-20
  `warp:'marian'` fixture mis-stage, with the CPU seat cutting her free
  moments later; the portrait dead band above the field is the #9218 pin
  (round 2 ruled it by design).

- **Round 23, slot d's parallel play (2026-12-24, scout #7294, #10630) —
  corroborates found: 0.** The rotation kicked two lanes three minutes apart
  and both played. A FULL natural desktop run on real keys — Walnuts Street's
  four waves and the champion, site and factory bannered in, the hideout's
  seven waves with Willy's magazine, the ropes cut on held punches
  (`marian=free` live), the THE END tableau and the loop home to Walnuts
  Street with the score carried (26,050); Billy's bank emptied in the yard and
  Jimmy carried the run (the second-wind law live) — plus both phone legs on
  trusted CDP touch (390×844 tap-to-start, the cross and the PUNCH / KICK /
  JUMP chips with the #7365 tip strip, a 130 px hold-walk on real touch;
  844×390 landscape re-lays into the side letterbox). Zero page errors. The
  same surfaces ruled out by play: the `2P` tag over the moon (#4837's seat
  label), the banner-moment empty fields (curtain law), the spawn
  shoulder-to-shoulder (#10252's order closing as they walk), the four-stage
  shape (#2807), the cabinet's gun (Willy's magazine, #7745), the sanctioned
  fits (#10073/#10367). Two independent plays now rule the same list out; the
  next round scouts with fresh legs, not a re-walk of this one.

- **Round 22 (2026-12-24, scout #7294, slot b, played as a player) — every
  surface a player touches played; no new player-visible delta. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle, the #2891 movie, a 100 s
  street run (waves 0–3 and the natural street→site advance at 50 s), the pause
  card, warps into site / factory / hideout, the on-demand closers fought or
  watched (the site foreman, Vance `flung` on the factory, the hideout's duel
  and mibobo answering a spin, Willy under the `BOSS` pip bar with the magazine
  in hand), the ropes scene with its `CUT HER LOOSE!` prompt and the waiting
  pose before it, the ending tableau, the Loop-2 tag on the lap; the 2P desktop
  keyboard seat takes the red seat on the first WASD/FGV input, V leaves the
  ground, and nine idle seconds hand the seat back to the CPU; phone 390×844
  AND 844×390 on real CDP touch — tap-to-start seats the run and the pad shows
  in both orientations (the chips actuated by rounds 20/21). Ruled out this
  round, not gaps: the field/wave resets the `setup()` closer fixtures
  accumulate into are round 21's DEV-only fixture law (a player never calls
  it); the portrait letterbox is the sanctioned fit (#10073, #10367); the solo
  game-over ceremony is pinned by ddragoncheck's own legs.

- **Round 21 (2026-12-24, scout #7294, slot e, played as a player) — every
  surface a player touches played; no new player-visible delta. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle, the #2891 movie, and a
  150 s mash-run — street four waves + the champion, site, factory, hideout
  with the pair entering; pickups met live (rock, roast bird, dynamite, whip,
  the stick and its gauge-band name); the score delta riding the HUD (#2810);
  the roster signatures watched in (the whip woman, the prop-thrower, the
  mirror rival who mirrored a strike straight back, the twins' pair, the
  giant); the ropes cut with held punches on real input (`marian=free` live);
  phone 390×844 AND 844×390 on real CDP touch (tap-to-start, d-pad hold-walk,
  the PUNCH / KICK / JUMP chips actuate in both orientations, and the tip
  strip wears the pad's wording — "D-PAD WALKS · JUMP · KICK · PUNCH", the
  #7365 tip law); zero page errors on six legs. Ruled out this round, not
  gaps: `setup()` fixtures accumulating fighters across calls (DEV-only — a
  player never calls it); the empty street at tick 0 is the curtain law's
  spawn truth (24/40, #2897); the brothers' mid-demo order is `dragonBrain`
  footwork, not a spawn site (#10252 pins the three spawn sites).

- **Round 20 (2026-12-23, scout #7294, slot c, played as a player) — every
  surface a player touches played; no new player-visible delta. Found: 0.**
  Desktop 1280×720 on real keys: the attract cycle, the #2891 movie, and a
  full mash-run — street (four waves + the champion) → site → factory →
  hideout with every banner met live, Willy down, **the ropes cut with held
  punches on real input** (`marian=free` live), the ending card; phone
  390×844 AND 844×390 on real CDP touch (tap-to-start, d-pad walk in both
  orientations, the JUMP node leaves the ground, PUNCH/KICK answer); the
  pause card; the stick/knife/roast-bird loop with its gauge-band names;
  nine roster walks-in; zero page errors on six legs. Ruled out this round,
  not gaps: three FAILs of my own driver (a zero-delay key press that never
  survived one tick; a walk too short to reach the wave trigger; and the
  `warp:'marian'` fixture parking Billy past the stage camera window, where
  the camera law re-stages him from the left edge — fixture-only, the player
  path to the ropes is proven live above and by rounds 17/19); Willy's
  magazine carries its 20-tick cock and the cabinet's instant-death law
  (#8969); the held stick reads thin but the gauge band names it (#9091);
  the portrait letterbox is the fit, landscape the sanctioned phone
  orientation (#10073, #10367).

- **CLOSED by #10367 (scout round 19, 2026-12-23, slot c, played as a player) —
  on a landscape phone the pad-type chip parked on the 1UP/HI score row.** The
  legs: desktop 1280×720 on real keys (the attract cycle, the #2891 movie, the
  street fight — punches, jump, air kick, head-butt, the ROCK in hand and its
  gauge-band label, the chain popup), the drain to GAME OVER into the #10324
  HIGH SCORES ceremony (initials typed on real keys, signed, the CONTINUE ask,
  a score-carrying resume), the zero-score run that correctly skips the table,
  the pause card, the marian-free cheer into the ending card and LOOP 2; phone
  390×844 portrait on real CDP touch (tap-to-start, d-pad hold-walk, PUNCH
  trades, jump + air kick) and the 844×390 landscape leg. Zero page errors on
  every leg. The landscape leg is where the delta lived: after a portrait →
  landscape rotation the type chip (the `PAD · D-PAD` toggle) sat in the top
  chrome band — over the canvas, hiding the 1UP/HI row — for the whole
  session. The #8880 law that swears the chip off the playfield was always
  right in the pure; the LIVE measurement was stale, because on a rotation the
  game re-lays-out its canvas on its own rAF AFTER the last resize fired, so
  the chip-home law never saw the landscape canvas and kept the #7019 dock.
  The canvas box is now observed (a ResizeObserver re-measures the fit when it
  moves; the setStage guard keeps a no-op move from looping), the chip docks
  the side letterbox in its compact form as the law promises — measured at
  844×390: chip (12,129), clear of the canvas — and padtypecheck's new #10367
  pin names the observer if it is ever pulled. Ruled out this round, not
  gaps: the portrait dead band above the field is the #9218 pin (round 2
  ruled it by design); the landscape cluster overlap is the sanctioned #10073
  side-band release; the stage clock's zero-costs-a-life rule exists (#8994);
  the pause card's faint JALFERN.COM watermark ghost is the #2899 alpha-0.9
  backdrop doing its job; and a transient three-dot cue above the lead dragon
  mid-fight did not reproduce on demand across three probes — recorded here as
  a watch item, not a gap (a scout never invents work from one frame).

- **CLOSED by round 18 (2026-12-23, scout #7294, slot a) — the cabinet's
  ranking ceremony was missing entirely.** The 1987 arcade keeps a high-score
  table screen: a run that earns a place stops there, the player types their
  initials, and only then does the ~10 s CONTINUE ask open. This board had a
  single `hi` number in the HUD and a bare GAME OVER banner — no table, no
  initials, no ceremony. Shipped: a run whose score makes the table (above
  zero, and the table is short or the score beats its last row) now stops at
  HIGH SCORES before the #7364 CONTINUE window: eight rows frozen as they
  stood at the fall, the run's score blinking in at its rank, and live initials
  entry — type A–Z straight in, or cycle the slot with up/down and walk the
  cursor with left/right (the pad stays up for the beat, so phones ride the
  same laws); SPACE/ENTER or a canvas tap signs the row, and a 10 s window
  auto-signs whatever stands on it. The table persists in localStorage
  (`double-dragon:hiscores`, eight deep, sorted) and the legacy `hi` follows
  the best row, so the HUD never learns the difference. The cab's 20,000-point
  gate is adapted away on purpose: this table starts empty and lives per
  browser, and gating most runs out of the screen would erase the very thing
  the gap fix restores. The recorder's tick path (recSpec straight to GAME
  OVER) bypasses the ceremony by design — determinism first.
- **Round 17 (2026-12-23, scout #7294, slot b) — the fresh surfaces played,
  no new delta found.** Desktop 1280×720 on real keys: attract, the #2891
  movie, street → site → factory → hideout → Willy → the ropes → the ending
  card → LOOP 2 on Walnuts Street with the score carried. Phone 390×844
  portrait AND 844×390 landscape legs on the drawn pad — walk, punch, kick and
  jump actuate in both orientations (the earlier "taps don't move" readings
  were blind-coordinate probe artifacts, not the game); the landscape
  cluster-over-canvas-edge overlap is the sanctioned #10073 side-band release
  (chips translucent, the playfield centre clear), not a gap. Two-human leg on
  the keyboard AND over the LinkPads relay: pad 1 drives Billy, pad 2's A
  seats Jimmy HUMAN and drives him — the #2860 drop-in law holds on the wire.
  Time-series probes re-verified the laws: the curtain law (the street resets
  to exact spawn truth 24/40 the second the movie ends — bit-identical to a
  run that never played one), the cabinet spawn order at every spawn site
  including the loop home (#10252), the duel death that spent a life (blind
  mashing hit by Williams — legitimate, #8399's continuation carries it), and
  the per-chapter table re-stock with the carrier-pays law on death (#7775).
  Zero page errors on every leg. The honest-gaps list stands fully closed.
- **CLOSED by #10252 — the brothers spawned in the cabinet's reverse order**
  (scout #7294 round 16, slot b, played as a player: desktop 1280×720 on real
  keys through attract → the #2891 movie → Walnuts Street → the factory → the
  hideout's waves → Willy → the ropes → the ending card and the loop, plus a
  phone 390×844 leg on the drawn pad). The 1987 arcade walks P1 (Billy, blue)
  left of P2 (Jimmy, red) at every spawn; this board had them swapped — Jimmy
  at x=24, Billy at x=40 — and the swap disagreed with the board's own
  pit-remount law (Billy left of Jimmy there) and with the seat ink's own
  comment ("2P sits right of 1UP"). The cabinet's order is now the law at all
  three spawn sites (makeFighter, endIntro, the stage reset), pinned by
  ddragoncheck's new #10252 check. Everything else held under the player's
  eyes: zero page errors across the whole run, the movie's grab and the rescue
  chain, the BOSS gauge, the ending card and the continuation loop, weapons
  and barrels, and the phone pad (walk/punch/jump on the drawn layout).
- **CLOSED by #10154 — the brothers wore the cabinet's colors backwards**
  (scout #7294 round 13, slot d, played as a player: desktop 1280×720 on real
  keys, phone 390×844 on touch, plus a sim-truth full-run observer). The 1987
  arcade gives Billy (P1) the blue headband and Jimmy (P2) the red; this board
  had them swapped — Billy red, Jimmy blue — and every seat ink was built on
  the swap (1UP/2P banks, strength gauges, READY/2P tags, the lives flash, the
  join shout, and the attract card that read "BLUE DRAGON: JIMMY LEE"). The
  flip is now the cabinet's law: Billy blue P1, Jimmy red P2, seat inks follow
  the band, the attract cycles both brothers. Everything else held under the
  player's eyes: the honest-percept brain plays the whole commission
  (S1–S4, all 14 enemy kinds, rescue → ending → loop, no stalls on seeds
  1–3), street combat reads on real keys (spinkick, headbutt, the grip
  chain), all ten arenas and closers warp clean, whip/stick pick up, 2P
  drop-in seats Jimmy, the phone leg plays with zero page errors. Terminology
  note: from this round the second seat is the **red** seat — earlier entries
  above that say "blue seat" mean Jimmy's seat under the old palette.
- **Round 2 (2026-12-22, QA lane gpu3090) — played the issue's five
  checkpoints, no new delta found.** Desktop 1280×720 on real keys: the
  attract demo ran 9 s clean (score climbs on its own, both dragons walk the
  street, the stage card reads WALNUTS STREET / PRESS ANY KEY); the contact
  loop reads (punch pose, the score popup on the HUD's centre row per the
  cabinet's own placement — not a miss-anchored float, knockdown, the 2P
  red-headband seat tag); two enemy looks read distinct side by side (red-cap
  white-tank thug vs green shirt); a 7 s right-walk warp into S2 established
  the chapter's identity on glass — the 2-1 stage pill over the night
  construction site, scaffolding, cones, the hanging chain, the moon. Phone
  390×844 portrait: the field pins to the pad band's top edge (#9218 — the
  dead band dies) and the rotate card is the shared shell hint (#1147), both
  by design, not gaps. Not re-verified live this round, still pinned by
  `ddragoncheck`: the opening movie's browser legs (#2891/#2897), the
  rope-phase partner read, the phone-mix source-law dB check. The honest-
  gaps list below stands fully closed.
- **CLOSED by #10070 — the timeout release leaked the holder: a frozen grip
  soft-locked the wave** (scout #7294 round 12, slot b, played as a player:
  the sim's grab-diag probes over 40 seeds): surviving the grab-timeout knee
  without losing the life (the common early case — full hp, the knee costs
  `seatGrab` 2) released Billy but left the grabbing Amon in `'grab'`
  forever: that state has no exit of its own (his AI reads `'walk'`, his
  commitment never lapses, and the drag law parked him *behind* the masher's
  face where a forward-only punch could never reach him). The wave never
  cleared; the game became unwinnable while the beat kept landing.
  **STRUCK — shipped this session**: the timeout's sentence now ends the grip
  the way the mash path's does — the thug who survived the knee reels off
  (`stagger`, knockback, 80-tick cooldown) and is fightable again. The check
  pins the law: survive the knee, no enemy may stay in `'grab'`.
- **CLOSED by #9355 — the grip had two roads where the arcade had three: the
  suplex was absent** (scout #7294 round 6, slot a, played as a player: the
  attract demo, the kidnapping movie on real keys, an organic desktop run on
  the street, both phone legs): #7775's gap 4 named the arcade's signature
  throw — A inside the hair-grab — and nothing had ever shipped it. A player
  who knew the original could lean, grab and knee, but the hold's third road
  did not exist: the grip spent only on the knee and the shoulder. **STRUCK —
  shipped this session (#9355, branch `forge/dd-scout-6`)**: A inside the grip
  commits the lift — six beats up, eight hung, and the slam on the hang's end
  leaves the man FLUNG BEHIND the dragon (`-p.face`, the shoulder's own mirror)
  at `flight / mass` (#2935's weight law rides the arm — the giant flies
  short), five points on the slab (Williams and Linda die on it; Amon takes
  the five and flies at one), the crossing law biting every standing man the
  flight crosses once each, and the own-hand KO posing over the body. The
  man's render clock (`e.suplex`) is juice by law — the art's lift/arch/slam
  poses ride it, the hash never hears it and carries an explicit suplex bit
  instead; there is no jump out of the lift, the grip's safety net drops the
  man on any interruption (total damage, total exposure), the thug's grab
  never takes a suplexing seat, and the CPU brain works the knee sequence it
  landed — deliberate, so the winnable proof stays whole; a human seat owns
  the throw. Pinned by ddragoncheck's #9355 section (20 node gates: the
  trigger and its lock, the clock's beat-for-beat ride, the no-jump law, the
  slam's release and voice, the behind-law, the mass law, the KO thread, the
  drop law, the thug's hands, the hash bit and the paint of all four beats).
  Prove-red: `suplex-blind` kills the trigger and the harm names the shut road.

- **CLOSED by #9291 — a straight press leaned on the wood instead of walking
  round it** (scout #7294 round 5, slot d, played as a player: attract, the
  kidnapping movie, an organic desktop run on real keys, both phone legs): the
  street's three squat barrels are solid to a grounded body and the goons' law
  walked them AROUND — `moveEntity`'s k-slip slides a refused step to the
  nearest open lane, "real thugs walk AROUND the barrels, they do not lean on
  them." The fighters wore no slip of their own: a held forward into a barrel
  froze the seat on the spot (the walk denies the x-step and stops), while the
  wave gate waits on `leadX` and the stage clock runs — a player who does not
  know to steer depth or hop bleeds a life every 99 s on an empty street
  (measured headless: seed 1 frozen at x=419 against the 560 trigger, clock
  deaths at ticks 5944 and 11884 with foes empty; the browser run's wave-3
  window was the same freeze with the clock at 10). **STRUCK — shipped this
  session (#9291, branch `forge/dd-scout-5`)**: a refused horizontal step with
  no depth wanted takes the same slip the goons wear — down lane first, then
  up, the enemy law's own order, inside the band; depth input is never
  slipped, so the dodge axis stays the player's. Pinned by ddragoncheck's
  #9291 trio: the held forward slips to an open lane and passes the wood, the
  slip stays inside the street band, and a held forward reaches the third
  wave's trigger end to end — plus the wood's own denial re-pinned lane-held
  (boots still stop while the lane is held: props are solid, not paint).
  Prove-red: lift the slip and the trio reddens on the lean.
- **CLOSED by #9299 — the run had no ending: the rescue banner was the whole
  curtain** (scout #7294 round 5, slot d): after the ropes part and the cheer
  pays, the run closed on a 2.5 s banner — `MARIAN SAVED! / THANKS, BILLY! /
  BONUS 1000` — and the same Walnuts Street reopened with no loop tell:
  `gs.cleared` and `gs.loop` were sim truth the screen never showed. The
  arcade closed the run with an ending sequence — the rescue, then the message
  the two players remember (the brothers turn on each other for Marian, the
  winner takes her), then a closing card — before it looped. A player who
  finished the run got no conclusion at all, and the loop's speed-up (#8399)
  arrived unannounced. **STRUCK — shipped this session (#9299, branch
  `forge/dd-ending`)**: the rescue's clear banner now gives way to a card run
  in its own place — `startEnding` opens `gs.ending` while mode stays `clear`
  (the field stays frozen, and the hash never hears the card: draw-only
  flow, pinned), the pages come from `endingPages` — the twist card is the two
  HUMAN seats' (`gs.jimmy.human`, the drop-in law's own flag; a CPU Jimmy or
  a solo run reads the closing card alone; #11139 item 2 extended the human
  seats' run to `twist,duel,closing` — the duel page is a drawn scene,
  `drawDuelScene`, the brothers squabbling over the freed Marian on a longer
  beat of their own, `ENDING.duel` = 240, still draw-only and hash-silent) —
  a hand skips the whole run after
  the 30-tick grace beat (the movie's law, #2891; `skipEnding` is the door,
  and the shell's canvas tap lands the same skip), and the last card yields
  to `loopRun` exactly where the banner used to. The loop tell rides the
  stage pill's own sub-line: once `gs.loop` counts a lap, `LOOP <n+1>` paints
  gold at row 27 inside the pill zone (the tag's wall is x=141, #8994) —
  clear of the tag's rows, the score popup's centre column and the boss bar
  by geometry. Pinned by ddragoncheck's #9299 section (16 node gates + 9
  browser legs — solo and two-human on the keys, the phone tap on the trusted
  touch path): the card opens where the banner used to loop, the cheer banner
  still owns its beat first, solo reads the closing card alone, the twist
  holds its beat and the closing card follows, the grace beat holds then a
  punch skips whole, the hash is silent about the card, and the tell is
  silence before a lap and gold inside the wall after. Prove-red: lift
  `startEnding` back to the `loopRun` fall-through and the card gates redden
  (`ending=null mode=play cleared=true` — the old silent reopen).
- **CLOSED by #9153 — the co-op seat tag sat beside the wrong life bank**
  (scout #7294 round 3, slot d, played as a player: the attract demo, an
  organic desktop run on real keys, both phone legs): the HUD's only seat
  label — the blue `2P` tag — printed at (202, 6), the gap between the HI
  score and the head banks, which put it immediately LEFT of the RED 1UP bank
  at (214, 8) while the blue 2P bank rode 40 px right at (254, 8) unlabelled.
  A glance at the top row read `2P ■■■` as the second seat's lives; the
  headband/gauge colour law was the only disambiguator, and the tag
  contradicted it. **STRUCK — shipped this session (#9153, branch
  `forge/dd-scout`)**: the tag rides (254, 19) — row two's free slot, directly
  under the blue bank it labels, the seat's own pitch column — and the wake
  READY blink rides (254, 14) above it, the out-seat READY keeping the same
  slot behind the exclusive state; row one keeps its clearance laws (#4837's
  HI gap, #2899's corner cap) with the tag gone from the row entirely. Pinned
  by ddragoncheck: the tag ink paints under the blue bank's column on row two,
  the old corner cell stays clear, the relief/wind blink paints the tag white
  in its new cell, and `tag-home-blind` puts the old (202, 6) stamp back and
  names the harm.
- **CLOSED by #8969 — the life gauge the cabinet wore is absent: one hit cost
  a life where the arcade gave five** (scout #7294, slot d): the Taito
  operating manual puts the strength graph at the bottom of the screen and the
  cabinet's meter held five units of health per dragon — a thug's punch took a
  slice, and only an empty meter cost a life (two to start, an extra at
  30,000). Ours had replaced the meter with instant death — "one hit from an
  enemy costs a life — arcade lethal" — so one graze ended a run the cabinet
  would let you walk out of five times over. A player who knows the original
  feels it in the first wave: the street is survivable there; here it was not.
  The instant-death attacks only carry meaning on top of a meter (Willy's
  magazine, a dynamite stick in the face) — with lethal-on-one-hit they were
  the only hits that existed. **STRUCK — shipped this session (#8969, branch
  `forge/dd-scout-1219`)**: `p.hp` rides the seat and `stateHash`; `hitSeat`
  is the door every blow takes — melee one unit, thrown steel and a grab's
  beating two, an empty meter costs the life and refills with it (the
  respawn, the second wind, the continue and the loop all refill it through
  `clearField`); Willy's magazine still skips the meter and takes the bank
  outright, the cabinet's own instant death. `drawHud` wears the strength
  graph at the bottom of the screen in each seat's headband ink — dark cells
  for what the meter lost — so the arcade's read returns to the screen it
  always lived on. Pinned by ddragoncheck: the meter law on both seats (a
  melee slice leaves the bank alone; the fifth hit costs the life and
  refills), steel at two units, the magazine at full meter, the refills, the
  hash bit, the graph's pixels, and `gauge-blind` puts the lethal rule back
  and names the harm.
- **CLOSED by #8994 — the cabinet's stage clock was absent**: every mission ran
  on a time limit and the clock reaching zero cost a life (the gameplay law
  every source repeats; the manual's screen map carries the counter). It
  ships: `gs.timeLeft` counts down from 99 seconds on the play path alone (the
  intro gate, STAGE CLEAR and the game over all pause it, as the cabinet's
  did), and zero costs every standing seat a life — `timeUp` rides the death
  law itself (the knockdown, the remount at the spawn point, the i-frames, the
  refilled gauge; an empty bank still ends in seat_down/gameover) and
  deliberately does NOT clear the field: the street stays as it was, only the
  clock resets for the next try. `clearField` re-arms the counter, so fresh
  stages, the continue and the loop all open on a full 99. Seats already
  paying for a fall (dying/down — `hitSeat`'s own guard) pay no second time.
  The HUD wears the counter on row two and goes red and blinking under ten
  seconds; the clock is sim truth and rides `stateHash`. The measured
  autopilot clears every stage inside 78s, so the limit never taxes honest
  play. Pinned by ddragoncheck: the tick rides play alone, zero costs a life
  per standing seat and re-arms the clock, the last life still ends the run,
  the field survives the toll, and a fresh stage opens on a full 99.
- **CLOSED by #8994 — the points buy the life back**: 30,000 points bought an
  extra life and every 60,000 after (manual and StrategyWiki agree). It ships:
  the board carries a `nextExtra` tracker — first rung 30,000, then every
  60,000 — and every score path checks it (a take with its chain multiplier,
  the pickup's 100, the stage clear's 500, the rescue's 1000), so a payout
  across two rungs buys both lives; the while loop means no chain can skip a
  rung. Our board is a shared co-op score, so the award lands on every seat
  still in the run — a spent seat is out and the second wind / continue refill
  its bank anyway. The ladder rings its own voice (`life` sfx, a rising chirp
  above the pickup chime) and the rung rides `stateHash` — the award is sim
  truth, and the DEV strip reads the next 1UP threshold. Pinned by
  ddragoncheck: the first rung, the crossing take buying the life and the
  voice, the rung paying once, the two-rung catch-up, the hash bit, and the
  out seat's spent bank staying spent.
- **CLOSED by #8994 — the dragons are no longer immune to their own powder**:
  the cabinet's dynamite blast took health from anyone caught in it, the
  thrower included. It ships: the blast rides the same radius law for seats as
  for men (34×16, the depth law holding), pays the same `CFG.dynamite.dmg`,
  and every seat inside goes through `hitSeat`'s own meter law — the i-frame
  and down/dying gates stay the gate, a slice is a slice, and an empty meter
  (or the blast's full 6 against a full 5) costs the bank exactly as any other
  empty gauge does. The thrower is not exempt: heaving powder at your own feet
  is costly there and costly here now — the missing rule is back, not a mercy.
  Pinned by ddragoncheck: the slice (meter primed above the dmg — hp down, no
  life lost), the men still falling with them, the life toll on a full meter,
  the down/flickering gates, and the radius the seat can stand outside of.
- **CLOSED by #9084 — a gauge hit buys no breathing room** (scout #7294 round 2,
  slot a, played the shipped #8969 cabinet on real keys): `hitSeat` spent a unit
  and returned — no knockdown, no mercy ticks, the seat was still standing and
  hittable on the next frame. A head-on probe with two goons attacking in
  adjacent lanes took two units in consecutive ticks with `inv` never leaving
  zero; the real-key legs reproduced it standing in a wave-1 brawl (the gauge
  sat at two of five with the sheet boxed and nothing to answer with). The
  cabinet's five-unit meter only reads as five chances if blows land one at a
  time with a beat to recover between them — here a surround ate the meter
  faster than the player can react.
  **STRUCK — shipped this session (#9084, branch `forge/dd-breathing-room`)**:
  a surviving blow now buys the breath — `hitSeat` sets `p.inv` to
  `CFG.hitIFrames` (36 ticks) when the seat lives through the slice, the
  respawn flicker's own language (#2874), a shorter sentence. The pair's
  second swing flies past while the flicker holds, the beat ends, and the
  fight resumes: one unit per breath, the cabinet's cadence. The kill path is
  untouched — an empty meter still costs the life with its own 100-tick
  mercy. Pinned by ddragoncheck's #9084 trio: the flicker on the landing
  tick, the refused swing inside the window, and the blow that lands again
  once the flicker ends (mercy-blind puts the chain back and the pin names
  it).
- **CLOSED by #9091 — the pickup label lands on the 1UP tag** (same round,
  caught on a screenshot leg): `drawHud` stamped the carried weapon's name at
  (78, 11), two rows under "1UP" at (78, 6) — but the glyphs run seven rows,
  so the letters interleaved: picking up a rock painted "ROCK" through the red
  "1UP" and both became unreadable (reproduced in Node against main: 16
  rock-ink pixels landing on 1UP ink coordinates; DYNAMITE reached x 124,
  through the score column). **The hand rides with the heart:** the name now
  rides the gauge band's own 10px pitch column — `(66, H - 8)`, right of the
  strength graph, the Taito manual's vitals band (#8969) — drawn after the
  band so the strip never dims it. No seven-row glyph fits between the score
  row's bleed (row 12) and the tick row (row 19), so the label left the top
  area entirely. The #9091 trio in `ddragoncheck` pins it: every kind's ink
  inside the band's column and never above, no foreign ink in the column, the
  strip painted before the name. Prove-red: the old (78, 11) stamp reddens
  the first law. The scout rotation this round filed with stays open on #9091.
- **CLOSED by #8862 — the touch strip taught a stick the glass never draws**
  (scout #7294, slot e phone legs): the first-timer strip on a touch device read
  `STICK WALKS  JUMP  KICK  PUNCH` while the pad on the glass was the D-PAD
  cross — the chip beside it read `PAD · D-PAD`, and the game's declaration
  offers D-PAD and FULL PAD, both of which walk on the d-pad; the only pad type
  where a stick IS the walk surface ('stick') is not offered here at all. A
  newcomer's thumb went hunting a stick that never appears on the glass.
  **STRUCK — shipped this session (#8862, branch `forge/dd-scout3`)**: the
  strip names the surface that is drawn (`D-PAD WALKS  JUMP  KICK  PUNCH`), and
  `ddragoncheck` pins the law twice — the declaration may only offer types that
  draw a d-pad as the walk surface (read straight off `src/config/games.js`, so
  a future 'stick' entry reddens the pin), and the strip's verb must name that
  surface; `tip-blind` puts the old wording back and the pin names the harm.
- **CLOSED by #8893 — the landscape phone parks the pad-type chip on the HUD's
  score row no more** (scout #7294, slot e phone legs): on a landscape viewport
  the canvas fills the full height, and the #7019 dock law homed the
  type-switch chip (always present while the game offers more than one pad
  type) in the top-centre chrome band — which on a full-height canvas is
  where the game draws its 1UP / HI score row. The scout's landscape shot
  showed the `PAD · D-PAD` pill sitting over `1UP 000… HI …` for the whole
  landscape session: a control hiding information. The fix landed in the
  shared chrome exactly as predicted: `padFit.chipHome` now picks the docked
  home from the measured stage — the top band is chrome only where the canvas
  is letterboxed, and a full-height canvas side-docks the chip (compact
  label, inset-aware) in the roomier side letterbox, between the corner pills
  and the bar; where no chrome side home exists the #7019 dock stands, never
  worse. `padtypecheck` pins the law on the measured DD geometry and the
  landscape shot shows the score row clear (the portrait phone was clean
  all along: the chip rides the letterbox under the canvas).
- **CLOSED by #7745 — the hideout ended on the lieutenant; the arcade ended on the
  leader's machine gun** (scout #7294, 2026-12-15): the cabinet's run ended in the
  gang's main hall "where Willy awaits" — Willy Mackey, the Black Warriors' leader,
  with a machine gun: bursts of bullets down the lane that the depth axis dodges,
  and a gun-butt for anyone who crowds him. Ours closed the yard with the Williams
  knife duel and the ropes, so the ending battle was a stab-fight and the run had
  never once had a bullet-dodge beat. **STRUCK — shipped this session (#7745)**:
  WILLY, THE MACHINE GUN is the hideout's fourth wave — announced and held pose
  like every closer (#7354's law), his magazine walks the lane in three readable
  rounds after a cocked aim (faster than any thrown steel, lethal on the line,
  walking past ten deep; a casing is never pickable steel), the gun-butt carries
  the weapon's length at close quarters, his sixteen points count on the BOSS row,
  and the ropes wait for his fall exactly as the duel's fall used to. Original
  look per docs/ART.md — dark coat, red band, never the cabinet's sprites.
- **CLOSED by #7755 — the stage pill reads 1-1 in the hideout**: `art.js` mapped
  the HUD stage tag for stages 2 and 3 only; the yard — the run's last place —
  reported the first stage, on the play HUD and on the rescue card alike. A player
  who reached the hideout was told they were back on Walnuts Street.
  **STRUCK — shipped this session (#7755)**: the tag is one table (STAGE_TAG /
  stageTag) — the hideout wears its own gold `4-1` pill, every chapter a distinct
  color, an unknown stage falls back to the street rather than an empty pill —
  and ddragoncheck pins all four chapters twice: the table (tags, colors,
  fallback) and the pixels (drawHud rendered per stage, the pill zone decoded
  back against FONT glyph for glyph). `pill-blind` puts the fourth chapter back
  on the first chapter's tag and the pin names it.
- **CLOSED by #7775 — the Abobo twins never walked**: Zack and Jack, the last of the
  scout's named six. **STRUCK — shipped across #7775**: Linda (the whip
  woman — her leather is hers from spawn day), Roper (the heavy-thrower —
  drums, rocks and crates hauled overhead and heaved down the lane), Mibobo
  (the fast green Abobo — the family's charge and grab), ZACK & JACK (the
  Abobo twins — the pair that walks one wave with the volley and the fury,
  the pincer entrance, the family's charge and grab verbatim) and JEFF, THE
  RIVAL (the copy-cat — he answers the dragons' bare strikes with their own
  moves after a human reaction; one copy per strike, the buffer spent on
  the answer) join the board; the hideout's mid-waves answer with the
  roster's named hands instead of generic Williams pairs, and Walnuts
  Street stays the learning stage. The scout's "breaks your grabs" has no
  referent yet — our grapple game is absent (the gap below); Jeff fights
  CLEAN (the grab law never touches him), and the break-free answer rides
  the grapple family's own session.
- **CLOSED by #7775 gap 3 — the weapon table is seven deep, as the arcade had
  it**: knife, dynamite, bat, whip, carton, drum, rock — heavy objects picked
  up and thrown (barrels and rocks roll, crates bounce), and a barrel kicked
  instead of punched runs over anyone in its path. **STRUCK — shipped in
  #7775 gap 3's first pass**: the yard's heavies enter the fight. The hoist
  (PUNCH near wood, quiet lane, empty hands) lifts a prop overhead on an
  8-tick read; the heave throws it — ROLL kinds (barrel, drum, girder, press)
  slide the lane flat and fast, single-hit, and the CRATE arcs and hops, spent
  at its third ground contact; the kick-hurl shoves it from the feet — rolls
  run over anyone in their path (2 a man, once each), crates low-bounce. Prop
  contact splinters the wood and spends the heavy (the solidity law holds in
  the air); spent heavy is nobody's pickup (#7745's casing law); a life spent
  or a grip taken while carrying drops the load at the feet; the carry rides
  stateHash. The punch still splinters and spills steel, and a man in the lane
  always owns the press — the hoist is the quiet street's verb. **STRUCK —
  shipped this session (#7775 gap 3, the table)**: the four stand in the world
  as their own pickups — one per chapter, themed to its place (the street's
  rubble, the site's powder, the floor's shipping carton, the gang's own bat
  in the yard). Static placement is deliberate: the drop's rng flow is pinned
  law, and the table does not ride it — a pickup is a pickup. The **BAT** is
  the melee answer: PUNCH swings a wide arc (reach 26, bite 4, knockdown — the
  beat-em-up's own law, the stick's heavier cousin), and the swing splinters
  wood like any swing. The **DYNAMITE** is thrown on the knife's delivery beat
  and walks the lane on a 90-tick fuse — contact with man or wood, the stage
  edge, or the fuse's end: it blows, and the blast owns its radius (34×16 —
  men AND seats: the dragons know where their own powder lands, #8994 gap 3;
  the thrower included, on `hitSeat`'s own meter law). The **ROCK** rolls
  flat and fast (the roll law, single-hit, spent at its first man — "barrels
  and rocks roll"). The **CARTON** arcs and hops (the bounce law, two hops
  where a crate takes three, bite 2 — "crates bounce", the crate's light
  cousin). The laws hold: one in hand; spent table items are nobody's pickup
  (#7745's casing law, extended — powder is not steel, a spent rock is not
  steel); KICK stays a kick; the hoist keeps its empty-hand law; and the table
  in hand rides stateHash (a dynamite and a knife at the same pixel differ in
  what comes next — the carry law, table edition). The attract brain learned
  the table the same session: it throws the heavies down the lane at 20–130px
  (the spent heavy frees the hand for the street's steel), swings the bat on
  the window law's cadence, and — the winnability trace's second lesson —
  `nearestEnemy` no longer fixates on a downed man: the brain that kicked a
  corpse kick-deep while a williams cast 140px off is the trade a real player
  never makes.
- **CLOSED by #8288 + #8314 — the dragons' signature close play**: the arcade's
  grab (hair-grab a leaning enemy, knee him three times, throw him over the
  shoulder), the uppercut that finishes a punch chain, and the elbow (jump +
  punch, strikes behind) are in. **STRUCK — shipped this session (#8288, branch
  `forge/dd-closeplay`)**: the hair-grab is a WALK-IN — the arcade never gave it
  a button, so neither do we: a grounded, bare-handed dragon who walks a
  staggered (leaning) man into his hands inside the contact window gets the
  grip. From there PUNCH is the knee (three of them — each rocks the man in the
  hold), the fourth punch — or a KICK at any time — is the shoulder: the man
  leaves the hands at his own weight's speed (the giant flies short) and every
  standing man the flight crosses takes ONE knockdown blow each — the thrown
  body is a weapon. Hold the grip 90 ticks and the man slips free into a reeling
  stagger; the re-grab is earned. The uppercut is the punch chain's finisher
  (three landed bare punches — the next press is the rising strike that knocks
  him down); the elbow is jump + PUNCH, the close sweep that strikes BEHIND.
  The tail the #8288 checkpoint left open — the head-butt (the gap that named
  no input for it) and the spinning jump kick as an INPUT — is **STRUCK —
  shipped (#8314, branch `forge/dd-closeplay-tail`)**: the spinning jump kick
  is a press — KICK in the air commits the spin, the heel's radial law in the
  air (front AND back each take a bite, knockdown, the landing flips the
  face), and the back-heel's guarantee stands by construction (the heel is
  grounded-only, the spin is air-only). The head-butt is the double-tap: two
  presses of one direction inside 13 ticks, the crown's forward window,
  knockdown; the grip outranks it. The close play is whole.
- **CLOSED by #8324 — no music under the fight**: the cabinet plays its theme
  and shifts the music when a boss walks in; ours was synthesized effects only
  (AudioController tones), so every brawl, duel and the ending run in silence.
  **STRUCK — shipped (#8324, branch `forge/dd-music`)**: three ORIGINAL beds
  now ride under the fight — "WALNUTS STREET" for the plain brawl, "THE
  CLOSER" the frame a named man walks in (his fall holds it until the field is
  clean), and "THE RESCUE" for the ending run. The pure `bedFor(gs)` law names
  the bed from the live state every tick; the director only notices the change,
  the clear jingle owns the clear beat, pause ducks the bus, and the bed never
  enters `gs` (the hash stays byte-stable). The opening movie stays silent —
  the theme drops when the street opens. Pinned by ddragoncheck: the table,
  the originals promise, every branch of the law, the closer set against the
  wave tables' own, and a browser leg that reads the ENGINE playing each bed
  off the live cabinet.

- **CLOSED by #7354 — the street closed without the arcade's boss** (scout #7294,
  2026-12-14):
  the cabinet ended EVERY stage with a named man walking in alone; Walnuts Street
  ended with a crowd wave and a banner — no boss walks in, no held pose, no boss to
  answer. **STRUCK — shipped this session (#7354)**: wave four is the champion
  (KANE, THE CHAMPION): solo, announced on the banner with the held pose, stick in
  hand, twelve points; the depth law still decides his lane.
- **CLOSED by #7526 — two places loop where the arcade walked four** (scout #7294): street →
  hideout → loop, forever. The cabinet's run was street, construction site, factory
  and hideout to a rescue ending. A third set — the construction site — is the next
  lane's routed work; it is the biggest player-visible difference left on the shelf.
  **STRUCK — built this session (#7365 item 1, branch `qa/dd-construction`,
  draft PR pending the winnable-law fix — see the PR body)**: the road now runs Walnuts
  Street → the building site → the hideout, to the rescue ending. The site is its
  own stage: a concrete skeleton under floodlight-cool light with a swaying tower
  crane, girders and oil drums where the crates were, a night-shift crew in four
  waves (two or three a wave — the crowd law holds), and its own named closer —
  MACK, THE FOREMAN, walks in alone, announced, bare-handed (#7354's law now holds
  on every stage). The hideout keeps the duel and Marian; the loop home is
  unchanged. The factory floor is the one place still short of the arcade's four.
  **CLOSED by #7526 — shipped this session**: the run walks all four places —
  street → building site → FACTORY FLOOR → hideout, to the rescue ending. The
  floor is its own stage: press silhouettes and an overhead conveyor that still
  runs the night shift, a molten channel breathing under its grating at the
  wall's foot (the floor's key light is warm and low — original per
  docs/ART.md, never the arcade's), its own solid presses and oil drum where the
  crates were, the night shift in four waves (two or three a wave — the crowd
  law holds; the giant's aisle carries bare fists, not knives — the knives are
  the hideout's rotation), and its own named closer: VANCE, THE MACHINIST walks
  in alone, announced, bare-handed, eleven points sitting between the site's ten
  and the street's twelve (#7354's law holds on every stage). The hideout keeps
  the duel and Marian; the loop home is unchanged.
- **CLOSED by #7365 item 2 — the hideout reads near-black above the waist line** (scout #7294): the
  yard's corrugated wall, pipes and valve wheels only surface under the two chain
  lamps; a caster cocks his blade out of the dark and is unreadable until he is
  already on you. The cast law is right; the ambient floor under it is too low.
  **STRUCK — shipped this session (#7365 item 2)**: the ambient floor itself is
  raised — the wall gradient, corrugation ribs/joins/rivets, the pipe run with
  its valve wheels, the transom frames and the lamp chains/shades all lift
  together, while the two sodium pools stay the only key light (the cast law
  was right and is untouched). The yard's hardware reads above the waist now,
  out of the dark.
- **CLOSED by #7365 item 4 — the first-timer strip wore keyboard keys on a
  phone**: `ARROWS WALK Z PUNCH X KICK SPACE JUMP` rode the street under a thumb
  that sits on JUMP / KICK / PUNCH. `sim.js` now exports `TIP_TOUCH`
  (`STICK WALKS  JUMP  KICK  PUNCH` — the pad's own verbs); `makeGame` takes a
  `tip` option and the component picks by the repo's touch idiom. The keyboard
  strip (`TIP`) is unchanged — ddragoncheck still pins its words.
- **CLOSED by #7354 — the boss tell**: the lieutenant's ten hit-points were
  invisible — the fight's length was a guess. The HUD's third row now counts any
  living boss (lieutenant or champion) from his own HP, clear of the score popup
  (row two) and the life flash (left flank).

- **DISCLAIMER** — the arcade had no CPU partner to imitate: Jimmy's
  personality is designed, not restored (#2851: the guardian law, the
  release law, a 13-beat technician's cadence over #2833's manners, #2857's
  read: glint, relief, flair). Seat-specific throws are below.
- **CLOSED by #2857** — the partner-personality read: the guardian sprint
  shows its coming (seat-tinted glint trail), grip breaks flash and pay a
  relief pose, the blue jab has its own bite and a wider wobble, and every
  own-hand KO gets its 20-tick strut — all juice, all hash-pure, with the
  ropes-phase guardian proven end-to-end on real keystrokes.
- **CLOSED by #2860** — two humans at one keyboard: P2 now also takes a
  friend's own controller — a second gamepad or a linked phone (A jump · B
  kick · square/triangle/LB punch), any input seats them drop-in. Two pairs
  of hands, zero shared keys. (The pure keyboard seat remains WASD+F/G/V.)
- **CLOSED by #2877** — the yard now breathes: pools ride the swaying lamps,
  every grounded shadow leans anti-phase with its lamp (#2825's deferred art
  pass), the concrete carries seeded swarf by the seeps, and one drum leaks
  on a 72-tick beat.
- **CLOSED by #2882** — the board pays flurries now: consecutive takes
  multiply the payout ×2/×3/×4, capped at ×4, and a hit or a ~3 s lapse cools
  the chain back to ×1 (see the chain law above).
- **CLOSED by #2891** — the arcade's opening: the kidnapping of Marian now
  plays between "press any key" and wave 1 — scripted cast, the lift, two KOs
  of the dragons' own, MARIAN TAKEN!, any-key skip, and a curtain law that
  leaves the run bit-identical to a no-movie start (hash-pinned, 17 pins +
  4 mutants + 8 browser legs).
- **CLOSED by #2897** — the opening movie's phone pass: the caption rides a
  white flash and a back-row hold, the street empties with a straggler, the
  KO sprawl mirrors its extents for real (the face===-1 fragment fix) and
  settles in 8 ticks, HELP! gets its outline + jitter, and Marian's panicked
  stride gets an airborne frame with streaming hair.
- **CLOSED by #2935** — knockback is weight-true now: every landed blow imparts
  velocity by its own weight and the man's mass (jab rocks ~5px, a kick drives
  ~7, the flying knee ~9; Abobo takes a third of the shove), knockdowns skid
  short and sharp on asphalt friction, dying men travel, the struggle shoves
  the grabber off the seat — and the screen keeps its wall (see the weight
  ladder below).
- **CLOSED by #2889** — the guardian-read QA round: the rescue glint is a
  chevron trail that survives dock zoom, the freed blue seat's relief blinks
  his own HUD tag, the KO strut takes its step back, knockdowns land with an
  easing squash beat, and the jab's phone-mix clash with the pickup chime is
  gone (triangle timbre, F#4 kept).
- **CLOSED by #2942** — the on-device read pass over those five tells, put
  through numbers instead of impressions: the strut's step-back now rides the
  flourish CLOCK, not the pose (a swing that clips the strut used to snap the
  whole 5 px home against the planted shadow in one frame — measured, fixed,
  and `strut-pop` names it red; exits are ≤1 px and the clamp keeps the body
  on canvas at the screen ends); two lit chevrons keep a 9-px daylight gap and
  stay two clusters at 0.5× phone binning; the relief blink measures 5-lit-of-9
  (~150 ms) — one flash-event, not a strobe fault; the KO squash beat is
  exactly 8 painted frames (≈133 ms, inside the 100–200 ms classic window and
  ≥ the #2897 paint floor — the 6-tick fallback is ruled out); and the jab
  mix is now *heard* through an offline render of the shipped DSP: the 882 Hz
  third sits ≥12 dB under the F#4 fundamental and ≥4 dB under where the old
  square left it at the chime's middle note.
- **CLOSED by #2946** — the carrier rotation: the later waves answer with the
  whip and the stick-and-steel (see the #2944 section above — windups, reaches,
  telegraphs, payouts and the escalation order all pinned); the thrown knife
  remains the goon's only cast, as in the original.
- **CLOSED by #2948** — the duel's re-arm is the arcade's walk-to-the-body now:
  steel runs, the cast spends the blade (lieutenant included), the thrower
  fetches it off the asphalt behind a short cock, whoever reaches first owns it
  (denial is tactics), denied steel means no aim, and the fetch history rides
  the hash. `retrieval-dead` names the collapse.
- **CLOSED by #7188 item 4** — the dragons' throws read by seat now: the
  cock lifts the blade over the crown (`throwwind`), then the red dragon
  overhands it heavy — deep pitch, wide lunge — while the blue technician
  flicks it flat off a turned wrist with a white spark at the release
  (#2857's flick language). Pure geometry over the sim's own throw clock
  (`throwBeat`), pinned beat-for-beat in `ddragoncheck`; the hash never
  moves. The contract's punch also finally answers: the one-pad's field is
  `boost`, and the expose spec was reading a `punch` that never existed —
  `__game.step({ boost: true })` throws, and an array step feeds the blue
  seat its own pad.
- **CLOSED by #7364 (scout)** — the cabinet's second chance: the drained
  bank used to fall straight to GAME OVER, but the arcade always asked first —
  a CONTINUE countdown (9→0, ten seconds) over the frozen street, any key or
  tap spending the credit to re-open the stage you fell on with the bank full
  and the score carried; only an unspent count runs out into GAME OVER. The
  window is shell-level (the sim's game-over law and the contract's `done`
  are untouched), `continueRun` re-opens stage and field in one sweep, and six
  pins in `ddragoncheck` name the law: drained bank meets CONTINUE, the credit
  re-opens the street, the yard re-opens where you fell, an unspent count runs
  out, and the old key-to-attract law still holds behind it.
- **CLOSED by #8399 (scout #7294 rotation, 2026-12-17) — the continuation
  never got harder**: the cabinet's loop law made each lap after the rescue
  meaner; ours replayed the first pass byte-identical — `loopRun` wrote
  `gs.cleared` and no rule in the sim ever read it, so lap four walked lap
  one's pace, lap one's waves and lap one's feet, and a player who cleared the
  run and kept playing met the same street forever: the run had no rising
  curve. **STRUCK — built this session (#8399)**: `gs.loop` counts the laps;
  `loopSpeedMul` (1 + 0.07 per lap, capped +28%) is issued onto every goon's
  feet at spawn (`e.spd`) and the walk, chase, strafe and retreat read the
  issued feet — lap 0 is exactly the table, so the first pass and every
  winnability pin stand untouched; from the second lap on the later waves
  (index >= 2) walk a body fuller, the boss wave stays ONE named man (#7354's
  law untouched) and the crowd law caps the swing, not the street; the lap
  rides `stateHash`. Pinned: the lap table, the spawned feet (lap 0 = table
  exact), the fuller wave under the boss exception, the hash bit, and a live
  second lap the autopilot opens and walks; `loop-flat` names the flat lap.

- **CLOSED by #9218 — the field never reserved the thumb band; on a phone the
  thumbs rode the street** (scout round 4, slot a, played as a player: the
  attract demo, the opening movie and a 175 s organic desktop run on real keys
  that cleared four chapters to the twins, both phone legs 390x844 + 844x390
  on the CDP touch path). Measured on the live cabinet: the wrapper centered
  the field across the WHOLE glass and never read `--vcpad-h`, so on a
  844x390 landscape the 188 px pad band sat on top of the field — the street
  band (DEEP_TOP 132..DEEP_BOT 206 = screen 230..359) lay entirely UNDER the
  d-pad and the PUNCH/KICK/JUMP discs, and the gauge band at the field's
  bottom edge (the cabinet's strength graph, the Taito manual's own placement)
  hid half behind the chips; on 390x844 portrait the field floated 286 px
  down-glass with only 73 px of dead gap between it and the thumbs. Round 3
  (#9153) ruled the portrait letterbox out as "shell dock law" — but that
  ruling predated R-Type's band law (#9139/#9183) and never measured the
  landscape overlap; the gap is not the letterbox (the width caps the canvas,
  faithfully) but the UNRESERVED band. **FIXED — the band law, R-Type's own:**
  the wrapper reserves `paddingBottom: var(--vcpad-h, 0px)` (unset on desktop,
  so its fit is byte-identical) and the fit scales against the CONTENT box —
  touch takes the fractional fit when >= 1, never below cabinet size; an
  overflow strip pins the field to the band's top (landscape: the bottom strip
  rides beside the d-pad above the face row), slack pins the field's bottom
  onto the band's edge (portrait: the gauge band rides beside the d-pad and
  the dead gap dies); a ResizeObserver re-fits when the pad's late publish
  moves the band. Pinned: a #9218 browser leg on both phone viewports — the
  wrapper reserves the published band, the street clears the pad top by more
  than the field's own overflow strip, zero page errors per leg — plus the
  desktop byte-identity pin.
