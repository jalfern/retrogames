// MYST — pure rules machine. dispatch(state, action) -> { state, events }.
// No DOM, no three.js: the harness (scripts/mystcheck.mjs) imports THIS file
// unchanged and the browser component renders around it.

import { NODES, AGE_LIST } from './nodes.js'
import { deriveCodes, freshSeed, safeWords, NUMBER_WORDS } from './codes.js'
import { linkingBook, LINK_TICKS, TRAP_LINK } from './link.js'
import { GEARS, gearFlag, gearHeld, gearSeated, seatedCount, galleryOpen, AGE_KEYS, agesFound, ageLabel } from './gears.js'

export const SAFE_LEN = 3
export const SWITCH_LINKS = [
  [0, 1], [1, 0, 2], [2, 1, 3], [3, 2, 4], [4, 3],
]
export const STONE_SIZES = 6
export const SUN_MOON = 5
export const RIDE = { ignite: 50, liftoff: 100, ascent: 170, coast: 170, reentry: 140 }
export const RIDE_STAGES = ['ignite', 'liftoff', 'ascent', 'coast', 'reentry']
// #1008 — the dome reliefs differ in silhouette, not only size: four-, five-
// and six-point stars. Fixed per slot (the SIZE is this save's clue; the
// shape is carved decoration, so it never doubles as a second answer).
export const STAR_SHAPES = [4, 5, 6, 5]
// #1017 — the Channelwood star-wheel is a five-spoke lock: the notched ray
// meets the housing groove (one notch in the stone) at detent 3; that is the
// only position the falls can catch, and the caught axle throws the shelter's
// lock over the brass gear. Fixed world constant, like the sun-and-moon detent.
export const WHEEL_SPOKES = 5
export const WHEEL_BITE = 3
// #1014 — the same great wheel carries three concentric symbol rings, five
// star-symbols a turn apart (4–8 points each). The alignment is stamped per
// save (codes.wheel); the observatory drum keeps the pattern and opens the
// hub — the Age's linking book, its way home — as the original's Ages each
// kept their own copy's answers. The spokes drive the axle (#1017); the rings
// read the sky (#1014): one wheel, two locks, both true.
export const WHEEL_RINGS = 3
export const WHEEL_NOTCH = 5
export const WHEEL_POINTS = [4, 5, 6, 7, 8]

export const BROTHER_LINES = {
  red: [
    '...fath... rrrr... thhh wrriten a book... you c...n free me...',
    'Father wrote a book... b...it is HIDDEN. Free me and I will reward you.',
    'The white page — bring it here INSTEAD. Free ME, Sirrus. Trust no one else.',
    'You have brought me all my pages! At last — place your hand on the leaf and SPEAK.',
  ],
  blue: [
    'ACh...n... help... my broth... mad... the ge...trap...',
    'Achenar here. My brother is dangerous. Free me and I will guide you home.',
    'Restore my pages fully and the old man\'s white page will answer. FREE ME FIRST.',
    'All my pages! Good — now bind me out, and take the white page to Atrus. HURRY.',
  ],
}

export function freshState(seed) {
  const codeSeed = seed != null ? seed >>> 0 : freshSeed()
  return {
    seed: codeSeed,
    codes: deriveCodes(codeSeed),
    node: 'dock',
    turn: 0,
    flags: {},
    pages: {},
    placed: { red: 0, blue: 0 },
    // #838 item 9 — the gear gallery: which of the four carried gears the hand
    // has set into the tower's wall. MYST's own slot is not here: it never left.
    gearsSeated: {},
    safeDial: '000',
    markerDial: 0,
    sphereDial: [-1, -1, -1, -1],
    starDial: [0, 0, 0, 0],
    wheel: 0,
    wheelDial: new Array(WHEEL_RINGS).fill(0),
    switches: [0, 0, 0, 0, 0],
    selStone: 0,
    selChair: 0,
    ride: null,
    rideT: 0,
    link: null,
    linkT: 0,
    // #9911 — the arrival line a leap is carrying: set at the seam, read on
    // the tick the starfield clears. The rider settles before it reads.
    linkCaption: null,
    ending: null,
    // #838 — a fate parked mid-flight: the trap's starfield flies first, and the
    // loop's tick moves this into `ending` when the field clears.
    pending: null,
    // #11978 — the Book of Myst opening act. 'closed' → the volume in the
    // dark; 'open' → the spread; null → the book is done, the player stands
    // at the dock. Set by the opening branch of startPlay; freshState stays
    // bookless so the solver route never meets it.
    bookStage: null,
    message: 'You fall through the starless dark — and land at the foot of a wooden dock.',
    bookOpen: null,
    panelOpen: null,
    time: 0,
  }
}

const AGE_OF = { selenitic: 'selenitic', stoneship: 'stoneship', mechanical: 'mechanical', channelwood: 'channelwood' }

function has(s, f) { return !!s.flags[f] }

// #9251 item 2 — the carried-items readout: the flags already exist, this only
// reads them back out. Pure — it never writes, and the sim never asks for it;
// the browser's band renders around it. A gear rides with the hand while it is
// taken and unseated — the take flag persists once the gear drops into the
// wall, so "in hand" is gearHeld AND NOT gearSeated — and leaves the readout
// once seated, riding again when lifted. The matchbook, the observatory chart
// and the white page stay with the hand until spent. Pages are NOT here: the
// band's own holding counts already speak for them (#7967's one-page rule).
export function carriedItems(s) {
  const out = []
  for (const g of GEARS) if (gearHeld(s, g.key) && !gearSeated(s, g.key)) out.push({ kind: 'gear', key: g.key, age: g.age })
  if (has(s, 'matchbook')) out.push({ kind: 'item', key: 'matchbook' })
  if (has(s, 'obsNote')) out.push({ kind: 'item', key: 'obsNote' })
  if (has(s, 'whitePage')) out.push({ kind: 'item', key: 'whitePage' })
  return out
}

