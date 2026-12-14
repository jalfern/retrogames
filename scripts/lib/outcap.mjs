#!/usr/bin/env node
// #6194 — the output cap for lane command output (AGENTS rule 9, enforced by
// the harness instead of each lane's discipline). On 2026-12-10 builder c and
// d each pulled a whole base64-encoded art.js into context several times via
// an error message (#6191): one 100 KB line is a whole session's budget.
//
// What it does:
//   - single lines longer than OUTCAP_MAX chars (default 2000) are capped and
//     marked  …[N chars cut]
//   - lines that are mostly base64/minified (>= OUTCAP_B64 chars, default 500,
//     of [A-Za-z0-9+/=] at >= 95% density — the issue's ^[A-Za-z0-9+/=]{500,}$
//     shape, widened to "mostly") are dropped to ONE short marker line
//   - the FULL, untouched output is kept on disk under FORGE_OUTCAP_DIR
//     (default /tmp/forge/outcap) — only when something was actually cut or
//     dropped — and the final marker line names the path, so the lane can go
//     get the real bytes when it really needs them.
//
// Usage:
//   cmd | scripts/lib/outcap.mjs              # filter stdin
//   scripts/lib/outcap.mjs -- cmd args...     # run cmd, filter its stdout+stderr
//
// Nothing is modified when nothing needed capping: short output passes through
// byte-for-byte with no marker and no disk write. Input is buffered in memory
// (lane command output is bounded in practice; the 100 KB case is the point).
// Exit code: 0 in stdin mode; the child's code in `-- cmd` mode.

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { StringDecoder } from 'node:string_decoder'

const MAX = Number(process.env.OUTCAP_MAX || 2000)
const B64_MIN = Number(process.env.OUTCAP_B64 || 500)
const DIR = process.env.FORGE_OUTCAP_DIR || '/tmp/forge/outcap'
const B64_CLASS = /[A-Za-z0-9+/=]/

// A line is "mostly base64/minified" when it is long enough and >= 95% of its
// chars are base64-alphabet. Pure base64 (the issue's regex) is density 1.0;
// a trailing \r or stray space still qualifies. Prose never does (spaces and
// punctuation alone hold it under 95%).
function isMostlyBase64(line) {
    const t = line.replace(/\s+$/, '')
    if (t.length < B64_MIN) return false
    let n = 0
    for (const ch of t) if (B64_CLASS.test(ch)) n++
    return n / t.length >= 0.95
}

// Cap by CODE POINTS so multibyte/astral chars are never split in half.
function capLine(line) {
    const chars = [...line]
    if (chars.length <= MAX) return null
    const cut = chars.length - MAX
    return chars.slice(0, MAX).join('') + `…[${cut} chars cut]`
}

// One filter instance: feed lines (without their \n), get filtered lines back.
function makeFilter() {
    const out = []
    let capped = 0
    let dropped = 0
    let chars = 0
    let bytes = 0
    return {
        line(raw) {
            // Preserve the original line ending (\r\n stays \r\n).
            const cr = raw.endsWith('\r')
            const body = cr ? raw.slice(0, -1) : raw
            chars++
            bytes += Buffer.byteLength(raw, 'utf8') + 1
            let handled
            if (isMostlyBase64(body)) {
                dropped++
                handled = `…[outcap: dropped ${[...body].length}-char base64/minified line]`
            } else {
                const cut = capLine(body)
                if (cut !== null) { capped++; handled = cut } else handled = body
            }
            out.push(handled + (cr ? '\r' : ''))
        },
        finish() {
            return { text: out.join('\n'), capped, dropped, chars, bytes, changed: capped + dropped > 0 }
        },
    }
}

function saveFull(text) {
    mkdirSync(DIR, { recursive: true })
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')
    let path = join(DIR, `${stamp}-${process.pid}.log`)
    let n = 1
    while (existsSync(path)) { path = join(DIR, `${stamp}-${process.pid}.${n}.log`); n++ }
    writeFileSync(path, text)
    return path
}

// Feed a complete string through the filter; on change, save the FULL original
// and append the marker line that names the disk path.
function filterText(input) {
    if (input === '') return { text: '', changed: false }
    const endsNl = input.endsWith('\n')
    const body = endsNl ? input.slice(0, -1) : input
    const f = makeFilter()
    for (const p of body.split('\n')) f.line(p)
    const r = f.finish()
    if (!r.changed) return { text: input, changed: false }
    let text = r.text + (endsNl ? '\n' : '')
    let path
    try {
        path = saveFull(input)
    } catch {
        // Disk trouble must never eat the lane's output: ship the capped text
        // with a note instead of failing.
        return { text: text + '\n[outcap: full output NOT saved — ' + DIR + ' unwritable]', changed: true }
    }
    return {
        text: text + `\n[outcap: ${r.capped} line(s) capped, ${r.dropped} base64 line(s) dropped; full ${r.chars} lines / ${r.bytes} bytes → ${path}]`,
        changed: true,
        path,
    }
}

async function main() {
    const argv = process.argv.slice(2)
    if (argv[0] === '-h' || argv[0] === '--help') {
        console.log('usage: cmd | outcap.mjs   |   outcap.mjs -- cmd args...')
        return 0
    }

    if (argv[0] === '--') {
        const cmd = argv[1]
        if (!cmd) { console.error('outcap: -- needs a command'); return 2 }
        return await new Promise((resolve) => {
            const child = spawn(cmd, argv.slice(2), { stdio: ['ignore', 'pipe', 'pipe'] })
            // StringDecoder buffers incomplete multibyte sequences across
            // chunk boundaries; filter the full raw stream at close.
            const dec = new StringDecoder('utf8')
            let raw = ''
            const onData = (chunk) => { raw += dec.write(chunk) }
            child.stdout.on('data', onData)
            child.stderr.on('data', onData)
            let spawnError = false
            child.on('error', () => { spawnError = true })
            child.on('close', (codeOrSignal) => {
                raw += dec.end()
                const r = filterText(raw)
                process.stdout.write(r.text)
                if (spawnError) { resolve(127); return }
                resolve(typeof codeOrSignal === 'number' ? codeOrSignal : 0)
            })
        })
    }

    // stdin mode
    const dec = new StringDecoder('utf8')
    let input = ''
    for await (const chunk of process.stdin) input += dec.write(chunk)
    input += dec.end()
    const r = filterText(input)
    process.stdout.write(r.text)
    return 0
}

main().then((code) => { process.exitCode = code }).catch((e) => {
    console.error('outcap: ' + (e && e.message ? e.message : e))
    process.exitCode = 1
})
