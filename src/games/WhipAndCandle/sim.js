// WHIP & CANDLE — the pure simulation (Slice 2: THE DESCENT).
// No DOM, no randomness, no Math.random — the same ticks the browser runs are
// the ticks scripts/whipcandlecheck.mjs audits in plain Node.
//
// The laws this sim carries (from #7415, Castlevania NES 1986 as the spec):
//   · the whip charges in three tiers — tap, hold, full charge — and the
//     tier decides the reach of the slash, never the damage;
//   · a candle, broken by the whip, drops a heart; hearts are AMMO — banked,
//     and spendable: a crouched throw (↓+A) hurls a dagger for one heart;
//   · a foe advances and hurls in an arc — it telegraphs, so the fight is
//     reading, not reflex;
//   · no air control: a jump commits its horizontal speed at takeoff, like
//     the original;
//   · hurt = knockback + invulnerability flicker; lives, then the end — and
//     the end now offers CONTINUE (the hall you died in stands between you).
//     The clock's execution is not one of those deaths (#8782): when the
//     torch clock runs out, the fall plays once and the run is over — no
//     respawn into a dead clock, no life drain behind it;
//   · STAIRS: climbed slowly (0.5 px/tick on both axes), no whip, no jump,
//     no air control while mounted — the climb is a commitment;
//   · the gallery above the Vigil Hall is one-way and its underside is a
//     head-bump: the stairs are the ONLY way up (auditable, not a vibe);
//   · a room graph: the Gate Hall, the Vigil Hall, and the throne room
//     below it — hidden behind the broken iron candle, one-way; the run
//     ends only when the Ashen Sovereign falls;
//   · the HOURGLASS slows time: a cracked sconce hides the charge, and a
//     flip (B on the ground, charge in hand) halves the hall's beat — foes,
//     axes and the torch clock — while the keeper and his steel run full
//     speed;
//   · THE SOVEREIGN: two forms, one law — the crown is the only weak point,
//     bare only while he is emerging, winding up or recovering
//     (BOSS_EXPOSED); steel on the robe rings. His charge is a fixed
//     54.6 px: it passes through the keeper and ends inside the crown-tap
//     band — the geometry the whole fight is built on.

export const W = 256, H = 240
export const FIXED_DT = 1000 / 60

// The room: one hall of the keep, one screen wide.
export const GROUND_Y = 208            // the floor line (feet)
export const WALL_L = 14, WALL_R = W - 14
export const PLAT = { l: 150, r: 214, y: 158 }   // one-way stone ledge
export const CANDLE = { x: 86, y: 176 }          // the floating candle
export const SPAWN_X = 28                        // the Vigil-keeper's door
export const SKEL_X = 196                        // where the bonewright stands

// The roost (#12312 scout round 1) — the original's swooping bat, new to the
// keep's halls. It reads the RELEASE of the lash: a keeper who cracks the whip
// near the roost wakes it, and the swoop gathers down the keeper's own column.
// The lash's window has already closed by the time the body arrives, so the
// swoop is a dodge-or-cut-down beat, never a free hit on a charging keeper;
// the hover is the cut-down window (the band is the whip's own band). A walking
// keeper never wakes it — the coil is the tell.
export const BAT_PERCH = { x: 120, y: 88 }       // the roost: ceiling over the open floor
export const BAT_HP = 1
export const BAT_TRIGGER_X = 16                  // the roost reads the lash only under its own column
export const BAT_DIVE_TICKS = 52                 // roost → band: the swoop's own clock
export const BAT_HOVER_TICKS = 24                // the band hold — the cut-down window
export const BAT_CLIMB_TICKS = 30
export const BAT_COOLDOWN = 240                  // the roost rests between swoops
export const BAT_BAND_Y = GROUND_Y - 18          // head height: the lash's own band
export const BAT_SCORE = 250

// The body.
export const PLAYER_HP = 8
export const LIVES = 3
export const WALK = 0.9
export const JUMP_V = -5.4
export const GRAV = 0.22
export const HURT_TICKS = 18
export const INV_TICKS = 70
export const DEAD_TICKS = 100
export const TIME_LIMIT = 300 * 60       // 300 world-seconds, counting down

// The whip: three charge tiers. minHold = ticks the button must be HELD to
// earn the tier; release fires the highest earned tier. Reach grows, damage
// does not — the original's rule.
export const WHIP_TIERS = [
    { minHold: 0, dur: 12, reach: 26 },   // tap
    { minHold: 14, dur: 15, reach: 38 },  // hold
    { minHold: 32, dur: 18, reach: 50 },  // full charge
]
export const WHIP_CHARGE_CAP = 80
export const WHIP_HIT_FROM = 3            // active window of the slash
export const WHIP_HIT_TO = -2             // (relative to dur)

// The morning star (#8127): the iron candle's relic, worn once banked. The
// chain lengthens the lash and quickens the swing — the bite does not grow
// (the original's rule: the chain grows, the bite does not).
export const MS_REACH = 12
export const MS_DUR_CUT = 3

// The bonewright.
export const SKEL_HP = 3
export const SKEL_WALK = 0.45
export const SKEL_RANGE = 130             // throws from here in
export const SKEL_THROW_MIN = 24          // never point-blank — the arc needs room
export const SKEL_WINDUP = 26
export const SKEL_THROW = 8
export const SKEL_COOLDOWN = 70
export const SKEL_HURT = 14
export const SKEL_DEAD = 40               // crumble ticks
export const WIN_HOLD = 60                // hall-cleared pause after the crumble

// The axe.
export const AXE_VX = 1.7
export const AXE_VY = -2.8
export const AXE_GRAV = 0.15

// ── Slice 2: THE DESCENT ────────────────────────────────────────────────────
// The room graph: two halls, one screen each. Room 0 is the Gate Hall
// (slice 1, unchanged). Room 1 is the Vigil Hall: a 45° stair strip from the
// floor up to a gallery, an iron candle on the gallery, and the Iron Knight
// patrolling the floor beneath it. The knight never climbs — the gallery is
// his cathedral, not his staircase.
export const GALLERY = { l: 88, r: 242, y: 160 }   // one-way gallery, room 1
export const STAIR_BASE_X = 40                     // strip foot, on the floor
export const STAIR_TOP_X = 88                      // strip head, at gallery level
export const STAIR_SPEED = 0.5                     // px/tick on BOTH axes
export const STAIR_GRAB = 26                       // strip this far above the feet is grabbable
export const IRON_CANDLE = { x: 150, y: 128 }      // the candle on the gallery
export const KNIGHT_SPAWN_X = 180                  // where the Iron Knight stands
export const ROOM1_SPAWN_X = 34                    // arriving from the Gate Hall
export const ROOM0_RETURN_X = 224                  // arriving back from the Vigil Hall
export const DESCEND_R0_X = 230                    // room 0: the way down (hold right)
export const DESCEND_R1_X = 26                     // room 1: the way back (hold left)
export const DESCENT_TICKS = 24                    // transition length; swap at half
export const HEAD_H = 30                           // head offset for the bonk law

// The Iron Knight: slower, heavier, longer windup than the bonewright — and
// he reads elevation. A target above him (on the gallery) draws the HIGH arc,
// which peaks near the iron candle's height and lands ~68 px out; a target on
// the floor draws the FLAT arc, a low skimming throw.
export const KNIGHT_HP = 4
export const KNIGHT_WALK = 0.35
export const KNIGHT_RANGE = 140
export const KNIGHT_THROW_MIN = 28
export const KNIGHT_WINDUP = 36
export const KNIGHT_THROW = 10
export const KNIGHT_COOLDOWN = 50
export const KNIGHT_HURT = 16
export const KNIGHT_DEAD = 40
export const KNIGHT_SCORE = 750
export const KNIGHT_ARC_LOW = { vx: 2.0, vy: -1.0 }
export const KNIGHT_ARC_HIGH = { vx: 1.4, vy: -4.2 }

// ----------------------------------------------------------- the throne --
// Below the Vigil Hall: the throne room, and the Ashen Sovereign that keeps
// it. The way down is hidden — the iron flame (the gallery candle, broken)
// is the key; without it the right edge of the Vigil Hall is plain wall.
// The Sovereign is multi-form and ends on a hidden weak point: the crown.
// The hood hides it — whip steel on the robed body rings (clang, no toll).
// The crown is bare only when the hood falls back: as it materialises
// (emerge) and as it winds up (volley / the king's dash). Strike then.
export const ROOM2_SPAWN_X = 34                   // arriving from the Vigil Hall
export const RETURN_R2_X = 24                     // room 2: the way back up (hold left)
export const ROOM1_R2_RETURN_X = 226              // arriving back up from the throne room
export const DESCEND_R2_X = 232                   // room 1: the hidden way down (iron flame lit)
export const BOSS_X = 176                         // where the Sovereign stands vigil
export const BOSS_HP_VEIL = 3                     // the veiled form
export const BOSS_HP_KING = 5                     // the unveiled king
export const BOSS_SCORE = 2000
export const BOSS_STALK = 0.5                     // the veiled pace
export const BOSS_KING_STALK = 0.7                // the unveiled pace
export const BOSS_TELEPORT = 110                  // the veil folds away this often
export const BOSS_VOLLEY_CD = 110
export const BOSS_DASH_CD = 64
export const BOSS_WINDUP = 26                     // volley windup — hood falls back
export const BOSS_DASH_WINDUP = 22                // the king leans back — crown bare
export const BOSS_VANISH = 18
export const BOSS_EMERGE = 32                     // materialised, hood settling
export const BOSS_EMERGE_GRACE = 8                // the light hardens: no bite in these beats
export const BOSS_UNVEIL = 36                     // the hood burns away; the king rises
export const BOSS_RECOVER = 20
export const BOSS_DASH_TICKS = 26
export const BOSS_DASH_VX = 2.1                    // the charge: 55 px — it passes through the keeper and ends 20–34 past, in tap reach
export const BOSS_DEAD = 60                       // the crumble before the win
export const BOSS_TP = [70, 210, 120, 190, 90, 160]  // the fold-away places, in order
export const BOLT_VX = 2.6                        // curse bolts: flat and fast

// ── the demon beneath the crown (#8629, stage 1) ──
// The king was a vessel. When his last hp falls the pale-gold win wash is
// INTERRUPTED: the curse does not disperse — it converges on the crown's
// ash and the true form rises. The demon's law inverts the keep's: the hood
// and crown laws die with the king and EVERY part of the demon tolls (the
// clang never sounds again). It stalks faster than the king but slower than
// the keeper's walk — the band the proof holds is a band the keeper can
// still hold — folds on the SAME fixed table, never a coin-flip, and answers
// distance with triple fire volleys: flame orange, faster than the curse,
// three beats on ONE line so one jump carries all three. The close-window
// law is the king's, kept: no volley when the keeper stands near. No dash —
// the charge was the king's. Its fall is the win: the same crumble, the
// same ending, gs.end.reason === 'sovereign' unchanged.
export const BOSS_HP_DEMON = 7                   // the demon beneath the crown
export const BOSS_DEMON_STALK = 0.8              // the demon's pace — the king's is 0.7
export const BOSS_CONVERGE = 48                  // the curse converges on the crown's ash
export const BOSS_RISE = 56                      // the true form rises
export const BOSS_DEMON_WINDUP = 24              // the triple volley's windup
export const BOSS_DEMON_VOLLEY_CD = 88
export const FIRE_VX = 3.0                       // demon flame: faster than the curse bolts
// The crown is bare in exactly these states — one set, read everywhere.
export const BOSS_EXPOSED = new Set(['emerge', 'windup', 'windup2', 'recover2'])

// ── Slice 4: THE DAGGER (sub-weapon) ────────────────────────────────────────
// Hearts are the whip's bank, and the bank is spendable. Hold ↓ on the floor
// to CROUCH (planted — no walking, and the descent gate wants idle/walk), then
// A to throw: one heart becomes one dagger — flat, fast, 1 damage, no arc
// (the axe is the arc). The throw locks the body for its pose; the dagger
// keeps its spawn-time flight even if the keeper turns. An empty quiver never
// mutes the whip: ↓+A at 0 hearts is the CROUCH-WHIP (#8070) — the keeper
// charges from the squat without standing, and the release sweeps LOW: the
// band drops from head-height to the floor, so it takes ground foes and
// misses the candle, the niches and the crown. Same tiers, same reach.
// The dagger breaks candles like the whip does, spends itself on the first
// foe it touches, and dies at the walls.
export const DAGGER_VX = 3.4               // flat flight, px/tick
export const THROW_TICKS = 14              // the body-locked throw pose

// ── Sub-weapon variety, stage 1: THE ORB (#7904) ─────────────────────────────
// The clock room's payout arms the quiver: clear all five time-candles and
// ORB_VOLLEYS blessed throws land in the keeper's hand. While the blessing
// lasts, ↓+A spends one heart and one charge to loose a volley — three
// parallel daggers at three heights (y−ORB_VOLLEY_DY, y, y+ORB_VOLLEY_DY),
// the same flat flight. The banked blessing survives death like the banked
// glass; the autopilot never enters the clock room, so the ledger's run
// never sees it.
export const ORB_VOLLEYS = 5               // volleys the clock room pays out
export const ORB_VOLLEY_DY = 4             // the volley's spread: three flat daggers, ±4 px

// ── Sub-weapon variety, stage 2: THE CROSS (#7904) ──────────────────────────
// The Iron Knight's fall arms the boomerang. The blessed cross is thrown with
// ↑+A: one heart and one charge become one cross that arcs out, turns at the
// far wall, and comes home to the throw point — one strike per leg (out and
// back). Home is the throw point (x0), keeper-independent: the cross returns
// to where it was hurled even if the keeper walked. Walls reverse it (halved),
// never kill it. Scenery breaks under it WITHOUT spending a strike; the glass
// never slows it. One cross in flight at a time. The banked cross survives
// death like the banked glass; the drop itself survives respawn but is cleared
// on CONTINUE into a new run (the glassdrop law).
export const CROSS_CHARGES = 3             // charges a dropped cross banks
export const CROSS_VX = 3.4                // launch speed, px/tick (same as the dagger)
export const CROSS_DECEL = 0.1             // decel toward home; clean out-and-back flight = 66 ticks (the check pins it)
export const CROSS_TIMEOUT = 240           // hard flight cap, ticks

// ── Sub-weapon variety, stage 3: THE STOPWATCH (#7904) ──────────────────────
// The Vigil Hall's east gallery hides the last relic: a cracked sconce with a
// steel pocket-watch inside. ↑+B spends one heart and one charge (the orb's
// and the cross's own law — the source's 5-heart price belongs to CV1's
// heart-saturated economy; the scarcity here lives in the charges) to stop
// the world for STOP_TICKS: every LIVING foe, every axe in the air and BOTH
// clocks hold still. The Sovereign does not hold — the source's boss law —
// and neither do the keeper, his steel or the curse bolts. A crumble already
// begun keeps falling: the dead do not rise. The banked watch survives death
// like the banked glass; the drop survives respawn but CONTINUE clears it
// (the crossdrop law, verbatim).
export const STOP_TICKS = 300                // one activation: 5 world-seconds frozen
export const STOP_CHARGES = 3                // charges a dropped watch banks
export const STOP_NICHE = { x: 224, y: 134 } // the cracked sconce, east gallery — past the iron candle and the gilded block, left of the hidden stair

// ── THE AXE ──────────────────────────────────────────────────────────────────
// The iron knight's own weapon, now the keeper's too. ↓+B spends one heart and
// one charge (the cross's own law) to hurl a faster, flatter arc — the knight's
// steel thrown back at him. Like the keeper's daggers and crosses it does not
// hold for the stopwatch: what leaves his hand belongs to no clock. The drop
// banks three charges on a walk-over; CONTINUE clears it, the banked axe stays.
export const AXE_CHARGES = 3
export const PAXE_VX = 2.2                   // the knight's own is 1.7 — thrown back harder
export const PAXE_VY = -3.2                  // and flatter than a dagger, truer than a cross
export const PAXE_GRAV = 0.15

// ── THE HOLY WATER ───────────────────────────────────────────────────────────
// The knight's second prize: a flask of blessed water. ↓+B after the axe's own
// branch ("steel first, then flame") spends a heart and a charge to lob it —
// fewer charges than the axe, because the pillar denies the ground. Every
// break, and the ground's own touch, shatters the glass into a pillar of
// blessed fire: one point per foe per window, for FLAME_TICKS. One flask in
// the air, one pillar burning — the keeper's steel answers to no clock.
// And B taken in the flight is the water's OWN AIR (#12335): the same lob
// from the air — the burial behind the steel is gone, a keeper carrying both
// reaches the flame at any time. The release needs no plant (there is no
// floor to plant on): the keeper keeps their arc, unlocked.
export const HW_CHARGES = 2
export const HW_VX = 2.6                   // faster than the axe's own lob
export const HW_VY = -2.4                  // and flatter — a skip, not an arc
export const HW_GRAV = 0.17
export const FLAME_TICKS = 150             // the pillar burns two and a half seconds
export const BURN_EVERY = 30               // one toll per foe per burn window

// ── THE ITEM ECONOMY ─────────────────────────────────────────────────────────
// The keep pays its fallen: every foe that falls in the halls drops a coin,
// the bonewright drops the ancestral bell, and the Sovereign drops his ring
// as the veil burns away. Coins and bells are score; the ring is armour —
// its law lives in hurtPlayer. All drops obey the shared drop law: they fall
// where the source stood, wait in their room, bank on the walk-over, and
// CONTINUE sweeps the floor (the worn ring stays, like the morning star).
export const COIN_SCORE = 100
export const BELL_SCORE = 1000
// The original's halls drop food from their fallen: meat and its kind restore
// the keeper's blood (#12323). This keep's law: every MEAT_EVERY-th coin-wage
// the keep pays turns to meat instead — the wage law holds (the streak counts
// the coin pays), but the streak's coin becomes a roast the keeper can bank
// for blood. MEAT_HEAL is half the bar: a full meal, never a full cure.
export const MEAT_EVERY = 4                    // every 4th coin-wage is meat
export const MEAT_HEAL = 4                     // the meat restores 4 blood (half the bar)

