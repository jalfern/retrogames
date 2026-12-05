#!/usr/bin/env node
// zorkstatuscheck — #3962: the status-line law on all three Zork tales.
//
// The story draws its OWN status line: zvm io.js `v3_status()` runs before every
// READ and paints the rock-202 TextGrid — room shortname at column 0, and
// "Score: N  Turns: M" at the right margin (it computes the column, so a
// plain append buffer shows the words but breaks the line). The adapter must
// capture that grid cursor-aware and hand the terminal ONE whole line per
// redraw, so the player always sees room, score and turns (#3951 item 3).
//
// The second law belongs to the same issue: first-play examples must be true of
// THEIR OWN story. Every command in hints.js is replayed against the shipped
// tale from the first prompt — "I beg your pardon?" is red.

import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Report } from './lib/harness.mjs'

const require = createRequire(import.meta.url)
const { ZVM } = require('ifvms/src/index.js')
const { createGlk } = await import('../src/games/Zork/GlkAdapter.js')
const { HINT_EXAMPLES } = await import('../src/games/Zork/hints.js')

const here = dirname(fileURLToPath(import.meta.url))
const wait = (ms) => new Promise(res => setTimeout(res, ms))
const r = new Report('zorkstatuscheck')

const PARSE_FAIL = /i beg your pardon|not a verb|don'?t know the word|you can'?t see any such thing/i
const BAND = /^(.*) {2,}Score: (\d+)  Turns: (\d+)$/

const TALES = [
  // move/moved: a command the shipped opening proves, and the room it must name
  { file: 'zork1.z3', route: '/zork',  room: 'West of House', move: 'n', moved: 'North of House',
    open: /west of house/i },
  { file: 'zork2.z3', route: '/zork2', room: 'Inside the Barrow', move: 's', moved: 'Narrow Tunnel',
    open: /barrow/i },
  { file: 'zork3.z3', route: '/zork3', room: 'Endless Stair', move: 'look', moved: 'Endless Stair',
    open: /stair/i },
]

/** Boot one tale with the REAL adapter; bands collects every status emit. */
function boot(tale) {
  const story = new Uint8Array(readFileSync(join(here, '..', 'public', 'games', 'zork', tale.file)))
  const st = { bands: [], resolver: null, crashed: null, outputs: [] }
  const Glk = createGlk({
    print(t) { if (t) st.outputs.push(t) },
    clear() { st.outputs = []; st.bands = [] },
    statusLine(t) { st.bands.push(t) },
    waitForInput(cb) { st.resolver = cb },
    handleError(m) { st.crashed = String(m) },
  }, tale.file)
  const vm = new ZVM()
  vm.prepare(story, { Glk })
  vm.start()
  return { st, vm }
}

/** Send one command; resolve after the machine has printed its reply. */
async function send(st, vm, command, settle = 90) {
  if (!st.resolver) throw new Error(`no prompt before "${command}"`)
  const cb = st.resolver
  st.resolver = null
  cb(command)
  if (!vm.quit) vm.resume(command.length)
  await wait(settle)
}

const turnsOf = (band) => {
  const m = band.match(/Turns: (\d+)$/)
  return m ? Number(m[1]) : null
}

