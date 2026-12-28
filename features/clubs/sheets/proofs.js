// internet://registry/proofs: what has been proved, and what can be: through people, by oneself at this computer, at an official register.
import { linesOf, titleOf } from '../sayings.js';
import { GAP, copy, dayWords, draft, run } from './kit.js';

const PEOPLE = [
  ['written-answer', 'You write 100 to 200 words when you knock. The host reads them.'],
  ['live-exam', 'Two members talk with you for ten minutes about something you know.'],
  ['member-vouching', 'A member says to the host: I know this person.'],
  ['paper-code-in-town', 'A sheet with a code hangs in a library or a shop. You type the code when you knock.'],
];
const YOURS = {
  'code-own-website': { field: 'The address of your website', hint: 'such as robin.example', steps: (code) => [['Put this code into a file of the website: ', '/.well-known/city-door.txt'], ['Or write it into its first page: ', `<meta name="city-door" content="${code}">`]] },
  'code-github': { field: 'The name of your profile', hint: 'as it stands after github.com/', steps: () => [['On GitHub, open Settings, then Public profile, and put the code into the field Bio.'], ['Save the profile.']] },
  'code-orcid': { field: 'Your ORCID iD', hint: 'sixteen characters, such as 0000-0002-1825-0097', steps: () => [['Open your ORCID record. Under “Websites & social links” add a link whose name is the code, or write the code into the biography.'], ['Make it visible to everyone.']] },
  'dkim-mail': { steps: () => [['Write a mail from the address you want to prove, to another mailbox of your own. The subject is the code and nothing else, the mail itself stays empty.'], ['There, save the mail as a file (“Download original” or “Save as”), or open “Show original” and copy all of it.'], ['Drop the file here, or paste the text.']] },
};
const REGISTERS = { 'npi-registry': ['The number, ten digits', 'The register is the one of the US health insurance authority. Everybody can read it.'], 'bar-register': ['The registration number', 'The register is the one of the courts of New York. Everybody can read it.'] };
const MOST = 1_000_000; // bytes of a mail

/** One character for each byte, as the check needs it. */
export const bytesToText = (bytes) => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return text; };

