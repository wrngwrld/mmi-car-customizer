package de.esolutions.hmi.widgets.audi.base;
import java.io.*;
import java.net.*;
import java.util.StringTokenizer;
/** Values that the MMI does not hear of (intake air, coolant, engine oil, ignition), from an OBD adapter in the MMI's Wi-Fi that understands the ELM327's commands over TCP.
 *  Only with a file obd.txt beside the menus, "address port", or "auto" for the app on a phone (app/), which says itself where it is; without it nothing here runs. It asks for standard values (service 01) and nothing else: it cannot code or clear anything.
 *  It only asks while the page of gauges is looked at, and lets the adapter go half a minute later, so that another app can have it. */
public final class OwnObd {
    /** what the page can say about it */ public static final int OFF = 0, NO_ADAPTER = 1, NO_CAR = 2, ON = 3;
    private static final int[] PID = { 0x0F, 0x05, 0x5C, 0x0E }, OF_CAR = { OwnGauges.BOOST, OwnGauges.TORQUE }, TO = { OwnGauges.INTAKE, OwnGauges.COOLANT, OwnGauges.ENGINE_OIL, OwnGauges.TIMING };
    private static final int TIMING = 3, KEEP = 30000, PAUSE = Integer.getInteger("own.obd.pause", 5000).intValue();
    private static String host; private static int port; private static boolean auto; private static volatile int state; private static volatile long looked; private static boolean read;
    private Socket socket; private InputStream in; private OutputStream out;
    private OwnObd() { }
    public static int state() { return state; }
    /** is there an adapter to look for? */
    public static synchronized boolean there() {
        if (read) return host != null; read = true; File f = new File(OwnTheme.DIR + "obd.txt"); if (!f.exists()) return false; BufferedReader r = null;
        try { r = new BufferedReader(new FileReader(f)); StringTokenizer s = new StringTokenizer(String.valueOf(r.readLine()), " :\t"); String h = s.nextToken(); auto = h.equals("auto"); int p = auto ? 1 : Integer.parseInt(s.nextToken()); if (p < 1 || p > 65535) throw new IOException("port " + p); host = h; port = p; state = NO_ADAPTER; }
        catch (Throwable t) { host = null; OwnTheme.say("obd.txt: " + t); } finally { if (r != null) try { r.close(); } catch (IOException e) { } }
        if (host != null) { Thread t = new Thread("OwnObd") { public void run() { try { for (;;) new OwnObd().visit(); } catch (Throwable x) { state = NO_ADAPTER; none(); OwnTheme.say("obd stops: " + x); } } }; t.setDaemon(true); t.setPriority(Thread.NORM_PRIORITY); /* with less it may not get a turn for seconds: here only the priority counts */ t.start(); }
        return host != null;
    }
    /** the page is being looked at */
    public static void look() { looked = System.currentTimeMillis(); }
    private static boolean wanted() { return looked != 0L && Math.abs(System.currentTimeMillis() - looked) < KEEP; }     // the MMI's clock can jump
    private static void none() { for (int i = 0; i < TO.length; i++) OwnGauges.told(TO[i], Float.NaN); OwnGauges.told(OwnGauges.VOLTS, Float.NaN); OwnGauges.told(OwnGauges.CHARGE_AIR, Float.NaN); OwnGauges.told(OwnGauges.BOOST, Float.NaN); OwnGauges.told(OwnGauges.TORQUE, Float.NaN); OwnGauges.told(OwnGauges.POWER, Float.NaN); }
    private static String last = ""; private static void say(String s) { if (!s.equals(last)) { last = s; OwnTheme.say("obd " + s); OwnLights.always("obd " + s); } }

