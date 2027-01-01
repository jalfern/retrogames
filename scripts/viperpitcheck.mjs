// viperpitcheck — proves VIPER PIT boots, its core rules hold, and it can be
// won. Part A runs the shared fighting core (guardButton mode) in plain Node:
// the #1096 differences — the dedicated GUARD verb (back-walking never
// blocks), launching uppercuts, qcbf finishing moves that end a wounded
// opponent in style — plus the inherited rules (block/chip, low-block, throw
// through guard, projectiles, cancel-combos, seeded determinism) and every
// ladder CPU completing a match — plus #1106 juggle rules (a launched foe
// hangs in a pocket; exactly one aerial follow-up lands, the next is locked
// until the floor resets). Part B drives the cabinet in headless Chrome
// with real key events: attract → select → fight → K.O., inputs reaching the
// sim, the drawn frame moving. `--mutate` proves the harness can fail: a dead
// guard (blockHeld never true) must let heavies smash through the GUARD, and
// a removed juggle cap must let the third aerial hit connect.
//
//   npm run viperpitcheck              # Node rules + browser drive
//   npm run viperpitcheck -- --mutate  # prove red
//   needs `npm run dev` for Part B (VIPERPIT_URL to point elsewhere)

import { plantNew, pull } from './lib/mutateguard.mjs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { launch, requireDevServer, relayNoise } from './lib/harness.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const URL = process.env.VIPERPIT_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/viper-pit`
const MUT = process.argv.includes('--mutate')

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) { pass++; console.log(`  ok  ${msg}`) } else { fail++; console.error(`FAIL  ${msg}`) } }

const P = (o = {}) => ({ left: false, right: false, up: false, down: false, lp: false, hp: false, lk: false, hk: false, bk: false, ...o })
const bust = (p) => `${p}?c=${Date.now()}${MUT ? 'm' : ''}`

console.log(`viperpitcheck part A: fighting core + guard-button + juggle rules${MUT ? ' (MUTANT: guard dead, juggle cap lifted)' : ''}`)
const SRC = path.join(HERE, '../src/engine/fighting.js')
if (MUT) {
    const src = await import('node:fs').then((fs) => fs.readFileSync(SRC, 'utf8'))
    const mutated = src
        .replace(
            'f.blockHeld = !!pad.bk && groundedIdle',
            'f.blockHeld = !!pad.bk && groundedIdle && !globalThis.__VIPER_NOGUARD__')
        .replace(
            'if (m.juggle && airborne && def.juggled >= 1) {',
            'if (m.juggle && airborne && def.juggled >= (globalThis.__VIPER_NOLOCK__ ? 99 : 1)) {')
        .replace(
            "if (sp.qcb && f.def.moves.qcb && dist < 2.2 && m.rng() < tier * 0.22) return scriptMotion('p', 'qcb', f)",
            "if (sp.qcb && f.def.moves.qcb && dist < 2.2 && m.rng() < tier * 0.22 && !globalThis.__VIPER_NOQCB__) return scriptMotion('p', 'qcb', f)")
        .replace(
            'hurtProp(m, pr, mv.dmg >= 9 ? 2 : 1, atk.side)',
            '/* __VIPER_NOPROP__ melee smash stripped */')
        .replace(
            'hurtProp(m, pr, p.dmg >= 9 ? 2 : 1, p.owner)',
            '/* __VIPER_NOPROP__ projectile smash stripped */')
    ok(mutated.includes('__VIPER_NOGUARD__'), 'mutate: guard gate line found to patch')
    ok(mutated.includes('__VIPER_NOLOCK__'), 'mutate: juggle lock gate line found to patch')
    ok(mutated.includes('__VIPER_NOQCB__'), 'mutate: #2151 close-range qcb branch found to patch')
    ok(mutated.includes('__VIPER_NOPROP__') && mutated.split('__VIPER_NOPROP__').length - 1 === 2, 'mutate: #2334 prop-damage lines found to patch (melee + projectile)')
    plantNew(path.join(HERE, '../src/engine/.mutant-fighting.mjs'), mutated)
}
const ENG_PATH = MUT ? '../src/engine/.mutant-fighting.mjs' : '../src/engine/fighting.js'
const e = await import(bust(ENG_PATH))
const { ROSTER, BY_ID, LADDER, voiceNotes, koQuotes } = await import(bust('../src/games/ViperPit/fighters.js'))

ok(ROSTER.length >= 5, `roster has ${ROSTER.length} distinct fighters`)
ok(LADDER.length >= 5, 'street ladder has 5 opponents')
ok(ROSTER.every((d) => d.moves.lp && d.moves.hp && d.moves.lk && d.moves.hk && d.moves.throw), 'every fighter has punch/kick/throw verbs')
ok(ROSTER.every((d) => (d.moves.dp || d.moves.charge) && (d.moves.dp ? d.moves.dp.launch > 0.1 : d.moves.charge.launch > 0.07)), 'every fighter has a launching uppercut/power')
ok(ROSTER.every((d) => d.moves.qcbf && d.moves.qcbf.finisher), 'every fighter has a signature FINISHING MOVE (qcbf finisher)')
ok(ROSTER.every((d) => d.specials.qcb && d.moves.qcb && d.moves.qcb.type === 'special' && d.moves.qcb.startup >= 1 && d.moves.qcb.active >= 1 && d.moves.qcb.recovery >= 1 && d.moves.qcb.dmg >= 5 && d.moves.qcb.hitstun >= 10 && d.moves.qcb.blockstun >= 5 && d.moves.qcb.push >= 0.1 && Array.isArray(d.moves.qcb.box) && d.moves.qcb.box.length === 4), 'every fighter has a qcb counter special with real frame data')
ok(ROSTER.every((d) => d.finish), 'every finisher is named')

const human = (id) => ({ ...BY_ID[id], cpu: false })
const mk = (p1 = 'riv', p2 = 'nyx', seed = 5) => {
    const m = e.createMatch({ seed, guardButton: true, juggle: true, p1: human(p1), p2: human(p2) })
    let g = 0
    while (m.phase !== 'fight' && g++ < 400) e.step(m, [P(), P()])
    return m
}
const QCBF = [{ down: true }, { down: true, left: true }, { left: true }, { down: true }, { down: true, right: true }, { right: true }, { right: true, lp: true }, { right: true }]
const QCF = [{ down: true }, { down: true, right: true }, { right: true }, { right: true, lp: true }]
const DP = [{ right: true }, { right: true, down: true }, { down: true }, { up: true, hp: true }, {}]
const QCB = [{ down: true }, { down: true, left: true }, { left: true }, { left: true, lp: true }]

// a heavy punch lands for its frame data
let m = mk()
m.fighters[1].x = m.fighters[0].x + 1.2
let hp = m.fighters[1].hp
e.step(m, [P({ hp: true }), P()])
for (let i = 0; i < 16; i++) e.step(m, [P(), P()])
ok(MUT ? hp - m.fighters[1].hp === 9 : hp - m.fighters[1].hp === 9, `heavy punch deals ${hp - m.fighters[1].hp} dmg`)

if (!MUT) {
    // GUARD blocks (chip only)
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ hp: true }), P({ bk: true })])
    for (let i = 0; i < 14; i++) e.step(m, [P(), P({ bk: true })])
    ok(m.fighters[1].st === 'blockstun' && hp - m.fighters[1].hp <= 1, `GUARD takes ${hp - m.fighters[1].hp} (chip), st ${m.fighters[1].st}`)

    // back-walking is NOT blocking (the MK difference)
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.6
    hp = m.fighters[1].hp
    e.step(m, [P({ hp: true }), P({ left: true })])
    for (let i = 0; i < 16; i++) e.step(m, [P(), P({ left: true })])
    ok(hp - m.fighters[1].hp >= 8, `back-walking does NOT block (${hp - m.fighters[1].hp} dmg taken)`)

    // lows need GUARD+DOWN
    m = mk('nyx', 'riv')
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ down: true, lk: true }), P({ bk: true })])
    for (let i = 0; i < 14; i++) e.step(m, [P({ down: true }), P({ bk: true })])
    ok(hp - m.fighters[1].hp >= 4, `low kick hits a standing GUARD (${hp - m.fighters[1].hp} dmg)`)
    m = mk('nyx', 'riv')
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ down: true, lk: true }), P({ bk: true, down: true })])
    for (let i = 0; i < 14; i++) e.step(m, [P({ down: true }), P({ bk: true, down: true })])
    ok(hp - m.fighters[1].hp <= 1, `GUARD+DOWN blocks the low (${hp - m.fighters[1].hp} dmg)`)

    // throws beat GUARD
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.2
    hp = m.fighters[1].hp
    e.step(m, [P({ right: true }), P({ bk: true })])
    e.step(m, [P({ right: true, hp: true }), P({ bk: true })])
    for (let i = 0; i < 24; i++) e.step(m, [P(), P({ bk: true })])
    ok(hp - m.fighters[1].hp >= 12, `throw goes through GUARD (${hp - m.fighters[1].hp} dmg)`)

    // projectile fires and hits
    m = mk('cinder', 'nyx')
    m.fighters[1].x = m.fighters[0].x + 3.5
    hp = m.fighters[1].hp
    for (const fr of QCF) e.step(m, [fr, P()])
    for (let i = 0; i < 80; i++) e.step(m, [P(), P()])
    ok(hp - m.fighters[1].hp >= 7, `projectile crosses and hits (${hp - m.fighters[1].hp} dmg)`)

    // uppercut launches
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.1
    for (const fr of DP) e.step(m, [fr, P()])
    let airSeen = false
    for (let i = 0; i < 30; i++) { e.step(m, [P(), P()]); if (m.fighters[1].y > 0.15) airSeen = true }
    ok(airSeen || (m.fighters[1].hp < 100 && m.fighters[1].st === 'hitair'), 'uppercut launches the victim airborne')

    // finisher: wounded foe is FINISHED
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.2
    m.fighters[0].meter = 100
    m.fighters[1].hp = 25
    let finished = false
    for (const fr of QCBF) { e.step(m, [fr, P()]) }
    for (let i = 0; i < 40; i++) {
        e.step(m, [P(), P()])
        if (m.events.some((x) => x.kind === 'finish')) finished = true
    }
    ok(finished && m.phase === 'ko' && m.banner === 'FINISH!' && m.fighters[1].hp === 0, 'qcbf finisher ends a wounded foe (FINISH!)')

    // finisher on healthy foe: big damage, no KO
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.2
    m.fighters[0].meter = 100
    for (const fr of QCBF) e.step(m, [fr, P()])
    for (let i = 0; i < 40; i++) e.step(m, [P(), P()])
    ok(m.phase === 'fight' && m.fighters[1].hp > 40 && m.fighters[1].hp < 100, `finisher on healthy foe is big, not a KO (hp ${m.fighters[1].hp})`)

    // qcf must not be stolen by the qcbf parser
    m = mk('riv', 'nyx')
    m.fighters[1].x = m.fighters[0].x + 3.5
    for (const fr of QCF) e.step(m, [fr, P()])
    ok(m.fighters[0].move === 'qcf', `plain down-forward still fires the special (${m.fighters[0].move})`)

    // qcb counter: down-back + punch fires it (resolved after qcbf)
    m = mk('riv', 'nyx')
    m.fighters[1].x = m.fighters[0].x + 1.5
    for (const fr of QCB) e.step(m, [fr, P()])
    ok(m.fighters[0].move === 'qcb', `down-back + punch fires the qcb counter (${m.fighters[0].move})`)

    // qcb must not steal the qcbf finisher's d,b prefix at full meter
    m = mk('riv', 'nyx')
    m.fighters[1].x = m.fighters[0].x + 1.2
    m.fighters[0].meter = 100
    for (const fr of QCBF) e.step(m, [fr, P()])
    ok(m.fighters[0].move === 'qcbf', `full qcbf at max meter fires the finisher, not the qcb counter (${m.fighters[0].move})`)

    // cancel combo: light into heavy chains
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.2
    hp = m.fighters[1].hp
    e.step(m, [P({ lp: true }), P()])
    for (let i = 0; i < 8; i++) e.step(m, [P(), P()])
    e.step(m, [P({ hp: true }), P()])
    for (let i = 0; i < 20; i++) e.step(m, [P(), P()])
    ok(hp - m.fighters[1].hp >= 13, `lp→hp chains for ${hp - m.fighters[1].hp} dmg (cancel window)`)

    // juggle (#1106): launched victims hang in a pocket, exactly ONE aerial
    // follow-up lands, the next is refused even in range, recovery resets it
    const groundedAtk = (mm) => { let w = 0; while ((mm.fighters[0].st === 'attack' || mm.fighters[0].y > 0) && w++ < 90) e.step(mm, [P(), P()]) }
    const pin = (mm) => { mm.fighters[1].x = mm.fighters[0].x + 1.2; if (mm.fighters[1].y < 0.8) mm.fighters[1].y = 0.8 }
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.1
    for (const fr of DP) e.step(m, [fr, P()])
    groundedAtk(m)
    hp = m.fighters[1].hp
    for (const fr of DP) e.step(m, [fr, P()])
    let fj = 0
    while (m.fighters[1].hp === hp && fj++ < 20) e.step(m, [P(), P()])
    ok(hp - m.fighters[1].hp >= 8 && m.fighters[0].combo === 2 && m.fighters[1].juggled === 1,
        `juggle: aerial follow-up on a launched foe lands (${hp - m.fighters[1].hp} dmg, combo ${m.fighters[0].combo})`)
    groundedAtk(m)
    hp = m.fighters[1].hp
    for (const fr of DP) { pin(m); e.step(m, [fr, P()]) }
    for (let i = 0; i < 12; i++) { pin(m); e.step(m, [P(), P()]) }
    ok(hp - m.fighters[1].hp === 0, `juggle lock: third aerial hit refused even in range (${hp - m.fighters[1].hp} dmg)`)
    let gj = 0
    while (m.fighters[1].st !== 'idle' && gj++ < 300) e.step(m, [P({ right: true }), P()])
    hp = m.fighters[1].hp
    for (const fr of DP) e.step(m, [fr, P()])
    fj = 0
    while (m.fighters[1].hp === hp && fj++ < 25) e.step(m, [P(), P()])
    ok(hp - m.fighters[1].hp >= 8 && m.fighters[1].juggled === 0, 'juggle lock clears on recovery — the floor resets the combo game')

    // guard crush (#1106): a guard that absorbs enough blocked hits CRUSHES —
    // the defender is stunned, takes chip, and a follow-up punch can no longer
    // be blocked (the punish window opens). The gauge regens once not guarding.
    {
        const mkC = (seed = 5) => {
            const mm = e.createMatch({ seed, guardButton: true, juggle: true, guardCrush: true, p1: human('riv'), p2: human('nyx') })
            let g = 0
            while (mm.phase !== 'fight' && g++ < 400) e.step(mm, [P(), P()])
            return mm
        }
        m = mkC()
        m.fighters[1].guard = 24
        let sawCrush = false
        for (let round = 0; round < 8 && !sawCrush; round++) {
            let w = 0
            while (m.fighters[0].st !== 'idle' && w++ < 90) e.step(m, [P(), P({ bk: true })])
            m.fighters[1].x = m.fighters[0].x + 1.3
            e.step(m, [P({ hp: true }), P({ bk: true })])
            for (let i = 0; i < 24; i++) { e.step(m, [P(), P({ bk: true })]); if (m.events.some((x) => x.kind === 'crush')) { sawCrush = true; break } }
        }
        ok(sawCrush, `guard crushes after absorbing repeated blocks (p2 ${m.fighters[1].st}, guard ${m.fighters[1].guard})`)
        ok(m.events.some((x) => x.kind === 'crush'), 'guard-break event fires (the punish window opens)')
        m = mkC()
        m.fighters[1].x = m.fighters[0].x + 1.2
        m.fighters[1].st = 'crush'; m.fighters[1].stun = 46; m.fighters[1].sf = 0; m.fighters[1].guard = 0
        const hpC = m.fighters[1].hp
        e.step(m, [P({ hp: true }), P({ bk: true })])
        for (let i = 0; i < 14; i++) e.step(m, [P(), P({ bk: true })])
        ok(hpC - m.fighters[1].hp >= 8, `a crushed foe can't block — the punish connects (${hpC - m.fighters[1].hp} dmg)`)
        m = mkC()
        m.fighters[1].guard = 30
        let gRegen = 0
        while (m.fighters[1].guard < 90 && gRegen++ < 200) e.step(m, [P(), P()])
        ok(m.fighters[1].guard >= 90, `guard gauge regens while not guarding (${m.fighters[1].guard})`)
    }

    // determinism
    const run = (seed) => {
        const mm = e.createMatch({ seed, guardButton: true, juggle: true, p1: { ...BY_ID.riv, cpu: true }, p2: human('krax') })
        const hs = []
        for (let k = 0; k < 300; k++) {
            e.step(mm, [P({ left: k % 61 >= 44, bk: k % 40 < 8, lp: k % 29 === 0 }), P({ left: k % 61 < 22, bk: k % 50 < 10 })])
            hs.push(e.matchHash(mm))
        }
        return hs.join(',')
    }
    ok(run(3) === run(3), 'same seed + same pads -> identical hash stream')
    ok(run(3) !== run(4), 'different seed -> different stream')

    // #2334 destructible props + pickups (the `props` option). The engine copy
    // under --mutate strips both smash paths, so every damage clause below flips.
    {
        const mkP = (p1 = 'riv', p2 = 'nyx', seed = 5) => e.createMatch({ seed, guardButton: true, juggle: true, guardCrush: true, props: true, p1: human(p1), p2: human(p2) })
        const fight = (mm) => { let w = 0; while (mm.phase !== 'fight' && w++ < 300) e.step(mm, [P(), P()]) }
        const mp = mkP()
        ok(mp.propsOn && mp.props.length >= 4 && mp.props.length <= 5, `props stand at round start (${mp.props.length})`)
        ok(mp.props.every((p) => (p.kind === 'barrel' && p.hp === 1) || (p.kind === 'crate' && p.hp === 2)), 'every prop carries its kind hp (barrel 1, crate 2)')
        const lay = (seed) => JSON.stringify(mkP('riv', 'nyx', seed).props)
        ok(lay(9) === lay(9), 'prop layout is seeded: same seed, same pit')
        ok(lay(9) !== lay(23), 'prop layout varies with the seed')
        mp.round = 2; e.resetRound(mp)
        ok(mp.props.every((p) => !p.broken && p.hp === (p.kind === 'barrel' ? 1 : 2)) && mp.orbs.length === 0, 'a new round respawns the furniture and clears the loot')
        const layoutWith = (pred, p1 = 'riv') => {
            for (let seed = 1; seed < 120; seed++) {
                const t = mkP(p1, 'nyx', seed); fight(t)
                const pr = t.props.find(pred)
                if (pr) return { m: t, pr }
            }
            return null
        }
        {
            const hit = layoutWith((p) => p.kind === 'barrel' && p.x < -3)
            ok(!!hit, 'a seeded pit offers a left-side barrel')
            if (hit) {
                const { m: mm, pr } = hit
                mm.fighters[0].x = pr.x - 1.2
                e.step(mm, [P({ lp: true }), P()])
                for (let i = 0; i < 40 && mm.fighters[0].st === 'attack'; i++) e.step(mm, [P(), P()])
                ok(pr.broken && mm.events.some((x) => x.kind === 'propbreak'),
                    'one light punch breaks a barrel (hp 1) and the propbreak event fires')
            }
        }
        {
            const hit = layoutWith((p) => p.kind === 'crate' && p.x < -3)
            if (hit) {
                const { m: mm, pr } = hit
                const swing = () => {
                    mm.fighters[0].x = pr.x - 1.2
                    e.step(mm, [P({ lp: true }), P()])
                    for (let i = 0; i < 40 && mm.fighters[0].st === 'attack'; i++) e.step(mm, [P(), P()])
                }
                swing()
                ok(pr.hp === 1 && !pr.broken, 'the first light CRACKS a crate (hp 2 -> 1)')
                swing()
                ok(pr.broken, 'the second light breaks the crate')
            }
        }
        {
            let found = null
            for (let seed = 1; seed < 120 && !found; seed++) {
                const t = mkP('riv', 'nyx', seed); fight(t)
                const pr = t.props.find((p) => p.orb && p.x < -3)
                if (pr) found = { m: t, pr }
            }
            ok(!!found, 'some seeded pit hides an orb in a left-side prop')
            if (found) {
                const { m: mm, pr } = found
                mm.fighters[0].x = pr.x - 1.2
                e.step(mm, [P({ hp: true }), P()])
                for (let i = 0; i < 30 && mm.orbs.length === 0 && mm.fighters[0].st === 'attack'; i++) e.step(mm, [P(), P()])
                ok(mm.orbs.length === 1 && mm.events.some((x) => x.kind === 'orbdrop'), 'breaking an orb prop drops the pickup')
                if (mm.orbs.length) {
                    const o = mm.orbs[0]
                    const m0 = mm.fighters[0].meter
                    mm.fighters[0].x = o.x - 1.5
                    let walked = 0
                    while (mm.orbs.length && walked++ < 80) e.step(mm, [P({ right: true }), P()])
                    ok(mm.events.some((x) => x.kind === 'orbtake') && mm.fighters[0].meter === Math.min(100, m0 + e.ORB_METER),
                        `walking through the orb banks +${e.ORB_METER} meter (${m0} -> ${mm.fighters[0].meter})`)
                }
            }
        }
        {
            const hit = layoutWith((p) => p.kind === 'barrel' && p.x < -3.5, 'cinder')
            if (hit) {
                const { m: mm, pr } = hit
                mm.fighters[0].x = Math.max(-8.5, pr.x - 3.0)
                e.step(mm, [P({ down: true }), P({ down: true, right: true })])
                e.step(mm, [P({ right: true }), P()])
                e.step(mm, [P({ right: true, lp: true }), P()])
                let gone = false
                for (let i = 0; i < 120; i++) { e.step(mm, [P(), P()]); if (pr.broken) { gone = true; break } }
                ok(gone, 'a fireball smashes a barrel before the foe')
                ok(mm.projectiles.length === 0, 'the furniture eats the projectile either way')
            }
            const hit2 = layoutWith((p) => p.kind === 'crate' && p.x < -3.5, 'cinder')
            if (hit2) {
                const { m: mm, pr } = hit2
                mm.fighters[0].x = Math.max(-8.5, pr.x - 3.0)
                e.step(mm, [P({ down: true }), P({ down: true, right: true })])
                e.step(mm, [P({ right: true }), P()])
                e.step(mm, [P({ right: true, lp: true }), P()])
                let cracked = false
                for (let i = 0; i < 120; i++) { e.step(mm, [P(), P()]); if (pr.hp < 2) { cracked = true; break } }
                ok(cracked && !pr.broken, 'one fireball CRACKS a crate (2 hp) and dies at it')
                ok(mm.projectiles.length === 0, 'the crate eats that shot too')
            }
        }
        {
            const scripted = (breakOne) => {
                const mm = mkP('riv', 'nyx', 11)
                fight(mm)
                for (let k = 0; k < 200; k++) {
                    if (breakOne && k === 30) { mm.props[0].broken = true; mm.props[0].brokeT = mm.tick }
                    e.step(mm, [P({ lp: k % 53 === 0 }), P({ left: k % 41 < 9 })])
                }
                return e.matchHash(mm)
            }
            ok(scripted(false) !== scripted(true), 'prop state rides matchHash (a broken prop changes the hash — seats must agree)')
        }
        {
            // option-off keeps IRON RING's stream bit-identical to the engine as
            // it shipped pre-#2334 (golden constants recorded against origin/main).
            // Re-recorded for #11731 gap 3 (motion window 16/9 -> 24/12): the
            // wider window changes the seed-11 CPU-vs-CPU stream only; seeds
            // 3/7 are bit-identical across the change.
            const IR = await import(bust('../src/games/IronRing/fighters.js'))
            const [d1, d2] = IR.ROSTER
            const stream = (seed) => {
                const mm = e.createMatch({ seed, p1: { ...d1, cpu: true }, p2: { ...d2, cpu: true } })
                let h = 0
                for (let k = 0; k < 600; k++) { e.step(mm, [P({ left: k % 61 >= 44, lp: k % 29 === 0 }), P({ left: k % 61 < 22 })]); if (k === 99 || k === 299 || k === 599) h = (h * 31 + e.matchHash(mm)) | 0 }
                return h >>> 0
            }
            const GOLDEN = [1332719598, 1991399977, 988557343]
            ok([3, 7, 11].map(stream).every((h, i) => h === GOLDEN[i]), 'props off = no footprint: IRON RING streams match the pre-#2334 goldens')
        }
        {
            // the shipped config (props ON) keeps every ladder CPU winnable
            for (const id of LADDER) {
                const mm = mkP(id, 'nyx', 1234)
                let g = 0
                while (mm.phase !== 'done' && g++ < 60 * 60 * 4) e.step(mm, [P(), P()])
                ok(mm.phase === 'done' && mm.winner === 0 && mm.fighters[0].wins >= 2, `CPU ${id} completes a match vs idle WITH props on`)
            }
        }
    }

    // #1637 b30 WATCH seat law. The cabinet's seat flips def.cpu to the fighter's
    // OWN ladder tier (BY_ID[p1Char].cpu) — the tier the arcade runs it at. What
    // this sweep certifies is honest and bounded: 60/60 own-tier bouts against
    // LIVE rung 1 run to a decisive end (no hang), every fighter drags its foe off
    // full health unasked (autonomous offence), and each fighter takes its share
    // of rounds (>= 8 of 12 — NYX mirrors rung 1 on itself, a coin flip, so the
    // bar is per-fighter rounds, never a full-ladder climb claim).
    {
        const seatIds = LADDER // each seats at BY_ID[id].cpu vs live LADDER[0]
        let decisive = 0, offence = 0
        const roundsById = {}
        const hitTick = {}
        for (const id of seatIds) {
            let rounds = 0
            hitTick[id] = 0
            for (let s = 0; s < 12; s++) {
                const mm = e.createMatch({ seed: s * 7919 + 13, guardButton: true, juggle: true, guardCrush: true, p1: { ...BY_ID[id], cpu: BY_ID[id].cpu }, p2: { ...BY_ID[LADDER[0]] } })
                let g = 0
                while (mm.phase !== 'done' && g++ < 60 * 60 * 4) e.step(mm, [P(), P()])
                if (mm.phase === 'done' && mm.winner !== null) decisive++
                if (mm.fighters[1].hp < 100) offence++
                rounds += mm.fighters[0].wins
                if (!hitTick[id] && mm.fighters[1].hp < 100) hitTick[id] = 1
            }
            roundsById[id] = rounds
        }
        ok(decisive === 60, `seat law: 60/60 own-tier bouts vs live rung 1 decide (${decisive})`)
        ok(offence === 60, `seat law: every fighter drags its foe off full health untouched (${offence}/60)`)
        ok(Object.values(roundsById).every((r) => r >= 8), `seat law: every fighter takes >= 8 rounds of its 12 (${Object.entries(roundsById).map(([k, v]) => `${k}:${v}`).join(' ')})`)
        // the seat must be the engine's own brain, not a bench script: the exact
        // tier flip the cabinet performs sits in the shipped source.
        const VP = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8'))
        ok(/gs\.fighters\[0\]\.def\.cpu = BY_ID\[p1Char\]\?\.cpu \|\| 'normal'/.test(VP), 'seat law: the cabinet flips def.cpu to the fighter\'s own ladder tier (the value this sweep runs)')
    }

    // the game can be won: every ladder CPU beats an idle dummy
    for (const id of LADDER) {
        const mm = e.createMatch({ seed: 1234, guardButton: true, juggle: true, p1: { ...BY_ID[id], cpu: true }, p2: human('nyx') })
        let g = 0
        while (mm.phase !== 'done' && g++ < 60 * 60 * 4) e.step(mm, [P(), P()])
        ok(mm.phase === 'done' && mm.winner === 0 && mm.fighters[0].wins >= 2, `CPU ${id} completes a match vs idle`)
    }

    // clock + round structure
    m = mk()
    const t0 = m.timer
    for (let i = 0; i < 60; i++) e.step(m, [P(), P()])
    ok(m.timer === t0 - 60, 'clock ticks 1 per second')

    // #1106 audio slice — the hit event must carry the move key so the cabinet
    // can tell a throw slam / launcher hit from a plain punch
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.2
    e.step(m, [P({ hp: true }), P()])
    for (let i = 0; i < 16; i++) e.step(m, [P(), P()])
    const hpEv = m.events.find((x) => x.kind === 'hit')
    ok(hpEv && hpEv.mv === 'hp', `hit event carries the move key (mv=${hpEv && hpEv.mv})`)
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.2
    e.step(m, [P({ right: true }), P()])
    e.step(m, [P({ right: true, hp: true }), P()])
    for (let i = 0; i < 24; i++) e.step(m, [P(), P()])
    const throwEv = m.events.find((x) => x.kind === 'hit' && x.mv === 'throw')
    ok(!!throwEv, 'throw hit event carries mv=throw (the slam seam)')
}

