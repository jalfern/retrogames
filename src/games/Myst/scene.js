// MYST — three.js scene builder. Each node of the graph gets its own world
// island placed far along X, so the camera can teleport node-to-node. Every
// surface texture is generated (textures.js); everything that "lives" in the
// original animates: sea, clouds, fire, gears, illusions, starlight.

import * as THREE from 'three'
import { texNoise, texSky, texPages, PAL } from './textures.js'
import { NODES } from './nodes.js'
import { STAR_SHAPES, WHEEL_POINTS, WHEEL_RINGS, WHEEL_NOTCH } from './state.js'
import { groundHeight, coastBreak } from './terrain.js'
import { seaProfile, seaSwell, foamLine, FOAM_LAG, foamScale, SEA_EXTENT, SEA_VIEWS, glintFor, SEA_DEEP, deepTint, farSwell, cloudMirror, cloudTint, islesFor, landmarksFor, shipFloat, SHIP_ROCK, shoreTint, shoreSwash } from './sea.js'
import { stormView, skyGain, seaGain, STORM } from './storm.js'
import { FORGE, FORGE_SEATS, forgeBreath, forgeSparks, ventPuff } from './forge.js'
import { CLOUD, CLOUD_SEATS, CLOUD_VIEWS, BOUNCE_TINT, cloudBounce, deckLight } from './cloudlight.js'
import { STONE_VIEWS, GULLS, gullsAt, hullWash } from './stone.js'
import { ISLE_VIEWS, ISLE_GULLS, isleGulls, pierWash, PIER_SEATS, dialBreath, DIAL } from './isle.js'
import { AGE_KEYS } from './gears.js'

const GULL_N = GULLS.n
const ISLE_GULL_N = ISLE_GULLS.n

const GAP = 4000

const TX = {
  rock: texNoise(256, 4, 11, PAL.rock, { freq: 3, mortar: 0.06 }),
  stoneD: texNoise(256, 4, 17, PAL.stoneD, { freq: 2 }),
  wood: texNoise(128, 4, 23, PAL.wood, { freq: 2, streak: 0.35 }),
  plank: texNoise(128, 4, 31, PAL.plank, { freq: 1, streak: 0.5 }),
  sea: texNoise(256, 3, 41, PAL.sea, { freq: 2, streak: 0.55 }),
  moss: texNoise(256, 4, 53, PAL.moss, { freq: 3 }),
  sand: texNoise(128, 3, 61, PAL.sand, { freq: 3 }),
  brass: texNoise(128, 3, 71, PAL.brass, { freq: 4 }),
  iron: texNoise(128, 3, 83, PAL.iron, { freq: 5 }),
  selen: texNoise(256, 4, 97, PAL.selen, { freq: 2 }),
  grey: texNoise(256, 4, 101, PAL.grey, { freq: 2, mortar: 0.05 }),
  mech: texNoise(128, 4, 113, PAL.mech, { freq: 3, streak: 0.3 }),
  chand: texNoise(256, 4, 127, PAL.chand, { freq: 2 }),
  // #7885 — the four grounds, each leaving its sky's hue family
  selenG: texNoise(256, 4, 149, PAL.selenG, { freq: 2 }),
  mechG: texNoise(128, 4, 151, PAL.mechG, { freq: 3, streak: 0.3 }),
  chandG: texNoise(256, 4, 157, PAL.chandG, { freq: 2 }),
  stoneG: texNoise(256, 4, 163, PAL.stoneG, { freq: 2, mortar: 0.05 }),
  // #9835 — the arrival bed's own slate, same family and options as stoneG
  // with the headroom the wet tint needs to read as slate instead of void
  slateG: texNoise(256, 4, 173, PAL.slateG, { freq: 2, mortar: 0.05 }),
  shelf: texNoise(128, 3, 131, PAL.shelf, { freq: 2, streak: 0.4 }),
  strata: texNoise(256, 4, 137, PAL.grey, { freq: 2, strata: 0.55 }),
  // #8215 — the ridge rock: the warm dressed-stone palette banded with strata,
  // so the crags read as lit rock against the wet slate shore instead of foil
  rockS: texNoise(256, 4, 167, PAL.rock, { freq: 2, strata: 0.55 }),
  pageR: texPages('red'),
  pageB: texPages('blue'),
}

function mat(tex, opts = {}) { return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: opts.metalness !== undefined ? 0.08 : 0.32, ...opts }) }

function mesh(g, m, x = 0, y = 0, z = 0, group) {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  if (group) group.add(o)
  return o
}

// #7955 — a strut between two points: the cylinder a brace, pedestal leg or
// hull rib needs, oriented along its own length. Decoration only (noPick).
function bar(group, m, ax, ay, az, bx, by, bz, rad) {
  const a = new THREE.Vector3(ax, ay, az)
  const b = new THREE.Vector3(bx, by, bz)
  const d = b.clone().sub(a)
  const len = d.length()
  const o = mesh(new THREE.CylinderGeometry(rad, rad, len, 6), m, 0, 0, 0, group)
  o.position.copy(a).add(b).multiplyScalar(0.5)
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  o.userData.noPick = true
  return o
}

// #7955 — a building's window: dark glass in a stone or wood frame with a
// lintel and a sill, so every face the approaches see reads as architecture.
// Never emissive — the island's one warm light stays the pier lantern (the
// look page's light law). Decoration: noPick throughout.
function windowPane(group, x, y, z, ry, frameTex = TX.stoneD, w = 0.9, h = 1.3) {
  const g = new THREE.Group()
  mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.14), mat(frameTex), 0, 0, 0, g)
  mesh(new THREE.BoxGeometry(w, h, 0.18), new THREE.MeshStandardMaterial({ color: 0x161e2a, roughness: 0.3, metalness: 0.15 }), 0, 0, 0.04, g)
  mesh(new THREE.BoxGeometry(w + 0.4, 0.16, 0.22), mat(frameTex), 0, h / 2 + 0.2, 0.02, g)
  mesh(new THREE.BoxGeometry(w + 0.34, 0.12, 0.2), mat(frameTex), 0, -h / 2 - 0.12, 0.02, g)
  g.position.set(x, y, z)
  g.rotation.y = ry
  g.traverse((o) => { o.userData.noPick = true })
  group.add(g)
  return g
}

function starGeometry(arms) {
  const outer = 0.5, inner = 0.21
  const shape = new THREE.Shape()
  const steps = arms * 2
  for (let i = 0; i <= steps; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = -Math.PI / 2 + (i * Math.PI) / arms
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y)
  }
  return new THREE.ShapeGeometry(shape)
}

// Rescale the four true stars to this save's star code (rank 1-4 by size).
export function updateTrueStars(root, star) {
  if (!root || !star) return
  root.traverse((o) => {
    if (o.userData && o.userData.trueStar != null) {
      const v = Math.max(1, Math.min(4, Number(star[o.userData.trueStar]) || 1))
      o.scale.setScalar(0.5 + (v - 1) * 0.24)
    }
  })
}

// #1014 — the observatory drum is the wheel's clue: its three stars wear THIS
// save's point-counts (codes.wheel → 4–8 points), left / crown / right naming
// outer / middle / inner. Swap the carved silhouettes whenever the island does.
export function updateWheel(root, wheel) {
  if (!root || !wheel) return
  root.traverse((o) => {
    if (o.userData && o.userData.clueStar != null) {
      const v = Math.max(0, Math.min(WHEEL_POINTS.length - 1, Number(wheel[o.userData.clueStar]) || 0))
      o.geometry = starGeometry(WHEEL_POINTS[v])
    }
  })
}

// #7937 — the shore's markers wear THIS save's standing set: the ones the
// seed set stand upright with their carved star holding light; the rest lie
// slack, dark. Seat the pose whenever the island changes — same law as the
// true stars and the wheel's clue-stars.
export function updateMarkers(root, markers) {
  if (!root || !Array.isArray(markers)) return
  const stand = new Set(markers)
  root.traverse((o) => {
    if (!o.userData || o.userData.markerStele !== true || o.userData.marker == null) return
    const on = stand.has(o.userData.marker)
    o.rotation.x = on ? 0 : 1.22
    o.traverse((c) => {
      if (c.userData && c.userData.markerGlyph != null && c.material) c.material.opacity = on ? 0.85 : 0.07
    })
  })
}

// round-32 scout — the cabin shelf's link stones answer the save the way the
// shore's steles answer the seed: a stone whose Age stands found wears its
// etched sigil lit, the rest stay at the rest light. The #7937 stele law's
// two steps (lit vs rest), read as emissive on stone and brass; the caller
// stamps it off the found count so a frame never pays for a traverse it does
// not need. Pure traversal — it reads no state of its own.
export function updateLinkStones(root, found) {
  if (!root) return
  const on = new Set(found || [])
  root.traverse((o) => {
    const ud = o.userData
    if (!ud || !o.material) return
    if (ud.linkSigil != null) o.material.emissiveIntensity = on.has(ud.linkSigil) ? 0.9 : 0.06
    else if (ud.linkBody != null) o.material.emissiveIntensity = on.has(ud.linkBody) ? 0.22 : 0
  })
}

// The great star-wheel, assembled once and used twice (landing and terrace):
// three concentric rings of five star-symbols, a bronze mark at the crown, and
// a hub whose cover hides the Age's linking book until the rings align.
// Ring i stands still at dial 0 and turns dial·72° as the dial clicks over.
function wheelAssembly(parent, x, y, z, s) {
  const wheel = new THREE.Group()
  const RR = [1.35, 0.95, 0.55]
  for (let i = 0; i < WHEEL_RINGS; i++) {
    const ring = new THREE.Group()
    const rim = mesh(new THREE.TorusGeometry(RR[i], 0.045, 6, 28), mat(TX.grey, { metalness: 0.2 }), 0, 0, 0, ring)
    rim.userData.spot = 'starWheel'; rim.userData.landmark = 'starWheel'
    for (let j = 0; j < WHEEL_NOTCH; j++) {
      const a = Math.PI / 2 - j * Math.PI * 2 / WHEEL_NOTCH
      const st = mesh(starGeometry(WHEEL_POINTS[j]), new THREE.MeshStandardMaterial({ color: 0xe6efe0, emissive: 0x6f9c7c, emissiveIntensity: 0.5, side: THREE.DoubleSide }), Math.cos(a) * RR[i], Math.sin(a) * RR[i], -0.05, ring)
      st.scale.setScalar(0.17)
      st.userData.spot = 'starWheel'; st.userData.landmark = 'starWheel'
    }
    ring.userData.mech = `chanRing${i}`
    wheel.add(ring)
  }
  const frame = new THREE.Group()
  const mark = mesh(new THREE.ConeGeometry(0.09, 0.22, 4), mat(TX.brass, { metalness: 0.6 }), 0, RR[0] + 0.16, -0.06, frame)
  mark.rotation.z = Math.PI; mark.userData.noPick = true
  const cover = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12), mat(TX.brass, { metalness: 0.35, roughness: 0.5, emissive: 0x6b4f18, emissiveIntensity: 0.4 }), 0, 0, -0.09, frame)
  cover.rotation.x = Math.PI / 2; cover.userData.mech = 'chanHub'; cover.userData.landmark = 'starWheel'; cover.userData.noPick = true
  const bk = mesh(new THREE.BoxGeometry(0.26, 0.05, 0.18), new THREE.MeshStandardMaterial({ map: TX.pageB, bumpMap: TX.pageB, bumpScale: 0.2, emissive: 0x1a1408, emissiveIntensity: 0.5 }), 0, 0, -0.16, frame)
  // #10239 — the hub book keeps its mesh but loses the spot tag: the box sits
  // at the wheel's centre, ~37° above the camera's frame top at chanWheel, so
  // no pose ever framed it (the DARK the island gate caught). The mint now
  // wears a chest-height pick plane at the spot's own yaw instead — mouse
  // reach restored, the book itself still visible inside the cover.
  bk.rotation.set(-0.5, 0.4, 0)
  wheel.add(frame)
  wheel.position.set(x, y, z)
  wheel.scale.setScalar(s)
  parent.add(wheel)
}

function skyDome(group, name) {
  const d = mesh(new THREE.SphereGeometry(900, 24, 16),
    // toneMapped:false — the sky paints its own light; ACES would flatten the
    // gradient and desaturate the clouds into the fog colour (#6780).
    new THREE.MeshBasicMaterial({ map: texSky(name), side: THREE.BackSide, fog: false, toneMapped: false }), 0, 0, 0, group)
  d.userData.noPick = true
  d.userData.sky = true
  return d
}

function seaPlane(group, y = 0, size = 1600, tint) {
  const m = new THREE.MeshStandardMaterial({ map: TX.sea.clone(), transparent: true, opacity: tint || 0.95, roughness: 0.35, metalness: 0.06 })
  m.map.repeat.set(8, 8)
  const p = mesh(new THREE.PlaneGeometry(size, size, 24, 24), m, 0, y, 0, group)
  p.rotation.x = -Math.PI / 2
  p.userData.isSea = true
  return p
}

// #838 item 2 — the sea wears its Age: `dressSea` colours every sea plane the
// builder placed in the view with that view's multiply-tint (sea.js
// `SEA_VIEWS`), drifts its texture, heaves it with the pure deterministic
// swell `seaSwell` (ocean on Stoneship, chop on Selenitic, glass on
// Channelwood), and seats foam puffs along the coast where the sculpted
// ground meets its own waterline. Views with no entry (interiors, the cave
// fall, Mechanical's dry dock) keep the plain plane untouched.
// #1587 — the coast break is ragged and LAGS the swell (foamScale/FOAM_LAG),
// and each open sea seats a sun glint strip (glintFor) running seat-to-player
// the way the FMV original gilds the water toward its low sun.
function dressSea(group, id, anim) {
  const prof = seaProfile(id)
  if (!prof) return
  let horizonSea = false, seaY = 0, seaOpacity = 0.95
  group.traverse((o) => {
    if (!o.isMesh || !o.userData.isSea) return
    o.material.color.setRGB(prof.color[0], prof.color[1], prof.color[2])
    const pos = o.geometry.attributes.position
    const base = Float32Array.from(pos.array)
    // #838 item 4 — horizon-sized seas wear the deep ladder: per-vertex colour
    // from sea.js deepTint (shore tint → deep darkening → mirror lift). Small
    // planes (the cave fall, Channelwood pools) sit inside the coast band and
    // keep the flat Age tint — the law says they are shore water anyway.
    if ((o.geometry.parameters?.width || 0) >= SEA_DEEP.mirror * 2) {
      horizonSea = true
      seaY = o.position.y
      seaOpacity = o.material.opacity
      o.material.vertexColors = true
      o.material.color.setRGB(1, 1, 1)
      // #8500 — horizon grain: seaPlane's repeat 8 gives a 2400 plane 300-unit
      // tiles, so beyond the chop sheet the water stretched to a flat matte
      // smear and the seam read as a material change. Give horizon-scale water
      // ~60-unit tiles so its grain continues the sheet's instead of ending.
      const gw = o.geometry.parameters.width
      if (o.material.map) o.material.map.repeat.set(Math.round(gw / 60), Math.round(gw / 60))
      const col = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        const c = deepTint(id, Math.hypot(base[i * 3], base[i * 3 + 1]))
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]
      }
      o.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3))
      // #838 item 5 — the mirror band wears the sky: the view's clouds drift
      // across the horizon, pulling the deep water up toward the cloud colour.
      const cloud = cloudTint(id)
      if (cloud) {
        anim.push({ o, f: (t) => {
          for (let i = 0; i < pos.count; i++) {
            const c = deepTint(id, Math.hypot(base[i * 3], base[i * 3 + 1]))
            const lift = cloudMirror(base[i * 3], -base[i * 3 + 1], t, id) * 0.55
            col[i * 3] = c[0] + (cloud[0] - c[0]) * lift
            col[i * 3 + 1] = c[1] + (cloud[1] - c[1]) * lift
            col[i * 3 + 2] = c[2] + (cloud[2] - c[2]) * lift
          }
          o.geometry.attributes.color.needsUpdate = true
        } })
      }
    }
    // #8593 — the swell never runs over dry land: a per-vertex cap from the
    // pure ground, so a crest over the pier's shelf or the coast points stays
    // under the stone instead of filming it (open water keeps its full swell).
    const caps = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      const g = groundHeight(base[i * 3], -base[i * 3 + 1], id)
      caps[i] = g > prof.water ? g - 0.05 - o.position.y : 1e9
    }
    anim.push({ o, f: (t) => {
      if (o.material.map) o.material.map.offset.x = (t * prof.drift) % 1
      // near chop everywhere, long ground-swell where the water runs deep (farSwell is 0 at the shore)
      for (let i = 0; i < pos.count; i++) {
        // #8593 — the swash rides the swell: the sea's edge runs up and down
        // the coast with the break's rhythm, then the cap still holds it under
        // the ground where land stands
        let h = seaSwell(base[i * 3], -base[i * 3 + 1], t, id) + farSwell(base[i * 3], -base[i * 3 + 1], t, id) + shoreSwash(base[i * 3], -base[i * 3 + 1], id)
        if (h > caps[i]) h = caps[i]
        pos.setZ(i, h)
      }
      pos.needsUpdate = true
      o.geometry.computeVertexNormals() // the swell is geometry — let the sun catch its facets, not a matte sheet
    } })
  })
  // #8593 — the foam line denser: the shore wash is what makes the waterline
  // read as a coast and not as a cut — at step 2 / cap 64 the ring carried a
  // sparse handful of puffs and the straight edge won; at step 1.5 / cap 200
  // the wash runs unbroken along the broken coast. Every puff still satisfies
  // foamAt > 0 at its own seat (the pure law is untouched; only the sampling
  // density and the cap grew).
  for (const [fx, fz, fi] of foamLine(id, 1.5, 200)) {
    const w = 1.7 * foamScale(fx, fz, id)
    // #10346 — the shore wash wore hard-edged cards: two to four units from a
    // seat the 1.5-3.4 x 0.9 rectangles plastered the player's feet as flat
    // pale sheets (cool grey over water, warm beige over sand, white where the
    // pulse peaked) while the ground ahead read grained and true. The puff now
    // wears the #5056 smear idiom's soft alpha — a wash at every distance, not
    // a card — and stops writing depth so it cannot cut an edge into the ground
    // behind it. The seat law, the pulse and the pure foamAt sampling are
    // untouched; only the puff's own ink changed.
    const f = mesh(new THREE.PlaneGeometry(w, 0.9),
      new THREE.MeshBasicMaterial({ color: 0xeaf4ee, transparent: true, opacity: 0.25 + 0.35 * fi, alphaMap: smearAlphaTex(), depthWrite: false, fog: true }),
      fx, prof.water + 0.04 + seaSwell(fx, -fz, -FOAM_LAG, id) + shoreSwash(fx, fz, id) * 0.9, fz, group)
    f.rotation.x = -Math.PI / 2
    f.userData.noPick = true
    f.userData.foam = fx * 0.31 + fz * 0.17
    anim.push({ o: f, f: (t) => { f.material.opacity = 0.22 + 0.3 * fi + 0.12 * Math.sin(t * 1.9 + f.userData.foam) ; f.position.y = prof.water + 0.04 + seaSwell(fx, -fz, t - FOAM_LAG, id) + shoreSwash(fx, fz, id) * 0.9 } })
  }
  const gl = glintFor(id)
  if (gl) {
    const strip = mesh(new THREE.PlaneGeometry(gl.w, gl.len),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(gl.color[0], gl.color[1], gl.color[2]), transparent: true, opacity: gl.base, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }),
      gl.x, prof.water + 0.06, gl.z, group)
    strip.rotation.x = -Math.PI / 2
    strip.rotation.z = gl.rot - Math.PI
    strip.userData.noPick = true
    strip.userData.glint = true
    anim.push({ o: strip, f: (t) => {
      strip.material.opacity = gl.base * (0.55 + 0.45 * Math.sin(t * gl.rate + gl.rot * 3))
      strip.position.y = prof.water + 0.06 + seaSwell(gl.x, -gl.z, t, id) * 0.5
    } })
  }
  // QA art pass (#5056) — the horizon sea is SEA_EXTENT across on a 24×24
  // grid: the water the camera stands over is a handful of enormous flat
  // cells, which is why it read as one matte sheet. Dress a near-field chop
  // over it — a fine grid centred on the camera pose that heaves with the
  // same seaSwell and drifts its grain at a faster cadence — so the near
  // water moves and catches the sun while the horizon keeps the deep ladder.
  // Draw-side only: every law still lives in sea.js.
  const cam = NODES[id] && NODES[id].pos
  if (horizonSea && cam) {
    const sheet = mesh(new THREE.PlaneGeometry(96, 96, 36, 36),
      new THREE.MeshStandardMaterial({ map: TX.sea.clone(), transparent: true, opacity: Math.min(0.38, seaOpacity * 0.42), roughness: 0.32, metalness: 0.12, depthWrite: false }),
      cam[0], seaY + 0.05, cam[2], group)
    sheet.material.map.repeat.set(13, 13)
    sheet.material.color.setRGB(prof.color[0], prof.color[1], prof.color[2])
    sheet.rotation.x = -Math.PI / 2
    sheet.rotation.z = 0.4 // tilt the grain off the axes so the tile never reads as a grid
    sheet.userData.noPick = true
    const sp = sheet.geometry.attributes.position
    const sb = Float32Array.from(sp.array)
    // #8500 — the sheet no longer ends in a straight cut: fade its rim to
    // nothing over the outer ring so the near grain hands over to the horizon
    // water gradually instead of meeting it at a seam line.
    // #8593 — and the sheet no longer films DRY land: its swell crests rode a
    // third of a unit above the pier's own shelf, a teal film over dry stone.
    // The alpha now fades to nothing wherever the pure ground stands above the
    // waterline, so the chop rides water only and the shore reads dry.
    const sa = new Float32Array(sp.count * 4)
    const cs = Math.cos(sheet.rotation.z), sn = Math.sin(sheet.rotation.z)
    for (let i = 0; i < sp.count; i++) {
      const r = Math.hypot(sb[i * 3], sb[i * 3 + 1])
      const k = Math.min(1, Math.max(0, (r - 18) / 28))
      let a = 1 - k * k * (3 - 2 * k)
      const lx = sb[i * 3], ly = sb[i * 3 + 1]
      const wx = lx * cs - ly * sn, wz = -(lx * sn + ly * cs)
      const g = groundHeight(wx, wz, id)
      const land = Math.max(0, Math.min(1, (g - prof.water - 0.12) / 0.5))
      sa[i * 4] = 1; sa[i * 4 + 1] = 1; sa[i * 4 + 2] = 1
      sa[i * 4 + 3] = a * (1 - land)
    }
    sheet.geometry.setAttribute('color', new THREE.BufferAttribute(sa, 4))
    sheet.material.vertexColors = true
    anim.push({ o: sheet, f: (t) => {
      sheet.material.map.offset.x = (t * prof.drift * 2.4) % 1
      sheet.material.map.offset.y = (t * prof.drift * 0.9) % 1
      for (let i = 0; i < sp.count; i++) sp.setZ(i, seaSwell(sb[i * 3], -sb[i * 3 + 1], t, id) * 1.5 + farSwell(sb[i * 3], -sb[i * 3 + 1], t, id) * 0.4)
      sp.needsUpdate = true
      sheet.geometry.computeVertexNormals()
    } })
  }
  // #838 item 12 — the hull floats on the very water under it (sea.js
  // shipFloat): heave is the swell averaged across the buoyed footprint, heel
  // and pitch ride the sea's own slope, clamped to SHIP_ROCK.maxTilt. The
  // pane draws the same law (visions.js), so the Spectator and the Age rock
  // the ship in step. Only the quarterdeck has a hull — every other view's
  // find answers undefined and nothing moves.
  const ship = group.children.find((o) => o.userData.ship)
  if (ship) {
    anim.push({ o: ship, f: (t) => {
      const fr = shipFloat(t, id)
      if (!fr) return
      ship.position.y = ship.userData.baseY + fr.heave
      ship.rotation.z = fr.roll
      ship.rotation.x = fr.pitch
    } })
  }
  // #838 item 5 — land on the skyline: dark domes half-sunk in the view's own
  // waterline, riding the fog out to the haze line (islesFor answers [] where
  // the Age keeps its own horizon — Selenitic's dome, Channelwood's clouds).
  for (const isl of islesFor(id)) {
    const isle = mesh(new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(isl.color[0], isl.color[1], isl.color[2]), roughness: 1, metalness: 0, fog: true }),
      isl.x, prof.water, isl.z, group)
    isle.scale.set(isl.w / 2, isl.h, isl.w / 2)
    isle.userData.noPick = true
  }
  // #838 item 6 — the skyline carries landmarks: the clock tower and the
  // dome-crag stand anchored on the dusk bay (sea.js LANDMARK_LAW — one seat
  // per landmark across every dusk view, the island is one place). The tower
  // is slim and taller than any headland; its dial glows warm and breathes on
  // the world clock. The crag wears a jade dome, Selenitic seen from the bay.
  for (const lm of landmarksFor(id)) {
    const dark = (c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c[0], c[1], c[2]), roughness: 1, metalness: 0, fog: true })
    if (lm.kind === 'clockTower') {
      const tower = mesh(new THREE.CylinderGeometry(lm.w * 0.42, lm.w * 0.5, lm.h * 0.82, 10), dark(lm.body),
        lm.x, prof.water + lm.h * 0.41, lm.z, group)
      tower.userData.noPick = true
      const roof = mesh(new THREE.ConeGeometry(lm.w * 0.58, lm.h * 0.26, 10), dark(lm.roof || lm.body),
        lm.x, prof.water + lm.h * 0.82 + lm.h * 0.13, lm.z, group)
      roof.userData.noPick = true
      if (lm.glow) {
        const dial = mesh(new THREE.CircleGeometry(lm.w * 0.24, 16),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(lm.glow[0], lm.glow[1], lm.glow[2]), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: true }),
          lm.x, prof.water + lm.h * 0.66, lm.z + lm.w * 0.52, group)
        dial.userData.noPick = true
        // #838 item 16 — the skyline dial reads the shared law from isle.js,
        // so the far dial and the near tower dial breathe in step.
        anim.push({ o: dial, f: (t) => { dial.material.opacity = dialBreath(t) } })
      }
    }
    if (lm.kind === 'domeCrag') {
      const crag = mesh(new THREE.SphereGeometry(1, 12, 8), dark(lm.body), lm.x, prof.water, lm.z, group)
      crag.scale.set(lm.w / 2, lm.h, lm.w / 2)
      crag.userData.noPick = true
      const dome = mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark(lm.dome),
        lm.x, prof.water + lm.h * 0.78, lm.z, group)
      dome.scale.set(lm.w * 0.15, lm.h * 0.34, lm.w * 0.15)
      dome.userData.noPick = true
    }
  }
}

// #838 item 8 — SELENITIC storms live (storm.js): the flash strikes the whole
// view at once. The sky dome is driven past white on the pure `skyGain`
// envelope — the dome skips tone mapping (#6780), so the flash clips hard to
// white, which is the lightning look — and every sea plane in the
// view catches the same pale jade in its emissive. Views outside the storm
// get nothing — the island's dusk never flickers. The clock is the loop's own
// `wt`, the same instant the Spectator lens paints (visions.js).
function dressStorm(group, id, anim) {
  if (!stormView(id)) return
  const domes = []
  const seas = []
  group.traverse((o) => {
    if (!o.isMesh) return
    if (o.userData.sky) domes.push(o)
    if (o.userData.isSea) seas.push(o)
  })
  anim.push({ o: domes[0] || group, f: (t) => {
    const g = skyGain(t, id)
    for (const d of domes) d.material.color.setRGB(1 + g * STORM.color[0], 1 + g * STORM.color[1], 1 + g * STORM.color[2])
    const e = seaGain(t, id)
    for (const s of seas) s.material.emissive.setRGB(e * STORM.color[0], e * STORM.color[1], e * STORM.color[2])
  } })
}

function rocks(group, tex, list) {
  for (const [x, y, z, sx, sy, sz, ry] of list) {
    const o = mesh(new THREE.BoxGeometry(sx, sy, sz), mat(tex), x, y, z, group)
    o.rotation.y = ry || 0
  }
}

// #8215 — crag: one faceted rock mass, the ridge's building block. A unit
// icosahedron pushed off-round by a position-seeded noise (shared vertices
// move together, so the shell never cracks), a crown squashed to a seated
// plateau and a base battered outward so the mass sits ON the ground instead
// of resting on one point. The call site names the seat: the crown lands
// exactly on topY and the base buries CRAG_SINK below it, so a tower placed
// at topY - 0.3 is set into stone, not balanced on a slab. Deterministic per
// seed — the same crag grows every load (the harness replays it).
const CRAG_SINK = 0.9
function cragNoise(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}
function crag(group, tex, x, topY, z, sx, sz, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(1, 1)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n = cragNoise(v.x * 7.3 + seed * 13.7, v.y * 7.3 - seed * 5.1, v.z * 7.3 + seed * 2.9) - 0.5
    v.multiplyScalar(1 + n * 0.24)
    if (v.y > 0.42) v.y = 0.42 + (v.y - 0.42) * 0.38 // the crown: a plateau, not a spike
    if (v.y < -0.1) { const b = 1 + (-v.y - 0.1) * 0.6; v.x *= b; v.z *= b } // battered base
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  let bb = geo.boundingBox
  geo.scale(sx / (bb.max.x - bb.min.x), (topY + CRAG_SINK) / (bb.max.y - bb.min.y), sz / (bb.max.z - bb.min.z))
  geo.computeBoundingBox()
  bb = geo.boundingBox
  geo.translate(x - (bb.max.x + bb.min.x) / 2, topY - bb.max.y, z - (bb.max.z + bb.min.z) / 2)
  const o = mesh(geo, mat(tex, { flatShading: true }), 0, 0, 0, group)
  o.userData.noPick = true
  return o
}

// #10331 (scout round 22) — how many times the ground map tiles across the
// 400-unit field. At repeat 1 the fbm's coarse octave ran 16-25 world units
// and the ground read as flat patches; at 20 the coarse octave lands near a
// metre — grain at player scale, still seamless (the noise grids wrap).
const TERRAIN_REPEAT = 20

// #1033 + #838 item 1 — the Age heightfields: a subdivided plane displaced by
// the pure groundHeight() (the Selenitic dome, the other three Ages' ground),
// so every outdoor view is a real sculpt with a coast or cliff, not a flat
// disc riding one shared ocean plane.
function terrainField(group, tex, view, opts = {}) {
  const geo = new THREE.PlaneGeometry(400, 400, 96, 96)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  // #8593 — the drawn shore speaks for itself: the coast break swings the
  // waterline in and out inside the shore band (zero inside every flat carve,
  // so the beds stay level), and the wet tint ramps the rock into the Age's
  // water family across the band — the boundary the old straight cut had
  // becomes a gradient of points, inlets and wet stone. Draw-side only:
  // groundHeight() never moves, so every pure law keeps its ground truth.
  const col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const g = groundHeight(x, z, view)
    pos.setY(i, g + coastBreak(x, z, view))
    const c = shoreTint(view, g)
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.computeVertexNormals()
  // #10331 (scout round 22) — the field is 400 world units across and the map
  // repeated once, so the fbm's coarse octave ran 16-25 units: every
  // flat-shaded facet wore one flat colour and the ground read as a patchwork
  // of quads at player scale — worst on the beach, the opening puzzle surface,
  // where the shore showed as hard-edged flat patches under the markers.
  // Repeat the map so the coarse octave lands near a metre: grain, not
  // patches, within the same palette and light. The clone leaves the shared
  // TX instance at repeat 1 for the props that dress themselves with it.
  const tt = tex.clone()
  tt.repeat.set(TERRAIN_REPEAT, TERRAIN_REPEAT)
  // Grazing views (the shore under the player's feet) sample the mip chain at
  // a steep angle; without anisotropy the mip average flattens the grain back
  // to patches exactly where the player stands. 8 is within every GPU's max.
  tt.anisotropy = 8
  tt.needsUpdate = true
  const t = mat(tt, opts)
  t.flatShading = true
  t.vertexColors = true
  const p = new THREE.Mesh(geo, t)
  p.userData.noPick = true
  group.add(p)
  return p
}

