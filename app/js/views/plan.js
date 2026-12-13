// Plan tab: your plans, the active plan's settings and days, and "How the plan works"
// (written for the plan's focus). Plus the editor for each day's timed blocks: warm-up,
// lifts and supersets, neck, cardio.

import { h, icon, confirmDialog, toast, openSheet } from '../dom.js';
import { getState, getExercise, update, save, activePlan, deletePlan, newId, uniqueName } from '../store.js';
import { CARDIO, PLATES, WEEKDAYS, MACHINES, EFFORTS, CUSTOM_CARDIO, cardioFor } from '../data.js';
import { FOCUS, DAY_TEMPLATES, dayFromTemplate, liftFor } from '../templates.js';
import { schedule, slotLabels, fmtClock } from '../schedule.js';
import { parseReps } from '../stats.js';
import { pageHeader } from './train.js';
import { pickExercise } from './picker.js';
import { planRow, usePlan, openNewPlanSheet } from './plans.js';

const nameOf = (id) => getExercise(id).name;
const clone = (x) => JSON.parse(JSON.stringify(x));
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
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

function select(label, value, options, onChange) {
  return h('label', { class: 'field' },
    h('span', { text: label }),
    h('select', { class: 'input', onchange: (e) => onChange(e.target.value) },
      options.map(([v, t]) => h('option', { value: String(v), selected: String(v) === String(value), text: t }))),
  );
}

/** "the hour" for a 60-minute plan, else "your 45 minutes". */
const budgetText = (min) => (min === 60 ? 'the hour' : `your ${min} minutes`);

// ---- Plan page ----------------------------------------------------------------------

export function render() {
  const { plans } = getState();
  const plan = activePlan();
  const scheds = plan.days.map((d) => ({ d, s: schedule(d, nameOf) }));

  const yours = h('section', { class: 'plan band' },
    h('h2', { text: 'Your plans' }),
    h('p', { class: 'how', style: { marginTop: '8px' }, text: 'Switch plans any time. Each plan keeps its own days and working weights; your history and progress cover them all.' }),
    h('div', { class: 'plist' }, plans.map((p) => planRow(p, (id) => { if (usePlan(id)) window.scrollTo(0, 0); }))),
    h('div', { class: 'row wrap', style: { marginTop: '12px' } },
      h('button', { class: 'btn', onclick: openNewPlanSheet }, icon('plus'), 'New plan'),
    ),
  );

  const focusSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Focus' },
    Object.entries(FOCUS).map(([k, f]) => h('button', {
      type: 'button', 'aria-pressed': String(plan.focus === k), onclick: () => update(() => { plan.focus = k; }),
    }, f.name)));
  const f = FOCUS[plan.focus] ?? FOCUS.strength;

  const editor = h('section', { class: 'plan band', style: { paddingTop: '8px' } },
    h('h2', { text: 'Edit this plan' }),
    h('p', { class: 'how', style: { marginTop: '8px' }, text: 'Tap a day to change its exercises, sets, reps, timing, weekday or colour. Changes apply the next time you start that day; a workout already in progress keeps its plan.' }),
    h('div', { class: 'pfields' },
      h('label', { class: 'field' },
        h('span', { text: 'Plan name' }),
        h('input', {
          class: 'input', value: plan.name, maxlength: 60,
          oninput: (e) => { plan.name = e.target.value; save(); },
          onchange: () => update(() => {}),
        }),
      ),
      select('Session length', plan.minutes ?? 60, [30, 45, 60, 75, 90, 120].map((m) => [m, `${m} min`]), (v) => update(() => { plan.minutes = Number(v); })),
      h('div', { class: 'field full' }, h('span', { text: 'Focus' }), focusSeg,
        h('span', { class: 'hint', text: `${f.blurb} Exercises you add start at ${f.sets} × ${f.reps.replace('-', '–')}, one set every ${fmtClock(f.every)}.` })),
    ),
    h('div', { class: 'days' },
      scheds.map(({ d, s }) =>
        h('a', { class: 'dcard', href: `#/plan/${d.id}`, 'data-plate': d.plate },
          h('b', { text: `Day ${plan.days.indexOf(d) + 1}: ${d.name}` }),
          h('span', { text: [d.weekday != null ? WEEKDAYS[d.weekday] : 'No set day', `${Math.round(s.total / 60)} min`].join(' · ') }),
          icon('right'),
        ),
      ),
    ),
    h('div', { class: 'row wrap', style: { marginTop: '14px' } },
      h('button', { class: 'btn btn-primary', onclick: addDaySheet }, icon('plus'), 'Add a day'),
      plans.length > 1
        ? h('button', {
            class: 'btn btn-ghost danger',
            onclick: async () => {
              if (getState().active?.planId === plan.id) return toast('Finish or discard your workout first');
              if (!(await confirmDialog(`Delete ${plan.name}? Its days and working weights go. Workouts you’ve logged are kept.`, { title: 'Delete plan?', ok: 'Delete', danger: true }))) return;
              deletePlan(plan.id);
              toast(`Deleted. Now training on ${activePlan().name}`);
            },
          }, icon('trash'), 'Delete this plan')
        : null,
    ),
  );

  const guide = plan.focus === 'hypertrophy' ? hypertrophyGuide(plan, scheds)
    : plan.focus === 'endurance' ? enduranceGuide(plan, scheds)
      : strengthGuide(plan, scheds);

  return { bare: true, title: 'Plan', plate: 'black', body: h('div', { class: 'train' }, pageHeader('plan'), yours, editor, guide) };
}

