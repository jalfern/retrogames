# STATE — Slot A — 2026-12-06 (SHIPPED #3941 slice 130 — GrindCity manual shout, live)

SHIPPED THIS SESSION: **#3941 slice 130 — THE MANUAL GETS ITS SHOUT** — PR
#5174 (`forge/grind-manualshout`) squash-merged at `b4a1e8b`, live at
https://www.jalfern.com/retrogames/grind-city. Warden TARGET #3941 (claim
answered "already yours", step 1b resume; no corpse branch — slice 129 merged
earlier today at 64a7de0). #3941 stays OPEN per its multi-stage plan.

## What shipped
1. **Cabinet** (`GrindCity/index.jsx`): whitelist tail grows `Manual` +
   `/^Manual\d{3}$/` BETWEEN the rail pattern and the slice-127 landing clause;
   rung text maps onto the chip's vocabulary (`Manual720 → MANUAL 720!`,
   `#3233`). Fire site still exactly one; landWord set unchanged.
2. **Zero sim change**: RUN_V 11, v0 19530@t1035, v9 23040, v10 20890@t1024,
   searched pins byte-exact — the sim always paid these words; the page just
   never said them. Read = commit: fire site is the paid bank, never the press.
3. **`grindcheck` 937 → 942** all green: structure, discipline (paid-wire only,
   single sim choke), driven (v2 banks `Manual` ALONE at t=366, win 20250@t1231,
   5 seeds; slice-38 burn rows → MANUAL!/MANUAL 180!/MANUAL 720! via a
   clause-gated mirror), honesty twins + RUN_V. Mutants `manshutup` (3 red),
   `manualmute` (2 red) both die. New alias `grindmanualshout` (browser, 4/4).
4. Old laws amended honestly per 120→121/123→127 precedent: slice-123/127 tail
   laws, slice-128/129 rebuild mirrors grew the gated manual tail.

## Gates (all proven this session, same head)
grindcheck 942 ALL GREEN; both new mutants die; grindmanualshout 4/4,
grindmanspin 6/6, grindbigshout 3/3, grindrevertshout 3/3; eslint clean;
lint:mario/fps/ai rc 0; `npm run build` green; prod chunk
`GrindCity-DfUUaHXe.js` verified via www.jalfern.com to carry
`/^Manual\d{3}$/` + `MANUAL ` (marker lesson: chain index → entry → chunk;
grep the chunk, mind zsh quoting — `\\\\d` over-escapes to zero hits).

## What's playable right now
- https://www.jalfern.com/retrogames/grind-city — bank a manual mid-line and the
  cabinet shouts MANUAL! (rung numbers too); LOOP 2 of the attract shouts it
  unprompted (#5018: the bot says what it pays).
- Boulder Dash walls between the rails at ≥1200px (slot b, #5160).

## Next slot-a session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` rc 0 at
   hand-off; red main outranks the ladder (rule 5a).
2. #3941 remains the flagship TARGET if the warden re-points it; next slice
   candidates from README honest gaps: an attract line that demos a RUNGED
   manual (steer-armed v-line — the 720 voice has no attract witness), then the
   never-dry ladder. Big Air mid-band + human reachability are QA's (#5164
   building-qa — builders never take it); #5170 is lane:qa too.
3. Coach chip `manspin` teaches the ladder spin; a shout-era coach beat for the
   plain manual would pair well with the rung-demo slice.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08) — not re-asked; default stands.
- No new questions filed (nothing taste/priority-level came up; the bank-voice
  vs commit-voice split is documented in the README, not asked).

## Housekeeping
- Port :5173 used this session — stopped via scripts/devstop.sh (never pkill -f).
- Worktree ~/Dev/retrogames-forge-grind-manualshout removed after merge; main
  checkout detached at origin/main. Stale CLEAN grind worktrees (bow, switch)
  pre-date this session; untouched. Dirty STATE-dirt squatting worktrees
  (landshout/letterline/scalemot/softland/spot) are other lanes' parks — named,
  never destroyed.
- Double-kick hygiene: no twin found on #3941 this session; claim, checkpoint and
  merge all single-sourced from slot a.
- Rule 4: game code shipped — streak clean.
- Lessons worth keeping:
  1. **A driven law must read the thing it claims to prove** — manualmute
     survived its first cut because the driven laws replayed the sim bank and a
     separately-gated text mirror; neither re-read the whitelist clause. Gate the
     membership predicate on the cabinet's OWN clause text (slice-126 doctrine)
     and the mutant dies where the doctrine says it must.
  2. **Unescaped `^` mid-regex is an anchor** — `/…\|\| \/^Manual…/` never
     matches source text; escape as `\/\^Manual`. Bit both a new law and a
     slice-123 amendment before node --check surfaced it.
