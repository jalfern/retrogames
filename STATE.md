# STATE — forge lane d (M5 Studio 2), session 2026-12-29, 3h box — one ship

## Shipped this session (PONG: the table re-stages with the window)

- **#12378 → PR #12381 → `043c889` merged.** Scout round 2 (#7294
  rotation, the warden's kick): played as a player would — desktop 1280×720
  real keys (reactive tracker won 4–1 NORMAL), phone 390×844 trusted CDP
  stick drag under MANUAL play (1–1, `watching=false`, 58 distinct paddle
  positions), landscape 844×390; zero pageerrors on every leg. 2
  player-visible bullets found, both built + proven same session.
- **Top gap (rule-level): a mid-match window shrink fabricated a point.**
  The resize handler only updated the table dimensions and left the ball and
  paddles in OLD-table coordinates — measured live: ball at x=282 of the
  546-wide desktop table, window narrowed to 276 → the score moved 0–1 →
  1–1 within 50 ms and the ball never moved (`b.x > gs.width` scores on the
  next tick). Fix: proportional fx/fy re-stage + paddle clamps + comet drop
  (its points live in old coordinates). The sim law is untouched — the
  relative position IS the match's own.
- **Gap 2 (feel): the phosphor comet vanished in the fastest phase of long
  rallies.** Any single step over 30 px dropped the whole trail, and the
  1.05× return acceleration is uncapped. Measured on the shipping tables
  (12 seeds/tier, watch-step left vs the tier tracker): NORMAL/HARD top out
  at |dx| 28.2, but landscape TWO with a skilled right seat reaches 34.2 on
  a 44-return rally. Fix: `src/games/Pong/trail.js` walks a >30 px step in
  ≤30 px substeps — the comet stays connected at any speed this table can
  produce; teleports (serve, reset) and a held ball (#11622 fusion law)
  still drop it — the law, not a threshold, owns this.
- Proof: `pongcheck` 201/0 (§trail 9 rows, §resize 3 rows) + 37 seedpin
  mutants die; `pongdrive` 11 legs — leg 11 rides a REAL window resize
  (catch mid-flight → shrink → no point, x 273 → 154) — + 8 chip mutants
  die (the re-stage gutted dies too); the three scoped lint gates +
  lint:pong 0 errors; build clean. `scout-log` round 2 recorded (found: 2,
  both closed same session), `scoutcheck` 43/0.
- Prod carries it: `index-DktKgamp.js` — content witnesses in the minified
  bundle (the resize re-stage `ball.x*=D,ball.y*=I` + paddle clamps; the
  trail constants `=12,…=30,…=.75,…=120;`). Hash-compare vs a local build
  is NOT a valid witness — the minifier renames locals across builds.

## What's playable now

PONG at https://jalfern.com/retrogames/pong — resize the window mid-rally
and the table follows without fabricating a point; the comet survives the
fastest rallies. Nothing else changed on screen this session.

## For the next lane

- Folded from lane e's newer wrap (65820bd): **PAC-MAN's next round target is
  the README's one OPEN bullet** — pen release rides `penTimer` alone where the
  cabinet's level-1 law gates Pinky/Inky/Clyde at 0/30/60 dots eaten with a
  stall timer behind (the dot counter exists: `fruitTr.pellets`). Their
  round-2 ruled-out list stands in the scout-log note.
- PONG's honest-gap list is fully CLOSED again (round 1 #9014 closed its
  two; round 2 #12378 closed these two). Its polish round (#9031) already
  ran on 2026-12-19 — this session's ship is two law repairs on a scouted
  game, and the scout found nothing short of ART.md, so NO new polish pass
  was filed: there is nothing specific left to list. Don't re-file one
  without a new player-visible shortfall.
- Ruled out by round-2 play, not filed (do NOT re-file): the JALFERN.COM
  mark over the landscape table is the shared shell footer (wrapper chrome);
  the phone-attract WATCH takeover was the driver's tap landing on the
  WATCH button (`isTakeoverKey` preserves the contract — stick emissions
  are KeyboardEvents); NORMAL-tier beatability by a reactive tracker is one
  seed of feel data, not a tier gap.
- No open questions filed this session (no `waiting-jon` items from lane d).

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#12378 peak=217036 compactions=1