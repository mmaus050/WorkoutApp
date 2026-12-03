// Animated side-view lifter figures, built from joint angles (ported from the
// "Strength & Power Plan" page). Each figure eases between a start pose (drawn as a
// faint ghost) and the other end of the rep. Markup here is numbers only — no user text.

const LEN = { nk: 15, to: 46, ua: 26, fa: 24, th: 33, sn: 31, ft: 12 };
const E = [['hp', 'sh', 'to'], ['sh', 'hd', 'nk'], ['sh', 'sN', 'oN'], ['sh', 'sF', 'oF'], ['sN', 'el', 'ua'], ['el', 'wr', 'fa'], ['sF', 'el2', 'ua2'], ['el2', 'wr2', 'fa2'], ['hp', 'hN', 'hN'], ['hp', 'hF', 'hF'], ['hN', 'kn', 'th'], ['kn', 'an', 'sn'], ['an', 'toe', 'ft'], ['hF', 'kn2', 'th2'], ['kn2', 'an2', 'sn2'], ['an2', 'toe2', 'ft2']];
const KEYS = ['to', 'nk', 'ua', 'fa', 'ua2', 'fa2', 'th', 'sn', 'ft', 'th2', 'sn2', 'ft2'];
const R = Math.PI / 180;
const f1 = (n) => Math.round(n * 10) / 10;

function full(P) {
  const a = {};
  const s = {};
  for (const k of KEYS) {
    const b = k.replace('2', '');
    a[k] = P.a[k] ?? P.a[b] ?? 0;
    s[k] = (P.s && (P.s[k] ?? P.s[b])) ?? 1;
  }
  return { root: P.root, at: P.at, a, s, w: P.w || 0, hw: P.hw || 0, front: !!P.front };
}
function vec(k, F) {
  if (k === 'oN') return [F.w, 0];
  if (k === 'oF') return [-F.w, 0];
  if (k === 'hN') return [F.hw, 0];
  if (k === 'hF') return [-F.hw, 0];
  const b = k.replace('2', '');
  const L = LEN[b] * F.s[k];
  const g = F.a[k] * R;
  return [L * Math.cos(g), L * Math.sin(g)];
}
function fk(F) {
  const J = { [F.root]: F.at.slice() };
  for (let i = 0; i < 8; i++) {
    for (const [f, t, k] of E) {
      if (J[f] && !J[t]) { const v = vec(k, F); J[t] = [J[f][0] + v[0], J[f][1] + v[1]]; }
      else if (J[t] && !J[f]) { const v = vec(k, F); J[f] = [J[t][0] - v[0], J[t][1] - v[1]]; }
    }
  }
  return J;
}
function mix(A, B, u) {
  const a = {};
  const s = {};
  for (const k of KEYS) {
    const d = ((B.a[k] - A.a[k] + 540) % 360) - 180;
    a[k] = A.a[k] + d * u;
    s[k] = A.s[k] + (B.s[k] - A.s[k]) * u;
  }
  return { root: A.root, at: [A.at[0] + (B.at[0] - A.at[0]) * u, A.at[1] + (B.at[1] - A.at[1]) * u], a, s, w: A.w + (B.w - A.w) * u, hw: A.hw + (B.hw - A.hw) * u, front: A.front };
}
function body(J, F, k1, k2) {
  const L = (p, q, w, k) => `<line class="${k}" x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke-width="${w}"/>`;
  const fr = F.front;
  const kf = fr ? k1 : k2;
  let o = '';
  o += L(J.hF, J.kn2, 13, kf) + L(J.kn2, J.an2, 10, kf) + L(J.an2, J.toe2, 6.5, kf);
  if (!fr) o += L(J.sF, J.el2, 9, kf) + L(J.el2, J.wr2, 7.5, kf);
  if (fr) {
    const s = J.sh;
    const h = J.hp;
    o += `<polygon class="${k1}" stroke-width="7" points="${f1(s[0] - F.w - 4)},${f1(s[1] - 3)} ${f1(s[0] + F.w + 4)},${f1(s[1] - 3)} ${f1(h[0] + F.hw + 6)},${f1(h[1] + 3)} ${f1(h[0] - F.hw - 6)},${f1(h[1] + 3)}"/>`;
  } else o += L(J.hp, J.sh, 21, k1);
  o += L(J.sh, J.hd, 8, k1) + `<circle class="${k1}" cx="${f1(J.hd[0])}" cy="${f1(J.hd[1])}" r="9.5" stroke-width="0"/>`;
  o += L(J.hN, J.kn, 14, k1) + L(J.kn, J.an, 10.5, k1) + L(J.an, J.toe, 7, k1);
  if (fr) o += L(J.sF, J.el2, 9.5, k1) + L(J.el2, J.wr2, 8, k1);
  o += L(J.sN, J.el, 10, k1) + L(J.el, J.wr, 8.5, k1);
  return o;
}

