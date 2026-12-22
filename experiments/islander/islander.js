// NELL — the last dry letter. An island postwoman in Tidebell clay.
// A little mustard triangle leaning into the wind, a pale letter as the focal point.
// One walk (brisk, into the wind, the letter steady) and one idle (she spots a
// raindrop and her free hand becomes a little roof over the envelope).
// All colour is baked into Kit geometry vertices; one standard lit material.
import * as THREE from 'three'
import { Kit } from '../../src/games/Tidebell/kit.js'

// palette — warm ochre clay, petrol accents, cream + vermilion focal
const OCHRE = 0xd29e33, OCHRE_TOP = 0xddab41, HAT = 0xa87c22, HAT_DARK = 0x96691c
const PETROL = 0x2f6e6b, PETROL_DARK = 0x27595a, STRAP = 0x26595a
const CREAM = 0xf6eed7, VERMILION = 0xd0492a, VERMILION_DARK = 0xa83a20
const SKIN = 0xefbe96, CHEEK = 0xe59e74, EYE = 0x2b2320, SILVER = 0xe0dcd2
const BOOT = 0x3c2a20, TROUSER = 0x4e3b33

const TAU = Math.PI * 2
const LEG_X = 0.075            // sole pivots sit under a stationary root
const LEAN_WALK = 0.16, LEAN_IDLE = 0.05   // forward lean from the ankles
const ARM_L_BASE = [-0.28, 0, 0.12]        // free hand hangs with air off the coat
const ARM_L_ROOF = [-0.97, 0, -0.62]       // …swept into a little roof over the letter

const mesh = (kit) => new THREE.Mesh(kit.geo(), MAT)
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 })

// the one walk: sole offsets local to a fixed root. Stance is 56% of the cycle,
// the sole travels backwards at pier speed (−0.8 u/s) with zero world slip;
// recovery lifts 0.095 and rolls the boot. Never drag a grounded boot.
function step(t, offset) {
  const p = (t + offset) % 1
  const u = Math.max(0, (p - 0.56) / 0.44)
  const lift = Math.sin(Math.PI * u) ** 2
  return {
    z: 0.224 - 0.8 * p + 0.8 * u * u * (3 - 2 * u),
    y: 0.095 * lift,
    pitch: 0.27 * lift * Math.cos(Math.PI * u),
  }
}
const REST = { z: 0, y: 0, pitch: 0 }
const ease = (a, b, p) => { const u = Math.max(0, Math.min(1, (p - a) / (b - a))); return u * u * (3 - 2 * u) }

function leg(side) {
  const g = new THREE.Group()
  g.position.x = side * LEG_X
  const k = new Kit()
  k.cyl(TROUSER, [0, 0.21, 0], 0.055, 0.065, 0.3, { d: 10, j: 0.03 })          // stub, hidden by the cape
  k.box(BOOT, [0, 0.042, 0.028], [0.1, 0.084, 0.185], { b: 0.16, j: 0.035 })  // boot, sole on y=0
  g.add(mesh(k))
  return g
}

