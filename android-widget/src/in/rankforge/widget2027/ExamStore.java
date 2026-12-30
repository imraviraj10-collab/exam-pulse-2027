package in.rankforge.widget2027;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.Calendar;
import java.util.Locale;

public final class ExamStore {
    public static final String PREFS = "rankforge_prefs";
    public static final String WEB_URL = "https://imraviraj10-collab.github.io/exam-pulse-2027/";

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
    private static final String[] MONTHS = {
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
    };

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
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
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
