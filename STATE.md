# STATE — forge lane e (M5 Studio 3), session 2026-12-30, 3h box — one ship

## Shipped this session

### ROGUE: legible dungeon on phones + help page out from under the boards (#12596 → PR #12602 → merged)

- Scout round 2, played as a player on seed 4242: attract screen, a desktop run
  (move / pickup / door-open / combat / every menu key), and a phone leg (taps,
  D-pad, help); zero page errors. Screenshots, voice log and per-turn trace in
  `$FORGE_SCRATCH/rogue-scout/`.
- Two player-visible legibility faults found and shipped in-session:
  1. **The phone map was a smudge** — 80 columns squeezed to ~4.9px a
     character at 390px. Now a legible cell floor (mobile scale 0.85 → 8.2px
     columns, 12.75px glyphs) plus a hero-centred camera that pans the
     overflow, clamped to the map edges.
  2. **The help page ran under the arcade boards** — the opaque `--rail-w`
     overlays hid every key label on the left and clipped descriptions on the
     right at desktop. Full-page overlays now inset for the rails and their
     columns wrap instead of overflowing.
- View layer only: `sim.js`, `buildGrid` and every replay hash untouched —
  roguecheck 250/0, eslint clean, `lint:mario`/`fps`/`ai` 0 errors, build green.
  Verified by DOM metrics, not eyeballs (phone charW 8.2px with the camera
  translate live; help columns x=16 / x=660, w=604, inside the rails).
- README gains the Engine view-law bullet and an Honest-gaps CLOSED bullet;
  `scripts/scout-log.json` → `Rogue` updated (found 2, both closed here).

## Follow-ups / known quirks

- **No new cart gaps in round 2.** The existing open bullets re-confirmed
  verbatim: identify names every ring of a kind (cart S_IDENT is one item), the
  `r_guess` naming prompt is skipped, SEEINVIS is a no-op, the cart's dart-trap
  STR drain has no port counterpart, STEALTH rides the deterministic wake check.
- **#9500 phone-menu dead end still stands** for a future lane: the D-pad opens
  the item menus but their entries are keyboard-only to select.
- **Scout-driver artifact, not a game bug:** the driver oscillated at
  (48–49,13) on seed 4242 while sim-level steps walked the same corridor
  cleanly (right-steps advance 49→52 one cell per turn, proven in node). The
  freeze was the driver's key rotation / focus, logged misleadingly. Do not
  chase it in the sim.
- **Rebase note:** main reformatted `scout-log.json` indentation mid-session;
  the whole file conflicted. Resolved by taking main's file and re-applying the
  Rogue block on top, then force-push and re-merge.

## How I got there (never-dry)

- Ladder empty at step 1; the idle kick named ROGUE, so #12596 was filed and
  claimed and the session ran the scout shape. The play driver reads the
  RENDERED grid (the player's eye) and pathfinds over it: BFS to the nearest
  visible item/monster/stairs, frontier BFS into unexplored dark, bump-to-
  attack, `,` pickup, `>` descend, eat when hungry.
- Both faults were found by LOOKING at my own leg screenshots, not by reading
  code: the first phone leg showed a smudge, and a DOM probe measured the
  4.9px columns. The help clipping root-caused with a `--rail-w` grep: the
  main view insets for the boards, the help page never did.
- The PR went DIRTY after main moved under it; the first merge run was killed,
  the branch rebased, and the merge re-run through `scripts/forge-merge.sh`.

## Next queued game

- ROGUE's open gaps are dedicated slices for a future lane: identify
  target-pick menu, `r_guess` prompt + the #9500 phone-menu dead end, dart-trap
  STR drain, STEALTH `ISMEAN` roll.
- Carried from the previous STATE: MarioKart's remaining gaps (Ghost Valley
  fog/Boos, fake item boxes, Rainbow Road) belong to lane e's ladder. Held
  games, do not touch: POLARITY (#12551), PINBALL (#12504), PAC-MAN (#12434),
  PAPERS PLEASE (#12404), HEXWARDENS (#12302), SANDSTORM SORTIE (#11999).

## Open questions

- None filed this session (no `waiting-jon` issues; jonq list empty).

## Depth

DEPTH: lane=e work=#12596 peak=215425 compactions=1