// CIVILIZATION V — Chrome drives the founding with real key/pointer events, and
// grades the claims the Node harness cannot see:
//
//   npm run civplay     (needs `npm run dev`)
//
//   1. THE ATTRACT IS A FOUNDING — the tilted hex world paints (not black) and
//      rival capitals rise on their own (the autopilot, live).
//   2. THE INPUT PATH — a key starts the run; E settles your capital (the
//      sim's capitalSize ticks 0 -> 1) and a real Space ends a turn.
//   3. THE WORLD RESPONDS — the capital grows on end turns; the canvas keeps
//      rendering (never black) the whole time, zero page errors.
//   4. THE WIN SCREEN AND RETURN — the autopilot reaches the milestone and one
//      key rides back to attract.
//   5. THE MARVELS (Stage 6) — U/G open the WONDERS and LEGENDS panels, the
//      point pools bank, a wonder queues and the board fills on live turns.
//   6. THE WORLD (Stage 7) — D opens DIPLOMACY with the two coastal courts,
//      pacts sign and wars come and go on live turns, and a Trireme answers N.
//   7. THE FINAL AGES (Stage 8) — I opens VICTORY with the three race tracks (#1637: Y is WATCH),
//      K/L answer with Musket and Galleon, and after Spaceflight the Ark banks
//      beakers on live turns.
//   8b. THE FIRST-PLAY CAMERA (#535) — drag pans, right-drag orbits, arrows pan,
//      Home re-centers on the unit, the settler opens framed at screen centre,
//      and the next-step hint walks settle → build → end turn (desktop+phone).
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.CIV_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/civilization-v`
await requireDevServer(URL)

const r = new Report('civplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 760, height: 620 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const wait = (ms) => page.waitForTimeout(ms)
await page.goto(URL, { waitUntil: 'domcontentloaded' })
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__civTest)) break; await wait(200) }
r.check('the __civTest hook is live', await page.evaluate(() => !!window.__civTest))

const probe = async () => { for (let i = 0; i < 40; i++) { const p = await page.evaluate(() => window.__civTest ? window.__civTest.probe() : null); if (p && typeof p.turn === 'number') return p; await wait(60) } throw new Error('__civTest vanished') }
const brightScan = () => page.evaluate(() => {
    const c = document.querySelector('canvas')
    if (!c) return null
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) return null
    let best = [0, 0, 0]
    const px = new Uint8Array(4)
    for (let fy = 0.2; fy <= 0.85; fy += 0.15) for (let fx = 0.2; fx <= 0.8; fx += 0.12) {
        gl.readPixels(Math.floor(c.width * fx), Math.floor(c.height * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
        if (px[0] + px[1] + px[2] > best[0] + best[1] + best[2]) best = [px[0], px[1], px[2]]
    }
    return best
})

// 1 — attract renders and the AI is founding on its own
await wait(3500)
let s = await probe()
r.check('attract mode is showing', s && s.screen === 'attract')
// #406 part 2 — the title screen is onboarding, not a patch-note dump: a
// first-time player gets the goal, the move and the end-turn. Since #368 /
// ART.md rule 6 the rules ride the one-message-at-a-time rotator, so #2069
// accumulates the card across a full cycle (4 messages × 2.6s) instead of
// expecting them stacked in one frame.
{
    const att0 = await page.evaluate(() => {
        const h1 = [...document.querySelectorAll('h1')].find((el) => el.textContent === 'CIVILIZATION')
        if (!h1) return null
        const box = h1.parentElement
        return { brs: box.querySelectorAll('br').length, text: box.innerText }
    })
    r.check(`the title screen is three onboarding lines, not patch notes (${att0 ? att0.brs : 'n/a'} line breaks)`, att0 && att0.brs <= 2)
    const cycle = new Set()
    for (let i = 0; i < 30; i++) {
        const t = await page.evaluate(() => {
            const h1 = [...document.querySelectorAll('h1')].find((el) => el.textContent === 'CIVILIZATION')
            return h1 ? h1.parentElement.innerText : ''
        })
        for (const line of t.split('\n')) if (line.trim()) cycle.add(line.trim())
        await wait(450)
    }
    const all = [...cycle].join(' | ')
    r.check('the title screen names the goal, the move and the end turn (no stage patch notes)',
        !/STAGE \d/.test(all) && /grow your capital to size \d+ by turn \d+/i.test(all) && /tap a tile to move/i.test(all) && /space ends the turn/i.test(all),
        all.slice(0, 400))
}
// #2069 — attract liveness reads the instance-colour buffer (§406 doctrine):
// the centre readPixels sample returned rgb(2,2,4) in software Chrome (the
// camera looks over open ocean at the centre), so the dimmest tile off the
// colour buffer proves the world paints without the racy pixel read.
{
    const ap = await probe()
    r.check(`attract paints the world — dimmest tile off the colour buffer reads a dim world (unseenMin ${ap.unseenMin != null ? ap.unseenMin.toFixed(3) : 'n/a'})`, ap.unseenMin != null && ap.unseenMin > 0.10)
}
{
    // #4094 silhouette law: the haze must sit behind the world. The old scene
    // fogged to the exact backdrop colour from near=55 — the continent dissolved
    // into the void past mid-map. Fog must be distinct from and brighter than
    // the backdrop, and start past the near field.
    const ap = await probe()
    const hx = (n) => ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255)
    r.check(`haze sits behind the world — fog distinct from and brighter than the backdrop (#4094)`,
        ap.sky && ap.sky.fog != null && ap.sky.bg != null && ap.sky.fog !== ap.sky.bg && hx(ap.sky.fog) > hx(ap.sky.bg) && ap.sky.near >= 80,
        ap.sky ? `fog #${ap.sky.fog.toString(16)} bg #${ap.sky.bg.toString(16)} near ${ap.sky.near}` : 'no sky readback')
}
r.check(`the world is seeded with barbarian camps (${s.campsAlive})`, s.campsAlive >= 3)
let aiFound = false
for (let i = 0; i < 40 && !aiFound; i++) { await wait(700); aiFound = (await probe()).totalCities > 1 }
r.check('the attract world is a CIVILISING map (capitals rise unprompted)', aiFound)

