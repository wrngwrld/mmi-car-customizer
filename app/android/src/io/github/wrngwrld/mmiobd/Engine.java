package io.github.wrngwrld.mmiobd;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.Locale;
import java.util.TreeSet;

/** Between the adapter and the MMI. Only the app asks the adapter; the MMI, which thinks it speaks with an ELM327, is told what the app knows. So the two never get in each other's way: finding
 *  the car can take longer than the MMI waits for an answer (seen in an A4 with v1.10-beta9). */
final class Engine {
    enum Car { UNKNOWN, SILENT, ANSWERS }
    /** what the screen shows, as it is just now */
    static final class Now { boolean diesel, torque; Car car; boolean mmi; int can; /** milliseconds of the recording that runs, -1: none */ long records = -1; final EnumMap<Reading, Double> values = new EnumMap<>(Reading.class), most = new EnumMap<>(Reading.class); }
    private static long now() { return System.nanoTime() / 1000000L; }

    private Car car = Car.UNKNOWN; private boolean mmi, ready; private volatile boolean front = true; private Link link; private Thread work;
    private final EnumMap<Reading, Double> values = new EnumMap<>(Reading.class), most = new EnumMap<>(Reading.class); private final EnumMap<Reading, Long> heard = new EnumMap<>(Reading.class); private final EnumMap<Reading, String> raw = new EnumMap<>(Reading.class);
    private final TreeSet<Integer> can = new TreeSet<>(); private final ArrayDeque<String> log = new ArrayDeque<>(); private final long start = now(); private long silentSince = -1; private int round, quiet;

    synchronized void note(String s) { log.add(String.format(Locale.ROOT, "%7.1f  %s", (now() - start) / 1000.0, s)); while (log.size() > 600) log.remove(); }
    synchronized void begin(Link l) {
        end(); link = l; note("adapter connected");
        Thread t = new Thread(() -> { try { while (mine()) turn(); } catch (InterruptedException e) { /* ended */ } }, "engine"); t.setDaemon(true); work = t; t.start();
    }
    synchronized void end() { if (work != null) work.interrupt(); work = null; if (link != null) note("adapter gone"); link = null; ready = false; silentSince = -1; car = Car.UNKNOWN; forget(); }
    private synchronized boolean mine() { return work == Thread.currentThread(); }
    synchronized void forgetMost() { most.clear(); most.putAll(values); }
    private void forget() { values.clear(); heard.clear(); raw.clear(); kw = null; told = null; }
    /** is the app on the screen? If not, a parked car is left in peace: see rest() */
    void front(boolean f) { front = f; }
    synchronized void mmi(boolean there) { if (there == mmi) return; mmi = there; note(there ? "MMI connected" : "MMI gone"); }
    synchronized Now look() { old(); Now n = new Now(); n.car = car; n.mmi = mmi; n.can = can.size(); n.records = tape == null ? -1 : now() - tapeStart; n.diesel = diesel(); n.torque = can.contains(0x62); n.values.putAll(values); n.most.putAll(most); return n; }

    private Recording tape; private long tapeStart;
    synchronized void record() { if (tape != null) return; tape = new Recording(); tapeStart = now(); note("recording"); }
    /** ends it; null: none runs */
    synchronized Recording recorded() { Recording t = tape; tape = null; if (t != null) note("recording ended"); return t; }

