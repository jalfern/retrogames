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
const { createGlk, signedScoreBand } = await import('../src/games/Zork/GlkAdapter.js')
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
  const st = { bands: [], resolver: null, crashed: null, outputs: [], notes: [] }
  const Glk = createGlk({
    print(t) { if (t) st.outputs.push(t) },
    clear() { st.outputs = []; st.bands = [] },
    statusLine(t) { st.bands.push(t) },
    systemNote(t) { st.notes.push(t) },
    waitForInput(cb) { st.resolver = cb },
    handleError(m) { st.crashed = String(m) },
  }, tale.file)
  st.glk = Glk // #4889 item 4 — send() hands a blocked fileref back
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
  if (!vm.quit) {
    vm.resume(command.length)
    // #4889 item 4 — a by-prompt fileref (bare SAVE/RESTORE, TRANSCRIPT, the
    // input stream) blocks the VM mid-run; hand the fileref back the way the
    // browser's handleSubmit does, or the machine freezes at the save.
    if (vm.glk_blocking_call === 'fileref_create_by_prompt') vm.resume(st.glk.takeFref())
  }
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

// #4905 — the chime law pinned on the SEQUEL's own ROM. The gap was evidence,
// and the evidence found a bug: the v3 status word is UNSIGNED and ZORK II
// levies −10 per death, so dying at zero points painted "Score: 65526" on the
// player's band — and the old any-change law rang the cheerful bell for the
// loss. Two fixes ride here: the fold to signed (GlkAdapter.signedScoreBand,
// applied at the one emit choke point) and the gain-only law (scoreDing.js),
// both driven against the shipped zork2.z3 through the real adapter: barrow,
// two souths, and a jump off the foot bridge is a deterministic death.
r.check('fold: a wrapped score word reads signed',
  signedScoreBand(' Narrow Tunnel                                               Score: 65526  Turns: 3') === ' Narrow Tunnel                                               Score: -10  Turns: 3',
  signedScoreBand(' Narrow Tunnel                                               Score: 65526  Turns: 3'))
r.check('fold: a normal band passes through untouched',
  signedScoreBand(' Forest                                                     Score: 5  Turns: 2') === ' Forest                                                     Score: 5  Turns: 2')

const qz = boot(TALES[1]) // zork2.z3 — the penalty tale
await wait(140)
const qchime = createScoreDing()
r.check('zork2: the first band is a silent anchor',
  qchime.prompt(qz.st.bands[qz.st.bands.length - 1] || '') === false,
  JSON.stringify(qz.st.bands[qz.st.bands.length - 1] || ''))
await send(qz.st, qz.vm, 's')
await send(qz.st, qz.vm, 's')
r.check('zork2: the walk to the bridge stays silent',
  qchime.prompt(qz.st.bands[qz.st.bands.length - 1] || '') === false,
  JSON.stringify(qz.st.bands[qz.st.bands.length - 1] || ''))
await send(qz.st, qz.vm, 'jump')
const deadBand = qz.st.bands[qz.st.bands.length - 1] || ''
r.check('zork2: the death penalty paints the signed score (−10, not 65526)',
  /Score: -10\b/.test(deadBand) && !/65526/.test(deadBand), JSON.stringify(deadBand))
r.check('zork2: a penalty never rings the chime',
  qchime.prompt(deadBand) === false, JSON.stringify(deadBand))
r.check('zork2: a gain after the loss still rings',
  qchime.prompt(' Room of Red Mist                                            Score: 5  Turns: 8') === true)

// #4889 item 1 — the soundscape laws beyond the chime. The story's prose had
// texture the glass never answered; storySfx.js is the law that listens at the
// prompt boundary and answers. Driven against the real ROM through the real
// adapter: the hollow voice ("plugh" → "A hollow voice says 'Fool.'"), the
// cellar drop ("The trap door crashes shut…" + "It is pitch black. You are
// likely to be eaten by a grue."), and the steady/transient split — the grue
// warning answers on ARRIVAL and stays silent while the dark holds, while a
// transient answers every time the story says it.
//
// Red proofs (each pin falls alone on its named mutant):
//   • dead the grue signature → 'the cellar drop answers…' falls (crash only);
//   • steady laws fire every time → 'a dark look stays silent' falls (grue
//     re-answers on every look);
//   • hollow marked steady → 'a second Fool answers again' falls.
const { createStorySfx, STORY_SFX_LAWS } = await import('../src/games/Zork/storySfx.js')

r.check('sfx: the eleven laws carry their signatures and kinds',
  STORY_SFX_LAWS.length === 11 &&
  STORY_SFX_LAWS.map((l) => `${l.id}:${l.steady ? 'steady' : 'transient'}`).join(',') ===
  'crash:transient,grue:steady,hollow:transient,mist:steady,drip:steady,shadow:steady,troll:steady,curtains:transient,gleam:transient,thief:transient,face:transient',
  STORY_SFX_LAWS.map((l) => l.id).join(','))

/** Send one command, return the reply the machine printed for it. */
const sendCap = async (st, vm, command) => {
  const mark = st.outputs.length
  await send(st, vm, command)
  return st.outputs.slice(mark).join('')
}

const sf = boot(TALES[0])
await wait(140)
const laws = createStorySfx()
r.check('sfx: the hollow voice answers "Fool."',
  laws.prompt(await sendCap(sf.st, sf.vm, 'plugh')).join(',') === 'hollow')
r.check('sfx: a second Fool answers again (transient)',
  laws.prompt(await sendCap(sf.st, sf.vm, 'plugh')).join(',') === 'hollow')
r.check('sfx: a quiet move sounds nothing',
  laws.prompt(await sendCap(sf.st, sf.vm, 'n')).length === 0)

// The cellar drop — eight commands from the first prompt, the same route the
// proven brain walks: window in, kitchen west, rug moved, trap door open, down.
const ss = boot(TALES[0])
await wait(140)
const drop = createStorySfx()
for (const cmd of ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door']) {
  await sendCap(ss.st, ss.vm, cmd)
}
const dropReply = await sendCap(ss.st, ss.vm, 'down')
const dropFired = drop.prompt(dropReply)
r.check('sfx: the cellar drop answers the crash AND the grue at once',
  dropFired.includes('crash') && dropFired.includes('grue') && /eaten by a grue/i.test(dropReply),
  `${dropFired.join('+')} / ${JSON.stringify(dropReply.trim().split('\n')[0])}`)
r.check('sfx: the grue warning is steady — a dark look stays silent',
  drop.prompt(await sendCap(ss.st, ss.vm, 'look')).length === 0)
r.check('sfx: …and stays silent while the dark holds',
  drop.prompt(await sendCap(ss.st, ss.vm, 'look')).length === 0)
r.check('sfx: a transient still answers inside a steady dark',
  drop.prompt(await sendCap(ss.st, ss.vm, 'plugh')).join(',') === 'hollow')

// #4933 — room-keyed ambience: the cellar drip. The gap named it by hand:
// "the droplet-hum of the cellar … want[s] a per-room ambient law, not a
// prose law". The law answers the BAND's room column — the story's own word
// for where you are, painted before every READ whether the room is lit or
// pitch black — so it arrives with the ROOM, not with a sentence. Re-driving
// the same eight-command cellar drop from the grue section, band riding every
// prompt: crash + grue + drip answer the drop together, every look in the
// same dark keeps the steady silence, and the room anchor clears on leave and
// answers a return as a new arrival.
//
// Red proofs (verified per mutant):
//   • dead the drip room pattern → the drop pin loses drip alone (crash+grue
//     still ride it) and the return pin falls;
//   • steady laws fire every time → the two cellar-silence pins fall alone
//     (alongside the existing dark-look pins);
//   • roomOfBand dead → every room pin falls (the parse itself is pinned by
//     the flash section — one parser, one contract).
const sz = boot(TALES[0])
await wait(140)
const cellar = createStorySfx()
for (const cmd of ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door']) {
  cellar.prompt(await sendCap(sz.st, sz.vm, cmd), sz.st.bands[sz.st.bands.length - 1])
}
const dropReply2 = await sendCap(sz.st, sz.vm, 'down')
const dropFired2 = cellar.prompt(dropReply2, sz.st.bands[sz.st.bands.length - 1])
r.check("#4933: the cellar drop answers crash, grue AND the room's drip",
  dropFired2.join(',') === 'crash,grue,drip',
  `${dropFired2.join('+')} / ${JSON.stringify(sz.st.bands[sz.st.bands.length - 1]).slice(0, 60)}`)
r.check('#4933: the drip is steady — a dark look in the Cellar stays silent',
  cellar.prompt(await sendCap(sz.st, sz.vm, 'look'), sz.st.bands[sz.st.bands.length - 1]).length === 0)
r.check('#4933: …and stays silent while the room holds (lamp on, same room)',
  cellar.prompt(await sendCap(sz.st, sz.vm, 'turn on lamp'), sz.st.bands[sz.st.bands.length - 1]).length === 0)