function build() {
  const root = new THREE.Group()

  const legL = leg(1), legR = leg(-1)
  root.add(legL, legR)

  // body pivots at the ground: the lean comes from the ankles
  const body = new THREE.Group()
  root.add(body)

  // the cape — the triangle. Faceted, hand-lumped, hem flared and z-flattened.
  const capeK = new Kit()
  capeK.lathe(OCHRE, [0, 0, 0], [
    [0.05, 0.96], [0.085, 0.87], [0.13, 0.72], [0.19, 0.55], [0.27, 0.38], [0.34, 0.24],
  ], { d: 9, flat: true, j: 0.018, top: OCHRE_TOP, r: [0.03, 0, 0], s: [1, 1, 0.78] })
  capeK.ball(OCHRE, [0, 0.925, -0.1], 0.085, { d: 10, s: [1, 0.8, 1], j: 0.03 })   // bundled hood at the nape
  capeK.cyl(HAT_DARK, [0, 0.95, 0.012], 0.075, 0.065, 0.05, { d: 10 })             // rolled collar
  capeK.box(STRAP, [0.075, 0.71, 0.13], [0.03, 0.54, 0.014], { r: [-0.35, 0, 0.75], j: 0.015 }) // satchel strap
  body.add(mesh(capeK))

  // the heavy petrol satchel, low on one hip — it trails the body by 90 ms
  const satchel = new THREE.Group()
  satchel.position.set(0.27, 0.52, 0.05)
  const bagK = new Kit()
  bagK.box(PETROL, [0.05, -0.155, 0.02], [0.165, 0.14, 0.1], { b: 0.16, j: 0.045 })
  bagK.box(PETROL_DARK, [0.05, -0.1, 0.026], [0.17, 0.06, 0.105], { b: 0.14, j: 0.03 }) // flap
  bagK.box(SILVER, [0.05, -0.128, 0.078], [0.03, 0.026, 0.012], { b: 0.1 })            // clasp
  const bag = mesh(bagK)
  bag.rotation.z = 0.05 // rest hang
  satchel.add(bag)
  body.add(satchel)

  // head — rounded cheeks, sparse dark eyes, determined chin, swept silver
  // tuft under a tilted sou'wester. The hat is baked tilted; the group acts.
  const head = new THREE.Group()
  head.position.set(0, 0.925, 0.015)
  const headK = new Kit()
  const HR = [-0.06, 0, -0.11] // the tilt, about the neck
  headK.ball(SKIN, [0, 0.105, 0.02], 0.135, { d: 14, s: [0.96, 1.02, 0.98], j: 0.012 })
  headK.ball(CHEEK, [0.062, 0.055, 0.1], 0.047, { d: 10, s: [1, 0.85, 0.8] })
  headK.ball(CHEEK, [-0.062, 0.055, 0.1], 0.047, { d: 10, s: [1, 0.85, 0.8] })
  headK.ball(SKIN, [0, 0.025, 0.105], 0.042, { d: 10, s: [0.9, 0.8, 0.9] })   // chin
  headK.ball(0xe8ae84, [0, 0.085, 0.135], 0.024, { d: 8, s: [0.85, 1, 1.1] }) // nose
  headK.ball(EYE, [0.05, 0.12, 0.115], 0.016, { d: 8, s: [1, 1.15, 0.7] })
  headK.ball(EYE, [-0.05, 0.12, 0.115], 0.016, { d: 8, s: [1, 1.15, 0.7] })
  headK.ball(SILVER, [0.04, 0.055, -0.11], 0.045, { d: 9, s: [0.75, 0.55, 1.25], r: [0, 0, -0.5] })
  headK.ball(SILVER, [-0.038, 0.075, -0.115], 0.04, { d: 9, s: [0.7, 0.5, 1.2], r: [0, 0, 0.5] })
  headK.ball(SILVER, [0.02, 0.13, -0.115], 0.03, { d: 8, s: [1, 0.6, 1] })
  headK.cyl(HAT_DARK, [0.012, 0.165, -0.02], 0.19, 0.19, 0.02, { d: 14, s: [1, 1, 1.22], j: 0.02, r: HR }) // brim, longer at the back
  headK.ball(HAT, [0.005, 0.205, -0.005], 0.125, { d: 12, s: [1, 0.68, 1.05], j: 0.02, r: HR })            // crown
  headK.cyl(0x8f6a1e, [0.008, 0.178, -0.008], 0.128, 0.128, 0.035, { d: 12, r: HR })                       // band
  head.add(mesh(headK))
  body.add(head)

  // left arm — the free hand. Hangs with air between mitten and coat; in the
  // idle it follows late and sweeps into a little roof over the envelope.
  const armL = new THREE.Group()
  armL.position.set(0.15, 0.85, 0.01)
  const armLK = new Kit()
  armLK.ball(OCHRE, [0, 0.012, 0.005], 0.062, { d: 10 }) // shoulder cap, merged into the cape
  armLK.cyl(OCHRE, [0, -0.095, 0.005], 0.05, 0.056, 0.19, { d: 10, j: 0.02 })
  armLK.ball(PETROL, [0.008, -0.225, 0.015], 0.06, { d: 10, s: [0.9, 1.05, 0.95], j: 0.025 })
  armL.add(mesh(armLK))
  body.add(armL)

  // right arm — the letter arm. Steady in every mode: the letter stays steady.
  // Sleeve and mitten are built along the reach vector to the envelope's
  // lower end; the mitten half-buried in the corner reads as the grip.
  const armR = new THREE.Group()
  armR.position.set(-0.165, 0.85, 0.01)
  const armRK = new Kit()
  armRK.ball(OCHRE, [0, 0.012, 0.005], 0.062, { d: 10 }) // shoulder cap, merged into the cape
  armRK.cyl(OCHRE, [-0.003, -0.099, 0.048], 0.048, 0.054, 0.22, { d: 10, j: 0.02, r: [-0.449, 0, -0.031] })
  armRK.ball(PETROL, [-0.009, -0.251, 0.121], 0.06, { d: 10, s: [0.95, 1, 0.9], j: 0.025 })
  armR.add(mesh(armRK))
  body.add(armR)

  // the cream envelope, held diagonally against the chest, oversized vermilion
  // seal facing the three-quarter view
  const env = new THREE.Group()
  env.position.set(0.105, -0.25, 0.16)
  env.rotation.set(-0.1, 0.2, 0.42)
  const envK = new Kit()
  envK.box(CREAM, [0, 0, 0], [0.215, 0.14, 0.018], { b: 0.06, j: 0.01 })
  envK.cyl(VERMILION, [0.02, 0.005, 0.013], 0.055, 0.055, 0.016, { d: 16, r: [Math.PI / 2, 0, 0] })
  envK.cyl(VERMILION_DARK, [0.02, 0.005, 0.022], 0.022, 0.022, 0.008, { d: 10, r: [Math.PI / 2, 0, 0] })
  env.add(mesh(envK))
  armR.add(env)

  // pose updates children absolutely from elapsed seconds — seekable, no
  // accumulation. 'idle' loops every 4 s; 'walk' every 1 s, two steps in place.
  function pose(t, mode) {
    const walk = mode === 'walk'
    const p = walk ? t % 1 : t % 4

    // sole offsets under the stationary root, independent of the torso
    const L = walk ? step(t, 0) : REST
    const R = walk ? step(t, 0.5) : REST
    legL.position.set(LEG_X, L.y, L.z)
    legL.rotation.x = L.pitch
    legR.position.set(-LEG_X, R.y, R.z)
    legR.rotation.x = R.pitch

    // lean from the ankles, weight transfer, dip at contact
    body.rotation.x = walk ? LEAN_WALK : LEAN_IDLE
    body.rotation.z = walk ? -0.033 * Math.sin(TAU * t) : 0
    body.position.y = walk ? -0.018 * Math.cos(2 * TAU * (t - 0.03)) : 0.009 * Math.sin(TAU * p / 4)

    // the bag trails the body by 90 ms
    satchel.rotation.z = walk ? 0.15 * Math.sin(TAU * (t - 0.09)) : 0

    // the idle acts: breathe until 0.82, eyes and chin flick up by 1.04, the
    // free hand follows late into a roof between 1.09 and 1.38, look down to
    // check the seal by 1.60, hold the silhouette until 2.48, relax by 3.48
    const glance = walk ? 0 : ease(0.82, 1.04, p) - ease(1.32, 1.6, p)
    const guard = walk ? 0 : ease(1.09, 1.38, p) - ease(2.48, 3.48, p)
    const look = walk ? 0 : ease(1.32, 1.6, p) - ease(2.48, 3.48, p)
    head.rotation.x = -0.1 * glance + 0.2 * look
    armL.rotation.x = ARM_L_BASE[0] + guard * (ARM_L_ROOF[0] - ARM_L_BASE[0])
    armL.rotation.z = ARM_L_BASE[2] + guard * (ARM_L_ROOF[2] - ARM_L_BASE[2])
  }

  return { root, pose }
}

export function makeIslander() {
  return build()
}
