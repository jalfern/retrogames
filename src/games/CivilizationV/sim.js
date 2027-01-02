// CIVILIZATION V — Stage 7 "The World". Pure deterministic sim.
// No three, no DOM, no Math.random: this module is the single source of truth
// the Node harness (scripts/civcheck.mjs) and the in-browser autopilot import
// unchanged. Turn-based: the player orders units, presses END TURN, then each
// AI civ acts, barbarians roam from their camps, cities yield + grow +
// bombard, borders expand, the turn advances.
//
// The ruleset (Stage 2 scope, faithful to the 2010 original):
//   - hex map (odd-r pointy-top), varied terrain, one unit per land tile —
//     enforced in battle: a melee killer marches in, never two survivors/tile.
//   - fog of war: unseen=black, explored-but-unseen=dimmed memory.
//   - settlers found cities (>= 3 hex from any city, on passable land).
//   - cities work `size` tiles (centre always), produce food/production/gold/
//     science/culture, GROW on stored food surplus, and bombard one adjacent
//     enemy each turn. Walls at 0 => captured (a barb band PLUNDERS instead —
//     bands never take a city, #13232); when a major's ORIGINAL capital
//     falls to another major the realm KNEELS (#1777): it keeps its surviving
//     cities and garrisons as a puppet, the palace relocates, peace is forced
//     and its gold flows uphill as tribute (capital capture ≠ extinction, and
//     a single-city realm is the only one that dies with its seat).
//   - combat: 100 HP units, deterministic effective-strength exchanges.
//     Modifiers: hills +25%, fortified +25%, city-tile support +50%,
//     attacking across a river -10%. Ranged (range 2) takes no retaliation.
//   - barbarian camps spawn roamers always at war; burning a camp stops it.
//   - cities bank production into queued units (WARRIOR/ARCHER/SETTLER).
//   - wounded units heal at rest (faster on home soil, faster still fortified).
//   - victories: founding milestone (capital size 4) or DOMINATION (every
//     rival ORIGINAL capital fallen — kneelers pay, corpses count; #1777).
//     Loss: capital falls or the turn limit passes.
//     (Wonders and the other three victories are later stages.)
//   - Stage 3 adds the tech tree: city science is spent on a researchable tree
//     (12 techs across Ancient/Classical/Medieval, real Civ V prerequisites).
//     Techs gate units (ARCHER needs Archery, CATAPULT needs Engineering) and
//     apply era effects (Bronze +str, Horseback +move, Pottery/Agriculture
//     growth, Masonry walls, Currency/Writing/Philosophy yields). The AI
//     researches its own deterministic paths; barbarians stay timeless.
//   - Stage 4 adds the land itself: WORKER civilians build improvements on your
//     tiles (Farm needs Pottery, Mine needs Masonry, Road needs The Wheel) and
//     each job takes real turns; barbarians pillage whatever they walk over.
//     Luxury resources (Wine/Gems/Silver/Dyes/Incense/Spices) sit on fitting
//     terrain and pay +1 gold +1 culture per connected unique type; strategic
//     resources (Horses, Iron) reveal themselves only with their era's tech and
//     gate two original units — the Chariot Archer (Wheel+Horses) and the
//     Legion (Bronze+Iron). A resource counts when it is inside your borders
//     and road-connected to (or adjacent to) one of your cities; roads also
//     halve movement cost on your network.
//   - Stage 5 adds the realm's two ledgers: cities bank culture and borders
//     creep outward ring by ring (40/120), and happiness (palace +2, luxury +1,
//     city −1, war −2) swings growth, gold and city defence; culture points buy
//     social policies from three real branches, adopted in branch order.
//   - Stage 6 adds the marvels: six real wonders (Pyramids, Stonehenge, Hanging
//     Gardens, Great Library, Colossus, Great Wall) are queued in a city like a
//     unit and paid in shields — the first civ to finish one takes it forever
//     and rivals' in-progress copies are torn out of their queues. Cities also
//     bank great-person points (engineer/scientist/merchant; palace +1 engineer,
//     each connected luxury +1 merchant). At threshold a great person can be
//     bought with gold and spent: the engineer finishes a city's current build,
//     the scientist finishes the current research, the merchant trades +200g.
//   - Stage 7 adds the world beyond your border: two neutral CITY-STATES (Tyre,
//     Venice) wait on the coast — discover them with a unit, gift gold for
//     influence, and at 60 influence an ALLIANCE pays a pension every turn.
//     DIPLOMACY between majors is a real ledger: declare war, make peace (peace
//     erases war-weariness from the happiness ledger), and after three honest
//     turns of peace a TRADE AGREEMENT signs, paying both crowns every turn.
//     NAVAL units: the Trireme (Bronze Working) is built only by cities that
//     touch the sea, sails Coast/Ocean only, and raids coastal cities and
//     ships; adjacent land units can board it. City-states can be taken by
//     siege — the sack pays tribute, allies lose the pension.
//   - Stage 8 closes the circle with LATER ERAS and REAL VICTORIES. Nine techs
//     carry the lab from the RENAISSANCE (Education, Banking, Gunpowder) through
//     the INDUSTRIAL age (Steam Power, Astronomy, Railroad) into the MODERN
//     (Industrialization, Electricity, Spaceflight), each with real era effects.
//     Three victories end the game: DOMINATION (every rival capital), SCIENCE
//     (Spaceflight opens THE ARK yards — cities weld its four named plates with
//      production shields, one at a time per city, any order, parallel yards:
//      Cockpit, Booster, Stasis and Launch; the completed hull lifts off)
//     and CULTURE (the TOURISM lead — visitors bank wonders, luxuries and half
//     of every turn's culture; past the threshold and strictly ahead of every
//     living rival. Lifetime culture remains the record, not the crown).
//     The arcade milestone (capital size N) remains as the
//     golden-age win. The Musket (Gunpowder) and the Galleon (Astronomy — the
//     age of sail storms ports, unlike the Trireme) answer the new era. A rival
//     completing any of the three first loses the world the other way.

export const CFG = {
    W: 40, H: 25,
    turnLimit: 40,
    capitalSizeToWin: 4,
    minCitySpacing: 3,          // centre-to-centre hex distance
    movesWarrior: 2,
    movesSettler: 2,
    growBase: 8, growStep: 3,   // stored food needed for the next citizen
    sightWarrior: 2, sightSettler: 2, sightCity: 2,
    cityRingWork: 1,            // Stage 1 works centre + adjacent ring only
    cityBaseDef: 10,            // city defence strength 10 + 3*size
    cityHp: 100,
    cityStrike: 16,             // city bombardment damage vs adjacent units
    barbPlunder: 20,            // #13232: gold a barb band steals when it plunders a city (+5 per size)
    barbCap: 7, barbSpawn: 6, barbSeek: 6,   // global live-barbarian cap, spawn cadence, roam radius
    campCount: 3, campHp: 60,
    ransomGold: 40,            // #13369: gold to ransom a prisoner held at a camp's gate
    healHome: 12, healField: 5, healFortify: 8,
    warDeclareTurn: 12,         // rival AI may declare war from here
    warChance: 0.34,            // deterministic pseudo-odds per AI civ per turn
    luxGold: 1, luxCult: 1,     // per unique connected luxury type, empire-wide
    ironProd: 1, horseFood: 1,  // per city sitting on connected iron / horses
    border2: 40, border3: 120,  // city culture needed to claim ring 2 / ring 3
    palaceHappy: 2, cityUnhappy: 1, warWeariness: 2,   // the happiness ledger
    happyGrowth: 0.25, happyGold: 0.1, angryDef: 0.75, // happy bonuses / angry penalty
    gpThreshold: 8, gpStep: 5,           // points needed for a great person, rising per acquisition
    gpCost: 30, gpCostStep: 25,        // gold to recruit, rising per acquisition
    merchantGold: 200,                  // a Great Merchant's trade mission
    gpPalace: 1, gpLux: 1,            // extra engineer points at the palace, merchant points per luxury
    stoneCult: 2, librarySci: 2, gardenFood: 1, colossusGold: 1, wallDefMult: 1.5,   // wonder effects
    csGift: 25, csInfl: 30, csAlly: 60, csTribute: 40,    // city-state courts: gift cost, influence per gift, alliance threshold, sack tribute
    vassalTribute: 1,               // #11765: tribute gold per population point of a kneeling realm, per turn
    liberateGold: 30,               // #11765: the victor's gift that opens a liberated realm's roads
    annexRebelChance: 0.09,         // #11765: per-turn odds an annexed, unresting province defects to a rival
    tradeGold: 3, peaceCool: 3,                             // gold per signed trade pact per turn; turns peace must hold before trade
    arkShields: 70, cultureWin: 350,       // Stage 8 victories: shields welded into the Ark (#2077 — the hull is city industry, = the sum of ARK_PARTS); lifetime culture the world still records (since polish pass #375-4 it no longer crowns)
    tourismWin: 120, wonderTour: 3,       // polish pass #375-4: the CULTURE crown is the TOURISM lead — visitors bank what there is to see
    navalSupply: 6, navalAttrition: 10,  // #2065 supply lines: hulls trace ≤6 sea hexes to a friendly port or wear 10 HP every turn at sea
}

// ---- the Ark, welded in the cities (#375-3 the named hull; #2077 the yards) --
// Spaceflight opens the yards. Each NAMED plate is now a CITY PRODUCTION project
// — any city may weld any still-missing plate, one plate at a time per city,
// and different cities weld different plates in parallel (Civ V builds the ship
// with shields, not beakers; the arcade keeps the 70-point program shape, see
// README honesty). Delivered bits live in gs.arkParts[civ]; the ledger
// gs.ark[civ] stays the sum of delivered costs (the proven §32/§33 field and
// hash fold still ride it). The launch waits for all four plates, in any order.
export const ARK_PARTS = [
    { id: 'COCKPIT', name: 'Cockpit', cost: 15 },
    { id: 'BOOSTER', name: 'Booster', cost: 20 },
    { id: 'STASIS', name: 'Stasis', cost: 15 },
    { id: 'LAUNCH', name: 'Launch', cost: 20 },
]
export const ARK_PREFIX = 'ARK_'
export const arkKind = (kind) => String(kind || '').startsWith(ARK_PREFIX)
export const arkPartOfKind = (kind) => ARK_PARTS.findIndex((p) => ARK_PREFIX + p.id === kind)

export function arkPartsOf(gs, civ) {
    const bits = gs.arkParts ? gs.arkParts[civ] : 0
    return ARK_PARTS.map((p, i) => {
        const done = ((bits >> i) & 1) === 1
        // in progress: the shields banked at the city whose queue HEAD is this plate
        let funded = done ? p.cost : 0
        if (!done) for (const c of gs.cities) {
            if (c.alive && c.civ === civ && (c.queue || [])[0] === ARK_PREFIX + p.id) funded = Math.max(funded, Math.min(p.cost, Math.floor(c.buildP || 0)))
        }
        return { id: p.id, name: p.name, cost: p.cost, funded, done }
    })
}

export function arkPartsDone(gs, civ) {
    const bits = gs.arkParts ? gs.arkParts[civ] : 0
    return ARK_PARTS.reduce((a, _p, i) => a + (((bits >> i) & 1) === 1 ? 1 : 0), 0)
}

export const UNIT = {
    WARRIOR: { str: 8, moves: 2, sight: 2, range: 1, cost: 15 },
    ARCHER: { str: 11, moves: 2, sight: 2, range: 2, cost: 22, tech: 'ARCHERY' },
    SETTLER: { str: 0, moves: 2, sight: 2, range: 0, cost: 35 },
    CATAPULT: { str: 7, moves: 2, sight: 2, range: 2, cost: 45, tech: 'ENGINEERING' },
    WORKER: { str: 0, moves: 2, sight: 2, range: 0, cost: 20 },
    // Stage 4: units of the original gated by a strategic resource you must
    // actually own and connect, not just research.
    CHARIOT: { str: 9, moves: 3, sight: 2, range: 2, cost: 32, tech: 'THE_WHEEL', res: 'HORSES' },
    LEGION: { str: 12, moves: 2, sight: 2, range: 1, cost: 38, tech: 'BRONZE_WORKING', res: 'IRON' },
    // Stage 7: the Trireme — Bronze Working; a ship of the coastal waters.
    GALLEY: { str: 10, moves: 3, sight: 3, range: 1, cost: 30, tech: 'BRONZE_WORKING', naval: true },
    // Stage 8: the age of gunpowder and sail. The Musket is the line infantry
    // of the new era; the Galleon is the first ship bold enough to storm ports.
    // Polish pass: the Galleon is also the convoy hull — the age of sail carries
    // two land units in its hold (the Trireme stays a pure raider).
    MUSKET: { str: 15, moves: 2, sight: 2, range: 1, cost: 45, tech: 'GUNPOWDER' },
    GALLEON: { str: 14, moves: 4, sight: 3, range: 1, cost: 48, tech: 'ASTRONOMY', naval: true, ports: true, cargo: 2 },
}

// ---- the tech tree (Stage 3, grown through Stage 8) ----------------------------
// Real Civ V techs with real prerequisite edges across six eras. Costs rise by
// era but stay tuned to this arcade's 40-turn clock: the science path from
// Pottery to Spaceflight plus the Ark's beakers is provably bankable by turn
// ~38 (civcheck §32), where the original would need centuries.
// `effect` is prose for the UI; the mechanic lives where it is applied
// (growth need, cityYield, doAttack, spawnUnit, applyLearn, resolveCiv, checkEnd).
export const TECH = {
    POTTERY: { name: 'Pottery', era: 0, cost: 24, prereq: [], effect: 'Granaries: -2 food per new citizen' },
    AGRICULTURE: { name: 'Agriculture', era: 0, cost: 24, prereq: [], effect: '+1 food on worked grassland' },
    ARCHERY: { name: 'Archery', era: 0, cost: 28, prereq: [], effect: 'unlocks the Archer' },
    THE_WHEEL: { name: 'The Wheel', era: 0, cost: 30, prereq: [], effect: '+1 production in every city' },
    BRONZE_WORKING: { name: 'Bronze Working', era: 0, cost: 32, prereq: [], effect: '+2 strength for warriors' },
    MASONRY: { name: 'Masonry', era: 0, cost: 34, prereq: [], effect: '+100 city walls' },
    WRITING: { name: 'Writing', era: 1, cost: 70, prereq: ['POTTERY'], effect: '+1 science in every city' },
    CURRENCY: { name: 'Currency', era: 1, cost: 75, prereq: ['BRONZE_WORKING'], effect: '+2 gold in every city' },
    HORSEBACK: { name: 'Horseback Riding', era: 1, cost: 80, prereq: ['THE_WHEEL'], effect: '+1 movement for military' },
    PHILOSOPHY: { name: 'Philosophy', era: 1, cost: 90, prereq: ['WRITING'], effect: '+1 culture in every city' },
    ENGINEERING: { name: 'Engineering', era: 1, cost: 100, prereq: ['THE_WHEEL', 'MASONRY'], effect: 'unlocks the Catapult (x2 vs cities)' },
    MATHEMATICS: { name: 'Mathematics', era: 2, cost: 150, prereq: ['PHILOSOPHY', 'ENGINEERING'], effect: '+4 city bombardment' },
    // Stage 8 — Renaissance, Industrial, Modern
    EDUCATION: { name: 'Education', era: 3, cost: 25, prereq: ['WRITING'], effect: '+2 science in every city' },
    BANKING: { name: 'Banking', era: 3, cost: 35, prereq: ['CURRENCY'], effect: '+2 gold in every city' },
    GUNPOWDER: { name: 'Gunpowder', era: 3, cost: 45, prereq: ['PHILOSOPHY'], effect: 'unlocks the Musket' },
    STEAM_POWER: { name: 'Steam Power', era: 4, cost: 40, prereq: ['EDUCATION'], effect: '+2 production in every city' },
    ASTRONOMY: { name: 'Astronomy', era: 4, cost: 35, prereq: ['EDUCATION'], effect: 'unlocks the Galleon — the age of sail storms ports' },
    RAILROAD: { name: 'Railroad', era: 4, cost: 50, prereq: ['STEAM_POWER', 'THE_WHEEL'], effect: 'roads are free to move on' },
    INDUSTRIALIZATION: { name: 'Industrialization', era: 5, cost: 45, prereq: ['STEAM_POWER'], effect: '+3 production in every city' },
    ELECTRICITY: { name: 'Electricity', era: 5, cost: 50, prereq: ['INDUSTRIALIZATION'], effect: '+2 science +1 gold in every city' },
    SPACEFLIGHT: { name: 'Spaceflight', era: 5, cost: 55, prereq: ['ELECTRICITY', 'ASTRONOMY'], effect: 'unlocks THE ARK yards — weld Cockpit, Booster, Stasis & Launch in your cities (70 shields)' },
}
export const TECH_IDS = Object.keys(TECH)
export const ERAS = ['ANCIENT', 'CLASSICAL', 'MEDIEVAL', 'RENAISSANCE', 'INDUSTRIAL', 'MODERN']

export const T = { OCEAN: 0, COAST: 1, GRASS: 2, PLAINS: 3, DESERT: 4, HILLS: 5, MOUNTAIN: 6 }
// ---- the world beyond the border (Stage 7) --------------------------------------
// Two neutral city-states sit on the coast from turn 1. Discover one with a
// unit, gift gold for influence, and at CFG.csAlly an alliance pays pensions
// every turn. They can be taken by siege (the sack pays tribute) — and allies
// lose the pension when their city falls.
export const CIVS = [
    { id: 0, name: 'ROME', hex: '#b8412f', player: true },
    { id: 1, name: 'EGYPT', hex: '#c9a227', player: false },
    { id: 2, name: 'CHINA', hex: '#2f7fb8', player: false },
    { id: 3, name: 'AZTEC', hex: '#3f9e4f', player: false },
    { id: 4, name: 'BARBARIANS', hex: '#6b6b6b', player: false, barb: true },
    { id: 5, name: 'TYRE', hex: '#c084d8', cs: true, allyGold: 2, allyDesc: '+2 gold every turn' },
    { id: 6, name: 'VENICE', hex: '#7fd4c1', cs: true, allySci: 1, allyCult: 1, allyDesc: '+1 science +1 culture every turn' },
]
export const BARB = 4
export const CS0 = 5
export const CS_IDS = [5, 6]
export const isCS = (id) => id >= CS0

// ---- improvements (Stage 4) -----------------------------------------------------
// Civ V build order: Pottery opens the Farm, Masonry the Mine, The Wheel the
// Road. Each job takes the worker real turns on the tile.
export const IMP = {
    FARM: { name: 'Farm', tech: 'POTTERY', turns: 2, terr: [T.GRASS, T.PLAINS] },
    MINE: { name: 'Mine', tech: 'MASONRY', turns: 2, terr: [T.HILLS] },
    ROAD: { name: 'Road', tech: 'THE_WHEEL', turns: 1, terr: null },
}
export const IMP_IDS = ['FARM', 'MINE', 'ROAD']

// ---- resources (Stage 4) --------------------------------------------------------
// Luxury types pay empire-wide when connected; strategic ones reveal themselves
// only once the era's tech is known and gate the units that need them.
export const RES = {
    WINE: { name: 'Wine', lux: true, terr: [T.HILLS], color: 0xa8447f },
    GEMS: { name: 'Gems', lux: true, terr: [T.HILLS], color: 0x53d6d0 },
    SILVER: { name: 'Silver', lux: true, terr: [T.HILLS], color: 0xcfd6e2 },
    DYES: { name: 'Dyes', lux: true, terr: [T.GRASS], forest: true, color: 0xd060b8 },
    INCENSE: { name: 'Incense', lux: true, terr: [T.DESERT], color: 0xe8c884 },
    SPICES: { name: 'Spices', lux: true, terr: [T.DESERT], color: 0xe08a3c },
    HORSES: { name: 'Horses', lux: false, strategic: true, tech: 'HORSEBACK', terr: [T.PLAINS], color: 0x9a6a3a },
    IRON: { name: 'Iron', lux: false, strategic: true, tech: 'BRONZE_WORKING', terr: [T.HILLS], color: 0x8f9aa8 },
}
export const RES_IDS = Object.keys(RES)

// ---- social policies (Stage 5) ---------------------------------------------------
// Three real Civ V policy branches, each trimmed to two of its real policies,
// adopted in branch order and paid for with culture points from the empire
// pool (as in the original, culture buys policies). Effects are the real
// policies' numbers, simplified: no tech gate, no policy unlock chains beyond
// branch order (full Civ V trees are the later-stage refinement).
export const POLICY = {
    FOUNDATIONS: { branch: 'TRADITION', i: 0, name: 'Foundations of the State', cost: 15, effect: '+3 culture in every city' },
    CEREMONY: { branch: 'TRADITION', i: 1, name: 'Ceremony', cost: 40, effect: '+1 happiness per connected luxury' },
    COLONIAL: { branch: 'LIBERTY', i: 0, name: 'Colonial Offices', cost: 15, effect: 'settlers cost 25 less' },
    COLLEGE: { branch: 'LIBERTY', i: 1, name: 'National College', cost: 40, effect: '+1 science in every city' },
    TRADING_POSTS: { branch: 'COMMERCE', i: 0, name: 'Trading Posts', cost: 15, effect: '+1 gold in every city' },
    TREATIES: { branch: 'COMMERCE', i: 1, name: 'Treaties', cost: 40, effect: 'war weariness halved' },
}
export const POLICY_IDS = ['FOUNDATIONS', 'CEREMONY', 'COLONIAL', 'COLLEGE', 'TRADING_POSTS', 'TREATIES']
export const BRANCHES = ['TRADITION', 'LIBERTY', 'COMMERCE']

