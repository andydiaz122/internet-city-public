// internet://home/rooms/talk: a room as a page. The lines come at the pace of the talk, each with the name of whoever says it; below them one field and what else
// one can do at a table: say nothing, sit down, get up, stop.
import { HELP } from '../stage/help.js';
import { described, first, growing, row, set, soft } from './setting.js';
import { sceneInWords } from './telling.js';

export const ADDRESS = 'internet://home/rooms/talk';
const MOST = 600; // letters in one remark: nobody says more in one breath
const HIGH = 'max(8em, min(46%, 100% - 16em))'; // of the page: below it the field and the words under it stay where they are, also on the small sheet in the town

const SCENE = 'talk-scene', BACK = 'talk-back', TABLE = 'talk-table';

const ROWS = {
  says: (k, { name, text }) => k.p(k.strong(`${name}: `), soft(text)),
  yours: (k, { name, text }) => set(k.p(k.strong(`${name}: `), soft(text)), { 'aria-live': 'off', style: 'padding-left:1.6em;' }), // whoever has just typed it need not hear it again
  'throws-in': (k, { name, text }) => k.small(`${name}: ${text}`),
  seen: (k, { text }) => k.small(text),
};

const help = (k) => k.small(HELP.short);

/** How it came to its end, for the last line of the page. */
const ENDS = { 'you left': 'You have gone.', 'they left': 'They have gone.', 'time is up': 'The time is up.', 'nothing left': 'Nobody has anything left to say.', ended: 'It is over.' };

const AFTER = {
  cut: (k, { talking }, act) => [k.large(talking.cut), first(k.link('Go on', act.next), 'go on')],
  over: (k, { talking }, act) => [
    k.large(ENDS[talking.over?.why] ?? ENDS.ended),
    k.p(first(k.link(talking.said ? 'Read your sheet' : 'Back to the rooms', talking.said ? act.sheet : act.drop), 'read')),
    !talking.said && k.small('You have listened. There is a sheet when you have said something.'),
  ],
  stopped: (k, { talking, asked }, act) => [
    k.large('It has stopped. Nobody asks why.'),
    row(k, first(k.link('Leave it', act.drop), 'leave it'), k.link('Go on from the same place', act.goOn), talking.said > 0 && k.link('Read your sheet', act.sheet)),
    k.small('Leave it, and nothing of it is kept.', asked && ' The mirror only counts that an evening went.'),
  ],
  danger: (k, _, act) => [
    first(k.large('This is not part of the room.'), 'danger'),
    k.p('The talk has stopped. If you or somebody else is in danger, or you think about harming yourself, please talk to a person now.'),
    k.table(HELP.lines.map(([where, how]) => [where, k.strong(how)])),
    k.p(k.link(HELP.finder.name, () => act.outside(HELP.finder.url)), ` ${HELP.finder.line}.`),
    k.p(k.link('Leave this page', act.drop)),
  ],
};

/** The field and the links while the talk goes on. */
function below(k, { talking, draft, voiceSays, says }, act) {
  const { phase, waits, held } = talking;
  if (phase === 'leaving') return [k.p('You are on your way out and still hear them.'), row(k, first(k.link('That is enough', act.sheet), 'enough'))];
  return [
    voiceSays && k.small(voiceSays),
    held && !waits && set(k.p('You are back where you were. They wait for you.'), { id: BACK }),
    says && set(k.p(k.quiet(`On the table tonight: “${soft(says)}”`)), { id: TABLE }),
    described(k.field({ label: 'You say', value: draft, most: MOST, focus: true, onInput: act.writes, onEnter: act.say }), [held && !waits ? BACK : SCENE, says && TABLE].filter(Boolean).join(' ')), // whoever cannot see the page is told with the field where they are
    row(k, k.link('Say it', act.sayIt), k.link(held ? 'Go on' : 'Say nothing', act.nothing), phase === 'near' ? k.link('Sit down', act.sit) : k.link('Get up', act.leaveTable), k.link('Stop', act.stop)),
    k.check({ label: 'The others wait after every line', on: waits, note: 'Enter in the empty field lets them go on.', onChange: act.waitForMe }),
  ];
}

/** @param {object} s  talking: see talking.js; draft: what stands in the field; says: the sentence that lies on the table tonight, or null  @param {object} act what the words do */
export function drawTalk(k, s, act) {
  if (!s.talking) return [k.p('Nobody is talking here.'), k.p(first(k.link('What lies before you?', act.leave), 'back'))];
  const { rows, stage, phase } = s.talking;
  if (phase === 'danger') return AFTER.danger(k, s, act);
  return [
    growing(k, HIGH, 'What is said', [set(k.small(`${sceneInWords(stage)}${s.talking.alone ? '' : ' You stand beside them.'}`), { id: SCENE }), ...rows.map((one) => ROWS[one.kind](k, one))]),
    ...(AFTER[phase] ? AFTER[phase](k, s, act) : below(k, s, act)),
    help(k),
  ];
}