export function dispatch(st, a) {
  const s = { ...st, flags: { ...st.flags }, pages: { ...st.pages }, placed: { ...st.placed }, gearsSeated: { ...st.gearsSeated } }
  const ev = []
  s.time += 1

  if (st.ending) {
    if (a.t === 'restart') return { state: freshState(), events: ['restart'] }
    return { state: st, events: [] }
  }

  // #838 — mid-trap the starfield owns you. The trap is not a menu you can step
  // back out of: every input but the loop's own tick is refused until the fate
  // lands, the same law the rocket ride below runs by.
  if (st.pending && a.t !== 'tick') return { state: st, events: [] }

  // #11978 — the Book of Myst opening act. While the book is being read
  // ('closed' or 'open'), the book is the whole world: only the book itself
  // answers. The touch sends you to the dock the same way every other
  // arrival does — caption set here, flight and caption reveal driven by the
  // loop watching bookStage fall to null.
  if (st.bookStage) {
    if (a.t === 'click' && (a.id === 'mystBook' || a.id === 'mystPage')) {
      if (a.id === 'mystBook') {
        // #12140 — the open cover's inscription face is pickable like the
        // closed one was; a second click must NOT re-fire the swing (the
        // message would reset and the creak play twice over a still book).
        if (st.bookStage === 'open') return { state: st, events: [] }
        s.bookStage = 'open'
        s.message = 'The cover opens — the left page an inscription, the right page an island you know you have never seen.'
        ev.push('bookOpen')
      } else {
        s.bookStage = null
        s.node = 'dock'
        s.turn = 0
        s.message = NODES.dock.caption
        ev.push('bookTouch')
      }
      return { state: s, events: ev }
    }
    return { state: st, events: [] }
  }

  // Mid-ride the rocket drives you, not the player: once the switch is
  // thrown, every input but the loop's own tick is refused until the surface
  // — or an ending — takes hold. In the saddle it is still your call.
  if (st.ride && st.ride !== 'seated' && st.ride !== 'landed') {
    if (a.t !== 'tick') return { state: st, events: [] }
    const s = { ...st, flags: { ...st.flags }, pages: { ...st.pages }, placed: { ...st.placed }, gearsSeated: { ...st.gearsSeated } }
    s.time += 1
    s.rideT += 1
    if (s.ride === 'ignite' && s.rideT >= RIDE.ignite) { s.ride = 'liftoff'; s.rideT = 0; s.message = 'IGNITION. The whole silo becomes a drum — flame pours down the shaft and the rocket rises, slowly at first, then all at once, dusk falling off you in sheets of fire.'; ev.push('rocketLift') }
    else if (s.ride === 'liftoff' && s.rideT >= RIDE.liftoff) { s.ride = 'ascent'; s.rideT = 0; s.message = 'The shaft, the cliff, the whole grey coin of Myst shrinks under the roar. The dusk thickens above you — indigo, then a blue you have never seen, then none at all.'; ev.push('ascent') }
    else if (s.ride === 'ascent' && s.rideT >= RIDE.ascent) { s.ride = 'coast'; s.rideT = 0; s.message = 'The motor burns out and the world goes silent. Stars, without twinkle, crowd the black. Far below, a small dark leaf with a pale ring of surf: the island, and everything on it, getting small.'; ev.push('coast') }
    else if (s.ride === 'coast' && s.rideT >= RIDE.coast) { s.ride = 'reentry'; s.rideT = 0; s.message = 'The nose tips down. Air returns as a whisper, then a rush; the fins steady the long drop toward a wide, bright, water-covered world.'; ev.push('reentry') }
    else if (s.ride === 'reentry' && s.rideT >= RIDE.reentry) {
      s.ride = 'landed'; s.rideT = 0; s.ending = 'surface'
      s.message = 'The chute cracks out, the sea rushes up — and lets you down gently. Sunrise gilds an empty ocean in every direction. You left MYST. Whatever it was keeping, it kept for itself.'
      ev.push('splash', 'endSurface')
    }
    return { state: s, events: ev }
  }

  switch (a.t) {
    case 'turn': {
      s.turn = (st.turn + a.dir + 4) % 4
      ev.push('turn')
      break
    }
    case 'move': {
      const n = NODES[st.node]
      const spot = n.spots.find((x) => x.id === a.id)
      if (!spot || !spot.to) return { state: st, events: [] }
      if (spot.need && !has(s, spot.need)) { s.message = spot.needMsg || 'It will not move.'; ev.push('blocked'); break }
      if (spot.gone && has(s, spot.gone)) { s.message = 'There is nothing there now.'; ev.push('blocked'); break }
      s.node = spot.to; s.turn = 0
      // #9911 — a linking-book step carries its arrival caption in
      // linkCaption: the band keeps the line before the book until the
      // rider settles. A plain walk still reads its caption at once.
      const lk = linkingBook(st.node, spot.id)
      if (lk) { s.link = lk; s.linkT = LINK_TICKS; s.linkCaption = NODES[spot.to].caption }
      else s.message = NODES[spot.to].caption
      if (spot.to === 'mechRoom') {
        s.flags.mechDoorOpen = false; s.flags.mechPlateD = false; s.flags.mechPlateE = false; s.flags.mechLatchD = false; s.flags.mechLatchE = false
        s.message = 'You duck through the open steel door — and it bangs shut behind you. Two iron floor plates, a latch lever between them, and the great glass sphere watches from its cradle.'
        ev.push('clank')
      }
      ev.push('travel', `enter:${spot.to}`)
      break
    }
    case 'click': {
      const n = NODES[st.node]
      const spot = n.spots.find((x) => x.id === a.id)
      if (!spot) return { state: st, events: [] }
      // round-32 scout — the shelf's voice used to promise "eight stone
      // markers ... four glow faintly" while the world wore four plain cubes
      // and nothing glowed, ever. The shelf now speaks the save: four Age
      // stones, each etched with its Age's link-symbol, and the glow line
      // counts the Ages that stand found (the same set updateLinkStones
      // lights in the scene, so prose and world cannot drift apart).
      if (spot.id === 'cabinShelf') {
        const found = agesFound(s)
        s.message = 'Shelves of tools and link stones — four stone markers, each etched with an Age’s link-symbol. ' +
          (found.length === 0 ? 'None glow yet — the Ages you have found are not written here.'
            : found.length === AGE_KEYS.length ? 'All four glow faintly — the Ages you have found.'
              : `${found.length} of four glow faintly — ${found.map(ageLabel).join(', ')}.`)
        ev.push('look')
        break
      }
      if (spot.msg) { s.message = spot.msg; ev.push('look'); if (spot.reveal && !has(s, spot.reveal)) { s.flags[spot.reveal] = true; ev.push('reveal') } break }
      if (spot.reveal && !has(s, spot.reveal)) { s.flags[spot.reveal] = true; s.message = spot.revealMsg || 'Behind the flickering image your fingers find cold iron — a lever, set into the rock.'; ev.push('reveal'); break }
      if (spot.need && !has(s, spot.need)) { s.message = spot.needMsg || 'It will not move.'; ev.push('blocked'); break }
      if (spot.to) {
        s.node = spot.to; s.turn = 0
        // #9911 — the leap carries its arrival caption in linkCaption (see move).
        const lk = linkingBook(st.node, spot.id)
        if (lk) { s.link = lk; s.linkT = LINK_TICKS; s.linkCaption = NODES[spot.to].caption }
        else s.message = NODES[spot.to].caption
        if (spot.to === 'mechRoom') {
          s.flags.mechDoorOpen = false; s.flags.mechPlateD = false; s.flags.mechPlateE = false; s.flags.mechLatchD = false; s.flags.mechLatchE = false
          s.message = 'You duck through the open steel door — and it bangs shut behind you. Two iron floor plates, a latch lever between them, and the great glass sphere watches from its cradle.'
          ev.push('clank')
        }
        ev.push('travel', `enter:${spot.to}`); break
      }
      if (spot.act) return act(s, spot, ev)
      return { state: st, events: [] }
    }
    case 'seat': {
      // #838 item 9 — the gallery wall. A gear goes into the slot it is stamped
      // for, or comes back out; nothing else about the save moves. MYST's own
      // gear is refused: the island's slot was carved shut around it.
      const g = GEARS.find((x) => x.key === a.key)
      if (!g) return { state: st, events: [] }
      if (g.fixed) { s.message = 'The fifth slot wears the island\u2019s own gear, and it will not come. Bronze and clock tower are one casting — MYST keeps its own time.'; ev.push('blocked'); break }
      if (s.gearsSeated[g.key]) {
        s.gearsSeated[g.key] = false
        s.message = `You lift ${g.sigil} out of ${g.age}\u2019s slot. The drive stops where it hung, and behind the wall the counting starts again.`
        ev.push('gearLift')
        break
      }
      if (!gearHeld(s, g.key)) { s.message = `${g.age}\u2019s slot waits under ${g.sigil} — and you carry nothing stamped with that mark.`; ev.push('blocked'); break }
      s.gearsSeated[g.key] = true
      ev.push(`gearSeat:${g.key}`)
      if (galleryOpen(s)) {
        s.flags.nicheOpen = true; s.panelOpen = null
        s.message = 'FIVE. The last gear drops home and the whole wall turns at once — house-sized cogs above you, the drive of the tower you walked into. Somewhere behind the bronze a seal that has held since Atrus went away grinds aside, and the niche stands open.'
        ev.push('nicheOpen')
      } else {
        // #10326 item 4A — the slot is the subject, so the verb agrees with
        // every sigil: "the wave and the wheel settles" was the multi-word
        // clash; "STONESHIP's slot takes the wave and the wheel" never is.
        s.message = `${g.age}\u2019s slot takes ${g.sigil} — the drive shudders once and holds. ${seatedCount(s)} of five ride the wall now.`
      }
      break
    }
    case 'closePanel': s.panelOpen = null; s.bookOpen = null; ev.push('page'); break
    // #7937 — the setter-lever: the island's count commits only on the throw,
    // so the panel cannot be brute-forced one dial-click at a time.
    case 'markersSet': {
      if (has(s, 'markerSolved')) { s.message = 'The count is already kept — the panel\u2019s seam holds its warm light.'; ev.push('look'); break }
      if (s.markerDial === s.codes.markers.length) {
        s.flags.markerSolved = true; s.panelOpen = null
        s.message = 'The lever throws, the dial holds — and the stone answers. Words arrive whole, the way a letter read aloud: "So the markers yet keep their count. Stranger \u2014 I am Atrus; this island is my book of Myst, and it was never meant to keep you out. Come inland, to the tree that does not belong among the stones \u2014 it knows what the tower keeps. \u2014 A."'
        ev.push('atrusFirst')
      } else {
        s.message = 'The setter-lever throws — and the panel stays dark. The count is not so.'
        ev.push('blocked')
      }
      break
    }
    case 'dial': {
      const i = a.i
      if (a.pad === 'markers') { s.markerDial = a.v != null ? ((a.v % 10) + 10) % 10 : (s.markerDial + 1) % 10; ev.push('dial') }
      if (a.pad === 'safe') { const d = s.safeDial.split(''); d[i] = String(a.v != null ? ((a.v % 10) + 10) % 10 : (Number(d[i]) + (a.step || 1)) % 10); s.safeDial = d.join(''); ev.push('dial'); if (s.safeDial === s.codes.safe && !has(s, 'safeOpen')) { s.flags.safeOpen = true; s.panelOpen = null; s.message = 'The safe swings open. Inside: a book bound in blue, and cold sea-light leaking from its pages.'; ev.push('safeOpen', 'link:stoneship'); s.flags.link_stoneship = true } }
      if (a.pad === 'sphere') { const vv = a.v != null ? a.v : a.step; s.sphereDial[i] = vv != null ? ((vv % 4) + 4) % 4 : ((s.sphereDial[i] + 1) % 4); ev.push('dial'); if (s.sphereDial.every((v, j) => v === s.codes.sphere[j]) && !has(s, 'sphereSolved')) { s.flags.sphereSolved = true; s.panelOpen = null; s.message = 'The tones stack in perfect order — the sphere hums, and its stone lid grinds open.'; ev.push('sphereSolved') } }
      if (a.pad === 'star') { const vv = a.v != null ? a.v : a.step; s.starDial[i] = vv != null ? Math.max(1, Math.min(4, vv)) : (s.starDial[i] % 4) + 1; ev.push('dial'); if (s.starDial.every((v, j) => v === s.codes.star[j]) && !has(s, 'starPanel')) { s.flags.starPanel = true; s.flags.link_channelwood = true; s.panelOpen = null; s.message = 'The symbols match the dome. Deep in the rock, something heavy slides free.'; ev.push('starSolved', 'link:channelwood') } }
      if (a.pad === 'wheel') {
        // #1014 — one notch per click, wrapping; each ring answers with its own
        // weight (outer ring, deeper clunk). The alignment is this save's —
        // stamped at codes.wheel, readable off the observatory drum.
        const vv = a.v != null ? ((a.v % WHEEL_NOTCH) + WHEEL_NOTCH) % WHEEL_NOTCH : (s.wheelDial[i] + 1) % WHEEL_NOTCH
        s.wheelDial[i] = vv
        ev.push(`wheelTick:${i}`)
        if (s.wheelDial.every((v, j) => v === s.codes.wheel[j]) && !has(s, 'wheelOpen')) {
          s.flags.wheelOpen = true; s.panelOpen = null
          s.message = 'Three stars stand together at the mark — the sky the drum remembers. Something heavy finds its notch deep inside the wheel, and the hub grinds open; inside, a book waits on a stone shelf.'
          ev.push('wheelOpen')
        } else {
          s.message = `The ${['outer', 'middle', 'inner'][i]} ring clicks over: a ${WHEEL_POINTS[vv]}-pointed star stands at the mark.`
        }
      }
      break
    }
    case 'toggle': {
      const i = a.i
      const sw = s.switches.map((v, j) => (SWITCH_LINKS[i].includes(j) ? 1 - v : v))
      s.switches = sw; ev.push('switch')
      if (sw.every((v) => v === 1) && !has(s, 'switchPanel')) { s.flags.switchPanel = true; s.message = 'Every cog engages at once. Somewhere a sealed gear-lid clunks aside.'; ev.push('switchSolved') }
      break
    }
    case 'closeBook': s.bookOpen = null; ev.push('page'); break
    case 'echo': {
      // The Selenitic sound-book replays a sounding stone's pitch — the same
      // `stone:<i>` event the real stones ring, so book and field never drift.
      if (st.panelOpen !== 'soundbook') return { state: st, events: [] }
      const i = Math.max(0, Math.min(STONE_SIZES - 1, Number(a.i) || 0))
      ev.push(`stone:${i}`)
      break
    }
    case 'tick': {
      // #1031 — the linking-book starfield: the loop's tick drains the flight
      // and clears the link exactly when the overlay's opacity reaches zero.
      if (st.link) {
        if (st.linkT <= 1) {
          s.link = null; s.linkT = 0
          // #9911 — the rider settles: the arrival line reads at last, on the
          // tick the field clears. Nothing before this tick may show it.
          if (s.linkCaption != null) { s.message = s.linkCaption; s.linkCaption = null }
        } else s.linkT = st.linkT - 1
      }
      // #838 — a parked fate lands on the tick the field clears, so the overlay's
      // last frame and the fate screen agree: no cut, no dead beat between them.
      if (s.pending && !s.link) {
        if (s.pending === 'atrus') {
          // The good flight is a delivery, and a delivery lands somewhere: the
          // field clears ON D'NI — black water, a ring of carved stone, the
          // city burning low in the rock — and the player stands there. The
          // meeting itself is the last step the player takes (the atruss spot),
          // as the 1993 original plays it, not a narration over a dark room.
          s.node = 'dniDocks'; s.turn = 0
          s.pending = null
          s.message = 'The field clears on black water and a ring of carved stone — D\'ni, deep under the earth. A dock of black wood stands in the still water, and on it a figure in a deep-green robe waits with a lamp raised, facing the door you came through. Atrus.'
          ev.push('landDni')
        } else {
          s.ending = s.pending
          s.pending = null
          s.message = s.ending === 'sirrus'
            ? 'You speak the words of freeing. SIRRUS steps out of the leaf into the light — and your hand is already closing on the cover from the inside.'
            : 'ACHENAR smiles as the book closes around you. Both Brothers are free — and you have a page to stay.'
          ev.push('endBad')
        }
      }
      break
    }
    default: return { state: st, events: [] }
  }
  return { state: s, events: ev }
}

