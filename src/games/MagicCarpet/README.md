# MAGIC CARPET — engine notes

Bullfrog Productions, MS-DOS, 1994 (#489; fidelity rework #1041). First-person
carpet flight over seeded rolling worlds; fly mana home to your castle until every
vault reaches its quota. The rules are the #1059 sim unchanged; #1083 replaced the
view with a MODERN GPU pass (`renderer.js`, WebGL2) while the HUD stays a crisp
320×200 blue-stone overlay. All art and audio synthesized at runtime.

## Look page (ART.md Rule 1)

- **Remember seeing:** a first-person drift over seeded, sunlit rolling worlds,
  gold pixel type on carved navy plaques, and the blue-stone 320×200 HUD band
  anchoring the bottom of the screen.
- **Technique:** full 3D at screen resolution (WebGL2); the HUD and every type
  line are pixel-crisp 320×200 canvas overlay — low-res type is a deliberate
  choice over the 3D world, never a whole-screen pixel filter.
- **Palette and light:** three skies cycle per world arc (`PAL`, `renderer.js`):
  noon blue over emerald relief, ember dusk, a cold third; fog is the deeper
  medium the land dissolves into while the horizon stays the bright band. One
  directional sun per arc; gold `#ffd860` is the only UI accent.
- **Stroke language:** 1px carved strokes — navy `#0e1a38` plaques with a pulsing
  gold rim (chevrons, the world-select plate); everything else is flat fills.
- **Motion:** the camera banks and pitches with the carpet; chevrons pulse on a
  slow sine; the attract demo narrates in ONE HTML caption line, never a wall.

## Layout

- `sim.js` — the pure deterministic machine: seeded heightmap (value-noise fbm +
  three cones over a 512u wrapping map) that spells DEFORM (craters, flooding),
  forty-five worlds (`LEVELS`: quota, wizard hoard/HP, pearl count), carpet, monsters,
  wizard, spells, vault economy, `autopilot()` (drives the attract demo AND the
  harness), `stateHash()`. No browser APIs in here — the harness imports it directly.
- `art.js` — rect-composed pixel sprites (wizard, tower, castle stages, giant,
  wolf, cow, villager x3 tunics, hut incl. burning + rubble, pearl,
  grimoire, balloon) + biome
  table. Never patched by #1083: the GPU renderer bakes it into an atlas.
- `renderer.js` — the HD world pass (#1083), a fresh WebGL2 renderer (three.js,
  the COMET DRIFT HD house pattern). Terrain = camera-centered grid whose
  heights are sampled in the vertex shader from a live RGBA8 data texture
  (R=height, G=lava glow, B=scorch) re-uploaded every tick, so blasts visibly
  tear the ground and low craters flood. Water is geometric at sea level plus
  shader ripples/glitter/depth banding/shore foam; sky is a gradient dome with
  sun glow + drifting fbm clouds matched to the fog; entities are instanced
  billboards from a runtime-baked atlas; fire/smoke/embers are instanced quads;
  lightning is a jagged additive line mesh; post = bright-pass bloom + vignette.
  Three per-world palettes (PAL). `frame(gs, {bank,boost,pitch,sink,shakeX,shakeY})`
  — camera banks into turns, pitches with climb/dive, FOV stretches on boost.
- `index.jsx` — the shell: the 2D HUD overlay canvas (320×200, nearest-scaled,
  and now the pointer surface for the #1612 touch spellbook — hudTap routes
  strip taps, world taps cast) with carpet corners/hands/crosshair + carried-orb halo,
  the blue-stone HUD (radar with hut/fire dots + cyan veil sweep, VAULT bar with per-world ticks
  + segment-crossing flash and 3-note stagger on big bankings, CARRY pouch,
  hearts, spell slots + gold SPELLS tab with twelve-spell tray, WORLD n/9) + the
  #1740 title WORLD SELECT (pulsing gold chevrons in the bottom corners, world name
  between them, drawn on the HUD overlay only in attract), the fixed-timestep loop, the `?` pause,
  VirtualControls, DEV hooks, and the `window.__game` contract. `resize()` keeps the
  one-frame law at every viewport: on a wrap taller than wide (height > 1.15×width)
  the stage takes the whole column above the pad band and the HUD keeps ONE rect
  inside it — band bottom == stage bottom, uniform pixel scale (#13219 scout r2);
  landscape and desktop letterbox exactly as before.

## Rules that are load-bearing (each is a carpetcheck assertion)

- Bank-by-delivery: pearls follow the carpet (magnet 16u) into the carried
  pouch; hovering within 26u of the castle drains 3/tick into the vault. The
  VAULT is the score and the win check; carrying never wins by itself.
- Death spills the pouch (`spilled`), the vault endures: with vault > 0 you
  respawn at the gates (high, shielded, 240-tick spawn-invulnerable); with an
  empty vault the flight ends.
- Eighteen worlds (`LEVELS`, quotas 115→400 in eighteen strict steps, #1740 grown
  to eighteen by #1925 item 3): banking the quota regenerates the whole world (terrain, pearls, huts, village, monsters, fresh wizard
  hoard); spells learned and the carried pouch transfer; clearing world 18 wins.
- WORLD economy (#1740): every quota stays under what the pearls alone realistically
  pay (~pearls × 3.5 against the 2..6 roll). The wizard hoard is BONUS, never a
  dependency: at 0 mana on an exhausted land a hoard is not reliably cashable
  (casting needs prepaid mana), and that is exactly where a hoard-dependent quota
  soft-locks — seeds 41/54 proved it during the first 9-world sweep.
- WORLD SELECT (#1740): on the title, ◀ ▶ (arrows or the pad) cycle a cursor through
  the eighteen worlds and any other key/tap launches AT it; thumb-sized chevron zones at
  the bottom corners of the HUD surface route through pure `selectTap`/`cursorStep`
  in `sim.js` (Node-provable, ≥44 CSS px at 390px phone). The renderer CYCLES its
  three atmospheres over the eighteen worlds (`PAL[level % PAL.length]`) — the original
  reused its seasons across 45 levels the same way.
- Terrain reshape: every blast punches a crater into the heightmap (`crater()`,
  quadratic falloff; fireball r14d10, lightning r10d8, tower fall r18d11).
  Craters sunk below WATER flood with the sea. Wizard death craters his tower.
- Fire: blasts scatter scorch marks and ignite nearby huts; a burning hut falls
  to rubble after 200 ticks; a burning hut ARMS neighbours within 20u, which
  catch ~120 ticks later (spread chain); wolves respawn from scorch marks on a 360-tick
  clock (while the monster cap holds).
- Fresh craters from fire glow with lava and cool over `CRATER_GLOW` (300)
  ticks (`glowOf()`); the scorch rim stays. Only hot craters (`crater(...,hot)`)
  glow — lightning and collapses are cold.
- The wizard's tower is topplable: a player blast (`toppleTower()` in `blast()`)
  within 14u of the tower base topples it once per world, the wizard takes 30
  damage, and the tower draws as leaning rubble.
- Per-world palettes (#1060): same geometry, different atmosphere — Verdant
  daylight, Emberwild dusk/lava (`WORLD_PAL` sky+fog+tint), Frostbound
  blue-white; water is a 4-tone palette-cycling wave band table (`WATER_PAL`)
  with shore foam, plus a low wind drone tied to airspeed in the shell.
- Mana conservation: `vault + pouch + alive pearls + wizard hoard` moves only by
  monster bounty (+), spell cost and spills (−); a world reset rebases it (the
  harness reads the `level` event's `reset` payload + new world's supply).
- Acquisition risk: each grimoire flutters toward you within 18u and has one
  book, 80% learn chance per touch with a 90-tick cooldown; failures stay in
  the world and are retryable.
- Two hands: left (Space/A) and right (X/Z/B); 1–6 assign left, Q cycles right;
  casting SPENDS the carried pouch, not the vault. #1612 made the HUD itself the
  equip surface for touch: tap a hand slot to cycle that hand through learned
  spells, tap the gold SPELLS tab to open the eight-spell tray, tap a learned
  icon to assign the LEFT hand (unlearned icons dimmed and inert; click-out
  closes without casting — the original's mouse-first equipping, phone-sized).
  Routing lives in `sim.js` (`hudTap`, `TAP`, `TRAY`) so the whole touch path is
  Node-provable; the shell only maps pointer→HUD space and casts on `world` taps.
- The carpet cannot crash: it banks (turning bleeds 78% of speed, turn 0.065)
  and auto-rises over ridges; holding down bottoms out above terrain, never below.
- Wolves only bite carpets flying low (within 10u of the ground) — altitude is
  armor, like the original. Giants keep 55u off your castle; respawn is safe.
- Charge-glide: holding boost (`inp.boost`; Shift, or a held ▲ in the shell)
  flies at 1.6× cruise with turns dampened to 0.55× — wider radius, no mana.
- INVISIBILITY (#1610, the 7th spell): for `INVIS_T` (420) world ticks the
  enemies are blind to the carpet — the wizard's fuse pauses (no bolt launches,
  and a bolt already in flight passes through), wolves neither chase nor bite,
  giants refuse their slings. Your own hands work untouched: pearls, grimoires,
  banking, blasts all normal. Cost 20 from the carried pouch; the fuse resumes
  on its cadence the tick the veil expires. Behind the veil the radar reads
  cyan — tinted glass plus a sweeping arc (#1612) — beside the shimmer and
  timer bar in the overlay. The world says it too (#1612 item 1): the tick the
  veil rises, every enemy that HAD you in its sights (wizard pd<75, wolf pd<45,
  giant pd<70) gets `lostT = 40` + a `lost` event — the shell blips a curious
  two-note (the wizard adds "THE WIZARD LOSES YOU"), the GL pass floats a gold
  '?' over their heads and the carpet drags a cyan ghost trail of additive motes
  until the veil lifts. `lostT` is presentation-only: it never steers the AI. The world muffles too (#1612 item 4): the sustained bed
   (wind drone tied to airspeed, boost hiss, the bank hum, the nearby growls)
   rides one low-pass whose cutoff `muffleOf(gs)` picks — open when seen,
   `MUFFLE_CUTOFF` Hz behind the veil — so invisibility is something you hear.
   Your own spell-casts stay bright: only the world bed dulls, never your hands.
- SHATTER (#1639, the 9th spell, cost 30): kill-without-cinders. Everything
  alive within `SHATTER_R` (24u) of the look point dies where it stands — wolf,
  giant, cow, even a creature in your grip (killEntity, bounties drop) — and
  the wizard takes 28 when caught in the ring. What it never does is the rule:
  no crater, no fire mark, no topple, no scorch — the land is provably
  untouched even when the ring lands on the tower base (harness gate).
  rng-free: the kill-set is identical every replay.
- RAISE (#1639, the 10th spell, cost 25): the mirror of `crater()` — a
  quadratic mound (r16 h14) lifts the ground where you look. Ridges appear on
  the same heightmap every rule reads, so the carpet's auto-climb rides them;
  land lifted above `WATER` drains craters the sea had swallowed — the
  counter-spell to the game's own flooding. rng-free and deterministic.
- Ten-book spread (#1639): `genWorld` places a grimoire per spell; with ten
  books the strict 70u spread starves the mid-height band on unlucky seeds
  (seed 1 hit it on the 9th book), so after the honest 60-try strict loop the
  spread eases once (still past the castle's 45u reach). Always places.
- DISSOLVE (#1668, the 11th spell, cost 40): the ground is not cracked here,
  it is erased. Where you look, the heightmap is CLAMPED down —
  `min(h, WATER − DISSOLVE_SINK·(1−d/DISSOLVE_R)²)` over `DISSOLVE_R = 22` —
  so the wound floods GUARANTEED and permanent even on the highest peak (a
  crater()-style subtraction would only bite low ground; the clamp cannot miss).
  Every hut inside the radius dissolves: gone, no burn, no rubble, no
  `hutDown` — the flood swallows it whole, as the original drowned villages.
  Nothing regrows land; RAISE (#1639) is the counter-spell and drains the
  wound (gated). The promise it never breaks is cold and land-only: no crater
  record, no fire mark, no scorch, no topple, no wizard wound, and creatures
  swim — wolves and cows inside the ring survive (#1645 named huts and
  terrain). rng-free: same seed, same flood. Key `-`, tray slot 11 (keycap
  `-`), learned from an 11th grimoire; the GL pass answers with cyan spray
  rings and mist, and the shell with an undertow sweep + banner.
- CLONE (#1680, the 12th spell, cost 35): creature-cloning — the last entry of
  the original's later-game repertoire (#1612 item 5). Where you look, every
  creature within `CLONE_R` (24u) gains a twin at the MIRRORED position across
  the ring centre (never closer than 6u to it), at its kind's full spawn health
  (`SPAWN_HP`, now the single source for spawn + clone) and a fresh AI clock.
  Twins are ordinary monsters — they chase, bite, sling, stampede and pay the
  ordinary bounty — so casting into a pack doubles the land's killable mana and
  the danger in the same gesture. The wizard is unique and never cloned; land,
  huts, pearls and books are untouched (cold, rng-free like shatter: same seed,
  same litter). `CLONE_MAX` (32) guards world sim load against ring-upon-ring.
  Key `=`, tray slot 12 (keycap `=`), learned from a 12th grimoire; the GL pass
  answers with jade birth-sparkles at every twin, the shell with an echoed
  two-note cast and a doubling banner. Interpretation note: the original's Clone
  manual text was unverifiable at build time (no reachable sources); the issue's
  spec line — the repertoire "still misses creature-cloning" — is what shipped.
- Fairness invariant (#1639): every wizard tower generates within 180u of the
  castle — inside the guards' firing reach (<200u, arrows carry ~300). A
  hoarding wizard behind an out-of-reach tower plus a carpet at 0 mana is a
  soft-locked world (seed 14 proved it after the book rng shift); the retry
  loop keeps the world always finishable. 60-seed sweep after: 60/60 wins,
  slowest 28,573 ticks (books shifted the stream from #1612's 26,503).
- CRUMBLE RIPPLE (#1694, the ground feel): terrain deformations never pop.
  `crater()`, RAISE mounds and the DISSOLVE clamp compute their cell deltas
  exactly as the #489 instant machine did, then queue them on `gs.deforms`;
  `step()` drains the queue first (one driver, before casts). Centers sink on
  `(a/CRUMBLE_T)²` — an accelerating collapse — mounds swell on
  `1−(1−a/T)²`, and a shockwave ring just outside the work (r..1.25r;
  raise r..1.2r) heaves by `amp·sin(π·a/T)`, starting and ending at exactly
  zero: no erosion, no net land change from the ring. CRUMBLE_T = 10 ticks.
  At cast+CRUMBLE_T the heights equal the instant machine cell-for-cell
  (< 1e-9, gated), so flooding, auto-climb, glow, fairness and the 60-seed
  sweep land on the same land they always did; `stateHash` never reads
  heights, and `genWorld` clears the queue so a regenerated world is never
  dug by stale ripples. `settleGround(gs)` fast-forwards the window for
  gates (and the digHot hook) that assert on the LANDED world; the
  animation itself is gated mid-window. Balance after: 60/60 seeds,
  slowest 25,519 ticks.

## #1612 item 1 polish (2026-11-05, QA studio)

- Lost-target cues: veil-up marks every enemy that had you in its sights
  (`lostT = 40` + `lost` event; wizard pd<75, wolf pd<45, giant pd<70);
  the shell answers with a curious two-note per kind ("THE WIZARD LOSES YOU"
  once), the GL pass floats a bobbing gold '?' over each marker head (new
  `quest` atlas glyph) and the carpet drags a cyan ghost trail — additive
  flare motes off the stern plus a wide pulse ring every 7 ticks.
- Mutation proof: replacing the wizard mark condition with `false` turns
  exactly one gate red (kinds=giant,wolf, lostT 0/40/40); restored.
  Browser side: deleting the `gs0.invis > 0` block in fillParticles reddens
  the ghost-trail gate. Balance after: 60/60 seeds, slowest 24,704 — unchanged.
#1668 mutant (2026-11-06): swapping DISSOLVE's heightmap CLAMP for a
crater()-style subtraction turns exactly the four flood-dependent gates red
(flood-on-peak, sink-depth, tower-base flood, RAISE counter-drain) while the
roster/hut/pays/tray/determinism gates stay green; restored after. Balance
after: 60/60 seeds, slowest 28,136 ticks (the 11th grimoire re-based the rng
stream).
#1694 mutants (2026-11-06, forge slot b): three proofs — (1) land the crater
instantly inside `crater()` (add `settleGround(gs)` before its return):
exactly the three crumble gates go red (no-pop, ease-in sliver, rim heave)
while BOTH convergence gates stay green — that IS the promise (animation or
not, the land lands the same); (2) delete `gs.deforms = []` in `genWorld`:
exactly the two regen gates go red (21 cells dug by stale ripples) plus the
source pin; (3) linear `sinkCurve`: exactly the ease-in gate goes red
(0.200 where the quadratic reads 0.04). All restored; 149/149 green.

## #1612 item 4 polish (2026-11-05, QA studio)

- Veil muffle: the wind drone, boost hiss, bank hum and nearby growls now route
  through a new opt-in low-pass ambience bus in `AudioController`
  (`ensureAmb`/`setMuffle`/`ambTone`/`ambSweep`/`ambNoise` — games that never
  call these still hit `destination` directly, so no other title's sound moves).
  The cutoff is a pure read, `muffleOf(gs)` in `sim.js`: `OPEN_CUTOFF` (18 kHz)
  while seen, `MUFFLE_CUTOFF` (520 Hz) while `gs.invis > 0`, eased via
  `setTargetAtTime` so the veil edge doesn't click. Own casts/heals/kills stay on
  the direct SFX path — the world dulls, your hands don't.
- Mutation proof: reading `gs.shield` instead of `gs.invis` in `muffleOf` flips
  the visible/veiled gates; six new Node gates cover open / muffled / pure-hash /
  expiry-recovery / shield-and-heal-stay-open / narrow-band. Browser side (CI):
  dropping the `setMuffle(muffleOf(gs))` call leaves `__carpetTest.muffle()` null
  under the veil and that gate goes red. Balance unchanged (the muffle is audio
  only, off the hash).

## Verify

```
npm run dev                # another terminal
npm run carpetcheck        # Node gates + a headless-Chrome pass + GPU-pass
                           # gates: boot, determinism, nine-world win, the
                           # WORLD SELECT table/economy/pins/geometry (#1740),
                           # delivery/spill/death, craters (fire + lightning),
                           # hut burn-to-rubble, conservation across worlds,
                           # acquisition risk, charge-glide, hoard scatter,
                           # INVISIBILITY veil (#1610: cast/expiry, wizard +
                           # wolf + giant refusal vs controls, in-flight
                           # pass-through, own pickups intact, hash, 60-seed
                           # balance sweep),
                           # lost-target cues (#1612: every enemy caught looking
                           # emits `lost` on the cast tick, once per veil + decay,
                           # out-of-range enemies quiet, visible carpet never),
                           # touch spellbook (#1612: slot cycles, equip events,
                           # world tap still casts, dead strip never casts,
                           # book toggle, tray equip/inert/click-out, hit boxes
                           # inside the HUD, tray never disturbs the hash,
                           # regen closes the book),
                           # SHATTER + RAISE (#1639: roster ten, kill-radius +
                           # spared-outside + no-crater/no-scorch promise +
                           # no-topple-at-tower, pays/denies both, mound lift +
                           # locality, flood-drain counter-spell, determinism,
                           # tower-in-guard-reach fairness on 60 worlds, ten
                           # books placed on 120 worlds),
                           # DISSOLVE (#1668: roster eleven, clamp-flood on the
                           # highest peak + locality + sink-depth, hut dissolve
                           # vs keep + FX payload, cold promise at the tower
                           # base (no topple/burn/mark/wound) + creatures swim,
                           # pays/denies, RAISE counter-drain, tray slot 11
                           # equip + HUD containment, determinism),
                           # CRUMBLE (#1694: no-pop queue on the cast tick,
                           # ease-in sliver at quarter-window vs linear, rim
                           # heave mid-window + zero erosion outside the ring,
                           # RAISE ease-out swell, honest landing <1e-9 vs
                           # the instant machine, determinism, regen clears
                           # the stale queue, source pins),
                           # plus a headless-Chrome pass and 10 GPU-pass gates
                           # (#1083: WebGL2 alive, sky/terrain separation,
                           # texture, lava-glow + scorch in the heightmap
                           # upload, glow cools, scorch persists, no shader
                           # console errors; #1612: veiled ghost trail motes)
CONTRACT_ONLY=magic-carpet npm run contractcheck
```

Mutation proof (done, 2026-10-25): changing the win check to
`gs.bank >= gs.quota * 100` turns the three equilibrium checks red and nothing
else; restored after. #1610 mutant (2026-11-05): deleting the `gs.invis <= 0`
gate on the wizard fuse turns only the veil-targeting check red
(`veiled fire=true`); restored after. #1612 mutant (2026-11-05): making `hudTap`
return `'world'` for a slotL tap (the pre-fix keyboard-only behavior) turns
exactly the two slot gates red; restored after. Balance: autopilot wins 60/60 seeds
(slowest ~26.5k ticks — the veil + evasive-climb rules made the bot strictly
safer than the pre-#1610 ~26.5k; the 8th book's rng shift re-based the sweep,
see item 5).

## #1612 item 5: VOLCANO (2026-11-05, QA studio)

- The 8th spell, cost 60 from the pouch: the ground tears open at your look
  point — a main hot vent (r18 d12) plus 3 deterministic secondary hot craters
  (`volcanoErupt` reuses the crater/glow/ignite/topple machinery: scorch marks,
  hut ignition, `fireMarks`, tower topple if it lands at the base). Fired via
  Digit8 / tray slot 8 / left hand; the GL pass draws lava-vent fountains for
  ~160 ticks; the shell adds a sub-bass rumble + long camera shake + banner.
  Six Node gates: roster, cast+pays, glow-cool, deny, topple, determinism.
- The 8th grimoire shifts world-gen rng (one more `findSpot` draw), so every
  seed's monsters/pearls land differently. Two harness consequences fixed here:
  - `lostRig` is now composition-proof — it keeps exactly one giant + one wolf
    (seed 7 now rolls a 2nd giant that sat in sight of the parked carpet and
    emitted a stray `lost`).
  - Autopilot deadlock on seed 2: the evasive-climb rule (`hp<55 && wolf<24 →
    climb`) had no clearance check, so a wolf pack that shadowed the carpet over
    a ridge pinned the bot at the ceiling for 24k ticks (can't descend, can't
    afford the veil). The rule now only climbs while genuinely low
    (`alt < ground + 12`) — faithful to the bite rule it defends against
    (wolves only bite carpets flying low). Balance after: 60/60 seeds,
    slowest 26,503 ticks.

## #1646 polish (2026-11-06, QA studio)

- Crumble deaths: the original crumbled creatures where they fell. A `kill`
  event now showers cold `ash` particles (new particle kind: gravity-falloff
  grit, no fire) plus a small dust puff at the body — per-kind sizes and tints
  (wolf slate, giant stone, cow bone). It rides every kill (blasts included);
  shatter kills stay cinder-free because ash is grit, not fire, and none of it
  writes scorch. Browser gate + mutation guide in carpetcheck (#1646 gate).
- SHATTER reads lethal in daylight: denser splinters (16→20) and a wide cold
  flare ring in the icy tint, so the Verdant palette no longer washes the kill
  out. The radar still keeps no shatter history — faithful to kill-without-
  cinders (issue item 5 QA verdict: no radar mark; the FX carries the kill).
- Tray legibility (#1646 items 3–4): tray 17→22px; costs now `bold 7px` (was
  inheriting the 5px label font) and every slot wears its keycap (1–9,0), so
  RAISE-on-0 is seen, not memorized. Hit box unchanged in kind — existing
  HUD-containment and tap gates hold (they read `TRAY` live).
- Held for a future pass: RAISE mound terrain-ripple animation (the README's
  "no per-pixel deformation ripple" gap — animating the mound over N ticks
  means a deforming heightmap write path; bigger than this pass). *Shipped by
  #1694: the gs.deforms queue is that write path.*

## Honest gaps (the polish pass owns these)

- **CLOSED by #13219 scout round 2 — the portrait stage was a postage stamp:**
  on any wrap taller than wide the 16:10 letterbox stranded world and HUD
  alike in a ~240px band at 390×844 — two black deserts above and below, the
  world view ~190px tall, every HUD line unreadable at a glance. That is the
  shape RotateHint (#1147) asks around, and #8732's first-tap-answers-it rule
  put a player straight into it without ever choosing. The stage now takes the
  whole column above the pad band on tall wraps and the 320×200 HUD keeps ONE
  rect inside it: band bottom == stage bottom, band width == stage width,
  uniform pixel scale, the world filling everything above (measured at
  390×844: play stage 390×652 with the dpad column reserved, band
  [0,408,390,244]; attract stage the full column). Both canvases carry the
  #1353 `data-adaptive` mark so the rotate card stands down — its premise,
  "a barely-legible band", no longer holds here. carpetcheck's one-frame-law
  pin is rewritten to the new shape plus a play-state pad-clearance gate; the
  desktop and landscape letterboxes are untouched (same rect, as before).

- **CLOSED by #11662 scout round 1 — THE ONE-FRAME LAW:** on any wrap taller than
  the 320×200 stage — every portrait phone, and a 40px bare strip top and bottom
  on the desktop wrap — the GL pass bled to the wrap edges while the HUD overlay
  letterboxed to the centre, so the blue-stone band floated mid-world over
  full-bleed sea and the pad sat on undecorated water: the look page's "the band
  anchors the bottom of the screen" held only at 16:10. The world window and the
  HUD are now ONE framed stage — `resize()` gives the GL canvas the same
  letterbox rect as the HUD overlay (`[data-mc-stage]` == `[data-mc-hud]` at
  every viewport), so the band anchors the bottom of the world and the pad rests
  on the frame, not on the sea. carpetcheck pins the shared rect at 1280x720 and
  390x844 (proved red by restoring the full-bleed GL by hand).
- **CLOSED by #11682 (2026-12-26):** the centred `say()` line used to lose its
  tail to the WATCH pill — the DOM button sits top-right over the canvas, and a
  long message ("THE COVEN RISES — 4 OTHER WIZARDS HOLD THIS WORLD") ran under
  it on desktop and any wide wrap. The toast now measures the pill's box in
  canvas space (`pillRef` + the letterbox layout from `resize()`, re-measured
  only when the layout or the pill's visibility moves) and reserves its column:
  the line centres in what is left and shrinks 9px→6px to fit it, so no tail is
  ever eaten. Proved by shot at 1280×720 (before/after) — full message clear of
  the pill; phone (390×844) unchanged, the pill never overlaps its band there.
- **CLOSED by #11682 (2026-12-26):** the missing score layer. The 1994
  cabinet's signature was its orchestral score; the gap is now answered by a
  runtime-synth modal bed (the house audio law — no assets): one track per
  world arc (`sunset`/`breeze`/`star` cycling the fifteen arcs the way the
  renderer cycles its three PALs), each stretched to slow modal steps
  (`setMusicStep`, wider still in deeper arcs), the bus rising with the vault
  (0.55→1.0 across the fill, the same seg the HUD flashes), ducking under every
  cast cue, stepping back (0.18) while the pause book reads. Proved by probe
  (`bedcheck`): bed starts on play with the arc's track and stretched step;
  a cast dips the bus and it recovers.

- **CLOSED by #1680:** Clone — the book reached eleven (#1668 shipped dissolve),
  but the original's later-game repertoire still missed creature-cloning.
  Invisibility shipped #1610, volcano #1612 item 5, shatter + raise #1639,
  dissolve #1668, **clone #1680** — the roster tail of #1612 item 5
  (clone/dissolve/shatter/volcano) is now fully shipped.
- **CLOSED by #2427 (grown by #1740, #1925 item 3, #2419):** the title carries a WORLD
  SELECT (◀ ▶ / chevron taps, forty-five startable worlds) — the campaign runs
  forty-five worlds (fifteen arcs of three atmospheres), the original's full length;
  scoring is banked mana + kills + clears + time bonus (the `sim.js` score
  line). **Scoring research closed (QA mini2, this PR):** no public source
  fixes the original's per-kill / per-clear / time values — the 1994 manual
  is not in any accessible scan (archive.org carries only the 553 MB EU CD
  redump, no manual item; MobyGames 403s; dosgames lists no entry; Wikipedia
  skips the 1994 title; the two archive.org magazine full-text hits are
  1998/2000 reviews). The one verifiable anchor — the original's vault IS the
  score and win loop — already holds as this README's load-bearing rule
  (bank-by-delivery above). Verdict: the score's banked-mana core is original
  law; the kills / clears / time-bonus terms are documented house garnish,
  kept for feel and labelled as such rather than dressed up as original
  numbers that can't be proven.
- **Castle-spell menu closed by #1764 item 1:** the original's spell selection was
  a browseable book, and the book lives at home. `B` (or a tap on the glowing
  prompt) opens it ONLY inside the castle's 26u reach — away from it the refusal
  is a `bookNo` event and zero state. While open the world is frozen
  (`step()` returns before the tick), so nothing moves and the carpet cannot
  drift out from under the pages. All twelve spells are browsable (unlearned
  read ??? — the original hides the name, not the slot), ◀ ▶ or the digits page,
  `L`/`R` (or the L HAND / R HAND buttons) arm the hands — learned only, an
  unlearned page fizzles exactly like the tray. A tap under the book never
  reaches the world (no stray cast), `B`/`?`/Escape/Space close it, and
  `genWorld` closes it with the rest of the world state. The whole menu is
  sim-pure (`bookOpen`/`bookKey`/`bookTap` in sim.js) and carpetcheck proves it
  Node-side; the browser pass drives real keys through the shell.
- One rival wizard per world; the original ran five, each growing its own
  castle. **Growth closed by #1764:** the rival's castle now builds itself over
  world time — curtain wall at 30 s, flanking turrets at 60 s, tall keep with a
  violet pennant at 90 s (in-world ticks, resets with the world) — and a grown
  castle defends: its towers loose violet arrows at any visible carpet inside
  110u, faster with every stage. A toppled tower never rebuilds and never
  fires. **Five wizards: stage 1 shipped by #1764 (this PR) — THE COVEN.** Every
  world now also stands up to four sibling wizards at fixed compass bearings off
  the primary tower (rng-free placement: the seed stream never shifts; 2–4 per
  world by landfall, honestly variable). Each sibling carries half a hoard,
  orbits his site, grows his own castle on the primary's clock (wall/turrets/keep
  at 30/60/90 s), topples once per tower, dies to shatter/splash/throws with his
   hoard scattering as pearls, and rides `stateHash` + the radar. **Arming
   shipped by #1764 stage 2 (this PR):** bolts at 75u on the primary's exact
   law — 55-tick cadence, dmg 6, and the veil holds the FUSE (a blind
   sibling's count stops, and he resumes on cadence the tick you reappear) —
   plus tower arrows at 110u once his wall stands, cadence by stage
   (90/60/45), dmg 2; a felled tower loses no arrows (its wizard's bolts still
   fly) and bolts AND arrows die with him. Fuses stagger off the compass index
   (`fire: 30 + i * 12`), rng-free, so the coven never lands a simultaneous
   five-caster volley and the seed stream never shifts (seed-7 cast log
   identical run to run). The autopilot was hardened for five casters as part
   of arming: the defensive veil now counts a closing SIBLING at the primary's
   own 70u line, and hurt-under-a-shot climbs over the bolt's lane (same
   release discipline as the wolf climb — no ceiling pin). The threat budget
   held: the 60-seed sweep restores all nine worlds on all 60 seeds
   (carpetcheck). The wizfire/towerFire cues carry each sibling's cast point,
   so pan and distance falloff (#1746/#1764-s7) find the right side of the sky
   for free. carpetcheck proves the whole arming Node-side (#1764-2s2 family:
   armed reach, held fuse + resume, grown-castle arrows, felled-tower
   arrows-off/bolts-on, dead-sib silence, veil-reflex vs a closing sibling,
   rng-free cast log + hash). Old pin retargeted honestly: "a toppled tower
   never fires" now scopes to the primary site — the armed coven legitimately
   fires from ITS towers. **Stage 3 shipped (this PR): THE HOARDS.** A roaming
   pearl that strays within `SIB_HOARD_R` (24u) of a sibling's SITE vanishes
   into his castle and the hoard grows — the coven strips the land around it
   while you hunt it. His castle does the work, not his eyes: the veil holds
   his bolts (stage 2) but never his purse. The hoard caps at the world's full
   share (he starts at half), so no sibling out-banks the primary, and a full
   purse takes nothing. The carpet's own magnet beats the castle by tick order
   — hovering his site, the pearls are yours. And every hoarded pearl is
   deferred, not destroyed: his death already scatters `sb.mana`, so the purse
   is paid back with interest (a hunted hoarder drops more than he started
   with). rng-free — no `rnd()` call, the seed stream never shifts; 60-seed
   sweep unchanged. The conservation invariant now sums SEVEN stores (vault,
   pouch, pearls, two wizard banks + the coven's purses — the `level` reset
   payload carries `sibs`), and the clone free-mana pin nets demonstrable
   hoard takings. carpetcheck proves it Node-side (#1764-2s3 family: in-strip
   absorb + merged event at the SITE, 26u/40u outside stays, cap at the full
   share, dead-sib spare, blind hoard vs the veil, magnet-beats-castle tick
   order, hoard paid back on death, rng-free hoard log + hash).
- **CLOSED by #1060, recorded by #1694:** telekinesis throws DO knock over
  towers — every throw/fireball impact routes through `toppleTower()` inside
  `blast()`, and carpetcheck gates it ("a throw landing at the tower base
  topples it"). The "carries more than one creature" half of the old line is
  an unverifiable #489-memory claim (no reachable sources; the #1680 lesson) —
  inventing multi-carry would triple a homing projectile's damage, so it is
  out of spec, not a gap.
- **CLOSED by #1764 — village life stage 2 (item 3):** the village economy — convert or
  burn, the original's signature loop. The carpet snags a villager BY TOUCH in
  the low band (`VIL_GRAB_R = 8`u and `alt ≤ ground + VIL_GRAB_ALT (12)` — the
  same band wolves bite from: altitude is armor AND the price of a prisoner).
  One grip (`gs.prisoner`, spliced from the lane) rides the carpet's fore
  corner; deliver inside the castle's reach (the bank-by-delivery rule) and the
  home hut becomes ALLY — gold pennant over the roof, gold radar dot, and it
  pays **tribute**: a 2-man pearl at the hut every `VIL_TRIBUTE_T` (720)
  ticks. A hut that burns to rubble scatters its savings (4–8 man over the
  `dropPearls` split, `m` on the `hutDown` event); dissolve stays cold
  (#1668: a drowned hut is spliced from the world and pays nothing). Death
  drops the prisoner where the carpet fell (back to the lane, panicked).
  `stateHash` carries the grip and the ally flags; rng only through the
  shared stream; the autopilot needs no new rule (a grabbed prisoner rides
  along and converts on the next bank — the 60-seed sweep re-ran green).
  Interpretation note (#1680 discipline): the original's exact convert/burn
  rewards are unverifiable here — the issue's spec line is what ships.
  carpetcheck proves the whole economy Node-side (band grab / high-flight
  never / grip full / convert / tribute-on-the-clock / burn-loot /
  dissolve-cold / death-release / hash grip+pennant / replay pair + mutation
  guide) and the live browser world grabs and converts through the
  `villageEconomy` hook (state-based, degraded-box safe).
  Still open: none — the loop is complete (items 1, 2 and 3 of the pass are
  shipped; 4–7 remain on the issue).
- No anaglyph/stereo mode. **Partially closed by #1746 item 7:** rival-cast
  cues now pan to the caster's side (see the #1746 section). **Closed further
  by #1764 item 7 stage 3:** lightning, creature strikes (bite, sling, growl
  bed), the chirp of a chaser that lost you, and the village sounds (ignite,
  burn, hut crash, tribute coin) all lean to the side of the world they come
  from, on the same `castBearing` as the wizfire. **Distance now scales every
  one of them (#1764 item 7 stage 4, below): far sources go quiet.** There is
  TRUE HRTF shipped #1764 item 7 stage 5 (below): every panned
   cue now rides a `PannerNode` with `panningModel: 'HRTF'` — the browser's
   head-related kernel, not an equal-power tilt, and
  the carpet's own wind bed stays center on purpose — you wear it.
  `?` pause carries the rules instead. **Partially closed by #1790:** red/cyan
  anaglyph ships — the world renders twice from ±0.60u parallel cameras and
  the post chain combines left→red / right→cyan (bloom is shared; the HUD
  stays flat mono). `V` toggles, `?stereo=1` opens on a fresh link, the
  choice persists. **Line mode closed by #1764 item 8:** `T` cycles the glass
  — anaglyph ↔ ROW-INTERLACED line mode (even physical rows to the left eye,
  odd to the right, both at full colour; a glass press from off puts the
  glasses ON at the new type). `?stereo=i` opens line mode on a fresh link;
  the type persists in `mc-stereo-mode` beside the power. What no browser can
  ship is the shutter half: LCD-shutter glasses need a hardware sync signal a
  page cannot emit — interlace was their software feed, and that part is here;
  the shutter sync itself stays hardware-bound, not a gap of this engine.
- Water is shader waves with self-shadowing, sun-linked sparkle and foam lace
  tracing the shoreline. **CLOSED by #1764 item 4 stage 1:** the depth bands are
  now hard 4-level bands whose palette index marches one level every 6 sim ticks
  (`WAVE_CYCLE`) — the original's 16-colour palette animation walking through the
  wave bands, clocked on sim ticks (determinism intact).
  **CLOSED by #1764 item 4 stage 2:** ground sunk below sea level is diveable —
  where the ground reads below `WATER` the carpet's floor drops to ground+1.6
  (dry ground keeps the old never-below-`WATER`+3 law), `diveOf(gs)` is the pure
  depth readout (never hashed), and while it is > 0 the composite paints the
  underwater view: red-eating blue grade, sim-ticked caustic bands and rising
  bubbles, the sky dome turned to deep water, and `muffleOf` closes the world
  like the veil does. carpetcheck +9 gates (seed-7 dive sweep, dig/dive/muffle/
  determinism/purity, source pins, live shader-mix gate). **CLOSED by #1764 item 4
  stage 3:** the submerged carpet *handles* differently — `DIVE_DRAG = 0.5` halves
  the throttle while `diveOf(gs) > 0` (water is heavy), and the flame books drown:
  `fireball` and `volcano` refuse before cost and cooldown with a `wetFizzle` event
  (mana, cool-down and the world all stay whole — the nomana refusal grammar); the
  same hand lights again the tick you clear the surface, and non-flame magic ignores
  the water. **CLOSED by #1764 item 4 stage 4:** the shapes walk too — `bpos`
  samples an ADVECTED noise field (`WAVE_TRAVEL = {0.026, 0.020}` noise-units
  per sim tick, ≈2.2 × 1.7 u/s NE, the sparkle field's drift family on scale
  0.7), so crest band-edges crawl the sea instead of sitting still while the
  colours cycle; the palette march and hard bands are untouched. Presentation
  only (sim.js never mentions it — the seed stream and stateHash are whole);
  carpetcheck proves it with a JS twin of NOISE_GLSL: exports sane, source
  pins (advected sample, static field banned), churn (every fixed watch point
  crosses levels repeatedly in 60 s — a static field churns 0) and rigid
  travel (the t field is the t=0 field translated exactly, nothing swirls).
  Mutant: static field → churn gate dies. Drift direction is a design choice
  (the original's exact heading is unverifiable here); the magnitude rides the
  same family as the sparkle drift. **CLOSED by #1764 item 4 stage 5:** the sea
  surface seen from below is a ceiling — below the waterline (`under`, a pure
  camera-depth read) the top-side decoration (sky fresnel lift, sparkle, foam
  lace) is gated off and the same advected crest bands re-appear silvered:
  transmitted shafts that track the sun's bearing through the waves, shimmer on
  the shared ripple clock, and a span that fades to deep teal instead of lifting
  to sky fog, so a dive reads as being under a moving sea, not in a blue void.
  Presentation-only (sim.js never learns the camera); carpetcheck proves it with
  source pins (decoration gated, foam banned on the ceiling, sky-fog mix
  replaced) + a JS twin (sun-shaft monotone, silver-over-deep luminance,
  one-minute shimmer range, bounded fade span).
- **CLOSED by #1694:** terrain deformation ripple — craters, RAISE mounds and
  DISSOLVE wounds now unfold over CRUMBLE_T=10 ticks (ease-in collapse,
  ease-out swell, a shockwave rim that settles to exactly zero) with the
  final land provably equal to the old instant machine; the #1646-deferred
  RAISE-mound ripple ships here too.
- **CLOSED by #1764 (stage 5):** aerial perspective — the fog is now a ground-
  hugging haze layer (full density at/below 18u, summits above 74u keep half
  crispness) and climbing the carpet thins the path (air 1.0→0.6), mirrored in
  GLSL constant-for-constant by AIR_GLSL with the horizon fuse kept.
- **CLOSED by #1764 (stage 6):** volumetric cloud bodies — see the stage-6
  section at the end. The dome keeps a thinner veil behind the deck; the
  recirculation wrap means shade-under-body exactness is bounded by the fold
  period (~110 s), and bodies that fold back in arrive over fresh field.

## #1746 item 7 polish (2026-11-06, QA studio): SPATIAL CAST CUE

A rival bolt now lights up the sky WHERE the wizard stands. `castBearing(gs, x, y)`
(sim.js, exported) returns `{ pan, behind }` — a pure read of the cast point against
the carpet's nose, the same discipline as `muffleOf`/`crumbleFeel` (never feeds
`stateHash`). `wizfire` carries the cast point (`x`,`y`, presentation-only like
`lost`). The shell pans the crack by `pan`; a cast from outside the nose
(`behind`) reads longer (0.18s) and softer (0.04). `AudioController.playSweep`
gained an optional trailing `pan` (-1..1): **null keeps the exact old direct
graph**, so no other title's sound changes (opt-in law, same as the amb bus).

Sign basis: the camera's right vector at yaw 0 is +world y
(`renderer.js` fwd = (cos yaw·cosP, −sinP, sin yaw·cosP); right = cross(fwd,up)),
so `pan = sin(rel)` with `rel = atan2(wrapD(dy), wrapD(dx)) − yaw` is +right,
and `behind = cos(rel) < 0`. The bearing wraps the short way across the seam.

carpetcheck +9 gates (#1746 block): event carrier (x/y equal the wizard at the
shot), four cardinal geometries, nose-relative turn, seam wrap, purity
(stateHash immunity), and two source pins (shell routing; the `pan===null`
default-path in AudioController). Mutants to prove on demand: strip x/y from
the push (carrier red), sin→cos (side gates red, ahead/behind survive), drop
the pan arg (shell pin red), pan the null path (default-path pin red).

## #1764 item 7 stage 3 (2026-11-10, QA studio): THE WORLD GETS EARS

The rest of the original's stereo field lands on the `castBearing` the wizfire
already rides (no new geometry, no new law). Panned now: **lightning** (`zap`
keeps its strike point — the crack leans to it, softer when behind, the same
behind-treatment as wizfire); **creature strikes** (`bite`/`rocksling` gained
`x`,`y` at the chomp/throw tick and lean to the attacker); **the chirp of a
chaser that lost you** (`lost` already carried the source position); **the
village** (`ignite`, `villager burn`, `hutDown`, `tribute` — the coin rings at
the hut that pays it); and the **growl bed** — `ambTone` gained an opt-in pan
and the tick-170 growl now comes from the creature that growls, still behind
the veil's low-pass. The carpet's own wind/boost bed stays center ON PURPOSE:
you wear it, the original's wind blew in your ears, not off the landscape.
`AudioController.playTone`/`playNoise`/`ambTone` gained a trailing `pan`
under the same opt-in law as `playSweep`: `null` keeps the exact old direct
graph, so no other title's sound changes.

carpetcheck +8 gates (#1764-7 block): two carriers with bearing signs (the
chomping wolf sits isolated on the right and pans >0.9; the throwing giant
sits ahead-right and pans >0.5 — other monsters park on cooldown so the
caught event is provably the placed one), purity (bearing every monster never
moves `stateHash`), and five source pins (zap routing, bite/sling lean,
growl-bed voice, village four, the chirp, and an opt-in pin counting ALL FOUR
`pan !== null` guards in AudioController — pan the null path and it goes red).
Determinism gates ride along untouched: the x/y adds are presentation-only,
the 60-seed sweep has not been re-run (nothing rule-facing changed).

## #1764 item 7 stage 4 (2026-11-10, QA studio): THE DISTANCE LAW

The stereo field gets its depth half: `castBearing` now also returns `prox`, a
pure distance read (same law as `crumbleFeel`'s prox — never feeds `stateHash`).
Every panned cue's loudness rides it: full volume to `CUE_LOUD_R = 40u` (a
chomp at your hooves must never duck), linear down to `CUE_FLOOR = 0.3` at
`CUE_HEAR_R = 256u` (half the map), pinned at the floor beyond — the horizon
keeps crackling and never mutes: the original was mono, so distance adds depth
to every cue without ever taking away its warning role. Wired at all TEN panned
sites — wizfire, lightning (4 voices), bite, rocksling, the lost-chirp pair,
ignite, villager burn, hut crash + loot coin, tribute coin, and the growl bed
(a far giant rumbles at the floor, one at your back fills it).

Incidental bug found and fixed on the way: the chirp's echo called
`playSweep(f * 0.78, f * 1.1, 0.16, 'triangle', 0.022, 0.13, bl)` — SEVEN args
at a six-param function. Pan silently received `0.13` (a near-center tilt) and
the bearing sat ignored: the echo neither panned nor landed after its first
voice. `playSweep` gained a trailing opt-in `delay` (`t = now + delay` through
the whole graph; `0` keeps the exact old timing for every other title, and a
repo-wide arg-count audit found this site alone); the chirp now passes
`bl.pan, 0.13`.

carpetcheck +9 gates (#1764-7s4 block): flat top, floor at/past half the map
(past it is reachable only on the diagonal — an axis-aligned d > 256 FOLDS at
the seam, and the gate reads that too), linear decay, monotonic sweep,
facing-independence (prox is ONLY distance), seam, purity, the loudness census
(>= 18 `* b*.prox` multiples plus three shape pins), and the delay pin.
Mutants: `CUE_FLOOR -> 1` = floor gates red; fold yaw into prox = facing gate
red; drop one `* .prox` = census red; swap the echo's pan/delay back = echo
pin red.

## #1740 nine worlds + WORLD SELECT (2026-11-06, forge slot b)

- `LEVELS` 3 → 9: named arcs VERDANT ISLES → EMBERWILD → FROSTBOUND → GREENFALL →
  SCORCHED SKY → GLACIER MAW → LIVING MOOR → LAST EMBER → THE LAST SKY; quotas
  115→265, hoards 80→215, wizHp 60→185, pearls 56→92. Sim physics untouched —
  wolves already scaled with `4 + gs.level`, the HUD already read `LEVELS.length`.
- Balance history: the first curve (quotas to 295) stalled seeds 41/54 at world 9
  (all pearls eaten, pouch 0, hoard 260 behind 17 monsters — hoard not cashable at
  0 mana). The economy policy above came out of that; after: **60/60 seeds win all
  nine worlds, slowest 96,571 ticks.**
- Harness: WORLDS section (named table + strict escalation, supply floor
  `pearls*2 + hoard ≥ quota`, QUOTA=world 9, level pins/clamp/determinism, live
  campaign name order, select-zone geometry + cursor wrap, renderer-cycle and
  attract-routing source pins) + real-browser gates (arrows cycle the cursor and
  never start; any-key starts AT the cursor seed-pinned; 390x844 touchscreen
  chevron taps cycle then tap-to-start honors the cursor). carpetcheck: 176/180 —
  the 4 reds are the local degraded-Chrome pixel family (#1622; main's baseline
  emits the identical signatures on this box).
- Mutants (all restored, each caught exactly): freeze the win at level 3 → the
  three progression gates go red, sweep still 60/60 (correct: the mutant wins, it
  just stops early); re-clamp `PAL[Math.min…]` → only the cycle source pin; kill
  selectTap's `next` zone → the geometry gate + both phone tap gates (`sel
  0->0->0`).
- Harness lesson (#1622 box): the pixel gates (sky/texture/same-tick/rotate-hint)
  fail in a RANDOM subset even on untouched main here — run the baseline carpetcheck
  before blaming a pixel-gate failure on your branch. State-based gates held green.

## #1090 polish (2026-10-25, QA)

- Water: two-wave analytic normals with sun-facing self-shadow, sparkle term
  tied to sun angle + ripple slope (palette-cycling's readable cousin), three
  dithered depth bands, foam lace that traces the shore geometry.
- Clouds: a deck of volumetric puff-cluster bodies (#1764 stage 6, see the
  stage-6 section) over two parallax dome layers, with a low-freq cloud shadow
  that drifts over the terrain on the same wind the bodies ride; cool lava
  craters keep an obsidian sheen (specular on scorch);
  dead rubble smoulders (smoke keeps rising long after the burn); hut windows
  flicker warm (negative billboard seed channel drives BILL_FRAG).
- Billboards tilt toward the horizon (`lean` in BILL_VERT) instead of staying
  screen-vertical; the HUD carpet corners squash/lift with bank and a loaded,
  cooled hand shows a ready orb before the cast flash.
- Sound: boom/zap reverb tails (delayed low echoes), a low hum while the vault
  fills, distant monster growls tied to radar proximity.
- World-time determinism: water, lava, clouds, cloud-shadow, particle flicker
  and the bank/sink camera easing all animate on sim ticks, not wall clock —
  so a frozen tick is a pixel-stable frame. This is the load-bearing new
  carpetcheck gate (`same tick renders identical frames`); the second new gate
  is `dead rubble keeps smouldering` (mutant: delete the `hs.dead` smoke
  branch in emitAmbient → red).

## #1637 WATCH seat (2026-11-06, forge slot b)

Y seats the game's OWN autopilot — `autopilot(gs)` in sim.js, the same
closed-loop brain the attract demo flies and that carpetcheck's 60-seed balance
sweep must keep restoring all three worlds with. It re-decides from live state
every tick (targets the nearest pearl/grimoire, homes the wizard, banks when
`bank + mana >= quota`, veils and climbs when hurt), so a watched run is a
real run, not a witness replay.

- Seat/takeover: Y toggles (blips via `utils/watch`); arrows, Shift, Space,
  X/Z, Q, digits and the pad all take over AND still apply — takeover is
  lossless. A stage tap hands back without casting (the wheel is the prize;
  the spell comes with the next tap). `finish()` and `startPlay()` unseat —
  a new run and a death land in your hands. A world CLEAR keeps the pilot
  seated (same sim; the sweep crosses levels the same way).
- Visual honesty: bank, sway, pitch and the boost streak read `eff` — the
  EFFECTIVE inputs — so the picture matches the route the pilot flies, and
  the HUD vault/score move because the sim says so.
- Harness: watchcheck carries the `magic-carpet` pilot at `?seed=7` (pinned).
  Advance signals are prover-only, verified head-to-head against an idle
  carpet on the same seed: idle flies yaw-dead-straight (|Δ| 0.000 over 480
  ticks) and banks nothing, while the pilot shows |Δyaw| ≥ 0.65 within 60
  ticks and banks in the window. Signals: sustained yaw change > 0.12 rad,
  casts, kills, vault movement, or a world clear. Batch-6 source pins sit in
  watchcheck too (seat feeds autopilot, visuals follow eff, unseat at end and
  start, registry WATCH line). The honesty gate moved `/magic-carpet` out of
  the no-guide list; DOS/IF titles stay in it — no solver drives those yet.

## #1764 item 5 stage 6 (2026-11-10, QA studio): VOLUMETRIC CLOUD BODIES

The gap said the clouds were two dome-painted layers: no body, no parallax,
and the drifting ground shadow came from nowhere. The deck is now data-driven
and tied to the shade by algebra:

- `buildCloudCells()` (renderer.js, exported, pure — no RNG/gs/clock) places a
  body wherever the JS twin of the terrain's own `cshade` fbm2 exceeds
  `CLOUD_FIELD.floor` on a jittered 96u lattice (≈ one noise cell of the
  shadow field) inside ±480u. `CLOUD_SCALE`/`CLOUD_DRIFT` are the shadow law's
  constants, now BAKED into the terrain sample site, and
  `CLOUD_WIND = -CLOUD_DRIFT/CLOUD_SCALE` (-0.1455, -0.0818 u/tick, SW) is the
  world velocity that field implies. So `anchor·scale + t·drift` is
  time-invariant: **every body rides over the shade it "casts" — density under
  a body equals the body's density, at every tick**, proven by the JS twin up
  to the recirculation fold (period 110 s; bodies fade to zero alpha in the
  shell fade0..fade1 = 380..470 before they fold, and the mismatched return
  happens off-map/in the haze).
- Each body is a cluster of `CLOUD_FIELD.puffs` camera-facing soft-disc puffs
  (lobed silhouettes, sun-lit: bright rim toward the sun's screen bearing,
  darker bellies, altitude lift), at altitude 112..142u — above every terrain
  top (sim clamps heights at 96u) while the 120u climb ceiling lets the
  carpet graze the underside. Fog rides `aerialG` (the stage-5 law: decks in
  the distance sit in the same haze layer as distant ground), alpha is killed
  by the dive composite (`1 - uSub` — under the sea the ceiling is the sea),
  a 26..74u near-fade keeps a puff from engulfing the camera, and the dome's
  primary painted layer steps back to `domeKeep` 0.45 of its mix so the
  bodies carry the cumulus work. Presentation-only: sim.js never learns any of
  it; the same-tick pixel-stability law holds (drift rides uWorldTime only).

carpetcheck: 10 new Node gates + 2 live (block `#1764-5s6`) — literal pins
(wind = -drift/scale exact, deck altitude band, fold shell order), purity +
determinism of `buildCloudCells`, THE TIE (shade-under-body == density, max
err 1.3e-15 over 96 body·tick pairs), coverage (≥50% map coverage overall;
every strong shade ≥0.62 has a body within 110u — measured 96%/97%), real
parallax from a 60u camera step for EVERY body (min 0.086 rad, dome paint is
0 by construction), fold period, census (terrain site bakes the constants, the
old unstepped `cov * uCloudMix);` is banned, vertex pins for wrap·aerial·dive),
and live: 200 puffs in the GL pass, exact wind·120 travel between live ticks.
Mutants: free `CLOUD_WIND` constant kills the tie; deleting the wrap `mod()`
kills the vertex census; emptying the deck kills count/coverage/parallax.

**Also in this PR — a stage-5 regression found by this PR's battery:**
squash `3cf9dd2` (stage 5) landed `float under = smoothstep(0.0, 1.0, .0 -
uCamPos.y)` — the `${WATER}` interpolation of the view-from-below read was
stripped, so `under` was 0 whenever the eye sat above y=0 (i.e. always — dive
altitudes stay positive), the ceiling branch never ran, and the stage-5 gate
that pins that exact literal has been red on main ever since (static does not
run carpetcheck). Restored `${WATER}.0`; the gate is green again. Lesson for
the lane: re-run the FULL battery after any late string edit — the stage-5
report described a green battery, the committed source had the broken line.

## #1764 item 7 stage 5 (2026-11-10, QA studio): TRUE HRTF

The stereo field stops *tilting* and starts *colouring*. Stages 3–4 leaned each
cue to its side and ducked it with distance, but every one rode an equal-power
`StereoPanner` — a volume split, no head shadow, no pinna cues. Stage 5 swaps the
panning element to a real `PannerNode` with `panningModel: 'HRTF'`: the browser
ships a head-related transfer kernel, so a cue placed on the right is now notched
and delayed exactly the way your right ear hears a sound off to the right.

- `AudioController._panner(pan, t, dest)` (new) is the single element every panned
  cue routes through. `pan === null` → returns null and the caller connects DIRECT
  (the opt-in law from stages 3/4 is untouched — no other title's sound moves).
  Otherwise it builds a `PannerNode`, sets `panningModel: 'HRTF'`, places the
  source on the unit sphere at `az = pan · 1.15` rad (≈ ±66°, full ear at the rail,
  never the 90° HRTF degeneracy), and connects it to the caller's `dest` (the
  destination, or the ambience bus for `ambTone`). If the engine has no
  `PannerNode`, it falls back to the equal-power `StereoPanner` of stages 3/4,
  preserving the old lean; if it has neither, it returns null (direct).
- **It COLOURS only — it never re-attenuates.** `rolloffFactor` is pinned to `0`
  (`distanceModel: 'linear'`, `refDistance: 1`, `maxDistance: 1000` so the model is
  inert). Distance loudness is stage 4's `prox`, already multiplied at every Magic
  Carpet call site; a second distance law in the panner would double-duck far cues.
- The wind/boost bed stays center ON PURPOSE — you wear the carpet, the original's
  wind blew in your ears, not off the landscape.

Verified BEHAVIOURALLY on a mock `AudioContext` (real Web Audio is not in Node —
the mock records every node and connection, so a gate sees the graph the browser
would build, not just the source text): carpetcheck +5 gates (#1764-7s5) — all four
one-shots build EXACTLY ONE `PannerNode` with `panningModel 'HRTF'`; `pan === null`
builds NONE (opt-in); the source lands at the bearing (+pan → +x, −pan → −x,
magnitude monotone, capped at `sin(1.15)`); `rolloffFactor === 0` and the panner
reaches a destination; and the kernel is named with `StereoPanner` kept as the
documented fallback. The HRTF gates assert `panningModel === 'HRTF'` on the created
node by construction — a mutation to `'equalpower'` fails them directly. The
existing stage-3/4 source pins (opt-in signatures, the `* prox` census) are
re-pinned from `createStereoPanner` to the `_panner(pan, …)` call sites; the
index.jsx call sites (pan last, prox×vol) are unchanged. eslint + lint:mario/fps/ai
green, build green, the full Node battery green (#1746 / #1764-7 blocks all pass),
sim hash unmoved (presentation only — nothing rule-facing changed, so the seed sweep
is unchanged).

## #2419 campaign to twenty-seven worlds (2026-11-15, forge slot b): THE FAR COUNTRY

The never-dry stage against this README's oldest unowned gap (#1571 pick, score 2):
the campaign grows from eighteen to **twenty-seven worlds** — the original ran 45.

- Arcs seven to nine keep the house laws: the three-atmosphere cycle (green/ember/
  frost — 27 divides three, so every arc closes on frost), the +15 ramp on
  quota/hoard/wizHp, strict escalation. **Pearls ride +5/world from world 19**:
  the economy policy ("quota well under ~3.5x the pearl yield — the hoard is
  never load-bearing", #1740) outranks the old +4 step; at +4 the tail would
  demand 93% of expected yield where mid-campaign asks 89%.
- Nine named worlds: IRONWOOD, EMBER GULCH, HOARFROST / MOSSVALE, MAGMA WAKE,
  WHITEWALL / HOLLOW GREEN, LAST CINDER, THE FARTHEST SKY — closing each arc on
  the SKY finale pattern (THE LAST SKY → THE ENDLESS SKY → THE FARTHEST SKY).
- The plumbing was already generic: WORLD SELECT, cursor wrap, HUD `WORLD n/27`
  and the attract copy ride `LEVELS.length`; only the title tagline changed.
- Caps ride the campaign: the carpetcheck sweep cap and the DebugKit PROGNOSIS
  budget become `LEVELS.length * 26000` ticks (measured slowest full win
  ~474k at 27 worlds; the old 300k cap is already ~88% consumed by seed 7 at
  18). Balance bar unchanged: **60/60 seeds win all twenty-seven worlds**.
- carpetcheck: campaign gates re-targeted eighteen→twenty-seven (incl. the
  seed-7/seed-88 full clears, live name-order campaign on seed 3, the sweep);
  cursor wrap re-proven generically (±n round-trips + full cycle both
  directions — the old ±18 literals would have *passed wrong* at n=27); two new
  law pins: the arc seven-nine ramp table + SKY trio + cycle closure, and the
  yield cap `quota <= floor(pearls * 3.5)` across all worlds.
- Mutation guide (prove it can fail): drop the last LEVELS entry (THE FARTHEST
  SKY) → the twenty-seven-world table check goes red (26≠27) while the seed-7
  and seed-88 wins stay green — correct, the mutant wins, it just stops early
  (the #1740 precedent; proven 2026-11-15, restored after). Or clamp arc-nine
  pearls back to +4 — the ramp-table pin goes red alone.

## #2427 campaign to forty-five worlds (2026-11-16, forge slot b): THE FINAL SKY

The never-dry stage filed by #2419: the campaign grows from twenty-seven to the
original's full **forty-five worlds** — fifteen arcs of three atmospheres.

- Arcs ten to fifteen keep every house law: the atmosphere cycle (45 ≡ 0 mod 3,
  so every arc still closes on frost), the unbroken +15 ramp on quota/hoard/
  wizHp, pearls +5/world, strict escalation. **The yield law reaches 45 with
  room**: the deepest ask is 805 at 263 pearls = 87.5% of floor(pearls·3.5)=920
  — a *better* margin than mid-campaign's 89%, so no tail re-file was needed.
- Eighteen named worlds in house motif (words reused, full names unique), two
  new SKY closures: GREENVEIL, EMBER REACH, FROSTGATE / IRON MOOR, ASHEN WAKE,
  WHITEFALL / MOSSWOOD, EMBER STORM, THE OUTER SKY / DEEPGREEN, MAGMA FIELD,
  RIME WASTES / THORNVALE, LAST PYRE, SNOWBOUND / GREEN REACH, SCORCHED
  HOLLOW, THE FINAL SKY (the superlative ladder LAST → ENDLESS → FARTHEST →
  OUTER → FINAL).
- Plumbing rode `LEVELS.length` everywhere (select, cursor, HUD, PROGNOSIS);
  the attract copy is updated — and the stale `EIGHTEEN WORLDS · SIX ARCS`
  line #2419 left behind finally follows the campaign.
- **Caps measured, law raised honestly:** the flat factor rides the campaign at
  `CAMPAIGN_CAP = LEVELS.length * 30000` — now exported from sim.js so the
  carpetcheck sweep and the DebugKit PROGNOSIS budget can never drift apart
  again. Fresh 60-seed measurement at 45 worlds: **60/60 win**, slowest seed 36
  at **1,217,880 ticks** — 90% of the new 1.35M cap, but it **exceeds the old
  1.17M** (26k/world, seed 36 alone needed 27,064): deep-arc fights lengthen
  superlinearly (wizHp 725 at the end vs 455), so my first estimate of ~850k
  was low by a quarter and the first README draft quoted the wrong seed (88 was
  *a* slow seed, not the slowest — the single-seed probe lied by omission).
  The sweep is deterministic (seeded RNG, fixed timestep), so headroom here is
  canary-for-rule-changes, not flake insurance.
- carpetcheck: campaign gates re-targeted twenty-seven→forty-five (seed-7/seed-88
  full clears, live name-order campaign, sweep titles); the arc ramp pin widened
  from slice(18,27) to slice(18) — it now proves +15/+5 all the way to world 45
  — and the SKY trio pin became a five-SKY ladder incl. THE OUTER/THE FINAL SKY.
  Cursor wrap stays proven generically (±n round-trips + full cycles both
  directions at n=45, no literals).
- Mutation guide (prove it can fail): drop the last LEVELS entry (THE FINAL
  SKY) → the forty-five-world table check goes red (44≠45) while the seed-7
  and seed-88 wins stay green — the mutant wins early (#1740 precedent). Or
  clamp a deep-arc pearl step back to +4 — the widened ramp pin goes red alone.

## #2449 item 3: DEEP-ARC OFFENSIVE (2026-11-16, QA studio): wizards answer back harder

- Wizard HP climbs +15 a world (arc ramp, #2419) but the wizard's own fire law
  was world-independent: one aimed bolt, every 55 ticks, dmg 6. Deep-arc
  fights therefore ran minutes untouched (issue: quota-805/725 HP worlds).
- New law (`sim.js`, exports `wizFireGap`, `WIZ_DEEP_FROM`, `WIZ_FAN_FROM`,
  `WIZ_FAN_STEP`): the fire gap tightens one tick per world from the deep ramp
  (index 18) to a 40-tick floor; from arc 11 (index 30) the volley is a twin
  fan of ±0.16 rad about the aim line. Worlds 1–18 behave exactly as before.
  Pure level-index arithmetic — no rng draw, so no seed-stream shifts — and
  `wizSlow` still holds the fuse (the 150-tick hold is unchanged).
- Probe traps learned: the wizard ORBITS the tower at radius 34 (`wz.ang`), so
  park the carpet at `tx+40` and re-pin EVERY tick (its own yaw flies it away,
  and a one-shot park reads pd up to 74+drift → late, erratic casts); and
  `gs.events` accumulates — slice it per tick or every later step re-reads the
  first cast as a fresh one.
- carpetcheck: +4 pins — the gap-table law (55 shallow, monotone tightening,
  floor 40 reached by index 33), live single-bolt w1 (@40 fuse, gap 55), live
  twin-fan XLV (@40, gap 40), spread-law (±0.16 exactly). Mutation guide: pin
  `wizFireGap(gs.level)` back to 55 or drop the fan branch → those pins go red
  while shallow-world replay checks stay green. The 60-seed sweep remains the
  margin (all forty-five worlds, all 60 seeds).

## #2449 item 4: ONE LINE THAT WATCHES THE DEMO (2026-11-17, forge a, #2568)

- Attract used to stack NINE rule lines under the title while a live autopilot
  demo flew the real sim behind them — docs/ART.md bar 6 wants "one message at
  a time, cycling"; the wall broke both halves of that sentence.
- New `attract.js` (pure, presentation-only): `attractCaption(ev)` maps sim
  story beats to a single short rule line — `pickup`/`bankIn`/`learn`/`equip`/
  `tribute`/`bite`/`wizfire`/`towerFire`/`rocksling`/`boom`/`absorb`/`stage`/
  `wizGrow`/`sibGrow`/`coven` + `villager`'s grab/convert/settle sub-beats.
  Unknown events caption `null` — never a blank line. Texts ≤44 monospace
  chars so a 390px attract never wraps to two lines (two lines = bar 6 again —
  the gate caught four of my own first drafts over the line; measure, don't
  eyeball).
- `index.jsx` paints one `#mc-attract-cap` line: event beats hold 4 s
  (`CAP_HOLD_MS`); quiet spells cycle five core-rule cadence lines every 3 s
  (`FALLBACK_MS`) — steering, hands+book, forty-five worlds+vault, die-with-
  cargo, fire-breeds-wolves+veil. Every rule the old wall stated survives, now
  one at a time; the `AttractMessage` import is deleted. Captions never reach
  the sim — pinned (attract.js imports nothing from sim.js, sim.js never
  mentions it).
- carpetcheck: +6 Node gates (caption law, distinct ≤44 texts, unknown→null,
  presentation-only pin, wall-deleted pin, MEASURED beat floor: replay
  tickDemo's own cadence — seed 7, resettle 2600, autopilot steering — over 4
  demo worlds and count distinct captioned beats ≥8; measured 17).
  +3 chrome gates: exactly one `#mc-attract-cap` in the attract DOM with the
  wall's `CANNOT CRASH` text absent, the line MOVES across ~6.6 s of sampling
  (beats or cadence both satisfy it), attract unbroken + zero page errors.
- Mutants: `return null` atop `attractCaption` → the measured beat floor goes
  red (0 ≥ 8 fails); injecting a second `#mc-attract-cap` line in the live DOM
  → the one-line count gate red. Restored both after proving.
- Honest remainder: the attract demo never CASTS (the autopilot steers only),
  so spell-only rules — veil immunity, shatter, volcano, dissolve, clone —
  have no event beat; the closest cadence line carries "FIRE BREEDS WOLVES ·
  THE VEIL HIDES YOU". A cast-capable attract demo is the remaining tail of
  this gap.

## #11682 polish (2026-12-26, QA studio): THE TOAST KEEPS ITS TAIL · THE SCORE BED

Two polish items, both audio/presentation — no rule, no sim change.

- **The toast's reserved column.** `say()`'s centred line is canvas; the WATCH
  pill is DOM over it. The toast now reads the pill's `getBoundingClientRect()`
  and maps it into canvas space through the letterbox layout `resize()` stores
  (`layoutRef = {sc, lx, ty}`); when the pill's box overlaps the toast's rows
  (canvas rows ~15..26 under a 9px bold baseline at y=24) the toast reserves
  `W − pillLeft + 6` and centres/shrinks in the remainder (9px down to a 6px
  floor; `avail ≤ 40` keeps the full size rather than render a smudge). The
  measurement is lazy and cached (`pillReserveRef`), re-armed only when the
  layout moves or `screen`/`paused` change the pill's visibility — so the
  60fps draw path pays nothing. Attract keeps its old full-width centre (no
  pill there).
- **The score bed.** `bedStart(lv)` runs on `startPlay` and on every `level`
  event: `startMusic` picks the arc's track — `['sunset', 'breeze', 'star'][⌊lv/3⌋ % 3]`
  — cycling the fifteen arcs the way `renderer.js` cycles its three PALs;
  `setMusicStep(0.24/0.2/0.16 × (1 + min(arc,12)·0.02))` stretches each to slow
  modal steps, deeper arcs wider still. `bedRise()` rides the HUD's own vault
  seg: every seg-up sets the bus 0.55→1.0 with `setMusicLevel` (the house
  precedent, Marble Madness #1758). Every `cast` event calls
  `duckMusic(0.5, 0.22)` so the spell peaks over the bed and it recovers;
  pause drops the bed to 0.18 while the book reads, resume/handleResume
  restore `bedLevelRef.current`. `finish()`, the over→attract paths and
  unmount call `stopMusic()` — the bed never outlives the run.
  (`setMusicLift` is deliberately NOT used: only the ssx* tracks carry `lift`
  arrays; the level/floor API is the portable rise.)
- Proof: `shot.mjs` before/after at 1280×720 (the coven toast's lost tail is
  the whole message, clear of the pill) + 390×844 unchanged; a scratch probe
  (`bedcheck`) on the live page reads the music bus: track `sunset`, stepDur
  0.24, scale 0.55 at start; a synthetic cast dips gain 0.088→0.082 and it
  recovers to 0.088.