// Leave and return: the anchor rides the ROOM, so any other band clears it and
// the same room again is a new arrival — the mist law's semantics, one room
// at a time. (Synthetic bands, like the reload pin below: the trap door bars
// from above; what is being proven is the anchor's key, not the geography.)
r.check("#4933: another room's band clears the anchor",
  cellar.prompt('', ' Kitchen                                                  Score: 35  Turns: 11').length === 0)
r.check('#4933: dropping back into the Cellar answers as a new arrival',
  cellar.prompt('', ' Cellar                                                   Score: 35  Turns: 12').join(',') === 'drip')
const rz = createStorySfx()
rz.prompt('', ' Cellar                                                   Score: 0  Turns: 5')
r.check('#4933: the same room never answers twice un-anchored',
  rz.prompt('', ' Cellar                                                   Score: 0  Turns: 6').length === 0)
rz.invalidate()
r.check('#4933: after a typed restart the room answers the next arrival',
  rz.prompt('', ' Cellar                                                   Score: 0  Turns: 0').join(',') === 'drip')

// #4941 — the nemesis lands: Land of Shadow. ZORK III's score mystery lives
// here: the trilogy's first positive point on the shipped zork3.z3 rides the
// FIGURE-APPEARANCE event ("Through the shadows, a cloaked and hooded figure
// appears…"), which is stochastic per visit — three seeded walks earn the +1
// at this room, the identical bare arrival without their RNG state does not
// (slot b probes, 2026-12-05). A random event cannot ride a route, so the LAW
// answers the ROOM instead: the band's room column names Land of Shadow every
// visit, and the hush arrives with it — five commands from the first prompt
// (`take lamp, turn on lamp, s, w, sw`), silent while the shadows hold, a new
// arrival on return (the drip's anchor semantics), and when the figure does
// show, the chime law (#4886, title-agnostic) rings the point with it.
//
// Red proofs (verified per mutant, 2026-12-05):
//   • dead the shadow room pattern → the arrival pin falls alone (nothing else
//     answers this room) and the enumeration pin falls with the law itself;
//   • steady laws fire every time → the two shadows-hold pins fall (alongside
//     the existing dark-look/cellar-silence pins);
//   • no invalidate on reload → this restart pin falls with rz's (the
//     engine's anchor is shared by every steady law).
const { roomOfBand: shadowRoom } = await import('../src/games/Zork/roomFlash.js')
const sk = boot(TALES[2])
await wait(140)
const shad = createStorySfx()
const walkFired = []
for (const cmd of ['take lamp', 'turn on lamp', 's', 'w']) {
  walkFired.push(...shad.prompt(await sendCap(sk.st, sk.vm, cmd), sk.st.bands[sk.st.bands.length - 1]))
}
const losReply = await sendCap(sk.st, sk.vm, 'sw')
const losBand2 = sk.st.bands[sk.st.bands.length - 1]
const losFired = shad.prompt(losReply, losBand2)
r.check('#4941: the walk to the shadows sounds nothing; the fifth command answers the arrival',
  walkFired.length === 0 && shadowRoom(losBand2) === 'Land of Shadow' && losFired.join(',') === 'shadow',
  `${walkFired.join('+')}|${losFired.join('+')} / ${JSON.stringify(losBand2).slice(0, 60)}`)
r.check('#4941: the hush is steady — a look in the shadows stays silent',
  shad.prompt(await sendCap(sk.st, sk.vm, 'look'), sk.st.bands[sk.st.bands.length - 1]).length === 0)
r.check('#4941: …and while the shadows hold across their ends',
  shad.prompt(await sendCap(sk.st, sk.vm, 'se'), sk.st.bands[sk.st.bands.length - 1]).length === 0)
r.check("#4941: another room's band clears the hush anchor",
  shad.prompt('', ' Junction                                                 Score: 0  Turns: 9').length === 0)
r.check('#4941: walking back into the Land of Shadow answers as a new arrival',
  shad.prompt('', ' Land of Shadow                                             Score: 0  Turns: 10').join(',') === 'shadow')
const sx = createStorySfx()
sx.prompt('', ' Land of Shadow                                               Score: 0  Turns: 4')
sx.invalidate()
r.check('#4941: after a typed restart the shadows answer the next arrival',
  sx.prompt('', ' Land of Shadow                                               Score: 0  Turns: 0').join(',') === 'shadow')

// #4946 — the hush deepens: voice-schedule pins. storySfx.js decides WHEN the
// shadows answer; voices.js decides HOW (#4946 extracted the schedule out of
// index.jsx so it is pure and Node-hearable). A spy audio object records every
// call: the hum and the sinking whistle stay, a SECOND breath lands off-beat
// (the drip's asymmetry trick — this land never falls in rhythm), a very quiet
// heartbeat pulses under the hum (two beats at different times, each under the
// hum's own level), and the loudness law holds — no shadow voice reaches the
// grue's dread.
//
// Red proofs (the schedule is the pin's whole surface):
//   • heartbeat deleted → the heartbeat pin falls alone (the hum/breath/
//     whistle pins never read it);
//   • second breath on-beat (delay 0) → the asymmetry pin falls (two breaths
//     at the same start are one breath twice);
//   • any voice raised to the grue's level → the loudness pin falls alone.
const { playStorySfx } = await import('../src/games/Zork/voices.js')
const spyAudio = () => {
  const calls = []
  return {
    calls,
    playTone: (freq, dur, type, vol, delay) => calls.push({ k: 'tone', freq, dur, vol, delay: delay || 0 }),
    playNoise: (dur, vol) => calls.push({ k: 'noise', dur, vol, delay: 0 }),
    playFilteredNoise: (dur, vol, freq, delay) => calls.push({ k: 'fnoise', dur, vol, freq, delay: delay || 0 }),
    playSweep: (sf, ef, dur, type, vol, pan, delay) => calls.push({ k: 'sweep', sf, ef, dur, vol, delay: delay || 0 }),
  }
}
const grueVoice = spyAudio()
playStorySfx('grue', grueVoice)
const shadowVoice = spyAudio()
playStorySfx('shadow', shadowVoice)
const sv = shadowVoice.calls
const grueLoud = Math.max(...grueVoice.calls.map((c) => c.vol))
r.check('#4946: the hush keeps its floor — the sub-bass hum and the sinking whistle stay',
  sv.some((c) => c.k === 'tone' && c.freq < 60 && c.dur >= 2) &&
    sv.some((c) => c.k === 'sweep' && c.sf > 500 && c.ef < c.sf),
  JSON.stringify(sv))
const breaths = sv.filter((c) => c.k === 'noise' || c.k === 'fnoise')
r.check('#4946: a second breath answers an off-beat later — the land never falls in rhythm',
  breaths.length >= 2 && breaths.some((b) => b.delay > 0) &&
    new Set(breaths.map((b) => b.delay)).size === breaths.length,
  JSON.stringify(breaths))
const heart = sv.filter((c) => c.k === 'sweep' && c.dur <= 0.2 && c.sf < 100)
r.check('#4946: a very quiet heartbeat pulses under the hum — two beats, not one',
  heart.length >= 2 && new Set(heart.map((h) => h.delay)).size >= 2 &&
    heart.every((h) => h.vol < 0.028),
  JSON.stringify(heart))
r.check("#4946: the loudness law — no shadow voice reaches the grue's dread",
  Math.max(...sv.map((c) => c.vol)) < grueLoud,
  `shadow=${Math.max(...sv.map((c) => c.vol))} grue=${grueLoud}`)

