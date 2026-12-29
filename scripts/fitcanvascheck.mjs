// fitcanvascheck — the pure scale decision behind src/utils/fitCanvas.js, in Node.
//
// Proves fitScale picks the largest INTEGER whole-multiple scale that fits the
// container at the current devicePixelRatio, so the display backing is always an
// exact multiple of the source and its CSS size maps 1:1 to device pixels.
// Two mutants that die: one forgets dpr (underscales on Retina), one rounds up
// with ceil (overflows the container and re-introduces a fractional crop).

import { fitScale, fitFill, fitStage, portraitAnchor } from '../src/utils/fitCanvas.js'
import { readFileSync } from 'node:fs'

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) { pass++ } else { fail++; console.error(`  FAIL: ${msg}`) } }
const near = (a, b) => Math.abs(a - b) < 1e-6

// --- 1. 1x, exactly one source across: scale 1, no growth ---
{
  const f = fitScale(256, 224, 256, 224, 1)
  ok(f.s === 1 && f.bw === 256 && f.bh === 224, `1x exact -> s=1 (got s=${f.s} ${f.bw}x${f.bh})`)
  ok(near(f.cssW, 256) && near(f.cssH, 224), `1x exact CSS = backing (got ${f.cssW}x${f.cssH})`)
}

// --- 2. 2x Retina, a source-sized CSS box (= 2× the source in device px): scale 2 ---
// 256×224 CSS at dpr 2 is 512×448 device px, so the backing grows to 2× (512×448)
// while the CSS footprint stays a source-sized 256×224.
{
  const f = fitScale(256, 224, 256, 224, 2)
  ok(f.s === 2 && f.bw === 512 && f.bh === 448, `2x source-sized box -> s=2 (got s=${f.s} ${f.bw}x${f.bh})`)
  ok(near(f.cssW, 256) && near(f.cssH, 224), `2x CSS folds back to the source (got ${f.cssW}x${f.cssH})`)
}

// --- 3. Whole-multiple backing: bw/bh are always exact multiples of W/H ---
for (const [W, H, cssW, cssH, dpr] of [
  [256, 224, 390, 844, 3], [100, 100, 100, 100, 2], [320, 180, 1440, 900, 2], [64, 64, 500, 500, 1],
]) {
  const f = fitScale(W, H, cssW, cssH, dpr)
  ok(f.bw % W === 0 && f.bh % H === 0, `backing ${f.bw}x${f.bh} is a whole multiple of ${W}x${H}`)
  ok(f.s >= 1, `scale is at least 1 (got ${f.s})`)
}

// --- 4. "Fill as much as a whole multiple allows": floor, never overflow ---
// A container just under 2× must stay at s=1; exactly 2× steps up to s=2.
{
  const under = fitScale(256, 224, 511, 1000, 1)
  const exact = fitScale(256, 224, 512, 1000, 1)
  ok(under.s === 1 && under.bw === 256, `511px wide (just under 2×) stays s=1 (got s=${under.s})`)
  ok(exact.s === 2 && exact.bw === 512, `512px wide (exactly 2×) steps up to s=2 (got s=${exact.s})`)
}

// --- 5. The limiting dimension is the smaller ratio (contain, not cover) ---
{
  const wide = fitScale(256, 224, 2000, 448, 1)   // height limits to 2×
  const tall = fitScale(256, 224, 512, 9000, 1)   // width limits to 2×
  ok(wide.s === 2 && wide.bh === 448, `wide container: height caps the scale (got s=${wide.s})`)
  ok(tall.s === 2 && tall.bw === 512, `tall container: width caps the scale (got s=${tall.s})`)
}

// --- 6. dpr multiplies the backing but not the CSS footprint ---
// Same 100×100 source, 100×100 CSS box: at dpr 2 the backing is 200×200 but it
// still only occupies 100×100 CSS px (so it maps 1:1 to the 200×200 device px).
{
  const f1 = fitScale(100, 100, 100, 100, 1)
  const f2 = fitScale(100, 100, 100, 100, 2)
  ok(f1.s === 1 && f1.bw === 100, `dpr 1: s=1 backing 100 (got s=${f1.s} ${f1.bw})`)
  ok(f2.s === 2 && f2.bw === 200 && f2.bh === 200, `dpr 2: backing doubles to 200 (got ${f2.bw}x${f2.bh})`)
  ok(near(f2.cssW, 100) && near(f2.cssH, 100), `dpr 2: CSS footprint unchanged (got ${f2.cssW}x${f2.cssH})`)
}

