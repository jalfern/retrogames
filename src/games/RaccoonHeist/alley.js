// The title-screen alley — the reference frame rebuilt in 3D and slowly orbiting.
//
// Cardboard box with a raccoon peeking out, a second one mid-sneak, a dumpster, a
// sodium-lit window, chain-link, puddles throwing cyan glare, rain. It is a real
// scene with real lights rather than a background image, for two reasons: it proves
// the palette and the lighting rig that every level will use, and it gives the attract
// screen something to *animate* (rain, shimmer, tail sway) for free.
//
// Two conventions here that the level builder reuses:
//   - Tiling lives in the geometry (`tileBox` / `tilePlane`), never in material.repeat,
//     so a 3 m shed and a 12 m facade share one wall material — and one texture upload.
//   - Only the moon casts shadows. Point lights that cast shadows cost a cube shadow
//     pass each, and on a phone that is the difference between 60fps and a warm pocket.
//
// Later levels build their own geometry from the grid in levels.js; this module is
// attract-only.

import * as THREE from 'three'
import {
    PAL, makeTex, propMat, tileBox, tilePlane, rng, makeRaccoon, animRaccoon, makeSky,
    makeCardboardBox, makeDumpster, makeTrashCan, makeTrashBag, makeCrate, makePallet,
    makeLamppost, makeBush, makePuddle, makeFence, makeWindow, makeFireEscape, makeAC,
    makeHydrant, makeAwning, makeRooftopGear, makeMoon, makeWashingLine, makeCityRing,
} from './art.js'

// Rain is a square point sprite, so the streak has to be drawn inside a square canvas.
// Drawing it 8x32 and letting the sprite stretch it is how you get falling churros.
/**
 * @param {object} o { seed, rain (count), w, d }
 * @returns {{group:THREE.Group, animate:(dt:number,t:number)=>void, sneaker:THREE.Group}}
 */
