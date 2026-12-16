// banners.js — the banner queue (#7887 item 5). One banner reads on the
// line at a time: close-together events (descent + block crack + room
// arrive) queue in sequence instead of stacking into overlapping lines —
// the old stack's age drift compressed the 11px line spacing toward ~3.5px
// near expiry while scale-2 glyphs are ~10px tall, so a burst garbled.
// Pure, no DOM: the timing law is pinnable offline in whipcandlecheck
// section 17, against the same code the tab runs.
//
// The laws (literal, audited by the check — it may not import these numbers):
//   - a lone banner reads BANNER_TTL painted frames, then the line is silent
//   - with banners waiting, the one on the line reads DRAINED_TTL frames so
//     a burst turns over instead of garbling; the last of a burst reads full
//   - the waiting stack is capped at QUEUE_CAP; the oldest falls out first

export const BANNER_TTL = 70
export const DRAINED_TTL = 44
export const QUEUE_CAP = 5

export const makeBanners = () => ({ active: null, queue: [] })

export const pushBanner = (bs, msg, col) => {
    bs.queue.push({ msg, col })
    if (bs.queue.length > QUEUE_CAP) bs.queue.shift()
}

// One painted frame: advance (or pop) the banner on the line, return it or
// null. The active banner's ttl counts down; at zero it falls off and the
// next waiting banner pops in the same frame — two banners never share a
// frame, so two lines never overlap.
export const tickBanners = (bs) => {
    if (bs.active && --bs.active.ttl > 0) return bs.active
    bs.active = null
    if (!bs.queue.length) return null
    const next = bs.queue.shift()
    next.ttl = bs.queue.length ? DRAINED_TTL : BANNER_TTL
    bs.active = next
    return bs.active
}

export const clearBanners = (bs) => { bs.active = null; bs.queue.length = 0 }