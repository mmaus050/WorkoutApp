// The Train page: day tabs, the day's plate-coloured band with its hour bar, and the
// timed session laid out as a timeline. The same page is the live workout once started.

import { h, clear, icon, openSheet, confirmDialog, toast, fmtShortDate, fmtSetList, fmtReps, fmtWeight } from '../dom.js';
import { getState, getExercise, update, activePlan } from '../store.js';
import { WEEKDAYS, cardioFor } from '../data.js';
import { FOCUS } from '../templates.js';
import { schedule, slotLabels, fmtClock, doseText } from '../schedule.js';
import { figure } from '../figures.js';
import { lastPerformance, parseReps } from '../stats.js';
import * as W from '../workout.js';
import { pickExercise } from './picker.js';
import { openPlansSheet } from './plans.js';

// ---- Which day to show ---------------------------------------------------------

export function defaultDay() {
  const { active } = getState();
  const plan = activePlan();
  if (active && plan.days.some((d) => d.id === active.dayId)) return plan.days.find((d) => d.id === active.dayId);
  const wd = new Date().getDay();
  for (let i = 0; i < 7; i++) {
    const d = plan.days.find((x) => x.weekday === (wd + i) % 7);
    if (d) return d;
  }
  return plan.days[0];
}

function todayLine() {
  const plan = activePlan();
  const wd = new Date().getDay();
  const n = (d) => plan.days.indexOf(d) + 1;
  const today = plan.days.find((d) => d.weekday === wd);
  if (today) return `Today is ${WEEKDAYS[wd]}: Day ${n(today)}, ${today.name}.`;
  const next = defaultDay();
  if (next && next.weekday != null) return `Today is ${WEEKDAYS[wd]}, a rest day. Next up: Day ${n(next)}, ${next.name}, on ${WEEKDAYS[next.weekday]}.`;
  return `${plan.days.length} training day${plan.days.length === 1 ? '' : 's'}.`;
}

/** Start (or resume) logging on this day, asking before replacing another day's workout. */
export async function ensureSession(dayId, { run = false } = {}) {
  const { active } = getState();
  const plan = activePlan();
  if (active?.dayId === dayId) return true;
  if (active) {
    const day = plan.days.find((d) => d.id === dayId);
    const ok = await confirmDialog(`${active.dayName} is still in progress. Discard it and start ${day.name}?`, {
      title: 'Workout in progress', ok: 'Discard & start', danger: true,
    });
    if (!ok) return false;
  }
  W.startSession(dayId, { run });
  return true;
}

// ---- Page --------------------------------------------------------------------------

/** Plan title, today line, and the day tabs (shared with the Plan page). */
export function pageHeader(currentId) {
  const { active, plans } = getState();
  const plan = activePlan();
  return h('header', { class: 'top band' },
    h('div', {},
      h('h1', { text: plan.name }),
      h('p', { class: 'today', text: todayLine() }),
      h('div', { class: 'planrow' },
        h('span', { class: 'pill', text: `${FOCUS[plan.focus]?.name ?? 'Strength'} focus` }),
        h('button', { type: 'button', class: 'linkish', onclick: openPlansSheet }, icon('swap', 14), plans.length > 1 ? 'Switch plan' : 'Plans'),
      ),
    ),
    h('nav', { class: 'tabs', 'aria-label': 'Days' },
      plan.days.map((d, i) =>
        h('a', { class: 'daytab', href: `#/day/${d.id}`, 'data-plate': d.plate, 'aria-current': d.id === currentId ? 'page' : null },
          h('b', {}, `Day ${i + 1}`, active?.dayId === d.id ? h('span', { class: 'live-pip', title: 'In progress' }) : null),
          h('span', { text: [d.weekday != null ? WEEKDAYS[d.weekday].slice(0, 3) : null, d.name].filter(Boolean).join(', ') }),
        ),
      ),
      h('a', { class: 'daytab', href: '#/plan', 'data-plate': 'black', 'aria-current': currentId === 'plan' ? 'page' : null },
        h('b', { text: 'Plan' }), h('span', { text: 'Rules and progression' })),
    ),
  );
}

