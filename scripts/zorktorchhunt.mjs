// zorktorchhunt.mjs — #5026 deep-route hunt on the shipped zork1.z3.
// Node-driven BFS over the room graph (status-line room column), starting from
// the proven twelve-command lamp chain (#4954), auto-carrying takeable things
// and repositioning by absolute path. Captures every printed reply with its
// room and greps the torch-word family. Run: node scripts/zorktorchhunt.mjs
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const require = createRequire(import.meta.url)
const { ZVM } = require('ifvms/src/index.js')
const { createGlk } = await import('../src/games/Zork/GlkAdapter.js')

const here = dirname(fileURLToPath(import.meta.url))
const wait = (ms) => new Promise((res) => setTimeout(res, ms))
const KEY = /torch|leak|sputter|wax|drip|fuel|batter|burning|flame/i
const DARK = /pitch black|too dark/i
const DEAD = /\*\*\*\s*You have died/i
const MAXCMD = Number(process.env.HUNT_MAX || 2600)
const PREFIX = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take sword', 'take lamp', 'turn on lamp', 'd']

const story = new Uint8Array(readFileSync(join(here, '..', 'public', 'games', 'zork', 'zork1.z3')))
const st = { bands: [], outputs: [], resolver: null, crashed: null }
const Glk = createGlk({
  print(t) { if (t) st.outputs.push(t) },
  clear() { st.outputs = []; st.bands = [] },
  statusLine(t) { st.bands.push(t) },
  systemNote(t) { if (t) st.outputs.push(t) },
  waitForInput(cb) { st.resolver = cb },
  handleError(m) { st.crashed = String(m) },
}, 'zork1.z3')
const vm = new ZVM()
vm.prepare(story, { Glk })
vm.start()
await wait(150)

let cmds = 0
async function send(command, settle = 80) {
  if (!st.resolver) throw new Error(`no prompt before "${command}"`)
  const cb = st.resolver
  st.resolver = null
  cb(command)
  if (!vm.quit) {
    vm.resume(command.length)
    if (vm.glk_blocking_call === 'fileref_create_by_prompt') vm.resume(st.glk.takeFref())
  }
  await wait(settle)
  cmds++
}
async function sendCap(command) {
  const mark = st.outputs.length
  await send(command)
  return st.outputs.slice(mark).join('')
}
const roomOf = () => {
  const b = st.bands[st.bands.length - 1] || ''
  const m = b.match(/^(.*?)\s{2,}Score:/)
  return m ? m[1].trim() : null
}

const replies = [] // {room, cmd, text}
const seenReply = new Set()

async function step(cmd, atRoom) {
  const txt = await sendCap(cmd)
  if (txt.trim()) {
    const key = txt.trim()
    if (!seenReply.has(key)) { seenReply.add(key); replies.push({ room: atRoom || roomOf(), cmd, text: txt.trim() }) }
  }
  return txt
}

// Reposition: walk an absolute path from wherever the machine boots to after
// restart (prefix only applies at start; mid-run we never teleport).
async function walk(path) {
  for (const p of path) {
    if (cmds > MAXCMD) return false
    await step(p, roomOf())
    if (DEAD.test(st.outputs.slice(-4).join(''))) { await send('y'); await wait(120); return false }
  }
  return true
}

// One BFS frontier probe: absolute path + move, from a fresh position.
// Cheap reposition: after a restart the machine is at West of House; prefix
// reaches the Cellar. Depth beyond the Cellar rides the graph paths.
async function probe(path) {
  // Restart for a deterministic base every probe (lamp oil budget is finite).
  await send('restart')
  await sendCap('y')
  await wait(120)
  const full = [...PREFIX, ...path]
  if (!await walk(full)) return null
  return roomOf()
}

const DIRS = { n: 's', s: 'n', e: 'w', w: 'e', ne: 'sw', nw: 'se', se: 'nw', sw: 'ne', u: 'd', d: 'u', in: 'out', out: 'in' }

// Boot once, then BFS.
await send('restart')
await sendCap('y')
await wait(120)
if (!await walk(PREFIX)) { console.log('prefix died on first walk — continuing anyway'); await send('restart'); await sendCap('y'); await wait(120); await walk(PREFIX) }

const visited = new Map() // room -> path from prefix-end
async function bfs() {
  const startRoom = roomOf()
  visited.set(startRoom, [])
  const queue = [[startRoom, []]]
  while (queue.length && cmds < MAXCMD) {
    const [room, path] = queue.shift()
    let at = null
    try { at = await probe(path) } catch { continue }
    if (at !== room) continue // route drifted (troll moved, lamp died) — retry comes with budget
    // harvest room contents
    let desc = await step('look', room)
    if (/take all|valuables|lies here|you can see|there is/i.test(desc)) await step('take all', room)
    if (DARK.test(desc)) { await step('turn on lamp', room); desc = await step('look', room) }
    if (/troll/i.test(desc) && !/dead|corpse/i.test(desc)) {
      // #4954's first fight, with the case sword: a few strokes; the ROM dice
      // decide. If we die, probe() restarts on the next frontier anyway.
      await step('kill troll', room)
      await step('kill troll', room)
      await step('kill troll', room)
      if (DEAD.test(st.outputs.slice(-4).join(''))) { await send('y'); await wait(120); continue }
    }
    for (const dir of Object.keys(DIRS)) {
      if (cmds >= MAXCMD) break
      const before = roomOf()
      const txt = await step(dir, room)
      if (/you can'?t go|dead end|the way is blocked|no way|passages? out/i.test(txt) && roomOf() === before) continue
      const now = roomOf()
      if (now && now !== room && !visited.has(now)) {
        visited.set(now, [...path, dir])
        queue.push([now, [...path, dir]])
      } else if (now && now !== room) {
        await step(DIRS[dir], now) // back unless new
      }
    }
  }
}

// Troll Room needs the fight; probe() restarts per frontier so paths include it.
async function extraPushes() {
  // 'n' from the Cellar is the Troll Room (#4954) — the axe can kill us;
  // record it and hand past by fighting with the sword.
  const room = roomOf()
  if (/troll/i.test(room)) {
    await step('kill troll', room)
    await step('kill troll', room)
    await step('kill troll', room)
  }
}

await bfs()

// Full-text sweep: every captured reply against the torch family.
const hitReplies = replies.filter((r) => KEY.test(r.text))
console.log(`\nhunt done: ${cmds} commands, ${visited.size} rooms, ${replies.length} unique replies`)
console.log('ROOMS:')
;[...visited.keys()].sort().forEach((r) => console.log('  ' + r))
console.log(`TORCH-FAMILY HITS: ${hitReplies.length}`)
hitReplies.forEach((r) => console.log(`  [${r.room}] (${r.cmd}) ${JSON.stringify(r.text.slice(0, 240))}`))
console.log('lamp/oil prose (drives refuel knowledge):')
replies.filter((r) => /oil|flicker|gutter/i.test(r.text)).slice(0, 10).forEach((r) => console.log(`  [${r.room}] (${r.cmd}) ${JSON.stringify(r.text.slice(0, 160))}`))
