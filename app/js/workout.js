// Logic for the workout in progress (state.active).

import { getState, update, uid, getExercise } from './store.js';
import { lastPerformance, suggestWeight, parseReps, convert, round } from './stats.js';

export const weightStep = (unit) => (unit === 'kg' ? 2.5 : 5);

/** Last time's sets for an exercise, converted to `unit`. */
export function previousSets(exerciseId, unit, before = Infinity) {
  const last = lastPerformance(getState().sessions, exerciseId, before);
  if (!last) return null;
  return {
    date: last.date,
    sets: last.sets.map((s) => ({ w: round(convert(s.w, last.unit, unit)), r: s.r })),
  };
}

function prefill(exerciseId, target, unit) {
  const prev = previousSets(exerciseId, unit);
  const type = getExercise(exerciseId).type;
  const { min } = parseReps(target.reps);
  const suggestion = type === 'weight' ? suggestWeight(prev, target.reps, weightStep(unit)) : null;
  const sets = [];
  for (let i = 0; i < target.sets; i++) {
    const p = prev?.sets[i] ?? prev?.sets[prev.sets.length - 1];
    let w = p?.w || '';
    let r = p?.r ?? min ?? '';
    if (suggestion && p && p.w === suggestion.from) {
      w = suggestion.weight;
      r = min ?? r;
    }
    sets.push({ w: w === '' ? '' : String(w), r: r === '' ? '' : String(r), done: false });
  }
  return { sets, suggestion };
}

export function buildEntry(item, unit) {
  const target = { sets: Math.max(1, Number(item.sets) || 3), reps: String(item.reps ?? '10'), rest: item.rest == null || item.rest === '' ? getState().settings.defaultRest : Number(item.rest) || 0 };
  const { sets, suggestion } = prefill(item.exerciseId, target, unit);
  return { exerciseId: item.exerciseId, target, sets, note: '', suggestion };
}

export function startWorkout(dayId) {
  const s = getState();
  const unit = s.settings.unit;
  const day = s.plan.days.find((d) => d.id === dayId);
  const active = {
    id: uid(),
    dayId: day?.id ?? null,
    dayName: day ? day.name : 'Custom workout',
    unit,
    startedAt: Date.now(),
    entries: day ? day.exercises.map((item) => buildEntry(item, unit)) : [],
    idx: 0,
    restEndsAt: null,
    restTotal: 0,
  };
  update((st) => {
    st.active = active;
  });
}

const A = () => getState().active;

export function goTo(idx) {
  update(() => {
    const a = A();
    a.idx = Math.max(0, Math.min(idx, a.entries.length - 1));
  });
}

/** Toggle a set's done state. Returns an error message if it can't be completed. */
export function toggleSet(entryIdx, setIdx) {
  const a = A();
  const entry = a.entries[entryIdx];
  const set = entry.sets[setIdx];
  const type = getExercise(entry.exerciseId).type;
  if (!set.done) {
    if (!(Number(set.r) > 0)) return type === 'time' ? 'Enter the seconds first' : 'Enter your reps first';
    if (type === 'weight' && !(Number(set.w) >= 0 && set.w !== '')) return 'Enter the weight first';
  }
  update(() => {
    set.done = !set.done;
    if (set.done) {
      const isLastSetOfWorkout =
        entryIdx === a.entries.length - 1 && entry.sets.every((x) => x.done);
      if (!isLastSetOfWorkout) startRest(entry.target.rest);
    }
  });
  return null;
}

export function startRest(seconds) {
  const a = A();
  if (!a || !seconds) return;
  a.restTotal = seconds;
  a.restEndsAt = Date.now() + seconds * 1000;
}

export function adjustRest(delta) {
  update(() => {
    const a = A();
    if (!a?.restEndsAt) return;
    a.restEndsAt = Math.max(Date.now(), a.restEndsAt + delta * 1000);
    a.restTotal = Math.max(1, a.restTotal + delta);
  });
}

export function clearRest() {
  update(() => {
    const a = A();
    if (a) a.restEndsAt = null;
  });
}

export function addSet(entryIdx) {
  update(() => {
    const entry = A().entries[entryIdx];
    const last = entry.sets[entry.sets.length - 1];
    entry.sets.push({ w: last?.w ?? '', r: last?.r ?? '', done: false });
  });
}

export function removeSet(entryIdx) {
  update(() => {
    const entry = A().entries[entryIdx];
    if (entry.sets.length > 1) entry.sets.pop();
  });
}

export function addExercise(exerciseId) {
  update(() => {
    const a = A();
    const type = getExercise(exerciseId).type;
    a.entries.push(buildEntry({ exerciseId, sets: 3, reps: type === 'time' ? '30' : '10', rest: getState().settings.defaultRest }, a.unit));
    a.idx = a.entries.length - 1;
  });
}

export function swapExercise(entryIdx, exerciseId) {
  update(() => {
    const a = A();
    const old = a.entries[entryIdx];
    const fresh = buildEntry({ exerciseId, sets: old.target.sets, reps: old.target.reps, rest: old.target.rest }, a.unit);
    a.entries[entryIdx] = fresh;
  });
}

export function removeExercise(entryIdx) {
  update(() => {
    const a = A();
    a.entries.splice(entryIdx, 1);
    a.idx = Math.max(0, Math.min(a.idx, a.entries.length - 1));
  });
}

export function moveExercise(entryIdx, dir) {
  update(() => {
    const a = A();
    const j = entryIdx + dir;
    if (j < 0 || j >= a.entries.length) return;
    [a.entries[entryIdx], a.entries[j]] = [a.entries[j], a.entries[entryIdx]];
    if (a.idx === entryIdx) a.idx = j;
    else if (a.idx === j) a.idx = entryIdx;
  });
}

export function pendingSetCount() {
  const a = A();
  if (!a) return 0;
  return a.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
}

export function doneSetCount() {
  const a = A();
  if (!a) return 0;
  return a.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
}

/** Save the active workout to history (completed sets only). Returns the session id. */
export function finishWorkout() {
  const a = A();
  const session = {
    id: a.id,
    dayId: a.dayId,
    dayName: a.dayName,
    unit: a.unit,
    startedAt: a.startedAt,
    finishedAt: Date.now(),
    entries: a.entries
      .map((e) => ({
        exerciseId: e.exerciseId,
        target: e.target,
        note: e.note || '',
        sets: e.sets
          .filter((s) => s.done)
          .map((s) => ({ w: Number(s.w) || 0, r: Number(s.r) || 0, done: true })),
      }))
      .filter((e) => e.sets.length),
  };
  update((st) => {
    st.sessions.push(session);
    st.active = null;
  });
  return session.id;
}

export function discardWorkout() {
  update((st) => {
    st.active = null;
  });
}
