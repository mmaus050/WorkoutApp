// Progress: overall consistency plus per-exercise strength charts and records.

import { h, clear, icon, fmtNum, fmtCompact, fmtShortDate, fmtDate, fmtSet, fmtWeight } from '../dom.js';
import { getState, getExercise } from '../store.js';
import { exerciseHistory, personalRecords, weeklyTotals, weekStreak, e1rm } from '../stats.js';
import { lineChart, columnChart } from '../chart.js';
import { tile } from './summary.js';

const RANGES = [
  ['1M', 31],
  ['3M', 92],
  ['6M', 183],
  ['1Y', 366],
  ['All', Infinity],
];

function metricsFor(type, unit, hasAdded) {
  if (type === 'weight') {
    return [
      { id: 'e1rm', label: 'Est. 1RM', get: (r) => r.bestE1rm, fmt: (v) => `${fmtNum(v)} ${unit}`,
        sub: (r) => { const best = r.sets.reduce((a, s) => (e1rm(s.w, s.r) > e1rm(a.w, a.r) ? s : a)); return `from ${fmtSet(best, type, unit)}`; },
        help: 'Estimated one-rep max from your best set (Epley formula).' },
      { id: 'top', label: 'Top set', get: (r) => r.topWeight, fmt: (v) => `${fmtWeight(v)} ${unit}`, sub: (r) => fmtSet(r.topSet, type, unit), help: 'Heaviest weight lifted for any reps.' },
      { id: 'volume', label: 'Volume', get: (r) => r.volume, fmt: (v) => `${fmtCompact(v)} ${unit}`, sub: (r) => `${r.sets.length} sets`, help: 'Weight × reps, summed over all sets.' },
    ];
  }
  const word = type === 'time' ? 's' : ' reps';
  return [
    ...(type === 'bodyweight' && hasAdded
      ? [{ id: 'added', label: 'Added weight', get: (r) => r.topWeight, fmt: (v) => `+${fmtWeight(v)} ${unit}`, sub: (r) => fmtSet(r.topSet, type, unit), help: 'Most weight added to bodyweight for any reps (dumbbell between your feet).' }]
      : []),
    { id: 'max', label: type === 'time' ? 'Longest set' : 'Best set', get: (r) => r.maxReps, fmt: (v) => `${fmtNum(v)}${word}`, sub: (r) => `${r.sets.length} sets`, help: type === 'time' ? 'Longest single set.' : 'Most reps in a single set.' },
    { id: 'total', label: type === 'time' ? 'Total time' : 'Total reps', get: (r) => r.totalReps, fmt: (v) => `${fmtNum(v)}${word}`, sub: (r) => `${r.sets.length} sets`, help: 'Summed over all sets in the workout.' },
  ];
}

const view = { metric: {}, range: 'All', weekly: 'count' };

function seg(options, value, onPick, label) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map(([id, text]) => h('button', { 'aria-pressed': String(id === value), onclick: () => onPick(id) }, text)),
  );
}

