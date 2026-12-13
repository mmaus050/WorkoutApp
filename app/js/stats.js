// Pure calculations over logged workouts. No DOM access, so these run in Node tests too.

const LB_PER_KG = 2.20462;
const DAY_MS = 86400000;

export function convert(weight, from, to) {
  if (weight == null || from === to) return weight;
  return from === 'kg' ? weight * LB_PER_KG : weight / LB_PER_KG;
}

export function round(n, step = 0.1) {
  return Math.round(n / step) * step;
}

/** Parse a rep target such as "8-10", "5" or "45" into {min, max}. */
export function parseReps(reps) {
  const nums = String(reps ?? '').match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return { min: null, max: null };
  return { min: Math.min(...nums), max: Math.max(...nums) };
}

/** Estimated one-rep max (Epley). */
export function e1rm(weight, reps) {
  if (!weight || !reps) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** Sets that were actually completed (checked off) with usable numbers. */
export function doneSets(entry) {
  return (entry?.sets ?? []).filter((s) => s.done && Number(s.r) > 0);
}

/** Keep the side ('L' / 'R') of a set logged one arm or leg at a time. */
const sideOf = (set) => (set.side ? { side: set.side } : {});

/**
 * Per-session history for one exercise, oldest first, with weights converted to `unit`.
 * Each row: { date, sessionId, sets:[{w,r,side?}], topWeight, topSet, bestE1rm, volume, totalReps, maxReps }.
 * A one-sided lift has a set per side, so its volume and reps count both sides.
 */
export function exerciseHistory(sessions, exerciseId, unit) {
  const rows = [];
  for (const s of sessions) {
    const sets = [];
    for (const entry of s.entries) {
      if (entry.exerciseId !== exerciseId) continue;
      for (const set of doneSets(entry)) {
        sets.push({ w: round(convert(Number(set.w) || 0, s.unit, unit)), r: Number(set.r), ...sideOf(set) });
      }
    }
    if (!sets.length) continue;
    let topSet = sets[0];
    let bestE1rm = 0;
    let volume = 0;
    let totalReps = 0;
    let maxReps = 0;
    for (const set of sets) {
      if (set.w > topSet.w || (set.w === topSet.w && set.r > topSet.r)) topSet = set;
      bestE1rm = Math.max(bestE1rm, e1rm(set.w, set.r));
      volume += set.w * set.r;
      totalReps += set.r;
      maxReps = Math.max(maxReps, set.r);
    }
    rows.push({
      date: s.startedAt,
      sessionId: s.id,
      sets,
      topSet,
      topWeight: topSet.w,
      bestE1rm,
      volume,
      totalReps,
      maxReps,
    });
  }
  return rows.sort((a, b) => a.date - b.date);
}

/** Records across an exercise history. */
export function personalRecords(history) {
  const best = (key) =>
    history.reduce((acc, row) => (row[key] > (acc?.value ?? 0) ? { value: row[key], date: row.date } : acc), null);
  return {
    topWeight: best('topWeight'),
    bestE1rm: best('bestE1rm'),
    maxReps: best('maxReps'),
    volume: best('volume'),
  };
}

/** Most recent completed sets for an exercise before `beforeTime`, in that session's own unit. */
export function lastPerformance(sessions, exerciseId, beforeTime = Infinity) {
  let latest = null;
  for (const s of sessions) {
    if (s.startedAt >= beforeTime) continue;
    const entry = s.entries.find((e) => e.exerciseId === exerciseId && doneSets(e).length);
    if (entry && (!latest || s.startedAt > latest.date)) {
      latest = { date: s.startedAt, unit: s.unit, sets: doneSets(entry).map((x) => ({ w: Number(x.w) || 0, r: Number(x.r), ...sideOf(x) })) };
    }
  }
  return latest;
}

/**
 * Progressive-overload suggestion: if every set last time reached the top of the
 * rep range at the same load, suggest adding one weight step.
 */
export function suggestWeight(last, targetReps, step) {
  if (!last?.sets.length) return null;
  const { max } = parseReps(targetReps);
  if (!max) return null;
  const top = Math.max(...last.sets.map((s) => s.w));
  if (!top) return null;
  const working = last.sets.filter((s) => s.w === top);
  const hitAll = working.length >= 2 || last.sets.length === 1;
  if (hitAll && working.every((s) => s.r >= max)) return { weight: round(top + step, 0.01), from: top };
  return null;
}

export function sessionSummary(session) {
  let sets = 0;
  let volume = 0;
  let reps = 0;
  let exercises = 0;
  for (const entry of session.entries) {
    const done = doneSets(entry);
    if (done.length) exercises += 1;
    for (const s of done) {
      sets += 1;
      reps += Number(s.r);
      volume += (Number(s.w) || 0) * Number(s.r);
    }
  }
  const durationMs = session.durationMs ?? Math.max(0, (session.finishedAt ?? Date.now()) - session.startedAt);
  return { sets, volume, reps, exercises, durationMs };
}

/**
 * PRs set in `session` compared with every earlier session.
 * Returns [{exerciseId, kind:'weight'|'e1rm'|'reps', value, previous}].
 */
export function sessionPRs(session, allSessions, typeOf = () => 'weight') {
  const prior = allSessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);
  const prs = [];
  const seen = new Set();
  for (const entry of session.entries) {
    const id = entry.exerciseId;
    if (seen.has(id)) continue;
    seen.add(id);
    const now = exerciseHistory([session], id, session.unit)[0];
    if (!now) continue;
    const before = exerciseHistory(prior, id, session.unit);
    if (!before.length) continue; // first time doing it is not a PR
    const rec = personalRecords(before);
    const type = typeOf(id);
    const prevTop = rec.topWeight?.value ?? 0;
    if (now.topWeight > 0 && now.topWeight > prevTop) {
      prs.push({ exerciseId: id, kind: 'weight', value: now.topWeight, previous: prevTop });
    } else if (type === 'weight') {
      if (now.bestE1rm > (rec.bestE1rm?.value ?? 0) + 0.05) {
        prs.push({ exerciseId: id, kind: 'e1rm', value: now.bestE1rm, previous: rec.bestE1rm.value });
      }
    } else if (now.topWeight === prevTop && now.maxReps > rec.maxReps.value) {
      prs.push({ exerciseId: id, kind: type === 'time' ? 'time' : 'reps', value: now.maxReps, previous: rec.maxReps.value });
    }
  }
  return prs;
}

