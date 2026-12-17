// SSX art.js, part 4: the hero rider (#548, #620) — placeholder until the
// skinned KayKit body is ported.

import Foundation
import MiniThree
#if canImport(SSXCore)
import SSXCore
#endif

final class HeroRig {}
let REACH_ARM: [String: String] = ["grab": "l", "grabFlat": "l", "grabNose": "l", "grabSalis": "l", "grabIndy": "r", "grabMethod": "r"]
func attachHero(_ rig: RiderRig, url: URL, color: Int, id: Int) {}
func blendHero(_ h: HeroRig, _ pose: String, _ tick: Int) {}
func weldBoots(_ rig: RiderRig, _ h: HeroRig) {}
func solveGrabHand(_ rig: RiderRig, _ h: HeroRig, _ side: String) {}
