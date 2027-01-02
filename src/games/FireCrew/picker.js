// FIRE CREW — the crew picker's step law (#13513). One pure function so the
// Node gate pins the cycle without a browser. The select screen promises
// LEFT/RIGHT size the crew 1–3; both keys walk the SAME order 1→2→3→1 in
// opposite directions, wrapping at both ends — no dead key, no skip. The
// shipped formula `1 + ((n + 2) % 3)` no-opped LEFT at every seat (n+2 ≡
// n−1 mod 3, but the 1+ offset cancelled it) and sent RIGHT 1→3→2→1.
export const SEATS = 3

// seats ∈ {1..SEATS}, dir = +1 (RIGHT) or −1 (LEFT). 0-indexed inside, so
// the wrap is honest at both ends: nextSeat(1, 1) = 2, nextSeat(1, -1) = 3.
export const nextSeat = (seats, dir) => 1 + ((((seats - 1 + dir) % SEATS) + SEATS) % SEATS)