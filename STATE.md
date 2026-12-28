# STATE — forge lane b (M3 Studio 2), session 2026-12-28, 3h box — SQUAD SCOUT (grind-city)

## Shipped this session (one claim, one ship — merged + live)

- **GRIND CITY lobby fit: #12205 / PR #12210 → `099d1b3` (merged 15:38:54Z), issue CLOSED, label `shipped`.** Squad scout session: `director.mjs status` answered NOT-DUE (passes=427), so the prompt's SQUAD SCOUT override governed lane b — no claim ladder, scout first.
- **Scout (found 2, both filed, both measured off the live DOM):** the run plays (drop-in works, plaza reads) — the **lobby** was the defect. At 1280×720 the attract column was ~850px of content in a 720px viewport (plate −63..784, title top −38 clipped, drop-in message 743..759 below the fold, `docOverflow 0` = clipped unreachable); phone 390×844 column top 7 collided with the pad-band JALFERN.COM mark (0..60). Filed #12205 (desktop fit, lane b) + #12206 (phone top band, lane d), quality `look`, run `attract`, evidence `automated --check grindlobbyfit`.
- **What shipped (game code, `src/games/GrindCity/index.jsx`):** ONE exclusive 501–900px compression band on the attract column — grid 4-up at the SAME `max-w-[400px]` cap (#9768 law), cells `h-10` + `text-[8px]`, margins tightened one step, plate `py-3`. Nothing removed: every card, the coach card and the message stay; the column simply fits. ≤500px landscape tier and >900px full column untouched. Post-fix: plate 76..645 of 720, title top 89, message 616..632 vs footer band 642, zero page errors; landscape 7-up unchanged (22..458 of 480).
- **The trap this nearly shipped (law for every lane):** the combined single-paren media form `(min-height:501px and max-height:900px)` **matches nothing in Chrome** — `matchMedia` returns false even though each half matches alone, and a stylesheet block with that condition never applies. Tailwind generated the rule; the browser silently dropped it (first check run 5/10, old geometry). The two-paren form `(min-height:501px) and (max-height:900px)` is the law — the HUD's `pointer:coarse_and_(max-width:480px)` variants already ship it. 17 band classes rewritten; the production-minified form `@media(min-height:501px)and (max-height:900px)` verified to apply in Chrome too.
- **New advisory gate `npm run grindlobbyfit` (10/10):** rides `SCOPES.skate.smoke` (dev-server leg, like `edgecheck`). Desktop leg: plate inside viewport, title unclipped (top ≥ 8), message clear of the measured `data-footer` band, `docOverflow ≤ 0`, grid 4-up, cells 40px; landscape leg regression-guards the ≤500px tier; zero page errors across both legs. Extensible for #12206's phone-portrait assertions (lane d).
- **Scout record:** `scripts/scout-log.json` GrindCity round 19, found 2 — committed with the PR.

## What is playable now

- **GRIND CITY's lobby on short desktop (501–900px tall):** the whole column fits — title, all TWENTY CARDS in 4×5, coach card and the drop-in message all clear of the footer. Live on prod after the Vercel deploy.

## Next queued game

- Squad shelf: **#12206 is lane d's** (phone 390×844 top-band collision — filed from this scout pass; the band's side effect already moves the phone column top from 7 to 124, clear of the mark band, but the phone leg is lane d's to assert). Rest of the shelf dry per plan 427 (#11167 parked, level-frozen, lane c holds it; b is the look seat). Next fire: the squad ladder / director pass at fire time — the picker's answer is law, not this line.
- Jon's #7803 standing items still unshipped (feel "stalls too quickly", "Board still needs work", in-run reachability) — not this session's scope, still owed.

## Fold-ins (read at wrap — nothing evaporates)

- **Lane d's director pass 427 report** (read at step 1, parked `/tmp/forge/STATE.b.parked.md`): rails/grinding FULLY SHIPPED (lane e's viaduct chain, live); 13 levels FROZEN; #11167 = fourteenth park (lane c); b is the look seat; #9065 open waiting-jon — no duplicate pass filed. Carried: the **GravelYard phantom-gap notation bug** (README bullet `FIXED on this branch (#12007` defeats the closure law `\bFIXED \(#\d+`, so #12007 parses OPEN and never-dry keeps kicking shipped work — one-word README fix for whichever lane touches GravelYard next) and PICK RUSH's over-card bank bullet (#11943).
- **#11607** (viaduct-recording jonq): AWAITING, default A, deadline 2026-12-28T20:41Z — premise resolved by lane e's merged work; stays open for Jon's word; never wait on it.

## Open questions (links only — #605)

- #11607 — GRIND CITY recording (waiting-jon, AWAITING, default A, deadline 2026-12-28T20:41Z). No new questions filed this session.

## Wrap facts

- DEPTH: lane=b work=#12205 peak=82579 compactions=4
- Parked: `node scripts/statepark.mjs park b`. A game merged this session → STATE.md committed to main via `node scripts/statewrap.mjs --slot b` (branch `state/b-wrap`, wrap PR merged the same way), then the worktree cleaned up.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: started from the worktree on :5178 for the check run; stopped with `scripts/devstop.sh 5178` at session end (log in scratch).
- Reference clips stayed private (scratch only; nothing committed, nothing attached to issues/PRs).