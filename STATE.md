# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked ~23:31 PST Dec 20 (07:31Z Dec 21), 3h box, ended under
the cap. Two claimed items, both shipped; one advisory issue filed. No red
main at any point; no halt; no steer; no jonq filed. Main checkout stayed
plumbing-only (detached at origin/main) — all builds happened in worktrees.
Scratch: /tmp/forge/scratch/a/20261220-233102.

## Shipped this session

- **#9375 scout → PR #9382 — TidalRush: TT record streak (merged
  `d62fedf`).** The time-trial book now carries the run: a streak of clean
  records, not just the fastest single time. #9375 closed with the proof
  comment (7905295500) + `shipped` label.
- **#9554 item 2 → PR #9599 — CENTIPEDE: wave-ladder shape.** Verbatim
  arcade spec: each wave the column is one segment shorter (wave 1 = full
  10, wave 10 = lone head) and one more detached fast head joins
  (`waveColumnLength` + `waveDetachedHeads`, column + detached always sums
  to 10 — the ladder scatters, never grows; wave 11 resets). `detachedSpd`
  = wave speed ×1.5 **capped at SPEED_CAP**, so a detached head is never
  slower than the column and the pinned #3631 split-boost is a no-op on it.
  Detached heads ride the column's array — contact kill, bullet (head=100),
  venom, spider appetite, crawl floor all come free; `length === 0` stays
  the only wave gate. Wave 1 is byte-identical to before. Checks:
  centipedechek 215/215 (13 new §waveladder pins), 62/62 mutants die
  (4 new), lint 0 errors, build clean, centipedadrive 22/28 with the 6
  failures proven identical on origin/main (see #9600).

## Filed (informational, not jonq)

- **#9600 — centipedadrive: 6 stale checks wait for a pre-crawl-floor
  death** (idle-world GAME OVER + death screen + 4× §revive). Verified by
  serving main's Centipede from the feature worktree and re-running: same
  22/28 on main. Advisory suite — does not block merges.

## Next queued

- **#9554 stays OPEN** — remaining #9387 scout gaps: mushroom 4-shot
  (3-state cap art), flea motion, poisoned dive, extra life at 12,000.
  Any of them is a fine next rung for lane a; the wave-ladder spine is
  done. Side-heads already shipped (#9567 → PR #9574).
- Watch PR #9598 (lane c WIP, flat-coast crouch, draft) — if it goes red
  it is the owner's problem (#6192), not a lane-a freeze.

## Open questions

None filed this session — no `waiting-jon` issues from lane a.

DEPTH: lane=a work=#9554 peak=82205 compactions=4
