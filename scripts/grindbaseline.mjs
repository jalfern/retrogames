// grindbaseline — #7780 (SQUADS 2/5): the GRIND CITY baseline recorder.
// One command re-records the critic's inputs on any commit:
//   npm run grindbaseline -- <commit-or-worktree> <outdir> [--runs a,b] [--port P] [--keep] [--flags A B]
// The fixed runs (same seed, same pad stream every time — the pad stream is a
// per-tick char string over a 64-char alphabet, bit 1=left 2=right 4=up
// 8=down 16=a 32=b, so a run is reproducible on any commit), TWO recordings
// per run (the ?judgecam=1 side-on lens for animation/board/tricks/effects,
// the game camera for camera/park/look/momentum), 12 frames per run at 0.5 s
// spacing (a run may carry its own `spacing` — the campus run carries 20,
// #11273) with the time burned per tile and one sheet per run per camera (the
// judge cam gets the 4x3 contact sheet; the game cam gets a native-resolution
// horizon-band window, #12423). Recordings live OUTSIDE the repo (default
// ~/Dev/forge-squads/grind-city/baseline/<sha>/), never committed.
// --flags A B compares two recorded dirs and writes per-run same-route /
// route-changed flags from the position trace + per-mark sim hash (#7780's
// hard part: a physics merge changes the route under the same pads).
import { writeFileSync, mkdirSync, rmSync, readFileSync, existsSync, readdirSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { resolve, join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { createHash } from 'node:crypto'
import { launch, openGame } from './lib/harness.mjs'
import { STREAMS, CHARS } from './lib/grindbaseline-streams.mjs'

const REPO = resolve(dirname(new URL(import.meta.url).pathname), '..')

// The runs the rubric's breadth asks for. Each stream is recorded ONCE
// from the game's own driving brains at seed 7 (scripts/lib/grindbaseline-
// streams.mjs — planner v0/v4/v5/v10/v12, search bot v3) and frozen as text: the
// same pads feed the same sim on any commit, so a run is reproducible
// everywhere, and a commit that changes the route under the same pads earns
// its route-changed flag honestly. The mark window seats the 12 frames
// (0.5 s spacing) ON the measured feature span — the sheet is shot for
// judging (#7554): the rail run's tiles show the grind, not the approach.
// The in-page feature counters report what each run actually showed, and the
// check ASSERTS the coverage per run — measured, not claimed.
const RUNS = [
    { id: 'flat', feature: 'flat-ground riding', seed: 7, stream: 'v5', ticks: 700, markFrom: 340 },   // v5's flat cruise 340-700 (re-recorded #9575 on the coast sim): the ollie 243 + gap trick 302 + manual chain 303-318 + the held manual 324-432, then the pure coast — the window keeps grind=0 flip=0 (the law's premise) at min 6.15 / mean 7.75, zero crawl
    { id: 'rail', feature: 'rail grind', seed: 7, stream: 'v4', ticks: 1400, markFrom: 24 },         // v4 DARE freeze (#11189 re-record) RE-SEATED by #11390: the opening bite is rail 0 (Boardslide, dEnd 12.44 — outside the 5 m read window, the #11189 law intact) at t 34, the grind 34-176 (143 ticks, vt 5.26), pop-off + landing past 176. markFrom seats the 12 frames on the grind itself — the old 1030 seat rode the bar detour's hop (the #9114-era comment's plaza window died with the #11189 re-record). The stream text is byte-identical: the planner scan (#11189) found no out-of-window latch inside 1030+, so the seat — not the pads — is the re-cut; the recording now actually grinds (#7554: the tiles show the grind, not the approach)
    { id: 'flip', feature: 'flip trick with its landing', seed: 7, stream: 'v3', ticks: 600, markFrom: 263 }, // v3 search bot (#9233 re-cut): the trench-gap ollie 244, the committed Kickflip 285-302 landing the deck at 302 (Indy + Gap pay), manual 303-433 — markFrom seats the frames on air / mid-flip / landing+manual
    { id: 'ramp', feature: 'ramp or transition', seed: 7, stream: 'v10', ticks: 1030, markFrom: 660 }, // v10 AIR route (re-recorded #8694): transitions 630-754 + the kicker air 731-747, landing transitions 816-939, done@1029
    { id: 'line', feature: 'full line at speed', seed: 7, stream: 'v0', ticks: 1010, markFrom: 680 },  // v0's whole win line (#9575 re-cut: done@1009, max speed 9.81 — the whole word S-K-A-T-E rides it, stamped 14/303/861/903/1009): the fast late line + win approach; markFrom seats the last mark on the win tick (the #9233 idiom — the frames ride the re-cut line's own last leg)
    // #7814 — the breadth law (PLAN.md): one run in every level, so the EAST
    // card shows up in front of the critic the day it lands. v5's flat cruise
    // pads ride the EAST district's ground (the sim is stage-aware; the pads
    // are open-loop, so the route is whatever EAST gives them — measured, and
    // the mark window seats on the measured span below). ?stage=6 seats the
    // rung on the harness reset (index.jsx).
    { id: 'east', feature: 'the EAST district ground — the ladder\'s second park', seed: 7, stream: 'v5', ticks: 760, markFrom: 340, stage: 6 },
    // #8095 — the branch deepened: the district's SECOND card gets its own
    // run (the same breadth law — one run in every level). The pads are
    // open-loop, so the route is v5's flat cruise on the district's ground;
    // what the run shows is the card itself — the STAGE 8/8 · ROOFS chip and
    // the card's own tour (ROOF MEGA / STALL ×2 / CANAL FLIGHT) ride the HUD.
    { id: 'east2', feature: 'the EAST district\'s second card — THE ROOF LINE', seed: 7, stream: 'v5', ticks: 760, markFrom: 340, stage: 7 },
    // #8219 — the district deepened again: the THIRD card gets its own run
    // (the same breadth law — one run in every level). The pads are open-loop,
    // so the route is v5's flat cruise on the district's ground; what the run
    // shows is the card itself — the STAGE 9/9 · BOWL chip and the card's own
    // tour (SWITCH ×2 / TWIN REVERTS / GRAB ×2) ride the HUD.
    { id: 'east3', feature: 'the EAST district\'s third card — THE BOWL LINE', seed: 7, stream: 'v5', ticks: 760, markFrom: 340, stage: 8 },
    // #8520 — THE HILL run: the slice's own feature, named on it. The win line
    // (stream v0h, re-recorded headless against the re-grounded sim) over the bowl
    // pass at t600-1038: in at 7.0, up the west wall at 9.0, MELON GRAB + REVERT,
    // cresting the far rim (x=-45) at 8.68 and carrying 9.47 back down — the old
    // law stalled every small hill the lines met (35/35 plaza small hills stopped
    // a cruise rider); measured after: zero stalls on every plaza card, 0/35 small
    // hills stop the push cap. The pre-re-ground pads pressed a flip on the rising
    // wall; under the hotter feed it lands short and the line bails mid-wall — git
    // holds the old recording.
    { id: 'hill', feature: 'cresting the park\'s hills at momentum — the #8520 move', seed: 7, stream: 'v0h', ticks: 1038, markFrom: 600 },
    // #8097 — the rider whose difference is a verb: THE PIVOT's manual ladder
    // climbs past the standard ceiling (the ladder words 180→1080, the
    // 900!/1080! words). The pads are hand-crafted open-loop — recorded ONCE
    // headless against the shipped sim at seed 7 (scripts/lib/grindbaseline-
    // streams.mjs): ollie on the flats (air 201-255), land @256, the a+right
    // press @256 ONE tick inside the 0.22 s grace (the MANUAL word @257),
    // held through the climb — the words 180/360/540/720/900/1080 @304-442,
    // Manual1080 pays on the release @558, then a 17-tick ride-out.
    // ?rider=pivot seats the stance on the harness reset (index.jsx's boot).
    { id: 'ladder', feature: 'THE PIVOT\'s manual ladder — the climb to Manual1080', seed: 7, stream: 'man', ticks: 575, markFrom: 226, rider: 'pivot' },
    // #8096 — the bar detour: the dare brain's own steel ride.
    // v12 is makeBot(12) at seed 7, frozen (#9524 re-record against the merged
    // sim): the pop-sweep lands the latch at 1179 (Tailslide:110 + Spin:40,
    // steel:rail, vt 2.70), the chosen hop leaves the steel at 1180 (x ≥ 16.65,
    // east of tryLatch's tip guard — the hop can never re-bite), the hop
    // flight 1180-1225 lands at 1226 and the manual arms ONE tick inside the
    // grace at 1227, riding 1227-1246 (Manual:52 pays on the release at 1247),
    // and the sweep press at 1248 (a + right ONE tick — the 180 rotation pays
    // Spin 40 + the switch multiplier, never a short-rotation bail) lands 1299
    // at (19.03, 7.84) heading west at 6.5 — the SWITCH! TRICKS +25%. The
    // mark window seats the frames ON the detour: 1179 rides the steel (the
    // latch tick), 1209 the hop's flight, 1239 the grace walk-out, 1269 the
    // sweep's flight.
    { id: 'bar', feature: 'the bar detour — ride, chosen hop, grace walk-out, ollie sweep', seed: 7, stream: 'v12', ticks: 2200, markFrom: 1149 },
    // #8220 — the roster's sixth ride, re-cut by Jon's #8248-C answer: THE
    // LINKER's verb is the CARRY — the manual refuses its own losses (the
    // entry toll and the hold's carve/roll drag, one factor). The pads are
    // the ladder run's own verified geometry (ollie on the flats, land @256,
    // the a+right press @256 one tick inside the grace) with the hold cut to
    // the Linker's 720 cap: the climb words 180/360/540/720 @304-386, the
    // rung pays CAP on the release @391 (hold OFF @392), a 17-tick ride-out
    // ends on the plaza flat (the full 5 s hold rides straight into the bowl's
    // transition — measured, dirty). The trace's speed column IS the carry:
    // the Linker holds ~8.5 through the hold where the standard rider bleeds
    // to ~6.8 (measured, same pads). ?rider=linker seats the rig on the
    // harness reset (index.jsx's boot).
    { id: 'roster', feature: 'THE LINKER carries the manual — the roster\'s sixth rider\'s own verb', seed: 7, stream: 'carry', ticks: 408, markFrom: 78, rider: 'linker' },
    // #8764 — the roster's seventh ride: THE BUFFER's bite refusal. The pads
    // are the rail run's OWN frozen v4 geometry (the same open-loop stream the
    // `rail` run rides — the planner RAIL loop, the latch at 1069), so the A/B
    // pair is the cleanest the recorder carries: same seed, same pads, the
    // rider the only difference. The trace's vt column IS the refusal: the
    // Buffer's latch keeps more than the rail run's standard latch at the same
    // tick (its loss halved by the one factor), and `bite:refuse` is the
    // verb's own tell. ?rider=buffer seats the rig on the harness reset.
    { id: 'bite', feature: 'THE BUFFER refuses the bite — the roster\'s seventh rider\'s own verb (the rail run\'s v4 geometry, the rider the only difference)', seed: 7, stream: 'v4', ticks: 1400, markFrom: 1030, rider: 'buffer' },
    // #9234 — the roster's eighth ride: THE KEEPER's chain refusal. The pads
    // are the roster run's OWN carry geometry to the trick build (the first 286
    // ticks verbatim — Big Air + Revert at 245, the chain living at 2 links /
    // 269 pts) plus the measured bail tail (the B hold @286 — the gap's
    // landing reads short, "BAILED — landed it short", the chain living at the
    // bail), because the roster recording measured STALE at this slice's merge
    // (the recorded Linker carry is dead on the shipped sim — the slice's
    // clause, #8764's via #8522 item 1, rides the re-derived stream). The A/B
    // pair: the same text, the rider the only difference — the bare rig's chain
    // dies whole at the bail (0 links / 0 pts), the KEEPER's holds (2 links,
    // the sparks pay the toll 269 → 135, the record stands, `chain:hold` is
    // the verb's tell and the pill reads CHAIN SURVIVES AT ×N, #10633's words). The mark window seats
    // the bail on frame 6 (286) and the pill on frames 7-9; the resume rides
    // frame 11 (436). ?rider=keeper seats the rig on the harness reset.
    { id: 'keep', feature: 'THE KEEPER refuses the chain\'s death — the roster\'s eighth rider\'s own verb (the roster run\'s carry geometry to the trick build + the measured bail tail; the rider the only difference)', seed: 7, stream: 'keep', ticks: 460, markFrom: 106, rider: 'keeper' },
    // #9932 — the roster's ninth ride: THE PLANTER's plant refusal. The pads
    // are the line run's OWN frozen v0 geometry with ONE tick edited — the
    // a+b press @394 on the roof-approach bank, where the slope gate answers
    // (slope 0.844, speed 7.48, grounded: wall plant fires @394, the climb
    // 6.31 converts at PLANT_GAIN, Mega Air + WallPlant pay at the landing
    // @488) — so the A/B pair is the recorder's cleanest: same seed, same
    // pads, the rider the only difference (the BUFFER's idiom). The trace's
    // speed column IS the refusal: the standard rider's plant exit reads
    // 4.11 m/s (the 0.55 toll whole), the Planter's 5.80 (the toll halved by
    // the one factor), and `plant` is the verb's own tell. The mark window
    // seats the approach on frame 0 (334), the plant press on frame 1 (394)
    // and the ride-out on the rest; the run stops at 700 — the open-loop pads
    // drift the faster route into a short landing at 740, past the verb (the
    // recorder's documented caveat), so the recorded run ends before it.
    // ?rider=planter seats the rig on the harness reset.
    { id: 'plant', feature: 'THE PLANTER refuses the plant\'s bill — the roster\'s ninth rider\'s own verb (the line run\'s v0 geometry with the bank press @394; the rider the only difference)', seed: 7, stream: 'plant', ticks: 700, markFrom: 334, rider: 'planter' },
    // #8780 — the fifth park: THE LOT gets its own run (the same breadth law
    // — one run in every level, so the park shows up in front of the critic
    // the day it lands). The pads are open-loop v5's flat cruise on the lot's
    // ground; what the run shows is the park itself — the STAGE 11 chip and
    // the card's own tour ride the HUD. The mark window seats on the measured
    // span when the baseline re-records (the east legs' law); ?stage=11 seats
    // the rung on the harness reset (index.jsx).
    { id: 'lot', feature: "THE LOT — the ladder's fifth park, the city's work ground", seed: 7, stream: 'v5', ticks: 760, markFrom: 340, stage: 11 },
    // #9105 — THE TERMINAL: the sixth park's own run (the breadth law — one run
    // in every level; the recorder carried no TERMINAL entry until this slice).
    // The pads are open-loop v5's flat cruise on the hall's ground; what the run
    // shows is the park itself — the STAGE 12 chip and the card's own tour ride
    // the HUD — and with #9105's dome coverage law the hall's open side wears
    // the house sky in every tile the sheet shoots. The mark window seats on the
    // measured span when the baseline re-records (the east legs' law);
    // ?stage=12 seats the rung on the harness reset (index.jsx). #12461: the run's
    // game-cam sheet is a native-res deck-band window (SHEET), not the horizon-band
    // window — inside the hall the horizon anchor frames empty sky and the deck reads
    // at 0 px; the deck band (subject+deck centre 895,790 at the mid frame) is framed.
    { id: 'terminal', feature: 'THE TERMINAL — the ladder\'s sixth park, the city\'s transit hall', seed: 7, stream: 'v5', ticks: 760, markFrom: 340, stage: 12 },
    // #9160 — THE COMMONS: the fourth park's own run (the breadth law — one run
    // in every level; the recorder carried no COMMONS entry until this slice,
    // gap 8's owed tail). The pads are open-loop v5's flat cruise on the
    // commons' ground; what the run shows is the park itself — the STAGE 10 chip
    // and the card's own tour ride the HUD — and with this slice's line dressing
    // the drop-in's band wears kit at eye level and mid-ground in every tile the
    // sheet shoots. The mark window seats on the measured span when the baseline
    // re-records (the east legs' law); ?stage=10 seats the rung on the harness
    // reset (index.jsx).
    // #11330 — the commons' line re-cut: the crown rollers on the seat axis
    // (park.js ROLLERS4) turn the berm's fall into a chain, and the frozen
    // stream grows v5's own 60-tick cruise tail (v5c) so the run ends on the
    // esplanade's south lip — launch 767, land 791, measured at seed 7. The
    // mark window (340) keeps its pin: its frames now seat ON the chain.
    { id: 'commons', feature: 'THE COMMONS — the ladder\'s fourth park, the city\'s green edge', seed: 7, stream: 'v5c', ticks: 820, markFrom: 340, stage: 10 },
    // #9543 — THE QUARRY: the descent's third park's own run (the breadth law —
    // one run in every level; the recorder carried no QUARRY entry until this
    // slice, one of the ladder's last two cards never ridden in front of the
    // critic). RE-CUT with #11372 (the slice's own line moved under the
    // recorder): the frozen v5 cruise never rode the bench line — it rolled the
    // flat ground east of the district (the capstone's flow line) and the
    // stall-and-crawl sat outside the mark window (measured, the pre-slice
    // trace). The run now RIDES the park's line end to end on its own frozen
    // stream (quarry — streams.mjs, the measured route): the drop-in at the
    // axis seat (114.7, −40) — the seat law's own close (#11372: the seat ON
    // the bench line's axis, the heading law +z down-axis) — link-south's rail
    // 6 m from the feet, three ollie presses seating four grinds (link-south,
    // bench-south's ledge line, bench-north's ledge line, link-north — 409
    // grind ticks, open loop), the kicker lane crossed on the ground between
    // the two ledge lines, and the close on the park's own goal — the chain
    // settles at 814 and the SCORE TARGET goal pays on the north apron with
    // the pit crew's crowd ahead (the speedway's own close, #11352). The whole
    // line in front of the critic, the clock law riding with it (2:00 — the
    // stage's own time, harder through what the line asks for never the clock,
    // #11233). The mark window (markFrom 66, spacing 68 — a run may carry its
    // own, #11273's idiom) seats the 12 frames across the whole line, the last
    // ON the goal tick.
    // What the run shows is the park itself — the STAGE 9 chip and the card's
    // own tour ride the HUD. ?stage=9 seats the rung on the harness reset
    // (index.jsx). The run's own counters: stage 9, dist 86.1, max speed 6.51.
    { id: 'quarry', feature: 'THE QUARRY — the descent\'s third park, the pit east of the district', seed: 7, stream: 'quarry', ticks: 840, markFrom: 66, spacing: 68, stage: 9 },
    // #9543 — THE YARDS: the descent's seventh park's own run and the ladder's
    // LAST card (the breadth law — one run in every level; the recorder carried
    // no YARDS entry until this slice — the other of the two cards never ridden
    // in front of the critic, and the run #9266's yards crowd was judged
    // without: its verdict barNote named run "yards" and the recording did not
    // carry it — this entry is the remedy the barNote asked for). The pads are
    // open-loop v5's flat cruise on the freight side of the transit hall — the
    // park's own climb (the crossbeam ride) closes the tour above the yard;
    // what the run shows is the card itself — the STAGE chip and the card's own
    // tour ride the HUD. The mark window seats on the measured span (the #9233
    // idiom): the apron cruise 340-670 at 6.5-7.0 m/s with the freight band —
    // #9266's own crowd — inside frames 4-8; the early stop-and-go at 130-170
    // (0.7 m/s at 150, the air ticks' home) is measured and left outside.
    // ?stage=13 seats the rung on the harness reset (index.jsx); the run's own
    // counters: stage 13, dist 60.1, max speed 8.79 (the #9575 re-record's
    // measured pair — the 83.0/8.62 this comment carried was stale before the
    // re-cut and is re-pinned here).
    // RE-CUT with #11331 (the place's own run, the yards stream — the breadth
    // law's seventh park re-records WITH the change): the slice moves no steel
    // (the siding, the crate rows and the gantry's silhouette are presentation
    // kit, and the dust band opened), so the pads ride the SAME line and the
    // re-record reproduces the run's own counters (dist 60.14, max speed 8.79,
    // zero grind/flip/manual ticks, 17 air ticks — measured on the re-cut, the
    // #9575 pair whole) — what the sheet now wears is the park: the apron
    // cruise's tiles carry the freight band the drop-in's east field grew (the
    // siding's parked cars and the crate rows inside frames 4-8, the gantry's
    // boom above them), and the window stays seated on the measured span (340,
    // the #9233 idiom).
    { id: 'yards', feature: 'THE YARDS — the descent\'s seventh park, the freight side of the transit hall', seed: 7, stream: 'v5', ticks: 760, markFrom: 340, stage: 13 },
    // #10921 — THE SPEEDWAY: the ladder's ninth park's own run (the breadth
    // law — one run in every level; the capstone card's ground). RE-CUT with
    // #11352 (the slice's own line moved under the recorder): the frozen v5
    // cruise never rode the oval — it rolled the infield's west edge, stalled
    // at the south bank's foot, crested the WEST lip and ended stalled in the
    // crest's stoop (measured, the pre-slice trace). The run now RIDES the
    // oval's line end to end on its own frozen stream (speedway — streams.mjs,
    // the measured route): the start straight under the gantry, the north
    // gate, the climb round the east side holding B (the hill-tier pump), the
    // lip's south crest, the pour off it and the apron return west and UP the
    // paling facing north — the run closes on the park's own stand with the
    // house ahead at (385.4, -14) on the west apron's flat, never on the
    // seam's neighbour — the whole line in front of the critic, the clock law
    // riding with it (2:00, harder through what the line asks for never the
    // clock, #11233). The mark window (markFrom 60, spacing 100) seats the 12
    // frames across the whole line.
    // What the run shows is the park itself — the STAGE 15 chip and the card's
    // own tour ride the HUD. ?stage=15 seats the rung on the harness reset
    // (index.jsx).
    { id: 'speedway', feature: 'THE SPEEDWAY — the ladder\'s ninth park, the banked oval', seed: 7, stream: 'speedway', ticks: 1300, markFrom: 60, spacing: 100, stage: 15 },
    // #11378 — THE AMPHITHEATRE gets its own run (the breadth law's tenth
    // park — #8294's standing rung: one run in every level; the capstone
    // card's ground). The v5 flat cruise rode the podium line (#11231's
    // re-cut, the x = 444 corridor) but NOT the bowl — the park is named for
    // its stepped seating and the generic cruise never climbed the tiers. The
    // amphitheatre's own frozen stream (amphi — makeBot(0) wearing THE
    // AMPHITHEATRE LAW, #11378; provenance in grindbaseline-streams.mjs):
    // the south-facing spawn pivots east on the apron, the five crescents
    // (T1..T5 — the crest's step law on arcs, each 0.9 over 4 m) pump up at a
    // held 6.5 with z converging on the diameter, the rim's outer face
    // launches at 282, the 51-tick flight carries straight down the axis,
    // the landing (333) rolls to the park's east bound (x 480) by ~350 and
    // the bound sit holds through the last tick. Zero tumbles, zero grinds
    // (the stage rail sits west of the seat — the line rides east, away from
    // it); score 0 is honest: the climb chain rides clean. What the run shows
    // is the park itself — the bowl's ground, the tier chain and the rim
    // launch in front of the critic, and the STAGE 16 chip + the card's tour
    // ride the HUD. The mark window (markFrom 60 — RE-CUT from 150: the
    // podium window seated the frames on the slabs and the gate, content the
    // bowl run does not ride) seats the 12 frames on the run's own measured
    // span — the roll-on (60-120), T1→T2 (120-180), T2→T3 (180-240), T3
    // through T5 and the launch (240-300), the flight and the landing
    // (300-360), then the bound sit (360-720). ?stage=16 seats the rung on
    // the harness reset (index.jsx).
    { id: 'amphitheatre', feature: 'THE AMPHITHEATRE — the ladder\'s tenth park, the stepped bowl', seed: 7, stream: 'amphi', ticks: 760, markFrom: 60, stage: 16 },
    // #10977 — the breadth law rides the eleventh park: THE VIADUCT gets its
    // own run (one run in every level — the amphitheatre's own law, #8294).
    // The viaduct's own frozen stream (viad — makeBot(0) wearing the deck
    // law, #10977, and the chain law, #11757), RE-CUT by #11757 against the
    // chain-steel sim and RE-RECORDED by #12660 after the seat re-seat:
    // #12660 moved PARK11_SEAT to the HEAD of the west band (491.5, 0) —
    // the old seat (497) stood on the launch rail's cut face and opened the
    // drop-in on a dead slab, the look page's line absent from the opening
    // view — and the frozen pads (open-loop, recorded at the old seat) died
    // with the move, so the stream was re-recorded headless against the new
    // sheet (#11757's RE-CUT's own honest path). The chain law is
    // rail-relative and untouched: the seat drops in at 3, is pushed to the
    // cruise floor and rolls east; the press fires once as the roll-on
    // crosses the window's west edge (measured t47, x 496.59) — and the
    // RIDDEN LINE IS THE CHAIN: LATCH viad-launch-rail t70 (x 499.08, the
    // lip's deck-catch reach takes the arc at the cruise floor 6.5), tip
    // pop t78 (vy 1.20), pop-arc transfer over shoulder 1, LATCH
    // viad-span-rail t103 (x 502.44), the hole's whole length (94 ticks,
    // the toll bleeds 6.11 -> 5.74), tip pop t197, second transfer, LATCH
    // viad-landing-rail t222 (x 513.83), lip pop t233 pours onto the east
    // deck (down to the 5.4 by t259). The east band ride POURS OFF THE
    // DECK'S EAST END at t334 (air 334-390), the flight crossing the gate's
    // threshold bar (0.72) airborne at x 527.4 (t351), landing bound-clamped
    // at 528.0 at t390. Zero tumbles. The tail past the landing is the bound
    // sit the current planner's waypoints own at the park's east clamp (x
    // clamps at 528 while z creeps onto the baths' seat line) — it sits
    // OUTSIDE the mark window, so the sheet never shows it. The mark window
    // is a BEAT LIST (#11229's own shape, re-cut onto the new route's
    // measured beats): the roll-in from the head (10 — the drop-in's own
    // opening view, the line ahead), the ollie's rise (60), the launch latch
    // (70), the first transfer (90), the span grind's three beats over the
    // hole (120/150/180), the tip pop into the second transfer (200), the
    // landing grind (230), the pour onto the deck (250), the east band ride
    // (300) and the gate's threshold flight (350). Every tick measured ON
    // the ridden line (the trace's own beats) — the marks seat ON the steel
    // (#11757's ask: the critic sees the chain the player gets). Score 7169
    // is honest — the SAME as the pre-re-seat route: the chain pays the
    // same — RAIL_LINE the second steel, TRIPLE_LINE the third (#3941's
    // escalation) plus the ollie and the grind verbs; the combo climbs over
    // the hole. The open-loop replay reproduces the recorded drive
    // tick-for-tick (0 mismatches over 760).
    { id: 'viaduct', feature: 'THE VIADUCT — the deck\'s steel catches the ridden line: launch → span → landing (#11757)', seed: 7, stream: 'viad', ticks: 760, marks: [10, 60, 70, 90, 120, 150, 180, 200, 230, 250, 300, 350], stage: 17 },
    // #11081 — the breadth law rides the twelfth park: THE BATHS gets its
    // own run (one run in every level; the recorder carried no BATHS entry
    // until this slice, the ladder's last card never ridden in front of the
    // critic). The baths' own frozen stream (baths — makeBot(0) wearing the
    // rim law, #11081): the frozen v5 pads could NOT hold this park's line
    // (their plaza steering dropped the rider off the rim into the drained
    // tank — measured: y to −3.79, z crossing the rim line −9 to +9.2, the
    // ride ending mid-tank at x 540 — no tumble, but no rim ride either), so
    // the run rides the rim law's measured line instead: the seat (530, −9)
    // rolls east at the cruise floor (6.50 m/s), z locked to the pool's north
    // rim coping line and y locked flat (0.00, the concourse's own tile), the
    // whole run along the pool's north edge — the west shelf, the tiled
    // bottom, the deep end and the springboard's lip all pass under the rim
    // line — to the east bound (576 = MESH_EAST = PARK12.x1) by t≈415, then
    // the bound sit through the last tick. Zero tumbles / grind / air, the
    // whole run on the baths' own ground. What the run shows is the card
    // itself — the crown-worn STAGE 19/19 · BATHS chip and the card's own
    // tour (RIM GRAB / LIP ×3 / SPRING ×2) ride the HUD; the mark window
    // (markFrom 60) seats the 12 frames ON the measured feature span (the
    // east run's own law — measured, not claimed).
    { id: 'baths', feature: 'THE BATHS — the ladder\'s twelfth park, the drained tank', seed: 7, stream: 'baths', ticks: 760, markFrom: 60, stage: 18 },
    // #11141 — THE CAMPUS gets its own run (the breadth law's thirteenth park:
    // one run in every level; the recorder carried no CAMPUS entry until this
    // slice, the ladder's newest card never ridden in front of the critic). The
    // campus' own frozen stream (campus — makeBot(0) wearing the campus law,
    // #11141): the frozen v5 pads could NOT hold this park's line (their plaza
    // steering wandered the rider off the axis — measured: z from −8 to +19.1 —
    // and stalled on the quad at x 584.9, 40 m short of the bound, never riding
    // the roof line through the gate), so the run rides the campus law's measured
    // line instead: the seat (578, −8) rolls east, climbs the hall's west ramp
    // (0.257 max grade, the HILL band — the pump's hill tier carries it, speed
    // 6.50 → 7.8), rides the roof's flat (y 2.4, z locked to −8, max deviation
    // 0.000 — one straight shot), pours off the roof's east end (the run's only
    // air — a 38-tick flight), lands on the apron and rolls through the gate's
    // gap (z −12..−4, centred on the line's own axis) to the east bound (624 =
    // MESH_EAST = PARK13.x1) by t≈358, then the bound sit through the last tick.
    // Zero tumbles, the whole run on the campus' own ground. What the run shows
    // is the card itself — the crown-worn STAGE 20/20 · CAMPUS chip and the
    // card's own tour (ROOF GRAB / POUR ×3 / ROOF ×2) ride the HUD; the mark
    // window (markFrom 60 — RE-CUT #11273, the seat confirmed by measurement:
    // the pour crosses the portal — the gatehouse towers (x 614..618) flanking
    // the gap — at ticks 289-317, z locked to −8.0, entry speed 8.37, the rider
    // airborne over the threshold bar through the portal room; the path never
    // moves, the additions only flank and cross it) seats the 12 frames ON the
    // measured feature span: the climb and the roof ride (60-270), the pour and
    // the portal crossing (300), the gate exit (330) and the bound sit
    // (360-390) — the east run's own law, measured, not claimed.
    // RE-CUT #11273 (second cut, this session): the judge lens's measured
    // coverage (covprobe, 760-tick SCAN on both heads) gaps at 320-330 on
    // main and 300-330 on the gatehouse branch — the pure-state lens has no
    // solid solve (#10565) and sits behind the flanking towers while the
    // rider crosses the gap (x 614..618, ticks 289-317). A 30-step lattice
    // therefore re-seats 300 on one side only and the pair compares
    // different moments (the critic's board read flipped on it, verdict
    // 2026-12-25T23-45-33Z). The window moves wholly BEFORE the gap:
    // markFrom 70, spacing 20 — ticks 70..290, measured covered on BOTH heads
    // on BOTH lenses (zero re-seats, identical ticks side to side), still the
    // climb + roof ride + the pour's onset. The crossing itself is carried by
    // the PR's matched before/after art (docs/art/grind-city/), not by the
    // sheet. The bound sit (358+) is deliberately out of the window.
    { id: 'campus', feature: 'THE CAMPUS — the ladder\'s thirteenth park, the gated quad', seed: 7, stream: 'campus', ticks: 760, markFrom: 70, spacing: 20, stage: 19 },
    // #11297 — THE CREST gets its own run (the breadth law's hillside park:
    // one run in every level; the recorder carried no CREST entry until this
    // slice — the eighth park's climb never ridden in front of the critic). The
    // crest's own frozen stream (crest — makeBot(0) wearing the CREST LAW,
    // #11297): the frozen v5 pads could NOT hold this park's line (their plaza
    // steering wandered the rider off the chain's axis and the generic steer
    // would U-turn the rider west onto the yards — the deck/rim/campus laws'
    // own measured shape), so the run rides the crest law's measured line
    // instead: the seat (340, 0) rolls east at the cruise floor (6.50 m/s), z
    // locked to the axis (max |z| 0.00 — the law holds the line), the street's
    // three climbs carry it up the terrace (y 0.9 → 1.8 → 2.7 → 3.6, t≈60-310),
    // the crest green passes under the arch and the run POURS OFF THE EAST END
    // (air 389-434 — the run's only air, 3.6 over the seam's flat), landing
    // bound-clamped at x 384 (CREST_BOUND = PARK8.x1) by t≈460, then the bound
    // sit through the last tick. Zero tumbles, zero grinds, max speed 7.04 (the
    // pour's own fall); score 0 is honest — the climb rides clean, no trick
    // pays on a grade. What the run shows is the card itself — the STAGE
    // 15/20 · CREST chip and the card's own tour (CAP GRAB / STALL ×3 / MEGA
    // ×2) ride the HUD; the mark window (markFrom 60) seats the 12 frames ON
    // the measured feature span (the east run's own law — measured, not
    // claimed).
    { id: 'crest', feature: 'THE CREST — the ladder\'s eighth park, the hillside climb', seed: 7, stream: 'crest', ticks: 760, markFrom: 60, stage: 14 },
    // #8921 — THE COPING STREAM: the lip verb paid on the wire. v13 is
    // makeBot(13) at seed 7, frozen (scripts/lib/grindbaseline-streams.mjs):
    // the DARE hunt's own approach and deck-gate press (@11, a + right one
    // tick — the sweep), UP injected through the mount air (@13-34) so the
    // bite fork reads angle + UP and pays SMITH @34 (trick:Smith:135, vt
    // 5.251, travel -1 — the latch geometry byte-identical to the bare
    // sweep's Boardslide @34, the wire the only difference), the drift-
    // steered washout @67 (the flat crest, not the plaza), the 132-tick
    // tumble, the resume @199, and WP_DARE's plaza circuit out the tail. The
    // mark window seats the latch on frame 0 (34) and the ride on frame 1
    // (64 — still on the steel; the washout is 67). CROOKED — the slice's
    // second verb — is the honest gap: every cross-lip chain measures >= 400
    // ticks against the 330-tick window and the same-lip re-press's six
    // mechanisms each carry a measured or code-derived blocker (the PR's
    // table; #8351 owns GRIND CITY's second round).
    { id: 'coping', feature: 'the coping verbs — Smith on the lip (the stream\'s first verb)', seed: 7, stream: 'coping', ticks: 420, markFrom: 34 },
]

// A run may carry its own `spacing` (ticks between marks; the house law is
// 30 = 0.5 s). The campus run carries 20 (#11273): its A/B pair must seat the
// twelve marks on IDENTICAL ticks on both sides, and the judge lens's measured
// coverage gaps differ per commit (see the run's own comment) — a 30-step
// lattice cannot jump the gap, so the window is re-cut to a shorter, denser
// span that stays wholly before it.
// #11229 — a run may carry its own beat list (`marks`, twelve ticks): the
// viaduct's line has a band the side lens cannot see (the cap climb, where the
// lens sits inside the cap's own mass — the 6a5a4da sheet's tile 4 is a wall)
// and a monotone band (the east run) that no uniform lattice can thin without
// cutting a beat the line owns. The lattice below stays the default; the array
// keeps the shape (twelve marks) and the re-seat mechanism untouched.
const runMarks = (run) => run.marks ?? Array.from({ length: 12 }, (_, i) => run.markFrom + i * (run.spacing || 30))
const patStr = (run) => STREAMS[run.stream].slice(0, run.ticks)

// In-page: drive the fixed pad stream, burn nothing, sample 12 frames + the
// route trace + the feature counters. Pure function of (seed, pads, commit).
// #10565 — the lens subject probe. The ?judgecam lens is a pure function of
// the skater's state with NO solid-body solve (index.jsx JUDGE_CAM), so on a
// fast route it can end up behind/inside plaza furniture and the sheet's
// tiles carry empty ground: on the frozen v5 stream (seed 7) ticks ~500-560
// show no skater at all, and the critic scored "skater animation" on tiles
// with no subject (#9575's contest measured two of twelve). So the drive
// first scans which ticks carry the skater IN THE LENS BOX (pass 1: a 10-tick
// stride, the frame's pixels probed for the skater's own colors — shirt red
// or deck teal; the yellow plaza stripe quantizes into the helmet-orange
// bucket and is NOT a subject signal, measured on a blank frame at t520),
// then re-seats each mark onto the nearest covered tick (forward first,
// greedy in mark order, a tick claimed once) and samples there. The re-seat
// is a pure function of (seed, pads, commit): the scan is the same pixels on
// the same commit, so A and B record the same targets. A mark with no
// covered tick inside the window keeps its tick and reports subject false —
// an honest blank, never a silent one.
// #11346 — the census runs at FULL resolution, and its threshold is
// calibrated per run instead of guessed per lens. Measured on the yards run:
// the old probe box-averaged the frame to 120x83 first and the blend ate the
// skater (per-frame counts 8 0 0... where the same window at full res reads
// 2199 224 80 27...), and the shirt under the run's structures renders at
// r 132-154 — below the old r>140 gate through the shaded middle, frame-08
// topping out at 139. So the shirt band is the measured shaded range
// (r>=120, g<80, b<80); the freight-brown confusable sits at r 100-119 and
// is counted separately, never admitted (widening to it reads 4252-14096 on
// blank frames — the false positive the row exists to prevent). The scan
// returns raw per-tick counts; Node seats the threshold in the distribution's
// gap (calibrate below) and the blank floor is the dark population's own
// measured max — the run's occluded/bailed ticks ARE the known blank frames
// the window is proven on, per park, before the same window re-pins the game
// camera.
// #10565 — the coverage scan, on its OWN page: a second g.reset() in one
// page crashes the game (reset does not clear the stepped run's presentation
// actors — ackPose reads null on the reset's synchronous draw, measured), so
// the scan gets a fresh mount and the drive another. Pure function of
// (seed, pads, commit): the same pixels on the same commit.
const SCAN = ({ seed, ticks, pat, chars }) => {
    const g = window.__game
    const padAt = (i) => {
        const b = chars.indexOf(pat[i])
        const m = b < 0 ? 0 : b
        return { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }
    }
    // The subject census: full-res pixel count in the lens-center box (both
    // lenses seat the skater near center). shirt band = the measured shaded
    // red; deck = teal; freight = the r 100-119 confusable band, counted but
    // never part of the subject signal. Duplicated verbatim in DRIVE below:
    // page.evaluate serializes ONE function, so a module-scope helper never
    // crosses into the page.
    const censusOf = (dataUrl) => new Promise((res, rej) => {
        const im = new Image()
        im.onload = () => {
            const W = im.naturalWidth, H = im.naturalHeight
            const cv = document.createElement('canvas'); cv.width = W; cv.height = H
            const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0)
            const d = ctx.getImageData(0, 0, W, H).data
            let shirt = 0, deck = 0, freight = 0
            for (let y = (H * 0.25) | 0; y < (H * 0.95) | 0; y++)
                for (let x = (W * 0.30) | 0; x < (W * 0.70) | 0; x++) {
                    const i = (y * W + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2]
                    if (gr > 110 && b > 110 && r < 90) deck++
                    else if (gr < 80 && b < 80 && r >= 120) shirt++
                    else if (gr < 80 && b < 80 && r >= 90) freight++
                }
            res({ shirt, deck, freight })
        }
        im.onerror = rej
        im.src = dataUrl
    })
    return (async () => {
        g.reset(seed)
        const samples = []
        for (let i = 0; i < ticks; i++) {
            g.step(padAt(i), 1)
            if ((i + 1) % 10 === 0) {
                // the SAME hold recipe the drive's grab uses (50 ms + rAF):
                // the game camera's presentation eases in real time, so a
                // probe with no hold and a grab with one can straddle the
                // threshold on the same tick (measured at t340/game) — the
                // scan must see what the drive will ship.
                await new Promise((r) => setTimeout(r, 50))
                await new Promise((r) => requestAnimationFrame(r))
                const c = await censusOf(g.frame())
                samples.push({ i: i + 1, shirt: c.shirt, deck: c.deck, freight: c.freight })
            }
        }
        g.release()
        return samples
    })()
}

// #11346 — the per-run calibration, Node-side. The census window is physical
// (shirt band + deck teal, full res); the THRESHOLD is measured per run and
// per camera. The scan's per-tick counts are bimodal on any run whose lens
// goes dark (occlusion, or a bailed tail like the yards run's) — BUT the dark
// population is not all zeros: structure edges and board slivers in the shirt
// band measured up to 3052 px on the yards run's dead tail (the shirt sliver
// and the tumbling board ARE skater-adjacent), while the lit population
// starts at 17546 on the judge lens and 515 on the game one. So the gap is
// the largest ABSOLUTE jump that is also ratio-significant (hi-lo >= 4096 and
// hi/lo >= 4, or lo = 0): a smooth lit distribution's noise jumps (hundreds)
// never seat, and a real fragment→lit boundary (measured: 3052→17546) does.
// The threshold seats at the geometric mean of its edges; blank floor = the
// dark population's own measured max (fragments included — honest: the dark
// population's worst case), covered floor = the lit population's own min, both
// recorded into the baseline so the row is auditable, not hoped. A run with
// no gap (a healthy ride, or the game camera which provably never tiles empty
// ground) takes the floor of 4: its row then catches a frozen or dead canvas
// (all-zero reads), not occlusion — there is none to catch.
const CAL_FLOOR = 4
const calibrate = (samples) => {
    const v = samples.map((s) => s.shirt + s.deck)
    const sorted = v.slice().sort((a, b) => a - b)
    let gap = null
    for (let i = 0; i + 1 < sorted.length; i++) {
        const lo = sorted[i], hi = sorted[i + 1]
        if (hi - lo >= 4096 && (lo === 0 || hi / lo >= 4) && (!gap || hi - lo > gap.hi - gap.lo)) gap = { lo, hi }
    }
    const thr = gap ? Math.max(CAL_FLOOR, Math.round(Math.sqrt(gap.lo * gap.hi))) : CAL_FLOOR
    const dark = v.filter((x) => x < thr)
    const lit = v.filter((x) => x >= thr)
    return {
        win: 'full-res box; shirt r>=120 g<80 b<80 | teal g>110 b>110 r<90',
        thr,
        blankFloor: dark.length ? Math.max(...dark) : 0,
        coveredFloor: lit.length ? Math.min(...lit) : 0,
        darkTicks: dark.length,
        gap: gap ? [gap.lo, gap.hi] : null,
    }
}

const DRIVE = ({ seed, ticks, marks, pat, chars, covered, thr }) => {
    const g = window.__game
    const padAt = (i) => {
        const b = chars.indexOf(pat[i])
        const m = b < 0 ? 0 : b
        return { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }
    }
    // the subject census (duplicated from SCAN — see the note there)
    const censusOf = (dataUrl) => new Promise((res, rej) => {
        const im = new Image()
        im.onload = () => {
            const W = im.naturalWidth, H = im.naturalHeight
            const cv = document.createElement('canvas'); cv.width = W; cv.height = H
            const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0)
            const d = ctx.getImageData(0, 0, W, H).data
            let shirt = 0, deck = 0, freight = 0
            for (let y = (H * 0.25) | 0; y < (H * 0.95) | 0; y++)
                for (let x = (W * 0.30) | 0; x < (W * 0.70) | 0; x++) {
                    const i = (y * W + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2]
                    if (gr > 110 && b > 110 && r < 90) deck++
                    else if (gr < 80 && b < 80 && r >= 120) shirt++
                    else if (gr < 80 && b < 80 && r >= 90) freight++
                }
            res({ shirt, deck, freight })
        }
        im.onerror = rej
        im.src = dataUrl
    })
    const frames = [], ticksAt = [], hashes = [], trace = [], heldStable = [], subject = [], subjV = []
    const seen = { grind: 0, air: 0, flip: 0, airTicks: 0, maxSpeed: 0, dist: 0, slope: 0, stage: 0, manualTicks: 0, deepManual: 0, railLine: 0 }
    let px = null, pz = null, t = 0, oi = 0
    const sample = () => {
        const s = g.state()
        if (s.grinding) seen.grind++
        if (s.air) seen.airTicks++
        if (s.airFlip) seen.flip++
        if (Math.abs(s.slope) > 0.05) seen.slope++
        if (typeof s.stage === 'number') seen.stage = s.stage   // #7814: the run's rung, measured — the east leg asserts it rode EAST
        if (s.manualHold) seen.manualTicks++   // #8097: the held climb — the ladder run's own counter
        if (s.manualName) { const mm = /MANUAL (\d+)/.exec(s.manualName); if (mm) seen.deepManual = Math.max(seen.deepManual, +mm[1]) }   // the deepest rung the chip showed (numeric — lexicographic would call 1080 < 720)
        if (s.lineN > seen.railLine) seen.railLine = s.lineN   // #8220: the deepest rail line the run linked — the Linker run's own counter (additive; every run reports it)
        if (s.speed > seen.maxSpeed) seen.maxSpeed = s.speed
        if (px !== null) seen.dist += Math.hypot(s.x - px, s.z - pz)
        px = s.x; pz = s.z
        return s
    }
    // the re-seat targets: nearest covered tick within ±150, forward first,
    // greedy in mark order, a tick claimed once. #11346: the radius was ±45;
    // the yards run bails at ~tick 555 (speed 5.5 at 550, 0.0 from 560 —
    // measured trace) and its marks 580-670 sat on corpse ticks with no
    // covered tick inside ±45, so four judge tiles entered the evidence
    // blank. Nearest-first means a healthy run is byte-identical (a covered
    // tick inside ±45 is always found before any farther one); the wider
    // span only reaches when the mark's own stretch is dead, and a corpse
    // tick can never show a subject.
    const cov = new Set(covered)
    const used = new Set()
    const targets = marks.map((m) => {
        for (let d = 0; d <= 150; d++) {
            for (const o of (d === 0 ? [0] : [d, -d])) {
                const t = m + o
                if (t < 1 || t >= ticks || used.has(t) || !cov.has(t)) continue
                used.add(t)
                return t
            }
        }
        used.add(m)
        return m
    })
    // #11346 escape pass: a mark that STAYED on an uncovered tick sits on dead
    // ground. The greedy +-150 pass claims covered ticks in mark order, and on
    // the yards run the covered ticks end at 530 while the marks run to 670 —
    // marks 640/670 found the window exhausted and stayed on the bailed tail
    // (measured: subject 10/12 with thr 7318). Seat such a mark on the nearest
    // unclaimed covered tick at ANY distance: the tile's own label tells the
    // truth, and a corpse tick can never show a subject. A mark on a covered
    // tick is never touched.
    for (let i = 0; i < marks.length; i++) {
        if (targets[i] !== marks[i] || cov.has(marks[i])) continue
        let best = null, bd = Infinity
        for (const t of cov) {
            if (used.has(t)) continue
            const d = Math.abs(t - marks[i])
            if (d < bd) { bd = d; best = t }
        }
        if (best !== null) { used.add(best); targets[i] = best }
    }
    const order = targets.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t)
    return (async () => {
        g.reset(seed)
        while (t < ticks) {
            g.step(padAt(t), 1); t++
            if (t % 10 === 0) { const s = sample(); trace.push([t, s.x, s.z, s.speed]) }
            while (oi < order.length && order[oi].t === t) {
                const s = sample()
                await new Promise((r) => setTimeout(r, 50))
                await new Promise((r) => requestAnimationFrame(r))
                const f1 = g.frame()
                const c = await censusOf(f1)
                subjV.push(c.shirt + c.deck)
                subject.push(c.shirt + c.deck >= thr)
                frames.push(f1)
                ticksAt.push(t)
                hashes.push(s.hash)
                // criterion B (#7780, Jon via #7853): in-session frame
                // determinism — over a real-time hold with no sim step the
                // frozen-frame door must repaint nothing, so the regrab is
                // byte-identical. Recorded per mark for the check to assert.
                await new Promise((r) => setTimeout(r, 120))
                await new Promise((r) => requestAnimationFrame(r))
                heldStable.push(g.frame() === f1)
                oi++
            }
        }
        g.release()
        return {
            metaId: g.meta && g.meta.id, frames, ticksAt, hashes, heldStable, trace, seen, subject, subjV,
            reseats: marks.map((m, i) => ({ mark: m, to: targets[i], moved: targets[i] !== m })),
            pads: pat,
        }
    })()
}

