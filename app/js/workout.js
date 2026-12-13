// The workout in progress (state.active): session clock, working weights, logged reps,
// and the double-progression bump applied when you finish.

import { getState, update, save, uid, getExercise, activePlan, planById, sessionPlanId } from './store.js';
import { cardioFor } from './data.js';
import { schedule, slotLabels } from './schedule.js';
import { round, convert, progressVerdict, parseReps, lastPerformance } from './stats.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const A = () => getState().active;
export const nameOf = (id) => getExercise(id).name;

// ---- Working weights (one per exercise and plan, carried between sessions) -----

/** The plan weights belong to right now: the workout in progress's, else the active plan. */
function currentPlan() {
  return planById(A()?.planId) ?? activePlan();
}

export function incFor(exId, unit) {
  return (getExercise(exId).inc ?? [5, 2.5])[unit === 'kg' ? 1 : 0];
}
export const hasWeightBox = (exId) => getExercise(exId).kind !== 'none';

/** One arm or leg at a time: each set is logged as a left row and a right row (['L', 'R']), otherwise [null]. */
export const sidesOf = (exId) => (getExercise(exId).lr ? ['L', 'R'] : [null]);
export const SIDE_NAME = { L: 'left', R: 'right' };
export const needsWeight = (exId) => ['bb', 'db', 'kb'].includes(getExercise(exId).kind);

/** Working weight as a string in `unit` ('' if not set). */
export function workingWeight(exId, unit) {
  const plan = currentPlan();
  const rec = plan.weights[exId] ?? weightFromHistory(exId, plan.id);
  if (!rec || rec.w === '' || rec.w == null) return '';
  if (rec.unit === unit) return String(rec.w);
  return String(round(convert(Number(rec.w), rec.unit, unit), unit === 'kg' ? 0.5 : 1));
}

/**
 * No working weight saved yet: start from the heaviest set the last time this exercise was
 * logged on this plan. (Other plans use other rep ranges, so their weights don't carry over.)
 */
function weightFromHistory(exId, planId) {
  const last = lastPerformance(getState().sessions.filter((s) => sessionPlanId(s) === planId), exId);
  const top = last ? Math.max(0, ...last.sets.map((x) => Number(x.w) || 0)) : 0;
  return top > 0 ? { w: String(top), unit: last.unit } : null;
}