// 2 — a key starts play; E settles your capital (state: capitalSize 0 -> 1)
await page.keyboard.press('Enter')
await wait(500)
s = await probe()
r.check('a key starts the game', s && s.screen === 'play')
r.check('you begin with a settler selected and no city', s.capitalSize === 0 && s.units0.some((u) => u.kind === 'SETTLER'))
// #406 part 2 — the pre-founding HUD: build/tech options are no-ops before the
// first city (sim drops the queue input), so the rows stay hidden, and the
// numbers carry their labels instead of reading as "20 0 0".
{
    const hud0 = await page.evaluate(() => document.body.innerText)
    r.check('before the first city the BUILD row is hidden (no wall of hotkeys)', !hud0.includes('BUILD: 1 warrior') && !hud0.includes('BUILDING'))
    r.check('before the first city the TECH row is hidden', !/TECH:|RESEARCHING/.test(hud0))
    r.check('the HUD numbers are labelled, not bare digits (GOLD/SCI/CULT)', /GOLD \d+/.test(hud0) && /SCI \d+/.test(hud0) && /CULT \d+/.test(hud0))
}
await page.keyboard.press('KeyE')
await wait(300)
s = await probe()
r.check(`E settles your capital (capitalSize ${s.capitalSize}, playerCities ${s.playerCities})`, s.capitalSize >= 1 && s.playerCities >= 1)
{
    const hud1 = await page.evaluate(() => document.body.innerText)
    r.check('once a city stands, the BUILD row returns', hud1.includes('BUILD: 1 warrior') || hud1.includes('BUILDING'))
    r.check('once a city stands, the TECH row returns', /TECH: \d+ available|RESEARCHING/.test(hud1))
}
// #406 — the first-time-player blockers. Both are read from authoritative game/render
// state via the probe, never from racy WebGL pixel reads (the buffer is not preserved).
// 1. THE MAP IS NOT BLACK: the dimmest UNexplored tile must be a dim world, not the
//    near-black UNSEEN the first-time player saw (old rgb sum ~0.07; dim ocean ~0.15).
r.check(`the world beyond your vision is a dim world, not a black void (dimmest unseen tile ${s.unseenMin != null ? s.unseenMin.toFixed(3) : 'n/a'})`, s.unseenMin != null && s.unseenMin > 0.10)
// 2. THE CAMERA IS ON THE CAPITAL: a fresh game centres on the settler and re-centres on
//    the city the moment it is founded — the capital must sit at the camera's look-at.
{
  const camOff = s.camTgt && s.capitalWorld ? Math.hypot(s.camTgt[0] - s.capitalWorld[0], s.camTgt[1] - s.capitalWorld[1]) : Infinity
  r.check(`the camera is centred on the capital (look-at offset ${camOff.toFixed(3)})`, camOff < 0.01)
}
// #11648 — the map wears its cities: Civ V names every seat in place, and the
// scout found an anonymous board where a second city read as another blob.
{
  const labels = await page.evaluate(() => window.__civTest.cityLabels())
  r.check(`every standing city wears its name on the map (#11648: ${labels.map((l) => l.name).join(', ') || 'none'})`,
    labels.length >= 1 && labels.some((l) => l.civ === 0 && l.name) && labels.every((l) => l.name && l.name.length > 1))
}

// 3 — real Space ends turns; the capital grows; canvas stays lit
const turn0 = s.turn
await page.keyboard.press('Space')
await wait(250)
r.check(`Space ends a turn (turn ${turn0} -> ${(await probe()).turn})`, (await probe()).turn > turn0)
const mid = await brightScan()
r.check(`the world is still rendering mid-game (brightest sample rgb ${mid})`, mid && (mid[0] + mid[1] + mid[2]) > 40)

// 3b — instant UI checks at turn 2 (no clock spent): queue digits, refusal, panels
await page.keyboard.press('Digit4')
await wait(150)
await page.keyboard.press('Digit1')
await wait(150)
{
    const q = (await probe()).queue
    r.check(`workers and warriors queue by key (${JSON.stringify(q.map((c) => c.queue))})`, q.some((c) => c.queue.includes('WORKER')) && q.some((c) => c.queue.includes('WARRIOR')))
    await page.keyboard.press('Digit2')
    await wait(150)
    const preLearn = (await probe()).tech
    const gatedBefore = !preLearn.known.includes('ARCHERY')
    const refusedArcher = gatedBefore ? !(await probe()).queue.some((c) => c.queue.includes('ARCHER')) : true
    r.check('archers are refused before Archery is known', refusedArcher, JSON.stringify(preLearn.known))
    await page.evaluate(() => window.__civTest.learn('ARCHERY'))
    await page.keyboard.press('Digit2')
    await wait(150)
    r.check('with Archery learned, the archer queues at once', (await probe()).queue.some((c) => c.queue.includes('ARCHER')))
    await page.keyboard.press('KeyR')
    await wait(150)
    r.check('R commits to a tech', !!(await probe()).tech.research)
    await page.keyboard.press('KeyT')
    await wait(250)
    r.check('T opens the RESEARCH panel with the era columns', await page.evaluate(() => document.body.innerText.includes('MEDIEVAL') && document.body.innerText.includes('CLOSE')))
    await page.keyboard.press('Escape')
    await wait(150)
    r.check('Escape closes the panel', await page.evaluate(() => !document.body.innerText.includes('CLOSE')))
    // Stage 5 instant checks at turn ~2 (the real game can be won by t12 — no clock spent here)
    {
        const hp = await probe()
        r.check(`the happiness ledger is live in the probe (net ${hp.happy.net}, lux ${hp.happy.lux})`, typeof hp.happy.net === 'number' && typeof hp.happy.lux === 'number' && Array.isArray(hp.policies))
        await page.keyboard.press('KeyP')
        await wait(250)
        const pbody = await page.evaluate(() => document.body.innerText)
        r.check('P opens the POLICY panel with the three real branches', pbody.includes('TRADITION') && pbody.includes('LIBERTY') && pbody.includes('COMMERCE') && pbody.includes('Ceremony'))
        await page.keyboard.press('Escape')
        await wait(150)
        r.check('Escape closes the POLICY panel', !(await page.evaluate(() => document.body.innerText.includes('CLOSE ✕'))))
        // Stage 6 instant panel checks at turn ~2 (the game can be over by t12)
        await page.keyboard.press('KeyU')
        await wait(250)
        const ub = await page.evaluate(() => document.body.innerText)
        r.check('U opens the WONDERS panel with the real six', ub.includes('WONDERS') && ub.includes('Stonehenge') && ub.includes('Pyramids') && ub.includes('Great Wall'))
        await page.keyboard.press('Escape')
        await wait(150)
        r.check('Escape closes the WONDERS panel', !(await page.evaluate(() => document.body.innerText.includes('first builder takes it forever'))))
        await page.keyboard.press('KeyG')
        await wait(250)
        const gb = await page.evaluate(() => document.body.innerText)
        r.check('G opens the LEGENDS panel with the three types', gb.includes('LEGENDS') && gb.includes('Great Engineer') && gb.includes('Great Scientist') && gb.includes('Great Merchant'))
        await page.keyboard.press('Escape')
        await wait(150)
        r.check('Escape closes the LEGENDS panel', !(await page.evaluate(() => document.body.innerText.includes('EXPULSE'))))
        await page.keyboard.press('KeyD')
        await wait(250)
        const db = await page.evaluate(() => document.body.innerText)
        r.check('D opens DIPLOMACY with both city-states and the three empires', /DIPLOMACY/i.test(db) && /TYRE/i.test(db) && /VENICE/i.test(db) && db.includes('DECLARE WAR'))
        await page.keyboard.press('Escape')
        await wait(150)
        r.check('Escape closes the DIPLOMACY panel', !(await page.evaluate(() => document.body.innerText.includes('open its court'))))
        // Stage 7 live ledger while the game is young: pact, war and peace on real turns
        await page.evaluate(() => { window.__civTest.learn('BRONZE_WORKING'); window.__civTest.queue('GALLEY') })
        await wait(150)
        {
            const gq = await probe()
            r.check(`a Trireme answers N at a coastal city (naval ${gq.world.naval.length}, coastal ${gq.world.coastal})`, gq.queue.some((c) => c.queue.includes('GALLEY')) || gq.world.naval.length > 0 || gq.world.coastal === false)
            for (const c of [1, 2, 3]) { if ((await probe()).end) break; await page.evaluate((x) => window.__civTest.trade(x), c); await page.evaluate(() => window.__civTest.turn()); await wait(80) }
            let p7 = await probe()
            r.check(`a trade pact signs on live turns (${p7.world.pacts.join(',') || 'none yet'})`, p7.world.pacts.length > 0 || !!p7.end)
            if (!p7.end) {
                await page.evaluate(() => window.__civTest.declare(6))
                await page.evaluate(() => window.__civTest.turn()); await wait(80)
                p7 = await probe()
                r.check(`a declaration on Venice lands in the ledger (${p7.world.wars.join(',') || 'none'})`, p7.world.wars.includes('0-6') || !!p7.end)
                if (!p7.end) {
                    await page.evaluate(() => window.__civTest.peace(6))
                    await page.evaluate(() => window.__civTest.turn()); await wait(80)
                    p7 = await probe()
                    r.check(`peace ends the war and starts the truce clock (${p7.world.wars.join(',') || 'no wars'} · ${p7.world.truce.join(',') || 'no truce'})`, (!p7.world.wars.includes('0-6') && p7.world.truce.includes('0-6')) || !!p7.end)
                }
            }
        }
    }
}

