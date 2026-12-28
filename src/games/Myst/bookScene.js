import * as THREE from 'three'

// #12140 — the book-act scene: ONE volume, not two prebuilt poses. The cover
// is a leaf hinged on the spine that swings open (the audit's #1 finding: the
// old rig teleported between a 'closed' group and an 'open' group while the
// hinge creak played over it — the audit named "the hinge motion" and this is
// it). One volume also ends the flat black quad: the leaf has real thickness,
// a gold-leaf face outside and the engraved inscription on the face you see
// once it lands open-left. The camera rides one dolly from the closed cover to
// the open spread, so the closed cover is no longer cropped at the frame
// bottom. The look is the README's look page: a black leather tome with gold
// tooling on the dock's rose-teal dusk.

// ---- textures (all code-drawn, no assets — the repo's one-rule law) ----

function coverTexture () {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 700
  const g = c.getContext('2d')
  g.fillStyle = '#1c1310' // near-black leather, warm under the dusk
  g.fillRect(0, 0, 512, 700)
  // leather grain: sparse speckle, low contrast
  for (let i = 0; i < 900; i += 1) {
    const x = Math.random() * 512
    const y = Math.random() * 700
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(120,90,70,0.08)'
    g.fillRect(x, y, 1.5, 1.5)
  }
  // gold double frame, tooling marks at the corners
  g.strokeStyle = '#c9a24a'
  g.lineWidth = 5
  g.strokeRect(28, 28, 456, 644)
  g.lineWidth = 2
  g.strokeRect(44, 44, 424, 612)
  // the island's glyph: an eight-pointed sun-star, gold-embossed
  g.save()
  g.translate(256, 330)
  g.strokeStyle = '#d8b25e'
  g.lineWidth = 4
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2
    g.beginPath()
    g.moveTo(Math.cos(a) * 34, Math.sin(a) * 34)
    g.lineTo(Math.cos(a) * 96, Math.sin(a) * 96)
    g.stroke()
  }
  g.beginPath()
  g.arc(0, 0, 26, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#c9a24a'
  g.beginPath()
  g.arc(0, 0, 12, 0, Math.PI * 2)
  g.fill()
  g.restore()
  // two ruled lines under the glyph — the title, unreadable at this size
  g.fillStyle = '#b98f3e'
  g.fillRect(150, 486, 212, 6)
  g.fillRect(180, 512, 152, 4)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// the inscription face — what the cover's INNER side shows once it lands
// open-left. Same gold tooling, inverted lettering rule (a plate reads
// reversed on the leaf; here we just mirror it so the glyphs face the
// reader), no sun-star: the outside was the emblem, the inside is the page.
function inscriptionTexture () {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 700
  const g = c.getContext('2d')
  g.fillStyle = '#241a12' // marbled endpaper, warm umber
  g.fillRect(0, 0, 512, 700)
  // marbling: soft wandering strokes
  for (let i = 0; i < 46; i += 1) {
    g.strokeStyle = i % 2 ? 'rgba(140,100,60,0.10)' : 'rgba(40,26,14,0.16)'
    g.lineWidth = 3 + Math.random() * 6
    g.beginPath()
    let x = Math.random() * 512
    let y = Math.random() * 700
    g.moveTo(x, y)
    for (let s = 0; s < 4; s += 1) {
      x += (Math.random() - 0.5) * 260
      y += (Math.random() - 0.5) * 200
      g.lineTo(x, y)
    }
    g.stroke()
  }
  // the inscription plate: gold rule box, ruled "text" lines below
  g.strokeStyle = '#c9a24a'
  g.lineWidth = 3
  g.strokeRect(70, 84, 372, 210)
  g.fillStyle = '#d8b25e'
  g.fillRect(96, 120, 320, 7)
  g.fillRect(120, 152, 272, 5)
  g.fillRect(140, 180, 232, 5)
  g.fillRect(160, 208, 192, 4)
  // a few ruled lines under the plate — the book's opening words
  g.fillStyle = 'rgba(216,178,94,0.55)'
  for (let i = 0; i < 5; i += 1) {
    const w = 300 - i * 22
    g.fillRect((512 - w) / 2, 356 + i * 34, w, 4)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function pageTexture () {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 700
  const g = c.getContext('2d')
  g.fillStyle = '#d9cdb2' // old paper
  g.fillRect(0, 0, 512, 700)
  // age stains
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * 512
    const y = Math.random() * 700
    const r = 18 + Math.random() * 60
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, 'rgba(150,120,70,0.10)')
    gr.addColorStop(1, 'rgba(150,120,70,0)')
    g.fillStyle = gr
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // the island's chart: coastlines in sepia ink
  g.strokeStyle = '#6b4a2a'
  g.lineWidth = 3
  g.beginPath() // main island silhouette, one closed wandering line
  g.moveTo(150, 430)
  g.bezierCurveTo(120, 350, 160, 280, 230, 260)
  g.bezierCurveTo(300, 240, 380, 270, 400, 340)
  g.bezierCurveTo(420, 410, 370, 470, 300, 480)
  g.bezierCurveTo(230, 490, 175, 480, 150, 430)
  g.stroke()
  g.lineWidth = 2
  g.beginPath() // the inner lagoon
  g.moveTo(240, 360)
  g.bezierCurveTo(260, 330, 320, 330, 330, 370)
  g.bezierCurveTo(340, 410, 290, 430, 260, 410)
  g.bezierCurveTo(240, 395, 235, 375, 240, 360)
  g.stroke()
  // ruled header + margin notes
  g.fillStyle = '#6b4a2a'
  g.fillRect(120, 120, 272, 5)
  g.fillRect(150, 150, 212, 3)
  g.fillStyle = 'rgba(107,74,42,0.6)'
  for (let i = 0; i < 6; i += 1) {
    const w = 200 - i * 18
    g.fillRect((512 - w) / 2, 540 + i * 22, w, 3)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// ---- the rig ----

// #12140 audit #1: the old rig was two prebuilt groups swapped by pose() —
// the cover "opened" by teleporting while the hinge creak played over it.
// This one volume carries the motion: coverHinge swings the leaf about the
// spine, openT eases 0→1, and the camera rides the same dolly. The creak is
// now MOTION (#12140 audit #2 — sound without motion was the other finding).
const OPEN_SWING = 0.62 // seconds — matches the bookOpen creak's 0.55s
const smoothstep = (t) => t * t * (3 - 2 * t)

export function buildBookScene () {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0a0d12') // the starless dark around the book

  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 60)

  // warm dusk light: the dock's rose sky over the teal sea, on leather and gold
  const key = new THREE.DirectionalLight('#ffd9b0', 1.35)
  key.position.set(0.8, 2.4, 2.2)
  scene.add(key)
  const rim = new THREE.DirectionalLight('#7fb3c9', 0.45) // teal sea-bounce from behind
  rim.position.set(-1.6, 0.6, -2.0)
  scene.add(rim)
  const fill = new THREE.DirectionalLight('#e8c9a8', 0.55) // soft left fill: the
  fill.position.set(-1.3, 1.7, 0.9) // landed inscription must read, not sit in shadow
  scene.add(fill)
  scene.add(new THREE.AmbientLight('#5a4a55', 0.68))

  const book = new THREE.Group()
  book.rotation.y = -0.34 // the old closed tilt: three-quarter to the reader
  scene.add(book)

  // — the right page slab: real thickness, page-stack edge, ink face up —
  const pageW = 1.42
  const pageH = 0.16
  const pageD = 1.96
  const page = new THREE.Mesh(
    new THREE.BoxGeometry(pageW, pageH, pageD),
    new THREE.MeshStandardMaterial({ color: '#b9ac8c', roughness: 0.92 }),
  )
  page.position.set(pageW / 2, pageH / 2, 0)
  book.add(page)

  // the printed face: a plane just above the slab, chart ink on old paper
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(pageW * 0.96, pageD * 0.96),
    new THREE.MeshStandardMaterial({ map: pageTexture(), roughness: 0.95 }),
  )
  face.rotation.x = -Math.PI / 2
  face.position.set(pageW / 2, pageH + 0.004, 0)
  book.add(face)

  // the page-stack edge: thin lighter strips on the fore-edge, so the slab
  // reads as MANY pages, not one card (#12140: the flat-quad finding)
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#cfc2a2', roughness: 0.95 })
  for (let i = 0; i < 3; i += 1) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, pageH * 0.82, pageD * 0.97), edgeMat)
    strip.position.set(pageW - 0.004 - i * 0.016, pageH * 0.5, 0)
    book.add(strip)
  }

  // — the cover: a leaf hinged on the spine —
  // coverHinge sits at the book's left edge (the spine); the leaf is built
  // hanging to its RIGHT (+x). The spine runs along the book's DEPTH (z), so
  // the leaf swings about z: rotation.z 0 → +PI lifts it straight up over the
  // reader, and at +PI it lands flat on the LEFT with its inside face up — a
  // real book's opening motion, and the creak now has something to describe.
  // (A y-hinge would swing it in PLAN like a double door: wrong for a book
  // lying flat, and the inscription would never face the reader.)
  const coverHinge = new THREE.Group()
  coverHinge.position.set(0, pageH + 0.02, 0) // rides just above the page stack
  book.add(coverHinge)

  const coverW = 1.5
  const coverT = 0.1
  const coverD = 2.06
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(coverW, coverT, coverD),
    new THREE.MeshStandardMaterial({ color: '#1c1310', roughness: 0.8 }),
  )
  cover.position.set(coverW / 2, 0, 0) // hinge at the spine edge, leaf to +x
  coverHinge.add(cover)

  // gold-leaf face OUTSIDE (up when closed): the emblem side
  const goldFace = new THREE.Mesh(
    new THREE.PlaneGeometry(coverW * 0.97, coverD * 0.97),
    new THREE.MeshStandardMaterial({ map: coverTexture(), roughness: 0.55, metalness: 0.35 }),
  )
  goldFace.rotation.x = -Math.PI / 2
  goldFace.position.set(coverW / 2, coverT / 2 + 0.004, 0)
  coverHinge.add(goldFace)

  // inscription face INSIDE (up when the leaf lands open-left): mirrored so
  // the plate reads correctly from the reader's side after the swing
  const inscription = new THREE.Mesh(
    new THREE.PlaneGeometry(coverW * 0.94, coverD * 0.94),
    new THREE.MeshStandardMaterial({ map: inscriptionTexture(), roughness: 0.9 }),
  )
  inscription.rotation.x = Math.PI / 2
  inscription.rotation.z = Math.PI // face down-when-closed = up-when-open, mirrored
  inscription.position.set(coverW / 2, -coverT / 2 - 0.004, 0)
  coverHinge.add(inscription)

  // — the spine strip and gutter —
  const spine = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, pageH + 0.14, pageD + 0.06),
    new THREE.MeshStandardMaterial({ color: '#171008', roughness: 0.85 }),
  )
  spine.position.set(-0.02, (pageH + 0.14) / 2 - 0.02, 0)
  book.add(spine)

  const gutter = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, pageH + 0.02, pageD * 0.99),
    new THREE.MeshStandardMaterial({ color: '#8f8468', roughness: 0.95 }),
  )
  gutter.position.set(0.03, pageH / 2, 0)
  book.add(gutter)

  // — hots: the same two ids the act's law knows —
  // the cover (now the leaf) answers 'mystBook'; the right page answers
  // 'mystPage'; the landed inscription and the spine never answer.
  const hots = [
    { mesh: cover, id: 'mystBook', node: 'book' },
    { mesh: page, id: 'mystPage', node: 'book' },
  ]

  // openT: 0 = closed, 1 = open. pose() SNAPS (the audit hook reads Box3
  // immediately after; a snap keeps that contract), update() EASES toward
  // whatever pose() last asked for — the frame loop calls both, so the
  // creak plays over a swing, not a cut.
  let openT = 0
  let openTarget = 0

  const applyPose = () => {
    const t = smoothstep(openT)
    coverHinge.rotation.z = Math.PI * t
    // The dolly rides the VOLUME'S CENTRE, not the spine: closed, the book is
    // the cover hanging right of the hinge (local x 0.75); open, the spread is
    // centred on the hinge. World centre = the group's -0.34 yaw applied to
    // that local point, so the cover never leaves frame mid-swing (audit #1's
    // crop was a camera aimed at the spine while the mass sat to its right).
    const lx = 0.75 * (1 - t)
    const cx = lx * Math.cos(0.34)
    const cz = lx * Math.sin(0.34)
    // elevation ~42° at both ends: the gold face and the printed page read,
    // not edge-on; the closed book sits whole in frame, the spread fits wide.
    // mid-swing the leaf stands up toward the lens, so the dolly pulls back a
    // fifth at t=0.5 and returns — no corner cropped mid-air (audit shot 10).
    const pull = 1 + 0.22 * Math.sin(Math.PI * t)
    cam.position.set((cx + 0.35 * (1 - t)) * pull, (1.65 + 0.7 * t) * pull, (cz + 1.6 + 0.8 * t) * pull)
    cam.lookAt(cx, 0.15, cz)
    cam.updateMatrixWorld(true)
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
  }

  const pose = (stage) => {
    // The hinge is ONE-WAY (#12140): there is no close path in the act, and a
    // fresh act must begin closed even if bookFlight left the rig open — so
    // 'closed' snaps, 'open' eases in update().
    if (stage === 'closed') {
      openT = 0
      openTarget = 0
    } else {
      openTarget = 1
    }
    applyPose()
  }

  const update = (dt) => {
    if (openT === openTarget) return
    const step = dt / OPEN_SWING
    openT = openTarget > openT ? Math.min(openT + step, openTarget) : Math.max(openT - step, openTarget)
    applyPose()
  }

  applyPose()
  return { scene, cam, pose, update, hots }
}