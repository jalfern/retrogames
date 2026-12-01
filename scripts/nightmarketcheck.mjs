// nightmarketcheck — self-verifying harness for public/demos/nightmarket.html
// (NIGHT MARKET: interactive Taipei-style night market street in raw WebGL2).
//
// Proves five things:
//   1. DEMO LAW — single self-contained HTML, zero external libraries/assets,
//      100dvh alongside 100vh, honest Gemini 4 Neon credits + feedback.js,
//      not in src/config/games.js, linked in index.html, inventoried in README.md.
//   2. BOOTS    — index card href live, WebGL2 canvas + __nightmarketTest ready,
//      rAF advancing, zero page/console errors.
//   3. SCENE    — warm glowing lanterns/signs + dark night sky + wet pavement
//      rendered pixels, crowds walking, steam rising, sizzle sparks live.
//   4. INTERACT — pointer drag looks around, W walks down the street, stopping
//      at a stall frames the counter & opens the stall card, ordering triggers
//      a sizzle/steam burst and increments tasted count, leaving closes card.
//   5. PHONE    — 390x844 mobile viewport boots clean, paints, shows touch walk
//      controls, and keeps #hud clear of #credits-tag.
//
// Usage: DEV_PORT=5184 npm run nightmarketcheck [-- --shots <dir>]

import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5173')
const shots = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/nightmarket'))
mkdirSync(shots, { recursive: true })

const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'nightmarket.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  const tag = cond ? '  ok  ' : '  FAIL'
  console.log(`${tag} ${name}${detail ? ' — ' + detail : ''}`)
  if (cond) pass++; else fail++
}

/* ---------------- 1. Static Demo Law ---------------- */
console.log('nightmarket: demo law')
const demoPath = resolve(ROOT, 'public/demos/nightmarket.html')
const idxPath = resolve(ROOT, 'public/demos/index.html')
const readmePath = resolve(ROOT, 'public/demos/README.md')
const gamesPath = resolve(ROOT, 'src/config/games.js')

ok('law: nightmarket.html exists', existsSync(demoPath))
const html = readFileSync(demoPath, 'utf8')
const idxHtml = readFileSync(idxPath, 'utf8')
const readmeMd = readFileSync(readmePath, 'utf8')
const gamesJs = readFileSync(gamesPath, 'utf8')

