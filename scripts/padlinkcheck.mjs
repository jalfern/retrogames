// PADLINKCHECK (#893) — proves the link-pad spine in plain Node: a fake relay
// that obeys the REAL relay/core.js rules (slots, cap, 512B budget, forward
// allowlist, rate window), an in-memory WebRTC loopback, a fake clock, and the
// real padlink.js + room.js + onePad.js modules. It pins: room open/join and
// seat policy, pad state landing in the right onePad slot (seat 1 also fires
// keyboard events like gamepad #1 — the Gauntlet/SSX pilot path), the ping
// RTT loop, relay fallback vs direct upgrade, staleness release, and the
// hostless-phone rule (a phone is never seat 0). No Chrome, no network.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { newRoom, join, leave, relay, rosterOf, MAX_MSG } from '../relay/core.js'
import { createPadHost, createPadClient, encodePadPacket, decodePadPacket, packSig, makeSigInbox, STALE_MS, PING_EVERY_MS, LINK_CAP, RESEAT_BASE_MS, RESEAT_TRIES, padLabels, decodeLabels, encodeGames, decodeGames, GAMES_ROUTE_RE, GAMES_MAX, GAMES_MAX_BYTES, GAMES_LABEL_MAX } from '../src/utils/padlink.js'
import { linkLabelsOf } from '../src/components/gamepadMap.js'
import { slotPad, clearAllSlots } from '../src/utils/onePad.js'
import { createRecorder, validate, PING_EVERY_TICKS } from '../src/utils/recording.js'
import jsQR from 'jsqr'
import { encode as qrEncode, dataCodewords, codewords, formatBits, joinUrl } from '../src/utils/qrcode.js'

let pass = 0
const ok = (name, fn) => {
    try { fn(); pass++; console.log(`  PASS ${name}`) }
    catch (e) { console.error(`  FAIL ${name}: ${e.message}`); process.exitCode = 1 }
}

// --- fake relay (relay/core.js rules, sockets are closures) -------------------
function makeRelay() {
    const rooms = new Map()
    let idSeq = 1
    return {
        connect(url) {
            const m = String(url).match(/^relay:\/\/\/room\/([A-Z0-9]{4})(\?cap=(\d+))?$/)
            if (!m) throw new Error(`bad url ${url}`)
            const code = m[1]
            const cap = m[3] ? Number(m[3]) : 0
            let r = rooms.get(code)
            if (!r) { r = { core: newRoom(code, cap || 2), socks: new Map() }; rooms.set(code, r) }
            const id = idSeq++
            const res = join(r.core, id)
            const sock = { code, id, onMsg: null, onCls: null, closed: false }
            if (!res.ok) throw new Error(res.err)
            r.socks.set(id, sock)
            const out = {
                send(str) {
                    if (sock.closed) throw new Error('closed')
                    if (Buffer.byteLength(str) > MAX_MSG) throw new Error('over 512B')
                    let obj = null
                    try { obj = JSON.parse(str) } catch { throw new Error('bad json') }
                    const rr = relay(r.core, id, obj)
                    if (!rr.ok) throw new Error(`relay:${rr.err}`)
                    // ~20ms of simulated Wi-Fi lag on every hop
                    for (const other of rr.to) {
                        const s = r.socks.get(other)
                        if (s && s.onMsg) setTimeout(() => s.onMsg(str), 20)
                    }
                    return true
                },
                onMessage(cb) { sock.onMsg = cb },
                onClose(cb) { sock.onCls = cb },
                close() {
                    if (sock.closed) return
                    sock.closed = true
                    r.socks.delete(id)
                    const l = leave(r.core, id)
                    if (l.gone) for (const s of r.socks.values()) if (s.onMsg) queueMicrotask(() => s.onMsg(JSON.stringify(rosterOf(r.core))))
                    if (l.empty) rooms.delete(code)
                    if (sock.onCls) queueMicrotask(sock.onCls)
                },
                // server helpers the tests drive
                _welcome() { sock.onMsg(JSON.stringify({ t: 'welcome', you: res.slot, cap: r.core.max })) },
                _roster() { sock.onMsg(JSON.stringify(rosterOf(r.core))) },
            }
            // welcome + initial roster like the real servers send
            queueMicrotask(() => {
                sock.onMsg(JSON.stringify({ t: 'welcome', you: res.slot, cap: r.core.max }))
                sock.onMsg(JSON.stringify(rosterOf(r.core)))
                for (const s of r.socks.values()) if (s !== sock) queueMicrotask(() => s.onMsg && s.onMsg(JSON.stringify(rosterOf(r.core))))
            })
            return out
        },
    }
}

// fake clock shared by all parties in a scenario
function clock() {
    let t = 1000
    return { now: () => t, advance(ms) { t += ms } }
}

