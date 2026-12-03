// The guided workout runner and the post-workout summary.

import { h, clear, icon, openSheet, confirmDialog, toast, fmtClock, fmtSet, fmtShortDate, fmtWeight, fmtCompact, fmtDuration, fmtDate, fmtNum } from '../dom.js';
import { getState, getExercise, save } from '../store.js';
import * as W from '../workout.js';
import { pickExercise } from './picker.js';
import { parseReps, sessionSummary, sessionPRs } from '../stats.js';

let subEl = null;

function subText(a) {
  const n = W.doneSetCount();
  return `${fmtClock((Date.now() - a.startedAt) / 1000)} elapsed · ${n} set${n === 1 ? '' : 's'} done`;
}

export function tick() {
  const a = getState().active;
  if (subEl?.isConnected && a) subEl.textContent = subText(a);
}

const clean = (v) => v.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');

function goTo(idx) {
  W.goTo(idx);
  window.scrollTo(0, 0);
}

export function render() {
  const a = getState().active;
  subEl = h('span', { class: 'tnum', text: subText(a) });
  const total = a.entries.reduce((n, e) => n + e.sets.length, 0);
  const done = W.doneSetCount();

  const body = h('div', { class: 'stack' },
    h('div', { class: 'progress-track', role: 'progressbar', 'aria-label': 'Sets completed', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': done },
      h('div', { class: 'progress-fill', style: { width: `${total ? (done / total) * 100 : 0}%` } }),
    ),
  );

  if (!a.entries.length) {
    body.append(
      h('div', { class: 'card empty stack' },
        icon('dumbbell', 40),
        h('p', { text: 'No exercises yet. Add your first one.' }),
        h('button', { class: 'btn btn-primary', onclick: () => pickExercise({ onPick: (id) => W.addExercise(id) }) }, icon('plus'), 'Add exercise'),
      ),
      h('button', { class: 'btn btn-ghost danger', onclick: discard }, 'Discard workout'),
    );
  } else {
    body.append(exerciseCard(a, a.idx), navRow(a));
  }

  return {
    title: a.dayName,
    sub: subEl,
    actions: [h('button', { class: 'icon-btn', 'aria-label': 'Workout menu', onclick: openMenu }, icon('more', 26))],
    body,
  };
}

function exerciseCard(a, idx) {
  const entry = a.entries[idx];
  const ex = getExercise(entry.exerciseId);
  const prev = W.previousSets(entry.exerciseId, a.unit, a.startedAt);
  const U = a.unit.toUpperCase();
  const isTime = ex.type === 'time';

  const card = h('section', { class: 'card stack', 'aria-label': ex.name });
  card.append(
    h('div', { class: 'row between' },
      h('span', { class: 'small muted', text: `Exercise ${idx + 1} of ${a.entries.length}` }),
      h('button', { class: 'btn btn-ghost btn-sm', onclick: () => pickExercise({ title: 'Swap exercise', onPick: (id) => W.swapExercise(idx, id) }) }, icon('swap', 16), 'Swap'),
    ),
    h('div', {},
      h('h2', { class: 'ex-title', text: ex.name }),
      h('div', { class: 'small muted', text: [ex.muscle, ex.equipment].filter(Boolean).join(' · ') }),
    ),
    h('div', { class: 'target' },
      h('span', { class: 'pill pill-accent', text: `${entry.target.sets} sets` }),
      h('span', { class: 'pill pill-accent', text: `${entry.target.reps} ${isTime ? 'sec' : 'reps'}` }),
      h('span', { class: 'pill', text: `Rest ${fmtClock(entry.target.rest)}` }),
    ),
    h('p', { class: 'last-time' },
      prev
        ? [h('strong', { text: `Last time (${fmtShortDate(prev.date)}): ` }), prev.sets.map((s) => fmtSet(s, ex.type, a.unit)).join(' · ')]
        : 'First time logging this one — pick a weight you can do with good form.',
    ),
  );

  if (entry.suggestion) {
    card.append(
      h('div', { class: 'hint' }, icon('arrowUp', 18),
        `You hit ${parseReps(entry.target.reps).max} reps on every set last time — weight bumped to ${fmtWeight(entry.suggestion.weight)} ${a.unit}.`),
    );
  }

  // Set table
  const grid = h('div', { class: 'sets', role: 'table', 'aria-label': 'Sets' },
    h('div', { style: { display: 'contents' }, role: 'row' },
      h('div', { class: 'hd', role: 'columnheader', text: 'Set' }),
      h('div', { class: 'hd left', role: 'columnheader', text: 'Last' }),
      h('div', { class: 'hd', role: 'columnheader', text: ex.type === 'weight' ? U : `+${U}` }),
      h('div', { class: 'hd', role: 'columnheader', text: isTime ? 'Sec' : 'Reps' }),
      h('div', { class: 'hd', role: 'columnheader' }, h('span', { class: 'sr-only', text: 'Done' }), icon('check', 14)),
    ),
  );
  const wInputs = [];
  const rInputs = [];

  // Typing into one set mirrors the value into later, unchecked sets that matched it.
  const mirror = (field, inputs, i, oldVal, newVal) => {
    entry.sets.forEach((s, j) => {
      if (j > i && !s.done && s[field] === oldVal) {
        s[field] = newVal;
        inputs[j].value = newVal;
      }
    });
  };

  entry.sets.forEach((set, i) => {
    const prevSet = prev?.sets[i];
    let wPrev = set.w;
    let rPrev = set.r;
    const w = h('input', {
      class: 'set-input', type: 'text', inputmode: 'decimal', enterkeyhint: 'next', autocomplete: 'off',
      value: set.w, placeholder: ex.type === 'weight' ? '0' : 'BW', 'aria-label': `Set ${i + 1} weight (${a.unit})`,
      oninput: (e) => {
        const v = clean(e.target.value);
        if (v !== e.target.value) e.target.value = v;
        set.w = v;
        mirror('w', wInputs, i, wPrev, v);
        wPrev = v;
        save();
      },
      onfocus: (e) => e.target.select(),
    });
    const r = h('input', {
      class: 'set-input', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', enterkeyhint: 'done', autocomplete: 'off',
      value: set.r, placeholder: '0', 'aria-label': `Set ${i + 1} ${isTime ? 'seconds' : 'reps'}`,
      oninput: (e) => {
        const v = e.target.value.replace(/\D/g, '');
        if (v !== e.target.value) e.target.value = v;
        set.r = v;
        mirror('r', rInputs, i, rPrev, v);
        rPrev = v;
        save();
      },
      onfocus: (e) => e.target.select(),
      onkeydown: (e) => e.key === 'Enter' && e.target.blur(),
    });
    wInputs.push(w);
    rInputs.push(r);
    grid.append(
      h('div', { style: { display: 'contents' }, role: 'row', class: set.done ? 'set-row-done' : '' },
        h('div', { class: 'set-n', role: 'cell', text: String(i + 1) }),
        h('div', { class: 'set-prev', role: 'cell', text: prevSet ? fmtSet(prevSet, ex.type, a.unit) : '—' }),
        h('div', { role: 'cell' }, w),
        h('div', { role: 'cell' }, r),
        h('div', { role: 'cell' },
          h('button', {
            class: 'set-check',
            'aria-pressed': String(set.done),
            'aria-label': set.done ? `Undo set ${i + 1}` : `Complete set ${i + 1}`,
            onclick: () => {
              const err = W.toggleSet(idx, i);
              if (err) {
                toast(err);
                (err.includes('weight') ? w : r).focus();
              }
            },
          }, icon('check', 22)),
        ),
      ),
    );
  });
  card.append(grid);

  card.append(
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-ghost btn-sm', onclick: () => W.addSet(idx) }, icon('plus', 16), 'Add set'),
      entry.sets.length > 1 ? h('button', { class: 'btn btn-ghost btn-sm danger', onclick: () => W.removeSet(idx) }, icon('minus', 16), 'Remove set') : null,
    ),
    h('details', { open: entry.note ? true : null },
      h('summary', { class: 'small muted', style: { cursor: 'pointer' }, text: 'Notes' }),
      h('textarea', {
        class: 'input', style: { marginTop: '8px' }, placeholder: 'Seat height, grip, how it felt…', value: entry.note,
        oninput: (e) => { entry.note = e.target.value; save(); },
      }),
    ),
  );
  return card;
}

