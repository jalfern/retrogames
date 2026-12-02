// grindyawshot — #3941 slice 65 visual proof, zero game-code hooks beyond
// the shipped DEV view: let the ATTRACT bot skate its line and poll until it
// bears down on the pipe-floor station with its word still crisp (op > 0.9
// and not banked). The chase cam rides behind the westbound skater, so the
// frame is exactly what slice 65 promises: FLOOR read FROM THE SADDLE.
import { launch, openGame, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE, hook: '__grindTest', wait: 400 })

let shot = false
for (let i = 0; i < 140 && !shot; i++) {
    const near = await page.evaluate(() => {
        const s = window.__grindTest.state()
        const f = (window.__grindTest.deckPaint() || []).find((d) => d.word === 'FLOOR')
        const d = Math.hypot(s.x - -35, s.z - -3.8)
        return { d, op: f ? f.op : 0, x: s.x, z: s.z }
    })
    if (near.op > 0.9 && near.d < 9 && near.x < -24) {
        await page.screenshot({ path: '/tmp/forge/grindyaw-saddle.png' })
        console.log(`saddle shot at d=${near.d.toFixed(1)} op=${near.op} rider=(${near.x.toFixed(1)},${near.z.toFixed(1)})`)
        shot = true
    }
    await page.waitForTimeout(300)
}
await browser.close()
console.log(shot ? 'shot captured' : 'NO SHOT — bot never approached FLOOR crisp')
