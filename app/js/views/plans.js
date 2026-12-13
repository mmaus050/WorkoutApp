// Your plans: switch between them, or start a new one from a ready-made plan, from scratch,
// or as a copy of the one you're on.

import { h, icon, openSheet, toast } from '../dom.js';
import { getState, activePlan, addPlan, switchPlan, copyOfPlan, newId } from '../store.js';
import { PLAN_TEMPLATES, FOCUS, planFromTemplate, dayFromTemplate } from '../templates.js';

/** "Hypertrophy · 4 days" */
export const planLine = (p) => `${FOCUS[p.focus]?.name ?? 'Strength'} · ${p.days.length} day${p.days.length === 1 ? '' : 's'}`;

/** A workout in progress pins you to its plan until it's finished or discarded. */
function blockedByWorkout(planId) {
  const { active } = getState();
  if (active && active.planId !== planId) {
    toast('Finish or discard your workout first');
    return true;
  }
  return false;
}

/** Switch to another plan. Returns true if it switched. */
export function usePlan(id) {
  if (blockedByWorkout(id)) return false;
  switchPlan(id);
  toast(`Now training on ${activePlan().name}`);
  return true;
}

/** One plan in a list: its day colours, name, focus, and whether it's the one you're on. */
export function planRow(p, onUse) {
  const isActive = p.id === activePlan().id;
  return h('button', {
    type: 'button', class: 'pcard', 'aria-pressed': String(isActive),
    'aria-label': `${p.name}, ${planLine(p)}${isActive ? ', active' : ''}`,
    onclick: () => { if (!isActive) onUse(p.id); },
  },
  h('span', { class: 'pdots', 'aria-hidden': 'true' }, p.days.map((d) => h('i', { 'data-plate': d.plate }))),
  h('span', { class: 'pname' }, h('b', { text: p.name }), h('span', { text: planLine(p) })),
  isActive ? h('span', { class: 'pill pill-ink', text: 'Active' }) : h('span', { class: 'pill', text: 'Switch' }),
  );
}

/** The plan list, from the Train header. */
export function openPlansSheet() {
  let close;
  const use = (id) => {
    if (!usePlan(id)) return;
    close();
    location.hash = '#/';
  };
  close = openSheet('Your plans', h('div', { class: 'stack' },
    h('p', { class: 'small muted', text: 'Each plan keeps its own days and working weights. Your history and progress charts cover every plan.' }),
    h('div', { class: 'plist' }, getState().plans.map((p) => planRow(p, use))),
    h('button', { class: 'btn', onclick: () => { close(); openNewPlanSheet(); } }, icon('plus'), 'New plan'),
  ));
}

/** Start a new plan: ready-made, from scratch, or a copy of the current one. */
export function openNewPlanSheet() {
  if (getState().active) {
    toast('Finish or discard your workout first');
    return;
  }
  let close;
  const create = (plan, hash = '#/plan') => {
    close();
    addPlan(plan);
    location.hash = hash;
    toast(`Created ${plan.name}`);
  };

  const card = (title, blurb, extra, label, onclick) => h('section', { class: 'tcard' },
    h('h3', { text: title }),
    h('p', { class: 'small muted', text: blurb }),
    extra,
    h('button', { class: 'btn btn-primary btn-sm', onclick }, label),
  );

  const ready = ['hypertrophy', 'endurance', 'strength'].map((key) => {
    const t = PLAN_TEMPLATES[key];
    return card(t.title, t.blurb, null, `Create ${t.name}`, () => create(planFromTemplate(key, newId)));
  });

  let focus = activePlan().focus === 'strength' ? 'hypertrophy' : activePlan().focus;
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Focus' });
  const hint = h('p', { class: 'small muted' });
  const drawSeg = () => {
    seg.replaceChildren(...Object.entries(FOCUS).map(([k, f]) =>
      h('button', { type: 'button', 'aria-pressed': String(k === focus), onclick: () => { focus = k; drawSeg(); } }, f.name)));
    const f = FOCUS[focus];
    hint.textContent = `${f.blurb} New exercises start at ${f.sets} × ${f.reps.replace('-', '–')}.`;
  };
  drawSeg();
  const scratch = card('Start from scratch', 'One empty day to build on. Pick a focus: it sets the starting sets, reps and rest for exercises you add.',
    h('div', { class: 'stack', style: { gap: '8px' } }, seg, hint), 'Create empty plan', () => {
      const day = { ...dayFromTemplate('empty', focus, newId), name: 'Day 1', plate: 'red' };
      create({ id: newId('p_'), name: `My ${FOCUS[focus].name.toLowerCase()} plan`, focus, minutes: 60, weights: {}, days: [day] }, `#/plan/${day.id}`);
    });

  const cur = activePlan();
  const copy = card(`Copy “${cur.name}”`, 'Same days and working weights, to change without touching the original.', null, 'Make a copy',
    () => create(copyOfPlan(cur)));

  close = openSheet('New plan', h('div', { class: 'stack' }, ...ready, scratch, copy), { full: true });
}
