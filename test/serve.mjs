// Serves a tile source directory under the strict CSP from the Web Tiles spec (no inline script or style).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
const [dir, port] = [process.argv[2], Number(process.argv[3])];
const CSP = "default-src 'self' blob: data:; script-src 'self' blob: data:; style-src 'self' blob: data:; connect-src 'self' blob: data:; frame-src 'self' blob: data:; form-action 'self'; manifest-src 'none'; object-src 'none'; base-uri 'self'; webrtc 'block'; sandbox allow-downloads allow-forms allow-modals allow-same-origin allow-scripts";
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname);
  try {
    const body = await readFile(join(dir, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html', 'content-security-policy': CSP, 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(port, '127.0.0.1');
