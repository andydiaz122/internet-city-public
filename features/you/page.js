// The city gets to know its visitor: questions with two locked guesses, an interview, files from elsewhere, and a page that shows everything it knows.
// Everything lies in the vault. Nothing is remembered here, and nothing leaves the page.
import { createAsking } from './asking.js';
import { createBook } from './book.js';
import { createBringing } from './files/bring.js';
import * as filesPage from './filesPage.js';
import * as guessesPage from './guessesPage.js';
import { createInterview } from './interview.js';
import { createInterviewing } from './interviewing.js';
import * as interviewPage from './interviewPage.js';
import { PAGES, hearKeys } from './links.js';
import { createQuestions } from './questions.js';
import * as questionsPage from './questionsPage.js';
import * as youPage from './youPage.js';

const DATA = ['items', 'work-lines', 'days', 'pairs', 'interview'];
const BLOCKS = ['words', 'taste', 'work']; // what the line at home counts; the yesterdays never end

/** @param {{now?:()=>number, toss?:()=>number}} [o] for tests */
export function create(city, { now = Date.now, toss = Math.random } = {}) {
  const sheets = new Map(), redraw = () => { for (const { sheet } of sheets.values()) sheet.redraw(); };
  const state = {
    city, now, redraw, broken: false, open: new Set(), book: { ready: false, trouble: '' }, questions: null, asking: { step: null }, interview: null, interviewing: null, bringing: null, remover: null,
    askFor(block) { state.asking.goOn(block); city.travel.follow(questionsPage.ADDRESS); },
  };
  /** @param {(k:object, state:object)=>any[]} draw  @param {()=>void} [opened] before the page is shown */
  function page(address, title, draw, opened = () => {}) {
    const sheet = city.sheet({ title, address, draw: (k) => (state.broken ? [k.p('The questions of the city did not arrive. Load the city again; what you have answered is still in your vault.')] : draw(k, state)) });
    sheets.set(address.replace('internet://home/', ''), { sheet, opened });
  }
  page(questionsPage.ADDRESS, 'Questions', questionsPage.drawQuestions, () => state.asking.begin?.());
  page(interviewPage.ADDRESS, 'Interview', interviewPage.drawInterview, () => state.interviewing?.open());
  page(guessesPage.ADDRESS, 'Does it know me yet?', guessesPage.drawGuesses);
  page(filesPage.ADDRESS, 'Bring a file', filesPage.drawFiles);
  page(youPage.ADDRESS, 'What this city knows about you', youPage.drawYou);

  city.travel.inner('home', (name, { walk }) => {
    const found = sheets.get(name);
    if (!found) return null;
    found.opened();
    return city.travel.show(city.travel.door('home'), found.sheet.content, { walk });
  });
  hearKeys({ city, address: questionsPage.ADDRESS, take: (key) => questionsPage.takeKey(state, key) });
  city.ui.pages('you', PAGES);

  const sum = (of) => BLOCKS.reduce((n, b) => n + of(b), 0);
  city.home({ order: 10, text: 'Questions', get note() { return state.book.ready ? `${sum((b) => state.book.count(b))} of ${sum((b) => state.questions.size[b])} answered` : ''; }, run: () => city.travel.follow(questionsPage.ADDRESS) });
  city.home({ order: 11, text: 'What this city knows about you', get note() { return state.book.ready ? youPage.inShort(state) : ''; }, run: () => city.travel.follow(youPage.ADDRESS) });

  // The city does not wait for this: whoever is quicker finds "One moment." on the page.
  const loaded = Promise.all(DATA.map((name) => city.data(`${name}.json`))).then(([lines, work, days, pairs, talk]) => {
    const { me } = city, questions = createQuestions({ lines, work, days, pairs }), interview = createInterview(talk);
    const book = createBook({ me, questions, changed() { state.asking.ask(); state.interviewing.look(); redraw(); } });
    const common = { book, now, changed: redraw };
    Object.assign(state, { questions, book, interview, asking: createAsking({ questions, toss, ...common }), interviewing: createInterviewing({ interview, ...common }), bringing: createBringing(common), remover: youPage.createRemover(book, redraw) });
    me.on('trouble', redraw);
    return book.load();
  }).catch((error) => { console.warn(`The questions of the city are missing: ${error.message}`); state.broken = true; redraw(); });
  return { state, loaded };
}