function navRow(a) {
  const idx = a.idx;
  const isLast = idx === a.entries.length - 1;
  const allDone = a.entries[idx].sets.every((s) => s.done);
  const next = a.entries[idx + 1];
  return h('div', { class: 'stack' },
    h('div', { class: 'runner-nav' },
      h('button', { class: 'btn btn-lg', 'aria-label': 'Previous exercise', disabled: idx === 0, onclick: () => goTo(idx - 1) }, icon('left', 24)),
      isLast
        ? h('button', { class: 'btn btn-good btn-lg', onclick: finish }, icon('check'), 'Finish workout')
        : h('button', { class: 'btn btn-lg' + (allDone ? ' btn-primary' : ''), onclick: () => goTo(idx + 1) }, 'Next exercise', icon('right')),
    ),
    next ? h('p', { class: 'up-next', text: `Up next: ${getExercise(next.exerciseId).name}` }) : null,
  );
}

function openMenu() {
  const content = h('div', { class: 'stack' });
  let close;
  const draw = () => {
    const a = getState().active;
    if (!a) return close?.();
    clear(content);
    const list = h('div', { class: 'list' });
    a.entries.forEach((e, i) => {
      const done = e.sets.filter((s) => s.done).length;
      const complete = done === e.sets.length;
      list.append(
        h('div', { class: 'ex-list-item' + (i === a.idx ? ' current' : '') },
          h('span', { class: 'status-dot' + (complete ? ' done' : '') }, complete ? icon('check', 14) : `${done}/${e.sets.length}`),
          h('button', {
            class: 'grow ex-list-name', style: { background: 'none', border: 0, textAlign: 'left', padding: '6px 0', fontWeight: 600, cursor: 'pointer' },
            onclick: () => { close(); goTo(i); },
          }, getExercise(e.exerciseId).name),
          h('button', { class: 'icon-btn sm', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { W.moveExercise(i, -1); draw(); } }, icon('up', 18)),
          h('button', { class: 'icon-btn sm', 'aria-label': 'Move down', disabled: i === a.entries.length - 1, onclick: () => { W.moveExercise(i, 1); draw(); } }, icon('down', 18)),
          h('button', {
            class: 'icon-btn sm', 'aria-label': 'Remove exercise',
            onclick: async () => {
              if (done && !(await confirmDialog(`Remove ${getExercise(e.exerciseId).name} and its ${done} logged set${done === 1 ? '' : 's'}?`, { ok: 'Remove', danger: true }))) return;
              W.removeExercise(i);
              draw();
            },
          }, icon('trash', 18)),
        ),
      );
    });
    content.append(
      h('h3', { class: 'section-title', text: 'Exercises' }),
      list,
      h('button', { class: 'btn', onclick: () => { close(); pickExercise({ onPick: (id) => { W.addExercise(id); window.scrollTo(0, 0); } }); } }, icon('plus'), 'Add exercise'),
      h('button', { class: 'btn btn-good', onclick: () => { close(); finish(); } }, icon('check'), 'Finish workout'),
      h('button', { class: 'btn btn-ghost danger', onclick: () => { close(); discard(); } }, 'Discard workout'),
    );
  };
  draw();
  close = openSheet('Workout', content);
}