// ---- wonders (Stage 6) ---------------------------------------------------------
// Six real Civ V wonders gated by real (in-tree) techs. A wonder is queued in a
// city like a unit and paid in accumulated production; the first civ to finish
// takes it for the whole game — everyone else's half-built copy is abandoned.
// Effects are the real wonders' mechanics, simplified to this sim's levers.
export const WONDER = {
    PYRAMIDS: { name: 'Pyramids', tech: 'THE_WHEEL', cost: 45, effect: 'workers finish improvements one turn sooner' },
    STONEHENGE: { name: 'Stonehenge', tech: 'POTTERY', cost: 18, effect: '+2 culture in every city' },
    HANGING_GARDENS: { name: 'Hanging Gardens', tech: 'AGRICULTURE', cost: 60, effect: '+1 food on every worked farm' },
    GREAT_LIBRARY: { name: 'Great Library', tech: 'WRITING', cost: 65, effect: '+2 science in every city' },
    COLOSSUS: { name: 'Colossus', tech: 'BRONZE_WORKING', cost: 55, effect: '+1 gold per connected luxury' },
    GREAT_WALL: { name: 'Great Wall', tech: 'MASONRY', cost: 50, effect: '+50% city defence' },
}
export const WONDER_IDS = Object.keys(WONDER)

// ---- city buildings (#2671) ---------------------------------------------------
// The arcade once cut the building class whole (README honest gap): cities
// built only units, wonders and Ark plates. These five are the first slice,
// riding the machinery #2077 proved — a named project on the city queue, one
// at a time, shields banked at the yard. Unlike wonders (one in the world)
// and plates (one in the realm), a building belongs to a CITY: every city may
// raise each once, and a captured city keeps what stands (as in the original).
// Queue kinds are 'BLD_<ID>' so one string space serves all projects.
export const BLD_PREFIX = 'BLD_'
export const BUILDINGS = {
    GRANARY: { name: 'Granary', tech: 'POTTERY', cost: 25, y: { f: 2 }, effect: '+2 food' },
    LIBRARY: { name: 'Library', tech: 'WRITING', cost: 30, y: { sci: 2 }, effect: '+2 science' },
    MARKET: { name: 'Market', tech: 'CURRENCY', cost: 40, y: { g: 3 }, effect: '+3 gold' },
    WORKSHOP: { name: 'Workshop', tech: 'THE_WHEEL', cost: 35, y: { p: 2 }, effect: '+2 production' },
    WALLS: { name: 'Walls', tech: 'BRONZE_WORKING', cost: 30, def: 6, effect: '+6 city defence' },
}
export const BUILDING_IDS = Object.keys(BUILDINGS)
export const bldKind = (kind) => typeof kind === 'string' && kind.startsWith(BLD_PREFIX)
export const bldOfKind = (kind) => (bldKind(kind) ? BUILDINGS[kind.slice(BLD_PREFIX.length)] || null : null)
export const bldKindOf = (id) => BLD_PREFIX + id
export const hasBuilding = (city, id) => !!(city && city.bld && city.bld[id])
// City-scoped refusal, null = allowed: the civ-level gates live in queueDeny;
// what only a city knows (what already stands here, what sits on this yard)
// lives here. The player path (step input) and the AI ask the pair.
export function bldDeny(gs, city, kind) {
    const b = bldOfKind(kind)
    if (!b) return 'unknown project'
    const id = kind.slice(BLD_PREFIX.length)
    if (!hasTech(gs, city.civ, b.tech)) return 'requires ' + TECH[b.tech].name
    if (hasBuilding(city, id)) return `${b.name} already stands in ${city.name}`
    if ((city.queue || []).includes(kind)) return `${b.name} is already in ${city.name}'s yard`
    return null
}

// ---- great people (Stage 6) ----------------------------------------------------
// Every city banks one point per type each turn; the palace seats an extra
// engineer and each connected luxury sends a merchant. When a pool crosses the
// threshold the great person can be recruited for gold (price and threshold
// climb with every acquisition, as Civ V's costs escalate) and spent once.
export const GP_TYPES = ['ENGINEER', 'SCIENTIST', 'MERCHANT']
export const GP = {
    ENGINEER: { name: 'Great Engineer', icon: '⚙', effect: 'complete a city\u0027s current build at once' },
    SCIENTIST: { name: 'Great Scientist', icon: '🔭', effect: 'complete the current research at once' },
    MERCHANT: { name: 'Great Merchant', icon: '⚖', effect: 'open a trade mission: +200 gold' },
}

// ---- terrain yields (Stage 1 approximation of the Civ V table) --------------
const BASE_YIELD = {
    [T.OCEAN]: { f: 0, p: 0, g: 0 },
    [T.COAST]: { f: 1, p: 0, g: 0 },
    [T.GRASS]: { f: 2, p: 0, g: 0 },
    [T.PLAINS]: { f: 1, p: 1, g: 0 },
    [T.DESERT]: { f: 0, p: 0, g: 0 },
    [T.HILLS]: { f: 0, p: 2, g: 0 },
    [T.MOUNTAIN]: { f: 0, p: 0, g: 0 },
}
const WALKABLE = (t) => t >= T.GRASS && t <= T.HILLS   // not ocean/coast/mountain
const SEA_OK = (t) => t === T.OCEAN || t === T.COAST   // the trireme's domain
const domainOK = (u, t) => (u && u.naval ? SEA_OK(t) : WALKABLE(t))

// ---- war relations -------------------------------------------------------------
export function atWar(gs, a, b) {
    if (a === b) return false
    if (a === BARB || b === BARB) return true
    return !!gs.wars[Math.min(a, b) + '-' + Math.max(a, b)]
}
export function declareWar(gs, a, b, by) {
    if (a === b) return
    const k = Math.min(a, b) + '-' + Math.max(a, b)
    if (!gs.wars[k]) { gs.wars[k] = true; delete gs.trade[k]; gs.peaceTurn[k] = null; gs.events.push({ type: 'war', a: Math.min(a, b), b: Math.max(a, b), by: by == null ? b : by }) }
}

// ---- diplomacy (Stage 7) --------------------------------------------------------
// One law per rule: panel, harness and AI all pass through these gates.
export function canDeclareWar(gs, a, b) {
    if (a === b) return 'cannot war yourself'
    if (a === BARB || b === BARB) return 'barbarians need no declaration'
    // #1777: puppets keep the peace their overlord won for them — a kneeling
    // realm never starts a war, at any table, against anyone.
    if (gs.civs[a] && gs.civs[a].alive && gs.civs[a].vassal != null) return 'your realm kneels — a puppet never starts a war'
    if (!gs.civs[b] || !gs.civs[b].alive) return 'they are already gone'
    if (atWar(gs, a, b)) return 'already at war'
    const pt = gs.peaceTurn[Math.min(a, b) + '-' + Math.max(a, b)]
    if (pt != null && gs.turn - pt < CFG.peaceCool) return `truce holds ${CFG.peaceCool - (gs.turn - pt)} more turn${CFG.peaceCool - (gs.turn - pt) === 1 ? '' : 's'}`
    return true
}
export function canMakePeace(gs, a, b) {
    if (a === BARB || b === BARB) return 'no truce with barbarians'
    if (!atWar(gs, a, b)) return 'not at war'
    return true
}
export function makePeace(gs, a, b) {
    const why = canMakePeace(gs, a, b)
    if (why !== true) { if (a === 0 || b === 0) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 }); return false }
    const k = Math.min(a, b) + '-' + Math.max(a, b)
    delete gs.wars[k]
    gs.peaceTurn[k] = gs.turn
    gs.events.push({ type: 'peace', a: Math.min(a, b), b: Math.max(a, b) })
    return true
}
export function canTrade(gs, a, b) {
    if (a === b || a >= CS0 || b >= CS0) return 'trade pacts are between empires'
    if (!gs.civs[a].alive || !gs.civs[b].alive) return 'they are already gone'
    if (atWar(gs, a, b)) return 'you are at war with them'
    const k = Math.min(a, b) + '-' + Math.max(a, b)
    if (gs.trade[k]) return 'a trade agreement is already signed'
    const pt = gs.peaceTurn[k]
    if (pt != null && gs.turn - pt < CFG.peaceCool) return `peace must hold ${CFG.peaceCool} turns first (${CFG.peaceCool - (gs.turn - pt)} to go)`
    return true
}
export function makeTrade(gs, a, b) {
    const why = canTrade(gs, a, b)
    if (why !== true) { if (a === 0 || b === 0) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 }); return false }
    gs.trade[Math.min(a, b) + '-' + Math.max(a, b)] = true
    gs.events.push({ type: 'trade', a: Math.min(a, b), b: Math.max(a, b) })
    return true
}

// ---- city-states (Stage 7) ------------------------------------------------------
export function cityStates(gs) { return CIVS.filter((c) => c.cs && gs.civs[c.id].alive) }
export function csInfo(gs, civ, csId) { return gs.cs[civ][csId] || null }
export function canGift(gs, civ, csId) {
    if (!isCS(csId)) return 'not a city-state'
    if (!gs.civs[csId].alive) return 'their city has fallen'
    const info = gs.cs[civ][csId]
    if (!info || !info.met) return 'you have not met their envoys'
    if (info.ally) return 'already your ally'
    if (gs.civs[civ].gold < CFG.csGift) return 'not enough gold'
    return true
}
export function giftCS(gs, civ, csId) {
    const why = canGift(gs, civ, csId)
    if (why !== true) { if (civ === 0) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 }); return false }
    gs.civs[civ].gold -= CFG.csGift
    const info = gs.cs[civ][csId]
    info.influence += CFG.csInfl
    gs.events.push({ type: 'csGift', civ, cs: csId, influence: info.influence })
    if (!info.ally && info.influence >= CFG.csAlly) {
        info.ally = true
        gs.events.push({ type: 'csAlly', civ, cs: csId })
    }
    return true
}
// A unit that reaches a city-state's home hex (or next to it) discovers it.
function sweepMeetings(gs) {
    for (const cs of CIVS) {
        if (!cs.cs || !gs.civs[cs.id].alive) continue
        const home = gs.cities.find((c) => c.alive && c.civ === cs.id)
        if (!home) continue
        for (const u of gs.units) {
            if (!u.alive || u.loaded || u.civ >= CS0) continue
            if (hexDist([u.c, u.r], [home.c, home.r]) > 1) continue
            const info = gs.cs[u.civ][cs.id] || (gs.cs[u.civ][cs.id] = { met: false, influence: 0, ally: false })
            if (!info.met) {
                info.met = true
                reveal(gs, u.civ, home.c, home.r, CFG.sightCity)
                gs.events.push({ type: 'csMeet', civ: u.civ, cs: cs.id, c: home.c, r: home.r })
            }
        }
    }
}

// ---- naval domain (Stage 7) -----------------------------------------------------
export function isWater(gs, c, r) { const tl = tileAt(gs, c, r); return !!tl && SEA_OK(tl.terr) }
export function coastalTile(gs, c, r) {
    const tl = tileAt(gs, c, r)
    if (!tl || !WALKABLE(tl.terr)) return false
    return neighbors(c, r).some(([nc, nr]) => isWater(gs, nc, nr))
}
export function coastalCityOf(gs, civ) {
    return gs.cities.find((ct) => ct.alive && ct.civ === civ && coastalTile(gs, ct.c, ct.r)) || null
}
function firstFreeSea(gs, c, r) {
    for (const [nc, nr] of neighbors(c, r)) if (isWater(gs, nc, nr) && !unitAt(gs, nc, nr)) return [nc, nr]
    return null
}

// ---- naval supply (#2065: supply lines — the sea is not a free highway) ----
// A hull is SUPPLIED while it can trace at most CFG.navalSupply sea hexes to a
// friendly port: a living city of its own realm (own civ, its overlord, its
// vassals) or of an ALLIED city-state, standing on the coast. The original's
// nearest real law: units heal only on friendly territory, and borders reach out
// over the water — deep neutral sea already starves recovery there. The arcade
// extends that law honestly: beyond the port horizon a hull also WEAR
// (CFG.navalAttrition per turn, and no heal afloat), so coast-to-coast crossings
// cost, coastal hubs and alliances are the fleet's reach, and a fleet stranded
// far from any friendly flag sinks into the deep. Pure derivation from the board
// — no new stored state; the wear lands in u.hp, already folded by stateHash.
export function portsOfRealm(gs, civId) {
    const friendly = new Set([civId])
    const C = gs.civs[civId]
    if (C && C.vassal != null && gs.civs[C.vassal].alive) friendly.add(C.vassal)
    if (C && C.liberatedBy != null && gs.civs[C.liberatedBy] && gs.civs[C.liberatedBy].alive) friendly.add(C.liberatedBy)
    for (const c of gs.civs) if (c.id !== civId && c.alive && c.vassal === civId) friendly.add(c.id)
    for (const c of gs.civs) if (c.id !== civId && c.alive && c.liberatedBy === civId) friendly.add(c.id)
    const out = []
    for (const ct of gs.cities) {
        if (!ct.alive || ct.civ == null) continue
        let ok = friendly.has(ct.civ)
        if (!ok && isCS(ct.civ) && gs.cs[civId]) ok = !!(gs.cs[civId][ct.civ] && gs.cs[civId][ct.civ].ally)
        if (!ok) continue
        if (coastalTile(gs, ct.c, ct.r)) out.push([ct.c, ct.r])
    }
    return out
}
export function suppliedSea(gs, civId) {
    // every water hex within CFG.navalSupply sea-steps of a friendly port
    const seen = new Set()
    const q = []
    for (const [pc, pr] of portsOfRealm(gs, civId)) {
        for (const [nc, nr] of neighbors(pc, pr)) {
            if (isWater(gs, nc, nr) && !seen.has(idx(nc, nr))) { seen.add(idx(nc, nr)); q.push([nc, nr, 1]) }
        }
    }
    for (let h = 0; h < q.length; h++) {
        const [c, r, d] = q[h]
        if (d >= CFG.navalSupply) continue
        for (const [nc, nr] of neighbors(c, r)) {
            if (isWater(gs, nc, nr) && !seen.has(idx(nc, nr))) { seen.add(idx(nc, nr)); q.push([nc, nr, d + 1]) }
        }
    }
    return seen
}
export function hullSupplied(gs, u) {
    if (!u || !u.naval) return true   // one law for hulls; land never thirsts
    return suppliedSea(gs, u.civ).has(idx(u.c, u.r))
}
export function tileBlocked(gs, c, r) {
    if (!inMap(c, r)) return true
    const ci = gs.tiles[idx(c, r)].camp
    return ci >= 0 && gs.camps[ci] && gs.camps[ci].alive
}

// ---- transports (polish pass: embark, land, amphibious assault) ---------------
// Faithful to the 2010 original's convoy laws, scaled to this world: the
// Galleon carries two land units. Embarking ends the soldier's move; landing
// onto an enemy beach fights the landing right there; a sunk hull takes its
// cargo to the bottom. Enemy ports still refuse the longboat — land beside
// the fort and besiege by land.
export function transportFor(gs, unit) {
    return gs.units.find((s) => s.alive && !s.loaded && s.naval && s.civ === unit.civ
        && (UNIT[s.kind].cargo || 0) > 0 && s.cargo.length < UNIT[s.kind].cargo
        && hexDist([s.c, s.r], [unit.c, unit.r]) === 1) || null
}
export function canEmbark(gs, unit) {
    if (!unit || !unit.alive || unit.loaded) return 'no unit to embark'
    if (unit.naval) return 'ships do not board ships'
    if (unit.busy != null) return 'worker already working'
    if (!transportFor(gs, unit)) return 'no friendly galleon alongside'
    return true
}
export function embark(gs, unit) {
    const why = canEmbark(gs, unit)
    if (why !== true) { if (unit && unit.civ === 0) gs.events.push({ type: 'deny', reason: why, c: unit.c, r: unit.r }); return false }
    const ship = transportFor(gs, unit)
    ship.cargo.push(unit.id)
    unit.loaded = ship.id
    unit.moves = 0; unit.acted = true; unit.path = []
    gs.events.push({ type: 'embark', civ: unit.civ, kind: unit.kind, ship: ship.id, at: [unit.c, unit.r] })
    return true
}
export function canLand(gs, ship, tc, tr) {
    if (!ship || !ship.alive || !ship.naval) return 'no ship'
    if (!(UNIT[ship.kind] && UNIT[ship.kind].cargo > 0)) return 'this hull carries nothing'
    if (!ship.cargo.length) return 'the hold is empty'
    if (!inMap(tc, tr)) return 'out of reach'
    const tl = gs.tiles[idx(tc, tr)]
    if (!WALKABLE(tl.terr)) return 'transports land on beaches, not open water'
    if (hexDist([ship.c, ship.r], [tc, tr]) !== 1) return 'the ship must lie offshore'
    if (tileBlocked(gs, tc, tr)) return 'a barbarian camp bars the beach'
    const cityI = tl.city
    if (cityI >= 0 && gs.cities[cityI].alive && gs.cities[cityI].civ !== ship.civ) return 'fort ports refuse the longboat'
    const occ = unitAt(gs, tc, tr)
    if (occ && occ.civ === ship.civ) return 'friendly troops hold the sand'
    if (occ && !atWar(gs, ship.civ, occ.civ)) return 'foreign troops bar the beach'
    if (occ) {
        const first = gs.units.find((x) => x.id === ship.cargo[0])
        if (first && first.str <= 0) return 'defenders need soldiers to storm a beach'
    }
    return true
}
export function land(gs, ship, tc, tr) {
    const why = canLand(gs, ship, tc, tr)
    if (why !== true) { if (ship && ship.civ === 0) gs.events.push({ type: 'deny', reason: why, c: tc, r: tr }); return false }
    const def = unitAt(gs, tc, tr)
    const uid = ship.cargo.shift()
    const u = gs.units.find((x) => x.id === uid && x.alive)
    if (!u) return ship.cargo.length ? land(gs, ship, tc, tr) : false
    const ociv = u.civ
    ship.moves = 0; ship.acted = true
    if (def && def.alive && atWar(gs, ociv, def.civ)) {
        // the amphibious assault: the beach fight settles in place — win and
        // the beachhead is yours, lose and the squad is lost, the ship floats
        let strikes = 0, took = false, grazedDef = 0, grazedAtk = 0
        while (strikes++ < 4) {
            const atkEff = u.str * (0.5 + 0.5 * u.hp / u.maxHp) * 0.9
            const defEff = def.str * (0.5 + 0.5 * def.hp / def.maxHp) * (1 + defenseBonus(gs, def))
            const hitDef = Math.max(4, Math.round(34 * atkEff / (atkEff + defEff)))
            def.hp -= hitDef
            if (def.hp <= 0) {
                def.hp = 0; def.alive = false; def.moves = 0; def.path = []
                gs.events.push({ type: 'kill', civ: ociv, kind: u.kind, victim: def.civ, victimKind: def.kind, at: [tc, tr], ranged: false })
                took = true
                break
            }
            if (def.civ === 0) grazedDef += hitDef   // #11740: the beach defender's bleed is felt, not just flashed
            const hitAtk = Math.max(2, Math.round(30 * defEff / (atkEff + defEff)))
            u.hp -= hitAtk
            if (u.hp <= 0) break
            if (u.civ === 0) grazedAtk += hitAtk
        }
        // #13312: the beach fight banks experience like any other attack —
        // the squad that took the sand earns it, the kill one more.
        grantXp(gs, u, took ? 2 : 1)
        gs.events.push({ type: 'strike', civ: ociv, kind: u.kind, from: [ship.c, ship.r], to: [tc, tr], ranged: false, landing: true })
        // #11740: the same graze law as doAttack — a side that lived to bleed is heard;
        // a death (the defender fell, `took`, or the squad goes down below) owns the frame.
        if (!took && u.hp > 0) {
            if (grazedDef > 0) gs.events.push({ type: 'graze', victimKind: def.kind, dmg: grazedDef, at: [tc, tr] })
            else if (grazedAtk > 0) gs.events.push({ type: 'graze', victimKind: u.kind, dmg: grazedAtk, at: [tc, tr], retal: true })
        }
        if (def.civ > 0 && def.civ !== BARB && ociv < BARB) declareWar(gs, ociv, def.civ)
        if (u.hp <= 0) {
            u.hp = 0; u.alive = false; u.path = []; u.loaded = null
            gs.events.push({ type: 'kill', civ: def.civ, kind: def.kind, victim: ociv, victimKind: u.kind, at: [tc, tr], ranged: false })
            return true
        }
        gs.events.push({ type: 'beachhead', civ: ociv, kind: u.kind, at: [tc, tr], took })
        if (!took) { ship.cargo.unshift(uid); return true }   // repelled — the squad rows back aboard
    }
    u.loaded = null
    u.c = tc; u.r = tr
    u.moves = 0; u.acted = true; u.path = []
    gs.events.push({ type: 'land', civ: ociv, kind: u.kind, at: [tc, tr] })
    if (ociv === 0) reveal(gs, 0, tc, tr, UNIT[u.kind].sight)
    return true
}
function drownCargo(gs, ship) {
    if (!ship.cargo || !ship.cargo.length) return
    for (const cid of ship.cargo) {
        const cu = gs.units.find((x) => x.id === cid)
        if (cu && cu.alive) {
            cu.alive = false; cu.hp = 0; cu.path = []; cu.loaded = null
            gs.events.push({ type: 'drown', civ: cu.civ, kind: cu.kind, at: [ship.c, ship.r] })
        }
    }
    ship.cargo = []
}

