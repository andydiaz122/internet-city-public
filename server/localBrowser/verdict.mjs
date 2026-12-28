// Did the site let the private browser in? When it did not, we say so and leave it at that: no second try in disguise,
// no answering of robot checks, and no waiting until a check lets us in by itself (page.mjs leaves it at once).

const REFUSAL_TEXT = /(access (is |has been )?denied|(you have been|you are|request (was |has been )?|been) blocked|403 forbidden|don['’]t have permission to access|not available in your (country|region))/i;
/** Characters. A page with less text than this has little more to say than "no". */
export const SHORT = 1500;

/** Does it look like a robot check? This is asked inside the page as well (see `watch` in inside.mjs), at the one moment no
 *  check can get past: before it sends us on. So nothing from outside its own body may be used here. An ordinary page must
 *  not be taken for one either, also not while its scripts have yet to fill it.
 *  @param {{status:number, title:string, text:string, length:number, links:number, fields:number, checks:string[]}} seen
 *  @param {boolean} short  whether it has less text than SHORT */
export function looksLikeCheck({ status, title, text, length, links, fields, checks }, short) {
  const TITLE = /^(just a moment(\.{3}|…)?|robot check|human verification|bot verification|client challenge|security (check|verification)|vercel security checkpoint)$|^(attention required! \| cloudflare|(verify|verifying|making sure) (that )?you(['’]| a)re |checking your browser|ddos-guard|pardon our interruption)|(^|[-–|:] )are you (a )?(human|robot|bot)\??$/i;
  const TEXT = /((verify(ing)?|confirm|prove|make sure|making sure|check|let us know) (that )?you(['’]| a)re (a )?(human|not a (ro)?bot)|unusual traffic from your|enable javascript and cookies to continue|please enable js and disable any ad blocker|complete the security check to access|checking (if the site connection is secure|your browser before)|bots use duckduckgo too|sending automated (requests|queries))/i;
  // These are on the page only while a check is going on; the others also stand beside ordinary forms.
  const CERTAIN = ['#challenge-form', '#challenge-running', '#cf-challenge-running', '#px-captcha', '.anomaly-modal__title', '#captcha-form', '[id^="sec-if-cpt"]', 'iframe[src*="captcha-delivery.com"]'];
  if (checks.includes('.anomaly-modal__title')) return true; // it lies on top of a page full of text
  if (!short) return false; // a real page
  if (checks.some((c) => CERTAIN.includes(c))) return true;
  if (fields > 1) return false; // a form that wants to be sure who fills it in
  return TITLE.test(title.trim()) || TEXT.test(text) || (checks.length > 0 && !fields && (status >= 400 || (length < 400 && links < 4)));
}

/** Some services say it in the answer itself. Then the check need not even be loaded. @param {Record<string,string>} headers */
export const isCheck = (headers) => Boolean(headers['cf-mitigated'] || headers['x-vercel-mitigated'] === 'challenge' || /challenge|captcha/i.test(headers['x-amzn-waf-action']) || /^datadome$/i.test(headers.server));

const WORDS = {
  robot_check: (host) => `${host} stops automated browsers with a robot check. Open it in your own browser.`,
  refused: (host) => `${host} does not let the private browser in. Open it in your own browser.`,
  locked: (host) => `${host} asks for a name and a password in a window that only your own browser has.`,
  trouble: (host) => `${host} has a problem of its own at the moment. Try again later.`,
  empty: (host) => `${host} showed the private browser an empty page. Open it in your own browser.`,
};

export const checkWords = WORDS.robot_check;

/** @param {{host:string, status:number, headers:Record<string,string>, title:string, text:string, length:number, links:number, fields:number, pictures:boolean, checks:string[]}} seen
 *  @returns {{ok:boolean, reason:''|'robot_check'|'refused'|'trouble'|'empty', message:string, title:string}} */
export function judge(seen) {
  const { host, status, headers, title, text, length, links, pictures } = seen;
  const say = (reason, words = reason) => ({ ok: !reason, reason, message: reason ? WORDS[words](host) : '', title });
  const short = length <= SHORT;
  if (isCheck(headers) || looksLikeCheck(seen, short)) return say('robot_check');
  if (short) {
    if (status === 401 && /^\s*(basic|digest|ntlm|negotiate)\b/i.test(headers['www-authenticate'])) return say('refused', 'locked');
    if ([401, 403, 407, 429, 451].includes(status) || status === 999) return say('refused');
    if (status >= 500) return say('trouble');
    if (length < 600 && links < 4 && REFUSAL_TEXT.test(`${title} ${text}`)) return say('refused');
  }
  return say(length < 3 && !pictures ? 'empty' : '');
}
