// PAPERS, PLEASE-MIN — booth geometry, in one place so the paint and the
// Node gate (#410) agree on where the wall ends. Every text row the booth
// draws is predicted here; paperscheck proves they fit, that the SCALE box
// never buries the wanted sheet, and that the passport card never covers
// the entrant's face or the ENTRANT label.

export const CW = 680, CHS = 440

// #4750 THE CABINET HAS SIDES — on viewports ≥1200px the arcade chrome paints
// woodgrain side-rails 124px wide OVER the stage (GameChrome.jsx RAIL_MQ /
// RAIL_W, z-45, pointer-events-none). The booth's CSS fit used to measure the
// whole stage, so ~40px at each canvas edge sat under wood: the wall's first
// glyph vanished ("DAY 1" printed "AY 1"). The fit now subtracts the rails —
// and paperscheck re-reads GameChrome's source each run, so chrome drift is a
// red law here, not a silent clip on the player's screen.
export const RAIL_MQ_W = 1200, RAIL_W = 124
export const fitScale = (vw, vh) => Math.min((vw - (vw >= RAIL_MQ_W ? 2 * RAIL_W : 0)) / CW, vh / CHS)
export const STRIP_H = 40

export const WALL = {
    // top 44 -> 38: PORTRAIT (#1938) rides the sheet from day 1, so day 7
    // prints nine laws. The lifted rim keeps the deepest wall's wanted sheet
    // above the SCALE box (wantedEnd 356 <= SCALE.y 358) — paperscheck's
    // fit sweep proved the old rim buries it at y=364 with nine rules.
    // #1943 RELIEF: ruleGap 4 -> 3 frees 9px (nine rules on day 7), which
    // pays for the wanted rows to grow for the first time since the fit law
    // (size 9 -> 10, line 10 -> 11). Worst buildable day now lands y=352,
    // 6px of slack instead of 2 — the sheet reads bigger, not just brighter.
    x: 12, top: 38, labelLine: 14,
    ruleWrap: 34, ruleSize: 11, ruleLine: 11, ruleGap: 2,
    listSize: 10, listLine: 12,
    wantedSize: 10, wantedLine: 11,
    size: 11,
}
// char advance of `${n}px monospace` in Chrome — 0.6em; gates use it to
// prove a line cannot run into the entrant column.
export const CHAR = 0.6

export const SCALE = { x: 12, y: 358, w: 96, h: 30 }
// #1960 THE SHIFT CLOCK — wall clock on the ruled grid between the date
// line and the portrait column. The canvas's top-right corner looks free
// but is NOT: the app's PAUSE / volume / WATCH buttons are HTML overlays
// that sit exactly there (shots proved it) — so the clock hangs where the
// original hangs its instruments, in the booth's own reach, and paperscheck
// pins clearance from the DAY line, the rules text and the portrait column.
export const CLOCK = { x: 215, y: 17, r: 15 }
export const PORTRAIT = { x: 262, y: 26, headCx: 55, headRx: 34, bodyBottom: 122 }
export const PAPERS = { x: 356, y: 40, w: 300, h: 148 }
// the passport photo (#1938): passport-relative box for the mini face draw
// (drawFace at scale s). Shares PAPERS' right margin: 356+232+66=654 <= CW-4.
// #1972 PORTRAIT-DETAIL: s 0.6 -> 0.75 with a zoom-crop — ox centers the
// 82px-wide draw in the 66px frame (the clip in drawPassport trims the
// shoulders), oy lifts the hair to the frame top; the head reads ~50px.
// #1943 PORTRAIT LEGIBILITY: the clip law admits s up to ~0.97 (widest head
// inside the frame + centered head), so the zoom goes to s 0.90 (ox -16,
// oy -2): the head runs ~61px — the original's photo fills its frame the
// same way — and the chin crops at the bottom edge like a real ID photo.
// paperscheck pins s >= 0.85 and head width s*68 >= 54 so it cannot regress.
export const PHOTO = { x: 232, y: 24, w: 66, h: 76, s: 0.9, ox: -16, oy: -2 }
// #2072 HOLD TO INSPECT — the original lets the inspector lift a document
// and lean in. Press-and-hold the photo (passport on the counter) and the
// print grows to a larger crop while held; release lifts it back. Booth-side
// paint only: the PORTRAIT evidence (drawFace at the counter, portraitPix)
// never sees this scale, so the zoom cannot fake or hide a match. paperscheck
// pins s strictly above PHOTO.s (a zoom that doesn't zoom is a lie) and the
// hold at a comfortable 1/6-2/3 s.
export const PHOTO_ZOOM = { s: 1.12, hold: 11 }

