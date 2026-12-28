// What Robin Vale, who does not exist, has asked for, refused and opened in the streets. Everybody and everything named here is invented.
const HOUR = 3_600_000, DAY = 24 * HOUR;
const MET = [
  ['opened', 'A lighthouse keeper’s last winter', 'history'], ['stayed', 'Letters from a lighthouse, 1871', 'history', 48], ['saved', 'A tide clock made from a biscuit tin', 'projects'], ['opened', 'How tides are drawn on old maps', 'history'],
  ['opened', 'Two moons over the harbour', 'space'], ['saved', 'The harbour at night, forty photographs', 'art'], ['opened', 'A tide table for the moon', 'space'], ['less', 'Ten headlines nobody needs', 'journalism'], ['stayed', 'A kettle that remembers', 'projects', 21], ['opened', 'Restoring a harbour crane', 'engineering'],
];

/** @returns {{kind:string, source:string, value:object, id?:string, at:number}[]} */
export function demo(now) {
  const rule = (value, days) => ({ kind: 'rule', source: 'you', value, at: now - days * DAY });
  return [
    ...['space', 'history', 'projects'].map((name, i) => rule({ what: 'more', of: 'subject', name }, 20 - i)),
    rule({ what: 'never', of: 'author', name: 'Max Stand-In', handle: 'max-stand-in.example' }, 9),
    rule({ what: 'less', of: 'subject', name: 'sport', until: new Date(now + 9 * DAY).toISOString().slice(0, 10) }, 5),
    rule({ what: 'never', of: 'words', name: 'giveaway' }, 3),
    ...MET.map(([what, title, subject, seconds], i) => ({
      kind: 'signal', source: 'walking', id: `street/${what}/demo/${i}`, at: now - (MET.length - i) * DAY,
      value: { item: `demo ${i}`, what, title, subject, shelf: 'demo', ...(seconds && { seconds }), ...(what === 'saved' && { url: `https://${subject}.example/${i}`, from: 'Ada Example' }) },
    })),
    { kind: 'note', source: 'you', id: 'street/settings', at: now - 8 * DAY, value: { surprise: 5, forgotten: {} } },
  ];
}
