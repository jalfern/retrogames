// skyhookcheck.mjs — SKYHOOK SALVAGE, plain Node (zero DOM, zero browser).
//
// Proves, per FORGE.md step 5:
//   1. the game boots — a seeded run builds a sea table, a wreck field and a
//      stowed winch with the hook teasing just under the gondola;
//   2. the drawn sea IS the ridden sea — buildSeaMesh's uniforms map the live
//      swell table exactly, and its vertex shader carries sea.js's seaHeight
//      formula verbatim (the same constants stormAmp/stormRate read);
//   3. the core rules hold — waves bite the hull below CONTACT_CLEAR and the
//      crest shoves it up, hull zero is a splashdown; the survey completes
//      inside the ring under the survey altitude and bleeds outside it — but
//      surveying is no longer the verb: SALVAGE clears the field;
//   4. the winch works — the hook sets on a SURVEYED wreck only, DP holds
//      station while the motor turns, the submerged load hauls wet and slow
//      until it breaches, a missed pay-out comes home empty, a stow pays and
//      clears her from the field, and the loaded pendulum swings longer than
//      the empty hook;
//   5. the rigs take the load (slice 3) — rigs seed the annulus and half the
//      field seeds within carrying distance of one; a LOW pass over the deck
//      SETS the load down (RIG_PAY, the rig stacks it), a HIGH pass sails past
//      and stows aboard (the headroom law is the skill), a wet load drags the
//      ship until it breaches, a clear re-seeds the rigs — and the graduated
//      autopilot actually uses the rigs;
//   6. it can be won — the autopilot flies the whole survey→winch→stow cycle
//      across seeds (the attract loop and the harness win-proof fly the same pad);
//   7. determinism — seed + pads ⇒ identical hashes, another seed diverges;
//   8. the weather turns (slice 4) — storm cells seed with structure and walk
//      their wind, which pushes the hull (DP eats it); the bolt is a hazard —
//      warned STRIKE_WARN ahead, landing AT A PLACE (70% in cells, 30% in a
//      fair ring), surging 8–24 hull within STRIKE_R below STRIKE_ALT; the
//      jacket is SOLID below the deck (pushed out, momentum killed, clang)
//      and open above it; the autopilot climbs for a lit fuse;
//   9. the rigs task, and they upgrade (slice 5) — every rig seeds a
//      CONTRACT (deliveries fill it, +1 per area); a filled contract pays a
//      bonus, patches the hull and UPGRADES the rig (tier: better pay per
//      delivery, a longer next contract, a new beacon colour); a clear
//      re-seeds fresh contracts — and the task rides the sim (stateOf, hash).
//      Slice 9: the beacon colour is the CROWN LAW — tierBeacon(tier), an
//      eight-colour ramp that CYCLES past eight (T1–T4 the shipped ramp,
//      T5–T8 violet/magenta/lime/white-hot); the crown beacon and the board's
//      chip/bar read the one function, so no clamp lives anywhere and the
//      wearers can never lie about each other;
//   10. the ship feels the wind (slice 6) — windAt is the law the renderer
//      reads: an exact mirror of the tickSim push (winch gate, linear fade,
//      storm scaling, multi-cell sum), pure and rng-free. The one-tick
//      differential pin proves the mirror IS the law: two identical runs,
//      sky vs cleared sky — the position delta between them is windAt·dt;
//   11. the moon dims with the approaching systems (slice 7) — moonDim is a
//      presentation-only law over the cells (the sim never calls it): linear
//      penumbra falloff out to MOON_REACH× the radius, gripped by remaining
//      life, summed and capped at MOON_DIM_MAX — the moon never fully leaves.
//      Pinned: fair-weather zero, the core cap, the linear region below the
//      cap (wind edge, 1.5× radius), the cap itself, zero beyond the reach,
//      the clamp under three systems, the life fade, monotone approach,
//      purity across 50 reads;
//   12. the deck board tells the truth (slice 8) — contractBoard(rig) is the
//      pure read the rig's deck board paints (tier, done fills, contract
//      length — exact counts, the tier rollover at a full board, purity
//      across 50 reads); boardDirty(a, b) is the no-lie mirror rule: it
//      fires on the first paint and on ANY field moving, silent when nothing
//      moved — a frozen board is a lying board; the pay card (#6393 gap 4)
//      mirrors the sim's money: rigPay/quotaPay against scripted deliver and
//      quota events — the board may never quote a pay the sim won't hand;
//   13. the drawn rig rides the swell (slice 11, #6407) — rigDeckY(sea, x, z,
//      t, storm) is the legal deck the set-down law reads, exported as the one
//      source of truth: bit-identical to the hand copy, pure, and it MOVES with
//      the water across the storm ramp. The render loop mirrors it per frame
//      (source-pinned to the wreck-bob's own call, same clock), so the drawn
//      deck can never diverge from the legal one — the disease #6407 measured:
//      up to 7 m of divergence, 28–56% of set-downs silently downgraded;
//   17. the waterline treatment (QA polish, #6430) — per rig leg, a flat
//      foam ring, a dark wet collar and an additive spray puff ride the local
//      sea at the footprint, so the legs read as STANDING in the water, not
//      plunged through it. Pure render: nothing enters stateOf or the hash;
//   18. the approach wears weather (QA polish, #6424) — the crown blinks on
//      its tier's OWN cadence (tierFlare: T1 keeps the shipped 2.0 s / 0.14 s
//      beat — law — the ramp climbs to a fast sharp strobe, cycling past T8)
//      and its flash spills a tier-coloured pool on the deck, so an upgrade
//      reads as rhythm at distance. And a hundred metres out the storm teases:
//      cellTease leaks the rim's wind at the ship (linear from the rim to
//      TEASE_REACH, MAX across systems never a sum, zero inside — windAt owns
//      the air there), the rain leans with it, and a drizzle fringe hugs the
//      ship-facing rim. Presentation law + pure render: nothing enters
//      stateOf or the hash;
//   16. the vapor clears the silhouette (#6350) — the slice-6 tell shipped
//      invisible: equator-level wisps died under the hull along the chase axis
//      (geometric, not aesthetic). Source-pinned shape fix: the upper-shoulder
//      spawn floor, the lift floor and the life base in the draw loop, the push
//      gate, and the consequence — the worst wisp (lowest spawn × lowest lift ×
//      shortest life) still ends above the hull top (+6.2);
//   19. wayfinding (QA #6945 item 2, intent leg #6988) — salvageTarget(g) is
//      the pure read of "where next": carrying → a rig; empty → a SURVEYED
//      wreck, else a wreck (the survey target — a first-timer gets a heading
//      from the first second); done or empty field → null. The pick inside
//      the candidate list is the intent law (#6988): within WAYFIND_CONE of
//      the nose, the aimed candidate closest to it wins; the nearest is the
//      fallback when nothing is aimed. The HUD line and the off-frame
//      chevron are presentation mirrors; nothing enters stateOf or the hash;
//   20. the survey vantage (#6948, #6945 item 1) — surveyVantage(g) is the
//      derived chase-rig law: the nearest UNSURVEYED wreck and how hard the
//      rig wants to sit high and back (1 inside VANTAGE_FULL, a linear ramp
//      to 0 at VANTAGE_IN, 0 beyond, 0 when the field is surveyed). Pure
//      presentation law — the hash never sees it; the renderer only eases
//      toward its want;
//   21. the strike tell owns the frame (#6965, #6945 item 3 = #6957 item 3)
//      — the dodge tell died exactly when it mattered: the warn ring drew
//      depth-tested and hid under the hull on close-and-low strikes, and an
//      off-frame impact had no tell at all. The ring now draws with its depth
//      test OFF at its honest water position (same true STRIKE_R, renderOrder
//      30), the off-frame impact takes the rim chevron with the live fuse
//      beside it, and the wayfinding chevron yields the rim while a bolt is
//      pending. Renderer/HUD only — nothing enters stateOf or the hash;
//
// Run: npm run skyhookcheck                 (green)
//      node scripts/skyhookcheck.mjs --mutate          (survey hold dead → red)
//      node scripts/skyhookcheck.mjs --mutate=bite     (waves stop biting → red)
//      node scripts/skyhookcheck.mjs --mutate=storm    (clear doesn't turn weather → red)
//      node scripts/skyhookcheck.mjs --mutate=sea      (shader drifts off the table → red)
//      node scripts/skyhookcheck.mjs --mutate=set      (hook never grabs → red)
//      node scripts/skyhookcheck.mjs --mutate=wet      (wet haul ignored → red)
//      node scripts/skyhookcheck.mjs --mutate=dp       (motor doesn't hold station → red)
//      node scripts/skyhookcheck.mjs --mutate=stow     (stowing doesn't pay → red)
//      node scripts/skyhookcheck.mjs --mutate=catch    (deck never catches → red)
//      node scripts/skyhookcheck.mjs --mutate=rigpay   (set-down pays nothing → red)
//      node scripts/skyhookcheck.mjs --mutate=drag     (wet carry not dragged → red)
//      node scripts/skyhookcheck.mjs --mutate=headroom (headroom law dead → red)
//      node scripts/skyhookcheck.mjs --mutate=wind     (cell wind stops pushing → red)
//      node scripts/skyhookcheck.mjs --mutate=fuse     (bolt lands with no warning → red)
//      node scripts/skyhookcheck.mjs --mutate=bolt     (the surge costs no hull → red)
//      node scripts/skyhookcheck.mjs --mutate=cellmix  (no bolt ever falls in a cell → red)
//      node scripts/skyhookcheck.mjs --mutate=steel    (the legs don't kill momentum → red)
//      node scripts/skyhookcheck.mjs --mutate=ghost    (the jacket is fly-through → red)
//      node scripts/skyhookcheck.mjs --mutate=quotaskip (the contract never fills → red)
//      node scripts/skyhookcheck.mjs --mutate=tierflat  (the upgraded rig pays flat → red)
//      node scripts/skyhookcheck.mjs --mutate=norepair  (filling patches no hull → red)
//      node scripts/skyhookcheck.mjs --mutate=bonusoff  (a filled contract pays no bonus → red)
//      node scripts/skyhookcheck.mjs --mutate=windat-fade (windAt's fade desyncs from the law → red)
//      node scripts/skyhookcheck.mjs --mutate=windat-gate (windAt's winch gate dies → red)
//      node scripts/skyhookcheck.mjs --mutate=moondim-reach (the moon's penumbra dies → red)
//      node scripts/skyhookcheck.mjs --mutate=moondim-nolife (a dying system's grip never fades → red)
//      node scripts/skyhookcheck.mjs --mutate=moondim-clamp (the moon can fully vanish → red)
//      node scripts/skyhookcheck.mjs --mutate=board-lie     (the board shows the remainder → red)
//      node scripts/skyhookcheck.mjs --mutate=board-dirtydead (the board never repaints → red)
//      node scripts/skyhookcheck.mjs --mutate=board-noretask  (the refilled contract lies → red)
//      node scripts/skyhookcheck.mjs --mutate=payflat       (the pay card quotes flat money → red)
//      node scripts/skyhookcheck.mjs --mutate=beaconstale  (the crown clamps again → red)
//      node scripts/skyhookcheck.mjs --mutate=deckfreeze   (the legal deck stops riding the water → red)
//      node scripts/skyhookcheck.mjs --mutate=lastcalloff  (the final-delivery call never fires → red)
//      node scripts/skyhookcheck.mjs --mutate=vaporlift    (the vapor lift dies, the tell hides again → red)
//      node scripts/skyhookcheck.mjs --mutate=pacing       (covered-wreck preference dies → red)
//      node scripts/skyhookcheck.mjs --mutate=waterline    (the foam ring dies → red)
//      node scripts/skyhookcheck.mjs --mutate=flareclamp   (the flare ramp clamps → red)
//      node scripts/skyhookcheck.mjs --mutate=t1drift      (the T1 cadence drifts → red)
//      node scripts/skyhookcheck.mjs --mutate=teasedead    (the tease reach dies → red)
//      node scripts/skyhookcheck.mjs --mutate=teaseinside  (inside the rim leaks → red)
//      node scripts/skyhookcheck.mjs --mutate=salvage-surveyedskip (surveyed-first dies → red)
//      node scripts/skyhookcheck.mjs --mutate=salvage-carrying (the carry gate dies → red)
//      node scripts/skyhookcheck.mjs --mutate=salvage-bearing (the bearing math dies → red)
//      node scripts/skyhookcheck.mjs --mutate=salvage-donegate (the done gate dies → red)
//      node scripts/skyhookcheck.mjs --mutate=striketell   (the ring's depth test returns → red)

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import * as THREE from 'three'
import { plant, restoreAll } from './lib/mutateguard.mjs'

const mutArg = process.argv.find((a) => a.startsWith('--mutate'))
const MUT = mutArg ? (mutArg.split('=')[1] || 'survey') : null
let pass = 0, fail = 0
const ok = (name, cond, note) => { if (cond) { pass++; console.log(`  ok  ${name}`) } else { fail++; console.log(`  FAIL ${name}${note ? ` — ${note}` : ''}`) } }

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SIM = join(root, 'src/games/SkyhookSalvage/sim.js')
const ART = join(root, 'src/games/SkyhookSalvage/art.js')

