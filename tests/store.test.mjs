// Upgrading saved data: everything saved by the one-plan version must survive, unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const KEY = 'workout-app/v1';
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const DAY = 86400000;
const t0 = new Date(2026, 10, 2, 9).getTime();

// What the previous version saved: one edited plan, working weights beside it, history,
// a custom exercise, settings, and a workout in progress.
const V1 = {
  version: 1,
  settings: { unit: 'lb', defaultRest: 90, theme: 'dark', keepAwake: false, sound: true, autoScroll: false },
  plan: {
    name: 'My Bench Plan',
    version: 2,
    days: [
      {
        id: 'day1', name: 'Heavy Bench', plate: 'red', weekday: 1, lean: 'chest',
        blocks: [
          { kind: 'warmup', minutes: 5, primer: 'med_ball_pass' },
          { kind: 'lift', items: ['bench_press', 'pull_up'], sets: 4, reps: '3-5', every: 240 },
          { kind: 'lift', items: ['c_abc123'], sets: 3, reps: '8-10', every: 180 },
          { kind: 'cardio', type: 'sprint' },
        ],
      },
      { id: 'd_mine1', name: 'Extra Day', plate: 'black', weekday: null, lean: '', blocks: [{ kind: 'lift', items: ['back_squat'], sets: 5, reps: '5', every: 300 }] },
    ],
  },
  weights: { bench_press: { w: '205', unit: 'lb' }, pull_up: { w: '35', unit: 'lb' }, back_squat: { w: '275', unit: 'lb' } },
  customExercises: [
    { id: 'c_abc123', name: 'Landmine Press', muscle: 'Shoulders', equipment: 'Barbell', type: 'weight', kind: 'bb', inc: [5, 2.5], cues: [] },
    { id: 'c_lr1', name: 'Single-Arm Cable Row', muscle: 'Back', equipment: 'Cable', type: 'weight', kind: 'bb', inc: [5, 2.5], cues: [], lr: true, per: 'per side' },
  ],
  sessions: [
    {
      id: 's1', dayId: 'day1', dayName: 'Heavy Bench', plate: 'red', unit: 'lb', startedAt: t0, finishedAt: t0 + 3600000, durationMs: 3600000,
      entries: [{ exerciseId: 'bench_press', slot: 'A1', target: { sets: 4, reps: '3-5' }, sets: [{ w: 200, r: 5, done: true }, { w: 200, r: 5, done: true }] }],
      extras: { cardio: 'sprint' }, progression: [{ exerciseId: 'bench_press', from: 200, to: 205 }],
    },
    {
      id: 's2', dayId: 'd_gone', dayName: 'A deleted day', plate: 'blue', unit: 'kg', startedAt: t0 + 2 * DAY, finishedAt: t0 + 2 * DAY + 1, durationMs: 1,
      entries: [{ exerciseId: 'c_abc123', slot: 'B', sets: [{ w: 30, r: 8, done: true }] }], extras: {},
    },
    {
      // Logged one leg at a time (left/right tracking): each side is its own set.
      id: 's3', dayId: 'day1', dayName: 'Heavy Bench', plate: 'red', unit: 'lb', startedAt: t0 + 3 * DAY, finishedAt: t0 + 3 * DAY + 60000, durationMs: 60000,
      entries: [{ exerciseId: 'bulgarian_split_squat', slot: 'C', target: { sets: 2, reps: '3-5' }, sets: [
        { w: 50, r: 5, done: true, side: 'L' }, { w: 50, r: 4, done: true, side: 'R' }, { w: 50, r: 5, done: true, side: 'L' }, { w: 50, r: 5, done: true, side: 'R' },
      ] }],
      extras: {},
    },
  ],
  active: {
    id: 'live1', dayId: 'day1', dayName: 'Heavy Bench', plate: 'red', unit: 'lb', startedAt: t0 + 7 * DAY,
    day: { id: 'day1', name: 'Heavy Bench', blocks: [{ kind: 'lift', items: ['bench_press'], sets: 4, reps: '3-5', every: 240 }, { kind: 'lift', items: ['c_lr1'], sets: 3, reps: '8-12', every: 150 }] },
    clock: { acc: 1000, start: t0 + 7 * DAY, run: false }, log: { '0|0|bench_press': { r: 5, w: 205 }, '1|0|c_lr1|L': { r: 10, w: 40 }, '1|0|c_lr1|R': { r: 9, w: 40 } }, wt: {}, done: {},
  },
};
const RAW = JSON.stringify(V1);
mem.set(KEY, RAW);

