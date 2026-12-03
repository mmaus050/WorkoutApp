// Lightweight SVG charts (no libraries, works offline).
// Colors come from CSS custom properties via classes (see .viz-* in app.css).

import { h, s, clear, fmtShortDate } from './dom.js';

function niceStep(range, count) {
  const raw = range / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return nice * mag;
}

export function niceTicks(min, max, count = 4) {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const step = niceStep(max - min, count);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

function tickLabel(v) {
  if (Math.abs(v) >= 10000) return v.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 });
  return v.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

/** Re-draw on container resize. `draw(width)` returns the SVG. */
function mount(wrapper, draw) {
  let lastW = 0;
  const render = () => {
    const w = Math.round(wrapper.clientWidth);
    if (!w || w === lastW) return;
    lastW = w;
    const svg = draw(w);
    const old = wrapper.querySelector('svg');
    if (old) old.replaceWith(svg);
    else wrapper.prepend(svg);
  };
  if ('ResizeObserver' in window) new ResizeObserver(render).observe(wrapper);
  requestAnimationFrame(render);
}

function tooltipEl() {
  return h('div', { class: 'viz-tip', role: 'presentation' });
}

function showTip(tip, wrapper, x, y, value, label, sub) {
  clear(tip);
  tip.append(h('strong', { text: value }), h('span', { text: label }));
  if (sub) tip.append(h('span', { text: sub }));
  tip.style.display = 'block';
  const ww = wrapper.clientWidth;
  const tw = tip.offsetWidth;
  const left = Math.min(Math.max(4, x - tw / 2), ww - tw - 4);
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(0, y - tip.offsetHeight - 12)}px`;
}

/**
 * Single-series line chart.
 * points: [{ x: timestamp, y: number, sub?: string }]
 * format: (y) => string for values
 */
export function lineChart({ points, format = tickLabel, ariaLabel = 'Chart', height = 220 }) {
  const tip = tooltipEl();
  const wrapper = h('div', { class: 'viz', style: { height: `${height}px` } }, tip);
  if (!points.length) return wrapper;

  mount(wrapper, (W) => {
    const ys = points.map((p) => p.y);
    const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 4);
    const y0 = ticks[0];
    const y1 = ticks[ticks.length - 1];
    const endText = format(points[points.length - 1].y);
    const m = {
      top: 16,
      right: Math.max(16, endText.length * 7.5 + 14),
      bottom: 26,
      left: Math.max(...ticks.map((t) => tickLabel(t).length)) * 7 + 12,
    };
    const iw = W - m.left - m.right;
    const ih = height - m.top - m.bottom;
    const x0 = points[0].x;
    const x1 = points[points.length - 1].x;
    const X = (x) => m.left + (x1 === x0 ? iw / 2 : ((x - x0) / (x1 - x0)) * iw);
    const Y = (y) => m.top + ih - ((y - y0) / (y1 - y0 || 1)) * ih;

    const svg = s('svg', {
      width: W,
      height,
      viewBox: `0 0 ${W} ${height}`,
      role: 'img',
      'aria-label': ariaLabel,
      tabindex: 0,
      class: 'viz-svg',
    });

    // Grid + y ticks
    for (const t of ticks) {
      const y = Y(t);
      svg.append(
        s('line', { class: t === y0 ? 'viz-axis' : 'viz-grid', x1: m.left, x2: W - m.right, y1: y, y2: y }),
        s('text', { class: 'viz-tick', x: m.left - 8, y: y + 4, 'text-anchor': 'end' }, tickLabel(t)),
      );
    }

    // X labels: first and last (and middle when there is room)
    const xl = [points[0]];
    if (points.length > 2 && iw > 220) xl.push(points[Math.floor(points.length / 2)]);
    if (points.length > 1) xl.push(points[points.length - 1]);
    xl.forEach((p, i) => {
      const anchor = points.length === 1 ? 'middle' : i === 0 ? 'start' : i === xl.length - 1 ? 'end' : 'middle';
      svg.append(s('text', { class: 'viz-tick', x: X(p.x), y: height - 6, 'text-anchor': anchor }, fmtShortDate(p.x)));
    });

    const coords = points.map((p) => [X(p.x), Y(p.y)]);
    const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
    if (coords.length > 1) {
      const base = Y(y0);
      const area = `${line}L${coords[coords.length - 1][0].toFixed(1)},${base}L${coords[0][0].toFixed(1)},${base}Z`;
      svg.append(s('path', { class: 'viz-area', d: area }), s('path', { class: 'viz-line', d: line }));
    }

    const showDots = points.length <= 24;
    coords.forEach(([x, y], i) => {
      if (showDots || i === coords.length - 1) svg.append(s('circle', { class: 'viz-dot', cx: x, cy: y, r: 4 }));
    });

    // Direct label at the end of the line
    const [ex, ey] = coords[coords.length - 1];
    svg.append(s('text', { class: 'viz-label', x: ex + 8, y: ey + 4 }, endText));

    // Hover / touch layer: crosshair snaps to the nearest point
    const cross = s('line', { class: 'viz-cross', y1: m.top, y2: m.top + ih, x1: 0, x2: 0, visibility: 'hidden' });
    const focusDot = s('circle', { class: 'viz-dot viz-dot-focus', r: 6, cx: 0, cy: 0, visibility: 'hidden' });
    svg.append(cross, focusDot);

    let active = -1;
    const select = (i) => {
      active = i;
      const [cx, cy] = coords[i];
      const p = points[i];
      cross.setAttribute('x1', cx);
      cross.setAttribute('x2', cx);
      cross.setAttribute('visibility', 'visible');
      focusDot.setAttribute('cx', cx);
      focusDot.setAttribute('cy', cy);
      focusDot.setAttribute('visibility', 'visible');
      showTip(tip, wrapper, cx, cy, format(p.y), fmtShortDate(p.x), p.sub);
    };
    const hide = () => {
      active = -1;
      cross.setAttribute('visibility', 'hidden');
      focusDot.setAttribute('visibility', 'hidden');
      tip.style.display = 'none';
    };
    const nearest = (evt) => {
      const r = svg.getBoundingClientRect();
      const px = evt.clientX - r.left;
      let best = 0;
      coords.forEach(([x], i) => {
        if (Math.abs(x - px) < Math.abs(coords[best][0] - px)) best = i;
      });
      return best;
    };
    svg.addEventListener('pointermove', (e) => select(nearest(e)));
    svg.addEventListener('pointerdown', (e) => select(nearest(e)));
    svg.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hide());
    svg.addEventListener('blur', hide);
    svg.addEventListener('focus', () => select(points.length - 1));
    svg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') select(Math.max(0, (active < 0 ? points.length : active) - 1));
      else if (e.key === 'ArrowRight') select(Math.min(points.length - 1, active + 1));
      else if (e.key === 'Escape') hide();
      else return;
      e.preventDefault();
    });
    return svg;
  });
  return wrapper;
}

/**
 * Single-series column chart.
 * bars: [{ label: string, value: number, tip?: string }]
 */
export function columnChart({ bars, format = tickLabel, ariaLabel = 'Chart', height = 170 }) {
  const tip = tooltipEl();
  const wrapper = h('div', { class: 'viz', style: { height: `${height}px` } }, tip);
  if (!bars.length) return wrapper;

  mount(wrapper, (W) => {
    const max = Math.max(1, ...bars.map((b) => b.value));
    const ticks = niceTicks(0, max, 3);
    const top = ticks[ticks.length - 1];
    const m = { top: 18, right: 8, bottom: 24, left: Math.max(...ticks.map((t) => tickLabel(t).length)) * 7 + 12 };
    const iw = W - m.left - m.right;
    const ih = height - m.top - m.bottom;
    const band = iw / bars.length;
    const bw = Math.min(24, band - 4);
    const Y = (v) => m.top + ih - (v / top) * ih;
    const base = Y(0);

    const svg = s('svg', { width: W, height, viewBox: `0 0 ${W} ${height}`, role: 'img', 'aria-label': ariaLabel, class: 'viz-svg' });
    for (const t of ticks) {
      svg.append(
        s('line', { class: t === 0 ? 'viz-axis' : 'viz-grid', x1: m.left, x2: W - m.right, y1: Y(t), y2: Y(t) }),
        s('text', { class: 'viz-tick', x: m.left - 8, y: Y(t) + 4, 'text-anchor': 'end' }, tickLabel(t)),
      );
    }

    const labelIdx = new Set([0, Math.floor((bars.length - 1) / 2), bars.length - 1]);
    bars.forEach((b, i) => {
      const cx = m.left + band * i + band / 2;
      const x = cx - bw / 2;
      if (b.value > 0) {
        const y = Y(b.value);
        const r = Math.min(4, (base - y) / 2, bw / 2);
        // Rounded data-end, square at the baseline.
        const d = `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${base}Z`;
        svg.append(s('path', { class: 'viz-bar', d }));
      }
      if (i === bars.length - 1 && b.value > 0) {
        svg.append(s('text', { class: 'viz-label', x: cx, y: Y(b.value) - 6, 'text-anchor': 'middle' }, format(b.value)));
      }
      if (labelIdx.has(i)) {
        svg.append(s('text', { class: 'viz-tick', x: cx, y: height - 6, 'text-anchor': 'middle' }, b.label));
      }
      // Hit target: the whole band, taller than the mark.
      const hit = s('rect', { class: 'viz-hit', x: cx - band / 2, y: m.top, width: band, height: ih, tabindex: 0 });
      const show = () => {
        svg.querySelectorAll('.viz-bar-hover').forEach((n) => n.classList.remove('viz-bar-hover'));
        hit.classList.add('viz-bar-hover');
        showTip(tip, wrapper, cx, Y(b.value), format(b.value), b.tip ?? b.label);
      };
      hit.addEventListener('pointerenter', show);
      hit.addEventListener('pointerdown', show);
      hit.addEventListener('focus', show);
      hit.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') tip.style.display = 'none';
      });
      hit.addEventListener('blur', () => (tip.style.display = 'none'));
      svg.append(hit);
    });
    return svg;
  });
  return wrapper;
}