function act(s, spot, ev) {
  switch (spot.act) {
    case 'redBook': case 'blueBook': {
      const c = spot.act === 'redBook' ? 'red' : 'blue'
      const got = AGE_LIST.filter((age) => s.pages[`${c}:${age}`])
      for (const age of got) { delete s.pages[`${c}:${age}`]; s.placed[c] += 1; ev.push('placePage') }
      if (has(s, 'whitePage')) {
        // #838 — the trap does not cut to the fate screen. In 1993 the red and
        // blue books linked in their own colour: the cover slams, the coloured
        // starfield takes you, and the brother's face is the last thing the
        // light shows before the ending lands. So the pull starts a real flight
        // on the #1031 machinery and parks the fate in `pending`; the loop's own
        // tick lands it exactly when the field clears.
        s.pending = c === 'red' ? 'sirrus' : 'achenar'
        s.link = TRAP_LINK[c]
        s.linkT = LINK_TICKS
        s.linkCaption = null // #9911 — the trap flies on its own voice; no held caption rides along
        s.bookOpen = null
        s.message = c === 'red'
          ? 'The cover slams — and it was not your hand. Crimson light floods up through the page, the library folds away, and the pull takes you.'
          : 'The cover slams — and it was not your hand. Cobalt light breaks across the stand, the library folds away, and you go through after him.'
        ev.push('trap', `link:${TRAP_LINK[c]}`)
        break
      }
      if (s.placed[c] === AGE_LIST.length && s.placed.red === AGE_LIST.length && s.placed.blue === AGE_LIST.length) {
        s.flags.whitePage = true
        s.message = 'Eight pages rest, red against blue. On the reading stand a WHITE page glimmers — Atrus\'s page. The pedestal slot waits.'
        ev.push('whitePage'); break
      }
      s.bookOpen = c
      s.message = BROTHER_LINES[c][Math.min(s.placed[c], BROTHER_LINES[c].length - 1)]
      ev.push('page', 'bookVoice')
      break
    }
    case 'fireplace': {
      if (!has(s, 'matchbook')) { s.message = 'Cold ash and birch logs. You have nothing to light them with.'; ev.push('blocked'); break }
      if (!has(s, 'burnedBook')) { s.flags.burnedBook = true; s.message = 'The wooden cover catches — the varnish melts away and the grain splits to show a link-panel behind the boards.'; ev.push('burn', 'link:selenitic'); s.flags.link_selenitic = true }
      else if (has(s, 'link_selenitic')) { s.node = 'selenitic'; s.turn = 0; s.linkCaption = NODES.selenitic.caption; s.link = 'selenitic'; s.linkT = LINK_TICKS; ev.push('travel', 'enter:selenitic') } // #9911 — the arrival caption waits for the rider
      break
    }
    case 'mechanicalBook': {
      s.flags.link_mechanical = true
      s.node = 'mechanical'; s.turn = 0; s.linkCaption = NODES.mechanical.caption // #9911 — the arrival caption waits for the rider
      s.link = 'mechanical'; s.linkT = LINK_TICKS
      ev.push('travel', 'link:mechanical', 'enter:mechanical')
      break
    }
    case 'safe': {
      if (has(s, 'safeOpen')) { s.node = 'stoneship'; s.turn = 0; s.linkCaption = NODES.stoneship.caption; s.link = 'stoneship'; s.linkT = LINK_TICKS; ev.push('travel', 'enter:stoneship') } // #9911 — the arrival caption waits for the rider
      else { s.panelOpen = 'safe'; s.message = `A safe: three dials, now reading ${s.safeDial.split('').join('-')}. Three numbers, and no mercy.`; ev.push('panel') }
      break
    }
    case 'shelfNote': s.message = `A note in Atrus's hand: "The lock takes three numbers — ${safeWords(s.codes.safe)}. I am sorry, my sons."`; ev.push('look'); break
    // #7937 — the island's opening mechanism: the shore's marker steles and
    // the dock forechamber's count panel. Examining a stele sets no flag —
    // the count lives in this save's codes, and the panel asks for it.
    case 'markerStele': {
      const stands = s.codes.markers.includes(spot.marker)
      s.message = stands
        ? 'A marker of grey stone, standing set against the dusk. The star carved on its face holds a faint light, the way the pier lantern does.'
        : 'A marker lying slack in the shingle, half-swallowed by the sand. The star carved on its face is dark.'
      ev.push('look')
      break
    }
    case 'forePanel': {
      if (has(s, 'markerSolved')) { s.message = 'The forechamber panel is finished — its seam holds a warm light now, the way a letter holds its reader.'; ev.push('look'); break }
      s.panelOpen = 'markers'
      s.message = 'The forechamber panel: a dial and a setter-lever under an inscription worn by an older hand. The island asks its question in stone — how many markers stand about the shore?'
      ev.push('panel')
      break
    }
    case 'pedestal': {
      if (has(s, 'whitePage')) {
        // #12619 — in the 1993 original the true ending is a journey: the white
        // page does not simply seat, it is carried to Atrus in D'ni. The slot
        // opens as a link with no title, the page rides the starfield under, and
        // the meeting lands on the tick the field clears — the #838 machinery,
        // turned from a trap into the good ending's own flight.
        s.pending = 'atrus'
        s.link = 'dni'
        s.linkT = LINK_TICKS
        s.linkCaption = null // the meeting is written by the landing tick, not held
        s.message = 'The white page seats itself — and the slot is no empty slot. Green light opens across the stone, a link with no title, and the page is drawn down into the starfield toward D\'ni. You follow it under.'
        ev.push('link:dni')
      }
      else { s.message = 'An empty slot on the pedestal, sized for a single white page.'; ev.push('look') }
      break
    }
    case 'meet': {
      // The walkable D'ni's last step — the meeting with Atrus at the dock of
      // the deep. Only from the docks, only before the ending: the journey ends
      // here, as it does in the book.
      if (s.node !== 'dniDocks' || s.ending || s.pending) { ev.push('blocked'); break }
      s.ending = 'atrus'
      s.message = 'Atrus takes the white page with both hands, older than his books, and the lamp in his other hand does not gutter. "You walked it down," he says. "Every age, every door, and you walked it down." Far above, at dawn, a boat touches the island — and Myst finally exhales.'
      ev.push('endGood')
      break
    }
    case 'takePage': {
      if (has(s, spot.gone)) return { state: s, events: [] }
      // #7967 — Cyan's carry rule: one page at a time. A full hand refuses
      // the next page — it stays pinned where it is, and the message says
      // so. Pages leave a hand only by riding home to the book that wants
      // them; `s.pages` holds only HELD pages (placement deletes them), so
      // this check is exact.
      if (Object.keys(s.pages).length > 0) {
        s.message = 'Your hands are full — a page rides to its book one at a time. Return what you carry before you lift another.'
        ev.push('blocked')
        break
      }
      s.flags[spot.gone] = true; s.pages[spot.page] = true
      s.message = `A ${spot.page.startsWith('red') ? 'RED' : 'BLUE'} page from ${spot.page.split(':')[1]} — it belongs in a book upstairs.`
      ev.push('takePage'); break
    }
    case 'takeMatch': s.flags.matchbook = true; s.message = 'A matchbook, still dry after all these years. Fire belongs in a fireplace.'; ev.push('pickup'); break
    case 'sphere': s.panelOpen = 'sphere'; s.message = `The sphere ring-dials read ${s.sphereDial.map((v) => (v < 0 ? '·' : v)).join('-')} — four rings, and the posts sing in sequence.`; ev.push('panel', `sing:${s.codes.sphere.join('')}`); break
    case 'starPanel': s.panelOpen = 'star'; s.message = `Stone dials: ${s.starDial.join('-')} points of light each. The dome above shows the true stars.`; ev.push('panel'); break
    case 'starWheel': {
      // #1014 — the wheel is no longer a monument; its three symbol rings are
      // this Age's lock, and the hub keeps the Age's way home. The spokes and
      // the notched ray (#1017) are what the hand hauls on the terrace.
      s.panelOpen = 'wheel'
      s.message = `The great stone wheel: three rings of star-symbols around a shut hub, five spokes for hauling. At the mark today: ${s.wheelDial.map((v) => WHEEL_POINTS[v]).join('-')} points. The observatory above the terrace keeps the pattern this island was carved with.`
      ev.push('panel'); break
    }
    case 'starDrum': {
      const pts = s.codes.wheel.map((v) => NUMBER_WORDS[WHEEL_POINTS[v]])
      s.message = `Three stars glow on the bronze drum — a ${pts[0]}-pointed to the left, a ${pts[1]}-pointed at the crown, a ${pts[2]}-pointed to the right. The rim reads: "Outer, middle, inner — as the sky writes itself, so turn the wheel."`
      ev.push('look'); break
    }
    case 'wheelTurn': {
      s.wheel = (s.wheel + 1) % WHEEL_SPOKES
      ev.push('wheel')
      if (s.wheel === WHEEL_BITE && !has(s, 'wheelBite')) {
        s.flags.wheelBite = true
        s.message = 'The notched ray grinds down into the housing groove and the wheel BITES. Water finds the vanes below; the falls begin to drive the axle of their own weight — and far inside the wheel-shelter something old unlatches with a sound like a held breath let go.'
        ev.push('wheelBite')
      } else if (s.wheel === 1) {
        s.message = 'You haul the spoke round a fifth of a turn. The wheel groans against its axle; the notched ray, which rested high above it, now hangs a thumb short of the groove in the housing.'
      } else if (s.wheel === 2) {
        s.message = 'A second fifth-turn. The notch nears the groove — close enough that the spray breaks over it — but there is no purchase yet, and the star slips past.'
      } else if (s.wheel === 4) {
        s.message = 'Past home and round the long way: the notch comes back up the far side, dry. Five spokes; the groove waits at the bottom for exactly one of them.'
      } else {
        s.message = has(s, 'wheelBite')
          ? 'You turn it a fifth back against the water\u2019s hand. The shelter\u2019s lock stays thrown \u2014 what the falls unlatched, the star will not relatch.'
          : 'The notched ray stands high over the axle again, and the groove below it gapes empty.'
      }
      break
    }
    case 'takeGearChan': {
      if (has(s, 'gearChannelwood')) return { state: s, events: [] }
      s.flags.gearChannelwood = true
      s.message = 'You lift a brass gear from the opened shelter — the colour of old honey, its face stamped with a five-spoke star like the great stone wheel above the falls. Two of five, it said on the tower of Mechanical. Five, to open something that should stay shut.'
      ev.push('gearTake')
      break
    }
    case 'chanFlood': {
      s.flags.chanFlood = !s.flags.chanFlood
      if (s.flags.chanFlood) {
        s.message = 'You lean the whole weight of your shoulder into the flood lever. Far down the channels a sluice gate grinds shut across the water; the stone cuts begin, slowly, to fill.'
      } else {
        s.message = 'You haul the flood lever back. The sluice opens its throat again and the channels drain, dark water running to the falls.'
      }
      ev.push('motor', 'flood'); break
    }
    case 'towerLever': s.message = 'The great lever is braced solid in its stone well. Whatever bell it once rang, no bell hangs here anymore.'; ev.push('look'); break
    case 'switchPanel': s.panelOpen = 'switches'; s.message = `Five iron switches: ${s.switches.join(' ')}. Switches here move gears elsewhere.`; ev.push('panel'); break
    case 'observatory': {
      // #10314 scout 21 — the note is PINNED beside the chart, re-readable the
      // way the 1993 dome's note and this game's own shelf note are. It is the
      // only clue that names the cabin safe; a one-shot reading lost it.
      const first = !has(s, 'obsNote')
      if (first) s.flags.obsNote = true
      s.message = first
        ? 'Inside the observatory, a chart and a note: "TRAPPED!!! — my father cannot hear us. Search the wood cabin — the safe holds the sea-world\'s book."'
        : 'The observatory dome tracks a sun that never sets on this grey sea. The note still pinned beside the chart reads: "TRAPPED!!! — my father cannot hear us. Search the wood cabin — the safe holds the sea-world\'s book."'
      ev.push('look')
      break
    }
    // ---- THE ROCKET (#1010): the Amatem note opens the seam; the ride opens ----
    case 'rocketDoor': {
      if (has(s, 'rocketOpen')) { s.node = 'rocketSilo'; s.turn = 0; s.message = NODES.rocketSilo.caption; ev.push('travel', 'enter:rocketSilo'); break }
      s.flags.rocketOpen = true
      s.message = 'You press the folded observatory note against the reader-plate. Water hisses aside the seam; something old and patient unlatches, and the metal door swings inward on a breath of cold, dry air.'
      ev.push('rocketOpen'); break
    }
    case 'boardRocket': {
      if (s.ride) { s.message = 'You are already astride the saddle.'; ev.push('blocked'); break }
      s.ride = 'seated'; s.rideT = 0
      s.message = 'You swing a leg over the saddle. It fits you like it was cast for you — and under your right hand, under a hinged guard, a single switch waits.'
      ev.push('straddle'); break
    }
    case 'igniteRocket': {
      if (s.ride !== 'seated') { s.message = 'The ignition switch sits under the saddle-guard — it means nothing to anybody not sitting on the rocket.'; ev.push('blocked'); break }
      s.ride = 'ignite'; s.rideT = 0
      s.message = 'You lift the guard and throw the switch. Below you the fuel lines wake with a deepening shudder; the porthole glows, and the whole silo starts to hum like a struck bell.'
      ev.push('ignite'); break
    }
    case 'soundBook': {
      s.panelOpen = 'soundbook'
      s.message = 'A tree-stump book of six painted pages — each stone of the sounding path, biggest to smallest. Touch a page and the stone answers.'
      ev.push('panel', 'soundbook'); break
    }
    case 'mechCall': {
      s.flags.mechCarDown = !s.flags.mechCarDown
      s.message = s.flags.mechCarDown
        ? 'The lever groans over. Somewhere above you the cage shudders and sinks down its rails, cables singing.'
        : 'You shove the call lever back the other way; the cables go taut and the cage climbs empty to the gantry.'
      ev.push('motor', 'flood'); break
    }
    case 'cageRaise': {
      if (s.flags.mechCageTop) { s.message = 'The cage is already at the top of its rails.'; ev.push('blocked'); break }
      s.flags.mechCageTop = true; s.flags.mechCarDown = false; s.node = 'mechTop'; s.turn = 0
      s.message = NODES.mechTop.caption
      ev.push('motor', 'travel', 'enter:mechTop'); break
    }
    case 'cageDescend': {
      if (!s.flags.mechCageTop) { s.message = 'You pull the chain and nothing answers — the cage is already on the deck.'; ev.push('blocked'); break }
      s.flags.mechCageTop = false; s.flags.mechCarDown = true
      s.message = 'The brake hisses; the deck drops under your feet as the cage slides down the tower face.'
      ev.push('motor', 'flood'); break
    }
    case 'cageOut': {
      if (s.flags.mechCageTop) { s.node = 'mechTop'; s.turn = 0; s.message = NODES.mechTop.caption; ev.push('travel', 'enter:mechTop') }
      else { s.node = 'mechanical'; s.turn = 0; s.message = NODES.mechanical.caption; ev.push('travel', 'enter:mechanical') }
      break
    }
    case 'mechSendDown': {
      if (s.flags.mechCarDown) { s.message = 'The cage is already down at the landing, swaying on its cables.'; ev.push('blocked'); break }
      s.flags.mechCarDown = true
      s.message = 'You throw the send-down lever; the cage glides off the gantry and the door slot stands clear.'
      ev.push('motor', 'flood'); break
    }
    case 'mechDoorBtn': {
      if (!s.flags.mechCarDown) { s.message = 'The release button sinks and clicks — but the bronze cage is jammed in the door slot. Nothing moves but the cage.'; ev.push('blocked'); break }
      s.flags.mechDoorOpen = true
      s.message = 'The button sinks home. Bolts retract in sequence, and the steel door swings inward on counterweights.'
      ev.push('clank'); break
    }
    case 'cageBoardTop': {
      if (s.flags.mechCarDown) { s.message = 'The cage waits at the bottom of the shaft, twenty metres below the gantry.'; ev.push('blocked'); break }
      s.flags.mechCageTop = true; s.node = 'mechCar'; s.turn = 0
      s.message = NODES.mechCar.caption
      ev.push('travel', 'enter:mechCar'); break
    }
    case 'stepPlateD': {
      s.flags.mechPlateD = !s.flags.mechPlateD
      if (s.flags.mechPlateD) { if (!s.flags.mechLatchD) s.flags.mechDoorOpen = true; s.message = 'You stand on the door plate. Cables tighten overhead; the steel door grinds open — but only while your weight holds the iron down.' }
      else { if (!s.flags.mechLatchD) s.flags.mechDoorOpen = false; s.message = s.flags.mechLatchD ? 'You step off the plate — the latch holds it for you. The door stays open.' : 'You shift your weight off the plate and the door begins to swing shut.' }
      ev.push('plate'); break
    }
    case 'stepPlateE': {
      s.flags.mechPlateE = !s.flags.mechPlateE
      if (s.flags.mechPlateE) { if (!s.flags.mechLatchE) s.flags.mechCarDown = false; s.message = 'You press the shaft plate. Far below, the cage jumps onto the lift cable and rises to the gantry.' }
      else { if (!s.flags.mechLatchE) s.flags.mechCarDown = true; s.message = s.flags.mechLatchE ? 'You step off the shaft plate — the latch holds; the cage stays called.' : 'You leave the shaft plate and the cage sinks back to the landing below.' }
      ev.push('motor', 'flood'); break
    }
    case 'mechLatch': {
      if (s.flags.mechPlateD && !s.flags.mechLatchD) { s.flags.mechLatchD = true; s.message = 'CLACK. The latch lever bites. Whatever the door plate is doing, it will keep doing it now — your feet are free.'; ev.push('latch') }
      else if (s.flags.mechPlateE && !s.flags.mechLatchE) { s.flags.mechLatchE = true; s.message = 'CLACK. The latch bites again. The cage stays called even off the plate.'; ev.push('latch') }
      else { s.message = 'The latch lever hunts for a pressed plate to hold and finds none — it works only on iron that is already down.'; ev.push('blocked') }
      break
    }
    case 'spectator': {
      s.flags.spectatorSeen = true; s.panelOpen = 'spectator'
      const known = AGE_LIST.filter((a) => has(s, `link_${a}`))
      const sealedN = AGE_LIST.length - known.length
      s.message = 'The SPECTATOR: a glass sphere full of slow-turning light. Four lenses swim inside it — a world of green rings, a grey and glassy sea, a forge of iron and fire, a world of waterfalls.' + (known.length ? ` ${known.length} of four are clear to you now: ${known.map((a) => a.toUpperCase()).join(', ')}.${sealedN ? ` The rest churn grey, sealed until you walk them.` : ''}` : ' Ages, all of them — worlds inside books, and every lens still clouded.')
      ev.push('panel', 'spectator')
      // #1027 — a lens that thaws for the first time sings its own colour note,
      // so the "picture arrives" moment lands. First time only, per save: a
      // returning glance is silent. Sealed lenses never sing.
      for (const a of known) { const k = `sawThaw_${a}`; if (!has(s, k)) { s.flags[k] = true; ev.push(`thaw:${a}`) } }
      break
    }
    case 'takeGearShip': {
      // #838 item 9 — the ridge dome turns on a brass drive-gear. The chart says
      // who bolted it there; the hand comes after the note, not before.
      if (has(s, gearFlag('stoneship'))) return { state: s, events: [] }
      s.flags[gearFlag('stoneship')] = true
      s.message = 'You haul the drive-gear off the dome\u2019s axle — brass the colour of old honey, stamped with a wave and a ship\u2019s wheel. The dome stops mid-sweep, its sun left hanging. Three of five, it said on the tower of Mechanical. Five, to open something that should stay shut.'
      ev.push('gearTake'); break
    }
    case 'takeGearMech': {
      // #838 item 9 — the lid the switch chain unlatches is not a page alcove.
      // It is the tower\u2019s own gear, still warm from the drive it came off.
      if (has(s, gearFlag('mechanical'))) return { state: s, events: [] }
      s.flags[gearFlag('mechanical')] = true
      s.message = 'Behind the lid the switches unsealed sits the tower\u2019s own gear, brass the colour of old honey, stamped with three meshed cogs. It is still warm. Four of five, it said on the tower of Mechanical. Five, to open something that should stay shut.'
      ev.push('gearTake'); break
    }
    case 'gearWall': {
      s.panelOpen = 'gears'
      const n = seatedCount(s)
      s.message = `Five brass slots in the tower's wall, each stamped with a sigil \u2014 ${GEARS.map((g) => g.sigil).join(', ')}. ${n} of five ride the drive now.${has(s, 'nicheOpen') ? ' The niche behind them stands open, and the air off it is cold.' : ' Behind the bronze, something counts to five.'}`
      ev.push('panel'); break
    }
    case 'nicheBook': {
      s.flags.nicheRead = true
      s.message = 'One book, sealed in wax the colour of old honey: a Descriptive book of MYST itself — the island\u2019s own copy, the one Atrus dared not destroy and dared not read. You break the seal and open the page — and the island does not fold. You cannot link to where you already stand. That is what five gears were shut for.'
      ev.push('look', 'nicheRead'); break
    }
    // ---- SELENITIC: the sounding path, the sun-and-moon throne, the gear ----
    case 'toneStone': {
      const i = spot.tone
      if (i === s.selStone) {
        s.selStone = i + 1
        ev.push(`stone:${i}`)
        if (s.selStone === STONE_SIZES) {
          s.flags.selPath = true
          s.message = 'The last stone rings out clear and high — and the whole corridor of rock answers. Deep in the cliff face a gate grinds open, tooth against tooth.'
          ev.push('gateOpen')
        } else {
          s.message = `A pure tone, ${i + 1} of ${STONE_SIZES}. The stone sinks a finger's width and stays. ${STONE_SIZES - i - 1} to go — and the pitch climbs as you cross.`
        }
      } else {
        s.selStone = 0
        s.message = 'A sour buzz crawls across the field — wrong stone, or wrong order. The path falls silent, and every stone rises back to the dirt to start again.'
        ev.push('buzz')
      }
      break
    }
    case 'selChair': {
      s.selChair = (s.selChair + 1) % 8
      ev.push('swivel')
      if (s.selChair === SUN_MOON && !has(s, 'selAlign')) {
        s.flags.selAlign = true
        s.message = 'The chair locks into its detent. Through the window arch: the moon at the left jamb, the low sun at the right — sun AND moon, in one frame of stone. Something vast shifts inside the mountain; a door you have not seen opens above the terraces.'
        ev.push('alignOpen')
      } else if (s.selChair === SUN_MOON) {
        s.message = 'Sun and moon again, framed together in the arch. The mountain has already opened for that sight.'
      } else if (s.selChair === 2) {
        s.message = 'You swivel the throne. The window takes the low sun full-on — gold on the green rock — but the moon has swung out of the arch. Only one light in the frame.'
      } else {
        s.message = 'You swivel the throne. The great moon hangs in the arch, fat and cratered — but the arch wants the sun beside it, and the sun is somewhere else.'
      }
      break
    }
    case 'takeGear': {
      if (has(s, 'gearSelenitic')) return { state: s, events: [] }
      s.flags.gearSelenitic = true
      s.message = 'You lift the GEAR from its slot — brass the colour of old honey, stamped with the sun-and-moon sigil of this Age. One of five, it said on the tower of Mechanical. Five, to open something that should stay shut.'
      ev.push('gearTake'); break
    }
    case 'throneCarving': s.message = 'A plaque carved above the window arch: "When sun and moon share the arch, the mountain opens." Below it, eight notches are worn into the floor around the throne.'; ev.push('look'); break
    case 'lookMoon': s.message = 'The moon of SELENITIC: close enough to count its craters, green-white on a sky the colour of deep water. It does not move — nothing here does, except the light.'; ev.push('look'); break
    default: break
  }
  return { state: s, events: ev }
}