export function render(dayId) {
  const { active } = getState();
  const plan = activePlan();
  const base = (dayId && plan.days.find((d) => d.id === dayId)) || defaultDay();
  if (!base) {
    return { bare: true, title: plan.name, body: h('div', { class: 'train' }, pageHeader(null), h('div', { class: 'empty card band' }, 'This plan has no days yet. Add one on the Plan tab.')) };
  }
  const live = active?.dayId === base.id ? active : null;
  const day = live ? live.day : base;
  const n = plan.days.indexOf(base) + 1;
  const unit = live ? live.unit : getState().settings.unit;
  const sched = schedule(day, W.nameOf);
  const labels = slotLabels(day);
  const ctx = { day, live, unit, sched, labels, dayId: base.id, n };

  const body = h('div', { class: 'train' },
    pageHeader(base.id),
    dayBand(ctx),
    timeline(ctx),
  );

  return { bare: true, title: `Day ${n}: ${day.name}`, plate: day.plate, body, dayId: base.id };
}

function dayBand({ day, sched, n }) {
  const total = sched.total;
  // One superset reads as "Superset"; with several, letters fit the bar better.
  const supersets = day.blocks.filter((x) => x.kind === 'lift' && x.items.length > 1).length;
  const segs = sched.blocks.map((b, i) => {
    const blk = day.blocks[i];
    const start = b.cardioStart ?? b.start;
    const cls = blk.kind === 'lift' ? 'l' : blk.kind === 'cardio' ? 'cd' : 'w';
    const label = blk.kind === 'lift' ? (blk.items.length > 1 && supersets === 1 ? 'Superset' : b.label.letter) : blk.kind === 'cardio' ? 'Cardio' : '';
    return h('span', { class: `sg ${cls}`, style: { width: `${((b.end - start) / total) * 100}%` }, text: label });
  });
  const tickTimes = [0];
  sched.blocks.forEach((b, i) => {
    const k = day.blocks[i].kind;
    if (k === 'lift' || k === 'cardio') tickTimes.push(b.cardioStart ?? b.start);
  });
  tickTimes.push(total);
  const ticks = [...new Set(tickTimes)].map((t, i) =>
    h('span', { class: i === 1 ? 'wide' : null, style: { left: `${(t / total) * 100}%` }, text: fmtClock(t) }));
  const mins = Math.round(total / 60);
  // Days from before plans had focuses say "Full body, leaning on…"; newer days say what they train.
  const about = day.about != null ? day.about.trim().replace(/\.$/, '') : `Full body${day.lean ? `, leaning on ${day.lean}` : ''}`;
  const line = [day.weekday != null ? WEEKDAYS[day.weekday] : null, about || null, mins !== 60 ? `${mins} minutes` : null].filter(Boolean).map((x) => `${x}.`).join(' ');
  return h('section', { class: 'dband band', 'data-plate': day.plate },
    h('h2', { text: `Day ${n}: ${day.name}` }),
    line ? h('p', { text: line }) : null,
    h('div', { class: 'hour' },
      h('div', { class: 'hbar' }, segs, h('i', { class: 'ph', id: 'ph', hidden: true })),
      h('div', { class: 'ticks' }, ticks),
    ),
  );
}

function step(id, time, len, ...inner) {
  return h('li', { class: 'step', id: `st-${id}` },
    h('div', { class: 'when' }, h('span', { class: 't', text: time }), h('span', { class: 'len', text: len })),
    h('div', { class: 'what' }, ...inner),
  );
}

