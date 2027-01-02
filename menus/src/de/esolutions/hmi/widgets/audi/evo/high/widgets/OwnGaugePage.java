package de.esolutions.hmi.widgets.audi.evo.high.widgets;
import de.audi.atip.hmi.event.*;
import de.esolutions.hmi.widgets.audi.base.*;
import de.esolutions.hmi.widgets.audi.base.eal.*;
import de.esolutions.hmi.widgets.audi.base.widgets.AbstractWidgetController;
import de.esolutions.hmi.widgets.audi.evo.widgets.*;
import java.util.*;
/** The page of gauges over the main menu, in the design's typeface and the menu's colour. Its pages: a large ring for the boost, four gauges at a glance, the forces round the
 *  car from above (its lamps lit as the car's own), and the last 30 seconds as a curve. A car that does not tell its boost has the forces and the curve only, with the engine
 *  speed. The small pictures are from menus/gauges.py. Drawn 25 times a second while it is on, and only what has changed. */
final class OwnGaugePage {
    private static final int TICK = 40, WHITE = 0xffe9ebee, GREY = 0xff8b9098, DIM = 0xff6d727a, DARK = 0xff2a2d33; private static final float WIDE = OwnScreen.WIDE, LEFT = OwnScreen.of(40f, 28f), RIGHT = WIDE - LEFT, COLUMN = OwnScreen.of(230f, 170f), PS = 1.35962f, HP = 1.34102f;
    private final EALManager m; private final AbstractWidgetController page; private final OwnGaugeItem item; private final IWrappedNode3D root; private final IWrappedFont like; private final List nodes = new ArrayList();
    private Sheet[] sheets = {}; private boolean boost, waiting, gone, german; private int color = WHITE, forgot; private float in, at = -1f; private long before; private IWrappedNode3DImage[] dots = {}; private OwnLamps lamps; private IWrappedNode3D car;
    private Words hint; private float hinted = 4200f;

    OwnGaugePage(EALManager m, IWrappedNode3D parent, int index, IWrappedFont like, AbstractWidgetController page, OwnGaugeItem item) {
        this.m = m; this.like = like; this.page = page; this.item = item; root = m.createNode3D(parent, "own_gauges", WIDE, 480f, index); if (root == null) throw new IllegalStateException("no node for the gauges"); root.setOpacity(0f);
        try { german = AbstractWidget.framework.getLanguageMgr().getCurrentLanguage("LANG_COMPONENT_HMI").getHmiCode().startsWith("de"); } catch (Throwable t) { OwnTheme.say("gauges in English: " + t); }
        OwnTheme.say("gauges, german " + german);
    }
    private String word(String de, String en) { return german ? de : en; }
    /** a number with so many places behind the comma */
    private String text(float x, int places) {
        if (x != x) return "-"; int f = places == 2 ? 100 : places == 1 ? 10 : 1, n = Math.round(Math.abs(x) * f); String s = String.valueOf(n / f); if (places > 0) { String r = String.valueOf(n % f); while (r.length() < places) r = "0" + r; s += (german ? "," : ".") + r; } return x < 0f && n != 0 ? "-" + s : s;
    }
    private float power() { return german ? PS : HP; }

