package de.esolutions.hmi.widgets.audi.evo.high.widgets;
import de.audi.atip.hmi.event.*;
import de.esolutions.hmi.widgets.audi.base.*;
import de.audi.atip.hmi.view.IAnimation;
import de.esolutions.hmi.widgets.audi.base.eal.*;
import de.esolutions.hmi.widgets.audi.base.widgets.AbstractWidgetController;
/** The lamps over the MMI's 3D car. There is one car for all pages (Car3DResourceHandler): it drives from the place of one page to that of the next and stands
 *  still there. The lamps are pictures made for each of these places (web/js/menus.js, overPages), so they come once it stands and go as soon as it moves.
 *  Only looks at the car, changes nothing on it. If it goes wrong, just without them. */
final class OwnCar {
    /** over the car (110), below all lists and words (130) */
    private static final int LAYER = 120, MOVING = 40, RESTING = 400; private static final float FADE = 180f; private static final String[] MOVES = { "carMenuAnimation", "driveSelectShiftAnimation", "driveSelectGyroAnimation" };
    private static boolean given, waiting; private static EALManager m; private static AbstractWidgetController page;
    private static IWrappedLayer top; private static IWrappedNode3D over; private static OwnLamps lamps; private static String shown; private static long since; private static boolean on; private static float seen;
    private OwnCar() { }
    static void giveUp(Throwable t) { given = true; OwnTheme.say("no lamps on the 3D car: " + t); try { drop(); if (over != null) m.destroy(over); over = null; if (top != null) m.destroy(top); top = null; } catch (Throwable x) { OwnTheme.say("while clearing: " + x); } }
    private static void drop() { OwnLamps l = lamps; lamps = null; shown = null; if (l != null) l.drop(); }
    static void look(EALManager e, AbstractWidgetController c) { if (given || e == null) return; OwnLights.start(); m = e; page = c; now(); }
    /** the pictures' name for where the car stands; null: it moves, is not seen, or has no lamps there */
    private static String place(Car3DResourceHandler car) throws Exception {
        if (!car.isVisible() || num(car, "opacity") * num(car, "skinOpacity") <= 0f || ((Integer) OwnHook.get(car, "targetViewStage")).intValue() != 0) return null;
        for (int i = 0; i < MOVES.length; i++) { IAnimation a = (IAnimation) OwnHook.get(car, MOVES[i]); if (a != null && a.isAnimating()) return null; }
        if (car.getMode() == 1) return ((Boolean) OwnHook.get(car, "gyroVisible")).booleanValue() || ((Boolean) OwnHook.get(car, "driveSelectDDBOpen")).booleanValue() ? null : OwnLamps.page("drive");
        String[] names = (String[]) OwnHook.get(car, "widgetIDMapping"); int k = ((Integer) OwnHook.get(car, "currentCarMenuIndex")).intValue(); return names == null || k < 0 || k >= names.length ? null : OwnLamps.page(names[k]);
    }
    static float num(Object o, String name) throws Exception { return ((Float) OwnHook.get(o, name)).floatValue(); }
    private static void now() {
        if (given) return;
        try {
            Car3DResourceHandler car = m.getCar3DResourceHandler(); if (car == null) return; boolean there = car.isVisible(); String at = there ? place(car) : null; long t = System.currentTimeMillis();
            if (at == null) { if (on) { on = false; show(false); } if (!there) drop(); }
            else {
                if (over == null) {
                    if (!page.isLTR()) { given = true; return; }
                    int wide = OwnLamps.screen(); top = m.createLayer("own_car_lamps", LAYER, wide, 480); if (top == null) throw new IllegalStateException("no layer"); over = m.createNode3D(top.getNode(), "own_car_lamps", wide, 480f, 0); if (over == null) throw new IllegalStateException("no node"); OwnTheme.say("lamps on the 3D car");
                }
                if (!at.equals(shown)) {
                    drop(); lamps = new OwnLamps(m, OwnCar.class) { boolean seen() { return on; } AbstractWidgetController page() { return page; } };
                    lamps.add(over, at, 1, 0f, 0f); lamps.add(over, at + "r", 1, 0f, 0f); shown = at; on = false;
                }
                if (!on) { on = true; since = t; show(true); }
                lamps.show(); float s = num(car, "scale"); over.setScale(s, s, 1f); over.setPosition(num(car, "transX") + num(car, "smallStageTransXCarMenu"), num(car, "transY") + num(car, "smallStageTransYCarMenu"), 0f);
                float f = num(car, "opacity") * num(car, "skinOpacity") * (1f - Math.max(0f, Math.min(1f, num(car, "desaturation")))) * Math.min(1f, (t - since) / FADE); over.setOpacity(f); if (f != seen) { seen = f; paint(); }
            }
            if (there) again(at == null || t - since < FADE ? MOVING : RESTING);
        } catch (Throwable t) { giveUp(t); }
    }
    private static void show(boolean b) { over.setVisible(b); top.getMainNode().setVisible(b); top.getNode().setVisible(b); top.getViewport().setVisible(b); seen = -1f; paint(); }
    private static void paint() { page.setCompositesDirty(true); page.triggerRepaint(); }
    /** while the car is on the screen: nobody tells when it has arrived */
    private static void again(long in) {
        if (waiting) return; EventDispatcher d = AbstractWidget.framework.getHMIService().getEventDispatcher(); if (d == null) return;
        waiting = true; d.postEvent(new RunnableEvent(new Runnable() { public void run() { waiting = false; now(); } }), in);
    }
}