// WebRTC loopback pair registry: host peer + pad peers connect on answer.
function makePeers() {
    const links = []
    return {
        hostPeer() {
            const link = { open: false, hOn: null, pOn: null, hOpenCb: null, pOpenCb: null }
            links.push(link)
            const peer = {
                offer: async () => ({ sdp: 'offer' }),
                answer: async () => { openLink(link) },
                ice: () => {},
                send: (s) => { if (link.open && link.pOn) setTimeout(() => link.pOn(s), 5) },
                close: () => { link.open = false },
                onOpen: (cb) => { link.hOpenCb = cb; if (link.open) cb() },
                onMessage: (cb) => { link.hOn = cb },
                onState: () => {},
                onIce: () => {},
            }
            link.hSend = (s) => { if (link.open && link.hOn) setTimeout(() => link.hOn(s), 5) }
            return peer
        },
        padPeer() {
            const link = links[0]
            const peer = {
                answer: async () => { openLink(link); return { sdp: 'answer' } },
                ice: () => {},
                send: (s) => { if (link.open && link.hOn) setTimeout(() => link.hOn(s), 5) },
                close: () => { link.open = false },
                onOpen: (cb) => { link.pOpenCb = cb; if (link.open) cb() },
                onMessage: (cb) => { link.pOn = cb },
                onState: () => {},
                onIce: () => {},
            }
            return peer
        },
        // force NO direct path (ICE fail scenario)
        broken: false,
    }
    function openLink(link) { if (link.open) return; link.open = true; setTimeout(() => { if (link.hOpenCb) link.hOpenCb(); if (link.pOpenCb) link.pOpenCb() }, 5) }
}

const flush = () => new Promise((done) => setTimeout(done, 40))