function timeline(ctx) {
  const { day, sched } = ctx;
  const ol = h('ol', { class: 'tl' });
  day.blocks.forEach((blk, b) => {
    const s = sched.blocks[b];
    if (blk.kind === 'warmup') ol.append(step(b, fmtClock(s.start), `${blk.minutes ?? 5} min`, ...warmStep(ctx, blk)));
    if (blk.kind === 'lift') ol.append(step(b, fmtClock(s.start), `${blk.sets} ${blk.items.length > 1 ? 'rounds' : 'sets'}`, ...liftStep(ctx, blk, b)));
    if (blk.kind === 'neck') ol.append(step(b, fmtClock(s.start), `${blk.seconds ?? 90} sec`, ...neckStep(ctx, blk, b)));
    if (blk.kind === 'cardio') ol.append(step(b, fmtClock(s.cardioStart), `${Math.round((s.end - s.cardioStart) / 60)} min`, ...cardioStep(ctx, blk, b)));
  });
  ol.append(step(day.blocks.length, fmtClock(sched.total), '', ...doneStep(ctx)));
  return ol;
}

// ---- Exercise card -------------------------------------------------------------

const WEIGHT_LABEL = { bb: 'Working weight', bw: 'Added weight', db: 'Each dumbbell', kb: 'Kettlebell' };

function lastTimeText(exId, unit) {
  const last = lastPerformance(getState().sessions, exId);
  if (!last) return null;
  const type = getExercise(exId).type;
  const sameW = last.sets.every((s) => s.w === last.sets[0].w);
  const u = last.unit;
  const txt = sameW && last.sets[0].w
    ? `${last.sets[0].w} ${u} × ${fmtReps(last.sets)}`
    : fmtSetList(last.sets, type, u);
  return `Last time (${fmtShortDate(last.date)}): ${txt}`;
}

function exCard(ctx, exId, tag, dose, { b = null, itemIdx = null, onWeight } = {}) {
  const ex = getExercise(exId);
  const fig = ex.fig ? figure(ex.fig, ex.name) : null;
  const info = h('div', { class: 'info' },
    h('h4', {}, !fig && tag ? h('span', { class: 'tag inline', text: tag }) : null, ex.name),
    h('p', { class: 'dose', text: dose }),
  );
  if (b != null && W.hasWeightBox(exId)) {
    const input = h('input', {
      type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0',
      value: W.workingWeight(exId, ctx.unit), 'aria-label': `${ex.name} ${WEIGHT_LABEL[ex.kind] ?? 'weight'} (${ctx.unit})`,
      oninput: (e) => {
        const v = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
        if (v !== e.target.value) e.target.value = v;
        W.setWorkingWeight(exId, v, ctx.unit);
        ctx.refreshSetWeights?.(exId);
        onWeight?.();
      },
      onfocus: (e) => e.target.select(),
    });
    info.append(h('label', { class: 'wt' }, h('span', { class: 'wl', text: WEIGHT_LABEL[ex.kind] ?? 'Weight' }), input, h('span', { text: ctx.unit })));
  }
  const last = b != null ? lastTimeText(exId, ctx.unit) : null;
  const lastLine = last || (b != null && ctx.live)
    ? h('p', { class: 'last' },
        last ?? '',
        ctx.live && itemIdx != null
          ? h('button', { type: 'button', class: 'linkish', onclick: () => pickExercise({ title: `Swap ${ex.name}`, onPick: (id) => W.swapInSession(b, itemIdx, id) }) }, icon('swap', 14), 'Swap')
          : null,
      )
    : null;
  return h('article', { class: 'ex' },
    h('div', { class: 'exin' + (fig ? '' : ' nofig') },
      fig ? h('div', { class: 'pic' }, fig, tag ? h('span', { class: 'tag', text: tag }) : null) : null,
      info,
      lastLine,
    ),
  );
}

// ---- Steps -----------------------------------------------------------------------

