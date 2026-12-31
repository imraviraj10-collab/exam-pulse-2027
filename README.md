# Zenith 2027

An always-on tablet countdown widget and smart weightage-ranked chapter tracker for **COMEDK UGET 2027** (primary priority) plus **AEEE 2027**, **VITEEE 2027**, and **WBJEE 2027**, styled in an **Obsidian & Electric Lime** high-contrast theme.

## Features

- **Widget / Desk Stand View:** Large live countdown to COMEDK UGET 2027 (`days` + `HH:MM:SS`), editable weekly chapter tick list with syllabus sync, inline highest-weightage next chapter card, secondary exam tiles, and `Keep Awake` (`Screen Wake Lock`) + Desk Stand mode.
- **Native Android Home Screen Widget APK:** Zero-permission native widget (`downloads/ZenithWidget.apk`) with **Hero (4×2)** and **Compact (2×2)** resizable countdown widgets featuring a live **weekly task bar** (with quick-tick `✓` on Hero), plus a built-in exam date customizer and weekly task manager for Android phones & tablets.
- **Study Next (Smart Weightage Ranker):** Ranks uncompleted COMEDK chapters by `Q / paper`, Guaranteed Slot status, trends, and `Q / hr` ROI.
- **Chapters Checklist:** All 30 Do-or-Die, 17 Tier 2, 12 Formula-Sheet / Sure 1Q, 3 Low, and 9 Zero/Skip COMEDK chapters — plus English & Aptitude modules for AEEE and VITEEE. Shared PCM ticks sync automatically across all 4 exams.
- **Recurring Question Patterns:** 24 high-frequency recurring COMEDK question types with Rising / Collapsed / Vanished trend notes.
- **Offline PWA:** Install directly to your iPad or Android tablet home screen (`Add to Home Screen` / `Install app`) — all progress saves locally in `localStorage` with JSON export/import backup.

## Hosting & Pinning to Your Phone / Tablet

1. Open the live GitHub Pages URL: `https://imraviraj10-collab.github.io/exam-pulse-2027/`
2. **Android Phone / Tablet Native Widget:** Tap **Widget APK** in the top bar (or footer) to download [`downloads/ZenithWidget.apk`](downloads/ZenithWidget.apk), install it, then long-press your home screen → **Widgets → Zenith** and place either the **Hero (4×2)** or **Compact (2×2)** countdown widget.
3. **iPadOS (Safari):** Tap **Share → Add to Home Screen**. For a native home-screen widget, tap **Pin & Dates** inside the app and copy the included **Scriptable** widget script.
4. **Android PWA (Chrome / Samsung Internet):** Tap **⋮ Menu → Install app / Add to Home screen**.

## Rebuilding the Android Widget APK

The zero-dependency native Android project lives in [`android-widget/`](android-widget/) and can be built directly with `aapt2`, `javac`, `d8`, `zipalign`, and `apksigner` via `./android-widget/build.sh`.
