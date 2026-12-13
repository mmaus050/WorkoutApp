// Settings, backup / restore, and data export.

import { h, icon, confirmDialog, toast, fmtDate } from '../dom.js';
import { getState, update, replaceState, resetAll, getExercise, activePlan, keptCopies, newId, MAIN_PLAN_ID } from '../store.js';
import { DEFAULT_PLAN } from '../data.js';
import { PLAN_TEMPLATES, templateDays } from '../templates.js';

function seg(options, value, onPick, label) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map(([id, text]) => h('button', { 'aria-pressed': String(id === value), onclick: () => onPick(id) }, text)),
  );
}

function toggle(label, desc, checked, onChange) {
  return h('label', { class: 'toggle' },
    h('div', {}, h('div', { style: { fontWeight: 600 }, text: label }), desc ? h('div', { class: 'small muted', text: desc }) : null),
    h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) }),
  );
}

const set = (key, value) => update((s) => { s.settings[key] = value; });

/** Share a file (iOS / Android share sheet) or fall back to a download. */
async function shareFile(name, text, mime) {
  const file = new File([text], name, { type: mime });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

function exportJSON() {
  const data = { ...getState(), exportedAt: new Date().toISOString(), app: 'lift-log' };
  shareFile(`lift-log-backup-${stamp()}.json`, JSON.stringify(data, null, 2), 'application/json');
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCSV() {
  const rows = [['date', 'workout', 'exercise', 'set', 'side', 'weight', 'unit', 'reps_or_seconds', 'note']];
  const sessions = [...getState().sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const s of sessions) {
    for (const e of s.entries) {
      const perSide = {}; // one-sided lifts: set 1 L, set 1 R, set 2 L…
      e.sets.forEach((x, i) => {
        const n = x.side ? (perSide[x.side] = (perSide[x.side] ?? 0) + 1) : i + 1;
        rows.push([new Date(s.startedAt).toISOString(), s.dayName, getExercise(e.exerciseId).name, n, x.side ?? '', x.w, s.unit, x.r, i === 0 ? e.note : '']);
      });
    }
  }
  shareFile(`lift-log-${stamp()}.csv`, rows.map((r) => r.map(csvCell).join(',')).join('\n'), 'text/csv');
}

function importJSON() {
  const input = h('input', { type: 'file', accept: 'application/json,.json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.sessions)) throw new Error('missing sessions');
      const ok = await confirmDialog(
        `This replaces everything on this phone with the backup (${data.sessions.length} workouts${data.exportedAt ? `, saved ${fmtDate(Date.parse(data.exportedAt))}` : ''}).`,
        { title: 'Restore backup?', ok: 'Restore', danger: true },
      );
      if (!ok) return;
      replaceState(data);
      toast('Backup restored');
    } catch (err) {
      console.error(err);
      toast('That file is not a Lift Log backup');
    }
  });
  input.click();
}

export function render() {
  const st = getState().settings;
  const { sessions, plans } = getState();
  const plan = activePlan();
  const template = PLAN_TEMPLATES[plan.template];
  const copies = keptCopies();
  const body = h('div', { class: 'stack-lg' },
    h('section', { class: 'card stack' },
      h('h2', { text: 'Workout' }),
      h('div', { class: 'field' }, h('span', { text: 'Weight unit' }),
        seg([['lb', 'Pounds (lb)'], ['kg', 'Kilograms (kg)']], st.unit, (v) => set('unit', v), 'Weight unit')),
      h('p', { class: 'small muted', text: 'Past workouts keep the unit they were logged in and are converted for charts.' }),
      toggle('Beep when each set is due', 'Two beeps for each set, three when the hour is up. Your phone must not be on silent.', st.sound, (v) => set('sound', v)),
      toggle('Scroll to the current set', 'Jumps the page to the set that’s due when the clock beeps.', st.autoScroll, (v) => set('autoScroll', v)),
      toggle('Keep screen on', 'Stops the screen from sleeping while the session clock runs.', st.keepAwake, (v) => set('keepAwake', v)),
    ),
    h('section', { class: 'card stack' },
      h('h2', { text: 'Appearance' }),
      seg([['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light']], st.theme, (v) => set('theme', v), 'Theme'),
    ),
    h('section', { class: 'card stack' },
      h('h2', { text: 'Your data' }),
      h('p', { class: 'small muted', text: `${sessions.length} workout${sessions.length === 1 ? '' : 's'} and ${plans.length} plan${plans.length === 1 ? '' : 's'} are saved on this phone only. Save a backup now and then (to Files, iCloud Drive, Google Drive, email…) so you never lose your history.` }),
      h('button', { class: 'btn', onclick: exportJSON }, 'Save backup file'),
      h('button', { class: 'btn', onclick: importJSON }, 'Restore from backup'),
      h('button', { class: 'btn', onclick: exportCSV, disabled: !sessions.length }, 'Export to spreadsheet (CSV)'),
      copies.length
        ? h('div', { class: 'stack', style: { gap: '8px', marginTop: '4px' } },
            h('p', { class: 'small muted', text: 'Kept for safety: a copy of your data from before an update. You can save it as a backup file and restore it later if you ever need to.' }),
            copies.map((c) => h('button', { class: 'btn btn-ghost', onclick: () => shareFile(`lift-log-${c.key.split(':')[1]}-${stamp()}.json`, c.raw, 'application/json') }, c.label)),
          )
        : null,
    ),
    h('section', { class: 'card stack' },
      h('h2', { text: 'Reset' }),
      template
        ? h('button', {
            class: 'btn',
            onclick: async () => {
              if (!(await confirmDialog(`${plan.name} goes back to the ${template.name} as first set up. Your history and working weights are kept.`, { title: 'Reset plan?', ok: 'Reset plan', danger: true }))) return;
              update(() => {
                if (plan.id === MAIN_PLAN_ID && plan.template === 'strength') {
                  plan.name = DEFAULT_PLAN.name;
                  plan.days = JSON.parse(JSON.stringify(DEFAULT_PLAN.days));
                } else plan.days = templateDays(plan.template, newId);
              });
              toast('Plan reset');
            },
          }, `Reset ${plan.name} to its template`)
        : null,
      h('button', {
        class: 'btn btn-ghost danger',
        onclick: async () => {
          if (!(await confirmDialog('Deletes every workout, all your plans and custom exercises from this phone. This can’t be undone.', { title: 'Erase everything?', ok: 'Erase', danger: true }))) return;
          resetAll();
          toast('All data erased');
        },
      }, icon('trash'), 'Erase all data'),
    ),
    h('p', { class: 'small muted', style: { textAlign: 'center' }, text: 'Lift Log · works offline · your data never leaves this device' }),
  );
  return { title: 'Settings', body };
}
