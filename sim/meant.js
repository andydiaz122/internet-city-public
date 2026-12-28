// What the ear heard, in this room and at this moment: which line of a web is meant, whose question it is, or that somebody
// only asks on. The ear knows sentences; who sits here and what is being talked about stands in the scene.

const plainName = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const mentions = (text, name) => new RegExp(`(?<!\\p{L})${plainName(name)}(?!\\p{L})`, 'iu').test(text);

/** After one of these a name at the end is not a call: "What do you think of Ines?", "Do you know Ines?", "I met Tobin and Ines." */
const SPEAKS_OF = "(?<!\\b(?:of|about|with|to|for|from|by|than|like|likes|and|or|on|at|as|between|without|against|behind|beside|next|near|poor|old|is|was|are|were|be|(?:it|that|this|he|she|who|what)['’]s|know|knows|ask|asks|asked|tell|tells|told|see|saw|hate|hates|love|loves|trust|trusts|believe|call|called|named|mean|meant|meet|met|marry|married|help|helped|pay|paid|hear|heard))";
/** A question that begins with its verb, right after the name: "Tobin can you …", "Tobin is that true?" */
const TURNED_ROUND = '\\s+(?:(?:you|i|we|he|she|they)\\b|(?:it|that|this|there|the|a|an|your|my|his|her|their|our|any\\w*|somebody|someone)\\b[^.!]*\\w[^.!]*\\?)';
/** Words with an s at the end that are no deed of whoever is named: "Tobin thanks for the beer." */
const NO_DEED = '(?!(?:yes|this|thanks|cheers|perhaps|besides|sometimes|its|his|us|as|lets|whats|hows|theres|wheres|whos)\\b)';
/** After a name without a comma: here somebody is spoken of and not spoken to. "Ines can have him.", "Margo wants to keep it.", "Tobin and Margo". */
const SPOKEN_OF = `(?:(?:(?:has|is|was|will|would|can|could|should|might|must|may|does|did|had)(?:n['’]?t)?|can['’]?t|cannot|won['’]?t)\\b(?!${TURNED_ROUND})`
  + `|(?:and|or|also|always|never(?!\\s+mind)|probably|usually|often|already|hardly|himself|herself|said|told|took|gave|got|went|came|made|knew|saw|found|left|lost|sold|bought|kept|thought|brought|wrote|ran|stood|sat|began|held)\\b|\\p{L}+[^\\se]ed\\b|${NO_DEED}\\p{L}+[^\\ss'’]s\\b)`;
/** "And you, Margo, what do you do?" speaks to Margo. "Ines, Margo, and Tobin" and "my aunt, Margo, has one" do not. */
function betweenCommas(name, people) {
  const others = people.filter((one) => one.name !== name).map((one) => plainName(one.name)).join('|') || '(?!)';
  return new RegExp(`(?<=\\p{L})(?<!(?<!\\p{L})(?:${others}|(?:my|your|his|her|our|their|the|a|an) (?:\\p{L}+ )?\\p{L}+))\\s*,\\s*${plainName(name)}\\s*,\\s*(?!(?:and|or|${others})(?!\\p{L}))`, 'iu');
}
/** "Ines, is that true?" and "Is that true, Ines?": the words without the name, and who was spoken to. */
export function calledIn(text, { people }) {
  for (const { id, name } of people) {
    if (/,.*,/.test(text) && betweenCommas(name, people).test(text)) return { bare: text.replace(betweenCommas(name, people), ', '), called: id };
    const bare = text.replace(new RegExp(`^${plainName(name)}(?:\\s*[,.!?:;…]+\\s*|\\s+(?!${SPOKEN_OF}))`, 'iu'), '').replace(new RegExp(`(?:,\\s*|${SPEAKS_OF}\\s+)${plainName(name)}(?=[.!?]*$)`, 'iu'), '').trim();
    // "And Tobin?" is about Tobin and asks him at the same time.
    if (bare && bare !== text) return { bare, called: id };
  }
  return { bare: text, called: null };
}
/** "Ines can have him." tells something of Ines, and asks nothing. */
export const tellsOf = (text, { people }) => !text.includes('?') && people.some(({ name }) => new RegExp(`^${plainName(name)}(?:['’]s)?\\s+${SPOKEN_OF}`, 'iu').test(text));

const AUX = { does: 'do', is: 'are', was: 'were', has: 'have' };
/** "What does Sunil think?" asks Sunil: "What do you think?" */
export function toYou(text, people) {
  return people.reduce((now, { name }) => now
    .replace(new RegExp(`\\b(does|is|was|has) ${plainName(name)}(?!\\p{L}|['’]s)`, 'iu'), (_, aux) => `${AUX[aux.toLowerCase()]} you`)
    .replace(new RegExp(`(?<!\\p{L})${plainName(name)}['’]s(?!\\p{L})`, 'iu'), 'your')
    .replace(new RegExp(`(?<!\\p{L})${plainName(name)}(?!\\p{L})`, 'iu'), 'you'), text);
}

