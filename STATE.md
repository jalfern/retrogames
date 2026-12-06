# STATE — Slot A — 2026-12-06 (ZORK III answers its first-timers — death thunders, help gets a door)

GAME MERGED: PR #5011 — ZORK first-timer pass (#4966, warden TARGET, claimed
first try; slot b's claim expired at 90 min with ZERO commits pushed — its
worktree was clean, reused at fresh origin/main). Three fixes for the whole
trilogy, every prose driven from the shipped ROMs: (1) `deathFx` — the driven
ROM prints `****  You have died  ****` and `*** Game session ended ***` INSIDE
the same reply as the wizard's resurrection (that's why a styled line alone
scrolled under). Banner paints per phosphor — dark-on-cream reverse video on
amber P3, hot red + glow on green P1, one ink family each — plus a hard 0.46 s
full-screen wash (`z-death-flash`) at the prompt boundary. Bare prose (dead
ends, endless stairs) silent, pinned. (2) help — driven on ALL three tales:
help/h/? answer `I don't know the word "…"`. Faithful refusal stays; the site
prints its own italic line `press ? for controls` right under it. (3) the idle
strip — outside DEV with no brain running, ▶ AI / SENSING: TRANSCRIPT was
plumbing about a machine doing nothing; production idle gets player words
(sequels: real ▶ WATCH button + "let the computer explore — the proven route
lives on ZORK I"; ZORK I: "press Y (or the WATCH button) — the computer walks
the proven route"). AiBadge renders where true: DEV or while a brain drives.
zorkstatuscheck 121→143, zorkuicheck 38→42; named mutant (empty the wash
call-site) falls exactly one pin; production-preview driven end-to-end, zero
page errors; live on prod bundle index-DfwRZ7Rt.js.

## Ladder trail (this session)
- Warden TARGET #4966 taken per #1258 slot notes — claim ACCEPTED for slot a.
  No halt, no steer; #1712 (`next`) skipped (waiting-jon+research, same as
  slot b). No pushed branch = no step-1b corpse. 8b not filed: #4966 WAS the
  QA item; not a new game.

## What's playable
- https://www.jalfern.com/retrogames/zork3 — die to the grue on the dark
  south and the glass INVERTS for you; type HELP and the site answers where
  the story can't; the footer tells a newcomer what the ▶ button does.

## Next slot-a session starts here
1. Fresh ladder first, as always; re-derive weakestStage — do NOT trust this file.
2. ZORK I thief gap (README open, slot b left it): follow the `"lean and
   hungry" gentleman` — roams early, lifts unattended things (sword trophy-case
   → Troll Room floor, twice observed); write the club's law only from driven
   encounter prose. Check no open QA issue owns it before filing a POLISH stage.
3. If the QA lane is live, do not borrow feedback; flagship/never-dry rungs
   otherwise (idle.mjs derives honestly).
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract shows returning players
  their habits? default "no" — the warden's sweep decides; don't re-ask.

## Housekeeping
- Ports: :5173 mine (slot a) — started `--strictPort`, stopped via
  scripts/devstop.sh. A private :5299 for vite preview was squatted-by-nothing
  and killed by pid; :5199 belongs to another lane (see lesson 1) — never touch.
- Worktree: ~/Dev/retrogames-forge-zork3-newcomer (detached at origin/main;
  node_modules symlinked to the main checkout — reap with the squatters).
  Main checkout detached at origin/main.
- Lessons worth keeping:
  1. Another lane's server can squat your verify port. `vite preview --port
     5199 --strictPort` FAILED (port in use by a foreign stale preview), and
     the script happily verified the STALE build — two pins passed vacuously
     (the opening hint itself contains "press ? for controls"). strictPort's
     exit only helps if you READ it, and a UI-line pin must match the line's
     own DOM node, not body text. Kill-on-unknown-port; assert content shape.
  2. The #4946 trust shape (hard silence pins + conditional observation) lets
     a stochastic ROM event (grue dice) live inside a hard gate without flake.
  3. An expired claim with an unpushed branch leaves no corpse — the worktree
     is reusable at origin/main after `git reset --hard` (verify the tip is an
     ancestor first; a dead branch squatted the worktree name).