// ---- tech tree ---------------------------------------------------------------
export function hasTech(gs, civ, id) { return !!(gs.tech[civ] && gs.tech[civ].known[id]) }
export function availableTechs(gs, civ) {
    const R = gs.tech[civ]
    return TECH_IDS.filter((id) => !R.known[id] && TECH[id].prereq.every((p) => R.known[p]))
}
export function setResearch(gs, civ, id) {
    const R = gs.tech[civ]
    if (!id) return false
    if (R.known[id]) return false
    if (!TECH[id].prereq.every((p) => R.known[p])) return false
    R.research = id
    gs.events.push({ type: 'research', civ, id })
    return true
}
export function canQueue(gs, civ, kind) {
    const st = UNIT[kind]
    if (bldKind(kind)) {                                       // #2671: buildings ride the queue
        const b = bldOfKind(kind)
        if (!b) return false
        if (!hasTech(gs, civ, b.tech)) return false
        return true
    }
    if (arkKind(kind)) {
        const pi = arkPartOfKind(kind)
        if (pi < 0) return false
        if (!hasTech(gs, civ, 'SPACEFLIGHT')) return false
        if (((gs.arkParts ? gs.arkParts[civ] : 0) >> pi) & 1) return false   // that plate is already welded
        return true
    }
    if (!st) return !!WONDER[kind] && canBuildWonder(gs, civ, kind) === true
    if (st.tech && !hasTech(gs, civ, st.tech)) return false
    if (st.res && !connectedResources(gs, civ).includes(st.res)) return false
    if (st.naval && !coastalCityOf(gs, civ)) return false
    return true
}
function applyLearn(gs, civ, id) {
    if (id === 'BRONZE_WORKING') for (const u of gs.units) if (u.alive && u.civ === civ && u.kind === 'WARRIOR') u.str += 2
    if (id === 'HORSEBACK') for (const u of gs.units) if (u.alive && u.civ === civ && UNIT[u.kind].str > 0) { u.maxMoves += 1; u.moves += 1 }
    if (id === 'MASONRY') for (const ct of gs.cities) if (ct.alive && ct.civ === civ) { ct.wallMax = (ct.wallMax || CFG.cityHp) + 100 }
}
export function grantTech(gs, civ, id) {   // test/cheat path: learn instantly
    const R = gs.tech[civ]
    if (R.known[id]) return false
    R.known[id] = true
    if (R.research === id) { R.research = null; R.prog = 0 }
    gs.events.push({ type: 'tech', civ, id })
    applyLearn(gs, civ, id)
    return true
}

// ---- land: improvements, resources, connectivity (Stage 4) ----------------------
export function tileOwnedBy(gs, civ, tl) {
    return tl.owner === civ || (tl.city >= 0 && gs.cities[tl.city] && gs.cities[tl.city].alive && gs.cities[tl.city].civ === civ)
}
export function canImprove(gs, civ, unit, kind) {
    const imp = IMP[kind]
    if (!imp) return 'unknown improvement'
    if (!unit || unit.kind !== 'WORKER' || !unit.alive) return 'needs a worker'
    if (unit.busy != null) return 'worker already working'
    const tl = tileAt(gs, unit.c, unit.r)
    if (!tl || !WALKABLE(tl.terr)) return 'cannot build here'
    if (tl.city >= 0) return 'cannot improve the city centre'
    if (kind === 'ROAD') { if (tl.road) return 'already a road' }
    else {
        if (tl.imp) return 'already improved'
        if (!imp.terr.includes(tl.terr)) return `${imp.name.toLowerCase()} needs different ground`
    }
    if (imp.tech && !hasTech(gs, civ, imp.tech)) return 'requires ' + TECH[imp.tech].name
    if (!tileOwnedBy(gs, civ, tl)) return 'outside your borders'
    return true
}
export function startImprove(gs, unit, kind) {
    const why = canImprove(gs, unit.civ, unit, kind)
    if (why !== true) { if (unit.civ === 0) gs.events.push({ type: 'deny', reason: why, c: unit.c, r: unit.r }); return false }
    const tl = gs.tiles[idx(unit.c, unit.r)]
    const impTurns = Math.max(1, IMP[kind].turns - (gs.wonders && gs.wonders.PYRAMIDS === unit.civ ? 1 : 0))
    tl.build = { kind, civ: unit.civ, left: impTurns, by: unit.id }
    unit.busy = idx(unit.c, unit.r)
    unit.moves = 0; unit.acted = true
    gs.events.push({ type: 'improveStart', civ: unit.civ, c: unit.c, r: unit.r, kind })
    return true
}
function advanceBuilds(gs) {
    for (const tl of gs.tiles) {
        const b = tl.build
        if (!b) continue
        const w = gs.units.find((u) => u.id === b.by)
        if (!w || !w.alive || w.c !== tl.c || w.r !== tl.r) { tl.build = null; if (w && !w.alive) w.busy = null; continue }
        b.left--
        if (b.left <= 0) {
            if (b.kind === 'ROAD') tl.road = true
            else tl.imp = b.kind
            tl.build = null
            w.busy = null
            gs.events.push({ type: 'improved', civ: b.civ, c: tl.c, r: tl.r, kind: b.kind })
        }
    }
}
// Contiguous network of owned-or-road tiles touching this civ's cities; a
// resource inside it counts, as Civ V's land connection demands.
export function resourceNetwork(gs, civ) {
    const seen = new Set()
    const q = []
    for (const ct of gs.cities) if (ct.alive && ct.civ === civ) { const i = idx(ct.c, ct.r); seen.add(i); q.push(i) }
    while (q.length) {
        const i = q.pop()
        const c = i % CFG.W, r = (i - (i % CFG.W)) / CFG.W
        for (const [nc, nr] of neighbors(c, r)) {
            const ni = idx(nc, nr)
            if (seen.has(ni)) continue
            const tl = gs.tiles[ni]
            if (!WALKABLE(tl.terr)) continue
            if (tl.owner === civ || tl.road) { seen.add(ni); q.push(ni) }
        }
    }
    return seen
}
export function connectedResources(gs, civ, net) {
    const N = net || resourceNetwork(gs, civ)
    const out = []
    for (const i of N) {
        const tl = gs.tiles[i]
        if (tl.res < 0) continue
        const id = RES_IDS[tl.res]
        if (!out.includes(id)) out.push(id)
    }
    return out
}
export function resRevealed(gs, civ, i) {
    const tl = gs.tiles[i]
    if (tl.res < 0 || !gs.explored[civ][i]) return false
    const spec = RES[RES_IDS[tl.res]]
    return !spec.strategic || hasTech(gs, civ, spec.tech)
}
export function roadCost(gs, u, c, r) {
    const tl = tileAt(gs, c, r)
    if (!tl || !tl.road) return 1
    return hasTech(gs, u.civ, 'RAILROAD') ? 0 : 0.5   // Stage 8: the rail age travels free
}
export function queueDeny(gs, civ, kind) {
    const st = UNIT[kind]
    if (bldKind(kind)) {                                       // #2671: civ-level gates; the city-scoped pair is bldDeny
        const b = bldOfKind(kind)
        if (!b) return 'unknown project'
        if (!hasTech(gs, civ, b.tech)) return 'requires ' + TECH[b.tech].name
        return null
    }
    if (arkKind(kind)) {
        const pi = arkPartOfKind(kind)
        if (pi < 0) return null
        if (!hasTech(gs, civ, 'SPACEFLIGHT')) return 'requires Spaceflight'
        if (((gs.arkParts ? gs.arkParts[civ] : 0) >> pi) & 1) return `${ARK_PARTS[pi].name} is already welded`
        if (gs.cities.some((c) => c.alive && c.civ === civ && (c.queue || []).includes(kind))) return `${ARK_PARTS[pi].name} is already in the yards`
        return null
    }
    if (!st) {
        if (WONDER[kind]) { const w = canBuildWonder(gs, civ, kind); return w === true ? null : w }
        return null
    }
    if (st.tech && !hasTech(gs, civ, st.tech)) return 'requires ' + TECH[st.tech].name
    if (st.res && !connectedResources(gs, civ).includes(st.res)) return 'requires ' + RES[st.res].name
    if (st.naval && !coastalCityOf(gs, civ)) return 'needs a coastal city'
    return null
}

// ---- happiness + policies (Stage 5) -----------------------------------------------
export function hasPolicy(gs, civ, id) { return !!(gs.policies[civ] && gs.policies[civ][id]) }
export function happinessOf(gs, civ) {
    if (civ == null || civ >= BARB) return { net: 0, happy: false, unhappy: false, lux: 0, cities: 0, wars: 0, weary: 0 }
    let lux = 0
    for (const id of connectedResources(gs, civ)) if (RES[id].lux) lux++
    const cities = gs.cities.filter((c) => c.alive && c.civ === civ).length
    const palace = gs.cities.some((c) => c.alive && c.civ === civ && c.capital) ? CFG.palaceHappy : 0
    let wars = 0
    for (const x of [0, 1, 2, 3]) if (x !== civ && gs.civs[x].alive && atWar(gs, civ, x)) wars++
    const weary = hasPolicy(gs, civ, 'TREATIES') ? Math.ceil(wars * CFG.warWeariness / 2) : wars * CFG.warWeariness
    const net = palace + lux + (hasPolicy(gs, civ, 'CEREMONY') ? lux : 0) - CFG.cityUnhappy * cities - weary
    return { net, happy: net >= 1, unhappy: net < 0, lux, cities, wars, weary }
}
export function unitCost(gs, civ, kind) {
    const c = UNIT[kind] ? UNIT[kind].cost : 0
    return kind === 'SETTLER' && hasPolicy(gs, civ, 'COLONIAL') ? Math.max(10, c - 25) : c
}
export function canAdopt(gs, civ, id) {
    const p = POLICY[id]
    if (!p) return 'unknown policy'
    const P = gs.policies[civ]
    if (P[id]) return 'already adopted'
    if (p.i > 0) {
        const prev = POLICY_IDS.find((x) => POLICY[x].branch === p.branch && POLICY[x].i === p.i - 1)
        if (!P[prev]) return 'requires ' + POLICY[prev].name
    }
    if (gs.civs[civ].culture < p.cost) return 'not enough culture'
    return true
}
export function adoptPolicy(gs, civ, id) {
    const why = canAdopt(gs, civ, id)
    if (why !== true) { if (civ === 0) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 }); return false }
    gs.civs[civ].culture -= POLICY[id].cost
    gs.policies[civ][id] = true
    gs.events.push({ type: 'policy', civ, id })
    return true
}

// ---- wonders + great people (Stage 6) ---------------------------------------------
export function hasWonder(gs, civ, id) { return gs.wonders[id] === civ }
export function canBuildWonder(gs, civ, id) {
    const w = WONDER[id]
    if (!w) return 'unknown wonder'
    if (gs.wonders[id] != null) return gs.wonders[id] === civ ? 'already yours' : `${w.name} was built by ${CIVS[gs.wonders[id]].name}`
    if (!hasTech(gs, civ, w.tech)) return 'requires ' + TECH[w.tech].name
    return true
}
export function gpThreshold(gs, civ, t) { return CFG.gpThreshold + CFG.gpStep * gs.gp[civ].bought[t] }
export function gpCost(gs, civ, t) { return CFG.gpCost + CFG.gpCostStep * gs.gp[civ].bought[t] }
export function gpReady(gs, civ, t) { return gs.gp[civ].pts[t] >= gpThreshold(gs, civ, t) }
export function gpHeld(gs, civ, t) { return gs.gp[civ].held[t] }
export function canRecruit(gs, civ, t) {
    if (!GP[t]) return 'unknown type'
    if (!gpReady(gs, civ, t)) return 'not enough great person points'
    if (gs.civs[civ].gold < gpCost(gs, civ, t)) return 'not enough gold'
    return true
}
export function recruitGP(gs, civ, t) {
    const why = canRecruit(gs, civ, t)
    if (why !== true) { if (civ === 0) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 }); return false }
    gs.civs[civ].gold -= gpCost(gs, civ, t)
    gs.gp[civ].pts[t] = 0
    gs.gp[civ].ready[t] = false
    gs.gp[civ].held[t] += 1
    gs.gp[civ].bought[t] += 1
    gs.events.push({ type: 'gpAcquired', civ, kind: t, cost: gpCost(gs, civ, t) })
    return true
}
export function canUseGP(gs, civ, t, cityId) {
    if (!GP[t]) return 'unknown type'
    if (gs.gp[civ].held[t] <= 0) return 'no ' + GP[t].name.toLowerCase() + ' yet'
    if (t === 'ENGINEER') {
        const city = cityId != null ? gs.cities[cityId] : gs.cities.find((c) => c.alive && c.civ === civ)
        if (!city || !city.alive || city.civ !== civ) return 'no city of yours there'
        if (!city.queue || !city.queue.length) return 'nothing is under construction there'
    }
    if (t === 'SCIENTIST' && !gs.tech[civ].research) return 'choose something to research first'
    return true
}
export function spendGP(gs, civ, t, cityId) {
    const why = canUseGP(gs, civ, t, cityId)
    if (why !== true) { if (civ === 0) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 }); return false }
    gs.gp[civ].held[t] -= 1
    if (t === 'MERCHANT') {
        gs.civs[civ].gold += CFG.merchantGold
        gs.events.push({ type: 'gpUsed', civ, kind: t, gold: CFG.merchantGold })
        return true
    }
    if (t === 'SCIENTIST') {
        const R = gs.tech[civ]
        const id = R.research
        R.prog = 0; R.research = null
        R.known[id] = true
        gs.events.push({ type: 'tech', civ, id, instant: true })
        applyLearn(gs, civ, id)
        gs.events.push({ type: 'gpUsed', civ, kind: t, tech: id })
        return true
    }
    const city = cityId != null ? gs.cities[cityId] : gs.cities.find((c) => c.alive && c.civ === civ)
    const kind = city.queue[0]
    // #2077: an engineer speeds the head project whether it is a wonder or an Ark plate
    const cost = WONDER[kind] ? WONDER[kind].cost : arkKind(kind) ? ARK_PARTS[arkPartOfKind(kind)].cost : unitCost(gs, civ, kind)
    city.buildP = Math.max(city.buildP || 0, cost)
    pumpCityQueue(gs, city)
    gs.events.push({ type: 'gpUsed', civ, kind: t, city: city.id })
    return true
}

// ---- odd-r hex geometry -------------------------------------------------------
const ODD_R_NEIGH = [
    [[+1, 0], [0, -1], [-1, -1], [-1, 0], [-1, +1], [0, +1]],   // even row
    [[+1, 0], [0, -1], [+1, -1], [-1, 0], [0, +1], [+1, +1]],   // odd row (shifted right, matches hexToWorld + cube distance)
]
export function neighbors(col, row) {
    const tbl = ODD_R_NEIGH[((row & 1) === 1 ? 1 : 0)]
    const out = []
    for (const [dc, dr] of tbl) {
        const c = col + dc, r = row + dr
        if (c >= 0 && r >= 0 && c < CFG.W && r < CFG.H) out.push([c, r])
    }
    return out
}
export function offsetToCube(col, row) {
    const x = col - ((row - ((row & 1) ? 1 : 0)) >> 1)
    const z = row
    return { x, z, y: -x - z }
}
export function hexDist(a, b) {
    const A = offsetToCube(a[0], a[1]), B = offsetToCube(b[0], b[1])
    return (Math.abs(A.x - B.x) + Math.abs(A.y - B.y) + Math.abs(A.z - B.z)) >> 1
}

// ---- seeded PRNG (mulberry32) — never Math.random ---------------------------
export function makeRng(seed) {
    let s = seed >>> 0
    return function () {
        s = (s + 0x6D2B79F5) | 0
        let t = Math.imul(s ^ (s >>> 15), 1 | s)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const hash2 = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const idx = (c, r) => r * CFG.W + c
const inMap = (c, r) => c >= 0 && r >= 0 && c < CFG.W && r < CFG.H

// ------------------------------------------------------------------- terrain --
function generateMap(gs) {
    const { W, H } = CFG
    const rng = makeRng(gs.seed * 2654435761 + 12345)
    const cx = W / 2, cy = H / 2
    const elev = new Array(W * H)
    // coarse value-noise blob, bilinearly sampled -> smooth continent
    const G = 9, gw = Math.ceil(W / G) + 1, gh = Math.ceil(H / G) + 1
    const grid = []
    for (let gy = 0; gy < gh; gy++) { grid[gy] = []; for (let gx = 0; gx < gw; gx++) grid[gy][gx] = rng() }
    const sample = (x, y) => {
        const fx = x / G, fy = y / G, ix = Math.floor(fx), iy = Math.floor(fy)
        const tx = fx - ix, ty = fy - iy
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty)
        const a = grid[iy][ix] * (1 - sx) + grid[iy][ix + 1] * sx
        const b = grid[iy + 1][ix] * (1 - sx) + grid[iy + 1][ix + 1] * sx
        return a * (1 - sy) + b * sy
    }
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const nx = (c - cx) / (W * 0.52), ny = (r - cy) / (H * 0.52)
        const fall = 1 - Math.sqrt(nx * nx + ny * ny)
        elev[idx(c, r)] = sample(c, r) * 0.72 + fall * 0.28 + (hash2(c, r, gs.seed) - 0.5) * 0.05
    }
    const t = new Array(W * H)
    const forest = new Array(W * H).fill(false)
    const river = new Array(W * H).fill(false)
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const e = elev[idx(c, r)]
        let terr
        if (e < 0.34) terr = T.OCEAN
        else if (e < 0.42) terr = T.COAST
        else if (e > 0.72) terr = T.MOUNTAIN
        else if (e > 0.60) terr = T.HILLS
        else {
            const lat = Math.abs(r - cy) / (H * 0.5)
            terr = lat > 0.62 ? T.PLAINS : (hash2(c, r, gs.seed ^ 7) < lat * 0.7 + 0.12 ? T.DESERT : T.GRASS)
        }
        t[idx(c, r)] = terr
    }
    // coast = ocean adjacent to land OR land adjacent to ocean (shallow rims)
    const isLand = (c, r) => inMap(c, r) && t[idx(c, r)] >= T.GRASS
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        if (t[idx(c, r)] === T.OCEAN) {
            if (neighbors(c, r).some(([nc, nr]) => isLand(nc, nr))) t[idx(c, r)] = T.COAST
        }
    }
    // forest: grass plains away from mountains, seeded thinning
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const tt = t[idx(c, r)]
        if ((tt === T.GRASS || tt === T.PLAINS) && hash2(c, r, gs.seed ^ 31) < 0.28) forest[idx(c, r)] = true
    }
    // rivers: from each tall mountain, walk downhill to the sea along neighbours
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        if (t[idx(c, r)] !== T.MOUNTAIN) continue
        if (hash2(c, r, gs.seed ^ 53) > 0.55) continue
        let cc = c, rr = r, guard = 0
        while (guard++ < 80) {
            river[idx(cc, rr)] = true
            if (t[idx(cc, rr)] <= T.COAST) break
            let best = null, be = elev[idx(cc, rr)]
            for (const [nc, nr] of neighbors(cc, rr)) {
                const e = elev[idx(nc, nr)]
                if (e < be) { be = e; best = [nc, nr] }
            }
            if (!best) break
            cc = best[0]; rr = best[1]
        }
    }
    gs.tiles = t.map((terr, i) => ({
        c: i % W, r: (i - (i % W)) / W, terr, forest: forest[i], river: river[i],
        owner: -1, city: -1, camp: -1, res: -1, imp: null, road: false, build: null,
    }))
    placeResources(gs)
}

// ---- Stage 4: scatter resources on fitting terrain, spread apart --------------
const RES_TARGET = { WINE: 2, GEMS: 2, SILVER: 2, DYES: 2, INCENSE: 2, SPICES: 2, HORSES: 3, IRON: 4 }
function placeResources(gs) {
    const rng = makeRng(gs.seed * 9701 + 41)
    const placed = []
    for (const id of RES_IDS) {
        const spec = RES[id]
        const cand = gs.tiles.filter((tl) => spec.terr.includes(tl.terr) && (!spec.forest || tl.forest) && !tl.river && tl.camp < 0)
        for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp }
        let n = 0
        for (const tl of cand) {
            if (n >= RES_TARGET[id]) break
            if (placed.some((p) => hexDist([p.c, p.r], [tl.c, tl.r]) < 3)) continue
            tl.res = RES_IDS.indexOf(id)
            placed.push(tl)
            n++
        }
    }
}

// ---------------------------------------------------------------- fog/units --
export function tileAt(gs, c, r) { return inMap(c, r) ? gs.tiles[idx(c, r)] : null }
export function unitAt(gs, c, r) { return gs.units.find((u) => u.alive && !u.loaded && u.c === c && u.r === r) || null }
export function cityAt(gs, c, r) { const i = idx(c, r); return inMap(c, r) ? gs.tiles[i].city : -1 }