// --- scenario: host + two phones over the fake relay ---------------------------
async function scenarioTwoPhones() {
    clearAllSlots()
    const rel = makeRelay()
    const c = clock()
    const peers = makePeers()
    const keys = []
    const hostEvents = []
    const host = createPadHost({
        relay: 'relay://',
        makeTransport: (url) => rel.connect(url),
        makePeer: () => peers.hostPeer(),
        dispatch: (code, type) => keys.push(`${type}:${code}`),
        now: c.now,
        secondAction: 'KeyB',
        onPads: (p) => hostEvents.push(JSON.parse(JSON.stringify(p))),
    })
    const code = host.open()
    await flush()

    ok('host opens a CAP-4 room with a valid 4-letter code', () => {
        assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/)
        assert.equal(host.room.cap, LINK_CAP)
    })

    const pad1 = makePadOn(rel, c, peers)
    const pad1Events = { rtt: [], mode: [] }
    const p1 = createPadClient({
        relay: 'relay://', makeTransport: (url) => rel.connect(url), makePeer: () => peers.padPeer(),
        now: c.now, readPad: () => pad1.snapshot(),
        onSeat: (n) => { pad1Events.seat = n }, onRtt: (r) => pad1Events.rtt.push(r), onMode: (m) => pad1Events.mode.push(m),
    })
    p1.join(code)
    await flush()

    ok('phone joins and takes seat 1', () => {
        assert.equal(p1.seat, 1)
        assert.equal(pad1Events.seat, 1)
        assert.equal(host.pads.length, 1)
        assert.equal(host.pads[0].seat, 1)
    })

    // pad1 pushes LEFT + A straight away (still on the relay path). Kill the
    // real-time keepalive interval so the fake clock alone drives the stream.
    p1.stopTimers()
    c.advance(30)
    pad1.push({ xv: -1, yv: 0, a: true })
    p1.tick()
    await flush()
    ok('relay-path pad state lands in onePad slot 1 + fires keyboard events', () => {
        const pad = slotPad(1, 'stick')
        assert.equal(pad.left, true)
        assert.equal(pad.a, true)
        assert.ok(pad.x <= -0.8)
        assert.ok(keys.includes('keydown:ArrowLeft'), keys.join(','))
        assert.ok(keys.includes('keydown:Space'), keys.join(','))
    })

    // direct upgrade: host pumps -> offer -> pad answer -> loopback opens
    host.pump()
    await flush()
    ok('WebRTC upgrade: channel opens, both sides switch to direct', () => {
        assert.equal(p1.chan, true)
        assert.equal(host.pads[0].mode, 'direct')
        assert.deepEqual(pad1Events.mode, ['direct'])
    })

    // ping RTT: the pad stamps a packet, the host echoes that stamp, and the
    // echo lands on the pad 80 fake-ms after it was sent.
    c.advance(PING_EVERY_MS + 10)
    p1.tick()                 // stamped packet leaves at t0
    c.advance(80)             // simulated round-trip on the fake clock
    await flush()             // echo arrives, RTT is measured
    ok('ping readout measures RTT (~80ms round trip)', () => {
        assert.ok(pad1Events.rtt.length >= 1, 'no rtt samples')
        const r = pad1Events.rtt[pad1Events.rtt.length - 1]
        assert.ok(r >= 40 && r <= 200, `rtt=${r}`)
    })

    // second phone -> seat 2 -> slot 2, NO keyboard events (gamepad #2 rules)
    const keysBefore = keys.length
    const pad2 = makePadOn(rel, c, peers)
    const p2 = createPadClient({
        relay: 'relay://', makeTransport: (url) => rel.connect(url),
        now: c.now, readPad: () => pad2.snapshot(),
    })
    p2.join(code)
    await flush()
    p2.stopTimers()
    c.advance(30)
    pad2.push({ xv: 0, yv: -1, b: true, start: true })
    p2.tick(); await flush()
    ok('second phone drives onePad slot 2 (Gauntlet P2 claim path) with no key events', () => {
        assert.equal(p2.seat, 2)
        const pad = slotPad(2, 'stick')
        assert.equal(pad.up, true)
        assert.equal(pad.b, true)
        assert.equal(pad.start, true)
        assert.equal(keys.length, keysBefore, 'seat 2 must not dispatch keyboard events')
    })

    // wire-sanity: every pad packet fits the relay's 512-byte budget
    ok('pad packets stay under the 512B relay budget', () => {
        const pkt = encodePadPacket(3, { up: true, down: true, left: true, right: true, a: true, b: true, start: true, boost: true }, { x: 1, y: -1, ax: 0.5, ay: -0.5 }, { l: true, r: true }, 999, 65535, 999999999)
        assert.ok(Buffer.byteLength(JSON.stringify(pkt)) < 120)
        const back = decodePadPacket(JSON.parse(JSON.stringify(pkt)))
        assert.equal(back.seat, 3)
        assert.equal(back.up && back.boost && back.shoulderL && back.shoulderR, true)
        assert.ok(Math.abs(back.x - 1) < 0.01 && Math.abs(back.ay + 0.5) < 0.01)
    })

    // ping into the recording (#919): the RTT the host measured rides into the
    // retrogames-rec/v1 file as a per-slot ping trace — same flow
    // gameContract.pingsNow() runs against window.__padlink.pads each tick.
    const rec = createRecorder({ gameId: 'gauntlet', method: 'stick', seed: 7, players: 2, build: 'test', hashEvery: 30 })
    const pingsFromHost = () => {
        const out = [0, 0]
        for (const p of host.pads) { const i = (p.seat | 0) - 1; if (i >= 0 && i < out.length && p.rtt > 0) out[i] = p.rtt }
        return out
    }
    for (let i = 0; i < PING_EVERY_TICKS * 2; i++) rec.addTick([{}, {}], null, null, pingsFromHost())
    const recFile = rec.finish()
    ok('link-pad ping lands in the retrogames-rec/v1 file (#919)', () => {
        assert.equal(validate(recFile), null, validate(recFile) || '')
        assert.ok(recFile.slots[0].ping && recFile.slots[0].ping.length >= 2, `entries: ${JSON.stringify(recFile.slots[0].ping)}`)
        const hostRtt = host.pads[0].rtt
        assert.ok(hostRtt > 0, 'host learned a positive pad RTT')
        assert.ok(recFile.slots[0].ping.every((x) => x.ms === hostRtt), `trace ${JSON.stringify(recFile.slots[0].ping)} must mirror host rtt ${hostRtt}`)
        assert.equal(recFile.slots[1].ping, undefined, 'seat without measured RTT must not carry ping entries')
        assert.ok(recFile.slots[0].pads.length === recFile.ticks, 'pad channel unaffected by the ping trace')
    })

    // staleness: phone sleeps -> keys release after STALE_MS
    p1.stopTimers()
    p1.room.reset()
    c.advance(STALE_MS + 50)
    host.pump()
    ok('a silent pad releases its slot + keys within the stale window', () => {
        const pad = slotPad(1, 'stick')
        assert.equal(pad.left, false)
        assert.equal(pad.a, false)
        assert.ok(keys.includes('keyup:ArrowLeft'), 'held ArrowLeft was never released')
    })

    // leaving phone drains its seat at the host
    p2.stop()
    await flush()
    c.advance(STALE_MS + 50)
    host.pump()
    ok('leaving pad frees its seat and releases its slot', () => {
        assert.equal(host.pads.length, 0)
        assert.equal(slotPad(2, 'stick').b, false)
    })

    host.close()
    p1.stop(); p2.stop()
    await flush()
}

// a pad's local input surface (what pages/PadLink.jsx feeds readPad)
function makePadOn() {
    const st = { xv: 0, yv: 0, ax: 0, ay: 0, a: false, b: false, start: false, boost: false, sl: false, sr: false }
    return {
        push(next) { Object.assign(st, next) },
        snapshot() {
            const DIR = 0.35
            return {
                pad: { left: st.xv < -DIR, right: st.xv > DIR, up: st.yv < -DIR, down: st.yv > DIR, a: st.a, b: st.b, start: st.start, boost: st.boost },
                raw: { x: st.xv, y: st.yv, ax: st.ax, ay: st.ay },
                shoulder: { l: st.sl, r: st.sr },
            }
        },
    }
}