// The signature of SELENITIC: one huge cratered moon, low and green-white.
// fog:false so the scene fog never swallows it.
function moon(group, x, y, z, r, tag, spot) {
  const m = new THREE.MeshStandardMaterial({ color: 0xdff0e0, emissive: 0x9fd8b0, emissiveIntensity: 0.85, fog: false, roughness: 1 })
  const o = mesh(new THREE.SphereGeometry(r, 20, 16), m, x, y, z, group)
  o.userData.noPick = !spot
  if (spot) { o.userData.noPick = false; o.userData.spot = spot }
  if (tag) o.userData.landmark = tag
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.4
    const d = mesh(new THREE.SphereGeometry(r * (0.12 + 0.05 * (k % 2)), 8, 6), new THREE.MeshStandardMaterial({ color: 0xb9cfba, emissive: 0x6f9c7c, emissiveIntensity: 0.6, fog: false }), x + Math.sin(a) * r * 0.55, y + Math.cos(a * 1.3) * r * 0.45, z - r * 0.75, group)
    d.userData.noPick = true
  }
  return o
}

// #8681 — the wind's phase: a deterministic hash of the seat, so every tree
// and tuft leans on its own beat and the gust envelope never syncs across the
// frame. No Math.random — the sway is pure law the check can replay.
function windPhase(x, z) {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return (v - Math.floor(v)) * 6.2832
}

function tree(group, x, y, z, s = 1, leaf = 0x2c5e2a, tag, sway = 0) {
  const trunk = mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 1.6 * s), mat(TX.wood), x, y + 0.8 * s, z, group)
  const crown = mesh(new THREE.ConeGeometry(0.9 * s, 2.2 * s, 6), new THREE.MeshStandardMaterial({ color: leaf, roughness: 1 }), x, y + 2.4 * s, z, group)
  if (tag) { trunk.userData.landmark = tag; crown.userData.landmark = tag }
  // #8681 — the crown rides the wind; the trunk holds. sway = lean amplitude
  // in radians; 0 (every view but the island's threshold) leaves the tree still.
  if (sway) { const ph = windPhase(x, z); crown.userData.sway = { base: 0, amp: sway, hz: 1.05 + (ph / 6.2832) * 0.5, ph } }
}

function tuft(group, x, y, z, s = 1, tint = 0x3f6b34, sway = 0) {
  for (let k = 0; k < 3; k++) {
    const b = mesh(new THREE.ConeGeometry(0.07 * s, 0.5 * s * (0.7 + 0.3 * k), 4),
      new THREE.MeshStandardMaterial({ color: tint, roughness: 1 }), x + (k - 1) * 0.11 * s, y + 0.24 * s, z + (k % 2) * 0.07 * s, group)
    b.rotation.z = (k - 1) * 0.22
    b.userData.noPick = true
    if (sway) { const ph = windPhase(x + k * 0.31, z); b.userData.sway = { base: (k - 1) * 0.22, amp: sway, hz: 1.6 + (ph / 6.2832) * 0.6, ph } }
  }
}

function boulder(group, tex, x, y, z, s, ry = 0) {
  const o = mesh(new THREE.IcosahedronGeometry(s, 0), mat(tex), x, y, z, group)
  o.rotation.set(ry, ry * 1.7, ry * 0.6)
  o.userData.noPick = true
  return o
}

function barrel(group, x, y, z, ry = 0) {
  const b = mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.8, 10), mat(TX.wood, { bumpScale: 0.5 }), x, y, z, group)
  b.rotation.y = ry
  b.userData.noPick = true
  for (const yy of [-0.18, 0.18]) mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 12), mat(TX.iron, { metalness: 0.6 }), x, y + yy, z, group).rotation.x = Math.PI / 2
}

function crate(group, x, y, z, s = 1, ry = 0) {
  const c = mesh(new THREE.BoxGeometry(0.7 * s, 0.6 * s, 0.7 * s), mat(TX.plank), x, y, z, group)
  c.rotation.y = ry
  c.userData.noPick = true
}

function lantern(group, x, y, z) {
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7), mat(TX.wood), x, y + 0.85, z, group).userData.noPick = true
  const lamp = mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xff9a40, emissiveIntensity: 1.4, transparent: true, opacity: 0.92 }), x, y + 1.8, z, group)
  lamp.userData.flicker = true
  lamp.userData.noPick = true
  // #8687 item 1 — the lantern glowed but lit nothing: an emissive box with
  // no light behind it, so the dock, terrace and stair foot stayed dusk-flat
  // no matter how the glass guttered. The wash rides inside the glass as a
  // child PointLight — the anim law drives child lights with the glass's own
  // k, so the plank or stone under every lantern breathes with it. One warm
  // light source carries the frame (the look page's line).
  const wash = new THREE.PointLight(0xff9a40, 22, 16, 2)
  wash.userData.washBase = 22
  lamp.add(wash)
}

// #838 item 13 — the forge's own lamp, seated on the view's furnace seat.
// The anim loop breathes every lamp tagged `forge` on the pure law.
function forgeLamp(group, view) {
  const [sx, sz] = FORGE_SEATS[view]
  const lamp = new THREE.PointLight(0xff7a30, FORGE.lamp, FORGE.reach * 1.2)
  lamp.position.set(sx, 2.2, sz)
  lamp.userData.forge = view
  group.add(lamp)
}

// A spark pool drifting off the furnace — positions rewritten per frame from
// forgeSparks(); the pool itself is dumb geometry, the law lives in forge.js.
function forgeSparksPool(group, view, n) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
  pts.userData.sparks = view
  pts.userData.noPick = true
  group.add(pts)
  return pts
}

// Near brass takes the forge's bounce: the hot tint scaled by the breath.
// mat() mints a fresh material per call, so tinting one mesh never bleeds.
function forgeBounce(o) { o.userData.forgeBounce = true }

// #838 item 14 — CHANNELWOOD's cloud floor (cloudlight.js): the uplight seat
// under a platform, riding the shared breath. The lamp wears the SAME colour
// the mirrored horizon paints (BOUNCE_TINT = SKY_CLOUD.channelwood), and its
// seat sits below the view's own sea level — the glow comes up out of clouds.
function cloudLamp(group, view) {
  const [sx, sy, sz] = CLOUD_SEATS[view]
  const lamp = new THREE.PointLight(new THREE.Color(BOUNCE_TINT[0], BOUNCE_TINT[1], BOUNCE_TINT[2]), CLOUD.lamp, CLOUD.reach * 1.4)
  lamp.position.set(sx, sy, sz)
  lamp.userData.cloud = view
  group.add(lamp)
}

// Mark a deck mesh so a crossing bank dims it where it stands (per-point
// shade: one bank shades the near edge of a platform before the far one).
function cloudDeck(o, view) {
  o.userData.cloudDeck = view
  o.userData.cloudBase = o.material.color.clone()
  return o
}

// #838 item 15 — the harbour ring (stone.js gullsAt): dumb gull silhouettes
// whose wings and seats are rewritten per frame from the pure law. The birds
// are geometry here; the wheeling lives in stone.js so mystcheck can gate it.
function gullBirds(group, view) {
  const skin = () => new THREE.MeshStandardMaterial({ color: 0xe8ecef, emissive: 0x5a646c, emissiveIntensity: 0.55, roughness: 0.6 })
  for (let i = 0; i < GULL_N; i++) {
    const b = new THREE.Group()
    const body = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.16), skin(), 0, 0, 0, b)
    body.userData.noPick = true
    const wl = mesh(new THREE.BoxGeometry(0.72, 0.035, 0.24), skin(), -0.46, 0, 0, b)
    wl.userData.noPick = true
    const wr = mesh(new THREE.BoxGeometry(0.72, 0.035, 0.24), skin(), 0.46, 0, 0, b)
    wr.userData.noPick = true
    b.userData.gull = view
    b.userData.gullIndex = i
    b.userData.noPick = true
    group.add(b)
  }
}

// #838 item 16 — the island's gull ring (isle.js isleGulls): the same dumb
// silhouettes as the harbour, but seated over each island view's OWN water
// (the bay is not the harbour — the seat differs per pose). Wings and seats
// are rewritten per frame from the pure law; the geometry lives here.
function isleGullBirds(group, view, seat) {
  const ring = new THREE.Group()
  ring.position.set(seat[0], seat[1], seat[2])
  const skin = () => new THREE.MeshStandardMaterial({ color: 0xe8ecef, emissive: 0x5a646c, emissiveIntensity: 0.55, roughness: 0.6 })
  for (let i = 0; i < ISLE_GULL_N; i++) {
    const b = new THREE.Group()
    const body = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.16), skin(), 0, 0, 0, b)
    body.userData.noPick = true
    const wl = mesh(new THREE.BoxGeometry(0.72, 0.035, 0.24), skin(), -0.46, 0, 0, b)
    wl.userData.noPick = true
    const wr = mesh(new THREE.BoxGeometry(0.72, 0.035, 0.24), skin(), 0.46, 0, 0, b)
    wr.userData.noPick = true
    b.userData.gull = view
    b.userData.gullIndex = i
    b.userData.noPick = true
    ring.add(b)
  }
  group.add(ring)
}

// #838 item 16 — the wash at the pier foot (isle.js pierWash): a flat disc of
// sea-light at the waterline under each of the six pilings. The swell laps
// up the piling — the disc brightens and lets the water slide back off. The
// far rows of pilings are hit a beat after the near ones (the wave crosses
// the pier), so each disc reads the law at its own arrival time.
function pierWashDisks(group) {
  for (const [px, pz] of PIER_SEATS) {
    const d = mesh(new THREE.CircleGeometry(0.62, 14),
      new THREE.MeshBasicMaterial({ color: 0xdfe8e8, transparent: true, opacity: 0, depthWrite: false, fog: true }),
      px, 0.05, pz, group)
    d.rotation.x = -Math.PI / 2
    d.userData.pierWashSeat = pz
    d.userData.noPick = true
    // QA art pass (#5056) — a foam ring rides the same law one size out, so
    // the lap reads as a breaking edge around the piling, not a flat glow.
    const r = mesh(new THREE.TorusGeometry(0.88, 0.05, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xf2f7f2, transparent: true, opacity: 0, depthWrite: false, fog: true }),
      px, 0.07, pz, group)
    r.rotation.x = -Math.PI / 2
    r.userData.pierWashSeat = pz
    r.userData.noPick = true
  }
}

// QA art pass (#5056) — the flat plane had nothing to mirror. A soft-edged
// tinted quad lying on the water reads as the object above it smeared down
// toward the camera: the island's dark mass in the bay, the lantern's cream.
// Draw-side only; opacity and sway ride the swell the sea already wears.
let smearAlphaTexC = null
function smearAlphaTex() {
  if (smearAlphaTexC) return smearAlphaTexC
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')
  const gr = x.createRadialGradient(32, 32, 3, 32, 32, 31)
  gr.addColorStop(0, '#ffffff')
  gr.addColorStop(0.65, '#9a9a9a')
  gr.addColorStop(1, '#000000')
  x.fillStyle = gr
  x.fillRect(0, 0, 64, 64)
  smearAlphaTexC = new THREE.CanvasTexture(c)
  return smearAlphaTexC
}

function smear(group, view, color, opacity, x, z, w, len) {
  const q = mesh(new THREE.PlaneGeometry(w, len),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, alphaMap: smearAlphaTex(), depthWrite: false, fog: true }),
    x, SEA_VIEWS[view].water + 0.07, z, group)
  q.rotation.x = -Math.PI / 2
  q.userData.noPick = true
  q.userData.smear = view
  q.userData.smearBase = opacity
  q.userData.smearX = x
  q.userData.smearPh = x * 1.7 + z * 0.6
}

// Foam running along the floating hull's flank (stone.js hullWash): quads at
// the waterline the sea floods as the swell slides past. They stay on the
// water — the hull rocks over them, exactly the relative motion the law
// measures. Opacity is rewritten per frame from hullWash.
function foamWash(group, view) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const q = mesh(new THREE.PlaneGeometry(1.5, 0.4), new THREE.MeshBasicMaterial({ color: 0xeaf4ee, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }), side * (SHIP_ROCK.halfW + 0.18), SEA_VIEWS[view].water + 0.06, SHIP_ROCK.seat[1] + (k - 1.5) * 2.4, group)
      q.rotation.x = -Math.PI / 2
      q.userData.wash = view
      q.userData.washSeat = 0.8 + 0.4 * ((k * 7 + (side + 1) * 3) % 4) / 3
      q.userData.noPick = true
    }
  }
}

// #7955 — a gear rides its own shaft: the axle through the hub (spinning with
// the wheel), a pillow block on the near end, and the mount the call site
// names — a ground pedestal, a shaft into a mounting face, or a column stand.
// The original's gears ride shafts and frames; bare rings in the air were the
// gap, so every Mechanical call site passes a mount.
function gear(group, tex, r, x, y, z, speed, tag, mount = null) {
  const g = new THREE.TorusGeometry(r, r * 0.18, 8, 14)
  const o = mesh(g, mat(tex, { metalness: 0.5, roughness: 0.4 }), x, y, z, group)
  o.userData.spin = speed
  o.userData.noPick = true
  const c = mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, r * 0.3, 8), mat(tex, { metalness: 0.5 }), x, y, z, group)
  c.rotation.x = Math.PI / 2
  c.userData.spin = speed
  c.userData.noPick = true
  // #10326 item 3 — a solid web: a bare rim hoop reads as a floating ring;
  // the web gives the gear mass so the Age's machinery reads as built
  const web = mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, r * 0.12, 14), mat(tex, { metalness: 0.45, roughness: 0.5 }), x, y, z, group)
  web.rotation.x = Math.PI / 2
  web.userData.spin = speed
  web.userData.noPick = true
  const axle = mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 1.7, 8), mat(TX.iron, { metalness: 0.6 }), x, y, z, group)
  axle.rotation.x = Math.PI / 2
  axle.userData.spin = speed
  axle.userData.noPick = true
  const pillow = mesh(new THREE.BoxGeometry(r * 0.42, r * 0.5, r * 0.34), mat(TX.iron, { metalness: 0.55 }), x, y, z - r * 0.7, group)
  pillow.userData.noPick = true
  if (mount && mount.ground != null) {
    // pedestal: an A-frame from the ground to the hub, on a base slab
    const gy = mount.ground
    bar(group, mat(TX.iron, { metalness: 0.5 }), x - r * 0.85, gy, z, x, y - r * 0.1, z, r * 0.09)
    bar(group, mat(TX.iron, { metalness: 0.5 }), x + r * 0.85, gy, z, x, y - r * 0.1, z, r * 0.09)
    mesh(new THREE.BoxGeometry(r * 1.9, 0.22, 0.7), mat(TX.rock), x, gy + 0.11, z, group).userData.noPick = true
  } else if (mount && mount.z != null) {
    // shaft into the mounting face: bearing plate at the face, two braces off
    // the rim so the shaft is held, not just stuck
    const wz = mount.z
    const len = Math.max(0.3, Math.abs(wz - z))
    const shaft = mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, len, 8), mat(TX.iron, { metalness: 0.6 }), x, y, (z + wz) / 2, group)
    shaft.rotation.x = Math.PI / 2
    shaft.userData.noPick = true
    mesh(new THREE.BoxGeometry(r * 1.1, r * 1.1, 0.16), mat(TX.iron, { metalness: 0.55 }), x, y, wz, group).userData.noPick = true
    bar(group, mat(TX.iron, { metalness: 0.5 }), x - r * 0.8, y - r * 0.8, wz, x - r * 0.15, y - r * 0.15, z, r * 0.07)
    bar(group, mat(TX.iron, { metalness: 0.5 }), x + r * 0.8, y - r * 0.8, wz, x + r * 0.15, y - r * 0.15, z, r * 0.07)
  } else if (mount && mount.column != null) {
    // column stand: the gear stands on its own post off the floor
    const cy = mount.column
    mesh(new THREE.BoxGeometry(0.28, Math.max(0.4, y - cy), 0.28), mat(TX.iron, { metalness: 0.55 }), x, (y + cy) / 2, z + r * 0.5, group).userData.noPick = true
    mesh(new THREE.BoxGeometry(0.9, 0.16, 0.9), mat(TX.iron, { metalness: 0.55 }), x, cy + 0.08, z + r * 0.5, group).userData.noPick = true
    bar(group, mat(TX.iron, { metalness: 0.5 }), x, y - r * 0.9, z + r * 0.5, x, y - r * 0.1, z, r * 0.07)
  }
  if (tag) { o.userData.landmark = tag; c.userData.landmark = tag }
  o.userData.hub = c // the wheel's hub, for views that tag it with the wheel
  return o
}

// #7937 — the island's opening mechanism: a marker stele of the shore. It
// stands set or lies slack by this save's codes (updateMarkers seats the
// pose); the carved star holds a faint warm light when it stands — the pier
// lantern's cream, the island's one warm light, small. The column carries
// the spot so the raycast can reach it.
function markerStele(group, view, x, z, i, spotId, face = 0, seatY = null) {
  const g = new THREE.Group()
  mesh(new THREE.BoxGeometry(0.8, 0.24, 0.8), mat(TX.rock), 0, 0.12, 0, g)
  const col = mesh(new THREE.CylinderGeometry(0.19, 0.27, 1.7, 6), mat(TX.stoneD), 0, 1.1, 0, g)
  col.userData.spot = spotId
  mesh(new THREE.BoxGeometry(0.5, 0.16, 0.42), mat(TX.rock), 0, 2.02, 0, g)
  const glyph = mesh(starGeometry(4), new THREE.MeshBasicMaterial({ color: 0xe8c37a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), 0, 1.32, 0.24, g)
  glyph.scale.setScalar(0.38)
  glyph.userData.markerGlyph = i
  glyph.userData.noPick = true
  // #7943 — seatY seats the stele on a built surface (the pier deck): the
  // shore at the pier's head is waterline, and a stele seated there stands
  // below the deck and reads as nothing from the dock camera.
  g.position.set(x, seatY != null ? seatY : groundHeight(x, z, view), z)
  g.rotation.y = face
  g.userData.marker = i
  g.userData.markerStele = true
  group.add(g)
  return g
}

// #7937 — the dock forechamber: a small stone chamber at the pier's head,
// its panel asking the shore's count. Built opening-facing +z and turned to
// face the dock camera; the slab carries the spot, and the seam behind it
// holds a warm light once the count is kept (mech 'markerPanel', driven
// live from state in index.jsx).
function forechamber(group, view, x, z) {
  const g = new THREE.Group()
  mesh(new THREE.BoxGeometry(2.7, 0.2, 2.1), mat(TX.stoneD), 0, 0.1, 0, g)
  mesh(new THREE.BoxGeometry(2.7, 2.8, 0.35), mat(TX.rock), 0, 1.5, -0.85, g)
  mesh(new THREE.BoxGeometry(0.35, 2.8, 1.9), mat(TX.rock), -1.18, 1.5, 0.1, g)
  mesh(new THREE.BoxGeometry(0.35, 2.8, 1.9), mat(TX.rock), 1.18, 1.5, 0.1, g)
  mesh(new THREE.BoxGeometry(3.1, 0.32, 2.4), mat(TX.stoneD), 0, 3.0, 0, g)
  const slab = mesh(new THREE.BoxGeometry(1.3, 1.5, 0.16), mat(TX.stoneD), 0, 1.42, -0.6, g)
  slab.userData.spot = 'forePanel'
  const seam = mesh(new THREE.BoxGeometry(1.44, 1.64, 0.05), new THREE.MeshBasicMaterial({ color: 0xe8c37a, transparent: true, opacity: 0, depthWrite: false }), 0, 1.42, -0.68, g)
  seam.userData.mech = 'markerPanel'
  seam.userData.noPick = true
  mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.9 }), 0, 1.62, -0.51, g)
  mesh(new THREE.BoxGeometry(0.07, 0.34, 0.07), mat(TX.iron, { metalness: 0.5 }), 0.4, 1.05, -0.5, g)
  for (let r = 0; r < 3; r++) mesh(new THREE.BoxGeometry(0.9 - r * 0.18, 0.045, 0.03), new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 1 }), 0, 2.0 - r * 0.12, -0.51, g)
  // #8215 — the sea side wears glass: the chamber the water-first look meets
  // is dressed stone, not a box — corner pilasters, a cornice band under the
  // slab roof, and a slit pane on the sea face and both sides, in the #7955
  // language (dark glass, stone frame, lintel and sill; never emissive).
  for (const [px, pz] of [[-1.27, -0.95], [1.27, -0.95], [-1.27, 0.95], [1.27, 0.95]]) {
    const pil = mesh(new THREE.BoxGeometry(0.24, 2.9, 0.24), mat(TX.stoneD), px, 1.45, pz, g)
    pil.userData.noPick = true
  }
  const cornice = mesh(new THREE.BoxGeometry(3.3, 0.16, 2.6), mat(TX.stoneD), 0, 2.86, 0, g)
  cornice.userData.noPick = true
  windowPane(group, 0, 1.9, -1.1, Math.PI, TX.stoneD, 0.5, 0.8)
  windowPane(group, 1.42, 1.8, 0.1, Math.PI / 2, TX.stoneD, 0.6, 0.9)
  windowPane(group, -1.42, 1.8, 0.1, -Math.PI / 2, TX.stoneD, 0.6, 0.9)
  g.position.set(x, groundHeight(x, z, view), z)
  g.rotation.y = Math.PI
  group.add(g)
  return g
}

// The island one boat, built once and reused (#7963): the stoneship
// pier view promised a ship the island could not show, so the hull now
// doubles as the moored hull in the +x roadstead. Untagged — no
// userData.ship — dressSea’s float pass leaves it dead still on the
// glass sea; stoneDeck tags its copy and rides it on the swell.
function mooredHull() {
  const ship = new THREE.Group()
  // #7955 — the hull is a curved plank-built section, not a slab: an
  // extruded rounded-bilge cross-section with a keel, a raked transom,
  // bulwark rails and chine strakes, so the planking reads from the pier.
  // The shipFloat law still rides this group, untouched.
  const hs = new THREE.Shape()
  hs.moveTo(-1.45, 1.2)
  hs.lineTo(-1.6, -0.3)
  hs.quadraticCurveTo(-1.6, -1.2, -0.7, -1.2)
  hs.lineTo(0.7, -1.2)
  hs.quadraticCurveTo(1.6, -1.2, 1.6, -0.3)
  hs.lineTo(1.45, 1.2)
  hs.closePath()
  const hullG = new THREE.ExtrudeGeometry(hs, { depth: 10.6, bevelEnabled: false, curveSegments: 6 })
  hullG.translate(0, 0, -5.3)
  const hull = mesh(hullG, mat(TX.plank, { roughness: 0.85 }), 0, 0, 0, ship)
  hull.userData.noPick = true
  mesh(new THREE.BoxGeometry(0.26, 0.34, 10.9), mat(TX.wood, { roughness: 0.9 }), 0, -1.3, 0, ship).userData.noPick = true // keel
  // the transom wears the same curved section as the hull, not a flat box,
  // with three strake grooves across it — the stern reads curved from astern
  const stern = new THREE.Group()
  const trG = new THREE.ExtrudeGeometry(hs, { depth: 0.24, bevelEnabled: false, curveSegments: 6 })
  trG.translate(0, 0, -0.24)
  mesh(trG, mat(TX.plank, { roughness: 0.85 }), 0, 0, -5.3, stern).userData.noPick = true
  for (const gy of [-0.5, 0.1, 0.7]) mesh(new THREE.BoxGeometry(2.7, 0.09, 0.08), mat(TX.wood, { color: 0x4a3220, roughness: 0.95 }), 0, gy, -5.56, stern).userData.noPick = true
  stern.rotation.x = -0.08
  ship.add(stern)
  mesh(new THREE.BoxGeometry(0.3, 1.5, 0.3), mat(TX.wood, { roughness: 0.9 }), 0, -1.6, -5.45, ship).userData.noPick = true // sternpost
  for (const rx of [-1.42, 1.42]) {
    mesh(new THREE.BoxGeometry(0.14, 0.5, 10.6), mat(TX.plank, { roughness: 0.9 }), rx, 1.55, 0, ship).userData.noPick = true
    mesh(new THREE.BoxGeometry(0.24, 0.1, 10.7), mat(TX.wood, { roughness: 0.9 }), rx, 1.84, 0, ship).userData.noPick = true
  }
  for (const sz of [-4.4, -1.5, 1.5, 4.4]) for (const rx of [-1.42, 1.42]) mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), mat(TX.wood), rx, 1.62, sz, ship).userData.noPick = true
  const bow = mesh(new THREE.ConeGeometry(1.6, 3.2, 4), mat(TX.plank, { roughness: 0.85 }), 0, 0, 7, ship)
  bow.rotation.x = Math.PI / 2; bow.rotation.z = Math.PI / 4; bow.userData.noPick = true
  const deckF = mesh(new THREE.BoxGeometry(3.0, 0.2, 10.6), mat(TX.plank, { roughness: 0.9 }), 0, 1.3, 0, ship); deckF.userData.noPick = true
  const castle = mesh(new THREE.BoxGeometry(2.6, 1.3, 2.2), mat(TX.plank, { roughness: 0.85 }), 0, 2.0, -3.6, ship); castle.userData.noPick = true
  const mast = mesh(new THREE.CylinderGeometry(0.16, 0.22, 9, 8), mat(TX.wood), 0, 5.6, 0.4, ship)
  mast.userData.landmark = 'shipMast'
  const yard = mesh(new THREE.BoxGeometry(4.6, 0.16, 0.16), mat(TX.wood), 0, 8.2, 0.4, ship); yard.userData.landmark = 'shipMast'; yard.userData.noPick = true
  const yard2 = mesh(new THREE.BoxGeometry(3.2, 0.14, 0.14), mat(TX.wood), 0, 6.4, 0.4, ship); yard2.userData.landmark = 'shipMast'; yard2.userData.noPick = true
  // cargo lives WITH the hull (#838 item 12) — both seats carry their own
  crate(ship, -3.6, 0.7, -1.6, 1, 0.3); barrel(ship, 3.1, 0.8, -3, 0.8); crate(ship, -2.6, 0.6, -4.6, 0.8, 0.9)
  lantern(ship, 2.4, 0.4, 0.4)
  return ship
}