    /** one connection, from the first look to half a minute after the last one or until it breaks */
    private void visit() throws InterruptedException {
        while (!wanted()) Thread.sleep(300L);
        try {
            InetAddress at = auto ? called() : InetAddress.getByName(host); if (at == null) return; socket = new Socket(); socket.connect(new InetSocketAddress(at, port), 3000); socket.setTcpNoDelay(true); in = socket.getInputStream(); out = socket.getOutputStream();
            state = NO_CAR; say("adapter " + ask("ATZ", 4000)); app = auto && ask("ATMMI", 2000).startsWith("MMI"); String[] set = { "ATE0", "ATL0", "ATS0", "ATH0", "ATAT1", "ATSP0" }; for (int i = 0; i < set.length; i++) ask(set[i], 2000);
            while (wanted()) if (car()) values(); else { state = NO_CAR; none(); Thread.sleep(PAUSE); }
        } catch (IOException e) { say("no adapter: " + e); state = NO_ADAPTER; }
        finally { none(); if (state == ON) state = NO_CAR; if (socket != null) try { socket.close(); } catch (IOException e) { } }
        Thread.sleep(PAUSE);
    }
    /** The app calls every two seconds, on the UDP ports that the MMI's firewall lets in from its Wi-Fi; the first of them that is free here. Null: nobody is looking any more */
    private static InetAddress called() throws IOException {
        DatagramSocket u = null; for (int p = 49162; p >= 49153 && u == null; p--) try { u = new DatagramSocket(p); } catch (SocketException e) { } if (u == null) throw new IOException("no free port");
        try { u.setSoTimeout(1000); byte[] b = new byte[64]; while (wanted()) { DatagramPacket d = new DatagramPacket(b, b.length); try { u.receive(d); } catch (InterruptedIOException e) { continue; }
            String s = new String(b, 0, d.getLength(), "ISO-8859-1").trim(); if (!s.startsWith("a4obd ")) continue; try { int p = Integer.parseInt(s.substring(6)); if (p > 1023 && p < 65536) { port = p; return d.getAddress(); } } catch (NumberFormatException e) { } } return null; }
        finally { u.close(); }
    }
    private final boolean[] can = new boolean[256];
    /** finds the car's protocol and what its engine can tell; false: nobody answers, as with the ignition off */
    private boolean car() throws IOException {
        ask("ATSP0", 2000); String a = ask("0100", 15000); if (bytes(a, 0, 4) == null) { say("no car: " + a); return false; }
        String p = ask("ATDPN", 2000); if (p.endsWith("6")) { ask("ATSH7E0", 2000); if (bytes(ask("0100", 3000), 0, 4) == null) ask("ATSH7DF", 2000); }       // only the engine is asked, else the gearbox answers too
        for (int i = 0; i < 256; i++) can[i] = false; StringBuffer s = new StringBuffer();
        for (int from = 0; from < 0xE0; from += 0x20) { int[] b = null; for (int k = 0; k < 3 && b == null; k++) b = bytes(ask("01" + hex(from), 3000), from, 4); if (b == null) { if (from == 0) { say("not understood"); return false; } break; } for (int i = 0; i < 32; i++) if ((b[i / 8] & 0x80 >> i % 8) != 0) { can[from + i + 1] = true; s.append(' ').append(hex(from + i + 1)); } if (!can[from + 0x20]) break; }
        say("car, protocol " + p + ", can" + s); return true;
    }
    /** a diesel does not tell its ignition: then its charge air is shown in that place */
    private static volatile boolean air; public static boolean chargeAir() { return air; }
    /** boost (in bar over the air outside) and torque, for cars whose MMI does not hear of them. 87 goes further than 0B, which ends at 2.55 bar */
    private boolean ofCar(int what) throws IOException {
        if (what == OwnGauges.BOOST) { int p = can[0x87] ? 0x87 : 0x0B; int[] b = bytes(ask("01" + hex(p), 3000), p, p == 0x87 ? 5 : 1); if (b != null) OwnGauges.told(what, (p == 0x87 ? (b[1] * 256 + b[2]) / 32f : b[0]) / 100f - 1f); return b != null; }
        if (app) { String a = ask("ATMMIT", 3000); float nm = part(a, 'T', 10f); if (nm != nm) return false; OwnGauges.told(what, nm, part(a, 'P', 10f)); return true; }
        if (most <= 0) { int[] b = bytes(ask("0163", 3000), 0x63, 2); if (b == null) return false; most = b[0] * 256 + b[1]; }
        int[] b = bytes(ask("0162", 3000), 0x62, 1); if (b != null) OwnGauges.told(what, (b[0] - 125) * most / 100f); return b != null;
    }
    private int most;
    /** the app, from v1.11 on, hands over what belongs together and was asked of the car in one go: ATMMIT the torque and its power (T Nm, P kW, in tenths), ATMMIF the fuel (F l/h in hundredths) and the speed (S km/h in tenths), E1 if the engine itself told the fuel. A real adapter is never asked that, an older app says ? */
    private boolean app;
    private static float part(String a, char c, float by) {
        if (a.startsWith("MMI")) for (StringTokenizer t = new StringTokenizer(a.substring(3), ","); t.hasMoreTokens();) { String s = t.nextToken(); if (s.length() > 1 && s.charAt(0) == c) try { return Integer.parseInt(s.substring(1)) / by; } catch (NumberFormatException e) { } } return Float.NaN;
    }
    /** the ignition each time, of the slow ones one after the other */
    private void values() throws IOException, InterruptedException {
        int quiet = 0; state = ON; most = 0; air = can[0x77] && !can[PID[TIMING]];
        for (int turn = 0; wanted(); turn++) {
            long t = System.currentTimeMillis(); int slow = turn % 4; boolean asked = false, told = false;
            if (can[PID[TIMING]]) { asked = true; told = one(TIMING); }
            int w = OF_CAR[turn % 2]; if (OwnGauges.wanted(w) && (w == OwnGauges.BOOST ? can[0x0B] || can[0x87] : can[0x62] && can[0x63])) { asked = true; told |= ofCar(w); }
            if (air && turn % 8 == 7) { asked = true; int[] b = bytes(ask("0177", 3000), 0x77, 3); if (b != null) { told = true; OwnGauges.told(OwnGauges.CHARGE_AIR, b[(b[0] & 2) != 0 ? 2 : 1] - 40f); } }
            if (app && turn % 4 == 1 && OwnGauges.thirsty()) { String a = ask("ATMMIF", 3000); OwnGauges.fuel(part(a, 'F', 100f), part(a, 'S', 10f), part(a, 'E', 1f) == 1f); }
            if (slow == 3) { String v = ask("ATRV", 2000); float x = Float.NaN; try { x = Float.parseFloat(v.endsWith("V") ? v.substring(0, v.length() - 1) : v); } catch (NumberFormatException e) { } OwnGauges.told(OwnGauges.VOLTS, x); }
            else if (can[PID[slow]]) { asked = true; told |= one(slow); }
            if (told) quiet = 0; else if (asked && ++quiet >= 6) { say("the car is silent"); return; }
            long rest = 100L - (System.currentTimeMillis() - t); Thread.sleep(rest < 10L || rest > 100L ? 10L : rest);
        }
    }
    private boolean one(int i) throws IOException { int[] b = bytes(ask("01" + hex(PID[i]), 3000), PID[i], 1); if (b != null) OwnGauges.told(TO[i], i == TIMING ? b[0] / 2f - 64f : b[0] - 40f); return b != null; }

