#!/usr/bin/env node
// #6194 — the output-cap gate. Proves the three things the issue asks for:
//   1. a huge single line never reaches the lane's model: a 100 KB base64
//      line comes out as ONE short marker line (the done-when of #6194);
//   2. long lines are capped (…[N chars cut]) without splitting multibyte
//      chars, and normal output passes through byte-for-byte with no marker
//      and no disk write;
//   3. the FULL output is kept on disk under FORGE_OUTCAP_DIR and the marker
//      names the path — plus the lane wrappers (forge.sh / forge-qa.sh) are
//      wired to export the dir and point the prompt at the filter.
//
//   npm run outcapcheck

import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HERE = import.meta.dirname
const ROOT = join(HERE, '..')
const OUTCAP = join(HERE, 'lib', 'outcap.mjs')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

const WORK = join(tmpdir(), `outcapcheck-${process.pid}`)
mkdirSync(WORK, { recursive: true })
let seq = 0

// Run outcap on stdin in a fresh cap dir; returns stdout, status, cap files.
function run(input, extraEnv = {}) {
    const dir = join(WORK, `cap-${++seq}`)
    const r = spawnSync(process.execPath, [OUTCAP], {
        input,
        encoding: 'utf8',
        env: { ...process.env, FORGE_OUTCAP_DIR: dir, ...extraEnv },
    })
    const files = existsSync(dir) ? readdirSync(dir) : []
    return { out: r.stdout, status: r.status, dir, files }
}

// Run outcap in `-- cmd` mode.
function runCmd(args, extraEnv = {}) {
    const dir = join(WORK, `cap-${++seq}`)
    const r = spawnSync(process.execPath, [OUTCAP, '--', ...args], {
        encoding: 'utf8',
        env: { ...process.env, FORGE_OUTCAP_DIR: dir, ...extraEnv },
    })
    const files = existsSync(dir) ? readdirSync(dir) : []
    return { out: r.stdout, status: r.status, dir, files }
}

const b64 = (n) => randomBytes(Math.ceil((n * 3) / 4)).toString('base64').slice(0, n)

// 1. Pass-through: short output is untouched, no marker, no disk write.
{
    const r = run('hello\nworld\n')
    ok(r.out === 'hello\nworld\n', 'pass-through: short output byte-for-byte')
    ok(!r.out.includes('[outcap'), 'pass-through: no marker')
    ok(r.files.length === 0, 'pass-through: nothing written to disk')
}

// 2. Empty input.
{
    const r = run('')
    ok(r.out === '', 'empty: empty output')
    ok(r.files.length === 0, 'empty: nothing written to disk')
}

// 3. Cap boundary: exactly MAX untouched, MAX+1 capped with the exact count.
{
    const line2000 = 'a-b '.repeat(500) // 2000 chars, density < 0.95 -> cap path
    const r1 = run(line2000 + '\n')
    ok(r1.out === line2000 + '\n' && !r1.out.includes('[outcap'), 'cap: exactly 2000 chars untouched')
    ok(r1.files.length === 0, 'cap: exactly 2000 chars -> no disk write')
    const r2 = run(line2000 + 'x\n')
    ok(r2.out.includes('…[1 chars cut]'), 'cap: 2001 chars -> …[1 chars cut]')
    ok(r2.files.length === 1, 'cap: 2001 chars -> full copy on disk')
}

// 4. Cap count on a long prose line.
{
    const line = 'word '.repeat(500) // 2500 chars
    const r = run(line + '\n')
    const first = r.out.split('\n')[0]
    ok(first.endsWith('…[500 chars cut]'), 'cap: 2500-char line cut count exact')
    ok([...first].length <= 2017, 'cap: capped line length <= MAX + marker')
}

// 5. DONE-WHEN (#6194): a 100 KB base64 line shows up as one short marker.
{
    const big = b64(102400)
    const r = run(big + '\n')
    const lines = r.out.split('\n').filter((l) => l !== '')
    ok(lines.length === 2, 'done-when: exactly one marker line + one path line reach context')
    ok(lines[0].length < 100 && /dropped 102400-char base64/.test(lines[0]), 'done-when: marker is short and names the drop')
    ok(!r.out.includes(big.slice(0, 60)) && !r.out.includes(big.slice(-60)), 'done-when: no base64 content in context')
    ok(r.files.length === 1, 'done-when: full copy on disk')
    if (r.files.length === 1) {
        const full = readFileSync(join(r.dir, r.files[0]), 'utf8')
        ok(full === big + '\n', 'done-when: disk copy is the FULL original')
        ok(r.out.includes(r.files[0]), 'done-when: marker names the disk path')
    }
}

