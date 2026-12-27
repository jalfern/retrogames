// hudlayout.js — where the IRON RING HUD puts its load-bearing labels.
//
// The cabinet's HUD canvas is covered by DOM chrome on phones: the shell's
// top chip band (ARCADE / PAUSE) collapses onto the bar ends, and the pad's
// mode pill ("PAD · D-PAD") rides top-centre in landscape. In a tall portrait
// viewport neither reaches the HUD, but in landscape the pill lands exactly on
// the round-timer plate and the chips exactly on the fighter nameplates — the
// clock and the names, the two labels a fighting game is read by, invisible.
//
// So the HUD gets one pure layout law, shared by the renderer and the check:
// in a compact landscape viewport (wide and short — a phone turned sideways)
// the timer plate drops below the top band and the nameplates drop below the
// bars, both clear of every DOM zone; every other viewport keeps the classic
// placement (timer plate top-centre, nameplates inside the bars).
//
// #11731 gap 2 adds the BOTTOM law: the pad sits over the HUD's bottom edge
// too, in both phone orientations. A portrait phone owns a bottom band (the
// stacked pad bar plus its pill, PAD_BAND_QUERY); the band's measured height
// arrives as `padBand` — the --vcpad-h custom property (#8920), 0 wherever no
// pad is drawn — and the whole meter/guard/stun stack lifts above it. A
// landscape phone releases the band (#10073) but pins the d-pad and the
// action buttons to the margins, so there the strips shrink and slide into
// the dead centre between the two clusters. Desktop keeps the classic bottom
// corners.
//
// Pure math on (W, H) in CSS pixels — the HUD canvas fills the viewport, so
// these numbers are page coordinates a browser check can rect-test against.
export function hudLayout(W, H, padBand = 0) {
    const bw = W * 0.36
    const bh = Math.max(14, H * 0.038)
    const by = H * 0.05
    // A phone turned sideways: wide, and short enough that the shell has
    // collapsed its rails onto the top band. Desktop 1280x720 and both phone
    // orientations stay out of it (portrait is tall, desktop is not short).
    const compact = W > H && H < 520
    // The timer plate: top-centre as always, but in compact landscape it drops
    // below the band (and below the pad pill / chip row that live at y < 32).
    const timerTop = compact ? by + bh + Math.max(10, H * 0.028) : by - 4
    const timerW = Math.max(30, W * 0.033) * 2
    // The nameplates: inside the bar at its outer end (the #8088 seat — clear
    // of the WATCH pill column and the footer), but in compact landscape below
    // the bar at the same outer end, past the chip band's bottom edge (the
    // chips ride y 12..41; the plate's cap height must start under them).
    const plateY = compact
        ? by + bh + Math.max(18, H * 0.042)
        : by + bh / 2 + Math.max(11, H * 0.024) * 0.35
    // #11731 gap 2: the meter stack — super meter bar, guard gauge above it,
    // stun meter above that, METER legend below — as one block. The internals
    // are plain offsets from the bar top (my); the law below moves the block
    // and the renderer reads every offset from here, so the check and the draw
    // can never disagree about where the steel sits.
    const mhh = Math.max(7, H * 0.016)
    const ggap = Math.max(7, H * 0.016)
    const gh = Math.max(4, H * 0.01)
    const sgap = Math.max(4, H * 0.012)
    const sh = Math.max(3, H * 0.008)
    const legGap = Math.max(11, H * 0.018)
    let mw = W * 0.28
    let my = H * 0.9
    let mx0 = W * 0.03
    let mx1 = W - W * 0.03 - mw
    if (compact) {
        // Landscape: the pad's bar is budget-capped near half the screen and
        // the clusters pin to the margins (#10073), so the dead centre between
        // them is the playfield's. Seat each strip in that corridor instead of
        // under the thumbs at the corners. A corridor too narrow to seat two
        // strips (a near-square short window) seats them at the same inboard
        // edge rather than inverting the row.
        const cluster = H * 0.5 + 24
        const gap = W - 2 * cluster
        mw = Math.min(mw, Math.max(72, (gap - 24) / 2))
        mx0 = cluster + 8
        mx1 = Math.max(mx0, W - cluster - 8 - mw)
    }
    // Touch, any orientation: the band is the pad's stacked bar (portrait #885,
    // or landscape #3986 when the row overflows and #10073 withholds the
    // release); the legend is the stack's lowest ink, so the legend baseline
    // clears the band top. Released-band landscape (padBand = 0) skips this —
    // there the corridor seat above is already clear of the pad.
    if (padBand > 0) {
        my = Math.min(my, H - padBand - 8 - mhh - legGap)
    }
    const gy = my - mhh - ggap
    return {
        compact, bw, bh, by, timerTop, timerW, plateY,
        my, mw, mx0, mx1, mhh, gy, gh, sy: gy - gh - sgap, sh,
        meterY: my + mhh + legGap,
    }
}