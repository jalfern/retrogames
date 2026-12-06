#!/usr/bin/env node
// zorkthiefprobe — exploration driver: hunt the "lean and hungry" gentleman in
// the shipped zork1.z3 and print EVERY prose line he (or the ROM about him)
// produces. Nothing here ships; the words it prints are the spec for the law.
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

const KEYS = /gentleman|lean|hungry|bag|thief|wander|grab|snat|pocket|pilfer/i

async function walk(name, commands, opts = {}) {
  const { file = 'zork1.z3', settle = 90 } = opts
  const { st, vm } = boot(file)
  await wait(140)
  const hits = []
  for (let i = 0; i < commands.length; i++) {
    const cmd = typeof commands[i] === 'function' ? commands[i](i) : commands[i]
    if (!st.resolver) { hits.push(`[no prompt at step ${i} "${cmd}"]`); break }
    const mark = st.outputs.length
    await send(st, vm, cmd, settle)
    const reply = st.outputs.slice(mark).join('')
    const band = st.bands[st.bands.length - 1] || ''
    if (KEYS.test(reply)) hits.push(`step ${i} (${cmd}) [${band.trim().split(/\s{2,}/)[0]}]:\n${reply.trim()}`)
    if (/Game session ended|You have died|have died/i.test(reply) && !opts.survive) {
      hits.push(`[died at step ${i} "${cmd}"]:\n${reply.trim()}`)
      break
    }
  }
  const band = st.bands[st.bands.length - 1] || ''
  console.log(`\n===== WALK ${name} ===== band: ${band.trim()}`)
  if (hits.length === 0) console.log('(no thief-ish prose)')
  else hits.forEach(h => console.log('--- ' + h))
  return { st, vm, hits }
}

const LAMP = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take lamp', 'turn on lamp', 'd', 'n']
const ENTER = ['s', 'e', 'open window', 'enter window']
const repeat = (n, cmd) => Array.from({ length: n }, () => cmd)

// sanity: print the first replies so we can SEE where we actually are
{
  const { st, vm } = boot()
  await wait(140)
  for (const cmd of [...ENTER, 'look', 'wait']) {
    const mark = st.outputs.length
    await send(st, vm, cmd)
    console.log(`[${cmd}] -> ${(st.outputs.slice(mark).join('').trim())} || band=${(st.bands[st.bands.length - 1] || '').trim().split(/\s{2,}/)[0]}`)
  }
}

// A: living-room stakeout — sword stays on the case; wait out the wanderer.
await walk('A stakeout-livingroom', [...ENTER, ...repeat(160, 'wait')])

// B: same, but with LOOK instead of WAIT (some engines treat them differently)
await walk('B stakeout-look', [...ENTER, ...repeat(160, 'look')])

// C: lamp-first into the Cellar, then long wandering (previous frontier routes)
await walk('C cellar-roam', [...LAMP, ...repeat(120, i => ['s', 'e', 's', 'w', 'look', 'n', 'n', 'e', 's', 'w'][i % 10])], { survive: true })

// D: take the sword early, roam Troll Room area with it (he wants it back?)
await walk('D sword-carried', ['e', 'open window', 'enter window', 'open case', 'take sword', 'take lamp', 'turn on lamp', 'close case', 'w', 'move rug', 'open trap door', 'd', 'n', ...repeat(120, i => ['n', 'n', 'e', 's', 'w', 'look', 's', 'e', 'n', 'w'][i % 10])], { survive: true })

// E: Gallery/Attic/Canyon frontiers
await walk('E gallery-attic', [...LAMP, 'e', 'u', ...repeat(100, i => ['n', 'e', 's', 'w', 'd', 'u', 'look', 'n', 'e', 'w'][i % 10])], { survive: true })