// In-page: burn m:ss.cc + the input track into each frame, tile 12 frames into one 4x3 sheet.
// Jon (#7803, 07:59Z): "Put the inputs beside the frames in our own recordings (as
// text, not a tiny picture), so the critic can read 'two pushes, full speed' without
// guessing." Line 1: time · speed (the nearest 10-tick trace sample) · the buttons
// held at the frame's tick. Line 2: the last 28 ticks (~0.5 s) of held buttons, one
// glyph per tick, 'now' at the bright right end. Deterministic: a pure function of
// (pads, ticksAt, trace) — the same commit's sheet stays byte-identical across
// sessions (grindbaselinecheck's sheet law reads it).
//
// #12423: the GAME camera's sheet is NOT a contact sheet — it is a native-resolution
// horizon-band window. The band change (#12417/#12418) is a hue/saturation shift across
// the horizon ring, concentrated in the building clusters; at contact-sheet scale the
// whole 1240px frame is squeezed into a 331px tile, so the band is a ~35px strip and the
// shift is invisible on the critic's pair leg (measured on verdicts/cc5d7f7: 0.539%
// overall diff, max per-row hueBucket delta 1 — the change could not be read). Cropping
// the band's native pixels at exactly 480x331 — the composed tile size — makes buildSheet
// render it 1:1 (exact capture pixels), so the hue families and window dots are readable.
// Two anchors, both FIXED and pure functions of the frame (fair on both pair sides; no
// framing URL param exists):
//   • y — the band is a geometric constant (fixed ring radii, fixed game camera). The
//     measured PRE→POST change sits at native y[320,474]; the window rows [165,496)
//     contain it entirely (330/1240 * fh centres the strip).
//   • x — the change is NOT x-centred: the subject occludes the middle (native x[600,999]
//     is zero-diff). It lives in the building clusters, whose strongest 480px span is
//     native x[1320,1800). Anchoring sx there frames the changed region; an x-centred
//     window would capture only 5.9% of the change.
// The JUDGE camera keeps the 4x3 grid: its qualities (animation/board/tricks/effects)
// ride the full frames and the band is background there.
//
// #12461: the anchors above are the OUTDOOR horizon band. The TERMINAL run rides the
// transit hall, and there the horizon anchor frames empty hall sky: measured on the
// 3dc67fe recording the window x[1320,1800) y[165,496) captures 0 px of the subject's
// deck (native x[815,975) y[670,910) at the mid frame — cap to wheels), so the deck
// legibility discipline (#12370/#12376, "the deck reads out of its own shadow at chase
// scale") cannot be judged on the recorded run. The terminal run therefore anchors its
// game-cam window on the deck band instead: the subject+deck centre (895,790), window
// x[655,1135) y[625,956) — cap, deck, wheels and the deck's own shadow inside with
// ~47 px of margin top and bottom. Both anchors stay FIXED literals, pure functions of
// the frame (fair on both pair sides; the sim hash is identical across sessions, so the
// mid-frame geometry is too).
// NB: SHEET is stringified into the page by page.evaluate — it must stay self-contained
// (no module-scope free variables), so the anchors are inline literals, not consts.
const SHEET = ({ frames, ticksAt, pads, trace, chars, cam, run }) => {
    const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
    return (async () => {
        if (cam === 'game') {
            // mid frame — the band is static background, any frame reads the same
            const im = await load(frames[Math.floor(frames.length / 2)])
            const fw = im.naturalWidth, fh = im.naturalHeight
            const cropW = 480, cropH = 331   // == the composed tile: renders 1:1, no resample
            // #12461: terminal anchors on the deck band, every other run on the horizon band
            const sx = Math.min(fw - cropW, Math.round((run === 'terminal' ? 655 : 1320) / 1800 * fw))  // terminal: subject+deck centre x 895; else strongest 480px building-cluster span (native x[1320,1800)); subject occludes the centre
            const sy = Math.max(0, Math.min(fh - cropH, Math.round(((run === 'terminal' ? 790 : 330) / 1240) * fh - cropH / 2)))  // terminal: deck-band centre y 790, window rows [625,956); else band strip centre, measured change y[320,474] inside rows [165,496)
            const cv = document.createElement('canvas'); cv.width = cropW; cv.height = cropH
            cv.getContext('2d').drawImage(im, sx, sy, cropW, cropH, 0, 0, cropW, cropH)
            return cv.toDataURL('image/png')
        }
        const imgs = await Promise.all(frames.map(load))
        const fw = imgs[0].naturalWidth, fh = imgs[0].naturalHeight
        const tileW = 480, tileH = Math.round(fh * (tileW / fw)), labelH = 46, gap = 4, cols = 4, rows = 3
        const W = cols * (tileW + gap) + gap, H = rows * (tileH + labelH + gap) + gap
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const ctx = cv.getContext('2d')
        ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, W, H)
        ctx.textBaseline = 'middle'
        const fmt = (tick) => {
            const cs = Math.round((tick / 60) * 100)
            const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), cc = cs % 100
            return `${m}:${String(s).padStart(2, '0')}.${String(cc).padStart(2, '0')}`
        }
        // one glyph per tick: the held buttons at that tick ('·' = nothing held) —
        // the pad stream's bit order (1 ←, 2 →, 4 ↑, 8 ↓, 16 A, 32 B)
        const GLYPHS = ['←', '→', '↑', '↓', 'A', 'B']
        const glyphAt = (t) => {
            const b = chars.indexOf(pads[t])
            const m = b < 0 ? 0 : b
            let g = ''
            for (let i = 0; i < 6; i++) if (m & (1 << i)) g += GLYPHS[i]
            return g || '·'
        }
        const speedAt = (t) => {                    // the nearest 10-tick sample of the route trace
            let best = null, bd = Infinity
            for (const s of trace) { const d = Math.abs(s[0] - t); if (d < bd) { bd = d; best = s } }
            return best ? best[3] : null
        }
        for (let i = 0; i < imgs.length; i++) {
            const x = gap + (i % cols) * (tileW + gap), y = gap + Math.floor(i / cols) * (tileH + labelH + gap)
            ctx.drawImage(imgs[i], x, y, tileW, tileH)
            const t = ticksAt[i]
            const sp = speedAt(t)
            ctx.fillStyle = '#9aa4b2'; ctx.font = '600 15px monospace'
            ctx.fillText(`${fmt(t)}  ${sp === null ? '--' : sp.toFixed(1)} m/s  ${glyphAt(t)}`, x + 4, y + tileH + 12)
            ctx.font = '12px monospace'
            const cell = 16, N = 28               // ~0.5 s of input, 'now' at the right end
            for (let k = 0; k < N; k++) {
                const tk = t - (N - 1) + k
                ctx.fillStyle = k === N - 1 ? '#e8ecf4' : '#6b7686'
                ctx.fillText(tk >= 0 ? glyphAt(tk) : ' ', x + 4 + k * cell, y + tileH + 33)
            }
        }
        return cv.toDataURL('image/png')
    })()
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d }
const has = (n) => process.argv.includes(n)

