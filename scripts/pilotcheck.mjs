// pilotcheck — the Arcade OS pilot's one check (#9840). Node-first: the pure
// layers (response math, mapping gates, profile registry, override store,
// emitter) are proven here; the browser legs (real surfaces, real games) are
// the evidence scripts, not this file.
//
// Proves three things: the pilot's modules load and agree with the registry,
// its core rules hold (the response math keeps the frozen reference's four
// properties; the 4-way gate never emits a diagonal; the store can never hand
// the pilot an invalid override), and a full opt-in resolves to a working
// emission path for every one of the six profiles.
//
// Run: npm run pilotcheck
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const { response1, responseVec, validResponse, RESPONSE_DEFAULTS, RACER_BASELINE, RESPONSE_BOUNDS, CURVES } = await import('../src/pilot/response.js')
const { dirFromVec, zonesFromVec, DIR_CODES } = await import('../src/pilot/gates.js')
const { PILOT_PROFILES, LAYOUTS, PRES_DEFAULTS } = await import('../src/pilot/profiles.js')
const { defaultStore, loadStore, saveStore, normalize, setGameOverride, resetGame, resetAll, applyUrlFlag, gameOverride, STORE_KEY } = await import('../src/pilot/store.js')
const { makeEmitter } = await import('../src/pilot/emit.js')

let checks = 0
const ok = (name, fn) => { fn(); checks++; console.log(`  ok  ${name}`) }

console.log('pilotcheck — Arcade OS pilot (#9840)')

// --- A. the response math keeps the frozen reference's properties -----------
console.log('A. response (dead zone → normalize → curve → gain)')
ok('racer baseline: f(9%) = 0, f(1) = 1, linear half = 45, curved half = 31', () => {
  assert.equal(response1(0.09, RACER_BASELINE), 0)
  assert.equal(response1(1, RACER_BASELINE), 1)
  assert.equal(Math.round(response1(0.5, RACER_BASELINE) * 100), 45)
  assert.equal(Math.round(response1(0.5, { ...RACER_BASELINE, curve: 'Curved' }) * 100), 31)
})
ok('monotonic + odd-symmetric on a 100-step grid, both curves', () => {
  for (const curve of CURVES) {
    const r = { ...RESPONSE_DEFAULTS, curve }
    for (let a = 0; a < 100; a++) {
      assert.ok(response1(a / 100, r) <= response1((a + 1) / 100, r), `monotonic ${curve} @${a}`)
      assert.equal(response1(a / 100, r), -response1(-a / 100, r), `odd ${curve} @${a}`)
    }
  }
})
ok('gain clamps at 1; dead zone collapses the inner region', () => {
  assert.ok(response1(1, { ...RESPONSE_DEFAULTS, gain: 3 }) <= 1)
  assert.equal(response1(0.05, { ...RESPONSE_DEFAULTS, dead: 0.2 }), 0)
})
ok('responseVec: radial dead zone, per-axis clamp, push in 0..1', () => {
  const v = responseVec(0.05, 0.05, RACER_BASELINE)
  assert.deepEqual(v, { x: 0, y: 0, push: 0 })
  const w = responseVec(1, 0, RACER_BASELINE)
  assert.equal(w.x, 1); assert.equal(w.y, 0); assert.ok(w.push <= 1)
  const z = responseVec(0.9, 0.9, { ...RESPONSE_DEFAULTS, gain: 1.5 })
  assert.ok(Math.abs(z.x) <= 1 && Math.abs(z.y) <= 1)
})
ok('validResponse: bounds, curves, rejects junk', () => {
  assert.ok(validResponse(RESPONSE_DEFAULTS))
  assert.ok(!validResponse({ ...RESPONSE_DEFAULTS, dead: 5 }))
  assert.ok(!validResponse({ ...RESPONSE_DEFAULTS, gain: 0.1 }))
  assert.ok(!validResponse({ ...RESPONSE_DEFAULTS, curve: 'Spiral' }))
  assert.ok(!validResponse(null))
  assert.deepEqual(RESPONSE_BOUNDS.dead, [0, 0.3])
})