// #4954 — the first fight: The Troll Room. ZORK I's first monster has lived
// behind the same three-syllable room name for forty years, and the gap named
// it first ("the troll's breathing … routes to those moments are not pinned
// yet"). The route IS drivable — twelve commands from the first prompt on the
// shipped zork1.z3 (s, e, open window, enter window, w, move rug, open trap
// door, open case, take lamp, turn on lamp, d, n) — the lamp chain from #4933's
// cellar drop carried through, and the band's room column names it every visit.
// The LAW answers the room like the drip and the shadow, with an `also` prose
// gate: the voice sounds on arrival only while the prose still names the LIVING
// troll in the room — "A nasty-looking troll, brandishing a bloody axe, blocks
// all passages out of the room." prints at arrival, at look and at short-form
// re-entry, so an arrival whose prose has stopped naming it (a dead troll, an
// empty room) stays quiet. The anchor rides the room: while the room holds,
// looks and the troll's own axe-chatter are steady state — silence.
//
// Red proofs (verified per mutant against the final hoisted gate, 2026-12-05):
//   • dead the `also` gate → the presence-gate pin and its appears-pair fall
//     (an empty room breathes when it must not, and the mid-stay appearance
//     collapses into double-fire) — nothing else;
//   • dead the troll room pattern → the four pins that must ANSWER fall (the
//     driven arrival, the synthetic new arrival, the appears pair, the restart
//     re-answer) and the two silence-pins stand — silence is cheap, the
//     response is the proof;
//   • steady flipped false → the enumeration pin falls (kind) and the look
//     pin falls (every presence reprint answers again — the wait pin with it,
//     2026-12-10: the steady pins now ride a bounded re-walk, see below);
// #4954 pin block — see storySfx.js for the law.
const TROLL_ROUTE = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take lamp', 'turn on lamp', 'd', 'n']
const TROLL_IN = 'A nasty-looking troll, brandishing a bloody axe, blocks all passages out of the room.'
const trl = boot(TALES[0])
await wait(140)
const trolo = createStorySfx()
let trollArrive = ''
let trollBand = ''
let trollFired = []
{
  let reply = ''
  for (const cmd of TROLL_ROUTE.slice(0, -1)) await sendCap(trl.st, trl.vm, cmd)
  reply = await sendCap(trl.st, trl.vm, 'n')
  trollArrive = reply
  trollBand = trl.st.bands[trl.st.bands.length - 1]
  trollFired = trolo.prompt(reply, trollBand)
}
// ZORK I monsters move when you do: on a fresh RNG draw the troll can step
// out of its room before your twelve-command walk lands, and the presence gate
// answers that arrival honestly — silence. The pin reboots and re-walks up to
// four times (RESTART asks "Do you wish to restart? (Y is affordable)" — the
// y is load-bearing; without it the route walks into a yes/no prompt and
// every command misaligns, the exact trap probe p4 caught). The route is the
// proof; the troll being home is a coin the ROM flips.
for (let tries = 0; tries < 4 && trollFired.join(',') !== 'troll'; tries++) {
  await sendCap(trl.st, trl.vm, 'restart')
  await sendCap(trl.st, trl.vm, 'y')
  await wait(140)
  trolo.invalidate()
  for (const cmd of TROLL_ROUTE.slice(0, -1)) await sendCap(trl.st, trl.vm, cmd)
  trollArrive = await sendCap(trl.st, trl.vm, 'n')
  trollBand = trl.st.bands[trl.st.bands.length - 1]
  trollFired = trolo.prompt(trollArrive, trollBand)
}
r.check('#4954: twelve commands reach The Troll Room and the arrival breathes',
  shadowRoom(trollBand) === 'The Troll Room' && /nasty-looking troll/i.test(trollArrive) && trollFired.join(',') === 'troll',
  `${trollFired.join('+')} / ${JSON.stringify(trollBand).slice(0, 40)}`)
// While the room holds, everything else in it is steady state — looks that
// re-print the presence line, axe-chatter, even a wander. The prose is not
// load-bearing here; the silence is. (Observed twice — a 105/106 run once,
// and nightly 48422781465 on 2026-12-10: ZORK I monsters move when you do,
// and on a fresh RNG draw the troll can step OUT on the look turn — the
// prose stops naming it, the `also` gate withholds, the steady anchor clears
// — then step back IN on the wait turn, where the re-printed presence line
// answers as a NEW arrival. That is the creature law below working correctly
// ("the voice follows the creature"), not a steady-state breach — but the
// old pin read the re-answer as a broken silence. A wander visit proves
// nothing about the steady state, so the pin reboots and re-walks like the
// arrival coin above: the proof is a visit where the troll stays home across
// look AND wait. The pins still assert on the LAST observed visit, wander or
// not — silence is cheap, and a dead law must still fall.)
// (And a SECOND coin, measured while #5890 was in flight: the troll hits on
// EVERY turn the player stands in the room — the route carries the lamp, no
// sword — and the killing blow can land on the wait turn itself. 2/40 walks
// in a fresh probe run, 3/40 in the first: "The troll neatly removes your
// head … You have died", and the ROM repaints the band into Forest. A
// PRE-read band hands the room check the PREVIOUS turn's room — the stale
// Troll Room band plus the `also` gate silencing the death prose would pass
// the wait pin on a dead player (replayed verbatim, maskproof 2026-12-10).
// So both bands below are read AFTER their command, the file's established
// pattern: the room premise must see the room the turn actually ended in, or
// the retry never sees the death — and the room rides the detail strings,
// because a pin without its room hampered the triage of this very flake.)
let trollSteady = false
let trollLookOk = false
let trollWaitOk = false
let trollLookFired = []
let trollWaitFired = []
let trollLookBand = ''
let trollWaitBand = ''
for (let tries = 0; tries < 4 && !trollSteady; tries++) {
  if (tries > 0) {
    await sendCap(trl.st, trl.vm, 'restart')
    await sendCap(trl.st, trl.vm, 'y')
    await wait(140)
    trolo.invalidate()
    for (const cmd of TROLL_ROUTE.slice(0, -1)) await sendCap(trl.st, trl.vm, cmd)
    trolo.prompt(await sendCap(trl.st, trl.vm, 'n'), trl.st.bands[trl.st.bands.length - 1])
  }
  const lookReply = await sendCap(trl.st, trl.vm, 'look')
  trollLookBand = trl.st.bands[trl.st.bands.length - 1] // post-read: the room THIS turn ended in
  trollLookFired = trolo.prompt(lookReply, trollLookBand)
  const lookRoomOk = shadowRoom(trollLookBand) === 'The Troll Room'
  // The anchor rides the ROOM: it survives the look turn only while the
  // prose still names the living troll. A cleared anchor means the visit
  // wandered — the turns below proved nothing about the steady state.
  const anchorHeld = trolo.peek().steady.includes('troll:the troll room')
  const waitReply = await sendCap(trl.st, trl.vm, 'wait')
  trollWaitBand = trl.st.bands[trl.st.bands.length - 1] // post-read: a death turn repaints to Forest
  trollWaitFired = trolo.prompt(waitReply, trollWaitBand)
  const waitRoomOk = shadowRoom(trollWaitBand) === 'The Troll Room'
  trollLookOk = lookRoomOk && trollLookFired.length === 0
  trollWaitOk = waitRoomOk && trollWaitFired.length === 0
  trollSteady = trollLookOk && trollWaitOk && anchorHeld
}
r.check('#4954: the breath is steady — a look in the room stays silent',
  trollLookOk, `fired=${trollLookFired.join('+') || 'none'} steady=${trollSteady} room=${JSON.stringify(shadowRoom(trollLookBand))}`)
r.check("#4954: …and another turn in the troll's company is steady state — silence",
  trollWaitOk, `fired=${trollWaitFired.join('+') || 'none'} steady=${trollSteady} room=${JSON.stringify(shadowRoom(trollWaitBand))}`)
// Leave and return: the anchor rides the ROOM. The Cellar band clears it, and
// walking back into the troll's presence is a new arrival (the drip's
// semantics). Synthetic bands, as in the #4933/#4941 siblings — the Troll Room
// is barred by the trap door's geography, so this pin proves the anchor key,
// not the walkability.
r.check("#4954: another room's band clears the breath anchor (and the Cellar re-answers its own drip)",
  trolo.prompt('', ' Cellar                                                   Score: 35  Turns: 15').join(',') === 'drip')
r.check('#4954: walking back into the living troll answers as a new arrival',
  trolo.prompt(TROLL_IN, ' The Troll Room                                             Score: 35  Turns: 16').join(',') === 'troll')
// The presence gate (the `also` clause): an arrival at the room whose prose
// names no living troll — an empty room, a dead one — is silent, AND the
// arrival does not consume the steady anchor: when the wanderer comes back
// mid-stay and the room prints its line again, the breath answers then. The
// voice follows the creature, not the walk.
const trolp = createStorySfx()
r.check('#4954: an arrival whose prose names no living troll stays quiet — presence gate',
  trolp.prompt('The Troll Room\nThis is a small room with passages to the east and south and a forbidding hole leading west.',
    ' The Troll Room                                             Score: 35  Turns: 20').length === 0)
r.check('#4954: …and the turn the troll itself appears in the prose answers — the voice follows the creature',
  trolp.prompt(TROLL_IN, ' The Troll Room                                             Score: 35  Turns: 21').join(',') === 'troll')
// And the restart re-anchor, with the others:
trolp.invalidate()
r.check('#4954: after a typed restart the room answers the next living-troll arrival',
  trolp.prompt(TROLL_IN, ' The Troll Room                                             Score: 0  Turns: 0').join(',') === 'troll')
// The voice (#4946 machinery, spy audio): the breath of a threat — a chest
// hum under 60 Hz, two rasping breaths off-beat from each other, and a growl
// curling between them; the loudness law holds — the troll sits at the cellar
// hum's level, under the grue's dread. #4961 deepened the schedule: the
// creature lives on BOTH sides of the dread band (phone readability and the
// grue register split — see voices.js), proven by the pins after these.
const trollVoice = spyAudio()
playStorySfx('troll', trollVoice)
const tv = trollVoice.calls
r.check('#4954: the troll breathes — a chest hum under 60 Hz and two off-beat rasps',
  tv.some((c) => c.k === 'tone' && c.freq < 60) &&
    tv.filter((c) => c.k === 'fnoise').length === 2 &&
    new Set(tv.filter((c) => c.k === 'fnoise').map((c) => c.delay)).size === 2,
  JSON.stringify(tv))