export function isWin(st) { return st.ending === 'atrus' }
// #13229 — the card's key law, pure (mystcheck pins it). An open card (panel
// or book) takes Space/Enter as: press the focused control, or close when
// nothing is focused. The press half is the law that failed on the phone:
// #11798 delegated it to the browser ("the focused button activates itself"),
// but the pad rides synthetic KeyboardEvents (#3108 code identity) and no
// browser runs activation behavior on an untrusted event — so a synthetic
// Space/Enter on a focused control must press it by hand, while a trusted key
// keeps the browser's own activation (never both — a double press). Arrows
// and every other key are not the press branch (null): they walk the card's
// focus or do nothing, and Escape is the handler's own close before this law.
export function cardKeyPress({ code, key, isTrusted, focusedIndex }) {
  if (code !== 'Space' && key !== 'Enter') return null
  if (focusedIndex >= 0) return isTrusted ? 'native' : 'press'
  return 'close'
}
export function pagesTotal(st) { return Object.keys(st.pages).length }
// #1024 — which ages the SPECTATOR is showing as live visions: a lens thaws
// when its age's link is discovered (`link_<age>`), sealed before that.
export function spectatorViews(s) {
  return AGE_LIST.map((a) => ({ age: a, unlocked: has(s, `link_${a}`) }))
}