const store = await import('../app/js/store.js');
const W = await import('../app/js/workout.js');
const { planFromTemplate, PLAN_TEMPLATES, dayFromTemplate, DAY_TEMPLATES, FOCUS } = await import('../app/js/templates.js');
const { EXERCISES, DEFAULT_PLAN, MUSCLES, CARDIO, cardioFor } = await import('../app/js/data.js');
const { schedule } = await import('../app/js/schedule.js');

const loaded = store.getState();

test('the old plan becomes plan "main", with every day and block as it was', () => {
  assert.equal(loaded.version, 2);
  assert.equal(loaded.plans.length, 1);
  const p = loaded.plans[0];
  assert.equal(p.id, store.MAIN_PLAN_ID);
  assert.equal(loaded.activePlanId, 'main');
  assert.equal(p.name, 'My Bench Plan');
  assert.equal(p.focus, 'strength');
  assert.deepEqual(p.days, V1.plan.days, 'days, ids, names and blocks unchanged');
});

test('working weights, history, custom exercises, settings and the live workout are all kept', () => {
  assert.deepEqual(loaded.plans[0].weights, V1.weights);
  assert.deepEqual(loaded.sessions, V1.sessions);
  assert.deepEqual(loaded.customExercises, V1.customExercises);
  assert.deepEqual(loaded.settings, V1.settings);
  assert.deepEqual(loaded.active, { ...V1.active, planId: 'main' });
});

test('an untouched copy of the old data is kept, and the saved data is not rewritten until you change something', () => {
  assert.equal(mem.get(store.BEFORE_PLANS_KEY), RAW);
  assert.equal(mem.get(KEY), RAW);
  assert.deepEqual(store.keptCopies().map((c) => c.raw), [RAW]);
});

test('saving and reading back is lossless', () => {
  store.save();
  const again = store.normalize(JSON.parse(mem.get(KEY)));
  assert.deepEqual(again, JSON.parse(JSON.stringify(loaded)));
  assert.equal(mem.get(store.BEFORE_PLANS_KEY), RAW, 'the old copy is left alone');
});

test('old backups restore the same way, and weird shapes never throw away workouts', () => {
  assert.deepEqual(store.normalize(JSON.parse(RAW)).sessions, V1.sessions);
  // A plan from before the block format: replaced by the default, weights kept.
  const pre = store.normalize({ plan: { days: [{ id: 'x', exercises: [] }] }, weights: V1.weights, sessions: V1.sessions });
  assert.deepEqual(pre.plans[0].days, DEFAULT_PLAN.days);
  assert.deepEqual(pre.plans[0].weights, V1.weights);
  assert.deepEqual(pre.sessions, V1.sessions);
  // Broken plans in a newer file fall back to the old single plan.
  const broken = store.normalize({ plans: [null, { days: 'nope' }], plan: V1.plan, weights: V1.weights, sessions: V1.sessions });
  assert.deepEqual(broken.plans[0].days, V1.plan.days);
  assert.deepEqual(broken.plans[0].weights, V1.weights);
  // Repeated ids get fresh ones, so plans and days never clash.
  const dup = store.normalize({ plans: [V1.plan, V1.plan].map((p) => ({ ...p, id: 'same' })) });
  assert.notEqual(dup.plans[0].id, dup.plans[1].id);
  const dayIds = dup.plans.flatMap((p) => p.days.map((d) => d.id));
  assert.equal(new Set(dayIds).size, dayIds.length);
  assert.throws(() => store.normalize('not json'), /Not a workout backup/);
});

test('left and right sets survive the upgrade, saved and in progress', () => {
  const s3 = loaded.sessions.find((s) => s.id === 's3');
  assert.deepEqual(s3.entries[0].sets.map((x) => x.side), ['L', 'R', 'L', 'R']);
  assert.equal(store.getExercise('c_lr1').lr, true);
  assert.equal(W.loggedReps(1, 0, 'c_lr1', 'L'), 10);
  assert.equal(W.loggedReps(1, 0, 'c_lr1', 'R'), 9);
  const row = W.liftResults().find((x) => x.exId === 'c_lr1');
  assert.deepEqual(row.cells.slice(0, 2).map((c) => [c.side, c.r]), [['L', 10], ['R', 9]]);
});

test('each plan keeps its own working weights', () => {
  store.update((s) => { s.active = null; });
  assert.equal(W.workingWeight('bench_press', 'lb'), '205');
  const hyp = store.addPlan(planFromTemplate('hypertrophy', store.newId));
  assert.equal(store.activePlan().id, hyp.id);
  assert.equal(W.workingWeight('bench_press', 'lb'), '', 'a new plan does not borrow 3–5 rep weights');
  W.setWorkingWeight('bench_press', '155', 'lb');
  store.switchPlan('main');
  assert.equal(W.workingWeight('bench_press', 'lb'), '205', 'the strength weight is untouched');
  store.switchPlan(hyp.id);
  assert.equal(W.workingWeight('bench_press', 'lb'), '155');
});

