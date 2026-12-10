// png.mjs — the harness's hand-rolled PNG decode (#5902's capture-diff leg).
//
// Extracted verbatim from blackholecheck's inline twin: a Playwright screenshot
// is a PNG buffer, and a pixel leg needs its bytes. Zero dependencies — node:zlib
// only — so any check can crop a region out of a real frame and read its
// luminance without an image library. colorType 6 (RGBA) and 2 (RGB) are the
// shapes Chrome's screenshots ship; anything else decodes as grayscale.
import { inflateSync } from 'node:zlib'

export function decodePng(buf) {
  let p = 8, w = 0, h = 0, colorType = 6, idat = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p)
    const type = buf.toString('ascii', p + 4, p + 8)
    if (type === 'IHDR') { w = buf.readUInt32BE(p + 8); h = buf.readUInt32BE(p + 12); colorType = buf[p + 17] }
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len))
    p += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1
  const stride = w * bpp
  const out = Buffer.alloc(h * stride)
  let rp = 0
  for (let y = 0; y < h; y++) {
    const ft = raw[rp++]
    for (let x = 0; x < stride; x++) {
      const v = raw[rp++]
      const a = x >= bpp ? out[y * stride + x - bpp] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = (x >= bpp && y > 0) ? out[(y - 1) * stride + x - bpp] : 0
      let r
      switch (ft) {
        case 0: r = v; break
        case 1: r = v + a; break
        case 2: r = v + b; break
        case 3: r = v + ((a + b) >> 1); break
        case 4: {
          const pp = a + b - c
          const pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c)
          r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
          break
        }
        default: r = v
      }
      out[y * stride + x] = r & 255
    }
  }
  return { w, h, bpp, px: out }
}

// Mean Rec.601 luminance (0..255) of one axis-aligned region, in image pixels.
export function regionLum(img, x, y, w, h) {
  let s = 0, n = 0
  const x1 = Math.min(x + w, img.w), y1 = Math.min(y + h, img.h)
  for (let j = Math.max(0, y); j < y1; j++) {
    const row = j * img.w * img.bpp
    for (let i = Math.max(0, x); i < x1; i++) {
      const o = row + i * img.bpp
      s += 0.2126 * img.px[o] + 0.7152 * img.px[o + 1] + 0.0722 * img.px[o + 2]
      n++
    }
  }
  return n ? s / n : 0
}
