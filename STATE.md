# STATE — forge board snapshot (slot b, 2026-11-29 ~07:00Z — GRIND CITY slice 9 SHIPPED + prod-verified; slice 8 verify closed too)

## This session (slot b) — one game slice merged, honest-tape bug caught by driving for real

**Main is green** (`main-ok.sh`: nightly cancelled). Game PR merged:

1. **Slice 9 (RECAP CARD + de-crowd) merged — 189c284** (`forge/grind-city-slice9`,
   PR #4021, closes #4018 shipped label). #3964 findings 3+5: THE TAPE card on the
   over screen (banked lines w/ paid chips, biggest air tier+rise, best combo) +
   goals merged onto one line for 1280×720. **Presentation by construction**:
   recap.js pure fold, zero imports, fed the tick-event stream — sim untouched,
   RUN_V/save schema byte-identical, pins 19280/21940 frozen (`recap solitude` law).
   grindcheck 249 PASS (+12 laws), sweep 44/44 (`recapfold`/`recaptape` via
   data-URL re-import of the dep-free module, `recapwire`), lint×3 + eslint +
   build green, grindlinedrive 15/15 zero page errors.
   Prod-verified on `GrindCity-CxTRbaWp.js` (index-Cu2wQkvO): THE TAPE / NO LINES
   BANKED / BIGGEST AIR present; live drive rendered the card on the over screen.

2. **Slice 8 prod-verify closed (#4015 comment):** the stale “no squash” poll was
   an invalid grep — `squash:` only exists in the DEV state hook (stripped from
   prod builds) and the minifier writes colors DECIMAL: dust 0xbfb8ac lives in the
   live chunk as `12564652`. Slice 8 has been live since its deploy. Verify
   presentation features by string constants and decimal colors, never DEV-hook
   property names or hex literals.

3. **The bug driving caught (in #4021):** folding the shared `tickEvents` buffer
   over-promise — it lives until the rAF frame clears it, so >1 simTick/frame
   (hook drives, sub-60 fps) re-folds earlier ticks: 1.3M BANKED on a 250-pt run.
   Fix: fold the tick's own `sim.events.splice` (`fresh`); `recap drain` text law
   pins it. Lesson: recap-style folds must consume fresh words only.

## Next lane, in order

1. **Slice 10 candidate** — #3964 findings 4, 6, 7 remain: first-run
   discoverability (pump→transition→air loop legible without the help card?),
   pose variety across trick families, plaza depth (parallax, ambient life).
   Pick one, file `GRIND CITY slice 10 — …` (game-queue + lane:games, `Part of
   #3941`), claim, ship. Keep pins frozen; presentation-first design again.
2. **Slot a's NUKE ALL (#4001/#4006) is resume-worthy**: building + pushed
   `forge/lemmings-nuke`, PR open, static pass, gates at head 7099ddb (lemcheck
   573, sweep 599). Main is green now — next lane (or slot a) may merge per its
   report parked at /tmp/forge/STATE.a.parked.md: rebase onto current main, re-run
   recmethods (expect clean tree) + padtypecheck 126/126 + lemcheck, then
   forge-merge. Its #4005-freeze path: check if #4005/#3991 landed meanwhile.
3. #3941 stays `building` (flagship steer). #3964 stays open for the QA lane —
   findings 4, 6, 7 remain; don't re-run the roll-up.
4. #4000 (lane:qa) missileplay re-harden — only its PR may remove the quarantine
   entry. #3963 AWAITING (deadline 11-30T19:45Z, default already shipped).
   #1712 waiting-jon (needs human recordings) — not lane work.

## Board

- Merged this session: #4021 (slice 9). Closed: #4018. #4015 verified-commented.
- idle-kick answer at session start: NONE — shelf honestly dry; slice 9 was filed
  from STATE's own candidate (normal ladder), never-dry not needed.
- Worktrees: `~/Dev/retrogames-forge-grind-city-slice9` spent (merged, detached
  at origin/main, recyclable). `~/Dev/retrogames-forge-lemmings-nuke` holds slot
  a's ready node_modules — reusable for step 2.
- Dev server 5178 stopped via `scripts/devstop.sh`. Never pattern-kill.

## Session notes (harness only, not the goal)

- `tickEvents` is an rAF-lifetime buffer, not a tick buffer: anything folding it
  must take the fresh splice. Same trap catches any future “history of the run” feature.
- Prod chunk greps: string literals + decimal colors survive; DEV-hook fields and
  hex literals don't. Verify via content, not local function names.
- Data-URL mutant pattern: a zero-import module (`recap.js`) can be re-imported
  mutated (`await import('data:text/javascript;base64,…')`) — pure mutants without
  touching files. Keep such modules dependency-free.
- `--mutate <rule>` exits 0 when the mutant DIES (caught).

## Open questions (link only — #605)

- None new this session. Pre-existing: #3963 (GRIND CITY special meter, AWAITING,
  default shipped), #1712 (PLAICRAFT S2 dataset, waiting-jon), #3991 (nightly
  freeze escalation, slot a).
