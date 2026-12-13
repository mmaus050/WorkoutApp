// Post-workout summary: time, totals, PRs, and the weights that moved up.

import { h, icon, fmtSetList, fmtReps, fmtWeight, fmtCompact, fmtDuration, fmtDate, fmtNum } from '../dom.js';
import { getState, getExercise } from '../store.js';
import { sessionSummary, sessionPRs } from '../stats.js';
import { CARDIO, MACHINES } from '../data.js';

/** "Zone 2 cardio (45 min, Rower)" for a saved workout's extras. */
export function cardioText(extras) {
  const name = CARDIO[extras.cardio]?.name ?? 'Cardio';
  const bits = [extras.cardioMin ? `${extras.cardioMin} min` : null, MACHINES[extras.machine]?.name].filter(Boolean);
  return `${name} cardio${bits.length ? ` (${bits.join(', ')})` : ''}`;
}

export function prText(pr, unit) {
  const type = getExercise(pr.exerciseId).type;
  switch (pr.kind) {
    case 'weight':
      return type === 'weight'
        ? `Heaviest set: ${fmtWeight(pr.value)} ${unit} (was ${fmtWeight(pr.previous)})`
        : `Most added weight: +${fmtWeight(pr.value)} ${unit} (was +${fmtWeight(pr.previous)})`;
    case 'e1rm': return `Est. 1-rep max: ${fmtNum(pr.value)} ${unit} (was ${fmtNum(pr.previous)})`;
    case 'time': return `Longest: ${pr.value}s (was ${pr.previous}s)`;
    default: return `Most reps: ${pr.value} (was ${pr.previous})`;
  }
}

export function tile(label, value, unit, note) {
  return h('div', { class: 'tile' },
    h('div', { class: 'label', text: label }),
    h('div', { class: 'value' }, value, unit ? h('small', { text: ` ${unit}` }) : null),
    note ? h('div', { class: 'note', text: note }) : null,
  );
}

export function prList(prs, unit) {
  return h('section', { class: 'card stack' },
    h('h3', { text: `New personal records (${prs.length})` }),
    prs.map((pr) =>
      h('div', { class: 'pr-row' },
        h('span', { class: 'pr-badge' }, icon('trophy', 14), 'PR'),
        h('div', { class: 'grow' },
          h('div', { class: 'strong', text: getExercise(pr.exerciseId).name }),
          h('div', { class: 'small muted', text: prText(pr, unit) }),
        ),
      ),
    ),
  );
}

/** "A1 Bench Press — 185 × 5 5 5 4" (or "53 × L 5 5 4 · R 5 4 4" one side at a time) recap of one entry. */
export function entryLine(e, unit) {
  const ex = getExercise(e.exerciseId);
  const sameW = e.sets.every((s) => s.w === e.sets[0].w);
  const sets = sameW && e.sets[0].w && ex.type === 'weight'
    ? `${fmtWeight(e.sets[0].w)} ${unit} × ${fmtReps(e.sets)}`
    : sameW && ex.type === 'bodyweight'
      ? `${e.sets[0].w ? `+${fmtWeight(e.sets[0].w)} ${unit}` : 'BW'} × ${fmtReps(e.sets)}`
      : fmtSetList(e.sets, ex.type, unit);
  return h('div', { class: 'entry' },
    e.slot ? h('span', { class: 'slot', text: e.slot }) : null,
    h('div', { class: 'grow' },
      h('div', { class: 'strong', text: ex.name }),
      h('div', { class: 'small muted tnum', text: sets }),
    ),
  );
}

export function render(id) {
  const { sessions } = getState();
  const s = sessions.find((x) => x.id === id);
  if (!s) return { title: 'Workout', back: '#/', body: h('div', { class: 'empty', text: 'Workout not found.' }) };
  const sum = sessionSummary(s);
  const prs = sessionPRs(s, sessions, (exId) => getExercise(exId).type);

  const body = h('div', { class: 'stack-lg' },
    h('section', { class: 'dband band summary-band', 'data-plate': s.plate ?? 'black' },
      h('p', { text: `${s.dayName} · ${fmtDate(s.startedAt)}` }),
      h('h2', { text: 'Workout complete' }),
      h('div', { class: 'big', text: fmtDuration(sum.durationMs) }),
    ),
    h('div', { class: 'tiles' },
      tile('Sets', fmtNum(sum.sets)),
      tile('Reps', fmtNum(sum.reps)),
      tile('Volume', fmtCompact(sum.volume), s.unit),
      tile('Finishers', [s.extras?.neck ? 'Neck' : null, s.extras?.cardio ? (CARDIO[s.extras.cardio]?.name ?? 'Cardio') : null].filter(Boolean).join(' + ') || '—'),
    ),
    s.progression?.length
      ? h('section', { class: 'card stack' },
          h('h3', { text: 'Moving up next time' }),
          s.progression.map((p) => h('div', { class: 'pr-row' },
            h('span', { class: 'up-badge' }, icon('arrowUp', 14)),
            h('div', { class: 'grow' },
              h('div', { class: 'strong', text: getExercise(p.exerciseId).name }),
              h('div', { class: 'small muted', text: `${fmtWeight(p.from)} → ${fmtWeight(p.to)} ${s.unit}. Every set hit the top of the range.` }),
            ),
          )),
        )
      : null,
    prs.length ? prList(prs, s.unit) : null,
    s.entries.length
      ? h('section', { class: 'card stack' },
          h('h3', { text: 'What you did' }),
          h('div', { class: 'list' }, s.entries.map((e) => entryLine(e, s.unit))),
        )
      : null,
    h('a', { class: 'btn btn-primary btn-lg', href: '#/' }, 'Done'),
    h('a', { class: 'btn btn-ghost', href: '#/progress' }, icon('chart'), 'See your progress'),
  );
  return { title: 'Summary', back: '#/', plate: s.plate, body };
}
