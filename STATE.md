# STATE — forge board snapshot (slot a, 2026-11-30 ~09:55Z — GRIND CITY slice 23 SAVE BANKS shipped (#3941), protection became gameplay)

## This session (slot a) — SHIPPED: GRIND CITY slice 23 "SAVE BANKS" (#3941, PR #4175 → `b7a7449`)

The shop gap "the classics' pads never stopped a slam this loudly" is closed
(issue #3941 stays open, `building` — the arc has more stages):

- **Law** (`sim.js`): every chain bank with paid pad units deposits
  `land × RIG_BANK` (0.2) into `saveBank`; crossing 1.0 buys one more slam-save
  into the pocket (remainder stays banked). Lid still starts free (`applyRig`).
  **One save cashes one slam** (`saveLeft -= 1` in `bail()`) — loaded pockets
  walk slams as scrambles (0.45 s), the tumble comes only when empty. Cap
  `SAVE_MAX` 3, funding stops at the cap (bank freezes, never hoards).
  Barefoot deposits nothing: witness pin 19280 / searched pin 21940 hold
  byte-identical (extended honesty law: zero bank AND zero pocket all recital).
- **Tells** (read = commit): chip `⛑ SAVE READY` / `⛑ SAVE ×n READY` /
  `⛑ BANK {pct}%` / `⛑ SPENT` (only when truly spent); say lines name the
  pocket; `savebank` coin-drop sfx; `stateOf` carries `saveBank`.
  **RUN_V 9→10** (v9 waiting lines retire once — precedent slices 1/3/4/5/7/20/21).
- **Proof**: grindcheck ALL GREEN 403 laws (+11 incl. schema v9-refuse) and
  mutants 110/110 (+5: savebank/savecash/savecap/savedep/savewire).
  grindshopdrive 72/72 (+3 legs: Chrome banks the first save with 0.2 slack,
  chip arms READY, wash-out cashes it → chip falls to BANK 20%). linedrive
  19/19, posedrive 5/5 (one advisory settle flake at 10.8 fps, green on rerun).
  eslint + lint:mario/fps/ai + build green. Prod verified live: chunk
  `GrindCity-DHPCflBK` (off prod's own index) carries PADS BANKED/savebank/
  the cash lines: https://jalfern.com/retrogames/grind-city
- **Rebase note**: main moved under the PR (#4172 QA shelf-voices landed);
  grindcheck RULES merged cleanly (`rigvoice` + the 5 new), full re-verify on
  the new base (grindcheck ALL GREEN, shopdrive 72/72) before merge.

## Harness notes

- grindposedrive's pixel settle leg is load-sensitive on this box (drift test
  at ~10 fps software Chrome): red twice, green cold on third run — advisory
  per rule 3, recorded here; candidate for an fps-scaled DRIFT_HOLD if it
  keeps biting (never spent a PR on it).
- Shopdrive pocket legs plant `chain`/`grind.bal` via the DEV teleport
  (whitebox placement, honest bail/bank logic) — robust, zero key timing.
- jalfern.com assets answer **308** on direct asset URLs — prod-chunk
  verification must `curl -sL` the HTML shell → main bundle → game chunk;
  a bare `curl` silently records redirect bodies (this session's 20-empty-poll
  red herring, rule 8: the impossible result was the clue).
- `grindcheck --mutant` is wrong-flag-silent: the suite triggers on bare
  `--mutate` (parent mode = `--mutate` with no rule argument).

## Next queued

- **#3941 (slot a, `building`) continues — slice 24.** Honest residuals
  (README slice-21/23 sections): the bots don't know the spot (teach attract/
  planner DOWN & DOWN, or bank a best line that rides it); the lip rail is
  picky; the spot line never scales; the save pocket is per-run, never
  stored. Re-read #3941's later comments before picking.
- Board at park: `game-queue` empty; #4182 POLISH JOUST is `building` (another
  lane); #1712 PLAICRAFT S2 carries `next` (unowned — ladder item at the next
  claim if #3941 rests). Slot b shipped #4126/#4170 (deep shelf, #4173 filed)
  earlier today per main's STATE history.
- jonq #3963 AWAITING until 2026-11-30T19:45Z — never wait on it; if the
  deadline passes, execute its recorded default (auto-fire the Special at the
  start of the next air once full).

## Open questions

- jonq #3963 (waiting-jon, slot b) — link only, never waited on.
