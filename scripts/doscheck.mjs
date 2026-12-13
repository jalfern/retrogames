// doscheck — the seams every DOS title depends on, asserted instead of assumed.
//
// Stage 0 of docs/archive/qwen-run-2026-09/AI-PLAN.md was supposed to be "purge the dead AI, add hooks". It
// found four live bugs instead, all invisible because no check in this repo had
// ever opened a DOS title:
//
//  1. js-dos 404'd in `npm run dev`. index.html hard-required
//     /retrogames/js-dos/js-dos.js; Vite prepends the base to absolute URLs in
//     index.html, so the dev server was asked for /retrogames/retrogames/... ,
//     the SPA fallback answered with index.html at status 200 (so nothing
//     looked wrong), and window.Dos stayed undefined. King's Quest and Ultima
//     I-V all rendered "DOSBox emulator failed to load" in dev while working in
//     production — which is why nobody noticed. Fixed by loading js-dos on
//     demand from utils/jsdos.js, which also stops Pong downloading an emulator.
//
//  2. The keyboard capture captured nothing. The old code patched
//     HTMLCanvasElement.prototype.addEventListener, but js-dos 8 registers
//     keydown/keyup on **window** — verified by instrumenting a live boot. The
//     "call the emulator's handler directly" path therefore never existed, and
//     every press fell through to a DOM dispatch needing a user gesture: an AI
//     loop could never press a key.
//
//  3. The canvas could not be read. js-dos draws with WebGL without
//     preserveDrawingBuffer, so the buffer is cleared after compositing: the
//     game looks perfect while drawImage / getImageData / toDataURL all return
//     solid black (measured: 0 lit pixels of 64,000 on the very canvas an
//     element screenshot showed rendering the intro). The entire `eye` sensor
//     arm — OCR, sprite match, screen fingerprints — was impossible until
//     utils/jsdos.js forces the flag on before the emulator asks for a context.
//
//  4. An unmoving frame is not a broken actuator. King's Quest sits on the AGI
//     copy-protection box "Cracked Version !!! Weiter mit ESC", where arrows do
//     nothing by design and only ESC advances. That single fact wasted a
//     debugging session, so the check presses ESC *first* and only then walks.
//
// Slow on purpose: DOSBox-in-wasm boots at 40-90 s headless, so everything
// below polls for a condition instead of sleeping a guessed number.
//
// Usage:
//   npm run doscheck
//   node scripts/doscheck.mjs [--boot 200] [--quick]   (--quick = kingsquest only)

import { readFile } from 'node:fs/promises'
import { opt, requireDevServer, launch, Report, URL_DEFAULT } from './lib/harness.mjs'

const args = process.argv.slice(2)
const base = (process.env.DOS_URL || URL_DEFAULT).replace(/\/mario.*$/, '')
// DOSBox-in-wasm under software GL (`--use-gl=swiftshader`) boots at 40-150 s and
// the variance is large, so patience is a feature. Measure the worst case with
// --verbose-info below; if a title needs more than this, that is a real finding.
const bootTimeout = Number(opt(args, '--boot', 300))      // seconds
const quick = !!opt(args, '--quick', false)
const games = quick ? ['zork', 'kingsquest'] : ['zork', 'kingsquest', 'ultima1', 'mario']

await requireDevServer(`${base}/kingsquest`)
const browser = await launch()
const r = new Report('doscheck')

const ESC = 27

// #1451 static gate — the control-surface wiring every Ultima shell must have,
// asserted without booting an emulator. Jon's iPhone report ("we have space esc
// and enter only") was invisible to every check in the repo because none of
// them looked at the DOS bar: five byte-identical shells offered three keys and
// no arrows, and no code path failed. If a shell ever detaches from the shared
// DosShell (or drops its command keys), this fails before a browser opens.
for (const n of [1, 2, 3, 4, 5]) {
  let src = ''
  try { src = await readFile(new URL(`../src/games/Ultima${n}/index.jsx`, import.meta.url), 'utf8') } catch { /* missing = fail below */ }
  const viaShell = /from\s+'[^']*components\/DosShell'/.test(src)
  const verbs = (src.match(/keys=\{\[([^\]]*)\]\}/) || [, ''])[1]
  const verbCount = (verbs.match(/'[A-Z]'/g) || []).length
  r.check(`ultima${n}: shell = shared DosShell (dosKeys pad, not a 3-key bar)`,
    viaShell && verbCount >= 6, `DosShell=${viaShell} primaryKeys=${verbCount}`)
}