    // ---- what the pages are made of
    private IWrappedNode3D node(IWrappedNode3D in, int index, float w, float h) { IWrappedNode3D n = m.createNode3D(in, "own_gauge", w, h, index); if (n == null) throw new IllegalStateException("no gauge node"); nodes.add(n); return n; }
    /** The MMI reads and unpacks the file for each node anew, so a file's first node lends its picture to the others. It is the last of them to go (see clear) */
    private final Map lent = new HashMap();
    private IWrappedNode3DImage image(IWrappedNode3D in, String file, int index, int c) {
        IWrappedNode3DImage first = (IWrappedNode3DImage) lent.get(file), n = first == null ? OwnList.image(m, in, file, HMIImage.PIXEL_FORMAT_RGBA8888, index, page) : m.createImage3D(in, "own_" + file, first.getTexture(), index, false, page);
        if (n == null) throw new IllegalStateException("no picture " + file); nodes.add(n); if (first == null) lent.put(file, n); tint(n, c); return n;
    }
    private static void tint(IWrappedNode3DImage n, int c) { n.setModulateColor(EALManager.createColorCode(c)); }
    /** Something of a page that is made on its own: a page in one go would hold the whole MMI up for half a second. In the list as often as it has steps */
    private interface Part { void make(); }
    /** where the parts of the page that is being put together go; null: they are made at once */
    private List todo;
    private void later(Part p, int times) { if (todo == null) while (times-- > 0) p.make(); else while (times-- > 0) todo.add(p); }
    /** some of what is left, for about so many ms */
    private static void parts(Sheet s, long ms) { long t = System.currentTimeMillis(); while (!s.todo.isEmpty()) { ((Part) s.todo.remove(0)).make(); long d = System.currentTimeMillis() - t; if (d >= ms || d < 0L) return; } }
    /** words in one place: x is their left edge, their middle or their right edge (-1, 0, 1) */
    private final class Words implements Part {
        private final IWrappedNode3D in; private final int size, side; private int tone; private final float x, y; private IWrappedNode3DText n; private String now; float wide;
        Words(IWrappedNode3D in, float x, float y, int size, int side, int tone, String s) { this.in = in; this.x = x; this.y = y; this.size = size; this.side = side; this.tone = tone; now = s; later(this, 1); }
        public void make() { String s = now; now = null; set(s); }
        void color(int c) { tone = c; if (n != null) n.setColor(EALManager.createColorCode(c)); }
        boolean set(String s) {
            if (s.equals(now)) return false; now = s; IWrappedFont f = OwnFont.of(size, s, like); if (n == null) { n = OwnFont.text(m, in, "own_gauge_text", s, f, 6); if (n == null) throw new IllegalStateException("no text"); nodes.add(n); n.setColor(EALManager.createColorCode(tone)); } else OwnFont.set(n, s, f);
            wide = OwnFont.width(m, s, f); n.setPosition(side < 0 ? x : side == 0 ? x - wide / 2f : x - wide, y, 0f); return true;
        }
    }
    /** a number and its unit behind it; so many places. It is written anew ten times a second at most, else nobody can read it */
    private final class Number implements Part {
        private final IWrappedNode3D in; private final float x, y; private final int size, side, places; private String unit; private IWrappedNode3DText n, u; private String now; private float uw; private long next;
        Number(IWrappedNode3D in, float x, float y, int size, int side, int places, String unit) { this.in = in; this.x = x; this.y = y; this.size = size; this.side = side; this.places = places; this.unit = unit; later(this, 1); }
        public void make() { set("0"); next = 0L; }
        boolean set(float v) { return set(text(v, places)); }
        /** what is used by the hour while the car stands comes by the distance while it drives */
        void unit(String s) { if (s.equals(unit) || unit == null) return; unit = s; now = null; next = 0L; if (u == null) return; IWrappedFont g = OwnFont.of(Math.max(17, size * 2 / 5), s, like); OwnFont.set(u, s, g); uw = OwnFont.width(m, s, g) + 7f; }
        boolean set(String s) {
            long t = System.currentTimeMillis(); if (s.equals(now) || t < next && next - t <= 100L) return false; next = t + 100L; now = s; IWrappedFont f = OwnFont.of(size, null, like);
            if (n == null) { n = OwnFont.text(m, in, "own_gauge_n", s, f, 6); if (n == null) throw new IllegalStateException("no number"); nodes.add(n); n.setColor(EALManager.createColorCode(WHITE));
                if (unit != null && side != 0) { IWrappedFont g = OwnFont.of(Math.max(17, size * 2 / 5), unit, like); u = OwnFont.text(m, in, "own_gauge_u", unit, g, 6); if (u == null) throw new IllegalStateException("no unit"); nodes.add(u); u.setColor(EALManager.createColorCode(GREY)); uw = OwnFont.width(m, unit, g) + 7f; } }
            else OwnFont.set(n, s, f);
            float w = OwnFont.width(m, s, f), left = side < 0 ? x : side == 0 ? x - w / 2f : x - w - uw; n.setPosition(left, y, 0f); if (u != null) u.setPosition(left + w + 7f, y, 0f); return true;
        }
    }
    /** a value in a column: its name, the number, a bar and the highest so far. full: the bar's end, 0: no bar, -1: as the ring's */
    private final class Value implements Part {
        private final int what, side, places; private final float times, full, x, y, run; private final Number number; private IWrappedNode3DImage bar; private final Words most, name; private final Sheet s; private float drawn = -1f;
        Value(Sheet s, int what, String name, String unit, float times, int places, float full, float x, float y, int side, boolean top) {
            this.s = s; this.what = what; this.side = side; this.times = times; this.places = places; this.full = full; run = side < 0 ? Math.min(COLUMN, WIDE - x - 26f) : COLUMN; this.x = side < 0 ? x : x - run; this.y = y; this.name = new Words(s.in, x, y, 18, side, GREY, name); number = new Number(s.in, x, y + 46f, 46, side, places, unit);
            if (full != 0f) later(this, 1);
            most = top ? new Words(s.in, x, y + 84f, 17, side, GREY, " ") : null; this.unit = unit;
        }
        private final String unit;
        public void make() { IWrappedNode3DImage back = image(s.in, "white.png", 1, DARK); OwnPage.size(back, run, 4f); back.setPosition(x, y + 60f, 0f); bar = image(s.in, "white.png", 2, color); s.tinted.add(bar); bar.setVisible(false); }
        boolean draw() {
            float v = OwnGauges.now(what); boolean c = number.set(v * times); float w = full == 0f || v != v ? 0f : run * Math.max(0f, Math.min(1f, v * times / (full < 0f ? ring(what) : full)));
            if (bar != null && Math.abs(w - drawn) > .5f) { drawn = w; bar.setVisible(w >= 1f); if (w >= 1f) OwnPage.size(bar, w, 4f); bar.setPosition(x, y + 60f, 0f); c = true; }
            if (most != null) { float p = OwnGauges.most(what); c |= most.set(p != p ? " " : "max " + text(p * times, places) + " " + unit); } return c;
        }
    }
    private final class Gear {
        private final Number n; Gear(Sheet s, float x, float y, int side) { new Words(s.in, x, y, 18, side, GREY, word("Gang", "Gear")); n = new Number(s.in, x, y + 88f, 96, side, 0, null); }
        boolean draw() { int g = Math.round(OwnGauges.now(OwnGauges.IN_GEAR)); return n.set(OwnLights.back() ? "R" : g >= 1 && g <= 9 ? String.valueOf(g) : "-"); }
    }
    /** The boost's ring has 0, the air outside, at its top: to the left down to -1 bar, in grey, to the right up to its end.
     *  a ring: its dial, the lit part (two halves, each seen through a window: a window can only be upright) and a stroke at the highest value */
    private final class Ring implements Part {
        private static final float R = 172f, HALF = 220f, SWEEP = 130f; private IWrappedNode3D left, right, l, r, top, high, hi; private final boolean both; private final Sheet s; private final float cx, cy, radius; private int step; private final Number number; private final Words[] marks = new Words[5]; private final int what, places; private final float times; private float full = 0f, seen = -1f, peak = -1f, drawn = -1f; private final boolean large;
        Ring(Sheet s, float cx, float cy, float radius, int what, float times, int places, String name, String unit) {
            this.s = s; this.cx = cx; this.cy = cy; this.radius = radius; this.what = what; this.places = places; this.times = times; large = radius > 120f; both = what == OwnGauges.BOOST; later(this, both ? 6 : 5);
            number = new Number(s.in, cx, cy + (large ? 24f : 17f), large ? 88 : 40, 0, places, null); new Words(s.in, cx, cy + (large ? 54f : 36f), large ? 21 : 17, 0, GREY, unit); new Words(s.in, cx, cy + radius * (large ? .8f : .84f), large ? 21 : 17, 0, WHITE, name);
            for (int i = 0; i < 5; i++) { double a = Math.toRadians(-SWEEP + i * SWEEP / 2f - 90f); float d = radius - (large ? 44f : i == 2 ? 27f : i % 4 == 0 ? 29f : 33f); marks[i] = new Words(s.in, cx + d * (float) Math.cos(a), cy + d * (float) Math.sin(a) + (large ? 5f : i % 4 == 0 ? 3f : 4f), large ? 15 : 13, 0, GREY, " "); }
        }
        public void make() {
            float k = radius / R, h = HALF * k; int i = step++;
            if (i == 0) { IWrappedNode3DImage light = image(s.in, "i_glow.png", 0, color); s.tinted.add(light); OwnPage.size(light, radius * 2.6f, radius * 2.6f); light.setPosition(cx - radius * 1.3f, cy - radius * 1.3f, 0f); light.setOpacity(.28f); }
            else if (i == 1) put(image(s.in, "gauge_dial.png", 1, WHITE), cx, cy, k);
            else if (i == 2) { left = node(s.in, 2, h, 2f * h); left.setClipping(true); left.setPosition(cx - h, cy - h, 0f); l = turn(s, left, h, h, k, both); }
            else if (i == 3) { right = node(s.in, 2, h, 2f * h); right.setClipping(true); right.setPosition(cx, cy - h, 0f); r = turn(s, right, 0f, h, k, false); }
            else if (i == 5) { high = node(s.in, 2, h, h); high.setClipping(true); high.setPosition(cx - h, cy - h, 0f); hi = turn(s, high, h, h, k, true); } // the upper left quarter: near 0 the arc's far end would come up again below it
            else { put(image(s.in, "gauge_gap.png", 3, 0xff000000), cx, cy, k); /* what of the left piece turns past the ring's start */ top = node(s.in, 4, 1f, 1f); top.setPosition(cx, cy, 0f); IWrappedNode3DImage t = image(top, "gauge_most.png", 0, 0xffffffff); float q = large ? 1f : .7f; t.setScale(q, q, 1f); t.setPosition(-12f * q, -radius - 12f * q, 0f); }
        }
        private void put(IWrappedNode3DImage n, float x, float y, float k) { n.setScale(k, k, 1f); n.setPosition(x - HALF * k, y - HALF * k, 0f); }
        private IWrappedNode3D turn(Sheet s, IWrappedNode3D in, float x, float y, float k, boolean grey) { IWrappedNode3D n = node(in, 0, 1f, 1f); n.setPosition(x, y, 0f); IWrappedNode3DImage a = image(n, "gauge_arc.png", 0, grey ? 0xffa9afb7 : color); if (!grey) s.tinted.add(a); put(a, 0f, 0f, k); return n; }
        /** where a value is on the ring, 0..1 */
        private float part(float v) { return v != v ? 0f : Math.max(0f, Math.min(1f, both ? v < 0f ? (v + base) / base / 2f : .5f + v / full / 2f : v / full)); }
        /** full: the value at its end */
        boolean draw(float full, float ease) {
            boolean c = false; if (full != this.full) { this.full = full; peak = seen = -1f; c = true; for (int i = 0; i < 5; i++) marks[i].set(both ? i == 2 ? "0" : text(i < 2 ? (i / 2f - 1f) * base : full * (i - 2) / 2f, !us || i % 4 != 0 && full * (i - 2) % 2f != 0f ? 1 : 0) : text(full * i / 4f, full < 10f ? full * 25f % 10f == 0f ? 1 : 2 : 0)); }
            float v = part(OwnGauges.now(what) * times), p = part(OwnGauges.most(what) * times); seen = seen < 0f ? v : seen + (v - seen) * ease; c |= number.set(OwnGauges.now(what) * times);
            if (Math.abs(seen - drawn) > .0008f) { drawn = seen; float a = -SWEEP + 2f * SWEEP * seen; if (both) { l.setRotationZ(-a - SWEEP); hi.setRotationZ(-a - SWEEP); left.setVisible(a <= -90f); high.setVisible(a > -90f && a < -.5f); } else { l.setRotationZ(-Math.min(0f, a)); left.setVisible(seen > .004f); } r.setRotationZ(-a); right.setVisible(a > (both ? .5f : 0f)); c = true; } // the MMI turns anticlockwise for more degrees
            if (p != peak) { peak = p; top.setVisible(p > (both ? .505f : .01f)); top.setRotationZ(SWEEP - 2f * SWEEP * p); c = true; } return c;
        }
    }
    /** the forces: the ball goes where one is pressed to, down while the car gets faster, and leaves a trail */
    private final class Forces implements Part {
        private static final int TRAIL = 7; private final float cx, cy, r; private IWrappedNode3DImage ball, light; private final Sheet s; private final boolean withCar; private int step; private final IWrappedNode3DImage[] trail = new IWrappedNode3DImage[TRAIL]; private final float[] tx = new float[TRAIL], ty = new float[TRAIL]; private float x, y, lx = 99f, ly; private int left;
        Forces(Sheet s, float cx, float cy, float r, boolean withCar) {
            this.s = s; this.withCar = withCar; this.cx = cx; this.cy = cy; this.r = r; k = 12f * Math.max(.65f, r / 185f); later(this, 7 + TRAIL);
            if (withCar) new Words(s.in, cx + 8f, cy - r + 20f, 15, -1, DIM, "1 g");
            sides = new Number[] { new Number(s.in, cx, cy - r - 9f, 18, 0, 2, null), new Number(s.in, cx, cy + r + 21f, 18, 0, 2, null), new Number(s.in, cx - r - 10f, cy + 6f, 18, 1, 2, null), new Number(s.in, cx + r + 10f, cy + 6f, 18, -1, 2, null) };
        }
        public void make() {
            float k = r / 185f; int i = step++ - 6;
            if (i == -6) { IWrappedNode3DImage back = image(s.in, "i_glow.png", 0, color); s.tinted.add(back); OwnPage.size(back, r * 2.5f, r * 2.5f); back.setPosition(cx - r * 1.25f, cy - r * 1.25f, 0f); back.setOpacity(.28f); IWrappedNode3DImage c = image(s.in, "gauge_forces.png", 1, 0xffffffff); c.setScale(k, k, 1f); c.setPosition(cx - 188f * k, cy - 188f * k, 0f); }
            else if (i < 0) { if (withCar) car(i + 5); }
            else if (i < TRAIL) { trail[i] = image(s.in, "gauge_ball.png", 3, color); s.tinted.add(trail[i]); float q = (.2f + .5f * i / TRAIL) * Math.max(.6f, k); trail[i].setScale(q, q, 1f); trail[i].setOpacity(.12f + .5f * i / TRAIL); trail[i].setPosition(cx - 12f * q, cy - 12f * q, 0f); }
            else { light = image(s.in, "i_glow.png", 4, color); s.tinted.add(light); OwnPage.size(light, 90f, 90f); ball = image(s.in, "gauge_ball.png", 5, 0xffffffff); float q = Math.max(.65f, k); ball.setScale(q, q, 1f); }
        }
        private void car(int part) {
            float mx = OwnScreen.of(300f, 226f); if (part > 0) { if (lamps != null) lamps.add(part - 1, car, "l_car", 1, -mx, -230f); return; }
            try { // the car of the design Above, which lies there with its nose to the right, its middle at 300, 230 (226, 230), 520 (416) long: turned to have it up
                int[] p = OwnLamps.at("l_car"); car = node(s.in, 2, 1f, 1f); car.setPosition(cx, cy, 0f); car.setRotationZ(90f); float z = 250f / OwnScreen.of(520f, 416f); car.setScale(z, z, 1f); IWrappedNode3DImage n = image(car, "l_car.png", 0, 0xffffffff); n.setPosition(p[0] - mx, p[1] - 230f, 0f);
                lamps = new OwnLamps(m, page) { boolean seen() { return !gone && item.open() && page.shouldRender(); } AbstractWidgetController page() { return page; } };
            } catch (RuntimeException t) { OwnTheme.say("no car among the forces: " + t); }
        }
        private final float k; private float wait; private final Number[] sides; // the forces to the front, the back, the left and the right
        boolean draw(float ease, float dt) {
            float a = -OwnGauges.now(OwnGauges.ACROSS), b = OwnGauges.now(OwnGauges.ALONG), l = (float) Math.sqrt(a * a + b * b); boolean told = sides[0].set(Math.max(0f, -b)) | sides[1].set(Math.max(0f, b)) | sides[2].set(Math.max(0f, -a)) | sides[3].set(Math.max(0f, a)); if (l > 1f) { a /= l; b /= l; } x += (a - x) * ease; y += (b - y) * ease; boolean c = false; wait += dt;
            if (wait >= 70f) { wait = 0f; for (int i = 0; i < TRAIL - 1; i++) { tx[i] = tx[i + 1]; ty[i] = ty[i + 1]; } c = Math.abs(tx[TRAIL - 1] - x) + Math.abs(ty[TRAIL - 1] - y) > .002f; tx[TRAIL - 1] = x; ty[TRAIL - 1] = y; if (c) left = TRAIL + 1; if (left > 0) { left--; for (int i = 0; i < TRAIL; i++) { float h = 12f * trail[i].getScaleX(); trail[i].setPosition(cx + tx[i] * r - h, cy + ty[i] * r - h, 0f); } c = true; } }
            if (Math.abs(x - lx) + Math.abs(y - ly) > .002f) { lx = x; ly = y; float px = cx + x * r, py = cy + y * r; ball.setPosition(px - k, py - k, 0f); light.setPosition(px - 45f, py - 45f, 0f); c = true; } return c | told;
        }
    }
    /** The last 30 seconds. A piece of line stands still in a strip that moves to the left: with a new value only one piece is made anew, not all of them. */
    private final class Curve implements Part {
        private static final int N = OwnGauges.KEEP; private final float x, y, w, h, step; private IWrappedNode3D window, strip; private int step1; private final IWrappedNode3DImage[] line = new IWrappedNode3DImage[N], fill = new IWrappedNode3DImage[N], up = new IWrappedNode3DImage[N], down = new IWrappedNode3DImage[N], thin = new IWrappedNode3DImage[N]; private final IWrappedNode3D[] turns = new IWrappedNode3D[2 * N]; private IWrappedNode3DImage ball, shade; private final Words[] marks = new Words[5];
        private final int what, other; private final float low; private final IWrappedNode3DImage[] lines = new IWrappedNode3DImage[5]; private float full, otherFull; private int done; private float moved = -1f, high = -1f;
        Curve(Sheet s, float x, float y, float w, float h, int what, int other) {
            this.x = x; this.y = y; this.w = w; this.h = h; this.what = what; this.other = other; low = what == OwnGauges.BOOST ? -base / press : 0f; step = w / (N - 2); this.s = s; later(this, 7);
            new Words(s.in, x, y + h + 21f, 15, -1, DIM, word("vor 30 s", "30 s ago")); new Words(s.in, x + w, y + h + 21f, 15, 1, DIM, word("jetzt", "now"));
        }
        public void make() {
            int i = step1++ - 1;
            if (i < 0) { window = node(s.in, 2, w, h + 8f); window.setClipping(true); window.setPosition(x, y - 4f, 0f); strip = node(window, 0, 1f, 1f); shade = image(strip, "gauge_shade.png", 1, 0xff000000); OwnPage.size(shade, w + 2f * step, h + 4f); }
            else if (i < 5) { IWrappedNode3DImage g = lines[i] = image(s.in, "white.png", 3, 0xff1c1f24); OwnPage.size(g, w, 1f); g.setPosition(x, y + h * i / 4f, 0f); marks[i] = new Words(s.in, x + w + 9f, y + h * i / 4f + 5f, 15, -1, DIM, " "); }
            else { ball = image(s.in, "gauge_ball.png", 5, 0xffffffff); ball.setScale(.6f, .6f, 1f); }
        }
        private final Sheet s;
        private float up(int which, float v, float top) { float from = which == 0 ? low : 0f; return h * (1f - Math.max(0f, Math.min(1f, (v - from) / (top - from)))) + 4f; }
        /** from one point to the next. The MMI turns first and stretches then: so the picture lies stretched in a node that only turns */
        private void piece(IWrappedNode3D turn, IWrappedNode3DImage n, float x0, float y0, float x1, float y1, float thick) {
            float dx = x1 - x0, dy = y1 - y0, l = (float) Math.sqrt(dx * dx + dy * dy); if (l < .01f) { turn.setVisible(false); return; } float more = Math.min(1f, thick / 5f);
            turn.setVisible(true); turn.setPosition(x0, y0, 0f); turn.setRotationZ((float) -Math.toDegrees(Math.atan2(dy, dx))); n.setScale((l + 2f * more) / 8f, thick / 8f, 1f); n.setPosition(-more, -thick / 2f, 0f);
        }
        /** All pieces at once would hold the MMI up for a moment: they are made one after the other, while another page is on. False: all are there */
        boolean ahead() { for (int i = 0; i < N; i++) if (line[i] == null) { make(i); done = 0; return true; } return false; } // done: it still has to be put in its place
        private void make(int slot) {
            fill[slot] = image(strip, "gauge_fill.png", 0, color); up[slot] = image(strip, "gauge_up.png", 0, color); down[slot] = image(strip, "gauge_down.png", 0, color); s.tinted.add(up[slot]); s.tinted.add(down[slot]); turns[2 * slot] = node(strip, 2, 1f, 1f); turns[2 * slot + 1] = node(strip, 3, 1f, 1f); thin[slot] = image(turns[2 * slot], "gauge_line.png", 0, 0xffaab0b8); thin[slot].setOpacity(.7f); line[slot] = image(turns[2 * slot + 1], "gauge_line.png", 0, color); s.tinted.add(fill[slot]); s.tinted.add(line[slot]);
            fill[slot].setVisible(false); up[slot].setVisible(false); down[slot].setVisible(false); turns[2 * slot].setVisible(false); turns[2 * slot + 1].setVisible(false);
        }
        private boolean missing;
        private void piece(int i) { piece(i % N, (i - 1) * step, OwnGauges.curve(what, i - 1), OwnGauges.curve(other, i - 1), i * step, OwnGauges.curve(what, i), OwnGauges.curve(other, i)); }
        private void piece(int slot, float x0, float a0, float b0, float x1, float a1, float b1) {
            if (line[slot] == null) make(slot);
            float y0 = up(0, a0, full), y1 = up(0, a1, full), t = Math.max(y0, y1), tall = h + 4f - t; piece(turns[2 * slot + 1], line[slot], x0, y0, x1, y1, 5.5f); piece(turns[2 * slot], thin[slot], x0, up(1, b0, otherFull), x1, up(1, b1, otherFull), 3f);
            boolean on = tall > 1f && x1 - x0 > .05f; fill[slot].setVisible(on); if (on) { fill[slot].setScale((x1 - x0) / 4f, tall / 128f, 1f); fill[slot].setPosition(x0, t, 0f); }
            float rise = Math.abs(y1 - y0); on = rise > .3f && x1 - x0 > .05f; up[slot].setVisible(on && y1 < y0); down[slot].setVisible(on && y1 > y0); IWrappedNode3DImage n = y1 < y0 ? up[slot] : down[slot]; if (on) { n.setScale((x1 - x0) / 64f, rise / 64f, 1f); n.setPosition(x0, t - rise, 0f); }
        }
        boolean draw(float full, float otherFull, int places, float times) {
            int k = OwnGauges.kept(); if (full != this.full || otherFull != this.otherFull) { this.full = full; this.otherFull = otherFull; done = 0; for (int i = 0; i < 5; i++) { float v = low + (full - low) * (4 - i) / 4f; if (Math.abs(v) < .001f) v = 0f; marks[i].set(text(v * times, low < 0f && v == 0f ? 0 : places)); if (low < 0f) tint(lines[i], v == 0f ? 0xff50555d : 0xff1c1f24); } }
            float now = OwnGauges.now(what), at = k == 0 ? 0f : k - 1 + OwnGauges.since(); if (k == done && !missing && Math.abs(at - moved) < .02f && now == high) return false; int first = Math.max(1, k - N + 2);
            for (int i = Math.max(first, done); i < k; i++) if (line[i % N] != null) piece(i);
            missing = false; for (int i = k - 1, left = 1; i >= first; i--) if (line[i % N] == null) { if (left-- == 0) { missing = true; break; } piece(i); } // seen before all were there: the newest first
            done = k; if (k > 0) piece(k % N, (k - 1) * step, OwnGauges.curve(what, k - 1), OwnGauges.curve(other, k - 1), at * step + .1f, now, OwnGauges.now(other));
            moved = at; high = now; strip.setPosition(w - at * step, 0f, 0f); shade.setPosition(at * step - w - step, 4f, 0f); ball.setPosition(x + w - 7.2f, y - 4f + up(0, now, full) - 7.2f, 0f); return true;
        }
    }