if (MUT) {
    globalThis.__VIPER_NOGUARD__ = true
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ hp: true }), P({ bk: true })])
    for (let i = 0; i < 16; i++) e.step(m, [P(), P({ bk: true })])
    ok(hp - m.fighters[1].hp === 9, 'MUTANT check: guard gate removed → heavies smash through (harness bites)')
    globalThis.__VIPER_NOGUARD__ = false
    // juggle-lock mutant: the aerial follow-up cap removed → the third hit lands
    globalThis.__VIPER_NOLOCK__ = true
    m = mk()
    m.fighters[1].x = m.fighters[0].x + 1.1
    for (const fr of DP) e.step(m, [fr, P()])
    let wm = 0
    while ((m.fighters[0].st === 'attack' || m.fighters[0].y > 0) && wm++ < 90) e.step(m, [P(), P()])
    hp = m.fighters[1].hp
    for (const fr of DP) e.step(m, [fr, P()])
    let fm = 0
    while (m.fighters[1].hp === hp && fm++ < 20) e.step(m, [P(), P()])
    const mutJuggle = hp - m.fighters[1].hp
    while ((m.fighters[0].st === 'attack' || m.fighters[0].y > 0) && wm++ < 180) e.step(m, [P(), P()])
    hp = m.fighters[1].hp
    for (const fr of DP) { m.fighters[1].x = m.fighters[0].x + 1.2; if (m.fighters[1].y < 0.8) m.fighters[1].y = 0.8; e.step(m, [fr, P()]) }
    for (let i = 0; i < 12; i++) { m.fighters[1].x = m.fighters[0].x + 1.2; if (m.fighters[1].y < 0.8) m.fighters[1].y = 0.8; e.step(m, [P(), P()]) }
    ok(mutJuggle >= 8 && hp - m.fighters[1].hp >= 8, `MUTANT check: juggle cap removed → unlimited air juggles (${mutJuggle} then ${hp - m.fighters[1].hp})`)
    globalThis.__VIPER_NOLOCK__ = false
    // #2151 mutant: with the close-range counter branch dead, no CPU throws any
    // fighter's qcb — the exact regression that slept behind source-only greps.
    // If the sweep sees even one counter with this kill down, the behavioural
    // gate is measuring something other than the branch it pins.
    globalThis.__VIPER_NOQCB__ = true
    let mutSawQcb = false
    for (let seed = 1; seed <= 8 && !mutSawQcb; seed++) {
        const mm = e.createMatch({ seed, guardButton: true, juggle: true, p1: { ...BY_ID.nyx, cpu: true }, p2: human('nyx') })
        let g = 0
        while (mm.phase !== 'fight' && g++ < 400) e.step(mm, [P(), P()])
        for (let k = 0; k < 900 && !mutSawQcb; k++) {
            e.step(mm, [P(), P()])
            if (mm.phase === 'fight') mm.fighters[0].x = mm.fighters[1].x - 1.8
            if (mm.fighters[0].move === 'qcb') mutSawQcb = true
            let h = 0
            while (mm.phase !== 'fight' && h++ < 400) e.step(mm, [P(), P()])
        }
    }
    ok(!mutSawQcb, 'MUTANT check: close-range qcb branch removed → CPU never throws the counter (harness bites)')
    // #2334: both prop-damage paths stripped — the furniture must visibly
    // survive what breaks it in the shipped engine.
    {
        let hit = null
        for (let seed = 1; seed < 120 && !hit; seed++) {
            const t = e.createMatch({ seed, guardButton: true, juggle: true, props: true, p1: { ...BY_ID.riv, cpu: false }, p2: { ...BY_ID.nyx, cpu: false } })
            let w = 0
            while (t.phase !== 'fight' && w++ < 300) e.step(t, [P(), P()])
            const pr = t.props.find((p) => p.kind === 'barrel' && p.x < -3)
            if (pr) hit = { m: t, pr }
        }
        let survived = false
        if (hit) {
            const { m: mm, pr } = hit
            mm.fighters[0].x = pr.x - 1.2
            e.step(mm, [P({ lp: true }), P()])
            for (let i = 0; i < 40 && mm.fighters[0].st === 'attack'; i++) e.step(mm, [P(), P()])
            survived = !pr.broken
        }
        ok(survived, 'MUTANT: prop damage stripped -> the barrel survives the punch (harness bites)')
    }
    globalThis.__VIPER_NOQCB__ = false
    pull(path.join(HERE, '../src/engine/.mutant-fighting.mjs'))
}

