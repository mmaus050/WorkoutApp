// App state, persisted to localStorage on this device.
//
// Saved format, version 2: any number of plans, one of them active. Each plan keeps its own
// working weights, so switching to a 10-rep plan never overwrites a 5-rep plan's weights.
// Version 1 (one `plan`, with `weights` beside it) is read and upgraded without dropping
// anything: that plan becomes the plan with id 'main', and keeps its day ids, so workouts
// logged before the upgrade stay linked to it. The storage key stays the same.

import { DEFAULT_PLAN, EXERCISES } from './data.js';
import { FOCUS } from './templates.js';

const KEY = 'workout-app/v1';
/** An untouched copy of the saved data from before the multi-plan upgrade. */
export const BEFORE_PLANS_KEY = 'workout-app/v1:before-plans';
/** Saved data the app could not read, kept instead of being overwritten. */
export const UNREADABLE_KEY = 'workout-app/v1:unreadable';
export const SCHEMA_VERSION = 2;
export const MAIN_PLAN_ID = 'main';

const clone = (x) => JSON.parse(JSON.stringify(x));
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const hasStorage = typeof localStorage !== 'undefined';

/** The Strength & Power Plan as first installed (also what version 1 data had by default). */
export function mainPlan() {
  return { ...clone(DEFAULT_PLAN), id: MAIN_PLAN_ID, focus: 'strength', template: 'strength', minutes: 60, weights: {} };
}

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    settings: {
      unit: 'lb',
      defaultRest: 90,
      theme: 'auto',
      keepAwake: true,
      sound: true,
      autoScroll: true,
    },
    plans: [mainPlan()],
    activePlanId: MAIN_PLAN_ID,
    customExercises: [],
    sessions: [],
    active: null,
  };
}

function keepCopy(key, raw) {
  try {
    localStorage.setItem(key, raw);
  } catch {
    /* out of space: nothing more we can do */
  }
}

function load() {
  if (!hasStorage) return defaultState();
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const data = JSON.parse(raw);
    const next = normalize(data);
    if (!(Number(data.version) >= 2) && !localStorage.getItem(BEFORE_PLANS_KEY)) keepCopy(BEFORE_PLANS_KEY, raw);
    return next;
  } catch (err) {
    console.error('Could not read saved data', err);
    if (raw) keepCopy(UNREADABLE_KEY, raw);
    return defaultState();
  }
}

const validPlan = (p) => isObj(p) && Array.isArray(p.days) && p.days.every((d) => isObj(d) && Array.isArray(d.blocks));

function readPlans(data) {
  const planIds = new Set();
  const dayIds = new Set();
  const fresh = (prefix, seen) => {
    let id;
    do id = prefix + uid(); while (seen.has(id));
    return id;
  };
  const fix = (p) => {
    const id = typeof p.id === 'string' && p.id && !planIds.has(p.id) ? p.id : fresh('p_', planIds);
    planIds.add(id);
    const days = p.days.map((d) => {
      const dayId = typeof d.id === 'string' && d.id && !dayIds.has(d.id) ? d.id : fresh('d_', dayIds);
      dayIds.add(dayId);
      return dayId === d.id ? d : { ...d, id: dayId };
    });
    return {
      ...p,
      id,
      name: typeof p.name === 'string' ? p.name : 'Plan',
      focus: FOCUS[p.focus] ? p.focus : 'strength',
      minutes: Number(p.minutes) > 0 ? Number(p.minutes) : 60,
      weights: isObj(p.weights) ? p.weights : {},
      days,
    };
  };
  if (Array.isArray(data.plans)) {
    const plans = data.plans.filter(validPlan).map(fix);
    if (plans.length) return plans;
  }
  // Version 1: a single plan, with the working weights saved beside it. Plans from before
  // the timed, block-based format are replaced by the default (the weights are kept).
  const old = validPlan(data.plan) ? data.plan : clone(DEFAULT_PLAN);
  return [fix({ focus: 'strength', template: 'strength', ...old, id: MAIN_PLAN_ID, weights: isObj(data.weights) ? data.weights : {} })];
}

function readActive(a, plans) {
  if (!(a?.day?.blocks && a.log)) return null;
  if (plans.some((p) => p.id === a.planId)) return a;
  const owner = plans.find((p) => p.days.some((d) => d.id === a.dayId)) ?? plans[0];
  return { ...a, planId: owner.id };
}

/** Fill in anything missing so older or imported data still works. Never drops workouts. */
export function normalize(data) {
  if (!isObj(data)) throw new Error('Not a workout backup file');
  const base = defaultState();
  const plans = readPlans(data);
  return {
    version: SCHEMA_VERSION,
    settings: { ...base.settings, ...(isObj(data.settings) ? data.settings : {}) },
    plans,
    activePlanId: plans.some((p) => p.id === data.activePlanId) ? data.activePlanId : plans[0].id,
    customExercises: Array.isArray(data.customExercises) ? data.customExercises : [],
    sessions: Array.isArray(data.sessions) ? data.sessions.filter((s) => s && Array.isArray(s.entries)) : [],
    active: readActive(data.active, plans),
  };
}

