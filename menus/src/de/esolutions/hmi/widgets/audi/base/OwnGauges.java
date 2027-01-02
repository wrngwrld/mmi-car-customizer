package de.esolutions.hmi.widgets.audi.base;
import java.io.*;
import java.lang.reflect.*;
import org.dsi.ifc.base.*;
import org.dsi.ifc.carkombi.*;
import org.dsi.ifc.carvehiclestates.*;
import org.dsi.ifc.global.*;
/** The engine's values (boost, power, torque, g-forces) as the MMI hears of them, for the page of gauges (OwnGaugePage). Only listens, from the first time that page is opened on:
 *  so the highest values and the curve go on while another page is on the screen.
 *  Test versions listen from the start and write from .. to within five seconds into the lamps' record. The speed is left out on purpose: nobody needs to pass that on. */
public final class OwnGauges {
    private static final String[] NAMES = { "rpm", "boost%", "boostabs", "power", "torque", "along", "across", "pedal", "powermeter", "gear", "gearboxoil", "oil", "coolant" };
    private static final int GEAR = 9, GEARBOX = 10, OIL = 11, WATER = 12, EVERY = 5000;
    private static final float[] lo = new float[NAMES.length], hi = new float[NAMES.length], now = new float[NAMES.length]; private static final boolean[] has = new boolean[NAMES.length];
    /** places in now() and most() */ public static final int RPM = 0, BOOST = 1, POWER = 2, TORQUE = 3, ALONG = 4, ACROSS = 5, PEDAL = 6, GEARBOX_OIL = 7, IN_GEAR = 8, FORCE = 9, /* from an OBD adapter (OwnObd), not a number while they are not known */ INTAKE = 10, COOLANT = 11, ENGINE_OIL = 12, TIMING = 13, VOLTS = 14, CHARGE_AIR = 15, /* from the instruments, in the units chosen in the car; not a number while not known */ USE = 16, AVERAGE = 17, RANGE = 18, VALUES = 19;
    /** the curve: a value every EACH ms, the last KEEP of them */ public static final int EACH = 500, KEEP = 62; private static final float G = 9.81f;
    private static final float[] value = new float[VALUES], most = new float[VALUES]; private static final float[][] curve = new float[VALUES][KEEP]; private static int kept; private static long last, came; private static boolean boost; private static float fullBoost, fullPower;
    private static int n, state; private static long next; private static String before = "";
    static { for (int i = INTAKE; i < VALUES; i++) value[i] = most[i] = Float.NaN; }
    private OwnGauges() { }
    /** when it came: the adapter's values do not stay on the screen once they are old */
    private static final long[] heard = new long[VALUES];
    static void told(int i, float x) { told(i, x, Float.NaN); }
    /** kw: the power that goes with a torque, if the adapter knows the engine speed of the same moment. The MMI's own is newer than a torque that came over the phone: while the engine speeds up that made too much of it (250 hp in an A4 with 190) */
    static synchronized void told(int i, float x, float kw) {
        if (i < INTAKE) { if (own[i]) return; if (x == x) { lent[i] = true; if (i == BOOST) boost = true; if (i == TORQUE) told(POWER, Math.max(0f, kw == kw ? kw : x * value[RPM] / 9549.3f)); } else if (!lent[i]) return; }
        value[i] = x; heard[i] = System.currentTimeMillis(); if (x == x && !(x <= most[i])) most[i] = x;
    }
    /** Boost, power and torque come from the car itself (own) or, where it does not tell them, from the adapter (lent). What the car tells counts */
    private static final boolean[] own = new boolean[VALUES], lent = new boolean[VALUES];
    static synchronized boolean wanted(int i) { return !own[i] && !(i == BOOST && fullBoost > 0f) && !(i == TORQUE && fullPower > 0f); }
    /** a boost from the adapter, but nobody tells the torque: the pages show other values in its place */
    public static synchronized boolean weak() { return lent[BOOST] && !own[BOOST] && !own[TORQUE] && !lent[TORQUE]; }
    /** what of the car itself is 0 all the time leaves the adapter's value alone */
    private static void car(int i, float x, boolean tells) { if (tells) own[i] = true; if (own[i] || !lent[i]) set(i, x); }
    private static float fresh(int i) { return i != RPM && (i < USE || i == USE && guess) && Math.abs(System.currentTimeMillis() - heard[i]) > 5000L ? Float.NaN : value[i]; }

