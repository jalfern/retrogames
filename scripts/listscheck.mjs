// LISTSCHECK — the two lists stay organized and everything stays reachable (#2281).
//
//   npm run listscheck
//
// Static, no browser, ~1 s, in the static gate. The bug: the games list and
// the demos index had grown past scanning — a new entry joined a flat pile
// (games) or the bottom (demos) with nothing proving it landed somewhere
// sensible or that anything stayed reachable. Three layers against the real
// code, same trick as builtbycheck (bundle the app's own modules with the
// esbuild Vite already ships; stub the heavy game components):
//
//   A. the registry — every entry (hidden ones too) carries a genre from the
//      closed vocabulary, and paths stay unique.
//   B. the rendered menu — every visible card renders exactly once, under a
//      genre group that agrees with the registry, and inside each builder
//      section each genre is one contiguous run (a new game lands in its
//      group, not on a flat pile).
//   C. the demos index — every public/demos/*.html has exactly one card and
//      one DEMO_INDEX entry and vice versa (reachability, both directions),
//      every card sits under a group header, and the body's anchors balance.

import { build } from 'esbuild'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

// The closed genre vocabulary — GamesList.jsx renders one group per key.
// Duplicated on purpose: a check that reads the code it checks proves
// nothing (builtbycheck's BUILT list works the same way).
const GENRES = ['platform', 'shooter', 'action', 'puzzle', 'racing', 'adventure', 'sim']

const STUB = join(root, 'node_modules', '.listscheck-stub.cjs')
writeFileSync(STUB, `module.exports = new Proxy({}, { get: (t, p) => p === 'default' ? () => null : () => null })\n`)

