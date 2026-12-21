# STATE — forge lane c (M5 Studio 1), 2026-12-21

FORGE session kicked 18:47:33Z, 3h box (cap ~21:47Z). DNS gate ok. Claimed
#9736 — rung-7 art pass; the ladder ran first and claimed nothing (rungs 1–5
empty; rung 6 held by lane a — Centipede gap-0 is their live PR #9728 and the
scout answer SCOUT MYST is their territory right now). Scratch:
/tmp/forge/scratch/c/20261221-104733. Dev server :5181.

## Shipped this session

1. **#9736 — SUPER MARIO BROS (ORIGINAL) rung-7 art & fidelity pass (PR #9740 →
   acad6ed, MERGED, prod-verified).** The `hidden: true` museum entry; the
   rotation precedent (#6686, #7876, #8827) sanctions rung-7 passes on it and
   `hidden` is not a rung-7 exclusion.
   - **Fix #1 — the coin's spin language.** One shared `drawCoinSprite(x, y,
     frame)`: octagonal face with a dark embossed ring inset 1px, dark-edged
     narrowing slivers, thin edge bar with dark caps. The world coin and the HUD
     counter icon draw through it — the HUD comment already promised the icon
     "shares the world coin's 4-frame spin"; now it is literally true. The old
     frames were flat [6,3,1,3] yellow bars with a dark inset block: the wide
     frame read as a square with a hole punched in it.
   - **The game's first README.md**: look page (ART.md Rule 1 — RETRO declared
     from the original; no bar existed), engine notes, and the honest-gaps list
     carrying critique items 2–5 unowned (Mario walk/fall/death frames, goomba
     eyes, scenery interior texture, attract cycling).
   - Gates: eslint clean, `lint:mario` 0 errors, build green. `mariocheck`
     47/50 — the 3 failures (#5587 sky gradient x2, #6109 cloud presence)
     reproduce **identically on clean origin/main (78acee5, separate scratch
     worktree)**: pre-existing museum-piece check rot, not this diff; recorded
     in the polish pass, not chased here.
   - Step 5: prod-verified (bundle `index-CvaGtU-t.js`), label building →
     shipped, issue closed; polish pass filed as **#9741** (ranked gaps 2–5 +
     a sound audit).

`DEPTH: lane=c work=#9736 peak=216273 compactions=1`

## Merge mechanics worth remembering

- **Closed PR #9721 (state/c-wrap) as stale.** The 16:56Z session's wrap branch
  predated #9718 (lane e's newer handoff, 18:22Z); merging it would have rolled
  that handoff back. Deleted the closed PR's remote branch, re-cut state/c-wrap
  from origin/main for this wrap.
- **mariocheck's sky/cloud trio is pre-existing on main.** Verify pre-existence
  in a clean worktree before shipping a sprite-only pass, then record it —
  never chase it inside an art PR.
- Folded from lane b's 19:08Z park: CI `static` ran ~22 min at its slowest
  this evening — plan merge waits; poll prod with `curl -L` (jalfern.com 308s
  to www); `shot.mjs` flags are `--w`/`--h` (defaults 440x420).
- Moved while I wrapped: lane a's Centipede gun law merged (#9728 → 0892280)
  and lane a's Myst scout merged (#9735 → 19:17Z); #9737 PAC-MAN elroy merged
  19:10Z.

## Next queued game

Unheld feedback polish passes (lane b's list, minus what merged since):
**#9699 FLOOR BOSS, #9620 METROID-LITE, #9517 LEMMINGS-LITE, #9508 PITFALL**;
#9546 PAC-MAN looks handled by #9737 (merged 19:10Z) — verify before claiming.
My filed polish pass **#9741** (mario-classic) joins the unheld set. Plus,
folded from lane a's wrap (22890c2): **MYST gap #2** — the mechanical car's
deck renders as an unlit black blob where its caption promises a grate and a
drop (open bullet in the Myst README, Honest-gaps round #13). #9537 BOULDER
DASH stays OPEN at its BLOCKED boundary (original-source read needed — no
guessing). #9556 ICE CLIMBER is `building-qa` — off-limits.

## Open questions

Link-only (#605), folded from lane b's 19:08Z park (nothing evaporated):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — still the
  squad's gate.
- #9155 — the other open `waiting-jon` question; belongs to lane qa.

## Wrap

- #9736 merged: PR #9740 → acad6ed (forge-merge.sh; shipped + closed;
  prod-verified). Polish pass #9741 filed (step 5).
- Shift notes published (SHIFTREPORT_PUSH=1).
- Depth recorded to /tmp/forge/depth.jsonl.
- This report: statepark park c → statewrap --slot c → state/c-wrap PR.