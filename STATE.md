# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box, one item — **shipped**.
**Shipped:** #11477 SSX scout round 31 via PR #11489 (career stat growth).

## What shipped (SSX)

Scout play-as-player, both legs, zero page errors: desktop 1280×720 FULL
(attract, 8-card select, warmup, a ridden three-heat tournament to the
champion sheet — P1, 11073 pts, pause door) and phone 390×844 (RACE chip
tap, card tap, warmup + heat 1 ridden to the line on the FULL pad with real
CDP touch, 57–60 fps). Found 1, built 1:

1. **The career book paid a rank but never grew the rider** (top gap, built
   this session). The original's World Circuit "improved the boarder's
   abilities" (English Wikipedia) and our own #9002 note says the same — but
   our books banked XP and walked NEWBIE→MASTER without a stat ever moving.
   Built: `statGrowth(xp)` linear to the MASTER mark (pinned equal to
   `RANK_XP`'s last step), capped +8% top / +10% spin / +5% tuck, stacked on
   the one seat seam via `grownStats` (board mod first, growth on top) so the
   select card's bars read what the seat drops with. **xp 0 returns the
   pre-growth object by reference** — a fresh book rides byte-identical;
   online never grows (two books would desync seats). `careerRef` keeps the
   mount-only sim effect off a stale closure (a ride after a bank grows on
   the NEW xp). Probe grew `grind` + `stats` fields.

Proof: 13 ssxcheck gates + two hand red-proofs (no-op curve reddens the
monotone gate; dropping `xp` from startPlay reddens the render-seam gate);
Chrome two-profile leg — seeded MASTER book (xp 3200) rides JEFF×FREESTYLE
grown by exactly {1.08, 1.10, 1.05}, fresh book rides the rack stack
untouched. ssxcheck 680/680, eslint clean, lint trio 0 errors, build clean.

Struck by play, not filed: both phone-leg scares were script artifacts (the
mode-chip row rides every screen by design #8002; a real phone gets the
VirtualControls FULL pad, not the stick component). Grind/rail verified
sound by read + the new probe fields.

DEPTH: lane=a work=#11477 peak=82320 compactions=3

## Next queued

- No WIP on this lane. Scout rotation continues: the next kick answers
  `node scripts/idle-kick.mjs --pending /tmp/forge/scout-pending.json` (bare
  call answers stale). SSX has now had 31 scout rounds — the README Honest-
  gaps section is exhaustively picked over; a future SSX scout needs a
  genuinely new player-visible finding with a source, not a re-litigation.

## Open questions

- None — no waiting-jon issues filed this session.
