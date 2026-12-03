import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schedule, slotLabels, currentEvent, fmtClock } from '../app/js/schedule.js';
import { DEFAULT_PLAN, EXERCISES } from '../app/js/data.js';

const names = new Map(EXERCISES.map((e) => [e.id, e.name]));
const nameOf = (id) => names.get(id);

test('every day is exactly 60 minutes with the planned block times', () => {
  for (const day of DEFAULT_PLAN.days) {
    const s = schedule(day, nameOf);
    assert.equal(s.total, 3600, `${day.name} total`);
    const starts = s.blocks.map((b) => fmtClock(b.cardioStart ?? b.start));
    // warm-up, superset, B, C, neck, cardio
    assert.deepEqual(starts, ['0:00', '5:00', '19:30', '29:00', '38:00', '40:00'], day.name);
    assert.deepEqual(s.blocks[1].sets.map(fmtClock), ['5:00', '9:00', '13:00', '17:00']);
    assert.deepEqual(s.blocks[2].sets.map(fmtClock), ['19:30', '23:30', '27:30']);
    assert.deepEqual(s.blocks[3].sets.map(fmtClock), ['29:00', '33:00', '37:00']);
  }
});

test('every day is full body: an upper push/pull and a lower-body lift', () => {
  const upper = new Set(['Chest', 'Back', 'Shoulders', 'Triceps', 'Biceps']);
  const lower = new Set(['Quads', 'Hamstrings', 'Glutes']);
  const muscle = new Map(EXERCISES.map((e) => [e.id, e.muscle]));
  for (const day of DEFAULT_PLAN.days) {
    const lifts = day.blocks.filter((b) => b.kind === 'lift');
    assert.ok(lifts.length >= 3 && lifts.length <= 5, `${day.name}: 3–5 exercise slots`);
    const ms = lifts.flatMap((b) => b.items.map((id) => muscle.get(id)));
    assert.ok(ms.some((m) => upper.has(m)) && ms.some((m) => lower.has(m)), `${day.name} is full body`);
    for (const b of lifts) {
      assert.ok(b.sets >= 3 && b.sets <= 5, 'sets 3–5');
      assert.equal(b.every, 240, '4:00 per set');
    }
    assert.equal(lifts.filter((b) => b.items.length === 2).length, 1, 'one superset per day');
  }
});

test('requested exercises are in the plan', () => {
  const used = new Set(DEFAULT_PLAN.days.flatMap((d) => d.blocks.flatMap((b) => b.items ?? [])));
  for (const id of ['bench_press', 'incline_db_press', 'lateral_raise', 'back_squat', 'sl_kb_deadlift', 'pull_up', 'dip', 'close_grip_bench', 'jm_press']) {
    assert.ok(used.has(id), id);
  }
});

test('slot labels and the live event lookup', () => {
  const day = DEFAULT_PLAN.days[0];
  const labels = slotLabels(day);
  assert.deepEqual(labels[1].items, ['A1', 'A2']);
  assert.deepEqual(labels[2].items, ['B']);
  assert.equal(labels[0], null);
  const { events } = schedule(day, nameOf);
  assert.match(events[currentEvent(events, 0)].l, /Warm-up/);
  assert.match(events[currentEvent(events, 301)].l, /Round 1 of 4: Bench Press, then Weighted Pull-Up/);
  assert.match(events[currentEvent(events, 1200)].l, /Weighted Dip, set 1 of 3/);
  assert.match(events[currentEvent(events, 3600)].l, /^Done/);
});

test('sprint day cardio has 8 sprints ending at 60:00', () => {
  const { events } = schedule(DEFAULT_PLAN.days[1], nameOf);
  assert.equal(events.filter((e) => /Sprint \d of 8/.test(e.l)).length, 8);
  assert.equal(events.at(-1).t, 3600);
});
