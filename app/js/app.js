// Entry point: routing, tab bar, theme, the session clock bar, wake lock, service worker.

import { h, clear, icon, openSheet } from './dom.js';
import { getState, subscribe, requestPersistence, update, activePlan } from './store.js';
import { schedule, currentEvent, fmtClock } from './schedule.js';
import * as W from './workout.js';
import * as train from './views/train.js';
import * as summary from './views/summary.js';
import * as historyView from './views/history.js';
import * as progress from './views/progress.js';
import * as plan from './views/plan.js';
import * as settings from './views/settings.js';

const ROUTES = [
  { re: /^\/?$/, view: train, tab: 'train' },
  { re: /^\/day\/([\w-]+)$/, view: train, tab: 'train' },
  { re: /^\/summary\/([\w-]+)$/, view: summary, tab: 'train' },
  { re: /^\/history$/, view: historyView, tab: 'history' },
  { re: /^\/history\/([\w-]+)$/, view: historyView.detail, tab: 'history' },
  { re: /^\/progress(?:\/([\w-]+))?$/, view: progress, tab: 'progress' },
  { re: /^\/plan$/, view: plan, tab: 'plan' },
  { re: /^\/plan\/([\w-]+)$/, view: plan.day, tab: 'plan' },
  { re: /^\/settings$/, view: settings, tab: 'settings' },
];

const TABS = [
  { id: 'train', label: 'Train', icon: 'dumbbell', href: '#/' },
  { id: 'history', label: 'History', icon: 'history', href: '#/history' },
  { id: 'progress', label: 'Progress', icon: 'chart', href: '#/progress' },
  { id: 'plan', label: 'Plan', icon: 'list', href: '#/plan' },
  { id: 'settings', label: 'Settings', icon: 'gear', href: '#/settings' },
];

const topbar = document.getElementById('topbar');
const viewEl = document.getElementById('view');
const tabbar = document.getElementById('tabbar');

let current = null; // { route, params, path, out }
let cleanup = null;

function parse() {
  const path = decodeURIComponent(location.hash.replace(/^#/, '')) || '/';
  for (const route of ROUTES) {
    const m = path.match(route.re);
    if (m) return { route, params: m.slice(1), path };
  }
  return { route: ROUTES[0], params: [], path: '/' };
}

function render({ keepScroll = false } = {}) {
  const next = parse();
  const samePage = current && current.path === next.path;
  const y = window.scrollY;
  cleanup?.();
  cleanup = null;

  const out = next.route.view.render(...next.params);
  current = { ...next, out };
  topbar.hidden = !!out.bare;
  viewEl.classList.toggle('bare', !!out.bare);
  clear(topbar);
  if (!out.bare) {
    topbar.append(
      ...[
        out.back ? h('a', { class: 'icon-btn', href: out.back, 'aria-label': 'Back' }, icon('left', 24)) : null,
        h('div', { class: 'grow' },
          h('h1', { text: out.title }),
          out.sub ? h('div', { class: 'sub' }, out.sub) : null,
        ),
        ...(out.actions ?? []),
      ].filter(Boolean),
    );
  }
  clear(viewEl).append(out.body);
  cleanup = out.cleanup ?? null;
  document.body.dataset.plate = out.plate ?? getState().active?.plate ?? 'black';
  renderTabs(next.route.tab);
  document.title = out.title ? `${out.title} · Lift Log` : 'Lift Log';
  if (samePage && keepScroll) window.scrollTo(0, y);
  else if (!samePage) window.scrollTo(0, 0);
  tick();
  updateWakeLock();
}

function renderTabs(activeTab) {
  clear(tabbar);
  const live = !!getState().active;
  for (const t of TABS) {
    tabbar.append(
      h('a', { class: 'tab', href: t.href, 'aria-current': t.id === activeTab ? 'page' : null },
        icon(t.icon, 24),
        h('span', { text: t.label }),
        t.id === 'train' && live ? h('span', { class: 'live-dot', title: 'Workout in progress' }) : null,
      ),
    );
  }
}

// ---- Theme -------------------------------------------------------------------

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const pref = getState().settings.theme;
  const dark = pref === 'dark' || (pref === 'auto' && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#131416' : '#ffffff');
}
darkQuery.addEventListener?.('change', applyTheme);

// ---- Sound -------------------------------------------------------------------

let audioCtx = null;
function unlockAudio() {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    /* no audio */
  }
}
document.addEventListener('pointerdown', unlockAudio, { capture: true });

function beep(n) {
  if (!getState().settings.sound || !audioCtx) return;
  try {
    const t0 = audioCtx.currentTime;
    for (let i = 0; i < n; i++) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const s = t0 + i * 0.22;
      o.frequency.value = 880;
      o.connect(g).connect(audioCtx.destination);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.35, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.start(s);
      o.stop(s + 0.18);
    }
  } catch {
    /* ignore */
  }
}

// ---- Clock bar ---------------------------------------------------------------

const go = h('button', { type: 'button', class: 'go', id: 'go' }, 'Start');
const clk = h('div', { class: 'clock', id: 'clk', role: 'timer', 'aria-label': 'Session clock' }, '0:00');
const nowEl = h('span', { id: 'now' });
const nxtEl = h('span', { id: 'nxt' });
const find = h('button', { type: 'button', class: 'nn', id: 'find', title: 'Scroll to the current set' }, nowEl, nxtEl);
const menuBtn = h('button', { type: 'button', class: 'sm', 'aria-label': 'Workout options' }, icon('more', 22));
const bar = h('div', { class: 'bar', id: 'bar', hidden: true }, go, clk, find, menuBtn);
document.getElementById('clockbar-root').append(bar);