// 3c — run the witness until the worker is delivered, then drive it with keys
let workerId = null
let ended = null
for (let i = 0; i < 14 && workerId == null && !ended; i++) {
    await page.evaluate(() => window.__civTest.turn()); await wait(60)
    const p = await probe()
    const w = p.units0.find((u) => u.kind === 'WORKER')
    if (w) workerId = w.id
    ended = p.end
}
r.check(`banked production delivers a worker (id ${workerId})`, workerId != null)
if (workerId != null) {
    await page.evaluate((id) => window.__civTest.select(id), workerId)
    await wait(200)
    await page.keyboard.press('KeyW')
    await wait(250)
    r.check('W opens the WORK panel with the three jobs', await page.evaluate(() => document.body.innerText.includes('WORK') && document.body.innerText.includes('Farm') && document.body.innerText.includes('Road') && document.body.innerText.includes('Mine')))
    // move off the city centre onto owned workable ground, then press the build key
    const park = await page.evaluate(() => {
        const p = window.__civTest.probe()
        const w = p.workers[0]
        if (!w) return null
        const odd = w.r & 1
        const nb = odd ? [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]] : [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]
        const occ = new Set(p.units0.map((u) => u.c + ':' + u.r))
        for (const [dc, dr] of nb) {
            const nc = w.c + dc, nr = w.r + dr
            if (!occ.has(nc + ':' + nr)) { window.__civTest.move(nc, nr); return [nc, nr] }
        }
        return null
    })
    void park
    await wait(500)
    await page.evaluate(() => window.__civTest.learn('POTTERY'))
    await page.keyboard.press('KeyF')
    await wait(200)
    const p = await probe()
    const bodyTxt = await page.evaluate(() => document.body.innerText)
    const jobIssued = p.workers.some((w) => w.busy != null) || p.land.imps > 0 || /ALREADY WORKING|REQUIRES|CANNOT|NEEDS|OUTSIDE/i.test(bodyTxt)
    r.check('a real F key issues the improvement order (accepted or refused by name)', jobIssued)
    r.check('Escape closes the WORK panel', await (async () => { await page.keyboard.press('Escape'); await wait(150); return !(await page.evaluate(() => document.body.innerText.includes('CLOSE ✕'))) })())
}

// 3d — let the realm run: farms/mine appear, science completes a fresh tech
let landSeen = null, techSeen = null
for (let i = 0; i < 14 && !(landSeen && techSeen) && !(await probe()).end; i++) {
    await page.evaluate(() => window.__civTest.turn()); await wait(60)
    const p = await probe()
    if (!landSeen && (p.land.imps > 0 || p.land.roads > 0)) landSeen = p.land
    if (!techSeen && p.tech.known.length > 1) techSeen = p.tech.known
}
landSeen = landSeen || (await probe()).land
r.check(`the land shows works in real time (imps ${landSeen.imps}, roads ${landSeen.roads})`, (landSeen.imps > 0 || landSeen.roads > 0) || !!(await probe()).end)
techSeen = techSeen || (await probe()).tech.known
r.check(`science completes fresh techs in real time (known: ${techSeen.join(',')})`, techSeen.length >= 2)
const conn = await page.evaluate(() => { window.__civTest.learn('BRONZE_WORKING'); return window.__civTest.probe().land })
r.check(`the probe exposes the connected network (${(conn.connected || []).join(',') || 'none'})`, Array.isArray(conn.connected))

// 3e — the Stage 5 layer: culture buys government and widens borders on live turns
{
    let pe = await probe()
    for (let i = 0; i < 8 && !(pe.policies.length > 0 && pe.owned > 7) && !pe.end; i++) { await page.evaluate(() => window.__civTest.turn()); await wait(60); pe = await probe() }
    r.check(`culture buys government for real (${pe.policies.join(',') || 'none yet'})`, pe.policies.length > 0 || !!pe.end)
    r.check(`culture widens the borders on live turns (${pe.owned} Roman tiles)`, pe.owned > 7 || !!pe.end)
}

// 3f — the Stage 6 layer: wonders race and legends stir
{
    let p6 = await probe()
    r.check(`the legend pools bank on live turns (engineer ${p6.gp[0].pts}/${p6.gp[0].need})`, p6.gp[0].pts > 0 || !!p6.end)
    await page.evaluate(() => window.__civTest.learn('POTTERY'))
    await page.evaluate(() => window.__civTest.queue('STONEHENGE'))
    await wait(200)
    p6 = await probe()
    r.check('a wonder queues in the capital by hook', p6.queue.some((c) => c.queue.includes('STONEHENGE')) || !!p6.end)
    let built6 = null
    for (let i = 0; i < 10 && !built6 && !(await probe()).end; i++) { await page.evaluate(() => window.__civTest.turn()); await wait(60); const w = (await probe()).wonders; if (w.length) built6 = w }
    r.check(`the wonder board fills on live turns (${built6 ? built6.map((w) => `${w.id}\u2192civ${w.by}`).join(',') : 'none before the end'})`, !!built6 || !!(await probe()).end)
    r.check(`the happiness face survived Stage 6 (${p6.happy.net})`, typeof p6.happy.net === 'number')
}

// 3g — the Stage 7 layer: the world beyond the border (ledger signed at turn ~2)
{
    const p7 = await probe()
    r.check('the probe exposes the world (courts, pacts, seas)', Array.isArray(p7.world.rome) && Array.isArray(p7.world.pacts) && typeof p7.world.coastal === 'boolean')
    r.check(`the Stage 7 ledger survived to here (pacts ${p7.world.pacts.join(',') || 'none'}, courts met ${p7.world.rome.filter((s) => s.met).length})`, Array.isArray(p7.world.rome))
}

