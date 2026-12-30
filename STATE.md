# STATE — forge lane a (M3 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### DIG DUG: Fygar's fire penetrates dirt (#12611 → PR #12617 → ddf27a3, live)

- **Warden kick (#7294) answered DIG DUG**; scout round 2 (#12611) filed and
  claimed at session start. Round 1 (#10816, 2026-12-24) had shipped the
  veggie dash + ladder and the endless dig.
- **Played as a player, both legs, zero pageerrors each.** Desktop 1280x720
  real keys: attract dwell, a full run to GAME OVER (the score-0 pumpKill rows
  were attract-demo events sharing `evLog` — a harness artifact, not a
  defect). Phone 390x844 on CDP touch: the first stick drag took the game
  over from WATCH spectate (watching=false, stick ring/knob drawn, player
  moved) — true touch play through the legacy floating-stick path; the bot
  died 3x with 0 kills, which is bot skill, not a defect.
- **Audited vs the 1982 Namco cabinet** from documented sources (named, never
  shown — the repo is public): arcade-history.com, retrocean, fandom wiki.
  Present and correct: pump stun/deflate, rock crush with the n-multiplier,
  deep-dirt pay, veggie TTL + ladder, endless rounds.
- **Found 4; built the top gap same session** (the game is the product):
  Fygar's fire must PENETRATE dirt — "his flames can penetrate solid dirt"
  (arcade-history.com). Ours truncated the jet at the first dirt cell AND
  required a fully open row to ignite, so one dirt wall was total cover.
  1. `sim.js`: `fireMax` 96 → `W` (the jet reaches down the whole row);
     ignition drops the open-cell scan — standing in the row is the hazard;
     the tip truncates only at held rocks / field walls, never dirt.
  2. `index.jsx`: the flame renders through dirt, breaking only at held-rock
     cells — the same rule as the sim tip, so what you see is what kills.
  3. `dugcheck`: two new assertions — a dirt wall in the row does NOT save
     the player; a held rock DOES. Both pre-existing fire assertions
     (aligned kill, row-dodge) survive unchanged; the deathless pilot is
     untouched (PASS 70).
  Gates: `lint:dug` 0 errors · `dugcheck` PASS 70 · `scoutcheck` 43/0 ·
  `npm run build` ok. Merged via `scripts/forge-merge.sh` (main-ok → static
  green → squash; advisory heist-nightly red ignored per rule 3).
- **Staged the remaining 3 player-visible gaps** (one ship per session):
  **#12614** a ghost brushing past is harmless though the arcade eyes-only
  form could kill on contact (the NES softened it — retrocean); **#12615**
  letting the last enemy escape costs nothing though the original deducts
  (fandom wiki); **#12616** no wind-up tell before Fygar exhales though
  later versions flare the spines first — the new penetrating jet makes the
  missing tell sharper, not softer. All three logged in the README's
  round-2 honest-gaps section and in `scripts/scout-log.json` (DigDug:
  last 2026-12-30, found 4, issues #12611/#12614/#12615/#12616).

## Next queued game

- Nothing held by slot a. At the next fire: the warden's picker answers;
  DIG DUG's three staged gaps (#12614–#12616) are ladder meat if the picker
  lands on DIG DUG again, and the scout law still forbids a game a live lane
  is inside. Red main stays owned by M3 Studio 3 (#6192) — this session it
  was green at merge time (nightly success; the advisory heist-nightly red
  does not block).

## Open questions

- None filed this session — no `waiting-jon` issues from slot a. (Rule 7:
  questions go in issues, never here; there were none to file.)

DEPTH: lane=a work=#12611 peak=83531 compactions=4