const FIXED = new Set(['floor', 'bench', 'pad', 'post', 'pbar', 'dbar', 'box']);
function eqFixed(list) {
  return list.map((q) => {
    const [t] = q;
    if (t === 'floor') return '<line class="e-fl" x1="0" y1="160" x2="220" y2="160" stroke-width="2"/>';
    if (t === 'bench') { const [, a, b, y] = q; return `<rect class="e-met" x="${a + 8}" y="${y + 6}" width="4" height="${154 - y}"/><rect class="e-met" x="${b - 12}" y="${y + 6}" width="4" height="${154 - y}"/><rect class="e-pad" x="${a}" y="${y}" width="${b - a}" height="9" rx="3"/>`; }
    if (t === 'pad') return `<line class="e-pad" x1="${q[1]}" y1="${q[2]}" x2="${q[3]}" y2="${q[4]}" stroke-width="9"/>`;
    if (t === 'post') return `<line class="e-met" x1="${q[1]}" y1="${q[2]}" x2="${q[3]}" y2="${q[4]}" stroke-width="4"/>`;
    if (t === 'pbar') return `<line class="e-met" x1="${q[1]}" y1="0" x2="${q[1]}" y2="${q[2]}" stroke-width="3"/><circle class="e-met" cx="${q[1]}" cy="${q[2]}" r="4"/>`;
    if (t === 'dbar') { const [, a, b, y] = q; return `<line class="e-met" x1="${a + 8}" y1="${y}" x2="${a + 8}" y2="160" stroke-width="4"/><line class="e-met" x1="${b - 8}" y1="${y}" x2="${b - 8}" y2="160" stroke-width="4"/><line class="e-met" x1="${a}" y1="${y}" x2="${b}" y2="${y}" stroke-width="5"/>`; }
    if (t === 'box') { const [, x, y, w, h] = q; return `<rect class="e-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`; }
    return '';
  }).join('');
}
function eqAtt(list, J, front) {
  return list.map((q) => {
    const [t] = q;
    if (FIXED.has(t)) return '';
    const isFront = !(t === 'plate' || t === 'tbar');
    if (isFront !== front) return '';
    const j = J[q[1]];
    const x = f1(j[0] + (q[2] || 0));
    const y = f1(j[1] + (q[3] || 0));
    const plate = `<circle class="e-pl" cx="${x}" cy="${y}" r="17" stroke-width="2"/><circle class="e-pl2" cx="${x}" cy="${y}" r="9.5" stroke-width="1.5"/><circle class="e-met" cx="${x}" cy="${y}" r="3.2"/>`;
    if (t === 'plate') return plate;
    if (t === 'tbar') return plate + `<line class="e-met" x1="${f1(x - 30)}" y1="${y}" x2="${f1(x + 30)}" y2="${y}" stroke-width="3"/>`;
    if (t === 'db') return `<circle class="e-pad" cx="${x}" cy="${y}" r="8"/><circle class="e-db2" cx="${x}" cy="${y}" r="4.5" stroke-width="1.6"/>`;
    if (t === 'kb') return `<path class="e-kbh" d="M${f1(x - 6)} ${f1(y + 3)} Q${x} ${f1(y - 7)} ${f1(x + 6)} ${f1(y + 3)}" stroke-width="3"/><circle class="e-pad" cx="${x}" cy="${f1(y + 12)}" r="9"/>`;
    if (t === 'ball') return `<circle class="e-ball" cx="${x}" cy="${y}" r="10"/><path class="e-seam" d="M${f1(x - 10)} ${y} Q${x} ${f1(y - 5)} ${f1(x + 10)} ${y}" stroke-width="1.4"/>`;
    if (t === 'plateS') return `<circle class="e-pl" cx="${x}" cy="${y}" r="7.5" stroke-width="1.5"/><circle class="e-met" cx="${x}" cy="${y}" r="2"/>`;
    return '';
  }).join('');
}