// #1982 THE RECOGNITION CUE — a returning neighbor gets the door its own
// voice: two ascending triangle notes (welcome-up) as they step up to the
// glass. The pair must be distinct from every tone the booth already owns
// (stamps 300/190, deny 760 / approve 560, payday 880+1175, month chime
// 988, brow tick 1050, clock tick 1150) — paperscheck pins the arithmetic
// disjointness, papersplay counts the arrivals. Decor: the sim never sees
// it, so determinism and every replay pin stand untouched.
export const RECOGNITION = { notes: [523, 784], dur: [0.07, 0.10], gain: 0.05, wave: 'triangle' }
// #1976 THE PRINT AGES — the original's passport photos are old prints: the
// whole print (face AND its background) sits desaturated and yellowed while
// the entrant at the counter is live color. A warm amber wash over the photo
// print, inside the frame line, is the cheap honest look: it rides entirely
// free of the PORTRAIT rule (drawFace descriptors never change — the tint is
// booth-side paint, the same doctrine as the settle drop). paperscheck pins
// the wash's warmth (r > g > b) and papersplay counts its pixels in the frame.
export const PHOTO_TINT = 'rgba(146,102,28,0.30)'
export const ID = { x: 356, y: 200, w: 190, h: 64 }
// SCOUT ROUND 3 (#13260) THE ENTRY PERMIT — the desk's third paper. The free
// pocket is under the guard plate: clear of the bubble (y 302-336, x 258-448),
// the bribe chip's rest (~277,318), the pocket's reach (468,352), the pinned
// night slip's top edge (y 302 — it stays pinned all day, so the slip ends
// exactly where the slip begins) and the evidence strip (y 414). Three printed
// lines: what the paper is, the country, the day it dies — the two fields the
// law reads and the name a player scans for.
export const PERMIT = { x: 498, y: 266, w: 152, h: 36 }
// #1983 THE ARC — the returning entrant's speech bubble. It rides the lane
// under the face column: below the stamp's witness line (baseline y=296,
// centered x=506 — the texts are vertically and horizontally disjoint),
// left of the deduction slip (x=452), above the strip. Longest authored
// line is 20 chars at 10px monospace (20*10*CHAR=120 <= w-14); the ARC
// section of paperscheck pins both fit laws so no future line overflows.
export const BUBBLE = { x: 258, y: 302, w: 190, h: 34 }
// #1988 BUBBLE TAIL: the triangle above the field (apex at y−16, base on the
// field's top edge between x+18 and x+38) was drawn but never pixel-pinned —
// bubblePix saw the field, the tail could silently vanish. The band below
// frames the tail for bubbleTailPix; papersplay counts paper px in it.
export const BUBBLE_TAIL = { x: BUBBLE.x + 16, y: BUBBLE.y - 15, w: 26, h: 15 }
// #11393 THE SLIDE — the offer's travel before its text. The banknote leaves
// the entrant's hand at the counter's left lip and slides ACROSS THE COUNTER
// to a rest at the head's left hand (#13311: the original's notes slide
// across the counter — TAKE should feel like reaching for them), where the
// readable field finally pops; the bubble itself stays hidden while the note
// is in motion, so the player SEES the offer arrive instead of reading that
// it did. The rest (270,153) is the note's CENTER: a 26x14 banknote on the
// sill (256-356 x 148-160, the one band no probe grades), touching the left
// hand's bottom rows (263-286 x 137-148) and one pixel clear of the ENTRANT
// caption (x >= 284). Paint only: the sim's staging (bribeFor) and the take
// law are untouched, and a take pressed mid-slide is buffered and lands when
// the note rests — the pocket still stamps once per head.
export const SLIDE = { ticks: 34, x0: 316, y0: 158, x1: 270, y1: 153, w: 26, h: 14 }
// #11393 THE POCKET — the take's own beat: the booth's glove crosses from the
// slip side to the resting note, closes on it (the note shrinks into the
// fist), and withdraws; the entrant's nod rides the same window. Decor over
// the coin clack the event drain already owns.
export const POCKET = { ticks: 26, reach: 12, grab: 8, hx: 468, hy: 352 }
// #11393 THE GAZE — the Ministry's own beat on the third accept: a red rim
// around the stage and a held-breath dim while the count is on the record.
// The wail and the banner already speak the warning; this is the part the
// count could not read as text before.
export const WATCH = { ticks: 110 }
export const STAMP = { x: 506, y: 110 }
// #1988 THE BULLETIN PRINTS A FACE — the arc entry on the wanted sheet carries
// the regular's authored face descriptor, and the wall paints it as a small
// paper mugshot under the name (drawFace at ARC_MUG.s, the same function the
// counter and the passport photo run through — one face, three surfaces).
// ARC_HL is the turn's announcement ink: the red underline + mug frame that
// ride ONLY while the arc entrant is at the window. Its hue sits outside the
// wallRed family (gg < 80 vs the sheet's 80..150) so the wantedInk sheet gate
// keeps counting sheet rows and nothing else, and clear of the stamp ink.
// #2109 MINI PORTRAIT CUT: the mug runs the PHOTO crop law at thumbnail
// scale — drawFace at ARC_MUG.s, clipped to the frame, head centered by oy.
// At the old s=0.30 the whole 110×122 figure shrank into the frame and the
// features crushed to a 20px stencil; the tight crop keeps eyes/brow/nose/
// mouth multi-pixel, so the wall photo carries detail like the original's.
export const ARC_MUG = { w: 26, h: 26, s: 0.44, oy: -13 }
export const ARC_HL = '#ff3b30'