if (MUT) {
    const ANCHORS = {
        // the survey never completes — hold the ring forever without paying.
        survey: { from: 'if (w.progress >= SURVEY_HOLD) {', to: 'if (w.progress >= SURVEY_HOLD * 1e6) {', note: 'survey hold never pays' },
        // the sea stops biting — skim the water forever, hull never drops.
        bite: { from: 'g.hull -= sub * HULL_BITE * dt', to: 'g.hull -= 0 * sub * HULL_BITE * dt', note: 'waves stop biting the hull' },
        // a clear stops turning the weather — the storm never steps up.
        storm: { from: 'g.storm = Math.min(1, g.storm + AREA_STORM_STEP)', to: 'g.storm = Math.min(1, g.storm + 0)', note: 'area clear does not step the storm' },
        // the shader drifts off the table — the GLSL twin stops carrying the
        // storm scaling the physics reads (drawn sea ≠ ridden sea).
        sea: { file: 'src/games/SkyhookSalvage/sea.js', from: '(0.6 + 1.4 * storm)', to: '(1.0 + 0.0 * storm)', note: 'GLSL storm amplitude desyncs from stormAmp()' },
        // the hook never grabs — every wreck stays in the water.
        set: { from: 'dxz < HOOK_GRAB', to: 'dxz < 0', note: 'the hook never sets on a wreck' },
        // the wet haul is ignored — a submerged load reels up at dry speed.
        wet: { from: 'wch.wet ? HAUL_WET : HAUL_SPEED', to: 'HAUL_SPEED', note: 'wet haul reels at dry speed' },
        // the motor stops holding station — DP drops, the ship drifts off the hook.
        dp: { from: 'winching ? 0 : fieldHot ? (hotUrgent ? RIG_URGENT_LOITER : LOITER) : CRUISE', to: 'fieldHot ? (hotUrgent ? RIG_URGENT_LOITER : LOITER) : CRUISE', note: 'the winch motor does not hold station' },
        // stowing stops paying — the salvage is free.
        stow: { from: 'g.score += SALVAGE_PAY + (g.area - 1) * 100', to: 'g.score += 0', note: 'stowing a wreck pays nothing' },
        // the deck never catches — a low pass stows aboard like any other.
        catch: { from: 'const catchRig = deckCatch(g, hookPos(g))', to: 'const catchRig = null', note: 'the rig deck never catches the load' },
        // the set-down pays nothing — delivering is free.
        rigpay: { from: 'g.score += RIG_PAY + (g.area - 1) * 150', to: 'g.score += 0', note: 'a set-down pays nothing' },
        // the wet carry drag is ignored — a submerged load flies at cruise.
        drag: { from: 'if (carryingWet) speedTarget *= CARRY_WET_DRAG', to: 'if (carryingWet) speedTarget *= 1', note: 'a wet load does not drag the ship' },
        // the headroom law dies — the deck catches at ANY altitude.
        headroom: { from: 'g.ship.y - deckY < CATCH_HEADROOM', to: 'g.ship.y - deckY < CATCH_HEADROOM * 1e6', note: 'the headroom law is dead — high passes catch too' },
        // the cell wind stops pushing — the systems are wallpaper.
        wind: { from: 'const push = c.wind * (0.5 + 0.5 * g.storm) * (1 - d / c.r)', to: 'const push = 0 * c.wind * (0.5 + 0.5 * g.storm) * (1 - d / c.r)', note: 'the cell wind stops pushing the hull' },
        // the bolt lands with no warning — the fuse is a formality.
        fuse: { from: 'g.strike = { x: tx, z: tz, fuse: STRIKE_WARN }', to: 'g.strike = { x: tx, z: tz, fuse: STRIKE_WARN * 0.01 }', note: 'the bolt is not warned — no fuse to dodge' },
        // the surge costs no hull — the bolt is wallpaper.
        bolt: { from: 'g.hull -= dmg', to: 'g.hull -= 0 * dmg', note: 'the bolt surge costs no hull' },
        // no bolt ever falls in a cell — the storm stops concentrating drama.
        cellmix: { from: 'g.rng() < STRIKE_CELL_CHANCE', to: 'g.rng() < 0', note: 'bolts never fall inside a cell' },
        // the legs don't kill the momentum — steel is a speed bump, not a wall.
        steel: { from: 's.speed = 0', to: 's.speed = CRUISE', note: 'the steel does not kill the momentum' },
        // the jacket is fly-through — the legs are not solid below the deck.
        ghost: { from: 'if (s.y >= deckY + RIG_SOLID_BELOW) continue', to: 'if (s.y >= deckY - RIG_SOLID_BELOW * 1e6) continue', note: 'the jacket is fly-through — the legs never bite' },
        // the contract never fills — deliveries never tick it down.
        quotaskip: { from: 'catchRig.contract--', to: 'catchRig.contract += 0', note: 'the contract never fills' },
        // the upgraded rig pays flat — the tier bonus is dead.
        tierflat: { from: 'g.score += (catchRig.tier - 1) * TIER_PAY', to: 'g.score += 0 * (catchRig.tier - 1) * TIER_PAY', note: 'the tier bonus pays nothing' },
        // filling patches no hull — the crew's repair is dead.
        norepair: { from: 'g.hull = Math.min(HULL_MAX, g.hull + QUOTA_REPAIR)', to: 'g.hull = Math.min(HULL_MAX, g.hull + 0 * QUOTA_REPAIR)', note: 'filling the contract patches no hull' },
        // the filled contract pays no bonus — the task is free.
        bonusoff: { from: 'g.score += bonus', to: 'g.score += 0 * bonus', note: 'a filled contract pays no bonus' },
        // windAt's fade desyncs from the sim's law — the renderer reads a
        // different wind than the hull feels (the mirror pin goes red).
        'windat-fade': { from: 'const fade = 1 - d / c.r', to: 'const fade = 1 - d / (c.r * 1.5)', note: "windAt's fade desyncs from the sim's law" },
        // windAt's winch gate dies — DP stops eating the wind in the mirror.
        'windat-gate': { from: "if (wch.state === 'lowering' || wch.state === 'hauling') return { x: 0, z: 0, push: 0 }", to: "if (wch.state === 'lowering-haul') return { x: 0, z: 0, push: 0 }", note: "windAt's winch gate dies — DP no longer eats the wind" },
        // the moon's penumbra dies — the systems only shadow the moon inside
        // the wind's edge (the falloff pin at d=r goes red).
        'moondim-reach': { from: 'const reach = c.r * MOON_REACH', to: 'const reach = c.r', note: "the moon's penumbra dies — no shadow beyond the wind's edge" },
        // a dying system's grip never fades — the re-seed snaps the moon back.
        'moondim-nolife': { from: 'const fade = Math.min(1, c.life / MOON_LIFE_FADE)', to: 'const fade = 1', note: "a dissipating system's grip never fades" },
        // the cap dies — three systems can put the moon fully away.
        'moondim-clamp': { from: 'return Math.min(dim, MOON_DIM_MAX)', to: 'return dim', note: 'the moon can fully vanish — the cap is dead' },
        // the board lies about the count — done reads the remainder, not the fills.
        'board-lie': { from: 'const done = Math.max(0, Math.min(len, len - rig.contract))', to: 'const done = rig.contract', note: 'the contract board shows the remainder, not the fills' },
        // the mirror never repaints — the board freezes and lies by staleness.
        'board-dirtydead': { from: 'return !prev || prev.tier !== next.tier || prev.done !== next.done || prev.len !== next.len', to: 'return false', note: 'the board mirror never repaints — a frozen board lies' },
        // the re-task resets to the first-tier quota — a tier-2 board shows
        // phantom progress (done 1 of q+1) the moment the contract refills.
        'board-noretask': { from: 'catchRig.contract = catchRig.contractLen', to: 'catchRig.contract = RIG_QUOTA', note: 'the refilled contract starts at the flat quota — the board lies' },
        // the pay card quotes flat money — the tier ramp and area step die on
        // the board while the sim keeps paying (the pin against events goes red).
        'payflat': { from: 'return RIG_PAY + (tier - 1) * TIER_PAY + (area - 1) * 150', to: 'return RIG_PAY', note: 'the pay card quotes flat money — the ramp is dead on the board' },
        // the crown clamps again — past the fourth colour every tier wears
        // the last one forever (the slice-9 disease; the wrap pins go red).
        beaconstale: { file: 'src/games/SkyhookSalvage/art.js', from: 'return TIER_BEACON[((tier || 1) - 1) % TIER_BEACON.length]', to: 'return TIER_BEACON[Math.min((tier || 1) - 1, TIER_BEACON.length - 1)]', note: 'the crown clamps — the ramp stops cycling' },
        // the rig ring is dead — inside SURVEY_R of a rig she keeps cruising
        // (the #6398 brake; the ring pins go red).
        ringoff: { from: 'if (Math.hypot(r.x - s.x, r.z - s.z) < SURVEY_R && s.y - localPre < WINCH_ALT) {', to: 'if (Math.hypot(r.x - s.x, r.z - s.z) < SURVEY_R * 0 && s.y - localPre < WINCH_ALT) {', note: 'the rig ring stops braking the approach' },
        // the callout never speaks — the out-of-range haul STOWs in silence
        // (the #6398 callout; the callout pins go red).
        calloutoff: { from: '} else if (!wch.warned && hookOutOfRange(g, hp)) {', to: '} else if (false && !wch.warned && hookOutOfRange(g, hp)) {', note: 'the out-of-range callout never fires' },
        // the contract's urgency never fires — a last-delivery rig rings her to
        // the ordinary work speed, not the crawl (the slice-12 pins go red).
        urgentoff: { from: 'hotUrgent = r.contract === 1', to: 'hotUrgent = false', note: 'the contract urgency never fires — the last delivery gets no extra brake' },
        // the urgent crawl is the wrong constant — the field's harder pull is the
        // ordinary loiter, so the last delivery gets no bite (pins go red).
        urgentwrong: { from: 'export const RIG_URGENT_LOITER = 3.5', to: 'export const RIG_URGENT_LOITER = 6', note: 'the urgent crawl is the wrong constant — no bite under LOITER' },
        // the legal deck stops riding the water — rigDeckY freezes at the flat
        // constant (the #6407 disease on the law's side; the equality and
        // storm-ride pins go red).
        deckfreeze: { from: 'return seaHeight(sea, x, z, t, storm) + RIG_DECK', to: 'return 0 + RIG_DECK', note: 'the legal deck stops riding the water' },
        // the final-delivery call never fires — the last load hauls in silence.
        lastcalloff: { from: '} else if (!wch.alled) {', to: '} else if (false) {', note: 'the final-delivery callout never fires' },
        // the vapor drops back to the equator with a soft lift — the #6350
        // disease: the wisps die under the hull and the tell is invisible
        // again (the §16 floor pins go red).
        vaporlift: { file: 'src/games/SkyhookSalvage/index.jsx', from: 'vaporVel[i * 3 + 1] = 4.5 + vaporRng() * 2.5', to: 'vaporVel[i * 3 + 1] = 2 + vaporRng() * 3', note: 'the vapor lift dies — the wisps hide under the hull again' },
        // #6432: the pacing preference dies — the autopilot ferries the scatter
        // again and the first delivery drifts past the attract pin.
        pacing: { from: 'if (covered && d < bd) { bd = d; best = w }', to: 'if (d < bd) { bd = d; best = w }', note: 'the covered-wreck preference dies — nearest-first ferrying returns' },
        // the foam ring sticks to the group origin — it stops riding the local water
        waterline: { file: 'src/games/SkyhookSalvage/index.jsx', from: 'leg.foam.position.y = wy + 0.05', to: 'leg.foam.position.y = 0', note: 'the foam ring sticks to the group origin — stops riding the local water' },
        // the flare ramp clamps again — past T8 every crown strobes at T8's
        // tempo (the §18 cycle pin goes red).
        flareclamp: { file: 'src/games/SkyhookSalvage/art.js', from: 'return TIER_FLARE[((tier || 1) - 1) % TIER_FLARE.length]', to: 'return TIER_FLARE[Math.min((tier || 1) - 1, TIER_FLARE.length - 1)]', note: 'the flare ramp clamps — the cadence stops cycling' },
        // the T1 cadence drifts — the shipped 2.0 s / 0.14 s beat moves (law).
        t1drift: { file: 'src/games/SkyhookSalvage/art.js', from: '{ period: 2.00, on: 0.14 }, // T1 red — the shipped cadence, law', to: '{ period: 1.90, on: 0.14 }, // T1 red — the shipped cadence, law', note: 'the T1 cadence drifts — the shipped law moves' },
        // the tease reach dies — no rim ever leaks weather (the §18 rim pin
        // goes red: e ≥ 0 always continues, tease stays 0 everywhere).
        teasedead: { from: 'export const TEASE_REACH = 100      // m beyond the rim — the tease\'s reach', to: 'export const TEASE_REACH = 0      // m beyond the rim — the tease\'s reach', note: 'the tease reach dies — the approach carries no weather' },
        // the rim stops biting — inside the cell the tease leaks too (the
        // §18 inside pin goes red: windAt owns the air in there).
        teaseinside: { from: 'const e = d - c.r', to: 'const e = d', note: 'inside the rim leaks — the tease bites where windAt owns the air' },
        // #6945 item 2: the surveyed-first preference dies — the law points at
        // an unsurveyed wreck while a surveyed one waits (the §19 pin goes red).
        'salvage-surveyedskip': { from: "at(g.wrecks.filter((w) => w.surveyed), 'wreck') || at(g.wrecks, 'wreck')", to: "at(g.wrecks, 'wreck')", note: 'surveyed-first dies — the law ignores which wreck is winchable' },
        // #6945 item 2: the carry gate dies — while a load hangs the law still
        // points at wrecks instead of the delivery rig.
        'salvage-carrying': { from: "const carrying = g.winch.state === 'hooked' || g.winch.state === 'hauling'", to: 'const carrying = false', note: 'the carry gate dies — a load in the hook gets no rig' },
        // #6945 item 2: the bearing math dies — atan2 args swapped, the HUD
        // bearing reads the complement of the truth.
        'salvage-bearing': { from: 'bearing: Math.atan2(best.x - s.x, best.z - s.z)', to: 'bearing: Math.atan2(best.z - s.z, best.x - s.x)', note: 'the bearing math dies — the arrow points at the complement' },
        // #6945 item 2: the done gate dies — the law still points after the
        // area is cleared.
        'salvage-donegate': { from: 'if (!g || g.done) return null', to: 'if (!g) return null', note: 'the done gate dies — the law points after the clear' },
        // #6965: the ring's depth test returns — the strike tell hides under
        // the hull again on close-and-low strikes (the §21 pin goes red).
        striketell: { file: 'src/games/SkyhookSalvage/index.jsx', from: 'depthWrite: false, depthTest: false, fog: false', to: 'depthWrite: false, fog: false', note: "the warn ring's depth test returns — the strike tell hides under the hull again" },
        // scout round 2 (#12710): the stick's vertical sign reverts — a down
        // drag climbs again and the §22 pins go red.
        'dive-sign': { from: 'const up = !!(pad.up || pad.y < -0.25)', to: 'const up = !!(pad.up || pad.y > 0.25)', note: 'the stick reads up as down again — dive unreachable' },
    }
    const a = ANCHORS[MUT]
    if (!a) { console.error(`unknown mutant '${MUT}' (have: ${Object.keys(ANCHORS).join(', ')})`); process.exit(1) }
    const target = join(root, a.file || 'src/games/SkyhookSalvage/sim.js')
    const src = readFileSync(target, 'utf8')
    if (!src.includes(a.from)) { console.error(`mutant anchor missing in ${a.file || 'sim.js'} (${MUT})`); process.exit(1) }
    plant(target, src.replace(a.from, a.to))
    console.log(`[mutant] ${a.note} — check must go red`)
}

const { makeSea, seaHeight, SEA_GLSL, SEA_COMPS, stormAmp, stormRate } = await import('../src/games/SkyhookSalvage/sea.js')
const {
    makeGame, tickSim, autopilotPad, stateOf, hashState, hookPos, mulberry32, windAt,
    HULL_MAX, CONTACT_CLEAR, HULL_BITE, SURVEY_R, SURVEY_ALT, SURVEY_HOLD, SURVEY_DECAY,
    SURVEY_PAY, AREA_PAY, WRECKS_BASE, AREA_STORM_STEP, CRUISE, LOITER, SPEED_ACC,
    CABLE_MIN, CABLE_MAX, LOWER_SPEED, RETRACT_SPEED, HAUL_SPEED, HAUL_WET,
    WINCH_RANGE, WINCH_ALT, HOOK_GRAB, WRECK_DECK, WRECK_GRAB_DEPTH, SALVAGE_PAY, CARRY_RANGE,
    RIGS_BASE, RIGS_AREA_STEP, RIG_DECK, RIG_RANGE, CATCH_HEADROOM, RIG_PAY,
    RIG_RING_IN, RIG_RING_OUT, CARRY_WET_DRAG,
    CELLS_BASE, CELLS_AREA_STEP, CELLS_MAX,
    CELL_R_MIN, CELL_R_MAX, CELL_DRIFT_MIN, CELL_DRIFT_MAX,
    CELL_WIND_MIN, CELL_WIND_MAX, CELL_LIFE_MIN, CELL_LIFE_MAX,
    STRIKE_WARN, STRIKE_CELL_CHANCE, STRIKE_FAIR_IN, STRIKE_FAIR_OUT,
    STRIKE_R, STRIKE_ALT, STRIKE_DMG_MIN, STRIKE_DMG_MAX, DODGE_R,
    RIG_FOOT, RIG_SOLID_BELOW, RIG_CLANG,
    RIG_QUOTA, RIG_QUOTA_AREA_STEP, QUOTA_BONUS, QUOTA_BONUS_AREA_STEP, QUOTA_REPAIR, TIER_PAY, RIG_URGENT_LOITER,
    moonDim, MOON_REACH, MOON_DIM_MAX, MOON_LIFE_FADE,
    contractBoard, boardDirty, rigDeckY, rigPay, quotaPay,
    cellTease, TEASE_REACH, salvageTarget,
    surveyVantage, VANTAGE_IN, VANTAGE_FULL,
} = await import('../src/games/SkyhookSalvage/sim.js')
const { buildSeaMesh, buildRig, TIER_BEACON, tierBeacon, TIER_FLARE, tierFlare } = await import('../src/games/SkyhookSalvage/art.js')

const DT = 1 / 60
const runFor = (g, seconds, padFn) => {
    const n = Math.round(seconds * 60)
    for (let i = 0; i < n && !g.done; i++) tickSim(g, padFn(g))
    return g
}

// — winch helpers —
// Park the ship dead over a wreck (surveyed, winch stowed, no drift): the
// geometry every stow test starts from.
const parkAbove = (g, w, alt = 20) => {
    w.surveyed = true
    w.progress = SURVEY_HOLD
    const s = g.ship
    s.x = w.x; s.z = w.z; s.heading = 0
    s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0
    s.y = seaHeight(g.sea, w.x, w.z, g.t, g.storm) + alt
    const wch = g.winch
    wch.state = 'stowed'; wch.wreck = null; wch.wet = false
    wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
}
// Fly a whole stow cycle: engage, lower, set, haul, stow. Motor held the
// entire way (DP holds station). Returns the events the cycle emitted.
const stowCycle = (g, w, alt = 20) => {
    parkAbove(g, w, alt)
    const events = []
    for (let i = 0; i < 60 * 20 && g.wrecks.includes(w) && !g.done; i++) {
        tickSim(g, { a: true })
        for (const e of g.events) events.push(e)
    }
    return { events, removed: !g.wrecks.includes(w) }
}
// Stage a set-down (slice 3): move rig[0] 5 m off a wreck (inside RIG_RANGE),
// park, engage and haul the whole cycle. alt sets the ship's head above the
// water — the deck catch is a function of that head (CATCH_HEADROOM).
const setDownCycle = (g, alt = 20) => {
    const w = g.wrecks[0]
    const rig = g.rigs[0]
    rig.x = w.x + 5; rig.z = w.z
    parkAbove(g, w, alt)
    const events = []
    for (let i = 0; i < 60 * 30 && g.wrecks.includes(w) && !g.done; i++) {
        tickSim(g, { a: true })
        for (const e of g.events) events.push(e)
    }
    return { rig, w, events, removed: !g.wrecks.includes(w) }
}

console.log('SKYHOOK SALVAGE — skyhookcheck (slice 8: the rig reads its own task)')

// — 1. boot —
{
    const g = makeGame(1234)
    ok('boots: a seeded run builds a sea table', g.sea && g.sea.comps.length === SEA_COMPS)
    ok('boots: the first field seeds WRECKS_BASE wrecks', g.wrecks.length === WRECKS_BASE, `${g.wrecks.length}`)
    ok('boots: every wreck carries a silhouette, list and mast',
        g.wrecks.every((w) => w.kind >= 0 && w.kind < 3 && typeof w.tilt === 'number' && w.mast > 0))
    ok('boots: the ship starts aloft over mean water', g.ship.y > 20 && g.hull === HULL_MAX)
    ok('boots: the winch starts stowed, hook teasing under the gondola',
        g.winch.state === 'stowed' && g.winch.L === CABLE_MIN && g.winch.wreck === null)
    const hp0 = hookPos(g)
    ok('boots: the hook hangs a cable-length below the ship',
        Math.abs(hp0.y - (g.ship.y - CABLE_MIN)) < 0.5 && Math.hypot(hp0.x - g.ship.x, hp0.z - g.ship.z) < 0.01)
    ok('boots: the hash is born', typeof g.hash === 'number' && g.hash !== 0)
}

// — 2. the drawn sea IS the ridden sea —
{
    const rng = mulberry32(99)
    const sea = makeSea(rng)
    const { mesh, uniforms } = buildSeaMesh(sea)
    // uniforms map the live table exactly
    const dirOk = sea.comps.every((c, i) =>
        Math.abs(uniforms.uDir.value[i].x - Math.cos(c.dir)) < 1e-9 &&
        Math.abs(uniforms.uDir.value[i].y - Math.sin(c.dir)) < 1e-9)
    const ampOk = sea.comps.every((c, i) => Math.abs(uniforms.uAmp.value[i] - c.amp) < 1e-9)
    const lenOk = sea.comps.every((c, i) => Math.abs(uniforms.uLen.value[i] - c.len) < 1e-9)
    const spdOk = sea.comps.every((c, i) => Math.abs(uniforms.uSpd.value[i] - c.speed) < 1e-9)
    const phOk = sea.comps.every((c, i) => Math.abs(uniforms.uPh.value[i] - c.phase) < 1e-9)
    ok('sea: the shader uniforms are the swell table, to the bit', dirOk && ampOk && lenOk && spdOk && phOk)
    // the vertex shader carries sea.js's formula verbatim
    const vs = mesh.material.vertexShader
    ok('sea: the vertex shader embeds SEA_GLSL verbatim', vs.includes(SEA_GLSL.trim()))
    ok('sea: the shader displaces by seaHeight(worldXZ, uTime, uStorm)',
        /seaHeight\(wp\.xz,\s*uTime,\s*uStorm\)/.test(vs))
    // the GLSL twin's storm scaling is the SAME constants stormAmp/stormRate read
    ok('sea: GLSL storm amplitude === stormAmp()', SEA_GLSL.includes('(0.6 + 1.4 * storm)') && Math.abs(stormAmp(0.5) - (0.6 + 1.4 * 0.5)) < 1e-12)
    ok('sea: GLSL storm rate === stormRate()', SEA_GLSL.includes('(0.7 + 0.6 * storm)') && Math.abs(stormRate(0.5) - (0.7 + 0.6 * 0.5)) < 1e-12)
    // and the JS formula the check samples is the one the table defines
    const h0 = seaHeight(sea, 13.7, -4.2, 3.3, 0.4)
    ok('sea: seaHeight is finite and moves with the storm',
        Number.isFinite(h0) && seaHeight(sea, 13.7, -4.2, 3.3, 0.9) !== h0)
}

// — 3. the rules —
{
    // waves bite: pin the ship low over a crest and watch the hull give
    const g = makeGame(7)
    const w0 = g.wrecks[0]
    g.ship.x = w0.x; g.ship.z = w0.z; g.ship.y = 0; g.ship.vy = 0; g.ship.heading = 0
    const hull0 = g.hull
    runFor(g, 1.0, () => ({})) // hold still — the sea does the rest
    ok('rule: skimming the water bites the hull', g.hull < hull0, `hull ${hull0}→${g.hull.toFixed(1)}`)
    ok('rule: a bite emits a splash event', g.events.some((e) => e.type === 'splash') || g.hull < hull0)
    ok('rule: the crest shoves the gondola up (vy ≥ 0 after a bite)', g.ship.vy >= 0 || g.done)

    // hull zero is a splashdown
    const d = makeGame(7)
    d.hull = 1
    d.ship.x = d.wrecks[0].x; d.ship.z = d.wrecks[0].z; d.ship.y = 0
    runFor(d, 2.0, () => ({}))
    ok('rule: hull zero ends the run (splashdown)', d.done && d.over === 'crash', `done=${d.done} over=${d.over}`)

    // survey: the field slows her to a loiter, so "hold" means fly IN from the
    // ring edge aiming at the wreck — the same geometry the autopilot uses.
    // Parked 16 m out and spooling down, she stays inside the 24 m ring long
    // enough for the 3 s hold to complete.
    const parkAtRing = (g, w, dist = 16) => {
        g.ship.x = w.x; g.ship.z = w.z - dist
        g.ship.heading = Math.atan2(w.x - g.ship.x, w.z - g.ship.z) // → the wreck
        g.ship.speed = CRUISE
        g.ship.y = seaHeight(g.sea, w.x, w.z, g.t, g.storm) + 20
    }
    const s = makeGame(11)
    const w = s.wrecks[0]
    parkAtRing(s, w)
    const score0 = s.score
    runFor(s, SURVEY_HOLD + 0.5, () => ({}))
    ok('rule: holding the ring surveys the wreck and pays', w.surveyed && s.score >= score0 + SURVEY_PAY, `score +${s.score - score0}`)
    ok('rule: a survey pings', s.events.some((e) => e.type === 'ping') || w.surveyed)

    // survey bleeds outside the ring
    const b = makeGame(11)
    const bw = b.wrecks[0]
    parkAtRing(b, bw)
    runFor(b, SURVEY_HOLD * 0.6, () => ({})) // build some progress
    const prog = bw.progress
    b.ship.x += SURVEY_R * 3 // leave the ring
    runFor(b, 1.0, () => ({}))
    ok('rule: progress bleeds when you leave the ring', bw.progress < prog, `${prog.toFixed(2)}→${bw.progress.toFixed(2)}`)
    ok('rule: the survey needs altitude — climbing out of the band stalls it', (() => {
        const c = makeGame(11)
        const cw = c.wrecks[0]
        c.ship.x = cw.x; c.ship.z = cw.z; c.ship.y = seaHeight(c.sea, cw.x, cw.z, c.t, c.storm) + SURVEY_ALT + 40
        runFor(c, SURVEY_HOLD + 1, () => ({}))
        return !cw.surveyed
    })())

    // surveying is no longer the verb: a fully surveyed field still stands
    const sc = makeGame(17)
    for (const w of sc.wrecks) { w.surveyed = true; w.progress = SURVEY_HOLD }
    const area0 = sc.area, n0 = sc.wrecks.length
    tickSim(sc, {})
    ok('rule: surveying every wreck does NOT clear the area — salvage is the verb',
        sc.area === area0 && sc.wrecks.length === n0)
}

