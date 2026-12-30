// grindbaseline-streams — #7780 (SQUADS 2/5): the baseline runs' pad
// streams, recorded ONCE and frozen as text. Provenance: each stream is the
// game's own driving brain at seed 7, stepped headless in Node against the
// shipped sim.js (planner bot makeBot(v) + botPad for v0/v4/v5/v10/v12/v13, the
// search bot makeSearchBot + searchPad for v3), one 6-bit char per tick
// (bit 1=left 2=right 4=up 8=down 16=a 32=b, base64 alphabet). The replays
// are open-loop: the same text feeds the same sim on any commit, so a run is
// reproducible everywhere — and where a commit changed the route under the
// same pads, the --flags route-changed mark is the honest report, not a bug.
// #8694 (2026-12-18) — every stream re-measured against the main sim after
// the #8322 stall-speed build moved the routes: v0/v4/v10/v12 RE-RECORDED
// (the same brains, frozen at their current win lines; the open-loop replay
// of each frozen text reproduces its recorded drive tick-for-tick), and
// v3/v5/man/carry verified UNCHANGED — their claimed windows still hold on
// the shipped sim, and the numbers below are the measured ones.
// #8520 merge (2026-12-18): this branch's sim is the MOMENTUM sim, and v12
// and v0h below are recordings against IT — v12 re-cut for the folded dare
// economy, v0h the hill run the #8520 slice names (the judge's run). The
// #8694 v0/v4/v10 re-recordings above measured against the MAIN sim: under
// the momentum sim they carry the honest route-changed mark until #8694's
// post-merge re-recording lands (its standing rung on this branch).
// #8832 (2026-12-18) — v5 RE-RECORDED: the frozen spot route's kickoff hop
// now rotates flip=2 on the district-merged sim (b8bc1de, 663f26e/a939cde),
// failing the flat law (grind===0 && flip===0) — the #8694 "v5 UNCHANGED"
// line above is superseded for v5. New route: makeBot(11)'s flat cruise,
// re-measured headless against the shipped sim at seed 7 with the browser
// DRIVE's exact sampling: ollie 245, gap trick 303, manual 304-319, then a
// pure west ground ride 340-700 (measured over 0..700: grind=0 flip=0,
// air=6, slope=20, maxSpeed 9.27; the open-loop replay of the frozen text
// reproduces the recorded drive tick-for-tick, 0 hash mismatches). The
// east/east2/east3/lot siblings ride the same 760 ticks — no events after
// 340, so their measured tails stay clean.
// #9114 (2026-12-19) — v4 RE-RECORDED: the rail evidence run went stale. The
//       #8694 v4 pads dead-stopped at the current sim — 0 grind ticks, the rider
//       frozen at 0.0 m/s through the designed grind window then crawling (a
//       physics merge moved the route under the frozen open-loop pads; the
//       recorder's documented caveat). grindcheck was already ALL GREEN — the
//       catch/latch machinery never broke; only the recorded RUN was. The fix
//       re-derives v4 the #8694/#8832 way: makeBot(4) (the planner RAIL loop)
//       stepped headless against the shipped sim at seed 7, the fresh drive
//       frozen as text. The open-loop replay of the new text reproduces the
//       recorded drive tick-for-tick (0 hash mismatches over 1400 ticks); the
//       plaza rail grind is measured back — pop-on air 1097-1141, grind
//       1142-1295 (154 ticks, feeble v 2.20 along the diagonal rail from the
//       (−9,−1) pop zone), pop-off + landing 1296-1321.
// #9233 (2026-12-20) — v3 RE-RECORDED: the flip evidence run bailed. The
//       frozen pads crest-rolled K1 at tick 237 and landed the committed
//       flip mid-rotation (255°) on the trench's south wall at (3.62, 9.55)
//       — 2.45 m short of GAP_LAND — "BAILED — landed it short", tumble
//       273-341. The root is the recorded drift itself — the freeze
//       predates the current sim's law (the recorded window air 265-325 /
//       flip 306-325 predates it; #9122 bisected the win line's death to
//       the #8520 momentum fold and logged this flip bail as the same
//       route drift landing on another air): under the folded sim the
//       frozen pads crest-roll K1 at 237 and the drop-away launch reads
//       the south face (lastSlope -1.457 → the 0.4 floor), so the
//       committed flip lands mid-rotation on the wall — the text's B@305
//       flip press now falls inside the tumble. The sim's laws never
//       broke: the fresh drive carries (ollie 244, Kickflip 285, Gap 500
//       at 302, zero bails), so only the recorded RUN was stale — the
//       recorder's documented caveat, the #9114 shape exactly. The fix re-derives v3
//       the #8694/#8832/#9114 way: makeSearchBot + searchPad stepped
//       headless against the shipped sim at seed 7, the fresh drive frozen
//       as text. The open-loop replay of the new text reproduces the
//       recorded drive tick-for-tick (0 hash mismatches over 700); the
//       sweep leaves every other stream byte-identical. grindcheck's
//       #9233 row pins the carry.
// #9234 (2026-12-20) — the roster recording measured STALE, the keeper's ride
//       re-derived: the carry stream's recorded Linker carry is dead on the
//       shipped sim (no manual words — the route moved under the frozen pads;
//       the replay now rides a trick line that banks at 9495, measured). The
//       slice's own clause (#8764's, via #8522 item 1) rides the re-derived
//       stream: keep = the carry route's first 286 ticks VERBATIM (the trick
//       build — Big Air + Revert at 245, the chain living at 2 links / 269
//       pts) + the measured bail tail (the B hold @286 — the gap's landing
//       reads short, "BAILED — landed it short", the chain living at the bail)
//       + a neutral 173-tick ride-out (tumble 286-414, resume @415).
// #9258 (2026-12-20) — v0 RE-RECORDED: the win line's word went missing.
//       The #8694 freeze had drifted under the #9122 bank re-cut and the
//       #9233 flip re-cut — the same pads now trace a different route:
//       S@14/K@291/E@539, A missed by 17.92 m and T by 11.66 m (the line
//       stays at x >= -19.7 while the TIP's A/T stations are the pipe
//       floor (-35,-3.8) and the pipe-exit rail (-27,-2.7)), and with the
//       word incomplete the LETTER_SATISFIED gate never opened — no win,
//       score 8310 against the witness's 19530 (#9122's own note: "the
//       line's win (done@1046) is unreachable on the drifted route by
//       construction"). The live sim's laws never broke: the planner drive
//       (makeBot(0), seed 7) still stamps the whole word on the carried
//       line — S@14/K@303/A@867/T@915/E@1023, all five inside the bank
//       gate (closest 0.51/0.27/0.99/0.03/1.49), win at 1023, score
//       19530, maxSpeed 9.65 — so only the recorded RUN was stale (the
//       recorder's documented caveat, the #9114/#9233 shape exactly). The
//       fix re-derives v0 the #8694/#8832/#9114 way: makeBot(0) + botPad
//       stepped headless against the shipped sim at seed 7, the fresh
//       drive frozen as text. The open-loop replay of the new text
//       reproduces the recorded drive tick-for-tick (0 hash mismatches
//       over 1024); the sweep leaves every other stream byte-identical.
//       grindcheck's #9258 row pins the word + the win; the #9122 row's
//       window re-pins to the re-cut line's own last leg (min 8.33).
// #9524 (2026-12-21) — v12 RE-RECORDED: the bar detour went stale. The
//       #8694 freeze's open-loop replay no longer traces the DARE route on
//       the merged sim — gcstall's bar row ended play at 833/2200 (the same
//       pads rail-latch at 72, launch at 803, find the secret spot at 830
//       and bail "landed it short" at 833 — the #7780 route-changed caveat;
//       the freeze predates the current sim's law, the #9233/#9258 shape).
//       The sim's laws never broke: the planner drive (makeBot(12), seed 7)
//       still runs the full DARE route — the coping dare pays DAREDEVIL +248
//       at 229, the bar hunt latches a Tailslide at 1179, the grace-armed
//       manual pays Manual:52 at 1247, the sweep lands the SWITCH at 1299
//       and the tour carries the score goal at 1334 — so only the recorded
//       RUN was stale (the recorder's documented caveat). The fix re-derives
//       v12 the #8694/#8832/#9114 way: makeBot(12) + botPad stepped headless
//       against the shipped sim at seed 7, the fresh drive frozen as text.
//       The open-loop replay of the new text reproduces the recorded drive
//       tick-for-tick (0 hash mismatches over 2200); the sweep leaves every
//       other stream byte-identical. grindcheck's #9077 bar row re-pins to
//       the re-cut window (1149-1649, mean 5.99); #8764's bite refusal rides
//       the coping latch's own geometry (vt 5.251 at tick 34).
// #9575 (2026-12-23) — v0 RE-RECORDED: the coast feed moved the win line.
//       The #9258 freeze's open-loop replay no longer spells the word on the
//       coast sim — S@14 and K@304 only, no win, score 6220 (the replayed
//       pads never carry the line to the remaining stations). The sim's laws
//       never broke: the planner drive (makeBot(0), seed 7) still stamps the
//       whole word — S@14/K@303/A@861/T@903/E@1009, win at 1009, score
//       19530, maxSpeed 9.81 — so only the recorded RUN was stale (the
//       #9114/#9233/#9258 shape exactly). The fix re-derives v0 the
//       documented way: makeBot(0) + botPad stepped headless against the
//       shipped sim at seed 7, the fresh drive frozen as text. The
//       open-loop replay of the new text reproduces the recorded drive
//       tick-for-tick (0 hash mismatches over 1010); the sweep leaves every
//       other stream byte-identical. grindcheck's #9258 row pins the word +
//       the win (done@1009 = the line's own last tick); the #9122 row's
//       window re-measures at min 8.63 / max 8.67, zero crawl.
// #11189 (2026-12-25) — v4 RE-RECORDED: the rail evidence run went stale. The
//       #9114 freeze's open-loop replay never latches on the current sim —
//       FLAT COAST (#9575, 25dafd2) re-cut the coast under the frozen pads and
//       the replayed drive rides past the rail without biting (railmanualcheck's
//       five latch rows reddened). The sim's laws never broke — the planner
//       still runs rails — so only the recorded RUN was stale (the
//       #9114/#9233/#9258 shape exactly). The RAIL loop was re-derived first
//       (makeBot(4), seed 7) and still runs — pop-on air 1138-1182, the
//       Tailslide latch at 1183, the 128-tick grind to 1311, win at 1590
//       (score 20388), 0 hash mismatches on replay — but its fresh seat is
//       dEnd 4.69 m, INSIDE the 5 m read window: the read arms on the latch
//       tick and preempts the pivot callout, so the window-precondition row
//       stays red on that seat. A scan of every planner loop (v0-v13) found
//       no latch outside the window except the DARE/coping opens — v12/v13
//       bite rail 0 at t 34, dEnd 12.44/28 m. So v4 is re-recorded as the
//       DARE route's drive (makeBot(12), seed 7): the opening bite is rail 0
//       (Boardslide) at t 34, dEnd 12.44 m — outside the window, the law
//       unchanged (the check's own comment: the stream moved — re-derive, do
//       not paper over). The open-loop replay reproduces the drive exactly
//       (0 hash mismatches over 1400 ticks; latch 34 on both sides); every
//       latch/read/manual-out row passes on the fresh text. The census row's
//       own debt (dead ends 14 → 23 with the park's growth) is game content,
//       owned by #7803 — quarantined per rule 5a, not this re-recording's.
// v0  = the planner's win line (#9575 re-cut): the whole word on the
//       carried line — S@14/K@303/A@861/T@903/E@1009, win at 1009, score
//       19530, max speed 9.81 m/s (the #9258 freeze's done@1023 / 9.65
//       died to the coast feed's route drift; git holds it)
// v3  = the search bot's committed flip (#9233 re-cut): the trench-gap
//       ollie 244, the committed Kickflip 285-302 (306° at the landing
//       tick — Indy + Kickflip + Gap pay at 302 on the deck past the
//       trench), landing + Manual720 303-433 — zero bails, zero tumble
//       ticks over 700
// v4  = the DARE route's opening latch (#11189 re-record; the #4080 slice 15
//       RAIL seat moved inside the read window under FLAT COAST — header
//       note): makeBot(12) bites rail 0 (Boardslide, 28 m) at t 34, dEnd
//       12.44 m — outside the 5 m window the latch rows pin — vt 5.26, the
//       grind 34-177 (143 ticks), the read fires "drop" once at 4.99 m
// v5  = the planner's flat cruise (#9575 re-record, makeBot(11) against the
//       coast sim): the #8832 pads crawled on the new ground — the 340-700
//       window replayed 103 launch ticks at min 0.65, the exact stall the
//       coast band fixes. The fresh drive: ollie 243, gap trick 302 (lands
//       at 8.49), manual:start 303 + the chain 304-318, the held manual
//       324-432, then the pure coast 433-759 — the window keeps the flat
//       law's premise (grind=0 flip=0, zero air) at min 6.15 / mean 7.75,
//       the coast tail at min 7.88. The open-loop replay reproduces the
//       drive tick-for-tick (0 mismatches over 760); every other stream is
//       byte-identical. The v5 siblings re-measured on the same text
//       (grindbaselinecheck, the new head): east dist 101 / maxSpeed 9.59,
//       quarry 118 / 14.03, yards 60 / 8.79 — every law holds.
// v10 = the planner AIR route (gap lane): transitions 630-754 + the kicker
//       air 731-747, landing transitions 816-939, done at tick 1029
// man  = #8097 THE PIVOT's ladder run, hand-crafted open-loop (recorded
//       headless against the shipped sim at seed 7): cruise the drop-in's own
//       run-out, ollie on the flats (air 201-255), land @256, the a+right
//       press @256 ONE tick inside the 0.22 s grace (the MANUAL word @257),
//       held through the climb — the ladder words 180/360/540/720/900/1080
//       @304-442, Manual1080 pays on the release @558 — then a 17-tick
//       ride-out.
// v12 = the planner DARE route (#8096, #9524 re-record): the bar detour —
//       latch 1179 (Tailslide:110 + Spin:40, steel:rail, vt 2.70), chosen
//       hop 1180 (x ≥ 16.65, east of tryLatch's tip guard — the hop can
//       never re-bite), hop flight 1180-1225, the manual arms ONE tick inside
//       the grace at 1227 and rides 1227-1246 (Manual:52 pays at 1247), the
//       sweep press 1248 (a + right ONE tick — the 180 rotation pays Spin 40
//       + the switch multiplier, never a short-rotation bail), flight
//       1248-1298, landing 1299 at (19.03, 7.84) heading west at 6.5 — the
//       SWITCH! TRICKS +25% — then the tour carries the score goal at 1334.
// carry  = #8220 THE LINKER's baseline ride, re-cut by Jon's #8248-C answer:
//       the ladder run's own verified geometry (cruise, ollie on the flats,
//       land @256, the a+right press @256 one tick inside the 0.22 s grace)
//       with the a+right hold cut to the Linker's 720 cap — the climb words
//       180/360/540/720 @304-386, the rung pays CAP on the release @391
//       (hold OFF @392), a 17-tick ride-out ends on the plaza flat. The full
//       5 s hold is NOT used: past 720 the heading freezes and the straight
//       ride-out reaches the bowl's transition (measured: v 8.5 → 0.3,
//       dirty). The same pads under THE LOCAL bleed 9.0 → 6.8 through the
//       hold; the Linker carries 9.3 → 8.6 — the trace's speed column IS the
//       verb. (Replaces the spot-line stream the dead railWindow sig rode —
//       that run showed stance, not the sig; git holds it.)
export const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
export const STREAMS = {
  v0: 'iAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAABhgggggwQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAAAAAAAABBCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCiiiiiiggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggggggggggggggAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAgggggggggggggggggggggwCCCCCCCCCCCCSSSSSSyyyyyySSCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAggggggggggggggggggggggggghhhhhhggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAA', // len 1024
  v3: 'iAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABABhgggggwAAAAAAAAAAAAAQQQQQQQQQQQQQQQQQQQQQQQQAAAgAAAAAAAABBBBBBBBBRSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSRRRRRRRRSSSSSSSSSSSSSSSSSSSCCCCCCAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBhhhhhhhhggggggggghggggggwAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB', // len 700
  v4: 'hBBBBAAAAAASAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAAACAAACAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggghhhhhBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASCCCCCCCBBBBBBBBBBBBBBBBBBBBBBSBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBRRRRRRRRQQQQQQQQQQQQASAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 1400
  v5: 'iAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAABhgggggwQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAAAAAAAABBCCCCCCCCSRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRACCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 760
  // #11330 — v5c: v5's commons pad with its frozen 60-tick cruise tail
  // spelled out, so the commons run ends ON the esplanade's south lip: the
  // crown-roller terrain (#11330) hands the cruise to the lip, launch
  // measured at tick 767, land 791, against the shipped sim at seed 7.
  // Same brain, same seed, same open-loop law as v5 — the tail is v5's own
  // cruise carried through; every other v5 rider is untouched.
  v5c: 'iAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAABhgggggwQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAAAAAAAABBCCCCCCCCSRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRACCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 820
  v10: 'iigggggggggggggggggggggggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAABggghggwQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCiiiiiiiggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAggggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAggggwCCCCCCCCCCCCSSSSSyyyyyySSSCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggihhhhhhhgggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABA', // len 1030
  man: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSAAAAAAAAAAAAAAAAA', // len 575
  v12: 'hBBBBAAAAAASAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAAACAAACAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggghhhhhBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASCCCCCCCBBBBBBBBBBBBBBBBBBBBBBSBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBRRRRRRRRQQQQQQQQQQQQASAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAABBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAgggggggghhhhBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 2200
  // v0h = #8520 THE HILL run: the planner's win line (makeBot(0), seed 7),
  //       re-recorded headless against the RE-GROUNDED momentum sim (post-#8565-A;
  //       the pre-re-ground recording is in git history). The bowl pass at t600-1038
  //       is the feature: in at 7.0, up the west wall at 9.0, MELON GRAB + REVERT,
  //       cresting the far rim (x=-45) at 8.68, carrying 9.47 back down, win @1023
  //       (score 19530). The old pads pressed a flip on the rising wall — under the
  //       hotter feed that flip lands short, the line bails mid-wall and never
  //       crests; the planner's far-coping law ("the rising wall eats airtime") is
  //       what makes this line clean. Open-loop: the same text feeds the same sim.
  v0h: 'iAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAABhgggggwQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAAAAAAABBCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCiiiiiigggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggggggggggggggggggwCCCCCCCCCCCCSSSSSSSyyyyyySCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggggggggigggggggggggghhhhhhggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 1038
  carry: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSAAAAAAAAAAAAAAAAA', // len 408
  // keep = #9234 THE KEEPER's refusal ride, re-derived the #8694/#8832/#9114
  //       way after the roster recording measured STALE (the carry stream's
  //       recorded Linker carry is dead on the shipped sim — no manual words,
  //       the route moved under the frozen pads; measured: the replay rides a
  //       trick line that banks at 9495). The slice's own clause (#8764's, via
  //       #8522 item 1) rides the re-derived stream: keep embeds the carry
  //       route's first 286 ticks VERBATIM (the trick build — Big Air + Revert
  //       at 245, the chain living at 2 links / 269 pts) and appends the
  //       measured bail tail: the B hold @286 — the rider reaches the gap's
  //       landing in the air and reads short ("BAILED — landed it short", the
  //       chain living at the bail), then a neutral 173-tick ride-out (the
  //       tumble 286-414, the resume @415). The A/B pair: the same text under
  //       the bare rig (the chain dies whole — 0 links / 0 pts) vs the
  //       chainKeep key (the chain HOLDS — 2 links, the sparks pay the toll
  //       269 → 135 rounded, the record stands, `chain:hold` fires; measured,
  //       tick-for-tick, the junk and the Linker rigs reading the standard
  //       death byte-identically). ?rider=keeper seats the rig on the harness
  //       reset (empty card = barefoot — the stance multiplies zero, so the
  //       sheet IS the only difference). The open-loop replay reproduces the
  //       recorded drive tick-for-tick.
  keep: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASSSSSSSSSSSSSSSSSSSSSSSSSSSSSSgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 460
  // plant = #9932 THE PLANTER's refusal ride, re-derived the #8694/#8832/#9114
  //       way: the win line's OWN frozen v0 geometry with ONE tick edited —
  //       the a+b press @394 on the roof-approach bank (the bank's slope gate
  //       answers it: wall plant fires @394 — slope 0.844 ≥ PLANT_SLOPE 0.70,
  //       speed 7.48 ≥ PLANT_SPEED 3.0, grounded, the climb 6.31 converts at
  //       PLANT_GAIN into vy 10.28, the ride pays the PLANT_KEEP toll, Mega
  //       Air + WallPlant pay at the landing @486, clean ride-out, zero bails).
  //       The A/B pair: the same text, the rider the only difference — the
  //       standard rider's plant exit reads 4.113 m/s (the 0.55 toll whole,
  //       measured), the Planter's 5.795 (the toll halved by the one factor
  //       0.5: kept share 1 − 0.45 × 0.5 = 0.775). The trace's speed column
  //       IS the refusal. ?rider=planter seats the rig on the harness reset
  //       (empty card = barefoot — the stance multiplies zero, so the sig key
  //       IS the only difference). The open-loop replay reproduces the
  //       recorded drive tick-for-tick.
  plant: 'iAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAABhgggggwQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAAAAAAABBCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCiiiiiigggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggwggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggggggggggggggggggwCCCCCCCCCCCCSSSSSSSyyyyyySCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggggggggigggggggggggghhhhhhggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAA', // len 1024
  // coping = #8921 THE COPING STREAM (v13 = makeBot(13), seed 7, frozen
  //       headless against the shipped sim, 420 ticks): the DARE hunt's own
  //       approach (v12's byte — settle north-ish off the spawn, push to
  //       speed), the deck-gate press @11 (a + right ONE tick — the sweep's
  //       arc carries the board back onto the coping's line), UP injected
  //       @13-34 through the mount air so the bite fork reads angle + UP and
  //       pays SMITH @34 (trick:Smith:135, vt 5.257, travel -1 — the latch
  //       geometry is byte-identical to the bare sweep's Boardslide @34, the
  //       wire is the only difference), then the ride leg steers WITH the
  //       seeded drift: the washout @67 (bail — the DARE loud-band hold would
  //       simmer to the rail's west end and tip the board into the plaza; the
  //       drift-assisted washout lands the flat crest, x 1.64), the 132-tick
  //       tumble, the resume @199 at (1.64, 3.10, -29.50), and WP_DARE's
  //       closed plaza circuit rides the board out from 240 (the same tour
  //       v12's ride-out proved never freezes — 6.5 m/s moving through the
  //       last tick). The mark window (markFrom 34) seats the latch on frame
  //       0 and the ride on frame 1 (64 — still on the steel; the washout is
  //       67). The slice's second verb — CROOKED — is the honest gap: every
  //       cross-lip chain measures >= 400 ticks against the 330-tick window
  //       and the same-lip re-press's mechanisms each carry a measured or
  //       code-derived blocker (PR #8921's table; #8351 owns the second round).
  coping: 'hBBBBAAAAAASAEEEEEEEEEEEEEEEEEEEEEEABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 420
  // viad = #10977 THE VIADUCT's own run (the breadth law's eleventh park),
  //       RE-CUT by #11757 against the chain-steel sim and RE-RECORDED by
  //       #12660 after the seat re-seat (makeBot(0) at seed 7 on the
  //       viaduct stage (17), frozen headless against the shipped sim
  //       wearing the DECK LAW (planner.js #10977: hold the centreline
  //       twelve metres ahead while on the viaduct's raised ground — x ≥ 480,
  //       y > 2.5) and the CHAIN LAW (#11757: one press at the window —
  //       grounded on the band, x 496.5..497.5, z on the chain's axis —
  //       throws the ollie the mount needs). #12660 moved the sheet to the
  //       HEAD of the west band (491.5, 0) so the drop-in opens on the
  //       line; the chain law is rail-relative and untouched — the seat's
  //       roll-on crosses the window's west edge at the cruise floor and
  //       the press fires once (measured t47, x 496.59). The old pads were
  //       open-loop text recorded at the OLD seat (497): the seat move
  //       changes the route under them, so the stream was re-recorded
  //       headless against the new sheet (#11757's RE-CUT's own honest
  //       path). Measured route, zero tumbles: the seat (491.5, 0) drops in
  //       at 3, is pushed to the cruise floor (6.50) and rolls east; the
  //       ollie rises over the launch foot (air 47-70, x 496.59 -> 499.08),
  //       LATCHES viad-launch-rail at t70 (x 499.08 — the lip's deck-catch
  //       reach takes the arc at the cruise floor), the tip pop at t78
  //       (vy 1.20) throws the pop-arc transfer over shoulder 1 (air
  //       78-103), LATCHES viad-span-rail at t103 (x 502.44) and grinds
  //       the hole's whole length (94 ticks, the toll bleeds 6.11 -> 5.74),
  //       the tip pop at t197 links the second transfer (air 197-222),
  //       LATCHES viad-landing-rail at t222 (x 513.83), and the lip pop at
  //       t233 pours onto the east deck (down to the 5.4 by t259). The east
  //       band ride (the law converges z onto the centreline, v back to
  //       6.5) POURS OFF THE DECK'S EAST END at t334 (air 334-390) — the
  //       flight crossing the gate's threshold bar (0.72) airborne at x
  //       527.4 (t351, y 4.95) — and lands bound-clamped at 528.0
  //       (PARK11_BOUND) at t390. The tail past the landing is the bound
  //       sit the current planner's waypoints own at the park's east clamp
  //       (x clamps at 528 while z creeps onto the baths' seat line, 0 ->
  //       -9.02 over the sit) — it sits outside the mark window and the
  //       sheet never shows it. The open-loop replay reproduces the
  //       recorded drive tick-for-tick (0 mismatches over 760). Score
  //       7169 is honest — the SAME as the pre-re-seat route (#11757's own
  //       recording): the chain pays the same — RAIL_LINE the second
  //       steel, TRIPLE_LINE the third (#3941's escalation, the chain IS
  //       steel), plus the ollie and the grind verbs; the combo climbs.
  //       What the run proves is #11757's promise kept on #12660's sheet:
  //       the deck's steel catches the ridden line — the chain forms over
  //       the hole and the marks seat ON the steel. The fly-under line
  //       stays honest for every rider who does not press (the drop-away
  //       launch reads launch air, which never latches — #8520).
  viad: 'gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAACAACAAACAACAAACAACAAACAACAACAAACAACAAACAACAAACAACAACAAACAACAAACAACAACAAACAACABBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAACAAAAAAAAACAAAAAAAAAACAAAAAAAAACAAAAAAAAAACAAAAAAAAAAACAAAAAAAAAAACAAAAAAAAAAAAAACAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 760
  // baths = #11081 THE BATHS's own run (the breadth law's twelfth park):
  //       makeBot(0) at seed 7 on the baths stage (18), frozen headless
  //       against the shipped sim wearing the RIM LAW (planner.js #11081:
  //       east of the seam — x ≥ 528, on the ground, not grinding, not
  //       manual — the bot aims at the pool's north rim line twelve metres
  //       ahead and pushes the flat; in the air and mid-grind the law is
  //       silent). The frozen v5 pads do NOT hold this park's line: their
  //       plaza steering drops the rider off the rim into the drained tank
  //       and wanders the bowl (measured: y to −3.79, the deep floor, z
  //       crossing the rim line −9 to +9.2, the ride ending mid-tank at
  //       x 540) — no tumble, but no rim ride either; the rim law is the
  //       bot learning the band. Measured route, zero tumbles / grind / air:
  //       the seat (530, −9) rolls east at the cruise floor (6.50 m/s), z
  //       locked to the rim coping line (−9) and y locked flat (0.00, the
  //       concourse's own tile), the whole run along the pool's north edge —
  //       the west shelf (534), the tiled bottom (548-562), the deep end and
  //       the springboard's lip (565-567) all pass under the rim line — to
  //       the east bound (576 = MESH_EAST = PARK12.x1) by t≈415, then the
  //       bound sit through the last tick. The open-loop replay reproduces
  //       the recorded drive tick-for-tick (0 mismatches over 760). Score 0
  //       is honest: the rim ride pays no trick — what the run proves is the
  //       breadth law — the park's ground, the rim coping line and the east
  //       bound ride in front of the critic, and the crown-worn STAGE 19/19 ·
  //       BATHS chip + the card's tour (RIM GRAB / LIP ×3 / SPRING ×2) ride
  //       the HUD. The mark window (markFrom 60) seats the frames ON the
  //       measured feature span: the rim ride across the pool's north edge
  //       (60-390, x 536..571).
  baths: 'gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 760
  // campus = #11141 THE CAMPUS's own run (the breadth law's thirteenth park):
  //       makeBot(0) at seed 7 on the campus stage (19), frozen headless
  //       against the shipped sim wearing the CAMPUS LAW (planner.js #11141:
  //       east of the seam — x ≥ 576, on the ground, not grinding, not manual —
  //       the bot aims at the line's axis (z −8) twelve metres ahead, pushes the
  //       flat and PUMPS the hill-grade climb; in the air and mid-grind the law
  //       is silent). The frozen v5 pads do NOT hold this park's line: their
  //       plaza steering wanders the rider off the axis (measured: z from −8 to
  //       +19.1) and stalls on the quad (x 584.9, 40 m short of the bound), never
  //       riding the roof line through the gate — the campus law is the bot
  //       learning the climb. Measured route, zero tumbles: the seat (578, −8)
  //       rolls east, climbs the hall's west ramp (0.257 max grade, the HILL
  //       band — the pump's hill tier carries it, speed 6.50 → 7.8), rides the
  //       roof's flat (y 2.4, z locked to −8 — max deviation 0.000, one straight
  //       shot), pours off the roof's east end (the run's only air — a 38-tick
  //       flight, x 612→618), lands on the apron and rolls through the gate's gap
  //       (z −12..−4, centred on the line's own axis) to the east bound (624 =
  //       MESH_EAST = PARK13.x1) by t≈354, then the bound sit through the last
  //       tick. The open-loop replay reproduces the recorded drive tick-for-tick
  //       (0 mismatches over 760). What the run proves is the breadth law — the
  //       park's ground, the climb, the roof coping line, the gate and the east
  //       bound ride in front of the critic, and the crown-worn STAGE chip + the
  //       card's tour (ROOF GRAB / POUR ×3 / ROOF ×2) ride the HUD. The mark
  //       window (markFrom 60 — RE-CUT #11273, the seat confirmed by measurement)
  //       seats the frames ON the measured feature span: the climb and the roof
  //       ride (60-270, x 584..611), the pour and the portal crossing (289-317 —
  //       the rider airborne over the gatehouse threshold bar, between the towers
  //       flanking the gap, z locked to −8.0, entry speed 8.37), the gate exit
  //       (330) and the bound sit (360-390).
  campus: 'gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 760
  // crest = #11297 THE CREST's own run (the breadth law's park the recorder
  //       carried no entry for until this slice — the hillside's drop-in never
  //       ridden in front of the critic): makeBot(0) at seed 7 on the crest
  //       stage (14), frozen headless against the shipped sim wearing the
  //       CREST LAW (planner.js #11297: while the rider is on the crest's
  //       ground — x 336..384, the park's own band — the bot aims at the
  //       chain's axis (z 0) twelve metres ahead, pushes the flat and pumps
  //       the climbs; in the air and mid-grind the law is silent). The frozen
  //       v5 pads could NOT hold this park's line (their plaza steering
  //       wandered the rider off the axis and the generic steer would U-turn
  //       the rider west onto the yards — the deck/rim/campus laws' own
  //       measured shape), so the run rides the crest law's measured line
  //       instead: the seat (340, 0) rolls east at the cruise floor (6.50),
  //       climbs the street's first climb (t≈60-110, y 0.9 -> 1.8) and crests
  //       onto cap 1 with rail-1's bar over the lip, rolls T2, climbs the
  //       second (t≈180-220, y 1.8 -> 2.7), rides T3, climbs the third
  //       (t≈280-310, y 2.7 -> 3.6), crosses the crest green past the arch
  //       (380, 0) and POURS OFF THE EAST END (t≈389-434 — the run's only
  //       air, 3.6 over the seam's flat), landing bound-clamped at x 384
  //       (CREST_BOUND = PARK8.x1) by t≈460, then the bound sit through the
  //       last tick. Zero tumbles, zero grinds; z locked to the axis
  //       (max |z| 0.00 — the law holds the line), max speed 7.04 (the
  //       pour's own fall). Score 0 is honest: the climb rides clean — no
  //       trick pays on a grade. What the run proves is the breadth law — the
  //       park's ground, the climb chain and the pour-off ride in front of the
  //       critic, and the STAGE 15/20 · CREST chip + the card's tour (CAP
  //       GRAB / STALL ×3 / MEGA ×2) ride the HUD. The open-loop replay
  //       reproduces the recorded drive tick-for-tick (0 mismatches over 760).
  //       The mark window (markFrom 60) seats the 12 frames ON the measured
  //       feature span: climb 1 (60-120), cap 1 + T2 (120-180), climb 2
  //       (180-240), T3 + climb 3 (240-300), crest green + the arch (300-360),
  //       the pour-off launch and flight (360-420).
  crest: 'gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggggggggggggggggggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 760
  // speedway = #11352 THE SPEEDWAY's own run (the breadth law's ninth park,
  //       the banked oval): the oval's OWN line, frozen headless at seed 7 on
  //       stage 15 against the shipped sim. The line the slice seated: the
  //       start straight off the drop-in's clay north along the chord's west
  //       edge (under the start gantry, the chord rail at the rider's right,
  //       t 0-280 at 6.5), the north gate at t~300 and the CLIMB round the
  //       east side holding B — the hill-tier pump (#8520: the bank's 0.29
  //       grade pumps at 3.2 and out-climbs relieved gravity), the bank face
  //       carried from y 0.01 at (409.6, 19.9) t320 to y 1.65 at (422.9,
  //       2.1) t520 at 6.2-7.8 — the bank as the spine the line rides up;
  //       the south curve t560-920 to the lip's own crest (y 2.08 at
  //       (408.7, -36.7) t920, 7.57), the pour off it (y 0.67 at (408.1,
  //       -42.0) t960, the speed BUILT to 8.69), then the apron return west
  //       and UP the paling facing north (t1160-1300 on the west apron's
  //       flat at x 385.4): the run closes on the park's own stand with the
  //       house ahead at (385.4, -14), never on the seam's neighbour. Zero
  //       tumbles (speed never under 6.1 after the drop-in's first push).
  //       The mark window (markFrom 60, spacing 100 — a run may carry its
  //       own, #11273's idiom) seats the 12 frames across the WHOLE line:
  //       start straight (60-260), the climb (320-560), the south curve and
  //       the lip (620-920), the pour and its build (960-1060), the paling
  //       return and the house ahead (1100-1260). Score 0 is honest: the
  //       line rides clean.
  speedway: 'BBAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhAhhhhhhhhhhhhhhhhhhhgggggggggggggggggggggggghgggggggggggAhhhhhhhgggggggggggggggggghggggggggggggggggggggggggggggggggggggggggggAhhhhhhggggggggghgggggggggggggggggggggggggggggggggggggAhhhhhhhhhgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggghgggggggggggggggggggggggggggggggggggggggggAhhhhhgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggghggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggghggAhhhhhggggggggggggggggggggggggggggggggghggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggAiiiiiiiiiiggggggggggggggggggggggiggggggggggggggACCCAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAABBBBBBAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAABBBBBBAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAA', // len 1300
  // #11372 — THE QUARRY's frozen stream: the bench line ridden end to end.
  //       The pads are THREE ollie presses on the coast (A at 12-22, 114-124,
  //       468-478) from the axis seat (114.7, -40) facing +z (#11372's seat
  //       law — the seat ON the bench line's own axis, the heading law
  //       down-axis): link-south's rail 6 m from the feet, the bench-south
  //       catch seated after the grind-exit landing's 0.34 s manual grace (a
  //       press inside the grace starts the manual, not the ollie — measured,
  //       the pre-cut trace), the kicker lane crossed on the ground between
  //       the two ledge lines. Four grinds ride: link-south 36-78 (y 0.70),
  //       bench-south's ledge line 138-283 (y 1.55 — 145 ticks), bench-north's
  //       ledge line 500-672 (y 1.55 — 172 ticks), link-north 703-753 (y 0.70)
  //       — 409 grind ticks. OPEN LOOP: the balance meter stays in the band
  //       without correction on all four grinds (measured — the stream is
  //       three presses on the coast; the line rides clean). Zero tumbles,
  //       zero bails; max speed 6.51 (family speed on the axis — the v5
  //       cruise's 14.03 plunge was the capstone's flow line, not this card's
  //       line). The run closes on the park's own goal: the chain settles at
  //       814 (603 chain points x3 + the SCORE TARGET's 2500 — the capstone
  //       card's own goal on the north apron) and the rider rolls out to
  //       (114.7, 0.0, 46.1) at 6.5 with the pit crew's crowd cluster (z
  //       39-45) and the flood towers ahead — never on the seam's neighbour.
  //       The mark window (markFrom 66, spacing 68 — a run may carry its own,
  //       #11273's idiom) seats the 12 frames across the WHOLE line:
  //       link-south (66), the bench-south catch (134) and its ledge line
  //       (202, 270), the kicker-lane crossing (338, 406), the bench-north
  //       launch (474) and its ledge line (542, 610), the link-north approach
  //       (678) and grind (746), and the GOAL close (814 — the last mark seats
  //       ON the goal tick). Score 5060 is honest: three presses, four grinds,
  //       the card's own goal at the close — the line rides clean.
  quarry: 'AAAAAAAAAAAAQQQQQQQQQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQQQQQQQQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQQQQQQQQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 840
  // amphi = #11378 THE AMPHITHEATRE's own run (the breadth law's tenth
  //       park — #8294's standing rung, one run in every level): the bowl's
  //       OWN line, frozen headless at seed 7 on stage 16 against the shipped
  //       sim — makeBot(0) wearing THE AMPHITHEATRE LAW (#11378, planner.js).
  //       The line the law holds: the drop-in's south-facing spawn (heading
  //       1.57) pivots east on the apron (the first B run, 45 ticks; the
  //       spawn tick itself carries the bot's own kickoff mix), the diameter
  //       is crossed at ~80 and the five crescents pump up at a held 6.5 —
  //       T1's roll-on (slope 0.19 at t80, the g run 81-90) through T5's rim
  //       (y 4.5 at t280), each tier the crest's step law on arcs (0.9 over
  //       4 m, the pump's hill tier 3.2 out-climbing relieved gravity, #8520;
  //       the pump windows ride 125-130, 203-209 and 242-247 with the small
  //       steer corrections between), z converging on the axis out of the
  //       pivot (2.8 at t40 down to 0.1 by t280 — the law holds the
  //       diameter). The rim's outer face launches at 282 (v 7.3); the law is
  //       silent in the air and the generic waypoint steer's left press rides
  //       the whole flight (the second B run, 283-333) — measured, the 51-
  //       tick flight still carries straight down the diameter (z −0.1
  //       through), the landing (land:9.0 at 333, x 478.4) rolls to the
  //       park's east bound (x 480, PARK10_BOUND) by ~350, and the bound sit
  //       holds through the last tick (A tail from 343: v 7.33 against the
  //       clamp — the speed gate never fires — z ±0.1, the crest run's own
  //       tail shape). Zero tumbles (bails=0), zero grinds (the stage rail
  //       sits west of the seat — the line rides east, away from it); score 0
  //       is honest: the climb chain rides clean — no trick pays on a grade.
  //       What the run proves is the breadth law — the bowl's ground, the
  //       tier chain and the rim launch ride in front of the critic, and the
  //       STAGE 16 chip + the card's tour ride the HUD. The open-loop replay
  //       of the frozen text reproduces the recorded drive tick-for-tick
  //       (same sim, same pads — the recording IS the replay's input). The
  //       mark window (markFrom 60) seats the 12 frames on the measured
  //       feature span: the apron and the roll-on (60-120), T1 to T2
  //       (120-180), T2 to T3 (180-240), T3 through T5 and the launch
  //       (240-300 — the rim's face rides 282), the flight and the landing
  //       (300-360), then the bound sit through the last tick (360-720).
  amphi: 'hBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAggggggggggAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAggggggiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAggigggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgggggggAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAggggggAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // len 760
}