// #4756 THE NOTICE PINNED UP — the wanted sheet is not text stencilled on
// the wall: it is paper tacked to it (#4750 critique #4 — the mug frames
// read as bare UI boxes). One kraft notice plate carries the header, the
// rows and the mug, with a drop shadow and two red enamel pins at its top
// corners. Fixed rect 120..246 — clear of the door jamb seam at 250; the
// ink margin is law (paperscheck: worst name pair `DRAGAN LAGODA #7146`
// = 19 chars = 114px lands x=240 ≤ 242), so the sheet can never bleed past
// its own paper. Rows print dark maroon on the kraft — #1908's readability
// law still holds, better against the plate than the coal wall ever gave.
// ARC_HL semantics are untouched, and the pins sit ABOVE the probe rects:
// bulletinPix's hl scan starts entries-12, wantedInk's at entries-10, the
// lowest pin pixel is entries-13.
export const NOTICE = { x: 120, w: 126, top: 9, bot: 4, field: '#c9bf9d', edge: '#8a7a5c', ink: '#5c1710', rule: '#8f7f60', pin: '#c1271d', pinHi: '#ea8074', pinLo: '#7a120b' }
export function noticeRect(day, ruleTexts) {
    const r = wallRows(day, ruleTexts)
    const y = r.listsY - NOTICE.top
    return { x: NOTICE.x, y, w: NOTICE.w, h: r.wantedEnd + NOTICE.bot - y }
}
// #1988 DENY AFTERSHOCK — the original lingers when a familiar face is taken:
// the seized argue line prints under the DENIED stamp while the #2021 pin
// holds. The zone clears the rotated stamp's lowest stroke (global y ≤ 147 at
// the bottom-left corner) and rides the judged document's paper. No new rule:
// the line is decor (like `say`), decide never reads it. SEIZE.tone is the
// darker thunk of the stamp on a friend — below every fixed tone the booth
// owns (stamps 300/190 and up), so the ear knows this deny weighs more.
export const SEIZE = { x: STAMP.x + 4, y: 154, size: 10, tone: 147 }
// DETAIN — THE GUARD PLATE. The original screws a red button into the booth
// beside the papers; here it is an enamel plate on the wall right of the
// counter. Clearances are law (paperscheck re-pins): below the passport's
// home bottom (188), right of the ID card's home edge (546), above the slip
// top (302), inside the canvas margin, and clear of the strip. Its press sound
// is a SWEEP, never a fixed tone — the booth's tone ladder (SEIZE 147 below
// every literal) stays untouched.
export const DETAIN = { x: 556, y: 196, w: 112, h: 52, field: '#8f1712', edge: '#5c0e0a', hi: '#d84a3d', ink: '#ffd9d0', key: 'S' }
// #1988 arc polish: the line rides the free corridor between the rotated
// stamp's lowest stroke (y≈147 at the x≈425 corner) and the slip top edge.
// Measured live (seed 0, arc deny): baseline 154 centered at x=449 prints
// 28 red px inside the 150×8 probe box (x 449..599, y 149..156); baseline
// 156 sat the descender band on the stamp's white stroke and read 0. The
// +4 center keeps even the longest argue line (86px half-width at 10px)
// inside x≥356 — the document's left edge.
// #1891 THE EVIDENCE LINE — the booth quotes the clause behind a deny in the
// controls strip, where the strip's own layout leaves a clean corridor: the
// left control text ends by x≈254 (31 chars at 13px from x=12), the right
// CORRECT/MISTAKE note starts by x≈613, and the strip floor is y=440. The
// zone below stays clear of the strike boxes (x<90), the score/CR line
// (x 100..230) and — because the strip begins at y=400 — of the speech
// bubble (bottom ≤349) and the deduction slip (bottom ≤400). The evidence
// wraps at wrap chars so 54*9px*CHAR = 291px centered on cx spans
// 268..560. paperscheck re-pins all of these numbers.
export const EVID = { cx: 414, y: 414, line: 12, size: 9, wrap: 54 }
// #1891 PAPER WEIGHT — documents do not teleport onto the counter: a new
// applicant's papers drop in and settle (dy over ticks, 0 when at rest).
// Shell-only decor: the sim never sees it, so determinism and every replay
// pin stand untouched.
export const SETTLE = {
    ticks: 12,
    dy: (t) => (t <= 0 ? 0 : t >= 10 ? -10 : t >= 7 ? -5 : t >= 4 ? -2 : 0),
}
// #2120 PAPERS IN HAND — the original's desk verb: the cursor GRABS a document,
// carries it across the counter tilted in the fingers, and sets it down where
// you release. Booth-side paint only (the #2072 PHOTO_ZOOM doctrine): the sim
// never sees the offsets, decide/judge are untouched, stateHash stays
// byte-identical. The law lives here so paperscheck can prove it in Node:
// - the desk clamp is the IDENTITY at home — every pixel pin ever written for
//   the resting cards stands unchanged (paperscheck pins exact equality);
// - a carried card stays fully inside the booth at every extreme: nothing you
//   drag can be lost behind the wall, under the controls strip, or off canvas;
// - the desk starts right of the entrant's face (desk.x0 clears the portrait
//   column): a document can never become a blindfold — what the player must
//   see, the hand cannot hide;
// - travel above the threshold turns a press into a grab; below it the press
//   stays a stamp, so every tap-to-stamp gate and the phone pad story survive;
// - tilt > 0: a card that does not lean in the fingers is a lie (#2072's
//   "a zoom that doesn't zoom" law, applied to the hand).
export const DRAG = {
    travel: 8,                      // px of pointer travel before a press is a grab
    tilt: 0.06,                     // rad the carried card leans (capped)
    tiltK: 0.004,                   // rad per px of horizontal finger motion
    liftSfx: { dur: 0.05, gain: 0.05 },   // paper rustle leaving the counter (noise — no tone, never a call)
    dropSfx: { dur: 0.08, gain: 0.07 },   // the card settles back down
    desk: { x0: 352, y0: 10, x1: CW, y1: CHS - STRIP_H },
    clamp: (x, y, w, h) => {
        const d = DRAG.desk
        return {
            x: Math.min(Math.max(x, d.x0), d.x1 - w),
            y: Math.min(Math.max(y, d.y0), d.y1 - h),
        }
    },
}