function warmStep(ctx, blk) {
  const first = ctx.day.blocks.find((x) => x.kind === 'lift');
  const a1 = first?.items[0];
  const a2 = first?.items[1];
  const rampBody = h('tbody');
  const hint = h('p', { class: 'hint' });
  const drawRamp = () => {
    clear(rampBody);
    if (!a1) return;
    for (const r of W.rampSets(a1, ctx.unit)) {
      rampBody.append(h('tr', {}, h('td', { text: r.label }), h('td', { class: 'r', text: `× ${r.reps}` }), h('td', { class: 'r', text: r.weight })));
    }
    const w = W.workingWeight(a1, ctx.unit);
    hint.textContent = w ? `Based on ${w} ${ctx.unit} for ${W.nameOf(a1)}.` : `Enter your ${W.nameOf(a1)} working weight in the superset below to fill these in.`;
  };
  drawRamp();
  ctx.redrawRamp = drawRamp;
  return [
    h('h3', { text: 'Warm-up' }),
    h('div', { class: 'warm' },
      h('div', {},
        h('dl', { class: 'wsteps' },
          h('dt', { text: '0:00–1:00' }), h('dd', { text: 'Jump rope, bike, or jumping jacks.' }),
          h('dt', { text: `1:00–${fmtClock((blk.minutes ?? 5) * 60)}` }),
          h('dd', { text: a1 ? `Ramp up to your ${W.nameOf(a1)} working weight.${a2 ? ` Slip a few easy reps of ${W.nameOf(a2)} in between.` : ''}` : 'Easy movement and mobility.' }),
        ),
        a1 ? h('table', { class: 'ramp' },
          h('thead', {}, h('tr', {}, h('th', { text: 'Ramp set' }), h('th', { class: 'r', text: 'Reps' }), h('th', { class: 'r', text: 'Weight' }))),
          rampBody) : null,
        a1 ? hint : null,
      ),
      blk.primer ? exCard(ctx, blk.primer, 'Primer', '3 × 3 in the gaps between ramp sets') : null,
    ),
  ];
}

function liftStep(ctx, blk, b) {
  const labels = ctx.labels[b];
  const sets = ctx.sched.blocks[b].sets;
  const superset = blk.items.length > 1;
  const restText = fmtClock((blk.every || 240) - 45);
  const onWeight = (exId) => () => {
    if (b === ctx.day.blocks.findIndex((x) => x.kind === 'lift') && exId === blk.items[0]) ctx.redrawRamp?.();
    ctx.redrawProg?.();
  };
  const cards = blk.items.map((exId, k) =>
    exCard(ctx, exId, labels.items[k], doseText(blk.sets, blk.reps, getExercise(exId).per), { b, itemIdx: k, onWeight: onWeight(exId) }));

  const rows = h('div', { class: 'sets' });
  const choices = W.repChoices(blk.reps);
  const target = parseReps(blk.reps);
  const word = superset ? 'Round' : 'Set';
  sets.forEach((t, i) => {
    rows.append(
      h('div', { class: 'set', id: `row-${b}-${i}` },
        h('div', { class: 'st' }, h('b', { class: 't', text: fmtClock(t) }), h('span', { class: 'n', text: `${word} ${i + 1}` })),
        h('div', { class: 'lifts' }, blk.items.map((exId, k) => liftLine(ctx, b, i, exId, labels.items[k], `${word} ${i + 1}`, choices, target))),
      ),
    );
  });

  const title = superset ? `Superset: ${blk.items.map(W.nameOf).join(' + ')}` : `${labels.letter}: ${W.nameOf(blk.items[0])}`;
  const sidedItems = blk.items.filter((exId) => W.sidesOf(exId)[0]);
  let how = superset
    ? `A new round every ${fmtClock(blk.every || 240)}. Do ${labels.items[0]}, walk over, do ${labels.items[1]} right away, then rest until the next round. Each lift gets about ${restText} of rest.`
    : `One set every ${fmtClock(blk.every || 240)}, about ${restText} of rest between sets. Tap the reps you get.`;
  if (sidedItems.length) {
    how += superset
      ? ` ${sidedItems.map((exId) => labels.items[blk.items.indexOf(exId)]).join(' and ')} ${sidedItems.length > 1 ? 'are' : 'is'} one side at a time: left, then right, with a row for each.`
      : ' Each set is left, then right, with a row for each side.';
  }
  return [
    h('h3', { text: title }),
    h('p', { class: 'how', text: how }),
    superset ? h('div', { class: 'pair' }, cards) : cards[0],
    rows,
  ];
}