// --- 7. CSS size maps 1:1 to device pixels (cssW * dpr === backing) ---
for (const [W, H, cssW, cssH, dpr] of [[256, 224, 390, 844, 3], [100, 100, 100, 100, 2], [320, 180, 1440, 900, 2]]) {
  const f = fitScale(W, H, cssW, cssH, dpr)
  ok(near(f.cssW * dpr, f.bw), `cssW*dpr === backing width (got ${f.cssW * dpr} vs ${f.bw})`)
  ok(near(f.cssH * dpr, f.bh), `cssH*dpr === backing height (got ${f.cssH * dpr} vs ${f.bh})`)
  // And it must still fit the container after the dpr fold-back.
  ok(f.cssW <= cssW + 1e-6 && f.cssH <= cssH + 1e-6, `display fits the container (got ${f.cssW}x${f.cssH} in ${cssW}x${cssH})`)
}

// --- 8. Degenerate / invalid input never crashes, falls back to s=1 ---
{
  const zero = fitScale(256, 224, 0, 0, 1)
  ok(zero.s === 1 && zero.bw === 256 && zero.bh === 224, `zero container -> s=1 fallback (got s=${zero.s})`)
  const badDpr0 = fitScale(256, 224, 512, 448, 0)
  ok(badDpr0.s === 2 && badDpr0.bw === 512, `dpr 0 treated as 1 (got s=${badDpr0.s})`)
  const badDprNaN = fitScale(256, 224, 512, 448, NaN)
  ok(badDprNaN.s === 2 && badDprNaN.bw === 512, `dpr NaN treated as 1 (got s=${badDprNaN.s})`)
}

// --- 9. Mutant that dies: dpr is ignored (always 1) ---
// On a 2x panel the real logic scales the backing up; the mutant leaves it at
// the source size, so the display is a soft 1:1-upscale instead of crisp 2x.
{
  const in_ = [100, 100, 100, 100, 2]
  const real = fitScale(...in_)
  const mutant = fitScale(in_[0], in_[1], in_[2], in_[3], 1)
  ok(real.s !== mutant.s, `ignore-dpr mutant diverges on a 2x box (real s=${real.s}, mutant s=${mutant.s})`)
  ok(mutant.bw < real.bw, `ignore-dpr mutant under-scales the backing (mutant ${mutant.bw} < real ${real.bw})`)
}

// --- 10. Mutant that dies: ceil instead of floor (overflows the container) ---
// Rounding up makes the display bigger than the container on a just-under case,
// which is exactly the soft/fractional edge this whole change removes.
{
  const [W, H, cssW, cssH] = [256, 224, 511, 1000]
  const real = fitScale(W, H, cssW, cssH, 1)
  const mutantS = Math.max(1, Math.ceil(Math.min((cssW * 1) / W, (cssH * 1) / H)))
  const mutant = { s: mutantS, bw: W * mutantS, cssW: (W * mutantS) / 1 }
  ok(mutant.s > real.s, `ceil mutant rounds up past the real scale (mutant s=${mutant.s} > real s=${real.s})`)
  ok(mutant.cssW > cssW, `ceil mutant overflows the container (cssW ${mutant.cssW} > ${cssW}) — the bug`)
  ok(real.cssW <= cssW, `real floor result fits (cssW ${real.cssW} <= ${cssW})`)
}

// --- 11. #739 fitFill: phone boxes FILL, they don't quarter (#739 bug) ---
// iPhone-class width 390 → 382 usable for a 256-wide source: the old floor
// answered 1 (256 px of a 390 px screen = the quarter-screen bug). fitFill
// answers ~1.49 and the canvas spans the phone.
{
  const s = fitFill(256, 224, 382, 540)
  ok(s > 1.4 && s < 1.5, `iPhone portrait 382x540 fills width (got s=${s.toFixed(3)}, old floor: 1)`)
  ok(s * 256 <= 382 + 1e-6 && s * 224 <= 540 + 1e-6, `fitFill never overflows (got ${s * 256}x${s * 224} in 382x540)`)
  const floorMutant = Math.max(1, Math.floor(Math.min(382 / 256, 540 / 224)))
  ok(s > floorMutant, `integer-floor mutant leaves the phone quartered (mutant s=${floorMutant}, real s=${s.toFixed(3)})`)
}