const extLinks = html.match(/(src|href)\s*=\s*["']https?:\/\//gi) || []
ok('law: zero external scripts or asset URLs', extLinks.length === 0, extLinks.join(', '))
ok('law: zero external WebGL engine libraries', !/three(\.min)?\.js|babylon|regl|twgl/i.test(html))
ok('law: carries visible-viewport 100dvh alongside 100vh', /height:\s*100vh;\s*height:\s*100dvh/.test(html))
ok('law: loads credits.js and feedback.js relatively',
  /<script src="credits\.js"><\/script>/.test(html) && /<script src="feedback\.js"><\/script>/.test(html))
ok('law: declares honest Gemini 4 Neon + Antigravity CLI credit',
  /model:\s*'Gemini 4 Neon'/.test(html) && /where:\s*'via Antigravity CLI'/.test(html) && !/Qwen3\.8-|Mac Studio/.test(html))
ok('law: not registered in src/config/games.js', !/nightmarket/i.test(gamesJs))
ok('law: index.html carries card, href wiring, and DEMO_INDEX entry',
  /<a class="card" id="nightmarket"/.test(idxHtml) &&
  /getElementById\('nightmarket'\)\.href\s*=\s*base\s*\+\s*'nightmarket\.html'/.test(idxHtml) &&
  /el:\s*'nightmarket'/.test(idxHtml))
ok('law: public/demos/README.md inventories nightmarket.html',
  /nightmarket\.html/.test(readmeMd) && /NIGHT MARKET/.test(readmeMd))

/* ---------------- Browser Verification ---------------- */
await requireDevServer(BASE)
const browser = await launch()
const pageErrors = []

try {
  console.log('nightmarket: boots & index card')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => pageErrors.push('pageerror: ' + e.message))
  page.on('response', (r) => {
    if (r.status() >= 400 && !/\/favicon\.ico(\?|$)/.test(r.url()) && !relayNoise(null, { url: r.url() })) {
      pageErrors.push(`http ${r.status()}: ${r.url()}`)
    }
  })
  page.on('console', (m) => {
    if (m.type() !== 'error' || relayNoise(m.text())) return
    if (/Failed to load resource: the server responded with a status of 404/.test(m.text())) return
    pageErrors.push('console: ' + m.text())
  })

  await page.goto(BASE + 'index.html', { waitUntil: 'load' })
  const cardHref = await page.evaluate(() => {
    const el = document.getElementById('nightmarket')
    return el ? el.href : null
  })
  ok('index: #nightmarket card has live clickable href', !!cardHref && cardHref.endsWith('nightmarket.html'), String(cardHref))

  await page.goto(URL_DEMO, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__nightmarketTest && window.__nightmarketTest.ready, null, { timeout: 15000 })
  const f0 = await page.evaluate(() => window.__nightmarketTest.frames)
  const advancing = await page.waitForFunction((k) => window.__nightmarketTest.frames >= k, f0 + 14, { timeout: 10000 })
    .then(() => true).catch(() => false)
  ok('boots: ready + rAF advancing', advancing, `frames ${f0} -> ${await page.evaluate(() => window.__nightmarketTest.frames)}`)

  const creditsTag = await page.evaluate(() => (document.getElementById('credits-tag') || {}).textContent || '')
  ok('boots: credits tag names GEMINI (not QWEN)', /BUILT BY GEMINI/.test(creditsTag) && !/QWEN/.test(creditsTag), creditsTag)

  /* ---------------- 3. Visual Pixels & Living World ---------------- */
  console.log('nightmarket: scene & atmosphere')
  await page.screenshot({ path: resolve(shots, '01-entrance.png') })

  async function sampleCanvasStats() {
    return page.evaluate(() => {
      const cv = document.getElementById('scene')
      const gl = cv.getContext('webgl2')
      const w = cv.width, h = cv.height
      const buf = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
      let sumLum = 0, warmGlow = 0, coolNeon = 0, darkNight = 0, count = 0
      let hash = 2166136261
      for (let y = 0; y < h; y += 6) {
        for (let x = 0; x < w; x += 6) {
          const i = (y * w + x) * 4
          const r = buf[i], g = buf[i + 1], b = buf[i + 2]
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
          sumLum += lum
          if (r > 165 && r > b + 35) warmGlow++
          if ((g > 130 || b > 140) && b + g > r * 1.45) coolNeon++
          if (lum < 48) darkNight++
          hash = Math.imul(hash ^ ((r << 16) | (g << 8) | b), 16777619)
          count++
        }
      }
      return {
        avgLum: sumLum / Math.max(1, count),
        warmFrac: warmGlow / Math.max(1, count),
        coolFrac: coolNeon / Math.max(1, count),
        darkFrac: darkNight / Math.max(1, count),
        hash: hash >>> 0,
      }
    })
  }

  const entranceStats = await sampleCanvasStats()
  ok('pixels: entrance renders rich night-market scene (warm lights + dark night)',
    entranceStats.avgLum > 18 && entranceStats.avgLum < 190 && entranceStats.warmFrac > 0.04 && entranceStats.darkFrac > 0.10,
    `avgLum=${entranceStats.avgLum.toFixed(1)} warm=${(entranceStats.warmFrac * 100).toFixed(1)}% dark=${(entranceStats.darkFrac * 100).toFixed(1)}%`)

  // Verify crowd & steam particles are alive and moving
  const snap1 = await page.evaluate(() => ({
    crowd: window.__nightmarketTest.crowd(),
    particles: window.__nightmarketTest.particles(),
    stalls: window.__nightmarketTest.stalls(),
  }))
  await page.waitForTimeout(350)
  const snap2 = await page.evaluate(() => ({
    crowd: window.__nightmarketTest.crowd(),
    particles: window.__nightmarketTest.particles(),
  }))
  const crowdMoved = snap1.crowd.sampleZ.some((z, i) => Math.abs(z - snap2.crowd.sampleZ[i]) > 0.02)
  const steamMoved = snap1.particles.sampleSteamY.some((y, i) => Math.abs(y - snap2.particles.sampleSteamY[i]) > 0.02)
  ok('world: 8 hero stalls + 42 shoppers + 16 vendors',
    snap1.stalls.length === 8 && snap1.crowd.count >= 40 && snap1.crowd.vendorCount >= 16,
    `stalls=${snap1.stalls.length} crowd=${snap1.crowd.count} vendors=${snap1.crowd.vendorCount}`)
  ok('world: crowd walks along the street', crowdMoved, `${snap1.crowd.sampleZ[0]} -> ${snap2.crowd.sampleZ[0]}`)
  ok('world: steam plumes rise & sizzle sparks active',
    steamMoved && snap1.particles.steamCount >= 300 && snap1.particles.sparkCount >= 150,
    `steam=${snap1.particles.steamCount} sparks=${snap1.particles.sparkCount}`)

  /* ---------------- 4. Navigation & Stall Stopping ---------------- */
  console.log('nightmarket: wander & stop at stalls')
  const yawBefore = await page.evaluate(() => window.__nightmarketTest.pose().yaw)
  await page.mouse.move(640, 360)
  await page.mouse.down()
  await page.mouse.move(760, 340, { steps: 6 })
  await page.mouse.up()
  const yawAfter = await page.evaluate(() => window.__nightmarketTest.pose().yaw)
  ok('interact: pointer drag turns camera look', Math.abs(yawAfter - yawBefore) > 0.15,
    `yaw ${yawBefore.toFixed(2)} -> ${yawAfter.toFixed(2)}`)

  // Reset facing down the street and walk forward with W
  await page.evaluate(() => window.__nightmarketTest.setPose({ x: 0, z: 0.5, yaw: 0, pitch: 0.02 }))
  const zBefore = await page.evaluate(() => window.__nightmarketTest.pose().z)
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(450)
  await page.keyboard.up('KeyW')
  const zAfter = await page.evaluate(() => window.__nightmarketTest.pose().z)
  ok('interact: W key walks forward down the market street', zAfter < zBefore - 0.5,
    `z ${zBefore.toFixed(2)} -> ${zAfter.toFixed(2)}`)

  // Mid-street shot looking down the bustling lantern canyon
  await page.evaluate(() => window.__nightmarketTest.setPose({ x: 0.15, z: -18.0, yaw: 0.02, pitch: 0.05 }))
  await page.waitForTimeout(80)
  await page.screenshot({ path: resolve(shots, '02-midstreet.png') })
  const midStats = await sampleCanvasStats()
  ok('pixels: mid-street view differs from entrance', midStats.hash !== entranceStats.hash && midStats.warmFrac > 0.05,
    `warm=${(midStats.warmFrac * 100).toFixed(1)}%`)

  // Stop at Oyster Omelette stall (index 1)
  const stopPose = await page.evaluate(() => window.__nightmarketTest.stopAtStall(1, true))
  await page.waitForTimeout(120)
  const cardOpen = await page.evaluate(() => ({
    open: document.getElementById('stall-card').classList.contains('open'),
    zh: document.getElementById('sc-zh').textContent,
  }))
  ok('interact: stopping at stall opens counter card & frames stall',
    stopPose.stoppedStall === 1 && cardOpen.open && cardOpen.zh === '蚵仔煎',
    `stopped=${stopPose.stoppedStall} zh=${cardOpen.zh}`)
  await page.screenshot({ path: resolve(shots, '03-stall-oyster.png') })

  // Order / trigger sizzle burst
  const ord = await page.evaluate(() => window.__nightmarketTest.orderCurrent())
  const stAfterOrder = await page.evaluate(() => window.__nightmarketTest.stalls()[1])
  ok('interact: ordering triggers sizzle boost & logs tasted dish',
    ord && ord.tasted === true && ord.tastedCount === 1 && stAfterOrder.sizzleBoost > 0.5,
    `tastedCount=${ord && ord.tastedCount} sizzleBoost=${stAfterOrder.sizzleBoost.toFixed(2)}`)
  await page.waitForTimeout(160)
  await page.screenshot({ path: resolve(shots, '04-stall-sizzle.png') })

  // Stop at Pepper Bun stall (index 0) and then leave
  await page.evaluate(() => window.__nightmarketTest.stopAtStall(0, true))
  await page.waitForTimeout(80)
  await page.screenshot({ path: resolve(shots, '05-stall-pepperbun.png') })
  const leftPose = await page.evaluate(() => window.__nightmarketTest.leaveStall())
  const cardClosed = await page.evaluate(() => !document.getElementById('stall-card').classList.contains('open'))
  ok('interact: leaving stall closes card', leftPose.stoppedStall === -1 && cardClosed)

  ok('desktop: zero page/console errors', pageErrors.length === 0, pageErrors[0] || '')

  /* ---------------- 5. Phone 390x844 Layout ---------------- */
  console.log('nightmarket: phone 390x844')
  const phoneErrors = []
  const pCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const pPage = await pCtx.newPage()
  pPage.on('pageerror', (e) => phoneErrors.push('pageerror: ' + e.message))
  await pPage.goto(URL_DEMO, { waitUntil: 'load' })
  await pPage.waitForFunction(() => !!window.__nightmarketTest && window.__nightmarketTest.ready, null, { timeout: 15000 })
  await pPage.waitForFunction(() => window.__nightmarketTest.frames > 10, null, { timeout: 8000 })
  await pPage.screenshot({ path: resolve(shots, '06-phone-portrait.png') })

  const phoneCheck = await pPage.evaluate(() => {
    const hud = document.getElementById('hud').getBoundingClientRect()
    const tag = document.getElementById('credits-tag').getBoundingClientRect()
    const tw = getComputedStyle(document.getElementById('touch-walk')).display
    const ox = Math.min(hud.right, tag.right) - Math.max(hud.left, tag.left)
    const oy = Math.min(hud.bottom, tag.bottom) - Math.max(hud.top, tag.top)
    const cv = document.getElementById('scene')
    const gl = cv.getContext('webgl2')
    const buf = new Uint8Array(cv.width * cv.height * 4)
    gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    let nonBlack = 0, tot = 0
    for (let i = 0; i < buf.length; i += 400) {
      if (buf[i] + buf[i + 1] + buf[i + 2] > 24) nonBlack++
      tot++
    }
    return {
      clear: ox <= 0 || oy <= 0,
      ox, oy, tw,
      litFrac: nonBlack / Math.max(1, tot),
    }
  })
  ok('phone 390x844: boots, paints, shows touch walk, #hud clear of #credits-tag',
    phoneErrors.length === 0 && phoneCheck.litFrac > 0.3 && phoneCheck.clear && phoneCheck.tw !== 'none',
    `lit=${(phoneCheck.litFrac * 100).toFixed(0)}% clear=${phoneCheck.clear} touchWalk=${phoneCheck.tw} errs=${phoneErrors.length}`)
  await pCtx.close()
} finally {
  await browser.close()
}

console.log(`\nnightmarketcheck: ${pass}/${pass + fail} green${fail ? ` (${fail} FAILED)` : ''} — shots in ${shots}`)
process.exit(fail ? 1 : 0)