// --flags A B: compare two recorded dirs, per run: same-route iff every mark's
// sim hash matches AND the position trace stays within tolerance.
if (has('--flags')) {
    const [a, b] = process.argv.slice(-2)
    const readDir = (d) => JSON.parse(readFileSync(join(d, 'baseline.json'), 'utf8'))
    const A = readDir(resolve(a)), B = readDir(resolve(b))
    const flags = {}
    for (const rb of B.runs) {
        const ra = A.runs.find((r) => r.id === rb.id && r.cam === rb.cam)
        if (!ra) { flags[`${rb.id}-${rb.cam}`] = 'missing-before'; continue }
        const sameHash = ra.hashes.every((h, i) => h === rb.hashes[i])
        let maxD = 0
        for (let i = 0; i < Math.min(ra.trace.length, rb.trace.length); i++) {
            maxD = Math.max(maxD, Math.hypot(ra.trace[i][1] - rb.trace[i][1], ra.trace[i][2] - rb.trace[i][2]))
        }
        flags[`${rb.id}-${rb.cam}`] = sameHash && maxD <= 0.5 ? 'same-route' : 'route-changed'
    }
    const out = join(resolve(b), 'flags.json')
    writeFileSync(out, JSON.stringify({ before: A.sha, after: B.sha, flags }, null, 1))
    console.log(JSON.stringify({ flags, wrote: out }))
    process.exit(0)
}

