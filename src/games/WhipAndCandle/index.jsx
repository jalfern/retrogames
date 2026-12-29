// WHIP & CANDLE — the arcade shell over ./sim.js (the pure, audited
// simulation) and ./planner.js (the autopilot that scripts the attract demo).
// 256x240, Graymount Keep palette: stone, torchlight, the curse on the
// candle. Keyboard and touch share one code path; the sim owns the hall, the
// whip tiers and the score — this file only paints and listens.
// Verify with `npm run whipcandlecheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, continueRun, W, H, FIXED_DT, NICHE, CLOCK_TICKS, CLOCK_REFUND, APEX_CANDLE_SCORE, STOP_NICHE } from './sim.js'
import { plan } from './planner.js'
import { SFX, ROOM_BEDS } from './sounds.js'
import { paintWorld, paintHud, text5, textWidth } from './art.js'
import { makeBanners, pushBanner, tickBanners, clearBanners } from './banners.js'

const SIM_MS = FIXED_DT

const WhipAndCandleGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const [contLeft, setContLeft] = useState(0)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const finalInfoRef = useRef(null)
    const retryRef = useRef(null)      // over-screen retry: continue the hall or run it back
    const toAttractRef = useRef(null)  // back to the attract demo

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.whipcandleStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = null
        let demo = null
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let keys = { l: false, r: false, up: false, down: false, whip: false, jump: false }
        let shake = 0
        let flash = 0
        let payT = 0
        // the room clock's voice (#7887 item 1): the tick-tock layer rides the
        // burn itself — it speaks only on a step where the hand actually moved,
        // so the sim's own gate (room 3, unsealed, keeper alive, glass-hold)
        // is the voice's gate by construction. Presentation only; the audited
        // sim never learns it happened.
        let clockLeft = -1
        let clockBeat = 0, clockSide = 0
        // the Sovereign's body language (#8127 stage 9): bossPrev is the last
        // boss state the shell saw (the landing is the transition); dustT the
        // last crumble tick that paid dust. Presentation only — the audited
        // sim never learns either happened (the clock-voice precedent).
        let bossPrev = ''
        let dustT = -1
        const banners = makeBanners()
        let parts = []
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.whip-candle.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') audioController.playTone(v.f, v.d, v.w, v.v)
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        const say = (m, c = '#f8d800') => pushBanner(banners, m, c)

        // the room clock's voice: on every step where the hand moved (and time
        // is not yet up), count a beat; every `span` beats, the escapement
        // speaks — tick, tock, tick… `span` falls from 16 frames at full wind
        // to 5 at the death, so the tempo rises as the seconds die. A step
        // where the hand did NOT move (sealed, dead, glass-held, refilled on a
        // fresh attempt) resets the count: the voice waits for the burn.
        const clockVoice = (s) => {
            const burned = s.clock.left < clockLeft && s.clock.left > 0
            clockLeft = s.clock.left
            if (!burned) { clockBeat = 0; return }
            clockBeat++
            const span = 5 + Math.round((s.clock.left / CLOCK_TICKS) * 11)
            if (clockBeat >= span) {
                clockBeat = 0
                playSfx(clockSide ? 'clocktock' : 'clocktick')
                clockSide ^= 1
            }
        }

        // the Sovereign's body language (#8127 stage 9): the landing is a
        // state transition the shell reads — vanish→emerge is the fold-away's
        // arrival in the next column of the table, dash→recover2 the charge's
        // end against the wall or its own ticks, unveil→stalk the bare king's
        // rise into phase two, rise→stalk the demon's rise into the third
        // form (#8629). Each lands with weight: a shake, a thud, a
        // kick in the pad. The crumble's dust rides the deadT the sim already
        // counts: ash drifts off the failing body every fourth tick, and the
        // pile's forming (kk 0.8, deadT 48) pays a settling puff low and
        // wide. Presentation only; the audited sim never learns it happened.
        const bossJuice = (s) => {
            const b = s.boss
            if (b.state !== bossPrev) {
                if ((bossPrev === 'vanish' && b.state === 'emerge') ||
                    (bossPrev === 'dash' && b.state === 'recover2') ||
                    (bossPrev === 'unveil' && b.state === 'stalk') ||
                    (bossPrev === 'rise' && b.state === 'stalk')) {
                    shake = 7
                    rumble(200, 1)
                    playSfx('bossland')
                }
                bossPrev = b.state
            }
            if (b.state === 'dead') {
                if (b.deadT % 4 === 0 && b.deadT !== dustT) {
                    dustT = b.deadT
                    for (let i = 0; i < 3; i++) {
                        const seed = b.deadT * 7 + i * 31
                        parts.push({
                            x: b.x - 8 + (seed % 17), y: b.y - 22 + ((seed * 3) % 18),
                            vx: ((seed % 5) - 2) * 0.14, vy: -(0.15 + (seed % 3) * 0.12),
                            ttl: 24 + (seed % 4) * 6, col: seed % 3 ? '#6a6470' : '#8a8490',
                        })
                    }
                }
                if (b.deadT === 48) {
                    // the pile forms under the wash: dust settles around it
                    for (let i = 0; i < 10; i++) {
                        const a = (i / 10) * Math.PI * 2
                        parts.push({ x: b.x + Math.cos(a) * 7, y: b.y - 3, vx: Math.cos(a) * 0.4, vy: -(0.2 + (i % 3) * 0.1), ttl: 28 + (i % 4) * 6, col: i % 2 ? '#6a6470' : '#9a94a0' })
                    }
                }
            } else if (dustT !== -1) {
                dustT = -1
            }
        }

        const burst = (x, y, col, n = 10) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.4), vy: Math.sin(a) * (0.8 + (i % 3) * 0.4) - 0.5, ttl: 22 + (i % 3) * 6, col })
            }
        }

        // the chime-burst (#7887 item 3): not dust but notes — staggered rising
        // sparks in two octaves of the break's own chime, blooming upward and
        // fading near the apex so the payout reads the way the heart's +1 pays
        const chimeBurst = (x, y) => {
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2
                parts.push({ x: x + Math.cos(a) * 2, y, vx: Math.cos(a) * 0.3, vy: -(0.8 + (i % 4) * 0.25), ttl: 24 + (i % 3) * 6, col: i % 2 ? '#f8d070' : '#fff0b0' })
            }
            for (let i = 0; i < 5; i++) {
                parts.push({ x, y: y - 2, vx: (i - 2) * 0.2, vy: -(1.2 + (i % 2) * 0.3), ttl: 30 + i * 3, col: '#fff0b0' })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'whip') {
                    if (audible) playSfx(e.tier >= 2 ? 'whip3' : e.tier === 1 ? 'whip2' : 'whip1')
                } else if (e.t === 'jump') {
                    if (audible) playSfx('jump')
                } else if (e.t === 'candle') {
                    const c = s.room === 1 ? s.ironCandle : s.candle
                    burst(c.x, c.y - 8, '#a058e0', 12)
                    burst(c.x, c.y - 8, '#f0e6d2', 6)
                    shake = 6
                    say(s.room === 1 ? 'THE IRON CURSE BREAKS' : 'THE CURSE BREAKS', '#a058e0')
                    if (audible) playSfx('candle')
                } else if (e.t === 'apexcandle') {
                    // the summit's vigil candles answer with their own language
                    // (#8661): the dust rises where the candle stood — the top
                    // holds three, so the event's own coordinates are the only
                    // honest place to look — and the banner names the payout,
                    // not a curse that broke halls below
                    burst(e.x, e.y - 8, '#a058e0', 10)
                    burst(e.x, e.y - 8, '#f0e6d2', 5)
                    shake = 4
                    say('THE VIGIL PAYS +' + APEX_CANDLE_SCORE, '#f8d070')
                    if (audible) playSfx('candle')
                } else if (e.t === 'heart') {
                    burst(s.player.x, s.player.y - 14, '#f83600', 8)
                    say('HEART +1', '#f87858')
                    if (audible) playSfx('heart')
                } else if (e.t === 'niche') {
                    // the sconce cracks: stone and the glint of old glass
                    burst(NICHE.x, NICHE.y, '#4b5364', 10)
                    burst(NICHE.x, NICHE.y, '#cfe0ee', 6)
                    shake = 4
                    say('THE SCONCE CRACKS', '#f8d070')
                    if (audible) playSfx('niche')
                } else if (e.t === 'stopniche') {
                    // the watch sconce cracks: stone and the glint of steel (#7904)
                    burst(STOP_NICHE.x, STOP_NICHE.y, '#4b5364', 10)
                    burst(STOP_NICHE.x, STOP_NICHE.y, '#c8c8d8', 6)
                    shake = 4
                    say('THE SCONCE CRACKS', '#c8c8d8')
                    if (audible) playSfx('stopniche')
                } else if (e.t === 'glassget') {
                    burst(s.player.x, s.player.y - 14, '#cfe0ee', 8)
                    say('THE HOURGLASS — B FLIPS IT', '#f8d070')
                    if (audible) playSfx('glassget')
                } else if (e.t === 'glass') {
                    // the flip: time thinning, the hall half-paced
                    say('TIME SLOWS', '#cfe0ee')
                    if (audible) playSfx('glass')
                } else if (e.t === 'glassend') {
                    // the sand is out: the hall snaps back to its own pace
                    if (audible) playSfx('glassend')
                } else if (e.t === 'stopend') {
                    // the hold is over: the tick-tock unwinds back to silence (#7904)
                    if (audible) playSfx('stopend')
                } else if (e.t === 'clockblock') {
                    // the gilded block cracks: stone and gold light — and the
                    // gallery's left end opens onto the clock room
                    burst(s.clockBlock.x, s.clockBlock.y, '#f8d070', 12)
                    burst(s.clockBlock.x, s.clockBlock.y, '#4b5364', 8)
                    shake = 5
                    say('THE GILDED BLOCK CRACKS', '#f8d070')
                    if (audible) playSfx('clockblock')
                } else if (e.t === 'bonebreak') {
                    // bone takes the whip — the Gate Hall's door pillar or one
                    // of the corridor's (#8135): bone shards and a dry crack.
                    // The door's break names itself (a secret opens); the
                    // corridor's pillars pay in silence — the score ticks.
                    burst(e.x, e.y, '#e8e0c8', 12)
                    burst(e.x, e.y, '#b0a888', 8)
                    shake = 5
                    if (s.room === 0) say('THE BONE PILLAR CRACKS', '#e8e0c8')
                    if (audible) playSfx('bonebreak')
                } else if (e.t === 'clockcandle') {
                    // a time candle breaks: the chime-burst pays the seconds
                    // back the way the heart pays its +1 — rising notes of the
                    // break's own chime, and the refund named on the banner
                    chimeBurst(e.x, e.y - 8)
                    say('+' + Math.round(CLOCK_REFUND / 60) + ' SECONDS', '#f8d070')
                    if (audible) playSfx('clockcandle')
                } else if (e.t === 'clockclear') {
                    // the clock pays out — score, and thirty seconds of the
                    // torch-clock back: the one refund of time in the run
                    burst(s.player.x, s.player.y - 16, '#f8d070', 18)
                    burst(s.player.x, s.player.y - 16, '#fff0b0', 10)
                    shake = 8
                    flash = 5
                    payT = 110                 // the HUD's payout flash — the refund gets a body
                    say('THE CLOCK PAYS OUT', '#f8d070')
                    if (audible) playSfx('clockclear')
                } else if (e.t === 'corridorpay') {
                    // the corridor pays its cache (#8135): score, and the
                    // keep's dagger steel — four hearts. Bone burst, not gold:
                    // the clock pays in time's color, the corridor in bone's.
                    // No payT — that flash is the TIME text's, and time is
                    // not what this pays.
                    burst(s.player.x, s.player.y - 16, '#e8e0c8', 16)
                    burst(s.player.x, s.player.y - 16, '#f83600', 8)
                    shake = 8
                    flash = 5
                    say('THE CORRIDOR PAYS — HEARTS +4', '#e8e0c8')
                    if (audible) playSfx('corridorpay')
                } else if (e.t === 'orb') {
                    // the payout arms the quiver — five blessed volleys until
                    // the throne. Steel, never sand-gold: the accent law.
                    burst(s.player.x, s.player.y - 16, '#c8c8d8', 14)
                    burst(s.player.x, s.player.y - 16, '#f8f8f8', 8)
                    say('THE QUIVER IS BLESSED', '#c8c8d8')
                    if (audible) playSfx('orbget')
                } else if (e.t === 'crossget') {
                    // the knight's payout banks the cross — three volleys of
                    // steel that come home. Steel, never sand-gold.
                    burst(s.player.x, s.player.y - 16, '#c8c8d8', 12)
                    say('THE CROSS BANKED — UP+A HURLS', '#c8c8d8')
                    if (audible) playSfx('crossget')
                } else if (e.t === 'axeget') {
                    // the knight's own drop banks the axe — three throws of his
                    // steel that come home. Plate-tint, never sand-gold.
                    burst(s.player.x, s.player.y - 16, '#b8b8c8', 12)
                    say('THE AXE BANKED — DOWN+B THROWS', '#b8b8c8')
                    if (audible) playSfx('axeget')
                } else if (e.t === 'hwget') {
                    // the knight's second prize banks the holy water — two
                    // flasks, and the pillar denies the ground. Glass-blue,
                    // never sand-gold. (#8127 stage 8)
                    burst(s.player.x, s.player.y - 16, '#c8dce8', 12)
                    say('THE HOLY WATER BANKED — DOWN+B KINDLES', '#c8dce8')
                    if (audible) playSfx('hwget')
                } else if (e.t === 'stopget') {
                    // the watch niche's payout banks the stopwatch — three
                    // holds of stopped time. Steel, never sand-gold. (#7904)
                    burst(s.player.x, s.player.y - 16, '#c8c8d8', 12)
                    say('THE WATCH BANKED — UP+B HOLDS', '#c8c8d8')
                    if (audible) playSfx('stopget')
                } else if (e.t === 'msget') {
                    // the iron candle's relic: the morning star — the lash
                    // grows longer and quicker, the bite unchanged. (#8127)
                    burst(e.x, e.y - 12, '#c8c8d8', 12)
                    say('THE MORNING STAR — LONGER FASTER WHIP', '#c8c8d8')
                    if (audible) playSfx('msget')
                } else if (e.t === 'coin') {
                    // the fallen's pay: the keep's gold — score, never ammo.
                    // Frequent by design; a burst and a chime, no words. (#8127)
                    burst(s.player.x, s.player.y - 16, '#f8c848', 8)
                    if (audible) playSfx('coin')
                } else if (e.t === 'meat') {
                    // the fallen's meat (#12323): the wage law's turn — blood
                    // returns to the keeper, never score. A warm burst, words,
                    // and a bite under a rise.
                    burst(s.player.x, s.player.y - 16, '#c87850', 10)
                    say("THE MEAT — THE KEEPER'S BLOOD RESTORED", '#c87850')
                    if (audible) playSfx('meat')
                } else if (e.t === 'bell') {
                    // the ancestral bell: the corridor's toll, worth ten
                    // coins — one per run, and the keeper hears it ring. (#8127)
                    burst(s.player.x, s.player.y - 20, '#e8e0c8', 12)
                    say('THE ANCESTRAL BELL — +1000', '#e8e0c8')
                    if (audible) playSfx('bell')
                } else if (e.t === 'ringget') {
                    // the Sovereign's ring: worn once found, for the rest of
                    // the run — the first wound of each pair costs no blood. (#8127)
                    burst(e.x, e.y - 12, '#f8c848', 12)
                    say("THE SOVEREIGN'S RING — THE FIRST BLOWS COST NO BLOOD", '#f8c848')
                    if (audible) playSfx('ringget')
                } else if (e.t === 'ringblock') {
                    // the ring takes the blow: the hit lands, the blood does
                    // not — a ping of steel on gold. (#8127)
                    burst(s.player.x, s.player.y - 16, '#f8c848', 6)
                    if (audible) playSfx('ringblock')
                } else if (e.t === 'clockexpire') {
                    // the room clock dies: the door spits you out, no payout
                    say('THE CLOCK DIES', '#8888a8')
                    shake = 6
                    if (audible) playSfx('clockexpire')
                } else if (e.t === 'hurt') {
                    // the whip landed — on the room's foe, or on the Sovereign's crown
                    if (s.room === 2) {
                        burst(s.boss.x, s.boss.y - 32, '#f8e088', 8)
                        shake = 5
                        if (audible) playSfx('bossHit')
                    } else if (s.room === 5) {
                        // the head took the lash or the steel — pale marble dust
                        // at the head that was struck (its own coordinates ride
                        // the event; room 5 has no hall foe to stand in for it)
                        burst(e.x, e.y - 4, '#c8d4e8', 8)
                        shake = 5
                        if (audible) playSfx('gorgonhit')
                    } else {
                        const foe = s.room === 1 ? s.knight : s.room === 4 ? s.corridorFoe : s.skeleton
                        burst(foe.x, foe.y - 16, s.room === 1 ? '#b8b8c8' : '#e8e0c8', 8)
                        shake = 5
                        if (audible) playSfx(s.room === 1 ? 'knightthrow' : 'skelhit')
                    }
                } else if (e.t === 'gorgondead') {
                    // the head comes apart — marble, shade and the curse-ember
                    // leaving it; the coin already falls where it fell
                    burst(e.x, e.y - 4, '#c8d4e8', 12)
                    burst(e.x, e.y - 4, '#8a94a8', 8)
                    burst(e.x, e.y - 4, '#a058e0', 6)
                    shake = 8
                    if (audible) playSfx('gorgondead')
                } else if (e.t === 'apexclear') {
                    // the top's vigil is complete — the keep's last hearts
                    // banked whole, the top pays the keep's last ammo
                    say("THE KEEP'S LAST HEARTS", '#f8d800')
                    burst(s.player.x, s.player.y - 14, '#f8d800', 10)
                    shake = 6
                    if (audible) playSfx('apexclear')
                } else if (e.t === 'clang') {
                    // steel rings off the robed body — the hood keeps the crown
                    burst(s.boss.x, s.boss.y - 20, '#b8b8c8', 5)
                    shake = 3
                    if (audible) playSfx('clang')
                } else if (e.t === 'bolt') {
                    // a curse bolt leaves flat, where the keeper stood
                    if (audible) playSfx('bolt')
                } else if (e.t === 'bossetel') {
                    // the fold-away, or the charge: air through a column
                    if (audible) playSfx('bossetel')
                } else if (e.t === 'unveil') {
                    // the veil burns away; the king rises bare
                    burst(s.boss.x, s.boss.y - 24, '#a058e0', 14)
                    burst(s.boss.x, s.boss.y - 32, '#f8e088', 8)
                    shake = 10
                    flash = 6
                    rumble(300, 1)
                    say('THE VEIL BURNS AWAY', '#a058e0')
                    if (audible) playSfx('unveil')
                } else if (e.t === 'converge') {
                    // the win wash interrupted (#8629): the curse does not
                    // disperse — it gathers on the crown's ash, violet falling
                    // inward while the room's gold gutters out
                    burst(s.boss.x, s.boss.y - 20, '#a058e0', 16)
                    burst(s.boss.x, s.boss.y - 28, '#5828a0', 8)
                    shake = 8
                    flash = 4
                    rumble(400, 0.6)
                    say('THE CURSE CONVERGES', '#a058e0')
                    if (audible) playSfx('converge')
                } else if (e.t === 'risen') {
                    // the demon beneath the crown rises — fire, not the pale
                    // light; the throne room's own dark answers
                    burst(s.boss.x, s.boss.y - 24, '#f85800', 18)
                    burst(s.boss.x, s.boss.y - 12, '#f8a800', 12)
                    burst(s.boss.x, s.boss.y - 36, '#f8d800', 8)
                    shake = 14
                    flash = 8
                    rumble(600, 1)
                    say('THE DEMON BENEATH THE CROWN', '#f85800')
                    if (audible) playSfx('risen')
                } else if (e.t === 'firebolt') {
                    // the demon's flame leaves — faster than the curse's zip
                    if (audible) playSfx('firebolt')
                } else if (e.t === 'bosscrumble') {
                    // the king comes apart — bone, gold and ash
                    burst(s.boss.x, s.boss.y - 16, '#e8e0c8', 16)
                    burst(s.boss.x, s.boss.y - 12, '#f8e088', 12)
                    burst(s.boss.x, s.boss.y - 8, '#6a6470', 10)
                    shake = 16
                    flash = 10
                    rumble(500, 1)
                    say('THE SOVEREIGN CRUMBLES', '#f8e088')
                    if (audible) playSfx('bosscrumble')
                } else if (e.t === 'hallscleared') {
                    // the Iron Knight's crumble banks the both-halls milestone
                    say('THE KEEP FALLS SILENT', '#b8b8c8')
                    if (audible) playSfx('hall')
                } else if (e.t === 'skeldead') {
                    // the bonewright is down — the Gate Hall's, or the corridor's
                    // when the keeper is in room 4 (#8135). Same bone, same
                    // crumble; the room decides which body scatters.
                    const f = s.room === 4 ? s.corridorFoe : s.skeleton
                    burst(f.x, f.y - 12, '#e8e0c8', 16)
                    shake = 12
                    flash = 8
                    rumble(300, 1)
                    say('BONEWRIGHT DOWN', '#e8e0c8')
                    if (audible) playSfx('skeldead')
                } else if (e.t === 'batdive') {
                    // the roost wakes (#12312): the screech is the tell — the
                    // swoop gathers where the lash cracked, so the ear leads
                    if (audible) playSfx('batdive')
                } else if (e.t === 'batdead') {
                    // the swoop cut down: wing-dust where it landed
                    burst(s.bat.x, s.bat.y - 6, '#5a5a6c', 10)
                    shake = 6
                    if (audible) playSfx('batdead')
                } else if (e.t === 'knightdead') {
                    burst(s.knight.x, s.knight.y - 12, '#b8b8c8', 16)
                    burst(s.knight.x, s.knight.y - 12, '#787888', 10)
                    shake = 14
                    flash = 8
                    rumble(400, 1)
                    say('IRON KNIGHT DOWN', '#b8b8c8')
                    if (audible) playSfx('knightdead')
                } else if (e.t === 'throw') {
                    if (audible) playSfx(s.room === 1 ? 'knightthrow' : 'throw')
                } else if (e.t === 'dagger') {
                    if (audible) playSfx(e.triple ? 'dagger3' : 'dagger')
                } else if (e.t === 'cross') {
                    if (audible) playSfx('cross')
                } else if (e.t === 'axe') {
                    if (audible) playSfx('axe')
                } else if (e.t === 'hw') {
                    if (audible) playSfx('hw')
                } else if (e.t === 'shatter') {
                    // the glass breaks and the pillar kindles — a pale burst at
                    // the break, the water's voice under the hiss (#8127 stage 8)
                    burst(e.x, e.y, '#c8dce8', 8)
                    if (audible) playSfx('shatter')
                } else if (e.t === 'stopfire') {
                    // the hold: the hall stops; only the player keeps time (#7904)
                    say('TIME HELD', '#f4f4f8')
                    if (audible) playSfx('stopfire')
                } else if (e.t === 'axegone') {
                    if (audible) playSfx('axegone')
                } else if (e.t === 'stair') {
                    if (audible) playSfx('stair')
                } else if (e.t === 'bonk') {
                    shake = 4
                    if (audible) playSfx('bonk')
                } else if (e.t === 'descend') {
                    say('THE DESCENT', '#58d8f8')
                    if (audible) playSfx('descend')
                } else if (e.t === 'arrive') {
                    say(e.room === 5 ? 'THE CATHEDRAL TOP' : e.room === 4 ? 'THE BONE CORRIDOR' : e.room === 3 ? 'THE CLOCK ROOM' : e.room === 2 ? 'THE THRONE ROOM' : e.room === 1 ? 'THE VIGIL HALL' : 'THE GATE HALL', '#58d8f8')
                    // the area law (#8127 stage 7): the bed follows the keeper
                    // into the room — a same-track re-arrival is a no-op. The
                    // throne room tolls under a duck so the sting peaks over it.
                    if (audible) {
                        audioController.startMusic(ROOM_BEDS[e.room] || 'underground')
                        if (e.room === 2) { audioController.duckMusic(0.35, 0.6); playSfx('thronesting') }
                        playSfx('banner')
                    }
                } else if (e.t === 'continue') {
                    say('THE VIGIL RESUMES', '#f8d800')
                    if (audible) playSfx('continue')
                } else if (e.t === 'hit') {
                    burst(s.player.x, s.player.y - 14, '#e84a2e', 8)
                    shake = 10
                    flash = 6
                    if (audible) playSfx('hurt')
                } else if (e.t === 'die') {
                    shake = 14
                    flash = 10
                    rumble(400, 1)
                    if (audible) playSfx('die')
                } else if (e.t === 'respawn') {
                    if (audible) playSfx('respawn')
                } else if (e.t === 'win') {
                    if (audible) playSfx('win')
                    say('THE VIGIL ENDS', '#58f878')
                }
            }
        }

        const finish = (s) => {
            if (!s.end) return
            audioController.stopMusic()
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.whip-candle.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            const info = { score: s.score, win: s.phase === 'won', reason: s.end.reason, top: topScore }
            finalInfoRef.current = info
            setFinalInfo(info)
            setContLeft(info.win ? 0 : 9)
            setSc('over')
        }

        // over-screen retry: a loss offers the CONTINUE — the hall you died
        // in stands between you and the end (the sim restores it); a win runs
        // it back from the top
        const retry = () => {
            const fi = finalInfoRef.current
            if (fi && !fi.win && gs && continueRun(gs)) {
                finalInfoRef.current = null
                setFinalInfo(null)
                keys = { l: false, r: false, up: false, down: false, whip: false, jump: false }
                shake = 0; flash = 0; payT = 0; parts = []; clearBanners(banners)
                bossPrev = ''; dustT = -1
                setSc('play')
                audioController.startMusic(ROOM_BEDS[gs.room] || 'underground')
                return
            }
            startPlay()
        }
        retryRef.current = retry
        toAttractRef.current = () => { setSc('attract'); buildDemo() }

        const startPlay = () => {
            gs = makeGame()
            parts = []
            clearBanners(banners)
            shake = 0
            flash = 0
            payT = 0
            bossPrev = ''
            dustT = -1
            setFinalInfo(null)
            setSc('play')
            audioController.startMusic(ROOM_BEDS[gs.room] || 'underground')
            playSfx('banner')
        }

        const buildDemo = () => { demo = makeGame() }

        // ---------------------------------------------------- paint ----
        const paint = () => {
            ctx.save()
            if (shake > 0) {
                ctx.translate(((shake * 7919) % 5) - 2, ((shake * 104729) % 5) - 2)
                shake--
            }
            ctx.fillStyle = '#000'
            ctx.fillRect(-4, -4, W + 8, H + 8)
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) { ctx.restore(); return }
            paintWorld(ctx, s, s.tick)
            paintHud(ctx, s, topScore, payT)
            // particles
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.ttl--
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            // banners (#7887 item 5): one banner reads on the line at a time —
            // the queue turns close-together events over in sequence instead
            // of stacking them into overlapping lines. A lone banner keeps the
            // old reading line, rise-and-fade and auto-fit; the grey tail is
            // unchanged. Two banners can never share a frame, so two lines
            // can never overlap.
            const banner = tickBanners(banners)
            if (banner) {
                const y = 66 - (70 - banner.ttl) * 0.25
                // auto-fit: 21 chars is the scale-2 ceiling (6px advance × 2,
                // W = 256); anything longer drops a step instead of clipping
                // off both edges — the hourglass and cross banners overflow
                const sc = textWidth(banner.msg, 2) > W - 6 ? 1 : 2
                text5(ctx, banner.msg, W / 2 - textWidth(banner.msg, sc) / 2, y, banner.ttl > 30 ? banner.col : '#787878', sc)
            }
            if (payT > 0) payT--
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,56,0,${flash / 26})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            ctx.restore()
        }

        // ---------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) acc = 0
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        // the demo runs the variant (#7887 item 7): the same
                        // autopilot with the clock-room detour — the attract
                        // shows players the secret; the proof run's ledger
                        // (plan(gs), no variant) never moves
                        step(demo, plan(demo, 1))
                        handleEvents(demo, false)
                        if (demo.end) buildDemo()
                    } else if (screenRef.current === 'play' && gs) {
                        if (!gs.end) {
                            step(gs, {
                                left: keys.l, right: keys.r, up: keys.up, down: keys.down,
                                a: keys.whip, b: keys.jump,
                            })
                            handleEvents(gs, true)
                            clockVoice(gs)
                            bossJuice(gs)
                        }
                        finish(gs)   // also catches an end set outside the loop (contract step)
                    }
                }
            }
            paint()
        }

        // ---------------------------------------------------- input ----
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                startPlay()
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { retry(); return }
                setSc('attract'); buildDemo(); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowUp') keys.up = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'Space') keys.whip = true
            else if (code === 'KeyX') keys.jump = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowUp') keys.up = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'Space') keys.whip = false
            else if (e.code === 'KeyX') keys.jump = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                retry()
                return
            }
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = fitFill(W, H, r.width - 8, r.height - 60)
            canvas.style.width = `${W * s}px`
            canvas.style.height = `${H * s}px`
        }
        window.addEventListener('resize', resize)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__whipCandleTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, end: s.end || null,
                        playerX: Math.round(s.player.x), playerHp: s.player.hp,
                        playerState: s.player.state,
                        room: s.room,
                        skelX: Math.round(s.skeleton.x), skelHp: s.skeleton.hp,
                        knightX: Math.round(s.knight.x), knightHp: s.knight.hp,
                        candle: s.candle.alive, ironCandle: s.ironCandle.alive,
                        hearts: s.hearts, score: s.score,
                        niche: s.niche.alive, glass: s.glass, orb: s.orb, cross: s.cross, slowT: s.slowT, hw: s.hw, bottles: s.bottles.length, flames: s.flames.length,
                        stop: s.stop, stopT: s.stopT, stopNiche: s.stopNiche.alive,
                        bossHp: s.boss.hp, bossPhase: s.boss.phase,
                        bossState: s.boss.state, bossX: Math.round(s.boss.x),
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'whip-candle',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame()
                    parts = []; clearBanners(banners); shake = 0; flash = 0
                    bossPrev = ''; dustT = -1
                    keys = { l: false, r: false, up: false, down: false, whip: false, jump: false }
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, a: !!pad.a, b: !!pad.b })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, phase: gs.phase,
                    playerX: Math.round(gs.player.x), playerHp: gs.player.hp,
                    playerState: gs.player.state, room: gs.room,
                    skelX: Math.round(gs.skeleton.x), skelHp: gs.skeleton.hp,
                    knightX: Math.round(gs.knight.x), knightHp: gs.knight.hp,
                    candle: gs.candle.alive, ironCandle: gs.ironCandle.alive,
                    hearts: gs.hearts, lives: gs.lives,
                    niche: gs.niche.alive, glass: gs.glass, orb: gs.orb, cross: gs.cross, slowT: gs.slowT, hw: gs.hw, bottles: gs.bottles.length, flames: gs.flames.length,
                    stop: gs.stop, stopT: gs.stopT, stopNiche: gs.stopNiche.alive,
                    bossHp: gs.boss.hp, bossPhase: gs.boss.phase,
                    bossState: gs.boss.state, bossX: Math.round(gs.boss.x),
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.end != null, phase: gs ? gs.phase : 'attract' }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic()
            if (import.meta.env.DEV) { if (window.__whipCandleTest) delete window.__whipCandleTest; unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    // the continue countdown: nine seconds on the over screen of a loss,
    // then the attract demo takes the hall back
    useEffect(() => {
        if (screen !== 'over' || !finalInfo || finalInfo.win) return undefined
        let n = 9
        setContLeft(n)
        const iv = setInterval(() => {
            n -= 1
            if (n <= 0) { clearInterval(iv); toAttractRef.current?.(); return }
            setContLeft(n)
        }, 1000)
        return () => clearInterval(iv)
    }, [screen, finalInfo])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.win ? 'text-yellow-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.win ? 'THE VIGIL ENDS' : finalInfo.reason === 'time' ? 'THE CLOCK DIED' : 'THE VIGIL FALLS'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.win ? 'the Sovereign is dust' : finalInfo.reason === 'time' ? 'the torch-clock ran out' : 'Graymount keeps its dead'}</p>
                    {finalInfo.win ? (
                        <p className="text-sm text-cyan-100/80 mb-2">ENTER / R runs it back</p>
                    ) : (
                        <p className="text-sm text-yellow-300 font-bold mb-2 animate-pulse">CONTINUE? {contLeft} &middot; ENTER / R / TAP</p>
                    )}
                    {!finalInfo.win && <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>}
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'WHIP & CANDLE')} onResume={handleResume} />}
            <VirtualControls
                visible={play && !paused}
                secondAction={{ label: 'JUMP', code: 'KeyX' }}
            />
        </div>
    )
}

export default WhipAndCandleGame