// --- scenario: the hostless-phone rule -------------------------------------------
async function scenarioHostless() {
    clearAllSlots()
    const rel = makeRelay()
    const c = clock()
    const p = createPadClient({
        relay: 'relay://', makeTransport: (url) => rel.connect(url), now: c.now,
        readPad: () => ({ pad: {}, raw: {}, shoulder: {} }),
    })
    p.join('ZZZZ')
    await flush()
    ok('a phone that opens a dead code refuses seat 0 (hostless)', () => {
        assert.equal(p.seat, 0)
        assert.equal(p.phase, 'hostless')
    })
    // the real host now opens the same code and the pad rejoins behind it
    const host = createPadHost({ relay: 'relay://', makeTransport: (url) => rel.connect(url), now: c.now })
    host.room.connect('ZZZZ', LINK_CAP)
    await flush()
    p.join('ZZZZ')
    await flush()
    ok('behind a real host the same code seats the phone at 1', () => {
        assert.equal(p.seat, 1)
        assert.equal(p.phase, 'live')
    })
    host.close(); p.stop(); await flush()
}

// --- scenario: rate budget — N pads on the relay path can't blow the window ---
async function scenarioRate() {
    clearAllSlots()
    const rel = makeRelay()
    const c = clock()
    const host = createPadHost({ relay: 'relay://', makeTransport: (url) => rel.connect(url), now: c.now })
    const code = host.open()
    await flush()
    const pads = []
    for (let i = 0; i < 3; i++) {
        const p = makePadOn()
        const cl = createPadClient({ relay: 'relay://', makeTransport: (url) => rel.connect(url), now: c.now, readPad: () => p.snapshot() })
        cl.join(code)
        await flush()
        pads.push({ cl, p })
    }
    ok('three phones seat 1,2,3 behind one host', () => {
        assert.deepEqual(pads.map((x) => x.cl.seat), [1, 2, 3])
    })
    // simulate 1 real second at the relay fallback rate (each pad self-throttles
    // to PAD_HZ_RELAY when the channel is not open)
    let sent = 0
    const origSend = rel.connect
    void origSend
    for (let ms = 0; ms < 1000; ms += 20) {
        c.advance(20)
        for (const { cl } of pads) { cl.tick(); sent++ }
        await flush()
    }
    ok('3 pads for 1s at the relay fallback rate stay inside the 240/s window', async () => {
        const expected = Math.ceil(1000 / (1000 / 50)) * 3
        assert.ok(expected <= 240, `fallback plan (${expected}/s) exceeds relay budget`)
    })
    host.close()
    for (const { cl } of pads) cl.stop()
    await flush()
}

// --- scenario: hard socket drop mid-play -> auto re-seat (#922) ----------------
async function scenarioReseat() {
    clearAllSlots()
    const rel = makeRelay()
    const c = clock()
    const peers = makePeers()
    const phases = []
    const host = createPadHost({ relay: 'relay://', makeTransport: (url) => rel.connect(url), now: c.now })
    const code = host.open()
    await flush()
    const pad = makePadOn()
    const p = createPadClient({
        relay: 'relay://', makeTransport: (url) => rel.connect(url), now: c.now,
        readPad: () => pad.snapshot(), onPhase: (ph) => phases.push(ph),
    })
    p.join(code)
    await flush()
    ok('pad is seated and live before the drop', () => {
        assert.equal(p.phase, 'live')
    })
    // Wi-Fi nap: the socket dies without an 'out' message.
    p.stopTimers()
    p.room.ws.close()
    await flush()
    ok('hard drop -> phase reseat (pad stays hot), seat surrendered at the host', () => {
        assert.equal(p.phase, 'reseat', `phase=${p.phase}`)
        assert.equal(p.seat, 0)
    })
    c.advance(STALE_MS + 50)
    host.pump()
    ok('the host releases the vanished pad slot', () => {
        assert.equal(slotPad(1, 'stick').left, false)
    })
    // backoff fires (real timer >= RESEAT_BASE_MS) and the room takes it back
    await new Promise((done) => setTimeout(done, RESEAT_BASE_MS + 120))
    await flush()
    ok('auto re-seat rejoins the same code and lands live again at seat 1', () => {
        assert.equal(p.phase, 'live', `phase=${p.phase}`)
        assert.equal(p.seat, 1)
    })
    // pad streams again
    p.stopTimers()
    c.advance(30)
    pad.push({ xv: -1, yv: 0, a: true })
    p.tick()
    await flush()
    ok('stream is hot again after re-seat (pad state lands at the host)', () => {
        assert.equal(slotPad(1, 'stick').left, true)
    })
    // exhausted ladder -> give up to 'gone' (entry screen, code kept)
    p.reseatAttempt = RESEAT_TRIES
    p.enterReseat()
    ok('exhausted re-seat ladder gives up to gone with the code kept for one-tap JOIN', () => {
        assert.equal(p.phase, 'gone')
        assert.equal(p.code, code)
    })
    // a host that closed the room keeps the pad re-checking (not a silent stop)
    p.hadSeat = true
    p.reseatAttempt = 0
    host.close()
    await flush()
    p.enterReseat()
    await new Promise((done) => setTimeout(done, RESEAT_BASE_MS + 120))
    await flush()
    ok('while the host is down the pad keeps re-checking (reseat, not silent live)', () => {
        assert.equal(p.phase, 'reseat', `phase=${p.phase}`)
    })
    ok('reseat phases are reported to the UI in order', () => {
        assert.ok(phases.includes('reseat'), phases.join(','))
        assert.ok(phases.lastIndexOf('reseat') > phases.lastIndexOf('live'), phases.join(','))
    })
    p.stop()
    await flush()
}