// Poses: A = start (drawn faint), B = the other end of the rep.
const BENCH_A = { root: 'hp', at: [128, 118], a: { to: 180, nk: 180, ua: -90, fa: -90, th: 10, sn: 95, ft: 8, th2: 12, sn2: 98 } };
const FRONT = { front: true, w: 14, hw: 7, root: 'hp', at: [110, 91] };
const FRONT_A = { to: -90, nk: -90, th: 88, sn: 90, ft: 0, th2: 92, sn2: 90, ft2: 180 };
const HANG_A = { root: 'wr', at: [112, 16], a: { fa: -90, ua: -90, to: -88, nk: -84, th: 100, sn: 165, ft: 120 } };
const HANG_B = { a: { fa: -80, ua: 63, to: -95, nk: -95 }, s: { ua: 0.5 } };
const POSE = {
  bench: { eq: [['bench', 46, 140, 128], ['plate', 'wr']], A: BENCH_A, B: { a: { ua: 59, fa: -80 }, s: { ua: 0.43 } } },
  cgbp: { eq: [['bench', 46, 140, 128], ['plate', 'wr']], A: BENCH_A, B: { a: { ua: 40, fa: -78 }, s: { ua: 0.6 } } },
  jm: { eq: [['bench', 46, 140, 128], ['plate', 'wr']], A: BENCH_A, B: { a: { ua: -50, fa: 178 } } },
  pullup: { nofloor: 1, eq: [['pbar', 112, 16], ['db', 'an', -2, 8]], A: HANG_A, B: HANG_B },
  chinup: { nofloor: 1, eq: [['pbar', 112, 16]], A: HANG_A, B: HANG_B },
  dip: { eq: [['dbar', 72, 152, 92], ['db', 'an', -2, 8]], A: { root: 'wr', at: [112, 88], a: { fa: 90, ua: 90, to: -80, nk: -80, th: 105, sn: 170, ft: 120 } }, B: { a: { ua: 185, to: -60, nk: -60, th: 115, sn: 175 }, s: { ua: 0.8 } } },
  sldl: { eq: [['kb', 'wr2']], A: { root: 'an', at: [100, 155], a: { sn: 90, th: 90, to: -90, nk: -86, ua: 90, fa: 90, ft: 8, th2: 100, sn2: 95, ft2: 8 } }, B: { a: { sn: 98, th: 70, to: -8, nk: 5, th2: 172, sn2: 172, ft2: 95 } } },
  squat: { eq: [['plate', 'wr']], A: { root: 'an', at: [108, 155], a: { sn: 90, th: 90, to: -90, nk: -86, ua: 120, fa: -70, ft: 8 }, s: { ua: 0.7 } }, B: { a: { sn: 120, th: -10, to: -50, nk: -55, ua: 160, fa: -37 } } },
  rdl: { eq: [['plate', 'wr']], A: { root: 'an', at: [100, 155], a: { sn: 92, th: 88, to: -90, nk: -86, ua: 88, fa: 90, ft: 8 } }, B: { a: { sn: 95, th: 45, to: -35, nk: -30, ua: 95, fa: 95 } } },
  incline: { eq: [['post', 130, 131, 130, 160], ['post', 90, 104, 95, 160], ['pad', 112, 126.5, 150, 126.5], ['pad', 126, 126.6, 69, 93.6], ['db', 'wr']], A: { root: 'hp', at: [130, 112], a: { to: 210, nk: 210, ua: -90, fa: -90, th: 20, sn: 92, ft: 8, th2: 22, sn2: 96 } }, B: { a: { ua: 95, fa: -85 }, s: { ua: 0.45 } } },
  row: { eq: [['post', 112, 110, 112, 160], ['pad', 106, 114.8, 138, 87.8], ['db', 'wr']], A: { root: 'hp', at: [95, 105], a: { to: -40, nk: -30, ua: 90, fa: 90, th: 120, sn: 136, ft: 10, th2: 116, sn2: 140 } }, B: { a: { ua: 135 } } },
  bss: { eq: [['bench', 34, 92, 131], ['db', 'wr']], A: { root: 'an', at: [130, 155], a: { sn: 95, th: 70, to: -85, nk: -85, ua: 92, fa: 90, ft: 8, th2: 120, sn2: 170, ft2: 160 } }, B: { a: { sn: 115, th: 5, to: -78, nk: -80, ua: 95, fa: 92, th2: 112, sn2: -120 } } },
  trapbar: { eq: [['tbar', 'wr', -6, 5]], A: { root: 'an', at: [108, 155], a: { sn: 112, th: 15, to: -40, nk: -40, ua: 92, fa: 92, ft: 8 } }, B: { a: { sn: 91, th: 90, to: -88, nk: -86 } } },
  shrug: { eq: [['db', 'wr'], ['db', 'wr2']], A: { ...FRONT, a: { ...FRONT_A, ua: 86, fa: 90, ua2: 94, fa2: 90 }, s: { ft: 0.6 } }, B: { s: { to: 1.12, nk: 0.65 } } },
  lateral: { eq: [['db', 'wr'], ['db', 'wr2']], A: { ...FRONT, a: { ...FRONT_A, ua: 80, fa: 84, ua2: 100, fa2: 96 }, s: { ft: 0.6 } }, B: { a: { ua: -4, fa: 6, ua2: 184, fa2: 174 } } },
  boxjump: { hop: 26, eq: [['box', 128, 124, 56, 36]], A: { root: 'an', at: [92, 155], a: { sn: 115, th: 35, to: -50, nk: -50, ua: 150, fa: 160, ft: 8 } }, B: { at: [150, 119], a: { sn: 110, th: 40, to: -65, nk: -60, ua: 10, fa: -10 } } },
  medball: { eq: [['ball', 'wr']], A: { root: 'an', at: [92, 155], a: { sn: 100, th: 75, to: -80, nk: -82, ua: 100, fa: -15, ft: 8, th2: 100, sn2: 80 }, s: { ua: 0.7 } }, B: { a: { ua: -5, fa: -5 }, s: { ua: 1 } } },
  plyo: { eq: [], A: { root: 'wr', at: [140, 155], a: { fa: 90, ua: 90, to: -25, nk: -20, th: 155, sn: 155, ft: 140 } }, B: { a: { ua: 195, to: -10, nk: -10, th: 170, sn: 170, ft: 150 }, s: { ua: 0.5 } } },
  neckhold: { still: 1, eq: [], A: { ...FRONT, a: { ...FRONT_A, ua: -60, fa: 161, ua2: 94, fa2: 90 }, s: { ft: 0.6, fa: 0.7, fa2: 1 } } },
  neckplate: { eq: [['bench', 96, 172, 128], ['plateS', 'hd', 0, -12]], A: { root: 'hp', at: [148, 118], a: { to: 180, nk: 150, ua: -60, fa: 156, th: 10, sn: 95, ft: 8, th2: 12, sn2: 98 }, s: { ua: 0.7 } }, B: { a: { nk: 230, fa: 195 }, s: { fa: 0.8 } } },
};
for (const k in POSE) {
  const p = POSE[k];
  p.FA = full(p.A);
  const B = p.B || {};
  p.FB = full({ ...p.A, ...B, a: { ...p.A.a, ...(B.a || {}) }, s: { ...(p.A.s || {}), ...(B.s || {}) } });
}

