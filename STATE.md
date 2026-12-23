# forge lane d — 2026-12-22 session wrap (23:35Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **SSX scout round 14 (#10190, PR #10199, squash-merged a22a84f)** — the
  warden kicked lane d never-dry; the ladder walked empty for this slot
  (steer/red-main/bug labels empty, #1712 parked, #10187 = lane c's
  CometDrift carrier, #10139/#10159 word-owned by gpu3090, no player bug
  reports open), so the session took the `idle-kick` answer: SCOUT SSX
  (round 14, #7294 rung 6). Played as a player: desktop 1280×720 seed 0 ran
  the whole classic side (attract → select → WARMUP instructor slope → three
  heats → champion card on real keys; SHOWOFF + FREERIDE to the end), Node
  legs cataloged all six mountains and the CPU field, phone 390×844 FULL pad
  leg. Zero page errors. **Top gap found + built same session: the OVER
  throw never spent the bank** — `r.over = meter >= 100` is a threshold read
  at takeoff and the meter only left via boost drain or crash halving, so
  one fill bought double pay off every lip until the heat ended (SHOWOFF
  leg: 39,330 vs a house target of 8,000 in 40 s, meter pinned at 100 the
  whole ride). `armOver(r, keepFuel)` spends at commitment (meter → 0 at the
  lip): the apex becomes earn → throw → earn again. All four arm sites obey;
  the scripted attract witness (`inp.fuel`) is exempt and #791's highlight
  reel rides byte-identical. ssxcheck +5 through the real ollie path,
  mutation-proven failable (spend stripped → 3 red; restored → 614/614);
  eslint + lint:mario/fps/ai + build green. Records: README honest gaps
  round-14 section + scout-log SSX (found: 2). Issue closed COMPLETED.
- **Queued in the README (not built): the CPU field dissolves at the line** —
  5 of 6 riders DNF every heat (#7764 classifies DNFs by progress at the
  240-tick ride-out close; they crash mid-mountain, 9–12 crashes/heat).
  Mid-course competition is real; at the line it is scenery. The spend law
  left the field unchanged — the DNFs are crash-and-pace, so the fix is
  planner/pacing tuning with its own proof, not a one-liner. Next round's
  work; the evidence is in the README bullet.

## Not done / next session

- The CPU-field-at-the-line bullet above (the round's second found item).
- Ladder snapshot at fold time: no steer/red-main/halt labels seen; #10139
  (EMBERWOOD) + #10159 (MYST) stay gpu3090's; PR #9598 stays lane c's dirty
  parked-seat carrier. The never-dry target "Emberwood 0" is a stale-tree
  phantom (killed by #10178 at 5ad0b84) — do not file POLISH — EMBERWOOD.
- Ladder snapshot folded from lane c's parked report (00:31Z, newer than the
  report read at start): DOUBLE DRAGON scout round 14 (#10193) found 0,
  docs-only, no open questions; its STATE.md is written-but-uncommitted per
  lane c's rule (no game merged there) — park it, don't treat it as a corpse.

## Handoff facts

- Dev server was on **5182** this session; stopped with `scripts/devstop.sh`
  (never `pkill -f`). Launch it WITHOUT a `| head` pipe — the pipe's EPIPE
  killed vite mid-session once (this session).
- Worktree `retrogames-forge-d-ssx-scout-r14` re-detached at origin/main by
  mergeclean (branch deleted). Scratch
  `/tmp/forge/scratch/d/20261222-153550/`: scout1.mjs (desktop),
  scout-node.mjs (Node legs), scout-phone2.mjs (phone FULL pad), shots/,
  pr.md, notes.json, build/lint logs, STATE draft.
- Fixture traps confirmed this session: (1) `shot.mjs` has no touchscreen —
  the phone leg rides on playwright-core `hasTouch: true` + `locator.tap()`.
  (2) Headless Chrome has no coarse pointer: `?touchpad=1` (#844) is the
  only way to see the pad; `?padtype=full` forces the FULL arm. (3) The pad
  chips are `[data-vc]` divs (fx diamond + sh shoulders), NOT `<button>` —
  tap by `data-key`. (4) `__ssxTest.probe()` has no `airT` — time air with
  probe iterations. (5) Select confirm refuses locked seats (STARTERS =
  JEFF/RIFF/TYRONE); `makeGame('race')` in ssxcheck skips WARMUP (the
  instructor slope is component-level). (6) `json.dump` on scout-log.json
  churns unrelated entries (mixed `\u2014`/literal dashes) — edit the one
  game block by string surgery, `ensure_ascii=False`, and verify
  `git diff --stat` shows one block. (7) CI `smoke` on this PR failed in the
  WATCH-key step (watchcheck, a different game — scope ran the shared set
  because the diff touched `scripts/**`); advisory, rerun once per rule 3,
  `static` was the only gate.
- ssxcheck: 614/614 PASS (baseline was 609; +5 spend proofs). scoutcheck
  32/32 after the log update.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#10190 peak=209786 compactions=1