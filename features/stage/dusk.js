// The lamps go out. The city has only one sun, and it goes on shining into a room without a roof, so the picture itself is darkened: under the subtitle and the card, which stay as they are.
const STYLE = 'position:fixed;inset:0;z-index:8;pointer-events:none;background:#0a0c12;';
const DARK = 0.62, SECONDS = 1.4;

export function createDusk({ root = document.body } = {}) {
  const veil = document.createElement('div');
  veil.className = 'stage-dusk';
  veil.setAttribute('aria-hidden', 'true');
  return {
    /** @param {boolean} quick  at once, for whoever is calm */
    fall(quick = false) {
      veil.style.cssText = STYLE;
      root.append(veil);
      if (!quick) veil.animate([{ opacity: 0 }, { opacity: DARK }], { duration: SECONDS * 1000, easing: 'ease-in-out' });
      veil.style.opacity = DARK;
    },
    lift() { veil.remove(); },
    get dark() { return veil.isConnected; },
  };
}
