// Ready-made plans and days, and the defaults each training focus uses for new exercises.
// Pure data and builders: ids come from the `newId(prefix)` function passed in.

import { DEFAULT_PLAN } from './data.js';

const clone = (x) => JSON.parse(JSON.stringify(x));

/**
 * What a plan is built for. New exercises get these sets, reps and timing ("every" is the
 * time from one set's start to the next; supersets need longer for two lifts back to back).
 */
export const FOCUS = {
  strength: { name: 'Strength', sets: 3, reps: '3-5', every: 240, ssEvery: 240, cardioMin: 20, blurb: 'Heavy sets of 3–5 with long rest.' },
  hypertrophy: { name: 'Hypertrophy', sets: 3, reps: '8-12', every: 150, ssEvery: 180, cardioMin: 10, blurb: 'Muscle size: sets of 6–15, taken close to failure.' },
  endurance: { name: 'Endurance', sets: 3, reps: '12-15', every: 90, ssEvery: 120, cardioMin: 30, blurb: 'Higher reps, short rest, and more cardio.' },
};

const warmup = (minutes = 5, primer = null) => ({ kind: 'warmup', minutes, primer });
const lift = (items, sets, reps, every) => ({ kind: 'lift', items, sets, reps, every });
const cardio = (type, minutes) => (minutes ? { kind: 'cardio', type, minutes } : { kind: 'cardio', type });

/** A lift block with the focus's defaults. */
export function liftFor(focus, items) {
  const f = FOCUS[focus] ?? FOCUS.strength;
  return lift(items, f.sets, f.reps, items.length > 1 ? f.ssEvery : f.every);
}

// ---- Plans --------------------------------------------------------------------------

export const PLAN_TEMPLATES = {
  hypertrophy: {
    name: 'Hypertrophy Plan',
    focus: 'hypertrophy',
    title: 'Hypertrophy: upper / lower',
    blurb: 'Four days of 6–15 reps, with supersets so each day fits in about 55 minutes. Built for muscle size.',
    days: [
      {
        name: 'Upper A', plate: 'red', weekday: 1, about: 'Chest and back, then shoulders and arms.',
        blocks: [
          warmup(),
          lift(['bench_press'], 4, '6-8', 180),
          lift(['incline_db_press', 'lat_pulldown'], 3, '8-12', 180),
          lift(['db_shoulder_press', 'cs_db_row'], 3, '10-12', 180),
          lift(['cable_fly', 'face_pull'], 3, '12-15', 120),
          lift(['ez_curl', 'overhead_triceps_ext'], 3, '10-12', 120),
          cardio('z2', 10),
        ],
      },
      {
        name: 'Lower A', plate: 'blue', weekday: 2, about: 'Quads first, then hamstrings, calves and abs.',
        blocks: [
          warmup(),
          lift(['back_squat'], 4, '6-8', 180),
          lift(['rdl'], 3, '8-10', 180),
          lift(['leg_press', 'lying_leg_curl'], 3, '10-12', 180),
          lift(['walking_lunge', 'standing_calf_raise'], 3, '10-12', 150),
          lift(['hanging_leg_raise', 'cable_crunch'], 3, '12-15', 120),
          cardio('z2', 10),
        ],
      },
      {
        name: 'Upper B', plate: 'yellow', weekday: 4, about: 'Shoulders and arms first, then chest and back.',
        blocks: [
          warmup(),
          lift(['overhead_press'], 4, '6-8', 180),
          lift(['chin_up', 'dip'], 3, '8-10', 180),
          lift(['db_bench_press', 'seated_cable_row'], 3, '10-12', 180),
          lift(['lateral_raise', 'reverse_fly'], 3, '12-15', 120),
          lift(['hammer_curl', 'skull_crusher'], 3, '10-12', 120),
          cardio('z2', 10),
        ],
      },
      {
        name: 'Lower B', plate: 'green', weekday: 5, about: 'Hamstrings and glutes first, then quads, calves and core.',
        blocks: [
          warmup(),
          lift(['trap_bar_deadlift'], 3, '6-8', 180),
          lift(['bulgarian_split_squat'], 3, '8-10', 180),
          lift(['hip_thrust', 'leg_extension'], 3, '10-12', 180),
          lift(['seated_leg_curl', 'seated_calf_raise'], 3, '10-15', 150),
          lift(['ab_wheel', 'pallof_press'], 3, '10-12', 120),
          cardio('z2', 10),
        ],
      },
    ],
  },

  endurance: {
    name: 'Endurance Plan',
    focus: 'endurance',
    title: 'Endurance: circuits and cardio',
    blurb: 'Two circuit days of 12–20 reps with short rest, one interval day, and a long Zone 2 session.',
    days: [
      {
        name: 'Circuit A', plate: 'red', weekday: 1, about: 'Legs, push and pull circuits, then Zone 2.',
        blocks: [
          warmup(),
          lift(['goblet_squat', 'push_up'], 3, '12-15', 120),
          lift(['db_rdl', 'inverted_row'], 3, '12-15', 120),
          lift(['walking_lunge', 'db_shoulder_press'], 3, '12-15', 120),
          lift(['hanging_leg_raise', 'back_extension'], 3, '12-15', 90),
          cardio('z2', 25),
        ],
      },
      {
        name: 'Intervals', plate: 'blue', weekday: 2, about: 'Threshold intervals, then core.',
        blocks: [
          cardio('threshold'),
          lift(['ab_wheel', 'pallof_press'], 3, '10-12', 90),
        ],
      },
      {
        name: 'Circuit B', plate: 'yellow', weekday: 4, about: 'Swings, presses and rows in circuits, then tempo.',
        blocks: [
          warmup(),
          lift(['kb_swing', 'db_bench_press'], 3, '15-20', 120),
          lift(['step_up', 'db_row'], 3, '12-15', 120),
          lift(['reverse_lunge', 'face_pull'], 3, '12-15', 120),
          cardio('tempo', 25),
        ],
      },
      {
        name: 'Long Zone 2', plate: 'green', weekday: 6, about: 'One long, easy session to build your aerobic base.',
        blocks: [cardio('z2', 55)],
      },
    ],
  },

  strength: {
    name: DEFAULT_PLAN.name,
    focus: 'strength',
    title: DEFAULT_PLAN.name,
    blurb: 'The 4-day timed hour: 3–5 reps, one superset a day, neck work and cardio.',
    days: DEFAULT_PLAN.days,
  },
};

