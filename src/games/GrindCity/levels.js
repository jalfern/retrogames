// GRIND CITY — career stages (#3941 slice 7): the shelf gets a ladder.
//
// The genre's backbone is a pro-mode run through numbered levels — each level
// re-times the clock and re-aims the objective set, so the same park asks for a
// different line every visit. Six stages ship here (slice 166 grew the ladder
// from three to five; slice 168 crowned it with the capstone), all riding the SAME
// physical plaza (park.js stays one height field — the geometry pins stay
// byte-identical): the stage layer is rules, not terrain.
//
// Stage 0 is today's game, unchanged — the default of every entry point, so
// both autopilot pins and every slice-1..6 law keep their exact numbers.
// Each stage owns a three-objective tour whose gates recombine the verbs the
// earlier slices built (revert, switch, special, rail-grab, stall, secret,
// gem, big/mega air). Objectives close SEQUENTIALLY on live counters
// (slice 5's law), pay RAW (outside pay()), and crowning a tour unlocks the
// next stage — progress persists in localStorage (grindcity.stages.v1), so
// the ladder survives the page like the record does.
//
// Objective ids are data; sim.js owns the gate for each id (OBJ_MET) and the
// target counts (OBJ_TARGETS). Every id must exist there — grindcheck pins
// the tables total, so no stage can ship a goal nothing can close.
//
// Squad slice #7814 (stage-ladder): the descent is a LADDER, not a line. Each
// stage names its PARK; the parks hang off the plaza hub as BRANCHES (LADDER
// below), and the second park's cards will join as a branch — never appended
// past the crown. Existing cards keep their indices and their `stage:<n>:clear`
// stamps: no renumbering, no save migration (the slice-19 "fill the gaps,
// never renumber" precedent). THE FINAL CARD keeps its crown as the first
// branch's capstone (`capstone: true`).

// #9607 — the cabinet's copy is a function of this registry, never a
// hardcoded count. The attract plate grew once by hand (FOUR PARKS · ELEVEN
// LINES → FIVE PARKS · TWELVE LINES, #8780) and drifted twice since: the
// plate still read FIVE/TWELVE while the registry grew to SEVEN parks and
// FOURTEEN stages. numWord is the one orthography the copy reads — words
// through ninety-nine, digits past that (a ceiling the registry never
// reaches: it grows one card at a time). The next park or stage landing
// moves the plate, the stage-grid hint and the cab message automatically;
// the staleness can never recur.
const NUM_ONES = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN']
const NUM_TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY']
export const numWord = (n) => (n < 20 ? NUM_ONES[n] : n < 100 ? (n % 10 ? `${NUM_TENS[(n / 10) | 0]}-${NUM_ONES[n % 10]}` : NUM_TENS[(n / 10) | 0]) : String(n))

export const PARKS = [
    { id: 'PLAZA', name: 'DOWNTOWN PLAZA' },
    // EAST DISTRICT — the second park. Its geometry is slice 2 (#7815, lane d);
    // its cards join LADDER's EAST branch as they land (one entry each).
    { id: 'EAST', name: 'EAST DISTRICT' },
    // THE QUARRY — the third park (#7770, lane d): terrain east of the
    // district across the tram corridor. Its card joins LADDER's QUARRY
    // branch as it lands (one entry each).
    { id: 'QUARRY', name: 'THE QUARRY' },
    // THE COMMONS — the fourth park (#8727, lane c): the city's green edge,
    // east of the quarry. Its card joins LADDER's COMMONS branch as it
    // lands (one entry each).
    { id: 'COMMONS', name: 'THE COMMONS' },
    // THE LOT — the fifth park (#8780, lane mini): the city's work ground,
    // east of the commons — a parking structure mid-build. Its card joins
    // LADDER's LOT branch as it lands (one entry each).
    { id: 'LOT', name: 'THE LOT' },
    // THE TERMINAL — the sixth park (#8820, lane mini): the city's transit
    // hall, east of the lot — the first park with a roof. Its card joins
    // LADDER's TERMINAL branch as it lands (one entry each).
    { id: 'TERMINAL', name: 'THE TERMINAL' },
    // THE YARDS — the seventh park (#8858, lane mini): the freight side of
    // the transit hall, east of the terminal — where the city's freight
    // leaves it. Its card joins LADDER's YARDS branch as it lands (one entry
    // each).
    { id: 'YARDS', name: 'THE YARDS' },
    // THE CREST — the eighth park (#10853, lane c): the city's hillside
    // residential terrace, east of the yards — where the streets climb out of
    // the freight flats. Its card joins LADDER's CREST branch as it lands
    // (one entry each).
    { id: 'CREST', name: 'THE CREST' },
    // THE SPEEDWAY — the ninth park (#10921, lane c): the city's banked
    // oval, east of the crest — the only curved ground in the game. Its card
    // joins LADDER's SPEEDWAY branch as it lands (one entry each).
    { id: 'SPEEDWAY', name: 'THE SPEEDWAY' },
    // THE AMPHITHEATRE — the tenth park (#10939, lane c): the city's
    // open-air theatre, east of the speedway — the only curved STEPPED
    // ground in the game. Its card joins LADDER's AMPHITHEATRE branch as it
    // lands (one entry each).
    { id: 'AMPHITHEATRE', name: 'THE AMPHITHEATRE' },
    // THE VIADUCT — the eleventh park (#10977, lane mini): the city's last
    // street crossed in brick, east of the amphitheatre — the first true
    // SECOND LEVEL in the game (the deck band rides 5.4 over the towpath).
    // Its card joins LADDER's VIADUCT branch as it lands (one entry each).
    { id: 'VIADUCT', name: 'THE VIADUCT' },
    // THE BATHS (#11081, lane b): the twelfth park — the city's drained
    // municipal bathhouse at its east edge, east of the viaduct. A long
    // rectangular tank (36 × 18), flat tiled bottom, smooth poured walls and
    // a crisp coping band at the rim: the first park whose ground goes BELOW
    // grade, and the first ELONGATED park — the tank's long axis rides the
    // world's east–west. Its card joins LADDER's BATHS branch as it lands
    // (one entry each).
    { id: 'BATHS', name: 'THE BATHS' },
    // THE CAMPUS (#11141, lane c): the thirteenth park — the city's university
    // at its east edge, east of the baths. The first BUILT park: a lecture hall
    // of oxide-red brick with a ramp to its roof, a dorm row across the quad,
    // and the campus's east wall with its gate standing open. Its card joins
    // LADDER's CAMPUS branch as it lands (one entry each).
    { id: 'CAMPUS', name: 'THE CAMPUS' },
    // THE ORCHARD (#11167, lane mini): the fourteenth park — the city's harvest
    // ground at its far east edge, east of the campus: a silvered-wood barn
    // with its loading deck, two concrete silos standing either side of the
    // fall-line, and seven rows of tree domes with tilled bands between them.
    // Its card joins LADDER's ORCHARD branch as it lands (one entry each).
    { id: 'ORCHARD', name: 'THE ORCHARD' },
]

