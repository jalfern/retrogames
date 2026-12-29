// WHIP & CANDLE — the sound table. The whip cracks in three registers (tap
// snaps high and thin, hold growls, full charge tears); the cursed candle
// shatters into a curse sigh; the heart chimes on the catch; bones crack and
// crumble; the axe arcs with a metallic whiff and lands as a clink. Deaths
// read as a falling thud, the win as the fanfare, the hall lost as the dirge.
// Pure data — the shell plays recipes voice by voice.
//
// Recipes are lists of voices (the AudioController primitives):
//   { k:'tone',  f, d, w, v }   { k:'sweep', f0, f1, d, w, v }
//   { k:'noise', d, v }         { k:'fanfare' }   { k:'death' }

export const SFX = {
    // tap lash: a thin snap
    whip1: [
        { k: 'noise', d: 0.04, v: 0.07 },
        { k: 'sweep', f0: 900, f1: 320, d: 0.06, w: 'sawtooth', v: 0.05 },
    ],
    // held lash: a growling crack
    whip2: [
        { k: 'noise', d: 0.06, v: 0.09 },
        { k: 'sweep', f0: 700, f1: 220, d: 0.1, w: 'sawtooth', v: 0.07 },
    ],
    // full charge: the tear — low body under a high rip
    whip3: [
        { k: 'noise', d: 0.09, v: 0.12 },
        { k: 'sweep', f0: 1200, f1: 180, d: 0.14, w: 'sawtooth', v: 0.08 },
        { k: 'tone', f: 110, d: 0.07, w: 'square', v: 0.09 },
    ],
    // the cursed candle breaks: glass into a curse sigh
    candle: [
        { k: 'tone', f: 1568, d: 0.06, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.08, v: 0.08 },
        { k: 'sweep', f0: 800, f1: 140, d: 0.24, w: 'triangle', v: 0.07 },
    ],
    // the heart caught: two rising chimes
    heart: [
        { k: 'tone', f: 660, d: 0.07, w: 'square', v: 0.08 },
        { k: 'tone', f: 990, d: 0.11, w: 'square', v: 0.08 },
    ],
    // bone takes the whip: a crack under a thud
    skelhit: [
        { k: 'tone', f: 180, d: 0.05, w: 'square', v: 0.1 },
        { k: 'noise', d: 0.05, v: 0.08 },
    ],
    // the bonewright is down: the crumble
    skeldead: [
        { k: 'noise', d: 0.16, v: 0.12 },
        { k: 'sweep', f0: 320, f1: 70, d: 0.22, w: 'triangle', v: 0.08 },
    ],
    // the roost wakes (#12312): a tear of wings over a falling screech
    batdive: [
        { k: 'noise', d: 0.09, v: 0.07 },
        { k: 'sweep', f0: 900, f1: 240, d: 0.18, w: 'sawtooth', v: 0.05 },
    ],
    // the swoop cut down: wings fold into a dry flutter under a thud
    batdead: [
        { k: 'noise', d: 0.12, v: 0.09 },
        { k: 'sweep', f0: 260, f1: 60, d: 0.16, w: 'triangle', v: 0.07 },
    ],
    // bone takes the whip — the door or a pillar cracks (#8135): a dry snap
    // under a settling thud. Bone's own voice: no glass, no gold, no ring —
    // the architecture of the corridor, larger than the bonewright's crack
    bonebreak: [
        { k: 'noise', d: 0.07, v: 0.1 },
        { k: 'tone', f: 240, d: 0.05, w: 'square', v: 0.08 },
        { k: 'sweep', f0: 400, f1: 90, d: 0.16, w: 'triangle', v: 0.07 },
    ],
    // the axe leaves the hand: a metallic whiff
    throw: [
        { k: 'sweep', f0: 300, f1: 820, d: 0.1, w: 'sawtooth', v: 0.06 },
        { k: 'noise', d: 0.04, v: 0.05 },
    ],
    // the dagger leaves the hand: a short, bright shing — higher and thinner
    // than the axe's whiff; one heart's worth of steel, spent in a moment
    dagger: [
        { k: 'sweep', f0: 1400, f1: 2600, d: 0.07, w: 'triangle', v: 0.05 },
        { k: 'tone', f: 2093, d: 0.04, w: 'square', v: 0.03 },
        { k: 'noise', d: 0.03, v: 0.04 },
    ],
    // the blessed quiver looses a volley: the same shing snapped three —
    // three steel voices at once, a hair brighter than the single throw
    dagger3: [
        { k: 'sweep', f0: 1400, f1: 2600, d: 0.07, w: 'triangle', v: 0.05 },
        { k: 'tone', f: 2093, d: 0.04, w: 'square', v: 0.03 },
        { k: 'tone', f: 2637, d: 0.05, w: 'triangle', v: 0.035 },
        { k: 'noise', d: 0.04, v: 0.05 },
    ],
    // the cross leaves the hand: the dagger's shing, heavier and rising —
    // more steel in the air, one heart's worth, coming back (#7904 stage 2)
    cross: [
        { k: 'sweep', f0: 900, f1: 2200, d: 0.11, w: 'triangle', v: 0.06 },
        { k: 'tone', f: 1760, d: 0.05, w: 'square', v: 0.035 },
        { k: 'noise', d: 0.05, v: 0.05 },
    ],
    // the keeper's axe leaves the hand: the knight's own whiff an octave down —
    // heavier steel arcing under its own weight, one heart and one banked
    // charge spent in the throw (#8127 item 2)
    axe: [
        { k: 'sweep', f0: 170, f1: 560, d: 0.12, w: 'sawtooth', v: 0.06 },
        { k: 'tone', f: 585, d: 0.05, w: 'square', v: 0.04 },
        { k: 'noise', d: 0.05, v: 0.05 },
    ],
    // the axe lands: a steel clink
    axegone: [
        { k: 'tone', f: 1240, d: 0.04, w: 'square', v: 0.06 },
        { k: 'tone', f: 1860, d: 0.05, w: 'triangle', v: 0.04 },
    ],
    // the keeper is hurt: a low thud under a fall
    hurt: [
        { k: 'tone', f: 100, d: 0.07, w: 'square', v: 0.1 },
        { k: 'sweep', f0: 220, f1: 90, d: 0.13, w: 'sawtooth', v: 0.07 },
    ],
    // a life spent: the fall
    die: [
        { k: 'sweep', f0: 400, f1: 60, d: 0.3, w: 'triangle', v: 0.09 },
        { k: 'noise', d: 0.12, v: 0.07 },
    ],
    // back at the door: a rising clear tone
    respawn: [
        { k: 'sweep', f0: 220, f1: 660, d: 0.14, w: 'square', v: 0.06 },
    ],
    // the jump: a short blip
    jump: [
        { k: 'sweep', f0: 300, f1: 520, d: 0.07, w: 'square', v: 0.05 },
    ],
    // the hall is cleared: the fanfare
    win: [
        { k: 'fanfare' },
        { k: 'tone', f: 1568, d: 0.22, w: 'square', v: 0.08 },
    ],
    // the Vigil falls: the dirge
    lose: [
        { k: 'death' },
    ],
    // the banner: one rising clear tone
    banner: [
        { k: 'sweep', f0: 440, f1: 880, d: 0.12, w: 'square', v: 0.05 },
    ],
    // boots on the strip: a slow stone scrape (one per climb, quiet)
    stair: [
        { k: 'noise', d: 0.05, v: 0.05 },
        { k: 'tone', f: 90, d: 0.05, w: 'square', v: 0.04 },
    ],
    // the head-bump law: a flat knock under the gallery
    bonk: [
        { k: 'tone', f: 140, d: 0.06, w: 'square', v: 0.09 },
        { k: 'noise', d: 0.03, v: 0.05 },
    ],
    // the Iron Knight's throw: heavier metal, lower whiff
    knightthrow: [
        { k: 'sweep', f0: 220, f1: 640, d: 0.12, w: 'sawtooth', v: 0.07 },
        { k: 'noise', d: 0.05, v: 0.06 },
    ],
    // the Iron Knight is down: an anvil crumble
    knightdead: [
        { k: 'noise', d: 0.2, v: 0.13 },
        { k: 'sweep', f0: 240, f1: 50, d: 0.28, w: 'triangle', v: 0.09 },
    ],
    // the descent: a falling stair into the dark
    descend: [
        { k: 'sweep', f0: 520, f1: 130, d: 0.3, w: 'triangle', v: 0.06 },
        { k: 'noise', d: 0.1, v: 0.05 },
    ],
    // the continue: a life spent, the vigil resumes
    continue: [
        { k: 'sweep', f0: 330, f1: 660, d: 0.16, w: 'square', v: 0.06 },
    ],
    // the sconce cracks: stone splitting under a glass tinkle
    niche: [
        { k: 'noise', d: 0.07, v: 0.1 },
        { k: 'tone', f: 220, d: 0.05, w: 'square', v: 0.08 },
        { k: 'tone', f: 1760, d: 0.05, w: 'triangle', v: 0.04 },
    ],
    // the hourglass caught: a clear three-note climb, cooler than the heart
    glassget: [
        { k: 'tone', f: 587, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 880, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 1175, d: 0.12, w: 'square', v: 0.07 },
    ],
    // the flip: the hall exhales — a falling sweep under a soft rush
    glass: [
        { k: 'sweep', f0: 900, f1: 240, d: 0.25, w: 'triangle', v: 0.07 },
        { k: 'noise', d: 0.12, v: 0.04 },
    ],
    // the glass runs out: time snaps back — a small rising blip
    glassend: [
        { k: 'sweep', f0: 300, f1: 700, d: 0.09, w: 'square', v: 0.05 },
    ],
    // ── the clock room (slice 7) ──
    // the room clock's voice (#7887 item 1): the escapement's two faces —
    // tick up, tock down, dry clicks of wood and brass. Quiet by law: the
    // race carries itself, the voice only marks the beat, and the tempo
    // (not the volume) rises as the seconds die — the shell rides the burn.
    clocktick: [
        { k: 'noise', d: 0.02, v: 0.035 },
        { k: 'tone', f: 1150, d: 0.025, w: 'square', v: 0.028 },
    ],
    clocktock: [
        { k: 'noise', d: 0.02, v: 0.035 },
        { k: 'tone', f: 760, d: 0.03, w: 'square', v: 0.028 },
    ],
    // the gilded block cracks: stone splitting under a gold chime — deeper
    // than the sconce's crack, because the door behind it is bigger
    clockblock: [
        { k: 'noise', d: 0.1, v: 0.1 },
        { k: 'sweep', f0: 420, f1: 120, d: 0.18, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 1319, d: 0.07, w: 'square', v: 0.05 },
        { k: 'tone', f: 1760, d: 0.09, w: 'triangle', v: 0.04 },
    ],
    // a time candle breaks: one bright, dry chime — higher and shorter than
    // the heart's, because what it pays is not ammo but seconds
    clockcandle: [
        { k: 'tone', f: 1568, d: 0.05, w: 'square', v: 0.06 },
        { k: 'tone', f: 2349, d: 0.07, w: 'triangle', v: 0.05 },
    ],
    // the clock pays out: the fanfare voice under a rising gold climb
    clockclear: [
        { k: 'fanfare' },
        { k: 'tone', f: 1047, d: 0.09, w: 'square', v: 0.07 },
        { k: 'tone', f: 1319, d: 0.09, w: 'square', v: 0.07 },
        { k: 'tone', f: 1568, d: 0.16, w: 'square', v: 0.08 },
    ],
    // the corridor pays its cache (#8135): a rising bone chime — the keep's
    // ammo counted out. Triangle, not square: warm where the clock's payout
    // is brass. The C climb (523-784-1047), a third below the cross's E.
    corridorpay: [
        { k: 'tone', f: 523, d: 0.07, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 784, d: 0.07, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 1047, d: 0.15, w: 'triangle', v: 0.09 },
    ],
    // the quiver blessed: a bright steel chime — the payout made audible,
    // higher and cleaner than the fanfare, because what it arms is steel
    orbget: [
        { k: 'tone', f: 1568, d: 0.07, w: 'triangle', v: 0.07 },
        { k: 'tone', f: 2093, d: 0.07, w: 'triangle', v: 0.06 },
        { k: 'tone', f: 2637, d: 0.14, w: 'square', v: 0.05 },
        { k: 'noise', d: 0.03, v: 0.03 },
    ],
    // the banked cross caught: the glass's climb a step warmer — the knight's
    // payout, three volleys of steel banked for the throw (#7904 stage 2)
    crossget: [
        { k: 'tone', f: 659, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 988, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 1319, d: 0.13, w: 'square', v: 0.07 },
    ],
    // ── the stopwatch (#7904 stage 3) ──
    // the sconce cracks: stone splitting under a steel tinkle — the watch's
    // own voice, brighter than the glass sconce's, because steel rings where
    // glass shatters
    stopniche: [
        { k: 'noise', d: 0.07, v: 0.1 },
        { k: 'tone', f: 220, d: 0.05, w: 'square', v: 0.08 },
        { k: 'tone', f: 2093, d: 0.05, w: 'triangle', v: 0.04 },
    ],
    // the banked stopwatch caught: the cross's climb, one bell brighter —
    // the sconce's payout, three stops banked for the throw
    stopget: [
        { k: 'tone', f: 784, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 1175, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 1568, d: 0.13, w: 'square', v: 0.07 },
    ],
    // the morning star caught (#8127): the cross's climb down an octave —
    // iron under the steel, the candle's own weight in the first note
    msget: [
        { k: 'tone', f: 330, d: 0.06, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.02, v: 0.03 },
        { k: 'tone', f: 494, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 659, d: 0.13, w: 'square', v: 0.07 },
    ],
    // the coin caught: struck metal's short chime — the keep's pay, never
    // the heart's chime's climb (#8127 item 3)
    coin: [
        { k: 'tone', f: 1319, d: 0.05, w: 'square', v: 0.06 },
        { k: 'tone', f: 1760, d: 0.09, w: 'square', v: 0.06 },
    ],
    // the meat banked (#12323): a heavy bite under a warm rise — blood
    // returning to the keeper, not the coin's struck chime
    meat: [
        { k: 'noise', d: 0.06, v: 0.09 },
        { k: 'tone', f: 294, d: 0.08, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 440, d: 0.14, w: 'triangle', v: 0.08 },
    ],
    // the ancestral bell: the corridor's toll — a deep strike under its
    // overtone, bone's own voice made heavy (#8127 item 3)
    bell: [
        { k: 'tone', f: 220, d: 0.4, w: 'triangle', v: 0.09 },
        { k: 'tone', f: 440, d: 0.3, w: 'triangle', v: 0.05 },
        { k: 'tone', f: 660, d: 0.2, w: 'sine', v: 0.03 },
    ],
    // the ring worn: the morning star's climb crowned an octave higher —
    // the keep's gold has found its keeper (#8127 item 3)
    ringget: [
        { k: 'tone', f: 392, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 523, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 659, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 784, d: 0.16, w: 'square', v: 0.08 },
    ],
    // the ring takes a blow: a bright ping of steel on gold — the hit lands,
    // the blood does not (#8127 item 3)
    ringblock: [
        { k: 'tone', f: 1568, d: 0.04, w: 'square', v: 0.06 },
        { k: 'tone', f: 2093, d: 0.07, w: 'triangle', v: 0.05 },
    ],
    // the banked axe caught: the cross's climb with the knight's own weight
    // under it — three banked throws in the first chord (#8127 item 2)
    axeget: [
        { k: 'tone', f: 440, d: 0.06, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.02, v: 0.03 },
        { k: 'tone', f: 659, d: 0.06, w: 'square', v: 0.07 },
        { k: 'tone', f: 880, d: 0.13, w: 'square', v: 0.07 },
    ],
    // the flask leaves the hand: a wet whiff — air under glass, the lob's own
    // rise, lighter than the axe's heavier steel (#8127 stage 8)
    hw: [
        { k: 'noise', d: 0.04, v: 0.04 },
        { k: 'sweep', f0: 400, f1: 700, d: 0.1, w: 'sine', v: 0.05 },
    ],
    // the glass breaks: a bright shatter under the water's hiss — the pillar
    // kindles where the flask fell (#8127 stage 8)
    shatter: [
        { k: 'noise', d: 0.09, v: 0.09 },
        { k: 'tone', f: 1568, d: 0.04, w: 'square', v: 0.06 },
        { k: 'tone', f: 2093, d: 0.06, w: 'square', v: 0.05 },
    ],
    // the banked holy water caught: the cross's climb in glass tones — water
    // under the steel, two flasks banked for the kindling (#8127 stage 8)
    hwget: [
        { k: 'tone', f: 523, d: 0.06, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 784, d: 0.06, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 1047, d: 0.13, w: 'triangle', v: 0.08 },
    ],
    // the watch fires: tick-tock — a dry tick under a lower tock, the hall's
    // own clock answering the keeper
    stopfire: [
        { k: 'tone', f: 1245, d: 0.04, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.02, v: 0.04 },
        { k: 'tone', f: 830, d: 0.06, w: 'triangle', v: 0.06 },
    ],
    // the watch runs out: time snaps back down — the glass's rising blip
    // inverted, a small falling chime
    stopend: [
        { k: 'sweep', f0: 700, f1: 300, d: 0.09, w: 'square', v: 0.05 },
    ],
    // the room clock dies: a low slam, the rattle of its guts shaking loose
    // as the door seals (#7887 item 1), and the spit-out sweep
    clockexpire: [
        { k: 'tone', f: 82, d: 0.16, w: 'square', v: 0.11 },
        { k: 'noise', d: 0.14, v: 0.09 },
        { k: 'sweep', f0: 240, f1: 60, d: 0.24, w: 'triangle', v: 0.07 },
        // the rattle: five short steel strikes bunched under the slam — the
        // escapement let go all at once, and the expiry gets its own signature
        { k: 'tone', f: 2350, d: 0.03, w: 'square', v: 0.045 },
        { k: 'tone', f: 1750, d: 0.035, w: 'square', v: 0.04 },
        { k: 'noise', d: 0.03, v: 0.05 },
        { k: 'tone', f: 2900, d: 0.025, w: 'triangle', v: 0.035 },
        { k: 'noise', d: 0.02, v: 0.04 },
    ],
    // ── the throne room (slice 6) ──
    // steel rings off the robed body: a hard metallic tick, no toll
    clang: [
        { k: 'tone', f: 1245, d: 0.04, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.03, v: 0.06 },
        { k: 'tone', f: 830, d: 0.06, w: 'triangle', v: 0.05 },
    ],
    // the crown struck: a brighter ring than the clang — the weak point pays
    bossHit: [
        { k: 'tone', f: 1660, d: 0.05, w: 'square', v: 0.08 },
        { k: 'tone', f: 2490, d: 0.04, w: 'triangle', v: 0.05 },
        { k: 'noise', d: 0.03, v: 0.05 },
    ],
    // a curse bolt leaves: a violet zip, flat and fast
    bolt: [
        { k: 'sweep', f0: 1400, f1: 500, d: 0.09, w: 'sawtooth', v: 0.05 },
        { k: 'noise', d: 0.03, v: 0.03 },
    ],
    // the fold-away / the charge: air rushing through a column — a soft whoosh
    bossetel: [
        { k: 'noise', d: 0.1, v: 0.05 },
        { k: 'sweep', f0: 240, f1: 720, d: 0.12, w: 'triangle', v: 0.04 },
    ],
    // the Sovereign's landing (#8127 stage 9): the fold-away's arrival, the
    // charge's end, the bare king's rise — a dead thud of boot on stone with
    // the room's low body under it. Heavier than the bolt's snap, lighter
    // than the crumble: a landing is weight, not ruin.
    bossland: [
        { k: 'noise', d: 0.07, v: 0.09 },
        { k: 'sweep', f0: 150, f1: 52, d: 0.13, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 78, d: 0.1, w: 'square', v: 0.06 },
    ],
    // the veil burns away: a curse sigh tearing open into a rising chime
    unveil: [
        { k: 'sweep', f0: 180, f1: 900, d: 0.4, w: 'sawtooth', v: 0.06 },
        { k: 'noise', d: 0.15, v: 0.05 },
        { k: 'tone', f: 1046, d: 0.12, w: 'square', v: 0.06 },
        { k: 'tone', f: 1568, d: 0.2, w: 'square', v: 0.06 },
    ],
    // the win wash interrupted (#8629): the curse's sigh INVERTING — a
    // falling sweep under a rising tension, the dispersal that never comes
    converge: [
        { k: 'sweep', f0: 900, f1: 160, d: 0.35, w: 'sawtooth', v: 0.06 },
        { k: 'noise', d: 0.2, v: 0.04 },
        { k: 'tone', f: 220, d: 0.3, w: 'triangle', v: 0.05 },
    ],
    // the demon beneath the crown rises: heavier than the veil's sigh, fire
    // under it — a rising roar with the room's low body beneath
    risen: [
        { k: 'sweep', f0: 120, f1: 640, d: 0.5, w: 'sawtooth', v: 0.08 },
        { k: 'noise', d: 0.25, v: 0.07 },
        { k: 'tone', f: 96, d: 0.35, w: 'square', v: 0.08 },
        { k: 'tone', f: 196, d: 0.2, w: 'triangle', v: 0.05 },
    ],
    // the demon's flame leaves: the bolt's zip, rougher — fire's own voice
    firebolt: [
        { k: 'sweep', f0: 1100, f1: 340, d: 0.1, w: 'sawtooth', v: 0.06 },
        { k: 'noise', d: 0.05, v: 0.05 },
    ],
    // the king crumbles: the whole room settling into dust
    bosscrumble: [
        { k: 'noise', d: 0.3, v: 0.1 },
        { k: 'tone', f: 82, d: 0.25, w: 'square', v: 0.09 },
        { k: 'sweep', f0: 300, f1: 60, d: 0.35, w: 'triangle', v: 0.07 },
        { k: 'tone', f: 1046, d: 0.15, w: 'square', v: 0.05 },
    ],
    // the both-halls milestone banks: two quiet chimes, the keep going still
    hall: [
        { k: 'tone', f: 660, d: 0.08, w: 'triangle', v: 0.05 },
        { k: 'tone', f: 990, d: 0.14, w: 'triangle', v: 0.05 },
    ],
    // the Sovereign's throne room: the entry toll — a low A bell under a
    // fifth, and the curse's shimmer falling to E♭3, the throne bed's own
    // dissonance. The shell ducks the bed so the toll peaks over it.
    thronesting: [
        { k: 'tone', f: 110, d: 0.55, w: 'triangle', v: 0.13 },
        { k: 'tone', f: 164.81, d: 0.4, w: 'sine', v: 0.07 },
        { k: 'sweep', f0: 1244.51, f1: 155.56, d: 0.6, w: 'triangle', v: 0.06 },
        { k: 'noise', d: 0.25, v: 0.05 },
    ],
    // ── the cathedral top (#8629, stage 2) ──
    // the head takes the lash or the steel: a marble tick under the serpent's
    // hiss — harder and higher than bone's crack, because the head is stone
    // that was never alive
    gorgonhit: [
        { k: 'tone', f: 880, d: 0.04, w: 'square', v: 0.07 },
        { k: 'noise', d: 0.04, v: 0.05 },
        { k: 'sweep', f0: 2400, f1: 900, d: 0.06, w: 'triangle', v: 0.03 },
    ],
    // the head comes apart: the crumble of stone under a crack, and the fall —
    // heavier than bone's crumble, with the curse's sigh leaving it
    gorgondead: [
        { k: 'noise', d: 0.14, v: 0.12 },
        { k: 'tone', f: 420, d: 0.05, w: 'square', v: 0.07 },
        { k: 'sweep', f0: 380, f1: 60, d: 0.26, w: 'triangle', v: 0.08 },
        { k: 'sweep', f0: 1200, f1: 300, d: 0.18, w: 'sine', v: 0.03 },
    ],
    // the top's vigil is complete: the keep's ammo counted out — the corridor's
    // rising bone chime crowned by the heart's own octave. The last of what the
    // keep pays is life itself.
    apexclear: [
        { k: 'tone', f: 523, d: 0.07, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 784, d: 0.07, w: 'triangle', v: 0.08 },
        { k: 'tone', f: 1047, d: 0.15, w: 'triangle', v: 0.09 },
        { k: 'tone', f: 1568, d: 0.22, w: 'square', v: 0.05 },
    ],
}

// The keep's area law (#8127 stage 7): one bed per space. The halls share
// the keep's underground loop; the Sovereign's arena gets its own heavy bed
// and the clock room its own burning one — the original changed music per
// area, and one loop for five rooms read as flat. The cathedral top (#8629
// stage 2) gets the highest and sparsest: the summit's silence is the goal.
// Pure data; the shell reads it on `arrive` (and on CONTINUE, which restores
// the hall you died in). Pinned in whipcandlecheck section 21.
export const ROOM_BEDS = { 0: 'underground', 1: 'underground', 2: 'throne', 3: 'clocktower', 4: 'underground', 5: 'summit' }

export const SFX_IDS = Object.keys(SFX)