    /** from now on the values are wanted */
    public static void open() { OwnLights.gauges(); }
    public static synchronized float now(int i) { return i >= INTAKE || lent[i] && !own[i] ? fresh(i) : value[i]; }
    /** the highest one since the MMI's start or since forget() */
    public static synchronized float most(int i) { return most[i]; }
    public static synchronized void forget() { for (int i = 0; i < VALUES; i++) most[i] = i == FORCE ? 0f : i == BOOST ? value[i] > 0f ? value[i] : 0f : i < INTAKE && value[i] != value[i] ? 0f : value[i]; }
    /** does this car tell its boost? Many send 0 all the time, also for power and torque */
    public static synchronized boolean boost() { return boost; }
    /** what the engine can do at most, in bar over the air outside and in kW; 0: not told */
    public static synchronized float fullBoost() { return fullBoost; } public static synchronized float fullPower() { return fullPower; }
    /** how many values the curve has had so far; the i-th of them, which must be one of the last KEEP */
    public static synchronized int kept() { return kept; } public static synchronized float curve(int what, int i) { return curve[what][i % KEEP]; }
    /** how much of EACH has gone by since the last value of the curve, 0..1; stands still while the car says nothing */
    public static synchronized float since() { return kept == 0 ? 0f : Math.max(0f, Math.min(1f, (Math.min(System.currentTimeMillis(), came + 300L) - last) / (float) EACH)); }
    /** test versions note how fast the MMI draws the page: which one, pictures, and how long making them took, every ten seconds */
    private static int drawn, page = -1; private static long spent, slow, since;
    public static synchronized void pace(int which, long took) {
        if (!OwnLights.RECORD) return; long t = System.currentTimeMillis(); if (which != page || t - since > 10000L || t < since) { if (drawn > 20) OwnLights.engine("gauges page " + page + ": " + drawn + " pictures in " + (t - since) + " ms, each " + spent * 100L / drawn / 100f + " ms, most " + slow); drawn = 0; spent = slow = 0L; since = t; page = which; }
        drawn++; spent += took; slow = Math.max(slow, took);
    }
    private static void set(int i, float x) { value[i] = x; if (x > most[i]) most[i] = x; }
    /** In kW, out of torque and speed if the car tells its torque. What it tells as its power is the same in an S3, but ends at 233 there (tuned, by a dynamometer 282), and in one from the US it is 162 all the time, also with the engine idling */
    private static float power(DynamicVehicleInfoHighFrequent v) { return own[TORQUE] || v.currentTorque != 0 || fullPower > 0f && v.currentOutputPower > 0f ? Math.max(0f, v.currentTorque * v.engineSpeed / 9549.3f) : v.currentOutputPower; }
    private static void keep(DynamicVehicleInfoHighFrequent v) {
        set(RPM, v.engineSpeed); car(POWER, power(v), v.currentOutputPower != 0f); car(TORQUE, v.currentTorque, v.currentTorque != 0); set(PEDAL, v.acceleratorPosition); value[ALONG] = v.longitudinalAcceleration / G; value[ACROSS] = v.lateralAcceleration / G; set(FORCE, (float) Math.sqrt(value[ALONG] * value[ALONG] + value[ACROSS] * value[ACROSS]));
        air(v.absChargingAirPressure, v.engineSpeed);
        came = System.currentTimeMillis(); if (kept > 0 && came - last < EACH && came >= last) return; last = kept > 0 && came - last < 2 * EACH && came > last ? last + EACH : came;
        for (int i = 0; i < VALUES; i++) { float x = now(i); curve[i][kept % KEEP] = x == x ? x : 0f; } kept++;
    }

