// The workout in progress (state.active): session clock, working weights, logged reps,
// and the double-progression bump applied when you finish.

import { getState, update, save, uid, getExercise } from './store.js';
import { schedule, slotLabels } from './schedule.js';
import { round, convert, progressVerdict, parseReps, lastPerformance } from './stats.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const A = () => getState().active;
export const nameOf = (id) => getExercise(id).name;

// ---- Working weights (one per exercise, carried between sessions) -----------

export function incFor(exId, unit) {
  return (getExercise(exId).inc ?? [5, 2.5])[unit === 'kg' ? 1 : 0];
}
export const hasWeightBox = (exId) => getExercise(exId).kind !== 'none';
export const needsWeight = (exId) => ['bb', 'db', 'kb'].includes(getExercise(exId).kind);

/** Working weight as a string in `unit` ('' if not set). */
export function workingWeight(exId, unit) {
  const rec = getState().weights[exId] ?? weightFromHistory(exId);
  if (!rec || rec.w === '' || rec.w == null) return '';
  if (rec.unit === unit) return String(rec.w);
  return String(round(convert(Number(rec.w), rec.unit, unit), unit === 'kg' ? 0.5 : 1));
}

/** No working weight saved yet: start from the heaviest set the last time this exercise was logged. */
function weightFromHistory(exId) {
  const last = lastPerformance(getState().sessions, exId);
  const top = last ? Math.max(0, ...last.sets.map((x) => Number(x.w) || 0)) : 0;
  return top > 0 ? { w: String(top), unit: last.unit } : null;
}

export function setWorkingWeight(exId, value, unit) {
  getState().weights[exId] = { w: value, unit };
  save();
}

/** Warm-up ramp from the first lift's working weight. */
export function rampSets(exId, unit) {
  const W = Number(workingWeight(exId, unit)) || 0;
  const bar = unit === 'kg' ? 20 : 45;
  const step = unit === 'kg' ? 2.5 : 5;
  const kind = getExercise(exId).kind;
  const isTrap = exId === 'trap_bar_deadlift';
  return [['Empty bar', 8, 0], ['50%', 5, 0.5], ['70%', 3, 0.7], ['85%', 1, 0.85]].map(([label, reps, pct]) => {
    let weight;
    if (!pct) weight = kind !== 'bb' ? 'light' : isTrap ? 'bar only' : `${bar} ${unit}`;
    else weight = W ? `${Math.max(kind === 'bb' ? bar : 0, Math.round((W * pct) / step) * step)} ${unit}` : '—';
    return { label: !pct && kind !== 'bb' ? 'Light' : label, reps, weight };
  });
}

/** Rep buttons for a target like "3-5" → [3,4,5]; "5" → [3,4,5]; "8-12" → [8..12]. */
export function repChoices(reps) {
  const { min, max } = parseReps(reps);
  if (!max) return [3, 4, 5];
  const lo = Math.max(1, Math.min(min, max - 2));
  const n = max - lo + 1;
  if (n <= 5) return Array.from({ length: n }, (_, i) => lo + i);
  return [lo, Math.round(lo + (max - lo) / 3), Math.round(lo + (2 * (max - lo)) / 3), max];
}

// ---- Session lifecycle -----------------------------------------------------------

export function startSession(dayId, { run = true } = {}) {
  const s = getState();
  const day = s.plan.days.find((d) => d.id === dayId);
  const now = Date.now();
  update((st) => {
    st.active = {
      id: uid(),
      dayId,
      dayName: day.name,
      plate: day.plate,
      unit: s.settings.unit,
      startedAt: now,
      day: clone(day), // snapshot, so plan edits don't disturb a workout in progress
      clock: { acc: 0, start: now, run },
      log: {}, // "block|set|exerciseId" → { r, w }
      done: {}, // block index → true for warm-up / neck / cardio
    };
  });
}

export function sessionSchedule(a = A()) {
  return schedule(a.day, nameOf);
}

/** Session clock in ms (pauses excluded). */
export function clockMs(a = A()) {
  if (!a) return 0;
  return a.clock.acc + (a.clock.run ? Date.now() - a.clock.start : 0);
}

