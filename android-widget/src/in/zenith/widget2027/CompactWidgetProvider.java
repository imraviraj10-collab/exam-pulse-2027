package in.zenith.widget2027;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;
import java.util.List;

public class CompactWidgetProvider extends AppWidgetProvider {
    private static final int COLOR_COUNT_ACTIVE = Color.parseColor("#38BDF8");
    private static final int COLOR_COUNT_DONE = Color.parseColor("#4ADE80");

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            ExamStore.refreshAllWidgets(context);
        }
    }

    public static void updateWidgets(Context ctx, AppWidgetManager mgr, int[] ids) {
        String comedkDate = ExamStore.getDate(ctx, ExamStore.IDS[0], ExamStore.DEFAULT_DATES[0]);
        int comedkDays = ExamStore.daysRemaining(comedkDate);
        int aeeeDays = ExamStore.daysRemaining(ExamStore.getDate(ctx, ExamStore.IDS[1], ExamStore.DEFAULT_DATES[1]));
        int viteeeDays = ExamStore.daysRemaining(ExamStore.getDate(ctx, ExamStore.IDS[2], ExamStore.DEFAULT_DATES[2]));

        List<ExamStore.WeeklyTask> tasks = ExamStore.getWeeklyTasks(ctx);
        int total = tasks.size();
        int done = ExamStore.getWeeklyDoneCount(tasks);
        int pct = ExamStore.getWeeklyPercent(tasks);
        boolean allDone = total > 0 && done == total;

        for (int id : ids) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_compact);
            rv.setTextViewText(R.id.compact_days, String.valueOf(comedkDays));
            rv.setTextViewText(R.id.compact_unit, comedkDays == 1 ? "day left" : "days left");
            rv.setTextViewText(R.id.compact_weekly_count, done + "/" + total);
            rv.setTextColor(R.id.compact_weekly_count, allDone ? COLOR_COUNT_DONE : COLOR_COUNT_ACTIVE);
            rv.setProgressBar(R.id.compact_weekly_progress, 100, pct, false);
            rv.setTextViewText(R.id.compact_footer, "AEEE " + aeeeDays + "d · VIT " + viteeeDays + "d");
            rv.setOnClickPendingIntent(R.id.widget_root, ExamStore.openAppIntent(ctx));
            rv.setOnClickPendingIntent(R.id.compact_weekly_bar, ExamStore.openWeeklyIntent(ctx));
            mgr.updateAppWidget(id, rv);
        }
    }
}
