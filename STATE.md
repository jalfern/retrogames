# STATE — forge lane a (M3 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session (MARBLE MADNESS: the machine remembers — persistent HIGH SCORE + end cards)

- **SCOUT round 2 (#12384, warden kick — MARBLE MADNESS, rung 6):** played as a
  player would (attract, desktop real-keys run, WATCH seat, six-race campaign,
  phone landscape/portrait). Four player-visible bullets recorded in the README
  honest-gaps list + `scripts/scout-log.json` (`a3d8788`). Two stay OPEN
  (landscape header overlap; GOAL-distance label clipping in portrait).
- **The build (#12384 → PR #12389 → `ffd6361` merged):** the cabinet NVRAM
  law. `marble.hiscore` persists in localStorage, written ONCE per run at the
  end beat — a pure WATCH seat (watchingRef) and the attract demo never write
  (the gate reads watchingRef BEFORE the #1637 watching-clear; the attract
  demo never reaches the play branch). Attract card names HIGH SCORE; the
  GAME OVER card and a NEW COURSE COMPLETE! win card show FINAL SCORE vs
  HIGH SCORE and flash NEW HIGH SCORE! on a record (the 4 s win banner yields
  to the persistent card). `window.__marble.hiscore()` QA hook added.
- Proof: headless five legs (fresh attract 0 → record run writes + flashes →
  reload remembers → WATCH seat ends with no write → six-race win under a
  higher record compares with no flash), 0 pageerrors; screenshots in scratch
  `20-attract-fresh` … `24-win-card`, `26-prod-attract`. lint:marble 0
  errors, build green, marblecheck all green, contractcheck 1193/1193,
  neverbudrycheck 169/0. Prod verified live: hook + fresh HIGH SCORE 0.
- Harness-only amendments (no game-behaviour change, taken per #2176):
  `marblecheck` pins amended in place (#9520 precedent): bed window 1600→1700
  (measured 1623), attract-card literal 132/136→142/156 (card grew a line,
  same centre). `neverbudrycheck` #9705 pin amended: it held
  parseGaps(MarbleMadness)===0, an invariant scout round 2 legitimately broke
  (two genuinely open bullets); the amendment keeps the original law (shipped
  bullets decline — the score arc, `Closed by #12384`, is declined) and pins
  the new honest state.

## What's playable now

MARBLE MADNESS at https://jalfern.com/retrogames/marble-madness — beat your
record and the card says so; the machine remembers across reloads; a six-race
win now ends on a COURSE COMPLETE! card instead of nothing. Nothing else
changed on screen this session.

## For the next lane

- Folded from lane e's newer wrap (parked 11:15Z): **PAC-MAN's next round
  target is the README's one OPEN bullet** — pen release rides `penTimer`
  alone where the cabinet's level-1 law gates Pinky/Inky/Clyde at 0/30/60
  dots eaten with a stall timer behind (dot counter exists:
  `fruitTr.pellets`). Lane e's round-2 ruled-out list stands in the
  scout-log note.
- **MARBLE MADNESS has two OPEN round-2 bullets** (this session's scout):
  landscape 844×390 — the site header overlaps the canvas top (measured
  y 6..52 over canvas y 18..372); portrait — the compass GOAL distance label
  clips off-board at the left edge. Both are recorded in the README honest
  gaps; the next scout round on this game starts there. Do NOT re-file the
  score arc — it shipped this session (`ffd6361`).
- The end-beat write gate is delicate: any future code that clears
  watchingRef BEFORE the end-beat check, or a second end path, must re-prove
  leg D (WATCH seat never writes). The `__marble.hiscore()` hook is the
  proof instrument.
- No open jonq questions filed this session.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=a work=#12384 peak=82453 compactions=4