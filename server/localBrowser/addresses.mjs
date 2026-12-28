// About addresses: what kind they are, and what the visitor is told when one does not open here.
export const isWeb = (address) => /^https?:/i.test(address);
export const isForeign = (address) => /^[a-z][a-z0-9+.-]*:/i.test(address) && !/^(https?|about|blob|data|javascript):/i.test(address);
/** As Chrome writes it when it asks the site for it. */
export const asRequested = (address) => new URL(address).href.split('#')[0];

/** The name of a site as people say it, or the address itself when it has none. */
export const hostOf = (address) => { try { return new URL(address).hostname.replace(/^www\./, '') || address; } catch { return address; } };
const decode = (text) => { try { return decodeURIComponent(text); } catch { return text; } };

export const silentWords = (address) => `${hostOf(address)} did not answer, or its connection is not safe.`;
export const fileWords = (address) => `${hostOf(address)} sends a file here and not a page. Your own browser can fetch it.`;
export function programWords(address) {
  const [, scheme, rest] = address.match(/^([^:]+):([^?]*)/), whom = decode(rest).slice(0, 120);
  if (scheme === 'mailto' && whom) return `That link writes an e-mail to ${whom}. Use your own mail program for it.`;
  if (scheme === 'tel' && whom) return `That link calls ${whom}. Use your telephone for it.`;
  return `That link belongs to another program (${scheme.slice(0, 40)}), so it does not open here.`;
}
