# Lift Log: workout tracker

A phone app for running your workout plan. Tap **Start**, and it takes you through each exercise one at a time. Log the weight and reps for every set, rest with a built-in timer, and watch your progress on graphs.

It's an installable web app (PWA). You add it to your home screen from the browser, and it then opens full-screen like a normal app and **works offline in the gym**. No App Store needed. It works on iPhone and Android.

## Features

- **Start a day.** The home screen suggests the next day in your rotation. One tap starts it.
- **Guided workout.** Each exercise shows its target sets, reps and rest, plus what you lifted last time.
  - Weights from last time are filled in for you. Type a new weight in set 1 and it carries down to the rest of the sets.
  - Tap ✓ to log a set. A rest timer starts on its own (+15 s / −15 s / skip), then beeps and vibrates when rest is over.
  - **Progressive overload.** If you hit the top of the rep range on every set last time, the weight goes up a step (5 lb or 2.5 kg).
  - Mid-workout you can swap, add, reorder or remove exercises, and add or remove sets.
  - The screen stays awake during a workout. If you close the app, your workout is still there when you come back.
- **Summary.** At the end you get the duration, sets, reps and volume, plus any **new personal records**.
- **History.** Every workout is saved. You can view it, fix typos in past sets, or delete it.
- **Progress graphs.**
  - Per exercise: estimated 1-rep max, top set, or volume. Bodyweight exercises show reps and timed ones show seconds. Ranges are 1M / 3M / 6M / 1Y / All.
  - Personal records and a session log for each exercise.
  - Workouts per week and volume per week for the last 12 weeks.
- **Editable plan.** Rename days, add or remove days, and change any exercise's sets, reps and rest. You can also add **custom exercises**.
- **Exercise library** with 60 exercises: the 25 in the default plan plus 35 more. Every muscle group is covered, including core and neck.
- **Your data stays on your phone.** You can save a backup file, restore from one, or export a spreadsheet (CSV). There are pound/kilogram units and dark/light themes.

### Default plan: 4-Day Upper / Lower

| Day | Exercises |
|---|---|
| Upper A (Strength) | Bench Press 4×5 · Barbell Row 4×6 · Overhead Press 3×8 · Pull-Up 3×6-10 · DB Curl 3×10-12 · Triceps Pushdown 3×10-12 |
| Lower A (Strength) | Back Squat 4×5 · Romanian Deadlift 3×8 · Walking Lunge 3×10 · Leg Curl 3×12 · Standing Calf Raise 4×12 · Plank 3×45s |
| Upper B (Hypertrophy) | Incline DB Press 3×8-10 · Lat Pulldown 3×10-12 · Seated Cable Row 3×10-12 · Lateral Raise 3×12-15 · Face Pull 3×15 · Hammer Curl 3×12 · Overhead Triceps Ext. 3×12 |
| Lower B (Hypertrophy) | Deadlift 3×5 · Leg Press 3×10-12 · Bulgarian Split Squat 3×10 · Hip Thrust 3×10 · Seated Calf Raise 3×15 · Hanging Leg Raise 3×12 |

You can change all of this on the **Plan** tab. To make a different plan the built-in default, edit `app/js/data.js`.

**Extra exercises in the library:** Incline Barbell Bench, DB Bench Press, Cable Fly, Pec Deck, Push-Up, Dip, T-Bar Row, Single-Arm DB Row, Chin-Up, DB Shrug, Seated DB Shoulder Press, Arnold Press, Reverse DB Fly, Barbell Curl, Preacher Curl, Skull Crusher, Close-Grip Bench, Front Squat, Goblet Squat, Hack Squat, Leg Extension, DB Step-Up, Good Morning, Glute Bridge, Side Plank, Cable Crunch, Ab Wheel Rollout, Russian Twist, Dead Bug, Pallof Press, Neck Flexion, Neck Extension, Kettlebell Swing, Farmer's Carry, Box Jump.

## Put it on your phone

The app needs to be served from a web address (HTTPS) once. After that it lives on your home screen and runs offline.

### 1. Host it (pick one)

**GitHub Pages (recommended).** This repo has a workflow (`.github/workflows/pages.yml`) that publishes the `app/` folder every time `main` changes.

1. GitHub Pages on a **private** repo needs a paid plan (GitHub Pro or Team). On a free account, make the repo public: **Settings → General → Danger Zone → Change visibility**. Only the app's code is in the repo. Your workout data never leaves your phone.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Merge this branch into `main`, or run the workflow from the **Actions** tab.
4. The app will be at **`https://<your-github-username>.github.io/WorkoutApp/`**.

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
npm test           # unit tests for the stats / progress math
```

```bash
npm run test:e2e   # full workout flow in a phone-sized browser (needs Playwright)
```

When you change any file in `app/`, bump `VERSION` in `app/sw.js` so installed copies pick up the update. They update the next time the app is opened while online.

```
app/
  index.html, manifest.webmanifest, sw.js, icons/
  css/app.css
  js/app.js        routing, tab bar, rest timer, wake lock
  js/data.js       exercise library + default plan
  js/store.js      saved state (localStorage), backup/restore
  js/stats.js      1RM, PRs, history, weekly totals (pure functions)
  js/workout.js    the workout in progress
  js/chart.js      SVG line + column charts
  js/views/        train, session (runner + summary), history, progress, plan, settings, picker
```
