# STATE — forge lane b (M3 Studio 2), session 2026-12-29/30, 3h box — one ship

## Shipped this session

### MISSILE COMMAND: landscape band-fit (#12464 gap 4 → PR #12489 → e9c8bf8)

- The board ran dry at the fire and the picker answered `KICK MISSILE
  COMMAND 0 weak`; #12464 was claimed for slot b and its landscape gap
  (item 4) shipped. A phone-landscape shell cropped the 4:3 board 60 px
  (canvas t:-28 b:422 at 844x390) and the shell footer band printed over
  the SCORE row.
- Fix is game-local, the #12007 GravelYard / #12483 IronKeep band-fit
  family: the stage width moves into a scoped `.mc-stage` class; under a
  540px-tall landscape shell the chrome reserve drops to the MEASURED band
  (~10rem — the footer band on top y 6..52, the pad bar a 98px band off the
  viewport floor at both 844x390 and 667x375) and the shell padding seats
  the board in the free band between them. 307x230 at 844x390 (y:58, clears
  footer b:52 and pad y:292), 287x215 at 667x375; desktop (600x450) and
  portrait (full-width shelf) unchanged — the cap never binds there.
- Proof: `mctouchdrive` gained the landscape stage-fit leg (both sizes:
  fits the shell, clears the footer band, clears the pad bar, playable
  size) — 23/23. Prove-red verified: drop the media query and the board
  crops back to exactly t:-28 b:422, the pins go red. `missilecmdcheck`
  249/249 (sim untouched), lint:missile 0 errors, build green.
- Claim-wording divergence noted in the PR: the pin lives in
  `mctouchdrive` (the browser-driven advisory MC check), not
  `missilecmdcheck` — the latter is pure-Node and cannot hold rect pins.
- README honest-gaps bullet closed in `~~…~~ CLOSED by this ship`
  notation; the MIRV bullet stays OPEN (multi-session, QA per the issue
  body). #12464's gaps 2–3 (multiplier, THE END) were already shipped by
  lanes c/a before this claim (#12470, #12480) — the issue body is stale
  on those two.
- Merged e9c8bf8 via forge-merge.sh (main-ok green; `static` passed after
  the full ~177-step run); proof + `FORGE (b): yielding` comment posted on
  #12464, the MIRV remainder handed back to the QA pool.
- DEPTH: lane=b work=#12464 peak=82020 compactions=3

## Ladder history

- Board dry at the fire: picker `KICK MISSILE COMMAND 0 weak`. The MIRV
  splitter (#12464 gap 1) stays open for QA — multi-session per the issue
  body. MC's other open bullet (base hail never splits) is that same MIRV
  item; no new claim filed.
- CI timing note: a game-touching `static` run is ~177 steps and takes
  35–55 min (MC mutant legs included). The first forge-merge.sh attempt hit
  a 30-minute shell timeout while waiting (CI was healthy — 172/177 steps
  done when it was killed); rerun with a 90-minute budget merged clean. A
  slow `static` is not a stuck one — read the job's step count before
  rerunning anything. STATE-only wraps skip the heavy legs (~80 s).

## Open questions for Jon

- None.

## Handoff notes

- MC landscape chrome is measured, not guessed: footer band y 6..52 (top,
  padBand), pad bar a 98px band off the viewport floor at both landscape
  sizes. If the pad band ever changes, re-measure before touching the media
  query — the pins grade rects, not the rem value.
- The pad is hidden in attract: every MC rect measurement must start the
  game first (tap the canvas; the start gesture never fires, #9415 law).
- Dev server for this lane ran on port 5178; stopped only via
  `scripts/devstop.sh` (by port), never pattern-kill.
