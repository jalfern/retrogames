// MYST — node graph. Pure data: every first-person view is a node with a
// camera pose (pos, yaw) and hotspots. A hotspot is a clickable region that
// either travels (to:) or acts (do:). Dirs are screen-space hints for the
// arrow-key traversal (left/center/right of the view), yaw offsets are where
// the hotspot sits in the panorama (degrees, 0 = camera forward).

export const NODES = {
  dock: {
    pos: [0, 1.7, 28], yaw: 0, sky: 'dusk', amb: 'sea',
    caption: 'The dock at Myst — you have arrived',
    expect: ['dockPlank'],
    spots: [
      { id: 'dockBeach', label: 'climb the path', yaw: 0, w: 90, h: 40, to: 'cliffPath' },
      { id: 'dockSea', label: 'the open sea', yaw: 90, w: 120, h: 20, msg: 'The ship that brought you is gone. There is no way off this island — yet.' },
      // #7937 — the island's opening mechanism: the forechamber at the pier's
      // head asks the shore's count, and the markers it counts stand at the
      // pier's head itself (#7943 — the shore beside the pier is waterline;
      // yaws are the steles' measured screen-right angles).
      // #10292 — forePanel/marker0 were near-exact sign flips of #7943's
      // mirrored round; the re-measured bearings are +31.0 / -13.5 (the audit
      // sweep read -16.5 for marker0 — the steles' jitter band, inside the
      // bearing gate's tolerance). The yaws now ARE the bearings (#10214 law).
      { id: 'forePanel', label: 'the forechamber panel', yaw: 31, w: 36, h: 48, act: 'forePanel' },
      { id: 'marker0', label: 'a marker on the pier', yaw: -13, w: 26, h: 34, act: 'markerStele', marker: 0 },
      { id: 'marker1', label: 'a marker at the pier\u2019s head', yaw: -4, w: 26, h: 34, act: 'markerStele', marker: 1 },
    ],
  },
  cliffPath: {
    pos: [0, 4.2, 18], yaw: 180, sky: 'dusk', amb: 'wind',
    caption: 'A path cut into the cliffs above the sea',
    expect: ['cliffFace', 'sea'],
    spots: [
      { id: 'backDock', label: 'back to the dock', yaw: 0, w: 80, h: 40, to: 'dock' },
      { id: 'toBoat', label: 'the wrecked boat on the beach', yaw: 90, w: 70, h: 30, to: 'beach' },
      { id: 'toLanding', label: 'the wooden landing', yaw: 180, w: 90, h: 40, to: 'landing' },
      // #7937 — two more markers stand about the cut (#7943 — inside the
      // corridor, out of the side rocks). #10231 — the yaws were measured
      // from the BEACH camera, a different node's lens: the cone listed the
      // steles at poses that faced away from them. Re-measured from the
      // cliffPath camera (the #10214 law: a spot's yaw is its mesh's bearing).
      { id: 'marker2', label: 'a marker at the path\u2019s edge', yaw: -156, w: 26, h: 34, act: 'markerStele', marker: 2 },
      { id: 'marker3', label: 'a marker below the cliff cut', yaw: 149, w: 26, h: 34, act: 'markerStele', marker: 3 },
    ],
  },
  beach: {
    pos: [-14, 0.6, 18], yaw: 0, sky: 'dusk', amb: 'sea',
    caption: 'The beach below the cliffs — a rotted boat',
    expect: ['boat'],
    spots: [
      { id: 'backPath', label: 'back up the path', yaw: -45, w: 70, h: 40, to: 'cliffPath' },
      { id: 'boat', label: 'the boat', yaw: 0, w: 60, h: 30, msg: 'A fishing boat, salt-rotted. It will never sail again.' },
      // #11025 — the wreck's faces answer with their own prose where they
      // stand; the bare `boat` plane stays the catch-all for the hull body
      // between the faces. Each yaw IS its first mesh's bearing from the beach
      // camera (#10214 law, measured on the seated wreck): stem −23.3, stern
      // +21.6, frames −15.3, thole pins −20.4.
      { id: 'boatStem', label: 'the boat\u2019s broken stem', yaw: -23, w: 20, h: 40, msg: 'The stem is snapped off short — a clean old break, weathered pale. The bow has no name now.' },
      { id: 'boatStern', label: 'the transom and sternpost', yaw: 22, w: 24, h: 30, msg: 'The transom stands square and the sternpost raked aft — the end that last kissed the sand. The sea never took it back.' },
      { id: 'boatRibs', label: 'the bare frames', yaw: -15, w: 50, h: 26, msg: 'Five frames stand through the rot above the broken rail — the boat\u2019s own ribs, counting years without their planking.' },
      { id: 'boatTholes', label: 'the oar thole pins', yaw: -20, w: 44, h: 20, msg: 'Thole pins for the oars, the rot gripping them fast. No oar has hung from one in a generation.' },
      // #7937 — and three on the beach itself (#7943 — clear of the hull's
      // shadow from the default aim; yaws measured from the beach camera).
      // #10292 — marker4/marker6 were the mirrored round's other sign flips;
      // re-measured bearings +35.5 / -35.5 (the audit's sweep read -32.0 for
      // marker6 — the same jitter band). The yaws now ARE the bearings.
      { id: 'marker4', label: 'a marker by the boat', yaw: 36, w: 26, h: 34, act: 'markerStele', marker: 4 },
      { id: 'marker5', label: 'a marker at the waterline', yaw: -41, w: 26, h: 34, act: 'markerStele', marker: 5 },
      { id: 'marker6', label: 'a marker at the crag\u2019s foot', yaw: -35, w: 26, h: 34, act: 'markerStele', marker: 6 },
    ],
  },
  landing: {
    pos: [0, 8.3, 13.5], yaw: 180, sky: 'dusk', amb: 'wind',
    caption: 'The great stone stairway rises into the trees',
    expect: ['landingStair', 'landingTree'],
    spots: [
      { id: 'backCliff', label: 'down to the path', yaw: 0, w: 80, h: 40, to: 'cliffPath' },
      { id: 'palmIllusion', label: 'a palm tree that does not belong here', yaw: -90, w: 40, h: 60, msg: 'The palm flickers — an illusion. Its trunk hides something cold and iron.', reveal: 'towerLever' },
      { id: 'toStairs', label: 'the stairway', yaw: 180, w: 80, h: 60, to: 'stairTop' },
    ],
  },
  stairTop: {
    // #8920 — standing eye on the bed: #838 raised the plateau to 10.3 but
    // the camera kept the old disc height, so the pose crawled 0.2 over the
    // stone and the dead-flat bed filled the lower frame. The dock law is
    // eye ~1.7 above the bed; the plateau wears the same.
    pos: [0, 12.0, -10], yaw: 0, sky: 'dusk', amb: 'birds',
    caption: 'At the top of the stairway, Myst\'s library stands open',
    expect: ['library'],
    spots: [
      { id: 'backLanding', label: 'down the stairway', yaw: 180, w: 80, h: 40, to: 'landing' },
      // #10231 — the doors' yaws ARE the dressed meshes' bearings from the
      // stair-top camera (tower door 28, cabin door -32). The #303 cardinals
      // (±90) never matched the art they name, so the cone listed each door
      // at a pose that faced empty ground and excluded it at the pose that
      // framed it — unclickable everywhere (towerDoor is the tower's one door).
      { id: 'towerDoor', label: 'the clock tower door', yaw: 28, w: 40, h: 50, to: 'towerBase', need: 'towerLever', needMsg: 'The tower door is shut tight.' },
      { id: 'cabinDoor', label: 'a wooden cabin in the trees', yaw: -32, w: 40, h: 44, to: 'cabin' },
      { id: 'libraryDoor', label: 'the library', yaw: 0, w: 70, h: 50, to: 'library' },
    ],
  },
  library: {
    pos: [0, 1.7, 0], yaw: 0, sky: 'interior', amb: 'fire',
    caption: 'The library of Myst — shelves of Ages in every direction',
    expect: ['libraryShelf'],
    spots: [
      { id: 'outLibrary', label: 'out to the stairway', yaw: 180, w: 80, h: 40, to: 'stairTop' },
      { id: 'redBook', label: 'a red book on a stand', yaw: -35, w: 26, h: 30, act: 'redBook' },
      { id: 'blueBook', label: 'a blue book on a stand', yaw: 35, w: 26, h: 30, act: 'blueBook' },
      { id: 'fireplace', label: 'the fireplace', yaw: 90, w: 34, h: 30, act: 'fireplace' },
      { id: 'ladderDown', label: 'a ladder down into the dark', yaw: -90, w: 30, h: 40, to: 'cave' },
      { id: 'pedestal', label: 'an empty pedestal slot', yaw: 0, w: 24, h: 26, act: 'pedestal' },
      { id: 'shelfNote', label: 'a bookshelf of handwritten notes', yaw: 150, w: 30, h: 26, act: 'shelfNote' },
    ],
  },
  cave: {
    // #8478 — the pose frames the room: the panel reads as a device in the
    // middle distance (not a 40% slab at the lens) and the dome's four true
    // stars ride inside the view cone (#8478 seats them at z -6.6).
    // Scout round 25 (#10562) — the pose was authored outside the room: the
    // shell is a radius-9 BackSide sphere and the old pose stood at z -14.5,
    // so t0 read the cavern as a cutaway diorama (rock disc and skirt hanging
    // in the void) and t1-t3 faced empty sky — three turns of nothing on the
    // hub node every playthrough crosses. The pose now stands ON the rock
    // floor inside the shell, looking at the content cluster; the node yaw
    // flips to 180 so t0 faces -z, and every spot yaw below is the world
    // bearing from the new pose (0 = +z, 90 = +x, the cone's own frame).
    pos: [0, 1.7, 3.4], yaw: 180, sky: 'interior', amb: 'drip',
    caption: 'A cavern beneath the library — star charts glow overhead',
    expect: ['starPanel'],
    spots: [
      // the ladder is dressed on the +z wall (scene.js) so the spot rides
      // real geometry: the bare-spot backfill places its plane 12 units out,
      // outside a radius-9 room, where no ray from inside ever needed it.
      { id: 'ladderUp', label: 'up the ladder', yaw: 0, w: 80, h: 40, to: 'library' },
      { id: 'starPanel', label: 'a stone panel of star symbols', yaw: 180, w: 40, h: 30, act: 'starPanel' },
      { id: 'channelwoodDoor', label: 'a wooden door in the rock', yaw: 155, w: 34, h: 40, to: 'channelwood', need: 'starPanel', needMsg: 'The wood door will not budge. Something locks it from within the stone.' },
      // #10292 — deliberate re-aim of the audit's "large mesh, fine by design"
      // partial: the seam's measured centre bears -30.7, so the spot points at
      // the centre rather than wearing an exemption. The wide seam still spans
      // the old -60 for the mouse; the cone listing moves from t3 (where the
      // seam sat off-frame) to t0, where it is actually framed. Round 25
      // re-measured the centre from the seated pose: bearing -154.
      { id: 'rocketDoor', label: 'a seam of metal in the cliff wall', yaw: -154, w: 34, h: 40, reveal: 'rocketSeen', revealMsg: 'Not an illusion — cold riveted metal under the falling water, and beside the seam a reader-plate set into the rock, its sketch worn smooth. The door reads what you bring it.', need: 'obsNote', needMsg: 'Water pours across a seam of metal. Beside it, set into the rock, a reader-plate with a faded sketch: a dome on a ridge, and beneath it one word — AMATEM. The door reads what the observatory knows.', act: 'rocketDoor' },
    ],
  },
  towerBase: {
    // #11573 scout round 34 — the arrival pose held the caption's subject out
    // of frame: the great gear's centre sits 36° above the eye line, past the
    // half-fov, so turn 0 wore a blank wall with the mechanism's rim cropped
    // at the top. A +0.22 rad pitch brings the gear (and the climb ladder's
    // head) into the arrival frame without moving a single mesh.
    pos: [0.9, 1.7, 1.4], yaw: 180, sky: 'interior', amb: 'gears', pitch: 0.22,
    caption: 'Inside the clock tower — a great brass mechanism',
    expect: ['towerGear'],
    spots: [
      // #11440 round-33 scout — the arrival frame was the one silent frame of
      // all 28 nodes: the caption names "a great brass mechanism" and the mouse
      // had nothing to meet. The mechanism's faces wear pick discs (scene.js);
      // the yaw is the great gear's measured bearing from the camera
      // (atan2(0-0.9, -2.2-1.4) = -166.0), per the bearing law (#10214).
      { id: 'towerMech', label: 'the great brass mechanism', yaw: -166, w: 46, h: 46, msg: 'The tower\u2019s brass heart: two great gears meshed above the floor, turning without ceasing, their axles lost in the stone. Whatever keeps the clock\u2019s time begins behind that bronze \u2014 and the drum\u2019s wooden ladder climbs toward the belfry.' },
      { id: 'outTower', label: 'back out', yaw: 0, w: 80, h: 40, to: 'stairTop' },
      { id: 'towerClimb', label: 'climb the ladder to the top', yaw: -90, w: 40, h: 50, to: 'towerTop' },
    ],
  },
  towerTop: {
    pos: [0.3, 1.8, 1.3], yaw: 180, sky: 'day', amb: 'gears',
    caption: 'The belfry: a book with cogs for a clasp, and a great lever',
    expect: ['towerLever'],
    spots: [
      { id: 'downTower', label: 'climb down', yaw: 0, w: 80, h: 40, to: 'towerBase' },
      { id: 'mechanicalBook', label: 'the book of cogs', yaw: 180, w: 30, h: 26, act: 'mechanicalBook' },
      // #10292 — off-cardinal guess, not a sign flip: the lever's measured
      // bearing is 121.4 (the belfry's east wall). Listed at t3 either way —
      // the law is the yaw, not the listing.
      { id: 'towerLever', label: 'pull the great lever', yaw: 121, w: 26, h: 30, act: 'towerLever' },
    ],
  },
  cabin: {
    pos: [2.4, 1.6, 1.8], yaw: -126, sky: 'interior', amb: 'wind',
    caption: 'A wooden cabin — Atrus\'s workshop',
    expect: ['cabinShelf'],
    spots: [
      { id: 'outCabin', label: 'step back outside', yaw: 0, w: 80, h: 40, to: 'stairTop' },
      { id: 'safe', label: 'a black iron safe', yaw: -148, w: 30, h: 26, act: 'safe' },
      { id: 'cabinShelf', label: 'shelves of tools and link stones', yaw: -93, w: 30, h: 26, msg: 'Shelves of tools and link stones — four stone markers, each etched with an Age’s link-symbol.' },
    ],
  },

  // ---- Ages -------------------------------------------------------------
  selenitic: {
    pos: [0, 1.7, -16], yaw: 0, sky: 'selenitic', amb: 'sphere',
    caption: 'SELENITIC — the moonlit landing: green rock under a huge moon',
    expect: ['sphere'],
    spots: [
      { id: 'retSelenitic', label: 'the return panel', yaw: 180, w: 60, h: 36, to: 'library' },
      { id: 'sphere', label: 'a stone sphere on a dial', yaw: 0, w: 40, h: 34, act: 'sphere' },
      { id: 'pageSeleniticRed', label: 'a red page pinned to the rock', yaw: -55, w: 24, h: 24, act: 'takePage', page: 'red:selenitic', gone: 'pageRed_selenitic' },
      { id: 'pageSeleniticBlue', label: 'a blue page beside the water', yaw: 70, w: 24, h: 24, act: 'takePage', page: 'blue:selenitic', gone: 'pageBlue_selenitic' },
      { id: 'toSelSound', label: 'a path winding down to a field of stones', yaw: -118, w: 50, h: 40, to: 'selSound' },
      { id: 'soundBook', label: 'a book bound into a tree stump', yaw: 102, w: 30, h: 26, act: 'soundBook' },
    ],
  },
  selSound: {
    pos: [0, 1.7, -46], yaw: 0, sky: 'selenitic', amb: 'stones',
    caption: 'The sounding path — six stones of decreasing size hum faintly in the moonlight',
    expect: ['selStones'],
    spots: [
      { id: 'backSel', label: 'back to the landing', yaw: 180, w: 50, h: 36, to: 'selenitic' },
      { id: 'stone0', label: 'the huge first stone', yaw: -14, w: 26, h: 12, act: 'toneStone', tone: 0 },
      { id: 'stone1', label: 'a large stone', yaw: 10, w: 22, h: 12, act: 'toneStone', tone: 1 },
      { id: 'stone2', label: 'a stone, smaller still', yaw: -8, w: 18, h: 12, act: 'toneStone', tone: 2 },
      { id: 'stone3', label: 'a mid-sized stone', yaw: 14, w: 15, h: 12, act: 'toneStone', tone: 3 },
      { id: 'stone4', label: 'a small stone', yaw: -4, w: 12, h: 12, act: 'toneStone', tone: 4 },
      { id: 'stone5', label: 'the smallest stone', yaw: 8, w: 10, h: 12, act: 'toneStone', tone: 5 },
      { id: 'lookMoon', label: 'the low moon over the field', yaw: 5, w: 40, h: 30, act: 'lookMoon' },
      { id: 'toSelThrone', label: 'the opened gate in the cliff', yaw: 0, w: 30, h: 40, to: 'selThrone', need: 'selPath', needMsg: 'A solid slab of green-black rock seals the passage. The stones would know better than you what opens it.' },
    ],
  },
  selThrone: {
    pos: [0, 1.5, -2], yaw: 0, sky: 'selenitic', amb: 'wind',
    caption: 'A stone chamber — a bronze-collared throne faces a window arch, worn with eight notches',
    expect: ['selChair', 'selMoon'],
    spots: [
      { id: 'backSelSound', label: 'back out to the stones', yaw: 180, w: 50, h: 36, to: 'selSound' },
      { id: 'selChair', label: 'swivel the great throne', yaw: 8, w: 30, h: 34, act: 'selChair' },
      { id: 'throneCarving', label: 'a carving above the arch', yaw: 0, w: 26, h: 12, act: 'throneCarving' },
      { id: 'lookMoon', label: 'the moon in the arch', yaw: -16, w: 24, h: 20, act: 'lookMoon' },
      { id: 'toSelGate', label: 'the doorway high in the cliff', yaw: 90, w: 34, h: 40, to: 'selGate', need: 'selAlign', needMsg: 'A seamless wall of rock, cold and green-black. No seam, no handle — the mountain keeps its own counsel.' },
    ],
  },
  selGate: {
    // #10628 — eye lifted off the bed: at 4.5 the camera sat 6 cm over the
    // gravel and the whole terrace rendered at a grazing angle (a flat smear
    // under the wall). 5.3 opens the bed's top face so the #9361 dressing
    // and the mid-terrace boulders read as silhouettes, not streaks.
    pos: [0, 5.3, -10], yaw: 0, sky: 'selenitic', amb: 'wind',
    caption: 'Terraces cut into the mountain flank — switchback steps climb toward the summit',
    expect: ['selMountain'],
    spots: [
      { id: 'backThrone', label: 'the doorway back into the mountain', yaw: 180, w: 40, h: 36, to: 'selThrone' },
      { id: 'upTop', label: 'the switchback steps', yaw: 24, w: 40, h: 40, to: 'selTop' },
      { id: 'lookMoon', label: 'the moon above the peak', yaw: -30, w: 40, h: 26, act: 'lookMoon' },
    ],
  },
  selTop: {
    // #10628 — same lift as selGate: the ledge bed top is 9.38, so the old
    // 9.5 eye grazed it; 10.2 gives the ground band depth against the gear.
    pos: [0, 10.2, -6], yaw: 0, sky: 'selenitic', amb: 'wind',
    caption: 'The summit ledge — the moon huge overhead, and a brass gear in a wall slot',
    expect: ['selGear'],
    spots: [
      { id: 'downGate', label: 'down the steps to the terraces', yaw: 180, w: 40, h: 36, to: 'selGate' },
      { id: 'takeGear', label: 'the brass gear in the stone slot', yaw: 0, w: 26, h: 26, act: 'takeGear', gone: 'gearSelenitic' },
      // #10292 — deliberate re-aim of the audit's other "large mesh, fine by
      // design" partial: the moon's measured centre bears 36.0. The huge disk
      // still covers the old 62 for the mouse; the law is the centre, and the
      // moon-law gate (#9016) reads the mesh projection, never the yaw.
      { id: 'lookMoon', label: 'the moon, close enough to touch', yaw: 36, w: 50, h: 34, act: 'lookMoon' },
    ],
  },
  stoneship: {
    pos: [0, 1.7, -24], yaw: 0, sky: 'stoneship', amb: 'sea',
    caption: 'STONESHIP — a grey island in a still, glass sea',
    expect: ['observatory'],
    spots: [
      { id: 'retStoneship', label: 'the return panel', yaw: 180, w: 60, h: 36, to: 'library' },
      { id: 'pageStoneshipRed', label: 'a red page caught in the rocks', yaw: -60, w: 24, h: 24, act: 'takePage', page: 'red:stoneship', gone: 'pageRed_stoneship' },
      { id: 'pageStoneshipBlue', label: 'a blue page on the pier', yaw: 55, w: 24, h: 24, act: 'takePage', page: 'blue:stoneship', gone: 'pageBlue_stoneship' },
      { id: 'toShipDeck', label: 'climb aboard the moored ship', yaw: 40, w: 50, h: 40, to: 'stoneDeck' },
    ],
  },
  stoneDeck: {
    pos: [0, 2.6, -10], yaw: 0, sky: 'stoneship', amb: 'sea',
    caption: "The ship's quarterdeck — moored hard on the swell, its yards bare",
    expect: ['shipMast'],
    spots: [
      { id: 'retStoneDeck', label: 'back down to the pier', yaw: 180, w: 50, h: 36, to: 'stoneship' },
      { id: 'toObservatory', label: 'the rock stair up to the dome', yaw: 25, w: 44, h: 40, to: 'stoneObservatory' },
      { id: 'lookShipRig', label: 'the bare rigging overhead', yaw: -28, w: 40, h: 30, msg: 'Ropes and empty yards creak against a windless sky; on every breath of swell the mast sweeps the horizon a finger each way.' },
    ],
  },
  stoneObservatory: {
    pos: [0, 6.0, -4], yaw: 0, sky: 'stoneship', amb: 'wind',
    caption: 'The ridge above the ship — a stone observatory open to the grey sea',
    expect: ['observatory'],
    spots: [
      { id: 'retStoneObs', label: 'back down the rock stair', yaw: 180, w: 50, h: 36, to: 'stoneDeck' },
      { id: 'observatory', label: 'inside the observatory', yaw: 0, w: 40, h: 34, act: 'observatory' },
      { id: 'gearShip', label: 'the brass gear on the dome\u2019s axle', yaw: -34, w: 22, h: 22, act: 'takeGearShip', gone: 'gearStoneship', need: 'obsNote', needMsg: 'A drive-gear rides the dome\u2019s axle, worn bright where hands have gripped it — but the axle is pinned under a keeper plate, and the plate\u2019s keying is scratched out. Whatever chart names it is inside the dome.' },
    ],
  },
  rocketSilo: {
    pos: [0, 1.7, -1.5], yaw: 0, sky: 'dusk', amb: 'drip',
    caption: 'The rocket silo — a silver ship of an older dream, standing in its shaft of dusk',
    expect: ['rocket'],
    spots: [
      { id: 'retCave', label: 'back through the seam', yaw: 180, w: 60, h: 36, to: 'cave' },
      { id: 'boardRocket', label: 'the saddle astride the rocket', yaw: 0, w: 34, h: 26, act: 'boardRocket' },
      { id: 'igniteSwitch', label: 'the ignition switch under the saddle', yaw: -19, w: 24, h: 22, act: 'igniteRocket' },
      { id: 'lookRocket', label: 'the rocket itself', yaw: 20, w: 40, h: 40, msg: 'Riveted silver, three grey fins, a porthole like a wide unblinking eye. A caption on the fuel line, in Atrus\'s careful hand: "for the surface, if ever you need it."' },
    ],
  },
  // The walkable D'ni — where the good flight lands. The 1993 original carries
  // the white page to Atrus in D'ni and the meeting is the game's only "true"
  // ending; this repo narrated it over a cleared field (#12619). Now the
  // delivery sets the player down on the docks themselves, and the meeting is
  // the last step the player takes. There is no door back: the journey ends
  // here, as it does in the book.
  dniDocks: {
    pos: [0, 2.0, 16], yaw: 180, sky: 'dni', amb: 'drip',
    caption: 'D\'ni, deep under the earth — black water, a ring of carved stone, and a figure waiting on the dock',
    expect: ['atruss'],
    spots: [
      // The yaws ARE the bearings (#10214 law), measured from this camera
      // [0, 2, 16]: the figure ahead at -Z (180), the ring's centre left
      // (-80), the city right across the water (153), the open deep right
      // (+90 — the water's own direction).
      { id: 'atruss', label: 'Atrus at the dock of the deep', yaw: 180, w: 52, h: 84, act: 'meet' },
      { id: 'dniRing', label: 'the ring of carved stone', yaw: -80, w: 84, h: 42, msg: 'Ten stones stand in a ring on the black shore, each cut with a word of the Art — and the words are warm, the way a hand-warm stone is warm after the fire has left it. The ring was here before the city, and it will outlast it.' },
      { id: 'dniCity', label: 'the city glowing in the deep', yaw: 153, w: 96, h: 56, msg: 'Across the still water the city burns low and gold-green in the rock — towers cut into the living stone, windows like banked embers. No smoke rises. D\'ni does not burn; it endures.' },
      { id: 'dniWater', label: 'the black water', yaw: 90, w: 110, h: 24, msg: 'The water of the deep is black and utterly still — no swell, no foam, no ship. It reflects the ring\'s carved words one by one, the way a held breath reflects a face.' },
    ],
  },
  mechanical: {
    pos: [0, 1.7, -14], yaw: 0, sky: 'mechanical', amb: 'gears',
    caption: 'MECHANICAL — the book rests on its pedestal; the tower looms to the north',
    expect: ['mechBookStand'],
    spots: [
      { id: 'retMechanical', label: 'the return panel', yaw: 0, w: 60, h: 36, to: 'library' },
      { id: 'matchbook', label: 'a matchbook on the pedestal rail', yaw: -7, w: 22, h: 22, act: 'takeMatch', gone: 'matchbook' },
      { id: 'pageMechanicalBlue', label: 'a blue page by the steam vent', yaw: -15, w: 24, h: 24, act: 'takePage', page: 'blue:mechanical', gone: 'pageBlue_mechanical' },
      { id: 'toTowerWalk', label: 'the path around the tower base', yaw: 55, w: 70, h: 40, to: 'mechWalk' },
    ],
  },
  mechWalk: {
    pos: [3.2, 1.7, -8.5], yaw: 25, sky: 'mechanical', amb: 'gears',
    caption: 'The tower base — gears the size of houses, and a cage hanging high on its rails',
    expect: ['mechCallLever'],
    spots: [
      { id: 'backLand', label: 'back to the landing', yaw: -140, w: 70, h: 40, to: 'mechanical' },
      { id: 'switchPanel', label: 'a panel of iron switches', yaw: -30, w: 34, h: 30, act: 'switchPanel' },
      { id: 'gearWall', label: 'a bronze wall of five gear-slots', yaw: -72, w: 34, h: 30, act: 'gearWall' },
      { id: 'gearLid', label: 'the gear behind the sealed lid', yaw: -52, w: 22, h: 22, act: 'takeGearMech', gone: 'gearMechanical', need: 'switchPanel', needMsg: 'A steel lid, riveted and cross-braced, set into the tower\u2019s stone at shoulder height. A plate beside it carries five iron keys\u2019 worth of hasps. The switches govern what the switches govern.' },
      { id: 'nicheBook', label: 'the niche behind the wall', yaw: -72, w: 24, h: 26, act: 'nicheBook', need: 'nicheOpen', needMsg: 'The five slots look down the wall to where a seam runs square through the stone — a niche, sealed, its edges honeyed with old wax. The wall does not open for less than five.' },
      { id: 'mechCall', label: 'the cage call lever', yaw: 12, w: 26, h: 34, act: 'mechCall' },
      { id: 'boardCar', label: 'step into the cage', yaw: 4, w: 22, h: 30, to: 'mechCar', need: 'mechCarDown', needMsg: 'The cage hangs twenty metres up its rails. The call lever is bolted to the wall beside it.' },
    ],
  },
  mechCar: {
    pos: [0, 1.7, -6.4], yaw: 0, sky: 'mechanical', amb: 'gears',
    // #9028 — the caption promises the deck grate over the drop, but the grate
    // is a 1.5-radius disk directly underfoot: at the flat euler aim it projects
    // entirely below the frame. -0.55 rad (~31.5deg) puts its near edge in the
    // lower third while the cage controls stay framed (viewcheck proves both).
    pitch: -0.55,
    caption: 'Inside the bronze cage — the deck grates over the drop',
    expect: ['mechCageGrate'],
    spots: [
      { id: 'cageRaise', label: 'pull the cage up', yaw: 0, w: 26, h: 34, act: 'cageRaise', visits: 'mechTop' },
      { id: 'cageDescend', label: 'send the cage down', yaw: 0, w: 26, h: 20, act: 'cageDescend' },
      { id: 'cageOut', label: 'step out', yaw: 180, w: 40, h: 30, act: 'cageOut', visits: ['mechTop', 'mechanical'] },
    ],
  },
  mechTop: {
    pos: [0, 1.7, -6.0], yaw: 0, sky: 'mechanical', amb: 'gears',
    caption: 'The gantry at the top of the tower — the control-room door, and a page glinting under a gear',
    expect: ['mechDoorSteel'],
    spots: [
      { id: 'mechSendDown', label: 'the cage send-down lever', yaw: -12, w: 26, h: 30, act: 'mechSendDown' },
      { id: 'mechDoorBtn', label: 'the door release button', yaw: 2, w: 20, h: 22, act: 'mechDoorBtn' },
      { id: 'enterRoom', label: 'through the open door', yaw: 2, w: 24, h: 34, to: 'mechRoom', need: 'mechDoorOpen', needMsg: 'The steel door is shut. Its release jams — something heavy is in the way.' },
      { id: 'cageBoardTop', label: 'step back into the cage', yaw: -18, w: 22, h: 30, act: 'cageBoardTop', visits: 'mechCar' },
      { id: 'pageMechanicalRed', label: 'a red page under a great gear', yaw: 22, w: 24, h: 24, act: 'takePage', page: 'red:mechanical', gone: 'pageRed_mechanical', need: 'switchPanel', needMsg: 'A heavy gear seals the alcove. The switches govern which gears turn.' },
    ],
  },
  mechRoom: {
    pos: [0, 1.7, 1.2], yaw: 180, sky: 'mechanical', amb: 'sphere',
    caption: 'The control room — two floor plates, a latch lever, and the SPECTATOR',
    expect: ['mechSpectator'],
    spots: [
      { id: 'exitRoom', label: 'back out to the gantry', yaw: 0, w: 50, h: 36, to: 'mechTop', need: 'mechDoorOpen', needMsg: 'The door has shut behind you. The plates govern it now.' },
      { id: 'stepPlateD', label: 'the plate beside the door', yaw: -50, w: 24, h: 16, act: 'stepPlateD' },
      { id: 'stepPlateE', label: 'the plate by the cage shaft', yaw: 51, w: 24, h: 16, act: 'stepPlateE' },
      { id: 'mechLatch', label: 'the latch lever between the plates', yaw: 0, w: 22, h: 24, act: 'mechLatch' },
      { id: 'spectator', label: 'the great glass sphere', yaw: 180, w: 34, h: 30, act: 'spectator' },
    ],
  },
  channelwood: {
    pos: [0, 1.7, -24], yaw: 0, sky: 'channelwood', amb: 'falls',
    caption: 'CHANNELWOOD — a world of waterfalls and slow stone stars',
    expect: ['starWheel'],
    spots: [
      { id: 'retChannelwood', label: 'the return panel', yaw: 180, w: 60, h: 36, to: 'cave', need: 'wheelOpen', needMsg: 'The landing panel is cold stone — its page will not turn from this side. CHANNELWOOD keeps its own way home, and every age says it lies inside the great wheel.' },
      { id: 'starWheel', label: 'a great stone star over the falls', yaw: 0, w: 40, h: 34, act: 'starWheel' },
      { id: 'toChanChannels', label: 'the cut stone channels', yaw: -55, w: 60, h: 40, to: 'chanChannels' },
    ],
  },
  chanChannels: {
    pos: [0, 1.7, -40], yaw: 0, sky: 'channelwood', amb: 'falls',
    caption: 'The channels — broad stone cuts brimmed with slow water, running toward the falls',
    expect: ['chanSluice'],
    spots: [
      { id: 'retChanChannels', label: 'back to the landing', yaw: 180, w: 50, h: 36, to: 'channelwood' },
      { id: 'chanFlood', label: 'the great flood lever', yaw: -22, w: 26, h: 32, act: 'chanFlood' },
      // #10292 — the float's measured bearing is 0 (the head of the channel,
      // dead ahead); lookFalls shares the 0 and the tie cycles by ArrowDown.
      { id: 'boardRaft', label: 'the float at the head of the channel', yaw: 0, w: 28, h: 30, to: 'chanWheel', need: 'chanFlood', needMsg: 'The channel runs dry to its sluice; the float sits hard on the mud. The water lever governs it.' },
      { id: 'pageChannelwoodBlue', label: 'a blue page on the wood bridge', yaw: 28, w: 24, h: 24, act: 'takePage', page: 'blue:channelwood', gone: 'pageBlue_channelwood' },
      { id: 'lookFalls', label: 'the falls at the end of the channels', yaw: 0, w: 44, h: 26, msg: 'Water crowds the sluice and pours over the lip beyond — the whole world here drains one way.' },
    ],
  },
  chanWheel: {
    pos: [0, 3.6, -56], yaw: 0, sky: 'channelwood', amb: 'wind',
    caption: 'The star terrace — the great stone wheel stands above the channels, its housing cut with a single groove',
    expect: ['starWheel'],
    spots: [
      { id: 'retChanWheel', label: 'down off the float', yaw: 180, w: 50, h: 36, to: 'chanChannels' },
      { id: 'starWheel', label: 'the great stone star — rings and hub within reach', yaw: 0, w: 40, h: 34, act: 'starWheel' },
      // #10239 — the wheel's arms sit ~53° up, above the frame top at every
      // chanWheel pose: yaw alone could never frame them, so the arms lost
      // their spot tag. #10465 — scout round 24 found the chest-height pick
      // plane that replaced them lost every ray to the ring face (#10159:
      // dressed wins, planes only answer where nothing dressed stands), so
      // the spot now wears a dressed haul grip and rope (scene.js chanWheel).
      // Its bearing is -26 because this camera's +yaw is world-left: a phone
      // thumb taps the screen-right half (#7238), so the grip wears that
      // side; -26 still sits inside the star's visible extent (±48.6°), the
      // lookFalls2@30 precedent.
      { id: 'wheelTurn', label: 'a haul grip and rope at the great wheel', yaw: -26, w: 26, h: 30, act: 'wheelTurn' },
      // #10239 — measured bearing 0° (the wheel's own centre): the box itself
      // sits ~37° up, above the frame top, so it lost its spot tag and the
      // mint wears the chest-height pick plane at its true bearing.
      { id: 'hubBook', label: 'the hub of the great wheel', yaw: 0, w: 22, h: 22, to: 'cave', need: 'wheelOpen', needMsg: 'The hub is shut fast — a seam of hair-width all round its bronze cover, and nothing to pull. It is keyed to the stars, and the stars are kept higher up.' },
      // #10292 — gearChan re-measured at -42.2 (the shelter's true bearing);
      // toChanObs at 84.1 (the stair climbs the terrace's east side, not the
      // 62 guess). Both stay listed where the art is: gearChan gains t3,
      // toChanObs keeps t1.
      // #10702 — the gear now rides at the shelter mouth's inner side (world az
      // -50.7 from the terrace camera); authored -48 faces the visible disc the
      // way the page spot's -50 faces the shelter, and keeps the spot inside
      // the 52.3° cone at the arrival pose (the mesh centre sits 0.6° past the
      // frame edge at -52.9 — the inner mount is what frames it).
      { id: 'gearChan', label: 'brass glinting inside the wheel-shelter', yaw: -48, w: 22, h: 22, act: 'takeGearChan', gone: 'gearChannelwood', need: 'wheelBite', needMsg: 'The shelter lid is shut; a stone lock keyed to the axle holds it thrown. The star-wheel above governs it.' },
      { id: 'toChanObs', label: 'the stair to the observatory', yaw: 84, w: 40, h: 40, to: 'chanObs' },
      { id: 'pageChannelwoodRed', label: 'a red page in the wheel shelter', yaw: -50, w: 24, h: 24, act: 'takePage', page: 'red:channelwood', gone: 'pageRed_channelwood' },
      { id: 'lookFalls2', label: 'the falls, far below', yaw: 30, w: 40, h: 26, msg: 'From the terrace the channels are dark ribbons sewing the island shut, all of them running to the lip.' },
    ],
  },
  chanObs: {
    pos: [0, 5.2, -66], yaw: 0, sky: 'channelwood', amb: 'wind',
    caption: "The Channelwood observatory — a bronze drum under the wheel's own sky",
    expect: ['chanDome'],
    spots: [
      { id: 'retWheel', label: 'back down the stair to the terrace', yaw: 180, w: 60, h: 36, to: 'chanWheel' },
      { id: 'starDrum', label: 'the star drum', yaw: 0, w: 44, h: 36, act: 'starDrum' },
      { id: 'lookWheel', label: 'the great wheel, seen from above', yaw: -40, w: 34, h: 26, msg: 'From the observatory ledge the whole wheel lies below you, three rings of small patient stars around a shut hub. Someone carved the answers twice — once here in the sky, once down there in stone.' },
    ],
  },
}