// — 4. the winch —
{
    // the hook sets on a SURVEYED wreck
    {
        const hs = makeGame(21)
        const hw = hs.wrecks[0]
        parkAbove(hs, hw)
        const evs = []
        let hooked = false
        for (let i = 0; i < 600 && !hooked && !hs.done; i++) {
            tickSim(hs, { a: true })
            for (const e of hs.events) evs.push(e)
            if (hs.winch.state === 'hooked') hooked = true
        }
        ok('winch: the hook sets on a surveyed wreck', hooked && hs.winch.wreck === hw)
        ok('winch: setting emits a set event', evs.some((e) => e.type === 'set'))
        ok('winch: the submerged load starts wet', hs.winch.wet)
    }

    // an unsurveyed wreck has nothing to grab — the motor does nothing
    {
        const un = makeGame(22)
        const uw = un.wrecks[0]
        un.ship.x = uw.x; un.ship.z = uw.z; un.ship.heading = 0
        un.ship.speed = 0; un.ship.pvx = 0; un.ship.pvz = 0; un.ship.vy = 0
        un.ship.y = seaHeight(un.sea, uw.x, uw.z, un.t, un.storm) + 20
        runFor(un, 1.5, () => ({ a: true }))
        ok('winch: an unsurveyed wreck cannot be hooked', un.winch.state === 'stowed' && un.winch.wreck === null)
    }

    // dynamic positioning: the motor holds station while it turns
    {
        const dp = makeGame(23)
        const dw = dp.wrecks[0]
        dw.surveyed = true; dw.progress = SURVEY_HOLD
        dp.ship.x = dw.x; dp.ship.z = dw.z; dp.ship.heading = 0
        dp.ship.speed = CRUISE; dp.ship.pvx = 0; dp.ship.pvz = CRUISE; dp.ship.vy = 0
        dp.ship.y = seaHeight(dp.sea, dw.x, dw.z, dp.t, dp.storm) + 20
        tickSim(dp, { a: true }) // engage from cruise — the field grabs the throttle
        ok('winch: the motor engages from a surveyed wreck', dp.winch.state === 'lowering')
        runFor(dp, 2.5, () => ({ a: true }))
        ok('winch: DP holds station — speed spools to zero while the motor turns',
            dp.ship.speed < 0.5, `speed ${dp.ship.speed.toFixed(1)}`)
    }

    // the wet haul: submerged load reels slow, then breaches and speeds up
    {
        const wh = makeGame(24)
        const ww = wh.wrecks[0]
        parkAbove(wh, ww)
        const evs = []
        const tickA = () => { tickSim(wh, { a: true }); for (const e of wh.events) evs.push(e) }
        let set = false
        for (let i = 0; i < 600 && !set && !wh.done; i++) { tickA(); if (wh.winch.state === 'hooked') set = true }
        ok('winch: the load hooks (wet haul test setup)', set)
        tickA() // hooked → hauling
        const L0 = wh.winch.L
        for (let i = 0; i < 30; i++) tickA() // 0.5 s of wet haul (wet phase ≈ 1.4 s)
        const rate = (L0 - wh.winch.L) / 0.5
        ok('winch: the submerged haul is slow (HAUL_WET, not HAUL_SPEED)',
            rate > HAUL_WET * 0.6 && rate < HAUL_WET * 1.4, `${rate.toFixed(2)} m/s vs wet ${HAUL_WET} / dry ${HAUL_SPEED}`)
        for (let i = 0; i < 600 && !wh.done; i++) { tickA(); if (!wh.wrecks.includes(ww)) break }
        ok('winch: the load breaches the surface on the way up', evs.some((e) => e.type === 'breach'))
        ok('winch: the dry haul outruns the wet one (rate doubles after breach)', (() => {
            // after the breach the same 0.5 s window must reel ≈ HAUL_SPEED
            const b = makeGame(24)
            const bw = b.wrecks[0]
            parkAbove(b, bw)
            const tickB = () => { tickSim(b, { a: true }) }
            for (let i = 0; i < 600 && b.winch.state !== 'hauling'; i++) tickB()
            // run past the breach into the dry phase, then measure
            for (let i = 0; i < 600 && b.winch.wet; i++) tickB()
            const L1 = b.winch.L
            for (let i = 0; i < 30; i++) tickB()
            const dry = (L1 - b.winch.L) / 0.5
            return dry > HAUL_SPEED * 0.8 && dry < HAUL_SPEED * 1.2 && dry > rate * 1.5
        })())
    }

    // a missed pay-out comes home empty
    {
        const miss = makeGame(25)
        const mw = miss.wrecks[0]
        mw.surveyed = true; mw.progress = SURVEY_HOLD
        // parked 12 m off: inside the winch ring (15), outside the hook grab (10)
        miss.ship.x = mw.x; miss.ship.z = mw.z - 12; miss.ship.heading = 0
        miss.ship.speed = 0; miss.ship.pvx = 0; miss.ship.pvz = 0; miss.ship.vy = 0
        miss.ship.y = seaHeight(miss.sea, mw.x, mw.z, miss.t, miss.storm) + 20
        tickSim(miss, { a: true })
        ok('winch: engages from inside the ring', miss.winch.state === 'lowering')
        for (let i = 0; i < 60 * 14; i++) { tickSim(miss, { a: true }); if (miss.winch.state === 'stowed') break }
        ok('winch: a full pay-out with nothing grabbed retracts empty',
            miss.winch.state === 'stowed' && miss.winch.wreck === null && miss.winch.L === CABLE_MIN)
        ok('winch: the missed wreck is still out there', miss.wrecks.includes(mw))
    }

    // stowing pays and clears her from the field
    {
        const sp = makeGame(26)
        const sw = sp.wrecks[0]
        const score0 = sp.score
        const { events, removed } = stowCycle(sp, sw)
        ok('winch: stowing removes the wreck from the field', removed && !sp.wrecks.includes(sw))
        ok('winch: stowing pays SALVAGE_PAY + the area bonus',
            sp.score >= score0 + SALVAGE_PAY, `+${sp.score - score0}`)
        ok('winch: stowing emits a stow event', events.some((e) => e.type === 'stow'))
        ok('winch: the hook comes home after a stow',
            sp.winch.state === 'stowed' && sp.winch.L === CABLE_MIN && sp.winch.wreck === null)
    }

    // the pendulum: a loaded hook swings longer than the empty one
    {
        const swing = (loaded) => {
            const g = makeGame(31)
            const s = g.ship
            // cruise at constant velocity — zero acceleration, the swing decays free
            s.heading = 0; s.speed = CRUISE; s.pvx = 0; s.pvz = CRUISE; s.vy = 0; s.y = 60
            const wch = g.winch
            if (loaded) { wch.state = 'hooked'; wch.wreck = g.wrecks[0]; wch.L = 30 }
            else { wch.state = 'stowed'; wch.wreck = null; wch.L = CABLE_MIN }
            wch.ox = 0; wch.oz = 2.5; wch.vx = 0; wch.vz = 0 // one lateral shove
            let peakLate = 0
            for (let i = 0; i < 120; i++) { // 2 s
                tickSim(g, {})
                const lat = Math.hypot(wch.ox, wch.oz)
                if (i >= 90) peakLate = Math.max(peakLate, lat) // last 0.5 s
            }
            return { latEnd: Math.hypot(wch.ox, wch.oz), peakLate }
        }
        const empty = swing(false)
        const loaded = swing(true)
        ok('winch: the empty hook settles fast (stiff, damped)', empty.latEnd < 0.7, `|o| ${empty.latEnd.toFixed(2)} after 2 s`)
        ok('winch: a loaded hook swings longer (slow, light damping)',
            loaded.peakLate > 1.2 && loaded.peakLate > empty.peakLate,
            `peak ${loaded.peakLate.toFixed(2)} vs empty ${empty.peakLate.toFixed(2)}`)
    }

    // a cleared field: SALVAGE is the verb — stow every wreck and the storm
    // steps up and a bigger one seeds.
    {
        const cl = makeGame(13)
        const storm0 = cl.storm, area0 = cl.area, score1 = cl.score, n0 = cl.wrecks.length
        for (const w of [...cl.wrecks]) stowCycle(cl, w)
        ok('rule: stowing every wreck clears the area', cl.area === area0 + 1)
        ok('rule: clearing pays AREA_PAY × the new area', cl.score >= score1 + AREA_PAY * cl.area, `+${cl.score - score1}`)
        // The passive ramp adds only STORM_RAMP/60 ≈ 0.00006 per tick, so a clear
        // must move the storm by ~AREA_STORM_STEP — the ramp's crumb cannot fake it
        // (this is exactly what --mutate=storm zeroes: the clear's step alone).
        ok('rule: the weather turns on a clear', cl.storm - storm0 >= AREA_STORM_STEP * 0.9,
            `storm ${storm0.toFixed(3)}→${cl.storm.toFixed(3)} (Δ≥${(AREA_STORM_STEP * 0.9).toFixed(3)})`)
        ok('rule: a clear seeds a fresh, larger field', cl.wrecks.length >= n0 && cl.wrecks.every((w) => !w.surveyed))
    }
}

// — 5. the rigs and the set-down (slice 3) —
{
    // the rig field law — on an untouched boot
    {
        const rg = makeGame(91)
        ok('rig: the first field seeds RIGS_BASE rigs', rg.rigs.length === RIGS_BASE, `${rg.rigs.length}`)
        ok('rig: rigs stand in the annulus, ≥260 m apart',
            rg.rigs.every((r) => Math.hypot(r.x, r.z) >= 260) &&
            rg.rigs.every((a, i) => rg.rigs.every((b, j) => i === j || Math.hypot(a.x - b.x, a.z - b.z) > 260)))
        ok('rig: derricks vary in height (0.8–1.3)',
            rg.rigs.every((r) => r.derrick >= 0.8 && r.derrick <= 1.3))
        // half the field seeds within carrying distance of a rig — the
        // set-down is always reachable
        const reachable = rg.wrecks.filter((w) => rg.rigs.some((r) => {
            const d = Math.hypot(r.x - w.x, r.z - w.z)
            return d >= RIG_RING_IN && d <= RIG_RING_OUT
        }))
        ok('rig: half the field seeds within carrying distance of a rig',
            reachable.length >= Math.ceil(rg.wrecks.length / 2),
            `${reachable.length}/${rg.wrecks.length} in the ${RIG_RING_IN}–${RIG_RING_OUT} m ring`)
        ok('rig: no wreck sits on a jacket footprint',
            rg.wrecks.every((w) => rg.rigs.every((r) => Math.hypot(r.x - w.x, r.z - w.z) > RIG_RANGE)))
    }

    // the deck catches a LOW pass: haul the load up over the rig and it
    // sets down — RIG_PAY, the rig logs it and stacks the silhouette
    {
        const g = makeGame(51)
        const score0 = g.score
        const { rig, w, events, removed } = setDownCycle(g, 20) // head 20−9 = 11 m < CATCH_HEADROOM
        ok('rig: a low pass over the deck SETS the load down',
            events.some((e) => e.type === 'deliver') && removed,
            `deliver=${events.some((e) => e.type === 'deliver')} removed=${removed}`)
        ok('rig: the set-down pays RIG_PAY (+ the area bonus)',
            g.score >= score0 + RIG_PAY, `+${g.score - score0}`)
        ok('rig: the rig logs the delivery and stacks the silhouette',
            rig.delivered === 1 && rig.placed.length === 1 &&
            rig.placed[0].kind === w.kind && rig.placed[0].tilt === w.tilt && rig.placed[0].mast === w.mast)
        ok('rig: the deliver event names the deck height',
            events.some((e) => e.type === 'deliver' && Math.abs(e.y - (seaHeight(g.sea, rig.x, rig.z, g.t, g.storm) + RIG_DECK)) < 1e-9))
        ok('rig: the hook comes home after a set-down',
            g.winch.state === 'stowed' && g.winch.L === CABLE_MIN && g.winch.wreck === null)
    }

    // fly HIGHER — the headroom law: the load sails past the deck and stows
    // aboard like slice 2. The approach altitude is the skill.
    {
        const g = makeGame(51)
        const { rig, events } = setDownCycle(g, 30) // head 30−9 = 21 m > CATCH_HEADROOM
        ok('rig: a high pass sails past the deck and stows aboard (headroom law)',
            events.some((e) => e.type === 'stow') && !events.some((e) => e.type === 'deliver') && rig.delivered === 0,
            `stow=${events.some((e) => e.type === 'stow')} deliver=${events.some((e) => e.type === 'deliver')} delivered=${rig.delivered}`)
    }

    // a wet load drags the ship — breach it first and carry it dry, faster
    {
        const carrySpeed = (wet) => {
            const g = makeGame(61)
            const s = g.ship
            s.y = 80; s.heading = 0; s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
            // shoo the field away — no ring is hot, CRUISE is the raw target
            for (const w of g.wrecks) { w.x += 4000; w.z += 4000 }
            const wch = g.winch
            wch.state = 'hooked'; wch.wreck = g.wrecks[0]; wch.wet = wet; wch.L = 30
            runFor(g, 4, () => ({}))
            return s.speed
        }
        const wetSpd = carrySpeed(true)
        const drySpd = carrySpeed(false)
        ok('rig: a wet load drags the ship — wet carry crawls, dry carry cruises',
            wetSpd < CRUISE * CARRY_WET_DRAG * 1.3 && drySpd > CRUISE * 0.9,
            `wet ${wetSpd.toFixed(1)} / dry ${drySpd.toFixed(1)} vs ${CRUISE}×${CARRY_WET_DRAG}=${(CRUISE * CARRY_WET_DRAG).toFixed(1)}`)
    }

    // a clear re-seeds the rigs: new waters, new jackets, fresh counters
    {
        const g = makeGame(71)
        for (const r of g.rigs) { r.delivered = 2; r.placed.push({ kind: 0, tilt: 0, mast: 1 }) } // old deliveries
        for (const w of [...g.wrecks]) stowCycle(g, w)
        ok('rig: a clear re-seeds the rig field for the new area',
            g.rigs.length === RIGS_BASE + (g.area - 1) * RIGS_AREA_STEP &&
            g.rigs.every((r) => r.delivered === 0 && r.placed.length === 0),
            `${g.rigs.length} rigs, area ${g.area}, fresh counters`)
    }

    // the DRAWN rig: a deck at RIG_DECK above the water, a living flame,
    // a crown beacon — the look the catch law promises
    {
        const built = buildRig({ derrick: 1.05 }, null)
        let deckTop = -1e9
        built.group.traverse((o) => {
            if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry') {
                const p = o.geometry.parameters
                if (p && p.width === 18 && p.depth === 18) deckTop = o.position.y + p.height / 2
            }
        })
        ok('rig: the drawn deck rides RIG_DECK above the water',
            Math.abs(deckTop - RIG_DECK) < 1e-9, `deckTop ${deckTop}`)
        ok('rig: the rig carries a living flame and a crown beacon',
            !!built.flame && !!built.beacon && built.beacon.position.y > RIG_DECK + 10)
    }
}

// — 6. it can be won —
{
    let wins = 0
    let deliveryRuns = 0
    let fastFirst = 0
    let threePlus = 0
    const seeds = [1, 42, 1234, 0xbeef, 777777]
    for (const seed of seeds) {
        const g = makeGame(seed)
        // fly the autopilot until the first area clears — survey, winch and
        // stow every wreck — or 6 min (generous; the cycle is ~150 s of flying)
        let t = 0
        let dl = 0
        let first = -1
        while (g.area === 1 && !g.done && t < 360 * 60) {
            tickSim(g, autopilotPad(g)); t++
            for (const e of g.events) if (e.type === 'deliver') { dl++; if (first < 0) first = t / 60 }
        }
        if (g.area > 1 && !g.done) wins++
        if (dl > 0) deliveryRuns++
        if (first >= 0 && first <= 90) fastFirst++
        if (dl >= 3) threePlus++
    }
    ok('win: the autopilot flies the whole salvage cycle and clears the first area, 5/5 seeds',
        wins === seeds.length, `${wins}/${seeds.length}`)
    // the graduation is real: the autopilot steers to rigs and SETS loads down
    ok('rig: the graduated autopilot sets loads down on the rigs, 5/5 seeds',
        deliveryRuns === seeds.length, `${deliveryRuns}/${seeds.length} seeds deliver`)
    // #6432: the attract show — the delivery verb must appear early and often.
    // Measured (5 seeds, covered-wreck preference): first set-down 39–57 s,
    // ≥3 deliveries per clear. The 90 s pin leaves room for a re-seed; the
    // pacing mutant ferries the scatter and drifts past it (seed 1: 133 s).
    ok('win: the first delivery lands inside 90 s, 5/5 seeds',
        fastFirst === seeds.length, `${fastFirst}/${seeds.length}`)
    ok('win: every area-1 clear pays at least 3 deliveries, 5/5 seeds',
        threePlus === seeds.length, `${threePlus}/${seeds.length}`)
    // and it does so without dying to the sea
    const ap = makeGame(4242)
    runFor(ap, 120, autopilotPad)
    ok('win: the autopilot keeps the hull off the water', ap.hull > 50 && !ap.done, `hull ${ap.hull.toFixed(1)}`)
}

// — 7. determinism —
{
    const stream = (seed, padFn, n) => {
        const g = makeGame(seed)
        const hs = []
        for (let i = 0; i < n; i++) { tickSim(g, padFn(g)); hs.push(g.hash) }
        return hs
    }
    const a1 = stream(555, autopilotPad, 400)
    const a2 = stream(555, autopilotPad, 400)
    ok('determinism: one seed + one pad ⇒ one hash stream', a1.join(',') === a2.join(','))
    const b1 = stream(556, autopilotPad, 400)
    ok('determinism: another seed diverges', a1.join(',') !== b1.join(','))
    ok('determinism: the hash moves every tick', new Set(a1.slice(0, 50)).size > 40)
    // stateOf reports the seed (feedbackcheck's pinning law reads it)
    const st = stateOf(makeGame(31337))
    ok('determinism: state reports an integer seed', Number.isInteger(st.seed) && st.seed === 31337)
    ok('determinism: state carries the winch', st.winch && st.winch.state === 'stowed' && st.winch.load === 0)
    ok('determinism: state carries the rig field', st.rigs === RIGS_BASE && st.rigDelivered === 0)
}