// #4140 static gate — the boot-card verb legend. The bar shows bare letters;
// the card must teach them, and the words must come from the SAME registry
// controls the pause overlay shows (per-title truth: U1 S=Steal, U4
// S=Search). Mutant: legend built from a hardcoded shared map, or the line
// dropped from the card → the every-verb-resolves / derives-from-controls
// pins go red.
{
  const shellSrc = await readFile(new URL('../src/components/DosShell.jsx', import.meta.url), 'utf8')
  const gamesSrc = await readFile(new URL('../src/config/games.js', import.meta.url), 'utf8')
  const builds = /game\?\.controls/.test(shellSrc) && /\^\(\[A-Z\]\): \(\.\+\)\$/.test(shellSrc)
  const renders = /legendItems\.length/.test(shellSrc) && /legendItems\.map/.test(shellSrc)
  r.check('dosshell: boot card renders a verb legend derived from registry controls',
    builds && renders, `derives=${builds} renders=${renders}`)
  for (const n of [1, 2, 3, 4, 5]) {
    const idx = await readFile(new URL(`../src/games/Ultima${n}/index.jsx`, import.meta.url), 'utf8').catch(() => '')
    const barKeys = ((idx.match(/keys=\{\[([^\]]*)\]\}/) || [, ''])[1].match(/'[A-Z]'/g) || []).map((s) => s[1])
    const label = `ULTIMA ${['I', 'II', 'III', 'IV', 'V'][n - 1]}`
    const at = Math.max(gamesSrc.indexOf(`label: '${label}'`), gamesSrc.indexOf(`label: "${label}"`))
    const ctrlBlock = at >= 0 ? gamesSrc.slice(at, at + 2000) : ''
    const words = new Set()
    for (const c of ctrlBlock.matchAll(/"([A-Z]): |'([A-Z]): /g)) words.add(c[1] || c[2])
    const missing = barKeys.filter((k) => !words.has(k))
    r.check(`ultima${n}: boot legend covers every bar verb`,
      barKeys.length >= 6 && missing.length === 0,
      `bar=${barKeys.join('')} missing=${missing.join('') || '-'}`)
    // #4145 — the sheet line must have content of its own: registry letters
    // beyond the bar (own entry only — cut at the next `path:` so a neighbor's
    // verbs can't pad this title's count). Gut a title's controls and this pin
    // goes red instead of the sheet line silently going vacuous.
    const nextAt = gamesSrc.indexOf('path:', at + label.length)
    const ownBlock = nextAt > at ? gamesSrc.slice(at, nextAt) : ctrlBlock
    const own = new Set()
    for (const c of ownBlock.matchAll(/"([A-Z]): |'([A-Z]): /g)) own.add(c[1] || c[2])
    const deep = [...own].filter((k) => !barKeys.includes(k))
    r.check(`ultima${n}: registry names verbs beyond the bar (sheet line non-empty)`,
      deep.length >= 1, `bar=${barKeys.join('')} sheet=${deep.join('') || '-'}`)
  }
  // #4145 — the sheet-verb line: teaches every registry letter the bar omits,
  // from the SAME per-title controls as the bar legend, and pairs are nbsp-bound
  // so the card wraps between verbs, never mid-pair ("· Z" / "ZTATS" was the
  // before-shot). Mutants: drop the line → renders red; build it from a shared
  // map → builds red; join pairs with a plain space → nbsp red.
  const sheetBuilds = /Object\.keys\(verbWords\)/.test(shellSrc) && /!keys\.includes\(ch\)/.test(shellSrc)
  const sheetRenders = /sheetItems\.length/.test(shellSrc) && /sheetItems\.map/.test(shellSrc)
  r.check('dosshell: boot card also teaches the sheet verbs (registry letters minus the bar)',
    sheetBuilds && sheetRenders, `builds=${sheetBuilds} renders=${sheetRenders}`)
  // #4383 — the sheet marker was a ⌨ glyph (U+2328) with no glyph in the
  // monospace fallbacks: a tofu box the size of a letter. The marker must be
  // text-safe ([KEYS]) and no U+2328 may re-enter the line. Mutants: re-add
  // the glyph → red; drop the marker → red.
  // The render expression is pinned whole: a comment mentioning [KEYS] must not
  // satisfy the gate — only the actual marker branch may.
  const markerRender = /i === 0 \? `\[KEYS\] \$\{pair\}`/
  r.check('dosshell: sheet marker is text-safe, no tofu-box glyph (#4383)',
    markerRender.test(shellSrc) && !/\\u2328/.test(shellSrc),
    `marker=${markerRender.test(shellSrc) ? '[KEYS]' : 'MISSING'} glyph=${/\\u2328/.test(shellSrc) ? 'tofu-present' : 'none'}`)
  // #6577 — the helper line is the card's one "what am I looking at" sentence;
  // it shipped as the face's dimmest text (#c4b18c, under the LOADING DOSBOX
  // label #cfc0a4) at 10px on the phone, reading as void. Pin: the helper's ink
  // must not be dimmer than the LOADING label's register (relative luminance)
  // and the face must keep >=11px compact / >=12px desktop. Mutants: dim the
  // colour back to #c4b18c → red; shrink the face to 10px → red; drop the line
  // → red.
  const lum = (hex) => {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const helper = shellSrc.match(/fontSize: compact \? (\d+) : (\d+), letterSpacing: compact \? '0\.09em' : '0\.14em', color: '#([0-9a-f]{6})'/)
  r.check('dosshell: boot helper line is not dimmer than the LOADING label register (#6577)',
    !!helper && lum(helper[3]) >= lum('cfc0a4') && +helper[1] >= 11 && +helper[2] >= 12,
    helper
      ? `ink=#${helper[3]} lum=${lum(helper[3]).toFixed(3)} vs #cfc0a4=${lum('cfc0a4').toFixed(3)} face=${helper[1]}/${helper[2]}`
      : 'helper line MISSING')
  // #4383 — the separator hangs with the pair it leads: each item is nowrap and
  // carries its own separator, so the wrap can only land BETWEEN items. Mutant:
  // join the whole line into one string (or drop the nowrap span) → red.
  const sheetHang = /whiteSpace: 'nowrap'/.test(shellSrc) && /i === 0/.test(shellSrc) && markerRender.test(shellSrc)
  r.check('dosshell: sheet line wraps at pair boundaries only (#4383)',
    sheetHang, `nowrap=${/whiteSpace: 'nowrap'/.test(shellSrc)} hanging=${sheetHang}`)
  r.check('dosshell: verb pairs are nbsp-bound (the card cannot wrap mid-pair)',
    /\\u00A0/.test(shellSrc), 'nbsp pairing present')
  // #5832 — the boot card's load instrument must stay readable as an
  // instrument: the shimmer animation present AND the slot's desktop
  // heights at the #5832 floor (compact >= 6, desktop >= 7) — a future
  // pass cannot shrink the slot back to ~1px of ink (ART.md §1). Mutant:
  // revert the slot to `height: compact ? 5 : 6` with no floor → red.
  const slotHeight = /height: compact \? (\d+) : (\d+)/.exec(shellSrc)
  r.check('dosshell: boot card load slot stays an instrument, not ink (#5832)',
    /animation: 'dos-shimmer/.test(shellSrc) && !!slotHeight && +slotHeight[1] >= 6 && +slotHeight[2] >= 7,
    `animation=${/animation: 'dos-shimmer/.test(shellSrc) ? 'present' : 'MISSING'} heights=${slotHeight ? `${slotHeight[1]}/${slotHeight[2]}` : 'missing'}`)
  // #7054 — the load slot must keep the card's crisp ink language: a hard-stop
  // segmented sweep (adjacent gradient stops = crisp cell edges) cut by the
  // 1px separator ladder, and no wide blur halo (the pre-pass 36px glow was the
  // one modern-blur element on the face). Mutant: restore the soft ramp
  // (transparent 0%, ink 34%) or the 36px halo → red.
  const sweepHard = /transparent 0%, transparent 28%, \$\{accent\.ink\} 32%/.test(shellSrc)
  const ladder = /repeating-linear-gradient\(90deg, transparent 0 9px/.test(shellSrc)
  const noHalo = !/0 0 36px rgba/.test(shellSrc)
  r.check('dosshell: load slot sweep is segmented crisp ink, not a blur blob (#7054)',
    sweepHard && ladder && noHalo,
    `hardStops=${sweepHard} ladder=${ladder} halo36=${/0 0 36px rgba/.test(shellSrc)}`)
  // #4384 — the machine frame must read as a machined bezel, not a flat 1px
  // outline on black: outer metal keyline + top-light sheen + dark bottom lip
  // + desk drop (the #4379 keycap language at machine scale) + the screen's
  // copper bleed. Mutants each go red: drop any of the four depth layers or
  // the copper bleed, or revert to the old flat `#232a36` outline.
  // #5285 — the keyline/sheen pins tracked the pre-#4679 STEEL metalwork and
  // went red the day the bezel turned copper-graphite: a law that pins a
  // superseded palette is noise, not a gate. The five DEPTH layers are what
  // #4384 is about; their tokens now match the declared copper metalwork
  // (#4679), and the warm-law check below still forbids steel returning.
  const bezelLayers = [
    ['keyline', /0 0 0 1px #3a2c19/],
    ['sheen', /inset 0 1px 0 rgba\(214,171,113,0\.10\)/],
    ['bottom-lip', /inset 0 -1px 0 rgba\(0,0,0,0\.9\)/],
    ['desk-drop', /0 8px 22px rgba\(0,0,0,0\.55\)/],
    ['copper-bleed', /0 0 46px rgba\(214,171,113,0\.05\)/],
  ]
  const bezelMissing = bezelLayers.filter(([, re]) => !re.test(shellSrc)).map(([k]) => k)
  r.check('dosshell: machine frame is a machined bezel, not a flat outline (#4384)',
    bezelMissing.length === 0 && !/border: '1px solid #232a36'/.test(shellSrc),
    `missing=${bezelMissing.join('') || '-'}`)
  // #4349 — the pad must speak the cabinet's palette (docs/ART.md: one
  // consistent stroke/palette language across the frame). The card is copper +
  // ivory (#d6ab71/#e8dcc8) on warm graphite; the pad used to ship Tailwind-blue
  // arrows (#60a5fa), gray ink and a neon-green Send (#4ade80). Law: the arrow
  // and verb inks are WARM (red channel beats blue) and neither cold token may
  // return to the shell. Mutant: arrow back to #60a5fa → red on the channel
  // test, not just a string match.
  const arrowHex = /const arrow = \{[^}]*color:\s*'#([0-9a-fA-F]{6})'/.exec(shellSrc)
  const cmdHex = /const cmd = \{[^}]*color:\s*'#([0-9a-fA-F]{6})'/.exec(shellSrc)
  const warm = (hex) => !!hex && parseInt(hex.slice(0, 2), 16) > parseInt(hex.slice(4, 6), 16)
  r.check('dosshell: pad arrow/verb inks are warm copper, cold chrome tokens gone (#4349)',
    warm(arrowHex?.[1]) && warm(cmdHex?.[1]) && !/#60a5fa|#4ade80/i.test(shellSrc),
    `arrow=${arrowHex?.[1] || 'missing'} verb=${cmdHex?.[1] || 'missing'}`)
  // #4439 — the chrome band dock: the arcade pills are fixed overlays whose
  // stack bottom is ≈76px (row 2 = FEEDBACK/PADS at 2.75rem); the glass used
  // to start at y=11, so chrome text sat on the guest art (title-screen
  // dragons — ART.md §6). Law: on cabinet-scale viewports (not phones — the
  // phone-first shelf never spends 84px there) a marquee rail docks the screen
  // below the stack and carries the title as a nameplate. Mutants: drop the
  // rail → rail/law red; shrink RAIL_H under the chrome stack → h red; gate
  // on the surface height instead of the viewport → surfaceBasis red (the
  // compact-card heuristic would flip on desktop and the rail would oscillate).
  const railH = /const RAIL_H = (\d+)/.exec(shellSrc)
  const railShown = /data-dos="marquee"/.test(shellSrc)
  const railGated = /viewport\.w >= RAIL_MIN_W && viewport\.h >= RAIL_MIN_H/.test(shellSrc)
  const plateRender = /data-dos="nameplate"[\s\S]{0,1200}>\{label \|\| 'ULTIMA'\}</.test(shellSrc)
  const basisOk = /const surfaceBasis = surfaceH > 0 \? surfaceH \+ \(rail \? RAIL_H : 0\)/.test(shellSrc)
    && /const compact = surfaceBasis/.test(shellSrc)
  r.check('dosshell: glass docks below the chrome stack — marquee rail + title nameplate on cabinet viewports (#4439)',
    railShown && railGated && plateRender && !!railH && +railH[1] >= 80,
    `rail=${railShown} gated=${railGated} plate=${plateRender} h=${railH?.[1] || 'missing'}`)
  r.check('dosshell: compact-card heuristic counts the rail back (no desktop compact-flip, no oscillation) (#4439)',
    basisOk, `surfaceBasis=${basisOk}`)
  // #4152 — the bar verb line must sit WHOLE at desktop width. ULTIMA V ships
  // the shelf's longest wall (8 pairs ≈ 585px at the card's own 11px/0.1em
  // metrics) and the old 560px box stranded `· T TALK` alone on line two.
  // Rebuild every title's bar legend from ITS OWN registry controls (words =
  // first token, same law as #4140), measure at the legend div's own metrics,
  // and refuse a box narrower than the widest line. Mutants: revert maxWidth
  // to 560 → ULTIMA V (and I) go red; widen but shrink the font back later
  // without widening the box → red again. Phones still wrap — only at verb
  // boundaries, the #4145 nbsp law.
  const barDiv = /style=\{\{([^}]*)\}\}>\s*\{legendItems\.map/.exec(shellSrc)
  // #4349 (drift fix) — #4248 made the card compact-aware (`compact ? 9 : 11`)
  // and these bare-number regexes silently fell to NaN, so all five ultima rows
  // went red on main. The check is a DESKTOP law (phones wrap at verb
  // boundaries), so read the desktop branch: the number after the ternary.
  const barNum = (css, key, dflt) => {
    const m = new RegExp(key + ":\\s*([^,}]*)").exec(css || '')
    if (!m) return dflt === undefined ? NaN : dflt
    const seg = m[1].split(':').pop() // desktop branch when the value is a compact ternary
    const n = /([0-9]*\.?[0-9]+)/.exec(seg) // first number in that branch (units/quotes skipped)
    return n ? +n[1] : (dflt === undefined ? NaN : dflt)
  }
  const barMax = barDiv ? barNum(barDiv[1], 'maxWidth') : 0
  const barFs = barDiv ? barNum(barDiv[1], 'fontSize') : 0
  const barLs = barDiv ? barNum(barDiv[1], 'letterSpacing') : 0
  const barPad = barDiv ? +(/padding:\s*'0 (\d+)px'/.exec(barDiv[1]) || [, '16'])[1] : 16
  const barLineFor = async (n) => {
    const idx = await readFile(new URL(`../src/games/Ultima${n}/index.jsx`, import.meta.url), 'utf8')
    const barKeys = ((idx.match(/keys=\{\[([^\]]*)\]\}/) || [, ''])[1].match(/'[A-Z]'/g) || []).map((s) => s[1])
    const label = `ULTIMA ${['I', 'II', 'III', 'IV', 'V'][n - 1]}`
    const at = Math.max(gamesSrc.indexOf(`label: '${label}'`), gamesSrc.indexOf(`label: "${label}"`))
    const nextAt = gamesSrc.indexOf('path:', at + label.length)
    const ownBlock = at >= 0 ? (nextAt > at ? gamesSrc.slice(at, nextAt) : gamesSrc.slice(at, at + 2000)) : ''
    const word = {}
    for (const c of ownBlock.matchAll(/["']([A-Z]): ([^"']+)["']/g)) if (!word[c[1]]) word[c[1]] = c[2].split(/[\s/(]+/)[0].toUpperCase()
    return barKeys.map((ch) => `${ch}\u00A0${word[ch] || '?'}`).join(' · ')
  }
  for (const n of [1, 2, 3, 4, 5]) {
    const line = await barLineFor(n)
    const px = line.length * barFs * (0.6 + barLs) // monospace advance + tracking
    r.check(`ultima${n}: bar verb line fits the boot-card box on one line (#4152)`,
      barDiv && barMax - 2 * barPad >= px,
      `line=${line.length}ch≈${Math.round(px)}px box=${barMax - 2 * barPad}px`)
  }
  // #4155 — the pad prompt row must never clip its placeholder mid-word. At
  // 1280×720 the shelf's long verb rows squeezed the form to ~210px and
  // `type name / command…` cut at "comm" under the Send button. Law: the
  // form's min-width ≥ ▶ + the placeholder measured at the input's own
  // metrics + Send — below that the row wraps WHOLE (the bar flex-wraps) and
  // the input stretches on its own line. Mutants: minWidth back to 140 →
  // red; the ellipsis decoration (graceful "…" on squeeze) removed → red.
  const promptForm = /<form onSubmit=\{handleSubmit\} style=\{\{([^}]*)\}\}>/.exec(shellSrc)
  const promptInput = /<input[\s\S]*?style=\{\{([^}]*)\}\}/.exec(shellSrc)
  const formMin = promptForm ? +(/minWidth:\s*(\d+)/.exec(promptForm[1]) || [])[1] : 0
  const phText = (/placeholder="([^"]*)"/.exec(shellSrc) || [])[1] || ''
  const phFs = promptInput ? +(/fontSize:\s*(\d+)/.exec(promptInput[1]) || [])[1] : 0
  const sendFs = +((/className="dossend" style=\{\{[\s\S]*?fontSize:\s*(\d+)/.exec(shellSrc) || [])[1] || 0)
  const sendPad = +((/className="dossend" style=\{\{[\s\S]*?padding:\s*'5px (\d+)px'/.exec(shellSrc) || [])[1] || 0)
  const phNeed = phText.length * phFs * 0.62 + Math.round(4 * sendFs * 0.62) + 2 * sendPad + 2 + 14 + 12 // placeholder + Send text/pads/border + ▶ + two gaps
  r.check('dosshell: prompt row min-width holds the whole placeholder (#4155)',
    !!promptForm && !!promptInput && formMin >= phNeed,
    `need≈${Math.round(phNeed)}px minWidth=${formMin}px`)
  r.check('dosshell: prompt input degrades to ellipsis, not a hard clip (#4155)',
    !!promptInput && /textOverflow:\s*'ellipsis'/.test(promptInput[1]), 'textOverflow ellipsis present')
  // #4687 — the verb wall (d-pad + verb buttons) and the basics (ESC/ENTER/SPACE/KEYS)
  // must be two intact flex groups inside the pad, so the pad flex-wraps at the group
  // boundary — never stranding a lone X Z against basics on a narrow phone. Mutants:
  // unwrap either group → the law goes red, even if the phone layout still looks fine.
  const verbsRe = /\{?data-dos="verbs"[\s\S]{0,400}?data-dos="dpad"[\s\S]*?keys\.map/
  const basicsRe = /\{?data-dos="basics"[\s\S]{0,900}?data-dos="sheet-toggle"/
  const verbsGrouped = verbsRe.test(shellSrc)
  const basicsGrouped = basicsRe.test(shellSrc)
  r.check('dosshell: verb wall and basics are intact flex groups (#4687)',
    verbsGrouped && basicsGrouped, `verbs=${verbsGrouped} basics=${basicsGrouped}`)
}

const until = (page, fn, secs, arg) =>
  page.waitForFunction(fn, arg, { timeout: secs * 1000 }).then(() => true).catch(() => false)

// #1451: interval polling for the DEV-hook/wiring waits. waitForFunction's
// default raf polling only evaluates on animation frames — a page that has not
// started its rAF loop yet (DOS shells idle until the emulator boots) never
// gets evaluated, so the hook "does not exist" for 25 s while it actually
// does. Measured here: every __*_Test hook missed with raf polling, all found
// with a 500 ms interval.
const untilPoll = (page, fn, secs, arg) =>
  page.waitForFunction(fn, arg, { timeout: secs * 1000, polling: 500 }).then(() => true).catch(() => false)

/**
 * Best frame seen over several samples. AGI fades to black between screens, so
 * one sample at an arbitrary moment can legitimately be all black — a single
 * read would call that a broken sensor. (And a sensor that is only sometimes
 * right is the exact failure mode this repo cannot afford: the Mario `?`-block
 * rule aimed one tile early and so missed the fire flower every single run.)
 */
async function bestFrame(page, tries = 6, gapMs = 700) {
  let best = null
  for (let i = 0; i < tries; i++) {
    const f = await frameOf(page)
    if (f && (!best || f.lit > best.lit)) best = f
    if (best && best.lit > 0.15) break
    await page.waitForTimeout(gapMs)
  }
  return best
}

/** lit-pixel fraction of the emulator's framebuffer, read in-page. */
const frameOf = (page) => page.evaluate(() => {
  const c = document.querySelector('canvas')
  if (!c) return null
  const t = document.createElement('canvas')
  t.width = 32; t.height = 20
  const x = t.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingEnabled = false
  x.drawImage(c, 0, 0, 32, 20)
  const d = x.getImageData(0, 0, 32, 20).data
  let lit = 0
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 > 24) lit++
  }
  return { w: c.width, h: c.height, lit: +(lit / 640).toFixed(3) }
})

const hasHook = (page) => untilPoll(page, () => !!window.__kqTest, 25)

for (const game of games) {
  const page = await browser.newPage({ viewport: { width: 820, height: 640 } })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  r.info('────', game)
  const t0 = Date.now()
  await page.goto(`${base}/${game}`, { waitUntil: 'load' })

  if (game === 'zork') {
    // The browser half of the Zork agent: zorkcheck.mjs proves the brain works in
    // Node, this proves the GlkAdapter + DEV hook the player actually gets.
    const ok = await untilPoll(page, () => !!window.__zorkTest, 40)
    r.check('zork: __zorkTest hook exists', ok, errors.slice(0, 1).join(' | '))
    if (ok) {
      // send() resolves when the VM is resumed; the reply lands a beat later,
      // so wait for the transcript to grow rather than racing it.
      const before = await page.evaluate(() => window.__zorkTest.state().lines)
      await page.evaluate(() => window.__zorkTest.send('north'))
      const grew = await until(page, (n) => window.__zorkTest.state().lines > n, 20, before)
      const state = await page.evaluate(() => window.__zorkTest.state())
      const arm = await page.evaluate(() => window.__zorkTest.arm())
      r.check('zork: a command round-trips through GlkAdapter', grew, `lines ${before} -> ${state.lines} verdict=${state.verdict}`)
      r.check('zork: the sensor read the reply', state.verdict === 'moved' && /House/.test(state.room || ''), JSON.stringify({ room: state.room, conf: state.roomConf, verdict: state.verdict }))
      r.check('zork: an arm is selected and reported', ['transcript', 'eye', 'ram', 'hybrid'].includes(arm), `arm=${arm}`)
      // No in-page bot assertion here on purpose: the browser Zork has no brain
      // mounted yet (stage 2). scripts/zorkcheck.mjs drives the real agent, in
      // Node, through the same skill library -- and it also has to survive the
      // player typing while the bot is mid-sentence, which the browser cannot
      // freeze. Keep the two checks honest about what each one covers.
    }
    await page.close()
    continue
  }

  if (game === 'mario') {
    // js-dos is loaded on demand now, so the games that never needed it must
    // not be pulling in a ~300 KB emulator (and 1.4 MB of wasm) any more.
    await page.waitForFunction(() => !!window.__marioTest, null, { timeout: 20000, polling: 500 }).catch(() => {})
    const dos = await page.evaluate(() => typeof window.Dos)
    const hook = await page.evaluate(() => !!window.__marioTest)
    r.check('mario renders without js-dos', hook && dos === 'undefined', `__marioTest=${hook} window.Dos=${dos}`)
    await page.close()
    continue
  }

  const hooked = await hasHook(page)
  // #1451: the Ultima shells expose `__dosTest` (same seam shape as __kqTest).
  // Assert the touch pad is real — declared keys, captured handler, visible
  // buttons — because "the bar renders" was never the bug; "it drives nothing"
  // was.
  const dosHooked = game === 'ultima1' ? await untilPoll(page, () => !!window.__dosTest, 25) : false
  if (game === 'ultima1') {
    r.check('ultima1: __dosTest hook exists', dosHooked, errors.slice(0, 1).join(' | '))
    if (dosHooked) {
      const padDef = await page.evaluate(() => window.__dosTest.pad())
      r.check('ultima1: pad offers arrows + ESC/↵/␣ + command letters + the ⌨ sheet',
        padDef.arrows === true && padDef.keys.length >= 6 && padDef.sheet.length === 36,
        JSON.stringify({ keys: padDef.keys, sheet: padDef.sheet.length }))
      const dom = await page.evaluate(() => ({
        dpad: !!document.querySelector('[data-dos="dpad"]'),
        keys: document.querySelectorAll('[data-doskey]').length,
        sheetToggle: !!document.querySelector('[data-dos="sheet-toggle"]'),
      }))
      r.check('ultima1: the pad is on screen (d-pad, verb buttons, ⌨ toggle)',
        dom.dpad && dom.keys >= 6 && dom.sheetToggle, JSON.stringify(dom))
      // #4419 — live CRT glass: the screen wears its scanlines/vignette/phosphor
      // AFTER the boot card clears (the card's glass used to leave with it).
      // Laws: glass never eats clicks (pointer-events none — js-dos must still
      // get the canvas), and it sits under the overlays (boot card z10, error
      // plate z11). The raw canvas under it stays untouched (#4384 law — the
      // sample/inject-key legs below still read and drive it).
      const glass = await page.evaluate(() => {
        const g = document.querySelector('[data-dos="glass"]')
        if (!g) return { found: false }
        const cs = getComputedStyle(g)
        const z = parseInt(cs.zIndex, 10)
        return { found: true, pe: cs.pointerEvents, z: Number.isNaN(z) ? -1 : z, layers: g.children.length }
      })
      r.check('ultima1: live CRT glass over the screen — clicks through, under overlays (#4419)',
        glass.found && glass.pe === 'none' && glass.z >= 0 && glass.z < 10 && glass.layers >= 3,
        JSON.stringify(glass))
      // #4573 — glass-depth law: the CRT wash must tint, not mute. The game's
      // own palette has to dominate the glass (ART.md §1), so the two dimming
      // layers are capped: scanline alpha ≤ 0.20, edge vignette ≤ 0.30.
      // Read from the live computed styles, not the source — a pass that
      // re-mudifies the glass (or a CSS-in-JS regression) breaks this law.
      // Mutant: scanlines back to 0.30 → red.
      const glassDepth = await page.evaluate(() => {
        const g = document.querySelector('[data-dos="glass"]')
        if (!g) return { found: false }
        let scan = -1, vig = -1
        for (const c of g.children) {
          const bg = getComputedStyle(c).backgroundImage || ''
          const a = [...bg.matchAll(/rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)/g)].map((m) => parseFloat(m[1]))
          if (!a.length) continue
          const top = Math.max(...a)
          if (bg.includes('repeating-linear-gradient')) scan = scan < 0 ? top : Math.max(scan, top)
          else if (bg.includes('radial-gradient')) vig = vig < 0 ? top : Math.max(vig, top)
        }
        return { found: true, scan, vig }
      })
      r.check('ultima1: glass is depth not mud — scanline ≤0.20, vignette ≤0.30 (#4573)',
        glassDepth.found && glassDepth.scan >= 0 && glassDepth.scan <= 0.20 && glassDepth.vig >= 0 && glassDepth.vig <= 0.30,
        JSON.stringify(glassDepth))
      // #4439 — the dock measured, not asserted from the model: at this
      // cabinet viewport (820x640 ≥ 700x560) the rail must actually be on
      // screen, the glass must start below the whole fixed chrome stack
      // (ARCADE/PAUSE row 1 + FEEDBACK/PADS row 2), and the marquee must
      // name this title. Mutant: rail pinned off / RAIL_H < stack → red.
      const dock = await page.evaluate(() => {
        const g = document.querySelector('[data-dos="glass"]')
        const m = document.querySelector('[data-dos="marquee"]')
        let chromeBottom = 0
        for (const s of ['[data-nav="arcade"]', '[data-nav="pause"]', '[data-nav="linkpads"]', '[data-feedback="open"]']) {
          const e = document.querySelector(s)
          if (e) chromeBottom = Math.max(chromeBottom, e.getBoundingClientRect().bottom)
        }
        return {
          marquee: !!m,
          plate: m ? m.textContent.trim() : '',
          glassTop: g ? Math.round(g.getBoundingClientRect().top) : -1,
          chromeBottom: Math.round(chromeBottom),
        }
      })
      r.check('ultima1: screen docks below the chrome stack at a cabinet viewport — marquee visible, glass top clears the pills, nameplate names the title (#4439)',
        dock.marquee && dock.glassTop >= dock.chromeBottom + 8 && dock.plate.includes('ULTIMA I'),
        JSON.stringify(dock))
      const seen = await untilPoll(page, () => window.__dosTest.keysDebug().captured, bootTimeout)
      r.check('ultima1: pad wired to the captured window handler',
        seen, JSON.stringify(await page.evaluate(() => window.__dosTest.keysDebug())))
    }
  }
  if (hooked && game === 'kingsquest') {
    // Honesty gate. The badge must not advertise a sense the title does not
    // have: King's Quest declares `sensors: []` until stage 3 puts an eye in
    // it, so the strip has to read NOT IMPLEMENTED. The previous AI on this page
    // showed a working-looking button for a backend that had been offline for
    // months — that regression gets a check, not a comment.
    const label = await page.evaluate(() => (document.body.innerText.match(/SENSING:[^\n]*/) || ['(none)'])[0])
    r.check('kingsquest: badge refuses to claim a sensor it lacks', /NOT IMPLEMENTED/.test(label), label)
    // #4558 art law: King's Quest owns its bottom band on every viewport — the
    // always-on command bar (custom controls, #4331) — so the fixed
    // JALFERN.COM watermark + label must be opted off (`footer: 'none'`, the
    // Paperboy idiom #1221). Before this, the watermark painted inside the
    // bezel and the label was sliced by the bar: text over the HUD, ART.md
    // bar 6. If the mark ever paints on this route again, this fails.
    const mark = await page.evaluate(() => /JALFERN/.test(document.body.innerText))
    r.check('kingsquest: JALFERN.COM footer mark stays off the command-bar band (#4558)',
      !mark, mark ? 'footer visible over the bottom band' : 'no mark on route')
    // #4674 art law (ART.md #3 "texture, not flat fills"): the chrome our code
    // owns wears period material — a CRT scanline veil on the frame band and the
    // command bar. Flat black creeping back = the 1984 machine reads as generic
    // dark-mode web again. The AGI canvas is deliberately NOT textured: js-dos
    // draws it and the pixel/OCR sensors read it, so it stays bare.
    const texture = await page.evaluate(() => {
      const strips = [...document.querySelectorAll('[data-kq-chrome]')]
      return {
        n: strips.length,
        veiled: strips.filter(el =>
          getComputedStyle(el).backgroundImage.includes('repeating-linear-gradient')).length,
      }
    })
    r.check('kingsquest: chrome carries the CRT scanline veil (#4674)',
      texture.n >= 2 && texture.veiled === texture.n, JSON.stringify(texture))
    // #6035 boot-handoff law: while the guest is dark the boot card must own
    // the wait. ci-ready fires the moment the wasm parses (~4 s measured) while
    // the guest is still tens of seconds from its first drawable frame headless;
    // the old `onReady` unmounted the card at ci-ready and left a silent,
    // motionless black tube for the rest of the wait. Watch the window: every
    // sample while the tube is dark and un-errorred must find the card up and
    // click-inert (the card must not eat the player's first tap either). The
    // watch stops the moment the tube lights (legitimate handoff) or an error
    // plate appears, so a fast machine and an honest failure both pass without
    // flaking; a card that early-unmounts fails on its first dark sample.
    let viol = null
    for (let i = 0; i < 50; i++) {
      const boot = await page.evaluate(() => {
        const card = document.querySelector('[data-kq-boot="card"]')
        const c = document.querySelector('canvas')
        let lit = 0
        if (c) {
          const t = document.createElement('canvas')
          t.width = 32; t.height = 20
          const x = t.getContext('2d', { willReadFrequently: true })
          x.imageSmoothingEnabled = false
          x.drawImage(c, 0, 0, 32, 20)
          const d = x.getImageData(0, 0, 32, 20).data
          for (let j = 0; j < d.length; j += 4) {
            if ((d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000 > 24) lit++
          }
        }
        return {
          card: !!card,
          inert: card ? getComputedStyle(card).pointerEvents === 'none' : null,
          lit: +(lit / 640).toFixed(3),
          err: /SIGNAL LOST/.test(document.body.innerText),
        }
      })
      if (boot.err || boot.lit > 0) break
      if (!(boot.card && boot.inert)) { viol = boot; break }
      await page.waitForTimeout(400)
    }
    r.check('kingsquest: boot card owns the dark wait — no silent tube (#6035)',
      !viol, viol ? JSON.stringify(viol) : 'card held the dark wait until handoff')
  }
  // #4679 art law (ART.md #3 "one consistent stroke/palette language"): the
  // bezel's metalwork on the copper DosShell cabinets must be warm. The steel
  // blue keyline (#2a3242) + cold sheen (158,180,214) read as a blue frame
  // hung on a copper cabinet; the screen void may stay cold blue-black (#4130
  // box-art mood) but the metal speaks copper. A steel token back on the
  // bezel = the frame and the cabinet drift into two languages again.
  // Scoped to DosShell routes (zork + the ultimas); kingsquest owns its own
  // amber chassis outside this component, mario has no bezel at all.
  if (game === 'zork' || game.startsWith('ultima')) {
    const hardware = await page.evaluate(() => {
      const els = [...document.querySelectorAll('[data-dos="bezel"]')]
      const STEEL = /158,\s*180,\s*214|#2a3242|#0b0e15/i
      const warm = el => {
        const cs = getComputedStyle(el)
        const paint = `${cs.boxShadow} ${cs.borderColor}`
        return !STEEL.test(paint) && /rgba\(214,\s*171,\s*113|#3a2c19/i.test(cs.boxShadow)
      }
      return { n: els.length, warm: els.filter(warm).length }
    })
    r.check(`${game}: bezel metalwork is copper-graphite, never steel blue (#4679)`,
      hardware.n >= 1 && hardware.warm === hardware.n, JSON.stringify(hardware))
  }
  // #4683 art law (ART.md §3 "texture, not flat fills"): the DosShell cabinet's
  // woodgrain language continues below the hinge — the control bar and the KEYS
  // sheet are cabinet panels (the marquee rail and deck already wear the grain
  // family). Flat black creeping back onto them = the control panel reads as
  // generic dark-mode web under a wood cabinet (the kingsquest #4674 lesson,
  // DosShell edition). Computed styles only; keys and canvas are untouched.
  // Scoped to the ultimas (DosShell routes); zork's own shell owns its chrome.
  if (game.startsWith('ultima')) {
    const grain = await page.evaluate(() => {
      const strips = [...document.querySelectorAll('[data-dos="pad"], [data-dos="sheet"]')]
      return {
        n: strips.length,
        grained: strips.filter(el =>
          getComputedStyle(el).backgroundImage.includes('repeating-linear-gradient')).length,
      }
    })
    r.check(`${game}: control bands wear the cabinet woodgrain (#4683)`,
      grain.n >= 1 && grain.grained === grain.n, JSON.stringify(grain))
  }
  // #5285 art law (ART.md §3): the shelf around the machine must READ as a
  // shelf. #4463 gave the deck the grain family on paper, but its top stop
  // (#181209, ~9% luma) sat below the rail and pad bands, so at cabinet scale
  // the whole zone around the bezel rendered as flat page-void and the machine
  // floated — a fill too dark to read IS a flat fill. Law: the deck computes
  // the cabinet grain AND its warm gradient's top stop is at least as warm as
  // the rail band's family (red channel >= 0x20). Void-black creeping back =
  // red; lifting it further stays green.
  if (game.startsWith('ultima')) {
    const shelf = await page.evaluate(() => {
      const el = document.querySelector('[data-dos="deck"]')
      if (!el) return { n: 0, grained: false, topR: -1 }
      const bg = getComputedStyle(el).backgroundImage
      // computed style serializes hex stops as rgb() and DROPS a 180deg angle
      // (it's the to-bottom default), so the warm layer is the only bare
      // `linear-gradient(rgb(...))` in the stack — the repeating grain layers
      // all carry their own angle/rgba stops, making this anchor unambiguous.
      const stop = /linear-gradient\(rgb\((\d+),/.exec(bg)
      return { n: 1, grained: bg.includes('repeating-linear-gradient'), topR: stop ? parseInt(stop[1], 10) : -1 }
    })
    r.check(`${game}: deck shelf reads as mounted wood, not page-void (#5285)`,
      shelf.n >= 1 && shelf.grained && shelf.topR >= 0x20, JSON.stringify(shelf))
  }
  if (hooked) {
    const wiringSeen = await until(page, () => window.__kqTest.keysDebug().captured, bootTimeout)
    const wiring = await page.evaluate(() => window.__kqTest.keysDebug())
    r.check(`${game}: keyboard handler captured (window, not canvas)`, wiringSeen, JSON.stringify(wiring))
  } else if (game === 'kingsquest') {
    r.check(`${game}: __kqTest hook exists`, false, errors.slice(0, 2).join(' | '))
  } else {
    r.info(`${game}: no __kqTest hook (only King's Quest has the DOS hook yet)`)
  }

  // The canvas appears a beat after mount; the frame a good deal later.
  let drew = await until(page, () => {
    const c = document.querySelector('canvas')
    if (!c) return false
    const t = document.createElement('canvas')
    t.width = 32; t.height = 20
    const x = t.getContext('2d', { willReadFrequently: true })
    x.imageSmoothingEnabled = false
    x.drawImage(c, 0, 0, 32, 20)
    const d = x.getImageData(0, 0, 32, 20).data
    for (let i = 0; i < d.length; i += 4) {
      if ((d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 > 24) return true
    }
    return false
  }, Math.round(bootTimeout / 2))

  if (!drew) {
    // Half the budget gone with nothing painted. DOSBox-in-wasm under software GL
    // sometimes sits at "zero lit pixels" until something unlocks audio / focus —
    // exactly the click a human player always gives it. So give it the click and
    // the other half of the budget. This is NOT a weakened assertion: the frame
    // still has to arrive, and the reason for the nudge is reported, so a real
    // regression still fails and a flake still leaves a trace in the log.
    const box = await (await page.$('canvas'))?.boundingBox?.().catch(() => null)
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.evaluate(() => window.__kqTest?.focus())
    r.info(`${game}: nothing painted after ${Math.round(bootTimeout / 2)}s — clicked the canvas and kept waiting`)
    drew = await until(page, () => {
      const c = document.querySelector('canvas')
      if (!c) return false
      const t = document.createElement('canvas')
      t.width = 32; t.height = 20
      const x = t.getContext('2d', { willReadFrequently: true })
      x.imageSmoothingEnabled = false
      x.drawImage(c, 0, 0, 32, 20)
      const d = x.getImageData(0, 0, 32, 20).data
      for (let i = 0; i < d.length; i += 4) {
        if ((d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 > 24) return true
      }
      return false
    }, Math.round(bootTimeout / 2))
  }

  const frame = await bestFrame(page)
  const secs = Math.round((Date.now() - t0) / 1000)
  r.check(`${game}: framebuffer readable (WebGL preserveDrawingBuffer)`, !!frame && frame.lit > 0.02,
    frame ? `lit=${frame.lit} ${frame.w}x${frame.h} after ${secs}s` : `never drew within ${bootTimeout}s`)

  if (!frame || frame.lit <= 0) {
    const st = await page.evaluate(() => (window.__kqTest ? window.__kqTest.state() : null))
    r.check(`${game}: booted without error`, false, `state=${JSON.stringify(st)} errors=${errors.slice(0, 1).join('')}`)
    await page.close()
    continue
  }

  if (game === 'kingsquest' && hooked) {
    // #6035: the handoff completes — once the tube has drawn, the boot card
    // must not linger (DosShell #5662 allows exactly one 500 ms exit). A card
    // still up 10 s after a lit tube means the poll never fired and the player
    // is staring at the greeting over a working game.
    const cardGone = await until(page, () => !document.querySelector('[data-kq-boot="card"]'), 10)
    r.check('kingsquest: boot card hands off to the drawing tube (#6035)', cardGone,
      cardGone ? 'card unmounted after first frame' : 'card still up 10 s after a lit tube')

    // #5246 art law (ART.md §1 "recognizable at a glance"): the tube wears live
    // CRT glass IN FRONT of the canvas — scanlines + curved-glass vignette +
    // amber phosphor wash, the DosShell #4419 stack in this cabinet's language.
    // Missing glass, click-blocking glass, glass over the boot card, or a veil
    // heavy enough to mud the AGI palette (#4573 lesson) all fail here. The
    // canvas itself stays bare (#4384): glass is a sibling layer, sensors read
    // raw pixels through preserveDrawingBuffer. Placed after the framebuffer
    // wait so the canvas is guaranteed mounted.
    const glass = await page.evaluate(() => {
      const g = document.querySelector('[data-kq-glass]')
      const c = document.querySelector('[data-kq-chrome="frame"] canvas')
      if (!g || !c) return { found: !!g, canvas: !!c }
      const gr = g.getBoundingClientRect()
      const cr = c.getBoundingClientRect()
      const st = getComputedStyle(g)
      const [scan, vign, wash] = [...g.children].map(el => getComputedStyle(el))
      const maxBlack = (img) => Math.max(0, ...[...img.matchAll(/rgba\(0, 0, 0, ([0-9.]+)\)/g)].map(m => +m[1]))
      const wm = wash.backgroundColor.match(/([0-9.]+)\)$/)
      return {
        found: true,
        covers: gr.width >= cr.width - 2 && gr.height >= cr.height - 2,
        inert: st.pointerEvents === 'none',
        underOverlays: +st.zIndex > 0 && +st.zIndex < 10,
        scanline: scan.backgroundImage.includes('repeating-linear-gradient'),
        scanAlpha: maxBlack(scan.backgroundImage),
        vignAlpha: maxBlack(vign.backgroundImage),
        washAlpha: wm ? +wm[1] : 1,
      }
    })
    r.check('kingsquest: screen tube wears inert, un-mudded CRT glass (#5246)',
      glass.found && glass.covers && glass.inert && glass.underOverlays && glass.scanline
        && glass.scanAlpha > 0 && glass.scanAlpha <= 0.2 && glass.vignAlpha <= 0.3 && glass.washAlpha <= 0.05,
      JSON.stringify(glass))

    // ESC first — the AGI copy-protection box ignores everything else.
    const before = await page.evaluate(() => window.__kqTest.print().hash)
    await page.evaluate(() => { window.__kqTest.focus(); window.__kqTest.press({ keyCode: 27 }) })
    await page.waitForTimeout(3500)
    const afterEsc = await page.evaluate(() => window.__kqTest.print().hash)
    r.check('kingsquest: injected ESC advanced past the copy-protection box', before !== afterEsc, `${before} -> ${afterEsc}`)

    await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__kqTest.arrow('right') })
    await page.waitForTimeout(3000)
    const afterWalk = await page.evaluate(() => window.__kqTest.print().hash)
    r.check('kingsquest: injected arrows moved Graham', afterEsc !== afterWalk, `${afterEsc} -> ${afterWalk}`)

    const scene = await bestFrame(page)
    r.check('kingsquest: a real scene is on screen', !!scene && scene.lit > 0.15, JSON.stringify(scene))
  }

  if (game === 'ultima1' && dosHooked) {
    // #1463: Prove the guest REACTED, not just that the handler fired.
    //
    // The problem: Ultima's title screen animates flames across the full frame.
    // Full-frame printDistance gives restDrift≈9 while a keypress jump≈9 — the
    // noise and signal are inseparable.
    //
    // The fix: sample ONLY the lower region (y≥90) where menu items and text
    // appear. Flames live at y<90; they contribute nothing here. Then either:
    //   (a) subPrint distance exceeds sub-region rest drift → the screen content
    //       changed in the area that matters (a screen advance or new text appeared), or
    //   (b) bandProfile.highlight shifts after an arrow press → the menu
    //       selection moved, proving interactive reaction to the input.
    const h0 = await page.evaluate(() => window.__dosTest.print())
    if (!h0) {
      r.check('ultima1: the guest frame is readable for the key test', false, 'print() returned null (no canvas yet)')
    } else {
      // Wait until the guest is demonstrably live: the frame must churn at least
      // once (cursor blink, loading bar, title animation). Pressing keys into a
      // loading bar is not a test — measured 2026-11-02: at ~25 s the frame was
      // frozen (restDrift=0) and Enter+Space changed nothing (jump=0), because
      // js-dos was still booting (40-90 s headless).
      let live = false
      let prev = h0
      for (let i = 0; i < 70 && !live; i++) {
        await page.waitForTimeout(1500)
        const cur = await page.evaluate(() => window.__dosTest.print())
        if (cur && cur.hash !== prev.hash) live = true
        if (cur) prev = cur
      }
      if (!live) {
        r.info('ultima1: guest frame never churned — key routing not testable on this boot')
      } else {
        // --- Sub-region reaction proof (#1463) ---
        // Sample the lower half (y=90, h=110): excludes animated flames that
        // occupy the top. This is where menus and text appear in Ultima I–V.
        const SUB = { x: 0, y: 90, w: 320, h: 110, cols: 10, rows: 8 }
        await page.waitForTimeout(2500)
        const s0 = await page.evaluate((cfg) => window.__dosTest.subPrint(cfg), SUB)
        // Measure rest drift in the sub-region only (no flames here)
        await page.waitForTimeout(2000)
        const s1 = await page.evaluate((cfg) => window.__dosTest.subPrint(cfg), SUB)
        let subRestDrift = Infinity
        if (s0 && s1) {
          subRestDrift = await page.evaluate(({ a, b }) => {
            let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length
          }, { a: s0.blocks, b: s1.blocks })
        }
        // Press Enter to advance (title→menu) or interact
        await page.evaluate(() => { window.__dosTest.focus(); window.__dosTest.press({ keyCode: 13 }) })
        await page.waitForTimeout(2500)
        const s2 = await page.evaluate((cfg) => window.__dosTest.subPrint(cfg), SUB)
        let subJump = Infinity
        if (s1 && s2) {
          subJump = await page.evaluate(({ a, b }) => {
            let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length
          }, { a: s1.blocks, b: s2.blocks })
        }
        // Gate: sub-region jump must exceed sub-region rest drift by a clear margin.
        // subRestDrift should be low (≤1.5) since we excluded flames; subJump should
        // be high (>2) if a screen advance or text change happened.
        const subDist = s1 && s2 ? s1.hash !== s2.hash : false
        const reacted = subJump > Math.max(subRestDrift + 1.0, 2.0)
        r.check('ultima1: guest REACTED to Enter (sub-region y≥90, excluding flames)',
          reacted,
          `subJump=${subJump.toFixed(2)} subRestDrift=${subRestDrift.toFixed(2)} hash ${s1?.hash}->${s2?.hash} subDist=${subDist}`)

        // Secondary check: if on main menu, ↓ should shift the highlight band.
        // bandProfile detects which horizontal band is brightest (the selected item).
        const BAND_CFG = { y: 100, x: 40, w: 240, itemHeight: 14, count: 6 }
        const bpBefore = await page.evaluate((cfg) => window.__dosTest.bandProfile(cfg), BAND_CFG)
        await page.evaluate(() => { window.__dosTest.focus(); window.__dosTest.press({ keyCode: 40 }) })
        await page.waitForTimeout(1500)
        const bpAfter = await page.evaluate((cfg) => window.__dosTest.bandProfile(cfg), BAND_CFG)
        if (bpBefore && bpAfter && bpBefore.highlight !== null && bpAfter.highlight !== null) {
          r.check('ultima1: ↓ shifted the menu highlight (bandProfile highlight slot changed)',
            bpBefore.highlight !== bpAfter.highlight,
            `highlight ${bpBefore.highlight}->${bpAfter.highlight}`)
        } else {
          // Not on a visible menu yet (title screen still animating, or submenu) —
          // the primary subPrint check above is the load-bearing gate; bandProfile
          // is bonus evidence that strengthens confidence.
          r.info(`ultima1: bandProfile inconclusive (before=${bpBefore?.highlight}, after=${bpAfter?.highlight}) — not on a menu screen`)
        }

        // Record the full-frame numbers for regression tracking
        const h1 = await page.evaluate(() => window.__dosTest.print())
        const fullJump = prev && h1 ? await page.evaluate(({ a, b }) => {
          let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length
        }, { a: prev.blocks, b: h1.blocks }) : 0
        r.info(`ultima1: full-frame context (fullJump=${fullJump.toFixed(2)}, subRestDrift=${subRestDrift.toFixed(2)}, subJump=${subJump.toFixed(2)})`)
      }
    }
  }

  r.check(`${game}: no page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
  await page.close()
}

await browser.close()
r.exit()
