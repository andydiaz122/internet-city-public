// What Robin Vale, who does not exist, has let out of this computer. The worlds and clubs are made up, too: names under .example belong to nobody.
const HOUR = 3_600_000;
export const demo = (now) => [
  [2, 'harbour.example', 'Your internet address and your card: the name Robin Vale, your figure and clothes. Then where you walk and what you say', 'You went through the gate to this world'],
  [26, 'Reading club of the lower gardens', 'Your vote: Thursday', 'You were asked when the club should meet'],
  [27, 'harbour.example', 'Your internet address and your card: the name Robin Vale, your figure and clothes. Then where you walk and what you say', 'You went through the gate to this world'],
  [170, 'Reading club of the lower gardens', 'A key made for this club alone, and the name Robin Vale', 'You asked to become a member'],
].map(([hours, to, what, why], i) => ({ kind: 'sent', source: 'walking', id: `demo-vault-${i}`, at: now - hours * HOUR, value: { to, what, why } }));