    // ---- the pages
    private abstract class Sheet { IWrappedNode3D in; final List tinted = new ArrayList(), todo = new ArrayList(); private float seen = -1f, there; abstract void make(); abstract boolean draw(float ease, float dt); }
    private float ring(int what) { if (what == OwnGauges.RANGE) { float v = OwnGauges.most(what); return v <= 400f ? 400f : v <= 600f ? 600f : v <= 800f ? 800f : v <= 1000f ? 1000f : v <= 1200f ? 1200f : 1600f; } if (what >= OwnGauges.USE) return OwnGauges.end(what); if (what >= OwnGauges.INTAKE) return OwnGauges.most(what) > 60f ? 100f : 60f; // the ends of the dials: round numbers above what the engine can do and what was seen. Its torque no car has told so far: worked out of the power, so an S3 (228 kW) starts with 500 Nm
        float v = what == OwnGauges.BOOST ? Math.max(OwnGauges.fullBoost(), OwnGauges.most(what)) * press : what == OwnGauges.POWER ? Math.max(OwnGauges.fullPower(), OwnGauges.most(what)) * power() : what == OwnGauges.TORQUE ? Math.max(OwnGauges.fullPower() * 1.8f, OwnGauges.most(what)) * twist : OwnGauges.most(what); float[] ends = what == OwnGauges.BOOST ? us ? PSI : BARS : what == OwnGauges.RPM ? SPEEDS : MANY; for (int i = 0; i < ends.length; i++) if (v <= ends[i]) return ends[i]; return ends[ends.length - 1];
    }
    /** the curve's end for the boost, with -1 at the bottom: so that its lines lie at round numbers, one of them at 0 */
    private float end(float ring) { float n = ring / base; return n <= 1f ? base : n <= 3f ? 3f * base : 7f * base; }
    private static final float[] BARS = { 1f, 2f, 3f, 4f }, PSI = { 15f, 30f, 45f, 60f }, SPEEDS = { 6000f, 8000f, 10000f }, MANY = { 200f, 300f, 400f, 500f, 600f, 800f, 1000f, 1200f };
    private final class Big extends Sheet {
        private Ring ring; private Value[] v; private Gear gear;
        void make() { ring = new Ring(this, WIDE / 2f, below(205f), less(172f), OwnGauges.BOOST, press, fine, word("Ladedruck", "Boost"), bar); v = new Value[] { weak ? coolant(this, 52f) : power(this, LEFT, 52f), weak ? oil(this, 212f) : torque(this, LEFT, 212f), speed(this, RIGHT, 52f, 1) }; gear = new Gear(this, RIGHT, 212f, 1); }
        boolean draw(float ease, float dt) { boolean c = ring.draw(ring(OwnGauges.BOOST), ease) | gear.draw(); for (int i = 0; i < v.length; i++) c |= v[i].draw(); return c; }
    }
    private Value coolant(Sheet s, float y) { return new Value(s, OwnGauges.COOLANT, word("K\u00fchlmittel", "Coolant"), "\u00b0C", 1f, 0, 130f, LEFT, y, -1, true); }
    private Value oil(Sheet s, float y) { return new Value(s, OwnGauges.ENGINE_OIL, word("Motor\u00f6l", "Engine oil"), "\u00b0C", 1f, 0, 150f, LEFT, y, -1, true); }
    private Value gearbox(Sheet s, float x, float y, float full) { return new Value(s, OwnGauges.GEARBOX_OIL, word("Getriebe\u00f6l", "Gearbox oil"), "\u00b0C", 1f, 0, full, x, y, x < WIDE / 2f || full == 0f ? -1 : 1, false); }
    private Value power(Sheet s, float x, float y) { return new Value(s, OwnGauges.POWER, word("Leistung", "Power"), german ? "PS" : "hp", power(), 0, -1f, x, y, -1, true); }
    private Value torque(Sheet s, float x, float y) { return new Value(s, OwnGauges.TORQUE, word("Drehmoment", "Torque"), nm, twist, 0, -1f, x, y, -1, true); }
    private Value speed(Sheet s, float x, float y, int side) { return new Value(s, OwnGauges.RPM, word("Drehzahl", "Engine speed"), word("/min", "rpm"), 1f, 0, -1f, x, y, side, true); }
    private final class Four extends Sheet {
        private Ring a, b, c; private Forces f;
        void make() { float x = OwnScreen.of(300f, 236f), y = WIDE - x; a = new Ring(this, x, below(112f), less(92f), OwnGauges.BOOST, press, fine, word("Ladedruck", "Boost"), bar); b = new Ring(this, y, below(112f), less(92f), OwnGauges.POWER, power(), 0, word("Leistung", "Power"), german ? "PS" : "hp"); c = new Ring(this, x, 318f, 92f, OwnGauges.TORQUE, twist, 0, word("Drehmoment", "Torque"), nm);
            f = new Forces(this, y, 318f, 78f, false); }
        boolean draw(float ease, float dt) { return a.draw(ring(OwnGauges.BOOST), ease) | b.draw(ring(OwnGauges.POWER), ease) | c.draw(ring(OwnGauges.TORQUE), ease) | f.draw(ease, dt); }
    }
    private final class Round extends Sheet {
        private Forces f; private Value[] v; private Gear gear;
        void make() {
            f = new Forces(this, WIDE / 2f, below(212f), less(168f), true); gear = new Gear(this, RIGHT, 212f, 1); Value g = new Value(this, OwnGauges.FORCE, word("g-Kraft", "G-force"), "g", 1f, 2, 0f, RIGHT, 52f, 1, true);
            v = boost ? new Value[] { g, new Value(this, OwnGauges.BOOST, word("Ladedruck", "Boost"), bar, press, fine, -1f, LEFT, 52f, -1, true), weak ? gearbox(this, LEFT, 212f, 130f) : power(this, LEFT, 212f) } : new Value[] { g, speed(this, LEFT, 52f, -1), gearbox(this, LEFT, 212f, 130f) };
        }
        boolean draw(float ease, float dt) { boolean c = f.draw(ease, dt) | gear.draw(); for (int i = 0; i < v.length; i++) c |= v[i].draw(); return c; }
    }
    /** what an OBD adapter tells */
    private final class Engine extends Sheet {
        private Ring ring; private Value[] v; private Words how;
        void make() {
            ring = new Ring(this, WIDE / 2f, below(205f), less(172f), OwnGauges.INTAKE, 1f, 0, word("Ansaugluft", "Intake air"), "\u00b0C");
            v = new Value[] { coolant(this, 52f), oil(this, 212f),
                air ? new Value(this, OwnGauges.CHARGE_AIR, word("Ladeluft", "Charge air"), "\u00b0C", 1f, 0, 0f, RIGHT, 52f, 1, false) : new Value(this, OwnGauges.TIMING, word("Z\u00fcndwinkel", "Ignition timing"), "\u00b0", 1f, 1, 0f, RIGHT, 52f, 1, false), new Value(this, OwnGauges.VOLTS, word("Bordspannung", "Voltage"), "V", 1f, 1, 0f, RIGHT, 212f, 1, false) };
            how = new Words(in, LEFT, 433f, 15, -1, DIM, " ");
        }
        boolean draw(float ease, float dt) {
            int s = OwnObd.state(); boolean c = how.set(s == OwnObd.ON ? " " : s == OwnObd.NO_CAR ? word("OBD: Auto antwortet nicht", "OBD: the car does not answer") : word("Kein OBD-Adapter gefunden", "No OBD adapter found")) | ring.draw(ring(OwnGauges.INTAKE), ease); for (int i = 0; i < v.length; i++) c |= v[i].draw(); return c;
        }
    }
    /** how far the fuel goes, and what is used of it; the instruments tell it */
    private final class Trip extends Sheet {
        private Ring ring; private Value[] v; private Value use, mean; private Gear gear;
        void make() {
            ring = new Ring(this, WIDE / 2f, below(205f), less(172f), OwnGauges.RANGE, 1f, 0, word("Reichweite", "Range"), OwnGauges.unit(OwnGauges.RANGE)); use = new Value(this, OwnGauges.USE, word("Verbrauch", "Consumption"), OwnGauges.unit(OwnGauges.USE), 1f, 1, -1f, LEFT, 52f, -1, false); mean = new Value(this, OwnGauges.AVERAGE, word("Durchschnitt", "Average"), OwnGauges.unit(OwnGauges.AVERAGE), 1f, 1, -1f, LEFT, 212f, -1, false);
            if (OwnObd.there()) v = new Value[] { use, mean, new Value(this, OwnGauges.ENGINE_OIL, word("Motor\u00f6l", "Engine oil"), "\u00b0C", 1f, 0, 150f, RIGHT, 52f, 1, true), gearbox(this, RIGHT, 212f, 130f) }; else { v = new Value[] { use, mean, gearbox(this, RIGHT, 52f, 130f) }; gear = new Gear(this, RIGHT, 212f, 1); }
        }
        boolean draw(float ease, float dt) { use.number.unit(OwnGauges.unit(OwnGauges.USE)); mean.number.unit(OwnGauges.unit(OwnGauges.AVERAGE)); boolean c = ring.draw(ring(OwnGauges.RANGE), ease) | use.name.set(OwnGauges.guessed() ? word("Verbrauch, errechnet", "Consumption, estimated") : word("Verbrauch", "Consumption")); if (gear != null) c |= gear.draw(); for (int i = 0; i < v.length; i++) c |= v[i].draw(); return c; }
    }
    /** Lights along the upper edge of every page: more and more of them towards the speed to shift at, there all of them flash in blue. A few are made with each picture */
    private final class Shift {
        private static final int N = 12; private static final float W = 30f, STEP = 38f, FROM = .6f; private static final int GREEN = 0xff35d06a, AMBER = 0xffffb020, RED = 0xffff2038, BLUE = 0xff4aa3ff;
        private final IWrappedNode3DImage[] off = new IWrappedNode3DImage[N], on = new IWrappedNode3DImage[N]; private final int at; private int made, lit = -1; Shift(int at) { this.at = at; }
        boolean draw() {
            if (made < N) { float x = WIDE / 2f - ((N - 1) * STEP + W) / 2f + made * STEP; off[made] = image(root, "gauge_off.png", 8, 0xff1c1f24); off[made].setPosition(x, 9f, 0f); on[made] = image(root, "gauge_lamp.png", 8, color(made)); on[made].setPosition(x - 14f, -5f, 0f); on[made].setVisible(false); if (++made < N) return true; lit = 0; }
            float v = OwnGauges.now(OwnGauges.RPM) / at; int n = v >= 1f ? System.currentTimeMillis() % 200L < 120L ? N + 1 : 0 : Math.max(0, Math.min(N, (int) Math.ceil((v - FROM) / (1f - FROM) * N))); if (n == lit) return false; boolean blue = n > N, before = lit > N; lit = n;
            for (int i = 0; i < N; i++) { if (blue != before) tint(on[i], blue ? BLUE : color(i)); on[i].setVisible(i < n); } return true;
        }
        private int color(int i) { return i < 6 ? GREEN : i < 10 ? AMBER : RED; }
    }
    private Shift shift;
    /** with the shift lights on, what reaches up to the edge makes room for them: its middle further down and a little smaller */
    private static float below(float y) { return OwnGauges.shift() > 0 ? y + 11f : y; }
    private static float less(float r) { return OwnGauges.shift() > 0 ? r * .955f : r; }
    private final class Past extends Sheet {
        private final boolean strong = boost && !weak;
        private Curve curve; private Number a, b; private Value[] v; private Gear gear;
        void make() {
            float w = OwnScreen.of(690f, 505f), x = OwnScreen.of(810f, 604f), two = LEFT + Math.max(OwnScreen.of(270f, 218f), OwnFont.width(m, boost ? us ? "-00.0" : "-0,00" : "0000", OwnFont.of(62, null, like)) + OwnFont.width(m, boost ? bar : word("/min", "rpm"), OwnFont.of(24, bar, like)) + 31f); /* some typefaces are wide */ Words n = new Words(in, LEFT, 42f, 18, -1, color, boost ? word("Ladedruck", "Boost") : word("Drehzahl", "Engine speed")); name = n; new Words(in, two, 42f, 18, -1, 0xffc3c8ce, strong ? word("Drehmoment", "Torque") : word("Gaspedal", "Pedal"));
            a = new Number(in, LEFT, 98f, 62, -1, boost ? fine : 0, boost ? bar : word("/min", "rpm")); b = new Number(in, two, 98f, 62, -1, 0, strong ? nm : "%"); curve = new Curve(this, LEFT, 132f, w, 262f, boost ? OwnGauges.BOOST : OwnGauges.RPM, strong ? OwnGauges.TORQUE : OwnGauges.PEDAL);
            v = strong ? new Value[] { power(this, x, 42f), speed(this, x, 172f, -1) } : boost ? new Value[] { speed(this, x, 42f, -1), gearbox(this, x, 172f, 0f) } : new Value[] { new Value(this, OwnGauges.FORCE, word("g-Kraft", "G-force"), "g", 1f, 2, 0f, x, 42f, -1, true), gearbox(this, x, 172f, 0f) }; gear = new Gear(this, x, 302f, -1);
        }
        private Words name;
        boolean draw(float ease, float dt) {
            boolean c = boost ? curve.draw(end(ring(OwnGauges.BOOST)) / press, strong ? ring(OwnGauges.TORQUE) / twist : 100f, us ? 0 : 1, press) : curve.draw(ring(OwnGauges.RPM), 100f, 0, 1f); c |= a.set(boost ? OwnGauges.now(OwnGauges.BOOST) * press : OwnGauges.now(OwnGauges.RPM)) | b.set(strong ? OwnGauges.now(OwnGauges.TORQUE) * twist : OwnGauges.now(OwnGauges.PEDAL)) | gear.draw(); for (int i = 0; i < v.length; i++) c |= v[i].draw(); return c;
        }
    }