/** The session the bar is about: the live one, or the day on screen. */
function barContext() {
  const a = getState().active;
  if (a) return { a, day: a.day, sched: W.sessionSchedule(a) };
  const dayId = current?.out.dayId;
  const day = dayId && activePlan().days.find((d) => d.id === dayId);
  return day ? { a: null, day, sched: schedule(day, W.nameOf) } : null;
}

go.addEventListener('click', async () => {
  unlockAudio();
  const a = getState().active;
  if (!a) {
    const dayId = current?.out.dayId;
    if (dayId && (await train.ensureSession(dayId, { run: true }))) beep(1);
    return;
  }
  const e = W.clockMs(a) / 1000;
  if (!a.clock.run && e >= W.sessionSchedule(a).total) return;
  if (!a.clock.run && e === 0) beep(1);
  W.toggleClock();
});

find.addEventListener('click', () => {
  const a = getState().active;
  if (a && current?.out.dayId !== a.dayId) {
    location.hash = `#/day/${a.dayId}`;
  }
  setTimeout(() => scrollToCurrent(), 60);
});

menuBtn.addEventListener('click', () => {
  const a = getState().active;
  let close;
  const st = getState().settings;
  const toggle = (key, label) => h('label', { class: 'toggle' },
    h('span', { class: 'strong', text: label }),
    h('input', { type: 'checkbox', checked: st[key], onchange: (e) => update((s) => { s.settings[key] = e.target.checked; }) }),
  );
  close = openSheet(a ? `${a.dayName} workout` : 'Session clock', h('div', { class: 'stack' },
    toggle('sound', 'Beep when each set is due'),
    toggle('autoScroll', 'Scroll to the current set'),
    a ? h('button', { class: 'btn', onclick: () => { close(); W.restartClock(); } }, 'Reset the clock to 0:00') : null,
    a ? h('button', { class: 'btn btn-primary', onclick: () => { close(); train.finishFlow(); } }, icon('check'), 'Finish & save') : null,
    a ? h('button', { class: 'btn btn-ghost danger', onclick: () => { close(); train.discardFlow(); } }, 'Discard workout') : null,
  ));
});

function scrollToCurrent() {
  const t = document.querySelector('.set.on') || document.querySelector('.step.on');
  t?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

let lastI = -2;
let lastSession = null;

function tick() {
  const c = barContext();
  const onTrain = current?.route.view === train;
  bar.hidden = !c || (!c.a && !onTrain);
  document.documentElement.classList.toggle('has-bar', !bar.hidden);
  if (bar.hidden) return;

  const { a, sched } = c;
  let e = a ? W.clockMs(a) / 1000 : 0;
  const run = !!a?.clock.run;
  if (a && run && e >= sched.total) {
    beep(3);
    W.stopClockAt(sched.total * 1000);
    return;
  }
  e = Math.min(e, sched.total);
  const ev = sched.events;
  const i = currentEvent(ev, e);
  const started = e > 0 || run;
  const here = !!a && current?.out.dayId === a.dayId;

  clk.textContent = fmtClock(Math.floor(e));
  go.textContent = run ? 'Pause' : e >= sched.total ? 'Done' : e > 0 ? 'Resume' : 'Start';
  nowEl.textContent = started ? `${here ? '' : `${a.dayName} session: `}${ev[i].l}` : a ? 'Press Start when you begin your warm-up.' : 'Press Start as you begin your warm-up.';
  const nx = ev[i + 1];
  nxtEl.textContent = nx ? `Next at ${fmtClock(nx.t)}: ${nx.l}${started ? ` (in ${fmtClock(Math.ceil(nx.t - e))})` : ''}` : '';

  if (a?.id !== lastSession) {
    lastSession = a?.id ?? null;
    lastI = -2;
  }
  if (lastI === -2 || i < lastI) lastI = i;
  else if (i > lastI) {
    lastI = i;
    if (run && ev[i].b && e - ev[i].t < 3) {
      beep(ev[i].done ? 3 : 2);
      navigator.vibrate?.(ev[i].done ? [300, 120, 300, 120, 300] : [250, 120, 250]);
      if (here && getState().settings.autoScroll) requestAnimationFrame(scrollToCurrent);
    }
  }

  const on = started && here;
  document.querySelectorAll('.step').forEach((s) => s.classList.toggle('on', on && s.id === `st-${ev[i].block}`));
  document.querySelectorAll('.set').forEach((s) => s.classList.toggle('on', on && ev[i].set != null && s.id === `row-${ev[i].block}-${ev[i].set}`));
  const ph = document.getElementById('ph');
  if (ph) {
    ph.hidden = !on;
    ph.style.left = `${(e / sched.total) * 100}%`;
  }
}
setInterval(tick, 250);

// ---- Keep the screen awake while the clock runs ------------------------------

let wakeLock = null;
async function updateWakeLock() {
  const a = getState().active;
  const want = !!a?.clock.run && getState().settings.keepAwake && document.visibilityState === 'visible';
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    } else if (!want && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}
document.addEventListener('visibilitychange', () => {
  updateWakeLock();
  if (document.visibilityState === 'visible') tick();
});

// ---- Boot --------------------------------------------------------------------

if (location.hash === '#/workout') history.replaceState(null, '', '#/');
subscribe(() => {
  applyTheme();
  render({ keepScroll: true });
});
window.addEventListener('hashchange', () => render());
applyTheme();
render();
requestPersistence();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // When an update takes over, reload once so the new version shows right away.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker failed', err));
}
