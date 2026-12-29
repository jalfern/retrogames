# WHIP & CANDLE (#7415, slices 1–6; slice 7 #7869; slice 8 #7904, stages 1–3)

**Graymount Keep**, three halls deep — and one hidden room where the clock
pays out. You are the last Vigil-keeper; the
bonewright lit the keep's candles for itself in the Gate Hall, the Iron
Knight guards the Vigil Hall below — and beneath that, past the gallery's
last step, the Ashen Sovereign keeps a vigil of his own in a throne room the
keep forgot. Break the candles, bank the hearts they cough up, and descend:
the keep is a room graph now, and every hall is a decision. Even the last one
leads back — the throne room's dark stair is the keeper's to climb (#8122).

## Look — Graymount Keep (#7548 rule 1)

The title's identity, designed from the original (Castlevania, NES 1986),
not from its siblings:

- **Cold blue-grey stone, not purple-navy.** The 2026-12-14 batch shared a
  dark-navy/purple family. Graymount's masonry sits at hue ≈220°, desaturated:
  mortar `#20242e`, brick body `#3a4150`, highlights to `#5f6a7e`. The
  weathering (chips, soot) stays deterministic — same hashes, new hue.
- **Warm oak, not neon.** The keeper's door is planked oak (the `#7a4a28`
  family) with iron bands — the one warm mass in the Gate Hall, and what the
  torch flames read against. No sunset stripes, no grid, no glow gradients.
- **Two halls, two temperatures.** The Gate Hall (room 0) is the warm hall:
  oak door, torchlight, a faint amber wash over the masonry. The Vigil Hall
  (room 1) is the cold hall: the same stone under a cold blue wash, an
  iron-banded door, bare-stone gallery. Descending should feel like walking
  out of the firelight and into the keep's cold heart.