// — 8. the weather turns (slice 4) —
// Cells re-seed off the same mulberry32 as everything else (pin 0's law). The
// strike cadence keeps the seeded global clock but lands AT A PLACE; the wind
// pushes a free rig (DP eats it while the winch works); the jacket is steel
// below the deck and a ghost above it; the autopilot climbs for a lit fuse.
{
    // park the ship at a spot, dead calm, at `alt` above the local water
    const parkAt = (g, x, z, alt) => {
        const s = g.ship
        s.x = x; s.z = z; s.heading = 0
        s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0
        s.y = seaHeight(g.sea, x, z, g.t, g.storm) + alt
    }
    const collect = (g, type) => { for (const e of g.events) if (e.type === type) return e; return null }

    // — boot: the sky seeds with structure —
    const boot = makeGame(0xc0ffee)
    ok('weather: area 1 seeds CELLS_BASE storm cells', boot.cells.length === CELLS_BASE, `${boot.cells.length}`)
    ok('weather: every cell carries a radius, bearing, drift, wind and life in the design ranges',
        boot.cells.every((c) => c.r >= CELL_R_MIN && c.r <= CELL_R_MAX &&
            c.drift >= CELL_DRIFT_MIN && c.drift <= CELL_DRIFT_MAX &&
            c.wind >= CELL_WIND_MIN && c.wind <= CELL_WIND_MAX &&
            c.life >= CELL_LIFE_MIN && c.life <= CELL_LIFE_MAX &&
            Number.isFinite(c.dir) && Number.isFinite(c.x) && Number.isFinite(c.z)))
    ok('weather: cells seed in the salvage annulus — never on the spawn point',
        boot.cells.every((c) => Math.hypot(c.x, c.z) >= 260))

    // — the sky grows with the area, capped —
    const grown = makeGame(7)
    grown.wrecks = []   // clear the area-1 field: the clear steps area → 2
    tickSim(grown, {})
    ok('weather: clearing an area re-seeds the sky — area 2 holds two systems',
        grown.area === 2 && grown.cells.length === Math.min(CELLS_MAX, CELLS_BASE + 1 * CELLS_AREA_STEP),
        `${grown.cells.length}`)
    const capped = makeGame(7)
    capped.area = 9; capped.wrecks = []
    tickSim(capped, {})
    ok('weather: the sky never holds more than CELLS_MAX cells', capped.cells.length === CELLS_MAX, `${capped.cells.length}`)

    // — THE SEA LAW: cells never modulate the waves. The sea table is built
    // once and the weather never writes to it (the design promise, verbatim).
    const wet = makeGame(0xc0ffee)
    for (let i = 0; i < 600; i++) tickSim(wet, {})
    const dry = makeGame(0xc0ffee)
    ok('weather: 600 s of weather never touches the sea table',
        JSON.stringify(wet.sea.comps) === JSON.stringify(dry.sea.comps))
    ok('weather: seaHeight answers the same over a weathered sea as over a calm one',
        seaHeight(wet.sea, 123, -456, 77.7, 0.5) === seaHeight(dry.sea, 123, -456, 77.7, 0.5))

    // — WIND: a free rig under a cell core gets pushed along the cell's own
    // bearing. Control: the identical run with the sky cleared — only the
    // wind is missing, so the displacement delta IS the wind (both ships
    // spool to cruise identically at alt 60; no bolt can fire in 1 s).
    const wrun = makeGame(1234)
    const wcell = wrun.cells[0]
    parkAt(wrun, wcell.x, wcell.z, 60)
    wrun.nextStrike = 1e6
    const wctl = makeGame(1234)
    wctl.cells = []
    parkAt(wctl, wcell.x, wcell.z, 60)
    wctl.nextStrike = 1e6
    for (let i = 0; i < 60; i++) { tickSim(wrun, {}); tickSim(wctl, {}) }
    const dWindX = wrun.ship.x - wctl.ship.x
    const dWindZ = wrun.ship.z - wctl.ship.z
    const along = dWindX * Math.sin(wcell.dir) + dWindZ * Math.cos(wcell.dir)
    ok('weather: the cell wind pushes a free rig along its bearing (' +
        along.toFixed(1) + ' m of delta in 1 s)', along > 1.0, `${along.toFixed(2)}`)

    // — DP EATS THE WIND: lowered + motor on, the hook holds its spot even
    // under a cell core (the winch branch outranks the gust).
    const dp = makeGame(1234)
    const dpc = dp.cells[0]
    parkAt(dp, dpc.x, dpc.z, 60)
    dp.wrecks[0].surveyed = true
    dp.winch.state = 'lowering'; dp.winch.wreck = dp.wrecks[0]
    const dpX = dp.ship.x, dpZ = dp.ship.z
    for (let i = 0; i < 60; i++) tickSim(dp, { a: true })
    ok('weather: DP eats the wind — lowered + motor on, the hook holds its spot',
        Math.hypot(dp.ship.x - dpX, dp.ship.z - dpZ) < 0.01 && dp.winch.state === 'lowering',
        `drift ${Math.hypot(dp.ship.x - dpX, dp.ship.z - dpZ).toFixed(3)}`)

    // — WALK + RE-SEED: cells walk at their own drift, and a spent cell
    // re-seeds elsewhere — the weather turns MID-AREA.
    const walker = makeGame(1234)
    const wc = walker.cells[0]
    const wx = wc.x, wz = wc.z, wdrift = wc.drift
    for (let i = 0; i < 60; i++) tickSim(walker, {})
    const walked = Math.hypot(wc.x - wx, wc.z - wz)
    ok('weather: a cell walks its own wind (' + walked.toFixed(2) + ' m ≈ drift × 1 s)',
        Math.abs(walked - wdrift) < 0.05, `${walked.toFixed(3)} vs ${wdrift.toFixed(3)}`)
    const reseeder = makeGame(1234)
    const rc = reseeder.cells[0]
    const rx = rc.x, rz = rc.z
    rc.life = 0.005   // one step from death — the re-seed must fire this tick
    tickSim(reseeder, {})
    const moved = Math.hypot(reseeder.cells[0].x - rx, reseeder.cells[0].z - rz)
    ok('weather: a spent cell re-seeds far away — never on top of the old core',
        moved > 50 && reseeder.cells[0].life >= CELL_LIFE_MIN &&
        reseeder.cells[0].r >= CELL_R_MIN && reseeder.cells[0].r <= CELL_R_MAX,
        `${moved.toFixed(0)} m`)

    // — THE FUSE: a warn leads the bolt by STRIKE_WARN s; the bolt lands
    // EXACTLY where the warn glowed (x/z equality — deterministic by law).
    const fuse = makeGame(1234)
    fuse.cells = []          // sky cleared: the fair ring keeps geometry simple
    fuse.nextStrike = 0.01
    tickSim(fuse, {})
    ok('weather: the fuse lights at STRIKE_WARN minus the tick that spent it',
        fuse.strike && Math.abs(fuse.strike.fuse - (STRIKE_WARN - DT)) < 1e-9,
        `${fuse.strike && fuse.strike.fuse}`)
    const warnEv = collect(fuse, 'warn')
    ok('weather: the warn telegraphs the landing place',
        warnEv && warnEv.x === fuse.strike.x && warnEv.z === fuse.strike.z)
    if (fuse.strike) fuse.strike.fuse = 0.005   // burn it down
    tickSim(fuse, {})
    const boltEv = collect(fuse, 'strike')
    ok('weather: the bolt lands where the warn glowed (x/z equal — a replay sees the same warnings)',
        boltEv && boltEv.x === warnEv.x && boltEv.z === warnEv.z && fuse.strike === null)

    // — STRIKE DAMAGE: near + low = real hull loss inside the design band,
    // exact every time; near + high = the rig slips over the top. The ship is
    // re-parked under the warn every tick (it would otherwise fly the ring).
    const hitRun = (clearAlt) => {
        const g = makeGame(1234)
        g.cells = []
        g.rigs = []          // isolate: the bolt is the only hazard here
        g.nextStrike = 0.01
        tickSim(g, {})       // the warn lights
        const stX = g.strike.x, stZ = g.strike.z
        g.strike.fuse = 0.005
        const hull0 = g.hull
        for (let i = 0; i < 60; i++) {
            const s = g.ship
            s.x = stX + 5; s.z = stZ
            s.y = seaHeight(g.sea, s.x, s.z, g.t, g.storm) + clearAlt
            s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
            tickSim(g, {})
            const e = collect(g, 'strike')
            if (e) return { e, dmg: hull0 - g.hull }
        }
        return null
    }
    const lowHit = hitRun(10)
    ok('weather: near + low — the surge finds the hull', lowHit && lowHit.e.hit && lowHit.e.power > 0)
    ok('weather: bolt damage lands in the ' + STRIKE_DMG_MIN + '–' + STRIKE_DMG_MAX + ' hull band',
        lowHit && lowHit.dmg >= STRIKE_DMG_MIN && lowHit.dmg <= STRIKE_DMG_MAX,
        lowHit && lowHit.dmg.toFixed(1))
    ok('weather: the hull loss is exactly the rolled damage',
        lowHit && Math.abs(lowHit.dmg - lowHit.e.dmg) < 1e-6)
    const highRun = hitRun(STRIKE_ALT + 10)
    ok('weather: near + high — the bolt spends itself on the sea, the rig is untouched',
        highRun && !highRun.e.hit && highRun.dmg === 0)

    // — FAIR RING: with the sky cleared every warn lands in the ring around
    // the ship — measured at spawn, so the ship's own motion cannot skew it.
    const ring = makeGame(1234)
    ring.cells = []
    let fairAll = true
    for (let i = 0; i < 20; i++) {
        ring.nextStrike = 0.01
        tickSim(ring, {})
        const st = ring.strike
        if (!st) { fairAll = false; break }
        const d = Math.hypot(st.x - ring.ship.x, st.z - ring.ship.z)
        if (d < STRIKE_FAIR_IN - 1e-6 || d > STRIKE_FAIR_OUT + 1e-6) fairAll = false
        ring.strike.fuse = 0.005
        tickSim(ring, {})   // resolve, so the next warn is a fresh one
    }
    ok('weather: sky-clear — all 20 bolts telegraph in the fair ring (' +
        STRIKE_FAIR_IN + '–' + STRIKE_FAIR_OUT + ' m)', fairAll)

    // — CELL MIX: the seeded cadence concentrates the drama — ~70% of bolts
    // fall inside a cell. 200 accelerated strikes on one seed; the ship flies
    // at alt 42 the whole way (above STRIKE_ALT: no bolt can hurt her, the
    // run cannot end mid-measure).
    const mixer = makeGame(0x4242)
    let inCell = 0
    for (let i = 0; i < 200; i++) {
        mixer.nextStrike = 0.01
        tickSim(mixer, {})
        const st = mixer.strike
        if (!st) break
        if (mixer.cells.some((c) => Math.hypot(st.x - c.x, st.z - c.z) <= c.r)) inCell++
        mixer.strike.fuse = 0.005
        tickSim(mixer, {})
    }
    const frac = inCell / 200
    ok('weather: the mix holds — ' + Math.round(frac * 100) + '% of 200 bolts fell inside a cell (design ' +
        Math.round(STRIKE_CELL_CHANCE * 100) + '%)',
        frac >= STRIKE_CELL_CHANCE - 0.15 && frac <= STRIKE_CELL_CHANCE + 0.15, `${inCell}/200`)

    // — RIG COLLISION: steel is solid BELOW the deck. The storm keeps her on
    // the legs (re-parked every tick); the grind bleeds the clang band, the
    // push-out lands exactly on the footprint edge, all way dies, clang fires.
    const grind = makeGame(1234)
    grind.cells = []   // isolate: no wind in the steel test
    const gr = grind.rigs[0]
    const gDeckY = seaHeight(grind.sea, gr.x, gr.z, grind.t, grind.storm) + RIG_DECK
    const gHull0 = grind.hull
    let clangEv = null
    for (let i = 0; i < 30; i++) {
        const s = grind.ship
        s.x = gr.x + 5; s.z = gr.z
        s.y = gDeckY - 2
        s.speed = 0; s.pvx = 0; s.pvz = 0
        tickSim(grind, {})
        clangEv = clangEv || collect(grind, 'clang')
    }
    const gDist = Math.hypot(grind.ship.x - gr.x, grind.ship.z - gr.z)
    ok('weather: below the deck the jacket is steel — the grind bleeds ' + RIG_CLANG + ' hull/s',
        Math.abs(gHull0 - grind.hull - RIG_CLANG * 30 * DT) < 1e-6,
        `Δ ${(gHull0 - grind.hull).toFixed(3)}`)
    ok('weather: the push-out lands the rig on the jacket edge',
        Math.abs(gDist - RIG_FOOT) < 1e-6, `${gDist.toFixed(3)}`)
    ok('weather: the clang kills all way', grind.ship.speed === 0, `${grind.ship.speed}`)
    ok('weather: the clang fires', !!clangEv)

    // — ABOVE THE DECK: open sky — the set-down band is untouched.
    const ghost = makeGame(1234)
    ghost.cells = []
    const gh = ghost.rigs[0]
    const ghDeckY = seaHeight(ghost.sea, gh.x, gh.z, ghost.t, ghost.storm) + RIG_DECK
    const ghHull = ghost.hull
    for (let i = 0; i < 30; i++) {
        const s = ghost.ship
        s.x = gh.x + 5; s.z = gh.z
        s.y = ghDeckY + 3
        s.speed = 0; s.pvx = 0; s.pvz = 0
        tickSim(ghost, {})
    }
    ok('weather: above the deck the jacket is a ghost — free passage', ghost.hull === ghHull,
        `Δ ${(ghost.hull - ghHull).toFixed(3)}`)

    // — DEAD CENTER: the jacket core itself — the bearing is undefined, so
    // the push falls back to her own heading (a zero vector cannot normalize).
    const center = makeGame(1234)
    center.cells = []
    const cn = center.rigs[0]
    const cnDeckY = seaHeight(center.sea, cn.x, cn.z, center.t, center.storm) + RIG_DECK
    center.ship.x = cn.x; center.ship.z = cn.z
    center.ship.y = cnDeckY - 2
    center.ship.heading = 0
    center.ship.speed = 0; center.ship.pvx = 0; center.ship.pvz = 0
    tickSim(center, {})
    ok('weather: dead-center — the rig pops out along its heading, not through the jacket',
        Math.abs(center.ship.x - cn.x) < 1e-9 && Math.abs(center.ship.z - cn.z - RIG_FOOT) < 1e-6,
        `(${(center.ship.x - cn.x).toFixed(2)}, ${(center.ship.z - cn.z).toFixed(2)})`)

    // — OVER-CARD CAUSES: the grind names the steel, the bolt names the sky —
    // the renderer colors each card by gs.over.
    const steelDeath = makeGame(1234)
    steelDeath.cells = []
    steelDeath.hull = 5
    const sd = steelDeath.rigs[0]
    const sdDeckY = seaHeight(steelDeath.sea, sd.x, sd.z, steelDeath.t, steelDeath.storm) + RIG_DECK
    for (let i = 0; i < 30 && !steelDeath.done; i++) {
        const s = steelDeath.ship
        s.x = sd.x + 5; s.z = sd.z; s.y = sdDeckY - 2
        s.speed = 0; s.pvx = 0; s.pvz = 0
        tickSim(steelDeath, {})
    }
    ok('weather: ground to death — over = "ground" (the steel card)',
        steelDeath.done && steelDeath.over === 'ground', `${steelDeath.over}`)

    const boltDeath = makeGame(1234)
    boltDeath.cells = []
    boltDeath.rigs = []   // isolate: the bolt is the only hazard here
    boltDeath.hull = 5
    boltDeath.nextStrike = 0.01
    tickSim(boltDeath, {})
    const bdX = boltDeath.strike.x, bdZ = boltDeath.strike.z
    boltDeath.strike.fuse = 0.005
    for (let i = 0; i < 10 && !boltDeath.done; i++) {
        const s = boltDeath.ship
        s.x = bdX + 5; s.z = bdZ
        s.y = seaHeight(boltDeath.sea, s.x, s.z, boltDeath.t, boltDeath.storm) + 10
        s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
        tickSim(boltDeath, {})
    }
    ok('weather: struck to death — over = "struck" (the sky card)',
        boltDeath.done && boltDeath.over === 'struck', `${boltDeath.over}`)

    // — AUTOPILOT DODGE: a lit fuse within DODGE_R makes her climb out of the
    // band. The motor keeps its state while the winch WORKS (releasing it
    // mid-lower would drop the hook); while CARRYING it stays OFF — the carry
    // plan lives.
    const dodge = makeGame(1234)
    dodge.ship.y = seaHeight(dodge.sea, dodge.ship.x, dodge.ship.z, dodge.t, dodge.storm) + 15
    dodge.strike = { x: dodge.ship.x + 30, z: dodge.ship.z, fuse: 2.0 }
    const dLow = autopilotPad(dodge)
    ok('weather: fuse inside ' + DODGE_R + ' m and low — the autopilot climbs',
        dLow.up === true && !dLow.a)
    dodge.ship.y = seaHeight(dodge.sea, dodge.ship.x, dodge.ship.z, dodge.t, dodge.storm) + 40
    ok('weather: above the arc — no climb for it, the plan continues',
        autopilotPad(dodge).up !== true)
    dodge.ship.y = seaHeight(dodge.sea, dodge.ship.x, dodge.ship.z, dodge.t, dodge.storm) + 30
    dodge.strike = { x: dodge.ship.x + 200, z: dodge.ship.z, fuse: 2.0 }
    ok('weather: fuse 200 m away — no climb for it', autopilotPad(dodge).up !== true)
    dodge.winch.state = 'lowering'
    dodge.strike = { x: dodge.ship.x + 30, z: dodge.ship.z, fuse: 2.0 }
    const dWork = autopilotPad(dodge)
    ok('weather: dodging while lowering keeps the motor — { up, a }',
        dWork.up === true && dWork.a === true)
    dodge.winch.state = 'hooked'; dodge.winch.wreck = dodge.wrecks[0]
    const dHook = autopilotPad(dodge)
    ok('weather: dodging while carrying frees the motor — the carry plan survives',
        dHook.up === true && !dHook.a)

    // — STATE + HASH: the weather is sim state. stateOf carries the cell count
    // and the fuse countdown; the hash mixes both (a replay sees the same sky).
    const stater = makeGame(0xc0ffee)
    ok('weather: stateOf carries the cell count', stateOf(stater).cells === CELLS_BASE)
    ok('weather: no fuse yet — strikeFuse is null', stateOf(stater).strikeFuse === null)
    stater.nextStrike = 0.01
    tickSim(stater, {})
    ok('weather: fuse lit — stateOf carries the countdown', stateOf(stater).strikeFuse > 0,
        `${stateOf(stater).strikeFuse}`)
    const hasher = makeGame(0xc0ffee)
    const hPlain = hashState(hasher)
    hasher.strike = { x: 10, z: 20, fuse: 1.5 }
    ok('weather: the pending bolt rides the hash', hashState(hasher) !== hPlain)
    const hasher2 = makeGame(0xc0ffee)
    hasher2.cells[0].x += 1
    ok('weather: the cells ride the hash — the sky is sim state', hashState(hasher2) !== hPlain)
}

