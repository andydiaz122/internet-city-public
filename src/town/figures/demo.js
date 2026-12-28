// A made-up evening, to judge how four people listen, turn and laugh. It says who speaks when, to whom, and what is funny; whatever else happens at the
// table (who looks where, who nods, who moves a hand) the company does by itself, as it will when real voices come in.
import { random } from '../../geometry/random.js';

/** who, to whom, what. laugh: who laughs at the end of it; play: what the speaker does, and after how much of the line */
export const EVENING = [
  ['sunil', 'ines', 'Eleven flights of stairs today, and every one of them with the big toolbox.'],
  ['ines', 'sunil', 'There is a lift in that house.', { laugh: ['tobin', 'margo'] }],
  ['sunil', 'ines', 'There is a lift. That is what I was there to repair.', { laugh: ['ines', 'tobin', 'sunil', 'margo'], play: ['shrug', 0.5] }],
  ['margo', 'sunil', 'I carried letters up there for nineteen years. Nobody ever repaired it for me.'],
  ['tobin', 'margo', 'Which floor did you like best?'],
  ['margo', 'tobin', 'The fourth. She had a parrot, and it knew my name before she did.', { laugh: ['tobin', 'ines'] }],
  ['ines', 'margo', 'The parrot. I had forgotten about the parrot.'],
  ['margo', 'you', 'It called everybody Margo in the end, even the man who read the meter.', { laugh: ['sunil', 'ines', 'tobin'] }],
  ['sunil', 'margo', 'Did he answer?'],
  ['margo', 'sunil', 'He was very polite about it.', { laugh: ['sunil', 'tobin'], play: ['drink', 1.1] }],
  ['tobin', 'ines', 'One of my pupils plays everything twice as fast as it is written.'],
  ['ines', 'tobin', 'Then the lesson is over sooner.'],
  ['tobin', 'ines', 'That is exactly what she told me. She is seven.', { laugh: ['ines', 'sunil', 'margo'] }],
  ['sunil', 'tobin', 'She will go far.'],
  ['tobin', 'you', 'And you? Did you ever play something?', { play: ['leanIn', 0] }],
  ['you', 'tobin', 'The recorder, for one winter, until the neighbours asked.', { laugh: ['tobin', 'margo', 'sunil', 'ines'] }],
  ['ines', 'you', 'We have one behind the bar. Somebody left it instead of money.'],
  ['sunil', 'ines', 'Was it worth the bill?'],
  ['ines', 'sunil', 'It was worth not hearing it.', { laugh: ['sunil', 'tobin'], play: ['leanBack', 0.9] }],
  ['margo', 'ines', 'You should hang it on the wall, beside the clock.'],
  ['ines', 'margo', 'The clock has not gone since the spring.'],
  ['sunil', 'ines', 'I could have a look at it.'],
  ['ines', 'sunil', 'You said that in the spring.', { laugh: ['margo', 'tobin', 'sunil'] }],
  ['sunil', 'you', 'I did say that. I was a younger man.', { play: ['shrug', 0.2] }],
  ['tobin', 'sunil', 'What does one even do with a clock?'],
  ['sunil', 'tobin', 'You take it apart, you look very serious, and you put it together with one piece less.', { laugh: ['tobin', 'margo'] }],
  ['margo', 'sunil', 'My husband did that with the radio. It was better afterwards.'],
  ['ines', 'margo', 'He repaired the door here once.'],
  ['margo', 'ines', 'I know. It still sticks.', { play: ['drink', 1.2] }],
  ['ines', 'margo', 'I would not let anybody change it.'],
  ['tobin', 'margo', 'He used to come and listen when I practised, by the window.'],
  ['margo', 'tobin', 'He said you were the only one who made a mistake sound like an idea.', { laugh: ['tobin', 'ines'] }],
  ['tobin', 'margo', 'That is the kindest thing anybody has said about my left hand.'],
  ['sunil', 'tobin', 'Play it later, the slow one.'],
  ['tobin', 'sunil', 'If you hold the pedal. It is loose again.', { laugh: ['sunil'] }],
  ['sunil', 'ines', 'I am surrounded by broken things.'],
  ['ines', 'sunil', 'That is why we like you.', { laugh: ['margo', 'tobin', 'sunil'] }],
  ['margo', 'you', 'Will you stay for the slow one?', { play: ['leanIn', 0] }],
  ['you', 'margo', 'I think I will.'],
  ['ines', 'you', 'Then I will bring something warm.', { play: ['nod', 0.6] }],
];

