// A talk is never changed in place: every step gives back a new one, so a play can go back to the one before.
// A run never goes back. It writes into its growing records instead of copying them (`fast`), and that is what
// lets a thousand evenings pass in seconds.

export const change = (talk, fields) => (talk.fast ? { ...talk, ...fields } : Object.freeze({ ...talk, ...fields }));

/** A record that grows while the talk goes on: what has been said, which words are used up, who spoke when. */
export const more = (talk, record, entries) => (talk.fast ? Object.assign(record, entries) : Object.freeze({ ...record, ...entries }));