export function setWorkingWeight(exId, value, unit) {
  currentPlan().weights[exId] = { w: value, unit };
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

/** Rep buttons for a set: 0 (a missed set) up to well past the target ("3-5" → 0–10, "8-12" → 0–17). */
export function repChoices(reps) {
  const { max } = parseReps(reps);
  const top = Math.max(10, (max || 5) + 5);
  return Array.from({ length: top + 1 }, (_, i) => i);
}

// ---- Session lifecycle -----------------------------------------------------------

export function startSession(dayId, { run = true } = {}) {
  const s = getState();
  const plan = activePlan();
  const day = plan.days.find((d) => d.id === dayId);
  const now = Date.now();
  update((st) => {
    st.active = {
      id: uid(),
      planId: plan.id,
      dayId,
      dayName: day.name,
      plate: day.plate,
      unit: s.settings.unit,
      startedAt: now,
      day: clone(day), // snapshot, so plan edits don't disturb a workout in progress
      clock: { acc: 0, start: now, run },
      log: {}, // "block|set|exerciseId" (+ "|L" / "|R" for one-sided lifts) → { r, w }
      wt: {}, // "block|set|exerciseId" → weight typed for that set, both sides (later sets follow it)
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

const key = (b, i, exId, side = null) => `${b}|${i}|${exId}${side ? `|${side}` : ''}`;

/** Reps logged for one set (and side, for one-sided lifts), or null. */
export function loggedReps(b, i, exId, side = null, a = A()) {
  return a?.log[key(b, i, exId, side)]?.r ?? null;
}

/** Weight planned for one set: the last one you typed for this set or an earlier one, else the working weight. */
function plannedWeight(b, i, exId, a) {
  for (let j = i; j >= 0; j--) {
    const v = a.wt?.[key(b, j, exId)];
    if (v != null) return v;
  }
  return workingWeight(exId, a.unit);
}

/** Weight for one set as a string in the session's unit ('' if none): what was logged, else what's planned. */
export function setWeight(b, i, exId, a = A()) {
  const logged = sidesOf(exId).map((side) => a.log[key(b, i, exId, side)]).find(Boolean);
  if (logged) return logged.w ? String(logged.w) : '';
  return plannedWeight(b, i, exId, a);
}

/**
 * Change the weight for one set (both sides of a one-sided lift). Later sets that you haven't
 * logged or changed follow it; '' goes back to the default.
 */
export function setSetWeight(b, i, exId, value) {
  const a = A();
  const k = key(b, i, exId);
  a.wt ??= {};
  if (value === '') delete a.wt[k];
  else a.wt[k] = value;
  for (const side of sidesOf(exId)) {
    const logged = a.log[key(b, i, exId, side)];
    if (logged) logged.w = Number(plannedWeight(b, i, exId, a)) || 0;
  }
  save();
}

/** Log (or un-log, if tapped again) the reps for one set, or one side of it. Returns an error message or null. */
export function logReps(b, i, exId, r, side = null) {
  const a = A();
  const k = key(b, i, exId, side);
  if (a.log[k]?.r === r) {
    delete a.log[k];
    save();
    return null;
  }
  const w = plannedWeight(b, i, exId, a);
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
    for (const map of [a.log, a.wt ?? {}]) {
      for (const k of Object.keys(map)) {
        const [kb, , kex] = k.split('|');
        if (kb === String(b) && kex === old) delete map[k];
      }
    }
  });
}

export function loggedSetCount(a = A()) {
  return a ? Object.keys(a.log).length : 0;
}

/** Warm-up, neck and cardio blocks marked done. */
export function doneCount(a = A()) {
  return a ? Object.values(a.done ?? {}).filter(Boolean).length : 0;
}

/**
 * Per lift (block, item): what was logged and the progression verdict.
 * cells: one per set, or for a one-sided lift one per side of each set (set 1 L, set 1 R, set 2 L…),
 * each { side, r, w } with null r / w where nothing is logged. reps and weights follow the same order.
 */
export function liftResults(a = A()) {
  const labels = slotLabels(a.day);
  const out = [];
  a.day.blocks.forEach((blk, b) => {
    if (blk.kind !== 'lift') return;
    blk.items.forEach((exId, k) => {
      const sides = sidesOf(exId);
      const cells = [];
      for (let i = 0; i < blk.sets; i++) {
        for (const side of sides) {
          const logged = a.log[key(b, i, exId, side)];
          cells.push({ side, r: logged?.r ?? null, w: logged?.w ?? null });
        }
      }
      const reps = cells.map((c) => c.r);
      out.push({
        b, exId, slot: labels[b].items[k], sets: blk.sets, sided: !!sides[0], cells, reps,
        weights: cells.map((c) => c.w), target: blk.reps, verdict: progressVerdict(reps, reps.length, blk.reps),
      });
    });
  });
  return out;
}

/**
 * The weight increase a lift earned: every set hit the top of the range, all at one weight.
 * Returns { from, to } or null.
 */
export function earnedIncrease(x, unit) {
  if (x.verdict.status !== 'up' || !hasWeightBox(x.exId)) return null;
  const from = x.weights[0];
  if (!x.weights.every((w) => w === from)) return null;
  return { from, to: round(from + incFor(x.exId, unit), 0.01) };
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
      sets: x.cells.filter((c) => c.r != null).map((c) => ({ w: c.w, r: c.r, done: true, ...(c.side ? { side: c.side } : {}) })),
    }))
    .filter((e) => e.sets.length);

  const progression = [];
  for (const x of results) {
    const up = earnedIncrease(x, a.unit);
    if (up) progression.push({ exerciseId: x.exId, ...up });
  }

  const extras = {};
  a.day.blocks.forEach((blk, b) => {
    if (!a.done[b]) return;
    if (blk.kind === 'neck') extras.neck = blk.item;
    if (blk.kind === 'cardio') {
      const c = cardioFor(blk);
      extras.cardio = c.type;
      extras.cardioMin = Math.round(c.total / 60);
      if (c.machine) extras.machine = blk.machine;
    }
  });

  const now = Date.now();
  const clock = Math.min(clockMs(a), total * 1000);
  const session = {
    id: a.id,
    planId: a.planId,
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
    const plan = planById(a.planId);
    if (plan) for (const p of progression) plan.weights[p.exerciseId] = { w: String(p.to), unit: a.unit };
    st.active = null;
  });
  return session.id;
}

export function discardSession() {
  update((st) => {
    st.active = null;
  });
}