// ── Slice 5: THE HOURGLASS ──────────────────────────────────────────────────
// The original's law: the hourglass slows time. A cracked sconce on the Gate
// Hall ledge hides the charge; the whip or the dagger breaks it open and the
// glass drops onto the ledge like any drop. B on the ground with a charge
// in hand FLIPS it: no jump, and for GLASS_TICKS the hall runs at half rate —
// foes, axes and the torch clock step every other tick. The keeper and his
// daggers never slow: the glass is his to spend, not the world's. The niche
// stays broken for the run (like candles); a banked charge survives death.
export const NICHE = { x: 208, y: 132 }       // the cracked sconce, on the ledge
export const GLASS_TICKS = 420                // one flip: ~7 world-seconds of slow

// ── Slice 7: THE CLOCK ROOM (the timing-bonus hall) ─────────────────────────
// The gap's own words: "the hourglass slows the hall (slice 5), but there is
// no timing-bonus room behind it; the torch-clock still only counts down."
// The original (Castlevania, NES 1986) hides its bonuses behind breakable
// blocks — "whip the block for 1000 pts" is the walkthrough's language — so a
// GILDED BLOCK set in the Vigil Hall's gallery, just right of the stair head,
// is the door: any lash tier or a dagger breaks it, and the broken block
// leaves the clock doorway open at the gallery's left end (hold left there to
// enter — a plain edge without it, the audit knows, same law as the throne
// stair). Inside, the room runs its OWN countdown (CLOCK_TICKS) and five
// gilded time-candles: each broken buys CLOCK_REFUND ticks of the room clock
// back (+CLOCK_CANDLE_SCORE), and the room clock slows with the hall through
// hallHold like every other clock — the slice-5 glass finally has somewhere
// to spend itself. Clear all five before the clock dies and the clock PAYS
// OUT: CLOCK_CLEAR_SCORE and CLOCK_CLEAR_TIME ticks of torch-clock — the one
// refund of time in the run. Expiry seals the room and spits the keeper back
// to the gallery with no payout. Cleared OR expired, `clock.done` seals the
// door for the run. No foes in the room: the challenge is the clock and the
// whip tiers, and the autopilot never enters (the throne-room precedent — the
// proof run's ledger is untouched).
export const CLOCK_BLOCK = { x: 104, y: 134 }    // the gilded block, on the gallery — at the throw line, like the iron candle
export const CLOCK_DOOR_X = 100                  // gallery left end: hold left to enter
export const ROOM3_SPAWN_X = 30                  // arriving from the gallery door
export const CLOCK_EXIT_X = 226                  // room 3: hold right to return
export const ROOM1_GALLERY_X = 100               // returning from the room to the gallery
export const CLOCK_TICKS = 600                   // the room clock: 10 world-seconds
export const CLOCK_REFUND = 120                  // a time candle buys this much back
export const CLOCK_CANDLE_SCORE = 150
export const CLOCK_CLEAR_SCORE = 1000
export const CLOCK_CLEAR_TIME = 1800             // the torch-clock refund: 30 seconds
export const TIME_CANDLE_XS = [40, 84, 128, 172, 216]  // five gilded candles, floor level

// Room 4 — the bone-pillar corridor (#8135): the first optional hall off the
// keep's graph, the original's corridor of optional rooms in miniature. The
// door is a breakable bone pillar set in the Gate Hall's west wall — any lash
// tier or a dagger breaks it (the gilded block's own law: a door is a door,
// no score for scenery), and the doorway it leaves is the corridor's mouth:
// hold left at the hall's west end to slip inside. Four bone pillars stand in
// the dark; each one broken pays CORRIDOR_PILLAR_SCORE — the clock candles'
// own language — and the fourth's absence empties the keep's ammo cache:
// CORRIDOR_CLEAR_HEARTS of dagger steel and CORRIDOR_CLEAR_SCORE to the
// ledger. The clock room pays time and score; the corridor pays ammo — two
// optional halls, two different temptations. A bonewright walks the corridor
// (the Gate Hall's own foe, FOES.skel), and no plan enters: the autopilot
// never breaks the door, so the 3850/5600 ledgers stand (the clock room's
// precedent).
export const BONE_DOOR_X = 22                        // the bone pillar door, Gate Hall's west corner
export const CORRIDOR_DOOR_X = 24                    // hold left at x <= this (door broken) to enter
export const ROOM4_SPAWN_X = 30                      // arriving from the Gate Hall's west door
export const ROOM4_EXIT_X = 226                      // room 4: hold right to return
export const CORRIDOR_PILLAR_XS = [70, 110, 150, 190]  // four bone pillars, floor-standing
export const CORRIDOR_FOE_X = 128                    // the bonewright's post
export const CORRIDOR_PILLAR_SCORE = 150             // a pillar's pay — the clock candles' language
export const CORRIDOR_CLEAR_SCORE = 1000
export const CORRIDOR_CLEAR_HEARTS = 4               // the keep's dagger cache

// Room 5 — the cathedral top (#8629, stage 2): the ascent above the keep, the
// original's final arena. The throne room's dark stair (#8122) is the climb's
// first leg; the broken arch at the Vigil gallery's EAST end is the second —
// hold ↑ there, on the gallery (the stair law's own "up is the intention"), at
// ASCEND_R5_X. The floor's hidden descent is a different axis and level; no
// conflict. The top: the keep's first open sky, two arches, a rose window, and
// the Sovereign's true throne — EMPTY (he reigned below; the demon rose below;
// our king was never the original's lord). Two cursed heads drift the air
// column on fixed sine roads (the original's flying-head law): they bite on
// contact, fall to steel, hold under glass and watch like every living foe, and
// reset on death with kills standing (the corridor's law). Three vigil candles
// pay +150 each and the clear banks the keep's last hearts — the clock room
// pays time, the corridor pays ammo, the top pays the keep's last ammo. No plan
// enters: the 3850/5600 ledgers stand (the corridor's precedent).
export const ROOM5_SPAWN_X = 30                      // arriving from the gallery's broken arch
export const ASCEND_R5_X = 228                       // room 1: the gallery's east end — hold ↑ to ascend (on the gallery)
export const ROOM1_R5_RETURN_X = 228                 // returning from the top to the gallery's east end
export const ROOM5_EXIT_X = 24                       // room 5: hold left to return (the west arch)
export const APEX_CANDLE_XS = [64, 128, 192]         // three vigil candles, floating at head height
export const APEX_CANDLE_Y = 176                     // the keep's candle law (the Gate Hall's own height)
export const APEX_CANDLE_SCORE = 150                 // the optional rooms' own language
export const APEX_CLEAR_SCORE = 1000
export const APEX_CLEAR_HEARTS = 3                   // the keep's last hearts, banked whole on the clear
// The cursed heads — the original's flying-head law, new to the keep. Each
// head drifts at GORGON_VX, ping-pong at the walls, its height a fixed sine
// road y = GORGON_Y + AMP·sin(phase + x·K): never a coin-flip, determinism
// stands. The road runs 135..195, so a head troughs through the whip's own
// band — the timing IS the fight. The two heads' roads are mirrored (phases 0
// and π) and their troughs staggered, so the candle-breaking is timed risk.
export const GORGON_VX = 0.8
export const GORGON_Y = 165
export const GORGON_AMP = 30
export const GORGON_K = 0.05
export const GORGON_HP = 2
export const GORGON_SCORE = 200
export const GORGON_HURT = 10                        // the stun beats — its own immunity window
export const GORGON_DEAD = 30                        // crumble ticks
export const GORGON_START_XS = [60, 196]             // the two heads' posts
export const GORGON_PHASES = [0, Math.PI]            // their two roads, mirrored

// The foes, by kind. Module-level (never inside gs) so the sim state stays
// JSON-safe for snapshot/restore. `halls` marks the foe whose crumble banks
// the both-halls milestone (the ledger's 1650); the run's finish belongs to
// the Sovereign alone, in the throne room below.
export const FOES = {
    skel: {
        hp: SKEL_HP, walk: SKEL_WALK, range: SKEL_RANGE, throwMin: SKEL_THROW_MIN,
        windup: SKEL_WINDUP, throw: SKEL_THROW, cooldown: SKEL_COOLDOWN,
        hurt: SKEL_HURT, dead: SKEL_DEAD, score: 500,
        arc: { vx: AXE_VX, vy: AXE_VY },
        deadEvent: 'skeldead', halls: false, coinDrop: true,
    },
    knight: {
        hp: KNIGHT_HP, walk: KNIGHT_WALK, range: KNIGHT_RANGE, throwMin: KNIGHT_THROW_MIN,
        windup: KNIGHT_WINDUP, throw: KNIGHT_THROW, cooldown: KNIGHT_COOLDOWN,
        hurt: KNIGHT_HURT, dead: KNIGHT_DEAD, score: KNIGHT_SCORE,
        arcLow: KNIGHT_ARC_LOW, arcHigh: KNIGHT_ARC_HIGH,
        deadEvent: 'knightdead', halls: true, crossDrop: true, axeDrop: true, hwDrop: true, coinDrop: true,
    },
}

// The stair strip line: y of the strip at a given x (45°, floor → gallery).
export function stairLine(x) { return GROUND_Y - (x - STAIR_BASE_X) }

export function tierFor(charge) {
    let t = 0
    for (let i = 0; i < WHIP_TIERS.length; i++) if (charge >= WHIP_TIERS[i].minHold) t = i
    return t
}

// The hourglass hold: with a glass running, the hall stands still on every
// other beat — foes, axes and the torch clock follow this flag; the keeper
// never holds. One expression, read everywhere in the same tick, so the
// whole hall holds on exactly the same beats.
function hallHold(gs) { return gs.slowT > 0 && gs.tick % 2 === 0 }

// The stopwatch hold: while a freeze runs, the world stands still — living
// foes, axes in the air, both clocks. The keeper never holds, and neither do
// his steel, the Sovereign or the curse bolts (the source's boss law). One
// expression, read everywhere in the same tick — the glass's own law.
function stopHold(gs) { return gs.stopT > 0 }

export function makeGame() {
    return {
        tick: 0,
        phase: 'play',                    // play | won | lost
        end: null,                        // { reason } once the run is decided
        score: 0,
        lives: LIVES,
        hearts: 0,                        // ammo banked from candles
        timeLeft: TIME_LIMIT,
        player: {
            x: SPAWN_X, y: GROUND_Y, vx: 0, vy: 0,
            facing: 1, onGround: true,
            hp: PLAYER_HP, inv: 0,
            state: 'idle',                // idle|walk|air|crouch|charge|whip|throw|hurt|dead|stair|descend
            stateT: 0, anim: 0,
            charge: 0,
            low: false,                  // crouch-charge in progress (the squat's lash)
            whipLow: false,              // the lash in flight is the low sweep
            whipT: 0, whipDur: 0, whipReach: 0, whipTier: 0,
            ms: 0,                         // the morning star worn — 0 | 1 (iron candle's relic)
            ring: false,                   // the Sovereign's ring worn — halves the damage taken
            wound: 0,                      // beats taken since the ring's last payment (0 | 1)
            deadT: 0,
            landT: 0,                      // beats of the landing settle left (presentation only)
        },
        skeleton: {
            x: SKEL_X, y: GROUND_Y, facing: -1,
            hp: SKEL_HP, state: 'walk', stateT: 0, cooldown: 40,
            deadT: 0, anim: 0,
        },
        bat: {                              // the roost (#12312): perch|dive|hover|climb|fall|gone
            state: 'perch', x: BAT_PERCH.x, y: BAT_PERCH.y,
            x0: BAT_PERCH.x, tx: BAT_PERCH.x, dir: 1,
            hp: BAT_HP, t: 0, cd: 0, vy: 0, deadT: 0,
        },
        knight: {
            x: KNIGHT_SPAWN_X, y: GROUND_Y, facing: -1,
            hp: KNIGHT_HP, state: 'walk', stateT: 0, cooldown: 60,
            deadT: 0, anim: 0,
        },
        boss: {
            x: BOSS_X, y: GROUND_Y, facing: -1,
            hp: BOSS_HP_VEIL, phase: 1,
            state: 'stalk', stateT: 0, anim: 0,
            teleportT: BOSS_TELEPORT, volleyCd: 50, dashCd: 60,
            tpIndex: 0, deadT: 0, flash: 0, dashDir: -1, aimY: 0,
        },
        bolts: [],                         // { x, y, vx, flame? } — curse bolts; the demon's flame rides the same list
        halls: null,                       // { tick, score } — the both-halls milestone
        candle: { x: CANDLE.x, y: CANDLE.y, alive: true },
        ironCandle: { x: IRON_CANDLE.x, y: IRON_CANDLE.y, alive: true },
        niche: { x: NICHE.x, y: NICHE.y, alive: true, room: 0 },
        stopNiche: { x: STOP_NICHE.x, y: STOP_NICHE.y, alive: true, room: 1 },
        clockBlock: { x: CLOCK_BLOCK.x, y: CLOCK_BLOCK.y, alive: true },
        clock: {
            left: CLOCK_TICKS, done: false, broken: 0,
            candles: TIME_CANDLE_XS.map((x) => ({ x, y: 176, alive: true })),
        },
        // the corridor (#8135): the bone pillar door in the Gate Hall's west
        // wall, the four pillars that stand inside, and the bonewright that
        // walks there. Plain JSON — snapshot-safe like every other state.
        boneDoor: { alive: true },
        corridor: { pillars: CORRIDOR_PILLAR_XS.map(() => true), paid: false },
        corridorFoe: {
            x: CORRIDOR_FOE_X, y: GROUND_Y, facing: -1,
            hp: SKEL_HP, state: 'walk', stateT: 0, cooldown: 40,
            deadT: 0, anim: 0,
        },
        // the cathedral top (#8629, stage 2): the three vigil candles and the
        // two cursed heads that drift the open air. Plain JSON — snapshot-safe
        // like every other state.
        apex: {
            candles: APEX_CANDLE_XS.map((x) => ({ x, y: APEX_CANDLE_Y, alive: true })),
            cleared: false,
        },
        gorgons: GORGON_START_XS.map((x, i) => ({
            x, y: GORGON_Y + GORGON_AMP * Math.sin(GORGON_PHASES[i] + x * GORGON_K),
            dir: i === 0 ? 1 : -1, phase: GORGON_PHASES[i],
            hp: GORGON_HP, state: 'drift', stateT: 0, deadT: 0, flash: 0, anim: 0,
        })),
        glass: 0,                        // hourglass charges banked (flips left)
        orb: 0,                          // blessed dagger volleys banked (clock-room payout)
        cross: 0,                        // blessed boomerang charges banked (knight's fall)
        stop: 0,                         // watch charges banked (sconce drop)
        axe: 0,                          // axe charges banked (knight's fall)
        hw: 0,                           // holy-water charges banked (knight's fall)
        glassdrop: null,                 // { x, y, vy, restY, landed, room } while it exists
        crossdrop: null,                 // { x, y, vy, restY, landed, room } while it exists
        stopdrop: null,                  // { x, y, vy, restY, landed, room } while it exists
        msdrop: null,                    // { x, y, vy, restY, landed, room } — the morning star orb
        axedrop: null,                   // { x, y, vy, restY, landed, room } while it exists
        hwdrop: null,                    // { x, y, vy, restY, landed, room } while it exists
        coins: [],                       // [{ x, y, vy, restY, landed, room }] — the fallen's pay
        meatdrop: null,                  // { x, y, vy, restY, landed, room } — every 4th wage turns to meat (#12323)
        wages: 0,                        // coin-wages the keep has paid — the streak the meat law counts (#12323)
        bell: null,                      // { x, y, vy, restY, landed, room } — the bonewright's toll
        ringdrop: null,                  // { x, y, vy, restY, landed, room } — the Sovereign's ring
        slowT: 0,                        // ticks of slowed hall left; 0 = normal time
        stopT: 0,                        // ticks of frozen world left; 0 = normal time
        heart: null,                      // { x, y, vy, restY, landed } while it exists
        axes: [],                         // { x, y, vx, vy, spin }
        daggers: [],                      // { x, y, vx } — the keeper's thrown steel
        crosses: [],                      // { x, y, vx, dir, x0, t, hitOut, hitBack } — the boomerang
        paxes: [],                        // { x, y, vx, vy, spin } — the axe hurled back
        bottles: [],                      // { x, y, vx, vy, spin } — the flask lobbed
        flames: [],                       // { x, t, room } — the holy-water pillar burning
        room: 0,                          // 0 = Gate Hall, 1 = Vigil Hall
        trans: null,                      // { t, to } mid-descent; null otherwise
        events: [],                       // drained by the shell for SFX/paint
        prevA: false, prevB: false, prevUp: false,
        stats: { t1: 0, t2: 0, t3: 0, hearts: 0, kills: 0, thrown: 0, flips: 0, crosses: 0, stops: 0, axes: 0, coins: 0, holy: 0, meat: 0 },
        _hitSet: null,
    }
}

function hurtPlayer(gs, src) {
    const p = gs.player
    if (p.inv > 0 || p.state === 'dead') return
    // The ring's law: worn, the first wound of each pair costs no blood — the
    // blow still lands (knockback, grace, the hurt beat), only the hp does not
    // move. The second wound spends the promise: the count resets and the hp
    // goes. Eight hp, sixteen beats — the damage halved (the original's rule).
    if (p.ring) p.wound++
    if (p.ring && p.wound < 2) {
        gs.events.push({ t: 'ringblock', src })
    } else {
        if (p.ring) p.wound = 0
        p.hp--
        gs.events.push({ t: 'hit', src })
        if (p.hp <= 0) { killPlayer(gs, src); return }
    }
    p.state = 'hurt'
    p.stateT = 0
    p.inv = INV_TICKS
    const away = src === 'time' ? -p.facing : (gs._lastSrcX != null ? Math.sign(p.x - gs._lastSrcX) || -p.facing : -p.facing)
    p.vx = away * 1.5
    p.vy = -2.2
    p.onGround = false
}

function killPlayer(gs, reason) {
    const p = gs.player
    if (p.state === 'dead') return
    p.hp = 0
    p.state = 'dead'
    p.deadT = 0
    p.vy = -3.2
    p.onGround = false
    gs._endReason = reason
    gs.events.push({ t: 'die', reason })
}

