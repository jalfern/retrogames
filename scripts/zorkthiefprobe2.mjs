#!/usr/bin/env node
// zorkthiefprobe2 — score-diff watcher + thief stakeouts at his proven crossings.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { ZVM } = require('ifvms/src/index.js')
const { createGlk } = await import('../src/games/Zork/GlkAdapter.js')

const here = dirname(fileURLToPath(import.meta.url))
const wait = (ms) => new Promise(res => setTimeout(res, ms))

function boot(file = 'zork1.z3') {
  const story = new Uint8Array(readFileSync(join(here, '..', 'public', 'games', 'zork', file)))
  const st = { bands: [], resolver: null, crashed: null, outputs: [], notes: [] }
  const Glk = createGlk({
    print(t) { if (t) st.outputs.push(t) },
    clear() { st.outputs = []; st.bands = [] },
    statusLine(t) { st.bands.push(t) },
    systemNote(t) { st.notes.push(t) },
    waitForInput(cb) { st.resolver = cb },
    handleError(m) { st.crashed = String(m) },
  }, file)
  st.glk = Glk
  const vm = new ZVM()
  vm.prepare(story, { Glk })
  vm.start()
  return { st, vm }
}

async function send(st, vm, command, settle = 90) {
  if (!st.resolver) throw new Error(`no prompt before "${command}"`)
  const cb = st.resolver
  st.resolver = null
  cb(command)
  if (!vm.quit) {
    vm.resume(command.length)
    if (vm.glk_blocking_call === 'fileref_create_by_prompt') vm.resume(st.glk.takeFref())
  }
  await wait(settle)
}

const KEYS = /gentleman|lean|hungry|bag|thief|wanders? in|grab|snat|pocket|pilfer|stole|steal/i
const scoreOf = (b) => { const m = (b || '').match(/Score: (-?\d+)/); return m ? Number(m[1]) : null }
const roomOf = (b) => (b || '').trim().split(/\s{2,}/)[0]

/** Walk with score-diff + keyword surveillance; every notable reply printed whole. */
async function surveil(name, commands, opts = {}) {
  const { settle = 90 } = opts
  const { st, vm } = boot()
  await wait(140)
  let prev = scoreOf(st.bands[st.bands.length - 1])
  console.log(`\n===== SURVEIL ${name} =====`)
  for (let i = 0; i < commands.length; i++) {
    const cmd = typeof commands[i] === 'function' ? commands[i](i) : commands[i]
    if (!st.resolver) { console.log(`[no prompt step ${i} ${cmd}]`); break }
    const mark = st.outputs.length
    await send(st, vm, cmd, settle)
    const reply = st.outputs.slice(mark).join('')
    const band = st.bands[st.bands.length - 1] || ''
    const sc = scoreOf(band)
    const notable = KEYS.test(reply) || (sc !== null && prev !== null && sc !== prev)
      || /died|Game session ended/i.test(reply)
    if (notable) console.log(`step ${i} (${cmd}) [${roomOf(band)}] score ${prev}->${sc}:\n${reply.trim()}`)
    prev = sc
  }
  console.log(`end band: ${(st.bands[st.bands.length - 1] || '').trim()}`)
}

const LAMP = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take lamp', 'turn on lamp', 'd', 'n']
const CHAIN = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take sword', 'take lamp', 'turn on lamp']
const ENTER = ['s', 'e', 'open window', 'enter window']
const repeat = (n, cmd) => Array.from({ length: n }, () => cmd)

// F: LIVING ROOM stakeout, sword unmolested on the mantel; 200 waits
await surveil('F livingroom 200 waits', [...ENTER, 'w', ...repeat(200, 'wait')])

// G: drop the elvish sword on the Cellar floor (his route crosses the Troll
//    Room — proven #4990) and sit WATCHING it: he may lift it in our presence.
await surveil('G cellar dropped-sword', [...CHAIN, 'd', 'drop sword', ...repeat(200, 'wait')])

// H: same drop, troll-room side
await surveil('H trollroom dropped-sword', [...CHAIN, 'd', 'n', 'drop sword', ...repeat(200, 'wait')])