// #838 item 7 — the dome's two portraits. Corruption heals two tears for every
// page returned to the right book (the visual twin of the message-clearing law
// the books already run); at 4/4 the face resolves. Pure: reads only s.placed.
// The portraits are scenery — they free nobody, and the white page's law is
// untouched.
export function portraitViews(s) {
  return [
    { who: 'sirrus', book: 'red', placed: Math.max(0, Math.min(AGE_LIST.length, s.placed.red | 0)) },
    { who: 'achenar', book: 'blue', placed: Math.max(0, Math.min(AGE_LIST.length, s.placed.blue | 0)) },
  ]
}
export function currentSpots(st) {
  const n = NODES[st.node]
  return n.spots
    .filter((x) => !(x.gone && has(st, x.gone)))
    .map((x) => ({ ...x, locked: !!(x.need && !has(st, x.need)) }))
}

// Deterministic solve order used by the harness and the attract autopilot.
// Codes come from the live save (#1005): the script solves whatever island
// the seed stamped, not the one from some other save's walkthrough.
// #7967 — the carry rule shapes the route: a page rides to its book one at a
// time, and book clicks resolve on the library, so every take now round-trips
// — take, fly home, place, fly back out. Channelwood runs its flood and
// star-wheel BEFORE the first take, because both of its exits need wheelOpen.
export function solveScript(codes) {
  if (!codes) throw new Error('solveScript needs the save codes (state.codes)')
  const S = (t, extra = {}) => ({ t, ...extra })
  return [
    // #7937 — the island's opening mechanism: walk the shore, examine the seven
    // markers, count the ones that stand, set the count on the forechamber
    // panel — Atrus's first message — then the proven route as it was.
    S('click', { id: 'marker0' }), S('click', { id: 'marker1' }),
    S('move', { id: 'dockBeach' }),
    S('click', { id: 'marker2' }), S('click', { id: 'marker3' }),
    S('move', { id: 'toBoat' }),
    S('click', { id: 'marker4' }), S('click', { id: 'marker5' }), S('click', { id: 'marker6' }),
    S('move', { id: 'backPath' }), S('move', { id: 'backDock' }),
    S('click', { id: 'forePanel' }),
    S('dial', { pad: 'markers', i: 0, v: codes.markers.length }),
    S('markersSet'),
    S('move', { id: 'dockBeach' }), S('move', { id: 'toLanding' }),
    S('click', { id: 'palmIllusion' }), S('move', { id: 'toStairs' }),
    S('move', { id: 'towerDoor' }), S('move', { id: 'towerClimb' }),
    S('click', { id: 'mechanicalBook' }),
    S('click', { id: 'matchbook' }),
    // MECHANICAL — the blue page first: lift it with an empty hand, ride home,
    // set it in the blue book, and climb back out for the red one.
    S('click', { id: 'pageMechanicalBlue' }),
    S('move', { id: 'retMechanical' }),
    S('click', { id: 'blueBook' }), S('closeBook'),
    S('move', { id: 'outLibrary' }),
    S('move', { id: 'towerDoor' }), S('move', { id: 'towerClimb' }),
    S('click', { id: 'mechanicalBook' }),
    S('move', { id: 'toTowerWalk' }),
    S('toggle', { i: 0 }), S('toggle', { i: 3 }),
    S('click', { id: 'mechCall' }),
    S('move', { id: 'boardCar' }),
    S('click', { id: 'cageRaise' }),
    S('click', { id: 'pageMechanicalRed' }),
    S('click', { id: 'mechSendDown' }), S('click', { id: 'mechDoorBtn' }),
    S('move', { id: 'enterRoom' }),
    S('click', { id: 'spectator' }), S('closePanel'),
    S('click', { id: 'stepPlateD' }), S('click', { id: 'mechLatch' }), S('click', { id: 'stepPlateD' }),
    S('click', { id: 'stepPlateE' }), S('click', { id: 'mechLatch' }), S('click', { id: 'stepPlateE' }),
    S('move', { id: 'exitRoom' }),
    S('click', { id: 'cageBoardTop' }), S('click', { id: 'cageDescend' }), S('click', { id: 'cageOut' }),
    // the red page rides home the same way: the cage lands, the panel flies.
    S('move', { id: 'retMechanical' }),
    S('click', { id: 'redBook' }), S('closeBook'),
    // SELENITIC — burn the book and take the red page; the fireplace is
    // burned now, so every later flight home is one click.
    S('click', { id: 'fireplace' }), S('click', { id: 'fireplace' }),
    S('click', { id: 'pageSeleniticRed' }),
    S('move', { id: 'retSelenitic' }),
    S('click', { id: 'redBook' }), S('closeBook'),
    S('click', { id: 'fireplace' }),
    S('click', { id: 'pageSeleniticBlue' }),
    S('move', { id: 'retSelenitic' }),
    S('click', { id: 'blueBook' }), S('closeBook'),
    S('click', { id: 'fireplace' }),
    // the sphere, the sounding path, the throne, the gear — one walk.
    S('click', { id: 'sphere' }), S('dial', { pad: 'sphere', i: 0, step: codes.sphere[0] }), S('dial', { pad: 'sphere', i: 1, step: codes.sphere[1] }), S('dial', { pad: 'sphere', i: 2, step: codes.sphere[2] }), S('dial', { pad: 'sphere', i: 3, step: codes.sphere[3] }), S('closePanel'),
    S('move', { id: 'toSelSound' }),
    ...[0, 1, 2, 3, 4, 5].map((i) => S('click', { id: `stone${i}` })),
    S('move', { id: 'toSelThrone' }),
    ...Array.from({ length: SUN_MOON }, () => S('click', { id: 'selChair' })),
    S('move', { id: 'toSelGate' }),
    S('move', { id: 'upTop' }),
    S('click', { id: 'takeGear' }),
    S('move', { id: 'downGate' }), S('move', { id: 'backThrone' }), S('move', { id: 'backSelSound' }), S('move', { id: 'backSel' }),
    S('move', { id: 'retSelenitic' }),
    S('click', { id: 'ladderDown' }),
    // CAVE — the star panel opens Channelwood; the flood and the wheel run
    // before the first take, because both doors home need wheelOpen.
    S('click', { id: 'starPanel' }), ...codes.star.map((v, i) => S('dial', { pad: 'star', i, step: v })), S('closePanel'),
    S('move', { id: 'channelwoodDoor' }),
    S('move', { id: 'toChanChannels' }),
    S('click', { id: 'chanFlood' }),
    S('move', { id: 'boardRaft' }),
    ...Array.from({ length: WHEEL_BITE }, () => S('click', { id: 'wheelTurn' })),
    S('click', { id: 'gearChan' }),
    S('move', { id: 'toChanObs' }),
    S('click', { id: 'starDrum' }),
    S('move', { id: 'retWheel' }),
    S('click', { id: 'starWheel' }),
    ...codes.wheel.map((v, i) => S('dial', { pad: 'wheel', i, v })),
    S('closePanel'),
    S('click', { id: 'pageChannelwoodRed' }),
    S('move', { id: 'hubBook' }),
    S('move', { id: 'ladderUp' }),
    S('click', { id: 'redBook' }), S('closeBook'),
    S('move', { id: 'ladderDown' }),
    S('move', { id: 'channelwoodDoor' }),
    S('move', { id: 'toChanChannels' }),
    S('click', { id: 'pageChannelwoodBlue' }),
    S('move', { id: 'retChanChannels' }),
    S('move', { id: 'retChannelwood' }),
    S('move', { id: 'ladderUp' }),
    S('click', { id: 'blueBook' }), S('closeBook'),
    // CABIN / SHIP — the safe, the ridge note, both pages, both books.
    S('move', { id: 'outLibrary' }), S('move', { id: 'cabinDoor' }),
    S('click', { id: 'cabinShelf' }), S('click', { id: 'safe' }),
    ...codes.safe.split('').map((v, i) => S('dial', { pad: 'safe', i, step: Number(v) })),
    S('click', { id: 'safe' }),
    S('move', { id: 'toShipDeck' }),
    S('move', { id: 'toObservatory' }),
    S('click', { id: 'observatory' }),
    S('move', { id: 'retStoneObs' }),
    S('move', { id: 'retStoneDeck' }),
    S('click', { id: 'pageStoneshipRed' }),
    S('move', { id: 'retStoneship' }),
    S('click', { id: 'redBook' }), S('closeBook'),
    S('move', { id: 'outLibrary' }), S('move', { id: 'cabinDoor' }),
    S('click', { id: 'safe' }),
    S('click', { id: 'pageStoneshipBlue' }),
    S('move', { id: 'retStoneship' }),
    S('click', { id: 'blueBook' }), S('closeBook'),
    S('click', { id: 'pedestal' }),
  ]
}

