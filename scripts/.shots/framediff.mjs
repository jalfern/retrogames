// one-off: where do two recording frames differ? (QA #7780 diagnosis)
// usage: node scripts/.shots/framediff.mjs <dirA/run-x-cam> <dirB/run-x-cam> [thr]
//        node scripts/.shots/framediff.mjs --batch <dirA> <dirB> [thr]
// Pure Node: decodes both PNGs (8-bit, non-interlaced — what canvas
// toDataURL emits) with node:zlib and reports maxD (max per-channel
// deviation 0-255), the deviation histogram and diffPx over thr + bbox.
// No browser: the single-process headless shell dies between page loads
// on these nodes (#7780), and a data-URL decode of a 2.7 MB frame never
// survived one evaluate either — a decoder in Node is the stable probe.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

const decodePNG = (path) => {
    const buf = readFileSync(path)
    if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a png')
    let off = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0
    const idat = []
    while (off < buf.length) {
        const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8)
        const data = buf.subarray(off + 8, off + 8 + len)
        if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; interlace = data[12] }
        else if (type === 'IDAT') idat.push(data)
        else if (type === 'IEND') break
        off += 12 + len
    }
    if (depth !== 8 || interlace !== 0 || (ctype !== 6 && ctype !== 2)) throw new Error(`unsupported png (depth=${depth} ctype=${ctype} interlace=${interlace})`)
    const ch = ctype === 6 ? 4 : 3
    const raw = inflateSync(Buffer.concat(idat))
    const stride = w * ch
    const out = Buffer.alloc(h * stride)
    let prev = Buffer.alloc(stride)
    let p = 0
    for (let y = 0; y < h; y++) {
        const f = raw[p++]
        const line = raw.subarray(p, p + stride); p += stride
        const cur = out.subarray(y * stride, (y + 1) * stride)
        for (let x = 0; x < stride; x++) {
            const a = x >= ch ? cur[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0
            let v = line[x]
            if (f === 1) v += a
            else if (f === 2) v += b
            else if (f === 3) v += (a + b) >> 1
            else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
            cur[x] = v & 255
        }
        prev = cur
    }
    return { w, h, ch, data: out }
}

const compare = (pa, pb, thr) => {
    const A = decodePNG(pa), B = decodePNG(pb)
    if (A.w !== B.w || A.h !== B.h || A.ch !== B.ch) return { sizeMismatch: [A.w, A.h, A.ch, B.w, B.h, B.ch] }
    let n = 0, minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, maxD = 0
    const hist = {}
    for (let i = 0; i < A.data.length; i += A.ch) {
        const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
        if (d > maxD) maxD = d
        if (d > 0) hist[d] = (hist[d] || 0) + 1
        if (d > thr) {
            n++; const px = (i / A.ch) % A.w, py = Math.floor(i / A.ch / A.w)
            if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py
        }
    }
    return { w: A.w, h: A.h, diffPx: n, pct: +(100 * n / (A.w * A.h)).toFixed(3), box: n ? [minX, minY, maxX, maxY] : null, maxD, hist }
}

const args = process.argv.slice(2)
const batch = args[0] === '--batch'
const [pa, pb, thrArg] = batch ? args.slice(1, 4) : args
const THR = thrArg ? +thrArg : 8
const pairs = []
if (batch) {
    for (const d of readdirSync(pa).filter((x) => x.startsWith('run-')).sort()) {
        for (const f of readdirSync(join(pa, d)).filter((x) => x.startsWith('frame-')).sort()) pairs.push([join(pa, d, f), join(pb, d, f), `${d}/${f}`])
        pairs.push([join(pa, d, 'sheet.png'), join(pb, d, 'sheet.png'), `${d}/sheet.png`])
    }
} else pairs.push([pa, pb, pa])
const results = pairs.map(([a, b, name]) => ({ pair: name, ...compare(a, b, THR) }))
const maxOf = Math.max(...results.map((r) => r.maxD || 0))
const worst = results.reduce((w, r) => (r.maxD > (w.maxD || 0) ? r : w), results[0])
console.log(JSON.stringify({ pairs: results.length, thr: THR, globalMaxD: maxOf, worst: worst.pair, perPair: results }, null, 1))