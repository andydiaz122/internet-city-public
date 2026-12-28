// All goals of the file, and all sources with what they counted.
import { people } from '../chances.js';
import { titled } from '../words.js';
import { missing } from './ask.js';

const WHERE = { US: 'United States', UK: 'United Kingdom', world: 'the world', several: 'several countries' };
export const countryOf = (country) => WHERE[country] ?? country.replace('US', 'United States').replace('UK', 'United Kingdom');

export function drawGoals(k, desk) {
  if (desk.state !== 'there') return missing(k, desk);
  const rows = (kind) => desk.goals().filter((g) => g.kind === kind).map((g) => {
    const walk = desk.glance(g.id);
    return [k.link(titled(g.name), `internet://rehearsal/goal/${g.id}`), walk ? (walk.whole ? people(walk.whole.middle) : walk.upTo === null ? 'rate unavailable' : `at most ${people(walk.upTo)}`) : '', countryOf(g.country)];
  });
  const head = ['', 'get through', 'location'];
  return [k.p('These goals include practice steps. Estimates use available US government rates and your answers. A missing rate stops the calculation.'), k.p(k.link('Ask for a goal in your own words', 'internet://rehearsal/goal')),
    k.heading('To become'), k.table(rows('career'), { head }), k.heading('To manage'), k.table(rows('goal'), { head }), k.small(k.link('Where the figures come from', 'internet://rehearsal/sources'))];
}

/** What each source is used for: { title, url, year, counted }. The same page may have counted several things. */
export function sourcesOf({ careers, evidence }) {
  const steps = careers.careers.flatMap((c) => c.steps.flatMap((s) => [...(s.src ?? []), ...(s.cost?.src === undefined ? [] : [s.cost.src])].map((at) => ({ at, text: `${titled(c.name)}, ${s.name}${s.of ? `: ${s.of}` : ''}` }))));
  const figures = careers.sources.map(([title, url, year], i) => ({ title, url, year, counted: [...new Set(steps.filter((s) => s.at === i).map((s) => s.text))] }));
  const studies = evidence.effects.map((e) => ({ title: `${e.predictor} and ${e.outcome}`, url: e.url, year: e.year, counted: [e.n ? `${e.n.toLocaleString('en-US')} people${e.k ? ` in ${e.k} studies` : ''}` : 'the number of people is not given'] }));
  return { figures, studies };
}

export function drawSources(k, desk) {
  if (desk.state !== 'there') return missing(k, desk);
  const { figures, studies } = sourcesOf(desk.files), line = ({ title, url, year, counted }) => [k.link(title, url), k.quiet(` ${[year, counted.join('; ')].filter(Boolean).join('. ')}`)];
  return [
    k.p('These figures say how many of a group got through, not why the others did not, and not whether you will. Most were counted in one country and one year, and yours may differ. Your answers move them less than most people think: the steps themselves decide.'),
    k.p(k.link('All goals', 'internet://rehearsal/goals')),
    k.heading(`Who got through: ${figures.length} sources`), k.list(figures.map(line)),
    k.heading(`What makes a difference: ${studies.length} studies`), k.list(studies.map(line)),
  ];
}