// 6. Base64 threshold: 499 kept, 500 dropped.
{
    const kept = run('A'.repeat(499) + '\n')
    ok(kept.out === 'A'.repeat(499) + '\n' && kept.files.length === 0, 'b64: 499 chars kept')
    const dropped = run('A'.repeat(500) + '\n')
    ok(dropped.out.includes('dropped 500-char'), 'b64: 500 chars dropped')
}

// 7. Mixed input: normal lines survive around the markers.
{
    const mid = b64(600)
    const r = run(`a\n${mid}\nb\n`)
    const lines = r.out.split('\n')
    ok(lines[0] === 'a' && lines[2] === 'b', 'mixed: normal lines intact around markers')
    ok(/dropped 600-char/.test(lines[1]), 'mixed: base64 line marked')
}

// 8. Multibyte: cap never splits a code point (é = 2 UTF-16 units).
{
    const r = run('é'.repeat(2500) + '\n')
    ok(!r.out.includes('\uFFFD'), 'utf8: no replacement char')
    ok(Buffer.from(r.out, 'utf8').toString('utf8') === r.out, 'utf8: round-trips cleanly')
    ok(r.out.includes('…[500 chars cut]'), 'utf8: cut counted in code points')
}

// 9. Astral plane: 𝄞 = 2 UTF-16 units, cap keeps whole code points.
{
    const r = run('𝄞'.repeat(2500) + '\n')
    ok(Buffer.from(r.out, 'utf8').toString('utf8') === r.out, 'astral: no lone surrogate')
    ok(r.out.startsWith('𝄞'.repeat(2000)), 'astral: 2000 whole code points kept')
}

// 10. CRLF preserved through the cap.
{
    const r = run('first\r\n' + 'word '.repeat(600) + '\r\n')
    ok(r.out.startsWith('first\r\n'), 'crlf: first line kept')
    ok(/…\[\d+ chars cut\]\r\n/.test(r.out), 'crlf: cap marker before the \\r\\n')
}

// 11. No trailing newline: capped, marker appended.
{
    const r = run('word '.repeat(600))
    ok(/\n\[outcap:/.test(r.out) && r.out.includes('…[1000 chars cut]'), 'no-newline: cap + marker still applied')
}

// 12. `-- cmd` mode: stdout+stderr filtered, exit code propagates.
{
    const r = runCmd([process.execPath, '-e', `console.log(${JSON.stringify('B'.repeat(100000))})`])
    ok(r.status === 0, 'cmd: exit 0 propagates')
    const lines = r.out.split('\n').filter((l) => l !== '')
    ok(lines.length === 2 && lines[0].length < 100, 'cmd: 100KB stdout line -> one short marker')
    ok(r.files.length === 1 && readFileSync(join(r.dir, r.files[0]), 'utf8') === 'B'.repeat(100000) + '\n',
        'cmd: full stdout on disk')
}
{
    const r = runCmd([process.execPath, '-e', `console.error(${JSON.stringify('E'.repeat(600))}); process.exit(2)`])
    ok(r.status === 2, 'cmd: failing exit code propagates')
    ok(/dropped 600-char/.test(r.out), 'cmd: stderr filtered too')
}
{
    const r = runCmd([process.execPath, '-e', "console.log('short')"])
    ok(r.out === 'short\n' && r.files.length === 0, 'cmd: short output passes through')
}

// 13. Env overrides.
{
    const r = run('abcdefghij klmno\n', { OUTCAP_MAX: '10' })
    ok(r.out.startsWith('abcdefghij…[6 chars cut]'), 'env: OUTCAP_MAX override caps at 10')
}

// 14. Wiring pins: default dir, and both lane wrappers point at the filter.
{
    const src = readFileSync(OUTCAP, 'utf8')
    ok(src.includes("'/tmp/forge/outcap'"), 'pin: default dir is /tmp/forge/outcap')
    for (const f of ['scripts/forge.sh', 'scripts/forge-qa.sh']) {
        const s = readFileSync(join(ROOT, f), 'utf8')
        ok(s.includes('FORGE_OUTCAP_DIR') && s.includes('outcap.mjs'), `pin: ${f} wires the output cap`)
    }
}

rmSync(WORK, { recursive: true, force: true })

console.log(`outcapcheck: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log(`  FAIL  ${f}`)
process.exit(fails.length ? 1 : 0)
