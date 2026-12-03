// Plan editor: days, and the exercises / sets / reps / rest inside each day.

import { h, icon, confirmDialog, toast, fmtClock } from '../dom.js';
import { getState, getExercise, update, save, uid } from '../store.js';
import { pickExercise } from './picker.js';
import { begin } from './train.js';

export function render() {
  const { plan } = getState();
  const body = h('div', { class: 'stack-lg' },
    h('label', { class: 'field' },
      h('span', { text: 'Plan name' }),
      h('input', { class: 'input', value: plan.name, maxlength: 60, oninput: (e) => { plan.name = e.target.value; save(); } }),
    ),
    h('div', { class: 'stack' },
      h('h2', { class: 'section-title', text: 'Days' }),
      plan.days.map((day, i) =>
        h('div', { class: 'card tight row' },
          h('span', { class: 'day-num', text: String(i + 1) }),
          h('a', { class: 'grow', href: `#/plan/${day.id}`, style: { color: 'inherit', textDecoration: 'none' } },
            h('strong', { text: day.name }),
            h('div', { class: 'small muted', text: `${day.focus ? day.focus + ' · ' : ''}${day.exercises.length} exercises` }),
          ),
          h('div', { class: 'reorder' },
            h('button', { class: 'icon-btn sm', 'aria-label': `Move ${day.name} up`, disabled: i === 0, onclick: () => moveDay(i, -1) }, icon('up', 18)),
            h('button', { class: 'icon-btn sm', 'aria-label': `Move ${day.name} down`, disabled: i === plan.days.length - 1, onclick: () => moveDay(i, 1) }, icon('down', 18)),
          ),
          h('a', { class: 'icon-btn', href: `#/plan/${day.id}`, 'aria-label': `Edit ${day.name}` }, icon('right')),
        ),
      ),
      h('button', {
        class: 'btn',
        onclick: () => {
          const id = 'd_' + uid();
          update((s) => { s.plan.days.push({ id, name: `Day ${s.plan.days.length + 1}`, focus: '', exercises: [] }); });
          location.hash = `#/plan/${id}`;
        },
      }, icon('plus'), 'Add a day'),
    ),
    h('p', { class: 'small muted', text: 'Changes apply the next time you start that day. Workouts already logged are not affected.' }),
  );
  return { title: 'Plan', sub: plan.name, body };
}

function moveDay(i, dir) {
  update((s) => {
    const d = s.plan.days;
    [d[i], d[i + dir]] = [d[i + dir], d[i]];
  });
}

const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

export const day = {
  render(dayId) {
    const { plan, settings } = getState();
    const d = plan.days.find((x) => x.id === dayId);
    if (!d) return { title: 'Day', back: '#/plan', body: h('div', { class: 'empty', text: 'That day no longer exists.' }) };

    const body = h('div', { class: 'stack-lg' },
      h('div', { class: 'row gap' },
        h('label', { class: 'field' }, h('span', { text: 'Name' }),
          h('input', { class: 'input', value: d.name, maxlength: 40, oninput: (e) => { d.name = e.target.value; save(); } })),
        h('label', { class: 'field' }, h('span', { text: 'Focus (optional)' }),
          h('input', { class: 'input', value: d.focus ?? '', maxlength: 40, placeholder: 'e.g. Strength', oninput: (e) => { d.focus = e.target.value; save(); } })),
      ),
      h('section', { class: 'stack' },
        h('h2', { class: 'section-title', text: `Exercises (${d.exercises.length})` }),
        d.exercises.length
          ? h('div', { class: 'card list', style: { paddingTop: '4px', paddingBottom: '4px' } }, d.exercises.map((item, i) => exerciseRow(d, item, i)))
          : h('div', { class: 'card empty', text: 'No exercises yet.' }),
        h('button', {
          class: 'btn',
          onclick: () => pickExercise({
            onPick: (exerciseId) => {
              const type = getExercise(exerciseId).type;
              update(() => d.exercises.push({ exerciseId, sets: 3, reps: type === 'time' ? '30' : '8-12', rest: settings.defaultRest }));
              toast(`Added ${getExercise(exerciseId).name}`);
            },
          }),
        }, icon('plus'), 'Add exercise'),
      ),
      d.exercises.length ? h('button', { class: 'btn btn-primary btn-lg', onclick: () => begin(d.id) }, icon('play'), `Start ${d.name}`) : null,
      h('button', {
        class: 'btn btn-ghost danger',
        onclick: async () => {
          if (!(await confirmDialog(`Remove “${d.name}” from your plan? Logged workouts stay in your history.`, { title: 'Delete day?', ok: 'Delete', danger: true }))) return;
          location.hash = '#/plan';
          update((s) => { s.plan.days = s.plan.days.filter((x) => x.id !== d.id); });
        },
      }, icon('trash'), 'Delete this day'),
    );
    return { title: d.name || 'Day', sub: 'Edit day', back: '#/plan', body };
  },
};

function exerciseRow(d, item, i) {
  const ex = getExercise(item.exerciseId);
  const isTime = ex.type === 'time';
  const num = (label, key, mode) =>
    h('label', { class: 'field' },
      h('span', { text: label }),
      h('input', {
        class: 'input', inputmode: mode, value: String(item[key]),
        oninput: (e) => {
          item[key] = key === 'sets' ? Math.max(1, Math.min(20, Number(e.target.value.replace(/\D/g, '')) || 1)) : e.target.value.replace(/[^\d\-–]/g, '').replace('–', '-');
          save();
        },
      }),
    );
  return h('div', { class: 'plan-ex' },
    h('div', { class: 'grow' },
      h('div', { class: 'row between' },
        h('strong', { text: ex.name }),
        h('div', { class: 'row', style: { gap: '0' } },
          h('button', { class: 'icon-btn sm', 'aria-label': 'Move up', disabled: i === 0, onclick: () => update(() => { [d.exercises[i - 1], d.exercises[i]] = [d.exercises[i], d.exercises[i - 1]]; }) }, icon('up', 18)),
          h('button', { class: 'icon-btn sm', 'aria-label': 'Move down', disabled: i === d.exercises.length - 1, onclick: () => update(() => { [d.exercises[i + 1], d.exercises[i]] = [d.exercises[i], d.exercises[i + 1]]; }) }, icon('down', 18)),
          h('button', { class: 'icon-btn sm', 'aria-label': `Swap ${ex.name}`, onclick: () => pickExercise({ title: 'Swap exercise', onPick: (id) => update(() => { item.exerciseId = id; }) }) }, icon('swap', 18)),
          h('button', { class: 'icon-btn sm', 'aria-label': `Remove ${ex.name}`, onclick: () => update(() => d.exercises.splice(i, 1)) }, icon('trash', 18)),
        ),
      ),
      h('div', { class: 'plan-ex-fields' },
        num('Sets', 'sets', 'numeric'),
        num(isTime ? 'Seconds' : 'Reps', 'reps', 'text'),
        h('label', { class: 'field' },
          h('span', { text: 'Rest' }),
          h('select', { class: 'input', onchange: (e) => { item.rest = Number(e.target.value); save(); } },
            [...new Set([...REST_OPTIONS, Number(item.rest) || 0])].sort((a, b) => a - b).map((s) =>
              h('option', { value: s, selected: s === Number(item.rest), text: s ? fmtClock(s) : 'None' })),
          ),
        ),
      ),
    ),
  );
}