async function discard() {
  const ok = await confirmDialog('Everything logged in this workout will be lost.', { title: 'Discard workout?', ok: 'Discard', danger: true });
  if (!ok) return;
  location.hash = '#/';
  W.discardWorkout();
}

async function finish() {
  const done = W.doneSetCount();
  if (!done) {
    const ok = await confirmDialog('You haven’t checked off any sets yet. Discard this workout instead?', { title: 'Nothing logged', ok: 'Discard', danger: true });
    if (ok) {
      location.hash = '#/';
      W.discardWorkout();
    }
    return;
  }
  const pending = W.pendingSetCount();
  const ok = await confirmDialog(
    pending ? `${pending} set${pending === 1 ? '' : 's'} not checked off won’t be saved.` : 'Nice work! This saves the workout to your history.',
    { title: 'Finish workout?', ok: 'Finish & save' },
  );
  if (!ok) return;
  location.hash = `#/summary/${getState().active.id}`;
  W.finishWorkout();
}

// ---- Summary ----------------------------------------------------------------

export function prText(pr, unit) {
  switch (pr.kind) {
    case 'weight': return `Heaviest set: ${fmtWeight(pr.value)} ${unit} (was ${fmtWeight(pr.previous)})`;
    case 'e1rm': return `Est. 1-rep max: ${fmtNum(pr.value)} ${unit} (was ${fmtNum(pr.previous)})`;
    case 'time': return `Longest: ${pr.value}s (was ${pr.previous}s)`;
    default: return `Most reps: ${pr.value} (was ${pr.previous})`;
  }
}