// --- B. the mapping gates ---------------------------------------------------
console.log('B. gates (4-way, no diagonals; ribbon zones independent)')
ok('dirFromVec: one dominant axis, null inside the gate, null at exact 45°', () => {
  assert.equal(dirFromVec(1, 0), 'right')
  assert.equal(dirFromVec(-1, 0), 'left')
  assert.equal(dirFromVec(0, 1), 'down')
  assert.equal(dirFromVec(0, -1), 'up')
  assert.equal(dirFromVec(0.7, 0.7), null)   // the diagonal is the one thing it refuses
  assert.equal(dirFromVec(1, 0.5), 'right')  // past the 1.25 ratio
  assert.equal(dirFromVec(1, 0.8), null)     // inside the gate
  assert.equal(dirFromVec(0.2, -1), 'up')
})
ok('zonesFromVec: x and y independent (DD climbs diagonally)', () => {
  assert.deepEqual(zonesFromVec(-1, 0), ['left'])
  assert.deepEqual(zonesFromVec(1, 1), ['right', 'down'])
  assert.deepEqual(zonesFromVec(0, -1), ['up'])
  assert.deepEqual(zonesFromVec(0.2, 0.1), [])
})
ok('DIR_CODES are the arrow codes the games already read', () => {
  assert.deepEqual(DIR_CODES, { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' })
})

// --- C. the registry: six profiles, all real --------------------------------
console.log('C. profiles (six opt-in, bound to the registry)')
const gamesJs = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
ok('exactly six profiles, unique slugs, paths exist in the registry', () => {
  const entries = Object.entries(PILOT_PROFILES)
  assert.equal(entries.length, 6)
  const slugs = new Set()
  for (const [path, p] of entries) {
    assert.ok(gamesJs.includes(`path: '${path}'`), `registry has ${path}`)
    assert.ok(!slugs.has(p.slug), `unique slug ${p.slug}`)
    slugs.add(p.slug)
    assert.ok(p.prove && p.consumption, `${p.slug} declares prove+consumption`)
  }
})
ok('every recommended layout is compatible and catalogued', () => {
  for (const p of Object.values(PILOT_PROFILES)) {
    assert.ok(p.layouts.includes(p.recommended), `${p.slug}: recommended in layouts`)
    for (const l of p.layouts) assert.ok(LAYOUTS[l], `${p.slug}: layout ${l} catalogued`)
    for (const a of p.actions) { assert.ok(a.code && a.label && a.id, `${p.slug}: action shape`); assert.ok(a.button, `${p.slug}: actions are buttons`) }
  }
})
ok('analog profiles carry the brief baseline; key profiles do not fake one', () => {
  assert.deepEqual(PILOT_PROFILES['/comet-drift-hd'].baseline, { dead: 0.09, curve: 'Linear', gain: 1 })
  assert.equal(PILOT_PROFILES['/pacman'].baseline, undefined)
})

// --- D. the store: overrides can never go invalid ---------------------------
console.log('D. store (per-game overrides, rollback, normalization)')
const fakeStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), _m: m } }
ok('round trip through storage; default is disabled', () => {
  const s = fakeStorage()
  assert.equal(loadStore(s).enabled, false)
  const st = setGameOverride({ ...defaultStore(), enabled: true }, '/ssx', { layout: 'analog+buttons' })
  saveStore(st, s)
  const back = loadStore(s)
  assert.equal(back.enabled, true)
  assert.equal(gameOverride(back, '/ssx').layout, 'analog+buttons')
})
ok('normalize drops foreign games, invalid layouts, invalid response/presentation', () => {
  const n = normalize({
    enabled: true,
    games: {
      '/ssx': { layout: 'not-a-layout', response: { dead: 5, gain: 1, curve: 'Linear' }, presentation: { size: 99, hand: 'both' } },
      '/galaga': { layout: 'analog' },
    },
  })
  assert.equal(n.games['/galaga'], undefined)
  assert.equal(n.games['/ssx'].layout, undefined)
  assert.equal(n.games['/ssx'].response, undefined)
  assert.equal(n.games['/ssx'].presentation?.size, undefined)
  assert.equal(n.games['/ssx'].presentation?.hand, undefined)
})
ok('corrupt JSON falls back to the default store', () => {
  const s = fakeStorage(); s.setItem(STORE_KEY, '{{{')
  assert.deepEqual(loadStore(s), defaultStore())
})
ok('rollback: resetGame drops one, resetAll drops all, ?pilot=0 clears the flag', () => {
  let st = setGameOverride({ ...defaultStore(), enabled: true }, '/ssx', { layout: 'analog+buttons' })
  st = setGameOverride(st, '/pacman', { layout: 'keys' })
  st = resetGame(st, '/ssx')
  assert.equal(st.games['/ssx'], undefined)
  assert.equal(st.games['/pacman'].layout, 'keys')
  st = resetAll()
  assert.equal(st.enabled, false); assert.deepEqual(st.games, {})
  assert.equal(applyUrlFlag(defaultStore(), '?pilot=1').enabled, true)
  assert.equal(applyUrlFlag({ ...defaultStore(), enabled: true }, '?pilot=0').enabled, false)
  assert.equal(applyUrlFlag({ ...defaultStore(), enabled: true }, '').enabled, true)
})

