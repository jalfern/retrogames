#!/usr/bin/env node
// #7792 — the mute gate. Test browsers must not play sound out loud on the
// machine that runs them (Jon's Studio output was muted as a stopgap). Two
// halves, both browser-free:
//   1. contract: chromeboot's MUTE_ARGS mutes by default and opts out via
//      SHOT_AUDIO=1, and BOTH launchers (launchChrome and
//      launchPersistentChrome) apply it — asserted at the source level;
//   2. scan: every `.launch(` / `.launchPersistentContext(` / `.launchServer(`
//      call site under scripts/ must carry a literal '--mute-audio' in its
//      call span — or in a same-file one-line helper the span calls (e.g.
//      padfitcheck's launchOpts). The literal must be visible in source so a
//      launch path can never quietly reach the machine unmuted through deep
//      indirection.
//      webkit launch sites are excluded from the literal scan (--mute-audio is
//      a Chrome flag) but REQUIRED to be wrapped in quietBrowser() — the
//      page-level muter in lib/quietbrowser.mjs — so a bare webkit.launch()
//      is a FAIL, not an info.
//
//   npm run mutecheck

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const HERE = import.meta.dirname
const SELF = 'mutecheck.mjs'
const BOOT = join('lib', 'chromeboot.mjs')

let pass = 0
const fails = []
const infos = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

// ---- 1. contract: MUTE_ARGS behaviour --------------------------------------
// MUTE_ARGS is evaluated when chromeboot is imported, so each env variant gets
// a fresh module instance (query-string cache bust). chromeboot's top level
// imports only node: builtins — no browser is needed to import it.
const BOOT_URL = new URL(`./${BOOT}`, import.meta.url).href
let mutetag = 0
async function muteArgsFor(env) {
    const saved = process.env.SHOT_AUDIO
    if (env === undefined) delete process.env.SHOT_AUDIO
    else process.env.SHOT_AUDIO = env
    try {
        return (await import(`${BOOT_URL}?mutecheck=${++mutetag}`)).MUTE_ARGS
    } finally {
        if (saved === undefined) delete process.env.SHOT_AUDIO
        else process.env.SHOT_AUDIO = saved
    }
}
ok((await muteArgsFor(undefined)).includes('--mute-audio'), 'MUTE_ARGS defaults to muted')
ok(!(await muteArgsFor('1')).includes('--mute-audio'), 'SHOT_AUDIO=1 opts out')
ok((await muteArgsFor('0')).includes('--mute-audio'), 'SHOT_AUDIO=0 stays muted')
ok((await muteArgsFor('')).includes('--mute-audio'), 'SHOT_AUDIO="" stays muted')
ok((await muteArgsFor(undefined)).includes('--mute-audio'), 'env restored after the variants')

// ---- 2. contract: chromeboot wires MUTE_ARGS into both launchers ------------
const boot = readFileSync(join(HERE, BOOT), 'utf8')
ok((boot.match(/\.\.\.MUTE_ARGS/g) || []).length === 2,
    'chromeboot: both launchers apply ...MUTE_ARGS')
ok(/export const MUTE_ARGS/.test(boot), 'chromeboot: MUTE_ARGS is exported (pinnable)')
ok(/SHOT_AUDIO === '1'/.test(boot), "chromeboot: SHOT_AUDIO=1 is the documented opt-out")

// ---- 2b. contract: the webkit page-muter -----------------------------------
const QB = join('lib', 'quietbrowser.mjs')
const qb = readFileSync(join(HERE, QB), 'utf8')
ok(/export function quietBrowser\(/.test(qb), 'quietbrowser: quietBrowser() is exported')
ok(/export const PAGE_MUTE/.test(qb), 'quietbrowser: PAGE_MUTE init script is exported')
ok(qb.includes('SHOT_AUDIO'), 'quietbrowser: honours the SHOT_AUDIO=1 opt-out')

// ---- 3. scan: no unmuted launch path under scripts/ ------------------------
// Built from parts so this file's own scanner pattern is not a match target
// (the file is excluded from the walk anyway — belt and braces).
const LAUNCH_RE = new RegExp('\\.launch(?:PersistentContext|Server)?\\(', 'g')

// Paren-match from an opening '(' — quote-aware so a '(' inside a string
// argument cannot desync the span. Template-literal ${} nesting is not
// modelled; no launch site in scripts/ uses one inside its args.
function matchParen(src, openIdx) {
    let depth = 0
    let quote = null
    for (let i = openIdx; i < src.length; i++) {
        const c = src[i]
        if (quote) {
            if (c === '\\') { i++; continue }
            if (c === quote) quote = null
            continue
        }
        if (c === "'" || c === '"' || c === '`') { quote = c; continue }
        if (c === '(') depth++
        else if (c === ')') { depth--; if (depth === 0) return i }
    }
    return -1
}

function walk(dir, out = []) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name === '.git') continue
        const p = join(dir, e.name)
        if (e.isDirectory()) walk(p, out)
        else if (/\.(mjs|js)$/.test(e.name)) out.push(p)
    }
    return out
}

let scanned = 0
for (const file of walk(HERE).sort()) {
    const rel = file.slice(HERE.length + 1)
    if (rel === SELF || rel === BOOT) continue // chromeboot proven in part 2
    const src = readFileSync(file, 'utf8')
    LAUNCH_RE.lastIndex = 0
    let m
    while ((m = LAUNCH_RE.exec(src))) {
        scanned++
        const line = src.slice(0, m.index).split('\n').length
        const head = src.slice(0, m.index)
        const recv = (/([A-Za-z_$][\w$]*)\s*$/.exec(head) || [, '?'])[1]
        if (recv === 'webkit') {
            // No --mute-audio flag exists for webkit; the page-level muter is the
            // guarantee instead. Require the wrap on the same line — a bare
            // webkit.launch() here would play sound and must not pass as info.
            const ls = src.lastIndexOf('\n', m.index) + 1
            let le = src.indexOf('\n', m.index)
            if (le === -1) le = src.length
            if (src.slice(ls, le).includes('quietBrowser(')) {
                infos.push(`${rel}:${line} webkit launch — muted by quietBrowser() page-level muter`)
            } else {
                ok(false, `${rel}:${line} webkit.launch() is not wrapped in quietBrowser() — webkit pages would play sound`)
            }
            continue
        }
        const open = m.index + m[0].length - 1
        const close = matchParen(src, open)
        const span = close === -1 ? '' : src.slice(m.index, close + 1)
        let muted = span.includes('--mute-audio')
        if (!muted) {
            // One level of same-file helper resolution: a one-line
            // `const NAME = …` that the span calls may carry the literal.
            const lines = src.split('\n')
            for (const hm of span.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) {
                const def = lines.find((l) => new RegExp(`\\b(?:const|let|var|function)\\s+${hm[1]}\\b`).test(l))
                if (def && def.includes('--mute-audio')) { muted = true; break }
            }
        }
        ok(muted,
            `${rel}:${line} ${recv}.launch() has no '--mute-audio' in its call span (or a same-file one-line helper)`)
    }
}
ok(scanned >= 20, `scan found ${scanned} launch sites — expected the full set (>=20); did the walk break?`)

for (const i of infos) console.log(`INFO  ${i}`)
for (const f of fails) console.log(`FAIL  ${f}`)
if (fails.length) {
    console.log(`MUTECHECK red — ${fails.length} failed, ${pass} passed`)
    process.exit(1)
}
console.log(`MUTECHECK green — ${pass} passed, ${scanned} launch sites scanned, ${infos.length} webkit sites covered by quietbrowser()`)