test('workouts are saved to the plan they were started on', () => {
  const hyp = store.activePlan();
  const day = hyp.days[0];
  W.startSession(day.id, { run: false });
  assert.equal(store.getState().active.planId, hyp.id);
  const b = day.blocks.findIndex((x) => x.kind === 'lift');
  for (let i = 0; i < day.blocks[b].sets; i++) W.logReps(b, i, 'bench_press', 8);
  const cardio = day.blocks.findIndex((x) => x.kind === 'cardio');
  W.toggleDone(cardio);
  const id = W.finishSession();
  const s = store.getState().sessions.find((x) => x.id === id);
  assert.equal(s.planId, hyp.id);
  assert.deepEqual(s.extras, { cardio: 'z2', cardioMin: 10 });
  assert.equal(store.getState().sessions.length, V1.sessions.length + 1, 'older workouts still there');
});

test('copying and deleting plans keeps workouts and never deletes the last plan', () => {
  const before = store.getState().sessions.length;
  const copy = store.addPlan(store.copyOfPlan(store.planById('main')));
  assert.equal(copy.name, 'My Bench Plan (copy)');
  assert.deepEqual(copy.weights, V1.weights);
  const all = store.getState().plans.flatMap((p) => p.days.map((d) => d.id));
  assert.equal(new Set(all).size, all.length, 'day ids are unique across plans');
  for (const p of [...store.getState().plans]) store.deletePlan(p.id);
  assert.equal(store.getState().plans.length, 1);
  assert.equal(store.getState().sessions.length, before);
  assert.equal(store.uniqueName('Push', ['Push', 'Push 2']), 'Push 3');
});

test('library: unique ids, known muscle groups, and plenty to choose from', () => {
  const ids = new Set(EXERCISES.map((e) => e.id));
  assert.equal(ids.size, EXERCISES.length);
  assert.ok(EXERCISES.length >= 150, `${EXERCISES.length} exercises`);
  for (const e of EXERCISES) {
    assert.ok(MUSCLES.includes(e.muscle), `${e.id} muscle`);
    assert.ok(['weight', 'bodyweight', 'time'].includes(e.type), `${e.id} type`);
    assert.ok(['bb', 'db', 'kb', 'bw', 'none'].includes(e.kind), `${e.id} kind`);
  }
});

test('templates only use exercises in the library and fit in an hour', () => {
  const ids = new Set(EXERCISES.map((e) => e.id));
  const nameOf = (id) => id;
  for (const key of Object.keys(PLAN_TEMPLATES)) {
    const plan = planFromTemplate(key, store.newId);
    assert.equal(new Set(plan.days.map((d) => d.id)).size, plan.days.length);
    for (const d of plan.days) {
      for (const id of d.blocks.flatMap((b) => [...(b.items ?? []), b.item, b.primer].filter(Boolean))) assert.ok(ids.has(id), `${key}/${d.name}: ${id}`);
      const { total } = schedule(d, nameOf);
      assert.ok(total <= 3600, `${key}/${d.name} is ${total}s`);
    }
  }
  for (const focus of Object.keys(FOCUS)) {
    for (const key of Object.keys(DAY_TEMPLATES)) {
      const d = dayFromTemplate(key, focus, store.newId);
      for (const id of d.blocks.flatMap((b) => b.items ?? [])) assert.ok(ids.has(id), `${focus}/${key}: ${id}`);
    }
  }
});

test('every cardio type has a positive length, and stretchable ones follow their minutes', () => {
  for (const type of Object.keys(CARDIO)) assert.ok(cardioFor({ type }).total > 0, type);
  assert.equal(cardioFor({ type: 'z2' }).total, 1200, 'Zone 2 is still 20 minutes by default');
  assert.equal(cardioFor({ type: 'z2', minutes: 45 }).total, 2700);
  assert.equal(cardioFor({ type: 'tempo', minutes: 40 }).total, 2400);
  assert.equal(cardioFor({ type: 'nonsense' }).type, 'z2');
  const custom = cardioFor({ type: 'custom', warm: 0, rounds: 4, work: 60, rest: 60, effort: 's', cool: 3 });
  assert.equal(custom.total, 4 * 120 + 180);
  assert.equal(custom.how, '4 rounds of 1 minute all-out and 1 minute easy, then 3 minutes easy.');
});