    /** what the pages show depends on what the car and the adapter tell; when that turns out, they are made anew */
    private static int kind() { return (OwnGauges.us() ? 16 : 0) | (OwnGauges.trip() ? 8 : 0) | engine(); }
    private static int engine() { return !OwnGauges.boost() ? OwnObd.chargeAir() ? 4 : 0 : 1 | (OwnGauges.weak() ? 2 : 0) | (OwnObd.chargeAir() ? 4 : 0); }
    private int kind; private boolean weak, air;
    /** bar and Nm, or psi and lb-ft in a car set to US gallons: the units, how many of them, places, and how far below 0 the boost's dial goes */
    private boolean us; private String bar, nm; private float press, twist, base; private int fine;
    private void make() {
        clear(); kind = kind(); boost = (kind & 1) != 0; weak = (kind & 2) != 0; air = (kind & 4) != 0; us = (kind & 16) != 0; bar = us ? "psi" : "bar"; nm = us ? "lb-ft" : "Nm"; press = us ? 14.5038f : 1f; twist = us ? .737562f : 1f; base = us ? 15f : 1f; fine = us ? 1 : 2; IWrappedNode3DImage black = image(root, "white.png", 0, 0xff000000); OwnPage.size(black, WIDE, 480f);
        sheets = weak ? new Sheet[] { new Big(), new Round(), new Past() } : boost ? new Sheet[] { new Big(), new Four(), new Round(), new Past() } : new Sheet[] { new Round(), new Past() }; if (OwnObd.there()) { Sheet[] s = new Sheet[sheets.length + 1]; int n = sheets.length - 1; System.arraycopy(sheets, 0, s, 0, n); s[n] = new Engine(); s[n + 1] = sheets[n]; sheets = s; }
        if ((kind & 8) != 0) { Sheet[] s = new Sheet[sheets.length + 1]; int n = sheets.length - 1; System.arraycopy(sheets, 0, s, 0, n); s[n] = new Trip(); s[n + 1] = sheets[n]; sheets = s; } // the curve stays the last
        item.pages = sheets.length; if (item.page() >= sheets.length) item.page(0);
        dots = new IWrappedNode3DImage[sheets.length]; for (int i = 0; i < dots.length; i++) { dots[i] = image(root, "gauge_ball.png", 9, 0xffffffff); dots[i].setScale(.34f, .34f, 1f); dots[i].setPosition(WIDE / 2f + (i - (dots.length - 1) / 2f) * 20f - 4f, 427f, 0f); }
        shift = OwnGauges.shift() > 0 ? new Shift(OwnGauges.shift()) : null; at = item.page(); OwnTheme.say("gauges made, boost " + boost + ", trip " + ((kind & 8) != 0) + ", shift " + OwnGauges.shift());
    }
    private void clear() { if (lamps != null) lamps.drop(); lamps = null; car = null; hint = null; shift = null; for (int i = nodes.size() - 1; i >= 0; i--) { Object n = nodes.get(i); if (n instanceof IWrappedNode3DImage) m.destroy((IWrappedNode3DImage) n); else if (n instanceof IWrappedNode3DText) m.destroy((IWrappedNode3DText) n); else m.destroy((IWrappedNode3D) n); } nodes.clear(); lent.clear(); sheets = new Sheet[0]; }