    /** The boost comes as absolute pressure, 0 while the engine is off: less than 1 most of the time, as the engine draws its air in. An RS3 engine from the US tells what is over the air outside instead,
     *  and 0 with the engine idling, which an absolute one never does. Shown as it comes, but 5.08 at full throttle is only where the value ends: one from Europe with about its 400 hp as new gets there, too, so half of it would be wrong as well */
    private static boolean over; private static int none; private static final int SURE = 100;
    private static void air(float p, float rpm) {
        if (p > .05f) none = 0; else if (rpm > 500f && !over && ++none >= SURE) { over = true; most[BOOST] = 0f; OwnLights.engine("engine boost over the air outside"); }
        boolean tells = p > .05f; if (tells) boost = true; car(BOOST, !tells ? 0f : over ? p : p - 1f, tells);
    }

    static synchronized void high(DynamicVehicleInfoHighFrequent v, int ok) {
        if (v != null && ok == 1) keep(v); if (!OwnLights.RECORD) return;
        n++; state = ok; if (v != null) { float[] a = { v.engineSpeed, v.relChargingAirPressure, v.absChargingAirPressure, v.currentOutputPower, v.currentTorque, v.longitudinalAcceleration, v.lateralAcceleration, v.acceleratorPosition, v.powermeter }; for (int i = 0; i < a.length; i++) put(i, a[i]); }
        if (v != null && v.acceleratorPosition >= 75) full(v); line();
    }
    /** test versions: full throttle in single values, not from .. to, twice a second; has room of its own in the record */
    private static int fulls; private static long nextFull;
    private static void full(DynamicVehicleInfoHighFrequent v) {
        long t = System.currentTimeMillis(); if (fulls >= 120 || t < nextFull && nextFull - t <= 500L) return; nextFull = t + 500L; fulls++;
        OwnLights.always("full rpm " + v.engineSpeed + " torque " + v.currentTorque + " power " + text(v.currentOutputPower) + " shown " + text(power(v)) + " boost " + text(v.absChargingAirPressure));
    }
    static synchronized void mid(DynamicVehicleInfoMidFrequent v) { value[IN_GEAR] = v.currentGear; set(GEARBOX_OIL, v.gearboxOilTemperature); put(GEAR, v.currentGear); put(GEARBOX, v.gearboxOilTemperature); }
    private static void put(int i, float x) { if (!has[i]) { has[i] = true; lo[i] = hi[i] = x; } now[i] = x; lo[i] = Math.min(lo[i], x); hi[i] = Math.max(hi[i], x); }
    private static void line() {
        long t = System.currentTimeMillis(); if (t < next && next - t <= EVERY) return; next = t + EVERY;
        StringBuffer s = new StringBuffer(); for (int i = 0; i < NAMES.length; i++) if (has[i]) { s.append(' ').append(NAMES[i]).append(' ').append(text(lo[i])); if (hi[i] != lo[i]) s.append("..").append(text(hi[i])); lo[i] = hi[i] = now[i]; }
        String a = s.toString(); if (!a.equals(before)) OwnLights.engine("engine " + state + " x" + n + a); before = a; n = 0;
    }
    private static String text(float x) { return x == (int) x ? "" + (int) x : "" + Math.round(x * 100f) / 100f; }