export const summary = {
  render(id) {
    const { sessions } = getState();
    const s = sessions.find((x) => x.id === id);
    if (!s) return { title: 'Workout', back: '#/', body: h('div', { class: 'empty', text: 'Workout not found.' }) };
    const sum = sessionSummary(s);
    const prs = sessionPRs(s, sessions, (exId) => getExercise(exId).type);

    const body = h('div', { class: 'stack-lg' },
      h('div', { class: 'card summary-hero stack' },
        h('div', { style: { color: 'var(--warning)', margin: '0 auto' } }, icon('trophy', 44)),
        h('h2', { text: 'Workout complete' }),
        h('div', { class: 'big', text: fmtDuration(sum.durationMs) }),
        h('div', { class: 'muted', text: `${s.dayName} · ${fmtDate(s.startedAt)}` }),
      ),
      h('div', { class: 'tiles' },
        tile('Sets', fmtNum(sum.sets)),
        tile('Exercises', fmtNum(sum.exercises)),
        tile('Reps', fmtNum(sum.reps)),
        tile('Volume', fmtCompact(sum.volume), s.unit),
      ),
      prs.length
        ? h('section', { class: 'card stack' },
            h('h3', { text: `New personal records (${prs.length})` }),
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
      h('section', { class: 'card stack' },
        h('h3', { text: 'What you did' }),
        h('div', { class: 'list' },
          s.entries.map((e) => {
            const ex = getExercise(e.exerciseId);
            return h('div', { style: { padding: '8px 0' } },
              h('div', { style: { fontWeight: 600 }, text: ex.name }),
              h('div', { class: 'hist-sets tnum', text: e.sets.map((x) => fmtSet(x, ex.type, s.unit)).join(' · ') }),
            );
          }),
        ),
      ),
      h('a', { class: 'btn btn-primary btn-lg', href: '#/' }, 'Done'),
      h('a', { class: 'btn btn-ghost', href: '#/progress' }, icon('chart'), 'See your progress'),
    );
    return { title: 'Summary', back: '#/', body };
  },
};

function tile(label, value, unit, note) {
  return h('div', { class: 'tile' },
    h('div', { class: 'label', text: label }),
    h('div', { class: 'value' }, value, unit ? h('small', { text: ` ${unit}` }) : null),
    note ? h('div', { class: 'note', text: note }) : null,
  );
}
export { tile };
