(() => {
  'use strict';

  const STORAGE_KEY = 'zenith_2027_state_v1';
  const LEGACY_STORAGE_KEYS = ['rankforge_2027_state_v1', 'exam_pulse_2027_state_v1'];
  const DATA = window.EXAM_DATA;

  const defaultState = {
    completed: {},       // { [chapterId]: true }
    revised: {},         // { [chapterId]: true }
    practicedQT: {},     // { [qtId]: true }
    customChapters: [],  // extra user-added chapters
    customDates: {},     // { [examId]: 'YYYY-MM-DD' }
    weeklyTitle: '',     // custom label for weekly tick list (auto-generated if blank)
    weeklyItems: [],     // [{ id, text, subject, note, done, chapterId? }]
    weeklySeeded: false, // prevents re-seeding after user clears all items
    theme: 'dark',       // 'dark' (Obsidian default) | 'light'
    view: 'widget',      // 'widget' | 'next' | 'chapters' | 'patterns'
    activeExam: 'comedk',
    chapterSubject: 'All',
    chapterTier: 'All',
    chapterSearch: '',
    hideCompleted: false,
    expandedChapters: {},
    collapsedTiers: { skip: true, low: false },
    nextSubject: 'All',
    nextSort: 'weight',  // 'weight' | 'guaranteed' | 'roi'
    patternSubject: 'All',
    guidePlatform: 'android'
  };

  let state = loadState();
  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;
  let tickTimer = null;

  // Transient UI state for the editable weekly widget
  let weeklyEditMode = false;
  let weeklyAddOpen = false;
  let weeklyEditingId = null;
  let weeklyPickerQuery = '';
  let weeklyPickerSubject = 'All';

  // ================= Persistence =================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
        || LEGACY_STORAGE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      const customDates = { ...(parsed.customDates || {}) };
      delete customDates.met;
      const validExamIds = new Set(DATA.exams.map((e) => e.id));
      const activeExam = validExamIds.has(parsed.activeExam) ? parsed.activeExam : 'comedk';
      return {
        ...defaultState,
        ...parsed,
        activeExam,
        completed: parsed.completed || {},
        revised: parsed.revised || {},
        practicedQT: parsed.practicedQT || {},
        customChapters: Array.isArray(parsed.customChapters) ? parsed.customChapters : [],
        customDates,
        weeklyTitle: typeof parsed.weeklyTitle === 'string' ? parsed.weeklyTitle : '',
        weeklyItems: Array.isArray(parsed.weeklyItems) ? parsed.weeklyItems : [],
        weeklySeeded: Boolean(parsed.weeklySeeded),
        expandedChapters: parsed.expandedChapters || {},
        collapsedTiers: { skip: true, ...(parsed.collapsedTiers || {}) }
      };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or unavailable
    }
  }

  function getAllChapters() {
    return [...DATA.chapters, ...state.customChapters];
  }

  function getExamDateStr(exam) {
    return state.customDates[exam.id] || exam.date;
  }

  function getDaysRemaining(dateStr) {
    const now = new Date();
    const [y, m, d] = dateStr.split('-').map(Number);
    // Exam starts 9:00 AM local time
    const target = new Date(y, m - 1, d, 9, 0, 0, 0);
    const diffMs = target.getTime() - now.getTime();
    if (diffMs <= 0) {
      return { days: 0, hours: 0, mins: 0, secs: 0, passed: true };
    }
    const totalSecs = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return { days, hours, mins, secs, passed: false };
  }

  function formatDatePretty(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const region = document.getElementById('toastRegion');
    if (!region) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    region.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2100);
  }

  // ================= Weightage & Readiness Engine =================
  function getPriorityScore(ch, mode = 'weight') {
    if (ch.tier === 'extra' || ch.tier === 'skip') return -1;
    const guarBoost = ch.guaranteed ? 1.18 : 1.0;
    const trendBoost = ch.trend === 'rising' ? 1.12 : ch.trend === 'collapsed' ? 0.9 : 1.0;
    const avgQ = Number(ch.avgQ) || 0;
    const hrs = Math.max(0.5, Number(ch.estHours) || 2);

    if (mode === 'guaranteed') {
      return (ch.guaranteed ? 100 : 0) + avgQ * 5 * trendBoost;
    }
    if (mode === 'roi') {
      return (avgQ / hrs) * 10 * guarBoost;
    }
    // Default: highest expected marks first, slight preference for guaranteed slots & rising trend
    return avgQ * guarBoost * trendBoost;
  }

  function getRankedRemaining(subject = 'All', mode = 'weight') {
    return getAllChapters()
      .filter((ch) => !state.completed[ch.id])
      .filter((ch) => ch.exams.includes('comedk') && ch.tier !== 'skip' && ch.tier !== 'extra')
      .filter((ch) => subject === 'All' || ch.subject === subject)
      .map((ch) => ({ ...ch, score: getPriorityScore(ch, mode) }))
      .sort((a, b) => b.score - a.score || b.avgQ - a.avgQ);
  }

  function getComedkStats() {
    const core = getAllChapters().filter(
      (ch) => ch.exams.includes('comedk') && ch.tier !== 'skip' && ch.tier !== 'extra'
    );
    const done = core.filter((ch) => state.completed[ch.id]);
    const totalAvg = core.reduce((s, c) => s + (Number(c.avgQ) || 0), 0);
    const doneAvg = done.reduce((s, c) => s + (Number(c.avgQ) || 0), 0);
    const dod = core.filter((c) => c.tier === 'do-or-die');
    const dodDone = dod.filter((c) => state.completed[c.id]);

    const bySubject = ['Physics', 'Chemistry', 'Mathematics'].map((subj) => {
      const list = core.filter((c) => c.subject === subj);
      const listDone = list.filter((c) => state.completed[c.id]);
      const marksDone = Math.round(listDone.reduce((s, c) => s + (Number(c.avgQ) || 0), 0));
      const marksTotal = Math.round(list.reduce((s, c) => s + (Number(c.avgQ) || 0), 0));
      return {
        subject: subj,
        done: listDone.length,
        total: list.length,
        marksDone,
        marksTotal,
        pct: list.length ? Math.round((listDone.length / list.length) * 100) : 0
      };
    });

    return {
      done: done.length,
      total: core.length,
      pct: core.length ? Math.round((done.length / core.length) * 100) : 0,
      estMarksUnlocked: Math.min(180, Math.round(doneAvg)),
      estMarksTotal: Math.round(totalAvg),
      dodDone: dodDone.length,
      dodTotal: dod.length,
      bySubject
    };
  }

  function getExamProgress(examId) {
    if (examId === 'comedk') {
      const s = getComedkStats();
      return { done: s.done, total: s.total, pct: s.pct };
    }
    const list = getAllChapters().filter((c) => c.exams.includes(examId) && c.tier !== 'skip');
    const done = list.filter((c) => state.completed[c.id]);
    return {
      done: done.length,
      total: list.length,
      pct: list.length ? Math.round((done.length / list.length) * 100) : 0
    };
  }

  // ================= Actions =================
  function toggleComplete(chapterId) {
    const ch = getAllChapters().find((c) => c.id === chapterId);
    if (!ch) return;
    if (state.completed[chapterId]) {
      delete state.completed[chapterId];
      toast(`Unchecked: ${ch.name}`);
    } else {
      state.completed[chapterId] = true;
      const bonus = ch.avgQ > 0 ? ` (+${ch.comedkQ} Q in COMEDK)` : '';
      toast(`Completed: ${ch.name}${bonus}`);
    }
    saveState();
    renderCurrentView();
  }

  function toggleRevised(chapterId) {
    if (state.revised[chapterId]) {
      delete state.revised[chapterId];
    } else {
      state.revised[chapterId] = true;
      toast('Marked as revised ★');
    }
    saveState();
    renderCurrentView();
  }

  function toggleExpand(chapterId) {
    state.expandedChapters[chapterId] = !state.expandedChapters[chapterId];
    saveState();
    renderChaptersView();
  }

  function togglePracticedQT(qtId) {
    if (state.practicedQT[qtId]) {
      delete state.practicedQT[qtId];
    } else {
      state.practicedQT[qtId] = true;
    }
    saveState();
    renderPatternsView();
  }

  function switchView(viewName) {
    if (!['widget', 'next', 'chapters', 'patterns'].includes(viewName)) viewName = 'widget';
    state.view = viewName;
    saveState();

    // Update URL cleanly without reload
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', viewName);
      window.history.replaceState({}, '', url);
    } catch {
      // ignore for file:// or sandboxed iframes
    }

    document.querySelectorAll('.view').forEach((el) => {
      el.hidden = el.id !== `view-${viewName}`;
    });
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === viewName);
    });

    if (viewName !== 'widget' && document.body.classList.contains('is-desk-mode')) {
      document.body.classList.remove('is-desk-mode');
    }

    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    saveState();
  }

  async function toggleWakeLock() {
    if (!('wakeLock' in navigator)) {
      toast('Screen Wake Lock not supported on this browser');
      return;
    }
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
        toast('Screen sleep restored');
      } else {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
          renderWidgetView();
        });
        toast('Screen will stay awake on desk');
      }
      renderWidgetView();
    } catch {
      toast('Could not activate Wake Lock');
    }
  }

  // ================= Weekly Chapter Tick List =================
  function getDefaultWeekLabel() {
    const now = new Date();
    const day = now.getDay(); // 0=Sun..6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(now);
    mon.setDate(now.getDate() + diffToMon);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    const fmt = (dt) => dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return `Week of ${fmt(mon)} – ${fmt(sun)}`;
  }

  function getWeeklyLabel() {
    return (state.weeklyTitle || '').trim() || getDefaultWeekLabel();
  }

  function ensureWeeklySeeded() {
    if (state.weeklySeeded || state.weeklyItems.length > 0) return;
    const starter = getRankedRemaining('All', 'weight').slice(0, 5);
    state.weeklyItems = starter.map((ch) => ({
      id: `wk-${ch.id}`,
      chapterId: ch.id,
      text: ch.name,
      subject: ch.subject,
      note: ch.comedkQ && ch.comedkQ !== 'Not in COMEDK' ? (/always/i.test(ch.comedkQ) ? ch.comedkQ : `${ch.comedkQ} Q`) : '',
      done: !!state.completed[ch.id]
    }));
    state.weeklySeeded = true;
    saveState();
  }

  function isWeeklyItemDone(item) {
    if (item.chapterId) {
      const exists = getAllChapters().some((c) => c.id === item.chapterId);
      if (exists) return !!state.completed[item.chapterId];
    }
    return !!item.done;
  }

  function toggleWeeklyItem(itemId) {
    const item = state.weeklyItems.find((i) => i.id === itemId);
    if (!item) return;
    const linked = item.chapterId ? getAllChapters().find((c) => c.id === item.chapterId) : null;
    if (linked) {
      toggleComplete(linked.id);
      item.done = !!state.completed[linked.id];
      saveState();
      return;
    }
    item.done = !item.done;
    saveState();
    toast(item.done ? `Done this week: ${item.text}` : `Unchecked: ${item.text}`);
    renderWidgetView();
  }

  function addCustomWeeklyItem(text, subject, note) {
    const clean = text.trim();
    if (!clean) return;
    state.weeklyItems.push({
      id: 'wk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      text: clean,
      subject: subject || 'Physics',
      note: (note || '').trim(),
      done: false
    });
    state.weeklySeeded = true;
    saveState();
    toast(`Added to week: ${clean}`);
    renderWidgetView();
  }

  function toggleSyllabusChapterInWeek(chapterId) {
    const ch = getAllChapters().find((c) => c.id === chapterId);
    if (!ch) return;
    const idx = state.weeklyItems.findIndex((i) => i.chapterId === chapterId);
    if (idx >= 0) {
      state.weeklyItems.splice(idx, 1);
      toast(`Removed from week: ${ch.name}`);
    } else {
      state.weeklyItems.push({
        id: 'wk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        chapterId: ch.id,
        text: ch.name,
        subject: ch.subject,
        note: ch.comedkQ && ch.comedkQ !== 'Not in COMEDK' ? (/always/i.test(ch.comedkQ) ? ch.comedkQ : `${ch.comedkQ} Q`) : '',
        done: !!state.completed[ch.id]
      });
      toast(`Added to week: ${ch.name}`);
    }
    state.weeklySeeded = true;
    saveState();
    renderWidgetView();
    renderWeeklyPickerBody();
  }

  function autofillTopWeeklyChapters() {
    const existingIds = new Set(state.weeklyItems.map((i) => i.chapterId).filter(Boolean));
    const picks = getRankedRemaining('All', 'weight')
      .filter((ch) => !existingIds.has(ch.id))
      .slice(0, 5);
    if (!picks.length) {
      toast('No more uncompleted core chapters to add');
      return;
    }
    picks.forEach((ch) => {
      state.weeklyItems.push({
        id: 'wk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        chapterId: ch.id,
        text: ch.name,
        subject: ch.subject,
        note: ch.comedkQ && ch.comedkQ !== 'Not in COMEDK' ? (/always/i.test(ch.comedkQ) ? ch.comedkQ : `${ch.comedkQ} Q`) : '',
        done: false
      });
    });
    state.weeklySeeded = true;
    saveState();
    toast(`Added ${picks.length} top priority chapters`);
    renderWidgetView();
  }

  function renderWeeklyWidgetCard() {
    ensureWeeklySeeded();
    const items = state.weeklyItems;
    const doneCount = items.filter((i) => isWeeklyItemDone(i)).length;
    const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
    const subjOptions = ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude', 'General'];

    return `
      <section class="weekly-widget-card" aria-label="Weekly Chapter Tick List">
        <div class="weekly-head">
          <div class="weekly-head-left">
            <div class="weekly-title-row">
              ${weeklyEditMode ? `
                <input type="text" class="weekly-title-input" id="weeklyTitleInput" value="${escapeHtml(getWeeklyLabel())}" maxlength="50" aria-label="Weekly list title" />
              ` : `
                <h2 class="weekly-title">${escapeHtml(getWeeklyLabel())}</h2>
              `}
              <span class="badge badge-rising mono">${doneCount}/${items.length} done</span>
            </div>
            <p class="weekly-sub">Weekly chapter tick list &mdash; linked syllabus chapters sync automatically with your main tracker.</p>
          </div>
          <div class="weekly-head-actions">
            <button class="btn btn-secondary btn-sm" id="weeklyPickBtn">Pick Chapters</button>
            <button class="btn btn-primary btn-sm" id="weeklyAddToggleBtn">${weeklyAddOpen ? 'Close Add' : '+ Add Item'}</button>
            <button class="btn ${weeklyEditMode ? 'btn-dark' : 'btn-secondary'} btn-sm" id="weeklyEditToggleBtn">${weeklyEditMode ? 'Done Editing' : 'Edit'}</button>
          </div>
        </div>

        <div class="weekly-progress-wrap">
          <div class="progress-track">
            <div class="progress-fill is-done" style="width:${pct}%"></div>
          </div>
          <span class="weekly-progress-meta">${pct}%</span>
        </div>

        ${weeklyEditMode ? `
          <div class="weekly-edit-toolbar">
            <div class="weekly-toolbar-group">
              <button class="btn btn-secondary btn-sm" id="weeklyAutofillBtn">+ Auto-fill Top 5</button>
              <button class="btn btn-secondary btn-sm" id="weeklyResetWeekTitleBtn">Use Current Week Dates</button>
            </div>
            <div class="weekly-toolbar-group">
              ${doneCount > 0 ? `<button class="btn btn-secondary btn-sm" id="weeklyClearDoneBtn">Remove Ticked (${doneCount})</button>` : ''}
              ${items.length > 0 ? `<button class="btn btn-secondary btn-sm" id="weeklyClearAllBtn" style="color:var(--danger);border-color:var(--danger);">Clear List</button>` : ''}
            </div>
          </div>
        ` : ''}

        ${weeklyAddOpen ? `
          <form class="weekly-add-form" id="weeklyAddForm">
            <input type="text" class="weekly-input" id="weeklyNewText" placeholder="Add a chapter or weekly target (e.g., Electrostatics PYQs)" maxlength="90" required />
            <select class="weekly-select" id="weeklyNewSubject" aria-label="Subject">
              ${subjOptions.map((s) => `<option value="${s}">${s}</option>`).join('')}
            </select>
            <input type="text" class="weekly-input" id="weeklyNewNote" placeholder="Tag (e.g., Mon)" maxlength="24" aria-label="Day or note tag" />
            <button type="submit" class="btn btn-primary btn-sm">Add</button>
          </form>
        ` : ''}

        ${items.length ? `
          <div class="weekly-list">
            ${items.map((item) => {
              const done = isWeeklyItemDone(item);
              const isEditing = weeklyEditingId === item.id;
              const isSynced = !!(item.chapterId && getAllChapters().some((c) => c.id === item.chapterId));
              if (isEditing) {
                return `
                  <div class="weekly-item is-editing">
                    <form class="weekly-inline-editor" data-weekly-edit-form="${item.id}">
                      <input type="text" class="weekly-input" name="text" value="${escapeHtml(item.text)}" maxlength="90" required aria-label="Edit item text" />
                      <select class="weekly-select" name="subject" aria-label="Edit subject">
                        ${subjOptions.map((s) => `<option value="${s}" ${item.subject === s ? 'selected' : ''}>${s}</option>`).join('')}
                      </select>
                      <input type="text" class="weekly-input" name="note" value="${escapeHtml(item.note || '')}" placeholder="Day / tag" maxlength="24" aria-label="Edit day or note tag" />
                      <div class="weekly-editor-actions">
                        <button type="submit" class="btn btn-primary btn-sm">Save</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-weekly-cancel-edit>Cancel</button>
                      </div>
                    </form>
                  </div>
                `;
              }
              return `
                <div class="weekly-item ${done ? 'is-done' : ''}">
                  <button class="weekly-item-check ${done ? 'is-checked' : ''}" data-weekly-toggle="${item.id}" aria-label="Tick ${escapeHtml(item.text)} ${done ? 'incomplete' : 'complete'}">
                    <span class="check-box">
                      ${done ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>` : ''}
                    </span>
                  </button>
                  <div class="weekly-item-body">
                    <span class="weekly-item-text">${escapeHtml(item.text)}</span>
                    <div class="weekly-item-meta">
                      <span class="badge badge-subj-${escapeHtml(item.subject || 'General')}">${escapeHtml(item.subject || 'General')}</span>
                      ${item.note ? `<span class="weekly-note-pill">${escapeHtml(item.note)}</span>` : ''}
                      ${isSynced ? `<span class="weekly-sync-dot">Synced</span>` : ''}
                    </div>
                  </div>
                  <div class="weekly-item-actions">
                    <button class="weekly-icon-btn" data-weekly-edit="${item.id}" title="Edit item" aria-label="Edit ${escapeHtml(item.text)}">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 20h9"></path>
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
                      </svg>
                    </button>
                    ${weeklyEditMode ? `
                      <button class="weekly-icon-btn is-danger" data-weekly-delete="${item.id}" title="Remove from week" aria-label="Remove ${escapeHtml(item.text)}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18"></line>
                          <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="weekly-empty">
            No chapters in this week's list yet. Tap <strong>+ Add Item</strong> or <strong>Pick Chapters</strong> to build your weekly targets.
          </div>
        `}
      </section>
    `;
  }

  // ================= Render: VIEW 1 — WIDGET / DESK STAND =================
  function renderWidgetView() {
    const container = document.getElementById('view-widget');
    const comedk = DATA.exams[0];
    const cd = getDaysRemaining(getExamDateStr(comedk));
    const stats = getComedkStats();
    const topNext = getRankedRemaining('All', 'weight')[0];
    const secondaryExams = DATA.exams.slice(1);
    const nowStr = new Date().toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    }) + ' · ' + new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
    const isDesk = document.body.classList.contains('is-desk-mode');

    container.innerHTML = `
      <div class="widget-toolbar">
        <span class="widget-clock-label" id="widgetLiveClock">${escapeHtml(nowStr)}</span>
        <div class="widget-controls">
          <button class="btn btn-secondary btn-sm" id="wakeLockBtn">
            ${wakeLockSentinel ? '● Awake On' : 'Keep Awake'}
          </button>
          <button class="btn btn-secondary btn-sm" id="deskModeBtn">
            ${isDesk ? 'Exit Desk Mode' : 'Desk Stand Mode'}
          </button>
          ${deferredInstallPrompt ? `<button class="btn btn-primary btn-sm" id="pwaInstallBtn">Install App</button>` : ''}
        </div>
      </div>

      <article class="hero-widget">
        <div class="hero-left">
          <div class="hero-kicker">
            <span class="badge badge-dod">Primary Target</span>
            <span class="badge badge-neutral">${comedk.isConfirmed ? 'Official Date' : 'Expected'}</span>
          </div>
          <h1 class="hero-exam-name">${escapeHtml(comedk.name)}</h1>
          <div class="countdown-hero">
            <span class="countdown-big" id="heroDaysNum">${cd.days}</span>
            <div class="countdown-unit-stack">
              <span class="countdown-unit">${cd.days === 1 ? 'day left' : 'days left'}</span>
              <span class="countdown-hms" id="heroHMS">${pad2(cd.hours)}h : ${pad2(cd.mins)}m : ${pad2(cd.secs)}s</span>
            </div>
          </div>
          <p class="hero-date-meta">${formatDatePretty(getExamDateStr(comedk))} &middot; 180 Qs &middot; No negative marking</p>

          <div class="hero-progress-wrap">
            <div class="hero-progress-head">
              <span>Syllabus completed (${stats.done}/${stats.total} chapters &middot; Do-or-Die ${stats.dodDone}/${stats.dodTotal})</span>
              <strong>~${stats.estMarksUnlocked} / 180 Q</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill is-done" style="width:${stats.pct}%"></div>
            </div>
          </div>
        </div>

        <div class="hero-action-panel" id="widgetTapToOpen" role="button" tabindex="0" aria-label="Tap to open chapter checklist and study recommendation">
          <div class="panel-eyebrow">
            <span>${topNext ? 'Highest Weightage Next' : 'All Core Chapters Done'}</span>
            <span>Tap to open →</span>
          </div>
          ${topNext ? `
            <h2 class="panel-chapter-title">${escapeHtml(topNext.name)}</h2>
            <p class="panel-repeats">${escapeHtml(topNext.repeats)}</p>
            <div class="panel-badges">
              <span class="badge badge-subj-${topNext.subject}">${topNext.subject}</span>
              <span class="badge-q">${escapeHtml(topNext.comedkQ)} Q</span>
              ${topNext.guaranteed ? `<span class="badge badge-guaranteed">Guaranteed Slot</span>` : ''}
            </div>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" id="widgetQuickTick" data-ch-id="${topNext.id}">✓ Mark Done</button>
              <button class="btn btn-secondary btn-sm" id="widgetOpenChecklist">Open Checklist</button>
            </div>
          ` : `
            <h2 class="panel-chapter-title">Full COMEDK syllabus ticked!</h2>
            <p class="panel-repeats">Jump into recurring question patterns or mock revisions to lock speed.</p>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" id="widgetOpenPatterns">Practice Patterns →</button>
            </div>
          `}
        </div>
      </article>

      ${renderWeeklyWidgetCard()}

      <div class="section-label-row">
        <h2 class="section-label">Other Engineering Exams (Secondary)</h2>
        <button class="btn btn-secondary btn-sm" id="widgetEditDatesBtn">Edit Dates</button>
      </div>

      <div class="exam-tiles-grid">
        ${secondaryExams.map((ex) => {
          const exd = getDaysRemaining(getExamDateStr(ex));
          const prog = getExamProgress(ex.id);
          return `
            <button class="exam-tile" data-open-exam="${ex.id}">
              <div class="exam-tile-top">
                <div>
                  <div class="exam-tile-name">${escapeHtml(ex.shortName)}</div>
                  <div class="exam-tile-sub">${escapeHtml(ex.subtitle)}</div>
                </div>
                <span class="badge badge-neutral">${ex.isConfirmed ? 'Official' : 'Est.'}</span>
              </div>
              <div class="exam-tile-days">
                <span class="exam-tile-num" data-exam-days="${ex.id}">${exd.days}</span>
                <span class="exam-tile-unit">days</span>
              </div>
              <div class="exam-tile-footer">
                <div class="progress-track" style="height:5px;">
                  <div class="progress-fill" style="width:${prog.pct}%"></div>
                </div>
                <div class="exam-tile-date">
                  <span>${formatDatePretty(getExamDateStr(ex))}</span>
                  <span class="mono">${prog.pct}%</span>
                </div>
              </div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="subject-strip">
        ${stats.bySubject.map((sub) => `
          <div class="subj-mini-card" data-open-subject="${sub.subject}" role="button" tabindex="0">
            <div class="subj-mini-top">
              <span class="subj-mini-name">${sub.subject}</span>
              <span class="subj-mini-score">${sub.done}/${sub.total} &middot; ~${sub.marksDone} Q</span>
            </div>
            <div class="progress-track" style="height:6px;">
              <div class="progress-fill subj-mini-fill-${sub.subject}" style="width:${sub.pct}%"></div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    // Bind events
    document.getElementById('wakeLockBtn')?.addEventListener('click', toggleWakeLock);
    document.getElementById('deskModeBtn')?.addEventListener('click', () => {
      document.body.classList.toggle('is-desk-mode');
      renderWidgetView();
    });
    document.getElementById('pwaInstallBtn')?.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      renderWidgetView();
    });
    document.getElementById('widgetTapToOpen')?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      switchView('chapters');
    });
    document.getElementById('widgetQuickTick')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleComplete(e.currentTarget.dataset.chId);
    });
    document.getElementById('widgetOpenChecklist')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeExam = 'comedk';
      switchView('chapters');
    });
    document.getElementById('widgetOpenPatterns')?.addEventListener('click', (e) => {
      e.stopPropagation();
      switchView('patterns');
    });
    document.getElementById('widgetEditDatesBtn')?.addEventListener('click', openSetupModal);

    // Weekly widget listeners
    document.getElementById('weeklyPickBtn')?.addEventListener('click', openWeeklyPickerModal);
    document.getElementById('weeklyAddToggleBtn')?.addEventListener('click', () => {
      weeklyAddOpen = !weeklyAddOpen;
      renderWidgetView();
      if (weeklyAddOpen) document.getElementById('weeklyNewText')?.focus();
    });
    document.getElementById('weeklyEditToggleBtn')?.addEventListener('click', () => {
      weeklyEditMode = !weeklyEditMode;
      if (!weeklyEditMode) weeklyEditingId = null;
      renderWidgetView();
    });
    document.getElementById('weeklyTitleInput')?.addEventListener('input', (e) => {
      state.weeklyTitle = e.target.value;
      saveState();
    });
    document.getElementById('weeklyResetWeekTitleBtn')?.addEventListener('click', () => {
      state.weeklyTitle = '';
      saveState();
      toast('Reset to current week dates');
      renderWidgetView();
    });
    document.getElementById('weeklyAutofillBtn')?.addEventListener('click', autofillTopWeeklyChapters);
    document.getElementById('weeklyClearDoneBtn')?.addEventListener('click', () => {
      const before = state.weeklyItems.length;
      state.weeklyItems = state.weeklyItems.filter((i) => !isWeeklyItemDone(i));
      const removed = before - state.weeklyItems.length;
      saveState();
      toast(`Removed ${removed} ticked ${removed === 1 ? 'item' : 'items'} from week`);
      renderWidgetView();
    });
    document.getElementById('weeklyClearAllBtn')?.addEventListener('click', () => {
      if (!confirm('Clear all items from this week\'s tick list? (Main syllabus ticks stay saved.)')) return;
      state.weeklyItems = [];
      state.weeklySeeded = true;
      weeklyEditingId = null;
      saveState();
      toast('Weekly list cleared');
      renderWidgetView();
    });
    document.getElementById('weeklyAddForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const textEl = document.getElementById('weeklyNewText');
      const subjEl = document.getElementById('weeklyNewSubject');
      const noteEl = document.getElementById('weeklyNewNote');
      if (!textEl || !textEl.value.trim()) return;
      addCustomWeeklyItem(textEl.value, subjEl?.value, noteEl?.value);
      document.getElementById('weeklyNewText')?.focus();
    });
    container.querySelectorAll('[data-weekly-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => toggleWeeklyItem(btn.dataset.weeklyToggle));
    });
    container.querySelectorAll('[data-weekly-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        weeklyEditingId = btn.dataset.weeklyEdit;
        renderWidgetView();
        container.querySelector('[data-weekly-edit-form] input[name="text"]')?.focus();
      });
    });
    container.querySelectorAll('[data-weekly-cancel-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        weeklyEditingId = null;
        renderWidgetView();
      });
    });
    container.querySelectorAll('[data-weekly-edit-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = form.dataset.weeklyEditForm;
        const item = state.weeklyItems.find((i) => i.id === id);
        if (!item) return;
        const fd = new FormData(form);
        const newText = String(fd.get('text') || '').trim();
        if (!newText) return;
        item.text = newText;
        item.subject = String(fd.get('subject') || 'General');
        item.note = String(fd.get('note') || '').trim();
        weeklyEditingId = null;
        saveState();
        toast('Weekly item updated');
        renderWidgetView();
      });
    });
    container.querySelectorAll('[data-weekly-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.weeklyDelete;
        state.weeklyItems = state.weeklyItems.filter((i) => i.id !== id);
        state.weeklySeeded = true;
        saveState();
        toast('Removed from weekly list');
        renderWidgetView();
      });
    });

    container.querySelectorAll('[data-open-exam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeExam = btn.dataset.openExam;
        state.chapterSubject = 'All';
        switchView('chapters');
      });
    });

    container.querySelectorAll('[data-open-subject]').forEach((card) => {
      card.addEventListener('click', () => {
        state.activeExam = 'comedk';
        state.chapterSubject = card.dataset.openSubject;
        state.chapterTier = 'All';
        switchView('chapters');
      });
    });
  }

  // ================= Render: VIEW 2 — STUDY NEXT (SMART RANKER) =================
  function renderNextView() {
    const container = document.getElementById('view-next');
    const ranked = getRankedRemaining(state.nextSubject, state.nextSort);
    const hero = ranked[0];
    const queue = ranked.slice(1, 13);
    const stats = getComedkStats();
    const maxScore = hero ? Math.max(hero.score, 1) : 1;
    const comedkDays = getDaysRemaining(getExamDateStr(DATA.exams[0])).days;
    const dailyPace = comedkDays > 0 ? Math.ceil(ranked.length / Math.max(1, comedkDays - 10)) : 0;

    container.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">What to Study First</h1>
          <p class="page-sub">Ranked by COMEDK 2024–26 question weightage, guaranteed shift slots &amp; trends. (${stats.done}/${stats.total} done)</p>
        </div>
        <div class="badge badge-neutral mono">${comedkDays}d left &middot; ~${Math.max(1, dailyPace)} ch/day pace</div>
      </div>

      <div class="filter-bar">
        <div class="pill-group" role="tablist" aria-label="Filter by subject">
          ${['All', 'Physics', 'Chemistry', 'Mathematics'].map((s) => `
            <button class="pill-btn ${state.nextSubject === s ? 'is-active' : ''}" data-next-subj="${s}">${s}</button>
          `).join('')}
        </div>
        <div class="pill-group" role="tablist" aria-label="Sort priority mode">
          <button class="pill-btn ${state.nextSort === 'weight' ? 'is-active' : ''}" data-next-sort="weight">Highest Weightage</button>
          <button class="pill-btn ${state.nextSort === 'guaranteed' ? 'is-active' : ''}" data-next-sort="guaranteed">Guaranteed Slots</button>
          <button class="pill-btn ${state.nextSort === 'roi' ? 'is-active' : ''}" data-next-sort="roi">Quickest ROI (Q/hr)</button>
        </div>
      </div>

      ${hero ? `
        <article class="next-hero">
          <div>
            <div class="next-rank-kicker">
              <span class="badge badge-dod">#1 Recommended</span>
              <span class="badge badge-subj-${hero.subject}">${hero.subject}</span>
              ${hero.guaranteed ? `<span class="badge badge-guaranteed">${escapeHtml(hero.guaranteedLabel || 'Guaranteed Slot')}</span>` : ''}
              ${hero.trend === 'rising' ? `<span class="badge badge-rising">Rising Trend</span>` : ''}
            </div>
            <h2 class="next-title">${escapeHtml(hero.name)}</h2>
            <p class="next-reason"><strong>What repeats:</strong> ${escapeHtml(hero.repeats)}</p>
            ${hero.warning ? `<p class="next-reason" style="color:var(--danger);font-size:0.84rem;">Note: ${escapeHtml(hero.warning)}</p>` : ''}
            <div class="next-meta-row">
              <span>Expected: <strong>${escapeHtml(hero.comedkQ)} Q/paper</strong></span>
              <span>Est. Time: <strong>~${hero.estHours} hrs</strong></span>
              <span>Tier: <strong>${DATA.tiers[hero.tier]?.short || hero.tier}</strong></span>
              <span>ROI: <strong>${(hero.avgQ / Math.max(0.5, hero.estHours)).toFixed(1)} Q/hr</strong></span>
            </div>
          </div>
          <div class="next-cta-col">
            <button class="btn btn-primary" id="heroMarkDoneBtn" data-ch-id="${hero.id}">✓ Mark Complete &amp; Next</button>
            <button class="btn btn-secondary btn-sm" id="heroOpenFullBtn">View All Chapters</button>
          </div>
        </article>
      ` : `
        <div class="empty-state">
          All ${state.nextSubject === 'All' ? 'core COMEDK' : state.nextSubject} chapters are completed! 🎉<br/>
          Head over to <strong>Patterns</strong> to drill every recurring question type.
        </div>
      `}

      ${queue.length ? `
        <div class="section-label-row">
          <h2 class="section-label">Up Next Priority Queue (${ranked.length - 1} remaining)</h2>
        </div>
        <div class="queue-list">
          ${queue.map((ch, idx) => {
            const pct = Math.max(10, Math.round((ch.score / maxScore) * 100));
            return `
              <div class="queue-card">
                <div class="queue-rank">#${idx + 2}</div>
                <div class="queue-body">
                  <div class="queue-title-row">
                    <span class="queue-title">${escapeHtml(ch.name)}</span>
                    <span class="badge badge-subj-${ch.subject}">${ch.subject}</span>
                    ${ch.guaranteed ? `<span class="badge badge-guaranteed">Guaranteed</span>` : ''}
                    ${ch.trend === 'rising' ? `<span class="badge badge-rising">Rising</span>` : ''}
                  </div>
                  <p class="queue-sub">${escapeHtml(ch.repeats)}</p>
                  <div class="weight-meter">
                    <div class="weight-bar-bg">
                      <div class="weight-bar-fill subj-${ch.subject}" style="width:${pct}%"></div>
                    </div>
                    <span class="weight-label">${escapeHtml(ch.comedkQ)} Q &middot; ~${ch.estHours}h</span>
                  </div>
                </div>
                <button class="btn btn-secondary btn-sm" data-tick-id="${ch.id}">✓ Done</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    `;

    container.querySelectorAll('[data-next-subj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.nextSubject = btn.dataset.nextSubj;
        saveState();
        renderNextView();
      });
    });
    container.querySelectorAll('[data-next-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.nextSort = btn.dataset.nextSort;
        saveState();
        renderNextView();
      });
    });
    document.getElementById('heroMarkDoneBtn')?.addEventListener('click', (e) => {
      toggleComplete(e.currentTarget.dataset.chId);
    });
    document.getElementById('heroOpenFullBtn')?.addEventListener('click', () => {
      state.activeExam = 'comedk';
      state.chapterSubject = state.nextSubject;
      switchView('chapters');
    });
    container.querySelectorAll('[data-tick-id]').forEach((btn) => {
      btn.addEventListener('click', () => toggleComplete(btn.dataset.tickId));
    });
  }

  // ================= Render: VIEW 3 — CHAPTERS CHECKLIST =================
  function renderChaptersView() {
    const container = document.getElementById('view-chapters');
    const exam = DATA.exams.find((e) => e.id === state.activeExam) || DATA.exams[0];
    const exDays = getDaysRemaining(getExamDateStr(exam)).days;
    const prog = getExamProgress(exam.id);
    const comedkStats = getComedkStats();

    // Determine available subjects for selected exam
    const availableSubjects = ['All'];
    const examChaptersAll = getAllChapters().filter((c) => c.exams.includes(exam.id));
    ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude'].forEach((s) => {
      if (examChaptersAll.some((c) => c.subject === s)) availableSubjects.push(s);
    });
    if (!availableSubjects.includes(state.chapterSubject)) state.chapterSubject = 'All';

    // Apply filters
    const query = state.chapterSearch.trim().toLowerCase();
    const filtered = examChaptersAll.filter((ch) => {
      if (state.chapterSubject !== 'All' && ch.subject !== state.chapterSubject) return false;
      if (state.chapterTier !== 'All' && ch.tier !== state.chapterTier) return false;
      if (state.hideCompleted && state.completed[ch.id]) return false;
      if (query) {
        const hay = `${ch.name} ${ch.subject} ${ch.repeats || ''} ${ch.warning || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    // Group by tier
    const tierOrder = ['do-or-die', 'tier-2', 'formula', 'low', 'extra', 'skip'];
    const grouped = tierOrder
      .map((t) => ({
        tier: t,
        meta: DATA.tiers[t],
        items: filtered
          .filter((c) => c.tier === t)
          .sort((a, b) => (b.avgQ || 0) - (a.avgQ || 0))
      }))
      .filter((g) => g.items.length > 0);

    container.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Chapters Checklist</h1>
          <p class="page-sub">Tick once — shared PCM progress syncs automatically across all 4 exams.</p>
        </div>
        <button class="btn btn-dark btn-sm" id="openAddChapterBtn">+ Add Chapter</button>
      </div>

      <div class="pill-group" style="margin-bottom:14px;" role="tablist" aria-label="Select exam">
        ${DATA.exams.map((ex) => `
          <button class="pill-btn ${ex.isPrimary ? 'is-primary-exam' : ''} ${state.activeExam === ex.id ? 'is-active' : ''}" data-exam-tab="${ex.id}">
            ${escapeHtml(ex.shortName)}${ex.isPrimary ? ' ★' : ''}
          </button>
        `).join('')}
      </div>

      <div class="exam-summary-banner">
        <div class="exam-summary-left">
          <h2>
            ${escapeHtml(exam.name)}
            ${exam.isPrimary ? `<span class="badge badge-dod">Priority Focus</span>` : `<span class="badge badge-neutral">Secondary</span>`}
          </h2>
          <p class="exam-summary-meta">${escapeHtml(exam.mode)} &middot; ${escapeHtml(exam.marking)} &middot; ${escapeHtml(exam.dateNote)}</p>
          <p class="exam-summary-meta" style="margin-top:4px;color:var(--text);">${escapeHtml(exam.strategyNote)}</p>
        </div>
        <div class="exam-summary-stats">
          <div class="stat-pair">
            <span class="stat-val">${exDays}d</span>
            <span class="stat-lbl">Remaining</span>
          </div>
          <div class="stat-pair">
            <span class="stat-val">${prog.done}/${prog.total}</span>
            <span class="stat-lbl">Completed</span>
          </div>
          ${exam.id === 'comedk' ? `
            <div class="stat-pair">
              <span class="stat-val">~${comedkStats.estMarksUnlocked}</span>
              <span class="stat-lbl">Est. Marks / 180</span>
            </div>
          ` : `
            <div class="stat-pair">
              <span class="stat-val">${prog.pct}%</span>
              <span class="stat-lbl">Ready</span>
            </div>
          `}
        </div>
      </div>

      <div class="controls-row">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="search" class="search-input" id="chapterSearchInput" placeholder="Search chapters or topics..." value="${escapeHtml(state.chapterSearch)}" />
        </div>
        <div class="pill-group">
          <button class="pill-btn ${state.hideCompleted ? 'is-active' : ''}" id="hideCompletedBtn">
            ${state.hideCompleted ? 'Hiding Done ✓' : 'Hide Done'}
          </button>
          <select class="search-input" id="tierFilterSelect" style="width:auto;padding-left:12px;min-height:36px;" aria-label="Filter by tier">
            <option value="All" ${state.chapterTier === 'All' ? 'selected' : ''}>All Tiers</option>
            <option value="do-or-die" ${state.chapterTier === 'do-or-die' ? 'selected' : ''}>Do-or-Die</option>
            <option value="tier-2" ${state.chapterTier === 'tier-2' ? 'selected' : ''}>Tier 2</option>
            <option value="formula" ${state.chapterTier === 'formula' ? 'selected' : ''}>Formula-Sheet / 1Q</option>
            <option value="low" ${state.chapterTier === 'low' ? 'selected' : ''}>Low (0–2 Q)</option>
            <option value="skip" ${state.chapterTier === 'skip' ? 'selected' : ''}>Zero / Skip</option>
          </select>
        </div>
      </div>

      <div class="pill-group" style="margin-bottom:6px;">
        ${availableSubjects.map((s) => `
          <button class="pill-btn ${state.chapterSubject === s ? 'is-active' : ''}" data-ch-subj="${s}">${s}</button>
        `).join('')}
      </div>

      ${grouped.length ? grouped.map((g) => {
        const isCollapsed = !!state.collapsedTiers[g.tier] && !query;
        const doneInTier = g.items.filter((i) => state.completed[i.id]).length;
        const tierLabel = (exam.id !== 'comedk' && g.tier === 'skip') ? 'Low in COMEDK (Check This Exam)' : g.meta.label;
        const tierDesc = (exam.id !== 'comedk' && g.tier === 'do-or-die')
          ? `Shared high-ROI PCM core (COMEDK priority weights shown)`
          : (exam.id !== 'comedk' && g.tier === 'skip')
            ? `Dropped in COMEDK, but check relevance for ${exam.shortName}`
            : g.meta.desc;
        return `
          <section class="tier-section">
            <button class="tier-header" data-toggle-tier="${g.tier}" aria-expanded="${!isCollapsed}">
              <div class="tier-header-left">
                <h3 class="tier-title">${escapeHtml(tierLabel)}</h3>
                <span class="tier-desc">${escapeHtml(tierDesc)}</span>
              </div>
              <span class="tier-count">${doneInTier}/${g.items.length} ${isCollapsed ? '▸' : '▾'}</span>
            </button>
            ${!isCollapsed ? `
              <div class="chapter-list">
                ${g.items.map((ch) => renderChapterRow(ch, exam.id)).join('')}
              </div>
            ` : ''}
          </section>
        `;
      }).join('') : `
        <div class="empty-state" style="margin-top:18px;">No chapters match your current filter.</div>
      `}
    `;

    // Bind listeners
    document.getElementById('openAddChapterBtn')?.addEventListener('click', openAddChapterModal);
    container.querySelectorAll('[data-exam-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeExam = btn.dataset.examTab;
        saveState();
        renderChaptersView();
      });
    });
    container.querySelectorAll('[data-ch-subj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.chapterSubject = btn.dataset.chSubj;
        saveState();
        renderChaptersView();
      });
    });
    document.getElementById('hideCompletedBtn')?.addEventListener('click', () => {
      state.hideCompleted = !state.hideCompleted;
      saveState();
      renderChaptersView();
    });
    document.getElementById('tierFilterSelect')?.addEventListener('change', (e) => {
      state.chapterTier = e.target.value;
      saveState();
      renderChaptersView();
    });
    const searchEl = document.getElementById('chapterSearchInput');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        state.chapterSearch = e.target.value;
        renderChaptersView();
        // preserve focus & caret
        const fresh = document.getElementById('chapterSearchInput');
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(fresh.value.length, fresh.value.length);
        }
      });
    }
    container.querySelectorAll('[data-toggle-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.toggleTier;
        state.collapsedTiers[t] = !state.collapsedTiers[t];
        saveState();
        renderChaptersView();
      });
    });
    container.querySelectorAll('[data-check-ch]').forEach((btn) => {
      btn.addEventListener('click', () => toggleComplete(btn.dataset.checkCh));
    });
    container.querySelectorAll('[data-rev-ch]').forEach((btn) => {
      btn.addEventListener('click', () => toggleRevised(btn.dataset.revCh));
    });
    container.querySelectorAll('[data-expand-ch]').forEach((el) => {
      el.addEventListener('click', () => toggleExpand(el.dataset.expandCh));
    });
    container.querySelectorAll('[data-delete-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.deleteCustom;
        state.customChapters = state.customChapters.filter((c) => c.id !== id);
        delete state.completed[id];
        delete state.revised[id];
        saveState();
        toast('Custom chapter removed');
        renderChaptersView();
      });
    });
  }

  function renderChapterRow(ch, examId) {
    const isDone = !!state.completed[ch.id];
    const isRev = !!state.revised[ch.id];
    const isOpen = !!state.expandedChapters[ch.id];
    const secNote = ch.secondaryNotes && ch.secondaryNotes[examId];

    return `
      <div class="chapter-row ${isDone ? 'is-completed' : ''}">
        <div class="chapter-main">
          <button class="check-btn ${isDone ? 'is-checked' : ''}" data-check-ch="${ch.id}" aria-label="Mark ${escapeHtml(ch.name)} ${isDone ? 'incomplete' : 'complete'}">
            <span class="check-box">
              ${isDone ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>` : ''}
            </span>
          </button>

          <div class="chapter-content" data-expand-ch="${ch.id}">
            <div class="chapter-title-line">
              <span class="chapter-name">${escapeHtml(ch.name)}</span>
              <span class="badge badge-subj-${ch.subject}">${ch.subject}</span>
              ${ch.guaranteed ? `<span class="badge badge-guaranteed">Guaranteed</span>` : ''}
              ${ch.trend === 'rising' ? `<span class="badge badge-rising">Rising</span>` : ''}
              ${ch.trend === 'vanished' ? `<span class="badge badge-dod">0 in 2026</span>` : ''}
              ${ch.trend === 'collapsed' ? `<span class="badge badge-neutral">Collapsed</span>` : ''}
              ${secNote ? `<span class="badge badge-guaranteed">${escapeHtml(secNote)}</span>` : ''}
            </div>
            <p class="chapter-repeats">${escapeHtml(ch.repeats)}</p>
          </div>

          <div class="chapter-right">
            ${ch.comedkQ && ch.comedkQ !== 'Not in COMEDK' ? `<span class="badge-q">${escapeHtml(ch.comedkQ)}</span>` : ''}
            <button class="rev-btn ${isRev ? 'is-revised' : ''}" data-rev-ch="${ch.id}" title="Mark as revised" aria-label="Toggle revised star">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="${isRev ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
            </button>
          </div>
        </div>

        ${isOpen ? `
          <div class="chapter-drawer">
            ${ch.guaranteedLabel ? `<div><strong>Slot Guarantee:</strong> ${escapeHtml(ch.guaranteedLabel)}</div>` : ''}
            ${ch.trendLabel ? `<div><strong>Trend (2023–2026):</strong> ${escapeHtml(ch.trendLabel)}</div>` : ''}
            <div><strong>Est. Study Time:</strong> ~${ch.estHours || 2} hrs &middot; <strong>Exams:</strong> ${ch.exams.map((x) => x.toUpperCase()).join(', ')}</div>
            ${ch.warning ? `<div class="drawer-warning">⚠ ${escapeHtml(ch.warning)}</div>` : ''}
            ${ch.isCustom ? `<div><button class="btn btn-secondary btn-sm" data-delete-custom="${ch.id}">Delete Custom Chapter</button></div>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  // ================= Render: VIEW 4 — RECURRING PATTERNS =================
  function renderPatternsView() {
    const container = document.getElementById('view-patterns');
    const practicedCount = DATA.questionTypes.filter((q) => state.practicedQT[q.id]).length;
    const subjects = state.patternSubject === 'All'
      ? ['Physics', 'Chemistry', 'Mathematics']
      : [state.patternSubject];

    container.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Recurring Question Types</h1>
          <p class="page-sub">All 24 guaranteed high-frequency COMEDK patterns from your slides. Tick each pattern as you master it.</p>
        </div>
        <span class="badge badge-rising mono">${practicedCount} / ${DATA.questionTypes.length} mastered</span>
      </div>

      <div class="trends-grid">
        <div class="trend-card">
          <div class="trend-tag rising">Rising</div>
          <p class="trend-text">Application of Derivatives: 3 (2023) to 5.7 (2025) Q / paper</p>
        </div>
        <div class="trend-card">
          <div class="trend-tag collapsed">Collapsed</div>
          <p class="trend-text">Binomial Theorem: 3 per paper in 2023, only 1 since 2024</p>
        </div>
        <div class="trend-card">
          <div class="trend-tag vanished">Vanished</div>
          <p class="trend-text">Circles &amp; Parabola: 0 questions in both 2026 shifts</p>
        </div>
      </div>

      <div class="pill-group" style="margin-bottom:8px;">
        ${['All', 'Physics', 'Chemistry', 'Mathematics'].map((s) => `
          <button class="pill-btn ${state.patternSubject === s ? 'is-active' : ''}" data-pat-subj="${s}">${s}</button>
        `).join('')}
      </div>

      ${subjects.map((subj) => {
        const list = DATA.questionTypes.filter((q) => q.subject === subj);
        const alert = DATA.subjectAlerts[subj];
        return `
          <section class="pattern-subject-block">
            <h2 class="tier-title" style="font-size:1.05rem;">${subj}</h2>
            ${alert ? `
              <div class="pattern-alert">
                <strong>${escapeHtml(alert.tag)}:</strong> ${escapeHtml(alert.text)}
              </div>
            ` : ''}
            <div class="patterns-grid">
              ${list.map((qt) => {
                const done = !!state.practicedQT[qt.id];
                return `
                  <button class="pattern-card ${done ? 'is-practiced' : ''}" data-qt-id="${qt.id}">
                    <span class="check-box" style="margin-top:2px;flex-shrink:0;${done ? 'background:var(--done);border-color:var(--done);' : ''}">
                      ${done ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>` : ''}
                    </span>
                    <div>
                      <p class="pattern-title">${escapeHtml(qt.title)}</p>
                      <span class="pattern-freq">${escapeHtml(qt.freq)}</span>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </section>
        `;
      }).join('')}
    `;

    container.querySelectorAll('[data-pat-subj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.patternSubject = btn.dataset.patSubj;
        saveState();
        renderPatternsView();
      });
    });
    container.querySelectorAll('[data-qt-id]').forEach((btn) => {
      btn.addEventListener('click', () => togglePracticedQT(btn.dataset.qtId));
    });
  }

  // ================= Modals: Home Screen Pin & Settings =================
  function getScriptableSnippet() {
    ensureWeeklySeeded();
    const comedk = DATA.exams.find((e) => e.id === 'comedk') || DATA.exams[0];
    const aeee = DATA.exams.find((e) => e.id === 'aeee');
    const viteee = DATA.exams.find((e) => e.id === 'viteee');
    const comedkDate = getExamDateStr(comedk);
    const aeeeDate = aeee ? getExamDateStr(aeee) : '';
    const viteeeDate = viteee ? getExamDateStr(viteee) : '';
    const wkTotal = state.weeklyItems.length;
    const wkDone = state.weeklyItems.filter((i) => isWeeklyItemDone(i)).length;
    const wkPct = wkTotal ? Math.round((wkDone / wkTotal) * 100) : 0;
    const appUrl = window.location.href.startsWith('http')
      ? window.location.href.split('?')[0]
      : 'https://YOUR-DEPLOYED-SITE-URL';

    return `// Paste into the free "Scriptable" app on iPadOS for a live Home Screen widget!
const APP_URL = "${appUrl}?view=widget";
const exams = [
  { name: "COMEDK", date: "${comedkDate}", primary: true },
  { name: "AEEE", date: "${aeeeDate}" },
  { name: "VITEEE", date: "${viteeeDate}" }
];
const weekly = { done: ${wkDone}, total: ${wkTotal}, pct: ${wkPct} };
const daysLeft = (d) => Math.max(0, Math.ceil((new Date(d + "T09:00:00") - new Date()) / 86400000));
let w = new ListWidget();
w.backgroundColor = new Color("#0C0E12");
w.setPadding(12, 14, 12, 14);
w.url = APP_URL;
let title = w.addText("COMEDK 2027 · ZENITH");
title.font = Font.boldSystemFont(9.5);
title.textColor = new Color("#C4F135");
let num = w.addText(daysLeft(exams[0].date) + "");
num.font = Font.boldMonospacedSystemFont(36);
num.textColor = new Color("#F4F6F8");
let sub = w.addText("days left • Tap to tick");
sub.font = Font.systemFont(10.5);
sub.textColor = new Color("#AEB6C2");
w.addSpacer(6);
let wkRow = w.addStack();
wkRow.layoutHorizontally();
let wkLbl = wkRow.addText("WEEKLY");
wkLbl.font = Font.boldSystemFont(8.5);
wkLbl.textColor = new Color("#C4F135");
wkRow.addSpacer();
let wkCnt = wkRow.addText(weekly.done + "/" + weekly.total + " • " + weekly.pct + "%");
wkCnt.font = Font.boldMonospacedSystemFont(8.5);
wkCnt.textColor = new Color(weekly.total > 0 && weekly.done === weekly.total ? "#4ADE80" : "#38BDF8");
w.addSpacer(3);
let bar = new DrawContext();
bar.size = new Size(140, 6);
bar.opaque = false;
bar.setFillColor(new Color("#232830"));
let track = new Path(); track.addRoundedRect(new Rect(0, 0, 140, 6), 3, 3);
bar.addPath(track); bar.fillPath();
let fillW = Math.round(140 * (weekly.pct / 100));
if (fillW > 0) {
  bar.setFillColor(new Color(weekly.total > 0 && weekly.done === weekly.total ? "#4ADE80" : "#C4F135"));
  let fill = new Path(); fill.addRoundedRect(new Rect(0, 0, Math.max(6, fillW), 6), 3, 3);
  bar.addPath(fill); bar.fillPath();
}
let img = w.addImage(bar.getImage());
img.imageSize = new Size(132, 6);
w.addSpacer(6);
let row = w.addText("AEEE " + daysLeft(exams[1].date) + "d  •  VITEEE " + daysLeft(exams[2].date) + "d");
row.font = Font.mediumMonospacedSystemFont(9);
row.textColor = new Color("#76808F");
if (config.runsInWidget) Script.setWidget(w);
else await w.presentSmall();
Script.complete();`;
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zenith-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup downloaded');
  }

  function openSetupModal() {
    const modal = document.getElementById('setupModal');
    const body = document.getElementById('setupModalBody');

    const guides = {
      android: `
        <div class="apk-download-card">
          <div>
            <strong>Zenith Widget APK</strong>
            <p class="apk-meta">Native Android home screen widget (Hero 4&times;2 &amp; Compact 2&times;2) with weekly task bar &middot; Zero permissions</p>
          </div>
          <a class="btn btn-primary btn-sm" href="./downloads/ZenithWidget.apk" download="ZenithWidget.apk">Download .apk ↓</a>
        </div>
        <ol>
          <li>Tap <strong>Download .apk</strong> above and install <strong>Zenith</strong> on your Android phone or tablet (allow unknown sources once if prompted).</li>
          <li>Long-press an empty spot on your home screen → <strong>Widgets</strong> → find <strong>Zenith</strong>.</li>
          <li>Drag either the <strong>Hero (4&times;2)</strong> or <strong>Compact (2&times;2)</strong> live countdown widget onto your screen!</li>
          <li>Want the full tracker as an app icon? In Chrome tap <strong>⋮ Menu → Install app / Add to Home screen</strong>.</li>
        </ol>
      `,
      ipad: `
        <ol>
          <li>Open your deployed site URL in <strong>Safari</strong> on iPad.</li>
          <li>Tap the <strong>Share</strong> icon (square with arrow) in the top bar.</li>
          <li>Choose <strong>Add to Home Screen</strong> → tap <strong>Add</strong>. It launches full-screen offline like a native app!</li>
          <li>Want a <strong>live Days-Left Widget</strong> right on the home screen? Install the free <strong>Scriptable</strong> app and paste the snippet below:</li>
        </ol>
        <pre class="code-snippet" id="scriptableCode">${escapeHtml(getScriptableSnippet())}</pre>
        <button class="btn btn-secondary btn-sm" id="copyScriptableBtn">Copy iPad Widget Script</button>
      `,
      deploy: `
        <ol>
          <li>Zenith is already hosted on GitHub Pages — open <strong>imraviraj10-collab.github.io/exam-pulse-2027</strong> on any phone or tablet.</li>
          <li>Bookmarking or installing stores all ticked chapters locally on each device (no login needed).</li>
          <li>Use <strong>Export JSON Backup</strong> below anytime to move progress between your phone, tablet, and laptop.</li>
        </ol>
      `
    };

    body.innerHTML = `
      <div class="settings-group">
        <h3>1. Put Zenith on Your Phone / Tablet</h3>
        <div class="guide-tabs">
          <button class="pill-btn ${state.guidePlatform === 'android' ? 'is-active' : ''}" data-guide="android">Android Widget</button>
          <button class="pill-btn ${state.guidePlatform === 'ipad' ? 'is-active' : ''}" data-guide="ipad">iPadOS</button>
          <button class="pill-btn ${state.guidePlatform === 'deploy' ? 'is-active' : ''}" data-guide="deploy">Hosting &amp; Sync</button>
        </div>
        <div class="guide-box">${guides[state.guidePlatform] || guides.android}</div>
      </div>

      <div class="settings-group">
        <h3>2. Customize Exam Dates</h3>
        <div>
          ${DATA.exams.map((ex) => `
            <div class="date-editor-row">
              <div>
                <div style="font-weight:700;font-size:0.9rem;">${escapeHtml(ex.name)} ${ex.isPrimary ? '★' : ''}</div>
                <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(ex.dateNote)}</div>
              </div>
              <input type="date" data-date-exam="${ex.id}" value="${getExamDateStr(ex)}" />
            </div>
          `).join('')}
        </div>
      </div>

      <div class="settings-group">
        <h3>3. Backup &amp; Reset Progress</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" id="exportBackupBtn">Export JSON Backup</button>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            Import Backup
            <input type="file" id="importBackupInput" accept="application/json" hidden />
          </label>
          <button class="btn btn-secondary btn-sm" id="resetProgressBtn" style="color:var(--danger);border-color:var(--danger);">Reset Ticks</button>
        </div>
      </div>
    `;

    modal.hidden = false;

    body.querySelectorAll('[data-guide]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.guidePlatform = btn.dataset.guide;
        saveState();
        openSetupModal();
      });
    });

    document.getElementById('copyScriptableBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(getScriptableSnippet());
        toast('Scriptable widget code copied!');
      } catch {
        toast('Select and copy the code manually');
      }
    });

    body.querySelectorAll('[data-date-exam]').forEach((input) => {
      input.addEventListener('change', (e) => {
        if (e.target.value) {
          state.customDates[e.target.dataset.dateExam] = e.target.value;
          saveState();
          toast('Exam date updated');
          renderCurrentView();
        }
      });
    });

    document.getElementById('exportBackupBtn')?.addEventListener('click', exportBackup);

    document.getElementById('importBackupInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state = { ...defaultState, ...parsed };
          saveState();
          applyTheme(state.theme);
          renderCurrentView();
          openSetupModal();
          toast('Progress restored!');
        } catch {
          toast('Invalid backup JSON file');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('resetProgressBtn')?.addEventListener('click', () => {
      if (!confirm('Reset all ticked chapters, weekly ticks, revised stars, and practiced patterns?')) return;
      state.completed = {};
      state.revised = {};
      state.practicedQT = {};
      state.weeklyItems = state.weeklyItems.map((i) => ({ ...i, done: false }));
      saveState();
      renderCurrentView();
      toast('Progress cleared');
    });
  }

  function closeSetupModal() {
    document.getElementById('setupModal').hidden = true;
  }

  function openAddChapterModal() {
    document.getElementById('addChapterModal').hidden = false;
    document.getElementById('newChapterName').focus();
  }

  function closeAddChapterModal() {
    document.getElementById('addChapterModal').hidden = true;
  }

  function openWeeklyPickerModal() {
    weeklyPickerQuery = '';
    weeklyPickerSubject = 'All';
    const modal = document.getElementById('weeklyPickerModal');
    if (!modal) return;
    renderWeeklyPickerBody();
    modal.hidden = false;
    document.getElementById('weeklyPickerSearch')?.focus();
  }

  function closeWeeklyPickerModal() {
    const modal = document.getElementById('weeklyPickerModal');
    if (modal) modal.hidden = true;
  }

  function renderWeeklyPickerBody() {
    const body = document.getElementById('weeklyPickerBody');
    if (!body) return;
    const inWeekIds = new Set(state.weeklyItems.map((i) => i.chapterId).filter(Boolean));
    const q = weeklyPickerQuery.trim().toLowerCase();
    const allChapters = getAllChapters()
      .filter((ch) => weeklyPickerSubject === 'All' || ch.subject === weeklyPickerSubject)
      .filter((ch) => {
        if (!q) return true;
        return `${ch.name} ${ch.subject} ${ch.repeats || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => (inWeekIds.has(b.id) ? 1 : 0) - (inWeekIds.has(a.id) ? 1 : 0) || (b.avgQ || 0) - (a.avgQ || 0));

    body.innerHTML = `
      <div class="search-box" style="max-width:none;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input type="search" class="search-input" id="weeklyPickerSearch" placeholder="Search syllabus chapters..." value="${escapeHtml(weeklyPickerQuery)}" />
      </div>
      <div class="pill-group">
        ${['All', 'Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude'].map((s) => `
          <button class="pill-btn ${weeklyPickerSubject === s ? 'is-active' : ''}" data-picker-subj="${s}">${s}</button>
        `).join('')}
      </div>
      <div class="picker-list">
        ${allChapters.length ? allChapters.map((ch) => {
          const added = inWeekIds.has(ch.id);
          const done = !!state.completed[ch.id];
          return `
            <button type="button" class="picker-row ${added ? 'is-added' : ''}" data-picker-ch="${ch.id}">
              <div class="picker-row-left">
                <span class="picker-row-title">${escapeHtml(ch.name)}</span>
                <div class="picker-row-meta">
                  <span class="badge badge-subj-${ch.subject}">${ch.subject}</span>
                  ${ch.comedkQ && ch.comedkQ !== 'Not in COMEDK' ? `<span>${escapeHtml(ch.comedkQ)} Q</span>` : ''}
                  ${done ? `<span>&middot; Already ticked</span>` : ''}
                </div>
              </div>
              <span class="picker-toggle-tag">${added ? 'In Week ✓' : '+ Add'}</span>
            </button>
          `;
        }).join('') : `<div class="weekly-empty">No matching chapters found.</div>`}
      </div>
    `;

    const searchInput = document.getElementById('weeklyPickerSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        weeklyPickerQuery = e.target.value;
        renderWeeklyPickerBody();
        const fresh = document.getElementById('weeklyPickerSearch');
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(fresh.value.length, fresh.value.length);
        }
      });
    }
    body.querySelectorAll('[data-picker-subj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        weeklyPickerSubject = btn.dataset.pickerSubj;
        renderWeeklyPickerBody();
      });
    });
    body.querySelectorAll('[data-picker-ch]').forEach((btn) => {
      btn.addEventListener('click', () => toggleSyllabusChapterInWeek(btn.dataset.pickerCh));
    });
  }

  // ================= Live Countdown Ticker =================
  function startTicker() {
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(() => {
      if (state.view !== 'widget') return;
      const comedk = DATA.exams[0];
      const cd = getDaysRemaining(getExamDateStr(comedk));
      const daysEl = document.getElementById('heroDaysNum');
      const hmsEl = document.getElementById('heroHMS');
      const clockEl = document.getElementById('widgetLiveClock');
      if (daysEl) daysEl.textContent = cd.days;
      if (hmsEl) hmsEl.textContent = `${pad2(cd.hours)}h : ${pad2(cd.mins)}m : ${pad2(cd.secs)}s`;
      if (clockEl) {
        clockEl.textContent = new Date().toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short'
        }) + ' · ' + new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit'
        });
      }
      DATA.exams.slice(1).forEach((ex) => {
        const el = document.querySelector(`[data-exam-days="${ex.id}"]`);
        if (el) el.textContent = getDaysRemaining(getExamDateStr(ex)).days;
      });
    }, 1000);
  }

  function renderCurrentView() {
    if (state.view === 'widget') renderWidgetView();
    else if (state.view === 'next') renderNextView();
    else if (state.view === 'chapters') renderChaptersView();
    else if (state.view === 'patterns') renderPatternsView();
  }

  // ================= Init =================
  function init() {
    // Check URL view query (e.g. ?view=chapters from PWA shortcut or Scriptable widget)
    try {
      const qView = new URLSearchParams(window.location.search).get('view');
      if (qView && ['widget', 'next', 'chapters', 'patterns'].includes(qView)) {
        state.view = qView;
      }
    } catch {
      // ignore
    }

    applyTheme(state.theme);

    // Nav listeners
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.getElementById('brandHomeBtn')?.addEventListener('click', () => switchView('widget'));
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
    document.getElementById('openSetupBtn')?.addEventListener('click', openSetupModal);
    document.getElementById('footerSetupBtn')?.addEventListener('click', openSetupModal);
    document.getElementById('footerBackupBtn')?.addEventListener('click', exportBackup);
    document.getElementById('closeSetupBtn')?.addEventListener('click', closeSetupModal);
    document.getElementById('setupModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'setupModal') closeSetupModal();
    });

    document.getElementById('closeAddChapterBtn')?.addEventListener('click', closeAddChapterModal);
    document.getElementById('cancelAddChapterBtn')?.addEventListener('click', closeAddChapterModal);
    document.getElementById('addChapterModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'addChapterModal') closeAddChapterModal();
    });
    document.getElementById('closeWeeklyPickerBtn')?.addEventListener('click', closeWeeklyPickerModal);
    document.getElementById('weeklyPickerModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'weeklyPickerModal') closeWeeklyPickerModal();
    });
    document.getElementById('addChapterForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('newChapterName').value.trim();
      if (!name) return;
      const subject = document.getElementById('newChapterSubject').value;
      const tier = document.getElementById('newChapterTier').value;
      const avgQ = Number(document.getElementById('newChapterAvgQ').value) || 1;
      const estHours = Number(document.getElementById('newChapterHours').value) || 2;
      const repeats = document.getElementById('newChapterRepeats').value.trim() || 'Custom topic';
      const newCh = {
        id: 'custom-' + Date.now(),
        subject,
        name,
        tier,
        comedkQ: avgQ > 0 ? String(avgQ) : 'Custom',
        avgQ,
        guaranteed: false,
        repeats,
        estHours,
        exams: ['comedk', 'aeee', 'viteee', 'wbjee'],
        isCustom: true
      };
      state.customChapters.push(newCh);
      saveState();
      e.target.reset();
      closeAddChapterModal();
      toast(`Added: ${name}`);
      renderCurrentView();
    });

    // Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSetupModal();
        closeAddChapterModal();
        closeWeeklyPickerModal();
      }
    });

    // PWA Install prompt capture
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (state.view === 'widget') renderWidgetView();
    });

    // Register Service Worker (only on http/https origins)
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    switchView(state.view);
    startTicker();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