export function reveal(gs, civ, c, r, sight) {
    for (let rr = r - sight; rr <= r + sight; rr++) for (let cc = c - sight; cc <= c + sight; cc++) {
        if (!inMap(cc, rr)) continue
        if (hexDist([cc, rr], [c, r]) > sight) continue
        const i = idx(cc, rr)
        if (gs.explored[civ][i] === 0) gs.events.push({ type: 'explored', civ, c: cc, r: rr })
        gs.fog[civ][i] = 1
        gs.explored[civ][i] = 1
        gs.visible[civ][i] = 2
    }
}
export function clearVisible(gs, civ) { for (let i = 0; i < gs.visible[civ].length; i++) gs.visible[civ][i] = 0 }
export function isVisible(gs, civ, c, r) { return inMap(c, r) && gs.visible[civ][idx(c, r)] > 0 }
export function isExplored(gs, civ, c, r) { return inMap(c, r) && gs.explored[civ][idx(c, r)] > 0 }

// ------------------------------------------------------------------- newGame --
export function newGame(seed = 1, scenario = 0) {
    unitSeq = 1
    const gs = {
        seed: seed + scenario * 977, scenario, tick: 0, turn: 1, phase: 'player',
        tiles: [], units: [], cities: [], camps: [], wars: {},
        fog: [], explored: [], visible: [],
        civs: CIVS.map((c) => ({ ...c, gold: 20, science: 0, culture: 0, cultureEarned: 0, tourism: 0, happyNet: 0, alive: true, vassal: null, fate: null, fateBy: null })),
        tech: CIVS.map(() => ({ known: {}, research: null, prog: 0 })),
        policies: CIVS.map(() => ({})),
        resKnown: CIVS.map(() => ({})),
        wonders: {},
        cs: CIVS.map(() => ({})),
        trade: {}, peaceTurn: {},
        ark: CIVS.map(() => 0),
        arkParts: CIVS.map(() => 0),   // #2077: welded-plate bits (1<<partIndex) — the hull is delivery, not funding
        gp: CIVS.map(() => ({ pts: { ENGINEER: 0, SCIENTIST: 0, MERCHANT: 0 }, held: { ENGINEER: 0, SCIENTIST: 0, MERCHANT: 0 }, ready: { ENGINEER: false, SCIENTIST: false, MERCHANT: false }, bought: { ENGINEER: 0, SCIENTIST: 0, MERCHANT: 0 } })),
        capitalOf: {}, origCapOf: {}, events: [], end: null, endWhy: '',
        selected: -1, _anim: [],
    }
    generateMap(gs)
    const size = CFG.W * CFG.H
    for (let v = 0; v < CIVS.length; v++) {
        gs.fog[v] = new Uint8Array(size)      // 0 unseen, 1 seen(dull), 2 fresh
        gs.explored[v] = new Uint8Array(size)
        gs.visible[v] = new Uint8Array(size)
    }
    // starting land: largest connected walkable blob gets the capitals
    const seats = capitalSeats(gs)
    gs.civs.filter((c) => !c.barb && !c.cs).forEach((civ, i) => {
        const seat = seats[i] || nearestGoodLand(gs, CFG.W >> 1, CFG.H >> 1)
        spawnUnit(gs, civ.id, 'SETTLER', seat[0], seat[1])
        spawnUnit(gs, civ.id, 'WARRIOR', ...firstFreeNeighbor(gs, seat[0], seat[1]))
    })
    placeCamps(gs, seats)
    placeCityStates(gs, seats)
    gs.civs.forEach((civ) => {
        const s = gs.units.find((u) => u.alive && u.civ === civ.id && u.kind === 'SETTLER')
        if (s) reveal(gs, civ.id, s.c, s.r, Math.max(CFG.sightWarrior, CFG.sightSettler))
    })
    // player auto-owns around capital later; nothing founded yet.
    gs.phase = 'player'
    gs.selected = gs.units.find((u) => u.civ === 0 && u.alive)?.id ?? -1
    gs.events = []
    return gs
}

function placeCamps(gs, seats) {
    // barbarian camps: walkable open land >= 4 hex from any capital seat,
    // >= 3 from starting units, spread >= 6 apart. Deterministic shuffle.
    const rng = makeRng(gs.seed * 7919 + 13)
    const cand = []
    for (let r = 1; r < CFG.H - 1; r++) for (let c = 1; c < CFG.W - 1; c++) {
        const tl = gs.tiles[idx(c, r)]
        if (!WALKABLE(tl.terr) || tl.river || tl.forest) continue
        if (seats.some((s) => hexDist(s, [c, r]) < 4)) continue
        if (gs.units.some((u) => u.alive && hexDist([u.c, u.r], [c, r]) < 3)) continue
        cand.push([c, r])
    }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp }
    const picked = []
    for (const p of cand) {
        if (picked.length >= CFG.campCount) break
        if (picked.every((q) => hexDist(q, p) >= 6)) picked.push(p)
    }
    for (const [c, r] of picked) {
        const camp = { id: gs.camps.length, c, r, hp: CFG.campHp, alive: true }
        gs.camps.push(camp)
        gs.tiles[idx(c, r)].camp = camp.id
    }
}

// Stage 7: the city-states. Tyre and Venice are founded before the first turn
// on coastal land — clear of capital seats, camps and each other — and their
// home hexes stay hidden until an empire's unit reaches them.
function placeCityStates(gs, seats) {
    const rng = makeRng(gs.seed * 6151 + 17)
    const cand = []
    for (let r = 1; r < CFG.H - 1; r++) for (let c = 1; c < CFG.W - 1; c++) {
        const tl = gs.tiles[idx(c, r)]
        if (!WALKABLE(tl.terr) || tl.river || tl.camp >= 0 || unitAt(gs, c, r)) continue
        if (!neighbors(c, r).some(([nc, nr]) => isWater(gs, nc, nr))) continue
        if (seats.some((s) => hexDist(s, [c, r]) < 4)) continue
        if (gs.camps.some((cp) => cp.alive && hexDist([cp.c, cp.r], [c, r]) < 3)) continue
        cand.push([c, r])
    }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp }
    const picked = []
    let minSep = CS_IDS.length > 1 ? 6 : 1
    while (picked.length < CS_IDS.length && minSep >= 3) {
        for (const p of cand) {
            if (picked.length >= CS_IDS.length) break
            if (picked.some((q) => hexDist(q, p) < minSep)) continue
            if (picked.includes(p)) continue
            picked.push(p)
        }
        minSep--
    }
    CS_IDS.forEach((csId, i) => {
        const p = picked[i]
        if (!p) return
        const city = foundCity(gs, csId, p[0], p[1])
        city.cs = true
        city.size = 2
        city.name = CIVS[csId].name
        for (let cc = p[0] - 1; cc <= p[0] + 1; cc++) for (let rr = p[1] - 1; rr <= p[1] + 1; rr++) {
            if (!inMap(cc, rr)) continue
            const tl = gs.tiles[idx(cc, rr)]
            if (tl.owner < 0 && WALKABLE(tl.terr)) tl.owner = csId
        }
    })
}

function firstFreeNeighbor(gs, c, r) {
    for (const [nc, nr] of neighbors(c, r)) if (landFree(gs, nc, nr)) return [nc, nr]
    return [c, r]
}
function landFree(gs, c, r) { const tl = tileAt(gs, c, r); return tl && WALKABLE(tl.terr) && !unitAt(gs, c, r) && !tileBlocked(gs, c, r) }

function capitalSeats(gs) {
    // one seat per civ: spread the 4 civs over distinct fertile land clusters
    const rng = makeRng(gs.seed * 40503 + 7)
    const regions = [[CFG.W * 0.28, CFG.H * 0.36], [CFG.W * 0.70, CFG.H * 0.30], [CFG.W * 0.72, CFG.H * 0.70], [CFG.W * 0.30, CFG.H * 0.72]]
    return regions.map(([rx, ry]) => nearestGoodLand(gs, Math.round(rx + (rng() - 0.5) * 4), Math.round(ry + (rng() - 0.5) * 4)))
}
function nearestGoodLand(gs, c0, r0) {
    let best = null, bd = 1e9, bs = -Infinity
    for (let r = 1; r < CFG.H - 1; r++) for (let c = 1; c < CFG.W - 1; c++) {
        const tl = gs.tiles[idx(c, r)]
        if (!WALKABLE(tl.terr)) continue
        const d = hexDist([c, r], [c0, r0])
        // score the true working ring: a capital must sit where its first ring
        // can actually feed it (grass yields dominate; river and corn add up)
        let ring = 0
        for (const [nc, nr] of neighbors(c, r)) {
            const q = gs.tiles[idx(nc, nr)]
            ring += q.terr === T.GRASS ? 2 : q.terr === T.PLAINS ? 1 : q.terr === T.HILLS ? 1 : 0
            ring += (q.river ? 1 : 0) + (q.forest ? 0.5 : 0)
        }
        let score = -d * 3 + ring + (tl.terr === T.GRASS ? 4 : tl.terr === T.PLAINS ? 2 : tl.terr === T.HILLS ? -2 : 0) + (tl.river ? 2 : 0) - (tl.terr === T.MOUNTAIN ? 99 : 0)
        if (score > bs || (score === bs && d < bd)) { bs = score; bd = d; best = [c, r] }
    }
    return best || [Math.round(c0), Math.round(r0)]
}

let unitSeq = 1
export function spawnUnit(gs, civ, kind, c, r, opts = {}) {
    const st = UNIT[kind]
    const str = opts.str != null ? opts.str : st.str + (kind === 'WARRIOR' && hasTech(gs, civ, 'BRONZE_WORKING') ? 2 : 0)
    const moves = st.moves + (st.str > 0 && hasTech(gs, civ, 'HORSEBACK') ? 1 : 0)
    const u = {
        id: unitSeq++, civ, kind, c, r,
        str, hp: 100, maxHp: 100,
        xp: 0,   // #13312: the veteran ladder — combat experience, earned in the fighting
        moves, maxMoves: moves,
        naval: !!st.naval,
        cargo: st.naval ? [] : null,
        path: [], anim: { px: 0, pz: 0, moving: false },
        alive: true, fortified: false, acted: false, busy: null,
    }
    gs.units.push(u)
    return u
}

// ------------------------------------------------------------------- yields --
export function tileYield(gs, i) {
    const tl = gs.tiles[i]
    const y = { ...BASE_YIELD[tl.terr] }
    if (tl.forest) y.p += 1
    if (tl.river) y.g += 1
    if (tl.imp === 'FARM') {
        y.f += tl.terr === T.GRASS ? 2 : 1
        if (gs.wonders && tl.owner >= 0 && gs.wonders.HANGING_GARDENS === tl.owner) y.f += CFG.gardenFood
    }
    if (tl.imp === 'MINE') y.p += 1 + (hasTech(gs, tl.owner, 'ENGINEERING') ? 1 : 0)
    return y
}
export function cityWorkedTiles(gs, city) {
    // centre always worked; then pick the best (size-1) neighbours by food, then prod
    const ring = neighbors(city.c, city.r).map(([c, r]) => idx(c, r))
    const scored = ring.map((i) => ({ i, ...tileYield(gs, i) }))
    scored.sort((a, b) => (b.f - a.f) || (b.p - a.p))
    const want = Math.max(0, city.size - 1)
    return [idx(city.c, city.r), ...scored.slice(0, want).map((s) => s.i)]
}
// #11679: what a worked tile actually adds to its city — tileYield plus the
// per-worked-tile tech modifier cityYield applies (AGRICULTURE on worked
// grassland). The map's yield language reads through this one function, so
// the badge on a tile and the city's intake never tell different stories.
export function workedTileYield(gs, i, civ) {
    const y = tileYield(gs, i)
    if (gs.tiles[i].terr === T.GRASS && hasTech(gs, civ, 'AGRICULTURE')) y.f += 1
    return y
}
// #11679: the tiles the player's cities actually work, each with the yields
// it gives (workedTileYield), deduped across cities. Pure state in, data out:
// the renderer hangs one badge per entry, the hover readout and the worker
// panel read the same numbers, and civcheck pins the set against
// cityWorkedTiles. Explored gating is the renderer's, not this function's.
export function workedYieldMap(gs) {
    const out = new Map()
    for (const city of gs.cities) {
        if (!city.alive || city.civ !== 0) continue
        for (const i of cityWorkedTiles(gs, city)) {
            if (out.has(i)) continue
            const y = workedTileYield(gs, i, 0)
            out.set(i, { f: y.f, p: y.p, g: y.g })
        }
    }
    return out
}
export function cityYield(gs, city) {
    const out = { f: 0, p: 0, g: 0, sci: 0, cult: 0 }
    for (const i of cityWorkedTiles(gs, city)) {
        const y = tileYield(gs, i)
        if (gs.tiles[i].terr === T.GRASS && hasTech(gs, city.civ, 'AGRICULTURE')) y.f += 1
        out.f += y.f; out.p += y.p; out.g += y.g; out.sci += 1; out.cult += 1
    }
    const cy = idx(city.c, city.r)
    out.f += 2; out.p += 2; out.g += 1          // inherent city-centre yields
    if (gs.tiles[cy].river) out.cult += 1       // river city bonus
    out.sci += 1                                // palace-equivalent baseline
    out.cult += 1                             // the capital's court sings too
    if (hasTech(gs, city.civ, 'THE_WHEEL')) out.p += 1      // wheeled transport
    if (hasTech(gs, city.civ, 'CURRENCY')) out.g += 2        // markets
    if (hasTech(gs, city.civ, 'WRITING')) out.sci += 1      // scribes
    if (hasTech(gs, city.civ, 'PHILOSOPHY')) out.cult += 1  // academies
    // Stage 8: the engines of the later eras
    if (hasTech(gs, city.civ, 'EDUCATION')) out.sci += 2         // schools
    if (hasTech(gs, city.civ, 'BANKING')) out.g += 2             // banks
    if (hasTech(gs, city.civ, 'STEAM_POWER')) out.p += 2         // mills
    if (hasTech(gs, city.civ, 'INDUSTRIALIZATION')) out.p += 3   // factories
    if (hasTech(gs, city.civ, 'ELECTRICITY')) { out.sci += 2; out.g += 1 }   // the grid lights the labs and the till
    // Stage 5 policy modifiers
    if (hasPolicy(gs, city.civ, 'FOUNDATIONS')) out.cult += 3
    if (hasPolicy(gs, city.civ, 'COLLEGE')) out.sci += 1
    if (hasPolicy(gs, city.civ, 'TRADING_POSTS')) out.g += 1
    // Stage 6 wonders
    if (gs.wonders && gs.wonders.STONEHENGE === city.civ) out.cult += CFG.stoneCult
    if (gs.wonders && gs.wonders.GREAT_LIBRARY === city.civ) out.sci += CFG.librarySci
    // #2671: buildings — what stands in THIS city (per-city, unlike wonders)
    if (city.bld) for (const id in city.bld) {
        const y = BUILDINGS[id] && BUILDINGS[id].y
        if (!city.bld[id] || !y) continue
        for (const k in y) out[k] += y[k]
    }
    // Stage 4: strategic resources in the connected network feed the city
    const net = resourceNetwork(gs, city.civ)
    const seat = [cy, ...neighbors(city.c, city.r).map(([c, r]) => idx(c, r))]
    const onRes = (rid) => seat.some((i) => net.has(i) && gs.tiles[i].res === RES_IDS.indexOf(rid))
    if (onRes('HORSES')) out.f += CFG.horseFood
    if (onRes('IRON')) out.p += CFG.ironProd
    return out
}
export function canFound(gs, civ, c, r, self) {
    const tl = tileAt(gs, c, r)
    if (!tl || !WALKABLE(tl.terr)) return 'water or mountain'
    if (unitAt(gs, c, r) && unitAt(gs, c, r) !== self) return 'occupied'
    if (tl.city >= 0) return 'already a city'
    if (tileBlocked(gs, c, r)) return 'barbarian camp'
    for (const ct of gs.cities) if (ct.alive && hexDist([ct.c, ct.r], [c, r]) < CFG.minCitySpacing) return 'too close to a city'
    return true
}
function foundCity(gs, civ, c, r) {
    const tl = gs.tiles[idx(c, r)]
    const city = { id: gs.cities.length, civ, c, r, size: 1, storedFood: 0, alive: true, name: cityName(civ, gs.civs[civ].cities || 0), capital: (gs.civs[civ].cities || 0) === 0, culture: 0, border: 1, hp: CFG.cityHp, wallMax: CFG.cityHp, buildP: 0, queue: [], bld: {} }
    gs.cities.push(city)
    tl.city = city.id
    gs.civs[civ].cities = (gs.civs[civ].cities || 0) + 1
    if (city.capital) {
        gs.capitalOf[civ] = city.id
        // #1777: the ORIGINAL capital is what domination eyes forever after —
        // a palace may move on, but the first seat is the one that kneels.
        if (civ > 0 && civ < BARB) { city.orig = true; gs.origCapOf[civ] = city.id }
    }
    tl.owner = civ
    spreadBorders(gs, civ)
    reveal(gs, civ, c, r, CFG.sightCity)
    gs.events.push({ type: 'found', civ, c, r, city: city.id, capital: city.capital })
    return city
}
function spreadBorders(gs, civ) {
    // Stage 5: borders creep outward with the city's own culture — first ring
    // at founding, ring 2 at CFG.border2, ring 3 at CFG.border3. Unowned
    // ground is claimed first-come; a rival's tile is never taken by culture.
    for (const city of gs.cities) {
        if (city.civ !== civ || !city.alive) continue
        const cult = city.culture || 0
        const rad = cult >= CFG.border3 ? 3 : cult >= CFG.border2 ? 2 : CFG.cityRingWork
        let claimed = 0
        for (let rr = city.r - rad; rr <= city.r + rad; rr++) for (let cc = city.c - rad; cc <= city.c + rad; cc++) {
            if (!inMap(cc, rr)) continue
            if (hexDist([cc, rr], [city.c, city.r]) > rad) continue
            const tl = gs.tiles[idx(cc, rr)]
            if (tl.owner < 0) { tl.owner = civ; claimed++ }
        }
        if (rad > (city.border || 1)) {
            city.border = rad
            if (claimed > 0) gs.events.push({ type: 'borderGrow', civ, city: city.id, rad, c: city.c, r: city.r })
        }
    }
}
const NAMES = { 0: ['Roma', 'Neapolis', 'Capua', 'Tarentum'], 1: ['Thebes', 'Memphis', 'Heliopolis', 'Nubis'], 2: ['Luoyang', 'Linzi', 'Handan', 'Chengdu'], 3: ['Tenochtitlan', 'Texcoco', 'Tlacopan', 'Cholula'] }
function cityName(civ, n) { return (NAMES[civ] || ['City'])[n % 4] }

// ------------------------------------------------------------------ actions --
export function orderMove(gs, unit, tc, tr) {
    if (!unit || !unit.alive || unit.loaded || unit.captive || unit.moves <= 0 || unit.zoc) return false   // #13369: a prisoner walks on its guard's feet, not its own
    const tl = tileAt(gs, tc, tr)
    if (!tl || !domainOK(unit, tl.terr)) return false
    if (tileBlocked(gs, tc, tr)) return false
    if (unitAt(gs, tc, tr)) return false
    const path = findPath(gs, unit, tc, tr)
    if (!path || path.length === 0) return false
    unit.path = path
    return true
}
// #11707 zone of control — the original's rule that entering an enemy-adjacent
// tile stops the unit. Every living, unloaded unit projects ZOC onto the tiles
// adjacent to it, against realms it is at war with; cities project nothing, and
// the pin is domain-matched: a land frontier holds land, a fleet's pin is at
// sea (a beach army does not hold a ship). Peace projects no stop — diplomacy
// moves borders. One law, every reader: the path, the reach tint, the walk,
// the AI's steps.
export function inEnemyZoc(gs, u, c, r) {
    for (const x of gs.units) {
        if (!x.alive || x.loaded || x.captive) continue   // #13369: a prisoner holds no ground
        if (!!x.naval !== !!u.naval) continue
        if (!atWar(gs, u.civ, x.civ)) continue
        if (hexDist([x.c, x.r], [c, r]) === 1) return true
    }
    return false
}
// #11707: one door for the law's stop — the unit's walk ends where it entered
// the frontier; its moves stay spendable on the fight; the stop is spoken.
function zocHalt(gs, u) {
    u.zoc = true
    u.path = []
    gs.events.push({ type: 'zocStop', civ: u.civ, id: u.id, c: u.c, r: u.r })
}
// BFS shortest path over passable, unoccupied hexes (respecting unit.moves budget
// is cosmetic here; movement spends one move per hex during animation).
// #11707: a ZOC tile is TERMINAL — the path may end on one, never cross one
// (entering it would end the walk; the tiles beyond are out of reach this turn).
export function findPath(gs, unit, tc, tr) {
    const start = idx(unit.c, unit.r), goal = idx(tc, tr)
    if (start === goal) return []
    const prev = new Int32Array(CFG.W * CFG.H).fill(-2)
    prev[start] = -1
    const q = [[unit.c, unit.r]]
    while (q.length) {
        const [c, r] = q.shift()
        if (idx(c, r) === goal) break
        for (const [nc, nr] of neighbors(c, r)) {
            const ni = idx(nc, nr)
            if (prev[ni] !== -2) continue
            const tl = gs.tiles[ni]
            if (!domainOK(unit, tl.terr)) continue
            if (tl.camp >= 0 && gs.camps[tl.camp] && gs.camps[tl.camp].alive) continue
            if (unitAt(gs, nc, nr) && !(nc === tc && nr === tr)) continue
            if (inEnemyZoc(gs, unit, nc, nr) && !(nc === tc && nr === tr)) continue
            prev[ni] = idx(c, r)
            q.push([nc, nr])
        }
    }
    if (prev[goal] === -2) return null
    const path = []
    let cur = goal
    while (cur !== -1 && cur !== start) { path.unshift([cur % CFG.W, (cur - (cur % CFG.W)) / CFG.W]); cur = prev[cur] }
    return path
}
// #11707: the reach law — the tiles a unit can walk to this turn, one BFS
// inside its move budget. The tint and the path read the same walk: ZOC tiles
// join the ring (the unit may stand there, stopped) but the ring never expands
// through them. Extracted from the view so the flipped-parity neighbour copy
// cannot come back — sim's `neighbors` is the one adjacency in the box.
export function reachTiles(gs, u) {
    const ring = new Set()
    if (!u || !u.alive || u.loaded || u.moves <= 0 || u.zoc) return ring
    ring.add(idx(u.c, u.r))
    let ringCur = [[u.c, u.r]]
    for (let stepN = 0; stepN < u.moves; stepN++) {
        const next = []
        for (const [c, r] of ringCur) for (const [nc, nr] of neighbors(c, r)) {
            const i = idx(nc, nr)
            if (ring.has(i)) continue
            const tl = gs.tiles[i]
            if (!domainOK(u, tl.terr)) continue
            if (unitAt(gs, nc, nr)) continue
            if (tileBlocked(gs, nc, nr)) continue
            ring.add(i)
            if (!inEnemyZoc(gs, u, nc, nr)) next.push([nc, nr])
        }
        ringCur = next
    }
    ring.delete(idx(u.c, u.r))
    return ring
}