// ---- "How the plan works" -------------------------------------------------------------

function weekStrip(days) {
  const num = (d) => days.indexOf(d) + 1;
  return h('div', { class: 'week' }, WEEK_ORDER.map((wd) => {
    const d = days.find((x) => x.weekday === wd);
    const sh = WEEKDAYS[wd].slice(0, 3);
    return d
      ? h('a', { class: 'wd', 'data-plate': d.plate, href: `#/day/${d.id}` }, h('b', { text: sh }), h('span', { text: `Day ${num(d)}` }), h('span', { text: d.name }))
      : h('div', { class: 'wd' }, h('b', { text: sh }), h('span', { text: 'Rest' }));
  }));
}

/** "Four training days, between 46 and 56 minutes." */
function lengthsText(scheds) {
  const mins = scheds.map(({ s }) => Math.round(s.total / 60));
  if (!mins.length) return '';
  const lo = Math.min(...mins);
  const hi = Math.max(...mins);
  return lo === hi ? `each ${lo} minutes` : `between ${lo} and ${hi} minutes`;
}

function guideFrame(intro, days, ...sections) {
  return h('section', { class: 'plan band' },
    h('h2', { text: 'How the plan works' }),
    h('p', { class: 'how', style: { marginTop: '8px' }, text: intro }),
    weekStrip(days),
    h('div', { class: 'cols' }, sections),
  );
}

const sec = (title, ...body) => h('section', {}, h('h3', { text: title }), body);
const p = (text) => h('p', { text });
const list = (tag, items) => h(tag, {}, items.map((text) => h('li', { text })));
const table = (rows) => h('table', { class: 'inc' }, h('tbody', {}, rows.map(([a, b]) => h('tr', {}, h('td', { text: a }), h('td', { text: b })))));

function incRows(kg) {
  return kg
    ? [['Barbell, cable and machine lifts', '+2.5 kg'], ['Squats, deadlifts, hip thrusts, leg press', '+5 kg'], ['Weighted pull-ups, chin-ups, dips', '+2.5 kg'], ['Dumbbells and kettlebells', 'next size']]
    : [['Barbell, cable and machine lifts', '+5 lb'], ['Squats, deadlifts, hip thrusts, leg press', '+10 lb'], ['Weighted pull-ups, chin-ups, dips', '+5 lb'], ['Dumbbells and kettlebells', 'next size']];
}

const savedNote = () => h('p', { class: 'note', text: 'Your weights and reps are saved on this phone only. Save a backup from Settings now and then.' });