function respawn(gs) {
    const p = gs.player
    p.x = gs.room === 2 ? ROOM2_SPAWN_X : gs.room === 1 ? ROOM1_SPAWN_X : gs.room === 3 ? ROOM3_SPAWN_X : gs.room === 4 ? ROOM4_SPAWN_X : gs.room === 5 ? ROOM5_SPAWN_X : SPAWN_X
    p.y = GROUND_Y; p.vx = 0; p.vy = 0
    p.facing = 1; p.onGround = true
    p.hp = PLAYER_HP; p.inv = 90
    p.state = 'idle'; p.stateT = 0; p.charge = 0; p.whipT = 0
    p.low = false; p.whipLow = false
    p.wound = 0                           // a fresh body: the ring's count starts clean
    // the hall you died in resets its foe — unless the foe is already dead
    // (a kill stands; deadT keeps counting toward the win). The clock room
    // has no foe: its law is the clock, and the clock refills — a fresh
    // attempt at the candles still standing (they stay broken).
    if (gs.room === 2) {
        if (gs.boss.state !== 'dead') resetBoss(gs)
    } else if (gs.room === 3) {
        gs.clock.left = CLOCK_TICKS
    } else if (gs.room === 4) {
        // the corridor resets its own bonewright — a kill stands, and the
        // broken pillars stay broken (the room is a place, not a once)
        const foe = gs.corridorFoe
        if (foe.state !== 'dead') {
            foe.x = CORRIDOR_FOE_X; foe.y = GROUND_Y; foe.facing = -1
            foe.hp = FOES.skel.hp; foe.state = 'walk'; foe.stateT = 0; foe.cooldown = 40; foe.deadT = 0
        }
    } else if (gs.room === 5) {
        // the top resets its own heads — a kill stands (the corridor's law),
        // and the broken vigil candles stay broken (the room is a place)
        for (let i = 0; i < gs.gorgons.length; i++) {
            const g = gs.gorgons[i]
            if (g.state !== 'dead') {
                g.x = GORGON_START_XS[i]; g.dir = i === 0 ? 1 : -1
                g.y = GORGON_Y + GORGON_AMP * Math.sin(g.phase + g.x * GORGON_K)
                g.hp = GORGON_HP; g.state = 'drift'; g.stateT = 0; g.deadT = 0; g.flash = 0
            }
        }
    } else {
        const foe = gs.room === 1 ? gs.knight : gs.skeleton
        if (foe.state !== 'dead') {
            const cfg = gs.room === 1 ? FOES.knight : FOES.skel
            foe.x = gs.room === 1 ? KNIGHT_SPAWN_X : SKEL_X
            foe.y = GROUND_Y; foe.facing = -1
            foe.hp = cfg.hp; foe.state = 'walk'; foe.stateT = 0; foe.cooldown = 40; foe.deadT = 0
        }
        // the roost wakes on its own feet — a kill stands (the corridor's law),
        // and the swoop's cooldown starts clean with the body
        if (gs.room === 0 && gs.bat.hp > 0 && gs.bat.state !== 'gone') {
            const b = gs.bat
            b.state = 'perch'; b.x = b.x0 = b.tx = BAT_PERCH.x; b.y = BAT_PERCH.y
            b.dir = 1; b.t = 0; b.cd = 0; b.vy = 0
        }
    }
    gs.axes = []
    gs.daggers = []
    gs.crosses = []
    gs.paxes = []
    gs.bottles = []
    gs.flames = []
    gs.bolts = []
    gs.events.push({ t: 'respawn' })
}

// The Sovereign waits below: a death in the throne room brings it back at
// full, veiled again. A crumble already begun stands (the win keeps coming).
function resetBoss(gs) {
    const b = gs.boss
    b.x = BOSS_X; b.y = GROUND_Y; b.facing = -1
    b.hp = BOSS_HP_VEIL; b.phase = 1
    b.state = 'stalk'; b.stateT = 0
    b.teleportT = BOSS_TELEPORT; b.volleyCd = 50; b.dashCd = 60
    b.tpIndex = 0; b.deadT = 0; b.flash = 0; b.dashDir = -1; b.aimY = 0
    gs.bolts = []
}

function whipRect(p) {
    const x0 = p.facing > 0 ? p.x + 4 : p.x - 4 - p.whipReach
    // the low sweep (#8070) rides the floor: head-height targets — the candle,
    // the niches, the Sovereign's crown — are simply out of reach.
    return { x0, x1: x0 + p.whipReach, y0: p.whipLow ? p.y - 16 : p.y - 32, y1: p.y }
}

function overlaps(ax0, ax1, ay0, ay1, bx0, bx1, by0, by1) {
    return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0
}