export function render(paramId) {
  const { sessions, settings } = getState();
  const unit = settings.unit;
  const body = h('div', { class: 'stack-lg' });

  if (!sessions.length) {
    body.append(
      h('div', { class: 'card empty stack' },
        icon('chart', 40),
        h('p', { text: 'Finish your first workout and your progress charts will appear here.' }),
        h('a', { class: 'btn btn-primary', href: '#/' }, 'Start a workout'),
      ),
    );
    return { title: 'Progress', body };
  }

  // Overview tiles
  const now = Date.now();
  const thisWeek = weeklyTotals(sessions, 1, now, unit)[0];
  body.append(
    h('div', { class: 'tiles' },
      tile('Workouts', fmtNum(sessions.length), null, 'all time'),
      tile('This week', fmtNum(thisWeek.count), null, `${fmtCompact(thisWeek.volume)} ${unit} lifted`),
      tile('Week streak', fmtNum(weekStreak(sessions, now)), null, 'weeks in a row'),
      tile('Exercises', fmtNum(new Set(sessions.flatMap((s) => s.entries.map((e) => e.exerciseId))).size), null, 'tracked'),
    ),
  );

  // Weekly chart
  const weeklyCard = h('section', { class: 'card stack' });
  const drawWeekly = () => {
    clear(weeklyCard);
    const weeks = weeklyTotals(sessions, 12, now, unit);
    const isCount = view.weekly === 'count';
    const fmt = isCount ? (v) => `${v} workout${v === 1 ? '' : 's'}` : (v) => `${fmtCompact(v)} ${unit}`;
    weeklyCard.append(
      h('div', { class: 'row between' },
        h('h2', { text: isCount ? 'Workouts per week' : 'Volume per week' }),
      ),
      seg([['count', 'Workouts'], ['volume', 'Volume']], view.weekly, (v) => { view.weekly = v; drawWeekly(); }, 'Weekly metric'),
      columnChart({
        bars: weeks.map((w) => ({ label: fmtShortDate(w.weekStart), value: isCount ? w.count : Math.round(w.volume), tip: `Week of ${fmtShortDate(w.weekStart)}` })),
        format: fmt,
        ariaLabel: `${isCount ? 'Workouts' : 'Volume'} per week, last 12 weeks`,
      }),
      h('details', {},
        h('summary', { class: 'small muted', style: { cursor: 'pointer' }, text: 'Show as table' }),
        h('table', { class: 'data-table' },
          h('thead', {}, h('tr', {}, h('th', { text: 'Week of' }), h('th', { class: 'num', text: 'Workouts' }), h('th', { class: 'num', text: `Volume (${unit})` }))),
          h('tbody', {}, [...weeks].reverse().map((w) => h('tr', {},
            h('td', { text: fmtShortDate(w.weekStart) }),
            h('td', { class: 'num', text: fmtNum(w.count) }),
            h('td', { class: 'num', text: fmtNum(w.volume) }),
          ))),
        ),
      ),
    );
  };
  drawWeekly();
  body.append(weeklyCard);

  // Exercise picker: exercises with data, most recent first
  const lastUsed = new Map();
  for (const s of sessions) for (const e of s.entries) if (e.sets.length) lastUsed.set(e.exerciseId, Math.max(lastUsed.get(e.exerciseId) ?? 0, s.startedAt));
  const ids = [...lastUsed.keys()].sort((a, b) => lastUsed.get(b) - lastUsed.get(a));
  const exId = ids.includes(paramId) ? paramId : ids[0];

  const exSection = h('section', { class: 'card stack' });
  const drawExercise = () => {
    clear(exSection);
    const ex = getExercise(exId);
    const all = exerciseHistory(sessions, exId, unit);
    const metrics = metricsFor(ex.type, unit, all.some((r) => r.topWeight > 0));
    const metric = metrics.find((m) => m.id === view.metric[ex.type]) ?? metrics[0];
    const days = RANGES.find(([k]) => k === view.range)[1];
    const rows = all.filter((r) => now - r.date <= days * 86400000);
    const rec = personalRecords(all);

    exSection.append(
      h('h2', { text: 'Exercise progress' }),
      h('select', {
        class: 'input', 'aria-label': 'Exercise',
        onchange: (e) => { location.hash = `#/progress/${e.target.value}`; },
      }, ids.map((id) => h('option', { value: id, selected: id === exId, text: getExercise(id).name }))),
      seg(metrics.map((m) => [m.id, m.label]), metric.id, (id) => { view.metric[ex.type] = id; drawExercise(); }, 'Metric'),
      seg(RANGES.map(([k]) => [k, k]), view.range, (k) => { view.range = k; drawExercise(); }, 'Time range'),
    );

    if (!rows.length) {
      exSection.append(h('p', { class: 'muted', style: { padding: '24px 0', textAlign: 'center' }, text: 'No sessions in this time range.' }));
    } else {
      const first = metric.get(rows[0]);
      const last = metric.get(rows[rows.length - 1]);
      const change = last - first;
      exSection.append(
        h('div', {},
          h('div', { class: 'row', style: { alignItems: 'baseline' } },
            h('span', { class: 'bignum', text: metric.fmt(last) }),
            rows.length > 1
              ? h('span', { class: 'small strong', style: { color: change > 0 ? 'var(--dink)' : 'var(--mute)' } },
                  change > 0 ? '▲ ' : change < 0 ? '▼ ' : '', `${change >= 0 ? '+' : '−'}${metric.fmt(Math.abs(change))} over ${rows.length} sessions`)
              : null,
          ),
          h('div', { class: 'small muted', text: metric.help }),
        ),
        lineChart({
          points: rows.map((r) => ({ x: r.date, y: metric.get(r), sub: metric.sub(r) })),
          format: metric.fmt,
          ariaLabel: `${ex.name}: ${metric.label} over time`,
        }),
      );
    }

    // Records
    const recTiles = ex.type === 'weight'
      ? [
          tile('Best est. 1RM', fmtNum(rec.bestE1rm?.value ?? 0), unit, rec.bestE1rm ? fmtDate(rec.bestE1rm.date) : ''),
          tile('Heaviest', fmtWeight(rec.topWeight?.value ?? 0), unit, rec.topWeight ? fmtDate(rec.topWeight.date) : ''),
          tile('Best volume', fmtCompact(rec.volume?.value ?? 0), unit, rec.volume ? fmtDate(rec.volume.date) : ''),
          tile('Sessions', fmtNum(all.length), null, `since ${fmtShortDate(all[0].date)}`),
        ]
      : [
          rec.topWeight?.value > 0 && ex.type === 'bodyweight'
            ? tile('Most added', `+${fmtWeight(rec.topWeight.value)}`, unit, fmtDate(rec.topWeight.date))
            : null,
          tile(ex.type === 'time' ? 'Longest set' : 'Most reps', fmtNum(rec.maxReps?.value ?? 0), ex.type === 'time' ? 's' : null, rec.maxReps ? fmtDate(rec.maxReps.date) : ''),
          tile('Sessions', fmtNum(all.length), null, `since ${fmtShortDate(all[0].date)}`),
        ];
    exSection.append(h('h3', { class: 'section-title', text: 'Personal records' }), h('div', { class: 'tiles' }, recTiles.filter(Boolean)));

    // Table view
    const recent = [...all].reverse().slice(0, 30);
    exSection.append(
      h('h3', { class: 'section-title', text: 'Session log' }),
      h('table', { class: 'data-table' },
        h('thead', {}, h('tr', {},
          h('th', { text: 'Date' }),
          h('th', { text: 'Sets' }),
          h('th', { class: 'num', text: metric.label }),
        )),
        h('tbody', {}, recent.map((r) => h('tr', {},
          h('td', { text: fmtShortDate(r.date) }),
          h('td', { class: 'small', text: r.sets.map((x) => fmtSet(x, ex.type, unit)).join(', ') }),
          h('td', { class: 'num', text: metric.fmt(metric.get(r)) }),
        ))),
      ),
    );
  };
  drawExercise();
  body.append(exSection);

  return { title: 'Progress', body };
}
