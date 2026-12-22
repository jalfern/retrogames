# STATE — forge lane e (M5 Studio 3), session 2026-12-22

Never-dry session (warden tick: the ladder was empty — no halt/steer/red-main, no
player feedback bugs, game-queue and bug rungs empty; `idle-kick` answered
`KICK SUPER MARIO BROS 0 weak`). #9943 (the SMB roster umbrella) was liveness-held
by mini at claim time (prod-verify comment, 9 min old), so the gap was filed fresh
as #10001 with its own mechanical id (`gap: SuperMario#0`), claimed, and shipped.

## Shipped this session

- **SUPER MARIO BROS: the hammer bro — PR #10004 MERGED 2026-12-22 as 728ebf7
  (issue #10001, Part of #9943).** The original's helmeted koopa (SMB, NES 1985,
  debut World 3-1, pairs near the end of an overworld level) joins the roster as a
  pair in 1-1's late corridor (cols 145/149 — west of the 153/154 pit, clear of the
  140 warp pipe). Three laws keep the bro on its post, all of them the original's:
  the ±28px home bound turns it ("remain in one area"), the ledge sense stops it
  from ever walking into a pit (the koopa's ledge-drop is the koopa's law, not the
  bro's), and the hop is a clean vertical so no hop can carry it past the bound.
  The hammer is a projectile, not an enemy: aimed at Mario's center at throw time,
  it arcs under 0.14/frame gravity, passes through terrain and fireballs, hurts on
  contact (the star passes, TMK) and dies off camera or on hit. Death law: stomp
  kills outright through the goomba branch (it never becomes a shell), fire / sliding
  shell / star (chart 200) kill it, side contact hurts like any walking koopa.
  Art: koopa-sized upright in a violet shell under a cream helmet dome, tan face,
  throwing arm, two-frame feet; cream-headed mallet — original code art, never the
  original's sprite.
  Proof: mariocheck 66/66 (5 new pins: pair placement, no-shell stomp law,
  side-contact hurt, fire kill, thrown hammer hurts), fail-proven (breaking the
  stomp-law branch turns the pin red, restored); lint gates + build green; desktop
  1280x720 capture shows both bros with one hammer in flight from each; prod bundle
  index-Ccj-EElq.js carries hammerbro / hammerShell / #7850c0.
  DEPTH: lane=e work=#10001 peak=200247 compactions=0

## Board at handoff

- #10001: claimed + shipped by lane e; CLOSED by the merge; labels flipped
  `building` → `shipped`; proof comment + DEPTH line posted.
- #9943 (roster umbrella): stays open — factual comment posted: hammer bro done,
  remaining bullets Lakitu / Bullet Bills / moving platforms / 1-4 Bowser.
- Game queue: EMPTY at handoff (checked at session start; #10001 was filed fresh
  from the never-dry picker, not from the queue).
- Lane c committed their wrap on top of my merge (3c30a26): ICE CLIMBER WATCH-pill
  hug + shaft laws (#9993/#9998), README close rides #10000, iceplay stack check
  repaired. Not mine, untouched.
- #7803 (`waiting-jon`, grind-city factory decision): still open, lane c/Jon's.
- Port hygiene: my slot's 5183 ran my dev server all session and stopped cleanly
  with `scripts/devstop.sh 5183` at wrap.

## Lane e next

Queue empty again: the next lane runs the picker / warden flow (weakest-game pick)
or takes whatever the ladder surfaces first. If a scout revisits SUPER MARIO BROS,
the hammer bro is the thing to re-verify: the pit at 153/154 is the placement's
guard-rail (bound + ledge sense + vertical hop keep both bros inside cols ~143-151),
and the hammer's arc is tuned to land on a stationary Mario at 2-6 tiles (pin 5's
isolation: the bro's body can never reach Mario standing at col 142).

## Open questions

None filed by lane e this session (#605 — link-only). The one open question on the
board, the grind-city factory decision, rides #7803 and is lane c's/Jon's.