export function drawProofs(k, desk) {
  const { me, line } = desk, now = desk.clock(), form = draft(desk, 'proofs', () => ({ open: null, other: false, about: '', mail: '', mailName: '' }));
  const proofs = me.all('proof').filter((e) => e.value?.what && e.value.with), given = (method) => { const v = me.all('note').find((e) => e.id === `clubs-code:${method}`)?.value; return v?.code ? v : null; };
  const toggle = (id) => { Object.assign(form, { open: form.open === id ? null : id, other: false, about: '', mail: '', mailName: '', news: '' }); desk.redraw(); };
  const check = (method, more = {}) => run(desk, form, 'check', { method, ...more }, (a) => { form.open = null; form.mail = ''; form.mailName = ''; return `${a.what}. That is written down now and holds until ${dayWords(a.until, now)}.`; });
  const row = (id, body) => [k.p(k.link(titleOf(id), () => toggle(id))), form.open === id && k.box(body(), k.news(form.news))];
  return [
    k.p('Some clubs ask for something that can be checked. Here you try it for yourself, once for all clubs. When you knock somewhere, your computer says what is yours, and the computer of whoever has invited you looks for itself: it believes nothing that yours says. So leave a code where you have put it until you have an answer.'),
    k.p('Written down here is that it was so, how, when and until when. Of a mail the lines that its signature covers are kept as well, without the text, because whoever has invited you has to see them. A page or the entry of a register is read and thrown away.'),
    k.heading('What you have proved'),
    proofs.length ? k.list(proofs.map((e) => [k.strong(e.value.what), `. ${e.value.how}, ${dayWords(e.value.at, now)}. ${e.value.until > now ? `It holds until ${dayWords(e.value.until, now)}` : 'Its time is over'}. ${e.value.code ? `Your code there: ${e.value.code}. ` : ''}${e.value.head ? `Kept of the mail: ${linesOf(e.value.head)}. ` : ''}`, k.link('Take it out', () => run(desk, form, 'forgetProof', { id: e.id }))])) : k.p('Nothing yet. You need nothing here before a club asks for it.'),
    form.open === null && form.news && k.news(form.news),
    k.heading('Through people'),
    k.p('Most clubs need nothing else, and nothing has to be prepared: it happens at the gate.'),
    k.list(PEOPLE.map(([id, words]) => [k.strong(titleOf(id)), `. ${words}`])),
    k.heading('By yourself, at this computer'),
    Object.keys(YOURS).map((id) => row(id, () => own(k, desk, form, id, given(id), check))),
    k.heading('At an official register'),
    k.p('A register says that somebody with this number exists. It does not say that this is you. So no gate opens for it alone: a member has to know you as well, or the host reaches you at the telephone or address in the register.'),
    Object.entries(REGISTERS).map(([id, [field, words]]) => row(id, () => [
      k.p(words, ' The city asks it once, now, for the number you type.'),
      k.field({ label: field, most: 20, value: form.about, onInput: (about) => { form.about = about; }, onEnter: () => check(id, { about: form.about }) }),
      k.p(line.busy('check') ? k.quiet('Asking the register.') : k.link('Ask the register', () => check(id, { about: form.about }))),
    ])),
  ];
}
function own(k, desk, form, id, given, check) {
  const { field, hint, steps } = YOURS[id], mail = id === 'dkim-mail', busy = desk.line.busy('check');
  const take = async () => { if (await run(desk, form, 'code', { method: id, about: form.about })) { form.other = false; desk.redraw(); } };
  if (!given || (form.other && !mail)) return [
    k.p(mail ? 'Universities, offices and companies sign the mails they send. The city can check such a signature here. Nobody learns of it before you knock at a club that asks for such a mail.' : 'Whoever can write a code there is the one to whom it belongs. The code is always the same for the same place, and it says nothing about you or a club.'),
    field && k.field({ label: field, hint, most: 200, value: form.about, onInput: (about) => { form.about = about; }, onEnter: take }),
    k.p(k.link(mail ? 'Give me a code for the subject' : 'Give me a code', take)),
  ];
  return [
    k.p('Your code', given.about ? ` for ${given.about}` : '', ':'), k.large(k.strong(given.code)),
    k.small(k.link('Copy the code', async () => { form.news = await copy(given.code); desk.redraw(); }), mail && [GAP, 'Check the mail within two days after you have sent it.']),
    k.steps(steps(given.code).map(([words, exact]) => (exact ? [words, k.strong(exact)] : [words]))),
    mail && [
      k.files({ label: 'The mail', text: form.mailName ? `${form.mailName} is here. Choose another one` : 'Choose the file', accept: '.eml,message/rfc822,text/plain', onFiles: async (files) => { const file = [...files][0]; if (!file) return; if (file.size > MOST) form.news = 'This is too large. Send a mail with nothing in it.'; else { form.mail = bytesToText(new Uint8Array(await file.arrayBuffer())); form.mailName = file.name.slice(0, 60); form.news = ''; } desk.redraw(); } }),
      !form.mailName && k.field({ label: 'Or the whole original as text', lines: 4, most: MOST, value: form.pasted ?? '', onInput: (text) => { form.pasted = text; } }),
      k.small('The mail is checked at this computer. Only the name of its key goes out, to ask for the key itself.'),
    ],
    k.p(busy ? k.quiet('Checking.') : k.link(mail ? 'Check the mail' : 'Check it now', () => check(id, mail ? { mail: form.mail || bytesToText(new TextEncoder().encode(form.pasted ?? '')) } : {})), GAP, mail ? k.link('Take a new code', take) : k.link('Another place', () => { form.other = true; form.about = ''; desk.redraw(); })),
    !mail && k.small('Leave the code there for as long as you want to knock at clubs that ask for this: at each door the computer behind it looks once more. Without it nobody else can see that this is yours.'),
  ];
}