const raw = process.argv.slice(2)
// NB: the skip-back looks at the SAME array's previous element — comparing
// against process.argv[i-1] shifted every index by 2 and ate the first flag
// value as the target (caught re-deriving the streams, 2026-12-16).
const [target, outRootArg] = raw.filter((a, i) => !a.startsWith('--') && !(raw[i - 1] === '--runs' || raw[i - 1] === '--port'))
const outRoot = resolve(outRootArg || join(homedir(), 'Dev/forge-squads/grind-city/baseline'))
const only = (arg('--runs', '') || '').split(',').filter(Boolean)
const runs = RUNS.filter((r) => !only.length || only.includes(r.id))
if (!target) { console.error('usage: node scripts/grindbaseline.mjs <commit-or-worktree> [outdir] [--runs flat,rail] [--port P] [--keep]'); process.exit(2) }

// Resolve the target: a worktree path as-is, a commit ref into a temp worktree.
let dir = resolve(target), tmp = null
if (!existsSync(join(dir, 'package.json'))) {
    tmp = join('/tmp/forge', `grindbaseline-${Date.now()}`)
    execFileSync('git', ['-C', REPO, 'worktree', 'add', '--detach', tmp, target], { stdio: 'pipe' })
    dir = tmp
    try { execFileSync('ln', ['-s', join(REPO, 'node_modules'), join(tmp, 'node_modules')], { stdio: 'pipe' }) } catch { /* node install instead */ }
}
const sha = execFileSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const outDir = join(outRoot, sha)
mkdirSync(outDir, { recursive: true })

