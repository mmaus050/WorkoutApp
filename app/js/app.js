// Entry point: routing, tab bar, theme, rest timer bar, wake lock, service worker.

import { h, clear, icon, fmtClock } from './dom.js';
import { getState, subscribe, requestPersistence } from './store.js';
import { adjustRest, clearRest } from './workout.js';
import * as train from './views/train.js';
import * as session from './views/session.js';
import * as historyView from './views/history.js';
import * as progress from './views/progress.js';
import * as plan from './views/plan.js';
import * as settings from './views/settings.js';

const ROUTES = [
  { re: /^\/?$/, view: train, tab: 'train' },
  { re: /^\/workout$/, view: session, tab: 'train' },
  { re: /^\/summary\/([\w-]+)$/, view: session.summary, tab: 'train' },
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
const restRoot = document.getElementById('restbar-root');

let current = null; // { route, params, path }
let cleanup = null;

export function navigate(path, { replace = false } = {}) {
  const hash = '#' + path;
  if (replace) history.replaceState(null, '', hash);
  else if (location.hash !== hash) location.hash = hash;
  render();
}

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
  current = next;

  // The workout screen only exists while a workout is running.
  if (next.route.view === session && !getState().active) return navigate('/', { replace: true });

  const out = next.route.view.render(...next.params);
  clear(topbar);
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
  clear(viewEl).append(out.body);
  cleanup = out.cleanup ?? null;
  renderTabs(next.route.tab);
  renderRestBar();
  document.title = out.title === 'Lift Log' ? 'Lift Log' : `${out.title} · Lift Log`;
  if (samePage && keepScroll) window.scrollTo(0, y);
  else if (!samePage) window.scrollTo(0, 0);
  updateWakeLock();
}

function renderTabs(activeTab) {
  clear(tabbar);
  const live = !!getState().active;
  for (const t of TABS) {
    const href = t.id === 'train' && live ? '#/workout' : t.href;
    tabbar.append(
      h('a', { class: 'tab', href, 'aria-current': t.id === activeTab ? 'page' : null },
        icon(t.icon, 24),
        h('span', { text: t.label }),
        t.id === 'train' && live ? h('span', { class: 'live-dot', title: 'Workout in progress' }) : null,
      ),
    );
  }
}

// ---- Theme -------------------------------------------------------------------

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
export function applyTheme() {
  const pref = getState().settings.theme;
  const dark = pref === 'dark' || (pref === 'auto' && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0b0b0b' : '#f4f4f4');
}
darkQuery.addEventListener?.('change', applyTheme);

// ---- Rest timer bar (global so it survives tab switches) ---------------------

let restDoneUntil = 0;
let restSignalled = null;
let audioCtx = null;

export function unlockAudio() {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    /* no audio */
  }
}
document.addEventListener('pointerdown', unlockAudio, { capture: true });

function beep() {
  if (!getState().settings.sound || !audioCtx) return;
  const t = audioCtx.currentTime;
  [0, 0.22, 0.44].forEach((offset, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = i === 2 ? 1320 : 880;
    gain.gain.setValueAtTime(0.0001, t + offset);
    gain.gain.exponentialRampToValueAtTime(0.4, t + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t + offset);
    osc.stop(t + offset + 0.2);
  });
}

function renderRestBar() {
  const a = getState().active;
  const now = Date.now();
  const showDone = now < restDoneUntil;
  clear(restRoot);
  viewEl.classList.toggle('has-restbar', !!(a?.restEndsAt || showDone));
  if (!a) return;
  if (!a.restEndsAt && !showDone) return;

  if (showDone && !a.restEndsAt) {
    restRoot.append(
      h('div', { class: 'restbar done', role: 'status', 'aria-live': 'assertive' },
        h('div', { class: 'restbar-inner' },
          icon('timer', 24),
          h('strong', { class: 'grow', text: 'Rest over — next set!' }),
          h('button', { class: 'btn btn-sm', onclick: () => { restDoneUntil = 0; renderRestBar(); } }, 'OK'),
        ),
      ),
    );
    return;
  }

  const left = Math.max(0, (a.restEndsAt - now) / 1000);
  restRoot.append(
    h('div', { class: 'restbar', role: 'timer', 'aria-label': 'Rest timer' },
      h('div', { class: 'restbar-inner' },
        h('div', { class: 'restbar-fill', id: 'rest-fill', style: { width: `${(1 - left / (a.restTotal || 1)) * 100}%` } }),
        h('div', { class: 'grow' },
          h('div', { class: 'small muted', text: 'Rest' }),
          h('div', { class: 'rest-time', id: 'rest-time', text: fmtClock(left) }),
        ),
        h('button', { class: 'btn btn-sm', 'aria-label': 'Subtract 15 seconds', onclick: () => adjustRest(-15) }, '−15'),
        h('button', { class: 'btn btn-sm', 'aria-label': 'Add 15 seconds', onclick: () => adjustRest(15) }, '+15'),
        h('button', { class: 'btn btn-sm btn-primary', onclick: () => clearRest() }, 'Skip'),
      ),
    ),
  );
}

function tick() {
  const a = getState().active;
  if (a?.restEndsAt) {
    const left = (a.restEndsAt - Date.now()) / 1000;
    if (left <= 0) {
      if (restSignalled !== a.restEndsAt) {
        restSignalled = a.restEndsAt;
        beep();
        navigator.vibrate?.([250, 120, 250]);
        restDoneUntil = Date.now() + 6000;
      }
      clearRest();
      return;
    }
    const timeEl = document.getElementById('rest-time');
    const fillEl = document.getElementById('rest-fill');
    if (timeEl) timeEl.textContent = fmtClock(left);
    if (fillEl) fillEl.style.width = `${(1 - left / (a.restTotal || 1)) * 100}%`;
  } else if (restDoneUntil && Date.now() > restDoneUntil) {
    restDoneUntil = 0;
    renderRestBar();
  }
  current?.route.view.tick?.();
}
setInterval(tick, 250);

// ---- Keep the screen awake during a workout ----------------------------------

let wakeLock = null;
async function updateWakeLock() {
  const want = !!getState().active && getState().settings.keepAwake && document.visibilityState === 'visible';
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

subscribe(() => {
  applyTheme();
  render({ keepScroll: true });
});
window.addEventListener('hashchange', () => render());
applyTheme();
render();
requestPersistence();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker failed', err));
}
