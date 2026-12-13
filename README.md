# Lift Log: Strength & Power Plan

A phone app that runs timed workout plans. It starts with a 4-day strength and power plan, and you can add more plans (hypertrophy, endurance, or your own) and switch between them. Each day is a full-body hour laid out as a timeline, like a session sheet on a gym clipboard: a plate-coloured time bar, clock times down the side, and a moving lifter figure for every exercise. Press **Start** and a clock at the bottom beeps when each set is due. Tap the reps you get, and the app tracks your weights, moves them up when you've earned it, and graphs your progress.

It's an installable web app (PWA). You add it to your home screen from the browser, and it then opens full-screen like a normal app and **works offline in the gym**. No App Store needed. It works on iPhone and Android.

## The plan

Four full-body days, each exactly 60 minutes: 5 minutes of warm-up, 35 of lifting, 20 of cardio. Every session runs on one rule: **start each set 4:00 after the previous set of that exercise started.** Each day opens with one superset of two lifts that don't share muscles. Then come two single lifts, 90 seconds of neck work, and cardio.

| Day | Superset (4 rounds) | B (3 sets) | C (3 sets) | Neck | Cardio |
|---|---|---|---|---|---|
| **1 · Mon · Bench** (red) | Bench Press + Weighted Pull-Up | Weighted Dip | Single-Leg KB Deadlift | Hand-resistance holds | Zone 2 |
| **2 · Tue · Squat** (blue) | Back Squat + Chin-Up | Romanian Deadlift | Incline DB Press | Plate curls and extensions | Sprints |
| **3 · Thu · Close-Grip** (yellow) | Close-Grip Bench + Chest-Supported DB Row | JM Press | Bulgarian Split Squat | Hand-resistance holds | Zone 2 |
| **4 · Fri · Power** (green) | Trap-Bar Deadlift + Incline DB Press | Heavy DB Shrug | DB Lateral Raise (×5) | Plate curls and extensions | VO₂ intervals |

Lifts are 3–5 reps. The timeline is 0:00 warm-up and ramp sets (with a primer: med-ball pass, box jump or plyo push-up), 5:00 superset, 19:30 B, 29:00 C, 38:00 neck, 40:00 cardio, 60:00 done. The goal it's built around is a 225×5 bench, with chest and arm size, a strong posterior chain and neck, and athletic power.

## More plans

Open **Plan → New plan** (or **Switch plan** at the top of the Train tab) to add another plan. Each plan keeps its own days and its own working weights, and your history and graphs stay in one place.

- **Hypertrophy Plan.** Upper A, Lower A, Upper B, Lower B (Mon, Tue, Thu, Fri). 3 sets of 8–12, a new set every 2:30, and 10 minutes of Zone 2 to finish.
- **Endurance Plan.** Two circuit days of 12–15 reps on short rests, a threshold-interval day with core work, and a long Zone 2 day on Saturday.
- **Strength & Power Plan.** A fresh copy of the plan above.
- **Start from scratch** with a strength, hypertrophy or endurance focus, or **copy** the plan you're on and change it.

The focus sets the starting sets, reps and rest for every lift you add to that plan, and the Plan tab's guide changes to match it.

## Features

- **Day pages** with the hour bar, the warm-up ramp (worked out from your working weight), compact exercise cards with animated figures, and for every set a row of rep buttons (0 / 1 / 2 / … , where 0 is a missed set) and a weight box. Change the weight on any set and the sets after it follow.
- **Left and right tracking.** One-arm and one-leg lifts (Single-Leg KB Deadlift, Bulgarian Split Squat, Single-Arm Dumbbell Row, Step-Up, Pallof Press) get two rep rows on every set, **L** and **R**, sharing that set's weight. The summary, history and CSV export keep each side separate. The weight only moves up once both sides hit the top of the range. You can also mark your own exercises as one side at a time.
- **Session clock.** Start, pause, resume. It beeps twice (and vibrates) when each set is due, highlights the current set, and can scroll to it. The screen stays awake while it runs. Close the app and your workout is still there when you come back.
- **Double progression, done for you.** Keep the weight until every set hits the top of the range, then the app moves it up when you finish: +5 lb for bench presses, +10 lb for squats and deadlifts, +2.5–5 lb for weighted pull-ups and dips, the next size for dumbbells and kettlebells.
- **Summary** with time, sets, reps, volume, the weights moving up next time, and **new personal records**.
- **History.** Every workout is saved. You can view it, fix past sets, or delete it.
- **Progress graphs** per exercise: estimated 1-rep max, top set, volume, or added weight for pull-ups and dips. Also personal records, a session log, and workouts or volume per week.
- **Plan tab** with your plans, the guide for the plan's focus, and an editor for each day: swap exercises, make or break supersets, change sets, reps and timing, add or remove blocks, and pick the weekday and colour. A live total shows whether the day still fits the session length you set (30 minutes to 2 hours).
- **Quick day building.** Add a day from a template (push, pull, legs, upper, lower, full body, cardio only, or empty), copy one of your days, or duplicate the day you're editing. In the exercise picker you can filter by muscle and equipment, tick several exercises, and add them all at once, or two of them as a superset.
- **Cardio options.** Zone 2, easy recovery, tempo, threshold intervals, hill repeats, pyramid, 30/30 intervals, Tabata, sprints, VO₂ intervals, or your own intervals (warm-up, rounds, work, rest, effort, cool-down). Set the minutes for the steady ones and pick a machine: bike, rower, treadmill, incline walk, run, air bike, elliptical, stair climber, ski erg, swim or jump rope. Cardio-only days save to your history too.
- **Exercise library** with 186 exercises across every muscle group and barbells, dumbbells, kettlebells, cables, machines, bands and bodyweight. You can also add your own.
- **Your data stays on your phone.** You can save a backup file, restore from one, or export a spreadsheet (CSV). There are pound/kilogram units and light/dark themes.

