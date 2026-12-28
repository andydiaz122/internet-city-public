// What stands on the page of the vault. Only draws: what happens is in page.js and slips.js. A code never stands here, because of this page
// pictures are made that hang in the street.
import { clock, contents, cut, day, holds, many, number, sum, sumInWords, titleOf } from './words.js';

const SHOWN = 12, KEPT = 2000; // messages that have left: shown at first, and what the vault remembers at most
/** Paths, addresses and whatever others have written may be longer than a line. */
const loose = (element, style = {}) => Object.assign(element.style, { overflowWrap: 'anywhere', ...style }) && element;
/** Things beside each other where there is room, and below each other in a window as narrow as a phone. @param {[string, number, any[]][]} cells  width at first, share of what is left over, what stands there */
function row(k, cells) {
  const line = k.box(...cells.map(([basis, grow, ...children]) => { const cell = k.box(...children); Object.assign(cell.style, { flex: `${grow} 1 ${basis}`, minWidth: '0', margin: '0', overflowWrap: 'anywhere' }); return cell; }));
  Object.assign(line.style, { display: 'flex', flexWrap: 'wrap', gap: '0 1.4em', alignItems: 'baseline', margin: '0 0 .6em' });
  return line;
}
const under = (k, text) => loose(k.quiet(text), { display: 'block' });
const GAP = '\u2003', between = (links) => links.flatMap((link, i) => (i ? [GAP, link] : [link])); // one space would make one link of two

/** @param {object} k the kit of a sheet  @param {object} s what is known: see page.js  @param {object} acts what the links do */
export function drawVault(k, s, acts) {
  if (s.shut) return drawShut(k, s, acts);
  const { sources, trouble } = s;
  return [
    trouble && k.p(k.strong(trouble)),
    sources ? drawTop(k, s) : k.p(trouble ? 'What lies in it cannot be shown right now.' : 'Looking into the vault.'),
    sources && [drawSources(k, s, acts), drawSent(k, s, acts), drawAlong(k, s, acts), drawPaper(k, s, acts), drawForget(k, s, acts)],
  ];
}

function drawTop(k, { sources, kept, place, paper }) {
  const all = sum(sources);
  return [
    k.large(all.sources ? `${sumInWords(all)[0].toUpperCase()}${sumInWords(all).slice(1)} about you, the oldest from ${day(all.since)}.` : 'Nothing about you lies here.'),
    kept
      ? k.p(`This is what the city knows about you. It lies on this computer only, locked with a key that lies apart from it. Whoever gets the folder without the key${paper ? ' or your code on paper' : ''} can read nothing.`)
      : k.p('This city was started without a vault. It writes nothing down: what you see here is gone when you close it.'),
    place && k.table([['The vault', place.folder], ['Its key', place.keyAt]].map(([what, where]) => [loose(k.quiet(what), { whiteSpace: 'nowrap' }), under(k, where)])),
  ];
}

function drawSources(k, { sources, busy }, acts) {
  const full = sources.filter((s) => holds(s)), empty = sources.filter((s) => !holds(s)), plugs = empty.filter((s) => !s.own), own = empty.filter((s) => s.own);
  const turn = (s) => (busy === s.source ? k.quiet(s.paused ? 'Going on' : 'Pausing') : k.link(s.paused ? 'Go on' : 'Pause', () => acts.pause(s)));
  const nothing = (s) => [titleOf(s), loose(k.quiet(s.paused ? 'paused' : 'nothing yet'), { whiteSpace: 'nowrap' }), turn(s)];
  return [
    k.heading('Where it comes from'),
    full.map((s) => row(k, [['22em', 0, titleOf(s), under(k, contents(s).join(' · '))], ['13em', 0, `${many(holds(s), 'entry', 'entries')}${s.paused ? ', paused' : s.since ? ` since ${day(s.since)}` : ''}`], ['8em', 0, turn(s), GAP, k.link('Take out', () => acts.takeOut(s))]])),
    k.small('Pause: what is there stays, and nothing new is added. Take out: all of it goes, for good. You see what that is before it happens.'),
    plugs.length ? [k.p('You can bring files from elsewhere, one source at a time. ', k.link('Bring a file', 'internet://home/files')), k.columns(...halves(plugs).map((some) => k.table(some.map(nothing))))] : null,
    own.length ? k.columns(...halves(own).map((some) => k.table(some.map(nothing)))) : null,
  ];
}
const halves = (list) => [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))].filter((half) => half.length);

