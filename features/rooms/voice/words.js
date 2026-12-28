// What the page of the voice says. Everything somebody has to know before they say yes stands here in one place, so that it can be read aloud.
export const ADDRESS = 'internet://home/voice', TITLE = 'Who answers you';
export const MAKER = Object.freeze({
  keys: 'https://platform.claude.com/keys/api-keys', prices: 'https://platform.claude.com/docs/en/about-claude/pricing',
  keeps: 'https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data',
  program: 'https://github.com/ggml-org/llama.cpp/releases',
});

export const STATE = Object.freeze({
  off: 'Only the written lines answer. Nothing you type in a room leaves this computer.',
  local: 'A model on this computer helps with the answers. The city gives what you type in a room to that program and to nobody else.',
  claude: 'Claude helps with the answers. What you type in a room leaves this computer and goes to Anthropic.',
});
export const CHANGES = [
  'When you say something to the invented people in a room, the city picks the line that fits best from those that writers have written, and sometimes none fits.',
  'With help, a language model, which is a program that can read and write, picks the line or writes one itself.',
];
/** One remark from a test, and what was answered to it. */
export const EXAMPLE = Object.freeze({
  said: 'I think I\u2019d miss it if it was mine.',
  alone: 'Sunil: Give it ten minutes. Nobody stays neutral in here.',
  helped: 'Sunil: You\u2019d miss cold beer and all.',
  counted: 'We tried sixty remarks that were picked to be hard. The written lines alone fitted 12 or 13 of them, with Claude it was 46 to 52. The judges were two language models and not people. Nobody has counted it for a model on your own computer.',
});
export const CHOOSE = Object.freeze({ off: 'It is off until you have tried it and switched it on.', on: 'It is on. If you choose somebody else, it is off until you have tried that.' });
export const OPTIONS = [
  { id: 'off', name: 'Nobody, only the written lines' }, { id: 'local', name: 'A model on this computer' }, { id: 'claude', name: 'Claude, with a key of your own' },
];

export const LEAVES = Object.freeze({
  claude: 'What you type in a room, the last lines of that talk, and the descriptions of invented people. Not your name, not your profile, not your card.',
  where: 'It goes over the internet to Anthropic, the company that makes Claude. Your key goes along, so Anthropic knows whose account asks. Anthropic keeps what it reads for up to 30 days as a rule, and for up to two years when its safety check stops at something. It says that it trains no model with it unless you allow that.',
  net: 'If you type an e-mail address, a link, a long number or the name you have told the city, the city takes it out first, and tells you so.',
  nameless: 'If you type an e-mail address, a link or a long number, the city takes it out first, and tells you so. You have not told the city your name, so it takes that out only after "my name is".',
  beyond: 'It cannot do more than that. What you tell about your life goes along in your own words, with the names of others in it, and somebody who knows you could recognise you by it.',
  costs: 'It costs money. For every question Anthropic charges the account that your key belongs to, and we get none of it. Set a limit for your spending there too.',
  local: 'Nothing that the city sends. It asks a program on this computer, at 127.0.0.1, and nobody else. What that program does with it the city cannot see: anything that answers there like llama-server gets the talk.',
});
/** What the net has taken out of a question, for whoever has typed it. '' when it was nothing. */
export const leftOut = (left) => (left?.length ? `Left out before the language model read it: ${left.map(({ what, times }) => (times > 1 ? `${what} (${times} times)` : what)).join(', ')}.` : '');
export const MARGO = 'Margo is one of the invented people in the bar. She carried the post for forty-one years.';
export const TOKENS = Object.freeze({ claude: 'A token is a piece of a word. Anthropic charges by tokens, and less for those it remembers.', local: 'A token is a piece of a word.' });
/** How somebody starts a model of their own. The city starts no program itself. */
export const START = Object.freeze({
  steps: [
    'Get the program llama.cpp. It is free.',
    'Get a model for it, a file that ends in .gguf. One that can hold a talk has about 14 gigabytes, and needs a computer with clearly more memory than that.',
    'Start it in a terminal, with the name of your file:',
  ],
  command: (port) => `llama-server -m your-model.gguf --port ${port} --cors-origins localhost`,
  why: 'The last part of that line keeps the websites you visit from talking to your model.',
  slow: 'The first answer of an evening may come too late. Then a written line answers.',
});
export const KEY = Object.freeze({
  none: 'There is no key yet.',
  how: 'A key is one long word by which Anthropic knows whose account pays. Make one there, for a single workspace and with a day on which it ends. It is shown once: copy it and put it in here.',
  lies: 'It lies in your vault. No page shows it, not even this one.',
  browser: 'If your browser offers to remember it, say no. It belongs in your vault and nowhere else.',
  gone: 'The key is gone from your vault. It still works until you delete it at Anthropic as well.',
});
export const LAST = 'Word for word as sent, with what came back. Kept only while the city runs, and in no file.';
export const SHUT = 'Your vault is shut, so the voice stays off.';
export const AWAY = 'The city does not answer at the moment. As long as that is so, only the written lines answer.';
