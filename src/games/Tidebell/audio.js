// TIDEBELL — every sound is made here, at run time. One theme, bent to fit each place:
// the ebb plays it bare and low, the flood fills it in and lifts it an octave.
import { audioController as ac } from '../../utils/AudioController.js'

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12)
// chords as midi roots + shapes; a phrase is sixteen steps of the scale (null rests)
const SONG = {
    sea: { bpm: 84, ch: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 57, 61, 64]], mel: [74, null, null, 78, null, 76, 74, null, 69, null, null, 71, null, null, null, null, 74, null, null, 78, null, 81, 79, null, 78, null, 76, null, null, null, null, null, 79, null, 78, null, 74, null, 71, null, 74, null, null, null, 69, null, null, null, 73, null, 74, null, 76, null, null, 73, 69, null, null, null, null, null, null, null], pad: 0.05, arp: 0.055, warm: 1500 },
    deep: { bpm: 66, ch: [[38, 57, 60, 65], [36, 55, 60, 64], [34, 53, 58, 62], [33, 52, 57, 61]], mel: [69, null, null, null, null, null, 72, null, 74, null, null, null, null, null, null, null, 72, null, null, null, 67, null, null, null, null, null, null, null, null, null, null, null, 65, null, null, null, 69, null, null, null, 70, null, null, null, null, null, null, null, 69, null, null, null, null, null, 64, null, null, null, null, null, null, null, null, null], pad: 0.07, arp: 0.03, warm: 700 },
    keep: { bpm: 72, ch: [[40, 55, 59, 64], [40, 55, 60, 64], [38, 54, 57, 62], [35, 54, 59, 63]], mel: [64, null, null, null, 67, null, 66, null, 64, null, null, null, 59, null, null, null, 60, null, null, null, 64, null, null, null, null, null, null, null, null, null, null, null, 62, null, null, null, 66, null, 69, null, 66, null, null, null, null, null, null, null, 63, null, null, null, null, null, 59, null, null, null, null, null, null, null, null, null], pad: 0.055, arp: 0.035, warm: 650, drip: 1 },
    kelp: { bpm: 76, ch: [[41, 60, 64, 69], [40, 59, 64, 67], [43, 59, 62, 69], [36, 60, 64, 71]], mel: [76, null, 72, null, null, null, 69, null, null, null, null, null, 71, null, null, null, 74, null, 71, null, null, null, 67, null, null, null, null, null, null, null, null, null, 76, null, 74, null, 71, null, null, null, 69, null, null, null, null, null, null, null, 72, null, null, null, 71, null, 67, null, null, null, null, null, null, null, null, null], pad: 0.06, arp: 0.05, warm: 900, drip: 1 },
    forge: { bpm: 96, ch: [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [40, 56, 59, 64]], mel: [69, null, 72, null, 76, null, null, 72, null, null, 71, null, 69, null, null, null, 65, null, 69, null, 72, null, null, null, null, null, null, null, null, null, null, null, 67, null, 71, null, 74, null, null, 71, null, null, 67, null, null, null, null, null, 68, null, null, 71, null, null, 64, null, null, null, null, null, null, null, null, null], pad: 0.045, arp: 0.05, warm: 1000, tick: 1 },
    belfry: { bpm: 60, ch: [[37, 56, 60, 63], [36, 55, 59, 63], [34, 53, 58, 61], [32, 51, 56, 60]], mel: [68, null, null, null, null, null, null, null, 67, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, 65, null, null, null, null, null, 61, null, null, null, null, null, null, null, null, null, 60, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null], pad: 0.07, arp: 0.018, warm: 480 },
    boss: { bpm: 132, ch: [[38, 53, 57, 62], [34, 53, 58, 62], [36, 55, 58, 64], [33, 52, 57, 61]], mel: [74, null, 77, 74, null, 81, null, 79, 77, null, null, 74, null, null, 69, null, 74, null, 77, 74, null, 82, null, 81, 77, null, null, null, null, null, null, null, 76, null, 79, 76, null, 82, null, 81, 79, null, null, 76, null, null, 72, null, 73, null, 76, null, 79, null, 76, null, 81, null, null, null, null, null, null, null], pad: 0.05, arp: 0.06, warm: 1700, drum: 1 },
    end: { bpm: 72, ch: [[50, 57, 62, 66], [55, 59, 62, 67], [47, 54, 59, 66], [45, 57, 61, 64]], mel: [74, null, null, null, 78, null, 81, null, 86, null, null, null, 85, null, 81, null, 83, null, null, null, 79, null, null, null, 78, null, null, null, null, null, null, null, 78, null, 76, null, 74, null, null, null, 73, null, 74, null, 78, null, null, null, 76, null, null, null, null, null, null, null, 74, null, null, null, null, null, null, null], pad: 0.07, arp: 0.06, warm: 2000 },
}

