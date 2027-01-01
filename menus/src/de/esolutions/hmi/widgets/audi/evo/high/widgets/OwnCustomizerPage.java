package de.esolutions.hmi.widgets.audi.evo.high.widgets;

import de.audi.atip.hmi.event.*;
import de.esolutions.hmi.widgets.audi.base.*;
import de.esolutions.hmi.widgets.audi.base.eal.*;
import de.esolutions.hmi.widgets.audi.evo.widgets.menu.MenuController;
import java.util.Arrays;

/** The connection page belongs to the settings menu. BACK leaves the Wi-Fi session running. */
public final class OwnCustomizerPage implements Runnable {
    private final EALManager manager;
    private final MenuController menu;
    private final IWrappedFont font;
    private final IWrappedNode3D root;
    private final IWrappedNode3DImage background;
    private final IWrappedNode3DText[] labels = new IWrappedNode3DText[5];
    private IWrappedNode3DImage qr;
    private OwnCustomizer session;
    private String[] shown;
    private boolean german;

    public OwnCustomizerPage(EALManager manager, IWrappedNode3D parent, IWrappedFont font, MenuController menu) {
        this.manager = manager;
        this.menu = menu;
        this.font = font;
        root = manager.createNode3D(parent, "customizer", OwnScreen.WIDE, 480f, 50);
        background = OwnList.image(manager, root, "white.png", HMIImage.PIXEL_FORMAT_RGBA8888, 0, menu);
        background.setModulateColor(EALManager.createColorCode(0xff080a0e));
        OwnPage.size(background, OwnScreen.WIDE, 480f);
        try {
            german = AbstractWidget.framework.getLanguageMgr().getCurrentLanguage("LANG_COMPONENT_HMI").getHmiCode().startsWith("de");
        } catch (Throwable t) { OwnTheme.say("Customizer in English: " + t); }
    }

    private void label(int index, String value, int size, int y, int color) {
        if (labels[index] != null) manager.destroy(labels[index]);
        labels[index] = null;
        if (value.length() == 0) return;
        IWrappedFont face = OwnFont.of(size, value, font);
        IWrappedNode3DText text = OwnFont.text(manager, root, "customizer_" + index, value, face, 2);
        labels[index] = text;
        text.setColor(EALManager.createColorCode(color));
        text.setPosition(OwnScreen.of(76, 64), y, 0f);
    }

    public void show(OwnCustomizer current) {
        root.setPosition(-menu.getX(), -menu.getY(), 0f);
        if (session == current) return;
        session = current;
        shown = null;
        run();
    }

    public void run() {
        if (session == null) return;
        try {
            update();
        } catch (Throwable t) {
            OwnTheme.say("Customizer display: " + t);
        }
    }

    private void update() {
        boolean running = session.running();
        String[] now = session.display(german);
        if (!Arrays.equals(now, shown)) {
            shown = now;
            boolean code = OwnCustomizer.QR_URL.equals(now[1]) && now[2].length() > 0;
            if (code && qr == null) {
                qr = OwnList.image(manager, root, "customizer_qr.png", HMIImage.PIXEL_FORMAT_RGBA8888, 1, menu);
                // Audi's rotary dial occupies the right edge of the stock settings screen.
                if (OwnTheme.on()) {
                    qr.setPosition(OwnScreen.of(708, 528), 116, 0f);
                } else {
                    OwnPage.size(qr, 210, 210);
                    qr.setPosition(OwnScreen.of(512, 406), 132, 0f);
                }
            }
            if (qr != null) qr.setVisible(code);
            label(0, "Car Customizer", 36, 110, 0xffffffff);
            label(1, now[0], code ? 20 : 26, 167, 0xffc7ccd4);
            label(2, now[2].length() == 0 ? "" : "PIN  " + now[2], 54, 247, 0xffffffff);
            label(3, now[1], 20, 303, 0xffc7ccd4);
            String hint = german ? "Dr\u00fccken zum erneuten Start" : "Press to try again";
            if (running) hint = now[2].length() == 0 ? "" : german ? "App oder Browser \u00f6ffnen" : "Open the app or browser";
            label(4, hint, 21, 383, 0xffaeb4be);
            menu.setCompositesDirty(true);
            menu.triggerRepaint();
        }
        if (running) AbstractWidget.framework.getHMIService().getEventDispatcher().postEvent(new RunnableEvent(this), 400);
    }

    public void drop() {
        session = null;
        for (int i = 0; i < labels.length; i++) if (labels[i] != null) manager.destroy(labels[i]);
        if (qr != null) manager.destroy(qr);
        manager.destroy(background);
        manager.destroy(root);
    }
}
