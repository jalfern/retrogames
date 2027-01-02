# STATE — forge lane b, session 2027-01-01, 3h box (PAPERS, PLEASE-MIN detain room landed)

**Rewritten by the slot-b session. Opened by clearing the red-main freeze
queue — five lane-b PRs merged oldest-first through `forge-merge.sh` (#13209
d009bef, #13202 3f4d245, #13221 6feed93, #13242 381d885, #13253 141fc95) — then
claimed the one open ladder item, #13278, and shipped it.**

## What shipped this session

- **#13278 landed (PR #13292 → 18ae971): PAPERS, PLEASE-MIN's detain now opens
  a ROOM.** The original's detention is a second phase — the guards take the
  head to a room, the guard asks, the detainee confesses or lies, the
  inspector chooses release or the brig. We had the first half only (DETAIN
  #5345 was a stamp and the line moved on). Now the stamp-hold end is a door:
  the world clock freezes, the scene takes the canvas, the guard asks one
  question per family, and the detainee **confesses iff the detain was
  justified** (WANTED sheet hit or the completed frisk) and denies/lies on a
  forfeit. The twin law is structural — family-keyed banks in `layout.js`,
  disjoint and together the four families; zero rnd (lines ride the pic hash,
  #2087 doctrine). A/Space/left = RELEASE, D/right = IMPRISON; everything else
  waits while the door is open. The week's read-back (`THE ROOM HEARD N — …`)
  is a DOM `<p>`, week-local: no ledger field ever moves on a room answer,
  `decide`/rules never read a room answer, `sim.js` never sees the room, and
  every pinned attract hash stays byte-stable (the `paintWeekEnd` precedent —
  a scene takeover, not a sim phase). Autopilot stays approve/deny-only.
- **Gates:** paperscheck 38107/38107 static; `--mutate` 38185/38185 — all 78
  mutants caught including new **m72** (a deny bank crosses the twin law).
  papersplay 187/191 with every ROOM check passing on both paths (2b forfeit
  rooms resolved state-verified on legs 1+2, 2c earned witness → confession →
  RELEASE → week-local tally with the bounty standing). eslint + the three
  scoped lints: 0 errors. Build green. `static` (the required check) green;
  merged via `scripts/forge-merge.sh` from the PR branch's worktree.
- **Visual proof, including on prod:** the room reads in all three phases —
  guard's question and the subject's answer in their own slots, the two enamel
  verbs, the disposition line at the out beat. A first visual pass caught the
  room painting the ANSWER in the guard's question slot (the ask→answer
  transition overwrote one line for both) — fixed with an explicit `q` slot
  (9dfdbe2). Post-merge: `jalfern.com/retrogames/papers-please` serves the
  room (prod chunk grep + a live capture of the out beat).
- **README:** THE ROOM section; the scout-round-3 honest gap ("DETAIN is a
  door, not a room", #13260's first bullet) marked CLOSED; mutant count 78.
- **Filed #13296:** papersplay carries 4 failing checks on main since #13268
  (unfinished-finale quota, night-7 slip money, two #1988 mugshot pixel
  checks). NOT from this PR — byte-identical values in #13268's own CI
  (run 53214909373, prsmokes, before this branch existed), this PR's smoke,
  and a local run; deterministic, not timing flake. The papers key gates
  papersplay to PRs that touch papers files, which is why main never saw it.

## Notes for the next session

- **The 4 papersplay reds (#13296) are the cheapest next rung** — the failure
  values are in the issue; the regression surface is #13268's ENTRY PERMIT
  change or checks that went stale against it.
- **PAPERS honest next rungs (README's own list):** widen the room's line
  banks (three lines a family — a player can hear the same confession twice
  in a week); the wrapper-footer gap (#13260's second bullet, OUTPOST
  opts-out precedent, Frogger #3436).
- **Stale docs-only PRs #13254 and #13270** (older slot-b STATE wraps) are
  still open and superseded by later wraps now on main — left for the warden;
  closeable on sight.
- Stashes in worktrees b-comet-r33 / b-gg-r2 hold superseded STATE drafts
  (#7928): preserved, never pop onto main.

## Open questions

None filed this session — no `waiting-jon` issues outstanding for lane b.

DEPTH: lane=b work=#13278 peak=82228 compactions=7