    /** the adapter ends what it says with ">"; without spaces, lines parted by \r */
    private String ask(String s, int ms) throws IOException {
        while (in.available() > 0) if (in.read() < 0) break; // left from before
        out.write((s + "\r").getBytes("ISO-8859-1")); out.flush(); StringBuffer b = new StringBuffer(); long t = System.currentTimeMillis(); socket.setSoTimeout(ms);
        for (;;) { int c = in.read(); if (c < 0) throw new IOException("closed"); if (c == '>') break; if (c == '\n') c = '\r'; if (c > ' ' || c == '\r' && b.length() > 0 && b.charAt(b.length() - 1) != '\r') b.append((char) c); if (b.length() > 1000 || Math.abs(System.currentTimeMillis() - t) > 2L * ms) throw new IOException("no end to " + s); }
        String a = b.toString().trim(); return a.startsWith(s) ? a.substring(s.length()).trim() : a; // some repeat the question all the same
    }
    /** so many bytes of the first answer to this question, null if there is none (the MMI's String has no split) */
    static int[] bytes(String a, int pid, int n) {
        String head = "41" + hex(pid); for (StringTokenizer t = new StringTokenizer(a, "\r"); t.hasMoreTokens();) { String l = t.nextToken(); int at = l.startsWith("SEARCHING...") ? 12 : 0; if (!l.startsWith(head, at) || l.length() < at + 4 + 2 * n) continue; int[] b = new int[n];
            try { for (int k = 0; k < n; k++) b[k] = Integer.parseInt(l.substring(at + 4 + 2 * k, at + 6 + 2 * k), 16); return b; } catch (NumberFormatException e) { } } return null;
    }
    private static String hex(int i) { String s = Integer.toHexString(i).toUpperCase(); return s.length() < 2 ? "0" + s : s; }
}