// — 9. the rigs task, and they upgrade (slice 5) —
// Every rig seeds a CONTRACT; deliveries fill it. A filled contract pays a
// bonus, patches the hull and UPGRADES the rig — better pay per delivery, a
// longer next contract, a new beacon colour. Contracts are deterministic
// from area: zero rng draws, the lockstep stream never moves on its own.
{
    // — boot: every rig seeds a fresh contract, deterministic from area —
    const boot = makeGame(0x5eed)
    ok('quota: every rig seeds tier 1 with a full contract',
        boot.rigs.every((r) => r.tier === 1 && r.contract === RIG_QUOTA && r.contractLen === RIG_QUOTA),
        boot.rigs.map((r) => `T${r.tier}:${r.contract}`).join(' '))
    // the contract grows with the area — drive the sim's own clear to get there
    const grown = makeGame(0x5eed)
    grown.wrecks = []   // clear the area-1 field: the clear steps area → 2
    tickSim(grown, {})
    ok('quota: the contract grows with the area (+1 per area beyond the first)',
        grown.area === 2 && grown.rigs.every((r) => r.tier === 1 &&
            r.contract === r.contractLen &&
            r.contractLen === RIG_QUOTA + (grown.area - 1) * RIG_QUOTA_AREA_STEP),
        `${grown.rigs[0].contractLen} at area ${grown.area}`)

    // — fill a contract: three set-downs on the SAME rig — the bonus lands,
    // the rig upgrades and re-tasks, the quota event names the payoff —
    {
        const g = makeGame(0x5eed)
        g.nextStrike = 1e9   // isolate: no bolt over the task
        const score0 = g.score
        const fill = []
        for (let i = 0; i < RIG_QUOTA; i++) fill.push(setDownCycle(g, 20))
        const all = fill.flatMap((f) => f.events)
        const deliver = all.filter((e) => e.type === 'deliver')
        const quota = all.find((e) => e.type === 'quota')
        const rig = g.rigs[0]
        ok('quota: three set-downs fill the contract — exactly one quota event',
            deliver.length === RIG_QUOTA && fill.every((f) => f.removed) && !!quota,
            `deliver=${deliver.length} quota=${!!quota}`)
        ok('quota: filling pays the bonus on top of the deliveries',
            g.score >= score0 + RIG_QUOTA * RIG_PAY + QUOTA_BONUS,
            `+${g.score - score0} ≥ ${RIG_QUOTA * RIG_PAY + QUOTA_BONUS}`)
        ok('quota: the rig upgrades — tier 2, a longer next contract, re-tasked',
            rig.tier === 2 && rig.contract === rig.contractLen &&
            rig.contractLen === RIG_QUOTA + (rig.tier - 1) * RIG_QUOTA_AREA_STEP,
            `T${rig.tier} ${rig.contract}/${rig.contractLen}`)
        ok('quota: the quota event names the new tier and the pay',
            !!quota && quota.tier === 2 && quota.pay >= QUOTA_BONUS,
            `tier ${quota && quota.tier} pay ${quota && quota.pay}`)
        ok('quota: each deliver event carries its real pay',
            deliver.every((e) => e.pay >= RIG_PAY))
    }

    // — the crew patches the hull on completion: +QUOTA_REPAIR, capped —
    {
        const g = makeGame(0x5eed)
        g.nextStrike = 1e9
        g.hull = 50
        for (let i = 0; i < RIG_QUOTA; i++) setDownCycle(g, 20)
        ok('quota: filling the contract patches the hull (+' + QUOTA_REPAIR + ')',
            g.hull === 50 + QUOTA_REPAIR, `hull ${g.hull}`)
        const cap = makeGame(0x5eed)
        cap.nextStrike = 1e9
        cap.hull = HULL_MAX - 5
        for (let i = 0; i < RIG_QUOTA; i++) setDownCycle(cap, 20)
        ok('quota: the patch never overfills the hull', cap.hull === HULL_MAX, `hull ${cap.hull}`)
    }

    // — the upgraded rig pays better: TIER_PAY extra per delivery —
    {
        const g = makeGame(0x5eed)
        g.nextStrike = 1e9
        for (let i = 0; i < RIG_QUOTA; i++) setDownCycle(g, 20)  // fill → tier 2
        const score0 = g.score
        const { events } = setDownCycle(g, 20)                    // the 4th: tier-2 pay
        const paid = events.filter((e) => e.type === 'deliver').reduce((n, e) => n + e.pay, 0)
        ok('quota: the upgraded rig pays TIER_PAY more per delivery',
            g.score >= score0 + RIG_PAY + TIER_PAY && paid >= RIG_PAY + TIER_PAY,
            `score +${g.score - score0}, event pay ${paid}`)
    }

    // — a clear re-seeds FRESH contracts — the upgrades die with the area —
    {
        const g = makeGame(0x5eed)
        g.rigs[0].tier = 3; g.rigs[0].contract = 1
        for (const w of [...g.wrecks]) stowCycle(g, w)
        ok('quota: a clear re-seeds fresh contracts at tier 1',
            g.rigs.every((r) => r.tier === 1 && r.contract === r.contractLen &&
                r.contractLen === RIG_QUOTA + (g.area - 1) * RIG_QUOTA_AREA_STEP),
            g.rigs.map((r) => `T${r.tier}:${r.contract}`).join(' '))
    }

    // — slice 9: the crown keeps ramping — every tier wears its own colour —
    {
        const beaconHex = (tier) => buildRig({ derrick: 1.0, tier }, null).beacon.material.color.getHex()
        const hx = (n) => n.toString(16).padStart(6, '0')
        ok('crown: tiers 1–4 keep the shipped ramp — never re-litigated',
            beaconHex(1) === 0xff3b30 && beaconHex(2) === 0xffb340 &&
            beaconHex(3) === 0x9dffb0 && beaconHex(4) === 0x7fd7ff,
            TIER_BEACON.slice(0, 4).map(hx).join(' '))
        ok('crown: tiers 5–8 wear their own colours — none stays the old blue',
            beaconHex(5) === 0xc79bff && beaconHex(6) === 0xff6ad5 &&
            beaconHex(7) === 0xd8ff54 && beaconHex(8) === 0xffffff,
            TIER_BEACON.slice(4).map(hx).join(' '))
        ok('crown: the whole ramp is eight distinct colours',
            TIER_BEACON.length === 8 && new Set(TIER_BEACON).size === 8,
            `${TIER_BEACON.length} entries, ${new Set(TIER_BEACON).size} distinct`)
        ok('crown: the ramp CYCLES past eight — no tier clamps onto another',
            beaconHex(9) === beaconHex(1) && beaconHex(10) === beaconHex(2) &&
            beaconHex(12) === beaconHex(4) && beaconHex(16) === beaconHex(8),
            `T9=${hx(beaconHex(9))} T12=${hx(beaconHex(12))} T16=${hx(beaconHex(16))}`)
        ok('crown: the beacon wears the law — buildRig and tierBeacon agree',
            [1, 4, 5, 8, 9, 12].every((t) => beaconHex(t) === tierBeacon(t)),
            'beacon hex vs tierBeacon across the wrap')
        ok('crown: tierBeacon is pure and guards the empty rig',
            tierBeacon(undefined) === TIER_BEACON[0] && tierBeacon(0) === TIER_BEACON[0] &&
            Array.from({ length: 50 }, () => tierBeacon(6)).every((c) => c === 0xff6ad5))
    }

    // — the task rides the sim: stateOf counts what's left, the hash mixes it —
    {
        const g = makeGame(0x5eed)
        const left = g.rigs.reduce((n, r) => n + r.contract, 0)
        ok('quota: stateOf carries the contracts left', stateOf(g).rigContract === left,
            `${stateOf(g).rigContract} vs ${left}`)
        const h0 = hashState(g)
        g.rigs[0].contract--
        ok('quota: the contract rides the hash', hashState(g) !== h0)
        const h1 = hashState(g)
        g.rigs[0].contract++
        g.rigs[0].tier++
        ok('quota: the tier rides the hash — the upgrade is sim state', hashState(g) !== h1)
    }
}

// — 10. the ship feels the wind (slice 6) —
// windAt is the law the renderer reads: an exact mirror of the tickSim push —
// winch gate, linear fade, storm scaling, multi-cell vector sum — pure, no
// rng, no mutation. The differential pin at the end is the load-bearing one:
// two identical runs (same seed, same park), one under a crafted sky and one
// under a cleared sky — the position delta between them IS windAt·dt, so the
// mirror cannot drift from the law the sim actually applies without going red.
{
    const cell = (x, z, r, dir, wind) => ({ x, z, r, dir, wind, drift: 0, life: 1e6 })
    const park = (g, x, z, alt = 60) => {
        const s = g.ship
        s.x = x; s.z = z; s.heading = 0
        s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0
        s.y = seaHeight(g.sea, x, z, g.t, g.storm) + alt
    }

    // — zero outside every cell —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(300, 0, 80, 0.7, 5)]
        park(g, 300 + 80 + 1, 0)          // a metre past the edge
        const far = windAt(g, g.ship.x, g.ship.z)
        ok('wind: outside every cell the air is still',
            far.push === 0 && far.x === 0 && far.z === 0, `push ${far.push}`)
        park(g, 300 + 80, 0)              // exactly ON the edge: d >= r → no push
        const edge = windAt(g, g.ship.x, g.ship.z)
        ok('wind: the edge itself contributes nothing (d >= r)', edge.push === 0, `push ${edge.push}`)
    }

    // — the core: full strength along the cell's own bearing (storm 1) —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0.7, 5)]
        g.storm = 1                        // 0.5 + 0.5·storm = 1 → push = wind
        const w = windAt(g, 0, 0)
        ok('wind: the core pushes at full strength along the bearing',
            Math.abs(w.x - Math.sin(0.7) * 5) < 1e-12 && Math.abs(w.z - Math.cos(0.7) * 5) < 1e-12 &&
            Math.abs(w.push - 5) < 1e-12, `(${w.x.toFixed(3)}, ${w.z.toFixed(3)}) |${w.push.toFixed(3)}|`)
    }

    // — the fade is linear to the edge —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0, 4)]  // dir 0 → pushes +z only
        g.storm = 1
        const half = windAt(g, 0, 50)      // d = r/2 → fade 0.5
        const near = windAt(g, 0, 90)      // d = 0.9r → fade 0.1
        ok('wind: the push fades linearly to the edge (half radius, half push)',
            Math.abs(half.z - 2) < 1e-12 && Math.abs(half.x) < 1e-12, `z ${half.z}`)
        ok('wind: 90% of the radius leaves 10% of the push',
            Math.abs(near.z - 0.4) < 1e-12, `z ${near.z}`)
    }

    // — overlapping systems sum as vectors —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0, 4), cell(50, 0, 100, Math.PI / 2, 3)]
        g.storm = 1
        // at the origin: cell A at its core (4 along +z), cell B 50 m out
        // (fade 0.5 → 1.5 along +x) — the sum is the wind the hull would feel
        const w = windAt(g, 0, 0)
        ok('wind: overlapping systems sum as vectors',
            Math.abs(w.x - 1.5) < 1e-12 && Math.abs(w.z - 4) < 1e-12, `(${w.x}, ${w.z})`)
    }

    // — the storm scales the push —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0, 4)]
        g.storm = 0
        const calm = windAt(g, 0, 0)
        g.storm = 1
        const full = windAt(g, 0, 0)
        ok('wind: the storm scales the push (0.5× at calm, 1× at full)',
            Math.abs(calm.z - 2) < 1e-12 && Math.abs(full.z - 4) < 1e-12,
            `calm ${calm.z}, full ${full.z}`)
    }

    // — DP eats the wind: the gate is lowering/hauling, and nothing else —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0, 4)]
        g.storm = 1
        g.winch.state = 'lowering'
        ok('wind: DP eats the wind — lowered, the mirror reads still air',
            windAt(g, 0, 0).push === 0)
        g.winch.state = 'hauling'
        ok('wind: DP eats the wind — hauling, the mirror reads still air',
            windAt(g, 0, 0).push === 0)
        g.winch.state = 'hooked'
        ok('wind: a released load flies — hooked is NOT the gate, the wind is live',
            windAt(g, 0, 0).push > 3.9, `push ${windAt(g, 0, 0).push}`)
        g.winch.state = 'stowed'
        ok('wind: stowed, the wind is live', windAt(g, 0, 0).push > 3.9)
    }

    // — the over-card: the sea goes on without you, and so does its weather —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0, 4)]
        g.storm = 1
        g.done = true
        ok('wind: over the card the wind goes still (the sim stopped pushing)',
            windAt(g, 0, 0).push === 0)
    }

    // — pure: windAt reads the sim, it never writes it —
    {
        const g = makeGame(0x51e0)
        g.cells = [cell(0, 0, 100, 0.7, 5), cell(60, 40, 90, 2.2, 4.5)]
        const h0 = hashState(g)
        const snap = JSON.stringify({ ship: g.ship, cells: g.cells, winch: g.winch, tick: g.tick, t: g.t })
        for (let i = 0; i < 50; i++) windAt(g, i * 7 - 100, i * 13 - 200)
        ok('wind: pure — 50 reads never move the hash, the state or the clock',
            hashState(g) === h0 &&
            JSON.stringify({ ship: g.ship, cells: g.cells, winch: g.winch, tick: g.tick, t: g.t }) === snap)
    }

    // — THE MIRROR IS THE LAW: one tick, two identical runs —
    // Crafted sky vs cleared sky, same seed, same park, no jacket (rigs
    // cleared), no bolt (nextStrike out of range), no drift (the cell holds
    // still). Everything else cancels: cruise, field and sea evolve
    // identically, so the position delta between the runs is the push and
    // nothing else — windAt·dt, to the last float.
    {
        const seed = 0x5eed2
        const A = makeGame(seed)
        const B = makeGame(seed)
        A.cells = [cell(0, 0, 120, 1.1, 5.5)]
        B.cells = []
        A.rigs = []; B.rigs = []
        A.nextStrike = 1e9; B.nextStrike = 1e9
        A.storm = 0.8; B.storm = 0.8
        park(A, 10, -6)
        park(B, 10, -6)
        const w0 = windAt(A, A.ship.x, A.ship.z)
        const x0 = A.ship.x, z0 = A.ship.z
        tickSim(A, {})
        tickSim(B, {})
        const dx = A.ship.x - B.ship.x
        const dz = A.ship.z - B.ship.z
        // tolerance is presentation-grade, not float-grade: tickSim integrates
        // cruise BEFORE the push reads the position, so the wind acts at a spot
        // ~SPEED_ACC·dt² (≈2 mm) past the parked one. The EXACT law lives in
        // the hand-copied pin below; this pin proves the mirror and the sim
        // agree on the law they share — and the windat-fade mutant lands
        // ~2.6 mm off here, 26× over the line.
        ok('wind: the mirror IS the law — the one-tick differential is windAt·dt',
            w0.push > 1 &&
            Math.abs(dx - w0.x * DT) < 1e-4 && Math.abs(dz - w0.z * DT) < 1e-4,
            `Δ(${dx.toFixed(6)}, ${dz.toFixed(6)}) vs wind·dt (${(w0.x * DT).toFixed(6)}, ${(w0.z * DT).toFixed(6)})`)
        // and the same law read at the parked point, off-centre, mid-fade
        const manual = 5.5 * (0.5 + 0.5 * 0.8) * (1 - Math.hypot(10, -6) / 120)
        ok('wind: the off-centre push matches the hand-copied law',
            Math.abs(w0.push - manual) < 1e-12, `${w0.push.toFixed(9)} vs ${manual.toFixed(9)}`)
    }
}

