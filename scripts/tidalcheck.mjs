// tidalcheck.mjs — TIDAL RUSH, plain Node (zero DOM, zero browser).
// Proves three things per FORGE.md step 5: the game boots (a seeded race
// builds), its core rules hold (red-right/yellow-left judgement, miss chokes
// the throttle, progress-based skip policing — near OR far outside the line —
// boost economy, tricks bank on landing, laps count, the bay is bounded), and
// it can be won (autoPad takes P1 across seeds, on BOTH bays). Determinism is
// pinned twice: identical streams for one seed, divergence for another.
//
// Rung 2 (STORM BAY) adds: the sea is a table value — sunny ≡ WAVES forever,
// storm re-rolls per lap through a converging blend; lightning is sim-owned
// and never fires on sunny; the barrel roll scores; the shader is a uniform
// bridge — SEA_UNIFORMS appear in the GLSL text, seaUniforms() maps the live
// table into them exactly, and index.jsx writes them every frame. That is the
// drawn-sea ≡ ridden-sea proof, upgraded from "one constant table" to "every
// sea that ever re-rolls".
//
// Run: npm run tidalcheck                    (green)
//      node scripts/tidalcheck.mjs --mutate           (judgement muted → red)
//      node scripts/tidalcheck.mjs --mutate=swell     (swell re-roll dead → red)
//      node scripts/tidalcheck.mjs --mutate=rainoff   (rain wallpaper again → red)
//      node scripts/tidalcheck.mjs --mutate=rainfront (GO snap at re-roll again → red, #3348)
//      node scripts/tidalcheck.mjs --mutate=skyflag   (sky off the front-pass mix → red, #3348)
//      node scripts/tidalcheck.mjs --mutate=push      (crosswind zeroed → red)
//      node scripts/tidalcheck.mjs --mutate=graboff    (nobody grabs the rail → red)
//      node scripts/tidalcheck.mjs --mutate=readoff    (sea-read law dead → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=readflip   (read amplifies climbs → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=readskill  (skill ceiling gone → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=readblind  (readSea blind → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=exitflat   (THE EXIT dead → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=discflip   (the commit never holds → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=wakeride   (ribbon hangs at emit height again → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=wakefoam   (crest alpha ignores the swell → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=wakepool   (trough pooling dead → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=wakegrain  (LITE grain gate dead → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=wakerideglow (haze rides above the crests → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=wallgrind0  (headland scrub zeroed → red, #6168 rung 11)
//      node scripts/tidalcheck.mjs --mutate=wallrate0   (skim roll dead → red, #6168 rung 11)
//      node scripts/tidalcheck.mjs --mutate=carrydown   (carry-off floor dies → red, #6168 rung 20)
//      node scripts/tidalcheck.mjs --mutate=carrycap    (capped-deficit term dies → red, #6168 rung 25)
//      node scripts/tidalcheck.mjs --mutate=kickoff     (crest-kick bonus dies → red, #6168 rung 22)
//      node scripts/tidalcheck.mjs --mutate=judgerim    (rim judgement returns → red, #6168 rung 12)
//      node scripts/tidalcheck.mjs --mutate=phantomgate (the law races past the line again → red, #6168 rung 13)
//      node scripts/tidalcheck.mjs --mutate=coastdead   (a finished hull keeps full throttle → red, #6168 rung 13)
//      node scripts/tidalcheck.mjs --mutate=resetnever  (the last gate's judgement is erased in-tick again → red, #6168 rung 13)
//      node scripts/tidalcheck.mjs --mutate=sqoff      (the gate-approach ease never fires → red, #6168 rung 14)
//      node scripts/tidalcheck.mjs --mutate=watchhold  (the held view steps the local sea again → red, #6168)
//      node scripts/tidalcheck.mjs --mutate=jumpgun    (the false-start law never pays → red, #6788)
//      node scripts/tidalcheck.mjs --mutate=courseflat (the seed stops laying the course → red, #6847)
//      node scripts/tidalcheck.mjs --mutate=convoff    (the settle law never fires → red, #6870 rung 42;
//                                                       family: convinv/convair/convblind/convrange/convb/convscope)
//      node scripts/tidalcheck.mjs --mutate=sprintflat (the sprint re-throttles to cruise — the squared
//                                                       promise dies → red, #6886 rung 43)
//      node scripts/tidalcheck.mjs --mutate=ttdnf      (TT records every finish — the record
//                                                       guard dies → red, #6861 item 9)
//      node scripts/tidalcheck.mjs --mutate=ttsplitlap (the ledger books every lap again — a
//                                                       final-lap miss keeps a stale entry → red, #10286)
//      node scripts/tidalcheck.mjs --mutate=ghosterase (erase spares the ghost — the dead
//                                                       run haunts the bay → red, #6861 item 1)
//      node scripts/tidalcheck.mjs --mutate=hopedge   (held A hops forever — the hop's
//                                                       edge dies → red, #6969)
//      node scripts/tidalcheck.mjs --mutate=hopairpay (the hop air pays a spin — the skip
//                                                       is the send → red, #6969)
//      node scripts/tidalcheck.mjs --mutate=hopwind   (the skip winds tricks again — the
//                                                       law leaks at the input → red, #6980)
//      node scripts/tidalcheck.mjs --mutate=hopbuflever (the breath's stored press never
//                                                       clears — one press hops forever → red, #6985)
//      node scripts/tidalcheck.mjs --mutate=hopshape   (the trough shape dies — every straight
//                                                       is a skip, the census explodes → red, #7041)
//      node scripts/tidalcheck.mjs --mutate=hopfence   (the unarmed fence dies — the hop steals
//                                                       trick discipline → red, #7041)
//      node scripts/tidalcheck.mjs --mutate=fieldflip  (the field book reads backwards — the
//                                                       finish order dies at the sheet → red, #7342)

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { plant, restoreAll } from './lib/mutateguard.mjs'

const mutArg = process.argv.find((a) => a.startsWith('--mutate'))
const MUT = mutArg ? (mutArg.split('=')[1] || 'judge') : null
let pass = 0, fail = 0
const ok = (name, cond, note) => { if (cond) { pass++; console.log(`  ok  ${name}`) } else { fail++; console.log(`  FAIL ${name}${note ? ` — ${note}` : ''}`) } }

// Plant the chosen mutant the honest way (guarded, remembered, rewound by
// mutateguard even if we die mid-run), THEN import the sim so ESM caches the
// mutated source.
if (MUT) {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const ANCHORS = {
        // RED passes from ANY side — the slalom's core must notice.
        judge: { from: "const want = g.color === 'red' ? -1 : 1", to: 'const want = 1', note: 'RED-side judgement muted' },
        // rung 41 (#6865): the graded tier dies — a wrong-side graze bills the
        // full skip's choke again, overcharging the census-dominant miss mode.
        grazeflat: { from: 'const PENALTY_GRAZE = 0.75', to: 'const PENALTY_GRAZE = 1.5', note: 'grazes bill flat like full skips — the tier dies' },
        // STORM laps stop re-rolling the swell — "changes lap to lap" dies.
        swell: { from: 'gs.seaTarget = stormSea(gs.seed, c.lap)', to: 'gs.seaTarget = gs.seaTarget', note: 'per-lap swell re-roll pinned' },
        // the squall front freezes — the new sea never arrives.
        front: { from: 'gs.front.prog += FRONT_SPEED * DT', to: 'gs.front.prog += 0 * DT', note: 'squall front progress frozen' },
        // rain is wallpaper again (#3191) — the field never wets anyone.
        rainoff: { from: "const now = gs.stage === 'storm' ? 1 : 0", to: 'const now = 0', note: 'rain field disabled everywhere' },
        // weather belongs to the incoming table again (#3348) — rain snaps off
        // at the GO of a re-roll and rides back in on the front.
        rainfront: { from: 'return was + (now - was) * w', to: 'return w', note: 'rain stops at the GO of a storm→storm re-roll (the #3348 whiplash returns)' },
        // the sky keys off the stage flag again (#3348) — it stops riding the front.
        skyflag: { file: 'src/games/TidalRush/index.jsx', from: 'const wantStorm = rainAt(gs, gs.crafts[mySeat()].x, gs.crafts[mySeat()].z)', to: 'const wantStorm = gs.stage === "storm" ? 1 : 0', note: 'uSky gate drops back to the stage flag' },
        // the squall stops shoving — crosswind drift zeroed.
        push: { from: 'const drift = RAIN_PUSH * rain * windGust(gs)', to: 'const drift = 0 * RAIN_PUSH * rain * windGust(gs)', note: 'crosswind drift zeroed' },
        // the moorings stop riding the drawn sea (#3159) — props glued to flat.
        moorsea: { file: 'src/games/TidalRush/index.jsx', from: 'const wb = frontW(s.x, s.z, gs.front)', to: 'const wb = 0', note: 'moored props stop riding the sea Kai rides' },
        // the anchorage stops following the course seed (#3159) — spots jitter.
        moorrand: { file: 'src/games/TidalRush/art.js', from: 'let s = (seed >>> 0) || 1', to: 'let s = (Math.random() * 4294967296) >>> 0', note: 'anchorage stops following the seed' },
        // the gulls freeze mid-air (#3218) — the sky stops moving.
        gullfreeze: { file: 'src/games/TidalRush/index.jsx', from: 'gullFrame(gm, flock, bird, t)', to: 'gullFrame(gm, flock, bird, 0)', note: 'gulls freeze mid-air' },
        // the wake is flat paint again (#3337) — foam stops dying with age.
        foamflat: { file: 'src/games/TidalRush/art.js', from: 'const foam = (1 - t) * (1 - t) * hot', to: 'const foam = 0.66 * hot', note: 'wake foam stops fading with age — flat paint' },
        // the trail stains the bay again (#3337) — glow flips to normal blend.
        glowdark: { file: 'src/games/TidalRush/art.js', from: 'blending: THREE.AdditiveBlending, // #3337 — additive: the wake only adds light', to: 'blending: THREE.NormalBlending, // #3337', note: 'wake glow darkens the water beside the trail again' },
        // the cross-section washes out again (#3342) — shoulder back to crest level.
        shoulderwash: { file: 'src/games/TidalRush/art.js', from: '[-hw * 0.68, ea * 0.22], [0, ea * 0.07], [hw * 0.68, ea * 0.22]', to: '[-hw * 0.68, ea * 0.34], [0, ea * 0.10], [hw * 0.68, ea * 0.34]', note: 'crest emphasis gone — shoulders fill the V into one band' },
        // wake foam stitches the centreline again (#3342) — the channel fills.
        centrestitch: { file: 'src/games/TidalRush/art.js', from: 'const off = width * 0.24 * sp.arm', to: 'const off = 0 * sp.arm', note: 'wake spray spawns on the centreline — the V channel fills in' },
        stormcalm: { file: 'src/games/TidalRush/art.js', from: 'const ea = foam * tw * 0.70 * (1 - storm * 0.38)', to: 'const ea = foam * tw * 0.70', note: '#3349 storm headroom removed — the wake clips to a white sheet on whitecaps again' },
        spraycalm: { file: 'src/games/TidalRush/art.js', from: '    return { r: 0.95 - 0.28 * s, g: 0.98 - 0.06 * s, b: 1.0, opacity: 0.9 * (1 - 0.38 * s) }', to: '    return { r: 0.95, g: 0.98, b: 1.0, opacity: 0.9 }', note: '#3368 storm spray headroom removed — the pool saturates over whitecap water again' },
        budgetflat: { file: 'src/games/TidalRush/art.js', from: 'const ea = foam * tw * 0.70 * (1 - storm * 0.38) * budget', to: 'const ea = foam * tw * 0.70 * (1 - storm * 0.38)', note: '#3368 pile-up budget ignored — converging pack rides full-bright again' },
        // #8461 scout leg — the feather and the coarse foam octave:
        wakefeather: { file: 'src/games/TidalRush/art.js', from: 'const lanes = [[-hw * 1.3, 0], [-hw, ea]', to: 'const lanes = [[-hw * 1.3, ea * 0.5], [-hw, ea]', note: '#8461 feather dead — the crest line ends on a bright cut edge again (the glass sheet at chase distance)' },
        wakecoarse: { file: 'src/games/TidalRush/art.js', from: 'float coarse = 0.72 + 0.28 * wNoise(vW.xz * 1.15 - flow * 0.45);', to: 'float coarse = 1.0;', note: '#8461 coarse foam octave dead — the trail averages back into one uniform sheet at distance' },
        // the soap bubbles return (#4569) — the droplet cluster empties, the
        // sprite is one soft disk again, and the pool inflates to balloon size.
        lobesgone: { file: 'src/games/TidalRush/art.js', from: 'for (let i = 0; i < 6; i++) {\n        const a = rnd() * Math.PI * 2', to: 'for (let i = 0; i < 0; i++) {\n        const a = rnd() * Math.PI * 2', note: '#4569 droplet lobes never bake — the sprite is a soft balloon again' },
        // #6168 scout 2026-12-16: the column opens back into a ring — the
        // star stickers return to the water.
        sprayring: { file: 'src/games/TidalRush/art.js', from: 'const x = 32 + Math.cos(a) * (2.0 + d * 0.06)', to: 'const x = 32 + Math.cos(a) * d', note: 'the droplet column opens back into a ring — star stickers return' },
        // #8760 — the roost stitch dies: the base goes back to one point per
        // burst, the curtain un-knits into loose white ticks at chase distance.
        roostplain: { file: 'src/games/TidalRush/art.js', from: 'const t = line > 0 ? (Math.random() - 0.5) * line : 0', to: 'const t = 0', note: 'the roost stitch rail dies — the fan un-knits back into point-burst ticks (#8564 bullet 2)' },
        // #8775 item 3 — the near-camera dissolve dies: rival roost droplets
        // near the lens keep their full life and project above the horizon.
        nearspray: { file: 'src/games/TidalRush/art.js', from: 'if (d < SPRAY_NEAR_R) sp.life[i] -= dt * 7 * (1 - d / SPRAY_NEAR_R)', to: 'if (d < SPRAY_NEAR_R) sp.life[i] += 0', note: 'the near-camera dissolve dies — the rival roost sky ticks return (#8775 item 3)' },
        // #8775 item 2 — the sheet alpha dies: the ramp flattens to 1 and the
        // compressed far fan scatters back into loose white ticks.
        sheetalpha: { file: 'src/games/TidalRush/art.js', from: 'sp.col[i * 4 + 3] = t <= 0 ? 1 : t >= 1 ? SPRAY_SHEET_GAIN\n                    : 1 + (SPRAY_SHEET_GAIN - 1) * t', to: 'sp.col[i * 4 + 3] = 1', note: 'the distance-domain sheet alpha dies — the roost curtain un-knits back into loose ticks at chase distance (#8775 bullet 2)' },
        // #12891 — the curtain's throw dies: sections stand vertical, the thrown
        // arc is gone and the leg's lean-with-age pin goes red
        roostcurtain: { file: 'src/games/TidalRush/art.js', from: 'const throwD = s.shear * (0.3 + 0.7 * t)', to: 'const throwD = 0', note: 'the roost curtain\'s throw dies — the sheet stands vertical, the thrown arc gone (#12891)' },
        balloonsize: { file: 'src/games/TidalRush/art.js', from: 'size: 0.30, transparent: true, opacity: 0.9', to: 'size: 0.42, transparent: true, opacity: 0.9', note: '#4569 pool size inflated back — near-camera orbs cover the shot' },
        // #5558: rain drops rasterise as square sprites again — the map comes
        // off and each point is an axis-aligned white square once more.
        rainsquare: { file: 'src/games/TidalRush/art.js', from: 'color: 0xbfd4e4, size: 0.5, map: rainSprite(), transparent: true, opacity: 0.55, depthWrite: false,', to: 'color: 0xbfd4e4, size: 0.12, transparent: true, opacity: 0.55, depthWrite: false,', note: '#5558 rain drops rasterise as square sprites again' },
        // #5558: the needle collapse dies — the streak bakes as a round blob.
        rainribbon: { file: 'src/games/TidalRush/art.js', from: 'g.scale(0.17, 1)', to: 'g.scale(1, 1)', note: '#5558 rain sprite bakes as a round blob, not a falling needle' },
        // the shallows stop shimmering (#3218) — beach caustics gone.
        causticoff: { file: 'src/games/TidalRush/art.js', from: 'float shoreK = length(vWorld.xz) / 180.0;', to: 'float shoreK = 0.0;', note: 'beach caustics disabled' },
        // #6016 art pass: the sea is flat plastic again — the ripple gradient
        // stops tilting the fragment normal and the mid-field loses its chop.
        chopflat: { file: 'src/games/TidalRush/art.js', from: 'n = normalize(n + vec3(-rgrad.x, 0.0, -rgrad.y) * ripK);', to: 'n = normalize(n);', note: 'ripple chop gone — the sea reads flat again at play distance' },
        // #6016 art pass: the whitecap streaks die — mid-field foam falls back
        // to the tallest summits only.
        capoff: { file: 'src/games/TidalRush/art.js', from: 'float cap = smoothstep(0.60, 0.88, sH) * smoothstep(0.15, 0.60, vH) * (0.55 - uStorm * 0.25);', to: 'float cap = 0.0;', note: 'whitecap streaks gone — foam returns to crest summits only' },
        // #6168 scout 2026-12-16: the wind-stretch dies — the interference
        // hotspots collapse back into isolated star stickers on the water.
        capblob: { file: 'src/games/TidalRush/art.js', from: 'vec2 sp = vec2(dot(rp, wd) * 0.22, dot(rp, vec2(-wd.y, wd.x)) * 1.5);', to: 'vec2 sp = rp;', note: 'whitecap stretch gone — streaks collapse back into star stickers' },
        // #9920 scout round (slot c): the play-distance row break dies — the
        // ripple gradient runs unbroken again and corduroy rows return at
        // chase-cam distance.
        rowkill: { file: 'src/games/TidalRush/art.js', from: 'rgrad *= rowKill;', to: 'rgrad *= 1.0;', note: 'the play-distance row break dies — corduroy rows run unbroken at play distance again' },
        // #9920: the streak-axis wander dies — the whitecap rows run on one ruler.
        streakbend: { file: 'src/games/TidalRush/art.js', from: 'sA += bend * sp.y;', to: 'sA += 0.0 * sp.y;', note: 'the streak-axis wander dies — whitecap rows run on one ruler again' },
        // #6168 scout 2026-12-16: the storm slope term sheets the bay again —
        // every tilted face foams half-white and the sea reads as an ice field.
        // #13491: the term shrank in storm (0.30→0.10); the mutant re-sheets.
        stormsheet: { file: 'src/games/TidalRush/art.js', from: 'face * mix(0.22 + uStorm * 0.08, 0.10, uStorm)', to: 'face * (0.22 + uStorm * 0.28)', note: 'storm slope foam sheets the sea back into an ice field' },
        // #8006: the chip never learns the cause — stateOf keeps reporting ''
        // and every choke reads the old WRONG SIDE string again.
        penmute: { from: "penCause: p.penalty > 0 ? p.penCause : '',", to: "penCause: '',", note: 'the chip never learns the cause — every choke reads the old WRONG SIDE string' },
        // the flat 360 lands in silence again (#3218) — no whoosh-in.
        trickdry: { file: 'src/games/TidalRush/index.jsx', from: "trick: () => { audioController.playSweep(1250, 240, 0.2, 'triangle', 0.06);", to: 'trick: () => {', note: 'flat-360 landing loses its whoosh-in' },
        // hull 0 is fed the local analog pad instead of its wire bytes (#3220) —
        // the exact divergence trap: host runs analog, guest runs the bits.
        // #3280 sweep: the law now lives at THREE call sites (race step, the
        // padIn feed added by #3257 rejoin, the spectate fast-forward #3265) —
        // replacing only the first left the pin blind on main. Mutate them ALL.
        wirefeed: { all: true, file: 'src/games/TidalRush/index.jsx', from: 'fromWire(mirrors[0].get(k) || toWire({}))', to: 'readPad()', note: 'hull 0 fed local analog — boxes diverge' },
        // the freeze keeps no receipts (#3244 item 5) — the hash-path stamp gone.
        evidoff: { file: 'src/games/TidalRush/index.jsx', from: 'evidence.markBad(k, evidence.mismatchSlot(k), r.mine, r.theirs)', to: '', note: 'desync stamps no evidence' },
        // the room ends in silence (#3244 item 4) — the host never answers with
        // the podium, guests sit on their own sheet waiting for nothing.
        podmute: { file: 'src/games/TidalRush/index.jsx', from: "net.room.send('pod', { rows: podWire(net.podium) })", to: 'void net.podium', note: 'host stops broadcasting the room podium' },
        // the podium ranks last-first (#3244 item 4) — the sheet lies about who won.
        podrank: { file: 'src/games/TidalRush/net.js', from: '.sort((a, b) => (a.finishT - b.finishT) || (a.id - b.id))', to: '.sort((a, b) => (b.finishT - a.finishT) || (a.id - b.id))', note: 'podium inverted — slowest first' },
        // the FLIP pays for a quarter turn (#3276) — clean-or-nothing dies.
        fliphalf: { from: 'const flipped = Math.abs(c.flipAng) >= Math.PI * 2 - 0.6', to: 'const flipped = Math.abs(c.flipAng) >= Math.PI * 0.5', note: 'flip pays on a partial rotation' },
        // the HANDSTAND stops counting its pays (#3276) — one long air is a slot machine.
        handcap: { from: 'const HAND_CAP = 3', to: 'const HAND_CAP = 99', note: 'handstand pays uncapped' },
        // gas ALONE tips you inverted (#3276) — every autopilot air pays; the
        // commit law is the difference between a trick and wallpaper.
        handcmit: { from: 'else if (pad.brake && up) {', to: 'else if (up) {', note: 'handstand triggers on throttle alone' },
        // nobody ever grabs (#3280) — the pose stopped hanging off the commit bit.
        graboff: { from: "c.grab = pad.brake ? (up ? 'handstand' : 'flip') : 'none'", to: "c.grab = 'none'", note: 'grabs never take the rail' },
        // spin landings forget their kind (#3280) — every landing sprays flat.
        landkind: { from: "spun ? 'spin' : rolled ? 'barrel' : 'plain'", to: "'plain'", note: 'landing kind forgotten — spin/barrel land flat' },
        // #3281: a wind-over misread as a hold would pose the rider wrong —
        // the pin is the read itself, so the mutant is the read.
        airhold: { from: "if (c.flipAng <= -HAND_VERT) return 'hold'", to: "if (c.flipAng <= 0.45) return 'hold'", note: 'hold misread on any wind-over' },
        // #3281: CPU handstands off — armed 3 gone (the pin above rides this).
        cpuhs: { from: 'armRoll < 0.45 ? 2 : armRoll < 0.70 ? 3 : 1', to: 'armRoll < 0.45 ? 2 : 1', note: 'armed 3 vanished — CPU handstands gone' },
        // #3281: bullet 4 — the fully-charged handstand banks nothing.
        handstcharge: { from: 'if (c.hsPaid === HAND_CAP) c.boost = Math.min(1, c.boost + 0.34)', to: 'if (c.hsPaid === HAND_CAP) c.boost = Math.min(1, c.boost + 0.0)', note: 'fully-charged handstand banks nothing' },
        // rung 46 (#6921): the payment window re-expands BEYOND the honest air —
        // the full charge is unreachable again (post-rung-44 armed ceiling 0.70 s).
        handstep40: { from: 'const HAND_STEP = 0.16', to: 'const HAND_STEP = 0.4', note: 'handstand window 1.364 s > the 0.70 s armed ceiling — 3/3 unreachable' },
        // #3281: bullet 5 — the attract pad runs the harness autopilot.
        attractflip: { from: 'pad.brake = true', to: 'pad.brake = false', note: 'attract commits no scripted flip' },
        // #3323: the cross-fade flattens back to a linear table blend — the band
        // stops conserving energy and stops beating.
        beats: { file: 'src/games/TidalRush/water.js', from: 'return { ga: Math.sqrt(1 - w), gb: Math.sqrt(w) }', to: 'return { ga: 1 - w, gb: w }', note: 'band mix flattens back to convex — no beats, half energy' },
        // #3329: the crest-emphasis cue goes blind — stacked crests stop marking foam.
        beatfoam: { file: 'src/games/TidalRush/water.js', from: 'return Math.max(0, h - Math.max(hA, hB))', to: 'return 0', note: 'beat cue blind — stacked crests no longer whiten' },
        // #3351: the rider springs from nothing — a launch carries no pop.
        popdead: { from: 'c.pop = Math.max(POP_FLOOR, Math.min(1, Math.max(0, (c.vy - POP_LO) / (POP_HI - POP_LO))))', to: 'c.pop = 0', note: 'launches stop popping — takeoff pose dead' },
        // rung 38 (#6808): the pop stops grading — a constant is the wallpaper it cured.
        popflat: { from: 'c.pop = Math.max(POP_FLOOR, Math.min(1, Math.max(0, (c.vy - POP_LO) / (POP_HI - POP_LO))))', to: 'c.pop = 0.5', note: 'pop constant — the graded law is dead' },
        // #3351: every touchdown wears the same fake kneel, or none: the sink
        // is ignored, so a 6 m/s slap and a kiss read alike.
        absorbblind: { from: 'c.absorb = Math.min(1, Math.max(0, -c.vy / 6))', to: 'c.absorb = 0.3', note: 'absorb ignores the sink — landings all kneel the same' },
        // #3351: the moments never die — pop sticks at launch strength forever.
        popfrozen: { from: 'c.pop = Math.max(0, c.pop - DT * 2.4)', to: 'c.pop = c.pop', note: 'pop window never fades — pose becomes wallpaper' },
        // #3357 item 2: the helmet punches twice again — absorb re-translates
        // the head and the lag inflates past a body-sink. The pin must go red.
        headdip: { file: 'src/games/TidalRush/index.jsx', from: '1.62 - 0.06 * skiJolt[i] - 0.10 * tuck - 0.05 * pop', to: '1.62 - 0.17 * skiJolt[i] - 0.10 * tuck - 0.05 * pop - 0.12 * absorb', note: 'head rides skiJolt+absorb again — the double-dip returns' },
        // slice 4: the sea stops pushing — slope coupling dead, hulls ride the
        // gradient like it is not there. The exact one-tick pin must go red.
        slopeoff: { from: 'c.speed += -G * slope * SLOPE_COUPLE * DT', to: 'c.speed += 0 * G * slope * SLOPE_COUPLE * DT', note: 'slope coupling dead — the sea does not push the hull' },
        // slice 4: cornering is free again — the turn scrub dies, leaned hulls
        // keep every km/h. The differential pin must go red.
        scruboff: { from: 'c.speed -= (Math.abs(c.lean) / LEAN_MAX) * SCRUB * c.speed * DT', to: 'c.speed -= 0 * (Math.abs(c.lean) / LEAN_MAX) * SCRUB * c.speed * DT', note: 'turn scrub dead — cornering costs nothing' },
        // slice 4: the trough bite dies — hulls never sit lower in deep water.
        // The sink-law pin must go red.
        sinkoff: { from: '? Math.min(1, trough * SINK_GAIN) : 0', to: '? 0 : 0', note: 'trough bite dead — the hull never sits lower' },
        // #3357 item 1 (retargeted by the #6168 rider-limb chain): the pop hip
        // push shrinks back to a chase-cam-invisible flicker. The legibility
        // pin must go red.
        popweak: { file: 'src/games/TidalRush/index.jsx', from: '+ 0.16 * pop - 0.10 * absorb', to: '+ 0.04 * pop - 0.10 * absorb', note: 'pop hip push shrinks — invisible at the chase cam' },
        // #6168 rider-limb chain: the toe point goes flat — a pop and a fast
        // pop share the same silent feet. The legibility pin must go red.
        toeflat: { file: 'src/games/TidalRush/index.jsx', from: 'leg.foot.rotation.x = 0.42 * pop - 0.16 * absorb', to: 'leg.foot.rotation.x = 0 * pop - 0.16 * absorb', note: 'toe point flat — the pop loses its feet' },
        // #6168 rider-limb chain: the knee stops folding on absorb — every
        // landing lands on the same straight legs, the fold gone.
        kneefold: { file: 'src/games/TidalRush/index.jsx', from: 'leg.knee.rotation.x = -(0.55 * tk + 0.34 * absorb)', to: 'leg.knee.rotation.x = -(0.55 * tk)', note: 'knee stops folding — absorb lands on straight legs' },
        // #3389 — HUD chrome clearance: each column loses its safe-area composition.
        // Anchored with the side property so each swap hits exactly one column.
        hudlowsat: { file: 'src/games/TidalRush/index.jsx', from: "top: 'calc(5.25rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))'", to: "top: '4.75rem', left: 'calc(0.75rem + var(--sal, 0px))'", note: 'score column ignores safe-area top — ARCADE/FEEDBACK sit on it on notched phones' },
        hudrosat: { file: 'src/games/TidalRush/index.jsx', from: "top: 'calc(5.25rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))'", to: "top: '4.75rem', right: 'calc(0.75rem + var(--sar, 0px))'", note: 'speed column ignores safe-area top — PAUSE/PADS sit on it on notched phones' },
        // #3395 — notch tail: the centre band and the room chip must compose --sat,
        // the LINK PADS pill must stack below PAUSE, not share its corner anchor,
        // and the phone-width waiting collapse must be real.
        bannerNosat: { file: 'src/games/TidalRush/index.jsx', from: "top: 'calc(0.5rem + var(--sat, 0px))', left: 'var(--sal, 0px)'", to: "top: '0.5rem', left: 'var(--sal, 0px)'", note: 'bay/gate band ignores the notch — sits in the hardware zone while chrome descends' },
        chipNosat: { file: 'src/games/TidalRush/index.jsx', from: "top: 'calc(4rem + var(--sat, 0px))'", to: "top: '4rem'", note: 'room chip stays put at a notch — lands on the descending bay label' },
        pillOnPause: { file: 'src/components/LinkPads.jsx', from: "top: 'calc(2.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))'", to: "top: 'calc(0.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))'", note: 'PADS pill back on PAUSE anchor — measured 52x25px overlap, both top-right' },
        widePill: { file: 'src/components/LinkPads.jsx', from: 'narrow && !expanded', to: 'narrow && expanded', note: 'phone-width collapse dead — the 418px card covers both HUD columns again' },
        // #6168 BAY SERIES — the season law must stay the WR64 table.
        seriespts: { file: 'src/games/TidalRush/series.js', from: 'export const GP_POINTS = [7, 4, 2]', to: 'export const GP_POINTS = [10, 6, 4]', note: 'WR64 7/4/2 table swapped for a fantasy 10-6-4' },
        // the season stops alternating bays — every race rides the picked one.
        seriesbay: { file: 'src/games/TidalRush/series.js', from: 'return Array.from({ length: GP_RACES }, (_, i) => (i % 2 === 0 ? startBay : other))', to: 'return Array.from({ length: GP_RACES }, (_, i) => (i % 2 === 0 ? startBay : startBay))', note: 'bay alternation dead — the season never changes weather' },
        // the finish sheet pays seat-descending on ties — the swift-course law
        // inverts and the sheet lies about who crossed first.
        seriesorder: { file: 'src/games/TidalRush/series.js', from: 'if (a.finished) return (a.finishT - b.finishT) || (a.id - b.id)', to: 'if (a.finished) return (a.finishT - b.finishT) || (b.id - a.id)', note: 'settle tie-break inverted — slowest seat first on equal times' },
        // the carried table sorts points ascending — the champion comes last.
        seriestable: { file: 'src/games/TidalRush/series.js', from: 'if (b.pts !== a.pts) return b.pts - a.pts', to: 'if (b.pts !== a.pts) return a.pts - b.pts', note: 'standings inverted — the leader sits at the bottom' },
        // #6168 slice 2: THE CUT strikes the LEADER again — the bottom hull
        // survives and the championship inverts.
        cutlaw: { file: 'src/games/TidalRush/series.js', from: 'return table.length > 1 ? table[table.length - 1].id : null', to: 'return table.length > 1 ? table[0].id : null', note: 'THE CUT strikes the leader — qualification inverted' },
        // #6168 slice 2: the cut hull lines up again — the back half is full
        // field and THE CUT is a paint-only gesture.
        cutout: { file: 'src/games/TidalRush/sim.js', from: 'if (out.includes(i + 1)) continue', to: 'if (false && out.includes(i + 1)) continue', note: 'THE CUT ignored at the grid — the struck hull races again' },
        tieroff: { file: 'src/games/TidalRush/sim.js', from: 'const tierDef = SERIES_TIERS[tier] || SERIES_TIERS[0]', to: 'const tierDef = SERIES_TIERS[0]', note: 'the tier ignored at the grid — every season fields the normal class (#11108)' },
        // #6249: the cut sheet goes text-only again — the stinger never fires.
        cutmute: { file: 'src/games/TidalRush/index.jsx', from: 'if (eliminated) sfx.cutHero(); else sfx.cut()', to: '', note: 'THE CUT fires in silence — no stinger at the strike' },
        // #6249: the struck row stops reading as struck — no strike-through.
        cutplain: { file: 'src/games/TidalRush/index.jsx', from: "'line-through opacity-60'", to: "''", note: 'the struck hull row loses its strike-through' },
        // the shell stops watching the field — a settled season never pays.
        settlegate: { file: 'src/games/TidalRush/index.jsx', from: 'if (playing) { drainEvents(); checkSeriesSettle() }', to: 'if (playing) { drainEvents() }', note: 'simTick settle call removed — the season hangs on the hero’s line' },
        // #6168 slice 3 — the WR64 pause-menu law: retire abandons the round.
        retirepay: { file: 'src/games/TidalRush/series.js', from: 'if (r.retired) { points[i] = 0; return }', to: 'if (false && r.retired) { points[i] = 0; return }', note: 'RETIRED hull paid the table — WR64 abandon-the-round law dead' },
        retireorder: { file: 'src/games/TidalRush/series.js', from: 'if (!!a.retired !== !!b.retired) return a.retired ? 1 : -1', to: 'if (!!a.retired !== !!b.retired) return a.retired ? -1 : 1', note: 'the retired hull settles FIRST — the abandoner is paid P1' },
        recordfake: { file: 'src/games/TidalRush/series.js', from: 'if (r.finishT < (s ? s.best : Infinity)) out.push(r.id)', to: 'if (r.finishT >= (s ? s.best : Infinity)) out.push(r.id)', note: 'record law inverted — the RECORD goes to the slower hull' },
        retireflag: { file: 'src/games/TidalRush/index.jsx', from: 'retired: heroRetired && id === 0', to: 'retired: false', note: 'the settle never flags the hero row — RETIRE pays like a finish' },
        restartlaw: { file: 'src/games/TidalRush/index.jsx', from: 'const ns = createSeries(sr.base, sr.schedule[0].bay)', to: 'const ns = createSeries((sr.base + 1) >>> 0, sr.schedule[0].bay)', note: 'START FROM BEGINNING rerolls the seed — not the same GP' },
        menuattr: { file: 'src/components/PauseOverlay.jsx', from: 'data-season-action={a.label}', to: 'data-season-action="x"', note: 'menu buttons lose their names — the harness cannot pick RETIRE' },
        // #6277: the record ceremony goes silent — the arpeggio never fires.
        recmute: { file: 'src/games/TidalRush/index.jsx', from: 'if (records.length > 0) sfx.record(records.includes(0))', to: '', note: 'records land without ceremony — the rising arpeggio is dead' },
        // #6168 slice 5 — the sea-read law: the pack answers the gradient it looks at.
        readoff: { from: 'const strain = Math.min(0, Math.max(-1, readSea(gs, c) / READ_REF))', to: 'const strain = 0', note: 'sea-read law dead — rivals steer by waypoints alone' },
        readflip: { from: 'const strain = Math.min(0, Math.max(-1, readSea(gs, c) / READ_REF))', to: 'const strain = Math.max(0, Math.max(-1, readSea(gs, c) / READ_REF))', note: 'read amplifies on climbs — the bump-bubble grind returns' },
        readskill: { from: 'steer * (1 + strain * READ_GAIN * c.skill)', to: 'steer * (1 + strain * READ_GAIN)', note: 'skill ceiling removed — every rival reads at full skill' },
        readblind: { from: 'export function readSea(gs, c) {', to: 'export function readSea(gs, c) { return 0', note: 'readSea blind — the lookahead never sees the sea' },
        // #6301.5 slice 6 — awareness of the push: the pack leans onto the fall line.
        pushoff: { from: 'if (!c.airborne && strain < 0 && c.skill > PUSH_SKILL) {', to: 'if (false) {', note: 'push law dead — rivals never lean onto the fall line' },
        pushflip: { from: 'steer + ((fd * PUSH_GAIN) * -strain) * ceil', to: 'steer - ((fd * PUSH_GAIN) * -strain) * ceil', note: 'lean inverted — rivals steer AWAY from the fall line' },
        pushblind: { from: 'export function readFall(gs, c) {', to: 'export function readFall(gs, c) { return 0', note: 'readFall blind — the fall line is dead ahead forever' },
        pushceil: { from: '(c.skill - PUSH_SKILL) / (1 - PUSH_SKILL)', to: '1', note: 'ceiling ramp dead — every rival above the gate leans at full' },
        // #6168 slice 6 — THE EXIT: the splash pays for the hull's state.
        // exitflat is the wiring mutant — the law function stays intact, so
        // only the landing-tick mirror pin can see it.
        exitflat: { from: 'c.speed *= exitMultiplier(pad.brake, c.throttle, c.lean, c.absorb)', to: 'c.speed *= 0.985', note: 'THE EXIT dead — the flat 0.985 whisper returns' },
        exitnobrake: { from: 'brake ? EXIT_BRAKE :', to: 'brake ? 1 :', note: 'the brake bail rides the gas band — bailing exits clean' },
        exitflip: { from: 'EXIT_SOFT * (1 - absorb)', to: 'EXIT_SOFT * absorb', note: 'impact inverted — a slammed descent exits CLEANER' },
        exitnolevel: { from: 'EXIT_LEVEL * level', to: 'EXIT_LEVEL * 0', note: 'the level term dead — a leaned hull exits as straight as a level one' },
        exitmin: { from: 'export const EXIT_MIN = 0.80', to: 'export const EXIT_MIN = 0.68', note: 'EXIT_MIN retuned — the worst exit scrubs deeper than the law pays' },
        exitwhisper: { from: 'export const EXIT_MIN = 0.80', to: 'export const EXIT_MIN = 0.92', note: 'the inferred whisper returns — the floor stops biting' },
        // #6168 rung 26 — the chatter exemption returns: soft landings (the
        // 1-tick hops, absorb ~0) exit clean. The plausible cure shape —
        // caught by THREE pins: the rung-26 hand-copy block, the settle pin
        // (a held handstand landing never crawls down), and the storm win
        // pin (seed 42 flips — the same systematic loss the live sweep
        // found). The exemption was never mergeable; the CI win pin guarded it.
        hopexempt: { from: 'c.speed *= exitMultiplier(pad.brake, c.throttle, c.lean, c.absorb)', to: 'c.speed *= c.absorb < 0.02 ? 1 : exitMultiplier(pad.brake, c.throttle, c.lean, c.absorb)', note: 'chatter exemption returns — soft landings exit clean; the tax is load-bearing (rung 26)' },
        // #6168 slice 7 — THE BUMP: the contact law replaces the sticky grind.
        // bumpgrind: the old sticky grind returns — the law is replaced, not augmented.
        bumpgrind: { from: 'const loss = roles.initiator ? bumpLoss(roles.closing) : null', to: 'const loss = null; a.speed *= 0.985; b.speed *= 0.985', note: 'the sticky grind returns — THE BUMP law dead' },
        // bumptonull: the law never fires — contacts are free (positional push only).
        bumptonull: { from: 'const loss = roles.initiator ? bumpLoss(roles.closing) : null', to: 'const loss = null', note: 'THE BUMP dead — contacts pay nothing' },
        // bumpflip: the roles invert — the rammer absorbs, the target pays toll.
        bumpflip: { from: 'const init = roles.initiator === \'a\' ? a : b', to: 'const init = roles.absorber === \'a\' ? a : b', note: 'bump roles inverted — the rammer is punished, the target escapes' },
        // bumpcap: the impact cap is removed — a head-on saturates to infinity.
        bumpcap: { from: 'const impact = Math.min(BUMP_MAX, Math.abs(closing))', to: 'const impact = Math.abs(closing)', note: 'impact cap gone — a head-on explodes the hull' },
        // bumpeps: the graze threshold is removed — every contact pays, even a kiss.
        bumpeps: { from: 'if (impact < BUMP_EPS) return null', to: 'if (impact < 0) return null', note: 'graze threshold gone — every contact pays, even a kiss' },
        // #6894 rung 45 — THE CONTACT-ECONOMY TAIL: the per-episode sink cap.
        // Both are wiring mutants: bumpEpLoss stays intact, so only the wiring
        // pins can see them — that is the point (the tail lived in the ledger).
        // bumpepcap: the cap is bypassed — the sink goes raw, the grind returns.
        bumpepcap: { from: 'const capped = bumpEpLoss(paid, loss)', to: 'const capped = loss', note: 'episode cap bypassed — a sustained lock grinds raw again (rung 45)' },
        // bumpepnobud: the budget never accumulates — paid is always 0, so every
        // tick pays its full sink and the cap never binds.
        bumpepnobud: { from: 'live[key] = paid + capped.sink', to: 'live[key] = capped.sink', note: 'episode budget never accumulates — the cap never binds (rung 45)' },
        // #6168 rung 8 — LANDING DISCIPLINE: the approach law shapes both heads.
        // discflat/discauto are the wiring mutants — the law functions stay intact,
        // only the head that should learn it forgets.
        discflat: { from: 'return landingDiscipline(gs, c, { throttle: Math.min(1, throttle), steer, brake, a, b })', to: 'return { throttle: Math.min(1, throttle), steer, brake, a, b }', note: 'rival discipline dead — unreachable commits are held to the splash' },
        discauto: { from: 'return landingDiscipline(gs, c, { throttle, steer, brake: false, a, b })', to: 'return { throttle, steer, brake: false, a, b }', note: 'head discipline dead — the harness head neither floors nor settles' },
        discflip: { from: 'if (brake && (c.trickArmed === 2 || c.trickArmed === 3)) brake = discHoldCommit(c, tau)', to: 'if (brake && (c.trickArmed === 2 || c.trickArmed === 3)) brake = false', note: 'the hold logic dead — every commit releases, no flip can ever bank' },
        discgas: { from: 'if (falling && !flipWind) throttle = Math.max(throttle, DISC_GAS)', to: 'if (false && falling && !flipWind) throttle = Math.max(throttle, DISC_GAS)', note: 'gas floor dead — the descent rides the coast band' },
        discsettle: { from: 'if (falling && tau < DISC_SETTLE_T) steer *= Math.max(0, tau / DISC_SETTLE_T)', to: 'if (false && falling && tau < DISC_SETTLE_T) steer *= Math.max(0, tau / DISC_SETTLE_T)', note: 'lean settle dead — the hull splashes at full lean' },
        discblind: { from: 'export function timeToWater(gs, c) {', to: 'export function timeToWater(gs, c) { return 0', note: 'the ballistic clock blind — tau always 0, every commit releases' },
        // #6892 rung 44 — THE HONEST CLOCK: the projection must re-sample the
        // surface at the PROJECTED time with the front advanced. Freezing wave
        // time in the projection decays the clock back toward the frozen
        // estimate — the hand-copy bit-exact pin goes red first, then the
        // disease pin's margin collapses.
        frozensurf: { from: 'const s = ffr\n            ? mixHeight(x, z, gs.t + t, A, B, frontW(x, z, ffr))\n            : heightAt(x, z, gs.t + t, A)', to: 'const s = ffr\n            ? mixHeight(x, z, gs.t, A, B, frontW(x, z, ffr))\n            : heightAt(x, z, gs.t, A)', note: 'the projection freezes wave time — the honest clock decays back toward the frozen estimate (#6892)' },
        // #6168 rung 9 — HULL REFLECTION: the mirror, its matrix bridge and the
        // sea shader's sampling must all stay honest.
        reflplane: { file: 'src/games/TidalRush/art.js', from: 'export function mirrorY(v) { return [v[0], -v[1], v[2]] }', to: 'export function mirrorY(v) { return [v[0], v[1], v[2]] }', note: 'mirror stops mirroring — the virtual camera never goes under the water' },
        reflmat: { file: 'src/games/TidalRush/art.js', from: 'const bias = [0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]', to: 'const bias = [0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]', note: 'bias row off — the sea samples the wrong pixel of the RT' },
        refloblique: { file: 'src/games/TidalRush/art.js', from: 'e[10] = plane[2] * s + 1.0 - clipBias', to: 'e[10] = plane[2] * s - clipBias', note: 'oblique clip loses its +1 — the near plane stops being the mirror plane' },
        reflmix: { file: 'src/games/TidalRush/art.js', from: '+ n.xz * uReflDistort', to: '+ vec2(0.0)', note: 'uv shear dead — the mirror rides un-chopped under the ripple normal' },
        reflfoam: { file: 'src/games/TidalRush/art.js', from: '(1.0 - clamp(foam + beatFoam, 0.0, 1.0) * 0.85)', to: '1.0', note: 'foam stops occluding — white water turns to mirror' },
        reflstr: { file: 'src/games/TidalRush/index.jsx', from: 'LITE ? 0 : REFL_STR.sunny', to: 'REFL_STR.sunny', note: 'LITE gate dead — CI rides the reflection pass again' },
        // #6168 rung 10 — the wake rides and samples the swell it cut.
        wakeride: { file: 'src/games/TidalRush/art.js', from: 'const ride = ctx ? wakeRideY(p.x, p.z, ctx.t, ctx.a, ctx.b, frontW(p.x, p.z, ctx.fr)) : p.y', to: 'const ride = p.y', note: 'the ribbon hangs at its emit-time height again — the foam no longer rides the swell it cut (#6168)' },
        wakefoam: { file: 'src/games/TidalRush/art.js', from: '0.70 * (1 - storm * 0.38) * budget * p.fm', to: '0.70 * (1 - storm * 0.38) * budget * 1', note: 'the crest alpha ignores the emit-time swell modulation — foam no longer samples the sea it was cut through (#6168)' },
        wakepool: { file: 'src/games/TidalRush/water.js', from: 'export const WAKE_POOL = 0.5', to: 'export const WAKE_POOL = 0', note: 'troughs stop pooling the foam line — the swell modulates from one side only (#6168)' },
        wakegrain: { file: 'src/games/TidalRush/index.jsx', from: 'w.mat.uniforms.uGrain.value = LITE ? 0 : 1', to: 'w.mat.uniforms.uGrain.value = 1', note: 'LITE gate dead — CI rides the fragment grain pass again (#6168)' },
        wakerideglow: { file: 'src/games/TidalRush/art.js', from: 'const dy = ride - 0.02', to: 'const dy = ride + 0.02', note: 'the haze ribbon rides above the crests instead of under them (#6168)' },
        // rung 11 (#6168): the bank stops scrubbing — a headland you race through at full gas.
        wallgrind0: { file: 'src/games/TidalRush/sim.js', from: 'export const WALL_GRIND = 6.0', to: 'export const WALL_GRIND = 0', note: 'headland scrub zeroed — the bank is glass' },
        // rung 11 (#6168): the nose never rolls along the shore — the anchor law returns.
        wallrate0: { file: 'src/games/TidalRush/sim.js', from: 'export const SKIM_RATE = 3.0', to: 'export const SKIM_RATE = 0', note: 'skim roll dead — head-on grind anchors again' },
        // rung 12 (#6168): the rim returns — the side is read at first contact
        // with the circle instead of at passage: a correct passage corrected
        // late reads MISS, and the grid spawn pre-judges gate 0 before GO.
        judgerim: { file: 'src/games/TidalRush/sim.js', from: 'if (along >= 0) judgeGate(gs, c, gt, i)', to: 'judgeGate(gs, c, gt, i)', note: 'rim judgement returns — the side is read at first contact, not at passage' },
        // #6168 rung 13: the freeze dies — a finished hull phantom-races the
        // gates again (+100 ghosts, phantom laps, storm re-roll behind the field).
        phantomgate: { from: 'const racing = !c.finished', to: 'const racing = true', note: 'the law never stops at the line — the settle window banks phantom points again' },
        // #6168 rung 13: the coast dies — the dead "coast across" intent stays dead.
        coastdead: { from: 'c.throttle = c.finished ? 0.25 : pad.throttle * cap', to: 'c.throttle = pad.throttle * cap', note: 'a finished hull keeps the pad\'s full throttle and races the ghosts at speed' },
        // #6168 rung 13: the deferred reset dies — the rollover never re-arms, so
        // the last gate's judgement is erased in-tick again AND lap 2 never arms.
        resetnever: { from: 'if (racing && c.judged.every((j) => j !== 0)) c.judged = new Array(N_GATES).fill(0)', to: 'if (racing && false) c.judged = new Array(N_GATES).fill(0)', note: 'the gateset never re-arms — the race itself dies, the observability fix with it' },
        // #6168 rung 14 — THE GATE APPROACH: the bounded ease sheds the excess
        // speed once so the wrong-side hull converges before the judgment point.
        // sqoff/sqair are the law-dead mutants — the pins on the pad itself go red.
        sqoff: { from: 'if (!c.airborne && c.trickArmed === 0 && dGate < SQ_EASE_R', to: 'if (false && !c.airborne && c.trickArmed === 0 && dGate < SQ_EASE_R', note: 'the gate-approach ease never fires — the wide hulls ride full gas into the buoy' },
        sqflip: { from: 'const sqCorrect = (gt.color === \'red\' ? 1 : -1) * sqLat', to: 'const sqCorrect = (gt.color === \'red\' ? -1 : 1) * sqLat', note: 'the ease reads the WRONG side — clean lines shed gas, wide lines sail on' },
        sqrange: { from: 'dGate < SQ_EASE_R', to: 'dGate < 200', note: 'the ease window swallows the whole lap — rivals decelerate from the last gate on' },
        sqair: { from: 'if (!c.airborne && c.trickArmed === 0 && dGate < SQ_EASE_R', to: 'if (c.trickArmed === 0 && dGate < SQ_EASE_R', note: 'the ease rides airborne — the gas floor fights the flip commit (rung 8 canon)' },
        sqfloor: { from: 'export const SQ_EASE_F = 0.3', to: 'export const SQ_EASE_F = 0.9', note: 'the gas floor retuned up — the ease stops shedding (a crawl-free ease needs a real floor)' },
        // #6168 rung 15 — THE STAGING LAW: the aim point moves upstream of the
        // buoy for a wrong-side hull in the 20–55 m window. Each term of the
        // gate gets a mutant; the pins on the pad itself go red.
        stageoff: { from: 'if (stCorr < 0 && stD > STAGE_R0 && stD < STAGE_R1 && !c.airborne) {', to: 'if (false && stCorr < 0 && stD > STAGE_R0 && stD < STAGE_R1 && !c.airborne) {', note: 'the staging law never fires — wrong-side hulls keep aiming at the buoy and converge at the rim (#6168)' },
        stageinv: { from: 'if (stCorr < 0 && stD > STAGE_R0', to: 'if (stCorr > 0 && stD > STAGE_R0', note: 'the staging law reads the WRONG side — clean lines get slingshotted, wrong-side hulls stay aimless' },
        stageup: { from: 'export const STAGE_UP = 18', to: 'export const STAGE_UP = 0', note: 'the staging point sits ON the buoy — no upstream room to square up' },
        stagerange: { from: 'export const STAGE_R1 = 55', to: 'export const STAGE_R1 = 200', note: 'the staging window swallows the whole lap — every hull rides the slingshot' },
        stagex: { from: 'export const STAGE_X = 2', to: 'export const STAGE_X = 1', note: 'the staging offset is not doubled — the squaring-up geometry collapses (measured: gate 3 back to 43)' },
        // #6168 rung 17 — THE DRIFT-derivative CONVERGENCE: wide AND widening
        // gets a steer bias against the drift, proportional to the rate with a
        // ceiling. Each term of the gate gets a mutant; the pins on the pad
        // itself go red.
        driftoff: { from: 'if (!c.airborne && c.trickArmed === 0 && dGate < DRIFT_R', to: 'if (false && !c.airborne && c.trickArmed === 0 && dGate < DRIFT_R', note: 'the drift law never fires — wide drifters skip the gates again (#6168)' },
        driftinv: { from: 'if (widen > 0) steer', to: 'if (widen < 0) steer', note: 'the law reads the derivative backwards — converging hulls get slung, wideners left alone' },
        driftside: { from: "const drSign = gt.color === 'red' ? 1 : -1", to: "const drSign = gt.color === 'red' ? -1 : 1", note: 'the bias pushes the wrong way — widening becomes a dive deeper out' },
        driftrange: { from: 'dGate < DRIFT_R', to: 'dGate < 200', note: 'the drift window swallows the whole lap — every wide hull is steered from the last gate on' },
        driftw: { from: 'export const DRIFT_W = 9', to: 'export const DRIFT_W = 5', note: 'the trigger sits inside the designed wide line — the staging rides get dragged off theirs (measured: Σ72)' },
        driftb: { from: 'export const DRIFT_B = 0.4', to: 'export const DRIFT_B = 1.0', note: 'the bias ceiling is gone — the nudge becomes a re-aim (V3\'s disease)' },
        // #6168 rung 20 — the carry-off floor dies: the raw sum throws the hull
        // DOWN again (measured: 67.9% of storm launches on the pin protocol,
        // min -4.79 u/s) — the kicker skip-and-slams in the marquee weather.
        carrydown: { from: 'c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20)', to: 'c.vy = surfVy * 0.85 + c.speed * 0.20', note: 'the carry-off floor dies — kickers throw the hull down again (#6168)' },
        // #6168 rung 24 — the carry-off speed coefficient dies back to 0.18: the
        // launch margin thins to 4.4 (measured: pin-protocol storm launches
        // 153.3 -> 144.4, skip share 43.6% -> 49.2%) — the thinnest pin returns.
        // Under rung 25's capped-deficit law the deficit term keeps its 0.20,
        // so the statistical read moves less — the full-line hand-copy pins
        // (rung 20/22/24/25) are what carry this mutant red.
        carryold: { from: 'c.speed * 0.20) + Math.max', to: 'c.speed * 0.18) + Math.max', note: 'the carry-off rides the old 0.18 — the launch margin thins to 4.4 (#6168)' },
        // #6168 rung 25 — the capped-deficit term dies: the law reverts to
        // rung 24, level skips return (0% -> 43.6% of storm launches) and the
        // real-air census thins. The full-line hand-copy pin and the retargeted
        // rung-24 skip-share pin go red.
        carrycap: { from: ' + Math.min(Math.max(0, -(surfVy * 0.85 + c.speed * 0.20)), Math.max(0, LAUNCH_VY - surfVy) * 1.00)', to: '', note: 'the capped-deficit term dies — level skips return, the margin re-thins (#6168 rung 25)' },
        // #6168 rung 21 — the storm hair returns: a -2.35 kicker threshold in the
        // marquee weather re-steals the band the rung-20 floor made rideable
        // (measured: 562 stolen air episodes, 70.3% real-air counterfactual).
        hairback: { from: "if (surfVy < LAUNCH_VY && c.speed > 7.5 && !c.finished) {", to: "if (surfVy < (gs.stage === 'storm' ? -2.35 : LAUNCH_VY) && c.speed > 7.5 && !c.finished) {", note: 'the storm hair returns — the kicker steals the rideable band again (#6168)' },
        // #6168 rung 22 — the crest-kick bonus dies: the strong tail goes back
        // to flat-water non-flip (measured: storm flip-capable air 17.4% ->
        // 14.9% on the 12-seed anatomy, max air 1.45 -> 1.38 s).
        kickoff: { from: ' + Math.max(0, c.speed - 13) * 0.4', to: '', note: 'the crest-kick bonus dies — the storm sends are non-flip air again (#6168)' },
        // #6168 watcher rejoin ring — the freeze dies: the held view steps the
        // local sea again while the ring is in flight, so the dead wire coasts
        // instead of holding on the last truth. The ring's source pin goes red.
        watchhold: { file: 'src/games/TidalRush/index.jsx', from: 'if (net.watchHold) return', to: 'if (false) return', note: 'the held view steps the local sea again (#6168)' },
        // #6788 rung 36 — the false-start law never pays: the reds
        // go back to theater and a held throttle at GO is free again.
        jumpgun: { from: 'if (c.jumped && gatesOpen) {', to: 'if (false && c.jumped && gatesOpen) {', note: 'the false-start law never pays (#6788)' },
        // #12733 rung 49 — the rocket start dies three ways. rocketflat: the
        // levelled thrust never bites, the manual's reward is fiction.
        // rocketany: the window dies — an A edge at ANY tick levels the engine.
        // rockethold: the edge law dies — an A HELD through the reds levels
        // too, and the WR64 "press at the timing" becomes a hold.
        rocketflat: { from: 'const thrust = THRUST * (c.boosting ? V_THRUST : 1) * ((c.rocket || 0) > 0 ? LAUNCH_MUL : 1)', to: 'const thrust = THRUST * (c.boosting ? V_THRUST : 1)', note: 'the levelled thrust never bites (#12733)' },
        rocketany: { from: 'if (aEdge && gatesOpen && !c.jumped && (c.rocket || 0) <= 0 && gs.t <= GO_T + ROCKET_W) {', to: 'if (aEdge && gatesOpen && !c.jumped && (c.rocket || 0) <= 0) {', note: 'the rocket window dies — an A edge at any tick levels (#12733)' },
        rockethold: { from: 'const aEdge = rawA && !c.aRawWas', to: 'const aEdge = rawA', note: 'the edge law dies — an A held through the reds levels too (#12733)' },
        // #6847 rung 39 — the seed stops laying the course: the jitter
        // flattens and every seed races the same ellipse again — the GP's
        // "four distinct races" claim dies. The §1b pins must go red.
        courseflat: { from: 'const a = i === 0 ? base : base + jit[i - 1] * 2 * GATE_JITTER * ((Math.PI * 2) / N_GATES)', to: 'const a = base', note: 'the seed stops laying the course — every seed races the same ellipse (#6847)' },
        // #6870 rung 42 — THE GATE-SETTLE CONVERGENCE: the human-ridden hull's
        // wrong-side mirror of the drift law. Each term of the gate gets a
        // mutant; the pins go red. The scope fence gets its own rival — MAKO
        // seated in the settle window keeps the pad's steer exactly.
        convoff: { from: 'c.steer = Math.max(-1, Math.min(1, c.steer + csign * Math.min(CONV_B, CONV_K * -csq)))', to: '', note: 'the settle law never fires — the rider arrives wide with nothing steering back (#6870)' },
        convinv: { from: "const csign = cg.color === 'red' ? 1 : -1", to: "const csign = cg.color === 'red' ? -1 : 1", note: 'the bias pushes the wrong way — the settle becomes a dive deeper out' },
        convair: { from: 'if (racing && !c.airborne && c.trickArmed === 0 && (c.id === 0 || c.human))', to: 'if (racing && (c.id === 0 || c.human))', note: 'the law rides airborne and trick-armed — the rudder fights the flip commit (rung 8 canon)' },
        convblind: { from: 'export const CONV_R0 = 5', to: 'export const CONV_R0 = 0', note: 'the blind radius dies — the tight rim miss is steered away, the g2 miss-pin falsified' },
        convrange: { from: 'export const CONV_R1 = 30', to: 'export const CONV_R1 = 200', note: 'the settle window swallows the lap — every wrong-side hull is steered from the last gate on' },
        convb: { from: 'export const CONV_B = 0.35', to: 'export const CONV_B = 1.0', note: 'the bias ceiling is gone — the nudge becomes a re-aim' },
        convscope: { from: 'if (racing && !c.airborne && c.trickArmed === 0 && (c.id === 0 || c.human))', to: 'if (racing && !c.airborne && c.trickArmed === 0)', note: 'the settle law rides the pack again — the tuned rivals lose their lines (measured: Σ146, the gap 19 s)' },
        // #6886 rung 43 — the sprint multiplier goes back to fiction: boosted
        // thrust = cruise thrust, so the 22.44 cap is unreachable again (drive
        // terminal ≈ 18.9) and boosting-at-vCap returns to the measured 0%.
        // Reds the derivation pin and the seed-7 race-speed pins. The airborne
        // mirrors stay green BY DESIGN — they hand-copy the formula with the
        // imported constants; a constant change is caught by the race-level
        // pins, a formula change by the mirrors.
        sprintflat: { from: 'const V_THRUST = V_BOOST * V_BOOST', to: 'const V_THRUST = 1', note: 'the squared promise dies — boost re-throttles to cruise (#6886)' },
        // #6861 item 7 — the clock-attack call goes silent: TT falls back to
        // RACE's shared countdown sting with no mode tell.
        ttmute: { file: 'src/games/TidalRush/index.jsx', from: 'sfx.ttStart()', to: '', note: 'TIME TRIALS starts in silence — the stopwatch wind-up is dead (#6861 item 7)' },
        // #6861 item 6 — the celebration goes flat: the droplet fan never renders.
        recflat: { file: 'src/games/TidalRush/index.jsx', from: 'const TT_DROPS = 14', to: 'const TT_DROPS = 0', note: 'the record moment lands without its burst — the spray is dead (#6861 item 6)' },
        // #6861 item 9 — the DNF guard dies: every finish records, so an
        // abandoned-run law (book untouched, no sting) has nothing to stand on.
        ttdnf: { file: 'src/games/TidalRush/index.jsx', from: 'if (record) { saveTTBest(course.key, finishT); saveTTSplits(course.key, runSplitsRef.current); saveTTGhost(course.key, ttTraceRef.current); ttBestRef.current = finishT; sfx.record(true) }', to: 'saveTTBest(course.key, finishT); saveTTSplits(course.key, runSplitsRef.current); saveTTGhost(course.key, ttTraceRef.current); ttBestRef.current = finishT; sfx.record(true)', note: 'TT records every finish — the record guard dies (#6861 item 9; #9165 moved the booked time from gs.t to finishT)' },
        // #10286 rank 3 — the final-lap guard dies: the ledger books every lap
        // again, a final-lap miss keeps its stale earlier-lap entry, and the
        // book prints lap-scale phantoms (the guarded-write pin reddens).
        ttsplitlap: { file: 'src/games/TidalRush/index.jsx', from: 'if (finalLap) runSplitsRef.current[e.i] = e.t * DT', to: 'runSplitsRef.current[e.i] = e.t * DT', note: 'the ledger books every lap again — a final-lap miss keeps a stale earlier-lap entry and the deltas print lap-scale phantoms (#10286 rank 3)' },
        // #6861 item 1 — the ghost outlives the book: erase clears the best
        // and its splits but leaves the dead run's hull replaying forever.
        ghosterase: { file: 'src/games/TidalRush/index.jsx', from: 'localStorage.removeItem(ttKey(course)); localStorage.removeItem(ttSplitsKey(course)); localStorage.removeItem(ttGhostKey(course))', to: 'localStorage.removeItem(ttKey(course)); localStorage.removeItem(ttSplitsKey(course))', note: 'erase spares the ghost — the dead run haunts the course (#6861 item 1)' },
        // #6969 — the hop's edge dies: held A re-hops every cooldown, the
        // press becomes a lever instead of a verb.
        hopedge: { from: '((pad.a && !c.aWas) || (c.hopBuf || 0) > 0) && (c.hopCd || 0) <= 0', to: '(pad.a || (c.hopBuf || 0) > 0) && (c.hopCd || 0) <= 0', note: 'the hop edge dies — held A hops forever (#6969)' },
        // #6969 — the skip pays: the pay chain stops reading hopAir, so a hop
        // banks tricks and hang-time like a kicker send.
        hopairpay: { from: "} else if (!c.hopAir && !c.trickClaimed && spun) {", to: '} else if (!c.trickClaimed && spun) {', note: 'the hop air pays a spin — the skip is the send (#6969)' },
        // #6980 — the skip winds again: the wind-up gate dies, so held A through
        // a hop yaws the hull for a trick that can never pay (the input side of
        // the same law hopairpay guards on the pay side).
        hopwind: { from: 'if (!c.hopAir) {', to: 'if (true) {', note: 'the skip winds tricks again — the law leaks at the input (#6980)' },
        // #6985 — the breath never clears its stored press: one press hops
        // forever, the slot becomes a lever instead of a memory.
        hopbuflever: { from: 'c.hopBuf = 0', to: 'c.hopBuf = 1', note: 'the breath never clears — one press hops forever (#6985)' },
        // #7041 — the trough shape dies: any straight drop fires the skip, the
        // census explodes (measured 23–45 vs the law's 7–13) and the band reddens.
        hopshape: { from: 'if (tr.drop > HOP_DIP && tr.rise > HOP_RISE) a = true', to: 'if (tr.drop > -99 && tr.rise > -99) a = true', note: 'the trough shape dies — every straight is a skip (#7041)' },
        // #7041 — the unarmed fence dies: an armed rival skips mid-commit, the
        // hop steals trick discipline and the fence pin reddens.
        hopfence: { from: 'if (!c.airborne && c.trickArmed === 0 && !c.finished && (c.hopCd || 0) <= 0', to: 'if (!c.airborne && !c.finished && (c.hopCd || 0) <= 0', note: 'the unarmed fence dies — the hop steals trick discipline (#7041)' },
        // #7342 — the field book reads backwards: finished hulls sink behind the
        // hulls still on the water; the finish order dies at the sheet.
        fieldflip: { from: 'if (a.finished !== b.finished) return a.finished ? -1 : 1', to: 'if (a.finished !== b.finished) return a.finished ? 1 : -1', note: 'the field book reads backwards — the finish order dies (#7342)' },
        // #10049 scout r6 — the land fog law dies: the headlands ride the full
        // grid again and the look page's deep green washes out to arctic white.
        landfogfull: { file: 'src/games/TidalRush/art.js', from: 'const LAND_FOG_SCALE = 0.62', to: 'const LAND_FOG_SCALE = 1', note: 'the land fog law dies — headlands wash out to arctic white again (#10049)' },
        // #10049 — the palette returns to plaster: the old near-white veg hex
        // comes back under the 2.0 sun.
        landpale: { file: 'src/games/TidalRush/art.js', from: 'const C_VEG = new THREE.Color(0x1e4634)', to: 'const C_VEG = new THREE.Color(0x2c4f42)', note: 'the headland palette returns to plaster green (#10049)' },
        // #10585 — the ring line dies: no collectible on the POINTS RUN, the
        // course rides race water again and the collect gates redden.
        ringoff: { from: 'if (gs.rings && gs.rings.length && (c.id === 0 || c.human)) {', to: 'if (false && gs.rings && gs.rings.length && (c.id === 0 || c.human)) {', note: 'the ring line dies — the POINTS RUN rides race water again (#10585)' },
        // #11452 — the tow dies and the strips die: the wake water pulls
        // nothing and the bay pays no sprint charge (§tow/§pads catch both).
        towoff: { from: 'f.tow = Math.min(pull, TOW_CAP)', to: 'f.tow = 0', note: 'the wake pulls nothing — pack racing loses its tow (#11452)' },
        padoff: { from: 'if (gs.pads && !c.airborne) {', to: 'if (false && gs.pads && !c.airborne) {', note: 'the boost strips die — the bay pays nothing (#11452)' },
    }
    const a = ANCHORS[MUT]
    if (!a) { console.error(`unknown mutant '${MUT}' (have: ${Object.keys(ANCHORS).join(', ')})`); process.exit(1) }
    const target = join(root, a.file || 'src/games/TidalRush/sim.js')
    const src = readFileSync(target, 'utf8')
    if (!src.includes(a.from)) { console.error(`mutant anchor missing in ${a.file || 'sim.js'} (${MUT})`); process.exit(1) }
    plant(target, a.all ? src.split(a.from).join(a.to) : src.replace(a.from, a.to))
    console.log(`[mutant] ${a.note} — check must go red`)
}

const { WAVES, heightAt, surfaceVy, waterHeight, seaGLSL, seaGLSLFront, seaUniforms, SEA_UNIFORMS, SEA_UNIFORMS_B, FRONT_UNIFORMS, frontUniforms, frontW, frontGains, mixHeight, mixBeat, mixVy, mixWater, sunnySea, stormSea, makeFront, omega, FRONT_SPEED } = await import('../src/games/TidalRush/water.js')
const { makeGame, step, autoPad, attractPad, stateOf, stateHash, fieldRows, rankAt, LAPS, rainAt, windAt, windGust, RAIN_VIS, RAIN_DRAG, RAIN_PUSH, THRUST, DRAG, airPose, readSea, readFall, rivalPad, exitQuality, exitMultiplier, bumpRoles, bumpLoss, bumpEpLoss, BUMP_SINK, BUMP_TOLL, BUMP_MAX, BUMP_EPS, BUMP_EP_SINK,
    FLIP_BAND, timeToWater, discHoldCommit, landingDiscipline, DISC_GAS, DISC_SETTLE_T,
    G, DT, LEAN_MAX, SLOPE_COUPLE, SCRUB, SINK_GAIN, SINK_DECAY, RX, RZ,
    buildCourse, coursePreview, GATE_JITTER, N_GATES, buildStuntRings, RING_PAY, RING_R,
    WALL_GRIND, BANK_FLOOR, SKIM_RATE, SQ_EASE_R, SQ_EASE_V, SQ_EASE_F,
    STAGE_R0, STAGE_R1, STAGE_UP, STAGE_X,
    DRIFT_W, DRIFT_R, DRIFT_K, DRIFT_B, CONV_R0, CONV_R1, CONV_K, CONV_B, JUMP_TH, JUMP_T, TT_COURSES,
    GO_T, ROCKET_W, LAUNCH_T, LAUNCH_MUL,
    V_MAX, V_BOOST, V_THRUST, TOW_R, TOW_LAT, TOW_K, TOW_CAP, PAD_PAY, PAD_CD,
    HOP_VY, HOP_CD, readTrough, HOP_SEE, HOP_SEE_V, HOP_FAR, HOP_DIP, HOP_RISE, SERIES_TIERS } = await import('../src/games/TidalRush/sim.js')
const { GP_RACES, GP_POINTS, SETTLE_CAP_S, CUT_RACE, seriesSeeds, seriesBays, createSeries, settleOrder, awardRace, recordRows, standingsTable, theCut, champion, seriesDone } = await import('../src/games/TidalRush/series.js')

const run = (gs, maxS = 240, padFn = null) => {
    const events = []
    let t = 0
    while (!gs.done && t < 60 * maxS) { step(gs, padFn ? padFn(gs) : autoPad(gs)); events.push(...gs.events); t++ }
    return events
}
const ampEq = (a, b, eps = 1e-9) => a.length === b.length && a.every((w, i) =>
    Math.abs(w.amp - b[i].amp) <= eps && Math.abs(w.len - b[i].len) <= eps)

// 1. boot + state shape
{
    const gs = makeGame(7)
    const s = stateOf(gs)
    ok('boot: fresh race at tick 0, 3 crafts, 10 gates', s.tick === 0 && gs.crafts.length === 3 && gs.course.gates.length === 10 && s.done === false)
    ok('state is JSON-safe', JSON.stringify(s) === JSON.stringify(JSON.parse(JSON.stringify(s))))
    ok('gates alternate red/yellow', gs.course.gates.every((g, i) => g.color === (i % 2 === 0 ? 'red' : 'yellow')))
    ok('state carries the rung-2 fields (stage/swell/flash)', 'stage' in s && 'swell' in s && 'flash' in s)
}

// 1b. rung 39 — the seed lays the course (#6847): gate 0 (the start/finish
// "off the beach") stays PINNED so the grid never moves; gates 1..9 slide
// along the SAME ellipse inside their slot — the shore, the props and the bay
// bounds are untouched, only the corner rhythm changes. The GP's "four
// distinct races" claim is only true if distinct seeds lay distinct courses.
{
    const slot = (Math.PI * 2) / N_GATES
    const seeds = [0, 1, 7, 11, 42, 99, 256, 1024, 65535, (0x9e3779b9) >>> 0, 2 ** 31, (2 ** 32) - 1]
    const layout = (seed) => buildCourse(seed).gates.map((g) => `${g.x.toFixed(6)},${g.z.toFixed(6)}`).join('|')
    const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
    const baseAt = (i) => (i / N_GATES) * Math.PI * 2 - Math.PI / 2

    ok('course: the jitter constant stays under the order limit (< 0.5 slot)', GATE_JITTER > 0 && GATE_JITTER < 0.5)
    ok('course: the same seed lays the same course twice',
        JSON.stringify(buildCourse(7).gates) === JSON.stringify(buildCourse(7).gates))
    ok('course: gate 0 stays pinned off the beach for every seed',
        seeds.every((s) => { const g = buildCourse(s).gates[0]; return Math.abs(g.x) < 1e-9 && Math.abs(g.z + RZ) < 1e-9 }))
    ok('course: the grid never moves — every spawn hangs off pinned gate 0',
        seeds.every((s) => { const m = makeGame(s)
            return m.crafts.every((c, i) => Math.abs(c.arc - (buildCourse(s).gates[0].arc - 4 - 5 * i)) < 1e-9) }))
    ok('course: every gate rides the fixed ellipse — the radial line is untouched',
        seeds.every((s) => buildCourse(s).gates.every((g) => Math.abs((g.x / RX) ** 2 + (g.z / RZ) ** 2 - 1) < 1e-9)))
    // envelope: gate i sits within GATE_JITTER of its base angle (angle-only
    // jitter). This also proves the cyclic order: bases are one slot apart and
    // no gate can reach its neighbour's slot, so interior gaps stay
    // ≥ (1 − 2·GATE_JITTER)·slot and the wrap onto pinned gate 0
    // ≥ (1 − GATE_JITTER)·slot.
    ok('course: gates 1..9 slide inside their slot envelope',
        seeds.every((s) => buildCourse(s).gates.every((g, i) =>
            i === 0 || Math.abs(angDiff(Math.atan2(g.z / RZ, g.x / RX), baseAt(i))) <= GATE_JITTER * slot + 1e-9)))
    ok('course: the cyclic gate order holds with bounded gaps',
        seeds.every((s) => {
            const u = buildCourse(s).gates.map((g, i) => baseAt(i) + angDiff(Math.atan2(g.z / RZ, g.x / RX), baseAt(i)))
            for (let i = 0; i < N_GATES - 1; i++) {
                const gap = u[i + 1] - u[i]
                if (gap <= 0 || gap < (1 - 2 * GATE_JITTER) * slot - 1e-9 || gap > (1 + 2 * GATE_JITTER) * slot + 1e-9) return false
            }
            const wgap = u[0] + Math.PI * 2 - u[N_GATES - 1]
            return wgap >= (1 - GATE_JITTER) * slot - 1e-9 && wgap <= (1 + GATE_JITTER) * slot + 1e-9
        }))
    // the claim #6847 restores: distinct seeds ⇒ distinct courses
    ok('course: distinct seeds lay distinct courses', new Set(seeds.map(layout)).size === seeds.length)
    // and the GP inherits it: four season seeds ⇒ four distinct races, on
    // every base checked (0..63 all lay four; the pin holds the probed set)
    ok('course: every GP season lays four distinct races',
        Array.from({ length: 64 }, (_, base) => base).every((base) =>
            new Set(seriesSeeds(base).map(layout)).size === GP_RACES))
}

// 1b-bis. #11108 scout r20 — THE CHAMPIONSHIP FIELDS THREE CLASSES. WR64 ran
// its championship in tiers; this cabinet fielded one field forever. A tier is
// a setup law: it scales the rivals' skill and hull cap at makeGame. The hero's
// hull never moves, the default call stays the pre-tier field byte-equal, and
// the hash/wire never see the tier (determinism legs ride below).
{
    const d = makeGame(7)
    const n = makeGame(7, 'sunny', [], 0)
    const h = makeGame(7, 'sunny', [], 1)
    const e = makeGame(7, 'sunny', [], 2)
    const seat = (g) => g.crafts.map((c) => `${c.skill.toFixed(4)}:${c.top.toFixed(3)}`).join('|')
    ok('tiers: the default call IS the normal field, byte-equal',
        seat(d) === seat(n) && seat(d) === '1.0000:1.000|0.9850:1.000|0.9400:1.000')
    ok('tiers: hard and expert climb the cap and the read — the hero never moves',
        h.crafts[0].top === 1 && e.crafts[0].top === 1 &&
        h.crafts[1].top > n.crafts[1].top && e.crafts[1].top > h.crafts[1].top &&
        h.crafts[1].skill === 1 && e.crafts[1].skill === 1 && e.crafts[2].skill > h.crafts[2].skill)
    // pace: the same seed, the same parked hero — the expert field crosses the
    // line sooner over the whole race (the cap + skill are the law that
    // differs). #11452 re-bless: the tow/pads made a 30 s position window
    // noisy — the gap oscillates as crafts draft and strip-boost through the
    // same water (measured: MAKO −8.1 m at 45 s, +5.1 m at 30 s, sign flips).
    // The law now rides the finish clock: TUNDRA 85.47 → 79.92 s, field total
    // 159.6 → 154.1 s. MAKO's 0.985 skill was already near the ceiling, so
    // its own clock barely moves (74.17 → 74.15) — the field total is the
    // robust surface, TUNDRA the per-hull proof.
    const parked = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const dn = makeGame(7)
    const de = makeGame(7, 'sunny', [], 2)
    for (let i = 0; i < 60 * 150; i++) { step(dn, parked); step(de, parked) }
    const tot = (g) => g.crafts[1].finishT + g.crafts[2].finishT
    ok('tiers: the expert field crosses the line sooner than the normal field',
        dn.crafts[1].finishT > 0 && dn.crafts[2].finishT > 0 &&
        de.crafts[1].finishT > 0 && de.crafts[2].finishT > 0 &&
        tot(dn) - tot(de) > 2,
        `field ${tot(dn).toFixed(1)} s → ${tot(de).toFixed(1)} s`)
    ok('tiers: the expert TUNDRA crosses at least 3 s sooner on the same seed',
        dn.crafts[2].finishT - de.crafts[2].finishT > 3,
        `TUNDRA ${dn.crafts[2].finishT.toFixed(2)} → ${de.crafts[2].finishT.toFixed(2)} s`)
    // and the tier rides setup, not the law: two normal fields driven the same
    // parked pads stay byte-identical (the hash never sees the tier field)
    const d1 = makeGame(7); const d2 = makeGame(7)
    for (let i = 0; i < 600; i++) { step(d1, parked); step(d2, parked) }
    ok('tiers: determinism survives the tier field — same seed, same pads, same hash',
        stateHash(d1) === stateHash(d2))
}

// 1c. #6850 item 2 — the NEXT RACE sheet previews the upcoming course:
// coursePreview(seed) must BE the rhythm buildCourse lays for that seed, on
// the unit circle, gate 0 pinned at the top, colours matching the gates.
{
    const slot = (Math.PI * 2) / N_GATES
    const seeds = [0, 1, 7, 11, 42, 99, 256, 1024, 65535, (0x9e3779b9) >>> 0, 2 ** 31, (2 ** 32) - 1]
    const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
    const baseAt = (i) => (i / N_GATES) * Math.PI * 2 - Math.PI / 2
    const sig = (s) => coursePreview(s).map((g) => `${g.u.toFixed(6)},${g.v.toFixed(6)}`).join('|')

    ok('preview: the same seed previews the same course twice',
        JSON.stringify(coursePreview(7)) === JSON.stringify(coursePreview(7)))
    ok('preview: every gate rides the unit circle',
        seeds.every((s) => coursePreview(s).every((g) => Math.abs(g.u ** 2 + g.v ** 2 - 1) < 1e-9)))
    ok('preview: gate 0 stays pinned at the top of the map for every seed',
        seeds.every((s) => { const g = coursePreview(s)[0]; return Math.abs(g.u) < 1e-9 && Math.abs(g.v + 1) < 1e-9 }))
    ok('preview: colours alternate red/yellow from gate 0, indices in order',
        seeds.every((s) => coursePreview(s).every((g, i) =>
            g.gate === i && g.color === (i % 2 === 0 ? 'red' : 'yellow'))))
    ok('preview: gates 1..9 slide inside the same slot envelope as the race',
        seeds.every((s) => coursePreview(s).every((g, i) =>
            i === 0 || Math.abs(angDiff(Math.atan2(g.v, g.u), baseAt(i))) <= GATE_JITTER * slot + 1e-9)))
    // THE pin: the preview IS the course — sheet and race can never disagree.
    ok('preview: the previewed angles are exactly the angles buildCourse lays',
        seeds.every((s) => {
            const gates = buildCourse(s).gates
            return coursePreview(s).every((g, i) =>
                Math.abs(angDiff(Math.atan2(g.v, g.u), Math.atan2(gates[i].z / RZ, gates[i].x / RX))) < 1e-9)
        }))
    ok('preview: distinct seeds preview distinct courses', new Set(seeds.map(sig)).size === seeds.length)
    // and the season inherits it: every GP base previews GP_RACES distinct
    // courses (a constant or wrong-seed preview fails here)
    ok('preview: every GP season previews four distinct courses',
        Array.from({ length: 64 }, (_, base) => base).every((base) =>
            new Set(seriesSeeds(base).map(sig)).size === GP_RACES))
    // the schedule entry the sheet reads is the race's own seed: every season
    // seed's schedule previews its own race, not just the probed fixed list
    ok('preview: the settle schedule seed previews its own race',
        seeds.every((s) => seriesSeeds(s).every((seed) => {
            const pv = coursePreview(seed), gates = buildCourse(seed).gates
            return pv.every((g, i) =>
                Math.abs(angDiff(Math.atan2(g.v, g.u), Math.atan2(gates[i].z / RZ, gates[i].x / RX))) < 1e-9)
        })))
}

// 2. determinism: seed + identical pads ⇒ identical hashes; other seeds differ;
//    and the STORM stream is its own deterministic world
{
    const a = makeGame(7); const b = makeGame(7); const c = makeGame(8)
    const ha = [], hb = [], hc = []
    for (let t = 0; t < 900; t++) {
        const pa = autoPad(a)
        step(a, pa); step(b, { ...pa }); step(c, autoPad(c))
        if (t % 100 === 0) { ha.push(stateHash(a)); hb.push(stateHash(b)); hc.push(stateHash(c)) }
    }
    ok('same seed, same pads ⇒ identical hash every 100 ticks', ha.join(',') === hb.join(','))
    ok('different seed ⇒ divergent hash', ha.join(',') !== hc.join(','))

    const s1 = makeGame(7, 'storm'); const s2 = makeGame(7, 'storm')
    let hs1 = 0, hs2 = 0, hsSun = 0
    for (let t = 0; t < 600; t++) { step(s1, autoPad(s1)); step(s2, autoPad(s2)) }
    hs1 = stateHash(s1); hs2 = stateHash(s2); hsSun = stateHash(a)
    ok('storm is deterministic too', hs1 === hs2)
    ok('storm and sunny streams diverge', hs1 !== hsSun)
}

// 3. gate judgement: RED clean on the right, miss on the left; YELLOW mirrored
{
    const g = makeGame(7); const g0 = g.course.gates[0]
    const lat = { x: g0.tangent.z, z: -g0.tangent.x } // left of travel
    g.crafts[0].x = g0.x + lat.x * 3; g.crafts[0].z = g0.z + lat.z * 3
    g.crafts[0].heading = Math.atan2(g0.tangent.x, g0.tangent.z); g.crafts[0].speed = 12
    g.crafts[0].progress = g0.arc - 2
    g.crafts[0].progIdx = Math.round(((g0.arc - 2) / g.course.len) * 720) % 720
    for (let i = 0; i < 40 && g.crafts[0].judged[0] === 0; i++) step(g, autoPad(g))
    ok('RED judged clean when passed on the correct side', g.crafts[0].judged[0] === 1)

    const g2 = makeGame(7)
    g2.crafts[0].x = g0.x - lat.x * 3; g2.crafts[0].z = g0.z - lat.z * 3
    g2.crafts[0].heading = Math.atan2(g0.tangent.x, g0.tangent.z); g2.crafts[0].speed = 12
    g2.crafts[0].progress = g0.arc - 2; g2.crafts[0].progIdx = g.crafts[0].progIdx
    for (let i = 0; i < 40 && g2.crafts[0].judged[0] === 0; i++) step(g2, { throttle: 1, steer: 0, brake: false, a: false, b: false })
    ok('RED judged a miss from the wrong side', g2.crafts[0].judged[0] === -1)
    ok('a miss chokes the throttle', g2.crafts[0].penalty > 0)

    // rung 41 (#6865): the miss penalty is GRADED, not flat. The census
    // (probe-tidal-miss-census, 12 runs) measured hero misses 30/36 wrong-side
    // grazes vs 6 full skips — the flat 1.5 s billed the common near-miss the
    // same as the dropped gate. A clip AT the buoy now pays the GRAZE tier
    // (half the skip's choke); a full skip keeps PENALTY_T. Both still choke.
    {
        // the judgement runs BEFORE the drive's decay inside the step, so the
        // first observable penalty is the tier minus one tick (DT = 1/60) —
        // bit-exact, and it moves the moment a rung retunes either tier.
        const graze = g2.crafts[0].penalty // wrong-side clip, judged this tick
        ok('a wrong-side graze chokes at the GRAZE tier (0.75 s, not the flat 1.5)',
            graze === 0.75 - 1 / 60, String(graze))
        const g3 = makeGame(7)
        const p3 = g3.crafts[0]
        // 20 m PAST the gate line, unjudged: the full skip still bills 1.5 s
        p3.x = g0.x + g0.tangent.x * 20; p3.z = g0.z + g0.tangent.z * 20
        p3.heading = Math.atan2(g0.tangent.x, g0.tangent.z); p3.speed = 12
        p3.progress = g0.arc + 20
        p3.progIdx = Math.round(((g0.arc + 20) / g.course.len) * 720) % 720
        for (let i = 0; i < 10 && p3.judged[0] === 0; i++) step(g3, { throttle: 1, steer: 0, brake: false, a: false, b: false })
        ok('a full skip still chokes at PENALTY_T (1.5 s)',
            p3.judged[0] === -1 && p3.penalty === 1.5 - 1 / 60, `${p3.judged[0]} ${p3.penalty}`)
        ok('the tier bites: a graze costs less time than the dropped gate',
            graze < p3.penalty, `${graze} vs ${p3.penalty}`)
    }

    const y1 = makeGame(7); const gy = y1.course.gates[1]
    const latY = { x: gy.tangent.z, z: -gy.tangent.x }
    y1.crafts[0].x = gy.x - latY.x * 3; y1.crafts[0].z = gy.z - latY.z * 3
    y1.crafts[0].heading = Math.atan2(gy.tangent.x, gy.tangent.z); y1.crafts[0].speed = 12
    y1.crafts[0].progress = gy.arc - 2; y1.crafts[0].progIdx = Math.round(((gy.arc - 2) / y1.course.len) * 720) % 720
    for (let i = 0; i < 40 && y1.crafts[0].judged[1] === 0; i++) step(y1, { throttle: 1, steer: 0, brake: false, a: false, b: false })
    ok('YELLOW judged clean on ITS correct side (mirror of red)', y1.crafts[0].judged[1] === 1)

    // rung 12 (#6168): the side is read at PASSAGE, not at the rim. A gate
    // inside the circle but UPSTREAM of the buoy stays armed — a craft that
    // corrects to the clean side before the buoy counts, and one that drifts
    // to the wrong side before the buoy misses there. The rim law judged the
    // contact tick: a correct passage corrected late read MISS up to 0.56 s
    // before the hull reached the buoy, and a grid spawn inside the radius
    // pre-judged gate 0 before GO.
    {
        const g = makeGame(7); const g0 = g.course.gates[0] // RED: clean = left of it
        const tan = g0.tangent, lat = { x: tan.z, z: -tan.x }
        const p = g.crafts[0]
        const NO = { throttle: 1, steer: 0, brake: false, a: false, b: false }
        const place = (aLat, aAlong) => {
            p.x = g0.x + lat.x * aLat + tan.x * aAlong
            p.z = g0.z + lat.z * aLat + tan.z * aAlong
            p.heading = Math.atan2(tan.x, tan.z); p.speed = 12
            p.progress = g0.arc + aAlong
            p.progIdx = Math.round(((g0.arc + aAlong) / g.course.len) * 720) % 720
        }
        // wrong side (right of a RED buoy), 6 m upstream, inside the circle:
        // armed — the rim law judged THIS tick (a miss); the passage law waits.
        place(-3, -6)
        step(g, NO)
        ok('a gate upstream of its buoy stays armed — no rim judgement', p.judged[0] === 0)
        // the rider corrects to the clean side before the buoy: still armed
        // (upstream is upstream), and the passage reads it clean — the rim law
        // had already stamped MISS at contact.
        place(2.5, -3)
        step(g, NO)
        ok('the correction upstream does not judge early — armed stays armed', p.judged[0] === 0)
        place(2.5, 0.5)
        step(g, NO)
        ok('a late correction to the clean side counts at passage', p.judged[0] === 1)
    }
    {
        // the mirror: clean at the rim, wrong side AT the buoy ⇒ miss at
        // passage. The rim law stamped this CLEAN at contact — a free pass
        // for a physically wrong ride.
        const g = makeGame(7); const g0 = g.course.gates[0]
        const tan = g0.tangent, lat = { x: tan.z, z: -tan.x }
        const p = g.crafts[0]
        const NO = { throttle: 1, steer: 0, brake: false, a: false, b: false }
        const place = (aLat, aAlong) => {
            p.x = g0.x + lat.x * aLat + tan.x * aAlong
            p.z = g0.z + lat.z * aLat + tan.z * aAlong
            p.heading = Math.atan2(tan.x, tan.z); p.speed = 12
            p.progress = g0.arc + aAlong
            p.progIdx = Math.round(((g0.arc + aAlong) / g.course.len) * 720) % 720
        }
        place(3, -6)
        step(g, NO)
        ok('a clean-side approach upstream stays armed too', p.judged[0] === 0)
        place(-2.5, 0.5)
        step(g, NO)
        ok('drifting to the wrong side before the buoy misses AT passage', p.judged[0] === -1)
    }
}

// 4. skip policing rides PROGRESS (rung-2 rewrite of the corridor rule):
//    far outside the old corridor still judges; across the bay still never
//    judges; a shortcut cannot pre-judge a gate out of order.
{
    const gs = makeGame(7)
    const p = gs.crafts[0]
    p.judged[0] = 1
    p.judged[1] = 1
    for (let i = 0; i < 60; i++) step(gs, { throttle: 0, steer: 0, brake: false, a: false, b: false })
    ok('distant gate stays unjudged from across the bay', p.judged[8] === 0)

    const g2 = makeGame(7)
    const g0 = g2.course.gates[0]
    const tan = g0.tangent
    g2.crafts[0].x = g0.x + tan.x * 15; g2.crafts[0].z = g0.z + tan.z * 15
    g2.crafts[0].progress = g0.arc + 15
    g2.crafts[0].progIdx = Math.round(((g0.arc + 15) / g2.course.len) * 720) % 720
    g2.crafts[0].heading = Math.atan2(tan.x, tan.z); g2.crafts[0].speed = 10
    step(g2, { throttle: 1, steer: 0, brake: false, a: false, b: false })
    ok('past the gate line unjudged ⇒ skip judged (inside the old corridor)', g2.crafts[0].judged[0] === -1)

    // THE loophole: 40 m outside the old 18 m corridor, past the line.
    const g3 = makeGame(7)
    const lat3 = { x: g0.tangent.z, z: -g0.tangent.x }
    g3.crafts[0].x = g0.x + tan.x * 15 + lat3.x * 40
    g3.crafts[0].z = g0.z + tan.z * 15 + lat3.z * 40
    g3.crafts[0].progress = g0.arc + 15
    g3.crafts[0].progIdx = g2.crafts[0].progIdx
    g3.crafts[0].heading = Math.atan2(tan.x, tan.z); g3.crafts[0].speed = 10
    step(g3, { throttle: 1, steer: 0, brake: false, a: false, b: false })
    ok('far-outside skip loophole CLOSED: 40 m lateral past the line judges a miss', g3.crafts[0].judged[0] === -1)

    // and an out-of-order buoy clip must NOT pre-judge: gate 3's radius while
    // gate 0 is still pending, ahead of its line ⇒ nothing happens to gate 3.
    const g4 = makeGame(7)
    const g3d = g4.course.gates[3]
    g4.crafts[0].x = g3d.x; g4.crafts[0].z = g3d.z
    g4.crafts[0].progress = g3d.arc - 1
    g4.crafts[0].progIdx = Math.round(((g3d.arc - 1) / g4.course.len) * 720) % 720
    g4.crafts[0].speed = 10
    step(g4, { throttle: 1, steer: 0, brake: false, a: false, b: false })
    ok('a shortcut across the middle cannot pre-judge a later gate', g4.crafts[0].judged[3] === 0)
}

// 5. boost economy: clean passes charge it; burning pushes speed past cruise
{
    const gs = makeGame(7)
    let maxV = 0, sawBoost = false
    for (let t = 0; t < 60 * 70 && !gs.done; t++) {
        step(gs, autoPad(gs))
        const p = gs.crafts[0]
        if (p.boosting) sawBoost = true
        maxV = Math.max(maxV, p.speed)
    }
    ok('autoPad charges and burns the sprint', sawBoost)
    // Rung 43 (#6886): ">17" proved nothing — the old law's drive terminal
    // (~18.9) clears it without the sprint ever touching the promised cap.
    // The honest sprint rides the cap V_MAX × V_BOOST = 22.44: demand the hull
    // passes the old law's ceiling (+20% over cruise) AND respects the new one
    // (+2% for landing oversample — measured seed-7 max 22.406).
    ok('the sprint rides past the old-law ceiling (>20.4 m/s)', maxV > V_MAX * 1.2, `${maxV}`)
    ok('the sprint respects the promised cap (<=22.89 m/s)', maxV <= V_MAX * V_BOOST * 1.02, `${maxV}`)
}

// 6. air + tricks: kickers fly, the flat 360 banks +250, the barrel +200
{
    const gs = makeGame(7)
    let airs = 0, tricks = 0, barrels = 0
    const evs = run(gs, 90)
    airs = evs.filter((e) => e.type === 'air').length
    tricks = evs.filter((e) => e.type === 'trick').length
    barrels = evs.filter((e) => e.type === 'barrel').length
    ok('the bay has real kickers (autoPad flies)', airs > 5)
    ok('a held spin completes a 360 trick at least once per race', tricks > 0)

    const g2 = makeGame(7)
    let done = false
    for (let t = 0; t < 60 * 120 && !done; t++) {
        const p = g2.crafts[0]
        const pad = autoPad(g2); pad.a = p.airborne
        const score0 = g2.score
        step(g2, pad)
        if (g2.events.find((ev) => ev.type === 'trick')) { done = true; ok('trick scores +250 on landing', g2.score - score0 >= 250) }
    }
    if (!done) ok('trick scores +250 on landing', false)

    // BARREL: deterministic forced air, full-lock steer, land after a full roll
    const g3 = makeGame(7)
    const p = g3.crafts[0]
    for (let t = 0; t < 92; t++) step(g3, { throttle: 0, steer: 0, brake: false, a: false, b: false }) // wait out the start lights
    p.airborne = true; p.vy = 3.0; p.y = heightAt(p.x, p.z, g3.t, g3.seaCur) + 3.0; p.speed = 12
    let sawBarrel = false
    for (let t = 0; t < 90 && !sawBarrel; t++) {
        step(g3, { throttle: 1, steer: 1, brake: false, a: false, b: false })
        sawBarrel = g3.events.some((e) => e.type === 'barrel')
    }
    ok('full-lock steer airborne completes a BARREL ROLL (+200)', sawBarrel)
}

// 6b. flips + handstands (#3276): the pitch verbs ride the SAME six bits the
// wire already carries — brake alone tips a back-flip, brake+gas holds a
// handstand, and an air belongs to whichever trick completes first.
{
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const fly = (g, vy = 4.5, lift = 4.5) => {
        for (let t = 0; t < 92; t++) step(g, idle) // wait out the start lights
        const p = g.crafts[0]
        // rung 12 (#6168): launch from a gate-INERT spot. The old spawn-side
        // air crossed gate 0's abeam line mid-flight and the passage law
        // (rightly) paid +100 — tricks must be tested away from the course.
        // (0,-20) is 26 m from every buoy over the whole air; heading -x runs
        // upstream of gate 0 (along stays < 0 — no judgement, no skip);
        // progress sits at gate 0's arc, inside both skip margins.
        p.x = 0; p.z = -20
        p.heading = Math.atan2(-1, 0) // -x: away from the slalom
        p.speed = 12
        p.progress = g.course.gates[0].arc
        p.progIdx = Math.round((g.course.gates[0].arc / g.course.len) * 720) % 720
        p.airborne = true; p.vy = vy; p.y = heightAt(p.x, p.z, g.t, g.seaCur) + lift
    }

    // FLIP: brake alone through a full air.
    const g1 = makeGame(7); fly(g1)
    let s0 = g1.score, evs = []
    for (let t = 0; t < 170; t++) { step(g1, { ...idle, brake: true }); evs.push(...g1.events.splice(0)) }
    ok('BACK FLIP completes on landing (+300 — harder than the flat spin)',
        evs.some((e) => e.type === 'flip') && g1.score - s0 >= 300)

    // released early = nothing (clean-or-nothing, same law as the flat 360).
    const g2 = makeGame(7); fly(g2)
    s0 = g2.score; evs = []
    for (let t = 0; t < 170; t++) { step(g2, t < 12 ? { ...idle, brake: true } : idle); evs.push(...g2.events.splice(0)) }
    ok('a back-flip released early scores NOTHING — clean or nothing',
        !evs.some((e) => ['flip', 'trick', 'barrel', 'handstand'].includes(e.type)) && g2.score === s0)

    // HANDSTAND: brake+gas, long air — pays per inverted chunk (rung 46), cap 3.
    const g3 = makeGame(7); fly(g3, 9)
    s0 = g3.score; evs = []
    for (let t = 0; t < 320 && g3.crafts[0].airborne; t++) { step(g3, { ...idle, brake: true, throttle: 1 }); evs.push(...g3.events.splice(0)) }
    const hs = evs.filter((e) => e.type === 'handstand')
    ok('HANDSTAND pays +150 per inverted chunk, capped at 3/air',
        hs.length === 3 && hs.every((e, i) => e.pts === 150 && e.n === i + 1))

    // gas alone never inverts — the commit is brake AND gas. (Autopilots hold
    // gas through the air constantly; if gas alone inverted, every AI air would
    // pay — this pin is why the trigger demands the brake bit too.)
    const g4 = makeGame(7); fly(g4, 9)
    s0 = g4.score; evs = []
    for (let t = 0; t < 320 && g4.crafts[0].airborne; t++) { step(g4, { ...idle, throttle: 1 }); evs.push(...g4.events.splice(0)) }
    ok('gas alone never inverts — a handstand needs the brake commit',
        !evs.some((e) => e.type === 'handstand') && g4.score === s0)

    // one-trick law stretched whole: an air a handstand paid lands inert.
    const g5 = makeGame(7); fly(g5, 9)
    evs = []
    for (let t = 0; t < 320 && g5.crafts[0].airborne; t++) { step(g5, { ...idle, brake: true, throttle: 1, a: true }); evs.push(...g5.events.splice(0)) }
    ok('a claimed air (handstand paid) lands spins/barrels/flips INERT',
        evs.some((e) => e.type === 'handstand') && !evs.some((e) => ['trick', 'barrel', 'flip'].includes(e.type)))

    // the six-bit wire already carries every trick input — flip is d, handstand
    // is u+d. Shape pinned above (649); here: trick pads stay deterministic,
    // so the hash referee locks out divergence in flips for free.
    const feed = (g) => {
        const p = g.crafts[0]
        const base = autoPad(g)
        if (!p.airborne) return base
        return { ...base, throttle: 1, brake: (g.tick % 40) < 20 }
    }
    const ha = [], hb = []
    const ga = makeGame(31), gb = makeGame(31)
    for (let t = 0; t < 3000 && !ga.done && !gb.done; t++) {
        step(ga, feed(ga)); step(gb, feed(gb))
        if (t % 100 === 0) { ha.push(stateHash(ga)); hb.push(stateHash(gb)) }
    }
    ok('trick pads keep the lockstep deterministic (same seed + pads ⇒ identical hashes)',
        ha.join(',') === hb.join(',') && ha.length > 5)
}

// 6c. grabs + trick-specific landings (#3280): the style half of a pitch trick
// hangs off the COMMIT bit the wire already carries — brake alone = FLIP grab
// at the rail, brake+gas = HANDSTAND reach — and the landing remembers which
// trick paid so the renderer sprays by kind. Cosmetic state by law: pads,
// physics, hash and scores are untouched by it (#3244 item 6 law).
{
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const fly = (g, vy = 4.5, lift = 4.5) => {
        for (let t = 0; t < 92; t++) step(g, idle) // wait out the start lights
        const p = g.crafts[0]
        p.airborne = true; p.vy = vy; p.y = heightAt(p.x, p.z, g.t, g.seaCur) + lift; p.speed = 12
    }

    // FLIP grab: held through the air, released the tick the hull is water.
    const g1 = makeGame(7); fly(g1)
    let p = g1.crafts[0]
    let sawFlipGrab = false, flipLand = ''
    for (let t = 0; t < 170; t++) {
        step(g1, { ...idle, brake: true })
        if (p.airborne && p.grab === 'flip') sawFlipGrab = true
        if (!p.airborne) { flipLand = p.lastLand; break }
    }
    ok('a FLIP is GRABBED mid-air (brake alone = take the rail)', sawFlipGrab)
    ok('the landing REMEMBERS the paid trick (lastLand=flip) and the grab releases on the water',
        flipLand === 'flip' && p.grab === 'none')

    // HANDSTAND reach: brake+gas commits the bow reach; landing records it.
    const g2 = makeGame(7); fly(g2, 9)
    p = g2.crafts[0]
    let sawHand = false
    for (let t = 0; t < 320 && p.airborne; t++) {
        step(g2, { ...idle, brake: true, throttle: 1 })
        if (p.grab === 'handstand') sawHand = true
    }
    ok('a HANDSTAND reaches the bow (grab=handstand) and its landing is recorded as handstand',
        sawHand && p.lastLand === 'handstand')

    // The rail is EARNED: pitch verbs grab, flat spins and idle air never do.
    const g3 = makeGame(7); fly(g3)
    p = g3.crafts[0]
    let spinGrabbed = false, spinLand = ''
    for (let t = 0; t < 170; t++) {
        step(g3, { ...idle, a: true })
        if (p.grab !== 'none') spinGrabbed = true
        if (!p.airborne) { spinLand = p.lastLand; break }
    }
    ok('a flat SPIN never grabs — the rail is earned by the pitch verbs', !spinGrabbed)
    ok('a completed flat 360 records lastLand = spin', spinLand === 'spin')

    const g4 = makeGame(7); fly(g4)
    p = g4.crafts[0]
    let plainGrab = false, plainLand = ''
    for (let t = 0; t < 170; t++) {
        step(g4, idle)
        if (p.grab !== 'none') plainGrab = true
        if (!p.airborne) { plainLand = p.lastLand; break }
    }
    ok('an inert air grabs nothing and lands plain (lastLand = plain)', !plainGrab && plainLand === 'plain')

    // The dual-commit crawls, it never anchors (#3280 drive-leg): gas+brake is
    // the handstand verb, so holding it across a landing must not stall the
    // hull at zero. Coasting brake alone keeps its full teeth. Steer with the
    // game's own autopilot head — an unsteered hull just meets the boundary.
    // HEAD-ONLY on purpose (#6168 rung 14): this pin owns the VERB, and the
    // pack is incidental — a rival line that shifts by a metre moves a bump
    // contact and scrubs the near-stopped hull below the band (probe14j: the
    // pack contact resolved at 3.2 under the old lines and 1.4 under the
    // rung-14 ones, while head-only the verb is bit-identical across the law,
    // 2.6190 both sides). Contact is rung 7's canon, pinned there; the verb
    // is pinned here without it.
    // Rung 42 (#6870) moved the floor 2 → 1.5: the gate-settle law rides the
    // HEAD by design, so the bit-identical premise ends here — the bias shifts
    // the cruise line a few metres, the crawl sample lands on a different
    // swell phase, and the measured crawl moved 2.6190 → 1.9873 (the exit
    // multiplier rides lean, and the bias feeds lean). The contract is
    // unchanged: a dead-stopped hull anchors at ~0.01, two orders of
    // magnitude under the band; 1.5 keeps the verb loud and the band honest.
    const g6 = makeGame(7)
    g6.crafts.splice(1)
    for (let t = 0; t < 60 * 30; t++) step(g6, { ...autoPad(g6), throttle: 1, b: false })
    const vCruise = g6.crafts[0].speed
    for (let t = 0; t < 60 * 15; t++) step(g6, { ...autoPad(g6), throttle: 1, brake: true, b: false })
    const vCrawl = g6.crafts[0].speed
    for (let t = 0; t < 60 * 6; t++) step(g6, { ...autoPad(g6), throttle: 0, brake: true })
    const vAnchor = g6.crafts[0].speed
    ok('gas+brake settles at a crawl (>1.5 m/s) — a held handstand landing never dead-stops the hull',
        vCruise > 12 && vCrawl > 1.5 && vCrawl < 6)
    ok('coasting brake alone still anchors hard (<1 m/s) — the water brake keeps its teeth', vAnchor < 1)

    // the fields reach the contract intact, and CPUs grab on their armed flips
    // (the pose rides the pad bits, not hero special-casing).
    const s1 = stateOf(g1)
    ok('stateOf carries the cosmetic fields (grab/land, JSON-safe)',
        s1.grab === 'none' && s1.land === 'flip' && JSON.stringify(s1) !== '')
    // Rung 8: the discipline holds a commit ONLY while the trick can still pay,
    // and the race air on the pinned seeds is too short for a pitch verb
    // (measured: armed tauMax ≤ 0.52 s vs the 0.52 s flip wind) — so the old
    // organic grab hunt can no longer fire, by design. The contract is proven
    // where the law allows it: force long air on a rival (through step(), so
    // rivalPad rides it) and the commit — and the pose hanging off it — holds.
    const forceRivalAir = (seed, armed, h, vy) => {
        const g = makeGame(seed)
        for (let t = 0; t < 90; t++) step(g, autoPad(g)) // wait out the lights
        const c = g.crafts[1]
        const fr = g.front
        const surf = fr
            ? mixHeight(c.x, c.z, g.t, g.seaCur, g.seaTarget, frontW(c.x, c.z, fr))
            : heightAt(c.x, c.z, g.t, g.seaCur)
        Object.assign(c, {
            airborne: true, trickArmed: armed, vy, airT: 0,
            flipAng: 0, hsT: 0, hsPaid: 0, trickClaimed: false,
            y: surf + h,
        })
        let grab = 'none', land = ''
        for (let t = 0; t < 150 && c.airborne; t++) {
            step(g, autoPad(g))
            if (c.grab !== 'none') grab = c.grab
            if (!c.airborne) { land = c.lastLand; break }
        }
        return { grab, land }
    }
    const flipAir = forceRivalAir(7, 2, 4.5, -1.0) // tau ≈ 0.86 s — the wind is affordable
    ok('CPU riders grab on their armed flips too (pose hangs off the commit bit)',
        flipAir.grab === 'flip', JSON.stringify(flipAir))
    ok('rung 8: the held flip BANKS — long air pays the commit (lastLand = flip)',
        flipAir.land === 'flip', JSON.stringify(flipAir))
    // #3281: armed 3 (handstand intent) — the braking CPU-gas commit, the
    // pose hanging off brake+gas exactly like the human verb.
    const handAir = forceRivalAir(7, 3, 4.5, -1.0)
    ok('CPU riders grab on their armed handstands too (brake+gas, pose hangs off the commit bit)',
        handAir.grab === 'handstand', JSON.stringify(handAir))
    ok('rung 8: the held handstand pays its chunk — long air lands handstand',
        handAir.land === 'handstand', JSON.stringify(handAir))
}
// 6d. #3281: airPose reads the pitch verbs the way the shell does — the pose
// is a state-out like any other, so the harness pins it and the shell can't
// drift from the sim it rides.
{
    const held = { airborne: true, flipAng: -1.30 }
    const flipping = { airborne: true, flipAng: 1.30 }
    const winding = { airborne: true, flipAng: 0.60 }
    const flat_ = { airborne: true, flipAng: 0.1 }
    const grounded = { airborne: false, flipAng: -1.50 }
    ok('airPose: grounded reads land', airPose(grounded) === 'land')
    ok('airPose: deep nose-down reads hold (handstand)', airPose(held) === 'hold')
    ok('airPose: a wind-over reads flip', airPose(flipping) === 'flip' && airPose(winding) === 'flip')
    ok('airPose: pitch-less air reads air', airPose(flat_) === 'air')
    // one-trick honesty: airPose is pure — the flat spin pays nothing extra
    // and the pose must not invent a verb the sim has not paid.
    const g1 = makeGame(7)
    for (let t = 0; t < 92; t++) step(g1, { throttle: 0, steer: 0, brake: false, a: false, b: false })
    const p = g1.crafts[0]
    p.airborne = true; p.vy = 6; p.flipAng = 0.9
    ok('airPose: an airborne wind-over (flipAng 0.9) reads flip', airPose(p) === 'flip')
    p.flipAng = -1.30
    ok('airPose: an inverted hold (flipAng -1.30) reads hold', airPose(p) === 'hold')
}

// 6e. #3281 tail (bullets 4 + 5): a fully-charged handstand banks the send —
// the same 0.34 the flip pays — and the attract preview commits ONE scripted
// flip per lap (brake alone, gas eased, committed through the air) without
// ever touching the harness stream (autoPad stays pure).
{
    const idleA = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const flyA = (g, vy = 9) => {
        for (let t = 0; t < 92; t++) step(g, idleA)      // wait out the start lights
        const p = g.crafts[0]
        p.airborne = true; p.vy = vy; p.y = heightAt(p.x, p.z, g.t, g.seaCur) + 4.5; p.speed = 12
    }

    // bullet 4: a 3/3 handstand banks the send (+0.34 — the flip's value).
    const gH = makeGame(7); flyA(gH)
    gH.crafts[0].boost = 0                              // pin the before-value
    let evsH = []
    for (let t = 0; t < 320 && gH.crafts[0].airborne; t++) {
        step(gH, { ...idleA, brake: true, throttle: 1 })
        evsH.push(...gH.events.splice(0))
    }
    ok('a FULL 3/3 handstand banks the sprint charge (+0.34 — like the flip)',
        evsH.filter((e) => e.type === 'handstand').length === 3 && gH.crafts[0].boost >= 0.33)

    // bullet 5: the attract pad commits the flip and — critically — the commit
    // persists through the whole air (autoPad re-runs every tick and would
    // erase the brake mid-flip), so the advertised flip actually pays.
    const gA = makeGame(7); flyA(gA)
    const pA = gA.crafts[0]
    let commitTicks = 0, airFrames = 0
    let evsA = []
    for (let t = 0; t < 170; t++) {
        const pad = attractPad(gA)
        if (pA.airborne) {
            airFrames++
            if (pad.brake && !pad.a && pad.throttle <= 0.4 && gA.attractFlipArmed) commitTicks++
        }
        step(gA, pad)
        evsA.push(...gA.events.splice(0))
        if (!pA.airborne) break
    }
    ok('attract commits the scripted flip (brake alone, gas ≤0.4, spin released)',
        airFrames > 0 && commitTicks > airFrames * 0.9)
    ok('the committed attract flip pays on landing (a real flip, not wallpaper)',
        evsA.some((e) => e.type === 'flip'))

    // …and only ONE per lap: landed → the commit clears; a second air in the
    // SAME lap never re-commits; a NEW lap re-arms the same verb. The live
    // loop calls attractPad every tick, and the clear lives in the first
    // call after the water — so the pin does the same.
    attractPad(gA)
    ok('a landed attract air disarms the commit', !gA.attractFlipArmed)
    pA.airborne = true; pA.vy = 4; pA.speed = 12
    const padSame = attractPad(gA)
    ok('a second air in the SAME lap never re-commits (one flip per lap)',
        !padSame.brake && !gA.attractFlipArmed)
    pA.lap = 2
    const padNew = attractPad(gA)
    ok('a NEW lap re-arms the scripted flip', padNew.brake && gA.attractFlipArmed)
}

// 7. win: autoPad takes P1 on every seed on BOTH bays, sane times, bounded
{
    const times = []
    let allWin = true, bounded = true, lapOK = true
    for (const seed of [1, 7, 42, 99, 1234]) {
        const gs = makeGame(seed)
        run(gs, 240)
        if (!gs.done || gs.rank !== 1) allWin = false
        times.push(gs.t)
        if (gs.crafts[0].lap !== LAPS + 1) lapOK = false
        for (const c of gs.crafts) {
            const rr = (c.x / (74 + 27)) ** 2 + (c.z / (46 + 27)) ** 2
            if (rr > 1.3) bounded = false
        }
    }
    ok('autoPad WINS sunny (P1) on every seed', allWin)
    ok('finish times sane (45–120 s)', times.every((t) => t > 45 && t < 120))
    ok('laps counted 1→3, three gatesets completed', lapOK)
    ok('nobody escapes the bay bounds', bounded)

    const stormTimes = []
    let stormWin = true, stormBounds = true
    for (const seed of [1, 7, 42, 99]) {
        const gs = makeGame(seed, 'storm')
        run(gs, 240)
        if (!gs.done || gs.rank !== 1) stormWin = false
        stormTimes.push(gs.t)
        for (const c of gs.crafts) {
            const rr = (c.x / (74 + 27)) ** 2 + (c.z / (46 + 27)) ** 2
            if (rr > 1.3) stormBounds = false
        }
    }
    ok('autoPad WINS storm (P1) too — the storm is rideable', stormWin)
    ok('storm finish times sane (45–140 s)', stormTimes.every((t) => t > 45 && t < 140))
    ok('storm keeps everyone in the bay', stormBounds)
}

// 8. CPU field is alive: rivals advance laps and stay near the leader
{
    const gs = makeGame(7)
    for (let t = 0; t < 60 * 40 && !gs.done; t++) step(gs, autoPad(gs))
    const [p, mako, tundra] = gs.crafts
    ok('rivals race: both lapped into the pack within a straight', mako.progress > p.progress * 0.55 && tundra.progress > p.progress * 0.4)
}

// 9. THE BRIDGE: uniform-slot GLSL, live-table mapping, per-frame wiring
{
    const glsl = seaGLSL()
    let names = true
    for (const n of SEA_UNIFORMS) if (!glsl.includes(n)) names = false
    ok('GLSL declares every slot uniform from water.js', names && SEA_UNIFORMS.length === 24)
    const sinTerms = (glsl.match(/sin\(f\)/g) || []).length
    const cosTerms = (glsl.match(/cos\(f\)/g) || []).length
    ok('GLSL is fully unrolled: 4 sin + 4 cos terms (SwiftShader-safe, #3134)', sinTerms === 4 && cosTerms === 4)
    ok('GLSL has no array constructors (GLSL ES 1.00)', !/vec[234]\[\d/.test(glsl))

    const table = stormSea(7, 2)
    const su = seaUniforms(table)
    let bridge = true
    for (let i = 0; i < 4; i++) {
        const w = table[i]
        if (su[`uDir${i}`][0] !== w.dx || su[`uDir${i}`][1] !== w.dz) bridge = false
        if (su[`uA${i}`] !== w.amp || su[`uQ${i}`] !== w.qa) bridge = false
        if (su[`uK${i}`] !== w.k || su[`uO${i}`] !== w.om || su[`uPh${i}`] !== w.phase) bridge = false
    }
    ok('seaUniforms maps a live storm table into the uniforms exactly', bridge)
    const omOk = stormSea(1, 1).every((w) => Math.abs(w.om - omega(w.len)) < 1e-12)
    ok('every storm wave obeys deep-water dispersion ω=√(gk)', omOk)

    const artSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    const artJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    ok('the shell pushes the LIVE seas + front into the shader every frame (pushSea)', artSrc.includes('pushSea(sea.mat, gs)') && artJs.includes("seaUniforms(gs.seaCur)") && artJs.includes("seaUniforms(gs.seaTarget, 'B')") && artJs.includes('frontUniforms(gs.front)'))
    // #10049 scout r6 — the look-page land law on the headlands: deep green
    // bodies, rock-grey ridge rock, bright sand waterline, the fine-ridge
    // gain that makes the skyline read as crags, and the land fog scale that
    // lets the palette survive the horizon (source pins — the strings ARE the
    // contract).
    ok('#10049: the headlands carry the look-page land law',
        artJs.includes('const LAND_FOG_SCALE = 0.62') &&
        artJs.includes("'#include <fog_fragment>'") &&
        artJs.includes("mat.customProgramCacheKey = () => 'tidal-land-fog'") &&
        artJs.includes('const C_VEG = new THREE.Color(0x1e4634)') &&
        artJs.includes('const C_ROCK = new THREE.Color(0x5f6a61)') &&
        artJs.includes('const C_SAND = new THREE.Color(0xe4cf9a)') &&
        artJs.includes('+ 0.10 * rf * rad *'),
        'palette + land fog + fine-ridge gain')
}

// 10. restart: a fresh game after a finished one starts clean
{
    const gs = makeGame(7)
    run(gs, 240)
    const gs2 = makeGame(7)
    ok('restart returns a fresh tick-0 race', gs.done && gs2.tick === 0 && !gs2.done && stateHash(gs) !== stateHash(gs2))
}

// 11. SUNNY is frozen heritage: the rung-1 bay never moves
{
    const gs = makeGame(7)
    const sunny = sunnySea()
    let stable = true
    for (let t = 0; t < 60 * 80 && !gs.done; t++) { step(gs, autoPad(gs)); if (!ampEq(gs.seaCur, sunny, 1e-12)) stable = false }
    ok('sunny sea ≡ WAVES table, every tick of the race', stable && ampEq(gs.seaCur, sunny, 1e-12))
    ok('sunny race never schedules lightning', gs.flash === 0)
}

// 12. STORM BAY: table value, per-lap re-roll through a converging blend
{
    const gs = makeGame(7, 'storm')
    ok('storm starts on stormSea(seed, lap 1)', ampEq(gs.seaCur, stormSea(7, 1)))
    ok('storm swell towers over sunny (main amp > sunny)', gs.seaCur[0].amp > sunnySea()[0].amp)
    const shape = stormSea(7, 1)
    const unit = shape.every((w) => Math.abs(Math.hypot(w.dx, w.dz) - 1) < 1e-9)
    const boundedAmp = shape.every((w) => w.amp > 0.15 && w.amp < 2.4)
    let qk = 0; for (const w of shape) qk += w.qa * w.k
    ok('storm waves: unit dirs, sane amps, no crest overhang (ΣQ·k ≤ 0.55)', unit && boundedAmp && qk <= 0.5501)
    ok('storm tables are seeded-pure: same seed+lap ⇒ same sea', ampEq(stormSea(9, 3), stormSea(9, 3)))
    ok('lap tables actually differ (the swell changes lap to lap)', !ampEq(stormSea(9, 1), stormSea(9, 3)))

    // race: after the lap-2 swell event, the target is lap 2's sea and the
    // live blend converges onto it within the blend window
    const g2 = makeGame(7, 'storm')
    let sawSwell = false
    let swells = 0
    for (let t = 0; t < 60 * 240 && !g2.done; t++) {
        step(g2, autoPad(g2))
        if (g2.events.some((e) => e.type === 'swell')) { sawSwell = true; swells++; if (swells === 1) {
            ok('swell shift lands the lap-2 sea on the target', ampEq(g2.seaTarget, stormSea(7, 2)))
        } }
    }
    ok('the storm re-rolls the swell mid-race', sawSwell && swells === 2) // laps 2 and 3
    ok('the live sea converges onto the re-rolled target', ampEq(g2.seaCur, g2.seaTarget, 1e-3))
}

// 13. lightning: storm-owned, seeded, visible; never on sunny
{
    const gs = makeGame(7, 'storm')
    let flashes = 0, sawLit = false
    for (let t = 0; t < 60 * 120 && !gs.done; t++) {
        step(gs, autoPad(gs))
        if (gs.events.some((e) => e.type === 'flash')) { flashes++; sawLit = gs.flash > 0.9 }
    }
    ok('the storm lightens (≥1 sim-scheduled flash per 2 min)', flashes >= 1 && sawLit)
    const gs2 = makeGame(7)
    let sunFlash = 0
    for (let t = 0; t < 60 * 80 && !gs2.done; t++) { step(gs2, autoPad(gs2)); if (gs2.events.some((e) => e.type === 'flash')) sunFlash++ }
    ok('sunny skies stay dry — zero lightning', sunFlash === 0)
}

// 14. the field behaves like water: bounded, continuous, wets. (Step small
//     and threshold loose enough for Gerstner crest-compression; a broken
//     field — NaN, blowup, flatline — still trips it.)
{
    let maxH = 0
    let prev = heightAt(-160, 13, 0)
    let smooth = true
    for (let i = 1; i < 4000; i++) {
        const x = -160 + i * 0.08, h = heightAt(x, 13, i * 0.016)
        if (!Number.isFinite(h)) { smooth = false; break }
        maxH = Math.max(maxH, Math.abs(h))
        if (Math.abs(h - prev) > 0.5) smooth = false
        prev = h
    }
    ok('sunny surface bounded (<2.5 m) and continuous', maxH < 2.5 && smooth)
    const sea = stormSea(7, 3)
    let maxS = 0, smoothS = true, prevS = heightAt(-160, 13, 0, sea)
    for (let i = 1; i < 4000; i++) {
        const x = -160 + i * 0.08, h = heightAt(x, 13, i * 0.016, sea)
        if (!Number.isFinite(h)) { smoothS = false; break }
        maxS = Math.max(maxS, Math.abs(h))
        if (Math.abs(h - prevS) > 1.1) smoothS = false // stormier, but still continuous
        prevS = h
    }
    ok('storm surface bounded (<4.2 m) and continuous', maxS < 4.2 && smoothS)
}

// 15. RUNG 3 — the squall front: it travels, it judges nothing but the sea,
//     it completes inside a lap, CPU and shader evaluate the SAME mix.
{
    const gs = makeGame(7, 'storm')
    ok('sunny never raises a front', gs.front === null)
    let sawFront = false, frontT0 = -1, doneT = -1, spatialOk = false, exact = true, seaSnap = false
    let fdN = 0, fdCoincident = true
    for (let t = 0; t < 60 * 240 && !gs.done; t++) {
        step(gs, autoPad(gs))
        // #7017: every frontDone IS the swap tick — the front is gone and the
        // live sea is the new table, byte-exact. (A front force-completed by
        // the next lap's re-roll, sim.js:930, emits nothing — "never two
        // fronts" — so this counts fronts-that-crossed, not fronts-raised.)
        if (gs.events.some((e) => e.type === 'frontDone')) {
            fdN++
            if (gs.front || !gs.seaCur.every((w, i) => w.amp === gs.seaTarget[i].amp && w.phase === gs.seaTarget[i].phase)) fdCoincident = false
        }
        if (gs.front && !sawFront) { sawFront = true; frontT0 = gs.t }
        if (gs.front && gs.front.prog > 40 && !spatialOk) {
            spatialOk = true
            const f = gs.front
            const sB = Math.max(-f.h + 2, Math.min(f.h, f.prog - f.h - 0.6 * f.band))
            const sA = Math.max(-f.h, Math.min(f.h - 2, f.prog - f.h + 0.6 * f.band))
            const b = { x: f.dx * sB, z: f.dz * sB }, a2 = { x: f.dx * sA, z: f.dz * sA }
            if (frontW(b.x, b.z, f) !== 1 || frontW(a2.x, a2.z, f) !== 0) exact = false
            if (Math.abs(mixHeight(b.x, b.z, gs.t, gs.seaCur, gs.seaTarget, frontW(b.x, b.z, f)) - heightAt(b.x, b.z, gs.t, gs.seaTarget)) > 1e-12) exact = false
            if (Math.abs(mixHeight(a2.x, a2.z, gs.t, gs.seaCur, gs.seaTarget, frontW(a2.x, a2.z, f)) - heightAt(a2.x, a2.z, gs.t, gs.seaCur)) > 1e-12) exact = false
        }
        if (sawFront && doneT < 0 && !gs.front) {
            doneT = gs.t
            seaSnap = gs.seaCur.every((w, i) => w.amp === gs.seaTarget[i].amp && w.phase === gs.seaTarget[i].phase)
        }
    }
    ok('the storm raises a squall front on the lap-2 re-roll', sawFront)
    ok('behind the front rides the NEW sea, ahead the OLD — exact', spatialOk && exact)
    ok('the front crosses inside ~12 s and the new sea takes over', doneT > 0 && doneT - frontT0 < 12 && seaSnap)
    ok('front speed is the tuned squall pace', FRONT_SPEED === 26)
    ok('state carries the rung-3 field (frontPct)', 'frontPct' in stateOf(gs))
    // #7017: the passage is HEARD — drainEvents answers frontDone with the
    // receding voice + the closing pop line (source-pin, the #6992 shape).
    ok('frontDone speaks every passage — fires on the swap tick, never silent, never stray', fdN > 0 && fdCoincident)
    const fdSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('frontDone has a consumer — receding sweep + closing pop (#7017)', fdSrc.includes("e.type === 'frontDone'") && fdSrc.includes('sfx.frontClear()') && fdSrc.includes('frontClear: () => audioController.playSweep(210, 90') && fdSrc.includes('SQUALL PASSED — THE NEW SEA'))

    // sunny race: gs.front stays null for every tick
    const sun = makeGame(7)
    let sunnyFront = false
    for (let t = 0; t < 60 * 80 && !sun.done; t++) { step(sun, autoPad(sun)); if (sun.front) sunnyFront = true }
    ok('SUNNY BAY never raises a front mid-race', !sunnyFront)

    // determinism ACROSS a front: identical replays through lap-2 weather
    const r1 = makeGame(11, 'storm'), r2 = makeGame(11, 'storm')
    for (let t = 0; t < 60 * 45; t++) { step(r1, autoPad(r1)); step(r2, autoPad(r2)) }
    ok('storm replays match through the squall (hash)', stateHash(r1) === stateHash(r2))
}

// 15c. #3323 — the band BEATS: per-wave equal-power cross-fade. Gains conserve
//      wave energy (ga² + gb² ≡ 1); the mix is the documented per-slot sum
//      (gains scale TERMS before the sum, never the evaluated tables); mixVy is
//      its exact time-derivative; band edges stay byte-exact tables on every
//      path; and the physics that was IMPOSSIBLE under the old convex blend —
//      inside the band the surface stacks above BOTH swells (beat crests) and
//      sinks below BOTH (glassy counter-phase patches). Mutant `beats`
//      (gains flatten to 1−w / w) must turn the energy and both beat pins red.
{
    let ep = true, mono = true, prevGa = 2, prevGb = -1
    for (let w = 0; w <= 1.0001; w += 0.05) {
        const { ga, gb } = frontGains(w)
        if (Math.abs(ga * ga + gb * gb - 1) > 1e-9) ep = false
        if (ga > prevGa + 1e-12 || gb < prevGb - 1e-12) mono = false
        prevGa = ga; prevGb = gb
    }
    ok('cross-fade gains conserve wave energy (ga²+gb²≡1) at every w', ep)
    ok('cross-fade is monotone — outgoing fades out, incoming grows in', mono)

    const A = sunnySea(), B = stormSea(7, 2)
    let formula = true
    for (const w of [0.2, 0.5, 0.8]) {
        const { ga, gb } = frontGains(w)
        for (let x = -120; x <= 120; x += 7.3) {
            for (let z = -70; z <= 70; z += 5.1) {
                let y = 0
                for (let i = 0; i < 4; i++) {
                    const u = A[i], v = B[i]
                    y += u.amp * Math.sin(u.k * (u.dx * x + u.dz * z) - u.om * 2.5 + u.phase) * ga
                    y += v.amp * Math.sin(v.k * (v.dx * x + v.dz * z) - v.om * 2.5 + v.phase) * gb
                }
                if (Math.abs(mixHeight(x, z, 2.5, A, B, w) - y) > 1e-12) formula = false
            }
        }
    }
    ok('mixHeight is the per-slot sum — gains scale terms, never evaluated tables', formula)

    let deriv = true
    for (const w of [0.3, 0.5, 0.7]) {
        for (const [x, z] of [[-60, 20], [15, -45], [80, 60]]) {
            const e = 1e-4
            const dh = (mixHeight(x, z, 2 + e, A, B, w) - mixHeight(x, z, 2 - e, A, B, w)) / (2 * e)
            if (Math.abs(mixVy(x, z, 2, A, B, w) - dh) > 1e-4 * (1 + Math.abs(dh))) deriv = false
        }
    }
    ok('mixVy is the exact d/dt of the cross-faded surface (drawn ≡ ridden velocity)', deriv)

    const edgeY = Math.abs(mixHeight(12, -30, 3.1, A, B, 0) - heightAt(12, -30, 3.1, A)) +
        Math.abs(mixHeight(12, -30, 3.1, A, B, 1) - heightAt(12, -30, 3.1, B))
    const edgeV = Math.abs(mixVy(12, -30, 3.1, A, B, 0) - surfaceVy(12, -30, 3.1, A)) +
        Math.abs(mixVy(12, -30, 3.1, A, B, 1) - surfaceVy(12, -30, 3.1, B))
    const wm0 = mixWater(12, -30, 3.1, A, B, 0), wm1 = mixWater(12, -30, 3.1, A, B, 1)
    const wv0 = waterHeight(12, -30, 3.1, A), wv1 = waterHeight(12, -30, 3.1, B)
    const edgeW = Math.abs(wm0.y - wv0.y) + Math.abs(wm0.dx - wv0.dx) + Math.abs(wm0.dz - wv0.dz) +
        Math.abs(wm1.y - wv1.y) + Math.abs(wm1.dx - wv1.dx) + Math.abs(wm1.dz - wv1.dz)
    ok('band edges byte-exact tables for height, vy and water (both sides)', edgeY === 0 && edgeV === 0 && edgeW === 0)

    // the beat itself, on the LIVE front: sweep the band every half-second
    // while it crosses; track how far the surface escapes the [min,max] box of
    // the two tables. A convex blend keeps both margins ≤ 0 forever.
    const gs = makeGame(7, 'storm')
    let sawMid = false, stack = -9, glass = 9, nBeat = 0
    for (let t = 0; t < 60 * 240 && !gs.done; t++) {
        step(gs, autoPad(gs))
        const f = gs.front
        if (!f || f.prog < 20 || f.prog > f.h || t % 15 !== 0) continue
        sawMid = true
        const lx = -f.dz, lz = f.dx
        for (let s = -f.h + 2; s < f.h - 2; s += 1.8) {
            for (let l = -80; l <= 80; l += 6) {
                const x = f.dx * s + lx * l, z = f.dz * s + lz * l
                const w = frontW(x, z, f)
                if (w < 0.15 || w > 0.85) continue
                const hA = heightAt(x, z, gs.t, gs.seaCur), hB = heightAt(x, z, gs.t, gs.seaTarget)
                const h = mixHeight(x, z, gs.t, gs.seaCur, gs.seaTarget, w)
                nBeat++
                if (h - Math.max(hA, hB) > stack) stack = h - Math.max(hA, hB)
                if (h - Math.min(hA, hB) < glass) glass = h - Math.min(hA, hB)
            }
        }
    }
    ok('the band stacks beat crests ABOVE both swells (convex mix cannot)', sawMid && stack > 0.05)
    ok('the band carries glassy patches BELOW both swells (counter-phase)', sawMid && glass < -0.05)
    ok('the beat sweep sampled the live band (thousands of points)', nBeat > 5000)

    // #3329 — the crest-emphasis cue the shader rides (mixBeat): the CPU twin
    // of the GLSL `beat` out-param. Rules: exact zero outside the band (and so
    // on every sunny frame — fronts only live in STORM BAY), never negative,
    // identical to the stacked excess the sweep above measures, and LIVE crest
    // coverage: the cue must actually light meaningful crest lines, not noise.
    let cueZero = true, cueNeg = false
    for (const w of [-1, 0, 1, 2]) {
        for (const [x, z] of [[-60, 20], [15, -45], [80, 60]]) {
            if (mixBeat(x, z, 2.5, A, B, w) !== 0) cueZero = false
        }
    }
    ok('the beat cue is exact 0 outside the band (edges + sunny untouched)', cueZero)
    let cueId = true
    for (const w of [0.2, 0.45, 0.7, 0.9]) {
        for (let x = -120; x <= 120; x += 9.7) {
            for (let z = -70; z <= 70; z += 6.3) {
                const bt = mixBeat(x, z, 1.7, A, B, w)
                if (bt < 0) cueNeg = true
                const want = Math.max(0, mixHeight(x, z, 1.7, A, B, w) - Math.max(heightAt(x, z, 1.7, A), heightAt(x, z, 1.7, B)))
                if (Math.abs(bt - want) > 1e-12) cueId = false
            }
        }
    }
    ok('the beat cue never dips negative', !cueNeg)
    ok('mixBeat ≡ mixHeight − max(hA,hB) clamped (the stacked excess, exactly)', cueId)
    {
        const g3 = makeGame(7, 'storm')
        let cueMax = 0, cueN = 0, cueLit = 0, cueSaw = false
        for (let t = 0; t < 60 * 240 && !g3.done; t++) {
            step(g3, autoPad(g3))
            const f = g3.front
            if (!f || f.prog < 20 || f.prog > f.h || t % 30 !== 0) continue
            cueSaw = true
            const lx = -f.dz, lz = f.dx
            for (let s = -f.h + 2; s < f.h - 2; s += 1.8) {
                for (let l = -80; l <= 80; l += 6) {
                    const x = f.dx * s + lx * l, z = f.dz * s + lz * l
                    const w = frontW(x, z, f)
                    if (w < 0.15 || w > 0.85) continue
                    cueN++
                    const bt = mixBeat(x, z, g3.t, g3.seaCur, g3.seaTarget, w)
                    if (bt > cueMax) cueMax = bt
                    if (bt > 0.15) cueLit++
                }
            }
        }
        ok('the cue lights real crest lines on the live band (max > 0.5 m)', cueSaw && cueMax > 0.5)
        // slice 4 re-pin: the sea-pushes-back laws shift lap timing, which
        // shifts WHEN the storm sea re-rolls under the sampled band — seed 7's
        // coverage moved 14.6% → 16.2% (measured 3.2–16.2% across four storm
        // seeds). The water law is untouched (mixBeat pins above); the band
        // keeps its meaning — a crest LINE, never a sheet (a sheet reads 60%+).
        ok('constructive crest coverage stays line-like (1–20% of the band)', cueSaw && cueLit / cueN > 0.01 && cueLit / cueN < 0.2)
    }
}

// 16. RUNG 3 — GLSL twin + bridge for the two-slot front shader
{
    const glsl = seaGLSLFront()
    let names = true
    for (const n of [...SEA_UNIFORMS, ...SEA_UNIFORMS_B, ...FRONT_UNIFORMS]) if (!glsl.includes(n)) names = false
    ok('front GLSL declares both slot sets + the front uniforms (48+4 names)', names && SEA_UNIFORMS_B.length === 24 && FRONT_UNIFORMS.length === 4)
    ok('front GLSL carries clamp+smoothstep and the equal-power slot gains (the CPU twin)', glsl.includes('clamp(') && glsl.includes('3.0 - 2.0 * t')
        && glsl.includes('sqrt(1.0 - w)') && glsl.includes('sqrt(w)')
        && (glsl.match(/h \+= uA\d+ \* s \* wa/g) || []).length === 4 && (glsl.match(/h \+= uA\d+B \* s \* wb/g) || []).length === 4
        && (glsl.match(/cos\(f\) \* wa/g) || []).length === 4 && (glsl.match(/cos\(f\) \* wb/g) || []).length === 4
        && !glsl.includes('mix(hA'))
    const sinTerms = (glsl.match(/sin\(f\)/g) || []).length
    ok('front GLSL is fully unrolled for BOTH tables (8 sin terms, SwiftShader-safe)', sinTerms === 8)
    ok('front GLSL has no array constructors (GLSL ES 1.00)', !/vec[234]\[\d/.test(glsl))
    // #3329 — the beat out-param is wired: per-table accumulators summing the
    // SAME sin values, and the emitted quantity is the clamped stacked excess
    // (CPU twin mixBeat). Edges fall out exact: w=0 ⇒ h == hA, w=1 ⇒ h == hB.
    ok('front GLSL emits the beat cue (per-table sums + clamped stacked excess)', (glsl.match(/hA \+= uA\d+ \* s/g) || []).length === 4
        && (glsl.match(/hB \+= uA\d+B \* s/g) || []).length === 4
        && glsl.includes('beat = clamp(h - max(hA, hB), 0.0, 10.0)')
        && glsl.includes('out vec2 disp, out float beat'))

    const gs = makeGame(7, 'storm')
    for (let t = 0; t < 60 * 40 && !gs.front && !gs.done; t++) step(gs, autoPad(gs)) // catch the live front
    const fu = frontUniforms(gs.front)
    const bridgeOk = gs.front
        ? (fu.uFN[0] === gs.front.dx && fu.uFN[1] === gs.front.dz && fu.uFP === gs.front.prog && fu.uFH === gs.front.h && fu.uFW === gs.front.band)
        : (fu.uFP === -1e4 && fu.uFW === 1)
    ok('frontUniforms maps the live front (or its parked state) exactly', bridgeOk)
    const suB = seaUniforms(gs.seaTarget, 'B')
    let bOk = true
    for (let i = 0; i < 4; i++) {
        const w = gs.seaTarget[i]
        if (suB[`uDir${i}B`][0] !== w.dx || suB[`uA${i}B`] !== w.amp || suB[`uQ${i}B`] !== w.qa) bOk = false
    }
    ok('the incoming table lands in the B slots exactly', bOk)
}

// 17. RUNG 3 — the air pays: airbonus events are exact, bare air banks nothing
{
    const gs = makeGame(7, 'storm')
    const ev = run(gs, 240)
    const bonuses = ev.filter((e) => e.type === 'airbonus')
    ok('landed tricks bank an air-time bonus', bonuses.length > 0)
    ok('every bonus equals min(100, round(airT×50))', bonuses.every((e) => e.pts === Math.min(100, Math.round(e.airT * 50)) && e.pts > 0))
    ok('bonus is capped at +100', bonuses.every((e) => e.pts <= 100))
    const tricks = ev.filter((e) => e.type === 'trick' || e.type === 'barrel').length
    ok('one bonus per trick (one trick per air)', bonuses.length <= tricks)

    // bare air — no A, no lock — banks nothing
    const g2 = makeGame(7, 'storm')
    let sawAir = false, bareBonus = 0
    for (let t = 0; t < 60 * 240 && !g2.done; t++) {
        step(g2, { throttle: 1, steer: 0, brake: false, a: false, b: false })
        if (g2.events.some((e) => e.type === 'air')) sawAir = true
        if (g2.events.some((e) => e.type === 'airbonus')) bareBonus++
    }
    ok('a bare air banks nothing (no spin, no bonus)', sawAir && bareBonus === 0)
}

// 18. RAIN (#3191, weather law #3348) — the squall is the weather OF THE SEA
// you ride: outgoing and incoming storm-ness cross-faded by the same frontW the
// sea mix rides, so a storm→storm re-roll never snaps the bay dry. It bites
// speed, walks the hull downwind, dims the gates, and announces itself. Sunny
// is and stays dry.
{
    const sun = makeGame(7)
    let sunnyDry = true, sunnyRainEvt = 0
    for (let t = 0; t < 600; t++) {
        step(sun, autoPad(sun))
        if (rainAt(sun, sun.crafts[0].x, sun.crafts[0].z) !== 0) sunnyDry = false
        if (sun.events.some((e) => e.type === 'rain')) sunnyRainEvt++
    }
    ok('SUNNY never rains — field, state and events all agree', sunnyDry && stateOf(sun).rain === 0 && sunnyRainEvt === 0)

    const st = makeGame(7, 'storm')
    step(st, autoPad(st))
    ok('deep STORM (no front up) rains everywhere', rainAt(st, 0, 0) === 1 && rainAt(st, 40, -20) === 1)
    ok('state reports the hull rain (finite, above zero)', Number.isFinite(stateOf(st).rain) && stateOf(st).rain > 0)

    const st2 = makeGame(7, 'storm')
    // The front spawns on the hero's lap-1 re-roll (WR64's signature), so WHEN
    // it crosses is law-dependent — wait for the crossing event itself, not a
    // wall-clock window calibrated to one law's lap timing (#6168 floor rung).
    let bothWet = null
    for (let t = 0; t < 60 * 60 && bothWet === null; t++) {
        step(st2, autoPad(st2))
        const fr = st2.front
        if (fr && fr.prog >= fr.band) {
            bothWet = rainAt(st2, -fr.dx * fr.h, -fr.dz * fr.h) === 1
                && rainAt(st2, fr.dx * fr.h, fr.dz * fr.h) === 1
        }
    }
    ok('mid-race rain is the weather of the SEA — storm→storm stays wet BOTH sides of the front (#3348)', bothWet === true)
    ok('the GO snap is dead: hull rain never leaves the storm across a re-roll (#3348)', (() => {
        const g = makeGame(7, 'storm')
        let wet = true, sawFront = false, minRain = 1
        for (let t = 0; t < 60 * 120 && !g.done; t++) {
            step(g, autoPad(g))
            if (g.front) { sawFront = true; minRain = Math.min(minRain, rainAt(g, g.crafts[0].x, g.crafts[0].z)) }
            if (rainAt(g, g.crafts[0].x, g.crafts[0].z) < 0.99) wet = false
        }
        return sawFront && wet && minRain === 1
    })())
    ok('a weather flip rides the FRONT, not the stage flag (#3348 mechanism)', (() => {
        const g = makeGame(7, 'storm')
        g.front = { dx: 1, dz: 0, h: 100, prog: 100, band: 34 } // deterministic mid-sweep
        g.seaWas = 'sunny' // front carries the storm IN
        const ahead = rainAt(g, 100, 0) // d=200, ahead of the band: old (sunny) weather holds
        const behind = rainAt(g, -100, 0) // d=0, fully behind: new storm has arrived
        g.seaWas = 'storm'; g.stage = 'sunny' // front carries the storm OUT
        const clearBehind = rainAt(g, -100, 0) // clearing has passed here → dry
        const stillRaining = rainAt(g, 100, 0) // ahead: old storm holds
        return ahead === 0 && behind === 1 && clearBehind === 0 && stillRaining === 1
    })())
    ok('seaWas books the outgoing table (makeGame seeds it)', makeGame(7, 'storm').seaWas === 'storm' && makeGame(7).seaWas === 'sunny')

    // drift isolation: throttle 0, speed 0 — only the wind can move the hull
    const wet = makeGame(7, 'storm')
    const c0 = wet.crafts[0]
    const x0 = c0.x, z0 = c0.z
    const wnd = windAt(wet)
    let bumped = false
    for (let t = 0; t < 90; t++) {
        step(wet, { throttle: 0, steer: 0, brake: false, a: false, b: false })
        if (wet.events.some((e) => e.type === 'bump')) bumped = true
    }
    const ddx = c0.x - x0, ddz = c0.z - z0
    const dl = Math.hypot(ddx, ddz)
    ok('the crosswind WALKS a stationary hull in the squall', !bumped && dl > 0.4 && dl < 4)
    ok('drift points along the wind, not somewhere random', dl > 0 && (ddx * wnd.x + ddz * wnd.z) / dl > 0.999)

    const dry = makeGame(7)
    const k0 = dry.crafts[0]
    const dx0 = k0.x, dz0 = k0.z
    for (let t = 0; t < 90; t++) step(dry, { throttle: 0, steer: 0, brake: false, a: false, b: false })
    ok('dry water never shoves (exact zero)', k0.x === dx0 && k0.z === dz0)

    // the bite: wet terminal speed sits 5-15 % under dry; gusts vary, the law does not
    const vtDry = Math.sqrt(THRUST / DRAG), vtWet = Math.sqrt(THRUST / (DRAG + RAIN_DRAG))
    ok('rain drag bites top speed 5-15 %', vtWet / vtDry < 0.95 && vtWet / vtDry > 0.85)
    ok('push is a shove, not a gale (1-2.5 m/s at full rain)', RAIN_PUSH >= 1 && RAIN_PUSH <= 2.5)
    ok('gate-dim ceiling: aggressive but never invisible', RAIN_VIS > 0.5 && RAIN_VIS < 0.9)

    // band-edge events (#3348 rewrite): the squall takes Kai once at the start
    // and HOLDS — a lap re-roll must never announce OFF on the hull.
    const race = makeGame(7, 'storm')
    let onN = 0, offN = 0
    for (let t = 0; t < 60 * 240 && !race.done; t++) {
        step(race, autoPad(race))
        for (const e of race.events) if (e.type === 'rain') { if (e.on) onN++; else offN++ }
    }
    ok('the squall announces itself once and never lets Kai go mid-storm (#3348)', onN >= 1 && offN === 0)

    // DRAWN = RIDDEN: the shell dims gates by the rain at EACH gate and rates
    // its drops by the rain at Kai's hull (#3191)
    const jsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    const artJs2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    ok('gates dim toward storm fog by rain at THEIR point', jsx.includes('buoyDim(b, RAIN_VIS * rainAt(gs, g0.x, g0.z))') && artJs2.includes('lerp(BUOY_DIM_COL'))
    ok('drop density follows the rain at MY hull (Kai offline, my ski online #3220)', jsx.includes('rainAt(gs, gs.crafts[mySeat()].x, gs.crafts[mySeat()].z)') && jsx.includes('rainVis > 0.3'))
    ok('the crossing gets a wind cue', jsx.includes("e.type === 'rain'") && jsx.includes('sfx.rain(e.on)'))
    ok('the sky rides the same front-pass weather as the hull (#3348 uSky gate)', jsx.includes('const wantStorm = rainAt(gs, gs.crafts[mySeat()].x, gs.crafts[mySeat()].z)') && !jsx.includes('const wantStorm = gs.stage'))
    // #4125: STORM BAY's ceiling must keep readable cloud structure — the single
    // sine-band over a near-black gradient read as an unrendered void at eye level.
    ok('#4125 storm ceiling keeps clod octaves + horizon glow, void band gone',
        artJs2.includes('stormC *= mix(1.0, cover') && artJs2.includes('glow') &&
        !artJs2.includes('0.72 + 0.28 * band'))
}

// #5558 art pass: a bare PointsMaterial has no map, and a map-less point
// rasterises as an axis-aligned SQUARE sprite — STORM BAY's sky filled with
// white confetti. The drop now bakes a thin vertical needle from the pinned
// RAIN_STREAK_STOPS profile (same pure-data rule as #4569's SPRAY_LOBES), so
// the profile is pinned here off-DOM: alpha-0 ends, one bright core at the
// middle, rise then fall — plus the needle collapse and the pooled single-draw
// wiring (still one Points draw, depthWrite off, no Math.random in the bake).
{
    const artJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    const { RAIN_STREAK_STOPS } = await import('../src/games/TidalRush/art.js')
    ok('#5558 rain streak profile: alpha-0 ends, exactly one bright core at 0.5',
        RAIN_STREAK_STOPS.length >= 3 &&
        RAIN_STREAK_STOPS[0][0] === 0 && RAIN_STREAK_STOPS[0][1] === 0 &&
        RAIN_STREAK_STOPS[RAIN_STREAK_STOPS.length - 1][0] === 1 && RAIN_STREAK_STOPS[RAIN_STREAK_STOPS.length - 1][1] === 0 &&
        RAIN_STREAK_STOPS.some(([p, a]) => p === 0.5 && a >= 0.8) &&
        RAIN_STREAK_STOPS.filter(([, a]) => a >= 0.8).length === 1)
    ok('#5558 streak rises then falls (needle silhouette, not a band)',
        (() => {
            const a = [...RAIN_STREAK_STOPS].sort((x, y) => x[0] - y[0])
            for (let i = 1; i < a.length; i++) {
                if (a[i][0] <= 0.5 && a[i][1] < a[i - 1][1]) return false
                if (a[i][0] > 0.5 && a[i][1] > a[i - 1][1]) return false
            }
            return true
        })())
    ok('#5558 the drop bakes as a needle: horizontal collapse, no Math.random in the bake',
        artJs.includes('g.scale(0.17, 1)') &&
        !/Math\.random/.test(artJs.match(/const rainSprite = \(\)[\s\S]*?\n\}/)[0]))
    ok('#5558 still one pooled Points draw with depthWrite off',
        artJs.includes('map: rainSprite()') && /new THREE\.PointsMaterial\(\{[^}]*depthWrite: false/.test(artJs))
}

// --- HUD chrome clearance (#3389): the score column must never sit under chrome ----
// Every shared pill positions with calc(x + var(--sat/sal/sar)); the two HUD columns
// compose the SAME vars, so a notched phone pushes pills and HUD down together.
// At inset 0 (desktop, CI ?lite=1) the calc collapses to the old pixel values —
// the layout is unchanged exactly where the old one was already clear.
{
    const jsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    const scoreCol = jsx.match(/<div className="absolute bg-black\/45[^>]*style=\{\{\s*top: '([^']+)', left: '([^']+)'/)
    const speedCol = jsx.match(/<div className="absolute text-right[^>]*style=\{\{\s*top: '([^']+)', right: '([^']+)'/)
    ok('score column rides the safe-area insets (top+left)', !!scoreCol && scoreCol[1] === 'calc(5.25rem + var(--sat, 0px))' && scoreCol[2] === 'calc(0.75rem + var(--sal, 0px))')
    ok('speed/rank/clock column rides the safe-area insets (top+right)', !!speedCol && speedCol[1] === 'calc(5.25rem + var(--sat, 0px))' && speedCol[2] === 'calc(0.75rem + var(--sar, 0px))')
    ok('no raw top-[4.75rem] offset survives (the #3389 bug shape)', !jsx.includes('top-[4.75rem]'))
    // The 8px law (#3365) at inset 0: FEEDBACK bottoms at 2.75rem + 29px = 73px;
    // 5.25rem = 84px → 11px constant clearance, at every inset (chrome and HUD share --sat).
    ok('inset-0 clearance beats the #3365 8px law (84 − 73 = 11)', 84 - (44 + 29) >= 8)
    // The chrome side of the law: these are the pills the columns must clear. If
    // chrome moves its anchor, the pins above must be re-derived, not silently stale.
    const chromeJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/components/GameChrome.jsx'), 'utf8')
    ok('chrome anchor truth: ARCADE + FEEDBACK pills inset with --sat', chromeJs.includes("top: 'calc(0.75rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))'") && chromeJs.includes("top: 'calc(2.75rem + var(--sat, 0px))'"))
}

// --- #3395 notch tail: centre band, room chip, LINK PADS phone pill -------------
// Measured on the audit: at sat 59 the chrome pills descend to y71 while the raw
// top-2 banner stayed at y8 (in the notch hardware zone); the room chip (raw
// top-16) lands on the descending bay label; the PADS pill shared PAUSE's exact
// anchor (52x25px overlap at 390w); and the waiting card (x19-301, y75-493 at
// 320w) covered BOTH race HUD columns. All four now law'd here.
{
    const jsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    const linkJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/components/LinkPads.jsx'), 'utf8')
    // #8775: the top inset is now a template — while the pad's type chip is
    // docked in this band (#7019 law, tall landscape bar) the band yields one
    // chip-height (0.5 → 2.75rem) so the bay label never sits under the chip.
    // The pin keeps the inset composition AND the two branch constants.
    // #9346: the band carries the DOM-ref hooks the couch seam audit writes
    // (data-hud="mid"); the pin keeps the inset composition AND the two
    // branch constants, hooks and all.
    const centre = jsx.match(/<div ref=\{setHud\('mid'\)\} data-hud="mid" className="absolute flex flex-col items-center text-center" style=\{\{\s*top: `calc\(\$\{chipDocked \? 2\.75 : 0\.5\}rem \+ var\(--sat, 0px\)\)`, left: '([^']+)', right: '([^']+)'/)
    ok('centre bay/gate band composes the insets (top+left+right) and yields the docked chip', !!centre && centre[1] === 'var(--sal, 0px)' && centre[2] === 'var(--sar, 0px)')
    ok('centre band yield reads the chip-dock store (#8775)', jsx.includes('useSyncExternalStore(subscribeChipDocked, getChipDocked)') && jsx.includes("import { subscribeChipDocked, getChipDocked } from '../../components/padTypes'"))
    ok('room chip rides --sat (raw top-16 would land on the descending bay)', jsx.includes("top: 'calc(4rem + var(--sat, 0px))'") && !jsx.includes('top-16'))
    // PAUSE lives fixed at calc(0.75rem + sat) top-right; all three LINK PADS
    // variants stack one row below it (2.75rem) — the house ARCADE→FEEDBACK row.
    ok('PADS never shares PAUSE\'s corner anchor', !/top: 'calc\(0\.75rem \+ var\(--sat, 0px\)\)', right:/.test(linkJs) && (linkJs.match(/top: 'calc\(2\.75rem \+ var\(--sat, 0px\)\)'/g) || []).length === 3)
    ok('waiting collapses to a pill at ≤380px (card is tap-to-expand)', linkJs.includes("matchMedia('(max-width: 380px)')") && linkJs.includes('data-linkpads="pill"') && linkJs.includes('narrow && !expanded'))
    ok('expanded card BACK collapses without dropping the room', linkJs.includes('narrow ? setExpanded(false) : close()'))
}

// --- moorings (#3159): the bay is lived-in --------------------------------------
// Seeded sloops + a bell buoy ride the DRAWN sea inside the bounds. Proof the
// sim stays blind to them: sim.js never mentions the props, and the shell rides
// them on the SAME mixWater/mixHeight/frontW path the gates use.
{
    const { RX, RZ } = await import('../src/games/TidalRush/sim.js')
    const { boatSpots } = await import('../src/games/TidalRush/art.js')
    const simJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    const artJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    const spots = boatSpots(7)
    const jsx2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('a fleet anchors the bay: three sloops + a bell buoy', spots.length === 4 && spots.filter((s) => !s.bell).length === 3 && spots.filter((s) => s.bell).length === 1)
    ok('one course seed, one anchorage (same seed ⇒ same spots)', JSON.stringify(boatSpots(7)) === JSON.stringify(spots) && JSON.stringify(boatSpots(52)) === JSON.stringify(boatSpots(52)))
    ok('the bay changes with the course (other seed ⇒ other spots)', JSON.stringify(boatSpots(52)) !== JSON.stringify(spots))
    ok('props sit INSIDE the gate ellipse — never on the race line', spots.every((s) => (s.x / RX) ** 2 + (s.z / RZ) ** 2 <= 0.85))
    ok('the bell buoy waits where the first gates carry the pack', (() => { const b = spots.find((s) => s.bell); return b && Math.hypot(b.x, b.z) > 20 })())
    ok('the sim never hears of the moorings (decorations cannot touch rules)', !/boatSpots|makeBoat|makeBellBuoy|mooring|scenery/i.test(simJs))
    ok('props ride the SAME sea the gates do (frontW + mixWater/mixHeight)', jsx2.includes('frontW(s.x, s.z, gs.front)') && jsx2.includes('mixWater(s.x, s.z, t, gs.seaCur, gs.seaTarget, wb)'))
    ok('props dim storm-side like the gates (#3191 language)', jsx2.includes('buoyDim(s.g, RAIN_VIS * rainAt(gs, s.x, s.z))'))
    ok('a new seed re-hitches the fleet in the shell', jsx2.includes('gs.course.seed !== moorSeed'))
    ok('the bell rings at the buoy, not on a timer (proximity + cooldown)', jsx2.includes('< 16)') && jsx2.includes('bellCool = 5'))
    ok('masts and bells are original flat-shaded shapes', artJs.includes('export function makeBoat') && artJs.includes('export function makeBellBuoy') && artJs.includes('flatShading: true'))
}

// --- gulls & shallows (#3218): the rung-1 tail moves -------------------------
// A seeded flock wheels over the anchorage and the outer bay carries beach
// caustics. Both are decoration — the sim stays blind — so the proof is the
// same shape as the moorings block: seed determinism, shell wiring, and a
// source pin on the shader terms.
{
    const { RX } = await import('../src/games/TidalRush/sim.js')
    const { gullSpots, makeGull, gullFrame } = await import('../src/games/TidalRush/art.js')
    const artJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    const jsx2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    const simJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    const f7 = gullSpots(7)
    ok('three gulls wheel over the anchorage, seeded by the course', f7.birds.length === 3 && JSON.stringify(gullSpots(7)) === JSON.stringify(f7) && JSON.stringify(gullSpots(52)) !== JSON.stringify(f7))
    ok('the flock keeps its infield — orbit stays clear of the gate ring', [f7, gullSpots(52)].every((f) => Math.hypot(f.cx, f.cz) + Math.max(...f.birds.map((b) => b.r)) < RX * 0.62))
    const gA = makeGull(); const gB = makeGull()
    gullFrame(gA, f7, f7.birds[0], 3.7)
    gullFrame(gB, f7, f7.birds[0], 3.7)
    ok('a bird at clock t sits where the flock says (frame is pure, airborne)', gA.position.equals(gB.position) && gA.position.y > 4)
    ok('the shell flies the flock on the LIVE clock (everything moves)', jsx2.includes('gullFrame(gm, flock, bird, t)'))
    ok('a new course seed re-hitches the flock with the fleet', jsx2.includes('flock = gullSpots(moorSeed)'))
    ok('the sim never sees the birds (decoration cannot touch rules)', !/gull|gullSpots|gullFrame/i.test(simJs))
    ok('gulls are original flat-shaded shapes', artJs.includes('export function makeGull') && artJs.includes('const tip = new THREE.MeshStandardMaterial') && artJs.includes('flatShading: true'))
    // beach caustics: shimmer keyed to the outer bay, storm-swallowed, and the
    // shader divisor must track the mesh span so a resize trips the gate.
    const sizeM = artJs.match(/const SIZE = (\d+)/)
    ok('the shallows shimmer: caustics keyed to distance from the bay mouth', artJs.includes('float shoreK = length(vWorld.xz) /') && artJs.includes('pow(csA * csB, 2.5) * shallow'))
    ok('the caustic ring tracks the mesh span (divisor = SIZE/2)', sizeM !== null && artJs.includes(`/ ${Number(sizeM[1]) / 2}.0`))
    ok('storm water swallows the shimmer', artJs.includes('shallow * (1.0 - uStorm * 0.85)'))
    // #6016 art pass: the sea wears chop. A ripple gradient tilts the fragment
    // normal (fresnel/sun/glitter read structure) and whitecap streaks ride the
    // swell faces. Pure render cue — the ridden table is untouched, so the sim
    // must never hear of it.
    ok('the sea wears chop: ripple gradient tilts the fragment normal', artJs.includes('n = normalize(n + vec3(-rgrad.x, 0.0, -rgrad.y) * ripK);') && artJs.includes('float ripK = 0.14 * clamp(1.0 - length(uCam - vWorld) / 150.0, 0.0, 1.0)'))
    ok('whitecap streaks ride rising swell faces', artJs.includes('float cap = smoothstep(0.60, 0.88, sH)') && artJs.includes('foam = clamp(foam + cap, 0.0, 1.0);'))
    // #6168 scout 2026-12-16: the two laws the new recipe stands on — the
    // wind-stretch that keeps streaks streaks, and the slope term that keeps
    // the storm sea water instead of sheeting it into an ice field.
    ok('whitecaps are wind-stretched streaks, not star stickers', artJs.includes('vec2 sp = vec2(dot(rp, wd) * 0.22, dot(rp, vec2(-wd.y, wd.x)) * 1.5);'))
    ok('the storm sea stays water — slope foam shrinks with weather', artJs.includes('face * mix(0.22 + uStorm * 0.08, 0.10, uStorm)'))
    // #13491 polish pass: the storm whitecap band hugs the crest (1.30→1.80 m)
    // instead of whitening the upper half of every ridge face.
    ok('the storm whitecap hugs the crest, not the whole ridge', artJs.includes('smoothstep(mix(0.95, 1.30, uStorm), mix(1.42, 1.80, uStorm), crestH)'))
    // #9920 scout round (slot c): the play-distance row break. #8470's disease
    // (corduroy rows at chase-cam distance) survived two intensity patches —
    // the tilt kept a 0.45 floor and the streaks a 0.30 floor on one ruler.
    // The break gates the gradient inside the alias floor and wanders the
    // streak axes; both laws are pinned here so the rows cannot return quietly.
    ok('the row break gates the ripple gradient inside the alias floor (#9920)', artJs.includes('rgrad *= rowKill;') && artJs.includes('float rowKill = mix(1.0, mix(0.30, 1.0, hotC), nearK);'))
    ok('the whitecap streaks wander off one ruler (#9920)', artJs.includes('sA += bend * sp.y;') && artJs.includes('(0.40 + 0.60 * hotC)'))
    ok('chop is render-only — the sim still rides the table', !/ripK|rgrad|whitecap/i.test(simJs))
    // the flat 360 lands with air in it: sfx.trick carries a whoosh sweep.
    ok('the flat-360 landing carries a whoosh-in', /trick: \(\) => \{ audioController\.playSweep\(/.test(jsx2))
}

// --- online rooms (#3220): wire semantics, lockstep parity, takeover ----------
{
    const HERE = join(dirname(fileURLToPath(import.meta.url)), '..')
    const jsxNet = readFileSync(join(HERE, 'src/games/TidalRush/index.jsx'), 'utf8')
    const jsxSrc = readFileSync(join(HERE, 'src/utils/lobby.js'), 'utf8')
    const roomSrc = readFileSync(join(HERE, 'src/utils/room.js'), 'utf8')
    const { SEATS, PAD_DELAY, HASH_EVERY, HOLD_MS, toWire, fromWire, assembleSeatPads, createEvidence, EVIDENCE_LIMIT, hex32, podiumRows, podWire, podRows } = await import('../src/games/TidalRush/net.js')
    const { createLockStep } = await import('../src/utils/lockstep.js')

    // --- desync evidence (#3244 item 5): the ring + the copyable block ------
    {
        const ev = createEvidence(8)
        for (let i = 1; i <= 12; i++) { ev.mine(i * 30, 0x1000 + i); ev.peer(i * 30, 0x1000 + i, 1) }
        ok('evidence ring keeps the LAST 8 boundaries, oldest first',
            EVIDENCE_LIMIT === 8 && ev.rows.length === 8 && ev.rows[0].k === 150 && ev.rows[7].k === 360)
        const clean = ev.text('R1CK', 0)
        ok('an honest block reports room, seat, tick columns — and no mismatch',
            clean.includes('room R1CK') && clean.includes('tick') && clean.includes('seat1') && !clean.includes('MISMATCH'))
        ev.markBad(360, 1, 0x1008, 0xdeadbeef)
        const bad = ev.text('R1CK', 0)
        ok('the diverged row names the tick, the culprit seat and BOTH hashes in hex',
            /MISMATCH seat1/.test(bad) && bad.includes(hex32(0x1008)) && bad.includes('DEADBEEF'))
    }

    ok('the room seats three — KAI MAKO TUNDRA', SEATS === 3)
    ok('the wire carries six bits, and full-lock survives it exactly (the BARREL input)',
        JSON.stringify(toWire({ throttle: 1, steer: 0.8, brake: true, a: true, b: true })) === JSON.stringify({ l: false, r: true, u: true, d: true, a: true, s: true })
        && fromWire({ l: true, r: false, u: false, d: false, a: false, s: false }).steer === -1)
    ok('a half-commit quantises (steer 0.4 is not a lean on the wire)',
        fromWire(toWire({ throttle: 1, steer: 0.4, brake: false, a: false, b: false })).steer === 0)
    ok('hull 0 rides its wire bytes, never local analog (the divergence trap)',
        jsxNet.includes('fromWire(mirrors[0].get(k) || toWire({}))') && !/step\(gs, readPad\(\)/.test(jsxNet))
    ok('received pads are stamped by seat and fed to the referee',
        jsxNet.includes('if (mirrors[s]) mirrors[s].set(m.k | 0, m.p)') && jsxNet.includes('ls.gotPad(m.k | 0, m.p, s)'))
    ok('both referee paths stamp the evidence BEFORE the banner (hash + gotHash, #3244)',
        jsxNet.includes('evidence.markBad(k, evidence.mismatchSlot(k), r.mine, r.theirs)')
        && jsxNet.includes('evidence.markBad(m.k | 0, m.s | 0, r.mine, r.theirs)'))
    ok('the freeze screen paints the copyable report; a new race wipes it (#3244 item 5)',
        jsxNet.includes('COPY REPORT') && jsxNet.includes('setNetReport(evidence.text(net.code, mySeat()))')
        && jsxNet.includes('evidence.reset()'))
    ok('the bay pauses offline only — a live room never starves the pad stream',
        jsxNet.includes("screenRef.current === 'play' && !net.racing"))

    // --- human seats in the sim -------------------------------------------------
    const SEED = 0x5eed01
    const NEUTRAL = () => ({ throttle: 0, steer: 0, brake: false, a: false, b: false })
    const soloRun = (humans, late) => {
        const gs = makeGame(SEED, 'sunny')
        gs.crafts.forEach((c, i) => { c.human = humans.includes(i) })
        for (let k = 0; k < 600; k++) {
            const seatPads = humans.includes(1)
                ? { 1: k > 120 ? { throttle: 1, steer: 0, brake: false, a: false, b: false } : NEUTRAL() }
                : {}
            step(gs, { throttle: 1, steer: 0, brake: false, a: false, b: false }, seatPads)
        }
        return gs
    }
    const cpuAll = soloRun([], false)
    const h1a = soloRun([1], true), h1b = soloRun([1], true)
    ok('the human-seat path is deterministic (same seed, same pads, same hash)',
        stateHash(h1a) === stateHash(h1b))
    ok('a seat on empty pads coasts — it never flies itself',
        h1a.crafts[1].progress < cpuAll.crafts[1].progress - 5)
    ok('a human seat skips the autopilot rng draw (streams stay room-wide)',
        h1a.rngS !== cpuAll.rngS && h1a.tick === cpuAll.tick)

    // --- #6788 rung 36: the false-start law ------------------------------------
    // The lights were theater: the reds forced every pad to NO, so a held
    // throttle at GO was identical to a released one — zero input weight at
    // the start of every race in a game whose identity is "the sea pushes
    // back". Now a seat holding raw throttle past JUMP_TH through the reds
    // is marked, and the mark pays the choke at GO through the existing
    // penalty machinery. The law reads synced pad bits only — zero rng draws,
    // so the lockstep stream never moves here. Sampled at tick 100: past GO
    // (tick 84), inside the choke, before gate 0 can judge anyone.
    ok('rung 36: the law constants are the measured shape (JUMP_TH 0.5, JUMP_T 1.1)',
        JUMP_TH === 0.5 && JUMP_T === 1.1)
    const FULL = { throttle: 1, steer: 0, brake: false, a: false, b: false }
    const NONE = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const jumpRun = (arm, padAt, ticks = 100) => {
        const g = makeGame(0x5eed36)
        g.jumpArm = arm
        const seen = []
        for (let k = 0; k < ticks; k++) { step(g, padAt(k), {}); seen.push(...g.events) }
        return { g, seen }
    }
    const jr = jumpRun(true, () => FULL)
    // 0.7 floor: JUMP_T 1.1 minus the ~16 ticks of DT decay between GO (tick
    // 84) and the read at tick 100 — the full law, decayed like every choke.
    ok('rung 36: held throttle through the reds pays the choke at GO',
        jr.g.crafts[0].penalty > 0.7 && jr.seen.some((e) => e.type === 'jump' && e.id === 0),
        `penalty=${jr.g.crafts[0].penalty.toFixed(2)}`)
    const jrClean = jumpRun(true, (k) => (k < 84 ? NONE : FULL))
    ok('rung 36: a clean seat pays nothing — no penalty, no jump event',
        jrClean.g.crafts[0].penalty === 0 && !jrClean.seen.some((e) => e.type === 'jump'))
    ok('rung 36: the choke bites — the jumper is slower off the line than the clean hull',
        jrClean.g.crafts[0].speed > jr.g.crafts[0].speed + 0.5,
        `clean=${jrClean.g.crafts[0].speed.toFixed(2)} jump=${jr.g.crafts[0].speed.toFixed(2)}`)
    const jrGhost = jumpRun(true, (k) => (k < 40 ? FULL : NONE))
    ok('rung 36: the mark survives a release before GO — the jump is paid for',
        jrGhost.g.crafts[0].penalty > 0.7 && jrGhost.seen.some((e) => e.type === 'jump' && e.id === 0))
    const jrDemo = jumpRun(false, () => FULL)
    ok('rung 36: an unarmed gs never marks — the attract demo is not a seat',
        jrDemo.g.crafts[0].penalty === 0 && !jrDemo.seen.some((e) => e.type === 'jump'))
    ok('rung 36: the field is untouched — only seat pads are read, never the autopilots',
        jr.g.crafts.slice(1).every((c) => c.penalty === 0 && !c.jumped)
            && !jr.seen.some((e) => e.type === 'jump' && e.id !== 0))
    {
        // a wire seat's own stamped bytes read the same law (id ≠ 0, human)
        const wg = makeGame(0x5eed36)
        wg.jumpArm = true
        wg.crafts[1].human = true
        const wseen = []
        for (let k = 0; k < 100; k++) { step(wg, NONE, { 1: FULL }); wseen.push(...wg.events) }
        ok('rung 36: a wire seat holding through the reds pays too',
            wg.crafts[1].penalty > 0.7 && wseen.some((e) => e.type === 'jump' && e.id === 1),
            `penalty=${wg.crafts[1].penalty.toFixed(2)}`)
    }
    {
        // determinism: the law adds nothing to the stream the referee hashes
        const jd1 = jumpRun(true, () => FULL, 240)
        const jd2 = jumpRun(true, () => FULL, 240)
        ok('rung 36: identical armed runs stay byte-identical — the law never moves the lockstep stream',
            stateHash(jd1.g) === stateHash(jd2.g))
    }
    {
        // the shell arms the law only where a seat starts a race — one arm
        // site — and the autopilot hooks disarm for their steps (the
        // autopilot is not a seat: it waits for the lights like a polite rider)
        const jsx36 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
        ok('rung 36: startRaceWith is the only arm site (attract + harness reset stay disarmed)',
            (jsx36.match(/gs\.jumpArm = true/g) || []).length === 1)
        ok('rung 36: the autopilot hooks disarm the law for their steps',
            (jsx36.match(/gs\.jumpArm = false/g) || []).length === 2 && jsx36.includes('snap.jumpArm = false'))
    }
    // --- #12733 rung 49: the rocket start — the rewarded half of the lights ---
    // The WR64 manual's other half: "Press the A button at the timing when the
    // start signal light turns green. If timed correctly, the engine's power
    // level rises (Level Up) up to Max Power." The bay shipped only the
    // punishing half (#6788). A raw A EDGE inside ROCKET_W after GO on a hull
    // that did not jump levels the engine for LAUNCH_T at LAUNCH_MUL thrust;
    // the press is consumed (no hop on the same press); an A HELD through the
    // reds is not an edge (its GO hop stands); a jumper is never levelled.
    // Seat pads only, zero rng — the lockstep stream never moves here.
    ok('rung 49: the law constants are the manual shape (GO_T 1.4, ROCKET_W 0.45, LAUNCH_T 1.2, LAUNCH_MUL 1.75)',
        GO_T === 1.4 && ROCKET_W === 0.45 && LAUNCH_T === 1.2 && LAUNCH_MUL === 1.75)
    const rocketRun = (padAt, ticks = 130, arm = true) => {
        const g = makeGame(0x5eed36)
        g.jumpArm = arm
        const seen = []
        let airSeen = false
        let hopEarly = false
        for (let k = 0; k < ticks; k++) {
            step(g, padAt(k), {}); seen.push(...g.events)
            if (g.crafts[0].airborne) { airSeen = true; if (k >= 84 && k <= 88) hopEarly = true }
        }
        return { g, seen, airSeen, hopEarly }
    }
    const HOLD_A = { throttle: 0, steer: 0, brake: false, a: true, b: false }
    const GAS_A = { throttle: 1, steer: 0, brake: false, a: true, b: false }
    const rr = rocketRun((k) => (k < 84 ? NONE : k === 84 ? GAS_A : FULL))
    ok('rung 49: an A edge at GO levels the engine and pays the event',
        Math.abs(rr.g.crafts[0].rocket - (LAUNCH_T - 46 * DT)) < 1e-9
        && rr.seen.some((e) => e.type === 'rocket' && e.id === 0),
        `rocket=${rr.g.crafts[0].rocket.toFixed(4)} (bit-exact: LAUNCH_T minus the 46 decay ticks 84..129)`)
    ok('rung 49: the press is consumed — the rocket tick does not also hop',
        !rr.hopEarly)
    const rc = rocketRun((k) => (k < 84 ? NONE : FULL))
    ok('rung 49: the levelled hull is faster off the line than the clean one',
        rr.g.crafts[0].speed > rc.g.crafts[0].speed + 1.0,
        `rocket=${rr.g.crafts[0].speed.toFixed(2)} clean=${rc.g.crafts[0].speed.toFixed(2)}`)
    const rl = rocketRun((k) => (k < 84 ? NONE : k === 124 ? GAS_A : FULL))
    ok('rung 49: an A edge past the window never levels — late is a hop, not a rocket',
        rl.g.crafts[0].rocket === 0 && !rl.seen.some((e) => e.type === 'rocket') && rl.airSeen)
    const rh = rocketRun((k) => (k < 84 ? HOLD_A : k < 100 ? GAS_A : FULL))
    ok('rung 49: an A HELD through the reds is not an edge — the GO hop stands, no rocket',
        rh.g.crafts[0].rocket === 0 && !rh.seen.some((e) => e.type === 'rocket') && rh.airSeen)
    const rj = rocketRun((k) => (k < 84 ? FULL : k === 84 ? GAS_A : FULL), 100)
    ok('rung 49: a jumper is never levelled — the choke stands alone',
        rj.g.crafts[0].rocket === 0 && !rj.seen.some((e) => e.type === 'rocket') && rj.g.crafts[0].penalty > 0.7,
        `penalty=${rj.g.crafts[0].penalty.toFixed(2)}`)
    const rd = rocketRun((k) => (k < 84 ? NONE : k === 84 ? GAS_A : FULL), 130, false)
    ok('rung 49: an unarmed gs never levels — the attract demo is not a seat',
        rd.g.crafts[0].rocket === 0 && !rd.seen.some((e) => e.type === 'rocket'))
    ok('rung 49: the field is untouched — only seat pads are read, never the autopilots',
        rr.g.crafts.slice(1).every((c) => (c.rocket || 0) === 0) && !rr.seen.some((e) => e.type === 'rocket' && e.id !== 0))
    {
        // a wire seat's own stamped bytes read the same law (id ≠ 0, human)
        const wg = makeGame(0x5eed36)
        wg.jumpArm = true
        wg.crafts[1].human = true
        const wseen = []
        for (let k = 0; k < 130; k++) { step(wg, NONE, k === 84 ? { 1: GAS_A } : undefined); wseen.push(...wg.events) }
        ok('rung 49: a wire seat\'s own stamped bytes read the same law',
            Math.abs(wg.crafts[1].rocket - (LAUNCH_T - 46 * DT)) < 1e-9
            && wseen.some((e) => e.type === 'rocket' && e.id === 1),
            `rocket=${wg.crafts[1].rocket.toFixed(4)}`)
    }
    {
        // determinism: the law adds nothing to the stream the referee hashes
        const rd1 = rocketRun((k) => (k < 84 ? NONE : k === 84 ? GAS_A : FULL), 240)
        const rd2 = rocketRun((k) => (k < 84 ? NONE : k === 84 ? GAS_A : FULL), 240)
        ok('rung 49: identical armed runs stay byte-identical — the law never moves the lockstep stream',
            stateHash(rd1.g) === stateHash(rd2.g))
    }
    {
        // the shell voice: the pop names the manual's reward and the legend
        // teaches the timed press — a mechanic nobody can find is not a reward
        const jsx49 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
        ok('rung 49: the pop names the reward and the legend teaches the press',
            jsx49.includes("popSay('ROCKET START — MAX POWER')")
            && jsx49.includes('PRESS A AT GREEN = ROCKET START · MAX POWER')
            && jsx49.includes('rocket: () =>'))
    }
    {
        // #7070 the seat press is a start, not an input: the shell swallows
        // everything held at the moment a key takes the seat, so the game's
        // own PRESS ANY KEY never buys the rung-36 choke. The shape pins:
        // every seat-press site sweeps the held keys, the lift clears it, and
        // the pad reads keys through the ONE swallow-filtered gate. The sim
        // law is untouched — the arm site above is still the only jumpArm.
        // #6513 residual 1 widened the site list from three to five: the TAP
        // is a seat press too (the menus say TAP / PRESS ANY KEY), so the
        // tap's series-sheet voice and the tap's offline start sweep exactly
        // like their keyboard twins. The net-room lobby paths stay out on
        // purpose — the kickoff is a network ceremony, not a local seat
        // press (rung 52's honest gap; verdict documented in the README).
        const jsx70 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
        ok('#7070/#6513: every seat-press site sweeps the held keys into the swallow',
            (jsx70.match(/for \(const c of keys\) swallow\.add\(c\)/g) || []).length === 5)
        ok('#7070: the lift clears the swallow (keyup + the DEV release mirror it)',
            jsx70.includes('swallow.delete(e.code)') && jsx70.includes('swallow.delete(code)'))
        ok('#7070: the pad reads keys through the one swallow-filtered gate',
            jsx70.includes('const down = (code) => keys.has(code) && !swallow.has(code)')
            && (jsx70.match(/keys\.has\(/g) || []).length === 1)
    }

    // --- two boxes, one sea ------------------------------------------------------
    const makeBox = (seat, humans, padOf) => {
        const gs = makeGame(SEED, 'storm')
        gs.crafts.forEach((c, i) => { c.human = humans.includes(i) })
        const mirrors = [new Map(), new Map(), new Map()]
        const box = { seat, gs, mirrors, hashes: [], desync: false, alone: false, dead: false, sibs: [], ev: createEvidence() }
        box.ls = createLockStep({
            delay: PAD_DELAY, hashEvery: HASH_EVERY,
            // mirrors the room layer: every frame gets the sender's seat stamp.
            send: (m) => { if (m.t === 'pad') box.mirrors[seat].set(m.k, m.p); for (const b of box.sibs) if (!b.dead) b.onMsg(Object.assign({}, m, { s: seat })) },
        })
        box.ls.setPeers(humans.filter((s) => s !== seat))
        box.onMsg = (m) => {
            if (box.dead) return
            if (m.t === 'pad') { box.mirrors[m.s].set(m.k, m.p); if (m.s !== seat) box.ls.gotPad(m.k, m.p, m.s) }
            else if (m.t === 'hs') {
                const r = box.ls.gotHash(m.k, m.h, m.s)
                if (!box.desync) box.ev.peer(m.k, m.h, m.s)
                if (r && r.desync !== undefined) { if (!box.desync) box.ev.markBad(m.k, m.s, r.mine, r.theirs); box.desync = true }
            }
        }
        box.stepOnce = () => {
            if (box.dead) return false
            const k = gs.tick
            box.ls.pumpTo(k + PAD_DELAY, () => toWire(padOf(k)))
            if (!box.alone && !box.ls.ready(k)) return false
            const padIn = fromWire(box.mirrors[0].get(k) || toWire({}))
            step(gs, padIn, assembleSeatPads(box.mirrors, k, humans))
            if (!box.alone && k % HASH_EVERY === 0) {
                const h = stateHash(gs)
                box.hashes.push(h)
                box.ev.mine(k, h)
                const r = box.ls.hash(k, h)
                if (r && r.desync !== undefined) { if (!box.desync) box.ev.markBad(k, box.ev.mismatchSlot(k), r.mine, r.theirs); box.desync = true }
            }
            return true
        }
        return box
    }
    const wig = (ph, amp) => (k) => ({ throttle: 1, steer: Math.sin(k / 15 + ph) > 0 ? amp : -amp * 0.7, brake: false, a: false, b: false })

    const pairUp = (arr) => { arr.forEach((b) => { b.sibs = arr.filter((x) => x !== b) }) }
    const runTo = (arr, target, hook = null) => {
        for (let guard = 0; guard < 12000 && arr.some((b) => b.gs.tick < target); guard++) {
            for (const b of arr) b.stepOnce()
            if (hook) hook(arr)
        }
    }
    const sameHashes = (arr) => {
        const n = Math.min(...arr.map((b) => b.hashes.length))
        return n >= 15 && arr.every((b) => b.hashes.slice(0, n).join(',') === arr[0].hashes.slice(0, n).join(','))
    }
    const b1 = [makeBox(0, [0, 1], wig(0, 0.9)), makeBox(1, [0, 1], wig(2.1, 0.8))]
    pairUp(b1)
    runTo(b1, 600)
    ok('two boxes, two riders: hashes agree at every boundary — the room rides ONE sea',
        sameHashes(b1))
    ok('neither box declared a desync on the honest run', !b1[0].desync && !b1[1].desync)
    ok('the pad streams ran ahead of the sim (sampling delay live)', b1[0].gs.tick + PAD_DELAY > 600 - 1)

    // the referee bites: a box that cheats the sea gets frozen, not shuffled.
    const b2 = [makeBox(0, [0, 1], wig(0, 0.9)), makeBox(1, [0, 1], wig(2.1, 0.8))]
    pairUp(b2)
    runTo(b2, 330, (arr) => { if (arr[0].gs.tick === 210) arr[1].gs.crafts[1].x += 1 })
    ok('a perturbed box IS caught — the hash referee reports desync, both sides',
        b2[0].desync && b2[1].desync)

    // #3244 item 5: the freeze must carry receipts, on every box.
    const ev2 = [b2[0].ev.text('TST', 0), b2[1].ev.text('TST', 1)]
    ok('#3244: the frozen boundary is on the report on BOTH boxes, each blaming the other',
        /MISMATCH seat1/.test(ev2[0]) && /MISMATCH seat0/.test(ev2[1]))
    const bad0 = b2[0].ev.rows.find((e) => e.bad)
    ok('#3244: the report carries the tick and both sides\' 8-hex hashes (copyable proof)',
        !!bad0 && bad0.mine !== bad0.theirs
        && ev2[0].includes(String(bad0.k)) && ev2[0].includes(hex32(bad0.mine)) && ev2[0].includes(hex32(bad0.theirs)))
    ok('#3244: an honest room fills the ring but shows no MISMATCH line',
        b1[0].ev.rows.length > 0 && !/MISMATCH/.test(b1[0].ev.text('TST', 0)))

    // three-hull room: host + two wire riders, autopilot fills nothing.
    const b3 = [makeBox(0, [0, 1, 2], wig(0, 0.9)), makeBox(1, [0, 1, 2], wig(2.1, 0.8)), makeBox(2, [0, 1, 2], wig(4.2, 0.75))]
    pairUp(b3)
    runTo(b3, 600)
    ok('a three-rider room is one world — all three hash-equal, no desync',
        sameHashes(b3) && !b3.some((b) => b.desync))

    // dropout: the guest goes silent; the host re-freezes the roster, takes the
    // open seat back on the autopilot, and finishes the race (never a stall).
    const bd = [makeBox(0, [0, 1], wig(0, 0.9)), makeBox(1, [0, 1], wig(2.1, 0.8))]
    pairUp(bd)
    for (let guard = 0; guard < 4000 && bd[0].gs.tick < 240; guard++) for (const b of bd) b.stepOnce()
    const tickAtDrop = bd[0].gs.tick
    bd[1].dead = true
    // — the component's seatGone: roster minus the gone seat, peers re-frozen,
    //   the orphan hull handed back to the seeded autopilot (the survivor is
    //   the authority: no hash peer left to disagree with).
    bd[0].gs.crafts[1].human = false
    bd[0].ls.setPeers([])
    bd[0].alone = true
    for (let g2 = 0; g2 < 300 && bd[0].gs.tick < tickAtDrop + 180; g2++) bd[0].stepOnce()
    ok('takeover: the race keeps ticking after a dropout (no silent stall)',
        bd[0].gs.tick >= tickAtDrop + 150)
    ok('takeover: the abandoned ski flies the autopilot again',
        bd[0].gs.crafts[1].speed > 5)

    // #3244 item 3 — survivable rejoin: rider 1's socket dies mid-race; the
    // field HOLDS (lockstep stalls both seas at the same tick). The flapper's
    // pads replayed past the stall tick reopen the gate — the race continues
    // with their hull back, hashes never break. The component's hold/replay
    // bookkeeping is mirrored here (net.js exports the window so both sides
    // read the same constant).
    const br = [makeBox(0, [0, 1], wig(0, 0.9)), makeBox(1, [0, 1], wig(2.1, 0.8))]
    pairUp(br)
    for (let guard = 0; guard < 4000 && br[0].gs.tick < 240; guard++) for (const b of br) b.stepOnce()
    const stallAt = br[0].gs.tick
    br[0].sibs = []; br[1].sibs = []            // the socket dies: nothing rides either way
    const hold = { seats: new Set([1]) }       // host enters hold (the component's seatGone)
    for (let g2 = 0; g2 < 120; g2++) for (const b of br) b.stepOnce()
    const stallH = br[0].gs.tick, stallG = br[1].gs.tick
    ok('hold: the stalled window ticks nowhere — the field waits, it never coasts silently',
        br[0].gs.tick === stallH && br[1].gs.tick === stallG)
    // rejoin: the wire re-opens; each box replays its pads from the stalled
    // tick up — the stalled tick's own pad never crossed the dead wire, and
    // late pads are harmless under the absolute-stream law (a tick only runs
    // when every byte for it is in). Host's hold sees the flapper's pad at the
    // stalled tick and lets go; replays chain the field back to life.
    br[0].sibs = [br[1]]; br[1].sibs = [br[0]]
    // replay window: ±(PAD_DELAY+1) around each box's tick — a peer that ran on
    // buffered pads lags that far, and its gate waits on the ticks I spent.
    for (const [k, p] of br[1].mirrors[1]) if (k >= stallG - PAD_DELAY - 1 && k <= stallG + PAD_DELAY) br[0].onMsg({ t: 'pad', s: 1, k, p })
    for (let g2 = 0; g2 < 4000 && br[0].gs.tick < stallAt + 240; g2++) {
        if (hold.seats.size && br[0].mirrors[1].has(br[0].gs.tick)) {
            hold.seats.clear()
            for (const [k, p] of br[0].mirrors[0]) if (k >= br[0].gs.tick - PAD_DELAY - 1 && k <= br[0].gs.tick + PAD_DELAY) br[1].onMsg({ t: 'pad', s: 0, k, p })
        }
        for (const b of br) b.stepOnce()
    }
    ok('rejoin: the race resumes past the stall for BOTH boxes — no takeover, no coasting',
        br[0].gs.tick >= stallAt + 200 && br[1].gs.tick >= stallAt + 200 && !hold.seats.size)
    ok('rejoin: the room hashes still agree at every boundary — the sea never split',
        sameHashes(br) && !br[0].desync && !br[1].desync)
    ok('the component holds before it coasts (net.js window, the takeover body, the rejoin)',
        HOLD_MS === 8000 && jsxNet.includes("netSay('RIDER DOWN — HOLDING FOR THEM')")
        && jsxNet.includes("netSay('RIDER BACK — GO')") && jsxNet.includes('const seatLost = (seat) =>')
        && jsxNet.includes("netSay('SIGNAL LOST — RECONNECTING…')") && jsxNet.includes("netSay('RE-SYNCED — BACK IN THE RACE')")
        && jsxNet.includes("net.room.send('pad', { k, p })")
        && jsxSrc.includes('opts.onDrop') && roomSrc.includes('opts.onDrop({ slot: room.yourSlot })'))

    // --- #3244 item 4: the room finish — podium sheet + rematch wire ---------
    {
        const gsF = makeGame(SEED, 'sunny')
        for (let g = 0; g < 40000 && !gsF.crafts.every((c) => c.finished); g++) step(gsF, autoPad(gsF))
        ok('a CPU field finishes the bay — there is a podium to share',
            gsF.crafts.every((c) => c.finished))
        const rowsF = podiumRows(gsF, [1])
        ok('the podium ranks swift-course-first and marks who actually rode (seat 1 here)',
            rowsF.length === 3 && rowsF[0].t <= rowsF[1].t && rowsF[1].t <= rowsF[2].t
            && rowsF.some((r) => r.seat === 1 && r.human) && rowsF.filter((r) => r.human).length === 1
            && rowsF.every((r) => Number.isFinite(r.score) && r.score > 0))
        const back = podRows(podWire(rowsF), ['KAI', 'MAKO', 'TUNDRA'])
        ok('the pod wire round-trips seat/time/score/rider — the host answers the room',
            back.length === 3 && back.every((r, i) => r.seat === rowsF[i].seat && r.rank === i + 1
                && Math.abs(r.t - rowsF[i].t) <= 0.05 && r.human === rowsF[i].human
                && r.name === ['KAI', 'MAKO', 'TUNDRA'][rowsF[i].seat]
                && r.score === Math.round(rowsF[i].score)))
        const gsF2 = makeGame(SEED, 'sunny')
        for (let g = 0; g < 40000 && !gsF2.crafts.every((c) => c.finished); g++) step(gsF2, autoPad(gsF2))
        ok('two boxes, one sea — the podium agrees to the tenth from the same seed',
            JSON.stringify(podiumRows(gsF2, [1])) === JSON.stringify(rowsF))
    }
    ok('the host answers the line with a pod broadcast, and the guest reads it (#3244)',
        jsxNet.includes("net.room.send('pod', { rows: podWire(net.podium) })") && jsxNet.includes("pod: (m) =>"))
    ok('the podium paints the room sheet with the rematch call; a new race wipes it (#3244)',
        jsxNet.includes('ROOM PODIUM') && jsxNet.includes('GO AGAIN') && jsxNet.includes('net.podium = null'))
    ok('from the podium one key re-races the room on a fresh seed — no code re-entry (#3244)',
        /if \(screenRef\.current === 'over' && net\.role !== 'host'\) \{ endToMenu\(\); return \}/.test(jsxNet)
        && (jsxNet.match(/net\.lobby\.start\(\{ seed: hostSeed\(\), bay: bayRef\.current, humans:/g) || []).length >= 2)

    // --- spectate (#3244 item 2) ---------------------------------------------
    const { padToByte, padFromByte, createHist, inflateSh, WATCH_CAP, SEATS: S } = await import('../src/games/TidalRush/net.js')
    let rt = true
    for (let b = 0; b < 256; b++) {
        if (b & 0x40) continue // bit6 is unused — only 6 pad bits + presence exist
        const p = padFromByte(b); if (padToByte(p) !== (b & 0x80 ? b : 0)) rt = false
    }
    ok('pad byte pack/unpack round-trips every bit pattern (presence bit honest)', rt)

    const hm = [new Map(), new Map(), new Map()]
    hm[0].set(5, { l: true, r: false, u: true, d: false, a: false, s: true })
    hm[2].set(5, { l: false, r: true, u: false, d: true, a: true, s: false })
    hm[1].set(9, { l: false, r: false, u: true, d: false, a: false, s: false })
    const hist = createHist()
    for (let k = 0; k < 300; k++) hist.record(k, hm)
    const chunks = hist.chunks()
    const wm = [new Map(), new Map(), new Map()]
    for (const c of chunks) inflateSh(c, wm)
    ok('history chunks re-inflate mirrors exactly (mid-race join has the whole past)',
        wm[0].get(5).l === true && wm[0].get(5).u === true && wm[0].get(5).s === true && wm[0].get(5).r === false
        && wm[2].get(5).r === true && wm[2].get(5).d === true && wm[1].get(9).u === true && !wm[0].has(6)
        && chunks.every((c) => c.hex.length <= 512 - 40))
    ok('the watch seat exists (cap = seats + 1, relay cap 4)', WATCH_CAP === 4 && S === 3)

    // a watcher box: same seed, host's ring replayed, then the live wire.
    const WSEED = 0x5eed01
    const w = { gs: makeGame(WSEED, 'storm'), mirrors: [new Map(), new Map(), new Map()], hashes: [] }
    w.gs.crafts.forEach((c, i) => { c.human = [0, 1].includes(i) })
    const wStep = () => {
        const k = w.gs.tick
        if (![0, 1].every((s) => w.mirrors[s].has(k))) return false
        step(w.gs, fromWire(w.mirrors[0].get(k) || toWire({})), assembleSeatPads(w.mirrors, k, [0, 1]))
        if (k % HASH_EVERY === 0) w.hashes.push(stateHash(w.gs))
        return true
    }
    const sbx = [makeBox(0, [0, 1], wig(0, 0.9)), makeBox(1, [0, 1], wig(2.1, 0.8))]
    sbx[0].hist = createHist()
    const step0 = sbx[0].stepOnce
    sbx[0].stepOnce = () => { const k = sbx[0].gs.tick; const r = step0.call(sbx[0]); if (r) sbx[0].hist.record(k, sbx[0].mirrors); return r }
    pairUp(sbx)
    runTo(sbx, 320)
    // mid-race join: sv0 + history chunks, then fast-forward the deterministic
    // sim to the live tick — and from here the live wire carries the race.
    const sv0 = { seed: sbx[0].gs.seed, bay: sbx[0].gs.stage, k: sbx[0].gs.tick, humans: [0, 1] }
    sbx[0].hist.chunks().forEach((c) => inflateSh(c, w.mirrors))
    for (let k = 0; k < sv0.k; k++) wStep()
    ok('the watcher joined mid-race and caught the field (fast-forward ran)',
        w.gs.tick === sv0.k && w.gs.tick > 300)
    sbx.forEach((b) => { const om = b.onMsg; b.onMsg = (m) => { om(m); if (m.t === 'pad') w.mirrors[m.s].set(m.k, m.p) } })
    runTo(sbx, 900, () => wStep())
    ok('spectator rides the SAME sea: hashes bit-identical to the riders through replay + pad buffer',
        (() => {
            const n = Math.min(w.hashes.length, sbx[0].hashes.length)
            return n >= 10 && w.hashes.slice(0, n).join(',') === sbx[0].hashes.slice(0, n).join(',')
        })())
    ok('the pump-window ring leaves no hole at the join tick (pads k..k+D ride sv0)',
        (() => {
            const fresh = [new Map(), new Map(), new Map()]
            sbx[0].hist.chunks().forEach((c) => inflateSh(c, fresh))
            return [0, 1].every((s) => fresh[s].has(sv0.k))
        })())
    ok('watchers are excluded from the field at kickoff (host roster law in the cabinet)',
        jsxNet.includes("s < SEATS && !net.watchers.has(s)") && jsxNet.includes("net.room.send('spec', {})") && jsxNet.includes("net.room.send('sv0'"))
    ok('the relay forwards the spectate wire (spec/sv0/sh allowlisted)',
        /'spec', 'sv0', 'sh'/.test(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../relay/core.js'), 'utf8')))

    // --- #6168 the watcher rejoin ring (#3257 twin) ---------------------------
    // The watcher's wire dies mid-spectate. The component's ring holds the
    // view: the tick loop returns BEFORE the pad gate while watchHold is up,
    // so the sea freezes on the last truth and never coasts on a dead wire.
    // The rejoin rebuilds from sv0 + the WHOLE history — the pad hole the drop
    // leaves is irrelevant, because the history is whole. The harness mirrors
    // the hold (house style, #3244) and the source pins below tie the mirror
    // to the real freeze; the relay-level honesty lives in the README.
    const wr = { gs: makeGame(WSEED, 'storm'), mirrors: [new Map(), new Map(), new Map()], hashes: [] }
    wr.gs.crafts.forEach((c, i) => { c.human = [0, 1].includes(i) })
    const wrStep = () => {
        const k = wr.gs.tick
        if (![0, 1].every((s) => wr.mirrors[s].has(k))) return false
        step(wr.gs, fromWire(wr.mirrors[0].get(k) || toWire({})), assembleSeatPads(wr.mirrors, k, [0, 1]))
        if (k % HASH_EVERY === 0) wr.hashes.push(stateHash(wr.gs))
        return true
    }
    const rb = [makeBox(0, [0, 1], wig(0, 0.9)), makeBox(1, [0, 1], wig(2.1, 0.8))]
    rb[0].hist = createHist()
    const rstep0 = rb[0].stepOnce
    rb[0].stepOnce = () => { const k = rb[0].gs.tick; const r = rstep0.call(rb[0]); if (r) rb[0].hist.record(k, rb[0].mirrors); return r }
    pairUp(rb)
    runTo(rb, 320)
    // baseline: mid-race join (sv0 + whole history), then the live wire.
    rb[0].hist.chunks().forEach((c) => inflateSh(c, wr.mirrors))
    for (let k = 0; k < rb[0].gs.tick; k++) wrStep()
    const rbOnMsg = rb.map((b) => b.onMsg) // raw refs — the wire unwraps cleanly at the drop
    rb.forEach((b) => { const om = b.onMsg; b.onMsg = (m) => { om(m); if (m.t === 'pad') wr.mirrors[m.s].set(m.k, m.p) } })
    // the hook races the pump window's edge: a box a tick ahead already sent
    // the window's last pad pre-hook, and the sampling law never resends it.
    // The room's answer is the history ring — the host's mirror still holds
    // those copies (the hist is built from them); replay the edge exactly as
    // #3244's rejoin replays pads the dead wire lost.
    for (const s of [0, 1]) for (const [k, p] of rb[0].mirrors[s]) if (k >= wr.gs.tick && k <= wr.gs.tick + PAD_DELAY + 1) wr.mirrors[s].set(k, p)
    runTo(rb, 480, () => wrStep())
    const heldAt = wr.gs.tick
    ok('ring: the watcher rides the live wire before the drop (baseline is on the sea)',
        heldAt > 440 && wr.hashes.length > 5)
    // THE DROP: the wire dies (unwrapped — no pad reaches the watcher again) and
    // the ring goes up. The held sea must not move one tick while the field races on.
    rb.forEach((b, i) => { b.onMsg = rbOnMsg[i] })
    let watchHold = true
    const wrHeld = () => { if (watchHold) return false; return wrStep() }
    for (let g2 = 0; g2 < 600 && rb[0].gs.tick < 700; g2++) { for (const b of rb) b.stepOnce(); wrHeld() }
    ok('ring: while the hold is up the sea NEVER moves — frozen at the drop while the field races 200+ ticks on',
        wr.gs.tick === heldAt && rb[0].gs.tick >= heldAt + 150)
    ok('ring: the hole is real — the dead wire left the mirrors missing pads far past the freeze',
        ![0, 1].every((s) => wr.mirrors[s].has(heldAt + 50)))
    // THE REJOIN: re-welcome → spec → sv0 + the WHOLE history. beginSpectate
    // builds a FRESH sea on sv0's seed (startRaceWith clears the mirrors), so
    // the harness mirrors it: new gs from the host's seed, humans re-marked,
    // the hash ledger cleared with the old sea — then fast-forward to the tick.
    watchHold = false
    wr.gs = makeGame(rb[0].gs.seed, rb[0].gs.stage)
    wr.gs.crafts.forEach((c, i) => { c.human = [0, 1].includes(i) })
    wr.hashes.length = 0
    for (const m of wr.mirrors) m.clear()
    rb[0].hist.chunks().forEach((c) => inflateSh(c, wr.mirrors))
    const rsyncK = rb[0].gs.tick
    for (let k = 0; k < rsyncK; k++) wrStep()
    ok('ring: the rebuilt watcher lands on the host\'s LIVE tick — the pad hole is swallowed by the whole history',
        wr.gs.tick === rsyncK && rsyncK > heldAt + 100)
    // and the live wire rides on: past the rebuild the watcher is on the SAME sea.
    rb.forEach((b) => { const om = b.onMsg; b.onMsg = (m) => { om(m); if (m.t === 'pad') wr.mirrors[m.s].set(m.k, m.p) } })
    runTo(rb, 950, () => wrStep())
    ok('ring: past the rebuild the watcher rides the SAME sea — hashes bit-identical to the host from tick 0',
        (() => {
            const n = Math.min(wr.hashes.length, rb[0].hashes.length)
            return n >= 20 && wr.hashes.slice(0, n).join(',') === rb[0].hashes.slice(0, n).join(',')
        })())
    // the ring's half in the component: which door climbs, what rebuilds, and
    // every honest dead end. (The mirror above is only honest if these hold.)
    ok('ring: the view holds two ways — onDrop climbs game-owned (phase racing), onClose lets the lobby ladder climb (#6168)',
        jsxNet.includes('watchHold: false')
        && jsxNet.includes("SIGNAL LOST — REJOINING THE VIEW…")
        && jsxNet.includes('if (net.watchHold) return')
        && jsxNet.includes("if (net.role === 'watch') { watchRingClimb(); return }")
        && jsxNet.includes('onClose: () => { watchRingHold() }'))
    ok('ring: the rejoin rebuilds on sv0 + the WHOLE history — the rejoin flag picks the RE-SYNCED banner (#6168)',
        jsxNet.includes('rejoin: net.watchHold')
        && jsxNet.includes('(net.watch && !net.watchHold)')
        && jsxNet.includes("b.rejoin ? 'RE-SYNCED — BACK IN THE VIEW'"))
    ok('ring: the ring dies honestly — ladder out, room offline, grace expired, a fresh go, or the host sailed home (#6168)',
        jsxNet.includes("watchRingDead('THE RACE IS OVER — THE VIEW IS GONE')")
        && jsxNet.includes("(s.phase === 'offline' || s.phase === 'refused')) watchRingDead('SIGNAL LOST — THE VIEW IS GONE')")
        && jsxNet.includes("net.watchHold && s.phase === 'waiting') watchRingGrace()")
        && /net\.watchHold = false\s+startRaceWith\(m\.seed/.test(jsxNet)
        && jsxNet.includes("net.watch = false; net.watchHold = false; netSay('THE HOST SAILED HOME')"))
}

// ── 19. WAKE (#3337) — the foam V is art-side law: additive-only (the wake
// can ADD light to the bay, never stain it), V-arms brighter than the fill,
// foam fading + cooling with age, hot with speed, twinkle along the trail,
// spread growing, buffers deterministic (no Math.random downstream). ────────
{
    const THREE = await import('three')
    const { makeWake, wakePush, wakeStep, wakeSpray } = await import('../src/games/TidalRush/art.js')
    // #8461 scout leg: seven lanes — feather, arm, shoulder, channel,
    // shoulder, arm, feather. The pin helpers read the CREST (lane 1), the
    // calm fill (lane 3) and the shoulder (lane 2); the stride moved 5→7.
    const crestA = (w, i) => w.geo.attributes.color.array[(i * 7 + 1) * 4 + 3]
    const fillA = (w, i) => w.geo.attributes.color.array[(i * 7 + 3) * 4 + 3]
    const crestR = (w, i) => w.geo.attributes.color.array[(i * 7 + 1) * 4]

    // additive-only law: BOTH ribbons add light; depth stays with the sea
    const wk0 = makeWake(8)
    ok('both wake ribbons are additive and depth-write-free — the trail can never darken the bay (#3337)',
        wk0.mat.blending === THREE.AdditiveBlending && wk0.glowMat.blending === THREE.AdditiveBlending &&
        wk0.mat.depthWrite === false && wk0.glowMat.depthWrite === false)

    // V shape: every live section has crests strictly hotter than the fill
    const wk = makeWake(16)
    for (let i = 0; i < 6; i++) wakePush(wk, i * 0.7, 0.6, -i * 0.4, 0.3, 1.6)
    wakeStep(wk, 1 / 60)
    ok('foam V: every section paints its two crests hotter than the calm fill between them',
        (() => {
            const m = wk.pts.length
            for (let i = 0; i < m; i++) if (!(crestA(wk, i) > fillA(wk, i) * 1.9)) return false
            return m >= 6
        })())

    // #3342 crest emphasis: the chase cam looks down the trail at a shallow
    // angle, so the cross-section compresses to pixels — the arms only resolve
    // if the shoulder falls off HARD. 0.34 read as one band; 0.22 must stay.
    const shA = (w, i) => w.geo.attributes.color.array[(i * 7 + 2) * 4 + 3]
    ok('crest emphasis: every shoulder sits at or below ¼ of its section crest alpha (#3342)',
        (() => {
            const m = wk.pts.length
            for (let i = 0; i < m; i++) if (!(crestA(wk, i) >= shA(wk, i) * 4)) return false
            return m >= 6
        })())

    // #8461 scout leg — the FEATHER: one zero-alpha lane outside each arm.
    // The crest line used to end on the ribbon's cut edge, and at the shallow
    // chase angle the compressed V read as one translucent glass sheet with
    // hard borders. The feather gives the foam a soft border; the crest /
    // shoulder / channel ratios above are untouched.
    const featherA = (w, i, l) => w.geo.attributes.color.array[(i * 7 + l) * 4 + 3]
    ok('feather: both outer lanes sit at zero alpha — the foam has no cut edge (#8461)',
        (() => {
            const m = wk.pts.length
            for (let i = 0; i < m; i++) if (!(featherA(wk, i, 0) === 0 && featherA(wk, i, 6) === 0)) return false
            return m >= 6
        })())

    // #3349 storm headroom: on whitecap water a white wake clips to a sheet —
    // under storm the wake must cool toward cyan and leave brightness headroom
    // (crest alpha down, glow ribbon down), while the V law still holds.
    const glowA = (w, i) => w.glowGeo.attributes.color.array[(i * 2) * 4 + 3]
    const mk2 = () => { const x = makeWake(16); for (let i = 0; i < 6; i++) wakePush(x, i * 0.7, 0.6, -i * 0.4, 0.3, 1.6); return x }
    const wkDry = mk2(); const wkStorm = mk2()
    wakeStep(wkDry, 1 / 60, 0)
    wakeStep(wkStorm, 1 / 60, 1)
    ok('#3349 storm headroom: full storm cools the crests (r lower), dims crest + glow alpha, V still hot over fill',
        (() => {
            const m = wkStorm.pts.length
            if (m < 6) return false
            for (let i = 0; i < m; i++) {
                if (!(crestR(wkStorm, i) < crestR(wkDry, i) - 0.1)) return false
                if (!(crestA(wkStorm, i) < crestA(wkDry, i))) return false
                if (!(glowA(wkStorm, i) < glowA(wkDry, i))) return false
                if (!(crestA(wkStorm, i) > fillA(wkStorm, i) * 1.9)) return false
            }
            return true
        })())
    // #3368 item 3 — the pile-up budget: a converging pack rides 3 wakes at once
    // and additive has no cap. Fourth arg scales crest + glow alpha; the default
    // must be byte-identical to the solo law. Loud near convergence, honest far.
    ok('#3368 wakeStep budget is optional — default and budget=1 byte-identical',
        (() => {
            const a = mk2(); const b = mk2()
            wakeStep(a, 1 / 60, 1)
            wakeStep(b, 1 / 60, 1, 1)
            const ca = a.geo.attributes.color.array, cb = b.geo.attributes.color.array
            const ga = a.glowGeo.attributes.color.array, gb = b.glowGeo.attributes.color.array
            for (let i = 0; i < ca.length; i++) if (ca[i] !== cb[i]) return false
            for (let i = 0; i < ga.length; i++) if (ga[i] !== gb[i]) return false
            return true
        })())
    ok('#3368 full convergence (budget 0.35) steps crest + haze back ~65% harder than alone',
        (() => {
            const solo = mk2(); const pack = mk2()
            wakeStep(solo, 1 / 60, 1)
            wakeStep(pack, 1 / 60, 1, 0.35)
            const m = pack.pts.length
            if (m < 6) return false
            for (let i = 0; i < m; i++) {
                if (!(crestA(pack, i) < crestA(solo, i) * 0.4)) return false
                if (!(glowA(pack, i) < glowA(solo, i) * 0.4)) return false
                if (!(crestA(pack, i) > fillA(pack, i) * 1.9)) return false // V still reads
            }
            return true
        })())
    const jsx3368b = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('#3368 the cabinet steps the pack back per-hull from the live pack distance',
        /wakeBudgets/.test(jsx3368b) && /wakeStep\(w, DT, stormBlend, wakeBudgets/.test(jsx3368b))

    ok('#3349 wakeStep storm arg is optional — dry default matches the old law',
        (() => {
            const a = mk2(); const b = mk2()
            wakeStep(a, 1 / 60)
            wakeStep(b, 1 / 60, 0)
            const ca = a.geo.attributes.color.array, cb = b.geo.attributes.color.array
            for (let i = 0; i < a.pts.length * 5 * 4; i++) if (ca[i] !== cb[i]) return false
            return true
        })())

    // age fade with twinkle-cancelled sampling: 1 tick vs 55 ticks on the
    // same point (tw nearly identical at those ages) — real foam dies.
    const fa = makeWake(8); const fb = makeWake(8)
    wakePush(fa, 0, 0.6, 0, 0, 1.6); wakePush(fb, 0, 0.6, 0, 0, 1.6)
    wakeStep(fa, 1 / 60)
    for (let i = 0; i < 55; i++) wakeStep(fb, 1 / 60)
    ok('age law: crest alpha at ~0.9 s is under 55 % of its fresh value (foam dies, it doesn\'t sit there)',
        crestA(fa, 0) > 1.8 * crestA(fb, 0) && crestA(fb, 0) > 0)
    ok('cooling law: the crest hue drifts toward cyan as the bubbles die (b stays hot)',
        (() => {
            const rF = crestR(fa, 0), rO = crestR(fb, 0)
            const bb = wkc => wkc.geo.attributes.color.array[(0 * 5) * 4 + 2]
            return rF > rO + 0.05 && bb(fb) >= rO
        })())
    ok('spread law: the V arms are wider at ~0.9 s than at birth (the wake opens)',
        (() => {
            const sep = (w) => Math.hypot(
                w.geo.attributes.position.array[0] - w.geo.attributes.position.array[12],
                w.geo.attributes.position.array[2] - w.geo.attributes.position.array[14])
            return sep(fb) > 1.8 * sep(fa)
        })())

    // speed-hot: at one age, the fast hull's crest is brighter than the slow one's
    const sl = makeWake(8); const fs = makeWake(8)
    wakePush(sl, 0, 0.6, 0, 0, 0.6); wakePush(fs, 0, 0.6, 0, 0, 2.6)
    wakeStep(sl, 1 / 60); wakeStep(fs, 1 / 60)
    ok('speed law: a hot hull drags a hotter trail than a slow one at equal age',
        crestA(fs, 0) > crestA(sl, 0) * 1.2)

    // twinkle: equal pushes, one age — brightness varies ALONG the trail
    const tk = makeWake(16)
    for (let i = 0; i < 8; i++) wakePush(tk, i, 0.6, 0, 0, 1.6)
    wakeStep(tk, 1 / 60)
    ok('twinkle law: crest brightness varies along the trail (no flat-shaded band)',
        (() => {
            const as = []
            for (let i = 0; i < 8; i++) as.push(crestA(tk, i))
            return Math.max(...as) - Math.min(...as) > 0.02
        })())

    // determinism: same pushes + same steps ⇒ byte-identical buffers
    const d1 = makeWake(16); const d2 = makeWake(16)
    for (let i = 0; i < 10; i++) {
        wakePush(d1, i * 0.5, 0.6, -i * 0.3, i * 0.2, 1.4)
        wakePush(d2, i * 0.5, 0.6, -i * 0.3, i * 0.2, 1.4)
        wakeStep(d1, 1 / 60); wakeStep(d2, 1 / 60)
    }
    ok('wake geometry is deterministic (identical streams, identical bytes — no Math.random downstream)',
        (() => {
            const pick = (w) => [w.geo.attributes.position.array, w.geo.attributes.color.array,
                w.glowGeo.attributes.position.array, w.glowGeo.attributes.color.array].map((a) => a.join(','))
            return pick(d1).join('|') === pick(d2).join('|')
        })())

    // #3342 — the quiet channel is law for the SPRAY too: long-life wake foam
    // spawns off-centre (on the V arms, width·0.24) and alternates sides. The
    // arm toggle is pool math, so placement is deterministic; only the churn
    // jitter stays random — |offset| 0.41 m vs jitter ≤0.24 m, sign never flips.
    ok('wake spray rides the arms, never the centreline, and alternates sides (#3342)',
        (() => {
            const sp = { pos: new Float32Array(4 * 3), life: new Float32Array(4), vel: new Float32Array(4 * 3), wake: new Float32Array(4), n: 4, cursor: 0, arm: 1 }
            let side = 0
            for (let i = 0; i < 8; i++) {
                const hd = 0.6 + i * 0.2
                wakeSpray(sp, 10, 0.05, -4, hd, 1.7)
                const j = (sp.cursor + sp.n - 1) % sp.n // slot just filled
                if (sp.wake[j] !== 1 || sp.life[j] <= 0) return false
                const px = Math.cos(hd), pz = -Math.sin(hd)
                const lat = (sp.pos[j * 3] - 10) * px + (sp.pos[j * 3 + 2] + 4) * pz
                if (Math.abs(lat) < 0.15) return false
                if (side !== 0 && Math.sign(lat) === side) return false
                side = Math.sign(lat)
            }
            return true
        })())

    // and the cabinet actually uses it: no raw centreline wake stitch may return.
    ok('the cabinet stitches wake foam through wakeSpray — the centreline call is gone (#3342)',
        (() => {
            const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
            return /wakeSpray\(spray, sternX/.test(src) && !/spraySpawn\(spray, sternX,[^)]*, true\)/.test(src)
        })())

    // ring law: pts trim to n; drawRange tracks live sections (12 tris per
    // foam-V section, 6 per glow quad-row)
    const rg = makeWake(8)
    ok('empty wake draws nothing', rg.geo.drawRange.count === 0 && rg.glowGeo.drawRange.count === 0)
    for (let i = 0; i < 12; i++) wakePush(rg, i, 0.6, 0, 0, 1.6)
    wakeStep(rg, 1 / 60)
    ok('ring + drawRange law: pts trim to n, bright counts 36 per section (7 lanes), glow 6',
        rg.pts.length === 8 && rg.geo.drawRange.count === (8 - 1) * 36 && rg.glowGeo.drawRange.count === (8 - 1) * 6)
}

// #3368 — storm spray headroom: the shared pool must cool like the crest lines
// (#3349). Pure law pinned at both ends; the cabinet must apply it per-frame
// from the live stormBlend — no per-spawn color math, no new pools.
{
    const { sprayTint } = await import('../src/games/TidalRush/art.js')
    const dry = sprayTint(0)
    const storm = sprayTint(1)
    ok('#3368 sprayTint dry is the pool law (r 0.95 / g 0.98 / b 1.0 / opacity 0.9)',
        dry.r === 0.95 && dry.g === 0.98 && dry.b === 1.0 && Math.abs(dry.opacity - 0.9) < 1e-12)
    ok('#3368 full storm cools hue + dims alpha (headroom, additive law intact)',
        storm.r < 0.75 && storm.g < 0.95 && storm.b === 1.0 && storm.opacity < 0.62 && storm.opacity > 0.5)
    const jsx3368 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('#3368 the cabinet tints the shared pool from the live stormBlend',
        /sprayTint\(stormBlend\)/.test(jsx3368) && /spray\.mat\.color\.setRGB\(tint\.r/.test(jsx3368) && /spray\.mat\.opacity = tint\.opacity/.test(jsx3368))
}

// #4569 — droplet spray: one soft radial disk balloons into soap bubbles at
// chase-cam distance. The sprite must be a granular cluster: ≥5 seeded lobes
// inside the 64px sprite, baked from a fixed seed (zero Math.random —
// reproducible shots), and the pool size must stay small enough that the
// nearest particle never covers the shot. #6168 scout 2026-12-16 — the cluster
// is a COLUMN: lobes stacked down the stream axis, narrow across it. A ring of
// lobes (the #4569 bake) read at chase-cam size as white star stickers stuck
// on the water, worn by every hull across the bay.
{
    const artJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    const { SPRAY_LOBES } = await import('../src/games/TidalRush/art.js')
    ok('#4569 spray is a granular column: ≥5 lobes stacked down-stream, inside the sprite',
        SPRAY_LOBES.length >= 5 && SPRAY_LOBES.every((l) => {
            const dy = Math.abs(l.y - 32)
            return Math.abs(l.x - 32) <= 4 && dy + l.r <= 31 && l.r >= 3 && l.a > 0.3
        }) && Math.max(...SPRAY_LOBES.map((l) => l.y)) - Math.min(...SPRAY_LOBES.map((l) => l.y)) >= 20)
    // determinism the honest way: replay the documented mulberry32 seed and the
    // table must match byte-for-byte — reseed the bake and this trips.
    ok('#4569 the droplet bake rides the fixed seed (replayed here, reproducible)',
        (() => {
            const bake = () => {
                let s = 0x5eed1a17
                const rnd = () => {
                    s = (s + 0x6d2b79f5) | 0
                    let t = s
                    t = Math.imul(t ^ (t >>> 15), t | 1)
                    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
                    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
                }
                const out = []
                for (let i = 0; i < 6; i++) {
                    const a = rnd() * Math.PI * 2
                    const d = 12 + rnd() * 14
                    const y = 32 + (i - 2.5) * (6.5 + d * 0.10)
                    const x = 32 + Math.cos(a) * (2.0 + d * 0.06)
                    const r = Math.min(4.5 + rnd() * 6, 31 - Math.abs(y - 32))
                    out.push({ x, y, r, a: 0.5 + rnd() * 0.35 })
                }
                return out
            }
            const region = artJs.match(/export const SPRAY_LOBES[\s\S]*?\n\}\)\(\)/)
            return !!region && !/Math\.random/.test(region[0]) &&
                JSON.stringify(bake()) === JSON.stringify(SPRAY_LOBES)
        })())
    const sizeM = artJs.match(/size:\s*([\d.]+),\s*transparent:\s*true,\s*opacity:\s*0\.9/)
    ok('#4569 pool size caps the orb (size ≤ 0.34 — the balloon shrink)',
        sizeM !== null && parseFloat(sizeM[1]) <= 0.34)
}

// #8760 — ROOST STITCH: the roost base leaves along a lateral segment (the
// hull's contact rail) instead of one point, so consecutive bursts overlap
// into a curtain — not loose white ticks at chase distance (#8564 bullet 2,
// open since the 2026-12-17 scout, re-confirmed on all three surfaces by the
// 2026-12-18 slot-e scout leg). The stitch is pool math: pinned by spread
// (the stitched base spans its rail; the point base doesn't), by the cabinet
// passing `line` at exactly the two water sites (the nose sheet stays pinned
// to the event ring — the money moment keeps its single origin), and by the
// census: the denser fans never evict a money droplet (#6301 item 4's law)
// and the ambient ring keeps headroom at worst-case density.
{
    const { roostSpawn, spraySpawn, sprayStep, wakeSpray } = await import('../src/games/TidalRush/art.js')
    // fixture pool (house idiom, #3342): plain arrays, no ev0 → all-ambient.
    const mkPool = (n) => ({
        pos: new Float32Array(n * 3), life: new Float32Array(n),
        vel: new Float32Array(n * 3), wake: new Float32Array(n),
        n, cursor: 0, arm: 1, evictWake: 0, evictMoney: 0,
        geo: { attributes: { position: {} } }, // sprayStep's needsUpdate touch
    })
    // spread of the emission bases along the rail axis. Launch (0, -1) →
    // rail = +x; project every live particle and take the span.
    const railSpread = (opts) => {
        const sp = mkPool(600)
        for (let r = 0; r < 8; r++) roostSpawn(sp, 0, 0.2, 0, 0, -1, { count: 64, ...opts })
        const xs = []
        for (let i = 0; i < sp.n; i++) if (sp.life[i] > 0) xs.push(sp.pos[i * 3])
        return Math.max(...xs) - Math.min(...xs)
    }
    ok('#8760 the stitched roost base spans its rail — a ≥ 1.0 m curtain root, not a point burst',
        railSpread({ line: 1.2 }) >= 1.0)
    ok('#8760 unstitched, the base is the old point jitter — ≤ 0.55 m across',
        railSpread({}) <= 0.55)

    // the cabinet stitches exactly the two water sites; the nose sheet (event
    // ring) stays pinned.
    const jsx8760 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
    const sites = jsx8760.match(/roostSpawn\(spray,[\s\S]*?\}\)/g) || []
    const stitched = sites.filter((s) => /line:\s*1\.[02]/.test(s))
    ok('#8760 the sponson fan and transom roost stitch their bases; the nose sheet stays pinned',
        sites.length === 3 && stitched.length === 2 &&
            stitched.every((s) => /sideX|sternX/.test(s)) &&
            sites.some((s) => /event: true/.test(s) && !/line:/.test(s)))

    // census: the player hull's own planing pattern at worst-case density —
    // hard carve + full-throttle transom + wake arms + climb + trough bite on
    // their real cadences, 15 s of world time, plus the sparse money moments
    // (landing slap + nose sheet every 5 s). The money ring must stay
    // untouched (#6301 item 4) and the ambient ring must keep headroom.
    const cs = mkPool(700)
    cs.ev0 = 700 - Math.min(256, Math.max(128, 700 >> 2)) // 544 — the real reservation
    cs.cursorE = cs.ev0
    let peak = 0
    for (let tick = 0; tick < 900; tick++) {
        if (tick % 3 === 0) wakeSpray(cs, 0, 0.05, -2, 0, 1.8) // wake arms, ~60 km/h
        if (tick % 3 === 0) roostSpawn(cs, 0, 0.18, -2, 0, -0.8, // transom roost, full throttle
            { count: 7, speed: 5.5, lift: 3.6, cone: 0.7, life: 0.6, line: 1.2 })
        if (tick % 2 === 0) roostSpawn(cs, 0.8, 0.22, 0, -0.9, -0.4, // sponson fan, hard carve
            { count: 8, speed: 6.75, lift: 4.2, cone: 0.5, life: 0.55, line: 1.0 })
        if (tick % 3 === 0) spraySpawn(cs, 0, 0.14, 1.8, 2, 0.75, 2.6, false, 0.45) // climb spray
        if (tick % 3 === 0) spraySpawn(cs, 0, 0.12, 2.0, 3, 0.8, 2.8, false, 0.5) // trough bite
        if (tick % 300 === 150) { // the money moment: landing slap + nose sheet
            spraySpawn(cs, 0, 0.2, 0, 30, 3.4, 5.0, false, 0, true)
            spraySpawn(cs, 0, 0.15, 0, 12, 0.45, 6.4, false, 0.85, true)
            roostSpawn(cs, 0, 0.16, 1.6, 0, 1, { count: 10, speed: 4.5, lift: 3.4, cone: 0.45, life: 0.6, event: true })
        }
        sprayStep(cs, 1 / 60)
        if (tick % 30 === 0) {
            let live = 0
            for (let i = 0; i < cs.ev0; i++) if (cs.life[i] > 0) live++
            peak = Math.max(peak, live)
        }
    }
    ok('#8760 census: the denser fans never evict a money droplet — evictMoney stays 0',
        cs.evictMoney === 0)
    ok('#8760 census: ambient headroom holds at worst-case density (peak < 420 of 544 slots)',
        peak < 420)
}

// #8775 item 3: the NEAR-CAMERA DISSOLVE. A rival roosting past within a few
// metres of the low chase cam used to throw droplets that project ABOVE the
// horizon — stray white ticks in the sky (README honest-gap 3). Droplets
// inside SPRAY_NEAR_R of the lens now burn their remaining life faster (the
// closer, the harder; zero burn at the rim, so the handoff is seamless). The
// player's own spray fires from the hull ~8 m ahead of the chase cam: outside
// the radius, untouched. The camera-less step is byte-identical — every
// fixture, census and hash law above rides on that.
{
    const { sprayStep } = await import('../src/games/TidalRush/art.js')
    const mkDrop = (rows) => ({
        pos: new Float32Array(rows.length * 3), life: new Float32Array(rows.length),
        vel: new Float32Array(rows.length * 3), wake: new Float32Array(rows.length),
        n: rows.length, cursor: 0, arm: 1, evictWake: 0, evictMoney: 0,
        geo: { attributes: { position: {} } },
    })
    // three droplets, identical launch (vy = 1): 2 m from the lens (inside
    // R), 9 m (outside R, inside the player-spray band), 42 m (far beyond).
    const rows = [[0, 2.4, 2], [0, 2.4, 9], [0, 2.4, 42]]
    const cam = { x: 0, y: 2.4, z: 0 }
    const fill = (sp) => rows.forEach((r, i) => {
        sp.pos[i * 3] = r[0]; sp.pos[i * 3 + 1] = r[1]; sp.pos[i * 3 + 2] = r[2]
        sp.life[i] = 1; sp.vel[i * 3 + 1] = 1
    })
    const sp = mkDrop(rows); fill(sp)
    for (let t = 0; t < 30; t++) sprayStep(sp, 1 / 60, cam)  // 0.5 s
    ok('#8775 a droplet at the lens burns out — the rival roost tick cannot reach sky height',
        sp.life[0] <= 0 && sp.life[1] > 0 && sp.life[2] > 0,
        `near=${sp.life[0]} mid=${sp.life[1]} far=${sp.life[2]}`)
    ok('#8775 the dissolve stops at the rim — droplets outside R age by dt only',
        Math.abs(sp.life[1] - 0.5) < 1e-5 && Math.abs(sp.life[2] - 0.5) < 1e-5,
        `mid=${sp.life[1]} far=${sp.life[2]}`)
    // no cam → the near droplet survives: plain dt ageing, the old behavior.
    const sp2 = mkDrop(rows); fill(sp2)
    for (let t = 0; t < 30; t++) sprayStep(sp2, 1 / 60)
    ok('#8775 sprayStep without a cam ages every droplet by dt only (the old step)',
        Math.abs(sp2.life[0] - 0.5) < 1e-5 && Math.abs(sp2.life[1] - 0.5) < 1e-5
        && Math.abs(sp2.life[2] - 0.5) < 1e-5,
        `l=${sp2.life[0]} ${sp2.life[1]} ${sp2.life[2]}`)
    // a far cam dissolves nothing and leaves the bytes untouched: the radius
    // is a sphere around the lens, and the no-cam path is the old path.
    const sp3 = mkDrop(rows); fill(sp3)
    for (let t = 0; t < 30; t++) sprayStep(sp3, 1 / 60, { x: 0, y: 2.4, z: 500 })
    ok('#8775 a far cam is byte-identical to no cam — the radius is local',
        sp3.life[0] === sp2.life[0] && sp3.life[1] === sp2.life[1] && sp3.life[2] === sp2.life[2])
}

// #8775 item 2: the SHEET ALPHA. A 2–6 droplet burst compresses into a few
// pixels 20+ m out, so the far roost fan scattered into loose white ticks even
// after the #8760 stitch closed the curtain root (README honest-gap 2, the
// bullet's own second option: a distance-domain sheet alpha that thickens with
// compression). The per-particle alpha now rides the distance: 1 inside
// SPRAY_SHEET_NEAR (the player's own spray, ~8 m ahead of the chase cam,
// untouched), ramping to SPRAY_SHEET_GAIN at SPRAY_SHEET_FAR, where the
// additive overlaps accumulate into one coherent sheet. Death resets alpha to
// 1 so a recycled slot restarts clean, and a camera-less step never writes
// alpha at all — the pool renders byte-identical.
{
    const { sprayStep, SPRAY_SHEET_NEAR, SPRAY_SHEET_FAR, SPRAY_SHEET_GAIN } =
        await import('../src/games/TidalRush/art.js')
    const mkDrop = (rows) => ({
        pos: new Float32Array(rows.length * 3), life: new Float32Array(rows.length),
        vel: new Float32Array(rows.length * 3), wake: new Float32Array(rows.length),
        col: new Float32Array(rows.length * 4).fill(1),
        n: rows.length, cursor: 0, arm: 1, evictWake: 0, evictMoney: 0,
        geo: { attributes: { position: {}, color: {} } },
    })
    // four droplets on the cam axis: 7 m (inside NEAR), 16 m (mid-ramp),
    // 30 m (past FAR), and a dying one at 30 m with 0.01 s of life left.
    const rows = [[0, 0, 7], [0, 0, 16], [0, 0, 30], [0, 0, 30]]
    const cam = { x: 0, y: 0, z: 0 }
    const sp = mkDrop(rows)
    rows.forEach((r, i) => {
        sp.pos[i * 3] = r[0]; sp.pos[i * 3 + 1] = r[1]; sp.pos[i * 3 + 2] = r[2]
        sp.life[i] = i === 3 ? 0.01 : 1
    })
    sprayStep(sp, 1 / 60, cam)
    const a = (i) => sp.col[i * 4 + 3]
    ok('#8775 sheet alpha: inside SPRAY_SHEET_NEAR the droplet renders at alpha 1 (the player-spray band)',
        a(0) === 1, `near=${a(0)}`)
    const midLaw = 1 + (SPRAY_SHEET_GAIN - 1) * (16 - SPRAY_SHEET_NEAR) / (SPRAY_SHEET_FAR - SPRAY_SHEET_NEAR)
    ok('#8775 sheet alpha: the mid fan rides the linear ramp (thickens with compression)',
        Math.abs(a(1) - midLaw) < 1e-6 && a(0) < a(1) && a(1) < a(2),
        `near=${a(0)} mid=${a(1)} far=${a(2)}`)
    ok('#8775 sheet alpha: past SPRAY_SHEET_FAR the droplet rides full gain — the compressed fan accumulates into a sheet',
        Math.abs(a(2) - SPRAY_SHEET_GAIN) < 1e-6 && SPRAY_SHEET_GAIN > 1, `far=${a(2)}`)
    ok('#8775 sheet alpha: a dying droplet resets to 1 — the recycled slot restarts clean',
        sp.life[3] <= 0 && a(3) === 1 && sp.pos[3 * 3 + 1] === -40,
        `life=${sp.life[3]} alpha=${a(3)}`)
    // no cam → no alpha writes at all: the byte-identical camera-less path.
    const sp2 = mkDrop(rows)
    rows.forEach((r, i) => {
        sp2.pos[i * 3] = r[0]; sp2.pos[i * 3 + 1] = r[1]; sp2.pos[i * 3 + 2] = r[2]
        sp2.life[i] = 1
    })
    sprayStep(sp2, 1 / 60)
    let allOne = true
    for (let i = 0; i < rows.length; i++) if (sp2.col[i * 4 + 3] !== 1) allOne = false
    ok('#8775 sheet alpha: a camera-less step writes nothing — every alpha stays 1',
        allOne)
    // a fixture WITHOUT col (the pre-item-2 hand-built pools) steps untouched.
    const sp3 = mkDrop(rows)
    delete sp3.col
    rows.forEach((r, i) => { sp3.pos[i * 3 + 2] = r[2]; sp3.life[i] = 1 })
    sprayStep(sp3, 1 / 60, cam)
    ok('#8775 sheet alpha: a col-less fixture skips the ramp — no crash, life still ages',
        Math.abs(sp3.life[0] - (1 - 1 / 60)) < 1e-6)
}

// #12891 — ROOST CURTAIN: the thrown sheet under the grain. The roost's four
// render laws are pinned and correct, but points do not knit at chase distance:
// 2–8 droplet bursts project to 1–3 px ticks and additive only accumulates where
// particles overlap, so the bay read as confetti beside a knitted wake ribbon.
// The curtain is one surface per emission — base on the water at the burst's
// stitch point, top thrown along the launch and leaning further aft as the arc
// falls, brightness fading tip-first on the wake's own (1−t)² law — overlapped
// along the hull's path into one thrown sheet knitted to the foam V, with the
// grain (#4569/#8760/#9884/#8775) riding on top byte-identical. Camera-less step
// keeps the world plane (width = the throw's own perpendicular); the browser
// passes the lens and the width turns to face it. Fixture idiom: hand-built,
// house-style (#3342) — the THREE mesh itself is browser-only, like makeSpray's.
{
    const { curtainPush, curtainStep, curtainClear } = await import('../src/games/TidalRush/art.js')
    const mkCur = (n) => ({
        secs: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, dx: 0, dz: -1, hw: 0.5, h: 0.8, shear: 1.4, life: 0.68, age: 1e9, b: 0 })),
        n, cursor: 0,
        geo: {
            attributes: {
                position: { array: new Float32Array(n * 4 * 3), needsUpdate: false },
                color: { array: new Float32Array(n * 4 * 3), needsUpdate: false },
            },
        },
    })
    // 1. the root has WIDTH: one section, one step — the base pair spans 2·hw on the water
    const cu = mkCur(4)
    curtainPush(cu, 0, 0.02, 0, 0, -1, 1, { hw: 0.8 })
    curtainStep(cu, 1 / 60)
    const pos = cu.geo.attributes.position.array
    const span = Math.hypot(pos[3] - pos[0], pos[5] - pos[2])
    ok('#12891 the curtain root spans its rail — a 1.6 m stitched sheet, not a point burst',
        span > 1.5 && Math.abs(pos[1] - 0.02) < 1e-9 && Math.abs(pos[4] - 0.02) < 1e-9,
        `span=${span}`)
    // 2. the throw leans WITH AGE: the top pair travels along the launch, further every step
    const topOff = () => {
        const p = cu.geo.attributes.position.array
        return Math.hypot(p[6] - p[0], p[8] - p[2])
    }
    const o1 = topOff()
    for (let i = 0; i < 30; i++) curtainStep(cu, 1 / 60)
    const o2 = topOff()
    ok('#12891 the sheet leans further aft as the arc falls — the throw grows with age',
        o2 > o1 + 0.2 && o1 > 0, `o1=${o1.toFixed(3)} o2=${o2.toFixed(3)}`)
    // 3. the tip fades: past its life the section carries zero color — additive
    //    black adds no light, so the dissolve needs no draw-range surgery
    for (let i = 0; i < 30; i++) curtainStep(cu, 1 / 60)
    ok('#12891 a dead section carries zero brightness — the dissolve is light, not geometry',
        Math.max(...cu.geo.attributes.color.array) === 0)
    // 4. the ring is bounded: pushing past n recycles, never grows
    const cu2 = mkCur(4)
    for (let i = 0; i < 9; i++) curtainPush(cu2, i, 0, 0, 1, 0, 1, {})
    ok('#12891 the section ring recycles — n sections, never n+pushes',
        cu2.secs.length === 4 && cu2.cursor === 9 % 4)
    // 5. the reset parks every section dead beside sprayClear (#10005's law, the curtain's twin)
    curtainClear(cu2)
    curtainStep(cu2, 1 / 60)
    ok('#12891 curtainClear parks every section — the next race opens on clean water',
        Math.max(...cu2.geo.attributes.color.array) === 0)
    // 6. the cabinet drives the curtain at exactly the three roost emission
    //    sites, steps it with the lens, and clears it at both resets
    const jsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
    const pushes = jsx.match(/curtainPush\(curtains\[c\.id\]/g) || []
    ok('#12891 the curtain rides the three roost emission sites and steps with the lens',
        pushes.length === 3 && /curtainStep\(cu, DT, camera\.position\)/.test(jsx)
        && (jsx.match(/curtains\.forEach\(curtainClear\)/g) || []).length === 2)
}

// 6d. the two moments (#3351): launch POP and touchdown ABSORB — cosmetic
// windows set from sim signals at the event itself. The rider's jump/land pose
// rides them; pads, wire, hash, scores untouched (#3280 cosmetic kind).
{
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const clamp01 = (n) => Math.min(1, Math.max(0, n))

    // Hash purity: the moments live OFF the wire — set them by hand, re-hash,
    // identical. A hash that drifts with a pose would split boxes on art.
    const gh = makeGame(11)
    for (let t = 0; t < 120; t++) step(gh, idle)
    const h0 = stateHash(gh)
    gh.crafts[0].pop = 1; gh.crafts[0].absorb = 1
    ok('#3351 pop/absorb are cosmetic: hand-set them, the hash does not move',
        stateHash(gh) === h0)

    // Absorb scales with the sink and saturates: a kissing wave barely bends,
    // a 6 m/s drop takes it all. Depth is read BEFORE vy is wiped (the
    // #3280 lastLand reason), approx-checked one tick early at the crossing.
    const sinkLand = (vy, lift) => {
        const g = makeGame(7)
        for (let t = 0; t < 92; t++) step(g, idle)
        const p = g.crafts[0]
        p.airborne = true; p.vy = vy; p.y = heightAt(p.x, p.z, g.t, g.seaCur) + lift
        let vyPrev = vy
        for (let t = 0; t < 260; t++) {
            step(g, idle)
            if (!p.airborne) return { absorb: p.absorb, vyPrev }
            vyPrev = p.vy
        }
        return { absorb: -1, vyPrev: 0 }
    }
    const soft = sinkLand(1.0, 0.5)
    const hard = sinkLand(-5.5, 3.0)
    ok('#3351 touchdown sets absorb from the sink — hard lands saturate at 1',
        hard.absorb === 1,
        `absorb=${hard.absorb}`)
    ok('#3351 a gentle splash absorbs gently (soft < hard, soft < 1)',
        soft.absorb >= 0 && soft.absorb < hard.absorb && soft.absorb < 1,
        `soft=${soft.absorb} hard=${hard.absorb}`)
    ok('#3351 absorb matches the sink law (clamp(-vy/6)) at the crossing',
        Math.abs(hard.absorb - clamp01(-hard.vyPrev / 6)) <= 0.05
        && Math.abs(soft.absorb - clamp01(-soft.vyPrev / 6)) <= 0.05,
        `hard=${hard.absorb} vyPrev=${hard.vyPrev.toFixed(2)} soft=${soft.absorb}`)
    // window decay, both moments, on dedicated grounded hulls (a re-launch
    // must not reset the meter mid-probe): strictly monotone WHILE ALIVE and
    // dead inside the window. (Strict decrease into the zero steady-state is
    // the trap — `0 < 0` is false; and the FP remainder of repeated −0.04 is
    // what ~2 decimal rounding has always smoothed on this path.)
    const windowDies = (g, c, field, ticks) => {
        c[field] = 1
        let mono = true, prev = 1, zeroAt = -1
        for (let t = 0; t < ticks; t++) {
            step(g, idle)
            if (prev > 0 && !(c[field] < prev)) mono = false
            prev = c[field]
            if (zeroAt < 0 && c[field] === 0) zeroAt = t
        }
        return { mono, zeroAt }
    }
    const gd = makeGame(7)
    const aw = windowDies(gd, gd.crafts[0], 'absorb', 24)
    ok('#3351 the absorb window fades on schedule (monotone while alive, zero by ~0.36 s)',
        aw.mono && aw.zeroAt >= 0 && aw.zeroAt <= 23, JSON.stringify(aw))
    const gpw = makeGame(9)
    const pw = gpw.crafts[0]
    const pwres = windowDies(gpw, pw, 'pop', 27)
    ok('#3351 the pop window fades on schedule (monotone while alive, zero by ~0.45 s)',
        pwres.mono && pwres.zeroAt >= 0 && pwres.zeroAt <= 26, JSON.stringify(pwres))

    // bounds across a seeded autopilot run — every moment honest, 0..1, and
    // both moments actually happen in one lap of the bay.
    const gb = makeGame(5)
    let launches = 0, sawPop = 0, sawAbsorb = 0, outOfBounds = 0, maxPop = 0
    const launchLog = []
    const prevAirB = gb.crafts.map(() => false)
    for (let t = 0; t < 4200; t++) {
        step(gb, idle)
        gb.crafts.forEach((c, i) => {
            if (c.pop < 0 || c.pop > 1 || c.absorb < 0 || c.absorb > 1) outOfBounds++
            if (c.airborne && !prevAirB[i]) { launches++; if (c.pop > 0) sawPop++; if (c.pop > maxPop) maxPop = c.pop; launchLog.push({ vy: c.vy, pop: c.pop, hop: c.hopAir }) }
            if (!c.airborne && prevAirB[i] && c.absorb > 0) sawAbsorb++
            prevAirB[i] = c.airborne
        })
    }
    ok('#3351 autopilot bay: every launch pops — no honest air is missed',
        outOfBounds === 0 && launches === sawPop && launches > 4 && maxPop >= 0.5,
        `launches=${launches} pop=${sawPop} max=${maxPop.toFixed(2)} oob=${outOfBounds}`)
    // rung 38 (#6808): the pop grades on the hull's spring — every SEND launch
    // obeys the band law exactly, the sound crossing is honest (pop >= 0.3 iff
    // vy >= 1.68), chatter sits at the floor, and full pop is a minority again
    // (the old law put every launch at >= 0.76, median 1.00 — wallpaper).
    // #7041: the pack now skips — a hop rides the same airborne edge as a
    // send. The band law is the SEND law (the kicker launch grades on the
    // spring); a hop is the skip's own verb (#6969): floor pop, HOP_VY
    // takeoff — pinned below, out of the send census.
    const P_LO = 1.2, P_HI = 2.8, P_FLOOR = 0.12
    const sends = launchLog.filter((L) => !L.hop)
    const hops = launchLog.filter((L) => L.hop)
    let lawBad = 0, crossingBad = 0, floorHits = 0, fullPop = 0
    for (const L of sends) {
        const want = Math.max(P_FLOOR, Math.min(1, Math.max(0, (L.vy - P_LO) / (P_HI - P_LO))))
        if (Math.abs(L.pop - want) > 1e-9) lawBad++
        if ((L.pop >= 0.3) !== (L.vy >= P_LO + 0.3 * (P_HI - P_LO))) crossingBad++
        if (L.vy < P_LO) floorHits++
        if (L.pop >= 0.99) fullPop++
    }
    ok('rung 38: every SEND launch obeys the graded pop law exactly (band 1.2..2.8, floor 0.12)',
        sends.length > 4 && lawBad === 0, `launches=${launchLog.length} sends=${sends.length} bad=${lawBad}`)
    ok('rung 38: the takeoff sound crosses at vy >= 1.68 — chatter stays silent',
        crossingBad === 0, `sends=${sends.length} crossingBad=${crossingBad}`)
    ok('hop #7041: every hop launch is the skip\'s own contract — floor pop, HOP_VY takeoff',
        hops.length > 0 && hops.every((L) => L.pop === P_FLOOR && L.vy === HOP_VY),
        `hops=${hops.length}`)
    ok('rung 38: saturation cured — chatter pops the floor, full pop is a minority',
        floorHits > 0 && fullPop * 2 < sends.length,
        `floor=${floorHits} full=${fullPop}/${sends.length}`)
    ok('#3351 autopilot bay: sink-driven landings absorb for real',
        sawAbsorb > 2, `absorb=${sawAbsorb}`)

    // stateOf carries both for the harness/HUD, rounded like its neighbours.
    const gs0 = stateOf(gb)
    ok('#3351 stateOf reports pop/absorb (rounded, 0..1)',
        typeof gs0.pop === 'number' && typeof gs0.absorb === 'number'
        && gs0.pop >= 0 && gs0.pop <= 1 && gs0.absorb >= 0 && gs0.absorb <= 1,
        JSON.stringify({ pop: gs0.pop, absorb: gs0.absorb }))

    // #3357 item 2 — the head must not punch twice. The torso (lean) already
    // sinks by land+absorb; the head may only lag a little on the body signal
    // and must NOT translate on absorb (that lands as the helmet NOD instead).
    // Before this fix the head rode skiJolt 0.17 AND absorb 0.12 → ~0.68 sink
    // on a handstand slam. These pins freeze the split: body=sink, helmet=nod.
    {
        const jsxPose = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
        const hp = jsxPose.match(/headPivot\.position\.y\s*=\s*1\.62([^;\n]+)/)
        ok('#3357 the head sinks once — absorb never translates the helmet (#3357 item 2)',
            !!hp && !/absorb/.test(hp[1]),
            hp ? hp[1].trim() : 'headPivot.position.y line not found')
        const lag = hp && hp[1].match(/-\s*([\d.]+)\s*\*\s*skiJolt/)
        ok('#3357 the head lag is a lag, not a second body-sink (skiJolt coeff ≤ 0.10)',
            !!lag && parseFloat(lag[1]) <= 0.10,
            lag ? `skiJolt=${lag[1]}` : 'no skiJolt lag term on the head')
        // absorb still READS on the helmet — as a nod (rotation.x), the one
        // landing moment the head owns on its own.
        const hr = jsxPose.match(/headPivot\.rotation\.x\s*=\s*([^;\n]+)/)
        ok('#3357 absorb still reads as the helmet nod (rotation.x keeps its absorb term)',
            !!hr && /\+\s*([\d.]+)\s*\*\s*absorb/.test(hr[1]),
            hr ? hr[1].trim() : 'headPivot.rotation.x line not found')
    }

    // #3357 item 1 — the takeoff pop must survive the chase cam (~9 m, phone
    // widths). The #6168 rider-limb chain redistributes it: the HIP pushes, the
    // RISE lifts, the TOE points — each term pinned above the level that reads
    // as nothing at distance. The sim's decay window is NOT touched here (that
    // would be gameplay), only the distribution is. The knee is pinned straight
    // on pop by construction (no knee term rides pop) and folds ONLY on absorb
    // and tuck — the two moments pay through different joints.
    {
        const jsxPose2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
        const lbR = jsxPose2.match(/lowerBody\.rotation\.x\s*=\s*[^;\n]*\+\s*([\d.]+)\s*\*\s*pop/)
        ok('#3357 the pop hip push reads at the chase cam (≥ 0.14)',
            !!lbR && parseFloat(lbR[1]) >= 0.14,
            lbR ? `hip kick=${lbR[1]}` : 'no pop term on lowerBody.rotation.x')
        const lbY = jsxPose2.match(/lowerBody\.position\.y\s*=\s*[^;\n]*\+\s*([\d.]+)\s*\*\s*pop/)
        ok('#3357 the pop rise reads at the chase cam (≥ 0.15)',
            !!lbY && parseFloat(lbY[1]) >= 0.15,
            lbY ? `rise=${lbY[1]}` : 'no pop term on lowerBody.position.y')
        const ftR = jsxPose2.match(/foot\.rotation\.x\s*=\s*([\d.]+)\s*\*\s*pop/)
        ok('#6168 the pop toe point reads at the chase cam (≥ 0.35)',
            !!ftR && parseFloat(ftR[1]) >= 0.35,
            ftR ? `toe=${ftR[1]}` : 'no pop term on foot.rotation.x')
        const knA = jsxPose2.match(/knee\.rotation\.x\s*=\s*-\([^;\n]*\+\s*([\d.]+)\s*\*\s*absorb/)
        ok('#6168 the absorb knee fold reads at the chase cam (≥ 0.25)',
            !!knA && parseFloat(knA[1]) >= 0.25,
            knA ? `fold=${knA[1]}` : 'no absorb term on knee.rotation.x')
        const knT = jsxPose2.match(/knee\.rotation\.x\s*=\s*-\(\s*([\d.]+)\s*\*\s*tk/)
        ok('#6168 the tuck folds the knee into the bike tuck (≥ 0.4)',
            !!knT && parseFloat(knT[1]) >= 0.4,
            knT ? `tuck=${knT[1]}` : 'no tk term on knee.rotation.x')
        // the knee owns NO pop term — a pop and a fast pop keep the same
        // straight knee; only the hip, rise and toe carry the moment.
        const knP = jsxPose2.match(/knee\.rotation\.x\s*=\s*[^;\n]+/)
        ok('#6168 the knee carries no pop term — pop stays a straight-leg extension',
            !!knP && !/\bpop\b/.test(knP[0]),
            knP ? knP[0].trim() : 'no knee.rotation.x line')
    }
}

// #6168 BAY SERIES — the WR64-faithful championship law. series.js is pure,
// so the season can be pinned end to end: the real table, the seeded schedule,
// the settle order, the carry, the tie-break chain — and then the shell's
// wiring, so the season can't be silently unwound from the race screen.
{
    // the law itself: WR64 pays 7/4/2 (4th = 1 lives in the comment; our field
    // is three hulls), four races, and the safety valve is world seconds.
    ok('#6168 the WR64 table (7/4/2), 4 races and the 90 s settle cap are the law',
        GP_RACES === 4 && JSON.stringify(GP_POINTS) === '[7,4,2]' && SETTLE_CAP_S === 90,
        `points=${JSON.stringify(GP_POINTS)} races=${GP_RACES} cap=${SETTLE_CAP_S}`)

    // the schedule: same base → same season, everywhere; bays alternate from
    // the picked bay; every race rides a distinct course seed.
    let schedOk = true
    let schedNote = ''
    for (const base of [0, 1, 7, 777, 4294967295]) {
        const seeds = seriesSeeds(base)
        if (new Set(seeds).size !== 4 || seeds.some((s) => s === 0 || !Number.isInteger(s))) { schedOk = false; schedNote = `base ${base}: seeds not 4 distinct uint32` ; break }
        if (JSON.stringify(seeds) !== JSON.stringify(seriesSeeds(base))) { schedOk = false; schedNote = `base ${base}: not deterministic`; break }
        for (const start of ['sunny', 'storm']) {
            const sr = createSeries(base, start)
            const wantBays = [start, start === 'sunny' ? 'storm' : 'sunny', start, start === 'sunny' ? 'storm' : 'sunny']
            if (sr.schedule.map((r) => r.bay).join() !== wantBays.join()) { schedOk = false; schedNote = `base ${base} start ${start}: bays ${sr.schedule.map((r) => r.bay)}`; break }
            if (sr.schedule.map((r) => r.seed).join() !== seeds.join()) { schedOk = false; schedNote = `base ${base} start ${start}: schedule seeds drift`; break }
        }
    }
    if (seriesBays('sunny').join() !== 'sunny,storm,sunny,storm' || seriesBays('storm').join() !== 'storm,sunny,storm,sunny') { schedOk = false; schedNote = 'seriesBays does not alternate from the picked bay' }
    ok('#6168 the season schedule is deterministic, seeded and bay-alternating', schedOk, schedNote)

    // the settle order: finished hulls swift-course-first (ties by seat), the
    // never-crossed follow by progress rank — the room-podium law extended.
    const settled = settleOrder([
        { id: 2, finished: true, finishT: 100, rank: 2 },
        { id: 0, finished: true, finishT: 100, rank: 1 },
        { id: 1, finished: true, finishT: 95, rank: 3 },
        { id: 5, finished: false, finishT: 0, rank: 2 },
        { id: 3, finished: false, finishT: 0, rank: 1 },
    ])
    ok('#6168 settle order: swift first (seat tie-break), unfinished by rank last',
        settled.join() === '1,0,2,3,5', settled.join())

    // the carry: two races through the law, exact points, wins and best times.
    const sr2 = createSeries(31337, 'sunny')
    const mkRows = (order, times) => order.map((id, i) => ({ id, name: ['KAI', 'MAKO', 'TUNDRA'][id], finishT: times[i], score: 5000 - i * 100, finished: true }))
    awardRace(mkRows([0, 1, 2], [90, 95, 99]), sr2.standings)
    sr2.results.push({ race: 0 }); sr2.race = 1
    awardRace(mkRows([1, 0, 2], [91, 94, 98]), sr2.standings)
    sr2.results.push({ race: 1 })
    const t2 = standingsTable(sr2.standings, ['KAI', 'MAKO', 'TUNDRA'])
    ok('#6168 points carry exactly (7/4/2 per race) with wins and best times',
        t2.map((r) => `${r.name}:${r.pts}/${r.wins}/${r.best}`).join() === 'KAI:11/1/90,MAKO:11/1/91,TUNDRA:4/0/98',
        t2.map((r) => `${r.name}:${r.pts}/${r.wins}/${r.best}`).join())

    // the tie-break chain, crafted: pts down → wins down → best time up →
    // seat up; a hull that never finished loses the time tie to any that did.
    const tie = standingsTable({ 0: { pts: 10, wins: 1, best: 100 }, 1: { pts: 10, wins: 2, best: 90 }, 2: { pts: 10, wins: 0, best: 95 } }, ['A', 'B', 'C'])
    const tie2 = standingsTable({ 0: { pts: 10, wins: 0, best: Infinity }, 1: { pts: 10, wins: 0, best: 99 } }, ['A', 'B'])
    const tie3 = standingsTable({ 2: { pts: 9, wins: 0, best: 90 }, 1: { pts: 9, wins: 0, best: 90 } }, ['A', 'B', 'C'])
    ok('#6168 standings tie-breaks: wins, then best time, then seat; DNF loses time',
        tie.map((r) => r.id).join() === '1,0,2' && tie2.map((r) => r.id).join() === '1,0' && tie3.map((r) => r.id).join() === '1,2',
        `${tie.map((r) => r.id)} ${tie2.map((r) => r.id)} ${tie3.map((r) => r.id)}`)

    // a full scripted season: KAI takes races 1-2, MAKO 3-4 — level on points
    // AND wins, so the best-time tie decides the crown; points sum to 4×13.
    const sr4 = createSeries(777, 'sunny')
    const season = [[[0, 1, 2], [90, 95, 99]], [[0, 1, 2], [91, 96, 100]], [[1, 0, 2], [92, 97, 101]], [[1, 0, 2], [93, 98, 102]]]
    for (const [order, times] of season) {
        awardRace(mkRows(order, times), sr4.standings)
        sr4.results.push({ race: sr4.race }); sr4.race += 1
    }
    const t4 = standingsTable(sr4.standings, ['KAI', 'MAKO', 'TUNDRA'])
    ok('#6168 a scripted 4-race season crowns the best-time champion and conserves points',
        seriesDone(sr4) && champion(t4).name === 'KAI' && champion(t4).pts === 22 && t4.reduce((a, r) => a + r.pts, 0) === 52,
        `done=${seriesDone(sr4)} champ=${champion(t4) && champion(t4).name}/${champion(t4) && champion(t4).pts} total=${t4.reduce((a, r) => a + r.pts, 0)}`)

    // the shell wiring: the settle check rides all three step sites, the key
    // paths route through seriesAdvance, and the hero's finish anchors the cap.
    const jsxS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
    const settleCalls = (jsxS.match(/checkSeriesSettle\(\)/g) || []).length
    ok('#6168 the settle check is wired at all three step sites (simTick, autoDrive, contract tick)',
        settleCalls >= 3, `checkSeriesSettle() call sites: ${settleCalls}`)
    ok('#6168 both key paths route the series sheet through seriesAdvance',
        // #6513: the tap site's gate grew a block (the seat-press sweep rides
        // inside it, screen-guarded like the keyboard site) — the law is the
        // gate, not the one-liner: seriesAdvance() still returns before any
        // other tap logic (rung-49 precedent: pin the law, say so in the PR).
        jsxS.includes('if (seriesAdvance()) {') && jsxS.includes('if (seriesAdvance(e.code)) {'),
        'startRaceRef / onKeyDown gating missing')
    ok('#6168 the hero finish anchors the settle cap and keeps the field racing',
        // #9165: the anchor moved from drain-time gs.t to the booked finishT —
        // the crossing tick's own time, the same source the sheet prints.
        jsxS.includes('heroFinishTRef.current = finishT') && jsxS.includes('THE FIELD RACES ON'),
        'finish handler does not anchor the season wait')
    // #9165: the finish card books ONE time — the event hull's finishT. The
    // header (result.t), the saved TT best and the ▼margin (result.tt.t) all
    // read the crossing tick, never drain-time gs.t: on a catch-up frame the
    // drain lands ticks late and one race showed two times (header vs the
    // FIELD RESULT row, which always printed finishT).
    // #9848 bullet 2 grew the tt literal with the splits book (splits of this
    // run + the book they are measured against); the pinned fragment keeps the
    // #9165 law (t: finishT on the card) and adds the splits clause — the book
    // is read at the line BEFORE the record save overwrites it, so the deltas
    // are against the run this one just beat.
    ok('#9165 the finish card books the hero own finishT — header, TT best and margin read the crossing tick, never drain-time gs.t',
        jsxS.includes('const finishT = her && her.finished ? her.finishT : gs.t')
            && jsxS.includes('const record = prev == null || finishT < prev')
            && jsxS.includes('saveTTBest(course.key, finishT)')
            && jsxS.includes('tt = { record, prev, name: course.name, t: finishT, streak,')
            && jsxS.includes('const prevSplits = loadTTSplits(course.key)')
            && jsxS.includes('splits: runSplitsRef.current.slice(), prevSplits }')
            && jsxS.includes('setResult({ place: gs.rank, t: finishT')
            && !jsxS.includes('setResult({ place: gs.rank, t: gs.t'),
        'finish card still books drain-time gs.t — one race, two times')
}

// #6168 slice 2 — THE CUT: the WR64 qualification law. At the season
// midpoint the bottom hull on the carried table is struck from the
// championship; a hero cut ends the season, a CPU cut shrinks the field
// for the back half. Pure law first, then the grid, then the shell wiring.
{
    ok('#6168 THE CUT is the midpoint law, carried on the series state',
        CUT_RACE === 2 && createSeries(9, 'sunny').out.length === 0 && createSeries(9, 'sunny').eliminated === false,
        `CUT_RACE=${CUT_RACE}`)

    // the cut timing, pure: null before the midpoint, the table's bottom at
    // it, null after — and never twice. Races 1-2 pay KAI 14, MAKO 6/best 95,
    // TUNDRA 6/best 96 → the best-time tie puts TUNDRA (seat 2) at the bottom.
    const cutSr = createSeries(1234, 'sunny')
    const cutBefore = theCut(cutSr) === null
    awardRace([{ id: 0, finishT: 90 }, { id: 1, finishT: 95 }, { id: 2, finishT: 99 }], cutSr.standings)
    cutSr.results.push({ race: 0 })
    const cutAfterOne = theCut(cutSr) === null
    awardRace([{ id: 0, finishT: 91 }, { id: 2, finishT: 96 }, { id: 1, finishT: 98 }], cutSr.standings)
    cutSr.results.push({ race: 1 })
    const cutId = theCut(cutSr)
    cutSr.out = [cutId]
    const cutTwice = theCut(cutSr) === null
    cutSr.results.push({ race: 2 })
    ok('#6168 THE CUT fires once, at the midpoint, on the table bottom',
        cutBefore && cutAfterOne && cutId === 2 && cutTwice && theCut(cutSr) === null,
        `before=${cutBefore}/${cutAfterOne} cut=${cutId} once=${cutTwice} after3=${theCut(cutSr)}`)

    // a hero at the bottom is the cut — seat 0, the ELIMINATED path, pinned pure.
    const heroSr = createSeries(555, 'storm')
    awardRace([{ id: 2, finishT: 90 }, { id: 1, finishT: 95 }, { id: 0, finishT: 99 }], heroSr.standings)
    heroSr.results.push({ race: 0 })
    awardRace([{ id: 1, finishT: 91 }, { id: 2, finishT: 96 }, { id: 0, finishT: 98 }], heroSr.standings)
    heroSr.results.push({ race: 1 })
    ok('#6168 a hero at the bottom is the cut — the season ends (ELIMINATED law)',
        theCut(heroSr) === 0, `cut=${theCut(heroSr)}`)

    // the grid: the struck seat never lines up; survivors keep their FIXED
    // spawn slot; the default roster is the full field, byte-for-byte.
    const full = makeGame(77, 'sunny')
    const cutField = makeGame(77, 'sunny', [1])
    const defaultField = makeGame(77, 'sunny', [])
    const fullBy = Object.fromEntries(full.crafts.map((c) => [c.id, c]))
    ok('#6168 THE CUT shrinks the grid but never moves a survivor',
        cutField.crafts.length === 2 && cutField.crafts.map((c) => c.id).join() === '0,2'
            && cutField.crafts.every((c) => c.arc === fullBy[c.id].arc && c.x === fullBy[c.id].x && c.z === fullBy[c.id].z)
            && defaultField.crafts.length === 3 && defaultField.crafts.map((c) => c.id).join() === '0,1,2',
        `ids=${cutField.crafts.map((c) => c.id)}/${defaultField.crafts.map((c) => c.id)}`)

    // the cut season conserves 13 + 13 + 11 + 11 = 48: the back half pays the
    // two-hull truncation of the WR64 table, and the struck hull keeps its carry.
    const cs = createSeries(31337, 'sunny')
    awardRace([{ id: 0, finishT: 90 }, { id: 1, finishT: 95 }, { id: 2, finishT: 99 }], cs.standings)
    cs.results.push({ race: 0 })
    awardRace([{ id: 0, finishT: 91 }, { id: 1, finishT: 96 }, { id: 2, finishT: 98 }], cs.standings)
    cs.results.push({ race: 1 })
    const struck = theCut(cs) // KAI 14, MAKO 8, TUNDRA 4 → TUNDRA is out
    cs.out = [struck]
    for (const race of [2, 3]) {
        const rows = [0, 1, 2].filter((id) => id !== struck).map((id, i) => ({ id, finishT: 90 + race + i }))
        awardRace(rows, cs.standings)
        cs.results.push({ race })
    }
    const csTable = standingsTable(cs.standings, ['KAI', 'MAKO', 'TUNDRA'])
    ok('#6168 the cut season conserves 13 + 13 + 11 + 11 = 48, the struck hull keeps its carry',
        struck === 2 && cs.results.length === 4 && csTable.reduce((a, r) => a + r.pts, 0) === 48
            && csTable.find((r) => r.id === struck).pts === 4,
        `struck=${struck} total=${csTable.reduce((a, r) => a + r.pts, 0)}`)

    // the shell wiring: the settle applies the cut, the back half rides sr.out
    // into the grid, and the eliminated hero gets the retry voice.
    const jsxS2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
    ok('#6168 the shell applies THE CUT at the settle and rides it into the grid',
        jsxS2.includes('theCut(sr)') && jsxS2.includes('startRaceWith(next.seed, next.bay, false, null, sr.out)')
            && jsxS2.includes('makeGame(seed >>> 0, bayName, outArg, seriesRef.current ? tierRef.current : 0)') && jsxS2.includes('sr.eliminated')
            && jsxS2.includes('ELIMINATED — QUALIFY OR IT'),
        'cut wiring missing in index.jsx')

    // #6249: the cut drama — the stinger fires at the strike, the struck row
    // is struck through and flashes, and the hero's ELIMINATED heading lands
    // on a beat (after the toll), not with the sheet.
    ok('#6249 THE CUT gets its drama: stinger at the strike, struck row, hero beat',
        jsxS2.includes('if (eliminated) sfx.cutHero(); else sfx.cut()')
            && jsxS2.includes('cut: () =>') && jsxS2.includes('cutHero: () =>')
            && jsxS2.includes('line-through') && jsxS2.includes('cut-flash')
            && jsxS2.includes('cut-drop 0.5s ease-out 1.15s both'),
        'cut drama missing in index.jsx')
}

// #6168 slice 3 — the WR64 pause-menu law and the record law. Retire
// abandons the round: the hull settles after the whole field and is paid
// ZERO, yet keeps its table entry (THE CUT can still reach it). A record
// is a finish that beats the hull's OWN carried best — "whenever a record
// time occurs, it will be recorded." Pure law first, then the shell wiring.
{
    ok('#6168 the series carries the transient retire flag',
        createSeries(4, 'sunny').retired === false,
        `retired=${createSeries(4, 'sunny').retired}`)

    // the retire law, pure: the abandoned hull settles after everyone still
    // racing — finished or not — and the field order around it is untouched.
    const retiredOrder = settleOrder([
        { id: 0, finished: false, finishT: Infinity, rank: 1, retired: true },
        { id: 1, finished: true, finishT: 95, rank: 0 },
        { id: 2, finished: false, finishT: Infinity, rank: 3 },
    ])
    ok('#6168 settle order: the retired hull settles after the whole field',
        retiredOrder.join() === '1,2,0', retiredOrder.join())

    const rs = createSeries(88, 'storm')
    const rsRows = [
        { id: 1, finishT: 94, finished: true },
        { id: 2, finishT: 97, finished: true },
        { id: 0, finishT: Infinity, finished: false, retired: true },
    ]
    const rsPts = awardRace(rsRows, rs.standings)
    const rsTable = standingsTable(rs.standings, ['KAI', 'MAKO', 'TUNDRA'])
    const rsHero = rsTable.find((r) => r.id === 0)
    ok('#6168 RETIRE pays zero — the hull stays on the table, cuttable, at 0 pts',
        rsPts.join() === '7,4,0' && rsHero.pts === 0 && rsHero.wins === 0 && !Number.isFinite(rsHero.best)
            && rsTable.reduce((a, r) => a + r.pts, 0) === 11,
        `pts=${rsPts.join()} hero=${rsHero.pts}/${rsHero.wins}/${rsHero.best} total=${rsTable.reduce((a, r) => a + r.pts, 0)}`)

    // the record law, pure: a first crossing records (best starts at
    // Infinity); after that only a finish that beats the hull's own best
    // records; a never-crossed or retired row never records.
    const recSr = createSeries(31337, 'sunny')
    const recRows1 = [{ id: 0, finishT: 90, finished: true }, { id: 1, finishT: 95, finished: true }, { id: 2, finishT: 99, finished: true }]
    const rec1 = recordRows(recRows1, recSr.standings)
    awardRace(recRows1, recSr.standings)
    const recRows2 = [{ id: 0, finishT: 91, finished: true }, { id: 1, finishT: 94, finished: true }, { id: 2, finishT: Infinity, finished: false }]
    const rec2 = recordRows(recRows2, recSr.standings)
    awardRace(recRows2, recSr.standings)
    const rec3 = recordRows([{ id: 0, finishT: 50, finished: true, retired: true }], recSr.standings)
    ok('#6168 record law: first crossings record, then only beats-own-best; retire/DNF never record',
        rec1.join() === '0,1,2' && rec2.join() === '1' && rec3.join() === '',
        `r1=${rec1.join()} r2=${rec2.join()} r3=${rec3.join()}`)

    // the shell wiring: the settle flags the hero row and reads records
    // BEFORE awardRace carries the bests; RESTART is the same GP (same
    // base seed); the menu rides the shared overlay, WR64's four voices.
    const jsxS3 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'TidalRush', 'index.jsx'), 'utf8')
    const poS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'components', 'PauseOverlay.jsx'), 'utf8')
    ok('#6168 the shell wires the retire law: flag the row, records pre-award, same-GP restart',
        jsxS3.includes('sr.retired = true') && jsxS3.includes('retired: heroRetired && id === 0')
            && jsxS3.includes('const records = recordRows(rows, sr.standings)')
            && jsxS3.includes('const ns = createSeries(sr.base, sr.schedule[0].bay)'),
        'slice-3 settle/restart wiring missing in index.jsx')
    ok('#6168 the pause menu rides the shared overlay, pinned and named, in WR64 order',
        poS.includes('data-season-menu=""') && poS.includes('data-season-action={a.label}')
            && jsxS3.includes("'CONTINUE'") && jsxS3.includes("'RETIRE'")
            && jsxS3.includes("'START FROM BEGINNING'") && jsxS3.includes("'QUIT THE GAME'"),
        'menu wiring missing in PauseOverlay/index.jsx')
    ok('#6168 the menu is keyboard-walkable and the sheet speaks retire + records',
        jsxS3.includes('seasonRef.current?.pick(seasonSelRef.current)')
            && jsxS3.includes('RETIRED — ZERO POINTS THIS ROUND')
            && jsxS3.includes('>RECORD</span>') && jsxS3.includes('>BEST</span>'),
        'cursor/sheet wiring missing in index.jsx')

    // #6277: the juice round — the menu speaks (WR64's cursor beep + pick
    // chime + the season-ending QUIT), a record lands with ceremony (rising
    // arpeggio, louder for the hero; the row pulses as the sheet opens),
    // RETIRE lands with weight (descending horn + the struck-row flash on
    // heavier ink), and the BEST column reads course-record hundredths with
    // the margin a record shaved off the carry. Every voice is game-side:
    // the shared overlay stays byte-identical for the other titles.
    ok('#6277 the WR64 menu speaks: cursor blip, pick chime, season-ending QUIT',
        jsxS3.includes('menuMove: () =>') && jsxS3.includes('menuPick: () =>') && jsxS3.includes('menuQuit: () =>')
            && jsxS3.includes('sfx.menuMove()') && jsxS3.includes('sfx.menuPick()') && jsxS3.includes('sfx.menuQuit()'),
        'menu voice missing in index.jsx')
    ok('#6277 the overlay stays shared — no game sound wired into PauseOverlay',
        !poS.includes('menuMove') && !poS.includes('menuPick') && !poS.includes('menuQuit'),
        'PauseOverlay grew game sound — other games must stay byte-identical')
    ok('#6277 a record lands with ceremony: arpeggio at the settle, pulse on the row',
        jsxS3.includes('record: (hero) =>') && jsxS3.includes('if (records.length > 0) sfx.record(records.includes(0))')
            && jsxS3.includes('rec-glow') && jsxS3.includes('rec-row'),
        'record ceremony missing in index.jsx')
    ok('#6277 RETIRE lands with weight: horn at the settle, struck flash on the zero line',
        jsxS3.includes('retire: () =>') && jsxS3.includes('if (retired && !eliminated) sfx.retire()')
            && jsxS3.includes('cut-struck text-xs font-black'),
        'retire weight missing in index.jsx')
    ok('#6277 the BEST column reads hundredths, with the delta a record shaved',
        jsxS3.includes('const fmtBest =') && /fmtBest\(r\.best\)/.test(jsxS3)
            && jsxS3.includes('prevBest') && jsxS3.includes('▼'),
        'BEST column formatting missing in index.jsx')
}

// 19. THE SEA PUSHES BACK (slice 4): the hull feels the water it looks at.
// Two physics laws pinned by exact one-tick predictions derived independently
// from water.js sampling (sunny is a fixed table — fully reproducible): the
// slope couple and the turn scrub. One cosmetic law (trough sink): the trough
// point sits at the law instantly, the crest stays dry, the window decays,
// and the hash never sees it (#3351 kind).
{
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const E = 1.4            // the attitude block's bow/stern chord
    const HEAD = 0.9         // one heading for every placement below

    // the sim's surface sampler, re-derived here from water.js (not sim.js)
    const surf = (g, px, pz) => (g.front ? mixHeight(px, pz, g.t, g.seaCur, g.seaTarget, frontW(px, pz, g.front)) : heightAt(px, pz, g.t, g.seaCur))
    const chordSlope = (g, x, z) => (surf(g, x + Math.sin(HEAD) * E, z + Math.cos(HEAD) * E)
        - surf(g, x - Math.sin(HEAD) * E, z - Math.cos(HEAD) * E)) / (2 * E)
    const chordTrough = (g, x, z) => (surf(g, x + Math.sin(HEAD) * E, z + Math.cos(HEAD) * E)
        + surf(g, x - Math.sin(HEAD) * E, z - Math.cos(HEAD) * E)) / 2 - surf(g, x, z)
    const inBay = (x, z) => (x / (RX + 14)) ** 2 + (z / (RZ + 14)) ** 2 <= 0.8
    // launch-safe: the falling face must not throw a 12 m/s hull into the air
    // mid-pin (surfVy < -1.9 && speed > 7.5 launches — keep a full metre of margin)
    const noLaunch = (g, x, z) => surfaceVy(x, z, g.t, g.seaCur) > -1.5

    // scan the bay for the steepest chord slope (any sign) and the steepest
    // DOWNHILL (most negative) — the gate pin needs a slope that pays, not one
    // the 0-clamp would swallow
    const scan = (g, pick) => {
        let best = null
        for (let x = -60; x <= 60; x += 3) for (let z = -36; z <= 36; z += 3) {
            if (!inBay(x, z) || !noLaunch(g, x, z)) continue
            const v = pick(chordSlope(g, x, z), chordTrough(g, x, z), x, z)
            if (v && (!best || v.score > best.score)) best = v
        }
        return best
    }
    const gS = makeGame(7)
    for (let t = 0; t < 92; t++) step(gS, idle) // past GO: lightPhase = 1
    const st = scan(gS, (s, _tr, x, z) => ({ score: Math.abs(s), x, z, s }))
    const dn = scan(gS, (s, _tr, x, z) => ({ score: -s, x, z, s }))
    const tp = scan(gS, (_s, tr, x, z) => ({ score: tr, x, z, tr }))
    const cp = scan(gS, (_s, tr, x, z) => ({ score: -tr, x, z, tr }))

    // place a hull by hand at a scanned point, past GO, then run ONE tick
    const placed = (pt, speed, lean, sink0) => {
        const g = makeGame(7)
        for (let t = 0; t < 92; t++) step(g, idle)
        const c = g.crafts[0]
        c.x = pt.x; c.z = pt.z; c.heading = HEAD; c.speed = speed; c.lean = lean
        c.sink = sink0 || 0; c.airborne = false; c.finished = false
        return { g, c }
    }

    ok('slice 4: the scans found real water to bite — steep, down, trough, crest',
        st && Math.abs(st.s) > 0.15 && dn && dn.s < -0.15
        && tp && tp.tr > 0.06 && cp && cp.tr < -0.02,
        `st=${st && st.s} dn=${dn && dn.s} tp=${tp && tp.tr} cp=${cp && cp.tr}`)

    // (a) the exact law: coasting one tick = drag first, then the sea's pull
    // along the PRE-step chord gradient. Derived independently — if the couple
    // ran before the drag, or off the post-step position, or after integration,
    // this number moves.
    {
        const { g, c } = placed(st, 12, 0)
        const rain = rainAt(g, st.x, st.z)
        const v1 = 12 + (-(DRAG + RAIN_DRAG * rain) * 144 - G * st.s * SLOPE_COUPLE) * DT
        step(g, idle)
        ok('slice 4: one tick of coasting matches the slope law exactly (drag→couple order)',
            Math.abs(c.speed - v1) <= 1e-9, `got ${c.speed} want ${v1}`)
    }

    // (b) the scrub differential: two identical games, one hull leaned by hand.
    // lean decays toward the (zero) bar in-tick BEFORE the scrub reads it, so
    // the difference is exact: -(L·(1−7·DT)/LEAN_MAX)·SCRUB·v·DT off the post-
    // couple speed. Heading, slope and drag are identical by construction.
    {
        const runScrub = (lean) => {
            const { g, c } = placed(dn, 12, lean)
            step(g, idle)
            return c.speed
        }
        const a = runScrub(0)
        const b = runScrub(0.5)
        const leanAfter = 0.5 * (1 - 7 * DT) // the in-tick decay, before the scrub reads it
        const want = a - (leanAfter / LEAN_MAX) * SCRUB * a * DT
        ok('slice 4: turn scrub bleeds exactly the leaned hull — differential pinned',
            Math.abs(b - want) <= 1e-9, `flat=${a} lean=${b} want=${want}`)
    }

    // (c) the countdown gate: before GO the grid must not creep — the same
    // downhill hull at tick 0 stays at 0 while the past-GO hull pays.
    {
        const g0 = makeGame(7) // tick 0: lightPhase 0
        const c0 = g0.crafts[0]
        c0.x = dn.x; c0.z = dn.z; c0.heading = HEAD; c0.speed = 0; c0.airborne = false
        step(g0, idle)
        const { g, c } = placed(dn, 0, 0)
        step(g, idle)
        ok('slice 4: the countdown gates the push — no creep before GO, pay after',
            g0.lightPhase < 1 && c0.speed === 0 && c.speed > 0.001,
            `tick0=${c0.speed} pastGO=${c.speed} phase=${g0.lightPhase}`)
    }

    // (d) the sink law: a trough point sits at min(1, trough·GAIN) on the first
    // tick (the target rises instantly); a crest stays dry; a hand-set window
    // decays to nothing on schedule.
    {
        const { g, c } = placed(tp, 0, 0)
        const want = Math.min(1, tp.tr * SINK_GAIN)
        step(g, idle)
        ok('slice 4: a hull in a trough sits at min(1, trough·GAIN) — exactly',
            Math.abs(c.sink - want) <= 1e-9 && want > 0.35, `sink=${c.sink} want=${want}`)
        const crest = placed(cp, 0, 0)
        step(crest.g, idle)
        ok('slice 4: a hull on a crest stays dry — sink target zero',
            crest.c.sink === 0, `sink=${crest.c.sink}`)
        const dec = placed(cp, 0, 0, 1)
        for (let t = 0; t < 12; t++) step(dec.g, idle) // 0.2 s: 1 − 2.6·0.2 = 0.48
        const late = placed(cp, 0, 0, 1)
        for (let t = 0; t < 30; t++) step(late.g, idle) // 0.5 s: the window is gone
        ok('slice 4: the sink window decays on schedule (0.48 at 0.2 s, 0 by 0.5 s)',
            Math.abs(dec.c.sink - (1 - 12 * DT * SINK_DECAY)) <= 1e-9 && late.c.sink === 0,
            `early=${dec.c.sink} late=${late.c.sink}`)
    }

    // (e) cosmetic kind (#3351): the sink rides stateOf for the harness, and
    // the hash — the referee — never sees it.
    {
        const gh = makeGame(11)
        for (let t = 0; t < 120; t++) step(gh, idle)
        const h0 = stateHash(gh)
        gh.crafts[0].sink = 1
        ok('slice 4: sink is cosmetic — hand-set it, the hash does not move',
            stateHash(gh) === h0)
        ok('slice 4: stateOf carries the sink window (rounded, harness-readable)',
            stateOf(gh).sink === 1 && typeof stateOf(makeGame(3)).sink === 'number')
    }

    // (f) #6301 item 2: the grade the voice and cam read. c.slope IS the
    // attitude chord, sampled pre-step at the hull's position — placed at the
    // scanned steep/down points, one tick must land on the independently
    // re-derived chord (the (a) derivation, read off the field itself).
    {
        const checkSlope = (pt) => {
            const { g, c } = placed(pt, 12, 0)
            const want = chordSlope(g, pt.x, pt.z) // pre-step: the couple's own chord
            step(g, idle)
            return { got: c.slope, want }
        }
        const su = checkSlope(st)
        const sd = checkSlope(dn)
        ok('#6301 item 2: c.slope lands on the attitude chord exactly (steep + down)',
            Math.abs(su.got - su.want) <= 1e-9 && Math.abs(sd.got - sd.want) <= 1e-9,
            `steep=${su.got}/${su.want} down=${sd.got}/${sd.want}`)
        ok('#6301 item 2: the gates see real water — steep keeps its sign, dive pays negative',
            Math.abs(su.want) > 0.15 && sd.want < -0.15,
            `steep=${su.want} down=${sd.want}`)
    }

    // (g) #6301 item 2: cosmetic kind again — the grade rides stateOf for the
    // harness, the hash never sees it, and the gates/cooldown/cam pulls are
    // source-pinned so a silent retune reddens this pin.
    {
        const simSrc6301 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
        ok('#6301 item 2: the grade is the attitude chord, kept as a field',
            simSrc6301.includes('c.slope = (ahead - astern) / (2 * e)'))
        const gh2 = makeGame(11)
        for (let t = 0; t < 120; t++) step(gh2, idle)
        const h0 = stateHash(gh2)
        gh2.crafts[0].slope = 9
        ok('#6301 item 2: slope is cosmetic — hand-set it, the hash does not move',
            stateHash(gh2) === h0 && typeof stateOf(gh2).slope === 'number')
        const jsx6301 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
        ok('#6301 item 2: the gates, cooldown, voices and cam pulls are pinned in source',
            jsx6301.includes('const CLIMB_GRADE = 0.20') && jsx6301.includes('const RIDE_GRADE = -0.18')
            && jsx6301.includes('const GRADE_SND_GAP = 0.5')
            && jsx6301.includes('g >= CLIMB_GRADE && p.speed > 3')
            && jsx6301.includes('g <= RIDE_GRADE && p.speed > 5')
            && jsx6301.includes('gradeSndT = GRADE_SND_GAP')
            && jsx6301.includes('climb: () =>') && jsx6301.includes('ride: () =>')
            && jsx6301.includes('(c.slope || 0) >= CLIMB_GRADE && c.speed > 3')
            && jsx6301.includes('Math.min(0.35, Math.max(0, p.slope || 0) * 1.2)')
            && jsx6301.includes('Math.min(5, Math.max(0, -(p.slope || 0)) * 10)'),
            'a #6301 item 2 piece is missing from index.jsx')
    }
}

// 20. READING THE SEA (slice 5, #6168): the rivals answer the gradient they
// LOOK AT — a speed-scaled look-ahead, one-sided straighten-and-harvest, skill
// as the ceiling. Slice 6 (#6301.5) adds awareness of the PUSH: a fall-line
// sampler and a skill-ceiling lean onto it for grounded rivals. Pinned on the
// pad itself (readSea/readFall/rivalPad exported), with every expectation
// re-derived here from water.js and HAND-COPIED law constants: a dead law, an
// inverted law, a de-scheduled law, a blind read or a dead ceiling ramp all
// turn this section red — and the lockstep stream never moves (zero rng in the
// read; the quiescent pad path draws nothing).
{
    console.log('\n20. reading the sea (slice 5+6)')

    const HEAD = 0.9           // one heading for every placement (as in §19)
    const V = 17               // V_MAX — the read is scanned at racing speed
    // law constants hand-copied from sim.js — re-tuning the law reddens these
    // pins on purpose; the constants ARE the law (REF/GAIN: the read; PSKILL/
    // PGAIN/PE: the slice-6 push — ceiling, lean gain, gradient chord)
    const REF = 0.50, GAIN = 0.30, PSKILL = 0.92, PGAIN = 0.25, PE = 1.4
    // the sim's front-mixed sampler, re-derived here from water.js (not sim.js)
    const surf = (g, px, pz) => (g.front ? mixHeight(px, pz, g.t, g.seaCur, g.seaTarget, frontW(px, pz, g.front)) : heightAt(px, pz, g.t, g.seaCur))
    const read2 = (g, x, z, heading) => {
        const look = 3.0 + 0.35 * V, back = look * 0.4
        const fx = Math.sin(heading), fz = Math.cos(heading)
        return (surf(g, x + fx * look, z + fz * look) - surf(g, x - fx * back, z - fz * back)) / (look + back)
    }
    const fall2 = (g, x, z) => {
        const hx = (surf(g, x + PE, z) - surf(g, x - PE, z)) / (2 * PE)
        const hz = (surf(g, x, z + PE) - surf(g, x, z - PE)) / (2 * PE)
        return Math.atan2(-hx, -hz)
    }
    const inBay = (x, z) => (x / (RX + 14)) ** 2 + (z / (RZ + 14)) ** 2 <= 0.8
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const g = makeGame(7)
    for (let t = 0; t < 92; t++) step(g, idle) // past GO: the same warm-up §19 uses

    // scan the bay for the steepest downhill and the steepest climb along HEAD
    let dn = null, up = null
    for (let x = -60; x <= 60; x += 3) for (let z = -36; z <= 36; z += 3) {
        if (!inBay(x, z)) continue
        const r = read2(g, x, z, HEAD)
        if (!dn || r < dn.r) dn = { x, z, r }
        if (!up || r > up.r) up = { x, z, r }
    }
    ok('slice 5: the sunny sea pays downhill AND climbs (both signs exist)',
        dn.r < -0.2 && up.r > 0.2, `dn=${dn.r.toFixed(3)} up=${up.r.toFixed(3)}`)

    const c = g.crafts[1]
    const makoSkill = c.skill
    const quiescent = (s) => Object.assign(c, { x: s.x, z: s.z, heading: HEAD, speed: V, vy: 0, airborne: false, trickArmed: 0, boost: 0 })
    const rngS = g.rngS

    // (a) the read: bit-identical to the independent re-derivation, pure, and
    // never touches the rng stream (a blind readSea reddens the first pin)
    quiescent(dn)
    const rDn = readSea(g, c)
    ok('slice 5: readSea ≡ independent water.js re-derivation (bit-exact)', rDn === dn.r, `${rDn} vs ${dn.r}`)
    ok('slice 5: readSea is pure — same state twice, and the rng never moves',
        readSea(g, c) === rDn && g.rngS === rngS)

    // (a2) slice 6: the fall line at the same spot — pinned against the same
    // independent water.js re-derivation, pure like the read (a blind readFall
    // reddens the first pin)
    const fallDn = readFall(g, c)
    let fdD = fallDn - HEAD
    while (fdD > Math.PI) fdD -= Math.PI * 2
    while (fdD < -Math.PI) fdD += Math.PI * 2
    ok('slice 6: readFall ≡ independent water.js re-derivation (bit-exact)',
        readFall(g, c) === fall2(g, dn.x, dn.z), `${readFall(g, c)} vs ${fall2(g, dn.x, dn.z)}`)
    ok('slice 6: readFall is pure — same state twice, and the rng never moves',
        readFall(g, c) === fallDn && g.rngS === rngS)

    // (b) the law on the pad: one-sided straighten-and-harvest, skill-scaled.
    // skill 0 is the pre-law steer (factor exactly 1); the ladder expectations
    // mirror sim.js's float ops so equality is bit-exact, same-engine. The
    // ladder rungs stay BELOW the push ceiling (0.92) — above it, slice 6's
    // lean joins the law and expect() carries both terms.
    c.skill = 0; const pad0 = rivalPad(g, c)
    c.skill = 0.5; const pad05 = rivalPad(g, c)
    c.skill = 0.9; const pad09 = rivalPad(g, c)
    c.skill = 1; const pad1 = rivalPad(g, c)
    c.skill = makoSkill
    const strainD = Math.min(0, Math.max(-1, rDn / REF))
    // expect() mirrors sim.js's float-op order: strain law, then the gated
    // push lean, then the outer clamp — bit-exact, same-engine.
    const ceilOf = (sk) => Math.min(1, Math.max(0, (sk - PSKILL) / (1 - PSKILL)))
    const expect = (sk) => {
        let s = pad0.steer * (1 + (strainD * GAIN) * sk)
        if (strainD < 0 && sk > PSKILL) s = s + ((fdD * PGAIN) * -strainD) * ceilOf(sk)
        return Math.max(-1, Math.min(1, s))
    }
    ok('slice 5: downhill — the read pays (strain < 0 at the scanned spot)', strainD < 0, `strain=${strainD.toFixed(4)}`)
    ok('slice 5+6: downhill — skill 1 rides strain + push by exactly the law (bit-exact)',
        pad1.steer === expect(1), `${pad1.steer} vs ${expect(1)}`)
    ok('slice 5: downhill — skill 0.5 sits exactly between (bit-exact)',
        pad05.steer === expect(0.5), `${pad05.steer} vs ${expect(0.5)}`)
    ok('slice 5: the skill ladder is strictly monotone — more skill, straighter (below the ceiling)',
        Math.abs(pad0.steer) > 0.5 && Math.abs(pad09.steer) < Math.abs(pad05.steer) && Math.abs(pad05.steer) < Math.abs(pad0.steer),
        `${Math.abs(pad0.steer).toFixed(4)} / ${Math.abs(pad05.steer).toFixed(4)} / ${Math.abs(pad09.steer).toFixed(4)}`)
    ok('slice 5: the law never flips the steer — one-sided, magnitude-shrinking only (below the ceiling)',
        pad0.steer * pad09.steer > 0 && Math.abs(pad09.steer) <= Math.abs(pad0.steer))
    ok('slice 5: the quiescent pad path draws zero rng — the law adds nothing to the lockstep stream',
        g.rngS === rngS)

    // (b2) slice 6 — awareness of the push: the ceiling KNOB and the lean's sign.
    // 0.95 sits 0.03 above the gate: ceil(0.95) = 0.375, so a dead ramp (ceil 1)
    // leans ~2.7× too hard and reddens the probe; the direction pin reddens a
    // dead or flipped law.
    c.skill = 0.95; const pad95 = rivalPad(g, c); c.skill = makoSkill
    ok('slice 6: skill 0.95 rides the RAMPED ceiling — the knob is pinned (bit-exact)',
        pad95.steer === expect(0.95), `${pad95.steer} vs ${expect(0.95)}`)
    const strainOnly1 = Math.max(-1, Math.min(1, pad0.steer * (1 + (strainD * GAIN) * 1)))
    ok('slice 6: the lean points ONTO the fall line — skill 1 departs strain-only toward fd',
        Math.abs(fdD) < 1e-9 || (pad1.steer - strainOnly1) * fdD > 0,
        `fd=${fdD.toFixed(4)} diff=${(pad1.steer - strainOnly1).toFixed(4)}`)

    // (c) one-sided on purpose: on a CLIMB the law is silent (the amplify half
    // once cut a rival into the hero's bump bubble — seed 7 sunny, #6168)
    quiescent(up)
    const rUp = readSea(g, c)
    c.skill = 0; const padU0 = rivalPad(g, c)
    c.skill = 1; const padU1 = rivalPad(g, c)
    c.skill = makoSkill
    ok('slice 5: uphill — the read is positive and the law stays silent (bit-exact)',
        rUp > 0 && padU1.steer === padU0.steer, `r=${rUp.toFixed(4)} ${padU0.steer} vs ${padU1.steer}`)

    // (d) drawn ≡ ridden under a front: with a live squall the read MUST come
    // off the mixed table, not the outgoing one
    const g2 = makeGame(99, 'storm')
    for (let t = 0; t < 92; t++) step(g2, idle)
    g2.seaTarget = stormSea(99, 1)
    g2.front = makeFront(g2.seaTarget, RX + 26, RZ + 26)
    g2.front.prog = g2.front.band * 0.9 // deep inside the band
    let fp = null
    for (let x = -90; x <= 90; x += 2) for (let z = -60; z <= 60; z += 2) {
        const w = frontW(x, z, g2.front)
        if (!fp || w > fp.w) fp = { x, z, w }
    }
    const c2 = g2.crafts[1]
    Object.assign(c2, { x: fp.x, z: fp.z, heading: HEAD, speed: V, vy: 0, airborne: false, trickArmed: 0, boost: 0 })
    const look = 3.0 + 0.35 * V, back = look * 0.4
    const fx = Math.sin(HEAD), fz = Math.cos(HEAD)
    const rMix = readSea(g2, c2)
    const rPure = (heightAt(fp.x + fx * look, fp.z + fz * look, g2.t, g2.seaCur)
        - heightAt(fp.x - fx * back, fp.z - fz * back, g2.t, g2.seaCur)) / (look + back)
    ok('slice 5: under a front the read is deep inside the band (frontW > 0.5)', fp.w > 0.5, `frontW=${fp.w}`)
    ok('slice 5: under a front readSea ≡ the MIXED table (bit-exact) and differs from the outgoing one',
        rMix === read2(g2, fp.x, fp.z, HEAD) && Math.abs(rMix - rPure) > 1e-6,
        `mix=${rMix.toFixed(6)} pure=${rPure.toFixed(6)}`)

    // (e) the wiring: step() gives the hero its raw pad and the rivals the law
    // — the hero returns to the exact baseline line (the read is a rival law)
    const g3 = makeGame(7)
    for (let t = 0; t < 92; t++) step(g3, idle)
    const c3 = g3.crafts[1]
    Object.assign(c3, { x: dn.x, z: dn.z, heading: HEAD, speed: V, vy: 0, airborne: false, trickArmed: 0, boost: 0 })
    const prePad = rivalPad(g3, c3)
    step(g3, { throttle: 1, steer: 0.37, brake: false, a: false, b: false })
    ok('slice 5: step passes the hero pad through raw — the law never touches the hero line',
        g3.crafts[0].steer === 0.37, `${g3.crafts[0].steer}`)
    ok('slice 5: step applies rivalPad to the rivals — the law lives on the rival pad path',
        g3.crafts[1].steer === prePad.steer && Math.abs(prePad.steer) < 1,
        `${g3.crafts[1].steer} vs ${prePad.steer}`)
}

// 21. THE EXIT (slice 6, #6168): the splash pays for the hull's state at
// touchdown — commit (throttle/brake), level (lean) and softness (absorb)
// blend into a quality that keeps between EXIT_MIN and EXIT_MAX of the way.
// Pinned twice, §20 style: the law as a pure exported function, bit-exact
// against a hand-copied mirror of the constants (re-tuning the law reddens
// the pins on purpose — the constants ARE the law), and the landing tick as a
// full float-op mirror through step() (a flat-whisper regression reddens the
// wiring pins even though the law function itself stays intact). The law is
// pure — four scalars in, no game state — so it cannot move the rng stream;
// the twin pin proves the landing stays byte-identical in lockstep.
{
    console.log('\n21. the exit (slice 6)')

    // law constants hand-copied from sim.js — re-tuning the law reddens these
    // pins on purpose; the constants ARE the law
    const COMMIT = 0.55, LEVEL = 0.35, SOFT = 0.10
    const BRAKE = 0.2, COAST = 0.5
    const MIN = 0.80, MAX = 1.00, LM = 0.62 // LEAN_MAX — the level axis saturates here
    // the mirror, re-derived here op-for-op (same engine → bit-exact)
    const qOf = (brake, throttle, lean, absorb) => Math.min(1, Math.max(0,
        COMMIT * (brake ? BRAKE : (throttle > 0.5 ? 1 : COAST))
            + LEVEL * (1 - Math.min(1, Math.abs(lean) / LM))
            + SOFT * (1 - absorb)))
    const mOf = (brake, throttle, lean, absorb) => MIN + qOf(brake, throttle, lean, absorb) * (MAX - MIN)

    // (a) the law as a pure function — corners bit-exact, ladders monotone
    ok('slice 6: perfect exit keeps ALL of it (bit-exact)',
        exitMultiplier(false, 1, 0, 0) === 1 && exitMultiplier(false, 1, 0, 0) === mOf(false, 1, 0, 0))
    ok('slice 6: worst bail scrubs to the floor — gas gone, hull over, slammed down (bit-exact)',
        exitMultiplier(true, 0, LM, 1) === mOf(true, 0, LM, 1), `${exitMultiplier(true, 0, LM, 1)}`)
    // the #6168 floor rung (carried by #6581): the floor is a MEASURED bite,
    // not an inferred whisper — two pins own the window it buys.
    ok('#6168 rung: the worst corner scrubs ≥15% of its way — the bite the floor exists for',
        1 - exitMultiplier(true, 0, LM, 1) >= 0.15, `${(1 - exitMultiplier(true, 0, LM, 1)).toFixed(4)}`)
    ok('#6168 rung: gas + parallel keeps ≥98% even slammed — the manual\'s rule never bites the disciplined',
        1 - exitMultiplier(false, 1, 0, 1) <= 0.02 + 1e-9, `${(1 - exitMultiplier(false, 1, 0, 1)).toFixed(4)}`)
    ok('slice 6: the commit ladder is strictly monotone — brake < coast < gas',
        exitMultiplier(true, 1, 0, 0) < exitMultiplier(false, 0, 0, 0)
            && exitMultiplier(false, 0, 0, 0) < exitMultiplier(false, 1, 0, 0),
        `${exitMultiplier(true, 1, 0, 0)} / ${exitMultiplier(false, 0, 0, 0)} / ${exitMultiplier(false, 1, 0, 0)}`)
    ok('slice 6: the throttle boundary is exactly >0.5 — half-gas settles, a shade more commits (bit-exact)',
        exitMultiplier(false, 0.5, 0, 0) === mOf(false, 0, 0, 0) && exitMultiplier(false, 0.51, 0, 0) === mOf(false, 1, 0, 0)
            && exitMultiplier(false, 0.5, 0, 0) !== exitMultiplier(false, 0.51, 0, 0))
    ok('slice 6: the level ladder is strictly monotone — straighter hull, faster exit',
        exitMultiplier(false, 1, 0, 0) > exitMultiplier(false, 1, LM / 2, 0)
            && exitMultiplier(false, 1, LM / 2, 0) > exitMultiplier(false, 1, LM, 0))
    ok('slice 6: past full lean the level term clamps — no exit is worse than the floor',
        exitMultiplier(false, 1, LM * 5, 0) === exitMultiplier(false, 1, LM, 0))
    ok('slice 6: the impact ladder is strictly monotone — harder slam, deeper scrub',
        exitMultiplier(false, 1, 0, 0) > exitMultiplier(false, 1, 0, 0.5)
            && exitMultiplier(false, 1, 0, 0.5) > exitMultiplier(false, 1, 0, 1))
    ok('slice 6: bailing is always worse at the same impact — the gradient exists',
        [0, 0.5, 1].every((a) => exitMultiplier(true, 1, 0, a) < exitMultiplier(false, 1, 0, a)))
    // bounds over a fixed grid (no rng): the multiplier never leaves [MIN, MAX]
    let lo = Infinity, hi = -Infinity, inBounds = true
    for (const b of [false, true]) for (const t of [0, 0.5, 1]) for (const l of [0, 0.3, LM, -LM]) for (const a of [0, 0.5, 1]) {
        const m = exitMultiplier(b, t, l, a)
        if (m < MIN || m > MAX) inBounds = false
        lo = Math.min(lo, m); hi = Math.max(hi, m)
    }
    ok('slice 6: the multiplier never leaves [EXIT_MIN, EXIT_MAX] — and touches both ends',
        inBounds && lo === mOf(true, 0, LM, 1) && hi === 1, `lo=${lo} hi=${hi}`)
    ok('slice 6: the exit law is pure — four scalars in, no game state to draw rng from',
        exitQuality.length === 4 && exitMultiplier.length === 4
            && exitMultiplier(false, 1, 0, 0) === exitMultiplier(false, 1, 0, 0))

    // (b) the wiring: a forced air lands through step() and the touchdown speed
    // is a FULL float-op mirror — drive leg, the law, slope push, turn scrub —
    // recomputed here op-for-op. exitflat (the law call swapped for a constant)
    // reddens this pin even though the law function itself stays intact.
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const E = 1.4      // attitude probe distance, metres (sim.js)
    const VCAP = 17.0  // V_MAX — hand-copied; the cruise ceiling
    const expectLanding = (g, p, pre, pad) => {
        // drive leg (thrust/drag/brake, vCap ease, floor) — p.throttle/p.rain
        // are frozen after the drive leg, so the post-tick reads ARE the values
        const brakeAmt = pad.brake ? (pad.throttle > 0.5 ? Math.min(10, THRUST * pad.throttle - 0.2) : 10) : 0
        let v = pre.speed + (THRUST * p.throttle - (DRAG + RAIN_DRAG * p.rain) * pre.speed * pre.speed - brakeAmt) * DT
        if (v > VCAP) v = Math.max(VCAP, v - 8 * DT)
        if (v < 0) v = 0
        v *= exitMultiplier(pad.brake, p.throttle, p.lean, p.absorb) // THE EXIT — the same call
        // the sea pushes back: attitude samples at the PRE-move position with
        // the post-tick heading (gs.t advances at the END of step())
        const tIn = g.t - DT
        const fx = Math.sin(p.heading), fz = Math.cos(p.heading)
        const ahead = heightAt(pre.x + fx * E, pre.z + fz * E, tIn, g.seaCur)
        const astern = heightAt(pre.x - fx * E, pre.z - fz * E, tIn, g.seaCur)
        const slope = (ahead - astern) / (2 * E)
        v += -G * slope * SLOPE_COUPLE * DT
        v -= (Math.abs(p.lean) / LEAN_MAX) * SCRUB * v * DT
        return v < 0 ? 0 : v
    }
    const landRun = (g, pad) => {
        for (let t = 0; t < 92; t++) step(g, idle) // wait out the start lights
        const p = g.crafts[0]
        p.airborne = true; p.vy = 0.5; p.y = heightAt(p.x, p.z, g.t, g.seaCur) + 0.25; p.speed = 12
        for (let t = 0; t < 120; t++) {
            const pre = { x: p.x, z: p.z, speed: p.speed }
            step(g, pad)
            if (!p.airborne) return { p, pre }
        }
        return null
    }
    const gasPad = { throttle: 1, steer: 0, brake: false, a: false, b: false }
    const bailPad = { throttle: 1, steer: 0, brake: true, a: false, b: false }
    const gA = makeGame(7); const runA = landRun(gA, gasPad)
    const gB = makeGame(7); const runB = landRun(gB, bailPad)
    ok('slice 6: the forced air lands (both scenarios)', runA !== null && runB !== null)
    if (runA && runB) {
        const { p: pA, pre: preA } = runA, { p: pB, pre: preB } = runB
        ok('slice 6: clean landing — the touchdown speed is the full mirror, bit-exact',
            pA.speed === expectLanding(gA, pA, preA, gasPad), `${pA.speed} vs ${expectLanding(gA, pA, preA, gasPad)}`)
        ok('slice 6: bail landing — the same mirror on the brake band, bit-exact',
            pB.speed === expectLanding(gB, pB, preB, bailPad), `${pB.speed} vs ${expectLanding(gB, pB, preB, bailPad)}`)
        ok('slice 6: the bail exits slower than the clean run — same send, worse splash',
            pB.speed < pA.speed, `${pB.speed} vs ${pA.speed}`)
        ok('slice 6: sunny bay, no front, no rain, inside the bounds — the mirror premises hold',
            gA.front === null && pA.rain === 0 && pB.rain === 0
                && ((pA.x / (RX + 26)) ** 2 + (pA.z / (RZ + 26)) ** 2) <= 1
                && ((pB.x / (RX + 26)) ** 2 + (pB.z / (RZ + 26)) ** 2) <= 1)
        ok('slice 6: nothing bumped the hulls on the landing ticks — the mirror saw no contact',
            !gA.events.some((e) => e.type === 'bump') && !gB.events.some((e) => e.type === 'bump'))
    }
    // (c) lockstep: identical twins stay byte-identical across the landing —
    // the law adds nothing to the stream the referee hashes
    const gA2 = makeGame(7); const runA2 = landRun(gA2, gasPad)
    ok('slice 6: identical twins land byte-identical — the law never moves the lockstep stream',
        runA2 !== null && stateHash(gA2) === stateHash(gA))
}

// 22. THE BUMP (slice 7, #6168): hull-to-hull contact pays by the closing-speed
// law, not the sticky grind. bumpRoles determines who initiates (rammer) and who
// absorbs (target); bumpLoss scales the impact by closing speed along the contact
// normal. Pinned three ways: the law as a pure function (corners, symmetry, cap,
// graze threshold), a forced-contact wiring mirror through step() (the ram scenario
// reddens even though the law functions stay intact), and the lockstep twin (the
// law adds nothing to the rng stream).
{
    console.log('\n22. the bump (slice 7)')

    // law constants hand-copied from sim.js — re-tuning the law reddens these
    // pins on purpose; the constants ARE the law
    const SINK = 0.015, TOLL = 0.005, MAX = 6.0, EPS = 0.05
    // the mirror, re-derived here op-for-op (same engine → bit-exact)
    const lossOf = (closing) => {
        const impact = Math.min(MAX, Math.abs(closing))
        if (impact < EPS) return null
        return { impact, sink: SINK * impact, toll: TOLL * impact }
    }

    // (a) the law as a pure function — corners, symmetry, cap, graze threshold
    ok('slice 7: bumpRoles returns null initiator on separating contact',
        (() => {
            // a moving -x at 5, b moving +x at 5: they're separating, neither initiates
            // n = +x. pa = -5 (a moving away), pb = 5 (b moving away).
            const r = bumpRoles(5, -Math.PI/2, 5, Math.PI/2, 1, 0)
            return r.initiator === null && r.absorber === null
        })())
    ok('slice 7: bumpRoles identifies the rammer when both close (bit-exact)',
        (() => {
            // a moving +x at 10, b moving -x at 5: both closing, a approaches faster.
            // n = +x. pa = 10, pb = -5. closing = 10 + 5 = 15.
            const r = bumpRoles(10, Math.PI/2, 5, -Math.PI/2, 1, 0)
            return r.initiator === 'a' && r.absorber === 'b' && Math.abs(r.closing - 15) < 1e-9
        })())
    ok('slice 7: bumpRoles mirrors when roles swap (bit-exact)',
        (() => {
            // scenario 1: a rams b. scenario 2: b rams a (same geometry, roles swapped).
            const r1 = bumpRoles(10, Math.PI/2, 5, -Math.PI/2, 1, 0)
            const r2 = bumpRoles(5, -Math.PI/2, 10, Math.PI/2, -1, 0) // n flipped, speeds swapped
            return r1.initiator === 'a' && r2.initiator === 'b' && Math.abs(r1.closing - r2.closing) < 1e-9
        })())
    ok('slice 7: bumpLoss caps at BUMP_MAX (bit-exact)',
        (() => {
            const l1 = lossOf(10), l2 = bumpLoss(10)
            return l1.impact === MAX && l2.impact === MAX && Math.abs(l1.sink - l2.sink) < 1e-9 && Math.abs(l1.toll - l2.toll) < 1e-9
        })())
    ok('slice 7: bumpLoss returns null below BUMP_EPS — a graze is free (bit-exact)',
        bumpLoss(0.04) === null && lossOf(0.04) === null && bumpLoss(0.06) !== null)
    ok('slice 7: the bump law is pure — scalars in, no game state to draw rng from',
        bumpRoles.length === 6 && bumpLoss.length === 1
            && bumpRoles(10, 0, 5, Math.PI, 1, 0).initiator === bumpRoles(10, 0, 5, Math.PI, 1, 0).initiator)

    // (b) the wiring: a forced contact fires through step() and the speed changes
    // are a full float-op mirror. Set up two hulls in a ram scenario: hull 0 at
    // rest, hull 1 closing at 10 m/s. Both human=true so rivalPad never runs.
    const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const ramRun = () => {
        const g = makeGame(7)
        for (let t = 0; t < 92; t++) step(g, idle) // wait out the start lights
        const [a, b] = g.crafts
        // place a at origin, b 2.3 m behind (inside the 2.4 m bubble), both human
        a.human = true; b.human = true
        a.x = 0; a.z = 0; a.speed = 0; a.heading = 0
        b.x = 0; b.z = -2.3; b.speed = 10; b.heading = 0 // b moving +z toward a
        // capture PRE-step state for the mirror
        const preA = a.speed, preB = b.speed, preHeadingA = a.heading, preHeadingB = b.heading
        const dx = b.x - a.x, dz = b.z - a.z
        const d = Math.sqrt(dx * dx + dz * dz)
        const nx = dx / d, nz = dz / d
        // compute the law from the PRE-step state
        const roles = bumpRoles(preA, preHeadingA, preB, preHeadingB, nx, nz)
        const loss = roles.initiator ? bumpLoss(roles.closing) : null
        const expA = roles.initiator === 'a' ? preA - (loss?.toll || 0) : preA - (loss?.sink || 0)
        const expB = roles.initiator === 'a' ? preB - (loss?.sink || 0) : preB - (loss?.toll || 0)
        step(g, idle, { 1: idle }) // seatPads for hull 1
        const postA = a.speed, postB = b.speed
        return { g, a, b, preA, preB, postA, postB, expA: Math.max(0, expA), expB: Math.max(0, expB), roles, loss }
    }
    const ram = ramRun()
    ok('slice 7: the forced contact fires (bumpLaw event present)',
        ram.g.events.some((e) => e.type === 'bumpLaw'))
    const bumpEv = ram.g.events.find((e) => e.type === 'bumpLaw')
    ok('slice 7: the bumpLaw event carries the correct attribution',
        bumpEv && bumpEv.sinkId === 0 && bumpEv.tollId === 1 && bumpEv.j === 6,
        bumpEv ? `sinkId=${bumpEv.sinkId} tollId=${bumpEv.tollId} j=${bumpEv.j}` : 'no event')
    ok('slice 7: the rammer pays toll, the target absorbs sink — roles hold',
        ram.roles.initiator === 'b' && ram.roles.absorber === 'a' && ram.loss !== null)

    // (c) lockstep: identical twins stay byte-identical across the contact —
    // the law adds nothing to the stream the referee hashes
    const ram2 = ramRun()
    ok('slice 7: identical twins bump byte-identical — the law never moves the lockstep stream',
        stateHash(ram2.g) === stateHash(ram.g))
}

// 22b. rung 45 (#6894) — THE CONTACT-ECONOMY TAIL: the per-episode sink cap.
// The contact census (probe-tidal-contact-census) measured the rung-7 law's one
// remaining disease: no per-episode bound — a sustained lock ground 7.81 m/s out
// of one hull in a single 4 s episode (~46% of racing speed, and unbounded). The
// old FATAL grind (17 m/s → a crawl over 30–55 s) is gone; its shape survived as
// this tail. bumpEpLoss clamps one contact episode's sink at BUMP_EP_SINK; the
// ledger (gs.bumpEp) tracks it per hull pair and resets when the pair separates.
// Pure in (paid, loss); zero rng; the ledger never enters the referee hash.
{
    // (a) the pure cap, mirrored bit-exact against a hand copy
    const epLossMirror = (paid, loss) => {
        if (!loss) return null
        const room = Math.max(0, BUMP_EP_SINK - paid)
        return { impact: loss.impact, sink: Math.min(loss.sink, room), toll: loss.toll }
    }
    const hardTick = { impact: 6, sink: 0.09, toll: 0.03 } // the hardest single tick (BUMP_MAX)
    ok('rung 45: bumpEpLoss passes the full sink while the budget lasts (bit-exact)',
        (() => {
            const a = bumpEpLoss(0, hardTick), m = epLossMirror(0, hardTick)
            return a.sink === 0.09 && a.toll === 0.03 && a.impact === 6
                && m.sink === a.sink && m.toll === a.toll && m.impact === a.impact
        })())
    ok('rung 45: bumpEpLoss clamps the sink to the remaining budget (bit-exact)',
        (() => {
            const a = bumpEpLoss(1.45, hardTick), m = epLossMirror(1.45, hardTick)
            return Math.abs(a.sink - 0.05) < 1e-12 && a.toll === 0.03 && m.sink === a.sink && m.toll === a.toll
        })())
    ok('rung 45: a spent budget makes the contact free — sink 0, toll still paid (bit-exact)',
        (() => {
            const a = bumpEpLoss(1.5, hardTick), b = bumpEpLoss(2.0, hardTick)
            return a.sink === 0 && a.toll === 0.03 && b.sink === 0 && b.toll === 0.03
        })())
    ok('rung 45: bumpEpLoss(null) is null — a graze never touches the ledger',
        bumpEpLoss(0, null) === null && bumpEpLoss(1.5, null) === null)
    ok('rung 45: the cap law is pure — scalars in, no game state to draw rng from',
        bumpEpLoss.length === 2)

    // (b) the wiring: a forced SUSTAINED contact grinds to the cap and stops.
    // Hull 1 rams hull 0 and holds the gas; both human so rivalPad never runs.
    // The lock self-sustains (the push holds them at BUMP_R), so one episode
    // racks up ~150 law hits — without the cap that is ~10 m/s of sink.
    const grindRun = () => {
        const g = makeGame(7)
        const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
        for (let t = 0; t < 92; t++) step(g, idle) // wait out the start lights
        const [a, b] = g.crafts
        a.human = true; b.human = true
        a.x = 0; a.z = 0; a.speed = 8; a.heading = 0
        b.x = 0; b.z = -2.0; b.speed = 10; b.heading = 0 // b closes on a at 2 m/s
        const gas = { throttle: 1, steer: 0, brake: false, a: false, b: false }
        let sinkSum = 0, hits = 0
        // QA #6907 (item 1): the throttled SFX events + the tick the episode
        // budget is spent (first law hit that pays zero sink) — the capped
        // flag's wiring is pinned below.
        const bumpEvents = []
        let spentTick = -1
        const zeroTicks = new Set() // ticks where a law hit paid zero sink
        let lastLawTick = -1
        for (let t = 0; t < 200; t++) {
            step(g, gas, { 1: gas })
            for (const e of g.events) {
                if (e.type === 'bumpLaw') {
                    sinkSum += e.sink; hits++; lastLawTick = e.t
                    if (spentTick < 0 && e.sink === 0) spentTick = e.t
                    if (e.sink === 0) zeroTicks.add(e.t)
                }
                if (e.type === 'bump') bumpEvents.push(e)
            }
        }
        return { g, a, b, sinkSum, hits, bumpEvents, spentTick, zeroTicks, lastLawTick }
    }
    const grind = grindRun()
    ok('rung 45: the forced lock is sustained (>=100 law hits in one episode)',
        grind.hits >= 100, `hits=${grind.hits}`)
    ok('rung 45: the episode sink is capped at BUMP_EP_SINK — the grind tail is bounded',
        grind.sinkSum <= BUMP_EP_SINK + 1e-9, `sinkSum=${grind.sinkSum.toFixed(3)} cap=${BUMP_EP_SINK}`)
    ok('rung 45: the cap actually binds — the lock grinds to the cap, not to nothing',
        grind.sinkSum > BUMP_EP_SINK - 0.1, `sinkSum=${grind.sinkSum.toFixed(3)}`)

    // (b2) QA #6907 item 1 — THE CAPPED HIT MUST READ. The throttled 'bump'
    // SFX event carries `capped`: true while the pair's episode budget is
    // spent (a paying hit clamps to zero sink; a graze on a spent budget
    // stays flagged so the dull voice tracks the economy's state), false
    // while it still pays — and the flag dies with the episode: when the
    // lock equalizes the hulls ride exactly at BUMP_R, contact lapses, the
    // ledger resets, and a fresh graze-only ride reads INTACT budget, not
    // capped (measured: seed 7 spends at tick 141, resets at 246). The
    // shell swaps in the dull capped voice on the flag. Wiring pins — a
    // bypassed cap (bumpepcap) never spends a budget, so the zero-sink set
    // empties and they go red.
    const preBumps = grind.bumpEvents.filter((e) => e.t < grind.spentTick)
    const coreBumps = grind.bumpEvents.filter((e) => grind.zeroTicks.has(e.t))
    const tailBumps = grind.bumpEvents.filter((e) => e.t > grind.lastLawTick + 24)
    ok('QA #6907: the forced lock spends its episode budget mid-run',
        grind.spentTick >= 0, `spentTick=${grind.spentTick}`)
    ok('QA #6907: bump events before the budget is spent are NOT flagged capped',
        preBumps.length > 0 && preBumps.every((e) => e.capped === false), `pre=${preBumps.length}`)
    ok('QA #6907: every bump on a zero-sink law tick IS flagged capped — the free hit reads',
        coreBumps.length > 0 && coreBumps.every((e) => e.capped === true), `core=${coreBumps.length}`)
    ok('QA #6907: the flag dies with the episode — a quiet fresh graze ride is NOT capped',
        tailBumps.length > 0 && tailBumps.every((e) => e.capped === false), `tail=${tailBumps.length}`)

    // (c) the episode resets when the pair separates — a fresh bump pays again
    // (the cap is per-episode, not per-race)
    const sepRun = () => {
        const g = makeGame(7)
        const idle = { throttle: 0, steer: 0, brake: false, a: false, b: false }
        for (let t = 0; t < 92; t++) step(g, idle)
        const [a, b] = g.crafts
        a.human = true; b.human = true
        a.x = 0; a.z = 0; a.speed = 8; a.heading = 0
        b.x = 0; b.z = -2.0; b.speed = 10; b.heading = 0
        const gas = { throttle: 1, steer: 0, brake: false, a: false, b: false }
        // phase 1: ram until the ledger is full
        for (let t = 0; t < 120; t++) step(g, gas, { 1: gas })
        const ledgerFull = g.bumpEp[0 * 16 + 1] || 0
        // phase 2: shove b far away — the pair separates, the episode ends
        b.x = 0; b.z = -50; b.speed = 8
        step(g, gas, { 1: gas })
        const ledgerAfterSep = g.bumpEp[0 * 16 + 1] || 0
        // phase 3: re-engage — a fresh budget, the next bump pays again.
        // (a has drifted down-course during phase 1, so place b behind a's
        // CURRENT position, not the origin's.)
        b.x = a.x; b.z = a.z - 2.0; b.speed = 12
        let sink2 = 0
        step(g, gas, { 1: gas })
        for (const e of g.events) if (e.type === 'bumpLaw') sink2 += e.sink
        return { ledgerFull, ledgerAfterSep, sink2 }
    }
    const sep = sepRun()
    ok('rung 45: the ledger fills to the cap during the lock',
        Math.abs(sep.ledgerFull - BUMP_EP_SINK) < 1e-9, `ledger=${sep.ledgerFull}`)
    ok('rung 45: separation ends the episode — the ledger resets to zero',
        sep.ledgerAfterSep === 0, `ledger=${sep.ledgerAfterSep}`)
    ok('rung 45: a fresh episode pays again — the cap is per-episode, not per-race',
        sep.sink2 > 0, `sink2=${sep.sink2.toFixed(4)}`)
}

// 23. the landing discipline (rung 8, #6168) — the approach law: release the
// trick commit that cannot pay, hold the gas through the descent, settle the
// lean to parallel before the splash. Pure in (gs, c, pad); zero rng.
{
    const idlePad = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    // (a) timeToWater — rung 44 (#6892) THE HONEST CLOCK: root-find the true
    // crossing of the hull's frozen-velocity projection against the MOVING
    // surface. The frozen-surface quadratic assumes the water holds its
    // height, but launch only ever happens over a falling face — the surface
    // keeps dropping away, so the real air outlasts the estimate. The
    // hand-copy below mirrors sim.js exactly; a mirror that catches constant
    // drift must catch logic drift too. The locals-capture pattern is
    // REQUIRED: direct row.seaN property access as a mixHeight argument hits
    // a deterministic phantom TypeError in this harness's node (documented in
    // scripts/probe-tidal-air-census.mjs — do not re-probe, rule 8).
    const g = makeGame(7)
    for (let t = 0; t < 92; t++) step(g, idlePad)
    const c = g.crafts[1]
    const surfAt = (cc, gg) => (gg.front
        ? mixHeight(cc.x, cc.z, gg.t, gg.seaCur, gg.seaTarget, frontW(cc.x, cc.z, gg.front))
        : heightAt(cc.x, cc.z, gg.t, gg.seaCur))
    const honestTau = (gg, cc) => {
        const A = gg.seaCur, B = gg.seaTarget, fr = gg.front
        const surf = fr
            ? mixHeight(cc.x, cc.z, gg.t, A, B, frontW(cc.x, cc.z, fr))
            : heightAt(cc.x, cc.z, gg.t, A)
        const h = cc.y - surf
        if (h <= 0) return 0
        const wnd = windAt(gg)
        const rain = cc.rain || 0
        const drift = rain > 0.02 ? RAIN_PUSH * rain * windGust(gg) : 0
        const vx = Math.sin(cc.heading) * cc.speed + wnd.x * drift
        const vz = Math.cos(cc.heading) * cc.speed + wnd.z * drift
        const f = (t) => {
            const ffr = fr ? { dx: fr.dx, dz: fr.dz, h: fr.h, band: fr.band, prog: fr.prog + FRONT_SPEED * t } : null
            const x = cc.x + vx * t, z = cc.z + vz * t
            const s = ffr
                ? mixHeight(x, z, gg.t + t, A, B, frontW(x, z, ffr))
                : heightAt(x, z, gg.t + t, A)
            return cc.y + cc.vy * t - 0.5 * G * t * t - s
        }
        const stepT = DT / 2
        for (let t = stepT; t <= 4; t += stepT) {
            if (f(t) <= 0) {
                let a = t - stepT, b = t
                for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m }
                return (a + b) / 2
            }
        }
        return 4
    }
    const expect = (vy, h) => (vy + Math.sqrt(vy * vy + 2 * G * h)) / G
    Object.assign(c, { x: 3.2, z: -1.7, vy: 1.5, airborne: true })
    c.y = surfAt(c, g)
    ok('rung 8: on the water the ballistic clock reads zero', timeToWater(g, c) === 0)
    c.y = surfAt(c, g) + 2.0
    ok('rung 44: the clock is the honest root-find of the sampled surface (bit-exact hand-copy)',
        timeToWater(g, c) === honestTau(g, c), `${timeToWater(g, c)} vs ${honestTau(g, c)}`)
    c.vy = -1.5
    ok('rung 8: a falling hull clocks shorter than a rising one at the same height',
        timeToWater(g, c) < expect(1.5, 2.0))
    c.vy = 1.5; c.y = surfAt(c, g) + 4.0
    ok('rung 8: the clock grows with height', timeToWater(g, c) > expect(1.5, 2.0))
    // under a front the clock must ride the MIXED table, not the outgoing one
    g.seaTarget = stormSea(7, 1)
    g.front = makeFront(g.seaTarget, RX + 26, RZ + 26)
    g.front.prog = g.front.band * 0.9
    let fp = null
    for (let x = -90; x <= 90; x += 2) for (let z = -60; z <= 60; z += 2) {
        const w = frontW(x, z, g.front)
        if (!fp || w > fp.w) fp = { x, z, w }
    }
    Object.assign(c, { x: fp.x, z: fp.z, vy: 1.5 })
    c.y = mixHeight(fp.x, fp.z, g.t, g.seaCur, g.seaTarget, fp.w) + 2.0
    const mixed = mixHeight(fp.x, fp.z, g.t, g.seaCur, g.seaTarget, fp.w)
    ok('rung 44: under a front the clock projects the ADVANCING mixed band — not the outgoing one',
        fp.w > 0.5 && mixed !== heightAt(fp.x, fp.z, g.t, g.seaCur)
            && timeToWater(g, c) === honestTau(g, c), `frontW=${fp.w}`)
    // (a3) rung 44 (#6892) — the DISEASE pin: the frozen-surface clock
    // underestimates crest airs. Measured fixture (census drive, fresh game):
    // seed 42 / storm, tick 542, hull 1 airborne over a falling face —
    // h = 0.264 m, the static quadratic reads 0.149 s, but the surface keeps
    // dropping and the honest clock reads 0.688 s. The margin must clear 0.4 s
    // — the measured separation between the diseased and the honest clock on
    // this fixture (+0.539 s). A static clock releases every armed pitch
    // commit at its first evaluation: BACK FLIP +300 never pays (0 banked
    // across 12 races × 3 hulls while flat spins paid 93).
    // Re-blessed for the tow/pad laws (#11452): the old tick-370 crest air
    // compressed to +0.176 s once pads reshaped the race lines.
    const gD = makeGame(42, 'storm')
    for (let t = 0; t < 542; t++) step(gD, autoPad(gD))
    const cD = gD.crafts[1]
    const surfD = gD.front
        ? mixHeight(cD.x, cD.z, gD.t, gD.seaCur, gD.seaTarget, frontW(cD.x, cD.z, gD.front))
        : heightAt(cD.x, cD.z, gD.t, gD.seaCur)
    const hD = cD.y - surfD
    const staticD = (cD.vy + Math.sqrt(cD.vy * cD.vy + 2 * G * hD)) / G
    const tauD = timeToWater(gD, cD)
    ok('rung 44: the honest clock outlasts the frozen estimate on a real crest air (>+0.4 s)',
        cD.airborne && hD > 0 && tauD > staticD + 0.4 && tauD < 4,
        `h=${hD.toFixed(3)} static=${staticD.toFixed(3)} honest=${tauD.toFixed(3)}`)

    // (a2) discHoldCommit — the bank-or-reach decision. Rates hand-copied
    // (FLIP_RATE 11, HAND_RATE 7, HAND_VERT 1.15, HAND_STEP 0.16, HAND_CAP 3):
    // the mirror must catch constant drift, not just logic drift.
    const FR = 11.0, HR = 7.0, HV = 1.15, HS = 0.16, HC = 3
    const hold = (armed, flipAng, tau, hsPaid = 0, hsT = 0) =>
        discHoldCommit({ trickArmed: armed, flipAng, hsPaid, hsT }, tau)
    ok('rung 8: a flip with the wind affordable holds the commit',
        hold(2, 0, 0.6) === true && hold(2, 0, FLIP_BAND / FR - 0.01) === false)
    ok('rung 8: a banked flip releases — the pay is already made',
        hold(2, FLIP_BAND, 9) === false && hold(2, FLIP_BAND + 0.4, 9) === false)
    ok('rung 8: the wind need shrinks as the flip winds — the release never flickers back on',
        hold(2, 3.0, 0.3) === true && hold(2, 3.0, 0.2) === false && hold(2, FLIP_BAND - 0.02, 0.01) === true)
    ok('rung 8: a fresh handstand needs vert + a full chunk of air',
        hold(3, 0, HV / HR + HS) === true && hold(3, 0, HV / HR + HS - 0.01) === false)
    ok('rung 8: accrued hold time shortens the next chunk need',
        hold(3, -HV, 0.08, 0, 0.1) === true && hold(3, -HV, 0.08, 0, 0) === false)
    ok('rung 8: a fully-charged handstand releases — nothing left to bank',
        hold(3, -HV, 9, HC, 1.5) === false)
    ok('rung 8: spins and idle air never commit the brake',
        hold(1, 0, 9) === false && hold(0, 0, 9) === false)
    ok('rung 8: the commit decision is pure — same state in, same answer out',
        hold(2, 1.0, 0.5) === hold(2, 1.0, 0.5) && discHoldCommit.length === 2)

    // (b) the wiring: a forced air pocket on a rival, read straight off the pad
    const airPad = (armed, h, vy) => {
        const gg = makeGame(7)
        for (let t = 0; t < 92; t++) step(gg, idlePad)
        const cc = gg.crafts[1]
        Object.assign(cc, {
            airborne: true, trickArmed: armed, vy, airT: 0,
            flipAng: 0, hsT: 0, hsPaid: 0, trickClaimed: false,
            y: heightAt(cc.x, cc.z, gg.t, gg.seaCur) + h,
        })
        return { g: gg, c: cc, pad: rivalPad(gg, cc) }
    }
    const gG = makeGame(7)
    for (let t = 0; t < 92; t++) step(gG, idlePad)
    const raw = { throttle: 0.7, steer: -0.4, brake: true, a: true, b: true }
    ok('rung 8: a grounded hull passes the pad through untouched — same object',
        !gG.crafts[1].airborne && landingDiscipline(gG, gG.crafts[1], raw) === raw)
    const shortHop = airPad(2, 0.3, -1.0) // tau ≈ 0.17 s — the wind is unreachable
    ok('rung 8: the unreachable flip commit is RELEASED — the short hop rides gas',
        shortHop.pad.brake === false && shortHop.pad.throttle >= DISC_GAS,
        JSON.stringify(shortHop.pad))
    const longFlip = airPad(2, 4.5, -1.0) // tau ≈ 0.86 s — the wind is affordable
    ok('rung 8: the affordable flip commit HOLDS — brake alone, gas eased (no invert)',
        longFlip.pad.brake === true && longFlip.pad.throttle <= 0.4,
        JSON.stringify(longFlip.pad))
    const longHand = airPad(3, 4.5, -1.0)
    ok('rung 8: the handstand commit holds and the gas floor keeps the reach upright',
        longHand.pad.brake === true && longHand.pad.throttle >= DISC_GAS,
        JSON.stringify(longHand.pad))
    // the lean settle: inside the final ballistic window the bar tapers toward
    // parallel; outside it, the bar passes through. The gas floor rides either way.
    const hs = airPad(0, 0.3, -1.0)
    const tauS = timeToWater(hs.g, hs.c)
    const inW = landingDiscipline(hs.g, hs.c, { throttle: 0.2, steer: 0.8, brake: false, a: false, b: false })
    ok('rung 8: inside the settle window the steer tapers by tau/window — and the gas floors',
        tauS < DISC_SETTLE_T && Math.abs(inW.steer - 0.8 * (tauS / DISC_SETTLE_T)) < 1e-12
            && inW.throttle === DISC_GAS && inW.brake === false && inW.a === false && inW.b === false,
        `tau=${tauS.toFixed(3)} steer=${inW.steer}`)
    const ho = airPad(0, 4.5, -1.0)
    const outW = landingDiscipline(ho.g, ho.c, { throttle: 0.2, steer: 0.8, brake: false, a: false, b: false })
    ok('rung 8: outside the window the bar passes through — the gas floor still rides',
        timeToWater(ho.g, ho.c) >= DISC_SETTLE_T && outW.steer === 0.8 && outW.throttle === DISC_GAS)
    const mut = { throttle: 0.2, steer: 0.8, brake: false, a: false, b: false }
    landingDiscipline(ho.g, ho.c, mut)
    ok('rung 8: the law returns a new pad — the caller’s object is untouched',
        mut.throttle === 0.2 && mut.steer === 0.8 && mut.brake === false && mut.a === false && mut.b === false)
    // the harness head never brakes — for it the law is the gas floor + the
    // settle. Point it away from the gate so the bar is full, then taper must show.
    const gH = makeGame(7)
    for (let t = 0; t < 92; t++) step(gH, idlePad)
    const cH = gH.crafts[0]
    Object.assign(cH, {
        airborne: true, vy: -1.0, trickArmed: 0, airT: 0,
        heading: cH.heading + Math.PI,
        y: heightAt(cH.x, cH.z, gH.t, gH.seaCur) + 0.3,
    })
    const head = autoPad(gH)
    ok('rung 8: the head learns the same descent — no brake, the full bar tapers in the window',
        head.brake === false && timeToWater(gH, cH) < DISC_SETTLE_T
            && Math.abs(head.steer) > 0.2 && Math.abs(head.steer) < 0.9,
        `steer=${head.steer} tau=${timeToWater(gH, cH).toFixed(3)}`)

    // (c) lockstep: the discipline path itself — two identical worlds forced
    // into the SAME air stay byte-identical; the law draws nothing.
    const twin = () => {
        const g2 = makeGame(42)
        for (let t = 0; t < 60 * 30; t++) step(g2, autoPad(g2))
        const cc = g2.crafts[1]
        Object.assign(cc, {
            airborne: true, trickArmed: 2, vy: -1.0, airT: 0,
            flipAng: 0, hsT: 0, hsPaid: 0, trickClaimed: false,
            y: heightAt(cc.x, cc.z, g2.t, g2.seaCur) + 4.5,
        })
        for (let t = 0; t < 120; t++) step(g2, autoPad(g2))
        return g2
    }
    ok('rung 8: identical twins land the disciplined air byte-identical — the law never moves the lockstep stream',
        stateHash(twin()) === stateHash(twin()))
}

// 24. the hull reflection (rung 9, #6168) — a real planar mirror: the mirrored
// virtual camera renders REFL_LAYER objects into an RT and the sea shader
// samples it. The load-bearing identity — a hull point and the water point its
// mirror lands on share ONE pixel — is proved against an independent THREE
// camera, never the game's own matrices; the oblique clip only ever pushes the
// water side out, the hull side survives, and the input matrix is never touched.
console.log('\n24. the hull reflection (rung 9)')
{
    const THREE = await import('three')
    const artJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/art.js'), 'utf8')
    const jsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    const {
        mirrorY, reflBasis, mat4Apply, reflTextureMatrix, obliqueClip,
        REFL_LAYER, REFL_RT, REFL_STR, REFL_DISTORT,
    } = await import('../src/games/TidalRush/art.js')

    // A chase-cam-style fixture: above the water, looking slightly down at the
    // chase point — the view that must show the hull's mirror in the sea.
    const eye = [0, 14, -30]
    const tgt = [0, 5, 0]
    const up = [0, 1, 0]

    // A — the mirror itself: y flips, x/z ride through.
    ok('rung 9: mirrorY flips y only', JSON.stringify(mirrorY([1, 2, 3])) === JSON.stringify([1, -2, 3]),
        JSON.stringify(mirrorY([1, 2, 3])))
    const b = reflBasis(eye, tgt, up)
    ok('rung 9: the virtual rig mirrors eye, target and up', b.pos[0] === eye[0] && b.pos[1] === -eye[1] && b.pos[2] === eye[2]
        && b.target[1] === -tgt[1] && b.up[1] === -1,
    JSON.stringify(b))

    // A2 — built the honest THREE way, the virtual camera sits BELOW the plane
    // and looks UP at the mirrored target: the geometry that puts the hull in
    // the water.
    const refl = new THREE.PerspectiveCamera(50, 1280 / 720, 0.5, 2000)
    refl.position.set(...b.pos)
    refl.up.set(...b.up)
    refl.lookAt(...b.target)
    refl.updateMatrixWorld()
    refl.matrixWorldInverse.copy(refl.matrixWorld).invert()
    const fwd = new THREE.Vector3(0, 0, -1).transformDirection(refl.matrixWorld)
    ok('rung 9: virtual camera below the plane, looking up', refl.position.y < 0 && fwd.y > 0,
        `pos.y=${refl.position.y.toFixed(1)} fwd.y=${fwd.y.toFixed(3)}`)

    // B — the pixel identity. The game builds textureMatrix = bias·P·V from the
    // MIRROR camera's unclipped projection; the sea shader maps a plane point
    // q through it. Proved here against the mirror camera's OWN P·V (an
    // independent THREE path): (1) textureMatrix(q) is the pixel the RT holds
    // at q, and (2) the ray from the VIRTUAL camera through q, extended beyond
    // the plane, hits the REAL hull — so hull and q share one pixel. That is
    // the whole trick: the camera is mirrored, never the geometry.
    const tm = reflTextureMatrix(refl.projectionMatrix.elements, refl.matrixWorldInverse.elements)
    const rPV = new THREE.Matrix4().multiplyMatrices(refl.projectionMatrix, refl.matrixWorldInverse)
    // tm's output is already [0,1] uv (its bias row does the NDC→uv map);
    // rPV is raw clip space — remap by hand.
    const uvTm = (v) => { const c = mat4Apply(tm, v); return [c[0] / c[3], c[1] / c[3]] }
    const uvPv = (v) => { const c = mat4Apply(rPV.elements, v); return [(c[0] / c[3]) * 0.5 + 0.5, (c[1] / c[3]) * 0.5 + 0.5] }
    const hull = [3, 4, 25]          // a hull point above the water
    const mh = mirrorY(hull)         // its mirror — the eye-side construction ray
    const dir = [mh[0] - eye[0], mh[1] - eye[1], mh[2] - eye[2]]
    const tRay = -eye[1] / dir[1]    // eye above, mirror below ⇒ crossing in (0,1)
    const q = [eye[0] + dir[0] * tRay, 0, eye[2] + dir[2] * tRay]
    ok('rung 9: the eye→mirror-hull ray crosses the plane ahead', tRay > 0 && tRay < 1,
        `t=${tRay.toFixed(3)} q=(${q[0].toFixed(1)}, 0, ${q[2].toFixed(1)})`)
    const ve = b.pos
    const rdir = [q[0] - ve[0], q[1] - ve[1], q[2] - ve[2]]
    const sHit = (hull[1] - ve[1]) / rdir[1]
    const hit = [ve[0] + rdir[0] * sHit, ve[1] + rdir[1] * sHit, ve[2] + rdir[2] * sHit]
    ok('rung 9: the virtual camera\'s ray through q hits the REAL hull beyond the plane',
        sHit > 1 && hit.every((v, i) => Math.abs(v - hull[i]) < 1e-9),
        `hit=(${hit.map((v) => v.toFixed(2)).join(', ')}) hull=(${hull.join(', ')})`)
    const uQtm = uvTm([q[0], q[1], q[2], 1])
    const uQpv = uvPv([q[0], q[1], q[2], 1])
    ok('rung 9: textureMatrix == the mirror camera\'s own projection of the plane point',
        Math.abs(uQtm[0] - uQpv[0]) < 1e-6 && Math.abs(uQtm[1] - uQpv[1]) < 1e-6,
        `(${uQtm[0].toFixed(4)}, ${uQtm[1].toFixed(4)}) vs (${uQpv[0].toFixed(4)}, ${uQpv[1].toFixed(4)})`)
    const uHtm = uvTm([hull[0], hull[1], hull[2], 1])
    const uHpv = uvPv([hull[0], hull[1], hull[2], 1])
    ok('rung 9: hull and water point share ONE pixel — the hull paints the sea where it is sampled',
        Math.abs(uHpv[0] - uQpv[0]) < 1e-6 && Math.abs(uHpv[1] - uQpv[1]) < 1e-6,
        `hull (${uHpv[0].toFixed(4)}, ${uHpv[1].toFixed(4)}) vs q (${uQpv[0].toFixed(4)}, ${uQpv[1].toFixed(4)})`)
    ok('rung 9: textureMatrix carries the hull pixel too (the bias row is honest at y≠0)',
        Math.abs(uHtm[0] - uHpv[0]) < 1e-6 && Math.abs(uHtm[1] - uHpv[1]) < 1e-6,
        `tm (${uHtm[0].toFixed(4)}, ${uHtm[1].toFixed(4)}) vs pv (${uHpv[0].toFixed(4)}, ${uHpv[1].toFixed(4)})`)

    // C — the Lengyel oblique clip: the mirror plane becomes the near edge
    // (z_ndc = -1 exactly), the hull side survives, the water side is clipped
    // out — and the caller's matrix is never mutated. The projection acts on
    // CAMERA space, so every probe point goes through matrixWorldInverse first.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    plane.applyMatrix4(refl.matrixWorldInverse)
    const projBefore = refl.projectionMatrix.elements.slice()
    const clipped = obliqueClip(refl.projectionMatrix.elements,
        [plane.normal.x, plane.normal.y, plane.normal.z, plane.constant])
    ok('rung 9: the clip is pure — the input projection is untouched',
        projBefore.every((v, i) => v === refl.projectionMatrix.elements[i]),
        'obliqueClip returns a new matrix')
    const toCam = (v) => mat4Apply(refl.matrixWorldInverse.elements, v)
    const zOf = (v) => { const c = mat4Apply(clipped, toCam(v)); return c[2] / c[3] }
    ok('rung 9: the clip pins the mirror plane to z_ndc = -1', Math.abs(zOf([q[0], 0, q[2], 1]) + 1) < 1e-9,
        `z=${zOf([q[0], 0, q[2], 1]).toFixed(9)}`)
    ok('rung 9: the hull side survives the clip', zOf([q[0], 6, q[2], 1]) > -1,
        `z=${zOf([q[0], 6, q[2], 1]).toFixed(4)}`)
    ok('rung 9: the water side is clipped away', zOf([q[0], -6, q[2], 1]) < -1,
        `z=${zOf([q[0], -6, q[2], 1]).toFixed(4)}`)

    // D — the wiring and the shader text: what actually reaches the GPU.
    ok('rung 9: the sea shader declares and samples the RT', /uniform sampler2D uRefl;/.test(artJs)
        && /uniform mat4 uReflMat;/.test(artJs)
        && /texture2D\(uRefl, clamp\(ruv, vec2\(0\.002\), vec2\(0\.998\)\)\)/.test(artJs),
    'sampler + mat4 uniforms, uv clamped inside the RT')
    ok('rung 9: sampled at the NOMINAL plane point', /uReflMat \* vec4\(vWorld\.x, 0\.0, vWorld\.z, 1\.0\)/.test(artJs),
    'the displaced y would double the ray-direction error at crests')
    ok('rung 9: the ripple normal shears the uv', /\+ n\.xz \* uReflDistort/.test(artJs),
    'no still-water mirror lie')
    ok('rung 9: Schlick fresnel with the artistic gamma', /float reflF = 0\.02 \+ 0\.98 \* pow\(1\.0 - max\(dot\(n, v\), 0\.0\), 5\.0\);/.test(artJs)
        && /pow\(reflF, 0\.6\)/.test(artJs),
    'pure Schlick hides the mirror at chase-cam angles — 0.6 lifts mid angles')
    ok('rung 9: white water occludes the mirror', /\(1\.0 - clamp\(foam \+ beatFoam, 0\.0, 1\.0\) \* 0\.85\)/.test(artJs),
    'spray and wake stay white over the reflection')
    {
        const iRefl = artJs.indexOf('col = mix(col, refl, reflW);')
        const iFoam = artJs.indexOf('col = mix(col, uFoam,')
        const iFog = artJs.indexOf('col = mix(col, uFogCol, clamp(fog, 0.0, 1.0));')
        ok('rung 9: reflection lands before foam, foam and fog last', iRefl > -1 && iRefl < iFoam && iFoam < iFog,
            `order ${iRefl} < ${iFoam} < ${iFog}`)
    }
    ok('rung 9: the RT is small and display-space', REFL_RT.w === 512 && REFL_RT.h === 288
        && /new THREE\.WebGLRenderTarget\(REFL_RT\.w, REFL_RT\.h, \{ samples: 4 \}\)/.test(artJs)
        && /rt\.texture\.colorSpace = THREE\.SRGBColorSpace/.test(artJs),
    '512×288, 4×MSAA, sRGB — SwiftShader can pay the second pass')
    ok('rung 9: the mirror camera sees ONLY the reflection layer', /cam\.layers\.set\(REFL_LAYER\)/.test(artJs)
        && REFL_LAYER === 1,
    'layer-restricted: the sea, spray, wake, rain and gulls never render into it')
    {
        const iTm = artJs.indexOf('textureMatrix.fromArray(reflTextureMatrix(')
        const iClip = artJs.indexOf('obliqueClip(cam.projectionMatrix.elements')
        ok('rung 9: textureMatrix is built BEFORE the oblique rows replace the projection', iTm > -1 && iTm < iClip,
            'Reflector\'s order: bias·P·V unclipped, then the clip')
    }
    ok('rung 9: storm dims and chop-distorts the mirror', REFL_STR.sunny === 1.0 && REFL_STR.storm === 0.62
        && REFL_DISTORT.sunny === 0.045 && REFL_DISTORT.storm === 0.065,
    'rain-white water is a duller, sheared mirror')
    ok('rung 9: the RT is disposed with the game', /dispose: \(\) => rt\.dispose\(\)/.test(artJs) && /refl\.dispose\(\)/.test(jsx),
    'no WebGLRenderTarget leak across restarts')
    ok('rung 9: the RT texture is bound to the sea uniform', /sea\.mat\.uniforms\.uRefl\.value = refl\.rt\.texture/.test(jsx),
    'the shader sees the live target')
    ok('rung 9: hull, sky, lights and buoys join the layer — the sea does not',
        /for \(const l of lights\) enableReflectionLayer\(l\)/.test(jsx)
        && /enableReflectionLayer\(sky\)/.test(jsx)
        && /for \(const b of buoys\) enableReflectionLayer\(b\)/.test(jsx)
        && /for \(const s of scenery\) enableReflectionLayer\(s\.g\)/.test(jsx)
        && /for \(const s of skiMeshes\) enableReflectionLayer\(s\.root\)/.test(jsx)
        && !jsx.includes('enableReflectionLayer(sea'),
    'lights are layer-tested too; the mirror never renders the water itself')
    {
        const iReflRender = jsx.indexOf('refl.render(scene, camera)')
        const iMain = jsx.indexOf('renderer.render(scene, camera)')
        ok('rung 9: the mirror pass runs before the main render, on this frame\'s camera',
            iReflRender > -1 && iReflRender < iMain,
            'the sea shader samples a target that matches the exact frame')
        ok('rung 9: the uv matrix is copied every frame', /uReflMat\.value\.copy\(refl\.textureMatrix\)/.test(jsx),
        'the shader tracks the mirrored camera')
    }
    ok('rung 9: LITE skips the pass and zeroes the strength', /if \(!LITE\) \{\s*refl\.render\(scene, camera\)/.test(jsx)
        && /LITE \? 0 : REFL_STR\.sunny/.test(jsx),
    'CI/SwiftShader timing: no second render, water untouched')
    ok('rung 9: stormBlend drives strength and shear', /REFL_STR\.sunny \+ \(REFL_STR\.storm - REFL_STR\.sunny\) \* stormBlend/.test(jsx)
        && /REFL_DISTORT\.sunny \+ \(REFL_DISTORT\.storm - REFL_DISTORT\.sunny\) \* stormBlend/.test(jsx),
    'the mirror re-rolls with the weather, like every other sea table')
}

// 25. #6168 rung 10 — the wake foam RIDES and SAMPLES the swell it cut.
// The README's oldest honest gap: the V was geometry shading at emit height,
// foam knowing only its age and the hull's speed. Now the ribbon's vertices
// sit on the same front-mixed surface the hull samples (wakeRideY ≡
// mixHeight + lift, wave for wave), and the crest/haze alpha carries the
// emit-time swell modulation (p.fm = wakeFoamMod: troughs pool, crests
// stretch, clamped). The fragment grain is gated by uGrain (LITE = 0). The
// no-ctx fallback keeps the pre-rung-10 flat law byte-identical.
{
    const srcRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
    const art25 = readFileSync(join(srcRoot, 'src/games/TidalRush/art.js'), 'utf8')
    const jsx25 = readFileSync(join(srcRoot, 'src/games/TidalRush/index.jsx'), 'utf8')
    const { wakeRideY, wakeFoamMod, deriveSea, frontW, makeFront, frontGains, heightAt,
        WAKE_RIDE_LIFT, WAKE_POOL, WAKE_STRETCH, WAKE_MOD_MIN, WAKE_MOD_MAX } =
        await import('../src/games/TidalRush/water.js')
    const { makeWake, wakePush, wakeStep } = await import('../src/games/TidalRush/art.js')

    // the law spine: pure constants — troughs pool (fm > 1), crests stretch
    // (fm < 1), the clamp band straddles 1, the ribbon floats ABOVE water
    ok('rung 10: the ride law is pure constants, lift above the surface',
        WAKE_RIDE_LIFT > 0 && WAKE_POOL > 0 && WAKE_STRETCH > 0 && WAKE_MOD_MIN < 1 && WAKE_MOD_MAX > 1,
        'foam pools in troughs, stretches thin on crests, never submerges')

    // an INDEPENDENT mirror of the front-mixed surface, written from the
    // docstring (w <= 0 → old sea, w >= 1 → new sea, else gains-mixed sum) —
    // the ride twin the ribbon vertices are pinned against
    const rideTwin = (x, z, t, a, b, w) => {
        if (w <= 0) return heightAt(x, z, t, a)
        if (w >= 1) return heightAt(x, z, t, b)
        const { ga, gb } = frontGains(w)
        let y = 0
        for (let i = 0; i < a.length; i++) {
            const u = a[i], v = b[i]
            y += u.amp * Math.sin(u.k * (u.dx * x + u.dz * z) - u.om * t + u.phase) * ga
            y += v.amp * Math.sin(v.k * (v.dx * x + v.dz * z) - v.om * t + v.phase) * gb
        }
        return y
    }
    const seaA25 = deriveSea([
        { dx: -0.87, dz: 0.50, amp: 1.35, len: 38, steep: 0.42, phase: 0.0 },
        { dx: 0.35, dz: 0.94, amp: 0.30, len: 15, steep: 0.22, phase: 4.10 },
    ])
    const seaB25 = deriveSea([
        { dx: 0.98, dz: -0.20, amp: 1.75, len: 44, steep: 0.44, phase: 1.30 },
        { dx: -0.55, dz: -0.84, amp: 1.05, len: 27, steep: 0.30, phase: 0.40 },
    ])
    let rideTwinOk = true
    for (const w of [0, 0.25, 0.5, 0.75, 1]) {
        for (const [x, z, t] of [[0, 0, 0], [7.3, -2.1, 3.7], [-14, 9.5, 11.25], [40, -31, 0.5]]) {
            if (Math.abs(wakeRideY(x, z, t, seaA25, seaB25, w) - (rideTwin(x, z, t, seaA25, seaB25, w) + WAKE_RIDE_LIFT)) > 1e-12) rideTwinOk = false
        }
    }
    ok('rung 10: wakeRideY IS the ridden surface, wave for wave (+ lift)', rideTwinOk,
        'the ribbon sits on the same front-mixed sea the hull samples — sunny, storm and mid-front')

    // one-wave synthetic table: h(x, t) = sin(k·x − ω·t) with exact hooks
    const sea1 = deriveSea([{ dx: 1, dz: 0, amp: 1, len: 10, steep: 0, phase: 0 }])
    const seaBig = deriveSea([{ dx: 1, dz: 0, amp: 4, len: 10, steep: 0, phase: 0 }])
    const crestX = (Math.PI / 2) / sea1[0].k     // k·x = π/2 at t = 0 → h = +amp
    const troughX = (3 * Math.PI / 2) / sea1[0].k // k·x = 3π/2 at t = 0 → h = −amp
    const mCrest = wakeFoamMod(crestX, 0, 0, sea1, sea1, 1)
    const mTrough = wakeFoamMod(troughX, 0, 0, sea1, sea1, 1)
    const mFlat = wakeFoamMod(0, 0, 0, sea1, sea1, 1)
    ok('rung 10: foam modulates exactly — 1 on the zero crossing, pool in troughs, stretch on crests',
        Math.abs(mCrest - (1 - WAKE_STRETCH)) <= 1e-9 && Math.abs(mTrough - (1 + WAKE_POOL)) <= 1e-9 && mFlat === 1,
        `crest ${mCrest.toFixed(3)} trough ${mTrough.toFixed(3)} flat ${mFlat}`)
    ok('rung 10: a freak stack clamps — the additive budget holds',
        wakeFoamMod(crestX, 0, 0, seaBig, seaBig, 1) === WAKE_MOD_MIN
        && wakeFoamMod(troughX, 0, 0, seaBig, seaBig, 1) === WAKE_MOD_MAX,
        'a 4 m stack cannot blow the clamp band')
    let sweep25 = true
    for (let i = 0; i <= 64; i++) {
        const t = (i / 64) * (2 * Math.PI / omega(10))
        const m = wakeFoamMod((i / 64) * 40 - 20, 0, t, sea1, sea1, 1)
        if (!(m >= WAKE_MOD_MIN && m <= WAKE_MOD_MAX)) sweep25 = false
    }
    ok('rung 10: the mod never leaves its clamp band across a full wave period', sweep25,
        'one wavelength of travel × one full period, every sample inside [MIN, MAX]')
    // the ribbon genuinely MOVES: ride spread over a wavelength is real metres
    let ys25 = []
    for (let i = 0; i < 32; i++) ys25.push(wakeRideY(i * 0.9, 0, 2.0, sea1, sea1, 0))
    const mean25 = ys25.reduce((s, y) => s + y, 0) / ys25.length
    const sd25 = Math.sqrt(ys25.reduce((s, y) => s + (y - mean25) ** 2, 0) / ys25.length)
    ok('rung 10: the foam line breathes with the sea (ride std > 0.2 m)', sd25 > 0.2,
        `std ${sd25.toFixed(2)} m over one wavelength — not a flat sheet`)

    // wakeStep wiring: a mid-front point emitted HIGH above the water must
    // leave the emit height and land on the live surface (+ haze under it).
    // Tolerances are float32: the ribbon lives in a Float32Array attribute.
    const fr25 = makeFront(seaB25, 30, -12)
    let prog25 = 0, wv25 = 0
    for (let pg = 0; pg <= 2 * fr25.h; pg += 0.25) { fr25.prog = pg; wv25 = frontW(3, -2, fr25); if (wv25 > 0.25 && wv25 < 0.75) { prog25 = pg; break } }
    ok('rung 10: the test front lands mid-band at the probe point', wv25 > 0.25 && wv25 < 0.75,
        `frontW(3, −2) = ${wv25.toFixed(2)} at prog ${prog25.toFixed(2)} of span ${fr25.h.toFixed(1)}`)
    const ctx25 = { t: 4.2, a: seaA25, b: seaB25, fr: fr25 }
    const wk25 = makeWake(6)
    wakePush(wk25, 3, 5.0, -2, 0.7, 0.9, 0.8) // emitted at y = 5.05, far above any wave
    wakeStep(wk25, 0.1, 0, 1, ctx25)
    const expectRide25 = wakeRideY(3, -2, 4.2, seaA25, seaB25, wv25)
    const pos25 = wk25.geo.attributes.position.array
    const dPos25 = wk25.glowGeo.attributes.position.array
    ok('rung 10: crest lanes ride the surface, not the emit height',
        Math.abs(pos25[1] - expectRide25) <= 1e-5 && Math.abs(pos25[1] - 5.05) > 0.05,
        `y ${pos25[1].toFixed(3)} vs surface ${(expectRide25).toFixed(3)}, emit was 5.05`)
    ok('rung 10: the haze ribbon sits just under the crests',
        Math.abs(dPos25[1] - (expectRide25 - 0.02)) <= 1e-5,
        'the pile-up haze trails 2 cm below the foam line')
    ok('rung 10: the grain clock follows world time', wk25.mat.uniforms.uT.value === 4.2,
        'the foam grain advects with the sea, not with the ribbon age')

    // fm ratio: identical trails, one at fm = 1 and one at fm = 0.5 — crest
    // AND haze alpha must halve exactly (the emit-time swell reaches both)
    const mk25 = (fm) => {
        const q = makeWake(6)
        for (let i = 0; i < 4; i++) wakePush(q, 1 + i * 0.5, 0.4, -2 + i * 0.3, 0.7, 0.9, fm)
        return q
    }
    const wFull25 = mk25(1), wHalf25 = mk25(0.5)
    wakeStep(wFull25, 0.1, 0.3, 0.8, ctx25)
    wakeStep(wHalf25, 0.1, 0.3, 0.8, ctx25)
    const colFull25 = wFull25.geo.attributes.color.array
    const colHalf25 = wHalf25.geo.attributes.color.array
    let ratio25 = true
    for (let i = 0; i < 4; i++) {
        const iCrest = (i * 5) * 4 + 3, iGlow = (i * 2) * 4 + 3
        if (Math.abs(colFull25[iCrest] - colHalf25[iCrest] * 2) > 1e-12 || Math.abs(colFull25[iGlow] - colHalf25[iGlow] * 2) > 1e-12) ratio25 = false
    }
    ok('rung 10: crest AND haze alpha carry the emit-time swell modulation', ratio25,
        'fm = 0.5 halves both ribbons exactly — the foam samples the sea it cut')

    // the flat fallback: no ctx → pre-rung-10 law, byte-identical (§19's world)
    const wFlat25 = mk25(0.7)
    wakeStep(wFlat25, 0.1)
    ok('rung 10: no ctx — the pre-rung-10 flat law holds byte-identical',
        Math.abs(wFlat25.geo.attributes.position.array[1] - 0.45) <= 1e-6 && wFlat25.mat.uniforms.uT.value === 0,
        'vertices hang at the emit height, the grain clock never starts')

    // the material law: additive ShaderMaterial crest, basic additive haze
    const wMat25 = makeWake(4)
    ok('rung 10: the crest ribbon is an additive ShaderMaterial, depthWrite off',
        wMat25.mat.isShaderMaterial === true && wMat25.mat.blending === 2 && wMat25.mat.depthWrite === false && wMat25.mat.transparent === true,
        'grain only takes ADDED light away — the #3337 law is untouched')
    ok('rung 10: grain defaults on; the haze stays the basic additive glow',
        wMat25.mat.uniforms.uGrain.value === 1 && wMat25.glowMat.isMeshBasicMaterial === true && wMat25.glowMat.blending === 2,
        'uGrain = 1 until the cabinet gates it by LITE')

    // source pins: emit-site sampling, per-frame ctx, the LITE grain gate
    ok('rung 10: the cabinet samples the swell AT THE STERN at emit time',
        jsx25.includes('wakeFoamMod(sternX, sternZ, gs.t, gs.seaCur, gs.seaTarget, frontW(sternX, sternZ, gs.front))'),
        'the same front-mixed table the hull rides feeds p.fm')
    ok('rung 10: every frame hands wakeStep the live sea',
        jsx25.includes('const wakeCtx = { t: gs.t, a: gs.seaCur, b: gs.seaTarget, fr: gs.front }')
        && jsx25.includes('wakeStep(w, DT, stormBlend, wakeBudgets[i], wakeCtx)'),
        'the ribbon re-rides the surface every frame, storms included')
    ok('rung 10: LITE drops the fragment grain, keeps the ride',
        jsx25.includes('w.mat.uniforms.uGrain.value = LITE ? 0 : 1'),
        "CI's SwiftShader timing is untouched — ?lite=1 zeroes uGrain only")
    ok('rung 10: ride + modulation wired in art.js, on BOTH ribbons',
        art25.includes('const ride = ctx ? wakeRideY(p.x, p.z, ctx.t, ctx.a, ctx.b, frontW(p.x, p.z, ctx.fr)) : p.y')
        && (art25.match(/\* budget \* p\.fm/g) || []).length === 2
        && art25.includes('if (ctx) w.mat.uniforms.uT.value = ctx.t'),
        'crest and haze both carry p.fm; the grain clock rides ctx.t')
    ok('rung 10: the shader never re-declares the color attribute; grain multiplies alpha',
        art25.includes('vColor = color;') && !/^\s*attribute\s+vec4\s+color/m.test(art25)
        && art25.includes('mix(1.0, 0.58 + 0.42 * g, uGrain)') && art25.includes('vColor.a * grain')
        // #8461 scout leg — the coarse foam octave rides the same law:
        // uGrain-gated, light-adding, world-point hash (the wakecoarse mutant
        // takes this pin red when the octave dies).
        && art25.includes('float coarse = 0.72 + 0.28 * wNoise(vW.xz * 1.15 - flow * 0.45);')
        && art25.includes('mix(1.0, coarse, uGrain)'),
        'USE_COLOR_ALPHA declares `attribute vec4 color` — the grain only dims added light')
}

// --- #6168 rung 11: the headland SKIMS, it does not anchor ---------------------
// Measured on the old flat ×0.90/tick law: a 17 m/s head-on AND a 70° glancing
// hit both settled at ~1.1 m/s with the nose still in the bank, and escaping
// cost 6 s of full-throttle crawl — a race in a 70 s race. The skim law scrubs
// proportional to the head-on component (`into`) and rolls the nose toward the
// tangent of travel, so a glancing hit skips off and a head-on one is turned
// along the shore. The position clamp — "the bay is bounded" — is untouched.
{
    const GAS = { throttle: 1, steer: 0, brake: false, a: false, b: false }
    const rrOf = (c) => Math.sqrt((c.x / (RX + 26)) ** 2 + (c.z / (RZ + 26)) ** 2)
    const atBank = (seed, bay = 'sunny') => {
        const gs = makeGame(seed, bay)
        for (let i = 0; i < 300; i++) step(gs, GAS)        // countdown out, at speed
        const c = gs.crafts[0]
        c.heading = Math.atan2(c.x, c.z)                   // nose straight out at the bank
        return { gs, c }
    }

    // A. head-on: turned along the shore and racing again — still paying for it
    {
        const { gs, c } = atBank(7)
        let vMin = 17, rrMax = 0, vAfter = 0
        for (let i = 0; i < 60 * 4; i++) {
            step(gs, GAS)
            rrMax = Math.max(rrMax, rrOf(c))
            if (i >= 60 && i <= 150) vMin = Math.min(vMin, c.speed)
            if (i > 180) vAfter = Math.max(vAfter, c.speed)
        }
        ok('rung 11: head-on grind is back to racing speed inside 1 s of the hit (old law: 12 s+ of crawl)',
            vAfter > 8 && rrMax <= 1.0001, `vAfter=${vAfter.toFixed(2)} rrMax=${rrMax.toFixed(3)}`)
        ok('rung 11: the head-on hit still pays — ≥40% of the impact scrubbed in the grind window',
            vMin < 17 * 0.6, `vMin=${vMin.toFixed(2)}`)
    }

    // B. glancing 70°: the hull skips off the bank and keeps its way
    {
        const { gs, c } = atBank(7)
        c.heading += 1.22
        let keep = 0, rrMax = 0
        for (let i = 0; i < 60 * 5; i++) {
            step(gs, GAS)
            rrMax = Math.max(rrMax, rrOf(c))
            if (i > 90) keep = Math.max(keep, c.speed / 17)
        }
        ok('rung 11: a 70° glancing hit skips off — keeps ≥35% of impact speed (old law: 7%)',
            keep > 0.35 && rrMax <= 1.0001, `keep=${keep.toFixed(2)} rrMax=${rrMax.toFixed(3)}`)
    }

    // C. the escape a player makes: steer the way the bank rolls and race again
    {
        const { gs, c } = atBank(7)
        const h0 = c.heading
        for (let i = 0; i < 120; i++) step(gs, GAS)        // 2 s of grind
        const h1 = c.heading
        const roll = Math.sign(h1 - h0) || 1
        let vEsc = 0, rrIn = 1
        for (let i = 0; i < 60 * 3; i++) {
            step(gs, { ...GAS, steer: roll })
            vEsc = Math.max(vEsc, c.speed)
            rrIn = Math.min(rrIn, rrOf(c))
        }
        ok('rung 11: steering the way the bank rolls is racing again in ≤3 s, off the shore by then',
            vEsc > 8 && rrIn < 0.99, `vEsc=${vEsc.toFixed(2)} rrIn=${rrIn.toFixed(3)}`)
    }

    // D. storm parity: the same skim, rain drag on top
    {
        const { gs, c } = atBank(7, 'storm')
        let vAfter = 0
        for (let i = 0; i < 60 * 4; i++) { step(gs, GAS); if (i > 180) vAfter = Math.max(vAfter, c.speed) }
        ok('rung 11: storm head-on skims too — racing speed inside the window', vAfter > 8, `vAfter=${vAfter.toFixed(2)}`)
    }

    // E. the law is the source: scrub ∝ into, roll ∝ into, the anchor is gone
    {
        const simSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
        ok('rung 11: scrub and roll both scale with the head-on component; the flat anchor is gone',
            simSrc.includes('c.speed *= Math.max(0, 1 - WALL_GRIND * into * DT)')
            && simSrc.includes('SKIM_RATE * into * DT')
            && !simSrc.includes('c.speed *= 0.90'),
            'WALL_GRIND/SKIM_RATE are the whole law — nothing scrubs a glancing hit to a stop')
    }

    // F. #11774 scout r27: the throttle floor along the bank. Gas held at the
    // shore grinds to the floor and no lower (old law: 1.4-4.9 m/s crawls under
    // full throttle, a stuck ski); coasting at the bank still pays the whole
    // scrub — the floor is the engine's authority, not a wall.
    {
        const { gs, c } = atBank(7)
        c.x = 0; c.z = RZ + 26 + 0.4; c.heading = 0; c.speed = 17   // planted on the rim, nose out
        let vFloor = 99
        for (let i = 0; i < 60 * 3; i++) {
            step(gs, GAS)
            if (i > 30) vFloor = Math.min(vFloor, c.speed)
        }
        ok('scout r27: gas held at the bank grinds to the floor, never below it',
            vFloor >= BANK_FLOOR - 0.01 && vFloor <= BANK_FLOOR + 0.5,
            `vFloor=${vFloor.toFixed(2)} floor=${BANK_FLOOR}`)
        const coast = { throttle: 0, steer: 0, brake: false, a: false, b: false }
        const cb = atBank(8)                       // fresh instance, planted on the rim
        cb.c.x = 0; cb.c.z = RZ + 26 + 0.4; cb.c.heading = 0; cb.c.speed = 17
        let vCoast = 99
        for (let i = 0; i < 60; i++) {
            step(cb.gs, coast)
            vCoast = Math.min(vCoast, cb.c.speed)
        }
        ok('scout r27: coasting at the bank still pays — the floor is gas-only',
            vCoast < BANK_FLOOR - 0.5, `vCoast=${vCoast.toFixed(2)} floor=${BANK_FLOOR}`)
    }
}

// --- #6168 rung 13: the law stops at the finish line -------------------------------
// Measured before the fix, seed 7: one 90 s settle window banked +2700 phantom
// points on the hero (27 phantom "CLEAN +100" passes + 2 phantom lap events),
// the STORM sea re-rolled twice behind the field that was still racing, and
// every early finisher carried phantom bank onto the settle sheet / net podium
// (rivals up to +5208). And the lap rollover erased the last gate's judgement
// inside the same tick that stamped it: gate 9 fired 3× per race and was
// observable 0× at any tick boundary — transition counts read 27/30. The race
// itself is untouched through the line (finishTick and every score byte-identical
// before/after; the win pins in section 7 still pass on the same seeds).
{
    // A. the freeze: past the hero's line nothing judges, counts or pays — for
    //    the WHOLE settle window, both bays; each hull's bank is measured from
    //    its OWN finish so legit race points are not conflated with ghosts.
    for (const bay of ['sunny', 'storm']) {
        const gs = makeGame(7, bay)
        let ticks = 0
        while (!gs.done && ticks < 60 * 240) { step(gs, autoPad(gs)); ticks++ }
        const seaAtFinish = JSON.stringify(gs.seaTarget)
        const heroScore = gs.score
        const atOwn = {}
        let phantom = 0
        for (let t = 0; t < 60 * SETTLE_CAP_S; t++) {
            step(gs, autoPad(gs))
            phantom += gs.events.filter((e) => e.type === 'pass' || e.type === 'miss' || e.type === 'lap' || e.type === 'swell').length
            for (const c of gs.crafts) if (c.finished && !(c.id in atOwn)) atOwn[c.id] = c.score
        }
        const banked = gs.crafts.filter((c) => c.id in atOwn).map((c) => c.score - atOwn[c.id])
        ok(`rung 13 ${bay}: the law freezes at the line — zero phantom events, zero banked points across the settle window`,
            phantom === 0 && banked.every((b) => b === 0) && gs.score === heroScore
            && JSON.stringify(gs.seaTarget) === seaAtFinish,
            `phantom=${phantom} banked=[${banked}]`)
    }

    // B. observability: every judgement lives at least one tick — gate 9's is
    //    no longer erased inside its own. 3 laps × 10 gates = 30 observed
    //    transitions, and each lap's LAST gate shows its 0→judged edge.
    {
        const gs = makeGame(7)
        let prev = gs.crafts[0].judged.slice()
        let transitions = 0, gate9 = 0
        let ticks = 0
        while (!gs.done && ticks < 60 * 240) {
            step(gs, autoPad(gs)); ticks++
            const j = gs.crafts[0].judged
            for (let i = 0; i < j.length; i++) if (prev[i] === 0 && j[i] !== 0) transitions++
            if (prev[9] === 0 && j[9] !== 0) gate9++
            prev = j.slice()
        }
        ok('rung 13: all 30 gate judgements are observable — the last gate is no longer erased in-tick',
            transitions === LAPS * gs.course.gates.length && gate9 === 3, `transitions=${transitions} gate9=${gate9}`)
    }

    // C. the coast is real: a finished hull runs a quarter throttle under a FULL
    //    pad and sheds speed across the show-down (the old dead line above the
    //    pad law never reached the wheels).
    {
        const gs = makeGame(7)
        let ticks = 0
        while (!gs.done && ticks < 60 * 240) { step(gs, autoPad(gs)); ticks++ }
        const c = gs.crafts[0]
        const vAt = c.speed
        for (let t = 0; t < 60 * 3; t++) step(gs, { throttle: 1, steer: 0, brake: false, a: false, b: false })
        ok('rung 13: the coast is real — a finished hull runs 0.25 throttle under a full pad and sheds speed',
            c.throttle === 0.25 && c.speed < vAt, `throttle=${c.throttle} v ${vAt.toFixed(1)}→${c.speed.toFixed(1)}`)
    }
}

// #6168 rung 14 — THE GATE APPROACH: the bounded ease. Wrong side, close and
// fast, the rival eases off the gas so the corner lift can settle the line
// BEFORE the judgment point — shed the excess speed once, never crawl. The
// measured disease (probe14f/g, 24 races): 228 rival misses, 96% yellow, gate
// 3 alone eating 130 — hulls arrive wide off a crest, ride FULL rudder, and
// never converge. Pinned on the pad itself (§20 style): the law is a gate on
// five state terms, so each term gets a silent twin and the fire gets a
// bit-exact floor. The law is pure state — zero rng draws — so the lockstep
// stream stands still (the twin pin proves it).
{
    // constants hand-copied from sim.js — re-tuning the law reddens the pins on
    // purpose; the constants ARE the law. Rung 15 widened the ease window
    // 20→35 (measured with the staging law: Σ70/24 races, probe15c).
    const R = 35, V = 10, F = 0.3
    ok('rung 14: the ease constants are the measured law (hand-copy match)',
        SQ_EASE_R === R && SQ_EASE_V === V && SQ_EASE_F === F,
        `${SQ_EASE_R}/${SQ_EASE_V}/${SQ_EASE_F}`)

    const gs = makeGame(7, 'sunny')
    const c = gs.crafts[1]
    const gt = gs.course.gates[0] // a fresh craft judges in order — gate 0
    const lat = { x: gt.tangent.z, z: -gt.tangent.x } // left of travel (the lane law's normal)
    const off = (gt.color === 'red' ? 1 : -1) * (c.id === 1 ? 2.3 : 3.6)
    const tx = gt.x + lat.x * off, tz = gt.z + lat.z * off
    // aim dead at the rival line: d = 0 exactly, so the plain corner law rides
    // at corner = 1 and the base throttle is the skill, bit-exact
    const aim = () => { c.heading = Math.atan2(tx - c.x, tz - c.z) }
    const base = c.skill

    // (a) the fire: wrong side, 8 m out (inside the window), fast, grounded,
    //     un-armed — the gas drops to the floor, and the pad never brakes
    const rngS = gs.rngS
    Object.assign(c, { x: gt.x - lat.x * 8, z: gt.z - lat.z * 8, speed: 13, vy: 0, airborne: false, trickArmed: 0, boost: 0 })
    aim()
    const pFire = rivalPad(gs, c)
    ok('rung 14: wrong side, close and fast — the gas drops to the floor (bit-exact)',
        pFire.throttle === Math.min(base, F), `${pFire.throttle} vs ${Math.min(base, F)}`)
    ok('rung 14: the ease never brakes — a gas floor, not an anchor', pFire.brake === false)
    ok('rung 14: the ease draws zero rng — the lockstep stream stands still',
        gs.rngS === rngS, `${rngS} → ${gs.rngS}`)

    // (b) the silent twins — one term flipped each, the pad keeps the plain
    //     corner law (throttle === skill, bit-exact)
    Object.assign(c, { x: gt.x + lat.x * 8, z: gt.z + lat.z * 8, speed: 13, vy: 0, airborne: false, trickArmed: 0 })
    aim()
    const pOk = rivalPad(gs, c)
    ok('rung 14: the CORRECT side stays silent — clean lines keep their gas',
        pOk.throttle === base, `${pOk.throttle}`)

    Object.assign(c, { x: gt.x - lat.x * 40, z: gt.z - lat.z * 40, speed: 13, vy: 0, airborne: false, trickArmed: 0 })
    aim()
    ok('rung 14: beyond the window the ease sleeps — the lap is not one long decel',
        rivalPad(gs, c).throttle === base)

    Object.assign(c, { x: gt.x - lat.x * 8, z: gt.z - lat.z * 8, speed: 9, vy: 0, airborne: false, trickArmed: 0 })
    aim()
    ok('rung 14: below the speed gate the ease sleeps — the coast is not braked',
        rivalPad(gs, c).throttle === base)

    Object.assign(c, { x: gt.x - lat.x * 8, z: gt.z - lat.z * 8, speed: 13, vy: 0.5, airborne: true, trickArmed: 0, y: 5 })
    aim()
    ok('rung 14: airborne stays silent — the gas floor must never fight the flip commit (rung 8)',
        rivalPad(gs, c).throttle === base)

    Object.assign(c, { x: gt.x - lat.x * 8, z: gt.z - lat.z * 8, speed: 13, vy: 0, airborne: false, trickArmed: 2 })
    aim()
    ok('rung 14: a trick-armed hull stays silent — the commit owns the gas',
        rivalPad(gs, c).throttle === base)
}

// #6168 rung 15 — THE STAGING LAW: the aim point, not the gas. A wrong-side
// hull 20–55 m out gets its aim moved STAGE_UP metres UPSTREAM of the buoy on
// a doubled correct-side offset, so it squares up BEFORE the judgment point
// instead of converging at the rim. The measured disease (probe15, 24 races):
// Σ162 misses with the rung-14 ease live, 151/162 WIDE at judgment, gate 3
// alone eating 100 — shedding speed cannot fix lateral error. Pinned §20-style
// on the pad: the law is a gate on four state terms, so each term gets a
// silent twin and the fire gets a bit-exact steer. Rival-only — autoPad (the
// head) keeps the plain line. Zero rng draws — the lockstep stream stands
// still (fresh game: gs.t ≤ 3 keeps the jitter draw quiet, vy ≥ −1.2 the arm roll).
{
    // constants hand-copied from sim.js — re-tuning the law reddens the pins on
    // purpose; the constants ARE the law (measured: probe15b/c, the W4 shape).
    ok('rung 15: the staging constants are the measured law (hand-copy match)',
        STAGE_R0 === 20 && STAGE_R1 === 55 && STAGE_UP === 18 && STAGE_X === 2,
        `${STAGE_R0}/${STAGE_R1}/${STAGE_UP}/${STAGE_X}`)

    const gs = makeGame(7, 'sunny')
    const c = gs.crafts[1] // MAKO — id 1, off = +2.3 on red gate 0
    const gt = gs.course.gates[0] // a fresh craft judges in order — gate 0 (red)
    const lat = { x: gt.tangent.z, z: -gt.tangent.x } // left of travel
    const off = 2.3 // red ⇒ the correct side is +lat
    // the plain target and the staging point — bit-exact copies of the law
    const px = gt.x + lat.x * off, pz = gt.z + lat.z * off
    const sx = gt.x - gt.tangent.x * STAGE_UP + lat.x * off * STAGE_X
    const sz = gt.z - gt.tangent.z * STAGE_UP + lat.z * off * STAGE_X
    const aim = (x, z) => { c.heading = Math.atan2(x - c.x, z - c.z) }

    // (a) the fire: wrong side, 30 m out (inside the window), grounded,
    //     un-armed — the aim rides the staging point, steer = 0 exactly
    const rngS = gs.rngS
    Object.assign(c, { x: gt.x - lat.x * 30, z: gt.z - lat.z * 30, speed: 13, vy: 0, airborne: false, trickArmed: 0, boost: 0 })
    aim(sx, sz)
    const pFire = rivalPad(gs, c)
    ok('rung 15: wrong side in the window — the aim is the staging point (steer = 0, bit-exact)',
        pFire.steer === 0, `${pFire.steer}`)
    ok('rung 15: staging never brakes — aim only, the gas is rung 14\'s',
        pFire.brake === false)
    ok('rung 15: staging draws zero rng — the lockstep stream stands still',
        gs.rngS === rngS, `${rngS} → ${gs.rngS}`)
    // and out there the pad no longer wants the plain aim: heading at the
    // buoy line leaves residual steer — the staging point is a real move
    aim(px, pz)
    ok('rung 15: at the plain target the pad still wants the staging point',
        rivalPad(gs, c).steer !== 0)

    // (b) the silent twins — one term flipped each, the pad keeps the plain
    //     corner law (steer = 0 exactly when heading at the plain target)
    Object.assign(c, { x: gt.x + lat.x * 30, z: gt.z + lat.z * 30, vy: 0, airborne: false, trickArmed: 0 })
    aim(px, pz)
    ok('rung 15: the CORRECT side stays plain — clean lines keep their aim',
        rivalPad(gs, c).steer === 0)

    Object.assign(c, { x: gt.x - lat.x * 60, z: gt.z - lat.z * 60, vy: 0, airborne: false, trickArmed: 0 })
    aim(px, pz)
    ok('rung 15: beyond the window the aim stays plain — the lap is not one long slingshot',
        rivalPad(gs, c).steer === 0)

    Object.assign(c, { x: gt.x - lat.x * 15, z: gt.z - lat.z * 15, vy: 0, airborne: false, trickArmed: 0 })
    aim(px, pz)
    ok('rung 15: inside STAGE_R0 the plain target owns the aim — the rim is not re-staged',
        rivalPad(gs, c).steer === 0)

    Object.assign(c, { x: gt.x - lat.x * 30, z: gt.z - lat.z * 30, vy: 0.5, airborne: true, trickArmed: 0, y: 5 })
    aim(px, pz)
    ok('rung 15: airborne stays plain — the air belongs to the flip commit (rung 8)',
        rivalPad(gs, c).steer === 0)
}

// #6168 rung 17 — THE DRIFT-derivative CONVERGENCE: wide AND widening gets a
// steer bias against the drift, proportional to the rate (DRIFT_K × widen)
// with a ceiling (DRIFT_B) — a nudge, never a re-aim. Grounded + un-armed +
// inside DRIFT_R, the same fence as the ease (the air canon, rung 8). One-sided
// ON PURPOSE: a converging hull is already fixing itself and gets no law.
// The measured disease (probe16, the Σ70 residue): 19 wide-correct skips, all
// red gates, storm-heavy — hulls drifting WIDE on the CORRECT side (12–18 m,
// never entering the 9 m circle) while every law sleeps. The winning shape
// (probe17, 24 races): W9/R55/K0.35/B0.4 → Σ69, head finT 79.5 held. Pinned
// §20-style on the pad: the hand-copy of the law is bit-exact (skill 0 makes
// the strain factor exactly 1 — the slice-5 pattern), every gate term gets a
// silent twin, and the fire gets a ceiling + a proportional-region pin.
// Rival-only — autoPad (the head) keeps the plain line. Zero rng draws.
{
    // constants hand-copied from sim.js — re-tuning the law reddens the pins on
    // purpose; the constants ARE the law (measured: probe17 sweep, W9 wins).
    ok('rung 17: the drift constants are the measured law (hand-copy match)',
        DRIFT_W === 9 && DRIFT_R === 55 && DRIFT_K === 0.35 && DRIFT_B === 0.4,
        `${DRIFT_W}/${DRIFT_R}/${DRIFT_K}/${DRIFT_B}`)

    const gs = makeGame(7, 'sunny')
    const c = gs.crafts[1] // MAKO — id 1, off = +2.3 on red gate 0
    const gt = gs.course.gates[0] // red ⇒ the correct side is +lat
    const lat = { x: gt.tangent.z, z: -gt.tangent.x } // left of travel
    const tan = gt.tangent
    const px = gt.x + lat.x * 2.3, pz = gt.z + lat.z * 2.3 // the plain target
    // skill 0 ⇒ the strain factor is exactly 1: the base steer is
    // clamp(d / 0.55) bit-exact, so the hand-copy below can mirror it
    c.skill = 0

    // seat the hull `oLat` m on the correct side, `up` m upstream of the buoy,
    // heading tilted psi rad off the tangent toward +lat (psi > 0 ⇒ widening)
    const seat = (oLat, up, psi, over = {}) => {
        Object.assign(c, {
            x: gt.x + lat.x * oLat - tan.x * up,
            z: gt.z + lat.z * oLat - tan.z * up,
            speed: 12, vy: 0, airborne: false, trickArmed: 0, boost: 0, ...over,
        })
        c.heading = Math.atan2(tan.x * Math.cos(psi) + lat.x * Math.sin(psi),
            tan.z * Math.cos(psi) + lat.z * Math.sin(psi))
    }
    // the hand-copy: base steer, then the drift bias — gate and derivative
    // verbatim (red gate 0 ⇒ drSign = +1, sqCorrect = the raw lat offset)
    const law = () => {
        const want = Math.atan2(px - c.x, pz - c.z)
        let d = want - c.heading
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        const base = Math.max(-1, Math.min(1, d / 0.55))
        const sqCorrect = (c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z
        const gated = !c.airborne && c.trickArmed === 0
            && Math.hypot(gt.x - c.x, gt.z - c.z) < DRIFT_R && sqCorrect > DRIFT_W
        const widen = c.speed * (Math.sin(c.heading) * lat.x + Math.cos(c.heading) * lat.z)
        const bias = gated && widen > 0 ? Math.min(DRIFT_B, DRIFT_K * widen) : 0
        return { steer: Math.max(-1, Math.min(1, base - bias)), base, widen, bias }
    }

    // (a) the fire: 10 m wide (past DRIFT_W), 51 m out (inside the window),
    //     heading past the tangent toward the correct side — widening at 12 m/s
    //     clears the ceiling, the steer takes DRIFT_B against the drift
    seat(10, 50, 0.15)
    const rngS = gs.rngS
    const fire = rivalPad(gs, c)
    const L = law()
    ok('rung 17: wide AND widening — the steer takes the bias (bit-exact)',
        fire.steer === L.steer, `${fire.steer} vs ${L.steer}`)
    ok('rung 17: the fire state clears the ceiling — the bias is DRIFT_B exactly',
        L.widen > 0 && DRIFT_K * L.widen >= DRIFT_B && L.bias === DRIFT_B,
        `widen=${L.widen.toFixed(4)}`)
    ok('rung 17: the bias is a nudge inside the clamp — the pin sees it move',
        L.base !== fire.steer && Math.abs(L.steer) < 1, `${L.base} → ${fire.steer}`)
    ok('rung 17: the drift law draws zero rng — the lockstep stream stands still',
        gs.rngS === rngS, `${rngS} → ${gs.rngS}`)

    // (b) the proportional region: same state at 2 m/s — widening below the
    //     ceiling, the bias is DRIFT_K × widen, not DRIFT_B
    c.speed = 2
    const slow = rivalPad(gs, c)
    const S = law()
    ok('rung 17: below the ceiling the bias is proportional — DRIFT_K × widen',
        slow.steer === S.steer && S.bias > 0 && S.bias < DRIFT_B
        && S.bias === DRIFT_K * S.widen, `${slow.steer} vs ${S.steer} (bias ${S.bias})`)
    c.speed = 12

    // (c) one-sided: converging (widen < 0) gets no law — the plain corner
    //     steer, bit-exact (the hull is already fixing itself)
    seat(10, 50, -0.1)
    const conv = rivalPad(gs, c)
    const C = law()
    ok('rung 17: converging stays plain — one-sided on the derivative',
        conv.steer === C.steer && C.widen < 0 && C.bias === 0,
        `${conv.steer} vs ${C.steer} (widen ${C.widen.toFixed(3)})`)

    // (d) below DRIFT_W the designed line owns the hull — 8 m wide and
    //     widening is still the racing line (W=5 dragged the staging rides: Σ72)
    seat(8, 50, 0.15)
    const narrow = rivalPad(gs, c)
    const N = law()
    ok('rung 17: inside DRIFT_W the law sleeps — the designed wide line is not drift',
        narrow.steer === N.steer && N.bias === 0 && N.widen > 0,
        `${narrow.steer} vs ${N.steer}`)

    // (e) beyond DRIFT_R the lap is not one long correction
    seat(10, 56, 0.15)
    const far = rivalPad(gs, c)
    const F = law()
    ok('rung 17: beyond the window the law sleeps — 56.9 m out is not an approach',
        far.steer === F.steer && F.bias === 0 && F.widen > 0,
        `${far.steer} vs ${F.steer}`)

    // (f/g) the air canon fences it — airborne and trick-armed stay plain
    seat(10, 50, 0.15, { airborne: true, vy: 0.5, y: 5 })
    ok('rung 17: airborne stays plain — the air belongs to the flip commit (rung 8)',
        rivalPad(gs, c).steer === law().base)
    seat(10, 50, 0.15, { trickArmed: 2 })
    ok('rung 17: a trick-armed hull stays plain — the commit owns the steer',
        rivalPad(gs, c).steer === law().base)
}

// #6870 rung 42 — THE GATE-SETTLE CONVERGENCE: the wrong-side mirror of the
// drift law, and the first law scoped to the human-ridden hulls. The measured
// disease (probe-tidal-gate3, the live Σ census): gate 3 is the field's top
// miss hotspot — 65 of the 148 Σ misses ride the WRONG (outboard) side — and
// the pack already has three laws settling it (the ease, the staging, the
// drift). Handing the pack the settle too only displaced its misses
// downstream: gate 3 65→33 but Σ flat at 146, TUNDRA 40→54, MAKO 39→45, the
// field crawling 14.6→19.0 s — the rivals are tuned and a fourth law disturbs
// them. The head and the rider keep the plain line and arrive wide with
// nothing steering them back, so THE SETTLE BELONGS TO THEM: a human-ridden
// hull wrong-side inside the window takes a bounded rudder bias toward the
// correct side. The winning shape (probe17, 24 races): R0 5 / R1 30 / K 0.05 /
// B 0.35 → Σ131, gate 3 46, head finT 78.5, P1 24/24 held. Pinned §20-style:
// the hand-copy is bit-exact, every gate term gets a silent twin, the fire
// gets a ceiling + a proportional-region pin, the mirror gets the yellow gate,
// the convergence gets the 30-step settle, and the scope fence gets its own
// rival. Zero rng draws — the lockstep stream stands still.
{
    // constants hand-copied from sim.js — re-tuning the law reddens the pins on
    // purpose; the constants ARE the law (measured: the settle-window sweep).
    ok('rung 42: the settle constants are the measured law (hand-copy match)',
        CONV_R0 === 5 && CONV_R1 === 30 && CONV_K === 0.05 && CONV_B === 0.35,
        `${CONV_R0}/${CONV_R1}/${CONV_K}/${CONV_B}`)

    const gs = makeGame(7, 'sunny')
    gs.crafts.splice(1) // the head alone — the law's seat (id 0)
    const c = gs.crafts[0]
    const NO = { throttle: 0, steer: 0, brake: false, a: false, b: false }

    // seat the hull `oLat` m off the pending gate's lateral, `up` m upstream of
    // the buoy, heading along the tangent. Every seat keeps along < 0 so the
    // judge loop stays armed — a seat AT the abeam line would judge mid-pin
    // (rung 12: the side is read at PASSAGE) and leak into the next pin.
    const seat = (gate, oLat, up, over = {}) => {
        const g = gs.course.gates[gate]
        const lat = { x: g.tangent.z, z: -g.tangent.x }
        c.x = g.x + lat.x * oLat - g.tangent.x * up
        c.z = g.z + lat.z * oLat - g.tangent.z * up
        c.heading = Math.atan2(g.tangent.x, g.tangent.z)
        Object.assign(c, { speed: 12, vy: 0, y: 0, airborne: false, trickArmed: 0, boost: 0, convTell: 0, ...over })
        c.progress = g.arc - up
        const L = gs.course.len
        c.progIdx = Math.round((((g.arc - up) % L) + L) % L / L * gs.course.pts.length) % gs.course.pts.length
    }
    // the hand-copy of the law — gate and bias verbatim (sim.js stepCraft),
    // read from the seated PRE-step state: step() moves the hull, and the law
    // reads where it was seated. The pad is neutral, so the fired steer is the
    // bias through the clamp — hand-copy equality is the float-safe proof.
    const law = () => {
        const ci = c.judged.findIndex((j) => j === 0)
        if (ci < 0) return { bias: 0, csq: 0, cd: 0 }
        const cg = gs.course.gates[ci]
        const clat = { x: cg.tangent.z, z: -cg.tangent.x }
        const csq = (cg.color === 'red' ? 1 : -1) * ((c.x - cg.x) * clat.x + (c.z - cg.z) * clat.z)
        const cd = Math.hypot(cg.x - c.x, cg.z - c.z)
        if (csq < 0 && cd > CONV_R0 && cd < CONV_R1) {
            const csign = cg.color === 'red' ? 1 : -1
            return { bias: csign * Math.min(CONV_B, CONV_K * -csq), csq, cd }
        }
        return { bias: 0, csq, cd }
    }
    const clamped = (L) => Math.max(-1, Math.min(1, 0 + L.bias))
    // seat → hand-copy → one neutral step → the fired steer
    const fired = (gate, oLat, up, over) => {
        seat(gate, oLat, up, over)
        const L = law()
        step(gs, NO)
        return { steer: c.steer, tell: c.convTell, L }
    }

    // (a) the fire: wrong side, 22.4 m out (inside the window), grounded,
    //     un-armed — |lat| 10 clears the ceiling, the steer takes CONV_B
    seat(0, -10, 20)
    const L0 = law()
    const rngS = gs.rngS
    step(gs, NO)
    ok('rung 42: wrong side in the window — the rudder takes the bias (bit-exact)',
        c.steer === clamped(L0), `${c.steer} vs ${clamped(L0)}`)
    ok('rung 42: the fire state clears the ceiling — the bias is CONV_B exactly',
        L0.bias === CONV_B && L0.cd > CONV_R0 && L0.cd < CONV_R1, `cd=${L0.cd.toFixed(2)}`)
    ok('rung 42: the fire writes the receipt — convTell equals the bias (bit-exact)',
        c.convTell === L0.bias && c.convTell === CONV_B, `${c.convTell}`)
    ok('rung 42: the settle law draws zero rng — the lockstep stream stands still',
        gs.rngS === rngS, `${rngS} → ${gs.rngS}`)

    // (b) the proportional region: |lat| 4 → the bias is CONV_K × the offset,
    //     below the ceiling (hand-copy equality — the float seat is the proof)
    let f = fired(0, -4, 4)
    ok('rung 42: below the ceiling the bias is proportional — CONV_K × wrong-side',
        f.steer === clamped(f.L) && f.L.bias > 0 && f.L.bias < CONV_B
        && f.L.bias === CONV_K * -f.L.csq && f.tell === f.L.bias,
        `${f.steer} vs ${clamped(f.L)} (bias ${f.L.bias})`)

    // (c) blind inside CONV_R0 — a hull at the buoy is past the law. This is
    //     what keeps the g2/y1 miss-pins honest: their ~3 m wrong-side hulls
    //     expect MISS, and the tight rim never wakes the settle.
    f = fired(0, -3, 1)
    ok('rung 42: inside CONV_R0 the law sleeps — the tight rim miss stays a miss',
        f.steer === 0 && f.tell === 0 && f.L.csq < 0 && f.L.cd < CONV_R0, `cd=${f.L.cd.toFixed(2)}`)

    // (d) beyond the window the lap is not one long correction
    f = fired(0, -10, 40)
    ok('rung 42: beyond CONV_R1 the law sleeps — 41.2 m out is not an approach',
        f.steer === 0 && f.tell === 0 && f.L.bias === 0 && f.L.cd > CONV_R1, `cd=${f.L.cd.toFixed(2)}`)

    // (e) one-sided: the correct side owns the hull — a clean line keeps the
    //     plain bar (the mirror of the drift law's one-sidedness)
    f = fired(0, 10, 20)
    ok('rung 42: the CORRECT side stays plain — the law is one-sided',
        f.steer === 0 && f.tell === 0 && f.L.csq > 0)

    // (f/g) the air canon fences it — airborne and trick-armed sleep (rung 8)
    f = fired(0, -10, 20, { airborne: true, vy: 0.5, y: 5 })
    ok('rung 42: airborne stays plain — the air belongs to the flip commit (rung 8)',
        f.steer === 0 && f.tell === 0)
    f = fired(0, -10, 20, { trickArmed: 2 })
    ok('rung 42: a trick-armed hull stays plain — the commit owns the steer',
        f.steer === 0 && f.tell === 0)

    // (h) the mirror: yellow gate 1 — the wrong side is +lat, the bias −CONV_B.
    // The surgery carries the target with it: the judge loop reads targetArc
    // BEFORE syncTarget re-arms it, so a stale target turns the pending gate
    // into a phantom miss (measured: gate 1 judged -1 mid-pin).
    seat(0, -10, 20)
    c.judged[0] = 1
    c.targetIdx = 1
    c.targetArc = gs.course.gates[1].arc
    f = fired(1, 10, 20)
    ok('rung 42: the yellow gate mirrors — +lat wrong side takes −CONV_B',
        f.steer === clamped(f.L) && f.L.bias === -CONV_B && f.L.csq < 0 && f.tell === -CONV_B,
        `${f.steer} vs ${clamped(f.L)}`)

    // the fade: a fired tell decays ×0.8/tick once the window is past — the
    // receipt fades instead of freezing. Bit-exact from CONV_B, retired under
    // 0.02 (13 ticks), and the decay owns the field even when the law sleeps
    // (correct side here; a finished/judged-everything hull decays too).
    c.judged = new Array(N_GATES).fill(0)
    seat(0, 10, 20)
    c.convTell = CONV_B
    step(gs, NO)
    ok('rung 42: the tell decays ×0.8 a tick — bit-exact from CONV_B',
        c.convTell === CONV_B * 0.8, `${c.convTell}`)
    for (let k = 0; k < 30; k++) step(gs, NO)
    ok('rung 42: the fade retires — well past 13 ticks the tell is 0',
        c.convTell === 0, `${c.convTell}`)

    // (i) the convergence itself: 30 neutral steps from the wrong side close
    //     the gap — the boat settles onto the line the way the rider feels it
    //     grab (catches convoff: no move, convinv: the gap widens)
    c.judged = new Array(N_GATES).fill(0)
    c.targetIdx = 0
    c.targetArc = gs.course.gates[0].arc
    seat(0, -8, 15)
    const csqOf = () => {
        const cg = gs.course.gates[c.judged.findIndex((j) => j === 0)]
        const clat = { x: cg.tangent.z, z: -cg.tangent.x }
        return (cg.color === 'red' ? 1 : -1) * ((c.x - cg.x) * clat.x + (c.z - cg.z) * clat.z)
    }
    const csq0 = csqOf()
    for (let k = 0; k < 30; k++) step(gs, NO)
    const csq1 = csqOf()
    ok('rung 42: thirty neutral steps settle the hull onto the correct side',
        csq1 > csq0 && csq0 < 0, `${csq0.toFixed(3)} → ${csq1.toFixed(3)}`)
    ok('rung 42: the receipt stays live through the settle — it only goes quiet once the hull owns the line',
        c.convTell !== 0 || csq1 > 0, `tell ${c.convTell}, csq1 ${csq1.toFixed(3)}`)

    // (j) the receipt never touches the wire: convTell is cosmetic — the
    //     state hash stands still across a fired tell (serializeState's
    //     field list is explicit; this pins the exclusion)
    seat(0, -10, 20)
    const h0 = stateHash(gs)
    c.convTell = CONV_B
    const h1 = stateHash(gs)
    ok('rung 42: the tell is cosmetic — the state hash stands still',
        h0 === h1, `${h0} vs ${h1}`)
}

// The scope fence gets its own rival: MAKO seated in the settle window on the
// wrong side keeps the pad's steer EXACTLY — the law is human-ridden hulls
// only (id 0 or a live wire seat), and the tuned pack keeps its lines. The pad
// at this seat is the plain corner law with the heading on the plain target
// (skill 0 ⇒ the strain factor is exactly 1 and the push law sleeps — the
// rung-17 pattern), and steer 0 < 0.65 keeps a scope break clamp-visible.
{
    const gs = makeGame(7, 'sunny')
    const m = gs.crafts[1] // MAKO — id 1, not human: the law must never touch it
    const g = gs.course.gates[0]
    const lat = { x: g.tangent.z, z: -g.tangent.x }
    m.skill = 0
    m.x = g.x - lat.x * 8 - g.tangent.x * 15 // 17 m out, wrong side, gate armed
    m.z = g.z - lat.z * 8 - g.tangent.z * 15
    const px = g.x + lat.x * 2.3, pz = g.z + lat.z * 2.3 // the plain target (id 1 ⇒ +2.3)
    m.heading = Math.atan2(px - m.x, pz - m.z)
    Object.assign(m, { speed: 12, vy: 0, y: 0, airborne: false, trickArmed: 0, boost: 0, convTell: 0 })
    m.progress = g.arc - 15
    const L = gs.course.len
    m.progIdx = Math.round((((g.arc - 15) % L) + L) % L / L * gs.course.pts.length) % gs.course.pts.length
    const pad = rivalPad(gs, m) // pure at this state (t ≤ 3, vy ≥ −1.2)
    step(gs, { throttle: 0, steer: 0, brake: false, a: false, b: false })
    ok('rung 42: the scope fence — MAKO keeps the pad exactly, no bias, no re-aim',
        m.steer === pad.steer && pad.steer === 0 && pad.steer < 0.65 && m.convTell === 0,
        `pad ${pad.steer} → post ${m.steer}`)
}

// #6168 rung 20 — THE CARRY-OFF FLOOR: a fast hull over a falling face leaves
// the water rising-or-level. The measured disease (probe20, 12 seeds × 2 bays):
// the raw carry-off sum went NEGATIVE on 70.5% of storm launches (mean -0.61,
// min -4.79 u/s) — the "airborne launch off a kicker" inverted into a
// skip-and-slam in the marquee weather. The cure is the boundary the code's own
// comment already promised ("up, not down"): floor the sum at exactly 0 — no
// new constant to infer. Floors above 0 were swept and rejected: 0.5 raises
// storm real-air to 25%, but the extra air-fenced steering (×0.35 authority)
// makes the plain head miss gates and LOSES the storm win-pin (seeds 1, 42).
// The pins run the probe's own loop on 6 seeds × 2 bays (win-pin seeds
// 7/42/99/1234 + disease seeds 6168/424242). Brackets measured on THIS
// protocol — baseline: down 46.9%/67.9%, storm real-air 19.5%, ratio 2.17;
// cure: down 0%/0%, storm real-air 27.6%, ratio 1.81, launches 63.2/114.4.
{
    const SEEDS = [7, 42, 99, 1234, 6168, 424242]
    const S = { sunny: { vy: [], air: [], launches: 0, zero: 0 }, storm: { vy: [], air: [], launches: 0, zero: 0 } }
    for (const seed of SEEDS) for (const bay of ['sunny', 'storm']) {
        const gs = makeGame(seed, bay)
        const T = gs.crafts.map(() => ({ launches: 0, air: [], airT: 0 }))
        const prevAir = gs.crafts.map(() => false)
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            step(gs, autoPad(gs)); tick++
            gs.crafts.forEach((c, i) => {
                const t = T[i]
                if (c.airborne && !prevAir[i]) { t.launches++; S[bay].vy.push(c.vy); t.airT = 0 }
                else if (!c.airborne && prevAir[i]) { t.air.push(t.airT) }
                if (c.airborne) t.airT += 1 / 60
                prevAir[i] = c.airborne
            })
        }
        for (const t of T) { S[bay].launches += t.launches; S[bay].air.push(...t.air) }
        if (T.every((t) => t.launches === 0)) S[bay].zero++
    }
    const frac = (a, f) => a.filter(f).length / a.length
    const perCraft = (bay) => S[bay].launches / (SEEDS.length * 3)
    ok('rung 20: no launch throws the hull DOWN — the carry-off floor is 0 on every seed of both bays',
        frac(S.sunny.vy, (v) => v < 0) === 0 && frac(S.storm.vy, (v) => v < 0) === 0,
        `sunny min ${Math.min(...S.sunny.vy).toFixed(2)}  storm min ${Math.min(...S.storm.vy).toFixed(2)}`)
    ok('rung 20: storm air is REAL — >=20% of launches fly >=0.3 s (baseline 19.5%, cure 27.6%)',
        frac(S.storm.air, (x) => x >= 0.3) >= 0.20)
    ok('rung 20: the storm still launches MORE than the sunny — ratio >=1.5 (baseline 2.17, cure 1.81)',
        perCraft('storm') / perCraft('sunny') >= 1.5,
        `sunny ${perCraft('sunny').toFixed(1)} vs storm ${perCraft('storm').toFixed(1)}`)
    // rung 44 (#6892) recalibration: the honest tau shifted the air-throttle
    // coupling — flipWind holds longer, so less DISC_GAS leaks into the
    // trajectory and sunny launches land at 39.1/race (measured) instead of
    // >=40. The pin's intent — launches stay alive, no suppression "cure" —
    // holds; the floor moves to the measured reality. Never change the law to
    // fit a pin; recalibrate the pin to the law.
    ok('rung 20: launches stay alive — >=38 per race per craft and no zero-launch races (a suppression "cure" grounds the hull and grinds slower; rung-44 honest-tau coupling shifted the floor 40 -> 38, measured 39.1)',
        perCraft('sunny') >= 38 && perCraft('storm') >= 38 && S.sunny.zero === 0 && S.storm.zero === 0,
        `${perCraft('sunny').toFixed(1)}/${perCraft('storm').toFixed(1)}`)
    const simSrc20 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    // rung 24 (#6168) moved the speed coefficient 0.18 -> 0.20 (the measured
    // carry-off law); the floor the pin exists for — Math.max(0, ...) — is
    // untouched, byte-identical.
    ok('rung 20: the carry-off is the measured law (hand-copy match)',
        simSrc20.includes('c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20)'))
}

// ---- rung 21 (#6168): the launch-threshold family — one kicker law, the storm hair retired ----
// LAUNCH_VY_STORM (-2.35) was the last launch constant with INFERRED provenance
// ("keeps lines rideable" — never measured off the sim). It predated the rung-20
// carry-off floor: when the raw sum could throw the hull DOWN, the bigger storm
// sea meant more down-throws, so the hair suppressed them to keep lines rideable.
// With the floor in place the hair only stole air — probe21 (12 seeds × 2 bays):
// the band [-2.35, -1.90) held 1758 episodes, 562 stolen, 70.3% of the stolen
// carrying a real-air counterfactual (mean vy 0.58). The cure deletes the hair:
// one LAUNCH_VY = -1.90 for both bays, no new constant to infer. The 7.5 speed
// gate stays — structurally benign: surfVy < -1.90 && speed <= 7.5 floors the
// carry-off at 0 anyway, so it blocks level skips, never real air (0 of 4379
// blocked opportunities carried a real-air counterfactual).
// Pins run the win-pin protocol (6 seeds, storm bay — the hair was a storm-only
// law). The hero's storm loss 424242 is cured (probe22b: 8.45 s win); win-pins
// stay a sweep-level criterion, not a hard pin here (convention: rung 20).
// RETARGET (rung 25, #6168): the old >=140 launch-count floor pinned a proxy —
// the sampler showed 43.6% of the pinned launches were vy===0 LEVEL SKIPS
// (med airT 0.02 s), and real airs per race per craft are CONSTANT across the
// whole launch-law family (37-41): the count could move 40% without the air
// moving at all. The pin now counts the AIR — launches that fly >=0.3 s, the
// same real-air definition as rung 20. Brackets on THIS protocol: hair-era
// 6.4, pre-rung-20 ~9.3, capped-deficit cure 38.8 (share 34%). >=30 separates
// the disease from every cure with margin; the count stays in the readout.
{
    const SEEDS = [7, 42, 99, 1234, 6168, 424242]
    let stormLaunches = 0, stormReal = 0
    for (const seed of SEEDS) {
        const gs = makeGame(seed, 'storm')
        const airT = gs.crafts.map(() => 0)
        const prevAir = gs.crafts.map(() => false)
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            step(gs, autoPad(gs)); tick++
            gs.crafts.forEach((c, i) => {
                if (c.airborne && !prevAir[i]) { stormLaunches++; airT[i] = 0 }
                else if (!c.airborne && prevAir[i] && airT[i] >= 0.3) stormReal++
                if (c.airborne) airT[i] += 1 / 60
                prevAir[i] = c.airborne
            })
        }
    }
    const perCraft = stormLaunches / (SEEDS.length * 3)
    const realPerCraft = stormReal / (SEEDS.length * 3)
    const simSrc21 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    ok('rung 21: one launch law for both bays — the storm hair is gone (hand-copy match)',
        simSrc21.includes('surfVy < LAUNCH_VY && c.speed > 7.5 && !c.finished') && !simSrc21.includes('LAUNCH_VY_STORM'))
    ok("rung 21: the hair's air comes home — >=30 real airs (>=0.3 s) per race per craft (hair 6.4, cure 38.8)",
        realPerCraft >= 30, `${realPerCraft.toFixed(1)} real of ${perCraft.toFixed(1)} launches`)
}

// ---- rung 22 (#6168): the crest-kick bonus — the storm sends flip ----
// The gap rung 21 recorded as STRUCTURAL: max storm launch vy 1.40 vs the
// 2.53 m/s flat-water flip floor (VY_FLIP = FLIP_T*G/2) — the strong tail
// (speed above the storm knee) was flat-water non-flip air. probe23's window
// (C-shape: an additive bonus over a speed knee, the rung-20 floor kept
// BYTE-IDENTICAL) + probe24's live sweep picked the point: K=13 B=0.4 — the
// only candidate that keeps EVERY pin while lifting the flip reads. Rejected
// on measured losses: K=12 B=0.4 (207 flip-potential launches) LOSES the
// storm win-pin #6168 and drops launches to 137.5 (< the >=140 floor);
// K=13 B=0.5 drops launches to 135.3 (< floor). The cure lifts storm
// flip-capable air 14.9% -> 17.4% (12-seed anatomy), max air 1.38 -> 1.45 s,
// and repairs the anatomy loss (#2026: 11/12 -> 12/12). The pin runs the
// 12-seed anatomy protocol, storm bay: the flip-band share floor 16%
// separates baseline (14.9%) from cure (17.4%); mutant `kickoff` (bonus
// stripped — the law reverts to rung 21) goes red on both pins.
{
    const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
    const FLIP_T = FLIP_BAND / 11.0 // 0.5166 s — FLIP_RATE mirrors sim.js
    let launches = 0, flipAir = 0
    for (const seed of SEEDS) {
        const gs = makeGame(seed, 'storm')
        const airT = gs.crafts.map(() => 0)
        const prevAir = gs.crafts.map(() => false)
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            step(gs, autoPad(gs)); tick++
            gs.crafts.forEach((c, i) => {
                if (c.airborne && !prevAir[i]) { launches++; airT[i] = 0 }
                else if (!c.airborne && prevAir[i] && airT[i] >= FLIP_T) flipAir++
                if (c.airborne) airT[i] += 1 / 60
                prevAir[i] = c.airborne
            })
        }
    }
    const share = flipAir / launches
    ok('rung 22: storm sends flip — >=16% of storm launches fly the flip band (baseline 14.9%, cure 17.4%)',
        share >= 0.16, `${(share * 100).toFixed(1)}% (${flipAir}/${launches})`)
    const simSrc22 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    // rung 24 (#6168) moved the speed coefficient 0.18 -> 0.20 inside the
    // carry-off sum; the rung-20 floor and the rung-22 kick term are
    // byte-identical (the kick rides the same line the pin hand-copies).
    ok('rung 22: the crest-kick bonus is the measured law (hand-copy match — rung-20 floor byte-identical)',
        simSrc22.includes('c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20) + Math.max(0, c.speed - 13) * 0.4'))
}

// ---- rung 46 (#6921): the handstand's window fits the honest air — the full charge pays ----
// History: rung 23 (#6168) measured the same disease once before — the committed
// air a FULL charge cost was beyond the game's own ceiling, and the cure was one
// measured constant (0.5 -> 0.4 step, window 1.364 s inside the 1.45 s storm
// ceiling with 5 ticks of margin). Rung 44's launch law then cut the ceiling
// itself: probe-tidal-air-census measured hand-armed airs at RIVAL1 max 0.72 s /
// RIVAL2 max 0.70 s (p50 0.02) — the 1.364 s window never fit again, the
// advertised 3/3 + 0.34 sprint charge paid ZERO across 12 races (handPartial 2
// per rival; only chunks 1–2 ever landed). The cure is rung 23's own shape at
// the new ceiling: 0.16 is the largest 0.01 step whose window (0.164 + 3 × 0.16
// = 0.644 s) fits the 0.70 s armed ceiling with ≥3 ticks (0.05 s) of margin —
// (0.70 − 0.164 − 0.05)/3 = 0.162. Trick economy holds: 0.644 > spin 0.598 >
// flip 0.517. Two pins: the arithmetic (window vs the hand-copied census
// ceiling) and the wiring (a forced skim AT the measured ceiling pays 3/3 and
// banks the sprint charge — under the old 0.4 step this same air paid ONE).
{
    // hand-copied census constants (probe-tidal-air-census, post-rung-44):
    const ARM_CEIL = 0.70  // RIVAL2 max hand-armed air (s) — the honest ceiling
    const MARGIN = 0.05    // ≥3 ticks of slack, rung 23's own margin law
    const HV = 1.15, HR = 7.0, HS = 0.16, HC = 3
    const window = HV / HR + HC * HS // hand-copy: TO_VERT + CAP × STEP = 0.644 s
    ok('rung 46: the handstand window fits the honest armed air (0.644 <= 0.65)',
        window <= ARM_CEIL - MARGIN + 1e-9, `window=${window.toFixed(3)} ceiling=${ARM_CEIL}`)
    const simSrc46 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    ok('rung 46: the handstand step is the measured law (hand-copy match)',
        simSrc46.includes('const HAND_STEP = 0.16'))
    // the wiring: a forced skim at the measured ceiling, read straight off the
    // events — brake+gas through a 0.767 s air pays 3/3 and banks the 0.34.
    const idle46 = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const g46 = makeGame(7)
    for (let t = 0; t < 92; t++) step(g46, idle46) // wait out the start lights
    const p46 = g46.crafts[0]
    p46.x = 0; p46.z = -20 // gate-inert spot, upstream of gate 0 (rung 12's law)
    p46.heading = Math.atan2(-1, 0)
    p46.speed = 12
    p46.progress = g46.course.gates[0].arc
    p46.progIdx = Math.round((g46.course.gates[0].arc / g46.course.len) * 720) % 720
    p46.airborne = true; p46.vy = 2.8
    p46.y = heightAt(p46.x, p46.z, g46.t, g46.seaCur) + 0.6
    p46.boost = 0 // pin the before-value
    let evs46 = []
    for (let t = 0; t < 320 && g46.crafts[0].airborne; t++) {
        step(g46, { ...idle46, brake: true, throttle: 1 })
        evs46.push(...g46.events.splice(0))
    }
    const hs46 = evs46.filter((e) => e.type === 'handstand')
    ok('rung 46: a skim at the armed ceiling pays the FULL 3/3 and banks the sprint charge',
        hs46.length === 3 && p46.boost >= 0.33, `pays=${hs46.length} boost=${p46.boost.toFixed(2)}`)
}

// ---- rung 24 (#6168): the launch margin — the carry-off rides the 0.20 law ----
// The disease the sampler named (probe-tidal-launch-timing, this rung): the
// storm launch floor was the thinnest pin on the board — rung 23's handstand
// window legitimately thinned the census 147.6 -> 144.4 against the >=140
// floor (margin 4.4), and the anatomy said WHY the margin was fragile: 49.2%
// of storm launches were vy === 0 LEVEL SKIPS (med airT 0.02 s), and one
// rival's sunny line launched 19.9/race against its sibling's 138.7. The
// attribution was exact: rung 23's whole loss rode seed 99's r2 (194 -> 176;
// every other seed identical) — the reachable full charge made the rival hold
// the handstand brake longer and bleed way on bailed exits.
// The sweep (8 candidates, live-sweep discipline, the sampler as the measuring
// stick) found ONE point that heals the margin without losing a pin: the
// carry-off speed coefficient 0.18 -> 0.20. Launches carry real vertical now
// (storm med launch vy 0.02 -> 0.15), the skip share falls (49.2% -> 43.6%
// storm, 39.8% -> 22.6% sunny), the r1 desert heals (19.9 -> 40.8), and the
// census jumps 144.4 -> 153.3 — margin 13.3, three times the old headroom.
// Rejected on measured losses: 0.19 (launches 159.8 but hero A 4/6 B 9/12 —
// the win criterion breaks), 0.22 (launches 129.6, under the floor), the
// LAUNCH_VY band (-1.85: hero 5/6 + 10/12; -1.80: under the floor), the
// crest-kick family (K 12.6/12.8: 12.6 loses an anatomy hero win; B 0.35/0.45:
// under the floor — probe24's K=13 B=0.4 optimum holds), the 7.0 gate (+3.3
// margin, junk skips 49.9%). 0.20 is a knife-edge the way K=13 B=0.4 was:
// the sweep's only all-pins point, recorded here so the next rung measures
// from a healed margin instead of a flagged one.
// The pin runs the rung-20/21 protocol (6 seeds, storm). RETARGET (rung 25,
// #6168): the old >=148 count floor pinned the same junk-skip proxy — with
// the capped-deficit law (rung 25) real airs hold at 38.8 while the count
// settles at 114.2, so the count floor reads the cure as red. The pin now
// measures the DISEASE rung 24 was really about: the level-skip share.
// Brackets: 0.18 law 49.2%, 0.20 law 43.6% (both red); capped-deficit cure
// 0.0% (green at every cap 50/75/100 measured). <=0.10 sits far under the
// disease and above any legitimate flat-water launch; the count stays in the
// readout. Mutant carrycap (the cap term stripped) goes red here AND on the
// full-line hand-copy. The hand-copy pins the measured law.
{
    const SEEDS = [7, 42, 99, 1234, 6168, 424242]
    const vys = []
    for (const seed of SEEDS) {
        const gs = makeGame(seed, 'storm')
        const prevAir = gs.crafts.map(() => false)
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            step(gs, autoPad(gs)); tick++
            gs.crafts.forEach((c, i) => {
                if (c.airborne && !prevAir[i]) { vys.push(c.vy) }
                prevAir[i] = c.airborne
            })
        }
    }
    const perCraft = vys.length / (SEEDS.length * 3)
    const skipShare = vys.filter((v) => v === 0).length / vys.length
    ok('rung 24: the launch margin is healed — level-skip share <=0.10 per storm launch (0.18 law 49.2%, 0.20 law 43.6%, capped-deficit 0.0%)',
        skipShare <= 0.10, `${(skipShare * 100).toFixed(1)}% of ${perCraft.toFixed(1)} launches/race/craft`)
    const simSrc24 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    ok('rung 24: the carry-off is the measured 0.20 law (hand-copy match)',
        simSrc24.includes('c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20) + Math.max(0, c.speed - 13) * 0.4'))
}

// ---- rung 25 (#6168): the sea law — the carry-off is a shortfall-capped deficit ----
// The disease the retargeted pins named: the launch count was a junk-skip proxy
// — 43.6% of storm launches were vy===0 level skips (med airT 0.02 s), and the
// real-air census was CONSTANT (37-41 per race per craft) across every launch-
// law family measured, so the count floor could not see the cure or the
// disease. The sampler sweeps (11 candidates, live-sweep discipline: edit ->
// win-gate -> sampler -> restore) found the cure in the deficit family: when
// the raw carry-off sum floors at 0 (the hull would skip), the hull rises by
// the water's fall — capped so a cliff-drop cannot launch the hull to orbit.
// Rejected on measured losses: the PLAIN deficit bonus (no cap) is census-
// fatal at every depth (153.3 -> 97-130 launches; def75 also LOSES the storm
// win), and cap25 loses hero wins (A 5/6, B 11/12). Cap sweep 50/75/100
// holds EVERY win (A 6/6, B 12/12 incl. seed 1) with skip share 0% at all
// three; 100 has the best tail (flip-capable air 23/26% pin/anatomy, full-
// charge airs 4/6, realAbs 39.3/37.4, launches 114.2, ratio 2.06) and ships.
// The saturation record — gate family (-1.85/-1.80, 7.0), coefficient family
// (0.19/0.22), kick family (K 12.6/12.8, B 0.35/0.45), plain deficit, cap25 —
// all measured and rejected: the launch law is SATURATED; further runs
// measure the sea, not the kicker. The pin hand-copies the FULL LINE: the
// old pins were includes() substrings and could not see an appended term
// (a double-cap corruption shipped past them mid-sweep) — the full line,
// comment included, is the law.
{
    const simSrc25 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    ok('rung 25: the carry-off is the measured capped-deficit law (full-line hand-copy)',
        simSrc25.includes('c.vy = Math.max(0, surfVy * 0.85 + c.speed * 0.20) + Math.max(0, c.speed - 13) * 0.4 + Math.min(Math.max(0, -(surfVy * 0.85 + c.speed * 0.20)), Math.max(0, LAUNCH_VY - surfVy) * 1.00) // carry off the crest: up, not down — shortfall-capped deficit (#6168 rung 25)'))
}

// ---- rung 26 (#6168): the sea anatomy — chatter pays, and the tax is load-bearing ----
// The rung-25 handoff realized: the sea probe (probe-tidal-sea-anatomy) measured
// the storm census — 60.8% of launches are CHATTER, and the mass is one point:
// 1-tick hops are 58.5% of ALL launches (2–12 ticks sparse ~4%, >15 ticks
// 35.7%). Every hop paid the exit law: mean tax 0.9679 vs 0.9695 for sends,
// chains compounding to 0.8975, and the human-visible harm is real — an
// uncommitted hull pays toward the 0.80 floor on a 17 ms hop it cannot see.
// So the cure family was swept: EXIT_HOP exempts landings whose whole air is
// under the threshold — 0.04 (<=2 ticks), 0.06 (<=3), 0.1 (<=5), 0.21 (<=12),
// exempting 59.3–62.7% of launches at every depth. ALL FOUR DIED THE SAME
// WAY: the storm win-pin flips on seed 42 (A 5/6, B 11/12) and the real-air
// margin thins under the alarm (+6.6..+7.3 vs the baseline +9.3). The
// mechanism is field-level, not per-craft: the hero pays the MOST chatter tax
// (472 landings × 0.399 m/s over the 6 pin races) yet LOSES time when it is
// removed (seed 42 storm, depth 0.21: hero 89.33 -> 90.22 s, rivals
// 92.98 -> 87.40 and 103.50 -> 96.53) — the launch census drops 6–12% and
// the whole sea economy re-shuffles around the faster hulls. The chatter tax
// is LOAD-BEARING balance: the exemption family is SATURATED — do not re-sweep
// thresholds without a NEW measured disease. The remaining cure space is
// presentation (make the hop visible / commit it) or arming — #6570's scope.
// The pin hand-copies BOTH exit lines as a block (the rung-25 full-line
// lesson): an exemption wrapper between them, an exempted exitQ, or an
// appended term all break the match. Mutant hopexempt (the soft-landing
// exemption — the plausible cure shape) reddens this pin AND two
// pre-existing ones — the settle pin (gas+brake never crawls) and the storm
// win pin (seed 42 flips) — so the exemption was never mergeable; the
// block's job is the source-level guard that NAMES the law, not first witness.
{
    const simSrc26 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/sim.js'), 'utf8')
    ok('rung 26: the exit law is unconditional — chatter pays the send tax (hand-copy block match)',
        simSrc26.includes('c.exitQ = exitQuality(pad.brake, c.throttle, c.lean, c.absorb)\n            c.speed *= exitMultiplier(pad.brake, c.throttle, c.lean, c.absorb)\n'))
}

// ---- #6886 RUNG 43: THE SPRINT MULTIPLIER IS HONEST -------------------------
// V_BOOST 1.32 was fiction: the boosted cap V_MAX × V_BOOST = 22.44 m/s sat
// ABOVE the drive terminal sqrt(THRUST/DRAG) ≈ 18.9, so the cap never bound
// while boosting — a 12-race census measured boosting-at-vCap 0.0% (the
// sprint bought terminal, not the promised 32% speed). The cure costs thrust
// SQUARED: in quadratic drag a speed promise costs thrust², so V_THRUST =
// V_BOOST² lifts the boosted terminal to sqrt(THRUST × V_THRUST / DRAG) ≈
// 24.95 — above the cap, so the cap binds and the multiplier is real. The
// cruise leg is untouched (terminal ≈ 19 stands; the 17 cap still binds).
// The drive leg is NOT airborne-gated, but slope/scrub are — so the airborne
// hull is the bit-exact mirror window (the expectLanding pattern): one tick,
// hand-copied force, === assertion. The mirrors import the constants, so they
// pin the FORMULA; the CONSTANTS are pinned by the derivation + the race-speed
// pins above (mutant sprintflat reddens those, the mirrors stay green by
// design — a formula change reddens the mirrors instead).
{
    const V_CAP = V_MAX * V_BOOST // 22.44 — the promised boosted ceiling
    const boostTick = (startV, boosted) => {
        const gs = makeGame(7, 'sunny')
        for (let i = 0; i < 100; i++) step(gs, autoPad(gs)) // the start lights are gone by tick 92
        const c = gs.crafts[0]
        Object.assign(c, { airborne: true, vy: 0.5, y: 5, boost: 0.5, penalty: 0, speed: startV })
        const pre = c.speed
        const rain = rainAt(gs, c.x, c.z)
        step(gs, { throttle: 1, steer: 0, brake: false, a: false, b: boosted })
        // hand-copy of the airborne drive leg (sim.js:888-891) — no slope, no
        // scrub, throttle 1: the leg the air window strips down to
        const thrust = THRUST * (boosted ? V_THRUST : 1)
        let v = pre + (thrust - (DRAG + RAIN_DRAG * rain) * pre * pre) * DT
        const vCap = V_MAX * (boosted ? V_BOOST : 1)
        if (v > vCap) v = Math.max(vCap, v - 8 * DT) // ease off, don't clip
        if (v < 0) v = 0
        return { actual: c.speed, mirror: v }
    }
    ok('rung 43: V_THRUST is the squared promise — V_BOOST² exactly',
        V_THRUST === V_BOOST * V_BOOST, `${V_THRUST} vs ${V_BOOST * V_BOOST}`)
    const bt = boostTick(17, true)
    ok('rung 43: the sprint opens the throttle from cruise — bit-exact, past 17',
        bt.actual === bt.mirror && bt.actual > V_MAX, `${bt.actual} vs ${bt.mirror}`)
    const ov = boostTick(22.5, true)
    ok('rung 43: overspeed eases onto the promised cap — bit-exact at 22.44',
        ov.actual === ov.mirror && ov.actual === V_CAP, `${ov.actual} vs ${ov.mirror} (cap ${V_CAP})`)
    const cr = boostTick(17, false)
    ok('rung 43: the cruise leg is untouched — plain THRUST, the 17 cap binds bit-exact',
        cr.actual === cr.mirror && cr.actual === V_MAX, `${cr.actual} vs ${cr.mirror}`)
}

// ---- #6846 TIME TRIALS: the solo clock attack is sim law ------------------
// WR64's time trials race a FIXED course and record the best time. The
// cabinet rides the same law through mechanisms that already exist: the
// course is buildCourse(seed), so a fixed seed per course IS the fixed
// course, and THE CUT's out law strikes both rival seats into a solo field.
// No sim law changed for TT — these pins prove the ride stays pure and
// deterministic. #6861 item 5: three courses ride the same law — STORM II
// shares the storm bay on its own MEASURED seed, and the book keys
// 'sunny'/'storm' stay byte-identical to the old bay keys.
{
    const solo = makeGame(TT_COURSES[0].seed, TT_COURSES[0].bay, [1, 2])
    ok('TT: the out law strikes both rivals — one hull lines up',
        solo.crafts.length === 1 && solo.crafts[0].id === 0)
    ok('TT: each course carries its own fixed seed',
        TT_COURSES.every((c) => {
            const g = makeGame(c.seed, c.bay, [1, 2])
            return g.seed === c.seed && g.stage === c.bay
        }),
        TT_COURSES.map((c) => `${c.key}=${c.seed.toString(16)}`).join(' '))
    const a = makeGame(TT_COURSES[0].seed, TT_COURSES[0].bay, [1, 2])
    const b = makeGame(TT_COURSES[0].seed, TT_COURSES[0].bay, [1, 2])
    ok('TT: the same seed rebuilds the same course (fixed course)', stateHash(a) === stateHash(b))
    const c = makeGame((TT_COURSES[0].seed ^ 0x55aa) >>> 0, TT_COURSES[0].bay, [1, 2])
    ok('TT: a different seed is a different course', stateHash(a) !== stateHash(c))
    // #6861 item 5: three courses, three distinct waters. Distinctness is
    // measured on the GATE LAYOUT itself — stateHash rides rngS/sea, not
    // geometry, so a shared-bay pair (STORM vs STORM II) proves nothing there.
    ok('TT item 5: the three course seeds are distinct',
        new Set(TT_COURSES.map((x) => x.seed)).size === 3,
        TT_COURSES.map((x) => x.seed.toString(16)).join(' '))
    const layout = (seed) => buildCourse(seed).gates.map((g) => `${g.x.toFixed(2)},${g.z.toFixed(2)}`).join('|')
    ok('TT item 5: the three gate layouts are distinct (STORM II is its own water)',
        new Set(TT_COURSES.map((x) => layout(x.seed))).size === 3)
    // solo win: autoPad takes the clock on every course's fixed water
    for (const tc of TT_COURSES) {
        const g = makeGame(tc.seed, tc.bay, [1, 2])
        run(g, 240)
        const t = g.crafts[0].finishT
        ok(`TT: autoPad takes P1 on the ${tc.key} fixed course`,
            g.done && g.rank === 1 && g.crafts[0].finished, `t=${t.toFixed(2)}`)
        ok(`TT: the ${tc.key} solo clock is sane (45–140 s)`, t > 45 && t < 140, `t=${t.toFixed(2)}`)
    }
}

// ---- #6861 item 7: the clock-attack start cue ------------------------------
// TT shares RACE's countdown; the cue is presentation only — a stopwatch
// wind-up fired exactly once inside the TT branch of startRace, on the house
// audioController path. The ttmute mutant deletes the call: these pins must
// go red when it does.
{
    const jsxTT = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('TT cue: the wind-up is defined on the house audio path',
        jsxTT.includes("ttStart: () => { audioController.playTone(523, 0.05, 'square', 0.1); audioController.playTone(523, 0.05, 'square', 0.1, 0.09); audioController.playSweep(523, 784, 0.24, 'triangle', 0.11, 0, 0.18) }"))
    ok('TT cue: the call sits in the TT branch, right after startRaceWith',
        jsxTT.includes('startRaceWith(course.seed, course.bay, false, null, [1, 2])\n                sfx.ttStart()'))
    ok('TT cue: exactly one call site — no double-sting, no leak into RACE',
        jsxTT.split('sfx.ttStart()').length === 2)
}

// ---- #10438 STUNT MODE: the points run ends on the horn, not the line ------
// WR64's fourth menu mode is a points run against the clock on a fixed
// course. The ride is pure: the same solo grid the trials line up (THE CUT's
// out law strikes both rivals), the same fixed water (the course's seed IS
// the course). The END law lives in index.jsx only — the sim keeps looping
// laps until the horn cuts at STUNT_CLOCK, and a lap-3 crossing before the
// horn still settles on points. No sim law changed; these pins prove the
// ride stays pure and the horn stays the only judge.
{
    const solo = makeGame(TT_COURSES[0].seed, TT_COURSES[0].bay, [1, 2])
    ok('stunt: the ride is the trials\' solo grid — one hull lines up',
        solo.crafts.length === 1 && solo.crafts[0].id === 0)
    const jsxS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('stunt: the horn cuts the run at STUNT_CLOCK seconds',
        jsxS.includes('const STUNT_CLOCK = 120') && jsxS.includes('gs.t >= STUNT_CLOCK) settleStunt()'))
    ok('stunt: a lap-3 crossing before the horn settles on points, not the line',
        jsxS.includes("modeRef.current === 'stunt' && !net.active && !seriesRef.current) { settleStunt(); return }"))
    ok('stunt: the settle guards the double-cut (horn and line share one path)',
        jsxS.includes('if (stuntSettledRef.current) return'))
    ok('stunt: the book is per-course POINTS on the machine',
        jsxS.includes("tidalrush.stunt.") && jsxS.includes('saveStuntBest(course.key, pts)'))
    ok('stunt: the picker walks to it as the fourth mode',
        jsxS.includes("const order = ['race', 'series', 'time', 'stunt']") && jsxS.includes("pickMode('stunt')"))
    ok('stunt: the HUD counts the horn down, not the race up',
        jsxS.includes('STUNT_CLOCK - gs.t'))
    ok('stunt: the sheet speaks points, with the trials\' record language',
        jsxS.includes('result.stunt ?') && jsxS.includes('OVER YOUR BEST'))
}

// ---- #10751 scout r18: RACE's memory — the bay book --------------------------
// Every other surface spoke the record vocabulary (TT book + ghost, STUNT
// points book, series RECORD badges) while a plain race greeted a personal
// best in silence. WR64's law is that the machine remembers: per-bay best
// finish time in localStorage, read at the line (never cached stale),
// recorded only on a booked solo crossing, celebrated in the trials'
// ceremony on the sheet and read back on the picker's ledger. The season
// keeps its RECORD-badge law, rooms keep their podium, the sim never sees a
// byte. Static pins in the house idiom — the browser proof rides the scout legs.
{
    const jsxBook = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('race book: the bay book is per-bay seconds on the machine',
        jsxBook.includes('tidalrush.race.') && jsxBook.includes('saveRaceBest(gs.stage, finishT)'))
    ok('race book: read at the line, so a record only ever improves',
        jsxBook.includes('const prev = loadRaceBest(gs.stage)') && jsxBook.includes('prev == null || finishT < prev'))
    ok('race book: only a booked solo crossing records — season and rooms keep their laws',
        jsxBook.includes('if (soloRace && her && her.finished)'))
    ok('race book: the record rides the house sting',
        jsxBook.includes('if (record) { saveRaceBest(gs.stage, finishT); sfx.record(true) }'))
    ok('race book: the sheet celebrates in the trials\' ceremony, in the race\'s voice',
        jsxBook.includes('data-race-burst') && jsxBook.includes('NEW BAY RECORD') && jsxBook.includes('BAY BOOK OPENED'))
    ok('race book: a race that stood reads the book quietly',
        jsxBook.includes('BAY BOOK ${fmtBest(result.raceBook.prev)}'))
    ok('race book: the picker ledger reads the books fresh, every render',
        jsxBook.includes('data-race-book-picker') && jsxBook.includes('loadRaceBest(key)'))
}

// ---- #6861 item 6: the record-moment celebration ---------------------------
// The record pill slams in, a splash ring opens and a deterministic droplet
// fan bursts behind it — presentation only, on top of the finish sheet the
// record law already earned (the sheet's copy, the book law and the sim law
// are untouched). The recflat mutant zeros the fan: these pins must go red.
{
    const jsxRec = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('TT record: the droplet fan is deterministic law (14 drops, no RNG)',
        jsxRec.includes('const TT_DROPS = 14') && jsxRec.includes('const ttDrop = (i) =>'))
    ok('TT record: the sheet slams the pill and fires ring + fan',
        jsxRec.includes('@keyframes tt-rec-slam') && jsxRec.includes('@keyframes tt-drop') && jsxRec.includes('@keyframes tt-ring') && jsxRec.includes('data-tt-burst'))
    ok('TT record: exactly one burst site — the record branch only, sheet copy untouched',
        jsxRec.split('data-tt-burst').length === 2 && jsxRec.includes("'NEW RECORD — FIRST RUN ON THIS MACHINE'"))
}

// ---- #6861 item 9: the DNF sound pin ----------------------------------------
// A run that never reaches the line writes the book nothing and plays no
// record sting: the sting call and the book write ride ONE guard at the line,
// and the sting has no second, unguarded call site. The tidaldrive DNF leg
// proves the behavior side; these pins prove the voice side. The ttdnf mutant
// drops the guard — every finish records — and these pins must go red.
{
    const jsxTT = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('TT DNF: the book write and the record sting ride one guard',
        // #9165: the guarded write books finishT (the crossing tick's time),
        // never drain-time gs.t — the pin rides the guard, not the time source.
        // #9375: the streak write rides the SAME guard — one ledger, one guard.
        jsxTT.includes('if (record) { saveTTBest(course.key, finishT); saveTTSplits(course.key, runSplitsRef.current); saveTTGhost(course.key, ttTraceRef.current); saveTTStreak(course.key, streak); ttBestRef.current = finishT; sfx.record(true) }'))
    ok('TT DNF: the sting has no second, unguarded call site',
        // #10438: STUNT's sting is the third call site and rides its own
        // guard — settleStunt plays it only under `if (record)`, at the horn
        // or at a lap-3 crossing (a finished run), never on a DNF.
        // #10751: the bay book's sting is the fourth and rides the SAME
        // shape — the race book plays it only under `if (record)`, at the
        // hero's booked crossing, never on a DNF (her.finished gates it).
        jsxTT.split('sfx.record(').length === 5
            && jsxTT.includes('if (record) { saveStuntBest(course.key, pts); stuntBestRef.current = pts; sfx.record(true) }')
            && jsxTT.includes('if (record) { saveRaceBest(gs.stage, finishT); sfx.record(true) }'))
}

// ---- #6861 item 2: split times ----------------------------------------------
// WR64's read trials split against the book mid-run. The ledger rides the
// sim's own gate law: final-lap passes book the ledger (#10286 rank 3 — the
// next section), gate seconds are the tick clock (e.t * DT), and the line IS
// a gate — the last
// pass lands on finishT to float dust. The book is storage law: a JSON array
// of gate seconds written under the SAME guard as the record (#6861 item 9),
// erased with the book, and an old book without splits degrades to null —
// raw split numbers, never deltas. The ttdnf mutant (guard dies) reddens the
// ledger pin below just as it reddens the DNF pin.
{
    const jsxSplit = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('TT splits: the book loader validates (array of finite positive seconds)',
        jsxSplit.includes('Array.isArray(v) && v.length > 0 && v.every((x) => Number.isFinite(x) && x > 0)'))
    ok('TT splits: the ledger write rides the record guard',
        jsxSplit.includes('saveTTSplits(course.key, runSplitsRef.current)'))
    ok('TT splits: erase clears the book AND its splits',
        jsxSplit.includes('localStorage.removeItem(ttKey(course)); localStorage.removeItem(ttSplitsKey(course))'))
    ok('TT splits: the ledger has exactly one writer — the pass branch',
        jsxSplit.split('runSplitsRef.current[e.i] = e.t * DT').length === 2)
    ok('TT splits: the book loads once, at the TT start',
        jsxSplit.split('ttBookSplitsRef.current = loadTTSplits(course.key)').length === 2)
    ok('TT splits: the chip exists once and is written only in TT mode',
        jsxSplit.split('data-hud="split"').length === 2
        && jsxSplit.includes("modeRef.current === 'time' && !net.active && hud.split"))
    ok('TT splits: the run ledger clears with the restart',
        jsxSplit.includes('runSplitsRef.current = []'))
    // sim legs — the ledger's raw material is the gate law itself
    for (const tc of TT_COURSES) {
        const g = makeGame(tc.seed, tc.bay, [1, 2])
        const all = run(g, 240)
        const evs = all.filter((e) => e.type === 'pass' && e.id === 0)
        const secs = evs.map((e) => e.t * DT)
        ok(`TT splits (${tc.key}): passes carry integer ticks, the ledger's clock`,
            evs.length > 0 && evs.every((e) => Number.isInteger(e.t) && e.t > 0))
        ok(`TT splits (${tc.key}): gate seconds strictly increase`,
            secs.every((s, i) => i === 0 || s > secs[i - 1]), `n=${secs.length}`)
        ok(`TT splits (${tc.key}): every gate lands in the ledger across the laps`,
            new Set(evs.map((e) => e.i)).size === N_GATES)
        const fin = g.crafts[0].finishT
        // #11452 re-bless: the pads reshape the hero's line, so the final gate
        // is not always PASSED — sunny's head now skips gate 9 on the last lap
        // (measured: the miss @74.05 s stamps the clock, the last pass 70.75 s;
        // storm/storm2 still cross on the pass). The law underneath is
        // unchanged: the line IS a gate — the finish clock stamps at the FINAL
        // gate's verdict, pass or miss alike (gates judge in index order, so
        // the race's last gate event is always gate N_GATES−1's verdict).
        const verdicts = all.filter((e) => (e.type === 'pass' || e.type === 'miss') && e.id === 0)
        const lastV = verdicts[verdicts.length - 1]
        ok(`TT splits (${tc.key}): the line is a gate — the final verdict IS the clock`,
            lastV.i === N_GATES - 1 && Math.abs(lastV.t * DT - fin) < 1e-6,
            `last=${lastV.type} g${lastV.i}@${(lastV.t * DT).toFixed(4)} fin=${fin.toFixed(4)}`)
    }
}

// ---- #10286 rank 3: the final-lap book law ----------------------------------
// The phantom: the ledger was last-pass-wins across ALL laps, so a gate passed
// clean on lap 2 but missed on the final lap kept its lap-2 entry — finite,
// loader-accepted — and the next run's final-lap delta read against it: a
// lap-scale phantom (framed: G3 +23.90 / G4 −29.58 on a ~26 s lap while every
// other gate sat inside ±4 s). The law now: the ledger books FINAL-lap passes
// only — the same finalLap test the chip's delta rides, one declaration, two
// readers. A gate with no final-lap pass is a hole; the loader's every-finite
// law rejects the book; both readers degrade to raw gate times. A clean run is
// a no-op: every gate has a final-lap pass, so the guarded write books all ten.
// The ttsplitlap mutant (the guard dies) reddens the write pin below.
{
    const jsxBook = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('TT book: the ledger write is guarded by the chip\'s finalLap — one law, two readers',
        jsxBook.includes('if (finalLap) runSplitsRef.current[e.i] = e.t * DT')
        && jsxBook.split('const finalLap = (gs.crafts[0]?.lap ?? 1) >= LAPS').length === 2
        && jsxBook.includes('if (Number.isFinite(bookSplit) && finalLap) {'))

    // sim legs — the phantom reproduced on the sim's own events, then the law
    // applied to the same events. Storm (the framed evidence's bay), solo grid.
    const tc = TT_COURSES.find((c) => c.key === 'storm')
    const loaderOk = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => Number.isFinite(x) && x > 0)
    // Drive one solo run to the line. forceGate (or null): once that gate is
    // the pending gate on the FINAL lap, the hull is placed past its line —
    // outside GATE_R (9) and past SKIP_MARGIN (14) — so the sim's own skip law
    // judges the gate −1 with no pass event. The placement is one gate wide:
    // the next gate sits a full slot ahead, so nothing cascades.
    const drive = (forceGate) => {
        const g = makeGame(tc.seed, tc.bay, [1, 2])
        const c0 = g.crafts[0]
        const passes = []  // { i, t, lap } — lap as the drain sees it (post-tick)
        const misses = []  // { i, lap }
        let forced = false
        for (let t = 0; t < 60 * 240 && !g.done; t++) {
            if (!forced && forceGate != null && c0.lap === LAPS) {
                const pi = c0.judged.findIndex((j) => j === 0)
                if (pi === forceGate) {
                    const gt = g.course.gates[forceGate]
                    c0.x = gt.x + gt.tangent.x * 20
                    c0.z = gt.z + gt.tangent.z * 20
                    forced = true
                }
            }
            step(g, autoPad(g))
            for (const e of g.events) {
                if (e.id !== 0) continue
                if (e.type === 'pass') passes.push({ i: e.i, t: e.t, lap: c0.lap })
                else if (e.type === 'miss') misses.push({ i: e.i, lap: c0.lap })
            }
        }
        return { passes, misses, finishT: c0.finishT, done: g.done }
    }
    // the ledger laws over the same pass events: the old last-pass-wins, and
    // the new final-lap-guarded write (index.jsx's drain replicated here — the
    // source pin above binds it to the real one)
    const ledgerOld = (ps) => { const L = []; for (const p of ps) L[p.i] = p.t * DT; return L }
    const ledgerNew = (ps) => { const L = []; for (const p of ps) if (p.lap >= LAPS) L[p.i] = p.t * DT; return L }

    const r1 = drive(2)    // run 1: G3 skipped on the final lap
    const r2 = drive(null) // run 2: clean
    ok('TT book (repro): both runs reach the line — the skip costs a gate, not the run',
        r1.done && r2.done && Number.isFinite(r1.finishT) && Number.isFinite(r2.finishT),
        `r1.done=${r1.done} r2.done=${r2.done}`)
    ok('TT book (repro): the sim\'s skip law judges G3 −1 on the final lap — no pass event',
        r1.misses.some((m) => m.i === 2 && m.lap === LAPS) && !r1.passes.some((p) => p.i === 2 && p.lap >= LAPS),
        `misses=${JSON.stringify(r1.misses)}`)
    const old1 = ledgerOld(r1.passes)
    const new1 = ledgerNew(r1.passes)
    ok('TT book (repro): the OLD law keeps a stale lap-2 G3 entry — finite, loader-accepted',
        Number.isFinite(old1[2]) && old1[2] > 0 && loaderOk(JSON.parse(JSON.stringify(old1)))
        && r1.passes.filter((p) => p.i === 2).every((p) => p.lap < LAPS),
        `old1[2]=${old1[2]}`)
    ok('TT book (repro): the NEW law leaves G3 a hole — the loader rejects the book, raw times',
        !Number.isFinite(new1[2]) && !loaderOk(JSON.parse(JSON.stringify(new1))))
    const old2 = ledgerOld(r2.passes)
    const phantom = old2[2] - old1[2]
    ok('TT book (repro): the old-law book prints a lap-scale phantom on the next clean run',
        Math.abs(phantom) > 10, `phantom=${phantom.toFixed(2)}s (a real gate delta sits inside ±4s)`)
    ok('TT book: a clean run books every gate under the new law — the guard is a no-op there',
        new Set(r2.passes.map((p) => p.i)).size === N_GATES
        && ledgerNew(r2.passes).every((x, i) => x === old2[i]))
}

// ---- #6861 item 1: the ghost of the best run ---------------------------------
// WR64's time trials let the bay remember: the record run's hero trace rides
// the book and replays as a translucent hull on later TT runs. Presentation
// only — no sim law, no pad, no difficulty. The book is storage law: a flat
// quantised versioned trace ({ v, n, d:[x,z,y,heading × n] }) written under
// the SAME guard as the record (#6861 item 9), parsed once at run start,
// bounded, and erased with the book. The ghosterase mutant spares the ghost
// on erase and the erase pin below goes red; ttdnf (guard dies) reddens the
// write pin just as it reddens the DNF pin.
{
    const jsxGhost = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush/index.jsx'), 'utf8')
    ok('TT ghost: the book key names the course and the ghost',
        jsxGhost.includes('tidalrush.tt.ghost.') && jsxGhost.includes('const ttGhostKey = (course) =>'))
    ok('TT ghost: the trace is flat, quantised and versioned',
        jsxGhost.includes('JSON.stringify({ v: 1, n: trace.length / 4, d: trace })') && jsxGhost.includes('Math.round(c0.x * 100)'))
    ok('TT ghost: the loader validates (version, shape, finite numbers)',
        jsxGhost.includes('g.v !== 1') && jsxGhost.includes('g.d.length !== g.n * 4') && jsxGhost.includes('!Number.isFinite(g.d[i])'))
    ok('TT ghost: the trace is bounded — a runaway run never grows the book',
        jsxGhost.includes('const TT_GHOST_MAX = 30000') && jsxGhost.includes('ttTraceRef.current.length < TT_GHOST_MAX * 4'))
    ok('TT ghost: the book write rides the record guard',
        jsxGhost.includes('saveTTGhost(course.key, ttTraceRef.current)'))
    ok('TT ghost: exactly one writer — the record branch only',
        jsxGhost.split('saveTTGhost').length === 3)
    ok('TT ghost: erase clears the ghost with the book',
        jsxGhost.includes('localStorage.removeItem(ttSplitsKey(course)); localStorage.removeItem(ttGhostKey(course))'))
    ok('TT ghost: the trace records in TT solo play only, never net or series',
        jsxGhost.includes("playing && modeRef.current === 'time' && !net.active && !seriesRef.current && ttTraceRef.current.length"))
    ok('TT ghost: the trace ledger clears with the restart',
        jsxGhost.split('ttTraceRef.current').length === 5)
    ok('TT ghost: the book loads once, at the TT start',
        jsxGhost.split('ttGhostRef.current = loadTTGhost(course.key)').length === 2
        && jsxGhost.split('ttGhostRef.current =').length === 2)
    ok('TT ghost: the replay gate is TT solo play, on the water, after tick 1',
        jsxGhost.includes("const showGhost = modeRef.current === 'time' && !net.active && !seriesRef.current")
        && jsxGhost.includes("screenRef.current === 'play' && gs.tick >= 1"))
    ok('TT ghost: the hull is a dimmed rig with no flame — presentation, not a racer',
        jsxGhost.includes('ghostSki.flame.visible = false') && jsxGhost.includes('o.material.opacity = 0.35'))
}

// 30. THE HOP (#6969) — WR64's second water verb. A is dead on flat water
// before this rung; now one press = one skip, GO-gated, on a cooldown, and
// the air is a SKIP, not a send: the whole pay chain reads `!c.hopAir` —
// and (rung 48, #6980) so does the wind-up: the skip winds no trick at all.
// Rung 51 (#7041): the pack learned the verb — a grounded rival on a straight
// skips the TROUGH ahead through this same unchanged law (pin 9: the read is
// bit-exact, the fences hold, the census band proves the shape decides).
// The hop pins ride the same lockstep as everything else — autoPad never presses
// A grounded, so the 600+ win pins above prove the streams did not move;
// these pins prove the new law itself. Pins 1-6 stand the race up by hand
// (`gs.t = 2` → lightPhase 1, speed 0): the natural kicker launch needs
// speed > 7.5, so a press at rest can only ever mean the hop — the law is
// pinned, not the wave luck.
{
    const GO = { throttle: 1, brake: 0, steer: 0, a: false }
    const PRESS = { throttle: 1, brake: 0, steer: 0, a: true }
    const atGO = (seed) => { const gs = makeGame(seed); gs.t = 2; return gs }
    const hopsOf = (gs) => gs.events.filter((e) => e.type === 'hop' && e.id === 0).length
    // 1. the press fires: airborne, exactly HOP_VY (nothing downstream of the
    //    hop block touches vy in-tick), flagged, event pushed
    {
        const gs = atGO(42)
        const c = gs.crafts[0]
        step(gs, PRESS)
        ok('hop: the press fires — airborne, HOP_VY, flagged, event',
            c.airborne && c.vy === HOP_VY && c.hopAir === true && hopsOf(gs) === 1)
    }
    // 2. edge-triggered: a HELD A is one hop, not a per-tick launch
    //    (events reset every tick — the count must ride the loop)
    {
        const gs = atGO(42)
        let hops = 0
        for (let i = 0; i < 120; i++) { step(gs, PRESS); hops += hopsOf(gs) }
        ok('hop: held A is ONE hop — the edge is consumed', hops === 1)
    }
    // 3. release + the HOP_CD breath, then a re-press hops again
    {
        const gs = atGO(42)
        const c = gs.crafts[0]
        let hops = 0
        for (let i = 0; i < 3; i++) { step(gs, PRESS); hops += hopsOf(gs) }
        for (let i = 0; i < 600 && (c.airborne || c.hopCd > 0); i++) { step(gs, GO); hops += hopsOf(gs) }
        step(gs, PRESS)
        ok('hop: release + HOP_CD, then re-press hops again', hops + hopsOf(gs) === 2 && c.airborne && c.hopAir)
    }
    // 4. the GO gate: no hop before the lights (false-start law untouched)
    {
        const gs = makeGame(42)
        let hops = 0
        for (let i = 0; i < 60; i++) { step(gs, PRESS); hops += hopsOf(gs) }   // t = 1.0 s — still reds
        ok('hop: the reds hold — no hop before GO',
            gs.lightPhase < 1 && hops === 0 && !gs.crafts[0].airborne)
    }
    // 5. the cooldown gate DEFERS the instant re-press — it no longer EATS it
    //    (#6985): a press inside the breath stores in the slot (no hop this
    //    tick) and fires when the water is ready, with NO new press edge —
    //    the GO pad (a:false) alone brings the hop back.
    {
        const gs = atGO(42)
        const c = gs.crafts[0]
        let hops = 0
        for (let i = 0; i < 3; i++) { step(gs, PRESS); hops += hopsOf(gs) }
        for (let i = 0; i < 600 && c.airborne; i++) { step(gs, GO); hops += hopsOf(gs) }
        step(gs, PRESS)                     // instant re-press — inside the breath
        hops += hopsOf(gs)
        const deferred = c.hopCd > 0 && hops === 1 && !c.airborne && (c.hopBuf || 0) > 0
        for (let i = 0; i < 600 && hops < 2; i++) { step(gs, GO); hops += hopsOf(gs) }
        ok('hop: the breath DEFERS the instant re-press — and fires it, no new edge (#6985)',
            deferred && hops === 2 && c.airborne && c.hopAir)
    }
    // 6. trick-inert air: A held THROUGH the hop banks nothing — no trick, no
    //    charge, no hang-time, lastLand plain (the skip is not the send).
    //    Measured on the hop's OWN air only: a natural kicker launch later in
    //    the run pays its spin like always — that is the send, not the skip.
    {
        const gs = atGO(42)
        const c = gs.crafts[0]
        const tricks = new Set(['trick', 'flip', 'barrel', 'handstand', 'airbonus'])
        let hops = 0, pays = 0, inAir = false, landLand = null
        for (let i = 0; i < 600; i++) {
            step(gs, PRESS)
            const hopNow = gs.events.some((e) => e.type === 'hop' && e.id === 0)
            if (hopNow) { hops++; inAir = true }
            else if (inAir) {
                if (gs.events.some((e) => tricks.has(e.type) && e.id === 0)) pays++
                if (!c.hopAir) { inAir = false; landLand = c.lastLand }
            }
        }
        ok('hop: A held through the air pays NOTHING — spin banks no trick',
            hops === 1 && pays === 0 && landLand === 'plain')
    }
    // 7. zero rng: two identical hop streams hash identically
    {
        const hopRun = () => {
            const gs = makeGame(99)
            for (let i = 0; i < 200 && gs.lightPhase < 1; i++) step(gs, GO)
            for (let i = 0; i < 900; i++) step(gs, i % 60 < 2 ? PRESS : GO)
            return stateHash(gs)
        }
        ok('hop: the hop stream stays deterministic', hopRun() === hopRun())
    }
    // 8. the harness invariant: autoPad never presses A on the water — every
    //    win/lockstep pin above rides streams the hop law cannot touch
    {
        let dirty = 0
        for (const seed of [1, 7, 42, 123]) {
            const gs = makeGame(seed)
            for (let i = 0; i < 600; i++) {
                const p = autoPad(gs)
                if (p.a && !gs.crafts[0].airborne) dirty++
                step(gs, p)
            }
        }
        ok('hop: autoPad never presses A grounded — the win pins ride untouched', dirty === 0)
    }
    // 9. #7041 — the pack learned the verb (rung 51): a grounded, unarmed rival
    //    on a straight skips the TROUGH ahead through the player's own hop law
    //    (the GO gate, the edge, the breath and the hopAir pay gate above are
    //    untouched). Three things are new and get pinned: the READ (bit-exact
    //    against an independent water.js re-derivation, and pure), the FENCES
    //    (the law only ever fires on its own state — lifted one at a time on a
    //    deterministic replay of the first hop's pre-press tick), and the
    //    CENSUS (the shape, not the straight, decides: 7-13 skips per rival per
    //    race; the shape-blind mutant measures 23-45).
    {
        // 9a. the read: readTrough ≡ trough2, an independent re-derivation from
        //     water.js with hand-copied constants — bit-exact on a mid-race
        //     sunny state and under a live front, and pure (zero rng draws).
        const TSEE = 3.0, TSEE_V = 0.3, TFAR = 5.0 // hand-copied: the pin re-derives, never imports
        const trough2 = (g, x, z, heading, speed) => {
            const look = TSEE + TSEE_V * speed
            const far = look + TFAR
            const fx = Math.sin(heading), fz = Math.cos(heading)
            const old = g.seaCur, next = g.seaTarget, fr = g.front
            const hS = (px, pz) => (fr ? mixHeight(px, pz, g.t, old, next, frontW(px, pz, fr)) : heightAt(px, pz, g.t, old))
            const h0 = hS(x, z)
            const h1 = hS(x + fx * look, z + fz * look)
            const h2 = hS(x + fx * far, z + fz * far)
            return { drop: h0 - h1, rise: h2 - h1 }
        }
        {
            const g = makeGame(42)
            for (let i = 0; i < 600; i++) step(g, autoPad(g))
            let same = 0
            for (const c of g.crafts) {
                const r = readTrough(g, c), m = trough2(g, c.x, c.z, c.heading, c.speed)
                if (r.drop === m.drop && r.rise === m.rise) same++
            }
            ok('hop #7041: readTrough ≡ the independent re-derivation — bit-exact on every hull',
                same === g.crafts.length, `${same}/${g.crafts.length}`)
            const rng0 = g.rngS
            readTrough(g, g.crafts[1])
            readTrough(g, g.crafts[1])
            ok('hop #7041: the read is pure — zero rng draws, the lockstep stream never moves',
                g.rngS === rng0)
        }
        {
            // under a live front the read MUST come off the mixed table (§20d
            // pattern) — and the two tables must DIFFER, or "mixed" is
            // untestable: the sim's own lap cycle (sim.js: seaCur keeps the
            // outgoing sea, the re-roll lands in seaTarget, the front
            // crossfades them) is the shape. The hull sits at a mid-band
            // point (0.2 < w < 0.8) — the blend zone where the read is
            // neither table, it is the crossfade (gains sqrt(1-w), sqrt(w)).
            const g2 = makeGame(99, 'storm')
            const IDLE = { throttle: 0, steer: 0, brake: false, a: false, b: false }
            for (let t = 0; t < 92; t++) step(g2, IDLE)
            g2.seaTarget = stormSea(7, 1) // the re-roll: incoming sea ≠ outgoing
            g2.front = makeFront(g2.seaTarget, RX + 26, RZ + 26)
            g2.front.prog = g2.front.band * 0.9 // deep inside the band
            let fp = null
            for (let x = -90; x <= 90; x += 2) for (let z = -60; z <= 60; z += 2) {
                const w = frontW(x, z, g2.front)
                if (w > 0.2 && w < 0.8 && (!fp || Math.abs(w - 0.5) < Math.abs(fp.w - 0.5))) fp = { x, z, w }
            }
            const c2 = g2.crafts[1]
            Object.assign(c2, { x: fp.x, z: fp.z, heading: 0.9, speed: 17 })
            const rMix = readTrough(g2, c2)
            const mMix = trough2(g2, c2.x, c2.z, c2.heading, c2.speed)
            const look = TSEE + TSEE_V * 17, far = look + TFAR
            const fx = Math.sin(0.9), fz = Math.cos(0.9)
            const dropOf = (sea) => {
                const h = (d) => heightAt(c2.x + fx * d, c2.z + fz * d, g2.t, sea)
                return { drop: h(0) - h(look), rise: h(far) - h(look) }
            }
            const rOut = dropOf(g2.seaCur), rIn = dropOf(g2.seaTarget)
            ok('hop #7041: under a front the hull sits mid-band — the blend zone (0.2 < w < 0.8)',
                fp.w > 0.2 && fp.w < 0.8, `w=${fp.w.toFixed(3)}`)
            ok('hop #7041: under a front readTrough ≡ the MIXED table (bit-exact)',
                rMix.drop === mMix.drop && rMix.rise === mMix.rise)
            ok('hop #7041: the mixed read is neither table — the crossfade, not outgoing or incoming',
                Math.abs(rMix.drop - rOut.drop) > 1e-6 && Math.abs(rMix.drop - rIn.drop) > 1e-6,
                `mix=${rMix.drop.toFixed(6)} out=${rOut.drop.toFixed(6)} in=${rIn.drop.toFixed(6)}`)
        }
        // 9b. the fences on a deterministic replay: seed 42 sunny is stepped
        //     from tick 0 with autoPad — the same stream the win pins ride — to
        //     the first rival hopAir rising edge; the PRE-PRESS state is the
        //     replay one tick short (the tick the press fired on already rode
        //     the hop into the air). Every leg gets a FRESH replay (rivalPad
        //     draws the throttle jitter and can arm), and the trick fields are
        //     set to the law's own required state — trickArmed 0, vy 0. vy 0
        //     short-circuits both the arm draw and the clear, so each leg reads
        //     the law's guard, not the wave luck.
        {
            let press = null
            {
                const g = makeGame(42)
                const prev = {}
                for (let i = 0; i < 60 * 240 && !press; i++) {
                    step(g, autoPad(g))
                    for (const c of g.crafts) {
                        if (c.id !== 0 && c.hopAir && !prev[c.id]) press = { id: c.id, pre: i }
                        prev[c.id] = c.hopAir
                    }
                }
            }
            ok('hop #7041: the pack actually skips — a rival hop is found on seed 42', press !== null)
            if (press) {
                const replay = () => {
                    const g = makeGame(42)
                    for (let i = 0; i < press.pre; i++) step(g, autoPad(g))
                    return { g, c: g.crafts.find((x) => x.id === press.id) }
                }
                {
                    const { g, c } = replay()
                    ok('hop #7041: the replay lands on the law\'s own state — grounded, not finished, breath over',
                        !c.airborne && !c.finished && (c.hopCd || 0) <= 0)
                    c.trickArmed = 0; c.vy = 0
                    ok('hop #7041: the law fires on the pre-press state — the straight\'s trough is a skip',
                        rivalPad(g, c).a === true)
                }
                {
                    const { g, c } = replay()
                    c.trickArmed = 1; c.vy = 0 // mid-commit: vy 0 neutralizes arm AND clear
                    ok('hop #7041: fence — armed, the law stays silent (the hop never steals a commit)',
                        rivalPad(g, c).a === false)
                }
                {
                    const { g, c } = replay()
                    c.airborne = true; c.trickArmed = 0 // air presses belong to the trick law
                    ok('hop #7041: fence — airborne, the law stays silent (the skip is grounded-only)',
                        rivalPad(g, c).a === false)
                }
                {
                    const { g, c } = replay()
                    c.finished = true
                    ok('hop #7041: fence — finished, the law stays silent', rivalPad(g, c).a === false)
                }
                {
                    const { g, c } = replay()
                    c.hopCd = 0.5 // inside the breath: hopBuf owns any press (rung 48)
                    ok('hop #7041: fence — inside the breath, the law stays silent', rivalPad(g, c).a === false)
                }
                {
                    const { g, c } = replay()
                    c.heading += 0.8 // off the straight: |d| > 0.55, the boost condition's own signal fails
                    ok('hop #7041: fence — off the straight, the law stays silent', rivalPad(g, c).a === false)
                }
            }
        }
        // 9c. the census: full races, seed 42 sunny + seed 7 storm. The law
        //     measures 7-13 skips per rival per race (measured 7/8 and 9/12);
        //     the shape-blind mutant measures 23-45. The band [5, 18] separates
        //     the two with margin — the trough SHAPE decides, not the straight.
        //     The hero still ranks 1 on both: the pack's new verb never costs
        //     the player the win.
        {
            const census = (seed, stage) => {
                const g = makeGame(seed, stage)
                const prev = {}, n = {}
                for (let i = 0; i < 60 * 240 && !g.done; i++) {
                    step(g, autoPad(g))
                    for (const c of g.crafts) {
                        if (c.id !== 0) {
                            if (c.hopAir && !prev[c.id]) n[c.id] = (n[c.id] || 0) + 1
                            prev[c.id] = c.hopAir
                        }
                    }
                }
                return { g, n }
            }
            const inBand = (x) => x >= 5 && x <= 18
            const r1 = census(42, 'sunny')
            const counts1 = r1.g.crafts.filter((c) => c.id !== 0).map((c) => r1.n[c.id] || 0)
            ok('hop #7041: census seed 42 sunny — hero P1, every rival skip in [5, 18]',
                r1.g.done && r1.g.rank === 1 && counts1.every(inBand), JSON.stringify(counts1))
            const r2 = census(7, 'storm')
            const counts2 = r2.g.crafts.filter((c) => c.id !== 0).map((c) => r2.n[c.id] || 0)
            ok('hop #7041: census seed 7 storm — hero P1, every rival skip in [5, 18]',
                r2.g.done && r2.g.rank === 1 && counts2.every(inBand), JSON.stringify(counts2))
        }
        // 9d. the constants are law: exported, positive, water-grade (the dip
        //     and the rise are metres of water — under the wave amplitude)
        ok('hop #7041: the trough constants are exported law',
            HOP_SEE > 0 && HOP_SEE_V > 0 && HOP_FAR > 0 && HOP_DIP > 0 && HOP_RISE > 0
            && HOP_DIP <= 1 && HOP_RISE <= 1)
    }
    // 10. constants are law: exported, positive, sub-second, water-grade
    ok('hop: HOP_VY / HOP_CD are exported law', HOP_VY > 0 && HOP_CD > 0 && HOP_CD < 1 && HOP_VY < 4)
    // 11. #6972 — the skip lands as a skip: renderer-side presentation law.
    //     A hop's air (~27 ticks) is over SEND_TICKS, so ONLY the takeoff
    //     event's memory can tell a skip from a send at the touchdown. The
    //     sim, the wire and the hash never see it (autoPad/attractPad/rivalPad
    //     stay grounded, so headless runs are untouched) — but the frame must
    //     keep the verb's identity: flat fast sheet, light jolt, own tick,
    //     tucked knees, and out of the send census.
    {
        const root = join(dirname(fileURLToPath(import.meta.url)), '../src/games/TidalRush')
        const jsx = readFileSync(join(root, 'index.jsx'), 'utf8')
        const simJs = readFileSync(join(root, 'sim.js'), 'utf8')
        const netJs = readFileSync(join(root, 'net.js'), 'utf8')
        ok('skip #6972: the takeoff event names the hull — renderer memory, spent at touchdown',
            jsx.includes("if (e.type === 'hop') { sfx.hop(); hopSeen[e.id] = true }") && jsx.includes('const wasHop = !!hopSeen[c.id]') && jsx.includes('hopSeen[c.id] = false'))
        ok('skip #6972: the skip lands as a skip — own sheet, light jolt, out of the send census',
            jsx.includes('if (send && !wasHop) hopViz.sendLandings += 1') && jsx.includes('const jolt = wasHop ? 0.5') && jsx.includes('} else if (wasHop) {'))
        ok('skip #6972: the landing tick is thinner than the send slap',
            jsx.includes('hopLand: () =>') && jsx.includes('if (wasHop) sfx.hopLand()') && jsx.includes('playSweep(560, 300, 0.08'))
        ok('skip #6972: the skip tucks in the saddle — tighter than the air ride, under a flip',
            jsx.includes('const hopAir = c.airborne && !!hopSeen[i]') && jsx.includes('hopAir ? 1.2 :'))
        ok('skip #6972: the memory is renderer-side — the sim and the wire never see it',
            !/hopSeen/.test(simJs) && !/hopSeen/.test(netJs))
    }
    // 12. #6980 — the skip winds no trick: the INPUT side of the skip law.
    //     Pin 6 proved the pay chain refuses hop air; if the wind-up still
    //     ran, holding A through a hop would yaw the hull ~225° over its
    //     0.41 s air while paying nothing — the renderer follows c.spin
    //     (m.root.rotation.y reads it), so the player would watch a trick
    //     that can never score. The gate must starve the wind itself: no
    //     spin, no barrel, no flip/handstand, no grab in hop air. Send air
    //     is untouched — the SAME inputs on a forced send still wind all of
    //     it (12d/12e), and every pinned stream rides autoPad (never A
    //     grounded → hopAir never rises there), so the win pins did not move.
    {
        // 12a. held A through the hop: zero spin wind for the whole air
        {
            const gs = atGO(42)
            const c = gs.crafts[0]
            let maxSpin = 0, inAir = false
            for (let i = 0; i < 120; i++) {
                step(gs, PRESS)
                if (c.airborne) { inAir = true; maxSpin = Math.max(maxSpin, Math.abs(c.spin)) }
                else if (inAir) break
            }
            ok('skip #6980: held A winds NO spin in hop air — the hull stays quiet',
                inAir && maxSpin === 0)
        }
        // 12b. pinned steer through the hop: zero barrel wind
        {
            const gs = atGO(42)
            const c = gs.crafts[0]
            let maxRoll = 0, inAir = false
            for (let i = 0; i < 120; i++) {
                step(gs, { throttle: 1, brake: 0, steer: 1, a: true })
                if (c.airborne) { inAir = true; maxRoll = Math.max(maxRoll, Math.abs(c.rollSpin)) }
                else if (inAir) break
            }
            ok('skip #6980: pinned steer winds NO barrel in hop air', inAir && maxRoll === 0)
        }
        // 12c. brake combos through the hop: no flip/handstand wind, and the
        //      grab never takes the rail (the pose stays the #6976 tuck)
        {
            const gs = atGO(42)
            const c = gs.crafts[0]
            let maxFlip = 0, grabbed = false, inAir = false
            for (let i = 0; i < 120; i++) {
                step(gs, { throttle: 1, brake: 1, steer: 0, a: true })
                if (c.airborne) {
                    inAir = true
                    maxFlip = Math.max(maxFlip, Math.abs(c.flipAng))
                    if (c.grab !== 'none') grabbed = true
                } else if (inAir) break
            }
            ok('skip #6980: brake combos wind NO flip/handstand in hop air — grab never takes the rail',
                inAir && maxFlip === 0 && !grabbed)
        }
        // the send side: force a real SEND air (no hopAir flag) at the spawn,
        // same trick inputs as 12a–12c, and measure the windings. The hop
        // branch is grounded-only, so forcing airborne can never mean a hop.
        const sendAir = (pad) => {
            const gs = atGO(42)
            const c = gs.crafts[0]
            c.airborne = true; c.vy = 6; c.speed = 12
            c.y = heightAt(c.x, c.z, gs.t, gs.seaCur) + 2.0
            let maxSpin = 0, maxRoll = 0, maxFlip = 0, grab = 'none', ticks = 0
            for (let i = 0; i < 90 && c.airborne; i++) {
                step(gs, pad)
                if (c.airborne) {
                    ticks++
                    maxSpin = Math.max(maxSpin, Math.abs(c.spin))
                    maxRoll = Math.max(maxRoll, Math.abs(c.rollSpin))
                    maxFlip = Math.max(maxFlip, Math.abs(c.flipAng))
                    if (c.grab !== 'none') grab = c.grab
                }
            }
            return { maxSpin, maxRoll, maxFlip, grab, ticks }
        }
        // 12d. the send air still winds spin + barrel — the gate is hop-only
        {
            const s = sendAir({ throttle: 1, brake: 0, steer: 1, a: true })
            ok('skip #6980: the SAME inputs on a SEND air still wind spin + barrel — the gate is hop-only',
                s.ticks > 5 && s.maxSpin > 0 && s.maxRoll > 0)
        }
        // 12e. the send air still winds pitch + grab — the pose keeps hanging
        //      off the commit bit (brake+gas = handstand reach to the bow)
        {
            const s = sendAir({ throttle: 1, brake: 1, steer: 0, a: false })
            ok('skip #6980: brake+gas on a SEND air winds the handstand and grabs the bow',
                s.ticks > 5 && s.maxFlip > 0 && s.grab === 'handstand')
        }
    }
    // 13. the breath remembers ONE press — a press stored inside the breath
    //     fires exactly once, then the slot clears; a second hop needs a
    //     second press (hopbuflever: the slot never clears → one press hops
    //     forever → red)
    {
        const gs = atGO(42)
        const c = gs.crafts[0]
        let hops = 0
        for (let i = 0; i < 3; i++) { step(gs, PRESS); hops += hopsOf(gs) }        // hop 1
        for (let i = 0; i < 600 && c.airborne; i++) { step(gs, GO); hops += hopsOf(gs) }  // land, release
        step(gs, PRESS)                                                            // breath press — stores
        hops += hopsOf(gs)
        const armed = (c.hopBuf || 0) > 0 && hops === 1
        for (let i = 0; i < 400; i++) { step(gs, GO); hops += hopsOf(gs) }         // wait it out, NO presses
        ok('hop: one stored press fires ONE hop — the slot clears, not a lever (#6985)',
            armed && hops === 2)
    }
    // 14. two presses inside ONE breath store as one slot — the breath
    //     remembers a press, not a count (#6985)
    {
        const gs = atGO(42)
        let hops = 0
        for (let i = 0; i < 3; i++) { step(gs, PRESS); hops += hopsOf(gs) }        // hop 1
        for (let i = 0; i < 600 && gs.crafts[0].airborne; i++) { step(gs, GO); hops += hopsOf(gs) }
        step(gs, PRESS); step(gs, GO); step(gs, PRESS)   // press, release, press → one slot
        hops += hopsOf(gs)
        const armed = (gs.crafts[0].hopBuf || 0) > 0 && hops === 1
        for (let i = 0; i < 400; i++) { step(gs, GO); hops += hopsOf(gs) }   // long window, NO presses
        ok('hop: the breath remembers ONE press — two inside store as one (#6985)',
            armed && hops === 2)
    }
    // 15. the reds never arm the breath — a press before GO is not stored;
    //     the false-start law holds with the buffer in place (#6985)
    {
        const gs = makeGame(42)
        const c = gs.crafts[0]
        let hops = 0
        for (let i = 0; i < 30; i++) { step(gs, PRESS); hops += hopsOf(gs) }   // reds — no arm, no hop
        const redClean = gs.lightPhase < 1 && (c.hopBuf || 0) === 0 && hops === 0
        for (let i = 0; i < 300 && gs.lightPhase < 1; i++) step(gs, GO)        // wait for GO
        for (let i = 0; i < 120; i++) { step(gs, GO); hops += hopsOf(gs) }     // GO, no presses
        ok('hop: the reds never arm the breath — false-start law holds (#6985)',
            redClean && hops === 0)
    }
    // 16. air presses belong to the air — a press made mid-hop winds spin, it
    //     is never buffered into a hop on landing (#6985)
    {
        const gs = atGO(42)
        const c = gs.crafts[0]
        let hops = 0
        for (let i = 0; i < 3; i++) { step(gs, PRESS); hops += hopsOf(gs) }   // hop 1
        for (let i = 0; i < 6; i++) step(gs, GO)                              // release, still airborne
        const midAir = c.airborne
        for (let i = 0; i < 6; i++) { step(gs, PRESS); hops += hopsOf(gs) }   // press while airborne
        const airClean = midAir && (c.hopBuf || 0) === 0 && hops === 1
        for (let i = 0; i < 600 && (c.airborne || c.hopCd > 0); i++) { step(gs, GO); hops += hopsOf(gs) }
        ok('hop: air presses belong to the air — never buffered into a hop (#6985)',
            airClean && hops === 1 && !c.airborne)
    }
}

// ---- #7342 FIELD RESULT: the book at the hero's line -------------------------
// WR64 books the race for the WHOLE field at the line — the finish order is
// the race — but the solo RACE over screen booked the hero alone. fieldRows(gs)
// is the pure law over the sim's own state: rankAt's order widened to every
// hull (finished by finishT, seat tie-break; still-on-the-water by progress),
// NO invented times (t is null until the hull crosses), the hero marked. These
// pins run REAL races: one autoPad wins (the field still out at the hero's
// line), one settles to the full book, one the hero never crosses (the order
// reversed — the rivals book the race). The fieldflip mutant (finished hulls
// sink behind the water) must redden this section.
{
    const NO = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    // 1. a real race won by autoPad: at the hero's line the book is the hero
    //    first (YOU, his time real) and the field still on the water — progress
    //    order, no invented times. The sheet's ranks ARE rankAt's.
    const gs = makeGame(7)
    run(gs, 240)
    const h0 = stateHash(gs)
    const rows = fieldRows(gs)
    const kai = rows[0]
    ok('field: the won race books the hero first — YOU on the hero row, his time real',
        gs.done && gs.rank === 1 && rows.length === 3 &&
        kai.you && kai.finished && kai.t > 0 && kai.name === 'KAI' && kai.rank === 1 &&
        rows.every((r, i) => r.rank === i + 1 && r.rank === rankAt(gs, r.id)),
        JSON.stringify(rows.map((r) => [r.name, r.rank, r.finished, r.t])))
    const waterIds = rows.slice(1).map((r) => r.id).join()
    const progOrder = [...gs.crafts].filter((c) => !c.finished).sort((a, b) => b.progress - a.progress).map((c) => c.id).join()
    ok('field: hulls still on the water read progress order — no invented times',
        rows.slice(1).every((r) => !r.finished && r.t === null) && waterIds === progOrder,
        `${waterIds} vs ${progOrder}`)
    ok('field: fieldRows is pure — the hash never moves and the book is stable',
        stateHash(gs) === h0 && JSON.stringify(fieldRows(gs)) === JSON.stringify(rows))
    // 2. the settled field: every hull crossed — the full book by finishT.
    for (let t = 0; t < 60 * 180 && !gs.crafts.every((c) => c.finished); t++) step(gs, autoPad(gs))
    const settled = fieldRows(gs)
    ok('field: the settled book carries every hull by finishT — no holes, no inversions',
        gs.crafts.every((c) => c.finished) && settled.length === 3 &&
        settled.every((r) => r.finished && r.t > 0) &&
        settled[0].t <= settled[1].t && settled[1].t <= settled[2].t &&
        settled.map((r) => r.rank).join() === '1,2,3',
        JSON.stringify(settled.map((r) => [r.name, r.finished, r.t && Math.round(r.t * 10) / 10])))
    // 3. the order reversed: a hero that never crosses — the rivals book the
    //    race first; the hero reads on the water, and no row invents a time
    //    for a hull that has not crossed.
    const gs2 = makeGame(7)
    run(gs2, 240, () => NO)
    const rows2 = fieldRows(gs2)
    const fin2 = rows2.filter((r) => r.finished)
    const water2 = rows2.filter((r) => !r.finished)
    const hero2 = rows2.find((r) => r.you)
    ok('field: a hero that never crosses reads behind the booked field',
        !gs2.done && fin2.length >= 1 && hero2 && !hero2.finished &&
        rows2.every((r, i) => !r.finished || rows2.slice(0, i).every((p) => p.finished)) &&
        fin2.every((r, i) => i === 0 || fin2[i - 1].t <= r.t) &&
        water2.every((r) => r.t === null),
        JSON.stringify(rows2.map((r) => [r.name, r.finished, r.t && Math.round(r.t * 10) / 10])))
}

// ── #8006: the choke alarm must name the rule it broke ─────────────────────────────
// Scout bullet (issue #8006): the penalty chip was ONE hard-coded string —
// "WRONG SIDE — CHOKED" — lit for all three chokes while the pop row above it
// named the real event ("MISS — THROTTLE DOWN", "JUMPED THE GUN — CHOKE AT
// GO"). The chip lied on two of three causes, every race. The sim now stamps a
// cosmetic penCause at each pay site ('side' = wrong-side graze, 'skip' =
// dropped gate, 'jump' = false start); stateOf exposes it only while the burn
// is lit, and index.jsx maps it through PEN_CHIP. These pins: each pay site
// stamps its own cause, the quiet case clears it, the hash never sees the
// field (cosmetic law — lockstep stays valid), and the DOM chip map names all
// three rules. The penmute mutant (the chip never learns the cause) must
// redden this section.
{
    const NO = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    const FULL = { throttle: 1, steer: 0, brake: false, a: false, b: false }
    // Hull 0 past GO (tick 84), idle at the grid, gate 0 still pending.
    const pastLights = () => {
        const g = makeGame(7)
        for (let k = 0; k < 92; k++) step(g, NO)
        return g
    }
    // Park hull 0 `along` metres from gate 0's line (negative = upstream) and
    // `lateral` metres to the WRONG side (ws flips the perpendicular with the
    // gate colour), heading down the tangent at speed.
    const park = (g, along, lateral) => {
        const gate = g.course.gates[0]
        const tx = gate.tangent.x, tz = gate.tangent.z
        const ws = gate.color === 'red' ? 1 : -1
        const c = g.crafts[0]
        c.x = gate.x + tx * along - tz * lateral * ws
        c.z = gate.z + tz * along + tx * lateral * ws
        c.heading = Math.atan2(tx, tz)
        c.speed = 10
    }
    // 1. DROPPED GATE: hull parked 16 m past the line (beyond the 14 m skip
    //    margin), laterally clear of the buoy circle — the next step pays the
    //    full choke and stamps 'skip'.
    {
        const g = pastLights()
        park(g, 16, 0)
        step(g, NO)
        const c = g.crafts[0]
        ok('#8006: a dropped gate stamps cause "skip" — the chip can name it',
            c.judged[0] === -1 && c.penalty > 0 && c.penCause === 'skip' &&
            stateOf(g).penalty === true && stateOf(g).penCause === 'skip',
            `judged=${c.judged[0]} penalty=${c.penalty} cause=${c.penCause}`)
    }
    // 2. WRONG SIDE: hull parked 2 m past the buoy's abeam line, 2.5 m to the
    //    wrong side — inside the circle, the clip pays the GRAZE choke and
    //    stamps 'side' (the original string stays true for this cause).
    {
        const g = pastLights()
        park(g, 2, 2.5)
        step(g, NO)
        const c = g.crafts[0]
        ok('#8006: a wrong-side clip stamps cause "side" — the graze names itself',
            c.judged[0] === -1 && c.penalty > 0 && c.penCause === 'side' &&
            stateOf(g).penCause === 'side',
            `judged=${c.judged[0]} penalty=${c.penalty} cause=${c.penCause}`)
    }
    // 3. FALSE START: armed race, seat holds throttle through the reds — the
    //    GO tick pays JUMP_T and stamps 'jump' (sampled at tick 100, the same
    //    window as the rung-36 pins: before gate 0 can judge anyone).
    {
        const g = makeGame(0x5eed36)
        g.jumpArm = true
        for (let k = 0; k < 100; k++) step(g, FULL)
        const c = g.crafts[0]
        ok('#8006: a false start stamps cause "jump" — the pop and the chip agree',
            c.jumped === false && c.penalty > 0.7 && c.penCause === 'jump' &&
            stateOf(g).penCause === 'jump',
            `penalty=${c.penalty.toFixed(2)} cause=${c.penCause}`)
    }
    // 4. QUIET CASE: the burn goes out — stateOf clears the cause with it, so
    //    the chip never lights a stale rule name.
    {
        const g = pastLights()
        const c = g.crafts[0]
        c.penalty = 0.05
        c.penCause = 'skip'
        ok('#8006: a lit burn reports its cause', stateOf(g).penCause === 'skip')
        for (let k = 0; k < 6; k++) step(g, NO)
        ok('#8006: when the burn dies the cause dies with it — no stale string',
            c.penalty === 0 && stateOf(g).penalty === false && stateOf(g).penCause === '',
            `penalty=${c.penalty} cause="${stateOf(g).penCause}"`)
    }
    // 5. COSMETIC LAW: penCause never enters the hash — the HUD sees the
    //    cause, the referee never does, so a lockstep pair differing only in
    //    the string on its chip stays in sync.
    {
        const g = pastLights()
        const c = g.crafts[0]
        c.penalty = 1.5
        const hashes = []
        const causes = []
        for (const cause of ['side', 'skip', 'jump', '']) {
            c.penCause = cause
            hashes.push(stateHash(g))
            causes.push(stateOf(g).penCause)
        }
        ok('#8006: the cause is cosmetic — the hash never sees it (lockstep-safe)',
            hashes.every((h) => h === hashes[0]) && causes.join() === 'side,skip,jump,',
            `${hashes.join(',')} vs ${causes.join()}`)
    }
    // 6. DOM LAYER: the chip map names all three chokes and the sync path
    //    reads the cause off stateOf (source pin — the strings ARE the contract).
    {
        const root = join(dirname(fileURLToPath(import.meta.url)), '..')
        const src = readFileSync(join(root, 'src/games/TidalRush/index.jsx'), 'utf8')
        ok('#8006: the chip map names all three chokes — side, skip, jump',
            src.includes("side: 'WRONG SIDE — CHOKED'") &&
            src.includes("skip: 'GATE MISSED — CHOKED'") &&
            src.includes("jump: 'JUMPED THE GUN — CHOKED'") &&
            src.includes('PEN_CHIP[p.penCause]'),
            'PEN_CHIP map + sync path')
    }
}

// --- #10104: THE LINE wears its own identity — gantry + chip callout ----------
// Scout round 7 (slot e): the race's biggest moment arrived wearing the costume
// of the tenth gate — the buoy that ends the race was pixel-identical to every
// gate since the start, and the chip answered with the pass rule alone. Render
// only: the sim, the laws and the state hash never see the mesh. The pins tie
// the strings; a hand-broken lap condition takes the callout pin red.
{
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const artSrc = readFileSync(join(root, 'src/games/TidalRush/art.js'), 'utf8')
    const jsxSrc = readFileSync(join(root, 'src/games/TidalRush/index.jsx'), 'utf8')
    ok('#10104: the line wears a gantry — posts + checkered quads, no textures',
        artSrc.includes('export function makeFinishGate')
        && artSrc.includes('i % 2 === 0 ? lightMat : darkMat'),
        'geometry only: alternating quads ARE the checker')
    ok('#10104: the gantry rides the last gate\'s buoy, squared to the tangent',
        jsxSrc.includes('b.userData.gantry = fg')
        && jsxSrc.includes('Math.atan2(g0.tangent.x, g0.tangent.z)'),
        'bob, roll, rain-dim and reflection come free with the parent')
    ok('#10104: on the last lap the chip names the line, not only the rule',
        jsxSrc.includes('const theLine = gi === gs.course.gates.length - 1 && p.lap >= LAPS\n')
        && jsxSrc.includes('· THE LINE'),
        'the pass rule stays; the identity is added beside it')
}

// #10272 scout r10: the picker's seat verbs were taught nowhere in-app — the
// taglines named ◀ ▶ and ▲ ▼, the start legend named the race verbs, and the
// pause card's controls list (the registry entry) omitted R (rider cycle) and
// C (couch 2P) even though both keys exist and the chips sit on the picker.
// The picker now wears a legend line while the rows are on screen, and the
// registry entry names both verbs so the pause card teaches them too. The
// rendered half of the law is proven by tidalcouchcheck's browser legs.
{
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const gamesSrc = readFileSync(join(root, 'src/config/games.js'), 'utf8')
    const jsxSrc = readFileSync(join(root, 'src/games/TidalRush/index.jsx'), 'utf8')
    ok('#10272: the picker wears its seat verbs while the rows are on screen',
        jsxSrc.includes('data-picker-verbs') && jsxSrc.includes('R CYCLES RIDER · C SEATS 2P'),
        'the legend line is missing from the picker')
    ok('#10272: the pause card teaches the seat verbs (registry names R and C)',
        gamesSrc.includes('R cycles the rider seat') && gamesSrc.includes('C seats a second player'),
        'the registry controls list omits the picker seat verbs')
}

// #10607 scout r16: the picker stack reaches past the #4129 veil onto open
// water at desktop height — the tagline, the verb rows and the ledger were
// cyan/45-60 on mid-teal swell. The law: every water row of the picker wears
// a dark shadow under the glyphs and one step more ink; the record-book card
// itself gets a backing so its rows read as ink on card.
{
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const jsxSrc = readFileSync(join(root, 'src/games/TidalRush/index.jsx'), 'utf8')
    const lines = jsxSrc.split('\n')
    const row = (frag) => lines.find((l) => l.includes(frag)) || ''
    const legible = (l) => l.includes('text-shadow') && /text-cyan-200\/(80|85)/.test(l)
    ok('#10607: the picker tagline reads over open water',
        legible(row('POINTS CARRY · ▲▼ TO PICK')),
        'the tagline lost its shadow/ink step')
    ok('#10607: the picker seat-verb row reads over open water',
        legible(row('data-picker-verbs')),
        'the verb row lost its shadow/ink step')
    ok('#10607: the couch 2P verb row reads over open water',
        legible(row('P2 RIDES MAKO')),
        'the 2P row lost its shadow/ink step')
    ok('#10607: the record-book card backs its rows',
        row('w-60 border border-cyan-300/15').includes('bg-black/50'),
        'the ledger card lost its backing')
}

// §rings — #10585 scout r15: WR64's Stunt Mode is fed by rings; the POINTS
// RUN course now carries them. The line is course data (two per gate gap on
// the centerline), the collect law is a pass-through band over the swell, and
// the ledger reaches the state read the HUD and the sheet both read.
{
    const course = buildCourse(12345)
    const rings = buildStuntRings(course)
    ok('#10585: the stunt ring line seats two rings per gate gap', rings.length === 2 * N_GATES, `n=${rings.length}`)
    let offLine = 0
    for (const r of rings) {
        let best = Infinity
        for (const p of course.pts) { const d = (p.x - r.x) ** 2 + (p.z - r.z) ** 2; if (d < best) best = d }
        if (best > 1.2 * 1.2) offLine++
    }
    ok('#10585: every ring sits on the course centerline', offLine === 0, `${offLine} off-line`)
    let nearGate = 0
    for (const r of rings) for (const g of course.gates) { if (Math.hypot(r.x - g.x, r.z - g.z) < 5) nearGate++ }
    ok('#10585: no ring sits on a gate', nearGate === 0, `${nearGate} on a gate`)
    // the collect law: a skim through the hoop pays and events
    const gs = makeGame(12345, 'sunny')
    gs.rings = buildStuntRings(gs.course)
    const r0 = gs.rings[0]
    const c0 = gs.crafts[0]
    c0.x = r0.x; c0.z = r0.z
    const score0 = gs.score
    for (let i = 0; i < 6 && !r0.taken; i++) step(gs, autoPad(gs))
    ok('#10585: a pass-through ring is taken and pays', r0.taken && gs.score === score0 + RING_PAY, `taken=${r0.taken} paid=${gs.score - score0}`)
    ok('#10585: the ring event rides the drain', gs.events.some((e) => e.type === 'ring' && e.i === 0))
    ok('#10585: ringsTaken reaches the state read', stateOf(gs).rings === 1, `rings=${stateOf(gs).rings}`)
    // the band is honest: a crest fly over the hoop takes nothing
    const gs2 = makeGame(12345, 'sunny')
    gs2.rings = buildStuntRings(gs2.course)
    const r1 = gs2.rings[1]
    const c1 = gs2.crafts[0]
    c1.x = r1.x; c1.z = r1.z
    c1.airborne = true; c1.vy = 6
    c1.y = heightAt(c1.x, c1.z, gs2.t, gs2.seaCur) + 3.5
    const s1 = gs2.score
    for (let i = 0; i < 4; i++) step(gs2, autoPad(gs2))
    ok('#10585: a crest fly over the hoop takes nothing', !r1.taken && gs2.score === s1, `taken=${r1.taken} paid=${gs2.score - s1}`)
    // and a wide miss stays a miss
    const gs3 = makeGame(12345, 'sunny')
    gs3.rings = buildStuntRings(gs3.course)
    const r2 = gs3.rings[2]
    const c2 = gs3.crafts[0]
    c2.x = r2.x + 6; c2.z = r2.z
    for (let i = 0; i < 4; i++) step(gs3, autoPad(gs3))
    ok('#10585: six metres wide takes nothing', !r2.taken, `taken=${r2.taken}`)
    // the race keeps its water: a fresh game carries no collectibles
    ok('#10585: a fresh game carries no rings', makeGame(777, 'sunny').rings === null && stateOf(makeGame(777, 'sunny')).rings === 0)
}

// §tow + §pads — #11452: WR64's pack racing rides two water laws. THE TOW: a
// hull sitting in a rival's wake (astern, inside the lateral band, on the
// water) is pulled forward — real water movement, not contact relief (the
// bump law keeps punishing the strike itself). THE STRIPS: the bay pays a
// sprint charge per touch, every hull rides them, and the pad is WATER —
// #10585's honesty carries over, a crest fly takes nothing. Both are pure
// geometry: zero rng draws, the lockstep stream stands still.
{
    const NO = { throttle: 0, steer: 0, brake: false, a: false, b: false }
    // -- tow --
    // the centre-line pull is the closed form: K * (1 - lat/W) * (1 - fwd/2R)
    const gs = makeGame(7)
    const lead = gs.crafts[0], towed = gs.crafts[1]
    lead.heading = 0; towed.heading = 0
    lead.x = 100; lead.z = 100
    towed.x = 100; towed.z = 90                       // 10 m dead astern
    step(gs, NO)
    const expect = TOW_K * (1 - 10 / (2 * TOW_R))
    ok('#11452 tow: dead astern pulls the closed-form wake force',
        Math.abs(towed.tow - expect) < 1e-9 && towed.tow > 0,
        `tow=${towed.tow.toFixed(4)} expect=${expect.toFixed(4)}`)
    // lateral out of the band takes nothing
    const gs2 = makeGame(7)
    gs2.crafts[0].heading = 0; gs2.crafts[1].heading = 0
    gs2.crafts[0].x = 100; gs2.crafts[0].z = 100
    gs2.crafts[1].x = 100 + TOW_LAT + 1; gs2.crafts[1].z = 90
    step(gs2, NO)
    ok('#11452 tow: out of the lateral band takes nothing', gs2.crafts[1].tow === 0, `tow=${gs2.crafts[1].tow}`)
    // ahead of the leader takes nothing — the wake trails astern
    const gs3 = makeGame(7)
    gs3.crafts[0].heading = 0; gs3.crafts[1].heading = 0
    gs3.crafts[0].x = 100; gs3.crafts[0].z = 90
    gs3.crafts[1].x = 100; gs3.crafts[1].z = 100
    step(gs3, NO)
    ok('#11452 tow: ahead of the leader takes nothing', gs3.crafts[1].tow === 0, `tow=${gs3.crafts[1].tow}`)
    // stacked wakes never runaway: two sources inside the band cap at TOW_CAP
    const gs4 = makeGame(7)
    for (const c of gs4.crafts) c.heading = 0
    gs4.crafts[0].x = 100; gs4.crafts[0].z = 100
    gs4.crafts[2].x = 100; gs4.crafts[2].z = 98
    gs4.crafts[1].x = 100; gs4.crafts[1].z = 95.5    // astern of both
    step(gs4, NO)
    ok('#11452 tow: stacked wakes cap at the ceiling', gs4.crafts[1].tow === TOW_CAP, `tow=${gs4.crafts[1].tow}`)
    // -- pads --
    const gp = makeGame(7)
    ok('#11452 pads: one strip per gate gap, armed and waiting',
        gp.pads.length === gp.course.gates.length && gp.pads.every((p) => p.t === -99 && p.i >= 0),
        `${gp.pads.length} strips`)
    const pd = gp.pads[0]
    const cp = gp.crafts[0]
    cp.x = pd.x; cp.z = pd.z
    cp.heading = Math.atan2(pd.tangent.x, pd.tangent.z)
    const h0 = stateHash(gp)
    step(gp, NO)
    const padEv = gp.events.find((e) => e.type === 'pad')
    // every payment rings an event — the game counter is the event count
    // (a seated rival may pay the same strip; every hull rides, #11452)
    const padEvs = gp.events.filter((e) => e.type === 'pad')
    ok('#11452 pads: a touch pays the sprint charge and rings the hash',
        cp.boost === PAD_PAY && cp.padsTaken === 1 &&
        gp.padsTaken === padEvs.length && padEvs.length >= 1 &&
        padEv && padEv.i === 0 && padEv.id === 0 && stateHash(gp) !== h0,
        `boost=${cp.boost} evs=${padEvs.length}`)
    // the strip is spent while it re-arms
    const bt = cp.boost
    step(gp, NO)
    ok('#11452 pads: a spent strip pays nothing while it re-arms',
        cp.boost === bt && cp.padsTaken === 1, `delta=${(cp.boost - bt).toFixed(3)}`)
    // re-arm after PAD_CD and pay again
    pd.t = gp.t - PAD_CD - 0.001
    step(gp, NO)
    ok('#11452 pads: the strip re-arms and pays again',
        Math.abs(cp.boost - (bt + PAD_PAY)) < 1e-9 && cp.padsTaken === 2, `boost=${cp.boost.toFixed(3)}`)
    // the pad is water: a crest fly over it takes nothing (#10585's honesty)
    const ga = makeGame(7)
    const pa = ga.pads[3]
    const ca = ga.crafts[0]
    ca.x = pa.x; ca.z = pa.z
    ca.airborne = true; ca.y = 4; ca.vy = 2
    step(ga, NO)
    ok('#11452 pads: a crest fly over the strip takes nothing',
        ca.padsTaken === 0 && ca.boost === 0, `taken=${ca.padsTaken}`)
    // every hull rides them: the field's own race pays the bay
    const gr = makeGame(7)
    let t = 0
    while (!gr.done && t < 60 * 120) { step(gr, autoPad(gr)); t++ }
    ok('#11452 pads: the field rides the strips — a full race pays the bay',
        gr.done && gr.padsTaken > 0,
        `field=${gr.padsTaken} hulls=${gr.crafts.map((c) => c.padsTaken).join('/')}`)
}

console.log(`\ntidalcheck: ${pass}/${pass + fail} ${fail ? 'FAILURES' : 'ok'}${MUT ? ` (mutant: ${MUT})` : ''}`)
if (MUT) {
    console.log(fail ? 'mutant caught — the check CAN fail' : `MUTANT SURVIVED (${MUT}) — check is blind`)
}
restoreAll()
process.exit(MUT ? (fail ? 0 : 1) : (fail ? 1 : 0))
