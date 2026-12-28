// bookScene.js — the Book of Myst, the 1993 opening act (#11978, scout round 38).
//
// In Cyan's Myst the player's first playable moment is the book itself: a black
// volume lying in the dark, opened by a click, its right page holding the
// island — and a hand laid on that image is what pulls you through. This repo
// opened with the fall already happened ("You fall through the starless dark…")
// and never showed the object the whole game is named for. This module is that
// object: its own scene, its own camera, its own two hot meshes, so the island
// rig never has to know it exists.
//
// Everything is synthesized in code (ART.md rule 1): the cover's gold leaf, the
// left page's inscription and the right page's painted island are canvas
// textures; the meshes are unlit (MeshBasicMaterial) so the book reads in the
// starless dark without borrowing the island's sun. The right page's palette is
// the look page's joinery — rose sky over teal sea, the dock's pilings in the
// foreground — the island as the book promises it.
import * as THREE from 'three'

const tex = (w, h, draw) => {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d'))
  const t = new THREE.CanvasTexture(cv)
  // The canvas was painted in sRGB; without the flag three reads the pixels as
  // linear and the output pass lifts every dark value (the "black" cover rendered
  // tan, the paper blown white).
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// The cover: near-black leather, a double gold rule, and the title in leaf.
const coverTexture = () => tex(512, 704, (g) => {
  g.fillStyle = '#161009'
  g.fillRect(0, 0, 512, 704)
  for (let i = 0; i < 2600; i++) { // leather grain
    g.fillStyle = `rgba(${40 + (i % 17)},${28 + (i % 11)},${16 + (i % 7)},0.16)`
    g.fillRect((i * 61) % 512, (i * 149) % 704, 2, 2)
  }
  g.strokeStyle = '#8a6a2c'
  g.lineWidth = 5
  g.strokeRect(34, 34, 444, 636)
  g.lineWidth = 2
  g.strokeRect(46, 46, 420, 612)
  g.fillStyle = '#c9a24a'
  g.font = '700 92px Georgia, "Times New Roman", serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('M Y S T', 256, 330)
  g.strokeStyle = '#8a6a2c'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(150, 402); g.lineTo(362, 402)
  g.stroke()
})

// The left page: Atrus addressing the reader who found the book.
const leftPageTexture = () => tex(512, 704, (g) => {
  g.fillStyle = '#cbbb98'
  g.fillRect(0, 0, 512, 704)
  const edge = g.createLinearGradient(0, 0, 512, 0)
  edge.addColorStop(0, 'rgba(90,70,40,0.35)')
  edge.addColorStop(0.12, 'rgba(90,70,40,0)')
  edge.addColorStop(0.88, 'rgba(90,70,40,0)')
  edge.addColorStop(1, 'rgba(90,70,40,0.35)')
  g.fillStyle = edge
  g.fillRect(0, 0, 512, 704)
  for (let i = 0; i < 900; i++) { // paper tooth
    g.fillStyle = `rgba(120,100,70,${0.05 + (i % 5) * 0.01})`
    g.fillRect((i * 97) % 512, (i * 211) % 704, 2, 1)
  }
  g.fillStyle = '#3a2c18'
  g.font = 'italic 30px Georgia, "Times New Roman", serif'
  g.textAlign = 'center'
  const lines = [
    'To the reader whom',
    'the book has chosen:',
    'these pages are my',
    'life, set down so',
    'that you may read',
    'it. Lay your hand',
    'upon the image,',
    'and come to the',
    'island.',
  ]
  lines.forEach((ln, i) => g.fillText(ln, 256, 168 + i * 46))
  g.font = 'italic 34px Georgia, "Times New Roman", serif'
  g.fillText('— A.', 330, 620)
})

// The right page: the island as the book promises it — rose sky over teal sea,
// the cliff wall and the dock's pilings in the foreground (the look page's
// joinery, painted the way a 1993 plate painter would).
const rightPageTexture = () => tex(512, 704, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 420)
  sky.addColorStop(0, '#8e4a3e')
  sky.addColorStop(0.6, '#c07a5e')
  sky.addColorStop(1, '#d99a72')
  g.fillStyle = sky
  g.fillRect(0, 0, 512, 420)
  const sea = g.createLinearGradient(0, 420, 0, 704)
  sea.addColorStop(0, '#4d8579')
  sea.addColorStop(1, '#2e5d55')
  g.fillStyle = sea
  g.fillRect(0, 420, 512, 284)
  // the far headland
  g.fillStyle = '#6e4438'
  g.beginPath()
  g.moveTo(0, 420); g.lineTo(0, 356); g.lineTo(96, 372); g.lineTo(168, 420)
  g.closePath(); g.fill()
  // the cliff wall with the stair cut into it
  g.fillStyle = '#54382c'
  g.beginPath()
  g.moveTo(300, 420); g.lineTo(322, 168); g.lineTo(402, 128); g.lineTo(512, 176); g.lineTo(512, 420)
  g.closePath(); g.fill()
  g.fillStyle = '#3f2a20'
  g.fillRect(392, 208, 26, 212) // the stair's shadow cut
  // dock planks and pilings, foreground left
  g.fillStyle = '#7a4a26'
  g.beginPath()
  g.moveTo(0, 560); g.lineTo(252, 520); g.lineTo(252, 560); g.lineTo(0, 610)
  g.closePath(); g.fill()
  g.fillStyle = '#4e2f18'
  for (const x of [40, 116, 192]) g.fillRect(x, 560, 18, 120)
  g.strokeStyle = 'rgba(214,150,96,0.5)'
  g.lineWidth = 2
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 572 + i * 9); g.lineTo(252, 532 + i * 8); g.stroke() }
  // the book's own grain over the plate
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(60,40,24,${0.04 + (i % 4) * 0.01})`
    g.fillRect((i * 83) % 512, (i * 197) % 704, 2, 1)
  }
})

// Build the book's own world: scene + camera + the two poses + hot meshes.
// `hots` entries wear the same { mesh, id, node } shape the island rig's hot
// list uses (node 'book'), so pick/tap/thumb-rescue treat them as spots.
export const buildBookScene = () => {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#070503') // the starless dark
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 60)

  const leather = new THREE.MeshBasicMaterial({ color: '#1a120a' })
  const leaf = new THREE.MeshBasicMaterial({ map: coverTexture() })

  // --- closed: the volume lies in the dark, cover to the sky --------------
  const closed = new THREE.Group()
  const pages = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.96), new THREE.MeshBasicMaterial({ color: '#b9ac8c' }))
  const cover = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 2.06), [leather, leather, leaf, leather, leather, leather])
  cover.position.y = 0.14
  cover.userData.spot = 'mystBook'
  closed.add(pages, cover)
  closed.rotation.y = -0.34 // the book's own slant on the ground, not a billboard
  scene.add(closed)

  // --- open: the spread fills the frame, inscription left, island right ----
  const open = new THREE.Group()
  const pageGeo = new THREE.PlaneGeometry(1.5, 2.06)
  const left = new THREE.Mesh(pageGeo, new THREE.MeshBasicMaterial({ map: leftPageTexture() }))
  left.position.set(-0.76, 0, 0.02)
  left.rotation.set(-0.16, 0.24, 0)
  left.userData.noPick = true
  const right = new THREE.Mesh(pageGeo, new THREE.MeshBasicMaterial({ map: rightPageTexture() }))
  right.position.set(0.76, 0, 0.02)
  right.rotation.set(-0.16, -0.24, 0)
  right.userData.spot = 'mystPage'
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.14, 0.14), leather)
  spine.position.set(0, 0, -0.04)
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.42, 2.26, 0.08), leather)
  back.position.set(0, -0.02, -0.14)
  back.rotation.x = -0.16
  open.add(back, spine, left, right)
  open.rotation.x = -0.5 // the spread leans up from the dark like a lectern
  scene.add(open)

  const pose = (stage) => {
    closed.visible = stage === 'closed'
    open.visible = stage === 'open'
    if (stage === 'closed') {
      cam.position.set(0.4, 1.5, 1.7)
      cam.lookAt(0, 0.1, 0)
    } else if (stage === 'open') {
      // far enough back that the whole spread sits in frame with margin — the
      // first seat cropped the inscription and ran the page off the bottom.
      cam.position.set(0, 1.05, 3.3)
      cam.lookAt(0, -0.05, -0.35)
    }
    cam.updateMatrixWorld(true)
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
  }
  pose(null)

  return { scene, cam, pose, hots: [{ mesh: cover, id: 'mystBook', node: 'book' }, { mesh: right, id: 'mystPage', node: 'book' }] }
}