export function step(gs, input = {}) {
    if (gs.end || gs.phase !== 'play') return
    gs.tick++
    const p = gs.player

    // -------------------------------------------------------- hourglass --
    // A running glass counts down in real ticks — even while the keeper is
    // dead or mid-descent, the sand keeps falling. At zero the hall snaps
    // back to full rate.
    if (gs.slowT > 0) {
        gs.slowT--
        if (gs.slowT === 0) gs.events.push({ t: 'glassend' })
    }
    // The watch counts down in real ticks too — death and the descent do not
    // pause the freeze. At zero the world snaps back to full rate.
    if (gs.stopT > 0) {
        gs.stopT--
        if (gs.stopT === 0) gs.events.push({ t: 'stopend' })
    }

    // ---------------------------------------------------------- clock ----
    // The torch clock burns with the hall: a running glass halves it too, and
    // a running watch stops it dead. At zero it burns no further (#8782) —
    // the readout holds at 000 through the last fall instead of counting on
    // into the negatives.
    if (!hallHold(gs) && !stopHold(gs) && gs.timeLeft > 0) gs.timeLeft--
    if (gs.timeLeft <= 0 && !gs.trans && p.state !== 'dead') { gs._lastSrcX = null; killPlayer(gs, 'time') }

    // ------------------------------------------------------ transition --
    // Mid-descent: the clock runs, the world holds its breath. At the
    // midpoint the hall swaps; the foe and any axes in flight stay frozen
    // until the traveler lands. DESCENT_TICKS long, swap at half.
    if (gs.trans) {
        gs.trans.t++
        if (gs.trans.t * 2 === DESCENT_TICKS) {
            gs.room = gs.trans.to
            // the clock room lands on the floor; the way back from it lands
            // ON the gallery it came from — every other swap lands on a floor
            if (gs.trans.to === 3) {
                p.x = ROOM3_SPAWN_X; p.y = GROUND_Y
            } else if (gs.trans.to === 4) {
                // into the corridor: land at its west end, by the door
                p.x = ROOM4_SPAWN_X; p.y = GROUND_Y
            } else if (gs.trans.to === 5) {
                // into the cathedral top: land at its west end, by the arch
                p.x = ROOM5_SPAWN_X; p.y = GROUND_Y
            } else if (gs.trans.to === 1 && gs.trans.from === 5) {
                // back down from the top: land ON the gallery's east end it came
                // from — facing west (he held left into the door), the slash
                // law's own landing, the clock room's gallery law mirrored
                p.x = ROOM1_R5_RETURN_X; p.y = GALLERY.y
            } else if (gs.trans.to === 0 && gs.trans.from === 4) {
                // out of the corridor: land at the Gate Hall's WEST end — the
                // door you came through. The generic else would wrongly land
                // at the hall's east edge, by the stair.
                p.x = SPAWN_X; p.y = GROUND_Y
            } else if (gs.trans.to === 1 && gs.trans.from === 3) {
                p.x = ROOM1_GALLERY_X; p.y = GALLERY.y
            } else if (gs.trans.to === 1 && gs.trans.from === 2) {
                // back up the throne's stair: the Vigil Hall's right edge, the
                // foot of the hidden way down — the same six-past-the-edge rule
                // ROOM0_RETURN_X keeps for the Gate Hall's stair
                p.x = ROOM1_R2_RETURN_X; p.y = GROUND_Y
            } else {
                p.x = gs.room === 2 ? ROOM2_SPAWN_X : gs.room === 1 ? ROOM1_SPAWN_X : ROOM0_RETURN_X
                p.y = GROUND_Y
            }
            p.vx = 0; p.vy = 0; p.onGround = true
            p.state = 'idle'; p.stateT = 0; p.charge = 0; p.whipT = 0
            p.low = false; p.whipLow = false
            gs.axes = []
            gs.daggers = []
            gs.crosses = []
            gs.paxes = []
            gs.bolts = []
            gs.events.push({ t: 'arrive', room: gs.room })
        }
        if (gs.trans.t >= DESCENT_TICKS) gs.trans = null
        gs.prevA = !!input.a; gs.prevB = !!input.b; gs.prevUp = !!input.up
        return
    }

    // ---------------------------------------------------------- player ----
    p.anim++
    if (p.inv > 0) p.inv--
    const aHeld = !!input.a, bHeld = !!input.b
    const aEdge = aHeld && !gs.prevA
    const bEdge = bHeld && !gs.prevB

    if (p.state === 'dead') {
        p.deadT++
        p.vy += GRAV
        p.y += p.vy
        p.x += p.vx
        if (p.deadT >= DEAD_TICKS) {
            if (gs._endReason === 'time') {
                // The clock ran out — the run is over (#8782). The fall played
                // once for the last life; there is no respawn into a clock
                // already at zero, and no life drains behind it. CONTINUE
                // still offers a fresh clock (continueRun resets timeLeft).
                gs.phase = 'lost'
                gs.end = { reason: 'time' }
            } else {
                gs.lives--
                if (gs.lives <= 0) { gs.phase = 'lost'; gs.end = { reason: gs._endReason || 'slain' } }
                else respawn(gs)
            }
        }
        gs.prevA = aHeld; gs.prevB = bHeld; gs.prevUp = !!input.up
        stepFoes(gs)
        stepProjectiles(gs)
        stepDaggers(gs)
        stepCrosses(gs)
        stepPaxes(gs)
        stepBottles(gs)
        stepFlames(gs)
        return
    }

    if (p.state === 'hurt') {
        p.stateT++
        p.vy += GRAV
        p.y += p.vy
        p.x += p.vx
        p.x = Math.max(WALL_L + 7, Math.min(WALL_R - 7, p.x))   // the wall law holds in the stagger too — a blow never carries the keeper through a wall
        if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true }
        if (p.stateT >= HURT_TICKS) p.state = p.onGround ? 'idle' : 'air'
        gs.prevA = aHeld; gs.prevB = bHeld; gs.prevUp = !!input.up
        stepFoes(gs)
        stepProjectiles(gs)
        stepDaggers(gs)
        stepCrosses(gs)
        stepPaxes(gs)
        stepBottles(gs)
        stepFlames(gs)
        return
    }

    // ---------------------------------------------------------- stairs ---
    // Mounted on the strip: climb (up/right) or descend (down/left) at
    // STAIR_SPEED on BOTH axes — the 45° strip is 48 px of run, so a full
    // climb from the foot is exactly 96 ticks. No whip, no jump, no air
    // control: the climb is a commitment, exactly as the original asks of
    // you. Auto-dismount at either end. A hurt knockback shakes you off.
    if (p.state === 'stair') {
        p.vx = 0; p.vy = 0
        if (input.up || input.right) {
            p.x += STAIR_SPEED; p.y -= STAIR_SPEED; p.facing = 1
            if (p.x >= STAIR_TOP_X) {
                p.x = STAIR_TOP_X; p.y = GALLERY.y; p.onGround = true; p.state = 'idle'
                gs.events.push({ t: 'stairend' })
            }
        } else if (input.down || input.left) {
            p.x -= STAIR_SPEED; p.y += STAIR_SPEED; p.facing = -1
            if (p.x <= STAIR_BASE_X) {
                p.x = STAIR_BASE_X; p.y = GROUND_Y; p.onGround = true; p.state = 'idle'
                gs.events.push({ t: 'stairend' })
            }
        }
        gs.prevA = aHeld; gs.prevB = bHeld; gs.prevUp = !!input.up
        stepFoes(gs)
        stepProjectiles(gs)
        stepDaggers(gs)
        stepCrosses(gs)
        stepPaxes(gs)
        stepBottles(gs)
        stepFlames(gs)
        return
    }

    // charge / whip lock the body (the original: you stand and swing)
    if (p.state === 'charge') {
        if (aHeld) {
            p.charge = Math.min(p.charge + 1, WHIP_CHARGE_CAP)
        } else {
            const tier = tierFor(p.charge)
            p.whipTier = tier
            // the morning star's chain: longer lash, quicker swing — the bite
            // does not grow (the original's rule)
            p.whipDur = WHIP_TIERS[tier].dur - (p.ms ? MS_DUR_CUT : 0)
            p.whipReach = WHIP_TIERS[tier].reach + (p.ms ? MS_REACH : 0)
            p.whipT = 0
            p.vx = 0                    // stand and swing — the feet stay planted
            p.state = 'whip'
            p.charge = 0
            p.whipLow = p.low           // the squat's lash sweeps the floor (#8070)
            p.low = false
            gs._hitSet = new Set()
            gs.stats[tier === 0 ? 't1' : tier === 1 ? 't2' : 't3']++
            gs.events.push({ t: 'whip', tier, low: p.whipLow })
        }
    } else if (p.state === 'whip') {
        p.whipT++
        if (p.whipT >= p.whipDur) {
            // the stance survives the lash: ↓ still held on the floor is the
            // crouch again — the squat's keeper stays low (#8070)
            p.state = p.onGround ? (p.whipLow && input.down ? 'crouch' : 'idle') : 'air'
            p.whipT = 0
            p.whipLow = false
        }
    } else if (p.state === 'throw') {
        // the throw locks the body (the original: you plant and hurl) — the
        // dagger keeps its spawn-time flight even if the keeper turns
        p.stateT++
        if (p.stateT >= THROW_TICKS) { p.state = 'idle'; p.stateT = 0 }
    } else {
        // idle / walk / air / crouch — free to move, charge, jump or crouch
        if (p.landT > 0) p.landT--
        // Mount the strip: grounded, within its x-range, the strip line close
        // enough to grab (STAIR_GRAB), and the UP EDGE — up is the intention,
        // pressed at the strip's foot. Walking right under the strip never
        // mounts, and holding up can never re-mount you at the strip's ends
        // (the dismount loop the held law would spin).
        if (gs.room === 1 && input.up && !gs.prevUp && p.onGround &&
            p.x >= STAIR_BASE_X && p.x <= STAIR_TOP_X &&
            Math.abs(p.y - stairLine(p.x)) <= STAIR_GRAB) {
            p.x = Math.max(STAIR_BASE_X, Math.min(STAIR_TOP_X, p.x))
            p.y = stairLine(p.x)
            p.vx = 0; p.vy = 0
            p.state = 'stair'
            gs.events.push({ t: 'stair' })
        } else if (aEdge) {
            // ↑+A with a blessed cross in hand is the HURL — the boomerang
            // leaves the keeper's hand and comes home to the throw point.
            // ↓+A with hearts in the quiver is the throw; anything else —
            // standing, airborne, or an empty hand — is the charge. The
            // crouch-whip fires on release with normal tiers: the whip is
            // never taken away.
            if (p.onGround && input.up && gs.hearts > 0 && gs.cross > 0 && gs.crosses.length === 0) throwCross(gs)
            else if (p.onGround && input.down && gs.hearts > 0) throwDagger(gs)
            else {
                // the squat's lash (#8070): ↓+A at 0 hearts on the floor charges
                // FROM the crouch — the keeper never stands to swing. Airborne
                // ↓+A is the plain charge (no floor to sweep).
                p.state = 'charge'; p.charge = 0; p.vx = 0
                p.low = !!(p.onGround && input.down && gs.hearts === 0)
            }   // the keeper plants: no slide into the swing
        } else if (bEdge && p.onGround) {
            // ↑+B with a watch in hand is the STOPWATCH — the world holds
            // still for STOP_TICKS. B on the ground with a glass charge is
            // the FLIP, not a jump; an empty hand jumps as ever. The watch
            // never eats the jump, the flip, or itself: one freeze at a time,
            // and no hearts no raise. Up is the watch's own intent — B alone
            // stays the utility hand's.
            if (input.up && gs.stop > 0 && gs.hearts > 0 && gs.stopT === 0) raiseStopwatch(gs)
            else if (input.down && gs.axe > 0 && gs.hearts > 0 && gs.paxes.length === 0) throwAxe(gs)
            // steel first, then flame: the axe's branch answers before the
            // water's — and the water needs its own air (one flask, one
            // pillar): the B-edge taken in flight is the air lob (#12335)
            else if (input.down && gs.hw > 0 && gs.hearts > 0 && gs.bottles.length === 0 && gs.flames.length === 0) throwHolyWater(gs)
            else if (gs.glass > 0) {
                gs.glass--
                gs.slowT = GLASS_TICKS
                gs.stats.flips++
                gs.events.push({ t: 'glass' })
            } else {
                p.vy = JUMP_V
                p.onGround = false
                p.vx = (input.right ? WALK : 0) - (input.left ? WALK : 0)
                p.state = 'air'
                gs.events.push({ t: 'jump' })
            }
        }
        else if (bEdge && !p.onGround && p.state === 'air' && gs.hw > 0 && gs.hearts > 0 &&
            gs.bottles.length === 0 && gs.flames.length === 0) {
            // the water's own air (#12335): B taken in a clean jump is the
            // flask's combo — the ground chain owns the standing hand, and
            // the air was dead input. One heart, one charge, one bottle on
            // the water's own law; the release needs no plant (there is no
            // floor to plant on), so the keeper keeps their arc — no vx
            // zeroing, no pose lock. No water, no hearts, a bottle already
            // flying, a pillar burning, or a pose-locked state: the air
            // stays dead, as it was.
            throwHolyWaterAir(gs)
        }
        else if (p.onGround && input.down) { p.state = 'crouch'; p.vx = 0 }

        if (p.state === 'crouch') {
            // the crouch stance: planted — no walking under the held
            // direction, and the descent gate (idle/walk only) never fires
            p.vx = 0
            if (!input.down) p.state = 'idle'
        } else if (p.state !== 'charge' && p.state !== 'whip' && p.state !== 'stair' && p.state !== 'throw') {
            if (p.onGround) {
                if (input.left && !input.right) { p.vx = -WALK; p.facing = -1; p.state = 'walk' }
                else if (input.right && !input.left) { p.vx = WALK; p.facing = 1; p.state = 'walk' }
                else { p.vx = 0; if (p.state === 'walk') p.state = 'idle' }
            }
            // air: vx stays locked from takeoff — no air control, ever
        }
    }

    // physics
    if (!p.onGround) {
        p.vy += GRAV
        p.y += p.vy
        p.x += p.vx
        if (gs.room === 0) {
            // one-way ledge: land only from above, falling
            if (p.vy > 0 && p.y >= PLAT.y && p.y - p.vy <= PLAT.y + 1 && p.x >= PLAT.l - 2 && p.x <= PLAT.r + 2) {
                p.y = PLAT.y; p.vy = 0; p.onGround = true
                if (p.state === 'air') { p.state = 'idle'; p.landT = 6 }
            }
        } else if (gs.room === 1) {
            // the gallery: one-way, land only from above, falling
            if (p.vy > 0 && p.y >= GALLERY.y && p.y - p.vy <= GALLERY.y + 1 && p.x >= GALLERY.l - 2 && p.x <= GALLERY.r + 2) {
                p.y = GALLERY.y; p.vy = 0; p.onGround = true
                if (p.state === 'air') { p.state = 'idle'; p.landT = 6 }
            }
            // the head-bump law: rising under the gallery, the head may not
            // cross the gallery line. The stairs are the ONLY way up — this
            // is the audit, not a vibe. Clamp the feet to GALLERY.y + HEAD_H
            // (head exactly at the line), kill the rise, announce it.
            if (p.vy < 0 && p.x >= GALLERY.l - 2 && p.x <= GALLERY.r + 2 &&
                p.y - HEAD_H < GALLERY.y && p.y - p.vy - HEAD_H >= GALLERY.y) {
                p.y = GALLERY.y + HEAD_H; p.vy = 0
                gs.events.push({ t: 'bonk' })
            }
            // falling onto the strip line mounts it (any x in the strip range)
            if (!p.onGround && p.vy > 0 && p.x >= STAIR_BASE_X && p.x <= STAIR_TOP_X) {
                const ly = stairLine(p.x)
                if (p.y >= ly && p.y - p.vy <= ly + 1) {
                    p.y = ly; p.vy = 0; p.onGround = true; p.state = 'stair'; p.vx = 0
                    gs.events.push({ t: 'stair' })
                }
            }
        }
        if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true; if (p.state === 'air') { p.state = 'idle'; p.landT = 6 } }
    } else {
        p.x += p.vx
        const onLedge = gs.room === 0
            ? (p.x >= PLAT.l - 2 && p.x <= PLAT.r + 2 && Math.abs(p.y - PLAT.y) < 2)
            : gs.room === 1
                ? (p.x >= GALLERY.l - 2 && p.x <= GALLERY.r + 2 && Math.abs(p.y - GALLERY.y) < 2)
                : false
        if (p.y < GROUND_Y && !onLedge) {
            // walked off the ledge edge into the air
            p.onGround = false; p.vy = 0
        }
    }
    p.x = Math.max(WALL_L + 7, Math.min(WALL_R - 7, p.x))

    // whip hits — the candle, the sconce and the foe of the room you stand in
    if (p.state === 'whip' && p.whipT >= WHIP_HIT_FROM && p.whipT < p.whipDur + WHIP_HIT_TO) {
        const r = whipRect(p)
        const c = gs.room === 0 ? gs.candle : gs.room === 1 ? gs.ironCandle : null
        const n = gs.room === 0 ? gs.niche : null
        const foe = gs.room === 0 ? gs.skeleton : gs.room === 1 ? gs.knight : gs.room === 2 ? gs.boss : gs.room === 4 ? gs.corridorFoe : null
        const cfg = gs.room === 0 ? FOES.skel : gs.room === 1 ? FOES.knight : gs.room === 4 ? FOES.skel : null
        if (c && c.alive && overlaps(r.x0, r.x1, r.y0, r.y1, c.x - 7, c.x + 7, c.y - 7, c.y + 7)) {
            breakCandle(gs, c)
        }
        if (n && n.alive && overlaps(r.x0, r.x1, r.y0, r.y1, n.x - 8, n.x + 8, n.y - 8, n.y + 8)) {
            breakNiche(gs)
        }
        // the swoop in the band answers the lash (#12312): the hover is the
        // cut-down window, and the climb passes through it on the way home
        const bat = gs.room === 0 ? gs.bat : null
        if (bat && bat.hp > 0 && bat.state !== 'perch' && bat.state !== 'gone' &&
            overlaps(r.x0, r.x1, r.y0, r.y1, bat.x - 7, bat.x + 7, bat.y - 7, bat.y + 7)) {
            hitBat(gs)
        }
        // the bone pillar door at the Gate Hall's west wall: any lash tier
        // breaks it — the corridor's door (the gilded block's own law)
        if (gs.room === 0 && gs.boneDoor.alive &&
            overlaps(r.x0, r.x1, r.y0, r.y1, BONE_DOOR_X - 8, BONE_DOOR_X + 8, GROUND_Y - 40, GROUND_Y)) {
            breakBoneDoor(gs)
        }
        // the gilded block on the Vigil gallery: any lash breaks it — the
        // doorway it leaves is the clock room's door (room-locked, like all
        // of the keep's secrets)
        if (gs.room === 1 && gs.clockBlock.alive &&
            overlaps(r.x0, r.x1, r.y0, r.y1, gs.clockBlock.x - 8, gs.clockBlock.x + 8, gs.clockBlock.y - 8, gs.clockBlock.y + 8)) {
            breakClockBlock(gs)
        }
        // the watch's sconce on the Vigil gallery: any lash breaks it — the
        // watch drops onto the gallery it fell from (the niche's own law)
        if (gs.room === 1 && gs.stopNiche.alive &&
            overlaps(r.x0, r.x1, r.y0, r.y1, gs.stopNiche.x - 8, gs.stopNiche.x + 8, gs.stopNiche.y - 8, gs.stopNiche.y + 8)) {
            breakStopNiche(gs)
        }
        // the clock room: the gilded candles answer the whip like any candle —
        // score and room time, no heart (the keep's economy stays the keep's)
        if (gs.room === 3) {
            for (const tc of gs.clock.candles) {
                if (tc.alive && overlaps(r.x0, r.x1, r.y0, r.y1, tc.x - 7, tc.x + 7, tc.y - 7, tc.y + 7)) {
                    breakTimeCandle(gs, tc)
                }
            }
        }
        // the corridor: the bone pillars answer the whip like the clock
        // candles — score per pillar, and the fourth's absence pays the cache
        if (gs.room === 4) {
            for (let i = 0; i < gs.corridor.pillars.length; i++) {
                if (gs.corridor.pillars[i] && overlaps(r.x0, r.x1, r.y0, r.y1,
                    CORRIDOR_PILLAR_XS[i] - 8, CORRIDOR_PILLAR_XS[i] + 8, GROUND_Y - 40, GROUND_Y)) {
                    breakCorridorPillar(gs, i)
                }
            }
        }
        // the top (#8629 stage 2): the cursed heads answer the whip like any
        // foe — one head per swing — and the vigil candles answer like any
        // candle, score and no heart (the cache banks on the clear, the
        // corridor's own law; the single heart slot is never contested)
        if (gs.room === 5) {
            gorgonHit(gs, r.x0, r.x1, r.y0, r.y1, p.facing)
            for (const ac of gs.apex.candles) {
                if (ac.alive && overlaps(r.x0, r.x1, r.y0, r.y1, ac.x - 7, ac.x + 7, ac.y - 7, ac.y + 7)) {
                    breakApexCandle(gs, ac)
                }
            }
        }
        if (gs.room === 2) {
            // The Sovereign's law, read through bossSteel: the crown is the
            // only weak point while the king stands — and every part of the
            // demon beneath the crown tolls. One answer per swing, like any
            // other foe.
            if (!gs._hitSet.has('boss')) {
                const answer = bossSteel(gs, r.x0, r.x1, r.y0, r.y1)
                if (answer === 'toll') {
                    gs._hitSet.add('boss')
                    hitBoss(gs)
                } else if (answer === 'clang') {
                    gs._hitSet.add('boss')
                    gs.events.push({ t: 'clang' })
                }
            }
        } else if (foe && foe.hp > 0 && foe.state !== 'dead' && !gs._hitSet.has('foe')) {
            if (overlaps(r.x0, r.x1, r.y0, r.y1, foe.x - 8, foe.x + 8, foe.y - 28, foe.y)) {
                gs._hitSet.add('foe')
                hitFoe(gs, foe, cfg, p.facing)
            }
        }
    }

    // heart pickup — only in the room it fell in (a heart left behind waits)
    if (gs.heart && !gs.heart.taken) {
        const h = gs.heart
        if (!h.landed) {
            h.vy += 0.2
            h.y += h.vy
            if (h.y >= h.restY) { h.y = h.restY; h.landed = true; h.vy = 0 }
        }
        if (h.landed && h.room === gs.room && Math.abs(p.x - h.x) < 11 && Math.abs(p.y - h.y) < 24) {
            h.taken = true
            gs.heart = null
            gs.hearts++
            gs.stats.hearts++
            gs.score += 100
            gs.events.push({ t: 'heart' })
        }
    }

    // the hourglass drop — the same promise as the heart: it falls where it
    // broke, waits in its hall, and banks when the keeper stands on it
    if (gs.glassdrop && !gs.glassdrop.taken) {
        const d = gs.glassdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            d.taken = true
            gs.glassdrop = null
            gs.glass++
            gs.events.push({ t: 'glassget' })
        }
    }

    // the knight's drop — the blessed cross falls where he fell, waits in its
    // hall, and banks when the keeper stands on it. No score: the steel is
    // the prize (the niche's law). CROSS_CHARGES land in hand per drop.
    if (gs.crossdrop && !gs.crossdrop.taken) {
        const d = gs.crossdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            d.taken = true
            gs.crossdrop = null
            gs.cross += CROSS_CHARGES
            gs.events.push({ t: 'crossget' })
        }
    }

    // the axe's drop — the knight's own weapon falls beside his cross, nine px
    // west of where he fell, and banks when the keeper stands on it. No score:
    // the steel is the prize. AXE_CHARGES land in hand per drop.
    if (gs.axedrop && !gs.axedrop.taken) {
        const d = gs.axedrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            d.taken = true
            gs.axedrop = null
            gs.axe += AXE_CHARGES
            gs.events.push({ t: 'axeget' })
        }
    }

    // the flask's drop — holy water falls eighteen px west of where the knight
    // fell, past the axe on the steel row's far end. It banks when the keeper
    // stands on it. No score: the water is the prize. HW_CHARGES land in hand
    // per drop — fewer than the axe's three, because the pillar denies ground.
    if (gs.hwdrop && !gs.hwdrop.taken) {
        const d = gs.hwdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            d.taken = true
            gs.hwdrop = null
            gs.hw += HW_CHARGES
            gs.events.push({ t: 'hwget' })
        }
    }

    // the watch's drop — the same promise as the glass: it falls onto the
    // gallery it broke from, waits in its hall, and banks when the keeper
    // stands on it. No score: the watch is the prize (the niche's law).
    // STOP_CHARGES land in hand per drop. From the floor it is out of reach
    // (the pickup window is 24 px, the gallery 53 above the drop) — climb.
    if (gs.stopdrop && !gs.stopdrop.taken) {
        const d = gs.stopdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            d.taken = true
            gs.stopdrop = null
            gs.stop += STOP_CHARGES
            gs.events.push({ t: 'stopget' })
        }
    }

    // the iron candle's drop — the morning star falls beside the heart it
    // guards, waits in the Vigil Hall, and banks on the walk-over. No score:
    // the chain is the prize (the niche's law). Once worn it is worn for the
    // rest of the run: MS_REACH px of extra lash, MS_DUR_CUT ticks off the
    // swing, and the bite does not grow (the original's rule).
    if (gs.msdrop && !gs.msdrop.taken) {
        const d = gs.msdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            d.taken = true
            gs.msdrop = null
            p.ms = 1
            gs.events.push({ t: 'msget', x: d.x, y: d.y })
        }
    }

    // the coins — the fallen's pay, in the hall they fell in. They wait like
    // any drop and bank on the walk-over: score, never ammo. No randomness:
    // the foe's fall is the drop, deterministic as the sim's every beat.
    for (let i = gs.coins.length - 1; i >= 0; i--) {
        const d = gs.coins[i]
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            gs.coins.splice(i, 1)
            gs.score += COIN_SCORE
            gs.stats.coins++
            gs.events.push({ t: 'coin' })
        }
    }

    // the meat — every MEAT_EVERY-th coin-wage the keep pays turns to meat
    // (#12323): the original's halls drop food from their fallen, and this
    // keep's keepers heal on it. It waits in the room it fell in like any
    // drop and banks on the walk-over: blood, never score. MEAT_HEAL is half
    // the bar — a full meal, never a full cure.
    if (gs.meatdrop) {
        const d = gs.meatdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            gs.meatdrop = null
            gs.stats.meat++
            p.hp = Math.min(PLAYER_HP, p.hp + MEAT_HEAL)
            gs.events.push({ t: 'meat' })
        }
    }

    // the ancestral bell — the bonewright's own toll, worth ten coins. Once
    // per run; it waits in the corridor like any drop, and banks on the
    // walk-over. No ammo, no bank: the bell is pure score (the keep's law).
    if (gs.bell) {
        const d = gs.bell
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            gs.bell = null
            gs.score += BELL_SCORE
            gs.events.push({ t: 'bell' })
        }
    }

    // the ring — the Sovereign's own, dropped where the veil burned. No
    // score: the ring is the prize. Worn once found, for the rest of the run
    // (the morning star's law): its promise halves the damage taken, and the
    // count resets on every fresh body.
    if (gs.ringdrop) {
        const d = gs.ringdrop
        if (!d.landed) {
            d.vy += 0.2
            d.y += d.vy
            if (d.y >= d.restY) { d.y = d.restY; d.landed = true; d.vy = 0 }
        }
        if (d.landed && d.room === gs.room && Math.abs(p.x - d.x) < 11 && Math.abs(p.y - d.y) < 24) {
            gs.ringdrop = null
            p.ring = true
            p.wound = 0
            gs.events.push({ t: 'ringget', x: d.x, y: d.y })
        }
    }

    // ------------------------------------------------------ clock room --
    // The room's own clock burns only while the keeper stands inside it, and
    // the glass slows it like every hall clock (hallHold — the slice-5 glass
    // has somewhere to spend itself); the watch stops it dead (stopHold). At
    // zero the room is sealed and the keeper is spat back to the gallery: no
    // payout for a lost race.
    if (gs.room === 3 && !gs.clock.done && p.state !== 'dead' && !hallHold(gs) && !stopHold(gs)) {
        gs.clock.left--
        if (gs.clock.left <= 0) expireClockRoom(gs)
    }

    // ------------------------------------------------------ descend ------
    // The way down / the way back, by intention: hold the direction at the
    // hall's edge. Knockback (hurt) can't trigger it — the state gate holds.
    if (p.onGround && (p.state === 'idle' || p.state === 'walk')) {
        if (gs.room === 0 && p.x >= DESCEND_R0_X && input.right) startDescent(gs, 1)
        else if (gs.room === 1 && p.x <= DESCEND_R1_X && input.left) startDescent(gs, 0)
        // the hidden way down: the iron flame lights the stair below the
        // Vigil Hall's right edge. Plain wall without it — the audit knows.
        else if (gs.room === 1 && p.x >= DESCEND_R2_X && input.right && !gs.ironCandle.alive) startDescent(gs, 2)
        // the way back up: the throne room's left wall keeps the dark stair the
        // keeper arrived by — hold left at its foot. The foe law holds: leave
        // mid-crumble and the crumble waits in the empty throne, the win stands.
        else if (gs.room === 2 && p.x <= RETURN_R2_X && input.left) startDescent(gs, 1)
        // the clock room: the gilded block's absence opens the gallery's left
        // end — on the gallery, block broken, room not yet sealed. Plain edge
        // without it, sealed once cleared or expired.
        else if (gs.room === 1 && p.x <= CLOCK_DOOR_X && input.left && Math.abs(p.y - GALLERY.y) < 2 &&
            !gs.clockBlock.alive && !gs.clock.done) startDescent(gs, 3)
        // the way back from the clock room: hold right at its right edge —
        // the door is a door, not a one-way like the throne's
        else if (gs.room === 3 && p.x >= CLOCK_EXIT_X && input.right) startDescent(gs, 1)
        // the bone corridor: the broken pillar's doorway at the Gate Hall's
        // west wall — hold left there to slip inside. Plain wall without the
        // break, the audit knows (the clock door's own law).
        else if (gs.room === 0 && p.x <= CORRIDOR_DOOR_X && input.left && !gs.boneDoor.alive) startDescent(gs, 4)
        // the way back from the corridor: hold right at its right edge — the
        // door is a door, not a one-way
        else if (gs.room === 4 && p.x >= ROOM4_EXIT_X && input.right) startDescent(gs, 0)
        // the ascent (#8629 stage 2): the broken arch above the Vigil gallery's
        // east end — hold ↑ there, ON the gallery (the stair law's own
        // intention). Up ALONE is the climb; up+A/B stays the utility hand's
        // (the cross, the watch) — the keep's own separation. The floor's hidden
        // descent is a different axis and level; no conflict, and the audit
        // knows both.
        else if (gs.room === 1 && input.up && !aHeld && !bHeld && p.x >= ASCEND_R5_X &&
            Math.abs(p.y - GALLERY.y) < 2) startDescent(gs, 5)
        // the way back from the top: hold left at its west arch — the door is a
        // door, not a one-way (the clock room's and corridor's own law)
        else if (gs.room === 5 && p.x <= ROOM5_EXIT_X && input.left) startDescent(gs, 1)
    }

    gs.prevA = aHeld; gs.prevB = bHeld; gs.prevUp = !!input.up
    stepFoes(gs)
    stepProjectiles(gs)
    stepDaggers(gs)
    stepCrosses(gs)
    stepPaxes(gs)
    stepBottles(gs)
    stepFlames(gs)
}

function heartRestY(room, x) {
    // a heart from the iron candle rests on the gallery surface; any other
    // heart rests on the floor
    if (room === 1 && x >= GALLERY.l && x <= GALLERY.r) return GALLERY.y - 5
    return GROUND_Y - 5
}

function startDescent(gs, to) {
    gs.trans = { t: 0, to, from: gs.room }
    gs.player.state = 'descend'
    gs.events.push({ t: 'descend', to })
}