for (const tale of TALES) {
  const { st, vm } = boot(tale)
  await wait(140)
  r.check(`${tale.file}: boots to a prompt`, !!st.resolver, st.crashed || '')
  r.check(`${tale.file}: no Glk errors during boot`, !st.crashed, st.crashed || '')

  const first = st.bands[st.bands.length - 1] || ''
  r.check(`${tale.file}: status line emitted before the first prompt`,
    st.bands.length > 0 && !!first, `bands=${st.bands.length}`)

  const m = first.match(BAND)
  r.check(`${tale.file}: band reads " ${tale.room}" + Score/Turns`,
    m && m[1].trim() === tale.room && m[2] === '0', JSON.stringify(first))
  // The cursor law: Infocom computes the right margin — the score must NOT sit
  // where an append buffer would have left it (immediately after the room name).
  r.check(`${tale.file}: score sits at the story's computed column`,
    m && first.indexOf('Score:') > 40, `col=${m ? first.indexOf('Score:') : -1}`)

  const t0 = turnsOf(first)
  await send(st, vm, tale.move)
  const second = st.bands[st.bands.length - 1]
  const t1 = turnsOf(second || '')
  r.check(`${tale.file}: turns advance after one command`,
    t0 !== null && t1 !== null && t1 > t0, `${t0} -> ${t1} (${JSON.stringify(second)})`)
  if (tale.moved) {
    r.check(`${tale.file}: room updates after "${tale.move}"`,
      (second || '').trimStart().startsWith(tale.moved), JSON.stringify(second))
  }
  r.check(`${tale.file}: every read repaints (bands ≥ prompts)`, st.bands.length >= 2,
    `bands=${st.bands.length}`)

  // Hint truth (#3951 item 2): replay the title's advertised examples from a
  // fresh tale; the response must never be a parse refusal.
  const h = boot(tale)
  await wait(140)
  const examples = (HINT_EXAMPLES[tale.route] || '').split(', ')
  r.check(`${tale.route}: hint advertises at least two commands`, examples.length >= 2,
    HINT_EXAMPLES[tale.route] || '(missing)')
  for (const ex of examples) {
    const mark = h.st.outputs.length
    await send(h.st, h.vm, ex)
    const reply = h.st.outputs.slice(mark).join('')
    r.check(`${tale.route}: advertised "${ex}" parses`, !!reply && !PARSE_FAIL.test(reply),
      reply.trim().split('\n')[0] || '(no reply)')
  }
}

// #4886 — the score-chime law. The story writes its score into the v3 status
// variables (io.js global #1; GET EGG moves the shipped tale 0→5, proven in
// the band itself), and the original Infocom machines chimed the instant that
// number changed. scoreDing.js is that law; this section drives it against the
// real ROM through the real adapter: silent at the first paint and on quiet
// moves, exactly ONE ding when the egg is taken, no second ding for the same
// score, and silence for a score arriving with rewound time (memory reload).
const { createScoreDing, scoreOfBand } = await import('../src/games/Zork/scoreDing.js')

r.check('ding: score parses out of a finished band',
  scoreOfBand(' Forest                                                     Score: 10  Turns: 3') === 10,
  String(scoreOfBand(' Forest                                                     Score: 10  Turns: 3')))

const dd = boot(TALES[0])
await wait(140)
const chime = createScoreDing()
const band0 = dd.st.bands[dd.st.bands.length - 1] || ''
r.check('ding: first paint is silent (nothing known yet)', chime.prompt(band0) === false, JSON.stringify(band0))
await send(dd.st, dd.vm, 'n')
r.check('ding: a quiet move stays silent', chime.prompt(dd.st.bands[dd.st.bands.length - 1]) === false,
  JSON.stringify(dd.st.bands[dd.st.bands.length - 1]))
await send(dd.st, dd.vm, 'n')
await send(dd.st, dd.vm, 'climb')
chime.prompt(dd.st.bands[dd.st.bands.length - 1])
await send(dd.st, dd.vm, 'get egg')
const eggBand = dd.st.bands[dd.st.bands.length - 1] || ''
r.check('ding: the egg (+5 on the shipped tale) chimes', chime.prompt(eggBand) === true, JSON.stringify(eggBand))
await send(dd.st, dd.vm, 's')
r.check('ding: the same score never dings twice', chime.prompt(dd.st.bands[dd.st.bands.length - 1]) === false,
  JSON.stringify(dd.st.bands[dd.st.bands.length - 1]))
// Memory reload shape: RESTORE/RESTART print a score with rewound turns — the
// typed verb invalidates in the shell; the turns-decrease is the module's own
// belt-and-braces, exercised here without the invalidate.
r.check('ding: score arriving with rewound time is silent', chime.prompt(' Forest                                                     Score: 0  Turns: 2') === false)
r.check('ding: after the reload, earned points chime again', chime.prompt(' Forest                                                     Score: 5  Turns: 6') === true)

r.exit()
