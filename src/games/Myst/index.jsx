// MYST — Cyan, 1993. A first-person, node-to-node adventure: every view is a
// still, richly rendered scene; click (or tap) hot spots to move and act, the
// arrow keys step and turn. The island is the spec: the library with Sirrus's
// red book and Achenar's blue, the locked safe, the fireplace that burns the
// wooden book, the clock tower behind the palm illusion, the star panel that
// opens Channelwood, four Ages each hiding a red and a blue page, and three
// endings. All art and audio generated in code; the sea, fire, gears,
// illusions and starlight never stop moving. Four endings: Atrus, the two
// brothers — and the rocket, if you find the note that opens its seam.

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import AttractMessage from '../../components/AttractMessage'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { containMap } from '../../utils/fitCanvas'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { NODES, AGE_LIST, viewSpots } from './nodes.js'
import { gearRows, AGE_KEYS, agesFound } from './gears.js'
import { freshState, dispatch, runSolver, solveScript, watchResume, RIDE, WHEEL_POINTS, WHEEL_RINGS, WHEEL_NOTCH, spectatorViews, portraitViews, carriedItems, cardKeyPress } from './state.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, NO_GUIDE, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { notebookSeed, storeSeed, loadSeed } from './codes.js'
import { loadExpedition, storeExpedition } from './save.js'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { MESSAGES, PRESS } from './attract.js'
import { buildWorld, atmosphere, updateTrueStars, updateWheel, updateMarkers, updateLinkStones } from './scene.js'
import { buildBookScene } from './bookScene.js'
import { drawVision, drawPortrait } from './visions.js'
import { shipFloat, SHIP_ROCK } from './sea.js'
import { drawLink, linkEnvelope, LINK_TICKS, LINK_PALETTE } from './link.js'
import { panelSkin, PANEL_FRAME } from './panelart.js'
import { sfx, sfxTone, ambience, ageBed, placeBed } from './sound.js'
import { singTicks } from './soundplan.js'
import { stormFlash, STORM } from './storm.js'
import { STONE_VIEWS, GULLS, gullCry } from './stone.js'
import { ISLE_CRY_VIEWS, ISLE_GULLS, isleCry } from './isle.js'

const VW = 960, VH = 540
const SIM_MS = 1000 / 60
const NODE_IDS = Object.keys(NODES)
const NODE_IX = Object.fromEntries(NODE_IDS.map((id, i) => [id, i]))
const GAP = 4000
const SILO_FOG = new THREE.Color(0x241a28)
const SPACE_FOG = new THREE.Color(0x05050f)
const ATTRACT_WALK = ['dockBeach', 'toLanding', 'toStairs', 'libraryDoor', 'outLibrary', 'backLanding', 'backCliff', 'backDock']
const attractSpots = () => ATTRACT_WALK

// #9251 item 2 — the carried-items readout: the flags already exist, this only
// names them. Brass rides as ⚙ + the age it was stamped for; the rest are the
// hand's spent-when-used things. No new chrome — the band already spoke for
// held pages (#7967); it now speaks for the rest of the hand too.
const CARRY_LABEL = { matchbook: 'MATCHBOOK', obsNote: 'CHART', whitePage: 'WHITE PAGE' }
const CARRY_TONE = { matchbook: 'text-orange-300/90', obsNote: 'text-sky-300/90', whitePage: 'text-zinc-100' }