// #2021 THE INSPECTOR STAYS — the original keeps the violation inspector on
// screen; here the case rides PINNED after the stamp's ink fades: the judged
// document keeps the counter while the citation stays readable, and only when
// the read window closes does the document get taken up and the next papers
// drop (SETTLE). 132 ticks ≈ 2.2 s at 60 Hz — long enough to take in a
// witness line plus three evidence clauses. Never a lock: a fresh ruling
// (act) cuts the pin short at any time, and the drop landing ends it.
export const QUOTE = { hold: 132 }
// #11285 THE FRISK — the guards' hands sweep the head. The beat runs while
// the shift clock runs, so the original's time pressure is intrinsic (no extra
// accounting — the clock IS the cost); the reveal pin then speaks the witness
// for QUOTE.hold, like every booth statement. 120 ticks = 2 s, inside the
// SEAT_TICKS cadence margin paperscheck already pins (the frisk-every-head
// shift still clears).
export const FRISK = { ticks: 120 }
// #11296 THE SECOND QUESTION — the interrogation beat: hesitation first, then
// the answer. A lie hesitates and the pause is the tell (never a mark on the
// words); a clean answer comes almost at once. The answer then holds for
// QUOTE's window, like every booth statement.
export const ASK = { lie: 55, clean: 14, hold: QUOTE.hold }
// #13278 THE ROOM — the second phase of a detain. The original's detention is
// not a door: the guards take the head to a room, the guard asks, the detainee
// confesses or lies, and the inspector chooses release or the brig. This table
// is the room's whole authored content — timing, the two verbs, the four
// question families, the twin-law answer banks and the disposition lines —
// kept HERE (not in index.jsx) because layout.js is the one content module
// paperscheck imports and the mutant family can target. Zero rnd(): every line
// is chosen by the applicant's own pic hash (the askAnswer formula), so the
// same detain always hears the same answer, on every replay and every phone.
// TWIN LAW: a detainee confesses iff the detain was justified (gs.last.ok —
// the WANTED sheet hit or the completed frisk), and denies or lies on a
// forfeit. The banks are keyed by family so the law is structural: CONFESS
// holds the justified families, DENY the forfeit families, and paperscheck
// pins the disjointness — a lie that confesses is a broken room.
export const ROOM = {
    enter: 26,           // the door swings: the room rises over the booth
    ask: 46,             // the guard's question speaks
    answer: QUOTE.hold,  // the detainee's reply holds like every booth statement
    out: 34,             // the disposition line before the door closes
    // the two verbs, as wall enamel — the room's only inputs (A/Space/left leg
    // = RELEASE, D/right leg = IMPRISON, or a tap; every other key waits while
    // the door is open). The red is the DETAIN plate's own enamel: the room
    // and the plate are the same call, one step further in.
    release: { x: 96, y: 352, w: 216, h: 56, field: '#14532d', edge: '#0b3a1d', hi: '#3fae63', ink: '#d3f5dd' },
    imprison: { x: 368, y: 352, w: 216, h: 56, field: '#8f1712', edge: '#5c0e0a', hi: '#d84a3d', ink: '#ffd9d0' },
    // the guard's question, keyed by WHY the booth took them — the witness is
    // public record, and the room states it flat.
    question: {
        wanted: 'THE WANTED SHEET CARRIES YOUR NAME. TALK.',
        contraband: "THE GUARDS' HANDS FOUND IT ON YOU. TALK.",
        innocent: 'YOU CARRIED NOTHING. THE BOOTH TOOK YOU ANYWAY.',
        papers: 'YOUR PAPERS ARE NOT IN ORDER. THE BOOTH TOOK YOU ANYWAY.',
    },
    // the twin law's two banks. No line sits in both worlds.
    confess: {
        wanted: [
            'YES. THE NAME IS TRUE. I RAN.',
            'THE MONEY WAS GOOD. I TOOK IT. I RAN.',
            'I ONLY CROSSED ONCE. THE SHEET HAD ME BEFORE.',
        ],
        contraband: [
            "IT WASN'T MINE. ... OK. IT WAS MINE.",
            'I CARRIED IT FOR A FRIEND. THE FRIEND PAID.',
            'YOU FOUND IT. I WONT LIE ABOUT THAT.',
        ],
    },
    deny: {
        innocent: [
            'I CARRIED NOTHING. CHECK ME AGAIN.',
            'I HAVE CROSSED THIS GATE TEN TIMES. TEN.',
            'MY GIRL IS SICK. I WAS ONLY BUYING MEDICINE.',
        ],
        papers: [
            'MY PAPERS ARE FINE. COUNT THEM AGAIN.',
            'THE STAMP IS WRONG. I HAVE SEEN IT WRONG.',
            'IVE CROSS THIS GATE EVERY WEEK FOR A YEAR.',
        ],
    },
    // the disposition: what the inspector's hand says after the answer. The
    // room records it for the Ministry's read-back at week's end; no ledger
    // field moves — the bounty, the write-up and the quota were settled at
    // the booth, and the room never re-opens them.
    outLine: {
        release: 'THE DOOR OPENS. THE BOOTH REMEMBERS.',
        imprison: 'THE BRIG TAKES THEM. THE BOOTH REMEMBERS.',
    },
}
// #1966 THE PAY ECONOMY — the end-of-day deduction slip, pinned under the
// ID card: below the stamp's witness line (y=296 baseline), above the strip,
// clear of the right margin. paperscheck's WALL section re-pins all three.
// #1968 PHONE LEGIBILITY: the row stack (PAY/BOUNTY/RENT/SOUP/HEAT/BALANCE)
// grows to 11px rows on a 13px pitch — at a 390px phone the canvas scales to
// ~0.57, which put the old 10px/12 rows near 6px. #5358 grew the stack one
// row (the itemized bounty): the paper lifts to y=302 h=98 and row0 to 30 so
// the worst baseline y=row0+5*pitch=95 stays inside — ink bottom 98 <= 98,
// on bounty AND non-bounty nights alike (constant geometry).
export const SLIP = { x: 452, y: 302, w: 202, h: 98, head: 13, dash: 18, row0: 30, pitch: 13, size: 11 }
// #11296 HOME BETWEEN DAYS — the family's room at the foot of the morning
// banner: familyFor's three heads at the table (left), the stove (right —
// lit when the night's heat was paid), the window (night), the bowl
// (steams when the soup was paid). The band grows down to HOME.bot so the
// room reads as the banner's own floor; the gold text stays centered
// above it — the room lives below the lines.
export const HOME = { top: 250, bot: 298, famX: 30, famY: 252, famS: [0.4, 0.46, 0.32], tblX: 24, tblW: 162, stoveX: 505, winX: 590 }
// #1968 RENT AHEAD — the night's biggest bill printed on the wall while the
// booth can still act on it (the original shows the schedule in the apartment;
// we have no apartment). Hangs in the corridor under the SCALE box: baseline
// below SCALE's bottom (388) and above the strip (400), where nothing else
// paints. paperscheck pins the corridor and the width.
export const RENT = { x: 12, y: 397, size: 8 }
// #1968 THE WAGE FLICKER — per-stamp pay feedback: +5 rises off the CR
// readout when a correct stamp earns it. The band rides inside the controls
// strip (y >= 400), right of any CR text (CR's longest ~"CR 350" ends by
// x≈228) and left of the CORRECT/MISTAKE note (x >= ~613).
export const PAYFX = { ticks: 45, rise: 12, x: 234, base: CHS - 19 }

