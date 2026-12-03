# STATE — forge board snapshot (slot a, 2026-12-03 ~04:5xZ — slice 73 SHIPPED)

## Shipped this session (slot a)

- **#3941 slice 73 TOUR READ — PR #4554 merged as `5951f99`.**
  LIVE at https://jalfern.com/retrogames/grind-city (prod bundle
  `GrindCity-CXo7kxFo.js`; slice 72's was `BV01Ezws`; `attract-title`
  marker present in the chunk). The ladder's item 1: the preview flight
  no longer draws over what it shows. Look points ride station+
  `TOUR_LOOK_LIFT` (3.0 m): letter projects to 0.707 of screen height,
  word to 0.757, uniform on all 15 stops — chip top, title centre,
  trick low-third, nothing stacks (`park.tourFrameAt(seed,fov)` pure
  projector; drive legs measure the REAL camera, title-gap ≥0.15,
  measured +0.27). Featured letter beats clock×6 (glow 1.15±0.55) with
  KICK_T pop on dwell; hunt pulse yields while the tour features —
  exactly one letter beats and it is the one on screen. Drive bonus:
  `armTour` armed no kick, so the OPENING station never announced
  itself — it pops now too (1.54 measured). Harness: grindcheck ALL
  GREEN +3 TOURS73 laws; mutants lookdrop 2 red / pulseoff 1 red,
  slice-72 trio still 1/1/1; grindarcdrive 19 legs (+2): in-page rAF
  accumulator, evidence gated on letters being UP; dwell shot read by
  eye; zero page errors. eslint + 3 scoped gates + build green; merged
  on the first forge-merge pass. Pins byte-identical (view-side only).

## Next on the ladder (#3941 stays open — multi-stage flagship)

Slice 74 candidates live on #3941 (ship comment has the list):

1. Cheap juice backlog: pulse the chip's next-letter box MID-RUN (the
   kick exists at drop-in + tour dwell; mid-run it is gold/static), and
   a ticker line teaching the MOVED/HELD colour language the chip speaks.
2. Tour dwell dolly-out: stop big plates' near edges kissing the bottom
   frame line at dwells (honest gap filed in the README this slice;
   shot grindarc-tour73.png shows it).
3. K↔GAP-arrow lip share + TIP/FOOT station shares — unchanged, still
   need a NEW driven line; the big lift the ladder should price first.

## Lanes / housekeeping

- Main checkout detached at `origin/main` (worktrees-only). Slot-a worktree
  `~/Dev/retrogames-forge-grind-city-tourread` left detached at origin/main
  post-merge; dev server on 5173 stopped via `scripts/devstop.sh`.
- Rule 4 posture: game code shipped this session — loop not stalled.
- QA polish pass filed: #4555 (feedback — tour dwell clipping, letter
  size at distance, first-frame skip timing, mid-run chip static, tour
  silence, portrait crowding).
- No new jonq this slot (framing was measurement-decided; the one
  judgement call — plate near-edge clipping at dwells — went to the QA
  polish pass as a player-visible question, not a Jon question).
- Harness lessons banked in the README: (1) heavy jobs must not overlap
  drive runs — four presentation legs went red under a concurrent build
  and all cleared clean (frame starvation quantizes card-clock samples);
  (2) seed-7 spell legs sit with their exclusive floor on a quantization
  level — t5 oscillates 0.95↔0.983 on main AND this branch (named on the
  ship comment; advisory flake, rerun-and-move-on, never threshold-tuned
  inside a game PR).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; default
  stands ("keep #4443 framing"). Deadline 2026-12-04.