// The ladder's shape, as data: each branch names its park, the STAGES indices
// it owns, and its capstone (the card that crowns the branch — THE FINAL CARD
// for PLAZA; the EAST branch's capstone comes with its last card). A branch
// hangs off the hub; branches are never a straight line past another's crown.
export const LADDER = [
    { park: 'PLAZA', branch: 0, cards: [0, 1, 2, 3, 4, 5], capstone: 5 },
    // The descent opened past the crown (#7814 slice 2): the EAST branch's
    // first card hangs here — never appended past PLAZA's capstone. Its
    // capstone comes with the branch's last card; with one card, that card
    // crowns the branch. The district deepened twice (#8095, #8219): the
    // second and third cards joined and the crown moved with each — the
    // branch's LAST card caps.
    { park: 'EAST', branch: 1, cards: [6, 7, 8], capstone: 8 },
    // THE QUARRY (#7770): the descent's third park. One card hangs here —
    // with one card, that card crowns the branch (the EAST branch's own
    // first-card law). Its capstone rides the pit's flow line west to the
    // plaza's steel; the branch deepens as the quarry's ground does.
    { park: 'QUARRY', branch: 2, cards: [9], capstone: 9 },
    // THE COMMONS (#8727): the descent's fourth park — the city's green
    // edge. One card hangs here — with one card, that card crowns the
    // branch (the first-card law both prior branches rode). Its capstone
    // rides the long flow west across the whole world to the plaza's steel;
    // the branch deepens as the commons' ground does.
    { park: 'COMMONS', branch: 3, cards: [10], capstone: 10 },
    // THE LOT (#8780): the descent's fifth park — the city's work ground.
    // One card hangs here — with one card, that card crowns the branch (the
    // first-card law every prior branch rode). Its capstone rides the long
    // flow west across the whole world to the plaza's steel; the branch
    // deepens as the lot's ground does.
    { park: 'LOT', branch: 4, cards: [11], capstone: 11 },
    // THE TERMINAL (#8820): the descent's sixth park — the city's transit
    // hall, the first with a roof. One card hangs here — with one card, that
    // card crowns the branch (the first-card law every prior branch rode).
    // Its capstone is the park's own line through the architecture (the
    // mezzanine steel closes the tour in-park); the branch deepens as the
    // terminal's ground does.
    { park: 'TERMINAL', branch: 5, cards: [12], capstone: 12 },
    // THE YARDS (#8858): the descent's seventh park — the freight side of the
    // transit hall. One card hangs here — with one card, that card crowns the
    // branch (the first-card law every prior branch rode). Its capstone is the
    // park's own climb (the crossbeam ride closes the tour above the yard);
    // the branch deepens as the yards' ground does.
    { park: 'YARDS', branch: 6, cards: [13], capstone: 13 },
    // THE CREST (#10853): the descent's eighth park — the hillside terrace.
    // One card hangs here — with one card, that card crowns the branch (the
    // first-card law every prior branch rode). Its capstone is the park's own
    // climb (the cap chain closes the tour above the crest green); the branch
    // deepens as the crest's ground does.
    { park: 'CREST', branch: 7, cards: [14], capstone: 14 },
    // THE SPEEDWAY (#10921): the descent's ninth park — the banked oval. One
    // card hangs here — with one card, that card crowns the branch (the
    // first-card law every prior branch rode). Its capstone is the park's own
    // ring (the bank carries the line around the oval); the branch deepens as
    // the speedway's ground does.
    { park: 'SPEEDWAY', branch: 8, cards: [15], capstone: 15 },
    // THE AMPHITHEATRE (#10939): the descent's tenth park — the open-air
    // theatre. One card hangs here — with one card, that card crowns the
    // branch (the first-card law every prior branch rode). Its capstone is
    // the park's own bowl (the tiers carry the line around the stage); the
    // branch deepens as the amphitheatre's ground does.
    { park: 'AMPHITHEATRE', branch: 9, cards: [16], capstone: 16 },
    // THE VIADUCT (#10977): the descent's eleventh park — the city's last
    // street crossed in brick. One card hangs here — with one card, that
    // card crowns the branch (the first-card law every prior branch rode).
    // Its capstone is the park's own deck (the high line carries the line
    // over the missing span); the branch deepens as the viaduct's ground does.
    { park: 'VIADUCT', branch: 10, cards: [17], capstone: 17 },
    // THE BATHS (#11081): the descent's twelfth park — the city's drained
    // municipal bathhouse. One card hangs here — with one card, that card
    // crowns the branch (the first-card law every prior branch rode). Its
    // capstone is the park's own rim (the 36 m coping grind along the tank's
    // lip carries the line, and the pour off its end drops into the tank);
    // the branch deepens as the baths' ground does.
    { park: 'BATHS', branch: 11, cards: [18], capstone: 18 },
    // THE CAMPUS (#11141): the descent's thirteenth park — the city's
    // university at its east edge. One card hangs here — with one card, that
    // card crowns the branch (the first-card law every prior branch rode). Its
    // capstone is the park's own roof line (the 18 m coping grind along the
    // hall's north lip carries the line, and the pour off its east end drops
    // the rider to the apron and on through the gate's gap); the branch
    // deepens as the campus's ground does.
    { park: 'CAMPUS', branch: 12, cards: [19], capstone: 19 },
    // THE ORCHARD (#11167): the descent's fourteenth park — the city's harvest
    // ground at its far east edge. One card hangs here — with one card, that
    // card crowns the branch (the first-card law every prior branch rode). Its
    // capstone is the park's own deck line (the 16 m coping grind along the
    // barn's north lip carries the line, and the pour off its east end drops
    // the rider through the silos' gap and on to the rows); the branch
    // deepens as the orchard's ground does.
    { park: 'ORCHARD', branch: 13, cards: [20], capstone: 20 },
]