function hypertrophyGuide(plan, scheds) {
  const n = plan.days.length;
  return guideFrame(`${COUNTS[n] ?? n} training day${n === 1 ? '' : 's'}, ${lengthsText(scheds)}. Sets of 6–15, taken close to failure, with supersets so each day fits.`, plan.days,
    sec('How a session runs',
      p('Every set has a start time. Press Start on a day page and the clock at the bottom beeps when each set is due.'),
      p('In a superset, do the first lift, then the second right away, then rest until the next round. Each pair works different muscles, so neither tires out the other.'),
    ),
    sec('Progression: double progression',
      list('ol', [
        'Pick a weight you can lift for the bottom of the rep range with 1–2 reps left in the tank.',
        'Keep it until every set reaches the top of the range. Then the app adds weight when you finish, and you build the reps back up.',
        'Take most sets to within 1–2 reps of failure. The last set of curls, raises and other small lifts can go all the way.',
        'Beating last time by a single rep is progress. The “Last time” line on each exercise shows what to beat.',
      ]),
      table(incRows(getState().settings.unit === 'kg')),
    ),
    sec('Volume and rest',
      p('Each muscle gets about 10–16 hard sets a week, spread over the two days that train it. Big lifts get about 2:00–2:30 of rest, smaller ones about 1:30.'),
      p('If you recover well and progress stalls for a few weeks, add a set to that muscle’s exercises.'),
    ),
    sec('Deload',
      p('Every 6th week, do half the sets and stop 3–4 reps short of failure. Then pick up where you left off.'),
    ),
    sec('Notes',
      list('ul', [
        'The 10 minutes of easy Zone 2 at the end helps recovery without cutting into muscle growth. Skip it when you’re short of time.',
        'Eat enough protein (roughly 0.7–1 g per pound of bodyweight) and sleep well: that’s where the growing happens.',
      ]),
      savedNote(),
    ),
  );
}

function enduranceGuide(plan, scheds) {
  const n = plan.days.length;
  return guideFrame(`${COUNTS[n] ?? n} training day${n === 1 ? '' : 's'}, ${lengthsText(scheds)}. Circuits of 12–20 reps with short rest, intervals, and long easy cardio.`, plan.days,
    sec('How a session runs',
      p('Lifts are circuits: two exercises back to back, then a short rest. The clock beeps when each round is due.'),
      p('On cardio, the clock beeps at every change of pace, so you can keep your eyes off the screen. Pick the machine for each cardio session in the day editor.'),
    ),
    sec('How hard is each pace?',
      table([
        ['Easy: you could breathe through your nose', 'recovery'],
        ['Zone 2: you can talk in full sentences', '60–70% max HR'],
        ['Tempo: a few words at a time', '80–85% max HR'],
        ['Hard: a word or two', '85–90% max HR'],
        ['All-out: as hard as you can for the time', 'sprints'],
      ]),
    ),
    sec('Progression',
      list('ol', [
        'Lifts: keep the weight until every set reaches the top of the range, then the app adds weight when you finish.',
        'Long Zone 2: add 5 minutes every week or two, up to about 90 minutes. Change its length in the day editor.',
        'Intervals: hold the same pace for every round before you go any faster.',
        'Keep about 80% of your cardio easy. Most of the gains come from the easy sessions.',
      ]),
    ),
    sec('Deload',
      p('Every 4th week, cut the long session and the intervals by about a third and keep the lifts light.'),
      savedNote(),
    ),
  );
}

function strengthGuide(plan, scheds) {
  const { settings } = getState();
  const kg = settings.unit === 'kg';
  const days = plan.days;
  const num = (d) => days.indexOf(d) + 1;

  const sameHour = scheds.length && scheds.every(({ s }) => s.total === scheds[0].s.total);
  let intro = `${COUNTS[days.length] ?? days.length} full-body day${days.length === 1 ? '' : 's'}`;
  if (sameHour) {
    const { d, s } = scheds[0];
    const warm = d.blocks.find((b) => b.kind === 'warmup');
    const cb = s.blocks[d.blocks.findIndex((b) => b.kind === 'cardio')];
    const warmMin = warm ? warm.minutes ?? 5 : 0;
    const cardioMin = cb ? Math.round((cb.end - cb.cardioStart) / 60) : 0;
    const liftMin = Math.round(s.total / 60) - warmMin - cardioMin;
    intro += `, each exactly ${Math.round(s.total / 60)} minutes: ${[warmMin && `${warmMin} minutes of warm-up`, `${liftMin} of lifting`, cardioMin && `${cardioMin} of cardio`].filter(Boolean).join(', ')}.`;
  } else intro += `, each built to fit ${budgetText(plan.minutes ?? 60)}.`;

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

  return guideFrame(intro, days,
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
      table(inc),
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
        h('li', { text: '3–5 reps is ideal for strength and power but builds muscle more slowly per set. If chest and arm size stall after a couple of months, let the B and C exercises go to 6–8 reps, or start a Hypertrophy plan from Your plans.' }),
      ),
      savedNote(),
    ),
  );
}

// ---- Adding days ----------------------------------------------------------------------

