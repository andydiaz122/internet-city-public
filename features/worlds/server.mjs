// The worlds, on the visitor's own computer: a line for each page of the city (city/visit.mjs), and the mailbox for the other parts (city/mail.mjs).
import { createMail } from './city/mail.mjs';
import { createVisit } from './city/visit.mjs';
import { ownWords } from './house.js';

/** @param {{policy:object, vault:Function, identity:Function, log:Function, patience?:number, pauses?:number[]}} o  the last two are for tests */
export function create({ policy, vault, identity, log, patience, pauses }) {
  const visits = new Set(), mail = createMail({ policy, vault, identity, log, pauses });
  return {
    mail: { post: mail.post, read: mail.read, follow: mail.follow },
    house: ownWords, // for server/siteInfo.mjs: the file in which a website says what its house looks like
    attach(ws) {
      const visit = createVisit({ ws, policy, vault, identity, log, onLeft: mail.left, pauses, patience });
      visits.add(visit);
      ws.onClose(() => visits.delete(visit));
    },
    close() { for (const visit of visits) visit.close(); mail.close(); },
  };
}
