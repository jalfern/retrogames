// GALAGA — armor damage paint (#12911). The sim raises `{type:'hit'}` on
// every non-lethal hit (boss hp 2, flagship hp 4, galaxian tier hp 2), but
// the arcade's rule — armor needs two hits — was invisible: the sprite never
// changed between the first and the second shot, so a player had no way to
// know a hull was wounded. This module is the paint-side answer, in the
// fleet's own stroke language (#3384): integer fillRects only, the family's
// colors only — cracks in the family's dark rim, embers in the family's
// danger red, a white-hot strike flash. The boss tier stays blue-family by
// design: no green→blue damage gradient, no bee-gold, no butterfly-jade.
// Pure functions, no state of their own — index.jsx owns the hit-tick map;
// the sim never sees any of this (render-only, hitboxes untouched).
import { CFG } from './sim.js'

// Ticks a struck hull stays white-hot — at 60fps ≈200ms: one readable
// strike, not a lingering glow.
export const HIT_FLASH = 12

// Hits taken by a hull of this kind (0 = untouched). Reads the LIVE CFG, so
// a check's hp mutant moves the rule together with the sim.
export const woundStage = (kind, hp) => Math.max(0, (CFG.hp[kind] ?? 1) - hp)

// Palette law (#12911): every color below is one the family already owns.
const BLUE = { crack: '#0e1747', ember: '#ff5d5d', flash: '#9ecbff', spark: '#ffffff' }
const MAGENTA = { crack: '#4a0d3d', ember: '#ff5d5d', flash: '#ffb8ee', spark: '#ffffff' }

// Wound overlay, drawn AFTER the hull sprite. `dmg` = hits taken (woundStage),
// `flash` = ticks left of the strike flash (HIT_FLASH..1), `f` = the draw
// tick — the only source of motion here, so the sparks flicker deterministically
// and the check's stub can pass any f. Cracks sit on STATIC hull pixels only
// (thorax/abdomen/core): the wing plates flap on the 3-beat cadence (#5907)
// and a crack pinned to a moving plate would swim off the hull.
export function drawDamage(ctx, x, y, kind, dmg, flash, f) {
    if (dmg <= 0 && flash <= 0) return
    const side = f % 2
    if (kind === 'boss' || kind === 'flag') {
        if (dmg >= 1) {
            ctx.fillStyle = BLUE.ember
            ctx.fillRect(x - 2, y - 2, 1, 1)   // burn on the thorax face
            ctx.fillStyle = BLUE.crack
            ctx.fillRect(x - 2, y + 3, 1, 1)   // nick through the abdomen
        }
        if (dmg >= 2) {
            ctx.fillStyle = BLUE.crack
            ctx.fillRect(x + 1, y - 1, 1, 1)   // second nick, thorax face
            ctx.fillRect(x - 1, y - 3, 1, 1)   // the sheen breaks
            ctx.fillStyle = BLUE.ember
            ctx.fillRect(x + 1, y + 2, 1, 1)   // burn through the stripe
        }
        if (dmg >= 3) {
            ctx.fillStyle = BLUE.crack
            ctx.fillRect(x - 3, y + 1, 1, 1)   // abdomen rim nick
            ctx.fillRect(x + 2, y - 3, 1, 1)   // face nick, top right
            ctx.fillStyle = BLUE.ember
            ctx.fillRect(x, y + 4, 1, 1)       // the last burn, low on the belly
        }
        if (flash > 0) {
            ctx.fillStyle = BLUE.flash
            ctx.fillRect(x - 2, y - 3, 4, 3)   // the thorax goes white-hot
            ctx.fillRect(x - 3, y + 1, 6, 1)   // the abdomen's top row catches it
            if (flash > 6) {
                ctx.fillStyle = BLUE.spark
                ctx.fillRect(x - 4, y - 9, 1, 1); ctx.fillRect(x + 3, y - 9, 1, 1) // antennae tips flare
            }
            ctx.fillStyle = BLUE.spark
            ctx.fillRect(side ? x + 4 : x - 5, y - 2, 1, 1) // impact sparks ride the hull
            ctx.fillRect(side ? x - 4 : x + 3, y + 3, 1, 1)
        }
    } else if (kind === 'galaxian') {
        if (dmg >= 1) {
            ctx.fillStyle = MAGENTA.crack
            ctx.fillRect(x + 2, y - 4, 1, 1)   // nick down the core's right face
            ctx.fillRect(x - 1, y - 7, 1, 1)   // nick at the crown
            ctx.fillStyle = MAGENTA.ember
            ctx.fillRect(x - 1, y - 5, 1, 1)   // burn under the left eye
        }
        if (flash > 0) {
            ctx.fillStyle = MAGENTA.flash
            ctx.fillRect(x - 1, y - 7, 4, 1)   // the crown band goes white-hot
            ctx.fillRect(x, y - 3, 1, 2)       // the pulse core flares through its blink
            ctx.fillStyle = MAGENTA.spark
            ctx.fillRect(side ? x + 3 : x - 4, y - 6, 1, 1)
            ctx.fillRect(side ? x - 3 : x + 2, y + 1, 1, 1)
        }
    }
    // Every other rung is hp 1 (CFG.hp): it dies to the first hit, so no
    // wound state exists for it — unpainted by law.
}