function stepFoes(gs) {
    // the hourglass hold: on the hall's off-beat, nothing in it moves
    if (hallHold(gs)) return
    // only the foe of the room you are in acts; the other hall holds still.
    // The clock room holds no foe at all — the challenge is the clock.
    // The stopwatch holds the LIVING: a crumble already begun keeps falling
    // (the dead do not rise), and the Sovereign never holds — the source's
    // boss law.
    const held = stopHold(gs)
    if (gs.room === 0) {
        if (!held || gs.skeleton.state === 'dead') stepFoe(gs, gs.skeleton, FOES.skel)
        // the roost is living: the watch holds it mid-swoop; a crumble already
        // begun keeps falling (the dead do not rise — the skeleton's own law)
        if (!held || gs.bat.hp <= 0 || gs.bat.state === 'gone') stepBat(gs)
    }
    else if (gs.room === 1) { if (!held || gs.knight.state === 'dead') stepFoe(gs, gs.knight, FOES.knight) }
    else if (gs.room === 2) stepBoss(gs)
    else if (gs.room === 4) { if (!held || gs.corridorFoe.state === 'dead') stepFoe(gs, gs.corridorFoe, FOES.skel) }
    // the top's heads: living, so the watch holds them (a crumble already begun
    // keeps falling — the dead do not rise), the Sovereign's exemption is the
    // Sovereign's
    else if (gs.room === 5) { for (const g of gs.gorgons) { if (!held || g.state === 'dead') stepGorgon(gs, g) } }
}

// The roost's law (#12312): perch reads the RELEASE of the lash near the
// roost; dive gathers down the trigger's column to the lash's own band;
// hover is the cut-down window (the body circles, no bite); climb returns;
// the dead fall where they stand and pay like any fall. The gather is slow
// enough (BAT_DIVE_TICKS) that a slash released on the wake never lands on
// the body — the swoop answers the lash, it does not punish it.
export function stepBat(gs) {
    const b = gs.bat
    const p = gs.player
    if (b.state === 'gone') { b.deadT++; return }
    if (b.hp <= 0) {
        // the cut-down swoop: it falls, it lands, it pays the keep's wage
        b.vy += 0.35
        b.y += b.vy
        if (b.y >= GROUND_Y - 4) {
            b.y = GROUND_Y - 4
            b.state = 'gone'; b.deadT = 0
            gs.coins.push({ x: b.x, y: b.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 0 })
        }
        return
    }
    if (b.state === 'perch') {
        if (b.cd > 0) b.cd--
        if (b.cd <= 0 && p.state === 'whip' && p.whipT <= 2 && Math.abs(p.x - b.x) <= BAT_TRIGGER_X) {
            b.state = 'dive'; b.t = 0
            b.x0 = b.x; b.tx = p.x
            b.dir = Math.sign(p.x - b.x) || 1
            gs.events.push({ t: 'batdive' })
        }
        return
    }
    if (b.state === 'dive') {
        b.t++
        const k = b.t / BAT_DIVE_TICKS
        b.y = BAT_PERCH.y + (BAT_BAND_Y - BAT_PERCH.y) * k * k
        b.x = b.x0 + (b.tx - b.x0) * k + Math.sin(b.t * 0.3) * 5
        b.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, b.x))
        // the body is the bite — on the gather only, and only against a
        // COMMITTED keeper (the coil's own beats: idle, crouch, charge, whip,
        // throw). A keeper walking out of the column walks out clean: the
        // swoop takes the standing keeper, which is the read the screech
        // gives — fifty-two ticks of gathering over a coil that never moved.
        const committed = p.state === 'idle' || p.state === 'crouch' ||
            p.state === 'charge' || p.state === 'whip' || p.state === 'throw'
        if (p.inv <= 0 && p.state !== 'dead' && committed &&
            overlaps(b.x - 6, b.x + 6, b.y - 6, b.y + 6, p.x - 8, p.x + 8, p.y - 31, p.y + 2)) {
            gs._lastSrcX = b.x
            hurtPlayer(gs, 'touch')
        }
        if (b.t >= BAT_DIVE_TICKS) { b.state = 'hover'; b.t = 0 }
        return
    }
    if (b.state === 'hover') {
        b.t++
        b.y = BAT_BAND_Y + Math.sin(b.t * 0.45) * 3
        if (b.t >= BAT_HOVER_TICKS) { b.state = 'climb'; b.t = 0 }
        return
    }
    if (b.state === 'climb') {
        b.t++
        const k = b.t / BAT_CLIMB_TICKS
        b.y = BAT_BAND_Y + (BAT_PERCH.y - BAT_BAND_Y) * k
        b.x += (BAT_PERCH.x - b.x) * 0.15
        if (b.t >= BAT_CLIMB_TICKS) {
            b.state = 'perch'; b.x = b.x0 = b.tx = BAT_PERCH.x; b.y = BAT_PERCH.y
            b.t = 0; b.cd = BAT_COOLDOWN
        }
        return
    }
}

// The cursed heads — the original's flying-head law, new to the keep. Each
// drifts at GORGON_VX, ping-pong at the walls, its height a fixed sine road
// (never a coin-flip); the road troughs through the whip's own band, so the
// timing IS the fight. Contact bites like every foe's; the stun is its own
// immunity window (no steel path can double-dip a head in one beat).
function stepGorgon(gs, g) {
    g.anim++
    if (g.state === 'dead') { g.deadT++; return }
    if (g.state === 'hurt') {
        g.stateT++
        if (g.flash > 0) g.flash--
        if (g.stateT >= GORGON_HURT) { g.state = 'drift'; g.stateT = 0 }
        return                                  // a stunned head hangs, then resumes its road
    }
    if (g.flash > 0) g.flash--
    g.x += g.dir * GORGON_VX
    if (g.x <= WALL_L + 8) { g.x = WALL_L + 8; g.dir = 1 }
    else if (g.x >= WALL_R - 8) { g.x = WALL_R - 8; g.dir = -1 }
    g.y = GORGON_Y + GORGON_AMP * Math.sin(g.phase + g.x * GORGON_K)
    const p = gs.player
    if (Math.abs(p.x - g.x) < 13 && Math.abs(p.y - g.y) < 20 && p.state !== 'dead') {
        gs._lastSrcX = g.x
        hurtPlayer(gs, 'touch')
    }
}

// One head per swing, one head per projectile beat: the stun window makes the
// immunity uniform across every steel, so no path needs its own bookkeeping.
// Rect coords in the whipRect order (x0, x1, y0, y1), as overlaps reads them.
function gorgonHit(gs, x0, x1, y0, y1, dir) {
    if (gs.room !== 5) return false
    for (const g of gs.gorgons) {
        if (g.state === 'drift' && g.hp > 0 &&
            overlaps(x0, x1, y0, y1, g.x - 7, g.x + 7, g.y - 7, g.y + 7)) {
            hitGorgon(gs, g, dir)
            return true
        }
    }
    return false
}

function hitGorgon(gs, g, dir) {
    g.hp--
    g.flash = 6
    if (g.hp <= 0) {
        g.state = 'dead'
        g.deadT = 0
        gs.score += GORGON_SCORE
        gs.stats.kills++
        // the head's own coordinates ride the event — the crumble lands where
        // the head fell, not on a hall's absent foe
        gs.events.push({ t: 'gorgondead', x: g.x, y: g.y })
        // the keep pays its fallen: the coin falls where the head fell, to the
        // floor it lands (the shared drop law — room 5, banked on the walk-over).
        // The wage law's own turn: every MEAT_EVERY-th coin-wage the keep pays
        // becomes meat instead, twenty-seven px west of where the head fell (#12323).
        gs.wages++
        if (gs.wages % MEAT_EVERY === 0) {
            const mx = Math.max(WALL_L + 10, Math.min(WALL_R - 10, g.x - 27))
            gs.meatdrop = { x: mx, y: g.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 5 }
        } else {
            gs.coins.push({ x: g.x, y: g.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 5 })
        }
    } else {
        g.state = 'hurt'
        g.stateT = 0
        g.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, g.x + dir * 4))
        // the head's own coordinates ride the event — room 5's hurt burst
        // lands on the head that was struck, not on a hall's absent foe
        gs.events.push({ t: 'hurt', x: g.x, y: g.y })
    }
}

// The top's vigil candles answer the whip like any candle — score, no heart
// (the single heart slot is never contested: the cache banks on the clear, the
// corridor's own law). All three broken: the keep's last hearts, whole.
function breakApexCandle(gs, c) {
    c.alive = false
    gs.score += APEX_CANDLE_SCORE
    // the event rides the candle's own coordinates (clockcandle's law): the
    // room holds three vigil candles, so no room-level object can say which
    // one stood where — and the top's candle is economy, not curse (#8661)
    gs.events.push({ t: 'apexcandle', x: c.x, y: c.y })
    if (!gs.apex.cleared && gs.apex.candles.every((ac) => !ac.alive)) {
        gs.apex.cleared = true
        gs.hearts += APEX_CLEAR_HEARTS
        gs.stats.hearts += APEX_CLEAR_HEARTS
        gs.score += APEX_CLEAR_SCORE
        gs.events.push({ t: 'apexclear' })
    }
}

function stepFoe(gs, foe, cfg) {
    const p = gs.player
    foe.anim++
    if (foe.state === 'dead') {
        foe.deadT++
        // the Iron Knight's crumble banks the both-halls milestone — the
        // ledger's 1650 — but it does not end the run. The finish belongs
        // to the Sovereign, below (cfg.halls).
        if (cfg.halls && foe.deadT >= cfg.dead + WIN_HOLD && !gs.halls) {
            gs.halls = { tick: gs.tick, score: gs.score }
            gs.events.push({ t: 'hallscleared' })
        }
        return
    }
    const dx = p.x - foe.x
    const adx = Math.abs(dx)
    if (foe.state !== 'hurt') foe.facing = dx >= 0 ? 1 : -1

    if (foe.state === 'walk') {
        foe.cooldown = Math.max(0, foe.cooldown - 1)
        if (adx >= cfg.throwMin && adx <= cfg.range && foe.cooldown <= 0) {
            foe.state = 'windup'; foe.stateT = 0
        } else if (adx > 12) {
            // it crowds: walks in until it is on top of you — a cornered
            // foe has nowhere to go but through the contact hits
            foe.x += Math.sign(dx) * cfg.walk
        }
        // inside 12px it stands its ground; the contact check below bites
        foe.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, foe.x))
        if (adx < 13 && Math.abs(p.y - foe.y) < 20 && p.state !== 'dead') {
            gs._lastSrcX = foe.x
            hurtPlayer(gs, 'touch')
        }
    } else if (foe.state === 'windup') {
        foe.stateT++
        if (foe.stateT >= cfg.windup) {
            foe.state = 'throw'; foe.stateT = 0
            // the knight reads elevation: a target above him (on the gallery)
            // draws the HIGH arc — it peers near the iron candle's height and
            // lands ~68 px out, threatening the perch. A floor target draws
            // the FLAT arc, a low skimming throw. The bonewright has one arc.
            let arc = cfg.arc || cfg.arcLow
            if (cfg.arcHigh && p.y < foe.y - 16) arc = cfg.arcHigh
            gs.axes.push({ x: foe.x + foe.facing * 8, y: foe.y - 20, vx: foe.facing * arc.vx, vy: arc.vy, spin: 0 })
            gs.events.push({ t: 'throw' })
        }
    } else if (foe.state === 'throw') {
        foe.stateT++
        if (foe.stateT >= cfg.throw) { foe.state = 'walk'; foe.cooldown = cfg.cooldown }
    } else if (foe.state === 'hurt') {
        foe.stateT++
        if (foe.stateT >= cfg.hurt) { foe.state = 'walk'; foe.cooldown = Math.max(foe.cooldown, 20) }
    }
}

// ------------------------------------------------------- the Sovereign ----
// The Ashen Sovereign keeps the throne below the Vigil Hall. Three forms, one
// throne: the veiled king's law is the CROWN — the only weak point, and the
// hood hides it — whip steel on the robed body rings (clang, no toll). The
// crown is bare only while he is EMERGING, WINDING UP or RECOVERING
// (BOSS_EXPOSED, one set read by whip, dagger and audit alike). Every
// fold-away lands on the fixed BOSS_TP table, never on a coin-flip: the
// throne is deterministic, so the proof is too. The third form — the demon
// beneath the crown (#8629) — inverts the law: the hood and the crown die
// with the king, and every part of the demon tolls (bossSteel reads it).

// The Sovereign's answer to one touch of steel, read by whip, dagger, cross,
// axe and flask alike — one law, five mouths. Phases 1–2: the bare crown
// pays, the robed body rings. Phase 3: every part tolls, the clang never
// sounds again. The folded-away and the held-breath forms (vanish, unveil,
// converge, rise) take nothing, and a boss at 0 hp is past steel. Returns
// 'toll' | 'clang' | null.
function bossSteel(gs, x0, x1, y0, y1) {
    const b = gs.boss
    if (!(b.hp > 0 && b.state !== 'dead' && b.state !== 'vanish' &&
        b.state !== 'unveil' && b.state !== 'converge' && b.state !== 'rise')) return null
    if (b.phase === 3) {
        return overlaps(x0, x1, y0, y1, b.x - 8, b.x + 8, b.y - 38, b.y) ? 'toll' : null
    }
    const crown = overlaps(x0, x1, y0, y1, b.x - 8, b.x + 8, b.y - 38, b.y - 28)
    const body = overlaps(x0, x1, y0, y1, b.x - 8, b.x + 8, b.y - 28, b.y)
    if (crown && BOSS_EXPOSED.has(b.state)) return 'toll'
    if (body) return 'clang'
    return null
}
export function hitBoss(gs) {
    const b = gs.boss
    const p = gs.player
    b.hp--
    b.flash = 8
    gs.events.push({ t: 'hurt' })
    if (b.hp <= 0) {
        if (b.phase === 1) {
            // the veil burns away; the king rises bare above the throne
            b.state = 'unveil'; b.stateT = 0
            gs.events.push({ t: 'unveil' })
            // The ring's promise: as the veil burns, the Sovereign's ring
            // falls at his feet — the throne room's own prize, waiting on the
            // floor it dropped from. One ring per keeper: none drops while one
            // is worn or lying; a re-veiled king drops it again only for a
            // keeper who never found it.
            if (!gs.ringdrop && !p.ring) {
                gs.ringdrop = { x: b.x, y: b.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 2 }
            }
        } else if (b.phase === 2) {
            // the win wash is INTERRUPTED: the pale gold that should end the
            // run gutters — the curse does not disperse, it converges on the
            // crown's ash. The king was a vessel; the demon beneath the crown
            // is the Sovereign proper. Not death: death comes at the demon's
            // end, and the ending is the same ending.
            b.state = 'converge'; b.stateT = 0
            gs.events.push({ t: 'converge' })
        } else {
            b.state = 'dead'; b.stateT = 0; b.deadT = 0
            gs.events.push({ t: 'bosscrumble' })
        }
    }
}

// One flat curse-bolt at the keeper's height when it was fired — it flies
// where he stood, never where he lands. The pair is two beats, same line.
function fireBolts(gs, count) {
    const b = gs.boss
    const p = gs.player
    const dir = p.x < b.x ? -1 : 1
    for (let i = 0; i < count; i++) {
        gs.bolts.push({ x: b.x + dir * 10, y: p.y - 8, vx: dir * BOLT_VX })
    }
    gs.events.push({ t: 'bolt' })
}

// The demon's flame (#8629): the bolt's flight law — flat, fast, the
// keeper's column — with fire's own speed, and the line handed IN, never
// re-read: the triple volley is aimed once, at its first beat (the pair's
// own law, "where he stood, never where he lands"), and all three flames
// fly that one line, so one jump carries the whole volley.
function fireFlame(gs, y) {
    const b = gs.boss
    const p = gs.player
    const dir = p.x < b.x ? -1 : 1
    gs.bolts.push({ x: b.x + dir * 10, y, vx: dir * FIRE_VX, flame: true })
    gs.events.push({ t: 'firebolt' })
}