export function tryFound(gs, unit) {
    if (!unit || unit.kind !== 'SETTLER' || !unit.alive) return false
    const why = canFound(gs, unit.civ, unit.c, unit.r, unit)
    if (why !== true) { gs.events.push({ type: 'deny', reason: why, c: unit.c, r: unit.r }); return false }
    foundCity(gs, unit.civ, unit.c, unit.r)
    unit.alive = false
    unit.moves = 0
    return true
}

// ------------------------------------------------------------------- combat --
// Deterministic effective-strength exchanges — fidelity to Civ V's feel
// (HP, terrain, fortification, city walls, retaliation) without its dice.
export function defenseBonus(gs, u) {
    const tl = tileAt(gs, u.c, u.r)
    let b = 0
    if (tl.terr === T.HILLS) b += 0.25
    if (u.fortified) b += 0.25
    if (tl.city >= 0) b += 0.5
    return b
}
export function cityDefense(gs, city) {
    let d = CFG.cityBaseDef + 3 * city.size
    if (city.civ != null && city.civ < BARB && happinessOf(gs, city.civ).unhappy) d = Math.floor(d * CFG.angryDef)   // angry cities dig in worse
    if (city.bld && city.bld.WALLS) d += BUILDINGS.WALLS.def                    // #2671: the rampart stands (flat, before the wonder's multiplier)
    if (city.civ != null && city.civ < BARB && gs.wonders && gs.wonders.GREAT_WALL === city.civ) d = Math.round(d * CFG.wallDefMult)     // the wall is the city
    return d
}

// ---- the veteran ladder (#13312 — Civ V's promotion loop, the cheapest faithful slice) ----
// The original: units earn promotions from combat experience, and a veteran
// fights measurably better than a rookie — the promotion is one of the game's
// core reward loops. Here the ladder is earned on the offensive, as in the
// original: every attack banks +1 XP, the kill one more. Three XP buys a
// veteran level (the original's first promotion tier), each level +1 strength
// — carried on u.str itself, the BRONZE_WORKING pattern, so every combat
// reader, the beach assault and the AI's own evaluation see the veteran with
// no duplicated math. Three levels is the cap: a field marshal, not a god.
// Barbarian bands never promote (the original's bands have no promotion
// cards), the unarmed cannot fight, and the dead bank nothing. The full card
// ladder — choice cards, class branches, siege and pillage XP — stays owed.
export const VET_XP_PER_LEVEL = 3
export const VET_MAX_LEVEL = 3
export function vetLevel(u) { return u ? Math.min(VET_MAX_LEVEL, Math.floor((u.xp || 0) / VET_XP_PER_LEVEL)) : 0 }
export function grantXp(gs, u, n) {
    if (!u || !u.alive || u.str <= 0 || u.civ >= BARB) return
    const before = vetLevel(u)
    u.xp = (u.xp || 0) + n
    const after = vetLevel(u)
    if (after > before) {
        u.str += after - before
        gs.events.push({ type: 'promote', civ: u.civ, id: u.id, kind: u.kind, level: after })
    }
}

// #13369: can the treasury buy this prisoner home? A prisoner held at a camp's
// gate can be ransomed; one still on the march cannot — the guard holds the
// leash until the camp is reached (slay the guard, or wait for the gate).
export function canRansom(gs, unit) {
    if (!unit || !unit.alive || !unit.captive || unit.civ !== 0) return 'no prisoner here'
    if (unit.heldAt == null) return 'the prisoner marches with a band — slay the guard or wait for the camp'
    const camp = gs.camps[unit.heldAt]
    if (!camp || !camp.alive) return 'the camp is gone'
    if (gs.civs[0].gold < CFG.ransomGold) return `the treasury holds ${gs.civs[0].gold} of the ${CFG.ransomGold} gold`
    return true
}

export function doAttack(gs, u, tc, tr) {
    if (!u || !u.alive || u.loaded || u.str <= 0 || u.moves <= 0) return false
    const d = hexDist([u.c, u.r], [tc, tr])
    const st = UNIT[u.kind]
    if (d < 1 || d > Math.max(1, st.range)) return false
    if (!inMap(tc, tr)) return false
    const ti = idx(tc, tr)
    const tl = gs.tiles[ti]
    const ranged = d >= 2
    const ox = u.c, oy = u.r, ociv = u.civ
    const target = unitAt(gs, tc, tr)
    if (target && target.alive && atWar(gs, u.civ, target.civ)) {
        // Stage 7 naval law, faithful to the original: a Trireme masters the
        // sea and strikes ships; only ships may fight ships. Land units beach
        // and board any vessel that comes alongside the shore.
        if (u.naval && !target.naval) return false
        let strikes = 0, sawKill = false, grazedTo = 0, grazedFrom = 0, uKilled = false
        while (strikes++ < 4) {
            const atkEff = u.str * (0.5 + 0.5 * u.hp / u.maxHp) * (tl.river ? 0.9 : 1)
            const defEff = target.str * (0.5 + 0.5 * target.hp / target.maxHp) * (1 + defenseBonus(gs, target))
            const hitTo = Math.max(4, Math.round(34 * atkEff / (atkEff + defEff)))
            target.hp -= hitTo
            if (target.hp <= 0) {
                // #13369: the original's rule — a band does not slaughter a civilian,
                // it takes it prisoner. The blow that would kill an unarmed realm unit
                // instead chains it: the band escorts it to a camp, and there the
                // treasury can buy it home or the camp can be razed to break the
                // chain. Barb-only — the bands' law; a realm's sword still ends what
                // it strikes. The captive keeps 1 hp and the band's march begins.
                // A chained civilian is baggage, never prey: a second blow changes
                // nothing — the chain holds whatever the bands throw at it.
                if (u.civ === BARB && target.civ === 0 && target.str <= 0) {
                    if (!target.captive) {
                        target.captive = true; target.escorted = u.id   // the leash: the band holds this prisoner
                        target.moves = 0; target.acted = true; target.path = []
                        gs.events.push({ type: 'unitCaptured', victim: target.civ, victimKind: target.kind, kind: u.kind, at: [tc, tr] })
                    }
                    target.hp = 1
                    break
                }
                target.hp = 0; target.alive = false; target.moves = 0; target.path = []
                uKilled = true   // #13312: the kill banks one more XP for the attacker
                if (target.naval) drownCargo(gs, target)
                gs.events.push({ type: 'kill', civ: u.civ, kind: u.kind, victim: target.civ, victimKind: target.kind, at: [tc, tr], ranged })
                sawKill = true
                if (!ranged && u.alive && domainOK(u, tl.terr)) { u.c = tc; u.r = tr; if (u.civ === BARB) pillageAt(gs, gs.tiles[ti]) }        // march in — one unit per tile holds
                if (u.alive && u.civ === 0) reveal(gs, 0, tc, tr, st.sight)
                break
            }
            if (target.civ === 0) grazedTo += hitTo   // #11740: the bleed of a player unit that lived to take it
            if (!ranged) {
                const hitFrom = Math.max(2, Math.round(30 * defEff / (atkEff + defEff)))
                u.hp -= hitFrom
                if (u.hp <= 0) {
                    u.hp = 0; u.alive = false; u.path = []
                    if (u.naval) drownCargo(gs, u)
                    gs.events.push({ type: 'kill', civ: target.civ, kind: target.kind, victim: u.civ, victimKind: u.kind, at: [u.c, u.r], ranged: false })
                    sawKill = true
                    break
                }
                if (u.civ === 0) grazedFrom += hitFrom
            }
        }
        // #13312: the attack banks experience — the kill is worth one more.
        // The dead bank nothing (grantXp carries the law), a band never promotes,
        // and the promotion speaks only through the event the UI already owns.
        grantXp(gs, u, uKilled ? 2 : 1)
        u.moves = 0; u.acted = true; u.fortified = false
        gs.events.push({ type: 'strike', civ: ociv, kind: u.kind, from: [ox, oy], to: [tc, tr], ranged })
        // #11740: a graze against a player unit that SURVIVED the exchange is now felt —
        // the UI answers it with a sound and a toast. A kill already owns the frame (and
        // its toast must not be overspoken by a second say() in the same batch), so a
        // sawKill exchange stays quiet here — the death is the louder news.
        if (!sawKill) {
            if (grazedTo > 0) gs.events.push({ type: 'graze', victimKind: target.kind, dmg: grazedTo, at: [tc, tr] })
            else if (grazedFrom > 0) gs.events.push({ type: 'graze', victimKind: u.kind, dmg: grazedFrom, at: [ox, oy], retal: true })
        }
        if (target.civ > 0 && target.civ !== BARB && u.civ < BARB) declareWar(gs, u.civ, target.civ)
        return true
    }
    const cityI = tl.city
    if (cityI >= 0 && gs.cities[cityI].alive && atWar(gs, u.civ, gs.cities[cityI].civ)) {
        if (u.naval && !(UNIT[u.kind] && UNIT[u.kind].ports)) return false   // the Trireme hovers; the age of sail storms ports
        const city = gs.cities[cityI]
        const wallMax = city.wallMax || CFG.cityHp
        let strikes = 0
        while (strikes++ < 4) {
            const atkEff = u.str * (0.5 + 0.5 * u.hp / u.maxHp) * (u.kind === 'CATAPULT' ? 2 : 1)
            const defEff = cityDefense(gs, city) * (0.5 + 0.5 * city.hp / wallMax)
            city.hp -= Math.max(3, Math.round(26 * atkEff / (atkEff + defEff)))
            gs.events.push({ type: 'siege', civ: u.civ, city: city.id, at: [tc, tr] })
            if (city.hp <= 0) {
                if (u.civ !== BARB) { captureCity(gs, city, u.civ); break }
                // #13232 scout round 2 — the original's rule, learned the hard way:
                // a barb band NEVER takes a city. It plunders it. The treasury bleeds,
                // the walls hold at 1 hp, and the city's guns still answer — the band
                // usually dies right here. (atWar(BARB,*) is always true, so without
                // this gate a band could raze your capital and end the run with no war
                // ever declared — drive-1: Roma gone at turn 10, playerCities 0.)
                city.hp = 1
                const loot = Math.min(Math.max(0, gs.civs[city.civ].gold), CFG.barbPlunder + 5 * city.size)
                gs.civs[city.civ].gold -= loot
                gs.events.push({ type: 'plunder', city: city.id, civ: city.civ, gold: loot, at: [tc, tr] })
                if (!ranged) u.hp -= Math.max(4, Math.round(30 * defEff / (atkEff + defEff)))
                if (u.hp <= 0) {
                    u.hp = 0; u.alive = false; u.path = []
                    if (u.naval) drownCargo(gs, u)
                    gs.events.push({ type: 'kill', civ: city.civ, kind: 'CITY', victim: u.civ, victimKind: u.kind, at: [u.c, u.r], ranged: false })
                }
                break
            }
            if (!ranged) u.hp -= Math.max(2, Math.round(22 * defEff / (atkEff + defEff)))
            if (u.hp <= 0) {
                u.hp = 0; u.alive = false; u.path = []
                if (u.naval) drownCargo(gs, u)
                gs.events.push({ type: 'kill', civ: city.civ, kind: 'CITY', victim: u.civ, victimKind: u.kind, at: [u.c, u.r], ranged: false })
                break
            }
        }
        u.moves = 0; u.acted = true
        gs.events.push({ type: 'strike', civ: ociv, kind: u.kind, from: [ox, oy], to: [tc, tr], ranged })
        if (city.civ !== BARB && u.civ < BARB) declareWar(gs, u.civ, city.civ)
        return true
    }
    const ci = tl.camp
    if (ci >= 0 && gs.camps[ci] && gs.camps[ci].alive) {
        const camp = gs.camps[ci]
        camp.hp -= Math.max(15, Math.round(30 * (0.5 + 0.5 * u.hp / u.maxHp)))
        gs.events.push({ type: 'raid', civ: u.civ, at: [tc, tr] })
        if (camp.hp <= 0) {
            camp.alive = false
            // #13369: razing the camp breaks every chain held at its gate — the
            // prisoners walk free the moment the walls fall (and the raiders are paid).
            for (const cap of gs.units) {
                if (cap.alive && cap.captive && cap.civ === 0 && cap.heldAt === camp.id) {
                    cap.captive = false; cap.heldAt = null; cap.escorted = null
                    gs.events.push({ type: 'captiveFreed', how: 'raid', kind: cap.kind, at: [cap.c, cap.r] })
                }
            }
            if (u.civ < BARB) { gs.civs[u.civ].gold += 12; gs.events.push({ type: 'campRazed', civ: u.civ, c: tc, r: tr }) }
        }
        u.moves = 0; u.acted = true
        return true
    }
    return false
}

// ---- the combat-odds forecast (#13343 — the cabinet was always computing these) ----
// The original opens a forecast before you commit: win odds, expected damage to
// both sides. Here combat is deterministic — the effective-strength exchange
// above, no dice — so the forecast is not an estimate, it IS the sim: run the
// same law doAttack runs over a copy of the HP ledger and read out what will
// happen to the point. The §49 golden pin forecasts each scenario and then
// fires it for real — forecast and strike must agree.
// Player-cursor law only: a band never forecasts (its city rule is plunder,
// #13232), and the AI carries its own evaluation. Pure — nothing mutates.
export function forecastAttack(gs, u, tc, tr) {
    if (!u || !u.alive || u.loaded || u.str <= 0 || u.moves <= 0) return { legal: false }
    if (u.civ >= BARB) return { legal: false }
    const d = hexDist([u.c, u.r], [tc, tr])
    const st = UNIT[u.kind]
    if (!st || d < 1 || d > Math.max(1, st.range)) return { legal: false }
    if (!inMap(tc, tr)) return { legal: false }
    const tl = gs.tiles[idx(tc, tr)]
    const ranged = d >= 2
    const target = unitAt(gs, tc, tr)
    if (target && target.alive && atWar(gs, u.civ, target.civ)) {
        if (u.naval && !target.naval) return { legal: false }   // the Trireme law, verbatim
        // the same ≤4-strike exchange doAttack runs — the river modifier reads
        // the target tile, defEff is struck BEFORE the wall of the first hit,
        // and the retaliation rides the same defEff (order is the law).
        let thp = target.hp, uhp = u.hp, dmgTo = 0, dmgFrom = 0, killTo = false, killSelf = false
        let strikes = 0
        while (strikes++ < 4) {
            const atkEff = u.str * (0.5 + 0.5 * uhp / u.maxHp) * (tl.river ? 0.9 : 1)
            const defEff = target.str * (0.5 + 0.5 * thp / target.maxHp) * (1 + defenseBonus(gs, target))
            const hitTo = Math.max(4, Math.round(34 * atkEff / (atkEff + defEff)))
            thp -= hitTo; dmgTo += hitTo
            if (thp <= 0) { thp = 0; killTo = true; break }
            if (!ranged) {
                const hitFrom = Math.max(2, Math.round(30 * defEff / (atkEff + defEff)))
                uhp -= hitFrom; dmgFrom += hitFrom
                if (uhp <= 0) { uhp = 0; killSelf = true; break }
            }
        }
        return { legal: true, kind: 'unit', dmgTo, dmgFrom, killTo, killSelf, hpTo0: target.hp, hpTo1: thp, hpMe0: u.hp, hpMe1: uhp, tKind: target.kind }
    }
    const cityI = tl.city
    if (cityI >= 0 && gs.cities[cityI].alive && atWar(gs, u.civ, gs.cities[cityI].civ)) {
        if (u.naval && !(UNIT[u.kind] && UNIT[u.kind].ports)) return { legal: false }
        const city = gs.cities[cityI]
        const wallMax = city.wallMax || CFG.cityHp
        let chp = city.hp, uhp = u.hp, dmgTo = 0, dmgFrom = 0, killTo = false, killSelf = false
        let strikes = 0
        while (strikes++ < 4) {
            const atkEff = u.str * (0.5 + 0.5 * uhp / u.maxHp) * (u.kind === 'CATAPULT' ? 2 : 1)
            const defEff = cityDefense(gs, city) * (0.5 + 0.5 * chp / wallMax)
            const hit = Math.max(3, Math.round(26 * atkEff / (atkEff + defEff)))
            chp -= hit; dmgTo += hit
            if (chp <= 0) { killTo = true; chp = 0; break }   // capture — a band would plunder, but bands never forecast
            if (!ranged) {
                const hitFrom = Math.max(2, Math.round(22 * defEff / (atkEff + defEff)))
                uhp -= hitFrom; dmgFrom += hitFrom
                if (uhp <= 0) { uhp = 0; killSelf = true; break }
            }
        }
        return { legal: true, kind: 'city', dmgTo, dmgFrom, killTo, killSelf, hpTo0: city.hp, hpTo1: chp, hpMe0: u.hp, hpMe1: uhp, tName: city.name }
    }
    const ci = tl.camp
    if (ci >= 0 && gs.camps[ci] && gs.camps[ci].alive) {
        // the raid is one blow, no return fire — the camp branch's own law
        const hit = Math.max(15, Math.round(30 * (0.5 + 0.5 * u.hp / u.maxHp)))
        const chp = gs.camps[ci].hp
        return { legal: true, kind: 'camp', dmgTo: hit, dmgFrom: 0, killTo: chp - hit <= 0, killSelf: false, hpTo0: chp, hpTo1: Math.max(0, chp - hit), hpMe0: u.hp, hpMe1: u.hp }
    }
    return { legal: false }
}

function captureCity(gs, city, civ) {
    const old = city.civ
    const wasCS = !!city.cs
    city.civ = civ
    city.wallMax = city.wallMax || CFG.cityHp
    city.hp = Math.floor(city.wallMax * 0.6)
    city.size = Math.max(1, Math.floor(city.size / 2))
    city.storedFood = 0; city.buildP = 0; city.queue = []
    if (wasCS) { city.cs = false; delete city.capital }
    for (const [nc, nr] of neighbors(city.c, city.r)) {
        const tl = gs.tiles[idx(nc, nr)]
        if (tl.owner === old) tl.owner = civ
    }
    gs.tiles[idx(city.c, city.r)].owner = civ
    gs.events.push({ type: 'capture', city: city.id, civ, old, capital: city.capital })
    if (wasCS) {
        if (civ < CIVS.length) { if (civ < CS0) gs.civs[civ].gold += CFG.csTribute; gs.events.push({ type: 'csTaken', cs: old, by: civ, tribute: civ < CS0 ? CFG.csTribute : 0 }) }
        for (let x = 0; x < CS0; x++) if (gs.cs[x][old]) { gs.cs[x][old].ally = false; gs.cs[x][old].fallen = true }
    }
    // #375 item 2 + #1777 + #11765 — capital capture ≠ extinction, and the
    // realm's fate is a CHOICE, not a script: when a major civ's ORIGINAL
    // capital falls to another major, the realm KNEELS — the seat is spoken
    // for, the palace walks to the largest surviving city, and the victor's
    // sword decides what happens next (applyKneelChoice): the realm kneels as
    // a PUPPET (tribute pays uphill, no war, no settlers), is LIBERATED (walks
    // free with the victor's gift, friendly to the crown that freed it), or is
    // ANNEXED (every city and the treasury pass to the victor — but annexed
    // provinces carry unrest, and unrest can defect to a rival). While the
    // choice hangs, the front stays hot and the casus belli is spoken at the
    // kneeling. The arcade HUD pill still tracks one honest number: ORIGINAL
    // rival capitals that have fallen — three kneelings and the world is yours.
    const fellCapital = !!city.capital && old < BARB && civ < BARB && civ !== old && old !== 0
    // a realm kneels only if a body remains to kneel — the last city fallen
    // with the seat goes the honest extinction path below, never a pending sword.
    const holds = gs.cities.some((c) => c.alive && c.civ === old && c.id !== city.id)
    const origFall = fellCapital && !!city.orig && gs.civs[old].vassal == null && gs.civs[old].fate == null && holds
    if (fellCapital) delete city.capital
    declareWar(gs, civ, old)
    if (origFall) {
        gs.civs[old].fate = 'pending'
        gs.civs[old].fateBy = civ
        gs.events.push({ type: 'kneel', civ: old, by: civ, capital: city.name, casus: 'the realm still stands elsewhere — it kneels for the seat, not for the sword' })
        relocatePalace(gs, old)
    } else if (fellCapital) {
        // a seat that already moved falls too: the palace walks on, no second
        // kneeling — the realm was spoken for at its first capital.
        gs.events.push({ type: 'civFall', civ: old, by: civ, capital: city.name })
        relocatePalace(gs, old)
    }
    if (civ < BARB) reveal(gs, civ, city.c, city.r, CFG.sightCity)
    checkCivDeath(gs)
}

