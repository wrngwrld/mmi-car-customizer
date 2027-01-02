import Foundation
import Observation

/// Between the adapter and the MMI. Only the app asks the adapter; the MMI, which thinks it speaks with an ELM327, is told what the app knows. So the two never get in each other's way: finding
/// the car can take longer than the MMI waits for an answer (seen in an A4 with v1.10-beta9).
@MainActor @Observable public final class Engine {
    public enum Car: Sendable { case unknown, silent, answers }
    public private(set) var car = Car.unknown
    public private(set) var values: [Reading: Double] = [:]
    public private(set) var most: [Reading: Double] = [:]
    public private(set) var can: Set<Int> = []
    public private(set) var mmi = false
    /// since when a recording runs
    public private(set) var records: Date?
    @ObservationIgnored private var tape: Recording?
    @ObservationIgnored public private(set) var log: [String] = []
    @ObservationIgnored public private(set) var refused = 0
    @ObservationIgnored private var heard: [Reading: Date] = [:]
    @ObservationIgnored private var raw: [Reading: String] = [:]
    @ObservationIgnored private var link: ElmLink?
    @ObservationIgnored private var work: Task<Void, Never>?
    @ObservationIgnored private var ready = false
    /// is the app on the screen? If not, a parked car is left in peace: see rest()
    @ObservationIgnored public var front = true
    @ObservationIgnored private var silentSince: Date?
    @ObservationIgnored private let start = Date()
    public init() {}

    public func note(_ s: String) { let line = String(format: "%7.1f  ", Date().timeIntervalSince(start)) + s; log.append(line); if log.count > 600 { log.removeFirst(100) } }

    public func begin(_ l: ElmLink) { end(); link = l; note("adapter connected"); work = Task { [weak self] in while !Task.isCancelled { guard let self else { return }; await self.turn() } } }
    public func end() { work?.cancel(); work = nil; if link != nil { note("adapter gone") }; link = nil; ready = false; car = .unknown; forget() }
    public func forgetMost() { most = values }
    private func forget() { values = [:]; heard = [:]; raw = [:]; kw = nil; told = nil }

    public func record() { guard tape == nil else { return }; let t = Recording(); tape = t; records = t.began; note("recording") }
    /// ends it; nil: none runs
    public func recorded() -> Recording? { defer { tape = nil; records = nil }; if tape != nil { note("recording ended") }; return tape }

    /// the MMI is there or has gone
    public func mmi(_ there: Bool) { guard there != mmi else { return }; mmi = there; note(there ? "MMI connected" : "MMI gone") }
    /// a question of the MMI's: answered as the adapter would, from what the app knows. Nothing of it goes to the car
    public func pass(_ q: String) async throws -> String {
        guard Elm.allowed(q) else { refused += 1; note("refused: " + q.prefix(20)); return "?\r" }
        guard link != nil else { throw LinkError.gone }
        switch q {
        case "ATZ", "ATI": return "ELM327 v1.5\r"
        case "ATDPN": return "A6\r"
        // not for an adapter: what belongs together, asked of the car in one go, for the own menus from v1.11 on (OwnObd.java)
        case "ATMMI": return "MMI1\r"
        case "ATMMIT": wanted[0x62] = Date(); old(); guard let nm = values[.torque] else { return "NO DATA\r" }; return "MMIT\(Int((nm * 10).rounded()))" + (kw.map { ",P\(Int(($0 * 10).rounded()))" } ?? "") + "\r"
        case "ATMMIF": wanted[Self.fuel] = Date(); old(); guard let l = flow(), let v = values[.speed] else { return "NO DATA\r" }; return "MMIF\(Int((l * 100).rounded())),S\(Int((v * 10).rounded()))\(told == nil ? "" : ",E1")\r"
        case "ATRV": return values[.voltage].map { String(format: "%.1fV\r", $0) } ?? "?\r"
        default: if q.hasPrefix("AT") { return "OK\r" }
        }
        let p = Int(q.dropFirst(2), radix: 16) ?? 0; wanted[p] = Date()
        if p % 0x20 == 0 {
            let until = Date() + 12                          // the MMI waits 15 seconds for the first list; meanwhile the app may still be looking for the car
            while !ready, car != .silent, link != nil, Date() < until { try? await Task.sleep(for: .milliseconds(100)) }
            guard ready else { return p == 0 ? "UNABLE TO CONNECT\r" : "NO DATA\r" }
            var b = [0, 0, 0, 0]; for x in Reading.allCases.filter({ !$0.recorded }).compactMap(\.pid) + [0x63, 0x87] where can.contains(x) || x == 0x63 && can.contains(0x62) || x == 0x87 && boostBy != nil { if x > p + 0x20 { b[3] |= 1 } else if x > p { b[(x - p - 1) / 8] |= 0x80 >> ((x - p - 1) % 8) } }
            return b == [0, 0, 0, 0] && p > 0 ? "NO DATA\r" : "41" + Elm.hex(p) + b.map(Elm.hex).joined() + "\r"
        }
        old()
        if p == 0x63, can.contains(0x62) { return "416301F4\r" }      // the torque goes to the MMI in % of 500 Nm, whatever the car's own measure is
        if p == 0x87, boostBy != nil { return values[.boost].map { let n = Int($0 * 3200); return "418701" + Elm.hex(n / 256) + Elm.hex(n % 256) + "0000\r" } ?? "NO DATA\r" }
        return Reading.allCases.first { $0.pid == p && !$0.recorded }.flatMap { raw[$0] }.map { "41" + Elm.hex(p) + $0 + "\r" } ?? "NO DATA\r"
    }