export const hasFigure = (key) => !!POSE[key];

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = new Set();
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        for (const f of live) if (f.svg === e.target) f.vis = e.isIntersecting;
      }
    })
  : null;

function draw(f, u) {
  const p = f.p;
  const F = p.still ? p.FA : mix(p.FA, p.FB, u);
  if (p.hop) F.at = [F.at[0], F.at[1] - p.hop * Math.sin(Math.PI * u)];
  const J = fk(F);
  f.layer.innerHTML = eqAtt(p.eq, J, false) + body(J, F, 'b1', 'b2') + eqAtt(p.eq, J, true);
}

/** An <svg> showing the movement, or null when there's no figure for this key. */
export function figure(key, label) {
  const p = POSE[key];
  if (!p) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 220 170');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${label}, start and finish positions`);
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const fixed = (p.nofloor ? [] : [['floor']]).concat(p.eq.filter((q) => FIXED.has(q[0])));
  svg.innerHTML = `<g>${eqFixed(fixed)}</g>${p.still ? '' : `<g opacity=".3">${body(fk(p.FA), p.FA, 'bg', 'bg')}</g>`}<g></g>`;
  const f = { svg, p, layer: svg.lastChild, vis: !io, off: live.size * 450 };
  draw(f, p.still || reduceMotion ? 1 : 0);
  if (!p.still && !reduceMotion) {
    live.add(f);
    io?.observe(svg);
  }
  return svg;
}

function loop(ts) {
  for (const f of live) {
    if (!f.svg.isConnected) {
      live.delete(f);
      io?.unobserve(f.svg);
      continue;
    }
    if (f.vis) draw(f, 0.5 - 0.5 * Math.cos((2 * Math.PI * ((ts + f.off) % 3400)) / 3400));
  }
  requestAnimationFrame(loop);
}
if (!reduceMotion) requestAnimationFrame(loop);
