// Exercise picker sheet: search, filter by muscle, or create a custom exercise.

import { h, clear, icon, openSheet, toast } from '../dom.js';
import { allExercises, addCustomExercise } from '../store.js';
import { MUSCLES } from '../data.js';

const TYPE_LABEL = { weight: 'Weight', bodyweight: 'Bodyweight', time: 'Timed' };

export function pickExercise({ title = 'Add exercise', onPick }) {
  let query = '';
  let muscle = 'All';
  const listEl = h('div', { class: 'list' });
  const search = h('input', {
    class: 'input',
    type: 'search',
    placeholder: 'Search exercises',
    'aria-label': 'Search exercises',
    oninput: (e) => {
      query = e.target.value.trim().toLowerCase();
      drawList();
    },
  });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by muscle' });
  const drawChips = () => {
    clear(chips);
    for (const m of ['All', ...MUSCLES]) {
      chips.append(h('button', { class: 'chip', 'aria-pressed': String(m === muscle), onclick: () => { muscle = m; drawChips(); drawList(); } }, m));
    }
  };

  let close;
  const choose = (id) => {
    close();
    onPick(id);
  };

  function drawList() {
    clear(listEl);
    const items = allExercises().filter(
      (e) => (muscle === 'All' || e.muscle === muscle) && (!query || `${e.name} ${e.muscle} ${e.equipment}`.toLowerCase().includes(query)),
    );
    if (!items.length) listEl.append(h('p', { class: 'muted', style: { padding: '16px 0' }, text: 'No matches. Create it below.' }));
    for (const e of items) {
      listEl.append(
        h('button', { class: 'list-item card-btn', style: { background: 'none', border: 0, padding: '12px 0' }, onclick: () => choose(e.id) },
          h('div', { class: 'grow' },
            h('div', { style: { fontWeight: 650 }, text: e.name }),
            h('div', { class: 'small muted', text: `${e.muscle} · ${e.equipment}` }),
          ),
          e.lr ? h('span', { class: 'pill', title: 'Logged left and right', text: 'L/R' }) : null,
          e.type !== 'weight' ? h('span', { class: 'pill', text: TYPE_LABEL[e.type] }) : null,
          e.custom ? h('span', { class: 'pill pill-accent', text: 'Custom' }) : null,
          icon('plus'),
        ),
      );
    }
  }

  const createForm = customForm((ex) => {
    toast(`Added “${ex.name}”`);
    choose(ex.id);
  });

  drawChips();
  drawList();
  close = openSheet(
    title,
    h('div', { class: 'stack' }, search, chips, listEl, h('div', { class: 'section-title', text: 'Not listed?' }), createForm),
    { full: true },
  );
}

function customForm(onCreate) {
  let type = 'weight';
  const name = h('input', { class: 'input', placeholder: 'e.g. Landmine Press', maxlength: 60 });
  const muscle = h('select', { class: 'input' }, MUSCLES.map((m) => h('option', { value: m, text: m })));
  const equipment = h('input', { class: 'input', placeholder: 'e.g. Barbell', maxlength: 30 });
  const lr = h('input', { type: 'checkbox' });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'How is it measured?' });
  const drawSeg = () => {
    clear(seg);
    for (const [k, label] of Object.entries(TYPE_LABEL)) {
      seg.append(h('button', { type: 'button', 'aria-pressed': String(k === type), onclick: () => { type = k; drawSeg(); } }, label));
    }
  };
  drawSeg();
  return h('div', { class: 'card stack' },
    h('h3', { text: 'Create custom exercise' }),
    h('label', { class: 'field' }, h('span', { text: 'Name' }), name),
    h('div', { class: 'row gap' },
      h('label', { class: 'field' }, h('span', { text: 'Muscle group' }), muscle),
      h('label', { class: 'field' }, h('span', { text: 'Equipment' }), equipment),
    ),
    h('div', { class: 'field' }, h('span', { text: 'Measured as' }), seg),
    h('label', { class: 'toggle' },
      h('div', {}, h('div', { style: { fontWeight: 600 }, text: 'One side at a time' }), h('div', { class: 'small muted', text: 'Single arm or single leg: log the left and right side of each set.' })),
      lr,
    ),
    h('button', {
      class: 'btn btn-primary',
      onclick: () => {
        if (!name.value.trim()) {
          toast('Give the exercise a name');
          name.focus();
          return;
        }
        onCreate(addCustomExercise({ name: name.value, muscle: muscle.value, equipment: equipment.value.trim(), type, lr: lr.checked }));
      },
    }, icon('plus'), 'Create and add'),
  );
}
