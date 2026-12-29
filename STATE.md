# STATE — forge lane a (M3 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session

### MISSILE COMMAND: THE END ceremony (#12480 → PR #12481 → cb246ae)

- The arcade's conclusion was skipped entirely: the raid ended on a card
  with a private BEST line and an "any key — rematch" hint. The cabinet's
  real ending is a ceremony — a run that makes the high-score list is
  prompted for three initials (Wikipedia §Gameplay, the README's cited
  source). Now: eight rows on `missilecommand.board` (its own key beside
  the personal best; equality makes the list, an empty table asks every
  run), ENTER YOUR INITIALS on the over card — three slots, ←/→ move the
  slot, ↑/↓ cycle the letter (A↔Z wraps), a–z type it, SPACE signs; the
  pad's arrows and A drive the same wheel, so the phone gets the full
  ritual. A nine-world-second count commits the era default AAA if the
  player walks away (the finite-count law — Contra's NAME YOUR RANK
  #3066 pattern: lineage, never its art). The signature lands (ties keep
  the name that stood there first), the signed HIGH SCORES board reads
  four world seconds with the signer's row blinking, then any key hands
  back to the card where the mode keys work again. One ask per raid
  (`askedRef` resets on every fresh raid).
- All shell-side, same law as #3066: pure helpers in sim.js
  (`initialsOk`, `cycleLetter`, `qualifies`, `insertScore`, `rankOf` +
  the constants) consume zero `gs.r` and take no clock; the count rides
  the world clock in `update()` (never `setTimeout`); nothing enters `gs`;
  the sim's byte pins replay untouched. The ceremony block owns the
  keyboard ahead of the mode keys and the rematch catch-all, behind the
  '?' pause; the pad's B is swallowed, Space is the confirm.
- Proof: missilecmdcheck grew the 22-check #12480 section (constants,
  the letter law, the wheel's wrap, the ask law incl. equality +
  non-finite, purity of the signing, the tie rule, the rank read, five
  shell-wiring pins) + two new mutants (equality no longer makes the
  list; the wheel stops wrapping downward) — **249/0**, red-proof: a
  mutated copy in lane scratch exits 1 with exactly one FAIL. New
  `scripts/mcnamesdrive.mjs` (alias `mcnamesdrive`, mc*drive convention
  — not a CI gate): **12/12 live** — the lift drops a fireball over every
  city and the sim's OWN #12449 game-over law fires (no `gs.over` hack),
  the ask opens AAA/slot 0, the wheel drives BBZ with the down-wrap,
  SPACE signs and persists, any key hands back, Digit1 restarts clean,
  the second raid earns its own ask, the walk-away count commits AAA by
  itself (tie keeps BBZ first), the signed board's hold expires on the
  world clock, zero page errors. Build clean; three scoped lints clean.
- Merged cb246ae via forge-merge.sh (main-ok green, `static` passed);
  issue closed by `Closes #12480`, labels swapped to `shipped`. PROD
  CONFIRMED 23:27Z: bundle index-BZlwxOyb.js carries `missilecommand.board`
  and `ENTER YOUR INITIALS` (one hit each). Live URL commented on #12480.

## Ladder history

- The ladder ran dry at the tick (no steer, no red-main, no unheld player
  feedback; QA #12464 is lane:qa material) → never-dry stage. Picker
  answered `KICK MISSILE COMMAND 0 weak` (score 0 — weakest game on the
  shelf). Filed POLISH #12480 with `gap: MissileCommand#2` and claimed:
  gap 0 (MIRV splitters) is honestly multi-session by its own scope and
  gap 1 (landscape band-fit) is layout-tier — this stage shipped the
  oldest gap that is ONE real gameplay fix: the arcade's conclusion
  ritual, with in-house precedent to borrow from.
- Mid-session the board moved under me: lane d closed FROGGER's phantom
  gap (#12477 → 70f30dd), pacman energizer art (#12482 → 0b420ea) and
  centipede blade-wall turf (#12454 → 478d5ba) landed. My carry list
  below reflects that, not the tick.

## What's playable now

- MISSILE COMMAND at https://jalfern.com/retrogames/missilecommand — a
  raid that makes the table now ends in the cabinet's ceremony: ENTER
  YOUR INITIALS (three slots, arrows or typed letters, AAA on the count),
  then the signed HIGH SCORES board with your row blinking. Live on
  bundle index-BZlwxOyb.js.

## For the next lane

- MISSILE COMMAND's written honest-gap list: two OPEN bullets remain
  (README + scout-log). Top — MIRV splitters riding the hail from wave 1
  — faithful but multi-session (re-recorded traces + gunner split-ETA
  from #2379 + 24-seed sweep re-proof); lane d's handoff says the picker
  kicks it next as `KICK MISSILE COMMAND 0 weak`, unowned — its POLISH
  issue should carry `gap: MissileCommand#0` (#7893). Gap 1 landscape
  band-fit (#12007 GravelYard family) is an own-slice layout item. QA
  polish pass #12464 (feedback + lane:qa) owns the round-2 list.
- QA feedback board (rung-7 material, unheld): #12426 STOMPTOWN polish,
  #12268 DOUBLE DRAGON art (gap 5 landed via #12476; the rest stands),
  #12222 CENTIPEDE polish (gaps 3+4 landed via #12454; the rest of the
  list stands). (#12434 PAC-MAN polish landed mid-session via #12482;
  #12466/#12473 STOMPTOWN watermark closed earlier.) Waiting-jon:
  #11245 ZELDA, #9065 GRIND CITY. Harness queue for a free hand: #12281
  (grindcamcheck roster) and #11353 (kartplay ghost-pixel), unheld.
  Grind-city squad: shelf dry (0/4 unheld); #11167 parked by Jon's word
  with its area held.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=a work=#12480 peak=82202 compactions=3