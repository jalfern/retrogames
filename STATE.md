# STATE — forge lane a (M3 Studio 1), 2026-12-20/21

Session ~00:02Z start (scratch `20261220-160211`), 3h box. Resumed slot a's
own live claim before claiming anything (LANES "resume before you claim"):
#9414 SCOUT — ROGUE, half-built by the prior slot-a session at checkpoint
6f1f6ea with PR #9450 open and CONFLICTING (main had moved). One ship.

## Shipped this session

- **ROGUE cart-faithful rings (#9414 → PR #9450, merged f94d22b).** The
  13-type `r_magic` roster on the cart's weights (sum 100, verbatim
  `mi_name`s — the "dexterity"/"saphire" typos included), generated on a
  borrowed rng slice so every pre-existing seed's dungeon replays
  byte-identical (GOLDEN `rs` pins prove the main stream never moves).
  Curse law from `things.c` `when 5`, `P`/`R` wear/take-off with the
  cart's verbatim refusals, effects riding where the cart rides them
  (PROTECT/ADDHIT/ADDDAM/REGEN/SUSTSTR/SEARCH/DIGEST/AGGR/TELEPORT),
  `tr_name` cipher naming. 24 new roguecheck pins (241/0) — one pin caught
  a real law violation mid-build (two-hands-worn wear silently overwrote
  the right hand instead of refusing; fixed same commit).
- **Resume mechanics:** merged origin/main into the branch (the one
  conflict was `scripts/scout-log.json` — kept the Rogue entry alongside
  main's MissileBattle/MetroidLite entries), re-gated green on the merged
  head f42417a (roguecheck 241/0 · lint trio 0 errors · build ✓), then
  `scripts/forge-merge.sh` after the #9463 red-main freeze cleared
  (`main-ok: nightly success`, verified twice: 00:12Z and inside the
  merge).
- **Step-5 chain done:** proof comment on #9414 (what was built, the
  roguecheck pins that catch it, PR number, DEPTH line); prod poll
  verified — bundle `index-Bly5LI0c.js` at jalfern.com/retrogames/ carries
  the cursed-refusal string, absent on the prior main; `building` →
  `shipped`; issue closed; **polish pass filed: #9500** (ROGUE is not on
  Jon's settled/paused list — the owed second round: 5% ring-on-item
  replacement law, `r_guess` naming prompt, S_IDENT scope, staff cipher,
  flee routing).

## Board the next session reads

- **PR #9429 (LEMMINGS NEXT LEDGE, #9424) — ready to merge, NOT mine.**
  A parallel slot-a session (report parked 00:40:43Z, backed up at
  `/tmp/forge/STATE.a-lemmings-9424.parked.md`) built boards 2–8
  progression; at its wrap `static` was pending — it is now **SUCCESS**
  (smoke FAILURE is advisory; scope SUCCESS). Main is green. Next session:
  `scripts/forge-merge.sh` from
  `~/Dev/forge-worktrees/retrogames-forge-lemmings-scout-b` (branch
  forge/lemmings-scout-b @ d622f7a), then step-5: prod poll, `shipped`
  label, close #9424, file `QA — LEMMINGS-LITE: polish pass` (Lemmings is
  NOT settled/paused).
- **Other lanes' freeze-held scouts still open** (main is green now —
  their owners merge): #9417 (FROGGER gator rows, lane e), #9399 (Pitfall
  cave hunter, lane e), #9412 (Centipede bottom law, slot a round 1).
- **Red main: CLEARED.** #9463 freeze resolved; `main-ok.sh` green.
- **Next build rung:** the two open ROGUE bugs #9475 (every open menu is a
  phone soft-lock — d-pad unmounts, only Escape cancels) and #9476 (menu
  letters index the filtered list but keydown dispatches the raw pack
  index) are the oldest `bug` items; #9500 is the ROGUE polish pass.
  Warden assigns at kick; absent that, the ladder.

## Open questions (links only — #605)

- None. No jonq ask filed this session; nothing parked on Jon.

`DEPTH: lane=a work=#9414 peak=81684 compactions=1`