    static void can(DynamicVehicleInfoHighFrequentViewOptions v) { OwnLights.engine("engine can rpm " + s(v.engineSpeed) + " boost% " + s(v.relChargingAirPressure) + " boostabs " + s(v.absChargingAirPressure) + " power " + s(v.currentOutputPower) + " torque " + s(v.currentTorque) + " along " + s(v.longitudinalAcceleration) + " across " + s(v.lateralAcceleration) + " pedal " + s(v.acceleratorPosition) + " powermeter " + s(v.powermeter)); }
    static void most(SemiStaticVehicleData v, int ok) { if (v != null && ok == 1) synchronized (OwnGauges.class) { fullBoost = Math.max(0f, v.maxChargingAirPressure - 1f); fullPower = v.maxOutputPower; if (fullBoost > 0f) boost = true; } OwnLights.engine("engine most " + ok + (v == null ? " none" : " boost " + v.maxChargingAirPressure + " power " + v.maxOutputPower + " torque " + v.maxTorque + " size " + v.engineDisplacement)); }
    private static String s(CarViewOption o) { return o == null ? "-" : o.state + "/" + o.reason; }

    /** the engine speed at which the shift lights say so, chosen in the customizer (shift.txt); 0: no lights */
    private static int shift = -1;
    public static synchronized int shift() {
        if (shift >= 0) return shift; shift = 0; File f = new File(OwnTheme.DIR + "shift.txt"); if (!f.exists()) return 0; BufferedReader r = null;
        try { r = new BufferedReader(new FileReader(f)); int n = Integer.parseInt(String.valueOf(r.readLine()).trim()); if (n >= 2000 && n <= 9500) shift = n; } catch (Throwable t) { OwnTheme.say("shift.txt: " + t); } finally { if (r != null) try { r.close(); } catch (IOException e) { } } return shift;
    }

    /** Fuel and range. They come only when they change, so they do not get old. The unit of what is used can change while driving: by the hour while the car stands */
    private static final int KM = 0, MILES = 1, PER_100 = 0, KM_L = 1, PER_HOUR = 2, MPG_UK = 3, MPG_US = 4; private static final int[] unit = new int[VALUES]; private static boolean trip; private static final int[] was = { -1, -1, -1 };
    /** has the car told any of them? */
    public static synchronized boolean trip() { return trip; }
    /** the instruments count in US gallons: then the engine's values come in psi and lb-ft */
    private static boolean us; public static synchronized boolean us() { return us; }
    public static synchronized String unit(int i) { int u = unit[i]; return i == RANGE ? u == MILES ? "mi" : "km" : u == KM_L ? "km/l" : u == PER_HOUR ? "l/h" : u == MPG_UK || u == MPG_US ? "mpg" : "l/100"; }
    /** the end of its bar */
    public static synchronized float end(int i) { int u = unit[i]; return u == KM_L ? 30f : u == PER_HOUR ? 10f : u == MPG_UK || u == MPG_US ? 80f : 20f; }
    /** What is used just now, over the app: told by the engine, else worked out (rough): for cars whose instruments keep it to themselves (an A4). In the unit of the average, by the hour while the car stands */
    private static boolean guess, tells, rough; private static float flow = Float.NaN;
    public static synchronized boolean guessed() { return guess && rough; } static synchronized boolean thirsty() { return trip && !tells; }
    static synchronized void fuel(float perHour, float kmh, boolean engine) {
        if (!thirsty() || perHour != perHour) return; flow = flow == flow ? flow + (perHour - flow) * .4f : perHour; int a = unit[AVERAGE], u = kmh < 5f ? PER_HOUR : a == PER_HOUR ? PER_100 : a; float l = Math.max(.05f, flow);
        float x = u == PER_HOUR ? flow : u == KM_L ? kmh / l : u == MPG_US ? kmh * .621371f / (l * .264172f) : u == MPG_UK ? kmh * .621371f / (l * .219969f) : flow / kmh * 100f; x = Math.min(99f, x);
        if (unit[USE] != u || !(x <= most[USE])) most[USE] = x; unit[USE] = u; value[USE] = x; heard[USE] = System.currentTimeMillis(); guess = true; rough = !engine;
    }
    static synchronized void trip(int i, int state, float x, int u) {
        boolean ok = state == 1 && x >= 0f && x < 5000f && (i == RANGE ? u == KM || u == MILES : u >= PER_100 && u <= MPG_US); int k = i - USE, now = state * 100 + u; if (was[k] != now) { was[k] = now; OwnLights.engine("engine " + (i == USE ? "use" : i == AVERAGE ? "average" : "range") + " state " + state + " unit " + u + " " + text(x)); }
        if (i == USE) { if (ok) { tells = true; guess = false; } else if (guess) return; }
        value[i] = ok ? x : Float.NaN; if (ok && i != RANGE && u != PER_HOUR) us = u == MPG_US; if (ok) { trip = true; if (unit[i] != u || !(x <= most[i])) most[i] = x; unit[i] = u; }
    }