const MystGame = () => {
  const stageRef = useRef(null)
  const [screen, setScreen] = useState('attract')
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState(() => ({ message: '', caption: '', pages: {}, placed: { red: 0, blue: 0 }, panel: null, book: null, ending: null, links: {} }))
  const [singRing, setSingRing] = useState(-1)
  const singRingRef = useRef(-1)
  const visionRefs = useRef({})
  const portraitRefs = useRef({})
  const lensNowRef = useRef(null) // #10326 item 1 — paints the lenses the moment the panel mounts
  const attractRefs = useRef({})
  const linkRef = useRef(null)
  const screenRef = useRef('attract')
  const pausedRef = useRef(false)
  // #7896 item 3: touch has no hover — a press shows the spot's label as a
  // pre-tap cue, a drag slides it between spots, the release commits.
  const [hoverSpot, setHoverSpot] = useState(null)
  const hoverRef = useRef(null)
  const touchRef = useRef(null)
  // #11715 — the spots pointer taps landed on mid-flight, buffered in tap
  // order for the landing branch to fire as the linking field clears.
  const queuedTapRef = useRef([])
  // #9335 — the focus ring's in-scene anchor: the frame loop writes its
  // transform every frame while the keyboard focus is set.
  const focusMarkRef = useRef(null)
  // #1624 WATCH: the island plays itself on solveScript's proven route.
  const watchingRef = useRef(false)
  const [watching, setWatching] = useState(false)
  const [watchToast, setWatchToast] = useState(null)
  const watchRef = useRef({ seq: null, i: 0, wait: 0, pending: false, budget: 0 })
  const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
  // #8906 — the title and the ending answer taps like keys. The canvas already
  // starts/restarts on a pointer that reaches it, but these two overlays sit
  // over it and swallow the tap, so a phone (no keys for "PRESS ANY KEY") had
  // no door into the island except the WATCH pill, and a reached fate could
  // not be relinked by touch. The overlays re-dispatch the same synthetic
  // keydown the WATCH pill uses, so the tested key path runs: onKeyDown takes
  // attract -> any key, ending -> Space/Enter.
  const tapToStart = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }))
  const ctl = useRef(null)
  const syncHud = (s) => setHud({ message: s.message, caption: NODES[s.node].caption, pages: { ...s.pages }, placed: { ...s.placed }, panel: s.panelOpen, book: s.bookOpen, ending: s.ending, links: Object.fromEntries(AGE_LIST.map((a) => [a, !!s.flags[`link_${a}`]])), visions: spectatorViews(s), sphere: [...s.sphereDial], star: [...s.starDial], wheel: [...s.wheelDial], switches: [...s.switches], gears: gearRows(s), carry: carriedItems(s), dial: s.safeDial, markerDial: s.markerDial, link: s.link, portraits: portraitViews(s) })

  // #11752 gap 1 — the shared rotate toast (src/components/RotateHint.jsx)
  // lands mid-screen, ON an open panel or brother's book card on a phone.
  // Publish the convention attribute while a modal surface is open (panel,
  // book, or an ending card); the toast holds off until it closes.
  useEffect(() => {
    const open = !!(hud.panel || hud.book || hud.ending)
    if (open) document.documentElement.dataset.modalSurface = '1'
    else delete document.documentElement.dataset.modalSurface
    return () => { delete document.documentElement.dataset.modalSurface }
  }, [hud.panel, hud.book, hud.ending])

  useEffect(() => {
    const wrap = stageRef.current
    if (!wrap) return undefined
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(VW, VH, false)
    renderer.setPixelRatio(1)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.22
    const canvas = renderer.domElement
    canvas.dataset.mystStage = '1'
    canvas.id = 'myst-stage'
    canvas.className = 'block w-full h-full object-contain'
    canvas.style.touchAction = 'none'
    wrap.appendChild(canvas)
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x0a0a12, 60, 700)
    const camera = new THREE.PerspectiveCamera(72, VW / VH, 0.1, 2000)
    scene.add(new THREE.HemisphereLight(0xcfd8e8, 0x2a2418, 1.05))
    const sun = new THREE.DirectionalLight(0xffe8c8, 1.1)
    sun.position.set(-38, 54, -26) // rest pose of the yaw-aware key light (#5429, see SUN_OFF)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = -36; sun.shadow.camera.right = 36
    sun.shadow.camera.top = 36; sun.shadow.camera.bottom = -36
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 200
    sun.shadow.bias = -0.0007
    scene.add(sun); scene.add(sun.target)
    // #5429 — the key light rides over the player's shoulder. The old fixed
    // world offset (-38, 54, +26) sat IN FRONT of the view at every node, so
    // the facades the player looks at saw N·L < 0: zero direct sun, only the
    // dim hemisphere fill on dark stone (measured ≈31/255 — the near-black
    // architecture of the art pass). SUN_OFF is now camera-local (right, up,
    // BEHIND the look direction) and rotated by the node's yaw in placeSun,
    // so every node sun-lights the facades it shows.
    const SUN_OFF = new THREE.Vector3(38, 54, 26) // camera-local: right, up, behind
    const SUN_UP = new THREE.Vector3(0, 1, 0)
    const _sunOff = new THREE.Vector3()
    const placeSun = (id) => {
      const yaw = Math.PI + THREE.MathUtils.degToRad(NODES[id || gs.node].yaw)
      _sunOff.copy(SUN_OFF).applyAxisAngle(SUN_UP, yaw)
      sun.position.copy(camera.position).add(_sunOff)
      sun.target.position.copy(camera.position)
    }
    const STORM_COL = new THREE.Color(STORM.color[0], STORM.color[1], STORM.color[2])

    const { root, hot, anim, mech } = buildWorld(NODE_IDS)
    scene.add(root)

    // #11978 — the Book of Myst opening act: the book has its own scene,
    // camera and two hot meshes, so the island rig never learns it exists.
    // While gs.bookStage is set ('closed'/'open'), the frame loop renders the
    // book instead of the island; the touch that ends the act fades to black
    // (bookFlight) and lands on the dock underneath.
    const book = buildBookScene()
    let bookFlight = false

    // #1473: the URL pin arrives through the shared contract (seedFromQuery is
    // the same integer parser codes.js used); no pin = a fresh random island.
    // #7193 — with no pin, the attract rides the island the notebook remembers
    // (a valid expedition's own seed when it matches), so the tour and the
    // resumed expedition are the same place; the pin still beats the notebook.
    const mountPin = seedFromQuery()
    const mountSaved = mountPin == null ? loadExpedition() : null
    const mountSeed = mountPin != null ? mountPin
      : (mountSaved && mountSaved.seed === notebookSeed() ? mountSaved.seed : notebookSeed())
    let gs = freshState(mountSeed)
    let seedStamp = -1
    const syncStars = () => { if (gs.seed !== seedStamp) { seedStamp = gs.seed; updateTrueStars(root, gs.codes.star); updateWheel(root, gs.codes.wheel); updateMarkers(root, gs.codes.markers) } }
    syncStars()
    // round-32 scout — the cabin shelf's link stones ride the save the way the
    // steles ride the seed: stamp-gated on the found-Age count, so a frame
    // never pays for a traverse it does not need and a gate opening lights its
    // stone on the next frame even while the player stands at the shelf.
    let linkStamp = -1
    const syncLinkStones = () => {
      const found = agesFound(gs)
      if (found.length !== linkStamp) { linkStamp = found.length; updateLinkStones(root, found) }
    }
    syncLinkStones()
    const toneBulbs = []
    root.traverse((o) => { if (o.userData && o.userData.tone != null && o.material) toneBulbs.push(o) })
    let sing = null
    // #838 item 8 — storm lighting: the per-Age sun/fog rest values (from
    // atmosphere) so the flash rides ON TOP and the calm between strikes returns
    // them exactly; thunder is scheduled off the sim clock, never a timer.
    let sunBaseI = 1.1, stormPrev = 0, stormAt = 0
    const gullPrev = [0, 0, 0] // #838 item 15 — per-bird cry edges on the sim clock
    const isleCryPrev = [0, 0, 0] // #838 item 16 — the island ring's own cry edges
    const fogBase = new THREE.Color()
    let raf = 0, last = 0, acc = 0, wt = 0, playTick = 0
    let lensRaf = 0, lensLast = 0, lensT = 0 // #10326 item 1 — the lens chain's own clock
    let fade = 1, fadeDir = -1
    let attractIx = 0, attractT = 0, hudStamp = -1
    let lastSaved = null, lastSaveWt = -9 // #7193 — the throttled expedition write
    let lookYaw = 0
    let shipRocked = false // #9028 — did the quarterdeck heel write rotation.z? Reading
    // rotation.z back as "is the camera rolled" misfires on pitched nodes: their
    // synced euler carries z=π, and zeroing it rolls the view 180° about its own
    // forward axis (same fwd, up flipped). The flag is the honest state.

    // #round-17 scout — the sky dome the ride darkens. Cached on first ride
    // tick and dropped by gotoNode, so a rebuild never darkens a stale dome.
    let rideSkyDome = null
    const gotoNode = (id) => {
      const i = NODE_IX[id]
      camera.position.set(i * GAP + NODES[id].pos[0], NODES[id].pos[1], NODES[id].pos[2])
      placeSun(id)
      const at = atmosphere(id)
      scene.fog.color.set(at.fog.color); scene.fog.near = at.fog.near; scene.fog.far = at.fog.far
      sun.color.set(at.sun.color); sun.intensity = at.sun.i
      sunBaseI = at.sun.i; fogBase.set(at.fog.color)
      // #round-17 scout — put any ride-darkened sky back and drop the cache:
      // a ride cut short (restart mid-ascent) must not carry its night over.
      if (rideSkyDome) rideSkyDome.material.color.setScalar(1)
      rideSkyDome = null
    }
    const aim = () => {
      const n = NODES[gs.node]
      const yaw = Math.PI + THREE.MathUtils.degToRad(n.yaw + gs.turn * 90 + lookYaw)
      camera.rotation.set(0.02, yaw, 0)
      // #9028 — per-node vertical aim. rotateX is applied AFTER the euler set,
      // and at every yaw a positive rotateX tilts the view UP, so a node that
      // stands on something worth looking at (mechCar: the grate underfoot)
      // carries a negative pitch here. The view probe mirrors this.
      if (n.pitch) camera.rotateX(n.pitch)
      shipRocked = false // #9028 — aim owns the orientation; the heel's undo must not fire after it
    }
    gotoNode(gs.node); aim()

    const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c) }
    // saddle height above the pad, per ride stage+tick — up in quadratic, a
    // held coast in the dark, and a long downhill home.
    const rocketH = (ride, t) => {
      if (!ride || ride === 'seated' || ride === 'ignite') return 0
      if (ride === 'liftoff') return 34 * smooth(t / RIDE.liftoff) ** 1.4
      if (ride === 'ascent') return 34 + 152 * smooth(t / RIDE.ascent)
      if (ride === 'coast') return 186
      if (ride === 'reentry') return 186 - 180 * smooth(t / RIDE.reentry)
      return 6
    }
    const darkAt = (ride, t) => {
      if (!ride || ride === 'seated' || ride === 'ignite') return 0
      if (ride === 'coast') return 1
      return Math.max(0, Math.min(1, (rocketH(ride, t) - 24) / 110))
    }

    // #9752 — the cage's own prose promises a shudder ("the cage shudders and
    // sinks down its rails, cables singing"), but the glide ran smooth and the
    // motor hiss outlasted a third of the slide. While a cage mesh is actually
    // sliding, the cage shudders on its cables — a deterministic rotation
    // jitter coupled to the remaining slide — and the rails clank at a fixed
    // cadence under the hiss. The camera stays still (the still-camera law):
    // the mechanism shudders, never the view. No entropy: the jitter is sin of
    // the world clock, the clank cadence is the sim clock's own.
    let rideClankT = -1
    const updateMech = (s, dt) => {
      const k = Math.min(1, dt * 2.4)
      const F = s.flags
      const shudder = (m, v, phase) => {
        const amp = Math.min(0.045, v * 0.005)
        m.o.rotation.z = Math.sin(wt * 47 + phase) * amp
        m.o.rotation.x = Math.sin(wt * 61 + phase * 2.3) * amp * 0.6
        if (v > 0.05 && wt - rideClankT > 0.42) { rideClankT = wt; sfx('clank') }
      }
      for (const m of mech) {
        switch (m.kind) {
          case 'cageWalk': { const d = (F.mechCarDown ? 0.6 : 15) - m.o.position.y; m.o.position.y += d * k; shudder(m, Math.abs(d), 0); break }
          case 'cageTop': { const d = (F.mechCarDown ? m.y0 - 16 : m.y0) - m.o.position.y; m.o.position.y += d * k; shudder(m, Math.abs(d), 2.1); break }
          case 'cageShaft': { const d = (F.mechCarDown ? m.y0 : m.y0 + 3.2) - m.o.position.y; m.o.position.y += d * k; shudder(m, Math.abs(d), 4.2); break }
          case 'doorTop': { const o = F.mechDoorOpen ? 1 : 0; m.o.position.x += (m.x0 + 1.95 * o - m.o.position.x) * k; m.o.rotation.y += (-0.9 * o - m.o.rotation.y) * k; break }
          case 'plateD': m.o.position.y += ((F.mechPlateD ? m.y0 - 0.07 : m.y0) - m.o.position.y) * k; break
          // #7937 — the forechamber's seam holds a warm light once the count
          // is kept; before that the panel is cold stone.
          case 'markerPanel': m.o.material.opacity += ((F.markerSolved ? 0.6 : 0) - m.o.material.opacity) * k; break
          case 'plateE': m.o.position.y += ((F.mechPlateE ? m.y0 - 0.07 : m.y0) - m.o.position.y) * k; break
          case 'latch': m.o.rotation.z += ((F.mechLatchD || F.mechLatchE ? -0.5 : 0.55) - m.o.rotation.z) * k; break
          case 'topGear': { const open = !!F.switchPanel; m.o.position.z += (m.z0 - (open ? 1.5 : 0) - m.o.position.z) * k; m.o.rotation.z += dt * (open ? 1.4 : 0.3); break }
          // SELENITIC: stones sink when rung, the gate slab grinds down, the
          // throne swivels notch by notch, the sun appears only at the true
          // alignment, the mountain door slides aside, the gear lifts from its slot
          case 'selPathSlab': m.o.position.y += ((F.selPath ? m.y0 - 6.9 : m.y0) - m.o.position.y) * k; break
          case 'selChair': m.o.rotation.y += ((s.selChair || 0) * Math.PI / 4 - m.o.rotation.y) * k; break
          case 'selSun': { let p = m.o.userData.p || 0; p = Math.max(0, Math.min(1, p + (F.selAlign ? k : -k * 1.3))); m.o.userData.p = p; const rise = p * p * (3 - 2 * p); m.o.scale.setScalar(0.02 + 0.98 * rise); m.o.position.y = m.y0 - 2.4 * (1 - rise); m.o.material.emissiveIntensity = 1.1 * rise; m.o.visible = rise > 0.005; break }
          case 'selNotch': { const tgt = F.selAlign ? 2.4 : (m.o.userData.notch === (s.selChair || 0) ? 1.5 : 0); m.o.material.emissiveIntensity += (tgt - m.o.material.emissiveIntensity) * k; break }
          case 'selAlignDoor': m.o.position.z += ((F.selAlign ? m.z0 - 3.2 : m.z0) - m.o.position.z) * k; break
          case 'selGear': { const sc = F.gearSelenitic ? 0.001 : 1; m.o.scale.x += (sc - m.o.scale.x) * k; m.o.scale.y = m.o.scale.x; m.o.scale.z = m.o.scale.x; break }
          // CHANNELWOOD: the sluice gate drops to dam the channels, the water
          // climbs the stone cuts, and the float lifts with it; the star-wheel
          // holds its detent, and the shelter's gear lifts free once the bite
          case 'chanSluice': m.o.position.y += ((F.chanFlood ? m.y0 - 4.3 : m.y0) - m.o.position.y) * k; break
          case 'chanWater': m.o.position.y += ((F.chanFlood ? m.y0 + 0.62 : m.y0) - m.o.position.y) * k; break
          case 'chanFloat': m.o.position.y += ((F.chanFlood ? m.y0 + 0.58 : m.y0) - m.o.position.y) * k; break
          case 'starWheel': {
            const tgt = (s.wheel || 0) * (Math.PI * 2 / 5)
            let d = tgt - m.o.rotation.z
            d = Math.atan2(Math.sin(d), Math.cos(d))
            m.o.rotation.z += d * Math.min(1, dt * 3.2)
            break
          }
          case 'chanGear': {
            const on = F.wheelBite && !F.gearChannelwood ? 1 : 0.001
            const prev = m.o.scale.x
            m.o.scale.x += (on - m.o.scale.x) * k
            m.o.scale.y = m.o.scale.z = m.o.scale.x
            m.o.rotation.y += dt * (on > 0.5 ? 0.9 : 0)
            m.o.visible = on > 0.02
            // #10698 — the glint cue: as the gear finishes scaling up, one
            // brief warm flash on the brass pulls the eye; it re-arms each
            // time the gear drops away, so a re-open flashes again.
            if (on > 0.5) {
              if (!m.o.userData.glinted && prev < 0.97 && m.o.scale.x >= 0.97) { m.o.userData.glinted = true; m.o.userData.glint = 0.8 }
            } else m.o.userData.glinted = false
            if (m.o.userData.glint > 0) { m.o.userData.glint = Math.max(0, m.o.userData.glint - dt); m.o.material.emissiveIntensity = 2.2 * (m.o.userData.glint / 0.8) ** 2 }
            // #10727 — after the glint decays the brass kept no light at all and
            // the offered gear read as a black disc at play distance; a warm
            // floor holds it readable, and the stamp keeps a brighter one of its
            // own so the five-spoke star contrasts against the disc.
            else m.o.material.emissiveIntensity = on > 0.5 ? 0.24 : 0
            for (const c of m.o.children) if (c.userData.noPick && c.material) c.material.emissiveIntensity = on > 0.5 ? 0.35 : 0
            break
          }
          // #10702 — the bite unlatches the shelter: the hatch swings out past
          // horizontal on its top hinge and stays open — "the opened shelter"
          // is the take message's own word, and the gear rides the mouth.
          case 'chanLid': {
            const prevLid = m.o.rotation.x
            m.o.rotation.x += ((F.wheelBite ? 1.75 : 0) - m.o.rotation.x) * k
            // #10727 — the latch gets its own tell (ART.md bar 4): as the lid
            // starts to swing the old lock drops a second time under it, once
            // per opening (the crossing re-arms when the lid shuts).
            if (F.wheelBite && prevLid < 0.35 && m.o.rotation.x >= 0.35) sfx('chanLatch')
            break
          }
          // #10777 — scout round 29: the gear gallery answers the hand. Each
          // seated gear swells home into its slot on the chanGear glint law
          // (#10698/#10727): one warm flash as it lands, a readable floor after,
          // and the raised stamp shows only with its gear seated. The island's
          // own dial never leaves — fixed by gears.js law, riding its slot from
          // the first frame.
          case 'gallerySlot': {
            const seated = m.o.userData.fixed || !!s.gearsSeated[m.o.userData.key]
            const on = seated ? 1 : 0.001
            const prev = m.o.scale.x
            m.o.scale.x += (on - m.o.scale.x) * k
            m.o.scale.y = m.o.scale.z = m.o.scale.x
            m.o.visible = on > 0.02
            if (on > 0.5) {
              if (!m.o.userData.glinted && prev < 0.97 && m.o.scale.x >= 0.97) { m.o.userData.glinted = true; m.o.userData.glint = 0.8 }
            } else m.o.userData.glinted = false
            if (m.o.userData.glint > 0) { m.o.userData.glint = Math.max(0, m.o.userData.glint - dt); m.o.material.emissiveIntensity = 2.2 * (m.o.userData.glint / 0.8) ** 2 }
            else m.o.material.emissiveIntensity = seated ? 0.24 : 0
            const face = m.o.userData.face
            if (face) {
              face.visible = seated
              for (const c of face.children) if (c.material) c.material.emissiveIntensity = seated ? 0.4 : 0
            }
            break
          }
          // #10777 — the steel lid: the switch chain unlatches it ("Somewhere a
          // sealed gear-lid clunks aside" — switchSolved's own message). It
          // swings out past horizontal on its top hinge and the tower's gear
          // waits behind, warm and stamped with three meshed cogs; once the hand
          // lifts it the recess stands empty.
          case 'mechLid': {
            const open = !!F.switchPanel
            const offer = open && !F.gearMechanical
            m.o.rotation.x += ((open ? -1.75 : 0) - m.o.rotation.x) * k
            const gear = m.o.userData.gear
            const rim = m.o.userData.rim
            const stamp = m.o.userData.stamp
            if (rim) rim.visible = offer
            if (gear) {
              const on = offer ? 1 : 0.001
              const prev = gear.scale.x
              gear.scale.x += (on - gear.scale.x) * k
              gear.scale.y = gear.scale.z = gear.scale.x
              gear.visible = offer
              if (offer) {
                if (!gear.userData.glinted && prev < 0.97 && gear.scale.x >= 0.97) { gear.userData.glinted = true; gear.userData.glint = 0.8 }
              } else gear.userData.glinted = false
              if (gear.userData.glint > 0) { gear.userData.glint = Math.max(0, gear.userData.glint - dt); gear.material.emissiveIntensity = 2.2 * (gear.userData.glint / 0.8) ** 2 }
              else gear.material.emissiveIntensity = offer ? 0.24 : 0
            }
            if (stamp) {
              stamp.visible = offer
              for (const c of stamp.children) if (c.material) c.material.emissiveIntensity = offer ? 0.4 : 0
            }
            break
          }
          // #10777 — the niche: five gears seated and the wall opens — the seam
          // slides aside and the wax-sealed Descriptive book comes forward off
          // the bronze.
          case 'nicheSeam': {
            const open = !!F.nicheOpen
            m.o.position.x += (m.x0 + (open ? 2.3 : 0) - m.o.position.x) * k
            const book = m.o.userData.book
            if (book) {
              book.visible = open
              const sc = open ? 1 : 0.001
              book.scale.x += (sc - book.scale.x) * k
              book.scale.y = book.scale.z = book.scale.x
              book.position.z += ((open ? 0.55 : 0.1) - book.position.z) * k
            }
            break
          }
          // THE STAR-WHEEL (#1014): the rings turn to the dials (shortest way
          // round), and the hub cover slides clear only when the stars agree.
          case 'chanRing0': case 'chanRing1': case 'chanRing2': {
            const i = Number(m.kind.slice(-1))
            const tgt = ((s.wheelDial || [0, 0, 0])[i]) * Math.PI * 2 / WHEEL_NOTCH
            let d = (tgt - m.o.rotation.z) % (Math.PI * 2)
            if (d > Math.PI) d -= Math.PI * 2
            if (d < -Math.PI) d += Math.PI * 2
            m.o.rotation.z += d * Math.min(1, dt * 7)
            break
          }
          case 'chanHub': m.o.position.x += ((F.wheelOpen ? m.x0 + 0.48 : m.x0) - m.o.position.x) * k; break
          // THE ROCKET (#1010): the silver climbs, the flame breathes, the
          // high stars fade in — all driven from the pure ride state.
          case 'rocketBody': {
            const H = rocketH(s.ride, s.rideT)
            const jt = s.ride === 'ignite' ? Math.sin(performance.now() * 0.055) * 0.02 : s.ride === 'liftoff' ? Math.sin(performance.now() * 0.09) * 0.012 : 0
            m.o.position.y += (m.y0 + H + jt - m.o.position.y) * Math.min(1, dt * 8)
            break
          }
          case 'rocketFlame': {
            const on = s.ride === 'ignite' ? 0.3 + 0.12 * Math.sin(performance.now() * 0.05)
              : s.ride === 'liftoff' || s.ride === 'ascent' ? 1.15
                : s.ride === 'reentry' ? 0.7 : 0.001
            const fx = on + 0.1 * Math.sin(performance.now() * 0.07)
            m.o.scale.x += (fx - m.o.scale.x) * Math.min(1, dt * 5)
            m.o.scale.z = m.o.scale.x
            m.o.scale.y = m.o.scale.x * (1 + 0.14 * Math.sin(performance.now() * 0.083))
            break
          }
          case 'rideStars': {
            const t2 = darkAt(s.ride, s.rideT)
            m.o.material.opacity += (t2 - m.o.material.opacity) * Math.min(1, dt * 1.5)
            break
          }
          default: {
            if (m.kind.startsWith('selStone')) {
              const i = Number(m.kind.slice('selStone'.length))
              m.o.position.y += (((s.selStone || 0) > i ? m.y0 - 0.1 : m.y0) - m.o.position.y) * k
            } else if (m.kind.startsWith('selTell')) {
              const i = Number(m.kind.slice('selTell'.length))
              const next = !F.selPath && (s.selStone || 0) === i
              const base = next ? 1.9 + 0.9 * Math.sin(performance.now() * 0.0065 - i) : 0.55
              m.o.material.emissiveIntensity += (base - m.o.material.emissiveIntensity) * k
            }
            break
          }
        }
      }
    }

    // #9314 — keyboard/pad aiming focus. ArrowDown cycles the focused spot
    // through the view cone (nearest first); ArrowUp/Space/Enter activates the
    // focus, falling back to the nearest spot when focus is unset or the pose
    // has turned away from it. Travelling or turning clears the focus, and a
    // real finger replaces it (setHover).
    let focusId = null
    const clearFocus = () => { focusId = null; setHoverSpot(null) }
    // #9335 — the focus ring's anchors: spot id → mesh, and the scratch the
    // per-frame projection reuses (no allocation in the loop).
    const spotMesh = new Map()
    for (const h of hot) if (!spotMesh.has(h.id)) spotMesh.set(h.id, h.mesh)
    const _markBox = new THREE.Box3()
    const _markV = new THREE.Vector3()

    const doAction = (a) => {
      const prevNode = gs.node
      const prevTurn = gs.turn
      const r = dispatch(gs, a)
      gs = r.state
      syncStars()
      for (const e of r.events) {
        if (e === 'travel' || e === 'restart' || e === 'endSurface') fadeDir = 1
        // #11978 — the book's touch ends the act under a fade: the book keeps
        // rendering until the field is black, then the dock fades in beneath.
        // gotoNode re-seats the camera even though the node never changed —
        // the island sat untouched under the book for the whole act.
        if (e === 'bookTouch') { bookFlight = true; fadeDir = 1; gotoNode(gs.node) }
        if (e.startsWith('sing:')) sing = { t0: wt, ticks: singTicks(e.slice(5)) }
        sfx(e)
      }
      if (gs.node !== prevNode) { gotoNode(gs.node); gs.turn === 0 && (lookYaw = 0) }
      if (gs.node !== prevNode || gs.turn !== prevTurn) clearFocus()
      aim()
      if (gs.ending && screenRef.current !== 'ending') setMode('ending')
      hudStamp = -1
      // #10326 item 1 — sync the panel on the action itself, not on the next
      // 3D frame: on a slow renderer the first frame can take seconds, and a
      // click that opens the Spectator must show its lenses right away.
      syncHud(gs)
    }
    const doClick = (spotId) => {
      if (gs.panelOpen || gs.bookOpen) return
      doAction({ t: 'click', id: spotId })
    }
    ctl.current = { action: doAction, click: doClick }

    // #1624 WATCH mechanics. Press Y: the island drives itself on solveScript's
    // suffix (watchResume proves the junction); any key, pad button, canvas tap
    // or panel close takes the reins back. Real inputs, real speed — the route
    // off the proven line honestly reports NO_GUIDE instead of faking a demo.
    let watchToastTimer = null
    const sayNoGuide = () => {
      stopWatch()
      setWatchToast(NO_GUIDE)
      if (watchToastTimer) clearTimeout(watchToastTimer)
      watchToastTimer = setTimeout(() => setWatchToast(null), 2600)
    }
    const startWatch = () => {
      if (gs.ending) return
      // #11978 — the book act is not watchable: the watcher drives the island,
      // and under the cover nothing on the island answers. Y waits for the dock.
      if (gs.bookStage) return
      const w = watchRef.current
      w.pending = true
      w.budget = 120 // let a link/flight finish before judging the position
      watchingRef.current = true
      setWatching(true)
      setWatchToast(null)
    }
    const stopWatch = () => {
      watchingRef.current = false
      setWatching(false)
      const w = watchRef.current
      if (w.seq) playWatchStop() // #1638: only an actively-driving watcher hands back with a blip
      w.seq = null; w.i = 0; w.pending = false
    }
    const watchStep = () => {
      const w = watchRef.current
      if (!watchingRef.current) return
      if (gs.ending) { stopWatch(); return }
      if (gs.link || (gs.ride && gs.ride !== 'seated' && gs.ride !== 'landed') || gs.pending) {
        if (w.pending && --w.budget <= 0) sayNoGuide()
        return
      }
      if (w.pending) {
        w.pending = false
        const r = watchResume(gs)
        if (!r || !r.suffix.length) { sayNoGuide(); return }
        w.seq = r.suffix; w.i = 0; w.wait = 4
        playWatchStart() // #1638: the blip is honest — it fires when the route is proven, not at keypress
        return
      }
      if (!w.seq) return
      if (w.wait > 0) { w.wait--; return }
      if (w.i >= w.seq.length) { stopWatch(); return } // watched it whole
      const a = w.seq[w.i++]
      doAction(a)
      w.wait = a.t === 'move' ? 26 : (a.t === 'click' || a.t === 'closePanel' || a.t === 'closeBook' || a.t === 'toggle') ? 10 : 5
    }

    // #9314 — ArrowDown cycles the focus through the whole cone (the old
    // nearest-only pick is what soft-locked keyboard aim); the cue names the
    // focused spot like the touch press cue does. Activation takes the focus
    // when it is still in the cone, else falls back to the nearest spot —
    // the pre-fix behaviour, so a stray focus never blocks a shot.
    const cycleFocus = () => {
      const list = viewSpots(gs.node, gs.turn, gs.flags)
      if (!list.length) return
      const ix = list.findIndex((s) => s.id === focusId)
      const next = list[(ix + 1) % list.length]
      focusId = next.id
      setHoverSpot({ id: next.id, label: next.label, via: 'key' })
    }
    const activateSpot = () => {
      const list = viewSpots(gs.node, gs.turn, gs.flags)
      const s = list.find((x) => x.id === focusId) || list[0]
      if (s) doClick(s.id)
    }

    // ------------------------------------------------------------- input ----
    const onKeyDown = (e) => {
      audioController.unlock?.()
      if (e.key === '?') { setPaused((p) => { pausedRef.current = !p; return !p }); return }
      if (pausedRef.current) return
      if (screenRef.current === 'attract') { if (e.key !== 'Shift' && e.key !== 'Control') startPlay(); return }
      if (screenRef.current === 'ending') { if (e.code === 'Space' || e.key === 'Enter') restart(); return }
      // #1624 WATCH: Y lets the island play itself; any driving key takes over.
      // #11715 round-35 scout — not from an open surface: the pill's tap path
      // dispatches this same key, and starting the island behind a modal card
      // drives it out of sight until the card closes.
      if (isWatchKey(e) && !gs.panelOpen && !gs.bookOpen) { startWatch(); return }
      if (watchingRef.current && isTakeoverKey(e)) stopWatch()
      if (gs.panelOpen || gs.bookOpen) {
        // #11798 scout round 36 — a card is not a dead end for the keyboard.
        // The old branch took Space/Enter/Escape all as "close" and dropped
        // every other key: Tab could focus a dial, but nothing could press it,
        // so a keyboard-only player could open the safe and never turn it —
        // the game could not be finished without a mouse. Now arrows walk the
        // card's buttons, Space/Enter presses the focused one (native button
        // activation), and Escape — or Space/Enter with no control focused —
        // still closes. The books carry no controls, so they keep the old law.
        if (e.key === 'Escape') { doAction({ t: gs.bookOpen ? 'closeBook' : 'closePanel' }); return }
        const card = document.querySelector('.myst-panel')
        const controls = card ? Array.from(card.querySelectorAll('button')) : []
        const at = controls.indexOf(document.activeElement)
        // #13229 — the press law is pure (cardKeyPress): a synthetic Space/Enter
        // on a focused control presses it BY HAND — the pad rides synthetic
        // KeyboardEvents and no browser runs activation behavior on an untrusted
        // event, so "the focused button activates itself" was a dead key on the
        // phone (and a focus trap: A could not even close while focused). A
        // trusted key keeps the browser's own activation — never both.
        const press = cardKeyPress({ code: e.code, key: e.key, isTrusted: e.isTrusted, focusedIndex: at })
        if (press === 'press') { controls[at].click(); return }
        if (press === 'close') { doAction({ t: gs.bookOpen ? 'closeBook' : 'closePanel' }); return }
        if (press === 'native') return // the focused button activates itself
        if (controls.length && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
          e.preventDefault()
          const dir = e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1
          const next = at < 0
            ? (dir > 0 ? controls[0] : controls[controls.length - 1])
            : controls[(at + dir + controls.length) % controls.length]
          next.focus()
        }
        return
      }
      if (gs.link) return
      // #11978 — the Book of Myst opening act: the book is the whole world
      // here. Space/Enter/ArrowUp/W activate it (first press opens the cover,
      // second touches the page); the turn arrows have nothing to turn and
      // ArrowDown has nothing to cycle.
      if (gs.bookStage) {
        if (e.code === 'Space' || e.key === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault()
          doAction({ t: 'click', id: gs.bookStage === 'closed' ? 'mystBook' : 'mystPage' })
        }
        return
      }
      switch (e.code) {
        case 'ArrowLeft': e.preventDefault(); doAction({ t: 'turn', dir: 3 }); break
        case 'ArrowRight': e.preventDefault(); doAction({ t: 'turn', dir: 1 }); break
        case 'ArrowDown': e.preventDefault(); cycleFocus(); break
        case 'ArrowUp': case 'KeyW': {
          e.preventDefault()
          activateSpot()
          break
        }
        case 'Space': case 'Enter': {
          activateSpot()
          break
        }
        case 'KeyX': doAction({ t: 'turn', dir: 3 }); break
        default: break
      }
    }
    const onPad = (e) => {
      if (screenRef.current === 'attract') { startPlay(); return }
      if (screenRef.current === 'ending') { restart(); return }
      const c = e.detail?.code
      if (!c) return
      // #1624: a pad press takes the reins back from the watcher
      if (watchingRef.current && isTakeoverKey({ code: c })) stopWatch()
      if (gs.panelOpen || gs.bookOpen) { doAction({ t: gs.bookOpen ? 'closeBook' : 'closePanel' }); return }
      if (gs.link) return
      // #11978 — the pad drives the book act the same way the keyboard does:
      // A (Space) or Up activates the book; the d-pad has nothing to steer.
      if (gs.bookStage) {
        if (c === 'Space' || c === 'ArrowUp') doAction({ t: 'click', id: gs.bookStage === 'closed' ? 'mystBook' : 'mystPage' })
        return
      }
      if (c === 'ArrowLeft') doAction({ t: 'turn', dir: 3 })
      else if (c === 'ArrowRight') doAction({ t: 'turn', dir: 1 })
      else if (c === 'ArrowDown') cycleFocus()
      else if (c === 'ArrowUp') activateSpot()
      else if (c === 'Space') activateSpot()
      else if (c === 'KeyX') doAction({ t: 'turn', dir: 3 })
    }

    const ray = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    // Scout round 15 (#9859) — the mouse obeys the same cone as the pad and
    // the keyboard: a spot out of the current 55° view, or gone by flag, is
    // not clickable where it no longer sits on screen. The ray list is the
    // node's hot meshes only (tagged geometry plus the invisible pick planes
    // scene.js gives every bare spot), no-pick surfaces never answer.
    const hotList = () => {
      const vis = new Set(viewSpots(gs.node, gs.turn, gs.flags).map((s) => s.id))
      return hot.filter((h) => h.node === gs.node && !h.mesh.userData.noPick && vis.has(h.id))
    }
    const rayHits = (nx, ny) => {
      pointer.x = nx
      pointer.y = ny
      ray.setFromCamera(pointer, camera)
      return ray.intersectObjects(hotList().map((h) => h.mesh), false)
    }
    // #10159 — thumb rescue: two ways a phone tap could die on a hot spot the
    // player can plainly see. (a) A total miss: thin dressed geometry (the
    // cave seam's fall plate, a stele's own column) is a sliver on screen at
    // phone scale, and the ray falls between the pixels. (b) A stolen tap: an
    // invisible pick plane of a bare spot stands behind the dressed object (the
    // dock steles stand before dockBeach's plane), so the ray "hits" the plane
    // and walks the player somewhere they never aimed. When either happens, the
    // nearest visible hot spot whose projected anchor sits within one thumb
    // radius (44 css px, the platform minimum) of the tap answers instead — the
    // tap lands where the finger sees the object, not where a plane waits.
    const THUMB_CSS = 44
    const thumbRescue = (nx, ny) => {
      const r = canvas.getBoundingClientRect()
      const m = containMap(VW, VH, r.width, r.height)
      const thumb = THUMB_CSS / m.s // thumb radius in stage px
      camera.updateMatrixWorld(true)
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      const v = new THREE.Vector3()
      let best = null
      let bestD = Infinity
      for (const e of hotList()) {
        const mesh = e.mesh
        if (mesh.userData.pickProxy) continue // an invisible plane is not a target a finger can see
        if (!mesh.geometry) continue // a Group wears no geometry: no anchor to aim at, and reading .boundingSphere here threw on every pick (#round-24 scout)
        mesh.updateWorldMatrix(true, false)
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
        if (!mesh.geometry.boundingSphere) continue
        v.copy(mesh.geometry.boundingSphere.center).applyMatrix4(mesh.matrixWorld)
        v.applyMatrix4(camera.matrixWorldInverse)
        if (v.z > -0.05) continue // behind the lens: no anchor to aim at
        v.applyMatrix4(camera.projectionMatrix) // view → NDC (project() would re-apply the inverse)
        if (Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) continue // anchor off-frame
        const d = Math.hypot((v.x - nx) * (VW / 2), (v.y - ny) * (VH / 2))
        if (d <= thumb && d < bestD) { bestD = d; best = e }
      }
      return best
    }
    const pickNdc = (nx, ny, fallback = true) => {
      const hits = rayHits(nx, ny)
      // Dressed geometry wins, nearest first: the player clicks what they see,
      // and the invisible pick planes only answer where no real object stands.
      for (const h of hits) {
        const e = hot.find((x) => x.mesh === h.object)
        if (e && !e.mesh.userData.pickProxy) return e
      }
      // Among planes, the click belongs to the spot whose heading is nearest
      // the ray's: wide cones overlap in space, and plain distance lets a
      // neighbour's plane steal the ray (mechWalk's gearWall over nicheBook).
      let best = null
      let bestD = Infinity
      for (const h of hits) {
        const e = hot.find((x) => x.mesh === h.object)
        if (!e || !e.mesh.userData.pickProxy) continue
        const s = NODES[gs.node].spots.find((q) => q.id === e.id)
        if (!s) continue
        const az = Math.abs(((THREE.MathUtils.radToDeg(Math.atan2(ray.ray.direction.x, ray.ray.direction.z)) - s.yaw + 540) % 360) - 180)
        if (az < bestD) { bestD = az; best = e }
      }
      // #10159: nothing dressed answered — the tap either fell off every mesh
      // or landed on an invisible plane's face (best is always a plane here).
      // The thumb rescue turns both into a hit on the spot under the finger.
      // pickSweep passes fallback=false: its reachability grid must stay
      // strict — a rescued tap is not a tap the geometry can prove.
      if (fallback) {
        const rescued = thumbRescue(nx, ny)
        if (rescued) return rescued
      }
      return best
    }
    // #11978 — the book act's own pick: the book's scene, the book's camera,
    // the book's two meshes. Same letterbox→NDC math as pick(), so a tap lands
    // where the finger sees the page on desktop and phone alike.
    const bookPickAt = (cx, cy) => {
      const r = canvas.getBoundingClientRect()
      const m = containMap(VW, VH, r.width, r.height)
      const nx = ((cx - r.left - m.ox) / (VW * m.s)) * 2 - 1
      const ny = -((cy - r.top - m.oy) / (VH * m.s)) * 2 + 1
      if (Math.abs(nx) > 1 || Math.abs(ny) > 1) return null // out of picture: a miss
      pointer.x = nx
      pointer.y = ny
      ray.setFromCamera(pointer, book.cam)
      book.scene.updateMatrixWorld(true) // the posed book must be current before the ray reads it
      const hits = ray.intersectObjects(book.hots.map((h) => h.mesh), false)
      for (const h of hits) {
        const e = book.hots.find((x) => x.mesh === h.object)
        if (e && !e.mesh.userData.noPick) return e.id
      }
      return null
    }
    const bookPick = (ev) => {
      const id = bookPickAt(ev.clientX, ev.clientY)
      return id ? { id, node: 'book' } : null
    }
    const pick = (ev) => {
      if (gs.bookStage) return bookPick(ev)
      const r = canvas.getBoundingClientRect()
      // #1211: object-contain letterboxes the 16:9 stage in portrait; convert
      // client coords through the bars into frame pixels, then NDC. Out-of-
      // picture taps fall outside [-1,1] and simply miss every hotspot.
      const m = containMap(VW, VH, r.width, r.height)
      pointer.x = ((ev.clientX - r.left - m.ox) / (VW * m.s)) * 2 - 1
      pointer.y = -((ev.clientY - r.top - m.oy) / (VH * m.s)) * 2 + 1
      return pickNdc(pointer.x, pointer.y)
    }
    // #7896 item 3: touch has no hover — the press shows the spot's label as
    // a pre-tap cue, a drag slides the cue between spots, the release commits
    // it. The desktop cursor keeps the 1993 cursor's job: pointer over a hot
    // spot, click on press.
    const setHover = (h) => {
      focusId = null // a real finger replaces the keyboard focus (#9314)
      // #11978 — the book act's spots live outside NODES; the cue names them.
      const spot = h && (h.node === 'book'
        ? { id: h.id, label: h.id === 'mystBook' ? 'the book' : 'the island' }
        : NODES[h.node].spots.find((s) => s.id === h.id))
      const next = spot ? { id: spot.id, label: spot.label } : null
      hoverRef.current = next
      setHoverSpot(next)
    }
    const onPointer = (ev) => {
      audioController.unlock?.()
      if (screenRef.current === 'attract') { startPlay(); return }
      if (screenRef.current === 'ending') { restart(); return }
      if (pausedRef.current || gs.panelOpen || gs.bookOpen) return
      // #1624: a tap on the island is you taking the reins back
      if (watchingRef.current) stopWatch()
      if (ev.pointerType === 'touch') {
        if (touchRef.current != null) return // one finger drives the cue
        touchRef.current = ev.pointerId
        setHover(pick(ev))
        // #11715 — mid-flight the press drives the cue exactly as it does on
        // the ground; the RELEASE is what buffers the tap (see onUp).
        return
      }
      // #11715 — the linking flight mutes the island, but the node has already
      // swapped underneath the starfield, so a mouse press is aimed at the
      // destination the player is flying to. Queue the spot under the cursor and
      // let the loop's landing branch fire the queued taps, in order, the moment
      // the field clears — instead of the silence that dropped the matchbook a
      // player tapped as the room faded in.
      const h = pick(ev)
      if (gs.link) { if (h) queuedTapRef.current.push(h.id); return }
      if (h) doClick(h.id)
      else sfx('look')
    }
    const onMove = (ev) => {
      if (ev.pointerType === 'touch') {
        if (touchRef.current === ev.pointerId) setHover(pick(ev)) // drag slides the cue
        return
      }
      if (screenRef.current !== 'play' || gs.panelOpen || gs.bookOpen || gs.link) { canvas.style.cursor = 'default'; return }
      canvas.style.cursor = pick(ev) ? 'pointer' : 'default'
    }
    const onUp = (ev) => {
      if (ev.pointerType !== 'touch' || touchRef.current !== ev.pointerId) return
      touchRef.current = null
      const h = hoverRef.current
      setHover(null)
      if (screenRef.current !== 'play' || gs.panelOpen || gs.bookOpen) return
      // #11715 — mid-flight the release queues the tapped spot for the landing
      // branch to fire; on the ground it commits at once, as the 1993 cursor's.
      if (gs.link) { if (h) queuedTapRef.current.push(h.id); return }
      if (h) doClick(h.id)
      else sfx('look')
    }
    const onCancel = (ev) => {
      if (ev.pointerType !== 'touch' || touchRef.current !== ev.pointerId) return
      touchRef.current = null
      setHover(null)
    }
    const onCloseEv = (ev) => doAction({ t: ev.detail?.book ? 'closeBook' : 'closePanel' })
    window.addEventListener('mystclose', onCloseEv)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('virtualcontrols', onPad)
    canvas.addEventListener('pointerdown', onPointer)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onCancel)
    // #10658 — kill the ghost click. React flushes synchronously on pointerup
    // (a discrete event), so a tap that opens a panel leaves the browser's
    // tap-derived compatibility click landing on whatever button is NOW under
    // the finger: a phantom dial click corrupts the star dials, the safe combo
    // and the switch toggles, with no way for the player to see why. Cancelling
    // touchstart on the canvas suppresses that whole compatibility chain
    // (mousedown/mouseup/click); pointer events are untouched, so the drag cue
    // and tap-to-commit keep working. Touches that begin on a panel button
    // never reach this listener — real finger taps on the dials still click.
    const onCanvasTouch = (ev) => { ev.preventDefault() }
    canvas.addEventListener('touchstart', onCanvasTouch, { passive: false })

    const startPlay = () => {
      // #7193 — the notebook remembers the expedition, not just the island:
      // a valid save for THIS island resumes where the player stood. The
      // ?seed= pin beats the notebook (#1008), so it beats the save too —
      // a pinned island never resumes another island's expedition.
      const pinned = seedFromQuery()
      const saved = pinned == null ? loadExpedition() : null
      let fresh = false
      if (saved && saved.seed === notebookSeed()) {
        gs = saved
      } else {
        gs = freshState(notebookSeed())
        storeSeed(gs.seed)
        fresh = true
      }
      // #11978 — the Book of Myst opening act: a fresh expedition opens the way
      // the 1993 original does, with the book itself — the black volume in the
      // dark that pulls the reader to the island. A resumed expedition has
      // already read it, and a ?seed= pin is a developer's door: both skip the
      // act and land where the island waits.
      if (fresh && pinned == null) {
        gs = { ...gs, bookStage: 'closed', message: 'A black book lies in the starless dark, its cover stamped in gold leaf: MYST.' }
      }
      storeExpedition(gs) // anchor: the resumed (or fresh) expedition is the save now
      lastSaved = gs; lastSaveWt = wt
      stopWatch()
      sing = null; singRingRef.current = -1; setSingRing(-1)
      syncStars()
      gotoNode(gs.node); aim()
      hudStamp = -1
      if (gs.ending) setMode('ending') // a reached fate survives the reload
      else setMode('play')
    }
    const restart = () => {
      doAction({ t: 'restart' })
      stopWatch()
      storeSeed(gs.seed)
      // #11978 — the book is the door every time: a fresh link opens it again,
      // the 1993 way. The seed line rides under the cover.
      gs = { ...gs, bookStage: 'closed', message: 'A black book lies in the starless dark — a fresh link, a fresh island (seed ' + gs.seed + ').' }
      storeExpedition(gs) // #7193 — the new island is the save from the first tick
      lastSaved = gs
      sing = null; singRingRef.current = -1; setSingRing(-1)
      setMode('play')
    }

    // #10326 item 1 — the spectator lenses ride their own clock, not the 3D
    // loop's. On a slow renderer the frame chain stalls for seconds (software
    // GL warm-up), and the suite read frozen lenses — and a page with zero
    // mounted ones, because the panel only rendered on the next frame. This
    // chain runs only while the Spectator panel is open; its clock advances
    // only on frames that actually fired, so every tick changes pixels.
    const paintLenses = (t) => {
      if (gs.panelOpen !== 'spectator') return
      for (const v of spectatorViews(gs)) {
        const cv = visionRefs.current[v.age]
        if (!cv) continue
        // #9251 item 4 — the phone lens is bigger (.myst-lens), so the
        // backing follows the on-screen width at 2× (the #1027 law, the
        // link-overlay's resize pattern); drawVision is resolution-free.
        const bw = Math.round((cv.clientWidth || 152) * 2)
        if (cv.width !== bw) { cv.width = bw; cv.height = Math.round(bw * 0.75) }
        drawVision(cv.getContext('2d'), v.age, t, v.unlocked, cv.width, cv.height)
      }
      // #838 item 7 — the dome's home optic is never sealed: you stand there.
      const cvM = visionRefs.current.myst
      if (cvM) drawVision(cvM.getContext('2d'), 'myst', t, true, cvM.width, cvM.height)
      for (const pv of portraitViews(gs)) {
        const cv = portraitRefs.current[pv.book]
        if (cv) drawPortrait(cv.getContext('2d'), pv.book, t, pv.placed, cv.width, cv.height)
      }
    }
    const lensTick = (now) => {
      lensRaf = requestAnimationFrame(lensTick)
      const dt = now - lensLast
      lensLast = now
      if (dt <= 0) return
      lensT += dt / 1000
      paintLenses(lensT)
    }
    const armLenses = () => {
      if (lensRaf) return
      lensLast = performance.now()
      lensRaf = requestAnimationFrame(lensTick)
    }
    // Paint at once — the panel's commit effect calls this — then keep the
    // chain alive so the first tick can never find the lenses blank.
    const lensNow = () => { lensT += 1 / 60; paintLenses(lensT); armLenses() }
    lensNowRef.current = lensNow

    // -------------------------------------------------------------- loop ----
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(100, now - last)
      last = now
      syncLinkStones() // round-32 scout — stamp-gated shelf glow rides the save
      if (pausedRef.current) return
      acc += dt
      while (acc >= SIM_MS) {
        acc -= SIM_MS
        wt += SIM_MS / 1000
        if (screenRef.current === 'play') playTick++ // #1473: play-frame clock for reports
        updateMech(gs, SIM_MS / 1000)
        if (screenRef.current === 'play' && gs.link && !gs.ride) {
          const hadLink = gs.link
          const lr = dispatch(gs, { t: 'tick' })
          gs = lr.state
          // #10146 — a trap fate lands on THIS branch's tick (#838 parks it in
          // `pending`): play the landing's sound and hand the frame to the
          // ending screen, the way the ride branch does for the surface fate
          // and doAction does for Atrus. Without it the brother's book ends
          // the game in silence, in the library, with no card and no restart.
          for (const e of lr.events) { if (e === 'endSurface' || e === 'landDni') fadeDir = 1; sfx(e) }
          // The walkable D'ni: the good flight lands ON a node, not on a card —
          // re-seat the camera the way every other arrival does, so the field
          // clears into black water and the dock, and the black wipe hands the
          // frame to the scene.
          if (hadLink && !gs.link && lr.events.includes('landDni')) { gotoNode(gs.node); lookYaw = 0; aim() }
          // #11715 — the field cleared: fire the taps the player made mid-flight
          // (the spots they aimed at as the room faded in), in tap order, now
          // that the island answers again. Stop the moment the world moves under
          // them — a parked fate, an ending, an opened book/panel or a fresh
          // flight means the remaining taps were aimed at a scene no longer on
          // screen — and skip any spot that is no longer at the node. The
          // brother's book lands untouched.
          if (hadLink && !gs.link) {
            const q = queuedTapRef.current
            queuedTapRef.current = []
            for (const id of q) {
              if (gs.ending || gs.pending || gs.panelOpen || gs.bookOpen || gs.link) break
              if (!NODES[gs.node].spots.some((s) => s.id === id)) continue
              doClick(id)
            }
          }
          if (gs.ending) setMode('ending')
          hudStamp = -1
        }
        if (screenRef.current === 'play' && gs.ride && gs.ride !== 'seated' && gs.ride !== 'landed') {
          const rr = dispatch(gs, { t: 'tick' })
          gs = rr.state
          for (const e of rr.events) { if (e === 'endSurface') fadeDir = 1; sfx(e) }
          const yy = NODES[gs.node].pos[1] + rocketH(gs.ride, gs.rideT)
          camera.position.y = yy
          placeSun()
          const dk = darkAt(gs.ride, gs.rideT)
          scene.fog.color.copy(SILO_FOG.clone().lerp(SPACE_FOG, dk))
          scene.fog.far = 640 - 380 * dk
          sun.intensity = 1.15 * (1 - 0.88 * dk)
          // #round-17 scout — the sky runs out of dusk with the fog. The dome
          // paints its own light (fog:false, toneMapped:false), so it is the
          // one thing that has to darken itself: its color multiplies the
          // texture, and at dk 1 the dusk is gone and only the stars remain.
          // Reentry runs dk back to 0 and the dusk returns with it.
          if (!rideSkyDome) root.traverse((o) => { if (o.userData.skyOf === 'rocketSilo') rideSkyDome = o })
          if (rideSkyDome) rideSkyDome.material.color.setScalar(1 - 0.985 * dk)
          if (gs.ending) setMode('ending')
          hudStamp = -1
        }
        if (screenRef.current === 'play') watchStep() // #1624 the watcher's turn
        if (sing) {
          const el = wt - sing.t0
          let ring = -1, frac = 0, lit = -1
          for (const k of sing.ticks) {
            if (el >= k.at && el < k.at + 0.34) { ring = k.ring; lit = k.tone; frac = (el - k.at) / 0.34 }
          }
          if (el >= sing.ticks[sing.ticks.length - 1].at + 0.34) sing = null
          if (ring !== singRingRef.current) { singRingRef.current = ring; setSingRing(ring) }
          for (const b of toneBulbs) b.material.emissiveIntensity = 0.6 + (b.userData.tone === lit ? 2.6 * Math.max(0, 1 - frac * 1.3) : 0)
        }
        fade = Math.max(0, Math.min(1, fade + fadeDir * (SIM_MS / 380)))
        if (fade >= 1 && fadeDir > 0) fadeDir = -1
        if (screenRef.current === 'attract') {
          attractT += SIM_MS
          lookYaw += (SIM_MS / 1000) * 6
          aim()
          if (attractT > 2300) {
            attractT = 0
            const ids = attractSpots()
            const id = ids[attractIx % ids.length]
            attractIx += 1
            const prev = gs.node
            const r = dispatch(gs, { t: 'click', id })
            gs = r.state
            if (gs.node !== prev) { gotoNode(gs.node); lookYaw = 0; fadeDir = 1; aim(); sfx('travel') }
          }
        }
        // #838 item 8 — the storm lights the Age and the thunder rolls after:
        // the flash lifts the sun past its Age value and pushes the fog toward
        // pale jade for the strike's decay; the calm between strikes returns the
        // atmosphere exactly (sunBaseI/fogBase). The strike's rising edge parks
        // thunder at STORM.rumbleDelay on the sim clock — the loop owns timing.
        if (screenRef.current === 'play' && !gs.ride) {
          const fl = stormFlash(wt, gs.node)
          if (fl > 0) {
            sun.intensity = sunBaseI + fl * 2.4
            scene.fog.color.copy(fogBase).lerp(STORM_COL, fl * 0.5)
          } else if (sun.intensity !== sunBaseI) {
            sun.intensity = sunBaseI
            scene.fog.color.copy(fogBase)
          }
          if (fl > 0 && stormPrev === 0) stormAt = wt + STORM.rumbleDelay
          stormPrev = fl
          if (stormAt && wt >= stormAt) { stormAt = 0; sfx('thunder') }
          // #838 item 15 — gulls cry over the harbour on their own cadences:
          // each bird's envelope rising past half schedules one cry off the
          // sim clock (the loop owns timing, the thunder rule).
          if (STONE_VIEWS.includes(gs.node)) {
            for (let gi = 0; gi < GULLS.n; gi++) {
              const e = gullCry(wt, gs.node, gi)
              if (e > 0.5 && gullPrev[gi] <= 0.5) sfx('gull')
              gullPrev[gi] = e
            }
          }
          // #838 item 16 — the island ring cries on its own slower cadence
          // (isle.js scope: the three waterline views; the terrace keeps its
          // own birds ambience). Same kye-ow voice — a species, not an Age.
          if (ISLE_CRY_VIEWS.includes(gs.node)) {
            for (let gi = 0; gi < ISLE_GULLS.n; gi++) {
              const e = isleCry(wt, gs.node, gi)
              if (e > 0.5 && isleCryPrev[gi] <= 0.5) sfx('gull')
              isleCryPrev[gi] = e
            }
          }
        }
        // #838 item 12 — the quarterdeck rides its ship: standing aboard, the
        // whole view lifts with the hull's heave and the horizon sways at
        // SHIP_ROCK.camGain of the deck's heel, the way the original's
        // quarterdeck clip rocks the frame. Every other node keeps its level:
        // off the deck the horizon stands still. The sun rides the camera so
        // the shadow rig stays put against the tilting world.
        if (gs.node === 'stoneDeck' && !gs.ride) {
          const fr = shipFloat(wt, 'stoneDeck')
          camera.position.y = NODES.stoneDeck.pos[1] + fr.heave
          camera.rotation.z = fr.roll * SHIP_ROCK.camGain
          placeSun()
          shipRocked = true // #9028 — the heel is on; remember to take it off
        } else if (shipRocked) {
          // #9028 — only undo the heel the rock itself wrote. A pitched node's
          // synced euler carries z=π; writing z=0 there rolls the view 180°
          // about its own forward axis (the cage-ride flip).
          camera.rotation.z = 0
          shipRocked = false
        }
        // #11978 — the book act is the starless dark: no shore wind, no Age
        // bed under a cover that belongs to no place.
        if (screenRef.current === 'play' && !gs.panelOpen && !gs.bookOpen && !gs.bookStage && !gs.ride) ambience(NODES[gs.node].amb, SIM_MS / 1000, gs.node)
        // #7200 item 2 — the Age's own bed rides the sim clock (the loop owns
        // timing, the storm's law): it keeps singing under an open book or
        // panel — music does not stop for paper — but never during the ride,
        // so the dark coast stays provably silent.
        if (screenRef.current === 'play' && !gs.ride && !gs.bookStage) ageBed(wt, gs.node)
        // #11752 gap 3 — the place's texture under the Age's bed: same gate,
        // same clock (the ride stays silent; a view with no entry stays quiet).
        if (screenRef.current === 'play' && !gs.ride && !gs.bookStage) placeBed(wt, gs.node)
      }
      // #7193 — the notebook remembers: the live expedition is persisted off
      // the sim clock (never a timer), throttled to one write per ~0.4 s of
      // world time — and never during attract, whose tour dispatches real
      // clicks on gs that must not leak into the save.
      if (screenRef.current !== 'attract' && gs !== lastSaved && wt - lastSaveWt >= 0.4) {
        lastSaved = gs; lastSaveWt = wt
        storeExpedition(gs)
      }
      for (const a of anim) a.f(wt)
      // #1031 — the linking-book starfield: while the sim flies, the overlay
      // owns the screen (the node already swapped underneath the cover).
      const lc = linkRef.current
      if (lc && gs.link && !gs.ending) {
        // #1035 — crisp streaks at DPR>1: the Spectator lenses learned the 2×
        // backing trick (#1027); the overlay now overdraws to the device pixel
        // grid (capped at 2×) so a phone's thin stars stay hairlines, not mush.
        const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio > 1 ? devicePixelRatio : 1) || 1)
        const pw = Math.round(VW * dpr), ph = Math.round(VH * dpr)
        if (lc.width !== pw) lc.width = pw
        if (lc.height !== ph) lc.height = ph
        drawLink(lc.getContext('2d'), gs.link, Math.max(0, Math.min(1, 1 - gs.linkT / LINK_TICKS)), pw, ph)
        lc.style.opacity = String(linkEnvelope(LINK_TICKS - gs.linkT))
      }
      // #10326 item 1 — the spectator lenses ride the lens chain above (its
      // own rAF on a wall-clock); the 3D loop only arms or disarms it, so a
      // stalled 3D frame can never freeze a lens mid-vision.
      if (gs.panelOpen === 'spectator') armLenses()
      else if (lensRaf) { cancelAnimationFrame(lensRaf); lensRaf = 0 }
      if (screenRef.current === 'attract') {
        // #1027 — the Spectator shot: all four lenses swim live on the title
        // screen, so the attract promises what the sphere holds.
        for (const a of AGE_LIST) {
          const cv = attractRefs.current[a]
          if (cv) drawVision(cv.getContext('2d'), a, wt, true, cv.width, cv.height)
        }
      }
      // #11978 — the Book of Myst opening act owns the frame while it lasts:
      // the book's own scene and camera render in place of the island's. The
      // touch ends the act under a fade — bookFlight keeps the book on screen
      // until the field is black, then the dock fades in beneath it.
      if (bookFlight && fade >= 1) bookFlight = false
      if (screenRef.current === 'play' && (gs.bookStage || bookFlight)) {
        book.pose(gs.bookStage || 'open')
        book.update(dt / 1000) // #12140 — the hinge swings in real time; the creak rides the motion
        renderer.render(book.scene, book.cam)
      } else {
        renderer.render(scene, camera)
      }
      // #9335 — the focus ring rides the focused spot's projected centre: the
      // band cue names the spot, the ring shows WHERE it is, so the keyboard
      // player reads the cue at a glance instead of hunting the scene (the
      // mechWalk cone's call lever and boarding spot sit 4° apart — a name in
      // the band alone cannot tell them apart). Object-contain letterboxing
      // maps back through containMap, the transform pick() runs in reverse.
      // A spot out of frame (the cage hangs above the mechWalk frame until the
      // lever calls it) clamps the ring to the frame edge instead of hiding:
      // "focus is up there" is still readable at a glance, and points the
      // player at the very lever the cage's needMsg sends them to.
      const markEl = focusMarkRef.current
      if (markEl) {
        const mm = focusId ? spotMesh.get(focusId) : null
        if (!mm) markEl.style.opacity = '0'
        else {
          _markBox.setFromObject(mm)
          _markBox.getCenter(_markV)
          _markV.project(camera)
          let nx = _markV.x, ny = _markV.y
          if (nx !== nx || ny !== ny) { markEl.style.opacity = '0' }
          else {
            if (_markV.z > 1) { nx = -nx; ny = -ny } // behind the lens: mirror, then clamp
            const r = canvas.getBoundingClientRect()
            const cm = containMap(VW, VH, r.width, r.height)
            const x = cm.ox + (Math.max(-0.94, Math.min(0.94, nx)) + 1) * 0.5 * VW * cm.s
            const y = cm.oy + (1 - Math.max(-0.94, Math.min(0.94, ny))) * 0.5 * VH * cm.s
            markEl.style.opacity = '1'
            markEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
          }
        }
      }
      canvas.style.filter = fade > 0 ? `brightness(${1 - fade})` : 'none'
      if (gs.time !== hudStamp || fade > 0.9) { hudStamp = gs.time; syncHud(gs) }
    }
    last = performance.now()
    raf = requestAnimationFrame(frame)

    // --------------------------------------------------- DEV hook + kit ----
    if (import.meta.env.DEV) {
      window.__mystTest = {
        watching: () => watchingRef.current, // #1624 watchcheck
        watchSfx: watchSfxLog, // #1638 watchcheck: handoff blips ('start'/'stop')
        watchLen: () => (watchRef.current.seq ? watchRef.current.seq.length - watchRef.current.i : 0),
        state: () => gs,
        action: (a) => { doAction(a); return gs.message },
        click: (id) => doClick(id),
        solve: () => { gs = runSolver(freshState(gs.seed)); gs = { ...gs, link: null, linkT: 0 }; syncStars(); clearFocus(); gotoNode(gs.node); aim(); hudStamp = -1; if (gs.ending) setMode('ending'); return gs.ending },
        script: () => solveScript(gs.codes),
        codes: () => ({ seed: gs.seed, ...gs.codes }),
        stars: () => { const out = []; root.traverse((o) => { if (o.userData && o.userData.trueStar != null) out[o.userData.trueStar] = +o.scale.x.toFixed(3) }); return out },
        // #13549 scout r45 — the star panel's clue IS the dome, so while the
        // panel is open the card must never sit on the four true stars and the
        // scrim must stay legible enough to read them through. starClue()
        // projects the true stars to page px and reports the card rect + the
        // scrim's live alpha; mystviewcheck pins the three against each other.
        starClue: () => {
          const card = document.querySelector('.myst-panel')
          const r = card ? card.getBoundingClientRect() : null
          const cv = renderer.domElement.getBoundingClientRect()
          const stars = []
          root.traverse((o) => {
            if (o.userData && o.userData.trueStar != null) {
              const p = o.getWorldPosition(new THREE.Vector3()).project(camera)
              stars.push({ t: o.userData.trueStar, x: Math.round((p.x * 0.5 + 0.5) * cv.width + cv.x), y: Math.round((-p.y * 0.5 + 0.5) * cv.height + cv.y) })
            }
          })
          const scrimEl = document.querySelector('[data-mystscrim]')
          const m = scrimEl ? /rgba?\([^)]*,\s*([\d.]+)\s*\)/.exec(getComputedStyle(scrimEl).backgroundColor) : null
          return { card: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null, stars, dim: m ? +m[1] : null }
        },
        fresh: (seed) => { gs = freshState(seed); storeSeed(gs.seed); storeExpedition(gs); lastSaved = gs; syncStars(); clearFocus(); gotoNode('dock'); aim(); sing = null; singRingRef.current = -1; setSingRing(-1); return gs.seed },
        goto: (id) => { gs.node = id; gs.turn = 0; gs.link = null; gs.linkT = 0; lookYaw = 0; clearFocus(); gotoNode(id); aim(); hudStamp = -1; return gs.node }, // #9028 — lookYaw=0: a real arrival resets the attract drift (doAction), so the hook's pose is the canonical one
        // #8593 — the seam audit's A/B arm: hide every mesh whose plane width
        // matches (96 = chop sheet, 400 = terrain field, 2400 = horizon sea) so
        // a before/after pair attributes a band to its layer, the way #8500's
        // hide test did. show() brings the world back.
        hide: (w) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === w) { o.visible = false; n++ } }); return n },
        show: () => { root.traverse((o) => { if (o.isMesh) o.visible = true }); return true },
        notebook: () => ({ stored: loadSeed(), current: gs.seed }),
        sing: () => ({ ring: singRingRef.current, ticks: sing ? sing.ticks : null }),
        nearRocket: () => {
          let s = freshState(gs.seed)
          for (const a of solveScript(s.codes)) { s = dispatch(s, a).state; if (s.flags.obsNote) break }
          for (const a of [{ t: 'move', id: 'retStoneObs' }, { t: 'move', id: 'retStoneDeck' }, { t: 'move', id: 'retStoneship' }, { t: 'click', id: 'ladderDown' }]) s = dispatch(s, a).state
          gs = { ...s, link: null, linkT: 0 }; gotoNode(gs.node); aim(); hudStamp = -1
          return { node: gs.node, obsNote: !!gs.flags.obsNote }
        },
        // #1014 — park on the star terrace with the wheel untouched, so the
        // harness can drive the rings for real and watch the hub answer.
        nearWheel: () => {
          let s = freshState(gs.seed)
          // Park at FIRST ARRIVAL on the terrace — #8203: the carry-rule
          // solver (#7967) now dials the wheel before its first page take
          // (both exits home need wheelOpen), so waiting for the red page
          // parked the wheel already open and the untouched-wheel legs died.
          for (const a of solveScript(s.codes)) { s = dispatch(s, a).state; if (s.node === 'chanWheel') break }
          s = { ...s, flags: { ...s.flags, chanFlood: true }, node: 'chanWheel', turn: 0 }
          gs = { ...s, link: null, linkT: 0 }; gotoNode(gs.node); aim(); hudStamp = -1
          return { node: gs.node, target: [...gs.codes.wheel], dial: [...gs.wheelDial], open: !!gs.flags.wheelOpen }
        },
        wheel: () => ({ dial: [...gs.wheelDial], target: [...gs.codes.wheel], open: !!gs.flags.wheelOpen, panel: gs.panelOpen }),
        // #7937 — the island's opening mechanism: the shore's standing set,
        // the dial's count, and whether the panel has kept it.
        // round-32 scout — the cabin shelf's link-stone census: which Ages
        // stand found in the save, and which stones wear their sigil lit in
        // the scene. Prose, world and save must answer the same count.
        linkStones: () => {
          const lit = new Set()
          root.traverse((o) => {
            if (o.userData && o.userData.linkSigil != null && o.material && o.material.emissiveIntensity > 0.5) lit.add(o.userData.linkSigil)
          })
          const found = agesFound(gs)
          return { found: found.length, keys: AGE_KEYS.slice(), lit: AGE_KEYS.slice().filter((k) => lit.has(k)), message: gs.message || null }
        },
        markers: () => ({ dial: gs.markerDial, standing: [...gs.codes.markers], solved: !!gs.flags.markerSolved, panel: gs.panelOpen }),
        // #7943 — the stele read probe (the handoff's runtime probe): where
        // each marker stele stands in the world, whether it is in frame, and
        // what the camera's ray meets first on the way to it — the ground
        // truth for "the groups enter the scene graph but draw nothing".
        steles: () => {
          const out = []
          root.updateMatrixWorld(true)
          camera.updateMatrixWorld(true)
          const camPos = new THREE.Vector3()
          camera.getWorldPosition(camPos)
          const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
          const rc = new THREE.Raycaster()
          const identify = (o) => ({
            d: 0,
            spot: (o.userData && o.userData.spot) || null,
            marker: o.userData && o.userData.marker != null ? o.userData.marker : null,
            stele: !!(o.userData && o.userData.markerStele),
            geo: (o.geometry && o.geometry.type) || '?',
            landmark: (o.userData && o.userData.landmark) || null,
          })
          root.traverse((o) => {
            if (!o.userData || o.userData.markerStele !== true || o.userData.marker == null) return
            const wp = new THREE.Vector3()
            o.getWorldPosition(wp)
            const col = o.children.find((c) => c.userData && c.userData.spot)
            const target = new THREE.Vector3()
            if (col) col.getWorldPosition(target)
            else target.copy(wp).add(new THREE.Vector3(0, 1.1, 0))
            const camSpace = target.clone().applyMatrix4(camera.matrixWorldInverse)
            const behind = camSpace.z > -0.1
            const ndc = target.clone().project(camera)
            const dir = target.clone().sub(camPos)
            const dist = dir.length()
            const facing = dir.clone().normalize().dot(fwd)
            const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize()
            const yawSuggest = Math.atan2(dir.dot(right), dir.dot(fwd)) * 180 / Math.PI
            rc.set(camPos, dir.clone().normalize())
            rc.near = 0.05
            rc.far = dist + 1
            const hits = rc.intersectObject(root, true)
            const first = hits.length ? hits[0] : null
            const info = first ? identify(first.object) : null
            if (info) info.d = +first.distance.toFixed(2)
            // the drawn surface under the stele: a ray down from 40 up, skipping
            // the stele's own meshes — what the camera actually meets there
            rc.set(new THREE.Vector3(wp.x, wp.y + 40, wp.z), new THREE.Vector3(0, -1, 0))
            rc.far = 80
            const isOwn = (m) => { let q = m; while (q) { if (q === o) return true; q = q.parent } return false }
            const below = rc.intersectObject(root, true).filter((h) => !isOwn(h.object)).slice(0, 3)
            const surface = below.length ? below.map((h) => ({ y: +h.point.y.toFixed(2), geo: h.object.geometry && h.object.geometry.type, sea: !!(h.object.userData && h.object.userData.isSea) })) : null
            let visChain = true
            let p = o
            while (p) { if (p.visible === false) visChain = false; p = p.parent }
            out.push({
              marker: o.userData.marker,
              world: wp.toArray().map((v) => +v.toFixed(2)),
              behind,
              facing: +facing.toFixed(2),
              ndc: [+ndc.x.toFixed(2), +ndc.y.toFixed(2), +ndc.z.toFixed(2)],
              inFrame: !behind && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z >= -1 && ndc.z <= 1,
              dist: +dist.toFixed(1),
              visChain,
              firstHit: info,
              occluded: !!(info && !info.stele && info.d < dist - 0.3),
              yawSuggest: Math.round(yawSuggest),
              terrainSurface: surface,
            })
          })
          return out
        },
        // #7963 — the occlusion probe steles() grew a general form: cast the
        // camera's ray through an NDC point and name the first surfaces it
        // meets (geometry, userData keys, top-level group), so "what hides
        // what" in any view is measured, not guessed.
        proj: (x, y, z) => {
          root.updateMatrixWorld(true)
          camera.updateMatrixWorld(true)
          const p = new THREE.Vector3(x, y, z).project(camera)
          return [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]
        },
        ray: (x, y) => {
          root.updateMatrixWorld(true)
          camera.updateMatrixWorld(true)
          const camPos = new THREE.Vector3()
          camera.getWorldPosition(camPos)
          const dir = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camPos).normalize()
          const rc = new THREE.Raycaster(camPos.clone(), dir)
          rc.near = 0.05
          rc.far = 600
          const topOf = (o) => { let q = o; while (q.parent && q.parent !== root) q = q.parent; return q }
          return {
            cam: camPos.toArray().map((v) => +v.toFixed(2)),
            fog: { near: +scene.fog.near.toFixed(1), far: +scene.fog.far.toFixed(1), col: scene.fog.color.getHexString() },
            tone: renderer.toneMappingExposure,
            hits: rc.intersectObject(root, true).slice(0, 4).map((h) => {
              const top = topOf(h.object)
              return {
                d: +h.distance.toFixed(1),
                geo: (h.object.geometry && h.object.geometry.type) || '?',
                // #8593 — the seam audit: name the surface by its own size and
                // tint, not just its type ("PlaneGeometry" alone cannot tell the
                // 96-unit chop sheet from the 400 field from the 2400 sea).
                w: (h.object.geometry && h.object.geometry.parameters && h.object.geometry.parameters.width) || 0,
                col: h.object.material && h.object.material.color ? h.object.material.color.getHexString() : '',
                // #10326 drum-tone follow-up — the wash instrument: the ray names
                // the surface, these name its SHADE (emissive write, metal/rough,
                // map) so "rust albedo renders cream" is measured term by term,
                // not guessed. Fog + exposure ride the same answer.
                em: h.object.material && h.object.material.emissive ? h.object.material.emissive.getHexString() : '',
                mt: h.object.material ? h.object.material.metalness : -1,
                rn: h.object.material ? h.object.material.roughness : -1,
                mp: h.object.material && h.object.material.map ? 1 : 0,
                op: h.object.material ? h.object.material.opacity : 1,
                ud: h.object.userData ? Object.keys(h.object.userData).join(',') : '',
                top: top === root ? 'root' : (top.name || top.type) + '#' + root.children.indexOf(top),
                at: [+h.point.x.toFixed(1), +h.point.y.toFixed(2), +h.point.z.toFixed(1)],
              }
            }),
          }
        },
        // Scout round 15 (#9859) — the mouse-reach law. For every pose of
        // every node, sweep a coarse NDC grid (what a mouse does across the
        // frame) plus one ray through each cone spot's anchor (a tagged mesh's
        // bbox center, or the pick plane's own center), and report which cone
        // spots the sweep could reach. mystviewcheck pins: an anchor that sits
        // on screen is mouse-reachable, and every spot of every node is
        // reachable in some pose. Pure: state and camera are restored.
        pickSweep: () => {
          root.updateMatrixWorld(true)
          const savedGs = gs
          const savedP = camera.position.clone()
          const savedR = new THREE.Euler().copy(camera.rotation)
          const v = new THREE.Vector3()
          const box = new THREE.Box3()
          const out = []
          const COLS = 13, ROWS = 13
          try {
            for (const id of NODE_IDS) {
              const n = NODES[id]
              for (let turn = 0; turn < 4; turn++) {
                gs = Object.assign({}, savedGs, { node: id, turn })
                camera.position.set(NODE_IX[id] * GAP + n.pos[0], n.pos[1], n.pos[2])
                camera.rotation.set(0.02, Math.PI + THREE.MathUtils.degToRad(n.yaw + turn * 90), 0)
                if (n.pitch) camera.rotateX(n.pitch)
                camera.updateMatrixWorld(true)
                // project() reads matrixWorldInverse, which the renderer only
                // refreshes per frame — the sweep moves the camera itself, so
                // the inverse must follow or every anchor lands on a stale pose.
                camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
                const reached = new Set()
                for (let i = 0; i < COLS; i++) {
                  for (let j = 0; j < ROWS; j++) {
                    const h = pickNdc(-0.96 + (1.92 * i) / (COLS - 1), -0.96 + (1.92 * j) / (ROWS - 1), false) // #10159: strict grid, no rescue
                    if (h) reached.add(h.id)
                  }
                }
                const spots = []
                for (const s of viewSpots(id, turn, savedGs.flags)) {
                  const mm = hot.find((h) => h.node === id && h.id === s.id && !h.mesh.userData.pickProxy) || hot.find((h) => h.node === id && h.id === s.id)
                  if (!mm) { spots.push({ id: s.id, onScreen: false, anchorHit: false, reached: false }); continue }
                  const dressed = !mm.mesh.userData.pickProxy
                  box.setFromObject(mm.mesh)
                  box.getCenter(v)
                  // #10239 — the bearing law needs the mesh's own world point:
                  // a spot's authored yaw IS its mesh's bearing from the node
                  // camera, atan2(dx, dz) (#10214). The gate reads world + cam
                  // and re-derives the bearing itself; the probe stays data.
                  const world = dressed ? [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)] : null
                  v.project(camera)
                  const onScreen = Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z <= 1
                  const ah = onScreen ? pickNdc(v.x, v.y, false) : null // #10159: strict — anchorHit is geometry proof
                  const anchorHit = !!(ah && ah.id === s.id)
                  const anchorNx = v.x
                  const anchorNy = v.y
                  // #10292 — off-centre anchor rays. The bbox centre is an
                  // anchor, not the law: the cage hangs high (boardCar) and
                  // the floor plates sit low (stepPlateD/E), so the centre
                  // projects off-frame while the body is a visible sliver the
                  // real mouse hits. Ray the mesh's OWN projected corners (the
                  // geometry box, through matrixWorld — the spotNdc pattern;
                  // a world-AABB corner would float off a rotated mesh) for
                  // the ones that land on screen. Strict like the grid: a
                  // corner ray is geometry proof. The gate then measures what
                  // the mouse measures, and the cone/frustum gap (the ±55°
                  // cone outrunning the frame's ~52.3° half-FOV, high/low
                  // bodies) stops reading as unreachable.
                  let cornerHit = false
                  if (!reached.has(s.id) && !anchorHit && mm.mesh.isMesh && mm.mesh.geometry) {
                    mm.mesh.updateWorldMatrix(true, false)
                    if (!mm.mesh.geometry.boundingBox) mm.mesh.geometry.computeBoundingBox()
                    const gb = mm.mesh.geometry.boundingBox
                    const cx = (gb.min.x + gb.max.x) / 2
                    const cy = (gb.min.y + gb.max.y) / 2
                    const cz = (gb.min.z + gb.max.z) / 2
                    for (let ci = 0; ci < 8 && !cornerHit; ci++) {
                      v.set(ci & 1 ? gb.max.x : gb.min.x, ci & 2 ? gb.max.y : gb.min.y, ci & 4 ? gb.max.z : gb.min.z)
                      // pull 15% toward the box centre: an exact corner
                      // projects onto the box's own edge, and a ray through
                      // it grazes the edge — degenerate, the raycaster
                      // misses. The pulled point sits strictly inside the
                      // volume, so the ray meets a face.
                      v.x += (cx - v.x) * 0.15
                      v.y += (cy - v.y) * 0.15
                      v.z += (cz - v.z) * 0.15
                      v.applyMatrix4(mm.mesh.matrixWorld)
                      v.project(camera)
                      if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z <= 1) {
                        const ch = pickNdc(v.x, v.y, false) // #10159: strict — no rescue
                        if (ch && ch.id === s.id) cornerHit = true
                      }
                    }
                  }
                  const spot = { id: s.id, dressed, onScreen, anchorHit, cornerHit, reached: reached.has(s.id) || anchorHit || cornerHit, world }
                  if (onScreen && !spot.reached) {
                    // diagnostic: the anchor's NDC, the ray's own heading, and
                    // what the ray actually meets there — a closer hot mesh of
                    // another spot, or nothing at all (the ray fell off).
                    spot.ndc = [+anchorNx.toFixed(3), +anchorNy.toFixed(3)]
                    spot.rayAz = +THREE.MathUtils.radToDeg(Math.atan2(ray.ray.direction.x, ray.ray.direction.z)).toFixed(1)
                    spot.hits = rayHits(anchorNx, anchorNy).slice(0, 6).map((h) => {
                      const e = hot.find((x) => x.mesh === h.object)
                      const q = e && NODES[id].spots.find((t) => t.id === e.id)
                      return { id: (e && e.id) || '?', proxy: !!(e && e.mesh.userData.pickProxy), d: +h.distance.toFixed(1), yaw: q ? q.yaw : null }
                    })
                  }
                  spots.push(spot)
                }
                out.push({ id, turn, cam: [+camera.position.x.toFixed(1), +camera.position.y.toFixed(1), +camera.position.z.toFixed(1)], spots })
              }
            }
          } finally {
            gs = savedGs
            camera.position.copy(savedP)
            camera.rotation.copy(savedR)
            camera.updateMatrixWorld(true)
          }
          return out
        },
        // #1024 — park in the control room at the SPECTATOR. 'all' thaws every
        // lens (a returning explorer); the default keeps only what the walk to
        // Mechanical discovered, so the harness sees sealed lenses too.
        nearSpectator: (mode) => {
          let s = freshState(gs.seed)
          for (const a of solveScript(s.codes)) {
            s = dispatch(s, a).state
            if (a.t === 'closePanel' && s.node === 'mechRoom') break
          }
          s = { ...s, node: 'mechRoom', turn: 0 }
          if (mode === 'all') {
            s = { ...s, flags: { ...s.flags, link_selenitic: true, link_stoneship: true, link_channelwood: true } }
          }
          gs = { ...s, link: null, linkT: 0 }; gotoNode(gs.node); aim(); hudStamp = -1
          return { node: gs.node, views: spectatorViews(gs) }
        },
        visions: () => ({ panel: gs.panelOpen, clock: wt, views: spectatorViews(gs).map((v) => ({ ...v, live: !!visionRefs.current[v.age] })), island: !!visionRefs.current.myst, portraits: portraitViews(gs) }),
        visionSig: (age) => {
          const cv = visionRefs.current[age]
          if (!cv) return null
          const w = cv.width, h = cv.height
          const d = cv.getContext('2d').getImageData(0, 0, w, h).data
          const cx = w / 2, cy = h / 2, rr2 = (Math.min(w, h) * 0.48 * 0.82) ** 2
          let sum = 0, lit = 0
          for (let i = 0; i < d.length; i += 16) {
            sum = (sum * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0
            const px = i / 4 % w, py = Math.floor(i / 4 / w)
            const chroma = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])
            if ((px - cx) ** 2 + (py - cy) ** 2 < rr2 && chroma > 24) lit++
          }
          return { sum, lit, t: wt }
        },
        clueStars: () => { const out = []; root.traverse((o) => { if (o.userData && o.userData.clueStar != null) out[o.userData.clueStar] = o.geometry.attributes.position.count }); return out },
        probe: () => ({ node: gs.node, nodeCount: NODE_IDS.length, flags: Object.keys(gs.flags), pages: Object.keys(gs.pages), placed: gs.placed, carry: carriedItems(gs), ending: gs.ending, ride: gs.ride, link: gs.link, bookStage: gs.bookStage }),
        rocket: () => ({ ride: gs.ride, rideT: gs.rideT, h: rocketH(gs.ride, gs.rideT), dark: darkAt(gs.ride, gs.rideT) }),
        // Audit every node's framing against its caption: the camera must sit
        // OUTSIDE all solids, no single surface may fill >=80% of the view, and
        // the caption's landmark must be in frame (visible, not occluded).
        views: (overrides) => {
          root.updateMatrixWorld(true)
          const cam = new THREE.PerspectiveCamera(72, VW / VH, 0.1, 2000)
          const ray = new THREE.Raycaster()
          const isEnv = (m) => !!m.userData.sky || (m.material && m.material.side === THREE.BackSide) || m.geometry.type === 'PlaneGeometry' || m.geometry.type === 'CircleGeometry'
          const label = (m) => (m && (m.userData.landmark || m.userData.spot || m.geometry.type)) || null
          const COLS = 10, ROWS = 6
          const out = {}
          NODE_IDS.forEach((id, idx) => {
            const n = Object.assign({}, NODES[id], overrides && overrides[id])
            const g = root.children[idx]
            const meshes = []
            g.traverse((o) => { if (o.isMesh) meshes.push(o) })
            const solid = meshes.filter((m) => !isEnv(m))
            const camPos = new THREE.Vector3(idx * GAP + n.pos[0], n.pos[1], n.pos[2])
            cam.position.copy(camPos)
            cam.rotation.set(0.02, Math.PI + THREE.MathUtils.degToRad(n.yaw), 0)
            if (n.pitch) cam.rotateX(n.pitch) // #9028 — mirror the player aim's per-node pitch
            cam.updateMatrixWorld(true)
            // buried: camera point inside a solid volume (room shells are BackSide -> the
            // player is meant to be inside them, so they are excluded from `solid`). Only
            // boxes are tested: the "inside a block" bug is a buried camera, and boxes are
            // where the island's rock/plank/building volume lives (rings/rooms are the hole).
            let buried = null
            for (const m of solid) {
              if (m.geometry.type !== 'BoxGeometry') continue
              m.updateWorldMatrix(true, false)
              const lp = camPos.clone().applyMatrix4(m.matrixWorld.clone().invert())
              if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
              if (m.geometry.boundingBox && m.geometry.boundingBox.containsPoint(lp)) { buried = m; break }
            }
            // view grid: first hit per cell over ALL meshes (occlusion-aware)
            const cnt = {}
            const lmCnt = {} // #9028 — view-grid share per landmark (the grate underfoot
            // straddles the camera plane, so a bbox/NDC box test can never pass; the
            // honest in-frame reading is the share of frame cells it answers for)
            let dom = null
            let envCells = 0
            let nearEnv = Infinity
            for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
              const u = ((i + 0.5) / COLS) * 2 - 1
              const v = -(((j + 0.5) / ROWS) * 2 - 1)
              ray.setFromCamera(new THREE.Vector2(u, v), cam)
              const h = ray.intersectObjects(meshes, false)[0]
              if (!h) continue
              // #8649 — the grid used to skip env hits entirely, so a view
              // whose frame was one wall at 0.9 units (the cabin's first pose)
              // scored a clean 0% dominant surface. Count them: envFrac is the
              // share of cells the room shell / sky / water answers.
              if (isEnv(h.object)) { envCells++; nearEnv = Math.min(nearEnv, h.distance); continue }
              const lm = h.object.userData.landmark
              if (lm) lmCnt[lm] = (lmCnt[lm] || 0) + 1
              cnt[h.object.uuid] = (cnt[h.object.uuid] || 0) + 1
              if (dom === null || cnt[h.object.uuid] > cnt[dom]) dom = h.object.uuid
            }
            const maxFrac = dom ? cnt[dom] / (COLS * ROWS) : 0
            const envFrac = envCells / (COLS * ROWS)
            // #8649 — where each spot lands in the arrival frame. The grid
            // counts surfaces, not targets: a view can pass every surface gate
            // while the room's one interaction sits behind the lens. Project
            // each spot mesh's box into NDC (corners behind the camera flag the
            // spot `behind` instead of wrapping around the frame).
            const spotNdc = {}
            for (const m of meshes) {
              const sid = m.userData.spot
              if (!sid || spotNdc[sid]) continue
              m.updateWorldMatrix(true, false)
              if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
              const gb = m.geometry.boundingBox
              const box = { behind: false, x0: 9, y0: 9, x1: -9, y1: -9 }
              for (let ci = 0; ci < 8; ci++) {
                const p = new THREE.Vector3(
                  ci & 1 ? gb.max.x : gb.min.x,
                  ci & 2 ? gb.max.y : gb.min.y,
                  ci & 4 ? gb.max.z : gb.min.z)
                p.applyMatrix4(m.matrixWorld)
                p.applyMatrix4(cam.matrixWorldInverse)
                if (p.z > -0.05) { box.behind = true; break }
                p.applyMatrix4(cam.projectionMatrix)
                box.x0 = Math.min(box.x0, p.x); box.x1 = Math.max(box.x1, p.x)
                box.y0 = Math.min(box.y0, p.y); box.y1 = Math.max(box.y1, p.y)
              }
              // #9016 — where the spot's center lands and whether the sightline
              // comes back on it. The box alone cannot tell a seated target from
              // an occluded one: the old selTop moon projected inside the arrival
              // frame while the rock shoulder hid it at every heading. The fan is
              // the landmark fan's test (a ring's or a closed door's center hides;
              // a fan over the box does not).
              const ctr = new THREE.Vector3()
              m.getWorldPosition(ctr)
              const cv = ctr.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix)
              box.cx = cv.x; box.cy = cv.y
              let hit = false
              if (!box.behind) {
                const fx0 = Math.max(box.x0, -1), fx1 = Math.min(box.x1, 1)
                const fy0 = Math.max(box.y0, -1), fy1 = Math.min(box.y1, 1)
                if (fx1 > fx0 && fy1 > fy0) {
                  for (let fi = 0; fi <= 6 && !hit; fi++) for (let fj = 0; fj <= 6 && !hit; fj++) {
                    ray.setFromCamera(new THREE.Vector2(
                      fx0 + (fx1 - fx0) * (fi / 6),
                      fy0 + (fy1 - fy0) * (fj / 6)), cam)
                    const h = ray.intersectObjects(meshes, false)[0]
                    if (h && h.object === m) hit = true
                  }
                }
              }
              box.hit = hit
              spotNdc[sid] = box
            }
            const domMesh = dom ? meshes.find((m) => m.uuid === dom) : null
            const expect = n.expect || []
            const lm = meshes.filter((m) => m.userData.landmark && expect.includes(m.userData.landmark))
            let landmarkSeen = expect.length === 0
            let dbgFirst = null
            // two ways a landmark reads as seen, unioned:
            //  a) underfoot — the straight ray to the landmark's center comes
            //     back on it (the mechCar deck grate sits at the player's feet,
            //     below a level lens, and is real);
            //  b) in-frame — a fan over the landmark's projected box comes back
            //     on it. The old single center ray could never hit a closed
            //     building (its center hides behind the door) or a ring (its
            //     center is the hole): the library and the summit gear read as
            //     "not in view" while filling the arrival frame — scout #8.
            const centerSeen = (m) => {
              const c = new THREE.Vector3()
              m.getWorldPosition(c)
              const dir = c.clone().sub(camPos)
              if (dir.lengthSq() < 1e-6) return false
              dir.normalize()
              ray.set(camPos, dir)
              const h = ray.intersectObjects(meshes, false)[0]
              return !!(h && h.object === m)
            }
            for (const m of lm) {
              if (centerSeen(m)) { landmarkSeen = true; break }
              m.updateWorldMatrix(true, false)
              if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
              const gb = m.geometry.boundingBox
              let x0 = 9, y0 = 9, x1 = -9, y1 = -9, front = 0
              for (let ci = 0; ci < 8; ci++) {
                const p = new THREE.Vector3(
                  ci & 1 ? gb.max.x : gb.min.x,
                  ci & 2 ? gb.max.y : gb.min.y,
                  ci & 4 ? gb.max.z : gb.min.z)
                p.applyMatrix4(m.matrixWorld)
                p.applyMatrix4(cam.matrixWorldInverse)
                if (p.z > -0.05) continue // corner behind the eye: drop it
                front++
                p.applyMatrix4(cam.projectionMatrix)
                x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x)
                y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
              }
              if (!front) continue
              x0 = Math.max(x0, -1); x1 = Math.min(x1, 1)
              y0 = Math.max(y0, -1); y1 = Math.min(y1, 1)
              if (x1 <= x0 || y1 <= y0) continue
              for (let fi = 0; fi <= 6; fi++) for (let fj = 0; fj <= 6; fj++) {
                ray.setFromCamera(new THREE.Vector2(
                  x0 + (x1 - x0) * (fi / 6),
                  y0 + (y1 - y0) * (fj / 6)), cam)
                const h = ray.intersectObjects(meshes, false)[0]
                if (dbgFirst === null && h) dbgFirst = label(h.object)
                if (h && h.object === m) { landmarkSeen = true; break }
              }
              if (landmarkSeen) break
            }
            // #8203 — the light law's data: every PointLight in the view and
            // the dimmest hot spot's irradiance (Σ I/d², inverse-square, zero
            // past the light's own distance). Interiors must read at a glance;
            // the law itself lives in mystviewcheck.
            const litSrc = []
            g.traverse((o) => {
              if (o.isPointLight) litSrc.push({ p: o.getWorldPosition(new THREE.Vector3()), i: o.intensity, d: o.distance })
            })
            let minLit = Infinity
            for (const m of meshes) {
              // #9859 — the light law measures the surfaces the player sees.
              // The invisible pick planes wear the spot tag so the ray hits
              // them, but they are not surfaces: sampling them would read the
              // room as dark (they sit 12 units out, past every PointLight's
              // own distance). Only dressed geometry answers the light law.
              if (!m.userData.spot || m.userData.pickProxy) continue
              const p = m.getWorldPosition(new THREE.Vector3())
              let e = 0
              for (const s of litSrc) {
                const d2 = p.distanceToSquared(s.p)
                if (s.d > 0 && d2 > s.d * s.d) continue
                e += s.i / Math.max(1, d2)
              }
              minLit = Math.min(minLit, e)
            }
            // #8478 — the clue law's data: how many of the view's true stars
            // land inside the frame. A clue the camera never frames is not a
            // clue (#8478: the cave's dome stars rode above every pose it had).
            let starsInFrame = 0
            g.traverse((o) => {
              if (!o.userData || o.userData.trueStar == null) return
              const p = o.getWorldPosition(new THREE.Vector3()).project(cam)
              if (p.x >= -1 && p.x <= 1 && p.y >= -1 && p.y <= 1 && p.z < 1) starsInFrame++
            })
            out[id] = {
              buried: !!buried,
              buriedMesh: buried ? label(buried) : null,
              maxFrac: Math.round(maxFrac * 100) / 100,
              envFrac: Math.round(envFrac * 100) / 100,
              nearEnv: nearEnv === Infinity ? -1 : Math.round(nearEnv * 100) / 100,
              spotNdc,
              dominant: domMesh ? label(domMesh) : null,
              expect,
              landmarkSeen,
              landmarkFrac: Object.fromEntries(Object.entries(lmCnt).map(([k, v]) => [k, Math.round((v / (COLS * ROWS)) * 100) / 100])),
              dbgFirst,
              starsInFrame,
              lit: { n: litSrc.length, min: minLit === Infinity ? -1 : Math.round(minLit * 1000) / 1000 },
              pass: !buried && maxFrac < 0.8 && landmarkSeen,
            }
          })
          return out
        },
        // #9181 — the shell law's eyes: render each interior's arrival frame
        // through the probe camera (the player camera's own fov and aspect) and
        // read the frame's luminance percentiles off the canvas —
        // preserveDrawingBuffer is on, so the readback is real pixels with fog
        // and tone mapping included. The fade is a CSS filter on the canvas,
        // never a scene quad, so the frame read here is the clean frame.
        lum: (ids) => {
          const c2 = document.createElement('canvas')
          c2.width = 160; c2.height = 90
          const g2 = c2.getContext('2d')
          const cam = new THREE.PerspectiveCamera(72, VW / VH, 0.1, 2000)
          const fogC = scene.fog.color.clone(), fogN = scene.fog.near, fogF = scene.fog.far
          const out = {}
          for (const id of ids) {
            const n = NODES[id]
            cam.position.set(NODE_IX[id] * GAP + n.pos[0], n.pos[1], n.pos[2])
            cam.rotation.set(0.02, Math.PI + THREE.MathUtils.degToRad(n.yaw), 0)
            if (n.pitch) cam.rotateX(n.pitch)
            cam.updateMatrixWorld(true)
            const at = atmosphere(id)
            scene.fog.color.set(at.fog.color); scene.fog.near = at.fog.near; scene.fog.far = at.fog.far
            renderer.render(scene, cam)
            g2.drawImage(renderer.domElement, 0, 0, 160, 90)
            const d = g2.getImageData(0, 0, 160, 90).data
            const lum = []
            for (let p = 0; p < d.length; p += 4) lum.push(0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2])
            lum.sort((a, b) => a - b)
            out[id] = { p10: Math.round(lum[(lum.length * 0.1) | 0]), p50: Math.round(lum[(lum.length * 0.5) | 0]) }
          }
          scene.fog.color.copy(fogC); scene.fog.near = fogN; scene.fog.far = fogF
          return out
        },
        // #11573 scout round 34 — the tiling law's eyes: every architecture
        // stone surface (userData.stoneTile) wears a cloned map tiled at
        // masonry scale. A repeat of 1 on one is the smeared-stone bug's
        // signature — stoneD is freq-2 noise, and one full UV stretched over
        // a 17 m drum smears into cloud-like blobs (the #8774 law, which the
        // cabin's planks already learned).
        stoneTiles: () => {
          let n = 0, min = 99
          scene.traverse((o) => {
            if (!o.isMesh || !o.userData.stoneTile) return
            n++
            const r = o.material.map && o.material.map.repeat
            if (r) min = Math.min(min, r.x, r.y)
          })
          return { n, min }
        },
        // #10243 — the motion census, as a gate: hash each view's arrival frame
        // at two world instants (the round-20 scout's t+1.3s / t+3.6s law) — a
        // view whose two hashes match wears no living mechanism. The anim law
        // is pure in t, so applying it at t1 then t2 and rendering is exactly
        // what the loop would show at those instants; the live clock is handed
        // the world back after, so the next frame is untouched.
        motion: (ids, t1 = 1.3, t2 = 3.6) => {
          const c2 = document.createElement('canvas')
          c2.width = 160; c2.height = 90
          const g2 = c2.getContext('2d')
          const cam = new THREE.PerspectiveCamera(72, VW / VH, 0.1, 2000)
          const fogC = scene.fog.color.clone(), fogN = scene.fog.near, fogF = scene.fog.far
          const grab = () => {
            g2.drawImage(renderer.domElement, 0, 0, 160, 90)
            return g2.getImageData(0, 0, 160, 90).data
          }
          const hashOf = (d) => {
            let h = 2166136261
            for (let i = 0; i < d.length; i += 4) { h ^= d[i]; h = Math.imul(h, 16777619); h ^= d[i + 1]; h = Math.imul(h, 16777619); h ^= d[i + 2]; h = Math.imul(h, 16777619) }
            return h >>> 0
          }
          const out = {}
          for (const id of ids) {
            const n = NODES[id]
            cam.position.set(NODE_IX[id] * GAP + n.pos[0], n.pos[1], n.pos[2])
            cam.rotation.set(0.02, Math.PI + THREE.MathUtils.degToRad(n.yaw), 0)
            if (n.pitch) cam.rotateX(n.pitch)
            cam.updateMatrixWorld(true)
            const at = atmosphere(id)
            scene.fog.color.set(at.fog.color); scene.fog.near = at.fog.near; scene.fog.far = at.fog.far
            for (const a of anim) a.f(t1)
            renderer.render(scene, cam)
            const d1 = grab(), h1 = hashOf(d1)
            for (const a of anim) a.f(t2)
            renderer.render(scene, cam)
            const d2 = grab(), h2 = hashOf(d2)
            // #10326 — the census reports its margin, not only its verdict:
            // px = pixels the two instants disagree on, worstDelta = the
            // largest per-channel gap among them. A view that breathes by a
            // single quantized step is one slow rasterizer away from a
            // byte-identical pair; the margin says how far it stands from that.
            let px = 0, worstDelta = 0
            for (let i = 0; i < d1.length; i += 4) {
              let diff = false
              for (let k = 0; k < 3; k++) { const dd = Math.abs(d1[i + k] - d2[i + k]); if (dd) { diff = true; if (dd > worstDelta) worstDelta = dd } }
              if (diff) px++
            }
            out[id] = { moved: h1 !== h2, px, worstDelta }
          }
          scene.fog.color.copy(fogC); scene.fog.near = fogN; scene.fog.far = fogF
          for (const a of anim) a.f(wt)
          return out
        },
        // projected into client css px (the same letterbox math pick() runs),
        // so a phone-scale check can name the spots too thin for a thumb and
        // prove the rescue turns a near-miss into a hit.
        tapBoxes: () => {
          // #11978 — during the book act the boxes are the book's own meshes,
          // projected through the book's camera: the phone driver taps the
          // cover and the page exactly as it taps the island's spots.
          const bookMode = !!gs.bookStage
          const cam = bookMode ? book.cam : camera
          const spots = bookMode ? book.hots : hotList()
          root.updateMatrixWorld(true)
          if (bookMode) { book.pose(gs.bookStage); book.update(10); book.scene.updateMatrixWorld(true) } // pose + settle the swing + world matrices current before Box3 reads them (#12140: a tap mid-swing lands where the cover WILL be)
          cam.updateMatrixWorld(true)
          cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
          const r = canvas.getBoundingClientRect()
          const m = containMap(VW, VH, r.width, r.height)
          const toClient = (v) => ({
            x: r.left + m.ox + ((v.x + 1) / 2) * VW * m.s,
            y: r.top + m.oy + ((1 - v.y) / 2) * VH * m.s,
          })
          const box = new THREE.Box3()
          const v = new THREE.Vector3()
          const out = []
          for (const e of spots) {
            box.setFromObject(e.mesh)
            let behind = 0
            const pts = []
            for (let ci = 0; ci < 8; ci++) {
              v.set(ci & 1 ? box.max.x : box.min.x, ci & 2 ? box.max.y : box.min.y, ci & 4 ? box.max.z : box.min.z)
              v.applyMatrix4(cam.matrixWorldInverse)
              if (v.z > -0.05) { behind++; continue }
              v.applyMatrix4(cam.projectionMatrix) // view → NDC (project() would re-apply the inverse)
              pts.push(toClient(v))
            }
            if (!pts.length) { out.push({ id: e.id, proxy: !!e.mesh.userData.pickProxy, onScreen: false }); continue }
            const xs = pts.map((p) => p.x)
            const ys = pts.map((p) => p.y)
            const x0 = Math.min(...xs); const x1 = Math.max(...xs)
            const y0 = Math.min(...ys); const y1 = Math.max(...ys)
            out.push({
              id: e.id,
              proxy: !!e.mesh.userData.pickProxy,
              behind,
              x: Math.round(x0), y: Math.round(y0),
              w: Math.round(x1 - x0), h: Math.round(y1 - y0),
              onScreen: xs.some((x) => x >= 0 && x <= r.width) && ys.some((y) => y >= 0 && y <= r.height),
            })
          }
          return { rect: { left: r.left, top: r.top, width: r.width, height: r.height }, scale: m.s, boxes: out }
        },
        // #round-24 scout — the geometry-less tag audit: every spot tag in the
        // built world, with the meshes that wear none reported. A Group-tagged
        // spot is doubly dead — the ray never hits a Group and thumbRescue
        // throws reading its boundingSphere — so the class gets one loud gate
        // (mystviewcheck reads this) instead of another silent blind spot.
        geoSpots: () => {
          const bad = []
          root.children.slice(0, NODE_IDS.length).forEach((g, idx) => {
            g.traverse((o) => { if (o.userData.spot && !o.geometry) bad.push({ node: NODE_IDS[idx], id: o.userData.spot, type: o.type }) })
          })
          return bad
        },
        // #10987 scout round 30 — the island's warm-light census: which view
        // groups carry a lantern (the emissive glass with its wash light as a
        // child, the #8687 law). The look page gives every frame one warm
        // light; the island's outdoor views each promised theirs, and the cut
        // at cliffPath was the one frame that never got it.
        isleLanterns: () => {
          const out = {}
          root.children.slice(0, NODE_IDS.length).forEach((g, idx) => {
            let n = 0
            g.traverse((o) => { if (o.userData.flicker && o.children.some((c) => c.isPointLight)) n++ })
            out[NODE_IDS[idx]] = n
          })
          return out
        },
        // #11021 — the beach wreck's census: which named parts the hull
        // carries. The caption promises a rotted boat and the cliff path's
        // label "the wrecked boat on the beach", so the world must answer
        // with a hull's named parts — keel, stem, sternpost, frames,
        // fittings — not a featureless lump (mystviewcheck reads this).
        wreckParts: () => {
          const out = {}
          const gi = NODE_IDS.indexOf('beach')
          if (gi >= 0 && root.children[gi]) {
            root.children[gi].traverse((o) => {
              if (o.userData.wreck) out[o.userData.wreck] = (out[o.userData.wreck] || 0) + 1
            })
          }
          return out
        },
        // #11025 — the wreck's breath: how many of its named parts ride the
        // wind's phase law (#8681). The hull stays still and dry by the wash
        // law's beach exception, so the breath rides the dressing — fittings,
        // loose boards, the stem's perch gull. A wreck with no creaking part
        // reads as frozen scenery while the shore breathes (mystviewcheck).
        wreckBreath: () => {
          let n = 0
          const gi = NODE_IDS.indexOf('beach')
          if (gi >= 0 && root.children[gi]) {
            root.children[gi].traverse((o) => { if (o.userData.wreck && o.userData.sway) n++ })
          }
          return n
        },
        // #10159 — pick by client coords: the exact math pick() runs (letterbox
        // → NDC → pickNdc with rescue on), returned as the spot id or null.
        pickAt: (cx, cy) => {
          // #11978 — during the book act the book answers the pick, not the
          // island behind it.
          if (gs.bookStage) return bookPickAt(cx, cy)
          const r = canvas.getBoundingClientRect()
          const m = containMap(VW, VH, r.width, r.height)
          const nx = ((cx - r.left - m.ox) / (VW * m.s)) * 2 - 1
          const ny = -((cy - r.top - m.oy) / (VH * m.s)) * 2 + 1
          const h = pickNdc(nx, ny)
          return h ? h.id : null
        },
      }
      mountDbg({
        title: 'MYST',
        getState: () => [`node ${gs.node} turn ${gs.turn}`, `pages held ${Object.keys(gs.pages).length} · red ${gs.placed.red} blue ${gs.placed.blue}`, gs.message.slice(0, 80)],
        actions: [
          { label: 'PROGNOSIS', run: () => { const w = runSolver(); return w.ending === 'atrus' ? 'puzzles still winnable from scratch' : 'NOT winnable' } },
          { label: 'pages home', run: () => { AGE_LIST.forEach((a) => { gs.flags[`pageRed_${a}`] = true; gs.flags[`pageBlue_${a}`] = true }); gs.pages = {}; gs.placed.red = AGE_LIST.length; gs.placed.blue = AGE_LIST.length; return 'all eight pages rest in the books' } },
          { label: 'goto library', run: () => { gs.node = 'library'; gotoNode('library'); aim(); hudStamp = -1; return 'library' } },
          { label: 'white page', run: () => { gs.flags.whitePage = true; return 'the white page appears' } },
        ],
      })
    }

    // #1473: production-safe feedback state (seed for replay), every build.
    // Score is pages returned to the books (#7967: a hand carries one page at
    // a time, so holding is not progress — returning is); the notebook keeps
    // the seed across visits.
    exposeFeedbackState(() => ({
      tick: playTick, score: gs.placed.red + gs.placed.blue, done: !!gs.ending,
      seed: gs.seed, node: gs.node,
    }))

    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(lensRaf)
      unexposeFeedbackState()
      window.removeEventListener('mystclose', onCloseEv)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('virtualcontrols', onPad)
      canvas.removeEventListener('pointerdown', onPointer)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      canvas.removeEventListener('touchstart', onCanvasTouch)
      touchRef.current = null; hoverRef.current = null; queuedTapRef.current = []
      if (import.meta.env.DEV) { unmountDbg(); delete window.__mystTest }
      if (watchToastTimer) clearTimeout(watchToastTimer)
      renderer.dispose()
      if (canvas.parentNode === wrap) wrap.removeChild(canvas)
    }
  }, [setMode])

  useEffect(() => { pausedRef.current = paused }, [paused])

  // #10326 item 1 — when the Spectator panel mounts, paint its lenses at
  // once: a slow 3D frame can take seconds, and the suite must not wait on
  // it to see a live lens. The chain keeps ticking from here.
  useEffect(() => {
    if (hud.panel === 'spectator' && lensNowRef.current) lensNowRef.current()
  }, [hud.panel])

  const dots = (n) => '●'.repeat(n) + '○'.repeat(Math.max(0, 4 - n))
  const heldBy = (c) => AGE_LIST.filter((a) => hud.pages?.[`${c}:${a}`])

  return (
    <div className="absolute inset-0 bg-black overflow-hidden font-mono select-none" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
      <div ref={stageRef} className="absolute inset-0" />

      {/* #9335 — the focus ring: the keyboard focus cue's in-scene anchor. The
          frame loop writes its transform every frame while the focus is set
          (via 'key'); the band below still names the spot. Mouse hover keeps
          the 1993 cursor's job and touch keeps the press cue — this ring is
          the keyboard player's eye. */}
      {screen === 'play' && !hud.ending && hoverSpot && hoverSpot.via === 'key' && (
        <div ref={focusMarkRef} data-mystmark={hoverSpot.id} className="absolute left-0 top-0 z-10 pointer-events-none" style={{ opacity: 0, transition: 'opacity 120ms linear' }}>
          <div className="w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300/85 shadow-[0_0_10px_rgba(252,211,77,0.45)] animate-pulse" />
        </div>
      )}

      {/* #1031 — the linking-book starfield: the page cover rushes up, the
        seam of light opens, and the Ages wheel past until the destination
        resolves. The node swaps underneath; the pad and keys are mute. */}
      {hud.link && screen === 'play' && !hud.ending && (
        <canvas
          ref={linkRef}
          data-linkfx={hud.link}
          width={VW}
          height={VH}
          className="absolute inset-0 w-full h-full object-contain z-[45]"
          style={{ pointerEvents: 'none' }}
        />
      )}

      {screen === 'play' && !hud.ending && (
        <>
          {/* #3688 chrome clearance (#4077 doctrine,  extended past the WATCH
              pill): ARCADE/FEEDBACK occupy the left corner y12-73, and PAUSE/PADS/
              WATCH the right corner y12-120 — the page counter starts below the
              tallest stack instead of underneath the chrome. */}
          <div className="absolute left-0 right-0 flex justify-between px-4 py-1 text-[11px] tracking-widest text-amber-100/80 pointer-events-none" style={{ top: 'calc(7.75rem + var(--sat, 0px))' }}>
            {/* #10390 round 23 — the phone HUD read law: the carry chips are
                adjacent <span>s, so with no whitespace between them there is
                no soft-wrap opportunity and the right item's min-content is
                the whole run — at 390 css px it overflowed the viewport by
                ~313 px, clipped mid-word, while the dots squeezed to a
                vertical stack. The right item is now a wrapping flex row
                (gap-x-2 keeps the desktop spacing the mr-2 gave) and the
                dots refuse to wrap; mystviewcheck pins both. */}
            <div data-huddots className="shrink-0 whitespace-nowrap"><span className="text-red-400">RED {dots(hud.placed?.red || 0)}</span> <span className="text-blue-300 ml-3">BLUE {dots(hud.placed?.blue || 0)}</span></div>
            <div data-hudcarry className="flex min-w-0 flex-wrap justify-end gap-x-2">
              {heldBy('red').length > 0 && <span className="text-red-400">holding R:{heldBy('red').length}</span>}
              {heldBy('blue').length > 0 && <span className="text-blue-300">holding B:{heldBy('blue').length}</span>}
              {/* #9251 item 2 — the carried-items readout: what the hand holds
                  beyond pages. Render-only; the flags do the talking. */}
              {(hud.carry || []).map((c) => (
                <span key={c.key} data-carry={c.key} className={c.kind === 'gear' ? 'text-amber-300/90' : CARRY_TONE[c.key] || 'text-amber-100/80'}>
                  {c.kind === 'gear' ? `⚙${c.age}` : CARRY_LABEL[c.key] || c.key}
                </span>
              ))}
              {AGE_LIST.filter((a) => hud.links?.[a]).map((a) => <span key={a} className="text-emerald-300/70 uppercase">{a}</span>)}
            </div>
          </div>
          {/* #8920 — on a phone the pad owns the bottom band; --vcpad-h (published
              by VirtualControls while the bar is drawn) lifts this message above
              it. Unset on desktop: the bar stays at the foot, as the original's.
              #10658 — the band is display-only (message + press/focus cue, no
              handler of its own), so it must not eat the click underneath: the
              mechanical room's floor plates sit in this bottom strip, and a
              mouse tap there died on the black bar instead of pressing the
              plate — the point-and-click contract (#9859) says every spot
              answers the mouse where it sits on screen. */}
          <div className="absolute left-0 right-0 bg-black/70 px-4 py-2 text-[13px] text-amber-50/90 min-h-[52px] pointer-events-none" style={{ bottom: 'var(--vcpad-h, 0px)', paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}>
            {/* #7896 item 3: the touch press cue — the spot under the finger,
                named, until the finger lifts. #9314: the keyboard focus cue
                rides the same band — ArrowDown cycles it, the suffix names
                the activating key. No desktop mouse counterpart: the cursor
                already does that job there. */}
            {hoverSpot && (
              <div data-mysthover={hoverSpot.id} className="text-[11px] text-amber-300/90 mb-0.5">
                ▸ {hoverSpot.label} — {hoverSpot.via === 'key' ? '▲ to examine' : 'lift to look'}
              </div>
            )}
            {hud.message}
          </div>
        </>
      )}

      {hud.panel === 'markers' && screen === 'play' && (
        <Panel title="THE FORECHAMBER PANEL — the island's count" onClose={() => closeHud(false)} skin="stone" ink="#e8c37a">
          <div className="text-center text-[11px] tracking-widest text-amber-100/70 mb-1 uppercase">How many markers stand about the shore?</div>
          <div className="flex flex-wrap gap-6 justify-center my-2 items-center">
            <button className="px-4 py-2 border border-amber-500 text-amber-200 text-2xl" onClick={() => ctl.current?.action({ t: 'dial', pad: 'markers', i: 0 })}>
              {hud.markerDial}
            </button>
            <button className="px-4 py-2 border border-amber-300 text-amber-100 text-sm tracking-widest" onClick={() => ctl.current?.action({ t: 'markersSet' })}>
              SET THE COUNT
            </button>
          </div>
          {/* #10326 item 4C — the panel's own voice. A wrong throw answers in
              hud.message, but the bottom band hides behind this panel's scrim:
              the setter threw into silence. The book panel reads its message
              inline; the setter reads its too. */}
          {hud.message && <div className="my-1 text-sm text-amber-100/90">{hud.message}</div>}
          <div className="text-sm text-amber-200/75">walk the shore and count the markers that hold light · the lever throws only the count you set · A / Enter closes</div>
        </Panel>
      )}
      {hud.panel === 'safe' && screen === 'play' && (
        <Panel title="IRON SAFE — three dials" onClose={() => closeHud(false)} skin="iron" ink="#fbbf24">
          <div className="flex flex-wrap gap-6 justify-center my-2">
            {/* #13408 — the dial button turns the LIVE digit: it passes no `v`, so
                the reducer increments s.safeDial itself. Setting v from the stale
                hud.dial snapshot dropped rapid clicks — two clicks inside one frame
                read the same digit and dispatched the same v, and a lagging HUD
                could even turn the dial backwards. Sphere/star/wheel/markers all
                omit v the same way; the safe was the lone exception. */}
            {[0, 1, 2].map((i) => (
              <button key={i} className="px-4 py-2 border border-amber-500 text-amber-200 text-2xl" onClick={() => ctl.current?.action({ t: 'dial', pad: 'safe', i })}>
                {hud.dial[i]}
              </button>
            ))}
          </div>
          <div className="text-sm text-amber-200/75">tap a dial to click it forward · A / Enter closes</div>
        </Panel>
      )}
      {hud.panel === 'sphere' && screen === 'play' && (
        <Panel title="THE SPHERE — four ring dials" onClose={() => closeHud(false)} skin="stone" ink="#34d399">
          <div className="flex flex-wrap gap-4 justify-center my-2 items-center">
            {(hud.sphere || []).map((v, i) => (
              <button key={i} className={`px-3 py-2 border text-xl ${singRing === i ? 'border-amber-300 bg-emerald-500/40 text-amber-100' : 'border-emerald-500 text-emerald-200'}`} onClick={() => { sfxTone((v + 1) % 4); ctl.current?.action({ t: 'dial', pad: 'sphere', i }) }}>
                {v < 0 ? '·' : v + 1}
              </button>
            ))}
          </div>
          <div className="text-sm text-emerald-200/75">listen to the four posts, set the rings to match · the ring that lights answers the post that sings</div>
        </Panel>
      )}
      {hud.panel === 'star' && screen === 'play' && (
        <Panel title="STAR PANEL — points of light" onClose={() => closeHud(false)} skin="stone" ink="#7dd3fc" low dim={0.45}>
          <div className="flex flex-wrap gap-4 justify-center my-2">
            {(hud.star || []).map((v, i) => (
              <button key={i} className="px-3 py-2 border border-sky-400 text-sky-200 text-xl" onClick={() => ctl.current?.action({ t: 'dial', pad: 'star', i })}>
                {'✦'.repeat(v || 0) || '·'}
              </button>
            ))}
          </div>
          <div className="text-sm text-sky-200/75">the dome over the panel holds this save's four true stars — set each dial to its star's size</div>
        </Panel>
      )}
      {hud.panel === 'wheel' && screen === 'play' && (
        <Panel title="THE STAR WHEEL — three rings of stars" onClose={() => closeHud(false)} skin="stone" ink="#2dd4bf">
          <div className="flex flex-wrap gap-4 justify-center my-2">
            {(hud.wheel || new Array(WHEEL_RINGS).fill(0)).map((v, i) => (
              <button key={i} className="px-3 py-2 border border-teal-400 text-teal-100" onClick={() => ctl.current?.action({ t: 'dial', pad: 'wheel', i })}>
                <span className="block text-[10px] uppercase tracking-widest text-teal-300/70">{['outer', 'middle', 'inner'][i]}</span>
                <span className="block text-lg leading-tight">✦ {WHEEL_POINTS[v]}pt</span>
              </button>
            ))}
          </div>
          <div className="text-sm text-teal-200/75">click a ring to turn it one notch · the drum in the observatory keeps this island's sky: outer, middle, inner — the points must match the stars · A / Enter closes</div>
        </Panel>
      )}
      {hud.panel === 'switches' && screen === 'play' && (
        <Panel title="SWITCH PANEL — five iron levers" onClose={() => closeHud(false)} skin="iron" ink="#f59e0b">
          <div className="flex flex-wrap gap-4 justify-center my-2">
            {(hud.switches || []).map((v, i) => (
              <button key={i} className={`px-3 py-3 border text-lg ${v ? 'bg-amber-500/40 border-amber-300 text-amber-100' : 'border-zinc-500 text-zinc-400'}`} onClick={() => ctl.current?.action({ t: 'toggle', i })}>
                {v ? '▲' : '▼'}
              </button>
            ))}
          </div>
          <div className="text-sm text-amber-200/75">each lever throws its neighbours too — light them all</div>
        </Panel>
      )}
      {hud.panel === 'gears' && screen === 'play' && (
        <Panel title="THE GEAR WALL — five brass slots" onClose={() => closeHud(false)} skin="brass" ink="#fbbf24">
          <div className="flex flex-col gap-2 justify-center my-2 sm:flex-row sm:flex-wrap">
            {(hud.gears || []).map((g) => (
              <button key={g.key} disabled={g.fixed} data-seat={g.key}
                className={`px-3 py-2 border text-left ${g.fixed ? 'border-zinc-700 text-zinc-500' : g.seated ? 'bg-amber-500/40 border-amber-300 text-amber-100' : g.held ? 'border-amber-500 text-amber-200' : 'border-zinc-500 text-zinc-400'}`}
                onClick={() => ctl.current?.action({ t: 'seat', key: g.key })}>
                <span className="block text-[10px] uppercase tracking-widest opacity-70">{g.age}</span>
                <span className="block text-sm leading-tight">{g.seated ? '◆' : g.held ? '⬤' : '◇'} {g.sigil}</span>
                <span className="block text-[10px] opacity-60">{g.fixed ? 'rides its slot — never left' : g.seated ? 'seated — tap to lift' : g.held ? 'in your hand — tap to seat' : 'empty'}</span>
              </button>
            ))}
          </div>
          <div className="text-sm text-amber-200/75">a gear drops only into the slot it is stamped for · five ride the drive, and behind them something counts · A / Enter closes</div>
        </Panel>
      )}
      {hud.panel === 'spectator' && screen === 'play' && (
        <Panel title="THE SPECTATOR — a sphere of other ages" onClose={() => closeHud(false)} skin="stone" ink="#7dd3fc">
          <div className="my-2 text-sm min-h-[3rem] text-sky-200">{hud.message}</div>
          {/* #1027 — a taller single-column stack on phones (portrait), two
            columns on wider screens. Each lens paints at 2× its on-screen size
            so the gear teeth, the ship and the wheel hold their detail on a
            low-quality phone screen. #9251 item 4 — on a phone the pane fills
            its column (.myst-lens) instead of sitting small in dead space;
            the frame loop resizes the backing to keep the 2× law. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 justify-items-center mb-1">
            {(hud.visions || []).map((v) => (
              <div key={v.age} className="text-center w-full">
                <canvas
                  ref={(el) => { visionRefs.current[v.age] = el }}
                  data-vision={v.age}
                  data-unlocked={v.unlocked ? '1' : '0'}
                  width={304}
                  height={228}
                  className="block mx-auto myst-lens"
                />
                <div className={`text-[10px] uppercase tracking-widest mt-1 ${v.unlocked ? 'text-amber-200/80' : 'text-zinc-500'}`}>
                  {v.unlocked ? v.age : 'sealed'}
                </div>
              </div>
            ))}
          </div>
          {/* #838 item 7 — the dome carries home and the brothers: the island
            optic (never sealed — you stand on it) and the two portraits, whose
            static heals two tears per page returned to the right book. */}
          <div className="flex gap-3 justify-center items-end mt-2">
            <div className="text-center">
              <canvas
                ref={(el) => { visionRefs.current.myst = el }}
                data-vision="myst"
                width={240}
                height={180}
                className="block"
                style={{ width: 120, height: 90 }}
              />
              <div className="text-[10px] uppercase tracking-widest mt-1 text-amber-200/80">myst — home</div>
            </div>
            {(hud.portraits || []).map((pv) => (
              <div key={pv.book} className="text-center">
                <canvas
                  ref={(el) => { portraitRefs.current[pv.book] = el }}
                  data-portrait={pv.book}
                  data-placed={pv.placed}
                  width={152}
                  height={228}
                  className="block"
                  style={{ width: 76, height: 114 }}
                />
                <div className={`text-[10px] uppercase tracking-widest mt-1 ${pv.placed >= 4 ? 'text-amber-200/80' : 'text-zinc-500'}`}>
                  {pv.who} · {pv.placed}/4
                </div>
              </div>
            ))}
          </div>
          <div className="text-sm text-sky-200/75">ages, all of them — worlds inside books · a lens clears when you walk its age · the portraits heal as pages come home · A / Enter closes</div>
        </Panel>
      )}
      {hud.panel === 'soundbook' && screen === 'play' && (
        <Panel title="THE SOUND-BOOK — six painted pages" onClose={() => closeHud(false)} skin="stone" ink="#34d399">
          <div className="flex flex-wrap gap-3 justify-center my-2 items-baseline">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <button key={i} className="px-2 py-2 border border-emerald-600 text-emerald-200" style={{ fontSize: `${26 - i * 3}px` }} onClick={() => ctl.current?.action({ t: 'echo', i })}>
                ●
              </button>
            ))}
          </div>
          <div className="text-sm text-emerald-200/75">biggest stone, lowest note — the path's order, page by page · A / Enter closes</div>
        </Panel>
      )}
      {hud.book && screen === 'play' && (
        <Panel
          title={hud.book === 'red' ? 'THE RED BOOK — Sirrus' : 'THE BLUE BOOK — Achenar'}
          onClose={() => closeHud(false)}
          skin="page"
          seam={tintHex(hud.book === 'red' ? 'trapRed' : 'trapBlue')}
          ink={LINK_PALETTE[hud.book === 'red' ? 'trapRed' : 'trapBlue'].ink}
          inkText={hud.book === 'red' ? '#7f1d1d' : '#1e3a8a'}
        >
          {/* #10326 item 4B — the trap voice garbles only at zero pages (the
              design); from the first page home the line is fully legible. The
              old /4 ramp left 0.75/0.5/0.25px on readable lines — soft at
              every count short of four, so the voice never seemed to resolve. */}
          <div className="my-2 text-sm min-h-[3rem]" style={{ color: hud.book === 'red' ? '#7f1d1d' : '#1e3a8a', filter: `blur(${(hud.placed[hud.book] || 0) === 0 ? 1 : 0}px)` }}>
            {hud.message}
          </div>
          <div className="text-xs" style={{ color: '#57432a' }}>pages returned: {dots(hud.placed[hud.book] || 0)} · the words clear as the pages come home</div>
        </Panel>
      )}

      {screen === 'attract' && (
        <div onPointerDown={tapToStart} className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/40 to-black/80 flex flex-col items-center justify-center text-center p-6 [html[data-rotate-hint]_&]:invisible">
          <h1 className="text-6xl font-bold tracking-[0.5em] text-amber-100 drop-shadow-[0_0_18px_rgba(255,190,90,0.6)] mb-8">MYST</h1>
          {/* #1027 — the Spectator shot: the four lenses, live, on the title
            screen. Small and dimmed — the title stays the hero. */}
          <div className="flex gap-2 mb-6 opacity-70">
            {AGE_LIST.map((a) => (
              <canvas
                key={a}
                ref={(el) => { attractRefs.current[a] = el }}
                data-attract-vision={a}
                width={120}
                height={90}
                className="block"
                style={{ width: 60, height: 45 }}
              />
            ))}
          </div>
          <AttractMessage className="mb-8 text-amber-200/70 max-w-xl tracking-wide" messages={MESSAGES} />
          <p className="text-lg animate-pulse text-amber-300">{PRESS}</p>
        </div>
      )}

      {/* #10159 — the card carries the fall. The trap field now ends in the
        brother's colour flooding the sky (link.js holdK); the fate screen
        arrives inside that colour — the veil deepens first, then the headline
        rises out of it, then the message, then the prompt. A normal ending
        keeps its black veil but rides the same arrival, so the handoff from
        field to card is one gesture, not a cut. The h1 text and the Space
        path are untouched (#838 law, mystplay's trap leg reads both). */}
      {screen === 'ending' && (
        <div
          onPointerDown={tapToStart}
          className={`absolute inset-0 flex flex-col items-center justify-center text-center p-8 ${hud.ending === 'sirrus' || hud.ending === 'achenar' ? '' : 'bg-black/85'}`}
          style={hud.ending === 'sirrus' || hud.ending === 'achenar'
            ? { background: `radial-gradient(ellipse at 50% 42%, ${hud.ending === 'sirrus' ? 'rgba(153,27,27,0.50)' : 'rgba(30,64,175,0.50)'} 0%, rgba(2,2,6,0.94) 68%)`, animation: 'myst-veil 1s ease both' }
            : { animation: 'myst-veil 0.7s ease both' }}
        >
          <h1
            className={`text-3xl font-bold mb-4 ${hud.ending === 'atrus' || hud.ending === 'surface' ? 'text-emerald-300' : hud.ending === 'achenar' ? 'text-blue-300' : 'text-red-400'}`}
            style={{ animation: 'myst-rise 0.9s ease 0.55s both' }}
          >
            {hud.ending === 'atrus' ? 'ATRUS COMES HOME' : hud.ending === 'surface' ? 'YOU LEAVE MYST' : hud.ending === 'sirrus' ? 'SIRRUS IS FREE — AND YOU ARE NOT' : 'ACHENAR IS FREE — AND YOU ARE NOT'}
          </h1>
          <p className="text-amber-50/80 max-w-lg mb-8" style={{ animation: 'myst-rise 0.9s ease 1.35s both' }}>{hud.message}</p>
          <p className="text-amber-300" style={{ animation: 'myst-rise 0.9s ease 2.15s both' }}>
            <span className="animate-pulse">SPACE / TAP — LINK TO MYST AGAIN</span>
          </p>
        </div>
      )}

      {/* #1624 WATCH — the island plays itself on the proven route. */}
      {screen === 'play' && watching && (
        <WatchToast className="absolute z-50" />
      )}
      {watchToast && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 bg-black/85 border border-amber-500 text-amber-100 font-mono text-xs tracking-widest px-4 py-2 rounded pointer-events-none z-50 uppercase">
          {watchToast}
        </div>
      )}
      {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
      {/* #7651 — the title's only controls hint rides this stack now, 8px under
        the pill it names: as the column's last line it landed inside the pill's
        band at short desktop heights (bottom 24% + 44px) and the pill covered
        the middle of it. The span is absolute off the button, so the pill's own
        bottom edge stays at exactly 24% whether the hint shows or not — #1656's
        thumb line untouched. Below 540px of height the centered PRESS line and
        the stack cannot both hold, so the hint steps aside (the pill stays);
        like all attract copy it hides under the rotate card (#1748). */}
      {screen === 'attract' && (
          <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
              <AttractWatchButton />
              <span data-attract-hint="1" className="absolute inset-x-0 top-[calc(100%_+_8px)] text-center text-xs text-amber-200/50 tracking-wide [@media(max-height:540px)]:hidden [html[data-rotate-hint]_&]:invisible">Y — watch the proven route</span>
          </div>
      )}
      {/* #11715 round-35 scout — the pill cannot answer over an open surface
          (Y is gated below, and on a phone it sat on the card's close X), so a
          modal surface hides it; the toast still reports a running watcher. */}
      {screen === 'play' && !paused && !hud.panel && !hud.book && (
        <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
          <WatchButton on={watching} />
        </div>
      )}
      <VirtualControls visible={screen === 'play' && !paused && !hud.link} />

      {paused && (
        <PauseOverlay
          game={GAMES.find((g) => g.label === 'MYST') || { label: 'MYST', description: '', controls: [] }}
          onResume={() => { pausedRef.current = false; setPaused(false) }}
        />
      )}
    </div>
  )
}