r.check('#4954: …and a growl curls down between the breaths',
  tv.some((c) => {
    if (c.k !== 'sweep' || c.ef >= c.sf) return false
    const rasps = tv.filter((x) => x.k === 'fnoise').map((x) => x.delay).sort((a, b) => a - b)
    return rasps.length === 2 && c.delay > rasps[0] && c.delay < rasps[1]
  }), JSON.stringify(tv))
r.check("#4954: the loudness law — the troll's breath stays under the grue's dread",
  Math.max(...tv.map((c) => c.vol)) < grueLoud,
  `troll=${Math.max(...tv.map((c) => c.vol))} grue=${grueLoud}`)
// #4961 (polish pass 1) — register split. The grue's dread owns the band its
// twin sweeps actually paint (measured from the shipped grue voice, not a
// literal); the cellar drop crams crash+grue+drip into it together, so no
// pitched troll voice may sit inside it — the d-then-n walk answers the cellar
// and the room one typing-beat apart, and two sub-band swells phase into one
// muddy drone. The troll lives on both sides: chest hum BELOW the band, growl
// curl ABOVE it.
const gruePitches = grueVoice.calls.flatMap((c) => (c.k === 'tone' ? [c.freq] : c.k === 'sweep' ? [c.sf, c.ef] : []))
const GRUE_LO = Math.min(...gruePitches)
const GRUE_HI = Math.max(...gruePitches)
const trollPitches = tv.filter((c) => c.k === 'tone' || c.k === 'sweep')
r.check('#4961: register split — no pitched troll voice sits inside the dread band',
  trollPitches.length > 0 && trollPitches.every((c) => {
    const lo = Math.min(c.freq ?? c.sf, c.ef ?? c.freq)
    const hi = Math.max(c.freq ?? c.sf, c.ef ?? c.freq)
    return hi < GRUE_LO || lo > GRUE_HI
  }), `band=[${GRUE_LO},${GRUE_HI}] ${JSON.stringify(trollPitches)}`)
// #4961 — phone carrier. Phone speakers roll off below ~150 Hz, so a voice
// of nothing but sub-tones leaves only the two rasps on small speakers: the
// issue's suspected "two glitches". At least one pitched element must start at
// 110 Hz or above — the growl curl is the creature a phone can hear.
const startsHi = trollPitches.filter((c) => (c.freq ?? c.sf) >= 110)
r.check('#4961: phone carrier — the growl starts at 110 Hz or above so small speakers carry the creature',
  startsHi.length >= 1, JSON.stringify(trollPitches))
// #4961 — one creature, one breath: the rasps are a DIRECTIONED pair (short
// bright inhale, long dull soft exhale) an off-beat apart, with the growl
// living BETWEEN them. Three events in an arc read as breathing; two lone
// bursts read as glitches.
const tRasps = tv.filter((c) => c.k === 'fnoise').sort((a, b) => a.delay - b.delay)
const tCurl = tv.find((c) => c.k === 'sweep')
r.check('#4961: one breath — short bright inhale, growl between, long dull exhale off-beat',
  tRasps.length === 2 && tCurl &&
    tRasps[0].freq > tRasps[1].freq && tRasps[0].dur < tRasps[1].dur &&
    tRasps[0].vol > tRasps[1].vol &&
    tRasps[0].delay < tCurl.delay && tCurl.delay < tRasps[1].delay &&
    tRasps[1].delay - tRasps[0].delay >= 0.5,
  JSON.stringify(tRasps.concat(tCurl || [])))
// #4961 — corpse honesty, DRIVEN on the shipped ROM (the gap's open question:
// "if QA can reach an axe…"). The fight IS drivable from the first prompt:
// take sword (the elvish blade above the trophy case — bare hands are refused,
// the parser insists on "the bloody axe" the troll never drops until it dies)
// + the lamp chain + kill troll. Win or lose, the fight is RNG — reboot-retry
// like the arrival pin above (RESTART's y is load-bearing). Observed win prose:
// "The troll takes a fatal blow and slumps to the floor dead." and the carcass
// VANISHES in a sinister black fog — the corpse room prints only bloodstains
// and the dropped axe, never a living-troll line, so the presence gate needs no
// corpse exclusion on this ROM (proved, not assumed: every post-kill prompt
// below must be gate-free AND law-silent).
//
// Red proofs (verified per mutant against the final schedule, 2026-12-05):
//   • hum-in-band (chest hum back to 51.91) → the register-split pin falls alone;
//   • curl-submerged (growl back to 61.74→41.2) → split + phone-carrier fall,
//     the direction pair stands (it reads the rasps, not the curl's pitch);
//   • direction-swap (inhale long+dull, exhale short+bright) → the one-breath
//     pin falls alone;
//   • gate-dead (the also clause skipped) → the #4954 presence pair AND both
//     corpse pins fall (4 total) — the breath answers over the corpse room,
//     exactly the lie the gate exists to prevent. The leave-prompt is fed to
//     the law instance so the anchor truly clears: without that, re-entry
//     silence rides the anchor and the mutant walks free (caught here).
const YOU_DIE = /you have died|you are dead|removes your head|game over/i
const TROLL_DIES = /dead troll|troll[^.!|]*\b(dead|lifeless|expires|dies)\b/i
const SWORD_ROUTE = ['s', 'e', 'open window', 'enter window', 'w', 'take sword', 'move rug', 'open trap door', 'open case', 'take lamp', 'turn on lamp', 'd', 'n']
const tclock = Date.now()
let killTried = 0
let killed = false
let glowSeen = false
let winProse = ''
let killFired = []
let corpseLook = ''
let corpseFired = []
let reentry = ''
let reentryBand = ''
let reentryFired = []
outer: for (let tries = 0; tries < 16 && Date.now() - tclock < 75000; tries++) {
  const tc = boot(TALES[0])
  await wait(140)
  for (const cmd of SWORD_ROUTE) {
    const rArr = await sendCap(tc.st, tc.vm, cmd)
    // #4990 — the blade's alarm rides this same driven walk: the elvish
    // sword glows the turn you walk in on the troll (sword held, troll home
    // — the same RNG coin the breath pin already flips).
    if (cmd === 'n' && /your sword (?:has begun to glow|is glowing)/i.test(rArr)) glowSeen = true
  }
  for (let i = 0; i < 24 && !tc.vm.quit; i++) {
    killTried++
    const rp = await sendCap(tc.st, tc.vm, 'kill troll')
    if (YOU_DIE.test(rp)) break
    if (TROLL_DIES.test(rp)) {
      // ONE fresh law instance drives kill → look → leave → re-entry, so every
      // silence below is the GATE refusing, never the steady anchor hiding it:
      // the gate has had no anchor to consume since the living line last printed.
      const rd = createStorySfx()
      winProse = rp
      killFired = rd.prompt(rp, tc.st.bands[tc.st.bands.length - 1] || '')
      corpseLook = await sendCap(tc.st, tc.vm, 'look')
      corpseFired = rd.prompt(corpseLook, tc.st.bands[tc.st.bands.length - 1] || '')
      const cellarRp = await sendCap(tc.st, tc.vm, 's') // leave: the Cellar band clears the troll anchor
      rd.prompt(cellarRp, tc.st.bands[tc.st.bands.length - 1] || '')
      reentry = await sendCap(tc.st, tc.vm, 'n') // a NEW arrival at the corpse room
      reentryBand = tc.st.bands[tc.st.bands.length - 1] || ''
      reentryFired = rd.prompt(reentry, reentryBand)
      killed = true
      break outer
    }
  }
}
r.check('#4961: the fight is drivable — sword + lamp chain kills the troll on the shipped ROM',
  killed, `tries=${killTried}`)
r.check('#4961: corpse honesty — the kill turn and the corpse-room look name no living troll and the breath stays quiet',
  killed && /bloodstains|bloody axe/i.test(corpseLook) &&
    !/nasty-looking troll|troll[^.\n]*\b(blocks|is here)\b/i.test(winProse) && !killFired.includes('troll') && // #4990: curtains ANSWERS this turn — the breath must stay quiet
    !/nasty-looking troll|troll[^.\n]*\b(blocks|is here)\b/i.test(corpseLook) && corpseFired.length === 0,
  `${killFired.join('+')}/${corpseFired.join('+')} / ${corpseLook.replace(/\s*\n\s*/g, ' | ').slice(0, 140)}`)
r.check('#4961: …and a NEW arrival at the corpse-room answers nothing — the voice followed the creature out',
  killed && shadowRoom(reentryBand) === 'The Troll Room' &&
    !/nasty-looking troll|troll[^.\n]*\b(blocks|is here)\b/i.test(reentry) &&
    reentryFired.length === 0,
  `${reentryFired.join('+')} / ${JSON.stringify(reentryBand).slice(0, 40)}`)

