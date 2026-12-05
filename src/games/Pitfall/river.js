// PITFALL river — the croc-contact verdict (#4921, varied crossings).
//
// Crowded gangs (1–7 crocs, centers ≥40px apart) overlap their 26px reach
// zones, so "what does this position earn?" must be taken over ALL backs in
// reach, not the first one the array happens to offer: mount the nearest
// surfaced back, drown only when none is up. The game and the harness share
// this one function — the verdict the player gets is the verdict the check
// audits.

export const CROC_REACH = 26

// crocs: live croc objects {x, sinking, submerged}. x: the swimmer's position.
// Returns { mount, fatal } — at most one of them is truthy.
export function pickMount(crocs, x, reach = CROC_REACH) {
    let mount = null
    let anySubmerged = false
    for (const c of crocs) {
        if (Math.abs(x - c.x) >= reach) continue
        if (c.submerged) { anySubmerged = true; continue }
        if (!c.sinking && (!mount || Math.abs(x - c.x) < Math.abs(x - mount.x))) mount = c
    }
    return { mount, fatal: !mount && anySubmerged }
}
