// The slip about whom or what somebody has before them: a person, a gate, a notice, a talk. What stands on it comes from the parts in features/.
import { plain } from './words.js';
import { createSlip } from './slip.js';

const WRITTEN_IN = 'textarea, input:not([type="range"], [type="checkbox"])';

/** show({ card }) with { title, body: () => Element, laid?: () => void, closed?: () => void }: see createSheet in src/web/sheet.js. */
export function createCard({ close }) {
  const slip = createSlip({ id: 'card', title: 'Card', close });
  let now = null;
  const put = (next) => { const was = now; now = next; if (was && was !== next) was.closed?.(); };
  return {
    ...slip,
    show({ card }) {
      put(card);
      slip.heading.replaceChildren(plain(card.title, 60));
      slip.heading.setAttribute('aria-label', plain(card.title, 60));
      slip.body.replaceChildren(card.body());
      slip.show();
      slip.root.scrollTop = 0;
    },
    hide() { slip.hide(); slip.body.replaceChildren(); put(null); },
    focus() { slip.focus(); now?.laid?.(); },
    /** Is there something to write in? Then the city does not take the letters for its own keys. */
    get typing() { return Boolean(now && slip.body.querySelector(WRITTEN_IN)); },
  };
}
