// End-to-end smoke test on a phone-sized browser.
// Run: npm run test:e2e   (optional: SCREENSHOTS=/some/dir to save screenshots)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve } from '../scripts/serve.mjs';

// Works with a globally installed Playwright as well as a local `npm i -D playwright`.
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const shotsDir = process.env.SCREENSHOTS;
const scale = Number(process.env.SCALE) || 1;
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const server = await serve(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const { defaultBrowserType, ...iphone } = devices['iPhone 13'];
const errors = [];

async function newPage(seed) {
  const ctx = await browser.newContext({ ...iphone, deviceScaleFactor: scale, colorScheme: 'dark', serviceWorkers: 'block' });
  if (seed) await ctx.addInitScript((data) => localStorage.setItem('workout-app/v1', data), JSON.stringify(seed));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  await page.goto(base);
  return page;
}

async function shot(page, name, fullPage = false) {
  if (shotsDir) await page.screenshot({ path: `${shotsDir}/${name}.png`, fullPage });
}

let step = 'start';
try {
  // ---- Fresh install: run a whole workout -----------------------------------
  step = 'home';
  let page = await newPage();
  await page.getByRole('button', { name: 'Start Upper A' }).waitFor();
  await shot(page, '01-home');

  step = 'start workout';
  await page.getByRole('button', { name: 'Start Upper A' }).click();
  await page.waitForURL(/#\/workout$/);
  await page.getByRole('heading', { name: 'Barbell Bench Press' }).waitFor();

  step = 'enter first set mirrors into later sets';
  await page.getByLabel('Set 1 weight (lb)').fill('135');
  await page.getByLabel('Set 1 reps').fill('5');
  assert.equal(await page.getByLabel('Set 4 weight (lb)').inputValue(), '135');
  assert.equal(await page.getByLabel('Set 4 reps').inputValue(), '5');
  await page.getByLabel('Set 3 reps').fill('4');

  step = 'complete sets + rest timer';
  await page.getByRole('button', { name: 'Complete set 1' }).click();
  await page.getByRole('timer').waitFor();
  await shot(page, '02-workout-resting');
  await page.getByRole('button', { name: 'Add 15 seconds' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  for (const n of [2, 3, 4]) await page.getByRole('button', { name: `Complete set ${n}` }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  assert.equal(await page.getByRole('button', { name: 'Undo set 3' }).count(), 1);

  step = 'next exercise + swap';
  await page.getByRole('button', { name: 'Next exercise' }).click();
  await page.getByRole('heading', { name: 'Barbell Row' }).waitFor();
  await page.getByRole('button', { name: 'Swap' }).click();
  await page.getByPlaceholder('Search exercises').fill('t-bar');
  await page.getByRole('button', { name: /T-Bar Row/ }).click();
  await page.getByRole('heading', { name: 'T-Bar Row' }).waitFor();
  await page.getByLabel('Set 1 weight (lb)').fill('90');
  await page.getByLabel('Set 1 reps').fill('8');
  await page.getByRole('button', { name: 'Complete set 1' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();

  step = 'reload keeps the workout';
  await page.reload();
  await page.getByRole('heading', { name: 'T-Bar Row' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Undo set 1' }).count(), 1);

  step = 'bodyweight exercise via menu';
  await page.getByRole('button', { name: 'Workout menu' }).click();
  await page.getByRole('button', { name: 'Pull-Up' }).click();
  await page.getByRole('heading', { name: 'Pull-Up' }).waitFor();
  await page.getByLabel('Set 1 reps').fill('8');
  await page.getByRole('button', { name: 'Complete set 1' }).click();

  step = 'finish';
  await page.getByRole('button', { name: 'Workout menu' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Finish & save' }).click();
  await page.getByRole('heading', { name: 'Workout complete' }).waitFor();
  await shot(page, '03-summary', true);

  step = 'history';
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByText('6 sets').first().waitFor();
  await page.getByRole('link', { name: /Upper A/ }).click();
  await page.getByRole('heading', { name: 'T-Bar Row' }).waitFor();

  step = 'second workout suggests next day';
  await page.getByRole('link', { name: 'Train' }).click();
  await page.getByRole('button', { name: 'Start Lower A' }).waitFor();

  step = 'plan editor';
  await page.getByRole('link', { name: 'Plan' }).click();
  await page.getByRole('link', { name: 'Edit Upper A' }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('button', { name: 'Neck', exact: true }).click();
  await page.getByRole('button', { name: /Neck Flexion/ }).click();
  await page.getByText('Exercises (7)').waitFor();
  await shot(page, '06-plan-day', true);
  await page.context().close();

  // ---- Seeded history: check progress charts --------------------------------
  step = 'progress charts';
  const DAY = 86400000;
  const now = Date.now();
  const sessions = [];
  for (let i = 0; i < 16; i++) {
    const start = now - (16 - i) * 3.5 * DAY;
    const bench = 135 + Math.floor(i / 2) * 5;
    sessions.push({
      id: `s${i}`, dayId: i % 2 ? 'day3' : 'day1', dayName: i % 2 ? 'Upper B' : 'Upper A', unit: 'lb',
      startedAt: start, finishedAt: start + 55 * 60000,
      entries: [
        { exerciseId: i % 2 ? 'incline_db_press' : 'bench_press', sets: [5, 5, 5, i % 3 ? 5 : 4].map((r) => ({ w: bench, r, done: true })) },
        { exerciseId: 'pull_up', sets: [6 + Math.floor(i / 3), 6, 5].map((r) => ({ w: 0, r, done: true })) },
        { exerciseId: 'plank', sets: [30 + i * 2, 30].map((r) => ({ w: 0, r, done: true })) },
      ],
    });
  }
  page = await newPage({ version: 1, sessions });
  await page.getByRole('link', { name: 'Progress' }).click();
  await page.locator('.viz-line').waitFor();
  await page.locator('.viz-svg').nth(1).hover({ position: { x: 200, y: 100 } });
  await page.locator('.viz-tip').nth(1).waitFor({ state: 'visible' });
  await shot(page, '04-progress', true);
  await page.getByRole('combobox', { name: 'Exercise' }).selectOption('pull_up');
  await page.getByRole('button', { name: 'Best set' }).waitFor();
  await shot(page, '04b-progress-bodyweight');

  // The last session was Upper B, so Lower B is up next.
  step = 'up next + progression hint';
  await page.getByRole('link', { name: 'Train' }).click();
  await page.getByRole('button', { name: 'Start Lower B' }).waitFor();
  // Last Upper A bench was 170 lb × 5,5,5,5 → all reps hit → suggest 175.
  await page.getByRole('button', { name: /^1 Upper A/ }).click();
  await page.getByRole('button', { name: 'Start Upper A' }).last().click();
  await page.getByText(/weight bumped to 175 lb/).waitFor();
  assert.equal(await page.getByLabel('Set 1 weight (lb)').inputValue(), '175');
  await shot(page, '02b-workout-hint');
  // While a workout runs, the Train tab returns to it; the home screen shows a Resume banner.
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByRole('link', { name: 'Train' }).click();
  await page.getByRole('heading', { name: 'Barbell Bench Press' }).waitFor();
  await page.goto(base + '#/');
  await page.getByText('Upper A in progress').waitFor();

  step = 'unit switch';
  await page.goto(base + '#/plan');
  await shot(page, '05-plan');
  await page.goto(base + '#/settings');
  await page.getByRole('button', { name: 'Kilograms (kg)' }).click();
  await page.goto(base + '#/progress');
  await page.locator('.viz-line').waitFor();
  assert.ok((await page.locator('.viz-label').first().textContent()).length > 0);
  await page.context().close();

  assert.deepEqual(errors, [], 'no console or page errors');
  console.log('✓ smoke test passed');
} catch (err) {
  console.error(`✗ failed at step: ${step}`);
  console.error(err);
  if (errors.length) console.error(errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
