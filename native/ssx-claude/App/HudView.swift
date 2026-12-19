// The HUD and the menus, after index.jsx's JSX: the play strip (score, heat,
// pop, air line, countdown, instructor card, speed / rank / clock, trick
// meter), the heat-end and warmup cards, the title card with its mode chips,
// the character select, the result screen, plus the native pause card and the
// touch buttons. Sizes are the web's CSS px scaled by the window height.

import SwiftUI

private extension Color {
    init(hex: Int, _ a: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255, opacity: a)
    }
    static let cyan50 = Color(hex: 0xecfeff), cyan100 = Color(hex: 0xcffafe), cyan200 = Color(hex: 0xa5f3fc)
    static let cyan300 = Color(hex: 0x67e8f9), cyan400 = Color(hex: 0x22d3ee), cyan950 = Color(hex: 0x083344)
    static let yellow200 = Color(hex: 0xfef08a), yellow300 = Color(hex: 0xfde047), orange300 = Color(hex: 0xfdba74)
    static let fuchsia300 = Color(hex: 0xf0abfc), fuchsia400 = Color(hex: 0xe879f9), red400 = Color(hex: 0xf87171)
}

private struct Tile: ViewModifier {
    var k: CGFloat, px: CGFloat = 12, py: CGFloat = 6, fill = 0.45, border = Color.cyan300.opacity(0.3)
    func body(content: Content) -> some View {
        content.padding(.horizontal, px * k).padding(.vertical, py * k)
            .background(Color.black.opacity(fill))
            .overlay(RoundedRectangle(cornerRadius: 4 * k).stroke(border, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 4 * k))
    }
}

private func mono(_ px: CGFloat, _ k: CGFloat, _ w: Font.Weight = .regular) -> Font { .system(size: px * k, weight: w, design: .monospaced) }

struct RootView: View {
    /// -shot: the HUD alone over a clear ground (ImageRenderer cannot draw the Metal view)
    var capture = false
    @EnvironmentObject var model: GameModel
    @State private var msg = 0
    @State private var blink = false
    private let msgTimer = Timer.publish(every: 2.6, on: .main, in: .common).autoconnect()
    private let blinkTimer = Timer.publish(every: 0.5, on: .main, in: .common).autoconnect()

    static let MESSAGES = [
        "TRICKS FILL THE BOOST · BOOST WINS",
        "SPACE CROUCH & OLLIE · RELEASE OFF A LIP",
        "↑ TUCK FOR SPEED · ↓ SCRUB TO CHECK",
        "X GRAB · Z/C FLIP · SHIFT BOOST",
        "CHAINS PAY UP TO x4",
        "FULL METER AT TAKEOFF = OVER!! DOUBLE POINTS",
        "THREE HEATS · PRESS 2 SHOWOFF · 3 FREERIDE",
    ]
    #if os(tvOS)
    static let PRESS = "PRESS TO START"
    #elseif os(iOS)
    static let PRESS = "TAP TO START"
    #else
    static let PRESS = "PRESS ANY KEY OR TAP"
    #endif

    var body: some View {
        GeometryReader { geo in
            let k = max(0.7, min(2.6, geo.size.height / 720))
            ZStack {
                if !capture {
                    Color.black
                    MetalView(model: model)
                    #if !os(tvOS)
                    steerSurface
                    #endif
                }
                if model.ui.screen == "play" { play(k).allowsHitTesting(false) }
                #if os(iOS)
                if model.ui.screen == "play" && !model.ui.paused { touchPad(k) }
                #endif
                if model.ui.screen == "attract" { attract(k) }
                if model.ui.screen == "select" { select(k) }
                if model.ui.screen == "over", let r = model.ui.result { over(r, k).allowsHitTesting(false) }
                if model.ui.paused { pausedCard(k) }
                if !model.checkLines.isEmpty { check(k).allowsHitTesting(false) }
                if let f = model.failure { Text(f).font(mono(20, k, .bold)).foregroundStyle(.red) }
            }
        }
        .ignoresSafeArea()
        .onReceive(msgTimer) { _ in msg = (msg + 1) % RootView.MESSAGES.count }
        .onReceive(blinkTimer) { _ in blink.toggle() }
        #if os(tvOS)
        .onExitCommand(perform: model.ui.screen == "attract" && !model.ui.paused ? nil : { model.back() })
        #endif
        #if os(iOS)
        .statusBarHidden(true)
        .persistentSystemOverlays(.hidden)
        #endif
    }

