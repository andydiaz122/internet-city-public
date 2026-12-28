// The people a visitor has met in worlds: whom they want to hear no more of, on whom they have shut the door, whom they keep as a friend.
// All of it lies in the vault. Of people from there a world learns two things: whose door is shut, at once and whenever the visitor comes in; and with
// whom they would like to share a street, when they come in and have not left it out (protocol.js goesAlong). The visitor reads that in said().

/** The sentence after such an entry.  @param {'muted'|'shut'|'friend'} what
 *  @param {{name:string, world?:string, kept?:boolean}} o  world: what the world is called in which the visitor is with them, if they are; kept: does the vault have it? */
export function said(what, on, { name, world, kept = true }) {
  const words = what === 'muted' ? (on ? `You hear no more of ${name}. ${name} does not notice, and the world is not told.` : `You hear ${name} again.`)
    : what === 'shut' ? (on ? `The door between you and ${name} is shut. You do not see or hear each other any more, and ${name} is not told why. ${world} is told, because it has to keep you apart.` : `The door between you and ${name} is open again.${world ? ` ${world} is told.` : ''}`)
      : on ? `${name} is kept as a friend. When both of you come here again, you come into the same street: for that ${world} is told that you know ${name}, the next time you go in. You can leave it out then.` : `${name} is no friend any more.`;
  return kept ? words : `${words} But your vault does not keep it: the source "People and worlds you met" is switched off.`;
}

/** @param {{me:object, where:()=>string|undefined, tellWorld:(id:string, on:boolean)=>void}} o  where: the world the visitor is in */
export function createAcquaintances({ me, where, tellWorld }) {
  const find = (key) => me.all('met').find(({ id }) => id === key)?.value;
  return {
    all: () => me.all('met').filter(({ value }) => value.world),
    /** @param {'muted'|'shut'|'friend'} what */
    is: (key, what) => Boolean(key && find(key)?.[what]),
    /** @returns {Promise<boolean>} whether the vault has it: with the source "others" switched off it does not keep it */
    async set({ key, name, line = '', world = where() }, what, on) {
      const before = find(key), value = { muted: false, shut: false, friend: false, ...before, name, line, world, [what]: on, ...(on && what === 'shut' && { friend: false }), ...(on && what === 'friend' && { shut: false, muted: false }) };
      const nothing = !value.muted && !value.shut && !value.friend, job = nothing ? me.remove('met', key) : me.put('met', value, { source: 'others', id: key }).saved;
      // Only the world they were met in, and only when a door has moved: another one would learn from it whom the visitor knows elsewhere.
      if (world === where() && value.shut !== Boolean(before?.shut)) tellWorld(key, value.shut);
      return Boolean((await Promise.allSettled([job]))[0].status === 'fulfilled');
    },
  };
}
