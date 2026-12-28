// Small loopback-only file server for labs and tests. The real app is served by server/main.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

export const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
};

/** @param {{root:string, routes?:Record<string,{type:string, body:string|Buffer|(()=>string|Buffer)}>, handle?:(req, res)=>boolean}} o handle: is asked first and says whether it has answered */
export async function serveStatic({ root, routes = {}, handle = null }) {
  const server = http.createServer((req, res) => {
    if (handle?.(req, res)) return;
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const route = routes[pathname];
    if (route) {
      res.writeHead(200, { 'content-type': route.type, 'cache-control': 'no-store' });
      return res.end(typeof route.body === 'function' ? route.body() : route.body);
    }
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404);
      return res.end('not found');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
