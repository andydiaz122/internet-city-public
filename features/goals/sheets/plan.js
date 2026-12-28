// The last thing on a page of the goal desk: one sentence of the visitor's own.
export const sentence = ({ when, then }) => (when ? `If it is ${when}, then I ${then}.` : `Next I ${then}.`);

/** "If it is …, then I …": the visitor's own sentence. @param {{next:object|null, typed:object, save:(when:string, then:string)=>void, again:()=>void, example:string}} o  typed: what stands in the fields and is not kept yet */
export function planFields(k, { next, typed, save, again, example }) {
  function keep(more = {}) {
    const { when, then } = { when: typed.when ?? next?.when ?? '', then: typed.then ?? next?.then ?? '', ...more };
    typed.empty = !then.trim() && !next;
    if (typed.empty) { again(); return; } // nothing is thrown away: the fields stay as they are
    typed.when = typed.then = undefined;
    save(when, then);
  }
  return [
    k.field({ label: 'If it is …', value: next?.when ?? '', placeholder: 'Monday evening', most: 120, onInput: (v) => { typed.when = v; }, onEnter: (when) => keep({ when }) }),
    k.field({ label: 'then I …', value: next?.then ?? '', placeholder: example, most: 200, onInput: (v) => { typed.then = v; }, onEnter: (then) => keep({ then }) }),
    k.p(k.link('Keep it on my page at home', () => keep())), k.news(typed.empty ? 'Write down first what you will do then.' : next ? `Kept: ${sentence(next)}` : ''),
  ];
}