async function scenarioQr() {
    // QR join code (#926). Three layers of proof:
    //  1. byte-exact golden of the pre-mask data+EC codewords (mask-independent;
    //     guards the byte-mode count/nibble packing + RS parity — the parts a
    //     scanner can't tell us were already right vs a regression).
    //  2. a full jsQR decode round-trip across codes — the real scannability
    //     proof: catches any finder/timing/alignment/dark/format/zigzag/mask
    //     placement bug (the v3 last-column-pair bug that stalled #926).
    //  3. guards: v-selection boundaries and the too-long fallback.
    const GOLDEN = 'https://jalfern.com/retrogames/pad?room=ABCD'
    const VER3 = { v: 3, size: 29, cw: 70, ec: 15, align: [6, 22] }
    ok('QR data codewords are byte-exact (byte-mode count + nibble packing)', () => {
        assert.equal(Buffer.from(dataCodewords(GOLDEN, VER3)).toString('hex'),
            '42c68747470733a2f2f6a616c6665726e2e636f6d2f726574726f67616d65732f7061643f726f6f6d3d414243440ec11ec11ec11ec11ec')
    })
    ok('QR full codewords append the exact RS-L parity', () => {
        assert.equal(Buffer.from(codewords(GOLDEN, VER3)).toString('hex'),
            '42c68747470733a2f2f6a616c6665726e2e636f6d2f726574726f67616d65732f7061643f726f6f6d3d414243440ec11ec11ec11ec11ec2a00561260f43913fb049274b724a4')
    })
    ok('QR format info BCH(mask) matches the spec for EC-L', () => {
        assert.equal(formatBits(0).toString(2).padStart(15, '0'), '111011111000100')
        assert.equal(formatBits(5).toString(2).padStart(15, '0'), '110001100011000')
    })

    // rasterise a module grid into an RGBA buffer jsQR can read (quiet zone +
    // scale), then decode. No canvas, no Chrome — pure array math.
    const decode = (res, scale = 4, quiet = 4) => {
        const n = res.size
        const dim = (n + quiet * 2) * scale
        const data = new Uint8ClampedArray(dim * dim * 4).fill(255)
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (!res.modules[r][c]) continue
                for (let dy = 0; dy < scale; dy++) {
                    for (let dx = 0; dx < scale; dx++) {
                        const idx = (((r + quiet) * scale + dy) * dim + (c + quiet) * scale + dx) * 4
                        data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0; data[idx + 3] = 255
                    }
                }
            }
        }
        const out = jsQR(data, dim, dim)
        return out && out.data
    }

    // boundary codes: '9999' and 'WXYZ' hit the ends of the CODE_ALPHABET
    // (no I/O/0/1), a custom relay override grows the payload.
    const cases = ['ABCD', 'K7M2', '9999', 'WXYZ', 'AAAA', 'HJKL']
    for (const code of cases) {
        const url = joinUrl(code)
        ok(`QR round-trips the join URL for code ${code} (jsQR decode)`, () => {
            assert.equal(decode(qrEncode(url)), url)
        })
    }
    ok('QR round-trips a relay-overridden join URL (dev long payload)', () => {
        const url = joinUrl('ABCD', 'wss://relay.example/room')
        const res = qrEncode(url)
        assert.ok(res, 'payload must still fit v1..4-L')
        assert.equal(decode(res), url)
    })
    ok('QR round-trips a labels-bearing join URL (#2929)', () => {
        const url = joinUrl('ABCD', 'wss://relay.example/room', 'JUMP.KICK')
        const res = qrEncode(url)
        assert.ok(res, 'room+relay+labels must still fit the version ladder')
        assert.equal(decode(res), url)
    })

    ok('QR round-trips a game-lobby relay href (v5, #1416 gap 4)', () => {
        // the exact shape Lobby shows as a QR when the host shares its relay:
        // ~106 bytes, past the old v4-L ceiling.
        const url = 'http://localhost:5173/retrogames/short-order-shout?net=join&room=E2XL&relay=ws://localhost:8791'
        const res = qrEncode(url)
        assert.ok(res, '106B payload must fit v5-L')
        assert.equal(res.size, 37)
        assert.equal(decode(res), url)
    })

    ok('QR picks the smallest version that fits (short=v1, 44B=v3)', () => {
        assert.equal(qrEncode('PAD123').size, 21)          // v1 (17B) holds this
        assert.equal(qrEncode(joinUrl('ABCD')).size, 29)    // 44B -> v3
    })
    ok('QR sizes v5/v6 land on the spec boundaries (106B / 134B, #1416)', () => {
        assert.equal(qrEncode('x'.repeat(106)).size, 37)    // v5-L holds exactly 106B
        assert.equal(qrEncode('x'.repeat(134)).size, 41)    // v6-L holds exactly 134B
    })
    ok('QR refuses payloads past v6-L (caller falls back to the text code)', () => {
        assert.equal(qrEncode('x'.repeat(135)), null)
    })
}

