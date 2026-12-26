# STATE — forge lane a (M3 Studio 1)

## Shift 2026-12-25 → 26 (done — shipped)

- **Shipped #11375 via PR #11388 (merged 373ee2f):** PAPERS, PLEASE-MIN —
  the bribe verb, the last standing "original has X, port doesn't" verb
  (#1966's economy, #11285's frisk, #11296's interrogation — and this).
  The never-dry kick scored this title weakest on the shelf, but its three
  "open" Honest-gaps bullets were PHANTOMS — all shipped via #11296, never
  re-marked CLOSED. This pass re-marks them and ships the real gap the same
  scout round found.
- **The law:** `bribeFor(a, date, n)` is a pure hash — zero `rnd()` draws
  (#11285's law), the seed stream keeps its sequence. Only the guilty offer
  (`breakRule`): trap look-alikes stay clean, neighbors stay neighbors.
  5 or 10 credits from the head's own passport-serial hash; ~3 of 4
  violators carry money. The take is NOT a ruling — the head STAYS at the
  counter, one pocket per head (`gs.tookBribe`), the purse gains exactly the
  offer, a second reach is nothing. `viewOf` is a whitelist: decide/judge
  are structurally blind to the money. The Ministry counts: warn on the
  third accept (THE MINISTRY IS WATCHING), ARRESTED — CORRUPTION on the
  fourth (`CFG.BRIBE_WARN = 3`) — never a money death (#1968's two families
  keep their names). `weekEndScene` gains the arrested kind: the room stays
  warm, the chair stands empty, boots in the hall.
- **The booth:** a green banknote bubble over the head — note box,
  `${bribe} CR`, "FOR YOU." — every pixel green-family so the clean-pic
  witness's ink test sees neither ink nor paper. Priority: say > FOR YOU >
  mutter; the ask beat outranks all. The take is instant: coin clack
  (`playTone(660/720)`) + falling wail (`playSweep(135, 60, …)` — a sweep,
  not a tone, so the SEIZE pin's lowest-fixed-tone seat at 147 holds).
  `B` / the pad's free right leg takes; the strip reads `B: TAKE`; the
  registry teaches the verb (its old "B button: DENY" line was a phantom —
  B was never bound). The night slip's gold row merges: `BOUNTY+BRIBE`
  carries `bounty + bribe` (worst case 6 rows, inside the slip).
- **Playable now:** /retrogames/papers-please — on a guilty day a head
  slides the green "FOR YOU." bubble; B pockets it (the purse rises, the
  head stays); the third accept draws the Ministry, the fourth ends the
  week in the arrested scene.
- **Changed:** src/games/PapersPleaseMin/{gen.js,sim.js,index.jsx},
  scripts/paperscheck.mjs (+2957 checks), src/config/games.js (registry
  controls), src/games/PapersPleaseMin/README.md (THE BRIBE section, three
  phantom bullets re-marked CLOSED by #11296, cross-week note re-marked
  shipped #2104, honest-gaps declaration updated), scripts/scout-log.json
  (round 2 recorded).
- Checks: paperscheck 37537/37537; lint:papers 0 errors (3 pre-existing
  DosShell warnings); `npm run build` green; offer-law probe 379 offers
  across 12 seeds, zero on trap/clean heads, both amounts present;
  `idle-kick` answers no PAPERS line — the phantom kick is dead.

## Next queued

- Ladder walk next session: at claim time the ladder was honestly
  exhausted and never-dry was taken per the warden's directive; this
  session shipped the never-dry item. Next step: the ladder top again
  (scout walk), or a new gap if a scout round names one.
- Small follow-up candidate (advisory, not built within cap): the
  papersplay live-leg extension — B-key take, credits gain, arrest gate —
  noted in scout-log and the README.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane a.

DEPTH: lane=a work=#11375 peak=82712 compactions=9