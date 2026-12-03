// Plan tab: "How the plan works" (rules, progression, deloads) and an editor for each
// day's timed blocks: warm-up, lifts and supersets, neck, cardio.

import { h, icon, confirmDialog, toast } from '../dom.js';
import { getState, getExercise, update, save, uid } from '../store.js';
import { CARDIO, PLATES, WEEKDAYS } from '../data.js';
import { schedule, slotLabels, fmtClock } from '../schedule.js';
import { parseReps } from '../stats.js';
import { pageHeader } from './train.js';
import { pickExercise } from './picker.js';

const nameOf = (id) => getExercise(id).name;
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const STATIONS = {
  'bench_press+pull_up': 'a bench inside a power rack with a pull-up bar',
  'back_squat+chin_up': 'a squat rack with a pull-up bar',
  'close_grip_bench+cs_db_row': 'an incline bench and dumbbells next to the flat bench',
  'trap_bar_deadlift+incline_db_press': 'an incline bench and dumbbells next to the trap bar',
};
const NECK_TEXT = { neck_hold: 'hand-resistance holds', neck_plate: 'a light plate on a bench' };

function joinAnd(list) {
  return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

// ---- Guide ----------------------------------------------------------------------------

export function render() {
  const { plan, settings } = getState();
  const kg = settings.unit === 'kg';
  const days = plan.days;
  const num = (d) => days.indexOf(d) + 1;
  const counts = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

  const scheds = days.map((d) => ({ d, s: schedule(d, nameOf) }));
  const sameHour = scheds.length && scheds.every(({ s }) => s.total === scheds[0].s.total);
  let intro = `${counts[days.length] ?? days.length} full-body day${days.length === 1 ? '' : 's'}`;
  if (sameHour) {
    const { d, s } = scheds[0];
    const warm = d.blocks.find((b) => b.kind === 'warmup');
    const cb = s.blocks[d.blocks.findIndex((b) => b.kind === 'cardio')];
    const warmMin = warm ? warm.minutes ?? 5 : 0;
    const cardioMin = cb ? Math.round((cb.end - cb.cardioStart) / 60) : 0;
    const liftMin = Math.round(s.total / 60) - warmMin - cardioMin;
    intro += `, each exactly ${Math.round(s.total / 60)} minutes: ${[warmMin && `${warmMin} minutes of warm-up`, `${liftMin} of lifting`, cardioMin && `${cardioMin} of cardio`].filter(Boolean).join(', ')}.`;
  } else intro += ', each built to fit the hour.';

  const week = WEEK_ORDER.map((wd) => {
    const d = days.find((x) => x.weekday === wd);
    const sh = WEEKDAYS[wd].slice(0, 3);
    return d
      ? h('a', { class: 'wd', 'data-plate': d.plate, href: `#/day/${d.id}` }, h('b', { text: sh }), h('span', { text: `Day ${num(d)}` }), h('span', { text: d.name }))
      : h('div', { class: 'wd' }, h('b', { text: sh }), h('span', { text: 'Rest' }));
  });

  const inc = kg
    ? [['Bench, close-grip bench, JM press', '+2.5 kg'], ['Weighted pull-ups, chin-ups, dips', '+1–2.5 kg'], ['Squat, RDL, trap-bar deadlift', '+5 kg']]
    : [['Bench, close-grip bench, JM press', '+5 lb'], ['Weighted pull-ups, chin-ups, dips', '+2.5–5 lb'], ['Squat, RDL, trap-bar deadlift', '+10 lb']];
  inc.push(['Dumbbells and kettlebells', 'next size'], ['Lateral raises: stay at 5 reps, go up once all 3 sets are strict', 'next size']);

  const stations = days.map((d) => {
    const ss = d.blocks.find((b) => b.kind === 'lift' && b.items.length > 1);
    if (!ss) return null;
    const txt = STATIONS[ss.items.join('+')] ?? `${nameOf(ss.items[0])} and ${nameOf(ss.items[1])} set up side by side`;
    return h('li', { text: `Day ${num(d)}: ${txt}.` });
  }).filter(Boolean);

  const neckBy = new Map();
  for (const d of days) {
    const n = d.blocks.find((b) => b.kind === 'neck');
    if (!n) continue;
    if (!neckBy.has(n.item)) neckBy.set(n.item, []);
    neckBy.get(n.item).push(num(d));
  }
  const neckLine = [...neckBy].map(([item, ns]) =>
    `${ns.length > 1 ? 'days' : 'day'} ${joinAnd(ns.map(String))} use${ns.length > 1 ? '' : 's'} ${NECK_TEXT[item] ?? nameOf(item).toLowerCase()}`).join('; ');

  const guide = h('section', { class: 'plan band' },
    h('h2', { text: 'How the plan works' }),
    h('p', { class: 'how', style: { marginTop: '8px' }, text: intro }),
    h('div', { class: 'week' }, week),
    h('div', { class: 'cols' },
      h('section', {},
        h('h3', { text: 'One rule runs every session' }),
        h('p', { text: 'Start each set 4:00 after the previous set of that exercise started. In the superset, a round counts as one set: A1, then A2 right after. When an exercise’s last set is done, move straight to the next one.' }),
        h('p', { text: 'Each exercise gets about 3:15 of rest. The two exercises in each superset work different muscle groups, so neither tires out the other. Press Start on a day page and the clock at the bottom beeps when each set is due.' }),
      ),
      h('section', {},
        h('h3', { text: 'Progression: how you get to 225×5' }),
        h('ol', {},
          h('li', { text: 'Start with a weight you can lift for 3 reps on every set, with about 2 reps left in the tank.' }),
          h('li', { text: 'Keep the same weight for every set. Each session, add reps where you can (4,4,3,3 → 5,4,4,4 → 5,5,5,4).' }),
          h('li', { text: 'Once every set hits 5 with clean form, the app adds weight for next session when you finish, and you go back to 3s.' }),
          h('li', { text: 'Never grind to failure. If a rep slows way down, make it your last.' }),
        ),
        h('table', { class: 'inc' }, h('tbody', {}, inc.map(([a, b]) => h('tr', {}, h('td', { text: a }), h('td', { text: b }))))),
      ),
      h('section', {},
        h('h3', { text: 'Deload and check-in' }),
        h('p', { text: 'Every 6th week, keep the same clock and exercises but go about 15% lighter, 3 reps a set. On Day 1 of the next week, after the warm-up, work up to one top set of 5 on bench to see where you are.' }),
        h('p', { text: '225×5 works out to roughly a 255–260 lb max. Early on, expect your working weight to go up about 5 lb every couple of weeks, slower as you get close. From 185×5, that’s 8 jumps, or roughly 4–6 months.' }),
      ),
      stations.length
        ? h('section', {},
            h('h3', { text: 'If the gym is busy' }),
            h('p', { text: 'Set up both superset stations before the first round:' }),
            h('ul', {}, stations),
            h('p', { text: 'Lose a station partway through? Finish the rounds as straight sets of A1 and keep the 4:00 timer going.' }),
          )
        : null,
      h('section', {},
        h('h3', { text: 'Neck, with limited equipment' }),
        h('p', { text: `${neckLine ? `${neckLine[0].toUpperCase()}${neckLine.slice(1)}. ` : ''}A band looped around your head and anchored to a rack is a good swap for either. Shrugs, deadlifts, rows, and pull-ups all build the traps and upper back around the neck too.` }),
      ),
      h('section', {},
        h('h3', { text: 'Notes' }),
        h('ul', {},
          h('li', { text: '“Shoulder raise” is read as the dumbbell lateral raise. If you meant shrugs, they’re on Day 4, and the lateral raise slot could go to curls.' }),
          h('li', { text: 'There are no curls; chin-ups, pull-ups, and rows cover the biceps. Swap curls in for the Day 4 shrugs if you want them.' }),
          h('li', { text: '3–5 reps is ideal for strength and power but builds muscle more slowly per set. If chest and arm size stall after a couple of months, let the B and C exercises go to 6–8 reps.' }),
        ),
        h('p', { class: 'note', text: 'Your weights and reps are saved on this phone only. Save a backup from Settings now and then.' }),
      ),
    ),
  );

  const editor = h('section', { class: 'plan band', style: { paddingTop: '8px' } },
    h('h2', { text: 'Edit the days' }),
    h('p', { class: 'how', style: { marginTop: '8px' }, text: 'Change exercises, sets, reps, timing, weekday or colour. Changes apply the next time you start that day; a workout already in progress keeps its plan.' }),
    h('div', { class: 'days' },
      scheds.map(({ d, s }) =>
        h('a', { class: 'dcard', href: `#/plan/${d.id}`, 'data-plate': d.plate },
          h('b', { text: `Day ${num(d)}: ${d.name}` }),
          h('span', { text: [d.weekday != null ? WEEKDAYS[d.weekday] : 'No set day', `${Math.round(s.total / 60)} min`].join(' · ') }),
          icon('right'),
        ),
      ),
    ),
    h('div', { class: 'row wrap', style: { marginTop: '14px' } },
      h('button', { class: 'btn', onclick: addDay }, icon('plus'), 'Add a day'),
    ),
    h('label', { class: 'field', style: { marginTop: '18px', maxWidth: '420px' } },
      h('span', { text: 'Plan name' }),
      h('input', {
        class: 'input', value: plan.name, maxlength: 60,
        oninput: (e) => { plan.name = e.target.value; save(); },
        onchange: () => update(() => {}),
      }),
    ),
  );

  return { bare: true, title: 'Plan', plate: 'black', body: h('div', { class: 'train' }, pageHeader('plan'), guide, editor) };
}

function addDay() {
  const id = 'd_' + uid();
  update((s) => {
    const used = new Set(s.plan.days.map((d) => d.plate));
    s.plan.days.push({
      id,
      name: `Day ${s.plan.days.length + 1}`,
      plate: PLATES.find((p) => !used.has(p)) ?? 'black',
      weekday: null,
      lean: '',
      blocks: [
        { kind: 'warmup', minutes: 5, primer: 'box_jump' },
        { kind: 'lift', items: ['bench_press', 'pull_up'], sets: 4, reps: '3-5', every: 240 },
        { kind: 'lift', items: ['back_squat'], sets: 3, reps: '3-5', every: 240 },
        { kind: 'cardio', type: 'z2' },
      ],
    });
  });
  location.hash = `#/plan/${id}`;
}

// ---- Day editor -----------------------------------------------------------------------

const EVERY = [150, 180, 210, 240, 270, 300, 330, 360];

function select(label, value, options, onChange) {
  return h('label', { class: 'field' },
    h('span', { text: label }),
    h('select', { class: 'input', onchange: (e) => onChange(e.target.value) },
      options.map(([v, t]) => h('option', { value: String(v), selected: String(v) === String(value), text: t }))),
  );
}

export const day = {
  render(dayId) {
    const { plan, active } = getState();
    const d = plan.days.find((x) => x.id === dayId);
    if (!d) return { title: 'Day', back: '#/plan', body: h('div', { class: 'empty', text: 'That day no longer exists.' }) };
    const n = plan.days.indexOf(d) + 1;
    const sched = schedule(d, nameOf);
    const labels = slotLabels(d);
    const edit = (fn) => update(() => fn(d));

    const over = sched.total - 3600;
    const timecheck = h('div', { class: 'timecheck' + (over > 0 ? ' over' : '') },
      h('b', { text: fmtClock(sched.total) }),
      h('span', { text: over === 0 ? 'Fits the hour exactly.' : over < 0 ? `${fmtClock(-over)} to spare in the hour.` : `${fmtClock(over)} over the hour. Drop a set or shorten the rest.` }),
    );

    const about = h('section', { class: 'card stack' },
      h('label', { class: 'field' },
        h('span', { text: 'Name' }),
        h('input', { class: 'input', value: d.name, maxlength: 40, oninput: (e) => { d.name = e.target.value; save(); }, onchange: () => update(() => {}) }),
      ),
      h('label', { class: 'field' },
        h('span', { text: 'Full body, leaning on…' }),
        h('input', { class: 'input', value: d.lean ?? '', maxlength: 60, placeholder: 'e.g. chest and triceps', oninput: (e) => { d.lean = e.target.value; save(); } }),
      ),
      select('Weekday', d.weekday ?? '', [['', 'No set day'], ...WEEK_ORDER.map((w) => [w, WEEKDAYS[w]])], (v) => edit((x) => { x.weekday = v === '' ? null : Number(v); })),
      h('div', { class: 'field' },
        h('span', { text: 'Colour' }),
        h('div', { class: 'plates', role: 'group', 'aria-label': 'Colour' },
          PLATES.map((p) => h('button', { type: 'button', 'data-plate': p, 'aria-label': p, 'aria-pressed': String(d.plate === p), onclick: () => edit((x) => { x.plate = p; }) }))),
      ),
    );

    const blocks = d.blocks.map((blk, b) => blockCard(d, blk, b, sched.blocks[b], labels[b], edit));

    const has = (k) => d.blocks.some((x) => x.kind === k);
    const insertAt = (k) => {
      // Lifts go before neck and cardio; warm-up goes first; neck before cardio.
      const idx = (kind) => d.blocks.findIndex((x) => x.kind === kind);
      if (k === 'warmup') return 0;
      if (k === 'lift') { const i = [idx('neck'), idx('cardio')].filter((x) => x >= 0); return i.length ? Math.min(...i) : d.blocks.length; }
      if (k === 'neck') { const i = idx('cardio'); return i >= 0 ? i : d.blocks.length; }
      return d.blocks.length;
    };
    const add = (blk) => edit((x) => x.blocks.splice(insertAt(blk.kind), 0, blk));
    const adders = h('div', { class: 'row wrap' },
      h('button', { class: 'btn btn-sm', onclick: () => pickExercise({ title: 'Add an exercise', onPick: (id) => add({ kind: 'lift', items: [id], sets: 3, reps: '3-5', every: 240 }) }) }, icon('plus', 18), 'Exercise'),
      !has('warmup') ? h('button', { class: 'btn btn-sm', onclick: () => add({ kind: 'warmup', minutes: 5, primer: null }) }, icon('plus', 18), 'Warm-up') : null,
      !has('neck') ? h('button', { class: 'btn btn-sm', onclick: () => add({ kind: 'neck', item: 'neck_hold', seconds: 90 }) }, icon('plus', 18), 'Neck') : null,
      !has('cardio') ? h('button', { class: 'btn btn-sm', onclick: () => add({ kind: 'cardio', type: 'z2' }) }, icon('plus', 18), 'Cardio') : null,
    );

    const body = h('div', { class: 'stack-lg' },
      timecheck,
      about,
      h('div', { class: 'stack' }, h('h2', { class: 'section-title', text: 'The hour, in order' }), blocks, adders),
      h('a', { class: 'btn btn-primary', href: `#/day/${d.id}` }, 'Open this day'),
      plan.days.length > 1
        ? h('button', {
            class: 'btn btn-ghost danger',
            onclick: async () => {
              if (active?.dayId === d.id) return toast('Finish or discard that workout first');
              if (!(await confirmDialog(`Remove ${d.name} from your plan? Workouts you’ve logged are kept.`, { title: 'Delete day?', ok: 'Delete', danger: true }))) return;
              location.hash = '#/plan';
              update((s) => { s.plan.days = s.plan.days.filter((x) => x.id !== d.id); });
            },
          }, icon('trash'), 'Delete this day')
        : null,
    );
    return { title: `Day ${n}: ${d.name}`, back: '#/plan', plate: d.plate, body };
  },
};

function blockCard(d, blk, b, sb, label, edit) {
  const last = d.blocks.length - 1;
  const move = (dir) => edit((x) => { [x.blocks[b], x.blocks[b + dir]] = [x.blocks[b + dir], x.blocks[b]]; });
  const title = blk.kind === 'warmup' ? 'Warm-up'
    : blk.kind === 'neck' ? 'Neck'
      : blk.kind === 'cardio' ? `Cardio: ${(CARDIO[blk.type] ?? CARDIO.z2).name}`
        : blk.items.length > 1 ? `${label.letter}: Superset` : `${label.letter}: ${nameOf(blk.items[0])}`;

  const itemRow = (slot, exId, onPick, onRemove, pickTitle) => h('div', { class: 'blk-item' },
    slot ? h('span', { class: 'slot', text: slot }) : null,
    h('button', { type: 'button', class: 'name', onclick: () => pickExercise({ title: pickTitle, onPick }) }, exId ? nameOf(exId) : 'None (tap to choose)'),
    h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Change ${exId ? nameOf(exId) : slot}`, onclick: () => pickExercise({ title: pickTitle, onPick }) }, icon('swap', 18)),
    onRemove ? h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Remove ${nameOf(exId)}`, onclick: onRemove }, icon('x', 18)) : null,
  );

  const inner = [];
  if (blk.kind === 'warmup') {
    inner.push(h('div', { class: 'blk-items' },
      itemRow('Primer', blk.primer, (id) => edit(() => { blk.primer = id; }), blk.primer ? () => edit(() => { blk.primer = null; }) : null, 'Choose a primer'),
    ));
    inner.push(h('div', { class: 'blk-fields' },
      select('Minutes', blk.minutes ?? 5, [3, 4, 5, 6, 7, 8, 10].map((m) => [m, `${m} min`]), (v) => edit(() => { blk.minutes = Number(v); })),
    ));
  } else if (blk.kind === 'lift') {
    inner.push(h('div', { class: 'blk-items' },
      blk.items.map((exId, k) => itemRow(label.items[k], exId,
        (id) => edit(() => { blk.items[k] = id; }),
        blk.items.length > 1 ? () => edit(() => { blk.items.splice(k, 1); }) : null,
        `Swap ${nameOf(exId)}`)),
    ));
    if (blk.items.length < 2) {
      inner.push(h('button', {
        class: 'btn btn-ghost btn-sm', style: { marginTop: '6px', paddingInline: '4px' },
        onclick: () => pickExercise({ title: 'Superset partner', onPick: (id) => edit(() => { blk.items.push(id); }) }),
      }, icon('plus', 18), 'Make it a superset'));
    }
    const reps = h('input', {
      class: 'input', value: blk.reps, inputmode: 'text', 'aria-label': 'Reps',
      onchange: (e) => {
        const v = e.target.value.replace(/\s/g, '').replace(/[–—]/g, '-');
        const r = parseReps(v);
        if (!r.max || !/^\d+(-\d+)?$/.test(v)) { e.target.value = blk.reps; return toast('Reps look like 5 or 3-5'); }
        edit(() => { blk.reps = v; });
      },
    });
    inner.push(h('div', { class: 'blk-fields' },
      select(blk.items.length > 1 ? 'Rounds' : 'Sets', blk.sets, [1, 2, 3, 4, 5, 6].map((x) => [x, String(x)]), (v) => edit(() => { blk.sets = Number(v); })),
      h('label', { class: 'field' }, h('span', { text: 'Reps' }), reps),
      select('Every', blk.every || 240, EVERY.map((s) => [s, fmtClock(s)]), (v) => edit(() => { blk.every = Number(v); })),
    ));
    if (blk.items.length > 1) inner.push(h('p', { class: 'hint', text: 'Pair lifts that don’t share muscles, like a press with a pull, so neither tires out the other.' }));
  } else if (blk.kind === 'neck') {
    inner.push(h('div', { class: 'blk-items' }, itemRow('', blk.item, (id) => edit(() => { blk.item = id; }), null, 'Neck exercise')));
    inner.push(h('div', { class: 'blk-fields' },
      select('Seconds', blk.seconds ?? 90, [60, 90, 120, 180].map((s) => [s, `${s} sec`]), (v) => edit(() => { blk.seconds = Number(v); })),
    ));
  } else if (blk.kind === 'cardio') {
    inner.push(h('div', { class: 'seg', role: 'group', 'aria-label': 'Cardio type', style: { marginTop: '10px' } },
      Object.entries(CARDIO).map(([k, c]) => h('button', { type: 'button', 'aria-pressed': String((blk.type ?? 'z2') === k), onclick: () => edit(() => { blk.type = k; }) }, c.name))));
    inner.push(h('p', { class: 'hint', text: (CARDIO[blk.type] ?? CARDIO.z2).how }));
  }

  return h('section', { class: 'blk' },
    h('div', { class: 'blk-head' },
      h('span', { class: 'time', text: fmtClock(sb.cardioStart ?? sb.start) }),
      h('h3', { text: title }),
      h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Move ${title} up`, disabled: b === 0, onclick: () => move(-1) }, icon('up', 18)),
      h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Move ${title} down`, disabled: b === last, onclick: () => move(1) }, icon('down', 18)),
      h('button', {
        type: 'button', class: 'icon-btn sm', 'aria-label': `Delete ${title}`, disabled: d.blocks.length < 2,
        onclick: async () => {
          if (await confirmDialog(`Remove “${title}” from ${d.name}?`, { title: 'Delete block?', ok: 'Delete', danger: true })) edit((x) => x.blocks.splice(b, 1));
        },
      }, icon('trash', 18)),
    ),
    inner,
  );
}
