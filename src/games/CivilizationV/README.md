# CIVILIZATION V — Stage 8 "Later Eras & Victory"

Firaxis's 2010 4X, in eight arcade stages. The finale: the later eras from the
Renaissance to the Modern age, and three real ways to win the world.

`https://jalfern.com/retrogames/civilization-v`

## What is in the box

```
src/games/CivilizationV/sim.js      pure deterministic sim (no three, no DOM, no Math.random)
src/games/CivilizationV/planner.js  the autopilot — the attract demo AND the harness witness
src/games/CivilizationV/art.js      tilted 3D hex world (three.js): relief, fog, borders, camps, roads,
                                    farms, mines, resource tokens, wonder landmarks, triremes, galleons,
                                    musketeers, CS beacons, HP bars, arrows, FX
src/games/CivilizationV/index.jsx   the shell: renderer, camera, input, HUD, research/worker/policy/
                                    wonders/legends/diplomacy/victory panels
scripts/civcheck.mjs                Node harness (npm run civcheck) — 974 checks
scripts/civplay.mjs                 Chrome drive with real keys (npm run civplay) — 121 checks
scripts/civclock.mjs                frame budget of the late game (npm run civclock)
```

## Engine notes

**Later eras.** Nine real Civ V techs extend the tree to twenty-one across
RENAISSANCE (Education +2 sci, Banking +2 gold, Gunpowder → the Musket),
INDUSTRIAL (Steam Power +2 prod, Astronomy → the Galleon, Railroad makes roads
free to move on) and MODERN (Industrialization +3 prod, Electricity +2 sci +1
gold, Spaceflight → THE ARK). Real prerequisite edges into the old tree; era
dawns fire an `era` event the realm announces. Stage 8 prices deliberately
break the medieval cost curve — the whole Pottery→launch chain is asserted to
fit the arcade's 40-turn clock (§16, §32), not Civ V's centuries.

**Three victories.** `checkEnd` judges a shared `victoryFor(civ)` for Rome and
every rival, in order:
 1. **DOMINATION** — every rival CAPITAL has fallen (polish #2 made this the
    literal law; see below — a rival is beaten the moment its capital flips).
