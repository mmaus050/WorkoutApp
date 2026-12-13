// End-to-end smoke test on a phone-sized browser.
// Run: npm run test:e2e   (optional: SCREENSHOTS=/some/dir to save screenshots, SCALE=2 for retina)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve } from '../scripts/serve.mjs';
import { DEFAULT_PLAN } from '../app/js/data.js';
import { planFromTemplate } from '../app/js/templates.js';
import { mainPlan } from '../app/js/store.js';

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
const KEY = 'workout-app/v1';

async function newPage({ seed, scheme = 'light', width } = {}) {
  const opts = { ...iphone, deviceScaleFactor: scale, colorScheme: scheme, serviceWorkers: 'block' };
  if (width) opts.viewport = { width, height: 700 };
  const ctx = await browser.newContext(opts);
  if (seed) await ctx.addInitScript(([k, data]) => { if (!sessionStorage.seeded) { localStorage.setItem(k, data); sessionStorage.seeded = 1; } }, [KEY, JSON.stringify(seed)]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  return page;
}

/** Wait until every sheet has finished closing. */
const noSheet = (page) => page.waitForFunction(() => !document.querySelector('.backdrop'));

async function shot(page, name, fullPage = false) {
  if (shotsDir) await page.screenshot({ path: `${shotsDir}/${name}.png`, fullPage });
}

const round = (page, slot, i) => page.getByRole('group', { name: `${slot} reps, ${i}` });
async function tapReps(page, slot, reps) {
  for (let i = 0; i < reps.length; i++) {
    const btn = round(page, slot, i + 1).getByRole('button', { name: `${slot} ${reps[i]} reps` });
    await btn.click();
    await assert.doesNotReject(btn.and(page.locator('[aria-pressed="true"]')).waitFor({ timeout: 2000 }), `${slot} set ${i + 1}`);
  }
}

let step = 'start';
try {
  // ---- Fresh install: the day page ---------------------------------------------
  step = 'day page';
  let page = await newPage();
  await page.goto(base + '#/day/day1');
  await page.getByRole('heading', { name: 'Day 1: Bench' }).waitFor();
  assert.equal(await page.locator('.daytab').count(), 5, 'four day tabs and the plan tab');
  assert.ok((await page.locator('.pic svg').count()) >= 5, 'lifter figures drawn');
  assert.equal(await page.locator('.ex li').count(), 0, 'no tips on the exercise cards');
  assert.equal(await page.locator('#go').textContent(), 'Start');
  assert.match(await page.locator('.ticks').textContent(), /19:30.*29:00.*40:00.*60:00/);
  await shot(page, '01-day');

  step = 'weights are required for barbell lifts';
  await round(page, 'A1', 1).getByRole('button', { name: 'A1 5 reps' }).click();
  await page.getByText('Enter your Bench Press weight first').waitFor();

  step = 'ramp follows the working weight';
  await page.getByLabel('Bench Press Working weight (lb)').fill('185');
  await page.getByText('Based on 185 lb for Bench Press.').waitFor();
  assert.match(await page.locator('.ramp tbody').textContent(), /× 1155 lb/);

  step = 'log the superset and singles';
  await page.getByLabel('Weighted Pull-Up Added weight (lb)').fill('25');
  await tapReps(page, 'A1', [5, 5, 5, 5]);
  await tapReps(page, 'A2', [5, 5, 4, 0]);
  await tapReps(page, 'B', [7, 6, 5]);
  await page.getByText('Every set hit 5+. Add 5 lb next time.').waitFor();
  await page.getByText('All 5s. Add 5 lb next time (185 → 190 lb).').waitFor();
  await page.locator('.pr', { hasText: 'A2: Weighted Pull-Up' }).getByText('5 5 4 0').waitFor();
  await page.getByText('Same weight next time (25 lb), and beat these reps.').waitFor();

  step = 'change the weight between sets';
  const setW = (slot, i) => page.getByLabel(`${slot} weight, set ${i} (lb)`);
  await page.getByLabel('Single-Leg KB Deadlift Kettlebell (lb)').fill('53');
  assert.equal(await setW('C', 3).inputValue(), '53', 'sets start at the working weight');
  await setW('C', 2).fill('44');
  assert.equal(await setW('C', 3).inputValue(), '44', 'later sets follow a changed weight');
  assert.equal(await setW('C', 1).inputValue(), '53');
  step = 'one-sided lifts get a left and a right row';
  assert.equal(await page.locator('#row-3-0 .side').count(), 2, 'two rows per set for a single-leg lift');
  assert.equal(await page.locator('#row-1-0 .side').count(), 0, 'no side rows for two-sided lifts');
  assert.deepEqual(await page.locator('#row-3-0 .side .sd').allTextContents(), ['L', 'R']);
  await tapReps(page, 'C left', [4, 4, 4]);
  await tapReps(page, 'C right', [4, 4]);
  await page.locator('.pr', { hasText: 'C: Single-Leg KB Deadlift' }).getByText('5 of 6 logged (3 sets × left and right)').waitFor();
  await round(page, 'C right', 3).getByRole('button', { name: 'C right 3 reps' }).click();
  await page.locator('.pr', { hasText: 'C: Single-Leg KB Deadlift' }).getByText('L 4 4 4 · R 4 4 3').waitFor();
  const r4 = page.getByLabel('A1 weight, round 4 (lb)');
  await r4.fill('175');
  await page.getByText('All 5s, but the weight changed between sets, so it stays at 185 lb.').waitFor();
  await r4.fill('185');
  await page.getByText('All 5s. Add 5 lb next time (185 → 190 lb).').waitFor();

  step = 'rep strip starts at 0 and keeps big sets in view';
  const view = (slot, i, v) => round(page, slot, i).evaluate((g, v) => {
    const btn = g.querySelector(`[data-v="${v}"]`);
    const a = g.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    return b.left >= a.left - 1 && b.right <= a.right + 1;
  }, v);
  assert.ok(await view('A1', 2, 0), '0 is showing');
  assert.ok(await view('A1', 2, 5), '5 is showing without a swipe');
  await page.reload();
  await round(page, 'B', 1).waitFor();
  assert.ok(await view('B', 1, 7), 'a logged 7 stays in view after reload');

  step = 'session clock';
  await page.locator('#go').click();
  await page.locator('#go', { hasText: 'Pause' }).waitFor();
  await page.locator('#st-0.on').waitFor();
  await page.waitForTimeout(1300);
  assert.notEqual(await page.locator('#clk').textContent(), '0:00');
  await page.locator('#go').click();
  // Jump the clock to 5:00:30, round 1 of the superset.
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.active.clock = { acc: 300500, start: Date.now(), run: false };
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await page.locator('#row-1-0.on').waitFor();
  assert.match(await page.locator('#now').textContent(), /Round 1 of 4: Bench Press, then Weighted Pull-Up/);
  await page.locator('#row-1-0').scrollIntoViewIfNeeded();
  await shot(page, '02-live');

  step = 'mark finishers and finish';
  await page.getByRole('button', { name: 'Mark neck done' }).click();
  await page.getByRole('button', { name: 'Neck done' }).waitFor();
  await page.getByRole('button', { name: 'Workout options' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finish & save' }).click();
  await page.getByRole('dialog', { name: 'Finish workout?' }).getByRole('button', { name: 'Finish & save' }).click();
  await page.getByRole('heading', { name: 'Workout complete' }).waitFor();
  await page.getByText('185 → 190 lb. Every set hit the top of the range.').waitFor();
  await page.locator('.backdrop').waitFor({ state: 'detached' });
  await shot(page, '03-summary', true);

  step = 'next session starts from the new weight';
  await page.goto(base + '#/day/day1');
  await page.getByRole('heading', { name: 'Day 1: Bench' }).waitFor();
  assert.equal(await page.getByLabel('Bench Press Working weight (lb)').inputValue(), '190');
  await page.getByText(/Last time \(.+\): 185 lb × 5 5 5 5/).waitFor();
  await page.getByText(/Last time \(.+\): L 53×4, 44×4, 44×4 · R 53×4, 44×4, 44×3/).waitFor();
  assert.equal(await page.locator('#bar').isVisible(), true, 'clock bar on day pages');

  step = 'history';
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByRole('link', { name: /Bench/ }).click();
  await page.getByRole('heading', { name: 'What you did' }).waitFor();
  await page.getByText('Neck done').waitFor();
  await page.getByText('+25 lb × 5 5 4 0').waitFor();
  await page.getByText('L 53×4, 44×4, 44×4 · R 53×4, 44×4, 44×3').waitFor();
  await page.getByRole('button', { name: 'Edit sets' }).click();
  assert.equal(await page.getByLabel('Set 3 right reps').inputValue(), '3');
  assert.equal(await page.getByLabel('Set 3 left weight').inputValue(), '44');
  await page.getByRole('button', { name: 'Done editing' }).click();

  step = 'plan guide and editor';
  await page.goto(base + '#/plan');
  await page.getByRole('heading', { name: 'How the plan works' }).waitFor();
  await shot(page, '05-plan', true);
  await page.getByRole('link', { name: /Day 1: Bench/ }).last().click();
  await page.locator('.timecheck', { hasText: 'Fits the hour exactly.' }).waitFor();
  await page.locator('.blk', { hasText: 'B: Weighted Dip' }).getByLabel('Sets').selectOption('2');
  await page.locator('.timecheck', { hasText: '4:00 to spare in the hour.' }).waitFor();
  await page.locator('.blk', { hasText: 'B: Weighted Dip' }).getByRole('button', { name: 'Make it a superset' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Lateral Raise/ }).first().click();
  await page.getByRole('heading', { name: 'B: Superset' }).waitFor();
  await page.locator('.backdrop').waitFor({ state: 'detached' });
  await shot(page, '06-plan-day', true);
  await page.getByRole('link', { name: 'Open this day' }).click();
  await page.getByRole('heading', { name: /Superset: Weighted Dip \+/ }).waitFor();
  await page.context().close();

  // ---- Seeded history: progress charts, dark mode ---------------------------------
  step = 'progress charts';
  const DAY = 86400000;
  const now = Date.now();
  const sessions = [];
  for (let i = 0; i < 16; i++) {
    const start = now - (16 - i) * 3.5 * DAY;
    const bench = 165 + Math.floor(i / 2) * 5;
    sessions.push({
      id: `s${i}`, dayId: i % 2 ? 'day2' : 'day1', dayName: i % 2 ? 'Squat' : 'Bench', plate: i % 2 ? 'blue' : 'red', unit: 'lb',
      startedAt: start, finishedAt: start + 60 * 60000, durationMs: 60 * 60000,
      entries: [
        { exerciseId: i % 2 ? 'back_squat' : 'bench_press', slot: 'A1', sets: [5, 5, 4, i % 3 ? 4 : 3].map((r) => ({ w: i % 2 ? bench + 40 : bench, r, done: true })) },
        { exerciseId: i % 2 ? 'chin_up' : 'pull_up', slot: 'A2', sets: [5, 5, 4, 4].map((r) => ({ w: Math.floor(i / 3) * 5, r, done: true })) },
      ],
      extras: { cardio: 'z2' },
    });
  }
  page = await newPage({ seed: { sessions }, scheme: 'dark' });
  await page.goto(base + '#/progress');
  await page.locator('.viz-line').waitFor();
  await page.getByRole('combobox', { name: 'Exercise' }).selectOption('pull_up');
  await page.getByRole('button', { name: 'Added weight' }).waitFor();
  await page.getByRole('combobox', { name: 'Exercise' }).selectOption('bench_press');
  await page.locator('.viz-svg').nth(1).hover({ position: { x: 200, y: 100 } });
  await page.locator('.viz-tip').nth(1).waitFor({ state: 'visible' });
  await shot(page, '04-progress', true);

  step = 'working weight falls back to history';
  await page.goto(base + '#/day/day1');
  assert.equal(await page.getByLabel('Bench Press Working weight (lb)').inputValue(), '200');
  await shot(page, '01b-day-dark');
  await page.goto(base + '#/day/day3');
  await page.getByRole('heading', { name: 'Day 3: Close-Grip' }).waitFor();
  await shot(page, '01c-day3-dark');
  await page.context().close();

  // ---- Upgrading: data saved by the one-plan version comes through intact ------------
  step = 'upgrade from the one-plan version';
  const oldPlan = JSON.parse(JSON.stringify(DEFAULT_PLAN));
  oldPlan.name = 'My Bench Plan';
  oldPlan.days[0].name = 'Heavy Bench';
  const v1 = {
    version: 1,
    settings: { unit: 'lb', theme: 'light', sound: false },
    plan: oldPlan,
    weights: { bench_press: { w: '205', unit: 'lb' } },
    customExercises: [{ id: 'c_old1', name: 'My Landmine Thing', muscle: 'Shoulders', equipment: 'Barbell', type: 'weight', kind: 'bb', inc: [5, 2.5], cues: [] }],
    sessions: sessions.slice(0, 5),
  };
  page = await newPage({ seed: v1 });
  await page.goto(base + '#/day/day1');
  await page.getByRole('heading', { name: 'Day 1: Heavy Bench' }).waitFor();
  assert.equal(await page.locator('header.top h1').textContent(), 'My Bench Plan');
  assert.equal(await page.getByLabel('Bench Press Working weight (lb)').inputValue(), '205', 'old working weight');
  await page.goto(base + '#/history');
  await page.getByText('5 workouts logged').waitFor();
  await page.goto(base + '#/settings');
  await page.getByRole('button', { name: 'Kilograms (kg)' }).click(); // any change saves in the new format
  await page.getByRole('button', { name: 'Pounds (lb)' }).click();
  const saved = await page.evaluate((k) => ({ now: JSON.parse(localStorage.getItem(k)), before: localStorage.getItem(`${k}:before-plans`) }), KEY);
  assert.equal(saved.now.version, 2);
  assert.equal(saved.now.plans[0].id, 'main');
  assert.deepEqual(saved.now.plans[0].days, oldPlan.days, 'days unchanged');
  assert.deepEqual(saved.now.plans[0].weights, v1.weights);
  assert.deepEqual(saved.now.sessions, v1.sessions);
  assert.deepEqual(saved.now.customExercises, v1.customExercises);
  assert.deepEqual(JSON.parse(saved.before), v1, 'a copy of the old data is kept');
  await page.getByRole('button', { name: 'Your data from before the plans update' }).waitFor();
  await shot(page, '08-settings', true);

  step = 'create a hypertrophy plan from the Train header';
  await page.goto(base + '#/day/day1');
  await page.getByRole('button', { name: 'Plans' }).click();
  await page.getByRole('dialog', { name: 'Your plans' }).getByRole('button', { name: 'New plan' }).click();
  const newPlanSheet = page.getByRole('dialog', { name: 'New plan' });
  await newPlanSheet.getByRole('button', { name: 'Create Hypertrophy Plan' }).waitFor();
  await shot(page, '09-new-plan');
  await newPlanSheet.getByRole('button', { name: 'Create Hypertrophy Plan' }).click();
  await noSheet(page);
  await page.locator('.plan h2', { hasText: 'Your plans' }).waitFor();
  assert.equal(await page.locator('header.top h1').textContent(), 'Hypertrophy Plan');
  assert.equal(await page.locator('.pcard').count(), 2);
  await noSheet(page);
  await shot(page, '10-plan-page', true);

  step = 'each plan keeps its own working weights';
  await page.getByRole('link', { name: 'Train' }).click();
  await page.locator('.daytab').first().click();
  await page.getByRole('heading', { name: 'Day 1: Upper A' }).waitFor();
  assert.equal(await page.locator('.daytab').count(), 5);
  const benchW = page.getByLabel('Bench Press Working weight (lb)');
  assert.equal(await benchW.inputValue(), '', 'no 3–5 rep weight carried into the new plan');
  await benchW.fill('155');
  await shot(page, '11-hypertrophy-day');
  await page.getByRole('button', { name: 'Switch plan' }).click();
  await page.getByRole('dialog', { name: 'Your plans' }).getByRole('button', { name: /^My Bench Plan/ }).click();
  await noSheet(page);
  await page.locator('.daytab').first().click();
  await page.getByRole('heading', { name: 'Day 1: Heavy Bench' }).waitFor();
  assert.equal(await page.getByLabel('Bench Press Working weight (lb)').inputValue(), '205', 'strength weight untouched');
  await page.getByRole('button', { name: 'Switch plan' }).click();
  await page.getByRole('dialog', { name: 'Your plans' }).getByRole('button', { name: /^Hypertrophy Plan/ }).click();
  await noSheet(page);
  await page.locator('.daytab').first().click();
  await page.getByRole('heading', { name: 'Day 1: Upper A' }).waitFor();
  assert.equal(await page.getByLabel('Bench Press Working weight (lb)').inputValue(), '155');

  step = 'add a day from a template';
  await page.goto(base + '#/plan');
  await page.getByRole('button', { name: 'Add a day' }).click();
  await shot(page, '12-add-day');
  await page.getByRole('dialog', { name: 'Add a day' }).getByRole('button', { name: /^Push/ }).click();
  await page.getByRole('heading', { name: 'Day 5: Push' }).waitFor();
  await page.getByRole('heading', { name: 'A: Bench Press' }).waitFor();
  await noSheet(page);

  step = 'add several exercises at once';
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add exercises' });
  await picker.getByRole('group', { name: 'Filter by equipment' }).getByRole('button', { name: 'Cable' }).click();
  await picker.getByRole('button', { name: /^Cable Curl/ }).click();
  await picker.getByRole('button', { name: /^Rope Pushdown/ }).click();
  await picker.getByText('Selected: Cable Curl, Rope Pushdown').waitFor();
  await shot(page, '13-picker');
  await picker.getByRole('button', { name: 'Add as a superset' }).click();
  await page.getByRole('heading', { name: 'E: Superset' }).waitFor();
  await noSheet(page);
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  await picker.getByRole('searchbox').fill('leg extension');
  await picker.getByRole('button', { name: /^Leg Extension/ }).click();
  await picker.getByRole('searchbox').fill('seated calf');
  await picker.getByRole('button', { name: /^Seated Calf Raise/ }).click();
  await picker.getByRole('button', { name: 'Add 2 exercises' }).click();
  await page.getByRole('heading', { name: 'G: Seated Calf Raise' }).waitFor();
  assert.equal(await page.locator('.blk', { hasText: 'F: Leg Extension' }).getByLabel('Reps').inputValue(), '8-12', 'hypertrophy defaults');
  await noSheet(page);

  step = 'cardio options';
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();
  const cardioBlk = page.locator('.blk', { hasText: 'Cardio:' });
  await cardioBlk.getByRole('heading', { name: 'Cardio: Zone 2' }).waitFor();
  await cardioBlk.getByLabel('Type').selectOption('tempo');
  await cardioBlk.getByRole('heading', { name: 'Cardio: Tempo' }).waitFor();
  await cardioBlk.getByLabel('Minutes').selectOption('40');
  await cardioBlk.getByLabel('Machine').selectOption('rower');
  await cardioBlk.getByText('30 minutes comfortably hard').waitFor();
  await cardioBlk.getByLabel('Type').selectOption('custom');
  await cardioBlk.getByLabel('Rounds').selectOption('6');
  await cardioBlk.getByText('5 minutes easy, then 6 rounds of 30 seconds hard and 1:30 easy, then 5 minutes easy. 22 minutes in all.').waitFor();
  await cardioBlk.scrollIntoViewIfNeeded();
  await shot(page, '14-cardio-editor');
  await cardioBlk.getByLabel('Type').selectOption('tempo');
  await page.getByRole('link', { name: 'Open this day' }).click();
  await page.getByRole('heading', { name: 'Cardio: Tempo · Rower' }).waitFor();

  step = 'a cardio-only day saves to history';
  await page.goto(base + '#/plan');
  await page.getByRole('button', { name: 'New plan' }).click();
  await page.getByRole('dialog', { name: 'New plan' }).getByRole('button', { name: 'Create Endurance Plan' }).click();
  await page.getByRole('heading', { name: 'How hard is each pace?' }).waitFor();
  assert.equal(await page.locator('.pcard').count(), 3);
  await page.getByRole('link', { name: /Day 4: Long Zone 2/ }).last().click();
  await page.getByRole('link', { name: 'Open this day' }).click();
  await page.getByRole('heading', { name: 'Day 4: Long Zone 2' }).waitFor();
  await page.locator('#go').click();
  await page.getByRole('button', { name: 'Mark cardio done' }).click();
  await page.getByRole('button', { name: 'Workout options' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finish & save' }).click();
  await page.getByRole('dialog', { name: 'Finish workout?' }).getByRole('button', { name: 'Finish & save' }).click();
  await page.getByRole('heading', { name: 'Workout complete' }).waitFor();
  await page.locator('.tile', { hasText: 'Finishers' }).getByText('Zone 2').waitFor();
  await page.goto(base + '#/history');
  await page.getByText('6 workouts logged').waitFor();
  await page.getByRole('link', { name: /Long Zone 2/ }).click();
  await page.getByText('Zone 2 cardio (55 min) done').waitFor();

  step = 'delete a plan, keep its workouts';
  await page.goto(base + '#/plan');
  await page.getByRole('button', { name: 'Delete this plan' }).click();
  await page.getByRole('dialog', { name: 'Delete plan?' }).getByRole('button', { name: 'Delete' }).click();
  await page.locator('.pcard').nth(1).waitFor();
  assert.equal(await page.locator('.pcard').count(), 2);
  await page.goto(base + '#/history');
  await page.getByText('6 workouts logged').waitFor();
  await page.context().close();

  // ---- Small phone: nothing spills sideways --------------------------------------
  step = '320px layout';
  const ids = { n: 0 };
  const newId = (prefix) => `${prefix}t${ids.n++}`;
  const end = planFromTemplate('endurance', newId);
  page = await newPage({ width: 320, seed: { version: 2, plans: [mainPlan(), planFromTemplate('hypertrophy', newId), end], activePlanId: end.id } });
  for (const hash of ['#/', '#/plan', `#/plan/${end.days[0].id}`, `#/plan/${end.days[1].id}`]) {
    await page.goto(base + hash);
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll('#view *')].filter((el) => el.getBoundingClientRect().right > w + 0.5 && !el.closest('.rp'));
      return Math.max(document.documentElement.scrollWidth - w, wide.length ? Math.max(...wide.map((el) => el.getBoundingClientRect().right)) - w : 0);
    });
    assert.ok(overflow <= 0, `${hash} (several plans) overflows by ${overflow}px`);
  }
  await shot(page, '15-small-cardio-day', true);
  await page.goto(base + '#/plan');
  await page.getByRole('button', { name: 'New plan' }).click();
  await shot(page, '16-small-new-plan');
  await page.context().close();
  page = await newPage({ width: 320 });
  for (const hash of ['#/day/day4', '#/plan', '#/plan/day2', '#/settings']) {
    await page.goto(base + hash);
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll('#view *')].filter((el) => el.getBoundingClientRect().right > w + 0.5 && !el.closest('.rp'));
      return Math.max(document.documentElement.scrollWidth - w, wide.length ? Math.max(...wide.map((el) => el.getBoundingClientRect().right)) - w : 0);
    });
    assert.ok(overflow <= 0, `${hash} overflows by ${overflow}px`);
  }
  await page.goto(base + '#/day/day4');
  await shot(page, '07-small');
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