// #11021 — the beach's wreck, built once: the caption promises "a rotted
// boat" and the cliff path's edge label says "the wrecked boat on the
// beach", but the world answered with one rotated seven-sided cylinder and
// a mast stick — a sand-colored lump with no stem, stern, ribs or keel
// (#10777's prose-vs-world law: the dressing belongs to the world, not
// only to the message). This is the world's answer: a small fishing hull
// heeled in the sand with its keel line exposed, a raked stem broken short
// at the bow, a sternpost and transom at the stern, five frames standing
// through the rotted-away near planking, tholes and a knee for the rot to
// grip, a gunwale broken in three, and a snapped mast with its spar fallen
// on the sand beside the hull. Untagged as a ship — no userData.ship — so
// dressSea's float pass leaves it beached and the wash law's beach
// exception (the boat stays dry) keeps holding. #11025 — and the dressing
// breathes: the hull never moves, but the wind's phase law (#8681) reaches
// what the rot has loosened — the fittings creak, two loose boards stand in
// the sand and answer the gust, and one gull has quit the bay ring for the
// stem's broken head.
function beachedWreck(g, x, z) {
  const w = new THREE.Group()
  const gy = groundHeight(x, z, 'beach')
  // the hull body wears the boat landmark (the beach expect law holds it in
  // frame); every dressing part is decoration, noPick throughout
  const part = (o, name, hullBody) => {
    o.userData.wreck = name
    o.userData.noPick = !hullBody
    if (hullBody) o.userData.landmark = 'boat'
    return o
  }
  // #11025 — the wind's phase law on the wreck's dressing: the same
  // deterministic seat hash as the trees (#8681 — no Math.random, the creak
  // is pure law the check can replay), at fitting scale — hundredths of a
  // radian, not a crown's 0.1. `base` is the part's own set rake: the sway
  // law writes rotation.z outright, so a pre-raked part keeps its rake as
  // the baseline. The hull body never takes this — it stays still and dry.
  const creak = (o, base, amp) => {
    const ph = windPhase(o.position.x, o.position.z)
    o.userData.sway = { base, amp, hz: 1.05 + (ph / 6.2832) * 0.5, ph }
    return o
  }
  const timber = mat(TX.plank, { roughness: 0.9 })
  const rotted = mat(TX.wood, { color: 0x3a2a1a, roughness: 0.95 })
  const rot = mat(TX.wood, { color: 0x241a10, roughness: 0.97 })
  // hull body: an open trough, not one closed cylinder — a bilge floor, two
  // far strakes, and near planking broken away midships so the frames stand
  // in the gap. The section extrudes along its own length, then rolls onto X.
  const fs = new THREE.Shape()
  fs.moveTo(-1.0, -0.05)
  fs.quadraticCurveTo(-1.04, -0.7, -0.42, -0.78)
  fs.lineTo(0.42, -0.78)
  fs.quadraticCurveTo(1.04, -0.7, 1.0, -0.05)
  const floorG = new THREE.ExtrudeGeometry(fs, { depth: 4.6, bevelEnabled: false, curveSegments: 6 })
  floorG.translate(0, 0, -2.3)
  const floor = mesh(floorG, rotted, 0, 0, 0, w)
  floor.rotation.y = Math.PI / 2
  part(floor, 'floor', true)
  // far side: two strakes, the lower following the bilge's curve
  part(mesh(new THREE.BoxGeometry(4.6, 0.5, 0.12), timber, 0, 0.28, 1.0, w), 'strake', true)
  const lower = mesh(new THREE.BoxGeometry(4.6, 0.42, 0.12), timber, 0, -0.14, 1.02, w)
  lower.rotation.x = -0.12
  part(lower, 'strake', true)
  // near side: two surviving boards and a rotted-away gap between them
  part(mesh(new THREE.BoxGeometry(1.8, 0.55, 0.12), timber, -1.4, 0.05, -1.0, w), 'plank', true)
  part(mesh(new THREE.BoxGeometry(2.0, 0.62, 0.12), timber, 1.3, 0.08, -1.0, w), 'plank', true)
  // jagged broken ends at the gap's edges
  const endA = mesh(new THREE.BoxGeometry(0.16, 0.4, 0.13), rot, -0.52, 0.02, -1.0, w)
  endA.rotation.z = 0.3
  part(endA, 'plank', true)
  const endB = mesh(new THREE.BoxGeometry(0.16, 0.46, 0.13), rot, 0.32, 0.05, -1.0, w)
  endB.rotation.z = -0.24
  part(endB, 'plank', true)
  // the keel line — the backbone, exposed where the heel lifts the near bilge
  part(mesh(new THREE.BoxGeometry(5.8, 0.18, 0.26), rot, 0, -0.86, 0, w), 'keel', true)
  // stem: three tapered segments raked forward, the head broken short — big
  // enough that the raked silhouette reads against the sky at six units
  const s1 = mesh(new THREE.BoxGeometry(0.26, 1.1, 0.24), timber, -2.62, -0.3, 0, w)
  s1.rotation.z = 0.3
  part(s1, 'stem', true)
  const s2 = mesh(new THREE.BoxGeometry(0.24, 1.0, 0.22), timber, -2.9, 0.5, 0, w)
  s2.rotation.z = 0.46
  part(s2, 'stem', true)
  const s3 = mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), timber, -3.1, 1.15, 0, w)
  s3.rotation.z = 0.6
  part(s3, 'stem', true)
  const tip = mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), timber, -3.26, 1.55, 0, w)
  tip.rotation.z = 0.9
  tip.rotation.x = 0.4
  part(tip, 'stem', true)
  // #11025 — face-by-face prose: the stem sections answer as `boatStem`
  // (the first mesh, s1, is the bearing anchor the #10214 law measures);
  // the bare `boat` plane stays the catch-all for the hull between faces.
  for (const m of [s1, s2, s3, tip]) m.userData.spot = 'boatStem'
  // breasthook + bow filler close the bow between stem and walls
  part(mesh(new THREE.BoxGeometry(0.55, 0.3, 1.9), timber, -2.42, 0.42, 0, w), 'breasthook', true)
  part(mesh(new THREE.BoxGeometry(0.55, 0.55, 1.7), rotted, -2.45, -0.12, 0, w), 'breasthook', true)
  // stern: transom plate + sternpost raked aft (timber, not rot-black: the
  // stern end sits in shadow and the post must still read as a post)
  const tr = mesh(new THREE.BoxGeometry(0.14, 0.8, 1.9), timber, 2.34, 0.2, 0, w)
  part(tr, 'transom', true)
  const sp = mesh(new THREE.BoxGeometry(0.2, 1.1, 0.24), timber, 2.48, 0.15, 0, w)
  sp.rotation.z = -0.14
  part(sp, 'sternpost', true)
  // #11025 — the stern end answers as `boatStern` (the transom leads, so it
  // is the bearing anchor); the sternpost rides the same spot.
  tr.userData.spot = 'boatStern'
  sp.userData.spot = 'boatStern'
  // gunwale: the far rail whole, the near rail broken in three
  part(mesh(new THREE.BoxGeometry(4.7, 0.13, 0.17), timber, 0, 0.6, 1.0, w), 'gunwale', true)
  part(mesh(new THREE.BoxGeometry(1.8, 0.12, 0.16), timber, -1.4, 0.36, -1.0, w), 'gunwale', true)
  part(mesh(new THREE.BoxGeometry(2.0, 0.12, 0.16), timber, 1.3, 0.42, -1.0, w), 'gunwale', true)
  const stub = mesh(new THREE.BoxGeometry(0.5, 0.11, 0.15), rot, -0.28, 0.3, -1.0, w)
  stub.rotation.z = 0.18
  part(stub, 'gunwale', true)
  // five frames stand through the rot — their tops above the broken rail.
  // #11025 — the frames answer as `boatRibs`: pickable now (the first rib,
  // rx −1.7, is the bearing anchor), still pure dressing otherwise.
  for (const rx of [-1.7, -0.85, 0, 0.85, 1.7]) {
    const rib = mesh(new THREE.TorusGeometry(0.92, 0.06, 6, 12, Math.PI), rotted, rx, -0.12, 0, w)
    rib.rotation.y = Math.PI / 2
    part(rib, 'rib', false)
    rib.userData.noPick = false
    rib.userData.spot = 'boatRibs'
  }
  // tholes for the oars — fittings for the rot to grip — and one knee.
  // #11025 — the pins creak on the wind law (the lower seat grips, the free
  // upper pin rides the gust a little wider); the knee is a quaternion bar
  // and stays still — the sway law writes rotation.z, which would tear a
  // quaternion-oriented strut's orientation apart.
  for (const tx of [-1.9, -1.1, 1.0, 1.8]) {
    const pinLo = creak(mesh(new THREE.BoxGeometry(0.16, 0.13, 0.22), rotted, tx, 0.46, -1.0, w), 0, 0.02)
    const pinHi = creak(mesh(new THREE.BoxGeometry(0.09, 0.07, 0.24), rot, tx, 0.52, -1.0, w), 0, 0.032)
    part(pinLo, 'thole', false)
    part(pinHi, 'thole', false)
    // #11025 — the pins answer as `boatTholes`: pickable now (the first pin,
    // tx −1.9, is the bearing anchor), the creak sway untouched.
    for (const p of [pinLo, pinHi]) { p.userData.noPick = false; p.userData.spot = 'boatTholes' }
  }
  part(bar(w, rotted, -0.1, -0.02, -0.75, -0.1, 0.5, 0.9, 0.05), 'knee', false)
  // the snapped mast: a stump in the rotted gap, its head splintered
  part(mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.5, 7), rotted, -0.1, 0.6, 0.15, w), 'mast', false)
  const jag = mesh(new THREE.ConeGeometry(0.09, 0.3, 5), rot, -0.1, 1.42, 0.15, w)
  jag.rotation.z = 0.5
  part(creak(jag, 0.5, 0.07), 'mast', false) // #11025 — the splintered head rides the gust
  // rot stains on the far strakes' weather face
  part(mesh(new THREE.BoxGeometry(0.8, 0.36, 0.03), rot, 0.9, 0.26, 1.08, w), 'rot', false)
  part(mesh(new THREE.BoxGeometry(0.6, 0.3, 0.03), rot, -1.6, -0.02, 1.08, w), 'rot', false)
  // the hull heeled in the sand: the keel line seated ON the sand with the
  // bilge curve above it (the near bilge lifted by the heel), a slight yaw so
  // the wreck does not sit square to the shore
  w.position.set(x, gy + 0.9, z)
  w.rotation.set(0.26, 0.06, 0)
  g.add(w)
  // #11025 — the loose boards: the wind's visible answer on the wreck. Two
  // boards stand in the sand around the hull, geometry translated so the
  // origin sits at the stuck end — a creak pivots where the board enters the
  // sand, not at its middle (a mid-origin rock would read as a seesaw). They
  // wear the wind law at board scale: a visible few centimetres at the tip,
  // the fittings' hundredths beneath them. Both are dressing (noPick); the
  // hull behind them never moves.
  const lgA = new THREE.BoxGeometry(0.15, 1.7, 0.1)
  lgA.translate(0, 0.85, 0)
  const boardA = mesh(lgA, timber, x - 2.7, gy, z - 1.4, g)
  boardA.rotation.set(-0.14, 0.35, -0.4) // thrown against the bow's rake
  part(creak(boardA, -0.4, 0.055), 'plank', false)
  const lgB = new THREE.BoxGeometry(0.13, 1.25, 0.09)
  lgB.translate(0, 0.625, 0)
  const boardB = mesh(lgB, rotted, x + 1.5, gy, z - 2.3, g)
  boardB.rotation.set(0.1, -0.55, 0.32) // leaning hullward in the debris field
  part(creak(boardB, 0.32, 0.06), 'plank', false)
  // #11025 — and one gull has quit the bay ring for the stem's broken head:
  // the harbour's dumb silhouette language (#838 item 15) at rest — wings
  // folded along the flanks, head up, seated on the tip. It does not wheel;
  // the perch is the point. Not dead geometry either: a slow breath on the
  // wind law keeps it alive at bird scale. Seated in the hull group so it
  // rides the heel; the counter-rotation keeps it level against the tilt.
  const gullSkin = new THREE.MeshStandardMaterial({ color: 0xe8ecef, emissive: 0x5a646c, emissiveIntensity: 0.55, roughness: 0.6 })
  const gull = new THREE.Group()
  const gBody = mesh(new THREE.BoxGeometry(0.16, 0.15, 0.46), gullSkin, 0, 0, 0, gull)
  gBody.userData.noPick = true
  const gHead = mesh(new THREE.BoxGeometry(0.11, 0.11, 0.14), gullSkin, 0, 0.11, 0.21, gull)
  gHead.userData.noPick = true
  const gTail = mesh(new THREE.BoxGeometry(0.09, 0.045, 0.18), gullSkin, 0, 0.01, -0.29, gull)
  gTail.rotation.x = 0.18
  gTail.userData.noPick = true
  for (const s of [-1, 1]) {
    // folded wing: a slab ALONG the flank (the body's length), not a bar
    // across it — a bar reads as a cross on the perch, the slab reads as a
    // folded wing. Top tucked in, tip kicked slightly out.
    const fold = mesh(new THREE.BoxGeometry(0.035, 0.1, 0.4), gullSkin, s * 0.095, -0.01, -0.05, gull)
    fold.rotation.z = s * 0.1
    fold.userData.noPick = true
  }
  gull.position.set(-3.38, 1.74, 0.05) // seated on the stem tip's broken head
  gull.rotation.set(-0.24, 1.35, 0) // level against the hull's heel, facing the bay
  gull.userData.wreck = 'gull'
  gull.userData.noPick = true
  const gPh = windPhase(-3.4, 0.1)
  gull.userData.sway = { base: 0, amp: 0.014, hz: 0.4 + (gPh / 6.2832) * 0.2, ph: gPh }
  w.add(gull)
  // the fallen spar: the mast's brother in the foreground debris field, with
  // a broken yard crossed near its end — clear of marker4's plinth. Both lie
  // FLAT on the sand: rotation (0, yaw, PI/2) keeps the cylinder horizontal
  // (the Z roll lays it down, the Y yaw aims it; any X tilt lifts an end).
  const spar = mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.0, 6), rotted, x + 0.2, gy + 0.1, z - 3.0, g)
  spar.rotation.set(0, 0.6, Math.PI / 2)
  part(spar, 'spar', false)
  const yard = mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 6), rot, x - 1.1, gy + 0.13, z - 3.6, g)
  yard.rotation.set(0, 0.2, Math.PI / 2)
  part(yard, 'yard', false)
  return w
}

// #9859's backfill plane as one shared formula: an invisible pick plane 12
// units out from the node's camera, sized to the spot's own w/h cone — the
// bare spot's wide angular answer on screen. buildNode wears it for every spot
// no mesh tags; a builder that dresses a bare spot's own face (mechTop's #10810
// doorway) wears the cone by hand beside it, because tagging the face silences
// the backfill's `tagged` check for that spot.
function barePlane(g, sp, cam) {
  const d = 12
  const a = THREE.MathUtils.degToRad(sp.yaw)
  const pw = 2 * d * Math.tan(THREE.MathUtils.degToRad(Math.min(88, sp.w || 40)) / 2)
  const ph = 2 * d * Math.tan(THREE.MathUtils.degToRad(Math.min(88, sp.h || 30)) / 2)
  const q = mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), cam[0] + Math.sin(a) * d, cam[1], cam[2] + Math.cos(a) * d, g)
  q.userData.spot = sp.id
  q.userData.pickProxy = 1
  q.rotation.y = a
  return q
}