/** Weight box for one set. Typing a weight carries it to the later sets you haven't logged. */
function setWeightBox(ctx, b, i, exId, label, setName) {
  if (!W.hasWeightBox(exId)) return null;
  const shown = () => (ctx.live ? W.setWeight(b, i, exId, ctx.live) : W.workingWeight(exId, ctx.unit));
  const input = h('input', {
    class: 'sw', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', value: shown(),
    'aria-label': `${label} weight, ${setName.toLowerCase()} (${ctx.unit})`,
    oninput: (e) => {
      const v = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
      if (v !== e.target.value) e.target.value = v;
      if (!ctx.live) return; // saved on change, once the workout has started
      W.setSetWeight(b, i, exId, v);
      ctx.refreshSetWeights(exId);
      ctx.redrawProg?.();
    },
    onchange: async (e) => {
      if (ctx.live) {
        if (e.target.value === '') e.target.value = shown();
        return;
      }
      const v = e.target.value;
      if (!(await ensureSession(ctx.dayId))) {
        e.target.value = shown();
        return;
      }
      W.setSetWeight(b, i, exId, v);
      update(() => {});
    },
    onfocus: (e) => e.target.select(),
  });
  (ctx.setWeightInputs ??= []).push({ exId, input, shown });
  ctx.refreshSetWeights ??= (id) => {
    for (const x of ctx.setWeightInputs) if (x.exId === id && x.input !== document.activeElement) x.input.value = x.shown();
  };
  return h('label', { class: 'swl' }, input, h('span', { text: ctx.unit }));
}

/** One lift in a set: its name and weight, then a rep strip, or a left and a right strip for one-sided lifts. */
function liftLine(ctx, b, i, exId, label, setName, choices, target) {
  const weight = setWeightBox(ctx, b, i, exId, label, setName);
  const input = weight?.querySelector('input');
  const sides = W.sidesOf(exId);
  return h('div', { class: 'lift' },
    h('div', { class: 'lh' }, h('b', { text: label }), h('span', { class: 'nm', text: W.nameOf(exId) }), weight),
    sides[0]
      ? sides.map((side) => h('div', { class: 'side' },
          h('span', { class: 'sd', 'aria-hidden': 'true', title: W.SIDE_NAME[side], text: side }),
          repGroup(ctx, b, i, exId, label, choices, target, input, side)))
      : repGroup(ctx, b, i, exId, label, choices, target, input),
  );
}

function repGroup(ctx, b, i, exId, label, choices, target, weightInput, side = null) {
  const lo = target.min ?? 3;
  const hi = target.max ?? 5;
  const who = side ? `${label} ${W.SIDE_NAME[side]}` : label; // "C left"
  const group = h('div', { class: 'rp', role: 'group', 'aria-label': `${who} reps, ${i + 1}` });
  const got = () => (ctx.live ? W.loggedReps(b, i, exId, side, ctx.live) : null);
  const buttons = choices.map((v) =>
    h('button', {
      type: 'button', class: v < lo || v > hi ? 'x' : null, 'data-v': v,
      'aria-label': `${who} ${v} reps`, onclick: () => tap(v),
    }, String(v)));
  const other = h('button', { type: 'button', class: 'other', 'aria-label': `${who} other rep count`, onclick: () => askReps(who, (v) => tap(v)) });
  group.append(...buttons, other);

  const mark = () => {
    const r = got();
    buttons.forEach((btn, k) => btn.setAttribute('aria-pressed', String(choices[k] === r)));
    const custom = r != null && !choices.includes(r);
    other.setAttribute('aria-pressed', String(custom));
    other.textContent = custom ? String(r) : '…';
  };
  mark();

  // Start at 0, scrolled along only if a logged count would be out of view.
  requestAnimationFrame(() => {
    const btn = buttons[choices.indexOf(got())];
    const over = btn ? btn.offsetLeft + btn.offsetWidth + 24 - group.clientWidth : 0;
    if (over > 0) group.scrollLeft = over;
  });

  const tap = async (v) => {
    if (!ctx.live) {
      if (!(await ensureSession(ctx.dayId))) return;
      const err = W.logReps(b, i, exId, v, side);
      if (err) toast(err);
      update(() => {});
      return;
    }
    const err = W.logReps(b, i, exId, v, side);
    if (err) {
      toast(err);
      weightInput?.focus();
      return;
    }
    mark();
    ctx.refreshSetWeights?.(exId);
    ctx.redrawProg?.();
  };
  return group;
}