// A dev server for the target: reuse --port when it answers, else spawn one on
// a free port in 5190..5199 and kill ONLY that pid at the end.
let port = +arg('--port', 0), server = null
const up = async (p) => { try { const r = await fetch(`http://localhost:${p}/retrogames/`, { signal: AbortSignal.timeout(1500) }); return r.ok } catch { return false } }
if (port && !(await up(port))) port = 0
if (!port) {
    for (let p = 5190; p <= 5199; p++) { if (!(await up(p))) { port = p; break } }
    if (!port) { console.error('no free port in 5190..5199'); process.exit(3) }
    server = spawn('npm', ['run', 'dev', '--', '--port', String(port), '--strictPort'], { cwd: dir, env: { ...process.env, DEV_PORT: String(port) }, stdio: 'ignore', detached: true })
    for (let i = 0; i < 120 && !(await up(port)); i++) await new Promise((r) => setTimeout(r, 500))
    if (!(await up(port))) { console.error('dev server never came up'); process.exit(4) }
}
const base = `http://localhost:${port}`
console.error(`grindbaseline: ${sha} → ${outDir} (${runs.length} runs x 2 cameras, port ${port})`)

const t0 = Date.now()
const record = []
try {
    for (const run of runs) {
        for (const cam of ['judge', 'game']) {
            // A fresh browser per recording: the single-process headless shell
            // on these nodes dies between page loads in one browser (#7780),
            // and can die MID-recording too (observed 2026-12-15: rail/game,
            // "Target page... closed" inside DRIVE, after three clean
            // recordings). A recording is a pure function of (seed, pads,
            // commit), so ONE retry with a fresh browser cannot corrupt it —
            // only a second death fails the run.
            let lastErr = null
            for (let attempt = 1; attempt <= 2; attempt++) {
                let browser = null
                try {
                    browser = await launch()
                    const url = `${base}/retrogames/grind-city?seed=${run.seed}${cam === 'judge' ? '&judgecam=1' : ''}${run.stage != null ? `&stage=${run.stage}` : ''}${run.rider != null ? `&rider=${run.rider}` : ''}`
                    // #10565: the coverage scan on its OWN page and browser — a
                    // second g.reset() in one page crashes the game's reset
                    // (measured: ackPose reads null on the reset's draw after a
                    // stepped run), so the scan and the drive each get a fresh
                    // mount. The scan is a pure function of (seed, pads,
                    // commit), so the drive's re-seats are reproducible.
                    const scanBrowser = await launch()
                    let covered = []
                    let cal = null
                    try {
                        const scanPage = await openGame(scanBrowser, { url, viewport: { width: 900, height: 620 }, hook: '__game', hookWait: 60000 })
                        const samples = await scanPage.evaluate(SCAN, { seed: run.seed, ticks: run.ticks, pat: patStr(run), chars: CHARS })
                        try { await scanPage.close() } catch { /* shell already gone */ }
                        // #11346: seat the threshold in the scan's own gap — the
                        // blank floor is measured on the run's dark ticks before
                        // the window re-pins this camera's marks. Each camera
                        // calibrates itself: the lenses frame the skater at
                        // different scales (measured lit floors 515 game /
                        // 17546 judge on the yards run).
                        cal = calibrate(samples)
                        covered = samples.filter((s) => s.shirt + s.deck >= cal.thr).map((s) => s.i)
                    } finally {
                        try { await scanBrowser.close() } catch { /* shell already gone */ }
                    }
                    const page = await openGame(browser, { url, viewport: { width: 900, height: 620 }, hook: '__game', hookWait: 60000 })
                    await page.waitForFunction(() => !!window.__game, { timeout: 45000 })
                    const out = await page.evaluate(DRIVE, { seed: run.seed, ticks: run.ticks, marks: runMarks(run), pat: patStr(run), chars: CHARS, covered, thr: cal.thr })
                    if (!out.metaId || out.metaId !== 'grind-city') throw new Error(`page did not mount grind-city (got ${out.metaId})`)
                    const d = join(outDir, `run-${run.id}-${cam}`)
                    mkdirSync(d, { recursive: true })
                    const sheet = await page.evaluate(SHEET, { frames: out.frames, ticksAt: out.ticksAt, pads: out.pads, trace: out.trace, chars: CHARS, cam, run: run.id })
                    writeFileSync(join(d, 'sheet.png'), Buffer.from(sheet.split(',')[1], 'base64'))
                    out.frames.forEach((f, i) => writeFileSync(join(d, `frame-${String(i).padStart(2, '0')}.png`), Buffer.from(f.split(',')[1], 'base64')))
                    writeFileSync(join(d, 'pads.txt'), out.pads)
                    writeFileSync(join(d, 'trace.json'), JSON.stringify({ run: run.id, cam, seed: run.seed, ticks: out.ticksAt, hashes: out.hashes, heldStable: out.heldStable, trace: out.trace, seen: out.seen, subject: out.subject, subjV: out.subjV, census: cal, reseats: out.reseats }, null, 1))
                    try { await page.close() } catch { /* page died with the browser — the recording is already on disk */ }
                    try { await browser.close() } catch { /* single-process shell already gone */ }
                    browser = null
                    record.push({ id: run.id, cam, feature: run.feature, seed: run.seed, hashes: out.hashes, trace: out.trace, seen: out.seen })
                    console.error(`  ${run.id}/${cam}: ${out.seen.grind} grind ticks, ${out.seen.flip} flip ticks, ${out.seen.airTicks} air ticks, ${out.seen.manualTicks} manual ticks (deepest MANUAL ${out.seen.deepManual}), max speed ${out.seen.maxSpeed}, ${out.reseats.filter((r) => r.moved).length}/12 marks re-seated onto a covered tick, subject ${out.subject.filter(Boolean).length}/12, census thr ${cal.thr} (blank floor ${cal.blankFloor}, covered floor ${cal.coveredFloor}, ${cal.darkTicks} dark ticks)`)
                    lastErr = null
                    break
                } catch (e) {
                    lastErr = e
                    if (attempt === 1) console.error(`  ${run.id}/${cam}: recording died (${String(e.message).split('\n')[0]}) — one retry with a fresh browser`)
                } finally {
                    if (browser) { try { await browser.close() } catch { /* died mid-recording */ } }
                }
            }
            if (lastErr) throw lastErr
        }
    }
} finally {
    if (server) { try { execFileSync('zsh', [join(REPO, 'scripts/devstop.sh'), String(port)], { stdio: 'pipe' }) } catch { try { server.kill() } catch { /* gone */ } } }
    if (tmp && !has('--keep')) { try { execFileSync('git', ['-C', REPO, 'worktree', 'remove', '--force', tmp], { stdio: 'pipe' }) } catch { rmSync(tmp, { recursive: true, force: true }) } }
}

const seconds = Math.round((Date.now() - t0) / 1000)
const bytes = readdirSync(outDir, { recursive: true }).reduce((n, f) => { try { return n + readFileSync(join(outDir, f)).length } catch { return n } }, 0)
writeFileSync(join(outDir, 'baseline.json'), JSON.stringify({ sha, seconds, bytes, port, runs: record }, null, 1))
console.log(JSON.stringify({ sha, outDir, seconds, bytes, sheets: record.length, runs: runs.map((r) => r.id) }))