    /** how much of it is seen, 0..1: the menu below goes as it comes */
    float seen() { return in; }
    boolean gone() { return !item.open() && in <= 0f; }
    /** closed, but kept as long as the main menu is there: so it is at once back */
    void rest() { if (resting) return; resting = true; root.setVisible(false); before = 0L; hinted = 4200f; } private boolean resting;
    /** from the menu's drawing; c: the function's colour; far: the menu's own opacity */
    void draw(int c, float far) {
        if (sheets.length == 0 || kind != kind()) make(); if (c != color) { color = c; for (int i = 0; i < sheets.length; i++) for (int k = 0; k < sheets[i].tinted.size(); k++) tint((IWrappedNode3DImage) sheets[i].tinted.get(k), c); if (sheets[sheets.length - 1] instanceof Past && ((Past) sheets[sheets.length - 1]).name != null) ((Past) sheets[sheets.length - 1]).name.color(c); }
        resting = false; this.far = far; if (!waiting) step(); root.setOpacity(in * far); root.setVisible(in * far > 0f); if (lamps != null && item.open()) lamps.show();
    }
    private float far = 1f;
    /** what the next pages need is made while nothing moves, a little each time */
    private int calm;
    private void ahead() {
        if (++calm % 2 != 0 || calm < 12) return; for (int i = 0; i < sheets.length; i++) { Sheet s = sheets[i]; if (s.in == null) { begin(s); return; } if (!s.todo.isEmpty()) { parts(s, 10L); if (s.todo.isEmpty()) s.there = 1f; return; } }
        Sheet s = sheets[sheets.length - 1]; if (s instanceof Past && s.seen <= 0f) ((Past) s).curve.ahead(); // while it is seen it makes them itself
    }
    private void begin(Sheet s) { s.in = node(root, 2, WIDE, 480f); s.in.setVisible(false); todo = s.todo; try { s.make(); } finally { todo = null; } }
    /** one picture; true: something has changed */
    private boolean step() {
        long t = System.currentTimeMillis(); float dt = before == 0L ? 0f : Math.max(0f, Math.min(120f, t - before)); before = t; boolean c = false; float to = item.open() ? 1f : 0f; if (item.open()) OwnObd.look();
        if (in != to) { in = to > in ? Math.min(to, in + dt / 220f) : Math.max(to, in - dt / 180f); root.setOpacity(in * far); root.setVisible(in * far > 0f); c = true; }
        float want = item.page(), was = at; at += (want - at) * (1f - (float) Math.exp(-dt / 75f)); if (Math.abs(want - at) < .004f) at = want; c |= at != was;
        float ease = 1f - (float) Math.exp(-dt / 90f);
        boolean busy = false; for (int i = 0; i < sheets.length; i++) { // the pages slide past each other; those not seen are not drawn. One that is not all there yet comes up as soon as it is
            Sheet s = sheets[i]; float d = i - at, seen = Math.max(0f, 1f - Math.abs(d) * 1.25f); boolean on = seen > .01f; if (!on && s.in == null) continue;
            if (s.in == null) begin(s); if (on && !s.todo.isEmpty()) { parts(s, 20L); if (s.todo.isEmpty() && lamps != null) lamps.show(); }
            boolean whole = s.todo.isEmpty(), comes = on && whole && s.there < 1f; if (comes) s.there = Math.min(1f, s.there + dt / 160f);
            if (s.seen != seen || comes) { s.seen = seen; s.in.setVisible(on && whole); s.in.setOpacity(seen * s.there); s.in.setPosition(d * WIDE * .5f, 0f, 0f); c = true; } if (on && whole) c |= s.draw(ease, dt); if (on && !whole) busy = true;
        }
        if (at == want && in == to && in == 1f && !busy) ahead();
        if (shift != null && item.open()) c |= shift.draw();
        for (int i = 0; i < dots.length; i++) dots[i].setOpacity(.22f + .7f * Math.max(0f, 1f - Math.abs(i - at)));
        if (forgot != item.forgot()) { forgot = item.forgot(); hinted = 0f; }
        if (hinted > 0f) { if (hint == null) hint = new Words(root, RIGHT, 433f, 15, 1, DIM, word("Dr\u00fccken: max. zur\u00fccksetzen", "Press: reset max")); hinted -= dt; hint.n.setOpacity(Math.min(1f, hinted / 500f)); hint.n.setVisible(hinted > 0f); c = true; } else if (hint != null) hint.n.setVisible(false);
        next(); return c;
    }
    private void next() {
        if (waiting || gone || gone()) return; EventDispatcher d = AbstractWidget.framework.getHMIService().getEventDispatcher(); if (d == null) return; waiting = true;
        d.postEvent(new RunnableEvent(new Runnable() { public void run() { waiting = false; if (gone) return; try { if (!page.shouldRender()) { before = 0L; return; } if (kind != kind()) page.setCompositesDirty(true); long t0 = System.currentTimeMillis(); boolean c = step(); OwnGauges.pace(Math.round(at), System.currentTimeMillis() - t0); if (c | kind != kind()) page.triggerRepaint(); if (gone()) { page.setCompositesDirty(true); page.triggerRepaint(); } } catch (Throwable t) { OwnTheme.fail("gauges", t); page.setCompositesDirty(true); page.triggerRepaint(); } } }), TICK);
    }
    void drop() { gone = true; clear(); m.destroy(root); }
}