/** Put a new day into the plan (next free colour, a name not already used) and open it. */
function addDay(day) {
  const plan = activePlan();
  update(() => {
    const used = new Set(plan.days.map((d) => d.plate));
    day.plate = PLATES.find((c) => !used.has(c)) ?? 'black';
    day.name = uniqueName(day.name, plan.days.map((d) => d.name));
    plan.days.push(day);
  });
  location.hash = `#/plan/${day.id}`;
}

const copyOfDay = (d) => ({ ...clone(d), id: newId('d_'), weekday: null });

function dayBlurb(t) {
  if (t.cardio) return 'One Zone 2 session. Change the type and length after.';
  if (!t.groups.length) return 'Just a warm-up. Add your own exercises.';
  return t.groups.map((g) => g.map(nameOf).join(' + ')).join(', ');
}

function addDaySheet() {
  const plan = activePlan();
  const f = FOCUS[plan.focus] ?? FOCUS.strength;
  let close;
  const make = (day) => {
    close();
    addDay(day);
  };
  close = openSheet('Add a day', h('div', { class: 'stack' },
    h('p', { class: 'small muted', text: `Start from a template. Sets and reps follow this plan’s ${f.name.toLowerCase()} focus (${f.sets} × ${f.reps.replace('-', '–')}); you can change everything after.` }),
    h('div', { class: 'tgrid' }, Object.entries(DAY_TEMPLATES).map(([key, t]) =>
      h('button', { type: 'button', class: 'tbtn', onclick: () => make(dayFromTemplate(key, plan.focus, newId)) },
        h('b', { text: t.name }), h('span', { text: dayBlurb(t) })))),
    plan.days.length
      ? [
          h('h3', { class: 'section-title', text: 'Or copy a day' }),
          h('div', { class: 'tgrid' }, plan.days.map((d) =>
            h('button', { type: 'button', class: 'tbtn', 'data-plate': d.plate, onclick: () => make(copyOfDay(d)) },
              h('b', { text: `Copy ${d.name}` }), h('span', { text: d.about || (d.lean ? `Full body, leaning on ${d.lean}` : 'Same blocks, new day') })))),
        ]
      : null,
  ), { full: true });
}

// ---- Day editor -----------------------------------------------------------------------

const EVERY = [60, 75, 90, 105, 120, 135, 150, 180, 210, 240, 270, 300, 330, 360];

