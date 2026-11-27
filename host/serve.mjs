// Serves the host page and the bundled .tile files. Usage: node host/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.tile': 'application/octet-stream' };
createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname);
  const file = path === '/' ? 'host/index.html' : path.startsWith('/out/') ? path.slice(1) : 'host' + path;
  let body;
  try { body = await readFile(join(root, file)); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'text/plain' });
  res.end(body);
}).listen(Number(process.argv[2] || 8200), '127.0.0.1');