// #11765 — the fate of a kneeling realm, spoken by the victor's sword.
// PUPPET: the realm keeps its banner and pays tribute uphill (one gold per
// population point — never the whole purse), never starts a war, never sends
// out settlers. LIBERATE: the realm walks free with the victor's gift and
// treats the liberating crown as a friend — the captured seat stays war
// booty, so the domination count stands. ANNEX: every city and the whole
// treasury pass to the victor, but each annexed city carries UNREST — and
// unrest can defect to the nearest living rival crown (rebellionSweep).
export function applyKneelChoice(gs, civ, fate) {
    const C = gs.civs[civ]
    if (!C || !C.alive || C.fate !== 'pending') return 'no realm waits on that choice'
    if (fate !== 'puppet' && fate !== 'liberate' && fate !== 'annex') return 'the court knows three fates: puppet, liberate, annex'
    const by = C.fateBy
    const k = Math.min(civ, by) + '-' + Math.max(civ, by)
    const seat = gs.origCapOf[civ] != null ? gs.cities[gs.origCapOf[civ]] : null
    const seatName = seat ? seat.name : 'THE SEAT'
    const peace = { type: 'peace', a: Math.min(civ, by), b: Math.max(civ, by), forced: true, why: 'kneeling' }
    if (fate === 'puppet') {
        C.vassal = by
        C.fate = null; C.fateBy = null; C.liberatedBy = null
        delete gs.wars[k]
        gs.peaceTurn[k] = gs.turn
        gs.events.push(peace)
        gs.events.push({ type: 'civFall', civ, by, capital: seatName, vassal: true })
        return true
    }
    if (fate === 'liberate') {
        C.fate = null; C.fateBy = null
        C.liberatedBy = by
        delete gs.wars[k]
        gs.peaceTurn[k] = gs.turn
        const gift = gs.civs[by].alive ? Math.min(CFG.liberateGold, gs.civs[by].gold) : 0
        gs.civs[by].gold -= gift
        C.gold += gift
        gs.events.push(peace)
        gs.events.push({ type: 'liberated', civ, by, gold: gift, capital: seatName })
        return true
    }
    // annex — the realm is erased from the map; its cities carry unrest.
    let taken = 0
    for (const ct of gs.cities) {
        if (!ct.alive || ct.civ !== civ) continue
        ct.civ = by; ct.unrest = 2; taken++
        for (const [nc, nr] of neighbors(ct.c, ct.r)) { const tl = gs.tiles[idx(nc, nr)]; if (tl.owner === civ) tl.owner = by }
        gs.tiles[idx(ct.c, ct.r)].owner = by
    }
    gs.civs[by].gold += C.gold
    C.gold = 0
    C.fate = null; C.fateBy = null
    delete gs.wars[k]
    gs.peaceTurn[k] = gs.turn
    gs.events.push(peace)
    gs.events.push({ type: 'civFall', civ, by, capital: seatName, annexed: true, cities: taken })
    checkCivDeath(gs)
    return true
}

// #11765 — AI overlords weigh the kneeling fate by strength and whim: a much
// greater crown annexes the weak half the time; a merciful one (a fifth of
// rolls) liberates; the rest kneel as puppets. Deterministic on (civ, turn, seed).
function selectAIFate(gs, civ) {
    const by = gs.civs[civ].fateBy
    const mine = gs.cities.filter((c) => c.alive && c.civ === civ).length
    const theirs = gs.cities.filter((c) => c.alive && c.civ === by).length
    if (theirs >= mine * 2 && hash2(civ, gs.turn, gs.seed ^ 0xa55e) < 0.5) return 'annex'
    if (hash2(civ, gs.turn, gs.seed ^ 0x11b3) < 0.2) return 'liberate'
    return 'puppet'
}

// #11765 — the fates are decided at the turn's close, before the crowns move:
// AI overlords choose; a player's unanswered choice defaults to the yoke (the
// harness never waits on a modal). Dead realms are skipped — nothing kneels
// below a cold throne.
function fateSweep(gs) {
    for (const c of gs.civs) {
        if (!c.alive || c.fate !== 'pending') continue
        const by = c.fateBy
        // a crown that fell while the choice hung frees the realm by default —
        // no sword left to hold the yoke; a player crown's unanswered choice
        // defaults to the yoke (the harness never waits on a modal).
        const fate = !gs.civs[by] || !gs.civs[by].alive ? 'liberate' : (by === 0 ? 'puppet' : selectAIFate(gs, c.id))
        applyKneelChoice(gs, c.id, fate)
    }
}

// #11765 — annexed provinces burn: each unresting city rolls to defect to the
// nearest living rival crown (tiles and all). With no rival left to run to,
// the uprising is crushed and the unrest settles.
function rebellionSweep(gs) {
    for (const ct of gs.cities) {
        if (!ct.alive || !ct.unrest) continue
        if (hash2(ct.id, gs.turn, gs.seed ^ 0xb001) >= CFG.annexRebelChance) continue
        const from = ct.civ
        let best = null, bd = 1e9
        for (const c of gs.civs) {
            if (!c.alive || c.barb || c.cs || c.id === from) continue
            const cap = gs.capitalOf[c.id] != null ? gs.cities[gs.capitalOf[c.id]] : null
            if (!cap || !cap.alive) continue
            const d = hexDist([ct.c, ct.r], [cap.c, cap.r])
            if (d < bd) { bd = d; best = c.id }
        }
        if (best == null) { ct.unrest = 0; continue }
        ct.civ = best
        ct.unrest = 0
        for (const [nc, nr] of neighbors(ct.c, ct.r)) { const tl = gs.tiles[idx(nc, nr)]; if (tl.owner === from) tl.owner = best }
        gs.tiles[idx(ct.c, ct.r)].owner = best
        reveal(gs, best, ct.c, ct.r, CFG.sightCity)
        gs.events.push({ type: 'rebel', city: ct.id, name: ct.name, from, to: best })
    }
}

// The head of the snake cut off, the body walks: the surviving largest city
// (ties: the older one) takes the palace star, and the world's maps of seats
// update with it. No palace, no realm — checkCivDeath draws that line.
function relocatePalace(gs, civ) {
    let best = null
    for (const ct of gs.cities) {
        if (!ct.alive || ct.civ !== civ || ct.capital) continue
        if (!best || ct.size > best.size || (ct.size === best.size && ct.id < best.id)) best = ct
    }
    if (!best) return false
    best.capital = true
    gs.capitalOf[civ] = best.id
    gs.events.push({ type: 'palace', civ, city: best.id, name: best.name })
    return true
}

function checkCivDeath(gs) {
    for (const civ of gs.civs) {
        if (civ.barb || !civ.alive) continue
        if (!gs.cities.some((c) => c.alive && c.civ === civ.id)) {
            civ.alive = false
            gs.events.push({ type: 'civDead', civ: civ.id })
            // #1777: an overlord that dies cannot hold anyone's knee — its
            // vassals cast off the yoke the same tick the throne goes cold.
            for (const v of gs.civs) if (v.alive && v.vassal === civ.id) { v.vassal = null; gs.events.push({ type: 'unbound', civ: v.id, from: civ.id }) }
        }
    }
}

export function stepToward(gs, u, tgt) {
    let best = null, bd = hexDist([u.c, u.r], tgt)
    for (const [nc, nr] of neighbors(u.c, u.r)) {
        if (!landFree(gs, nc, nr)) continue
        const d = hexDist([nc, nr], tgt)
        if (d < bd) { bd = d; best = [nc, nr] }
    }
    return best
}
function stepTowardSea(gs, u, tgt) {
    let best = null, bd = hexDist([u.c, u.r], tgt)
    for (const [nc, nr] of neighbors(u.c, u.r)) {
        if (!isWater(gs, nc, nr) || unitAt(gs, nc, nr)) continue
        const d = hexDist([nc, nr], tgt)
        if (d < bd) { bd = d; best = [nc, nr] }
    }
    return best
}
function navalTarget(gs, civ, u) {
    // a ship's prey is other ships; Stage 8 galleons also hunt ports from the sea
    let best = null, bd = 9
    for (const x of gs.units) {
        if (!x.alive || !x.naval || !atWar(gs, civ, x.civ)) continue
        const d = hexDist([u.c, u.r], [x.c, x.r])
        if (d < bd) { bd = d; best = [x.c, x.r] }
    }
    if (UNIT[u.kind] && UNIT[u.kind].ports) {
        for (const ct of gs.cities) {
            if (!ct.alive || !atWar(gs, civ, ct.civ)) continue
            const d = hexDist([u.c, u.r], [ct.c, ct.r])
            if (d >= 1 && d * 1.4 < bd) { bd = d * 1.4; best = [ct.c, ct.r] }
        }
    }
    return best
}

// advance every unit's animation one tick: walk along its path spending moves.
function animateUnits(gs) {
    gs._anim = []
    for (const u of gs.units) {
        if (!u.alive || u.loaded) continue
        if (u.path && u.path.length) {
            u._p = (u._p || 0) + 1
            if (u._p >= 9) {
                u._p = 0
                const [nc, nr] = u.path[0]
                const cost = roadCost(gs, u, nc, nr)
                if (u.moves < cost) { u.path = []; continue }
                if (unitAt(gs, nc, nr)) { u.path = []; continue }
                u._from = [u.c, u.r]
                u.c = nc; u.r = nr; u.moves -= cost; u.path.shift(); u.acted = true
                // #11707: entering an enemy-adjacent tile ends the walk — the
                // unit stands where it entered; its moves stay spendable on the
                // fight ("stops the unit or must be fought").
                if (inEnemyZoc(gs, u, nc, nr)) zocHalt(gs, u)
                gs._anim.push({ id: u.id, civ: u.civ, kind: u.kind })
                if (u.civ === 0) reveal(gs, 0, nc, nr, u.kind === 'WARRIOR' ? CFG.sightWarrior : CFG.sightSettler)
            }
        }
    }
}

// end the player's visible unit moves: stop everyone, run AI, run barbarians,
// resolve cities (economy, production, bombardment), heal the unwounded,
// advance the turn.
function endPlayerTurn(gs) {
    for (const u of gs.units) { if (u.civ === 0 && u.alive && !u.loaded) { u.path = []; u.fortified = !u.acted } }
    fateSweep(gs)         // #11765: the sword's choice is spoken before the crowns move
    for (const civ of gs.civs) { if (!civ.player && !civ.barb && !civ.cs && civ.alive) aiTurn(gs, civ.id) }
    barbarianTurn(gs)
    rebellionSweep(gs)    // #11765: annexed provinces may defect to a rival crown
    sweepMeetings(gs)
    for (const cs of CIVS) if (cs.cs && gs.civs[cs.id].alive) cityStateTurn(gs, cs.id)
    advanceBuilds(gs)
    for (const civ of gs.civs) if (!civ.barb && !civ.cs) resolveCiv(gs, civ.id)
    // #2065 supply lines: an unsupplied hull wears at sea — and one worn to
    // nothing goes down with her hold, exactly like a battle-kill at sea.
    const seaSets = {}
    for (const u of gs.units) {
        if (!u.alive || u.loaded || !u.naval) continue
        if (seaSets[u.civ] === undefined) seaSets[u.civ] = suppliedSea(gs, u.civ)
        u.supplied = seaSets[u.civ].has(idx(u.c, u.r))
        if (u.supplied) continue
        u.hp -= CFG.navalAttrition
        gs.events.push({ type: 'wear', civ: u.civ, kind: u.kind, at: [u.c, u.r], hp: Math.max(0, u.hp) })
        if (u.hp <= 0) {
            u.alive = false
            drownCargo(gs, u)
            gs.events.push({ type: 'shipLost', civ: u.civ, kind: u.kind, at: [u.c, u.r], why: 'supply' })
        }
    }
    sweepCaptives(gs)   // #13369: every phase that can kill has run — orphans walk free before the turn turns
    gs.turn++
    gs.phase = 'player'
    for (const u of gs.units) {
        if (!u.alive || u.loaded) continue
        if (!u.acted && !(u.naval && u.supplied === false)) {
            // #2065: no recovery afloat beyond the port horizon — friendly
            // waters feed the crew; empty ocean does not.
            const home = inMap(u.c, u.r) && gs.tiles[idx(u.c, u.r)].owner === u.civ
            const h = (home ? CFG.healHome : CFG.healField) + (u.fortified && home ? CFG.healFortify : 0)
            u.hp = Math.min(u.maxHp, u.hp + h)
        }
        u.acted = false
        u.moves = u.maxMoves
        u.zoc = false   // #11707: the frontier's hold lasts one turn
        if (u.civ !== 0) u.fortified = false
    }
    gs.selected = gs.units.find((u) => u.civ === 0 && u.alive && !u.captive)?.id ?? -1   // #13369: the turn never opens on a prisoner
    for (const civ of gs.civs) { clearVisible(gs, civ.id); const own = gs.units.filter((u) => u.civ === civ.id && u.alive && !u.loaded)
        for (const u of own) reveal(gs, civ.id, u.c, u.r, u.kind === 'WARRIOR' ? CFG.sightWarrior : CFG.sightSettler)
        for (const ct of gs.cities) if (ct.civ === civ.id && ct.alive) reveal(gs, civ.id, ct.c, ct.r, CFG.sightCity) }
    checkEnd(gs)
}

function pumpCityQueue(gs, city) {
    city.queue = city.queue || []
    city.bld = city.bld || {}
    while (city.queue.length) {
        const kind = city.queue[0]
        if (bldKind(kind)) {                                        // #2671: a named building rises here
            const id = kind.slice(BLD_PREFIX.length)
            if (!BUILDINGS[id] || city.bld[id] || !hasTech(gs, city.civ, BUILDINGS[id].tech)) {
                city.queue.shift(); continue                        // stale order — tech lost, twice built
            }
            if (city.buildP < BUILDINGS[id].cost) break
            city.buildP -= BUILDINGS[id].cost; city.queue.shift()
            city.bld[id] = true
            gs.events.push({ type: 'building', civ: city.civ, city: city.id, id, name: BUILDINGS[id].name, c: city.c, r: city.r })
            continue
        }
        if (arkKind(kind)) {                                          // #2077: Ark plates are city industry
            const pi = arkPartOfKind(kind)
            if (pi < 0) { city.queue.shift(); continue }
            if (((gs.arkParts[city.civ] >> pi) & 1) === 1) {         // the realm welded it elsewhere first
                city.queue.shift()
                gs.events.push({ type: 'arkLost', civ: city.civ, part: pi, name: ARK_PARTS[pi].name, city: city.id })
                continue
            }
            if (city.buildP < ARK_PARTS[pi].cost) break
            city.buildP -= ARK_PARTS[pi].cost; city.queue.shift()
            gs.arkParts[city.civ] |= 1 << pi
            gs.ark[city.civ] = Math.min(CFG.arkShields, gs.ark[city.civ] + ARK_PARTS[pi].cost)
            gs.events.push({ type: 'arkPart', civ: city.civ, part: pi, name: ARK_PARTS[pi].name, city: city.id, prog: gs.ark[city.civ], need: CFG.arkShields })
            gs.events.push({ type: 'ark', civ: city.civ, prog: gs.ark[city.civ], need: CFG.arkShields })
            if (arkPartsDone(gs, city.civ) === ARK_PARTS.length) gs.events.push({ type: 'arkLaunch', civ: city.civ })
            continue
        }
        if (WONDER[kind] && gs.wonders[kind] != null) {           // lost the race while it sat in the queue
            city.queue.shift()
            gs.events.push({ type: 'wonderLost', civ: city.civ, id: kind, by: gs.wonders[kind] })
            continue
        }
        const cost = WONDER[kind] ? WONDER[kind].cost : unitCost(gs, city.civ, kind)
        if (city.buildP < cost) break
        if (WONDER[kind]) {
            city.buildP -= cost; city.queue.shift()
            gs.wonders[kind] = city.civ
            gs.events.push({ type: 'wonderBuilt', civ: city.civ, id: kind, city: city.id, c: city.c, r: city.r })
            for (const q of gs.cities) {
                if (q.alive && q !== city && q.queue && q.queue.includes(kind)) {
                    q.queue = q.queue.filter((k) => k !== kind)
                    gs.events.push({ type: 'wonderLost', civ: q.civ, id: kind, by: city.civ })
                }
            }
            continue
        }
        const st = UNIT[kind]
        const at = st && st.naval ? firstFreeSea(gs, city.c, city.r)
            : landFree(gs, city.c, city.r) ? [city.c, city.r] : firstFreeAround(gs, city.c, city.r)
        if (!at || unitAt(gs, at[0], at[1]) || (st && st.naval ? !isWater(gs, at[0], at[1]) : !landFree(gs, at[0], at[1]))) break   // no room: points keep banking
        city.buildP -= cost; city.queue.shift()
        spawnUnit(gs, city.civ, kind, at[0], at[1])
        gs.events.push({ type: 'build', civ: city.civ, city: city.id, unit: kind })
    }
}

