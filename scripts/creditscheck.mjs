// creditscheck — harness for the demo credits cards (#674).
//
//   npm run creditscheck
//
// Proves three things about BUILT BY #674:
//   1. BOOTS   — index + one demo load in headless Chrome with zero page
//                errors and the credits machinery mounted.
//   2. RULES   — every demo (ocean/shore/campfire/mountains) carries a
//                complete window.DEMO_CREDITS config (name/accent/issues/span/
//                shipped/assist/note), loads credits.js, and assist is
//                solo|guided; the index DEMO_INDEX agrees with each demo's
//                own config field-for-field; credits.js is the single source
//                for model + machine (demos never hardcode either); the
//                demos-law holds (no absolute external scripts, nothing
//                registered in games.js).
//   3. WIN     — the tag opens the card, the card names model, machine,
//                issue link, span and help level, tap + ESC close it, and the
//                index stamps one built-by line per card plus the factory line.
//
// Proven-fail mutant (ran by hand once, restore after): delete the
// `issues: [521, 616],` line from shore.html -> "shore: config complete"
// and "index agrees with shore" both go red.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright-core')) } catch {
  console.error('playwright-core is not installed. Run `npm install` first.')
  process.exit(1)
}

const PORT = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '9381'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DEMOS = ['clownfish-opus', 'clownfish-mistral', 'clownfish-qwen4', 'livingreef-mistral', 'livingreef-qwen4', 'bayflight-qwen4', 'bayflight-mistral', 'bayflight-glimmer', 'ocean', 'shore', 'campfire', 'mountains', 'storm', 'reef', 'planet', 'planet-qwen4', 'blackhole', 'neonrain', 'volcano', 'deepglass', 'stickwalk', 'physicswalk', 'learnedwalk', 'horse', 'horse-gemini', 'furlong', 'fox-gemini', 'fox', 'horse-gemini-hd', 'starry-night', 'koi', 'fireflymeadow', 'tidepool', 'lanternriver', 'orrery', 'snowglobe', 'bonsai', 'nightmarket', 'aurora', 'cranes', 'koi-neon', 'tidepool-qwen4', 'murmuration', 'watchmovement', 'watchmovement-oneshot', 'pelican-boardwalk', 'xmas-santa', 'citywalk-qwen4', 'citywalk-flash', 'citywalk-inkling', 'citysketch-inkling', 'citysketch-flash', 'citysketch-qwen4', 'citysketch-qwen4-webgl', 'xmas-fire', 'xmas-presents', 'xmas-treats', 'balloondawn-inkling', 'snowviaduct-inkling', 'inkwater-inkling', 'inkwater-qwen4', 'balloondawn-qwen4', 'snowviaduct-qwen4', 'origami-qwen4', 'origami-inkling', 'gossamer', 'deeptime', 'escapement']
const LAB_PAGES = ['weightsurgery']

const results = []
const ok = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

function evalConfig(html, key) {
  const m = html.match(new RegExp('window\\.' + key + '\\s*=\\s*(\\{[\\s\\S]*?\\})\\s*;'))
  if (!m) return null
  try {
    const win = {}
    new Function('window', 'window.' + key + ' = ' + m[1])(win)
    return win[key]
  } catch { return null }
}

const cfgs = {}
let pageErrsTotal = 0

