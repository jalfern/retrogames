// SETTLED — Jon's "stop improving these games" list (#7248).
//
// One committed file (scripts/settled.json), two states, OWNED BY JON:
// lanes never add, remove or change entries — only Jon's word does (Claude
// edits it for him). Every place that picks work honors the list: the
// never-dry / weakest-game picker (lib/idle.mjs weakestStage + flagshipStage,
// idle-kick.mjs), the flagship stage, the builder ladder (lib/lanes.mjs, for
// paused AND for settled's queue/bug rungs), the QA lanes' pick order, and
// the step that files polish passes (LANES.md). A pick that would land on a
// listed game moves to the next candidate.
//
//   settled = finished. No never-dry pick, no art & fidelity pass, no polish
//             pass, and no automatic "QA — <GAME>: polish pass" issue for it.
//             A real player bug report (`feedback`, not a QA-filed pass) is
//             still fixed.
//   paused  = not now, coming back later. Nothing at all happens to it: no
//             idle picks, and its open issues (queue, feedback, polish) are
//             skipped where they sit, not closed. Unpausing brings them back
//             as they were.
//   `steer` by jalfern overrides both, for that one issue.
//
// Running dry is ALLOWED because of this list: a lane with nothing to pick
// may go deeper on an unlisted game another lane is not holding, or stop.
// Never invent a fallback that sends it back to a listed game.
//
// Pure half — same discipline as lib/jonq.mjs: no gh, no fs, no clock. The
// file read lives in the callers (idle-kick.mjs, lanes.mjs bin, warden.sh,
// settledcheck.mjs). Matching is the repo's fold law (#3788/#4120: case and
// punctuation fold to spaces), so an entry "Ultima I" names the registry
// label "ULTIMA I". Pickers pass every name form they hold (registry label,
// directory, spaced dir words) to settledState/listState; issue titles match
// via namesSettled(), which requires WORD BOUNDARIES — "Ultima I" never
// matches a title about "ULTIMA III" (the next char is a letter, not a
// boundary), the same phantom-class the #3788 word-boundary law removes.

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
const fold = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()

const STATES = new Set(['settled', 'paused'])

// Parse the committed list. Accepts a bare array or { games: [...] } (the
// quarantine.json shapes). Invalid entries are DROPPED so the pickers keep
// honoring the valid ones — a malformed entry must not silence the whole
// list; settledcheck goes red on them instead (the loud half).
export function parseSettled(text) {
    let doc = null
    try { doc = JSON.parse(text) } catch { return [] }
    const raw = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.games) ? doc.games : [])
    const out = []
    for (const e of raw) {
        const game = e && String(e.game || '').trim()
        const state = e && String(e.state || '').trim().toLowerCase()
        if (!game || !STATES.has(state)) continue
        out.push({
            game,
            state,
            reason: e && String(e.reason || '').trim(),
            date: e && String(e.date || '').trim(),
        })
    }
    return out
}

// Entries the file carries but that cannot be honored (the quarantine.mjs
// warning pattern): missing game/state/reason/date, or a state outside
// {settled, paused}. parseSettled drops them silently; settledcheck fails on
// them so a bad Jon-side edit gets named in CI instead of quietly reopening
// a settled game to the ladder.
export function invalidSettled(text) {
    if (!text || !String(text).trim()) return []
    let doc = null
    try { doc = JSON.parse(text) } catch { return [{ game: '<unparseable settled.json>', state: '', reason: '', date: '' }] }
    const raw = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.games) ? doc.games : [])
    if (!Array.isArray(raw)) return [{ game: '<settled.json is neither an array nor {games:[]}>', state: '', reason: '', date: '' }]
    return raw.filter((e) => !e
        || !String(e.game || '').trim()
        || !STATES.has(String(e.state || '').trim().toLowerCase())
        || !String(e.reason || '').trim()
        || !String(e.date || '').trim())
}

// Which state (if any) lists ONE name — fold-equality against the entry's
// game. Callers pass every form they hold for the game; any form matching
// lists it.
export function settledState(name, entries) {
    const n = fold(name)
    if (!n) return null
    for (const e of entries || []) {
        if (fold(e.game) === n) return e.state
    }
    return null
}

// listState over a whole set of name forms for one game:
// listState(['ULTIMA I', 'Ultima1', 'ultima 1'], entries) -> 'settled'|'paused'|null
export function listState(names, entries) {
    for (const n of names || []) {
        const s = settledState(n, entries)
        if (s) return s
    }
    return null
}

// Does an issue TITLE name a listed game? Word-boundary fold containment of
// the entry's game in the title (titles name their game — #2571's law;
// bodies quote siblings). Returns the entry or null. The boundary is what
// keeps "Ultima I" from matching "ULTIMA III" and "Myst" from matching
// "Mysteries": a name embedded inside a longer word is not a naming.
export function namesSettled(title, entries) {
    const t = ` ${fold(title)} `
    if (!t.trim()) return null
    for (const e of entries || []) {
        const g = fold(e.game)
        if (g && t.includes(` ${g} `)) return e
    }
    return null
}