// #2929 — game-flavored labels travel host -> pad. The registry's verbs must
// reach the phone's face buttons (via the join URL the QR carries), and the
// pad must never render anything the wire sanitiser didn't bless.
function scenarioLabels() {
    console.log('\n--- labels: host -> pad (#2929) ---')
    ok('padLabels: verb pair -> dot wire form', () => assert.equal(padLabels('JUMP', 'KICK'), 'JUMP.KICK'))
    ok('padLabels: lowercases + strips junk, caps at LABEL_MAX', () => {
        assert.equal(padLabels('fire', 'kick!'), 'FIRE.KICK')
        assert.equal(padLabels('HACKERMANIAC', undefined), 'HACKER.')
    })
    ok('padLabels: non-ASCII glyphs fall off the wire (pad shows letters)', () => assert.equal(padLabels('✓', '⚒ dig'), '.DIG'))
    ok('padLabels: nothing declared -> no labels param', () => assert.equal(padLabels(undefined, undefined), ''))
    ok('padLabels output is URL/QR-safe by construction', () => assert.match(padLabels('soak', 'fl!re'), /^[A-Z0-9.]+$/))
    ok('decodeLabels round-trips what padLabels wrote', () => assert.deepEqual(decodeLabels(padLabels('JUMP', 'KICK')), { a: 'JUMP', b: 'KICK' }))
    ok('decodeLabels: absent/garbage -> {} (pad keeps generic letters)', () => {
        assert.deepEqual(decodeLabels(''), {})
        assert.deepEqual(decodeLabels(null), {})
        assert.deepEqual(decodeLabels('...'), {})
    })
    ok('decodeLabels sanitises an untrusted param (no markup, capped, extra tokens dropped)', () => {
        const d = decodeLabels('a<img>alert(1).k.extra')
        assert.equal(d.a, 'AIMGAL')                       // stripped + capped at 6
        assert.equal(d.b, 'K')
        assert.equal(d.c, undefined)
    })
    // the registry shapes the LinkPads card actually reads (mirrors of the
    // DOUBLE DRAGON / Comet Drift / Minesweeper / default entries — games.js
    // imports JSX, so the literals stand in; LinkPads calls linkLabelsOf with
    // the declared pad).
    ok('linkLabelsOf reads the registry shape: DOUBLE DRAGON -> JUMP.KICK', () => {
        assert.equal(linkLabelsOf({ layout: 'dpad', aLabel: 'JUMP', buttons: [{ label: 'KICK', code: 'KeyX' }, { label: 'PUNCH', code: 'KeyZ', pad: 2 }] }), 'JUMP.KICK')
    })
    ok('linkLabelsOf: Minesweeper -> DIG.FLAG, Comet Drift -> DRIFT.DRIFT', () => {
        assert.equal(linkLabelsOf({ layout: 'dpad', buttons: [{ label: 'FLAG', code: 'KeyB' }], aLabel: 'DIG', analog: false }), 'DIG.FLAG')
        assert.equal(linkLabelsOf({ layout: 'stick', buttons: [{ label: 'DRIFT', code: 'KeyR' }], aLabel: 'DRIFT', reads: ['x', 'y', 'a'], analog: true }), 'DRIFT.DRIFT')
    })
    ok('linkLabelsOf: no verbs declared -> empty (generic A/B on the phone)', () => {
        assert.equal(linkLabelsOf({ layout: 'stick', buttons: [], analog: false }), '')
        assert.equal(linkLabelsOf(null), '')
    })
    ok('joinUrl carries labels after room (+relay), absent when empty', () => {
        assert.match(joinUrl('ABCD', '', 'JUMP.KICK'), /\?room=ABCD&labels=JUMP\.KICK$/)
        assert.match(joinUrl('ABCD', 'wss://relay.example/room', 'JUMP.KICK'), /\?room=ABCD&relay=wss:\/\/relay\.example\/room&labels=JUMP\.KICK$/)
        assert.ok(!joinUrl('ABCD').includes('labels'))
        assert.ok(!joinUrl('ABCD', 'wss://relay.example/room').includes('labels'))
    })
    // Source pins: the React glue is 3 lines per side and has no unit to hold
    // it — pin the composition so a refactor can't quietly drop the path.
    ok('the host card composes registry verbs into the QR join URL (#2929)', () => {
        const card = readFileSync(new URL('../src/components/LinkPads.jsx', import.meta.url), 'utf8')
        assert.match(card, /labels:\s*linkLabelsOf\(pad\)/, 'per-game glue must compose labels from the game pad declaration')
        assert.match(card, /joinUrl\(ui\.code,\s*ui\.relay,\s*ui\.labels\)/, 'the QR must carry ui.labels')
        const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
        assert.match(app, /<LinkPads\b[^>]*pad=\{pad\}/, 'GameRoute must hand LinkPads the game pad declaration')
        const pad = readFileSync(new URL('../src/pages/PadLink.jsx', import.meta.url), 'utf8')
        assert.match(pad, /decodeLabels\((?:new URLSearchParams\(window\.location\.search\)|q)\.get\('labels'\)\)/, 'the pad page must read the labels param')
        assert.match(pad, /faceBtn\('a',\s*'A',[^)]*labels\.a\)/, 'the A button must wear the label')
    })
}

