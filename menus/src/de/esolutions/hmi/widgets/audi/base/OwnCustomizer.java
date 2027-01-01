package de.esolutions.hmi.widgets.audi.base;

import java.io.*;

/** One Wi-Fi session for the entire HMI, including when the settings page is reopened. */
public final class OwnCustomizer extends Thread {
    private static OwnCustomizer active;
    private static final String[] CARDS = { "/fs/sda0", "/fs/sdb0" };
    public static final String QR_URL = "http://10.173.189.1:49152";
    private boolean running = true;
    private String address = "", pin = "";
    private String de = "Customizer startet ...", en = "Starting customizer ...";

    private OwnCustomizer() {
        super("Car Customizer");
        setDaemon(true);
    }

    public static synchronized OwnCustomizer open() {
        if (active == null || !active.running()) {
            OwnCustomizer next = new OwnCustomizer();
            next.start();
            active = next;
        }
        return active;
    }

    public synchronized boolean running() { return running; }

    public synchronized String[] display(boolean german) {
        return new String[] { german ? de : en, address, pin };
    }

    private synchronized void status(String german, String english) {
        de = german;
        en = english;
    }

    private static boolean wifiCard(String root) throws IOException {
        File mode = new File(root + "/mod/a4carmenu/MODE");
        if (!mode.isFile() || !new File(root + "/mod/custom.sh").isFile()
                || !new File(root + "/mod/a4carmenu/server.py").isFile()) return false;
        BufferedReader in = new BufferedReader(new FileReader(mode));
        try {
            String line = in.readLine();
            return line != null && "wifi".equals(line.trim()) && in.readLine() == null;
        } finally { in.close(); }
    }

    public void run() {
        try {
            String card = null;
            for (int i = 0; i < CARDS.length; i++) {
                String mount = CARDS[i];
                if (!wifiCard(mount)) {
                    mount = "/net/mmx" + mount;
                    if (!wifiCard(mount)) continue;
                }
                if (card != null) {
                    status("Nur eine WLAN-Karte einlegen", "Insert only one Wi-Fi card");
                    return;
                }
                card = mount;
            }
            if (card == null) {
                status("WLAN-SD-Karte einlegen", "Insert the Wi-Fi SD card");
                return;
            }
            // Fixed mounts and Wi-Fi mode only. Merge diagnostics so neither pipe can stall the installer.
            Process child = Runtime.getRuntime().exec(new String[] { "/bin/sh", "-c",
                "exec /bin/sh " + card + "/mod/custom.sh --wifi-only 2>&1" });
            child.getOutputStream().close();
            BufferedReader lines = new BufferedReader(new InputStreamReader(child.getInputStream()));
            try {
                String line;
                while ((line = lines.readLine()) != null) message(line.trim());
            } finally { lines.close(); }
            int result = child.waitFor();
            if (result != 0 && !failed) status("Start fehlgeschlagen. GEM verwenden", "Failed. Use the engineering menu");
            else if (!failed && !done) status("Sitzung beendet", "Session ended");
        } catch (Throwable t) {
            OwnTheme.say("Customizer: " + t);
            status("Start fehlgeschlagen. GEM verwenden", "Failed. Use the engineering menu");
        } finally {
            synchronized (this) {
                running = false;
                address = pin = "";
            }
        }
    }

    private boolean failed, done, written;
    private synchronized void message(String line) {
        if (line.startsWith("=== MMI car customizer")) {
            address = pin = "";
            status("Dateien werden gepr\u00fcft ...", "Checking files ...");
        } else if (line.startsWith("http://") && line.length() <= 28) {
            address = line;
        } else if (line.startsWith("Please restart the MMI")) {
            done = true;
            status("MMI neu starten", "Restart the MMI");
        } else if (line.startsWith("PIN: ") && line.length() == 9) {
            pin = line.substring(5);
            status("Mit dem MMI-WLAN verbinden", "Connect to the MMI Wi-Fi");
        } else if (line.equals("phone connected")) {
            status("Telefon verbunden", "Phone connected");
        } else if (line.startsWith("received:")) {
            status("Dateien werden empfangen ...", "Receiving files ...");
        } else if (line.startsWith("order from the phone:") || line.startsWith("--- ")) {
            address = pin = "";
            status("Wird ausgef\u00fchrt. Z\u00fcndung anlassen", "Working. Keep ignition on");
        } else if (line.endsWith(": written and checked")) {
            written = true;
        } else if (line.startsWith("Saving:")) {
            status("Speichern. Z\u00fcndung anlassen", "Saving. Keep ignition on");
        } else if (line.startsWith("DONE:")) {
            done = true;
            status("Fertig. MMI startet neu", "Done. Restarting MMI");
        } else if (line.startsWith("FAILED") || line.startsWith("Do not restart")) {
            failed = true;
            address = pin = "";
            if (line.indexOf("hotspot is off") >= 0)
                status("WLAN-Hotspot aktivieren", "Turn on the Wi-Fi hotspot");
            else if (line.indexOf("micropython") >= 0)
                status("M.I.B. auf SD-Karte fehlt", "M.I.B. missing on SD card");
            else if (!written && !line.startsWith("Do not restart"))
                status("Fehler. Log auf SD-Karte pr\u00fcfen", "Error. Check the log on the SD card");
            else status("Fehler. Nicht neu starten. Log pr\u00fcfen", "Error. Do not restart. Check log");
        }
    }
}