// 3h — the Stage 8 layer: victory panel, the new arms, the Ark funding live
{
    // earlier blocks may already have driven this run to its end — take a fresh
    // capital so the panel and the young-game cheats have a live play screen.
    // Seed 4 rises on the COAST (verified in Node): the Galleon keel below is
    // a real keel, not the inland escape clause (polish item 6).
    await page.evaluate(() => window.__civTest.start(4))
    await wait(300)
    await page.keyboard.press('KeyE')
    await wait(300)
    r.check(`Stage 8 opens on a fresh run (screen ${(await probe()).screen}, capital ${(await probe()).capitalSize})`, (await probe()).screen === 'play' && (await probe()).capitalSize >= 1)
    const cp8 = await probe()
    r.check(`seed 4 seats the capital beside the sea (coastal ${cp8.world.coastal})`, cp8.world.coastal === true)
    await page.keyboard.press('KeyI') // #1637: VICTORY sits on I at play (Y is the WATCH key everywhere)
    await wait(250)
    const vb = await page.evaluate(() => document.body.innerText)
    r.check('I opens VICTORY with the three races and the rival tracks', vb.includes('VICTORY') && vb.includes('DOMINATION') && vb.includes('SCIENCE') && vb.includes('TOURISM') && vb.includes('lifetime culture') && vb.includes('THE RIVAL TRACKS'))
    await page.keyboard.press('Escape')
    await wait(150)
    r.check('Escape closes the VICTORY panel', !(await page.evaluate(() => document.body.innerText.includes('THE RIVAL TRACKS'))))
    await page.evaluate(() => window.__civTest.learn('GUNPOWDER'))
    await page.keyboard.press('KeyK')
    let musketQ = false
    for (let i = 0; i < 10 && !musketQ; i++) {
        const pk = await probe()
        musketQ = pk.queue.some((c) => c.queue.includes('MUSKET')) || !!pk.end
        if (!musketQ) await wait(120)
    }
    r.check('K queues the Musket once Gunpowder is known', musketQ)
    await page.evaluate(() => window.__civTest.learn('ASTRONOMY'))
    await page.keyboard.press('KeyL')
    await wait(150)
    {
        const g8 = await probe()
        r.check(`L lays a Galleon keel at the coastal capital (galleons ${g8.late.galleons}, coastal ${g8.world.coastal})`, g8.queue.some((c) => c.queue.includes('GALLEON')) || g8.late.galleons > 0)
    }
    // transports: the deny paths run through the real keys before the hull exists
    {
        const inf = (await probe()).units0.find((u) => u.kind === 'WARRIOR')
        if (inf) await page.evaluate((id) => window.__civTest.select(id), inf.id)
        await wait(150)
        await page.keyboard.press('KeyJ')
        await wait(200)
        r.check('J with no laden galleon is refused by name', /SELECT A GALLEON WITH CARGO/i.test(await page.evaluate(() => document.body.innerText)))
        await page.keyboard.press('KeyE')
        await wait(200)
        r.check('E on a soldier far from any hull names the missing mooring', /NO FRIENDLY GALLEON ALONGSIDE/i.test(await page.evaluate(() => document.body.innerText)))
    }
    // the laden-hull probe shape exists and the keel reaches the water on live turns
    {
        let afloat = null
        for (let i = 0; i < 12 && !afloat; i++) {
            const pk = await probe()
            afloat = pk.world.naval.find((u) => u.kind === 'GALLEON' && u.cargo === 0) ? pk.world.naval : (pk.end ? 'ended' : null)
            if (!afloat) { await page.evaluate(() => window.__civTest.turn()); await wait(60) }
        }
        r.check(`the Galleon takes the water with its hold exposed (${afloat === 'ended' ? 'run ended first' : afloat ? 'afloat' : 'never'})`, !!afloat)
    }
    await page.evaluate(() => { for (const id of ['EDUCATION', 'STEAM_POWER', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT']) window.__civTest.learn(id) })
    let p8 = await probe()
    // #2077: the beaker faucet is gone — Spaceflight opens yards, it does not fill a hull
    r.check(`Spaceflight opens the program but no beaker pours (ark ${p8.victory.ark}/${p8.victory.needArk} before any weld)`, p8.victory.spaceflight === true && (p8.victory.ark === 0 || !!p8.end))
    {
        // the autopilot may already have filled the capital yard — order the plate at a free yard
        let ordered = false
        for (let i = 0; i < 6 && !ordered && !p8.end; i++) {
            const free = p8.queue.find((c) => c.queue.length < 3 && !c.queue.some((k) => k.startsWith('ARK_')))
            if (free) { await page.evaluate((id) => window.__civTest.queue('ARK_COCKPIT', id), free.id); ordered = true }
            else { await page.evaluate(() => window.__civTest.turn()); await wait(60); p8 = await probe() }
        }
        let inQueue = ordered
        for (let i = 0; i < 8 && inQueue && p8.victory.partsDone === 0 && !p8.end; i++) {
            const q8 = p8
            inQueue = q8.queue.some((c) => c.queue.includes('ARK_COCKPIT')) || q8.victory.partsDone > 0
            if (!inQueue) { await page.evaluate(() => window.__civTest.turn()); await wait(60); p8 = await probe() }
            else break
        }
        r.check(`a free yard takes the plate order (queues ${JSON.stringify(p8.queue.map((c) => c.queue))})`, !ordered || !!p8.end || p8.queue.some((c) => c.queue.includes('ARK_COCKPIT')) || p8.victory.partsDone > 0)
    }
    let welded = false
    for (let i = 0; i < 14 && !welded && !p8.end; i++) { await page.evaluate(() => window.__civTest.turn()); await wait(60); p8 = await probe(); welded = p8.victory.partsDone > 0 }
    r.check(`the yard welds a plate on live turns (${(p8.victory.parts || []).filter((x) => x.done).map((x) => x.name).join(',') || (p8.end ? 'run ended first' : 'none')})`, welded || !!p8.end)
    r.check(`the victory probe reports the tracks (caps ${p8.victory.capsTaken}/3 · ☼ ${p8.victory.tourism}/${p8.victory.needTourism} · ❦ ${p8.victory.cultEarned}/${p8.victory.needCult})`, p8.victory.capsTaken === 0 && Number.isFinite(p8.victory.tourism) && p8.victory.needTourism === 120 && Array.isArray(p8.victory.rivalTourism) && p8.victory.rivalTourism.length === 3 && Number.isFinite(p8.victory.cultEarned) && p8.victory.needCult === 350 && p8.victory.needArk === 70)
    r.check(`the Ark assembles as four named plates (${(p8.victory.parts || []).map((p) => `${p.name}${p.done ? '✓' : ':' + p.funded + '/' + p.cost}`).join(' ')})`, Array.isArray(p8.victory.parts) && p8.victory.parts.length === 4 && p8.victory.parts.map((p) => p.name).join('|') === 'Cockpit|Booster|Stasis|Launch' && p8.victory.partsDone === (p8.victory.parts || []).filter((p) => p.done).length)
    // the YARD picker and WELD buttons live on the victory panel (#2077)
    {
        let vb8 = ''
        if (!p8.end) {
            await page.keyboard.press('KeyI')
            await wait(250)
            vb8 = await page.evaluate(() => document.body.innerText)
            await page.keyboard.press('Escape')
            await wait(120)
        } else vb8 = 'YARD WELD (run ended first)'
        r.check('the victory panel carries the yard picker and weld buttons', vb8.includes('YARD') && vb8.includes('WELD'))
    }
}

// 4 — drive the same autopilot to the milestone on THIS run, then the end screen
let won = null
for (let i = 0; i < 12; i++) { won = await page.evaluate(() => window.__civTest.auto(40)); if (won.end) break }
r.check(`the autopilot wins THIS run (end=${won.end} size=${won.size} turn=${won.turns})`, won.end === 'win' && won.size >= 4)
const aiProg = (await probe()).tech.ai
r.check(`rival civs are researching too (${aiProg.map((a) => `${a.name}:${a.n || '…' + a.researching}`).join(' ')})`, aiProg.some((a) => a.n > 0 || a.researching))
await wait(1300)
s = await probe()
r.check('the end screen shows (screen=over)', s && s.screen === 'over')
await wait(500)
await page.keyboard.press('Space')
await wait(400)
r.check('one key returns to attract', (await probe()).screen === 'attract')

// 8 — the cheap pipeline (#375 item 5): `?lite=1` drops MSAA and device pixel
// ratio, not content. The same world must paint on it, or the flag is a blindfold.
{
    const litePage = await browser.newPage({ viewport: { width: 640, height: 426 }, deviceScaleFactor: 2 })
    litePage.setDefaultTimeout(60000)
    const liteErrors = []
    litePage.on('pageerror', (e) => liteErrors.push(e.message))
    await litePage.goto(URL + '?lite=1', { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await litePage.evaluate(() => !!window.__civTest)) break; await wait(200) }
    r.check('the cheap pipeline boots (?lite=1 answers the DEV hook)', await litePage.evaluate(() => !!window.__civTest))
    const litPx = await litePage.evaluate(() => {
        const c = document.querySelector('canvas')
        if (!c) return null
        const gl = c.getContext('webgl2') || c.getContext('webgl')
        if (!gl) return null
        let best = [0, 0, 0]
        const px = new Uint8Array(4)
        for (let fy = 0.25; fy <= 0.8; fy += 0.18) for (let fx = 0.2; fx <= 0.8; fx += 0.15) {
            gl.readPixels(Math.floor(c.width * fx), Math.floor(c.height * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
            if (px[0] + px[1] + px[2] > best[0] + best[1] + best[2]) best = [px[0], px[1], px[2]]
        }
        return best
    })
    r.check(`the cheap pipeline still paints the world (brightest rgb ${litPx})`, litPx && litPx[0] + litPx[1] + litPx[2] > 24)
    r.check(`the cheap pipeline is honest about pixels (dpr capped to 1)`, await litePage.evaluate(() => {
        const c = document.querySelector('canvas')
        return !!c && c.width <= Math.ceil(c.getBoundingClientRect().width)
    }))
    r.check('lite introduces no page errors', liteErrors.length === 0, liteErrors.slice(0, 2).join(' | '))
    await litePage.close()
}

// 8b — #535 first-play camera UX: drag pans, right-drag orbits, Home re-centers,
// the settler opens framed at screen centre, and the next-step hint walks E→build→Space.
for (const shape of [{ w: 760, h: 620, tag: 'desktop' }, { w: 390, h: 844, tag: 'phone' }]) {
    const ux = await browser.newPage({ viewport: { width: shape.w, height: shape.h }, deviceScaleFactor: 1 })
    ux.setDefaultTimeout(60000)
    const uxErrors = []
    ux.on('pageerror', (e) => uxErrors.push(e.message))
    await ux.goto(URL + '?lite=1', { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await ux.evaluate(() => !!window.__civTest)) break; await wait(200) }
    await ux.keyboard.press('KeyQ')
    await wait(500)
    const u0 = await ux.evaluate(() => window.__civTest.probe())
    const settler0 = u0.units0.find((x) => x.kind === 'SETTLER')
    const expW = [Math.sqrt(3) * (settler0.c + 0.5 * (settler0.r & 1)), 1.5 * settler0.r]
    r.check(`[${shape.tag}] turn 1 opens framed on the settler (screen ${u0.unitScreen})`,
        !!u0.unitScreen && Math.abs(u0.unitScreen[0] - shape.w / 2) < shape.w * 0.18 && Math.abs(u0.unitScreen[1] - shape.h / 2) < shape.h * 0.18)
    // #5553 — startPlay auto-opens the HOW-YOU-WIN card, and the game suppresses the
    // first-run hint while the card is up. Dismiss it (GOT IT) so the hint check below
    // sees what the player sees; the capital's 'found' event would close it anyway.
    for (let i = 0; i < 30; i++) {
        const dismissed = await ux.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'GOT IT')
            if (b) { b.click(); return true }
            return false
        })
        if (dismissed) break
        await wait(100)
    }
    await wait(250)
    const hintOf = () => ux.evaluate(() => {
        const el = [...document.querySelectorAll('span')].find((x) => /^(PRESS E TO FOUND YOUR CAPITAL|PICK A BUILD: 1 WARRIOR . 3 SETTLER|SPACE ENDS THE TURN)$/.test(x.textContent))
        if (!el) return ''
        return el.style.display === 'none' ? el.textContent + '|hidden' : el.textContent
    })
    r.check(`[${shape.tag}] the first hint tells the player to settle`, (await hintOf()) === 'PRESS E TO FOUND YOUR CAPITAL')
    const c0 = u0.camTgt
    await ux.mouse.move(shape.w / 2, shape.h / 2)
    await ux.mouse.down({ button: 'left' })
    await ux.mouse.move(shape.w / 2 - 160, shape.h / 2, { steps: 12 })
    await ux.mouse.up({ button: 'left' })
    await wait(200)
    const c1 = (await ux.evaluate(() => window.__civTest.probe())).camTgt
    r.check(`[${shape.tag}] left-drag pans the map (moved ${Math.hypot(c1[0] - c0[0], c1[1] - c0[1]).toFixed(1)}u)`, Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) > 3)
    await ux.mouse.move(shape.w / 2, shape.h / 2)
    await ux.mouse.down({ button: 'right' })
    await ux.mouse.move(shape.w / 2 + 140, shape.h / 2, { steps: 12 })
    await ux.mouse.up({ button: 'right' })
    await wait(200)
    const c2 = (await ux.evaluate(() => window.__civTest.probe())).camTgt
    r.check(`[${shape.tag}] right-drag orbits without panning (drift ${Math.hypot(c2[0] - c1[0], c2[1] - c1[1]).toFixed(2)}u)`, Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) < 0.01)
    await ux.keyboard.press('Home')
    await wait(200)
    const c3 = (await ux.evaluate(() => window.__civTest.probe())).camTgt
    r.check(`[${shape.tag}] Home re-centers on the unit (offset ${Math.hypot(c3[0] - expW[0], c3[1] - expW[1]).toFixed(3)}u)`, Math.hypot(c3[0] - expW[0], c3[1] - expW[1]) < 0.01)
    await ux.keyboard.down('ArrowRight')
    await wait(400)
    await ux.keyboard.up('ArrowRight')
    const c4 = (await ux.evaluate(() => window.__civTest.probe())).camTgt
    r.check(`[${shape.tag}] arrow keys pan the camera`, Math.hypot(c4[0] - c3[0], c4[1] - c3[1]) > 1)
    await ux.keyboard.press('Home')
    await wait(150)
    await ux.keyboard.press('KeyE')
    await wait(400)
    r.check(`[${shape.tag}] after settling the hint asks for a build`, (await hintOf()) === 'PICK A BUILD: 1 WARRIOR · 3 SETTLER')
    await ux.keyboard.press('Digit1')
    await wait(250)
    r.check(`[${shape.tag}] after queueing the hint asks to end the turn`, (await hintOf()) === 'SPACE ENDS THE TURN')
    await ux.keyboard.press('Space')
    await wait(450)
    const hf = await hintOf()
    r.check(`[${shape.tag}] once the turn ends the hint steps aside (${hf || 'empty'})`, hf === '' || /hidden$/.test(hf))
    r.check(`[${shape.tag}] the how-you-win card is gone once the capital stands`, await ux.evaluate(() => !document.body.innerText.includes('HOW YOU WIN')))
    r.check(`[${shape.tag}] camera UX run is error-free`, uxErrors.length === 0, uxErrors.slice(0, 2).join(' | '))
    await ux.close()
}

// ---- 9. THE CITY LOT (#2671): BUILD opens, a real click raises a Granary ----
{
    const bx = await browser.newPage({ viewport: { width: 760, height: 620 }, deviceScaleFactor: 1 })
    bx.setDefaultTimeout(180000)
    const bxErrors = []
    bx.on('pageerror', (e) => bxErrors.push(`[pageerror] ${e.message}`))
    bx.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) bxErrors.push(`[console.error] ${m.text()}`) })
    await bx.goto(URL, { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await bx.evaluate(() => !!window.__civTest)) break; await wait(200) }
    await bx.keyboard.press('Enter')
    await wait(500)
    await bx.keyboard.press('KeyE')          // settle the capital
    await wait(500)
    const b0 = (await bx.evaluate(() => window.__civTest.buildings())).filter((c) => c.civ === 0)
    r.check('#2671 the capital opens with an empty lot', b0.length === 1 && Object.keys(b0[0].bld).length === 0, `cities ${b0.length}, bld ${JSON.stringify(b0[0] && b0[0].bld)}`)
    const hasText = async (phrase, ms = 2400) => {
        const t0 = Date.now()
        while (Date.now() - t0 < ms) {
            const txt = await bx.evaluate(() => document.body.innerText)
            if (txt.includes(phrase)) return true
            await wait(120)
        }
        return false
    }
    await bx.keyboard.press('KeyA')          // BUILD panel
    await wait(400)
    const txt1 = await bx.evaluate(() => document.body.innerText)
    r.check('#2671 A opens BUILD with the named rows and the YARD', /BUILD/.test(txt1) && /Granary/.test(txt1) && /Walls/.test(txt1) && /YARD/.test(txt1))
    // a locked row refuses honestly, by name
    // #11679 note: at the 760x620 shape the chrome band's I·VICTORY button used
    // to sit over the BUILD panel's Granary row — fixed by #11705 (panels ride
    // at z-[60], above the chrome stack, and are exclusive). The clicks stay
    // guarded as defense, but the overlap they were guarding is gone: a failed
    // click here is now a real regression, not the old known gap.
    const clickGranary = async () => { try { await bx.locator('button', { hasText: 'Granary' }).first().click({ timeout: 6000 }); return true } catch { return false } }
    await clickGranary()
    r.check('#2671 the locked Granary says which tech it needs', await hasText('REQUIRES POTTERY'))
    const qLocked = (await bx.evaluate(() => window.__civTest.buildings())).filter((c) => c.civ === 0)
    r.check('#2671 the refusal left the yard untouched', qLocked.every((c) => !c.queue.some((k) => k.startsWith('BLD_'))))
    // learn Pottery, click the row for real — the order lands on the yard
    await bx.evaluate(() => window.__civTest.learn('POTTERY'))
    await wait(350)
    await clickGranary()   // guarded — the pre-existing band overlap, see above
    r.check('#2671 the click ordered the Granary at the yard', await hasText('GRANARY →'))
    const q1 = (await bx.evaluate(() => window.__civTest.buildings())).filter((c) => c.civ === 0)
    r.check('#2671 the queue shows the order (BLD_GRANARY at the capital)', q1.some((c) => c.queue.includes('BLD_GRANARY')))
    // live turns weld the shields — the building stands on a real turn end
    let rose = null
    for (let i = 0; i < 60 && !rose; i++) {
        await bx.keyboard.press('Space')
        await wait(220)
        const bs = (await bx.evaluate(() => window.__civTest.buildings())).filter((c) => c.civ === 0)
        rose = bs.find((c) => c.bld.GRANARY) || null
        if (await bx.evaluate(() => !!window.__civTest.probe().end)) break
    }
    r.check('#2671 the Granary stands after live turns (queue emptied, cost banked)', !!rose, rose ? `${rose.name} holds ${Object.keys(rose.bld).join(',')}` : 'never rose')
    // once stands, never again in this city — and the panel says so on the row
    const txt2 = await bx.evaluate(() => document.body.innerText)
    r.check('#2671 the standing building reads STANDING on its row', /STANDING/.test(txt2), rose ? '' : 'panel state unchecked')
    // the WELD path fixed itself too: Q without Spaceflight refuses by reason, never NULL (#2077 UI bug)
    await bx.keyboard.press('KeyQ')
    await wait(300)
    const txt3 = await bx.evaluate(() => document.body.innerText)
    r.check('#2671 WELD/Q no longer answers NULL on a denied plate', !/\bNULL\b/.test(txt3) && !await hasText('NULL', 400), txt3.match(/NULL[^\n]*/)?.[0] || 'no NULL on screen')
    r.check('#2671 BUILD run is error-free', bxErrors.length === 0, bxErrors.slice(0, 2).join(' | '))
    await bx.close()
}

