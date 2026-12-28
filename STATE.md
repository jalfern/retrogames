# STATE — forge lane b (M3 Studio 2), session 2026-12-28, 3h box — one ship

## Shipped this session (SCOUT DEFENDER round 2, riding #9391; one gap found, one built)

- **DEFENDER: a landscape phone gets the cabinet's own landscape stage — #12280 → PR #12282.**
  Scout round 2 (#9391, slot b) played DEFENDER as a player would — desktop 1280×720 on real
  keys (east leg with volleys, climb, the WATCH seat's catch chain, wave progression, bonus
  life, human catches), a deliberate crash + respawn, the GAME OVER card, and both phone legs
  (390×844, 844×390) on trusted CDP touch; zero pageerrors on every leg. Round 1's six gaps
  ALL verified CLOSED. One new player-visible bullet: **a landscape phone (844×390) collapsed
  the 3/4 stage to a 269×358 column — smaller than the portrait stage (358×477)** — a 269 px
  view slice against the cabinet's wide view, with the site footer's padBand top band covering
  the scanner/HUD strip. Filed #12280 (`gap: Defender#6`, gapdedup-verified), built same
  session: a landscape phone (`w > h`, `h < 560`) now takes the cabinet's own **horizontal
  292×240** monitor ratio (MAME / Arcade-Museum — the orientation the cabinet was built for)
  inside the band the footer leaves — **363×298 at 844×390, FOV +35%**, scanner never under
  chrome, BOMB/FIRE chips in the black margins at both ends. The reserved strip is measured
  live: a ResizeObserver on the footer re-fits when the chrome relayouts (the label row
  landing, safe-area insets); resize() never touches the footer, so the observer cannot loop.
  Portrait + desktop keep the #3860 3/4 law **byte-identical** (same ratio, same fit, no
  margins — the non-landscape call path is value-identical). Layout-only: sim, seeded RNG and
  defendercheck's 360 pins untouched (the wider stage is `viewWidth` = world-unit FOV — a
  visibility change closer to the cabinet's ~1000 px view, not a sim change). **Left by
  design:** the PAD·STICK pill / dock overlap — reserving those shell bands would shrink the
  stage to ~151×201 and halve the FOV (measured); shell chrome owns their placement.
  Gates: eslint clean on the changed file · `lint:defender` 0 errors · **defendercheck
  360/360** · build green · scoutcheck 43/0. README bullet written as **CLOSED by #12280**
  (round-1 convention); scout-log Defender entry spliced surgically (Defender-only diff,
  `issues: [#9391, #12280]`).
- **Ruled out by play, not filed** (five candidates): score+hi-score rows, bomb icons,
  starfield pixel, portrait WATCH-pill tap (intended seat key), GAME OVER scroll (stylistic).

## What is playable now

- DEFENDER on a landscape phone: the cabinet's wide view (292/240), scanner clear of the
  footer band — once PR #12282 merges and the Vercel deploy lands
  (`https://jalfern.com/retrogames/defender`).

## Next queued game

- The ladder decides at step 1 — no hand-picked target from this session. #9391 stays open
  (scout-round issue; the warden owns its lifecycle — referenced by the PR, not closed by it).
  If step 1b finds a half-built item, resume it; #9391's newest liveness comment is this
  lane's checkpoint.

## Fold-ins (read at wrap — nothing evaporates)

- Lane D's parked report (read at wrap, 21:07Z) carried one open-question link, #11607 —
  verified CLOSED at wrap, nothing to fold.
- Session scratch (proof shots, rects measurements, PR/issue bodies, shift notes):
  `/tmp/forge/scratch/b/20261228T204735Z/`.

## Open questions (links only — #605)

- None filed this session — no question needed Jon; the layout tradeoff (pill/dock overlap
  left in place) was measured and decided in-lane.

## Wrap facts

- DEPTH: lane=b work=#9391 peak=82208 compactions=5
- Merge path: `scripts/forge-merge.sh` from `forge/defender-scout-b` (only sanctioned path);
  first attempt timed out on the 25-min harness cap while `static` was still running (~25 min
  in, slow but not stuck — recent CI runs have taken 30+ min); relaunched with a longer cap.
- Dev server: port 5178 from this worktree, stopped with `scripts/devstop.sh` at session end.
