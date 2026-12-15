// one-off diagnostic: what does the shot browser report for TOUCH detection?
import { launchChrome } from '../lib/chromeboot.mjs'

const browser = await launchChrome({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
await page.goto('http://localhost:5173/retrogames/ssx', { waitUntil: 'load' })
await page.waitForTimeout(800)
// start via pointerdown (synthetic => isTrusted false => pad stays visible, #290)
await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
await page.waitForTimeout(2500)
const diag = await page.evaluate(() => ({
    coarse: window.matchMedia?.('(pointer: coarse)')?.matches ?? null,
    ontouchstart: 'ontouchstart' in window,
    maxTouchPoints: navigator.maxTouchPoints,
    vcNodes: document.querySelectorAll('[data-vc]').length,
    vcTypes: [...document.querySelectorAll('[data-vc]')].map((n) => n.dataset.vc).slice(0, 20),
    ssxStick: !!document.querySelector('[data-ssx-stick]'),
    trickBtns: document.querySelectorAll('[data-ssx-trick]').length,
}))
console.log(JSON.stringify(diag, null, 2))
const rects = await page.evaluate(() => {
    const r = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const b = el.getBoundingClientRect()
        return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
    }
    return {
        vh: window.innerHeight, vw: window.innerWidth,
        bar: r('[data-vc="1"]'),
        shoulders: [...document.querySelectorAll('[data-vc="sh"]')].map((el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }),
        dpad: r('[data-vc="dpad"]'),
        face: r('[data-vc="facediamond"]'),
        stick: r('[data-vc="fixedstick"]'),
        a: r('[data-vc="a"]'),
        b: r('[data-vc="b"]'),
        trickMeter: (() => { const els = [...document.querySelectorAll('div')].filter((d) => d.textContent === 'TRICK METER · FULL ARMS OVER'); return els.length ? (() => { const b = els[0].parentElement.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } })() : null })(),
    }
})
console.log(JSON.stringify(rects, null, 2))
await page.screenshot({ path: 'scripts/.shots/ssx-portrait-before.png' })
await browser.close()