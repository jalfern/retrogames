#!/usr/bin/env node
// zorkthiefprobe3 — full-transcript thief hunt. Every reply lands on stdout;
// pipe through tee. Bait: real treasure (egg), the sword on the living-room floor.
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

const roomOf = (b) => (b || '').trim().split(/\s{2,}/)[0]

async function run(name, commands, opts = {}) {
  const { settle = 90 } = opts
  const { st, vm } = boot()
  await wait(140)
  console.log(`\n===== RUN ${name} =====`)
  for (let i = 0; i < commands.length; i++) {
    const cmd = typeof commands[i] === 'function' ? commands[i](i) : commands[i]
    if (!st.resolver) { console.log(`[no prompt step ${i} ${cmd}]`); break }
    const mark = st.outputs.length
    await send(st, vm, cmd, settle)
    const reply = st.outputs.slice(mark).join('').trim()
    const band = st.bands[st.bands.length - 1] || ''
    console.log(`[${i}] (${cmd}) [${roomOf(band)}] ${reply.replace(/\n/g, ' ¶ ')}`)
    if (/You have died|Game session ended/i.test(reply) && opts.stopOnDeath) break
  }
}

const LAMP = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take lamp', 'turn on lamp', 'd', 'n']
const CHAIN = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take sword', 'take lamp', 'turn on lamp']
const ENTER = ['s', 'e', 'open window', 'enter window']
const repeat = (n, cmd) => Array.from({ length: n }, () => cmd)

// G2: cellar stakeout, dropped sword, FULL log
await run('G2 cellar dropped-sword', [...CHAIN, 'd', 'drop sword', ...repeat(200, 'wait')])

// I: after the stakeout, hunt the sword: where did he move it? (README says a
//    prior route found it on the Troll Room floor — confirm the transfer.)
await run('I locate-sword', [
  ...CHAIN, 'd', 'drop sword', ...repeat(120, 'wait'),
  'look', 'n', 'look', 's', 'look', 'e', 'look', 'w', 'look',
  'n', 'n', 'look', 's', 's', 'look',
], { stopOnDeath: true })

// J: living-room floor, sword dropped in the house, 200 waits
await run('J livingroom dropped-sword', [...CHAIN, 'drop sword', ...repeat(200, 'wait')], { stopOnDeath: true })
