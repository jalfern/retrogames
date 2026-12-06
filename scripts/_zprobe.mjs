import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { ZVM } = require('ifvms/src/index.js')
const { createGlk } = await import('../src/games/Zork/GlkAdapter.js')
for (const file of ['zork1.z3', 'zork3.z3']) {
  const story = new Uint8Array(readFileSync('../public/games/zork/'.replace('..', '.') + file))
  const Glk = createGlk({ print() {}, clear() {}, statusLine() {}, systemNote() {}, waitForInput() {}, handleError() {} }, file)
  const vm = new ZVM()
  vm.prepare(story, { Glk })
  vm.start()
  const m = vm.m
  const base = vm.staticmem || m.getUint16(0x0e)
  const all = new Set()
  for (let phase = 0; phase < 3; phase++) {
    for (let addr = base + phase; addr < m.byteLength - 3; addr += 3) {
      try {
        const t = String(vm.decode(addr))
        if (t.length > 14 && /[a-z]{5} [a-z]{5}/i.test(t) && !/[^\x09\x0a\x20-\x7e]/.test(t)) all.add(t.replace(/\s+/g, ' ').trim())
      } catch {}
    }
  }
  const arr = [...all].sort((a, b) => b.length - a.length)
  const clean = []
  for (const s of arr) if (!clean.some((c) => c.includes(s))) clean.push(s)
  console.log(`##### ${file} clean runs: ${clean.length}`)
  const kws = process.argv[2] ? process.argv[2].split(',') : ['cyclops', 'flicker', 'burned', 'lower', 'gutter', 'ivory', 'flame']
  for (const kw of kws) {
    const hits = clean.filter((s) => new RegExp(kw, 'i').test(s))
    console.log(`== ${kw} == ${hits.length}`)
    hits.slice(0, 8).forEach((s) => console.log('  ' + JSON.stringify(s.slice(0, 260))))
  }
}
