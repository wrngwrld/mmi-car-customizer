package io.github.wrngwrld.mmiobd;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;

/** What came from the car between start and stop, as a table for a spreadsheet: a row for every value that came, with the others as they were known then. The same as in the iPhone app (Core/Recording.swift) */
final class Recording {
    /** it ends by itself after half an hour, should it be forgotten */
    static final long MOST = 30 * 60000L;
    private static final Reading[] ORDER = { Reading.RPM, Reading.TORQUE, Reading.BOOST, Reading.AIR, Reading.FILL, Reading.SPEED, Reading.TIMING, Reading.INTAKE, Reading.CHARGE_AIR, Reading.COOLANT, Reading.OIL, Reading.VOLTAGE };
    private static final class Row { long at; Reading came; EnumMap<Reading, Double> all; }
    private final List<Row> rows = new ArrayList<>(); private final long began = System.currentTimeMillis();
    /** took: milliseconds since the start */
    void add(long took, Reading came, EnumMap<Reading, Double> all) { Row r = new Row(); r.at = took; r.came = came; r.all = new EnumMap<>(all); rows.add(r); }
    boolean empty() { return rows.isEmpty(); }
    String name(boolean example) { return "MMI-" + (example ? Text.of("Beispielwerte-", "example-values-") : "") + new SimpleDateFormat("yyyy-MM-dd-HHmmss", Locale.ROOT).format(new Date(began)) + ".csv"; }
    /** German spreadsheets want ; and a decimal comma. Columns that stayed empty are left out. The power is worked out from torque and engine speed, where a new torque came: its engine speed was asked for with it */
    String table() {
        boolean de = Text.of("de", "en").equals("de"), power = false; char c = de ? ';' : ','; List<Reading> has = new ArrayList<>();
        for (Reading r : ORDER) for (Row x : rows) if (x.all.containsKey(r)) { has.add(r); break; }
        power = has.contains(Reading.RPM) && has.contains(Reading.TORQUE); double per = de ? 7023.5 : 7120.9;
        StringBuilder s = new StringBuilder("\uFEFF").append(Text.of("Zeit (s)", "Time (s)")).append(c).append(Text.of("Uhrzeit", "Clock")); for (Reading r : has) { s.append(c).append(Text.name(r)).append(" (").append(Text.unit(r)).append(')'); if (r == Reading.TORQUE && power) s.append(c).append(Text.of("Leistung errechnet (PS)", "Power worked out (hp)")); }
        s.append(c).append(Text.of("Neu in dieser Zeile", "New in this row")).append("\r\n"); SimpleDateFormat clock = new SimpleDateFormat("HH:mm:ss", Locale.ROOT);
        Double last = null;
        for (Row x : rows) {
            Double nm = x.all.get(Reading.TORQUE), n = x.all.get(Reading.RPM); if (nm == null) last = null; else if (x.came == Reading.TORQUE) last = n == null ? null : Double.valueOf(Math.max(0, nm * n / per));
            s.append(number(x.at / 1000.0, 2, de)).append(c).append(clock.format(new Date(began + x.at)));
            for (Reading r : has) { Double v = x.all.get(r); s.append(c).append(number(v, r.digits(), de)); if (r == Reading.TORQUE && power) s.append(c).append(number(last, 0, de)); }
            s.append(c).append(Text.name(x.came)).append("\r\n");
        }
        return s.toString();
    }
    private static String number(Double v, int digits, boolean de) { if (v == null) return ""; String t = String.format(Locale.ROOT, "%." + digits + "f", v); return de ? t.replace('.', ',') : t; }
}