    /** the instruments: fuel, range and temperatures. Their listener has more than a hundred methods, five of them matter */
    static final int[] KOMBI = { 6, 8, 11, 63, 64 }; static final String KOMBI_NAME = "org.dsi.ifc.carkombi.DSICarKombi";
    static DSIListener kombi() {
        return (DSIListener) Proxy.newProxyInstance(DSICarKombiListener.class.getClassLoader(), new Class[] { DSICarKombiListener.class }, new InvocationHandler() {
            public Object invoke(Object me, Method m, Object[] a) {
                String w = m.getName(); if (w.equals("equals")) return me == a[0] ? Boolean.TRUE : Boolean.FALSE; if (w.equals("hashCode")) return new Integer(System.identityHashCode(me)); if (w.equals("toString")) return "OwnGauges";
                try {
                    if (w.equals("updateBCCurrentRange1")) { CarBCCurrentRange r = (CarBCCurrentRange) a[0]; if (r != null) trip(RANGE, r.state, r.currentRangeValue, r.currentRangeUnit); return null; }
                    if (w.equals("updateBCCurrentConsumption1") || w.equals("updateBCShortTermAverageConsumption1")) { CarBCConsumption c = (CarBCConsumption) a[0]; if (c != null) trip(w.equals("updateBCCurrentConsumption1") ? USE : AVERAGE, c.state, c.consumptionValue, c.consumptionUnit); return null; }
                    if (w.equals("asyncException")) { OwnLights.engine("engine instruments: error " + a[0] + " " + a[1] + " " + a[2]); return null; }
                    int i = w.equals("updateBCOilTemperatureValue") ? OIL : w.equals("updateBCCoolantTemperature") ? WATER : -1;
                    if (i >= 0) { CarBCTemperature t = (CarBCTemperature) a[0]; if (t != null) synchronized (OwnGauges.class) { if (!has[i]) OwnLights.engine("engine " + NAMES[i] + " comes, " + a[1] + " " + t); put(i, t.temperatureValue); } } }
                catch (Throwable t) { OwnTheme.say("gauges: " + t); } return null;
            }
        });
    }

    /** what the parking aid and the camera show: anything but 0 lies over the screen, whether the reverse gear or their button brought it */
    static final int[] PARK = { 26 }; static final String PARK_NAME = "org.dsi.ifc.carparkingsystem.DSICarParkingSystem";
    static DSIListener park() {
        final Class c = org.dsi.ifc.carparkingsystem.DSICarParkingSystemListener.class;
        return (DSIListener) Proxy.newProxyInstance(c.getClassLoader(), new Class[] { c }, new InvocationHandler() {
            public Object invoke(Object me, Method m, Object[] a) {
                String w = m.getName(); if (w.equals("equals")) return me == a[0] ? Boolean.TRUE : Boolean.FALSE; if (w.equals("hashCode")) return new Integer(System.identityHashCode(me)); if (w.equals("toString")) return "OwnGauges parking";
                try { if (w.equals("updateParkingPopupContent")) { org.dsi.ifc.carparkingsystem.DisplayContent d = (org.dsi.ifc.carparkingsystem.DisplayContent) a[0]; if (d != null) { OwnLights.engine("engine parking picture " + d.popup + ", " + a[1]); OwnLights.parks(d.popup != 0); } } }
                catch (Throwable t) { OwnTheme.say("gauges: " + t); } return null;
            }
        });
    }
}