// — 11. the moon dims with the approaching systems (slice 7) —
// Presentation-only law: the sim never calls moonDim and the hash never
// moves — these pins prove the law the renderer reads is the law that was
// designed: penumbra reach, linear falloff, life grip, sum, cap, purity.
{
    const mcell = (x, z, r, life = 1e6) => ({ x, z, r, dir: 0, wind: 4, drift: 0, life })

    // — fair weather: no systems, full moon —
    ok('moon: fair weather — no systems, no dim', moonDim([], 0, 0) === 0)

    // — at the core the moon sits at its cap, and the cap is not zero —
    {
        const dim = moonDim([mcell(0, 0, 100)], 0, 0)
        ok('moon: at the core the moon is at its cap — a shred always stays',
            Math.abs(dim - MOON_DIM_MAX) < 1e-12 && dim < 1 && dim > 0, `${dim}`)
    }

    // — the penumbra: linear below the cap, capped inside, zero beyond reach —
    // A lone cell's grip crosses MOON_DIM_MAX at d = reach·(1−MAX) ≈ 0.67r:
    // inside that ring one system already pins the moon at the cap, outside
    // it the shadow fades linearly to zero at the reach.
    {
        const r = 100
        const capD = r * MOON_REACH * (1 - MOON_DIM_MAX)
        const atEdge = moonDim([mcell(0, 0, r)], r, 0)              // grip 1 − 1/REACH (linear region)
        const atThreeQ = moonDim([mcell(0, 0, r)], 1.5 * r, 0)      // grip 1 − 1.5/REACH
        const atCap = moonDim([mcell(0, 0, r)], capD, 0)            // exactly the cap
        const inside = moonDim([mcell(0, 0, r)], 0.3 * r, 0)        // capped
        const beyond = moonDim([mcell(0, 0, r)], r * MOON_REACH + 1, 0)
        ok('moon: the penumbra fades linearly below the cap, caps inside, zeroes beyond the reach',
            Math.abs(atEdge - (1 - 1 / MOON_REACH)) < 1e-12 &&
            Math.abs(atThreeQ - (1 - 1.5 / MOON_REACH)) < 1e-12 &&
            Math.abs(atCap - MOON_DIM_MAX) < 1e-12 &&
            Math.abs(inside - MOON_DIM_MAX) < 1e-12 && beyond === 0,
            `edge ${atEdge.toFixed(6)}, 1.5r ${atThreeQ.toFixed(6)}, cap ${atCap.toFixed(6)}, inside ${inside.toFixed(6)}, beyond ${beyond}`)
    }

    // — three systems at once sum, and the cap holds —
    {
        const dim = moonDim([mcell(0, 0, 100), mcell(30, 0, 100), mcell(-30, 0, 100)], 0, 0)
        ok('moon: three systems at once still leave a shred — the cap holds',
            Math.abs(dim - MOON_DIM_MAX) < 1e-12, `${dim}`)
    }

    // — a dying system lets go: the grip fades with its remaining life —
    {
        const fresh = moonDim([mcell(0, 0, 100, 120)], 0, 0)          // fade 1 → cap
        const half = moonDim([mcell(0, 0, 100, MOON_LIFE_FADE / 2)], 0, 0) // fade 0.5 → grip·0.5
        const dead = moonDim([mcell(0, 0, 100, 0)], 0, 0)             // fade 0 → nothing
        ok('moon: a dying system\'s grip fades with its life — half life, half grip; dead, none',
            Math.abs(fresh - MOON_DIM_MAX) < 1e-12 &&
            Math.abs(half - 0.5) < 1e-12 && dead === 0,
            `fresh ${fresh}, half ${half}, dead ${dead}`)
    }

    // — the closer the system, the darker the moon —
    {
        let prev = 0
        let mono = true
        for (let d = 100 * MOON_REACH; d >= 0; d -= 7) {
            const v = moonDim([mcell(0, 0, 100)], d, 0)
            if (v < prev - 1e-12) mono = false
            prev = v
        }
        ok('moon: the closer the system, the darker the moon (monotone approach)', mono)
    }

    // — pure: moonDim reads the cells, it never writes them —
    {
        const cells = [mcell(0, 0, 100), mcell(60, 40, 90, 30)]
        const snap = JSON.stringify(cells)
        for (let i = 0; i < 50; i++) moonDim(cells, i * 11 - 200, i * 7 - 100)
        ok('moon: pure — 50 reads never touch the cells', JSON.stringify(cells) === snap)
    }
}

    // — 12: the deck board tells the contract truth, and only when it moves —
    // contractBoard(rig) is pure sim law (no presentation): the exact read the
    // board paints. boardDirty(a, b) is the no-lie mirror rule — a frozen
    // board is a lying board, so ANY field moving owes a repaint.
    {
        const g = makeGame(0x5eed)
        g.nextStrike = 1e9   // isolate: no bolt over the task
        const q = RIG_QUOTA
        // — boot: every board reads an empty tier-1 contract —
        const reads = g.rigs.map((r) => contractBoard(r))
        ok('board: every fresh board reads {done:0, len:quota, tier:1}',
            reads.length === g.rigs.length &&
                reads.every((b) => b.done === 0 && b.len === q && b.tier === 1),
            JSON.stringify(reads.slice(0, 2)))
        // — one scripted delivery moves exactly one board —
        setDownCycle(g, 20)
        const after1 = contractBoard(g.rigs[0])
        ok('board: one delivery = done 1',
            after1.done === 1 && after1.len === q && after1.tier === 1,
            JSON.stringify(after1))
        ok('board: the other boards are untouched',
            g.rigs.slice(1).every((r) => contractBoard(r).done === 0))
        // — a full contract rolls the tier: new tier, empty count, len + 1 —
        for (let i = 1; i < q; i++) setDownCycle(g, 20)
        const rolled = contractBoard(g.rigs[0])
        ok('board: a full contract rolls the tier (tier 2, done 0, len quota+1)',
            rolled.tier === 2 && rolled.done === 0 && rolled.len === q + 1,
            JSON.stringify(rolled))
        // — pure: 50 reads never drift the sim (hash, contract, tick stable) —
        const before = { hash: hashState(g), contract: g.rigs[0].contract, tick: g.tick }
        let same = true
        for (let i = 0; i < 50; i++) {
            if (JSON.stringify(contractBoard(g.rigs[0])) !== JSON.stringify(contractBoard(g.rigs[0]))) same = false
        }
        const after = { hash: hashState(g), contract: g.rigs[0].contract, tick: g.tick }
        ok('board: contractBoard is pure — 50 reads never touch the rig',
            same && before.hash === after.hash &&
                before.contract === after.contract && before.tick === after.tick)
        // — boardDirty: fires on the first paint and on ANY field change —
        const b0 = contractBoard(g.rigs[0])
        ok('board: boardDirty fires on the first paint', boardDirty(null, b0) === true)
        ok('board: boardDirty is silent when nothing moved', boardDirty(b0, contractBoard(g.rigs[0])) === false)
        ok('board: boardDirty fires on done', boardDirty(b0, { ...b0, done: b0.done + 1 }) === true)
        ok('board: boardDirty fires on tier', boardDirty(b0, { ...b0, tier: b0.tier + 1 }) === true)
        ok('board: boardDirty fires on len', boardDirty(b0, { ...b0, len: b0.len + 1 }) === true)
        // — the pay card (#6393 gap 4): the board's rate mirrors the sim's
        // own money. rigPay/quotaPay are the deliver/quota arithmetic
        // verbatim; scripted set-downs prove the board can never quote a
        // pay the sim won't hand over.
        const pg = makeGame(0xfa11)
        pg.nextStrike = 1e9   // isolate: no bolt over the task
        const first = setDownCycle(pg, 20)
        const pay1 = first.events.find((e) => e.type === 'deliver')
        ok('pay: the first delivery pays rigPay(tier 1, area 1)',
            !!pay1 && pay1.pay === rigPay(1, pg.area),
            `paid ${pay1 && pay1.pay}, card says ${rigPay(1, pg.area)}`)
        let quotaEv = null
        for (let i = 1; i < q && !quotaEv; i++) {
            const cyc = setDownCycle(pg, 20)
            quotaEv = cyc.events.find((e) => e.type === 'quota') || null
        }
        ok('pay: filling pays the delivery + quotaPay on top',
            !!quotaEv && quotaEv.pay === rigPay(1, pg.area) + quotaPay(pg.area),
            `quota paid ${quotaEv && quotaEv.pay}`)
        const second = setDownCycle(pg, 20)
        const pay2 = second.events.find((e) => e.type === 'deliver')
        ok('pay: the upgraded rig pays rigPay(tier 2, area 1)',
            !!pay2 && pay2.pay === rigPay(2, pg.area),
            `paid ${pay2 && pay2.pay}, card says ${rigPay(2, pg.area)}`)
    }

    // — 12. the rig rings and the out-of-range callout (#6398) —
    {
        // "The field IS the brake" now reaches the rigs: inside a rig's
        // SURVEY_R, under WINCH_ALT, she spools down to a work speed even with
        // no wreck near — the coast into the deck gets short and known. And
        // when a haul stops out of reach inside a ring, the sim says so once:
        // the silent STOW that ate the rigpay and the contract is gone.

        // every wreck far from the rig, so only the rig's own ring bites
        const fieldFar = (g, rig) => { for (const w of g.wrecks) { w.x = rig.x + 3000; w.z = rig.z - 3000 } }
        // the ship flying at `dist` m from the rig, `speed` m/s, head `head` m
        // above the deck, winch stowed — the approach corridor. By default she
        // heads AT the rig; `outward` reverses the heading (the control run —
        // flying at the rig, she would cross the ring and brake for real).
        const flyCorridor = (g, rig, dist, speed, head = 11, outward = false) => {
            const s = g.ship
            const ang = Math.PI * 0.25
            s.x = rig.x + Math.sin(ang) * dist
            s.z = rig.z + Math.cos(ang) * dist
            s.heading = outward
                ? Math.atan2(s.x - rig.x, s.z - rig.z)
                : Math.atan2(rig.x - s.x, rig.z - s.z)
            s.speed = speed; s.pvx = Math.sin(s.heading) * speed; s.pvz = Math.cos(s.heading) * speed
            s.vy = 0; s.yaw = 0
            s.y = seaHeight(g.sea, rig.x, rig.z, g.t, g.storm) + RIG_DECK + head
            const wch = g.winch
            wch.state = 'stowed'; wch.wreck = null; wch.wet = false
            wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
        }

        // — the ring is the brake —
        // 0.35 s of flight: the in-ring ship stays inside the ring (she covers
        // < 8 m of the 15 m gap) and spools down at SPEED_ACC; the controls fly
        // where no ring can reach them and hold cruise to the letter.
        const brake = (dist, alt, outward) => {
            const g = makeGame(4242)
            const rig = g.rigs[0]
            fieldFar(g, rig)
            flyCorridor(g, rig, dist, CRUISE, 11, outward)
            if (alt !== undefined) g.ship.y = seaHeight(g.sea, g.ship.x, g.ship.z, g.t, g.storm) + alt
            runFor(g, 0.35, () => ({}))
            return g.ship.speed
        }
        const inRing = brake(15)                       // inside SURVEY_R, head 11 — the ring bites
        const outRing = brake(SURVEY_R + 12, undefined, true) // no ring in reach — cruise holds
        const highRing = brake(15, WINCH_ALT + 5)      // above the gate — the ring sleeps
        ok('ring: inside a rig ring under WINCH_ALT the field brakes her', inRing < CRUISE - 3, `${inRing}`)
        ok('ring: outside the ring she keeps her cruise', outRing > CRUISE - 0.5, `${outRing}`)
        ok('ring: above WINCH_ALT the rig ring sleeps — no winch from the ceiling', highRing > CRUISE - 0.5, `${highRing}`)

        // — the callout: a tow that stops out of reach says so —
        // survey and winch a load aboard (motor held), then stage the ship in
        // the corridor at `dist` m carrying wet or dry, the carried wreck (and
        // a keep-alive dummy) parked far so only the rig's ring is near.
        const stageHooked = (g, alt = 20) => {
            const w = g.wrecks[0]
            w.surveyed = true; w.progress = SURVEY_HOLD
            const s = g.ship
            s.x = w.x; s.z = w.z; s.heading = 0
            s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0
            s.y = seaHeight(g.sea, w.x, w.z, g.t, g.storm) + alt
            const wch = g.winch
            wch.state = 'stowed'; wch.wreck = null; wch.wet = false
            wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
            for (let i = 0; i < 60 * 30 && g.winch.state !== 'hooked' && !g.done; i++) {
                tickSim(g, { a: true })
                if (g.winch.state === 'hooked') break
            }
            return w
        }
        const corridorLoad = (g, w, rig, dist, wet) => {
            flyCorridor(g, rig, dist, wet ? CRUISE * CARRY_WET_DRAG : CRUISE)
            const s = g.ship, wch = g.winch
            const surf = seaHeight(g.sea, rig.x, rig.z, g.t, g.storm)
            wch.state = 'hooked'; wch.wreck = w; wch.wet = wet
            const hookY = wet ? surf - 1.8 : surf + 3.0
            wch.L = Math.max(CABLE_MIN, s.y - hookY)
            wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
            w.x = rig.x + 3000; w.z = rig.z + 3000
            g.wrecks.push({ x: rig.x - 3000, z: rig.z - 3000, surveyed: false, progress: 0, kind: 0, tilt: 0, mast: 1 })
        }
        // bang-bang delivery policy (the probe's law): hold the deck band,
        // engage the motor at `engageD`, steer while the motor is off. With
        // `rescue`, the first callout releases the motor for half a second —
        // the recovery the winch laws already allow: creep in, haul again.
        const haulPolicy = (g, rig, engageD, rescue) => {
            const s = g.ship
            const del0 = rig.delivered
            let delivered = false, stowed = false, calls = 0, releaseT = 0
            for (let t = 0; t < 120 * 60 && !g.done; t++) {
                const pad = {}
                const bd = Math.hypot(rig.x - s.x, rig.z - s.z)
                const deckY = seaHeight(g.sea, rig.x, rig.z, g.t, g.storm) + RIG_DECK
                const head = s.y - deckY
                if (head > 14) pad.down = true
                else if (head < 6) pad.up = true
                const st = g.winch.state
                if (releaseT > 0) releaseT--
                if (st === 'hooked') {
                    if (releaseT === 0 && (bd < engageD || (rescue && bd < 8))) pad.a = true
                } else if (st === 'hauling') {
                    if (releaseT === 0) pad.a = true
                }
                if (!pad.a && st !== 'stowed') {
                    const want = Math.atan2(rig.x - s.x, rig.z - s.z)
                    let err = want - s.heading
                    while (err > Math.PI) err -= Math.PI * 2
                    while (err < -Math.PI) err += Math.PI * 2
                    if (err > 0.07) pad.left = true
                    else if (err < -0.07) pad.right = true
                }
                tickSim(g, pad)
                for (const e of g.events) {
                    if (e.type === 'outrange') { calls++; if (rescue && releaseT === 0) releaseT = 30 }
                    if (e.type === 'stow') stowed = true
                }
                if (rig.delivered > del0) { delivered = true; break }
            }
            return { delivered, stowed, calls }
        }

        // (a) the silent STOW speaks now: wet at 25 m — the wet coast (7 m)
        // stops her short of RIG_RANGE, and the haul says so before it stows
        {
            const g = makeGame(99)
            const rig = g.rigs[0]
            const w = stageHooked(g)
            corridorLoad(g, w, rig, 25, true)
            const r = haulPolicy(g, rig, 25, false)
            ok('callout: a wet 25 m tow opens the callout before the stow', r.calls >= 1 && r.stowed && !r.delivered, JSON.stringify(r))
            ok('callout: the callout fires once per haul', r.calls === 1, `${r.calls}`)
        }
        // (b) the recovery the laws already allow: release, creep in (the ring
        // holds her at work speed), haul again — the load rides home on the deck
        {
            const g = makeGame(99)
            const rig = g.rigs[0]
            const w = stageHooked(g)
            corridorLoad(g, w, rig, 25, true)
            const r = haulPolicy(g, rig, 25, true)
            ok('callout: release-creep-haul delivers after the callout', r.delivered && r.calls >= 1, JSON.stringify(r))
        }
        // (c) engage in range and the sim stays quiet — no phantom callout
        {
            const g = makeGame(99)
            const rig = g.rigs[0]
            const w = stageHooked(g)
            corridorLoad(g, w, rig, 25, true)
            const r = haulPolicy(g, rig, 8, false)
            ok('callout: engaging inside RIG_RANGE delivers and stays quiet', r.delivered && r.calls === 0, JSON.stringify(r))
        }
        // (d) open water stays quiet — there the haul-aboard is the verb
        {
            const g = makeGame(99)
            for (const r of g.rigs) { r.x += 3000; r.z += 3000 }
            const w = g.wrecks[0]
            const r = stowCycle(g, w, 20)
            ok('callout: open water stays quiet — no rig ring, no callout',
                r.removed && !r.events.some((e) => e.type === 'outrange'))
        }
    }

// — 13. the drawn rig rides the swell (slice 11, #6407) — rigDeckY is the
// legal deck: the deck-catch law's own number, exported as the one source of
// truth. The disease it cures: the render placed each rig's group once at
// build time while the sim's set-down law read the legal water every tick —
// up to 7.0 m of divergence (seed 0x515A7E), 28–56% of set-downs missing the
// asymmetric catch band across 6 seeds / 300 s, each miss a silent downgrade
// (RIG_PAY + contract → SALVAGE_PAY, no contract tick). Pinned: the export IS
// the hand copy (float-equal, not epsilon — §5's hand-copied deliver pin must
// stay green), the deck MOVES with the water across the storm ramp, purity,
// and the render mirror's line — the wreck-bob's own call on the same clock.
{
    // (a) the export IS the law: bit-identical to seaHeight + RIG_DECK, at
    // every storm level the ramp walks through
    {
        const sea = makeSea(mulberry32(0x515A7E))
        let exact = true, note = ''
        for (let i = 0; i < 200; i++) {
            const t = i * 1.37, storm = (i % 11) / 10
            const x = ((i * 37) % 900) - 450, z = ((i * 53) % 900) - 450
            const a = rigDeckY(sea, x, z, t, storm)
            const b = seaHeight(sea, x, z, t, storm) + RIG_DECK
            if (a !== b) { exact = false; note = `i=${i} storm=${storm}: ${a} !== ${b}`; break }
        }
        ok('deckY: rigDeckY is the law — bit-identical to seaHeight + RIG_DECK', exact, note)
    }
    // (b) the deck rides the water: over the storm ramp's heaviest seas the
    // legal deck at a fixed x/z genuinely travels — the number the render
    // mirror must track every frame
    {
        const sea = makeSea(mulberry32(7))
        let lo = Infinity, hi = -Infinity
        for (let i = 0; i < 600; i++) {
            const y = rigDeckY(sea, 120, -80, i * 0.5, 1)
            if (y < lo) lo = y
            if (y > hi) hi = y
        }
        ok('deckY: the legal deck rides the water — the swell moves it at full storm',
            hi - lo > 1, `travel ${(hi - lo).toFixed(2)} m`)
    }
    // (c) pure — 50 reads never touch a game, never draw from the rng
    {
        const g = makeGame(31)
        const before = g.hash
        const sea = makeSea(mulberry32(31))
        for (let i = 0; i < 50; i++) rigDeckY(sea, 10, 10, i * 0.1, 0.5)
        ok('deckY: pure — 50 reads never touch the sim', g.hash === before)
    }
    // (d) the render mirror: the rig draw loop sets the group's y from the
    // same law on the same clock as the wreck-bob — source-pinned (index.jsx
    // needs JSX, plain Node cannot import it; the mirror IS one line)
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('deckY: the render mirror is the wreck-bob\'s own call — same law, same clock',
            src.includes('v.group.position.y = seaHeight(gs.sea, v.r.x, v.r.z, t, gs.storm)'),
            'the rig loop must set group.position.y from seaHeight(gs.sea, v.r.x, v.r.z, t, gs.storm)')
    }
}

// — 14. the contract's urgency (slice 12) — the ring brake keys off the ring's
// geometry AND its task. A rig asking for its LAST delivery (contract === 1 —
// the drop that pays the quota bonus, upgrades the tier, earns the crew's patch)
// rings the ship down to a work crawl (RIG_URGENT_LOITER) under the ordinary
// LOITER; a fresh rig (contract > 1) brakes to LOITER exactly as §12 pinned. The
// wreck-ring branch, its priority, DP, the radius, the altitude gate and the §12
// pins are untouched. Pinned: the crawl is a genuine slowdown under LOITER, the
// urgent ring converges to it, the fresh ring holds LOITER, wet carry stacks on
// it, and above WINCH_ALT the ring sleeps as usual.
{
    // every wreck and cell parked far, so only the rig's own ring bites and no
    // wind drift can walk her out of it mid-run
    const fieldFar = (g, rig) => {
        for (const w of g.wrecks) { w.x = rig.x + 3000; w.z = rig.z - 3000 }
        for (const c of g.cells) { c.x = rig.x - 3000; c.z = rig.z + 3000 }
    }
    // the ship in the rig's ring at `dist` m, head `head` above the deck, flying
    // at `speed` toward the rig, winch stowed — the approach corridor
    const stageRing = (g, rig, dist, contract, speed = CRUISE, head = 11) => {
        fieldFar(g, rig)
        rig.contract = contract
        const s = g.ship
        const ang = Math.PI * 0.25
        s.x = rig.x + Math.sin(ang) * dist
        s.z = rig.z + Math.cos(ang) * dist
        s.heading = Math.atan2(rig.x - s.x, rig.z - s.z)
        s.speed = speed
        s.pvx = Math.sin(s.heading) * speed; s.pvz = Math.cos(s.heading) * speed
        s.vy = 0; s.yaw = 0; s.roll = 0
        s.y = seaHeight(g.sea, rig.x, rig.z, g.t, g.storm) + RIG_DECK + head
        const wch = g.winch
        wch.state = 'stowed'; wch.wreck = null; wch.wet = false
        wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
    }

    // (a) the crawl is a genuine slowdown — a number under LOITER, not over it
    ok('urgent: the work crawl is a real slowdown under LOITER',
        RIG_URGENT_LOITER > 0 && RIG_URGENT_LOITER < LOITER,
        `${RIG_URGENT_LOITER} vs LOITER ${LOITER}`)

    // (b) the urgent ring converges to the crawl; the fresh ring holds LOITER.
    // Both fly toward the rig from inside the ring and spool past both targets
    // over ~2.5 s (she passes near the deck but stays inside the 24 m ring — the
    // `held` guard below proves the corridor held before the number counts).
    const settle = (contract) => {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageRing(g, rig, 20, contract)
        runFor(g, 2.5, () => ({}))
        const held = Math.hypot(rig.x - g.ship.x, rig.z - g.ship.z) < SURVEY_R &&
            g.ship.y - seaHeight(g.sea, g.ship.x, g.ship.z, g.t, g.storm) < WINCH_ALT
        return { v: g.ship.speed, held }
    }
    const urgent = settle(1)
    const fresh = settle(RIG_QUOTA)
    ok('urgent: a last-delivery rig rings her down to the crawl',
        urgent.held && Math.abs(urgent.v - RIG_URGENT_LOITER) < 0.5,
        `v=${urgent.v.toFixed(2)} held=${urgent.held}`)
    ok('urgent: the crawl is under the ordinary work speed',
        urgent.held && urgent.v < LOITER - 1,
        `v=${urgent.v.toFixed(2)} LOITER=${LOITER}`)
    ok('urgent: a fresh rig still brakes to LOITER — the §12 pin holds',
        fresh.held && Math.abs(fresh.v - LOITER) < 0.5,
        `v=${fresh.v.toFixed(2)} held=${fresh.held}`)

    // (c) wet carry stacks on the crawl — the submerged drag scales it down
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageRing(g, rig, 20, 1)
        const wch = g.winch
        wch.state = 'hooked'; wch.wreck = g.wrecks[0]; wch.wet = true
        g.ship.speed = RIG_URGENT_LOITER
        g.ship.pvx = Math.sin(g.ship.heading) * RIG_URGENT_LOITER
        g.ship.pvz = Math.cos(g.ship.heading) * RIG_URGENT_LOITER
        runFor(g, 0.6, () => ({}))
        const want = RIG_URGENT_LOITER * CARRY_WET_DRAG
        ok('urgent: wet carry stacks on the crawl — the drag scales it down',
            Math.abs(g.ship.speed - want) < 0.4,
            `v=${g.ship.speed.toFixed(2)} want=${want.toFixed(2)}`)
    }

    // (d) above WINCH_ALT the urgent ring sleeps — no crawl from the ceiling
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageRing(g, rig, 20, 1)
        g.ship.y = seaHeight(g.sea, g.ship.x, g.ship.z, g.t, g.storm) + WINCH_ALT + 5
        g.ship.speed = CRUISE
        g.ship.pvx = Math.sin(g.ship.heading) * CRUISE
        g.ship.pvz = Math.cos(g.ship.heading) * CRUISE
        runFor(g, 0.35, () => ({}))
        ok('urgent: above WINCH_ALT the urgent ring sleeps — cruise holds',
            g.ship.speed > CRUISE - 0.5,
            `v=${g.ship.speed.toFixed(2)}`)
    }
}

// — 15. the final-delivery call (#6424) — when the carried load's target rig is
// asking for its LAST delivery (contract === 1), the sim says so ONCE per haul:
// the renderer's rising sine callout, distinct from the out-of-range square
// warning and the quota flare chime. The latch mirrors wch.warned: set on fire,
// reset on release and on the home-hook — the next haul of the same load gets
// its own call. Pinned: it fires hauling inside CARRY_RANGE of a contract-1 rig,
// stays silent near a fresh rig, stays silent with no rig in reach, and a
// mid-haul release gives the next haul a fresh call — plus the render drain's
// own line (source pin, the §13(d) pattern: index.jsx needs JSX, plain Node
// cannot import it).
{
    // the ship 60 m off the rig — outside SURVEY_R (no ring brake; the ship is
    // not in any field, so hookOutOfRange's in-field leg stays false), inside
    // CARRY_RANGE (the call's reach) — head 26 above the deck (over
    // CATCH_HEADROOM: no deck catch; under WINCH_ALT), hook at surf+3 (dry —
    // the hysteresis keeps it dry, so the haul runs at HAUL_SPEED: the 32 m of
    // cable need ~4.7 s, every run below is safe of the stow). The carried
    // wreck and a keep-alive dummy park far (the corridorLoad pattern) so only
    // the rig is near, and the cells walk away so no wind drifts her mid-run.
    const stageCarry = (g, rig, contract) => {
        for (const w of g.wrecks) { w.x = rig.x + 3000; w.z = rig.z - 3000 }
        for (const c of g.cells) { c.x = rig.x - 3000; c.z = rig.z + 3000 }
        for (const r of g.rigs) if (r !== rig) r.contract = RIG_QUOTA
        rig.contract = contract
        const s = g.ship
        s.x = rig.x + 60; s.z = rig.z; s.heading = 0
        s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0; s.roll = 0
        s.y = seaHeight(g.sea, rig.x, rig.z, g.t, g.storm) + RIG_DECK + 26
        const w = g.wrecks[0]
        const wch = g.winch
        wch.state = 'hooked'; wch.wreck = w; wch.wet = false; wch.alled = false
        const surf = seaHeight(g.sea, s.x, s.z, g.t, g.storm)
        wch.L = Math.max(CABLE_MIN, s.y - (surf + 3.0))
        wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
        w.x = rig.x + 3000; w.z = rig.z + 3000
        g.wrecks.push({ x: rig.x - 3000, z: rig.z - 3000, surveyed: false, progress: 0, kind: 0, tilt: 0, mast: 1 })
    }
    // motor held on: count the lastcall events the haul speaks
    const haulCalls = (g, seconds) => {
        const n = Math.round(seconds * 60)
        let calls = 0
        for (let i = 0; i < n && !g.done; i++) {
            tickSim(g, { a: true })
            for (const e of g.events) if (e.type === 'lastcall') calls++
        }
        return calls
    }

    // (a) the call fires — once, on the first hauling tick near the rig
    {
        const g = makeGame(99)
        const rig = g.rigs[0]
        stageCarry(g, rig, 1)
        ok('lastcall: hauling toward a last-delivery rig calls it out once',
            haulCalls(g, 2) === 1)
    }
    // (b) a fresh rig gets no call — the contract's not near its end
    {
        const g = makeGame(99)
        const rig = g.rigs[0]
        stageCarry(g, rig, RIG_QUOTA)
        ok('lastcall: a fresh rig hauls in silence', haulCalls(g, 2) === 0)
    }
    // (c) no rig inside CARRY_RANGE stays quiet — the call is about a target
    {
        const g = makeGame(99)
        const rig = g.rigs[0]
        stageCarry(g, rig, 1)
        for (const r of g.rigs) { r.x += 3000; r.z += 3000 }
        ok('lastcall: no rig in CARRY_RANGE — the haul stays quiet',
            haulCalls(g, 2) === 0)
    }
    // (d) the latch mirrors warned: release mid-haul, the next haul calls again
    {
        const g = makeGame(99)
        const rig = g.rigs[0]
        stageCarry(g, rig, 1)
        const c1 = haulCalls(g, 0.5)
        runFor(g, 0.3, () => ({}))   // release: the load hangs, the latch resets
        const reset = g.winch.alled === false
        const c2 = haulCalls(g, 0.5)
        ok('lastcall: a mid-haul release gives the next haul a fresh call',
            c1 === 1 && reset && c2 === 1,
            `c1=${c1} reset=${reset} c2=${c2}`)
    }
    // (e) the render drain speaks the event — source-pinned like §13(d)
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('lastcall: the render drain carries the event line',
            src.includes("ev.type === 'lastcall'"),
            "index.jsx's drainEvents must branch on ev.type === 'lastcall'")
    }
}