### Updating keeps your data

Updating from the one-plan version changes nothing you've logged. Your plan becomes the first plan in the list, with the same days, the same working weights, every past workout, your own exercises, your settings, and any workout you were in the middle of. Before the app changes anything it keeps a copy of your data exactly as it was, and you can save that copy as a file from **Settings**. The unit tests in `tests/store.test.mjs` check this upgrade.

## Put it on your phone

The app needs to be served from a web address (HTTPS) once. After that it lives on your home screen and runs offline.

### 1. Host it (pick one)

**GitHub Pages (recommended).** This repo has a workflow (`.github/workflows/pages.yml`) that publishes the `app/` folder every time `main` changes.

1. GitHub Pages on a **private** repo needs a paid plan (GitHub Pro or Team). On a free account, make the repo public: **Settings → General → Danger Zone → Change visibility**. Only the app's code is in the repo. Your workout data never leaves your phone.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Merge this branch into `main`, or run the workflow from the **Actions** tab.
4. The app will be at **`https://<your-github-username>.github.io/WorkoutApp/`**.

Quicker option: set **Source: Deploy from a branch**, pick your branch and the **/ (root)** folder, and save. The app is then at **`https://<your-github-username>.github.io/WorkoutApp/app/`**, and every push to that branch updates it.

**Netlify Drop (no GitHub settings).** Download this repo, go to <https://app.netlify.com/drop>, and drag the **`app`** folder onto the page. It gives you an HTTPS link in a few seconds.

### 2. Install it

- **iPhone:** open the link in **Safari**, then tap **Share → Add to Home Screen → Add**.
- **Android:** open the link in **Chrome**, then tap **⋮ → Install app** (or **Add to Home screen**).

Open **Lift Log** from your home screen and you're ready to train.

> **Tip:** your history is saved only on your phone. Use **Settings → Save backup file** now and then, and save it to Files, iCloud Drive or Google Drive. If you switch phones, use **Restore from backup**.

## Development

No build step and no dependencies. It's plain HTML, CSS and JavaScript modules in `app/`.

```bash
npm start          # serve app/ at http://localhost:8080
```

```bash
npm test           # unit tests for the schedule, the stats / progress math, and saved data
```

```bash
npm run test:e2e   # full workout flow in a phone-sized browser (needs Playwright)
```

When you change any file in `app/`, bump `VERSION` in `app/sw.js` so installed copies pick up the update. They update the next time the app is opened while online.

```
app/
  index.html, manifest.webmanifest, sw.js, icons/, fonts/ (Barlow, OFL)
  css/app.css
  js/app.js        routing, tab bar, session clock bar, beeps, wake lock
  js/data.js       exercise library, cardio types and machines, default plan
  js/templates.js  plan focuses, plan templates, day templates
  js/schedule.js   turns a day into its timed session (pure functions)
  js/figures.js    animated lifter figures
  js/store.js      saved state (localStorage), upgrades, plans, backup/restore
  js/stats.js      1RM, PRs, progression, weekly totals (pure functions)
  js/workout.js    the workout in progress, working weights
  js/chart.js      SVG line + column charts
  js/views/        train (day pages), summary, history, progress, plan, plans (switch / new plan), settings, picker
```
