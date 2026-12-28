// A talk as a tree that grows from left to right: the way that was taken as its trunk, everything else that could have been said as twigs.
// Only places and words; papers.js draws them.
const TRUNK = 290, INDENT = 32;
const LEVELS = [-112, 118, -204, 208, -268]; // of the twigs, from the trunk: up, down, further up, further down
const LETTER = { big: 7.5, small: 6.5 }; // pixels a letter of 16 and of 14 takes on average

/** Whole words in lines of at most so many letters; what does not fit ends in dots. A word longer than a line is cut. */
export function wrap(text, letters, most = 3) {
  const lines = [''];
  for (const word of String(text).split(/\s+/).filter(Boolean).flatMap((w) => (w.length > letters ? w.match(new RegExp(`.{1,${Math.max(1, letters)}}`, 'gu')) : [w]))) {
    if (lines.at(-1) && lines.at(-1).length + 1 + word.length > letters) lines.push('');
    lines.push(`${lines.pop()} ${word}`.trim());
  }
  return lines.length <= most ? lines : [...lines.slice(0, most - 1), `${lines[most - 1].slice(0, Math.max(1, letters - 2)).trimEnd()} …`];
}

/** The forks in the order in which one comes to them. Without a talk it is the way that the first answers lead.
 *  @param {{heard?:{beat:string, text:string, branch:string}[], beat?:string|null, end?:string|null}|null} run the state of a talk
 *  @returns {{forks:{id, asks, name, branches:{kind, means, then, taken:boolean, said:string, to:string}[]}[], end:object|null}} */
export function wayThrough(scene, run = null) {
  const beats = new Map(scene.beats.map((b) => [b.id, b])), ends = new Map(scene.ends.map((e) => [e.id, e])), forks = [];
  const fork = (beat, kind, said) => forks.push({ id: beat.id, asks: beat.asks, name: beat.speaker ?? scene.counterpart.name, branches: beat.branches.map((b) => ({ kind: b.if.kind, means: b.if.means, then: b.then, to: b.go, taken: b.if.kind === kind, said: b.if.kind === kind ? said : '' })) });
  const heard = run?.heard ?? [];
  if (heard.length) {
    for (const h of heard) if (beats.has(h.beat)) fork(beats.get(h.beat), h.branch, h.text);
    if (!run.end && beats.has(run.beat)) fork(beats.get(run.beat), null, '');
    return { forks, end: ends.get(run.end) ?? null, walked: true };
  }
  let at = beats.get(scene.beats[0].id);
  while (at && forks.length < 12) { const [first] = at.branches; fork(at, null, ''); if (ends.has(first.go)) return { forks, end: null, walked: false }; at = beats.get(first.go); }
  return { forks, end: null, walked: false };
}

/** @returns {{width:number, top:number, height:number, lines:{d:string, strong:boolean}[], texts:{x:number, y:number, lines:string[], kind:'asks'|'said'|'other'|'end'}[], dots:{x:number, y:number, strong:boolean}[]}} */
export function treeOf(scene, run = null, { width = 1100 } = {}) {
  const { forks, end, walked } = wayThrough(scene, run), columns = forks.length + (end ? 0.8 : 0.12), wide = (width - 20) / columns, big = Math.floor((wide - INDENT - 10) / LETTER.big), small = Math.floor((wide - INDENT - 14) / LETTER.small);
  const lines = [], texts = [], dots = [];
  forks.forEach((fork, i) => {
    const x = 12 + i * wide, taken = fork.branches.find((b) => b.taken), next = i < forks.length - 1 || end;
    if (next) lines.push({ d: `M${x.toFixed(1)} ${TRUNK} L${(x + wide).toFixed(1)} ${TRUNK}`, strong: walked && Boolean(taken) });
    dots.push({ x, y: TRUNK, strong: walked });
    const asks = wrap(fork.asks, big, 3);
    texts.push({ x: x + INDENT, y: TRUNK - 14 - (asks.length - 1) * 19, lines: asks, kind: 'asks' });
    if (taken) texts.push({ x: x + INDENT, y: TRUNK + 25, lines: wrap(`“${taken.said.trim()}”`, big, 3), kind: 'said' });
    fork.branches.filter((b) => !b.taken).slice(0, LEVELS.length).forEach((branch, n) => {
      const y = TRUNK + LEVELS[n], side = Math.sign(LEVELS[n]);
      lines.push({ d: `M${x.toFixed(1)} ${TRUNK} C${(x + 3).toFixed(1)} ${TRUNK + side * 46} ${(x + 1).toFixed(1)} ${y - side * 8} ${(x + INDENT - 7).toFixed(1)} ${y}`, strong: false });
      texts.push({ x: x + INDENT, y: y + 4 - 9, lines: wrap(branch.means, small, 3), kind: 'other' });
    });
  });
  if (end) {
    const x = 12 + forks.length * wide;
    dots.push({ x, y: TRUNK, strong: true });
    texts.push({ x: x + INDENT - 14, y: TRUNK - 14 - (wrap(end.line, big, 4).length - 1) * 19, lines: wrap(end.line, big, 4), kind: 'end' });
  }
  const top = Math.min(TRUNK - 30, ...texts.map(({ y }) => y - 22)), bottom = Math.max(TRUNK + 30, ...texts.map(({ y, lines: rows }) => y + (rows.length - 1) * 19 + 12)); // only as high as its twigs
  return { width, top, height: bottom - top, lines, texts, dots };
}

/** How long a talk is, in minutes from and to: the shortest and the longest way through it, half a minute to a minute for every question. */
export function minutesOf(scene) {
  const beats = new Map(scene.beats.map((b) => [b.id, b])), known = new Map();
  const deep = (id) => { if (!beats.has(id)) return [0, 0]; if (!known.has(id)) { const all = beats.get(id).branches.map((b) => deep(b.go)); known.set(id, [1 + Math.min(...all.map(([a]) => a)), 1 + Math.max(...all.map(([, b]) => b))]); } return known.get(id); };
  const [least, most] = deep(scene.beats[0].id);
  return [Math.max(1, Math.round(least * 0.5)), Math.max(2, Math.round(most * 0.9))];
}