function drawSent(k, { sent, more }, acts) {
  const shown = more ? sent : sent.slice(0, SHOWN);
  return [
    k.heading('What has left this computer'),
    shown.length ? shown.map(({ at, value }) => row(k, [['8.5em', 0, under(k, `${day(at)}, ${clock(at)}`)], ['12em', 1, `To ${cut(value?.to, 120)}`], ['20em', 2, cut(value?.what, 300), under(k, cut(value?.why, 300))]])) : k.p('Nothing yet.'),
    sent.length > shown.length && k.p(k.link(`Show all ${number(sent.length)}`, acts.showAll)),
    k.small(`Here stands what the city itself has sent about you, to a world, a club or a register, also while a source is paused.${sent.length >= KEPT ? ` The newest ${number(KEPT)} are remembered.` : ''} The sites you visit see what they see in any browser, and that is not listed.`),
  ];
}

function drawAlong(k, { kept }, acts) {
  return [
    k.heading('Take it along'),
    k.p('One locked file with everything in this vault, for another computer or for a drawer. The city makes a code for it. Without that code the file is worthless, also to you.'),
    k.p(k.link('Make the file', acts.along)),
    k.files({ label: 'Bring in a file you have taken along', hint: `It takes the place of what lies here${kept ? '' : ', until you close this city'}. You are told what that is first.`, text: 'Choose the file', accept: '.vault', onFiles: ([file]) => acts.bringIn(file) }),
  ];
}

function drawPaper(k, { kept, paper }, acts) {
  if (!kept) return null;
  return [
    k.heading('If this computer is lost'),
    paper
      ? k.p(`You have a code on paper, made ${on(paper.at)}. With it, and a copy of the folder of the vault, everything here opens on another computer. The copy is yours to make, or your backup program’s.`)
      : k.p('Then this vault is lost with it. A code on paper prevents that: with it, and a copy of the folder of the vault, everything here opens on another computer. There is no such code yet.'),
    k.p(...(paper ? between([k.link('Try the code', acts.tryPaper), k.link('Make a new one', acts.paper), k.link('Withdraw it', acts.withdraw)]) : [k.link('Make a code on paper', acts.paper)])),
  ];
}
const on = (at) => (['today', 'yesterday', 'unknown'].includes(day(at)) ? day(at).replace('unknown', 'some time ago') : `on ${day(at)}`);

function drawForget(k, { sent, paper, kept }, acts) {
  return [
    k.heading('Forget everything'),
    k.p('Everything on this page goes, and with it what lies beside the vault: pictures of pages, and your sign-ins in the city’s own browser. The key goes first, so nothing that is left over can be opened with it.'),
    kept && k.p('What this city cannot reach:'),
    kept && k.list([
      'Backups. A program such as Time Machine may have copied the vault and its key. Whoever has both can open that copy. Delete it there.',
      'A file you have taken along. It opens with its code.',
      paper && 'An older copy of the folder. It opens with the code on paper of its time.',
      sent.length > 0 && `What others have been sent: ${many(sent.length, 'message')}, listed above. Whoever got them has them.`,
    ].filter(Boolean)),
    k.p(k.link('Forget everything', acts.forget)),
  ];
}

/** The folder is here and its key is not: a copy on another computer, or a key that was lost. */
function drawShut(k, { shut }, acts) {
  return [
    k.large(shut.paper ? 'Your vault is shut. Its key is not on this computer.' : shut.words),
    shut.paper ? [
      k.p('If you have the code on paper, type it. The vault then opens here, with everything in it.'),
      k.p(k.link('Type the code', acts.openShut)),
      k.small('Without the code nobody can open it, and neither can this city. If the key still lies on another computer, copy it from there. The city goes on without the vault, and remembers nothing until it is open.'),
    ] : k.p('The city goes on without the vault, and remembers nothing until this is put right.'),
  ];
}