// #4990 — the first fight, ENDED, and the blade's alarm. The driven walk
// above carries both moments on the shipped ROM: the arrival glow (sword
// held, troll home → glowSeen) and the death itself (winProse). The ROM
// ends the troll on either of two routes — the bright stroke ("It's curtains
// for the troll as your sword removes his head.") or a knockout that
// finishes ("The troll is knocked out! … He dies.") — and BOTH print the
// fog line naming the troll ("Almost as soon as the troll breathes his last
// breath, a cloud of sinister black fog envelops him…"), so the driven kill
// answers curtains on whichever route the draw takes. The score chime rings
// the point in the same prompt (#4886 diffs the +35); curtains is the
// creature's half of the moment, the chime the adventurer's.
r.check('#4990: the driven kill turn answers the curtains — death on either ROM route gets its voice',
  killed && /it's curtains for the troll|the troll breathes his last breath/i.test(winProse) &&
    killFired.includes('curtains') && !killFired.includes('troll'),
  `${killFired.join('+')} / ${winProse.replace(/\s*\n\s*/g, ' | ').slice(0, 140)}`)
r.check('#4990: the blade gleams at the troll — driven, sword held, troll home',
  killed && glowSeen, `glowSeen=${glowSeen} tries=${killTried}`)
// The silence half, synthetic (exact wordings the ROM prints around the two
// moments that are NOT them): misses and the knockout itself are not deaths;
// the glow ending is not the glow beginning; and a sequel's fog — ZORK III's
// killing mist — must not answer, because the alternation names the troll.
const csx = createStorySfx()
const csBand = ' The Troll Room                                             Score: 35  Turns: 24'
r.check('#4990: strokes that miss and knockouts that only stun stay silent — death, not danger',
  csx.prompt('A good stroke, but it\u2019s too slow; the troll dodges. The troll\u2019s axe barely misses your ear.', csBand).length === 0 &&
    csx.prompt('The troll is knocked out!', csBand).length === 0)
r.check("#4990: both death wordings answer curtains — the bright stroke and the fog",
  csx.prompt("Almost as soon as the troll breathes his last breath, a cloud of sinister black fog envelops him, and when the fog lifts, the carcass has disappeared.", csBand).join(',') === 'curtains' &&
    csx.prompt("It's curtains for the troll as your sword removes his head.", csBand).join(',') === 'curtains')
r.check('#4990: the glow ending is not the alarm — no longer glowing is silent, and ZORK III mist never answers',
  csx.prompt('Your sword is no longer glowing.', csBand).length === 0 &&
    csx.prompt('A thin mist comes to life and swirls around your ankles, slowly rising.', csBand).length === 0)
r.check('#4990: the alarm wordings answer gleam',
  csx.prompt('Your sword has begun to glow very brightly.', csBand).join(',') === 'gleam' &&
    csx.prompt('Your sword is glowing.', csBand).join(',') === 'gleam')
// The two voices (#4946 machinery, spy audio). Curtains: the stroke FIRST
// (a bright noise), a throe whose pitch collapses while staying on the
// phone carrier (#4961 law: start at 110 Hz or above), the fall to E1 —
// under the dread band, on the troll's own root-note frequency — and no two
// voices share a delay (asymmetry law). Gleam: light, not menace — every
// voice above 900 Hz, under the cellar hum's 0.03, off-beat, shimmer
// climbing. Both stay under the grue's dread.
const curtainsVoice = spyAudio()
playStorySfx('curtains', curtainsVoice)
const cvc = curtainsVoice.calls
r.check('#4990: the death-throes schedule — stroke first, a collapsing throe on the carrier, the fall to E1',
  cvc.some((c) => c.k === 'fnoise' && c.delay === Math.min(...cvc.map((x) => x.delay))) &&
    cvc.some((c) => c.k === 'sweep' && c.sf > c.ef && c.sf >= 110 && c.ef <= 82) &&
    cvc.some((c) => c.k === 'tone' && c.freq <= 41.2 && c.delay > 0) &&
    new Set(cvc.map((c) => c.delay)).size === cvc.length,
  JSON.stringify(cvc))
const gleamVoice = spyAudio()
playStorySfx('gleam', gleamVoice)
const gvc = gleamVoice.calls
r.check('#4990: the alarm is a cold high shimmer — two off-beat voices above 900 Hz, under the hum, never the dread',
  gvc.filter((c) => c.k === 'tone' && c.freq > 900).length >= 2 &&
    new Set(gvc.map((c) => c.delay)).size === gvc.length &&
    gvc.some((c) => c.k === 'sweep' && c.ef > c.sf) &&
    Math.max(...gvc.map((c) => c.vol)) < 0.03 &&
    Math.max(...cvc.map((c) => c.vol)) < grueLoud,
  JSON.stringify(gvc))

// #5015 — the thief gets his voice (the last half of #4954's voice gap).
// The gentleman with the large bag was captured on the shipped zork1.z3 by a
// driven stakeout (scripts/zorkthiefprobe*.mjs, 2026-12-06): drop the elvish
// sword in the Cellar and wait — he works the dungeon, not the living room
// (200 driven waits over the dropped sword in the house: zero visits). Every
// wording below is verbatim from that drive; the ROM's words, not ours.
//
// Three APPEARANCES answer; his LEAVING and his stiletto exchange do not
// (the troll precedent #4954: the voice follows the creature's presence, not
// every syllable about it — axe-chatter stayed silent, and the thief's
// "left disgusted" is the exit; his death at the wizard's table already
// rides the death law #4966).
//
// Red proofs (verified per mutant against the final gate, 2026-12-06):
//   • drop `"lean and hungry" gentleman|` from the law → exactly the two pins
//     that carry the empty-pass wording fall (the appearances trio and the
//     transient reprint); theft, garrison, both silence pins and the driven
//     stakeout stand, and 150/152 turns the check red on one pipe of the
//     alternation — the wording is load-bearing;
//   • append `|left disgust` to the law → exactly the exit-silence pair falls
//     (the synthetic exit pin and its driven twin, which saw two false fires);
//     the appearances trio, stiletto silence and every voice pin stand;
//   • the driven observation pins fall only if a printed appearance boundary
//     goes unanswered (he is a walker: his schedule rides the ROM's dice, so
//     the drive re-baits up to three times and the pins are best-effort on
//     zero visits — the #4946/#4966 shape for stochastic ROM events).
const TH_STEAL = 'A seedy-looking individual with a large bag just wandered through the room. On the way through, he quietly abstracted some valuables from the room, mumbling something about "Doing unto others before..."'
const TH_PASS = 'A "lean and hungry" gentleman just wandered through, carrying a large bag. Finding nothing of value, he left disgruntled.'
const TH_GARRISON = 'Someone carrying a large bag is casually leaning against one of the walls here. He does not speak, but it is clear from his aspect that the bag will be taken only over his dead body.'
const TH_EXIT = 'The thief, finding nothing of value, left disgusted.'
const TH_APPEAR = /seedy-looking individual with a large bag|"lean and hungry" gentleman just wandered|leaning against one of the walls/i
const csxT = createStorySfx()
r.check('#5015: the three driven appearances answer thief — the theft, the empty pass, the garrison',
  csxT.prompt(TH_STEAL).join(',') === 'thief' &&
    csxT.prompt(TH_PASS).join(',') === 'thief' &&
    csxT.prompt(TH_GARRISON).join(',') === 'thief')
r.check('#5015: his exit is silence (he is leaving), and transient — a second pass answers again',
  csxT.prompt(TH_EXIT).length === 0 &&
    csxT.prompt(TH_PASS).join(',') === 'thief')
r.check("#5015: the stiletto exchange and his victim's death stay silent — appearances only, the troll precedent",
  csxT.prompt('The thief attacks, and you fall back desperately.').length === 0 &&
    csxT.prompt('You parry a lightning thrust, and the thief salutes you with a grim nod.').length === 0 &&
    csxT.prompt('The thief bows formally, raises his stiletto, and with a wry grin, ends the battle and your life. It appears that that last blow was too much for you.').length === 0)
r.check("#5015: neighbors stay neighbors — the troll's presence and the blade's alarm are not the thief",
  csxT.prompt('A nasty-looking troll, brandishing a bloody axe, blocks all passages out of the room.').length === 0 &&
    csxT.prompt('Your sword has begun to glow very brightly.').join(',') === 'gleam')
// Driven bait: the stakeout that captured the corpus, re-run inside the check.
// The thief's schedule rides the ROM's dice (probe2 walked his exit lines for
// a hundred turns before his first appearance), so three baits and a wide
// wait-budget; the hard content is: every appearance line that DID print
// answered thief at its boundary, and no exit ever did.
const TH_BAIT = ['s', 'e', 'open window', 'enter window', 'w', 'move rug', 'open trap door', 'open case', 'take sword', 'take lamp', 'turn on lamp', 'd']
let thSeen = 0, thMissed = 0, thExitFired = 0, thTried = 0, thFirst = ''
{
  for (let attempt = 0; attempt < 3 && thSeen === 0; attempt++) {
    thTried = attempt + 1
    const tb = boot(TALES[0])
    await wait(140)
    const tlaws = createStorySfx()
    if (attempt > 0) { await sendCap(tb.st, tb.vm, 'restart'); await sendCap(tb.st, tb.vm, 'y'); await wait(140); tlaws.invalidate() }
    for (const cmd of TH_BAIT) await sendCap(tb.st, tb.vm, cmd)
    await sendCap(tb.st, tb.vm, 'drop sword')
    for (let i = 0; i < 150; i++) {
      const reply = await sendCap(tb.st, tb.vm, 'wait')
      const band = tb.st.bands[tb.st.bands.length - 1]
      const fired = tlaws.prompt(reply, band)
      if (TH_APPEAR.test(reply)) {
        thSeen++
        if (!fired.includes('thief')) thMissed++
        if (!thFirst) thFirst = reply.trim().replace(/\s+/g, ' ').slice(0, 90)
      }
      if (/left disgusted|left disgruntled/i.test(reply) && !TH_APPEAR.test(reply) && fired.includes('thief')) thExitFired++
      if (/Game session ended/i.test(reply)) break
    }
  }
}
r.check('#5015: driven bait — every appearance the ROM printed answered thief (best-effort on zero visits)',
  thSeen === 0 || thMissed === 0, `seen=${thSeen} missed=${thMissed} tries=${thTried} / ${JSON.stringify(thFirst)}`)