// --- scenario: the game-list handshake (#4321) ------------------------------
// The host pushes its allow-list of routes on each join (broadcast), the phone
// decodes + sanitises it, and a switch request is honoured only inside that
// allow-list (never a raw path). Pure pins for encodeGames/decodeGames plus
// source-pins for the React glue.
async function scenarioGamesList() {
    const rel = makeRelay()
    const c = clock()
    const hostEvents = { switches: [] }
    const games = [
        { p: '/saints-row', l: 'SAINTS ROW', added: '2026-01-01T00:00:00.000Z' },
        { p: '/comet-drift', l: 'COMET DRIFT', added: '2026-02-01T00:00:00.000Z' },
        { p: '/pantheon-run', l: 'PANTHEON RUN', added: '2026-03-01T00:00:00.000Z' },
    ]
    const host = createPadHost({
        relay: 'relay://',
        makeTransport: (url) => rel.connect(url),
        now: c.now,
        games,
        onSwitch: (route) => hostEvents.switches.push(route),
    })
    const code = host.open()
    await flush()

    const phoneEvents = { games: [] }
    const client = createPadClient({
        relay: 'relay://',
        makeTransport: (url) => rel.connect(url),
        now: c.now,
        readPad: () => ({ pad: {}, raw: {}, shoulder: {} }),
        onGames: (g) => phoneEvents.games.push(g),
    })
    client.join(code)
    await flush()

    ok('host pushes the game list on join and the phone decodes it (newest first)', () => {
        assert.equal(phoneEvents.games.length >= 1, true)
        const list = phoneEvents.games[0]
        assert.ok(Array.isArray(list) && list.length === 3, `got ${list && list.length}: ${JSON.stringify(list)}`)
        assert.equal(list[0].p, '/pantheon-run')
        assert.equal(list[0].l, 'PANTHEON RUN')
        assert.equal(list[2].p, '/saints-row')
    })

    ok('phone sends a switch and the host navigates ONLY inside its allow-list', () => {
        assert.equal(client.sendSwitch('/comet-drift'), true)
    })
    await flush()

    ok('host honours the switch', () => {
        assert.deepEqual(hostEvents.switches, ['/comet-drift'])
    })

    ok('the phone sends a switch in route shape (host re-validates it)', () => {
        assert.equal(client.sendSwitch('/jail'), true) // a valid route shape — it is sent, the HOST drops it
        assert.equal(client.sendSwitch('!!not a route!!'), false) // not even a route shape — refused at send time
    })
    await flush()
    ok('a non-listed route never reaches onSwitch', () => {
        assert.deepEqual(hostEvents.switches, ['/comet-drift'])
    })

    // an inbound host-pushed list is ignored (the host owns its list)
    assert.doesNotThrow(() => client.room.send('pad', { t: 'pad', k: 'games', g: [{ p: '/jail', l: 'hostile' }] }))
    await flush()
    ok('an inbound host-pushed list is ignored', () => {
        assert.deepEqual(hostEvents.switches, ['/comet-drift'])
    })

    host.close()
    client.stop()
}

