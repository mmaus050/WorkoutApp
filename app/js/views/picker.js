// Exercise picker sheet: search, filter by muscle and equipment, or create a custom exercise.
// With `multi`, tap several exercises and add them in one go (two can go in as a superset).

import { h, clear, icon, openSheet, toast } from '../dom.js';
import { allExercises, addCustomExercise, getExercise } from '../store.js';
import { MUSCLES } from '../data.js';

const TYPE_LABEL = { weight: 'Weight', bodyweight: 'Bodyweight', time: 'Timed' };
const EQUIPMENT = ['All', 'Barbell', 'Dumbbell', 'Kettlebell', 'Cable', 'Machine', 'Bodyweight', 'Other'];
const LISTED = new Set(EQUIPMENT.slice(1, -1));

function chipRow(label, options, get, set) {
  const row = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const draw = () => {
    clear(row);
    for (const o of options) row.append(h('button', { class: 'chip', 'aria-pressed': String(o === get()), onclick: () => { set(o); draw(); } }, o));
  };
  draw();
  return row;
}

/**
 * pickExercise({ title, onPick(id) })                      – choose one
 * pickExercise({ title, multi: true, onPickMany(ids, { superset }) }) – choose several
 */
export function pickExercise({ title = 'Add exercise', onPick, multi = false, onPickMany }) {
  let query = '';
  let muscle = 'All';
  let equipment = 'All';
  const selected = [];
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
  const muscles = chipRow('Filter by muscle', ['All', ...MUSCLES], () => muscle, (m) => { muscle = m; drawList(); });
  const equip = chipRow('Filter by equipment', EQUIPMENT, () => equipment, (q) => { equipment = q; drawList(); });

  let close;
  const choose = (id) => {
    close();
    onPick(id);
  };

  // ---- Several at once ----------------------------------------------------------
  const picked = h('p', { class: 'small muted picked' });
  const addBtn = h('button', { class: 'btn btn-primary', onclick: () => finish(false) });
  const ssBtn = h('button', { class: 'btn', onclick: () => finish(true) }, 'Add as a superset');
  const foot = multi ? h('div', { class: 'pick-foot' }, picked, h('div', { class: 'row wrap' }, addBtn, ssBtn)) : null;
  const drawFoot = () => {
    if (!multi) return;
    const n = selected.length;
    picked.textContent = n ? `Selected: ${selected.map((id) => getExercise(id).name).join(', ')}` : 'Tap exercises to select them.';
    addBtn.textContent = n ? `Add ${n} exercise${n === 1 ? '' : 's'}` : 'Add exercises';
    addBtn.disabled = !n;
    ssBtn.hidden = n !== 2;
  };
  const finish = (superset) => {
    if (!selected.length) return;
    close();
    onPickMany([...selected], { superset });
  };
  const toggle = (id, row) => {
    const i = selected.indexOf(id);
    if (i >= 0) selected.splice(i, 1);
    else selected.push(id);
    if (row) {
      const on = i < 0;
      row.setAttribute('aria-pressed', String(on));
      row.lastChild.replaceWith(icon(on ? 'check' : 'plus'));
    }
    drawFoot();
  };

  function matches(e) {
    if (muscle !== 'All' && e.muscle !== muscle) return false;
    if (equipment === 'Other' ? LISTED.has(e.equipment) : equipment !== 'All' && e.equipment !== equipment) return false;
    return !query || `${e.name} ${e.muscle} ${e.equipment}`.toLowerCase().includes(query);
  }

  function drawList() {
    clear(listEl);
    const items = allExercises().filter(matches);
    if (!items.length) listEl.append(h('p', { class: 'muted', style: { padding: '16px 0' }, text: 'No matches. Create it below.' }));
    for (const e of items) {
      const on = selected.includes(e.id);
      const row = h('button', {
        class: 'list-item card-btn pick', style: { background: 'none', border: 0, padding: '12px 0' },
        'aria-pressed': multi ? String(on) : null,
        onclick: () => (multi ? toggle(e.id, row) : choose(e.id)),
      },
      h('div', { class: 'grow' },
        h('div', { style: { fontWeight: 650 }, text: e.name }),
        h('div', { class: 'small muted', text: `${e.muscle} · ${e.equipment}${e.per ? ` · ${e.per}` : ''}` }),
      ),
      e.lr ? h('span', { class: 'pill', title: 'Logged left and right', text: 'L/R' }) : null,
      e.type !== 'weight' ? h('span', { class: 'pill', text: TYPE_LABEL[e.type] }) : null,
      e.custom ? h('span', { class: 'pill pill-accent', text: 'Custom' }) : null,
      icon(on ? 'check' : 'plus'),
      );
      listEl.append(row);
    }
  }

  const createForm = customForm(multi ? 'Create and select' : 'Create and add', (ex) => {
    if (!multi) {
      toast(`Added “${ex.name}”`);
      choose(ex.id);
      return;
    }
    toast(`Created “${ex.name}”`);
    toggle(ex.id, null);
    drawList();
  });

  drawList();
  drawFoot();
  close = openSheet(
    title,
    h('div', { class: 'stack' }, search, muscles, equip, listEl, h('div', { class: 'section-title', text: 'Not listed?' }), createForm, foot),
    { full: true },
  );
}

function customForm(label, onCreate) {
  let type = 'weight';
  const name = h('input', { class: 'input', placeholder: 'e.g. Landmine Press', maxlength: 60 });
  const muscle = h('select', { class: 'input' }, MUSCLES.map((m) => h('option', { value: m, text: m })));
  const equipment = h('input', { class: 'input', placeholder: 'e.g. Barbell', maxlength: 30 });
  const lr = h('input', { type: 'checkbox' });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'How is it measured?' });
  const drawSeg = () => {
    clear(seg);
    for (const [k, text] of Object.entries(TYPE_LABEL)) {
      seg.append(h('button', { type: 'button', 'aria-pressed': String(k === type), onclick: () => { type = k; drawSeg(); } }, text));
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
        name.value = '';
        equipment.value = '';
        lr.checked = false;
      },
    }, icon('plus'), label),
  );
}