/** A new plan from a template, with fresh ids so it never clashes with plans you have. */
export function planFromTemplate(key, newId) {
  const t = PLAN_TEMPLATES[key];
  return {
    id: newId('p_'),
    name: t.name,
    focus: t.focus,
    template: key,
    minutes: 60,
    weights: {},
    days: t.days.map((d) => ({ ...clone(d), id: newId('d_') })),
  };
}

/** Fresh copies of a template's days (for "reset to template"). */
export function templateDays(key, newId) {
  return PLAN_TEMPLATES[key].days.map((d) => ({ ...clone(d), id: newId('d_') }));
}

// ---- Days ---------------------------------------------------------------------------

export const DAY_TEMPLATES = {
  push: { name: 'Push', about: 'Chest, shoulders and triceps.', groups: [['bench_press'], ['db_shoulder_press'], ['incline_db_press'], ['lateral_raise', 'triceps_pushdown']] },
  pull: { name: 'Pull', about: 'Back and biceps.', groups: [['pull_up'], ['barbell_row'], ['lat_pulldown'], ['face_pull', 'hammer_curl']] },
  legs: { name: 'Legs', about: 'Quads, hamstrings, glutes and calves.', groups: [['back_squat'], ['rdl'], ['leg_press'], ['lying_leg_curl', 'standing_calf_raise']] },
  upper: { name: 'Upper', about: 'Chest, back, shoulders and arms.', groups: [['bench_press', 'barbell_row'], ['db_shoulder_press', 'lat_pulldown'], ['ez_curl', 'triceps_pushdown']] },
  lower: { name: 'Lower', about: 'Squat, hinge, single-leg work and calves.', groups: [['back_squat'], ['rdl'], ['walking_lunge'], ['hip_thrust', 'standing_calf_raise']] },
  full: { name: 'Full body', about: 'Full body.', groups: [['back_squat', 'chin_up'], ['db_bench_press', 'db_row'], ['rdl']] },
  cardio: { name: 'Cardio', about: 'A cardio session.', cardio: true },
  empty: { name: 'New day', about: '', groups: [] },
};

/** A new day from a template, using the plan's focus for sets, reps and timing. */
export function dayFromTemplate(key, focus, newId) {
  const t = DAY_TEMPLATES[key] ?? DAY_TEMPLATES.empty;
  const f = FOCUS[focus] ?? FOCUS.strength;
  const blocks = t.cardio
    ? [cardio('z2', focus === 'endurance' ? 45 : 30)]
    : [warmup(), ...t.groups.map((g) => liftFor(focus, g))];
  if (!t.cardio && t.groups.length && focus === 'endurance') blocks.push(cardio('z2', f.cardioMin));
  return { id: newId('d_'), name: t.name, plate: 'black', weekday: null, about: t.about, blocks };
}