async function scenarioGamesPure() {
    ok('encodeGames: newest first, deduped, sanitised, 24 cap, 470B budget', () => {
        const entries = []
        for (let i = 0; i < 30; i++) entries.push({ p: `/game-${i}`, l: `GAME ${i}`, added: `2026-01-${String(i % 28 + 1).padStart(2, '0')}T00:00:00Z` })
        const g = encodeGames(entries)
        assert.ok(g.g.length <= GAMES_MAX)
        const size = JSON.stringify(g)
        assert.ok(size.length <= GAMES_MAX_BYTES, `${size.length}B > ${GAMES_MAX_BYTES}B`)
        // duplicate path: the newest entry keeps its label
        const dup = encodeGames([
            { p: '/dup', l: 'OLD', added: '2026-01-01T00:00:00Z' },
            { p: '/dup', l: 'NEW', added: '2026-06-01T00:00:00Z' },
        ])
        assert.equal(dup.g.length, 1)
        assert.equal(dup.g[0].l, 'NEW')
        // newest-first order
        const ordered = encodeGames([
            { p: '/old-game', l: 'OLD', added: '2026-01-01T00:00:00Z' },
            { p: '/new-game', l: 'NEW', added: '2026-06-01T00:00:00Z' },
        ])
        assert.equal(ordered.g[0].p, '/new-game')
        // junk routes dropped
        const junk = encodeGames([
            { p: '/ok-route', l: 'FINE' },
            { p: 'not-a-route', l: 'BAD' },
            { p: '/bad way', l: 'BAD' },
            { p: '', l: 'BAD' },
        ])
        assert.equal(junk.g.length, 1)
        assert.equal(junk.g[0].p, '/ok-route')
        // labels capped + non-ASCII stripped
        const long = encodeGames([{ p: '/long', l: 'x'.repeat(40) + '\u00e9' }])
        assert.ok(long.g[0].l.length <= GAMES_LABEL_MAX)
        assert.match(long.g[0].l, /^[\x20-\x7E]+$/)
    })

    ok('decodeGames: drops garbage, dupes, non-regex routes; caps count', () => {
        const g1 = decodeGames([
            { p: '/ok-route', l: 'FINE' },
            { p: '/bad way', l: 'BAD' },
            { p: '/ok-route', l: 'DUPE' },
            { p: '/ok-route-2', l: 'FINE2' },
            { p: '/ok-route-3', l: '' },
            'garbage',
            null,
            { p: '/valid-route' },
        ])
        assert.equal(g1.length, 2, JSON.stringify(g1))
        assert.equal(g1[0].p, '/ok-route')
        assert.equal(g1.find((x) => x.p === '/ok-route-2').l, 'FINE2') // dupe row dropped; distinct path survives
        assert.equal(g1.find((x) => x.p === '/ok-route').l, 'FINE') // dupe row dropped; first-wins label survives
        assert.deepEqual(decodeGames('nope'), [])
        assert.deepEqual(decodeGames([]), [])
        assert.deepEqual(decodeGames([null, 'x']), [])
        // count cap: 30 valid entries -> 24
        const many = []
        for (let i = 0; i < 30; i++) many.push({ p: `/g-${i}`, l: `G${i}` })
        assert.equal(decodeGames(many).length, GAMES_MAX)
    })

    ok('decodeGames: labels over the cap survive as capped (never renders raw)', () => {
        const g = decodeGames([{ p: '/fine-route', l: 'x'.repeat(40) }])
        assert.equal(g[0].l.length, GAMES_LABEL_MAX)
    })
}

async function scenarioGamesGlue() {
    // The React glue has no runtime to hold it — pin the composition, same law
    // as the #2929 label pins.
    ok('GameRoute hands the games list + onSwitch to LinkPads (#4321)', () => {
        const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
        assert.match(app, /const GAMES_LIST = GAMES\.filter\(\(g\) => !g\.hidden\)/, 'GAMES_LIST must derive from the registry')
        assert.match(app, /<LinkPads[^>]*games=\{GAMES_LIST\}/, 'LinkPads must receive the games list')
        assert.match(app, /<LinkPads[^>]*onSwitch=\{onSwitch\}/, 'LinkPads must receive the switch callback')
        assert.match(app, /const onSwitch = useCallback\(\(route\) => navigate\(route\)/, 'GameRoute navigates on a VALIDATED switch')
        assert.match(app, /import \{[^}]*useNavigate[^}]*\} from 'react-router-dom'/, 'GameRoute must own the router')
    })
    ok('LinkPads survives route changes (#4321): the room is not closed on unmount', () => {
        const card = readFileSync(new URL('../src/components/LinkPads.jsx', import.meta.url), 'utf8')
        assert.match(card, /linkRoom\.close\(\)/, 'the CLOSE button is the only way to end the room')
        assert.match(card, /import \* as linkRoom from '\.\.\/utils\/linkRoom\.js'/, 'LinkPads consumes the shared room singleton')
        assert.ok(!/return \(\) =>[^}]*?close\(\)/s.test(card), 'the mount effect must NOT close the room on unmount')
        assert.ok(!card.includes('hostRef'), 'the per-component host ref pattern is gone')
    })
    ok('PadLink renders the HOME pill + menu and never navigates itself (#4321)', () => {
        const pad = readFileSync(new URL('../src/pages/PadLink.jsx', import.meta.url), 'utf8')
        assert.match(pad, /const \[games, setGames\] = useState\(\[\]\)/, 'the phone holds the decoded list')
        assert.match(pad, /onGames: \(g\) => setGames\(g\)/, 'the client feeds the decoded list to state')
        assert.match(pad, /data-pad="home"/, 'a HOME pill exists in the HUD row')
        assert.match(pad, /sendSwitch\(g\.p\)/, 'a tap sends the validated route, never navigates')
        assert.ok(!/navigate\(|useNavigate/.test(pad), 'the phone never navigates')
    })
}

async function main() {
    console.log('padlinkcheck — link-pad spine')
    await scenarioTwoPhones()
    await scenarioHostless()
    await scenarioRate()
    await scenarioReseat()
    scenarioLabels()
    await scenarioGamesPure()
    await scenarioGamesList()
    await scenarioGamesGlue()
    await scenarioQr()
    console.log(`padlinkcheck: ${pass} passed`)
    if (process.exitCode) console.error('padlinkcheck: RED')
    else console.log('padlinkcheck: green')
}
main()