// --- 12. fitFill keeps whole numbers where they already fill ---
// Desktop boxes where contain lands on an integer must stay integer (crisp),
// and fitFill is never SMALLER than the whole-multiple fitScale (never shrinks).
{
  ok(fitFill(256, 224, 512, 1000) === 2, `exact 2x box stays integer s=2 (got ${fitFill(256, 224, 512, 1000)})`)
  ok(fitFill(256, 224, 768, 1000) === 3, `exact 3x box stays integer s=3 (got ${fitFill(256, 224, 768, 1000)})`)
  let shrink = false
  for (const [W, H, cssW, cssH] of [
    [256, 224, 382, 540], [256, 240, 382, 700], [256, 224, 1016, 640], [256, 224, 511, 1000], [200, 100, 405, 1000],
  ]) {
    if (fitFill(W, H, cssW, cssH) < fitScale(W, H, cssW, cssH, 1).s - 1e-9) shrink = true
  }
  ok(!shrink, `fitFill >= whole-multiple fit everywhere (integer kept where it fills)`)
}

// --- 13. fitFill floors at 1 and survives degenerate input ---
{
  ok(fitFill(256, 224, 100, 100) === 1, `tiny container never shrinks below 1 (got ${fitFill(256, 224, 100, 100)})`)
  ok(fitFill(256, 224, 0, 0) === 1, `zero container -> s=1 (got ${fitFill(256, 224, 0, 0)})`)
}

