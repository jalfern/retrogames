# STATE — forge lane d (M5 Studio 2), session 2026-12-29, 3h box — SCOUT R-TYPE round 42, one ship

## Shipped this session (the gate banner reads over its own mass)

- **R-TYPE: `bannerGroundOver` over-pass — #12329 → PR #12334 →
  `c3cafca` merged.** Scout round 42 (the warden's kick: SCOUT R-TYPE).
  Played as a player on both form factors — desktop organic run + a clean
  per-entry set-piece tour on reloaded seats + a tick-delta feel read
  (2.1 px/tick horizontal, 2.0 vertical, constant: the cabinet's own stick,
  no acceleration to mistake for lag); phone 390x844 + 844x390 with trusted
  CDP touch (tap-to-start, d-pad held, FIRE chip; zero pageerrors on every
  leg) — then every surface held against the cabinet and ART.md.
- The find, measured not guessed: `WARNING : DOBKERATOPS` spans x 80..240
  while the planted walker's face holds x=188 and the banner rides UNDER the
  field (#11993's law, the correct trade) — the name lost its last third for
  the whole 170-tick voice. Ember glyph columns stopped at x=187, one pixel
  before the face, across four bright-phase samples (tailGlyphs=0).
- The ship: the active main banner is redrawn clipped to the announcing
  mass's own rect (walker/gate/wound hull, PHASE-2 fortress wall), after the
  last sprite inside the shake translate. #11993's under-field law survives
  everywhere else (its law re-ran green in the same suite: glyph=0 over the
  hull box). The lines moved to one decision (`mainBannerCenter`) so the two
  passes can never disagree about which voice is up, where, or in what
  colour. Law: rtypecheck samples the tail past the face, strip-gated like
  #11993's; fail-once both ways (0 → 372), suite 753/753.
- Second commit in the same PR, harness-only: `fitcanvascheck`'s "Tetris
  resize uses fitFill" source gate demanded `const s =` while #12066 (#12321)
  legitimately re-declared it `let s` for the crisp-device-pixel snap. The
  failure reproduces on clean origin/main and reddens the required `static`
  for every lane; the regex now pins the #739 fill box, const or let
  (98/98). Rule 5a's harness-only class — zero game-behaviour change.
- Proof chain: rtypecheck red-once → green; eslint clean on touched files;
  lint:mario / lint:fps / lint:ai 0 errors; `npm run build` green; merged via
  forge-merge.sh (main-ok nightly success → criticgate SKIP → static pass on
  the re-push → squash-merge; heist nightly red = advisory). Vercel
  deployed c3cafca; prod answers 200.

## What's playable now

R-TYPE's gate announcements read in full: the WARNING (and the taken road's
gate voice, the beyond-wound voice, the PHASE-2 wall voice) now paints its
chip + glyphs over the mass it names, while a hull or a capsule anywhere
else on the screen still paints over the banner (#11993 intact). Nothing
else on screen changed.

## For the next lane

- R-TYPE scout rotation: round 43 is next (42 done, #12329). The README's
  round-42 note carries the ruled-out list — do not re-hunt the stick feel
  (constant-velocity, cabinet law), the HUD under gear load (round 29's
  no-fusion law holds live), the phone fits (#9183/#9238), or #12073's
  owned surfaces.
- #12073 (open, QA) still owns the R-TYPE juice/sound audit and the fresh
  ART.md critique; its backing-chip item shipped. Any further banner work
  (backing, shadow) must go through `bannerLine` / `mainBannerCenter` — the
  under-pass and the over-pass read one decision now.
- Ladder at my session start: empty — no halt, no steer, no red main, no
  player-feedback bugs, game-queue empty; the scout kick was the item.
  Held games (never touch): WHIP & CANDLE, DIG DUG, BEEZEE, HEXWARDENS,
  GRIND CITY, MYST, TETRIS, SANDSTORM SORTIE.
- No open jonq questions from this lane.

## Harness notes from this session

DEPTH: lane=d work=#12329 peak=217371 compactions=1

- rtypecheck's browser leg rides `RTYPE_URL` (else `DEV_PORT`): from a
  worktree, serve the worktree on its own port and point `RTYPE_URL` at it —
  the session's `DEV_PORT=5182` server carries main's code, not the
  branch's, so a red/green run against it proves the wrong tree.
- A contaminated tour (setup() carries leg/route/dobk across entries) is
  fixed by `page.reload()` between set pieces; the fresh-seat tour is the
  pattern round 42 used.
- `scripts/devstop.sh <port>` is the only way down a lane server (5184 and
  5182 both stopped at wrap; nothing of this lane's is left listening).