// --- E. the emitter: existing paths, held-set law ---------------------------
console.log('E. emit (KeyboardEvents + padState, the interrupt law)')
const stubWin = () => {
  const log = []
  return {
    log,
    dispatchEvent: (e) => { log.push(e) },
    KeyboardEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init) } },
  }
}
const stubPad = () => ({ x: 0, y: 0, push: 0, engaged: false })
ok('press/release track the held set and dispatch the VirtualControls shape', () => {
  const win = stubWin(); const em = makeEmitter({ win, padState: stubPad() })
  em.press('ArrowLeft')
  const down = win.log.at(-1)
  assert.equal(down.type, 'keydown'); assert.equal(down.code, 'ArrowLeft'); assert.equal(down.key, 'ArrowLeft'); assert.equal(down.bubbles, true)
  assert.ok(em.held.has('ArrowLeft'))
  em.release('ArrowLeft')
  assert.equal(win.log.at(-1).type, 'keyup')
  assert.equal(em.held.has('ArrowLeft'), false)
  em.press('Space')
  assert.equal(win.log.at(-1).key, ' ')
})
ok('pauseToggle dispatches the games\' shared ? path (code Question, key ?)', () => {
  const win = stubWin(); const em = makeEmitter({ win, padState: stubPad() })
  em.pauseToggle()
  assert.equal(win.log.length, 2)
  assert.equal(win.log[0].code, 'Question'); assert.equal(win.log[0].key, '?'); assert.equal(win.log[0].type, 'keydown')
  assert.equal(win.log[1].type, 'keyup')
})
ok('writeAnalog sets the padState fields; clearAnalog releases them', () => {
  const pad = stubPad(); const em = makeEmitter({ win: stubWin(), padState: pad })
  em.writeAnalog(0.6, -0.3)
  assert.equal(pad.x, 0.6); assert.equal(pad.y, -0.3)
  assert.ok(Math.abs(pad.push - Math.hypot(0.6, 0.3)) < 1e-9)
  assert.equal(pad.engaged, true)
  em.clearAnalog()
  assert.deepEqual(pad, { x: 0, y: 0, push: 0, engaged: false })
})
ok('releaseAll: held inputs go FIRST — keys released, analog zeroed, set empty', () => {
  const win = stubWin(); const pad = stubPad(); const em = makeEmitter({ win, padState: pad })
  em.press('ArrowLeft'); em.press('Space'); em.writeAnalog(0.8, 0)
  em.releaseAll()
  assert.equal(em.held.size, 0)
  assert.deepEqual(pad, { x: 0, y: 0, push: 0, engaged: false })
  const ups = win.log.filter((e) => e.type === 'keyup').map((e) => e.code).sort()
  assert.deepEqual(ups, ['ArrowLeft', 'Space'])
})

// --- F. a full opt-in resolves to a working emission path, per game ---------
console.log('F. win path (every profile boots to a working default)')
ok('each of the six resolves layout+response+presentation and emits', () => {
  for (const [path, p] of Object.entries(PILOT_PROFILES)) {
    const resp = { ...RESPONSE_DEFAULTS, ...(p.baseline || {}) }
    assert.ok(validResponse(resp), `${p.slug}: resolved response valid`)
    const layout = LAYOUTS[p.recommended]
    assert.ok(layout, `${p.slug}: recommended layout catalogued`)
    if (layout.emits.includes('analog')) {
      const pad = stubPad(); const em = makeEmitter({ win: stubWin(), padState: pad })
      const v = responseVec(1, 0, resp)
      em.writeAnalog(v.x, v.y)
      assert.equal(pad.engaged, true, `${p.slug}: analog path engages`)
      em.releaseAll()
      assert.equal(pad.engaged, false, `${p.slug}: analog path releases`)
    }
    if (layout.emits.includes('keys') || layout.emits.includes('analog+keys')) {
      const win = stubWin(); const em = makeEmitter({ win, padState: stubPad() })
      const d = dirFromVec(1, 0.4)
      if (d) em.press(DIR_CODES[d])
      else { for (const a of p.actions) em.press(a.code) }
      assert.ok(win.log.some((e) => e.type === 'keydown'), `${p.slug}: key path fires`)
      em.releaseAll()
      assert.equal(em.held.size, 0)
    }
    const pres = { ...PRES_DEFAULTS }
    assert.ok(pres.size >= 0.8 && pres.opacity >= 0.3 && (pres.hand === 'left' || pres.hand === 'right'), `${p.slug}: presentation defaults valid`)
  }
})

console.log(`\nPILOTCHECK PASS — ${checks} checks`)
