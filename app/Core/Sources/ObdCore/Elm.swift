import Foundation

/// What the app can show. The same values and the same questions as the MMI's page (menus/src, OwnObd.java)
public enum Reading: Int, CaseIterable, Sendable {
    case intake, coolant, oil, timing, boost, rpm, voltage, torque, chargeAir
    /// these are only asked for while a recording runs, and not shown. Engines without an air mass meter (an S3) tell how full their cylinders are: 100 % is 1.184 g of air for a litre
    case speed, air, fill
    var recorded: Bool { self == .speed || self == .air || self == .fill }
    public var digits: Int { self == .boost ? 2 : self == .timing || self == .voltage || self == .air ? 1 : 0 }
    /// the number of the standard value (service 01), nil: the adapter tells it by itself
    public var pid: Int? { switch self { case .intake: 0x0F; case .coolant: 0x05; case .oil: 0x5C; case .timing: 0x0E; case .boost: 0x0B; case .rpm: 0x0C; case .voltage: nil; case .torque: 0x62; case .chargeAir: 0x77; case .speed: 0x0D; case .air: 0x10; case .fill: 0x43 } }
    var length: Int { self == .rpm || self == .air || self == .fill ? 2 : self == .chargeAir ? 3 : 1 }
    /// the bytes as a number: °C, °, bar absolute, 1/min; the torque in % of what the engine says is its most. Charge air: behind the cooler, if that is told
    func number(_ b: [Int]) -> Double {
        switch self { case .intake, .coolant, .oil: Double(b[0]) - 40; case .timing: Double(b[0]) / 2 - 64; case .boost: Double(b[0]) / 100; case .rpm: Double(b[0] * 256 + b[1]) / 4; case .voltage: 0; case .torque: Double(b[0]) - 125; case .speed: Double(b[0]); case .air: Double(b[0] * 256 + b[1]) / 100; case .fill: Double(b[0] * 256 + b[1]) * 100 / 255; case .chargeAir: Double(b[b[0] & 2 != 0 ? 2 : 1]) - 40 }
    }
    public var question: String { pid.map { "01" + Elm.hex($0) } ?? "ATRV" }
}

public enum Elm {
    static func hex(_ i: Int) -> String { String(format: "%02X", i) }
    /// Only questions get through to the car: standard values (service 01) and what sets the adapter itself up. Nothing that clears, codes or writes
    public static func allowed(_ s: String) -> Bool {
        if ["ATZ", "ATI", "ATE0", "ATL0", "ATS0", "ATH0", "ATAT1", "ATSP0", "ATDPN", "ATRV", "ATSH7E0", "ATSH7DF", "ATMMI", "ATMMIT", "ATMMIF"].contains(s) { return true }
        return s.count == 4 && s.hasPrefix("01") && s.allSatisfy { $0.isASCII && $0.isHexDigit }
    }
    /// without spaces and without a repeated question, lines parted by \r
    public static func clean(_ raw: String, question: String) -> String {
        var s = String(raw.unicodeScalars.filter { $0 == "\r" || $0 == "\n" || ($0.value > 32 && $0.value < 127) }.map { $0 == "\n" ? "\r" : Character($0) })
        while s.hasPrefix("\r") { s.removeFirst() }
        if s.hasPrefix(question) { s.removeFirst(question.count) }
        return s.split(separator: "\r").joined(separator: "\r")
    }
    /// so many bytes of the first answer to this question
    public static func bytes(_ answer: String, pid: Int, count: Int) -> [Int]? { every(answer, pid: pid, count: count).first }
    /// and of every one: engine and gearbox may both answer
    static func every(_ answer: String, pid: Int, count: Int) -> [[Int]] {
        var all: [[Int]] = []
        for var line in answer.split(separator: "\r") {
            if line.hasPrefix("SEARCHING...") { line = line.dropFirst(12) }
            guard line.hasPrefix("41" + hex(pid)), line.count >= 4 + 2 * count else { continue }
            let d = Array(line.dropFirst(4)), b = (0..<count).compactMap { Int(String(d[2 * $0...2 * $0 + 1]), radix: 16) }; if b.count == count { all.append(b) }
        }
        return all
    }
}

public enum LinkError: Error { case gone, late, refused }

/// Something that takes a line for the adapter and gives back what comes before the next ">"
@MainActor public protocol ElmLink: AnyObject {
    func ask(_ line: String, timeout: TimeInterval) async throws -> String
}

/// One question at a time: collects the adapter's bytes until ">". Used by the Bluetooth link and the one for trying
@MainActor public final class Asker {
    private var waiting: CheckedContinuation<String, Error>?, text = "", number = 0, busy = false, queue: [CheckedContinuation<Void, Never>] = []
    public init() {}
    public func ask(_ line: String, timeout: TimeInterval, send: (Data) throws -> Void) async throws -> String {
        if busy { await withCheckedContinuation { queue.append($0) } } else { busy = true }
        defer { if queue.isEmpty { busy = false } else { queue.removeFirst().resume() } }
        number += 1; let mine = number; text = ""
        return try await withCheckedThrowingContinuation { c in
            waiting = c
            do { try send(Data((line + "\r").utf8)) } catch { waiting = nil; c.resume(throwing: error); return }
            Task { @MainActor in try? await Task.sleep(for: .seconds(timeout)); if self.number == mine, let w = self.waiting { self.waiting = nil; w.resume(throwing: LinkError.late) } }
        }
    }
    public func received(_ d: Data) {
        guard waiting != nil else { return }                       // an answer that came too late
        text += String(decoding: d, as: UTF8.self)
        if let end = text.firstIndex(of: ">") { let s = String(text[..<end]); text = ""; let w = waiting; waiting = nil; w?.resume(returning: s) }
        else if text.count > 2000 { let w = waiting; waiting = nil; w?.resume(throwing: LinkError.refused) }
    }
    public func fail() { let w = waiting; waiting = nil; w?.resume(throwing: LinkError.gone) }
}
