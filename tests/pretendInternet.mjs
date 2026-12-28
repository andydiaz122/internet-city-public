// A pretend internet on this computer: every name ending in .example.net leads to one small server with pages a test wrote.
// All other names keep the real rules, but nothing is looked up: a test that asks for a real site fails and is told so.
import http from 'node:http';
import { PolicyError, checkUrl } from '../server/urlPolicy.mjs';

/** @param {Record<string, {status?:number, headers?:object, body?:string|Buffer, wait?:number|Promise<void>}|(()=>object)>} pages by "name/path", where name is what stands before .example.net
 *  @returns {Promise<{policy:object, address:(place:string)=>string, asked:string[], strangers:string[], most:()=>number, close:()=>void}>}
 *    asked: every place somebody asked for; strangers: real names that would have been looked up; most(): how many questions were open at once */
export async function pretendInternet(pages) {
  const asked = [], strangers = [];
  let open = 0, most = 0;
  const server = http.createServer(async (request, response) => {
    const place = `${request.headers.host.split('.')[0]}${request.url}`, page = pages[place];
    asked.push(place);
    most = Math.max(most, ++open);
    response.once('close', () => { open--; });
    const { status = 200, headers = { 'content-type': 'text/html; charset=utf-8' }, body = '', wait } = (typeof page === 'function' ? page(request) : page) ?? { status: 404, body: '<title>Not there</title>' };
    if (wait) await (typeof wait === 'number' ? new Promise((ok) => setTimeout(ok, wait)) : wait);
    response.writeHead(status, headers).end(body);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address(), ours = /^http:\/\/[a-z]+\.example\.net(:\d+)?(\/|$)/;
  return {
    asked, strangers,
    most: () => most,
    address: (place) => { const [name, ...path] = place.split('/'); return `http://${name}.example.net:${port}/${path.join('/')}`; },
    policy: {
      checkUrl(text) {
        if (!ours.test(text)) return checkUrl(text);
        const url = new URL(text);
        url.port = port;
        return url;
      },
      async resolvePublic(name) {
        if (name.endsWith('.example.net')) return { address: '127.0.0.1', family: 4 };
        strangers.push(name);
        throw new PolicyError('unknown_host', `A test must not ask for ${name}.`);
      },
    },
    close() { server.closeAllConnections(); server.close(); },
  };
}