/** What a meaning loses although the words fit: another subject is under way, the question is somebody else's to answer, or "I would take him" was said of Margo. */
const BESIDE = Object.freeze({ elsewhere: 0.7, notNamed: 0.5, notSpokenTo: 0.8, notLast: 0.93, notThemselves: 0.9 });
const OF_ANOTHER = '?about-other';
const OF_ONESELF = /\b(?:i|i['’](?:m|d|ll|ve)|me|my|mine|we|us|our)\b/i;
const OF_SOMEBODY = /\b(?:he|she|they|him|her|them|his|their)\b/i;

/** Who answers a question that anybody can be asked: whoever was spoken to, else the last speaker, else somebody with an answer. */
function whoseAnswer(question, { to }, scene, of) {
  const answerOf = (who) => scene.heard.find((entry) => entry.about === who && entry.question === question && entry.of === of);
  const asked = scene.people.some(({ id }) => id === to) && to !== of ? to : null;
  const who = asked ?? [scene.spoke, ...scene.people.map(({ id }) => id)].find((one) => one && one !== of && answerOf(one)) ?? null;
  return { question, to: who ?? 'all', entry: who ? answerOf(who) : undefined };
}

/**
 * Everything that the words could mean here, the surest first.
 * @param {string} text  a remark or a part of it, without the name of whoever is spoken to
 * @param {object} scene  see scene.js
 * @param {{to: string, named: boolean, could: (entry: {asks: boolean, key: string}) => boolean}} whom  who is spoken to, whether by name, and what is out of the question
 * @returns {{key: string, sure: number, like: number, entry?: object, question?: string, to?: string, asksOn?: string, on?: string}[]}
 */
export function meantBy(text, scene, whom) {
  const { ear, current, people } = scene;
  const entries = new Map(scene.heard.map((entry) => [entry.key, entry]));
  const callsBy = (web) => (scene.it[web] ?? []).some((name) => mentions(text, name));
  const could = (key, asks) => {
    if (key.startsWith('you:')) return entries.has(key) && !(entries.get(key).asleep && !callsBy(entries.get(key).web)) && whom.could(entries.get(key));
    return (key[0] !== '@' || scene.askable) && whom.could({ key, asks });
  };
  const hear = (words) => ear.rank(words, { current, could });
  const spokenOf = people.find(({ name }) => mentions(text, name));
  const tells = tellsOf(text, scene);

  const asSaid = hear(text).map((one) => {
    const { key } = one;
    if (key[0] === '@') return { ...one, asksOn: key.slice(1) };
    if (key[0] === '#') return { ...one, on: key.slice(1) };
    if (key[0] === '?') return { ...one, ...whoseAnswer(key.slice(1), whom, scene) };
    if (key === '-') return one;
    const entry = entries.get(key);
    if (scene.it[entry.web] && entry.web !== current && !callsBy(entry.web)) return { ...one, entry, sure: one.sure * BESIDE.elsewhere };
    // "What's the matter, Margo?" is Margo's to answer, also when a web has the same question for somebody else.
    if (entry.web) {
      const isTheirs = entry.calls && whom.named && whom.to !== entry.about && spokenOf?.id !== entry.about && !OF_SOMEBODY.test(text);
      return { ...one, entry, sure: one.sure * (isTheirs || (entry.mine && tells && !OF_ONESELF.test(text)) ? BESIDE.notNamed : 1) };
    }
    if (!entry.about || entry.about === whom.to) return { ...one, entry };
    return { ...one, entry, sure: one.sure * (whom.named ? BESIDE.notNamed : people.some(({ id }) => id === whom.to) ? BESIDE.notSpokenTo : scene.spoke === entry.about ? 1 : BESIDE.notLast) };
  });
  if (!spokenOf) return asSaid.filter(({ key }) => key !== OF_ANOTHER).sort(bySure);
  // "What does Sunil do?" is a question for Sunil. "What do you think of Sunil?" is one for somebody else about him.
  const forThem = hear(toYou(text, [spokenOf])).filter(({ key }) => key[0] === '?' || entries.get(key)?.about === spokenOf.id)
    .map((one) => (one.key[0] === '?' ? { ...one, ...whoseAnswer(one.key.slice(1), { to: spokenOf.id }, scene) } : { ...one, entry: entries.get(one.key), to: spokenOf.id }));
  const aboutThem = hear(text.replace(new RegExp(`(?<!\\p{L})${plainName(spokenOf.name)}(?!\\p{L})`, 'giu'), '{name}')).filter(({ key }) => key === OF_ANOTHER)
    .map((one) => ({ ...one, ...whoseAnswer('about-other', { to: whom.to === spokenOf.id ? null : whom.to }, scene, spokenOf.id), sure: one.sure * BESIDE.notThemselves }));
  return [...asSaid.filter(({ key }) => key[0] !== '?'), ...forThem.filter(({ key }) => key !== OF_ANOTHER), ...aboutThem].sort(bySure);
}
const bySure = (a, b) => b.sure - a.sure;
