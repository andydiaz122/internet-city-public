// What a browser shows at the address of a world: what this is, what it keeps, how to come in. No script, no cookie, nothing from elsewhere.
import { LIMITS } from '../protocol.js';

const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const people = (n) => (n === 0 ? 'Nobody is there just now.' : n === 1 ? 'One person is there just now.' : `${n} people are there just now.`);

export const HEADERS = {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

/** @param {{name:string, host:string, here:number, unseen:number}} o host: the address under which the browser came */
export const frontPage = ({ name, host, here, unseen }) => `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safe(name)}</title>
<style>body{font:18px/1.5 Times,"Times New Roman",serif;max-width:38em;margin:3em auto;padding:0 1em;color:#000;background:#fff}h1{font-size:2em;margin:0}h2{font-size:1.2em;margin:1.6em 0 .2em}p,ul{margin:.4em 0}.quiet{color:#555}code{font:16px/1.5 Menlo,monospace;background:#f1f1f1;padding:.1em .3em;overflow-wrap:anywhere}</style>
<h1>${safe(name)}</h1>
<p>This is a world: a place where people who walk through the same city can see and hear each other. The city is a program on your own computer in which houses are websites. ${people(here)}${unseen ? ` ${unseen === 1 ? 'One more looks' : `${unseen} more look`} on without a card.` : ''}</p>
<h2>How to come in</h2>
<p>In your city, open <code>internet://home/worlds</code> and type this address:</p>
<p><code>${safe(host)}</code></p>
<p>Before your card is sent you see it: a name, one sentence of your own and how your figure looks. If you have friends here, or have shut the door on somebody, your city says that this world learns it. There is no account and no password.</p>
<h2>What this world keeps</h2>
<ul><li>Of you: nothing. Your card, where you walk and the doors you have shut are in its memory while you are here, and gone when you leave. The friends you name are used once, to choose your street. For a short time it counts in its memory how many people came in from one internet address, so that nobody can drive the others out by coming and going. It has no list of who was here.</li>
<li>Of what is said: nothing. It is passed on to whoever stands within ${LIMITS.hears} metres.</li>
<li>For clubs: closed envelopes, for ${LIMITS.days} days at most. This world cannot open them and does not write down who left them. For an hour it counts in its memory how many came from one address, so that nobody can fill it up.</li></ul>
<h2>What this world can see</h2>
<p>While you are here: your card, where you walk, what you say, whom of the people here you name as friends or shut out, and the internet address of your computer, as with every website. When you come back, it can know you by the key your city has made for it. That is what the program does that this page comes with; whoever runs a world could change it. So say here what you would say in the street.</p>
<p class="quiet">Up to 40 people share a street. Whoever is a nuisance can be shut out by anybody, for themselves.</p></html>`;