    /** a question of the MMI's: answered as the adapter would, from what the app knows. Nothing of it goes to the car */
    String pass(String q) throws IOException, InterruptedException {
        if (!Elm.allowed(q)) { note("refused: " + q.substring(0, Math.min(20, q.length()))); return "?\r"; }
        synchronized (this) {
            if (link == null) throw new Link.Gone();
            // not for an adapter: what belongs together, asked of the car in one go, for the own menus from v1.11 on (OwnObd.java)
            if (q.equals("ATMMI")) return "MMI1\r";
            if (q.equals("ATMMIT")) { wanted.put(0x62, now()); old(); Double nm = values.get(Reading.TORQUE); return nm == null ? "NO DATA\r" : "MMIT" + Math.round(nm * 10) + (kw == null ? "" : ",P" + Math.round(kw * 10)) + "\r"; }
            if (q.equals("ATMMIF")) { wanted.put(FUEL, now()); old(); Double l = flow(), v = values.get(Reading.SPEED); return l == null || v == null ? "NO DATA\r" : "MMIF" + Math.round(l * 100) + ",S" + Math.round(v * 10) + (told == null ? "" : ",E1") + "\r"; }
            switch (q) { case "ATZ": case "ATI": return "ELM327 v1.5\r"; case "ATDPN": return "A6\r"; case "ATRV": { Double v = values.get(Reading.VOLTAGE); return v == null ? "?\r" : String.format(Locale.ROOT, "%.1fV\r", v); } default: if (q.startsWith("AT")) return "OK\r"; }
        }
        int p = Integer.parseInt(q.substring(2), 16); synchronized (this) { wanted.put(p, now()); }
        if (p % 0x20 != 0) synchronized (this) { old();
            if (p == 0x63 && can.contains(0x62)) return "416301F4\r";      // the torque goes to the MMI in % of 500 Nm, whatever the car's own measure is
            if (p == 0x87 && boostBy != null) { Double v = values.get(Reading.BOOST); if (v == null) return "NO DATA\r"; int n = (int) (v * 3200); return "418701" + Elm.hex(n / 256) + Elm.hex(n % 256) + "0000\r"; }
            for (Reading r : Reading.values()) if (r.pid == p && !r.recorded() && raw.containsKey(r)) return "41" + Elm.hex(p) + raw.get(r) + "\r"; return "NO DATA\r"; }
        for (long until = now() + 12000L; now() < until; Thread.sleep(100)) synchronized (this) { if (ready || car == Car.SILENT || link == null) break; }          // the MMI waits 15 seconds for the first list; meanwhile the app may still be looking for the car
        synchronized (this) {
            if (!ready) return p == 0 ? "UNABLE TO CONNECT\r" : "NO DATA\r"; int[] b = new int[4]; boolean any = p == 0;
            java.util.List<Integer> l = new java.util.ArrayList<>(); for (Reading r : Reading.values()) if (!r.recorded() && can.contains(r.pid)) l.add(r.pid); if (can.contains(0x62)) l.add(0x63); if (boostBy != null) l.add(0x87);
            for (int pid : l) { int x = pid - p - 1; if (x < 0) continue; any = true; if (x >= 32) b[3] |= 1; else b[x / 8] |= 0x80 >> x % 8; }
            return any ? "41" + Elm.hex(p) + Elm.hex(b[0]) + Elm.hex(b[1]) + Elm.hex(b[2]) + Elm.hex(b[3]) + "\r" : "NO DATA\r";
        }
    }

