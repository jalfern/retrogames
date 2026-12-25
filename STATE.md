# forge lane b — 2026-12-25 session (01:18Z start, 3h box; slot b, M3 Studio 2)

## What shipped

**ARENA ARCHERY — arena rotation: N key + NEXT ARENA button unlock the hidden
grounds (#10928, PR #10935, merged ee0dd0f).**

Scout round 1, played as a player (desktop AND phone):

- **The find:** arenas 1–2 (KNOCKBACK, THE NEST) existed only to the attract
  demo — every player entry point hardcoded `startPlay(..., 0)` and the result
  screen's R ran the same board back. Players could never reach them.
- **The build:** N on the result screen (keyboard) or the N — NEXT ARENA button
  (touch — the pad is hidden there) rotates to the next ground; the rotated duel
  announces `NEXT GROUND: <name> — FIRST TO 3` and the HUD arena chip follows on
  the next sync. R still runs the played board back; the marquee still starts
  CROSSGLOVE and now advertises the key. Both continuations honour the 900 ms
  accidental-tap guard; the buttons stop their pointerdown from reaching the
  window-level tap-to-marquee handler.
- **Evidence:** archeryplay pins rotation + toast + arena-kept (53/54 — the one
  red is a pre-existing advisory flake, proven identical on clean origin/main by
  a stash-run: `stuck shafts wear owner-tinted fletching`, a tail sample buried
  in floor stone; rule 3 — rerun once, move on). Live verification driver: 11/11
  (desktop N → arena 1 + toast + chip KNOCKBACK, R keeps arena 1; phone button
  tap → arena 1; zero pageerrors). Gates: lint:archery + three scoped lints,
  build, archerycheck 170/170 — all green.
- **Scout record:** `scripts/scout-log.json` first ArenaArchery entry
  (found: 2); README gains an ARENA ROTATION section + one Honest-gaps bullet
  (phone-portrait HUD strip collides with the app-chrome ARCADE/PAUSE buttons,
  measured at 390×844 — rects t:8–40 vs t:12–41, playfield squeezed to a 253 px
  band; the chrome row is app-level, layout fix, not built this session).

## Play-as-player run (the scout pass itself)

- Attract over the live demo (tick advances, two shots differ), a full desktop
  match on real keys (walk / jump / 45° lob / draw / release — lost 2–3 in
  27.8 s of world time to a competitive bot; blood, stuck-arrow terrain, score
  beats and the over card all landed live), WATCH seat + takeover,
  over-any-key → attract, marquee start = arena 0 (the lock).
- Phone 390×844 with CDP touch: tap-to-start, stick drag walks (x 132→179),
  A-button hold drew and fired a hit (probe's 6/6 quiver after was the KO +2
  refill, not a dead button — #1739 supply rule). Zero pageerrors everywhere.
- Screenshots + `aa-play-log.json` + `hudcheck.mjs` in
  `/tmp/forge/scratch/b/20261224-171801/`.
- Harness plumbing noted, NOT filed as a player gap: ArenaArchery has no
  `exposeGame`/contractcheck entry (driven via `window.__archeryTest`).

## Next queued

- The phone-portrait HUD strip vs shell chrome collision (README Honest gaps,
  measured): one candidate PR — offset the strip below the chrome row at phone
  widths. The chrome row is app-level; check other titles share it first.
- Ladder: no halt / red-main / steer issues at the walk; heist nightly advisory
  red at merge time (non-blocking, per the merge log).
- Plumbing note for the next slot-b session: the canonical wrap branch
  `state/b-wrap` is squatted by the clean worktree
  `retrogames-forge-ssx-scout-b24` (yesterday's SSX wrap, PR #10655, merged);
  this session's wrap went out as `state/b-wrap-arena` instead. Pruning that
  clean worktree (safe per #3013 — it is clean and its branch is merged)
  would free the canonical name.

## What's playable now

- https://jalfern.com/retrogames/arena-archery — press N on the result screen
  (or tap N — NEXT ARENA) after a match: KNOCKBACK and THE NEST are now
  reachable, announced with a NEXT GROUND toast.

## Open questions

- None filed this session — slot b has no `waiting-jon` issues open.

DEPTH: lane=b work=#10928