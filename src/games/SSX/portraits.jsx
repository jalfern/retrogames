// #9034 fix #1 — rider likeness on the select cards. The original's select wore
// a face or a board stance per seat; ours wore eight colour dots and the
// sameness test failed at the pick (docs/shots/ssx/roster8-select.png: MAC and
// SIG were one dot apart). Every seat is drawn in code — the house law, no
// image assets — as a flat vector bust at screen resolution (SSX is a vector
// title, docs/ART.md): helmet / beanie / hood / mohawk shape, eyewear, hair
// and face per seat, helmet in the rider's own colour so the card still reads
// as the seat it always was. One spec per ROSTER seat; the spec lives beside
// the draw so a future seat is one entry, not a fork.

// darken/lighten a 0xRRGGBB toward black/white — the card's tile language is
// black glass, so the jacket is the rider colour sunk into it
const shade = (hex, t) => {
    const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255
    const f = (c) => Math.max(0, Math.min(255, Math.round(t < 0 ? c * (1 + t) : c + (255 - c) * t)))
    return `rgb(${f(r)},${f(g)},${f(b)})`
}

// One bust per ROSTER seat. helmet: open | full | beanie | hood | bandana |
// balaclava | none. eyewear: goggles | visor | shades | none (goggles/visor sit
// on the eyes, "up" rides the forehead). hair frames the face where the head
// is bare. The shapes are chunky on purpose: the card is 96px wide on desktop
// and the bust must read at 40px tall, next to its rivals.
const PORTRAITS = [
    // JEFF — the house all-rounder: open helmet, goggles down, easy face
    { helmet: 'open', eyewear: 'goggles', hair: 'short', beard: 'none', skin: '#e8b48c', hairColor: '#6b4423' },
    // MAC — the veteran: beanie, stubble, sideburns over the ears
    { helmet: 'beanie', eyewear: 'none', hair: 'short', beard: 'stubble', skin: '#d9a077', hairColor: '#4a3520' },
    // RIFF — the freestyler: bandana knotted at the back, shades, grin
    { helmet: 'bandana', eyewear: 'shades', hair: 'short', beard: 'none', skin: '#c98d5f', hairColor: '#241a10' },
    // SIG — the freestyler: long hair loose, goggles pushed up on the brow
    { helmet: 'none', eyewear: 'goggles-up', hair: 'long', beard: 'none', skin: '#e8b48c', hairColor: '#8a5a2b' },
    // TYRONE — the downhill specialist: full-face helmet, sealed visor
    { helmet: 'full', eyewear: 'visor', hair: 'none', beard: 'none', skin: '#8a5a3a', hairColor: '#151515' },
    // KAELI — the downhill specialist: open helmet, ponytail out the back
    { helmet: 'open', eyewear: 'goggles', hair: 'ponytail', beard: 'none', skin: '#f0c8a0', hairColor: '#d9d2c5' },
    // NOVA — the freestyler: hood up, visor glass, one paint stripe
    { helmet: 'hood', eyewear: 'visor', hair: 'none', beard: 'none', skin: '#b3763f', hairColor: '#151515', paint: '#ff4646' },
    // VEX — the house all-rounder: balaclava, narrow eye slot, no name needed
    { helmet: 'balaclava', eyewear: 'none', hair: 'none', beard: 'none', skin: '#8a5a3a', hairColor: '#151515' },
]

/**
 * RiderPortrait — the bust for ROSTER seat `seat`, drawn in the rider's colour
 * (RIDER_COLORS). `selected` lifts the glow; the card already dims locked
 * seats. Flat vector, screen resolution, one viewBox; the shoulders anchor the
 * bust to the card's foot so eight of them in a ladder read as a team.
 */
