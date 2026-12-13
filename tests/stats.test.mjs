import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  e1rm, parseReps, exerciseHistory, personalRecords, lastPerformance,
  suggestWeight, sessionSummary, sessionPRs, weeklyTotals, weekStreak, nextDayId, convert, progressVerdict,
} from '../app/js/stats.js';
import { EXERCISES, DEFAULT_PLAN } from '../app/js/data.js';
import { fmtReps, fmtSetList } from '../app/js/dom.js';

const DAY = 86400000;
const t0 = new Date(2026, 10, 2, 9).getTime(); // Mon Nov 2 2026, 09:00 local

const sess = (id, start, unit, entries, dayId = 'day1') => ({
  id, dayId, dayName: dayId, unit, startedAt: start, finishedAt: start + 3600000,
  entries: entries.map(([exerciseId, sets]) => ({ exerciseId, sets: sets.map(([w, r]) => ({ w, r, done: true })) })),
});

test('library has the plan exercises plus at least 10 more', () => {
  const ids = new Set(EXERCISES.map((e) => e.id));
  assert.equal(ids.size, EXERCISES.length, 'exercise ids are unique');
  const planIds = new Set(DEFAULT_PLAN.days.flatMap((d) => d.blocks.flatMap((b) => b.items ?? [b.item ?? b.primer].filter(Boolean))));
  for (const id of planIds) assert.ok(ids.has(id), `plan exercise ${id} exists in library`);
  assert.ok(ids.size - planIds.size >= 10, `extra exercises: ${ids.size - planIds.size}`);
});

test('one-arm and one-leg exercises are logged left and right', () => {
  const lr = EXERCISES.filter((e) => e.lr).map((e) => e.id);
  for (const id of ['sl_kb_deadlift', 'bulgarian_split_squat', 'db_row', 'step_up']) assert.ok(lr.includes(id), `${id} is L/R`);
  for (const id of ['bench_press', 'back_squat', 'lateral_raise']) assert.ok(!lr.includes(id), `${id} is not L/R`);
  for (const e of EXERCISES.filter((x) => x.lr)) assert.match(e.per ?? '', /^per /, `${e.id} says per leg / arm / side`);
});

test('sets logged per side keep their side through history', () => {
  const s = sess('a', t0, 'lb', [['sl_kb_deadlift', [[53, 5], [53, 4], [53, 5], [53, 5]]]]);
  s.entries[0].sets.forEach((x, i) => { x.side = i % 2 ? 'R' : 'L'; });
  const [row] = exerciseHistory([s], 'sl_kb_deadlift', 'lb');
  assert.deepEqual(row.sets.map((x) => x.side), ['L', 'R', 'L', 'R']);
  assert.equal(row.volume, 53 * 19, 'volume counts both sides');
  assert.equal(sessionSummary(s).sets, 4);
  const last = lastPerformance([s], 'sl_kb_deadlift');
  assert.deepEqual(last.sets[1], { w: 53, r: 4, side: 'R' });
  assert.equal(fmtReps(last.sets), 'L 5 5 · R 4 5');
  assert.equal(fmtSetList(last.sets, 'weight', 'lb'), 'L 53×5, 53×5 · R 53×4, 53×5');
  assert.equal(fmtReps([{ r: 5 }, { r: null }]), '5 –', 'two-sided lifts have no side labels');
});

test('parseReps handles ranges, singles and junk', () => {
  assert.deepEqual(parseReps('8-10'), { min: 8, max: 10 });
  assert.deepEqual(parseReps('5'), { min: 5, max: 5 });
  assert.deepEqual(parseReps(''), { min: null, max: null });
});

test('e1rm uses Epley and returns the weight for singles', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(Math.round(e1rm(100, 10)), 133);
  assert.equal(e1rm(0, 5), 0);
});

test('exercise history, records and unit conversion', () => {
  const sessions = [
    sess('a', t0, 'lb', [['bench_press', [[135, 8], [145, 6]]]]),
    sess('b', t0 + 3 * DAY, 'kg', [['bench_press', [[70, 5]]]]),
  ];
  const hist = exerciseHistory(sessions, 'bench_press', 'lb');
  assert.equal(hist.length, 2);
  assert.equal(hist[0].topWeight, 145);
  assert.equal(hist[0].volume, 135 * 8 + 145 * 6);
  assert.equal(Math.round(hist[1].topWeight), Math.round(convert(70, 'kg', 'lb')));
  const rec = personalRecords(hist);
  assert.equal(rec.topWeight.value, hist[1].topWeight);
});

