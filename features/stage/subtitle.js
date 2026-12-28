// The line that is just being said, at the foot of the picture, as in a film. In a narrow window it stands at the top, because the card lies below.
const STYLE = 'position:fixed;z-index:9;pointer-events:none;display:flex;justify-content:center;font:22px/1.32 "Times New Roman",Times,serif;color:#000;';
const PAPER = 'background:#fff;padding:9px 18px 11px;max-width:min(33em,100%);box-sizing:border-box;box-shadow:0 0 1px rgb(45 30 15 / .55),0 1px 4px rgb(45 30 15 / .22);text-wrap:pretty;overflow-wrap:anywhere;';

export function createSubtitle({ narrow, root = document.body }) {
  const strip = document.createElement('div'), paper = document.createElement('div'), who = document.createElement('div'), words = document.createElement('div');
  strip.className = 'stage-subtitle';
  paper.style.cssText = PAPER;
  who.style.cssText = 'font-size:15px;line-height:20px;color:#555;';
  strip.setAttribute('role', 'status');
  strip.setAttribute('aria-live', 'polite');
  paper.append(who, words);
  const place = () => { strip.style.cssText = `${STYLE}${narrow() ? 'left:0;right:0;top:calc(38px + env(safe-area-inset-top, 0px));font-size:18px;' : 'left:16px;right:456px;bottom:26px;'}`; };
  return {
    /** @param {{name?:string, line?:string, do?:string}|null} said */
    show(said) {
      if (!said) { strip.remove(); strip.replaceChildren(); return; }
      place();
      who.textContent = [said.name, said.do && (said.name ? said.do : said.do[0].toUpperCase() + said.do.slice(1))].filter(Boolean).join(' '); // "Dana Wetherlock puts the pen down"
      who.hidden = !who.textContent;
      words.textContent = said.line || '';
      words.hidden = !said.line;
      strip.replaceChildren(paper);
      if (!strip.isConnected) root.append(strip);
    },
    get text() { return strip.isConnected ? strip.textContent : ''; },
  };
}