function closeHud(book) { window.dispatchEvent(new CustomEvent('mystclose', { detail: { book: !!book } })) }

// #7200 item 3 — an opened surface is an object: a generated material under a
// beveled frame, a seam of the surface's own light breathing on the CSS clock,
// corner rivets on metal and stone, a binding gutter on the books' vellum.
const PANEL_CSS = `
.myst-seam{position:absolute;left:8%;right:8%;top:0;height:2px;border-radius:2px;animation:myst-seam 3.6s ease-in-out infinite}
@keyframes myst-seam{0%,100%{opacity:.45}50%{opacity:.95}}
.myst-rivet{position:absolute;width:7px;height:7px;border-radius:9999px;background:radial-gradient(circle at 35% 30%,#d9d9de,#63666d 55%,#232327);box-shadow:0 1px 2px rgba(0,0,0,.8)}
.myst-gutter{position:absolute;top:6px;bottom:6px;left:50%;width:9px;margin-left:-4.5px;background:linear-gradient(90deg,rgba(0,0,0,0),rgba(0,0,0,.18) 45%,rgba(0,0,0,.26) 50%,rgba(0,0,0,.18) 55%,rgba(0,0,0,0));pointer-events:none}
.myst-panel button{min-height:44px;min-width:44px}
/* #9251 item 4 — the Spectator lenses: fixed panes on wide screens, but a
   phone's single column has the width to spare — below sm a lens fills its
   column (capped so it never stretches), and the paint loop follows the
   on-screen width at 2× backing so the #1027 crispness law holds. */
.myst-lens{width:152px;height:114px}
@media (max-width:639px){.myst-lens{width:min(100%,320px);height:auto;aspect-ratio:4/3}}
@media (prefers-reduced-motion:reduce){.myst-seam{animation:none;opacity:.8}}
`
const tintHex = (age) => `#${(LINK_PALETTE[age] || LINK_PALETTE.myst).tint.map((v) => v.toString(16).padStart(2, '0')).join('')}`