const BUILDERS = {
  dock(g) {
    terrainField(g, TX.rock, 'dock')
    // #10326 item 3 — the deck read as one poured orange slab: six planks at
    // a 0.08 gap fuse at the dock camera's low angle. Widen the seam to 0.18
    // and lay a dark under-deck slab + side stringers beneath, so every gap
    // reads as shadow between boards and the pier reads as built, not cast.
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(3.4, 0.18, 0.6), mat(TX.plank), 0, 1.3, 30 + i * 0.78, g).userData.landmark = 'dockPlank'
    const under = mesh(new THREE.BoxGeometry(3.3, 0.1, 4.75), mat(TX.wood, { color: 0x241a10 }), 0, 1.17, 31.95, g)
    under.userData.noPick = true
    for (const sx of [-1.72, 1.72]) mesh(new THREE.BoxGeometry(0.12, 0.24, 4.75), mat(TX.wood, { color: 0x3a2a1a }), sx, 1.22, 31.95, g).userData.noPick = true
    for (const px of [-1.5, 1.5]) for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.4), mat(TX.wood), px, 0.2, 30 + i * 1.6, g)
    // #10326 item 3 — the pilings met the sea as clean dry pipes. A wet band
    // at the waterline and a ledger + cross brace under the deck give the
    // pier the water-stain and the joinery a real wharf wears.
    for (const px of [-1.5, 1.5]) for (let i = 0; i < 3; i++) {
      const band = mesh(new THREE.CylinderGeometry(0.165, 0.185, 0.55), mat(TX.wood, { color: 0x1a120c }), px, 0.28, 30 + i * 1.6, g)
      band.userData.noPick = true
    }
    for (const lx of [-1.5, 1.5]) mesh(new THREE.BoxGeometry(0.1, 0.14, 3.4), mat(TX.wood, { color: 0x2e2013 }), lx, 0.95, 31.6, g).userData.noPick = true
    mesh(new THREE.BoxGeometry(3.0, 0.12, 0.12), mat(TX.wood, { color: 0x2e2013 }), 0, 0.7, 31.6, g).userData.noPick = true
    seaPlane(g, 0, SEA_EXTENT)
    rocks(g, TX.rock, [[0, 2.4, 37.6, 6, 5, 2, 0], [-6, 4, 40, 8, 8, 4, 0.4], [7, 3.4, 40, 7, 7, 3, -0.3]])
    // #10326 item 3 — the stacks' box silhouette dominated the frame. Three
    // faceted crags crown behind them (the ridge's building block), so the
    // shore breaks light along broken edges instead of four flat box faces.
    crag(g, TX.rock, -3.5, 9.6, 41.5, 7, 5, 23)
    crag(g, TX.rockS, 0.5, 7.4, 41.5, 5, 4, 12)
    crag(g, TX.rock, 4.8, 8.9, 42, 6, 4.5, 31)
    rocks(g, TX.moss, [[-2, 3.4, 38.4, 2, 1.4, 1.2, 0], [4, 4.4, 39, 2, 2, 1, 0.5]])
    // #8215 — the pier-head stacks wore chipped caps and foot boulders: the
    // water-first look met smooth monolith boxes where rock should break light.
    for (const [cx, cy, cz, cw, ch, cd, cr] of [[0, 5.35, 37.6, 4.6, 1.1, 1.6, 0.06], [-6, 8.5, 40, 6, 1.3, 2.6, 0.45], [7, 7.35, 40, 5.2, 1.1, 2.2, -0.26]]) {
      const cap = mesh(new THREE.BoxGeometry(cw, ch, cd), mat(TX.rock), cx, cy, cz, g)
      cap.rotation.y = cr
      cap.userData.noPick = true
    }
    boulder(g, TX.rock, -2.6, 1.2, 37.2, 1.3, 0.7)
    boulder(g, TX.rock, 3.4, 1.0, 37.4, 1.1, 1.9)
    boulder(g, TX.moss, 9.6, 1.6, 39, 1.2, 0.4)
    tree(g, -5, 4.4, 39, 1.2); tree(g, 6, 4, 39.4, 1)
    barrel(g, -1.2, 1.79, 31.6, 0.4); crate(g, 1.15, 1.69, 32.4, 0.9, 0.3)
    lantern(g, 1.55, 1.39, 30.4)
    tuft(g, -2.4, groundHeight(-2.4, 37.6, 'dock') + 0.06, 37.6, 1.1); tuft(g, 5.2, groundHeight(5.2, 38.2, 'dock') + 0.06, 38.2, 0.9)
    // #7937 — the island's opening mechanism: the forechamber at the pier's
    // head asks the shore's count. #7943 — the dock pair stands ON the pier's
    // own deck (seatY 1.39, the plank top): the shore beside the pier is
    // waterline, and seated there the steles stood below the deck and read
    // as nothing from the dock camera.
    forechamber(g, 'dock', 3.6, 33.4)
    markerStele(g, 'dock', -1.25, 32.4, 0, 'marker0', Math.PI, 1.39)
    markerStele(g, 'dock', 0.4, 33.5, 1, 'marker1', Math.PI, 1.39)
    isleGullBirds(g, 'dock', [0, 1.5, 42]) // #838 item 16 — the bay wheels ahead of the pier
    pierWashDisks(g) // and the swell laps up the six pilings
    // QA art pass (#5056) — the bay mirrors what stands over it: the island's
    // dark mass smeared toward the camera, and the pier lantern's cream.
    smear(g, 'dock', 0x2c4032, 0.20, 0, 36.5, 38, 10)
    smear(g, 'dock', 0xe8c37a, 0.32, 1.55, 29.2, 1.5, 3.4)
  },
  cliffPath(g) {
    terrainField(g, TX.rock, 'cliffPath')
    const sea = seaPlane(g, -1, SEA_EXTENT)
    sea.userData.landmark = 'sea'
    // the far cliff the path is cut into; side cliffs frame the corridor
    // scout #8 (#9010): the face bottom sat at the flat's 4.2 while the cut
    // floor falls away under it (3.5 at z 6, 2.4 at z 3.5) — the wall stood on
    // a slot and the dusk horizon showed through as a pink seam. Seat it.
    const face = mesh(new THREE.BoxGeometry(12, 12.4, 5), mat(TX.rock), 0, 6.6, 6, g)
    face.userData.landmark = 'cliffFace'
    rocks(g, TX.rock, [[-6.5, 7, 14, 7, 14, 10, 0], [6.5, 6.5, 12, 7, 13, 10, 0]])
    rocks(g, TX.moss, [[-6.5, 14, 13, 3, 1, 2, 0], [6.5, 13, 11, 2.6, 1.2, 1.8, 0], [2, 13.5, 4.5, 3, 1, 2, 0]])
    // scout #8 (#9010): the path stones climbed AWAY from the arrival eye —
    // the first tread sat 0.55 above the camera at 1.2 units, so its underside
    // was the black ceiling over the top third of the frame. They now follow
    // the cut down to the sea, every tread at or under eye height.
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 * 0.6, sz = 9.5 - i * 1.6
      mesh(new THREE.BoxGeometry(2.4, 0.16, 1), mat(TX.stoneD), sx, groundHeight(sx, sz, 'cliffPath') + 0.08, sz, g)
    }
    tree(g, -7.5, 14, 12, 1.3); tree(g, 7.5, 13, 10.5, 1.2); tree(g, -2, 13.5, 4, 1.4)
    boulder(g, TX.rock, -5.2, 13.6, 8, 0.9, 0.5); boulder(g, TX.moss, 5.6, 12.6, 7, 0.7, 1.2)
    tuft(g, -4.4, 14.6, 10, 1.3); tuft(g, 4.8, 13.6, 9, 1.1); tuft(g, 1.8, groundHeight(1.8, 17.4, 'cliffPath') + 0.06, 17.4, 0.8)
    mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.6, 7), mat(TX.wood), -5.8, 14.8, 12, g).rotation.z = 1.35
    // #7937 — two more markers stand about the cut. #7943 — inside the
    // corridor, clear of the side rocks' volumes (at the old x the steles
    // stood buried in the walls and drew nothing).
    markerStele(g, 'cliffPath', -2.2, 13.0, 2, 'marker2', 0)
    markerStele(g, 'cliffPath', 2.4, 14.0, 3, 'marker3', 0)
    // #10987 scout round 30 — the cut's warm light: the island's outdoor
    // views each carry the look page's one lantern (the pier's, the stair
    // foot's, the ship's), and the cliff path was the frame that never got
    // one — its arrival pose read as a black corridor under a caption that
    // promises a path, the steles and the treads sunk in shadow. The lantern
    // stands at the cut's shoulder, between marker3's stele and the first
    // tread; its wash rides under the #8687 law and breathes on the treads,
    // the stele and the right wall the arrival frame already carries.
    lantern(g, 1.8, groundHeight(1.8, 12.4, 'cliffPath'), 12.4)
    isleGullBirds(g, 'cliffPath', [-10, 0.5, 4]) // #838 item 16 — the ring over the water below the cut
  },
  beach(g) {
    terrainField(g, TX.sand, 'beach')
    seaPlane(g, 0, SEA_EXTENT)
    rocks(g, TX.rock, [[-22, 4, 30, 10, 9, 5, 0.5], [-16, 5.4, 32, 6, 8, 3, 0.2]])
    // #11021 — the caption's rotted boat, dressed: the lump (a seven-sided
    // cylinder and a mast stick) is gone; the world now answers the caption
    // with a keel line, a raked stem, a sternpost and transom, frames
    // standing through the rotted near planking, tholes and a knee, and a
    // snapped mast with its spar fallen on the sand.
    beachedWreck(g, -14, 24)
    barrel(g, -12.2, 0.4, 26.2, 0.7); crate(g, -15.6, 0.3, 27, 0.9, 0.5); barrel(g, -16.4, 0.4, 24.6, 1.1)
    tuft(g, -12.5, groundHeight(-12.5, 28.4, 'beach') + 0.06, 28.4, 1.2); tuft(g, -17, groundHeight(-17, 28.6, 'beach') + 0.06, 28.6, 1)
    boulder(g, TX.rock, -9.5, 0.7, 27.5, 0.8, 0.7)
    // #7937 — and three on the beach itself: by the boat, at the waterline,
    // at the crag's foot. #7943 — clear of the hull's shadow from the beach
    // camera and of the crag's footprint (the old spots drew nothing).
    markerStele(g, 'beach', -11.5, 21.5, 4, 'marker4', Math.PI)
    markerStele(g, 'beach', -17.5, 22.0, 5, 'marker5', Math.PI)
    markerStele(g, 'beach', -19.0, 25.0, 6, 'marker6', Math.PI)
    isleGullBirds(g, 'beach', [-6, 0.5, 26]) // #838 item 16 — the bay over the rotted boat's water
  },
  landing(g) {
    // the wooden landing the camera stands on (near end, z 11..15.3)
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(5.2, 0.2, 0.85), mat(TX.plank), 0, 6.6, 11 + i * 0.85, g)
    for (const px of [-2.3, 2.3]) mesh(new THREE.CylinderGeometry(0.16, 0.18, 6), mat(TX.wood), px, 3.6, 15.2, g)
    // the great stone stairway, rising away into the trees
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(4.4, 0.55, 1.1), mat(TX.stoneD), 0, 7.05 + i * 0.55, 10 - i * 1.05, g).userData.landmark = 'landingStair'
    mesh(new THREE.BoxGeometry(6, 0.55, 2.4), mat(TX.stoneD), 0, 10.2, 3.6, g).userData.landmark = 'landingStair'
    // side cliffs frame the stair; the trees close in over its top
    rocks(g, TX.stoneD, [[-8.5, 7, 8, 6, 12, 7, 0.15], [8.5, 7.5, 9, 7, 11, 6, -0.15], [-12, 10, 5, 5, 8, 5, 0.3]])
    // #8681 — the threshold breathes: the crowns lean on the wind law, the
    // tufts with them, and the island's one warm light stands at the stair's
    // foot — the lantern that carries every other island pose now touches this
    // one too.
    // #10326 — the breath was too faint to measure on a slow rasterizer: the
    // crowns' lean quantized away between the census instants. The wind law
    // itself is untouched (one beat per seat, gust envelope and all); only the
    // amplitudes rise ~1.6x, so the lean clears a quantization step on any box.
    tree(g, -3.2, 10.5, 4.2, 1.4, 0x2c5e2a, 'landingTree', 0.11); tree(g, 3.4, 10.3, 3.8, 1.2, 0x2c5e2a, 'landingTree', 0.1); tree(g, 0.6, 10.7, 2.4, 1.6, 0x33652f, undefined, 0.11)
    // the palm that does not belong here — an illusion. #8681 — the flicker
    // rides the fronds themselves: the flag used to sit on the group, where
    // the anim law's opacity write had no material to land on and the
    // "flickering" palm never flickered. Transparent fronds + the shared
    // flicker law is the lantern's own idiom.
    const palm = new THREE.Group()
    mesh(new THREE.CylinderGeometry(0.14, 0.22, 3.4), mat(TX.wood), 0, 1.7, 0, palm)
    for (let k = 0; k < 5; k++) {
      const f = mesh(new THREE.ConeGeometry(0.5, 2, 4), new THREE.MeshStandardMaterial({ color: 0x3a7a3c, roughness: 1, transparent: true }), 0, 3.5, 0, palm)
      f.rotation.set(1.1, k * 1.256, 0)
      f.userData.flicker = true
    }
    palm.position.set(-7.5, 8.6, 4.5)
    g.add(palm)
    // #8687 item 3 — the palm's witness: the illusion sits inside the left
    // cliff, out of the arrival frame, so the spot's promise ("the palm
    // flickers") had no picture behind it. The cliff face the trunk hides
    // behind now carries a cold-green shimmer on the fronds' own 3.7 Hz
    // beat — barely there, but the frame can see it.
    const tell = mesh(new THREE.PlaneGeometry(3, 4.5), new THREE.MeshBasicMaterial({ color: 0x7fb083, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), -5.42, 7, 7.3, g)
    tell.rotation.y = Math.PI / 2 + 0.15
    tell.userData.shimmer = windPhase(-7.5, 4.5)
    tell.userData.noPick = true
    lantern(g, -1.9, 7.325, 10.0)
    // #8681 — the bay ring wheels the threshold too: three gulls over the
    // stairway's sky, the same isle.js law the other four island poses wear.
    isleGullBirds(g, 'landing', [0, 9.5, 3])
    barrel(g, -1.7, 7.1, 14.6, 0.6); crate(g, 1.7, 7.0, 14.2, 0.8, 0.7)
    tuft(g, -8, 13.1, 5.5, 1.2, 0x3f6b34, 0.14); tuft(g, 8.2, 13.1, 6.5, 1, 0x3f6b34, 0.13); tuft(g, 6.2, 9.4, 12.5, 0.9, 0x3f6b34, 0.15)
    // #8687 item 4 — the wind under the player's hand: two of the three
    // sway tufts sat on cliff tops outside the frame; the deck's far lip —
    // the one surface the eye rests on, right under the stair-foot lantern —
    // now carries the breeze too.
    tuft(g, -2.2, 6.7, 11, 0.95, 0x3f6b34, 0.16); tuft(g, 2.2, 6.7, 11, 0.85, 0x3f6b34, 0.14)
    boulder(g, TX.stoneD, 11.5, 12.6, 11, 1.1, 0.4)
  },
  stairTop(g) {
    terrainField(g, TX.stoneD, 'stairTop')
    rocks(g, TX.stoneD, [[0, 6.2, 2.5, 18, 1.6, 4, 0], [-12, 8, 2, 8, 10, 6, 0.4], [12, 9, 1, 7, 9, 5, -0.4], [-7, 8.4, -1, 5, 5, 3, 0.3], [7, 8.4, -1, 5, 5, 3, -0.3]])
    // #8920 — the plateau's voice: the stair-top is worn flagstone, not a
    // dead trapezoid. A processional path of sunken slabs runs from the
    // stairway's arrival edge to the library door, each one turned and set
    // a little askew by the feet that climbed here. Draw-side only — the
    // flat carve keeps groundHeight pure, so the slabs seat on the bed and
    // nothing the player stands on moves.
    for (let i = 0; i < 9; i++) {
      const sx = Math.sin(i * 2.1) * 0.4
      const sz = -12.2 + i * 1.42
      const slab = mesh(new THREE.BoxGeometry(1.7 + ((i * 5) % 3) * 0.3, 0.16, 1.16), mat(TX.stoneD),
        sx, groundHeight(sx, sz, 'stairTop') + 0.02, sz, g)
      slab.rotation.y = 0.08 * (((i * 3) % 5) - 2)
      slab.userData.noPick = true
    }
    // two kerb stones where the path frays at the bed's shoulder
    const k1 = mesh(new THREE.BoxGeometry(0.72, 0.34, 0.52), mat(TX.stoneD), -1.6, groundHeight(-1.6, -6.5, 'stairTop') + 0.1, -6.5, g)
    const k2 = mesh(new THREE.BoxGeometry(0.6, 0.28, 0.44), mat(TX.stoneD), 1.7, groundHeight(1.7, -3.2, 'stairTop') + 0.08, -3.2, g)
    k1.rotation.y = 0.4
    k2.rotation.y = -0.3
    k1.userData.noPick = true
    k2.userData.noPick = true
    const lib = mesh(new THREE.CylinderGeometry(5.4, 6, 8, 12), mat(TX.stoneD), 0, 14, 6, g)
    lib.userData.noPick = true
    lib.userData.landmark = 'library'
    mesh(new THREE.ConeGeometry(6.4, 3.4, 12), mat(TX.stoneD), 0, 19.6, 6, g).userData.landmark = 'library'
    // #7632 — the stair-top camera stands at -z looking +z, so every face the
    // node advertises sits on the -z side of its building: the library door on
    // the near face, not the far one the landing used to see.
    const door = mesh(new THREE.BoxGeometry(1.8, 2.8, 0.3), mat(TX.wood), 0, 11.4, -0.1, g)
    door.userData.spot = 'libraryDoor'
    const tower = mesh(new THREE.CylinderGeometry(1.8, 2.1, 10, 10), mat(TX.stoneD), 8.5, 14.5, 8, g)
    tower.userData.noPick = true
    mesh(new THREE.ConeGeometry(2.4, 2, 10), mat(TX.stoneD), 8.5, 20.4, 8, g)
    // #838 item 16 — the NEAR tower's dial: the same warm breath the skyline
    // paints on the FAR tower (isle.js dialBreath, the LANDMARK_LAW glow) —
    // the island's one landmark is one landmark near and far.
    const dial = mesh(new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(DIAL.glow[0], DIAL.glow[1], DIAL.glow[2]), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: true }),
      8.5, 15.8, 6.1, g)
    dial.userData.noPick = true
    dial.userData.dial = true
    const tdoor = mesh(new THREE.BoxGeometry(1.2, 2.2, 0.3), mat(TX.iron), 8.5, 11.1, 6.1, g)
    tdoor.userData.spot = 'towerDoor'
    const cab = new THREE.Group()
    mesh(new THREE.BoxGeometry(4, 3, 3.4), mat(TX.plank), 0, 1.5, 0, cab)
    mesh(new THREE.ConeGeometry(3, 1.6, 4), mat(TX.wood), 0, 3.8, 0, cab).rotation.y = Math.PI / 4
    cab.position.set(-9, 11, 6)
    g.add(cab)
    // #7632 — dark plank so the door reads against the plank cabin wall
    const cdoor = mesh(new THREE.BoxGeometry(1, 2, 0.25), new THREE.MeshStandardMaterial({ color: 0x2e2018, roughness: 0.9 }), -9, 12, 4.25, g)
    cdoor.userData.spot = 'cabinDoor'
    // #7955 — windows on every face the approaches see: four on the library
    // drum, three on the clock tower, three on the cabin. Dark glass, never
    // warm — the lantern keeps the island's one warm light.
    // #8215 — the sea side joins them: the tower's bare fourth face wears its
    // pane too, so no face of any island building reads as a windowless box.
    windowPane(g, 6.5, 14.2, 8, -Math.PI / 2)
    windowPane(g, 0, 13.6, 0.2, Math.PI)
    windowPane(g, 0, 13.6, 11.8, 0)
    windowPane(g, -5.8, 13.6, 6, -Math.PI / 2)
    windowPane(g, 5.8, 13.6, 6, Math.PI / 2)
    windowPane(g, 10.5, 12.6, 8, Math.PI / 2)
    windowPane(g, 8.5, 14.2, 9.95, 0)
    windowPane(g, 8.5, 17.6, 6.15, Math.PI)
    windowPane(g, -9, 12.7, 7.72, 0, TX.plank)
    windowPane(g, -11.02, 12.7, 6, -Math.PI / 2, TX.plank)
    windowPane(g, -6.98, 12.7, 6, Math.PI / 2, TX.plank)
    seaPlane(g, -4, SEA_EXTENT, 0.9)
    tree(g, -4, groundHeight(-4, 4, 'stairTop'), 4, 1.3); tree(g, 5, groundHeight(5, 6, 'stairTop'), 6, 1.1); tree(g, -13, groundHeight(-13, 4, 'stairTop'), 4, 1.4)
    lantern(g, -1.9, groundHeight(-1.9, 0.6, 'stairTop'), 0.6); lantern(g, 1.9, groundHeight(1.9, 0.6, 'stairTop'), 0.6)
    crate(g, -6.2, groundHeight(-6.2, 2.6, 'stairTop') + 0.45, 2.6, 0.9, 0.4); barrel(g, -7.4, groundHeight(-7.4, 3.6, 'stairTop') + 0.4, 3.6, 0.9)
    boulder(g, TX.stoneD, -11.5, 14.1, 5, 1.1, 0.9); boulder(g, TX.stoneD, 11.8, 13.6, 9, 1, 0.2)
    tuft(g, -5.4, 7.05, 3.4, 1.1); tuft(g, 6.4, 7.05, 2.4, 1)
    isleGullBirds(g, 'stairTop', [0, 9, 0]) // #838 item 16 — the ring wheels the terrace and the dome
  },
  library(g) {
    const room = mesh(new THREE.CylinderGeometry(7, 7, 5.6, 14, 1, true), mat(TX.shelf, { side: THREE.BackSide }), 0, 2.8, 0, g)
    room.userData.noPick = true
    const fl = mesh(new THREE.CircleGeometry(7, 14), mat(TX.wood), 0, 0.02, 0, g); fl.rotation.x = -Math.PI / 2
    // #10326 item 3 (library pass) — the hub reads as a built wood room, not
    // noise murk: plank courses break the shell at the board, cap and high
    // lines, and a closed wood ceiling stops the open cylinder's grey facet
    // band. Draw-only, noPick, the floor's own seeded material language.
    for (const cy of [0.8, 2.3, 4.4]) {
      const course = mesh(new THREE.CylinderGeometry(6.9, 6.9, 0.12, 14, 1, true), mat(TX.wood, { side: THREE.DoubleSide }), 0, cy, 0, g)
      course.userData.noPick = true
    }
    const ceil = mesh(new THREE.CircleGeometry(7.05, 14), mat(TX.wood, { side: THREE.DoubleSide }), 0, 5.6, 0, g); ceil.rotation.x = Math.PI / 2; ceil.userData.noPick = true
    for (let k = 0; k < 10; k++) {
      const a = k * 0.628
      const shelf = mesh(new THREE.BoxGeometry(2.4, 3.4, 0.5), mat(TX.shelf), Math.sin(a) * 6.4, 1.9, Math.cos(a) * 6.4, g)
      shelf.rotation.y = a
      shelf.userData.noPick = true
      shelf.userData.landmark = 'libraryShelf'
      for (let b = 0; b < 5; b++) {
        const bk = mesh(new THREE.BoxGeometry(0.34, 0.5 + (b % 3) * 0.14, 0.14), new THREE.MeshStandardMaterial({ color: [0x7a2020, 0x203a6a, 0x2a5a2a, 0x6a5a1a][b % 4], roughness: 0.8 }), Math.sin(a) * 6.15 + (b - 2) * 0.4 * Math.cos(a), 1.1 + (b % 3) * 0.1, Math.cos(a) * 6.15 - (b - 2) * 0.4 * Math.sin(a), g)
        bk.rotation.y = a
        bk.userData.noPick = true
      }
      // #10326 item 3 — a shelf board under every book row and a cap rail on
      // the case top, so the spines stand on joinery instead of floating as
      // stickers on the noise wall. Same footprint as the case, one notch
      // proud of it so the board's edge catches the wash.
      const board = mesh(new THREE.BoxGeometry(2.4, 0.09, 0.56), mat(TX.wood), Math.sin(a) * 6.3, 0.8, Math.cos(a) * 6.3, g)
      board.rotation.y = a; board.userData.noPick = true
      const cap = mesh(new THREE.BoxGeometry(2.4, 0.08, 0.56), mat(TX.wood), Math.sin(a) * 6.3, 3.64, Math.cos(a) * 6.3, g)
      cap.rotation.y = a; cap.userData.noPick = true
    }
    // Scout round 20 — the dressed stands sat on the DOOR wall (-z), mirrored
    // from the yaws nodes.js authors (redBook -35, blueBook 35, pedestal 0):
    // the cone law put the books in front at the arrival pose while the meshes
    // stood behind the lens, and at the pose that framed them the cone excluded
    // them — a click on a plainly visible book fell through to outLibrary's
    // pick plane and walked the player out to the stairway. The 1993 contract
    // (#9859: a spot answers the mouse where it sits on screen) needs the
    // dressing and the authored heading to be the same heading.
    const rb = mesh(new THREE.BoxGeometry(0.9, 0.12, 0.62), mat(TX.pageR), -3.55, 1.3, 5.08, g)
    rb.rotation.set(-0.5, Math.PI - 0.6, 0); rb.userData.spot = 'redBook'
    mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.2), mat(TX.wood), -3.55, 0.6, 5.08, g)
    const bb = mesh(new THREE.BoxGeometry(0.9, 0.12, 0.62), mat(TX.pageB), 3.55, 1.3, 5.08, g)
    bb.rotation.set(-0.5, Math.PI + 0.6, 0); bb.userData.spot = 'blueBook'
    mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.2), mat(TX.wood), 3.55, 0.6, 5.08, g)
    const hearth = mesh(new THREE.BoxGeometry(2.6, 2.4, 1), mat(TX.stoneD), 6.6, 1.2, 0, g)
    hearth.rotation.y = Math.PI / 2
    hearth.userData.spot = 'fireplace'
    const fireLight = new THREE.PointLight(0xff7a30, 8, 14)
    fireLight.position.set(6, 1, 0); g.add(fireLight)
    fireLight.userData.flicker = true
    // #8203 — the room's warm source: a hearth wash that reaches the shelves,
    // the ladder mouth and the pedestal, and a stand light over each book so
    // the two books read at a glance. The hearth's 8/14 alone decayed to
    // nothing at their distance under inverse-square falloff.
    // #9181 — the wash also carried the SHELL: 16 decayed to ~0.3 at the
    // radius-7 wall, so the hub rendered as a black void around its own
    // puzzles (median 7/255 against the cave's 37). 30 lifts the shell into
    // the cabin's band without blowing the pedestal pool.
    const wash = new THREE.PointLight(0xffb870, 36, 30)
    wash.position.set(0, 3.6, 0); g.add(wash)
    for (const sx of [-3.55, 3.55]) {
      const standLit = new THREE.PointLight(0xffd9a0, 2.4, 8)
      standLit.position.set(sx, 2.3, 5.08); g.add(standLit)
    }
    // #9181 — the shell law's other half: no single centre light can reach a
    // radius-7 shell without scorching the floor under it, so the walls get
    // their own pools — three candle sconces on the shelf tops (the hearth
    // candle's own idiom: brass stick, emissive flame, flicker on the mesh,
    // the light steady because the flicker law rewrites a tagged light's
    // intensity). Seated at shelves 2/5/8: east aisle, book wall, west aisle
    // — the azimuths the wash and the hearth leave dark. Three beat five at
    // equal median (13.8 vs 14.2) for two fewer scene-wide lights.
    for (const k of [2, 5, 8]) {
      const a = k * 0.628
      const sx = Math.sin(a) * 6.3, sz = Math.cos(a) * 6.3
      mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.34), mat(TX.brass, { metalness: 0.5 }), sx, 3.77, sz, g).userData.noPick = true
      const flame = mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffb040, emissiveIntensity: 1.6 }), sx, 3.99, sz, g)
      flame.userData.flicker = true; flame.userData.noPick = true
      const sconce = new THREE.PointLight(0xffc270, 8, 13)
      sconce.position.set(Math.sin(a) * 5.6, 4.7, Math.cos(a) * 5.6); g.add(sconce)
    }
    const ped = mesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 8), mat(TX.stoneD), 0, 0.5, 4.2, g)
    ped.userData.spot = 'pedestal'
    const ladder = mesh(new THREE.BoxGeometry(1, 4.4, 0.12), mat(TX.wood), -6, 2.2, 0.5, g)
    ladder.rotation.y = 1.57; ladder.userData.spot = 'ladderDown'
    const rug = mesh(new THREE.CircleGeometry(2.6, 16), new THREE.MeshStandardMaterial({ color: 0x5a1f1a, roughness: 1, map: TX.pageR }), 0, 0.03, 1.6, g)
    rug.rotation.x = -Math.PI / 2; rug.userData.noPick = true
    for (const [bx, bz] of [[4.9, 1.5], [5.3, 2.1]]) crate(g, bx, 0.3, bz, 0.9, 0.5)
    barrel(g, -4.6, 0.4, 1.8, 0.8)
    for (const cz of [-1.05, 1.05]) {
      mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.34), mat(TX.brass, { metalness: 0.5 }), 6.45, 2.57, cz, g).userData.noPick = true
      const flame = mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffb040, emissiveIntensity: 1.6 }), 6.45, 2.78, cz, g)
      flame.userData.flicker = true; flame.userData.noPick = true
    }
  },
  cave(g) {
    const shell = mesh(new THREE.SphereGeometry(9, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), mat(TX.rock, { side: THREE.BackSide }), 0, 0, 0, g)
    shell.userData.noPick = true
    const pts = []
    for (let i = 0; i < 60; i++) { const a = i * 2.399, r = 7.4 * Math.sqrt(i / 60); pts.push(Math.sin(a) * r, 3.5 + Math.cos(i * 0.7) * 2 + r * 0.4, Math.cos(a) * r) }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.12, fog: false }))
    stars.userData.twinkle = true
    g.add(stars)
    // #1005 — the four true stars over the star panel. Their sizes ARE this
    // save's star code (dial rank 1-4, small to large), so the dome is the
    // clue and a walkthrough from another save is worthless. Sizes ride the
    // seed via updateTrueStars().
    // #8478 — the seats are the clue's whole job: the four stars were at
    // y 4.9-6.4, z -8 — OUTSIDE the radius-9 shell and at 61-65 deg elevation
    // from the cave pose, above every frame the node can produce, so the
    // star code's only clue was lit, twinkling and never seen. They now sit
    // inside the shell on the dome face, inside the arrival frame's cone at
    // every aspect (x tight enough for the phone's narrow hfov).
    const trueStars = new THREE.Group()
    for (let i = 0; i < 4; i++) {
      const s = mesh(starGeometry(STAR_SHAPES[i]), new THREE.MeshStandardMaterial({ color: 0xe8f0ff, emissive: 0x9db8ff, emissiveIntensity: 3, side: THREE.DoubleSide }), [-1.6, -0.55, 0.55, 1.6][i], [3.4, 4.0, 3.6, 3.2][i], -6.6, trueStars)
      s.userData.trueStar = i
      s.userData.twinkleStar = i
      s.userData.noPick = true
    }
    g.add(trueStars)
    const panel = mesh(new THREE.BoxGeometry(2.2, 1.6, 0.2), mat(TX.stoneD), 0, 1.6, -8.4, g)
    panel.userData.spot = 'starPanel'
    panel.userData.landmark = 'starPanel'
    // #8478 — the panel face was blank stone, so from the water of the room it
    // read as a slab, not the device the star code asks of. Four brass dial
    // bosses in a row and a carved star over them: the face says dial-panel.
    for (const bx of [-0.66, -0.22, 0.22, 0.66]) {
      const boss = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 12), mat(TX.brass, { metalness: 0.6 }), bx, 1.45, -8.27, g)
      boss.rotation.x = Math.PI / 2
      boss.userData.noPick = true
    }
    const pglyph = mesh(starGeometry(4), new THREE.MeshBasicMaterial({ color: 0xe8c37a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }), 0, 2.05, -8.28, g)
    pglyph.userData.noPick = true
    const wd = mesh(new THREE.BoxGeometry(1.8, 2.6, 0.3), mat(TX.plank), 4.8, 1.3, -6.8, g)
    wd.rotation.y = -0.6; wd.userData.spot = 'channelwoodDoor'
    // #10326 item 3 — the room becomes a cavern: a solid rock floor seats every
    // formation (the old 16-unit plane read as open ocean inside the dome), the
    // water stays only as the pool under the fall with a wet band seating its
    // cut, and strata rings high on the dome give the shell readable rock
    // courses. Seated above every prop the node can raise (fallTop tops at 4.1,
    // the true stars at 4.0), so nothing intersects. Draw-only: spots, gates
    // and the star code untouched.
    const floor = mesh(new THREE.CircleGeometry(9.4, 40), mat(TX.rock, { color: 0x7b848e }), 0, 0, 0, g)
    floor.rotation.x = -Math.PI / 2
    floor.userData.noPick = true
    // skirt: the shell's rim hangs below y0 and the old plane hid that void;
    // a rock cone under the floor edge closes it so the room reads seated.
    const skirt = mesh(new THREE.CylinderGeometry(9.4, 7, 3, 32, 1, true), mat(TX.rock, { color: 0x8a939e, emissive: 0x2c343c, emissiveIntensity: 0.7 }), 0, -1.5, 0, g)
    skirt.userData.noPick = true
    // pool: a circle inside the floor disc (a square plane's corners hung over
    // the rim), seated under the fall with the spot on it for the picker.
    const fall = mesh(new THREE.CircleGeometry(2.6, 24), mat(TX.sea.clone(), { color: 0x9fc4d8, transparent: true, opacity: 0.85 }), -4.2, 0.12, -5.2, g)
    fall.rotation.x = -Math.PI / 2
    fall.userData.spot = 'rocketDoor'
    const fallTop = mesh(new THREE.PlaneGeometry(2, 3.4), new THREE.MeshStandardMaterial({ map: TX.sea, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), -4.8, 2.4, -7.4, g)
    fallTop.userData.spot = 'rocketDoor'; fallTop.userData.fall = true
    // #8203 — the dome is the star code's only clue, so it carries the room:
    // a blue dome glow over the whole shell and a cool lamp at the panel face
    // (the old 3/18 lit nothing past its own shadow).
    const glow = new THREE.PointLight(0x9db8ff, 14, 26); glow.position.set(0, 4.5, -3); g.add(glow)
    const panelLit = new THREE.PointLight(0xbfd8ff, 5, 10); panelLit.position.set(0, 2.6, -6.6); g.add(panelLit)
    // Scout round 25 (#10562) — the seated pose turns its back on the +z wall,
    // so the dressed ladder had no pool of its own and read as a black
    // silhouette (the interior light law's min fell to 0.109). A cool lamp at
    // the wall puts the climb in light the way the shell's strata are.
    const ladderLit = new THREE.PointLight(0x9db8ff, 7, 13); ladderLit.position.set(0, 3.1, 6.4); g.add(ladderLit)
    for (const [sx, sz, sh] of [[-2.6, -3.6, 1.6], [3.4, -3, 1.1], [-1.2, -6, 0.8], [2.2, 2.4, 1.3], [-3.6, 1.2, 1.8], [5.6, -1.6, 0.7]]) {
      const spire = mesh(new THREE.ConeGeometry(0.22 + sh * 0.14, sh, 6), mat(TX.rock), sx, sh / 2, sz, g)
      spire.userData.noPick = true
    }
    boulder(g, TX.rock, -6.4, 0.4, -1.5, 0.7, 0.6)
    // Scout round 25 (#10562) — the way home is dressed, not announced: the
    // seated pose turns its back on a +z wall, and the ladder the library
    // climb starts from stands on it — two rails and five rungs, seated on
    // the rock floor and leaning into the shell. The spot rides the rails,
    // so the bare-spot backfill's 12-unit plane (outside a radius-9 room)
    // is never built for it, and t2 frames the climb the caption promises.
    for (const rx of [-0.35, 0.35]) {
      const rail = mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), mat(TX.wood), rx, 1.8, 8.0, g)
      rail.userData.spot = 'ladderUp'
    }
    for (let i = 0; i < 5; i++) {
      const rung = mesh(new THREE.BoxGeometry(0.82, 0.09, 0.09), mat(TX.wood), 0, 0.5 + i * 0.68, 8.0, g)
      rung.userData.noPick = true
    }
  },
  towerBase(g) {
    // #11573 scout round 34 — the shell's own grain: TX.stoneD is freq-2 noise
    // meant to tile at stone scale; stretched one full UV around a ~17 m drum
    // it smeared into cloud-like blobs, and the arrival frame read as open sky
    // under a cropped gear instead of a room (#8774's law for the cabin's
    // planks, applied to the drums). The clones repeat the grain at masonry
    // scale; the tagged census (mystviewcheck's tiling law) keeps them honest.
    const drumStone = TX.stoneD.clone()
    drumStone.repeat.set(6, 3)
    drumStone.needsUpdate = true
    const floorStone = TX.stoneD.clone()
    floorStone.repeat.set(3, 3)
    floorStone.needsUpdate = true
    const shell = mesh(new THREE.CylinderGeometry(2.6, 3, 8, 12, 1, true), mat(drumStone, { side: THREE.BackSide }), 0, 4, 0, g)
    shell.userData.noPick = true
    shell.userData.stoneTile = true
    const fl = mesh(new THREE.CircleGeometry(3, 12), mat(floorStone), 0, 0.02, 0, g); fl.rotation.x = -Math.PI / 2
    fl.userData.stoneTile = true
    gear(g, TX.brass, 1.5, 0, 4.4, -2.2, 0.4, 'towerGear')
    gear(g, TX.brass, 0.8, 1.6, 3, -1.8, -0.75, 'towerGear')
    // #11440 round-33 scout — every gear part wore noPick + a landmark tag, so
    // the arrival frame's one subject answered no mouse and no tap: towerBase
    // was the only node of 28 whose turn-0 pose framed nothing clickable. Each
    // gear's face now wears an invisible pick disc — dressed geometry (not a
    // bare plane's proxy), so the ray, the thumb rescue and the tap boxes all
    // read it, and CircleGeometry keeps it out of the shadow pass. Both sit
    // under mechLit's wash, so the light law still reads the room as lit.
    for (const [r, gx, gy, gz] of [[1.65, 0, 4.4, -2.2], [0.88, 1.6, 3, -1.8]]) {
      const d = mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), gx, gy, gz, g)
      d.userData.spot = 'towerMech'
    }
    const ladder = mesh(new THREE.BoxGeometry(0.9, 7, 0.1), mat(TX.wood), -1.6, 3.6, 1.4, g)
    ladder.userData.spot = 'towerClimb'
    const pipe = mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.6, 8), mat(TX.iron, { metalness: 0.6 }), 0, 6.6, 0.6, g)
    pipe.rotation.z = Math.PI / 2; pipe.userData.noPick = true
    for (const px of [-1.6, 1.6]) mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 10), mat(TX.brass, { metalness: 0.6 }), px, 6.6, 0.6, g).rotation.y = Math.PI / 2
    boulder(g, TX.stoneD, 1.8, 0.35, -1.2, 0.6, 0.8)
    // #8203 — the mechanism light: the shaft house had no source of its own,
    // so the gears and the climb ladder read as silhouettes in a black drum.
    const mechLit = new THREE.PointLight(0xffc878, 12, 22); mechLit.position.set(0, 5, 0.5); g.add(mechLit)
    const drumFill = new THREE.PointLight(0x8fb4ff, 3, 14); drumFill.position.set(0, 1.2, 2); g.add(drumFill)
  },
  towerTop(g) {
    // #11573 scout round 34 — the belfry drum wears the same tiled grain as
    // the shaft house below it; one full UV here smeared the same way.
    const belfryStone = TX.stoneD.clone()
    belfryStone.repeat.set(6, 2)
    belfryStone.needsUpdate = true
    const belfryFloor = TX.stoneD.clone()
    belfryFloor.repeat.set(3, 3)
    belfryFloor.needsUpdate = true
    const shell = mesh(new THREE.CylinderGeometry(2.6, 2.6, 4, 12, 1, true), mat(belfryStone, { side: THREE.BackSide }), 0, 2, 0, g)
    shell.userData.noPick = true
    shell.userData.stoneTile = true
    const fl = mesh(new THREE.CircleGeometry(2.6, 12), mat(belfryFloor), 0, 0.02, 0, g); fl.rotation.x = -Math.PI / 2
    fl.userData.stoneTile = true
    // #8208 pose pass — the belfry reads as ONE mechanism, not three floating
    // shapes: the cog ring rides a shaft into the drum wall (#7955's law — no
    // bare rings in the air) and frames the book below it, the book of cogs
    // rests on a lectern with its cog clasp, and the great lever stands in its
    // own pivot housing. Pilasters give the drum wall structure at a glance.
    for (const a of [90, 150, 210, 330]) {
      const ar = THREE.MathUtils.degToRad(a)
      const pil = mesh(new THREE.BoxGeometry(0.4, 4, 0.4), mat(TX.stoneD), Math.sin(ar) * 2.42, 2, Math.cos(ar) * 2.42, g)
      pil.userData.noPick = true
    }
    gear(g, TX.brass, 1.1, 0, 2.0, -2.0, 0.9, null, { z: -2.5 })
    // the lectern: base slab, stone pedestal, then the tilted desk
    mesh(new THREE.BoxGeometry(0.8, 0.14, 0.7), mat(TX.rock), 0, 0.07, -1.45, g).userData.noPick = true
    mesh(new THREE.BoxGeometry(0.5, 1.0, 0.42), mat(TX.stoneD), 0, 0.6, -1.45, g).userData.noPick = true
    const stand = mesh(new THREE.BoxGeometry(1, 0.12, 0.7), mat(TX.brass, { metalness: 0.6 }), 0, 1.2, -1.4, g)
    stand.rotation.x = -0.4; stand.userData.spot = 'mechanicalBook'
    // the book of cogs: leather covers over a page block, cog clasp at the fore-edge
    const bk = new THREE.Group(); bk.position.set(0, 1.28, -1.4); bk.rotation.x = -0.4; g.add(bk)
    mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), mat(TX.wood, { color: 0x7a4a26 }), 0, 0, 0, bk).userData.noPick = true
    mesh(new THREE.BoxGeometry(0.62, 0.09, 0.44), new THREE.MeshStandardMaterial({ color: 0xe9dcbd, roughness: 0.9 }), 0, 0.07, 0, bk).userData.noPick = true
    const clasp = mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 12), mat(TX.brass, { metalness: 0.6 }), 0, 0.09, 0.24, bk)
    clasp.userData.spin = 0.6; clasp.userData.noPick = true
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), mat(TX.brass, { metalness: 0.6 }), 0, 0.09, 0.24, bk).rotation.x = Math.PI / 2
    // the great lever in its pivot housing: base, pedestal, axle at the foot, brass knob at the head
    mesh(new THREE.BoxGeometry(0.9, 0.16, 0.9), mat(TX.rock), 1.75, 0.08, 0.2, g).userData.noPick = true
    mesh(new THREE.BoxGeometry(0.55, 0.62, 0.55), mat(TX.stoneD), 1.75, 0.42, 0.2, g).userData.noPick = true
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 8), mat(TX.iron, { metalness: 0.6 }), 1.68, 0.76, 0.2, g).rotation.z = Math.PI / 2
    const lever = mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6), mat(TX.iron, { metalness: 0.7 }), 2.1, 1.4, 0.2, g)
    lever.rotation.z = 0.6; lever.userData.spot = 'towerLever'; lever.userData.landmark = 'towerLever'
    mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(TX.brass, { metalness: 0.6 }), 2.55, 2.06, 0.2, g).userData.noPick = true
    // #8203 — the belfry light: an open room at dusk still needs its own
    // source, or the clasp book and the great lever float unlit.
    const belfry = new THREE.PointLight(0xffd090, 10, 18); belfry.position.set(0, 3.2, 0); g.add(belfry)
    const belfryFill = new THREE.PointLight(0x8fb4ff, 2.5, 12); belfryFill.position.set(0, 1, 1.5); g.add(belfryFill)
  },
  cabin(g) {
    // #8774 — the shell's own grain: TX.plank is low-frequency noise meant to
    // tile at furniture scale; stretched one full UV across a 6×3.2×5 box face
    // it smeared into orange marble. A clone repeats the grain at wood scale
    // (the clone shares the canvas; wrap is already RepeatWrapping).
    const plankWall = TX.plank.clone()
    plankWall.repeat.set(3, 2)
    plankWall.needsUpdate = true
    const shell = mesh(new THREE.BoxGeometry(6, 3.2, 5), mat(plankWall, { side: THREE.BackSide }), 0, 1.6, 0, g)
    shell.userData.noPick = true
    const safe = mesh(new THREE.BoxGeometry(1.6, 1.4, 1), mat(TX.iron, { metalness: 0.6, roughness: 0.35 }), 0, 1.1, -2.1, g)
    safe.userData.spot = 'safe'
    const dial = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), mat(TX.brass, { metalness: 0.7 }), 0.4, 1.3, -1.55, g)
    dial.rotation.x = Math.PI / 2; dial.userData.spot = 'safe'
    const shelf = mesh(new THREE.BoxGeometry(2.4, 0.12, 0.7), mat(TX.wood), -1.6, 1.5, 1.6, g)
    shelf.userData.spot = 'cabinShelf'
    shelf.userData.landmark = 'cabinShelf'
    // round-32 scout — the shelf's own voice promises stone markers "each
    // etched with a link-symbol" whose glow counts the Ages found, and the
    // world used to answer four plain cubes with no etching and no light.
    // Four Age stones now, each wearing its Age's sigil etched on the face the
    // shelf lamp lights (the sigil shapes are the gallery's own, #838 item 9),
    // and updateLinkStones() lights the stones whose Age stands found — the
    // #7937 stele law (lit vs rest, two opacities) read here as emissive.
    const STONE_KEYS = AGE_KEYS
    const STONE_COL = { mechanical: 0x9a7a20, selenitic: 0x2a7a3a, channelwood: 0x2a4a9a, stoneship: 0x9a2a20 }
    STONE_KEYS.forEach((key, i) => {
      const sx = -2.4 + i * 0.5
      const body = mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), new THREE.MeshStandardMaterial({ color: STONE_COL[key] }), sx, 1.66, 1.6, g)
      body.userData.spot = 'cabinShelf'
      body.userData.landmark = 'cabinShelf'
      body.userData.linkBody = key
      body.material.emissive.setHex(0xffe6a8)
      body.material.emissiveIntensity = 0
      const sig = new THREE.Group()
      sig.position.set(sx, 1.68, 1.685)
      g.add(sig)
      sig.userData.linkStone = key
      const sigMat = mat(TX.brass, { metalness: 0.15, roughness: 0.4 })
      sigMat.emissive.setHex(0xffe6a8)
      sigMat.emissiveIntensity = 0.06 // the rest light: etched, not lit
      const S = 0.38 // the gallery sigils at stone scale
      if (key === 'selenitic') {
        const sun = mesh(new THREE.CircleGeometry(0.16, 12), sigMat, -0.12, 0.1, 0, sig)
        const moon = mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14), sigMat, 0.14, -0.1, 0, sig)
        sun.userData.noPick = true; moon.userData.noPick = true
        sun.userData.linkSigil = key; moon.userData.linkSigil = key
        sun.scale.setScalar(S); moon.scale.setScalar(S)
      } else if (key === 'channelwood') {
        const star = mesh(starGeometry(5), sigMat, 0, 0, 0, sig)
        star.scale.setScalar(0.5 * S); star.userData.noPick = true; star.userData.linkSigil = key
      } else if (key === 'stoneship') {
        const wheel = mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14), sigMat, 0, 0.12, 0, sig)
        const wave = mesh(new THREE.BoxGeometry(0.4, 0.05, 0.03), sigMat, 0, -0.14, 0, sig)
        wheel.userData.noPick = true; wave.userData.noPick = true
        wheel.userData.linkSigil = key; wave.userData.linkSigil = key
        wheel.scale.setScalar(S); wave.scale.setScalar(S)
      } else {
        for (const [cx, cy] of [[-0.13, 0.08], [0.13, 0.08], [0, -0.12]]) {
          const cog = mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 10), sigMat, cx, cy, 0, sig)
          cog.userData.noPick = true; cog.userData.linkSigil = key
          cog.scale.setScalar(S)
        }
      }
    })
    crate(g, 1.9, 0.3, 1.2, 0.9, 0.5); barrel(g, -2.2, 0.4, -1.2, 0.6)
    mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.3), mat(TX.wood, { color: 0xe8dcc0 }), 1.2, 1.95, -2.1, g).userData.noPick = true
    // #10243 — the flame's flicker flag was real but its material was opaque:
    // the opacity beat had nowhere to land. transparent lets the flame pulse.
    const cflame = mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffb040, emissiveIntensity: 1.5, transparent: true }), 1.2, 2.16, -2.1, g)
    cflame.userData.flicker = true; cflame.userData.noPick = true
    // #8203 — the workshop's three sources: the candle over the safe, a shelf
    // lamp over the link stones, and a room fill so the planks read as walls.
    // #8774 — all three were tuned to light the room like a stage: in a 6×3.2×5
    // box, inverse-square at 1–3 m meant every surface took 1–2.25 from the
    // candle alone plus the other two, and the whole room blew to one orange
    // swirl with the link stones unreadable. Each source is now a local pool —
    // the candle a near flame over the safe, the shelf lamp a faint glow that
    // lets the stones' own colors read, the fill low enough that the planks
    // read as planks. The room is dim wood with warm pools, as the look page
    // promises ("a dusk-lit place with one living mechanism breathing in it").
    const candleLit = new THREE.PointLight(0xffc98e, 2.0, 8); candleLit.position.set(1.2, 1.9, -1.9); g.add(candleLit)
    // #10243 — the candle breathes: the light flicker law is now base-relative,
    // so the pool flickers around its own #8774 seat (amp 0.5 — never the
    // 0-trough that would drop the safe's hot spot under the light law's 0.25).
    candleLit.userData.flicker = true; candleLit.userData.flickerBase = 2; candleLit.userData.flickerAmp = 0.5
    const shelfLit = new THREE.PointLight(0xffe2b8, 2.0, 5.5); shelfLit.position.set(-1.6, 1.85, 1.2); g.add(shelfLit)
    const roomFill = new THREE.PointLight(0xdb9a60, 0.9, 9); roomFill.position.set(0, 1.7, 0); g.add(roomFill)
  },
  selenitic(g) {
    terrainField(g, TX.selenG, 'selenitic')
    // #9965 — the dome's water is not a ghost sheet: at 0.25 the plane (and
    // the chop sheet's min(0.38, opacity × 0.42) ≈ 0.105) hid the pinned chop
    // swell, the grain drift and the green ladder — the first frame of the
    // first Age wore a dead grey band (measured sd 1.2–2.7 vs the dock's
    // 16–23). 0.68 keeps the drowned garden reading through while the water
    // carries the Age; mystviewcheck's dome-water law measures the band.
    seaPlane(g, 0.02, SEA_EXTENT, 0.68)
    moon(g, 26, 22, 30, 8, null, null)
    const glow0 = new THREE.PointLight(0x9fd8b0, 12, 70); glow0.position.set(0, 10, 0); g.add(glow0)
    for (let r = 0; r < 4; r++) { const ring = mesh(new THREE.TorusGeometry(8 + r * 5, 0.7, 8, 40), mat(TX.selen), 0, 0.4 + r * 0.25, 0, g); ring.rotation.x = Math.PI / 2; ring.userData.noPick = true }
    const sph = mesh(new THREE.SphereGeometry(1.4, 20, 16), mat(TX.stoneD, { metalness: 0.2 }), 0, 1.6, -3, g)
    sph.userData.spot = 'sphere'
    sph.userData.landmark = 'sphere'
    const tones = [0, 1, 2, 3]
    tones.forEach((t) => {
      const a = t * 1.57 + 0.785 // staggered on the diagonals — the sightline to the sphere stays clear
      const post = mesh(new THREE.CylinderGeometry(0.12, 0.14, 2), mat(TX.stoneD), Math.sin(a) * 6, 1, Math.cos(a) * 6 - 3, g)
      post.userData.noPick = true
      const bulb = mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshStandardMaterial({ color: 0x30ff90, emissive: 0x10cc60, emissiveIntensity: 0.6 }), Math.sin(a) * 6, 2.2, Math.cos(a) * 6 - 3, g)
      bulb.userData.tone = t; bulb.userData.noPick = true
    })
    // the trailhead: an arch of standing stones off the left of the landing,
    // mouth of the path down to the sounding field
    const bear = THREE.MathUtils.degToRad(-118)
    const ax = Math.sin(bear) * 11, az = Math.cos(bear) * 11 - 16
    for (const s of [-1.4, 1.4]) mesh(new THREE.BoxGeometry(0.8, 3.4, 0.8), mat(TX.grey), ax + s, 1.7, az, g)
    mesh(new THREE.BoxGeometry(3.8, 0.7, 0.9), mat(TX.grey), ax, 3.7, az, g).userData.spot = 'toSelSound'
    for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(1.6, 0.18, 1), mat(TX.stoneD), ax - Math.sin(bear) * i * 1.2, 0.4 + i * 0.02, az - Math.cos(bear) * i * 1.2, g).userData.spot = 'toSelSound'
    boulder(g, TX.selen, -18, 1.2, 10, 2.4, 0.6); boulder(g, TX.selen, 17, 0.9, 12, 1.8, 1.4); boulder(g, TX.selen, -13, 0.7, 22, 1.3, 0.3)
    tuft(g, 6, 0.6, 14, 1.4, 0x2f6a44); tuft(g, -7, 0.6, 18, 1.2, 0x2f6a44)
    // #8215 bullet 3 — the landing wears its terrace: a carved stone pad
    // riding above the chop (the flat bed sat at the waterline, so the sea
    // hid under the rings and nothing read as dressed ground), surf lapping
    // its rim, the sphere seated in a dial instead of floating, and moss,
    // tufts and ferns so the dusk-lit place breathes. Display only: every
    // addition is noPick, no gameplay, no terrain law touched.
    const terr = mesh(new THREE.CylinderGeometry(26, 27.5, 0.7, 48), mat(TX.stoneD), 0, 0, 0, g)
    terr.userData.noPick = true
    const dial = mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.45, 24), mat(TX.grey), 0, 0.25, -3, g)
    dial.userData.noPick = true
    // #10326 — the near field reads as a built way: a run of dressed slabs from
    // the camera's feet to the sphere's dial, flanked by two leaning steles and
    // a fallen cap block, so the bottom of the frame is masonry under the moon
    // instead of an empty band. Draw-only, noPick, terrain law untouched.
    for (let i = 0; i < 8; i++) {
      const slab = mesh(new THREE.BoxGeometry(2.4 - (i % 2) * 0.2, 0.16, 1.05), mat(TX.stoneD), (i % 3 - 1) * 0.12, 0.44, -15 + i * 1.15, g)
      slab.rotation.y = ((i * 37) % 10 - 5) * 0.006
      slab.userData.noPick = true
    }
    for (const [sx, sz, tilt] of [[-2.3, -12.5, 0.09], [2.4, -11.5, -0.07]]) {
      const st = mesh(new THREE.BoxGeometry(0.7, 2.6, 0.5), mat(TX.grey), sx, 1.5, sz, g)
      st.rotation.z = tilt
      st.userData.noPick = true
    }
    const cap = mesh(new THREE.BoxGeometry(1.5, 0.5, 0.9), mat(TX.stoneD), -1.9, 0.6, -14.2, g)
    cap.rotation.set(0.1, 0.5, 0.12)
    cap.userData.noPick = true
    for (let k = 0; k < 5; k++) { const a = k * 1.256 + 0.4; boulder(g, TX.selen, Math.sin(a) * 2.2, 0.42, Math.cos(a) * 2.2 - 3, 0.3 + (k % 3) * 0.1, a) }
    for (let k = 0; k < 26; k++) {
      const a = k * 0.2419, r = 26.6 + (k % 3) * 0.5
      const f = mesh(new THREE.IcosahedronGeometry(0.3 + (k % 4) * 0.08, 0), new THREE.MeshStandardMaterial({ color: 0xbfe8cf, roughness: 0.9 }), Math.sin(a) * r, 0.42, Math.cos(a) * r, g)
      f.scale.y = 0.4; f.userData.noPick = true
    }
    for (const [mx, mz, mr] of [[2.5, -6.5, 1.1], [-3.2, -0.5, 0.9], [6.5, -0.5, 1.3], [-7.5, -9, 1.0], [0.5, 4.5, 1.4], [-5, 8, 1.1]]) {
      const m = mesh(new THREE.CircleGeometry(mr, 12), new THREE.MeshStandardMaterial({ color: 0x1d4630, roughness: 1 }), mx, 0.62, mz, g)
      m.rotation.x = -Math.PI / 2; m.userData.noPick = true
    }
    for (const [tx, tz, ts, tt] of [[5, -10, 1.6, 0x2f6a44], [-6, -8, 1.3, 0x35704a], [9.5, 2, 1.8, 0x2f6a44], [-10.5, 3, 1.4, 0x35704a], [3, 8.5, 1.5, 0x2f6a44], [-4, 12, 1.2, 0x35704a], [12.5, -6, 1.3, 0x2f6a44], [-13.5, -4, 1.5, 0x35704a], [7.5, -16, 1.2, 0x2f6a44], [-8.5, -14.5, 1.4, 0x35704a]]) tuft(g, tx, 0.6, tz, ts, tt)
    const fern = (fx, fz, s) => {
      for (let k = 0; k < 5; k++) {
        const a = k * 1.2566
        const bl = mesh(new THREE.ConeGeometry(0.05 * s, 1.1 * s, 4), new THREE.MeshStandardMaterial({ color: 0x2a5c3a, roughness: 1 }), fx + Math.sin(a) * 0.18 * s, 0.6 + 0.5 * s, fz + Math.cos(a) * 0.18 * s, g)
        bl.rotation.set(Math.cos(a) * 0.5, 0, Math.sin(a) * -0.5)
        bl.userData.noPick = true
      }
    }
    fern(4.5, -6.5, 1.4); fern(-5.5, -5, 1.1); fern(8, 6, 1.3); fern(-9, 0.5, 1.2)
    // #11225 fresh-eyes sweep — the sound-book's own prose promised a tree
    // stump ("a book bound into a tree stump") while the world wore only the
    // #9859 invisible backfill plane: the cursor labelled empty air and the
    // click fell on nothing. The stump now stands at its authored bearing
    // (102° from the landing camera, #10214's atan2(dx, dz) law), the open
    // book bound into its crown and tilted at the reader, six painted pages
    // biggest-to-smallest like the sounding path's stones, sharing their
    // hum-light. Tagging the meshes retires the bare plane (#9859's tagged
    // check); the anchor law still holds — the trunk is the first tagged mesh
    // and its own centre answers the ray.
    {
      const ba = THREE.MathUtils.degToRad(102)
      const bx = Math.sin(ba) * 9.5, bz = -16 + Math.cos(ba) * 9.5
      // The terrace's concentric bunds (rings of r8/13/18/23, tube 0.7) are
      // walls between the landing camera and anything past r18: ring-18's crest
      // (y 1.6) sits 4.3 m out and swallowed a stump standing on the flat
      // terrace. The stump therefore grows on its own mound (top y 0.9), which
      // lifts the whole dressing over the crest's sight line from eye 1.7.
      const L = 0.55
      const mound = mesh(new THREE.CylinderGeometry(1.1, 1.9, 0.8, 12), mat(TX.selen, { color: 0x8a9a7a }), bx, 0.5, bz, g)
      mound.userData.noPick = true
      const trunk = mesh(new THREE.CylinderGeometry(0.52, 0.8, 1.1, 9), mat(TX.wood, { color: 0xb49a78 }), bx, 0.9 + L, bz, g)
      trunk.userData.spot = 'soundBook'
      const cut = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 9), mat(TX.wood, { color: 0xd8b878 }), bx, 1.48 + L, bz, g)
      cut.userData.noPick = true
      for (const rr of [0.3, 0.18]) { const ring = mesh(new THREE.TorusGeometry(rr, 0.015, 5, 16), new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: 1 }), bx, 1.52 + L, bz, g); ring.rotation.x = Math.PI / 2; ring.userData.noPick = true }
      for (let k = 0; k < 3; k++) { const ra = k * 2.094 + 0.5; const root = mesh(new THREE.ConeGeometry(0.16, 0.7, 5), mat(TX.wood, { color: 0x7a6448 }), bx + Math.sin(ra) * 0.72, 0.42 + L, bz + Math.cos(ra) * 0.72, g); root.rotation.set(Math.cos(ra) * 0.9, 0, -Math.sin(ra) * 0.9); root.userData.noPick = true }
      const bk = new THREE.Group()
      bk.position.set(bx, 1.62 + L, bz)
      // YXZ: yaw to the stump→camera bearing (+102°, the mirror of the bare
      // plane's own heading), then tilt the crown back around the book's own
      // axis so the painted pages face the reader.
      bk.rotation.order = 'YXZ'
      bk.rotation.set(-0.5, THREE.MathUtils.degToRad(102), 0)
      const cover = mesh(new THREE.BoxGeometry(0.78, 0.05, 0.54), mat(TX.wood, { color: 0x33200f }), 0, 0, 0, bk)
      cover.userData.spot = 'soundBook'
      const pageMat = new THREE.MeshStandardMaterial({ color: 0xd9cfa9, roughness: 0.9, emissive: 0x16281c, emissiveIntensity: 0.35 })
      for (const sx of [-1, 1]) {
        const pg = mesh(new THREE.BoxGeometry(0.35, 0.035, 0.48), pageMat, sx * 0.19, 0.045, 0, bk)
        pg.rotation.z = sx * -0.08
        pg.userData.spot = 'soundBook'
      }
      // six painted pages — each stone of the sounding path, biggest to smallest
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? 1 : -1, j = i % 3
        const dot = mesh(new THREE.CircleGeometry(0.07 - i * 0.008, 10), new THREE.MeshStandardMaterial({ color: 0x2a7a3a, emissive: 0x3fd07a, emissiveIntensity: 0.9, roughness: 0.8 }), side * 0.19, 0.085, (j - 1) * 0.15, bk)
        dot.rotation.x = -Math.PI / 2
        dot.userData.noPick = true
      }
      g.add(bk)
    }
  },
  selSound(g) {
    // camera at [0,1.7,-46], facing +z: the stone field recedes toward a
    // sealed gate in the cliff, the moon low on the right shoulder
    terrainField(g, TX.selenG, 'selSound')
    // #9965 — same law as the landing: the sounding path's water carries the
    // Age's chop and grain, not a ghost sheet (the stones' hum reads over it).
    seaPlane(g, 0.02, SEA_EXTENT, 0.6)
    moon(g, 5, 24, 8, 5.5, null, 'lookMoon')
    // the corridor walls: two green-black rock shoulders, striated like the
    // original's narrow fissure (vertical strata, not flat grey slabs)
    rocks(g, TX.strata, [[-9, 3.4, -32, 8, 8, 14, 0.12], [9.5, 3.8, -33, 8, 9, 14, -0.12]])
    rocks(g, TX.selen, [[-9.4, 7.2, -33, 4, 1.6, 8, 0.1], [9.2, 8.2, -34, 3.4, 1.8, 8, -0.1]])
    // six stepping stones, biggest to smallest — the biggest sings the lowest
    const yaws = [-14, 10, -8, 14, -4, 8]
    yaws.forEach((yd, i) => {
      const a = THREE.MathUtils.degToRad(yd)
      const d = 7.5 + i * 1.7
      const r = 1.5 - i * 0.18
      const st = mesh(new THREE.CylinderGeometry(r, r * 1.12, 0.5, 12), mat(TX.stoneD, { metalness: 0.15, emissive: 0x16281c, emissiveIntensity: 0.35 }), Math.sin(a) * d, 0.25, -46 + Math.cos(a) * d, g)
      st.userData.spot = `stone${i}`; st.userData.landmark = 'selStones'; st.userData.mech = `selStone${i}`
      const rim = mesh(new THREE.TorusGeometry(r * 0.92, 0.05, 6, 18), new THREE.MeshStandardMaterial({ color: 0x9fe8b8, emissive: 0x3fd07a, emissiveIntensity: 0.9 }), Math.sin(a) * d, 0.51, -46 + Math.cos(a) * d, g)
      rim.rotation.x = Math.PI / 2; rim.userData.noPick = true; rim.userData.mech = `selTell${i}`
    })
    // the sealed gate: slab of rock between cliff piers, grinds down when the path rings true
    rocks(g, TX.grey, [[-4.6, 3.4, -27, 5, 8, 4, 0], [4.6, 3.6, -27, 5, 8.4, 4, 0]])
    rocks(g, TX.grey, [[0, 8.1, -27, 11, 1.6, 3.6, 0]])
    const slab = mesh(new THREE.BoxGeometry(4.2, 6.4, 0.8), mat(TX.stoneD), 0, 3.2, -27.4, g)
    slab.userData.spot = 'toSelThrone'; slab.userData.mech = 'selPathSlab'
    boulder(g, TX.grey, -6.8, 0.5, -31, 1.1, 0.5); boulder(g, TX.selen, 7.2, 0.6, -30, 1.4, 1.1); boulder(g, TX.grey, 5.4, 0.4, -38, 0.9, 0.2)
    tuft(g, -5.6, 0.12, -36, 1.1, 0x2f6a44); tuft(g, 6.2, 0.12, -41, 1.3, 0x2f6a44)
    // #8215 bullet 3 — the causeway wears its bed: the six singing stones
    // stood at the waterline on bare flats, so the swell hid their feet and
    // the corridor read as stones floating on nothing. A low stone islet now
    // seats them above the chop, breakers ring its rim, and wind tufts comb
    // between the stones and the gate. Display only: noPick throughout, the
    // stones, hotspots and mechs untouched, terrain law untouched.
    const bed = mesh(new THREE.CylinderGeometry(3.6, 4.2, 0.32, 28), mat(TX.stoneD), 0.5, 0, -34.6, g)
    bed.scale.z = 2.2; bed.userData.noPick = true
    for (let k = 0; k < 16; k++) {
      const a = k * 0.3927
      const f = mesh(new THREE.IcosahedronGeometry(0.3 + (k % 3) * 0.1, 0), new THREE.MeshStandardMaterial({ color: 0xbfe8cf, roughness: 0.9 }), 0.5 + Math.sin(a) * 3.9, 0.06, -34.6 + Math.cos(a) * 8.2, g)
      f.scale.y = 0.4; f.userData.noPick = true
    }
    boulder(g, TX.stoneD, -2.4, 0.2, -40.5, 0.5, 0.9); boulder(g, TX.stoneD, 3.2, 0.2, -32.4, 0.45, 2.1); boulder(g, TX.grey, -2.9, 0.18, -30.6, 0.4, 1.4)
    tuft(g, -2.0, 0.16, -39.2, 1.0, 0x35704a); tuft(g, 3.0, 0.16, -31.2, 0.9, 0x2f6a44); tuft(g, -2.8, 0.16, -33.4, 0.8, 0x35704a)
  },
  selThrone(g) {
    // camera at [0,1.5,-2]: a roofed chamber open to the night through a
    // window arch ahead; the moon stands outside it, the sun only at one
    // turn of the throne. Walls are piers and lintels, never a closed shell,
    // so the arch is a real hole the landmark check can see through.
    // #11573 scout round 34 — the chamber's stone wore one full UV per face
    // (a 13 m wall stretching the freq-2 noise into vertical streaks); the
    // clones tile it at masonry scale, the #8774 law once more.
    const hallStone = TX.stoneD.clone()
    hallStone.repeat.set(6, 3)
    hallStone.needsUpdate = true
    const hallFloor = TX.stoneD.clone()
    hallFloor.repeat.set(6, 6)
    hallFloor.needsUpdate = true
    const fl = mesh(new THREE.CircleGeometry(6.5, 16), mat(hallFloor), 0, 0.02, -2, g); fl.rotation.x = -Math.PI / 2; fl.userData.noPick = true; fl.userData.stoneTile = true
    const hallBack = mesh(new THREE.BoxGeometry(13, 5.4, 0.8), mat(hallStone), 0, 2.7, -6.4, g); hallBack.userData.noPick = true; hallBack.userData.stoneTile = true // back wall
    for (const sx of [-5.4, 5.4]) { const w = mesh(new THREE.BoxGeometry(1.6, 5.4, 9), mat(hallStone), sx, 2.7, -2, g); w.userData.noPick = true; w.userData.stoneTile = true } // side walls
    const roof = mesh(new THREE.BoxGeometry(13, 1, 9.6), mat(hallStone), 0, 5.9, -2, g); roof.userData.noPick = true; roof.userData.stoneTile = true // roof
    // the window arch ahead: piers + lintel, opening between them
    mesh(new THREE.BoxGeometry(2, 5.2, 0.7), mat(TX.grey), -3.2, 2.6, 2.6, g).userData.noPick = true
    mesh(new THREE.BoxGeometry(2, 5.2, 0.7), mat(TX.grey), 3.2, 2.6, 2.6, g).userData.noPick = true
    mesh(new THREE.BoxGeometry(8.6, 1.1, 0.7), mat(TX.grey), 0, 4.6, 2.6, g).userData.noPick = true
    const plaque = mesh(new THREE.BoxGeometry(2.6, 0.9, 0.24), mat(TX.brass, { metalness: 0.5 }), 0, 3.6, 2.9, g)
    plaque.userData.spot = 'throneCarving'
    moon(g, -14.5, 2.6, 50, 3.4, 'selMoon', null)
    const sun = mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffb84a, emissiveIntensity: 1.1, fog: false }), 14.5, 2.1, 50, g)
    sun.userData.noPick = true; sun.userData.mech = 'selSun'; sun.scale.setScalar(0.02)
    // the throne: bronze collar, stone seat, high back — it swivels on the
    // worn circle of eight notches
    const chair = new THREE.Group()
    mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.9, 10), mat(TX.stoneD), 0, 0.45, 0, chair).userData.spot = 'selChair'
    mesh(new THREE.BoxGeometry(1.1, 0.16, 1.1), mat(TX.stoneD), 0, 0.98, 0, chair).userData.spot = 'selChair'
    const back = mesh(new THREE.BoxGeometry(1.1, 1.5, 0.25), mat(TX.stoneD), 0, 1.8, 0.5, chair); back.userData.landmark = 'selChair'; back.userData.spot = 'selChair'
    mesh(new THREE.TorusGeometry(0.8, 0.09, 6, 16), mat(TX.brass, { metalness: 0.6 }), 0, 1.02, 0, chair).rotation.x = Math.PI / 2
    chair.position.set(0, 0, 0.6)
    chair.userData.mech = 'selChair'
    g.add(chair)
    for (let k = 0; k < 8; k++) { const a = k * 0.7854; const n = mesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), mat(TX.grey, { emissive: 0xffcf7a, emissiveIntensity: 0 }), Math.sin(a) * 1.6, 0.05, 0.6 + Math.cos(a) * 1.6, g); n.userData.noPick = true; n.userData.mech = 'selNotch'; n.userData.notch = k }
    // the high doorway in the right wall, sealed until sun and moon agree
    const door = mesh(new THREE.BoxGeometry(0.8, 3.4, 1.8), mat(TX.stoneD), 4.15, 1.7, -2.2, g)
    door.userData.spot = 'toSelGate'; door.userData.mech = 'selAlignDoor'
    mesh(new THREE.BoxGeometry(0.5, 4.4, 2.6), mat(TX.grey), 5.7, 2.2, -2.2, g).userData.noPick = true
    for (const bx of [-4.3, 4.3]) {
      mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.5, 6), mat(TX.iron, { metalness: 0.6 }), bx, 0.75, 1.5, g).userData.noPick = true
      const bowl = mesh(new THREE.CylinderGeometry(0.34, 0.2, 0.26, 8), mat(TX.brass, { metalness: 0.6 }), bx, 1.6, 1.5, g)
      bowl.userData.noPick = true
      const fl = mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xff9030, emissiveIntensity: 1.6 }), bx, 1.85, 1.5, g)
      fl.userData.flicker = true; fl.userData.noPick = true
      const bt = new THREE.PointLight(0xff9040, 2.2, 9); bt.position.set(bx, 1.95, 1.5); g.add(bt)
      bt.userData.flicker = true
    }
  },
  selGate(g) {
    // camera at [0,4.5,-10] on a cut terrace facing +z: the mountain wall
    // ahead, switchback steps climbing to the right, the door behind
    const floor = mesh(new THREE.BoxGeometry(24, 0.6, 20), mat(TX.grey), 0, 4, -5, g); floor.userData.noPick = true
    const lip = mesh(new THREE.BoxGeometry(24, 0.5, 1), mat(TX.stoneD), 0, 4.55, 5.4, g); lip.userData.noPick = true
    const wall = mesh(new THREE.BoxGeometry(50, 10, 6), mat(TX.selen), 0, 7, 9, g)
    wall.userData.landmark = 'selMountain'; wall.userData.noPick = true
    rocks(g, TX.selen, [[-14, 5.5, 4, 10, 11, 8, 0.2], [15, 6, 3, 9, 12, 7, -0.25], [-20, 9, 7, 8, 8, 6, 0.1]])
    rocks(g, TX.grey, [[-6, 4.5, 5, 7, 7, 5, 0.15], [7, 5, 5, 6, 8, 5, -0.15]])
    moon(g, -22, 24, 26, 7, null, 'lookMoon')
    const glow = new THREE.PointLight(0x9fd8b0, 14, 70); glow.position.set(0, 12, 4); g.add(glow)
    // #9361 — the terrace leaves the flat green sheet the way #9016 left the
    // summit ledge: the bed wears the Selenitic ground (selenG — #7885's law,
    // the ground leaves its sky's hue family) tiled at gravel scale, a
    // dressed-stone curb at the lip, flagstones and grit set into it — the
    // plateau views' treatment. The bed top holds at 4.44 so the tufts and
    // boulders keep their seats.
    const gateGravel = TX.selenG.clone(); gateGravel.repeat.set(4, 3.4); gateGravel.needsUpdate = true
    const bed = mesh(new THREE.BoxGeometry(23.4, 0.16, 19.4), mat(gateGravel), 0, 4.36, -5, g); bed.userData.noPick = true
    const curb = mesh(new THREE.BoxGeometry(23.4, 0.16, 0.5), mat(TX.stoneD), 0, 4.46, 4.6, g); curb.userData.noPick = true
    for (const [sx, sz, sw, sd, sy] of [[-4, -2, 2.2, 1.6, 0.12], [1, -3, 2.6, 1.8, -0.08], [4.5, -1, 2, 1.5, 0.2], [-2, -6, 2.4, 1.7, 0.05], [3, -7, 2, 1.6, -0.15], [-5.5, -5, 1.8, 2, 0.18], [6, -4, 1.9, 1.4, 0.1], [-1, 0.5, 2.1, 1.5, -0.12]]) {
      const slab = mesh(new THREE.BoxGeometry(sw, 0.06, sd), mat(TX.grey), sx, 4.44, sz, g)
      slab.rotation.y = sy; slab.userData.noPick = true
    }
    for (const [gx, gz, gs] of [[-3, -1, 0.2], [2, -2, 0.16], [5.5, -3, 0.22], [-6, -6, 0.18], [1, -8, 0.15], [-4, -9, 0.2], [6, -9, 0.16], [0, -11, 0.18], [3.5, -5, 0.14], [-7, -2, 0.2], [2.5, 1.5, 0.17], [-2.5, 2.5, 0.19]]) boulder(g, gs > 0.19 ? TX.grey : TX.selenG, gx, 4.41, gz, gs, gx * 1.7)
    // #10628 — the terrace reads from your feet: the gravel bed's 0.2-scale
    // grit is sub-pixel at a standing eye, so the mid-terrace wears boulders
    // and dressed-stone slabs tall enough to silhouette against the wall —
    // the ground band gains edges instead of one flat sheet. Seats kept off
    // the steps' pick ray (x <= 4.2) and off the moon's sightline (low).
    for (const [gx, gz, gs] of [[-3.4, -3.2, 0.55], [2.6, -4.6, 0.65], [-1.2, -6.8, 0.5], [4.2, -7.6, 0.6], [-5.6, -8.4, 0.7], [0.6, -2.4, 0.42]]) boulder(g, gs > 0.5 ? TX.selen : TX.grey, gx, 4.41, gz, gs, gx * 1.3)
    for (const [sx, sz, sw, sd, sy] of [[-2.6, -4.4, 2.6, 1.8, 0.1], [2.2, -6.2, 2.2, 1.6, -0.14], [-4.8, -1.8, 2.0, 1.5, 0.22]]) {
      const slab = mesh(new THREE.BoxGeometry(sw, 0.14, sd), mat(TX.stoneD), sx, 4.45, sz, g)
      slab.rotation.y = sy; slab.userData.noPick = true
    }
    // the switchback steps, cut against the grey rock at the right of the terrace
    const steps = new THREE.Group()
    for (let i = 0; i < 7; i++) mesh(new THREE.BoxGeometry(2.4, 0.55 + i * 0.3, 1.5), mat(TX.stoneD), 5.6 + (i % 2) * 1.5, 4.6 + i * 0.55, -3 + Math.floor(i / 2) * 2.1, steps)
    steps.children[steps.children.length - 1].userData.spot = 'upTop'
    g.add(steps)
    // the doorway you came through, back in the rock behind you
    mesh(new THREE.BoxGeometry(3.4, 4.6, 0.8), mat(TX.grey), 0, 6.6, -14.6, g).userData.noPick = true
    const door = mesh(new THREE.BoxGeometry(2.2, 3.4, 0.5), mat(TX.stoneD), 0, 6.2, -14.2, g)
    door.userData.spot = 'backThrone'
    mesh(new THREE.CylinderGeometry(0.3, 0.34, 3, 7), mat(TX.wood), -8, 4.65, 0, g).rotation.z = 1.5
    boulder(g, TX.selen, -9.5, 4.9, 3, 1.4, 0.4); boulder(g, TX.grey, 9.8, 5.1, -8, 1.2, 1)
    // #10243 — the terrace wears the wind: the tufts lean on the #8681 law
    // (each seat its own hashed beat), the breath between the storm's strikes.
    tuft(g, -7.5, 4.44, -4, 1.3, 0x2f6a44, 0.09); tuft(g, -6.5, 4.44, -8, 1, 0x2f6a44, 0.085); tuft(g, 8.8, 4.44, 1, 1.2, 0x2f6a44, 0.1)
  },
  selTop(g) {
    // camera at [0,9.5,-6] on the summit ledge facing +z: the rock wall with
    // the gear dead ahead, the moon huge in the upper-left sky (world +x reads
    // screen-left under the +z-facing lens), drop behind
    const floor = mesh(new THREE.BoxGeometry(14, 0.6, 12), mat(TX.grey), 0, 9, -6, g); floor.userData.noPick = true
    const wall = mesh(new THREE.BoxGeometry(12, 8, 2), mat(TX.selen), 0, 13, 2.5, g); wall.userData.noPick = true
    rocks(g, TX.selen, [[-7.5, 9, 2, 4, 7, 5, 0.2], [7.6, 8.5, 2.5, 4, 7, 5, -0.2]])
    for (let k = 0; k < 7; k++) mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1), mat(TX.brass, { metalness: 0.7 }), -6 + k * 2, 9.85, -11.4, g).userData.noPick = true
    mesh(new THREE.TorusGeometry(6.4, 0.07, 6, 20, Math.PI), mat(TX.brass, { metalness: 0.7 }), 0, 10.4, -11.4, g).userData.noPick = true
    // #9016 — the caption's moon, seated where the arrival frame can see it.
    // #9734 re-seated it: the old seat (29.6, 24.1, 24.6 — bearing 44, elev
    // 19) put the disk OFF-frame at the #9028/#9314 camera commits; a pick
    // sweep proved lookMoon clickable only at the canvas corner, the disk
    // body hiding behind the screen-left rock shoulder (its center ray
    // cleared the rock top by ~0.36 units). New seat: bearing 36 deg left,
    // elevation 23 deg, distance 50 — the sightline passes around the wall
    // (crosses its plane at x≈6.9; wall spans x∈[−6,6]) and over the rock
    // (above y=12 across its z-range). Huge on purpose: the top limb clips
    // the frame edge, craters read.
    moon(g, 27.0, 29.1, 31.2, 8, null, 'lookMoon')
    const glow2 = new THREE.PointLight(0xbfe8cc, 12, 60); glow2.position.set(4, 12, -2); g.add(glow2)
    // #9016 — the ledge leaves the flat green sheet: the bed wears the
    // Selenitic ground (selenG — #7885's law: ground leaves its sky's hue
    // family) tiled at gravel scale, with a dressed-stone curb at the lip and
    // flagstones + grit set into it, the plateau views' treatment. The bed top
    // stays at 9.38 so the tufts and boulders keep their seats.
    const selenGravel = TX.selenG.clone(); selenGravel.repeat.set(4, 3.4); selenGravel.needsUpdate = true
    const bed = mesh(new THREE.BoxGeometry(13.6, 0.16, 11.6), mat(selenGravel), 0, 9.3, -6, g); bed.userData.noPick = true
    const curb = mesh(new THREE.BoxGeometry(13.6, 0.16, 0.5), mat(TX.stoneD), 0, 9.41, -0.25, g); curb.userData.noPick = true
    for (const [sx, sz, sw, sd, sy] of [[-3.2, -1.6, 1.9, 1.3, 0.12], [0.4, -2.6, 2.4, 1.6, -0.08], [3.4, -1.2, 1.7, 1.2, 0.2], [-1.4, -4.2, 2.2, 1.5, 0.05], [2.2, -4.8, 1.8, 1.4, -0.15], [-4.4, -3.4, 1.5, 1.8, 0.18]]) {
      const slab = mesh(new THREE.BoxGeometry(sw, 0.06, sd), mat(TX.grey), sx, 9.38, sz, g)
      slab.rotation.y = sy; slab.userData.noPick = true
    }
    for (const [gx, gz, gs] of [[-2.1, -0.7, 0.2], [1.2, -0.55, 0.16], [4.9, -2.2, 0.22], [-5.1, -5.6, 0.18], [0.8, -6.4, 0.15], [-3.6, -7.8, 0.2], [5.4, -8.6, 0.16], [-0.6, -9.8, 0.18], [2.8, -3.2, 0.14], [-6.2, -1.1, 0.2]]) boulder(g, gs > 0.19 ? TX.grey : TX.selenG, gx, 9.33, gz, gs, gx * 1.7)
    // #10628 — the ledge's mid-ground silhouette haul (selGate's law): grit at
    // 0.2 scale cannot break a grazing ground band, so mid-ledge boulders
    // stand between the eye and the gear slot. Tops stay under the eye line
    // (9.33 + ~0.6 < 10.2) so the takeGear ray passes over them.
    for (const [gx, gz, gs] of [[-3.2, -2.6, 0.5], [2.8, -3.4, 0.6], [-1.6, -5.4, 0.45], [4.4, -6.6, 0.55], [-4.6, -7.8, 0.62]]) boulder(g, gs > 0.5 ? TX.selen : TX.grey, gx, 9.33, gz, gs, gx * 1.3)
    tuft(g, -2.6, 9.38, -2.9, 0.9, 0x2f6a44); tuft(g, 4.2, 9.38, -6.8, 1, 0x2f6a44)
    // the gear, brass against green-black rock, riding its sun-and-moon slot —
    // everything mounted at z descending toward the camera so nothing buries
    // the pickable torus behind its own backing slab
    const slot = mesh(new THREE.BoxGeometry(2.6, 2.6, 0.4), mat(TX.stoneD), 0, 10.6, 1.4, g); slot.userData.noPick = true
    // #10243 — the slot's gear turns: the summit's living mechanism, slow as
    // the tower's brass. Take it (takeGear) and the mech scales it out — the
    // slot stands still once the mountain gives up its part.
    const gearW = gear(g, TX.brass, 0.95, 0, 10.6, 1.05, 0.25, null, { z: 1.25 })
    gearW.userData.spot = 'takeGear'; gearW.userData.landmark = 'selGear'; gearW.userData.mech = 'selGear'; gearW.userData.noPick = false
    gearW.userData.hub.userData.mech = 'selGear'
    gearW.userData.hub.userData.landmark = 'selGear'
    for (const p of [[-0.9, 10.2], [0.9, 10.2], [-0.9, 11], [0.9, 11]]) mesh(new THREE.BoxGeometry(0.14, 0.14, 0.5), mat(TX.brass, { metalness: 0.6 }), p[0], p[1], 1.3, g).userData.noPick = true
    // the worn steps back down, over the lip behind the camera
    const steps = new THREE.Group()
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(2.4, 0.5, 1.3), mat(TX.stoneD), (i % 2) * 1.4, 9 - i * 0.55, -12.5 - i * 1.0, steps)
    steps.children[0].userData.spot = 'downGate'
    g.add(steps)
    boulder(g, TX.selen, -5.6, 9.7, -2, 1.1, 0.5); boulder(g, TX.grey, 5.8, 9.5, -4, 0.8, 1.2); boulder(g, TX.selen, 4.6, 9.6, 0.5, 0.9, 0.3)
    tuft(g, -4.6, 9.38, -8, 1.2, 0x2f6a44); tuft(g, 3.6, 9.38, -9.5, 1, 0x2f6a44)
  },
  stoneship(g) {
    // #9835 — the arrival ground wears its own slate: the wet tint multiplies
    // the whole flat carve (bed 0 against water -0.3, inside the 2.4 band) by
    // ~0.45x the sea's teal, so stoneG's low albedo read as a featureless
    // near-black mass across the bottom 45% of the frame. slateG keeps the
    // wet-slate hue family with 2-3x the linear headroom, so the tint lands as
    // readable wet dark slate. The deck and observatory beds stay on stoneG
    // (dry above the band), and nothing east of x +2 moves (#7963 sightline).
    terrainField(g, TX.slateG, 'stoneship')
    seaPlane(g, -0.3, SEA_EXTENT, 0.9)
    // the ridge as rock the observatory stands on (#8215): a chain of crags —
    // a long west ridge, a summit crag carrying the tower, a west shoulder and
    // a low east crag — with talus at the waterline, instead of the one flat
    // dark box that filled half the pier frame. Both east masses stay out of
    // the pier-to-hull corridor (#7963 law untouched): nothing stands east of
    // x +2 and the east crag tops out low, so the sightline to the moored hull
    // (bearing 40 deg, d 50) clears every mass; the hull owns the right half.
    crag(g, TX.rockS, -4.5, 3, -13.5, 10, 7, 3) // the long ridge, banded strata
    crag(g, TX.rockS, -3, 4.35, -14, 4.6, 4.4, 17) // the summit the tower seats in
    crag(g, TX.rock, -10, 2.4, -9.5, 4.6, 4, 7) // west shoulder
    crag(g, TX.rock, 0.6, 1.8, -11.5, 3.2, 3, 11) // east crag, low, ends at x +2
    for (const [bx, bz, bs, br] of [[-6.5, -10.2, 1.1, 0.6], [-0.5, -9.6, 0.9, 1.4], [-9.5, -12.5, 1.3, 0.2], [1.5, -10.5, 0.8, 0.9], [-12, -7.5, 1.0, 2.1]]) boulder(g, TX.grey, bx, bs * 0.32, bz, bs, br)
    const tower = mesh(new THREE.CylinderGeometry(1.8, 2.2, 3.8, 12), mat(TX.grey), -3, 5.9, -14, g)
    tower.userData.landmark = 'observatory'
    const dome = mesh(new THREE.SphereGeometry(2.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(TX.grey), -3, 7.8, -14, g)
    dome.userData.landmark = 'observatory'
    for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.6, 0.3, 1.6), mat(TX.plank), -2 + i * 1.2, 0.2, -4 + i * 0.9, g)
    crate(g, -3.4, 0.3, -1.4, 1, 0.4); barrel(g, 3.2, 0.4, -2, 0.8); crate(g, 4.4, 0.28, 0.4, 0.8, 1.1)
    lantern(g, -4.6, 0, -2.8)
    // shore rocks where the coast meets the sea, flanking the sightline
    boulder(g, TX.grey, -18, 0.9, 4, 1.3, 0.7); boulder(g, TX.grey, 14, 1.1, 5, 1.5, 0.2)
    tuft(g, -8, 0.04, -2, 1.2); tuft(g, 8, 0.04, -1, 1)
    // the moored hull in the +x roadstead (#7963): the caption promises a
    // ship and the toShipDeck spot promises a crossing — now both are drawn.
    // Seated BEYOND the coast bar (the field drops under the waterline past
    // d 36 from the pier), on the same 40 deg bearing at d 50, broadside
    // (rotation.y 2.269) — at the old seat (23, 3.5) the coast silhouette
    // rose through the hull's waist and the shore boulder hid the stern.
    // Untagged — no userData.ship — so dressSea's float pass leaves it dead
    // still: the glass sea stays glass and the hull reads moored.
    const moored = mooredHull()
    moored.position.set(32, 0.75, 14.5)
    moored.rotation.y = 2.269
    g.add(moored)
    gullBirds(g, 'stoneship') // #838 item 15 — the pier sits under the ring
  },
  stoneDeck(g) {
    // the moored ship on its swell, seen from the quarterdeck: the mast is the landmark
    terrainField(g, TX.stoneG, 'stoneDeck')
    seaPlane(g, -0.3, SEA_EXTENT, 0.9)
    rocks(g, TX.grey, [[0, 1.4, -16, 18, 3, 5, 0], [-11, 1.2, -4, 6, 3, 4, 0.3], [12, 1.5, -5, 5, 3.5, 4, -0.4]])
    const ship = mooredHull()
    ship.position.set(0, 2.0, 2)
    // #838 item 12 — the hull floats (see sea.js shipFloat): dressSea rides
    // this group on the water under its footprint. Cargo lives WITH the hull —
    // a deck that heels and leaves its barrels standing is a prop, not a ship.
    ship.userData.ship = true
    ship.userData.baseY = 2.0
    g.add(ship)
    for (const [px, pz] of [[-1.3, 4.4], [1.3, 4.4]]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4), mat(TX.wood), px, 3.6, pz, g).userData.noPick = true
    boulder(g, TX.grey, -6.5, 1.4, -8, 1.4, 0.5); boulder(g, TX.grey, 7, 1.6, -7, 1.5, 1.2)
    gullBirds(g, 'stoneDeck') // #838 item 15 — same ring, same harbour, two seats
    foamWash(g, 'stoneDeck') // and the Atlantic lapping along the floating hull
  },
  stoneObservatory(g) {
    // the dome on the ridge, reached by the rock stair off the ship's stern
    terrainField(g, TX.stoneG, 'stoneObservatory')
    seaPlane(g, -1.5, SEA_EXTENT, 0.9)
    rocks(g, TX.grey, [[0, 3, -16, 20, 5, 6, 0], [-12, 4, -6, 7, 4, 5, 0.4], [12, 3.4, -7, 6, 5, 5, -0.5]])
    const drum = mesh(new THREE.CylinderGeometry(2.2, 2.6, 3.8, 14), mat(TX.grey), 0, 7.2, 3, g)
    drum.userData.landmark = 'observatory'
    const cupola = mesh(new THREE.SphereGeometry(2.0, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(TX.grey), 0, 9.2, 3, g)
    cupola.userData.spot = 'observatory'; cupola.userData.landmark = 'observatory'
    const slit = mesh(new THREE.BoxGeometry(0.7, 1.6, 0.4), mat(TX.grey, { color: 0x3a4048 }), 0, 9.7, 1.6, g); slit.userData.noPick = true
    // the balustrade follows the ridge: each post seats on the sculpt where it stands
    for (let k = 0; k < 9; k++) {
      const a = k * (Math.PI / 8) - Math.PI / 2
      const px = Math.sin(a) * 9.5, pz = -4 + Math.cos(a) * 9.5
      mesh(new THREE.BoxGeometry(0.5, 1, 0.5), mat(TX.grey), px, groundHeight(px, pz, 'stoneObservatory') + 0.5, pz, g).userData.noPick = true
    }
    boulder(g, TX.grey, -9, 5.6, -2, 1.4, 0.6); boulder(g, TX.grey, 9.4, 5.6, -3, 1.5, 1.1)
    // #10243 — the ridge wears the island's lantern: the watch-lamp beside the
    // dome gutters on the flicker law (#8687 item 1's wash rides the glass),
    // the frame's one warm source — the dome's keeper left it lit. The gull
    // rings stay home (mystcheck's bird law: the ridge keeps its own sky).
    lantern(g, 2.4, groundHeight(2.4, 0.6, 'stoneObservatory'), 0.6)
  },
  rocketSilo(g) {
    // #1010 — the rocket, standing in its shaft under the cliff. The floor is
    // a ring, not a disc: the exhaust has to have somewhere to go. The shaft
    // is a tall open-backed drum of dusk rock, roofless, so the ride climbs
    // from stone into sky.
    const fl = mesh(new THREE.RingGeometry(2.3, 12, 22), mat(TX.rock), 0, 0.02, 2, g); fl.rotation.x = -Math.PI / 2; fl.userData.noPick = true
    // #9823 — the exhaust has somewhere to go, and it reads as depth: the ring's
    // hole used to look straight past the void at the sky dome's plum
    // under-horizon band, so the arrival frame wore a flat purple pool across
    // its floor — off every palette the look page declares. The hole now drops
    // into an open dark shaft (#9745's idiom): a BackSide wall, a black foot and
    // one dim deep light, so the depth reads as depth and never as a clipped void.
    const sink = mesh(new THREE.CylinderGeometry(2.28, 2.7, 16, 18, 1, true), mat(TX.strata, { side: THREE.BackSide, roughness: 0.95 }), 0, -8, 2, g)
    sink.userData.noPick = true
    sink.userData.shaftSink = true
    const foot = mesh(new THREE.CircleGeometry(2.7, 18), new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 1 }), 0, -16.05, 2, g)
    foot.rotation.x = -Math.PI / 2; foot.userData.noPick = true; foot.userData.shaftSink = true
    const deep = new THREE.PointLight(0x4a6a8a, 1.6, 20, 2); deep.position.set(0, -7, 2); g.add(deep)
    const shell = mesh(new THREE.CylinderGeometry(12, 13, 46, 16, 1, true), mat(TX.strata, { side: THREE.BackSide }), 0, 23, 2, g); shell.userData.noPick = true
    rocks(g, TX.rock, [[-9.5, 1.6, 6, 5, 3.2, 5, 0.3], [10, 1.9, 5, 5, 3.8, 5, -0.2], [-8, 1.2, -3, 4, 2.4, 4, 0.6], [9, 1.4, -4, 4, 2.8, 4, -0.5]])
    for (const ry of [-4, 1.2, 6.4]) mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), mat(TX.stoneD), -10.6, 0.6 + ry * 0.2, 2 + ry, g).userData.noPick = true
    // the pad ring
    const pad = mesh(new THREE.TorusGeometry(2.2, 0.14, 8, 22), mat(TX.iron, { metalness: 0.6 }), 0, 0.14, 8, g); pad.rotation.x = Math.PI / 2; pad.userData.noPick = true
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.1), mat(TX.iron, { metalness: 0.6 }), Math.sin(a) * 2, 0.55, 8 + Math.cos(a) * 2, g).userData.noPick = true }
    // the rocket: riveted silver, grey fins, brass bands, one wide porthole
    const rocket = new THREE.Group()
    // riveted silver must READ against dusk rock — a dark iron map under dusk
    // light came out black-on-black, so the hull is a lighter alloy: color
    // without the dark map, plus a soft self-glow and an ACES-friendly finish
    const silver = new THREE.MeshStandardMaterial({ color: 0xcfd6df, metalness: 0.15, roughness: 0.5, emissive: 0x4a5262, emissiveIntensity: 0.6 })
    const body = mesh(new THREE.CylinderGeometry(0.95, 1.1, 5.2, 14), silver, 0, 3.6, 0, rocket)
    body.userData.landmark = 'rocket'; body.userData.noPick = true
    const nose = mesh(new THREE.ConeGeometry(0.95, 2.1, 14), silver, 0, 7.25, 0, rocket)
    nose.userData.landmark = 'rocket'; nose.userData.noPick = true
    for (const by of [2.1, 4.6]) mesh(new THREE.TorusGeometry(1.02 - (by - 2.1) * 0.02, 0.06, 6, 16), mat(TX.brass, { metalness: 0.7 }), 0, by, 0, rocket).rotation.x = Math.PI / 2
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094
      const fin = mesh(new THREE.BoxGeometry(0.14, 1.6, 1.15), mat(TX.grey), Math.sin(a) * 1.15, 1.0, Math.cos(a) * 1.15, rocket)
      fin.rotation.y = a; fin.rotation.x = 0.28; fin.userData.noPick = true
    }
    const port = mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshStandardMaterial({ color: 0x9fd0e8, emissive: 0x3a7a9a, emissiveIntensity: 0.7, metalness: 0.2, roughness: 0.1 }), 0, 4.4, -1.02, rocket)
    port.rotation.y = Math.PI
    port.userData.noPick = true; port.userData.porthole = true
    mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 14), mat(TX.brass, { metalness: 0.7 }), 0, 4.4, -1.05, rocket).userData.noPick = true
    const saddle = mesh(new THREE.BoxGeometry(0.7, 0.24, 0.9), mat(TX.wood, { color: 0x6a4a30 }), 0, 1.55, -1.15, rocket)
    saddle.userData.spot = 'boardRocket'; saddle.userData.landmark = 'rocket'
    const flame = mesh(new THREE.ConeGeometry(0.8, 3.4, 10), new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xff8a30, emissiveIntensity: 1.8, transparent: true, opacity: 0.9, fog: false }), 0, -1.5, 0, rocket)
    flame.userData.noPick = true; flame.userData.mech = 'rocketFlame'; flame.scale.setScalar(0.001)
    rocket.position.set(0, 0.55, 8)
    rocket.userData.mech = 'rocketBody'
    g.add(rocket)
    // the silver carries its own glow; a big warm work-light painted a blazing
    // pool on the shaft floor, which read as lava, not industry
    // the ignition console on the pad edge
    mesh(new THREE.BoxGeometry(0.5, 1.2, 0.4), mat(TX.iron, { metalness: 0.6 }), -2.4, 0.6, 5.6, g)
    const ign = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 10), new THREE.MeshStandardMaterial({ color: 0xc43a2a, emissive: 0x7a160c, roughness: 0.4 }), -2.4, 1.28, 5.45, g)
    ign.rotation.x = Math.PI / 2.4; ign.userData.spot = 'igniteSwitch'
    mesh(new THREE.BoxGeometry(0.34, 0.06, 0.26), mat(TX.brass, { metalness: 0.7 }), -2.4, 1.42, 5.5, g).rotation.x = -0.7
    // the stars you meet on the way up — invisible in the silo, thickening as
    // the sky runs out of dusk. Round-17 scout: not a column along the shaft —
    // from coast height a column puts six dots in the view cone while the
    // caption promises stars crowding the black. A shell around the flight
    // path, plus one tilted river-band of denser stars across it.
    const pts = []
    for (let i = 0; i < 420; i++) {
      const y = 1 - 2 * ((i + 0.5) / 420)
      const ring = Math.sqrt(Math.max(0, 1 - y * y))
      const a = i * 2.39992
      const R = 260 + 440 * ((i * 0.37) % 1)
      pts.push(Math.cos(a) * ring * R, 180 + y * R * 0.9, Math.sin(a) * ring * R)
    }
    for (let i = 0; i < 360; i++) {
      const a = (i / 360) * Math.PI * 2
      const R = 300 + 260 * ((i * 0.73) % 1)
      const x = Math.cos(a) * R
      pts.push(x, 180 + x * 0.35 + (((i * 0.31) % 1) - 0.5) * 70, Math.sin(a) * R)
    }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.6, transparent: true, opacity: 0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }))
    stars.userData.mech = 'rideStars'; stars.userData.noPick = true
    g.add(stars)
    crate(g, 3.6, 0.3, 3.4, 1, 0.4); barrel(g, -3.8, 0.4, 2.2, 0.8); crate(g, 4.4, 0.28, 0.8, 0.8, 1.2)
    lantern(g, 4.8, 0, -1.6)
  },
  // The walkable D'ni — where the good flight lands. The 1993 original's true
  // ending is a place: black water, a ring of carved stone, a city burning low
  // and gold-green in the living rock, and Atrus waiting on the dock of the
  // deep. The cavern is the rocketSilo idiom scaled to a city: a BackSide drum
  // of strata rock under the green-black haze dome, no sky, no sea swell — the
  // water of the deep is utterly still. Nothing here burns fuel; the light is
  // the city's, banked in the fog. The camera faces -Z (node yaw 180): the
  // figure ahead, the ring left, the city right across the water.
  dniDocks(g) {
    // the cavern drum: strata rock all round, roofless into the haze dome —
    // the #11573 tiling law: 364 m of circumference wears forty repeats of the
    // grain, never one stretched UV
    const drumStone = TX.strata.clone()
    drumStone.repeat.set(40, 6)
    drumStone.needsUpdate = true
    const shell = mesh(new THREE.CylinderGeometry(58, 64, 54, 20, 1, true), mat(drumStone, { side: THREE.BackSide, roughness: 0.96 }), 0, 24, -6, g)
    shell.userData.noPick = true
    shell.userData.stoneTile = true
    // the black water — still, dark, faintly green; the deep's own mirror
    const water = mesh(new THREE.PlaneGeometry(360, 360), new THREE.MeshStandardMaterial({ color: 0x04120a, metalness: 0.85, roughness: 0.28, emissive: 0x062012, emissiveIntensity: 0.22 }), 0, -0.35, -40, g)
    water.rotation.x = -Math.PI / 2; water.userData.noPick = true
    // the shore the dock grows from: dressed stone behind the camera, tiled
    const shoreStone = TX.stoneG.clone()
    shoreStone.repeat.set(10, 4)
    shoreStone.needsUpdate = true
    const shore = mesh(new THREE.BoxGeometry(90, 1.4, 34), mat(shoreStone), 0, -0.72, 26, g)
    shore.userData.noPick = true
    shore.userData.stoneTile = true
    rocks(g, TX.rock, [[-12, 0.9, 12, 5, 2.6, 4, 0.4], [11, 1.1, 14, 6, 3.2, 5, -0.3], [-20, 1.4, 24, 7, 4, 6, 0.2], [19, 1.2, 27, 6, 3.4, 5, -0.5], [0, 1.6, 36, 9, 4.6, 6, 0.1]])
    // the dock of the deep: black wood from the shore into the still water
    for (let z = 10; z >= -3.5; z -= 1.5) mesh(new THREE.BoxGeometry(2.6, 0.16, 1.3), mat(TX.plank, { color: 0x3a3226 }), 0, 0.42, z, g).userData.noPick = true
    for (const z of [8, 4, 0, -3.2]) for (const sx of [-1.2, 1.2]) {
      const post = mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.4, 8), mat(TX.wood, { color: 0x2e2820 }), sx, -0.4, z, g)
      post.userData.noPick = true
    }
    // Atrus at the dock of the deep — robed, hooded, a lamp in the green dark.
    // The figure is stylized the way the whole game is stylized; the lamp is
    // the warm point the cavern's green has been waiting for. The spot and the
    // landmark ride the ROBE MESH, never the group — a Group tag is ray-
    // invisible (#round-24's boardRaft law).
    const atr = new THREE.Group()
    const robe = new THREE.MeshStandardMaterial({ color: 0x1a3a28, roughness: 0.8, emissive: 0x0a1c10, emissiveIntensity: 0.5 })
    const body = mesh(new THREE.ConeGeometry(0.56, 1.9, 12), robe, 0, 0.95, 0, atr)
    body.userData.spot = 'atruss'; body.userData.landmark = 'atruss'
    mesh(new THREE.SphereGeometry(0.21, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc8a882, roughness: 0.7 }), 0, 2.06, 0, atr).userData.noPick = true
    mesh(new THREE.ConeGeometry(0.3, 0.62, 10), robe, 0, 2.22, -0.04, atr).userData.noPick = true // the hood
    const lampGlow = mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xffb060, emissiveIntensity: 2.2 }), 0.42, 1.28, 0.18, atr)
    lampGlow.userData.noPick = true
    // the lamp breathes on the flicker law (#10243's base-relative beat): the
    // view's one warm light, steady enough to read, alive enough to prove the
    // cavern is not a photograph
    const lamp = new THREE.PointLight(0xffc890, 2.2, 14, 2)
    lamp.position.set(0.42, 1.3, 0.2)
    lamp.userData.flicker = true; lamp.userData.flickerBase = 2.2; lamp.userData.flickerAmp = 0.3
    atr.add(lamp)
    atr.position.set(0, 0.5, -2.6)
    g.add(atr)
    // the ring of carved stone on the black shore — ten warm words of the Art,
    // each rune pulsing on its own phase of the star law
    const ringC = new THREE.Vector3(-17, 0, 19)
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2
      const st = mesh(new THREE.BoxGeometry(0.9, 2.7, 0.7), mat(TX.stoneD), ringC.x + Math.sin(a) * 5.2, 1.3, ringC.z + Math.cos(a) * 5.2, g)
      st.rotation.y = a; st.userData.noPick = true
      const rune = mesh(new THREE.PlaneGeometry(0.4, 0.9), new THREE.MeshStandardMaterial({ color: 0x0a2a16, emissive: 0x2a8a4a, emissiveIntensity: 0.9, side: THREE.DoubleSide }), ringC.x + Math.sin(a) * 4.8, 1.5, ringC.z + Math.cos(a) * 4.8, g)
      rune.rotation.y = a + Math.PI; rune.userData.noPick = true; rune.userData.twinkleStar = k
    }
    const ringLight = new THREE.PointLight(0x3aa868, 1.4, 22, 2); ringLight.position.set(ringC.x, 2.4, ringC.z); g.add(ringLight)
    // the city burning low and gold-green in the living rock, across the water
    const city = new THREE.Group()
    const rock = new THREE.MeshStandardMaterial({ color: 0x16241a, roughness: 0.9 })
    const lit = new THREE.MeshStandardMaterial({ color: 0x1a2a1e, roughness: 0.7, emissive: 0x8a6a20, emissiveIntensity: 0.4 })
    for (let k = 0; k < 14; k++) {
      const h = 3 + ((k * 37) % 11), w = 1.4 + ((k * 13) % 5) * 0.5
      mesh(new THREE.BoxGeometry(w, h, w), k % 3 === 0 ? lit : rock, (k % 5) * 4.4 - 9 + ((k * 7) % 3), h / 2 - 0.5, Math.floor(k / 5) * 5 - 4, city).userData.noPick = true
    }
    const cityGlow = new THREE.PointLight(0xd8b060, 2.6, 90, 1.6); cityGlow.position.set(2, 12, -2); city.add(cityGlow)
    city.position.set(30, 0.5, -44)
    g.add(city)
  },
  mechanical(g) {
    terrainField(g, TX.mechG, 'mechanical', { metalness: 0.3, roughness: 0.6 })
    for (const [r, x, z, sp] of [[3, -9, -9, 0.5], [2, 11, -12, -0.8], [1.4, 14, -4, 1.2], [2.2, -12, 2, -0.4]]) gear(g, TX.mech, r, x, 1.5, z, sp, null, { ground: groundHeight(x, z, 'mechanical') })
    // the tower itself: a bronze drum with a waterfall running its west face
    const tower = mesh(new THREE.CylinderGeometry(7.5, 9, 34, 18), mat(TX.mech, { metalness: 0.45, roughness: 0.5, color: 0x7a4526 }), 2, 17, 34, g)
    tower.userData.noPick = true
    forgeBounce(tower) // the drum under the forge-breath (item 13) — at a
    // #10326 drum-tone ablation (PR #10522's ray instrument, two runs): at
    // gain 0.35 the breath write (em 593f21 at peak, linear ~0.13 R) drove the
    // face into ACES's desaturating shoulder and the rust albedo rendered
    // CREAM — emissive-to-black ablated the wash away, metalness-to-0 did not
    // change a pixel. 0.15 keeps the smolder under the shoulder (peak em
    // ≈ #422e17): the drum stays rust and the breath still reads.
    tower.userData.bounceGain = 0.15 // smolder, not a wash: the drum stays rust
    forgeLamp(g, 'mechanical')
    const sparkPool = forgeSparksPool(g, 'mechanical', 16)
    sparkPool.position.set(0, 4.6, -5.1) // the law's sparks ride out of the furnace mouth, not the walled seat
    // #10326 item 3 — the landing reads as rusted iron, not clay: riveted plate
    // courses break the drum (radius follows the taper so they hug), flush iron
    // plates seam the ground, and the furnace mouth on the south face opens the
    // forge-breath onto the frame — the seat lamp sits inside the drum, so the
    // mouth is what the landing actually sees.
    for (const by of [4, 12, 20, 28]) {
      const rr = (yy) => 9 - 0.0441 * yy + 0.15 // follows the taper, hugs the shell
      const band = mesh(new THREE.CylinderGeometry(rr(by + 0.55), rr(by - 0.55), 1.1, 18, 1, true), mat(TX.iron, { color: 0x241a12, metalness: 0.35, roughness: 0.6, side: THREE.DoubleSide }), 2, by, 34, g)
      band.userData.noPick = true
    }
    for (const [px, pz, pr] of [[-4.5, -5.5, 0.3], [3.5, -1.5, -0.2], [-1, 4, 0.5], [1, 22.5, 0.1], [4, 21, -0.25]]) {
      const pl = mesh(new THREE.BoxGeometry(4.6, 0.05, 3.4), mat(TX.iron, { color: 0xffd9a0, metalness: 0.15, roughness: 0.9 }), px, groundHeight(px, pz, 'mechanical') + 0.02, pz, g)
      pl.rotation.y = pr; pl.userData.noPick = true
      if (pz > 20) forgeBounce(pl) // plates before the mouth take the breath
    }
    // furnace mouth: iron jambs and lintel, a grate, and the breath itself —
    // the glow plane breathes on the pure law via forgeBounce, the mouth lamp
    // via the forge tag with a gain (the seat lamp is walled inside the drum).
    // Seated above the pad's sight-line crest (ground 3.5 at the face) so the
    // landing actually sees the forge; sparks ride the pool out of the mouth.
    for (const jx of [0.6, 3.4]) mesh(new THREE.BoxGeometry(0.5, 3.6, 0.6), mat(TX.iron, { metalness: 0.55 }), jx, 5.2, 24.9, g).userData.noPick = true
    mesh(new THREE.BoxGeometry(3.3, 0.5, 0.6), mat(TX.iron, { metalness: 0.55 }), 2, 7.15, 24.9, g).userData.noPick = true
    const glow = mesh(new THREE.PlaneGeometry(2.3, 3.1), new THREE.MeshStandardMaterial({ color: 0x1a0c04, emissiveIntensity: 3 }), 2, 5.2, 24.95, g)
    glow.rotation.y = Math.PI; glow.userData.noPick = true; forgeBounce(glow)
    for (const gx of [1.3, 2, 2.7]) mesh(new THREE.BoxGeometry(0.12, 3.1, 0.12), mat(TX.iron, { metalness: 0.6 }), gx, 5.2, 24.8, g).userData.noPick = true
    const mouth = new THREE.PointLight(0xff7a30, FORGE.lamp * 2, 14)
    mouth.position.set(2, 5.0, 22.6); mouth.userData.forge = 'mechanical'; mouth.userData.forgeGain = 2; g.add(mouth)
    gear(g, TX.mech, 3.4, 2, 9, 24.6, 0.22, null, { z: 25.3 })
    gear(g, TX.mech, 2.2, 6.6, 12.5, 25.4, -0.34, null, { z: 25.5 })
    const fall = mesh(new THREE.PlaneGeometry(4, 16), new THREE.MeshStandardMaterial({ map: TX.sea, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), -5.4, 12, 27.5, g)
    fall.rotation.y = -0.5; fall.userData.fall = true
    // the linking book on its bronze pedestal — the way home
    const ped = mesh(new THREE.CylinderGeometry(0.55, 0.8, 1.15, 10), mat(TX.brass, { metalness: 0.6 }), 0, 0.57, -6.2, g)
    ped.userData.landmark = 'mechBookStand'
    const bk = mesh(new THREE.BoxGeometry(0.95, 0.14, 0.66), mat(TX.pageB), 0, 1.25, -6.2, g)
    bk.rotation.set(-0.45, 0.4, 0); bk.userData.spot = 'retMechanical'; bk.userData.landmark = 'mechBookStand'
    for (const [px, pz] of [[-1.1, -5.2], [1.1, -5.2]]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.9), mat(TX.brass, { metalness: 0.6 }), px, 0.9, pz, g).userData.spot = 'matchbook'
    const vent = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), mat(TX.iron), -4.4, 0.2, 2.6, g)
    vent.userData.spot = 'pageMechanicalBlue'
    const steam = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-4.4, 0.6, 2.6, -4.2, 1.2, 2.7, -4.5, 1.8, 2.5, -4.3, 2.4, 2.6], 3)), new THREE.PointsMaterial({ color: 0xcfd2d8, size: 0.5, transparent: true, opacity: 0.5 }))
    steam.userData.steam = true; steam.userData.steamKey = 'mechBlueVent'; g.add(steam)
    for (const [px, pz, pl] of [[9, -2, 7], [-8.5, -4, 6], [11, 8, 5]]) {
      const pipe = mesh(new THREE.CylinderGeometry(0.26, 0.26, pl, 8), mat(TX.mech, { metalness: 0.55, roughness: 0.5 }), px, 0.26, pz, g)
      pipe.rotation.x = Math.PI / 2; pipe.userData.noPick = true
      mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 10), mat(TX.iron, { metalness: 0.6 }), px, 0.26, pz - pl / 2 + 0.3, g).rotation.y = Math.PI / 2
    }
    crate(g, -6.5, 0.35, -2, 1.1, 0.5); barrel(g, 7.4, 0.45, 4.4, 0.9)
  },
  mechWalk(g) {
    terrainField(g, TX.mechG, 'mechWalk', { metalness: 0.3, roughness: 0.6 })
    // the tower face close at hand: angled bronze slabs rather than a full drum,
    // so the view keeps sky over the shoulder of the machine
    const wL = mesh(new THREE.BoxGeometry(9, 15, 2.4), mat(TX.mech, { metalness: 0.45, roughness: 0.5 }), -5.6, 7.5, 11.5, g)
    wL.rotation.y = -0.45; wL.userData.noPick = true
    const wR = mesh(new THREE.BoxGeometry(9, 15, 2.4), mat(TX.mech, { metalness: 0.45, roughness: 0.5 }), 5.6, 7.5, 11.5, g)
    wR.rotation.y = 0.45; wR.userData.noPick = true
    const wC = mesh(new THREE.BoxGeometry(8, 12, 2.4), mat(TX.mech, { metalness: 0.45, roughness: 0.5 }), 0, 6, 10.8, g)
    wC.userData.noPick = true
    forgeBounce(wC)
    forgeLamp(g, 'mechWalk')
    forgeSparksPool(g, 'mechWalk', 12)
    gear(g, TX.mech, 3.2, -4.2, 5.5, 8.4, 0.3, null, { z: 9.7 })
    gear(g, TX.mech, 1.8, -1.2, 8.4, 8.8, -0.53, null, { z: 9.7 })
    gear(g, TX.mech, 2.4, 4.8, 3.4, 8.6, 0.4, null, { z: 9.7 })
    // the cage, riding its rails: hangs high until the call lever brings it down
    const cage = new THREE.Group()
    for (const cx of [-0.9, 0.9]) for (const cz of [-0.9, 0.9]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2), mat(TX.brass, { metalness: 0.7 }), cx, 1.1, cz, cage)
    for (const cy of [0.05, 2.15]) for (const cx of [-0.9, 0.9]) mesh(new THREE.BoxGeometry(0.08, 0.08, 1.9), mat(TX.brass, { metalness: 0.7 }), cx, cy, 0, cage)
    const cf = mesh(new THREE.BoxGeometry(1.9, 0.12, 1.9), mat(TX.iron, { metalness: 0.5 }), 0, 0, 0, cage); cf.userData.spot = 'boardCar'
    cage.position.set(4.4, 15, 9.2)
    cage.userData.mech = 'cageWalk'
    g.add(cage)
    for (const ry of [-9, -6, -3, 0]) mesh(new THREE.BoxGeometry(0.12, 0.12, 1.2), mat(TX.brass, { metalness: 0.6 }), 5.6, ry + 15.6 - 15, 8, g).userData.noPick = true
    // the call lever, bolted beside the shaft
    const post = mesh(new THREE.BoxGeometry(0.3, 1.9, 0.3), mat(TX.iron, { metalness: 0.6 }), 5.6, 0.95, 5.6, g)
    post.userData.landmark = 'mechCallLever'
    const lv = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5), mat(TX.brass, { metalness: 0.7 }), 5.6, 1.6, 5.2, g)
    lv.rotation.x = 0.55; lv.userData.spot = 'mechCall'; lv.userData.landmark = 'mechCallLever'
    // the switch panel that governs the gear chain
    const panel = mesh(new THREE.BoxGeometry(2, 1.4, 0.2), mat(TX.iron, { metalness: 0.6 }), -4.6, 1.4, 6.2, g)
    panel.rotation.y = -0.5; panel.userData.spot = 'switchPanel'; panel.userData.landmark = 'mechCallLever'
    for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), mat(TX.iron, { metalness: 0.7 }), -4.6 - 0.7 * Math.cos(0.5) + i * 0.35 * Math.cos(0.5), 1.6, 6.2 - 0.7 * Math.sin(0.5) + i * 0.35 * Math.sin(0.5), g).userData.spot = 'switchPanel'
    for (const [px, pz, pl] of [[-8.5, -2, 6], [8.8, 2, 7]]) {
      const pipe = mesh(new THREE.CylinderGeometry(0.24, 0.24, pl, 8), mat(TX.mech, { metalness: 0.55, roughness: 0.5 }), px, 0.24, pz, g)
      pipe.rotation.x = Math.PI / 2; pipe.userData.noPick = true
      mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 10), mat(TX.iron, { metalness: 0.6 }), px, 0.24, pz + pl / 2 - 0.3, g).rotation.y = Math.PI / 2
    }
    barrel(g, 8.4, 0.45, -6, 0.7); crate(g, -8, 0.32, 4.5, 1, 0.8)
    const valve = mesh(new THREE.TorusGeometry(0.4, 0.06, 6, 12), mat(TX.brass, { metalness: 0.7 }), -2.4, 0.7, 7.8, g)
    valve.rotation.x = 1.3; valve.userData.spin = 0.15; valve.userData.noPick = true
    // #10777 — scout round 29: the gear gallery the prose promises was never
    // dressed. gearWall / gearLid / nicheBook were bare spots on invisible
    // backfill planes while the game's own voice described "a bronze wall of
    // five gear-slots", "a steel lid, riveted and cross-braced, set into the
    // tower's stone at shoulder height", and "a seam runs square through the
    // stone — a niche, sealed, its edges honeyed with old wax". The whole
    // sub-quest — four Age gears, five slots, the niche holding MYST's own
    // Descriptive book — had no physical answer in the world. Round 28 (#10702)
    // dressed one gear (the chanLid shelter); this dresses the gallery itself,
    // at the spots' own bearings from the seated pose, dressed-and-nearest at
    // their pixels (#10159's law). #10727's brass law rides throughout: diffuse
    // brass at metalness 0.3, never 0.6 — polished brass goes black under the
    // dusk light, and the stamps keep their own warm emissive floor.
    const GAL_X = 3.2, GAL_Z = -8.5 // the mechWalk camera pose — every bearing below is measured from it
    const atBearing = (obj, bearingDeg, dist, y) => {
      const a = THREE.MathUtils.degToRad(bearingDeg)
      obj.position.set(GAL_X + Math.sin(a) * dist, y, GAL_Z + Math.cos(a) * dist)
      obj.rotation.y = a + Math.PI // the mesh's +z face looks back at the camera
      return obj
    }
    const brassDiffuse = { metalness: 0.3, roughness: 0.45 }
    // --- the bronze wall of five slots (gearWall, bearing -72, 11 units out) ---
    // The wall stands on the yard floor (base y 0.15, crown 5.55) so its
    // projected box centres a metre above the eye line — the spot's own centre
    // tap lands on bare bronze in the gap between the slot row and the seam.
    const wall = new THREE.Group()
    atBearing(wall, -72, 11, 2.85)
    g.add(wall)
    const wallBody = mesh(new THREE.BoxGeometry(6.8, 5.4, 0.5), mat(TX.mech, { metalness: 0.4, roughness: 0.5 }), 0, 0, 0, wall)
    wallBody.userData.spot = 'gearWall'
    // the frame: a bronze border and corner rivets so the wall reads as built, not cast
    for (const [fx, fy, fw, fh] of [[0, 2.7, 6.8, 0.3], [0, -2.7, 6.8, 0.3], [-3.4, 0, 0.3, 5.4], [3.4, 0, 0.3, 5.4]]) {
      const f = mesh(new THREE.BoxGeometry(fw, fh, 0.62), mat(TX.brass, brassDiffuse), fx, fy, 0.02, wall)
      f.userData.noPick = true
    }
    for (const [rx, ry] of [[-3.15, 2.45], [3.15, 2.45], [-3.15, -2.45], [3.15, -2.45]]) {
      const riv = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), mat(TX.iron, { metalness: 0.4 }), rx, ry, 0.3, wall)
      riv.rotation.x = Math.PI / 2; riv.userData.noPick = true
    }
    // the wall stands on two iron feet seated on the yard floor
    for (const fx of [-2.4, 2.4]) {
      const foot = mesh(new THREE.BoxGeometry(0.5, 0.4, 0.9), mat(TX.iron, { metalness: 0.4 }), fx, -2.7, 0, wall)
      foot.userData.noPick = true
    }
    // five slots in a row: a recessed disc, its sigil, and the gear that swells
    // home when the hand seats it. Order is the plaque's own (gears.js): sun and
    // moon, five-spoke star, wave and wheel, three meshed cogs, the island dial.
    const SLOT_X = [-2.1, -1.05, 0, 1.05, 2.1]
    const slotKeys = ['selenitic', 'channelwood', 'stoneship', 'mechanical', 'myst']
    slotKeys.forEach((key, i) => {
      const sx = SLOT_X[i]
      const recess = mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 16), mat(TX.iron, { metalness: 0.35, roughness: 0.6 }), sx, 0.7, 0.22, wall)
      recess.rotation.x = Math.PI / 2; recess.userData.noPick = true
      // the sigil, engraved on the recess floor — visible while the slot is empty
      const sig = new THREE.Group()
      sig.position.set(sx, 0.7, 0.31)
      wall.add(sig)
      const sigMat = mat(TX.brass, { metalness: 0.15, roughness: 0.4 })
      sigMat.emissive.setHex(0xffe6a8); sigMat.emissiveIntensity = 0.18
      if (key === 'selenitic') {
        const sun = mesh(new THREE.CircleGeometry(0.16, 12), sigMat, -0.12, 0.1, 0, sig)
        const moon = mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14), sigMat, 0.14, -0.1, 0, sig)
        sun.userData.noPick = true; moon.userData.noPick = true
      } else if (key === 'channelwood') {
        const star = mesh(starGeometry(5), sigMat, 0, 0, 0, sig)
        star.scale.setScalar(0.5); star.userData.noPick = true
      } else if (key === 'stoneship') {
        const wheel = mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14), sigMat, 0, 0.12, 0, sig)
        const wave = mesh(new THREE.BoxGeometry(0.4, 0.05, 0.03), sigMat, 0, -0.14, 0, sig)
        wheel.userData.noPick = true; wave.userData.noPick = true
      } else if (key === 'mechanical') {
        for (const [cx, cy] of [[-0.13, 0.08], [0.13, 0.08], [0, -0.12]]) {
          const cog = mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 10), sigMat, cx, cy, 0, sig)
          cog.userData.noPick = true
        }
      } else {
        const dial = mesh(new THREE.CircleGeometry(0.18, 14), sigMat, 0, 0, 0, sig)
        const needle = mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), sigMat, 0, 0.05, 0.02, sig)
        dial.userData.noPick = true; needle.userData.noPick = true
      }
      // the gear that rides the slot: the island's own never leaves; the four
      // Age gears swell home on the gallerySlot mech when the hand seats them
      const seat = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 10), mat(TX.brass, brassDiffuse), sx, 0.7, 0.34, wall)
      seat.rotation.x = Math.PI / 2
      seat.userData.noPick = true
      seat.userData.mech = 'gallerySlot'; seat.userData.key = key; seat.userData.fixed = key === 'myst'
      seat.material.emissive.setHex(0xffd27a); seat.material.emissiveIntensity = 0
      if (key === 'myst') seat.scale.setScalar(1) // the island dial rides its slot by law
      else seat.scale.setScalar(0.001)
      // the gear's own raised stamp — the sigil the take message promises
      const face = new THREE.Group()
      face.position.set(sx, 0.7, 0.46)
      wall.add(face)
      const stampMat = mat(TX.brass, { metalness: 0.15, roughness: 0.4 })
      stampMat.emissive.setHex(0xffe6a8); stampMat.emissiveIntensity = 0
      if (key === 'channelwood') {
        const st = mesh(starGeometry(5), stampMat, 0, 0, 0, face)
        st.scale.setScalar(0.62); st.userData.noPick = true
      } else if (key === 'mechanical') {
        for (const [cx, cy] of [[-0.14, 0.09], [0.14, 0.09], [0, -0.13]]) {
          const cog = mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 10), stampMat, cx, cy, 0, face)
          cog.userData.noPick = true
        }
      } else if (key === 'selenitic') {
        const sun = mesh(new THREE.CircleGeometry(0.15, 12), stampMat, -0.12, 0.1, 0, face)
        const moon = mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 14), stampMat, 0.14, -0.1, 0, face)
        sun.userData.noPick = true; moon.userData.noPick = true
      } else if (key === 'stoneship') {
        const wheel = mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14), stampMat, 0, 0.12, 0, face)
        const wave = mesh(new THREE.BoxGeometry(0.38, 0.05, 0.03), stampMat, 0, -0.14, 0, face)
        wheel.userData.noPick = true; wave.userData.noPick = true
      } else {
        const dial = mesh(new THREE.CircleGeometry(0.17, 14), stampMat, 0, 0, 0, face)
        const needle = mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), stampMat, 0, 0.05, 0.02, face)
        dial.userData.noPick = true; needle.userData.noPick = true
      }
      face.userData.slotFace = key
      face.visible = key === 'myst' // the stamp shows only with its gear seated
      seat.userData.face = face // the gallerySlot mech raises and lowers the stamp with the gear
    })
    // --- the steel lid (gearLid, bearing -52, shoulder height) ---
    // The lid wears the spot while it is shut (the click that answers with the
    // needMsg); the tower's gear behind it wears the same spot once the switches
    // unseal the lid and offer the gear. Complementary visibility, one spot.
    // The hinge is the plate's top edge at y 2.9: the lid hangs to shoulder
    // height (its centre at the eye line) and swings out past horizontal toward
    // the player when the switch chain unlatches it.
    const lidPivot = new THREE.Group()
    atBearing(lidPivot, -52, 10, 2.9)
    g.add(lidPivot)
    const lidGeo = new THREE.BoxGeometry(2.4, 2.4, 0.16)
    lidGeo.translate(0, -1.2, 0) // the hinge is the pivot's origin: the lid hangs from its top edge
    const lid = mesh(lidGeo, mat(TX.iron, { metalness: 0.45, roughness: 0.4 }), 0, 0, 0, lidPivot)
    lid.userData.spot = 'gearLid'; lid.userData.mech = 'mechLid'
    // rivets and the cross-brace so an open lid is hardware, not a loose plate (#10727)
    for (const [rx, ry] of [[-1.0, -0.3], [1.0, -0.3], [-1.0, -2.1], [1.0, -2.1]]) {
      const riv = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8), mat(TX.iron, { metalness: 0.4 }), rx, ry, 0.1, lid)
      riv.rotation.x = Math.PI / 2; riv.userData.noPick = true
    }
    for (const rot of [0.78, -0.78]) {
      const brace = mesh(new THREE.BoxGeometry(0.14, 2.6, 0.06), mat(TX.iron, { metalness: 0.4 }), 0, -1.2, 0.11, lid)
      brace.rotation.z = rot; brace.userData.noPick = true
    }
    const hinge = mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 10), mat(TX.iron, { metalness: 0.4 }), 0, 0, 0, lidPivot)
    hinge.rotation.z = Math.PI / 2; hinge.userData.noPick = true
    // the tower's own gear, offered behind the opened lid — still warm from the
    // drive it came off, stamped with three meshed cogs (the take message's own
    // word). Its web wears the spot so the click lands on dressed brass.
    const lidRim = mesh(new THREE.TorusGeometry(0.72, 0.13, 8, 18), mat(TX.brass, brassDiffuse), 0, -1.2, -0.35, lidPivot)
    lidRim.userData.noPick = true; lidRim.visible = false
    const lidGear = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 12), mat(TX.brass, brassDiffuse), 0, -1.2, -0.35, lidPivot)
    lidGear.rotation.x = Math.PI / 2
    lidGear.userData.spot = 'gearLid'; lidGear.userData.noPick = false
    lidGear.material.emissive.setHex(0xffd27a); lidGear.material.emissiveIntensity = 0
    lidGear.scale.setScalar(0.001); lidGear.visible = false
    const lidStamp = new THREE.Group()
    lidStamp.position.set(0, -1.2, -0.22)
    lidPivot.add(lidStamp)
    const stampMat = mat(TX.brass, { metalness: 0.15, roughness: 0.4 })
    stampMat.emissive.setHex(0xffe6a8); stampMat.emissiveIntensity = 0
    for (const [cx, cy] of [[-0.17, 0.1], [0.17, 0.1], [0, -0.17]]) {
      const cog = mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 12), stampMat, cx, cy, 0, lidStamp)
      cog.userData.noPick = true
    }
    lidStamp.visible = false
    lid.userData.gear = lidGear; lid.userData.rim = lidRim; lid.userData.stamp = lidStamp
    // --- the sealed niche (nicheBook, bearing -72, proud of the wall) ---
    // "The five slots look down the wall to where a seam runs square through
    // the stone" — the seam sits a metre below the slot row at shoulder height,
    // clear of the wall's own centre tap. Before the five seat it answers the
    // click with its need; once the wall opens the seam slides aside and the
    // book comes forward. The seam wears the spot while sealed; the book wears
    // it once revealed.
    const seam = mesh(new THREE.BoxGeometry(2.0, 2.0, 0.14), mat(TX.stoneD, { roughness: 0.7 }), 0, -1.6, 0.3, wall)
    seam.userData.spot = 'nicheBook'; seam.userData.mech = 'nicheSeam'
    // the honeyed wax seam: a thin warm line square through the stone (a child
    // of the seam, so the slide carries it)
    const wax = mesh(new THREE.BoxGeometry(2.0, 0.06, 0.05), mat(TX.brass, brassDiffuse), 0, 0, 0.09, seam)
    wax.material.emissive.setHex(0xffd98a); wax.material.emissiveIntensity = 0.3; wax.userData.noPick = true
    // the Descriptive book of MYST, sealed in old-honey wax — revealed when the
    // niche opens. It wears the spot so the reading click lands on it.
    const book = new THREE.Group()
    book.position.set(0, -1.6, 0.1)
    wall.add(book)
    const cover = mesh(new THREE.BoxGeometry(0.9, 1.2, 0.22), mat(TX.wood, { roughness: 0.7 }), 0, 0, 0, book)
    cover.userData.spot = 'nicheBook'; cover.userData.noPick = false
    const pages = mesh(new THREE.BoxGeometry(0.8, 1.1, 0.16), mat(TX.stoneD, { roughness: 0.8 }), 0, 0, 0.06, book)
    pages.userData.noPick = true
    const sealWax = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), mat(TX.brass, brassDiffuse), 0, -0.2, 0.14, book)
    sealWax.rotation.x = Math.PI / 2
    sealWax.material.emissive.setHex(0xffd98a); sealWax.material.emissiveIntensity = 0.35; sealWax.userData.noPick = true
    book.visible = false
    book.scale.setScalar(0.001)
    seam.userData.book = book // the nicheSeam mech slides the seam and raises the book
  },
  mechCar(g) {
    // #9745 — the deck grates over the drop: an iron rim ring and seven cross
    // slats with open gaps between them, not the sealed #9028 plate. Through
    // the gaps the shaft below reads; the slats stay chord BOXES because the
    // view probe's env class would file a CircleGeometry floor as sky.
    const grateIron = mat(TX.iron, { metalness: 0.5, roughness: 0.4 })
    const rim = mesh(new THREE.TorusGeometry(1.5, 0.09, 8, 22), mat(TX.iron, { metalness: 0.55, roughness: 0.35 }), 0, 0, -6.4, g)
    rim.rotation.x = Math.PI / 2; rim.userData.landmark = 'mechCageGrate'; rim.userData.noPick = true
    for (const dz of [-1.26, -0.84, -0.42, 0, 0.42, 0.84, 1.26]) {
      const half = Math.sqrt(2.25 - dz * dz) - 0.06
      const slat = mesh(new THREE.BoxGeometry(half * 2, 0.07, 0.3), grateIron, 0, 0, -6.4 + dz, g)
      slat.userData.landmark = 'mechCageGrate'
      if (dz === -1.26) slat.userData.spot = 'cageOut' // step out on the open gantry side
    }
    // the stringers under the slats: the carriers that make the floor a part
    for (const sx of [-0.75, 0.75]) {
      const st = mesh(new THREE.BoxGeometry(0.12, 0.1, 2.6), grateIron, sx, -0.1, -6.4, g)
      st.userData.landmark = 'mechCageGrate'; st.userData.noPick = true
    }
    // the cage around the player: thin bars, all round, open at the gantry side
    for (let k = 0; k < 14; k++) {
      const a = k * (Math.PI * 2 / 14)
      if (Math.abs(Math.cos(a) + 1) < 0.35) continue
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2), mat(TX.brass, { metalness: 0.7 }), Math.sin(a) * 1.5, 1.1, -6.4 + Math.cos(a) * 1.5, g).userData.noPick = true
    }
    // #9745 — the cage crown is an open torus: the old solid disk was a canopy
    // that threw the sun's whole shadow onto the deck (the near-black slab).
    const crown = mesh(new THREE.TorusGeometry(1.55, 0.09, 8, 22), mat(TX.brass, { metalness: 0.7 }), 0, 2.25, -6.4, g)
    crown.rotation.x = Math.PI / 2; crown.userData.noPick = true
    // rails dropping away, and the gear wall sliding past as the cage climbs
    for (const rz of [12, 18, 26]) for (const rx of [-1.6, 1.6]) mesh(new THREE.BoxGeometry(0.14, 30, 0.14), mat(TX.brass, { metalness: 0.6 }), rx, 4, rz - 6.4, g).userData.noPick = true
    // #9745 — the drop below: an open rust shaft (BackSide, so the probe's env
    // class keeps it out of the solids), four brass rails carrying it down, and
    // a black foot so the depth reads as depth and never as a clipped void
    const shaft = mesh(new THREE.CylinderGeometry(4.6, 5.4, 44, 18, 1, true), mat(TX.mechG, { side: THREE.BackSide, roughness: 0.9 }), 0, -22.2, -6.4, g)
    shaft.userData.noPick = true
    for (const rx of [-1.2, 1.2]) for (const rz of [-1.2, 1.2]) mesh(new THREE.BoxGeometry(0.14, 44, 0.14), mat(TX.brass, { metalness: 0.6 }), rx, -22, -6.4 + rz, g).userData.noPick = true
    const foot = mesh(new THREE.CircleGeometry(5.4, 18), new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 1 }), 0, -44.1, -6.4, g)
    foot.rotation.x = -Math.PI / 2; foot.userData.noPick = true
    const deep = new THREE.PointLight(0x4a6a8a, 2.2, 34, 2); deep.position.set(0, -16, -6.4); g.add(deep)
    // #9745 — the cage lantern: a caged bulb on a radial arm off a gantry-side
    // bar, below the eye line so it accents the frame corner instead of pressing
    // on the lens. It breathes on the flicker law (#8687) with its wash inside
    // the glass, so the grate reads as lit machine part, not silhouette.
    const barA = 2 * (Math.PI * 2 / 14)
    const bx = Math.sin(barA), bz = Math.cos(barA)
    const lx = bx * 1.36, lz = -6.4 + bz * 1.36
    bar(g, mat(TX.brass, { metalness: 0.7 }), bx * 1.5, 1.02, -6.4 + bz * 1.5, lx, 1.02, lz, 0.025)
    const glass = mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff8a30, emissiveIntensity: 1.5, transparent: true, opacity: 0.92 }), lx, 1.02, lz, g)
    glass.userData.flicker = true; glass.userData.noPick = true
    const wash = new THREE.PointLight(0xff9a40, 6, 11, 2)
    wash.userData.washBase = 6
    glass.add(wash)
    mesh(new THREE.CylinderGeometry(0.04, 0.075, 0.1, 8), mat(TX.brass, { metalness: 0.7 }), lx, 1.14, lz, g).userData.noPick = true
    gear(g, TX.mech, 2.6, -3.6, 2.6, 5.6, 0.6, null, { column: 0 })
    gear(g, TX.mech, 1.6, 3.2, 5.5, 7.6, -0.9, null, { column: 0 })
    forgeLamp(g, 'mechCar')
    forgeSparksPool(g, 'mechCar', 10)
    const pull = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4), mat(TX.iron, { metalness: 0.6 }), 0, 1.2, 1.2, g)
    pull.userData.spot = 'cageRaise'; pull.userData.landmark = 'mechCageGrate'
    mesh(new THREE.SphereGeometry(0.12, 8, 8), mat(TX.brass, { metalness: 0.7 }), 0, 1.9, 1.2, g).userData.spot = 'cageDescend'
  },
  mechTop(g) {
    const floor = mesh(new THREE.CircleGeometry(9, 20), mat(TX.iron, { metalness: 0.4, roughness: 0.5 }), 0, 0.02, -6, g); floor.rotation.x = -Math.PI / 2
    floor.userData.noPick = true
    // the gantry railing over the drop
    for (let k = 0; k < 16; k++) {
      const a = k * (Math.PI * 2 / 16)
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1), mat(TX.brass, { metalness: 0.7 }), Math.sin(a) * 8.4, 0.55, -6 + Math.cos(a) * 8.4, g).userData.noPick = true
    }
    const rail = mesh(new THREE.TorusGeometry(8.4, 0.07, 6, 28), mat(TX.brass, { metalness: 0.7 }), 0, 1.08, -6, g)
    rail.rotation.x = Math.PI / 2; rail.userData.noPick = true
    const warm = new THREE.PointLight(0xffb060, 3.2, 26); warm.position.set(0, 3.2, 12); g.add(warm)
    forgeLamp(g, 'mechTop') // the landing burns on the forge-breath (item 13)
    forgeSparksPool(g, 'mechTop', 12)
    // the steel control-room door in its bronze frame
    const frame = mesh(new THREE.BoxGeometry(2.4, 3.2, 0.5), mat(TX.brass, { metalness: 0.55 }), 0, 1.6, 14.4, g)
    frame.userData.noPick = true
    const door = mesh(new THREE.BoxGeometry(1.8, 2.7, 0.18), mat(TX.iron, { metalness: 0.65, roughness: 0.35 }), 0, 1.4, 14.1, g)
    door.userData.spot = 'mechDoorBtn'; door.userData.landmark = 'mechDoorSteel'; door.userData.mech = 'doorTop'
    // #10810 — the open doorway's visible face: a dark passage plane seated in
    // the frame's own face, where the door hangs when it swings open. Dressed,
    // so a tap on the opening answers the door itself (#10159's law: the
    // nearest dressed geometry wins the ray, and the face's anchor becomes the
    // thumb-rescue target at the doorway's centre) — measured before this face
    // stood, the 65×93 css px doorway cone at 390×844 answered mechDoorBtn on
    // 107 of 165 grid cells and mechSendDown on 42: the controls' 44 px thumb
    // halos (which do not shrink with the scene) swallow the whole doorway and
    // the bare enterRoom plane could only answer its top and bottom strips.
    // Shut, the door stands in front of it (14.19 over 14.12), so the closed
    // path — tap the door, press the release — is byte-for-byte untouched.
    const face = mesh(new THREE.PlaneGeometry(1.7, 2.6), new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.9, side: THREE.DoubleSide }), 0, 1.4, 14.12, g)
    face.userData.spot = 'enterRoom'; face.userData.landmark = 'mechDoorSteel'
    // the face tags enterRoom, so #9859's backfill no longer sees the spot as
    // bare and would skip its cone: wear the cone plane by hand beside the
    // face (one formula, barePlane), so the wide angular answer — desktop's
    // generous air clicks, the phone cone's top and bottom strips — survives
    // the dressed face instead of being silenced by it.
    barePlane(g, NODES.mechTop.spots.find((s) => s.id === 'enterRoom'), NODES.mechTop.pos)
    const btn = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0xc43a2a, emissive: 0x7a160c, roughness: 0.4 }), 1.35, 1.5, 14.1, g)
    btn.rotation.x = Math.PI / 2; btn.userData.spot = 'mechDoorBtn'; btn.userData.landmark = 'mechDoorSteel'
    // the send-down lever, and the cage when it is at the landing
    mesh(new THREE.BoxGeometry(0.3, 1.8, 0.3), mat(TX.iron, { metalness: 0.6 }), -3.4, 0.9, 13.6, g)
    const lv = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4), mat(TX.brass, { metalness: 0.7 }), -3.4, 1.5, 13.2, g)
    lv.rotation.x = 0.5; lv.userData.spot = 'mechSendDown'; lv.userData.landmark = 'mechDoorSteel'
    const cage = new THREE.Group()
    for (const cx of [-0.9, 0.9]) for (const cz of [-0.9, 0.9]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2), mat(TX.brass, { metalness: 0.7 }), cx, 1.1, cz, cage)
    mesh(new THREE.BoxGeometry(1.9, 0.12, 1.9), mat(TX.iron, { metalness: 0.5 }), 0, 0, 0, cage).userData.spot = 'cageBoardTop'
    cage.position.set(-5.6, 0.1, 11.4)
    cage.userData.mech = 'cageTop'
    g.add(cage)
    // the gear-sealed alcove: the great gear only rolls aside when the chain is lit
    const seal = mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.5, 12), mat(TX.mech, { metalness: 0.5, roughness: 0.45 }), 6.2, 1.2, 10.6, g)
    seal.rotation.x = Math.PI / 2; seal.userData.spinSealed = 0.5; seal.userData.noPick = true; seal.userData.mech = 'topGear'
    mesh(new THREE.BoxGeometry(1.6, 1.4, 0.4), mat(TX.iron), 6.4, 0.7, 12.4, g).userData.noPick = true
    const spool = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 10), mat(TX.wood), -7.4, 0.55, 2.4, g)
    spool.rotation.z = Math.PI / 2; spool.userData.noPick = true
    mesh(new THREE.TorusGeometry(0.5, 0.04, 6, 14), mat(TX.brass, { metalness: 0.6 }), -7.15, 0.55, 2.4, g).rotation.y = Math.PI / 2
    crate(g, 7.6, 0.3, 5.2, 0.9, 0.6)
  },
  mechRoom(g) {
    const shell = mesh(new THREE.CylinderGeometry(5.4, 5.4, 4.6, 16, 1, true), mat(TX.mech, { side: THREE.BackSide, metalness: 0.4 }), 0, 2.3, 0, g)
    shell.userData.noPick = true
    const fl = mesh(new THREE.CircleGeometry(5.4, 16), mat(TX.iron, { metalness: 0.4 }), 0, 0.02, 0, g); fl.rotation.x = -Math.PI / 2
    fl.userData.noPick = true
    // the door you came through, hanging open or shut with the latch
    const door = mesh(new THREE.BoxGeometry(1.8, 2.7, 0.18), mat(TX.iron, { metalness: 0.65, roughness: 0.35 }), 0, 1.4, 5.0, g)
    door.userData.spot = 'exitRoom'; door.userData.mech = 'doorTop'
    // the two floor plates and the latch lever between them
    const pd = mesh(new THREE.BoxGeometry(1.1, 0.12, 1.1), mat(TX.brass, { metalness: 0.6 }), -1.7, 0.08, 2.6, g)
    pd.userData.spot = 'stepPlateD'; pd.userData.mech = 'plateD'
    const pe = mesh(new THREE.BoxGeometry(1.1, 0.12, 1.1), mat(TX.brass, { metalness: 0.6 }), 1.7, 0.08, 2.6, g)
    pe.userData.spot = 'stepPlateE'; pe.userData.mech = 'plateE'
    const latch = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.2), mat(TX.iron, { metalness: 0.7 }), 0, 0.9, 2.6, g)
    latch.userData.spot = 'mechLatch'; latch.userData.mech = 'latch'; latch.userData.landmark = 'mechSpectator'
    mesh(new THREE.BoxGeometry(0.24, 0.5, 0.24), mat(TX.iron, { metalness: 0.6 }), 0, 0.25, 2.6, g)
    // the SPECTATOR: a glass sphere on a bronze cradle, slow light turning inside
    const cradle = mesh(new THREE.CylinderGeometry(0.5, 0.9, 1.1, 10), mat(TX.brass, { metalness: 0.6 }), 0, 0.55, -4.4, g)
    cradle.userData.noPick = true
    const sph = mesh(new THREE.SphereGeometry(1.3, 22, 18), new THREE.MeshStandardMaterial({ color: 0x9fb6c8, metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.75 }), 0, 2.05, -4.4, g)
    sph.userData.spot = 'spectator'; sph.userData.landmark = 'mechSpectator'
    const core = mesh(new THREE.SphereGeometry(0.5, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xd98a2a, emissiveIntensity: 0.9 }), 0, 2.05, -4.4, g)
    core.userData.spinY = 0.25; core.userData.noPick = true
    const glow = new THREE.PointLight(0xffc878, 4, 12); glow.position.set(0, 2.4, -4.2); g.add(glow)
    glow.userData.flicker = true
    forgeLamp(g, 'mechRoom') // the gear-wall behind the Spectator breathes too
    forgeSparksPool(g, 'mechRoom', 10)
    // the cage shaft window: watch the cage answer the shaft plate. The dark
    // slab is the shaft's back wall; the brass cage rides 0.3 OUT in front of
    // it (radially inward from the shell), because a cage sharing the slab's
    // centre sits INSIDE its 0.12 volume and the rise never draws — the mouth
    // stayed a black void however many times the plate was pressed (#12986,
    // scout round 42). Down it hides under the floor; up it reads brass on dark.
    const win = mesh(new THREE.BoxGeometry(1.6, 2.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.9 }), 3.6, 1.6, -3.8, g)
    win.rotation.y = -0.6; win.userData.noPick = true; win.userData.mech = 'shaftBack'
    const wcage = mesh(new THREE.BoxGeometry(1.3, 1.8, 0.1), mat(TX.brass, { metalness: 0.6 }), 3.39, -1.4, -3.58, g)
    wcage.rotation.y = -0.6; wcage.userData.mech = 'cageShaft'; wcage.userData.noPick = true
    const rpipe = mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.4, 8), mat(TX.mech, { metalness: 0.5 }), -3.6, 0.16, -1.5, g)
    rpipe.rotation.z = Math.PI / 2; rpipe.userData.noPick = true
    crate(g, -3.9, 0.3, -2.6, 0.7, 0.9); barrel(g, 3.2, 0.38, 1.6, 0.5)
  },
  channelwood(g) {
    cloudDeck(terrainField(g, TX.chandG, 'channelwood'), 'channelwood')
    seaPlane(g, -0.3, SEA_EXTENT, 0.7)
    cloudLamp(g, 'channelwood') // the cloud floor breathing under the landing
    const fall = mesh(new THREE.PlaneGeometry(14, 5, 1, 12), new THREE.MeshStandardMaterial({ map: TX.sea, transparent: true, opacity: 0.75, side: THREE.DoubleSide }), 0, 2.5, -13, g)
    fall.userData.fall = true
    rocks(g, TX.chand, [[0, 1.5, -14, 16, 3, 3, 0]])
    // the great stone star wheel: the foremost landmark, turning over the falls
    // behind it — five spokes drive the axle lock (#1017); the symbol rings and
    // sealed hub read the sky (#1014)
    const star = new THREE.Group()
    for (let k = 0; k < 5; k++) {
      const arm = mesh(new THREE.BoxGeometry(0.8, 3.4, 0.5), mat(TX.grey), 0, 1.7, 0, star)
      arm.rotation.z = k * 1.2566
      arm.userData.landmark = 'starWheel'
    }
    star.position.set(0, 4, -16)
    star.userData.mech = 'starWheel'
    g.add(star)
    wheelAssembly(g, 0, 4, -16.5, 2.6)
    mesh(new THREE.BoxGeometry(0.7, 4.0, 0.7), mat(TX.grey), 0, 2, -16, g).userData.landmark = 'starWheel'
    // driftwood seats on the bank wherever it lies
    for (const [lx, lz, lr] of [[-7, -4, 3.4], [7.5, 2, 2.8], [-6, 5, 2.4]]) {
      const log = mesh(new THREE.CylinderGeometry(0.24, 0.28, lr, 7), mat(TX.wood), lx, groundHeight(lx, lz, 'channelwood') + 0.12, lz, g)
      log.rotation.z = Math.PI / 2; log.rotation.y = lr; log.userData.noPick = true
      cloudDeck(log, 'channelwood') // driftwood takes the uplight on its underside
    }
    tuft(g, -8.5, 0.06, 4, 1.3, 0x2f6a44); tuft(g, 8.6, groundHeight(8.6, -6, 'channelwood') + 0.06, -6, 1.2, 0x2f6a44); tuft(g, -6, 0.06, -20, 1, 0x2f6a44)
    boulder(g, TX.chand, -10, groundHeight(-10, -8, 'channelwood') + 0.84, -8, 1.4, 0.6); boulder(g, TX.chand, 11, groundHeight(11, 8, 'channelwood') + 0.72, 8, 1.2, 1.3)
  },
  chanChannels(g) {
    cloudDeck(terrainField(g, TX.chandG, 'chanChannels'), 'chanChannels')
    seaPlane(g, -0.3, SEA_EXTENT, 0.7)
    cloudLamp(g, 'chanChannels')
    // three cut channels running toward the sluice; water rides them when flooded
    for (const cx of [-5.4, 0, 5.4]) {
      const lipL = mesh(new THREE.BoxGeometry(0.5, 0.9, 12), mat(TX.grey), cx - 1.5, 0.45, -30, g); lipL.userData.noPick = true
      const lipR = mesh(new THREE.BoxGeometry(0.5, 0.9, 12), mat(TX.grey), cx + 1.5, 0.45, -30, g); lipR.userData.noPick = true
      const wtr = mesh(new THREE.PlaneGeometry(2.6, 11.6), new THREE.MeshStandardMaterial({ map: TX.sea, transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.15 }), cx, 0.12, -30, g)
      wtr.rotation.x = -Math.PI / 2; wtr.userData.noPick = true; wtr.userData.mech = 'chanWater'
    }
    // the sluice wall across the head of the channels: the gate drops to flood them
    const wall = mesh(new THREE.BoxGeometry(24, 5, 1.4), mat(TX.grey), 0, 2.5, -23.4, g); wall.userData.noPick = true
    const gate = mesh(new THREE.BoxGeometry(7.6, 4.4, 0.5), mat(TX.wood, { roughness: 0.8 }), 0, 4.6, -23.2, g)
    gate.userData.landmark = 'chanSluice'; gate.userData.mech = 'chanSluice'; gate.userData.noPick = true
    const overfall = mesh(new THREE.PlaneGeometry(7, 4.2, 1, 10), new THREE.MeshStandardMaterial({ map: TX.sea, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 2.2, -22.6, g)
    overfall.userData.fall = true; overfall.userData.noPick = true
    // the float at the head of the centre channel: mud-bound until the water rises.
    // #round-24 scout — the spot rides the PLANKS, never the group: a Group has
    // no geometry, the ray never hits it (intersectObjects is non-recursive) and
    // thumbRescue threw on it — every pointer event on chanChannels died there
    // and boardRaft was unclickable on every device. The dressed planks are the
    // target a finger sees; the group only carries the float's rise (mech).
    const raft = new THREE.Group()
    for (const px of [-0.9, -0.3, 0.3, 0.9]) { const plank = mesh(new THREE.BoxGeometry(0.34, 0.14, 2.4), mat(TX.plank), px, 0, 0, raft); plank.userData.spot = 'boardRaft' }
    const post = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2), mat(TX.wood), 0, 0.6, -1.1, raft); post.userData.noPick = true
    raft.position.set(0, 0.14, -25.6); raft.userData.mech = 'chanFloat'
    g.add(raft)
    // the flood lever, iron against the channel wall
    mesh(new THREE.BoxGeometry(0.32, 2, 0.32), mat(TX.iron, { metalness: 0.6 }), -2.2, 1, -34.6, g).userData.landmark = 'chanSluice'
    const lv = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5), mat(TX.iron, { metalness: 0.7 }), -2.2, 1.7, -35.1, g)
    lv.rotation.x = 0.6; lv.userData.spot = 'chanFlood'; lv.userData.landmark = 'chanSluice'
    // the wood bridge the blue page rests on
    const bridge = mesh(new THREE.BoxGeometry(7, 0.28, 1.3), mat(TX.plank), 3.4, 0.75, -33.5, g)
    bridge.rotation.y = -0.5; bridge.userData.spot = 'pageChannelwoodBlue'; bridge.userData.noPick = true
    cloudDeck(bridge, 'chanChannels') // the wood bridge takes the crossing shade
    for (const [px, pz] of [[1.6, -32.6], [5.2, -34.4]]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.4), mat(TX.wood), px, 0.7, pz, g).userData.noPick = true
    for (const [lx, lz, lr] of [[-8, -32, 3.2], [8.4, -36, 2.6]]) {
      const log = mesh(new THREE.CylinderGeometry(0.24, 0.28, lr, 7), mat(TX.wood), lx, 0.12, lz, g)
      log.rotation.z = Math.PI / 2; log.rotation.y = lr; log.userData.noPick = true
    }
    tuft(g, -7.6, 0.06, -37, 1.2, 0x2f6a44); tuft(g, 7.4, 0.06, -30.5, 1.1, 0x2f6a44)
    boulder(g, TX.chand, -9.5, 0.7, -27, 1.3, 0.4); boulder(g, TX.chand, 9.8, 0.9, -26, 1.5, 1.1)
  },
  chanWheel(g) {
    cloudDeck(terrainField(g, TX.chandG, 'chanWheel'), 'chanWheel')
    seaPlane(g, -0.5, SEA_EXTENT, 0.7)
    cloudLamp(g, 'chanWheel')
    // parapet along the terrace lip over the falls
    for (let k = 0; k < 14; k++) {
      const a = k * (Math.PI / 13) - Math.PI / 2
      const px = Math.sin(a) * 10.5, pz = -56 + Math.cos(a) * 10.5
      mesh(new THREE.BoxGeometry(0.5, 1, 0.5), mat(TX.grey), px, groundHeight(px, pz, 'chanWheel') + 0.5, pz, g).userData.noPick = true
    }
    // the great stone star, close at hand on this terrace — a five-spoke axle
    // lock (#1017): the notched ray tipped with iron, the housing below wearing
    // its groove; and riding its front face, the three symbol rings, the crown
    // mark and the sealed hub that keep the Age's book (#1014)
    const star = new THREE.Group()
    for (let k = 0; k < 5; k++) {
      const arm = mesh(new THREE.BoxGeometry(0.8, 3.4, 0.5), mat(TX.grey), 0, 1.7, 0, star)
      arm.rotation.z = k * 1.2566
      // #10239 — the arms keep the landmark but lose the spot tag: the wheel
      // centre sits ~53° up, far above the frame top at every chanWheel pose,
      // so the tagged arms never framed (the DARK the island gate caught).
      // #10465 — the chest-height pick plane that stood in for them lost every
      // ray to the ring face; the haul now dresses itself as a grip and rope
      // on the same 26° bearing (below), and the keyboard/pad cone still
      // reaches wheelTurn unchanged.
      arm.userData.landmark = 'starWheel'
      if (k === 0) {
        const notch = mesh(new THREE.BoxGeometry(0.5, 0.5, 0.62), mat(TX.iron, { metalness: 0.65 }), 0, 3.25, 0, star)
        notch.userData.landmark = 'starWheel'; notch.userData.noPick = true
      }
    }
    star.position.set(0, 6.4, -53)
    star.userData.mech = 'starWheel'
    g.add(star)
    wheelAssembly(g, 0, 6.4, -52, 2.4)
    const pier2 = mesh(new THREE.BoxGeometry(0.9, 3.5, 0.9), mat(TX.grey), 0, 3.95, -53, g)
    pier2.userData.noPick = true; pier2.userData.landmark = 'starWheel'
    const axle = mesh(new THREE.BoxGeometry(0.26, 1.3, 0.26), mat(TX.iron, { metalness: 0.5 }), 0, 5.9, -53, g)
    axle.userData.noPick = true; axle.userData.landmark = 'starWheel'
    const groove = mesh(new THREE.BoxGeometry(1.1, 0.7, 1.0), mat(TX.iron, { metalness: 0.6 }), 0, 3.1, -53, g)
    groove.userData.landmark = 'starWheel'; groove.userData.noPick = true
    // #10465 — scout round 24 found the haul untappable: the chest-height pick
    // plane that stood in for the above-frame arm (#10239) lost every ray to
    // the wheel's dressed ring face, and #10159's law is "dressed geometry
    // wins, planes only answer where no real object stands" — a plane behind
    // the ring can never answer. So the notched ray's handle dresses itself:
    // an iron haul grip at the housing's front-left corner, with a stub bar
    // back to the groove and a rope climbing to the notch above. Grip and rope
    // wear the wheelTurn tag, so tap, mouse and the keyboard/pad cone all haul
    // the same handle — and the tagged spot gets no dead plane. The bearing is
    // yaw -26 because this camera's +yaw is world-left: on a phone the left
    // half of the screen is stick-and-pad chrome (#7238's tap surface is the
    // right half), so the grip wears the side a thumb can reach.
    const grip = mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 20), mat(TX.iron, { metalness: 0.65 }), -1.66, 2.95, -52.6, g)
    grip.userData.spot = 'wheelTurn'; grip.userData.landmark = 'starWheel'
    // the ring's own hole would let a centre tap fall through to the face
    // behind — a boss disc closes it, so the grip answers at its centre too
    const boss = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.18, 16), mat(TX.iron, { metalness: 0.6 }), -1.66, 2.95, -52.6, g)
    boss.rotation.x = Math.PI / 2
    boss.userData.spot = 'wheelTurn'; boss.userData.landmark = 'starWheel'
    const bar = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 8), mat(TX.iron, { metalness: 0.55 }), -1.105, 2.95, -52.75, g)
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1.11, 0, 0.3).normalize())
    bar.userData.noPick = true
    const ropeGrip = new THREE.Vector3(-1.66, 3.42, -52.6)
    const ropeDir = new THREE.Vector3(0, 9.65, -53).sub(ropeGrip)
    const haulRope = mesh(new THREE.CylinderGeometry(0.035, 0.035, ropeDir.length(), 6), mat(TX.wood), 0, 0, 0, g)
    haulRope.position.copy(ropeGrip).addScaledVector(ropeDir, 0.5)
    haulRope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ropeDir.clone().normalize())
    haulRope.userData.spot = 'wheelTurn'; haulRope.userData.landmark = 'starWheel'
    // the wheel-shelter where the red page waits, the axle lock, and the gear
    const shelter = mesh(new THREE.BoxGeometry(2.6, 2.2, 1.2), mat(TX.wood, { roughness: 0.85 }), -4.8, 3.3, -51.4, g)
    shelter.rotation.y = 0.4; shelter.userData.spot = 'pageChannelwoodRed'; shelter.userData.landmark = 'starWheel'
    cloudDeck(shelter, 'chanWheel') // the wood shelter dims as a bank crosses the terrace
    // #10702 — scout round 28: the bite's promise was invisible. The gear stood
    // BEHIND the shelter box (local z +0.65 — the far face from this camera), so
    // every pixel of it belonged to the page's dressed meshes: 0 exposed at all
    // eight turns, 387 only after the page was taken, and the game's own
    // gear-before-page solve order was impossible with a mouse. The needMsg has
    // always said "the shelter lid is shut" — so now it is: a hatch on a top
    // hinge that swings out when the wheel locks, and the gear rides to the
    // mouth's inner side (world az -50.7 — the side a thumb reaches, the same
    // law as the haul grip's -26), face to the player, stamped with the
    // five-spoke star the take message promises. Dressed and nearest at its own
    // pixels, it wins the ray the way #10159's law intends.
    const lidGeo = new THREE.BoxGeometry(2.4, 1.9, 0.12)
    lidGeo.translate(0, -0.95, 0) // the hinge is the mesh origin: the panel hangs from its top edge
    const lid = mesh(lidGeo, mat(TX.wood, { roughness: 0.8 }), 0, 1.0, -0.68, shelter)
    lid.userData.noPick = true; lid.userData.mech = 'chanLid'
    cloudDeck(lid, 'chanWheel')
    // #10727 — the hinge reads as hardware: an iron barrel along the hinge
    // axis and two straps crossing it on the panel face, so an open lid is a
    // lid ON a hinge, not a plank hanging in the air (the audit's pose-2 shot
    // showed a bare dark flap).
    const barrel = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 10), mat(TX.iron, { metalness: 0.3, roughness: 0.5 }), 0, 1.0, -0.68, shelter)
    barrel.rotation.z = Math.PI / 2; barrel.userData.noPick = true
    for (const sx of [-0.8, 0.8]) {
      const strap = mesh(new THREE.BoxGeometry(0.16, 0.5, 0.06), mat(TX.iron, { metalness: 0.3, roughness: 0.5 }), sx, -0.3, 0.09, lid)
      strap.userData.noPick = true
    }
    const gearMount = new THREE.Group()
    gearMount.position.set(-4.3669, 3.45, -52.43)
    gearMount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(4.3669, 0.15, -3.57).normalize())
    // #10698's readability cue rides the rebuild: the same larger radius, and
    // the warm emissive the pop-out loop flashes once the gear finishes scaling
    // up — now it flashes on a gear the player can actually see and click.
    // #10727 — the audit shot showed the offered gear as a black disc: brass at
    // metalness 0.6 with no env map goes black under the dusk light, and the
    // stamp wore the same brass so the five-spoke star had no contrast. The
    // body now keeps diffuse brass and the stamp a polished brighter one with
    // its own warm emissive floor (the mech raises it while the gear is offered).
    const gearChan = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 8), mat(TX.brass, { metalness: 0.3, roughness: 0.45 }), 0, 0, 0, gearMount)
    g.add(gearMount)
    gearChan.userData.mech = 'chanGear'; gearChan.userData.spot = 'gearChan'; gearChan.userData.landmark = 'starWheel'
    gearChan.material.emissive.setHex(0xffd27a); gearChan.material.emissiveIntensity = 0
    gearChan.scale.setScalar(0.001) // the chanGear mech swells it home on the bite
    gearChan.visible = false
    const stamp = mesh(starGeometry(5), mat(TX.brass, { metalness: 0.15, roughness: 0.4 }), 0, 0.135, 0, gearChan)
    stamp.material.emissive.setHex(0xffe6a8); stamp.material.emissiveIntensity = 0
    stamp.rotation.x = -Math.PI / 2 // lie on the face that looks out; the mech's spin turns it in its own plane
    stamp.scale.setScalar(0.72)
    stamp.userData.noPick = true
    const rail = mesh(new THREE.BoxGeometry(3.4, 0.18, 0.18), mat(TX.iron, { metalness: 0.55 }), 2.6, 2.55, -54.2, g)
    rail.userData.noPick = true
    const rope = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2), mat(TX.wood), 4.2, 3.4, -54.4, g); rope.userData.noPick = true
    tuft(g, -7.4, 2.26, -58, 1.1, 0x2f6a44); tuft(g, 6.8, 2.26, -59, 1, 0x2f6a44)
    boulder(g, TX.chand, -8.6, 2.9, -53.5, 1.2, 0.5); boulder(g, TX.chand, 7.6, 3.1, -57, 1.4, 1.2)
    // the stair up to the observatory, off the right of the terrace
    const stair = new THREE.Group()
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(1.8, 0.42, 1.1), mat(TX.stoneD), 7.6 + (i % 2) * 1.1, 2.5 + i * 0.42, -57.5 + Math.floor(i / 2) * 1.2, stair)
    stair.children[stair.children.length - 1].userData.spot = 'toChanObs'
    g.add(stair)
  },
  chanObs(g) {
    // camera at [0,5.2,-66] on the observatory ledge facing +z: the bronze
    // drum close ahead, its face wearing this save's three clue-stars; the
    // channelwood fog and sea sit below the lip behind and beside
    cloudDeck(terrainField(g, TX.chandG, 'chanObs'), 'chanObs')
    seaPlane(g, -0.5, SEA_EXTENT, 0.7)
    cloudLamp(g, 'chanObs')
    rocks(g, TX.chand, [[-6.2, 5.6, -62, 4, 4, 4, 0.4], [6.4, 5.2, -63, 4, 3.6, 4, -0.3], [-8.2, 4.2, -72, 5, 5, 5, 0.2], [8.4, 4.6, -74, 5, 4.4, 5, -0.2]])
    const drum = mesh(new THREE.CylinderGeometry(1.5, 1.7, 3.2, 14), mat(TX.brass, { metalness: 0.3, roughness: 0.55, emissive: 0x5f4715, emissiveIntensity: 0.35 }), 0, 6.4, -57, g)
    drum.userData.landmark = 'chanDome'; drum.userData.noPick = true
    const dome = mesh(new THREE.SphereGeometry(1.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(TX.brass, { metalness: 0.3, roughness: 0.55, emissive: 0x5f4715, emissiveIntensity: 0.35 }), 0, 8.0, -57, g)
    dome.userData.landmark = 'chanDome'; dome.userData.noPick = true
    mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.0, 8), mat(TX.brass, { metalness: 0.7 }), 0, 9.3, -57, g).userData.noPick = true
    // the three clue-stars, left / crown / right across the drum's face —
    // their points are the wheel's answer, worn bright as the original's sky
    const CSX = [-2.4, 0, 2.4], CSY = [10.4, 11.6, 10.4]
    for (let i = 0; i < WHEEL_RINGS; i++) {
      const st = mesh(starGeometry(WHEEL_POINTS[0]), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbcff6a, emissiveIntensity: 1.8, side: THREE.DoubleSide }), CSX[i], CSY[i], -54.0, g)
      st.scale.setScalar(1.0); st.userData.clueStar = i; st.userData.noPick = true
    }
    const plaque = mesh(new THREE.BoxGeometry(1.9, 0.5, 0.12), mat(TX.iron, { metalness: 0.5 }), 0, 5.32, -54.7, g)
    plaque.userData.spot = 'starDrum'
    mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 14), mat(TX.brass, { metalness: 0.7 }), 2.4, 5.6, -56.1, g).rotation.x = 1.2
    for (const [rx, rz] of [[-3.4, 0.5], [3.6, -0.4]]) mesh(new THREE.BoxGeometry(2.2, 0.5, 1.6), mat(TX.stoneD), rx, 4.65, -63.5 + rz, g).userData.noPick = true
    // the ledge balustrade follows the ground where it stands
    for (let k = 0; k < 10; k++) { const a = k * (Math.PI / 9) + Math.PI / 2; const px = Math.sin(a) * 9.5, pz = -66 + Math.cos(a) * 9.5; mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), mat(TX.grey), px, groundHeight(px, pz, 'chanObs') + 0.45, pz, g).userData.noPick = true }
    tuft(g, -5.2, 4.46, -68, 1.2, 0x2f6a44); tuft(g, 5.6, 4.46, -66, 1, 0x2f6a44)
    boulder(g, TX.chand, -4.4, 4.9, -70, 1.1, 0.7); boulder(g, TX.chand, 4.8, 5.1, -71, 1.3, 1.2)
  },
}

