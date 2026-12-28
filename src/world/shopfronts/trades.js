// Which look a shop gets: that of its tenant if tenants.js or fillers.js knows it, otherwise one chosen by the style of the house and the seed.
import { random } from '../../geometry/random.js';
import { FILLERS } from '../../web/sites.js';
import { FILLERS_LOOK } from './fillers.js';
import { SITES_LOOK } from './tenants.js';

const DESIGN_OF_STYLE = {
  castiron: ['castiron'],
  tenement: ['timber', 'timber', 'tile'],
  painted: ['timber', 'deco', 'timber'],
  limestone: ['stone'],
  modern: ['steel'],
  warehouse: ['arch'],
  brownstone: ['timber'],
  cinema: ['landmark'],
  library: ['landmark'],
  temple: ['landmark'],
};

const GENERAL_GOODS = [['books', 'books'], ['stationer', 'stationery'], ['newsagent', 'news'], ['gallery', 'gallery'], ['toys', 'toys'], ['mapmaker', 'maps']];

const PAINTS = ['#2f3b2c', '#32414a', '#5a2a24', '#3b352a', '#23463a', '#2b2a27', '#4a2a2e'];

const fillerOf = (spec) => Object.keys(FILLERS).find((k) => FILLERS[k].name === spec.name);

/** @returns the look of one ground floor, complete: every field a front may read is set. */
export function lookOf(spec) {
  const r = random(spec.seed + '-trade'), c = spec.colours;
  const joke = !spec.enter && spec.name ? FILLERS_LOOK[fillerOf(spec)] : null;
  let look = spec.site ? SITES_LOOK[spec.site] : joke;
  if (!look) {
    const design = spec.ground === 'landmark' ? 'landmark' : r.pick(DESIGN_OF_STYLE[spec.style] || ['timber']);
    const [goods, picture] = spec.trade || r.pick(GENERAL_GOODS);
    const face = r.pick(
      { stone: ['optima', 'baskerville'], steel: ['futura', 'avenir'], arch: ['rockwell', 'gill'], deco: ['futura', 'painter'], landmark: ['optima'] }[
        design
      ] || ['gill', 'clarendon', 'caslon', 'copperplate'],
    );
    look = {
      design,
      lettering: {
        face,
        style: design === 'timber' || design === 'castiron' ? 'gilt' : 'plain',
        spacing: 0.08,
        how: design === 'stone' || design === 'steel' ? 'raised' : 'paint',
        ...(design === 'stone' && { ink: '#2b2019' }), // dark bronze: light letters on light stone cannot be read
      },
      room: [picture, 0.9, 'dome'],
      goods,
      awning: spec.enter && c.awning ? [r.pick([null, '#efe6d2']), ''] : null,
      out: [r.pick(['pots', 'bench', 'chalk'])],
      chalk: [['now open', 'chalk', 0.3], ['come in', 'chalk', 0.26]],
    };
    // Quiet houses: nobody trades here any more, or not today.
    if (!spec.enter && !spec.name)
      look = {
        ...look,
        plan: r.pick(['shutter', 'shutter', 'shutter', 'flat', 'side']),
        closed: r.pick(['curtain', 'curtain', 'papered', 'blind']),
        quiet: true,
        worn: r.range(0.25, 0.6),
        awning: null,
        goods: null,
        room: ['parlour', 0.4, 'none'],
        out: [r.pick(['pots', 'bags', 'none', 'none'])],
        notices: [
          r.pick([
            ['TO LET|ask upstairs', '#f2ecdc'], ['back in|5 minutes|(2009)', '#f2ecdc'], ['we have|moved to|an app', '#e9e2c8'],
            ['no flyers|no cookies', '#f4efe0'],
          ]),
        ],
      };
  }
  const dark = design(look, c);
  return {
    plan: 'side',
    awning: null,
    blade: null,
    out: [],
    notices: [],
    goods: null,
    lamps: false,
    closed: null,
    quiet: false,
    small: false,
    worn: 0.1,
    glass: null,
    plate: null,
    chalk: null,
    trim: c.trim,
    awningColour: c.awning || dark,
    tile: '#ece6d8',
    tileTrim: '#5a2a24',
    board: dark,
    door: c.door && spec.enter ? c.door : dark,
    ...look,
    paint: look.paint || dark,
    lettering: { ink: '#f4ead2', shade: 'rgba(0,0,0,.6)', spacing: 0.06, second: 'script', how: 'paint', ...look.lettering },
    room: look.room || ['gallery', 0.9, 'dome'],
  };
  function design(l, colours) {
    if (l.paint) return l.paint;
    if (l.design === 'castiron') return colours.trim && spec.site === 'bikenyc' ? colours.trim : colours.wall;
    if (colours.awning) return colours.awning;
    return spec.enter ? colours.sash : r.pick(PAINTS);
  }
}
