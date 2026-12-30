package in.rankforge.widget2027;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final int BG_DARK = Color.parseColor("#130E0C");
    private static final int CARD_BG = Color.parseColor("#1D1612");
    private static final int CARD_STROKE = Color.parseColor("#3B2C24");
    private static final int ACCENT = Color.parseColor("#E06D43");
    private static final int ACCENT_SOFT = Color.parseColor("#331E16");
    private static final int COPPER = Color.parseColor("#E5A24C");
    private static final int TEXT_CREAM = Color.parseColor("#F7EFE6");
    private static final int TEXT_LATTE = Color.parseColor("#CBBBA9");
    private static final int TEXT_MOCHA = Color.parseColor("#968475");

    private LinearLayout cardsContainer;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildUi();
    }

    @Override
    protected void onResume() {
        super.onResume();
        populateExamCards();
        ExamStore.refreshAllWidgets(this);
    }

    private int dp(int value) {
        return (int) TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        );
    }

    private GradientDrawable roundRect(int fill, int stroke, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(dp(radiusDp));
        if (stroke != 0) {
            gd.setStroke(dp(1), stroke);
        }
        return gd;
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG_DARK);
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(42), dp(20), dp(32));
        scroll.addView(root);

        // Top copper bar
        View bar = new View(this);
        LinearLayout.LayoutParams barLp = new LinearLayout.LayoutParams(dp(42), dp(4));
        barLp.bottomMargin = dp(12);
        bar.setLayoutParams(barLp);
        GradientDrawable barBg = new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[] { ACCENT, COPPER }
        );
        barBg.setCornerRadius(dp(4));
        bar.setBackground(barBg);
        root.addView(bar);

        // Title
        TextView title = new TextView(this);
        title.setText("RankForge 2027");
        title.setTextColor(TEXT_CREAM);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Tap any exam card to adjust its date. Your home screen widgets update instantly.");
        subtitle.setTextColor(TEXT_LATTE);
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = dp(6);
        subLp.bottomMargin = dp(20);
        subtitle.setLayoutParams(subLp);
        root.addView(subtitle);

        // Exam cards container
        cardsContainer = new LinearLayout(this);
        cardsContainer.setOrientation(LinearLayout.VERTICAL);
        root.addView(cardsContainer);

        // Open Full Web App button
        TextView openWebBtn = new TextView(this);
        openWebBtn.setText("Open Full RankForge Web App →");
        openWebBtn.setTextColor(Color.WHITE);
        openWebBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f);
        openWebBtn.setTypeface(Typeface.DEFAULT_BOLD);
        openWebBtn.setGravity(Gravity.CENTER);
        openWebBtn.setBackground(roundRect(ACCENT, 0, 12));
        openWebBtn.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams webLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        webLp.topMargin = dp(10);
        openWebBtn.setLayoutParams(webLp);
        openWebBtn.setOnClickListener(v -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(ExamStore.WEB_URL)));
            } catch (Exception e) {
                Toast.makeText(this, "Could not open browser", Toast.LENGTH_SHORT).show();
            }
        });
        root.addView(openWebBtn);

        // Action row: Refresh + Reset
        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        rowLp.topMargin = dp(10);
        btnRow.setLayoutParams(rowLp);

        TextView refreshBtn = makeSecondaryButton("Refresh Widgets");
        LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        rLp.rightMargin = dp(5);
        refreshBtn.setLayoutParams(rLp);
        refreshBtn.setOnClickListener(v -> {
            ExamStore.refreshAllWidgets(this);
            populateExamCards();
            Toast.makeText(this, "Widgets refreshed!", Toast.LENGTH_SHORT).show();
        });

        TextView resetBtn = makeSecondaryButton("Reset Dates");
        LinearLayout.LayoutParams rsLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        rsLp.leftMargin = dp(5);
        resetBtn.setLayoutParams(rsLp);
        resetBtn.setOnClickListener(v -> {
            ExamStore.resetDates(this);
            ExamStore.refreshAllWidgets(this);
            populateExamCards();
            Toast.makeText(this, "Dates reset to defaults", Toast.LENGTH_SHORT).show();
        });

        btnRow.addView(refreshBtn);
        btnRow.addView(resetBtn);
        root.addView(btnRow);

        // Widget placement tip card
        LinearLayout tipCard = new LinearLayout(this);
        tipCard.setOrientation(LinearLayout.VERTICAL);
        tipCard.setBackground(roundRect(ACCENT_SOFT, Color.parseColor("#6E3A26"), 14));
        tipCard.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams tipLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        tipLp.topMargin = dp(20);
        tipCard.setLayoutParams(tipLp);

        TextView tipTitle = new TextView(this);
        tipTitle.setText("HOW TO ADD WIDGET");
        tipTitle.setTextColor(ACCENT);
        tipTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        tipTitle.setTypeface(Typeface.DEFAULT_BOLD);
        tipTitle.setLetterSpacing(0.08f);
        tipCard.addView(tipTitle);

        TextView tipBody = new TextView(this);
        tipBody.setText("Long-press your home screen → Widgets → RankForge → pick Hero (4×2) or Compact (2×2). Zero permissions, offline forever.");
        tipBody.setTextColor(TEXT_LATTE);
        tipBody.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        LinearLayout.LayoutParams bodyLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        bodyLp.topMargin = dp(4);
        tipBody.setLayoutParams(bodyLp);
        tipCard.addView(tipBody);
        root.addView(tipCard);

        setContentView(scroll);
        populateExamCards();
    }

    private TextView makeSecondaryButton(String label) {
        TextView btn = new TextView(this);
        btn.setText(label);
        btn.setTextColor(TEXT_CREAM);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setBackground(roundRect(CARD_BG, CARD_STROKE, 12));
        btn.setPadding(dp(12), dp(12), dp(12), dp(12));
        return btn;
    }

    private void populateExamCards() {
        if (cardsContainer == null) return;
        cardsContainer.removeAllViews();

        for (int i = 0; i < ExamStore.IDS.length; i++) {
            final int idx = i;
            String id = ExamStore.IDS[i];
            String fullName = ExamStore.FULL_NAMES[i];
            String dateIso = ExamStore.getDate(this, id, ExamStore.DEFAULT_DATES[i]);
            int days = ExamStore.daysRemaining(dateIso);
            boolean primary = (i == 0);

            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.HORIZONTAL);
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setBackground(roundRect(
                primary ? Color.parseColor("#241914") : CARD_BG,
                primary ? Color.parseColor("#7A402A") : CARD_STROKE,
                16
            ));
            card.setPadding(dp(16), dp(15), dp(16), dp(15));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            );
            lp.bottomMargin = dp(10);
            card.setLayoutParams(lp);

            LinearLayout left = new LinearLayout(this);
            left.setOrientation(LinearLayout.VERTICAL);
            left.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            TextView badge = new TextView(this);
            badge.setText(primary ? "PRIMARY TARGET · TAP TO EDIT" : "SECONDARY · TAP TO EDIT");
            badge.setTextColor(primary ? ACCENT : TEXT_MOCHA);
            badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f);
            badge.setTypeface(Typeface.DEFAULT_BOLD);
            badge.setLetterSpacing(0.06f);
            left.addView(badge);

            TextView name = new TextView(this);
            name.setText(fullName);
            name.setTextColor(TEXT_CREAM);
            name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f);
            name.setTypeface(Typeface.DEFAULT_BOLD);
            LinearLayout.LayoutParams nLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            );
            nLp.topMargin = dp(3);
            name.setLayoutParams(nLp);
            left.addView(name);

            TextView dt = new TextView(this);
            dt.setText(ExamStore.formatPillDate(dateIso));
            dt.setTextColor(TEXT_MOCHA);
            dt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
            dt.setTypeface(Typeface.MONOSPACE);
            left.addView(dt);

            LinearLayout right = new LinearLayout(this);
            right.setOrientation(LinearLayout.VERTICAL);
            right.setGravity(Gravity.END);

            TextView dNum = new TextView(this);
            dNum.setText(String.valueOf(days));
            dNum.setTextColor(primary ? COPPER : TEXT_CREAM);
            dNum.setTextSize(TypedValue.COMPLEX_UNIT_SP, primary ? 34f : 26f);
            dNum.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            dNum.setIncludeFontPadding(false);
            right.addView(dNum);

            TextView dLbl = new TextView(this);
            dLbl.setText(days == 1 ? "day left" : "days left");
            dLbl.setTextColor(TEXT_LATTE);
            dLbl.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
            right.addView(dLbl);

            card.addView(left);
            card.addView(right);

            card.setOnClickListener(v -> {
                int[] p = ExamStore.parseDate(ExamStore.getDate(this, ExamStore.IDS[idx], ExamStore.DEFAULT_DATES[idx]));
                DatePickerDialog dlg = new DatePickerDialog(
                    this,
                    (picker, year, month0, day) -> {
                        ExamStore.setDate(this, ExamStore.IDS[idx], year, month0 + 1, day);
                        ExamStore.refreshAllWidgets(this);
                        populateExamCards();
                        Toast.makeText(this, ExamStore.SHORT_NAMES[idx] + " date updated!", Toast.LENGTH_SHORT).show();
                    },
                    p[0],
                    p[1] - 1,
                    p[2]
                );
                dlg.show();
            });

            cardsContainer.addView(card);
        }
    }
}