// --- 14. #739 source gate: the three games use fitFill, no floor-leftover ---
// The bug lived in per-game resize() copies of Math.floor(...). A game drifting
// back to floor (or to a hand-rolled min) reds this gate without a browser.
for (const game of ['QBert', 'Tetris', 'Joust']) {
  const src = readFileSync(new URL(`../src/games/${game}/index.jsx`, import.meta.url), 'utf8')
  ok(/from '\.\.\/\.\.\/utils\/fitCanvas'/.test(src), `${game} imports fitCanvas`)
  // #12334: the declaration keyword is not the law — #12066 re-declared
  // Tetris's scale as `let` so the crisp-device-pixel snap could reassign it
  // (s = Math.max(1, Math.floor(s * dpr + 1e-6) / dpr)). The law is the fill
  // box itself: the #739 call, const or let.
  ok(/=\s*fitFill\(W, H, r\.width - 8, r\.height - 60\)/.test(src), `${game} resize uses fitFill`)
  ok(!/Math\.floor\(Math\.min\(\(r\.width/.test(src), `${game} has no leftover integer-floor resize (the #739 bug)`)
}

// --- 15. #3460 fitStage: the aspect-box stage fits BOTH axes (#3460 bug) ---
// `w-full max-w-[600px] aspect-[3/4]` caps only width: on a short landscape
// window (the harness standard 1280x720 minus a p-4 shell = 1248x688 usable)
// the stage grew 800 px tall, flex-centering spilled 40 px past top and
// bottom, and the SCORE/WAVE/lives row clipped off-screen. fitStage must cap
// by height too, keep the old cap on big desktops, and leave portrait phones
// exactly as w-full had them.
{
  const landscape = fitStage(1248, 688) // 1280x720 minus p-4
  ok(landscape * 4 / 3 <= 688 + 1e-6 && landscape <= 1248, `landscape stage fits both axes (got ${landscape}x${(landscape * 4 / 3).toFixed(1)} in 1248x688)`)
  ok(Math.abs(landscape - 516) < 1e-6, `landscape stage = 516 wide at 1280x720 (got ${landscape})`)
  const portrait = fitStage(358, 812) // iPhone-class minus p-4: w-full's answer
  ok(Math.abs(portrait - 358) < 1e-6, `portrait phone unchanged by the clamp (got ${portrait}, w-full gave 358)`)
  ok(fitStage(1888, 1048) === 600, `big desktop keeps the 600 cap (got ${fitStage(1888, 1048)})`)
  ok(fitStage(0, 0) === 0 && fitStage(-5, -5) === 0 && fitStage(NaN, NaN) === 0, `degenerate input -> 0, never negative (got ${fitStage(0, 0)}/${fitStage(-5, -5)}/${fitStage(NaN, NaN)})`)
  ok(Math.abs(fitStage(1248, 688, 1, 900) - 688) < 1e-6, `square ratio honors height (got ${fitStage(1248, 688, 1, 900)})`)
  // Mutants that die: height-ignored IS the shipped bug; cap-ignored breaks max-w.
  const noHeight = Math.min(600, 1248)
  ok(noHeight * 4 / 3 > 688, `ignore-height mutant overflows exactly like #3460 (${(noHeight * 4 / 3).toFixed(0)} px tall > 688)`)
  ok(Math.min(1248, 688 * 3 / 4) > 0 && fitStage(1888, 1048) < Math.min(1888, 1048 * 3 / 4), `ignore-cap mutant breaks the 600 cap on desktop`)
}

// --- 16. #3460 source gate: ASTEROIDS clamps its stage in resize ---
// The bug lived in the bare class chain. A game drifting back to it (or to a
// hand-rolled width-only min) reds this gate without a browser.
{
  const src = readFileSync(new URL('../src/games/Asteroids/index.jsx', import.meta.url), 'utf8')
  ok(/from '\.\.\/\.\.\/utils\/fitCanvas'/.test(src), 'Asteroids imports fitCanvas')
  ok(/const sw = fitStage\(parent\.clientWidth - 32, parent\.clientHeight - 32\)/.test(src), 'Asteroids resize caps the stage by both axes')
  ok(/style\.width = `\$\{sw\}px`/.test(src) && /style\.height = `\$\{sw \* 4 \/ 3\}px`/.test(src), 'Asteroids pins the clamped box on the container')
}

// --- 17. #4190 source gate: PAC-MAN clamps its stage in resize ---
// Same bug, same class: the SCORE row hid under the shelf pills and the
// ROUND/fruit row clipped off-screen in short windows. If Pac-Man drifts
// back to the bare class chain, this reds without a browser.
{
  const src = readFileSync(new URL('../src/games/Pacman/index.jsx', import.meta.url), 'utf8')
  ok(/from '\.\.\/\.\.\/utils\/fitCanvas'/.test(src), 'Pac-Man imports fitCanvas')
  ok(/const sw = fitStage\(parent\.clientWidth - 32, parent\.clientHeight - 32\)/.test(src), 'Pac-Man resize caps the stage by both axes')
  ok(/style\.width = `\$\{sw\}px`/.test(src) && /style\.height = `\$\{sw \* 4 \/ 3\}px`/.test(src), 'Pac-Man pins the clamped box on the container')
}

// --- 18. #4368 source gate: SMASH TV clamps its stage in resize ---
// The 768px-wide aspect box grew 744px tall at a 720px shell — the canvas HUD
// row clipped and the SCORE/ROOM/LIVES strip sat below the fold (Arkanoid and
// Bubble Bobble share the pattern). If any of the three drifts back to the
// bare class chain, these red without a browser.
{
  const src = readFileSync(new URL('../src/games/SmashTV/index.jsx', import.meta.url), 'utf8')
  ok(/from '\.\.\/\.\.\/utils\/fitCanvas'/.test(src), 'Smash TV imports fitCanvas')
  ok(/const sw = fitStage\(parent\.clientWidth, parent\.clientHeight - 32, 256 \/ 248, 768\)/.test(src), 'Smash TV resize caps the stage by both axes')
  ok(/style\.width = `\$\{sw\}px`/.test(src) && /style\.height = `\$\{sw \* 248 \/ 256\}px`/.test(src), 'Smash TV pins the clamped box on the container')
}

// --- 19. #4368 source gate: ARKANOID clamps its stage in resize ---
{
  const src = readFileSync(new URL('../src/games/Arkanoid/index.jsx', import.meta.url), 'utf8')
  ok(/from '\.\.\/\.\.\/utils\/fitCanvas'/.test(src), 'Arkanoid imports fitCanvas')
  ok(/const sw = fitStage\(parent\.clientWidth, parent\.clientHeight - 32, 256 \/ 224, 640\)/.test(src), 'Arkanoid resize caps the stage by both axes')
  ok(/style\.width = `\$\{sw\}px`/.test(src) && /style\.height = `\$\{sw \* 224 \/ 256\}px`/.test(src), 'Arkanoid pins the clamped box on the container')
}

// --- 20. #4368 source gate: BUBBLE BOBBLE clamps its stage in resize ---
{
  const src = readFileSync(new URL('../src/games/BubbleBobble/index.jsx', import.meta.url), 'utf8')
  ok(/from '\.\.\/\.\.\/utils\/fitCanvas'/.test(src), 'Bubble Bobble imports fitCanvas')
  ok(/const sw = fitStage\(parent\.clientWidth, parent\.clientHeight - 32, 256 \/ 224, 640\)/.test(src), 'Bubble Bobble resize caps the stage by both axes')
  ok(/style\.width = `\$\{sw\}px`/.test(src) && /style\.height = `\$\{sw \* 224 \/ 256\}px`/.test(src), 'Bubble Bobble pins the clamped box on the container')
}

// --- 21. #4377 source gate: CONTRA reserves the chrome band ---
// Contra's stage is fixed inset-0 and scaled to fill, so the drawn 1UP/score
// row (grid y 4-20) sat under the ARCADE/FEEDBACK chips at every landscape
// window (#3688/#3916 doctrine: chrome owns the top band). The fix pads the
// wrap's top by the band and caps the scale by the space below it. If Contra
// drifts back to the bare fill, these red without a browser.
{
  const src = readFileSync(new URL('../src/games/Contra/index.jsx', import.meta.url), 'utf8')
  ok(/paddingTop: 'calc\(76px \+ var\(--sat, 0px\)\)'/.test(src), 'Contra pads the stage top by the chrome band (+ notch)')
  ok(/const padTop = parseFloat\(getComputedStyle\(wrap\)\.paddingTop\) \|\| 0/.test(src), 'Contra resize reads the resolved top padding')
  ok(/const sc = Math\.min\(r\.width \/ W, \(r\.height - padTop\) \/ H\)/.test(src), 'Contra scale is capped by the space below the band')
  // Mutant that dies: ignore the pad — that is exactly the shipped collision
  // (canvas top flush with the viewport top, HUD under the chips).
  const r = { width: 1280, height: 720 }
  const padTop = 76
  const real = Math.floor(224 * Math.min(r.width / 384, (r.height - padTop) / 224))
  const mutant = Math.floor(224 * Math.min(r.width / 384, r.height / 224))
  ok(mutant === 720 && mutant > real, `ignore-band mutant fills to the viewport top (mutant ${mutant} > real ${real}) — the bug`)
  ok(real <= r.height - padTop, `real canvas clears the chip stack (bottom-anchored top = ${r.height - real} >= ${padTop})`)
}

// --- 22. #4433 source gate: SHORT ORDER SHOUT reserves the chrome band ---
// The canvas was CSS-sized min(100%, 960px) against the full viewport, so the
// drawn HUD band (SHORT ORDER / clock / ticket rail, canvas y 6-38) sat under
// the FEEDBACK pill and the WATCH pill at every window (#3688/#3916 doctrine).
// The wrap pads its top by the band and resize caps the box by the space below
// it (#4373 shape, Contra's #4377). Source pins + a computed mutant, no browser.
{
  const src = readFileSync(new URL('../src/games/ShortOrderShout/index.jsx', import.meta.url), 'utf8')
  ok(/paddingTop: 'calc\(6\.5rem \+ var\(--sat, 0px\)\)'/.test(src), 'SOS pads the stage top by the chrome band (+ notch)')
  ok(/const padTop = parseFloat\(getComputedStyle\(wrap\)\.paddingTop\) \|\| 0/.test(src), 'SOS resize reads the resolved top padding')
  ok(/const sw = Math\.min\(r\.width, 960, \(r\.height - padTop\) \* CANVAS_W \/ CANVAS_H\)/.test(src), 'SOS box is capped by the space below the band')
  ok(!/width: 'min\(100%, 960px\)'/.test(src), 'the canvas never returns to a bare viewport-width CSS size (#4433 collision)')
  const r = { width: 1280, height: 720 }
  const padTop = 104 // 6.5rem — clears WATCH (y56-100)
  const real = Math.floor(Math.min(r.width, 960, (r.height - padTop) * 320 / 224) * 224 / 320)
  const mutant = Math.floor(Math.min(r.width, 960) * 224 / 320)
  ok(mutant > real, `ignore-band mutant fills past the chip stack (mutant ${mutant} > real ${real}) — the bug`)
  ok(real <= r.height - padTop, `real canvas clears the chip stack (needed ${padTop}, got ${r.height - real})`)
}

// --- 23. #12069 portraitAnchor: the phone frame sinks onto its controls ---
// The bug: a 256x240 frame in a 390x844 portrait phone fit-centered, leaving
// ~240px dead black bands above AND below and floating untied from the pad /
// CTA row. The anchor law: sink to the bottom of the chrome band; landscape
// and too-short bands centre exactly as before.
{
  // attract phone: CTA band (72) clear under the frame -> frame sits on it
  const a = portraitAnchor(390, 844, 382, 358, { top: 128, bottom: 72 })
  ok(a.y === 414 && a.x === 4, `attract phone sinks onto the CTA band (got y=${a.y} x=${a.x}, want 414/4)`)
  // play phone: pad band published (--vcpad-h + 6) -> frame sits on the pad
  const b = portraitAnchor(390, 844, 382, 358, { top: 128, bottom: 206 })
  ok(b.y === 280, `play phone sinks onto the pad band (got y=${b.y}, want 280)`)
  // landscape: centre law unchanged (#10073 side pads, desktop)
  const c = portraitAnchor(844, 390, 352, 330, { top: 128, bottom: 6 })
  ok(c.y === 30 && c.x === 246, `landscape centres as before (got y=${c.y} x=${c.x}, want 30/246)`)
  // portrait but the band cannot hold the frame: centre, never crop
  const d = portraitAnchor(390, 500, 382, 358, { top: 128, bottom: 72 })
  ok(d.y === 71, `short band centres (got y=${d.y}, want 71)`)
  // no insets: sinks to the very bottom of the box
  const e = portraitAnchor(390, 844, 382, 358)
  ok(e.y === 486, `no insets -> bottom of box (got y=${e.y}, want 486)`)
  // the mutant that keeps the old centre law dies here (the #12069 bug)
  const centred = Math.max(0, (844 - 358) / 2)
  ok(centred !== a.y, `centre mutant (y=${centred}) != sink law (y=${a.y}) — the bug is caught`)
}

// --- 24. #12069 source gate: TETRIS wires the anchor, the CTA row and the
// pad-band watch together (any one strand left = the frame floats again) ---
{
  const src = readFileSync(new URL('../src/games/Tetris/index.jsx', import.meta.url), 'utf8')
  ok(/portraitAnchor\(r\.width, r\.height, W \* s, H \* s/.test(src), 'TETRIS resize anchors via portraitAnchor')
  ok(/setTapGeom\(\{ x: a\.x, y: a\.y, s, fh: H \* s \}\)/.test(src), 'TETRIS publishes the frame height through tapGeom.fh')
  ok(/top: tapGeom\.y \+ tapGeom\.fh \+ 10/.test(src), 'TETRIS attract CTA row rides the frame (tapGeom.fh), not a free 24% line')
  ok(/mo\.observe\(document\.documentElement, \{ attributes: true, attributeFilter: \['style'\] \}\)/.test(src), 'TETRIS re-anchors when --vcpad-h moves (MutationObserver)')
  ok(/const CHROME_BAND = 128/.test(src) && /top: 'calc\(4\.75rem \+ var\(--sat, 0px\)\)'/.test(src), 'CHROME_BAND (76+44+8) stays in step with the WATCH pill dock')
}

// --- Summary ---
const total = pass + fail
console.log(`fitcanvascheck: ${pass}/${total} pass, ${fail} fail`)
if (fail > 0) process.exit(1)
