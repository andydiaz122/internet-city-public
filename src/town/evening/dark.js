// The dark between two parts of an evening, as between two scenes of a film, with one line in it: "Two rounds later."
// It lies over the picture and under the interface, so whoever is writing still sees their words.
const FADES = 400; // milliseconds
const LOOK = 'position:fixed;inset:0;display:grid;place-items:center;padding:8vw;background:#0c0b0a;color:#f3efe6;font:30px/1.35 "Times New Roman",Times,serif;text-align:center;opacity:0;pointer-events:none;z-index:8;';
const STORY = 'margin:1em auto 0;max-width:31em;font-size:22px;line-height:1.45;color:#d6d0c3;';

/** @param {{parent?:HTMLElement, calm?:()=>boolean}} o  calm: whoever wants little movement sees no fading
 *  @returns {(text:string|null, story?:string)=>void} dark with this line and whatever else there is to read, or light again */
export function createDark({ parent = document.body, calm = () => false } = {}) {
  const root = document.createElement('div'), page = document.createElement('div'), line = document.createElement('p'), more = document.createElement('p');
  let empties = null;
  root.id = 'dark';
  root.style.cssText = LOOK;
  root.setAttribute('role', 'status'); // it is always there, so a screen reader hears of the line that comes into it
  line.style.margin = 0;
  more.style.cssText = STORY;
  page.append(line, more);
  root.append(page);
  parent.append(root);
  return (text, story = '') => {
    clearTimeout(empties);
    root.style.transition = calm() ? 'none' : `opacity ${FADES}ms linear`;
    root.style.opacity = text ? 1 : 0;
    const writes = (first, rest) => { line.textContent = first; more.textContent = rest; more.hidden = !rest; };
    if (text) writes(text, story); else empties = setTimeout(() => writes('', ''), FADES);
  };
}
