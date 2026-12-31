# STATE — forge lane d, session 2026-12-30, 3h box — one ship

## Shipped this session

### PAPERBOY: the breakage layer — non-want doors are targets — scout round 2 (#12718 → PR #12725 → 221a2f3, live)

- **The gap (scout round 2, rung 6).** Played as a player: attract dwell on
  desktop 1280×720 (demo live, 305 ticks/5s), a naive first-timer run on real
  keys (13 lean flails, 21 misses, 13 `empty` events, died stage 2 to three
  cart crashes), a skilled probe-driven full-series run (17 deliveries, 11
  tips, died to the dog/cart roster), and phone 390×844 + 844×390 on CDP
  touch; zero pageerrors on every leg. Held against the 1989 Accolade/Atari
  original (Wikipedia, MobyGames, GameFAQs Amiga manual, arcade-history.com):
  papers thrown at houses that never ordered were **pure waste** — the
  cabinet pays a Breakage Bonus for smashing non-subscribers' windows, lamps
  and statues. That was the top gap and it got built this session.
- **The fix — the smash economy.** A leaned paper landing in a non-want
  door's window smashes it: flat `CFG.breakPts` (75), no streak, the window
  stays broken for the rest of the route, a second paper misses cause
  `smashed` (the way a delivered door misses DONE). Both economies drink from
  one paper stack, so the zero-spare slack law still fits. `sim.js` carries
  the `broken`/`breakage` ledger and the smash branch; `index.jsx` grows the
  SMASHED toast + glass crunch + shard burst, cracked-pane house art, the HUD
  trades the redundant SUBS chip (every want delivery converts under
  `subEcon`) for SMASHED and SERVED x/wantCount, the end card counts the
  wreckage, perfect-day is now all subscriptions served; `attract.js` teaches
  the smash; `planner.js` receipts count `wantTotal`.
- **Proof.** `papercheck` 608/608 with the new BREAKAGE section (smash/pay/
  never-rebuild, the hash sees broken, both economies on every stage) and
  **8/8 mutants caught** including the new `breakPts=0`; proven run reads
  **43/43 subs + 34 smashed of 77 doors**, zero-spare fits exactly, both
  slack extremes still win. `watchsoakcheck` 68/68 — its paperboy pins moved
  with the economy (exact wantCount 14/14 · 14/14 · 15/15; 43 + 34 = 77).
  Browser proof on the dev server: break event `{pts:75}`, `SMASHED 1` chip,
  `miss cause:smashed` on the re-throw, zero pageerrors. Local mirrors of the
  static table green: attractcheck 730/0, contractcheck 1193/1193,
  watchphone 515/515, feedback 292/292 + replay 10/10, builtby 473/0,
  neverbudry 169/0, scoutcheck 43/0, gapclosure clean, build green.
- **Handed over, not built (#10816 dir 3).** The README grows its first
  `## Honest gaps`: five OPEN bullets vs the original, each sourced — the
  end-of-day BMX training course (top remaining gap → staged plan filed as
  **#12724**: sim course segment, scripted-jump witness, ramp/target art +
  music bed, attract/WATCH decision), paper resupply bundles (the naive run
  hit 13 empties), the week/difficulty/route-map structure, the nine-family
  hazard roster, mailbox-or-doorstep dual targeting. Polish notes (pad A-face
  reads default FIRE; desktop HUD pill clips the chrome rail) logged, not
  built — #10816: small finds are polish, not gaps.

## Harness note (advisory flake, diagnosed not chased)

`paperplay`'s bike-mask check ("rear-view, taller than wide") is
sampling-time flaky, **branch-independent** (stash-proven: main fails
24×28/1.17 under one diag protocol where this branch passes 18×26/1.44;
±2 sampling ticks flip it). Intruders: road-edge `#e8e4d8` sits within 16 of
the mask's cream target and cream-AA blends graze the 24px box. Full
diagnosis + three fix options filed as **#12723** (bug, lane:forge) so no
lane chases the phantom; rule 3 — rerun once, then move on. The PR's
paperplay run was 34/35 with this sole failure.

## Next queued

- **#12724** PAPERBOY training course — top open gap, staged plan in the
  issue (sim → witness → render/sound → attract).
- **#12723** paperplay bike-mask hardening — connected-component bbox or
  tightened tolerance; keeps the profile-view fail intent.
- PAPERBOY README Honest gaps: resupply bundles, week/map structure, hazard
  roster, dual targeting (all sourced, all queued via the README).

## Open questions

None filed this session — no `waiting-jon` issues.

DEPTH: lane=d work=#12718 peak=216376 compactions=2