function resolveCiv(gs, civ) {
    const C = gs.civs[civ]
    const net = resourceNetwork(gs, civ)
    const cr = connectedResources(gs, civ, net)
    const hs = happinessOf(gs, civ)          // Stage 5: the realm's mood for this turn
    let fSur = 0, gold = 0, sci = 0, cult = 0, prod = 0
    for (const city of gs.cities) {
        if (city.civ !== civ || !city.alive) continue
        // #13232: the garrison repairs the walls — a city heals between wars
        // (the same +4 rate the city-state militia uses), so one surviving
        // siege or a barb band's plunder scars it for a few turns, not forever.
        city.hp = Math.min(city.wallMax || CFG.cityHp, city.hp + 4)
        const y = cityYield(gs, city)   // includes connected strategic bonuses + policy modifiers
        fSur += y.f - city.size * 2            // each citizen eats 2
        gold += y.g; sci += y.sci; cult += y.cult; prod += y.p
        city.culture = (city.culture || 0) + y.cult   // culture banks per city, borders eat it later
        const fsur = y.f - city.size * 2
        city.storedFood += fsur + (hs.happy && fsur > 0 ? Math.ceil(fsur * CFG.happyGrowth) : 0)   // happy people have big families
        const need = CFG.growBase + CFG.growStep * (city.size - 1) - (hasTech(gs, civ, 'POTTERY') ? 2 : 0)
        if (!hs.unhappy) while (city.storedFood >= need && city.size < 9) { city.storedFood -= need; city.size++; gs.events.push({ type: 'grow', civ, city: city.id, size: city.size }) }
        if (city.storedFood < 0) city.storedFood = 0
        // production queue: bank shields, deliver units/wonders when the cost is met
        city.buildP = (city.buildP || 0) + y.p
        city.queue = city.queue || []
        pumpCityQueue(gs, city)
        // city bombardment: one adjacent enemy unit per turn, weakest first
        let victim = null, vh = 1e9
        for (const [nc, nr] of neighbors(city.c, city.r)) {
            const en = unitAt(gs, nc, nr)
            if (en && en.alive && atWar(gs, civ, en.civ) && en.hp < vh) { vh = en.hp; victim = en }
        }
        if (victim) {
            const strike = CFG.cityStrike + (hasTech(gs, civ, 'MATHEMATICS') ? 4 : 0)
            victim.hp -= Math.max(6, Math.round(strike * (0.5 + 0.5 * city.hp / (city.wallMax || CFG.cityHp))))
            gs.events.push({ type: 'cityStrike', civ, city: city.id, at: [victim.c, victim.r] })
            if (victim.hp <= 0) {
                victim.alive = false; victim.hp = 0; victim.path = []
                if (victim.naval) drownCargo(gs, victim)
                gs.events.push({ type: 'kill', civ, kind: 'CITY', victim: victim.civ, victimKind: victim.kind, at: [victim.c, victim.r] })
            }
        }
    }
    // luxury caravans: each unique connected luxury pays once, empire-wide
    const KN = gs.resKnown ? gs.resKnown[civ] : null
    let lux = 0
    for (const id of cr) {
        if (KN && !KN[id]) {
            KN[id] = 1
            gs.events.push({ type: RES[id].lux ? 'luxury' : 'strategic', civ, id })
        }
        if (RES[id].lux) lux++
    }
    gold += CFG.luxGold * lux; cult += CFG.luxCult * lux
    // Stage 7: signed trade pacts pay both crowns; allied city-states pay pensions
    for (const k of Object.keys(gs.trade)) {
        const [x, y] = k.split('-').map(Number)
        if (x === civ || y === civ) gold += CFG.tradeGold
    }
    for (const cs of CIVS) {
        if (!cs.cs || !gs.civs[cs.id].alive) continue
        const info = gs.cs[civ][cs.id]
        if (info && info.ally) { gold += cs.allyGold || 0; sci += cs.allySci || 0; cult += cs.allyCult || 0 }
    }
    if (gs.wonders && gs.wonders.COLOSSUS === civ) gold += CFG.colossusGold * lux   // bronze giants guard the caravans
    if (hs.happy) gold = Math.round(gold * (1 + CFG.happyGold))   // happy markets tip the till
    // Stage 6: every city sings its people toward legend — one point of each
    // type per city, an extra engineer at the palace, a merchant per luxury.
    const G = gs.gp[civ]
    const myCities = gs.cities.filter((c) => c.alive && c.civ === civ).length
    const gpPalace = gs.cities.some((c) => c.alive && c.civ === civ && c.capital) ? CFG.gpPalace : 0
    G.pts.ENGINEER += myCities + gpPalace
    G.pts.SCIENTIST += myCities
    G.pts.MERCHANT += myCities + CFG.gpLux * lux
    for (const t of GP_TYPES) {
        const now = G.pts[t] >= gpThreshold(gs, civ, t)
        if (now && !G.ready[t]) { G.ready[t] = true; gs.events.push({ type: 'gpReady', civ, kind: t, need: gpThreshold(gs, civ, t), cost: gpCost(gs, civ, t) }) }
        if (!now) G.ready[t] = false
    }
    C.gold += gold; C.science += sci; C.culture += cult
    // #1777 + #11765: a kneeling realm's treasury flows uphill — but no longer
    // the whole purse. Tribute is counted in hearths: one gold per population
    // point of the vassal's cities, capped at what the till can bear, and it
    // stops the moment the vassal takes up arms against its overlord again.
    if (C.vassal != null && gs.civs[C.vassal].alive && !atWar(gs, civ, C.vassal)) {
        const pop = gs.cities.reduce((s, ct) => s + (ct.alive && ct.civ === civ ? ct.size : 0), 0)
        const gold = Math.min(C.gold, pop * CFG.vassalTribute)
        if (gold > 0) {
            gs.civs[C.vassal].gold += gold
            gs.events.push({ type: 'tribute', civ, to: C.vassal, gold })
            C.gold -= gold
        }
    }
    // Polish pass #375-4: culture and tourism split. The visitor book is a
    // second, unspendable ledger: tourists come for what there IS to see —
    // every completed wonder pays its crown, every connected luxury sends a
    // caravan, and half of this turn's culture (rounded up) is plain fame.
    const myWonders = WONDER_IDS.filter((id) => gs.wonders && gs.wonders[id] === civ).length
    const tour = Math.ceil(cult / 2) + CFG.wonderTour * myWonders + lux
    C.tourism = (C.tourism || 0) + tour
    const mood = hs.net >= 1 ? 'happy' : hs.net < 0 ? 'unhappy' : 'content'
    if (mood !== C.happyState) { C.happyState = mood; C.happyNet = hs.net; gs.events.push({ type: 'happy', civ, net: hs.net, state: mood }) }
    C.happyNet = hs.net
    // research: spend this turn's science on the current tech (overflow carries)
    const R = gs.tech[civ]
    if (!R.research) { const av = availableTechs(gs, civ); if (av.length) R.research = av[0] }
    if (R.research) {
        R.prog += sci
        const t = TECH[R.research]
        if (R.prog >= t.cost) {
            R.prog -= t.cost
            R.known[R.research] = true
            gs.events.push({ type: 'tech', civ, id: R.research })
            applyLearn(gs, civ, R.research)
            R.research = null
        }
    }
    // Stage 8: lifetime culture outlives every policy purchase — it is the
    // ledger the culture victory reads, and it never gets spent.
    C.cultureEarned = (C.cultureEarned || 0) + cult
    // Stage 8 (#2077): the beaker faucet is OFF. Since Spaceflight, the hull is
    // welded city by city with production shields (pumpCityQueue — one plate at
    // a time per yard, any order, parallel cities); science funds research like
    // any other turn. Delivered plates announce themselves where they close.
    const eraNow = highestEra(gs, civ)
    if (eraNow > (C.era == null ? -1 : C.era)) { C.era = eraNow; if (eraNow >= 1) gs.events.push({ type: 'era', civ, era: eraNow }) }
    spreadBorders(gs, civ)
    gs.events.push({ type: 'turnEnd', civ, gold, sci, cult, prod, fSur, tour })
}

function highestEra(gs, civ) {
    let e = -1
    const K = gs.tech[civ].known
    for (const id of TECH_IDS) if (K[id] && TECH[id].era > e) e = TECH[id].era
    return e
}

// Stage 8: the three real victories, judged for any major. DOMINATION first
// (the pen and the sword), then SCIENCE (the Ark), then CULTURE — which since
// polish pass #375-4 is judged on TOURISM, not the lifetime culture record:
// the visitor book past the threshold, strictly ahead of every living rival's
// visitor book. Rome's arcade milestone (golden age) stays behind them; a
// rival achieving any of the three first ends the game the other way.
// #2122 THE ERA CURVE (Brave New World, Firaxis 2013): the visitor book is
// not raw arithmetic. Each civ's tourism is judged AGAINST EACH RIVAL with a
// modifier for the era gap — an age ahead, your wonders dazzle a cradle-born
// court double over: ×2 for every era of lead (×4 two ages ahead…). Same era
// or behind reads ×1, so the old strict-lead law stands untouched byte for
// byte. Pure law over stored state: C.era is the existing six-era mark
// (derived from the known techs already folded into stateHash) — no new
// state, nothing for the hash to learn. The threshold stays RAW: the curve
// never crowns a book under the bar. eraCurve and cultureBeats are exported
// so the VICTORY panel and the sim walk one road — law and paint cannot drift
// (the bulletinRows lesson).
export function eraCurve(myEra, rEra) {
    return 2 ** Math.max(0, (myEra == null ? -1 : myEra) - (rEra == null ? -1 : rEra))
}

// The single shared walk: does civ's visitor book out-shine rival rid's,
// era curve included? Pairwise-relative like the original: both sides may
// satisfy "beat everyone" at once (crowns are first-past-the-post — checkEnd
// judges Rome, then the majors, exactly as the other crowns already were).
export function cultureBeats(gs, civ, rid) {
    return (gs.civs[civ].tourism || 0) * eraCurve(gs.civs[civ].era, gs.civs[rid].era) > (gs.civs[rid].tourism || 0)
}

// #2128 item 1+4: era crossings ride the log, they don't whisper. When a civ
// enters an era the note says what changed on the curve: a court ahead of every
// living rival now books double against the young; a rival catching or passing
// Rome's age closes (or flips) Rome's own ×2. Crossings that change nobody's
// standing return '' — silence for noise, news for the board. Pure law over
// stored state; the component only paints what this returns.
export function eraCrossNote(gs, civ, era) {
    const mark = (c) => (c.era == null ? -1 : c.era)
    const rivals = gs.civs.filter((c) => !c.barb && !c.cs && c.alive && c.id !== civ)
    if (civ === 0) return rivals.length && rivals.every((c) => mark(c) < era) ? 'your tourists now count double against younger courts' : ''
    const parts = []
    if (rivals.length && rivals.every((c) => mark(c) < era)) parts.push('their tourists now count double against younger courts')
    const pEra = mark(gs.civs[0])
    if (era === pEra) parts.push('they have closed the age gap with Rome — neither book counts double')
    else if (era > pEra) parts.push('they have outaged Rome — their book counts double against yours')
    return parts.join(' · ')
}

// #2128 items 3+4: the era-bought culture crown, in numbers. When your tourism
// crowns only because the curve lifted you over a RAW leader, the victory panel
// says so — raw trail vs adjusted win — and the sting rides the era gap.
// null when the raw book led everyone (a plain crown keeps the #375-4 copy).
// Mirrors victoryFor's neededCurve test (index.jsx and this walk one road).
export function eraBoughtInfo(gs) {
    const mine = Math.floor(gs.civs[0].tourism || 0)
    const rivals = gs.civs.filter((c) => !c.barb && !c.cs && c.alive && c.id !== 0)
    const above = rivals.filter((c) => Math.floor(c.tourism || 0) >= mine)
    if (!above.length) return null
    const worst = above.reduce((a, b) => ((b.tourism || 0) > (a.tourism || 0) ? b : a))
    const theirs = Math.floor(worst.tourism || 0)
    return { raw: mine, theirs, name: CIVS[worst.id].name, mult: eraCurve(gs.civs[0].era, worst.era), gap: Math.max(1, (gs.civs[0].era == null ? -1 : gs.civs[0].era) - (worst.era == null ? -1 : worst.era)) }
}

function victoryFor(gs, civ) {
    if (!gs.civs[civ].alive) return null
    // #1777: DOMINATION counts ORIGINAL capitals, forever fallen — whoever
    // holds them, whether their owners kneel as puppets or were ground out of
    // existence. The original judged the world by its captured thrones, and
    // the HUD pill and this law now speak the identical number.
    const fallen = (r) => { const oc = gs.origCapOf[r] != null ? gs.cities[gs.origCapOf[r]] : null; return oc ? oc.civ !== r : !gs.civs[r].alive }
    if (gs.civs.every((c) => c.barb || c.cs || c.id === civ || !c.alive || fallen(c.id))) {
        // #1783 item 5: kneeling realms are held by the court, not the garrison —
        // when puppets survive the conquest, the copy honours them. Kneelers bound
        // to anyone else unbind when their overlord's throne goes cold (sim.js
        // vassal-castoff), so vassal === civ is the honest count at crowning.
        const kneel = gs.civs.filter((c) => !c.barb && !c.cs && c.alive && c.vassal === civ).length
        return kneel > 0
            ? `Domination — ${kneel} realm${kneel > 1 ? 's kneel' : ' kneels'} to your court; the rest of the world flies your colours`
            : 'Domination — every rival capital flies your colours'
    }
    if (hasTech(gs, civ, 'SPACEFLIGHT') && gs.ark[civ] >= CFG.arkShields && arkPartsDone(gs, civ) === ARK_PARTS.length) return 'Science — Cockpit, Booster, Stasis and Launch are welded; the Ark leaves the ground, and the future is yours'
    const mine = gs.civs[civ].tourism || 0
    if (mine >= CFG.tourismWin && gs.civs.every((c) => c.barb || c.cs || c.id === civ || !c.alive || cultureBeats(gs, civ, c.id))) {
        // #2122: a crown that needed the era curve says so — the raw crowd
        // alone did not win this; a plain lead keeps the #375-4 line verbatim.
        const neededCurve = gs.civs.some((c) => !c.barb && !c.cs && c.alive && c.id !== civ && (c.tourism || 0) >= mine)
        return neededCurve
            ? 'Culture — travellers cross seas for your wonders; a younger age dazzles courts still in the old'
            : 'Culture — travellers cross seas for your wonders; no court in the world shines brighter'
    }
    return null
}

function checkEnd(gs) {
    const mine = victoryFor(gs, 0)
    if (mine) { gs.end = 'win'; gs.endWhy = mine; return }
    const cap = gs.capitalOf[0] != null ? gs.cities[gs.capitalOf[0]] : null
    if (cap && cap.alive && cap.civ === 0 && cap.size >= CFG.capitalSizeToWin) { gs.end = 'win'; gs.endWhy = `${cap.name} reached size ${cap.size}`; return }
    for (const c of [1, 2, 3]) {
        const rv = victoryFor(gs, c)
        if (rv) { gs.end = 'lose'; gs.endWhy = `${CIVS[c].name} won by ${rv.split('—')[0].trim().toLowerCase()} first`; return }
    }
    if (!gs.civs[0].alive || (gs.capitalOf[0] != null && gs.cities[gs.capitalOf[0]].civ !== 0)) { gs.end = 'lose'; gs.endWhy = 'your capital has fallen'; return }
    if (gs.turn > CFG.turnLimit) { gs.end = 'lose'; gs.endWhy = `turn limit ${CFG.turnLimit} passed with no victory` }
}

function pillageAt(gs, tl) {
    let hit = false
    if (tl.imp) { tl.imp = null; hit = true }
    if (tl.road) { tl.road = false; hit = true }
    if (tl.build) { const w = gs.units.find((u) => u.id === tl.build.by); if (w) w.busy = null; tl.build = null; hit = true }
    if (hit) gs.events.push({ type: 'pillage', c: tl.c, r: tl.r })
    return hit
}

// ------------------------------------------------------------------- AI turn --
// Each AI civ: settlers expand to good nearby land; warriors/archers seek
// enemies and (once strong) capitals when at war; cities queue settlers and,
// in wartime, military units. From CFG.warDeclareTurn a healthy rival may
// declare war on you on a deterministic pseudo-roll.
function findTarget(gs, civ, u, radius) {
    let best = null, bs = 1e9
    for (const x of gs.units) {
        if (!x.alive || x.loaded || x.captive || !atWar(gs, civ, x.civ)) continue   // #13369: a prisoner is baggage, not prey — no band or crown strikes what is already chained
        const d = hexDist([u.c, u.r], [x.c, x.r])
        if (d <= radius && d < bs) { bs = d; best = [x.c, x.r] }
    }
    for (const ct of gs.cities) {
        if (!ct.alive || !atWar(gs, civ, ct.civ)) continue
        const d = hexDist([u.c, u.r], [ct.c, ct.r])
        if (d <= radius && d * 1.6 < bs) { bs = d * 1.6; best = [ct.c, ct.r] }
    }
    if (civ !== BARB) for (const cp of gs.camps) {
        if (!cp.alive) continue
        const d = hexDist([u.c, u.r], [cp.c, cp.r])
        if (d <= radius && d * 1.25 < bs) { bs = d * 1.25; best = [cp.c, cp.r] }
    }
    return best
}