// Read last, once every helper above is defined.
let state = load();
const listeners = new Set();

export function getState() {
  return state;
}

/** Mutate state inside `fn`, then persist and notify. */
export function update(fn) {
  fn(state);
  save();
  listeners.forEach((l) => l(state));
}

/** Persist without notifying (for keystrokes in inputs, so the view isn't rebuilt mid-typing). */
export function save() {
  if (!hasStorage) return;
  const json = JSON.stringify(state);
  try {
    localStorage.setItem(KEY, json);
  } catch (err) {
    // Out of space: the pre-upgrade copy is the one thing we can give back, then try again.
    try {
      if (!localStorage.getItem(BEFORE_PLANS_KEY)) throw err;
      localStorage.removeItem(BEFORE_PLANS_KEY);
      localStorage.setItem(KEY, json);
    } catch (err2) {
      console.error('Could not save', err2);
      alert('Could not save your data — your phone may be out of storage.');
    }
  }
}

/** Copies of older saved data kept on this phone, for Settings to offer as backup files. */
export function keptCopies() {
  if (!hasStorage) return [];
  return [
    [BEFORE_PLANS_KEY, 'Your data from before the plans update'],
    [UNREADABLE_KEY, 'Saved data the app couldn’t read'],
  ].flatMap(([key, label]) => {
    const raw = localStorage.getItem(key);
    return raw ? [{ key, label, raw }] : [];
  });
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function replaceState(next) {
  state = normalize(next);
  save();
  listeners.forEach((l) => l(state));
}

export function resetAll() {
  replaceState(defaultState());
}

// ---- Plans -------------------------------------------------------------------

/** The plan you're training on. */
export function activePlan(s = state) {
  return s.plans.find((p) => p.id === s.activePlanId) ?? s.plans[0];
}

export function planById(id) {
  return state.plans.find((p) => p.id === id) ?? null;
}

/** The plan a workout belongs to. Workouts logged before plans existed belong to 'main'. */
export const sessionPlanId = (session) => session.planId ?? MAIN_PLAN_ID;

export const newId = (prefix) => prefix + uid();

/** "Push", or "Push 2" if a "Push" is already taken. */
export function uniqueName(name, taken) {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  let n = 2;
  while (used.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

/** Add a plan and make it the one you're training on. */
export function addPlan(plan) {
  update((s) => {
    plan.name = uniqueName(plan.name, s.plans.map((p) => p.name));
    s.plans.push(plan);
    s.activePlanId = plan.id;
  });
  return plan;
}

export function switchPlan(id) {
  update((s) => {
    if (s.plans.some((p) => p.id === id)) s.activePlanId = id;
  });
}

/** Remove a plan (never the last one). Logged workouts are kept. */
export function deletePlan(id) {
  update((s) => {
    if (s.plans.length < 2) return;
    s.plans = s.plans.filter((p) => p.id !== id);
    if (!s.plans.some((p) => p.id === s.activePlanId)) s.activePlanId = s.plans[0].id;
  });
}

/** A copy of a plan, with new ids and its working weights, to change without touching the original. */
export function copyOfPlan(plan) {
  const copy = clone(plan);
  copy.id = newId('p_');
  copy.name = `${plan.name} (copy)`;
  copy.days = copy.days.map((d) => ({ ...d, id: newId('d_') }));
  return copy;
}

// ---- Exercise lookup -------------------------------------------------------

let cacheKey = null;
let cacheMap = null;

export function exerciseMap() {
  if (cacheKey !== state.customExercises) {
    cacheMap = new Map();
    for (const e of EXERCISES) cacheMap.set(e.id, e);
    for (const e of state.customExercises) cacheMap.set(e.id, { ...e, custom: true });
    cacheKey = state.customExercises;
  }
  return cacheMap;
}

export function getExercise(id) {
  return exerciseMap().get(id) ?? { id, name: 'Unknown exercise', muscle: '', equipment: '', type: 'weight', kind: 'bb', inc: [5, 2.5], cues: [] };
}

export function allExercises() {
  return [...exerciseMap().values()].sort((a, b) => a.name.localeCompare(b.name));
}

const KIND_OF = { weight: 'bb', bodyweight: 'bw', time: 'none' };

export function addCustomExercise({ name, muscle, equipment, type, lr = false }) {
  const exercise = {
    id: 'c_' + uid(),
    name: name.trim(),
    muscle,
    equipment: equipment || 'Other',
    type,
    kind: KIND_OF[type] ?? 'bb',
    inc: [5, 2.5],
    cues: [],
    ...(lr ? { lr: true, per: 'per side' } : {}), // logged left and right
  };
  update((s) => {
    s.customExercises = [...s.customExercises, exercise];
  });
  return exercise;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Ask the browser not to evict our storage (helps on iOS / Android). */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* not supported */
  }
}