export function stepBoss(gs) {
    const p = gs.player
    const b = gs.boss
    b.stateT++
    b.anim++
    if (b.flash > 0) b.flash--
    if (b.state === 'dead') {
        // the crumble before the win — the same pause the halls keep
        b.deadT++
        if (b.deadT >= BOSS_DEAD + WIN_HOLD) {
            gs.phase = 'won'
            gs.end = { reason: 'sovereign' }
            gs.score += BOSS_SCORE
            gs.stats.kills++
            gs.events.push({ t: 'win' })
        }
        return
    }
    const dx = p.x - b.x
    const adx = Math.abs(dx)
    if (b.state !== 'vanish' && b.state !== 'unveil' &&
        b.state !== 'converge' && b.state !== 'rise') b.facing = dx >= 0 ? 1 : -1
    // contact bites like every foe's — except while he is folded away or
    // holding the room's breath between forms (the converge and the rise are
    // the room's breath too — the demon has not arrived to bite), and except
    // in the FIRST beats of the emerge: the pale light needs a moment to
    // harden, and a keeper caught in the column at the fold-away's end is
    // pushed by the grace, not by the crown (the audit knows the beat count).
    if (b.state !== 'vanish' && b.state !== 'unveil' &&
        b.state !== 'converge' && b.state !== 'rise' &&
        !(b.state === 'emerge' && b.stateT < BOSS_EMERGE_GRACE) &&
        adx < 13 && Math.abs(p.y - b.y) < 20 && p.state !== 'dead') {
        gs._lastSrcX = b.x
        hurtPlayer(gs, 'touch')
    }

    if (b.state === 'stalk') {
        const pace = b.phase === 1 ? BOSS_STALK : b.phase === 2 ? BOSS_KING_STALK : BOSS_DEMON_STALK
        b.teleportT--
        b.volleyCd--
        if (b.phase === 2) b.dashCd--
        if (adx > 16) b.x += Math.sign(dx) * pace
        b.x = Math.max(WALL_L + 14, Math.min(WALL_R - 14, b.x))
        if (b.teleportT <= 0) {
            // the veil folds away; the next knee is the next table place —
            // the demon folds on the SAME fixed table, never a coin-flip
            b.state = 'vanish'; b.stateT = 0
            b.tpIndex = (b.tpIndex + 1) % BOSS_TP.length
        } else if (b.phase === 1 && b.volleyCd <= 0 && adx >= 56) {
            // he only hurls curses at those who keep away — the close window
            // is the crown's, and the keeper who stands near reads the hood
            b.state = 'windup'; b.stateT = 0
        } else if (b.phase === 2 && b.dashCd <= 0) {
            b.state = 'windup2'; b.stateT = 0
        } else if (b.phase === 3 && b.volleyCd <= 0 && adx >= 56) {
            // the demon's close window is the king's law, kept: no volley when
            // the keeper stands near — flame only at those who keep away
            b.state = 'windup'; b.stateT = 0
        }
    } else if (b.state === 'vanish') {
        if (b.stateT >= BOSS_VANISH) {
            b.x = BOSS_TP[b.tpIndex]
            b.state = 'emerge'; b.stateT = 0
            gs.events.push({ t: 'bossetel' })
        }
    } else if (b.state === 'emerge') {
        // rising in the pale light — the first bare window of the cycle
        if (b.stateT >= BOSS_EMERGE) { b.state = 'stalk'; b.stateT = 0; b.teleportT = BOSS_TELEPORT }
    } else if (b.state === 'windup') {
        if (b.phase === 3) {
            // the triple: three beats of flame — but the volley is AIMED ONCE.
            // The first flame sets the line (the keeper's column and height at
            // the first beat — the pair's law, "where he stood, never where he
            // lands"); the second and third inherit it, so the whole volley
            // flies one line and ONE jump, taken at the earliest sighted
            // impact, carries all three. A flame re-aimed at the keeper's
            // current height would find him in the air over the first — the
            // volley is a unit, not three duels.
            if (b.stateT === 8) { b.aimY = p.y - 8; fireFlame(gs, b.aimY) }
            if (b.stateT === 13) fireFlame(gs, b.aimY)
            if (b.stateT === 18) fireFlame(gs, b.aimY)
            if (b.stateT >= BOSS_DEMON_WINDUP) { b.state = 'recover'; b.stateT = 0; b.volleyCd = BOSS_DEMON_VOLLEY_CD }
        } else {
            // the hood falls back: two beats of curse at the keeper's height
            if (b.stateT === 16) fireBolts(gs, 1)
            if (b.stateT === 22) fireBolts(gs, 1)
            if (b.stateT >= BOSS_WINDUP) { b.state = 'recover'; b.stateT = 0; b.volleyCd = BOSS_VOLLEY_CD }
        }
    } else if (b.state === 'recover') {
        if (b.stateT >= BOSS_RECOVER) { b.state = 'stalk'; b.stateT = 0 }
    } else if (b.state === 'windup2') {
        // the king leans back — the dash direction LOCKS at the end of the
        // windup: dodge by reading the lean, not the dash
        if (b.stateT >= BOSS_DASH_WINDUP) {
            b.dashDir = b.facing
            b.state = 'dash'; b.stateT = 0
            gs.events.push({ t: 'bossetel' })
        }
    } else if (b.state === 'dash') {
        b.x += b.dashDir * BOSS_DASH_VX
        b.x = Math.max(WALL_L + 14, Math.min(WALL_R - 14, b.x))
        if (b.stateT >= BOSS_DASH_TICKS || b.x <= WALL_L + 14 || b.x >= WALL_R - 14) {
            b.state = 'recover2'; b.stateT = 0
        }
    } else if (b.state === 'recover2') {
        // the king's recoil — crown still bare, the second window
        if (b.stateT >= BOSS_RECOVER) { b.state = 'stalk'; b.stateT = 0; b.dashCd = BOSS_DASH_CD }
    } else if (b.state === 'unveil') {
        // the curse sheds the robe; the room holds its breath, no attacks —
        // the keeper gets the read
        if (b.stateT >= BOSS_UNVEIL) {
            b.phase = 2
            b.hp = BOSS_HP_KING
            b.state = 'stalk'; b.stateT = 0
            b.teleportT = BOSS_TELEPORT; b.volleyCd = 50; b.dashCd = 60
            gs.events.push({ t: 'bossetel' })
        }
    } else if (b.state === 'converge') {
        // the win wash interrupted: the curse does not disperse — it gathers
        // on the crown's ash, violet embers falling inward. The room holds its
        // breath, no attacks — the keeper gets the read the king never gave
        if (b.stateT >= BOSS_CONVERGE) { b.state = 'rise'; b.stateT = 0 }
    } else if (b.state === 'rise') {
        // the demon beneath the crown rises — the true form, faster and
        // relentless. The throne's fixed table, the king's close-window law
        // and the contact bite are its laws from the first stalk; the hood
        // and the crown's law are gone with the king.
        if (b.stateT >= BOSS_RISE) {
            b.phase = 3
            b.hp = BOSS_HP_DEMON
            b.state = 'stalk'; b.stateT = 0
            b.teleportT = BOSS_TELEPORT; b.volleyCd = 40
            gs.events.push({ t: 'risen' })
            gs.events.push({ t: 'bossetel' })
        }
    }
}

function stepProjectiles(gs) {
    // the axes hang in the slowed air on the hall's off-beat
    if (hallHold(gs)) return
    const p = gs.player
    const keep = []
    for (const ax of gs.axes) {
        // the stopwatch: axes hang in the frozen air — no flight, no bite
        if (stopHold(gs)) { keep.push(ax); continue }
        ax.x += ax.vx
        ax.y += ax.vy
        ax.vy += AXE_GRAV
        ax.spin += 0.25
        if (ax.x < WALL_L - 6 || ax.x > WALL_R + 6) continue
        if (ax.y >= GROUND_Y - 2) { gs.events.push({ t: 'axegone' }); continue }
        if (p.inv <= 0 && p.state !== 'dead' &&
            overlaps(ax.x - 5, ax.x + 5, ax.y - 5, ax.y + 5, p.x - 7, p.x + 7, p.y - 26, p.y)) {
            gs._lastSrcX = ax.x
            hurtPlayer(gs, 'axe')
            gs.events.push({ t: 'axegone' })
            continue
        }
        keep.push(ax)
    }
    gs.axes = keep
    // the Sovereign's curse bolts: flat and fast, the throne room only. They
    // hang in the slowed air on the off-beat like every other projectile, and
    // a jump clears them — the bolt flies where the keeper stood when it was
    // fired, never where he lands.
    const keepB = []
    for (const bo of gs.bolts) {
        bo.x += bo.vx
        if (bo.x < WALL_L - 6 || bo.x > WALL_R + 6) continue
        if (p.inv <= 0 && p.state !== 'dead' &&
            overlaps(bo.x - 4, bo.x + 4, bo.y - 3, bo.y + 3, p.x - 7, p.x + 7, p.y - 26, p.y)) {
            gs._lastSrcX = bo.x
            hurtPlayer(gs, 'bolt')
            continue
        }
        keepB.push(bo)
    }
    gs.bolts = keepB
}

// The sub-weapon: one heart in the quiver, one dagger in the air. Flat — the
// axe is the arc. The body stays locked in 'throw' for the pose; the dagger
// keeps its spawn-time flight whatever the keeper does next. It breaks the
// candle and the sconce like the whip does, spends itself on the first foe it
// touches, and dies at the walls — none sails through the scenery. While the
// clock room's blessing is banked, the same throw also spends a charge and
// leaves three daggers in the air — one volley, one heart.
function throwDagger(gs) {
    const p = gs.player
    gs.hearts--
    gs.stats.thrown++
    p.state = 'throw'
    p.stateT = 0
    p.vx = 0
    if (gs.orb > 0) {
        // the blessed quiver: one heart, one charge — and three daggers in
        // one volley. Flat and parallel: same vx, three heights, no physics
        // change — the volley is three throws that cost one.
        gs.orb--
        const x = p.x + p.facing * 10
        const vx = p.facing * DAGGER_VX
        gs.daggers.push({ x, y: p.y - 26 - ORB_VOLLEY_DY, vx })
        gs.daggers.push({ x, y: p.y - 26, vx })
        gs.daggers.push({ x, y: p.y - 26 + ORB_VOLLEY_DY, vx })
        gs.events.push({ t: 'dagger', triple: true })
    } else {
        gs.daggers.push({ x: p.x + p.facing * 10, y: p.y - 26, vx: p.facing * DAGGER_VX })
        gs.events.push({ t: 'dagger' })
    }
}

function stepDaggers(gs) {
    // the keeper's steel: flat flight, the room you stand in only. It breaks
    // the candle like the whip does, spends itself on the first foe it
    // touches, and dies at the walls — none sails through the scenery.
    const c = gs.room === 0 ? gs.candle : gs.room === 1 ? gs.ironCandle : null
    const n = gs.room === 0 ? gs.niche : null
    const foe = gs.room === 0 ? gs.skeleton : gs.room === 1 ? gs.knight : null
    const cfg = gs.room === 0 ? FOES.skel : FOES.knight
    const keep = []
    for (const d of gs.daggers) {
        d.x += d.vx
        if (d.x < WALL_L - 4 || d.x > WALL_R + 4) continue
        if (c && c.alive && overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, c.x - 7, c.x + 7, c.y - 7, c.y + 7)) {
            breakCandle(gs, c)
            continue
        }
        if (n && n.alive && overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, n.x - 8, n.x + 8, n.y - 8, n.y + 8)) {
            breakNiche(gs)
            continue
        }
        // the bone door answers steel too — one heart's worth of shing on
        // bone (the gilded block's own law)
        if (gs.room === 0 && gs.boneDoor.alive &&
            overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, BONE_DOOR_X - 8, BONE_DOOR_X + 8, GROUND_Y - 40, GROUND_Y)) {
            breakBoneDoor(gs)
            continue
        }
        // the gilded block answers steel too — it sits at the gallery's throw
        // line, the iron candle's own law (room-locked)
        if (gs.room === 1 && gs.clockBlock.alive &&
            overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, gs.clockBlock.x - 8, gs.clockBlock.x + 8, gs.clockBlock.y - 8, gs.clockBlock.y + 8)) {
            breakClockBlock(gs)
            continue
        }
        // the watch's sconce answers steel too — at the gallery's throw line,
        // and the dagger spends itself on it (the gilded block's own law)
        if (gs.room === 1 && gs.stopNiche.alive &&
            overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, gs.stopNiche.x - 8, gs.stopNiche.x + 8, gs.stopNiche.y - 8, gs.stopNiche.y + 8)) {
            breakStopNiche(gs)
            continue
        }
        // the clock room: steel breaks the gilded candles too — the same
        // promise as the whip's, and a dagger spent on them is a dagger gone
        if (gs.room === 3) {
            let spent = false
            for (const tc of gs.clock.candles) {
                if (tc.alive && overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, tc.x - 7, tc.x + 7, tc.y - 7, tc.y + 7)) {
                    breakTimeCandle(gs, tc)
                    spent = true
                    break
                }
            }
            if (spent) continue
            keep.push(d)
            continue
        }
        if (gs.room === 2) {
            // the same law as the whip, read through bossSteel — the bare
            // crown pays while the king stands, and every part of the demon
            // beneath the crown tolls. A dagger spent on steel is a dagger gone.
            const answer = bossSteel(gs, d.x - 4, d.x + 4, d.y - 3, d.y + 3)
            if (answer === 'toll') {
                hitBoss(gs)
                continue
            }
            if (answer === 'clang') {
                gs.events.push({ t: 'clang' })
                continue
            }
            keep.push(d)
            continue
        }
        if (gs.room === 4) {
            // the corridor: steel breaks the bone pillars (the dagger spends
            // itself on them, the clock candles' own law) and the bonewright
            // takes the hit — one point, the same toll as any foe
            let spent = false
            for (let i = 0; i < gs.corridor.pillars.length; i++) {
                if (gs.corridor.pillars[i] && overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3,
                    CORRIDOR_PILLAR_XS[i] - 8, CORRIDOR_PILLAR_XS[i] + 8, GROUND_Y - 40, GROUND_Y)) {
                    breakCorridorPillar(gs, i)
                    spent = true
                    break
                }
            }
            if (spent) continue
            const foe4 = gs.corridorFoe
            if (foe4.hp > 0 && foe4.state !== 'dead' &&
                overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, foe4.x - 8, foe4.x + 8, foe4.y - 28, foe4.y)) {
                hitFoe(gs, foe4, FOES.skel, d.vx > 0 ? 1 : -1)
                continue
            }
            keep.push(d)
            continue
        }
        if (gs.room === 5) {
            // the top: the heads answer every steel that reaches them — one
            // head per beat, the stun window the uniform immunity (the whip's
            // own law, per projectile). The heads' roads dip through the
            // candle band and shield it — the timed risk the design promised.
            // The vigil candles answer like any candle, spent on the break
            // (the clock candles' own law).
            if (gorgonHit(gs, d.x - 4, d.x + 4, d.y - 3, d.y + 3, d.vx > 0 ? 1 : -1)) continue
            let spent = false
            for (const ac of gs.apex.candles) {
                if (ac.alive && overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, ac.x - 7, ac.x + 7, ac.y - 7, ac.y + 7)) {
                    breakApexCandle(gs, ac)
                    spent = true
                    break
                }
            }
            if (spent) continue
            keep.push(d)
            continue
        }
        // the swoop in the band answers steel too (#12312): the dagger's low
        // line reaches the hover — a dagger spent on the wing is a dagger gone
        const bat0 = gs.room === 0 ? gs.bat : null
        if (bat0 && bat0.hp > 0 && bat0.state !== 'perch' && bat0.state !== 'gone' &&
            overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, bat0.x - 7, bat0.x + 7, bat0.y - 7, bat0.y + 7)) {
            hitBat(gs)
            continue
        }
        if (foe.hp > 0 && foe.state !== 'dead' &&
            overlaps(d.x - 4, d.x + 4, d.y - 3, d.y + 3, foe.x - 8, foe.x + 8, foe.y - 28, foe.y)) {
            hitFoe(gs, foe, cfg, d.vx > 0 ? 1 : -1)
            continue
        }
        keep.push(d)
    }
    gs.daggers = keep
}

// ↑+A with a blessed cross in hand: one heart and one charge become one
// boomerang. The cross leaves the keeper's hand at the throw line, arcs out
// (decelerating), turns — at the far wall or by its own slowing — and comes
// home to the THROW POINT (x0), keeper-independent: it returns to where it was
// hurled even if the keeper walked. One strike per leg (out and back). The
// body locks the throw pose, exactly as the dagger's does.
function throwCross(gs) {
    const p = gs.player
    gs.hearts--
    gs.cross--
    gs.stats.crosses++
    p.state = 'throw'
    p.stateT = 0
    p.vx = 0
    const dir = p.facing
    const x0 = p.x + dir * 10
    gs.crosses.push({ x: x0, y: p.y - 26, vx: dir * CROSS_VX, dir, x0, t: 0, hitOut: false, hitBack: false })
    gs.events.push({ t: 'cross' })
}

function stepCrosses(gs) {
    // the blessed boomerang: it breaks the scenery under it WITHOUT spending a
    // strike (the cross passes through — the candle, the niche, the gilded
    // block, the time candles), spends one strike per leg on the foe (out and
    // back), and is never slowed by the glass (no hallHold gate — the dagger's
    // own law). Walls turn it (halved), never kill it. It vanishes when it is
    // home again (moving back, within 3 px of the throw point) or at timeout.
    const c0 = gs.room === 0 ? gs.candle : gs.room === 1 ? gs.ironCandle : null
    const n = gs.room === 0 ? gs.niche : null
    // the corridor's bonewright takes the cross like any foe (one strike per
    // leg); its bone pillars are ARCHITECTURE, not scenery — the cross passes
    // through them unbroken (#8135)
    const foe = gs.room === 0 ? gs.skeleton : gs.room === 1 ? gs.knight : gs.room === 4 ? gs.corridorFoe : null
    const cfg = gs.room === 0 ? FOES.skel : gs.room === 4 ? FOES.skel : FOES.knight
    const keep = []
    for (const c of gs.crosses) {
        c.t++
        // the flight: decelerate toward home, clamp at the launch cap, advance
        c.vx -= c.dir * CROSS_DECEL
        if (c.vx > CROSS_VX) c.vx = CROSS_VX
        if (c.vx < -CROSS_VX) c.vx = -CROSS_VX
        c.x += c.vx
        // the walls turn it (halved), never kill it
        if (c.x < WALL_L + 6) { c.x = WALL_L + 6; c.vx = -c.dir * CROSS_VX * 0.5 }
        if (c.x > WALL_R - 6) { c.x = WALL_R - 6; c.vx = -c.dir * CROSS_VX * 0.5 }
        // which leg: out (moving away from the throw) or back (moving home)
        const goingOut = c.vx * c.dir >= 0

        // scenery — broken WITHOUT spending: the cross passes through (no
        // continue). The candle, the niche, the gilded block, the time candles.
        if (c0 && c0.alive && overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, c0.x - 7, c0.x + 7, c0.y - 7, c0.y + 7)) breakCandle(gs, c0)
        if (n && n.alive && overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, n.x - 8, n.x + 8, n.y - 8, n.y + 8)) breakNiche(gs)
        if (gs.room === 1 && gs.clockBlock.alive &&
            overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, gs.clockBlock.x - 8, gs.clockBlock.x + 8, gs.clockBlock.y - 8, gs.clockBlock.y + 8)) breakClockBlock(gs)
        if (gs.room === 1 && gs.stopNiche.alive &&
            overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, gs.stopNiche.x - 8, gs.stopNiche.x + 8, gs.stopNiche.y - 8, gs.stopNiche.y + 8)) breakStopNiche(gs)
        if (gs.room === 3) {
            for (const tc of gs.clock.candles) {
                if (tc.alive && overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, tc.x - 7, tc.x + 7, tc.y - 7, tc.y + 7)) {
                    breakTimeCandle(gs, tc)
                    break
                }
            }
        }
        if (gs.room === 5) {
            // the vigil candles answer like scenery — the cross breaks them and
            // passes through (its own law, the candles' own language)
            for (const ac of gs.apex.candles) {
                if (ac.alive && overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, ac.x - 7, ac.x + 7, ac.y - 7, ac.y + 7)) {
                    breakApexCandle(gs, ac)
                    break
                }
            }
        }

        // the strike — one per leg. The throne room's Sovereign, read through
        // bossSteel (the dagger's own law, per leg): the bare crown pays while
        // the king stands, every part of the demon tolls.
        if (gs.room === 5) {
            // the top: the heads answer the cross one strike per leg — the
            // stun window the uniform immunity; the cross itself passes
            // through (its own law)
            const legFree = goingOut ? !c.hitOut : !c.hitBack
            if (legFree && gorgonHit(gs, c.x - 4, c.x + 4, c.y - 3, c.y + 3, c.vx > 0 ? 1 : -1)) {
                if (goingOut) c.hitOut = true; else c.hitBack = true
            }
        } else if (gs.room === 2) {
            const answer = bossSteel(gs, c.x - 4, c.x + 4, c.y - 3, c.y + 3)
            const legFree = goingOut ? !c.hitOut : !c.hitBack
            if (answer === 'toll') {
                if (legFree) { hitBoss(gs); if (goingOut) c.hitOut = true; else c.hitBack = true }
            } else if (answer === 'clang') {
                if (legFree) { gs.events.push({ t: 'clang' }); if (goingOut) c.hitOut = true; else c.hitBack = true }
            }
        } else if (foe && foe.hp > 0 && foe.state !== 'dead' &&
            overlaps(c.x - 4, c.x + 4, c.y - 3, c.y + 3, foe.x - 8, foe.x + 8, foe.y - 28, foe.y)) {
            const legFree = goingOut ? !c.hitOut : !c.hitBack
            if (legFree) { hitFoe(gs, foe, cfg, c.vx > 0 ? 1 : -1); if (goingOut) c.hitOut = true; else c.hitBack = true }
        }

        // vanish: home again (moving back, within 3 px of the throw point), or timeout
        const home = c.vx * c.dir < 0 && Math.abs(c.x - c.x0) < 3
        if (!home && c.t < CROSS_TIMEOUT) keep.push(c)
    }
    gs.crosses = keep
}

