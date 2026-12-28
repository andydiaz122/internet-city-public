// Whom to call. This stands on every card of the stage, because the stage notices only some of the sentences in which somebody needs it.
export const HELP = Object.freeze({
  short: 'If you or somebody else is in danger, stop and call. United States: 988 by call or text, 911 in an emergency. Elsewhere: 112 or your local number.',
  lines: Object.freeze([
    ['United States', 'call or text 988; in an emergency 911'],
    ['Elsewhere', '112 or your local emergency number'],
  ]),
  finder: Object.freeze({ url: 'https://findahelpline.com/', name: 'findahelpline.com', line: 'lists people you can call or write to, by country' }),
});
