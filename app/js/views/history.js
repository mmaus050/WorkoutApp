// Workout history list and per-workout detail (with editing).

import { h, icon, confirmDialog, toast, fmtDate, fmtDuration, fmtSet, fmtCompact, fmtNum } from '../dom.js';
import { getState, getExercise, update, save } from '../store.js';
import { sessionSummary, sessionPRs } from '../stats.js';
import { tile, prText } from './session.js';

export function render() {
  const sessions = [...getState().sessions].sort((a, b) => b.startedAt - a.startedAt);
  const body = h('div', { class: 'stack' });
  if (!sessions.length) {
    body.append(
      h('div', { class: 'card empty' },
        icon('history', 40),
        h('p', { text: 'No workouts yet. Finished workouts show up here.' }),
      ),
    );
    return { title: 'History', body };
  }

  let month = '';
  for (const s of sessions) {
    const m = new Date(s.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (m !== month) {
      month = m;
      body.append(h('h2', { class: 'section-title', text: m }));
    }
    const sum = sessionSummary(s);
    body.append(
      h('a', { class: 'card card-btn row', href: `#/history/${s.id}`, style: { textDecoration: 'none' } },
        h('div', { class: 'grow' },
          h('div', { class: 'row' }, h('strong', { text: s.dayName }), h('span', { class: 'small muted', text: fmtDate(s.startedAt) })),
          h('div', { class: 'small muted', style: { marginTop: '2px' }, text: `${fmtDuration(sum.durationMs)} · ${sum.sets} sets · ${fmtCompact(sum.volume)} ${s.unit}` }),
          h('div', { class: 'day-ex', text: s.entries.map((e) => getExercise(e.exerciseId).name).join(' · ') }),
        ),
        icon('right'),
      ),
    );
  }
  return { title: 'History', sub: `${sessions.length} workout${sessions.length === 1 ? '' : 's'} logged`, body };
}

let editing = null; // session id being edited

export const detail = {
  render(id) {
    const { sessions } = getState();
    const s = sessions.find((x) => x.id === id);
    if (!s) return { title: 'Workout', back: '#/history', body: h('div', { class: 'empty', text: 'Workout not found.' }) };
    const isEditing = editing === id;
    const sum = sessionSummary(s);
    const prs = sessionPRs(s, sessions, (exId) => getExercise(exId).type);

    const body = h('div', { class: 'stack-lg' },
      h('div', { class: 'tiles' },
        tile('Duration', fmtDuration(sum.durationMs)),
        tile('Sets', fmtNum(sum.sets)),
        tile('Reps', fmtNum(sum.reps)),
        tile('Volume', fmtCompact(sum.volume), s.unit),
      ),
      prs.length
        ? h('section', { class: 'card stack' },
            h('h3', { text: 'Personal records' }),
            prs.map((pr) =>
              h('div', { class: 'pr-row' },
                h('span', { class: 'pr-badge' }, icon('trophy', 14), 'PR'),
                h('div', { class: 'grow' },
                  h('div', { style: { fontWeight: 650 }, text: getExercise(pr.exerciseId).name }),
                  h('div', { class: 'small muted', text: prText(pr, s.unit) }),
                ),
              ),
            ),
          )
        : null,
      ...s.entries.map((e, ei) => entryCard(s, e, ei, isEditing)),
      isEditing
        ? h('button', { class: 'btn btn-primary', onclick: () => { editing = null; update(() => {}); toast('Saved'); } }, icon('check'), 'Done editing')
        : h('button', { class: 'btn', onclick: () => { editing = id; update(() => {}); } }, icon('edit'), 'Edit sets'),
      h('button', {
        class: 'btn btn-ghost danger',
        onclick: async () => {
          if (!(await confirmDialog('This workout will be removed from your history and charts.', { title: 'Delete workout?', ok: 'Delete', danger: true }))) return;
          location.hash = '#/history';
          update((st) => {
            st.sessions = st.sessions.filter((x) => x.id !== id);
          });
          toast('Workout deleted');
        },
      }, icon('trash'), 'Delete workout'),
    );

    return {
      title: s.dayName,
      sub: `${fmtDate(s.startedAt, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}`,
      back: '#/history',
      body,
      cleanup: () => {
        if (location.hash !== `#/history/${id}`) editing = null;
      },
    };
  },
};

function entryCard(s, e, ei, isEditing) {
  const ex = getExercise(e.exerciseId);
  const card = h('section', { class: 'card stack' },
    h('div', {},
      h('h3', { text: ex.name }),
      h('div', { class: 'small muted', text: [ex.muscle, ex.equipment].filter(Boolean).join(' · ') }),
    ),
  );
  if (!isEditing) {
    card.append(h('div', { class: 'hist-sets tnum', text: e.sets.map((x) => fmtSet(x, ex.type, s.unit)).join(' · ') }));
    if (e.note) card.append(h('p', { class: 'small muted', text: `“${e.note}”` }));
    return card;
  }
  const grid = h('div', { class: 'edit-sets' },
    h('span', { class: 'small muted', text: '#' }),
    h('span', { class: 'small muted', text: s.unit.toUpperCase() }),
    h('span', { class: 'small muted', text: ex.type === 'time' ? 'SEC' : 'REPS' }),
    h('span'),
  );
  e.sets.forEach((set, si) => {
    grid.append(
      h('span', { class: 'set-n', text: String(si + 1) }),
      h('input', {
        class: 'set-input', inputmode: 'decimal', value: String(set.w ?? ''), 'aria-label': `Set ${si + 1} weight`,
        oninput: (ev) => { set.w = Number(ev.target.value.replace(',', '.')) || 0; save(); },
      }),
      h('input', {
        class: 'set-input', inputmode: 'numeric', pattern: '[0-9]*', value: String(set.r ?? ''), 'aria-label': `Set ${si + 1} reps`,
        oninput: (ev) => { set.r = Number(ev.target.value.replace(/\D/g, '')) || 0; save(); },
      }),
      h('button', {
        class: 'icon-btn sm', 'aria-label': `Delete set ${si + 1}`,
        onclick: () => update((st) => {
          const sess = st.sessions.find((x) => x.id === s.id);
          sess.entries[ei].sets.splice(si, 1);
          if (!sess.entries[ei].sets.length) sess.entries.splice(ei, 1);
        }),
      }, icon('trash', 18)),
    );
  });
  card.append(grid);
  return card;
}
