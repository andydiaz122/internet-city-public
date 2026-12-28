// The subjects a title may be counted under, and the one word a calendar entry becomes. What fits no word here is "other" or "busy" and is forgotten.
// There is no subject here for health, faith, politics, love or origin, and none may be added.
import { touchy } from '../hush.js';

const TOPICS = {
  software: /\b(code|coding|program\w*|python|javascript|typescript|rust|linux|software|developer\w*|compiler\w*|github|react|web dev\w*|algorithm\w*)\b/i,
  games: /\b(game\w*|gaming|minecraft|speedrun\w*|playthrough|let's play|chess|nintendo|playstation|xbox)\b/i,
  space: /\b(space|nasa|rocket\w*|astronom\w*|planet\w*|telescope\w*|galax\w+|orbit\w*)\b/i,
  science: /\b(science|scientist\w*|physics|chemistry|experiment\w*|quantum)\b/i,
  mathematics: /\b(math\w*|geometry|calculus|statistics|theorem\w*)\b/i,
  history: /\b(history|historical|ancient|medieval|archaeolog\w*|museum\w*)\b/i,
  art: /\b(art|arts|painting\w*|draw|drawing\w*|sketch\w*|sculpt\w*|illustration\w*|watercolou?r\w*)\b/i,
  design: /\b(design\w*|typography|architecture|furniture|interior\w*)\b/i,
  making: /\b(woodwork\w*|workshop|diy|carpent\w*|joinery|how to build|maker\w*|3d print\w*|repair\w*|restor\w*)\b/i,
  engineering: /\b(engineer\w*|bridge\w*|electronic\w*|arduino|robot\w*|machine\w*|mechanic\w*)\b/i,
  music: /\b(music\w*|guitar\w*|piano\w*|concert\w*|album\w*|song\w*|jazz|orchestra\w*|synth\w*)\b/i,
  film: /\b(film\w*|movie\w*|cinema\w*|trailer\w*|director\w*)\b/i,
  cooking: /\b(cook\w*|recipe\w*|bak(?:e|ing|ery)|kitchen\w*|bread|chef\w*)\b/i,
  sport: /\b(football|soccer|tennis|basketball|running|marathon\w*|climbing|cycling|swimming|gym|workout\w*|yoga|olympic\w*|nba|nfl)\b/i,
  books: /\b(book\w*|novel\w*|reading|literature|poet\w*|author\w*)\b/i,
  nature: /\b(nature|garden\w*|bird\w*|animal\w*|forest\w*|wildlife|ocean\w*|plant\w*)\b/i,
  economics: /\b(econom\w+|market\w*|business\w*|startup\w*|finance\w*)\b/i,
  photography: /\b(photo\w*|camera\w*|lens\w*|lightroom)\b/i,
  languages: /\b(learn (?:english|spanish|french|german|italian|japanese)|vocabulary|grammar|pronunciation)\b/i,
};
/** @returns {string|null} */
export const topicOf = (text) => (touchy(text) ? null : Object.entries(TOPICS).find(([, like]) => like.test(text))?.[0] ?? null);
export const HOW_TO = /\b(how to|tutorial\w*|lesson\w*|course|for beginners|step by step|learn)\b/i;

const WORDS = [
  ['sport', /\b(sport\w*|gym|run|running|jog\w*|swim\w*|yoga|pilates|football|soccer|tennis|basketball|volleyball|climb\w*|bouldering|workout|fitness|cycling|bike ride|rowing|hik(?:e|ing)|training session|match|badminton|squash)\b/i],
  ['class', /\b(class|classes|lesson\w*|course\w*|lecture\w*|seminar\w*|school|tutorial\w*|workshop\w*|exam\w*|study|studying|homework|university|college)\b/i],
  ['club', /\b(club\w*|choir|band practice|rehearsal\w*|meetup|chess|book group|reading group|volunteer\w*|society|orchestra)\b/i],
  ['travel', /\b(flight\w*|fly to|train to|bus to|travel\w*|trip|airport|hotel|vacation|holiday\w*|journey|check-?in|boarding|drive to)\b/i],
  ['work', /\b(work\w*|shift\w*|meeting\w*|stand-?up|call|1:1|one on one|review|sync|sprint\w*|office|deadline\w*|client\w*|customer\w*|project\w*|presentation\w*|planning|kick-?off|retro|interview\w*|demo)\b/i],
];
export const CALENDAR_WORDS = ['work', 'class', 'sport', 'club', 'travel', 'busy'];
/** One word instead of the title. Whatever is nobody's business becomes "busy", like everything that fits nowhere. */
export const wordOf = (title) => (touchy(title) ? 'busy' : WORDS.find(([, like]) => like.test(title))?.[0] ?? 'busy');
