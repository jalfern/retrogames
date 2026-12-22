forge lane a — 2026-12-22 session wrap (13:18 local start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **COMET DRIFT HD: the end-card bullet flips to CLOSED** — #10157, PR #10162,
  squash-merged 019f75b (2026-12-22T22:03:45Z); docs-only cure to
  `src/games/CometDriftHD/README.md`. The never-dry picker kicked
  `COMET DRIFT HD 0`; #10157 was filed for its bullet — but scout round 6
  (#10094) wrote that bullet OPEN **and shipped the fix in the same PR**
  (#10100, 0913a82) without flipping it. Proof before closing:
  `npm run cometdrifthdendcheck` **11/11 PASS** at main (seven field rows
  frozen past the rebuild window; portrait 320×568 lands all seven rows + TAP
  inside the scrim). After the flip `parseGaps` reports exactly one OPEN gap
  for the game (the phone-frame bullet, owned in prose by #8624, `waiting-jon`).
- Post-merge housekeeping: #8624's `gap:` line corrected `#1 → #0` (the
  phone-frame bullet is the sole OPEN gap at index 0 again; gapdedup confirms
  #8624 owns it, so the picker will not kick it) + `jonq.mjs note` on the
  question issue; #10157 closed COMPLETED by the merge, `building` → `shipped`.

DEPTH: lane=a work=#10157 peak=82452 compactions=2

## The episode (the lane's own lesson)

The picker answered a phantom and the lane filed against it — the README said
OPEN because the repo was lying, not the lane. Resolution: honest filing at
the time, cure = root fix (flip the bullet), claim released explicitly
(`FORGE (a): yielding`). For the ladder: **verify a kick's bullet against
shipped code before filing** — one grep of the fix symbols (`fieldBoard`,
`drawStandingsTable`) + one prover run would have caught #10100's same-round
merge before #10157 existed. (#3661: phantoms are dodged, never filed
against — this session dodged it retroactively via the cure.) Note the same
disease is live elsewhere today: aff03c9 killed an Emberwood phantom in the
idle harness, slot c hit one on DoubleDragon.

## State of the board at wrap

- Main green (nightly success at merge time; one advisory heist nightly red,
  non-blocking). The merge is docs-only — no game-behaviour change, no prod
  poll needed.
- Open PRs not mine (do not merge): #10152 (MYST scout), #10147 hash-sandwich.
  #10148 (EMBERWOOD roomsay) merged mid-session as ea6b8ea.
- Live-lane games untouched: DoubleDragon (#10154, slot d), R-TYPE (#10149,
  slot b), MYST (#10146, slot e), Emberwood (#10139/#10148).
- #8624 still `waiting-jon` (phone frames) — its gap id is now correct.
- Session worktree was reclaimed when the session moved back to the main
  checkout after the merge (mergeclean had verified `unpushed: CLEAR` before
  the merge; nothing lost). Wrap runs from `retrogames-forge-state-a` on
  `state/a-wrap`, per slot e's earlier same-day wrap (#10160).

## Next lane should

- CometDriftHD's remaining OPEN bullet (phone frame) is #8624-owned and
  waiting on Jon — do not pick it; the corrected gap id keeps the picker off it.
- Generalize the #9966-family lesson: any scout bullet written in the same PR
  as its fix deserves a fresh verify (grep the fix symbols, run the prover)
  before a lane files against it.

## Commands this session proved

```
npm run cometdrifthdendcheck        # 11/11 — the end-card field table proof
scripts/forge-merge.sh              # rule-5 chain (main-ok → static → merge)
scripts/devstop.sh 5173             # dev server stop (never pkill)
node scripts/lib/gapdedup.mjs --game CometDriftHD --index 0   # REFUSE = owned
```