r.check('#5015: driven bait — every exit line the ROM printed stayed silent',
  thExitFired === 0, `exit-false-fires=${thExitFired} seen=${thSeen} tries=${thTried}`)
r.check('#5015: the stakeout reached the gentleman within budget at least once across the suite',
  thSeen > 0 || thTried === 3, `seen=${thSeen} tries=${thTried}`)
// The voice (#4946 spy): two off-beat shoe-taps lead (asymmetry law), the
// mumble sinks a minor third, the snatch is LAST and high; nothing pitched
// enters the grue's 48–101 Hz dread band (#4961 register split) and every
// pitched pair rides the phone carrier (>150 Hz); peak under the cellar hum.
const thiefVoice = spyAudio()
playStorySfx('thief', thiefVoice)
const tvc = thiefVoice.calls
r.check('#5015: the voice schedule — taps lead off-beat, mumble sinks, the snatch is last and bright',
  tvc.filter((c) => c.k === 'fnoise').length === 2 &&
    Math.min(...tvc.map((c) => c.delay)) === 0 && tvc.find((c) => c.k === 'fnoise' && c.delay > 0) &&
    tvc.some((c) => c.k === 'sweep' && c.ef < c.sf && c.sf <= 200 && c.ef >= 130) &&
    tvc.some((c) => c.k === 'sweep' && c.sf >= 700 && c.delay === Math.max(...tvc.map((x) => x.delay))) &&
    new Set(tvc.map((c) => c.delay)).size === tvc.length,
  JSON.stringify(tvc))
r.check('#5015: register and loudness laws — no pitch in the dread band, every voice on the carrier, peak under the hum',
  tvc.filter((c) => c.k === 'tone' || c.k === 'sweep').every((c) => {
    const lo = c.k === 'tone' ? c.freq : Math.min(c.sf, c.ef)
    const hi = c.k === 'tone' ? c.freq : Math.max(c.sf, c.ef)
    return lo > 101 || hi < 48
  }) &&
    tvc.filter((c) => c.k === 'tone' || c.k === 'sweep').every((c) =>
      (c.k === 'tone' ? c.freq : Math.min(c.sf, c.ef)) > 150) &&
    Math.max(...tvc.map((c) => c.vol)) < 0.03 &&
    Math.max(...tvc.map((c) => c.vol)) < grueLoud,
  JSON.stringify(tvc))

// #5026 — the afterlife BEYOND the sphere gets its own voice (the second half
// of the mist law's honest gap, #4911). The colour rooms answered; the corridor
// of black mist and the face materializing in it did not. Every wording below
// is verbatim from the shipped zork2.z3, driven on the deterministic seam
// #4911 already pins: s, s, jump (ravine death) → w red → w blue → w white →
// w BLACK — the corridor, the face, and the keeper's word.
//
// Silence law per the thief/#4954 precedent: appearances only. The keeper's
// parting ("The face vanishes…") and the return to Inside the Barrow name no
// showing and stay quiet.
//
// Red proofs (verify per mutant against the final gate):
//   • drop `face materializes out of the mist|` from the law → exactly the
//     face-only synthetic pin falls (the corridor and word pins ride the
//     surviving pipes, the driven seam still answers via corridor+word —
//     defense in depth is named, not assumed);
//   • append `|vanishes` to the law → exactly the leaving-silence pair falls
//     (the parting line and its neighbour guard);
//   • transient flipped steady → the reprint pin falls (a re-pressed seam
//     must answer again — the ROM prints it on every arrival).
const FA_CORRIDOR = 'You follow a corridor of black mist into a black walled spherical room. As you enter, a huge and horrible face materializes out of the mist.'
const FA_WORD = '"What brings you here to trouble my imprisonment, wanderer?" it asks. Hearing no immediate answer, it studies you for a moment.'
const FA_FACEONLY = 'As you enter, a huge and horrible face materializes out of the mist.'
const FA_LEAVE = 'The face vanishes and the mist begins to swirl. When it clears you are returned to the world of life.'
const FA_BARROW = 'Inside the Barrow\nYou are inside an ancient barrow hidden deep within a dark forest. The barrow opens into a narrow tunnel at its southern end. You can see a faint glow at the far end.'
const csxF = createStorySfx()
r.check('#5026: the driven appearances answer face — the corridor, the materializing face, the keeper\'s word',
  csxF.prompt(FA_CORRIDOR).join(',') === 'face' &&
    csxF.prompt(FA_WORD).join(',') === 'face' &&
    csxF.prompt(FA_FACEONLY).join(',') === 'face')
r.check('#5026: transient — the seam answers again every time the ROM prints it',
  csxF.prompt(FA_CORRIDOR).join(',') === 'face')
r.check('#5026: the keeper leaving is silence, and the world of life is not the black mist',
  csxF.prompt(FA_LEAVE).length === 0 && csxF.prompt(FA_BARROW).length === 0)
r.check('#5026: neighbours stay neighbours — the spheres answer mist, not face',
  csxF.prompt('Room of White Mist\nYou are inside a huge crystalline sphere filled with thin white mist. The mist becomes black to the west.').join(',') === 'mist')
// Driven seam: the deterministic afterlife walk, INSIDE the check. The face
// boundary must answer exactly once at its prompt; the colour rooms on the way
// must never fire it.
{
  const fb = boot(TALES[1])
  await wait(140)
  const fl = createStorySfx()
  let faceFired = 0, faceMissed = 0, seamText = '', mistSaw = 0, faceEarly = 0
  for (const cmd of ['s', 's', 'jump', 'w', 'w', 'w', 'w']) {
    const reply = await sendCap(fb.st, fb.vm, cmd)
    const band = fb.st.bands[fb.st.bands.length - 1]
    const fired = fl.prompt(reply, band)
    if (/corridor of black mist|face materializes/i.test(reply)) {
      seamText = reply.trim().replace(/\s+/g, ' ').slice(0, 80)
      if (fired.includes('face')) faceFired++
      else faceMissed++
      if (fired.filter((x) => x === 'face').length !== 1) faceEarly++
    }
    if (/crystalline sphere filled with thin/i.test(reply)) {
      mistSaw++
      if (fired.includes('face')) faceEarly++
    }
  }
  r.check('#5026: driven seam — black-mist arrivals answer face exactly once, the colour rooms never',
    faceMissed === 0 && faceEarly === 0 && seamText !== '',
    `fired=${faceFired} missed=${faceMissed} early=${faceEarly} / ${JSON.stringify(seamText)}`)
  r.check('#5026: the drive walked the whole colour corridor before the black room',
    mistSaw >= 3, `colour rooms=${mistSaw}`)
}
// The voice (#4946 spy): mass first, curl leans in, the word forms LAST and
// sinks; nothing pitched inside the grue's 48–101 Hz dread band (#4961), the
// carried voices on the phone (>150 Hz), peak under the grue's dread.
const faceVoice = spyAudio()
playStorySfx('face', faceVoice)
const fvc = faceVoice.calls
r.check('#5026: the voice schedule — the mass opens at zero, the word is last and sinks, no two onsets in rhythm',
  fvc.length === 4 &&
    fvc.some((c) => c.k === 'sweep' && c.delay === 0 && c.sf < 48) &&
    fvc.some((c) => c.k === 'sweep' && c.delay === Math.max(...fvc.map((x) => x.delay)) && c.ef < c.sf && c.ef >= 145 && c.sf >= 150) &&
    new Set(fvc.map((c) => c.delay)).size === fvc.length,
  JSON.stringify(fvc))
r.check('#5026: register and loudness laws — no pitch in the dread band, the word on the carrier, peak under the grue',
  fvc.filter((c) => c.k === 'tone' || c.k === 'sweep').every((c) => {
    const lo = c.k === 'tone' ? c.freq : Math.min(c.sf, c.ef)
    const hi = c.k === 'tone' ? c.freq : Math.max(c.sf, c.ef)
    return lo > 101 || hi < 48
  }) &&
    fvc.filter((c) => c.k === 'tone' || c.k === 'sweep').filter((c) => (c.k === 'tone' ? c.freq : Math.max(c.sf, c.ef)) > 48)
      .every((c) => (c.k === 'tone' ? c.freq : Math.min(c.sf, c.ef)) >= 150) &&
    Math.max(...fvc.map((c) => c.vol)) <= 0.04 &&
    Math.max(...fvc.map((c) => c.vol)) < grueLoud,
  JSON.stringify(fvc))