export function toggleClock() {
  update(() => {
    const a = A();
    if (a.clock.run) {
      a.clock.acc += Date.now() - a.clock.start;
      a.clock.run = false;
    } else {
      a.clock.start = Date.now();
      a.clock.run = true;
    }
  });
}

export function restartClock() {
  update(() => {
    A().clock = { acc: 0, start: Date.now(), run: false };
  });
}

export function stopClockAt(ms) {
  update(() => {
    A().clock = { acc: ms, start: Date.now(), run: false };
  });
}

const key = (b, i, exId) => `${b}|${i}|${exId}`;

export function loggedReps(b, i, exId, a = A()) {
  return a?.log[key(b, i, exId)]?.r ?? null;
}

/** Log (or un-log, if tapped again) the reps for one set. Returns an error message or null. */
export function logReps(b, i, exId, r) {
  const a = A();
  const k = key(b, i, exId);
  if (a.log[k]?.r === r) {
    delete a.log[k];
    save();
    return null;
  }
  const w = workingWeight(exId, a.unit);
  if (needsWeight(exId) && w === '') return `Enter your ${nameOf(exId)} weight first`;
  a.log[k] = { r, w: Number(w) || 0 };
  save();
  return null;
}

export function toggleDone(b) {
  const a = A();
  a.done[b] = !a.done[b];
  save();
  return a.done[b];
}

export function swapInSession(b, itemIdx, exId) {
  update(() => {
    const a = A();
    const old = a.day.blocks[b].items[itemIdx];
    a.day.blocks[b].items[itemIdx] = exId;
    for (const k of Object.keys(a.log)) if (k.startsWith(`${b}|`) && k.endsWith(`|${old}`)) delete a.log[k];
  });
}

export function loggedSetCount(a = A()) {
  return a ? Object.keys(a.log).length : 0;
}

/** Per lift (block, item): reps logged per set and the progression verdict. */
export function liftResults(a = A()) {
  const labels = slotLabels(a.day);
  const out = [];
  a.day.blocks.forEach((blk, b) => {
    if (blk.kind !== 'lift') return;
    blk.items.forEach((exId, k) => {
      const reps = Array.from({ length: blk.sets }, (_, i) => loggedReps(b, i, exId, a));
      const weights = Array.from({ length: blk.sets }, (_, i) => a.log[key(b, i, exId)]?.w ?? null);
      out.push({ b, exId, slot: labels[b].items[k], sets: blk.sets, reps, weights, target: blk.reps, verdict: progressVerdict(reps, blk.sets, blk.reps) });
    });
  });
  return out;
}

/** Save to history, bump working weights where earned, and clear the session. Returns the session id. */
export function finishSession() {
  const a = A();
  const { total } = sessionSchedule(a);
  const results = liftResults(a);
  const entries = results
    .map((x) => ({
      exerciseId: x.exId,
      slot: x.slot,
      target: { sets: x.sets, reps: x.target },
      sets: x.reps.map((r, i) => (r ? { w: x.weights[i], r, done: true } : null)).filter(Boolean),
    }))
    .filter((e) => e.sets.length);

  const progression = [];
  for (const x of results) {
    if (x.verdict.status !== 'up') continue;
    const top = Math.max(...x.weights);
    if (!x.weights.every((w) => w === top) || !hasWeightBox(x.exId)) continue;
    progression.push({ exerciseId: x.exId, from: top, to: round(top + incFor(x.exId, a.unit), 0.01) });
  }

  const extras = {};
  a.day.blocks.forEach((blk, b) => {
    if (!a.done[b]) return;
    if (blk.kind === 'neck') extras.neck = blk.item;
    if (blk.kind === 'cardio') extras.cardio = blk.type;
  });

  const now = Date.now();
  const clock = Math.min(clockMs(a), total * 1000);
  const session = {
    id: a.id,
    dayId: a.dayId,
    dayName: a.dayName,
    plate: a.plate,
    unit: a.unit,
    startedAt: a.startedAt,
    finishedAt: now,
    durationMs: clock > 60000 ? clock : now - a.startedAt,
    entries,
    extras,
    progression,
  };
  update((st) => {
    st.sessions.push(session);
    for (const p of progression) st.weights[p.exerciseId] = { w: String(p.to), unit: a.unit };
    st.active = null;
  });
  return session.id;
}

export function discardSession() {
  update((st) => {
    st.active = null;
  });
}
