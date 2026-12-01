// padCross.jsx — the moulded d-pad VISUAL (#4323).
//
// The legacy pad drew the d-pad as four separate rounded pills with thin
// outline arrows; at thumb size that read as "four poor-looking arrows", not
// a d-pad. Real controller d-pads (#4320's reference frame) are ONE moulded
// plus over a circular well, with direction hints embossed near the tips and
// each arm sinking under the thumb. This module draws exactly that, in the
// glass language of padSkin.js: faint bright fill, thin white ring, a top
// sheen, and the family's pressed law (the pushed arm brightens, the whole
// body sinks slightly and fades back).
//
// PURE VISUAL. The touch zone stays whatever it was (the whole box, dirsFrom
// — #1221 law); nothing here binds events or reads state beyond the `held`
// callback it is handed. vpadcheck/vpadboot selectors (data-vc="dpad") live
// on the parent box, untouched.

// One plus with rounded tips, centred in a 100×100 viewBox.
//   a = arm half-width, R = tip-corner radius, r = inner (re-entrant) radius.
// Clockwise from the top tip's left corner. Module-internal (react-refresh:
// this file exports components only); padtypecheck pins the shape at source.
function crossPath(a = 19, R = 7, r = 2.5) {
    const s = 50 - a
    const S = 50 + a
    return [
        `M ${s + R} 0`,
        `L ${S - R} 0`, `Q ${S} 0 ${S} ${R}`,
        `L ${S} ${s - r}`, `Q ${S} ${s} ${S + r} ${s}`,
        `L ${100 - R} ${s}`, `Q 100 ${s} 100 ${s + R}`,
        `L 100 ${S - R}`, `Q 100 ${S} ${100 - R} ${S}`,
        `L ${S + r} ${S}`, `Q ${S} ${S} ${S} ${S + r}`,
        `L ${S} ${100 - R}`, `Q ${S} 100 ${S - R} 100`,
        `L ${s + R} 100`, `Q ${s} 100 ${s} ${100 - R}`,
        `L ${s} ${S + r}`, `Q ${s} ${S} ${s - r} ${S}`,
        `L ${R} ${S}`, `Q 0 ${S} 0 ${S - R}`,
        `L 0 ${s + R}`, `Q 0 ${s} ${R} ${s}`,
        `L ${s - r} ${s}`, `Q ${s} ${s} ${s} ${s - r}`,
        `L ${s} ${R}`, `Q ${s} 0 ${s + R} 0`,
        'Z',
    ].join(' ')
}

// held(code) -> boolean, same contract as VirtualControls' isHeld.
// size = box px (square), arm = the cross arm thickness in px (as before).
export function CrossVisual({ size, arm, held }) {
    const a = Math.max(13, Math.min(24, (arm / size) * 50))
    const R = +(a * 0.34).toFixed(2)
    const r = +(a * 0.13).toFixed(2)
    const body = crossPath(a, R, r)
    const up = held('ArrowUp')
    const dn = held('ArrowDown')
    const lf = held('ArrowLeft')
    const rt = held('ArrowRight')
    const some = up || dn || lf || rt
    const w = Math.round(size)
    const half = +(a - 1).toFixed(2)
    return (
        <svg
            data-vc="dpadcross"
            width={w}
            height={w}
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 transition-all duration-150"
            style={{ transform: some ? 'scale(0.97)' : undefined, filter: some ? 'brightness(1.18)' : undefined }}
        >
            <defs>
                <linearGradient id="padcross-sheen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="rgba(255,255,255,0.22)" />
                    <stop offset="1" stopColor="rgba(255,255,255,0.07)" />
                </linearGradient>
            </defs>
            {/* the well the cross sits in — grounds it like a gamepad shell */}
            <circle cx="50" cy="50" r="49" fill="rgba(0,0,0,0.28)" stroke="rgba(255,255,255,0.10)" strokeWidth="1" />
            {/* one moulded body */}
            <path d={body} fill="url(#padcross-sheen)" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />
            {/* per-arm press: the pushed arm brightens (GLASS pressed fill) */}
            <rect x={50 - half} y={1} width={half * 2} height={49.5} rx={R} fill="#fff" opacity={up ? 0.30 : 0} style={{ transition: 'opacity 150ms' }} />
            <rect x={50 - half} y={49.5} width={half * 2} height={49.5} rx={R} fill="#fff" opacity={dn ? 0.30 : 0} style={{ transition: 'opacity 150ms' }} />
            <rect x={1} y={50 - half} width={49.5} height={half * 2} rx={R} fill="#fff" opacity={lf ? 0.30 : 0} style={{ transition: 'opacity 150ms' }} />
            <rect x={49.5} y={50 - half} width={49.5} height={half * 2} rx={R} fill="#fff" opacity={rt ? 0.30 : 0} style={{ transition: 'opacity 150ms' }} />
            {/* centre dimple, like the pivot moulding on a real d-pad */}
            <circle cx="50" cy="50" r={+(a * 0.45).toFixed(2)} fill="rgba(0,0,0,0.16)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            {/* embossed direction chevrons near the tips */}
            <g fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M 43 15.5 L 50 8.5 L 57 15.5" stroke="#fff" opacity={up ? 0.95 : 0.55} />
                <path d="M 43 84.5 L 50 91.5 L 57 84.5" stroke="#fff" opacity={dn ? 0.95 : 0.55} />
                <path d="M 15.5 43 L 8.5 50 L 15.5 57" stroke="#fff" opacity={lf ? 0.95 : 0.55} />
                <path d="M 84.5 43 L 91.5 50 L 84.5 57" stroke="#fff" opacity={rt ? 0.95 : 0.55} />
            </g>
        </svg>
    )
}