function staticLayer() {
  const creditsPath = resolve(ROOT, 'public/demos/credits.js')
  ok('credits.js exists', existsSync(creditsPath))
  const cj = readFileSync(creditsPath, 'utf8')
  ok('credits.js is the model source (names the model once)', /MODEL\s*=\s*'Qwen/.test(cj))
  ok('credits.js names the machine', /Mac Studio/.test(cj))
  ok('credits.js carries tag + card + index modes',
    /credits-tag/.test(cj) && /credits-card/.test(cj) && /credits-factory/.test(cj))
  ok('credits.js animates the card open (fade + rise keyframes)',
    /@keyframes cc-fade\{from\{opacity:0\}\}/.test(cj) &&
    /@keyframes cc-rise\{from\{opacity:0;transform:translateY\(2px\)\}\}/.test(cj) &&
    /#credits-card\.open\{[^}]*animation:cc-fade/.test(cj) &&
    /#credits-card\.open \.cc-box\{animation:cc-rise/.test(cj))
  ok('credits.js respects prefers-reduced-motion',
    /@media \(prefers-reduced-motion:reduce\)\{[^}]*animation:none/.test(cj))
  ok('credits.js sizes a 32px tap target + safe-area insets',
    /min-height:32px/.test(cj) &&
    /env\(safe-area-inset-left\)/.test(cj) && /env\(safe-area-inset-bottom\)/.test(cj))
  ok('credits.js keeps the caption clear of the tag (#1078)',
    /function reserveCaption\(\)/.test(cj) &&
    /maxWidth/.test(cj) && /addEventListener\('resize', reserveCaption\)/.test(cj))
  // #737 demo half: every demo page carries the FEEDBACK button injector too.
  // Derive the list from the directory (new demos are covered the day they land),
  // index.html excluded — the gallery is not a demo title, so no button there.
  const fbPath = resolve(ROOT, 'public/demos/feedback.js')
  ok('feedback.js exists', existsSync(fbPath))
  const DEMO_FILES = readdirSync(resolve(ROOT, 'public/demos'))
    .filter((f) => f.endsWith('.html') && f !== 'index.html')
    .map((f) => f.replace(/\.html$/, ''))
    .filter((d) => !LAB_PAGES.includes(d))
  for (const d of DEMO_FILES) {
    const html = readFileSync(resolve(ROOT, `public/demos/${d}.html`), 'utf8')
    ok(`${d}: loads feedback.js (relative)`, /<script src="feedback\.js">/.test(html))
  }

  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  // #9128: a demo is "registered" when its slug is a whole path segment of a
  // registry entry. The old substring test made `/sandstorm-sortie` trip the
  // `storm` demo's law check — an unrelated game failed every demo PR.
  const regPaths = [...reg.matchAll(/path:\s*['"]([^'"]+)['"]/gi)].map(m => m[1].toLowerCase())
  const registered = d => regPaths.some(p => p.split('/').includes(d.toLowerCase()))

  for (const d of DEMOS) {
    const p = resolve(ROOT, `public/demos/${d}.html`)
    const html = readFileSync(p, 'utf8')
    cfgs[d] = evalConfig(html, 'DEMO_CREDITS')
    ok(`${d}: loads credits.js (relative)`, new RegExp('<script src="credits\\.js">').test(html))
    ok(`${d}: has a DEMO_CREDITS config`, !!cfgs[d])
    if (!cfgs[d]) continue
    const c = cfgs[d]
    const guestOk = !c.builder || (typeof c.builder.model === 'string' && c.builder.model.length > 1 &&
      typeof c.builder.where === 'string' && c.builder.where.length > 2)
    const issuesOk = Array.isArray(c.issues) && (c.builder ? true : c.issues.length > 0)
    const complete = c.name && /^#[0-9a-fA-F]{6}$/.test(c.accent || '') &&
      guestOk && issuesOk &&
      typeof c.span === 'string' && /~\d+ h/.test(c.span) &&
      /^\d{4}-\d{2}-\d{2}$/.test(c.shipped || '') &&
      ['solo', 'guided'].includes(c.assist) && (c.note || '').length > 8
    ok(`${d}: config complete (name/accent/issues/span/shipped/assist/note)`, complete, JSON.stringify(c))
    ok(`${d}: does not hardcode house model or machine`, !/Qwen3\.8-|Mac Studio/.test(html))
    ok(`${d}: not registered in games.js (demos law)`, !registered(d))
    const ext = html.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
    ok(`${d}: self-contained (no absolute external scripts/links)`, ext.length === 0, ext.join(' '))
  }

  const idxHtml = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  const idx = evalConfig(idxHtml, 'DEMO_INDEX')
  ok('index: has a DEMO_INDEX config', !!idx && Array.isArray(idx.demos))
  ok('index: loads credits.js', /<script src="credits\.js">/.test(idxHtml))
  if (idx) {
    const cardIds = [...idxHtml.matchAll(/<a class="card" id="([\w-]+)"/g)].map(m => m[1])
    ok('index: DEMO_INDEX covers every card',
      cardIds.length > 0 && cardIds.every(id => idx.demos.some(d => d.el === id)) &&
      idx.demos.every(d => cardIds.includes(d.el)),
      `cards=${cardIds} index=${idx.demos.map(d => d.el)}`)
    for (const d of idx.demos) {
      if (LAB_PAGES.includes(d.el)) continue
      const c = cfgs[d.el]
      if (!c) { ok(`index agrees with ${d.el}`, false, 'no demo config'); continue }
      ok(`index agrees with ${d.el} (issues/span/assist/builder)`,
        JSON.stringify(d.issues) === JSON.stringify(c.issues) &&
        d.span === c.span && d.assist === c.assist &&
        JSON.stringify(d.builder || null) === JSON.stringify(c.builder || null),
        `${JSON.stringify(d)} vs ${JSON.stringify({ builder: c.builder, issues: c.issues, span: c.span, assist: c.assist })}`)
    }
    // #5449: the model-test cards sit together by round, and every one of
    // them says which model built it at a glance (chip beside the title).
    {
      const at = (id) => cardIds.indexOf(id)
      const contiguous = (ids) =>
        ids.every((id, k) => at(id) >= 0 && (k === 0 || at(ids[k - 1]) === at(id) - 1))
      ok('index: round-1 cards contiguous in card order (inkling, qwen4, flash)',
        contiguous(['citywalk-inkling', 'citywalk-qwen4', 'citywalk-flash']))
      ok('index: round-2 cards contiguous after round 1 (inkling, flash — qwen4 may slot in)',
        at('citysketch-inkling') > at('citywalk-flash') &&
        at('citysketch-flash') - at('citysketch-inkling') <= 2)
      const labels = [...idxHtml.matchAll(/<p class="grouplabel">([\s\S]*?)<\/p>/g)].map(m => m[1])
      ok('index: model-test group labels present and named (rounds 1-7)',
        labels.length === 7 && /ROUND 1 — CITY WALK/.test(labels[0]) &&
        /ROUND 2 — CITY SKETCH/.test(labels[1]) && /ROUND 3 — CITY SKETCH/.test(labels[2]) &&
        /ROUND 4 — BALLOON DAWN/.test(labels[3]) && /ROUND 5 — BAY FLIGHT/.test(labels[4]) &&
        /ROUND 6 — CLOWNFISH/.test(labels[5]) && /ROUND 7 — LIVING REEF/.test(labels[6]))
      const block = (id) => {
        const m = idxHtml.match(new RegExp('<a class="card" id="' + id + '"[\\s\\S]*?</a>'))
        return m ? m[0] : ''
      }
      ok('index: every model-test card wears its model chip',
        /class="mchip m-inkling"/.test(block('citywalk-inkling')) &&
        /class="mchip m-qwen4"/.test(block('citywalk-qwen4')) &&
        /class="mchip m-flash"/.test(block('citywalk-flash')) &&
        /class="mchip m-inkling"/.test(block('citysketch-inkling')) &&
        /class="mchip m-flash"/.test(block('citysketch-flash')))
      ok('index: the three chip classes are styled',
        /\.m-inkling\s*\{/.test(idxHtml) && /\.m-qwen4\s*\{/.test(idxHtml) && /\.m-flash\s*\{/.test(idxHtml))
      if (!existsSync(resolve(ROOT, 'public/demos/citysketch-qwen4.html'))) {
        ok('index: #5445 insertion marker kept while citysketch-qwen4 is unshipped',
          /#5445 SLOT[\s\S]*?-->/.test(idxHtml))
      } else {
        ok('index: #5445 card sits inside the round-2 group',
          at('citysketch-qwen4') > at('citysketch-inkling') &&
          (at('citysketch-qwen4') === at('citysketch-inkling') + 1 ||
            at('citysketch-qwen4') === at('citysketch-flash') - 1))
      }
    }
  }
}

async function browserLayer() {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/p${process.env.DEV_PORT || 5173}/creditscheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/p${process.env.DEV_PORT || 5173}/creditscheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }
  try {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } })

    // --- index page ---
    const page = await ctx.newPage()
    const errs = []
    page.on('pageerror', e => errs.push('pageerror: ' + e.message))
    page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().split('\n')[0]) })
    await page.goto('file://' + resolve(ROOT, 'public/demos/index.html'), { waitUntil: 'load' })
    ok('index boots with zero page errors', errs.length === 0, errs[0])
    const stamped = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('a.card')]
      const entries = (window.DEMO_INDEX && window.DEMO_INDEX.demos) || []
      const byId = Object.fromEntries(entries.map(e => [e.el, e]))
      const rows = cards.map(c => ({
        id: c.id,
        text: (c.querySelector('.credits-built') || {}).textContent || '',
        guest: !!(byId[c.id] && byId[c.id].builder),
        builderModel: byId[c.id] && byId[c.id].builder ? byId[c.id].builder.model : null,
      }))
      const fact = document.getElementById('credits-factory')
      return {
        perCard: rows.length,
        allStamped: rows.every(r => {
          if (!/(SOLO|GUIDED)/.test(r.text)) return false
          if (r.guest) {
            return r.text.toUpperCase().includes('BUILT BY ' + r.builderModel.toUpperCase()) &&
              (/(#\d+|GUEST BRIEF)/.test(r.text))
          }
          return /#\d+/.test(r.text) && /BUILT BY QWEN/.test(r.text)
        }),
        factory: fact ? fact.textContent : '',
        links: [...document.querySelectorAll('a.card .credits-built a')].map(a => a.getAttribute('href')),
      }
    })
    ok('index: every card carries a built-by line (solo/guided + builder + origin)',
      stamped.perCard === DEMOS.length + LAB_PAGES.length && stamped.allStamped, `${stamped.perCard} cards`)
    ok('index: factory line names model + machine',
      /Qwen3\.8-/.test(stamped.factory) && /MAC STUDIO/i.test(stamped.factory), stamped.factory)
    ok('index: every issue link points at the repo',
      stamped.links.length > 0 && stamped.links.every(h => /^https:\/\/github\.com\/jalfern\/retrogames\/issues\/\d+$/.test(h)),
      stamped.links.join(' '))
    pageErrsTotal += errs.length

    // --- one demo: tag opens the card. ?feedback=1: the real relay probe can
    // never win CORS from file://, and the console would log the blocked fetch —
    // the probe's real paths are gated in feedbackcheck (Node) and on prod. ---
    const page2 = await ctx.newPage()
    const errs2 = []
    page2.on('pageerror', e => errs2.push('pageerror: ' + e.message))
    page2.on('console', m => { if (m.type() === 'error') errs2.push('console: ' + m.text().split('\n')[0]) })
    await page2.goto('file://' + resolve(ROOT, 'public/demos/campfire.html') + '?feedback=1', { waitUntil: 'load' })
    const mounted = await page2.evaluate(() => {
      const t = document.getElementById('credits-tag')
      const c = document.getElementById('credits-card')
      return !!t && !!c && getComputedStyle(t).pointerEvents === 'auto' && !c.classList.contains('open')
    })
    ok('demo mounts a closed corner tag (clickable)', mounted)

    // #737: the demo FEEDBACK button — probe forced on (?feedback=1) because
    // file:// can never reach the cross-origin relay and CI must stay
    // deterministic; the probe-off path is gated in feedbackcheck (Node).
    const fpage = await ctx.newPage()
    const fErrs = []
    fpage.on('pageerror', e => fErrs.push('pageerror: ' + e.message))
    fpage.on('console', m => { if (m.type() === 'error') fErrs.push('console: ' + m.text().split('\n')[0]) })
    await fpage.goto('file://' + resolve(ROOT, 'public/demos/campfire.html') + '?feedback=1', { waitUntil: 'load' })
    const fbTag = await fpage.evaluate(() => {
      const t = document.getElementById('dfeedback-tag')
      const c = document.getElementById('credits-tag')
      if (!t) return { miss: true }
      const tr = t.getBoundingClientRect()
      const cr = c ? c.getBoundingClientRect() : null
      return {
        miss: false, h: tr.height,
        stacked: cr ? tr.bottom <= cr.top : false,
        panelAbsent: !document.getElementById('dfeedback-card') || !document.getElementById('dfeedback-card').classList.contains('open'),
      }
    })
    ok('demo mounts the FEEDBACK tag (probe forced on)', !fbTag.miss && fbTag.h >= 32, fbTag.miss ? 'no tag' : `height=${fbTag.h.toFixed(1)}px`)
    ok('demo FEEDBACK tag stacks above the credits tag (bottom-right column)', fbTag.stacked)
    ok('demo FEEDBACK panel stays closed until tapped', fbTag.panelAbsent)
    await fpage.click('#dfeedback-tag')
    const fbPanel = await fpage.evaluate(() => {
      const c = document.getElementById('dfeedback-card')
      return { open: c.classList.contains('open'), hasNote: !!c.querySelector('[data-feedback="note"]'), hasSend: !!c.querySelector('[data-feedback="send"]') }
    })
    ok('demo FEEDBACK tag opens the panel (note + send)', fbPanel.open && fbPanel.hasNote && fbPanel.hasSend)
    await fpage.click('#dfeedback-card', { position: { x: 8, y: 8 } })
    ok('demo FEEDBACK panel closes on tap-out', await fpage.evaluate(() => !document.getElementById('dfeedback-card').classList.contains('open')))
    ok('demo feedback mounts with zero page errors', fErrs.length === 0, fErrs[0])
    pageErrsTotal += fErrs.length
    await fpage.close()

    await page2.click('#credits-tag')
    const opened = await page2.evaluate(() => {
      const c = document.getElementById('credits-card')
      return { open: c.classList.contains('open'), text: c.textContent }
    })
    ok('tag click opens the card', opened.open)
    const txt = opened.text.replace(/\s+/g, ' ')
    ok('card names model, machine, issue, span and help level',
      /Qwen3\.8-Flash-Next-oQ4e-mtp/.test(txt) && /Mac Studio/.test(txt) &&
      /#670/.test(txt) && /~7 h/.test(txt) && /SOLO TEST/.test(txt), txt.slice(0, 160))
    ok('card links the real issue', await page2.evaluate(() =>
      (document.querySelector('#credits-card a') || {}).href === 'https://github.com/jalfern/retrogames/issues/670'))
    await page2.click('#credits-card')
    ok('tap closes the card', await page2.evaluate(() => !document.getElementById('credits-card').classList.contains('open')))
    await page2.click('#credits-tag')
    await page2.keyboard.press('Escape')
    ok('ESC closes the card', await page2.evaluate(() => !document.getElementById('credits-card').classList.contains('open')))
    ok('demo boots with zero page errors (credits included)', errs2.length === 0, errs2[0])
    pageErrsTotal += errs2.length

    // --- guest builder demo: declares its own builder honestly without false Qwen credit ---
    const gpage = await ctx.newPage()
    const gErrs = []
    gpage.on('pageerror', e => gErrs.push('pageerror: ' + e.message))
    gpage.on('console', m => { if (m.type() === 'error') gErrs.push('console: ' + m.text().split('\n')[0]) })
    await gpage.goto('file://' + resolve(ROOT, 'public/demos/horse-gemini.html') + '?feedback=1', { waitUntil: 'load' })
    const gTag = await gpage.evaluate(() => (document.getElementById('credits-tag') || {}).textContent || '')
    ok('guest demo tag names its own builder (BUILT BY GEMINI)', /BUILT BY GEMINI/.test(gTag) && !/QWEN/.test(gTag), gTag)
    await gpage.click('#credits-tag')
    const gTxt = (await gpage.evaluate(() => (document.getElementById('credits-card') || {}).textContent || '')).replace(/\s+/g, ' ')
    ok('guest demo card names Gemini + via Antigravity CLI',
      /Gemini/i.test(gTxt) && /via Antigravity CLI/i.test(gTxt) && !/Qwen/.test(gTxt), gTxt.slice(0, 160))
    pageErrsTotal += gErrs.length
    await gpage.close()

    // --- phone: 390px tap target, card fits portrait + landscape ---
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const phone = await pctx.newPage()
    const errs3 = []
    phone.on('pageerror', e => errs3.push('pageerror: ' + e.message))
    phone.on('console', m => { if (m.type() === 'error') errs3.push('console: ' + m.text().split('\n')[0]) })
    await phone.goto('file://' + resolve(ROOT, 'public/demos/campfire.html') + '?feedback=1', { waitUntil: 'load' })
    const tagH = await phone.evaluate(() => document.getElementById('credits-tag').getBoundingClientRect().height)
    ok('phone 390px: tag tap-target >= 32px tall', tagH >= 32, `height=${tagH.toFixed(1)}px`)
    const fbH = await phone.evaluate(() => {
      const t = document.getElementById('dfeedback-tag')
      return t ? t.getBoundingClientRect().height : 0
    })
    ok('phone 390px: FEEDBACK tag tap-target >= 32px tall', fbH >= 32, `height=${fbH.toFixed(1)}px`)
    const fit = async (label) => {
      await phone.click('#credits-tag')
      await phone.waitForTimeout(320)
      const r = await phone.evaluate(() => {
        const b = document.querySelector('#credits-card .cc-box').getBoundingClientRect()
        return {
          open: document.getElementById('credits-card').classList.contains('open'),
          top: b.top, bottom: b.bottom, vh: innerHeight,
          anim: getComputedStyle(document.querySelector('#credits-card .cc-box')).animationName,
        }
      })
      ok(label + ': open card fits viewport height', r.open && r.top >= 0 && r.bottom <= r.vh + 1,
        `top=${r.top.toFixed(0)} bottom=${r.bottom.toFixed(0)} vh=${r.vh}`)
      await phone.click('#credits-card')
      return r
    }
    ok('phone: card runs the open animation', (await fit('phone portrait')).anim === 'cc-rise')
    await phone.setViewportSize({ width: 844, height: 390 })
    await fit('phone landscape')
    ok('phone boots with zero page errors', errs3.length === 0, errs3[0])
    pageErrsTotal += errs3.length
    await pctx.close()

    // --- #1078: at 390px the corner tag never covers the bottom caption ---
    const octx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    for (const d of DEMOS) {
      const opage = await octx.newPage()
      const e4 = []
      opage.on('pageerror', e => e4.push(e.message))
      await opage.goto('file://' + resolve(ROOT, `public/demos/${d}.html`), { waitUntil: 'load' })
      const o = await opage.evaluate(() => {
        const t = document.getElementById('credits-tag')
        const h = document.getElementById('hud') || document.getElementById('hint')
        if (!t || !h) return { miss: true }
        const tr = t.getBoundingClientRect(), hr = h.getBoundingClientRect()
        return {
          ox: Math.min(tr.right, hr.right) - Math.max(tr.left, hr.left),
          oy: Math.min(tr.bottom, hr.bottom) - Math.max(tr.top, hr.top),
          lines: h.getClientRects().length,
        }
      })
      ok(`${d}: caption clear of tag at 390px (#1078)`,
        !o.miss && e4.length === 0 && (o.ox <= 0 || o.oy <= 0),
        o.miss ? 'missing #hud or tag' : `overlapX=${o.ox.toFixed(1)} overlapY=${o.oy.toFixed(1)} lines=${o.lines}${e4[0] ? ' err:' + e4[0] : ''}`)
    }
    await octx.close()

    // --- reduced motion: card opens with no animation ---
    const rctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    const rpage = await rctx.newPage()
    await rpage.goto('file://' + resolve(ROOT, 'public/demos/campfire.html'), { waitUntil: 'load' })
    await rpage.click('#credits-tag')
    ok('prefers-reduced-motion: card opens without animation', await rpage.evaluate(() =>
      document.getElementById('credits-card').classList.contains('open') &&
      getComputedStyle(document.querySelector('#credits-card .cc-box')).animationName === 'none'))
    await rctx.close()
  } finally {
    cleanup()
  }
}

staticLayer()
await browserLayer()
const failed = results.filter(r => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} green`)
process.exit(failed.length ? 1 : 0)