    /// The power in kW that belongs to the last torque: no car tells it, so the engine speed is asked for right after the torque
    @ObservationIgnored private var kw: Double?
    private static let fuel = -2
    private var diesel: Bool { can.contains(0x77) && !can.contains(0x0E) }
    /// Litres an hour as the engine itself tells them, by one of Audi's own questions: what the instruments show comes from there too
    @ObservationIgnored private var fuelBy: String?
    @ObservationIgnored private var told: Double?
    @ObservationIgnored private var toldAt = Date.distantPast
    @ObservationIgnored private var fuels = ""
    /// Else an estimate. A diesel: out of its power, with what its friction takes, as an engine makes about 43 % of the fuel's 9.95 kWh a litre into that.
    /// A petrol engine: out of its air, 14.3 g for a gram of fuel, 745 g a litre
    private func flow() -> Double? { told ?? guess() }
    private func guess() -> Double? { diesel ? kw.map { max(0, $0) / 4.28 } : values[.air].map { $0 * 3600 / (14.3 * 745) } }
    private func turn() async {
        old()
        do { if ready { silentSince = nil; try await ask() } else if try await rest() { return } else { try await setUp() } }
        catch LinkError.gone { try? await Task.sleep(for: .seconds(1)) }
        catch { ready = false; note("no answer"); try? await Task.sleep(for: .seconds(2)) }
    }
    /// The car does not answer and nobody looks: then only the adapter is asked for the voltage, nothing goes to the car, so that it can sleep. Over 13 V its engine runs. After ten minutes not even that:
    /// iOS then lays the app to rest until the adapter comes back or the app is opened
    private func rest() async throws -> Bool {
        guard car == .silent, !front, !mmi else { silentSince = nil; return false }
        let since = silentSince ?? Date(); if silentSince == nil { silentSince = since; note("resting") }
        if Date().timeIntervalSince(since) > 600 { try? await Task.sleep(for: .seconds(30)); return true }
        _ = try await own("ATRV"); if let v = values[.voltage], v > 13 { return false }; try? await Task.sleep(for: .seconds(4)); return true
    }
    private func own(_ q: String, _ timeout: TimeInterval = 5) async throws -> String {
        guard let link, !Task.isCancelled else { throw LinkError.gone }; let a = Elm.clean(try await link.ask(q, timeout: timeout), question: q); read(q, a); return a
    }
    /// the car's list of what it can, from this number on; a broken answer is asked for again
    private func tells(_ from: Int) async throws -> Bool { for _ in 0..<3 where Elm.bytes(try await own("01" + Elm.hex(from)), pid: from, count: 4) != nil { return true }; return false }
    private func setUp() async throws {
        note("adapter " + (try await own("ATZ"))); for q in ["ATE0", "ATL0", "ATS0", "ATH0", "ATAT1"] { _ = try await own(q) }
        // nearly every car since 2008 speaks protocol 6: looked for first it is found at once, else the adapter tries all of them. If that was in vain, the next time as usual
        var usual = search; if !usual { usual = try await own("ATSPA6") != "OK" }
        if usual { _ = try await own("ATSP0") }; search = true
        _ = try await own("ATRV"); can = []; let first = try await own("0100", 20)
        guard Elm.bytes(first, pid: 0, count: 4) != nil else { car = .silent; forget(); note("no car: " + first); try await Task.sleep(for: .seconds(4)); return }
        // Only the engine is asked, else the gearbox answers too, and maybe first. If the engine does not answer to its own address, everybody is asked, and everything they can counts
        let p = try await own("ATDPN"), everybody = can; note("protocol \(p): " + first.replacingOccurrences(of: "\r", with: " | ")); can = []
        var direct = true
        if let (engine, all) = p.hasSuffix("6") ? ("7E0", "7DF") : p.hasSuffix("7") ? ("DA10F1", "DB33F1") : nil { _ = try await own("ATSH" + engine); if try await !tells(0) { direct = false; note("the engine does not answer to \(engine)"); _ = try await own("ATSH" + all); can = everybody } }
        search = false
        for from in stride(from: 0, to: 0xE0, by: 0x20) { guard try await tells(from), can.contains(from + 0x20) else { break } }
        try await more(engine: p.hasSuffix("6") && direct)
        dash = false; if !can.contains(Reading.oil.pid!) && p.hasSuffix("6") { dash = try await instruments(); note(dash ? "oil from the instruments" : "no oil from the instruments"); if dash { can.insert(Reading.oil.pid!) } }
        note("car can " + can.sorted().map(Elm.hex).joined(separator: " ")); ready = !can.isEmpty
    }
    /// Few engines tell the oil by the standard value, but Audi's instruments know it (seen with other programs in an A4 and an S3): one question that only reads, to their own address, and back to the engine
    @ObservationIgnored private var dash = false
    @ObservationIgnored private var asked = Date.distantPast
    private func instruments() async throws -> Bool {
        asked = Date(); _ = try await own("ATSH714"); _ = try await own("ATCRA77E"); let a = try await own("22202F"); _ = try await own("ATAR"); _ = try await own("ATSH7E0")
        guard let l = a.split(separator: "\r").first(where: { $0.hasPrefix("62202F") && $0.count >= 8 }), let b = Int(l.dropFirst(6).prefix(2), radix: 16) else { return false }
        if b > 18 && b < 255 { raw[.oil] = Elm.hex(b - 18); set(.oil, Double(b) - 58) }   // 0: not known yet. raw is what the standard value would be: °C + 40
        return true
    }
    /// When the MMI last asked for a value: boost and torque only cars need whose MMI does not hear of them
    @ObservationIgnored private var wanted: [Int: Date] = [:]
    /// Audi's own questions to the engine, which only read: boost beyond the 2.55 bar at which the standard value ends, and torque where there is no standard value. Which of them an engine knows differs; a boost
    /// is believed only if it agrees with the standard value. What the numbers and measures are is from the open collection OBDb
    @ObservationIgnored private var boostBy: (did: String, times: Double)?
    @ObservationIgnored private var torqueBy: String?
    @ObservationIgnored private var most63 = 0.0
    private func word(_ did: String) async throws -> Int? {
        let a = try await own("22" + did); guard let l = a.split(separator: "\r").first(where: { $0.hasPrefix("62" + did) && $0.count >= 10 }) else { return nil }; return Int(l.dropFirst(6).prefix(4), radix: 16)
    }
    private func more(engine: Bool) async throws {
        boostBy = nil; torqueBy = nil; fuelBy = nil; told = nil; most63 = 0
        if engine, can.contains(0x0B), let kpa = Elm.bytes(try await own("010B"), pid: 0x0B, count: 1)?.first {
            for (did, times) in [("202A", 0.08), ("103C", 1.0)] { let v = try await word(did); note("boost \(did): \(v.map(String.init) ?? "-"), standard \(kpa) kPa"); if let v, abs(Double(v) * times / 10 - Double(kpa)) < 12 { boostBy = (did, times); break } }
        }
        if can.contains(0x62), let b = Elm.bytes(try await own("0163"), pid: 0x63, count: 2) { most63 = Double(b[0] * 256 + b[1]); note("torque: standard, of \(Int(most63)) Nm") }
        if most63 <= 0 { can.remove(0x62); if engine { for did in ["1047", "437C", "2002", "1010"] { let v = try await word(did); note("torque \(did): \(v.map(String.init) ?? "-")"); if let v, abs(Self.signed(v)) < 12000 { torqueBy = did; can.insert(0x62); break } } } }
        guard engine else { return }
        for did in ["111A", "113F", "204C", "10A0"] { let v = try await word(did); note("fuel \(did): \(v.map(String.init) ?? "-")"); if let v, v <= 15000, fuelBy == nil { fuelBy = did } }
        // only for the log, to find out how much of the torque the engine's own friction takes: its drag, and what it injects
        for did in ["209C", "1139"] { let v = try await word(did); note("engine \(did): \(v.map(String.init) ?? "-")") }
    }
    private static func signed(_ v: Int) -> Int { v > 0x7FFF ? v - 0x10000 : v }
    /// the two that have their own way; false: ask as for any other
    private func special(_ r: Reading) async throws -> Bool {
        if r == .boost, let b = boostBy { if let v = try await word(b.did) { let bar = Double(v) * b.times / 1000; raw[.boost] = Elm.hex(max(0, min(255, Int(bar * 100)))); set(.boost, bar); quiet = 0 }; return true }
        guard r == .torque else { return false }
        var nm: Double?
        if let t = torqueBy { nm = try await word(t).map { Double(Self.signed($0)) / 10 } }
        else if let p = Elm.bytes(try await own("0162"), pid: 0x62, count: 1)?.first { nm = Double(p - 125) * most63 / 100 }
        if let x = nm, x < -200 { nm = nil }                 // an A4 says -500 Nm while its engine is off: no torque, a mark for none
        if let nm, can.contains(0x0C), let b = Elm.bytes(try await own("010C"), pid: 0x0C, count: 2) { kw = nm * Reading.rpm.number(b) / 9549.3 } else { kw = nil }
        if let nm { raw[.torque] = Elm.hex(max(0, min(255, Int((nm / 5).rounded()) + 125))); set(.torque, nm); quiet = 0 }
        return true
    }
    /// the oil from the instruments takes five questions and is slow to change: a recording does not stop for it that often
    private static let seldom = 15.0
    @ObservationIgnored private var search = false
    @ObservationIgnored private var round = 0
    @ObservationIgnored private var quiet = 0
    private func ask() async throws {
        // the ignition moves the quickest: every other question is for it. Manifold pressure and engine speed the MMI knows by itself
        func asks(_ p: Int) -> Bool { Date().timeIntervalSince(wanted[p] ?? .distantPast) < 10 }
        let fast = Reading.allCases.filter { r in guard let p = r.pid, can.contains(p) else { return false }; return r == .timing || mmi && (r == .boost && (asks(0x0B) || asks(0x87)) || r == .torque && (asks(0x62) || asks(Self.fuel) && diesel && fuelBy == nil)) }
        let thirsty = mmi && asks(Self.fuel)
        // before the round counts on: else the others' turns could be skipped again and again
        if thirsty, tape == nil, let f = fuelBy, Date().timeIntervalSince(toldAt) > 0.6 {
            toldAt = Date(); if let v = try await word(f), v <= 15000 { told = Double(v) / 100; heardFuel = Date(); quiet = 0; fuels = "fuel \(f): \(String(format: "%.2f", Double(v) / 100)) l/h, worked out \(guess().map { String(format: "%.2f", $0) } ?? "-")\n" }
            try await Task.sleep(for: .milliseconds(30)); return
        }
        let all = Reading.allCases.filter { (!$0.recorded || thirsty && ($0 == .speed || $0 == .air && !diesel && fuelBy == nil)) && !fast.contains($0) && ($0.pid.map(can.contains) ?? true) && !(mmi && [.boost, .rpm, .torque].contains($0)) }; round += 1
        var r = !fast.isEmpty && round % 2 == 0 ? fast[round / 2 % fast.count] : all[round / (fast.isEmpty ? 1 : 2) % all.count]
        if tape != nil {                                     // while a recording runs, three of four questions are for what makes the power, whoever else knows it
            let power: Set<Reading> = [.rpm, .torque, .boost, .air, .fill], has = Reading.allCases.filter { $0.pid.map(can.contains) ?? true }, first = has.filter { power.contains($0) && !($0 == .fill && can.contains(0x10)) }, rest = has.filter { !power.contains($0) }
            r = !first.isEmpty && round % 4 != 0 ? first[(round - round / 4) % first.count] : rest[round / (first.isEmpty ? 1 : 4) % rest.count]
        }
        if r == .oil && dash { if Date().timeIntervalSince(asked) > (tape == nil ? 3 : Self.seldom) { _ = try await instruments() }; return }
        if try await special(r) { try await Task.sleep(for: .milliseconds(30)); return }
        let a = try await own(r.question)
        if let p = r.pid { if Elm.bytes(a, pid: p, count: r.length) != nil { quiet = 0 } else { quiet += 1; if quiet >= 12 { quiet = 0; ready = false; car = .silent; forget(); note("car silent: " + a) } } }
        try await Task.sleep(for: .milliseconds(30))
    }
    /// what an answer says
    private func read(_ q: String, _ a: String) {
        if q == "ATRV" { if let v = Double(a.hasSuffix("V") ? String(a.dropLast()) : a) { set(.voltage, v) }; return }
        guard q.hasPrefix("01"), let p = Int(q.dropFirst(2), radix: 16) else { return }
        if p % 0x20 == 0 { for b in Elm.every(a, pid: p, count: 4) { car = .answers; for i in 0..<32 where b[i / 8] & 0x80 >> (i % 8) != 0 { can.insert(p + i + 1) } } }
        if p != 0x62, let r = Reading.allCases.first(where: { $0.pid == p }), let b = Elm.bytes(a, pid: p, count: r.length) { car = .answers; raw[r] = b.map(Elm.hex).joined(); set(r, r.number(b)) }
    }
    private func set(_ r: Reading, _ v: Double) { values[r] = v; heard[r] = Date(); most[r] = max(most[r] ?? v, v); if let t = tape, Date().timeIntervalSince(t.began) <= Recording.most { tape?.add(r, values) } }
    /// nothing old stays on the screen
    @ObservationIgnored private var heardFuel = Date.distantPast
    private func old() { if Date().timeIntervalSince(heardFuel) > 6 { told = nil }; for (r, t) in heard where Date().timeIntervalSince(t) > (tape != nil && dash && r == .oil ? Self.seldom + 6 : 6) { heard[r] = nil; values[r] = nil; raw[r] = nil; if r == .torque { kw = nil } } }

    public var report: String { "MMI OBD\ncan: " + can.sorted().map(Elm.hex).joined(separator: " ") + "\n" + Reading.allCases.map { "\($0): \(values[$0].map { String(format: "%.2f", $0) } ?? "-"), max \(most[$0].map { String(format: "%.2f", $0) } ?? "-")" }.joined(separator: "\n") + "\n" + fuels + "\n" + log.joined(separator: "\n") + "\n" }
}