2. **SCIENCE** — Spaceflight opens **THE ARK yards**, and the Ark is a *ship*,
   not a number (#375-3, city industry since #2077): each NAMED plate —
   **Cockpit (15), Booster (20), Stasis (15), Launch (20)**, summing to
   CFG.arkShields (70) — is a **city production project**: any living city may
   weld any still-missing plate, one plate at a time per city, different cities
   in parallel (`ARK_<PART>` rides `city.queue` beside units and wonders).
   Delivery welds: `gs.arkParts[civ]` gains the bit, `gs.ark[civ]` grows by the
   plate's cost, `arkPart`/`ark` events name the plate and the city, and a
   duplicate that got there first falls out of the queue (`arkLost`). The old
   #375-3 beaker-pour is gone — science funds research like any other turn.
   The hull lifts (`arkLaunch`) only when all four plates are welded
   (`arkPartsDone === 4` and ledger ≥ 70), ending the game whoever funded it.
   The part view reads the bits plus the head project's banked shields
   (`arkPartsOf` / `arkPartsDone`); the bits fold into `stateHash`. See §36
   (the named plates, rival tracks, replay) and §40 (the yards law: gating,
   capital default + chosen city, parallel welding, exact costs, full-yard
   refusal, engineer speed, the AI mobilisation, determinism).
3. **CULTURE** — tourism crowns, culture records (polish pass #4). Every civ
   keeps three ledgers: the spendable culture pool (policies), *lifetime*
   culture (`cultureEarned`, the world's memory), and **tourism** (`tourism`,
   the visitor book — `ceil(culture/2) + 3·wonders + 1·luxuries` every turn,
   never spent). Past CFG.tourismWin (120) and strictly ahead of every
   **living** rival's visitor book, the crown is yours; the old lifetime bar
   alone no longer wins. §37 proves the split and the income law, §33 the
   strict-lead rule.
Behind them sits the arcade golden age (capital size 4). A rival achieving any
of the three first loses the world the other way; the turn limit ends it
otherwise.

**Tourism era curve (#2122, Brave New World).** The visitor book is not raw
arithmetic. In the original (Civ V: Brave New World, Firaxis 2013) each civ's
tourism is judged **against each rival** with a modifier for the era gap — an
age ahead, your wonders dazzle a cradle-born court double over: ×2 per era of
lead, ×4 two ages ahead. That curve is why late eras matter for a culture
race. Here `cultureBeats(gs, civ, rid)` implements exactly that: the crown
still needs CFG.tourismWin RAW (the curve never bypasses the bar) and then
beats every living rival with `tourism × 2^max(0, myEra − rivalEra)`. Same-era
rivals read ×1, so every §33/§37 pin replays byte-identical (the raw strictness
pins there now say so by fiat: `era = 5` at the table). The era mark is the
existing derived six-era field (from the known-tech mask already folded into
`stateHash`) — no new stored state; the curve is pure law. The AND across
rivals stands: beating one court never crowns while a same-era rival draws
more. Pairwise-relativity means both sides may satisfy the law at once (each
has an era-favored view) — crowns stay first-past-the-post, judged in the
order `checkEnd` already uses. When the curve was actually needed for a crown
(a raw-trailing lead), the victory copy says so: *a younger age dazzles courts
still in the old*. The VICTORY panel reads the exported helpers (the culture
track lead is `cultureBeats`, and each rival row shows `×N vs them` /
`×N vs you`) — law and paint one walk (§42, mutant-pinned).

**Weapons of the new age.** The **Musket** (Gunpowder, str 15, 45 shields) is
the era's line infantry. The **Galleon** (Astronomy, str 14, 4 moves, 48
shields) is the age of sail: same coastal-yard law and sea-only domain as the
Trireme, but `ports: true` — it storms ports, which the Trireme may never do
(`doAttack` keeps one law, `UNIT[kind].ports`).

**Transports + amphibious assault (polish #1).** The Galleon carries two land
units (`UNIT.GALLEON.cargo = 2`). Embark happens at a coastal tile beside a
friendly, empty-slot hull and ends the soldier's move; a third squad is refused
by capacity law. Land on any GRASS..HILLS beach in reach with `canLand`; an
enemy unit on that sand fights the landing right there (amphibious assault) and
a repelled squad rows back aboard. A sunk hull takes its cargo to the bottom —
cargo ids live in `u.cargo`, fold into `stateHash`, and die with the ship.
Enemy ports still refuse the longboat (`PORTS YIELD TO LAND FORCES`): storm
with the Galleon's guns or besiege by land. Embark denies by name (`no unit to
embark`, `no friendly galleon alongside`, `ships do not board ships`).
Touch: tap a beach beside a laden Galleon to land; E embarks the selected
squad; J lands at the nearest open beach.

**Naval supply (#2065: the sea is not a free highway).** A hull is IN SUPPLY
while it can trace ≤ `CFG.navalSupply` (6) sea steps from its tile to a
friendly port — a living coastal city of its own realm (own civ, its overlord,
its vassals) or of an ALLIED city-state (`influence ≥ CFG.csAlly`). An
unsupplied hull banks `CFG.navalAttrition` (10) HP at end of turn, does not
heal while unsupplied, and one worn to nothing at sea goes down with its hold —
`shipLost` names the cause `supply`, cargo drowns under the same law as a
battle-kill. The horizon is a pure BFS from ports
(`portsOfRealm`/`suppliedSea`/`hullSupplied`) — no new stored state; the wear
lands in `u.hp`, already folded. Tells: HUD chip `⚠ OUT OF SUPPLY −10/TURN` on
the selected hull, a pulsing amber ring rides the unsupplied hull, and the
evening log reports `OUT OF SUPPLY`. Deep water stops being free: coastal
cities and alliances are the fleet's reach, a coast-to-coast crossing costs HP,
and losing your last coastal hub strands your navy. §39 gates ports, horizon,
wear, sink, the land-exempt law and determinism. #2075 made the law visible: the
port horizon tints the sea a faint cyan while a friendly hull is selected
(explored water tiles only), the distress flare rings player-flag hulls only
(enemy hulls never wear it), its pulse and band were raised for phone scale
(floor 0.18, band 0.32–0.5, brighter `#ffb84d`), rival fleets lost at sea
travel as `WHISPERS: <CIV> FLEET LOST AT SEA` on a distant quiet tone, and a
drowning hull scatters a 36-tick debris-and-foam wreck beat (`spawnWreck`) —
all view-side, no dice touched. §41 gates the polish; `supplyView` in
`__civTest` reads ring/wreck/horizon state back in the browser. Honesty, in the open (#237
doctrine): Civ V has no attrition at sea — its nearest real law is that units
heal only on friendly territory, and borders reach out over the water, so deep
neutral sea already starves recovery there. This stage extends that real law as
arcade rules; the gap it closes called it "supply lines", and the extension,
not the original, is ours.

**Capital capture ≠ extinction — realms KNEEL and the sword speaks their fate (polish #2, vassals #1777, the choice #11765).** In
the original, razing every last unit is never how you win — the head of the
snake is — and a beheaded realm doesn't die, it kneels. In `captureCity`, when
a major civ's ORIGINAL capital falls to another major AND the realm still holds
another city, the realm KNEELS: the fallen capital loses its star and joins the
victor in plain colours, the rest of the realm stays its own — its surviving
cities, garrisons and borders keep flying their own banner, run by their own AI
— and its fate hangs as a PENDING choice (`civ.fate = 'pending'`,
`civ.fateBy = <victor>`). The palace RELOCATES to the realm's largest surviving
city (`relocatePalace`, the original's palace-move law; ties break to the older
city), the front stays hot until the choice is spoken, and the log records a
`kneel` event carrying the CASUS BELLI ("the realm still stands elsewhere — it
kneels for the seat, not for the sword"). The victor's sword speaks the fate
through `applyKneelChoice` (exported; the player's knee opens a three-way
choice card, an AI overlord weighs strength and whim, and an unanswered player
choice defaults to the yoke): **PUPPET** — the realm keeps its banner and pays
tribute uphill; **LIBERATE** — the realm walks free with the victor's gift
(`liberatedBy`, friendly to the crown that freed it, free to lift a sword
again — the captured seat stays the victor's war spoil, so the domination pill
still counts it); **ANNEX** — every city, banner and the whole treasury pass to
the victor, but each annexed city carries UNREST. The yoke has three laws, all
gated: **tribute** — every turn one gold per population point of the vassal's
cities, capped at what the till can bear (`tribute` event; it stops the moment
the vassal takes up arms again); **puppet peace** — `canDeclareWar` refuses any
war started by a kneeling realm, at any table; **no colonies** — a vassal's
cities never queue SETTLER (expansion is the overlord's privilege). Annexed
provinces burn: each turn an unresting city rolls (`CFG.annexRebelChance`) to
defect to the nearest living rival crown — tiles and all, `rebel` event; with
no rival left to run to, the uprising is crushed and the unrest settles. If the
overlord itself dies, its vassals cast off the yoke the same tick (`unbound`),
and a kneeling realm whose crown fell unanswered walks FREE by default. A realm
with no surviving city has nowhere to move the palace — kneeling needs a body
to kneel — so it is extinguished honestly (`civDead`); the body count path is
still real, just rare. A NON-capital city falling changes nothing about the
reign; Barbarians seizing a capital raze-without-vassalizing (majors-only:
`civ < BARB && old < BARB && old !== 0`); and a RELOCATED seat falling annexes
that city and moves the palace again — a realm kneels once, at its first
capital. This is
what keeps the HUD pill honest: `X/3 rival capitals taken` counts ORIGINAL
capitals (`gs.origCapOf` — the seats first founded), so a moved palace can
never hide a fallen seat, and `victoryFor` domination reads the identical law
(the original judged the world by captured thrones too). Rome keeps exactly one
capital (the prize city never counts as a second seat). See §35.

**Determinism.** Ark progress (and its derived four-part reading), lifetime
culture, the six-era bitmask, the new unit kinds, the transports' cargo
manifests and the capital-fall conquest all fold into `stateHash`; same-seed
replays stay hash-for-hash (§2, §32). Costs/thresholds are tuned so the science
line lands at t35–36 and the culture line at t33–36 on the witness boards (§33)
— the 40-turn clock is the design constraint, proven not assumed.

**Mobile perf (polish #5, `npm run civclock`).** The late board (autopilot to
t30 with the crowns disarmed, musket line + keel on top — `__civTest.clock`)
is the worst the renderer ever sees. `?lite=1` is the documented cheap
pipeline (the RaccoonHeist doctrine): MSAA off, device pixel ratio capped to
1 — no shadows exist here, and nothing is removed from the scene graph, so
`civplay` proves the flag still paints the world and caps the backing store
(`dpr≤1` is a real pixel check). Per-frame work was made allocation-free: the
tile-colour loop lerps against module constants instead of `new Color` per
tile, the rebuild signatures are rolling integers instead of strings, and the
signatures no longer carry `gs.turn` — an untouched board used to rebuild
every city, camp and wonder *every turn*; now they rebuild only when the board
actually changed. The catch-up cap is **16** steps, not 8: at the arcade's
8-step cap the world loses real time below ~7.5 fps (half speed at 4 fps —
the frame-floor lesson in AGENTS.md), and a turn-based sim is cheap to
simulate even when the GPU is slow, so the world keeps seconds down to ~4 fps.
One measured truth about the instrument: headless Chrome on macOS presents at
~13–20 fps for *any* page — a bare three.js canvas that only clears the
screen measures ~13 fps here — so `civclock` never claims fps as a property
of the game; it gates on the loop ratio (≥0.9x at full speed) and prints
fps/p50/p95 for whoever tunes the pipeline. Mutant proof #6 below.

**City buildings (#2671) — the lot rises.** The arcade once cut the building
class whole: cities built units, wonders and Ark plates only. Five named
buildings now ride the yard in `BUILDINGS` (`sim.js`) — Granary 25⚒ +2 food
(Pottery), Library 30⚒ +2 science (Writing), Walls 30Ⓐ +6 city defence
(Bronze Working), Workshop 35⚒ +2 production (the Wheel), Market 40⚒ +3 gold
(Currency). Queue kinds share one string space (`BLD_<ID>` beside `ARK_<ID>`),
the head-of-queue pump extends #2077's `pumpCityQueue`, and `cityYield` /
`cityDefense` read what stands (`Walls` land flat, before the Great Wall's
multiplier). Buildings are per-city — unlike plates, every city may raise each
once, and a captured city keeps what stands, as in the original. Costs sit at
25–40 deliberately: the golden shortcut crowns a size-4 capital around t10, so
the first lot has to be the cheapest thing on the board or no winning run ever
sees a building. The AI raises lots too (granary while small, walls the moment
steel walks, engines between; `hash2`-gated so armies still come out — §44h).
UI: **A** opens BUILD — five rows on the ordered city, the same yard ◀ ▶
selector the plates use; a locked row refuses by naming its tech; the yard
announces the raise (`building` event). Two shipped bugs surfaced on the way
and died here: the HUD build-slot writer read `WONDER[q].cost` unguarded and
pageerror-crashed on any non-unit queue head (latent for Ark plate heads too),
and `endTurn`/`select` overwrote `pending`, so a Space pressed within a frame
of ordering silently dropped the order — orders now merge through. §44 (25
pins) and civplay §9 (10 live checks: panel, refusal-by-name, real click,
live turns to STANDING) pin law and paint.

## Controls

Click/tap a tile to move; on a hostile hex the first tap arms the strike and
shows the forecast — the exact exchange, not an estimate (#13343) — a second
tap on the same tile commits it, any other tap cancels. Keys: Space/Enter end turn ·
E settle · 1/2/3 warrior/archer/settler · 4 worker · C catapult · V legion ·
H chariot · **K musket** · N trireme · **L galleon** (coastal cities) ·
**W** WORK panel (F farm · M mine · O road) · **T** RESEARCH (R next) ·
**P** POLICY · **U** WONDERS · **A** BUILD (raise named buildings on the
ordered city's yard, #2671) · **G** LEGENDS · **D** DIPLOMACY ·
**I** VICTORY (three race tracks + rival progress; YARD ◀ ▶ picks the city,
⚒ WELD mobilises a plate) · **Q** weld the next missing plate at the chosen
yard (#2077; `I` because Y is the WATCH key, #1637) ·
**E** settle — or EMBARK when a friendly Galleon rides alongside ·
**J** LAND at the nearest open beach (laden Galleon) ·
arrows orbit/tilt · wheel/pinch zoom · `?` help. `VirtualControls`:
A = END TURN, B = settle/embark — drawn on coarse-pointer devices only
(#11679: on desktop its left-half float-stick zone hit-tested over the
canvas and swallowed tile clicks and tile hover; the phone pad is
byte-for-byte unchanged). Tapping a beach beside a laden Galleon lands
the hold. The Y panel is reachable by touch (on-screen button).

## Verify

```bash
npm run civcheck          # 974 Node checks: boot, determinism, founding, economy, combat, barbarians,
                          # cities, production, tech (§16-18, now 21 techs / 6 eras), improvements (§19-20),
                          # resources (§21-22), borders (§23), happiness (§24), policies (§25), wonders
                          # (§26), great people (§27), stage-6 integration + slack (§28), city-states §29,
                          # diplomacy §30, naval §31, later eras + Ark mechanics + clock budget §32,
                          # victory order + culture ledger + race reachability §33,
                           # transports §34 (embark/land/assault/drown laws, capacity, hash fold)
                           # capital capture ≠ extinction §35 (original-capital fall KNEELS a two-city
                           # realm: pending fate + casus, puppet/liberate/annex verdicts, default yoke,
                           # palace relocates, forced peace, per-population tribute, puppet no-war +
                           # no-colony laws, unbind on overlord death, annexed provinces defect on
                           # unrest; single-city realm extinguishes; pill counts ORIGINAL capitals;
                           # three falls trip DOMINATION; determinism + hash folds for vassal/orig marks)
                           # spaceship plates §36 (four named plates split the 70 ledger, one at a time per
                           # yard in ANY order, exact cost with no spill, named weld events, launch only
                           # when all four are DELIVERED, duplicate mobilise drops, rival tracks stay
                           # separate, replay determinism)
                           # tourism crown §37 + kneel copy/ghost-star pins §38 (previous polish passes)
                           # naval supply §39 (ports of realm: own/vassal/overlord/allied-CS coastal cities;
                           # horizon sharp at CFG.navalSupply sea steps; wear bites only far hulls,
                           # no heal afloat, attrition alone sinks a hull and drowns its hold;
                           # land units exempt; replay determinism; renderer/HUD source pins)
                           # ARK YARDS §40 (plates are city industry #2077: no plate before Spaceflight,
                           # capital takes the first, one plate per yard but parallel cities weld, engineer
                           # speeds a plate, full yard denies, AI + witness mobilise, seed-9 replay, source
                           # pins against the old empire-wide beaker pour)
                           # the era curve §42 (#2122 BNW): multiplier identity (×1 same/behind, ×2
                           # per era ahead to ×32), exact kills at the doubled mark (120×2 beats 239,
                           # not 240), the threshold stays RAW, same-era ties uncoroned, crowning over
                           # a raw deficit with age-named copy, rivals ride the same curve, the AND
                           # across courts, dead ghost-books skipped, income law untouched, seed-7
                           # determinism, source pins: sim and panel read one exported walk)
                           # CITY BUILDINGS §44 (#2671): five named per-city projects on the yard —
                           # table sanity, tech gates refuse by name, one-of-each per city but twice
                           # per realm, pump completes at cost with surplus banking, cityYield/cityDefense
                           # read what stands (Walls flat, before the Great Wall's multiplier), capture
                           # keeps the lot, AI raises its own lots within 60 turns, seed determinism,
                           # paint pins incl. the fixed WELD deny-check and the pad-hide while BUILD is open)
                           # VETERAN LADDER §48 (#13312): the kill banks +2 and the tier crossing speaks
                           # (VET I, +1 str on u.str itself), the attack-alone bank, the three-level cap
                           # holds past 99 XP, bands and the unarmed bank nothing, seed determinism, a
                           # promotion folds nothing new into the replay hash, source pins: the deferred
                           # toast yields to a spoken kill and the beach assault banks the same XP
                           # BARBARIAN CAPTURE §50 (#13369): the chain law (a band's killing blow on a
                           # realm civilian chains, never kills), the second-blow mercy, the march home
                           # (prisoner leads, band follows the footprints), the camp deposit and the
                           # spent leash, the no-camp roam, the ransom ledger and the raid release, the
                           # realm-sword still slays, the planner's hands-off, and the hash fold
npm run civplay           # Chrome, real keys: I opens VICTORY (three tracks + rivals), K/L answer with
                          # Musket and Galleon on a seed-4 COASTAL capital (real keel, no escape clause),
                          # J/E refuse the transport paths by name, the four plates mobilise at the yards
                          # and weld on live turns (panel tracks + delivery toast + weld copy), win screen
                          # names the victory type, zero errors; the city lot §9 (#2671): A opens BUILD,
                          # a locked row refuses by tech name, a real click orders the Granary at the yard
                          # and live turns raise it (queue empties, the row reads STANDING), the empty lot
                          # at founding, no NULL on a denied WELD (the fixed pickPlate path), zero errors;
                          # then a ?lite=1 page: same world painted,
                          # dpr capped to 1, no errors
npm run civclock          # late-board frame budget, full vs ?lite=1 at CPU throttle 1/4/8:
                          # fps, loop ratio (the gate: >=0.9x at full speed), p50/p95 frame ms
npm run lint:civ          # eslint gate for the game + its scripts
```

`civplay` needs `npm run dev`; against headless IPv4 use
`CIV_URL=http://127.0.0.1:<port>/retrogames/civilization-v npm run civplay`
(Vite may bind IPv6-only — then use `http://localhost:<port>/...`).

**Mutant proofs.**
1. In `sim.js` `victoryFor`, neuter the culture strict-lead (`< mine` → `true`)
   → §33's living-rival loss goes red; restore.
2. In `sim.js` `canEmbark`, drop the capacity check (`s.cargo.length <
   UNIT[s.kind].cargo` → `true`) → §34's "a third marine nowhere" goes red;
   restore.
3. In `civplay.mjs`, swap the Stage-8 seed back to inland (`start(4)` →
   `start(1)`) → the coastal-seat and real-keel checks go red (the old vacuous
   escape clause could not); restore.
 4. In `sim.js` `captureCity`, neuter the kneel rule (`const origFall
    = fellCapital && !!city.orig && …` → `false`) → §35's submission, palace,
    forced-peace, tribute, puppet-war and puppet-colony checks go red (seven
    of them — without the kneel the world is back to annex-or-die); restore.
 4b. In `sim.js` the tribute block (`const gold = Math.min(C.gold, pop * CFG.vassalTribute)`)
    → `const gold = 0` → only the §35 tribute pair reddens (the yoke keeps its
    other laws); restore. 4c. In `sim.js` `rebellionSweep`, skip the roll
    (`if (!ct.alive || !ct.unrest) continue` → `continue`) → §35's defect pair
    reddens; restore.
 5. In `sim.js` `pumpCityQueue`, drop the plate delivery (`gs.arkParts[city.civ]
     |= 1 << pi` → `|= 0`) → nineteen checks go red (§32's launch, §36's ledger
     folds, §40's deliveries and mobilisations — a finished yard that never marks
     its plate builds nothing anyone can see); restore.
 6. In `sim.js` `animateUnits`, add a 30 ms busy-wait to the tick path →
    `civclock` reddens (`loop 0.55x … BELOW 0.9x`, exit 1) — a sim that eats
    the frame budget loses real time even under the raised cap; restore.
 7. Carried: the truce-line mutant reds §30; wonder race-check reds §26×4; the
   recruit gold-gate reds §27×2; border-clamp reds §23; branch-order reds §25;
   Stage-3 queue-gate reds §17; Stage-4 connectivity reds §21/§22.
 8. In `sim.js` `endPlayerTurn`, neuter the wear (`u.hp -= CFG.navalAttrition`
    → `u.hp -= 0`) → seven §39 checks go red (the exact bite, the double price,
    the attrition sink, the named loss and the drowned convoy); restore.
  9. In `sim.js` `eraCurve`, neuter the curve (`2 **` → `1 **`) → six §42
     checks go red (the three growing identities, both exact kills, and the
     crown over a raw deficit); restore. Then drop the one-sided clamp
     (`Math.max(0, …)` → bare difference) → the three behind/unmarked identity
     checks go red (×0.5, ×0.125, ×0.5 — inflating a cradle age is a lie in
     that direction); restore.
  10. In `sim.js` `vetLevel`, drop the cap (`Math.min(VET_MAX_LEVEL, …)` →
     bare `Math.floor(…)`) → five §48(c) checks go red (the level, the +3
     strength, the reaching toast, the strength held past the cap, the silent
     cap); restore.

## Honest gaps (what the full original has that this arcade run does not)

- **CLOSED by #1777 + #11765:** *Vassals are annexed, not puppets — and the
  knee is a choice, not a script* — the realm whose ORIGINAL capital falls
  kneels with a casus-belli flourish, and the victor's sword speaks its fate:
  PUPPET (per-population tribute — one gold per population point, never the
  whole purse), LIBERATE (walks free with the victor's gift and a friendship),
  or ANNEX (cities, banners and treasury pass at once — but annexed provinces
  carry unrest and can defect to a rival crown). The player's knee opens a
  three-way choice card; AI overlords weigh strength and whim; an unanswered
  choice defaults to the yoke (all gated in §35, mutant-pinned). Still owed
  honestly: the original's diplomacy-screen depth (no open-borders deal, no
  denunciation ladder, no resolution vote at the kneeling), annexed-city
  resistance is a flat unrest roll rather than the original's occupation
  pressure, and liberated realms do not join the victor's wars as allies.
- **Sea combat flavor beyond hulls** — transports cross any coast-to-coast sea
  in path range; no naval tactics stack (no ranged port bombardment from the
  water, no promotions, no line-of-battle). Supply lines CLOSED by #2065: hulls
  beyond 6 sea steps of a friendly port wear, starve of heals, and sink with
  their hold (§39, mutant-pinned); the tactics stack stays owed.
- **CLOSED by #2077:** *The Ark parts were one program, not city industry* — the
  four named plates (Cockpit, Booster, Stasis, Launch) are now per-city production
  projects: mobilise a plate at any city (`I` panel, YARD picker or `Q` at the
  capital), one at a time per yard, any order, cities welding in parallel on their
  own shields; an engineer's 25% speeds a plate; delivery marks the realm's ledger
  (§36 + §40, mutant-pinned). Still owed honestly: Civ V's Apollo-style staged
  unlock (the five components arrive across three techs, one part kind per era)
  is kept as all-four-open-on-Spaceflight, and plate costs are flat arcade
  numbers split from the old 70-beaker program, not the original's speed-scaled
  500/2000-shield components.
- **CLOSED by #2122:** *Tourism is simplified, not BNW* — the era curve is
  live: the culture crown reads `tourism × 2^eraGap` against each living rival
  (×2 per era of lead), the CFG.tourismWin threshold stays raw, same-era
  strictness is untouched, and the VICTORY panel shows `×N` per court through
  the same exported walk (§42, mutant-pinned). Still owed honestly from that
  bullet: no World Congress, no Ideology gifting of tourism, no great-work
  slotting.
- Wonders stay six, great people three, policies six, city-states two, happiness
  one empire-wide face; no world congress, no religion, no trade routes, no
  great-engineer wonders of the modern age. ~~no buildings/city screen~~
  **CLOSED by #2673 (first slice)**: five named buildings — Granary, Library,
  Walls, Workshop, Market — rise on city yards: per-city once, tech-gated,
  effects read by `cityYield`/`cityDefense`, the AI raises its lots, the A
  panel is proven live (civcheck §44, civplay §9). Still owed honestly from
  this bullet: a true per-city screen (rush/buy/purchase live at the city in
  the original — the BUILD panel is yard-scoped, not a city screen) and the
  wider building tree (Monument … Aqueduct …).
- **CLOSED by #11648** (scout round 1 build): *cities wore no names on the
  map* — Civ V labels every city in place (name over the seat, banner per
  realm), and here a city was an anonymous cluster of buildings: a second
  seat, a captured seat or a rival capital read as the same blob, and the map
  lost its identity the moment the second city fell. Every explored, living
  city now wears its name in its realm's colour on a floating label rebuilt
  with the city sig (fog still hides what you have not seen), read back by
  `__civTest.cityLabels` and pinned in civplay.
- **CLOSED by #11679:** *Tile yields were invisible on the map* — Civ V's map
  language is its yield icons (food/shield/gold on worked tiles and on hover);
  here owned and worked tiles carried no icons at all, so the economy read only
  as HUD totals. Now every worked non-city tile of the player's realm wears a
  dark pill badge with code-drawn glyphs — wheat sheaf (food), cog (production),
  coin (gold) — in the nameplate's plate language, rescaled by the #11648 plate
  law, rebuilt on the worked-set sig, fog-gated, read back by
  `__civTest.yieldGlyphs`/`.workedYields` (civcheck §45 pins the pure
  `workedYieldMap` incl. the AGRICULTURE law; civplay §10 pins drawn-vs-sim and
  the hover round-trip on real pointer events). Hovering any explored tile
  tints it and reports terrain · river/forest · FOOD · SHIELD · GOLD ·
  worked/your-borders in a cursor readout; the WORK panel reports the same
  numbers for its tile. Still owed honestly: the original's city-screen yield
  rows (no city screen exists — see the buildings bullet) and the per-turn
  yield ticker animation.
- **CLOSED by #11707:** *No zone of control* — Civ V's frontier rule is live:
  every living, unloaded unit at war projects control onto the six tiles
  adjacent to it (cities project nothing, peace projects nothing, and the pin
  is domain-matched — a land frontier holds land, a fleet's pin is at sea, a
  beach army does not hold a ship). A path may END on an enemy-adjacent tile
  but never cross one; entering one ends the walk where it lands
  (`zocStop` — "MOVEMENT ENDS AT ENEMY LINES"), the unit's moves stay
  spendable on the fight ("stops the unit or must be fought"), and a halted
  unit takes no new order until the turn refresh. The reach tint reads the
  same law (`reachTiles` in sim.js, one BFS): the ring includes the frontier
  tile and never expands through it; the AI and barbarian step loops halt the
  same way while still getting their attack, and wanderers/settlers route
  around the frontier while a free door exists (civcheck §46 pins the law,
  the corridor, the walk, the order refusal, the flag lifecycle,
  combat-after-a-ZOC-step, the ring's exactness, and a war soak that must
  fire the law at least once; red-proven by breaking the pin line). Fixed on
  the way: the view's local neighbour copy carried FLIPPED row parity — 1872
  of its 5742 pairs were not hex-dist-1 — so the reach ring tinted wrong
  hexes and the galleon's LAND AT BEACH search looked at the wrong ring;
  both now read sim's `neighbors`, and the flipped copy is deleted. Still
  owed honestly: no dedicated ZOC overlay (the original shades
  enemy-controlled tiles; here the law shows as the ring stopping short plus
  the halt toast), and the AI is bound by the law but does not yet exploit it
  tactically (no cut-off-retreat play).
- **CLOSED by #11705:** *Panels stack, and Escape misses BUILD* — opening a
  second panel used to leave the first open, and DOM order (not open order)
  decided who drew in front, so BUILD covered POLICY entirely; the Escape
  handler closed every panel except BUILD, trapping the player under a
  map-covering panel; and at the 760×620 shape the chrome band's `I · VICTORY`
  button hit-tested over the BUILD panel's Granary row (civplay §9's known
  failure). Fixed: the eight play panels ride at `z-[60]` (the #8682 help-modal
  idiom — above the z-50 chrome stack, below the z-70 toasts), `closeOtherPanels`
  makes them exclusive (opening one silently closes the rest, so no stack and no
  order ambiguity), and Escape now sweeps BUILD too. civplay §9's Granary clicks
  stay guarded as defense, but a failed click there is now a real regression.
- **CLOSED by #11738:** *The phone pad's A face reads FIRE* — the registry pad
  now declares `aLabel: 'END TURN'`: the A face dispatches Space and END TURN
  is the only A verb in the box (the pause card reads "END TURN · Space");
  'END TURN' resolves to the TURN glyph through padGlyphs' SYNONYMS (#11428),
  and vpadcheck's #906 pinned registry read holds the label — the #9893 /
  #10371 family, corrected at the source.
- **CLOSED by #11740:** *Non-fatal strikes on your own units were silent* — a
  graze against a player unit is now felt, not just flashed: the sim emits a
  `graze` event for every player-side unit that lived to bleed (the blow taken,
  or the return fire of its own strike — `retal`), and the UI answers it with an
  impact sound at the blow and words that defer to the end of the turn batch —
  the ambient news that follows a barb strike in the same batch (AI city growth,
  tech) would otherwise erase the bleed from the last-wins toast band — naming
  the unit and the exact HP lost (`OUR WARRIOR TAKES −23 HP` / `WARRIOR TAKES
  −9 HP FROM RETURN FIRE`), where before a graze was an impact flash only and
  the bleed lived in the HP readout. A spoken kill owns the frame instead (the
  death is the louder news), and the sim never pairs a graze with the kill of
  its own exchange (civcheck §47 pins the event, the exact-HP identity, the
  kill-suppression and the sound+words+deferral source).
- **CLOSED by #13232** (scout round 2 build): *Barbarian bands could take a
  city with no war ever declared* — `atWar(BARB, *)` is always true (the bands
  are the world's permanent enemy, as in the original) and the siege branch
  only knew capture, so a band that wandered near Roma at turn 5–10 could raze
  the capital and end the run unprovoked (scout drive 1: playerCities 0,
  wars 0). The original's rule is absolute: **barbarians can never capture a
  city in Civ V — they plunder it.** The walls hold at 1 hp, the realm's
  treasury pays (`barbPlunder` 20 + 5 × city size, capped at what the purse
  holds), the city's guns still answer (a melee band eats retaliation scaled
  by the city's defence), and the band usually dies right there. The siege
  branch now gates on `BARB`: bands plunder, the walls hold, the treasury
  bleeds, and the UI speaks it (`BARBARIANS PLUNDER ROMA — 30 GOLD STOLEN ·
  THE WALLS HOLD` — impact, shake, noise, and a downward sweep when it is your
  city). A plundered city also had no way back (only city-states repaired
  their walls), so major-city garrisons now repair +4 hp a turn — the same
  rate the city-state militia uses — and one surviving siege or band raid
  scars a city for a few turns, not forever. civcheck §14 pins the whole rule:
  a band's siege never changes ownership, the walls hold at ≥1, the plunder
  event carries the stolen gold, the treasury is debited, the run continues,
  and the garrison repairs.
- **CLOSED by #13312 (2027-01-02):** *Unit promotions — the veteran ladder is
  missing* — a warrior who had survived a hundred battles was statistically
  identical to one fresh from the barracks (zero promotion code in sim.js;
  `u.str` was set at spawn and never changed). The ladder now exists, in its
  cheapest faithful slice: **every attack earns combat experience** — +1 XP per
  attack, +1 more when the attack is the kill (the beach assault banks the
  same); three XP buys a **veteran level** (the original's first promotion
  tier), each level **+1 strength carried on `u.str` itself** (the
  BRONZE_WORKING pattern — every combat reader, the AI's own evaluation and
  the unit panel see the veteran with no duplicated math), capped at **three
  levels** (a field marshal, not a god). Barbarian bands never promote (the
  original's bands have no promotion cards), the unarmed cannot fight, and the
  dead bank nothing. The promotion is **spoken**: a `promote` event rides the
  toast band for the player's own units — `OUR WARRIOR IS A VETERAN I — +1
  STR` with a rising chime — deferring to a kill that speaks (#11740 law),
  while AI promotions stay silent (the original shows the player's own cards,
  never the rivals'). The unit panel carries the VET readout and DebugKit
  grows a TRAIN VET button. `civcheck` §48 pins the whole ladder (the kill
  bank, the tier crossing, the cap past 99 XP, the band + unarmed exclusion,
  seed determinism, and hash stability — a promotion folds nothing new into
  the replay hash, `u.str` never was) and is proven red-able by the cap
  mutant (proof 10). Still owed honestly: the full card ladder — choice
  cards, class branches — siege and pillage XP, and the sea-combat bullet's
  hull promotions; the ladder is earned on the offensive, as in the original.
- **CLOSED by #13343:** *A combat-odds forecast before attacking* — the
  original opens a forecast when you point a unit at an enemy: win odds,
  expected damage to both sides, before you commit. Combat here is fully
  deterministic (effective strength `str × (0.5 + 0.5·hp/maxHp)`, damage a
  scaled ratio of it, no dice), so the arcade run does better than the
  original's estimate: `forecastAttack` replays the exact `doAttack` strike
  law over a copied HP ledger and returns the exchange that WILL happen —
  target walls to walls, your HP to your HP, who falls. The hover tip answers
  with a ⚔ line whenever the selected unit can strike the hovered tile; the
  first tap on a target arms it (toast + a persistent banner — the toast
  expires, the decision does not) and a second tap on the same tile commits.
  Any other tap, or the turn, cancels the arm. Bands never forecast (#13232 —
  their city law is plunder, not capture). `civcheck` §49 is the golden pin:
  forecast each scenario — the kill, the four-strike grind, the walk-back to
  retaliation, the arrow's silent range, the siege, the raid — then fire it
  for real; forecast and strike must agree, and the replay hash must stand.
  Still owed honestly: nothing — the forecast IS the sim, formula for
  formula.
- **CLOSED by #13369 (2027-01-02):** *Barbarians kill civilian units instead of
  capturing them* — in the original, a barb band that corners a settler or
  worker *captures* it and escorts it back to a camp: you ransom it or raid the
  camp to free the captive, and the captive is a live negotiation. Here
  `findTarget` let bands hunt civilians but the unit-vs-unit branch of combat
  only killed. Now a band that would slay a realm civilian chains it instead:
  the unit survives at 1 hp (`captive`), the band holds the leash, and the
  band's turns become a march — the prisoner leads (two slow tiles a turn, no
  move budget of its own), the band follows its footprints — to the nearest
  camp, where the chain is lodged (`heldAt`) and the leash spent
  (`captiveHeld`). From the camp gate the ransom is payable (40 gold,
  `canRansom` + the prisoner tap), or the camp can be razed — every chain
  inside breaks free (+12 gold each) — and slaying the escorting band frees the
  prisoner on the march (`captiveFreed`). Prisoners are baggage, not prey: band
  targeting skips them, city militia spares them, and a second blow on a
  chained civilian changes nothing. `civcheck` §50 pins the whole law — the
  chain, the second-blow mercy, the march, the deposit, the no-camp roam, the
  ransom ledger, the raid release, the realm-sword's independence, and the
  hash fold. Still owed honestly: AI realms' civilians are not yet captured —
  the chain is player-only for now, the half of the loop the player can feel;
  a rival's chained settler would be a second negotiation harness.

These are the arcade's cuts, decided from Stage 1: eight stages, forty turns,
one phone-sized board — the shape of the whole campaign.

## Camera UX (#535)
Left-drag (or one-finger) pans the map in the ground plane (pan rate scales with
zoom, target clamped to world bounds); right-drag and two-finger drag orbit,
two-finger pinch zooms, wheel zooms. Arrow keys pan continuously while held
(`held` set + per-frame pan — Playwright holds do not auto-repeat keydowns, so
edge-style held-key panning is also what the harness can drive); screen edges
pan. `Home` or the ◎ CENTER button jumps back to the selected unit, else the
capital, else the first living unit. `probe().unitScreen` reports the selected
unit's projected screen pixels so civplay can gate framing at both shapes. A
next-step hint line walks PRESS E → PICK A BUILD → SPACE ENDS THE TURN and steps
aside once each is done; a short HOW YOU WIN card opens on first play and closes
when the capital stands.
