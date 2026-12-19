// The driver both web-side race scripts share, and `ssx-trace autopilot`
// mirrors: the planner rides seat 1 (cold = the race witness, hot = the
// attract line), and with a fuzz seed scripted inputs override it in bursts
// (about a third of the ticks). Integer LCG, exact divisions: the same
// inputs on both sides, bit for bit.
import { decide } from '../../../src/games/SSX/planner.js'

export function makeDriver(g, { hot = false, fuzz = 0 } = {}) {
    let fz = fuzz >>> 0
    const rand = () => { fz = (Math.imul(fz, 1103515245) + 12345) >>> 0; return fz >>> 16 }
    let padT = 0, ov = null
    return () => {
        let inp = decide(g, g.riders[0], hot)
        if (fuzz) {
            if (padT <= 0 && rand() % 128 === 0) {
                padT = 8 + (rand() % 90)
                const b = rand()
                ov = {
                    steer: ((b & 7) - 3) / 3, jump: !!(b & 8), boost: !!(b & 16), grab: !!(b & 32), invert: !!(b & 64),
                    flip: (b >>> 7) % 3, tuck: !!(b & 512), scrub: !!(b & 1024),
                }
            }
            if (padT > 0) { padT--; inp = ov }
        }
        return inp
    }
}