    /** The power in kW that belongs to the last torque: no car tells it, so the engine speed is asked for right after the torque */
    private Double kw; private static final int FUEL = -2;
    private boolean diesel() { return can.contains(0x77) && !can.contains(0x0E); }
    /** Litres an hour as the engine itself tells them, by one of Audi's own questions: what the instruments show comes from there too */
    private String fuelBy, fuels = ""; private Double told; private long toldAt = -100000, heardFuel = -100000;
    /** Else an estimate. A diesel: out of its power, with what its friction takes, as an engine makes about 43 % of the fuel's 9.95 kWh a litre into that.
     *  A petrol engine: out of its air, 14.3 g for a gram of fuel, 745 g a litre */
    private Double flow() { return told != null ? told : guess(); }
    private Double guess() { if (diesel()) return kw == null ? null : Double.valueOf(Math.max(0, kw) / 4.28); Double a = values.get(Reading.AIR); return a == null ? null : Double.valueOf(a * 3600 / (14.3 * 745)); }
    private void turn() throws InterruptedException {
        boolean r; synchronized (this) { old(); r = ready; }
        try { if (r) { silentSince = -1; ask(); } else if (!rest()) setUp(); }
        catch (Link.Gone e) { Thread.sleep(1000); }
        catch (IOException e) { synchronized (this) { ready = false; } note("no answer"); Thread.sleep(2000); }
    }
    /** The car does not answer and nobody looks: then only the adapter is asked for the voltage, nothing goes to the car, so that it can sleep. Over 13 V its engine runs. After ten minutes not even that */
    private boolean rest() throws IOException, InterruptedException {
        synchronized (this) { if (car != Car.SILENT || front || mmi) { silentSince = -1; return false; } if (silentSince < 0) { silentSince = now(); note("resting"); } }
        if (rested()) { Thread.sleep(5000); return true; }
        own("ATRV", 5000); synchronized (this) { Double v = values.get(Reading.VOLTAGE); if (v != null && v > 13) return false; } Thread.sleep(4000); return true;
    }
    /** parked for ten minutes, and nobody looks: the app can end its service */
    synchronized boolean rested() { return silentSince >= 0 && now() - silentSince > 600000L; }
    private String own(String q, long timeout) throws IOException, InterruptedException {
        Link l; synchronized (this) { if (link == null || !mine()) throw new Link.Gone(); l = link; }
        String a = Elm.clean(l.ask(q, timeout), q); read(q, a); return a;
    }
    private String own(String q) throws IOException, InterruptedException { return own(q, 5000); }
    /** the car's list of what it can, from this number on; a broken answer is asked for again */
    private boolean tells(int from) throws IOException, InterruptedException { for (int i = 0; i < 3; i++) if (Elm.bytes(own("01" + Elm.hex(from)), from, 4) != null) return true; return false; }
    private void setUp() throws IOException, InterruptedException {
        note("adapter " + own("ATZ")); for (String q : new String[] { "ATE0", "ATL0", "ATS0", "ATH0", "ATAT1" }) own(q);
        // nearly every car since 2008 speaks protocol 6: looked for first it is found at once, else the adapter tries all of them. If that was in vain, the next time as usual
        if (search || !own("ATSPA6").equals("OK")) own("ATSP0"); search = true;
        own("ATRV"); synchronized (this) { can.clear(); } String first = own("0100", 20000);
        if (Elm.bytes(first, 0, 4) == null) { synchronized (this) { car = Car.SILENT; forget(); } note("no car: " + first); Thread.sleep(4000); return; }
        // Only the engine is asked, else the gearbox answers too, and maybe first. If the engine does not answer to its own address, everybody is asked, and everything they can counts
        String p = own("ATDPN"); note("protocol " + p + ": " + first.replace("\r", " | ")); TreeSet<Integer> everybody; synchronized (this) { everybody = new TreeSet<>(can); can.clear(); }
        String[] to = p.endsWith("6") ? new String[] { "7E0", "7DF" } : p.endsWith("7") ? new String[] { "DA10F1", "DB33F1" } : null;
        boolean direct = true; if (to != null) { own("ATSH" + to[0]); if (!tells(0)) { direct = false; note("the engine does not answer to " + to[0]); own("ATSH" + to[1]); synchronized (this) { can.addAll(everybody); } } }
        search = false;
        for (int from = 0; from < 0xE0; from += 0x20) { if (!tells(from)) break; synchronized (this) { if (!can.contains(from + 0x20)) break; } }
        more(p.endsWith("6") && direct);
        boolean oil; synchronized (this) { oil = can.contains(Reading.OIL.pid); } dash = !oil && p.endsWith("6") && instruments();
        if (!oil) synchronized (this) { note(dash ? "oil from the instruments" : "no oil from the instruments"); if (dash) can.add(Reading.OIL.pid); }
        synchronized (this) { note("car can " + list()); ready = !can.isEmpty(); }
    }
    /** Few engines tell the oil by the standard value, but Audi's instruments know it (seen with other programs in an A4 and an S3): one question that only reads, to their own address, and back to the engine */
    private boolean search; private boolean dash; private long asked;
    private boolean instruments() throws IOException, InterruptedException {
        asked = now(); own("ATSH714"); own("ATCRA77E"); String a = own("22202F"); own("ATAR"); own("ATSH7E0");
        for (String l : a.split("\r")) if (l.matches("62202F[0-9A-F]{2}.*")) { int b = Integer.parseInt(l.substring(6, 8), 16); if (b > 18 && b < 255) synchronized (this) { raw.put(Reading.OIL, Elm.hex(b - 18)); set(Reading.OIL, b - 58); } return true; }   // 0: not known yet. raw is what the standard value would be: °C + 40
        return false;
    }
    /** When the MMI last asked for a value: boost and torque only cars need whose MMI does not hear of them */
    private final java.util.Map<Integer, Long> wanted = new java.util.HashMap<>();
    /** Audi's own questions to the engine, which only read: boost beyond the 2.55 bar at which the standard value ends, and torque where there is no standard value. Which of them an engine knows differs; a boost
     *  is believed only if it agrees with the standard value. What the numbers and measures are is from the open collection OBDb */
    private String boostBy, torqueBy; private double boostTimes, most63;
    private Integer word(String did) throws IOException, InterruptedException { for (String l : own("22" + did).split("\r")) if (l.matches("62" + did + "[0-9A-F]{4}.*")) return Integer.parseInt(l.substring(6, 10), 16); return null; }
    private void more(boolean engine) throws IOException, InterruptedException {
        boolean b, t; synchronized (this) { boostBy = torqueBy = fuelBy = null; told = null; most63 = 0; b = can.contains(0x0B); t = can.contains(0x62); }
        if (engine && b) { int[] k = Elm.bytes(own("010B"), 0x0B, 1); String[] did = { "202A", "103C" }; double[] times = { .08, 1 };
            if (k != null) for (int i = 0; i < 2; i++) { Integer v = word(did[i]); note("boost " + did[i] + ": " + (v == null ? "-" : v) + ", standard " + k[0] + " kPa"); if (v != null && Math.abs(v * times[i] / 10 - k[0]) < 12) { synchronized (this) { boostBy = did[i]; boostTimes = times[i]; } break; } } }
        if (t) { int[] m = Elm.bytes(own("0163"), 0x63, 2); if (m != null) { most63 = m[0] * 256 + m[1]; note("torque: standard, of " + (int) most63 + " Nm"); } }
        if (most63 <= 0) { synchronized (this) { can.remove(0x62); } if (engine) for (String did : new String[] { "1047", "437C", "2002", "1010" }) { Integer v = word(did); note("torque " + did + ": " + (v == null ? "-" : v)); if (v != null && Math.abs((short) (int) v) < 12000) { synchronized (this) { torqueBy = did; can.add(0x62); } break; } } }
        if (!engine) return;
        for (String did : new String[] { "111A", "113F", "204C", "10A0" }) { Integer v = word(did); note("fuel " + did + ": " + (v == null ? "-" : v)); if (v != null && v <= 15000 && fuelBy == null) synchronized (this) { fuelBy = did; } }
        // only for the log, to find out how much of the torque the engine's own friction takes: its drag, and what it injects
        for (String did : new String[] { "209C", "1139" }) { Integer v = word(did); note("engine " + did + ": " + (v == null ? "-" : v)); }
    }
    /** the two that have their own way; false: ask as for any other */
    private boolean special(Reading r) throws IOException, InterruptedException {
        if (r == Reading.BOOST && boostBy != null) { Integer v = word(boostBy); if (v != null) synchronized (this) { double bar = v * boostTimes / 1000; raw.put(r, Elm.hex(Math.max(0, Math.min(255, (int) (bar * 100))))); set(r, bar); quiet = 0; } return true; }
        if (r != Reading.TORQUE) return false; Double nm = null;
        if (torqueBy != null) { Integer v = word(torqueBy); if (v != null) nm = (short) (int) v / 10.0; } else { int[] b = Elm.bytes(own("0162"), 0x62, 1); if (b != null) nm = (b[0] - 125) * most63 / 100; }
        if (nm != null && nm < -200) nm = null;              // an A4 says -500 Nm while its engine is off: no torque, a mark for none
        boolean turns; synchronized (this) { turns = can.contains(0x0C); } int[] n = nm != null && turns ? Elm.bytes(own("010C"), 0x0C, 2) : null;
        if (nm != null) synchronized (this) { kw = n == null ? null : Double.valueOf(nm * Reading.RPM.number(n) / 9549.3); raw.put(r, Elm.hex(Math.max(0, Math.min(255, (int) Math.round(nm / 5) + 125)))); set(r, nm); quiet = 0; } return true;
    }
    private static final java.util.EnumSet<Reading> POWER = java.util.EnumSet.of(Reading.RPM, Reading.TORQUE, Reading.BOOST, Reading.AIR, Reading.FILL);
    /** the oil from the instruments takes five questions and is slow to change: a recording does not stop for it that often */
    private static final long SELDOM = 15000L;
    private boolean asks(int p) { Long t = wanted.get(p); return t != null && now() - t < 10000L; }
    private void ask() throws IOException, InterruptedException {
        // the ignition moves the quickest: every other question is for it. Manifold pressure and engine speed the MMI knows by itself
        // While a recording runs, three of four questions are for what makes the power, whoever else knows it
        Reading r; boolean tapes; String f; synchronized (this) { f = mmi && tape == null && asks(FUEL) && now() - toldAt > 600 ? fuelBy : null; }
        if (f != null) {
            toldAt = now(); Integer v = word(f); if (v != null && v <= 15000) synchronized (this) { told = v / 100.0; heardFuel = now(); quiet = 0; fuels = "fuel " + f + ": " + text(told) + " l/h, worked out " + text(guess()) + "\n"; }
            Thread.sleep(30); return;
        }
        synchronized (this) {
            tapes = tape != null; if (tapes) {
                Reading[] first = Arrays.stream(Reading.values()).filter(x -> can.contains(x.pid) && POWER.contains(x) && !(x == Reading.FILL && can.contains(Reading.AIR.pid))).toArray(Reading[]::new), rest = Arrays.stream(Reading.values()).filter(x -> !POWER.contains(x) && (x.pid < 0 || can.contains(x.pid))).toArray(Reading[]::new);
                round++; r = first.length > 0 && round % 4 != 0 ? first[(round - round / 4) % first.length] : rest[round / (first.length > 0 ? 4 : 1) % rest.length];
            } else {
            Reading[] fast = Arrays.stream(Reading.values()).filter(x -> can.contains(x.pid) && (x == Reading.TIMING || mmi && (x == Reading.BOOST && (asks(0x0B) || asks(0x87)) || x == Reading.TORQUE && (asks(0x62) || asks(FUEL) && diesel() && fuelBy == null)))).toArray(Reading[]::new);
            boolean thirsty = mmi && asks(FUEL);
            Reading[] all = Arrays.stream(Reading.values()).filter(x -> (!x.recorded() || thirsty && (x == Reading.SPEED || x == Reading.AIR && !diesel() && fuelBy == null)) && !Arrays.asList(fast).contains(x) && (x.pid < 0 || can.contains(x.pid)) && !(mmi && (x == Reading.BOOST || x == Reading.RPM || x == Reading.TORQUE))).toArray(Reading[]::new);
            round++; r = fast.length > 0 && round % 2 == 0 ? fast[round / 2 % fast.length] : all[round / (fast.length > 0 ? 2 : 1) % all.length]; } }
        if (r == Reading.OIL && dash) { if (now() - asked > (tapes ? SELDOM : 3000L)) instruments(); return; }
        if (special(r)) { Thread.sleep(30); return; }
        String a = own(r.question());
        if (r.pid >= 0) { if (Elm.bytes(a, r.pid, r.length) != null) quiet = 0; else if (++quiet >= 12) { quiet = 0; synchronized (this) { ready = false; car = Car.SILENT; forget(); } note("car silent: " + a); } }
        Thread.sleep(30);
    }
    /** what an answer says */
    private synchronized void read(String q, String a) {
        if (q.equals("ATRV")) { try { set(Reading.VOLTAGE, Double.parseDouble(a.replaceAll("V$", ""))); } catch (NumberFormatException e) { /* not a number */ } return; }
        if (!q.startsWith("01")) return; int p = Integer.parseInt(q.substring(2), 16);
        if (p % 0x20 == 0) { for (int[] b : Elm.every(a, p, 4)) { car = Car.ANSWERS; for (int i = 0; i < 32; i++) if ((b[i / 8] & 0x80 >> i % 8) != 0) can.add(p + i + 1); } return; }
        if (p != 0x62) for (Reading r : Reading.values()) if (r.pid == p) { int[] b = Elm.bytes(a, p, r.length); if (b != null) { car = Car.ANSWERS; StringBuilder s = new StringBuilder(); for (int x : b) s.append(Elm.hex(x)); raw.put(r, s.toString()); set(r, r.number(b)); return; } }
    }
    private void set(Reading r, double v) { values.put(r, v); heard.put(r, now()); Double m = most.get(r); most.put(r, m == null ? v : Math.max(m, v)); if (tape != null && now() - tapeStart <= Recording.MOST) tape.add(now() - tapeStart, r, values); }
    /** nothing old stays on the screen */
    private void old() { long t = now(); if (t - heardFuel > 6000L) told = null; heard.entrySet().removeIf(e -> { if (t - e.getValue() <= (tape != null && dash && e.getKey() == Reading.OIL ? SELDOM + 6000L : 6000L)) return false; values.remove(e.getKey()); raw.remove(e.getKey()); if (e.getKey() == Reading.TORQUE) kw = null; return true; }); }
    private String list() { StringBuilder s = new StringBuilder(); for (int i : can) s.append(s.length() > 0 ? " " : "").append(Elm.hex(i)); return s.toString(); }
    synchronized String report() {
        StringBuilder s = new StringBuilder("MMI OBD\ncan: ").append(list()).append('\n');
        for (Reading r : Reading.values()) s.append(r).append(": ").append(text(values.get(r))).append(", max ").append(text(most.get(r))).append('\n');
        return s.append(fuels).append('\n').append(String.join("\n", log)).append('\n').toString();
    }
    private static String text(Double v) { return v == null ? "-" : String.format(Locale.ROOT, "%.2f", v); }
}