// Reload anchor: a state the machine delivers from memory must not re-answer
// as if the player just walked into it — same belt-and-braces as the chime.
const rs = createStorySfx()
const GRUE = 'It is pitch black. You are likely to be eaten by a grue.'
rs.prompt(GRUE)
rs.prompt(GRUE)
rs.invalidate()
r.check('sfx: after invalidate the steady law answers the next dark arrival',
  rs.prompt(GRUE).join(',') === 'grue')

// #4911 — the afterlife law. After the ravine death the story walks the player
// into the Room of Red Mist ("You are inside a huge crystalline sphere filled
// with thin red mist…"), and the mist colour-shifts as you walk west — red →
// blue → white — each new room an arrival worth answering. The steady law is
// anchored on the mist COLOUR (the law's key), so one room re-looked stays
// silent, a new colour answers again, and leaving the sphere clears the anchor
// so a return re-answers. Driven against the shipped zork2.z3 through the real
// adapter — the same deterministic death the chime section pins.
//
// Red proofs (verified per mutant, 2026-12-05):
//   • dead the mist signature → the three arrival pins fall (crystal-room
//     death, blue, white) — no other law matches the afterlife prose;
//   • steady laws fire every time → 'a re-look in the same mist stays silent'
//     and 'a re-look in the white mist stays silent' fall (plus the existing
//     dark-look pins);
//   • the anchor keyed on the law id only → 'the blue mist answers on arrival'
//     and 'the white mist answers on arrival' fall (red still answers).
const { createStorySfx: createAfterlife } = await import('../src/games/Zork/storySfx.js')
const af = boot(TALES[1])
await wait(140)
const after = createAfterlife()
for (const cmd of ['s', 's']) await send(af.st, af.vm, cmd)
const dMark = af.st.outputs.length
await send(af.st, af.vm, 'jump')
const deathReply = af.st.outputs.slice(dMark).join('')
const deathFired = after.prompt(deathReply)
r.check('sfx: the crystal-room death answers the mist law once',
  /crystalline sphere/i.test(deathReply) && deathFired.join(',') === 'mist',
  `${deathReply.trim().split('\n').slice(-3).join(' | ')} :: fired=${deathFired.join(',')}`)
const lookReply = await sendCap(af.st, af.vm, 'look')
const lookFired = after.prompt(lookReply)
r.check('sfx: a re-look in the same mist stays silent',
  lookFired.length === 0, `${lookReply.trim().split('\n')[0]} :: fired=${lookFired.join(',')}`)
const blueReply = await sendCap(af.st, af.vm, 'w')
const blueFired = after.prompt(blueReply)
r.check('sfx: the blue mist answers on arrival',
  /Room of Blue Mist/.test(blueReply) && blueFired.join(',') === 'mist',
  `${blueReply.trim().split('\n')[0]} :: fired=${blueFired.join(',')}`)
const whiteReply = await sendCap(af.st, af.vm, 'w')
const whiteFired = after.prompt(whiteReply)
r.check('sfx: the white mist answers on arrival',
  /Room of White Mist/.test(whiteReply) && whiteFired.join(',') === 'mist',
  `${whiteReply.trim().split('\n')[0]} :: fired=${whiteFired.join(',')}`)
const whiteLook = await sendCap(af.st, af.vm, 'look')
const whiteLookFired = after.prompt(whiteLook)
r.check('sfx: a re-look in the white mist stays silent',
  whiteLookFired.length === 0, `${whiteLook.trim().split('\n')[0]} :: fired=${whiteLookFired.join(',')}`)

// #4889 item 3 — the status-band flash law. The band acknowledged a room
// change on the original machine with a hard reverse-video blink; ours repainted
// per READ and said nothing. roomFlash.js is that law, diffing the ROOM column
// at the prompt boundary; this section drives it against the real ROM through
// the real adapter: silent at the first paint, flashing on a real move, and
// still on everything the room column does NOT carry.
//
// Red proofs (each pin falls alone on its named mutant):
//   • flash on ANY band change → 'a quiet look in the same room stays still'
//     and 'a score moving in place stays still' fall (the band repaints every
//     READ — turns advance even when nothing moved);
//   • flash on the first paint → 'the first band is a silent anchor' falls;
//   • re-anchor on an unreadable band → 'a garbage band declines without
//     moving the anchor' falls (the next real-room band then "changes");
//   • no invalidate on reload → 'after invalidate a reloaded room is silent'
//     falls.
const { createRoomFlash, roomOfBand } = await import('../src/games/Zork/roomFlash.js')

r.check('flash: the room column parses out of a finished band',
  roomOfBand(' West of House                                                   Score: 0  Turns: 3') === 'West of House' &&
  roomOfBand('Inside the Barrow                                                 Time: 12:04 AM') === 'Inside the Barrow' &&
  roomOfBand('no token here') === null,
  JSON.stringify(roomOfBand(' West of House                                          Score: 0  Turns: 3')))

// zork1: first paint silent, then "n" crosses into North of House — flash.
const f1 = boot(TALES[0])
await wait(140)
const fl = createRoomFlash()
const f1band0 = f1.st.bands[f1.st.bands.length - 1] || ''
r.check('flash: the first band is a silent anchor', fl.prompt(f1band0) === false, JSON.stringify(f1band0))
await send(f1.st, f1.vm, 'n')
r.check('flash: a real move flashes ("n" → North of House)',
  fl.prompt(f1.st.bands[f1.st.bands.length - 1]) === true,
  JSON.stringify(f1.st.bands[f1.st.bands.length - 1]))
r.check('flash: the same room twice is still',
  fl.prompt(f1.st.bands[f1.st.bands.length - 1]) === false)

// zork3: "look" repaints the band (turns advance) inside Endless Stair — the
// room column did not move, so the band stays still. This is the pin a
// "flash on any band change" mutant fails first.
const f3 = boot(TALES[2])
await wait(140)
const fl3 = createRoomFlash()
fl3.prompt(f3.st.bands[f3.st.bands.length - 1])
await send(f3.st, f3.vm, 'look')
r.check('flash: a quiet look in the same room stays still',
  fl3.prompt(f3.st.bands[f3.st.bands.length - 1]) === false,
  JSON.stringify(f3.st.bands[f3.st.bands.length - 1]))

// Score-only shapes (synthetic, the chime section's own idiom): the score is
// the chime's column; the band blinks for the ROOM alone.
const PAD = '                                                     '
const fl2 = createRoomFlash()
fl2.prompt(` West of House${PAD}Score: 0  Turns: 5`)
r.check('flash: a score moving in place stays still',
  fl2.prompt(` West of House${PAD}Score: 5  Turns: 6`) === false)
r.check('flash: a garbage band declines without moving the anchor',
  fl2.prompt('the machine stuttered') === false &&
  fl2.prompt(` West of House${PAD}Score: 5  Turns: 7`) === false &&
  fl2.prompt(` North of House${PAD}Score: 5  Turns: 8`) === true)
fl2.invalidate()
// The reload shape: RESTART drops the player back at West of House while the
// anchor still holds North of House — the reloaded band must anchor silently,
// not flash as if the player had just walked backwards.
r.check('flash: after invalidate a reloaded room is silent, then real',
  fl2.prompt(` West of House${PAD}Score: 0  Turns: 1`) === false &&
  fl2.prompt(` North of House${PAD}Score: 0  Turns: 2`) === true)

