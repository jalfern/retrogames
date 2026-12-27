// hudlayout.js — where the IRON RING HUD puts its two load-bearing labels.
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
// Pure math on (W, H) in CSS pixels — the HUD canvas fills the viewport, so
// these numbers are page coordinates a browser check can rect-test against.
export function hudLayout(W, H) {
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
    return { compact, bw, bh, by, timerTop, timerW, plateY }
}
