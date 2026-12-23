// Contact sheet — the sameness test (#7548 Rule 3, docs/ART.md).
//
// Screenshots a list of games from the dev server a few seconds into play and
// writes them into ONE contact-sheet image, so a lane (and later the critic)
// looks at a game beside its neighbours, not alone: "shown next to screenshots
// of our other games, could a stranger tell this one apart at a glance?" If
// not, that is the top gap, ahead of any detail polish.
//
// Usage:
//   npm run contactsheet [-- --games a,b,c] [--out scripts/.shots/sheet.png]
//                        [--play 2500] [--cols 5] [--w 640] [--h 480]
//                        [--url-base http://localhost:5174] [--channel chrome]
//
//   --games    comma-separated registry slugs (default: the 15 built 2026-12-14, #7548)
//   --play     ms of real play after the start keypress (default 2500)
//   --out      output PNG (default scripts/.shots/contactsheet.png — gitignored)
//   --w/--h    cell size in CSS px at device scale 1; capped at 1280x720 (AGENTS rule 9)
//
// Prereqs: a running `npm run dev` (base url from DEV_PORT, default 5173),
// Google Chrome (lib/chromeboot.mjs ladder). No reference footage or screenshots
// of commercial games in this repo, ever: it is public.

import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { launchChrome } from './lib/chromeboot.mjs'

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d }

// The 15 games built 2026-12-14 (#7548) — Jon's sameness-test subjects.
const THE_15 = [
  'weakness-wheel', 'capsule-chain', 'whip-candle', 'blue-blur', 'era-hop',
  'smiley-wall', 'big-loop', 'save-the-families', 'lean-machine', 'armor-optional',
  'crater-hop', 'sandstorm-sortie', 'toybox-gp', 'chain-reaction', 'autobattle',
]

const picked = opt('--games', '').split(',').map(s => s.trim()).filter(Boolean)
const list = picked.length ? picked : THE_15
const base = opt('--url-base', `http://localhost:${process.env.DEV_PORT || 5173}`)
const playMs = +opt('--play', 2500)
const cols = Math.max(1, +opt('--cols', 5))
const cw = Math.min(+opt('--w', 640), 1280)
const ch = Math.min(+opt('--h', 480), 720)
const channel = opt('--channel', process.env.SHOT_CHANNEL || 'chrome')
let out = opt('--out', 'scripts/.shots/contactsheet.png')
if (!/\.(png|jpe?g)$/i.test(out)) out += '.png'
out = resolve(process.cwd(), out)
mkdirSync(dirname(out), { recursive: true })

// Registry labels for the captions — text-parse, because games.js pulls in JSX
// and node cannot import it. The entry's own `label:` sits at exactly 8 spaces
// (pad button labels are inline or nested deeper), so match per entry window:
// from one `path:` to the next — never the first `label:` anywhere after it.
function registryLabels() {
  const map = new Map()
  try {
    const src = readFileSync(resolve(process.cwd(), 'src/config/games.js'), 'utf8')
    const re = /\n {8}path: '\/([^']+)'/g
    const starts = []
    let m
    while ((m = re.exec(src))) starts.push({ slug: m[1], at: m.index })
    for (let i = 0; i < starts.length; i++) {
      const end = i + 1 < starts.length ? starts[i + 1].at : src.length
      const lm = src.slice(starts[i].at, end).match(/\n {8}label: '([^']+)'/)
      if (lm) map.set(starts[i].slug, lm[1])
    }
  } catch { /* no registry — captions fall back to slugs */ }
  return map
}

let browser
try {
  browser = await launchChrome({ channel })
} catch (e) {
  console.error(`Could not launch browser (channel="${channel}", and every fallback).`)
  console.error(e.message)
  process.exit(1)
}

const labels = registryLabels()
const page = await browser.newPage({ viewport: { width: cw, height: ch }, deviceScaleFactor: 1 })
let pageErr = null
page.on('pageerror', e => { if (!pageErr) pageErr = String(e.message).split('\n')[0].slice(0, 70) })

const cells = []
for (const slug of list) {
  pageErr = null
  let note = ''
  try {
    await page.goto(`${base}/retrogames/${slug}`, { waitUntil: 'load' })
    await page.waitForTimeout(500)
    // Out of attract: any key or tap starts — but ArrowRight is the COURSE
    // SELECTOR key on selector games (HD #794, ToyboxGP picker), and those
    // return before the start path, so the sheet captured their attract screens
    // as "play" frames. Enter is the neutral key: confirm on the pickers, a
    // plain start everywhere else.
    await page.keyboard.press('Enter')
    await page.waitForTimeout(playMs)
    const buf = await page.screenshot()
    cells.push({ slug, label: labels.get(slug) || slug.toUpperCase(), buf, note: pageErr ? `pageerror: ${pageErr}` : '' })
    console.log(`${slug}: ok${pageErr ? ` (pageerror: ${pageErr})` : ''}`)
  } catch (e) {
    note = String(e.message).split('\n')[0].slice(0, 70)
    cells.push({ slug, label: labels.get(slug) || slug.toUpperCase(), buf: null, note: `FAILED: ${note}` })
    console.log(`${slug}: FAILED ${note}`)
  }
}
await browser.close()

// Compose the sheet in a second page: grid of cells + captions. Data URLs, so
// the composer needs no file access and no server.
const rows = Math.ceil(cells.length / cols)
const labelH = 34
const pad = 10
const sheetW = cols * (cw + pad) + pad
const sheetH = rows * (ch + labelH + pad) + pad
const parts = [`<!doctype html><meta charset="utf-8"><style>
  body{margin:0;background:#111;font-family:ui-monospace,Menlo,monospace}
  .grid{display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:${pad}px;padding:${pad}px}
  figure{margin:0}
  img,.ph{display:block;width:${cw}px;height:${ch}px}
  img{object-fit:cover;background:#000}
  .ph{background:#2a0d0d}
  figcaption{color:#eee;font-size:13px;line-height:${labelH}px;text-align:center;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .bad{color:#ff8080}
</style><div class="grid">`]
for (const c of cells) {
  const body = c.buf
    ? `<img src="data:image/png;base64,${c.buf.toString('base64')}" alt="${c.slug}">`
    : '<div class="ph"></div>'
  parts.push(`<figure>${body}<figcaption class="${c.note ? 'bad' : ''}">${c.label}${c.note ? ` — ${c.note}` : ''}</figcaption></figure>`)
}
parts.push('</div>')
const htmlFile = join(tmpdir(), `contactsheet-${Date.now()}.html`)
writeFileSync(htmlFile, parts.join('\n'))

const composer = await launchChrome({ channel })
const sheet = await composer.newPage({ viewport: { width: sheetW, height: sheetH }, deviceScaleFactor: 1 })
await sheet.goto(`file://${htmlFile}`, { waitUntil: 'load' })
await sheet.waitForTimeout(400) // let the data-URL images paint
await sheet.screenshot({ path: out, fullPage: true })
await composer.close()

const failed = cells.filter(c => c.note).length
console.log(`wrote ${out} — ${cells.length} cells (${cols}x${rows}, ${sheetW}x${sheetH})${failed ? `, ${failed} flagged` : ''}`)
process.exit(failed === cells.length ? 1 : 0)