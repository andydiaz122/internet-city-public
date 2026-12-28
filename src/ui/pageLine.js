// The line that belongs to an open page: where you are, the way out, and the years behind it.
import { action, el, same, setAttr, setHidden, setText } from './dom.js';
import { plain } from './words.js';
import { fitHost, printAddress, sayAddress } from './addressText.js';

const SLOW = 8000; // a page that needs longer than this gets a word about it

/** @param o.edit () => void: the address was clicked, o.unroll () => void: the years are about to be laid out */
export function createPageLine({ ask, edit, unroll }) {
  const leave = action('Step outside', () => ask('leave'), { class: 'link leave' });
  const back = action('Back', () => ask('back'), { class: 'link back' });
  const dialWord = action('Earlier years', () => { if (dial.hidden) unroll(); openDial(dial.hidden); }, { class: 'link when', 'aria-expanded': 'false', 'aria-controls': 'ui-years' });
  const fill = action('Fill the window', () => ask('fill', !now?.filled), { class: 'link fill' });
  const browser = action([el('span', { class: 'roomy' }, 'Open in your browser'), el('span', { class: 'tight' }, 'In your browser')], () => ask('outside', now?.address), { class: 'link browser' });
  const address = el('button', { type: 'button', class: 'where fits', onclick: edit });
  const middle = el('div', { class: 'middle' }, address);
  const dial = el('div', { class: 'years', id: 'ui-years', role: 'group', 'aria-label': 'See this page as it was in', hidden: true, onkeydown: turn });
  const why = el('p', { class: 'why', hidden: true });
  const news = el('p', { class: 'unseen', role: 'status', 'aria-live': 'polite' });
  const strip = el('div', { class: 'strip' }, el('div', { class: 'left' }, leave, el('kbd', { class: 'esc', 'aria-hidden': 'true' }, 'Esc'), back), middle, el('div', { class: 'right' }, dialWord, fill, browser));
  const root = el('section', { class: 'paper page', 'aria-label': 'The open page', hidden: true }, strip, dial, why, news);
  let now = null, slow = 0;
  new ResizeObserver(() => fitHost(address)).observe(strip);

  function openDial(on) {
    setHidden(dial, !on);
    setAttr(dialWord, 'aria-expanded', String(on));
  }
  /** The page stands in the middle of the window (frontOf in src/player/camera.js). Years that nobody asked for must not lie on it. */
  function coversThePage() {
    const tall = Math.min(innerHeight * 0.85, innerWidth * 0.59), middle = innerHeight * 0.522, { top, bottom, height } = dial.getBoundingClientRect(), slack = 12;
    return height > 0 && bottom > middle - tall / 2 + slack && top < middle + tall / 2 - slack;
  }
  function drawDial([from, to], year) {
    const years = Array.from({ length: to - from + 1 }, (_, i) => from + i), chosen = year ?? to;
    dial.replaceChildren(...years.map((y) => {
      const last = y === to, [century, rest] = [String(y).slice(0, 2), String(y).slice(2)];
      // The year you are in is written out too, except in the table for telephones, where its row says which decade it is.
      const words = last ? 'today' : y % 10 === 0 || y === from ? String(y) : y === chosen ? [el('span', { class: 'century' }, century), rest] : rest;
      return el('button', {
        type: 'button', class: 'link', 'aria-label': last ? 'today' : String(y), 'aria-current': y === chosen ? 'true' : null, tabindex: y === chosen ? '0' : '-1', 'data-year': y, style: `--column: ${(y % 10) + 1}`,
        onclick: () => { if (y !== (now?.year ?? to)) ask('year', last ? null : y); },
      }, words);
    }));
  }
  function turn(e) {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -10, ArrowDown: 10 }[e.key], buttons = [...dial.children], at = buttons.indexOf(document.activeElement);
    if (at < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : step ? Math.max(0, Math.min(buttons.length - 1, at + step)) : -1;
    if (next < 0) return;
    e.preventDefault();
    e.stopPropagation();
    buttons.forEach((b, i) => { b.tabIndex = i === next ? 0 : -1; });
    buttons[next].focus();
  }

  function draw(p, before) {
    const { state } = p, host = `${sayAddress(p.address)}${p.year ? ` in ${p.year}` : ''}`;
    // The word stands in front of the address and, unseen, behind it: the address does not move when the page has opened.
    const word = (unseen) => el('span', { class: 'opening second', style: unseen && 'visibility: hidden' }, 'Opening ');
    address.replaceChildren(...(state === 'loading' ? [word(false), printAddress(p.address), word(true)] : [printAddress(p.address)]));
    setAttr(address, 'aria-label', `${state === 'loading' ? 'Opening ' : ''}${host}. Go somewhere else`);
    setAttr(address, 'title', plain(p.address, 1000));
    setAttr(root, 'aria-label', `The open page: ${plain(p.title, 120) || host}`);
    setHidden(back, !p.canGoBack);
    const failed = state === 'failed'; // then the way to the browser stands next to the reason
    if (!before || before.filled !== p.filled) fill.replaceChildren(...(p.filled ? [el('span', { class: 'roomy' }, 'Show the street'), el('span', { class: 'tight' }, 'Smaller')] : [el('span', { class: 'roomy' }, 'Fill the window'), el('span', { class: 'tight' }, 'Larger')]));
    setHidden(fill, failed && !p.filled);
    setHidden(browser, failed || !/^https?:/i.test(p.address || ''));
    root.classList.toggle('filled', Boolean(p.filled));
    root.classList.toggle('loading', state === 'loading');
    root.classList.toggle('aged', Boolean(p.year));
    setHidden(dialWord, !p.years);
    if (p.years) {
      setText(dialWord, p.year ? `In ${p.year}` : 'Earlier years');
      if (!before || !same(before.years, p.years) || before.year !== p.year) drawDial(p.years, p.year);
      if (p.year && !before?.year) { openDial(!p.filled); if (coversThePage()) openDial(false); }
      if (p.filled && !before?.filled) openDial(false);
    } else openDial(false);
    why.replaceChildren();
    setHidden(why, !failed);
    if (failed) why.append(el('span', {}, `${plain(p.message, 300) || 'This page did not open.'} `), action('Try again', () => ask('reload')), ' ', action('Open in your browser', () => ask('outside', now?.address)));
    if (!before || before.state !== state || before.address !== p.address) setText(news, { loading: `Opening ${host}.`, ready: `${plain(p.title, 80) || host} is open.`, failed: plain(p.message, 300) || 'This page did not open.' }[state] || '');
    fitHost(address); // last, because every word above takes room from it
  }
  return {
    root, middle, address,
    set(p) {
      if (same(p, now)) return;
      const before = now;
      now = p ? structuredClone(p) : null;
      clearTimeout(slow);
      setHidden(root, !now);
      if (!now) { openDial(false); return; }
      draw(now, before);
      if (now.state === 'loading') slow = setTimeout(() => { for (const w of address.querySelectorAll('.opening')) w.textContent = 'Still opening '; }, SLOW);
    },
    get now() { return now; },
    /** Does Escape still reach us, or has the page the keyboard? */
    hasKeys(on) { root.classList.toggle('deaf', !on); },
    closeDial() { if (dial.hidden) return false; openDial(false); return true; },
    get dialOpen() { return !dial.hidden; },
  };
}