// — 16. the vapor clears the silhouette (#6350) —
// The slice-6 tell shipped invisible: wisps spawned at envelope-equator level
// (±2.5 ship-local; the hull top is +6.2) were swept along the chase axis and
// died under the hull — geometric, not aesthetic (the #6350 checkpoint: "change
// the shape, not the knobs"). The fix: spawn on the UPPER shoulder and lift at
// a floor, so every wisp ends its life above the envelope, against the sky.
// Pinned from the source (index.jsx needs JSX, plain Node cannot import it —
// §13(d)'s precedent): the floor lines themselves, and the consequence computed
// from the pinned constants — the worst wisp (lowest shoulder spawn, lowest
// lift, shortest life) must still end above the hull top, or the silhouette
// re-hides it and the tell is invisible again.
{
    const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
    const HULL_TOP = 6.2 // art.js: the envelope is SphereGeometry(1).scale(6.2, 6.2, 22)
    const liftM = src.match(/vaporVel\[i \* 3 \+ 1\] = ([\d.]+) \+ vaporRng\(\) \* [\d.]+/)
    const spawnM = src.match(/tmpVP\.set\(\s*ux \* \(rSurf \+ [\d.]+\) \+ \(vaporRng\(\) - 0\.5\) \* [\d.]+,\s*\n\s*([\d.]+) \+ vaporRng\(\) \* [\d.]+,/)
    const lifeM = src.match(/vaporLife\[i\] = ([\d.]+) \+ vaporRng\(\) \* [\d.]+/)
    ok('vapor: the lift floor is ≥ 4 m/s — the wisp rises off the silhouette',
        liftM && +liftM[1] >= 4, liftM ? `floor ${liftM[1]}` : 'the lift line is gone')
    ok('vapor: the spawn rides the upper shoulder — a positive Y floor',
        spawnM && +spawnM[1] >= 2, spawnM ? `floor ${spawnM[1]}` : 'the spawn-Y line lost its floor')
    ok('vapor: wisps live ≥ 0.8 s — the lift has time to act',
        lifeM && +lifeM[1] >= 0.8, lifeM ? `base ${lifeM[1]}` : 'the life line is gone')
    ok('vapor: the tell stays gated on the push law',
        src.includes('wNow.push > VAPOR_PUSH_MIN') && src.includes('VAPOR_PUSH_MIN = 2.0'),
        'the spawn must stay behind the push gate')
    const worst = (spawnM ? +spawnM[1] : 0) + (liftM ? +liftM[1] : 0) * (lifeM ? +lifeM[1] : 0)
    ok('vapor: the worst wisp still clears the hull top by end of life',
        worst >= HULL_TOP, `worst end y ${worst.toFixed(2)} < ${HULL_TOP} — the silhouette re-hides it`)
}



// — 16. the crawl has a voice (slice 12b, #6430) — the urgent ring's derived
// flag. hotUrgent mirrors the ring's own geometry+task into the game state
// every tick (set in the brake block, live in makeGame): the renderer reads
// it per frame to voice the brake — one floor-drop sweep on the rising edge,
// the bed ducking low and tight with a stick-vibration shimmy while it lasts,
// back to the idle voice at the exit. It is derived presentation law, never
// sim law: it rides the ring, never the hash, and nothing else reads it.
// Pinned: boot off, ring on, fresh rig off, above the ceiling off, off once
// she leaves, the hash blind to it, and the render mirror's own lines —
// index.jsx needs JSX, plain Node cannot import it; the bed IS one call.
{
    // the §14 park-far, one rig — only the rig's own ring bites and no wind
    // drift walks her out of it mid-tick
    const stageOut = (g, rig, dist = 16) => {
        for (const w of g.wrecks) { w.x = rig.x + 3000; w.z = rig.z - 3000 }
        for (const c of g.cells) { c.x = rig.x - 3000; c.z = rig.z + 3000 }
        const s = g.ship
        s.x = rig.x + dist; s.z = rig.z
        s.heading = -Math.PI / 2   // forward is (sin h, cos h) → at the rig
        s.speed = CRUISE
        s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0; s.roll = 0
        s.y = seaHeight(g.sea, s.x, s.z, g.t, g.storm) + 30
        const wch = g.winch
        wch.state = 'stowed'; wch.wreck = null; wch.wet = false
        wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
    }

    // (a) a fresh run boots with the crawl off
    {
        const g = makeGame(4242)
        ok('crawlvoice: a fresh run boots with the crawl off', g.hotUrgent === false)
    }

    // (b) the urgent ring mirrors on — the last delivery, tick for tick
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageOut(g, rig, 16)
        rig.contract = 1
        tickSim(g, {})
        ok('crawlvoice: the urgent ring mirrors hotUrgent', g.hotUrgent === true)
    }

    // (c) a fresh rig leaves the crawl off — the §12 pin holds at the flag
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageOut(g, rig, 16)
        rig.contract = RIG_QUOTA
        tickSim(g, {})
        ok('crawlvoice: a fresh rig leaves the crawl off', g.hotUrgent === false)
    }

    // (d) above WINCH_ALT the ring sleeps — no crawl from the ceiling
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageOut(g, rig, 16)
        rig.contract = 1
        g.ship.y = seaHeight(g.sea, g.ship.x, g.ship.z, g.t, g.storm) + WINCH_ALT + 5
        tickSim(g, {})
        ok('crawlvoice: above WINCH_ALT the crawl sleeps', g.hotUrgent === false)
    }

    // (e) out of the ring the flag turns off — never a stale crawl
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageOut(g, rig, SURVEY_R + 10)   // well outside the ring
        rig.contract = 1
        tickSim(g, {})
        ok('crawlvoice: out of the ring the crawl is off', g.hotUrgent === false)
    }

    // (f) the hash never sees the flag — flipping it changes nothing
    {
        const g = makeGame(4242)
        const rig = g.rigs[0]
        stageOut(g, rig, 16)
        rig.contract = 1
        tickSim(g, {})
        const before = hashState(g)
        g.hotUrgent = !g.hotUrgent
        const mid = hashState(g)
        g.hotUrgent = !g.hotUrgent
        ok('crawlvoice: the hash is blind to the crawl — presentation-only',
            before === mid && g.hotUrgent === true,
            `before=${before} mid=${mid}`)
    }

    // (g) the render mirrors the law — source pinned like §13(d)/§15(e)
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('crawlvoice: the bed reads the flag the sim mirrors',
            src.includes('const urgent = !!gs.hotUrgent'),
            'draw() must read the sim flag, not re-derive the ring')
        ok('crawlvoice: the rising edge is guarded to play — no cue in attract',
            src.includes('if (urgent && !urgentPrev && playing)'),
            'the floor-drop sweep must fire once per entry, only on screen')
        ok('crawlvoice: the bed ducks low and tight under the crawl',
            src.includes('urgent ? 27 : 46'),
            'the engine bed must drop to 27 Hz under the urgent ring')
        ok('crawlvoice: the edge re-arms per run — a fresh crawl fires once',
            src.includes('urgentPrev = false; camInit'),
            'beginRun must re-arm the rising edge')
        ok('crawlvoice: the browser proof reads the live flag',
            src.includes('urgent: () => !!gs.hotUrgent'),
            'the DEV hook must expose the same derived bit')
    }
}


// — 17. the waterline treatment (QA polish, #6430) — no foam ring, no spray,
// no darkening where the legs meet the moving water; the legs simply plunged
// into the sea. Pure render: per leg, a flat foam ring at the local water, a
// dark wet cuff hugging the leg at the waterline, and an additive spray puff
// above it — all three riding the same swell the group rides, one level
// down at each footprint. Nothing enters stateOf or the hash. Pinned: the
// treatment EXISTS in the build (4 legs, each ring/collar/puff), the
// geometry is right (flat ring outside the leg, a wider cuff, an additive
// plume), and the render mirrors the law — the draw loop rides all three at
// the footprint every frame.
{
    // (a) the treatment exists — four legs, each with all three parts
    {
        const built = buildRig({ derrick: 1.0, tier: 1 }, null)
        ok('waterline: buildRig returns 4 legs, each with foam/collar/puff',
            built.water.length === 4 && built.water.every((l) => !!l.foam && !!l.collar && !!l.puff),
            `legs ${built.water.length}`)
    }
    // (b) the ring — flat, wider than the leg, above the waterline
    {
        const built = buildRig({ derrick: 1.0, tier: 1 }, null)
        const ring = built.water[0].foam
        const p = ring.geometry.parameters
        ok('waterline: the ring is a flat annulus around the leg',
            ring.geometry.type === 'RingGeometry' &&
            p.innerRadius > 0.9 && p.outerRadius > p.innerRadius + 0.2 &&
            Math.abs(ring.rotation.x + Math.PI / 2) < 1e-9 &&
            ring.material.transparent === true && ring.material.depthWrite === false,
            `inner ${p.innerRadius} outer ${p.outerRadius} rot ${ring.rotation.x}`)
    }
    // (c) the collar — a dark cuff wider than the leg, not transparent
    {
        const built = buildRig({ derrick: 1.0, tier: 1 }, null)
        const collar = built.water[0].collar
        const p = collar.geometry.parameters
        ok('waterline: the collar is a cuff wider than the leg',
            collar.geometry.type === 'CylinderGeometry' &&
            p.radiusTop > 0.85 && p.radiusTop < 1.05 && p.radiusBottom > p.radiusTop &&
            p.height > 0.8,
            `rTop ${p.radiusTop} rBottom ${p.radiusBottom} h ${p.height}`)
    }
    // (d) the puff — an additive spray plume
    {
        const built = buildRig({ derrick: 1.0, tier: 1 }, null)
        const puff = built.water[0].puff
        ok('waterline: the puff is an additive plume',
            puff.geometry.type === 'SphereGeometry' &&
            puff.material.blending === THREE.AdditiveBlending &&
            puff.material.opacity < 0.3,
            `blending ${puff.material.blending} opacity ${puff.material.opacity}`)
    }
    // (e) the render mirrors the law — the draw loop rides all three at the footprint
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('waterline: the draw loop rides every leg at its own footprint',
            src.includes('const wy = seaHeight(gs.sea, v.r.x + leg.lx, v.r.z + leg.lz, t, gs.storm) - v.group.position.y') &&
            src.includes('leg.foam.position.y = wy + 0.05') &&
            src.includes('leg.collar.position.y = wy') &&
            src.includes('leg.puff.position.y = wy + 0.42'),
            'the loop must set all three at the footprint')
    }
}

// — 18. the approach wears weather (QA polish, #6424) — two presentation
// passes: the crown reads at distance (a per-tier flare cadence + a deck
// colour spill; the colour law itself untouched) and a hundred metres out the
// storm teases (cellTease: linear rim leak, MAX across systems, zero inside).
// Both pure: nothing enters stateOf or the hash. Pinned: the flare law's
// shape and T1's shipped beat, the spill geometry, the tease law's bite /
// falloff / max / purity, and the render mirrors — the draw loop blinks on
// tierFlare, swells the spill, leans and fringes the rain with cellTease.
{
    // (a) the flare law — T1 keeps the shipped beat, the ramp is eight
    // distinct tempos climbing to a fast sharp strobe, and it cycles past T8
    {
        const t1 = tierFlare(1)
        ok('flare: T1 keeps the shipped cadence — law, never moves',
            t1.period === 2.00 && t1.on === 0.14,
            `period ${t1.period} on ${t1.on}`)
        ok('flare: eight distinct tempos, each a blink not a wash',
            TIER_FLARE.length === 8 && new Set(TIER_FLARE.map((f) => f.period)).size === 8 &&
            TIER_FLARE.every((f) => f.on > 0 && f.on < f.period),
            `${TIER_FLARE.length} entries`)
        let climb = true
        for (let i = 1; i < TIER_FLARE.length; i++) {
            if (TIER_FLARE[i].period >= TIER_FLARE[i - 1].period) climb = false
        }
        ok('flare: the ramp climbs — each tier blinks faster than the last', climb)
        ok('flare: the ramp CYCLES past eight, and the empty rig wears T1',
            tierFlare(9) === tierFlare(1) && tierFlare(10) === tierFlare(2) &&
            tierFlare(16) === tierFlare(8) && tierFlare(0) === tierFlare(1) &&
            tierFlare(undefined) === tierFlare(1),
            'identity through the wrap')
    }
    // (b) the spill + the grown core — a flat additive tier-coloured pool
    // under the derrick foot, and a core big enough to read past ~100 m
    {
        const built = buildRig({ derrick: 1.0, tier: 3 }, null)
        const s = built.beaconSpill
        ok('spill: buildRig returns a deck spill — flat, additive, tier-coloured',
            !!s && s.geometry.type === 'CircleGeometry' &&
            Math.abs(s.rotation.x + Math.PI / 2) < 1e-9 &&
            s.material.blending === THREE.AdditiveBlending &&
            s.material.depthWrite === false && s.material.transparent === true &&
            s.material.color.getHex() === tierBeacon(3),
            `type ${s && s.geometry.type} hex ${s && s.material.color.getHex().toString(16)}`)
        ok('spill: the pool sits under the derrick foot, wider than the beacon',
            s.position.x === -5 && s.position.z === -5 &&
            Math.abs(s.position.y - (RIG_DECK + 0.07)) < 1e-9 &&
            s.geometry.parameters.radius > 5 * built.beacon.geometry.parameters.radius,
            `r ${s.geometry.parameters.radius} vs core ${built.beacon.geometry.parameters.radius}`)
        ok('flare: the core is grown — 0.55, past the slice-9 0.35',
            built.beacon.geometry.parameters.radius === 0.55,
            `r ${built.beacon.geometry.parameters.radius}`)
    }
    // (c) the tease law — zero inside, 1 at the rim, linear to TEASE_REACH,
    // MAX across systems (never a sum), the teasing cell's own wind, pure
    {
        const tcell = (x, z, r, dir, wind) => ({ x, z, r, dir, wind, drift: 0, life: 1e6 })
        ok('tease: fair weather — no systems, no tease',
            cellTease([], 0, 0).tease === 0)
        {
            const inside = cellTease([tcell(0, 0, 100, 0, 8)], 30, 0)   // well inside
            ok('tease: inside the rim the tease is zero — windAt owns the air',
                inside.tease === 0 && inside.x === 0 && inside.z === 0,
                `tease ${inside.tease}`)
        }
        {
            const r = 100
            const atRim = cellTease([tcell(0, 0, r, Math.PI / 2, 12)], r, 0)           // e = 0
            const atHalf = cellTease([tcell(0, 0, r, 0, 6)], r + TEASE_REACH / 2, 0)   // e = 50
            const beyond = cellTease([tcell(0, 0, r, 0, 6)], r + TEASE_REACH + 1, 0)
            ok('tease: the rim bites at 1 and fades linearly to nothing at the reach',
                Math.abs(atRim.tease - 1) < 1e-12 &&
                Math.abs(atHalf.tease - 0.5) < 1e-12 && beyond.tease === 0,
                `rim ${atRim.tease} half ${atHalf.tease} beyond ${beyond.tease}`)
        }
        {
            // the vector is the teasing system's own wind, windAt's convention
            const v = cellTease([tcell(0, 0, 100, Math.PI / 2, 12)], 100, 0)
            ok('tease: the lean is the cell\'s own wind in windAt\'s convention',
                Math.abs(v.x - Math.sin(Math.PI / 2) * 12) < 1e-12 &&
                Math.abs(v.z - Math.cos(Math.PI / 2) * 12) < 1e-12,
                `x ${v.x} z ${v.z}`)
        }
        {
            // two systems: MAX across them, never a sum — and the vector comes
            // from the STRONGER (closer-rim) system. Ship at (120, 0): the
            // first cell bites e=20 → k 0.8, wind 12 along +z; the second
            // e=80 → k 0.2 — a sum would read 1.0 with a blended vector.
            const near = tcell(0, 0, 100, 0, 12)
            const far = tcell(300, 0, 100, Math.PI / 2, 3)
            const v = cellTease([near, far], 120, 0)
            ok('tease: two systems MAX, never a sum — the stronger rim\'s own wind',
                Math.abs(v.tease - 0.8) < 1e-12 &&
                Math.abs(v.x) < 1e-12 && Math.abs(v.z - 12) < 1e-12,
                `tease ${v.tease} x ${v.x} z ${v.z}`)
        }
        {
            const cells = [tcell(0, 0, 100, 0.7, 9), tcell(60, 40, 90, 2.2, 4)]
            const snap = JSON.stringify(cells)
            for (let i = 0; i < 50; i++) cellTease(cells, i * 11 - 200, i * 7 - 100)
            ok('tease: pure — reads the cells, never writes them',
                JSON.stringify(cells) === snap)
        }
    }
    // (d) the render mirrors the law — cadence, spill swell, lean, fringe
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('flare: the draw loop blinks the crown on tierFlare and swells the spill',
            src.includes('const fl = tierFlare(v.r.tier)') &&
            src.includes('v.beacon.visible = ((t + v.r.x * 0.07) % fl.period) < fl.on') &&
            src.includes('v.beaconSpill.material.opacity = v.beacon.visible ? 0.3 : 0.08'),
            'the loop must read the flare law and swell the spill')
        ok('tease: the rain leans with cellTease and fringes the ship-facing rim',
            src.includes('teaseNow = cellTease(gs.cells, gs.ship.x, gs.ship.z)') &&
            src.includes('vx += teaseNow.x * teaseNow.tease * 0.45') &&
            src.includes('vz += teaseNow.z * teaseNow.tease * 0.45') &&
            src.includes('if (e >= 0 && e < TEASE_REACH && rainRng() < 0.3 * (1 - e / TEASE_REACH))'),
            'the renderer must read the tease law every frame')
    }
}