const SYLLABLE = 0.185; // seconds
/** How loud a line is from moment to moment: every syllable a little hill, stressed or not, a breath where the text has one. */
export function voiceOf(text, r) {
  const hills = []; let t = 0;
  for (const word of text.split(/\s+/)) {
    const n = Math.max(1, (word.toLowerCase().replace(/e\b/, '').match(/[aeiouy]+/g) || []).length), stress = n > 1 ? 0 : -1;
    for (let i = 0; i < n; i++) { const long = SYLLABLE * r.range(0.8, 1.25) * (word.length > 3 ? 1.08 : 0.85); hills.push([t, long * 1.15, i === stress || (stress < 0 && word.length > 3) ? r.range(0.75, 1) : r.range(0.35, 0.6)]); t += long; }
    t += /[.?!]$/.test(word) ? 0.32 : /,$/.test(word) ? 0.20 : 0.02;
  }
  const seconds = hills.length ? hills.at(-1)[0] + hills.at(-1)[1] : 0;
  return { seconds, at: (time) => hills.reduce((loud, [from, long, high]) => { const u = (time - from) / long; return u > 0 && u < 1 ? Math.max(loud, high * Math.sin(Math.PI * u) ** 0.8) : loud; }, 0) };
}

/** Plays lines at a table. @param {{company:object, people:Object<string, object>, lines?:Array, seed?:string, from?:number}} o people: what company.seat returned; from: the first line */
export function createTalk({ company, people, lines = EVENING, seed = 'evening', from = 0 }) {
  const r = random(`${seed}/talk`), due = []; // due: what still has to happen, and when
  let t = 0, i = from, begins = 0.6, line = null;
  const loud = (id, level) => (id === 'you' ? company.hear(level) : people[id]?.speak(level));
  function begin() {
    const [who, to, text, more = {}] = lines[i], voice = voiceOf(text, r);
    line = { who, to, text, voice, at: t };
    // Whom one speaks to is looked at when it begins and when it ends; between that the eyes wander by themselves.
    people[who]?.look(to);
    due.push([t + r.range(0.9, 1.7), () => people[who]?.look(null)], [t + voice.seconds - r.range(0.5, 1.0), () => people[who]?.look(to)], [t + voice.seconds + r.range(0.4, 1.2), () => people[who]?.look(null)]);
    if (more.play) due.push([t + voice.seconds * more.play[1], () => people[who]?.play(more.play[0])]);
    for (const id of more.laugh || []) due.push([t + voice.seconds - 0.1 + r.range(0, 0.45), () => people[id]?.play('laugh')]);
    i++;
    // The next one begins a moment after this one, or, now and then, a little before the end; after a laugh it takes longer.
    begins = t + voice.seconds + (more.laugh?.length > 1 ? r.range(1.5, 2.3) : Math.max(-0.35, 0.25 + (r() + r() + r() - 1.5) * 0.75));
  }
  return {
    get t() { return t; }, get line() { return line; }, get over() { return i >= lines.length && line && t > line.at + line.voice.seconds; },
    update(dt) {
      t += dt;
      if (line) { const at = t - line.at; loud(line.who, at < line.voice.seconds ? line.voice.at(at) : 0); }
      if (t >= begins && i < lines.length) { if (line) loud(line.who, 0); begin(); }
      for (let k = due.length - 1; k >= 0; k--) if (t >= due[k][0]) due.splice(k, 1)[0][1]();
    },
  };
}
