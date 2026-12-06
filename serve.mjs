// ------------------------------------------------------------
// serve.mjs — a tiny static file server for reading this course.
//   node serve.mjs        then open http://localhost:5175
// (Opening index.html directly also works; this just gives you a
// normal http:// address.) Built only from Node's own modules.
// ------------------------------------------------------------
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = import.meta.dirname; // the folder this file is in
const port = Number(process.argv[2] || 5175);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

http.createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';

  // Refuse paths like /../../secret that try to escape the course folder.
  const file = normalize(join(root, path));
  if (!file.startsWith(normalize(root))) { res.writeHead(403); return res.end(); }

  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
}).listen(port, () => console.log(`Course running at http://localhost:${port}`));
