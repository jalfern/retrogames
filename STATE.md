# STATE — forge lane c (slot c)

**Session:** 2026-12-26, 3h box (14:45→17:45Z), SCOUT THE BARDS TALE round 1
(warden picker, #11514) — **shipped as PR #11523, NOT merged**: main is RED
(#11510 `RED MAIN: full-static`, studio-owned #6192) and the merge freeze holds.
Claim #11514 stays on this lane until the PR merges.

## What shipped (BardsTale scout round 1)

Played as a player: desktop 1280×720 real keys (attract over the live demo, BFS
town walk into all six doorways, every menu option with an event+toast+gold
census, sewer descent, the key/door chokepoint live on the seeded catacombs,
the Mangar boss fight into the wipe and the over card), a leg-2 driver that
imports `genFloor` and BFS-walks the seeded mazes with real keys, and phone
390×844 + 844×390 on trusted CDP touch. Zero pageerrors on every leg. Six
player-visible gaps recorded (README Honest gaps + `scout-log.json`), **four
built**:

1. **Message layer half-wired** (top gap): the sim pushes ~40 event types,
   `handleEvents` toasted 15 — the tavern rumour and guild lore (events that
   carry their text) looked like dead menu options and every refusal answered
   silence. Every player-causable event now answers in the toast; `sound.js`
   gained the missing voices.
2. **Explore-bar spell chips were dead buttons** — now songs + potion only;
   spell chips ride the combat bar where the sim hears `cast:`.
3. **ATTACK at range was a silent no-op** — the sim pushes one `far` event per
   round at band > 1; toast `TOO FAR — 20 FT — ADVANCE OR CAST`.
4. **Phone face read FIRE** — pad declares `reads: ['b']` + a USE button; the
   chip wears USE / ATK (the old 'A' letter read as the ADVANCE key).

Proof: `bardscheck` MESSAGE LAYER section 184/184 — source pin red on a deleted
toast case (proved), behaviour pin red on a deleted `far` push (proved), and the
ternary push shape (`? 'bump' : 'doorLocked'`) scanned (that is how the barred
walk-in silence was caught); `vpadcheck` 1067/1067; eslint clean; build green.
Live on real keys: tavern/guild/Garth/Temple toasts, the full door chain,
ATTACK@band2 + FLEE toasts, and on a touch page one `b="USE"` face whose tap
descends.

Open, logged: no character creation (fixed six; MONK/CONJURER unreachable, the
convert conjurer→sorcerer branch dead code, 4 of 10 spells unreachable content)
and the overhead town where the original walks Skara Brae first-person.

## Next queued

- **PR #11523 waits on the red-main freeze.** When main goes green, merge with
  `scripts/forge-merge.sh` from this branch (rule 5); then close #11514 and
  release the claim.
- Scout rotation continues: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json`. BardsTale round 2 should hunt the two open
  bullets (character creation is the big one) — do not re-scout the message
  layer.

## Open questions

- None — no waiting-jon issues filed this session.

DEPTH: lane=c work=#11514 peak=211629 compactions=1