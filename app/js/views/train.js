// Home screen: pick a day from the plan and start it.

import { h, icon, openSheet, confirmDialog, fmtAgo, fmtDuration } from '../dom.js';
import { getState, getExercise } from '../store.js';
import { nextDayId, daysAgo, weekStart } from '../stats.js';
import { startWorkout, doneSetCount } from '../workout.js';

function lastDone(dayId) {
  const sessions = getState().sessions.filter((s) => s.dayId === dayId);
  if (!sessions.length) return null;
  return Math.max(...sessions.map((s) => s.startedAt));
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function targetText(item) {
  const type = getExercise(item.exerciseId).type;
  return `${item.sets} × ${item.reps}${type === 'time' ? 's' : ''}`;
}

export async function begin(dayId) {
  const { active, plan } = getState();
  if (active) {
    const day = plan.days.find((d) => d.id === dayId);
    const ok = await confirmDialog(`“${active.dayName}” is still in progress. Discard it and start ${day ? `“${day.name}”` : 'a new workout'}?`, {
      title: 'Workout in progress',
      ok: 'Discard & start',
      danger: true,
    });
    if (!ok) return;
  }
  startWorkout(dayId);
  location.hash = '#/workout';
}

function preview(day) {
  let close;
  close = openSheet(
    day.name,
    h('div', { class: 'stack' },
      day.focus ? h('div', {}, h('span', { class: 'pill pill-accent', text: day.focus })) : null,
      h('div', { class: 'list' },
        day.exercises.map((item, i) =>
          h('div', { class: 'list-item' },
            h('span', { class: 'status-dot', text: String(i + 1) }),
            h('div', { class: 'grow', text: getExercise(item.exerciseId).name }),
            h('span', { class: 'muted small tnum', text: targetText(item) }),
          ),
        ),
      ),
      h('button', { class: 'btn btn-primary btn-lg', onclick: () => { close(); begin(day.id); } }, icon('play'), `Start ${day.name}`),
      h('a', { class: 'btn btn-ghost', href: `#/plan/${day.id}`, onclick: () => close() }, icon('edit'), 'Edit this day'),
    ),
  );
}

export function render() {
  const { plan, sessions, active } = getState();
  const nextId = nextDayId(plan, sessions);
  const next = plan.days.find((d) => d.id === nextId);
  const thisWeek = sessions.filter((s) => s.startedAt >= weekStart(Date.now())).length;

  const body = h('div', { class: 'stack-lg' });

  if (active) {
    body.append(
      h('a', { class: 'banner', href: '#/workout', style: { color: 'inherit', textDecoration: 'none' } },
        h('div', { class: 'grow' },
          h('strong', { text: `${active.dayName} in progress` }),
          h('div', { class: 'small muted', text: `${fmtDuration(Date.now() - active.startedAt)} · ${plural(doneSetCount(), 'set')} done` }),
        ),
        h('span', { class: 'btn btn-good btn-sm' }, 'Resume'),
      ),
    );
  }

  if (next) {
    const last = lastDone(next.id);
    body.append(
      h('section', { class: 'card hero-next stack' },
        h('div', { class: 'row between' },
          h('span', { class: 'section-title', style: { margin: 0 }, text: 'Up next' }),
          h('span', { class: 'small muted', text: last ? `Last done ${fmtAgo(daysAgo(last))}` : 'Not done yet' }),
        ),
        h('div', {},
          h('h2', { style: { fontSize: '1.5rem' }, text: next.name }),
          next.focus ? h('div', { class: 'muted', text: next.focus }) : null,
        ),
        h('div', { class: 'day-ex', text: next.exercises.map((i) => getExercise(i.exerciseId).name).join(' · ') }),
        h('button', { class: 'btn btn-primary btn-lg btn-block', onclick: () => begin(next.id) }, icon('play'), `Start ${next.name}`),
      ),
    );
  }

  body.append(
    h('div', { class: 'stack' },
      h('div', { class: 'row between' },
        h('h2', { class: 'section-title', text: 'Your plan' }),
        h('span', { class: 'small muted', text: `${thisWeek} workout${thisWeek === 1 ? '' : 's'} this week` }),
      ),
      plan.days.length
        ? plan.days.map((day, i) => {
            const last = lastDone(day.id);
            return h('button', { class: 'card card-btn day-card', onclick: () => preview(day) },
              h('span', { class: 'day-num', text: String(i + 1) }),
              h('div', { class: 'grow' },
                h('div', { class: 'row' },
                  h('strong', { text: day.name }),
                  day.focus ? h('span', { class: 'pill', text: day.focus }) : null,
                ),
                h('div', { class: 'day-ex', text: `${day.exercises.length} exercises · ${last ? fmtAgo(daysAgo(last)) : 'not done yet'}` }),
              ),
              icon('right'),
            );
          })
        : h('div', { class: 'card empty' }, 'Your plan has no days yet. Add some on the Plan tab.'),
      h('button', { class: 'btn btn-ghost', onclick: () => begin(null) }, icon('plus'), 'Start an empty workout'),
    ),
  );

  return { title: 'Train', sub: plan.name, body };
}