export function buildWorld(ids) {
  const root = new THREE.Group()
  const hot = []
  const anim = []
  const mech = []
  ids.forEach((id, idx) => {
    const g = new THREE.Group()
    g.position.x = idx * GAP
    // #round-17 scout — tag the dome with its node: the ride darkens the
    // silo's sky and only the silo's sky (GAP keeps the domes apart, but a
    // bare `userData.sky` traverse would grab whichever dome came first).
    skyDome(g, idSky(id)).userData.skyOf = id
    if (BUILDERS[id]) BUILDERS[id](g)
    dressSea(g, id, anim)
    dressStorm(g, id, anim)
    const cam = NODES[id].pos
    for (const sp of NODES[id].spots) {
      if (sp.act === 'takePage') {
        const a = THREE.MathUtils.degToRad(sp.yaw)
        const q = mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshStandardMaterial({ map: sp.page.startsWith('red') ? TX.pageR : TX.pageB, side: THREE.DoubleSide, emissive: 0x120505 }), cam[0] + Math.sin(a) * 7, cam[1] - 0.6, cam[2] + Math.cos(a) * 7, g)
        q.userData.spot = sp.id
        q.rotation.y = a
      }
      if (sp.act === 'takeMatch') {
        const a = THREE.MathUtils.degToRad(sp.yaw)
        const q = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.36), new THREE.MeshStandardMaterial({ color: 0xb85a30, roughness: 0.8 }), cam[0] + Math.sin(a) * 6, 1.2, cam[2] + Math.cos(a) * 6, g)
        q.userData.spot = sp.id
      }
    }
    // Scout round 15 (#9859) — point-and-click is the 1993 contract: every
    // spot answers the mouse where it sits on screen, not only the ones the
    // builder dressed with a mesh of its own. Travel steps (the dock's beach
    // path, the landing stairs) and look-ands (the open sea) wore no pickable
    // geometry — the keyboard/pad cone reached them, the mouse did not. Each
    // bare spot now wears an invisible pick plane 12 units out — behind every
    // dressed mesh, so a stele, door or book still wins the ray in front of
    // it — sized to the spot's own w/h cone.
    const tagged = new Set()
    g.traverse((o) => { if (o.userData.spot) tagged.add(o.userData.spot) })
    for (const sp of NODES[id].spots) {
      if (tagged.has(sp.id)) continue
      barePlane(g, sp, cam)
    }
    root.add(g)
    g.traverse((o) => {
      if (o.isMesh) {
        const env = o.userData.sky || (o.material && o.material.side === THREE.BackSide) || o.geometry.type === 'PlaneGeometry' || o.geometry.type === 'CircleGeometry'
        o.castShadow = !env
        o.receiveShadow = !o.userData.sky
      }
      if (o.userData.spot) hot.push({ mesh: o, id: o.userData.spot, node: id })
      if (o.userData.mech) mech.push({ kind: o.userData.mech, o, x0: o.position.x, y0: o.position.y, z0: o.position.z })
      if (o.userData.spin) anim.push({ o, f: (t) => { o.rotation.z = t * o.userData.spin } })
      if (o.userData.spinY) anim.push({ o, f: (t) => { o.rotation.y = t * o.userData.spinY } })
      // #8687 item 1 — the flicker law carries child lights: the lantern's
      // warm wash rides the glass's own k (one beat, one source), so the
      // surface under every lantern breathes with it. A light tagged flicker
      // itself (no material) still takes the harsh law at the isLight branch.
      if (o.userData.flicker) anim.push({ o, f: (t) => { const k = 0.55 + 0.4 * Math.abs(Math.sin(t * 3.7)); o.material && (o.material.opacity = k); for (const c of o.children) if (c.isLight) c.intensity = (c.userData.washBase ?? 1) * k } })
      // #8681 — the wind reaches the frame: tagged crowns and tufts lean on
      // their own hashed beat under a slow gust envelope (the island's
      // threshold used to be a dead photograph — trees still while the wind
      // ambience played).
      if (o.userData.sway) anim.push({ o, f: (t) => { const s = o.userData.sway; o.rotation.z = s.base + s.amp * (0.6 + 0.4 * Math.sin(t * 0.37 + s.ph)) * Math.sin(t * s.hz + s.ph) } })
      // #8687 item 3 — the palm's witness: the illusion hides inside the left
      // cliff, out of the arrival frame, so the cliff face the trunk hides
      // behind shimmers on the fronds' own 3.7 Hz beat — cold green, barely
      // there, the tell the frame can see when the spot promises the flicker.
      if (o.userData.shimmer != null) anim.push({ o, f: (t) => { o.material.opacity = 0.03 + 0.09 * Math.abs(Math.sin(t * 3.7 + o.userData.shimmer)) } })
      // #10243 — the light's flicker is base-relative: the hearth and the
      // Spectator glow keep their absolute 6±6 beat (flickerBase defaults to
      // 6, amp to 1 — the same formula), but a light that declares its seat
      // flickers around IT, so the cabin's candle pool breathes without ever
      // blowing the room back out (#8774).
      if (o.isLight && o.userData.flicker) anim.push({ o, f: (t) => { const b = o.userData.flickerBase ?? 6; const a = o.userData.flickerAmp ?? 1; o.intensity = b * (1 + a * ((4 / 6) * Math.sin(t * 9.1) + (2 / 6) * Math.sin(t * 23.3))) } })
      if (o.userData.fall) anim.push({ o, f: (t) => { if (o.material.map) { o.material.map.offset.y = (t * 0.8) % 1 } } })
      if (o.userData.twinkle) anim.push({ o, f: (t) => { o.material.size = 0.1 + 0.06 * Math.sin(t * 2.1) } })
    if (o.userData.twinkleStar != null) anim.push({ o, f: (t) => { o.material.emissiveIntensity = 1.5 + 0.55 * Math.sin(t * 1.35 + o.userData.twinkleStar * 1.7) } })
      if (o.userData.steam) anim.push({ o, f: (t) => { const p = ventPuff(t, o.userData.steamKey || 'default'); o.position.y = 0.4 + ((t * 0.7) % 1) * 2 * (0.3 + 0.7 * p); o.material.opacity = 0.15 + 0.45 * p } })
      // #838 item 13 — the forge breathes: lamps pulse on the pure law, near
      // brass takes the hot bounce, sparks ride the pool, vents puff in cadence.
      // #10326 item 3 — forgeGain lets a lamp sit outside the drum wall (the
      // furnace mouth) and still breathe on the pure law at its own strength
      if (o.isLight && o.userData.forge) anim.push({ o, f: (t) => { o.intensity = FORGE.lamp * forgeBreath(t) * (o.userData.forgeGain || 1) } })
      if (o.isLight && o.userData.cloud) anim.push({ o, f: (t) => { o.intensity = CLOUD.lamp * cloudBounce(t, o.userData.cloud) } })
      if (o.userData.cloudDeck) anim.push({ o, f: (t) => { const l = deckLight(t, o.position.x, o.position.z, o.userData.cloudDeck); o.material.color.copy(o.userData.cloudBase).multiplyScalar(l) } })
      // #838 item 15 — the harbour lives: gulls wheel on the stone.js ring,
      // wash foam floods the floating hull's flank on the swell-vs-heave law.
      // #838 item 16 — the wheeling law depends on which sky the bird wears:
      // the harbour ring (stone.js) or the bay ring (isle.js).
      if (o.userData.gull) anim.push({ o, f: (t) => { const law = ISLE_VIEWS.includes(o.userData.gull) ? isleGulls : gullsAt; const b = law(t, o.userData.gull)[o.userData.gullIndex]; if (!b) return; o.position.set(b.x, b.y, b.z); o.rotation.y = b.yaw; if (o.children[1]) o.children[1].rotation.z = (b.flap - 0.5) * 1.3; if (o.children[2]) o.children[2].rotation.z = (0.5 - b.flap) * 1.3 } })
      // #838 item 16 — the island lives: the swell laps the pier foot (each
      // disc reads the law at its own arrival across the pier) and the tower
      // dial breathes the shared law the skyline wears.
      if (o.userData.pierWashSeat != null) anim.push({ o, f: (t) => { o.material.opacity = 0.04 + 0.5 * pierWash(t - (o.userData.pierWashSeat - 30) * 0.18, 'dock') } })
      // QA art pass (#5056) — reflections breathe with the water they lie on
      if (o.userData.smear) anim.push({ o, f: (t) => { const v = o.userData.smear; o.material.opacity = o.userData.smearBase * (0.72 + 0.28 * Math.sin(t * 0.9 + o.userData.smearPh)); o.position.x = o.userData.smearX + seaSwell(o.userData.smearX, o.position.z, t, v) * 3 } })
      if (o.userData.dial) anim.push({ o, f: (t) => { o.material.opacity = dialBreath(t) } })
      if (o.userData.wash) anim.push({ o, f: (t) => { o.material.opacity = 0.06 + 0.55 * hullWash(t, o.userData.wash) * (o.userData.washSeat || 1) } })
      if (o.userData.forgeBounce) anim.push({ o, f: (t) => { const b = forgeBreath(t) * (o.userData.bounceGain ?? 1); o.material.emissive.setRGB(FORGE.bounce[0] * b, FORGE.bounce[1] * b, FORGE.bounce[2] * b) } })
      if (o.userData.sparks) anim.push({ o, f: (t) => {
        const sp = forgeSparks(o.geometry.attributes.position.count, t, o.userData.sparks)
        const pa = o.geometry.attributes.position
        let lum = 0
        for (let i = 0; i < sp.length; i++) { pa.setXYZ(i, sp[i].x, 0.6 + sp[i].y, sp[i].z); lum += sp[i].life }
        pa.needsUpdate = true
        o.material.opacity = 0.35 + 0.55 * (lum / Math.max(1, sp.length))
      } })
    })
    hot.push(...[])
  })
  hot.forEach((h) => { const o = h.mesh; if (!o.userData.noPick) o.userData.spot = h.id })
  return { root, hot, anim, mech }
}

