// BEEZEE — a first-person honeybee flier for the arcade.
//
// Magic Carpet meets Bug's Life: you leave the hive, fight the wind down to
// knee-high grass, drink flower centers a human cannot even see (UV vision is a
// real aiming mode, not a filter), dodge webs, wasps, a bird and the landlord's
// pet gecko, and bank the nectar before the sun sets.
//
// This file is the shell: renderer, first-person camera, runtime art, input, HUD.
// It decides NOTHING about the game — `sim.step()` does that, in a module plain
// Node can import (scripts/beecheck.mjs proves every garden is winnable with the
// same autopilot that flies the attract demo). The split is the heistcheck rule.
//
// Shell layout: 1. renderer 2. shared art caches (every texture is a canvas)
// 3. fixed-timestep loop 4. input 5. DEV hook 6. React shell + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import AttractMessage from '../../components/AttractMessage'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { newGame, step, autopilot, windAt, CFG, FIXED_DT, GARDENS } from './sim.js'
import { PRESS, MESSAGES, ESTABLISH } from './attract.js'

const texFrom = (w, h, paint) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    paint(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

const petalTex = (base, edge) => texFrom(64, 64, (x, w) => {
    const g = x.createRadialGradient(w / 2, w * 0.9, 2, w / 2, w * 0.9, w)
    g.addColorStop(0, base); g.addColorStop(1, edge)
    x.fillStyle = g
    x.beginPath(); x.ellipse(w / 2, w / 2, w / 2, w * 0.4, 0, 0, 7); x.fill()
})

const centerTex = () => texFrom(64, 64, (x, w) => {
    x.fillStyle = '#6b4a12'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, 7); x.fill()
    x.fillStyle = '#8a621a'
    for (let i = 0; i < 26; i++) {
        const a = i * 2.4, r = (i % 5) * 5
        x.fillRect(w / 2 + Math.cos(a) * r - 1.5, w / 2 + Math.sin(a) * r - 1.5, 3, 3)
    }
})

// What a bee sees that a human cannot: a bullseye of UV-reflective paint.
const uvCenterTex = () => texFrom(64, 64, (x, w) => {
    x.fillStyle = '#160b2e'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, 7); x.fill()
    x.strokeStyle = '#7df3ff'; x.lineWidth = 6
    x.beginPath(); x.arc(w / 2, w / 2, 18, 0, 7); x.stroke()
    x.strokeStyle = '#b78cff'; x.lineWidth = 3
    x.beginPath(); x.arc(w / 2, w / 2, 9, 0, 7); x.stroke()
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(w / 2, w / 2, 3, 0, 7); x.fill()
})

const waspTex = () => texFrom(64, 32, (x) => {
    x.fillStyle = '#e8b32a'; x.beginPath(); x.ellipse(32, 16, 26, 11, 0, 0, 7); x.fill()
    x.fillStyle = '#221503'
    x.fillRect(20, 6, 6, 20); x.fillRect(34, 6, 6, 20); x.fillRect(46, 8, 5, 16)
    x.fillStyle = '#111'; x.beginPath(); x.arc(8, 14, 4, 0, 7); x.fill()
})

const birdTex = () => texFrom(64, 40, (x) => {
    x.fillStyle = '#3a3f4a'
    x.beginPath(); x.ellipse(32, 24, 16, 9, 0, 0, 7); x.fill()
    x.beginPath(); x.moveTo(20, 22); x.quadraticCurveTo(4, 2, 2, 20); x.quadraticCurveTo(12, 22, 22, 26); x.fill()
    x.beginPath(); x.moveTo(44, 22); x.quadraticCurveTo(60, 2, 62, 20); x.quadraticCurveTo(52, 22, 42, 26); x.fill()
    x.fillStyle = '#8c2f2f'; x.beginPath(); x.arc(21, 20, 3.4, 0, 7); x.fill()
    x.fillStyle = '#e6a83a'; x.fillRect(13, 22, 7, 3)
})

const webTex = () => texFrom(128, 128, (x, w) => {
    x.strokeStyle = 'rgba(240,246,255,0.85)'; x.lineWidth = 1.4
    for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2
        x.beginPath(); x.moveTo(w / 2, w / 2)
        x.lineTo(w / 2 + Math.cos(a) * 62, w / 2 + Math.sin(a) * 62); x.stroke()
    }
    for (let r = 12; r < 60; r += 10) {
        x.beginPath()
        for (let i = 0; i <= 9; i++) {
            const a = i / 9 * Math.PI * 2
            const rr = r + Math.sin(i * 3.1) * 3
            x.lineTo(w / 2 + Math.cos(a) * rr, w / 2 + Math.sin(a) * rr)
        }
        x.stroke()
    }
})

// ART.md #3: "ground has grain." The meadow is half of every frame, so the tile
// carries real grain (#5988 rebuild). Mottle stays flower-free — flower-colored
// dots here would read as fake targets and fight the real ones (target
// readability).
// #10427: the tile is neutral warm luminance grain, not green. Its saturated
// green (linear g/r ~3.2) multiplied the gold vertex pole down to olive, so
// dry patches rendered as more green and the near field read as one uniform
// lush tone. Hue now lives entirely in the vertex poles below; the tile only
// modulates value (grain survives minification either way — same #5988 order).
const grassTex = () => texFrom(256, 256, (x, w) => {
    x.fillStyle = '#c9c5b4'; x.fillRect(0, 0, w, w)
    // #5988: the old tile (big soft mottle r 12–60 + high-contrast wide blades)
    // minified into diagonal green smears at the bee's grazing view angles —
    // grain that survives minification is HIGH-frequency, so the octave order
    // inverts: 1 px speckle first (reads up close, dissolves to base tone far
    // out), then short dense low-contrast blades, then small low-alpha mottle
    // for mid-range breakup only. No wrap copies needed for speckles/blades:
    // one dropped 1 px dot or hairline can't print a seam.
    for (let i = 0; i < 5200; i++) {
        const px = Math.random() * w | 0, py = Math.random() * w | 0
        x.fillStyle = Math.random() < 0.55 ? 'rgba(96,90,76,0.30)' : 'rgba(238,234,220,0.26)'
        x.fillRect(px, py, 1, 1)
    }
    for (let i = 0; i < 4200; i++) {
        const v = 118 + Math.random() * 84
        x.strokeStyle = `rgb(${v | 0},${(v * 0.97) | 0},${(v * 0.8) | 0})`
        x.lineWidth = 0.6 + Math.random() * 0.7
        const px = Math.random() * w, py = Math.random() * w
        const lean = Math.random() * 1.6 - 0.8, h = 1.8 + Math.random() * 2.7
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + lean, py - h); x.stroke()
    }
    // Clover mottle: small and low-alpha — mid-range breakup without the big
    // soft patches that smeared at distance (#5988). Wrapped copies so a blob
    // crossing a tile edge re-enters on the far side (no repeat grid seam).
    for (let i = 0; i < 26; i++) {
        const px = Math.random() * w, py = Math.random() * w, r = 7 + Math.random() * 16
        const dark = Math.random() < 0.6
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, w], [0, -w], [w, w], [-w, -w], [w, -w], [-w, w]]) {
            const g = x.createRadialGradient(px + ox, py + oy, 1, px + ox, py + oy, r)
            g.addColorStop(0, dark ? 'rgba(88,82,68,0.22)' : 'rgba(240,236,222,0.18)')
            g.addColorStop(1, 'rgba(0,0,0,0)')
            x.fillStyle = g
            x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2)
        }
    }
    // Clover heads: kept off the tile edge (no wrap needed) — dark dots that read
    // as texture at mid range, where the blades alone smear.
    for (let i = 0; i < 80; i++) {
        const px = 6 + Math.random() * (w - 12), py = 6 + Math.random() * (w - 12)
        x.fillStyle = Math.random() < 0.5 ? 'rgba(92,86,70,0.35)' : 'rgba(244,240,226,0.3)'
        x.beginPath(); x.arc(px, py, 1 + Math.random() * 1.4, 0, 7); x.fill()
    }
})

// #6545 gap #1: a lone grain disc still reads as an empty plane from the bee's
// own height — the meadow needs things standing IN it. Tuft clumps (crossed
// quads, instanced) give the frame a mid-layer: parallax against the flat
// ground, silhouettes on the horizon. Palette stays green/dry only — flower
// colours on the ground would read as fake targets (#5988 target readability).
const tuftTex = () => texFrom(128, 128, (x, w) => {
    // #8499 fix #1: wider value spread — deep anchor greens, bright sunlit
    // tips, three dry golds — so a clump has internal contrast instead of one
    // mid-dark tone; instance tint (#8499) then shifts whole clumps dry/green.
    const tones = ['#35682a', '#3f7a2e', '#4c8a36', '#5d9b3f', '#6fae49', '#86b95a', '#99c65f', '#abcf6a', '#a89a48', '#b3a44e', '#c2b258']
    x.lineCap = 'round'
    for (let i = 0; i < 17; i++) {
        const bx = w * 0.5 + (Math.random() - 0.5) * w * 0.56
        const h = w * (0.42 + Math.random() * 0.52)
        const lean = (Math.random() - 0.5) * w * 0.36
        x.strokeStyle = tones[(Math.random() * tones.length) | 0]
        x.lineWidth = 1.5 + Math.random() * 2.4
        x.beginPath()
        x.moveTo(bx, w)
        x.quadraticCurveTo(bx + lean * 0.3, w - h * 0.6, bx + lean, w - h)
        x.stroke()
    }
})

const PAL = {
    daisy: { base: '#ffffff', edge: '#eef0f8', uvEdge: '#31226e', uvBase: '#241a54' },
    tulip: { base: '#e4572e', edge: '#8e2f3a', uvEdge: '#4a2f8e', uvBase: '#221544' },
    deepcup: { base: '#f2b134', edge: '#c9631b', uvEdge: '#6d54d6', uvBase: '#1b1240' },
}

const BeeGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: beecheck's autopilot flies the garden
    const watchingRef = useRef(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)

    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    // HUD text is written straight to DOM refs from the rAF loop — React state at
    // 60 Hz is a re-render storm for six numbers. The refs live at component scope
    // because JSX needs them too; the loop fills them.
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => {
        try { return JSON.parse(localStorage.getItem('beezee.board') || '[]') } catch { return [] }
    }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const LITE = new URLSearchParams(location.search).has('lite')
        // A fresh canvas per mount, not a JSX one: <StrictMode> mounts the effect
        // twice, and forceContextLoss on a JSX-owned canvas hands the second mount
        // a dead WebGL context (the RaccoonHeist lesson).
        const canvas = document.createElement('canvas')
        canvas.dataset.beeStage = '1'
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)

        const renderer = new THREE.WebGLRenderer({
            canvas, antialias: !LITE, alpha: false, powerPreference: 'high-performance',
            // dev-only readback for the pixel checks; paying for it on a phone is a real fps
            preserveDrawingBuffer: !!import.meta.env.DEV,
        })
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2))

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(76, 1, 0.05, 300)
        scene.add(camera)
        const sunLight = new THREE.DirectionalLight(0xfff2cf, 1.5)
        scene.add(sunLight, new THREE.HemisphereLight(0xbfe3ff, 0x4a6b2e, 0.85))

        const disposables = []
        const keep = (o) => { disposables.push(o); return o }

        // ---------- shared art (built once per mount) ----------
        // #8499 fix #1: macro mottle. The tile grain survives minification but
        // the plane it tiles still reads as one flat green at flight height, so
        // the field gets low-frequency lush/dry patches in VERTEX colour —
        // geometry-scale variation, which no mip chain can smear. Shared with
        // the tuft tints below, so a dry patch of ground grows dry tufts.
        // Square plane: fog ends at 86 m = the old circle's rim, so the corners
        // are 100 % fog and the silhouette never shows.
        // #9458: the old product-of-sines lattice had structural zero lines
        // (entire 86 m directions with no gold at all) and a mean-0.5 mix that
        // lerped to one olive mid-tone at flight height. Seeded value-noise
        // fbm gives isotropic 10–40 m patches; the phase offset puts the spawn
        // at a green/mid edge with the first gold blob metres away and ~20 %
        // of the field gold — "meadow green WITH dry-gold patches" reads on
        // the plane itself, not only on the tufts.
        const hash2 = (ix, iz) => {
            let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263)
            h = Math.imul(h ^ (h >>> 13), 1274126177)
            return ((h ^ (h >>> 16)) >>> 0) / 4294967296
        }
        const vnoise = (x, z) => {
            const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz
            const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
            const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1)
            return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz
        }
        const mottle = (x, z) => {
            // #9458: phase/frequency/gain tuned offline against the REAL spawn
            // view (chase cam (2.1, 1.4, 5.5) looking −z, 96° h-fov): the old
            // phase parked every gold blob behind the spawn, and gain 2.0 let
            // the green→gold transition smear into an olive wash over the whole
            // band. 32.5 m x-shift + 1.4× frequency + gain 3.5 measure (on the
            // actual 65×65 vertex grid) ~77 % lush green + ~17 % crisp gold in
            // the visible band, first blob metres ahead of the hive.
            // #10419: that reference view was never the shipped one — the camera
            // is the first-person cockpit at the bee (spawn (0, 1.3, 5.5), yaw π
            // facing −z), and at this phase the cockpit flew a ~25 m lush
            // corridor with every gold core behind it or past the fog. Re-phase
            // the SAME field by (−7.5, +40) — slope and bias untouched, the
            // #9458 crisp cores stay — so the dry-gold patches land in the band
            // the player actually flies: 12/14 sample points gold from spawn to
            // the post-thrust view ~26 m out, field-wide share 28.6 % (inside
            // the #9458 band). The tuft tints share this function, so the gold
            // patches grow dry tufts with them.
            // #10427: the neutral tile below only makes mottle VISIBLE — and at
            // main's old phase the visible mottle was one contiguous patch
            // parked on the spawn, so the cockpit read a single flat tone.
            // Re-phase the field to (28, 42) and domain-warp it (A 6 m at
            // fw 0.040): the forward view now zones dry gold near / lush green
            // mid-band / mid transition (43 % gold, 35 % lush, 22 % mid over
            // the cockpit frustum), field share 26.3 % (the #9458 band),
            // corridor 19/26 m gold, blind rays 0/12.
            const wx = x + 6 * vnoise(x * 0.040 + 7.71, z * 0.040 - 3.13)
            const wz = z + 6 * vnoise(z * 0.040 + 11.37, x * 0.040 + 5.91)
            const px = wx + 28, pz = wz + 42
            const n = vnoise(px * 0.049 + 0.4375, pz * 0.049 + 0.6125)
                + 0.5 * vnoise(px * 0.126 + 32.825, pz * 0.126 - 10.725)
                + 0.25 * vnoise(px * 0.308 - 4.35, pz * 0.308 + 22.75)
            // bias green + smoothstep: patches get crisp cores instead of a
            // uniform mid-tone wash (mean-0.5 mixes read flat from the air)
            const t = Math.max(0, Math.min(1, (n - 0.89) * 2.8 + 0.22))
            return t * t * (3 - 2 * t)
        }
        const gTex = keep(grassTex())
        gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping
        gTex.repeat.set(30, 30)
        // The bee flies low, so the ground is seen at grazing angles — without
        // anisotropic filtering the mip chain blits every blade into a smear.
        gTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
        const gGeo = keep(new THREE.PlaneGeometry((CFG.radius + 26) * 2, (CFG.radius + 26) * 2, 64, 64))
        gGeo.rotateX(-Math.PI / 2)
        {
            const p = gGeo.attributes.position
            const cols = new Float32Array(p.count * 3)
            // #9458: real hue poles, not near-white tints. #10427: with the tile
            // now neutral luminance grain (it used to multiply the gold pole into
            // olive), the poles carry all the hue — deep green albedo for lush,
            // saturated gold for dry, neither fighting a green texture.
            const lush = new THREE.Color(0.20, 0.60, 0.17), dry = new THREE.Color(1.05, 0.58, 0.09), c = new THREE.Color()
            for (let i = 0; i < p.count; i++) {
                c.lerpColors(lush, dry, mottle(p.getX(i), p.getZ(i)))
                cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b
            }
            gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
        }
        const ground = new THREE.Mesh(gGeo, new THREE.MeshLambertMaterial({ map: gTex, vertexColors: true }))
        scene.add(ground)

        // #6545 gap #1: the mid-layer. Seeded (not Math.random) so screenshots
        // and QA probes see the same meadow every load. Density skews toward the
        // hive — bees loiter near home, and that is where the frame is busiest.
        const tuftRng = (() => { let s = 0x8BE7EE; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } })()
        // #11675 art pass: 560 clumps over ~29k m2 left the flight band a bare
        // mown lawn — the look page's "knee-height summer meadow" needs volume
        // where the player actually flies. Density more than doubles and the
        // clumps grow to knee height with a wider tilt spread, so the field
        // reads as grass of many heights leaning in patches, not one stamp.
        const TUFTS = 1250
        const tuftGeo = keep(new THREE.PlaneGeometry(0.52, 0.44).translate(0, 0.22, 0))
        const tTex = keep(tuftTex())
        // #8499 fix #1: vertical quads catch little of the overhead sun, so the
        // clumps used to read as dark scribbles against a bright field. A low
        // emissive floor of the blade's own colour keeps every clump legible at
        // grazing angles without flattening its shading (and keeps dusk grass
        // readable when sunLight drops to 0.12 in UV).
        const tuftMat = keep(new THREE.MeshLambertMaterial({
            map: tTex, alphaTest: 0.35, side: THREE.DoubleSide,
            emissive: 0xffffff, emissiveMap: tTex, emissiveIntensity: 0.32,
        }))
        const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, TUFTS * 2)
        {
            const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
            const pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color()
            for (let i = 0; i < TUFTS; i++) {
                const r = tuftRng() < 0.42 ? tuftRng() * 22 : 8 + tuftRng() * (CFG.radius + 10)
                const a = tuftRng() * Math.PI * 2
                pos.set(Math.cos(a) * r, 0, Math.sin(a) * r)
                const s = 0.7 + tuftRng() * 1.3
                const yaw = tuftRng() * Math.PI
                const v = 0.82 + tuftRng() * 0.36
                // #8499 fix #1: tint follows the ground mottle — dry patches grow
                // golden tufts, lush patches green ones — and the value spread is
                // wider so clumps read as grass of many heights, not one stamp.
                const mt = mottle(pos.x, pos.z)
                for (let k = 0; k < 2; k++) {
                    e.set((tuftRng() - 0.5) * 0.34, yaw + k * Math.PI / 2, (tuftRng() - 0.5) * 0.34)
                    q.setFromEuler(e)
                    scl.set(s, s * (1.15 + tuftRng() * 0.75), s)
                    m.compose(pos, q, scl)
                    tufts.setMatrixAt(i * 2 + k, m)
                    tufts.setColorAt(i * 2 + k, col.setRGB(v * (0.9 + mt * 0.34), v * (1.02 + mt * 0.06), v * (0.95 - mt * 0.3)))
                }
            }
            tufts.instanceMatrix.needsUpdate = true
            tufts.instanceColor.needsUpdate = true
        }
        tufts.frustumCulled = false // instance bounds span the meadow; one mesh, no culling win
        scene.add(tufts)

        // #3909: the sun is a glow disc, not a 6 m Lambert ball — at r≈150 the
        // FogExp2 used to wash a plain sphere to ~90 % sky, so the sky carried no
        // light source at all. Fog is off so the disc survives the distance.
        const sun = new THREE.Sprite(new THREE.SpriteMaterial({
            map: keep(texFrom(64, 64, (x, w) => {
                const g = x.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2)
                g.addColorStop(0, 'rgba(255,247,208,1)')
                g.addColorStop(0.24, 'rgba(255,233,160,0.95)')
                g.addColorStop(0.46, 'rgba(255,216,115,0.5)')
                g.addColorStop(1, 'rgba(255,216,115,0)')
                x.fillStyle = g
                x.fillRect(0, 0, w, w)
            })),
            transparent: true, fog: false, depthWrite: false,
        }))
        sun.scale.set(36, 36, 1)
        scene.add(sun)

        // #3909: gradient sky dome (zenith → horizon) with per-vertex colors, so
        // the gradient lives in the WORLD — it keeps its banding when you pitch up
        // or down, which a screen-space background texture cannot. Palettes lerp
        // day → dusk → UV every frame; fog tracks the horizon color so the grass
        // edge melts into the same tone. ART.md #3: "skies have gradients".
        const SKY = {
            // #5667 gap 2: the old day pair sat within a hair of the haze white, so
            // the dome read as one flat wash. Deeper zenith, warm horizon band, and
            // a curve that keeps the horizon pure (t=0 at the equator) so the
            // gradient actually spans the visible sky instead of starting blended.
            dayZen: new THREE.Color(0x2e6cb8), dayHor: new THREE.Color(0xfae7c2),
            duskZen: new THREE.Color(0x5f4790), duskHor: new THREE.Color(0xf28a45),
            uvZen: new THREE.Color(0x140a2e), uvHor: new THREE.Color(0x3b1d63),
        }
        const skyGeo = keep(new THREE.SphereGeometry(220, 24, 16))
        const skyHS = Float32Array.from(
            { length: skyGeo.attributes.position.count },
            (_, i) => Math.pow(Math.max(0, Math.min(1, skyGeo.attributes.position.getY(i) / 220)), 0.72),
        )
        const skyCols = new Float32Array(skyHS.length * 3)
        skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCols, 3))
        const sky = new THREE.Mesh(skyGeo, keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })))
        scene.add(sky)
        const skyZen = new THREE.Color(), skyHor = new THREE.Color()
        const writeSky = (zen, hor) => {
            for (let i = 0; i < skyHS.length; i++) {
                const t = skyHS[i]
                skyCols[i * 3] = hor.r + (zen.r - hor.r) * t
                skyCols[i * 3 + 1] = hor.g + (zen.g - hor.g) * t
                skyCols[i * 3 + 2] = hor.b + (zen.b - hor.b) * t
            }
            skyGeo.attributes.color.needsUpdate = true
        }
        writeSky(SKY.dayZen, SKY.dayHor)

        // #6905 gap 2: the sky never moved — a static gradient reads as wallpaper.
        // Drifting clouds: soft procedural lobes on a canvas texture, orbiting the
        // dome at a slow rate, tinted by the same day → dusk → UV ramp as the dome
        // (fog:false, like the sun and dome — atmosphere, not meadow). World clock
        // only; read-only; keep() registers every material and texture with cleanup.
        // #12308 scout r3: the lobes lived on a 256x128 canvas and got stretched
        // across billboards 15-40 deg wide, so every puff fused into one grey
        // smear over the pastel dome. Double the canvas: the lobe edges resolve
        // at the angular size they actually cover.
        const cloudTex = keep(texFrom(512, 256, (x, w, h) => {
            // Lobes sized so the top edge stays inside the canvas — the sun sat
            // at the top of its disc and the old lobes clipped there, which read
            // as a grey slab. Radii 38-56 px, centers 51-87 px vertically.
            const lobes = [
                [0.16, 0.62, 0.18], [0.30, 0.50, 0.22], [0.44, 0.42, 0.20], [0.58, 0.44, 0.21],
                [0.72, 0.47, 0.19], [0.84, 0.60, 0.16], [0.36, 0.66, 0.18], [0.52, 0.62, 0.22], [0.68, 0.68, 0.15],
            ]
            for (const [cx, cy, r] of lobes) {
                const g = x.createRadialGradient(w * cx, h * cy, 1, w * cx, h * cy, w * r)
                g.addColorStop(0, 'rgba(255,255,255,0.98)')
                g.addColorStop(0.45, 'rgba(255,255,255,0.62)')
                g.addColorStop(1, 'rgba(255,255,255,0)')
                x.fillStyle = g
                x.beginPath(); x.arc(w * cx, h * cy, w * r, 0, 7); x.fill()
            }
            // Flatten the base: fade to nothing toward the bottom edge so the
            // cloud sits grounded instead of glowing like a second sun.
            x.globalCompositeOperation = 'destination-out'
            const base = x.createLinearGradient(0, h * 0.62, 0, h)
            base.addColorStop(0, 'rgba(0,0,0,0)')
            base.addColorStop(1, 'rgba(0,0,0,1)')
            x.fillStyle = base
            x.fillRect(0, h * 0.62, w, h * 0.38)
            x.globalCompositeOperation = 'source-over'
        }))
        // Deliberately small, far and slow: atmosphere, not scenery. Radii sit
        // well inside the 220-m dome so no cloud ever slips past the horizon.
        // #12308 scout r3: halved the angular size (92-116 m at 104-168 m read
        // as 15-40 deg slabs — two of them touching made the grey smear the
        // attract opened on), lifted each clear of the horizon band and pulled
        // the opacity down so the pastel dome shows between puffs.
        const cloudDefs = [
            { r: 150, y: 80, base: 0.4, speed: 0.014, sx: 50, sy: 25, a: 0.55 },
            { r: 132, y: 56, base: 1.8, speed: 0.020, sx: 35, sy: 18, a: 0.62 },
            { r: 168, y: 98, base: 3.0, speed: 0.010, sx: 63, sy: 32, a: 0.40 },
            { r: 118, y: 72, base: 4.4, speed: 0.025, sx: 28, sy: 14, a: 0.66 },
            { r: 150, y: 48, base: 5.6, speed: 0.017, sx: 43, sy: 21, a: 0.55 },
            { r: 104, y: 88, base: 2.5, speed: 0.028, sx: 24, sy: 12, a: 0.60 },
            { r: 140, y: 68, base: 5.0, speed: 0.012, sx: 48, sy: 24, a: 0.46 },
        ]
        const clouds = []
        for (const d of cloudDefs) {
            const mat = keep(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, fog: false, depthWrite: false, opacity: d.a }))
            const s = new THREE.Sprite(mat)
            s.scale.set(d.sx, d.sy, 1)
            scene.add(s)
            clouds.push({ s, mat, r: d.r, y: d.y, base: d.base, speed: d.speed, a: d.a })
        }

        const stemGeo = keep(new THREE.CylinderGeometry(0.05, 0.075, 1, 6))
        const petalGeo = keep(new THREE.PlaneGeometry(0.5, 0.5))
        const centerGeo = keep(new THREE.CircleGeometry(0.2, 16))
        // A flower head is a cup, not a plate. Horizontal petals and a flat center
        // disc are edge-on from a flier's eye level — the meadow read as sticks in
        // every playtest frame. Petals get cupped out-and-up at build time (see
        // buildWorldNodes) and the center gets a dome under the bullseye so the
        // head keeps a silhouette from the side.
        const centerDomeGeo = keep(new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2))
        const domeDayMat = keep(new THREE.MeshLambertMaterial({ color: 0x6b4a12 }))
        const domeUvMat = keep(new THREE.MeshLambertMaterial({ color: 0x160b2e, emissive: 0x241058 }))
        const stemMat = keep(new THREE.MeshLambertMaterial({ color: 0x4c8a33 }))
        const kindMats = {}
        for (const [kind, p] of Object.entries(PAL)) {
            kindMats[kind] = {
                petal: keep(new THREE.MeshBasicMaterial({ map: keep(petalTex(p.base, p.edge)), transparent: true, side: THREE.DoubleSide, alphaTest: 0.35 })),
                uvPetal: keep(new THREE.MeshBasicMaterial({ map: keep(petalTex(p.uvEdge, p.uvBase)), transparent: true, side: THREE.DoubleSide, alphaTest: 0.35 })),
                center: keep(new THREE.MeshBasicMaterial({ map: keep(centerTex()) })),
                uvCenter: keep(new THREE.MeshBasicMaterial({ map: keep(uvCenterTex()) })),
            }
        }

        // #7298 slice 2: nectar lights. At flight altitude a flower head is a
        // few pixels — the goal had to be hunted by scanning, not seen. The hive
        // proved the language in this game (#3912): a warm breathing beacon is
        // the most inviting object in the frame. One halo per head, fog-exempt
        // so the 20→86 m aerial-perspective ramp cannot wash it out, breathing
        // on the world clock. Drained heads lose their light with the head
        // itself — the tell never lies about state.
        // #9579 art pass: the 40–86 m haze band ate the old soft core — a
        // brighter, tighter core and a wider distance clamp so the beacon holds
        // the look page's "read from a hundred metres out" bar at the meadow edge.
        // #12078 art pass: the old ramp was a thin haze — alpha 0.16 by 65 % of
        // the radius — so at 60-100 m the sprite's only visible part was its
        // ~10 px core and the look page's centerpiece read as a dot. The band
        // now holds a solid warm disc to ~60 % of the radius (≈2× the apparent
        // disc at range) with a soft falloff after, so the beacon stays a
        // beacon past the haze band without growing the scale clamp #10427
        // measured. Near range the 0.8 m clamp still rings the corolla: the
        // disc is smaller than the 0.65 m head plus petals at that size.
        const haloTex = keep(texFrom(64, 64, (x, w) => {
            const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
            g.addColorStop(0, 'rgba(255,240,200,1)')
            g.addColorStop(0.42, 'rgba(255,214,124,0.92)')
            g.addColorStop(0.62, 'rgba(255,192,96,0.55)')
            g.addColorStop(0.85, 'rgba(255,182,84,0.18)')
            g.addColorStop(1, 'rgba(255,180,80,0)')
            x.fillStyle = g
            x.fillRect(0, 0, w, w)
        }))
        const haloMat = keep(new THREE.SpriteMaterial({
            map: haloTex, transparent: true, depthWrite: false, fog: false, opacity: 0.95,
        }))

        // #3912: the goal must pull the eye. Flat Lambert spheres sank to dark
        // olive under #3909's dusk ramp (sunLight → 0.6, UV → 0.12), so the
        // destination was the least inviting object in the frame. Now: a woven
        // comb skin (original, procedural), a honey value ramp lit from above,
        // warm emissive that RISES as the sun falls, and a breathing amber
        // beacon over the mouth. The mouth sat z=1.02 — inside the 1.15 sphere
        // (at y=0.5 the surface is z≈1.13), so the entrance was invisible;
        // it now sits proud of the shell, and the glow rides with it.
        const combTex = keep(texFrom(128, 128, (x, w) => {
            x.fillStyle = '#a8721c'
            x.fillRect(0, 0, w, w)
            const R = 9.5, dx = R * 1.732, dy = R * 1.5
            for (let row = -1; row * dy < w + R; row++) {
                for (let col = -1; col * dx < w + dx; col++) {
                    const cx = col * dx + (row % 2 ? dx / 2 : 0), cy = row * dy
                    x.beginPath()
                    for (let k = 0; k < 6; k++) {
                        const a = Math.PI / 6 + k * Math.PI / 3
                        const px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R
                        if (k === 0) x.moveTo(px, py); else x.lineTo(px, py)
                    }
                    x.closePath()
                    const v = Math.random()
                    x.fillStyle = v < 0.24 ? '#7c5312' : v < 0.5 ? '#c28c27' : v < 0.78 ? '#d7a236' : '#e8bc52'
                    x.fill()
                    x.strokeStyle = 'rgba(92,58,10,0.55)'
                    x.lineWidth = 1.4
                    x.stroke()
                }
            }
            const g = x.createLinearGradient(0, 0, 0, w)
            g.addColorStop(0, 'rgba(255,226,150,0.28)')
            g.addColorStop(0.5, 'rgba(255,226,150,0)')
            g.addColorStop(1, 'rgba(48,28,4,0.30)')
            x.fillStyle = g
            x.fillRect(0, 0, w, w)
        }))
        const HONEY = [0xb07a1c, 0xc08c28, 0xd2a038, 0xe2b448]
        const hiveMats = []
        const hive = new THREE.Group()
        for (let i = 0; i < 4; i++) {
            const mats = {
                day: keep(new THREE.MeshLambertMaterial({ color: HONEY[i], map: combTex, emissive: 0x5a3208 })),
                uv: keep(new THREE.MeshLambertMaterial({ color: 0x7c5a20, map: combTex, emissive: 0x3a2270 })),
            }
            const s = new THREE.Mesh(new THREE.SphereGeometry(1.15 - i * 0.22, 12, 10), mats.day)
            s.mats = mats
            s.position.y = 0.3 + i * 0.72
            hive.add(s)
            hiveMats.push(mats)
        }
        const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14), new THREE.MeshBasicMaterial({ color: 0x2e1c04 }))
        mouth.position.set(0, 0.5, 1.17)
        const hiveGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: keep(texFrom(64, 64, (x, w) => {
                const g = x.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2)
                g.addColorStop(0, 'rgba(255,255,255,0.95)')
                g.addColorStop(0.35, 'rgba(255,255,255,0.5)')
                g.addColorStop(1, 'rgba(255,255,255,0)')
                x.fillStyle = g
                x.fillRect(0, 0, w, w)
            })),
            color: 0xffb45e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        }))
        hiveGlow.position.set(0, 0.5, 1.2)
        hive.add(mouth, hiveGlow)
        scene.add(hive)

        // #6545 gap #2: the rock was one flat Lambert colour — a dark polygon
        // with no material. Speckle + crack grain, and the dodecahedron gets a
        // small vertex jitter so the silhouette is not a perfect solid. Jitter is
        // hashed from the quantised position: shared corners land on the same
        // offset, so the mesh stays watertight (PolyhedronGeometry is non-indexed).
        const rockTex = keep(texFrom(128, 128, (x, w) => {
            x.fillStyle = '#8d8577'; x.fillRect(0, 0, w, w)
            for (let i = 0; i < 1400; i++) {
                const v = Math.random()
                x.fillStyle = v < 0.5 ? 'rgba(58,54,46,0.25)' : v < 0.85 ? 'rgba(168,160,144,0.22)' : 'rgba(122,110,88,0.3)'
                x.fillRect(Math.random() * w | 0, Math.random() * w | 0, 1 + (Math.random() * 2 | 0), 1 + (Math.random() * 2 | 0))
            }
            x.strokeStyle = 'rgba(40,37,32,0.5)'; x.lineWidth = 1
            for (let i = 0; i < 9; i++) {
                let px = Math.random() * w, py = Math.random() * w
                x.beginPath(); x.moveTo(px, py)
                for (let k = 0; k < 5; k++) { px += Math.random() * 22 - 11; py += Math.random() * 22 - 11; x.lineTo(px, py) }
                x.stroke()
            }
        }))
        rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping
        const rockGeo = keep(new THREE.DodecahedronGeometry(0.7))
        {
            const pa = rockGeo.attributes.position
            const jit = new Map()
            const h = (a, b, c) => {
                const key = a + ',' + b + ',' + c
                let v = jit.get(key)
                if (v === undefined) {
                    let s = (a * 73856093 ^ b * 19349663 ^ c * 83492791) >>> 0
                    s = (s * 1664525 + 1013904223) >>> 0
                    v = [(s & 255) / 255 - 0.5, ((s >>> 8) & 255) / 255 - 0.5, ((s >>> 16) & 255) / 255 - 0.5]
                    jit.set(key, v)
                }
                return v
            }
            for (let i = 0; i < pa.count; i++) {
                const j = h(Math.round(pa.getX(i) * 500), Math.round(pa.getY(i) * 500), Math.round(pa.getZ(i) * 500))
                pa.setXYZ(i, pa.getX(i) + j[0] * 0.16, pa.getY(i) + j[1] * 0.16, pa.getZ(i) + j[2] * 0.16)
            }
            rockGeo.computeVertexNormals()
        }
        const rock = new THREE.Mesh(rockGeo, new THREE.MeshLambertMaterial({ map: rockTex }))
        rock.position.set(4.6, 0.34, 0.5); rock.scale.set(1.3, 0.7, 1.1)
        scene.add(rock)
        const gecko = new THREE.Group()
        const gbody = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 4, 8), new THREE.MeshLambertMaterial({ color: 0x57b84a }))
        gbody.rotation.z = Math.PI / 2
        const tongue = new THREE.Mesh(new THREE.BoxGeometry(1, 0.025, 0.045), new THREE.MeshBasicMaterial({ color: 0xe05a7a }))
        tongue.position.set(0.65, 0.02, 0); tongue.visible = false
        gecko.add(gbody, tongue)
        for (const zz of [0.07, -0.07]) {
            const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd23e }))
            e.position.set(0.32, 0.08, zz)
            gecko.add(e)
        }
        gecko.position.set(4.6, 0.82, 0.5)
        scene.add(gecko)

        const wTex = keep(webTex())
        const waspGeo = keep(new THREE.PlaneGeometry(0.6, 0.3))
        const waspMat = keep(new THREE.MeshBasicMaterial({ map: keep(waspTex()), transparent: true, side: THREE.DoubleSide, alphaTest: 0.4 }))
        const birdMat = keep(new THREE.SpriteMaterial({ map: keep(birdTex()), transparent: true, depthWrite: false }))
        const birdMesh = new THREE.Sprite(birdMat)
        birdMesh.scale.set(1.7, 1.06, 1)
        scene.add(birdMesh)

        // wind streaks: the vector, made visible
        const WINDN = 80
        const windPos = new Float32Array(WINDN * 6)
        const windGeo = keep(new THREE.BufferGeometry())
        windGeo.setAttribute('position', new THREE.BufferAttribute(windPos, 3))
        const windLines = new THREE.LineSegments(windGeo, keep(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 })))
        scene.add(windLines)
        const windDots = Array.from({ length: WINDN }, () => ({
            x: (Math.random() - 0.5) * 70, y: Math.random() * 6 + 0.4, z: (Math.random() - 0.5) * 70,
        }))

        // first-person bee body: wings + a fuzzy thorax rim, parented to the camera
        // #5667 gap #3: vein strokes + a bright leading rim so wings read as wings
        // #10427 item 4: the flat half-alpha ellipse read as smoked glass. Now a
        // real wing silhouette (narrow base, broad mid, rounded tip) with a
        // darkened anterior margin + pterostigma cell, fanned veins with
        // crossveins, and three low-alpha iridescent sheen streaks — the insect
        // tells glass never has, so the flutter reads as membrane, not glass.
        const wingMat = keep(new THREE.MeshBasicMaterial({
            map: keep(texFrom(128, 64, (x, w, _h) => {
                const wing = () => {
                    x.beginPath()
                    x.moveTo(6, 34)
                    x.quadraticCurveTo(42, 10, 92, 13)    // anterior margin
                    x.quadraticCurveTo(120, 16, 119, 30)  // tip round
                    x.quadraticCurveTo(88, 46, 40, 48)    // posterior margin
                    x.quadraticCurveTo(14, 46, 6, 34)
                    x.closePath()
                }
                wing()
                const mem = x.createLinearGradient(0, 0, w, 0)
                mem.addColorStop(0, 'rgba(214,232,255,0.34)')
                mem.addColorStop(0.5, 'rgba(228,240,255,0.18)')
                mem.addColorStop(1, 'rgba(255,248,236,0.12)')
                x.fillStyle = mem
                x.fill()
                // iridescent sheen: thin curved streaks clipped to the membrane
                x.save(); wing(); x.clip()
                x.lineWidth = 3; x.strokeStyle = 'rgba(148,224,255,0.20)'
                x.beginPath(); x.moveTo(14, 26); x.quadraticCurveTo(60, 16, 104, 18); x.stroke()
                x.lineWidth = 2; x.strokeStyle = 'rgba(255,178,228,0.15)'
                x.beginPath(); x.moveTo(16, 36); x.quadraticCurveTo(64, 30, 108, 26); x.stroke()
                x.strokeStyle = 'rgba(255,216,148,0.14)'
                x.beginPath(); x.moveTo(12, 30); x.quadraticCurveTo(48, 24, 84, 22); x.stroke()
                x.restore()
                // veins: three fanned from the base + two crossveins
                x.strokeStyle = 'rgba(112,82,40,0.55)'; x.lineWidth = 1.2
                for (const [ex, ey] of [[100, 16], [110, 27], [94, 42]]) {
                    x.beginPath(); x.moveTo(8, 33)
                    x.quadraticCurveTo(52, (33 + ey) / 2 - 4, ex, ey); x.stroke()
                }
                x.lineWidth = 1
                x.beginPath(); x.moveTo(46, 22); x.lineTo(50, 40); x.stroke()
                x.beginPath(); x.moveTo(74, 17); x.lineTo(78, 36); x.stroke()
                // anterior margin + pterostigma cell: the insect tells
                x.strokeStyle = 'rgba(112,78,28,0.8)'; x.lineWidth = 2
                x.beginPath(); x.moveTo(6, 34); x.quadraticCurveTo(42, 10, 92, 13)
                x.quadraticCurveTo(112, 15, 117, 24); x.stroke()
                x.fillStyle = 'rgba(96,64,22,0.85)'
                x.beginPath(); x.ellipse(86, 14.5, 7, 2.4, -0.12, 0, 7); x.fill()
                // faint cool rim on the posterior margin keeps the far edge lit
                x.strokeStyle = 'rgba(235,245,255,0.35)'; x.lineWidth = 1
                x.beginPath(); x.moveTo(119, 30); x.quadraticCurveTo(88, 46, 40, 48)
                x.quadraticCurveTo(14, 46, 6, 34); x.stroke()
            })),
            transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false,
        }))
        const wingL = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.16, 0.075)), wingMat)
        wingL.position.set(0.08, -0.15, -0.28)
        const wingR = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.16, 0.075)), wingMat)
        wingR.position.set(-0.08, -0.15, -0.28)
        // #5667 gap #3: deeper amber-brown thorax, two darker latitude bands, fuzz specks
        const thorax = new THREE.Mesh(keep(new THREE.SphereGeometry(0.075, 14, 10)), new THREE.MeshLambertMaterial({
            map: keep(texFrom(32, 32, (x, w, h) => {
                x.fillStyle = '#a8791f'; x.fillRect(0, 0, w, h)
                x.fillStyle = 'rgba(70,44,8,0.5)'; x.fillRect(0, h * 0.36, w, 3); x.fillRect(0, h * 0.56, w, 3)
                x.fillStyle = 'rgba(255,222,148,0.45)'
                for (let i = 0; i < 70; i++) x.fillRect(Math.random() * w, Math.random() * h, 1, 2)
            })),
        }))
        thorax.position.set(0, -0.2, -0.26)
        camera.add(wingL, wingR, thorax)

        // ---------- flower/hazard assembly (rebuilt per garden) ----------
        let flowerNodes = []   // { f, group, head, center, petals }
        let webNodes = []
        let waspNodes = []
        const clearNodes = () => {
            for (const n of flowerNodes) scene.remove(n.group)
            for (const n of webNodes) scene.remove(n)
            for (const n of waspNodes) scene.remove(n)
            flowerNodes = []; webNodes = []; waspNodes = []
        }
        const buildWorldNodes = (world) => {
            clearNodes()
            for (const f of world.flowers) {
                const mats = kindMats[f.kind]
                const g = new THREE.Group()
                const stem = new THREE.Mesh(stemGeo, stemMat)
                stem.scale.y = f.stemH; stem.position.y = f.stemH / 2
                g.add(stem)
                const head = new THREE.Group()
                head.position.y = f.stemH + 0.02
                // #10427 item 3: head span grew 1.04 -> ~1.35 m so a head keeps
                // a readable disc at 30-80 m. Petals scale about their own
                // centres (the cup lookAt below aims at fixed world points, so
                // mesh scale, not group scale, keeps the cup angle honest);
                // the ring opens 0.27 -> 0.34 to hold the bigger blades apart.
                const nP = f.kind === 'daisy' ? 8 : 6
                const petals = []
                for (let i = 0; i < nP; i++) {
                    const p = new THREE.Mesh(petalGeo, mats.petal)
                    const a = i / nP * Math.PI * 2
                    p.position.set(Math.cos(a) * 0.34, 0.07, Math.sin(a) * 0.34)
                    p.scale.setScalar(1.3)
                    head.add(p); petals.push(p)
                }
                const center = new THREE.Mesh(centerGeo, mats.center)
                center.rotation.x = -Math.PI / 2
                center.position.y = 0.06
                center.scale.setScalar(1.3)
                const dome = new THREE.Mesh(centerDomeGeo, domeDayMat)
                dome.position.y = 0.05
                dome.scale.setScalar(1.25)
                head.add(center, dome)
                g.add(head)
                const halo = new THREE.Sprite(haloMat)
                halo.position.set(0, f.stemH + 0.16, 0)
                g.add(halo)
                g.position.set(f.x, 0, f.z)
                scene.add(g)
                // Cup the corolla: aim each petal out-and-up (~35°) so a flier at
                // eye level sees flower colour, not a paper edge. lookAt reads the
                // parent chain, hence after scene.add + updateMatrixWorld.
                g.updateMatrixWorld(true)
                petals.forEach((p, i) => {
                    const a = i / nP * Math.PI * 2
                    p.lookAt(f.x + Math.cos(a) * 1.0, f.stemH + 0.62, f.z + Math.sin(a) * 1.0)
                })
                flowerNodes.push({ f, group: g, head, center, dome, petals, mats, halo })
            }
            for (const w of world.webs) {
                const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wTex, transparent: true, opacity: 0.85, depthWrite: false }))
                s.scale.set(w.r * 2.3, w.r * 2.3, 1)
                s.position.set(w.x, w.y, w.z)
                scene.add(s); webNodes.push(s)
            }
            for (const _w of world.wasps) {
                const m = new THREE.Mesh(waspGeo, waspMat)
                scene.add(m); waspNodes.push(m)
            }
        }

        const paintUv = (uv) => {
            scene.background = new THREE.Color(uv ? 0x2a1150 : 0x8ec9ea)
            // #6903 gap 1: FogExp2 at 0.0105 gave ~10 % haze at 30 m and only ~56 %
            // at the meadow edge (CFG.radius + 26 = 86 m), so the mid-band never
            // receded and the horizon stayed a ruled cut. Linear fog over 20→86 m
            // ramps the mid-band into aerial perspective and reaches 100 % exactly
            // at the circle edge, where the per-frame skyHor copy (#3909) melts it
            // into the sky's own horizon tone.
            scene.fog = new THREE.Fog(uv ? 0x3b1d63 : 0x9ecbe0, 20, 86)
            sunLight.intensity = uv ? 0.12 : 1.5
            for (const tier of hive.children) if (tier.mats) tier.material = uv ? tier.mats.uv : tier.mats.day
            hiveGlow.material.color.set(uv ? 0x8f6bff : 0xffb45e)
            // #7298 slice 2: the nectar lights speak the same two-state language
            haloMat.color.set(uv ? 0x9a76ff : 0xffffff)
            for (const n of flowerNodes) {
                n.center.material = uv ? n.mats.uvCenter : n.mats.center
                n.dome.material = uv ? domeUvMat : domeDayMat
                for (const p of n.petals) p.material = uv ? n.mats.uvPetal : n.mats.petal
            }
        }

        // ---------- state + loop ----------
        let gardenIdx = 0
        // #12055 scout round 2: completed flights this page load — the player-path
        // garden rotation. finishRun() increments it; restart(false) reads it, so
        // the first flight of a load is the teaching garden and every flight after
        // advances one meadow (#7298: "a sense of progress between flights").
        let flightNo = 0
        let gs = newGame(0)
        buildWorldNodes(gs.world)
        paintUv(false)
        const keys = new Set()
        const input = { yaw: 0, pitch: 0, thrust: false, sprint: false, uv: false }
        let demoT = 0
        let buzzAcc = 0
        let raf = 0
        let last = 0
        let acc = 0
        let contractTick = 0
        let contractSeed = 0
        const sunA = new THREE.Color(0xffd873)
        const sunDusk = new THREE.Color(0xff5a2a)
        const CLOUD = { day: new THREE.Color(0xfdfbf2), dusk: new THREE.Color(0xffd9a8), uv: new THREE.Color(0x4a3570) }
        const cloudTint = new THREE.Color()

        const handleEvents = (evts) => {
            for (const e of evts) {
                if (e.type === 'collect') audioController.playTone(720 + (e.flower % 3) * 130, 0.09, 'triangle', 0.09)
                else if (e.type === 'deliver') { audioController.playSweep(520, 1040, 0.25, 'square', 0.1); audioController.playTone(1568, 0.12, 'square', 0.07) }
                else if (e.type === 'sting') { audioController.playSweep(300, 80, 0.3, 'sawtooth', 0.13); audioController.playNoise(0.18, 0.1) }
                else if (e.type === 'web') { audioController.playNoise(0.22, 0.05); audioController.playSweep(240, 150, 0.2, 'triangle', 0.05) }
                // #6908 shake-loose: the struggle answers back — a soft web snap on
                // each REAL flip, and the escape snap the sim always pushed but the
                // shell never played (`freed` used to be silent).
                else if (e.type === 'wiggle') audioController.playNoise(0.05, 0.035)
                else if (e.type === 'freed') { audioController.playNoise(0.1, 0.05); audioController.playSweep(200, 520, 0.14, 'triangle', 0.06) }
                else if (e.type === 'spill') {
                    // The load is THE load: nectar AND pollen (#6932). A second,
                    // lower falling sweep says the dust went with it — the load
                    // you hear leaving is the whole trip.
                    audioController.playSweep(620, 220, 0.15, 'sine', 0.07)
                    if (e.pollen > 0) audioController.playSweep(430, 120, 0.2, 'sine', 0.05)
                }
                // #6906: the dive lock — a hard falling screech the instant the bird commits.
                else if (e.type === 'dive') audioController.playSweep(1500, 340, 0.38, 'sawtooth', 0.085)
                // #6939: the squall tells — a filtered-noise bed swells under a rising
                // sine as the gust front arrives, and a falling sweep says it is going.
                // The ear learns the ~20 s cycle before the frame does. Magnitude-only
                // wind, so there is nothing directional to pan.
                else if (e.type === 'gust') { audioController.playFilteredNoise(1.8, 0.055, 850); audioController.playSweep(170, 430, 1.3, 'sine', 0.03) }
                else if (e.type === 'gustEnd') audioController.playSweep(430, 170, 0.9, 'sine', 0.025)
                // #3150: the steer tick — you hear which way the bee leans. Quiet on
                // purpose: this fires at every turn, not just at events.
                else if (e.type === 'steer') {
                    const lo = e.axis === 'pitch' ? 190 : 150
                    const hi = e.axis === 'pitch' ? 250 : 200
                    audioController.playSweep(e.sign > 0 ? lo : hi, e.sign > 0 ? hi : lo, 0.05, 'sine', 0.02)
                }
            }
        }

        const finishRun = () => {
            // #12306: the entry carries the banked pollen beside the nectar —
            // #81's board asked for "a leader board for nectar and pollen", and
            // pollen only ever rode inside the score before this.
            // #12308: the board never TOLD you when a row set a record — rows
            // piled up by score and finding the best was the player's homework.
            // Compute the record flags here, from the stored rows BEFORE this
            // one lands: strict improvement, so a tie is not a record, and a
            // first-ever flight beats nothing and IS the record.
            const prev = board()
            const prevBest = prev.length ? Math.max(...prev.map(r => r.score)) : -Infinity
            const inGarden = prev.filter(r => r.garden === gs.world.name)
            const gardenPrev = inGarden.length ? Math.max(...inGarden.map(r => r.score)) : -Infinity
            const entry = { score: gs.score, nectar: gs.delivered, pollen: gs.pollenDelivered, garden: gs.world.name, date: new Date().toISOString().slice(2, 10) }
            const b = [...prev, entry].sort((x, y) => y.score - x.score).slice(0, 8)
            localStorage.setItem('beezee.board', JSON.stringify(b))
            // #12055: the over card used to read `end.nectar`, which finishRun never
            // set — the headline rendered "148 pts ·  banked" with the count
            // missing. The banked count IS gs.delivered; set it, and name the meadow
            // the next flight will fly (flightNo advanced above).
            flightNo += 1
            setEnd({
                score: gs.score, delivered: gs.delivered, nectar: gs.delivered,
                pollen: gs.pollenDelivered, // #12306: the headline's ✿ column
                garden: gs.world.name, // #12308: whose best the banner names
                isBest: entry.score > prevBest,         // #12308: beats every stored row
                isGardenBest: entry.score > gardenPrev, // #12308: beats this meadow's rows
                cause: gs.end === 'sun' ? 'THE SUN SET' : 'STUNG DOWN',
                cleared: gs.end === 'delivered',
                next: GARDENS[flightNo % GARDENS.length].name,
            })
            overAtRef.current = performance.now()
            watchingRef.current = false; setWatching(false) // #1637 the run ends in your hands
            setMode('over')
            audioController.playDeath()
        }

        const restart = (autoNext) => {
            if (!autoNext) {
                // #1473: honor ?seed=N so a filed report replays this exact garden
                // (garden index + nectar shift both derive from the seed; unpin =
                // garden 0 exactly as before, reported honestly as seed 0).
                const pin = seedFromQuery()
                contractSeed = pin != null ? pin >>> 0 : 0
                // #12055: an unpinned player flight PROGRESSES — flightNo counts
                // the completed runs of this page load, so flight 1 is the teaching
                // garden and flight 2 flies the next meadow. A pinned ?seed=N still
                // replays its exact garden (#1473 contract untouched).
                gardenIdx = pin != null ? contractSeed % GARDENS.length : flightNo % GARDENS.length
                gs = newGame(gardenIdx, contractSeed)
            } else {
                gardenIdx = (gardenIdx + 1) % GARDENS.length
                gs = newGame(gardenIdx)
            }
            buildWorldNodes(gs.world)
            paintUv(false)
            demoT = 0
            keys.clear()
        }

        let lastUv = false
        let bankV = 0 // #3150 smoothed visual roll toward gs.bank (camera tell for steering)
        let estK = 1 // #4410 establishing-shot weight: 1 at attract first paint,
        // decayed over ESTABLISH.settle seconds; a takeover zeroes the target and
        // the smoothing tails it out (~0.5 s) instead of snapping the horizon.
        let padThrust = 0 // #1637 WATCH: ticks where the pad actually consumed thrust — prover-only signal (an idle watcher never thrusts; wind drift and contact-pollination can happen with no brain at all)
        const doSim = () => {
            contractTick += 1
            if (screenRef.current === 'attract') {
                demoT += FIXED_DT
                handleEvents(step(gs, autopilot(gs)).events)
                if (gs.end || demoT > 70) restart(true)
            } else if (screenRef.current === 'play') {
                input.uv = keys.has('KeyV')
                input.thrust = keys.has('Space') || keys.has('KeyZ')
                // #6909: R is the advertised sprint key (registry controls +
                // pause overlay say "Shift / R") — it was dead. The touch pad
                // carries the same verb on the C-zone hold button below.
                input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyR')
                input.yaw = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)
                input.pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)
                // #1637 WATCH: seat beecheck's autopilot — the same brain the attract
                // demo flies and beecheck banks the gardens with, re-deciding from
                // live state every tick (never a script match).
                const pad = watchingRef.current ? autopilot(gs) : input
                if (pad.thrust) padThrust++
                handleEvents(step(gs, pad).events)
                if (gs.uv !== lastUv) { lastUv = gs.uv; paintUv(gs.uv) }
                if (gs.end) finishRun()
            }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += ft
                while (acc >= FIXED_DT * 1000) { doSim(); acc -= FIXED_DT * 1000 }
            }

            const b = gs.bee
            const dayF = Math.min(1, gs.t / CFG.day)

            // #4410: attract opens ESTABLISH'd off the hive axis (see attract.js)
            // — the dome reads as the goal off-centre and 2-3 flower heads with
            // their petal rings sit in the lower frame. gs.t drives the decay only
            // while attract owns the screen; elsewhere the target is 0.
            const estTarget = screenRef.current === 'attract' ? Math.max(0, 1 - gs.t / ESTABLISH.settle) : 0
            estK += (estTarget - estK) * 0.15
            camera.position.set(b.x, b.y + 0.04 + Math.sin(gs.t * 9) * (input.thrust ? 0.02 : 0.007) + Math.sin(gs.t * 29) * gs.gust * 0.05 + ESTABLISH.lift * estK, b.z)
            camera.rotation.set(0, 0, (b.stuck > 0 ? Math.sin(gs.t * 7) * 0.09 : 0) + Math.sin(gs.t * 23) * gs.gust * 0.02)
            camera.rotateY(Math.PI + b.yaw + ESTABLISH.yaw * estK)
            camera.rotateX(-b.pitch + Math.sin(gs.t * 13) * 0.005 + ESTABLISH.pitch * estK)
            // #3150: bank into the turn — rolls the whole frame, so steering reads
            // as motion even against a busy meadow. gs.bank never touches physics.
            // Sign: left steer rolls the horizon clockwise-in-frame (right end
            // down), the way a banked camera sees it; pinned by the shot compare.
            bankV += (gs.bank - bankV) * 0.22
            if (Math.abs(bankV) > 0.0004) camera.rotateZ(bankV)

            const sa = 0.25 + dayF * 1.1
            sun.position.set(Math.cos(sa) * 130, Math.sin(sa) * 60, -75)
            sunLight.position.set(-Math.cos(sa) * 18, Math.max(1.5, Math.sin(sa) * 26), -12)
            const dusk = gs.uv ? 0 : Math.max(0, (dayF - 0.55) / 0.45)
            skyZen.lerpColors(SKY.dayZen, SKY.duskZen, Math.max(dusk * 0.8, gs.uv ? 1 : 0))
            skyHor.lerpColors(SKY.dayHor, SKY.duskHor, Math.max(dusk * 0.8, gs.uv ? 1 : 0))
            if (gs.uv) { skyZen.copy(SKY.uvZen); skyHor.copy(SKY.uvHor) }
            writeSky(skyZen, skyHor)
            scene.background.copy(skyHor) // fallback only — the dome covers the frame
            scene.fog.color.copy(skyHor)
            // #6905 gap 2: clouds drift with the world clock — slow orbit, tint
            // by the same day → dusk → UV ramp as the dome, opacity dimmed into dusk.
            cloudTint.lerpColors(CLOUD.day, CLOUD.dusk, Math.max(dusk * 0.9, gs.uv ? 1 : 0))
            if (gs.uv) cloudTint.copy(CLOUD.uv)
            const cloudAlpha = gs.uv ? 0.4 : 1 - dusk * 0.25
            for (const c of clouds) {
                const ang = c.base + gs.t * c.speed
                c.s.position.set(Math.cos(ang) * c.r, c.y, Math.sin(ang) * c.r)
                c.mat.color.copy(cloudTint)
                c.mat.opacity = c.a * cloudAlpha
            }
            sun.material.color.lerpColors(sunA, sunDusk, Math.max(dusk, gs.uv ? 1 : 0))
            sunLight.intensity = gs.uv ? 0.12 : 1.5 - dusk * 0.9
            // #3912: the beacon breathes (WORLD clock — never setTimeout), and the
            // hive's own emissive rises as the sun falls, so the goal stays the
            // warmest, most inviting thing in the frame at dusk and under UV.
            const hivePulse = 0.5 + 0.5 * Math.sin(gs.t * 2.6)
            hiveGlow.scale.setScalar(1.35 + hivePulse * 0.3)
            hiveGlow.material.opacity = (gs.uv ? 0.55 : 0.85) * (0.72 + hivePulse * 0.28)
            const hiveEmis = gs.uv ? 0.7 : 0.45 + dusk * 1.1
            for (const m of hiveMats) { m.day.emissiveIntensity = hiveEmis; m.uv.emissiveIntensity = hiveEmis }

            const [wx, wz] = windAt(gs.world, gs.t)
            for (const n of flowerNodes) {
                n.group.rotation.z = Math.sin(gs.t * 1.7 + n.f.sway) * 0.05 * (1 + Math.abs(wx) * 0.12)
                const live = n.f.nectar > 0
                n.head.visible = live
                n.halo.visible = live
                if (live) {
                    // distance-clamped so a patch keeps a readable angular size
                    // from hover AND altitude; breathe on the world clock
                    const d = Math.hypot(n.f.x - b.x, n.f.z - b.z)
                    // #10427 item 3: steeper ramp (0.075 -> 0.10) and a wider
                    // clamp (3.4 -> 4.6) so the beacon holds angular size past
                    // the 40-86 m haze band the #9579 pass measured; the near
                    // clamp rises 0.6 -> 0.8 with the taller head so the glow
                    // still rings the corolla instead of swallowing it.
                    const s = Math.min(4.6, Math.max(0.8, d * 0.10)) * (0.9 + 0.1 * Math.sin(gs.t * 3.1 + n.f.sway))
                    n.halo.scale.set(s, s, 1)
                }
            }
            gs.world.wasps.forEach((w, i) => {
                const m = waspNodes[i]
                if (!m) return
                m.position.set(w.x, w.y, w.z)
                m.lookAt(camera.position.x, w.y, camera.position.z)
                m.scale.setScalar(gs.uv ? 1.15 : 1)
            })
            gecko.position.set(gs.world.gecko.x, 0.82, gs.world.gecko.z)
            gecko.rotation.y = Math.atan2(b.x - gs.world.gecko.x, b.z - gs.world.gecko.z)
            tongue.visible = gs.world.gecko.lash > 0
            tongue.scale.x = gs.world.gecko.lash > 0 ? Math.min(1, (0.35 - gs.world.gecko.lash) * 7) : 0.01
            birdMesh.visible = gs.bird.on
            if (gs.bird.on) birdMesh.position.set(gs.bird.x, gs.bird.y, gs.bird.z)

            const wm = Math.hypot(wx, wz) || 0.01
            for (let i = 0; i < WINDN; i++) {
                const d = windDots[i]
                d.x += wx * FIXED_DT * 2; d.z += wz * FIXED_DT * 2
                if (Math.abs(d.x - b.x) > 32 || Math.abs(d.z - b.z) > 32) {
                    d.x = b.x + (Math.random() - 0.5) * 52; d.z = b.z + (Math.random() - 0.5) * 52
                }
                const L = 0.5 + wm * 0.32
                windPos[i * 6] = d.x; windPos[i * 6 + 1] = d.y; windPos[i * 6 + 2] = d.z
                windPos[i * 6 + 3] = d.x - (wx / wm) * L; windPos[i * 6 + 4] = d.y; windPos[i * 6 + 5] = d.z - (wz / wm) * L
            }
            windGeo.attributes.position.needsUpdate = true
            // #6939: a squall makes the invisible vector visible — the streaks
            // thicken with the envelope (their length already follows |wind|).
            windLines.material.opacity = 0.16 + gs.gust * 0.22

            wingL.rotation.z = Math.sin(gs.t * 55) * 0.9
            wingR.rotation.z = -Math.sin(gs.t * 55) * 0.9

            buzzAcc += ft
            if (buzzAcc > 140) {
                buzzAcc = 0
                if (screenRef.current === 'play' && input.thrust && !gs.end && !pausedRef.current) {
                    audioController.playSweep(input.sprint ? 190 : 148, input.sprint ? 208 : 168, 0.14, 'sawtooth', 0.02)
                }
            }

            syncHud(dayF, wx, wz)
            renderer.render(scene, camera)
        }

        // ---------- HUD ----------
        const hud = hudRef.current
        let lastHud = 0
        const syncHud = (dayF, wx, wz) => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            const b = gs.bee
            if (hud.sun) hud.sun.style.width = `${(1 - dayF) * 100}%`
            if (hud.nectar) hud.nectar.textContent = '●'.repeat(b.nectar) + '○'.repeat(Math.max(0, CFG.carry - b.nectar))
            if (hud.pollen) hud.pollen.textContent = String(b.pollen)
            if (hud.score) hud.score.textContent = String(gs.score).padStart(5, '0')
            if (hud.hearts) hud.hearts.textContent = '❤'.repeat(Math.max(0, gs.health)) + '·'.repeat(Math.max(0, CFG.health - gs.health))
            // #6939: the arrow swells with the squall envelope — transform-only,
            // the watch pill's layout never moves.
            if (hud.wind) hud.wind.style.transform = `rotate(${Math.atan2(wx, wz) * 180 / Math.PI + 180}deg) scale(${(1 + gs.gust * 0.6).toFixed(2)})`
            if (hud.uv) hud.uv.style.opacity = gs.uv ? '1' : '0.45'
            if (hud.scare) hud.scare.style.opacity = gs.scare > 0 ? '1' : '0'
            // #6908: the struggle hint — only while tangled, and the bar shows the
            // rhythm built so far (the sim owns the number; the shell only paints).
            if (hud.struggle) {
                hud.struggle.style.opacity = b.stuck > 0 ? '1' : '0'
                if (hud.struggleFill) hud.struggleFill.style.width = `${Math.min(100, Math.round((b.wiggle || 0) * 100))}%`
            }
        }

        // ---------- input ----------
        const startPlay = () => {
            restart(false)
            watchingRef.current = false; setWatching(false) // #1637 a new run starts in your hands
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                // never let the key that got you killed instantly restart the run
                if (performance.now() - overAtRef.current > 900) setMode('attract')
                return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the proven brain at any live garden state
            // (autopilot re-decides from live); any driving key takes the bee back.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            keys.add(e.code)
            if (e.code === 'KeyV' && !e.repeat) audioController.playTone(1046, 0.08, 'sine', 0.05)
        }
        const onUp = (e) => keys.delete(e.code)
        const onBlur = () => keys.clear()
        const onPointer = () => {
            if (screenRef.current === 'attract') startPlay()
            else if (screenRef.current === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        // #1637 WATCH: a touch on the meadow means you want the bee — hand back.
        // (Canvas-level, SmashTV style: the pad's own keydowns already take over,
        // and the WATCH pill stopPropagations its press.)
        const onStagePointer = () => {
            if (screenRef.current === 'play' && watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        // pointerdown on the window, not the canvas: the end-screen overlay sits
        // above the canvas, and a tap there is still "a finger on the game".
        window.addEventListener('pointerdown', onPointer)
        canvas.addEventListener('pointerdown', onStagePointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            renderer.setSize(r.width, r.height, false)
            camera.aspect = r.width / r.height
            camera.updateProjectionMatrix()
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.t, score: gs.score, done: !!gs.end, seed: contractSeed, garden: gs.world.name, delivered: gs.delivered, health: gs.health }))

        // ---------- DEV hook (read-only probe; only keys act) ----------
        if (import.meta.env.DEV) {
            window.__beeTest = {
                probe: () => {
                    const b = gs.bee
                    const [wx, wz] = windAt(gs.world, gs.t)
                    let bd = -1, buv = false
                    for (const f of gs.world.flowers) {
                        if (f.nectar <= 0) continue
                        const d = Math.hypot(f.x - b.x, f.z - b.z)
                        if (bd < 0 || d < bd) { bd = d; buv = f.uv }
                    }
                    return {
                        screen: screenRef.current, t: gs.t, day: CFG.day, score: gs.score,
                        delivered: gs.delivered, pollenDelivered: gs.pollenDelivered, health: gs.health, end: gs.end, garden: gs.world.name,
                        x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch,
                        vx: b.vx, vy: b.vy, vz: b.vz, uv: gs.uv, nectar: b.nectar, pollen: b.pollen,
                        stuck: b.stuck, scare: gs.scare, wind: [wx, wz],
                        thrustTicks: padThrust,
                        flowersLeft: gs.world.flowers.reduce((s, f) => s + f.nectar, 0),
                        targetDist: bd, targetUv: buv, keys: [...keys], board: board(),
                        wasps: gs.world.wasps.map(w => ({ x: w.x, y: w.y, z: w.z })),
                        hive: { x: 0, y: 1.6, z: 0 },
                    }
                },
                // Read-only "where would the brain aim right now?" — lets the
                // driver steer with real keys instead of teleporting. Decides
                // nothing; mutates nothing; same math the autopilot uses.
                aim: () => {
                    const b = gs.bee
                    if (b.nectar >= CFG.carry || gs.t > CFG.day - 30) return { x: 0, z: 0, y: Math.hypot(b.x, b.z) > 7 ? 3.8 : 1.2, uv: false, home: true, d: Math.hypot(b.x, b.z) }
                    let best = null, bd = 1e9
                    for (const f of gs.world.flowers) {
                        if (f.nectar <= 0) continue
                        const d = Math.hypot(f.x - b.x, f.z - b.z)
                        if (d < bd) { bd = d; best = f }
                    }
                    return best ? { x: best.x, z: best.z, y: best.stemH + 0.4, uv: best.uv, d: bd } : { x: 0, z: 0, y: 1.6, uv: false, d: Math.hypot(b.x, b.z) }
                },
                start: startPlay,
                // #1637 watchcheck pilot drives these.
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
            }
            exposeGame({
                id: 'beezee',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    contractTick = 0
                    gardenIdx = contractSeed % GARDENS.length
                    gs = newGame(gardenIdx, contractSeed)
                    buildWorldNodes(gs.world)
                    paintUv(false)
                    lastUv = false
                    demoT = 0
                    keys.clear()
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { contractTick += 1; return }
                    input.yaw = (pad.left ? 1 : 0) - (pad.right ? 1 : 0)
                    input.pitch = (pad.up ? 1 : 0) - (pad.down ? 1 : 0)
                    input.thrust = !!pad.a
                    input.sprint = false
                    input.uv = !!pad.b
                    handleEvents(step(gs, input).events)
                    if (gs.uv !== lastUv) { lastUv = gs.uv; paintUv(gs.uv) }
                    contractTick += 1
                },
                state: () => {
                    const b = gs.bee
                    const left = gs.world.flowers.reduce((n, f) => n + f.nectar, 0)
                    const s = `${contractTick}|${b.x.toFixed(3)},${b.y.toFixed(3)},${b.z.toFixed(3)},` +
                        `${b.yaw.toFixed(3)},${b.pitch.toFixed(3)},${b.nectar},${b.pollen}|` +
                        `${gs.score}|${gs.delivered}|${gs.health}|${gs.uv ? 1 : 0}|${gs.end || '-'}|${left}`
                    let h = 2166136261
                    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
                    return {
                        tick: contractTick, score: gs.score, done: !!gs.end,
                        seed: contractSeed, garden: gs.world.name,
                        delivered: gs.delivered, health: gs.health, hash: h >>> 0,
                    }
                },
                canvas: () => canvas,
            })
        }

        const cleanup = () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV && window.__beeTest) delete window.__beeTest
            if (import.meta.env.DEV) unexposeGame()
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('resize', resize)
            window.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onStagePointer)
            cancelAnimationFrame(raf)
            clearNodes()
            disposables.forEach(d => { if (d.dispose) d.dispose() })
            renderer.forceContextLoss()
            renderer.dispose()
            canvas.remove()
        }
        return cleanup
    }, [setMode])

    const handleResume = useCallback(() => {
        setPaused(false)
        pausedRef.current = false
    }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #3916: chrome (GameChrome #437 + WATCH #1637) owns the top band.
                    #4048 lifted the docked WATCH pill 3.5→4.75rem (y76-120), and the
                    row's old 6.5rem top left the right-aligned score half-swallowed by
                    the pill (#4408 shot proof). Dock to the WatchToast law (8rem, the
                    8px-gap-over-pill doctrine, #4048): SUN/nectar/pollen ride lower by
                    24px, score clears the pill everywhere. watchpillcheck pins it.
                    Layout-only. */}
                <div className="absolute left-4 right-4 flex items-center gap-3 text-amber-50 font-mono" style={{ top: 'calc(8rem + var(--sat, 0px))', textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}>
                    <span className="text-sm font-bold tracking-widest">SUN</span>
                    <div className="w-36 h-3 bg-black/45 rounded-full overflow-hidden border border-black/40">
                        <div id="bee-sun" ref={setHud('sun')} className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#ffd873,#ff5a2a)', width: '100%' }} />
                    </div>
                    <span className="text-lg"><span id="bee-nectar" ref={setHud('nectar')} className="tracking-tighter text-yellow-300" /></span>
                    <span className="text-sm font-bold">✿×<span id="bee-pollen" ref={setHud('pollen')}>0</span></span>
                    <span className="ml-auto text-2xl font-bold" style={{ textShadow: '0 2px 6px #000' }}>
                        <span id="bee-score" ref={setHud('score')}>00000</span>
                    </span>
                </div>
                <div className="absolute bottom-44 left-4 text-2xl tracking-widest" style={{ textShadow: '0 2px 8px #000' }}>
                    <span id="bee-hearts" ref={setHud('hearts')} className="text-red-400" />
                </div>
                <div className="absolute bottom-44 right-4 flex items-center gap-3 text-amber-100 font-mono text-xs" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}>
                    <span id="bee-uv" ref={setHud('uv')} className="text-fuchsia-300 text-xl font-bold transition-opacity duration-200" style={{ opacity: 0.45 }}>UV◎</span>
                    <div className="flex flex-col items-center">
                        <div id="bee-wind" ref={setHud('wind')} className="text-2xl" style={{ transform: 'rotate(0deg)' }}>➤</div>
                        <span className="font-bold">WIND</span>
                    </div>
                </div>
                <div ref={setHud('scare')} className="absolute inset-0 opacity-0 transition-opacity duration-150" style={{ boxShadow: 'inset 0 0 90px 30px rgba(220,30,30,0.45)' }} />
                {/* #6908 shake-loose: the web was the only hazard with no counterplay —
                    a fixed tax with ignored input. Now the counterplay is on screen:
                    alternate ◄► to fill the bar; holding one direction fills nothing. */}
                <div ref={setHud('struggle')} className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 opacity-0 transition-opacity duration-150 pointer-events-none" style={{ top: '38%', textShadow: '0 2px 6px #000' }}>
                    <span className="text-amber-100 font-mono font-bold tracking-widest text-sm">SHAKE ◄ ►</span>
                    <div className="w-40 h-2 bg-black/45 rounded-full overflow-hidden border border-black/40">
                        <div ref={setHud('struggleFill')} className="h-full rounded-full" style={{ width: '0%', background: 'linear-gradient(90deg,#ffd873,#ff9d2a)' }} />
                    </div>
                </div>
            </div>

            {screen === 'attract' && (
                // #10427 item 5: a flat black/40 scrim turned the declared pastel
                // sky into murky grey-brown on the very first paint. The tint is a
                // vertical gradient now — darker at the top and bottom bands where
                // the title and copy sit, almost clear across the sky the look page
                // promises — so the attract opens on the meadow it advertises.
                // #13121: the vertical band still laid 10-16% black across the whole
                // sky and mid-field, so the first paint read grey-brown, not the
                // pastel meadow the look page declares. Nothing sits in the top or
                // bottom bands (shell chrome and cockpit own those), so the tint is
                // now ONLY a soft radial pool behind the copy stack: the sky and
                // field keep declared saturation everywhere else.
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none" style={{
                    background: 'radial-gradient(ellipse 58% 42% at 50% 48%, rgba(8,12,22,0.32) 0%, rgba(8,12,22,0.18) 50%, rgba(8,12,22,0) 75%)',
                    textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                }}>
                    {/* #10478: the copy stack is justify-center — it rides the
                        middle band, where the pastel veil dims only 10-16%,
                        under the 40% floor the attract gate (#365, ART.md
                        rule 6) holds for copy that rides over the demo. This
                        masked band puts the floor back exactly where the text
                        sits; the sky stays open above and below, so the
                        meadow still reads and the pastel sky stays declared. */}
                    <div className="absolute inset-0 bg-black/40" style={{
                        maskImage: 'linear-gradient(180deg, transparent 0%, black 26%, black 74%, transparent 100%)',
                        WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, black 26%, black 74%, transparent 100%)',
                    }} />
                    <h1 className="text-6xl font-black text-amber-300" style={{ textShadow: '0 4px 0 #7a4a00, 0 10px 28px #000' }}>BEEZEE</h1>
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-white">{PRESS}</p>
                    <span className="block mt-4 text-amber-200/70 font-mono font-bold tracking-wider">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className="text-4xl font-black mb-1">{end.cause}</h2>
                    <p className="text-lg mb-1">
                        {/* #12306: the ✿ column — the run's banked pollen, the load's
                            other half (#81's board asked for nectar AND pollen). */}
                        {end.score} pts · {end.nectar}🌼 · {end.pollen}✿ banked{end.cleared ? ' · MEADOW CLEARED' : ''}
                    </p>
                    {/* #12308: the record tell — a new best is announced, not left
                        for the player to spot in the rows below. Personal best
                        swallows the garden best (beating every row beats this
                        meadow's rows); the flags live on `end`, a session object,
                        so old stored rows need no migration. */}
                    {end.isBest ? (
                        <p className="text-sm font-bold tracking-widest text-amber-300 mb-1">★ NEW PERSONAL BEST</p>
                    ) : end.isGardenBest ? (
                        <p className="text-sm font-bold tracking-widest text-amber-300/90 mb-1">★ NEW {end.garden} BEST</p>
                    ) : null}
                    {/* #12055: the flight you just finished names the meadow the
                        next one flies — the progression the attract demo always
                        cycled but the player path never reached. */}
                    <p className="text-sm font-bold tracking-widest text-amber-300/90 mb-4">
                        NEXT FLIGHT: {end.next}
                    </p>
                    <div className="bg-black/50 border border-amber-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-amber-300 font-bold mb-1 tracking-widest">NECTAR LEDGER</div>
                        {/* #12308: the record tell on the rows themselves — rows are
                            stored score-desc, so the first row of each garden is
                            that garden's best, and row 1 is the personal best.
                            Both marks are computed from the rows as stored: rows
                            recorded before this tell existed light up too, no
                            migration, no new row fields (beeplay's `OLD MEADOW
                            7🌼 999` substring stays intact — ★ precedes the name). */}
                        {(() => {
                            const seen = new Set()
                            return board().map((r, i) => {
                                const gardenBest = !seen.has(r.garden)
                                seen.add(r.garden)
                                const top = i === 0
                                return (
                                    <div key={i} className={`flex justify-between gap-2${top ? ' text-amber-300 font-bold' : ''}`}>
                                        <span>{i + 1}. {gardenBest ? '★ ' : ''}{r.garden}</span>
                                        {/* #12306: rows recorded before the column existed carry
                                            no pollen field — their pollen was never counted, so
                                            none is claimed (honesty about history); new rows
                                            always do, and the ✿ is the HUD's own glyph. */}
                                        {/* nowrap: the ★ widens the name cell, and a
                                            shrinking flex row was wrapping the date
                                            mid-token (`29-12-` / `29`); the name is
                                            the only cell allowed to wrap. */}
                                        <span className="whitespace-nowrap">{r.nectar}🌼 {typeof r.pollen === 'number' ? `${r.pollen}✿ ` : ''}{r.score}</span>
                                        <span className="opacity-60 whitespace-nowrap">{r.date}</span>
                                    </div>
                                )
                            })
                        })()}
                        <div className="mt-1 text-[10px] opacity-70">★ best of its garden · amber row = personal best</div>
                    </div>
                    <p className="mt-6 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #1637 WATCH — the prover flies the meadow; any input takes over. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'BEEZEE')} onResume={handleResume} />}
            {/* #6909: sprint was keyboard-only while the wind is the game — on a
                phone a headwind cut ground speed 13→9 m/s and the gecko's
                "fast hive approach" counterplay did not exist. The C-zone
                hold button (#2324 pattern: POP's ✋, TidalRush's BRAKE) gives
                touch the verb beside UV; ShiftRight rides the same keys set. */}
            <VirtualControls visible={play && !paused} thirdAction={{ label: 'SPRINT', code: 'ShiftRight' }} />
        </div>
    )
}

export default BeeGame