function Panel({ title, children, onClose, skin = 'stone', ink = '#f59e0b', seam, inkText, low = false, dim = 0.75 }) {
  const tex = useMemo(() => panelSkin(skin, skin === 'page' ? ink : ''), [skin, ink])
  const f = PANEL_FRAME[skin] || PANEL_FRAME.stone
  const light = seam || ink
  // #10011 — the scrim wears z-50, not z-40: on a phone the float stick's zone
  // is also z-40 and VirtualControls renders after the panels, so the tie
  // stacked it ABOVE the card — left-half controls (safe dials, star, wheel,
  // sphere rings) took the thumb and never answered; seed 42's safe opens on
  // dial-0, so the gate was unreachable on a phone. z-50 puts the card over
  // the zone; taps outside the card still land on the scrim and close.
  // #11715 round-35 scout — on a phone the stage is the whole viewport, so a
  // full-height card (Spectator, the books' voices) reached y0 and the fixed
  // chrome stack — ARCADE/PAUSE/PADS/mute at z-60, the WATCH pill at z-50 —
  // sat ON the card: the title read under PAUSE, and a tap on the card's top
  // corner hit a chrome button (pause, pads, mute, or starting WATCH) instead
  // of the card. The card now starts below the chrome band below sm; desktop
  // letterboxes the stage clear of the corners anyway, so sm: keeps the old
  // centring pixel-identical.
  // #13549 scout r45 — panels whose clue lives in the SAME view they cover
  // (the STAR PANEL: "the dome over the panel holds this save's four true
  // stars") asked the player to read the dome through a card parked on it.
  // `low` seats the card in the top band instead — below the phone chrome
  // band (9rem clears the WATCH pill) and clear of the pad zone, so the dome
  // stays in frame under the card on both form factors — and `dim` lightens
  // the scrim so the clue reads through it. The default stays the centred
  // 75% scrim every other panel has always had.
  return (
    <div
      data-mystscrim={dim}
      className={`absolute inset-0 flex justify-center z-50 p-3 sm:pt-3 ${low ? 'items-start pt-[calc(9rem+var(--sat,0px))]' : 'items-center pt-[calc(6rem+var(--sat,0px))]'}`}
      style={{ backgroundColor: `rgba(0,0,0,${dim})` }}
      onPointerDown={onClose}
    >
      <style>{PANEL_CSS}</style>
      <div
        className="myst-panel relative rounded-md px-5 py-4 sm:px-6 w-full sm:w-auto max-w-md max-h-full overflow-y-auto text-center"
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          backgroundImage: `url(${tex})`,
          backgroundSize: '128px 128px',
          boxShadow: `0 22px 60px rgba(0,0,0,0.8), 0 0 0 2px ${f.edge}, inset 0 1px 0 ${f.hi}, inset 0 -3px 8px rgba(0,0,0,0.5), inset 0 0 46px rgba(0,0,0,0.45)`,
        }}
      >
        <span className="myst-seam" style={{ background: light, boxShadow: `0 0 14px ${light}` }} />
        {f.rivets && [[6, 6], ['', 6], [6, ''], ['', '']].map(([l, t], i) => (
          <span key={i} className="myst-rivet" style={{ left: l || 'auto', right: l ? 'auto' : 6, top: t || 'auto', bottom: t ? 'auto' : 6 }} />
        ))}
        {skin === 'page' && <span className="myst-gutter" />}
        <h2 className="text-sm tracking-widest mb-1" style={{ color: inkText || '#fcd34d' }}>{title}</h2>
        {children}
      </div>
    </div>
  )
}

export default MystGame
