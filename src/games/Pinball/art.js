// PINBALL — CABINET ONE — art layer (MODERN bar, issue #3103).
// A lit, reflective cabinet you want to look at: deep field playfield with a
// procedural sheen, neon lane guides, glowing 7-segment score, lamp bloom on
// every hit. All original and generated in code — nothing borrowed.
// Constants live here so pinballcheck can audit geometry without a DOM; the
// drawing functions take a ctx and are only ever called from index.jsx.

export const PAL = {
    fieldTop: '#141a3d',      // deep midnight-indigo playfield
    fieldBot: '#070a1e',
    lane: '#ffb02e',          // bold amber lane graphics
    laneDim: 'rgba(255,176,46,0.25)',
    laneRgb: '255,176,46',
    neon: '#31e1ff',          // cyan neon guides / targets
    hot: '#ff3d5e',           // bumper caps / alerts
    sling: '#ff8a3d',
    chrome: '#c9d4e8',
    glow: '#7fd8ff',
    score: '#ffb32e',         // 7-seg amber
    wood: '#3b2416',          // cabinet rail
    woodHi: '#5c3a22',
    dmd: '#ffb32e',           // dot-matrix insert (rung 3)
    dmdOff: 'rgba(255,179,46,0.11)',
    mag: '#9d7bff',           // magnet field violet
    // rgb triples + alpha-baked variants so every glow follows the cabinet
    hotRgb: '255,61,94',
    magRgb: '157,123,255',
    trailRgb: '190,210,255',
    spark: '180,205,255',
    capHi: '#ff8095',
    hotOff: 'rgba(255,61,94,0.18)',
    magOff: 'rgba(157,123,255,0.25)',
    hotSoft: 'rgba(255,61,94,0.85)',
    hotGlass: 'rgba(255,61,94,0.20)',
    glowOff: 'rgba(127,216,255,0.15)',
    hotDim: 'rgba(255,61,94,0.62)',
    kickerRgb: '255,176,46',
};

// CABINET TWO "EMBER RIDER" (#3232) — the hot build: oxblood field, gold
// lanes, ember-red alerts, and a teal magnet as its one cool accent.
export const PAL_EMBER = {
    fieldTop: '#2b0f10',
    fieldBot: '#120405',
    lane: '#ffd166',
    laneDim: 'rgba(255,209,102,0.25)',
    laneRgb: '255,209,102',
    neon: '#ff9d2e',
    hot: '#ff4d3a',
    sling: '#ffb05c',
    chrome: '#e8d9c4',
    glow: '#ffcf8a',
    score: '#ffdf9e',
    wood: '#2e1410',
    woodHi: '#55291d',
    dmd: '#ffdf9e',
    dmdOff: 'rgba(255,223,158,0.11)',
    mag: '#3ddad7',
    hotRgb: '255,77,58',
    magRgb: '61,218,215',
    trailRgb: '255,190,140',
    spark: '255,205,170',
    capHi: '#ff9a80',
    hotOff: 'rgba(255,77,58,0.18)',
    magOff: 'rgba(61,218,215,0.25)',
    hotSoft: 'rgba(255,77,58,0.85)',
    hotGlass: 'rgba(255,77,58,0.20)',
    glowOff: 'rgba(255,207,138,0.15)',
    hotDim: 'rgba(255,77,58,0.62)',
    kickerRgb: '255,158,74',
};

// ---- SKINS (#3259) — alternate art kits, one rung of the #3103 ladder ----
// The arcades sold ART KITS (Bally/Williams, late '70s): the same machine in a
// new dress. Same contract here: a kit is PALETTE ONLY — field, lamps, score,
// wood — every element paintField already colours from `pal`. No table data, no
// physics (#3103: a new look must never mean new physics). The check script
// audits key-parity across kits: a kit missing one key would silently paint a
// hole, so PAL's key set is the contract.

// CABINET ONE kit "TIDAL RUN" — the ocean dress: deep teal field, coral lane
// graphics, mint neon, sun-yellow alerts, ocean-blue magnet.
export const PAL_TIDE = {
    fieldTop: '#083038',
    fieldBot: '#02141a',
    lane: '#ff7a59',
    laneDim: 'rgba(255,122,89,0.25)',
    laneRgb: '255,122,89',
    neon: '#52f0b8',
    hot: '#ffd23d',
    sling: '#8ae0c0',
    chrome: '#d7f2ea',
    glow: '#7af0d8',
    score: '#5ee0b0',
    wood: '#123033',
    woodHi: '#1e4a4e',
    dmd: '#66e8c2',
    dmdOff: 'rgba(102,232,194,0.11)',
    mag: '#4fa8ff',
    hotRgb: '255,210,61',
    magRgb: '79,168,255',
    trailRgb: '150,240,210',
    spark: '170,235,220',
    capHi: '#ffe08a',
    hotOff: 'rgba(255,210,61,0.18)',
    magOff: 'rgba(79,168,255,0.25)',
    hotSoft: 'rgba(255,210,61,0.85)',
    hotGlass: 'rgba(255,210,61,0.20)',
    glowOff: 'rgba(122,240,216,0.15)',
    hotDim: 'rgba(255,210,61,0.62)',
    kickerRgb: '255,122,89',
};

// EMBER RIDER kit "TOXIC" — the acid dress: moss field, lime lanes, magenta
// neon, keep-the-fire alerts (legibility), electric-cyan magnet.
export const PAL_TOXIC = {
    fieldTop: '#10280f',
    fieldBot: '#050f04',
    lane: '#b6ff3d',
    laneDim: 'rgba(182,255,61,0.25)',
    laneRgb: '182,255,61',
    neon: '#ff5ce1',
    hot: '#ff9f1c',
    sling: '#d8ff7a',
    chrome: '#e3f0c8',
    glow: '#c8ff8a',
    score: '#b6ff3d',
    wood: '#1c2a10',
    woodHi: '#33491d',
    dmd: '#c6ff6e',
    dmdOff: 'rgba(198,255,110,0.11)',
    mag: '#45c9ff',
    hotRgb: '255,159,28',
    magRgb: '69,201,255',
    trailRgb: '200,255,138',
    spark: '210,245,160',
    capHi: '#ffcf70',
    hotOff: 'rgba(255,159,28,0.18)',
    magOff: 'rgba(69,201,255,0.25)',
    hotSoft: 'rgba(255,159,28,0.85)',
    hotGlass: 'rgba(255,159,28,0.20)',
    glowOff: 'rgba(200,255,138,0.15)',
    hotDim: 'rgba(255,159,28,0.62)',
    kickerRgb: '182,255,61',
};

// CABINET ONE kit "NOIR" (#3237 tail) — the after-hours dress: black-glass
// field, magenta lane graphics, violet neon, rose alerts, ice-blue magnet.
export const PAL_NOIR = {
    fieldTop: '#0a0a14',
    fieldBot: '#020208',
    lane: '#ff2ea6',
    laneDim: 'rgba(255,46,166,0.25)',
    laneRgb: '255,46,166',
    neon: '#8d7bff',
    hot: '#ff5c7a',
    sling: '#ff8ac4',
    chrome: '#e6e6f2',
    glow: '#c0a8ff',
    score: '#ff7ad1',
    wood: '#1a1024',
    woodHi: '#2e1c3e',
    dmd: '#ff9ad6',
    dmdOff: 'rgba(255,154,214,0.11)',
    mag: '#57b6ff',
    hotRgb: '255,92,122',
    magRgb: '87,182,255',
    trailRgb: '255,150,220',
    spark: '230,220,255',
    capHi: '#ff9ab8',
    hotOff: 'rgba(255,92,122,0.18)',
    magOff: 'rgba(87,182,255,0.25)',
    hotSoft: 'rgba(255,92,122,0.85)',
    hotGlass: 'rgba(255,92,122,0.20)',
    glowOff: 'rgba(192,168,255,0.15)',
    hotDim: 'rgba(255,92,122,0.62)',
    kickerRgb: '255,46,166',
};