function idSky(id) {
  // #8500 — the island is one sky family: every island view wears the dusk.
  const ext = ['dock', 'cliffPath', 'beach', 'landing', 'stairTop']
  if (ext.includes(id)) return 'dusk'
  if (id === 'towerTop' || id === 'rocketSilo') return id === 'rocketSilo' ? 'silo' : 'day'
  if (id === 'dniDocks') return 'dni'
  if (id === 'selenitic' || id === 'selSound' || id === 'selThrone' || id === 'selGate' || id === 'selTop') return 'selenitic'
  if (id === 'stoneship' || id === 'stoneDeck' || id === 'stoneObservatory') return 'stoneship'
  if (id === 'mechanical' || id === 'mechWalk' || id === 'mechCar' || id === 'mechTop' || id === 'mechRoom') return 'mechanical'
  if (id === 'channelwood' || id === 'chanChannels' || id === 'chanWheel' || id === 'chanObs') return 'channelwood'
  return 'interior'
}

const FOG = {
  dusk: { color: 0x38263e, near: 55, far: 640 },
  day: { color: 0xa8bed8, near: 80, far: 820 },
  interior: { color: 0x14100b, near: 5, far: 44 },
  selenitic: { color: 0x123a2a, near: 42, far: 520 },
  stoneship: { color: 0x6c7482, near: 36, far: 400 },
  mechanical: { color: 0x59301a, near: 42, far: 460 },
  channelwood: { color: 0x265256, near: 36, far: 400 },
  // the shaft keeps dusk's hue but swallows light: no horizon wash on the pad
  silo: { color: 0x241a28, near: 12, far: 150 },
  // D'ni: the green-black haze of the deep — close fog, the city's glow the
  // only far light
  dni: { color: 0x061408, near: 26, far: 300 },
}

const SUNSET = {
  dusk: { color: 0xffb07a, i: 1.9 },
  day: { color: 0xffe8c8, i: 2.4 },
  interior: { color: 0x8a7a68, i: 0.5 },
  selenitic: { color: 0xbfe8cc, i: 0.75 },
  stoneship: { color: 0xdfe4ea, i: 1.05 },
  mechanical: { color: 0xffb060, i: 1.35 },
  channelwood: { color: 0xcfeee6, i: 1.05 },
  silo: { color: 0x9a86a0, i: 0.55 },
  dni: { color: 0x9fe8b8, i: 0.5 },
}

export function atmosphere(id) {
  const s = idSky(id)
  return { fog: FOG[s], sun: SUNSET[s] }
}