// #12619 — the good ending flies: the pedestal parks the meeting in `pending`
// and the starfield carries it. Drain a flight the way the loop's own tick
// would — bounded, so a flight that never lands fails the next assertion
// instead of spinning forever (the #838 corpse law, applied to the good end).
export function drainFlight(s) {
  for (let i = 0; i < LINK_TICKS + 4 && (s.pending || s.link); i++) {
    s = dispatch(s, { t: 'tick' }).state
  }
  // The good flight lands ON D'NI (the landing tick sets the node); the proven
  // route completes itself with the meeting — the solver's win assertion is
  // still "the player met Atrus", one act later than #12619 made it. The
  // meeting is the atruss spot's own act, so it is taken as the click it is.
  if (s.node === 'dniDocks' && !s.ending && !s.pending) s = dispatch(s, { t: 'click', id: 'atruss' }).state
  return s
}

export function runSolver(start = freshState()) {
  let s = start
  for (const a of solveScript(s.codes)) {
    const r = dispatch(s, a)
    s = r.state
  }
  return drainFlight(s)
}

// #1624 WATCH — resume the proven route from wherever the player stands.
// Walk solveScript from the seed's fresh state and find the FIRST prefix whose
// canonical state equals the player's; replaying the suffix from an identical
// state re-enacts exactly what the fresh run did, so the resume is provably the
// same proven route, from the player's position, at the sim's real speed.
// Volatile view fields (clock, message text, in-flight turn/link/ride) are not
// progress and are ignored; no junction match means the player is off the
// proven line — the honest answer there is "no guide yet", never a fake demo.
export function watchResume(st) {
  if (st.ending || st.pending) return null
  const KEYS = ['seed', 'codes', 'node', 'flags', 'pages', 'placed', 'gearsSeated', 'safeDial', 'markerDial',
    'sphereDial', 'starDial', 'wheel', 'wheelDial', 'switches', 'selStone', 'selChair',
    'ending', 'pending', 'bookOpen', 'panelOpen']
  const canon = (s) => JSON.stringify(KEYS.map((k) => s[k]))
  const full = solveScript(st.codes)
  const target = canon(st)
  let s = freshState(st.seed)
  for (let i = 0; i <= full.length; i++) {
    if (canon(s) === target) return { suffix: full.slice(i) }
    if (i === full.length) break
    s = dispatch(s, full[i]).state
  }
  // The proven route ends with the flight; the meeting is the step after it.
  // A player standing in D'ni — landed, unmet — matches the drained route, and
  // the suffix that completes it is the click that meets Atrus.
  if (canon(drainFlight(s)) === target) return { suffix: [{ t: 'click', id: 'atruss' }] }
  return null
}
