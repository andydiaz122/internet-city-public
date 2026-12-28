// The voice of whoever is on the stage: one that lies on this computer, never one that sends the words away to be spoken. Without one there are only words.
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|kathy|grandma|grandpa/i;

/** @param {{name:string, lang:string, localService:boolean}[]} voices  @param {string[]} wanted the best ones first @returns the voice, or null */
export function chooseVoice(voices, wanted = []) {
  const here = voices.filter((v) => v.localService === true && /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name));
  return wanted.map((name) => here.find((v) => v.name.startsWith(name))).find(Boolean) ?? here[0] ?? null;
}

/** @param {{synth?:SpeechSynthesis, Utterance?:Function, wanted:(name:string)=>string[], allowed:()=>boolean}} o  allowed: asked before every line */
export function createVoice({ synth = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance, wanted, allowed }) {
  let now = null;
  const list = () => { try { return synth?.getVoices() ?? []; } catch { return []; } };
  list(); // Chrome only begins to look for them when it is asked
  return {
    /** Whether anybody here can speak at all. */
    get there() { return Boolean(Utterance && chooseVoice(list())); },
    /** @returns {boolean} false: nobody will speak, the words have to do */
    say(line, name, done) {
      const voice = allowed() && Utterance ? chooseVoice(list(), wanted(name)) : null;
      if (!voice) return false;
      const said = new Utterance(line);
      Object.assign(said, { voice, lang: voice.lang, rate: 0.97 });
      const over = () => { if (now === said) { now = null; done(); } };
      said.onend = over; said.onerror = over;
      now = said;
      try { synth.speak(said); } catch { now = null; return false; }
      return true;
    },
    stop() { now = null; try { synth?.cancel(); } catch { /* there was nothing to stop */ } },
  };
}
