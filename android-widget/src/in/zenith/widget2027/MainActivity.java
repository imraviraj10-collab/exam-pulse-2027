package in.zenith.widget2027;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import java.util.List;

public class MainActivity extends Activity {
    private static final int BG_DARK = Color.parseColor("#08090B");
    private static final int CARD_BG = Color.parseColor("#13161B");
    private static final int CARD_STROKE = Color.parseColor("#232830");
    private static final int ACCENT = Color.parseColor("#C4F135");
    private static final int ACCENT_SOFT = Color.parseColor("#1A240C");
    private static final int CYAN = Color.parseColor("#38BDF8");
    private static final int EMERALD = Color.parseColor("#4ADE80");
    private static final int EMERALD_SOFT = Color.parseColor("#0F281A");
    private static final int TEXT_CREAM = Color.parseColor("#F4F6F8");
    private static final int TEXT_LATTE = Color.parseColor("#AEB6C2");
    private static final int TEXT_MOCHA = Color.parseColor("#76808F");

    private ScrollView scrollView;
    private LinearLayout cardsContainer;
    private LinearLayout weeklyCard;
    private LinearLayout weeklyListContainer;
    private TextView weeklyCountBadge;
    private TextView weeklySubtitleView;
    private ProgressBar weeklyProgressBar;
    private LinearLayout weeklyFooterActions;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildUi();
        handleIntentScroll(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntentScroll(intent);
    }

    @Override
    protected void onResume() {
        super.onResume();
        populateExamCards();
        populateWeeklyTasks();
        ExamStore.refreshAllWidgets(this);
    }

    private void handleIntentScroll(Intent intent) {
        if (intent == null || scrollView == null || weeklyCard == null) return;
        String section = intent.getStringExtra(ExamStore.EXTRA_OPEN_SECTION);
        if (ExamStore.SECTION_WEEKLY.equals(section)) {
            intent.removeExtra(ExamStore.EXTRA_OPEN_SECTION);
            scrollView.post(() -> scrollView.smoothScrollTo(0, Math.max(0, weeklyCard.getTop() - dp(12))));
        }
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
        scrollView = new ScrollView(this);
        scrollView.setBackgroundColor(BG_DARK);
        scrollView.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(42), dp(20), dp(32));
        scrollView.addView(root);