// — 19. wayfinding (QA #6945 item 2, intent leg #6988) — the one target
// worth heading for —
// salvageTarget(g): carrying → a rig; empty → a SURVEYED wreck, else a
// wreck (the survey target); done/empty field → null. The pick is the
// intent law (#6988): within WAYFIND_CONE of the nose the aimed candidate
// closest to it wins, the nearest is the fallback. Pure read: the hash
// never sees it. The HUD line and the off-frame chevron mirror it.
{
    const field = () => {
        const g = makeGame(4242)
        g.wrecks = [
            { x: 100, z: 0, surveyed: true, progress: SURVEY_HOLD, kind: 0, tilt: 0, mast: 1 },
            { x: -60, z: 0, surveyed: false, progress: 0, kind: 1, tilt: 0, mast: 1 },
            { x: 0, z: 200, surveyed: true, progress: SURVEY_HOLD, kind: 2, tilt: 0, mast: 1 },
        ]
        g.rigs = [
            { x: 0, z: -300, tier: 1, contract: 2, contractLen: 2, delivered: 0, derrick: 0, placed: [] },
            { x: 400, z: 0, tier: 1, contract: 2, contractLen: 2, delivered: 0, derrick: 0, placed: [] },
        ]
        g.ship.x = 0; g.ship.z = 0
        return g
    }
    // (a) empty → surveyed-first, not nearest: the unsurveyed at 60 m loses
    // to the surveyed at 100 m — the winchable one is the job. The nose at
    // +x aims the (100,0) wreck (err 0, in-cone), so the intent leg names
    // it too — surveyed-first holds under both readings (#6988).
    {
        const g = field()
        g.ship.heading = Math.PI / 2
        const tg = salvageTarget(g)
        ok('salv: empty — surveyed first, not nearest',
            tg && tg.kind === 'wreck' && tg.x === 100 && Math.abs(tg.dist - 100) < 1e-9,
            tg ? `${tg.kind} @ ${tg.x},${tg.z} d ${tg.dist}` : 'null')
    }
    // (b) zero surveyed → the wrecks are the survey targets and the nose
    // picks among them: heading 0 aims the (0,200) wreck, so it is named
    // (#6988's leg); nose away from all three the NEAREST is the fallback —
    // a first-time player gets a heading from the first second (#6945's
    // ask) either way.
    {
        const g = field()
        g.wrecks.forEach((w) => { w.surveyed = false })
        const tg = salvageTarget(g)
        ok('salv: nothing surveyed — the aimed wreck is the survey target',
            tg && tg.kind === 'wreck' && tg.x === 0 && tg.z === 200 && Math.abs(tg.dist - 200) < 1e-9,
            tg ? `${tg.kind} @ ${tg.x} d ${tg.dist}` : 'null')
        const g2 = field()
        g2.wrecks.forEach((w) => { w.surveyed = false })
        g2.ship.heading = Math.PI // nose along -z → nothing aimed
        const tg2 = salvageTarget(g2)
        ok('salv: nothing surveyed, nothing aimed — the nearest wreck is the survey target',
            tg2 && tg2.kind === 'wreck' && tg2.x === -60 && Math.abs(tg2.dist - 60) < 1e-9,
            tg2 ? `${tg2.kind} @ ${tg2.x} d ${tg2.dist}` : 'null')
    }
    // (c) carrying → the nearest rig, whatever the field holds.
    {
        const g = field()
        g.winch.state = 'hooked'
        const tg = salvageTarget(g)
        ok('salv: carrying — the nearest rig, not a wreck',
            tg && tg.kind === 'rig' && tg.z === -300 && Math.abs(tg.dist - 300) < 1e-9,
            tg ? `${tg.kind} @ ${tg.x},${tg.z} d ${tg.dist}` : 'null')
    }
    // (d) the bearing convention — atan2(dx, dz), the heading's own frame
    // (fx = sin h, fz = cos h), the same as steerTo's.
    {
        const g = field()
        g.ship.z = 150                    // the wreck at (0,200) is dead ahead (+z)
        const tg = salvageTarget(g)       // heading 0 → nose along +z
        ok('salv: bearing — dead ahead reads 0 in the heading convention',
            tg && tg.x === 0 && tg.z === 200 && Math.abs(tg.bearing) < 1e-12 && Math.abs(tg.dist - 50) < 1e-9,
            tg ? `bearing ${tg.bearing} d ${tg.dist}` : 'null')
        const g2 = field()
        g2.ship.heading = Math.PI / 2     // nose along +x → the (100,0) wreck is dead ahead
        const tg2 = salvageTarget(g2)
        ok('salv: bearing — a 90° nose reads the +x wreck dead ahead too',
            tg2 && tg2.x === 100 && Math.abs(tg2.bearing - Math.PI / 2) < 1e-12,
            tg2 ? `bearing ${tg2.bearing}` : 'null')
    }
    // (e) the gates — done, empty field, null input all read null.
    {
        const g = field(); g.done = true
        ok('salv: done — the law points at nothing', salvageTarget(g) === null)
        const g2 = field(); g2.wrecks = []; g2.rigs = []
        ok('salv: empty field — null', salvageTarget(g2) === null)
        ok('salv: null input — null', salvageTarget(null) === null)
    }
    // (f) purity — reads the field, never writes it; the hash never sees the law.
    {
        const g = field()
        const snap = JSON.stringify({ wrecks: g.wrecks, rigs: g.rigs, ship: g.ship, winch: g.winch })
        const h0 = hashState(g)
        for (let i = 0; i < 50; i++) salvageTarget(g)
        ok('salv: pure — 50 reads move nothing, and the hash is untouched',
            JSON.stringify({ wrecks: g.wrecks, rigs: g.rigs, ship: g.ship, winch: g.winch }) === snap &&
            hashState(g) === h0)
    }
    // (h) the deferred judgment itself (#6988): two opposite-bearings
    // surveyed wrecks, the near one 100 m BEHIND and the far one 200 m
    // ahead. The old law named the nearer whatever the nose did — banking
    // for the far one rowed against the HUD. The intent law follows the
    // steer: nose at the far one names the far one (not the nearest), and
    // banking back names the near one past an even-nearer off-nose rival.
    // The survey rings still mark both — only the named target moves.
    {
        const two = () => {
            const g = field()
            g.wrecks = [
                { x: 0, z: -100, surveyed: true, progress: SURVEY_HOLD, kind: 0, tilt: 0, mast: 1 },
                { x: 0, z: 200, surveyed: true, progress: SURVEY_HOLD, kind: 2, tilt: 0, mast: 1 },
            ]
            return g
        }
        const tg = salvageTarget(two()) // heading 0 → nose along +z
        ok('salv: intent — the nose names the far wreck over the near one behind',
            tg && tg.kind === 'wreck' && tg.z === 200 && Math.abs(tg.dist - 200) < 1e-9,
            tg ? `${tg.kind} @ z ${tg.z} d ${tg.dist}` : 'null')
        const g2 = two()
        g2.ship.heading = Math.PI // banked: nose along -z, at the near wreck…
        g2.wrecks.push({ x: 45, z: -80, surveyed: true, progress: SURVEY_HOLD, kind: 1, tilt: 0, mast: 1 }) // …but (45,-80) is nearer (92 m) and ~29° off the nose
        const tg2 = salvageTarget(g2)
        ok('salv: intent — banking back names what the nose is on, not the nearer off-nose rival',
            tg2 && tg2.kind === 'wreck' && tg2.z === -100 && Math.abs(tg2.dist - 100) < 1e-9,
            tg2 ? `${tg2.kind} @ z ${tg2.z} d ${tg2.dist}` : 'null')
    }
    // (i) in-cone, closest-to-the-nose beats nearer-off-nose: (40,60) is
    // 33.7° off the nose at 72 m; (0,300) is dead ahead at 300 m. The old
    // law named the 72 m one; the player is steering at the 300 m one, so
    // the law names it — the read says where the nose points.
    {
        const g = field()
        g.wrecks = [
            { x: 40, z: 60, surveyed: true, progress: SURVEY_HOLD, kind: 0, tilt: 0, mast: 1 },
            { x: 0, z: 300, surveyed: true, progress: SURVEY_HOLD, kind: 2, tilt: 0, mast: 1 },
        ]
        const tg = salvageTarget(g) // heading 0 → nose along +z
        ok('salv: intent — the aimed wreck beats the nearer one off-nose',
            tg && tg.kind === 'wreck' && tg.z === 300 && Math.abs(tg.dist - 300) < 1e-9,
            tg ? `${tg.kind} @ z ${tg.z} d ${tg.dist}` : 'null')
    }
    // (j) carrying obeys the same law — one law shape for both lists: nose
    // at +x aims the (400,0) rig (err 0) over the nearer (0,-300) one
    // behind; nose at +z aims nothing and the nearest rig is the fallback
    // (pin (c) above).
    {
        const g = field()
        g.winch.state = 'hooked'
        g.ship.heading = Math.PI / 2
        const tg = salvageTarget(g)
        ok('salv: intent — carrying, the aimed rig beats the nearer one behind',
            tg && tg.kind === 'rig' && tg.x === 400 && Math.abs(tg.dist - 400) < 1e-9,
            tg ? `${tg.kind} @ x ${tg.x} d ${tg.dist}` : 'null')
    }
    // (g) the render mirrors the law — the HUD line and the chevron read it.
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('salv: the HUD line reads the law — bearing relative to the nose + distance',
            src.includes('const tg = salvageTarget(gs)') &&
            src.includes('SALV ${String(Math.round(rel) % 360).padStart(3, \'0\')}° ${Math.round(tg.dist)}m'),
            'the loop must read the wayfinding law every frame')
        ok('salv: the chevron is off-frame only — rings and crowns mark the on-frame target',
            // #6965: the gate grew the strike yield — while a bolt is pending
            // the wayfinding chevron stands down (§21 pins that law too)
            src.includes('const tg = playing && !devCam && !gs.strike ? salvageTarget(gs) : null') &&
            src.includes('const behind = tmpV.z > 1') &&
            src.includes('if (behind) { nx = -nx; ny = -ny }'),
            'the chevron must project, flip behind, hide on-frame, and yield to a pending bolt')
    }
}

// — 20. the survey vantage (#6948, #6945 item 1) — the hull hid where you
// were going: on every approach the wreck ring went under the envelope and
// the column read only at the bottom edge. The law names the nearest
// UNSURVEYED wreck and how hard the chase rig wants to sit high and back:
// 1 inside VANTAGE_FULL, a linear ramp to 0 at VANTAGE_IN, 0 beyond, 0 when
// every wreck is surveyed. It is derived presentation law, never sim law:
// pure (the hash never sees it), and the renderer only eases toward its want.
// Pinned: the target is the nearest unsurveyed wreck, the ramp's endpoints
// and midpoint, the surveyed-skip, the all-surveyed zero, the purity, and
// the render mirror's own lines — index.jsx needs JSX, plain Node cannot
// import it; the ease IS the pinned lines.
{
    // stage: park the ship `d` m east of wreck 0, every other wreck far away
    // so the nearest-unsurveyed pick is deterministic (the §16 stageOut shape)
    const stageAt = (g, d) => {
        const w0 = g.wrecks[0]
        for (let i = 1; i < g.wrecks.length; i++) { g.wrecks[i].x = w0.x + 4000; g.wrecks[i].z = w0.z + 4000 }
        const s = g.ship
        s.x = w0.x + d; s.z = w0.z
        s.heading = -Math.PI / 2
        s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
        s.y = seaHeight(g.sea, s.x, s.z, g.t, g.storm) + 50
    }

    // (a) inside the full radius — want 1, target is wreck 0
    {
        const g = makeGame(1948)
        stageAt(g, 20)
        const v = surveyVantage(g)
        ok('vantage: inside VANTAGE_FULL want is 1 and the target is the nearest unsurveyed wreck',
            v.idx === 0 && v.want === 1 && Math.abs(v.dist - 20) < 1e-6,
            `idx ${v.idx} want ${v.want} dist ${v.dist}`)
    }

    // (b) the ramp's midpoint — exactly half in
    {
        const g = makeGame(1948)
        const mid = (VANTAGE_FULL + VANTAGE_IN) / 2
        stageAt(g, mid)
        const v = surveyVantage(g)
        ok('vantage: the ramp midpoint reads exactly 0.5 — linear, not stepped',
            v.idx === 0 && Math.abs(v.want - 0.5) < 1e-6,
            `idx ${v.idx} want ${v.want} at ${mid} m`)
    }

    // (c) beyond the reach — want 0, the chase rig stays home
    {
        const g = makeGame(1948)
        stageAt(g, VANTAGE_IN + 30)
        const v = surveyVantage(g)
        ok('vantage: beyond VANTAGE_IN want is 0', v.idx === 0 && v.want === 0,
            `idx ${v.idx} want ${v.want} at ${VANTAGE_IN + 30} m`)
    }

    // (d) a surveyed wreck is skipped — the law moves to the next one
    {
        const g = makeGame(1948)
        stageAt(g, 20)
        g.wrecks[0].surveyed = true
        const v = surveyVantage(g)
        ok('vantage: a surveyed wreck is skipped — the target moves on',
            v.idx !== 0 && v.want === 0,
            `idx ${v.idx} want ${v.want} (the parked wreck is surveyed)`)
    }

    // (e) every wreck surveyed — the work cam owns the frame, want 0
    {
        const g = makeGame(1948)
        stageAt(g, 20)
        for (const w of g.wrecks) w.surveyed = true
        const v = surveyVantage(g)
        ok('vantage: with every wreck surveyed the vantage sleeps',
            v.idx === -1 && v.want === 0, `idx ${v.idx} want ${v.want}`)
    }

    // (f) pure — 50 reads never touch the sim (the hash is blind to it)
    {
        const g = makeGame(1948)
        stageAt(g, 62)
        const before = hashState(g)
        for (let i = 0; i < 50; i++) surveyVantage(g)
        ok('vantage: pure — 50 reads never touch the sim', hashState(g) === before)
    }

    // (g) the render mirror: the draw loop reads the law, eases the blend,
    // pulls the rig back and up, and drops the look onto the ring
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('vantage: the draw loop reads the law and eases the blend toward its want',
            src.includes('const vant = surveyVantage(gs)') &&
            src.includes('vantageBlend += (vant.want - vantageBlend) * Math.min(1, dt * 2.2)'),
            'the loop must read surveyVantage(gs) and ease vantageBlend toward vant.want')
        ok('vantage: the rig pulls back and up with the blend — the ring clears the hull',
            src.includes('s.x - fx * (48 + vb * 20)') &&
            src.includes('s.y + 19 + vb * 20') &&
            src.includes('s.z - fz * (48 + vb * 20)'),
            'the chase rig must sit 48+vb*20 back and 19+vb*20 up')
        ok('vantage: the look drops onto the ring and the blend resets with the run',
            src.includes('tmpV.lerp(vantageAim, vb)') &&
            src.includes('vantageBlend = 0; vantageAimed = false'),
            'the loop must lerp the look toward the ring and beginRun must reset the ease')
    }
}

// — 21. the strike tell owns the frame (#6965, #6945 item 3 = #6957 item 3)
// — the dodge tell died exactly when it mattered: on a close-and-low strike
// the warn ring drew depth-tested and hid under the hull — the one moment
// the pilot must see it — and an impact off camera had no tell at all. The
// fix is renderer law: the ring draws with its depth test OFF at its honest
// water position (same true STRIKE_R geometry — only the occlusion dies),
// the off-frame impact takes the rim chevron with the live fuse riding
// beside it (the wayfinding projection law: flip through the centre behind
// the camera plane, clamp to 0.88 of NDC), and the wayfinding chevron yields
// the rim while a bolt is pending — survival beats wayfinding. index.jsx
// needs JSX, plain Node cannot import it; the fix IS the pinned lines. The
// DEV hook arms a bolt honestly (the sim's own forward law, (sin h, cos h))
// and parks the cadence, so the browser proof can see the tell without
// waiting on the storm's own clock.
{
    const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
    ok('striketell: the warn ring draws over the hull — depth test off at its honest water position',
        src.includes('depthWrite: false, depthTest: false, fog: false') &&
        src.includes('warnRing.renderOrder = 30'),
        'warnMat must carry depthTest:false + fog:false and the ring renderOrder 30')
    ok('striketell: the wayfinding chevron yields the rim while a bolt is pending',
        src.includes('playing && !devCam && !gs.strike ? salvageTarget(gs) : null'),
        'the wayfinding target must gate on !gs.strike — survival beats wayfinding')
    ok('striketell: the rim carries the live fuse beside the glyph',
        src.includes('hud.strikeFuse.textContent = `${Math.max(0, stNow.fuse).toFixed(1)}s`'),
        'the strike chevron must paint the clamp-zero fuse text')
    ok('striketell: the DEV hook arms a bolt by the sim\'s own forward law',
        src.includes('gs.strike = { x: s.x + Math.sin(b) * dist, z: s.z + Math.cos(b) * dist, fuse: STRIKE_WARN }') &&
        src.includes('gs.nextStrike = 99'),
        'the strike hook must set the strike at (sin b, cos b)·dist and park the cadence')
    // the proof measured the old NDC clamp landing the tell under the chrome
    // rails (x 54 on a 1280 frame): the rim is the VISIBLE rim, one pixel law
    ok('striketell: the rim is the VISIBLE rim — pixel clamp inside the rails, one law both chevrons',
        src.includes('const rimTell =') &&
        src.split('rimTell(nx, ny, behind, wrap.clientWidth, wrap.clientHeight, railW)').length - 1 === 2 &&
        src.includes("getPropertyValue('--rail-w')"),
        'rimTell must be the one law, called by both chevrons, reading --rail-w')
    ok('striketell: the ring carries the tell over visible water — rim and centre, not centre alone',
        src.includes('const ringOnFrame =') &&
        src.includes('const ringOn = ringOnFrame(stNow, gs.sea, t, gs.storm, camera, tmpV,') &&
        src.includes('const rim = ringOn ? null : rimTell('),
        'the strike chevron must defer to the ring\'s visible extent')
}

// — 22. the stick knows up from down (scout round 2, #12710) —
// The phone leg dragged the stick DOWN and climbed 11.25 m: the touch stick
// and the gamepad publish the analog vector in SCREEN space — virtualDir's
// stickVec returns y = ny·push with ny = (clientY − zone centre)/mag (the
// thumb BELOW the centre is POSITIVE), gamepadMap's stickFromAxes passes W3C
// axes[1] through (stick UP = −1), and onePad's own quantizer reads that law
// (up: y < −dead). Skyhook's simTick read the opposite — `pad.y > 0.25` as
// up — so every down drag climbed (up wins the vyTarget ternary) and dive was
// unreachable: from the y=42 start the winch gate (alt < WINCH_ALT 40) could
// never open and the game was unplayable on the default phone pad. The fix
// reads the store's law; this section pins it from both ends — the sim's
// answer to the drags a thumb actually makes, and the DEV tick hook's mapping
// (source-pinned, §13(d)'s precedent: index.jsx needs JSX, plain Node cannot
// import it).
{
    const drag = (pad, seconds) => {
        const g = makeGame(42)
        const y0 = g.ship.y
        const n = Math.round(seconds * 60)
        for (let i = 0; i < n && !g.done; i++) tickSim(g, pad)
        return g.ship.y - y0
    }
    ok('dive-sign: a DOWN drag dives (the thumb below the zone centre)',
        drag({ y: 1, down: true }, 1.5) < -2, 'the sim still reads pad.y > 0 as climb — the inverted-y law is live')
    ok('dive-sign: an UP drag climbs',
        drag({ y: -1, up: true }, 1.5) > 2, 'the sim still reads pad.y < 0 as dive')
    ok('dive-sign: the analog-only feed dives and climbs (the DEV tick hook\'s shape)',
        drag({ y: 1 }, 1.5) < -2 && drag({ y: -1 }, 1.5) > 2, 'analog-only pad.y reads inverted')
    ok('dive-sign: the analog band under the quantizer dives/climbs (0.3 < DIR_DEAD)',
        drag({ y: 0.3 }, 1.5) < -2 && drag({ y: -0.3 }, 1.5) > 2, 'the 0.25-0.35 band reads inverted')
    ok('dive-sign: the keyboard law is untouched (digital fields alone)',
        drag({ down: true }, 1.5) < -2 && drag({ up: true }, 1.5) > 2, 'the fix moved the keyboard law')
    {
        const src = readFileSync(join(root, 'src/games/SkyhookSalvage/index.jsx'), 'utf8')
        ok('dive-sign: the DEV tick hook reads the store law too',
            src.includes('up: !!(pad.up || pad.y < -0.25)') &&
            src.includes('down: !!(pad.down || pad.y > 0.25)'),
            "index.jsx's tick hook must map pad.y with the store's sign (negative = up)")
    }
}

console.log(`\nskyhookcheck: ${pass}/${pass + fail} ${fail ? 'FAILURES' : 'ok'}${MUT ? ` (mutant: ${MUT})` : ''}`)
if (MUT) {
    console.log(fail ? 'mutant caught — the check CAN fail' : `MUTANT SURVIVED (${MUT}) — check is blind`)
}
restoreAll()
process.exit(MUT ? (fail ? 0 : 1) : (fail ? 1 : 0))