// ---- #1106 audio wiring gate ---------------------------------------------------------
// The SFX live inside a React component (not runnable in Node), so the gate is
// source-level on the call sites, plus a mutant proving the gate bites — the
// same pattern lemcheck/gauntletcheck use for audio.
{
    const fs = await import('node:fs')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const asrc = fs.readFileSync(path.join(HERE, '../src/utils/AudioController.js'), 'utf8')
    const audioGates = [
        ['launcher whoosh at move start (rising sweep)', /playSweep\(160, 640, 0\.16, 'sawtooth', 0\.055\)/],
        ['launcher whoosh air (filtered noise)', /playFilteredNoise\(0\.13, 0\.09, 1600\)/],
        ['throw grunt at move start', /playSweep\(120, 55, 0\.15, 'sawtooth', 0\.1\)/],
        ['throw slam keys off the hit event move', /mdef\.type === 'throw'/],
        ['throw slam impact (falling sweep)', /playSweep\(95, 28, 0\.26, 'sawtooth', 0\.16\)/],
        ['swing trigger is the st:move start transition', /pre\[i\] !== 'attack:' \+ f\.move/],
        ['KO crowd surge (filtered swell)', /playFilteredNoise\(1\.1, 0\.16, 480\)/],
        ['stage bed starts with the fight', /audioController\.startMusic\(stage\.bed\)/],
        ['stage bed stops on unmount', /audioController\.stopMusic\(\)/],
        // #3144 — the juice bar (#1130): the plain limbs answer the press too.
        ['punch snap at swing start (light/heavy split)', /playFilteredNoise\(heavy \? 0\.12 : 0\.08, heavy \? 0\.09 : 0\.07, heavy \? 1400 : 2400\)/],
        ['heavy punch body swipe', /playSweep\(300, 120, 0\.1, 'triangle', 0\.05\)/],
        ['kick swipe at swing start (light/heavy split)', /playFilteredNoise\(heavy \? 0\.14 : 0\.1, heavy \? 0\.11 : 0\.08, heavy \? 900 : 1500\)/],
        ['kick body sweep (light/heavy split)', /playSweep\(heavy \? 240 : 340, heavy \? 80 : 140, heavy \? 0\.14 : 0\.1, 'triangle', 0\.05\)/],
        ['fireball push-off at launch', /playSweep\(heavy \? 220 : 320, heavy \? 660 : 880, 0\.14, 'sine', 0\.05\)/],
        ['swing weight splits at dmg >= 9', /const heavy = \(mv\.dmg \|\| 0\) >= 9/],
        ['contract state() exposes phase (PREP can see the intro, #3144)', /state\(\) \{\s*\n\s*if \(!gs\)[\s\S]{0,420}phase: gs\.phase/],
    ]
    for (const [label, re] of audioGates) ok(re.test(gsrc), `audio gate: ${label}`)
    for (const fid of ['nyx', 'cinder', 'vess', 'riv']) ok(gsrc.includes(`fid === '${fid}'`), `finisher sting: ${fid} voice`)
    ok(gsrc.includes("playTone(82, 0.22, 'square', 0.12)"), 'finisher sting: krax voice')
    for (const bed of ['viperAlley', 'viperFoundry', 'viperSubway', 'viperDocks', 'viperPit']) ok(new RegExp(`${bed}: \\{`).test(asrc), `MUSIC bed ${bed} registered`)
    // mutant: strip the whoosh + krax sting — the gate must fail
    const mutSrc = gsrc
        .replace("audioController.playSweep(160, 640, 0.16, 'sawtooth', 0.055)", '')
        .replace("audioController.playTone(82, 0.22, 'square', 0.12)", '')
    ok(!/playSweep\(160, 640, 0\.16, 'sawtooth', 0\.055\)/.test(mutSrc) && !mutSrc.includes("playTone(82, 0.22, 'square', 0.12)"), 'mutant: stripped whoosh/sting fails the gate (harness bites)')
    // #3144 mutants: mute the punch snap, and hide phase from the contract
    // state — each must fail the gate above.
    const mutJuice = gsrc.replace('audioController.playFilteredNoise(heavy ? 0.12 : 0.08, heavy ? 0.09 : 0.07, heavy ? 1400 : 2400)', '')
    ok(!/playFilteredNoise\(heavy \? 0\.12 : 0\.08/.test(mutJuice), 'mutant: muted punch snap fails the gate (harness bites)')
    const mutPhase = gsrc.replaceAll('phase: gs.phase,', '')
    ok(!/state\(\) \{\s*\n\s*if \(!gs\)[\s\S]{0,420}phase: gs\.phase/.test(mutPhase), 'mutant: phase stripped from contract state fails the gate (harness bites)')
}

// ---- #11804 scout r41: the phone fighter keeps its heavy verbs ----------------------
// The glass pad used to stop at the two light verbs, so a phone fighter could
// never throw (close + forward + HEAVY — the rule that beats guard) nor chain
// light→heavy→special, while the CPU throws at close range. HP/HK ride beside
// the actzone (third/fourth action) and as □/△ on the full diamond (registry
// pad slots 2/3). Part B taps them on a real phone viewport.
{
    const fs = await import('node:fs')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const cfg = fs.readFileSync(path.join(HERE, '../src/config/games.js'), 'utf8')
    const esrc = fs.readFileSync(path.join(HERE, '../src/engine/fighting.js'), 'utf8')
    ok(/secondAction=\{\{ label: 'KICK', code: 'KeyZ' \}\}/.test(gsrc), 'phone pad: secondAction KICK still carries KeyZ (#12067 verb-ified the B face)')
    ok(/thirdAction=\{\{ label: 'HP', code: 'KeyK' \}\}/.test(gsrc), 'phone pad: thirdAction HP carries KeyK (heavy punch)')
    ok(/fourthAction=\{\{ label: 'HK', code: 'KeyI' \}\}/.test(gsrc), 'phone pad: fourthAction HK carries KeyI (heavy kick)')
    ok(/\{ label: 'HP', code: 'KeyK', pad: 2 \}/.test(cfg), 'registry pad: HP declared in full-pad slot 2 (□)')
    ok(/\{ label: 'HK', code: 'KeyI', pad: 3 \}/.test(cfg), 'registry pad: HK declared in full-pad slot 3 (△)')
    ok(/const throwBtn = \(btn === 'hp' \|\| btn === 'hk'\) && fwd && mv\.throw/.test(esrc), 'engine: the throw gate reads hp/hk + forward — the buttons feed it')
    // mutant: strip the heavy verbs from the pad — the gate must fail
    const mutSrc = gsrc
        .replace("thirdAction={{ label: 'HP', code: 'KeyK' }}", '')
        .replace("fourthAction={{ label: 'HK', code: 'KeyI' }}", '')
    ok(!/thirdAction=\{\{ label: 'HP'/.test(mutSrc) && !/fourthAction=\{\{ label: 'HK'/.test(mutSrc), 'mutant: heavy verbs stripped from the pad fail the gate (harness bites)')
}

// ---- #11825 loss-stakes wiring gate --------------------------------------------------
// A lost ladder match used to silently rematch at full health — the ladder
// could not be failed, so the climb carried no stakes. Now the verdict beat
// hands over to the coin-op decision: the CONTINUE card arms with a
// 9-second countdown (any key/tap inserts the continue — the same fight
// resumes on the same rung), and a loss with an empty budget goes straight
// to GAME OVER. Part B walks every ending on a real page (desktop keys + a
// phone tap leg).
{
    const fs = await import('node:fs')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const gates = [
        ['the continue budget exists (3 per run)', /const CONTINUE_BUDGET = 3/],
        ['the countdown has its arcade length', /const CONTINUE_MS = 9000/],
        ['a new ladder run carries a full budget', /continuesLeft = CONTINUE_BUDGET \/\/ #11825 a new ladder run carries a full budget/],
        ['a harness reset is a new run too', /continuesLeft = CONTINUE_BUDGET \/\/ #11825 a harness reset is a new run/],
        ['the loss arms the card, or ends the run', /if \(continuesLeft > 0\) armContinue\(\)\s*\n\s*else doGameOver\(\)/],
        ['the card owns every key while armed', /if \(continueAt > 0\) \{ doContinue\(\); return \}/],
        ['a tap inserts the continue on touch', /if \(continueAt > 0\) \{ doContinue\(\); return \} \/\/ #11825 tap = insert the continue/],
        ['the countdown clock ends the run at zero', /if \(now >= continueUntil\) doGameOver\(\)/],
        ['GAME OVER is a screen of its own', /setSc\('gameover'\)/],
        ['the GAME OVER card prints over the frozen fight', /hctx\.fillText\('GAME OVER', W \/ 2, H \* 0\.4\)/],
        ['the CONTINUE card prints', /hctx\.fillText\('CONTINUE\?', W \/ 2, H \* 0\.27\)/],
        ['the budget line names the decision', /CONTINUE\$\{continuesLeft === 1 \? '' : 'S'\} LEFT — ANY KEY OR TAP/],
        ['the probes exist for the live walk', /lossStakes\(\) \{/],
    ]
    for (const [label, re] of gates) ok(re.test(gsrc), `loss-stakes gate: ${label}`)
    // the silent rematch must be gone: the done-phase cpu-loss path no longer
    // calls startFight off a bare timer (the win-advance branch keeps its own).
    ok(!/gs\.phase === 'done'\) startFight\(undefined, 'cpu'\)/.test(gsrc), 'loss-stakes gate: the silent-rematch timer is gone (harness bites)')
    // mutant: disarm the card — the loss rematches silently again, gate must fail
    const mutSrc = gsrc.replace('if (continuesLeft > 0) armContinue()', 'if (false) armContinue()')
    ok(!/if \(continuesLeft > 0\) armContinue\(\)/.test(mutSrc), 'mutant: disarmed card fails the gate (harness bites)')
}

// ---- #13245 scout r42 — phone-portrait overlay fit + spark streak gate --------------
// Every overlay string is sized off H, but on a portrait phone W is the short
// side: the title clipped both edges and the card name/tag bands (75-90px of
// text on a 69px tile) collided across tiles into a jumble. uiFit measures and
// shrinks; a tag below the floor is dropped. And the hit sparks, full 0.12
// spheres on a 14-frame linear fade, hung in the pit as grey bokeh balls — they
// are streaks that burn out in 10 frames now. Source gates + one mutant.
{
    const fs = await import('node:fs')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const fitGates = [
        ['uiFit measures the string and shrinks to the width', /const uiFit = \(text, px, maxW, floor = 8\) => \{[\s\S]{0,240}\(px \* maxW\) \/ w/],
        ['the attract title is width-fit', /uiFit\('VIPER PIT', Math\.max\(40, H \* 0\.11\), W \* 0\.92\)/],
        ['the select header is width-fit', /uiFit\(hdr, Math\.max\(20, H \* 0\.045\), W \* 0\.92\)/],
        ['card names fit their tile', /uiFit\(rd\.name, Math\.max\(11, H \* 0\.022\) \* zc, tw \* 0\.96\)/],
        ['a tag that cannot fit the tile is dropped, not shrunk to noise', /uiFit\(rd\.tag, Math\.max\(8, H \* 0\.014\) \* zc, tw \* 0\.96, 0\) >= 8/],
        ['the continue card fits at rest size before the zoom', /const cpx = uiFit\('CONTINUE\?', Math\.max\(26, H \* 0\.068\), W \* 0\.9\)/],
        ['GAME OVER keeps its pinned line but a fitted size', /uiFit\('GAME OVER', Math\.max\(28, H \* 0\.07\), W \* 0\.92\)/],
        ['the fit law is exposed as data for the live walk', /fit\(text, px, maxW, floor = 8\) \{ return uiFit\(text, px, maxW, floor\) \}/],
        ['sparks are streaks, not balls', /m\.scale\.set\(0\.62, 0\.16, 0\.16\)/],
        ['sparks burn out in 10 frames', /s\.mesh\.material\.opacity = s\.t \/ 10/],
    ]
    for (const [label, re] of fitGates) ok(re.test(label.includes('sparks') ? rsrc : gsrc), `fit gate: ${label}`)
    // mutant: un-shrink the fit — a constant-size overlay clips on a phone again
    const mutFit = gsrc.replace('Math.max(floor, (px * maxW) / w)', 'px')
    ok(!/\(px \* maxW\) \/ w/.test(mutFit), 'mutant: constant-size overlay fails the gate (harness bites)')
}

// ---- #1106 stage-life wiring gate ---------------------------------------------------
// The pits must live: foundry molten pulses and casts light, alley rain falls,
// a subway train light-sweeps past. Source-level gates + a mutant proving the
// gate bites; part B probes the live cabinet through __viperPitTest.fx().
{
    const fs = await import('node:fs')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const stageGates = [
        ['molten glow breathes (slow pulse)', /0\.5 \* Math\.sin\(tSec \* 1\.4\)/],
        ['molten cast light (PointLight over the pool)', /new THREE\.PointLight\(0xff6a20/],
        ['alley rain streaks (LineSegments)', /new THREE\.LineSegments\(rGeo/],
        ['rain falls (streak positions advanced)', /rp\.array\[i \* 6 \+ 1\] -= dy/],
        ['subway sweep light (PointLight on the track)', /new THREE\.PointLight\(0xdce8ff/],
        ['sweep crosses the pit with time', /s\.light\.position\.x = -15 \+ k \* 30/],
        ['train windows flash during the pass', /w\.material\.opacity = 0\.75 \+ 0\.25 \* Math\.sin\(Math\.PI \* k\)/],
    ]
    for (const [label, re] of stageGates) ok(re.test(rsrc), `stage-life gate: ${label}`)
    ok(/fx\(\) \{/.test(gsrc) && /stage\(i\) \{ startFight\(i, 'cpu', i\) \}/.test(gsrc), 'stage-life gate: dev hooks expose fx() and jump stages')
    ok(/stageFx\.sweep\.force = performance\.now\(\) \/ 1000/.test(gsrc), 'stage-life gate: sweep can be forced for the probe')
    // mutant: kill the molten pulse — the gate must fail
    const mutR = rsrc.replace('0.5 + 0.5 * Math.sin(tSec * 1.4)', '0.5')
    ok(!/0\.5 \* Math\.sin\(tSec \* 1\.4\)/.test(mutR), 'mutant: dead molten pulse fails the gate (harness bites)')
}

// ---- #1106 stage midground gate ------------------------------------------------
// Each pit has a midground layer beyond the flat backdrop (variety), and the
// props react to the fight: a fighter rushing past, or a forced kick, rocks them.
// Data gate on stages.js, source gates on render.js/index.jsx, a dead-sway
// mutant, and a part B runtime probe through __viperPitTest.fx()/midKick().
{
    const fs = await import('node:fs')
    const { STAGES } = await import(bust('../src/games/ViperPit/stages.js'))
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    ok(STAGES.length >= 3 && STAGES.every((s) => Array.isArray(s.midground) && s.midground.length >= 3),
        'each pit defines a midground layer (>=3 props)')
    const midGates = [
        ['midground pivot groups built from the stage data', /const midItems = \(stage\.midground \|\| \[\]\)\.map\(/],
        ['midground exposed on the fx handle', /mid: midFx/],
        ['breeze (wall-clock sway on each prop)', /Math\.sin\(tSec \* 1\.6 \+ it\.phase\) \* it\.base/],
        ['kick from a fighter rushing past (proximity * |vx|)', /Math\.abs\(f\.vx \|\| 0\) \/ 1\.6/],
        ['live sway tracked for the probe', /md\.maxSway = Math\.max\(md\.maxSway, Math\.abs\(sway\)\)/],
    ]
    for (const [label, re] of midGates) ok(re.test(rsrc), `midground gate: ${label}`)
    ok(/midKick\(\) \{ if \(stageFx && stageFx\.mid\) stageFx\.mid\.force = 1 \}/.test(gsrc), 'midground gate: dev hook can force a kick for the probe')
    ok(/midSway: stageFx\.mid \? \+stageFx\.mid\.maxSway\.toFixed\(4\)/.test(gsrc), 'midground gate: fx() reports the live sway')
    // mutant: kill the sway (breeze + kick) — the gate must fail
    const mutMid = rsrc.replace('Math.sin(tSec * 1.6 + it.phase) * it.base + kick * 0.12 * it.ampl', '0')
    ok(!/Math\.sin\(tSec \* 1\.6 \+ it\.phase\) \* it\.base/.test(mutMid), 'mutant: dead midground sway fails the gate (harness bites)')
}

// ---- #11853 the pit follows the ladder gate ----------------------------------------
// The five-rung climb escalates spatially: every rung its own arena, no two
// rungs share a pit, the boss his own namesake, and the rematch keeps it —
// the arena is a pure function of the rung in the 1P climb. Data gates on
// stages.js/fighters.js/AudioController.js, source gates on the wiring, the
// engine-seed law (the arena never feeds a hash), and two mutants that must
// bite. Part B walks the climb live through __viperPitTest.rung()/fx().
{
    const fs = await import('node:fs')
    const { STAGES, LADDER_ARENAS } = await import(bust('../src/games/ViperPit/stages.js'))
    const { LADDER } = await import(bust('../src/games/ViperPit/fighters.js'))
    const { MUSIC } = await import(bust('../src/utils/AudioController.js'))
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    // data law: one rung, one pit — the gap's own words
    ok(LADDER_ARENAS.length === LADDER.length, `ladder law: one arena per rung (${LADDER_ARENAS.length} arenas, ${LADDER.length} rungs)`)
    ok(new Set(LADDER_ARENAS).size === LADDER_ARENAS.length, 'ladder law: no two rungs share a pit')
    ok(LADDER_ARENAS.every((id) => STAGES.some((s) => s.id === id)), 'ladder law: every rung arena exists in the stage list')
    ok(STAGES.length === LADDER.length, `every rung has a pit of its own (${STAGES.length} pits, ${LADDER.length} rungs)`)
    const boss = STAGES.find((s) => s.id === LADDER_ARENAS[LADDER_ARENAS.length - 1])
    ok(!!boss && boss.id === 'pit' && boss.name === 'THE PIT', 'ladder law: the boss fights in his own namesake arena (THE PIT)')
    // bed law: every pit carries its own ambient bed, same sparse 32-step shape
    ok(STAGES.every((s) => MUSIC[s.bed] && MUSIC[s.bed].lead.length === 32 && MUSIC[s.bed].bass.length === 32 && MUSIC[s.bed].perc.length === 32),
        'ladder law: every pit carries a bed (32-step lead/bass/perc)')
    // wiring gates
    const wireGates = [
        ['the 1P climb reads its arena from the rung', /m === 'cpu' \? ladderArena\(ladderIdx\)/],
        ['the rung map is the exported ladder order', /LADDER_ARENAS\[rung\]/],
        ['the map fails open to the seed arena', /STAGES\.find\(\(s\) => s\.id === id\) \|\| STAGES\[Math\.abs\(rung\) % STAGES\.length\]/],
        ['netplay + local keep the seed arena', /STAGES\[sd % STAGES\.length\]/],
        ['the DEV hook names the stage explicitly', /stage\(i\) \{ startFight\(i, 'cpu', i\) \}/],
        ['the rung hook jumps the climb', /rung\(n\) \{/],
        ['a harness reset restarts the climb', /ladderIdx = 0 \/\/ #11853/],
        ['a new fight never inherits an armed card', /continueAt = 0; continueUntil = 0; continueBeep = -1 \/\/ #11853/],
        ['attract keeps cycling pits by seed', /STAGES\[seedCounter % STAGES\.length\]/],
        ['the engine is seeded by sd alone — the arena never feeds a hash', /createMatch\(\{ seed: sd/],
    ]
    for (const [label, re] of wireGates) ok(re.test(gsrc), `ladder-arena gate: ${label}`)
    // mutants that must bite
    const mutSeed = gsrc.replace("m === 'cpu' ? ladderArena(ladderIdx)", 'STAGES[sd % STAGES.length]')
    ok(!/m === 'cpu' \? ladderArena\(ladderIdx\)/.test(mutSeed), 'mutant: a seed-picked arena in the climb fails the gate (harness bites)')
    const mutShare = LADDER_ARENAS.map((id, i) => (i === 3 ? LADDER_ARENAS[0] : id))
    ok(new Set(mutShare).size !== mutShare.length, 'mutant: two rungs sharing one pit fails the one-rung-one-pit law (harness bites)')
}

// ---- #1106 finisher cinematic gate ------------------------------------------------
// The signature finish sells as a multi-beat sequence: a per-beat camera punch-in,
// a per-beat blow, and the loser scripted through the fighter's beats. Data gate
// (beats on every qcbf), source gates (the cine driver + beat poses), and a mutant.
{
    const fs = await import('node:fs')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const BEAT_KINDS = new Set(['grab', 'stitch', 'strike', 'flip', 'slam', 'blast', 'charge', 'surge', 'flare'])
    ok(ROSTER.every((d) => Array.isArray(d.moves.qcbf.beats) && d.moves.qcbf.beats.length >= 2 && d.moves.qcbf.beats.length <= 3 && d.moves.qcbf.beats.every((k) => BEAT_KINDS.has(k))), 'every finisher has a 2-3 beat signature sequence')
    // #10280 wrapped the punch-in in the fit clamp (Math.max(baseZ, fitZ)) —
    // the old `baseZ - (cine ? cine.zoom` regex went stale here and the gate
    // has been red since; the mutant below was vacuous for the same reason.
    ok(/Math\.max\(baseZ, fitZ\) - \(cine \? cine\.zoom : 0\)/.test(rsrc), 'finisher-cine gate: per-beat camera punch-in')
    ok(/poseFinisherBeat\(rig, cine\.kind, cine\.k\)/.test(rsrc), 'finisher-cine gate: loser scripted through the beats')
    ok(/export function poseFinisherBeat\(/.test(rsrc), 'finisher-cine gate: per-beat victim pose exists')
    ok(/finishCine = \{ beats: \(qcbf && qcbf\.beats\)/.test(gsrc), 'finisher-cine gate: cine starts on the finish event')
    ok(/finishCine\.fired !== i/.test(gsrc), 'finisher-cine gate: per-beat stepping')
    ok(/playSweep\(330, 70, 0\.32, 'sawtooth', 0\.17\)/.test(gsrc), 'finisher-cine gate: final-blow boom')
    ok(/cine\(\) \{/.test(gsrc) && /forceFinish\(\) \{/.test(gsrc), 'finisher-cine gate: dev hooks expose cine() and forceFinish()')
    // mutant: kill the camera punch-in — the gate must fail (the replace target
    // is the SHIPPED line; a stale target made this mutant vacuous since #10280)
    const mutR = rsrc.replace('Math.max(baseZ, fitZ) - (cine ? cine.zoom : 0)', 'Math.max(baseZ, fitZ)')
    ok(mutR !== rsrc && !/Math\.max\(baseZ, fitZ\) - \(cine \? cine\.zoom : 0\)/.test(mutR), 'mutant: dead camera punch-in fails the gate (harness bites)')
}

// ---- #1106 qcb counter gate ------------------------------------------------
// Every fighter has a down-back counter; the engine resolves it AFTER the qcbf
// finisher (so the finisher's d,b prefix isn't stolen) and the CPU throws it at
// close range. Source gates + a dead-resolver mutant + a part B runtime probe.
{
    const fs = await import('node:fs')
    const esrc = fs.readFileSync(path.join(HERE, '../src/engine/fighting.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    ok(/if \(sp\.qcb && matchMotion\(hist, MOTION\.qcb\)\) return fire\('qcb'\)/.test(esrc), 'qcb gate: engine resolves the down-back counter motion')
    ok(/sp\.qcb && f\.def\.moves\.qcb && dist < 2\.2 && m\.rng\(\) < tier \* 0\.22/.test(esrc), 'qcb gate: the CPU throws the counter at close range (#2151 branch beside the #1732 projectile one)')
    ok(/sp\.qcb && f\.def\.moves\.qcb && f\.def\.moves\.qcb\.projectile && dist > 2\.4/.test(esrc), 'qcb gate: the #1732 projectile-at-range branch survives')
    ok(/forceQcb\(\) \{/.test(gsrc), 'qcb gate: dev hook can force the counter for the probe')
    const mutE = esrc.replace("if (sp.qcb && matchMotion(hist, MOTION.qcb)) return fire('qcb')", "if (false) return fire('qcb')")
    ok(!/if \(sp\.qcb && matchMotion\(hist, MOTION\.qcb\)\) return fire\('qcb'\)/.test(mutE), 'mutant: dead qcb resolver fails the gate (harness bites)')
    // #2151 behavioural law: the gate used to be source-only, and the source stayed
    // "looks right" while no CPU ever threw a melee qcb. So prove it at the table:
    // hold the foe in counter range, sweep seeds, every fighter must actually move.
    for (const id of ROSTER.map((d) => d.id)) {
        let sawQcb = false
        for (let seed = 1; seed <= 8 && !sawQcb; seed++) {
            const mm = e.createMatch({ seed, guardButton: true, juggle: true, p1: { ...BY_ID[id], cpu: true }, p2: human('nyx') })
            let g = 0
            while (mm.phase !== 'fight' && g++ < 400) e.step(mm, [P(), P()])
            for (let k = 0; k < 900 && !sawQcb; k++) {
                e.step(mm, [P(), P()])
                if (mm.phase === 'fight') mm.fighters[0].x = mm.fighters[1].x - 1.8
                if (mm.fighters[0].move === 'qcb') sawQcb = true
                let h = 0
                while (mm.phase !== 'fight' && h++ < 400) e.step(mm, [P(), P()])
            }
        }
        ok(sawQcb, `qcb gate #2151: the CPU throws ${BY_ID[id].name}'s counter at close range`)
    }
}

// ---- #1106 guard crush gate ------------------------------------------------
// A guard that absorbs enough blocks CRUSHES: the defender is stunned, takes
// chip, and can't block the punish. Engine gates (drain / crush state / regen)
// + cabinet gates (flag on, hears the event, draws the gauge) + a dead-drain
// mutant. The real mechanic is driven in part A above; part B probes the live
// cabinet through __viperPitTest.forceCrush()/guard().
{
    const fs = await import('node:fs')
    const esrc = fs.readFileSync(path.join(HERE, '../src/engine/fighting.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    ok(/def\.guard = Math\.max\(0, def\.guard - raw\)/.test(esrc), 'crush gate: blocking drains the guard gauge')
    ok(/def\.st = 'crush'; def\.stun = CRUSH_FRAMES/.test(esrc), 'crush gate: an empty guard breaks into a crush stun')
    ok(/case 'crush':/.test(esrc), 'crush gate: the crush stun is a real state')
    ok(/m\.guardCrush && f\.st !== 'blockstun' && f\.st !== 'crush'\) f\.guard = Math\.min\(GUARD_MAX/.test(esrc), 'crush gate: the guard gauge regens while not guarding')
    ok(/guardCrush: true/.test(gsrc), 'crush gate: the cabinet turns guardCrush on')
    ok(/e\.kind === 'crush'/.test(gsrc), 'crush gate: the cabinet hears the guard-break event')
    ok(/f\[i\]\.guard/.test(gsrc), 'crush gate: the HUD draws the guard gauge')
    ok(/forceCrush\(\) \{/.test(gsrc) && /guard\(\) \{ return gs/.test(gsrc), 'crush gate: dev hooks expose guard() and forceCrush()')
    // mutant: kill the drain — the gate must fail
    const mutE = esrc.replace('def.guard = Math.max(0, def.guard - raw)', 'def.guard = def.guard')
    ok(!/def\.guard = Math\.max\(0, def\.guard - raw\)/.test(mutE), 'mutant: dead guard drain fails the gate (harness bites)')
}

// ---- #1106 intro + K.O. quote gate --------------------------------------------------
// Each fighter carries a round intro + a win line + a lose line; the FIGHT call and
// the K.O./match freeze show them. The selectors (introQuotes/koQuotes) are pure in
// fighters.js so the render stays thin. Source-level on the data + the call sites,
// plus a mutant that strips the table so the data gate bites.
{
    const fs = await import('node:fs')
    const fsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/fighters.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    for (const [label, re] of [
        ['pure intro selector (both fighters)', /export function introQuotes\(a, b\)/],
        ['pure K.O. selector (round + match line)', /export function koQuotes\(m, ctx = \{\}\)/],
    ]) ok(re.test(fsrc), `quote gate: ${label}`)
    for (const [label, re] of [
        ['render reads the K.O. quote', /koQuotes\(m, \{ finish: finishJustLanded \}\)/],
        ['render reads the intro quote at FIGHT', /introQuotes\(BY_ID\[p1Char\], BY_ID\[p2Char\]\)/],
        ['K.O. quote is drawn as a card', /quote\.a, W \/ 2, H \* 0\.59/],
        ['per-fighter K.O. blurb sting', /const koSting = \(fid\)/],
    ]) ok(re.test(gsrc), `quote gate: ${label}`)
    ok((fsrc.match(/\bintro: /g) || []).length >= 5, 'quote gate: all five fighters carry an intro line')
    ok((fsrc.match(/\bwin: /g) || []).length >= 5, 'quote gate: all five fighters carry a win line')
    ok((fsrc.match(/\blose: /g) || []).length >= 5, 'quote gate: all five fighters carry a lose line')
    // mutant: strip the quote table — the "5 lines" data gate has nothing left to count
    const mutF = fsrc.replace(/\bintro: /g, 'intro__X: ').replace(/\bwin: /g, 'win__X: ').replace(/\blose: /g, 'lose__X: ')
    ok((mutF.match(/\bintro: /g) || []).length === 0 && (mutF.match(/\bwin: /g) || []).length === 0, 'mutant: stripped quote table empties the data gate (harness bites)')
}

// ---- #2148 outround replies gate ---------------------------------------------------
// The KO card is an exchange, not a caption: a per-character taunt lands on the
// win, the KO'd fighter answers a beat later (round replies are their own table,
// distinct from the match lose line), context judges stamp WHY the round was
// dirty (PERFECT / IN STYLE / CLUTCH), and the match card reads the fight arc
// (without loss vs took the ones that mattered). All choice lives in koQuotes —
// these gates run the selector on REAL matches in plain Node, so a wrong line,
// a stolen accent or a dead judge branch is named, not just absent.
{
    const fs = await import('node:fs')
    const fsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/fighters.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    ok((fsrc.match(/\btaunt: /g) || []).length >= 5, 'outround gate: all five fighters carry a taunt line')
    ok((fsrc.match(/\broundLose: /g) || []).length >= 5, 'outround gate: all five fighters carry a round reply of their own')
    ok((fsrc.match(/\btauntPose: /g) || []).length >= 5, 'outround gate: all five fighters carry a taunt pose')
    ok(new Set(ROSTER.map((d) => d.tauntPose)).size >= 4, 'outround gate: the roster taunts are not one pose')
    const mutT = fsrc.replace(/\btaunt: /g, 'taunt__X: ')
    ok((mutT.match(/\btaunt: /g) || []).length === 0, 'mutant: stripped taunt table empties the taunt data gate (harness bites)')

    const roundKO = (wId, lId) => {
        const m = e.createMatch({ seed: 11, p1: BY_ID[wId], p2: BY_ID[lId] })
        m.phase = 'fight'
        e.forceKO(m, 0)
        return m
    }
    let linesOk = true, replyOk = true, voiceOk = true
    for (let i = 0; i < ROSTER.length; i++) {
        const wd = ROSTER[i], ld = ROSTER[(i + 1) % ROSTER.length]
        const q = koQuotes(roundKO(wd.id, ld.id))
        if (!q || q.a !== `${wd.name} — ${wd.win}` || q.taunt !== wd.taunt || q.sub !== `${ld.name} — ${ld.roundLose}` || q.match) linesOk = false
        if (!q || !q.sub || !q.taunt) replyOk = false
        const expect = Math.round((ld.voice ? ld.voice.base : 240) * 0.66)
        if (!q || q.replyVoice[0] !== expect) voiceOk = false
    }
    ok(linesOk, 'round K.O.: every winner taunts with their own line and the loser replies with their own roundLose')
    ok(replyOk, 'loser sub-lines survive the round-end split (b:null, sub set — the answer rides the sub)')
    ok(voiceOk, 'the reply sting rides the LOSER voice register (0.66 of their base)')
    {
        const jp = (f, dmg, ctx) => koQuotes(((m) => { if (dmg) m.fighters[0].hp -= dmg; return m })(roundKO(f, 'riv')), ctx).judge
        ok(jp('nyx', 0) === 'PERFECT', 'a no-damage round stamps PERFECT')
        ok(jp('nyx', 1) === null, 'the smallest chip erases the PERFECT stamp (the law reads HP, not vibes)')
        ok(jp('nyx', 0, { finish: true }) === 'PERFECT', 'PERFECT outranks IN STYLE (flawless is the bigger call)')
        ok(jp('nyx', 80) === 'CLUTCH', 'a win at <=25 HP stamps CLUTCH')
        ok(jp('nyx', 80, { finish: true }) === 'IN STYLE', 'a finisher that did NOT end flawless stamps IN STYLE')
    }
    {
        const dead = await jpPerfectProbe()
        ok(dead === null, 'mutant: dead PERFECT branch (false ? judge) kills the stamp on a no-damage round (harness bites)')
    }
    function jpPerfectProbe() {
        const mut = fsrc.replace("w.hp >= maxHp ? 'PERFECT'", "false ? 'PERFECT'")
        fs.writeFileSync(path.join(HERE, '../src/games/ViperPit/.fighters-mut-outround.mjs'), mut.replace(/from '\.\.\/\.\.\/engine\/fighting\.js'/g, "from '../../engine/fighting.js'"))
        return import(bust('../src/games/ViperPit/.fighters-mut-outround.mjs')).then((F) => {
            const m = e.createMatch({ seed: 11, p1: BY_ID.nyx, p2: BY_ID.riv })
            m.phase = 'fight'
            e.forceKO(m, 0)
            const q = F.koQuotes(m)
            fs.unlinkSync(path.join(HERE, '../src/games/ViperPit/.fighters-mut-outround.mjs'))
            return q.judge
        })
    }
    {
        const done = (aWins, bWins) => {
            const m = roundKO('nyx', 'krax')
            m.phase = 'done'; m.winner = 0
            m.fighters[0].wins = aWins; m.fighters[1].wins = bWins
            return koQuotes(m)
        }
        const sw = done(2, 0), cb = done(2, 1)
        ok(sw.match && sw.b === 'KRAX — THAT\'LL BE EXTRA' && sw.sub === 'WINS WITHOUT LOSS', 'match card: sweep arc reads WITHOUT LOSS')
        ok(cb.match && cb.sub === 'TOOK THE ONES THAT MATTERED', 'match card: dropping a round flips the arc to ONES THAT MATTERED')
        ok(sw.judge === null && cb.judge === null, 'match-end cards carry the arc, never a round judge')
    }
    const wiring = [
        ['the KO arm passes the finisher flag to the selector', /koQuotes\(m, \{ finish: finishJustLanded \}\)/],
        ['the reply reveals on a timer, not with the taunt', /quoteSubAt != null && performance\.now\(\) >= quoteSubAt/],
        ['the reveal fires the loser-voice sting once', /const \[r0, r1, rwave\] = quote\.replyVoice/],
        ['the judge badge renders', /quote\.judge === 'PERFECT'/],
        ['the judge lifts above the finisher name during the FINISH cinematic', /finishFx > 0 \? H \* 0\.47 : H \* 0\.53/],
        ['the taunt renders in the winner accent', /Number\(quote\.accent \|\| 0x59e0c8\)\.toString\(16\)/],
        ['the outround probe exposes the exchange ordering', /shown: !!\(quoteSubAt != null && performance\.now\(\) >= quoteSubAt\)/],
        ['the outround probe is a dev hook', /outround\(\) \{/],
        ['outround state resets between matches', /koHold = null; koFxRound = 0; quote = null; quoteT = 0; quoteMax = 0; quoteSubAt = null; subFired = false; subFrames = 0; finishJustLanded = false/],
        ['the rig taunt pose reads the fighter table', /def && f\.def\.tauntPose/, rsrc],
        ['the taunt pose blends in over ~10 frames', /ud\.winK = Math\.min\(1, ud\.winK \+ 0\.1\)/, rsrc],
        ['the crowd flare decays every sync frame', /const flareT = stageFx\.flareUntil/, rsrc],
        ['PERFECT flares the crowd for half a second', /q\.judge === 'PERFECT' && stageFx\) stageFx\.flareUntil = performance\.now\(\) \+ 500/],
        ['the verdict slams in with a tint flash', /judgeFlash = \{ s: jsc, a: 0\.16 \* \(1 - jp\) \}/],
        ['the answer slides in with an accent underline', /subFrames\+\+\s+const rp = Math\.min\(1, subFrames \/ 11\)/],
        ['the KO card logs its entrance per render frame', /koProbe\(\) \{ return koLog\.slice\(\) \}/],
        ['the outround probe exposes the slam/flare/slide', /judgeScale: judgeFlash \? \+judgeFlash\.s\.toFixed\(3\) : 1/],
        ['beckon pose exists', /pose === 'beckon'/, rsrc],
        ['flex pose exists', /pose === 'flex'/, rsrc],
        ['point pose exists', /pose === 'point'/, rsrc],
        ['spit pose exists', /pose === 'spit'/, rsrc],
    ]
    for (const gate of wiring) {
        const [label, re, src] = gate
        ok(re.test(src || gsrc), `outround wiring gate: ${label}`)
    }
    const mutReveal = gsrc.replace('quoteSubAt = performance.now() + 520; subFired = false', 'quoteSubAt = performance.now(); subFired = false')
    ok(mutReveal !== gsrc, 'mutant: an instant reveal (no call before response) is a source change the live gate can catch')
    const mutBlend = rsrc.replace('ud.winK = Math.min(1, ud.winK + 0.1)', 'ud.winK = 1')
    ok(mutBlend !== rsrc, 'mutant: an instant taunt pose (winK jumps to 1) is a source change the live blend gate can catch')
}

// ---- #1106 fighter animation-depth gate ---------------------------------------------
// Five fighters must not share one skeleton: each carries its own idle stance
// (lean/bob/guard/legs), hitstun reads direction and height, and walking in
// leans toward the opponent while walking out keeps a tighter shuffle. All of it
// is presentation (rig-side data + poseFighter), so the gate is a data gate on
// fighters.js, source gates on render.js/index.jsx, and three mutants that each
// have to make the gate bite. Part B drives the live cabinet through
// __viperPitTest.pose()/forceHit().
{
    const fs = await import('node:fs')
    const fsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/fighters.js'), 'utf8')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    ok((fsrc.match(/\bstance: \{/g) || []).length >= 5, 'anim gate: all five fighters carry a stance profile')
    ok(new Set(ROSTER.map((d) => JSON.stringify(d.stance))).size === 5, 'anim gate: every idle stance differs from the others')
    const animGates = [
        ['idle pose reads the fighter stance', /const stance = \(f\.def && f\.def\.stance\) \|\| null/],
        ['per-fighter breathing (amplitude + tempo)', /Math\.sin\(tSec \* \(stance \? stance\.bobHz : 2\.2\)\) \* \(stance \? stance\.bobAmp : 0\.015\)/],
        ['a low hit buckles the knees', /hint && hint\.low/],
        ['an overhead snaps the head back', /hint && hint\.high/],
        ['a hit from behind pitches forward (push sign vs facing)', /\(f\.vx \|\| 0\) \* f\.facing > 0\.001/],
        ['walk-in leans toward, walk-out leans off', /q\.lean \+= forward \? 0\.12 : -0\.1/],
        ['walk-out shuffle is shorter than walk-in', /g\.stride \* \(forward \? 1 : 0\.7\)/],
        ['the hint clears when the stun ends', /rig\.hitHint && f\.st !== 'hitstun'/],
        ['the victim height hint lands on the rig', /victim\.hitHint = \{ low: !!\(mdef && mdef\.low\), high: !!\(mdef && mdef\.overhead\) \}/],
    ]
    for (const [label, re] of animGates) ok(re.test(rsrc) || re.test(gsrc), `anim gate: ${label}`)
    ok(/pose\(i\) \{/.test(gsrc) && /forceHit\(i, kind\) \{/.test(gsrc), 'anim gate: dev hooks expose pose() and forceHit()')
    const mutS = rsrc.replace('const stance = (f.def && f.def.stance) || null', 'const stance = null')
    ok(!/const stance = \(f\.def && f\.def\.stance\)/.test(mutS), 'mutant: stance dropped from the pose fails the gate (harness bites)')
    const mutD = rsrc.replace('const back = (f.vx || 0) * f.facing > 0.001', 'const back = false')
    ok(!/\(f\.vx \|\| 0\) \* f\.facing > 0\.001/.test(mutD), 'mutant: direction-blind hitstun fails the gate (harness bites)')
    const mutW = rsrc.replace('q.lean += forward ? 0.12 : -0.1', '')
    ok(!/q\.lean \+= forward \? 0\.12 : -0\.1/.test(mutW), 'mutant: dead walk lean fails the gate (harness bites)')
}

// ---- #1106 walk-gait gate -----------------------------------------------------------
// Walking is not one shared shuffle: each fighter carries a gait profile
// (tempo/stride/bob/armSwing/toe), the cycle alternates the legs, the hips bob
// once per step, the swinging foot lifts at the toe, and the arms counter-swing
// around the fighter's own guard geometry instead of a generic tuck. All of it
// is presentation (fighters.js data + render.js walk branch), so the gate is a
// data gate + source gates + three mutants that must bite. Part B drives the live
// cabinet through __viperPitTest.pose() while a real ArrowRight hold walks.
{
    const fs = await import('node:fs')
    const fsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/fighters.js'), 'utf8')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    ok((fsrc.match(/\bgait: \{/g) || []).length >= 5, 'gait gate: all five fighters carry a gait profile')
    ok(new Set(ROSTER.map((d) => JSON.stringify(d.gait))).size === 5, 'gait gate: every gait differs from the others')
    ok(ROSTER.every((d) => d.gait && d.gait.tempo > 0 && d.gait.stride > 0 && d.gait.bob > 0 && d.gait.armSwing > 0 && d.gait.toe >= 0), 'gait gate: every profile is complete and sane')
    const gaitGates = [
        ['walk pose reads the fighter gait (with a sane default)', /const g = \(f\.def && f\.def\.gait\) \|\| \{/],
        ['stride tempo is per-fighter; walk-out steps slower', /g\.tempo \* \(forward \? 1 : 0\.82\)/],
        ['hips bob once per step (lift on the pass)', /q\.hipY \+= g\.bob \* \(1 - Math\.abs\(sw\)\)/],
        ['the swinging foot lifts at the toe', /Math\.max\(0, sw\) \* g\.toe/],
        ['the trail knee bends as the planted leg takes weight', /-0\.2 - Math\.max\(0, -sw\) \* 0\.34/],
        ['arms counter-swing around the fighter\'s own guard geometry', /const baseArms = stance \? stance\.arms :/],
        ['the counter-swing scales by gait (and tightens walking out)', /g\.armSwing \* \(forward \? 1 : 0\.6\)/],
    ]
    for (const [label, re] of gaitGates) ok(re.test(rsrc), `gait gate: ${label}`)
    ok(/legR: \+rig\.legR\.hip\.rotation\.x/.test(gsrc) && /legL: \+rig\.legL\.hip\.rotation\.x/.test(gsrc), 'gait gate: pose() reports the hip joints for the live probe')
    const mutG = rsrc.replace('const g = (f.def && f.def.gait) || {', 'const g = {')
    ok(!/\(f\.def && f\.def\.gait\)/.test(mutG), 'mutant: gait dropped from the walk pose fails the gate (harness bites)')
    const mutB = rsrc.replace('q.hipY += g.bob * (1 - Math.abs(sw)) * (forward ? 1 : 0.7)', '')
    ok(!/q\.hipY \+= g\.bob/.test(mutB), 'mutant: dead walk bob fails the gate (harness bites)')
    const mutA = rsrc.replace('const baseArms = stance ? stance.arms :', 'const baseArms =')
    ok(!/stance \? stance\.arms :/.test(mutA), 'mutant: generic walk arms fail the guard-geometry gate (harness bites)')
}

// ---- #1106 walk-gait determinism (Part A, plain Node) ------------------------------
// poseFighter is pure math over a rig, so the gait itself is pinned here without
// a browser: sweep wall-clock time while a fighter walks and the cycle must
// alternate legs, bob the hips once per step, lumber wide for KRAX, take quick
// short steps for NYX, and shuffle shorter walking out than in.
{
    // #9253 regression shield: buildFighter now bakes a contact-shadow blob
    // through document.createElement('canvas'), which plain Node has none of —
    // the gait leg stubs the two 2D calls blobTex makes so the rig math stays
    // pinnable without a browser (poseFighter itself touches no DOM).
    if (typeof globalThis.document === 'undefined') {
        globalThis.document = {
            createElement: () => ({
                width: 0, height: 0,
                getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
            }),
        }
    }
    const { buildFighter, poseFighter } = await import(bust('../src/games/ViperPit/render.js'))
    const walkSig = (id, forward) => {
        const rig = buildFighter(BY_ID[id])
        const f = { st: 'idle', move: null, sf: 0, x: 0, y: 0, def: BY_ID[id], vx: (forward ? 0.088 : -0.068) * (BY_ID[id].walkMul || 1), facing: 1 }
        const s = []
        for (let t = 0; t <= 1680; t += 30) {
            poseFighter(rig, f, t / 1000)
            s.push({ legR: rig.legR.hip.rotation.x, legL: rig.legL.hip.rotation.x, hipY: rig.body.position.y, armR: rig.armR.sh.rotation.x })
        }
        return s
    }
    const rg = (s, k) => Math.max(...s.map((p) => p[k])) - Math.min(...s.map((p) => p[k]))
    const fl = (s) => { let f = 0, prev = 0; for (const p of s) { const d = Math.sign(p.legR - p.legL); if (prev !== 0 && d !== 0 && d !== prev) f++; if (d !== 0) prev = d } return f }
    const kF = walkSig('krax', true), kB = walkSig('krax', false), nF = walkSig('nyx', true), vF = walkSig('vess', true)
    ok(fl(kF) >= 3, `KRAX's walk alternates legs (${fl(kF)} phase flips over 1.7s)`)
    ok(fl(nF) >= 4, `NYX's quicker tempo alternates more often (${fl(nF)} flips)`)
    ok(fl(nF) > fl(kF), `NYX steps faster than KRAX walks (${fl(nF)} vs ${fl(kF)} flips)`)
    ok(rg(kF, 'legR') > 1.3 && rg(nF, 'legR') < rg(kF, 'legR') - 0.15,
        `KRAX lumbers with a longer stride than NYX (${rg(kF, 'legR').toFixed(3)} vs ${rg(nF, 'legR').toFixed(3)})`)
    ok(rg(kB, 'legR') < rg(kF, 'legR') * 0.92 && rg(kB, 'legR') > 0.6,
        `walking out is a shorter shuffle (${rg(kB, 'legR').toFixed(3)} vs ${rg(kF, 'legR').toFixed(3)})`)
    ok(rg(kF, 'hipY') > 0.02 && rg(vF, 'hipY') > rg(nF, 'hipY') + 0.01,
        `the stride bobs the hips, hardest on bouncy VESS (${rg(vF, 'hipY').toFixed(3)} vs ${rg(nF, 'hipY').toFixed(3)})`)
    ok(Math.abs(nF[0].armR - BY_ID.nyx.stance.arms[0].sh) < 0.001 && Math.abs(kF[0].armR - BY_ID.krax.stance.arms[0].sh) < 0.001,
        'at step-over the walk arms sit on the stance guard geometry, not a generic tuck')
    ok(Math.abs(rg(vF, 'armR') / 2 - BY_ID.vess.gait.armSwing) < 0.02 && Math.abs(rg(nF, 'armR') / 2 - BY_ID.nyx.gait.armSwing) < 0.02,
        `walk arms counter-swing scaled by gait (${(rg(vF, 'armR') / 2).toFixed(2)}/${(rg(nF, 'armR') / 2).toFixed(2)})`)
}

// ---- #1298 facing-yaw gate (Part A, plain Node) -------------------------------------
// Field report (Safari, build 4925114): "people face backwards and controls might
// be swapped". The engine spec is +x = right, facing 1 = facing right (fighting.js
// line 20); rigs are built facing +z (jaw/lapel/necklace/toes at +z, hood at −z);
// the fight camera sits on the +z side, so screen-right is world +x. A fighter
// facing right must therefore yaw local +z onto world +x: sin(rigYaw(1)) = +1.
// ViperPit shipped the mirrored sign since e39ea51 — both fighters rendered 180°
// out, moonwalking toward the foe they had their backs to (one line, both
// complaints: the walk direction was right, the faces pointed backwards). The yaw
// is exported as rigYaw so this gate checks algebra, not just source text.
// Mutant: legacy = the shipped sign → gate bites.
{
    const fs = await import('node:fs')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const esrc = fs.readFileSync(path.join(HERE, '../src/engine/fighting.js'), 'utf8')
    const esm = await import(bust('../src/games/ViperPit/render.js'))
    ok(/jaw\.position\.set\(0, 0\.0, 0\.08\)/.test(rsrc) && /lapel\.position\.set\(0, 0\.3 \* H, 0\.24 \* B\)/.test(rsrc) && /hood\.position\.set\(0, 0\.13, -0\.05\)/.test(rsrc),
        'facing gate: the rig is built facing +z (front features at +z, hood behind)')
    ok(/cam\.position\.z = Math\.max\(5\.5/.test(rsrc), 'facing gate: the fight camera sits on the +z side (screen-right = world +x)')
    ok(/1 = facing right/.test(esrc), 'facing gate: the engine spec pins facing 1 = right (+x)')
    ok(!/facing === 1 \? -Math\.PI \/ 2/.test(rsrc), 'facing gate: no mirrored yaw sign left in render.js (the #1298 bug)')
    ok(typeof esm.rigYaw === 'function', 'facing gate: render.js exports rigYaw(facing)')
    if (typeof esm.rigYaw === 'function') {
        const noseX = (facing) => Math.sin(esm.rigYaw(facing))
        ok(noseX(1) > 0.99 && Math.abs(Math.cos(esm.rigYaw(1))) < 0.02 && noseX(-1) < -0.99,
            `facing gate: facing right points the nose screen-right (${noseX(1).toFixed(2)} / ${noseX(-1).toFixed(2)})`)
        const legacy = (facing) => (facing === 1 ? -Math.PI / 2 : Math.PI / 2)
        ok(!(Math.sin(legacy(1)) > 0.99), 'mutant: the shipped-until-#1298 sign puts the nose screen-left — gate bites (harness proves)')
    }
    ok(/rig\.root\.rotation\.y = rigYaw\(f\.facing\)/.test(rsrc), 'facing gate: the sync loop yaws every rig through rigYaw')
}

// ---- #1106 HUD juice gate -----------------------------------------------------------
// Chips must be visible and K.O.s staged like the original: the health bar
// flashes on every hit, the K.O. freeze drops letterbox bars, steps the world
// at half speed, holds a camera punch-in and raises a winner card (name +
// tag). Presentation only (index.jsx draw/loop — no engine change), so the
// gates are source-level with two mutants that must bite. Part B drives the
// live cabinet through __viperPitTest.koFx()/chips() and measures the slow-mo
// as a real tick-rate drop across the freeze.
{
    const fs = await import('node:fs')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const juiceGates = [
        ['every hit arms the chip flash', /chipFx\[e\.by\] = 20/],
        ['the chip flash drains every frame', /if \(chipFx\[i\] > 0\) \{\s*chipFx\[i\]--/],
        ['the K.O. opens a letterbox hold naming the winner', /koHold = \{ startedAt: performance\.now\(\), name: wf\.def\.name, tag: wf\.def\.tag/],
        ['the KO freeze steps at half speed', /if \(slow && \(slowFlip = !slowFlip\)\) acc = Math\.min\(acc, SIM_MS - 0\.5\)/],
        ['the hold camera punches in over the freeze', /cine = \{ side: -1, kind: null, k: 0, zoom: 0\.8 \*/],
        ['the letterbox bars slide in and back out', /const slide = Math\.max\(0, Math\.min\(1, el \/ 160, \(KO_HOLD_MS - el\) \/ 160\)\)/],
        ['the round-win card prints name + tag', /WINS ROUND \$\{koHold\.round\}/],
        ['the hold clears when the freeze ends or a new round starts', /gs\.phase !== 'ko' && gs\.phase !== 'done'/],
        ['the juice resets between matches', /chipFx = \[0, 0\]; shimmerFx = \[0, 0\]; shatterFx = \[0, 0\]; koHold = null; koFxRound = 0/],
        ['the K.O. dedupe resets with each new match (round-1 K.O. fires)', /koHold = null; koFxRound = 0/],
    ]
    for (const [label, re] of juiceGates) ok(re.test(gsrc), `HUD juice gate: ${label}`)
    ok(/koFx\(\) \{/.test(gsrc) && /chips\(\) \{/.test(gsrc), 'HUD juice gate: dev hooks expose koFx() and chips()')
    const mutSlow = gsrc.replace('if (slow && (slowFlip = !slowFlip)) acc = Math.min(acc, SIM_MS - 0.5)', '')
    ok(!/slowFlip = !slowFlip/.test(mutSlow), 'mutant: dead KO slow-mo fails the gate (harness bites)')
    const mutChip = gsrc.replace('chipFx[e.by] = 20', '')
    ok(!/chipFx\[e\.by\] = 20/.test(mutChip), 'mutant: stripped chip flash fails the gate (harness bites)')
}

// ---- #1106 guard-feedback fx gate ---------------------------------------------------
// A blocked hit must SHIMMER (arc in front of the defender + cyan sweep over the
// guard gauge) and a broken guard must SHATTER (white-hot gauge flash + crack
// ticks + teal ring + shards flying off the fighter). Pure curves are pinned in
// plain Node; the wiring is source-level; Part B drives the live cabinet through
// __viperPitTest.forceBlock()/forceCrush()/blockFx()/breakFx()/shieldFx() and
// pixel-audits the gauge strip.
{
    const fs = await import('node:fs')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const { guardShimmer, guardShatter, SHIMMER_FRAMES, SHATTER_FRAMES } = await import(bust('../src/games/ViperPit/render.js'))
    const ks = [1, 0.75, 0.5, 0.25, 0]
    const sm = ks.map(guardShimmer)
    ok(sm[0].a < 0.05 && sm[4].a < 0.05 && sm[2].a > 0.5,
        `guard-fx: the shimmer ramps up and fades out (alpha ${sm.map((s) => s.a.toFixed(2)).join('→')})`)
    ok(sm.every((s, i) => i === 0 || s.r > sm[i - 1].r),
        `guard-fx: the shimmer arc expands as it fades (${sm[0].r.toFixed(2)}→${sm[4].r.toFixed(2)})`)
    ok(sm[0].sweep === 0 && Math.abs(sm[4].sweep - 1) < 1e-9 && sm.every((s, i) => i === 0 || s.sweep > sm[i - 1].sweep),
        'guard-fx: the gauge shimmer sweep travels the full strip')
    const st = ks.map(guardShatter)
    ok(st[0].a > 0.9 && st[4].a < 0.05,
        `guard-fx: the break flash starts hot and cools off (alpha ${st.map((s) => s.a.toFixed(2)).join('→')})`)
    ok(st.every((s, i) => i === 0 || (s.spread > st[i - 1].spread && s.ring > st[i - 1].ring)),
        `guard-fx: shards fly and the ring opens while the flash cools (${st[0].spread.toFixed(2)}→${st[4].spread.toFixed(2)})`)
    ok(st.every((s) => s.ticks === 8 && s.a >= 0 && s.a <= 1 && s.ring > 0.4 && s.ring < 3),
        'guard-fx: shatter output stays sane for every k')
    ok(SHIMMER_FRAMES === 18 && SHATTER_FRAMES === 26, `guard-fx: the break outlasts the shimmer (${SHIMMER_FRAMES}/${SHATTER_FRAMES} frames)`)
    const fxGates = [
        ['a blocked hit arms the defender shimmer', /shimmerFx\[e\.by\] = SHIMMER_FRAMES/],
        ['the shimmer arc sits in front of the defender, facing the attacker', /scene\.shield\(dfr\.x, atk\.x >= dfr\.x \? 1 : -1, 0x9ad8ff\)/],
        ['a crushed guard arms the break flash', /shatterFx\[e\.by\] = SHATTER_FRAMES/],
        ['the shatter burst fires at the defender', /scene\.shatter\(m\.fighters\[e\.by\]\.x, 1\.35\)/],
        ['the gauge shimmers while a block lands', /guardShimmer\(shimmerFx\[i\] \/ SHIMMER_FRAMES\)/],
        ['the gauge flashes white-hot on the break', /guardShatter\(shatterFx\[i\] \/ SHATTER_FRAMES\)/],
        ['the shimmer drains every frame', /if \(shimmerFx\[i\] > 0\) \{\s*shimmerFx\[i\]--/],
        ['the break flash drains every frame', /if \(shatterFx\[i\] > 0\) \{\s*shatterFx\[i\]--/],
        ['guard fx reset between matches', /chipFx = \[0, 0\]; shimmerFx = \[0, 0\]; shatterFx = \[0, 0\]; koHold = null/],
        ['dev hooks drive the live fx', /forceBlock\(i\) \{[\s\S]*blockFx\(\) \{ return shimmerFx\.map/,],
        ['dev hooks read the GL fx pool', /shieldFx\(\) \{ return scene \? scene\.fxCount\(\)/],
    ]
    for (const [label, re] of fxGates) ok(re.test(gsrc), `guard-fx gate: ${label}`)
    ok(gsrc.includes('shatterFx[1] = SHATTER_FRAMES'), 'guard-fx gate: forceCrush arms the break flash too')
    const rGates = [
        ['shield is an additive arc mesh', /new THREE\.TorusGeometry\(0\.55, 0\.05, 6, 22, Math\.PI \* 1\.25\)/],
        ['break ring mesh', /new THREE\.TorusGeometry\(0\.5, 0\.035, 6, 24\)/],
        ['shard meshes for the burst', /new THREE\.BoxGeometry\(0\.18, 0\.05, 0\.02\)/],
        ['the burst is teal additive light', /color: 0x39d8c8, transparent: true, opacity: 0, blending: THREE\.AdditiveBlending/],
        ['sync animates the shimmer', /guardShimmer\(s\.t \/ SHIMMER_FRAMES\)/],
        ['sync animates the burst', /guardShatter\(s\.t \/ SHATTER_FRAMES\)/],
        ['shards fly outward per frame', /sh\.mesh\.position\.set\(s\.x \+ sh\.ux \* g\.spread/],
        ['shimmer meshes recycle', /shieldFx\.splice\(i, 1\)/],
        ['burst meshes recycle', /shatterFx\.splice\(i, 1\)/],
    ]
    for (const [label, re] of rGates) ok(re.test(rsrc), `guard-fx gate: ${label}`)
    const mutShim = gsrc.replace('shimmerFx[e.by] = SHIMMER_FRAMES', '')
    ok(!/shimmerFx\[e\.by\] = SHIMMER_FRAMES/.test(mutShim), 'mutant: stripped block shimmer fails the gate (harness bites)')
    const mutBrk = gsrc.replace('shatterFx[e.by] = SHATTER_FRAMES', '')
    ok(!/shatterFx\[e\.by\] = SHATTER_FRAMES/.test(mutBrk), 'mutant: stripped break flash fails the gate (harness bites)')
    const MUT = path.join(HERE, '../src/games/ViperPit/.render-mut-guardfx.mjs')
    try {
        plantNew(MUT, rsrc.replace('spread: p * 1.7', 'spread: 0').replace('Math.sin(Math.PI * p) * 0.85', '0'))
        const mm = await import(bust('../src/games/ViperPit/.render-mut-guardfx.mjs'))
        const mSpread = [1, 0.75, 0.5, 0.25, 0].map(mm.guardShatter)
        const mShim = [1, 0.75, 0.5, 0.25, 0].map(mm.guardShimmer)
        ok(!(mSpread.every((s, i) => i === 0 || s.spread > mSpread[i - 1].spread)), 'mutant: frozen shard spread fails the fly-apart pin (harness bites)')
        ok(!(mShim[2].a > 0.5), 'mutant: dead shimmer alpha fails the ramp pin (harness bites)')
    } finally { pull(MUT) }
}

// ---- #1106 select-screen gate -----------------------------------------------------
// Picking a fighter must feel like the arcade: each card shows the fighter's OWN
// rig posed in their idle stance (a mini GL render composited onto the HUD),
// hovering blips their voice register, and the pick prints their intro line and
// carries it through the pre-fight intro. Data gate on fighters.js (voice
// registers + the pure note selector), source gates on render.js/index.jsx, and
// three mutants that must bite. Part B drives the live select screen through
// __viperPitTest.selectInfo()/hover() and a real arrow-hold + Space pick.
{
    const fs = await import('node:fs')
    const fsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/fighters.js'), 'utf8')
    const rsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/render.js'), 'utf8')
    const gsrc = fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    ok((fsrc.match(/\bvoice: \{/g) || []).length >= 5, 'select gate: all five fighters carry a voice register')
    ok(new Set(ROSTER.map((d) => JSON.stringify(d.voice))).size === 5, 'select gate: every voice register differs')
    ok(ROSTER.every((d) => d.voice && d.voice.base > 60 && d.voice.base < 1000 && ['sine', 'square', 'sawtooth', 'triangle'].includes(d.voice.wave)),
        'select gate: every register is a sane pitch + waveform')
    ok(/export function voiceNotes\(def\)/.test(fsrc), 'select gate: pure voice-note selector exists')
    ok(ROSTER.every((d) => { const n = voiceNotes(d); return n.length === 3 && n.every((x) => x > 40 && x < 4000) }),
        'select gate: voiceNotes returns three sane notes per fighter')
    const vN = ['nyx', 'cinder', 'vess', 'riv', 'krax'].map((id) => voiceNotes(BY_ID[id])[0])
    ok(new Set(vN).size === 5, `select gate: hover-note pitches differ per fighter (${vN.join('/')})`)
    const portGates = [
        ['portrait mini-renderer captures frames for the HUD', /preserveDrawingBuffer: true/],
        ['#2172 poseCard holds each fighter in their own select pose', /export function poseCard\(rig, def, tSec\)/],
        ['#2172 the portrait renderer poses cards with poseCard', /poseCard\(rig, def, 0\.25\)/],
        ['#2172 card yaw comes from the fighter\'s own card pose', /rig\.root\.rotation\.y = c\.yaw/],
        ['pit-teal rim light on the portrait', /new THREE\.DirectionalLight\(0x59e0c8, 1\.6\)/],
        ['card-aspect canvas so the HUD never stretches it', /canvas\.height = Math\.round\(w \* 0\.78\)/],
        ['full-body framing: the fit backs the lens off the posed silhouette', /cam\.position\.set\(0, mid\.y \+ size\.y \* 0\.06, Math\.max\(fitV, fitH\) \/ 0\.86\)/],
        ['#2172 framing derives from the body, not a per-fighter constant', /const fitV = size\.y \/ 2 \/ Math\.tan\(FOV_V \/ 2\)/],
        ['#2172 the horizontal fit is computed too (yaw widening counts)', /const fitH = size\.x \/ 2 \/ Math\.tan\(FOV_H \/ 2\)/],
    ]
    for (const [label, re] of portGates) ok(re.test(rsrc), `select gate: ${label}`)
    ok((fsrc.match(/\bcard: \{/g) || []).length >= 5, 'select gate: every fighter carries a card pose (#2172)')
    ok(ROSTER.every((d) => d.card && d.card.yaw > 0 && d.card.yaw < 1.2 && Array.isArray(d.card.arms) && d.card.arms.length === 2 && Array.isArray(d.card.legs) && d.card.legs.length === 2),
        'select gate: every card pose is a sane yaw + two arms + two legs (#2172)')
    ok(!/c\.camZ/.test(rsrc),
        'select gate: framing is computed, so no per-fighter camZ crept back in (#2172)')
    ok(new Set(ROSTER.map((d) => JSON.stringify(d.card))).size === 5, 'select gate: all five card poses differ (#2172)')
    ok(new Set(ROSTER.map((d) => d.card.yaw)).size === 5, 'select gate: card yaws are five distinct angles (#2172)')
    const mutC = rsrc.replace('Math.max(fitV, fitH) / 0.86', 'Math.max(fitV, fitH) / 2.4')
    ok(!/Math\.max\(fitV, fitH\) \/ 0\.86/.test(mutC), 'mutant: portrait camera pushed too close fails the framing gate (harness bites)')
    ok(/out\.getContext\('2d'\)\.drawImage\(canvas, 0, 0\)/.test(rsrc),
        'select gate: each portrait is frozen into its OWN canvas (#2172 — one shared canvas made five identical cards)')
    const mutS = rsrc.replace("            const out = document.createElement('canvas')\n            out.width = canvas.width\n            out.height = canvas.height\n            out.getContext('2d').drawImage(canvas, 0, 0)\n            return out", '            return canvas')
    ok(!/out\.getContext\('2d'\)\.drawImage\(canvas, 0, 0\)/.test(mutS), 'mutant: portraits sharing one live canvas fails the snapshot gate (harness bites)')
    const mutK = fsrc.replace(/\bcard: \{/g, 'card__X: {')
    ok((mutK.match(/\bcard: \{/g) || []).length === 0, 'mutant: stripped card poses empty the pose-data gate (harness bites)')
    const cabGates = [
        ['select screen builds the portraits once', /const ensurePortraits = \(\) => \{\s*if \(portraits\) return portraits/],
        ['card body composites the captured rig portrait', /hctx\.drawImage\(pt, x \+ tw \* 0\.5 - pw \/ 2/],
        ['#2172 the hovered tile pops on its zoom', /const zc = 1 \+ 0\.16 \* z/],
        ['#2172 the portrait grows with the tile', /const ps = \(0\.92 \+ 0\.12 \* z\)/],
        ['#2172 the spill prove-fail flag is wired into the portrait scale', /globalThis\.__VIPER_SPILL__ \? 1\.3 : 1/],
        ['#2172 zoom eases toward the cursor every frame', /cardZoom\[i\] \+= \(target - cardZoom\[i\]\) \* 0\.22/],
        ['#2172 the hovered card draws last so its zoom rides on top', /ROSTER\.forEach\(\(rd, i\) => \{ if \(i !== cursor\) drawCard\(rd, i\) \}\)\s*drawCard\(ROSTER\[cursor\], cursor\)/],
        ['#2172 tapping another card walks the cursor there', /if \(hit >= 0 && hit !== cursor\) hoverSelect\(hit - cursor\)/],
        ['#2172 the zoom resets when select closes', /scr !== 'select' && cardZoom\.some\(\(v\) => v !== 0\)\) cardZoom\.fill\(0\)/],
        ['#2482 the hovered card glows in its own palette accent', /shadowColor = cardRim\(true, rd\)/],
        ['hovering blips the hovered fighter voice', /const hoverSelect = \(d\) => \{\s*cursor = \(cursor \+ d \+ ROSTER\.length\) % ROSTER\.length\s*hoverBlip\(ROSTER\[cursor\]\)/],
        ['the arrow keys drive the hover blip', /hoverSelect\(-1\)[\s\S]*hoverSelect\(1\)/],
        ['the hovered intro blurb prints under the grid', /`"\$\{ROSTER\[cursor\]\.intro\}"`/],
        ['the pick prints the chosen fighter intro line', /pickLine = \{ text: `\$\{c\.name\} — \$\{c\.intro\}`, t: 150 \}/],
        ['the pick gets its own sting of the register', /const pickSting = \(def\) =>/],
        ['the intro line carries through the pre-fight intro', /pickLine && pickLine\.t > 0 && gs\.phase === 'intro'/],
        ['portraits fall back to colour blocks without WebGL', /catch \{ portraits = null \}/],
        ['all five cards fit the screen', /const cw = Math\.min\(H \* 0\.5, \(W \* 0\.94\) \/ \(total \* 1\.06\)\)/],
        ['card rects recorded at draw time for the probe', /cardRects\[i\] = \{ id: rd\.id, x, y, w: tw, h: th, textBand: Math\.max\(28, H \* 0\.055\) \* zc \+ 6 \}/],
        ['#2172 names move under the tile so they never cross the fighter', /hctx\.fillText\(rd\.name, x \+ tw \/ 2, y \+ th \+ Math\.max\(14, H \* 0\.03\) \* zc\)/],
        ['#2172 a tap on the name band still hovers the card', /py <= r\.y \+ r\.h \+ \(r\.textBand \|\| 0\)/],
        ['dev hook reports the card rects', /cardRects\(\) \{ return cardRects\.slice\(\) \}/],
        ['#2172 dev hooks expose the zoom + head centroid', /zoom: cardZoom\[cursor\] \|\| 0[\s\S]*zoomOf\(i\)[\s\S]*cx: head \? Math\.round\(hx \/ head\) : -1/],
    ]
    for (const [label, re] of cabGates) ok(re.test(gsrc), `select gate: ${label}`)
    ok(/selectInfo\(\) \{/.test(gsrc) && /hover\(d\) \{ hoverSelect\(d \| 0\) \}/.test(gsrc) && /pick\(\) \{ atSelect\(\) \}/.test(gsrc),
        'select gate: dev hooks expose selectInfo/hover/pick')
    const mutP = gsrc.replace('hctx.drawImage(pt, x + tw * 0.5 - pw / 2, y + th * 0.5 - ph / 2 - ch * 0.02 * z, pw, ph)', '')
    ok(!/hctx\.drawImage\(pt/.test(mutP), 'mutant: portraits dropped from the cards fails the gate (harness bites)')
    const mutZ = gsrc.replace('const zc = 1 + 0.16 * z', 'const zc = 1')
    ok(!/const zc = 1 \+ 0\.16 \* z/.test(mutZ), 'mutant: flattened hover zoom fails the zoom gate (harness bites)')
    // #2172 containment invariant: portrait growth (ps) must stay UNDER tile
    // growth (zc) or the figure walks out of its card — the head-through-the-
    // frame bug the select screenshots caught. Read the coefficients live.
    {
        const zcK = +(gsrc.match(/const zc = 1 \+ ([\d.]+) \* z/)?.[1] || 0)
        const psK = +(gsrc.match(/const ps = \(?[\d.]+ \+ ([\d.]+) \* z/)?.[1] || 0)
        ok(zcK > 0 && psK > 0 && psK < zcK, `select gate: portrait growth stays inside the tile growth (${psK} < ${zcK}) (#2172 containment)`)
        const mutC = gsrc.replace('const ps = (0.92 + 0.12 * z) * (globalThis.__VIPER_SPILL__ ? 1.3 : 1)', 'const ps = (0.92 + 0.30 * z) * (globalThis.__VIPER_SPILL__ ? 1.3 : 1)')
        ok(mutC !== gsrc, 'select gate: the containment mutant has a literal to bite (ps line not silently renamed)')
        const psC = +(mutC.match(/const ps = \(?[\d.]+ \+ ([\d.]+) \* z/)?.[1] || 0)
        ok(!(psC > 0 && psC < zcK), `mutant: a portrait that outgrows its card (${psC}) fails the containment gate (harness bites)`)
    }
    const mutT = gsrc.replace('drawCard(ROSTER[cursor], cursor)', '')
    ok(!/drawCard\(ROSTER\[cursor\], cursor\)/.test(mutT), 'mutant: hovered card buried under its neighbours fails the raise gate (harness bites)')
    const mutH = gsrc.replace('hoverBlip(ROSTER[cursor])', '')
    ok(!/hoverBlip\(ROSTER\[cursor\]\)/.test(mutH), 'mutant: silent hover fails the gate (harness bites)')
    const mutV = fsrc.replace(/\bvoice: \{/g, 'voice__X: {')
    ok((mutV.match(/\bvoice: \{/g) || []).length === 0, 'mutant: stripped voice registers empty the data gate (harness bites)')
    const mutL = gsrc.replace('const cw = Math.min(H * 0.5, (W * 0.94) / (total * 1.06))', 'const cw = Math.min(W * 0.3, H * 0.5)')
    ok(!/const cw = Math\.min\(H \* 0\.5, \(W \* 0\.94\)/.test(mutL), 'mutant: overflowing card grid fails the fit gate (harness bites)')
}

// ---- Part A2: the online select-start gate (#2476) --------------------------------
// The wire carries the guest's pick on its own 'pick' message; the host is the
// launch authority. A FIGHT press that precedes the guest's pick must DEFER the
// start, and the late pick must fire it with the guest's real choice — never a
// seeded placeholder standing in for the challenger (the #1761 law, ported).
console.log('part A2: online select gate (netselect.js)')
{
    const { createHostSelect } = await import(bust('../src/games/ViperPit/netselect.js'))
    const s1 = createHostSelect()
    const c1 = s1.commit('riv')
    ok(c1.start === null && c1.waiting === true, 'a FIGHT press before the guest pick DEFERS the start (waiting)')
    const g1 = s1.onPick('nyx')
    ok(g1.start && g1.start.hostChar === 'riv' && g1.start.guestChar === 'nyx',
        'the late pick launches with the guest REAL choice (nyx), not a placeholder')

    const s2 = createHostSelect()
    s2.onPick('vex')
    const c2 = s2.commit('riv')
    ok(c2.start && c2.start.hostChar === 'riv' && c2.start.guestChar === 'vex' && c2.waiting === false,
        'a pick that lands before the host commits launches immediately with it')

    const s2b = createHostSelect()
    s2b.onPick('vex')
    s2b.onPick('krax')
    const c2b = s2b.commit('riv')
    ok(c2b.start && c2b.start.guestChar === 'krax', 'a pre-commit re-pick updates the choice (krax wins)')

    const s3 = createHostSelect()
    s3.onPick('vex')
    s3.commit('riv')
    ok(s3.onPick('brakk').start === null && s3.commit('riv').start === null,
        'after the launch neither a re-pick nor a second FIGHT can relaunch the match')

    const s4 = createHostSelect()
    s4.commit('riv')
    ok(s4.waiting === true, 'gate is waiting while the challenger owes a pick')
    s4.reset()
    ok(s4.waiting === false && s4.state.guestChar === null && s4.commit('riv').waiting === true,
        'a challenger LEAVING un-hangs the host: pending launch voided, next FIGHT re-arms the wait')

    const s5 = createHostSelect()
    s5.commit('riv')
    s5.onPick('nyx')
    s5.reset()
    ok(s5.commit('riv').start === null && s5.onPick('vex').start && s5.state.guestChar === 'vex',
        'leave after a stored pick: the stale choice is gone and the NEXT joiner fires it fresh')

    // The deeper bug vipernet surfaced (#2476): the relay's FORWARD_TYPES
    // allowlist never carried 'pick' — every challenger pick was silently
    // dropped at the server, so the gate could defer forever. Lock the
    // allowlist itself, and lock that unknown types STILL die (it is an
    // allowlist, not a sieve).
    {
        const core = await import(bust('../relay/core.js'))
        const room = core.newRoom('VPIP', 2)
        core.join(room, 'sock-host')
        core.join(room, 'sock-guest')
        const fwd = core.relay(room, 'sock-guest', { t: 'pick', s: 1, char: 'vess' })
        ok(fwd.ok === true && fwd.to.length === 1 && fwd.to[0] === 'sock-host',
            'relay forwards a challenger pick to the host (allowlist carries pick)')
        const bad = core.relay(room, 'sock-guest', { t: 'pickx', s: 1 })
        ok(bad.ok === false && bad.err === 'type', 'relay still refuses unknown wire types (allowlist stays an allowlist)')
    }

    if (MUT) {
        // Mutant: restore the pre-#2476 behavior — commit launches straight
        // through, so a guest pick still on the wire is dropped for a
        // placeholder. The deferral invariant above must go RED on this.
        const fsx = await import('node:fs')
        const NSRC = path.join(HERE, '../src/games/ViperPit/netselect.js')
        const src = fsx.readFileSync(NSRC, 'utf8')
        const mutated = src.replace(
            'if (guestChar == null) return { start: null, waiting: true }',
            "if (guestChar == null) { guestChar = 'P' } // MUTANT gateOn: placeholder stands in for the challenger")
        ok(mutated !== src, 'mutate: netselect gate line found to patch')
        const MNS = path.join(HERE, '../src/games/ViperPit/.mutant-netselect.mjs')
        plantNew(MNS, mutated)
        try {
            const { createHostSelect: mutHost } = await import(bust(MNS))
            const ms = mutHost()
            const mc = ms.commit('riv')
            ok(mc.start !== null && mc.start.guestChar === 'P',
                'MUTANT gateOn: commit launches immediately, an in-flight pick becomes the placeholder (harness bites)')
        } finally { pull(MNS) }
    }
}

// ---- Part A3: net-select polish (#2482) — presentation answers, pure ----------
// The lock print, the breathing wait line, the marquee tag, the arrival cue and
// the palette rims are pure helpers in netselect.js: pin every string and curve
// in Node. The wiring gates below prove the screen actually consults them.
console.log('part A3: net-select polish (netselect.js + wiring)')
{
    const fsx = await import('node:fs')
    const NS = await import(bust('../src/games/ViperPit/netselect.js'))

    // Item 1 — the guest's pick prints and locks; the host keeps FIGHT/wait.
    const gh = NS.gateLines({ role: 'host', code: 'ABCD', waiting: false })
    ok(gh.header === 'HOST — CHOOSE' && gh.bottom === 'ROOM ABCD — SPACE: FIGHT' && gh.pulse === false,
        'host with a pick in hand is offered SPACE: FIGHT (no pulse on a prompt)')
    const gw = NS.gateLines({ role: 'host', code: 'ABCD', waiting: true })
    ok(gw.bottom === "ROOM ABCD — AWAITING CHALLENGER'S PICK…" && gw.pulse === true,
        'the deferred host reads AWAITING… and it is marked to breathe')
    const g0 = NS.gateLines({ role: 'guest', code: 'ABCD' })
    ok(g0.header === 'GUEST — CHOOSE' && g0.bottom === 'WAITING FOR HOST…' && g0.pulse === false && g0.lockedId === null,
        'an unpicked challenger still sees GUEST — CHOOSE (nothing invented before a pick)')
    const g1 = NS.gateLines({ role: 'guest', code: 'ABCD', guestId: 'nyx', guestName: 'NYX' })
    ok(g1.header === 'NYX — PICK LOCKED' && g1.bottom === 'PICK LOCKED — WAITING FOR HOST…' && g1.lockedId === 'nyx' && g1.pulse === true,
        'after the guest picks, the choice PRINTS (NYX — PICK LOCKED) and the card is marked locked')

    // Item 3 — the wait breathes: real variation, readable floor, slow tempo.
    const ps = []
    for (let t = 0; t < 6000; t += 37) ps.push(NS.awaitingPulse(t))
    const lo = Math.min(...ps), hi = Math.max(...ps)
    ok(lo >= 0.5 && hi <= 0.9 && hi - lo >= 0.3,
        `awaiting pulse varies ${lo.toFixed(2)}..${hi.toFixed(2)} (visible shimmer, never unreadable)`)
    ok(Math.abs(NS.awaitingPulse(1000) - NS.awaitingPulse(1080)) <= 0.15,
        'the pulse is SLOW — an 80 ms window moves it <0.15 (a strobe would fail)')

    // Item 4 — marquee tag: host + open room, and nothing else.
    ok(NS.attractTag({ active: true, role: 'host', phase: 'waiting' }) === true, 'an open host room advertises 2P ONLINE READY')
    ok(NS.attractTag({ active: true, role: 'host', phase: 'starting' }) === false
        && NS.attractTag({ active: true, role: 'guest', phase: 'waiting' }) === false
        && NS.attractTag({ active: false, role: 'host', phase: 'waiting' }) === false,
        'no tag for a live/refused phase, for the challenger seat, or offline')

    // Item 5 — five identities, five rims; idle stays dark.
    const rims = ROSTER.map((d) => NS.cardRim(true, d))
    ok(new Set(rims).size === ROSTER.length, `hovered rims carry ${new Set(rims).size}/${ROSTER.length} distinct fighter accents`)
    ok(NS.cardRim(false, ROSTER[0]) === '#31364a', 'idle cards keep the dark frame')

    // Item 2 — the arrival cue: right card, full then fading, nothing after.
    const arr = { char: 'vess', t: 90 }
    ok(NS.arrivalCue(arr, 'vess') === 1 && NS.arrivalCue(arr, 'nyx') === null,
        'the ARRIVED frame lights ONLY the arriving card, at full')
    ok(NS.arrivalCue({ char: 'vess', t: 12 }, 'vess') === 0.5 && NS.arrivalCue({ char: 'vess', t: 0 }, 'vess') === null,
        'the cue fades over its tail and dies (no permanent halo)')

    // Wiring gates — the cabinet must CONSULT the helpers (call-site proof).
    const IX = fsx.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8')
    const wire = [
        ['header/bottom come from gateLines', /gl \? gl\.header/, /gl \? gl\.bottom/],
        ['wait line applies awaitingPulse', /awaitingPulse\(Date\.now\(\)\)/],
        ['lock frame keyed to the locked id', /lockedId === rd\.id/, /'PICKED'/],
        ['pick packet arms the arrival cue', /arrived\.char = m\.char/, /arrived\.t = 90/],
        ['arrival cue decays on the frame tick', /if \(arrived\.t > 0\) arrived\.t--/],
        ['arrival sting rides the challenger register', /voiceNotes\(ad\)/],
        ['attract consults attractTag', /attractTag\(\{ active: net\.active/],
        ['card rim is the palette helper', /cardRim\(hovered, rd\)/],
    ]
    for (const w of wire) ok(w.slice(1).every((re) => re.test(IX)), `wire: ${w[0]}`)
    ok(!/strokeStyle = hovered \? '#59e0c8'/.test(IX), 'wire: the flat teal hover rim is gone')

    if (MUT) {
        // Mutant: flatten the pulse — the shimmer pin above must go RED.
        const src = fsx.readFileSync(path.join(HERE, '../src/games/ViperPit/netselect.js'), 'utf8')
        const mutated = src.replace(
            'return +(0.5 + 0.4 * (0.5 + 0.5 * Math.sin(t / 480))).toFixed(3)',
            'return 0.7 // MUTANT pulseFlat: the wait line freezes')
        ok(mutated !== src, 'mutate: awaitingPulse line found to patch')
        const MNS = path.join(HERE, '../src/games/ViperPit/.mutant-netselect.mjs')
        plantNew(MNS, mutated)
        try {
            const M = await import(bust(MNS))
            const mp = []
            for (let t = 0; t < 6000; t += 37) mp.push(M.awaitingPulse(t))
            ok(Math.max(...mp) - Math.min(...mp) < 0.3,
                'MUTANT pulseFlat: frozen wait line — the shimmer pin bites (harness proven)')
        } finally { pull(MNS) }
    }
}

console.log(`part A: ${pass} ok, ${fail} fail`)

// ---- Part B: browser drive ---------------------------------------------------------
if (!MUT) {
    console.log('part B: browser drive at', URL)
    await requireDevServer(URL)
    const browser = await launch()
    const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
    const errors = []
    page.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text())) errors.push(msg.text()) })
    page.on('pageerror', (err) => errors.push(String(err)))
    await page.context().addInitScript(() => {
        window.__vpAudio = { osc: 0, buf: 0 }
        const patch = (C) => {
            if (!C) return
            const o = C.prototype.createOscillator
            C.prototype.createOscillator = function () { window.__vpAudio.osc++; return o.call(this) }
            const b = C.prototype.createBufferSource
            C.prototype.createBufferSource = function () { window.__vpAudio.buf++; return b.call(this) }
        }
        patch(window.AudioContext)
        patch(window.webkitAudioContext)
    })
    await page.goto(URL, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.querySelector('canvas[data-viperpit-stage]') && window.__viperPitTest, null, { timeout: 15000 })

    const shots = await page.locator('canvas[data-viperpit-stage]').screenshot()
    ok(shots.length > 5000, 'attract renders a rich frame (non-trivial canvas)')

    const attractSt = await page.evaluate(() => window.__viperPitTest.state)
    ok(attractSt && attractSt.bed && /^viper(Alley|Foundry|Subway|Docks|Pit)$/.test(attractSt.bed), `attract runs the stage's ambient bed (${attractSt && attractSt.bed})`)

    await page.keyboard.press('Digit1')
    await page.waitForTimeout(200)

    // #1106 select screen: rig portraits on the cards, voice-register hover
    // blips, and the intro line printed on the pick (selectInfo/hover hooks +
    // real arrow/Space keys).
    {
        await page.waitForFunction(() => {
            const s = window.__viperPitTest.selectInfo()
            return s && s.portraits >= 5
        }, null, { timeout: 10000 })
        const si = await page.evaluate(() => window.__viperPitTest.selectInfo())
        ok(si.portraits >= 5, `all five rig portraits render on the select cards (${si.portraits})`)
        // framing audit with pixels, not vibes: every portrait must paint a
        // fighter (enough ink) with the head inside the frame (top rows inked)
        // — a camera pushed into the chest crops the head and reads 0 up top.
        const pstats = await page.evaluate(() => window.__viperPitTest.portraitStats())
        const PIDS = ['nyx', 'cinder', 'vess', 'riv', 'krax']
        ok(pstats && PIDS.every((id) => pstats[id]), 'portrait pixels readable for the framing audit')
        ok(PIDS.every((id) => pstats && pstats[id] && pstats[id].ink > 0.1 && pstats[id].ink < 0.95),
            `every portrait paints a fighter, not a void or a wall (${PIDS.map((id) => `${id}:${pstats && pstats[id] ? pstats[id].ink : '-'}`).join(' ')})`)
        ok(PIDS.every((id) => pstats && pstats[id] && pstats[id].head > 100),
            `every portrait keeps the head inside the card (${PIDS.map((id) => pstats && pstats[id] ? pstats[id].head : '-').join('/')} head-pixels)`)
        // the cards themselves, audited on the live HUD canvas: every card
        // sits on screen and carries ink (a portrait) in its body region.
        const fit = await page.evaluate(() => {
            const cv = document.querySelector('canvas[data-viperpit-hud]')
            const g = cv.getContext('2d')
            return window.__viperPitTest.cardRects().map((r) => {
                const onScreen = r.x >= 0 && r.y >= 0 && r.x + r.w <= cv.width && r.y + r.h <= cv.height
                const d = g.getImageData(Math.round(r.x + r.w * 0.2), Math.round(r.y + r.h * 0.12), Math.round(r.w * 0.6), Math.round(r.h * 0.6)).data
                let ink = 0
                for (let i = 0; i < d.length; i += 4) {
                    if (d[i + 3] > 24 && 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] > 50) ink++
                }
                return { id: r.id, onScreen, ink: +(ink / (d.length / 4)).toFixed(3) }
            })
        })
        ok(fit.length >= 5 && fit.every((c) => c.onScreen), `all five cards sit on screen (${fit.map((c) => c.id).join(',')})`)
        ok(fit.every((c) => c.ink > 0.04), `each card carries its portrait on the HUD (${fit.map((c) => `${c.id}:${c.ink}`).join(' ')})`)
        // #2172 arcade framing: a select portrait frames the WHOLE fighter with a
        // margin. The transparent portrait canvas makes this exact — alpha is the
        // figure — so a head or pair of feet at the canvas edge is a crop, and a
        // tiny span is a fighter lost in its tile.
        {
            const fr = PIDS.map((id) => `${id}:${pstats[id].top}..${pstats[id].bottom}`)
            ok(PIDS.every((id) => pstats[id].top >= 0.02 && pstats[id].bottom <= 0.98),
                `no portrait crops its fighter's head or feet (${fr.join(' ')})`)
            ok(PIDS.every((id) => pstats[id].span >= 0.5),
                `every fighter fills their tile (${PIDS.map((id) => `${id}:${pstats[id].span}`).join(' ')})`)
        }
        // #2172 five cards, five silhouettes: the per-portrait pixel hash must
        // be unique per fighter — the direct kill-shot for the shared-live-canvas
        // bug (all five slots composing the same frame). Head centroids add a
        // corroboration: posing angles/leans most heads to different spots.
        {
            const sigs = PIDS.map((id) => pstats[id].sig)
            ok(new Set(sigs).size === 5, `the five portraits are five distinct pictures (${new Set(sigs).size}/5 unique silhouette hashes)`)
            let sep = 0, sepAll = 0
            for (let a = 0; a < PIDS.length; a++) for (let b = a + 1; b < PIDS.length; b++) {
                sepAll++
                const da = pstats[PIDS[a]], db = pstats[PIDS[b]]
                if (da && db && da.cx >= 0 && db.cx >= 0 && Math.hypot(da.cx - db.cx, da.cy - db.cy) >= 3) sep++
            }
            const cxy = PIDS.map((id) => `${id}:${pstats[id].cx},${pstats[id].cy}`).join(' ')
            ok(sep >= 5, `head centroids separate ${sep}/${sepAll} pose pairs by 3px+ (${cxy})`)
        }
        // #2172 hover zoom: the hovered card scales its portrait up, and the
        // zoom hands over to the new card when the cursor moves.
        await page.waitForFunction(() => window.__viperPitTest.selectInfo().zoom > 0.9, null, { timeout: 3000 }).catch(() => {})
        const zIn = await page.evaluate(() => window.__viperPitTest.selectInfo().zoom)
        ok(zIn > 0.9, `the hovered card holds its portrait big (${zIn.toFixed(2)})`)
        {
            const oldCur = si.cursor
            const newCur = (oldCur + 1) % 5
            await page.evaluate(() => window.__viperPitTest.hover(1))
            await page.waitForFunction(([o, n]) => window.__viperPitTest.zoomOf(o) < 0.1 && window.__viperPitTest.zoomOf(n) > 0.5,
                [oldCur, newCur], { timeout: 3000 }).catch(() => {})
            const zo = await page.evaluate(([o, n]) => [window.__viperPitTest.zoomOf(o), window.__viperPitTest.zoomOf(n)], [oldCur, newCur])
            ok(zo[0] < 0.1 && zo[1] > 0.5, `hover zoom follows the cursor (${oldCur}->${newCur}: ${zo[0].toFixed(2)} -> ${zo[1].toFixed(2)})`)
        }
        // #2172 tap-to-hover: a tap on another card walks the cursor there with
        // its zoom and blip, and does NOT pick; the same card tapped again does
        // (the second tap rides the existing Space-pick below).
        {
            const tapPt = await page.evaluate(() => {
                const cv = document.querySelector('canvas[data-viperpit-hud]')
                const rect = cv.getBoundingClientRect()
                const r = window.__viperPitTest.cardRects()[0]
                return { vx: rect.left + (r.x + r.w * 0.5) * (rect.width / cv.width), vy: rect.top + (r.y + r.h * 0.5) * (rect.height / cv.height) }
            })
            const bt0 = await page.evaluate(() => ({ ...window.__vpAudio }))
            await page.mouse.click(tapPt.vx, tapPt.vy)
            await page.waitForFunction(() => window.__viperPitTest.selectInfo().cursor === 0, null, { timeout: 3000 }).catch(() => {})
            const t1 = await page.evaluate(() => ({ ...window.__viperPitTest.selectInfo(), osc: window.__vpAudio.osc }))
            ok(t1.cursor === 0 && !t1.line, `tapping another card hovers instead of picking (cursor -> ${t1.cursor}, no line)`)
            ok(t1.osc - bt0.osc >= 2, `the tap-to-hover blips that fighter's voice (${t1.osc - bt0.osc} tones)`)
            await page.waitForFunction(() => window.__viperPitTest.zoomOf(0) > 0.5, null, { timeout: 3000 }).catch(() => {})
            const zTap = await page.evaluate(() => window.__viperPitTest.zoomOf(0))
            ok(zTap > 0.5, `the tapped card zooms like a keyboard hover would (${zTap.toFixed(2)})`)
            await page.evaluate((d) => window.__viperPitTest.hover(d), si.cursor - 0)
        }
        // #2172 containment: a hovered tile must CONTAIN its portrait. Warm,
        // bright (red-led skin/body) ink in the band just ABOVE a card's top
        // edge is a head poking through the frame — the bug the select
        // screenshots caught when only the portrait scaled. The teal hover glow
        // is excluded by construction: it is green-led, and the arena behind the
        // 0.82 select overlay is far darker than any lit portrait pixel.
        await page.waitForFunction(() => window.__viperPitTest.selectInfo().zoom > 0.9, null, { timeout: 3000 }).catch(() => {})
        {
            const measureSpill = () => page.evaluate(() => {
                const cv = document.querySelector('canvas[data-viperpit-hud]')
                const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height
                const g2 = c2.getContext('2d'); g2.drawImage(cv, 0, 0)
                return window.__viperPitTest.cardRects().map((r) => {
                    const x0 = Math.max(0, Math.round(r.x))
                    const w = Math.max(1, Math.min(cv.width - x0, Math.round(r.w)))
                    const y0 = Math.max(0, Math.round(r.y - r.h * 0.1)), y1 = Math.round(r.y + 1)
                    let warm = 0
                    if (y1 > y0) {
                        const d = g2.getImageData(x0, y0, w, y1 - y0).data
                        for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] + 22 && d[i] > d[i + 2] + 18) warm++
                    }
                    return { id: r.id, warm }
                })
            })
            const spill = await measureSpill()
            ok(spill.every((s) => s.warm === 0), `no portrait pokes out of its card (${spill.map((s) => `${s.id}:${s.warm}`).join(' ')})`)
            // #2172 names live UNDER the tile now: white text drawn across the
            // fighter's shins read as a bug in the screenshots. Near-white pixels
            // inside a tile = text over the art; near-white below it = the name row
            // actually got drawn.
            const txt = await page.evaluate(() => {
                const cv = document.querySelector('canvas[data-viperpit-hud]')
                const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height
                const g2 = c2.getContext('2d'); g2.drawImage(cv, 0, 0)
                const count = (x, y, w, h) => {
                    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y))
                    const ww = Math.max(1, Math.min(cv.width - x0, Math.round(w)))
                    const hh = Math.max(1, Math.min(cv.height - y0, Math.round(h)))
                    const d = g2.getImageData(x0, y0, ww, hh).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) n++
                    return n
                }
                return window.__viperPitTest.cardRects().map((r) => ({
                    id: r.id,
                    inside: count(r.x + 2, r.y + 2, r.w - 4, r.h - 4),
                    below: count(r.x, r.y + r.h + 2, r.w, Math.max(8, (r.textBand || 20) - 2)),
                }))
            })
            ok(txt.every((t) => t.inside === 0), `no name text printed over the fighter (${txt.map((t) => `${t.id}:${t.inside}`).join(' ')})`)
            ok(txt.every((t) => t.below > 8), `every name prints under its own tile (${txt.map((t) => `${t.id}:${t.below}`).join(' ')})`)
            // Prove the gate can fail: __VIPER_SPILL__ inflates the portrait past
            // its tile (the pre-fix geometry) and the same measurement must see a
            // head above the frame — then restore.
            await page.evaluate(() => { globalThis.__VIPER_SPILL__ = true })
            await page.waitForTimeout(120)
            const spillMut = await measureSpill()
            await page.evaluate(() => { delete globalThis.__VIPER_SPILL__ })
            // The restore can need several render frames under box load (the
            // snapshot canvases redraw on the select loop, not synchronously)
            // — poll until clean instead of trusting one 120 ms wait.
            let spillBack = []
            for (let i = 0; i < 40; i++) {
                spillBack = await measureSpill()
                if (spillBack.every((s) => s.warm === 0)) break
                await page.waitForTimeout(100)
            }
            ok(spillMut.some((s) => s.warm > 0), `mutant: a portrait bigger than its card pokes warm ink above the frame (${spillMut.map((s) => `${s.id}:${s.warm}`).join(' ')})`)
            ok(spillBack.every((s) => s.warm === 0), 'mutant: restoring the contained portrait clears the spill again (harness not stuck)')
        }
        const b0 = await page.evaluate(() => ({ ...window.__vpAudio }))
        await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(150)
        const s1 = await page.evaluate(() => window.__viperPitTest.selectInfo())
        const b1 = await page.evaluate(() => window.__vpAudio)
        ok(s1.cursor !== si.cursor && s1.id, `select cursor moves on a real arrow press (${si.cursor} -> ${s1.cursor}, ${s1.id})`)
        ok(b1.osc - b0.osc >= 2, `hovering blips the fighter's voice register (${b1.osc - b0.osc} tones)`)
        await page.evaluate(() => window.__viperPitTest.hover(-1))
        const s2 = await page.evaluate(() => window.__viperPitTest.selectInfo())
        ok(s2.cursor === si.cursor, `the hover hook wraps the cursor back (${s1.cursor} -> ${s2.cursor})`)
        const selShot = await page.locator('canvas[data-viperpit-hud]').screenshot()
        ok(selShot.length > 2000, 'select screen draws a rich card grid (non-trivial HUD frame)')
        await page.keyboard.press('Space')
        let pl = null
        for (let i = 0; i < 25 && !pl; i++) {
            pl = (await page.evaluate(() => window.__viperPitTest.selectInfo())).line
            if (!pl) await page.waitForTimeout(40)
        }
        ok(pl && pl.includes('—'), `the pick prints the fighter's intro line (${pl})`)
    }

    await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro', null, { timeout: 20000 })
    let st = await page.evaluate(() => window.__viperPitTest.state)
    ok(st && (st.phase === 'fight' || st.phase === 'ko'), `fight starts from select (phase ${st && st.phase})`)

    await page.keyboard.down('ArrowRight')
    let punchStarted = false, hitLanded = false
    for (let i = 0; i < 16 && !(punchStarted && hitLanded); i++) {
        await page.keyboard.press('KeyK')
        await page.waitForTimeout(200)
        const s = await page.evaluate(() => window.__viperPitTest.state)
        if (s.st[0] === 'hp' || s.st[0] === 'lp' || s.st[0] === 'hk') punchStarted = true
        if (s.hp[1] < 100) hitLanded = true
    }
    const shotA = await page.locator('canvas[data-viperpit-stage]').screenshot()
    await page.keyboard.press('KeyK')
    await page.waitForTimeout(250)
    const shotB = await page.locator('canvas[data-viperpit-stage]').screenshot()
    await page.keyboard.up('ArrowRight')
    ok(Buffer.compare(shotA, shotB) !== 0, 'frame changes between consecutive frames (renderer alive)')
    st = await page.evaluate(() => window.__viperPitTest.state)
    ok(punchStarted, 'keyboard attack input starts a move in the sim')
    ok(hitLanded || st.x[0] !== -2.6, `attack closes on the CPU (P2 hp ${st.hp[1]}, P1 x ${st.x[0]})`)

    // #1106 audio: the bed + hit SFX must reach the real audio graph in the cabinet
    const a0 = await page.evaluate(() => ({ ...window.__vpAudio }))
    await page.waitForTimeout(2500)
    const a1 = await page.evaluate(() => window.__vpAudio)
    ok(a1.osc + a1.buf - a0.osc - a0.buf >= 4, `audio graph produces voices in the cabinet (${a1.osc - a0.osc} osc, ${a1.buf - a0.buf} noise in 2.5s)`)

    // GUARD key reaches the engine: hold O while the CPU attacks — over a long
    // window its heavies must be blocked somewhere (no full damage while
    // holding) — plus the on-screen GUARD button dispatches KeyO too.
    await page.keyboard.down('KeyO')
    let sawGuard = false, guardHpLoss = 0
    const hpBefore = (await page.evaluate(() => window.__viperPitTest.state)).hp[0]
    for (let i = 0; i < 60; i++) {
        await page.waitForTimeout(120)
        const s = await page.evaluate(() => window.__viperPitTest.state)
        if (s.st[0] === 'blockstun') sawGuard = true
        guardHpLoss = hpBefore - s.hp[0]
    }
    await page.keyboard.up('KeyO')
    ok(sawGuard || guardHpLoss <= 4, `GUARD hold limits damage while held (lost ${guardHpLoss}, sawGuard ${sawGuard})`)
    const guardBtnOk = await page.evaluate(() => !!document.querySelector('[data-vc="guard"]'))
    ok(guardBtnOk, 'on-screen GUARD button is present during play')

    // #1106 audio: the K.O. crowd surge must reach the real audio graph
    {
        let w = 0
        while (w++ < 25 && (await page.evaluate(() => window.__viperPitTest.state)).phase !== 'fight') await page.waitForTimeout(200)
        const b0 = await page.evaluate(() => ({ ...window.__vpAudio }))
        await page.evaluate(() => window.__viperPitTest.koP2())
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'ko', null, { timeout: 5000 })
        await page.waitForTimeout(900)
        const b1 = await page.evaluate(() => window.__vpAudio)
        ok(b1.osc - b0.osc + b1.buf - b0.buf >= 3, `K.O. crowd surge reaches the audio graph (${b1.osc - b0.osc} osc, ${b1.buf - b0.buf} noise)`)
    }

    // two K.O.s advance rounds
    let guard = 0
    while (guard++ < 8 && st.wins[0] < 2 && st.phase !== 'done') {
        await page.evaluate(() => window.__viperPitTest.koP2())
        await page.waitForTimeout(3300)
        st = await page.evaluate(() => window.__viperPitTest.state)
    }
    ok(st.wins[0] >= 2 || st.phase === 'done', `two K.O.s advance rounds (wins ${st.wins.join('-')}, phase ${st.phase})`)

    // #1106 stage life: the pits must be alive. Foundry molten pulses and casts
    // light; alley rain streaks fall; the subway train light-sweeps the pit.
    {
        const toStage = async (i, id) => {
            await page.evaluate((n) => window.__viperPitTest.stage(n), i)
            await page.waitForFunction((want) => {
                const f = window.__viperPitTest.fx()
                return f && f.id === want && window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro'
            }, id, { timeout: 20000 })
        }
        await toStage(1, 'foundry')
        const m1 = await page.evaluate(() => window.__viperPitTest.fx())
        ok(m1 && m1.molten != null && m1.rain == null && m1.sweep == null, `foundry stage is live (molten ${m1 && m1.molten})`)
        await page.waitForTimeout(700)
        const m2 = await page.evaluate(() => window.__viperPitTest.fx())
        ok(m2 && m2.molten !== m1.molten, `molten glow pulses over time (${m1.molten} -> ${m2.molten})`)
        ok(m2.moltenLight > 8, `molten casts light onto the pit (intensity ${m2.moltenLight})`)

        await toStage(0, 'alley')
        const r1 = await page.evaluate(() => window.__viperPitTest.fx())
        ok(r1 && r1.rain > 40 && r1.molten == null && r1.sweep == null, `alley rain streaks present (${r1 && r1.rain})`)
        await page.waitForTimeout(500)
        const r2 = await page.evaluate(() => window.__viperPitTest.fx())
        ok(r2.rainFallen > r1.rainFallen, `rain is falling (fallen ${r1.rainFallen} -> ${r2.rainFallen})`)

        await toStage(2, 'subway')
        await page.evaluate(() => window.__viperPitTest.sweep())
        await page.waitForFunction(() => {
            const f = window.__viperPitTest.fx()
            return f && f.sweep > 0 && f.sweep < 1
        }, null, { timeout: 4000 })
        const s1 = await page.evaluate(() => window.__viperPitTest.fx())
        await page.waitForTimeout(450)
        const s2 = await page.evaluate(() => window.__viperPitTest.fx())
        ok(s2.sweep > s1.sweep && s2.sweep <= 1, `subway train light-sweep passes the pit (${s1.sweep} -> ${s2.sweep})`)
    }

    // #1106 finisher cinematic: the signature finish is a multi-beat sequence —
    // camera punch-in + a per-beat blow + the loser scripted through the beats.
    // forceFinish() starts the cine for P1's finisher; cine() reports the sequence.
    {
        await page.evaluate(() => window.__viperPitTest.forceFinish())
        let sawActive = false, maxI = -1
        for (let i = 0; i < 30 && !sawActive; i++) {
            const c = await page.evaluate(() => window.__viperPitTest.cine())
            if (c.active) { sawActive = true; if (c.i > maxI) maxI = c.i }
            await page.waitForTimeout(60)
        }
        ok(sawActive, 'finisher cinematic starts on a finish')
        let cleared = false
        for (let i = 0; i < 40 && !cleared; i++) {
            const c = await page.evaluate(() => window.__viperPitTest.cine())
            if (c.active && c.i > maxI) maxI = c.i
            if (!c.active) { cleared = true; break }
            await page.waitForTimeout(60)
        }
        ok(maxI >= 1, `finisher cinematic fires multiple beats (reached beat ${maxI})`)
        ok(cleared, 'finisher cinematic clears after its last beat')
    }

    // #1106 stage midground: each pit has a midground layer beyond the backdrop,
    // and the props react to the fight — a forced kick rocks them well past the
    // idle breeze.
    {
        const toStage = async (i, id) => {
            await page.evaluate((n) => window.__viperPitTest.stage(n), i)
            await page.waitForFunction((want) => {
                const f = window.__viperPitTest.fx()
                return f && f.id === want && window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro'
            }, id, { timeout: 20000 })
        }
        for (const [i, id] of [[0, 'alley'], [1, 'foundry'], [2, 'subway'], [3, 'docks'], [4, 'pit']]) {
            await toStage(i, id)
            const f1 = await page.evaluate(() => window.__viperPitTest.fx())
            ok(f1 && f1.mid >= 3, `${id} midground layer present (${f1 && f1.mid} props)`)
            const idle = f1.midSway
            await page.evaluate(() => window.__viperPitTest.midKick())
            await page.waitForFunction((base) => {
                const f = window.__viperPitTest.fx()
                return f && f.midSway > base + 0.01
            }, idle, { timeout: 1500 })
            const f2 = await page.evaluate(() => window.__viperPitTest.fx())
            ok(f2.midSway > idle + 0.01, `${id} midground reacts to the fight (sway ${idle} -> ${f2.midSway})`)
        }
    }

    // #1106 qcb counter: the down-back counter is live in the cabinet — it starts,
    // poses and renders without a page error (forceQcb -> state().st[0] === 'qcb').
    {
        await page.evaluate(() => window.__viperPitTest.stage(1))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro', null, { timeout: 20000 })
        await page.evaluate(() => window.__viperPitTest.forceQcb())
        let sawQcb = false
        for (let i = 0; i < 10 && !sawQcb; i++) {
            const s = await page.evaluate(() => window.__viperPitTest.state)
            if (s && s.st[0] === 'qcb') sawQcb = true
            await page.waitForTimeout(25)
        }
        ok(sawQcb, 'qcb counter is live in the sim (state reports the move)')
    }

    // #1106 guard crush: the guard gauge + crush stun are live in the cabinet —
    // force a guard break, watch the fighter enter the crush stun, then recover
    // with a full guard.
    {
        await page.evaluate(() => window.__viperPitTest.stage(1))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro', null, { timeout: 20000 })
        const gFull = await page.evaluate(() => window.__viperPitTest.guard())
        ok(gFull && gFull[1] >= 90, `guard gauge starts full in the cabinet (${gFull && gFull[1]})`)
        await page.evaluate(() => window.__viperPitTest.forceCrush())
        let sawCrush = false
        for (let i = 0; i < 25 && !sawCrush; i++) {
            const s = await page.evaluate(() => window.__viperPitTest.state)
            if (s && s.st[1] === 'crush') sawCrush = true
            await page.waitForTimeout(40)
        }
        ok(sawCrush, 'guard-crush stun is live in the sim (state reports crush)')
        let recovered = false
        for (let i = 0; i < 200 && !recovered; i++) {
            const s = await page.evaluate(() => window.__viperPitTest.state)
            if (s && s.st[1] !== 'crush') { recovered = true; break }
            await page.waitForTimeout(40)
        }
        const gAfter = await page.evaluate(() => window.__viperPitTest.guard())
        ok(recovered, 'crush stun clears back to a guarding-ready fighter')
        ok(gAfter && gAfter[1] >= 90, `guard gauge refills after the crush (${gAfter && gAfter[1]})`)
    }

    // #1106 guard fx: a force-blocked hit shimmers the gauge cyan (HUD pixels)
    // and puts the arc in the live GL pool; a forced crush flashes the gauge
    // white-hot and spawns the teal shard burst — then both cool off.
    {
        await page.evaluate(() => window.__viperPitTest.stage(1))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro', null, { timeout: 20000 })
        const gaugePix = (side) => page.evaluate((s) => {
            const cv = document.querySelector('canvas[data-viperpit-hud]')
            const g = cv.getContext('2d')
            const W = cv.width, H = cv.height
            const gh = Math.max(4, Math.round(H * 0.009)), gy = Math.round(H * 0.9 - gh - 5)
            const x0 = s === 0 ? Math.round(W * 0.03) : Math.round(W - 0.03 * W - W * 0.28)
            const d = g.getImageData(x0, gy - 1, Math.round(W * 0.28), gh + 2).data
            let white = 0, blue = 0
            for (let i = 0; i < d.length; i += 4) {
                if (d[i + 3] < 20) continue
                if (d[i] > 215 && d[i + 1] > 215 && d[i + 2] > 215) white++
                blue += d[i + 2]
            }
            return { white, blue }
        }, side)
        const base = await gaugePix(0)
        await page.evaluate(() => window.__viperPitTest.forceBlock(0))
        const armed = await page.evaluate(() => ({ block: window.__viperPitTest.blockFx(), gl: window.__viperPitTest.shieldFx() }))
        ok(armed.block && armed.block[0] && !armed.block[1], 'guard-fx live: a blocked hit arms the shimmer on the blocker only')
        ok(armed.gl && armed.gl.shields > 0, `guard-fx live: the shimmer arc is in the scene (${armed.gl && armed.gl.shields})`)
        let peakBlue = base.blue
        for (let i = 0; i < 12; i++) { peakBlue = Math.max(peakBlue, (await gaugePix(0)).blue); await page.waitForTimeout(30) }
        ok(peakBlue > base.blue * 1.03, `guard-fx live: the gauge shimmers cyan under the block (blue ${peakBlue} vs base ${base.blue})`)
        let released = false
        for (let i = 0; i < 40 && !released; i++) { released = await page.evaluate(() => window.__viperPitTest.blockFx().every((v) => !v)); if (!released) await page.waitForTimeout(40) }
        ok(released, 'guard-fx live: the shimmer releases')
        await page.evaluate(() => window.__viperPitTest.forceCrush())
        const brk = await page.evaluate(() => ({ fx: window.__viperPitTest.breakFx(), gl: window.__viperPitTest.shieldFx() }))
        ok(brk.fx && brk.fx[1] && !brk.fx[0], 'guard-fx live: a crushed guard arms the break flash')
        ok(brk.gl && brk.gl.bursts > 0, `guard-fx live: the shard burst spawns in the scene (${brk.gl && brk.gl.bursts})`)
        let peakWhite = 0
        for (let i = 0; i < 14; i++) { peakWhite = Math.max(peakWhite, (await gaugePix(1)).white); await page.waitForTimeout(30) }
        ok(peakWhite > 150, `guard-fx live: the gauge flashes white-hot on the break (${peakWhite} white px)`)
        let cooled = false
        for (let i = 0; i < 60 && !cooled; i++) { cooled = await page.evaluate(() => window.__viperPitTest.breakFx().every((v) => !v)); if (!cooled) await page.waitForTimeout(40) }
        ok(cooled, 'guard-fx live: the break flash cools off')
    }

    // #1106 HUD juice: a hit flashes the health bar; the K.O. drops letterbox
    // bars, runs the freeze at half speed, holds the camera on the winner and
    // raises a "NAME WINS ROUND n" card — then everything releases.
    {
        await page.evaluate(() => window.__viperPitTest.stage(0))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 20000 })
        const flash = await page.evaluate(() => { window.__viperPitTest.forceHit(1, 'front'); return window.__viperPitTest.chips() })
        ok(flash && flash[1], 'a hit flashes the health bar (chip flash live)')
        const n0 = await page.evaluate(() => window.__viperPitTest.state.tick)
        await page.waitForTimeout(500)
        const n1 = await page.evaluate(() => window.__viperPitTest.state.tick)
        const normalRate = (n1 - n0) / 500
        ok(normalRate > 0.02, `sim ticks at real time before the K.O. (${normalRate.toFixed(3)} tick/ms)`)
        await page.evaluate(() => window.__viperPitTest.koP2())
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'ko', null, { timeout: 5000 })
        // forceKO sets the phase synchronously; watchPhase arms the hold one
        // sim step later — poll for the hold, don't assume the same frame.
        let kf = { active: false }
        for (let i = 0; i < 25 && !kf.active; i++) {
            kf = await page.evaluate(() => window.__viperPitTest.koFx())
            if (!kf.active) await page.waitForTimeout(40)
        }
        ok(kf.active && kf.by === 0 && kf.name, `K.O. opens a letterbox hold naming the winner (${kf.name} WINS ROUND ${kf.round} "${kf.tag}")`)
        ok(kf.slow, 'the K.O. freeze starts in slow motion')
        const s0 = await page.evaluate(() => window.__viperPitTest.state.tick)
        await page.waitForTimeout(250)
        const s1 = await page.evaluate(() => window.__viperPitTest.state.tick)
        const slowRate = (s1 - s0) / 250
        ok(slowRate < normalRate * 0.75, `the freeze runs at half speed during the slow-mo (${slowRate.toFixed(3)} vs ${normalRate.toFixed(3)} tick/ms)`)
        // #2148 — the outround exchange, live: taunt rides the KO, PERFECT
        // stamps a no-damage round, and the loser's answer reveals a beat
        // after (never before) the taunt.
        const TAUNT_BY_NAME = { NYX: 'STAY DOWN', CINDER: 'IS THAT ALL?', VESS: 'CLEANER THAN THAT', RIV: 'SIT DOWN', KRAX: 'THAT GOES ON THE BILL' }
        let or1 = null
        for (let i = 0; i < 15 && !(or1 && or1.active && or1.taunt); i++) {
            or1 = await page.evaluate(() => window.__viperPitTest.outround())
            if (!(or1 && or1.active && or1.taunt)) await page.waitForTimeout(40)
        }
        ok(or1 && or1.active && or1.taunt === TAUNT_BY_NAME[kf.name], `the winner taunts over the freeze (${kf.name}: "${or1 && or1.taunt}")`)
        const hpAt = await page.evaluate(() => window.__viperPitTest.state.hp)
        const MAXHP_BY_NAME = Object.fromEntries(ROSTER.map((d) => [d.name, d.hp || 100]))
        const wHp = hpAt[kf.by]
        const expectJudge = wHp >= MAXHP_BY_NAME[kf.name] ? 'PERFECT' : wHp <= 25 ? 'CLUTCH' : null
        ok(or1 && or1.judge === expectJudge, `the judge stamp rides the winner's real HP at the KO (hp ${wHp}/${MAXHP_BY_NAME[kf.name]} -> ${or1 && or1.judge})`)
        ok(or1 && !or1.shown && or1.sub, 'the loser answer is held back behind the taunt (call before response)')
        let or2 = null
        for (let i = 0; i < 40 && !(or2 && or2.shown); i++) {
            or2 = await page.evaluate(() => window.__viperPitTest.outround())
            if (!(or2 && or2.shown)) await page.waitForTimeout(50)
        }
        ok(or2 && or2.shown && or2.sub && / — /.test(or2.sub), `the loser answers a beat later (${or2 && or2.sub})`)
        let released = false
        for (let i = 0; i < 80 && !released; i++) {
            released = await page.evaluate(() => !window.__viperPitTest.koFx().active)
            if (!released) await page.waitForTimeout(50)
        }
        ok(released, 'the letterbox hold releases after the freeze')
        // #2158 — frame-accurate juice gates: the card records its own render
        // frames (koProbe). Wall-clock CDP polling on a loaded box straddles
        // whole animations (winK crawled 0.1->0.3 across 14 wall samples), so
        // every entrance is judged on frames, never on poll spacing. Poll the
        // log until the entrance has settled (the slam is 7 frames; at a few
        // fps that is still seconds of wall time — the cap is generous).
        let kl = []
        for (let i = 0; i < 200; i++) {
            kl = await page.evaluate(() => window.__viperPitTest.koProbe())
            const e = kl[kl.length - 1]
            if (kl.length > 15 && e && e.js <= 1.001 && e.jt === 0 && e.wk >= 0.99 && e.rp >= 0.99) break
            await page.waitForTimeout(50)
        }
        ok(Array.isArray(kl) && kl.length > 15, `the KO card logged its entrance frames (${kl && kl.length})`)
        const wks = kl.filter((e) => e.wk != null).map((e) => e.wk)
        ok(wks.length > 0 && Math.min(...wks) < 0.95 && Math.max(...wks) >= 0.99,
            `the taunt pose blends in over ~10 frames (mid-blend ${Math.min(...wks)} -> held ${Math.max(...wks)})`)
        if (expectJudge) {
            const jsPk = Math.max(...kl.map((e) => e.js))
            const jtPk = Math.max(...kl.map((e) => e.jt))
            ok(jsPk >= 1.5, `the verdict punches in scaled up (peak ${jsPk.toFixed(2)}x across frames)`)
            ok(jtPk >= 0.1, `the screen flashes in the judge colour (peak tint ${jtPk.toFixed(3)})`)
            ok(kl[kl.length - 1].js <= 1.001 && kl[kl.length - 1].jt === 0, 'the verdict settles to 1x with the tint gone')
        }
        if (expectJudge === 'PERFECT') ok(Math.max(...kl.map((e) => e.fl)) > 0.05, `PERFECT flares the crowd phones (peak ${Math.max(...kl.map((e) => e.fl))})`)
        else ok(kl.every((e) => e.fl === 0), `${expectJudge || 'an unjudged'} round must NOT flare the crowd (the flare is PERFECT's privilege)`)
        ok(kl.some((e) => e.rp != null && e.rp < 0.95) && kl.some((e) => e.rp != null && e.rp >= 0.99), 'the answer slides in and settles (~11 frames)')
    }

    // #1106 fighter animation depth: all five idle stances differ in the live
    // cabinet, and hit reactions are directional (front/back/low/overhead).
    {
        const sig = (p) => `${p.lean}|${p.head}|${p.armR}|${p.kneeR}`
        const poses = {}
        for (const id of ['nyx', 'cinder', 'vess', 'riv', 'krax']) {
            await page.evaluate((a) => window.__viperPitTest.setChars(a, 'nyx'), id)
            await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 20000 })
            let p = null
            for (let i = 0; i < 40 && !(p && p.st === 'idle'); i++) {
                p = await page.evaluate(() => window.__viperPitTest.pose(0))
                await page.waitForTimeout(80)
            }
            ok(p && p.st === 'idle', `${id} settles into an idle stance`)
            if (p) poses[id] = sig(p)
        }
        ok(Object.keys(poses).length === 5 && new Set(Object.values(poses)).size === 5,
            `all five idle stances read differently live (${Object.values(poses).join(' ')})`)
        const fightLive = async () => {
            const s0 = await page.evaluate(() => window.__viperPitTest.state)
            if (s0 && s0.phase === 'fight') return
            await page.evaluate(() => window.__viperPitTest.stage(0))
            await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 20000 })
        }
        const matches = (p, kind) => {
            if (!p || p.st !== 'hitstun') return false
            if (kind === 'back') return p.vx * p.facing > 0
            if (kind === 'low') return !!(p.hint && p.hint.low)
            if (kind === 'over') return !!(p.hint && p.hint.high)
            return p.vx * p.facing < 0
        }
        const reaction = async (kind) => {
            let seen = false
            for (let i = 0; i < 90; i++) {
                const p = await page.evaluate((k) => {
                    window.__viperPitTest.forceHit(1, k)
                    return window.__viperPitTest.pose(1)
                }, kind)
                const ph = await page.evaluate(() => window.__viperPitTest.state && window.__viperPitTest.state.phase)
                if (ph !== 'fight' || !matches(p, kind)) { seen = 0; await page.waitForTimeout(30); continue }
                seen++
                if (seen >= 3) {
                    await page.waitForTimeout(80)
                    const fin = await page.evaluate(() => window.__viperPitTest.pose(1))
                    return fin && fin.st === 'hitstun' ? fin : p
                }
                await page.waitForTimeout(30)
            }
            return null
        }
        const front = await reaction('front')
        const back = await reaction('back')
        const low = await reaction('low')
        const over = await reaction('over')
        ok(front && back && low && over, 'front/back/low/overhead hit reactions are all reachable live')
        ok(front && back && sig(front) !== sig(back), `a back hit reads differently from a front hit (${front && sig(front)} vs ${back && sig(back)})`)
        ok(front && low && sig(front) !== sig(low), `a low hit buckles differently from a body hit (${front && sig(front)} vs ${low && sig(low)})`)
        ok(front && over && Math.abs(over.head) > Math.abs(front.head) + 0.1, `an overhead snaps the head back harder (head ${over && over.head} vs ${front && front.head})`)
        await page.evaluate(() => window.__viperPitTest.stage(1))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase !== 'intro', null, { timeout: 20000 })
    }

    // #1106 walk gait (live): a real ArrowRight hold walks NYX — legs visibly
    // alternate, the hips bob, the stride is wide, and the guard arms stay up
    // (the deterministic stride/tempo comparison per fighter is Part A above).
    {
        await page.evaluate(() => window.__viperPitTest.setChars('nyx', 'riv'))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 20000 })
        const walkSamples = async (key, need = 22) => {
            const out = []
            // window widened 14->24 for #2334: with destructible props the CPU's
            // engagement timing legitimately shifts (collecting a dropped orb
            // raises its meter and aggression), so a fixed ~3 s lane can straddle
            // a hitstun. The LAW being sampled — walking out still drives the
            // tighter shuffle stride — is presentation; sampling must not depend
            // on the opponent happening to be passive.
            for (let t = 0; t < 24 && out.length < need; t++) {
                await page.keyboard.down(key)
                for (let i = 0; i < 4; i++) {
                    const p = await page.evaluate(() => window.__viperPitTest.pose(0))
                    if (p && p.st === 'idle' && Math.abs(p.vx) > 0.01) out.push(p)
                    await page.waitForTimeout(40)
                }
                await page.keyboard.up(key)
                await page.waitForTimeout(60)
            }
            return out
        }
        const range = (s, k) => (s.length ? Math.max(...s.map((p) => p[k])) - Math.min(...s.map((p) => p[k])) : 0)
        const mean = (s, k) => (s.length ? s.reduce((a, p) => a + p[k], 0) / s.length : 0)
        // back-walk first (#2334): the fresh fight puts the CPU far away, so the
        // tighter-shuffle law gets its samples before engagement; the forward
        // walk closes distance and inherits whatever the bout turns into.
        const back = await walkSamples('ArrowLeft')
        ok(back.length >= 6 && range(back, 'legR') > 0.4,
            `walking out still drives the shuffle stride (${back.length} samples, ${back.length ? range(back, 'legR').toFixed(3) : '-'} swing)`)
        const fwd = await walkSamples('ArrowRight')
        ok(fwd.length >= 6, `NYX walks on real input (${fwd.length} walked samples)`)
        ok(fwd.filter((p) => Math.abs(p.legR - p.legL) > 0.1).length >= 4,
            `the live walk drives alternating legs (${fwd.filter((p) => Math.abs(p.legR - p.legL) > 0.1).length}/${fwd.length} samples mid-stride)`)
        ok(range(fwd, 'hipY') > 0.01, `the stride bobs the hips live (${range(fwd, 'hipY').toFixed(3)})`)
        ok(range(fwd, 'legR') > 0.4, `the stride swings the legs live (${range(fwd, 'legR').toFixed(3)})`)
        ok(mean(fwd, 'armR') < -0.47, `the guard arm stays raised while walking (mean armR ${mean(fwd, 'armR').toFixed(3)})`)
        await page.evaluate(() => window.__viperPitTest.setChars('riv', 'nyx'))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 20000 })
    }

    // #2334 props live: the engine snapshot, the GL layer, and a REAL CPU bout
    // smashing the furniture — presentation fed by the sim, no forced seams.
    {
        await page.evaluate(() => window.__viperPitTest.setChars('cinder', 'riv'))
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 20000 })
        const p0 = await page.evaluate(() => window.__viperPitTest.props())
        ok(p0 && p0.props.length >= 4, `live props snapshot — the pit stands furnished (${p0 && p0.props.length} props)`)
        const pool0 = await page.evaluate(() => window.__viperPitTest.shieldFx())
        ok(pool0 && p0 && pool0.propsLive === p0.props.length, `the GL scene carries one mesh per engine prop (${pool0 && pool0.propsLive})`)
        let sawBreak = 0
        let breaksFed = 0
        let sawOrbView = false
        let rounds = 0
        while (rounds < 3 && !(sawBreak >= 2 && sawOrbView)) {
            const until = Date.now() + 20000
            while (Date.now() < until && !(sawBreak >= 2 && sawOrbView)) {
                await page.waitForTimeout(250)
                const pN = await page.evaluate(() => window.__viperPitTest.props())
                if (!pN || pN.props.length === 0) break
                const fxN = await page.evaluate(() => window.__viperPitTest.shieldFx())
                const broke = pN.props.filter((x) => x.broken).length
                if (broke > sawBreak) sawBreak = broke
                breaksFed = Math.max(breaksFed, fxN ? fxN.breaksTotal : 0)
                if (pN.orbs.length > 0 && fxN && fxN.orbsLive > 0) sawOrbView = true
            }
            const st = await page.evaluate(() => window.__viperPitTest.state)
            if (st && st.phase === 'done') {
                await page.evaluate(() => window.__viperPitTest.setChars('cinder', 'riv'))
                try {
                    await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 15000 })
                } catch { /* attract or a stall: next round handles it */ }
            }
            rounds++
        }
        ok(sawBreak >= 2, `real CPU play smashes the furniture (${sawBreak} props down across ${rounds || 1} bout${rounds === 1 ? '' : 's'})`)
        ok(breaksFed >= sawBreak, `every break fed the presentation pool (${breaksFed} fx for ${sawBreak} breaks)`)
        if (!sawOrbView) {
            // #11930 — a point-blank break is banked the same tick by the
            // engine's meter rule (any overlapping body collects), so real
            // play can drop orbs this gate's 250 ms polls never see — the
            // rule is right; the observation was not. Force ONE far drop
            // through the real damage path and watch the float it must show:
            // an orb that lives has to spawn its view in the GL pool.
            let forced = null
            for (let attempt = 0; attempt < 3 && !sawOrbView; attempt++) {
                await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 15000 }).catch(() => { })
                forced = await page.evaluate(() => window.__viperPitTest.loot())
                if (!forced) { await page.evaluate(() => window.__viperPitTest.setChars('cinder', 'riv')); await page.waitForTimeout(500); continue }
                const tF = Date.now()
                while (Date.now() - tF < 6000 && !sawOrbView) {
                    await page.waitForTimeout(60)
                    const pN = await page.evaluate(() => window.__viperPitTest.props())
                    const fxN = await page.evaluate(() => window.__viperPitTest.shieldFx())
                    if (pN && pN.orbs.length > 0 && fxN && fxN.orbsLive > 0) sawOrbView = true
                }
            }
            if (forced) console.log(`  (orb-view gate: forced far drop #${forced.id} at x=${forced.x.toFixed(2)}, ${forced.dist} from the nearest body)`)
        }
        ok(sawOrbView, 'dropped loot floats in the GL pool (orb views spawn from engine orbs)')
    }

    // #3144 juice law — the primary action answers inside the window. Seeded
    // through the contract exactly as the juice audit does: PREP's phase walk
    // only clears the 150-tick round intro because state() now exposes phase,
    // and the real Space press (the pad's "a") must start the swing AND
    // schedule its snap within ~12 frames. This is the audit's own
    // instrument, gated to pass.
    {
        const juice = await page.evaluate(async () => {
            const g = window.__game
            const waits = ['banner', 'attract', 'intro', 'ready', 'menu', 'start', 'over', 'gameover', 'game over', 'select', 'choose', 'levelup', 'level up', 'pause', 'paused', 'dying', 'respawn', 'brief', 'story']
            let phase = ''
            for (const n of [0, 90, 180, 270, 360]) {
                g.reset(7)
                if (n > 0) g.step({}, n)
                g.release()
                const s = g.state()
                phase = String(s.phase || '')
                if (!s.done && !waits.includes(phase)) break
            }
            const s0 = window.__audioSfx()
            const key = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c === 'Space' ? ' ' : c, bubbles: true }))
            key('keydown', 'Space')
            let sawPunch = false
            for (let i = 0; i < 12; i++) {
                await new Promise((r) => requestAnimationFrame(r))
                const s = g.state()
                if (s.fighters && s.fighters[0].st === 'attack') sawPunch = true
            }
            key('keyup', 'Space')
            return { phase, sawPunch, sfx: window.__audioSfx() - s0 }
        })
        ok(juice.phase === 'fight', `state() exposes phase — the audit's PREP clears the round intro (${juice.phase})`)
        ok(juice.sawPunch, `Space drives a real attack post-intro (${juice.phase})`)
        ok(juice.sfx > 0, `juice #3144: 'a' answers with a swing sound (${juice.sfx} sfx in the press window)`)
    }

    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    const pausedVisible = await page.evaluate(() => !!document.body.innerText.match(/VIPER PIT|RESUME|PAUSED|CONTROL/i))
    ok(pausedVisible, '?/Esc opens the pause overlay')
    await page.keyboard.press('Escape')

    // #11825 — loss stakes: the CONTINUE countdown and the real GAME OVER.
    // A fresh page walks a fresh ladder run through every ending with real
    // input: continue by key, expiry by the clock, out-of-budget straight to
    // GAME OVER, and the cabinet return.
    // The match is best-of-3: the loss lands on the SECOND round KO, so the
    // walk KOs whenever the phase is 'fight' and polls until 'done' (the
    // engine's ko/intro freezes run ~2.8 s + ~2.5 s per cycle).
    const loseMatch = async (pg) => {
        for (let g = 0; g < 14; g++) {
            const st = await pg.evaluate(() => window.__viperPitTest.state)
            if (!st) { await pg.waitForTimeout(400); continue }
            if (st.phase === 'done') return true
            if (st.phase === 'fight') await pg.evaluate(() => window.__viperPitTest.forceLoss())
            await pg.waitForTimeout(900)
        }
        const st = await pg.evaluate(() => window.__viperPitTest.state)
        return !!st && st.phase === 'done'
    }
    {
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForFunction(() => document.querySelector('canvas[data-viperpit-stage]') && window.__viperPitTest, null, { timeout: 15000 })
        await page.keyboard.press('Digit1') // attract -> select
        await page.waitForTimeout(250)
        await page.keyboard.press('Space') // pick -> ladder rung 1
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const hpStart = (await page.evaluate(() => window.__viperPitTest.state)).hp[0]
        const ls0 = await page.evaluate(() => window.__viperPitTest.lossStakes())
        ok(ls0.left === 3 && !ls0.pending && ls0.ladderIdx === 0, `a new ladder run carries the full continue budget (${ls0.left} left, rung ${ls0.ladderIdx + 1})`)
        // --- continue path: lose the match, the card arms, a real key inserts it ---
        await page.evaluate(() => window.__viperPitTest.setContinues(2))
        ok(await loseMatch(page), 'the ladder match ends on the second round loss (phase done)')
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().pending, null, { timeout: 6000 })
        const ls1 = await page.evaluate(() => window.__viperPitTest.lossStakes())
        ok(ls1.pending && ls1.left === 2 && ls1.remainMs > 6000 && ls1.remainMs <= 9000,
            `a lost match arms the CONTINUE countdown instead of rematching (${(ls1.remainMs / 1000).toFixed(1)}s on the clock, budget ${ls1.left})`)
        await page.keyboard.press('KeyZ') // any key = insert the continue
        await page.waitForFunction(() => { const s = window.__viperPitTest.lossStakes(); return !s.pending && s.phase !== 'done' }, null, { timeout: 6000 })
        const ls2 = await page.evaluate(() => window.__viperPitTest.lossStakes())
        const st2 = await page.evaluate(() => window.__viperPitTest.state)
        ok(ls2.left === 1 && ls2.ladderIdx === 0 && st2.hp[0] === hpStart,
            `the key resumed the SAME rung at full health (budget ${ls2.left}, hp ${st2.hp[0]}/${hpStart})`)
        // --- expiry path: lose, let the clock run out -> GAME OVER ---
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        await page.evaluate(() => window.__viperPitTest.setContinues(1))
        ok(await loseMatch(page), 'the second lost match also reaches done')
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().pending, null, { timeout: 6000 })
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().screen === 'gameover', null, { timeout: 15000 })
        const ls3 = await page.evaluate(() => window.__viperPitTest.lossStakes())
        ok(ls3.screen === 'gameover' && ls3.left === 1 && !ls3.pending,
            `letting the countdown run out ends the run at GAME OVER (budget kept: ${ls3.left})`)
        await page.keyboard.press('Space') // any key -> the cabinet
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().screen === 'select', null, { timeout: 5000 })
        ok(true, 'GAME OVER returns to the cabinet on a key')
        // --- out-of-budget path: zero continues, a loss skips the card ---
        await page.keyboard.press('Space') // pick -> fresh run (budget resets)
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const ls4 = await page.evaluate(() => window.__viperPitTest.lossStakes())
        ok(ls4.left === 3 && ls4.ladderIdx === 0, `the next run starts with a full budget again (${ls4.left} left)`)
        await page.evaluate(() => window.__viperPitTest.setContinues(0))
        ok(await loseMatch(page), 'the zero-budget loss also reaches done')
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().screen === 'gameover', null, { timeout: 12000 })
        const ls5 = await page.evaluate(() => window.__viperPitTest.lossStakes())
        ok(!ls5.pending && ls5.screen === 'gameover' && ls5.left === 0,
            `a loss with zero continues left never shows the card — straight to GAME OVER (budget ${ls5.left})`)
        await page.keyboard.press('Space')
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().screen === 'select', null, { timeout: 5000 })
    }

    // #11853 — the climb's arena law, live: rung 1 opens in the alley, a real
    // match win escalates the climb to rung 2's own pit, the continue keeps the
    // rematch on the same pit, and the deep rungs carry the docks and the
    // boss's namesake cage — all read off fx().id + the bed, on a fresh run.
    {
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForFunction(() => document.querySelector('canvas[data-viperpit-stage]') && window.__viperPitTest, null, { timeout: 15000 })
        await page.keyboard.press('Digit1') // attract -> select
        await page.waitForTimeout(250)
        await page.keyboard.press('Space') // pick -> ladder rung 1
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const at = async () => {
            const f = await page.evaluate(() => window.__viperPitTest.fx())
            const s = await page.evaluate(() => window.__viperPitTest.state)
            return { id: f && f.id, bed: s && s.bed }
        }
        const a0 = await at()
        ok(a0.id === 'alley' && a0.bed === 'viperAlley', `rung 1 opens in the alley (${a0.id}, bed ${a0.bed})`)
        // win the match for real — the climb must escalate spatially
        let cst = await page.evaluate(() => window.__viperPitTest.state)
        let cguard = 0
        while (cguard++ < 8 && cst.wins[0] < 2 && cst.phase !== 'done') {
            await page.evaluate(() => window.__viperPitTest.koP2())
            await page.waitForTimeout(3300)
            cst = await page.evaluate(() => window.__viperPitTest.state)
        }
        ok(cst.wins[0] >= 2 || cst.phase === 'done', `the rung-1 match is won for real (wins ${cst.wins.join('-')})`)
        // the verdict beat plays, then the next rung's fight starts (retryTimer ~2.6s)
        await page.waitForFunction(() => window.__viperPitTest.fx() && window.__viperPitTest.fx().id === 'subway', null, { timeout: 15000 })
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const a1 = await at()
        ok(a1.id === 'subway' && a1.bed === 'viperSubway', `the win escalated the climb to rung 2's own pit (${a1.id}, bed ${a1.bed})`)
        // lose on purpose; the continue must keep the rematch on the same pit
        await page.evaluate(() => window.__viperPitTest.setContinues(2))
        ok(await loseMatch(page), 'the rung-2 match ends on a loss')
        await page.waitForFunction(() => window.__viperPitTest.lossStakes().pending, null, { timeout: 6000 })
        await page.keyboard.press('KeyZ') // any key = insert the continue
        await page.waitForFunction(() => { const s = window.__viperPitTest.lossStakes(); return !s.pending && s.phase !== 'done' }, null, { timeout: 6000 })
        const a2 = await at()
        ok(a2.id === 'subway' && a2.bed === 'viperSubway', `the continue resumed the SAME rung on the SAME pit (${a2.id})`)
        // the deep rungs: RIV's docks, and KRAX in his own namesake cage
        await page.evaluate(() => window.__viperPitTest.rung(3))
        await page.waitForFunction(() => window.__viperPitTest.fx() && window.__viperPitTest.fx().id === 'docks', null, { timeout: 15000 })
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const a3 = await at()
        ok(a3.id === 'docks' && a3.bed === 'viperDocks', `rung 4 fights the docks (${a3.id}, bed ${a3.bed})`)
        await page.evaluate(() => window.__viperPitTest.rung(4))
        await page.waitForFunction(() => window.__viperPitTest.fx() && window.__viperPitTest.fx().id === 'pit', null, { timeout: 15000 })
        await page.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const a4 = await at()
        ok(a4.id === 'pit' && a4.bed === 'viperPit', `the boss rung carries THE PIT — the game's namesake (${a4.id}, bed ${a4.bed})`)
    }

    // #11804 scout r41 — the glass pad keeps the heavy verbs: on a real phone
    // viewport the HP/HK buttons sit beside the actzone and real taps reach the
    // sim as heavy punch / heavy kick, the codes the engine's throw gate reads.
    {
        const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
        phone.on('pageerror', (err) => errors.push(String(err)))
        phone.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text())) errors.push(msg.text()) })
        await phone.goto(URL, { waitUntil: 'networkidle' })
        await phone.waitForFunction(() => document.querySelector('canvas[data-viperpit-stage]') && window.__viperPitTest, null, { timeout: 15000 })
        await phone.touchscreen.tap(195, 300)
        await phone.waitForFunction(() => { const s = window.__viperPitTest.selectInfo(); return s && s.portraits >= 5 }, null, { timeout: 10000 })
        const pr = await phone.evaluate(() => window.__viperPitTest.cardRects())
        const pb = await phone.evaluate(() => { const cv = document.querySelector('canvas[data-viperpit-hud]'); const r = cv.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cw: cv.width, ch: cv.height } })
        const p0 = pr[0]
        const ptx = pb.x + (p0.x + p0.w / 2) * (pb.w / pb.cw)
        const pty = pb.y + (p0.y + p0.h / 2) * (pb.h / pb.ch)
        await phone.touchscreen.tap(ptx, pty)
        await phone.waitForTimeout(450)
        await phone.touchscreen.tap(ptx, pty)
        await phone.waitForFunction(() => window.__viperPitTest.state && window.__viperPitTest.state.phase === 'fight', null, { timeout: 12000 })
        const pinv = await phone.evaluate(() => {
            const out = []
            document.querySelectorAll('[data-vc]').forEach((el) => {
                const r = el.getBoundingClientRect()
                if (r.width > 0) out.push({ vc: el.getAttribute('data-vc'), key: el.getAttribute('data-key'), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) })
            })
            return out
        })
        const pc = pinv.find((e) => e.vc === 'c')
        const pd = pinv.find((e) => e.vc === 'd')
        ok(!!pc && pc.key === 'KeyK' && !!pd && pd.key === 'KeyI', `phone pad carries HP (KeyK) and HK (KeyI) beside the actzone (${pc ? pc.key : '-'} / ${pd ? pd.key : '-'})`)
        // #13245 scout r42 — the portrait fit law as data: a long line shrinks
        // toward the width, a short name keeps its size, and a tag too long for
        // a tile reports under the floor so the card drops it instead of printing
        // noise the neighbouring tiles collide with.
        const fitRes = await phone.evaluate(() => {
            const f = window.__viperPitTest.fit
            return {
                title: f('VIPER PIT', 92, 390 * 0.92),
                name: f('RIV', 18.5, 66, 0),
                tag: f('Money never sleeps, and neither do my knuckles.', 11.8, 66, 0),
            }
        })
        ok(fitRes.title < 92 && fitRes.title >= 8, `the attract title shrinks onto the portrait width (${fitRes.title.toFixed(1)}px of a 92px request, floor respected)`)
        ok(fitRes.name === 18.5, `a short card name keeps its size on a phone tile (${fitRes.name}px)`)
        ok(fitRes.tag > 0 && fitRes.tag < 8, `a tag too long for the tile reports under the floor — the card drops it (${fitRes.tag.toFixed(1)}px < 8)`)
        // #11930 — the engine eats attack presses while a fighter is stunned,
        // downed or between rounds (the rule, not a flake: a press only lands
        // from an actionable stance), so a blind tap failed this gate whenever
        // the CPU happened to be pressuring the passive seat. Each attempt
        // now waits for an actionable stance first, then taps for real.
        const watchMove = async (pos, want) => {
            for (let i = 0; i < 6; i++) {
                let ready = false
                const tR = Date.now()
                while (Date.now() - tR < 6000) {
                    const s = await phone.evaluate(() => window.__viperPitTest.state)
                    if (s && s.phase === 'fight' && s.st[0] === 'idle') { ready = true; break }
                    await phone.waitForTimeout(60)
                }
                if (!ready) continue
                await phone.touchscreen.tap(pos.x, pos.y)
                const t0 = Date.now()
                while (Date.now() - t0 < 900) {
                    const s = await phone.evaluate(() => window.__viperPitTest.state)
                    if (s && s.st && s.st[0] === want) return true
                    await phone.waitForTimeout(60)
                }
            }
            return false
        }
        ok(await watchMove(pc, 'hp'), 'a real tap on HP reaches the sim as heavy punch')
        ok(await watchMove(pd, 'hk'), 'a real tap on HK reaches the sim as heavy kick')
        // #11825 — on the phone the CONTINUE card is a tap away: a real tap
        // on the pit inserts the continue (the coin-op decision on glass).
        await phone.evaluate(() => window.__viperPitTest.setContinues(1))
        ok(await loseMatch(phone), 'the phone ladder match reaches done on the round losses')
        await phone.waitForFunction(() => window.__viperPitTest.lossStakes().pending, null, { timeout: 8000 })
        await phone.touchscreen.tap(195, 380)
        await phone.waitForFunction(() => { const s = window.__viperPitTest.lossStakes(); return !s.pending && s.screen === 'play' }, null, { timeout: 6000 })
        const pLS = await phone.evaluate(() => window.__viperPitTest.lossStakes())
        ok(pLS.left === 0 && pLS.screen === 'play' && pLS.phase !== 'done',
            `a real tap on the phone inserted the continue (budget ${pLS.left} left, the fight resumed)`)
        await phone.close()
    }

    ok(errors.length === 0, `zero page errors (${errors.slice(0, 2).join(' | ') || 'clean'})`)
    await browser.close()
}

console.log(`viperpitcheck: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
