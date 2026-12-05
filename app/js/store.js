// App state, persisted to localStorage on this device.

import { DEFAULT_PLAN, EXERCISES } from './data.js';

const KEY = 'workout-app/v1';
export const SCHEMA_VERSION = 1;

const clone = (x) => JSON.parse(JSON.stringify(x));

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
    plan: clone(DEFAULT_PLAN),
    weights: {}, // working weight per exercise, carried from session to session
    customExercises: [],
    sessions: [],
    active: null,
  };
}

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return normalize(JSON.parse(raw));
  } catch (err) {
    console.error('Could not read saved data', err);
    return defaultState();
  }
}

/** Fill in anything missing so older or imported data still works. */
export function normalize(data) {
  const base = defaultState();
  if (!data || typeof data !== 'object') throw new Error('Not a workout backup file');
  return {
    version: SCHEMA_VERSION,
    settings: { ...base.settings, ...(data.settings ?? {}) },
    // Plans from before the timed, block-based format are replaced by the new default.
    plan: data.plan?.days?.every((d) => Array.isArray(d.blocks)) ? data.plan : base.plan,
    weights: data.weights && typeof data.weights === 'object' ? data.weights : {},
    customExercises: Array.isArray(data.customExercises) ? data.customExercises : [],
    sessions: Array.isArray(data.sessions) ? data.sessions.filter((s) => s && Array.isArray(s.entries)) : [],
    active: data.active?.day?.blocks && data.active.log ? data.active : null,
  };
}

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
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Could not save', err);
    alert('Could not save your data — your phone may be out of storage.');
  }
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
