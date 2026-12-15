// probe: what does measureFit see on the portrait stack at 390x844?
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(join(ROOT, 'package.json'))
const { chromium } = require('playwright-core')

const browser = await chromium.launch({ args: ['--mute-audio'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
const page = await ctx.newPage()
await page.goto('http://localhost:5173/retrogames/ssx', { waitUntil: 'load' })
await page.waitForTimeout(1100)
await page.touchscreen.tap(195, 422)
await page.waitForTimeout(800)
const rep = await page.evaluate(() => {
    const root = document.querySelector('[data-vc="1"]')
    const cs = getComputedStyle(root)
    const r = root.getBoundingClientRect()
    const kids = [...root.children].map((k) => ({
        cls: (k.className || '').toString().slice(0, 40),
        pos: getComputedStyle(k).position,
        scrollW: k.scrollWidth,
        offsetH: k.offsetHeight,
        rectH: k.getBoundingClientRect().height,
        transform: k.style.transform || getComputedStyle(k).transform,
    }))
    const leaves = [...document.querySelectorAll('[data-vc]')].filter((el) => el.getAttribute('data-vc') !== '1')
        .map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
    return {
        portrait: root.dataset.portrait, full: root.dataset.full,
        innerH: window.innerHeight,
        rootRect: { t: r.top, b: r.bottom, h: r.height },
        rootOffsetH: root.offsetHeight,
        display: cs.display, flexDirection: cs.flexDirection,
        kids,
        span: leaves.length ? Math.max(...leaves.map((r) => r.bottom)) - Math.min(...leaves.map((r) => r.top)) : 0,
    }
})
console.log(JSON.stringify(rep, null, 1))
await browser.close()