export const day = {
  render(dayId) {
    const plan = activePlan();
    const { active } = getState();
    const d = plan.days.find((x) => x.id === dayId);
    if (!d) return { title: 'Day', back: '#/plan', body: h('div', { class: 'empty', text: 'That day isn’t in the plan you’re on. Switch plans on the Plan tab.' }) };
    const n = plan.days.indexOf(d) + 1;
    const sched = schedule(d, nameOf);
    const labels = slotLabels(d);
    const edit = (fn) => update(() => fn(d));

    const budget = (plan.minutes ?? 60) * 60;
    const over = sched.total - budget;
    const bt = budgetText(plan.minutes ?? 60);
    const timecheck = h('div', { class: 'timecheck' + (over > 0 ? ' over' : '') },
      h('b', { text: fmtClock(sched.total) }),
      h('span', { text: over === 0 ? `Fits ${bt} exactly.` : over < 0 ? `${fmtClock(-over)} to spare in ${bt}.` : `${fmtClock(over)} over ${bt}. Drop a set or shorten the rest.` }),
    );

    // Days from before plans had focuses describe themselves as "Full body, leaning on…".
    const legacy = d.about == null && d.lean != null;
    const about = h('section', { class: 'card stack' },
      h('label', { class: 'field' },
        h('span', { text: 'Name' }),
        h('input', { class: 'input', value: d.name, maxlength: 40, oninput: (e) => { d.name = e.target.value; save(); }, onchange: () => update(() => {}) }),
      ),
      legacy
        ? h('label', { class: 'field' },
            h('span', { text: 'Full body, leaning on…' }),
            h('input', { class: 'input', value: d.lean ?? '', maxlength: 60, placeholder: 'e.g. chest and triceps', oninput: (e) => { d.lean = e.target.value; save(); } }),
          )
        : h('label', { class: 'field' },
            h('span', { text: 'What it trains' }),
            h('input', { class: 'input', value: d.about ?? '', maxlength: 80, placeholder: 'e.g. Chest, shoulders and triceps', oninput: (e) => { d.about = e.target.value; save(); } }),
          ),
      select('Weekday', d.weekday ?? '', [['', 'No set day'], ...WEEK_ORDER.map((w) => [w, WEEKDAYS[w]])], (v) => edit((x) => { x.weekday = v === '' ? null : Number(v); })),
      h('div', { class: 'field' },
        h('span', { text: 'Colour' }),
        h('div', { class: 'plates', role: 'group', 'aria-label': 'Colour' },
          PLATES.map((c) => h('button', { type: 'button', 'data-plate': c, 'aria-label': c, 'aria-pressed': String(d.plate === c), onclick: () => edit((x) => { x.plate = c; }) }))),
      ),
    );

    const blocks = d.blocks.map((blk, b) => blockCard(plan, d, blk, b, sched.blocks[b], labels[b], edit));

    const has = (k) => d.blocks.some((x) => x.kind === k);
    const insertAt = (k) => {
      // Warm-up goes first; lifts go before the neck and cardio that finish the day (so on a
      // cardio-then-core day they go at the end); neck goes before cardio.
      if (k === 'warmup') return 0;
      if (k === 'lift') {
        const tail = d.blocks.findIndex((x, j) => (x.kind === 'neck' || x.kind === 'cardio') && d.blocks.slice(j).every((y) => y.kind !== 'lift'));
        return tail >= 0 ? tail : d.blocks.length;
      }
      if (k === 'neck') { const i = d.blocks.findIndex((x) => x.kind === 'cardio'); return i >= 0 ? i : d.blocks.length; }
      return d.blocks.length;
    };
    const add = (blk) => edit((x) => x.blocks.splice(insertAt(blk.kind), 0, blk));
    const addLifts = (ids, { superset }) => edit((x) => {
      const fresh = superset ? [liftFor(plan.focus, ids)] : ids.map((id) => liftFor(plan.focus, [id]));
      x.blocks.splice(insertAt('lift'), 0, ...fresh);
      toast(superset ? 'Added a superset' : `Added ${ids.length} exercise${ids.length === 1 ? '' : 's'}`);
    });
    const f = FOCUS[plan.focus] ?? FOCUS.strength;
    const adders = h('div', { class: 'row wrap' },
      h('button', { class: 'btn btn-sm btn-primary', onclick: () => pickExercise({ title: 'Add exercises', multi: true, onPickMany: addLifts }) }, icon('plus', 18), 'Exercises'),
      !has('warmup') ? h('button', { class: 'btn btn-sm', onclick: () => add({ kind: 'warmup', minutes: 5, primer: null }) }, icon('plus', 18), 'Warm-up') : null,
      !has('neck') ? h('button', { class: 'btn btn-sm', onclick: () => add({ kind: 'neck', item: 'neck_hold', seconds: 90 }) }, icon('plus', 18), 'Neck') : null,
      !has('cardio') ? h('button', { class: 'btn btn-sm', onclick: () => add({ kind: 'cardio', type: 'z2', minutes: f.cardioMin }) }, icon('plus', 18), 'Cardio') : null,
    );

    const body = h('div', { class: 'stack-lg' },
      timecheck,
      about,
      h('div', { class: 'stack' },
        h('h2', { class: 'section-title', text: 'The session, in order' }),
        blocks,
        adders,
        h('p', { class: 'hint', text: `New exercises start at ${f.sets} × ${f.reps.replace('-', '–')}, one set every ${fmtClock(f.every)} (${f.name.toLowerCase()} focus). Pick several at once; pick two to add them as a superset.` }),
      ),
      h('a', { class: 'btn btn-primary', href: `#/day/${d.id}` }, 'Open this day'),
      h('button', { class: 'btn', onclick: () => addDay(copyOfDay(d)) }, icon('plus'), 'Duplicate this day'),
      plan.days.length > 1
        ? h('button', {
            class: 'btn btn-ghost danger',
            onclick: async () => {
              if (active?.dayId === d.id) return toast('Finish or discard that workout first');
              if (!(await confirmDialog(`Remove ${d.name} from your plan? Workouts you’ve logged are kept.`, { title: 'Delete day?', ok: 'Delete', danger: true }))) return;
              location.hash = '#/plan';
              update(() => { plan.days = plan.days.filter((x) => x.id !== d.id); });
            },
          }, icon('trash'), 'Delete this day')
        : null,
    );
    return { title: `Day ${n}: ${d.name}`, back: '#/plan', plate: d.plate, body };
  },
};

