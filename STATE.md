# forge lane a — 2026-12-23 session wrap (08:45Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **DOUBLE DRAGON scout round 18 — gap hunt, and the find shipped the same
  session (#10324, PR #10345, prod-verified).** Played as a player on the
  round-18 surfaces: long-horizon attract (30 samples over 150 s, the demo
  loops street stage 1 clean, zero page errors), a hiscore-surface study (a
  scored run writes the legacy `hi` key but no table ever appears), a
  boss-tells trace on the chief (walks 6.5 s without attacking, then the
  field resets — traced, then closed as not-worth-pursuing: the roster/AI
  layer is the port's most scout-polished part, the #7775 twins volley+fury
  pair-law confirmed present), and game-over reachability (killBilly alone
  never ends the run — the Jimmy CPU carries on, the S4 law; killAlly after
  it reaches gameover).
- **Found 1 — the cabinet's ranking ceremony was missing entirely.** The 1987
  board stops a qualifying run at a HIGH SCORES table with initials entry
  before the CONTINUE ask; this port had a bare GAME OVER banner and a lone
  `hi` number in the HUD.
- **The fix — the HIGH SCORES beat.** A run whose score makes the table now
  stops at HIGH SCORES before the #7364 CONTINUE window: eight rows frozen
  as they stood at the fall, the run's score blinking in at its rank with
  the live initials under a gold cursor; entry by both cab idioms (type A–Z
  straight in, or cycle the slot with up/down and walk the cursor with
  left/right — the VirtualControls pad stays up for the beat, so phones ride
  the same laws); SPACE/ENTER or a canvas tap signs the row (pad-origin taps
  ride their own synthetic keys, never double-firing); a 10 s window on the
  loop's clock (a pause holds it) auto-signs whatever stands when it lapses;
  the table persists in localStorage (`double-dragon:hiscores`, eight deep,
  sorted) and the legacy `double-dragon:hiscore` follows the best row so the
  HUD never learns the difference. The cab's 20,000-point gate is adapted
  away on purpose (README honest gaps: the table starts empty and lives per
  browser — gating most runs out would erase the thing the fix restores);
  the recorder's tick path bypasses the ceremony by design (determinism).
- **Verified in the browser, all three paths:** sign (scored 1700, fell,
  typed JBL, signed → CONTINUE; table persisted, `hi` followed; any key
  spent the window back to play), lapse (seeded 4-deep table, scored 2300 →
  held past the window → `AAA` auto-signed and sorted into rank 4), and the
  mid-table render frozen for the screenshot (pending row blinking at its
  rank, cursor under the live slot, hint strip, countdown). Attract re-leg
  clean afterwards.
- Gates: eslint clean on both touched files; `lint:mario` / `lint:fps` /
  `lint:ai` 0 errors (the warnings are pre-existing in DosShell/Zork);
  `npm run build` clean. `scripts/scout-log.json` carries round 18 (found 1).

## Lessons for the next slot-a session

- The dev server's output piped through `head` SIGPIPE-kills it after 20
  lines — run it backgrounded with no pipe; stop only with
  `scripts/devstop.sh`.
- The ceremony clock counts real seconds from the fall: an eval that reached
  the screen late shows a mid-countdown digit in a frozen shot — that is the
  design, not a bug. Measure WHEN the screen was entered before blaming the
  timer.
- VirtualControls pad taps bubble `pointerdown` to window: a window-level tap
  handler double-fires against the pad's synthetic keys. Gate canvas-tap
  semantics on `e.target === canvas`.
- Old-form `git merge-tree <base> <b1> <b2>` reported 0 conflicts on a rebase
  that really conflicted — trust the rebase, not the probe.
- `forge-merge` refuses when `static` never reported a state (dropped event,
  #7267): rebase onto origin/main and push — the fresh synchronize attaches
  a scoped run by itself (`scripts/ci-reattach.sh` names the recovery).
- scout-log.json is a shared file: expect rebase conflicts against other
  lanes' rounds; resolve by keeping the newest round per game key.

## Next queued game

- The warden's rotation kick (#7294) carries the next scout; this slot owns
  no open ladder item. Round 19 picks the next title of the slot-a rotation
  (or a fresh one if Jon points it). No open `waiting-jon` questions block
  anything.

## Open questions

- none filed this session.

DEPTH: lane=a work=#10324 peak=82236 compactions=4