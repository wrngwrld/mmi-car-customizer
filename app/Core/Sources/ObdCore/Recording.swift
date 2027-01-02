import Foundation

/// What came from the car between start and stop, as a table for a spreadsheet: a row for every value that came, with the others as they were known then. The same as in the Android app (Recording.java)
public struct Recording: Sendable {
    /// it ends by itself after half an hour, should it be forgotten
    public static let most: TimeInterval = 30 * 60
    static let order: [Reading] = [.rpm, .torque, .boost, .air, .fill, .speed, .timing, .intake, .chargeAir, .coolant, .oil, .voltage]
    public let began = Date()
    private var rows: [(at: TimeInterval, came: Reading, all: [Reading: Double])] = []
    public var isEmpty: Bool { rows.isEmpty }
    public var took: TimeInterval { rows.last?.at ?? 0 }
    mutating func add(_ came: Reading, _ all: [Reading: Double]) { rows.append((Date().timeIntervalSince(began), came, all)) }
    private static func stamp(_ f: String) -> DateFormatter { let d = DateFormatter(); d.locale = Locale(identifier: "en_US_POSIX"); d.dateFormat = f; return d }
    public func name(example: Bool, german de: Bool) -> String { "MMI-" + (example ? de ? "Beispielwerte-" : "example-values-" : "") + Self.stamp("yyyy-MM-dd-HHmmss").string(from: began) + ".csv" }
    /// German spreadsheets want ; and a decimal comma. Columns that stayed empty are left out. The power is worked out from torque and engine speed, where a new torque came: its engine speed was asked for with it
    public func table(german de: Bool, title: (Reading) -> String, unit: (Reading) -> String) -> String {
        let c = de ? ";" : ",", has = Self.order.filter { r in rows.contains { $0.all[r] != nil } }, power = has.contains(.rpm) && has.contains(.torque), per = de ? 7023.5 : 7120.9, clock = Self.stamp("HH:mm:ss")
        func number(_ v: Double?, _ digits: Int) -> String { guard let v else { return "" }; let t = String(format: "%.\(digits)f", v); return de ? t.replacingOccurrences(of: ".", with: ",") : t }
        var head = de ? ["Zeit (s)", "Uhrzeit"] : ["Time (s)", "Clock"]
        for r in has { head.append("\(title(r)) (\(unit(r)))"); if r == .torque && power { head.append(de ? "Leistung errechnet (PS)" : "Power worked out (hp)") } }
        var s = "\u{FEFF}" + (head + [de ? "Neu in dieser Zeile" : "New in this row"]).joined(separator: c) + "\r\n"
        var last: Double?
        for x in rows {
            if x.came == .torque { last = x.all[.torque].flatMap { v in x.all[.rpm].map { max(0, v * $0 / per) } } } else if x.all[.torque] == nil { last = nil }
            var l = [number(x.at, 2), clock.string(from: began + x.at)]
            for r in has { let v = x.all[r]; l.append(number(v, r.digits)); if r == .torque && power { l.append(number(last, 0)) } }
            s += (l + [title(x.came)]).joined(separator: c) + "\r\n"
        }
        return s
    }
}