function askReps(label, onDone) {
  const input = h('input', { class: 'input', inputmode: 'numeric', pattern: '[0-9]*', placeholder: 'Reps', 'aria-label': 'Reps' });
  let close;
  const save_ = () => {
    const digits = input.value.replace(/\D/g, '');
    if (!digits) return toast('Enter a number of reps');
    const v = Number(digits);
    close();
    onDone(v);
  };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && save_());
  close = openSheet(`${label}: reps for this set`, h('div', { class: 'stack' },
    input,
    h('button', { class: 'btn btn-primary', onclick: save_ }, 'Log set'),
  ));
  setTimeout(() => input.focus(), 50);
}

function doneToggle(ctx, b, label) {
  if (!ctx.live) return null;
  const btn = h('button', { type: 'button', class: 'clr', 'aria-pressed': String(!!ctx.live.done[b]) });
  const draw = () => {
    const on = !!ctx.live.done[b];
    btn.setAttribute('aria-pressed', String(on));
    clear(btn).append(icon('check', 18), on ? `${label} done` : `Mark ${label.toLowerCase()} done`);
  };
  btn.addEventListener('click', () => { W.toggleDone(b); draw(); });
  draw();
  return btn;
}

function neckStep(ctx, blk, b) {
  return [
    h('h3', { text: 'Neck' }),
    h('p', { class: 'how', text: 'The neck is small and easy to tweak, so it gets holds and slow sets instead of heavy ones. Never bridge on your head or jerk the weight.' }),
    exCard(ctx, blk.item, '', `${blk.seconds ?? 90} seconds`),
    doneToggle(ctx, b, 'Neck'),
  ];
}

function cardioStep(ctx, blk, b) {
  const c = cardioFor(blk);
  const kinds = [...new Set(c.blocks.map((x) => x[1]))];
  const KN = { e: 'Easy', z: 'Steady', t: 'Tempo', h: 'Hard', s: 'All-out' };
  const H = { e: '28%', z: '52%', t: '68%', h: '82%', s: '100%' };
  const start = ctx.sched.blocks[b].cardioStart;
  const total = c.total;
  const axis = Array.from({ length: 5 }, (_, i) => h('span', { text: fmtClock(start + (total * i) / 4) }));
  return [
    h('h3', { text: `Cardio: ${c.name}${c.machine ? ` · ${c.machine.name}` : ''}` }),
    h('p', { class: 'how', text: c.how }),
    h('div', { class: 'key' }, kinds.map((k) => h('span', {}, h('i', { class: k }), KN[k]))),
    h('div', { class: 'prof', role: 'img', 'aria-label': `Effort over the ${Math.round(total / 60)} minutes` },
      c.blocks.map(([sec, k]) => h('span', { class: `pb ${k}`, style: { '--h': H[k], '--d': String(sec) } }))),
    h('div', { class: 'pax' }, axis),
    h('ul', {}, c.cues.map((x) => h('li', { text: x }))),
    doneToggle(ctx, b, 'Cardio'),
  ];
}

const allSame = (arr) => arr.every((v) => v === arr[0]);

