// THE CABINET HAS SIDES — GameChrome (#4688) paints woodgrain side-rails
// over the stage at desktop widths, z-[45], above all game content; the
// chrome pills escape only because they sit at z-[60]. A HUD pinned to the
// VIEWPORT corners therefore vanishes under the boards the moment the rails
// appear (the #4822 find: every gauge invisible at 1280x720). The papers-
// please precedent (#4750): mirror the rail numbers INSIDE the game, fit
// between the boards, and let excitecheck re-read GameChrome so chrome
// moving its numbers goes RED in the harness instead of silently eating
// the gauges again.
export const RAIL_W = 124
export const RAIL_MQ_W = 1200

// px to add to any viewport-edge pin so it lands clear of the rails —
// 0 below the media-query width (phones keep the edge-free frame, and the
// pinned offsets stay byte-identical there).
export const railPad = (vw) => (vw >= RAIL_MQ_W ? RAIL_W : 0)