        // Top Electric Lime → Cyan bar
        View bar = new View(this);
        LinearLayout.LayoutParams barLp = new LinearLayout.LayoutParams(dp(42), dp(4));
        barLp.bottomMargin = dp(12);
        bar.setLayoutParams(barLp);
        GradientDrawable barBg = new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[] { ACCENT, CYAN }
        );
        barBg.setCornerRadius(dp(4));
        bar.setBackground(barBg);
        root.addView(bar);

        // Title
        TextView title = new TextView(this);
        title.setText("Zenith 2027");
        title.setTextColor(TEXT_CREAM);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Tap an exam card to change its date, or tick weekly tasks below. Your widgets update instantly.");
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

        // Weekly tasks card (synced directly with home screen widgets)
        weeklyCard = buildWeeklyCard();
        root.addView(weeklyCard);

        // Open Full Web App button
        TextView openWebBtn = new TextView(this);
        openWebBtn.setText("Open Full Zenith Web App →");
        openWebBtn.setTextColor(BG_DARK);
        openWebBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f);
        openWebBtn.setTypeface(Typeface.DEFAULT_BOLD);
        openWebBtn.setGravity(Gravity.CENTER);
        openWebBtn.setBackground(roundRect(ACCENT, 0, 12));
        openWebBtn.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams webLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        webLp.topMargin = dp(14);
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
            populateWeeklyTasks();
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
        tipCard.setBackground(roundRect(ACCENT_SOFT, Color.parseColor("#455F16"), 14));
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
        tipBody.setText("Long-press your home screen → Widgets → Zenith → pick Hero (4×2) or Compact (2×2). Both show your weekly task bar. Tap ✓ on the Hero widget to quick-tick the next task, or tap the bar to manage tasks here.");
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

        setContentView(scrollView);
        populateExamCards();
        populateWeeklyTasks();
    }

    private LinearLayout buildWeeklyCard() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(roundRect(CARD_BG, Color.parseColor("#2C3340"), 16));
        card.setPadding(dp(16), dp(15), dp(16), dp(15));
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        cardLp.topMargin = dp(10);
        card.setLayoutParams(cardLp);

        // Header row
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout titleWrap = new LinearLayout(this);
        titleWrap.setOrientation(LinearLayout.VERTICAL);
        titleWrap.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView label = new TextView(this);
        label.setText("WEEKLY TASK BAR");
        label.setTextColor(ACCENT);
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        label.setLetterSpacing(0.08f);
        titleWrap.addView(label);

        weeklySubtitleView = new TextView(this);
        weeklySubtitleView.setText("Week of " + ExamStore.getWeeklyLabel(this));
        weeklySubtitleView.setTextColor(TEXT_CREAM);
        weeklySubtitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f);
        weeklySubtitleView.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams wsLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        wsLp.topMargin = dp(2);
        weeklySubtitleView.setLayoutParams(wsLp);
        titleWrap.addView(weeklySubtitleView);

        head.addView(titleWrap);

        weeklyCountBadge = new TextView(this);
        weeklyCountBadge.setText("0/0");
        weeklyCountBadge.setTextColor(CYAN);
        weeklyCountBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f);
        weeklyCountBadge.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        weeklyCountBadge.setBackground(roundRect(ACCENT_SOFT, Color.parseColor("#455F16"), 99));
        weeklyCountBadge.setPadding(dp(10), dp(4), dp(10), dp(4));
        head.addView(weeklyCountBadge);

        card.addView(head);

        // Progress bar
        weeklyProgressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        weeklyProgressBar.setMax(100);
        weeklyProgressBar.setProgress(0);
        weeklyProgressBar.setProgressDrawable(getDrawable(R.drawable.weekly_bar_progress));
        LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(7)
        );
        pbLp.topMargin = dp(12);
        pbLp.bottomMargin = dp(12);
        weeklyProgressBar.setLayoutParams(pbLp);
        card.addView(weeklyProgressBar);

        // Task list container
        weeklyListContainer = new LinearLayout(this);
        weeklyListContainer.setOrientation(LinearLayout.VERTICAL);
        card.addView(weeklyListContainer);

        // Footer actions (+ Add Task / Clear Done / Reset)
        weeklyFooterActions = new LinearLayout(this);
        weeklyFooterActions.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams fLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        fLp.topMargin = dp(8);
        weeklyFooterActions.setLayoutParams(fLp);
        card.addView(weeklyFooterActions);

        return card;
    }

    private void populateWeeklyTasks() {
        if (weeklyListContainer == null) return;
        weeklyListContainer.removeAllViews();
        weeklyFooterActions.removeAllViews();

        List<ExamStore.WeeklyTask> tasks = ExamStore.getWeeklyTasks(this);
        int total = tasks.size();
        int done = ExamStore.getWeeklyDoneCount(tasks);
        int pct = ExamStore.getWeeklyPercent(tasks);
        boolean allDone = total > 0 && done == total;

        weeklySubtitleView.setText("Week · " + ExamStore.getWeeklyLabel(this));
        weeklyCountBadge.setText(done + "/" + total + " · " + pct + "%");
        weeklyCountBadge.setTextColor(allDone ? EMERALD : CYAN);
        weeklyCountBadge.setBackground(roundRect(
            allDone ? EMERALD_SOFT : ACCENT_SOFT,
            allDone ? Color.parseColor("#21613B") : Color.parseColor("#455F16"),
            99
        ));
        weeklyProgressBar.setProgress(pct);

        if (tasks.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No weekly tasks yet. Tap \"+ Add Task\" to populate your widget bar.");
            empty.setTextColor(TEXT_MOCHA);
            empty.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
            empty.setPadding(dp(4), dp(8), dp(4), dp(8));
            weeklyListContainer.addView(empty);
        } else {
            for (final ExamStore.WeeklyTask task : tasks) {
                LinearLayout row = new LinearLayout(this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setBackground(roundRect(
                    task.done ? Color.parseColor("#0F1216") : Color.parseColor("#181C23"),
                    task.done ? Color.parseColor("#1E232B") : Color.parseColor("#282E38"),
                    11
                ));
                row.setPadding(dp(11), dp(9), dp(10), dp(9));
                LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                );
                rLp.bottomMargin = dp(6);
                row.setLayoutParams(rLp);

                TextView check = new TextView(this);
                check.setText(task.done ? "✓" : "");
                check.setTextColor(BG_DARK);
                check.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
                check.setTypeface(Typeface.DEFAULT_BOLD);
                check.setGravity(Gravity.CENTER);
                check.setBackground(roundRect(
                    task.done ? EMERALD : Color.TRANSPARENT,
                    task.done ? EMERALD : Color.parseColor("#4D5666"),
                    6
                ));
                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(dp(20), dp(20));
                cLp.rightMargin = dp(10);
                check.setLayoutParams(cLp);
                row.addView(check);

                LinearLayout textCol = new LinearLayout(this);
                textCol.setOrientation(LinearLayout.VERTICAL);
                textCol.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

                TextView name = new TextView(this);
                name.setText(task.text);
                name.setTextColor(task.done ? TEXT_MOCHA : TEXT_CREAM);
                name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
                name.setTypeface(task.done ? Typeface.DEFAULT : Typeface.DEFAULT_BOLD);
                if (task.done) {
                    name.setPaintFlags(name.getPaintFlags() | Paint.STRIKE_THRU_TEXT_FLAG);
                }
                textCol.addView(name);

                TextView subj = new TextView(this);
                subj.setText(ExamStore.shortSubject(task.subject));
                subj.setTextColor(task.done ? Color.parseColor("#525B6B") : ACCENT);
                subj.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f);
                subj.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
                textCol.addView(subj);

                row.addView(textCol);

                TextView editBtn = new TextView(this);
                editBtn.setText("Edit");
                editBtn.setTextColor(TEXT_LATTE);
                editBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f);
                editBtn.setTypeface(Typeface.DEFAULT_BOLD);
                editBtn.setBackground(roundRect(Color.parseColor("#20252E"), Color.parseColor("#323A47"), 7));
                editBtn.setPadding(dp(9), dp(5), dp(9), dp(5));
                editBtn.setOnClickListener(v -> showTaskDialog(task));
                row.addView(editBtn);

                row.setOnClickListener(v -> {
                    ExamStore.toggleWeeklyTask(this, task.id);
                    ExamStore.refreshAllWidgets(this);
                    populateWeeklyTasks();
                });

                weeklyListContainer.addView(row);
            }
        }

        TextView addBtn = new TextView(this);
        addBtn.setText("+ Add Task");
        addBtn.setTextColor(BG_DARK);
        addBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        addBtn.setTypeface(Typeface.DEFAULT_BOLD);
        addBtn.setGravity(Gravity.CENTER);
        addBtn.setBackground(roundRect(ACCENT, 0, 10));
        addBtn.setPadding(dp(12), dp(9), dp(12), dp(9));
        LinearLayout.LayoutParams aLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        aLp.rightMargin = dp(5);
        addBtn.setLayoutParams(aLp);
        addBtn.setOnClickListener(v -> showTaskDialog(null));
        weeklyFooterActions.addView(addBtn);

        if (done > 0) {
            TextView clearDoneBtn = new TextView(this);
            clearDoneBtn.setText("Clear Done (" + done + ")");
            clearDoneBtn.setTextColor(TEXT_CREAM);
            clearDoneBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
            clearDoneBtn.setTypeface(Typeface.DEFAULT_BOLD);
            clearDoneBtn.setGravity(Gravity.CENTER);
            clearDoneBtn.setBackground(roundRect(Color.parseColor("#181C23"), CARD_STROKE, 10));
            clearDoneBtn.setPadding(dp(12), dp(9), dp(12), dp(9));
            LinearLayout.LayoutParams cdLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            cdLp.leftMargin = dp(5);
            clearDoneBtn.setLayoutParams(cdLp);
            clearDoneBtn.setOnClickListener(v -> {
                ExamStore.clearDoneWeeklyTasks(this);
                ExamStore.refreshAllWidgets(this);
                populateWeeklyTasks();
                Toast.makeText(this, "Completed tasks cleared", Toast.LENGTH_SHORT).show();
            });
            weeklyFooterActions.addView(clearDoneBtn);
        } else {
            TextView resetTasksBtn = new TextView(this);
            resetTasksBtn.setText("Top 5 Defaults");
            resetTasksBtn.setTextColor(TEXT_LATTE);
            resetTasksBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
            resetTasksBtn.setTypeface(Typeface.DEFAULT_BOLD);
            resetTasksBtn.setGravity(Gravity.CENTER);
            resetTasksBtn.setBackground(roundRect(Color.parseColor("#181C23"), CARD_STROKE, 10));
            resetTasksBtn.setPadding(dp(12), dp(9), dp(12), dp(9));
            LinearLayout.LayoutParams rtLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            rtLp.leftMargin = dp(5);
            resetTasksBtn.setLayoutParams(rtLp);
            resetTasksBtn.setOnClickListener(v -> {
                ExamStore.resetWeeklyTasks(this);
                ExamStore.refreshAllWidgets(this);
                populateWeeklyTasks();
                Toast.makeText(this, "Loaded top 5 weekly chapters", Toast.LENGTH_SHORT).show();
            });
            weeklyFooterActions.addView(resetTasksBtn);
        }
    }

    private void showTaskDialog(final ExamStore.WeeklyTask existing) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(14), dp(20), dp(6));

        final EditText input = new EditText(this);
        input.setHint("e.g., Electrostatics PYQs");
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        input.setSingleLine(true);
        if (existing != null) {
            input.setText(existing.text);
            input.setSelection(existing.text.length());
        }
        box.addView(input);

        TextView subjLbl = new TextView(this);
        subjLbl.setText("Subject");
        subjLbl.setTextColor(TEXT_LATTE);
        subjLbl.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
        LinearLayout.LayoutParams slLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        slLp.topMargin = dp(12);
        subjLbl.setLayoutParams(slLp);
        box.addView(subjLbl);

        final Spinner spinner = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(
            this,
            android.R.layout.simple_spinner_item,
            ExamStore.SUBJECTS
        );
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        if (existing != null) {
            for (int i = 0; i < ExamStore.SUBJECTS.length; i++) {
                if (ExamStore.SUBJECTS[i].equals(existing.subject)) {
                    spinner.setSelection(i);
                    break;
                }
            }
        }
        box.addView(spinner);

        AlertDialog.Builder builder = new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
            .setTitle(existing == null ? "Add Weekly Task" : "Edit Weekly Task")
            .setView(box)
            .setPositiveButton(existing == null ? "Add" : "Save", (dlg, which) -> {
                String text = input.getText().toString().trim();
                String subj = (String) spinner.getSelectedItem();
                if (text.isEmpty()) {
                    Toast.makeText(this, "Enter a task name", Toast.LENGTH_SHORT).show();
                    return;
                }
                if (existing == null) {
                    ExamStore.addWeeklyTask(this, text, subj);
                } else {
                    ExamStore.updateWeeklyTask(this, existing.id, text, subj);
                }
                ExamStore.refreshAllWidgets(this);
                populateWeeklyTasks();
            })
            .setNegativeButton("Cancel", null);

        if (existing != null) {
            builder.setNeutralButton("Delete", (dlg, which) -> {
                ExamStore.deleteWeeklyTask(this, existing.id);
                ExamStore.refreshAllWidgets(this);
                populateWeeklyTasks();
                Toast.makeText(this, "Task removed", Toast.LENGTH_SHORT).show();
            });
        }

        builder.show();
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
                primary ? Color.parseColor("#161B14") : CARD_BG,
                primary ? Color.parseColor("#4D6818") : CARD_STROKE,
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
            dNum.setTextColor(primary ? ACCENT : TEXT_CREAM);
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
