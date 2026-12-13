// Small DOM + formatting helpers. All text goes in via textContent, never innerHTML.

const PROPS = new Set(['value', 'checked', 'disabled', 'selected', 'hidden', 'type']);

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  applyProps(el, props);
  append(el, children);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function s(tag, attrs, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  applyProps(el, attrs, true);
  append(el, children);
  return el;
}

function applyProps(el, props, svg = false) {
  if (!props) return;
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [prop, val] of Object.entries(v)) {
        if (prop.startsWith('--')) el.style.setProperty(prop, val);
        else el.style[prop] = val;
      }
    }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (!svg && PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

// ---- Icons (inline SVG, stroke = currentColor) ------------------------------

const ICONS = {
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 3',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  check: 'M20 6 9 17l-5-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  x: 'M18 6 6 18M6 6l12 12',
  up: 'M18 15l-6-6-6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  more: 'M12 6h.01M12 12h.01M12 18h.01',
  play: 'M7 4v16l13-8z',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  swap: 'M7 16V4M7 4 3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z',
  timer: 'M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 10v4l2 2M9 2h6',
  arrowUp: 'M12 19V5M5 12l7-7 7 7',
};

export function icon(name, size = 20) {
  return s(
    'svg',
    {
      class: 'icon',
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    s('path', { d: ICONS[name] }),
  );
}

// ---- Formatting -------------------------------------------------------------

export function fmtNum(n, digits = 0) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtCompact(n) {
  if (Math.abs(n) >= 10000) return Number(n).toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 });
  return fmtNum(n);
}

export function fmtWeight(w) {
  return fmtNum(w, 1);
}

export function fmtDate(t, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(t).toLocaleDateString(undefined, opts);
}

export function fmtShortDate(t) {
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function fmtClock(totalSec) {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function fmtDuration(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

export function fmtAgo(days) {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return `${Math.round(days / 7)} weeks ago`;
}

/** "185×5" / "×12" / "45s" depending on exercise type. */
export function fmtSet(set, type, unit) {
  const w = Number(set.w) || 0;
  if (type === 'time') return w ? `${fmtWeight(w)} ${unit} · ${set.r}s` : `${set.r}s`;
  if (type === 'bodyweight') return w ? `+${fmtWeight(w)}×${set.r}` : `BW×${set.r}`;
  return `${fmtWeight(w)}×${set.r}`;
}

/** Sets grouped by side ([['L', sets], ['R', sets]]) when they were logged left and right, else [[null, sets]]. */
export function sideGroups(sets) {
  if (!sets.some((x) => x.side)) return [[null, sets]];
  return ['L', 'R'].map((k) => [k, sets.filter((x) => x.side === k)]).filter(([, list]) => list.length);
}

const sided = (sets, each, sep) => sideGroups(sets).map(([k, list]) => (k ? `${k} ` : '') + list.map(each).join(sep)).join(' · ');

/** Reps per set: "5 5 4", or "L 5 5 4 · R 5 4 4" for a lift done one side at a time. Unlogged sets show "–". */
export function fmtReps(sets) {
  return sided(sets, (x) => x.r ?? '–', ' ');
}

/** "185×5, 175×5", or "L 53×5, 53×4 · R 53×5, 53×5" for a lift done one side at a time. */
export function fmtSetList(sets, type, unit) {
  return sided(sets, (x) => fmtSet(x, type, unit), ', ');
}

// ---- Overlays ---------------------------------------------------------------

/** Bottom sheet. Returns a close() function. */
export function openSheet(title, body, { onClose, full = false } = {}) {
  const prevFocus = document.activeElement;
  const close = () => {
    backdrop.classList.remove('open');
    setTimeout(() => backdrop.remove(), 180);
    document.removeEventListener('keydown', onKey);
    prevFocus?.focus?.();
    onClose?.();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  const sheet = h(
    'div',
    { class: 'sheet' + (full ? ' sheet-full' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' },
      h('h2', { text: title }),
      h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: close }, icon('x')),
    ),
    h('div', { class: 'sheet-body' }, body),
  );
  const backdrop = h('div', { class: 'backdrop', onclick: (e) => e.target === backdrop && close() }, sheet);
  document.body.append(backdrop);
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  return close;
}

export function confirmDialog(message, { title = 'Are you sure?', ok = 'OK', danger = false } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const close = openSheet(
      title,
      h('div', { class: 'stack' },
        h('p', { class: 'muted', text: message }),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => close() }, 'Cancel'),
          h('button', { class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), onclick: () => { result = true; close(); } }, ok),
        ),
      ),
      { onClose: () => resolve(result) },
    );
  });
}

let toastTimer;
export function toast(message) {
  let el = document.getElementById('toast');
  if (!el) {
    el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}