export const STAGES = [
    {
        park: 'PLAZA',
        name: 'DOWNTOWN PLAZA',
        short: 'PLAZA',
        time: 120,               // == RUN_TIME: stage 0 is the pre-slice-7 run itself
        blurb: 'THE ORIGINAL LINE',
        objs: [
            { id: 'gapAir',   name: 'BIG AIR OVER THE GAP',    short: 'GAP BIG AIR',  pts: 400 },
            { id: 'twinRev',  name: 'TWIN FLOW · 2 REVERTS',   short: 'TWIN REVERTS', pts: 800 },
            { id: 'roofMega', name: 'MEGA FROM THE ROOF',      short: 'ROOF MEGA',    pts: 1200 },
        ],
    },
    {
        park: 'PLAZA',
        name: 'SUNSET BASIN',
        short: 'BASIN',
        time: 110,
        blurb: 'THE SECRETS — find them before the light dies',
        objs: [
            { id: 'secret',   name: 'OFF THE MAP · SECRET SPOT',  short: 'SECRET SPOT', pts: 500 },
            { id: 'spell',    name: 'CAST A SPELL · FIRE A SPECIAL', short: 'CAST SPELL', pts: 700 },
            { id: 'railGrab', name: 'HOLD THE LINE · RAIL GRAB',  short: 'RAIL GRAB',  pts: 900 },
        ],
    },
    {
        park: 'PLAZA',
        name: 'MIDNIGHT MEGA',
        short: 'MEGA',
        time: 100,
        blurb: 'THE HARD LINE — fakie, stalls, double air',
        objs: [
            { id: 'switch2', name: 'FAKIE PAYDAY · 2 SWITCH TRICKS', short: 'SWITCH ×2', pts: 600 },
            { id: 'stall2',  name: 'STALL & GO · 2 COPING STALLS',   short: 'STALL ×2',  pts: 1000 },
            { id: 'mega2',   name: 'DOUBLE DECKER · 2 MEGA AIRS',    short: 'MEGA ×2',   pts: 1400 },
        ],
    },
    {
        park: 'PLAZA',
        name: 'RUSH HOUR',
        short: 'RUSH',
        time: 90,
        blurb: 'THE TRAFFIC LINE — the basin verbs, doubled',
        objs: [
            { id: 'spell2', name: 'CAST TWICE · 2 SPECIALS',    short: 'SPELL ×2',  pts: 800 },
            { id: 'rev3',   name: 'TRIPLE FLOW · 3 REVERTS',    short: 'REVERT ×3', pts: 1200 },
            { id: 'grab2',  name: 'HOLD THE LINE TWICE · RAIL GRAB', short: 'GRAB ×2', pts: 1600 },
        ],
    },
    {
        park: 'PLAZA',
        name: 'OVERTIME',
        short: 'OVERTIME',
        time: 80,
        blurb: 'THE FULL LINE — the mega verbs, tripled',
        objs: [
            { id: 'switch3', name: 'FAKIE TRIPLE · 3 SWITCH TRICKS', short: 'SWITCH ×3', pts: 1000 },
            { id: 'stall3',  name: 'TRIPLE LOCK · 3 COPING STALLS',  short: 'STALL ×3',  pts: 1400 },
            { id: 'mega3',   name: 'TRIPLE DECKER · 3 MEGA AIRS',    short: 'MEGA ×3',   pts: 1800 },
        ],
    },
    {
        // Slice 167 — THE FINAL CARD, the capstone. The descent ends here not
        // by softening but by crowning: the hardest card in the park asks the
        // three things the grammar itself teaches — flow, steel, and the
        // sentence (slice 21's SPOT LINE, the genre's own combo). The clock
        // keeps descending (70s) — the card, not the clock, is the difficulty;
        // whether the 70s is kind is a feel call, Jon's gate (the question is
        // filed, the default is what ships).
        park: 'PLAZA',
        // The capstone of the first branch (#7814): the crown stays the crown —
        // the EAST branch hangs off the hub, never past this card.
        capstone: true,
        name: 'THE FINAL CARD',
        short: 'CARD',
        time: 70,
        blurb: 'THE SENTENCE CLOSES IT — flow, steel, the line itself',
        objs: [
            { id: 'cardRev',  name: 'DOUBLE FLOW · 2 REVERTS',     short: 'FLOW ×2',   pts: 1200 },
            { id: 'cardGrab', name: 'DOUBLE STEEL · 2 RAIL GRABS', short: 'GRAB ×2',   pts: 1600 },
            { id: 'cardLine', name: 'THE SENTENCE · SPOT LINE',    short: 'SPOT LINE', pts: 2000 },
        ],
    },
    {
        // Squad slice #7814 (slice 2 of 4) — the EAST branch's FIRST CARD: the
        // descent opens past the crown. The district's ground landed (slice
        // 2/4, #7815: park2Height + roof/bank/bowl/docks/canal), and #8161
        // made it REAL: the seam law (park.js groundHeightAt) rides and draws
        // the district's field east of the ±52 seam, and the GATE
        // (EAST_BOUND + DISTRICT_SEAT) drops this card onto the district's own
        // ground — the harbour-haze grade still binds through the park field
        // (park: 'east-district' IS the bind, art.js). The objectives REUSE
        // established ids: the OBJ_TARGETS table is grindcheck-pinned, so no
        // new gate ships here — the district asks the grammar's own verbs
        // (steel, the secret, the special), and the clock keeps descending (65).
        park: 'east-district',
        // The crown moved to the branch's second card (#8095): a branch's
        // capstone comes with its LAST card — THE DOCKS LINE opened the
        // district, THE ROOF LINE crowns it. The card keeps its index, time,
        // tour and stamps (no renumbering, no migration — the slice-19 law).
        name: 'THE DOCKS LINE',
        short: 'DOCKS',
        time: 65,
        blurb: 'THE DISTRICT ASKS — steel, the canal, sodium night',
        objs: [
            { id: 'railGrab', name: 'DOCKSIDE STEEL · RAIL GRAB', short: 'DOCK GRAB', pts: 900 },
            { id: 'secret',   name: 'THE DRAINED CANAL · SECRET', short: 'CANAL',     pts: 1100 },
            { id: 'spell2',   name: 'SODIUM NIGHT · 2 SPECIALS',  short: 'SPELL ×2',  pts: 1500 },
        ],
    },
    {
        // Squad slice #8095 (pass 5, gap 1 — the district's SECOND card):
        // THE DOCKS LINE was the east ground's only card; this deepens the
        // park before a third opens. The line rides the ground's SPINE: the
        // district's hot drop-in lands on the roof butte, the south coping
        // rides its edge, the roof's east step pours down THE BANK, the
        // bank's lip drops to the rim and THE BOWL, and THE CANAL — the
        // district's own gap, kicker on the north bank — closes the flight.
        // #8161 made the spine RIDABLE: the seam law rides the district's own
        // field and the GATE drops this card on its butte (DISTRICT_SEAT)
        // inside the district's bound (EAST_BOUND) — same harbour grade
        // (park: 'east-district' IS the lookKeyForStage bind), no new
        // geometry: the card schema carries it the way the plaza's six cards
        // share one park. The objectives
        // REUSE established ids — the OBJ_TARGETS table stays pinned, no new
        // gate ships with the card — and they ask the verbs the first card
        // never rode: the mega, the coping stall, the big air. The clock
        // keeps descending (60). The crown moved on with the branch's last
        // card (#8219): a branch's capstone comes with its last card.
        park: 'east-district',
        name: 'THE ROOF LINE',
        short: 'ROOFS',
        time: 60,
        blurb: 'THE DISTRICT CLIMBS — roof, bank, bowl, the canal flight',
        objs: [
            { id: 'roofMega', name: 'THE ROOF ANSWERS · MEGA AIR',      short: 'ROOF MEGA',    pts: 1000 },
            { id: 'stall2',   name: 'THE BANK HOLDS · 2 COPING STALLS', short: 'STALL ×2',     pts: 1400 },
            { id: 'gapAir',   name: 'THE CANAL FLIGHT · BIG AIR',       short: 'CANAL FLIGHT', pts: 1800 },
        ],
    },
    {
        // Squad slice #8219 (pass 7, gap 1 — the district's THIRD card): the
        // ground was REAL but two cards rode its spine; this deepens the
        // district before a third park opens by turning it. The line asks the
        // verbs the district never asked for — the fakie on the bank's faces,
        // the flow through the bowl the roof line only flies over, and the
        // dock steel twice — so the ground carries a line a player can find
        // and ride past the gate, on terrain #8161 already draws and rides.
        // No new geometry and no new steel: the card schema carries it the way
        // the plaza's six cards share one park, and the objectives REUSE
        // established ids (the OBJ_TARGETS table stays pinned — no new gate
        // ships with the card). The clock keeps descending (55), and the crown
        // moves here: a branch's capstone comes with its last card.
        park: 'east-district',
        capstone: true,
        name: 'THE BOWL LINE',
        short: 'BOWL',
        time: 55,
        blurb: 'THE DISTRICT TURNS — fakie the bank, flow the bowl, steel twice',
        objs: [
            { id: 'switch2', name: 'FAKIE THE BANK · 2 SWITCH TRICKS', short: 'SWITCH ×2',   pts: 1000 },
            { id: 'twinRev', name: 'TWIN FLOW · 2 REVERTS',           short: 'TWIN REVERTS', pts: 1400 },
            { id: 'grab2',   name: 'DOCK STEEL TWICE · 2 RAIL GRABS', short: 'GRAB ×2',      pts: 1800 },
        ],
    },
    {
        // #7770 (lane d — the levels axis of Jon's direction 2): the QUARRY's
        // first card, and the ladder's descent past the district. The park is
        // terrain, not steel (PARK2_RAILS ships dormant by pin — #7816), so
        // the card asks what the pit's own ground closes: three reverts down
        // the rounded transitions (the rim IS the flow line), two specials
        // fed by the same flow (paid commits deposit charge, Reverts double —
        // the meter fills from the pit alone). The crown, grab2, is the
        // stage-6 commute honestly repeated: the clamps run [−BOUND, xHi]
        // and the seam is open ground, so the capstone sends the rider west
        // across the whole world to crown on the plaza's own steel. The
        // quarry is the first card whose first two gates the park's own
        // ground closes — a different place to ride, not a re-skin.
        // Objectives REUSE established ids (the OBJ_TARGETS table stays
        // pinned — no new gate ships with the card), and the clock keeps
        // descending (50 — the ladder runs 65/60/55).
        park: 'the-quarry',
        capstone: true,
        name: 'THE QUARRY LINE',
        short: 'QUARRY',
        time: 50,
        blurb: 'THE PIT OPENS — flow the bowl, burn the spell, crown on old steel',
        objs: [
            { id: 'rev3',   name: 'TRIPLE FLOW · 3 REVERTS',      short: 'REVERT ×3', pts: 1200 },
            { id: 'spell2', name: 'CAST TWICE · 2 SPECIALS',      short: 'SPELL ×2',  pts: 1600 },
            { id: 'grab2',  name: 'OLD STEEL TWICE · 2 RAIL GRABS', short: 'GRAB ×2', pts: 2000 },
        ],
    },
    {
        // #8727 (lane c — the breadth axis of the squad plan, slice 2): the
        // COMMONS's first card, and the ladder's descent past the pit. The
        // park is the city's green edge — terrain, not steel (the #7816
        // dormancy law stands; no rail id rides into RAILS) — so the card
        // asks what the commons' own ground closes: three reverts down the
        // garden's rounded rims (the rim IS the flow line, the quarry's own
        // law), two mega airs off the kicker's step-off into the garden (the
        // berm's crown feeds the same carry), and the crown — the longest
        // commute in the ladder: west across every district to the plaza's
        // steel, two rail grabs to close the tour. The objectives REUSE
        // established ids (the OBJ_TARGETS table stays pinned — no new gate
        // ships with a new park), and the clock keeps descending (45 — the
        // ladder runs 65/60/55/50).
        park: 'the-commons',
        capstone: true,
        name: 'THE COMMONS LINE',
        short: 'COMMONS',
        time: 45,
        blurb: 'THE GREEN OPENS — flow the garden, triple the fakie, crown on old steel',
        objs: [
            { id: 'rev3',    name: 'TRIPLE FLOW · 3 REVERTS',        short: 'REVERT ×3', pts: 1400 },
            { id: 'switch3', name: 'FAKIE THE GREEN · 3 SWITCH TRICKS', short: 'SWITCH ×3', pts: 1800 },
            { id: 'grab2',   name: 'THE LONG RIDE WEST · 2 RAIL GRABS', short: 'GRAB ×2', pts: 2200 },
        ],
    },
    {
        // #8780 (lane mini — the breadth axis of the squad plan): the LOT's
        // first card, and the ladder's descent past the green edge. The park
        // is the city's work ground — when the card landed it was terrain,
        // not steel (the #7816 dormancy law; #8871 retired the dormancy and
        // the lot's own rails ride into RAILS — the card keeps its own
        // objectives, the crown still commutes west) — so the card
        // asks what the lot's own ground closes: three reverts down the
        // footing field's poured rolls and the deck's pour (the grid IS the
        // flow line, the quarry's and commons' own law), three fakies on the
        // same poured faces the commons card rode on green (switch3 is the
        // established geography-free counter id — the commons' own proof,
        // #8727), and the crown — the longest commute in the ladder: west
        // across every district to the plaza's steel, two rail grabs to
        // close the tour. The objectives REUSE established ids (the
        // OBJ_TARGETS table stays pinned — no new gate ships with a new
        // park), and the clock keeps descending (40 — the ladder runs
        // 65/60/55/50/45).
        park: 'the-lot',
        capstone: true,
        name: 'THE LOT LINE',
        short: 'LOT',
        time: 40,
        blurb: 'THE GRID OPENS — ramp the deck, weave the footings, crown on old steel',
        objs: [
            { id: 'rev3',    name: 'TRIPLE FLOW · 3 REVERTS',        short: 'REVERT ×3', pts: 1500 },
            { id: 'switch3', name: 'FAKIE THE POUR · 3 SWITCH TRICKS', short: 'SWITCH ×3', pts: 1900 },
            { id: 'grab2',   name: 'THE LONG RIDE WEST · 2 RAIL GRABS', short: 'GRAB ×2', pts: 2500 },
        ],
    },
    {
        // #8820 (lane mini — the breadth axis of the squad plan, goal #7803
        // item 1): the TERMINAL's first card, and the ladder's descent past
        // the work ground — the sixth park and the first with a ROOF. The
        // park is the city's transit hall: terrain AND steel (TERMINAL_RAILS
        // — the mezzanine rail run and the gate line, appended last so every
        // stored grind.ri index rides untouched), and the line is
        // ARCHITECTURE: the card drops on the mezzanine slab, pops its crisp
        // south edge onto the ticket hall's furniture floor, weaves the
        // counters and desks, passes the broken office-window (the wall's
        // notch — the structural set piece), and rides the departures
        // concourse to the skylight shaft's crown. The objectives REUSE
        // established ids (the OBJ_TARGETS table stays pinned — no new gate
        // ships with a new park): the mezzanine rail run closes the grab in
        // the park's own steel, switch3 is the established geography-free
        // counter (the lot's own proof, #8780), and the shaft crown is the
        // terminal's own launch for the mega (the plaza's roof-deck crest
        // stays the proven one — the counter is geography-free). The clock
        // keeps descending (35 — the ladder runs 65/60/55/50/45/40).
        park: 'the-terminal',
        capstone: true,
        name: 'THE TERMINAL LINE',
        short: 'TERMINAL',
        time: 35,
        blurb: 'THE ROOF OPENS — mezzanine steel, fakie the hall, shaft air under the skylight',
        objs: [
            { id: 'railGrab', name: 'THE MEZZANINE LINE · RAIL GRAB', short: 'MEZZ GRAB', pts: 2000 },
            { id: 'switch3',  name: 'FAKIE THE HALL · 3 SWITCH TRICKS', short: 'SWITCH ×3', pts: 2400 },
            { id: 'roofMega', name: 'THE SHAFT ANSWERS · MEGA AIR',  short: 'SHAFT MEGA', pts: 3000 },
        ],
    },
    {
        // #8858 (lane mini — the breadth axis of the squad plan, goal #7803
        // item 1): the YARDS's first card, and the ladder's descent past the
        // transit hall — the seventh park and the first whose line is a CLIMB.
        // The park is the city's freight yard: terrain AND steel (YARDS_RAILS
        // — the gantry beam and the worn yard-track, appended last so every
        // stored grind.ri index rides untouched), and the line is the climb:
        // the card drops on the seat stack's top (A1, the container the maze
        // enters by), pops its crisp south edge onto the maze floor, weaves
        // the stacks as walls, climbs the gantry's ramp to the platform,
        // rides the crossbeam north over the whole yard (the new vantage no
        // park has), pours down the north leg's dump and runs the ballast
        // run-out out along the worn rail-head. The objectives REUSE
        // established ids (the OBJ_TARGETS table stays pinned — no new gate
        // ships with a new park): the crossbeam closes the grab in the
        // park's own steel, switch3 is the established geography-free counter
        // (the terminal's own proof, #8820), and the mega is the park's own
        // drop — the seat-stack pop and the beam-to-dump pour feed the
        // geography-free counter. The clock keeps descending (30 — the ladder
        // runs 65/60/55/50/45/40/35).
        park: 'the-yards',
        capstone: true,
        name: 'THE YARDS LINE',
        short: 'YARDS',
        time: 30,
        blurb: 'THE FREIGHT OPENS — weave the maze, climb the gantry, beam the yard, run the track',
        objs: [
            { id: 'railGrab', name: 'THE CROSSBEAM · RAIL GRAB', short: 'BEAM GRAB', pts: 2400 },
            { id: 'switch3',  name: 'FAKIE THE MAZE · 3 SWITCH TRICKS', short: 'SWITCH ×3', pts: 2900 },
            { id: 'roofMega', name: 'THE STACKS ANSWER · MEGA AIR', short: 'STACK MEGA', pts: 3500 },
        ],
    },
    {
        // #10853 (lane c — the breadth axis, levels first on Jon's order):
        // the crest's first card, and the ladder's descent past the freight
        // side — the eighth park and the first that is a CLIMB through
        // residential ground: terrace shelves split by retaining caps, the
        // street switchbacking up on smoothstep grades, stoops on the crest
        // green. The line is the cap chain: pop each cap (0.9), grind its
        // rail north-south (0.7 over, the house law), roll onto the next
        // terrace and pop the next cap — ledge-to-ledge up the hill. The
        // objectives REUSE established ids (the OBJ_TARGETS table stays
        // pinned — no new gate ships with a new park), and the clock keeps
        // descending (28).
        park: 'the-crest',
        capstone: true,
        name: 'THE CREST LINE',
        short: 'CREST',
        time: 28,
        blurb: 'THE CLIMB OPENS — pop the caps, grind the chain, close the tour under the arch',
        objs: [
            { id: 'railGrab', name: 'HOLD THE CAP LINE · RAIL GRAB', short: 'CAP GRAB', pts: 2600 },
            { id: 'stall3',   name: 'THREE STOOP LOCKS · 3 COPING STALLS', short: 'STALL ×3', pts: 3100 },
            { id: 'mega2',    name: 'TWO DECKS DOWN · 2 MEGA AIRS', short: 'MEGA ×2', pts: 3800 },
        ],
    },
    {
        // #10921 (lane c — the breadth axis, levels first on Jon's order):
        // the speedway's first card, and the ladder's descent past the
        // hillside — the ninth park and the first that is a RING: the banked
        // oval, the only curved ground in the game. The line is the track
        // itself: drop on the infield clay, ride up the bank on the
        // smoothstep (grade 0.29 at the sides — pumpable, the #8520 hill
        // tier), carve the transitions, pop the lip's crest for the mega,
        // pour down the outside and run it again. The objectives REUSE
        // established ids (the OBJ_TARGETS table stays pinned — no new gate
        // ships with a new park): the paling closes the grab in the park's
        // own steel (the west gate's rail), rev3 is the bank's own carving
        // (the established geography-free counter), mega2 is the lip's own
        // launch. The clock keeps descending (26 — the ladder runs
        // 65/60/55/50/45/40/35/30/28).
        park: 'the-speedway',
        capstone: true,
        name: 'THE SPEEDWAY LINE',
        short: 'SPEEDWAY',
        time: 26,
        blurb: 'THE OVAL OPENS — ride the bank, carve the ring, pop the lip, close on the gate rail',
        objs: [
            { id: 'railGrab', name: 'HOLD THE PALING · RAIL GRAB', short: 'PALING GRAB', pts: 2800 },
            { id: 'rev3',     name: 'THREE CARVES · 3 REVERTS',    short: 'CARVE ×3',    pts: 3300 },
            { id: 'mega2',    name: 'TWO LIP LAUNCHES · 2 MEGA AIRS', short: 'LIP MEGA ×2', pts: 4000 },
        ],
    },
    {
        // #10939 (lane c — the breadth axis, levels first on Jon's order):
        // the amphitheatre's first card, and the ladder's descent past the
        // oval — the tenth park and the first that is a BOWL OF STEPS: five
        // curved tiers around a low stage, the only curved stepped ground in
        // the game. The line is the bowl itself: drop on the apron, pop the
        // tiers east on the crest's own 0.9 steps laid out on arcs, chain the
        // reverts down the rounded faces, launch the top rim, and close on
        // the stage rail every line ends over. The objectives REUSE
        // established ids (the OBJ_TARGETS table stays pinned — no new gate
        // ships with a new park): the stage rail closes the grab in the
        // park's own steel, rev3 is the tiers' own faces (the quarry's
        // rounded-transition law), mega2 is the rim's own launch. The clock
        // keeps descending (24 — the ladder runs
        // 65/60/55/50/45/40/35/30/28/26/24).
        park: 'the-amphitheatre',
        capstone: true,
        name: 'THE AMPHITHEATRE LINE',
        short: 'AMPHI',
        time: 24,
        blurb: 'THE BOWL OPENS — pop the tiers, chain the faces, launch the rim, close on the stage rail',
        objs: [
            { id: 'railGrab', name: 'HOLD THE STAGE RAIL · RAIL GRAB', short: 'STAGE GRAB', pts: 3000 },
            { id: 'rev3',     name: 'THREE FACES · 3 REVERTS',        short: 'FACE ×3',    pts: 3600 },
            { id: 'mega2',    name: 'TWO RIM LAUNCHES · 2 MEGA AIRS', short: 'RIM MEGA ×2', pts: 4400 },
        ],
    },
    {
        // #10977 (lane mini — the breadth axis, levels first on Jon's order):
        // the viaduct's first card, and the ladder's descent past the theatre
        // — the eleventh park and the first that is a SECOND LEVEL: the deck
        // band rides 5.4 over the towpath, the game's first true elevated
        // line. The line is the deck itself: the hot drop-in lands on the
        // deck's own flat (PARK11_SEAT — the first drop-in that starts above
        // the ground), the rider rolls east past the pier-cap shelves (every
        // cap a ledge the line can hang on), flies the missing span (the gap
        // through the line — a drop the combo counter climbs over), lands the
        // standing cap and pours off the deck's east end onto the towpath.
        // The objectives REUSE established ids (the OBJ_TARGETS table stays
        // pinned — no new gate ships with a new park): the viaduct adds no
        // steel of its own, so the grab rides the commute law every terrain
        // park proved (the quarry's own proof, #7770 — west across the whole
        // world to the plaza's steel), rev3 is the deck's own pours (the
        // established geography-free counter), and mega2 is the park's own
        // drops — the missing span's launch and the deck-end pour feed the
        // geography-free counter. The clock keeps descending (22 — the ladder
        // runs 65/60/55/50/45/40/35/30/28/26/24/22).
        park: 'the-viaduct',
        capstone: true,
        name: 'THE VIADUCT LINE',
        short: 'VIADUCT',
        time: 22,
        blurb: 'THE SECOND LEVEL OPENS — ride the deck, fly the missing span, pour off the end',
        objs: [
            { id: 'railGrab', name: 'THE LONG RIDE WEST · RAIL GRAB', short: 'WEST GRAB', pts: 3200 },
            { id: 'rev3',     name: 'THREE POURS · 3 REVERTS',        short: 'POUR ×3',   pts: 3800 },
            { id: 'mega2',    name: 'TWO DROPS DOWN · 2 MEGA AIRS',   short: 'DROP MEGA ×2', pts: 4600 },
        ],
    },
    {
        // #11081 — THE BATHS LINE: the ladder's twelfth park and its capstone
        // card — the city's drained municipal bathhouse at its east edge. The
        // park's own ground is the drop-in: the seat rides the concourse's
        // flat on the tank's north-lip apron, the roll east lands on the rim
        // rail's start, and the 36 m coping grind along the lip IS the line —
        // the pour off its east end drops the rider into the tank (or back
        // onto the concourse), the springboard's lip over the deep end feeding
        // the air counter. The objectives REUSE established ids (the
        // OBJ_TARGETS table stays pinned — no new gate ships with a new
        // park): the grab rides the park's own rim steel (the stage rail's
        // own precedent, #10939 — the baths DO add steel of its own, two
        // rails under the existing coping/rail laws), rev3 is the tank's own
        // lip pours (the established geography-free counter), and mega2 is
        // the park's own launches — the rim-end pour and the springboard's
        // lip feed the geography-free counter. The clock keeps descending
        // (20 — the ladder runs 65/60/55/50/45/40/35/30/28/26/24/22/20).
        park: 'the-baths',
        capstone: true,
        name: 'THE BATHS LINE',
        short: 'BATHS',
        time: 20,
        blurb: 'THE DRAINED TANK — ride the rim, drop in, pop the springboard',
        objs: [
            { id: 'railGrab', name: 'HOLD THE RIM · RAIL GRAB',       short: 'RIM GRAB',   pts: 3400 },
            { id: 'rev3',     name: 'THREE LIP POURS · 3 REVERTS',    short: 'LIP ×3',     pts: 4000 },
            { id: 'mega2',    name: 'SPRINGBOARD LAUNCHES · 2 MEGA AIRS', short: 'SPRING ×2', pts: 4800 },
        ],
    },
    {
        // #11141 — THE CAMPUS LINE: the ladder's thirteenth park and its
        // capstone card — the city's university at its east edge, east of the
        // baths. The park's own ground is the drop-in: the seat rides the
        // quad's flat on the hall's west apron, the roll east climbs the hall's
        // west ramp to the roof, and the 18 m coping grind along the roof's
        // north lip IS the line — the pour off the roof's east end drops the
        // rider to the apron, the dorm deck's own pour feeds the revert
        // counter, and the gate's gap (the reference set's continuous-line bar —
        // a gap through a window, answered in the campus's own architecture)
        // carries the rider out the far side to the east bound. The objectives
        // REUSE established ids (the OBJ_TARGETS table stays pinned — no new
        // gate ships with a new park): the grab rides the park's own roof steel
        // (the stage rail's own precedent, #10939 — the campus DOES add steel
        // of its own, two rails under the existing coping laws), rev3 is the
        // deck and roof's own pours (the established geography-free counter),
        // and mega2 is the park's own launches — the roof-end drop and the
        // dorm's east pour feed the geography-free counter. The clock keeps
        // descending (18 — the ladder runs 65/60/55/50/45/40/35/30/28/26/24/
        // 22/20/18).
        park: 'the-campus',
        capstone: true,
        name: 'THE CAMPUS LINE',
        short: 'CAMPUS',
        time: 18,
        blurb: 'THE GATED QUAD — climb the hall, grind the roof, ride through the gate',
        objs: [
            { id: 'railGrab', name: 'HOLD THE ROOF · RAIL GRAB',       short: 'ROOF GRAB',   pts: 3400 },
            { id: 'rev3',     name: 'DECK AND ROOF POURS · 3 REVERTS', short: 'POUR ×3',     pts: 4000 },
            { id: 'mega2',    name: 'ROOF-END DROPS · 2 MEGA AIRS',    short: 'ROOF ×2',     pts: 4800 },
        ],
    },
    {
        // #11167 — THE ORCHARD LINE: the ladder's fourteenth park and its
        // capstone card — the city's harvest ground at its far east edge, east
        // of the campus. The park's own ground is the drop-in: the seat rides
        // the west apron flat on the line's axis, the roll east climbs the
        // barn's west pour to the deck, and the 16 m coping grind along the
        // deck's north lip IS the line — the pour off the deck's east end
        // lands the rider in the silos' gap (the gap's own centre on the
        // axis), and the rows' domes and the crop bands east of them feed the
        // revert counter. The objectives REUSE established ids (the
        // OBJ_TARGETS table stays pinned — no new gate ships with a new
        // park): the grab rides the deck's own coping (the stage rail's
        // precedent, #10939 — one rail instance under the existing law), rev3
        // is the pours' and rows' own geography-free counter, and mega2 is the
        // deck-end drop and the silo-gap run's launches. The clock keeps
        // descending (16 — the ladder runs …22/20/18/16).
        park: 'the-orchard',
        capstone: true,
        name: 'THE ORCHARD LINE',
        short: 'ORCHARD',
        time: 16,
        blurb: 'THE HARVEST GROUND — climb the barn, grind the deck, run the rows',
        objs: [
            { id: 'railGrab', name: 'HOLD THE DECK · RAIL GRAB',       short: 'DECK GRAB',   pts: 3400 },
            { id: 'rev3',     name: 'POUR AND ROWS · 3 REVERTS',       short: 'POUR ×3',     pts: 4000 },
            { id: 'mega2',    name: 'DECK-END DROPS · 2 MEGA AIRS',    short: 'DECK ×2',     pts: 4800 },
        ],
    },
]

// How many of each objective the sim must accrue before it closes. All the
// "×2" goals need two honest commits; the one-offs need one real event.
// Slice 166 grew the ladder: the ×3 goals need three. Slice 167 crowned it:
// the card's two doubles and the sentence (spotDone — slice 21's own flag).
export const OBJ_TARGETS = {
    gapAir: 1, twinRev: 2, roofMega: 1,
    secret: 1, spell: 1, railGrab: 1,
    switch2: 2, stall2: 2, mega2: 2,
    spell2: 2, rev3: 3, grab2: 2,
    switch3: 3, stall3: 3, mega3: 3,
    cardRev: 2, cardGrab: 2, cardLine: 1,
}

// Crown bonus — every tour crowns the same as slice 5's tour money.
export const STAGE_BONUS = 1500

// Clamped stage index: junk (missing, NaN, out of range) falls back to 0, so
// every consumer can trust what makeGame/restore hands it.
export const clampStage = (n) =>
    Number.isInteger(n) && n >= 0 && n < STAGES.length ? n : 0
