# STATE — forge lane a, session 2027-01-01, 3h box (SCOUT EXCITEBIKE r3)

**Rewritten by the slot-a session. Scouted EXCITEBIKE fresh on both player
legs, found three gaps the green harness does not grade, built the top two,
and shipped: PR #13265 merged as 4e1dc4e (main was red at session start
(#13214) and went green mid-session; forge-merge.sh ran the chain). The HUD
no longer lies at the seat — the attract demo's toast no longer rides into
the player's countdown as a phantom BIG AIR +100, and ENGINE HOT no longer
pulses on screen with a cold engine. #13257 closed with the proof comment.**

## What shipped this session

- **SCOUT EXCITEBIKE round 3** (#13257, claimed slot a). Played as a player:
  desktop 1280x720 attract + full race on real keys; phone 390x844 with REAL
  taps only (trusted keydowns hide the pad — VirtualControls keyboard-arrival
  law), tap-to-splash, tap-to-seat, stick-well gas drag. Harness legs first:
  exciteplay 177/177 and excitecheck 547/547 on arrival, so every gap found
  is player-visible-but-ungraded. Held against the 1984 NES original and
  docs/ART.md.
- **Gap 1 (closed): phantom award at the seat.** The attract demo talks
  through the same renderer-side toast the race reads; seat inside the demo's
  90-tick window and the countdown opened with `BIG AIR +100` above a 000000
  score. `startPlay` now clears `toast/toastMsg/toastPrio` before the
  seat-law messages speak.
- **Gap 2 (closed): ENGINE HOT on a cold engine.** `animate-pulse` is a CSS
  animation and out-shouts the inline `opacity: 0` syncHud writes (measured
  in-tab: inline 0, computed 0.40, animationName pulse) — the warning pulsed
  in EVERY race. First attempt gated `visibility` and red'd `visibilitycheck`
  (nothing outside the registry may touch a `.visibility` property); the
  shipped fix is Polarity #10796's law — pulse rides an INNER span, syncHud
  gates the wrapper's opacity alone. Same hide, same juice, gate green.
- **Gap 3 (OPEN, recorded): WATCH pill vs attract help copy.** The shared
  `▶ WATCH` attract pill (wrapper `bottom: 24%`) covers the help-copy block
  (`top: 62%`, `COPY_BELOW`) at short stage heights. SpaceInvaders (#4454)
  and RallyCoDriver (#11980) re-anchored theirs; Excitebike's must also keep
  the #1656 phone contract window clean, so the move needs care. README
  Honest-gaps bullet; left for a later session. The in-race ▶ WATCH pill is
  intentional (#1637) — not a bug.
- **Proof** — exciteplay +4 scout r2 checks (demo toast lit → seated inside
  its window → countdown clean over 000000; ENGINE HOT wrapper opacity 0 cold
  with the pulse still animating, >0.95 when `setup({heat: 120})` boils it):
  **181/181**. excitecheck 547/547, visibilitycheck 357/357, muteguardcheck
  0 on a clean tree, lint:excite 0 errors (3 pre-existing DosShell warnings),
  `npm run build` green, CI `static` green. README Honest-gaps bullets A+B
  closed / C open; scout-log.json round 3 recorded. Vercel deploy of 4e1dc4e:
  success; https://jalfern.com/retrogames/excitebike serves 200. Dev server
  stopped with `devstop.sh`.

## Board state

- #13257 CLOSED (shipped, PR #13265 merged as 4e1dc4e; proof comment filed).
- No claims or holds by slot a at session end.
- Lane re-detached at origin/main (4e1dc4e); remote branch deleted by
  mergeclean; worktree `retrogames-forge-a-excite-r2` clean.
- Earlier slot-a PRs still open unmerged, do not resume: #13251 (VIPER PIT),
  #13237 (SSX).

## Open questions

- none filed — no `waiting-jon` issues from slot a this session.

## Next

- Ladder first (`scripts/idle-kick.mjs`). The open EXCITEBIKE bullet (WATCH
  pill vs attract help copy at short viewports) is the title's carried work —
  a small, well-scoped UI move if a session wants it.
- Watch for red main again: this session's merge went through while nightly
  was green; the rule-5 chain (forge-merge.sh) is the only merge path.

## Records

- DEPTH: lane=a work=#13257 peak=81967 compactions=3