    // a drag anywhere IS the analog stick (index.jsx: 64 px = the full edge); a tap is the web's tap
    #if !os(tvOS)
    private var steerSurface: some View {
        Color.clear.contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0)
                .onChanged { v in
                    if model.ui.screen == "play" { model.pad.touchSteer = max(-1, min(1, Double(v.translation.width) / 64)) }
                }
                .onEnded { v in
                    model.pad.touchSteer = nil
                    if abs(v.translation.width) < 8 && abs(v.translation.height) < 8 { model.tap() }
                })
    }
    #endif

    // ---- play ----
    private func play(_ k: CGFloat) -> some View {
        let h = model.hud
        return ZStack {
            Color.cyan100.opacity(h.flash).blendMode(.screen)
            VStack {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text("SCORE").font(mono(9, k)).tracking(1 * k).opacity(0.7)
                        Text(h.score).font(mono(24, k, .black)).foregroundStyle(Color.yellow200)
                        Text(h.mult).font(mono(14, k, .bold)).foregroundStyle(Color.orange300).opacity(h.multOn ? 1 : 0.35)
                    }
                    .foregroundStyle(Color.cyan50).modifier(Tile(k: k))
                    Spacer()
                    VStack(alignment: .trailing, spacing: 4 * k) {
                        VStack(alignment: .trailing, spacing: 0) {
                            Text("SPEED").font(mono(9, k)).tracking(1 * k).opacity(0.7)
                            HStack(alignment: .firstTextBaseline, spacing: 2 * k) {
                                Text(h.speed).font(mono(24, k, .black))
                                Text("km/h").font(mono(10, k))
                            }
                        }.modifier(Tile(k: k))
                        Text(h.rank).font(mono(14, k)).modifier(Tile(k: k, py: 4))
                        Text(h.clock).font(mono(14, k)).modifier(Tile(k: k, py: 4))
                    }
                    .foregroundStyle(.white)
                }
                Spacer()
            }
            .padding(.horizontal, 14 * k).padding(.top, 18 * k)

            VStack(spacing: 0) {
                Text(h.heat).font(mono(11, k)).tracking(1.2 * k).foregroundStyle(Color.cyan100).modifier(Tile(k: k, py: 4))
                if model.ui.watching {
                    Text("WATCHING — THIS IS THE PROVEN LINE · ANY INPUT TAKES OVER")
                        .font(mono(11, k, .bold)).tracking(1 * k).foregroundStyle(Color(hex: 0x022c22))
                        .padding(.horizontal, 12 * k).padding(.vertical, 4 * k)
                        .background(Capsule().fill(Color(hex: 0x10b981, 0.9))).padding(.top, 6 * k)
                }
                Text(h.pop).font(mono(20, k, .black)).foregroundStyle(Color.fuchsia300)
                    .shadow(color: Color(hex: 0xff00ff), radius: 7 * k).shadow(color: .black, radius: 0, x: 2 * k, y: 2 * k)
                    .opacity(h.popOn ? 1 : 0).animation(.easeOut(duration: 0.3), value: h.popOn).padding(.top, 8 * k)
                Text(h.air).font(mono(h.airNamed ? 14 : 12, k, h.airNamed ? .bold : .regular)).tracking(h.airNamed ? 2 * k : 4 * k)
                    .foregroundStyle(h.airNamed ? Color.yellow200 : Color.cyan200)
                    .opacity(h.airOn ? 1 : 0).animation(.easeOut(duration: 0.15), value: h.airOn).padding(.top, 4 * k)
                Spacer()
            }
            .padding(.top, 18 * k)

            // the countdown
            GeometryReader { g in
                Text(h.count).font(.system(size: 96 * k, weight: .black, design: .rounded)).italic()
                    .foregroundStyle(Color.yellow300)
                    .shadow(color: Color(hex: 0xb0147a), radius: 0, x: 4 * k, y: 4 * k).shadow(color: .black.opacity(0.9), radius: 13 * k)
                    .opacity(h.countOn ? 1 : 0).animation(.easeOut(duration: 0.1), value: h.countOn)
                    .position(x: g.size.width / 2, y: g.size.height * 0.42)
                // the instructor's card
                VStack(spacing: 2 * k) {
                    Text("INSTRUCTOR").font(mono(8, k)).tracking(3 * k).foregroundStyle(Color.cyan300.opacity(0.7))
                    Text(h.coach).font(mono(11, k)).tracking(1.2 * k).foregroundStyle(Color.cyan50).multilineTextAlignment(.center)
                }
                .modifier(Tile(k: k, px: 16, py: 8, fill: 0.6, border: Color.cyan300.opacity(0.4)))
                .frame(maxWidth: g.size.width * 0.92)
                .opacity(h.coachOn ? 1 : 0).animation(.easeOut(duration: 0.3), value: h.coachOn)
                .position(x: g.size.width / 2, y: g.size.height * 0.2)
            }

            // the trick meter
            VStack(spacing: 4 * k) {
                Spacer()
                Text("TRICK METER · FULL ARMS OVER").font(mono(9, k)).tracking(2.2 * k).foregroundStyle(Color.cyan200.opacity(0.7))
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: 4 * k).fill(Color.black.opacity(0.5))
                    LinearGradient(colors: [.cyan400, .fuchsia400], startPoint: .leading, endPoint: .trailing)
                        .frame(width: 256 * k * max(0, min(1, h.meter / 100)))
                }
                .frame(width: 256 * k, height: 12 * k)
                .clipShape(RoundedRectangle(cornerRadius: 4 * k))
                .overlay(RoundedRectangle(cornerRadius: 4 * k).stroke(Color.cyan300.opacity(0.3), lineWidth: 1))
                Text("OVER!!").font(mono(12, k, .black)).tracking(1.2 * k).foregroundStyle(Color.yellow300).opacity(h.meterFull)
            }
            .padding(.bottom, 70 * k)

            if let he = model.ui.heatEnd { heatEndCard(he, k) }
            if let w = model.ui.warm { warmCard(w, k) }
        }
        .font(mono(12, k))
    }

    private func rowsView(_ rows: [SSXStandingRow], _ k: CGFloat, size: CGFloat, nameW: CGFloat) -> some View {
        VStack(spacing: 2 * k) {
            ForEach(Array(rows.enumerated()), id: \.offset) { i, row in
                HStack(spacing: 8 * k) {
                    Text("P\(i + 1)").opacity(0.6).frame(width: 24 * k, alignment: .trailing)
                    Text(row.name).foregroundStyle(row.you ? Color.yellow300 : Color(hex: row.color)).frame(width: nameW * k, alignment: .leading)
                    Spacer(minLength: 8 * k)
                    Text("\(row.pts)").monospacedDigit()
                }
                .font(mono(size, k, row.you ? .bold : .regular)).foregroundStyle(row.you ? Color.yellow300 : Color.cyan100)
            }
        }
    }

    private func heatEndCard(_ he: SSXHeatEnd, _ k: CGFloat) -> some View {
        VStack(spacing: 4 * k) {
            Text("HEAT \(he.heat + 1)/\(HEATS) — STANDINGS").font(mono(10, k)).tracking(3 * k).foregroundStyle(Color.cyan300.opacity(0.8))
            Text("YOU FINISHED P\(he.place) · +\(PLACE_PTS[min(5, max(0, he.place - 1))]) PTS").font(mono(14, k, .bold)).foregroundStyle(Color.yellow300).padding(.bottom, 4 * k)
            rowsView(he.rows, k, size: 12, nameW: 70)
            Text(he.heat + 1 >= HEATS ? "THE FIELD RIDES OUT — TOURNEY DECIDES" : "NEXT HEAT LOADING…").font(mono(9, k)).tracking(1.2 * k).foregroundStyle(Color.cyan200.opacity(0.5)).padding(.top, 4 * k)
        }
        .frame(minWidth: 256 * k).fixedSize()
        .modifier(Tile(k: k, px: 24, py: 16, fill: 0.75, border: Color.cyan300.opacity(0.4)))
    }

    private func warmCard(_ w: SSXWarm, _ k: CGFloat) -> some View {
        VStack(spacing: 8 * k) {
            Text("WARMUP COMPLETE").font(mono(14, k, .black)).tracking(4 * k).foregroundStyle(Color.yellow300)
            Text("\(w.tricks) TRICKS · \(w.crashes) BAILS · \(jsNum(w.score)) PTS").font(mono(12, k)).foregroundStyle(Color.cyan100)
            Text("HEAT 1 AHEAD — NOTHING FROM THIS RIDE IS BANKED").font(mono(9, k)).tracking(1.2 * k).foregroundStyle(Color.cyan200.opacity(0.6))
        }
        .modifier(Tile(k: k, px: 24, py: 16, fill: 0.75, border: Color.cyan300.opacity(0.4)))
    }

    // ---- the title card ----
    private func attract(_ k: CGFloat) -> some View {
        ZStack {
            Color.black.opacity(0.55).allowsHitTesting(false)
            VStack(spacing: 0) {
                ZStack {
                    Text("SSX").foregroundStyle(Color(hex: 0xb0147a)).offset(x: 4 * k)
                    Text("SSX").foregroundStyle(Color(hex: 0x1490b0)).offset(x: -4 * k)
                    Text("SSX").foregroundStyle(.white).shadow(color: .black, radius: 15 * k, y: 12 * k)
                }
                .font(.system(size: 60 * k, weight: .black)).italic().padding(.bottom, 24 * k)
                Text(model.hud.pop).font(.system(size: 24 * k, weight: .black)).italic().foregroundStyle(Color.yellow300)
                    .shadow(color: Color(hex: 0xff00ff), radius: 9 * k)
                    .opacity(model.hud.aPopOn ? 1 : 0).frame(height: 30 * k).padding(.bottom, 12 * k)
                Text(RootView.MESSAGES[msg]).font(mono(14, k)).foregroundStyle(Color.cyan100.opacity(0.8)).padding(.bottom, 24 * k)
                Text(RootView.PRESS).font(mono(18, k, .bold)).foregroundStyle(Color.yellow300).opacity(blink ? 1 : 0.45)
                HStack(spacing: 8 * k) {
                    chip("1 RACE", k) { model.key(.confirm) }
                    chip("2 SHOWOFF", k) { model.key(.digit2) }
                    chip("3 FREERIDE", k) { model.key(.digit3) }
                }
                .padding(.top, 12 * k)
                #if !os(tvOS) && !os(iOS)
                Text("Y — WATCH THE PROVEN ROUTE").font(mono(12, k)).tracking(1.2 * k).foregroundStyle(Color.cyan200.opacity(0.5)).padding(.top, 8 * k)
                #endif
            }
        }
    }

    private func chip(_ label: String, _ k: CGFloat, _ act: @escaping () -> Void) -> some View {
        Button(action: act) {
            Text(label).font(mono(11, k, .bold)).tracking(1.2 * k).foregroundStyle(Color.cyan100)
                .modifier(Tile(k: k, px: 12, py: 6, border: Color.cyan300.opacity(0.4)))
        }
        .buttonStyle(.plain)
        #if os(tvOS)
        .focusable(false)
        #endif
    }

    // ---- the character select ----
    private func select(_ k: CGFloat) -> some View {
        let sel = model.ui.selIdx
        let r = ROSTER[sel]
        let locked = !model.ui.unlocked.contains(sel)
        return ZStack {
            Color.black.opacity(0.7)
            VStack(spacing: 8 * k) {
                Text("CHARACTER SELECT").font(mono(10, k)).tracking(4 * k).foregroundStyle(Color.cyan300.opacity(0.8))
                Text(r.name).font(mono(24, k, .black)).tracking(2.4 * k).foregroundStyle(Color.yellow300).shadow(color: .black, radius: 0, x: 2 * k, y: 2 * k)
                Text(r.klass).font(mono(10, k)).tracking(3 * k).foregroundStyle(Color.cyan200.opacity(0.7))
                if locked { Text("LOCKED — EARN: \(r.earn ?? "")").font(mono(10, k)).tracking(2 * k).foregroundStyle(Color.yellow300) }
                HStack(alignment: .top, spacing: 8 * k) {
                    ForEach(0..<ROSTER.count, id: \.self) { i in card(i, k) }
                }
                .padding(.top, 4 * k)
                Text(selectHint).font(mono(9, k)).tracking(3 * k).foregroundStyle(Color.cyan200.opacity(0.6)).padding(.top, 4 * k)
            }
        }
    }

    private var selectHint: String {
        let m = model.ui.pendingMode
        let tail = m != "race" ? " · \(m == "showoff" ? "SHOWOFF" : "FREERIDE")" : ""
        #if os(tvOS)
        return "← → BROWSE · CLICK RIDE · MENU BACK" + tail
        #elseif os(iOS)
        return "TAP A RIDER" + tail
        #else
        return "← → BROWSE · SPACE RIDE · ESC BACK" + tail
        #endif
    }

    private func card(_ i: Int, _ k: CGFloat) -> some View {
        let r = ROSTER[i]
        let locked = !model.ui.unlocked.contains(i)
        let on = i == model.ui.selIdx
        let stats: [(String, Double)] = [("SPD", r.stats.top), ("SPN", r.stats.spin), ("TCK", r.stats.tuck)]
        return VStack(alignment: .leading, spacing: 2 * k) {
            HStack(spacing: 6 * k) {
                RoundedRectangle(cornerRadius: 2 * k).fill(Color(hex: RIDER_COLORS[i])).frame(width: 10 * k, height: 10 * k)
                Text(r.name).font(mono(11, k, .bold)).tracking(0.6 * k).foregroundStyle(on ? Color.yellow200 : Color.cyan100)
            }
            Text(r.klass).font(mono(8, k)).tracking(1.4 * k).foregroundStyle(Color.cyan200.opacity(0.6)).lineLimit(1).minimumScaleFactor(0.6)
            ForEach(stats, id: \.0) { lab, v in
                HStack(spacing: 4 * k) {
                    Text(lab).font(mono(7, k)).foregroundStyle(Color.cyan200.opacity(0.6)).frame(width: 26 * k, alignment: .leading)
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color.black.opacity(0.6))
                            LinearGradient(colors: [.cyan400, .fuchsia400], startPoint: .leading, endPoint: .trailing)
                                .frame(width: g.size.width * max(0.06, min(1, (v - 0.94) / 0.14))).clipShape(Capsule())
                        }
                    }
                    .frame(height: 4 * k)
                }
            }
            if locked {
                Text("LOCKED — EARN: \(r.earn ?? "")").font(mono(7, k)).foregroundStyle(Color.yellow300.opacity(0.9))
                    .fixedSize(horizontal: false, vertical: true).padding(.top, 4 * k)
            }
        }
        .frame(width: 96 * k, alignment: .leading)
        .padding(.horizontal, 8 * k).padding(.vertical, 6 * k)
        .background(locked ? Color.black.opacity(0.6) : on ? Color.cyan950.opacity(0.8) : Color.black.opacity(0.6))
        .overlay(RoundedRectangle(cornerRadius: 4 * k).stroke(locked ? Color.cyan300.opacity(0.15) : on ? Color.yellow300 : Color.cyan300.opacity(0.3), lineWidth: on && !locked ? 1.5 : 1))
        .clipShape(RoundedRectangle(cornerRadius: 4 * k))
        .shadow(color: !locked && on ? Color.yellow300.opacity(0.35) : .clear, radius: 6 * k)
        .opacity(locked ? (on ? 0.8 : 0.55) : 1)
        #if !os(tvOS)
        .onTapGesture { model.tapCard(i) }
        #endif
    }

    // ---- the result ----
    private func over(_ r: SSXResult, _ k: CGFloat) -> some View {
        let good = r.end == "win" || r.end == "done"
        let title = r.end == "win" ? "MOUNTAIN CHAMPION" : r.end == "time" ? "TIME UP" : r.end == "done" ? "RUN BANKED" : "THE FIELD TOOK IT"
        return ZStack {
            Color.black.opacity(0.7)
            VStack(spacing: 0) {
                Text(title).font(mono(36, k, .black)).foregroundStyle(good ? Color.yellow300 : Color.red400).padding(.bottom, 4 * k)
                Text(r.why).font(mono(18, k)).padding(.bottom, 12 * k)
                Text("tricks banked: \(r.tricks) · bails: \(r.crashes)" + (r.mode != "freeride" ? " · best finish P\(r.place)" : ""))
                    .font(mono(14, k)).foregroundStyle(Color.cyan200.opacity(0.8)).padding(.bottom, 16 * k)
                if !r.earned.isEmpty {
                    VStack(spacing: 2 * k) {
                        Text("NEW RIDER\(r.earned.count > 1 ? "S" : "") EARNED").font(mono(9, k)).tracking(3 * k).foregroundStyle(Color.yellow200.opacity(0.8))
                        Text("\(r.earned.joined(separator: " · ")) \(r.earned.count > 1 ? "JOIN" : "JOINS") THE CIRCUIT").font(mono(18, k, .black)).foregroundStyle(Color.yellow300)
                    }
                    .modifier(Tile(k: k, px: 20, py: 8, fill: 0.5, border: Color.yellow300.opacity(0.7))).opacity(blink ? 1 : 0.6).padding(.bottom, 12 * k)
                }
                if let rows = r.standings {
                    VStack(spacing: 4 * k) {
                        Text("FINAL STANDINGS").font(mono(9, k)).tracking(3 * k).opacity(0.7)
                        rowsView(rows, k, size: 14, nameW: 84)
                        if let hs = r.heats, !hs.isEmpty {
                            Text("EACH HEAT " + hs.map { "P\($0)" }.joined(separator: " · ")).font(mono(10, k)).tracking(1.2 * k).opacity(0.7).padding(.top, 4 * k)
                        }
                    }
                    .frame(width: 230 * k)
                    .modifier(Tile(k: k, px: 20, py: 12)).padding(.bottom, 16 * k)
                }
                Text(overPrompt).font(mono(16, k, .bold)).opacity(blink ? 1 : 0.45)
            }
            .foregroundStyle(Color.cyan50)
        }
    }
    private var overPrompt: String {
        #if os(tvOS)
        return "PRESS TO CONTINUE"
        #else
        return "TAP / PRESS ANY KEY"
        #endif
    }

    // ---- native: the pause card ----
    private func pausedCard(_ k: CGFloat) -> some View {
        ZStack {
            Color.black.opacity(0.6).allowsHitTesting(false)
            VStack(spacing: 14 * k) {
                Text("PAUSED").font(mono(36, k, .black)).foregroundStyle(Color.yellow300)
                HStack(spacing: 10 * k) {
                    chip("RESUME", k) { model.key(.pause) }
                    chip("QUIT TO TITLE", k) { model.quit() }
                }
                Text(pauseHint).font(mono(10, k)).tracking(2 * k).foregroundStyle(Color.cyan200.opacity(0.6))
            }
        }
    }
    private var pauseHint: String {
        #if os(tvOS)
        return "MENU AGAIN QUITS TO THE TITLE"
        #elseif os(iOS)
        return ""
        #else
        return "/ OR P RESUMES · ESC QUITS TO THE TITLE"
        #endif
    }

    // ---- -selfcheck YES ----
    private func check(_ k: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 2 * k) {
            ForEach(Array(model.checkLines.enumerated()), id: \.offset) { _, l in
                Text(l).font(mono(11, k, .bold)).foregroundStyle(l.hasPrefix("MATCH") ? Color.green : l.hasPrefix("SELF") ? Color.yellow300 : Color.red)
            }
        }
        .modifier(Tile(k: k, fill: 0.8))
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading).padding(12 * k)
    }

    // ---- touch: the trick buttons (the drag surface under them steers) ----
    #if os(iOS)
    private func hold(_ label: String, _ k: CGFloat, _ set: @escaping (Bool) -> Void) -> some View {
        Text(label).font(mono(13, k, .bold)).foregroundStyle(Color.cyan50)
            .frame(width: 74 * k, height: 74 * k)
            .background(Circle().fill(Color.black.opacity(0.4)))
            .overlay(Circle().stroke(Color.cyan300.opacity(0.5), lineWidth: 1.5))
            .contentShape(Circle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { _ in set(true) }.onEnded { _ in set(false) })
    }
    private func touchPad(_ k: CGFloat) -> some View {
        let p = model.pad
        return VStack {
            HStack {
                Spacer()
                chip("II", k) { model.key(.pause) }
                chip(model.ui.watching ? "WATCHING" : "WATCH", k) { model.key(.watch) }
            }
            .padding(.top, 150 * k).padding(.trailing, 14 * k)
            Spacer()
            HStack(alignment: .bottom, spacing: 10 * k) {
                VStack(spacing: 10 * k) {
                    hold("TUCK", k) { p.touch.tuck = $0 }
                    hold("SCRUB", k) { p.touch.scrub = $0 }
                }
                Spacer()
                VStack(spacing: 10 * k) {
                    HStack(spacing: 10 * k) {
                        hold("FLIP", k) { p.touch.flip = $0 ? 1 : 0 }
                        hold("GRAB", k) { p.touch.grab = $0 }
                    }
                    HStack(spacing: 10 * k) {
                        hold("BST", k) { p.touch.boost = $0 }
                        hold("JUMP", k) { p.touch.jump = $0 }
                    }
                }
            }
            .padding(.horizontal, 22 * k).padding(.bottom, 22 * k)
        }
    }
    #endif
}
