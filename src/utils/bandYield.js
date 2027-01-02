// #13503 — the bottom-band yield store. A game whose canvas bottom band is
// occupied by its own UI (HOMEBODY's buy-mode catalog shelf rides the bottom
// of the canvas: tab row + cards) publishes `bandYield` while the shelf is
// open; App.jsx's Layout reads it so the JALFERN.COM footer — whose desktop
// home IS the bottom band — fades exactly while the player is choosing, and
// returns the moment the shelf closes.
//
// Same one-line contract as padTypes' chip-dock store (#7040): window
// CustomEvent 'retrogames:bandyield' with { detail: { busy } }, module state
// as the single source of truth, so the writer and the reader stay decoupled.
// Kept out of React state for the same race #7040 solved: the game's effect
// (a child) fires BEFORE Layout's, so a publish can land between Layout's
// render and its subscribe — useSyncExternalStore re-reads the snapshot right
// after subscribing, catching exactly that write.
let bandYieldNow = false

export function setBandYield(busy) {
    busy = busy === true
    if (busy === bandYieldNow) return
    bandYieldNow = busy
    window.dispatchEvent(new CustomEvent('retrogames:bandyield', { detail: { busy } }))
}

export function getBandYield() {
    return bandYieldNow
}

// The React-side subscribe half (useSyncExternalStore): the callback only
// signals "re-read me" — the snapshot above is the single source of truth.
export function subscribeBandYield(cb) {
    const on = () => cb()
    window.addEventListener('retrogames:bandyield', on)
    return () => window.removeEventListener('retrogames:bandyield', on)
}