function cardioFields(blk, edit) {
  const c = cardioFor(blk);
  const preset = CARDIO[c.type];
  const type = select('Type', c.type, Object.entries(CARDIO).map(([k, x]) => [k, x.name]), (v) => edit(() => {
    blk.type = v;
    if (v === 'custom') for (const [k, val] of Object.entries(CUSTOM_CARDIO)) blk[k] ??= val;
  }));
  type.classList.add('span2'); // names like "Threshold intervals" need the room
  const fields = [type];
  if (preset.choices) {
    const opts = [...new Set([...preset.choices, c.minutes])].sort((a, b) => a - b);
    fields.push(select('Minutes', c.minutes, opts.map((m) => [m, `${m} min`]), (v) => edit(() => { blk.minutes = Number(v); })));
  }
  fields.push(select('Machine', blk.machine ?? '', [['', 'Any'], ...Object.entries(MACHINES).map(([k, m]) => [k, m.name])], (v) => edit(() => {
    if (v) blk.machine = v;
    else delete blk.machine;
  })));
  const out = [h('div', { class: 'blk-fields' }, fields)];
  if (c.type === 'custom') {
    const v = (k) => blk[k] ?? CUSTOM_CARDIO[k];
    const secs = [10, 15, 20, 30, 40, 45, 60, 90, 120, 180, 240, 300, 480, 600];
    const setNum = (k) => (val) => edit(() => { blk[k] = Number(val); });
    out.push(h('div', { class: 'blk-fields' },
      select('Warm-up', v('warm'), [0, 2, 3, 5, 8, 10].map((m) => [m, m ? `${m} min` : 'None']), setNum('warm')),
      select('Rounds', v('rounds'), Array.from({ length: 20 }, (_, i) => [i + 1, String(i + 1)]), setNum('rounds')),
      select('Effort', v('effort'), Object.entries(EFFORTS).map(([k, t]) => [k, t[0].toUpperCase() + t.slice(1)]), (val) => edit(() => { blk.effort = val; })),
      select('Work', v('work'), secs.map((s) => [s, fmtClock(s)]), setNum('work')),
      select('Rest', v('rest'), secs.map((s) => [s, fmtClock(s)]), setNum('rest')),
      select('Cool-down', v('cool'), [0, 2, 3, 5, 8, 10].map((m) => [m, m ? `${m} min` : 'None']), setNum('cool')),
    ));
  }
  out.push(h('p', { class: 'hint', text: `${c.how} ${Math.round(c.total / 60)} minutes in all.` }));
  return out;
}

function blockCard(plan, d, blk, b, sb, label, edit) {
  const last = d.blocks.length - 1;
  const move = (dir) => edit((x) => { [x.blocks[b], x.blocks[b + dir]] = [x.blocks[b + dir], x.blocks[b]]; });
  const title = blk.kind === 'warmup' ? 'Warm-up'
    : blk.kind === 'neck' ? 'Neck'
      : blk.kind === 'cardio' ? `Cardio: ${cardioFor(blk).name}`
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
        onclick: () => pickExercise({ title: 'Superset partner', onPick: (id) => edit(() => {
          blk.items.push(id);
          // Two lifts back to back need longer between rounds than one.
          const f = FOCUS[plan.focus] ?? FOCUS.strength;
          if ((blk.every || 240) < f.ssEvery) blk.every = f.ssEvery;
        }) }),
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
    const every = blk.every || 240;
    inner.push(h('div', { class: 'blk-fields' },
      select(blk.items.length > 1 ? 'Rounds' : 'Sets', blk.sets, [1, 2, 3, 4, 5, 6, 7, 8].map((x) => [x, String(x)]), (v) => edit(() => { blk.sets = Number(v); })),
      h('label', { class: 'field' }, h('span', { text: 'Reps' }), reps),
      select('Every', every, [...new Set([...EVERY, every])].sort((a, z) => a - z).map((s) => [s, fmtClock(s)]), (v) => edit(() => { blk.every = Number(v); })),
    ));
    if (blk.items.length > 1) inner.push(h('p', { class: 'hint', text: 'Pair lifts that don’t share muscles, like a press with a pull, so neither tires out the other.' }));
  } else if (blk.kind === 'neck') {
    inner.push(h('div', { class: 'blk-items' }, itemRow('', blk.item, (id) => edit(() => { blk.item = id; }), null, 'Neck exercise')));
    inner.push(h('div', { class: 'blk-fields' },
      select('Seconds', blk.seconds ?? 90, [60, 90, 120, 180].map((s) => [s, `${s} sec`]), (v) => edit(() => { blk.seconds = Number(v); })),
    ));
  } else if (blk.kind === 'cardio') {
    inner.push(...cardioFields(blk, edit));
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
