// #8296 — the first-run controls card's storage half. Pure module (no React):
// the card component lives in ControlsCard.jsx, the helpers here so the jsx
// file exports only components (react-refresh law) and App.jsx can ask
// "show the card?" without importing the component twice.
const KEY = (id) => `retrogames:padhelp:${id}`

export function isTouchDevice() {
    return typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0)
}

// Show the card when: a real touch device, and this game's card was never
// dismissed here. Private-mode storage must never throw or never-show.
export function shouldShowControlsCard(game) {
    if (!isTouchDevice()) return false
    try { return !localStorage.getItem(KEY(game.path)) } catch { return true }
}

export function markControlsCardSeen(path) {
    try { localStorage.setItem(KEY(path), '1') } catch { /* private mode */ }
}