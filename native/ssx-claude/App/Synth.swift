// SSX's sound: index.jsx calls audioController directly (tones, sweeps, noise
// bursts, the wind and carve beds, the three per-mountain music beds), and
// SSXStage makes the same calls through SSXAudio. This is that controller on
// RetroKit's SynthEngine (the AudioController.js port). No audio assets.

import Foundation
import RetroKitApp

final class Synth: SynthEngine, SSXAudio {
    // AudioController.js TRACKS: three original big-beat beds, one per mountain
    static let BEDS: [String: Bed] = [
        // "SIGNAL HILL" — E-minor day drive
        "ssxDay": Bed(step: 0.115,
            lead: [64, 0, 67, 0, 71, 0, 67, 0, 69, 0, 67, 0, 64, 0, 0, 0, 64, 0, 67, 0, 71, 0, 74, 0, 76, 0, 74, 0, 71, 0, 67, 0],
            bass: [40, 0, 40, 0, 47, 0, 40, 0, 45, 0, 45, 0, 43, 0, 40, 0, 40, 0, 40, 0, 47, 0, 40, 0, 45, 0, 47, 0, 50, 0, 47, 0],
            perc: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1, 2, 0, 1, 2]),
        // "NEON ASCENT" — A-minor with a b2 grind
        "ssxNight": Bed(step: 0.13,
            lead: [69, 0, 72, 0, 75, 0, 73, 0, 72, 0, 69, 0, 0, 68, 0, 69, 69, 0, 72, 0, 75, 0, 77, 0, 76, 0, 75, 0, 72, 0, 0, 0],
            bass: [45, 0, 45, 0, 45, 0, 48, 0, 44, 0, 44, 0, 41, 0, 44, 0, 45, 0, 45, 0, 45, 0, 48, 0, 41, 0, 41, 0, 44, 0, 45, 0],
            perc: [1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 1, 2, 1, 2]),
        // "LONG SHADOW" — half-time D-minor
        "ssxDusk": Bed(step: 0.145,
            lead: [74, 0, 0, 77, 0, 0, 81, 0, 79, 0, 0, 77, 0, 0, 74, 0, 74, 0, 0, 79, 0, 0, 83, 0, 81, 0, 0, 79, 0, 77, 0, 0],
            bass: [38, 0, 0, 0, 45, 0, 0, 0, 36, 0, 0, 0, 38, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 38, 0, 0, 0],
            perc: [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0]),
    ]

    init() { super.init() }

    private func wave(_ w: SSXWave) -> Wave {
        switch w { case .square: return .square; case .sawtooth: return .sawtooth; case .triangle: return .triangle; case .sine: return .sine }
    }
    func playTone(_ f: Double, _ d: Double, _ w: SSXWave, _ vol: Double, _ delay: Double) { tone(f, d, wave(w), vol, delay) }
    func playSweep(_ f0: Double, _ f1: Double, _ d: Double, _ w: SSXWave, _ vol: Double) { sweep(f0, f1, d, wave(w), vol) }
    func playNoise(_ d: Double, _ vol: Double) { noise(d, vol) }
    func playFilteredNoise(_ d: Double, _ vol: Double, _ freq: Double, _ delay: Double) { filteredNoise(d, vol, freq, delay) }
    func duckMusic(_ to: Double, _ hold: Double) { duck(to, hold) }
    func playFanfare() { playFanfare(music: true, bus: 1) }
    func playDeath() { playDeath(music: false, bus: 1) }
    func startMusic(_ track: String) {
        guard let b = Synth.BEDS[track] else { stopMusic(); return }
        playBed(track, b)
    }
    func setMusicLevel(_ level: Double) { musicLevel = max(0, min(1, level)) }
    func setMusicStep(_ sec: Double) { setStep(sec) }
    // the two persistent beds: slot 1 = wind (320 Hz at rest), slot 0 = the carve noise (300 Hz)
    func hasWindBed() -> Bool { hasLoop(1) }
    func startLoopWind(_ maxGain: Double) { startLoop(1, maxGain: maxGain, cutoff: 320) }
    func setLoopWind(_ gain: Double, _ cutoff: Double) { setLoop(1, gain: gain, cutoff: cutoff) }
    func stopLoopWind() { stopLoop(1) }
    func hasNoiseBed() -> Bool { hasLoop(0) }
    func startLoopNoise(_ maxGain: Double) { startLoop(0, maxGain: maxGain, cutoff: 300) }
    func setLoopNoise(_ gain: Double, _ cutoff: Double) { setLoop(0, gain: gain, cutoff: cutoff) }
    func stopLoopNoise() { stopLoop(0) }
}