export function RiderPortrait({ seat, color, selected = false, height = 40 }) {
    const p = PORTRAITS[seat] || PORTRAITS[0]
    const jacket = shade(color, -0.62)
    const helmet = shade(color, -0.15)
    const helmetLite = shade(color, 0.25)
    const glass = shade(color, -0.8)
    const lens = shade(color, 0.45)
    const id = `rp${seat}`
    return (
        <svg viewBox="0 0 48 40" style={{ height, width: 'auto' }} role="img"
            aria-label={`rider portrait, seat ${seat + 1}`} data-portrait={seat}>
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={helmetLite} />
                    <stop offset="1" stopColor={helmet} />
                </linearGradient>
            </defs>
            {/* shoulders / jacket — the bust anchors to the card foot */}
            <path d="M6 40 Q8 30 17 27.5 L31 27.5 Q40 30 42 40 Z" fill={jacket} />
            <path d="M17 27.5 L24 31 L31 27.5 L28 26 L20 26 Z" fill={shade(color, -0.8)} />
            {/* neck */}
            <rect x="21" y="23" width="6" height="6" rx="2" fill={shade(p.skin, -0.25)} />
            {/* head */}
            <rect x="14" y="9" width="20" height="19" rx="7.5" fill={p.skin} />
            {/* ears under bare hair lines */}
            {(p.hair === 'long' || p.hair === 'short') && (
                <g fill={shade(p.skin, -0.15)}>
                    <rect x="12.5" y="17" width="2.5" height="4" rx="1.2" />
                    <rect x="33" y="17" width="2.5" height="4" rx="1.2" />
                </g>
            )}
            {/* hair: long frames the face, short shows at the temples, ponytail
                swings out behind the skull */}
            {p.hair === 'long' && (
                <path d="M13 12 Q12 26 15 30 L18 30 Q15 22 16 13 Z M35 12 Q36 26 33 30 L30 30 Q33 22 32 13 Z" fill={p.hairColor} />
            )}
            {p.hair === 'ponytail' && (
                <path d="M33 10 Q40 12 38 20 Q37 24 34 24 Q36 18 32 13 Z" fill={p.hairColor} />
            )}
            {p.hair === 'short' && p.helmet === 'none' && (
                <path d="M14 14 Q14 8 24 8 Q34 8 34 14 L34 12 Q30 10.5 24 10.5 Q18 10.5 14 12 Z" fill={p.hairColor} />
            )}
            {/* stubble: a sunk jaw shadow, not a beard */}
            {p.beard === 'stubble' && (
                <path d="M15 21 Q15 28 24 28 Q33 28 33 21 L33 24 Q30 27 24 27 Q18 27 15 24 Z" fill={shade(p.skin, -0.35)} opacity="0.8" />
            )}
            {/* the seat's identity: headwear */}
            {p.helmet === 'open' && (
                <g>
                    <path d="M13 15 Q13 5.5 24 5.5 Q35 5.5 35 15 L35 12.5 Q30 9.5 24 9.5 Q18 9.5 13 12.5 Z" fill={`url(#${id})`} />
                    <rect x="12" y="13" width="3" height="7" rx="1.4" fill={helmet} />
                    <rect x="33" y="13" width="3" height="7" rx="1.4" fill={helmet} />
                </g>
            )}
            {p.helmet === 'full' && (
                <g>
                    <path d="M12.5 17 Q12.5 5 24 5 Q35.5 5 35.5 17 L35.5 22 Q35.5 27 24 27 Q12.5 27 12.5 22 Z" fill={`url(#${id})`} />
                    <rect x="15" y="22.5" width="18" height="4" rx="2" fill={shade(color, -0.45)} />
                </g>
            )}
            {p.helmet === 'beanie' && (
                <g>
                    <path d="M13.5 14 Q13.5 6 24 6 Q34.5 6 34.5 14 Z" fill={`url(#${id})`} />
                    <rect x="12.5" y="12.5" width="23" height="4" rx="2" fill={shade(color, -0.4)} />
                    <circle cx="24" cy="5.5" r="2.6" fill={helmetLite} />
                </g>
            )}
            {p.helmet === 'bandana' && (
                <g>
                    <path d="M13.5 13.5 Q13.5 6.5 24 6.5 Q34.5 6.5 34.5 13.5 Z" fill={`url(#${id})`} />
                    <rect x="12.5" y="12" width="23" height="3.4" rx="1.7" fill={shade(color, -0.35)} />
                    <path d="M34 12.5 L39 10.5 L37.5 14.5 Z" fill={shade(color, -0.35)} />
                </g>
            )}
            {p.helmet === 'hood' && (
                <g>
                    <path d="M12 18 Q11 5.5 24 5.5 Q37 5.5 36 18 L36 24 Q33 20 33 15 Q33 9.5 24 9.5 Q15 9.5 15 15 Q15 20 12 24 Z" fill={`url(#${id})`} />
                </g>
            )}
            {p.helmet === 'balaclava' && (
                <g>
                    <path d="M13 16 Q13 5.5 24 5.5 Q35 5.5 35 16 L35 24 Q35 28 24 28 Q13 28 13 24 Z" fill={`url(#${id})`} />
                    <rect x="15.5" y="14.5" width="17" height="5" rx="2.5" fill={p.skin} />
                </g>
            )}
            {/* NOVA's paint stripe — one mark, not a costume */}
            {p.paint && <rect x="30.5" y="16" width="2.4" height="7" rx="1.2" fill={p.paint} opacity="0.9" />}
            {/* eyewear */}
            {p.eyewear === 'goggles' && (
                <g>
                    <rect x="12.5" y="14.5" width="23" height="6" rx="3" fill={glass} />
                    <rect x="15" y="15.8" width="7.5" height="3.4" rx="1.7" fill={lens} />
                    <rect x="25.5" y="15.8" width="7.5" height="3.4" rx="1.7" fill={lens} />
                </g>
            )}
            {p.eyewear === 'goggles-up' && (
                <g>
                    <rect x="13.5" y="8.5" width="21" height="5" rx="2.5" fill={glass} />
                    <rect x="16" y="9.6" width="7" height="2.8" rx="1.4" fill={lens} />
                    <rect x="25" y="9.6" width="7" height="2.8" rx="1.4" fill={lens} />
                </g>
            )}
            {p.eyewear === 'visor' && (
                <rect x="14" y="14" width="20" height="6.4" rx="3.2" fill={glass} stroke={lens} strokeWidth="0.8" />
            )}
            {p.eyewear === 'shades' && (
                <g>
                    <rect x="15" y="15" width="8" height="4.6" rx="2" fill="#101418" />
                    <rect x="25" y="15" width="8" height="4.6" rx="2" fill="#101418" />
                    <rect x="22.6" y="16.2" width="2.8" height="1.4" fill="#101418" />
                </g>
            )}
            {/* eyes where nothing covers them, and a mouth — a face, not a dot */}
            {(p.eyewear === 'none') && (
                <g fill="#1a1410">
                    <rect x="17.5" y="16" width="3.4" height="2.2" rx="1.1" />
                    <rect x="27" y="16" width="3.4" height="2.2" rx="1.1" />
                </g>
            )}
            {p.eyewear !== 'visor' && p.eyewear !== 'shades' && (
                <rect x="20.5" y="22.6" width="7" height="1.6" rx="0.8" fill={shade(p.skin, -0.45)} />
            )}
            {/* the selected seat's glow lives on the card border; here the
                helmet catches one more light so the pick reads in the bust */}
            {selected && <rect x="0" y="0" width="48" height="40" fill={lens} opacity="0.08" />}
        </svg>
    )
}