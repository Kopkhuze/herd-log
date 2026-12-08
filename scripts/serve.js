// Serves the app/ folder on http://localhost:8000 for development.
// Run it with: npm start
//
// Uses only Node's built-in modules, so there is nothing to install.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 8000;

// The folder whose files are served (app/ at the project root).
const APP_DIR = path.resolve(import.meta.dirname, '..', 'app');

// Tells the browser what kind of file it is receiving, by file extension.
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer((request, response) => {
  // Turn the address (e.g. "/js/db.js") into a file path inside app/.
  // "/" means index.html.
  const urlPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const relativePath = urlPath === '/' ? 'index.html' : urlPath;
  const filePath = path.join(APP_DIR, relativePath);

  // Refuse addresses like "/../secret.txt" that point outside app/.
  if (!filePath.startsWith(APP_DIR + path.sep)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    const type = CONTENT_TYPES[path.extname(filePath)] || 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type });
    response.end(contents);
  });
});

// Listen on this computer only, not on the network.
server.listen(PORT, 'localhost', () => {
  console.log(`Herd Log running at http://localhost:${PORT}`);
  console.log('Press Ctrl+C to stop.');
});
