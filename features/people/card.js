// The paper about one figure: what the profile wrote, what it says about itself, and that nobody behind it knows about this. Drawn from what is given, and nothing else.
import { NETWORKS } from './address.js';
import { breakable, clockOf, dayIn, nameSlip, widthAt } from './fit.js';

const SHOWN = 3;
const theirs = (one) => (one.organisation ? 'The organisation' : 'The person');
const TITLE = 260; // CSS pixels beside "Close" in a window 360 wide, at the 18 px of a card
/** One line, or it would run into the paper below. @param {(text:string)=>number} [measure] */
export const titleOf = ({ profile }, measure = widthAt(18)) => nameSlip(profile.name, { claimed: profile.claimed, width: TITLE, measure });
const source = (post, now) => (post.source === 'invented' ? `Invented, dated ${dayIn(post.time, now)}.` : `Quoted from ${NETWORKS[post.source] ?? post.source}, ${dayIn(post.time, now)}.`);
const pictures = (n) => (n ? ` ${n === 1 ? 'A picture belongs' : `${n} pictures belong`} to it, which only its own page shows.` : '');

/** The post the program would choose comes first, then the newest. */
export const postsOf = ({ profile }, chosen) => { const first = chosen && profile.posts.find((p) => p.id === chosen.post.id); return [...(first ? [first] : []), ...profile.posts.filter((p) => p !== first)].slice(0, SHOWN); };

/** @param k the kit of a sheet  @param {{one:object, chosen:{post, why:string}|null, good:string|null, news:string, now:number}} s one: from round.here()
 *  @param {{mark(post), page(), never(), whom()}} go */
export function drawCard(k, { one, chosen, good, news, now }, go) {
  const { profile, why } = one, invented = profile.network === 'invented', network = NETWORKS[profile.network], posts = postsOf(one, chosen);
  const head = invented ? [k.p(`${breakable(profile.name)} is invented, to show how a figure works. It does not exist anywhere.`)] : [
    k.p(profile.claimed ? 'This profile is claimed: its owner has put the line of this city into it. The figure still moves by itself.' : `This figure stands for a public profile. ${theirs(one)} does not know about this city and does not control the figure.`),
    k.p(`${breakable(profile.name)} on ${network}: `, k.link(`@${profile.handle}`, go.page)),
  ];
  const note = !profile.quotes ? k.p(profile.linksOnly ? 'Its owner wants only links here. So their words are on their own page.' : 'Its owner does not want to be quoted here. So their words are on their own page.')
    : !posts.length ? k.p('Nothing they wrote lately can be shown here. Answers, reposts, what is marked, what is not in English and whatever touches health, politics, religion, grief or somebody\u2019s children stays away. In case of doubt a figure is silent.') : null;
  return [
    ...head,
    news && k.news(news),
    k.heading('What they wrote'),
    ...(note ? [note] : posts.flatMap((post) => [
      k.quote(post.text),
      k.small(source(post, now), pictures(post.pictures), ' ', post.url && k.link('The post itself', post.url), chosen?.post.id === post.id && ` ${chosen.why} A program chose it, and only about half of such choices are good ones.`),
      good === post.id ? k.p('You found this one good, so the figure says it when you meet. ', k.link('Take that back', () => go.mark(null))) : k.p(k.link('Good, let the figure say it', () => go.mark(post))),
    ])),
    k.heading('What they say about themselves'),
    profile.about ? k.quote(profile.about) : k.p('Nothing.'),
    k.rule(),
    k.small(why, invented ? '' : ` Read today at ${clockOf(profile.at)}, forgotten tomorrow at ${clockOf(profile.until)}.`),
    k.list(...(profile.url ? [k.link('Their page', go.page)] : []), k.link('Not this one again', go.never), k.link('Whom you meet here', go.whom)),
  ];
}