export function createAudio() {
    let c = null, bus = null, sfx = null, verb = null, seaG = null, seaF = null, noiseB = null, timer = null, next = 0, st = 0, cur = null, high = 0, level = 1, dead = false
    const boot = () => {
        if (dead) return false
        if (c) return c.state === 'running'
        if (!ac.ctx || !ac.musicGain || ac.ctx.state !== 'running') return false
        c = ac.ctx
        noiseB = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 2.8) }
        verb = c.createConvolver(); verb.buffer = ir
        bus = c.createGain(); bus.gain.value = 3.2; bus.connect(ac.musicGain)
        sfx = c.createGain(); sfx.gain.value = ac.muted ? 0 : 0.5; const lim = c.createDynamicsCompressor(); sfx.connect(lim); lim.connect(c.destination)
        const wet = c.createGain(); wet.gain.value = 0.55; verb.connect(wet); wet.connect(bus)
        // the sea itself, always there, louder when it is close and when it is moving
        const n = c.createBufferSource(); n.buffer = noiseB; n.loop = true; seaF = c.createBiquadFilter(); seaF.type = 'lowpass'; seaF.frequency.value = 500; seaG = c.createGain(); seaG.gain.value = 0; n.connect(seaF); seaF.connect(seaG); seaG.connect(sfx); n.start(); bus._n = n
        next = c.currentTime + 0.1; timer = setInterval(sched, 40)
        return true
    }
    const tone = (out, f, t, d, o = {}) => {
        const s = c.createOscillator(), g = c.createGain(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); if (o.det) s.detune.value = o.det
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || 0.1, t + (o.a || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(g)
        let e = g; if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; g.connect(q); e = q }
        e.connect(out); if (o.rev) { const r = c.createGain(); r.gain.value = o.rev; e.connect(r); r.connect(verb) }
        s.start(t); s.stop(t + d + 0.05)
    }
    const hiss = (out, t, d, o = {}) => { const s = c.createBufferSource(); s.buffer = noiseB; const q = c.createBiquadFilter(), g = c.createGain(); q.type = o.ty || 'bandpass'; q.Q.value = o.q || 0.8; q.frequency.setValueAtTime(o.f || 1200, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || 0.1, t + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + 0.05) }
    // a bell is a handful of partials that do not agree with each other
    const bell = (out, f, t, v, d = 3.5, rev = 0.5) => { for (const [r, a, k] of [[0.5, 0.5, 1.2], [1, 1, 1], [1.19, 0.5, 0.8], [1.5, 0.35, 0.7], [2, 0.6, 0.6], [2.74, 0.35, 0.4], [3.76, 0.2, 0.28], [5.1, 0.12, 0.18]]) tone(out, f * r, t, d * k, { v: v * a, a: 0.003, det: r * 3, rev }) }
    function sched() {
        if (!c || c.state !== 'running') return
        if (next < c.currentTime - 0.5) next = c.currentTime + 0.05
        const S = SONG[cur]
        while (next < c.currentTime + 0.2) {
            if (S) {
                const dt = 60 / S.bpm / 2, i = st % 64, bar = i >> 4, ch = S.ch[bar], t = next
                if (i % 16 === 0) for (const n of ch.slice(1)) for (const de of [-7, 7]) tone(bus, hz(n), t, dt * 17, { w: 'sawtooth', v: S.pad * 0.34, a: dt * 5, lp: S.warm * (0.6 + high * 0.6), det: de, rev: 0.4 })
                if (i % 8 === 0 || (S.drum && i % 4 === 2)) tone(bus, hz(ch[0]), t, dt * (S.drum ? 2 : 7), { w: 'triangle', v: S.drum ? 0.13 : 0.11, a: 0.01, lp: 500 })
                const flood = high > 0.5, on = S.drum || (flood ? i % 2 === 0 : i % 4 === 2)
                if (on) { const n = ch[1 + ((i >> 1) * (flood ? 2 : 1)) % 3] + (flood ? 12 : 0); tone(bus, hz(n), t, dt * 3, { w: 'triangle', v: S.arp, rev: 0.45 }); if (flood) tone(bus, hz(n + 12), t + dt * 0.5, dt * 2, { v: S.arp * 0.4, rev: 0.6 }) }
                const m = S.mel[i], pass = (st >> 6) % 3; if (m && (pass !== 1 || S.drum)) { if (flood || S.drum) { tone(bus, hz(m), t, dt * 4.5, { w: S.drum ? 'sawtooth' : 'triangle', v: S.drum ? 0.055 : 0.1, a: 0.02, lp: S.drum ? 2400 : 3000, rev: 0.5 }); tone(bus, hz(m) * 2, t, dt * 3, { v: 0.025, rev: 0.6 }) } else { tone(bus, hz(m - (cur === 'sea' ? 12 : 0)), t, dt * 5, { v: 0.12, a: 0.03, rev: 0.5 }); tone(bus, hz(m), t, dt * 4, { v: 0.03, a: 0.01, rev: 0.7 }) } }
                if (S.drum) { if (i % 8 === 0 || i % 16 === 10) tone(bus, 120, t, 0.22, { to: 40, v: 0.32 }); if (i % 8 === 4) hiss(bus, t, 0.14, { f: 1700, v: 0.12 }); if (i % 2) hiss(bus, t, 0.03, { f: 8000, v: 0.035, ty: 'highpass' }) }
                if (S.tick && i % 4 === 2) hiss(bus, t, 0.04, { f: 3200, v: 0.03, q: 6 })
                if (S.drip && Math.random() < 0.05) tone(bus, 1200 + Math.random() * 900, t, 0.14, { to: 2400, v: 0.03, rev: 1 })
                if (cur === 'sea' && !S.drum && Math.random() < 0.012) for (let k = 0; k < 3; k++) tone(bus, 1500 + k * 60, t + k * 0.17, 0.15, { to: 1050, v: 0.014, w: 'triangle', rev: 0.9 })
                next += dt; st++
            } else next += 0.1
        }
    }
    const play = (e, s) => {
        ac.sfx++
        const t = c.currentTime, o = sfx, near = e.x === undefined ? 1 : Math.max(0.12, 1 - Math.hypot(e.x - s.hero.x, e.y - s.hero.y) / 15)
        switch (e.k) {
            case 'bell': { const f = e.to === 1 ? 392 : e.to === 2 ? 130.8 : 293.7; bell(o, f, t, e.to === 2 ? 0.34 : 0.24, e.to === 2 ? 7 : 4); hiss(o, t + 0.1, 2.2, { f: e.to === 1 ? 300 : 1400, to: e.to === 1 ? 1500 : 260, v: 0.13, a: 0.7, q: 0.5 }); if (e.to === 2) { bell(o, 65.4, t, 0.4, 8); tone(o, 50, t, 4, { to: 28, v: 0.4, a: 0.4 }) } ac.duckMusic(0.35, 1.2); break }
            case 'chime': [0, 0.12, 0.24].forEach((d, i) => bell(o, [587, 740, 880][i], t + d, 0.13, 2)); break
            case 'chimeNo': bell(o, 311, t, 0.09, 0.5); tone(o, 150, t, 0.14, { v: 0.1, w: 'square', lp: 500 }); break
            case 'swing': hiss(o, t, 0.13, { f: 900, to: 2600, v: 0.2, a: 0.03 }); break
            case 'spin': hiss(o, t, 0.42, { f: 500, to: 2600, v: 0.28, a: 0.1 }); tone(o, 196, t, 0.4, { to: 392, v: 0.1, w: 'triangle' }); break
            case 'charged': tone(o, 880, t, 0.25, { v: 0.09, rev: 0.4 }); tone(o, 1318, t + 0.05, 0.3, { v: 0.06, rev: 0.4 }); break
            case 'roll': hiss(o, t, 0.24, { f: 420, to: 900, v: 0.18, a: 0.04 }); break
            case 'puff': hiss(o, t, 0.16, { f: 700, v: 0.06, a: 0.05 }); break
            case 'hit': tone(o, e.heavy ? 150 : 230, t, 0.14, { to: 60, v: 0.34 }); hiss(o, t, 0.07, { f: 2200, v: 0.26 }); bell(o, e.heavy ? 523 : 784, t, 0.05, 0.4, 0.2); break
            case 'clank': bell(o, 1244, t, 0.1, 0.3, 0.2); hiss(o, t, 0.04, { f: 5000, v: 0.14 }); break
            case 'die': if (e.boss) { bell(o, 98, t, 0.3, 6); tone(o, 180, t, 1.6, { to: 30, v: 0.4, w: 'sawtooth', lp: 700 }); hiss(o, t, 1.6, { f: 1400, to: 120, v: 0.35 }); ac.duckMusic(0.1, 3) } else { tone(o, 420, t, 0.24, { to: 90, v: 0.16, w: 'triangle' }); hiss(o, t, 0.22, { f: 1100, to: 300, v: 0.16 }) } break
            case 'hurt': tone(o, 190, t, 0.22, { to: 80, v: 0.3, w: 'sawtooth', lp: 900 }); hiss(o, t, 0.1, { f: 900, v: 0.2 }); ac.duckMusic(0.4, 0.4); break
            case 'down': tone(o, 330, t, 1.4, { to: 70, v: 0.2, w: 'triangle', rev: 0.6 }); ac.duckMusic(0.08, 2.4); break
            case 'revive': case 'rest': [62, 66, 69, 74].forEach((n, i) => tone(o, hz(n), t + i * 0.11, 0.9, { v: 0.09, w: 'triangle', rev: 0.6 })); break
            case 'splash': hiss(o, t, e.big ? 0.8 : 0.35, { f: 1500, to: 400, v: 0.24 * near, a: 0.01 }); break
            case 'throw': hiss(o, t, 0.16, { f: 1200, to: 3400, v: 0.18 }); tone(o, 300, t, 0.12, { to: 700, v: 0.07, w: 'triangle' }); break
            case 'latch': bell(o, 932, t, 0.12, 0.5, 0.2); hiss(o, t, 0.4, { f: 2600, to: 1200, v: 0.09, q: 6 }); break
            case 'land': tone(o, 110, t, 0.09, { to: 60, v: 0.2 }); break
            case 'heave': tone(o, 90, t, 0.4, { to: 210, v: 0.12, w: 'triangle' }); break
            case 'slam': tone(o, 95, t, 0.6, { to: 26, v: 0.6 }); hiss(o, t, 0.5, { f: 700, to: 90, v: 0.4 }); ac.duckMusic(0.35, 0.5); break
            case 'break': hiss(o, t, 0.7, { f: 900, to: 200, v: 0.45 }); for (let i = 0; i < 5; i++) tone(o, 200 + Math.random() * 300, t + i * 0.06, 0.08, { to: 90, v: 0.12, w: 'square', lp: 900 }); break
            case 'glim': tone(o, 1318 + Math.random() * 60, t, 0.16, { v: 0.07, rev: 0.3 }); tone(o, 1976, t + 0.05, 0.22, { v: 0.05, rev: 0.4 }); break
            case 'heal': tone(o, 659, t, 0.2, { v: 0.1, w: 'triangle' }); tone(o, 988, t + 0.08, 0.35, { v: 0.09, w: 'triangle', rev: 0.4 }); break
            case 'grant': case 'levelup': [62, 66, 69, 74, 78, 81].forEach((n, i) => bell(o, hz(n), t + i * 0.085, 0.08, 1.6)); ac.duckMusic(0.25, 1.5); break
            case 'chest': tone(o, 130, t, 0.3, { to: 220, v: 0.12, w: 'sawtooth', lp: 700 }); hiss(o, t, 0.12, { f: 600, v: 0.15 }); break
            case 'unlock': bell(o, 659, t, 0.1, 0.6); tone(o, 90, t + 0.1, 0.5, { v: 0.22, to: 60 }); break
            case 'locked': tone(o, 160, t, 0.1, { v: 0.14, w: 'square', lp: 700 }); tone(o, 130, t + 0.1, 0.13, { v: 0.14, w: 'square', lp: 700 }); break
            case 'next': tone(o, 740, t, 0.05, { v: 0.05, w: 'triangle' }); break
            case 'buy': case 'pick': tone(o, 880, t, 0.09, { v: 0.08, w: 'triangle' }); tone(o, 1175, t + 0.07, 0.16, { v: 0.08, w: 'triangle', rev: 0.3 }); break
            case 'meow': tone(o, 520, t, 0.16, { to: 860, v: 0.09, w: 'sawtooth', lp: 1500 }); tone(o, 860, t + 0.16, 0.3, { to: 460, v: 0.09, w: 'sawtooth', lp: 1300 }); break
            case 'lamp': hiss(o, t, 0.5, { f: 500, to: 1600, v: 0.2, a: 0.1 }); bell(o, 587, t + 0.1, 0.08, 1.4); break
            case 'parry': bell(o, 1568, t, 0.13, 0.6); break
            case 'spit': tone(o, 280, t, 0.12, { to: 520, v: 0.12 * near }); break
            case 'spark': hiss(o, t, 0.3, { f: 4200, v: 0.08 * near, q: 5 }); break
            case 'bolt': case 'short': hiss(o, t, 0.6, { f: 3800, to: 200, v: 0.45 * near }); tone(o, 1400, t, 0.12, { to: 70, v: 0.3 * near, w: 'sawtooth' }); break
            case 'screech': tone(o, 1300, t, 0.5, { to: 640, v: 0.13 * near, w: 'sawtooth', lp: 2600, rev: 0.4 }); break
            case 'groan': case 'growl': tone(o, 110, t, 0.6, { to: 66, v: 0.24 * near, w: 'sawtooth', lp: 420 }); break
            case 'hymn': [57, 60, 64].forEach((n, i) => tone(o, hz(n), t, 1.6, { v: 0.12, a: 0.3, w: 'sawtooth', lp: 900, det: i * 8, rev: 0.7 })); break
            case 'shriek': case 'split': tone(o, 700, t, 0.9, { to: 1500, v: 0.16, w: 'sawtooth', lp: 2200, rev: 0.6 }); tone(o, 740, t, 0.9, { to: 1420, v: 0.12, w: 'square', lp: 1600 }); break
            case 'echo': bell(o, 147, t, 0.18, 2); break
            case 'boss': bell(o, 98, t, 0.32, 5); tone(o, 55, t, 2, { v: 0.35, a: 0.2, w: 'sawtooth', lp: 260 }); break
            case 'long': tone(o, 65, t, 0.9, { to: 131, v: 0.22, a: 0.3 }); break
            case 'emerge': hiss(o, t, 0.3, { f: 500, v: 0.12 * near }); break
            case 'flop': tone(o, 240, t, 0.07, { to: 120, v: 0.1 * near }); break
            case 'level': bell(o, 440, t, 0.12, 2); break
        }
    }
    // small voices for people: a few soft syllables, each at their own pitch
    const PITCH = { marrow: 170, tansy: 330, odd: 130, quill: 210, bricket: 360, hob: 110, fenn: 260, ione: 300 }
    let talkT = 0
    return {
        update(s, mode, moving) {
            if (!boot()) return
            const want = mode === 'off' ? null : s.flags.won && mode !== 'attract' ? 'end' : s.boss ? 'boss' : s.map === 'sea' ? (s.level === 2 ? 'deep' : 'sea') : s.map
            if (want !== cur) { cur = want; st = 0; next = Math.max(next, c.currentTime + 0.35) }
            high += ((s.level === 1 ? 1 : 0) - high) * 0.03
            const lv = mode === 'attract' ? 0.5 : mode === 'off' ? 0 : s.dlg ? 0.6 : 1; if (lv !== level) { level = lv; ac.setMusicLevel(lv) }
            const t = c.currentTime; sfx.gain.setTargetAtTime(ac.muted || mode === 'off' ? 0 : mode === 'attract' ? 0.2 : 0.5, t, 0.05)
            const swell = 0.5 + 0.5 * Math.sin(t * 0.55); seaG.gain.setTargetAtTime(s.map === 'sea' ? (s.level === 2 ? 0.02 : 0.05 + swell * 0.045) + (moving ? 0.22 : 0) : 0.02 + (moving ? 0.18 : 0), t, 0.3); seaF.frequency.setTargetAtTime((s.map === 'sea' ? 420 : 260) + swell * 300 + (moving ? 700 : 0), t, 0.3)
            if (s.dlg && s.dlg.who && mode === 'play' && s.dlg.t < s.dlg.lines[s.dlg.i].length * 0.5 && s.dlg.t - talkT > 5) { talkT = s.dlg.t; const p = (PITCH[s.dlg.who] || 220) * (0.9 + Math.random() * 0.3); tone(sfx, p, t, 0.07, { w: 'triangle', v: 0.09, to: p * (0.9 + Math.random() * 0.25), a: 0.01 }) }
            if (!s.dlg || s.dlg.t < talkT) talkT = 0
        },
        fx(list, s) { if (!c || c.state !== 'running') return; for (const e of list.slice(0, 14)) try { play(e, s) } catch { /* a missed sound is not worth a crash */ } },
        state: () => ({ on: !!c, song: cur, step: st }),
        dispose() { dead = true; if (timer) clearInterval(timer); if (bus) { try { bus._n.stop(); bus.disconnect(); sfx.disconnect() } catch { /* already gone */ } } ac.setMusicLevel(1) },
    }
}