// #2020 THE CROWDED SHIFT SPEAKS — three new booth zones, all in the free
// corridor under the ENTRANT label and below the bubble (face bottom 148,
// ENTRANT baseline 168, bubble worst bottom 349, slip starts x=452, the
// strip begins at y=400 — paperscheck re-pins every clearance).
// THE LINE — a waiting strip of paper-mug silhouettes: one per known face
// not yet ruled, plus a gold "…" tick when random heads wait behind. Three
// glyphs at most (two regulars + dots), centered on the face column.
export const QUEUE = { cx: 317, labelY: 180, mugY: 186, pitch: 22, r: 6, mug: '#7d89ad', dots: '#c9a34a' }
// The bystander aside — two small lines (gold speaker tag, dim line) under
// the speech bubble. Its right edge clears the deduction slip (x=452) and
// its bottom clears the strip.
export const ASIDE = { x: 258, y: 352, w: 190, h: 26, tag: 7, line: 8 }
// The crowd's third note — one tone below the welcome's first, a low hum
// under the recognition pair when a neighbor steps up on a crowded morning.
// paperscheck re-pins it disjoint from every fixed tone the booth owns.
export const CROWD_NOTE = { note: 392, dur: 0.14, gain: 0.03, wave: 'triangle' }

export const ruleLines = (text) => {
    const words = text.split(' ')
    let n = 1, line = ''
    for (const w of words) {
        if ((line + w).length > WALL.ruleWrap) { n++; line = '' }
        line += w + ' '
    }
    return n
}

