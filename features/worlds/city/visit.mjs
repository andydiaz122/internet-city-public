// One page of the city, and the one world it is in. The page says what the visitor wants; from here it goes out, signed for that world, and
// what comes back is read and cleaned before the page gets it. The page goes away: so does the figure in the world.
import { randomUUID } from 'node:crypto';
import { holds } from '../../../server/vault/identity.mjs';
import { createAllowance } from '../../../src/web/presence/rules.js';
import { alongIn } from '../card.js';
import { CLOSE, LIMITS, cleanCard, fromWorld, goesAlong, isKey, mailPlaceOf, opened, parse, placeOf, readWorldAddress, signed } from '../protocol.js';
import { ENDINGS, NONSENSE, hello } from './greet.mjs';
import { kept } from './kept.mjs';
import { createNotes, daily } from './notes.mjs';

const PAUSES = [1000, 2000, 4000, 8000, 15_000, 30_000]; // ms before the next try
const NONSENSICAL = { rate: 0.1, burst: 20 }, TALKATIVE = { rate: 400, burst: 1200 }; // messages from a world before the city hangs up
const HEAVY = 4096; // bytes: a longer message counts for several
const STEP = 18; // bytes: one step of oneself
const FINAL = new Set(['version', 'elsewhere', 'crowd', 'room', 'full', 'rude', 'strange', 'changed', 'nonsense', 'keys_off', 'others_off', 'open_line', 'no_world']);
const now = () => performance.now();