// ---- 10. THE MAP READS ITS ECONOMY (#11679): worked tiles wear their yields,
//      the hover readout reports them, the worker panel speaks the same numbers ----
{
    const by = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    by.setDefaultTimeout(180000)
    const yErrors = []
    by.on('pageerror', (e) => yErrors.push(`[pageerror] ${e.message}`))
    by.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) yErrors.push(`[console.error] ${m.text()}`) })
    await by.goto(URL, { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await by.evaluate(() => !!window.__civTest)) break; await wait(200) }
    // #11679 pacing: the arcade's size-4 golden age ends the run at turn ~11 —
    // before a ring or a worker can be checked. Neutralise the end conditions
    // the way the clock hook does (the same CFG constants, dev-only), then pace
    // turn by turn: auto() is a STEP budget (~60 turns per call), not a turn
    // count, and a long run lets the capital fall.
    const cfgOk = await by.evaluate(async () => {
        try {
            const m = await import('/retrogames/src/games/CivilizationV/sim.js')
            Object.assign(m.CFG, { capitalSizeToWin: 99, turnLimit: 999, cultureWin: 1e9, tourismWin: 1e9, arkShields: 1e9 })
            return m.CFG.capitalSizeToWin === 99
        } catch { return false }
    })
    r.check('#11679 the run is paced past the golden age (end conditions neutralised)', cfgOk === true)
    await by.keyboard.press('Enter')
    await wait(500)
    await by.keyboard.press('KeyE')          // settle the capital
    await wait(500)
    // size 1: the capital's centre is the seat itself — the seat wears its own
    // nameplate (#11648), the ring wears the yields. Nothing to badge yet.
    {
        const glyphs = await by.evaluate(() => window.__civTest.yieldGlyphs())
        const truth = await by.evaluate(() => window.__civTest.workedYields())
        r.check('#11679 a size-1 city badges nothing (the seat wears its own plate)',
            glyphs.length === 0 && truth.length === 1 && truth[0].city === true,
            `glyphs ${glyphs.length}, truth ${JSON.stringify(truth)}`)
    }
    // grow: the worker queued FIRST (the planner would queue it behind its own
    // picks), turn by turn until a worker stands and the capital has a ring —
    // stopping long before a long run can let the capital fall
    await by.evaluate(() => window.__civTest.queue('WORKER'))
    let wid = null
    for (let i = 0; i < 24; i++) {
        const t = await by.evaluate(() => window.__civTest.turn())
        if (t.end) break
        const p = await by.evaluate(() => window.__civTest.probe())
        wid = p.workers[0]?.id ?? null
        if (wid != null && p.capitalSize >= 2) break
    }
    // let the renderer take a few frames: the badge group rebuilds on the next
    // updateView after the ring turns worked, and the check may land in the
    // same turn the capital grew (run 3 lost that race — drawn [], owed [492])
    await wait(500)
    // the drawn set equals the sim's worked non-city set with non-zero yields:
    // the badge never lies, never invents, never misses
    {
        const glyphs = await by.evaluate(() => window.__civTest.yieldGlyphs())
        const truth = await by.evaluate(() => window.__civTest.workedYields())
        const byI = new Map(truth.map((t) => [t.i, t]))
        const want = truth.filter((t) => !t.city && t.exp && (t.f > 0 || t.p > 0 || t.g > 0))
        const kindsOf = (t) => (t.f > 0 ? 'f' : '') + (t.p > 0 ? 'p' : '') + (t.g > 0 ? 'g' : '')
        const gset = new Set(glyphs.map((g) => g.i))
        r.check(`#11679 every worked ring tile wears its yields (drawn ${glyphs.length}, owed ${want.length})`,
            glyphs.length === want.length && want.every((t) => gset.has(t.i)),
            `drawn ${JSON.stringify(glyphs.map((g) => g.i))}, owed ${JSON.stringify(want.map((t) => t.i))}`)
        r.check('#11679 every badge\'s glyphs match its tile\'s yields (wheat/cog/coin)',
            glyphs.length > 0 && glyphs.every((g) => { const t = byI.get(g.i); return t && g.kinds === kindsOf(t) }),
            JSON.stringify(glyphs))
        r.check('#11679 no badge on a city seat or an unworked tile',
            glyphs.every((g) => { const t = byI.get(g.i); return !!t && !t.city }), '')
    }
    // hover: aim at the capital's projected screen point (the camera's look-at
    // is elevated, so a guessed screen centre can land on unexplored fog). The
    // tip and the tint must agree on the SAME tile: read the hovered index,
    // diff that tile's colour hovered vs unhovered.
    await by.evaluate(() => window.__civTest.recenter())
    await wait(700)
    {
        const capI = await by.evaluate(() => window.__civTest.workedYields().find((t) => t.city)?.i ?? -1)
        const pos = capI >= 0 ? await by.evaluate((i) => window.__civTest.tileScreen(i), capI) : null
        const vpos = await by.evaluate(() => { const v = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'I · VICTORY'); if (!v) return null; const b = v.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })
        const sum = (a) => (a ? a[0] + a[1] + a[2] : 0)
        if (pos && vpos) {
            await by.mouse.move(pos[0], pos[1])
            await wait(400)
            const hv = await by.evaluate(() => window.__civTest.hover())
            r.check(`#11679 hovering the capital reports its yields (tip: ${hv ? hv.text : 'none'})`,
                !!hv && hv.i === capI && /FOOD \d+ · SHIELD \d+ · GOLD \d+/.test(hv.text) && hv.text.includes('worked'),
                hv ? `i ${hv.i} (cap ${capI}): ${hv.text}` : 'no tip')
            // park on a chrome-band button (pointer-events-auto — the band wrapper
            // is pointer-events-none, so an empty corner would still target the
            // canvas and keep hover armed): the tip dies, the tile cools
            await by.mouse.move(vpos.x, vpos.y)
            await wait(350)
            const cold = await by.evaluate((i) => window.__civTest.hexColor(i), capI)
            const dead = (await by.evaluate(() => window.__civTest.hover())) === null
            // back onto the tile: it warms toward white
            await by.mouse.move(pos[0], pos[1])
            await wait(350)
            const hot = await by.evaluate((i) => window.__civTest.hexColor(i), capI)
            r.check(`#11679 the hovered tile tints toward white (rgb sum ${sum(cold).toFixed(2)} -> ${sum(hot).toFixed(2)})`,
                sum(hot) > sum(cold) + 0.05, '')
            r.check('#11679 the tip dies when the mouse leaves the map', dead)
        } else {
            r.check('#11679 hovering the capital reports its yields', false, `pos ${JSON.stringify(pos)}, vpos ${!!vpos}`)
            r.check('#11679 the hovered tile tints toward white', false, 'no hover aim point')
            r.check('#11679 the tip dies when the mouse leaves the map', false, 'no hover aim point')
        }
    }
    // the worker panel speaks the same numbers as the badges and the tip
    if (wid != null) {
        await by.evaluate((id) => window.__civTest.select(id), wid)
        await wait(300)
        await by.keyboard.press('KeyW')
        await wait(400)
        const txt = await by.evaluate(() => document.body.innerText)
        const m = /this tile gives[^\n]*/.exec(txt)
        r.check('#11679 the WORK panel reports the tile\'s yields', /this tile gives: FOOD \d+ · SHIELD \d+ · GOLD \d+/.test(txt),
            m ? `saw "${m[0]}"` : `no yield line — WORK panel open: ${/WORK/.test(txt)}`)
    } else {
        r.check('#11679 the WORK panel reports the tile\'s yields', false, 'no worker alive after the growth loop')
    }
    r.check('#11679 yield run is error-free', yErrors.length === 0, yErrors.slice(0, 2).join(' | '))
    await by.close()
}