// baselines exactly as paint() walks them; returns the bottom-most text
// row of each wall block so the gate can reason about the column.
export function wallRows(day, ruleTexts) {
    let yy = WALL.top + WALL.labelLine
    for (const t of ruleTexts) yy += ruleLines(t) * WALL.ruleLine + WALL.ruleGap
    const rulesEnd = yy - WALL.ruleGap + WALL.ruleLine
    const listsY = yy + 2
    yy += WALL.labelLine
    const entriesEnd = yy + day.allowed.length * WALL.listLine
    // #1988: each arc-style entry that carries a mugshot grows its row by the
    // frame plus the 2px seam — PER ROW (bulletinRows walks the same bump for
    // every faced entry, so paint and this law agree). Day 6 is always the arc
    // day and its worst sweep bottom is y=325, so one +28 bump lands y=353 vs
    // the SCALE-box law y=358 — five rows stay above the line, and paperscheck
    // re-pins the fit against a synthetic worst arc day. m56 (mugshots on the
    // decoys too) grows three bumps and trips this ceiling — unfair by furniture.
    const picExtra = day.wanted.filter((w) => w.face).length * (ARC_MUG.h + 2)
    const wantedEnd = yy + day.wanted.length * WALL.wantedLine + picExtra
    return { rulesEnd, listsY, entries: yy, entriesEnd, wantedEnd, bottom: Math.max(entriesEnd, wantedEnd) }
}

