(() => {
  'use strict';

  const STORAGE_KEY = 'exam_pulse_2027_state_v1';
  const DATA = window.EXAM_DATA;

  const defaultState = {
    completed: {},       // { [chapterId]: true }
    revised: {},         // { [chapterId]: true }
    practicedQT: {},     // { [qtId]: true }
    customChapters: [],  // extra user-added chapters
    customDates: {},     // { [examId]: 'YYYY-MM-DD' }
    theme: 'light',      // 'light' | 'dark'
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
    guidePlatform: 'ipad'
  };

  let state = loadState();
  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;
  let tickTimer = null;

  // ================= Persistence =================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        ...parsed,
        completed: parsed.completed || {},
        revised: parsed.revised || {},
        practicedQT: parsed.practicedQT || {},
        customChapters: Array.isArray(parsed.customChapters) ? parsed.customChapters : [],
        customDates: parsed.customDates || {},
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
          <p class="page-sub">Tick once — shared PCM progress syncs automatically across all 5 exams.</p>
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
    const comedkDate = getExamDateStr(DATA.exams[0]);
    const aeeeDate = getExamDateStr(DATA.exams[1]);
    const metDate = getExamDateStr(DATA.exams[2]);
    const appUrl = window.location.href.startsWith('http')
      ? window.location.href.split('?')[0]
      : 'https://YOUR-DEPLOYED-SITE-URL';

    return `// Paste into the free "Scriptable" app on iPadOS for a live Home Screen widget!
const APP_URL = "${appUrl}?view=chapters";
const exams = [
  { name: "COMEDK", date: "${comedkDate}", primary: true },
  { name: "AEEE", date: "${aeeeDate}" },
  { name: "MET", date: "${metDate}" }
];
const daysLeft = (d) => Math.max(0, Math.ceil((new Date(d + "T09:00:00") - new Date()) / 86400000));
let w = new ListWidget();
w.backgroundColor = new Color("#17191E");
w.setPadding(14, 16, 14, 16);
w.url = APP_URL;
let title = w.addText("COMEDK 2027");
title.font = Font.boldSystemFont(11);
title.textColor = new Color("#2DD4BF");
let num = w.addText(daysLeft(exams[0].date) + "");
num.font = Font.boldMonospacedSystemFont(40);
num.textColor = Color.white();
let sub = w.addText("days left • Tap to tick");
sub.font = Font.systemFont(11);
sub.textColor = new Color("#B4B7C0");
w.addSpacer(8);
let row = w.addText("AEEE " + daysLeft(exams[1].date) + "d  •  MET " + daysLeft(exams[2].date) + "d");
row.font = Font.mediumMonospacedSystemFont(10);
row.textColor = new Color("#848894");
if (config.runsInWidget) Script.setWidget(w);
else await w.presentSmall();
Script.complete();`;
  }

  function openSetupModal() {
    const modal = document.getElementById('setupModal');
    const body = document.getElementById('setupModalBody');

    const guides = {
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
      android: `
        <ol>
          <li>Open your deployed site URL in <strong>Chrome</strong> (or Samsung Internet) on your tablet.</li>
          <li>Tap the <strong>⋮ Menu</strong> → select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
          <li>Tap the icon anytime to open directly in fullscreen standalone mode (works offline!).</li>
          <li>For an always-on <strong>desk widget</strong>, launch Exam Pulse in <strong>Desk Stand Mode</strong> + <strong>Keep Awake</strong>, or pin it via a Web/URL widget app (like <em>KWGT</em> or <em>Web Alert / Hermit</em>).</li>
        </ol>
      `,
      deploy: `
        <ol>
          <li>To use the widget from your tablet (outside this computer), upload the <code>exam-command-center</code> folder to <strong>Netlify Drop</strong> (app.netlify.com/drop) or <strong>GitHub Pages</strong> — takes 30 seconds and gives you a permanent HTTPS link!</li>
          <li>Once opened on your tablet, bookmarking/installing stores all ticked chapters locally on your tablet (no login needed).</li>
          <li>Use <strong>Export Backup</strong> below anytime to move progress between devices.</li>
        </ol>
      `
    };

    body.innerHTML = `
      <div class="settings-group">
        <h3>1. Keep It on Your Tablet Home Screen</h3>
        <div class="guide-tabs">
          <button class="pill-btn ${state.guidePlatform === 'ipad' ? 'is-active' : ''}" data-guide="ipad">iPadOS</button>
          <button class="pill-btn ${state.guidePlatform === 'android' ? 'is-active' : ''}" data-guide="android">Android Tablet</button>
          <button class="pill-btn ${state.guidePlatform === 'deploy' ? 'is-active' : ''}" data-guide="deploy">Free Hosting</button>
        </div>
        <div class="guide-box">${guides[state.guidePlatform]}</div>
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

    document.getElementById('exportBackupBtn')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exam-pulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Backup downloaded');
    });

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
      if (!confirm('Reset all ticked chapters, revised stars, and practiced patterns?')) return;
      state.completed = {};
      state.revised = {};
      state.practicedQT = {};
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
    document.getElementById('closeSetupBtn')?.addEventListener('click', closeSetupModal);
    document.getElementById('setupModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'setupModal') closeSetupModal();
    });

    document.getElementById('closeAddChapterBtn')?.addEventListener('click', closeAddChapterModal);
    document.getElementById('cancelAddChapterBtn')?.addEventListener('click', closeAddChapterModal);
    document.getElementById('addChapterModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'addChapterModal') closeAddChapterModal();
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
        exams: ['comedk', 'aeee', 'met', 'viteee', 'wbjee'],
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