const AI_TECH_ORDER = ['ARCHERY', 'BRONZE_WORKING', 'THE_WHEEL', 'POTTERY', 'AGRICULTURE', 'MASONRY', 'CURRENCY', 'WRITING', 'HORSEBACK', 'PHILOSOPHY', 'ENGINEERING', 'MATHEMATICS']
// Stage 8: the later eras on the rack. Rivals walk the old road first (their
// rotation and early choices are untouched); once the medieval shelf is full
// they climb toward the Ark on a fixed line — a real, if slow, race. Since
// #2077 the race has two legs: the lab reaches Spaceflight, then the yards
// weld the four plates with production shields, city by parallel city.
const AI_TECH_ORDER_LATE = ['EDUCATION', 'BANKING', 'GUNPOWDER', 'ASTRONOMY', 'STEAM_POWER', 'RAILROAD', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT']

function aiTurn(gs, civ) {
    const C = gs.civs[civ]
    const warring = gs.civs.some((x) => !x.barb && x.id !== civ && x.alive && atWar(gs, civ, x.id))
    if (!warring && gs.turn >= CFG.warDeclareTurn) {
        const power = gs.units.filter((u) => u.alive && u.civ === civ && u.str > 0).length
        const cities = gs.cities.filter((c) => c.alive && c.civ === civ).length
        if (power + cities >= 5 && hash2(civ, gs.turn, gs.seed ^ 0x9e37) < CFG.warChance && canDeclareWar(gs, civ, 0) === true) declareWar(gs, civ, 0)
    }
    // Stage 7 diplomacy: sue for peace when outmatched or the clock bites,
    // sign trade when peace has held long enough. Same law as the D panel.
    if (atWar(gs, civ, 0)) {
        const mine = gs.units.filter((u) => u.alive && u.civ === civ && u.str > 0).length
        const theirs = gs.units.filter((u) => u.alive && u.civ === 0 && u.str > 0).length
        if ((mine < theirs || gs.turn >= CFG.turnLimit - 8) && hash2(civ, gs.turn, gs.seed ^ 0x51af) < 0.22) makePeace(gs, civ, 0)
    } else if (canTrade(gs, civ, 0) === true && hash2(civ, gs.turn, gs.seed ^ 0x77b1) < 0.3) {
        makeTrade(gs, civ, 0)
    }
    // settlers expand; military units fight or scout
    for (const u of gs.units) {
        if (!u.alive || u.loaded || u.civ !== civ) continue
        u.moves = u.maxMoves
        u.zoc = false   // #11707: the frontier's hold lasts one turn
        if (u.kind === 'SETTLER') {
            let tries = 0
            while (canFound(gs, civ, u.c, u.r, u) !== true && u.moves > 0 && !u.zoc && tries++ < 4) {
                const step = bestExpandHex(gs, civ, u)
                if (!step) break
                u.c = step[0]; u.r = step[1]; u.moves--; u.acted = true
                if (inEnemyZoc(gs, u, u.c, u.r)) zocHalt(gs, u)   // #11707
            }
            if (canFound(gs, civ, u.c, u.r, u) === true) tryFound(gs, u)
        } else if (u.naval) {
            // Stage 7: galleys hunt coastal targets across the water, else roam
            const tgt = navalTarget(gs, civ, u)
            if (tgt) {
                let guard = 0
                while (u.moves > 0 && guard++ < 3) {
                    const d = hexDist([u.c, u.r], tgt)
                    if (d <= 1) { doAttack(gs, u, tgt[0], tgt[1]); break }
                    if (u.zoc) break   // #11707: the walk ended; the fight above still had its turn
                    const step = stepTowardSea(gs, u, tgt)
                    if (!step) break
                    u.c = step[0]; u.r = step[1]; u.moves--; u.acted = true
                    if (inEnemyZoc(gs, u, u.c, u.r)) zocHalt(gs, u)   // #11707
                }
            } else {
                const dirs = neighbors(u.c, u.r).filter(([nc, nr]) => isWater(gs, nc, nr) && !unitAt(gs, nc, nr))
                if (dirs.length) { const pick = dirs[Math.floor(hash2(u.id, gs.turn, civ ^ 61) * dirs.length)]; u.c = pick[0]; u.r = pick[1]; u.moves = 0; u.acted = true }
            }
        } else if (u.str > 0) {
            const tgt = findTarget(gs, civ, u, warring ? 7 : 3)
            if (tgt) {
                const st = UNIT[u.kind]
                let guard = 0
                while (u.moves > 0 && guard++ < 3) {
                    const d = hexDist([u.c, u.r], tgt)
                    if (d <= Math.max(1, st.range)) { doAttack(gs, u, tgt[0], tgt[1]); break }
                    if (u.zoc) break   // #11707: the walk ended; the fight above still had its turn
                    const step = stepToward(gs, u, tgt)
                    if (!step) break
                    u.c = step[0]; u.r = step[1]; u.moves--; u.acted = true
                    if (inEnemyZoc(gs, u, u.c, u.r)) zocHalt(gs, u)   // #11707
                }
            } else {
                const step = bestExpandHex(gs, civ, u)
                if (step) { u.c = step[0]; u.r = step[1]; u.acted = true; if (inEnemyZoc(gs, u, u.c, u.r)) zocHalt(gs, u) }   // #11707
            }
        }
    }
    // Stage 4: workers farm, mine and road toward unconnected resources
    const aiNet = resourceNetwork(gs, civ)
    for (const u of gs.units) {
        if (!u.alive || u.civ !== civ || u.kind !== 'WORKER' || u.busy != null) continue
        const tl = gs.tiles[idx(u.c, u.r)]
        const ground = tl.terr === T.HILLS ? 'MINE' : tl.terr === T.GRASS || tl.terr === T.PLAINS ? 'FARM' : null
        if (ground && canImprove(gs, civ, u, ground) === true) { startImprove(gs, u, ground); continue }
        if (canImprove(gs, civ, u, 'ROAD') === true && tl.res >= 0) { startImprove(gs, u, 'ROAD'); continue }
        if (u.moves > 0) {
            let tgt = null, bd = 10
            for (const q of gs.tiles) {
                if (q.res < 0 || aiNet.has(idx(q.c, q.r)) || !WALKABLE(q.terr)) continue
                const d = hexDist([u.c, u.r], [q.c, q.r])
                if (d < bd) { bd = d; tgt = [q.c, q.r] }
            }
            if (tgt) { const s = stepToward(gs, u, tgt); if (s) { u.c = s[0]; u.r = s[1]; u.moves--; u.acted = true; if (inEnemyZoc(gs, u, u.c, u.r)) zocHalt(gs, u) } }   // #11707
        }
    }
    // Stage 5: rivals adopt their own deterministic policy line when culture pays
    const AI_POLICY = { 1: ['TRADING_POSTS', 'TREATIES'], 2: ['COLONIAL', 'COLLEGE'], 3: ['FOUNDATIONS', 'CEREMONY'] }
    for (const id of AI_POLICY[civ] || ['FOUNDATIONS', 'CEREMONY']) {
        if (canAdopt(gs, civ, id) === true) { adoptPolicy(gs, civ, id); break }
    }
    // Stage 6: rivals chase wonders on deterministic lines, recruit their great
    // people the moment the price is paid, and spend them without hesitating.
    const G = gs.gp[civ]
    for (const t of GP_TYPES) {
        if (canRecruit(gs, civ, t) === true) { recruitGP(gs, civ, t); break }
    }
    const aiCap = gs.cities.find((c) => c.alive && c.civ === civ)
    const aiR = gs.tech[civ]
    if (G.held.SCIENTIST > 0 && aiR.research && aiR.prog * 2 < TECH[aiR.research].cost) spendGP(gs, civ, 'SCIENTIST')
    else if (G.held.ENGINEER > 0 && aiCap && aiCap.queue && aiCap.queue.length && WONDER[aiCap.queue[0]]) spendGP(gs, civ, 'ENGINEER', aiCap.id)
    else if (G.held.MERCHANT > 0 && C.gold < 300) spendGP(gs, civ, 'MERCHANT')
    // city production choices (points are banked/delivered in resolveCiv)
    // research: a stable per-civ priority path, rotated so rivals diverge
    const R = gs.tech[civ]
    if (!R.research) {
        const av = availableTechs(gs, civ)
        const rot = (civ * 5) % AI_TECH_ORDER.length
        for (let k = 0; k < AI_TECH_ORDER.length; k++) {
            const id = AI_TECH_ORDER[(rot + k) % AI_TECH_ORDER.length]
            if (av.includes(id)) { setResearch(gs, civ, id); break }
        }
        if (!R.research) for (const id of AI_TECH_ORDER_LATE) if (av.includes(id)) { setResearch(gs, civ, id); break }
    }
    for (const city of gs.cities) {
        if (city.civ !== civ || !city.alive) continue
        city.queue = city.queue || []
        city.bld = city.bld || {}
        if (city.queue.length >= 3) continue
        // #2671: an empire that feeds, banks and walls itself outlasts one that
        // only marches. Every city raises its lot on the way — granary while the
        // village is small, walls the moment steel walks, the engines (library,
        // market, workshop) when there is breathing room. Deterministic hash2
        // gates so armies still come out of the same yards.
        {
            const want = BUILDING_IDS.filter((id) => bldDeny(gs, city, BLD_PREFIX + id) === null
                && ((id === 'GRANARY' && city.size <= 2) || (id === 'WALLS' && warring)
                    || id === 'LIBRARY' || id === 'MARKET' || id === 'WORKSHOP'))
            if (want.length && hash2(city.id, gs.turn, civ ^ 61) < 0.55) {
                city.queue.push(BLD_PREFIX + want[(city.id * 2 + civ + gs.turn) % want.length]); continue
            }
        }
        // Stage 7: coastal cities lay a keel — wartime fleets, peace patrols.
        // Stage 8: once Astronomy is in, the yard prefers the port-storming Galleon.
        const ship = canQueue(gs, civ, 'GALLEON') === true && hash2(city.id, gs.turn, civ ^ 43) < 0.5 ? 'GALLEON' : 'GALLEY'
        if (!city.queue.includes(ship) && canQueue(gs, civ, ship) === true && coastalTile(gs, city.c, city.r)
            && hash2(city.id, gs.turn, civ ^ 41) < (warring ? 0.4 : 0.15)) { city.queue.push(ship); continue }
        // Stage 6: every rival is in the race — one wonder at a time, per city
        if (!city.queue.some((k) => WONDER[k]) && !WONDER_IDS.some((id) => gs.wonders[id] === civ)) {
            const pick = WONDER_IDS.filter((id) => canBuildWonder(gs, civ, id) === true)
            if (pick.length && hash2(city.id, gs.turn, civ ^ 29) < 0.45) city.queue.push(pick[(civ + city.id) % pick.length])
        }
        // #1777: puppets do not plant colonies — expansion is the overlord's
        // privilege; the kneeling realm holds what it kneeled with.
        // #2077: the Apollo mobilisation — while the hull is open, every city
        // with a free slot welds the oldest plate not welded or queued anywhere
        // in the realm (spread by city; deterministic, no rng).
        if (hasTech(gs, civ, 'SPACEFLIGHT') && gs.arkParts[civ] !== (1 << ARK_PARTS.length) - 1 && !city.queue.some((k) => arkKind(k))) {
            const missing = ARK_PARTS.map((p, i) => ({ p, i })).filter(({ p, i }) => (((gs.arkParts[civ] >> i) & 1) === 0)
                && !gs.cities.some((c) => c.alive && c.civ === civ && (c.queue || []).includes(ARK_PREFIX + p.id)))
            if (missing.length) { city.queue.push(ARK_PREFIX + missing[(city.id + civ) % missing.length].p.id); continue }
        }
        const wantSettler = city.size >= 2 && C.gold >= 40 && (C.cities || 0) < 6 && C.vassal == null
        const workers = gs.units.filter((x) => x.alive && x.civ === civ && x.kind === 'WORKER').length + city.queue.filter((k) => k === 'WORKER').length
        if (wantSettler && !city.queue.includes('SETTLER')) city.queue.push('SETTLER')
        else if (workers < 2 && hash2(city.id, gs.turn, civ ^ 3) < 0.5) city.queue.push('WORKER')
        else if (warring && city.queue.filter((k) => k !== 'SETTLER' && k !== 'WORKER').length < 2) {
            if (canQueue(gs, civ, 'MUSKET') && hash2(city.id, gs.turn, civ ^ 53) < 0.5) city.queue.push('MUSKET')
            else if (canQueue(gs, civ, 'CATAPULT') && hash2(city.id, gs.turn, civ ^ 11) < 0.3) city.queue.push('CATAPULT')
            else if (canQueue(gs, civ, 'LEGION') && hash2(city.id, gs.turn, civ ^ 17) < 0.35) city.queue.push('LEGION')
            else if (canQueue(gs, civ, 'CHARIOT') && hash2(city.id, gs.turn, civ ^ 23) < 0.35) city.queue.push('CHARIOT')
            else if (canQueue(gs, civ, 'ARCHER') && hash2(city.id, gs.turn, civ) < 0.5) city.queue.push('ARCHER')
            else city.queue.push('WARRIOR')
        }
    }
}

// ---------------------------------------------------------- barbarian turn --
// Camps spew warriors on CFG.barbSpawn turns (global cap barbCap); roamers
// seek the nearest soft target — a unit, or a border city — and throw
// themselves at it. Always at war with everyone.
function barbarianTurn(gs) {
    const barbs = gs.units.filter((u) => u.alive && u.civ === BARB)
    if (gs.turn % CFG.barbSpawn === 0) {
        for (const camp of gs.camps) {
            if (!camp.alive || barbs.length >= CFG.barbCap) continue
            const spot = firstFreeAround(gs, camp.c, camp.r)
            if (unitAt(gs, spot[0], spot[1])) continue
            if (tileBlocked(gs, spot[0], spot[1]) && !(spot[0] === camp.c && spot[1] === camp.r)) continue
            const nb = spawnUnit(gs, BARB, 'WARRIOR', spot[0], spot[1], { str: 7 })
            gs.events.push({ type: 'barbSpawn', c: spot[0], r: spot[1] })
            barbs.push(nb)
        }
    }
    for (const u of barbs) {
        if (!u.alive) continue
        u.moves = u.maxMoves
        u.zoc = false   // #11707: the frontier's hold lasts one turn
        // #13369: a band holding a prisoner walks it home — no raids, no fresh
        // fights until the chain is spent. The leash lives on the PRISONER
        // (cap.escorted = the band's id), so the band finds its charge by asking
        // the world who walks chained to it. The prisoner LEADS (it has no move
        // budget of its own; two slow tiles a turn), the band follows its
        // footprints so the prize is never out of sight. At the camp's gate the
        // band hands it over (heldAt) and spends the leash — the raiding brain
        // resumes. If no camp stands, the band keeps the prisoner and roams as
        // usual — the chain breaks only when the guard falls.
        const cap = gs.units.find((x) => x.alive && x.captive && x.escorted === u.id)
        if (cap) {
            const camp = nearestCamp(gs, u.c, u.r)
            if (camp) {
                let guard = 0
                while (guard++ < 2) {
                    if (hexDist([cap.c, cap.r], [camp.c, camp.r]) <= 1) {
                        cap.heldAt = camp.id; cap.path = []; cap.escorted = null
                        gs.events.push({ type: 'captiveHeld', kind: cap.kind, at: [cap.c, cap.r] })
                        break
                    }
                    const step = stepToward(gs, cap, [camp.c, camp.r])
                    if (!step) break
                    const oc = cap.c, or = cap.r
                    cap.c = step[0]; cap.r = step[1]
                    if (landFree(gs, oc, or)) { u.c = oc; u.r = or }   // the band follows the footprints
                }
                if (cap.escorted === u.id) continue   // still marching — the raiding brain waits
            }
            // no camp stands: the band keeps the chain and roams as usual — the
            // prisoner waits where it was taken, freed when the guard falls
        }
        const tgt = findTarget(gs, BARB, u, CFG.barbSeek)
        if (!tgt) continue
        let guard = 0
        while (u.moves > 0 && guard++ < 3) {
            const d = hexDist([u.c, u.r], tgt)
            if (d <= 1) { doAttack(gs, u, tgt[0], tgt[1]); break }
            if (u.zoc) break   // #11707: the walk ended; the fight above still had its turn
            const step = stepToward(gs, u, tgt)
            if (!step) break
            u.c = step[0]; u.r = step[1]; u.moves--; u.acted = true
            if (inEnemyZoc(gs, u, u.c, u.r)) zocHalt(gs, u)   // #11707
            pillageAt(gs, gs.tiles[idx(u.c, u.r)])
        }
        if (u.alive && hexDist([u.c, u.r], tgt) <= 1) doAttack(gs, u, tgt[0], tgt[1])
        if (u.alive) pillageAt(gs, gs.tiles[idx(u.c, u.r)])
    }
}
function firstFreeAround(gs, c, r) { for (const [nc, nr] of neighbors(c, r)) if (landFree(gs, nc, nr)) return [nc, nr]; return [c, r] }
// #13369: the nearest living camp — where a band walks its prisoner home.
function nearestCamp(gs, c, r) {
    let best = null, bd = 1e9
    for (const cp of gs.camps) {
        if (!cp.alive) continue
        const d = hexDist([c, r], [cp.c, cp.r])
        if (d < bd) { bd = d; best = cp }
    }
    return best
}
// #13369: a prisoner walks free the moment its guard falls — any death of the
// escorting band (retaliation, a city's guns, a rival's sword) breaks the chain
// where the prisoner stands. Called after every phase that can kill, so the
// freedom is spoken in the same batch as the blow.
function sweepCaptives(gs) {
    for (const cap of gs.units) {
        if (!cap.alive || !cap.captive || cap.escorted == null) continue
        const guard = gs.units.find((x) => x.id === cap.escorted)
        if (!guard || !guard.alive) {
            cap.captive = false; cap.escorted = null; cap.heldAt = null
            gs.events.push({ type: 'captiveFreed', how: 'escort-slain', kind: cap.kind, at: [cap.c, cap.r] })
        }
    }
}
// #11707: wanderers and settlers route around the frontier — a ZOC tile is
// chosen only when every open door is an enemy-adjacent one (then the step
// ends the walk where it lands).
function bestExpandHex(gs, civ, u) {
    let best = null, bs = -1e9, fallback = null, fbs = -1e9
    for (const [nc, nr] of neighbors(u.c, u.r)) {
        if (!landFree(gs, nc, nr)) continue
        const tl = gs.tiles[idx(nc, nr)]
        let s = (tl.terr === T.GRASS ? 3 : tl.terr === T.PLAINS ? 2 : 0) + (tl.river ? 2 : 0) + (tl.forest ? 1 : 0)
        s -= hexDist([nc, nr], [u.c, u.r]) * 0.1
        if (inEnemyZoc(gs, u, nc, nr)) { if (s > fbs) { fbs = s; fallback = [nc, nr] } }
        else if (s > bs) { bs = s; best = [nc, nr] }
    }
    return best || fallback
}

// Stage 7: a city-state is neutral until war comes — but its walls fight back.
function cityStateTurn(gs, csId) {
    const city = gs.cities.find((c) => c.alive && c.civ === csId)
    if (!city) return
    city.hp = Math.min(city.wallMax || CFG.cityHp, city.hp + 4)   // the militia repairs
    let victim = null, vh = 1e9
    for (const [nc, nr] of neighbors(city.c, city.r)) {
        const en = unitAt(gs, nc, nr)
        if (en && en.alive && en.civ < CS0 && !en.captive && atWar(gs, csId, en.civ) && en.hp < vh) { vh = en.hp; victim = en }   // #13369: the militia strikes combatants — a prisoner is not one
    }
    if (victim) {
        victim.hp -= Math.max(5, Math.round(CFG.cityStrike * 0.8 * (0.5 + 0.5 * city.hp / (city.wallMax || CFG.cityHp))))
        gs.events.push({ type: 'cityStrike', civ: csId, city: city.id, at: [victim.c, victim.r] })
        if (victim.hp <= 0) {
            victim.alive = false; victim.hp = 0; victim.path = []
            if (victim.naval) drownCargo(gs, victim)
            gs.events.push({ type: 'kill', civ: csId, kind: 'CITY', victim: victim.civ, victimKind: victim.kind, at: [victim.c, victim.r] })
        }
    }
}

// --------------------------------------------------------------------- step --
export function step(gs, input = {}) {
    gs.tick++
    if (gs.end) return
    if (gs.phase !== 'player') { endPlayerTurn(gs); return }
    if (input.select != null) { const u = gs.units.find((x) => x.id === input.select && x.alive && x.civ === 0 && !x.captive); if (u) gs.selected = u.id }
    const sel = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && !u.loaded && !u.captive) || null
    if (input.endTurn) { endPlayerTurn(gs); return }
    if (input.research) setResearch(gs, 0, input.research)
    if (input.policy) adoptPolicy(gs, 0, input.policy)
    if (input.recruit) recruitGP(gs, 0, input.recruit)
    if (input.useGP) spendGP(gs, 0, input.useGP.kind, input.useGP.city)
    if (input.declare != null) {
        const why = canDeclareWar(gs, 0, input.declare)
        if (why !== true) gs.events.push({ type: 'deny', reason: why, c: -1, r: -1 })
        else declareWar(gs, 0, input.declare, 0)
    }
    if (input.peace != null) makePeace(gs, 0, input.peace)
    if (input.trade != null) makeTrade(gs, 0, input.trade)
    if (input.gift != null) giftCS(gs, 0, input.gift)
    // #13369: the treasury buys a prisoner home — the camp gate answers the coin.
    if (input.ransom != null) {
        const cap = gs.units.find((x) => x.id === input.ransom && x.alive && x.captive && x.civ === 0)
        if (!cap) gs.events.push({ type: 'deny', reason: 'no prisoner to buy', c: -1, r: -1 })
        else {
            const why = canRansom(gs, cap)
            if (why !== true) gs.events.push({ type: 'deny', reason: why, c: cap.c, r: cap.r })
            else {
                gs.civs[0].gold -= CFG.ransomGold
                cap.captive = false; cap.escorted = null; cap.heldAt = null
                cap.path = []; cap.acted = true; cap.moves = 0
                gs.events.push({ type: 'ransom', kind: cap.kind, at: [cap.c, cap.r], gold: CFG.ransomGold })
            }
        }
    }
    if (input.queue && (UNIT[input.queue] || WONDER[input.queue] || arkKind(input.queue) || bldKind(input.queue))) {
        let deny = queueDeny(gs, 0, input.queue)
        const tCity = input.city != null ? gs.cities[input.city]
            : UNIT[input.queue] && UNIT[input.queue].naval ? coastalCityOf(gs, 0)
                : gs.cities.find((c) => c.civ === 0 && c.alive)
        if (!deny && bldKind(input.queue) && tCity && tCity.alive && tCity.civ === 0) deny = bldDeny(gs, tCity, input.queue)
        if (deny) gs.events.push({ type: 'deny', reason: deny, c: -1, r: -1 })
        else {
            const city = tCity
            if (city && city.alive && city.civ === 0 && city.queue.length < 3) { city.queue.push(input.queue); gs.events.push({ type: 'queued', civ: 0, unit: input.queue }) }
            else if (city && city.alive && city.civ === 0) gs.events.push({ type: 'deny', reason: `${city.name}'s yard is full`, c: -1, r: -1 })
        }
    }
    if (sel) {
        if (input.move) orderMove(gs, sel, input.move[0], input.move[1])
        if (input.attack) doAttack(gs, sel, input.attack[0], input.attack[1])
        if (input.improve) startImprove(gs, sel, input.improve)
        if (input.found) { tryFound(gs, sel); gs.selected = gs.units.find((u) => u.civ === 0 && u.alive && !u.captive && u.kind === 'SETTLER')?.id ?? gs.units.find((u) => u.civ === 0 && u.alive && !u.captive)?.id ?? -1 }
        if (input.embark) embark(gs, sel)
        if (input.land) land(gs, sel, input.land[0], input.land[1])
    }
    sweepCaptives(gs)   // #13369: a guard slain this beat frees its prisoner in the same batch
    animateUnits(gs)
}

export function stateHash(gs) {
    const KC = { SETTLER: 1, WARRIOR: 2, ARCHER: 3, CATAPULT: 4, WORKER: 5, CHARIOT: 6, LEGION: 7, GALLEY: 8, MUSKET: 9, GALLEON: 10 }
    let h = gs.turn * 31 + gs.units.length
    for (const u of gs.units) h = (h * 33 + (KC[u.kind] || 99) * 7 + u.c * 3 + u.r + (u.alive ? 1 : 0) * 131 + u.hp * 977 + u.civ * 53 + (u.busy != null ? u.busy + 1 : 0) * 19 + (u.loaded || 0) * 29 + (u.cargo ? u.cargo.length * 71 : 0) + (u.captive ? 1 : 0) * 251 + (u.escorted != null ? 1 : 0) * 31) | 0
    for (const ct of gs.cities) h = (h * 33 + ct.size * 5 + ct.c + ct.r * 11 + (ct.alive ? 1 : 0) + ct.hp * 31 + ct.civ * 71 + (ct.culture || 0) * 13 + (ct.orig ? 43 : 0)) | 0
    for (const cp of gs.camps) h = (h * 33 + cp.c + cp.r * 13 + (cp.alive ? 1 : 0) * 173) | 0
    let L = 0
    for (const tl of gs.tiles) L = (L * 7 + (tl.imp ? IMP_IDS.indexOf(tl.imp) + 1 : 0) + (tl.road ? 4 : 0) + (tl.res + 1) * 11 + (tl.build ? tl.build.left * 3 + tl.build.civ : 0)) | 0
    h = (h * 33 + L) | 0
    h = (h * 33 + Object.keys(gs.wars).length * 613) | 0
    h = (h * 33 + Object.keys(gs.trade).filter((k) => gs.trade[k]).length * 733) | 0
    h = (h * 33 + Object.keys(gs.peaceTurn).filter((k) => gs.peaceTurn[k] != null).length * 179) | 0
    for (const id of WONDER_IDS) h = (h * 31 + (gs.wonders[id] != null ? gs.wonders[id] + 2 : 0)) | 0
    for (const civ of [0, 1, 2, 3]) {
        for (const csId of CS_IDS) {
            const info = gs.cs[civ][csId]
            h = (h * 31 + (info ? (info.met ? 1 : 0) + (info.ally ? 2 : 0) + info.influence * 5 : 0)) | 0
        }
        const R = gs.tech[civ]
        let m = 0
        for (let i = 0; i < TECH_IDS.length; i++) if (R.known[TECH_IDS[i]]) m |= 1 << i
        let rm = 0
        for (const id of connectedResources(gs, civ)) rm |= 1 << RES_IDS.indexOf(id)
        let pm = 0
        for (let i = 0; i < POLICY_IDS.length; i++) if (gs.policies[civ][POLICY_IDS[i]]) pm |= 1 << i
        const G = gs.gp[civ]
        h = (h * 33 + m * 7 + (R.research ? TECH_IDS.indexOf(R.research) + 1 : 0) * 13 + Math.floor(R.prog) * 3 + rm * 29 + pm * 17 + (gs.civs[civ].culture | 0)) | 0
        h = (h * 33 + (Math.floor(G.pts.ENGINEER) + Math.floor(G.pts.SCIENTIST) * 7 + Math.floor(G.pts.MERCHANT) * 11 + G.held.ENGINEER * 17 + G.held.SCIENTIST * 19 + G.held.MERCHANT * 23)) | 0
        h = (h * 33 + Math.floor(gs.ark[civ]) * 41 + ((gs.arkParts ? gs.arkParts[civ] : 0) | 0) * 59 + ((gs.civs[civ].cultureEarned || 0) | 0) * 23 + ((gs.civs[civ].tourism || 0) | 0) * 29 + ((gs.civs[civ].vassal != null ? gs.civs[civ].vassal + 1 : 0) * 47)) | 0
    }
    return (h >>> 0).toString(16)
}