- **Accents carry meaning, nothing decorative is neon**: flame = fire and
  candle, violet = the curse, red = hearts, bone-white = the dead, iron-grey
  = the Knight, sand-gold + pale glass = the hourglass and spent time (never
  the curse's violet). Charge tiers keep their leather → gold → violet ramp —
  that is gameplay, not decoration.

### Slice-6 addendum — the throne room (revises the page, reason: a third hall)

- **A third temperature: the keep's heart has gone out.** The Gate Hall is
  warm, the Vigil Hall cold — the throne room below is neither: the same
  hue-220 masonry under a near-black ash wash, windowless (it is under the
  keep, not in it). No window may light this room; the only lights are the
  Sovereign's.
- **Two lights, both his.** Curse-violet iron sconces (violet = the curse —
  his flames, his bolts, the glow under the veil's hem) and one pale gold
  reserved for the crown and the win: the emerge column, the bare crown's
  gleam, the gold wash that fills the room as the king crumbles. The
  hourglass keeps its own sand-gold; the crown's gold is brighter and paler,
  and it never appears in the halls.
- **The throne is scenery, the king is the sprite.** A tall stone-and-iron
  seat set in a pointed alcove at his vigil post — the Sovereign steps off
  it to stalk, and the empty throne stays visible behind him. The veiled
  form is a hooded A-line robe with darkness where a face goes; the unveiled
  king is bone-white (the dead), a bare crown, and a tattered hem.
- **The one thing that gets real care: the unfold.** The veil burning away
  into violet sparks, the king rising bare in the pale column — the room's
  whole story in thirty-six ticks.
- **It must not look like** the purple-navy throne rooms of the 2026-12-14
  batch (the look page's standing ban), nor like the Vigil Hall with a boss
  pasted in — it is darker, windowless, and lit only by curse and crown.

### Stage-6 addendum — the throne room's own stone (#8127, revises the page, reason: the sameness pass)

- **A fourth masonry.** The slice-6 page hung the Vigil Hall's brick under an
  ash wash and the room read as that hall with the lights lowered; the sameness
  pass (docs/ART.md Rule 3) cut it its own stone instead — great drafted
  ashlar, joints two pixels deep with a violet cast in every shadow, still
  under the ash wash. The alcove is a built relieving arch (voussoirs down
  both haunches, one keystone with the curse's seam through it), the pillars
  carry hung violet banners the Sovereign's fire burns against, and the floor
  takes a violet cast with the curse's diamond inlay at the march. Draw-only:
  no rule, control or difficulty moves.

### Slice-7 addendum — the clock room (revises the page, reason: a fourth, optional room)

- **A fourth temperature: spent time.** The clock room is neither the warm
  Gate Hall nor the cold Vigil Hall — the same hue-220 masonry under a
  sand-gold wash. The accent law already reserves sand-gold + pale glass for
  the hourglass and spent time, and this room IS spent time: the gold belongs
  to the room's candles, its pendulum bob and its clock bar, and nowhere else
  (never the curse's violet, never the crown's paler gold).
- **The great face is scenery; the pendulum is the room's one moving piece.**
  A stone-ringed dial on the back wall with sand-gold hours and iron hands
  frozen at the room's own hour; under it, a narrow dark case and a pendulum
  swinging on a sine of the tick (deterministic — the sim carries no rng, and
  the paint reads none). The two arches at the room's ends are the doors:
  gold-trimmed, a faint glow breathing inside — the room is a door, and the
  throne's stair arch is a door too (#8122).
- **The gilded candles wear spent time's colors — and spent time's own
  motion** (#7887 item 3): the hall candles' own shape (aura, wax, drips,
  wick) with a sand-gold aura, a gold band and a gilded flame (`gildedFlame`
  in art.js) that BREATHES on the pendulum's slow sine instead of flickering
  nervous like the hall flames — a warm near-white core (`GCORE`) climbs and
  brightens on the inhale, aura and halo share the breath, so the room reads
  as time made visible. A break pays with a chime-burst (`chimeBurst` in
  index.jsx — rising staggered sparks in two octaves of the break's own
  chime, fading near the apex) and the refund named on the banner
  (`+2 SECONDS`) — the heart's +1 shape. The gilded block on the Vigil
  gallery is the
  original's point-block language — stone with gold veins and a shimmer — and
  its breaking leaves the gallery's left end open: an arch down into the
  dark, gold-trimmed, rubble on the sill where the block stood. The open arch
  carries the pendulum's idle micro-swing (#7887 item 6): a faint iron rod and
  a sand-gold glint swinging inside it at the pendulum's own pace (tick·0.045,
  micro-amplitude 0.12 rad), so the keep breathes around the found secret —
  presentation only; the audited sim never learns it happened.
- **The HUD carries the room's own clock**: a sand-gold bar burning down in
  the game's top band with the seconds over it and the five candles left as
  gold pips. The last third escalates so the seal is *felt*, not read: amber
  at 200 ticks, then the alarm red under two minutes — blinking as it burns
  (a cleared clock holds its color, still). The clear toll pays out visibly:
  for two seconds the TIME readout strobes in sand-gold and white with a
  sand-gold sweep drawing out beneath it, so the refund has a body. No foe
  plate: the room holds no foe.

### Slice-8 addendum — the blessed quiver (revises the page, reason: a sub-weapon earned by the clock payout)

- **Steel is the orb's accent: `#c8c8d8` (the `ORB` constant in art.js).**
  The accent law already reserves sand-gold for spent time and violet for the
  curse — a blessed dagger is neither. The quiver's HUD pip and the volley's
  flash wear only this cool steel, the dagger's own iron brightened: never
  sand-gold, never violet, never the heart's red.
- **The banked cross wears the same steel** (stage 2, #7904): the drop, the
  turning flight and the HUD pip are the orb's cool steel with a white
  catch-light — the knight's payout is blessed steel too, never sand-gold,
  never the curse's violet. Its HUD count rides a sub-row under the pip
  (y=19): the strip's width is spent by the room names.
- **The stopwatch wears the same steel** (stage 3, #7904): the sconce, the
  dropped watch and its HUD pip are the orb's cool steel with a crown tell —
  never sand-gold (spent time belongs to the hourglass and the clock room),
  never the curse's violet. Mid-freeze the TIME readout goes pale-steel while
  the world is held.
- **The axe wears the knight's plate** (#8127 stage 4): the drop and the
  flying blade ride the Iron Knight's own plate-tint (`IRON_L`) over a
  wooden haft (`AXE_H`), with the drop's faint catch-light as the cross
  rides — but held apart from the blessed cross's cool steel, so two kinds
  of thrown steel never read alike. Never sand-gold, never the curse's
  violet. Its HUD pip rides the stopwatch's sub-row: the pip at x=148, the
  count beneath at y=19.

### The squat's-lash addendum — two keeper poses (#8070, revises the page, reason: the crouch-whip charges from the crouch)

- **The crouched charge** is the crouch pose mid-wind-up: folded thighs, the
  low torso at −14 and the head at −20 exactly as the stance holds them — the
  keeper never rises to swing. The coil is wound at the **hip** (y≈−11), not
  cocked at the shoulder, and the tier glow (leather → gold → violet, the
  same `TIER_C` ramp) pulses at the hip with it, so the charge reads low and
  the timing stays readable without the HUD.
- **The low sweep** keeps the crouched body and extends the arm at hip
  height (y≈−13); the lash arc rides the floor line at y≈−11 with the same
  tier color, wobble and white crack tip as the standing arc — one pose
  language, two heights. The standing whip's head-height arc is unchanged:
  high targets still belong to the standing keeper.

### The bone-corridor addendum — a fifth, optional room (#8135, revises the page, reason: the graph's next stair)

- **A colder dark: the bone wash.** The corridor is darker than the clock
  room and colder — the same stone under a heavier shadow, with a spent
  bone wash (`#e8e0c8` at a breath of alpha) as the room's own light. The
  trim on both arches is bone, not gold: the corridor's light is the dead's,
  the accent law keeping its color. Two torches hold the dark back a little
  — a concession to the keeper's eyes, never the room's voice.
- **Two arches, one story.** The west arch is the door you came through —
  dark, no glow, it is behind you. The east arch is the way back to the Gate
  Hall — a faint bone glow breathing inside, the room's only living light.
  The bone door in the Gate Hall's west corner stands as a pillar until the
  whip or the steel takes it; what it leaves is an arch with bone light in
  it and rubble at the base — the doorway remembers what broke it.
- **The pillars are architecture, and they answer the whip.** Four bone
  columns stand floor to skull — four courses of bone, rib notches, a small
  skull crown — with a faint shimmer while they stand (the pillar knows the
  lash, the clock block's own law). Broken, they are rubble: the crown on
  its side among the shards, and they STAY broken — a room is a place, not
  a once. The cross passes through them unbroken; they are not scenery to
  be spent, they are the room.
- **The bonewright wears the same plate** as the Gate Hall's — same bone,
  same skull, same walk — and the HUD's bone pips count his body when the
  keeper is down in the corridor. The corridor's own death law shows: his
  reset is his own, a kill stands.

### The morning-star addendum — the whip's upgrade chain (#8127, revises the page, reason: the iron candle pays a longer, faster lash)

- **The iron candle pays a relic.** Breaking the Vigil Hall's iron candle —
  already required to descend — drops a morning-star orb at its west side,
  on the keeper's walk-over path. Walk over it to bank: no score, the relic
  is the prize (the niche's law — drops that pay score are for the ledger's
  economy, this one pays in reach).
- **The chain grows, the bite does not.** With the star banked, every whip
  charge tier fires 12 px longer (`MS_REACH`) and 3 ticks quicker
  (`MS_DUR_CUT`) — reach flows into the hitbox, damage unchanged. The tier
  ordering (26 < 38 < 50) holds in fresh worlds; the ledger's pins (3850 /
  5600) never move — the star pays in reach, never score.
- **The relic survives death.** Unlike the dropped cross, the morning star
  is not cleared on CONTINUE: the candles stay broken for the run, so a
  cleared drop would be an unrecoverable dead end. An orb left on the
  ground likewise stays.
- **Steel, never sand-gold.** The orb and the lash-tip ball wear the ORB
  grey (`#c8c8d8`) with iron flanges — slice 8's accent law. Once banked,
  the keeper's lash ends in a spiked ball in both the standing arc and the
  low sweep.

### Stage-9 addendum — the Sovereign's body language (#8127, revises the page, reason: the landings and the crumble's dust)

- **The landing is heard before it is seen.** Every landing of the Sovereign
  — the fold-away's arrival in the next column of the BOSS_TP table, the
  charge's end against the wall or its own ticks, the bare king's rise into
  phase two — lands with weight: a seven-tick shake, a dead thud of boot on
  stone (`bossland`: noise, a 150→52 Hz triangle, a 78 Hz square), a kick in
  the pad. The dash's launch stays the whoosh (`bossetel`); the landing is
  its answer.
- **The crumble pays dust.** The king comes apart over BOSS_DEAD ticks; ash
  (`#6a6470` / `#8a8490`) drifts off the failing body every fourth tick, and
  when the pile forms (kk 0.8, `deadT` 48) a settling puff rings it low and
  wide. The sprite's own ash and the opening burst are unchanged — the dust
  is the room's breath under them.
- **Presentation only.** Both laws are read by the shell off the sim's own
  state — the transition and the `deadT` it already counts — so the audited
  sim never learns it happened (the clock-voice precedent, #7887 item 1).

### Stage-10 addendum — the keeper's sash (#8127, revises the page, reason: the rule-2 character bar)

- **The hero trails.** ART.md rule 2 — something on the hero trails, sways or
  settles after the motion ends — was the last bar WHIP & CANDLE failed: the
  keeper had poses but nothing that moved after him. Now the belt's back edge
  carries a five-node damped chain (`makeChain`/`stepChain`, the PRINCE's
  sash model): oxblood leather `#8e2430` / `#5c1620`, three pixels at the knot
  beading down to one, drawn behind the body in world space. At idle the
  keep's draught — two slow sines of wind, never a random source — keeps it
  breathing; a walk lays it out behind; the lash throws it back as the body
  snaps (the kick rides `whipT/whipDur`), and damping settles it after.
  A jump, a room change or attract→play re-lays the chain behind him rather
  than letting it whip across the screen.
- **The way back up reads as one.** The Vigil Hall's return gate was a flat
  dark doorway — the eye read a pit. It is now an opening like the keep's
  others: a voussoir ring fanning over the crown, jambs worn pale at the
  foot, and treads *climbing* into the dark whose nosings catch the hall's
  cold air. The arch only reads the graph — what the threshold does is the
  sim's, untouched.
- **Presentation only.** The chain lives in art.js and steps off the sim's
  own fields (`state`, `vx`, `whipT`); the audited sim never learns it
  happened (the clock-voice / boss-juice precedent).

### Stage-11 addendum — air poses and the Sovereign's gather (#8127, revises the page, reason: the rule-2 character bar)

- **The jump gains an arc.** Rule 2 wants jump and land as distinct poses;
  the keeper's air was one static silhouette for the whole jump. Now the
  draw reads `p.vy`: on the rise one knee drives up with the trailing leg
  under, on the fall both legs reach for the floor he is coming down to. The
  landing settles: six beats (`p.landT`, a new sim field) of low brace —
  folded thighs, boots planted wide, the torso at `-14`, arms swung wide to
  steady — and over the last three beats he rises out of the brace into
  idle. `stateHash` hashes neither `landT` nor `vy`, so the audited sim and
  every replay never learn the pose happened.
- **No skid or turn poses, on purpose.** The keeper has no momentum: `vx`
  switches instantly and facing flips on the tick, so a skid pose would
  invent physics the sim does not have. The air family is the faithful
  rule-2 gap; the sash (stage 10) is the trailing element.
- **The Sovereign's volley telegraphs.** The sim always promised "volley
  windup — hood falls back" and drew nothing: the windup rendered the same
  standing silhouette as the stalk, crown on top of the hood. Now, through
  `windup`, the hood falls back off the head over the first ten ticks —
  thrown back and up, back edge in shadow, hem trailing — baring the crown
  and the face's dark, while a violet curse-glow gathers at the leading
  hand and grows with `stateT / BOSS_WINDUP` until the bolts leave on ticks
  16 and 22. The phase-2 dash windup gathers the same glow over
  `BOSS_DASH_WINDUP` on top of the lean it already had.
- **Presentation only, once more.** The hood shift and the glow live in
  `drawFigure` behind new `wind` / `charge` parameters that default to 0, so
  the emerge and unveil paths draw exactly what they drew before.

### Stage-12 addendum — the Vigil Hall's own stone (#8127, revises the page, reason: the sameness pass)

- **A fifth masonry.** The sameness pass (docs/ART.md Rule 3) had given the
  throne its drafted ashlar (stage 6) and the clock and corridor their washes,
  but the Vigil Hall still wore the Gate Hall's brick under a cold wash — and
  the two halls are the pair the keeper walks back-to-back through the
  descent, the one comparison the player always makes. The Vigil now cuts its
  own stone: tall narrow gothic panels, vertical joints running the full
  course, every fourth column a lighter quoin strip (the long-and-short
  rhythm of a watch-hall wall cut for height, not width), cooler and deeper
  in the joint than the Gate's warm small brick.
- **Moon, not fire, is this hall's light.** The Gate Hall answers with torch
  pools; the Vigil answers with two pale moon shafts falling from its windows
  to the gallery shelf and pooling on the shelf's lip — the keep keeps watch
  by moon. The shafts are light over the hall's own cold wash, no new accent:
  the accent law is untouched.
- **Draw-only.** No rule, control, difficulty or hash moves; the gallery,
  stair strip, door and candles draw exactly as before.

### Stage-13 addendum — the Vigil stone bonds (#9208, revises the page, reason: the sameness pass)

- **The unbonded grid failed the contact sheet.** Stage 12 cut the Vigil's
  stone as tall narrow panels with vertical joints running the full course;
  on a seven-cell sheet the hall read as ~80% grey-blue grid — every joint
  unbroken, every slab its own three-tone lottery, the field salting-and-
  peppering into noise where every neighbour cell had depth layers. The wall
  now cuts in 18x10 courses, each course shifted half a pitch so no joint
  runs the field; tone moves in slow four-step bands with at most one step
  of weathering per block, so the field reads as cut stone lit from one side.
- **The quoin bays survive, shifted with the bond.** The long-and-short
  rhythm stays — every fourth bay a step lighter — but its edges stagger
  with the courses instead of ruling the field.
- **Two mouldings give the field its architecture:** a string course under
  the windows (lit nose, face, shadowed soffit) and a cap-lit dado at the
  play line over a recessed dark base; a soft base shadow deepens the
  wall/floor seam so the floor reads as its own stone, not the wall's feet.
- **Draw-only.** No rule, control, difficulty or hash moves; the gallery,
  stair strip, door, moon shafts and candles draw exactly as before. The
  cold hue-220 family, the deep joints and the moon-not-fire light law are
  untouched.

### The demon addendum — the demon beneath the crown (#8629, revises the page, reason: the king was a vessel)

- **The wash is interrupted.** The stage's one cared-for moment: when the
  unveiled king's last hp falls, the pale-gold win wash that should end the
  run gutters out — the shaft dies, violet embers fall INWARD to the crown's
  ash (fourteen particles, their radius shrinking with the beat, one
  pale-gold point at the heart of the gathering), and the king's figure
  thins into the gathering. Forty-eight beats of converge, then fifty-six
  of rise: the column is FIRE now — the look page's flame law (the torch's
  own `FLAME_A/B/C` family) replaces the king's pale light, white-hot core
  and a pool laid on the throne's base — and the demon rises through it,
  the crown fused between the horns catching the light last.
- **The crown never dims.** The king's crown gleams only while bare
  (`BOSS_EXPOSED`) — the demon's is fused between the horns and it never
  dims: there is no hood left to hide it and no weak point left to guard.
  The vulnerability inversion is drawn as a law of the crown itself.
- **Fire is his light.** The curse's violet is gone from the demon: the
  sockets burn `FLAME_C` with `FLAME_A` cores, the hem's underglow is
  flame, and the volley's charge gathers at the leading hand in flame —
  the white-hot heart reading before the release (#8127 rule 2's law, the
  demon's own color). The flame rides the curse bolts' own list and
  hitbox (±4, ±3), drawn in the flame family: glow, body, hot center.
- **The fold is dark, not light.** The king folds away INTO the shaft; the
  demon sinks into his own shadow — no shaft, the figure sinking and
  thinning while the alcove's dark closes back over the throne. The rise
  is fire; the fold is dark; the two forms' teleports read apart by design.
- **The crumble keeps the ending.** The demon comes apart as the king did —
  ash over `BOSS_DEAD` beats, the crown outliving him on the pile under the
  wash — bone where the king had bone, the robe's deeper ash
  (`#2a2038`/`#161020`, horns `#181226`) where he had robe, and a few
  flame embers riding his ash because fire was his light. The gold wash and
  the win are unchanged: `gs.end.reason === 'sovereign'`.
- **The HUD burns.** The demon's pips are flame (`#f85800`), seven of them —
  the name steps left with the longer row. The landing chain gains
  `rise→stalk`: the demon's rise into the third form lands with the same
  weight as the king's (shake, thud, pad kick).

### The cathedral-top addendum — the keep's first open sky (#8629 stage 2, revises the page, reason: the original's final arena)

- **A fifth masonry — moon-bleached.** The keep's stone law gives every hall
  its own cut (the Gate's brick, the Vigil's cold ashlar, the throne's drafted
  ashlar, the clock and corridor their washes); the top gets the keep's oldest
  stone, worn by a century of open sky: the same hue-220 family run PALE and
  cool — `#525c70` body under `#68738a` highlights over `#2b3140` mortar —
  lighter than the Vigil's cold cut, the moon having leached it. Weathering is
  deterministic (the masonry's own hash), but the wash is the moon's, not a
  torch's: no amber anywhere on the stone.
- **The first open sky.** Every hall before this one is roofed; the top is not.
  The upper two thirds of the room is `NIGHT` (`#0a0e20`) — the window night
  opened whole — with the keep's deterministic star field (sparse `MOON`-tinted
  points, never a twinkle: the sky is stone-cold, not festive) and ONE full
  moon high east, `MOON` (`#c8d4e8`) with a paler limb. The moon is the room's
  light: a pale wash over the stone, the reason the masonry reads bleached.
- **The rose window.** Center-rear above the throne, the keep's first round
  window: amber-gold glass (`#c89038` body, `#f0c060` petals) in `STONE_D`
  tracery, moonlight bleeding through it as a faint pale halo — NOT the
  purple-navy of the standing ban, NOT stained saints: geometric petals only,
  the keep's own geometry. It is the top's one warm note, and it is cold gold
  (moonlit amber), never flame.
- **The empty throne.** The original's final arena is bare — the throne at the
  very top is the goal. Ours stands center on a low three-step dais: a plain
  stone seat, NO alcove (the sky is its alcove), NO iron — the throne room's
  throne is stone-and-iron in a pointed alcove and the sameness ban keeps the
  two apart; this one is weathered stone alone, moonlit, and it is EMPTY. The
  Sovereign reigned below; the demon rose below; our king was never the
  original's lord. The silence IS the stage. Scenery only — no score, no
  interaction, the niche's law.
- **The heads are carved stone come unliving.** The original's flying heads are
  its own; ours are the keep's masonry language made mobile: a pale marble
  visage (`#8a94a8` face, `#5f6a7e` shadow) the size of the keep's skulls, two
  or three serpent locks of procedural curve writhing above (the two frames
  are the locks' two poses), and the eye sockets hold the curse's single ember
  (`CURSE` `#a058e0`, one pixel of glow each) — the only curse-color on the
  top, and it is the heads', never the throne's. They read as architecture
  first, foe second: the keep's own stone, unliving, guarding its own summit.
- **The candles are the keep's own.** Three vigil candles float at head height
  (the Gate Hall's candle law, `y=176`), wax and flame in the keep's candle
  language — the only warm lights on the top, against the moon's pale. Their
  flames flicker (the flame law); their light is the room's hearth.
- **It must not look like** the throne room with the sky let in (the sameness
  ban, twice over: the violet sconces and the drafted ashlar stay below), nor
  the Vigil Hall with its ceiling torn off (the Vigil's gallery and stair strip
  have no counterpart up here — the top is one open floor, two arches, a
  window and a throne). The comparison the player always makes — Vigil below,
  top above — reads as descent into a keep and ascent above it: the keep goes
  both ways.

### The roost addendum — the Gate Hall's first wing (#12312, revises the page, reason: the keep's first foe from above)

- **Charcoal over grey — the keep's only foe that comes from above.** Every
  foe before this one walks the floor or rides a road; the bat HANGS. Its
  body is charcoal (`#33333e`) under grey membrane (`#5a5a6c`, shadow
  `#42424e`) — flesh and wing, never the heads' pale marble (the top's stone
  law stays above), never curse-violet (the iron's law stays in the Vigil),
  never flame amber. One red eye (`#d04848`) — the only red on the hall's
  floor, and it reads at a distance: the coil is the tell.
- **Perched, it is a hanging teardrop.** Ear tufts over folded wings, a
  shoulder-and-head block, hanging feet — and it breathes on the torch sine
  (`sin(tick*0.05)`), the same sway the hall's light carries. The stillness
  IS the read: a perched bat does nothing until the lash cracks under it.
- **In the air, the membrane flaps on its own clock** (`sin(t*0.5)` — one
  wing up as the other folds): dive, hover and climb share the one wing
  language, so the swoop reads as one creature at three speeds. The gather
  is slow (52 ticks) — the wings beat over a coil that never moved; the
  patience is the law's, made visible.
- **The dead swoop tumbles** — listed by its own fall
  (`rotate((GROUND_Y - y)*0.12)`), wings folded — and lands as a fading pile
  of wing-dust (membrane shadow over body), the skeleton's crumble language
  translated for wings.
- **It must not look like** the cursed heads (pale marble architecture of
  the top — the bat is charcoal flesh of the Gate Hall), nor a bird (no beak,
  no hop — the hang, the fold and the flap are the bat's own three poses).

## Engine notes

- **256×240**, drawn at the original's resolution with
  `imageSmoothingEnabled = false`. Palette and sprites are procedural
  (`art.js`) — stone courses with deterministic weathering, arched windows,
  torches, the stair strip, the gallery, and a 5×5 font of our own glyphs.
- **Pure sim** (`sim.js`): deterministic, no `Math.random`, fixed timestep
  (`FIXED_DT = 1000/60`). Every rule is audited by
  `scripts/whipcandlecheck.mjs` (`npm run whipcandlecheck`, Node-only), and
  `--mutate` plants sixty-four sim mutants the audits must kill.
- **The wall law is absolute** — the keeper is clamped to the hall's band
  (`WALL_L + 7` … `WALL_R − 7`) on every path that moves him: the walk, the
  air and the hurt stagger alike. A blow never carries him through stone or
  off the 256 px canvas (#8708 — the stagger used to `return` before the
  clamp, so an 18-tick knockback at `vx ±1.5` hurled him off-screen and
  snapped him back when it ended). The death fall is the one exception: the
  body drops as it lists. The audit staggers him into each wall to pin it.
- **The whip** is the whole game: tap = 26px lash, hold ≥14 ticks = 38px,
  hold ≥32 = 50px full charge (`WHIP_TIERS`). Charging is a state — you
  cannot walk while wound up, and the release commits. Charge glows by tier
  (leather → gold → violet) so the timing is readable without the HUD.
- **The squat's lash** (#8070): ↓+A at 0 hearts on the floor charges from
  the crouch — `p.low` holds the stance through the wind-up, the release
  hands it to `p.whipLow`, and `whipRect`'s band drops from `y-32` to
  `y-16`: the sweep takes floor-standing foes and cannot reach the candle,
  the niches or the Sovereign's crown (the robed body still rings). Same
  tiers, same reach, same damage; ↓ held at the sweep's end is the crouch
  again. The flags reset on every full-reset path, and the autopilot never
  crouch-whips — the ledger hash is untouched.
- **The heart is ammo, not a heal** — banked hearts are score and the keep's
  economy; HP only ever goes down, a life is spent, or meat restores it
  (#12323: every fourth coin-wage turns to meat — the walk-over pays 4
  blood, half the bar, never score). ↓+A spends one of
  them as a thrown dagger (1 damage, flat at `DAGGER_VX`, one hall deep). A
  drop is room-
  locked: a heart left behind waits in its hall (`h.room === gs.room`), the
  check pins both halves.
- **The rooms**: Gate Hall (candle, ledge, bonewright), Vigil Hall (stair
  strip, gallery with the iron candle, Iron Knight) and the throne room
  (room 2). Hold the direction at a hall's edge to descend / return
  (`DESCEND_R0_X`, `DESCEND_R1_X`); the swap happens mid-transition, the
  clock runs, the world holds its breath. The throne room is **hidden**: the
  iron candle on the gallery must be broken first, then hold right at the
  hall's right edge (`DESCEND_R2_X`) — plain wall without it, the audit knows.
  The way back up is the dark stair at the throne room's left edge
  (`RETURN_R2_X`, hold left): it lands at the Vigil Hall's right edge
  (`ROOM1_R2_RETURN_X`), six past the hidden stair's own edge — the mirror of
  `ROOM0_RETURN_X` (#8122). Retreat mid-crumble freezes the crumble (the foe
  law) and the win stands on return.
- **The stair is a law, not a texture**: the 45° strip is grabbable only on
  an edge-press of ↑ while inside the grab band (`STAIR_GRAB` above the feet,
  `STAIR_BASE_X..STAIR_TOP_X`), climbed slowly at `STAIR_SPEED` on both axes,
  ↓ walks back down. You cannot whip mid-climb — the genre's rule.
- **The foes keep their distance laws**: the bonewright crowds and throws
  axes (`SKEL_*`); the Iron Knight (`KNIGHT_*`) throws a low arc at a keeper
  on his own floor and a **high arc** (`KNIGHT_ARC_HIGH`) at one above him —
  the gallery is not safe, it is only safer. Neither throws point-blank; the
  arc needs room, and that stance is what the autopilot's charge gate reads.
- **The roost's law (#12312)** — the Gate Hall's bat is the keep's first foe
  that comes from above, and the first that reads the lash: perched at
  (`BAT_PERCH` 120, 88) over the open floor, it wakes ONLY on a release of
  the lash under its own column (`BAT_TRIGGER_X` 16, cooldown spent) — a
  walking keeper never wakes it, and a lash from outside the column reads
  nothing. The **dive** (`BAT_DIVE_TICKS` 52) gathers down the wake column to
  the lash's own band (`BAT_BAND_Y` = head height) on a slow k² ease — slow
  enough that a slash released on the wake never lands on the body — and the
  **bite counts only on a COMMITTED keeper** (idle, crouch, charge, whip,
  throw): a keeper walking out of the column walks out clean, which is the
  read the screech gives. The **hover** (`BAT_HOVER_TICKS` 24) is the cut-down
  window — the body circles at the band, no contact, and the lash's band or
  the dagger's low line fells it (one heart's worth of wing: +250, the kill,
  a coin where it falls like any fall). The **climb** (`BAT_CLIMB_TICKS` 30)
  carries it home; the cooldown (`BAT_COOLDOWN` 240) is the roost's rest. The
  watch holds the swoop dead still and the glass halves it (the hall's own
  laws — the swoop is in the hall). Death resets the roost on its own feet
  (the cooldown cleans) and a kill stands. The proof autopilot never wakes
  it — its fight column (x≈88) stands 32 px from the roost, outside the
  trigger — so the 3850 ledger never moves; the witness is whipcandlecheck's
  roost audit and two mutants (the wake never fires; the hover never holds).
- **The Ashen Sovereign — the king's two forms, one law: the crown is the
  only weak point.** Steel on the robed body rings (clang, no toll); the
  crown pays
  only while it is bare — `BOSS_EXPOSED` = {emerge, windup, windup2,
  recover2}, one set read by whip, dagger and audit alike. Veiled (3 hp) he
  stalks at `BOSS_STALK`, folds away along the fixed `BOSS_TP` table every
  `BOSS_TELEPORT` ticks, and volleys two flat curse bolts (`BOLT_VX` 2.6,
  fired at the keeper's height when fired — never where he lands) gated on
  `adx ≥ 56`. Bare the king (5 hp) and the charge enters: windup 22 ticks
  (the lean locks `dashDir` = facing), dash 26 ticks at `BOSS_DASH_VX` 2.1 —
  **54.6 px, it passes through the keeper and ends 20–34 px past him, inside
  the crown-tap band**; that geometry is the whole fight (the old 88 px dash
  made `recover2` geometrically untappable: 46 windows, 3 taps). Contact
  bites at `adx < 13 && |dy| < 20`, exempting vanish / unveil / emerge's
  first 8 ticks (`BOSS_EMERGE_GRACE`). Fall him and the crumble runs
  `BOSS_DEAD + WIN_HOLD` (120) before the win — ledger +2000, reason
  `sovereign`.
- **The demon beneath the crown — the third form, the law inverted**
  (#8629, stage 1). The king was a vessel: when his last hp falls the
  pale-gold win wash is **interrupted** — `converge` (48 ticks, the curse
  gathers on the crown's ash) then `rise` (56 ticks, the true form rises
  through a fire column) — and the demon stands at `BOSS_HP_DEMON` 7. His
  laws: **every part tolls** — `bossSteel` reads the inversion, one answer
  for whip, dagger, cross, axe and flask alike, and the clang never sounds
  again (the king's hood law is untouched in phases 1–2); the stalk is
  `BOSS_DEMON_STALK` 0.8 — faster than the king's 0.7, slower than the
  keeper's walk 0.9, so the proof's band stays a band the keeper can hold;
  the fold-away lands on the **same** fixed `BOSS_TP` table, never a
  coin-flip; and at range (`adx ≥ 56` — the king's close-window law kept:
  no volley when the keeper stands near) he answers with a **triple flame
  volley**: three beats (8/13/18 of the 24-tick windup) but **aimed once** —
  the first flame sets the line (`aimY`, the keeper's column and height at
  the first beat, the pair's own "where he stood" law), the other two
  inherit it, at `FIRE_VX` 3.0 — so ONE jump carries the whole volley (a
  flame re-aimed at the keeper's current height would find him in the air
  over the first: the volley is a unit, not three duels). No dash — the
  charge was the king's. Contact bites as every foe's, the held-breath
  forms (converge / rise) joining vanish / unveil in the exemption. His
  fall is the win: the same crumble, the same ledger (+2000), the same
  reason `sovereign` — the demon IS the Sovereign's true form. The
  autopilot's proof clears him (whipcandlecheck 3: the run wins in ~5700
  ticks at three lives, the demon phase taking zero hits) — the plan's
  throne tactics gain the volley's `recover` as a tap window, the same
  ≤ 8 beats the king's recoil keeps.
- **The hourglass slows time** (slice 5): a cracked sconce on the Gate Hall
  ledge (`NICHE`) hides one charge per run; any whip tier or dagger breaks it
  and the glass drops like any drop (room-locked, same pickup promise). B
  on the ground with a charge in hand **flips** it (an empty hand jumps —
  the glass never eats the jump) — no jump, and
  `hallHold(gs)` (one expression) gates the torch clock, `stepFoes` and
  `stepProjectiles` to every other tick for `GLASS_TICKS` (420 ≈ 7 world
  seconds). The keeper and his own daggers never slow — the glass is his to
  spend, not the world's. `slowT` counts real ticks, so it expires through
  death and transitions; the niche stays broken across respawn, and continue
  clears a dropped glass but keeps the banked charge. No score for scenery —
  the glass is the prize.
- **The clock room is the timing bonus** (slice 7, #7869): a gilded block set in the Vigil Hall's gallery at the throw line (just right of the stair head) — any lash tier or a dagger breaks it, no score for scenery (the niche's law), and the broken block leaves the gallery's left end open (hold left there, on the gallery, to enter — a plain edge without it, the audit knows). Inside, the room runs its own `CLOCK_TICKS` (600 ≈ 10 world seconds) countdown that burns only while the keeper stands in it and slows through `hallHold` like every hall clock — the slice-5 glass finally has somewhere to spend itself (a flip inside stretches the budget by ~210 real ticks). Five gilded time-candles: each pays `CLOCK_CANDLE_SCORE` (150) and buys `CLOCK_REFUND` (120) ticks of the room clock back (capped); the fifth clears the room and **the clock pays out** — `CLOCK_CLEAR_SCORE` (1000) and `CLOCK_CLEAR_TIME` (1800 = 30 s) of torch-clock, capped at `TIME_LIMIT`: the one refund of time in the run. No hearts in the room — the keep's economy stays the keep's. Cleared OR expired (`clock.done`), the door seals for the run; expiry spits the keeper back to the gallery with no payout. The room holds no foe (the throne does not act across the wall, and no steel reaches it from inside — both audited); the way back is a door (hold right at x ≥ `CLOCK_EXIT_X`). Death inside respawns in it with the clock refilled and the candles still broken. The proof autopilot never enters — its ledger (3850) is untouched, the throne room's own precedent. The attract demo runs a **variant**, `plan(gs, 1)` (#7887 item 7): the same autopilot with the detour — after the iron heart is banked, turn into the gilded block, break it, hold left through the doorway, clear the room (the fifth candle's payout seals the door, so the walk out is the walk out) and rejoin the standard plan — so the attract shows players the secret while the ledger never moves. The slash law applies inside: the keeper faces where he walks, and the door lands him facing west, so the variant turns into every lash. The witness is whipcandlecheck 3b: the variant run is won, rooms {0,1,3,2}, 5/5 candles, ledger exactly 5600 (3850 + 750 + 1000), the same hearts and kills as the proof.
- **The clock payout arms the quiver** (slice 8, #7904): clearing the clock
  room sets `gs.orb` to `ORB_VOLLEYS` (5) blessings. A ↓+A with charges left
  spends one heart **and one charge** and throws a **three-dagger volley** —
  three flat parallel blades at y−4 / y / y+4 (`ORB_VOLLEY_DY`), all at
  `DAGGER_VX`, no arc, no `vy` field (zero physics change). The volley band is
  up to 3 damage per pass: the bonewright (3 hp) falls to one throw, the Iron
  Knight (4 hp) needs two. The blessing survives death and CONTINUE (the
  banked glass's own law); a lost race arms nothing. The autopilot never
  enters the clock room, so the ledger run still shows `orb === 0` — the pin
  is in the check.
- **The knight drops the cross** (#7904 stage 2): the Iron Knight's death
  branch drops `gs.crossdrop` where he falls (`FOES.knight.crossDrop`) — it
  falls, lands at `GROUND_Y - 5` and is room-locked like every drop (it
  survives respawn; CONTINUE clears it, the glass's own law). Catch it and
  `gs.cross` banks `CROSS_CHARGES` (3) — no score, the glass's pickup law.
  **↑+A hurls it** (grounded, hearts > 0, charges > 0, none in flight — the
  stair strip still mounts on ↑+A, the strip's branch comes first): one heart
  **and one charge** per volley (`throwCross`, the body locks 'throw'). The
  flight law: `CROSS_VX` 3.4 out, decelerating `CROSS_DECEL` 0.1 a tick,
  turned at the walls (`WALL_L+6` / `WALL_R−6`, rebound at half speed), and
  **home** — it vanishes when its velocity has flipped and it is within 3 px
  of where it left (`x0`), or after `CROSS_TIMEOUT` (240) ticks. Empirically
  a clean throw out-and-back is **66 ticks** (the check pins the literal).
  One strike per leg (`hitOut` / `hitBack`), the dagger's hitbox (±4/±3), 1
  damage, knockback along the flight; in the throne room the exposed crown
  pays per leg and the robed body rings clang per leg. Scenery (candle,
  niche, gilded block, time-candles) breaks **without spending** — the cross
  passes through. The glass never slows it (`hallHold` gates foes and
  projectiles only — `stepDaggers`' own law). The autopilot never uses
  ↑+A, so the ledger run's `stats.crosses` stays 0 — the pin is in the check.
- **The stopwatch stops the world** (#7904 stage 3): a second cracked sconce
  on the Vigil Hall's east gallery (`STOP_NICHE`, past the iron candle and the
  gilded block, left of the hidden stair) hides the watch — any lash tier or a
  dagger breaks it, the watch drops like every drop (room-locked, same pickup
  promise) and catching it banks `STOP_CHARGES` (3), no score. ↑+B on the
  ground with a charge in hand and hearts to spend **raises it**: one heart and
  one charge become `STOP_TICKS` (300 ≈ 5 world-seconds) of frozen world, the
  body locking the raise-pose as the dagger's throw does. One freeze at a time,
  and the branch order is the utility hand's law — ↑+B is the watch, B alone
  stays the flip/jump; the watch never eats either. The frozen world: **living**
  foes hold (a crumble already begun keeps falling — the dead do not rise), axes
  in the air hang, **both clocks freeze** ("a running watch stops it dead" — the
  room clock pauses with the torch clock), but the Sovereign never holds (the
  source's boss law) and his bolts keep flying; the keeper himself never holds —
  he walks, whips, jumps and throws inside his own stop. The freeze counts in
  real ticks — death and the descent do not pause it — and CONTINUE keeps the
  banked charges but clears the dropped watch and any running freeze. The
  autopilot never raises it, so the ledger run's `stats.stops` stays 0 — the pin
  is in the check.
- **The knight drops the axe** (#8127 stage 4): the Iron Knight's death
  branch drops `gs.axedrop` nine px west of where he falls
  (`FOES.knight.axeDrop`) — the cross's own floor law: it lands at
  `GROUND_Y - 5`, room-locked, and CONTINUE clears it. Catch it and
  `gs.axe` banks `AXE_CHARGES` (3) — no score, the glass's pickup law.
  **↓+B hurls it** (grounded, hearts > 0, charges > 0, none in flight —
  the utility hand's law again: ↑+B is the watch, ↓+B is the axe, then the
  flip, then the jump): one heart **and one charge** per volley
  (`throwAxe`, the body locks 'throw' as the cross's does). The flight
  law: `PAXE_VX` 2.2 out, `PAXE_VY` −3.2, `PAXE_GRAV` (0.15) pulling it
  down, spin 0.25 a tick — an arc, not a boomerang: the walls kill it
  silently (`WALL_L−6` / `WALL_R+6`) and the ground takes it (it sticks,
  then `axegone`). The dagger's own law on what it meets: the clock room's
  gilded candles break for +150, the skeleton pays one hurt, the robed
  body rings clang (no toll), the bare crown pays when exposed. The glass
  never slows it and the watch never holds it — the flight is the same 50
  ticks under both. CONTINUE keeps the banked charges but clears the drop
  and any axe in flight. The autopilot walks over the drop and banks it
  silently — `stats.axes` stays 0 and the 3850 ledger never moves. The
  witness is whipcandlecheck section 19 — ten scenarios (19a–19j) across
  the payout, the hurl, the stick, the walls, the two clocks, the toll,
  the throne, the gate and CONTINUE.
- **The bone corridor is the deeper keep's first stair** (#8135): the Gate
  Hall's west corner holds a bone pillar (`BONE_DOOR_X` 22) — any whip tier
  or a dagger breaks it, no score for scenery (the clock block's own law),
  and holding left at the doorway (x ≤ `CORRIDOR_DOOR_X` 24) with the door
  broken slips into room 4, landing by its west wall (`ROOM4_SPAWN_X` 30).
  Inside: four floor-standing bone pillars (`CORRIDOR_PILLAR_XS`
  70/110/150/190) — each pays `CORRIDOR_PILLAR_SCORE` (150) to whip or
  steel alike, and they stay broken (a room is a place, not a once); the
  fourth's absence pays the keep's ammo cache once — `CORRIDOR_CLEAR_SCORE`
  (1000) and `CORRIDOR_CLEAR_HEARTS` (4) of dagger steel (`corridor.paid`
  latch; the clock room pays time, the corridor pays ammo). A bonewright
  (`corridorFoe`, the `FOES.skel` shape, +500) guards the middle at
  `CORRIDOR_FOE_X` 128 — the room steps him like any hall, and his death law
  is his own: dying in the corridor resets HIM (post, hp, walk), a kill
  stands, the broken pillars stay broken. His fall pays the **ancestral
  bell** in place of a coin (stage 5 of #8127) — +1000 of score waiting in
  the corridor no plan ever enters. The way back is a door (hold right
  at x ≥ `ROOM4_EXIT_X` 226) and it lands at the Gate Hall's WEST end
  (`SPAWN_X` 28) — the door you came through, not the east edge. The pillars
  are architecture: the cross passes through them unbroken while still
  striking the foe (one strike per leg), the dagger spends itself on them
  like the clock candles. NO plan enters — not the proof's, not the demo's
  (`plan` returns its empty hand in room 4): the 3850/5600 ledgers never
  move, the clock room's precedent doubled. The witness is whipcandlecheck
  section 18 — twenty-three literal pins across the door, the pillars, the
  cache, the guard, the return, the exclusion and the cross's law.
- **The cathedral top is the keep's first open sky** (#8629 stage 2): the
  ascent above the Vigil gallery's east end — hold ↑ **alone** there (on the
  gallery, `p.x ≥ ASCEND_R5_X` 228) and the climb begins; up+A/B stays the
  utility hand's (the cross, the watch), and the descend gate's idle/walk
  state keeps the throw's own pose from ever doubling as a climb (the audit
  holds ↑+A through the whole throw pose, then past it). It lands by the west
  arch (`ROOM5_SPAWN_X` 30); the way back is a door (hold left at
  `ROOM5_EXIT_X` 24), landing back ON the gallery facing west
  (`ROOM1_R5_RETURN_X` 228) — the clock room's and corridor's own law, not a
  one-way. The room is the original's final arena made the keep's: two carved
  stone heads (`gs.gorgons`, posts `GORGON_START_XS` 60/196, `GORGON_*`) ride
  **fixed sine roads** — `y = GORGON_Y (165) + GORGON_AMP (30)·sin(phase +
  x·GORGON_K (0.05))`, drifting `GORGON_VX` (0.8) a beat, ping-pong at the
  walls — never a coin-flip (the sim carries no rng); the road troughs through
  the whip's own band, so the timing IS the fight, and it dips through the
  candles' band too — a dipping head shields the candle, head-first in every
  check (the timed risk). Each head is `GORGON_HP` (2), pays `GORGON_SCORE`
  (200) and bites on contact as every foe's. **Everything answers it** — the
  whip and the dagger, the cross (one strike per leg), the axe, the flask and
  the flame pillar all run through `gorgonHit`/`hitGorgon`: one head per beat,
  and the **stun window** (`GORGON_HURT` 10, state 'hurt') is the uniform
  immunity — a stunned head spends no steel, so no path keeps its own
  bookkeeping and no beat double-dips a head; the head's own coordinates ride
  the `hurt` / `gorgondead` events (room 5 has no hall foe to stand in for the
  burst). The three vigil candles (`APEX_CANDLE_XS` 64/128/192,
  `APEX_CANDLE_Y` 176) answer steel like every candle in the keep — the
  dagger, axe and flask spent on the break, the cross breaks-and-passes — and
  all three broken pays the keep's last hearts once: `APEX_CLEAR_SCORE` (1000)
  and `APEX_CLEAR_HEARTS` (3), the single heart slot never contested
  (`apex.cleared` latch; the clock room pays time, the corridor pays ammo, the
  top pays life). Death restores the living heads at their posts, a kill
  stands. NO plan enters — not the proof's, not the demo's — so the
  3850/5600 ledgers never move (the clock room's and corridor's precedent,
  tripled; the pin is in the check). The witness is whipcandlecheck section
  24 — the ascent and its separation, the return, the fixed road, the bite,
  every steel path and the stun window, the candle economy, the pillar's burn
  and the reset-on-death.
- **The keep pays its fallen** (stage 5 of #8127): every foe that dies in a
  hall drops a **coin** where it stood — `COIN_SCORE` (100) on the
  walk-over, score never ammo; the corridor's bonewright pays the
  **ancestral bell** in place of a coin — `BELL_SCORE` (1000), pure score
  (the keep's law); the Sovereign drops his **ring** as the veil burns — no
  score, the ring IS the prize (the niche's law). And every fourth
  coin-wage the keep pays turns to **meat** instead (#12323): the streak
  (`gs.wages`) counts the coin it would have paid — the bell, the ring and
  the bat's empty night pay no wage — and the meat restores `MEAT_HEAL` (4)
  blood on the walk-over, half the eight-beat bar, never score: the
  original's food drops, this keep's answer. Meat falls 27 px west of the
  payer (clamped to the walls), one slot — a second meat overwrites the
  first. Drops obey the shared
  law — they fall where the source stood, wait in their own room, bank on
  the walk-over, and CONTINUE sweeps the floor — with one exception the
  morning star set: the **worn ring** stays. The ring is the original's
  halved damage made discrete: worn, the first wound of each pair costs no
  blood (`ringblock`, the second pays the hp — eight hp, sixteen beats),
  the count resetting on respawn and CONTINUE, and a re-veiled king drops
  nothing for a keeper who already wears it. The witness is
  whipcandlecheck section 20 (20a–20g), section 25 (25a–25h), and nine
  economy mutants.
- **Lives, then the end — and the end offers CONTINUE**: a death spends a
  life and resets the hall you died in (a kill you already banked stays
  banked); at the last life the over screen counts nine seconds and
  `continueRun` puts you back in the hall with score and hearts kept.
- **Attract** is the same brain playing: `planner.js` is a deterministic
  autopilot — predictive axe dodge (it reads the whole flight, mirrors
  `stepProjectiles` tick for tick), gated charges, wall-aware retreat, stair
  discipline, a reach-gated dash dodge (lean up inside 41 px, walk away
  outside it, corner takeoff when the charge would clamp on the wall), and a
  niche detour for the hourglass it actually finds. It wins the whole keep
  in one sitting — **4077 ticks, ledger 3850** (1650 halls + 2000
  Sovereign + 200 in two fallen coins), three lives left, the throne room
  untouched — the demo and
  the winnability proof are the same run, reproducible tick for tick.
- **Sensitivity**: the check's mutant leg plants sixty-four sim bugs and
  demands the audits fail — eight on the halls (the descent never swaps, a
  heart banks from any hall, the crumble never ends, lives are infinite, the
  candle never breaks, the dagger never spends hearts, the flip never spends
  the glass, the hall never slows), nine on the throne (the crown stops
  being the only weak point, the fold-away leaves its fixed table, the
  hidden stair ignores the iron flame, the emerge grace never protects, the
  king never unveils, the crumble never ends the throne, the dash never
  locks its lean, the throne room stays one-way, the stair up lands at the
  spawn not the arch), one on the clock room (the clear never pays the clock
  back), two on the orb (the clock never arms the quiver, the blessed
  quiver never spends a charge) and four on the cross (the knight never
  drops it, the throw never spends a charge, the cross never comes home,
  the cross never banks), ten on the stopwatch (the torch clock never
  freezes, the freeze never holds the living, the Sovereign holds anyway,
  the axes bite through the hold, the bolts hang, the sconce never drops
  the watch, the bank never arrives, the raise never spends, the freeze
  never ends, a running freeze survives CONTINUE), three on the squat's
  lash (the crouch-whip still stands up to swing, the low sweep rides at
  head height, the stance does not survive the lash) and seven on the
  corridor (the bone door never breaks, a pillar pays nothing, the cache
  never pays the hearts, the corridor stays one-way, the return lands at
  the hall's east edge, the corridor's foe is out of the whip's reach, the
  plan rewrites the hand in the corridor), four on the axe (the hurl
  never spends a charge, the flight gate never holds, the axe drop survives
  CONTINUE, the walls never kill it) and four on the keep's economy (the
  coin never pays, the bell pays the coin's wage, the ring's promise never
  holds, the worn ring is lost on CONTINUE). Test 6 arms the autopilot
  against a
  60-hp Iron Knight and demands the run does NOT clear. The check proves it
  can fail.
- Shell: Karateka-pattern (`index.jsx`) — one RAF loop, `contractHoldsLoop`
  gate, `topHud: true` (the game owns the top band, chrome pills recede,
  #4715), `footer: 'none'`, plus the continue countdown on the over screen.
  Music: the area law (#8127 stage 7) — one bed per space via `ROOM_BEDS`
  (`sounds.js`, pinned in whipcandlecheck section 21): the halls share the
  `underground` loop, the throne room its own `throne` bed (entered under a
  ducked `thronesting` toll), the clock room its own `clocktower` bed. Beds
  start on play and on CONTINUE (the hall you died in re-asserts its bed),
  stop on finish/unmount. SFX are data recipes (`sounds.js`) played
  voice-by-voice through `audioController`.
- DEV hooks: `window.__whipCandleTest` (probe/start/hash/gameTime/simSleep)
  + `exposeGame({ id: 'whip-candle', buttons: ['left','right','up','down',
  'a','b'], snapshot, restore })`. The sim state is plain JSON-copyable data.

## Controls

| Input | Action |
| --- | --- |
| ← → | walk (no air control — commit before you jump); hold at a hall's edge to descend / return |
| ↑ / ↓ | climb / descend the stair strip (edge-press to mount) |
| ↓ (on the floor) | crouch — planted, no walking; the descend gate needs you standing |
| SPACE / A | whip — tap to lash, **hold to charge** (3 tiers) |
| ↓ + A | **dagger** — spends one heart: 1 damage, flat flight (no arc). With a blessed quiver (the clock room's payout) it spends a charge instead and throws a **three-dagger volley**; at 0 hearts this is the **crouch-whip** — you charge from the squat without standing, and the release sweeps **low**: it takes floor-standing foes but misses the candle and the crown (the standing whip is still the answer to high targets) |
| ↑ + A | **hurl the banked cross** (the Iron Knight drops it) — one heart and one of its three charges per volley; turned at the wall, it comes home. At the stair strip it mounts the stair (the strip's law comes first) |
| ↑ + B (grounded, watch charge, hearts left) | **raise the stopwatch** (the east-gallery sconce pays it) — one heart and one of its three charges: the world holds ~5 world-seconds (living foes and axes hang, both clocks freeze; the Sovereign and his bolts do not). One freeze at a time; the keeper keeps his own time |
| ↓ + B (grounded, axe banked, hearts left, none in flight) | **hurl the banked axe** (the Iron Knight drops it nine px west of the cross) — one heart and one of its three charges per volley: an arcing steel the walls kill silently and the ground takes (it sticks, then is gone). The dagger's own law — the clock room's gilded candles break for +150, the skeleton pays a hurt, the robed body rings clang while the bare crown pays. The glass never slows it, the watch never holds it. With no axe banked or one already flying, ↓ + B is the **water's lob** (steel first, then flame — one heart and one flask charge); with neither answering, the flip, then the jump |
| B (airborne, flask banked, hearts left, one flask + one pillar clear) | **the air lob — the water's own air** (#12335): B taken in a clean jump hurls the banked holy water on the water's own law — the same flat, fast bottle, the same shatter into a pillar of blessed fire. The release needs no plant: the keeper keeps their arc, unlocked. With no water banked, the air busy, or the keeper pose-locked (the charge is the commitment), B in the air stays dead, as it was. The ground chain is untouched: ↓ + B is still steel-first-then-flame |
| X / B (grounded, charge in hand) | **flip the hourglass** — spends a banked charge: no jump, the hall runs at half rate for ~7 world-seconds (clock included) |
| X / B (grounded, empty hand) | jump — onto the ledge where the bonewright stands; the glass never eats the jump |
| ? | pause + rules |

## Honest gaps (after #8629)

This is six rooms, not the keep. What Castlevania has that this slice does
**not**:

- **CLOSED by #7869** — the timing-bonus room is here (slice 7): the gilded
  block on the Vigil gallery opens the clock room, its own 600-tick countdown
  burns while the keeper stands in it (the glass slows it — slice 5's law
  finally spends itself somewhere), five gilded time-candles pay score and buy
  the clock back, and clearing all five pays the torch-clock 30 seconds — the
  one refund of time in the run. Cleared or expired, the room seals; the
  proof autopilot never enters (the 3850-ledger proof is untouched) — the
  attract demo's variant does (#7887 item 7: `plan(gs, 1)`, witness 3b — the
  room is shown, the ledger never moves). The fidelity
  reading is recorded on #7869: the original's bonus language is hidden
  point-blocks ("whip the block for 1000 pts") and its clock tower is a route,
  not a bonus room — this game's own gap text ("timing-bonus room", "the
  clock room") was the spec.
- **Sub-weapon variety — closed by #7904 and #8127 (stage 4)**: stage 1
  (slice 8) armed the blessed three-dagger volley (↓+A, five charges,
  survives CONTINUE); stage 2 adds the boomerang **cross** — the Iron Knight
  drops it, ↑+A hurls it, one heart and one charge per volley, turned at the
  wall and come home (survives death like every drop; CONTINUE clears the
  dropped cross, keeps the banked charges); stage 3 closes the rest — the
  **stopwatch**: the east-gallery sconce pays three charges, ↑+B raises five
  frozen seconds (living foes and axes hold, both clocks freeze; the
  Sovereign and his bolts do not; CONTINUE keeps the banked charges, clears
  a running freeze); stage 4 (#8127) arms the **axe** — the knight's own
  steel drops nine px west of the cross, ↓+B hurls it: an arc the walls kill
  silently and the ground takes, the dagger's law on scenery and foes alike,
  never slowed by the glass nor held by the watch, one in flight at a time
  (CONTINUE clears the drop and the flying axe, keeps the banked charges).
- **CLOSED by #8070** — the crouch-whip charges from the crouch: ↓+A at
  0 hearts no longer stands you up; the keeper winds the coil from the squat
  and the release sweeps low along the floor — ground foes fall, the candle
  and the crown are out of reach, and letting go of ↓ stands you as ever.
- **CLOSED by #8122** — the throne room's return gate: the dark stair at the
  room's left edge (hold left at `RETURN_R2_X`) climbs back to the Vigil
  Hall, landing six past the hidden stair's own edge (`ROOM1_R2_RETURN_X`) —
  the mirror of `ROOM0_RETURN_X`. Retreat mid-crumble freezes the crumble (the
  foe law) and the win stands on return; the autopilot ledger never moves (the
  planner's retreat bound keeps it 5 px clear of the band).
- **CLOSED by #8135** — the bone-pillar corridor, the graph's next stair: the
  Gate Hall's west corner holds a bone pillar — any lash or the steel breaks
  it, no score for scenery — and holding left at the broken door slips into
  room 4: four floor-standing pillars pay +150 each to whip and steel alike,
  a bone-throwing bonewright guards the middle (+500; the corridor resets its
  own guard on death, a kill stands), and the fourth pillar's absence pays
  the keep's ammo cache once — +1000 and four hearts (the clock room pays
  time, the corridor pays ammo). Hold right at the far end and the return
  lands at the Gate Hall's WEST door — the one you came through. The pillars
  are architecture: the cross passes through them unbroken while still
  striking the foe. No plan enters — not the proof's, not the demo's — so
  the 3850/5600 ledgers never move (the clock room's precedent, doubled).
- **PARTIALLY closed by #8127** — stage 4 arms the keeper with the **axe**:
  the Iron Knight's own steel drops nine px west of the cross and ↓+B hurls
  it (the sub-weapon bullet above carries the law — walls kill it, the
  ground takes it, the glass never slows it; the proof's walk-over banks it
  silently, the 3850 ledger never moves). The whip upgrade chain begins
  here too: the Vigil's iron candle drops the **morning star**, and the
  banked star makes every tier's lash 12 px longer and 3 ticks quicker
  (bite unchanged; the relic survives death, the candles having stayed
  broken). #8127's remaining polish items stay open on the issue.
- **CLOSED by #8127 (stage 5)** — the item economy beyond candles and
  niches: every foe that falls in a hall drops a **coin** where it stood
  (+100 on the walk-over — score, never ammo), the corridor's wright pays
  the **ancestral bell** in place of his coin (+1000), and the Sovereign
  drops his **ring** as the veil burns — no score, the ring IS the prize.
  The worn ring is the original's halved damage made discrete: the first
  wound of each pair costs no blood (eight hp, sixteen beats), and it
  survives death like the morning star. Drops obey the shared drop law —
  fall where the source stood, wait in their own room, bank on the
  walk-over, CONTINUE sweeps the floor — and no plan enters the corridor,
  so the ledgers never move. The witness is whipcandlecheck section 20
  (20a–20g) and four economy mutants.
- **CLOSED by #8629** — the cathedral top, and Dracula proper, in the keep's
  own key. Stage 1 shipped the final form: the king was a vessel; his fall
  converges and the horned, crown-fused demon rises — every part tolls, the
  triple flame volley, the same fold table, the win unchanged. The demon is
  the Sovereign's true form; this keep's final fight is its own king unmade,
  not the original's lord. Stage 2 ships the area above it: the **cathedral
  top** — the ascent above the Vigil gallery's east end (hold ↑ alone), the
  keep's first open sky, two carved stone heads riding fixed sine roads (the
  timing IS the fight; the whip and every steel answer them, the stun window
  the uniform immunity), three vigil candles that pay the keep's last hearts
  on the clear, and the empty throne at the summit — the silence IS the stage
  (the look page's own framing). The way back is a door. No plan enters — the
  3850/5600 ledgers never move (the clock room's and corridor's precedent,
  tripled). The witness is whipcandlecheck section 24.
- **PARTIALLY closed by #12312** — the halls' one-foe law, and the swoop:
  the original's halls swarm — bats hang from the ceiling and dive when the
  lash cracks, zombies climb out of the walls, panthers bound across the
  floor. This keep gave every hall exactly one foe, and nothing ever swooped.
  Stage 1 ships the Gate Hall's roost: a bat hangs over the open floor at
  (120, 88) and wakes ONLY on a lash released under its own column — it
  gathers down the wake column to the lash's band over 52 slow ticks (the
  bite counts only on a committed keeper; a walking keeper walks out clean),
  hovers 24 ticks as the cut-down window (the lash or the dagger's low line
  fells it: +250 and a coin where it falls), and climbs home on a 240-tick
  cooldown. The watch holds it, the glass halves it; death wakes it on its
  own feet and a kill stands. The proof autopilot never wakes it — its fight
  column stands 32 px from the roost — so the 3850 ledger never moves. What
  stays open: the other halls still carry one foe each, and the original's
  swarm (zombies, panthers, the ceiling's full roost) has no counterpart
  anywhere in the keep.
- **SHIPPED (#12323) — the keep's wounds never heal.** The original's halls
  drop food from their fallen — meat and its kind restore the keeper's
  health. This keep does too now: every fourth coin-wage the keep pays turns
  to meat instead of coin — the streak counts the coin it would have paid,
  so the bell, the ring and the bat's empty night pay no wage. The meat
  falls 27 px west of the foe that paid for it (clamped to the walls,
  room-locked like every drop, one slot — a second meat overwrites the
  first); the walk-over restores 4 blood, half the eight-beat bar, and pays
  no score — blood is the keep's answer, the coin's answer stays score.
  CONTINUE sweeps the floor; the streak survives the death, like the score.
- **SHIPPED (#12335) — the flask's combo is not its own.** The original's
  sub-weapon roster (dagger, cross, axe, holy water, stopwatch) is complete
  here, but the keep's bank-everything law buried the water behind the
  steel: ↓+B threw the axe first ("steel first, then flame"), so a keeper
  carrying both could not reach the flask until the axe was spent. The
  water's own air is the fix: a B-edge taken in a clean jump hurls the
  banked flask on the water's law — one heart and one charge, the same flat
  fast bottle, the same shatter-into-pillar — and the release needs no
  plant, so the keeper keeps their arc, unlocked. The exclusivity holds in
  the air as on the ground (one flask in flight, one pillar burning), the
  pose-locked air stays dead (the charge is the commitment), and the ground
  chain is untouched: ↓+B is still steel-first-then-flame. The autopilot's
  B-presses are all grounded-guarded — whipcandlecheck section 26 proves
  airB 0 across the ledger run and the demo — so the pinned ledgers never
  move. The carry-one law (the original's one-sub-weapon rule) stays
  recorded as the alternative: it would re-engineer the bank-everything
  economy, a redesign of its own, and Jon can steer to it.

Every gap above is a deliberate slice boundary or a scout's finding, not an
oversight; the issue thread (#7415) and #12312 track them for later slices.