// EMBER RIDER kit "GLACIER" (#3237 tail) — the cold run on the hot cab: ice
// blue field, silver lanes, cyan neon, keep-the-fire alerts, violet magnet.
export const PAL_GLACIER = {
    fieldTop: '#0b1e33',
    fieldBot: '#04101c',
    lane: '#e8f4ff',
    laneDim: 'rgba(232,244,255,0.25)',
    laneRgb: '232,244,255',
    neon: '#37c8ff',
    hot: '#ff6a2e',
    sling: '#9fdcff',
    chrome: '#f2f8ff',
    glow: '#a8e4ff',
    score: '#cfeeff',
    wood: '#12222e',
    woodHi: '#244052',
    dmd: '#bfe8ff',
    dmdOff: 'rgba(191,232,255,0.11)',
    mag: '#9f7bff',
    hotRgb: '255,106,46',
    magRgb: '159,123,255',
    trailRgb: '190,230,255',
    spark: '210,235,255',
    capHi: '#ff9a6b',
    hotOff: 'rgba(255,106,46,0.18)',
    magOff: 'rgba(159,123,255,0.25)',
    hotSoft: 'rgba(255,106,46,0.85)',
    hotGlass: 'rgba(255,106,46,0.20)',
    glowOff: 'rgba(168,228,255,0.15)',
    hotDim: 'rgba(255,106,46,0.62)',
    kickerRgb: '232,244,255',
};

// EMBER RIDER kit "INFERNO" (#3794) — the hotter dress the pair was missing:
// the machine heats until the playfield chars to black glass, the lane graphics
// burn to incandescent white, and the neon runs molten lava-orange. The teal
// magnet stays (CABINET TWO's one cool accent, #3232), just paler against the
// char. Paired by law (#3259): palette only, 27-key parity, no physics.
export const PAL_INFERNO = {
    fieldTop: '#1c0506',
    fieldBot: '#050101',
    lane: '#fff3d0',
    laneDim: 'rgba(255,243,208,0.25)',
    // #3793: the lit-hierarchy law reads laneRgb for single-lit faces — kits
    // ship every key the law touches (parity).
    laneRgb: '255,243,208',
    neon: '#ff6a00',
    hot: '#ff2d1a',
    sling: '#ffd0a0',
    chrome: '#ffeedd',
    glow: '#ffb14d',
    score: '#ffedb8',
    wood: '#20090a',
    woodHi: '#3f1410',
    dmd: '#ffe6a0',
    dmdOff: 'rgba(255,230,160,0.11)',
    mag: '#45e0dc',
    hotRgb: '255,45,26',
    magRgb: '69,224,220',
    trailRgb: '255,220,160',
    spark: '255,240,200',
    capHi: '#ffb27a',
    hotOff: 'rgba(255,45,26,0.18)',
    magOff: 'rgba(69,224,220,0.25)',
    hotSoft: 'rgba(255,45,26,0.85)',
    hotGlass: 'rgba(255,45,26,0.20)',
    glowOff: 'rgba(255,177,77,0.15)',
    hotDim: 'rgba(255,45,26,0.62)',
    kickerRgb: '255,243,208',
};

// #3793: lit-hierarchy law (display-only, stateHash-clean). A real machine
// reads three intensity CLASSES at a glance: single lit (one banked lock, a
// lane progress lamp, a ready kickback) sit low and steady in lane amber; a
// completed SET flashes hot; the jackpot moment (multiball live) strobes
// every lit lamp full white, faster and hotter. Every playfield lamp takes
// its brightness from these helpers so the classes can never drift back into
// one look — the #3793 complaint was that progress, sets and jackpots all
// glowed at a single class.
export const LAMP_UNLIT = 0, LAMP_SINGLE = 1, LAMP_SET = 2, LAMP_JACKPOT = 3

// The jackpot window: the pack is live, or its flash is announcing it.
export function jackpotNow(gs) { return !!gs.multiball || gs.mbFlash > 0 }

// `level` is LAMP_SINGLE for plain progress or LAMP_SET for a completed set
// (and for the score-just-landed flashes). A dark lamp never escalates.
export function lampClass(level, jackpot) { return level > 0 && jackpot ? LAMP_JACKPOT : level }

// The single source of brightness. `fill`/`alt` alternate on a `rate`-shifted
// frame clock (rate 0 = steady); bloom and alpha rise strictly with the class.
export function lampLook(cls, pal) {
    if (cls === LAMP_JACKPOT) return { fill: '#ffffff', alt: pal.hot, blur: 20, alpha: 1, rate: 2 }
    if (cls === LAMP_SET) return { fill: '#ffffff', alt: pal.hot, blur: 10, alpha: 1, rate: 3 }
    if (cls === LAMP_SINGLE) return { fill: pal.lane, alt: null, blur: 4, alpha: 0.72, rate: 0 }
    return { fill: pal.hotOff, alt: null, blur: 0, alpha: 0.4, rate: 0 }
}

// Current-phase fill: the flash/strobe classes flip white↔hot on their rate.
export function lampFill(look, tick) {
    return look.rate > 0 && (tick >> look.rate) % 2 === 0 ? look.fill : (look.alt || look.fill)
}

export const SCORE_DIGITS = 6;
export const SEG_W = 14, SEG_H = 24;    // 7-segment glyph size
export const SCORE_X = 96, SCORE_Y = 44; // centred between the reserved corners

// seven-segment bitout: a,b,c,d,e,f,g
export function sevenSegBits(d) {
    // #11845: bit order is drawSevenSeg's — a=0b1000000 b=0b0100000 c=0b0010000
    // d=0b0001000 e=0b0000100 f=0b0000010 g=0b0000001. The old table was written
    // against a different bit order, so 2/3/5/6/7 painted as wrong glyphs (a
    // score of 250 read "0005J0"): HUD text the player reads wrong is not art.
    const table = [0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011, 0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011];
    return table[d & 15];
}

export function drawSevenSeg(ctx, x, y, digit, color, dim) {
    const bits = sevenSegBits(digit);
    const w = SEG_W, h = SEG_H, t = 3;
    const seg = (x1, y1, x2, y2, on) => {
        ctx.save();
        ctx.fillStyle = on ? color : 'rgba(255,179,46,0.08)';
        if (on && !dim) { ctx.shadowColor = color; ctx.shadowBlur = 9; }
        if (y1 === y2) ctx.fillRect(x1, y1 - t / 2, x2 - x1, t);   // horizontal
        else ctx.fillRect(x1 - t / 2, y1, t, y2 - y1);               // vertical
        ctx.restore();
    };
    const on = (bit) => (bits & bit) !== 0;
    seg(x, y, x + w, y, on(0b1000000));            // a
    seg(x + w, y, x + w, y + h / 2, on(0b0100000)); // b
    seg(x + w, y + h / 2, x + w, y + h, on(0b0010000)); // c
    seg(x, y + h, x + w, y + h, on(0b0001000));    // d
    seg(x, y + h / 2, x, y + h, on(0b0000100));    // e
    seg(x, y, x, y + h / 2, on(0b0000010));        // f
    seg(x, y + h / 2, x + w, y + h / 2, on(0b0000001)); // g
}

