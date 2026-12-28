// The few things that can be set.
import { action, el } from './dom.js';
import { createChoice, createSlip } from './slip.js';

const ROWS = [
  { key: 'sound', name: 'Sound', options: [{ id: true, name: 'On' }, { id: false, name: 'Off' }] },
  { key: 'quality', name: 'Picture', options: [{ id: 'low', name: 'Simple' }, { id: 'medium', name: 'Good' }, { id: 'high', name: 'Finest' }] },
  { key: 'calm', name: 'Movement', options: [{ id: false, name: 'Usual' }, { id: true, name: 'Less' }] },
];

export function createSettings({ ask, close, forget }) {
  const slip = createSlip({ id: 'settings', title: 'Settings', close });
  let now = { sound: true, quality: 'high', calm: false };
  const choices = ROWS.map((r) => createChoice({ label: r.name, options: r.options, chosen: now[r.key], choose: (value) => { now = { ...now, [r.key]: value }; ask('setting', r.key, value); } }));
  const question = el('div', { class: 'question' });
  slip.body.append(
    el('table', {}, el('tbody', {}, ROWS.map((r, i) => el('tr', {}, el('th', { scope: 'row' }, r.name), el('td', {}, choices[i].root))))),
    el('hr'), question);

  function calmQuestion() {
    question.replaceChildren(action('Forget everything', sureQuestion));
  }
  function sureQuestion() {
    const yes = action('Forget it all', async () => { calmQuestion(); slip.focus(); await forget(); });
    question.replaceChildren(el('p', {}, 'Your vault goes: name, clothes, doors, houses, answers, what you brought. So do pictures of pages and your sign-ins. A code on paper then opens nothing. Forget all of it?'), el('p', { class: 'answers' }, yes, action('Keep everything', () => { calmQuestion(); question.querySelector('button').focus(); })));
    yes.focus();
  }
  calmQuestion();
  return {
    ...slip,
    show({ forget: wanted = false } = {}) { calmQuestion(); slip.show(); if (wanted) sureQuestion(); },
    set(settings) { now = { ...now, ...settings }; ROWS.forEach((r, i) => choices[i].set(now[r.key])); },
    get now() { return now; },
  };
}
