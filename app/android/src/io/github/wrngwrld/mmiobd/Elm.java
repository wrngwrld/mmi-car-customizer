package io.github.wrngwrld.mmiobd;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

final class Elm {
    private static final Set<String> SETUP = new HashSet<>(Arrays.asList("ATZ", "ATI", "ATE0", "ATL0", "ATS0", "ATH0", "ATAT1", "ATSP0", "ATDPN", "ATRV", "ATSH7E0", "ATSH7DF", "ATMMI", "ATMMIT", "ATMMIF"));
    static String hex(int i) { return String.format(Locale.ROOT, "%02X", i); }
    /** Only questions get through to the car: standard values (service 01) and what sets the adapter itself up. Nothing that clears, codes or writes */
    static boolean allowed(String s) { return SETUP.contains(s) || s.matches("01[0-9A-Fa-f]{2}"); }
    /** without spaces and without a repeated question, lines parted by \r */
    static String clean(String raw, String question) {
        StringBuilder b = new StringBuilder();
        for (char c : raw.toCharArray()) if (c == '\r' || c == '\n') b.append('\r'); else if (c > 32 && c < 127) b.append(c);
        String s = b.toString().replaceAll("^\r+", ""); if (s.startsWith(question)) s = s.substring(question.length());
        return s.replaceAll("\r+", "\r").replaceAll("^\r|\r$", "");
    }
    /** so many bytes of the first answer to this question, or null */
    static int[] bytes(String answer, int pid, int count) { java.util.List<int[]> l = every(answer, pid, count); return l.isEmpty() ? null : l.get(0); }
    /** and of every one: engine and gearbox may both answer */
    static java.util.List<int[]> every(String answer, int pid, int count) {
        java.util.List<int[]> all = new java.util.ArrayList<>();
        for (String line : answer.split("\r")) {
            if (line.startsWith("SEARCHING...")) line = line.substring(12);
            if (!line.matches("41" + hex(pid) + "[0-9A-Fa-f]{" + 2 * count + "}.*")) continue;
            int[] b = new int[count]; for (int i = 0; i < count; i++) b[i] = Integer.parseInt(line.substring(4 + 2 * i, 6 + 2 * i), 16); all.add(b);
        }
        return all;
    }
}