// playfield base texture — built once per cabinet into an offscreen canvas by
// index.jsx. Deterministic (seeded), so a cabinet looks identical every load.
// #3232: gradient/sparkle follow the cabinet's palette, and every lane-anchored
// element (firelane bed, orbit channel, lock nameplate, chevrons) is drawn from
// the table's own view geometry — one renderer, both cabinets.
export function paintField(ctx, W, H, pal = PAL, tb = null) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.fieldTop); g.addColorStop(1, pal.fieldBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // procedural sparkle (seeded LCG — deterministic texture)
    let s = 0x51ed270b;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 260; i++) {
        const x = rnd() * W, y = rnd() * H, a = 0.03 + rnd() * 0.08;
        ctx.fillStyle = `rgba(${pal.spark},${a.toFixed(3)})`;
        ctx.fillRect(x, y, 1, 1);
    }
    // #6032 lacquer — the field is a lit, reflective surface, not a void:
    // seeded lacquer grain, one diagonal sheen band (cabinet light on glass)
    // and light pools under the lit elements, so the table reads as lamps
    // under glass. Baked into the cached field canvas: free per frame.
    // MODERN bar: "a lit, reflective cabinet"; ART.md #3: texture, not fills.
    for (let i = 0; i < 150; i++) {
        const x = rnd() * W, y = rnd() * H, len = 40 + rnd() * 130;
        const a = 0.012 + rnd() * 0.028;
        ctx.fillStyle = i % 3 ? `rgba(${pal.spark},${a.toFixed(3)})` : `rgba(0,0,0,${(a * 1.6).toFixed(3)})`;
        ctx.fillRect(x, y, 1, len);
    }
    const sheen = ctx.createLinearGradient(0, 0, W, H * 0.7);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.3, `rgba(${pal.spark},0.1)`);
    sheen.addColorStop(0.52, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen; ctx.fillRect(0, 0, W, H);
    // #6694: glass reflects cabinet light from TWO sides — one band read as a
    // smear, so a narrower specular crosses the other diagonal.
    const sheen2 = ctx.createLinearGradient(W, 0, W * 0.2, H * 0.8);
    sheen2.addColorStop(0, 'rgba(255,255,255,0)');
    sheen2.addColorStop(0.42, `rgba(${pal.spark},0.115)`);
    sheen2.addColorStop(0.6, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen2; ctx.fillRect(0, 0, W, H);
    // dome glass: cabinet light pooling on the curved top of the playfield
    const glass = ctx.createLinearGradient(0, 0, 0, H * 0.24);
    glass.addColorStop(0, `rgba(${pal.spark},0.12)`);
    glass.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glass; ctx.fillRect(0, 0, W, H * 0.24);
    // vignette: deck edges fall into shadow so the lit centre lifts — cabinet
    // depth instead of a flat rectangle. Baked before the pools so the lamps
    // punch through it.
    const vig = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.24, W / 2, H * 0.42, H * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
    // light pool — a radial falloff of one palette glow laid onto the field
    const pool = (x, y, r, rgb, a) => {
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, `rgba(${rgb},${a})`);
        rg.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // the display leaks its light onto the glass around it
    pool(DMD.x + (DMD.cols * DMD.dot) / 2, DMD.y + (DMD.rows * DMD.dot) / 2, 74, pal.laneRgb, 0.1);
    // big stylised chevrons — original art: power lanes, centred on the bank
    const bcx = tb ? tb.view.bankCx : 187;
    ctx.save();
    ctx.strokeStyle = pal.lane;
    // guide marks are struck in two passes: a wide soft halo under a bright
    // thin core, so they read as lit paint on the field, not low-alpha smudges
    ctx.globalAlpha = 0.09; ctx.lineWidth = 8;
    for (let i = 0; i < 3; i++) {
        const y = 340 + i * 26;
        ctx.beginPath(); ctx.moveTo(bcx - 67, y); ctx.lineTo(bcx, y - 26); ctx.lineTo(bcx + 67, y); ctx.stroke();
    }
    ctx.globalAlpha = 0.5; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
        const y = 340 + i * 26;
        ctx.beginPath(); ctx.moveTo(bcx - 67, y); ctx.lineTo(bcx, y - 26); ctx.lineTo(bcx + 67, y); ctx.stroke();
    }
    ctx.restore();
    // faint hex-plate ring under the bumper cluster — same halo+core language
    ctx.save();
    ctx.strokeStyle = pal.glow;
    ctx.globalAlpha = 0.08; ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const x = 180 + Math.cos(a) * 74, y = 178 + Math.sin(a) * 52;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.42; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const x = 180 + Math.cos(a) * 74, y = 178 + Math.sin(a) * 52;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.restore();
    if (!tb) return;
    const v = tb.view;
    // lamps under glass: every lit element throws its glow onto the field
    for (const b of tb.bumpers || []) {
        pool(b.x, b.y, b.r * 3.4, pal.hotRgb, 0.24);
        // #10691: lacquer reflection — the dome's glow mirrored in the polished
        // field just below it (a squashed radial, the playfield sheen idiom),
        // so the domes sit IN the lacquer instead of on top of it.
        ctx.save();
        ctx.translate(b.x, b.y + b.r + 7);
        ctx.scale(1, 0.32);
        const rf = ctx.createRadialGradient(0, 0, 0, 0, 0, b.r + 8);
        rf.addColorStop(0, `rgba(${pal.trailRgb},0.2)`);
        rf.addColorStop(1, `rgba(${pal.trailRgb},0)`);
        ctx.fillStyle = rf; ctx.beginPath(); ctx.arc(0, 0, b.r + 8, 0, 7); ctx.fill();
        ctx.restore();
    }
    if (tb.magnet) pool(tb.magnet.x, tb.magnet.y, 52, pal.magRgb, 0.16);
    if (tb.kb) pool((tb.kb.x1 + tb.kb.x2) / 2, tb.kb.yFrom, 26, pal.laneRgb, 0.13);
    if (tb.kbL) pool((tb.kbL.x1 + tb.kbL.x2) / 2, tb.kbL.yFrom, 26, pal.laneRgb, 0.13);
    // #10691 rung 7: contact shadows + light pools under the table's lit
    // furniture. The bar's first promise is "a lit, reflective cabinet" — the
    // slings, drop bank and kicker only read as lit when they cast a shadow
    // beneath and pool light around them, the way real table furniture sits in
    // the lacquer. All coordinates come from tb, so CABINET TWO's exact mirror
    // follows the data; palette keys only, so every kit dresses itself.
    const contact = (x1, y1, x2, y2, rgb, pa, pr) => {
        pool((x1 + x2) / 2, (y1 + y2) / 2, pr, rgb, 0.16);
        // shadow AFTER the pool: a dark edge on a lifted surface reads as
        // contact; a black line on the raw field is invisible.
        ctx.save();
        ctx.globalAlpha = pa; ctx.strokeStyle = '#000'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1 + 2.5); ctx.lineTo(x2, y2 + 2.5); ctx.stroke();
        ctx.restore();
    };
    for (const s of tb.slings || []) contact(s.x1, s.y1, s.x2, s.y2, pal.laneRgb, 0.45, 26);
    if (tb.targets && tb.targets.length) {
        let tx0 = 1e9, tx1 = -1e9;
        for (const t of tb.targets) { tx0 = Math.min(tx0, t.x1); tx1 = Math.max(tx1, t.x2); }
        const ty = tb.targetY;
        // one bank pool + a shadow edge under the whole row: the bank sits in
        // the lacquer, lit from the field around it
        pool((tx0 + tx1) / 2, ty, (tx1 - tx0) / 2 + 18, pal.hotRgb, 0.14);
        ctx.save();
        ctx.globalAlpha = 0.42; ctx.strokeStyle = '#000'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx0 - 2, ty + 7); ctx.lineTo(tx1 + 2, ty + 7); ctx.stroke();
        ctx.restore();
        // #11851: the mid-band between bank and flippers was a dark void at a
        // glance — the bank's busy row above, the slings' lit V below, nothing
        // between. The classic answer (Williams bonus-X idiom): a row of lit
        // inserts on a wire-form guide under the bank, each a lacquer-cut lamp
        // under glass. Lane-anchored — the span comes from the bank's own data,
        // so CABINET TWO's mirror and any smithed bank follow it; palette keys
        // only, so every kit dresses the row itself. Visual only: no rule,
        // control or difficulty reads from it.
        const rowY = ty + 92;                       // below the magnet halo (y≤372)
        const span = tx1 - tx0, n = 5, iw = 20, ih = 11;
        // one long soft wash along the row — the lamps pooling on the lacquer
        // together, the #6032 "lamps under glass" bar extended to this band
        pool((tx0 + tx1) / 2, rowY + 4, span / 2 + 10, pal.laneRgb, 0.07);
        ctx.save();
        // wire-form guide: a shallow sag from the row's left end to its right,
        // bowed toward the flippers — reads as a wire lane, not a floating row
        ctx.globalAlpha = 0.34; ctx.strokeStyle = pal.lane; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx0 + 2, rowY + 12);
        ctx.quadraticCurveTo((tx0 + tx1) / 2, rowY + 26, tx1 - 2, rowY + 12);
        ctx.stroke();
        for (let i = 0; i < n; i++) {
            const cx = tx0 + span * (i + 0.5) / n;
            const bow = Math.sin(Math.PI * (i + 0.5) / n) * 6;   // gentle smile
            const cy = rowY + bow;
            // bezel: a dark lacquer cut with a thin chrome lip on its top edge
            ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.beginPath(); ctx.roundRect(cx - iw / 2 - 1.5, cy - ih / 2 - 1.5, iw + 3, ih + 3, 5); ctx.fill();
            ctx.globalAlpha = 0.4; ctx.strokeStyle = pal.chrome; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(cx - iw / 2 + 2, cy - ih / 2 - 1.5); ctx.lineTo(cx + iw / 2 - 2, cy - ih / 2 - 1.5); ctx.stroke();
            // lamp body: dim lane colour behind glass…
            ctx.globalAlpha = 0.16; ctx.fillStyle = pal.lane;
            ctx.beginPath(); ctx.roundRect(cx - iw / 2, cy - ih / 2, iw, ih, 4); ctx.fill();
            // …and the lit core: a small bright lozenge + halo dot at centre
            ctx.globalAlpha = 0.5; ctx.fillStyle = pal.lane;
            ctx.beginPath(); ctx.ellipse(cx, cy, 5.5, 2.6, 0, 0, 7); ctx.fill();
            ctx.globalAlpha = 0.85; ctx.fillStyle = pal.score;
            ctx.beginPath(); ctx.arc(cx, cy, 1.4, 0, 7); ctx.fill();
        }
        ctx.restore();
    }
    // #12504 mid-band round 2: the #11851 insert row lit the band UNDER the
    // bank, but the pockets either side of the chevron cluster and the strip
    // over the drain mouth were still wide empty indigo at a glance — the
    // era's cabinets keep those dense with lamps, guides and a landmark.
    // Three painted elements, all tb-anchored so CABINET TWO's exact mirror
    // and any smithed bank follow the data: bonus-style lamp columns flanking
    // the cluster, feed guides sweeping each sling's outer tip up to the
    // bank's outer end (the flipper path a real table paints), and a crest
    // landmark over the drain mouth. Visual only — no rule, control or
    // difficulty reads from it; palette keys only, so every kit dresses itself.
    {
        const bcx2 = tb.view ? tb.view.bankCx : 187;
        // --- bonus lamp columns: three round inserts per side, clear of the
        // chevrons (bankCx ± 67), the jet-lane bed and the firelane bed.
        // Same lacquer-cut lamp idiom as the insert row: dark bezel, chrome
        // lip, dim lane body under glass, lit core.
        for (const cx of [bcx2 - 88, bcx2 + 88]) {
            for (let i = 0; i < 3; i++) {
                const cy = 330 + i * 28;
                pool(cx, cy, 13, pal.laneRgb, 0.07);
                ctx.save();
                ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill();
                ctx.globalAlpha = 0.4; ctx.strokeStyle = pal.chrome; ctx.lineWidth = 0.8;
                ctx.beginPath(); ctx.arc(cx, cy, 6.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
                ctx.globalAlpha = 0.16; ctx.fillStyle = pal.lane;
                ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
                ctx.globalAlpha = 0.55; ctx.fillStyle = pal.lane;
                ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 7); ctx.fill();
                ctx.globalAlpha = 0.9; ctx.fillStyle = pal.score;
                ctx.beginPath(); ctx.arc(cx, cy, 0.9, 0, 7); ctx.fill();
                ctx.restore();
            }
        }
        // --- feed guides: halo under a bright core (the struck-paint idiom),
        // from each sling's outer tip to the bank's outer end.
        const sl = tb.slings || [];
        if (sl.length >= 2 && tb.targets && tb.targets.length) {
            let tx0 = 1e9, tx1 = -1e9;
            for (const t of tb.targets) { tx0 = Math.min(tx0, t.x1); tx1 = Math.max(tx1, t.x2); }
            for (let side = 0; side < 2; side++) {
                const s = sl[side];
                const a = Math.abs(s.x1 - bcx2) > Math.abs(s.x2 - bcx2) ? [s.x1, s.y1] : [s.x2, s.y2];
                const bx = side === 0 ? tx0 - 2 : tx1 + 2;
                const bow = side === 0 ? -10 : 10;
                const guide = () => {
                    ctx.beginPath();
                    ctx.moveTo(a[0], a[1] - 4);
                    ctx.quadraticCurveTo(a[0] + bow, (a[1] + tb.targetY) / 2, bx, tb.targetY + 10);
                    ctx.stroke();
                };
                ctx.save();
                ctx.lineCap = 'round';
                ctx.globalAlpha = 0.08; ctx.strokeStyle = pal.lane; ctx.lineWidth = 7; guide();
                ctx.globalAlpha = 0.4; ctx.lineWidth = 2; guide();
                ctx.restore();
            }
        }
        // --- crest landmark over the drain mouth: a diamond with tick rays in
        // the cool lacquer light, so the band's centre carries one bright mark
        // of its own (not the lane amber, not the magnet violet).
        const cy2 = 434;
        pool(bcx2, cy2, 20, pal.trailRgb, 0.09);
        const diamond = () => {
            ctx.beginPath();
            ctx.moveTo(bcx2, cy2 - 9); ctx.lineTo(bcx2 + 7, cy2);
            ctx.lineTo(bcx2, cy2 + 9); ctx.lineTo(bcx2 - 7, cy2);
            ctx.closePath(); ctx.stroke();
        };
        ctx.save();
        ctx.strokeStyle = `rgba(${pal.trailRgb},1)`;
        ctx.globalAlpha = 0.1; ctx.lineWidth = 5; diamond();
        ctx.globalAlpha = 0.5; ctx.lineWidth = 1.4; diamond();
        ctx.globalAlpha = 0.85; ctx.fillStyle = pal.score;
        ctx.beginPath(); ctx.arc(bcx2, cy2, 1.3, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.4; ctx.lineWidth = 1.2;
        for (const [dx, dy] of [[0, -12], [0, 12], [-11, 0], [11, 0]]) {
            ctx.beginPath();
            ctx.moveTo(bcx2 + dx * 0.55, cy2 + dy * 0.55);
            ctx.lineTo(bcx2 + dx, cy2 + dy);
            ctx.stroke();
        }
        ctx.restore();
    }
    if (tb.kicker) {
        const kx = tb.kicker.side > 0 ? 24 : W - 24;
        pool(kx, tb.kicker.yAt, 20, pal.kickerRgb, 0.15);
    }
    // firelane bed — a dim strip down the dome's flank holding the lane,
    // descending chevrons that read "this lane runs DOWN into the tower".
    ctx.save();
    ctx.globalAlpha = 0.10; ctx.fillStyle = pal.lane;
    ctx.fillRect(v.laneBedX, 192, v.laneBedW, 280);
    ctx.globalAlpha = 0.6; ctx.strokeStyle = pal.lane; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
        const y = 220 + i * 44;
        ctx.beginPath(); ctx.moveTo(v.laneCx - 8, y); ctx.lineTo(v.laneCx, y + 12); ctx.lineTo(v.laneCx + 8, y); ctx.stroke();
    }
    // "LOCK TOWER" nameplate above the capture mouth. #12504: the 8 px glow
    // read as decoration at 1x desktop and phone dsf2 — now a dark insert
    // card carries 11 px hot type, the era's printed-insert idiom.
    ctx.globalAlpha = 0.82; ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(v.laneCx - 16, 411, 32, 16);
    ctx.globalAlpha = 0.9; ctx.fillStyle = pal.hot;
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    ctx.fillText('LOCK', v.laneCx, 424);
    ctx.restore();
    // orbit channel — rails up the flank with climbing chevrons ("this lane
    // runs UP around the dome"), a bed wash so it reads as a lane, and a
    // vertical nameplate. Kept clear of the magnet halo — the orbit run is
    // unmistakably its own lane.
    ctx.save();
    ctx.globalAlpha = 0.09; ctx.fillStyle = pal.lane;
    ctx.fillRect(v.railBedX, v.chTop, v.railBedW, v.chBot - v.chTop + 15);
    ctx.globalAlpha = 0.62; ctx.strokeStyle = pal.lane; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(v.railX1, v.chTop); ctx.lineTo(v.railX1, v.chBot - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(v.railX2, v.chTop); ctx.lineTo(v.railX2, v.chBot - 3); ctx.stroke();
    ctx.globalAlpha = 0.62; ctx.lineWidth = 2.5;
    for (const yy of [156, 192, 318, 352, 386]) {
        ctx.beginPath(); ctx.moveTo(v.railCx - 9, yy); ctx.lineTo(v.railCx, yy - 11); ctx.lineTo(v.railCx + 9, yy); ctx.stroke();
    }
    // vertical nameplate — "O R B I T" down the middle of the channel.
    // #12504: 9 px at 0.58 read as decoration; the word now rides a dark
    // insert strip at 11 px / 0.88 — legible at 1x desktop and phone dsf2.
    ctx.globalAlpha = 0.6; ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(v.railCx - 9, 214, 18, 76);
    ctx.globalAlpha = 0.88; ctx.fillStyle = pal.lane;
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    const lbl = 'ORBIT';
    for (let i = 0; i < lbl.length; i++) ctx.fillText(lbl[i], v.railCx, 229 + i * 14);
    ctx.restore();
    // JET LANE bed (#3438 item 1) — the flank ramp reads as a RAISED lane, not
    // two rings on felt: a bed wash, side mouldings (dark shadow + lane-colour
    // highlight, the raised-rail idiom) and climbing chevrons ("this lane runs
    // UP the flank"), all from tb.rampL so both cabinets follow the data.
    // #3468 item 5: the hotter kit (EMBER RIDER) re-dresses the flank — hotter
    // washed bed, ember-red moulding rim and chevrons — not just a hue swap.
    if (tb.rampL) {
        const lx = tb.rampL.x1 + 2, rx = tb.rampL.x2 - 2, rcx = (tb.rampL.x1 + tb.rampL.x2) / 2;
        const hotKit = tb.id === 'ember-rider';
        ctx.save();
        ctx.globalAlpha = hotKit ? 0.13 : 0.10; ctx.fillStyle = hotKit ? pal.hot : pal.lane;
        ctx.fillRect(lx, 282, rx - lx, 148);
        for (const mx of [lx, rx]) {
            const inward = mx === lx ? 1 : -1;
            ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(mx, 282); ctx.lineTo(mx, 430); ctx.stroke();
            ctx.globalAlpha = 0.5; ctx.strokeStyle = hotKit ? pal.hot : pal.lane; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(mx + inward * 1.5, 282); ctx.lineTo(mx + inward * 1.5, 430); ctx.stroke();
            if (hotKit) {
                // hot rim — a thin warm edge just inside the moulding
                ctx.globalAlpha = 0.38; ctx.strokeStyle = pal.glow; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(mx + inward * 3.2, 282); ctx.lineTo(mx + inward * 3.2, 430); ctx.stroke();
            }
        }
        ctx.globalAlpha = hotKit ? 0.42 : 0.34; ctx.strokeStyle = hotKit ? pal.hot : pal.lane; ctx.lineWidth = 2.5;
        for (const yy of [386, 404]) {
            ctx.beginPath(); ctx.moveTo(rcx - 9, yy); ctx.lineTo(rcx, yy - 11); ctx.lineTo(rcx + 9, yy); ctx.stroke();
        }
        if (hotKit) {
            // #3468 item 5: a rivet strip just inside the bed edge — small
            // ticks in the bands clear of the chevrons (y 375-404), reading
            // as a riveted rail without stealing the entry chevrons.
            ctx.globalAlpha = 0.45; ctx.strokeStyle = pal.hot; ctx.lineWidth = 1.6;
            for (const yy of [296, 318, 341, 363, 415, 425]) {
                ctx.beginPath();
                ctx.moveTo(lx + 2, yy); ctx.lineTo(lx + 7, yy);
                ctx.moveTo(rx - 2, yy); ctx.lineTo(rx - 7, yy);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
    // magnet plate — a halo ring mid-field; the dynamic field pulse lives in index.jsx.
    if (tb.magnet) {                                   // #3284: smithed tables may skip the magnet
        ctx.save();
        ctx.globalAlpha = 0.12; ctx.strokeStyle = pal.mag; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tb.magnet.x, tb.magnet.y, 22, 0, 7); ctx.stroke();
        ctx.globalAlpha = 0.2;
        ctx.beginPath(); ctx.arc(tb.magnet.x, tb.magnet.y, 15, 0, 7); ctx.stroke();
        ctx.restore();
    }
}

// ---------------------------------------------------------------- DMD ----
// A 64x8 virtual dot matrix at 2 px dots, mounted flush between the bumper
// cluster and the drop bank — the classic insert-display position. Own 5x7
// font, column-major (bit r = row r). The strip's TEXT is sim state
// (gs.msg); everything here is pure rendering of that state.
export const DMD = { x: 100, y: 249, cols: 64, rows: 8, dot: 2.5 };  // wide, legible on phone

export const FONT = {
    ' ': [0, 0, 0, 0, 0],
    A: [0x7E, 0x09, 0x09, 0x09, 0x7E], B: [0x7F, 0x49, 0x49, 0x49, 0x36],
    C: [0x3E, 0x41, 0x41, 0x41, 0x22], D: [0x7F, 0x41, 0x41, 0x22, 0x1C],
    E: [0x7F, 0x49, 0x49, 0x49, 0x41], F: [0x7F, 0x09, 0x09, 0x01, 0x01],
    G: [0x3E, 0x41, 0x49, 0x49, 0x3A], H: [0x7F, 0x08, 0x08, 0x08, 0x7F],
    K: [0x7F, 0x08, 0x14, 0x22, 0x40],
    J: [0x40, 0x40, 0x40, 0x40, 0x7F], I: [0x00, 0x41, 0x7F, 0x41, 0x00], L: [0x7F, 0x40, 0x40, 0x40, 0x40],
    M: [0x7F, 0x38, 0x0C, 0x38, 0x7F], N: [0x7F, 0x06, 0x09, 0x18, 0x7F],
    O: [0x3E, 0x41, 0x41, 0x41, 0x3E], P: [0x7F, 0x09, 0x09, 0x09, 0x06],
    R: [0x7F, 0x09, 0x09, 0x09, 0x76], S: [0x26, 0x49, 0x49, 0x49, 0x32],
    T: [0x01, 0x01, 0x7F, 0x01, 0x01], U: [0x3F, 0x40, 0x40, 0x40, 0x3F],
    V: [0x1F, 0x20, 0x40, 0x20, 0x1F], W: [0x7F, 0x20, 0x18, 0x20, 0x7F],
    X: [0x63, 0x14, 0x08, 0x14, 0x63], Y: [0x07, 0x08, 0x70, 0x08, 0x07],
    0: [0x3E, 0x51, 0x51, 0x51, 0x3E], 1: [0x00, 0x42, 0x7F, 0x40, 0x00],
    2: [0x42, 0x61, 0x51, 0x49, 0x46], 3: [0x21, 0x41, 0x45, 0x4B, 0x31],
    4: [0x18, 0x14, 0x12, 0x7F, 0x10], 5: [0x27, 0x45, 0x45, 0x45, 0x39],
    6: [0x3C, 0x4A, 0x49, 0x49, 0x30], 7: [0x01, 0x71, 0x09, 0x05, 0x03],
    8: [0x36, 0x49, 0x49, 0x49, 0x36], 9: [0x06, 0x49, 0x49, 0x29, 0x1E],
    '!': [0x00, 0x00, 0x5F, 0x00, 0x00], '.': [0x00, 0x60, 0x60, 0x00, 0x00],
    '+': [0x08, 0x08, 0x3E, 0x08, 0x08], '/': [0x20, 0x10, 0x08, 0x04, 0x02],
    '?': [0x02, 0x01, 0x51, 0x09, 0x06], x: [0x63, 0x14, 0x08, 0x14, 0x63],
};

// The exact message inventory the sim can emit — charset completeness is
// pinned by pinballcheck from this export.
export const DMD_MSGS = [
    'MULT x2', 'CAREFUL...', 'TILT!', 'BONUS +1200', 'BALL 2', 'ORBIT! +100',
    'ORBIT SET!', 'ORBIT LOCK!', 'RAMP SET! +500', 'LANE SWEEP!', 'LOCK 1/3',
    'MULTIBALL!', 'BALL SAVE!', 'EXTRA BALL', 'MAGNET!', 'SNAP! +50', 'EXTRA x1',
    // #3232 EMBER RIDER variants (same charset, new literals — pinned anyway)
    'RAMP SET! +600', 'ORBIT! +150', 'SNAP! +75', 'MULT x4', 'BALL SAVE!',
    'JET LANE! +500', 'JET LANE! +600',
];

// idle crawl lines for the strip when nothing is announced
export function dmdIdle(score, mult, balls, locks, orbitBank, orbitLit, magCharge) {
    return [
        `SCORE ${Math.min(999999, score)}`,
        `MULT X${mult}  BALL ${balls}`,
        `LOCK ${locks}/3  ORBIT ${orbitBank}/3`,
        orbitLit ? 'ORBIT SET! SHOOT!' : (magCharge ? 'MAGNET ARMED' : 'MAGNET SPENT'),
    ];
}

// Scroll offset in virtual px for the marquee. e = elapsed ticks.
// Hot announcements run backwards: crawl in from the LEFT, hold, sweep out to the RIGHT
// (a marquee is departing, not arriving — that reads as an event, not a status line).
function hotScroll(text, t, T) {
    const span = text.length * 6;
    if (t < 14) return -4 * (14 - t);                  // in from the left
    const e = T - t;
    if (e < span / 3) return span - 3 * e;            // out to the right
    return 0;
}

export function drawDMD(ctx, view, pal = PAL) {
    const { x, y, cols, rows, dot } = DMD;
    // bezel + dark glass
    const hot = /TILT|MULTIBALL|MULT x[0-9]|ORBIT SET|ORBIT LOCK|RAMP SET|JET LANE|SAVE|REPLAY/.test(view.text);
    const multi = view.text.startsWith('MULTIBALL');
    // #3313 item 2 heat tell: a sustained warmth (0..1) riding the solo-bed
    // swell. The glow rises with the run but never flashes — a hot message
    // still out-shines it, and at heat 0 the glass is exactly as before.
    const heat = Math.max(0, Math.min(1, view.heat || 0));
    const bezelGlow = (hot ? (multi ? 22 : 12) : 6) + heat * 7;
    ctx.save();
    ctx.shadowColor = hot ? pal.hot : 'rgba(201,212,232,0.4)';
    ctx.shadowBlur = bezelGlow;
    ctx.fillStyle = 'rgba(4,6,16,0.94)';
    ctx.fillRect(x - 4, y - 4, cols * dot + 8, rows * dot + 8);
    ctx.strokeStyle = hot ? pal.hotSoft : 'rgba(201,212,232,0.35)';
    ctx.lineWidth = hot ? 2 : 1.5;
    ctx.strokeRect(x - 4.5, y - 4.5, cols * dot + 9, rows * dot + 9);
    ctx.shadowBlur = 0;
    // unlit dot grid — the glass is never fully dark; chunkier lit dots vs hairline unlit.
    // #11849: the grid breathes — a slow diagonal wave swells and shrinks each unlit dot
    // so the glass shimmers faintly instead of sitting flat and dead between messages.
    ctx.fillStyle = hot ? pal.hotGlass : pal.dmdOff;
    const uDot = dot * 0.34;
    const shim = view.tick * 0.045;
    for (let cx = 0; cx < cols; cx++) {
        for (let ry = 0; ry < rows; ry++) {
            const w = 0.5 + 0.5 * Math.sin(cx * 0.31 + ry * 0.62 - shim);
            const s = uDot * (0.72 + 0.56 * w);
            ctx.fillRect(x + cx * dot + (dot - s) / 2, y + ry * dot + (dot - s) / 2, s, s);
        }
    }
    // #9505: glass depth — a faint vertical sheen (light catch at the top edge,
    // shade at the bottom) so the strip reads as glass over the LED grid instead
    // of a flat black box. ART.md bar 3: texture, not flat fills.
    const sheen = ctx.createLinearGradient(0, y, 0, y + rows * dot);
    sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, cols * dot, rows * dot);
    // #11849: idle life on the glass — a slow reflection band slides across the
    // insert like room light catching dark LED glass, so the slab is never a
    // dead rectangle at a glance. Pure rendering: one gradient, no sim read.
    const gw = cols * dot;
    const bandX = x + ((view.tick * 0.55) % (gw + 90)) - 45;
    const band = ctx.createLinearGradient(bandX - 34, 0, bandX + 34, 0);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(x, y, gw, rows * dot);
    // content
    const color = hot ? pal.hot : pal.dmd;
    let off, text;
    if (view.text) {
        text = view.text;
        off = hot ? hotScroll(text, view.t, view.T) : -(view.tick * 1.5) % (text.length * 6 + cols + 16) + cols;
    } else {
        // #9505: every status line owns a 96-tick slot — it enters from the
        // right, crosses the glass and clears before the next one arrives. The
        // old global crawl (period len*6 + cols + 16 over one shared offset)
        // parked the whole string off-screen between passes, so the glass read
        // dead most of the time it was looked at, and every 96-tick line swap
        // changed the period mid-sweep and teleported the offset.
        text = view.idle;
        const p = (view.tick % 96) / 95;
        off = cols - p * (cols + text.length * 6 + 12);
    }
    const up = text.toUpperCase();
    // #11849: phosphor ghost — at idle the status line also drifts as a faint
    // soft echo on its own slow clock, so a trace is always moving on the glass
    // even in the dark ticks where the bright pass has cleared and the next line
    // has not entered. Alpha stays far under the bright pass: depth, not noise.
    if (!view.text) {
        const gSpan = up.length * 6 + cols + 12;
        const gOff = cols - ((view.tick * 0.5) % gSpan);
        ctx.save();
        ctx.globalAlpha = 0.12;
        ctx.shadowColor = color;
        ctx.shadowBlur = 5;
        ctx.fillStyle = color;
        for (let ci = 0; ci < up.length; ci++) {
            const glyph = FONT[up[ci]] || FONT[' '];
            const gx0 = Math.round(gOff) + ci * 6;
            if (gx0 + 5 < 0 || gx0 >= cols) continue;
            for (let c = 0; c < 5; c++) {
                const colv = glyph[c];
                if (!colv) continue;
                const px = gx0 + c;
                if (px < 0 || px >= cols) continue;
                for (let r = 0; r < rows; r++) {
                    if (colv & (1 << r)) ctx.fillRect(x + px * dot, y + r * dot, dot * 0.92, dot * 0.92);
                }
            }
        }
        ctx.restore();
    }
    // hot messages pulse while they hold — alive, not a static banner
    if (hot) ctx.globalAlpha = 0.72 + 0.28 * Math.sin(view.t / 3);
    ctx.shadowColor = color; ctx.shadowBlur = (hot ? 10 : 6) + heat * 8;
    ctx.fillStyle = color;
    for (let ci = 0; ci < up.length; ci++) {
        const glyph = FONT[up[ci]] || FONT[' '];
        const gx0 = Math.round(off) + ci * 6;
        if (gx0 + 5 < 0 || gx0 >= cols) continue;
        for (let c = 0; c < 5; c++) {
            const colv = glyph[c];
            if (!colv) continue;
            const px = gx0 + c;
            if (px < 0 || px >= cols) continue;
            for (let r = 0; r < rows; r++) {
                if (colv & (1 << r)) ctx.fillRect(x + px * dot, y + r * dot, dot * 0.92, dot * 0.92);
            }
        }
    }
    ctx.restore();
}

export const PRESS = 'PRESS ANY KEY · TAP TO PLAY';
export const MESSAGES = [
    'CABINET ONE — 3 BALLS · BONUS LADDER',
    'HOLD SPACE OR DOWN TO PULL THE PLUNGER',
    'LEFT / RIGHT ARROWS FLIP — TIMING IS THE GAME',
    'CLEAR THE DROP BANK TO RAISE THE BONUS MULT',
    'SHOOT THE LANE — RAMP ROLLOVERS PAY',
    'AROUND THE DOME INTO THE FIRELANE — LOCK 3 FOR MULTIBALL',
    'RIDE THE LEFT RAIL — 3 ORBITS LIGHT THE SET',
    'THE MAGNET SNARES STRAY BALLS — WHEN ARMED',
    'THE LEFT OUTLANE SPINS AND KICKS — B NUDGES, CAREFULLY',
];
// EMBER RIDER (CABINET TWO, #3232) — same idiom, mirrored side, hotter rules.
export const MESSAGES_EMBER = [
    'EMBER RIDER — LEFT LANE · HOTTER ECONOMY',
    'THE WHOLE TABLE RUNS MIRRORED — LAUNCH UP THE LEFT',
    'THE RIGHT OUTLANE SPINS AT 15 — FEED IT',
    'AROUND THE DOME INTO THE LEFT FIRELANE — LOCK 3',
    'RIDE THE RIGHT RAIL — 3 ORBITS LIGHT THE SET',
    'MULTIBALL PAYS 1200 ON THE RIDER',
    'TILT DECAYS FASTER HERE — NUDGE WITH CARE',
    'BALL SAVE IS ONLY 4 SECONDS — FIRST DRAIN',
    'BANK CLEAR PAYS 300 — MULT CLIMBS TO x4',
];

// ---- the skin registry (#3259) — keyed by table id, index 0 = house dress.
// The shell resolves a cabinet's live palette through skinFor(); the attract
// row cycles it with B, `?style=<kit>` pre-selects it, and pinballcheck pins
// the registry structure, key-parity and the cycle/parse laws in Node.
export const SKINS = {
    'cabinet-one': [
        { id: 'midnight', label: 'MIDNIGHT', pal: PAL },
        { id: 'tidal', label: 'TIDAL RUN', pal: PAL_TIDE },
        { id: 'noir', label: 'NOIR', pal: PAL_NOIR },
    ],
    'ember-rider': [
        { id: 'ember', label: 'EMBER', pal: PAL_EMBER },
        { id: 'toxic', label: 'TOXIC', pal: PAL_TOXIC },
        { id: 'glacier', label: 'GLACIER', pal: PAL_GLACIER },
        { id: 'inferno', label: 'INFERNO', pal: PAL_INFERNO },
    ],
};
export const skinsFor = (tableId) => SKINS[tableId] || SKINS['cabinet-one'];
export const skinAt = (tableId, i) => {
    const s = skinsFor(tableId);
    return s[((i % s.length) + s.length) % s.length];
};
// ?style override: a kit id (or its label, squashed) any cabinet may carry
// (unknown name = null → the cabinet's own default). Case-insensitive, like
// the TidyBot/QBert override.
export const parseStyle = (name) => {
    const n = String(name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!n) return null;
    for (const list of Object.values(SKINS)) {
        const hit = list.find((k) => k.id === n || k.label.toLowerCase().replace(/[^a-z0-9]/g, '') === n);
        if (hit) return hit.id;
    }
    return null;
};
// A style name applies to a cabinet only if THAT cabinet ships the kit —
// otherwise the cabinet keeps its current pick (unknown style = default).
export const styleIndex = (tableId, styleId, cur = 0) => {
    if (!styleId) return cur;
    const i = skinsFor(tableId).findIndex((k) => k.id === styleId);
    return i < 0 ? cur : i;
};
// #3237 tail: resolve a remembered kit id (localStorage) to a cabinet index —
// a stale id from an older registry silently falls back to the house dress.
export const kitIndex = (tableId, kitId) => {
    const i = skinsFor(tableId).findIndex((k) => k.id === kitId);
    return i < 0 ? 0 : i;
};
// A named style the picked cabinet does not ship → the cabinet must SAY so
// instead of painting silently ("NO SUCH KIT", #3237 addendum).
export const styleWarn = (tableId, styleId) =>
    Boolean(styleId) && skinsFor(tableId).every((k) => k.id !== styleId);
// localStorage key for the per-cabinet kit memory (pinned shape).
export const KIT_STORE = 'retrogames.pinball.kits';

// Attract-mode DMD ad lines (#3237 show-off) — one per demo run, crawled by
// the strip while the demo plays. Kept off the HOT word list (drawDMD treats
// MULTIBALL/TILT/… as shouty holds) so these crawl fully, ≤ 23 chars so the
// crawl completes inside the 200-tick window they're given.
export const ATTRACT_DMD = {
    'cabinet-one': ['LOCK 3 FOR THE TOWER', 'ORBIT ROUND THE DOME', 'KICKBACK FREES BALLS', 'MULT LADDER UP TO X5', 'BUILD YOUR OWN TABLE'],
    'ember-rider': ['RIDER RUNS MIRRORED', 'LEFT LANE LOCKS AT 400', 'PACK PAYS DOUBLE HERE', 'NUDGE CAREFULLY HERE', 'BUILD YOUR OWN TABLE'],
    // #3290 item 1: the unsaved smith slot demos the bench default and sells
    // the bench while it does — the card that shows the workshop also says so.
    // (No word from drawDMD's shout list in here: these lines must crawl.)
    ghost: ['BUILD YOUR OWN TABLE', 'TEST IT ON THE SPOT', 'NAME IT RIDES THE ROW'],
};

// #3290 item 4 — phone-width legibility laws (pure, Node-pinned). Canvas
// monospace advances at 0.6 em, so fit is arithmetic, not measurement.
// textFit shrinks a line until it fits the box; truncation is the last resort.
export function textFit(text, maxW, sizes = [11, 10, 9, 8, 7]) {
    for (const s of sizes) if (text.length * s * 0.6 <= maxW) return { text, size: s };
    const s = sizes[sizes.length - 1];
    return { text: text.slice(0, Math.max(1, Math.floor(maxW / (s * 0.6)))), size: s };
}
// A card marquee never runs past its card: shrink first, then drop the
// ` · KIT` tail (the kit is named again by the badge below the card anyway).
export function marqueeFit(label, maxW) {
    const full = textFit(label, maxW);
    if (full.text === label) return full;
    const t = label.lastIndexOf(' · ');
    if (t > 0) return textFit(label.slice(0, t), maxW);
    return full;
}

// ── #9505 gap 3/4: painted glass for the backglass ─────────────────────────
// Round 1 gave the DMD strip its glass; these give the two OTHER readouts the
// same treatment so the cabinet illusion is whole: the attract row's HIGH line
// and the results card are painted on the canvas as dark glass — rim, sheen,
// reflection — never flat DOM text floating over the table.

// Glass sheen shared by both readouts: a light catch at the top edge, shade at
// the bottom, plus one faint diagonal reflection band (the glass is never
// perfectly flat). ART.md bar 3: texture, not flat fills.
function glassSheen(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.4, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // one reflection band — a slanted white streak, very faint
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y);
    ctx.lineTo(x + w * 0.30, y);
    ctx.lineTo(x + w * 0.06, y + h);
    ctx.lineTo(x - w * 0.12, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

// #9505 gap 4: the attract row's HIGH line rides a dark glass plate — gold rim,
// sheen, bright gold core over a soft bloom. The row's backglass answers
// "what's the best here?" from behind glass, not as a sticker on the art.
export function paintHighGlass(ctx, text, cx, cy, maxW = 126) {
    const f = textFit(text, maxW, [9, 8, 7]);
    const tw = f.text.length * f.size * 0.6;
    const pw = Math.min(maxW, tw + 16), ph = f.size + 10;
    const px = cx - pw / 2, py = cy - ph / 2 - 1;
    ctx.save();
    // dark glass plate + gold rim
    ctx.fillStyle = 'rgba(4,6,16,0.86)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(255,209,102,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    glassSheen(ctx, px, py, pw, ph);
    // the line itself: soft bloom pass, then the bright core
    ctx.textAlign = 'center';
    ctx.font = `bold ${f.size}px monospace`;
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 9;
    ctx.fillStyle = 'rgba(255,209,102,0.55)';
    ctx.fillText(f.text, cx, cy);
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(f.text, cx, cy);
    ctx.restore();
}

// #9505 gap 3: the results card as painted glass on the playfield — the whole
// backglass report (GAME OVER / FINAL / HIGH line / KIT / PICK A CABINET) lives
// on the canvas now, in the same dark-glass language as the DMD strip. The
// sim's hiRef ledger (isNew/prev) is the card's only input; there is no DOM
// card left to read.
export function paintGameOverCard(ctx, view) {
    const { score, isNew, prev, k, t } = view;
    const pal = k.pal;
    const CW = 252, CH = 168;
    const cx = 180, cy = 296;
    const x = cx - CW / 2, y = cy - CH / 2;
    ctx.save();
    // dark glass panel — the table dims behind it through the tint
    ctx.shadowColor = pal.dmd;
    ctx.shadowBlur = 14;
    const body = ctx.createLinearGradient(0, y, 0, y + CH);
    body.addColorStop(0, 'rgba(7,9,22,0.93)');
    body.addColorStop(1, 'rgba(2,3,10,0.97)');
    ctx.fillStyle = body;
    ctx.fillRect(x, y, CW, CH);
    ctx.shadowBlur = 0;
    // kit-colored rim over a chrome hairline — the card wears the dress
    ctx.strokeStyle = pal.dmd;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 1, y - 1, CW + 2, CH + 2);
    ctx.strokeStyle = 'rgba(201,212,232,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 2.5, y + 2.5, CW - 5, CH - 5);
    glassSheen(ctx, x, y, CW, CH);

    ctx.textAlign = 'center';
    const line = (text, size, color, glow, dy, pulse = false, weight = 'bold') => {
        const f = textFit(text, CW - 24, [size, size - 1, size - 2]);
        ctx.font = `${weight} ${f.size}px monospace`;
        if (pulse) ctx.globalAlpha = 0.72 + 0.28 * Math.sin(t / 210);
        ctx.shadowColor = glow;
        ctx.shadowBlur = 10;
        ctx.fillStyle = color;
        ctx.fillText(f.text, cx, y + dy);
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
    };
    // GAME OVER — the hot call, pulsing like a hot DMD message
    line('GAME OVER', 21, pal.hot, pal.hotSoft, 38, true);
    // FINAL — the run's total, amber 7-seg color
    line(`FINAL ${String(Math.min(999999, score)).padStart(6, '0')}`, 14, pal.score, pal.score, 68);
    // the backglass line — a new best shouts (hot, pulsing), an old best waits
    if (isNew) line('NEW HIGH SCORE!', 12, pal.hot, pal.hotSoft, 94, true);
    else line(`HIGH ${String(Math.min(999999, prev)).padStart(6, '0')}`, 11, 'rgba(255,255,255,0.72)', 'rgba(255,255,255,0.3)', 94, false, 'normal');
    // #3237 tail: the dress reaches the results — kit line in the kit color
    line(`◆ KIT ${k.label}`, 11, pal.dmd, pal.dmd, 120);
    line('PICK A CABINET', 11, 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0.25)', 144, false, 'normal');
    ctx.restore();
}