// #1988 THE BULLETIN AS ROWS — the single walk paint(), the wantedInk probe
// and papersplay share: baseline per sheet row, the mug rect where an entry
// carries a face, and hl = the arc row lit while that face is at the window.
export function bulletinRows(day, ruleTexts, hlOn) {
    const rows = wallRows(day, ruleTexts)
    const out = []
    let wy = rows.entries
    for (const w of day.wanted) {
        const cell = { w, y: wy, hl: !!(w.face && hlOn) }
        if (w.face) {
            cell.mug = { x: WALL.x + 114 + 2, y: wy + 3, w: ARC_MUG.w, h: ARC_MUG.h }
            wy += ARC_MUG.h + 2
        }
        wy += WALL.wantedLine
        out.push(cell)
    }
    return out
}

export function wallFit(day, ruleTexts) {
    const r = wallRows(day, ruleTexts)
    const stripTop = CHS - STRIP_H
    const maxRuleW = WALL.ruleWrap * WALL.ruleSize * CHAR
    const labelW = 'ENTRANT 8/8'.length * 10 * CHAR
    return {
        ...r,
        rulesClearScale: r.rulesEnd <= SCALE.y,
        listsClearScale: r.bottom <= SCALE.y,
        listsFit: r.bottom <= stripTop - 6,
        rulesClearEntrant: WALL.x + 2 + maxRuleW <= PORTRAIT.x - 4,
        cardClearsFace: PAPERS.x >= PORTRAIT.x + PORTRAIT.headCx + PORTRAIT.headRx + 2,
        cardClearsLabel: PAPERS.x >= PORTRAIT.x + PORTRAIT.headCx + labelW / 2 + 2,
        scaleClearsStrip: SCALE.y + SCALE.h <= stripTop,
        fits: r.rulesEnd <= stripTop - 6,
    }
}