// ↑+B with a watch in hand: one heart and one charge become STOP_TICKS of
// frozen world. The body locks the raise-pose exactly as the dagger's throw
// does; the freeze itself is read everywhere by stopHold — the keeper's own
// body never holds, so he can still walk, whip and jump inside his own stop.
function raiseStopwatch(gs) {
    const p = gs.player
    gs.hearts--
    gs.stop--
    gs.stopT = STOP_TICKS
    gs.stats.stops++
    p.state = 'throw'
    p.stateT = 0
    p.vx = 0
    gs.events.push({ t: 'stopfire' })
}

// ↓+B with an axe in hand: one heart and one charge become one axe hurled
// back — the knight's own steel, faster and flatter than his. The body locks
// the throw pose exactly as the dagger's does; the axe keeps its spawn-time
// flight whatever the keeper does next. It arcs like any thrown axe (the
// enemy's law — walls kill it, the ground takes it with a stick), breaks the
// scenery like the dagger does (the dagger's own law), and spends itself on
// the first foe it touches. No hallHold/stopHold gate: the keeper's steel
// answers to no clock — the dagger's and cross's own law.
function throwAxe(gs) {
    const p = gs.player
    gs.hearts--
    gs.axe--
    gs.stats.axes++
    p.state = 'throw'
    p.stateT = 0
    p.vx = 0
    gs.paxes.push({ x: p.x + p.facing * 8, y: p.y - 26, vx: p.facing * PAXE_VX, vy: PAXE_VY, spin: 0 })
    gs.events.push({ t: 'axe' })
}

function stepPaxes(gs) {
    // the keeper's axe: an arc, not a line — gravity from the first tick, spin
    // with it. Scenery and foes answer it under the dagger's own law; the walls
    // kill it and the ground takes it (the enemy axes' law: axegone on the
    // stick). It never slows for the glass and never holds for the watch.
    const c = gs.room === 0 ? gs.candle : gs.room === 1 ? gs.ironCandle : null
    const n = gs.room === 0 ? gs.niche : null
    const foe = gs.room === 0 ? gs.skeleton : gs.room === 1 ? gs.knight : null
    const cfg = gs.room === 0 ? FOES.skel : FOES.knight
    const keep = []
    for (const ax of gs.paxes) {
        ax.x += ax.vx
        ax.y += ax.vy
        ax.vy += PAXE_GRAV
        ax.spin += 0.25
        if (ax.x < WALL_L - 6 || ax.x > WALL_R + 6) continue
        if (c && c.alive && overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, c.x - 7, c.x + 7, c.y - 7, c.y + 7)) {
            breakCandle(gs, c)
            continue
        }
        if (n && n.alive && overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, n.x - 8, n.x + 8, n.y - 8, n.y + 8)) {
            breakNiche(gs)
            continue
        }
        // the bone door and the gilded block answer steel too (the dagger's law)
        if (gs.room === 0 && gs.boneDoor.alive &&
            overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, BONE_DOOR_X - 8, BONE_DOOR_X + 8, GROUND_Y - 40, GROUND_Y)) {
            breakBoneDoor(gs)
            continue
        }
        if (gs.room === 1 && gs.clockBlock.alive &&
            overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, gs.clockBlock.x - 8, gs.clockBlock.x + 8, gs.clockBlock.y - 8, gs.clockBlock.y + 8)) {
            breakClockBlock(gs)
            continue
        }
        if (gs.room === 1 && gs.stopNiche.alive &&
            overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, gs.stopNiche.x - 8, gs.stopNiche.x + 8, gs.stopNiche.y - 8, gs.stopNiche.y + 8)) {
            breakStopNiche(gs)
            continue
        }
        // the clock room: steel breaks the gilded candles too — spent on them
        if (gs.room === 3) {
            let spent = false
            for (const tc of gs.clock.candles) {
                if (tc.alive && overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, tc.x - 7, tc.x + 7, tc.y - 7, tc.y + 7)) {
                    breakTimeCandle(gs, tc)
                    spent = true
                    break
                }
            }
            if (spent) continue
            keep.push(ax)
            continue
        }
        if (gs.room === 2) {
            // the same law as the whip, read through bossSteel — the bare
            // crown pays while the king stands, every part of the demon
            // beneath the crown tolls. An axe spent on steel is an axe gone.
            const answer = bossSteel(gs, ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3)
            if (answer === 'toll') {
                hitBoss(gs)
                continue
            }
            if (answer === 'clang') {
                gs.events.push({ t: 'clang' })
                continue
            }
            keep.push(ax)
            continue
        }
        if (gs.room === 4) {
            // the corridor: the axe breaks the bone pillars (spent on them) and
            // the bonewright takes the hit — one point, the same toll as any foe
            let spent = false
            for (let i = 0; i < gs.corridor.pillars.length; i++) {
                if (gs.corridor.pillars[i] && overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3,
                    CORRIDOR_PILLAR_XS[i] - 8, CORRIDOR_PILLAR_XS[i] + 8, GROUND_Y - 40, GROUND_Y)) {
                    breakCorridorPillar(gs, i)
                    spent = true
                    break
                }
            }
            if (spent) continue
            const foe4 = gs.corridorFoe
            if (foe4.hp > 0 && foe4.state !== 'dead' &&
                overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, foe4.x - 8, foe4.x + 8, foe4.y - 28, foe4.y)) {
                hitFoe(gs, foe4, FOES.skel, ax.vx > 0 ? 1 : -1)
                continue
            }
            keep.push(ax)
            continue
        }
        if (gs.room === 5) {
            // the top: the heads answer every steel that reaches them — one
            // hit per beat, the stun window the uniform immunity — and the
            // vigil candles answer like any candle, spent on the break (the
            // clock's own law). The ground still takes it — the axe's own law.
            if (gorgonHit(gs, ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, ax.vx > 0 ? 1 : -1)) continue
            let spent = false
            for (const ac of gs.apex.candles) {
                if (ac.alive && overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, ac.x - 7, ac.x + 7, ac.y - 7, ac.y + 7)) {
                    breakApexCandle(gs, ac)
                    spent = true
                    break
                }
            }
            if (spent) continue
            if (ax.y >= GROUND_Y - 2) { gs.events.push({ t: 'axegone' }); continue }
            keep.push(ax)
            continue
        }
        if (foe.hp > 0 && foe.state !== 'dead' &&
            overlaps(ax.x - 4, ax.x + 4, ax.y - 3, ax.y + 3, foe.x - 8, foe.x + 8, foe.y - 28, foe.y)) {
            hitFoe(gs, foe, cfg, ax.vx > 0 ? 1 : -1)
            continue
        }
        // the enemy axes' law: the ground takes it — it sticks, and is gone
        if (ax.y >= GROUND_Y - 2) { gs.events.push({ t: 'axegone' }); continue }
        keep.push(ax)
    }
    gs.paxes = keep
}

// ↓+B with holy water in hand: one heart and one charge become one lobbed
// flask — the knight's second prize, flatter and faster than the axe's own
// arc. The body locks the throw pose exactly as the dagger's does; the flask
// keeps its spawn-time flight whatever the keeper does next. Walls take it
// silently; scenery and foes answer under the dagger's law; the Sovereign
// answers like the axe (the crown pays, the body rings) — and every break,
// and the ground's own touch, shatters the glass into a pillar of blessed
// fire. No hallHold/stopHold gate: the keeper's steel answers to no clock.
function throwHolyWater(gs) {
    const p = gs.player
    gs.hearts--
    gs.hw--
    gs.stats.holy++
    p.state = 'throw'
    p.stateT = 0
    p.vx = 0
    gs.bottles.push({ x: p.x + p.facing * 8, y: p.y - 26, vx: p.facing * HW_VX, vy: HW_VY, spin: 0 })
    gs.events.push({ t: 'hw' })
}

// The air lob (#12335) — the water's own air. A B-edge taken in a clean jump
// with the flask banked hurls it on the water's own law: same launch, same
// flight, same answers, same shatter-into-pillar — one heart and one charge,
// exactly like the ground lob. The difference is the plant: the ground throw
// locks the body ("you plant and hurl"); there is no floor to plant on in the
// air, so the release leaves the keeper's arc untouched — no vx zeroing, no
// pose lock, the flight carries on. The water's exclusivity holds in the air
// as on the ground: one flask in flight, one pillar burning.
function throwHolyWaterAir(gs) {
    gs.hearts--
    gs.hw--
    gs.stats.holy++
    const p = gs.player
    gs.bottles.push({ x: p.x + p.facing * 8, y: p.y - 26, vx: p.facing * HW_VX, vy: HW_VY, spin: 0 })
    gs.events.push({ t: 'hw' })
}

// The glass breaks and the water kindles: a pillar of blessed fire rises where
// the flask fell, burning one point per foe per window for FLAME_TICKS. The
// clang law holds over fire — the pillar never burns the Sovereign.
function shatterFlask(gs, x, y) {
    gs.flames.push({ x, t: FLAME_TICKS, room: gs.room })
    gs.events.push({ t: 'shatter', x, y })
}

function stepBottles(gs) {
    // the keeper's flask: a flat, fast arc with spin. Walls take it silently;
    // scenery and foes answer under the dagger's law; the boss answers like the
    // axe. Every break, and the ground's touch, shatters it into the pillar.
    // It never slows for the glass and never holds for the watch.
    const c = gs.room === 0 ? gs.candle : gs.room === 1 ? gs.ironCandle : null
    const n = gs.room === 0 ? gs.niche : null
    const foe = gs.room === 0 ? gs.skeleton : gs.room === 1 ? gs.knight : null
    const cfg = gs.room === 0 ? FOES.skel : FOES.knight
    const keep = []
    for (const b of gs.bottles) {
        b.x += b.vx
        b.y += b.vy
        b.vy += HW_GRAV
        b.spin += 0.3
        if (b.x < WALL_L - 6 || b.x > WALL_R + 6) continue
        if (c && c.alive && overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, c.x - 7, c.x + 7, c.y - 7, c.y + 7)) {
            breakCandle(gs, c)
            shatterFlask(gs, b.x, b.y)
            continue
        }
        if (n && n.alive && overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, n.x - 8, n.x + 8, n.y - 8, n.y + 8)) {
            breakNiche(gs)
            shatterFlask(gs, b.x, b.y)
            continue
        }
        // the bone door and the gilded block answer the flask too (the dagger's law)
        if (gs.room === 0 && gs.boneDoor.alive &&
            overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, BONE_DOOR_X - 8, BONE_DOOR_X + 8, GROUND_Y - 40, GROUND_Y)) {
            breakBoneDoor(gs)
            shatterFlask(gs, b.x, b.y)
            continue
        }
        if (gs.room === 1 && gs.clockBlock.alive &&
            overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, gs.clockBlock.x - 8, gs.clockBlock.x + 8, gs.clockBlock.y - 8, gs.clockBlock.y + 8)) {
            breakClockBlock(gs)
            shatterFlask(gs, b.x, b.y)
            continue
        }
        if (gs.room === 1 && gs.stopNiche.alive &&
            overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, gs.stopNiche.x - 8, gs.stopNiche.x + 8, gs.stopNiche.y - 8, gs.stopNiche.y + 8)) {
            breakStopNiche(gs)
            shatterFlask(gs, b.x, b.y)
            continue
        }
        // the clock room: the flask breaks the gilded candles too — spent on them
        if (gs.room === 3) {
            let spent = false
            for (const tc of gs.clock.candles) {
                if (tc.alive && overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, tc.x - 7, tc.x + 7, tc.y - 7, tc.y + 7)) {
                    breakTimeCandle(gs, tc)
                    shatterFlask(gs, b.x, b.y)
                    spent = true
                    break
                }
            }
            if (spent) continue
            keep.push(b)
            continue
        }
        if (gs.room === 2) {
            // the same law as the axe, read through bossSteel: the bare crown
            // pays while the king stands, every part of the demon beneath the
            // crown tolls. A flask spent on steel is a flask gone — and the
            // pillar it kindles never burns the Sovereign (the law holds over
            // fire, in every form).
            const answer = bossSteel(gs, b.x - 3, b.x + 3, b.y - 3, b.y + 3)
            if (answer === 'toll') {
                hitBoss(gs)
                shatterFlask(gs, b.x, b.y)
                continue
            }
            if (answer === 'clang') {
                gs.events.push({ t: 'clang' })
                shatterFlask(gs, b.x, b.y)
                continue
            }
            keep.push(b)
            continue
        }
        if (gs.room === 4) {
            // the corridor: the flask breaks the bone pillars (spent on them)
            // and the bonewright takes the hit — one point, the same toll
            let spent = false
            for (let i = 0; i < gs.corridor.pillars.length; i++) {
                if (gs.corridor.pillars[i] && overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3,
                    CORRIDOR_PILLAR_XS[i] - 8, CORRIDOR_PILLAR_XS[i] + 8, GROUND_Y - 40, GROUND_Y)) {
                    breakCorridorPillar(gs, i)
                    shatterFlask(gs, b.x, b.y)
                    spent = true
                    break
                }
            }
            if (spent) continue
            const foe4 = gs.corridorFoe
            if (foe4.hp > 0 && foe4.state !== 'dead' &&
                overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, foe4.x - 8, foe4.x + 8, foe4.y - 28, foe4.y)) {
                hitFoe(gs, foe4, FOES.skel, b.vx > 0 ? 1 : -1)
                shatterFlask(gs, b.x, b.y)
                continue
            }
            keep.push(b)
            continue
        }
        if (gs.room === 5) {
            // the top: the heads answer the flask like any steel — one hit per
            // beat, the stun window the uniform immunity — and the vigil
            // candles answer like any candle: the glass breaks, the water
            // kindles (the clock's law, the pillar's own promise)
            if (gorgonHit(gs, b.x - 3, b.x + 3, b.y - 3, b.y + 3, b.vx > 0 ? 1 : -1)) {
                shatterFlask(gs, b.x, b.y)
                continue
            }
            let spent = false
            for (const ac of gs.apex.candles) {
                if (ac.alive && overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, ac.x - 7, ac.x + 7, ac.y - 7, ac.y + 7)) {
                    breakApexCandle(gs, ac)
                    shatterFlask(gs, b.x, b.y)
                    spent = true
                    break
                }
            }
            if (spent) continue
            // the ground still takes it — the flask's own law: every break,
            // and the ground's touch, shatters the glass into the pillar
            if (b.y >= GROUND_Y - 2) { shatterFlask(gs, b.x, GROUND_Y - 2); continue }
            keep.push(b)
            continue
        }
        if (foe.hp > 0 && foe.state !== 'dead' &&
            overlaps(b.x - 3, b.x + 3, b.y - 3, b.y + 3, foe.x - 8, foe.x + 8, foe.y - 28, foe.y)) {
            hitFoe(gs, foe, cfg, b.vx > 0 ? 1 : -1)
            shatterFlask(gs, b.x, b.y)
            continue
        }
        // the ground takes the flask: the glass breaks where it falls
        if (b.y >= GROUND_Y - 2) { shatterFlask(gs, b.x, GROUND_Y - 2); continue }
        keep.push(b)
    }
    gs.bottles = keep
}

function stepFlames(gs) {
    // the pillar burns: one point per foe per window (BURN_EVERY ticks) in its
    // column, for FLAME_TICKS — then the water is spent and the stone is dry.
    // The pillar waits in its own hall: a flame only burns the foe of the room
    // it kindled in (the drops' law — nothing crosses halls unasked).
    // The clang law holds over fire: the Sovereign never burns, and the
    // corridor's pillars are stone, not kindling.
    const foe = gs.room === 0 ? gs.skeleton : gs.room === 1 ? gs.knight : gs.room === 4 ? gs.corridorFoe : null
    const cfg = gs.room === 1 ? FOES.knight : FOES.skel
    const keep = []
    for (const fl of gs.flames) {
        fl.t--
        if (fl.room === gs.room && fl.t % BURN_EVERY === 0) {
            if (foe && foe.hp > 0 && foe.state !== 'dead' &&
                overlaps(fl.x - 6, fl.x + 6, GROUND_Y - 32, GROUND_Y, foe.x - 8, foe.x + 8, foe.y - 28, foe.y)) {
                hitFoe(gs, foe, cfg, foe.x >= fl.x ? 1 : -1)
            } else if (gs.room === 5) {
                // the top: the heads answer the pillar when they dip into its
                // column — one point per window, the stun window the uniform
                // immunity. The fire pushes the head away from its OWN column
                // (gorgonHit's dir is one value for the whole rect; the
                // pillar's is per head).
                for (const g of gs.gorgons) {
                    if (g.state === 'drift' && g.hp > 0 &&
                        overlaps(fl.x - 6, fl.x + 6, GROUND_Y - 32, GROUND_Y, g.x - 7, g.x + 7, g.y - 7, g.y + 7)) {
                        hitGorgon(gs, g, g.x >= fl.x ? 1 : -1)
                        break
                    }
                }
            }
        }
        if (fl.t > 0) keep.push(fl)
    }
    gs.flames = keep
}