export function makeAlley(o = {}) {
    const seed = o.seed ?? 11
    const R = rng(seed)
    const W = o.w ?? 22
    const D = o.d ?? 18
    const group = new THREE.Group()
    const flicker = []
    const spin = []

    // ---- ground -------------------------------------------------------------
    const groundGeo = tilePlane(new THREE.PlaneGeometry(W, D), W, D, 2.2)
    const ground = new THREE.Mesh(groundGeo, propMat('asphalt'))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    group.add(ground)

    // puddles: additive glare, wobbled in animate()
    const puddles = []
    for (let i = 0; i < 8; i++) {
        const p = makePuddle(0.5 + R() * 1.6, (seed + i * 7) | 0)
        p.position.set((R() - 0.5) * (W - 4), 0.012, (R() - 0.5) * (D - 4))
        p.userData.base = 0.10 + R() * 0.12
        puddles.push(p)
        group.add(p)
    }

    // ---- buildings ----------------------------------------------------------
    const wall = (w, h, d, kind, x, y, z, tile = [2, 1.4]) => {
        const geo = tileBox(new THREE.BoxGeometry(w, h, d), [w, h, d], tile)
        const b = new THREE.Mesh(geo, propMat(kind))
        b.position.set(x, y, z)
        b.castShadow = true; b.receiveShadow = true
        group.add(b)
        return b
    }

    // Right-hand brick face (x = 2.1 is the surface). The warm anchor of the frame.
    wall(9, 12, 9, 'brick', 6.6, 6, -1)
    const winA = makeWindow(1.5, 1.8, 1.3)
    winA.position.set(2.18, 4.6, -2.2)
    winA.rotation.y = -Math.PI / 2
    group.add(winA); flicker.push(winA.userData.pane)

    const winB = makeWindow(1.2, 1.4, 0.35)
    winB.position.set(2.18, 8.0, 1.6)
    winB.rotation.y = -Math.PI / 2
    group.add(winB)

    const winC = makeWindow(1.4, 1.6, 0.7)
    winA.castShadow = true
    winC.position.set(2.18, 8.4, -4.6)
    winC.rotation.y = -Math.PI / 2
    group.add(winC)

    // Back shopfront, so the alley reads as a street rather than a void (z = -6.1 face)
    wall(13, 8, 3, 'stucco', -3.5, 4, -7.6)
    const awn = makeAwning(3.4); awn.position.set(-5.0, 3.1, -5.9); group.add(awn)
    const door = new THREE.Mesh(tileBox(new THREE.BoxGeometry(1.3, 2.4, 0.14), [1.3, 2.4, 0.14], [1, 1]), propMat('wood'))
    door.position.set(-5.0, 1.2, -6.03); door.castShadow = true
    group.add(door)
    const doorGlow = new THREE.PointLight(0xffb45c, 22, 9, 2)
    doorGlow.position.set(-5.0, 2.9, -5.2)
    group.add(doorGlow); flicker.push(doorGlow)
    const winD = makeWindow(1.2, 1.2, 0.5); winD.position.set(-1.4, 3.4, -6.02); group.add(winD)

    // #7316 gap 4: the lit windows were lone flat quads — an amber rectangle
    // pinned to a wall with no light in the air around it. One additive halo quad
    // per lit room, on the room's own facing, gives the glow a falloff; the wall
    // wash stays the point lights' job, and the flicker contract (userData.pane)
    // is untouched.
    const haloMat = new THREE.MeshBasicMaterial({
        map: makeTex('glow'), color: PAL.amber, transparent: true, opacity: 0.4,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    })
    for (const [x, y, z, s, ry] of [
        [2.05, 4.6, -2.2, 2.6, -Math.PI / 2],   // winA — the bright one on the brick face
        [2.05, 8.4, -4.6, 2.0, -Math.PI / 2],   // winC
        [-1.4, 3.4, -5.95, 2.2, 0],             // winD on the shopfront
        [-6.4, 2.9, -1.4, 2.0, 0],              // winE on the low building's south face
    ]) {
        const h = new THREE.Mesh(new THREE.PlaneGeometry(s, s), haloMat)
        h.position.set(x, y, z)
        h.rotation.y = ry
        group.add(h)
    }

    // Fire escape silhouette on the brick face (its deck runs out along -X)
    const fe = makeFireEscape(3)
    fe.position.set(2.12, 0, 2.6); fe.rotation.y = -Math.PI / 2
    group.add(fe)

    // Low building far left, so the skyline has a second step
    wall(6, 5, 5, 'stucco', -8.4, 2.5, -4)
    const gear = makeRooftopGear(4, 4, seed + 3); gear.position.set(-8.4, 5, -4); group.add(gear)

    // #8442 item 4: a lit window on the low building's south face. The attract
    // frame's left third was one bar and a small window over black ground; this
    // pane plus its halo (above) gives the void a mid-band warm anchor at the
    // shopfront's own height, so the lit-rhythm continues round the corner.
    const winE = makeWindow(1.2, 1.4, 0.6); winE.position.set(-6.4, 2.9, -1.45); group.add(winE)

    const ac = makeAC(); ac.position.set(2.05, 6.4, -5.6); ac.rotation.y = -Math.PI / 2; group.add(ac); spin.push(ac.userData.fan)

    // Posters papered on the brick: readable text for free, and a hint of the fiction
    for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshStandardMaterial({ map: makeTex('poster'), roughness: 1, transparent: true }))
        p.position.set(2.17, 1.5, -4.6 + i * 1.35)
        p.rotation.y = -Math.PI / 2
        p.rotation.z = (R() - 0.5) * 0.22
        group.add(p)
    }

    // ---- the mess -----------------------------------------------------------
    const put = (g, x, z, ry = 0) => { g.position.x += x; g.position.z += z; g.rotation.y += ry; group.add(g); return g }
    const boxHero = put(makeCardboardBox(1.25, seed), -1.9, 1.0, 0.4)
    put(makeDumpster(seed), 0.2, 4.4, -0.25)
    put(makeTrashCan(1), -3.4, 2.6, 0.3)
    put(makeTrashCan(2), 2.4, 5.8, 1.1).rotation.z = 0.55
    put(makeTrashBag(seed), -3.8, 4.2)
    put(makeTrashBag(seed + 5), 4.2, 3.2)
    put(makeCrate(0.95), -5.0, -0.4, 0.2)
    put(makeCrate(0.7), -4.9, 0.9, -0.4)
    put(makePallet(), -6.2, -2.2, 0.1)
    put(makeHydrant(), -6.8, 4.6)
    put(makeBush(1.1), -7.4, 0.4)
    put(makeBush(0.8), -5.6, 6.2)
    const fence = makeFence(6); fence.position.set(5.2, 0, 6.4); fence.rotation.y = Math.PI / 2; group.add(fence)

    // laundry strung from the fire escape to the lamp: someone lives here
    const line = makeWashingLine([2.0, 7.4, 3.6], [3.6, 4.6, 6.2], seed + 9)
    group.add(line)

    const lamp = makeLamppost(); lamp.position.set(3.4, 0, 6.2); group.add(lamp)
    const lampLight = new THREE.PointLight(PAL.sodium, 90, 18, 2)
    lampLight.position.set(3.4 + 0.58, 4.3, 6.2)
    lampLight.castShadow = false            // one shadow caster only; see index.jsx
    group.add(lampLight); flicker.push(lampLight)

    // #8442 item 4: the second lamp, left kerb. A street carries its warm anchor
    // on both sides; the right-hand lamp gave the frame one pool and left the
    // left third one bar over black asphalt. This one drags sodium across the
    // wet ground at the frame's left edge and picks the hydrant and the bushes
    // out of the void, so the foreground reads as a street instead of a gap.
    const lampL = makeLamppost(); lampL.position.set(-6.3, 0, 3.3); group.add(lampL)
    const lampLLight = new THREE.PointLight(PAL.sodium, 70, 16, 2)
    lampLLight.position.set(-6.3 + 0.58, 4.3, 3.3)
    lampLLight.castShadow = false
    group.add(lampLLight); flicker.push(lampLLight)

    // The warm spill from the lit window, onto the wet ground. This light is the reason
    // the reference frame feels warm on one side and cold on the other.
    const winLight = new THREE.PointLight(PAL.amber, 55, 13, 2)
    winLight.position.set(1.2, 4.5, -2.2)
    group.add(winLight); flicker.push(winLight)

    // #10975 gap 1: the left half of the frame was a near-black void. The back and
    // left stucco masses face away from every warm light, and the moon's grazing
    // incidence on them is what ACES' toe eats first — so the dark half gets its own
    // night-light model, the way art.js models a night: a cool moon wash from the
    // front-left that rakes the shopfront's south face so stucco grain, window
    // frames and the drainpipe keep silhouette in the dark half, and a low amber
    // bounce at the left lamp's pool so the facade base lifts off the asphalt
    // instead of merging with it. Attract-only (the alley group is hidden under a
    // job). The moon wash's 17-unit cutoff is measured, not guessed: it stops just
    // short of the brick mass mid-frame, so the warm sodium anchor keeps winning
    // the right half while the dark half only stops being a hole.
    const rimL = new THREE.PointLight(0x9cc4f0, 2200, 17, 2)
    rimL.position.set(-9.5, 4.9, 5.2)
    rimL.castShadow = false
    group.add(rimL)
    const bounceL = new THREE.PointLight(0x8a6a4e, 18, 6.5, 2)
    bounceL.position.set(-6.4, 0.6, 2.2)
    bounceL.castShadow = false
    group.add(bounceL)
    // Facade grain for the dark half: a drainpipe and one ledge stand proud of the
    // back shopfront, so the rim wash gives them edges and the mass has silhouette
    // even where the wash is thinnest. No new texture — the stucco's own grain.
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.6, 6), propMat('metal'))
    pipe.position.set(-2.6, 3.8, -5.95)
    group.add(pipe)
    const ledge = new THREE.Mesh(tileBox(new THREE.BoxGeometry(4.6, 0.16, 0.5), [4.6, 0.16, 0.5], [1, 1]), propMat('stucco'))
    ledge.position.set(-4.2, 4.4, -5.85)
    group.add(ledge)

    // ---- sky / rain / motes -------------------------------------------------
    const sky = makeSky(seed)
    group.add(sky)

    // The city past the block (#7316 gap 4): the orbit camera used to see the
    // rooftops end in flat black. A fog-wrapped ring of lit towers plus a horizon
    // haze band gives the frame a mid-band — the town carries on, the way a real
    // night does. Seeded off the alley seed but on its own stream, so the diorama
    // layout never moves.
    group.add(makeCityRing(seed + 21, { rIn: 20, rOut: 56, n: 34 }))

    // Rain as LineSegments, not Points: a point sprite is always square, and a square
    // raindrop reads as snow. Two verts per drop, dropped and recycled on CPU — at
    // ~700 drops that is 1400 float writes a frame, which is nothing.
    const rainN = o.rain ?? 700
    const rainGeo = new THREE.BufferGeometry()
    const rp = new Float32Array(rainN * 6)
    const rv = new Float32Array(rainN)
    const WIND = 1.4
    for (let i = 0; i < rainN; i++) {
        const x = (R() - 0.5) * W, y = R() * 12, z = (R() - 0.5) * D
        const len = 0.28 + R() * 0.42
        rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z
        rp[i * 6 + 3] = x + len * 0.18; rp[i * 6 + 4] = y - len; rp[i * 6 + 5] = z
        rv[i] = 9 + R() * 9
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3))
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
        color: 0xbfe2ff, transparent: true, opacity: 0.34, depthWrite: false, fog: false,
    }))
    group.add(rain)

    const moteN = 70
    const moteGeo = new THREE.BufferGeometry()
    const mp = new Float32Array(moteN * 3)
    for (let i = 0; i < moteN; i++) {
        mp[i * 3] = (R() - 0.5) * W
        mp[i * 3 + 1] = 0.3 + R() * 3.4
        mp[i * 3 + 2] = (R() - 0.5) * D
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3))
    const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
        color: 0xffe3a8, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false,
        blending: THREE.AdditiveBlending,
    }))
    group.add(motes)

    // ---- the crew -----------------------------------------------------------
    // Scaled up ~15% from real raccoon size. Realism loses the read on a 5" screen;
    // cartoon chunk does not, and the tail silhouette is the whole character.
    const sneaker = makeRaccoon({ bandana: PAL.bandanaRed, seed: 1 })
    // #10975 gap 2: mid-sneak, the raccoon read as a dark lump against the dark
    // shopfront. Stealth ink (#9850) forbids brighter fur, so it earns the read two
    // honest ways: a half-body shift into the right lamp's existing pool (the warm
    // side lands on the coat the way it lands on any crew under a street lamp), and
    // a small cool rim from behind that picks the back and ear edge out of the void.
    sneaker.position.set(2.5, 0, 1.5)
    sneaker.rotation.y = -1.25
    sneaker.scale.setScalar(1.45)
    group.add(sneaker)
    const sneakerRim = new THREE.PointLight(0xa8d4ff, 8, 4.5, 2)
    sneakerRim.position.set(1.5, 2.1, -0.9)
    sneakerRim.castShadow = false
    group.add(sneakerRim)

    // Standing INSIDE the carton, so only head and paws clear the rim — the frame the
    // concept art is built around. The box is modelled open-topped for exactly this.
    const peeker = makeRaccoon({ bandana: PAL.bandanaBlue, seed: 2 })
    peeker.position.set(-1.9, 0.06, 1.0)
    peeker.rotation.y = 0.2
    peeker.scale.setScalar(1.1)
    group.add(peeker)

    const moon = makeMoon()
    moon.position.set(-38, 30, -52)
    group.add(moon)

    const animate = (dt, t) => {
        // rain: fall, shear with the wind, recycle at the top. On recycle BOTH verts of
        // the segment must be re-seeded — leaving the old tail vertex behind is how the
        // first version drew one enormous diagonal line across the screen per drop.
        const p = rainGeo.attributes.position
        const arr = p.array
        for (let i = 0; i < rainN; i++) {
            const k = i * 6
            let y = arr[k + 1] - rv[i] * dt
            let x = arr[k] + WIND * dt
            let z = arr[k + 2]
            const len = arr[k + 1] - arr[k + 4]
            if (y < 0) {
                y = 11 + R() * 2
                x = (R() - 0.5) * W
                z = (R() - 0.5) * D
            }
            arr[k] = x; arr[k + 1] = y; arr[k + 2] = z
            arr[k + 3] = x + len * 0.16; arr[k + 4] = y - len; arr[k + 5] = z
        }
        p.needsUpdate = true
        motes.rotation.y = t * 0.02
        for (const pu of puddles) pu.material.opacity = pu.userData.base * (0.75 + Math.sin(t * 2.2 + pu.position.x) * 0.3)
        // sodium flicker: a dying lamp is most of why an alley feels like an alley
        const fl = 0.92 + Math.sin(t * 13.3) * 0.05 + Math.sin(t * 3.1) * 0.06
        for (const f of flicker) {
            if (f.isPointLight) f.intensity = (f === lampLight ? 90 : f === lampLLight ? 70 : f === winLight ? 55 : 22) * fl
            else f.material.emissiveIntensity = 1.35 * fl
        }
        for (const s of spin) s.rotation.z = t * 7
        for (const c of line.userData.clothes) {
            c.rotation.z = Math.sin(t * 1.7 + c.userData.phase) * 0.16
            c.rotation.x = Math.sin(t * 2.3 + c.userData.phase) * 0.1 - 0.04
        }
        animRaccoon(sneaker, dt, 1.5, { shine: true })
        // the peeker bobs in its box, paws on the rim
        animRaccoon(peeker, dt, 0, { shine: true, earTwitch: Math.sin(t * 0.9) > 0.96 })
        peeker.position.y = 0.06 + Math.sin(t * 1.1) * 0.05
        boxHero.position.y = 0
    }

    return { group, animate, sneaker, peeker, rain, moon, lights: [lampLight, winLight, doorGlow] }
}
