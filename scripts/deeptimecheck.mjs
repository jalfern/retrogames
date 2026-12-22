// deeptimecheck — the gate for public/demos/deeptime.html (#9865, Opus 5.6 build).
//
//   LAW    self-contained file, index card, DEMO_INDEX entry, credits name the builder
//   MODEL  world(u) in plain Node: pure, finite, dates monotonic, slider<->date round trip,
//          captions in order, and the story holds (ice at the equator in the snowballs,
//          no plants before land plants, cities only at "today", sea gone before the red giant)
//   DRIFT  plate quaternions stay unit length and the gathered dates are really gathered
//   BOOT   Chrome: frames advance, zero page errors, zero GL errors, eras look different,
//          and a landing puts sky above ground
//
// Usage: npm run deeptimecheck [-- --no-browser]

import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchChrome } from './lib/chromeboot.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FILE = 'public/demos/deeptime.html'
let bad = 0
const ok = (name, pass, detail = '') => { if (!pass) bad++; console.log((pass ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  — ' + detail : '')) }
const html = readFileSync(resolve(ROOT, FILE), 'utf8')
const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')

// LAW
const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1])
ok('law: self-contained', srcs.every((s) => /^(credits|feedback)\.js$/.test(s)), srcs.join(', '))
ok('law: no network assets', !/(?:src|href)="(?:https?:)?\/\//.test(html))
ok('law: index card + DEMO_INDEX', /id="deeptime"/.test(idx) && /el: 'deeptime'/.test(idx))
ok('law: credits name the builder', /model: 'Claude Opus 5\.6'/.test(html) && /DEEP TIME<span class="mchip m-opus">OPUS 5\.6/.test(idx))

// MODEL — lift the pure part of the page script and run it here
const js = html.split("'use strict';")[1].split('// ---------- GL')[0]
const lib = new Function('location', 'document', 'matchMedia', js + '\nreturn{world,tOf,uOf,CH,plates,plateQ,qr,dot,GATH,NOW,dateText}')({ search: '' }, { getElementById: () => null }, () => ({ matches: false }))
const { world, tOf, uOf, CH, plates, plateQ, qr, dot, GATH, dateText } = lib
const flat = (w) => Object.values(w).flat().filter((v) => typeof v === 'number')
let finite = true, mono = true, trip = 0
for (let i = 0; i <= 4000; i++) {
  const u = i / 4000
  if (!flat(world(u)).every(Number.isFinite)) finite = false
  if (i && tOf(u) < tOf((i - 1) / 4000)) mono = false
  if (u > 0.001) trip = Math.max(trip, Math.abs(uOf(tOf(u)) - u))
}
ok('model: every quantity finite across 4001 dates', finite)
ok('model: dates only move forward', mono)
ok('model: slider <-> date round trip', trip < 1e-6, 'worst ' + trip.toExponential(1))
ok('model: pure (same date, same world)', JSON.stringify(world(0.71)) === JSON.stringify(world(0.71)))
ok('model: captions in order, all inside the strip', CH.every((c, i) => c[0] >= 0 && c[0] < 1 && (!i || c[0] > CH[i - 1][0]) && c[1] && c[2]))
ok('story: ice at the equator in both snowballs', world(0.482).ice < 0 && world(0.61).ice < 0 && world(0.55).ice > 0.9)
ok('story: no plants before 4.05, green by 4.3', world(uOf(4.0)).veg === 0 && world(uOf(4.3)).veg > 0.9)
ok('story: cities only around today', world(uOf(4.5)).city === 0 && world(0.852).city > 0.9 && world(0.87).city === 0)
ok('story: oxygen arrives with the blue sky', world(0.4).o2 === 0 && world(0.46).o2 > 0.3)
ok('story: the sea is gone before the Sun swells', world(0.955).sea < -1.2 && world(0.982).sunR > 0.5)
ok('story: the Moon only recedes', [0.2, 0.4, 0.6, 0.85, 1].every((u, i, a) => !i || world(u).moonD > world(a[i - 1]).moonD))
ok('dates read as dates', dateText(4.567) === 'Today' && dateText(4.501) === '66 million years ago' && dateText(4.817) === 'In 250 million years', [4.567, 4.501, 4.817].map(dateText).join(' | '))

// DRIFT
{
  let unit = 0, tight = 9, loose = 9
  for (const seed of [1, 7, 42, 2026, 31337]) {
    const P = plates(seed)
    const spread = (T) => { const d = P.map((p) => qr(plateQ(p, T), [0, 0, 1])); let s = 0, n = 0; for (let i = 0; i < 9; i++) for (let j = 0; j < i; j++) { s += Math.acos(Math.max(-1, Math.min(1, dot(d[i], d[j])))); n++ } return s / n }
    for (let T = 0; T < 14; T += 0.13) for (const p of P) unit = Math.max(unit, Math.abs(Math.hypot(...plateQ(p, T)) - 1))
    tight = Math.min(tight, spread(3.2) / spread(GATH[3])); loose = Math.min(loose, spread(4.567) / spread(GATH[3]))
  }
  ok('drift: rotations stay unit length', unit < 1e-6, unit.toExponential(1))
  ok('drift: gathered dates are gathered', tight > 1.25 && loose > 1.25, 'scatter ratio ' + tight.toFixed(2) + ' / ' + loose.toFixed(2))
}

// BOOT
if (!process.argv.includes('--no-browser')) {
  const b = await launchChrome({ channel: process.env.SHOT_CHANNEL || 'chrome' })
  const p = await b.newPage({ viewport: { width: 960, height: 600 } })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()) })
  await p.goto('file://' + resolve(ROOT, FILE) + '?still&shot&u=.71')
  await p.waitForFunction(() => window.__deeptimeTest && window.__deeptimeTest.ready, null, { timeout: 60000 })
  const f0 = await p.evaluate(() => __deeptimeTest.frames)
  await p.waitForTimeout(1200)
  const f1 = await p.evaluate(() => __deeptimeTest.frames)
  ok('boot: frames advance', f1 > f0, f0 + ' -> ' + f1)
  const seen = []
  for (const u of [0.075, 0.44, 0.61, 0.71, 0.95]) {
    await p.evaluate((v) => __deeptimeTest.setU(v), u); await p.waitForTimeout(900)
    const s = await p.evaluate(() => __deeptimeTest.sample()); seen.push(s)
  }
  ok('boot: no GL errors', seen.every((s) => s.err === 0))
  let near = 1e9
  for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(...seen[i].rgb.map((v, k) => v - seen[j].rgb[k])))
  ok('boot: five eras, five looks', near > 8, 'closest pair ' + near.toFixed(1))
  await p.evaluate(() => { __deeptimeTest.setU(0.71); __deeptimeTest.land(); __deeptimeTest.snap() })
  await p.waitForTimeout(1500)
  const g = await p.evaluate(() => ({ fall: __deeptimeTest.V.fall, h: __deeptimeTest.V.h, sea: __deeptimeTest.world(0.71).sea, err: __deeptimeTest.sample().err }))
  ok('land: standing on dry ground', g.fall === 1 && g.h > g.sea && g.err === 0, JSON.stringify(g))
  await p.evaluate(() => { __deeptimeTest.rise(); __deeptimeTest.snap() }); await p.waitForTimeout(300)
  ok('land: and back to orbit', (await p.evaluate(() => __deeptimeTest.V.fall)) === 0)
  ok('boot: zero page errors', errs.length === 0, errs.slice(0, 2).join(' | '))
  await b.close()
}
console.log(bad ? bad + ' FAILED' : 'deeptimecheck: all green')
process.exit(bad ? 1 : 0)