/** @param {{ws:object, policy:object, vault:()=>Promise<object>, identity:()=>Promise<object>, log:Function, pauses?:number[], patience?:number}} o ws: the line to the page; onLeft(address): the visitor has left that world for good */
export function createVisit({ ws, policy, vault, identity, log, onLeft = () => {}, pauses = PAUSES, patience }) {
  const notes = createNotes({ vault }), reach = (address) => notes.reach(address, { policy, patience });
  let visit = null; // { address, name, how, card, friends, line, tries, timer, sent, said, told }; told: the keys that have gone to this world since the visitor went in
  const tell = (message) => ws.send(JSON.stringify(message));
  const sorry = (error) => {
    if (!error.code) log(`worlds: ${error.stack || error}`);
    return { why: String(error.code || 'broken'), message: error.code && error.message ? error.message : 'Something went wrong in your city. Try it again.' };
  };

  /** friends: the keys the visitor has said yes to. Whom they keep as a friend later goes along the next time, when the page has counted them */
  async function enter({ address, how, card, friends }) {
    leave();
    const at = readWorldAddress(address);
    if (at.sorry || !['walk', 'look'].includes(how)) return tell({ type: 'state', state: 'out', address, why: 'address', message: at.sorry || 'That is no way to go in.' });
    visit = { ...at, how, card: how === 'walk' ? cleanCard(card) : null, friends: new Set(Array.isArray(friends) ? friends : []), line: null, tries: 0, timer: null, sent: `world/${randomUUID()}`, said: 0, told: { friends: new Set(), shut: new Set() } };
    return connect(visit);
  }

  async function connect(mine) {
    const current = () => visit === mine;
    if (!mine.tries) tell({ type: 'state', state: 'connecting', address: mine.address, how: mine.how });
    let line = null, out = false; // out: the card is on its way
    try {
      const box = await vault(), before = kept(box, 'world', mine.address), known = before && !before.left ? before : null;
      line = await reach(mine.address);
      if (!current()) return line.close();
      const { greeting } = line, me = mine.how === 'walk' ? (await identity()).at(placeOf(mine.address)) : null;
      const along = goesAlong(mine.how === 'walk' ? box.all('met') : [], mine.address), friends = along.friends.filter((id) => mine.friends.has(id));
      // What the visitor would want to know again has to be written down first: without it no door that they have shut would stay shut.
      const entry = { address: mine.address, name: greeting.name, key: greeting.id, since: known?.since ?? new Date().toISOString(), last: new Date().toISOString(), how: mine.how, card: mine.card ?? known?.card ?? null };
      const note = async () => {
        if (!box.put({ kind: 'world', id: mine.address, source: 'others', value: entry })) throw Object.assign(new Error('You have switched off what your city keeps about others. Without it no door you shut would stay shut, so your city does not go into a world.'), { code: 'others_off' });
        mine.name = greeting.name;
        for (const id of friends) mine.told.friends.add(id);
        for (const id of along.shut) mine.told.shut.add(id);
        await writeDown(mine);
        out = true;
      };
      const welcome = await hello(line, { how: mine.how, me, card: mine.card, friends, shut: along.shut, known: known?.key, note });
      if (!current()) return line.close();
      Object.assign(mine, { line, me, tries: 0, nonce: greeting.nonce, key: greeting.id });
      const may = createAllowance(NONSENSICAL, now), mayTalk = createAllowance(TALKATIVE, now);
      tell({ type: 'state', state: 'in', address: mine.address, how: mine.how, name: greeting.name, me: me?.id ?? null, card: mine.card });
      tell(welcome);
      line.take((data, binary) => {
        if (!current()) return;
        // Counted before it is read, because reading is what it costs.
        let few = true;
        for (let i = 0; few && i <= data.length; i += HEAVY) few = mayTalk();
        const message = few && !binary ? fromWorld(data) : null;
        if (!few || (!binary && !message && !may())) { line.ws.onClose(() => {}); end(mine, 'nonsense', NONSENSE); line.close(CLOSE.rude); return; }
        if (binary) { if (data.length < 3000) ws.send(data); } else if (message) tell(message);
      });
      line.ws.onClose((code) => { if (!current() || mine.line !== line) return; mine.line = null; const [why, message] = ENDINGS[code] || ['gone', '']; if (FINAL.has(why)) end(mine, why, message); else again(mine, `${mine.name} cannot be reached. Your city keeps trying.`); });
    } catch (error) {
      line?.close();
      if (!current()) return;
      const { why, message } = sorry(error);
      // A world that has never answered is a wrong address; one that has comes back.
      if (FINAL.has(why) || !mine.nonce) end(mine, why, message); else again(mine, message);
    } finally {
      if (line && !out) await notes.asked(mine.address, line.greeting.name).catch((error) => log(`worlds: ${error.message}`));
    }
  }
  function again(mine, message) {
    const pause = pauses[Math.min(mine.tries, pauses.length - 1)] * (0.8 + Math.random() * 0.4);
    mine.tries += 1;
    tell({ type: 'state', state: 'lost', address: mine.address, how: mine.how, name: mine.name, message });
    mine.timer = setTimeout(() => connect(mine), pause);
  }
  function end(mine, why, message) {
    if (visit === mine) leave();
    tell({ type: 'state', state: 'out', address: mine.address, name: mine.name, why, message });
  }

  /** What has left this computer, one entry for each visit: written before the card goes out, and again before the world learns more. */
  function writeDown(mine) {
    const { card, how, said, name, address, sent, told } = mine, figure = card && Object.keys(card.look).length ? ', your figure and clothes' : '', whom = alongIn({ friends: told.friends.size, shut: told.shut.size });
    const what = how === 'look' ? 'No card. That somebody looks on, and where from: your internet address, as with every website'
      : `Your internet address and your card: ${card.name ? `the name ${card.name}` : 'no name'}${figure}${card.line ? `, the sentence "${card.line}"` : ''}.${whom && ` Also ${whom}.`} Then where you walk${said ? `, and ${said === 1 ? 'one thing' : `${said} things`} you said` : ' and what you say'}`;
    return notes.write(address, { id: sent, name, what, why: how === 'look' ? 'You looked in without a card' : 'You went in' });
  }

  function leave() {
    const mine = visit;
    visit = null;
    if (!mine) return;
    clearTimeout(mine.timer);
    mine.line?.close(CLOSE.bye);
    if (mine.said) writeDown(mine).catch((error) => log(`worlds: ${error.message}`));
  }

  const ACTIONS = {
    enter,
    out: () => { const address = visit?.address; leave(); tell({ type: 'state', state: 'out', address, why: 'asked' }); },
    /** Who answers there? Nothing about the visitor is said. */
    async look({ address }) {
      const at = readWorldAddress(address), answer = (more) => tell({ type: 'looked', asked: String(address).slice(0, 200), address: at.address, ...more });
      if (at.sorry) return answer({ message: at.sorry });
      try { const line = await reach(at.address); line.close(); await notes.asked(at.address, line.greeting.name); return answer({ name: line.greeting.name, key: line.greeting.id, people: line.greeting.people, unseen: line.greeting.unseen, days: line.greeting.days }); } catch (error) { return answer(sorry(error)); }
    },
    /** "Forget me", signed; the world signs that it has. Then the key goes, whatever happens: to that address the visitor is a stranger from now on.
     *  without: the visitor does not want to wait for a receipt */
    async forget({ address, without = false }) {
      const box = await vault(), known = kept(box, 'world', address), who = await identity();
      if (!known || known.left) return tell({ type: 'left', address, message: 'You are not in that world.' });
      if (visit?.address === address) { leave(); tell({ type: 'state', state: 'out', address, why: 'asked' }); }
      let receipt = null, message = '';
      if (!without) {
        try {
          const me = who.at(placeOf(address)), line = await reach(address);
          let out = false;
          const note = async () => { await notes.write(address, { id: daily('forget', address), name: known.name, what: 'A signed "forget me", under the key by which it knew you there, and your internet address', why: 'You left it for good' }); out = true; };
          try { await hello(line, { how: 'mail', me, known: known.key, note }); } finally { if (!out) await notes.asked(address, line.greeting.name); }
          line.ws.send(JSON.stringify({ type: 'forget', ...signed(me, 'forget', { world: known.key, nonce: line.greeting.nonce, id: me.id }) }));
          const { said, sign } = await line.next('receipt'), says = said.length <= LIMITS.receipt && opened(holds, known.key, 'receipt', { said, sign }, { world: known.key, nonce: line.greeting.nonce });
          line.close();
          if (!says || says.what !== 'forgotten' || says.id !== me.id) throw Object.assign(new Error('The world answered, but its signature does not fit.'), { code: 'receipt' });
          receipt = { said, sign, at: new Date().toISOString(), days: line.greeting.days }; // by our own clock: what the world says about the time stands in its words
        } catch (error) { return tell({ type: 'left', address, ...sorry(error) }); }
      } else message = 'You left without a receipt.';
      box.put({ kind: 'world', id: address, source: 'others', value: { ...known, left: new Date().toISOString(), receipt } });
      who.leave(placeOf(address));
      who.leave(mailPlaceOf(address));
      onLeft(address);
      return tell({ type: 'left', address, receipt: Boolean(receipt), message });
    },
    say({ text }) { if (visit?.line && visit.how === 'walk' && visit.line.ws.send(JSON.stringify({ type: 'say', text: String(text).slice(0, 400) }))) visit.said += 1; },
    async card({ card }) {
      const mine = visit;
      if (!mine?.line || mine.how !== 'walk') return;
      mine.card = cleanCard(card);
      const box = await vault(), known = kept(box, 'world', mine.address);
      if (known) box.put({ kind: 'world', id: mine.address, source: 'others', value: { ...known, card: mine.card } });
      await writeDown(mine);
      mine.line?.ws.send(JSON.stringify({ type: 'card', ...signed(mine.me, 'card', { world: mine.key, nonce: mine.nonce, card: mine.card }) }));
      tell({ type: 'mine', card: mine.card });
    },
    /** While the line is broken nothing is sent: the next greeting takes the shut doors along. */
    async shut({ id, on }) {
      const mine = visit;
      if (!mine?.line || mine.how !== 'walk' || !isKey(id)) return;
      mine.told.shut.add(id);
      await writeDown(mine);
      mine.line?.ws.send(JSON.stringify({ type: 'shut', ...signed(mine.me, 'shut', { world: mine.key, nonce: mine.nonce, id, on: on === true }) }));
    },
  };

  ws.onMessage(async (data, binary) => {
    if (binary) { if (visit?.line && visit.how === 'walk' && data.length <= STEP) visit.line.ws.send(data); return; }
    const message = parse(data);
    if (!message || !Object.hasOwn(ACTIONS, message.do)) return;
    try { await ACTIONS[message.do](message); } catch (error) { tell({ type: 'trouble', do: message.do, ...sorry(error) }); }
  });
  ws.onClose(leave);
  return { close() { leave(); ws.close(CLOSE.leaving, 'The city is closing'); } };
}