export const AGE_LIST = ['selenitic', 'stoneship', 'mechanical', 'channelwood']

// #9314 — the view cone: every spot within the frame's half-FOV of the pose's
// look direction, nearest first. The keyboard aim used to keep only the
// NEAREST cone spot, so a second spot sharing the cone could never be
// activated — at mechWalk, ArrowUp hit mechCall (Δ13) over boardCar (Δ17) at
// every pose, a soft-lock for keyboard/pad-only players. viewSpots enumerates
// the whole cone so ArrowDown can cycle it; every spot of every node sits
// inside some pose's cone (124/124, pinned by mystcheck), so turning +
// cycling reaches all.
// #10292 — the cone IS the frustum: the old ±55° outran the frame's ~52.3°
// half-FOV (72° vertical, 16:9), so the cone listed spots whose centres sat
// structurally off-frame (the audit's band class — beach marker4@t1 and
// selTop lookMoon@t1 listed at d=54, undrawable at every pose). At the
// tighter bound every spot still sits inside some pose's cone: the poses are
// 90° apart, so no spot is ever more than 45° off one.
export const CONE_DEG = 52.3
export const viewSpots = (nodeId, turn, flags) => {
  const n = NODES[nodeId]
  const view = n.yaw + turn * 90
  const cone = []
  for (const s of n.spots) {
    if (s.gone && flags && flags[s.gone]) continue
    let d = ((s.yaw - view + 540) % 360) - 180
    d = Math.abs(d)
    if (d < CONE_DEG) cone.push({ s, d })
  }
  cone.sort((a, b) => a.d - b.d)
  return cone.map((x) => x.s)
}
