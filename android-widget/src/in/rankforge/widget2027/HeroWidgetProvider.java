package in.rankforge.widget2027;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class HeroWidgetProvider extends AppWidgetProvider {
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
        int wbjeeDays = ExamStore.daysRemaining(ExamStore.getDate(ctx, ExamStore.IDS[3], ExamStore.DEFAULT_DATES[3]));

        for (int id : ids) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_hero);
            rv.setTextViewText(R.id.hero_days, String.valueOf(comedkDays));
            rv.setTextViewText(R.id.hero_unit, comedkDays == 1 ? "day left" : "days left");
            rv.setTextViewText(R.id.hero_date_pill, ExamStore.formatPillDate(comedkDate));
            rv.setTextViewText(R.id.chip_aeee, aeeeDays + "d");
            rv.setTextViewText(R.id.chip_viteee, viteeeDays + "d");
            rv.setTextViewText(R.id.chip_wbjee, wbjeeDays + "d");
            rv.setOnClickPendingIntent(R.id.widget_root, ExamStore.openAppIntent(ctx));
            mgr.updateAppWidget(id, rv);
        }
    }
}