// One point of damage, from whip or dagger alike — the knockback is the
// striker's direction, the toll the same.
// The swoop takes one hit of any steel that reaches it (#12312): the lash's
// band or the dagger's low line. One heart's worth of wing — it falls where
// it stands and pays the keep's wage like any fall.
function hitBat(gs) {
    const b = gs.bat
    b.hp--
    if (b.hp <= 0) {
        b.state = 'fall'; b.vy = -1.2; b.deadT = 0
        gs.score += BAT_SCORE
        gs.stats.kills++
        gs.events.push({ t: 'batdead' })
    } else {
        gs.events.push({ t: 'hurt' })
    }
}

function hitFoe(gs, foe, cfg, dir) {
    foe.hp--
    foe.state = 'hurt'
    foe.stateT = 0
    foe.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, foe.x + dir * 5))
    gs.events.push({ t: 'hurt' })
    if (foe.hp <= 0) {
        foe.state = 'dead'
        foe.deadT = 0
        gs.score += cfg.score
        gs.stats.kills++
        gs.events.push({ t: cfg.deadEvent })
        // the knight's fall arms the boomerang: the blessed cross drops where
        // he fell. The knight never climbs — the gallery is his ceiling — so
        // the cross rests on the floor beneath him, like any drop.
        if (cfg.crossDrop) {
            gs.crossdrop = { x: foe.x, y: foe.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 1 }
        }
        // and his own steel answers his fall: the axe drops beside the cross —
        // nine px west, the morning star's own offset, so the two prizes never
        // stack. Same floor law, same hall promise.
        if (cfg.axeDrop) {
            gs.axedrop = { x: foe.x - 9, y: foe.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 1 }
        }
        // and the flask rides the same fall: holy water drops eighteen px west —
        // the steel row's far end (flask -18, axe -9, cross 0, coin +9) so no
        // two prizes stack. Same floor law, same hall promise.
        if (cfg.hwDrop) {
            gs.hwdrop = { x: foe.x - 18, y: foe.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 1 }
        }
        // The keep pays its fallen: the coin drops east of the knight's steel
        // (the axe lies west, the cross where he fell) so no two prizes stack.
        // The corridor's bonewright pays a greater toll — the ancestral bell,
        // once per run, in place of a coin. And the wage law's own turn: every
        // MEAT_EVERY-th coin-wage the keep pays becomes meat instead, landing
        // west of the steel row (flask -18, axe -9, cross 0, coin +9, meat
        // -27) — the streak counts the coin it would have paid (#12323).
        if (cfg.coinDrop) {
            if (gs.room === 4) {
                if (!gs.bell) {
                    gs.bell = { x: foe.x, y: foe.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: 4 }
                }
            } else {
                gs.wages++
                if (gs.wages % MEAT_EVERY === 0) {
                    const mx = Math.max(WALL_L + 10, Math.min(WALL_R - 10, foe.x - 27))
                    gs.meatdrop = { x: mx, y: foe.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: gs.room }
                } else {
                    const cx = foe.x + (cfg.axeDrop ? 9 : 0)
                    gs.coins.push({ x: cx, y: foe.y, vy: -1.2, landed: false, restY: GROUND_Y - 5, room: gs.room })
                }
            }
        }
    }
}

// The whip's promise, kept by steel too: every candle drops its heart.
function breakCandle(gs, c) {
    c.alive = false
    gs.heart = { x: c.x, y: c.y, vy: -1.2, landed: false, restY: heartRestY(gs.room, c.x), room: gs.room }
    // the iron candle's secret: the morning star rolls out west of the flame,
    // beside the heart — on the keeper's walk-over, never past the gallery
    // edge. One per run; once worn the relic never leaves the keeper.
    if (c === gs.ironCandle && !gs.msdrop) {
        const ox = c.x - 9
        gs.msdrop = { x: ox, y: c.y, vy: -1.2, landed: false, restY: heartRestY(gs.room, ox), room: gs.room }
    }
    gs.score += 100
    gs.events.push({ t: 'candle' })
}

// The sconce hides the hourglass: no score for scenery — the glass is the
// prize. It drops onto the ledge it fell from, like any drop.
function breakNiche(gs) {
    gs.niche.alive = false
    gs.glassdrop = { x: gs.niche.x, y: gs.niche.y, vy: -1.2, landed: false, restY: PLAT.y - 5, room: 0 }
    gs.events.push({ t: 'niche' })
}

// The sconce hides the watch: no score for scenery — the watch is the prize
// (the niche's own law). It drops onto the gallery it fell from, like any
// drop.
function breakStopNiche(gs) {
    gs.stopNiche.alive = false
    gs.stopdrop = { x: gs.stopNiche.x, y: gs.stopNiche.y, vy: -1.2, landed: false, restY: GALLERY.y - 5, room: 1 }
    gs.events.push({ t: 'stopniche' })
}

// The gilded block is a door, not a prize: no score for scenery — the room
// behind it is the payout (the niche's own law). Any lash tier or a dagger
// breaks it; the doorway it leaves is the gallery's left end.
function breakClockBlock(gs) {
    gs.clockBlock.alive = false
    gs.events.push({ t: 'clockblock' })
}

// The bone pillar door is a door, not a prize: no score for scenery — the
// corridor behind it is the payout (the gilded block's own law). Any lash
// tier or a dagger breaks it; the doorway it leaves is the Gate Hall's west
// end, and the corridor's mouth waits there.
function breakBoneDoor(gs) {
    gs.boneDoor.alive = false
    gs.events.push({ t: 'bonebreak', x: BONE_DOOR_X, y: GROUND_Y - 20 })
}

// The corridor's law: a broken bone pillar pays the clock candles' language
// (CORRIDOR_PILLAR_SCORE), and the fourth's absence empties the keep's ammo
// cache — hearts, the dagger's own bank. The clock room pays time and score;
// the corridor pays ammo: two optional halls, two different temptations. The
// payout fires once; the pillars stay broken and the door stays open (the
// candles' own law — a room is a place, not a once).
function breakCorridorPillar(gs, i) {
    gs.corridor.pillars[i] = false
    gs.score += CORRIDOR_PILLAR_SCORE
    gs.events.push({ t: 'bonebreak', x: CORRIDOR_PILLAR_XS[i], y: GROUND_Y - 20 })
    if (!gs.corridor.paid && gs.corridor.pillars.every((alive) => !alive)) {
        gs.corridor.paid = true
        gs.score += CORRIDOR_CLEAR_SCORE
        gs.hearts += CORRIDOR_CLEAR_HEARTS
        gs.events.push({ t: 'corridorpay' })
    }
}

// ------------------------------------------------------- the clock room ----
// The room's three laws, one function each. A time candle pays score and buys
// the room clock back (capped — the bar never overfills); the fifth broken
// candle clears the room and the clock PAYS OUT (score + torch-clock, capped
// at the run's limit); expiry seals the room and spits the keeper back to the
// gallery with no payout. Cleared OR expired, `clock.done` seals the door —
// the room is once per run, like the niche.
function breakTimeCandle(gs, tc) {
    tc.alive = false
    gs.clock.broken++
    gs.score += CLOCK_CANDLE_SCORE
    gs.clock.left = Math.min(gs.clock.left + CLOCK_REFUND, CLOCK_TICKS)
    gs.events.push({ t: 'clockcandle', x: tc.x, y: tc.y })
    if (gs.clock.candles.every((c) => !c.alive)) clearClockRoom(gs)
}

function clearClockRoom(gs) {
    gs.clock.done = true
    gs.score += CLOCK_CLEAR_SCORE
    gs.timeLeft = Math.min(gs.timeLeft + CLOCK_CLEAR_TIME, TIME_LIMIT)
    gs.orb = ORB_VOLLEYS                    // the payout arms the quiver
    gs.events.push({ t: 'clockclear' })
    gs.events.push({ t: 'orb' })
}

function expireClockRoom(gs) {
    gs.clock.done = true
    gs.events.push({ t: 'clockexpire' })
    startDescent(gs, 1)
}

// CONTINUE — the run is not over while a life remains to be spent. The hall
// you died in stands between you and the end: its foe returns at full, the
// clock resets, score, hearts, the banked glass charge and the blessed quiver
// are kept. The other hall keeps its state (a kill you already banked stays
// banked).
// Returns false if not on the over screen — the shell guards this, the sim
// refuses to lie.
export function continueRun(gs) {
    if (gs.phase !== 'lost') return false
    gs.phase = 'play'
    gs.end = null
    gs.lives = LIVES
    gs.timeLeft = TIME_LIMIT
    const p = gs.player
    p.x = gs.room === 2 ? ROOM2_SPAWN_X : gs.room === 1 ? ROOM1_SPAWN_X : gs.room === 3 ? ROOM3_SPAWN_X : gs.room === 4 ? ROOM4_SPAWN_X : gs.room === 5 ? ROOM5_SPAWN_X : SPAWN_X
    p.y = GROUND_Y; p.vx = 0; p.vy = 0; p.onGround = true
    p.facing = 1; p.hp = PLAYER_HP; p.inv = 90
    p.state = 'idle'; p.stateT = 0; p.charge = 0; p.whipT = 0; p.deadT = 0
    p.low = false; p.whipLow = false
    p.wound = 0                           // a fresh body: the ring's count starts clean
    if (gs.room === 2) {
        if (gs.boss.state !== 'dead') resetBoss(gs)
    } else if (gs.room === 3) {
        gs.clock.left = CLOCK_TICKS
    } else if (gs.room === 4) {
        // the corridor resets its own bonewright — a kill stands, and the
        // broken pillars stay broken (the room is a place, not a once)
        const foe = gs.corridorFoe
        if (foe.state !== 'dead') {
            foe.x = CORRIDOR_FOE_X; foe.y = GROUND_Y; foe.facing = -1
            foe.hp = FOES.skel.hp; foe.state = 'walk'; foe.stateT = 0; foe.cooldown = 40; foe.deadT = 0
        }
    } else if (gs.room === 5) {
        // the top resets its own heads — a kill stands (the corridor's law),
        // and the broken vigil candles stay broken (the room is a place)
        for (let i = 0; i < gs.gorgons.length; i++) {
            const g = gs.gorgons[i]
            if (g.state !== 'dead') {
                g.x = GORGON_START_XS[i]; g.dir = i === 0 ? 1 : -1
                g.y = GORGON_Y + GORGON_AMP * Math.sin(g.phase + g.x * GORGON_K)
                g.hp = GORGON_HP; g.state = 'drift'; g.stateT = 0; g.deadT = 0; g.flash = 0
            }
        }
    } else {
        const foe = gs.room === 1 ? gs.knight : gs.skeleton
        if (foe.state !== 'dead') {
            const cfg = gs.room === 1 ? FOES.knight : FOES.skel
            foe.x = gs.room === 1 ? KNIGHT_SPAWN_X : SKEL_X
            foe.y = GROUND_Y; foe.facing = -1
            foe.hp = cfg.hp; foe.state = 'walk'; foe.stateT = 0; foe.cooldown = 40; foe.deadT = 0
        }
        // the roost wakes on its own feet — a kill stands (the corridor's law),
        // and the swoop's cooldown starts clean with the body
        if (gs.room === 0 && gs.bat.hp > 0 && gs.bat.state !== 'gone') {
            const b = gs.bat
            b.state = 'perch'; b.x = b.x0 = b.tx = BAT_PERCH.x; b.y = BAT_PERCH.y
            b.dir = 1; b.t = 0; b.cd = 0; b.vy = 0
        }
    }
    gs.axes = []
    gs.daggers = []
    gs.crosses = []
    gs.paxes = []
    gs.bottles = []
    gs.flames = []
    gs.bolts = []
    gs.heart = null
    // a glass lying where you fell is gone; the charge you banked is yours.
    // The cross keeps its law: the drop on the floor is gone, the banked
    // charges (gs.cross) carry on. The watch keeps its law too — and a freeze
    // running at the end does not survive the run's reset. The axe keeps its
    // law as well: the drop is gone, the banked axe (gs.axe) carries on. The
    // holy water keeps its law too: the drop is gone, the banked flask (gs.hw)
    // carries on.
    gs.glassdrop = null
    gs.crossdrop = null
    gs.stopdrop = null
    gs.axedrop = null
    gs.hwdrop = null
    // the economy obeys the same drop law: the coins, the bell, the ring and
    // the meat lying where you fell are gone with the death. The worn ring
    // breaks the law like the morning star — p.ring is never reset, and a
    // re-veiled king drops it again only for a keeper who never found it.
    // The wage streak (gs.wages) outlives the death and the CONTINUE alike:
    // the keep's law counts the whole run, like the score.
    gs.coins = []
    gs.bell = null
    gs.ringdrop = null
    gs.meatdrop = null
    // the morning star breaks the drop law, on purpose: the candles stay
    // broken for the run, so a star left on the gallery must not vanish with
    // the death — it waits where it landed, and p.ms is never reset either.
    // The relic is worn once found, for the rest of the run.
    gs.slowT = 0
    gs.stopT = 0
    gs._hitSet = null
    gs._lastSrcX = null
    gs.events.push({ t: 'continue' })
    return true
}

export function stateHash(gs) {
    let h = 2166136261
    const put = (v) => { h ^= Math.round((v || 0) * 100); h = Math.imul(h, 16777619) }
    put(gs.tick); put(gs.phase === 'won' ? 1 : gs.phase === 'lost' ? 2 : 0)
    put(gs.score); put(gs.lives); put(gs.hearts); put(gs.timeLeft)
    const p = gs.player
    put(p.x); put(p.y); put(p.vx); put(p.vy); put(p.facing); put(p.onGround ? 1 : 0)
    put(p.hp); put(p.inv); put(p.state.length); put(p.charge); put(p.whipT); put(p.whipTier)
    const s = gs.skeleton
    put(s.x); put(s.facing); put(s.hp); put(s.state.length); put(s.stateT); put(s.cooldown); put(s.deadT)
    const bt = gs.bat
    put(bt.state.length); put(Math.round(bt.x)); put(Math.round(bt.y)); put(bt.hp); put(bt.cd); put(bt.t)
    const k = gs.knight
    put(k.x); put(k.facing); put(k.hp); put(k.state.length); put(k.stateT); put(k.cooldown); put(k.deadT)
    const bs = gs.boss
    put(bs.x); put(bs.facing); put(bs.hp); put(bs.phase); put(bs.state.length); put(bs.stateT)
    put(bs.teleportT); put(bs.volleyCd); put(bs.dashCd); put(bs.tpIndex); put(bs.deadT)
    put(gs.room)
    put(gs.trans ? gs.trans.t : -1)
    put(gs.candle.alive ? 1 : 0)
    put(gs.ironCandle.alive ? 1 : 0)
    put(gs.heart ? (gs.heart.x + (gs.heart.landed ? 1000 : 0)) : -1)
    put(gs.heart ? gs.heart.y : -1)
    put(gs.niche.alive ? 1 : 0)
    put(gs.glass); put(gs.orb); put(gs.slowT)
    put(gs.glassdrop ? (gs.glassdrop.x + (gs.glassdrop.landed ? 1000 : 0)) : -1)
    put(gs.glassdrop ? gs.glassdrop.y : -1)
    put(gs.cross)
    put(gs.crossdrop ? (gs.crossdrop.x + (gs.crossdrop.landed ? 1000 : 0)) : -1)
    put(gs.crossdrop ? gs.crossdrop.y : -1)
    put(gs.stop)
    put(gs.stopdrop ? (gs.stopdrop.x + (gs.stopdrop.landed ? 1000 : 0)) : -1)
    put(gs.stopdrop ? gs.stopdrop.y : -1)
    put(gs.axe)
    put(gs.axedrop ? (gs.axedrop.x + (gs.axedrop.landed ? 1000 : 0)) : -1)
    put(gs.axedrop ? gs.axedrop.y : -1)
    put(gs.hw)
    put(gs.hwdrop ? (gs.hwdrop.x + (gs.hwdrop.landed ? 1000 : 0)) : -1)
    put(gs.hwdrop ? gs.hwdrop.y : -1)
    put(p.ms)
    put(gs.msdrop ? (gs.msdrop.x + (gs.msdrop.landed ? 1000 : 0)) : -1)
    put(gs.msdrop ? gs.msdrop.y : -1)
    put(p.ring ? 1 : 0)
    put(p.wound)
    put(gs.bell ? (gs.bell.x + (gs.bell.landed ? 1000 : 0)) : -1)
    put(gs.bell ? gs.bell.y : -1)
    put(gs.ringdrop ? (gs.ringdrop.x + (gs.ringdrop.landed ? 1000 : 0)) : -1)
    put(gs.ringdrop ? gs.ringdrop.y : -1)
    put(gs.meatdrop ? (gs.meatdrop.x + (gs.meatdrop.landed ? 1000 : 0)) : -1)
    put(gs.meatdrop ? gs.meatdrop.y : -1)
    put(gs.wages)
    put(gs.coins.length)
    for (const c of gs.coins) { put(c.x); put(c.y) }
    put(gs.stopT)
    put(gs.stopNiche.alive ? 1 : 0)
    put(gs.axes.length)
    for (const ax of gs.axes) { put(ax.x); put(ax.y) }
    put(gs.daggers.length)
    for (const d of gs.daggers) { put(d.x); put(d.y) }
    put(gs.crosses.length)
    for (const c of gs.crosses) { put(c.x); put(c.y); put(c.vx); put(c.t); put(c.hitOut ? 1 : 0); put(c.hitBack ? 1 : 0) }
    put(gs.paxes.length)
    for (const ax of gs.paxes) { put(ax.x); put(ax.y); put(ax.vy) }
    put(gs.bottles.length)
    for (const b of gs.bottles) { put(b.x); put(b.y); put(b.vy) }
    put(gs.flames.length)
    for (const fl of gs.flames) { put(fl.x); put(fl.t); put(fl.room) }
    put(gs.bolts.length)
    for (const bo of gs.bolts) { put(bo.x); put(bo.y) }
    put(gs.halls ? gs.halls.tick : -1)
    put(gs.clockBlock.alive ? 1 : 0)
    put(gs.clock.done ? 1 : 0); put(gs.clock.left); put(gs.clock.broken)
    for (const tc of gs.clock.candles) put(tc.alive ? 1 : 0)
    put(gs.stats.t1); put(gs.stats.t2); put(gs.stats.t3); put(gs.stats.hearts); put(gs.stats.kills); put(gs.stats.thrown); put(gs.stats.flips); put(gs.stats.crosses); put(gs.stats.stops); put(gs.stats.axes); put(gs.stats.coins); put(gs.stats.holy); put(gs.stats.meat)
    return h >>> 0
}