async function bundle(entrySrc, outfile) {
  const src = join(root, 'node_modules', outfile + '.src.jsx')
  writeFileSync(src, entrySrc)
  const out = join(root, 'node_modules', outfile)
  await build({
    entryPoints: [src],
    absWorkingDir: root,
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
    logLevel: 'silent',
    plugins: [{
      name: 'stub-games',
      setup(b) {
        b.onResolve({ filter: /(^|\.\.\/)games\// }, () => ({ path: STUB, external: false }))
        b.onResolve({ filter: /^\.\/games\// }, () => ({ path: STUB, external: false }))
      },
    }],
  })
  return pathToFileURL(out).href
}

// --- layer A: the registry ---------------------------------------------
const A = await bundle(`
import { GAMES } from ${JSON.stringify(join(root, 'src', 'config', 'games.js'))}
export { GAMES }
`, '.listscheck-A.mjs')
const { GAMES } = await import(A)

ok(Array.isArray(GAMES) && GAMES.length > 0, `GAMES imported (${GAMES && GAMES.length} entries)`)
const seenPaths = new Set()
for (const g of GAMES) {
  ok(!seenPaths.has(g.path), `${g.path}: unique path`)
  seenPaths.add(g.path)
  ok(GENRES.includes(g.genre), `${g.path}: genre '${g.genre}' is one of ${GENRES.join('/')}`)
}

// --- layer B: the rendered menu ----------------------------------------
const B = await bundle(`
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import GamesList from ${JSON.stringify(join(root, 'src', 'components', 'GamesList.jsx'))}
import { GAMES } from ${JSON.stringify(join(root, 'src', 'config', 'games.js'))}
export const html = () => renderToStaticMarkup(<MemoryRouter><GamesList /></MemoryRouter>)
export { GAMES }
`, '.listscheck-B.mjs')
const { html, GAMES: GAMES2 } = await import(B)
const page = html()

const visible = GAMES2.filter((g) => !g.hidden)
const cards = page.match(/<a[^>]*href="[^"]+"[^>]*>/g) || []
const gameCards = cards.filter((c) => visible.some((g) => c.includes(`href="${g.path}"`)))
ok(gameCards.length === visible.length, `rendered ${gameCards.length} game cards for ${visible.length} visible entries`)

// per-card: exactly one data-genre, agreeing with the registry
for (const g of visible) {
  const card = gameCards.find((c) => c.includes(`href="${g.path}"`))
  if (!card) { ok(false, `${g.path}: card missing from the rendered menu`); continue }
  const genres = card.match(/data-genre="([^"]+)"/g) || []
  ok(genres.length === 1, `${g.path}: card renders ${genres.length} genre tag(s), expected 1`)
  ok(genres[0] === `data-genre="${g.genre}"`, `${g.path}: card group '${genres[0]}' (the registry says '${g.genre}')`)
}

// per section: each genre is one contiguous run of cards — a new game lands
// inside its genre group instead of joining a flat builder pile
const sectionOf = {}
let current = null
for (const m of page.matchAll(/data-section="(\w+)"|data-genre="([\w]+)"/g)) {
  if (m[1]) { current = m[1]; sectionOf[current] = sectionOf[current] || [] }
  else if (current) sectionOf[current].push(m[2])
}
for (const [sec, seq] of Object.entries(sectionOf)) {
  const runs = []
  for (const genre of seq) {
    if (runs.length && runs[runs.length - 1][0] !== genre) runs.push([genre, 0])
    if (!runs.length) runs.push([genre, 0])
    runs[runs.length - 1][1]++
  }
  const genres = new Set(seq)
  ok(runs.length === genres.size, `section '${sec}': ${runs.length} genre runs for ${genres.size} genres — cards of one genre must sit together`)
}

// --- layer C: the demos index -------------------------------------------
const demoDir = join(root, 'public', 'demos')
const files = readdirSync(demoDir).filter((f) => f.endsWith('.html') && f !== 'index.html')
  .map((f) => f.replace(/\.html$/, '')).sort()
const idxHtml = readFileSync(join(demoDir, 'index.html'), 'utf8')

const cardIds = [...idxHtml.matchAll(/<a class="card" id="([\w-]+)"/g)].map((m) => m[1])
ok(new Set(cardIds).size === cardIds.length, `index: ${cardIds.length} cards, no duplicate ids`)
const fileSet = new Set(files)
const cardSet = new Set(cardIds)
ok(files.every((f) => cardSet.has(f)), `index: every demo file has a card (missing: ${files.filter((f) => !cardSet.has(f)).join(',') || 'none'})`)
ok(cardIds.every((id) => fileSet.has(id)), `index: every card has a demo file (orphans: ${cardIds.filter((id) => !fileSet.has(id)).join(',') || 'none'})`)

const idxBlock = idxHtml.match(/window\.DEMO_INDEX = \{([\s\S]*?)\n\]\};/)
ok(!!idxBlock, 'index: DEMO_INDEX block found')
if (idxBlock) {
  const idxIds = [...idxBlock[1].matchAll(/\{ el: '([\w-]+)'/g)].map((m) => m[1])
  ok(new Set(idxIds).size === idxIds.length, `index: DEMO_INDEX has no duplicate entries`)
  ok(idxIds.length === cardIds.length && idxIds.every((id) => cardSet.has(id)) && cardIds.every((id) => idxIds.includes(id)),
    `index: DEMO_INDEX ↔ cards bijection (${idxIds.length} entries, ${cardIds.length} cards)`)
}

// every card sits under a group header (theme, model-test round, or Christmas)
// — a new demo lands in a group instead of trailing the page unnamed
const region = idxHtml.slice(idxHtml.indexOf('<div class="rule"></div>'), idxHtml.indexOf('<p class="more">'))
let headered = 0, orphan = 0
let pos = 0
const tok = /<p class="(grouplabel|xmasgroup|themegroup)">|<a class="card" id="([\w-]+)"/g
let m
while ((m = tok.exec(region))) {
  if (m[1]) { headered++ } else { if (headered === 0) orphan++ }
}
ok(orphan === 0, `index: every card is under a group header (${orphan} orphaned)`)
ok(headered >= 11, `index: ${headered} group headers (today 15: 7 theme + 4 round + 4 Christmas)`)

// the body's anchors balance — a stray close tag is how the last one slipped in
const opens = (idxHtml.match(/<a[\s>]/g) || []).length
const closes = (idxHtml.match(/<\/a>/g) || []).length
ok(opens === closes, `index: ${opens} <a> opens vs ${closes} </a> closes`)

console.log(`listscheck: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log(`  FAIL  ${f}`)
process.exit(fails.length ? 1 : 0)
