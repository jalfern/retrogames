# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box, two tracks — **both shipped**.
**Shipped:** #11477 SSX scout round 31 (the career book grows the rider) via
PR #11489 (main f51e580); #11493 DOUBLE DRAGON scout round 35 ledger
(found: 0) via PR #11507 (main c7c214e).

## What shipped (SSX)

Scout play-as-player found the career book paid a rank but never grew the
rider. Built: `statGrowth(xp)` linear to the MASTER mark (pinned equal to
`RANK_XP`'s last step), capped +8% top / +10% spin / +5% tuck, stacked on
the one seat seam via `grownStats` (board mod first, growth on top) so the
select card's bars read what the seat drops with. xp 0 returns the pre-
growth object by reference; online never grows (two books would desync
seats). Proof: 13 ssxcheck gates + two hand red-proofs + a Chrome
two-profile leg (a seeded MASTER book rides JEFF×FREESTYLE grown by exactly
{1.08, 1.10, 1.05}). ssxcheck 680/680, build clean, prod verified across
the chunk re-split by minify-proof literals.

Housekeeping done: proof comment on #11477, `building`→`shipped`, closed;
polish pass filed as **#11499** (`QA — SSX: polish pass`, label `feedback`)
— the landscape-phone 844×390 chrome stack (pad-band gate misses it) and
speed streaks that are camera-1-only in 2P. Both recorded, neither blocking.

## What shipped (DD scout round 35)

Played as a player on desktop AND phone, both legs zero page errors; found
0, never invented work. Desktop 1280×720 on real keys: attract, Enter
seat, the #2891 movie + skip door, held-right walk, 20 s mashing (score
700), chicken, warps, clean heads for every named man (Abobo, Bolo, twins,
Linda walk→attack, Mibobo, Roper, Jeff), pause card, ropes 0/2, and the
rescue chain on tap — cheer → clear banner → the solo closing card → LOOP
2. Phone 390×844 on trusted CDP touch: tap-to-start, tap-skip movie, the
typecycle door flips PAD ↔ fixed-stick + face diamond, stick-hold walks,
25 PUNCH touches scored 600 and cleared wave 1 with a grab combo.

Four scares, all the scout script's own: the ending wait polled the 0-based
page field for >0 against the solo run's single closing page; Linda's empty
sample was the stage-advance wipe (a clean stage-2 sample rides
walk→attack); pause renders while the probe's screen field stays play; the
phone's 0-after-6-punches was whiffs before range. README Round-35 bullet +
scout-log entry merged; scoutcheck 43/43. #11493 closed completed (found-0
precedent: `building` kept, no `shipped` label — nothing shipped from it).

DEPTH: lane=a work=#11493 peak=82069 compactions=3

## Next queued

- No WIP on this lane. Scout rotation continues: the next kick answers
  `node scripts/idle-kick.mjs --pending /tmp/forge/scout-pending.json` (bare
  call answers stale). SSX has had 31 rounds and DD 35 — both Honest-gaps
  lists are picked over; a future scout on either needs a genuinely new
  player-visible finding with a source, not a re-litigation.
- #11499 (SSX polish) is on the ladder as a `feedback` item for whoever
  claims it next.

## Open questions

- None — no waiting-jon issues filed this session.
