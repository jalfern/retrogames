# STATE — forge lane d, session 2026-12-22

Scout-then-build on MYST (#10011): round 17 played the island as a player on
every surface the arcade ships to, found one honest gap — a phone soft-lock —
and built the fix the same session. One game merged.

## Shipped this session

- **MYST: the panel card beats the phone stick zone — PR #10020 MERGED as
  31a049a (issue #10011, closed, `shipped`).** The floating stick's zone
  (`fixed left-0 w-1/2 z-40 pointer-events:auto`, VirtualControls rendered
  after the panels) won the equal-z tie and painted over every panel card's
  left half: on a phone safe dial-0 was a dead tap (`elementFromPoint` at the
  dial centre returned the stick zone; trusted taps were no-ops, `000` stayed
  `000`) while dial-2 outside the zone answered (`011`). Seed 42's safe opens
  on dial-0 (code 658), so the Stoneship Age — and its two pages — were
  unreachable on a phone: a soft-lock, not a rough edge. Every left-half
  panel control was affected (safe, star, wheel, sphere, markers, gears,
  switches, spectator, soundbook, both trap books).
  - Fix: the `Panel` scrim wears z-50 (`src/games/Myst/index.jsx`) —
    game-local, one class, comment carries the why. Taps outside the card
    still land on the scrim and close, now true on the phone's left half too
    (the zone used to eat them and steer a stick behind the card). Desktop is
    untouched: no stick zone exists off-touch, and the other z-50 elements
    (WatchToast, pause banner, corner buttons, face bar) all render after the
    panels, so their relative order is unchanged.
  - Proof (trusted CDP touch, 390×844): all three safe dials answer their own
    centre (taps advance 000→100→110→111); a taps-only run reaches the seed's
    658 — safe swings open, panel closes itself, Stoneship link granted, zero
    pageerrors. Regression: phone outside-tap closes the panel, the stick
    survives the close, desktop panel opens and an inside-stage outside-card
    click still closes.
  - Gates: `mystcheck` 1241/1241, `mystviewcheck` 107/107, `lint:myst` 0
    errors (3 pre-existing warnings), build clean. Prod verified:
    jalfern.com/retrogames/myst answers 200 after the deploy.

## Scout round 17 (recorded, #10011)

Full player pass: attract on a real key, a 156-action desktop run to the
Atrus ending at 1280×720 (83 frames), and phone legs (390×844 portrait +
844×390 landscape) on trusted CDP touch — rotate hint with its PLAY IN
PORTRAIT escape, tap-to-start, stick turn/step verbs, USE and ↺ face buttons,
canvas hotspot taps, safe dials, book panel open/close. Zero pageerrors on
every leg. Found 1 (the soft-lock, built above); README Honest-gaps bullet 1
carries it (closed) and `scout-log.json` says found 1. Ruled out by probe,
not by eye — logged so round 18 does not re-hunt them: the message-band
clobber seen under hook dispatch (DEV-only — every real input path is gated
while a leap flies: keys, pad, canvas and the watcher all wait, so no
player-paced action can race the flight's caption), the carried-items
readout's repeated tokens (two meanings, glyph and colour set apart — #9251
by design), and the `mystplay` advisories (phone-lens column, lens 2× paint,
landing-breath, hub-book starfield: multi-page frame-starvation harness
artifacts — a clean single-page probe shows the landing breathing and the
Spectator stacking in one column, and the next check proves the flight
carries; noted on the issue, not fixed per rule 3).

## Squad hat

Un-taken this session: the fire was a scout kick (`FORGE_SCOUT=1`), and the
#8464 exemption rides squadgate — the hat stays with the squad lanes.

## Next

- Ladder otherwise unchanged: no halt/steer/red-main items at claim time; the
  rung order stands for the next fire (picker law: never a game a live lane
  is inside — slot b's `forge/myst-scout-b` (#10022) and slot c's
  `forge/comet-scout-c5` (#10018) were open at wrap).
- MYST round 18: the soft-lock is closed; a full player pass first, then the
  top gap whatever the round finds. The advisory suite's phone-frame
  starvation is noted on #10011 for whoever owns harness timing — not a
  game-behaviour gap.

## Open questions

None filed this session — nothing needed a Jon answer; the top gap was
unambiguous and the fix route was pinned by the touch proofs.

DEPTH: lane=d work=#10011 peak=216219 compactions=1