/** Monday 00:00 local time of the week containing `t`. */
export function weekStart(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

/** Workouts and volume per week for the last `weeks` weeks (oldest first). */
export function weeklyTotals(sessions, weeks = 12, now = Date.now(), unit = 'lb') {
  const start = weekStart(now);
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(start);
    d.setDate(d.getDate() - i * 7);
    buckets.push({ weekStart: d.getTime(), count: 0, volume: 0 });
  }
  for (const s of sessions) {
    const ws = weekStart(s.startedAt);
    const b = buckets.find((x) => x.weekStart === ws);
    if (!b) continue;
    b.count += 1;
    b.volume += convert(sessionSummary(s).volume, s.unit, unit);
  }
  return buckets;
}

/** Consecutive weeks (ending this week or last week) with at least one workout. */
export function weekStreak(sessions, now = Date.now()) {
  const weeks = new Set(sessions.map((s) => weekStart(s.startedAt)));
  let cursor = weekStart(now);
  if (!weeks.has(cursor)) {
    const d = new Date(cursor);
    d.setDate(d.getDate() - 7);
    cursor = d.getTime();
  }
  let streak = 0;
  while (weeks.has(cursor)) {
    streak += 1;
    const d = new Date(cursor);
    d.setDate(d.getDate() - 7);
    cursor = d.getTime();
  }
  return streak;
}

/** The plan day that follows the most recently completed one. */
export function nextDayId(plan, sessions) {
  if (!plan.days.length) return null;
  const latest = [...sessions].sort((a, b) => b.startedAt - a.startedAt).find((s) => plan.days.some((d) => d.id === s.dayId));
  if (!latest) return plan.days[0].id;
  const i = plan.days.findIndex((d) => d.id === latest.dayId);
  return plan.days[(i + 1) % plan.days.length].id;
}

export function daysAgo(t, now = Date.now()) {
  const a = new Date(t);
  const b = new Date(now);
  a.setHours(0, 0, 0, 0);
  b.setHours(0, 0, 0, 0);
  return Math.round((b - a) / DAY_MS);
}

/**
 * Double progression: keep the weight until every set reaches the top of the rep range,
 * then add a step. reps: logged reps per set (null for unlogged, 0 for a missed set).
 * Returns { status: 'incomplete'|'up'|'same', logged, sets }.
 */
export function progressVerdict(reps, sets, targetReps) {
  const { max } = parseReps(targetReps);
  const got = reps.slice(0, sets).filter((r) => r != null);
  if (got.length < sets) return { status: 'incomplete', logged: got.length, sets };
  return { status: got.every((r) => r >= (max ?? 5)) ? 'up' : 'same', logged: got.length, sets };
}