function doneStep(ctx) {
  const box = h('div', { class: 'prog' });
  const hasLifts = ctx.day.blocks.some((x) => x.kind === 'lift');
  const draw = () => {
    clear(box);
    if (!ctx.live) {
      box.append(h('p', { class: 'how', text: hasLifts
        ? 'Press Start, then tap the reps you get (0 for a missed set). Your progression notes for next time show up here.'
        : 'Press Start and the clock beeps at every change of pace. Mark the cardio done, then finish to save it to your history.' }));
      return;
    }
    for (const x of W.liftResults(ctx.live)) {
      const w = W.workingWeight(x.exId, ctx.unit);
      const inc = W.incFor(x.exId, ctx.unit);
      const hit = allSame(x.reps) ? `All ${x.reps[0]}s` : `Every set hit ${parseReps(x.target).max ?? 5}+`;
      const earned = W.earnedIncrease(x, ctx.unit);
      let vd;
      let up = false;
      if (x.verdict.status === 'incomplete') vd = x.sided ? `${x.verdict.logged} of ${x.verdict.sets} logged (${x.sets} sets × left and right)` : `${x.verdict.logged} of ${x.sets} sets logged`;
      else if (x.verdict.status !== 'up') vd = `Same weight next time${w !== '' ? ` (${w} ${ctx.unit})` : ''}, and beat these reps.`;
      else if (!W.hasWeightBox(x.exId) || !inc) {
        up = true;
        vd = 'All reps hit. Make it harder next time.';
      } else if (earned) {
        up = true;
        vd = `${hit}. Add ${inc} ${ctx.unit} next time${earned.from ? ` (${fmtWeight(earned.from)} → ${fmtWeight(earned.to)} ${ctx.unit})` : ''}.`;
      } else vd = `${hit}, but the weight changed between sets, so it stays at ${w !== '' ? `${w} ${ctx.unit}` : 'the same weight'}.`;
      box.append(h('div', { class: 'pr' },
        h('b', { text: `${x.slot}: ${W.nameOf(x.exId)}` }),
        h('span', { class: 'rr', text: fmtReps(x.cells) }),
        h('span', { class: 'vd' + (up ? ' up' : ''), text: vd }),
      ));
    }
  };
  draw();
  ctx.redrawProg = draw;
  return [
    h('h3', { text: 'Done' }),
    ctx.live ? h('p', { class: 'how', text: hasLifts
      ? 'Here’s what to do next session, based on the reps you tapped. Finishing saves the workout and moves up any weights you earned.'
      : 'Finishing saves this session to your history.' }) : null,
    box,
    ctx.live ? h('div', { class: 'row wrap', style: { marginTop: '14px' } },
      h('button', { type: 'button', class: 'go-btn', onclick: () => finishFlow() }, icon('check'), 'Finish & save'),
      h('button', { type: 'button', class: 'clr', onclick: () => discardFlow() }, 'Discard'),
    ) : null,
  ];
}

// ---- Finish / discard (also used by the clock bar menu) ----------------------------

export async function finishFlow() {
  const a = getState().active;
  if (!a) return;
  const n = W.loggedSetCount(a);
  if (!n && !W.doneCount(a)) {
    const msg = a.day.blocks.some((x) => x.kind === 'lift')
      ? 'You haven’t logged any sets yet. Discard this workout instead?'
      : 'Nothing is marked done yet. Mark the cardio done to save it, or discard this workout.';
    if (await confirmDialog(msg, { title: 'Nothing logged', ok: 'Discard', danger: true })) {
      W.discardSession();
    }
    return;
  }
  const missing = W.liftResults(a).reduce((m, x) => m + x.reps.filter((r) => r == null).length, 0);
  const ok = await confirmDialog(
    missing ? `${missing} set${missing === 1 ? '' : 's'} have no reps logged and won’t be saved.` : 'Saves this workout to your history and moves up any weights you earned.',
    { title: 'Finish workout?', ok: 'Finish & save' },
  );
  if (!ok) return;
  location.hash = `#/summary/${a.id}`;
  W.finishSession();
}

export async function discardFlow() {
  if (!getState().active) return;
  if (await confirmDialog('Everything logged in this workout will be lost.', { title: 'Discard workout?', ok: 'Discard', danger: true })) {
    W.discardSession();
  }
}