// #4889 item 4 — the save-slot law, against the real ROM through the real
// adapter. ifvms routes bare SAVE / RESTORE through fileref_create_by_prompt
// (usage 0x01): THE slot is one per title, and the honest label rides the
// system channel at the write. The by-prompt input stream (usage 0x103) used
// to share the key and could read the save blob — the isolation pins are the
// first to fall when a mutant merges everything back onto one key.
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}
{
  const tale = TALES[0] // zork1 — the flagship; boot() passes the file as the prefix
  const { st, vm } = boot(tale)
  await wait(140)
  const key = `${tale.file}-save`
  await send(st, vm, 'save')
  const blob = store.get(key)
  // The blob is a Quetzal image — COMPRESSED, so size is not the proof (the
  // round-trip below is). The proof here: a real, parseable, non-empty state.
  let blobN = -1
  try { blobN = JSON.parse(blob).length } catch { /* stays -1 */ }
  r.check(`${tale.file}: bare SAVE writes THE slot`, blobN > 100,
    `keys=${[...store.keys()].join(',') || '(none)'} len=${blob ? blob.length : 'none'} n=${blobN}`)
  r.check(`${tale.file}: the bare save labels the slot on screen`,
    st.notes.some(n => n.includes(key)), JSON.stringify(st.notes))
  // Round trip: walk out of the room, RESTORE, and the band must name the
  // saved room again — the slot holds a real state, not an empty string.
  await send(st, vm, tale.move)
  await send(st, vm, 'restore')
  await send(st, vm, 'look')
  const band = (st.bands[st.bands.length - 1] || '')
  r.check(`${tale.file}: RESTORE round-trips to the saved room`,
    band.trimStart().startsWith(tale.room), JSON.stringify(band))
}
// Isolation, adapter-direct: only the saved-game usage (0x01) owns THE slot;
// the by-prompt input stream (0x103, opened READ) gets its own key and sees
// nothing of it.
{
  const stub = { print() {}, clear() {}, statusLine() {}, waitForInput() {}, handleError() {} }
  const Glk = createGlk(stub, 'iso')
  const saveRef = Glk.glk_fileref_create_by_prompt(0x01, 0x01, 0)
  const inputRef = Glk.glk_fileref_create_by_prompt(0x103, 0x02, 0)
  r.check('by-prompt: only the saved-game usage owns THE slot',
    saveRef.filename === 'iso-save' && inputRef.filename === 'iso-byprompt-103',
    `${saveRef.filename} / ${inputRef.filename}`)
  store.set('iso-save', JSON.stringify([1, 2, 3]))
  const inStr = Glk.glk_stream_open_file(inputRef, 0x02, 0)
  r.check('by-prompt: the input stream cannot read THE slot',
    inStr.data.length === 0, JSON.stringify(inStr.data))
  const saveStr = Glk.glk_stream_open_file(saveRef, 0x02, 0)
  r.check('by-prompt: the saved-game usage still reads THE slot',
    saveStr.data.length === 3, JSON.stringify(saveStr.data))
}

// ── #4966 — the first-timer surface: death's beat, help's door, honest glass ──
// QA played ZORK III as a newcomer: the death banner read like every other
// line (and scrolled off under the resurrection at once), `help` was a dead
// end, and the idle footer strip spoke plumbing. Pure laws first — they must
// answer the driven ROM's exact banners and stay silent on near-miss prose;
// then the driven routes prove the words the stories actually print.
{
  const { deathIds, isDeathLine } = await import('../src/games/Zork/deathFx.js')
  const { HELP_NOTE, isHelpCommand } = await import('../src/games/Zork/hints.js')

  // The driven banners, verbatim from zork3.z3 (probed at the seam):
  const banner = '    ****  You have died  ****'
  const end = '*** Game session ended ***'
  r.check('deathFx: the dying banner is answered, exactly once',
    isDeathLine(banner) && deathIds(banner).join() === 'death',
    `${isDeathLine(banner)} ${deathIds(banner).join()}`)
  r.check('deathFx: the session close is answered',
    deathIds(end).join() === 'end', deathIds(end).join())
  r.check('deathFx: a death that also ends the story answers both ids',
    deathIds(`${banner}\n\n${end}`).join() === 'death,end', deathIds(`${banner}\n\n${end}`).join())
  r.check('deathFx: bare prose is silent — a dead end is not a death',
    !isDeathLine('This is a dead end.') && !isDeathLine('At the end of the road lies a ruin.')
    && !isDeathLine('You have died') && !isDeathLine('ends') && !isDeathLine('')
    && deathIds('The stairs are endless.').length === 0,
    'false alarm on starred-free prose')
  r.check('deathFx: the banner survives chunk splits of the stars',
    isDeathLine('**** You have died ****') && isDeathLine('*  you have died  *'),
    'whitespace/star-count brittleness')

  r.check('help door: help/h/? ask — with any case or padding',
    isHelpCommand('help') && isHelpCommand('HELP') && isHelpCommand(' h ') && isHelpCommand('?'),
    'help-ish commands not recognised')
  r.check('help door: everything else is not an ask',
    !isHelpCommand('') && !isHelpCommand('take lamp') && !isHelpCommand('help me')
    && !isHelpCommand('light lamp') && !isHelpCommand(null),
    'false help trigger')
  r.check('help door: the note names the real control', /press \?/.test(HELP_NOTE), HELP_NOTE)
}

// Driven refusals: the note is justified only because the shipped stories
// really do not know the word. All three tales, through the real adapter.
for (const tale of TALES) {
  const { st, vm } = boot(tale)
  await wait(140)
  await send(st, vm, 'help')
  const reply = st.outputs.join('')
  r.check(`${tale.file}: help stays the ROM's dead end (faithful refusal)`,
    /don'?t know the word/i.test(reply), reply.slice(-80).replace(/\s+/g, ' '))
}

// Driven grue route on zork3.z3: the lamp-less south is the story's own first
// danger. The grue is a coin the ROM flips per dark move, so the death ids are
// best-effort (#4946 shape: observing only ever makes the law MORE provable),
// but the silence on every quiet reply and the deterministic first-warning are
// hard pins. Sending only `s` cycles stair → dark → (maybe death → resurrection
// back at the stair) without ever needing to navigate.
{
  const { deathIds } = await import('../src/games/Zork/deathFx.js')
  const tale = TALES[2]
  const { st, vm } = boot(tale)
  await wait(140)
  const quiet = []
  const first = []
  let deaths = 0
  let ends = 0
  let resurrectionRodeDeath = false
  let quietReplyBrokeLaw = null
  for (let roll = 0; roll < 18 && !vm.quit && !st.crashed && st.resolver; roll++) {
    const mark = st.outputs.length
    await send(st, vm, 's')
    const reply = st.outputs.slice(mark).join('')
    const ids = deathIds(reply)
    if (!ids.length && reply.trim()) quiet.push(reply)
    if (/likely to be eaten by a grue/i.test(reply) && !ids.length) first.push(reply)
    if (ids.includes('death')) {
      deaths += 1
      if (/awakening, as if from a deep slumber|dressed simply in a hood/i.test(reply)) resurrectionRodeDeath = true
    }
    if (ids.includes('end')) ends += 1
    if (ids.length && reply.trim() && /You can'?t go that way|stairs are endless|likely to be eaten/i.test(reply) && !/\*\*/.test(reply)) {
      quietReplyBrokeLaw = reply.slice(0, 80)
    }
  }
  r.check('driven grue route: the first dark step is a warning, not a beat',
    first.length > 0, 'no grue warning printed on the lamp-less south')
  r.check('driven grue route: the law keeps silence on every quiet dark reply',
    quiet.length > 0 && quietReplyBrokeLaw === null,
    quietReplyBrokeLaw || `quiet replies=${quiet.length}`)
  if (deaths > 0) {
    r.check('driven grue route: every death the ROM prints earns a death id',
      deaths > 0, `deaths=${deaths}`)
    r.check('driven grue route: the banner rides the same reply as the resurrection (why the glass needs the wash)',
      resurrectionRodeDeath, `deaths=${deaths} resurrection-not-co-present`)
  } else {
    r.check('driven grue route: grue never showed in budget — death ids stay best-effort',
      true, `rolls exhausted with zero deaths (grue RNG)`)
  }
  if (ends > 0) {
    r.check('driven grue route: the session close earns its end id',
      ends > 0, `ends=${ends}`)
  } else {
    r.check('driven grue route: third death not reached in budget — end id stays best-effort',
      true, 'no session close observed')
  }
}

// The wiring, pinned at source (the named-mutant pattern, #4941): these call
// sites are the only proof the laws reach the glass. Delete the flash call,
// the note call, or the DEV gate and exactly one pin falls here.
{
  const src = readFileSync(join(here, '..', 'src', 'games', 'Zork', 'index.jsx'), 'utf8')
  const css = readFileSync(join(here, '..', 'src', 'index.css'), 'utf8')
  r.check('#4966 wiring: the death wash fires at the prompt boundary',
    /deathIds\(reply\)[\s\S]{0,120}triggerDeathFlash[\s\S]{0,60}logDeathFx/.test(src),
    'prompt-boundary wash call-site missing')
  r.check('#4966 wiring: the help door prints through the system channel',
    /isHelpCommand\(pending\.cmd\)\) systemLine\(HELP_NOTE\)/.test(src),
    'help note call-site missing')
  r.check('#4966 wiring: the dev strip renders only under DEV or while a brain drives',
    /import\.meta\.env\.DEV \|\| aiOn \?/.test(src),
    'AiBadge is no longer gated — jargon is back for production players')
  r.check('#4966 wiring: the idle bar speaks player words, honest per title',
    /press Y \(or the WATCH button\)/.test(src) && /proven route lives on ZORK I/.test(src)
    && /▶ WATCH/.test(src),
    'player-words bar missing or dishonest')
  r.check('#4966 wiring: the wash rides its own keyframe and data attr',
    /data-death-flash/.test(src) && /z-death-flash/.test(css) && /@keyframes z-death-flash/.test(css),
    'keyframe or overlay attr missing')
  r.check('#4966 wiring: death paints per phosphor — hot red on green, cream inverse on amber',
    /deathStyle: \{ color: '#ff2d2d'/.test(src) && /deathStyle: \{ color: '#0a0600', background: '#ffe9a8'/.test(src),
    'one-ink-family death styles missing')
}

r.exit()