test('unchecked or empty sets are ignored', () => {
  const s = sess('a', t0, 'lb', [['bench_press', [[135, 8]]]]);
  s.entries[0].sets.push({ w: 200, r: 5, done: false }, { w: 50, r: 0, done: true });
  assert.equal(sessionSummary(s).sets, 1);
  assert.equal(exerciseHistory([s], 'bench_press', 'lb')[0].topWeight, 135);
});

test('lastPerformance and progressive-overload suggestion', () => {
  const sessions = [
    sess('a', t0, 'lb', [['bench_press', [[135, 5], [135, 5], [135, 4]]]]),
    sess('b', t0 + 2 * DAY, 'lb', [['bench_press', [[135, 5], [135, 5], [135, 5]]]]),
  ];
  const last = lastPerformance(sessions, 'bench_press');
  assert.equal(last.date, t0 + 2 * DAY);
  assert.deepEqual(suggestWeight(last, '5', 5), { weight: 140, from: 135 });
  assert.equal(suggestWeight(lastPerformance(sessions, 'bench_press', t0 + DAY), '5', 5), null);
  assert.equal(suggestWeight(last, '6-8', 5), null);
});

test('session PRs compare against earlier sessions only', () => {
  const sessions = [
    sess('a', t0, 'lb', [['bench_press', [[135, 5]]], ['pull_up', [[0, 8]]]]),
    sess('b', t0 + 2 * DAY, 'lb', [['bench_press', [[140, 5]]], ['pull_up', [[0, 10]]], ['deadlift', [[225, 5]]]]),
  ];
  const types = { bench_press: 'weight', pull_up: 'bodyweight', deadlift: 'weight' };
  const prs = sessionPRs(sessions[1], sessions, (id) => types[id]);
  assert.deepEqual(prs.map((p) => [p.exerciseId, p.kind, p.value]), [['bench_press', 'weight', 140], ['pull_up', 'reps', 10]]);
  // Weighted pull-ups: more added weight is a PR even with fewer reps.
  const weighted = [sess('x', t0, 'lb', [['pull_up', [[10, 5]]]]), sess('y', t0 + DAY, 'lb', [['pull_up', [[15, 4]]]])];
  assert.deepEqual(sessionPRs(weighted[1], weighted, (id) => types[id]).map((p) => [p.kind, p.value]), [['weight', 15]]);
  assert.deepEqual(sessionPRs(sessions[0], sessions, (id) => types[id]), []);
});

test('weekly totals, streaks and next day', () => {
  const sessions = [
    sess('a', t0, 'lb', [['bench_press', [[100, 10]]]], 'day1'),
    sess('b', t0 + 7 * DAY, 'lb', [['bench_press', [[100, 10]]]], 'day2'),
    sess('c', t0 + 8 * DAY, 'lb', [['bench_press', [[100, 10]]]], 'day3'),
  ];
  const now = t0 + 9 * DAY;
  const weeks = weeklyTotals(sessions, 3, now);
  assert.deepEqual(weeks.map((w) => w.count), [0, 1, 2]);
  assert.equal(weeks[2].volume, 2000);
  assert.equal(weekStreak(sessions, now), 2);
  assert.equal(weekStreak(sessions, now + 14 * DAY), 0);
  assert.equal(nextDayId(DEFAULT_PLAN, sessions), 'day4');
  assert.equal(nextDayId(DEFAULT_PLAN, []), 'day1');
});

test('double progression verdict', () => {
  assert.deepEqual(progressVerdict([5, 5, 5, 5], 4, '3-5'), { status: 'up', logged: 4, sets: 4 });
  assert.equal(progressVerdict([5, 5, 4, 5], 4, '3-5').status, 'same');
  assert.equal(progressVerdict([5, null, 5], 3, '3-5').status, 'incomplete');
  assert.equal(progressVerdict([5, 5, 5], 3, '5').status, 'up');
  assert.deepEqual(progressVerdict([5, 5, 5, 0], 4, '3-5'), { status: 'same', logged: 4, sets: 4 }, 'a missed set counts as logged');
});

test('session duration prefers the paused-aware clock time', () => {
  const s = sess('a', t0, 'lb', [['bench_press', [[135, 5]]]]);
  s.durationMs = 3600000;
  s.finishedAt = t0 + 2 * 3600000;
  assert.equal(sessionSummary(s).durationMs, 3600000);
});
