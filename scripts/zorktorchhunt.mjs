// zorktorchhunt.mjs — #5026 deep-route hunt on the shipped zork1.z3.
// One continuous lamp-lit DFS over the room graph (status-line room column),
// past #4954's troll (killed once per run and stays dead), auto-harvest,
// oil-aware. Captures every printed reply with its room and greps the
// torch-word family. Run: node scripts/zorktorchhunt.mjs [attempts]
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const require = createRequire(import.meta.url)
const { ZVM } = require('ifvms/src/index.js')
const { createGlk } = await import('../src/games/Zork/GlkAdapter.js')

const here = dirname(fileURLToPath(import.meta.url))
const wait = (ms) => new Promise((res) => setTimeout(res, ms))
const KEY = /torch|leak|sputter|wax|drip|fuel|batter|burning|flame/i
const DARK = /pitch black|too dark|can'?t see anything/i
const DEAD = /\*\*\*\s*You have died/i
const LAMP_LOW = /flicker|gutter|dim/i
const MAXCMD = Number(process.env.HUNT_MAX || 3000)
const ATTEMPTS = Number(process.argv[2] || 6)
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
const visited = new Set()
const roomPaths = new Map() // room -> command path from game start (reroute map)
const oilRooms = new Set() // rooms whose prose named oil (refuel candidates)

function note(room, cmd, txt) {
  if (!txt.trim()) return
  const key = txt.trim()
  if (!seenReply.has(key)) { seenReply.add(key); replies.push({ room: room || roomOf(), cmd, text: txt.trim() }) }
  if (/oil/i.test(txt) && !/oil wrapper.*empty|no oil/i.test(txt)) oilRooms.add(room || roomOf())
}

const deadNow = () => DEAD.test(st.outputs.slice(-3).join(''))
const restartFresh = async () => { await send('restart'); await sendCap('y'); await wait(120) }

// Walk a full path from a fresh boot; returns final room or null on death.
// Reroute passes #4954's room again — re-fight the troll when it wakes.
async function reroute(path) {
  await restartFresh()
  for (const p of path) {
    if (cmds > MAXCMD) return null
    const txt = await sendCap(p)
    note(roomOf(), p, txt)
    if (deadNow()) return null
  }
  return roomOf()
}

const DIRS = { n: 's', s: 'n', e: 'w', w: 'e', ne: 'sw', nw: 'se', se: 'nw', sw: 'ne', u: 'd', d: 'u', in: 'out', out: 'in' }
const EXTRA = ['climb', 'look under rug', 'open trap door']

async function harvest(room) {
  // #4954's troll room: trade no blows — the exits (e to the passage, the w
  // hole) stay open while it lives. One `look` grabs the prose, then the DFS
  // leaves; an axe-bell may land on the way out but a fight is 6/6 fatal.
  if (/troll/i.test(room || '')) {
    const desc = await sendCap('look'); note(room, 'look', desc)
    return !deadNow()
  }
  let desc = await sendCap('look')
  note(room, 'look', desc)
  if (LAMP_LOW.test(desc)) {
    // chase the oil: the ROM rewards refill attempts with its own prose
    for (const c of ['take oil', 'refill lamp with oil', 'oil lamp']) {
      if (cmds >= MAXCMD) break
      note(room, c, await sendCap(c))
    }
    desc = await sendCap('look'); note(room, 'look', desc)
  }
  await sendCap('take all')
  if (DARK.test(desc)) { await sendCap('turn on lamp'); desc = await sendCap('look'); note(room, 'look', desc) }
  return !deadNow()
}

// DFS at the current room (already harvested by caller before recursion).
async function dfs(room, path) {
  visited.add(room)
  roomPaths.set(room, path)
  const trollHere = /troll/i.test(room || '')
  const order = [...Object.keys(DIRS), ...EXTRA]
  if (trollHere) order.splice(0, order.length, 'e', 'w', 's', 'n') // leave first: every turn here is an axe swing
  for (const dir of order) {
    if (cmds >= MAXCMD) return
    const before = roomOf()
    let txt = await sendCap(dir)
    note(before, dir, txt)
    if (deadNow()) throw new Error('died')
    // load-blocked climbs: the ROM wants hands free — drop the sword, retry
    if (/can'?t get up there with what you'?re carrying|hands full/i.test(txt)) {
      note(before, 'drop sword', await sendCap('drop sword'))
      txt = await sendCap(dir)
      note(before, dir + ' (retry)', txt)
      if (deadNow()) throw new Error('died')
    }
    // troll holds its exits while home: retreat is fine, but give its dice a
    // few turns — it wanders, and the east/west ways open while it is out.
    if (trollHere && /fends you off|blocks (all )?passages/i.test(txt)) {
      for (let w = 0; w < 6 && cmds < MAXCMD; w++) {
        const t2 = await sendCap('wait')
        note(before, 'wait', t2)
        if (deadNow()) throw new Error('died')
        if (/just wandered through|left the room|no longer|isn'?t here/i.test(t2) || !/troll/i.test(await sendCap('look'))) break
      }
      txt = await sendCap(dir)
      note(before, dir + ' (after waits)', txt)
      if (deadNow()) throw new Error('died')
    }
    const now = roomOf()
    if (!now || now === room) continue
    if (visited.has(now)) {
      if (trollHere) continue // stepping out and back is a free hit — only ever leave
      await sendCap(DIRS[dir] || '')
      continue
    }
    if (!await harvest(now)) throw new Error('died')
    await dfs(now, [...path, dir])
    const back = DIRS[dir]
    let ok = false
    if (back) { await sendCap(back); ok = roomOf() === room }
    if (!ok) {
      const rr = await reroute(path)
      if (rr !== room) throw new Error('reroute failed')
    }
  }
}

let lastError = ''
for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
  try {
    await restartFresh()
    const entry = await reroute(PREFIX)
    if (!entry) { lastError = 'prefix died'; continue }
    if (!await harvest(entry)) { lastError = 'troll won the prefix run'; continue }
    await dfs(entry, PREFIX)
    break // full sweep without dying — the map is complete
  } catch (e) {
    lastError = e.message
    if (cmds >= MAXCMD) break
  }
}

// ---- report -------------------------------------------------------------
const hitReplies = replies.filter((r) => KEY.test(r.text))
writeFileSync('/tmp/forge/torchhunt-replies.json', JSON.stringify(replies, null, 1))
console.log(`hunt done: ${cmds} cmds, ${visited.size} rooms, ${replies.length} unique replies, error=${lastError || 'clean-complete'}`)
console.log('ROOMS:')
;[...visited].sort().forEach((r) => console.log('  ' + r + '  «' + (roomPaths.get(r) || []).join(' ') + '»'))
console.log(`TORCH-FAMILY HITS: ${hitReplies.length}`)
hitReplies.forEach((r) => console.log(`  [${r.room}] (${r.cmd}) ${JSON.stringify(r.text.slice(0, 300))}`))
console.log('lamp-low/oil prose seen:')
replies.filter((r) => /oil|flicker|gutter/i.test(r.text)).slice(0, 12).forEach((r) => console.log(`  [${r.room}] (${r.cmd}) ${JSON.stringify(r.text.slice(0, 180))}`))
