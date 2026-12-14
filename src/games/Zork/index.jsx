import React, { useEffect, useRef, useState, useCallback } from 'react'
import { ZVM } from 'ifvms'
import { createGlk } from './GlkAdapter'
import PauseOverlay from '../../components/PauseOverlay'
import AiBadge from '../../components/AiBadge'
import { AgentLoop } from '../../ai/loop'
import { ZorkExplorer } from './agent/explorer'
import { GAMES } from '../../config/games'
import { hintLine, HELP_NOTE, isHelpCommand } from './hints'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { TranscriptSensor } from './sensors/transcript'
import { effectiveArm, armsForGame, setArm as selectArm, getArm } from '../../ai/arms'
import { isWatchKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { audioController } from '../../utils/AudioController'
import { createScoreDing, logScoreDing, scoreSfxLog } from './scoreDing'
import { createStorySfx, logStorySfx, storySfxLog } from './storySfx'
import { playStorySfx } from './voices'
import { createRoomFlash, logRoomFlash, roomFlashLog } from './roomFlash'
import { deathIds, isDeathLine, logDeathFx, deathFxLog } from './deathFx'

// Art pass (#4429): the trilogy ages the hardware. ZORK III shipped in 1982,
// when amber P3 monochrome tubes were the desk standard — so the final chapter
// rides its own glass. One phosphor means ONE ink family: the roles a colour
// tube splits across green/amber/cyan/red live here as brightness, weight,
// slant and reverse video, exactly how real terminals told them apart. The
// siblings keep their proven green P1 glass byte-identical; the layout, the
// band laws and every testid are untouched.
const PHOSPHORS = {
  green: {
    core: '#33ff33',
    rgb: '51, 255, 51',
    // #6539: the unlit-glass grain + centre-haze alphas, per phosphor. The P1
    // keeps #4889's measured pair; the amber P3 carries its own below, because
    // the same alphas composite to a brown floor on a warm phosphor.
    grain: [0.1, 0.065, 0.028],
    haze: [0.085, 0.02],
    // #6085: the P1 glass keeps #4429's own law — ONE ink family, the roles a
    // colour tube splits across hues carried as brightness, weight, slant and
    // reverse video, exactly the encoding the amber palette above already keeps
    // (and the mirror of it, role for role): the player's own echo rides WEIGHT
    // and a hotter beam, the coaching voice rides SLANT and a dimmer one, an
    // error is REVERSE VIDEO at the band's own ink. A 1981 monochrome tube had
    // no second hue to spend; the frame stops reading as a green tube with web
    // accents pasted on. The death banner keeps its documented #4966 hot red —
    // a dying tube outranks the page, and that call is already on the record.
    commandClass: 'font-bold',
    commandStyle: { color: '#b8ffb8', textShadow: '0 0 6px rgba(51, 255, 51, 0.55)' },
    systemClass: 'italic',
    systemStyle: { color: '#2bd42b' },
    errorClass: '',
    errorStyle: { color: '#001400', background: '#33ff33' },
    loadErrorStyle: { color: '#001400', background: '#33ff33' },
    // #4966 item 2: the death banner. A green P1 splits its alarm across hues
    // — the error red, pushed hot with a glow so the banner outranks the page.
    deathClass: 'font-bold',
    deathStyle: { color: '#ff2d2d', textShadow: '0 0 9px rgba(255, 45, 45, 0.65)' },
    deathRgb: '255, 45, 45',
  },
  amber: {
    core: '#ffb61a',
    rgb: '255, 182, 26',
    // #6539: P3 amber at the P1 alphas lifts the dead glass to olive-brown —
    // warm phosphor at 8-10% over near-black IS brown, and the lattice
    // screen-doors the prose. A real P3 face stays black with a faint grain,
    // so the amber tube rides the same law at its own alphas: the beam glow
    // still registers, the floor stays black.
    // #7210: the QA rung-7 pass measured #6539's over-correction — at these
    // alphas the amber face read as a dead void at d1 (centre-haze luminance
    // ~3% against the P1's ~6.5%, lattice invisible), while the sibling's
    // equal-boost A/B showed the lit glass it was meant to keep. The law is
    // unchanged — glow registers, floor stays black — the alphas simply move
    // back up to it, short of the P1 pair that went brown: haze 0.045 -> 0.075
    // (~5.5% luminance), grain 0.05/0.032/0.014 -> 0.07/0.045/0.02.
    grain: [0.07, 0.045, 0.02],
    haze: [0.075, 0.018],
    commandClass: 'font-bold',
    commandStyle: { color: '#ffe9a8', textShadow: '0 0 6px rgba(255, 233, 168, 0.55)' },
    systemClass: 'italic',
    systemStyle: { color: '#c98a10' },
    errorClass: '',
    errorStyle: { color: '#0a0600', background: '#ffb61a' },
    loadErrorStyle: { color: '#0a0600', background: '#ffb61a' },
    // #4966 item 2: the death banner on amber glass. One ink family — the
    // alarm is REVERSE VIDEO at the brightest cream (above the error's amber,
    // the way brightness carries what a colour tube would call red).
    deathClass: 'font-bold',
    deathStyle: { color: '#0a0600', background: '#ffe9a8', padding: '0 4px' },
    deathRgb: '255, 233, 168',
  },
}

// #4886: the Infocom `ding!`. A bell is three voices at runtime — the bright
// strike (E6), its fifth shimmer (B6) a breath behind, and the body (E5)
// ringing underneath. Same house rule as every other sound here: synthesized,
// no assets, and the AudioContext is already unlocked by the keystrokes that
// play the game (App.jsx).
function playScoreChime() {
  audioController.playTone(659.25, 0.28, 'sine', 0.05)
  audioController.playTone(1318.51, 0.12, 'triangle', 0.09)
  audioController.playTone(1975.5, 0.16, 'triangle', 0.07, 0.012)
}

// #4889 item 1 / #4946: the soundscape beyond the chime. The laws
// (storySfx.js) decide WHEN the story's own prose is answered; the voices
// (voices.js) decide HOW — synthesized at runtime, no assets, and pure so a
// Node check can hear the schedule against a spy audio object.

function ZorkGame({ storyFile, label, route = '/zork', phosphor = 'green' }) {
  const ph = PHOSPHORS[phosphor] || PHOSPHORS.green
  // #1637 WATCH — the proven explorer brain on one key. The gate is honest:
  // ZorkExplorer's map and route are proven on ZORK I (zorkcheck/zorkuicheck);
  // the sequels carry no proven route, so there Y stays a letter, not a guide.
  const canWatch = route === '/zork'
  const [lines, setLines] = useState([])
  const [inputEnabled, setInputEnabled] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [paused, setPaused] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // #3962: the v3 status line — room left, "Score: N  Turns: M" right, drawn by
  // the story itself (zvm io.js v3_status, rock-202 TextGrid). Mirrored in a ref
  // so the harness reads it synchronously like the transcript log.
  const [statusText, setStatusText] = useState(null)
  const statusRef = useRef(null)
  // #4889 item 3: the band's room-change blink. `bandFlash` inverts the strip
  // for one hard terminal blink (no fade — 1980 glass cuts, it does not glow);
  // the timer ref lets a second room change re-arm the same window.
  const [bandFlash, setBandFlash] = useState(false)
  const flashTimerRef = useRef(null)
  // #4966 item 2: the death wash — one hard full-screen flash that fades out,
  // the same cut-not-glow gesture as the band blink. QA died on turn 5 and the
  // banner read like every other line; a wash the whole glass feels makes the
  // dying land before the resurrection prose scrolls it away.
  const [deathFlash, setDeathFlash] = useState(false)
  const deathFlashTimerRef = useRef(null)
  // ── STAGE 5a: the first face ────────────────────────────────────────────────
  // The brain has lived in Node since it was written; this is the first time a
  // visitor can press it. `aiOn` is the truth of who owns the keyboard, and
  // `aiStatus` is the loop's own report (never a decoration — AiBadge prints its
  // reason when it stops).
  const [aiOn, setAiOn] = useState(false)
  const [aiStatus, setAiStatus] = useState(null)
  const [aiNote, setAiNote] = useState(null)
  const [arm, setArmState] = useState(() => getArm())

  const loopRef = useRef(null)
  const brainRef = useRef(null)
  const replyWaiterRef = useRef(null)
  const bootedRef = useRef(false)

  const vmRef = useRef(null)
  const glkRef = useRef(null)
  const inputResolverRef = useRef(null)
  const dingRef = useRef(createScoreDing()) // #4886 — the chime's anchor lives here
  const sfxRef = useRef(createStorySfx()) // #4889 — the soundscape laws' anchors live here
  const flashRef = useRef(createRoomFlash()) // #4889 item 3 — the band's room anchor
  const historyRef = useRef([])
  const historyIndexRef = useRef(-1)
  const outputRef = useRef(null)
  const inputRef = useRef(null)
  const containerRef = useRef(null)

  // ── AI seam (see src/ai/percept.js) ─────────────────────────────────────────
  // logRef mirrors the printed text synchronously, because setLines is batched
  // and a harness that reads `lines` right after a command would see nothing.
  // pendingRef remembers which command the machine is currently replying to, so
  // the reply can be paired with it when the NEXT input request arrives — that
  // is the only moment we know the whole response has been printed.
  const logRef = useRef([])
  const pendingRef = useRef(null)
  const sensorRef = useRef(new TranscriptSensor())

  const scrollToBottom = useCallback(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [])

  // #4889 item 3: one hard reverse-video blink on the band, ~half a second —
  // the terminal's own "this line is new" gesture. Re-arming clears the old
  // window so two quick room changes still read as one acknowledged blink.
  const triggerBandFlash = useCallback(() => {
    setBandFlash(true)
    clearTimeout(flashTimerRef.current)
    flashTimerRef.current = setTimeout(() => setBandFlash(false), 520)
  }, [])

  // #4966 item 2 — re-arming keeps two quick deaths (the grue is generous at
  // the Endless Stair) reading as two beats, never one long wash.
  const triggerDeathFlash = useCallback(() => {
    setDeathFlash(true)
    clearTimeout(deathFlashTimerRef.current)
    deathFlashTimerRef.current = setTimeout(() => setDeathFlash(false), 460)
  }, [])

  useEffect(() => () => clearTimeout(flashTimerRef.current), [])
  useEffect(() => () => clearTimeout(deathFlashTimerRef.current), [])

  useEffect(scrollToBottom, [lines, scrollToBottom])

  // Focus input when enabled
  useEffect(() => {
    if (inputEnabled && inputRef.current && !paused) {
      inputRef.current.focus()
    }
  }, [inputEnabled, paused])

  // Initialize VM
  useEffect(() => {
    let cancelled = false

    async function loadGame() {
      try {
        const base = import.meta.env.BASE_URL
        const response = await fetch(`${base}${storyFile}`)
        if (!response.ok) throw new Error(`Failed to load ${storyFile}: ${response.status}`)
        const arrayBuffer = await response.arrayBuffer()
        const gameData = new Uint8Array(arrayBuffer)

        if (cancelled) return

        const terminal = {
          print(text) {
            if (!text) return
            // #2876: the story prints its own "> " prompt into the output stream
            // right before every input request, and sendCommand echoes the typed
            // command as its own amber `> cmd` line — every turn showed TWO
            // prompts. The amber echo stays: it is the transcript record a reader
            // (and the sensor pairing) reads. The bare one goes — a trailing
            // prompt fragment never reaches the log or the screen.
            text = text.replace(/\s*>\s*$/, '')
            if (!text) return
            logRef.current.push(text)
            setLines(prev => {
              const newLines = [...prev]
              const parts = text.split('\n')
              parts.forEach((part, i) => {
                if (i === 0 && newLines.length > 0 && newLines[newLines.length - 1].type === 'output') {
                  // Append to last output line if it didn't end with newline
                  const merged = newLines[newLines.length - 1].text + part
                  // #4966 item 2: a merged line that carries the death banner
                  // still paints as the beat — classification follows the text,
                  // not the chunk boundary.
                  newLines[newLines.length - 1] = {
                    type: isDeathLine(merged) ? 'death' : 'output',
                    text: merged
                  }
                } else {
                  newLines.push({ type: isDeathLine(part) ? 'death' : 'output', text: part })
                }
              })
              return newLines
            })
          },
          clear() {
            setLines([])
          },
          statusLine(text) {
            statusRef.current = text
            setStatusText(text)
          },
          systemNote(text) {
            // #4889 item 4 — the honest one-slot label rides the system colour
            // so it reads as ours and not the story's, and is deliberately NOT
            // pushed to logRef: the brain's corpus stays the story's own words
            // (the #2876 first-play hint's channel, reused).
            setLines(prev => [...prev, { type: 'system', text }])
          },
          waitForInput(callback) {
            // The machine has finished replying to the previous command: hand that
            // exchange to the sensor before asking for the next one.
            const pending = pendingRef.current
            if (pending) {
              pendingRef.current = null
              // One sample for the actuator's own rhythm: how long a command→prompt
              // round trip costs on THIS machine, right now. It is what bounds the
              // next wait instead of a guessed constant.
              promptMsRef.current.push(performance.now() - pending.at)
              if (promptMsRef.current.length > 12) promptMsRef.current.shift()
              const reply = logRef.current.slice(pending.mark).join('')
              try {
                // saw() FIRST: the brain's next sense() must never read a world
                // state that hasn't been fed the reply it is waiting on.
                sensorRef.current.saw(pending.cmd, reply)
              } catch (e) {
                console.error('[zork sensor]', e)
              }
              const waiter = replyWaiterRef.current
              replyWaiterRef.current = null
              if (waiter) waiter(reply)
              // #4889 — the soundscape laws listen at the same prompt boundary
              // as the chime: the reply is whole here, so a law never hears
              // "eaten by a grue" halfway through the digits of a sentence.
              // Steady laws (the grue warning) answer on arrival only; the
              // transient ones (the hollow voice, the crash) answer every time.
              // #4933: the band rides along — the room-keyed laws answer the
              // story's own word for where you are, from the same finished
              // status line the chime diffs.
              for (const id of sfxRef.current.prompt(reply, statusRef.current)) {
                playStorySfx(id, audioController)
                logStorySfx(id)
              }
              // #4966 item 2 — the death wash answers at the same prompt
              // boundary: the reply is whole here, so a banner split across
              // print chunks is never missed. One re-armed flash per reply —
              // two ids in one death (dying AND ending) still read as one beat.
              for (const id of deathIds(reply)) {
                triggerDeathFlash()
                logDeathFx(id)
              }
              // #4966 item 3 — `help` is a dead end in the ROM (driven on all
              // three tales: I don't know the word "help".). The story stays
              // faithful; the SITE prints its own door under the refusal, in
              // the opening hint's system channel (ours, not the story's).
              if (isHelpCommand(pending.cmd)) systemLine(HELP_NOTE)
            } else if (!bootedRef.current) {
              // THE OPENING. Zork prints its banner and the first room description
              // BEFORE it ever asks for a command, and this sensor only learned
              // replies to commands — so the browser brain woke up with no origin
              // at all and sat still until the watchdog called it idle. The room
              // description was right there in the log. `look` is the honest label
              // for what the game just did to us: described where we are.
              bootedRef.current = true
              try { sensorRef.current.saw('look', logRef.current.join('')) }
              catch (e) { console.error('[zork sensor opening]', e) }
              // #2876: a newcomer's first Enter earned "I beg your pardon?" —
              // nothing on screen ever said this game is typed. One line under
              // the banner, in the system colour so it reads as ours and not
              // the story's. Deliberately NOT pushed to logRef: the brain's
              // corpus stays the story's own words.
              setLines(prev => [...prev, {
                type: 'system',
                text: hintLine(route),
              }])
            }
            // #4886 — the Infocom chime, decided at the PROMPT boundary.
            // v3_status has just repainted the band with the score the story
            // earned on this turn; the original interpreter diffed the same
            // variables and dinged exactly here. The band must not be diffed
            // per emit (partial digits) — see scoreDing.js.
            if (dingRef.current.prompt(statusRef.current)) {
              playScoreChime()
              logScoreDing()
            }
            // #4889 item 3 — the band answers a room change at the same
            // boundary: one hard reverse-video blink, the room column only.
            // Score/turns moving in place is the chime's business — see
            // roomFlash.js.
            if (flashRef.current.prompt(statusRef.current)) {
              triggerBandFlash()
              logRoomFlash()
            }
            inputResolverRef.current = callback
            setInputEnabled(true)
          },
          handleError(msg) {
            setLines(prev => [...prev, { type: 'error', text: `Error: ${msg}` }])
          }
        }

        const savePrefix = label.toLowerCase().replace(/\s+/g, '-')
        const Glk = createGlk(terminal, savePrefix)
        glkRef.current = Glk // #4889 item 4 — handleSubmit hands blocked filerefs back

        if (cancelled) return

        const vm = new ZVM()
        vm.prepare(gameData, { Glk })
        vmRef.current = vm
        setLoading(false)
        try {
          vm.start()
        } catch (startErr) {
          console.error('VM start error:', startErr)
          console.error('Stack:', startErr.stack)
          if (!cancelled) setError(`VM start: ${startErr.message}\n${startErr.stack}`)
        }
      } catch (e) {
        console.error('Failed to load Zork game:', e)
        console.error('Stack:', e.stack)
        if (!cancelled) setError(`${e.message}\n${e.stack}`)
      }
    }

    loadGame()
    return () => { cancelled = true }
  }, [storyFile, label, route])

  // Seedless report (#1473): the story file is a static ROM — no seed to pin.
  // tick is elapsed frames; score/done stay honest zeros (the transcript, not a
  // scalar, describes a Zork run). Same pattern as components/DosShell.jsx.
  useEffect(() => {
    let tick = 0
    let alive = true
    const raf = () => { if (alive) { tick++; requestAnimationFrame(raf) } }
    requestAnimationFrame(raf)
    exposeFeedbackState(() => ({ tick, score: 0, done: false }))
    return () => {
      alive = false
      unexposeFeedbackState()
    }
  }, [])

  // The single actuator for this game: humans reach it through the form, the AI
  // (and every check) reach it through __zorkTest.send. Keeping one path means
  // the AI cannot pass a test the player's own input path would fail.
  const sendCommand = useCallback((command) => {
    const text = String(command ?? '')
    // #4886: a typed RESTART/RESTORE un-anchors the chime — the score that
    // repaints next arrives from memory or a fresh machine, and chiming for a
    // reload would credit the player for points they did not just earn.
    if (/^\s*(restart|restore)\b/i.test(text)) {
      dingRef.current.invalidate()
      sfxRef.current.invalidate() // #4889 — a reload re-anchors the laws too
      flashRef.current.invalidate() // #4889 item 3 — …and the band's room anchor
    }
    setInputValue('')
    setInputEnabled(false)

    if (text.trim()) {
      historyRef.current.push(text)
      historyIndexRef.current = historyRef.current.length
    }

    setLines(prev => [...prev, { type: 'command', text: `> ${text}` }])
    pendingRef.current = { cmd: text, mark: logRef.current.length, at: performance.now() }

    const resolver = inputResolverRef.current
    if (resolver) {
      inputResolverRef.current = null
      resolver(text)
      if (vmRef.current && !vmRef.current.quit) {
        try {
          vmRef.current.resume(text.length)
          // #4889 item 4 — the by-prompt fileref is a BLOCKING call: a bare
          // SAVE / RESTORE (and TRANSCRIPT, the input stream) parks the VM
          // mid-run and waits for the fileref back through resume(fref). Hand
          // it over — without this the machine freezes at the save with no
          // "Ok.", no slot written, and the field stays dark until reload.
          if (vmRef.current.glk_blocking_call === 'fileref_create_by_prompt') {
            const fref = glkRef.current && glkRef.current.takeFref()
            if (fref) vmRef.current.resume(fref)
          }
        } catch (err) {
          console.error('VM resume error:', err)
          setLines(prev => [...prev, { type: 'error', text: `VM Error: ${err.message}` }])
        }
      }
    }
  }, [])

  /**
   * The agent's actuator. SAME `sendCommand` the form calls — which is the whole
   * point of the seam: the brain cannot pass a turn the player's keyboard would
   * fail. It resolves only when the machine has finished replying, because a
   * brain that acts before reading the reply is a brain walking into walls.
   * If the VM is mid-reply we wait for the prompt rather than dropping the
   * command on the floor.
   *
   * But "wait for the prompt" cannot mean *forever*. The first version polled
   * `inputResolverRef` on a 60 ms chain with no bound at all, so a machine that
   * never returned to the prompt parked the whole loop inside one `await` —
   * `aiRunning()` still said true, `exchanges` never moved again, and every
   * observer (the HUD, `zorkuicheck`, the person watching) saw an agent that was
   * "still thinking" forever. That is the bug `zorkuicheck` hit under load.
   *
   * So the wait is bounded by the machine's own rhythm, not a guessed constant:
   * the last few command→prompt latencies are measured, and the budget is
   * `max(3 s, 8 × median)` — on a box taking 1 s a turn it is 8 s, on one taking
   * 4 s a turn it is 32 s. Overrun, the turn is handed back empty, the loop sees
   * a percept that has not changed, and the watchdog does what a watchdog is for:
   * stop, with a reason anyone can read.
   */
  const systemLine = useCallback((text) => {
    setLines(prev => [...prev, { type: 'system', text }])
  }, [])

  const promptMsRef = useRef([])
  const inFlightRef = useRef(false)
  const actStatRef = useRef({ timeouts: 0, waited: 0, worst: 0 })

  const agentSend = useCallback((command) => new Promise((resolve) => {
    const myLoop = loopRef.current
    const t0 = performance.now()
    let timer = null
    const finish = (reply) => {
      if (timer) { clearTimeout(timer); timer = null }
      const dt = performance.now() - t0
      actStatRef.current.waited = dt
      if (dt > actStatRef.current.worst) actStatRef.current.worst = dt
      resolve(reply)
    }
    const attempt = () => {
      // THIS loop, still running. `loopRef.current` is replaced when a human takes
      // the keyboard and PLAY is pressed again, and an attempt from the old loop
      // must not fire a command into the new one's turn.
      if (loopRef.current !== myLoop || !myLoop?.running) return finish('')
      const lat = promptMsRef.current
      const med = lat.length >= 3 ? lat.slice(-5).sort((a, b) => a - b)[Math.floor(Math.min(5, lat.length) / 2)] : 700
      // Scaled to the machine's own rhythm, but CEILED: a median contaminated by a
      // starved runner must not buy a five-minute wait. The point of the bound is
      // that a wedge becomes a visible, recoverable event inside seconds.
      const budget = Math.min(20000, Math.max(3000, med * 8))
      if (performance.now() - t0 > budget) {
        actStatRef.current.timeouts++
        inFlightRef.current = false
        systemLine(`[ai] the machine did not answer within ${Math.round(budget / 100) / 10} s — handing the turn back`)
        return finish('')
      }
      // ONE command in flight. `sendCommand` with no pending prompt is a silent
      // drop — it echoes the line and never resumes the machine — so a second act
      // launched while one is still waiting does not just fail, it desynchronises
      // the interpreter: `resume()` can arrive for an input event that was already
      // consumed, and the machine then waits for a keystroke nobody will send.
      if (!inputResolverRef.current || inFlightRef.current) { timer = setTimeout(attempt, 60); return }
      inFlightRef.current = true
      const earlier = replyWaiterRef.current
      replyWaiterRef.current = (reply) => {
        if (earlier) earlier(reply)
        inFlightRef.current = false
        finish(reply)
      }
      sendCommand(command)
    }
    attempt()
  }), [sendCommand, systemLine])


  const stopAi = useCallback((reason = 'stopped') => {
    if (loopRef.current) loopRef.current.stop(reason)
    loopRef.current = null
    replyWaiterRef.current = null
    inFlightRef.current = false
    setAiOn(false)
    setAiStatus({ running: false, reason, diary: [], stuck: 0, invalid: 0, successRate: null })
    return null
  }, [])

  const startAi = useCallback(() => {
    if (loopRef.current?.running || paused) return null
    const brain = new ZorkExplorer({ send: agentSend, sensor: sensorRef.current, onEvent: () => {} })
    const loop = new AgentLoop({
      brain,
      arm: effectiveArm(GAMES.find(g => g.path === route)),
      watchdog: 14,          // a human is watching; give it rope before crying stuck
      maxIdleTicks: 3,
      minActionGapMs: 600,   // slow enough that a person can read each reply
    })
    brainRef.current = brain
    loopRef.current = loop
    setAiOn(true)
    setAiStatus(null)
    setAiNote(`taking the keyboard — arm: ${arm}`)
    // ONE driver. `loop.start()` already arms its own timer chain, and this used
    // to run a second chain here (`while (running) await tick()`), so two `tick()`s
    // were in flight at once: two `agentSend`s, both looking for the prompt, one
    // `resume()` arriving at a machine that was not asking. That is the wedge the
    // CI run saw as "1 rooms" — the loop still said `running`, and nothing ever
    // moved again. The loop's clock is the timer; this component only watches,
    // through `onStatus`, which is also why the HUD updates on the beat now.
    loop.onStatus = (st) => {
      setAiStatus(st)
      if (!st.running && loopRef.current === loop) {
        loopRef.current = null
        setAiOn(false)
        systemLine(`[ai] stopped — ${st.reason || 'no move'}`)
      }
    }
    loop.start()
    return null
  }, [agentSend, arm, paused, route, systemLine])

  /**
   * ARBITRATION — one keyboard, one owner, decided by whoever typed last.
   *
   * While the agent plays, the input field is disabled, so a human keystroke
   * cannot interleave with an agent command ("n" landing inside the half-typed
   * "north" the machine is waiting for). That is the safe half, and it was the
   * easy half: the honest answer to "who drives?" is that the human ALWAYS wins,
   * so ANY keypress ends the agent's turn immediately and hands the field back.
   * An agent that steals a turn it cannot give back is a broken feature, however
   * well it plays the game.
   */
  const takeOver = useCallback(() => {
    if (!loopRef.current?.running) return
    stopAi('you took the keyboard')
    playWatchStop() // #1638: the prover hands the wheel back with its blip
    setAiNote('keyboard is yours — press PLAY or Y to hand it back')
    systemLine('[ai] paused — the keyboard is yours again')
    if (inputRef.current) inputRef.current.focus()
  }, [stopAi, systemLine])

  useEffect(() => {
    if (!aiOn) return
    const onKey = (e) => {
      if (e.key === '?' || (e.shiftKey && e.key === '/')) return   // pause menu still works
      // #1637 WATCH: Y releases the watcher (toggle-off), anything else is
      // the player taking the wheel mid-command — both paths hand back.
      if (canWatch && isWatchKey(e)) {
        e.preventDefault()
        // #1637 batch 7: RELEASE CONSUMES THE KEYSTROKE. React 19 flushes the
        // aiOn=false commit in a microtask checkpoint *after this capture-phase
        // listener*, while the same keydown is still propagating — the seat
        // listener (bubble) attaches mid-dispatch and would re-seat the brain
        // for the very Y that just released it (watchcheck: "stop,start" on one
        // press). stopImmediatePropagation is the only thing that survives a
        // listener added later in the same dispatch: the toggle is one action.
        e.stopImmediatePropagation()
        stopAi('you stopped watching')
        playWatchStop()
        setAiNote('watch off — press Y or PLAY to seat the brain again')
        return
      }
      e.preventDefault()
      takeOver()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [aiOn, canWatch, takeOver, stopAi, setAiNote])

  // Never leave a loop running behind an unmount or the pause screen.
  useEffect(() => () => { if (loopRef.current) loopRef.current.stop('unmounted') }, [])
  useEffect(() => { if (paused && loopRef.current) stopAi('paused') }, [paused, stopAi])

  // #1637 WATCH seat: Y hands the keyboard to the explorer brain — the same
  // ZorkExplorer + AgentLoop zorkcheck drives, through the same agentSend the
  // form uses (the double-driver law holds: the loop owns its clock). With the
  // prompt focused but EMPTY, Y is the guide key; mid-word it stays a letter.
  useEffect(() => {
    if (!canWatch || aiOn) return
    const onKey = (e) => {
      if (!isWatchKey(e) || paused) return
      const field = document.activeElement
      if (field === inputRef.current && inputValue !== '') return
      if (!vmRef.current) { setAiNote('no guide yet — the story is still loading'); return }
      e.preventDefault()
      startAi()
      if (loopRef.current?.running) playWatchStart()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canWatch, aiOn, paused, inputValue, startAi])

  const handleSubmit = useCallback((e) => {
    e.preventDefault()
    sendCommand(inputValue)
  }, [inputValue, sendCommand])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (historyRef.current.length === 0) return
      historyIndexRef.current = Math.max(0, historyIndexRef.current - 1)
      setInputValue(historyRef.current[historyIndexRef.current])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIndexRef.current >= historyRef.current.length - 1) {
        historyIndexRef.current = historyRef.current.length
        setInputValue('')
      } else {
        historyIndexRef.current++
        setInputValue(historyRef.current[historyIndexRef.current])
      }
    }
  }, [])

  // Pause handler
  useEffect(() => {
    const handlePause = (e) => {
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        // #3951: the hint said "? for controls", but the command field owns
        // focus from boot, and the old guard dropped every `?` it saw there —
        // the door never opened. An EMPTY prompt means the player means the
        // hint: open. Mid-command, `?` stays the text it always was.
        if (!paused && document.activeElement === inputRef.current
            && String(inputRef.current.value || '').trim() !== '') return
        e.preventDefault()
        setPaused(p => !p)
      }
    }
    window.addEventListener('keydown', handlePause)
    return () => window.removeEventListener('keydown', handlePause)
  }, [paused])

  const handleResume = useCallback(() => {
    setPaused(false)
    if (inputRef.current) inputRef.current.focus()
  }, [])

  // Click anywhere to focus input
  const handleContainerClick = useCallback(() => {
    if (inputRef.current && inputEnabled && !paused) {
      inputRef.current.focus()
    }
  }, [inputEnabled, paused])

  const game = GAMES.find(g => g.label === label)

  // DEV test hook — see AGENTS.md › Self-verifying. Exists only under
  // import.meta.env.DEV, so a check must target `npm run dev`, never a build.
  // NOTE: the browser check is a smoke test; the real Zork gate (scripts/
  // zorkcheck.mjs) drives the story in Node with no browser at all.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const api = {
      ready: () => !!vmRef.current,
      arm: () => effectiveArm(GAMES.find(g => g.path === route)),
      // Lab switch for the A/B harness (?sensor=eye, window.__aiSensor). The
      // per-game HUD badge arrives with the brain that reads it.
      setSensor: (next) => { selectArm(next); return getArm() },
      armLabel: () => effectiveArm(GAMES.find(g => g.path === route)),
      send: (command) => { sendCommand(command); return true },
      async play(commands, gapMs = 80) {
        for (const c of commands || []) {
          sendCommand(c)
          await new Promise(res => setTimeout(res, gapMs))
        }
        return api.state()
      },
      state: () => {
        const s = sensorRef.current
        return {
          ready: !!vmRef.current,
          inputEnabled: !!inputResolverRef.current,
          lines: logRef.current.length,
          exchanges: s.exchanges.length,
          moves: s.moves,
          room: s.room,
          roomConf: s.roomConf,
          score: s.score,
          maxScore: s.maxScore,
          dark: s.dark,
          inventory: s.inventory.slice(),
          verdict: s.lastVerdict,
        }
      },
      transcript: () => logRef.current.join(''),
      // #3962: the last status band the story painted (room / score / turns).
      statusLine: () => statusRef.current,
      // `from` matters: the anti-walkthrough gate needs the exchanges since the
      // CLICK, and the boot script's own commands would pollute the corpus — a
      // harness that counts its own scripted nouns as evidence is grading itself.
      exchanges: (from = 0) => sensorRef.current.exchanges.slice(from)
        .map(e => ({ command: e.command, verdict: e.verdict, room: e.room, output: String(e.output).slice(0, 900) })),
      reset: () => { sensorRef.current.reset(); logRef.current = [] },
      // Stage 5a — the browser brain. `aiStart` mounts the SAME ZorkExplorer and
      // AgentLoop the Node gate drives, through the SAME sendCommand the form uses.
      aiStart: () => { startAi(); return true },
      aiStop: (why) => { stopAi(why || 'check'); return true },
      aiRunning: () => !!loopRef.current?.running,
      aiStatus: () => loopRef.current?.stats() || null,
      aiRooms: () => (brainRef.current ? brainRef.current.map.stats().rooms : 0),
      aiMap: () => (brainRef.current ? {
        stats: brainRef.current.map.stats(),
        at: brainRef.current.map.at,
        keys: [...brainRef.current.map.rooms.keys()],
        lastVerdict: sensorRef.current.lastVerdict,
        room: sensorRef.current.room,
      } : null),
      // The actuator's own health: how long the last command→prompt round trip took
      // on THIS machine, and how many turns it handed back rather than hanging. The
      // difference between "the box is slow" and "the agent is stuck" is a number now.
      aiActuator: () => ({ ...actStatRef.current, medianMs: promptMsRef.current.length
        ? Math.round(promptMsRef.current.slice(-5).sort((a, b) => a - b)[Math.floor(Math.min(5, promptMsRef.current.length) / 2)])
        : null }),
      aiDiary: () => (brainRef.current ? brainRef.current.diary || [] : []),
      aiCommits: () => (brainRef.current ? (brainRef.current.commits || []).slice(-14) : []),
      // #1637 WATCH: watchcheck drives the Y key and grades the same exchanges.
      watching: () => !!loopRef.current?.running,
      // #4886: the score chime — every ding in order, the band it was scored
      // from, and the law's current anchor (score/turns it already credited).
      scoreDing: () => ({ log: scoreSfxLog.slice(), lastBand: statusRef.current, anchor: dingRef.current.peek() }),
      // #4889: the soundscape laws — which prose signatures were answered, in
      // firing order, and the steady anchor the laws currently hold.
      storySfx: () => ({ log: storySfxLog.slice(), anchor: sfxRef.current.peek() }),
      // #4889 item 3: the band flash — every room-change blink in order and
      // the room anchor the law currently holds.
      roomFlash: () => ({ log: roomFlashLog.slice(), anchor: flashRef.current.peek() }),
      // #4966 item 2: the death beat — every wash in firing order ('death'
      // per dying banner, 'end' for the session close).
      deathFx: () => ({ log: deathFxLog.slice() }),
      probe: () => api.state(),
      watchSfx: watchSfxLog,
    }
    window.__zorkTest = api
    return () => { if (window.__zorkTest === api) delete window.__zorkTest }
  }, [sendCommand, game, route, startAi, stopAi])

  // Art pass (#4365): the story renders as a period CRT, not as text floating
  // on a web page. Monitor chrome — dark room, plastic bezel with bevel, the
  // phosphor spilling green onto the frame, a curved-glass vignette and honest
  // scanlines. All CSS, all original; the prose layout and every testid are
  // untouched, and the pill/strip anchoring (the #1663/#2876 laws) still rides
  // the screen container exactly as before.

  // #5580: where the status band splits into room + stats — the first
  // "Score:" in the line. -1 until the story paints the band (the pre-paint
  // placeholder carries no stats), so the band renders as one text node then.
  const statusSplitAt = (statusText || '').indexOf('Score:')

  return (
    <div className="fixed inset-0 flex items-center justify-center p-2 sm:p-4"
         style={{ background: 'radial-gradient(ellipse at 50% 45%, #101010 0%, #000000 78%)' }}
         onClick={handleContainerClick}>
      {/* CRT bezel: dark plastic with a top bevel highlight, inner edge shade,
          phosphor spill and a drop shadow that lifts the monitor off the page. */}
      <div className="relative w-full h-full max-w-4xl max-h-full rounded-[22px] p-3 sm:p-3.5"
           style={{
             background: 'linear-gradient(180deg, #1d1d1d 0%, #141414 55%, #0c0c0c 100%)',
             boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -2px 8px rgba(0,0,0,0.7), 0 0 48px rgba(${ph.rgb},0.10), 0 14px 44px rgba(0,0,0,0.85)`
           }}>
      <div ref={containerRef}
           className="relative w-full h-full flex flex-col font-mono text-sm sm:text-base rounded-[12px] overflow-hidden"
           style={{ color: ph.core, textShadow: `0 0 5px rgba(${ph.rgb}, 0.5)`, background: '#050505' }}>

        {/* #3962: the status band — the story draws it (v3_status via the
            rock-202 grid), we only reverse it: room name left, score and turns
            right, exactly the columns Infocom computed. Rendered from boot so
            the layout never jumps; empty until the story paints its first.
            #4889 item 3: on a room change the band hard-inverts for one blink —
            the terminal's own gesture that the line is new. No fade: 1980 glass
            cuts. data-flash carries the state for the browser probes. */}
        {/* #5580: the band splits at "Score:" into room + stats. At phone
            widths the room name gives way (overflow-hidden, no ellipsis —
            the terminal clips, it does not prettify) and the Score/Turns
            column — the one number the player steers by — stays whole.
            Wide panes render byte-identical: same text nodes, same two
            spaces, same single line. */}
        <div data-testid="zork-status" data-flash={bandFlash ? 'on' : 'off'}
             className={`shrink-0 px-4 py-0.5 select-none whitespace-pre ${statusSplitAt >= 0 ? 'flex' : 'overflow-hidden'}`}
             /* #6755 art pass: the lit band is the brightest phosphor on the
                face (full-width reverse video), so it blooms like every other
                lit surface here — an outer halo riding ph.rgb spills onto the
                glass below the hard cut (the amber P3 rides the same law).
                The glyphs stay hard: unlit holes in a lit mask read crisp.
                Flash state keeps its own glyph glow; the dark band emits none. */
             style={bandFlash
               ? { background: '#050505', color: ph.core, textShadow: `0 0 5px rgba(${ph.rgb}, 0.5)` }
               : {
                   background: ph.core, color: '#000', textShadow: 'none',
                   boxShadow: `0 0 16px rgba(${ph.rgb}, 0.5), 0 0 42px rgba(${ph.rgb}, 0.22)`,
                 }}>
          {statusSplitAt >= 0 ? (
            <>
              <span className="min-w-0 overflow-hidden">{statusText.slice(0, statusSplitAt)}</span>
              <span className="shrink-0">{statusText.slice(statusSplitAt)}</span>
            </>
          ) : (statusText || '\u00A0')}
        </div>

        {/* Terminal output — #3962: the transcript rides the BOTTOM of the pane
            (#3951 item 4): replies sit directly above the prompt instead of a
            stranded gap in an early game. Long transcripts still scroll.
            #6521: min-h-0 — the pane's auto min-height made it refuse to shrink
            below its content, so at phone widths the strip under it overflowed
            the glass and its last line clipped at the rounded corner. With the
            floor off, the pane takes the leftover and scrolls as documented. */}
        <div ref={outputRef}
             data-testid="zork-transcript"
             className="flex-1 min-h-0 overflow-y-auto p-4 pb-0 scrollbar-thin"
             style={{ scrollbarColor: `${ph.core} #111` }}>
          <div className={lines.length ? 'flex flex-col justify-end min-h-full' : undefined}>
          {loading && !error && (
            <div className="animate-pulse">Loading {label}...</div>
          )}
          {error && (
            <div style={ph.loadErrorStyle}>Failed to load game: {error}</div>
          )}
          {lines.map((line, i) => (
            <div key={i}
                 className={[
                   line.type === 'death' ? ph.deathClass : line.type === 'command' ? ph.commandClass : line.type === 'error' ? ph.errorClass : line.type === 'system' ? ph.systemClass : '',
                   // #4922: the beam prints a line on mount — a phosphor bloom, then the resting glass.
                   'motion-safe:animate-[z-line-in_0.22s_ease-out_both]',
                 ].filter(Boolean).join(' ')}
                 style={line.type === 'death' ? ph.deathStyle : line.type === 'command' ? ph.commandStyle : line.type === 'error' ? ph.errorStyle : line.type === 'system' ? ph.systemStyle : undefined}>
              {line.text || '\u00A0'}
            </div>
          ))}
          </div>
        </div>

        {/* Input line — #2876: the prompt rides the END of the transcript,
            directly under the last story line. It used to sit below the
            AI/SENSING/WATCH strip, i.e. under a band and near the fixed
            watermark, and a newcomer could not tell where to type. The
            scrollpane gives pb-0 so the caret line reads as the next line
            of the story. */}
        <form onSubmit={handleSubmit} className="flex items-center p-4 pt-2">
          {/* e″ pass #7107: no prompt glyph. A Z-machine tube never printed one —
              input happened at the blinking block sitting at the left margin, in
              the story's own column. The #5454 cursor IS the prompt; the old `>`
              was a modern shell's habit bolted onto 1982 glass, and it showed on
              every prompt of the game's life. With it gone the block cursor rides
              the transcript's text column (same 16px gutter), so the input line
              reads as the next line of the story, as it did on the original. */}
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!inputEnabled || paused || aiOn}
              placeholder={aiOn ? 'the agent is driving — press any key to take over' : undefined}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-transparent border-none outline-none caret-current"
              style={{ color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit' }}
            />
            {/* #5454 art pass: the tube's idle cursor. A 1982 terminal held a
                block at the prompt it waited on — the beam never went dark with
                the line unanswered. The shell auto-focuses the input when the
                prompt arms, and the native caret is the same amber ink (
                caret-current), so on an EMPTY line the block and the native
                caret sit at one place and read as one cursor; the block is what
                keeps the line alive when the window loses focus (a browser
                hides its caret then; a tube never does). Hard-cut blink
                (z-caret), one phosphor cell wide, gone the instant a character
                lands, while paused, or while the agent drives.
                Absolute: zero layout shift between the two states. */}
            {inputEnabled && !paused && !aiOn && !inputValue && (
              <span data-testid="zork-cursor" data-cursor="idle" aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 motion-safe:animate-[z-caret_1.06s_steps(1,end)_infinite]"
                    style={{ width: '1ch', height: '1.2em', background: ph.core, boxShadow: `0 0 6px rgba(${ph.rgb},0.5)` }} />
            )}
          </div>
        </form>

        {/* The AI strip. Rendered only when a brain is actually mounted here,
            which until stage 5a meant "never" on this page. */}
        {game && (
          // #6521: lift the strip's bottom 12px off the glass edge — the
          // rounded-corner mask and the vignette's darkest band darken the
          // last line ("the proven watch lives on ZORK I") into illegibility at
          // phone widths. The strip owns the bottom band; it must not hug the
          // edge the glass clips.
          <div className="relative" style={{ paddingBottom: '12px' }}>
          {/* #5271 art pass: the docked pill is absolutely positioned off the
              wrapper, so it keeps its place — but the strip is in normal flow
              and would run its text under it. Pad the gutter on the strip's
              inner wrapper so the text wraps in the space left of the pill
              instead. Kept in a sibling element so the wrapper tag stays
              plain (watchpillcheck walks that tag to find the pill's zone). */}
          <div style={canWatch ? { paddingRight: 'calc(130px + var(--sar, 0px))' } : undefined}>
          {/* #4966 item 1: the strip speaks plumbing — "▶ AI", "SENSING:
              TRANSCRIPT" — and a first-timer could read none of it, while in
              production idle no brain is running to be honest about. So it
              renders where it is TRUE: under DEV (zorkuicheck's SENSING law
              keeps its teeth where the harness watches) or while a brain is
              actually driving (the watch being watched still prints its
              sensor — the AiBadge's non-negotiable job). Everything else gets
              one line in player words. */}
          {import.meta.env.DEV || aiOn ? (
            <AiBadge
              status={aiStatus}
              running={aiOn}
              arm={effectiveArm(game)}
              arms={armsForGame(game)}
              tone={phosphor}
              onArm={(next) => { selectArm(next); setArmState(getArm()) }}
              onToggle={aiOn ? () => stopAi('you stopped it') : startAi}
              progress={aiStatus?.progress ? { label: 'PROGRESS', value: aiStatus.progress, max: null } : null}
              // The proven watch lives on ZORK I (canWatch). On the sequels Y is
              // just a typed letter, so the strip says something honest instead of
              // inviting a key that does nothing.
              detail={aiNote || (aiOn ? 'any key takes the keyboard back' : canWatch ? 'PRESS Y TO WATCH THE PROVEN ROUTE' : 'the proven watch lives on ZORK I')}
            />
          ) : (
            <div style={{
              flexShrink: 0,
              display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
              // #6521: 10px bottom so the wrapped second line clears the glass's
              // rounded-corner mask — the strip must never be clipped by the glass edge.
              padding: '5px 12px 11px',
              background: `rgba(${ph.rgb},0.04)`,
              borderTop: `1px solid rgba(${ph.rgb},0.25)`,
              fontFamily: 'monospace', fontSize: 13, lineHeight: 1.45,
            }}>
              {!canWatch && (
                /* The sequels have no Y-guide and no pill — the bar IS the
                   touch affordance. Honest words: it explores, it is not the
                   proven route. */
                <button
                  onClick={startAi}
                  style={{
                    fontFamily: 'monospace', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    background: 'transparent', border: `1px solid ${ph.core}`,
                    color: ph.core, borderRadius: 6, padding: '5px 12px',
                  }}>
                  ▶ WATCH
                </button>
              )}
              <span style={{ color: `rgba(${ph.rgb},0.72)` }}>
                {canWatch
                  ? 'press Y (or the WATCH button) — the computer walks the proven route'
                  : 'let the computer explore — the proven route lives on ZORK I'}
              </span>
            </div>
          )}
          {/* #1637 WATCH — the explorer plays ZORK I on its proven brain.
              #1663: the pill docks into the status strip's right margin, not
              floating over the terminal — a story line or the prompt caret can
              never sit under it at any viewport (short windows, ?lite=1). The
              strip sits below the prompt row since #2876; the pill still rides
              --sar (#1653 p1 law). */}
          </div>
          {canWatch && !paused && (
            <div className="absolute pointer-events-auto z-50" style={{ top: '50%', right: 'calc(0.5rem + var(--sar, 0px))', transform: 'translateY(-50%)' }}>
              <WatchButton on={aiOn} disabled={!vmRef.current} />
            </div>
          )}
        </div>
        )}

        {canWatch && aiOn && <WatchToast className="absolute z-50" />}

        {/* CRT overlays (#4365): scanlines the eye can actually see (the old
            0.03 was invisible at d1), a curved-glass vignette, and the faint
            phosphor haze the beam puts on the glass at the centre.
            #4385: the 0.07 × 0.35 pair measured ~4% modulation at d1 — still
            invisible. Honest pitch now: 1 dark line per 3 at 0.38 (black stays
            black, green phosphor stripes like a real mask), the field rolls one
            pitch per loop, and a faint green wash breathes — a period tube is
            never pixel-still. Overlays stay pointer-events-none; motion-safe.
            #4889 item 2 (the glass): the scanlines only darken LIT phosphor, so
            the unlit face was a flat void at d1 — no mask, no grain, no room.
            A real tube's face is physical: its mask/spot grain catches ambient
            light where the beam is off, and the curved glass takes a soft sheen
            off the room. Two static layers (phosphor-tinted, so the amber
            tube rides the same law) and the centre haze lifted 0.05 -> 0.085
            so the beam glow registers and the dead upper glass stops
            reading as a void. Still CSS, still original, still
            pointer-events-none; the mask does not roll — the beam moves, the
            glass does not. */}
        <div className="absolute inset-0 pointer-events-none motion-safe:animate-[z-crt-roll_4s_linear_infinite]"
             style={{
               background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.38) 0px, rgba(0,0,0,0.38) 1px, transparent 1px, transparent 3px)'
             }} />
        <div className="absolute inset-0 pointer-events-none opacity-0 motion-safe:animate-[z-crt-flicker_0.21s_steps(3,end)_infinite]"
             style={{ background: `rgba(${ph.rgb},0.035)` }} />
        <div className="absolute inset-0 pointer-events-none"
             style={{
               background: `radial-gradient(ellipse at 50% 42%, rgba(${ph.rgb},${ph.haze[0]}) 0%, rgba(${ph.rgb},${ph.haze[1]}) 34%, transparent 55%, rgba(0,0,0,0.42) 100%)`
             }} />
        {/* #4889 item 2: the phosphor mask/grain — 1-per-3 stripe families
            crossed at the phosphor's own colour plus a finer diagonal spot
            grid, static (the mask is the glass, not the beam), and the room
            sheen off the top of the curved glass. Lifted 0.05/0.03 ->
            0.10/0.065/0.028 at d1: the dead upper glass was invisible. */}
        <div data-crt="mask" className="absolute inset-0 pointer-events-none"
             style={{
               background: `repeating-linear-gradient(90deg, rgba(${ph.rgb},${ph.grain[0]}) 0px, rgba(${ph.rgb},${ph.grain[0]}) 1px, transparent 1px, transparent 3px), repeating-linear-gradient(0deg, rgba(${ph.rgb},${ph.grain[1]}) 0px, rgba(${ph.rgb},${ph.grain[1]}) 1px, transparent 1px, transparent 3px), repeating-linear-gradient(45deg, rgba(${ph.rgb},${ph.grain[2]}) 0px, rgba(${ph.rgb},${ph.grain[2]}) 1px, transparent 1px, transparent 2px)`
             }} />
        <div data-crt="sheen" className="absolute inset-0 pointer-events-none"
             style={{
               background: 'linear-gradient(178deg, rgba(255,255,255,0.095) 0%, rgba(255,255,255,0.028) 12%, rgba(255,255,255,0.008) 24%, transparent 32%)'
             }} />
        {/* #4966 item 2: the death wash — one hard full-screen phosphor flash
            that fades in under half a second, cut-not-glow like the band
            blink. Rides the alarm colour of its own glass (hot red on green
            P1, bright cream inverse on amber P3). Above the text, below the
            watch chrome; motion-safe, so a reduced-motion visitor keeps the
            styled banner without the wash. */}
        {deathFlash && (
          <div data-death-flash="1" className="absolute inset-0 pointer-events-none z-20 opacity-0 motion-safe:animate-[z-death-flash_0.46s_ease-out_both]"
               style={{ background: `rgba(${ph.deathRgb},0.28)` }} />
        )}

        {paused && game && <PauseOverlay game={game} onResume={handleResume} />}
      </div>
      </div>
    </div>
  )
}

// Export wrapper components for each Zork game
export const ZorkI = () => <ZorkGame storyFile="games/zork/zork1.z3" label="ZORK I" route="/zork" />
export const ZorkII = () => <ZorkGame storyFile="games/zork/zork2.z3" label="ZORK II" route="/zork2" />
export const ZorkIII = () => <ZorkGame storyFile="games/zork/zork3.z3" label="ZORK III" route="/zork3" phosphor="amber" />
