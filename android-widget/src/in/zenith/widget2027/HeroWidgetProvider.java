package in.zenith.widget2027;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import java.util.List;

public class HeroWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TICK_NEXT = "in.zenith.widget2027.ACTION_TICK_NEXT";

    private static final int COLOR_COUNT_ACTIVE = Color.parseColor("#38BDF8");
    private static final int COLOR_COUNT_DONE = Color.parseColor("#4ADE80");
    private static final int COLOR_TEXT_CREAM = Color.parseColor("#F4F6F8");
    private static final int COLOR_TEXT_LATTE = Color.parseColor("#AEB6C2");

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (ACTION_TICK_NEXT.equals(action)) {
            ExamStore.toggleNextPendingWeeklyTask(context);
            ExamStore.refreshAllWidgets(context);
        } else if (Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            ExamStore.refreshAllWidgets(context);
        }
    }

    private static PendingIntent tickNextIntent(Context ctx) {
        Intent intent = new Intent(ctx, HeroWidgetProvider.class);
        intent.setAction(ACTION_TICK_NEXT);
        return PendingIntent.getBroadcast(
            ctx,
            200,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static void updateWidgets(Context ctx, AppWidgetManager mgr, int[] ids) {
        String comedkDate = ExamStore.getDate(ctx, ExamStore.IDS[0], ExamStore.DEFAULT_DATES[0]);
        int comedkDays = ExamStore.daysRemaining(comedkDate);
        int aeeeDays = ExamStore.daysRemaining(ExamStore.getDate(ctx, ExamStore.IDS[1], ExamStore.DEFAULT_DATES[1]));
        int viteeeDays = ExamStore.daysRemaining(ExamStore.getDate(ctx, ExamStore.IDS[2], ExamStore.DEFAULT_DATES[2]));
        int wbjeeDays = ExamStore.daysRemaining(ExamStore.getDate(ctx, ExamStore.IDS[3], ExamStore.DEFAULT_DATES[3]));

        List<ExamStore.WeeklyTask> tasks = ExamStore.getWeeklyTasks(ctx);
        int total = tasks.size();
        int done = ExamStore.getWeeklyDoneCount(tasks);
        int pct = ExamStore.getWeeklyPercent(tasks);
        ExamStore.WeeklyTask next = ExamStore.getNextPendingWeeklyTask(tasks);

        String nextText;
        int nextColor;
        boolean showTick;
        if (total == 0) {
            nextText = "Tap to add weekly tasks";
            nextColor = COLOR_TEXT_LATTE;
            showTick = false;
        } else if (next == null) {
            nextText = "All weekly tasks done!";
            nextColor = COLOR_COUNT_DONE;
            showTick = false;
        } else {
            nextText = next.text;
            nextColor = COLOR_TEXT_CREAM;
            showTick = true;
        }

        boolean allDone = total > 0 && done == total;
        String countText = done + "/" + total;
        int countColor = allDone ? COLOR_COUNT_DONE : COLOR_COUNT_ACTIVE;

        for (int id : ids) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_hero);
            rv.setTextViewText(R.id.hero_days, String.valueOf(comedkDays));
            rv.setTextViewText(R.id.hero_unit, comedkDays == 1 ? "day left" : "days left");
            rv.setTextViewText(R.id.hero_date_pill, ExamStore.formatPillDate(comedkDate));
            rv.setTextViewText(R.id.chip_aeee, aeeeDays + "d");
            rv.setTextViewText(R.id.chip_viteee, viteeeDays + "d");
            rv.setTextViewText(R.id.chip_wbjee, wbjeeDays + "d");

            rv.setTextViewText(R.id.hero_weekly_next, nextText);
            rv.setTextColor(R.id.hero_weekly_next, nextColor);
            rv.setTextViewText(R.id.hero_weekly_count, countText);
            rv.setTextColor(R.id.hero_weekly_count, countColor);
            rv.setProgressBar(R.id.hero_weekly_progress, 100, pct, false);
            rv.setViewVisibility(R.id.hero_weekly_tick_btn, showTick ? View.VISIBLE : View.GONE);

            rv.setOnClickPendingIntent(R.id.widget_root, ExamStore.openAppIntent(ctx));
            rv.setOnClickPendingIntent(R.id.hero_weekly_bar, ExamStore.openWeeklyIntent(ctx));
            if (showTick) {
                rv.setOnClickPendingIntent(R.id.hero_weekly_tick_btn, tickNextIntent(ctx));
            }
            mgr.updateAppWidget(id, rv);
        }
    }
}
