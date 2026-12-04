// #4827 THE CABINET HAS SIDES — GameChrome paints RAIL_W px woodgrain rails
// (z-45) at ≥RAIL_MQ_W px ON TOP of viewport-pinned content, and the integer-
// fit stage letterboxes inside the wrap besides. The play HUD row and the WATCH
// button share those edges, so they carry the pad: clear of the boards AND
// seated above the screen they describe. Phones (<RAIL_MQ_W px, square canvas)
// get railPad 0 and stay byte-identical to the pre-#4822 world.
// If GameChrome moves its numbers, missilecheck's #4827 section goes RED here.
export const RAIL_W = 124
export const RAIL_MQ_W = 1200
export const railPad = (w) => (w >= RAIL_MQ_W ? RAIL_W : 0)
