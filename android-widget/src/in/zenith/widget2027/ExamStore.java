package in.zenith.widget2027;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class ExamStore {
    public static final String PREFS = "zenith_prefs";
    public static final String WEB_URL = "https://imraviraj10-collab.github.io/exam-pulse-2027/";
    public static final String EXTRA_OPEN_SECTION = "open_section";
    public static final String SECTION_WEEKLY = "weekly";

    private static final String KEY_WEEKLY_TASKS = "weekly_tasks";
    private static final String KEY_WEEKLY_SEEDED = "weekly_seeded";
    private static final String KEY_WEEKLY_TITLE = "weekly_title";

    public static final String[] IDS = { "comedk", "aeee", "viteee", "wbjee" };
    public static final String[] SHORT_NAMES = { "COMEDK", "AEEE", "VITEEE", "WBJEE" };
    public static final String[] FULL_NAMES = {
        "COMEDK UGET 2027",
        "AEEE 2027",
        "VITEEE 2027",
        "WBJEE 2027"
    };
    public static final String[] DEFAULT_DATES = {
        "2027-05-08",
        "2027-04-15",
        "2027-04-27",
        "2027-05-23"
    };
    public static final String[] SUBJECTS = {
        "Physics", "Chemistry", "Mathematics", "English", "Aptitude", "General"
    };
    private static final String[] MONTHS = {
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
    };

    private static final String[][] DEFAULT_WEEKLY_TASKS = {
        { "phy-electrostatics", "Electrostatics + Capacitance", "Physics" },
        { "chem-electrochem", "Electrochemistry", "Chemistry" },
        { "chem-kinetics", "Chemical Kinetics", "Chemistry" },
        { "math-matrices", "Matrices + Determinants", "Mathematics" },
        { "math-probability", "Probability", "Mathematics" }
    };

    public static final class WeeklyTask {
        public final String id;
        public String text;
        public String subject;
        public boolean done;

        public WeeklyTask(String id, String text, String subject, boolean done) {
            this.id = id;
            this.text = text;
            this.subject = subject;
            this.done = done;
        }
    }

    private ExamStore() {}

    public static String getDate(Context ctx, String id, String fallback) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String saved = prefs.getString("date_" + id, fallback);
        return (saved != null && saved.matches("\\d{4}-\\d{2}-\\d{2}")) ? saved : fallback;
    }

    public static void setDate(Context ctx, String id, int year, int month1Based, int day) {
        String val = String.format(Locale.US, "%04d-%02d-%02d", year, month1Based, day);
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString("date_" + id, val)
            .apply();
    }

    public static void resetDates(Context ctx) {
        SharedPreferences.Editor editor = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        for (String id : IDS) {
            editor.remove("date_" + id);
        }
        editor.apply();
    }

    public static int[] parseDate(String iso) {
        String[] parts = iso.split("-");
        return new int[] {
            Integer.parseInt(parts[0]),
            Integer.parseInt(parts[1]),
            Integer.parseInt(parts[2])
        };
    }

    public static int daysRemaining(String iso) {
        int[] p = parseDate(iso);
        Calendar target = Calendar.getInstance();
        target.set(p[0], p[1] - 1, p[2], 9, 0, 0);
        target.set(Calendar.MILLISECOND, 0);

        long diff = target.getTimeInMillis() - System.currentTimeMillis();
        if (diff <= 0L) return 0;
        return (int) (diff / 86400000L);
    }

    public static String formatPillDate(String iso) {
        int[] p = parseDate(iso);
        String mon = (p[1] >= 1 && p[1] <= 12) ? MONTHS[p[1] - 1] : "???";
        return p[2] + " " + mon + " " + p[0];
    }

    public static String getDefaultWeekLabel() {
        Calendar mon = Calendar.getInstance();
        int dow = mon.get(Calendar.DAY_OF_WEEK);
        int diffToMon = (dow == Calendar.SUNDAY) ? -6 : (Calendar.MONDAY - dow);
        mon.add(Calendar.DAY_OF_MONTH, diffToMon);

        Calendar sun = (Calendar) mon.clone();
        sun.add(Calendar.DAY_OF_MONTH, 6);

        return mon.get(Calendar.DAY_OF_MONTH) + " " + MONTHS[mon.get(Calendar.MONTH)]
            + " – " + sun.get(Calendar.DAY_OF_MONTH) + " " + MONTHS[sun.get(Calendar.MONTH)];
    }

    public static String getWeeklyLabel(Context ctx) {
        String saved = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_WEEKLY_TITLE, "");
        if (saved != null && !saved.trim().isEmpty()) {
            return saved.trim();
        }
        return getDefaultWeekLabel();
    }

    public static List<WeeklyTask> getWeeklyTasks(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean seeded = prefs.getBoolean(KEY_WEEKLY_SEEDED, false);
        String raw = prefs.getString(KEY_WEEKLY_TASKS, null);

        List<WeeklyTask> tasks = new ArrayList<>();
        if (raw != null && !raw.isEmpty()) {
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj == null) continue;
                    String id = obj.optString("id", "wk-" + i);
                    String text = obj.optString("text", "").trim();
                    if (text.isEmpty()) continue;
                    String subject = obj.optString("subject", "Physics");
                    boolean done = obj.optBoolean("done", false);
                    tasks.add(new WeeklyTask(id, text, subject, done));
                }
            } catch (JSONException ignored) {
                tasks.clear();
            }
        }

        if (!seeded && tasks.isEmpty()) {
            tasks = buildDefaultWeeklyTasks();
            saveWeeklyTasks(ctx, tasks);
        }
        return tasks;
    }

    private static List<WeeklyTask> buildDefaultWeeklyTasks() {
        List<WeeklyTask> list = new ArrayList<>();
        for (String[] row : DEFAULT_WEEKLY_TASKS) {
            list.add(new WeeklyTask(row[0], row[1], row[2], false));
        }
        return list;
    }

    public static void saveWeeklyTasks(Context ctx, List<WeeklyTask> tasks) {
        JSONArray arr = new JSONArray();
        for (WeeklyTask t : tasks) {
            if (t == null || t.text == null || t.text.trim().isEmpty()) continue;
            try {
                JSONObject obj = new JSONObject();
                obj.put("id", t.id);
                obj.put("text", t.text.trim());
                obj.put("subject", t.subject == null || t.subject.isEmpty() ? "Physics" : t.subject);
                obj.put("done", t.done);
                arr.put(obj);
            } catch (JSONException ignored) {
                // Skip malformed entry
            }
        }
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_WEEKLY_TASKS, arr.toString())
            .putBoolean(KEY_WEEKLY_SEEDED, true)
            .apply();
    }

    public static void addWeeklyTask(Context ctx, String text, String subject) {
        String clean = text == null ? "" : text.trim();
        if (clean.isEmpty()) return;
        List<WeeklyTask> tasks = getWeeklyTasks(ctx);
        String id = "wk-" + System.currentTimeMillis() + "-" + tasks.size();
        tasks.add(new WeeklyTask(id, clean, subject == null ? "Physics" : subject, false));
        saveWeeklyTasks(ctx, tasks);
    }

    public static void updateWeeklyTask(Context ctx, String id, String text, String subject) {
        String clean = text == null ? "" : text.trim();
        if (clean.isEmpty()) return;
        List<WeeklyTask> tasks = getWeeklyTasks(ctx);
        for (WeeklyTask t : tasks) {
            if (t.id.equals(id)) {
                t.text = clean;
                t.subject = subject == null || subject.isEmpty() ? "Physics" : subject;
                break;
            }
        }
        saveWeeklyTasks(ctx, tasks);
    }

    public static boolean toggleWeeklyTask(Context ctx, String id) {
        List<WeeklyTask> tasks = getWeeklyTasks(ctx);
        boolean newState = false;
        for (WeeklyTask t : tasks) {
            if (t.id.equals(id)) {
                t.done = !t.done;
                newState = t.done;
                break;
            }
        }
        saveWeeklyTasks(ctx, tasks);
        return newState;
    }

    public static WeeklyTask toggleNextPendingWeeklyTask(Context ctx) {
        List<WeeklyTask> tasks = getWeeklyTasks(ctx);
        WeeklyTask target = getNextPendingWeeklyTask(tasks);
        if (target == null) return null;
        target.done = true;
        saveWeeklyTasks(ctx, tasks);
        return target;
    }

    public static void deleteWeeklyTask(Context ctx, String id) {
        List<WeeklyTask> tasks = getWeeklyTasks(ctx);
        for (int i = tasks.size() - 1; i >= 0; i--) {
            if (tasks.get(i).id.equals(id)) {
                tasks.remove(i);
            }
        }
        saveWeeklyTasks(ctx, tasks);
    }

    public static void clearDoneWeeklyTasks(Context ctx) {
        List<WeeklyTask> tasks = getWeeklyTasks(ctx);
        for (int i = tasks.size() - 1; i >= 0; i--) {
            if (tasks.get(i).done) {
                tasks.remove(i);
            }
        }
        saveWeeklyTasks(ctx, tasks);
    }

    public static void resetWeeklyTasks(Context ctx) {
        saveWeeklyTasks(ctx, buildDefaultWeeklyTasks());
    }

    public static int getWeeklyDoneCount(List<WeeklyTask> tasks) {
        int done = 0;
        for (WeeklyTask t : tasks) {
            if (t.done) done++;
        }
        return done;
    }

    public static int getWeeklyPercent(List<WeeklyTask> tasks) {
        if (tasks.isEmpty()) return 0;
        return Math.round((getWeeklyDoneCount(tasks) * 100f) / tasks.size());
    }

    public static WeeklyTask getNextPendingWeeklyTask(List<WeeklyTask> tasks) {
        for (WeeklyTask t : tasks) {
            if (!t.done) return t;
        }
        return null;
    }

    public static String shortSubject(String subject) {
        if (subject == null) return "GEN";
        switch (subject) {
            case "Physics": return "PHY";
            case "Chemistry": return "CHEM";
            case "Mathematics": return "MATH";
            case "English": return "ENG";
            case "Aptitude": return "APT";
            default: return "GEN";
        }
    }

    public static PendingIntent openAppIntent(Context ctx) {
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            ctx,
            100,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static PendingIntent openWeeklyIntent(Context ctx) {
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(EXTRA_OPEN_SECTION, SECTION_WEEKLY);
        return PendingIntent.getActivity(
            ctx,
            101,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static void refreshAllWidgets(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] heroIds = mgr.getAppWidgetIds(new ComponentName(ctx, HeroWidgetProvider.class));
        if (heroIds != null && heroIds.length > 0) {
            HeroWidgetProvider.updateWidgets(ctx, mgr, heroIds);
        }
        int[] compactIds = mgr.getAppWidgetIds(new ComponentName(ctx, CompactWidgetProvider.class));
        if (compactIds != null && compactIds.length > 0) {
            CompactWidgetProvider.updateWidgets(ctx, mgr, compactIds);
        }
    }
}