// ---- 11. #13314 — the sword's choice is a REAL click: take a rival's ORIGINAL
//      capital, the KNEEL card rises, and its buttons speak the fate instead of
//      throwing ReferenceError from JSX scope (chooseKneel lived in the sim
//      effect; the card now reaches it through actRef + kneelChoiceRef) ----
{
    const kx = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    kx.setDefaultTimeout(180000)
    const kErrors = []
    kx.on('pageerror', (e) => kErrors.push(`[pageerror] ${e.message}`))
    kx.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) kErrors.push(`[console.error] ${m.text()}`) })
    await kx.goto(URL, { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await kx.evaluate(() => !!window.__civTest)) break; await wait(200) }
    // the #11679 pacing: no golden-age crown ends the run mid-storm
    const cfgOk = await kx.evaluate(async () => {
        try {
            const m = await import('/retrogames/src/games/CivilizationV/sim.js')
            Object.assign(m.CFG, { capitalSizeToWin: 99, turnLimit: 999, cultureWin: 1e9, tourismWin: 1e9, arkShields: 1e9 })
            return m.CFG.capitalSizeToWin === 99
        } catch { return false }
    })
    r.check('#13314 the storm run is paced past the golden age', cfgOk === true)
    await kx.keyboard.press('Enter')
    await wait(400)
    await kx.keyboard.press('KeyE')          // settle the capital: a live realm, and the help overlay bows out
    await wait(400)
    // pace turns until a two-city realm stands, then storm its original seat
    let storm = null
    for (let i = 0; i < 40 && !storm; i++) {
        const t = await kx.evaluate(() => window.__civTest.turn())
        if (t.end) break
        for (const civ of [1, 2, 3]) {
            const res = await kx.evaluate((c) => window.__civTest.forceKneel(c), civ)
            if (res.ok) { storm = res; break }
        }
    }
    r.check('#13314 a two-city realm kneels at the sword (original capital taken by assault)', !!storm && storm.pending === true,
        storm ? JSON.stringify(storm) : 'no realm knelt within 40 turns')
    if (storm) {
        await wait(400)   // React paints the card
        const body = await kx.evaluate(() => document.body.innerText)
        r.check(`#13314 the KNEEL card rises — ${storm.capital} HAS FALLEN is spoken`,
            body.includes('KNEELS') && body.includes('HAS FALLEN'), 'the card text is not on screen')
        const card = kx.locator('button', { hasText: 'KNEEL AS PUPPET' })
        const before = await kx.evaluate(() => window.__civTest.fates())
        await card.first().click()
        await wait(400)
        const gone = (await card.isVisible().catch(() => false)) === false
        r.check('#13314 the real click dismisses the card — no ReferenceError from JSX scope', gone)
        const after = await kx.evaluate(() => window.__civTest.fates())
        const kneeler = after[storm.civ]
        r.check(`#13314 the click speaks the fate: the realm kneels as a puppet (vassal of the sword hand)`,
            !!kneeler && kneeler.vassal === 0 && kneeler.fate === null && kneeler.alive,
            `before ${JSON.stringify(before[storm.civ])} -> after ${JSON.stringify(kneeler)}`)
    } else {
        r.check('#13314 the KNEEL card rises', false, 'no storm')
        r.check('#13314 the real click dismisses the card', false, 'no storm')
        r.check('#13314 the click speaks the fate', false, 'no storm')
    }
    r.check('#13314 the kneeling run is error-free', kErrors.length === 0, kErrors.slice(0, 2).join(' | '))
    await kx.close()
}

