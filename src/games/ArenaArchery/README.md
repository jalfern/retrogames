# ARENA ARCHERY — engine notes

Route `/arena-archery`. The arcade's TowerFall-like: one stick per archer
(move + aim), hold to draw, release to loose a ballistic arrow — and every
arrow that misses **sticks and becomes terrain** until someone walks over
and pulls it back out. First to 3 wins; 1 = solo vs the autopilot bot,
2 = local duel (WASD+F, second touch pad).

## The look (Rule 1 page, #8509 art pass)

- **What the player should remember seeing:** a torch-lit stone duel arena at
  night where every missed arrow sticks and becomes terrain.
- **Technique:** pixel sprites and hashed masonry on an internal cell grid
  (12 px cells), scaled to fit; no 3D, no vector lines.
- **Palette and light:** night-navy zenith into a maroon horizon; stone is four
  cool blue-greys; light falls from above (moon, cap-lit ledge lips) while four
  torch sconces pool warm on the side walls; the two seats carry red and cyan.
- **The one thing that gets real care:** the stuck-arrow terrain — the flush-stick
  angle law and owner-coloured fletching, so the board remembers every miss.
- **What it must not look like:** WHIP & CANDLE (interior candlelit room
  platformer) and IRONKEEP (first-person raycaster keep) — Arena Archery is an
  enclosed exterior arena with seat-colour identity and arrow terrain, not rooms
  or corridors.
- **Ours:** archers, arenas and names are our own; TowerFall is the feel bar for
  depth, never a model sheet.

## The files

| file | contract |
|------|----------|
| `sim.js` | the whole duel: pure `step(state, in1, in2)` at 30 Hz. Zero `Math.random`, zero clocks. **The input stamp is P1-then-P2, every tick, forever** — two keyboards, one resolution order (the lode lesson). Exports also `botInput` (the autopilot), `recordMatch`/`replay` (witness ↔ hash), `stateHash`, `cloneGame` (DebugKit PROGNOSIS). |
| `levels.js` | three box arenas (walls + roof + floor are the grid border, nothing leaks). Ledge chains are one-row steps sized to the MEASURED apex — the integrator's hop rises 51 px, so a step presents ≤ 2 rows with headroom, and `archerycheck`'s CLIMBS receipts prove every chain with the real `moveBody` (a comment that says "reachable" is not proof). Spawns are constructor-checked to stand in air on stone. |
| `index.jsx` | shell only: 30 Hz fixed step, 250 ms catch-up cap, attract = `recordMatch`'s proven stream fed back through the real `step()`, `__archeryTest` DEV hook + DebugKit. |

## The two muscles (and their algebra)

