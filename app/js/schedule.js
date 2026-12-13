// Turns a plan day into its timed session: when each block and set starts, plus the
// clock events (with beeps) that drive the live workout. Pure — no DOM.

import { cardioFor, spanText } from './data.js';

export const fmtClock = (s) => {
  s = Math.max(0, Math.round(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Slot labels for lift blocks: A (A1/A2 when superset), B, C… */
export function slotLabels(day) {
  let n = 0;
  return day.blocks.map((b) => {
    if (b.kind !== 'lift') return null;
    const letter = String.fromCharCode(65 + n++);
    return { letter, items: b.items.length > 1 ? b.items.map((_, i) => `${letter}${i + 1}`) : [letter] };
  });
}

/** Time after a lift block's last set starts before the next block begins. */
function tail(block, next) {
  if (block.items.length > 1) return 150; // two lifts back to back
  return next?.kind === 'lift' ? 90 : 60;
}

/**
 * schedule(day, nameOf) → { blocks: [{start, end, sets:[t…]}], events: [{t, l, b, block, set}], total }
 * nameOf(exerciseId) returns a display name.
 */
export function schedule(day, nameOf = (id) => id) {
  const labels = slotLabels(day);
  const out = [];
  const events = [];
  let t = 0;
  day.blocks.forEach((b, bi) => {
    const start = t;
    const sets = [];
    if (b.kind === 'warmup') {
      const firstLift = day.blocks.find((x) => x.kind === 'lift');
      events.push({ t, block: bi, l: 'Warm-up: 1 minute of easy cardio' });
      const ramp = firstLift ? `Ramp up to ${nameOf(firstLift.items[0])}` : 'Warm up';
      events.push({ t: t + 60, block: bi, b: 1, l: b.primer ? `${ramp}, ${nameOf(b.primer)} in the gaps` : ramp });
      t += (b.minutes ?? 5) * 60;
    } else if (b.kind === 'lift') {
      const every = b.every || 240;
      for (let i = 0; i < b.sets; i++) {
        const st = t + every * i;
        sets.push(st);
        const l = b.items.length > 1
          ? `Round ${i + 1} of ${b.sets}: ${b.items.map(nameOf).join(', then ')}`
          : `${nameOf(b.items[0])}, set ${i + 1} of ${b.sets}`;
        events.push({ t: st, block: bi, set: i, b: 1, l });
      }
      t = sets[sets.length - 1] + tail(b, day.blocks[bi + 1]);
    } else if (b.kind === 'neck') {
      events.push({ t, block: bi, b: 1, l: `Neck: ${nameOf(b.item).toLowerCase()}, ${b.seconds ?? 90} seconds` });
      t += b.seconds ?? 90;
    } else if (b.kind === 'cardio') {
      const c = cardioFor(b);
      events.push({ t, block: bi, l: c.go });
      t += 30;
      const cardioStart = t;
      const count = (k) => c.blocks.filter((x) => x[1] === k).length;
      const n = { s: count('s'), h: count('h'), t: count('t') };
      const i = { s: 0, h: 0, t: 0 };
      for (const [dur, k] of c.blocks) {
        const l = k === 'z' ? `Zone 2: ${Math.round(dur / 60)} minutes steady`
          : k === 's' ? `Sprint ${++i.s} of ${n.s}: ${spanText(dur)} all-out`
          : k === 'h' ? `Hard ${++i.h} of ${n.h}: ${spanText(dur)}`
          : k === 't' ? (n.t > 1 ? `Tempo ${++i.t} of ${n.t}: ${spanText(dur)}` : `Tempo: ${spanText(dur)}`)
          : t === cardioStart ? `Easy for ${fmtClock(dur)}`
          : t + dur === cardioStart + c.total ? `Easy for ${fmtClock(dur)} to finish`
          : `Easy for ${fmtClock(dur)}`;
        events.push({ t, block: bi, b: 1, l: `Cardio. ${l}` });
        t += dur;
      }
      out.push({ start, cardioStart, end: t, sets, label: null });
      return;
    }
    out.push({ start, end: t, sets, label: labels[bi] });
  });
  events.push({ t, block: day.blocks.length, b: 1, done: 1, l: 'Done. Check your progression notes.' });
  // Block ends run to the next block's start so the hour bar has no gaps.
  // (Cardio counts from when you're on the machine; the 30 s walk over belongs to the block before.)
  out.forEach((o, i) => { if (out[i + 1]) o.end = out[i + 1].cardioStart ?? out[i + 1].start; });
  return { blocks: out, events, total: t };
}

/** Index of the event that is current at `sec` seconds into the session. */
export function currentEvent(events, sec) {
  let i = 0;
  for (let k = 0; k < events.length; k++) if (events[k].t <= sec) i = k;
  return i;
}

/** "4 × 3–5 per leg" */
export function doseText(sets, reps, per) {
  return `${sets} × ${String(reps).replace('-', '–')}${per ? ` ${per}` : ''}`;
}