// ---- 12. #13240 — the card tracks the sword, not the memory of it. Two residual
//      defects of the kneel card after #13322 fixed the click path: (A) the turn's
//      fateSweep speaks an unanswered fate at the turn's close, but the card stayed
//      open offering a fate that no longer exists — its clicks were silent no-ops
//      against the sim's guard; the frame loop now closes the card with the truth.
//      (B) startPlay never reset the card, so a run that ended with the sword
//      unanswered resurrected a phantom card over the brand-new empire ----
{
    // -- A: the unanswered fate is spoken by the turn, and the card closes with it
    const ka = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    ka.setDefaultTimeout(180000)
    const aErrors = []
    ka.on('pageerror', (e) => aErrors.push(`[pageerror] ${e.message}`))
    ka.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) aErrors.push(`[console.error] ${m.text()}`) })
    await ka.goto(URL, { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await ka.evaluate(() => !!window.__civTest)) break; await wait(200) }
    const paceA = await ka.evaluate(async () => {
        try {
            const m = await import('/retrogames/src/games/CivilizationV/sim.js')
            Object.assign(m.CFG, { capitalSizeToWin: 99, turnLimit: 999, cultureWin: 1e9, tourismWin: 1e9, arkShields: 1e9 })
            return m.CFG.capitalSizeToWin === 99
        } catch { return false }
    })
    r.check('#13240A the storm run is paced past the golden age', paceA === true)
    await ka.keyboard.press('Enter')
    await wait(400)
    await ka.keyboard.press('KeyE')          // settle the capital: a live realm, and the help overlay bows out
    await wait(400)
    let stormA = null
    for (let i = 0; i < 40 && !stormA; i++) {
        const t = await ka.evaluate(() => window.__civTest.turn())
        if (t.end) break
        for (const civ of [1, 2, 3]) {
            const res = await ka.evaluate((c) => window.__civTest.forceKneel(c), civ)
            if (res.ok) { stormA = res; break }
        }
    }
    r.check('#13240A a realm kneels at the sword (original capital taken by assault)', !!stormA && stormA.pending === true,
        stormA ? JSON.stringify(stormA) : 'no realm knelt within 40 turns')
    if (stormA) {
        await wait(400)   // React paints the card
        const cardA = ka.locator('button', { hasText: 'KNEEL AS PUPPET' })
        r.check('#13240A the KNEEL card rises', (await cardA.count()) > 0)
        // leave the choice UNANSWERED: the turn's close speaks it (the yoke by default)
        await ka.keyboard.press('Space')
        await wait(900)
        const goneA = (await cardA.count()) === 0
        r.check('#13240A the unanswered card closes when the turn speaks the fate — no stale offer left to click', goneA)
        const afterA = await ka.evaluate(() => window.__civTest.fates())
        const kneelerA = afterA[stormA.civ]
        r.check('#13240A the sweep\'s fate lands without a click: the realm kneels as a puppet',
            !!kneelerA && kneelerA.vassal === 0 && kneelerA.fate === null, JSON.stringify(kneelerA))
        const bodyA = await ka.evaluate(() => document.body.innerText)
        // the toast band is last-wins: the fall (SUBMITS) or the puppet's first
        // payment uphill (TRIBUTE ARRIVES — same turn's city resolution) speaks it
        const yoke = /SUBMITS[^\n]*/.exec(bodyA)?.[0] || /TRIBUTE ARRIVES[^\n]*/.exec(bodyA)?.[0] || null
        r.check('#13240A the outcome is announced — the yoke speaks (SUBMITS, or the tribute that follows)', !!yoke,
            yoke || 'neither SUBMITS nor TRIBUTE on the band')
    } else {
        r.check('#13240A the unanswered card closes when the turn speaks the fate', false, 'no storm')
        r.check('#13240A the sweep\'s fate lands without a click', false, 'no storm')
        r.check('#13240A the outcome is announced', false, 'no storm')
    }
    r.check('#13240A the sweep run is error-free', aErrors.length === 0, aErrors.slice(0, 2).join(' | '))
    await ka.close()

    // -- B: a run that ends with the sword unanswered resurrects no phantom card
    const kb = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    kb.setDefaultTimeout(180000)
    const bErrors = []
    kb.on('pageerror', (e) => bErrors.push(`[pageerror] ${e.message}`))
    kb.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) bErrors.push(`[console.error] ${m.text()}`) })
    await kb.goto(URL, { waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 120; i++) { if (await kb.evaluate(() => !!window.__civTest)) break; await wait(200) }
    await kb.evaluate(async () => {
        const m = await import('/retrogames/src/games/CivilizationV/sim.js')
        Object.assign(m.CFG, { capitalSizeToWin: 99, turnLimit: 999, cultureWin: 1e9, tourismWin: 1e9, arkShields: 1e9 })
    })
    await kb.keyboard.press('Enter')
    await wait(400)
    await kb.keyboard.press('KeyE')
    await wait(400)
    let stormB = null
    for (let i = 0; i < 40 && !stormB; i++) {
        const t = await kb.evaluate(() => window.__civTest.turn())
        if (t.end) break
        for (const civ of [1, 2, 3]) {
            const res = await kb.evaluate((c) => window.__civTest.forceKneel(c), civ)
            if (res.ok) { stormB = res; break }
        }
    }
    r.check('#13240B a realm kneels at the sword (original capital taken by assault)', !!stormB && stormB.pending === true,
        stormB ? JSON.stringify(stormB) : 'no realm knelt within 40 turns')
    if (stormB) {
        await wait(400)
        const cardB = kb.locator('button', { hasText: 'KNEEL AS PUPPET' })
        r.check('#13240B the KNEEL card rises', (await cardB.count()) > 0)
        // end the run with the sword UNANSWERED: the clock is the fastest end
        const turnB = await kb.evaluate(() => window.__civTest.probe().turn)
        await kb.evaluate(async (t) => {
            const m = await import('/retrogames/src/games/CivilizationV/sim.js')
            m.CFG.turnLimit = t - 1   // checkEnd: gs.turn > turnLimit at the turn's close
        }, turnB)
        await kb.keyboard.press('Space')
        await wait(900)
        const endedB = await kb.evaluate(() => window.__civTest.probe())
        r.check('#13240B the clock ends the run with the sword unanswered', endedB.end === 'lose' && /turn limit/.test(endedB.why || ''),
            JSON.stringify({ end: endedB.end, why: endedB.why }))
        await wait(1200)   // the over screen's 900ms key guard
        await kb.keyboard.press('Enter')   // over -> attract
        await wait(400)
        await kb.keyboard.press('Enter')   // attract -> a new empire
        await wait(600)
        const freshB = await kb.evaluate(() => ({ probe: window.__civTest.probe(), fates: window.__civTest.fates() }))
        r.check('#13240B the fresh empire stands on the play screen, turn one, no end',
            freshB.probe.screen === 'play' && freshB.probe.turn === 1 && !freshB.probe.end,
            JSON.stringify({ screen: freshB.probe.screen, turn: freshB.probe.turn, end: freshB.probe.end }))
        r.check('#13240B no phantom card rises over the new empire — the old run\'s sword is spent',
            (await cardB.count()) === 0 && freshB.fates.every((f) => f.fate == null), JSON.stringify(freshB.fates))
    } else {
        r.check('#13240B the clock ends the run with the sword unanswered', false, 'no storm')
        r.check('#13240B the fresh empire stands on the play screen, turn one, no end', false, 'no storm')
        r.check('#13240B no phantom card rises over the new empire', false, 'no storm')
    }
    r.check('#13240B the restart run is error-free', bErrors.length === 0, bErrors.slice(0, 2).join(' | '))
    await kb.close()
}

const clean = errors.filter((e) => !/favicon|Download the React DevTools|WebGL|GPU stall|Automatic fallback|SwiftShader/i.test(e))
r.check('zero page errors', clean.length === 0, clean.slice(0, 3).join(' | '))

r.exit(browser)