**Ballistics.** A released arrow carries `(vx, vy)`; `vy += 0.14` per tick
with the *same* semi-implicit Euler the predictor runs. A 45° lob's height
at distance x is `h(x) = x − x²/r` with `r = v²/g` — the bot aims by that
closed form (plus a flat-shot variant `drop = x²·g/2v²`), and
`predictHit` forward-simulates the actual trajectory (muzzle offset,
substeps, terrain AND stuck arrows) before a shot is legal. The harness
pins flat range to `v·t`, the 45° apex to the integrator's own math, ±1
cell. A keyboard stick only gives {0°, ±45°} — straight-up is a jump, and
up-with-no-sideways aims the 45° toward the facing; a solver may also
name the aim explicitly in its input (`inp.aim`), which is legitimately
part of the recorded stream. **No zero-vector loose (#2558):** a jump press
zeroes the aim X (up-alone is the jump) and a direction-free release zeroes
the aim Y — together they once handed `looseArrow` (0,0), spawning a shaft
at the body with no velocity: a dud that stuck at the shooter's feet and
pulled itself back. TowerFall always fires, so a no-direction release now
looses toward the facing. The bots never produce (0,0) (their streams are
byte-identical — receipts prove it), so this law is pinned in the browser:
`archeryplay` DUEL fires a draw at zero aim and grades the shaft leaves
TOWARD THE FACING (x < shooter − 8), never at it.

**Stuck = terrain.** An arrow that hits stone sticks — in the AIR cell
beside what it hit (a floor hit sticks one above the floor so a walking
archer shares the cell and can PULL it; a wall keeps its arrows until the
TTL recycles them — you cannot pull a shaft out of the middle of a wall).
While stuck it KNOCKS OUT any flying arrow that crosses its cell: the
newcomer replaces it and the spent rival is counted `lost` on the ledger.
Stepping on a stuck arrow with room in the quiver pulls it back —
*leave it as cover or take the ammo is the game's one decision*.

**Flush sticks (#2565).** A stuck shaft lies against the surface that holds
it, TowerFall-style: the surface is read from the stuck cell + arrival
velocity (a solid cell below the air cell = floor → near-vertical ±15°;
penetration past the cell faces, whichever the tip crossed last, decides for
solid cells: side → near-horizontal, top/bottom → vertical, tip sign follows
the travel direction). A shaft lodged in an air cell with nothing below is a
mid-air knock-out — no surface, keeps its raw arrival angle. The law is
sim-state only (grid + velocity; no RNG) and `stateHash` mixes neither ang
nor surface, so replays hash exactly as before. Proven headless: FLUSH
section (floor ±15 of 75°, wall ±15 of 0°, double-thickness ceiling −75°,
mid-air arrival-kept) + a per-tick `floppy === 0` receipt across all three
won matches + the `floppy shafts` mutant dies.
Draw-side completion (#9411): a flush ANGLE still left the shaft drawn at the
cell centre, so the head tip (8 px of shaft) hovered 4 px short of the contact
plane (the cell edge, 12 px out). The draw now seats every stuck shaft — slid
4 px along its own flush angle, head on the stone, a dark contact dimple
chipping the surface it entered, one-pixel shadow and catch-light on the shaft
so it separates from sky and haze. Draw-only: cell, ledger and `stateHash`
never see the offset.

**Kill juice, fletching, seat pitch (#2565).** A hit now pays:
(1) **kill juice** — ~3 frames of hit-stop (the fixed-step accumulator
holds; ticks are delayed, never skipped — the command stream and replay
hashes are untouched), a stepped 8-frame screen shake (a fixed table, no
`Math.random`, so captures stay reproducible), and seat-tinted rings + a low
THUD at the spot the victim fell. Receipt `juice.kills`; the browser suite
grades 3 kills after a duel and catches `shake` live at the blow.
(2) **fletching** — every shaft paints two tail barbs in its OWNER's colour
(the same red/cyan as the quiver bars), on flying, stuck (even dim/burning)
and fly-home arrows alike. Silhouette = seat identity at 8 px. Pixel-proved:
the bot duel's terrain carries both owners' barbs (cells whose tail box
overlaps an archer body are skipped, so only barbs answer for the colour).
(3) **seat-keyed release** — the draw's sweep splits by seat (320/390 Hz
base, like dryout's 520/620), so a same-tick exchange is readable by ear;
receipt `fx.seatLoose`.
An honest limitation, same shape as #2558's facing-fallback pin: the audio
split and the shake *feel* can only be graded by the browser harness —
archerycheck cannot hear.

**Duel ceremony (#2565 item 3).** `2` announces the match before it begins,
the way TowerFall does: the board HOLDS ~0.9 s (the same accumulator-hold as
hit-stop — ticks delayed, never skipped, so the command stream and replay
hashes are untouched), seat pings ring in the seats' own pitches (320 then
390 Hz, the same split as the loose sweep and dryout), painted seat chips
(`P1` red / `P2` cyan) name each archer above their head, and `DRAW!`
crosses the board at 600 ms before the release. The attract marquee gained
the seat-key line (`2 DUEL ON ONE KEYBOARD — P1 ARROWS+SPACE · P2 WASD+F`).
Solo keeps the old single sweep — the two modes are meant to sound distinct.
Proven in the browser: four DUEL-section gates grade the receipts (hold with
seat 1 ringing first, pings-then-DRAW order, chips+word PIXELS above the
bodies and across the centre strip, release with ticks advancing), 49/49.
Browser-only, same pin shape as the facing fallback and the seat pitch: the
ceremony lives in the shell, not the sim — archerycheck never seats a duel.
The manual mutant (ceremony arming removed in `startPlay`) reddens the hold
and paint gates.

**The arena breathes (#10967 item 1).** A torch-lit lists at night was
silent between events — a dead mixer, not honesty. The sustained bed rides
#3300's loop-wind graph (its own slot, opt-in like every bed): night wind
through the arena — two sines off the SIM tick (a slow breath inside a
slower drift, so the gusts never march), 240–500 Hz, dark and enclosed —
and the four sconces spit sparks: per 8-tick bucket each torch may pop one
short noise burst at its own hashed chance (about one spark every half
second across the four, #10856's chain voice). The title's determinism law
holds: every choice is hashed off the tick, no Math.random, so a capture
stays reproducible. Lifecycle follows the house laws — pause freezes the
crackle with the stone and steps the wind back to ×0.15 (#10856's chain,
#3047's step-back), attract rides half (Paperboy's law), the result screen
goes silent under the winner sweep, and unmount stops the bed (#10856's
law for the route wind). First-gesture unlock is respected for free: a
pre-gesture context stays suspended and App.jsx's unlock resumes it.
Proven in the browser (headless probe): play = bed up, ctx running,
crackle firing, wind mid-gust; pause = sfx frozen, gain ×0.15; resume =
crackle returns. archerycheck cannot hear — the same pin shape as the
seat split above.

**Deliberate climbing (#2307).** The autopilot owns the vertical game. Each
re-plan window (every 12 ticks) `reachableStep` scans the slab ahead of the
bot — near-edge, standing span, approach direction — and for each candidate
`hopGrants` replays the *exact* plan (run-up at full speed, take-off 2–5
cells out, land 1–2 cells past the near edge) through the real `moveBody`
before the bot commits. No geometry wish-lists: if the replayed hop doesn't
settle on the slab, the cell is not a step. Commitment lives on the player
(`climbTo/climbDir/climbAim/climbOff`); a failed landing bans that cell
(`climbNo`) plus a 20-tick cooldown, so the bot tries the next rung instead
of bouncing forever. While committed the climb owns the feet (distance and
shot blocks wait one hop); it releases the moment the quiver thins to 2 —
climbing is tempo, the ground economy is survival, and the slack rule keeps
the author honest about which is which. From a perch the floor habits are
banned (`hopelessHigh`): only a solved arc — including the rain shot
(up-aimed 45°, downward arc onto a foe below) — may burn an arrow upward.

**Heat (#2377).** `g.lastHit` rides the tick stamp; when `heatTicks` (450 =
15 s) pass without a HIT the arena goes HOT: every stuck arrow's age drains
at `1 + heatRot` (4) per tick where cool stone adds 2 — wall armour halves
its ~20 s life to ~10 s, so parking behind your own barricades stops being
a winning schedule. First blood cools the flag synchronously inside
`scoreHit` (the dry spell restarts from the blood; a re-heat is exactly
`heatTicks` later). Measured tempo: the proven autopilot's first hit lands
by tick 246 and its longest dry spell is 275 — honest matches never heat,
and the arena receipts replay byte-identical with the rule in place.

**Heat juice (#2385).** The heat rule now announces itself before it bites.
(1) **Telegraph** — `heatWarnStep(dry)` (sim, pure) rings two rising notes
at dry-spell ticks 390 and 420 (`heatWarnLead` 60 = a 2 s head start on the
rumble); a hit re-arms the shell latch, and once HOT the rumble owns the
voice. The window is pinned with hard numbers (≥ 45 ticks before the gate)
and the longest REAL autopilot dry spell is pinned under it — no honest duel
may ring the bell, so the attract witness never fakes the rule. (2) **Shape
cue** — hot cover gains a crackle dither (dark 1×2 ticks, count ∝ remaining
life, positions hashed off the cell) and the ember pulse accelerates with
`burn`, so dying cover is legible without relying on the orange hue.
(3) **Dryout pop** — the unused `dryout` event now pays visually: an ash
puff at the cell plus the shaft arcing to its owner's quiver bar (the sim
already returns the arrow — the paint says so), with a soft poof-and-blip.
(4) **Attract showcase — judged, not cheated**: attract replays
`recordMatch`'s witness stream through the real `step()`; scripting a heat
beat would diverge the hashes that ARE the demo's honesty (and honest
matches never heat, see above). The marquee line "15 s WITHOUT BLOOD · THE
COVER BURNS OUT" is the showcase; the telegraph only rings in real stalemate
danger. Probe `fx: { ash, homes, warnNotes, dryFx, warnStep }` receipts.

## Invariants the harness owns (`npm run archerycheck [-- --mutate]`)

- **The arrow ledger, every tick**: `quivers + flying + stuck + hit + lost
  == starting total + resupplies`. Respawn resupplies +2 arrows (an
  empty-quiver corner was otherwise un-winnable forever) — `supplied`
  grows the ledger's right side and `quiverMax` caps it so the slack rule
  still bites.
- The autopilot WINS all three arenas (~22–53 s), by the exact win condition,
  never on the clock's charity, with `sticks/pulls/knockouts` receipts
  proving the terrain economy actually ran in the match.
- **CLIMBS (#2307)**: per-arena ascent receipts — grounded-row → grounded-row
  landings (a mid-air brush-past can't fake them). ≥ 2 climbs and ≥ 4 rows
  gained per arena, upper tiers touched (KNOCKBACK's inner balconies row ≤ 3
  reached), and the skill-0 bot climbs NOTHING — the doctrine is skill > 0,
  and a loser stealing the high ground would invert the demo.
- **ROSTER (#13543)**: the three kits really differ — SWIFT's feet run ~×1.3
  of STANDARD's, HEAVY's ~×0.8; full draws land at 21/29/40 ticks (the
  float-true count of each rate — 1/28 summed 28× sits a hair under 1);
  HEAVY's shaft looses at ×1.12 speed and flies ~12% farther over the same
  drop. STANDARD holds literally the CFG constants (drift guard: the default
  stream stays byte-identical), the jump apex is kit-invariant (the hop law
  the ledge chains are carved against holds for every kit), a kit is SETUP —
  replays reproduce hash-for-hash per kit and a different kit is a different
  duel — and a SWIFT climber still gains rows (the kit-aware oracle). The
  shell wiring is pinned too: the setup opt, `3` cycling WITHOUT starting,
  and the tappable ARCHER chip.
- **Slack rule**: autopilot still wins with `quiver − 1` AND the foe
  gifted the first point.
- Determinism three ways: recorded stream re-replay; re-solve from
  scratch; drop-a-moving-command MUST diverge. Plus a tick where both
  players acted exists (the stamp order was exercised).
- **HEAT (#2377)**: the gate fires at exactly tick `heatTicks`; the drain law
  pins the dryout tick off the arrow's *observed* age at stick (an arrow keeps
  its flight age when it sticks — the closed form lies twice before it tells
  the truth: flight age AND the second `age++` in `step()`); cool cover lives
  595 ticks, hot 297 (half, pinned by formula both ways); first blood cools
  the same tick; re-heat is exactly `heatTicks` after blood; the ledger stays
  exact through hot dryouts; and every arena's first hit lands ≥90 ticks
  before the gate — pressure is for stalemates only.
- **TELEGRAPH (#2385)**: the warn law fires exactly two rising notes at
  `heatTicks − heatWarnLead` and its midpoint, is silent outside and once hot,
  the first note lands ≥ 45 ticks before the rumble (hard constant), and the
  longest dry spell of a real autopilot duel stays under the window.
- **DUEL — seat two (#2558, `archeryplay`)**: the two-human duel is driven with
  real WASD+F keystrokes in the browser — `2` seats it and the bot vacates
  seat 2 (an idle duel sips no ammo); KeyA walks and KeyW jumps P2 with the
  cyan sprite painted at the logical position; KeyF charges and looses with
  exact seat-2 quiver accounting; a direction-free release fires toward the
  facing (the no-dud law above — the mutant that removes the facing fallback
  is caught HERE, born at the shooter's own x, since no bot stream ever
  exercises it); both humans loose the same tick with P1's shaft numbered
  first (arrows carry `born`; the stamp order in pixels); P2 pulls stuck
  shafts walking over them (receipts move for seat 2, not seat 1); P2 scores
  3 through the honest respawn+invulnerability cycles and the result screen
  credits `PLAYER 2 TAKES THE ARENA`; the dual-driven stream replays
  hash-identical. Phone law: no second on-screen touchpad exists (the pad
  that shipped — painting dead even in 1p — was retired per AGENTS.md; the
  duel is the desktop-keyboard option).
- Twelve mutants must die (`--mutate`, wired into the CI static job):
  no-stick, no-knockout, no-pull, floppy-shafts (#2565 — the flush snap
  killed), no-arrow-gravity, no-player-gravity,
  clock-too-short, lob-bot (now patched with `climbSeek: false` too — the
  climbing brain re-opens the firing lanes the lobs froze, so the mutant
  must regress the doctrine as it ships), no-climb-seek, no-heat, heat-rot
  off (caught on a cool/hot lifetime ratio the patched constant cannot sign
  for itself), heat-warn too late (the lead is judged against the hard ≥45
  tick promise, not the patched `heatWarnLead`).

## Lessons this title paid for (all in the code comments)

- **LOS lies for arcs.** The straight-line sight check passed while the
  45° bulged into the underside of a ledge; the bot stuck shots into its
  own cover for a whole stage. `predictHit` replaced it — forward-sim the
  real trajectory or your "clear shot" is fiction. Climbing learned the
  same lesson one layer down: `hopGrants` replays the hop through the real
  `moveBody` before committing, because the closed-form apex lies the same
  way (jump²/2g says 48 px; the integrator actually rises 51, and the old
  two-row slabs presented 58 — every "reachable" note in the old arenas
  was fiction even though the contract math checked out).
- **A release tick is not skippable.** Jump-and-release share one tick:
  the loose must move to the top of the tick with the bot's release
  contract aware of it, or the arrow is eaten AND the command stream
  silently loses a fire the live board never played (that was the browser
  replay drift).
- **A knockout probe needs a mid-air crossing.** Arrows landing in an
  occupied cell replace the rival either way (one arrow per cell is the
  invariant), so a "mutant" that only removes the mid-air check is
  behaviourally identical when both arrows rest in the same cell. The
  mutant is caught by a solved arc crossing a mid-air stuck arrow.
- **Don't build the terrain test on terrain.** Scratch range: arena with
  everything above the floor cleared — pinned-cell assertions on a busy
  board are arguments with geometry instead of physics.

## Honest gaps

- **A death has no body** (scout round 2, #12982): the archer stops existing
  the tick the hit lands — `drawArcher` returns on `!p.alive`, so the victim
  blinks out mid-air or mid-stride and only the seat-tinted rings, the puff and
  the THUD mark where they stood. ART.md's bar names a death animation and its
  Rule 2 wants hurt as a distinct pose; the kill juice (#2565) sells the blow
  but not the body. A player watching their own KO sees a teleport-vanish.
  **BUILT same session (#12982):** a paint-side topple-and-settle corpse — the
  body rotates about its feet away from the shooter over 8 sim ticks, lies
  squashed for 14, fades over 8 — hashed off the SIM tick so pause freezes it
  with the stone and the replay hashes never see it (draw-only, same law as
  #2565's flush seating). `juice.falls` is the receipt; `archeryplay` grades
  one fall per graded kill.
- ~~**The phone stick has no resting affordance on this near-black board**
  (scout round 2, #12982): at 390×844 at rest the floating stick's zone is
  invisible — between the 253 px letterbox and the pad row there is ~200 px of
  pure black and nothing says where the move thumb lands; the "PAD · STICK"
  pill names the mode, not the zone. Same family as #11129/#11301 (Frogger
  took `stickWell` on its shell for exactly this read on a night board).~~
  **CLOSED by #13011**: the shell passes the house `stickWell` opt-in — the
  dark radial (#894's own, via #11129/#11301) floors the stick zone at the
  thumb's rest anchor on the night board — and archerycheck pins it (the
  froggercheck #12436 pattern); the rest-state shot rides the PR.
- **A ground rotation says the same thing twice at once** (scout round 2,
  #12982): the feedback toast (`NEXT GROUND: KNOCKBACK — FIRST TO 3`) and the
  stage card (`NEXT GROUND / KNOCKBACK / FIRST TO 3`) painted simultaneously
  for the whole 1.8 s hold. **CLOSED by #13015**: the stage card IS the
  announcement now — it names the ground on the board itself for the full
  hold, richer than any toast; the duplicate `say()` is gone. The duel-START
  toasts (2p/bot) stay: those starts carry no stage card, and the ceremony is
  theirs. archeryplay's rotation pin reads the `probe().stage` receipt (the
  card is canvas-rendered, the DOM never saw it).
- **Landscape parks the PAD · STICK pill over the playfield** (scout round 2,
  #12982): at 844×390 the band collapses and the pill floated mid-arena over
  the stone. **CLOSED by #13015**: the side-letterbox law (#8880) now reaches
  the UNDOCKED chip — a chip whose bar home lands on a height-bound canvas
  (#10073 side-band release) rides the letterbox in compact form; the
  stick-well well floor (and the float stick's left-half zone) is a
  full-height drag band, so the chip takes the RIGHT band and never steals
  aim drags. padFit law + six padtypecheck pins; before/after shots ride the
  PR.
- **One duel shape against the depth bar** (scout round 2, #12982): TowerFall
  — the declared feel bar — is built on a roster of movement-distinct archers
  and modes beyond the versus duel (the tower climb, the puzzles); this shelf
  ships one duel shape on three boards, and the solo opponent (skill 0) never
  touches the vertical game the WATCH brain owns, so the ledges are scenery
  until the player climbs them alone. Roster and modes are ours to design
  (the look page's law), but the absence is the gap. Open — big, needs its own
  issue and Jon's taste on whose archers these are.
  **FIRST STEP SHIPPED (#13543, slot d):** the roster exists — three
  movement-distinct kits, P1-selectable at the marquee (`3` or the ARCHER
  chip): STANDARD is the proven archer byte-identically, SWIFT has fast feet
  and a fast draw, HEAVY slow feet, a slow draw and flat fast arrows. A kit
  is match SETUP (`makeGame` opts), so every pinned receipt and replay
  contract holds, and the jump apex is kit-invariant — the hop law the ledge
  chains are carved against survives every kit. The bot seat stays STANDARD.
  Still open: modes beyond the versus duel (the tower climb), whether the
  solo opponent should own the vertical game, and Jon's taste on whose
  archers these are — the look page's law gives the lanes the mechanics, not
  the faces.
- **DISCLAIMER** — single-row undersides declined by ruling (#2585
  answered B, 2026-11-17; the record rides #2579).
  Multi-course ceilings hang their rising hits tip-up in the air below
  the lowest course (`hangUnderside` in `sim.js`, UNDERSIDE section of
  `archerycheck`) — but a thin one-row canopy still lifts its hit into the
  air cell above the slab, and that stays the law by choice. The lift is
  measured, not inherited: with single-row
  corridor hangs on, ONE hanging shaft in KNOCKBACK's spawn corridor
  re-knits the autopilot matchup into a 917-tick duel whose 451-tick dry
  spell rings the #2377 heat bell, and no bot-knob re-tune fixes arena 1
  without distorting arenas 0/2 (swept: `bot0Range` × `bot0Release`, 48
  combos — every combo that keeps arena 1's tempo green rewrites arenas
  0/2's duel flow away from main, and the nearest candidates outright
  flip another arena's winner).
  Jon's ruling B: thick-stone hangs stand — honest duels never hear the
  heat bell for a one-row canopy's lift; the #2377 tempo promise outranks
  hang coverage. Not re-litigated without new tempo-constant evidence;
  the law, the lab gates and the bot doctrine (sway, sky-cross, honest
  `predictHit`) stay in and green, and the declined shape is archived on
  `origin/pull/2583/head` (`a002199`) should the ruling ever change.
- ~~The 2P duel has no harness yet beyond the pad dispatch existing
  (`secondPad` is `VirtualControls`' contract, exercised by IceClimber);
  `archeryplay` drives P1 only.~~
  **CLOSED by #2558** (the DUEL section drives seat 2 with real keys end to
  end — walk/jump/draw/hit/pull/win — and the on-screen second pad was
  retired per AGENTS.md's multiplayer law: duel = keyboard, phone = one pad
  vs the autopilot).
- ~~`stuckTTL` (40 s) is tuned for 3-win matches; a stalemate to the clock
  is proven not to happen (the match receipts), but a very defensive duel
  could get boring near the wall — the wander keeps it honest, not fast.~~
  **CLOSED by #2377** (the heat rule; see Heat above).
- ~~**The phone-portrait HUD strip collides with the shell chrome** (scout
  round #10928, measured at 390×844): the duel's top strip (P1 score, quiver
  pips, arena chip, clock, BOT score — rect t:8–40, full width) shares pixels
  with the app-chrome ARCADE and PAUSE buttons (t:12–41), and the playfield is
  squeezed to a 253 px band — 30 % of the viewport height.~~
  **CLOSED by #10955** (layout only — the duel's numbers, rules and controls
  untouched): below `sm` the strip offsets to 4.9rem + --sat riding
  --sal/--sar — the SimCityMin #3882 stack — while the WATCH pill drops to
  7.4rem, the WatchToast to 10.75rem and the duel's own announcement toast to
  11rem (its `top-1/4` float lands at 142px on a 568px-tall phone, under the
  re-docked pill), so strip, pill and toast never share a row; `sm+` keeps
  the #4768 centred top-2 strip layout and the quarter-height announcement
  float pixel-for-pixel. The pill's dock is per-breakpoint (#10967 item 4):
  watchpillcheck parses the wrapper's inline `calc(Xrem + var(--sat, 0px))`,
  and a breakpoint class there breaks its grammar — but #4836's rail-aware
  grammar (`calc(base + var(--sat, 0px) + ${term}px)`) does not, so the
  cabinet-era 4.75rem house dock rides the base and the strip lift rides the
  interpolated term (0 at sm+, 42.4px below sm — the measured 7.4rem, pixel
  for pixel). The term is always ≥ 0, so the gate's 4.75rem model stays a
  conservative lower bound at every collision edge.
  Measured zero chrome overlap at 320–1280w. The strip's gap also drops to gap-1
  below `sm` (the BoulderDash pattern): at gap-3 the strip's ~350 px minimum
  vs a 296 px track on a 320w phone pushed P1's score fully off-screen — a
  pre-existing overflow the scout note did not see; at gap-1 every span
  reads. The 253 px band was never reclaimable by layout — it is a
  width-constrained letterbox (aspect-locked; 253 px at 390w whatever the
  overlay rows do) — so the honest deliverable is the readable HUD, not a
  taller playfield. Scout-note check: Hexwardens carries the same strip
  pattern but sheds its wide segments below `sm`/`lg` (measured clear at
  320/390: two spans, 91–264 px); LodeRunnerLite (top-20) and Lemmings
  (top-24) already offset below the chrome band — ArenaArchery was the only
  title sharing the collision.

## ARENA ROTATION (#10928 scout round)

Three grounds are carved (`levels.js`: CROSSGLOVE, KNOCKBACK, THE NEST) and
the attract demo cycles all three — but until the #10928 scout round the
player could only ever reach arena 0: every entry point started it and the
result screen's R ran the same board back. Now:

- **N on the result screen** (keyboard) or the **N — NEXT ARENA** button
  (touch — the pad is hidden there) rotates to the next ground; the marquee
  still starts CROSSGLOVE and R still runs the played board back. The
  rotated duel announces `NEXT GROUND: <name> — FIRST TO 3` and the HUD's
  arena chip follows on the next sync.
- Both continuations honour the result screen's 900 ms accidental-tap guard;
  the buttons stop their pointerdown from reaching the window-level
  tap-to-marquee handler.
- `archeryplay` pins it: R keeps the arena, N rotates to the next, the toast
  announces, and the suite is handed back an arena-0 duel.

## Ground staging (#10967 item 5 — the TowerFall depth bar)

The swap used to be a teleport: the toast named the new board and the board
was already live, mid-air with arrows still flying from the old duel. Now the
rotation is STAGED — the new arena is built and painted under a ground card
while the world holds ~1.8 s (`STAGE_MS`), the card reads NEXT GROUND / the
arena name / FIRST TO 3, then the release sweep lets the board go. Ceremony
(2p duel-start) and stage (between-ground) never ring together — a rotation
into 2p gets the stage, not the ceremony. Rematch (R) stays instant: the
stage arms only on the next-ground rotation (`startPlay(..., nextGround)`).
World-hold law is the ceremony's (#2565): the accumulator spends the frame on
the freeze, the card's beats fire off the frame clock, pause freezes it, and
the sim never knows the card existed — the receipts live in the shell
(`probe().stage = { ms, name, sub, beat }`, mirroring `ceremony`'s shape).

## WATCH (#1637 batch 5)

Y seats the proven autopilot at seat 1 — `botInput(gs, 0, 1)`, the exact
skill-1 brain `archerycheck` wins all three arenas with (and whose stream
`recordMatch` feeds the attract witness). Any seat-1 key, a canvas tap, or Y
releases; seat-2 codes never unseat it — the duel partner keeps their seat
(the Smash TV rule). Watching 1p is the harness match verbatim (bot vs bot
with the human's seat driven by the proven brain). Known gap: bot-vs-bot can
stalemate ~15-20 s after the first kill until the stuck-arrow TTL reopens the
duel — filed as #1685; the `watchcheck` pilot's choreography (`resumeWait:
30000`) waits through it honestly rather than faking the window.

## Scout round 2 (#12982, slot d, 2027-01-01)

Played as a player, zero pageerrors on every leg. Desktop 1280×720 on real
keys: cold attract (demo tick 45→97 across 1.6 s), a naive first-timer run
(walk right, mashed draws, hops — KO'd at tick 142 with the score 1-1), then
an informed run that took CROSSGLOVE 3-2 with two KOs; the result screen's
N rotated to KNOCKBACK through the staged ground card, Y seated the WATCH
autopilot and a seat-1 key took the bow back, `?` paused and resumed. Phone
390×844 on trusted CDP touch: tap-to-start, stick drag walked 132→213, the
DRAW chip charged (0.43) and loosed on a LIVE player — an earlier hold that
read dead was the harness pressing on a respawning body, not a dead button —
and the stick-plus-second-thumb diagonal lob and the straight-down aim both
flew. Landscape 844×390 glanced once.

Ruled out by play, not filed: the phone pad (walk/DRAW/diagonal/down-aim all
land; `aLabel: DRAW` already reads the verb), the draw-state readability (the
charge bar over the head and the gold nocked head paint on both seats — the
yellow marks at match start are the bot mid-draw, not a glitch), the result
screen's clock-expiry edge (`end: 'time'` names the higher score and DRAW on
a tie), the attract marquee (live demo behind a clean instruction stack), and
the kill juice's marks (rings, puff, THUD, shake and hit-stop all land — the
gap is the missing body, filed above). Five bullets filed from this round;
the top one (the death corpse) built and shipped in the same session.

