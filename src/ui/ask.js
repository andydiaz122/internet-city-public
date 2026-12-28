// Asks the world to do something. Whatever goes wrong there becomes a sentence for the visitor and a line for the developer.

// What was said about one way is out of date as soon as the visitor sets out on the next.
const WAYS = new Set(['go', 'use', 'back', 'year', 'leave']);

/** @param {(text:string)=>()=>void} tell  returns what takes the sentence away again */
export function createAsk(actions, tell) {
  let forget = () => {};
  return async function ask(name, ...args) {
    const way = WAYS.has(name);
    if (way) { forget(); forget = () => {}; }
    const act = actions?.[name];
    if (typeof act !== 'function') {
      console.warn(`The city has no action "${name}".`);
      tell('The city cannot do that yet.');
      return { ok: false };
    }
    try {
      const answer = await act(...args); // called at once: opening a browser tab is only allowed inside the click itself
      if (answer?.message) { const away = tell(answer.message); if (way) forget = away; }
      return { ...(typeof answer === 'object' ? answer : null), ok: answer?.ok !== false };
    } catch (error) {
      console.warn(`The action "${name}" failed: ${error?.message || error}`);
      tell('That did not work. Please try it once more.');
      return { ok: false };
    }
  };
}
