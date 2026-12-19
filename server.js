import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Restrict direct HTTP access to project config, server code, source templates, and build scripts
const BLOCKED_PREFIXES = ['/src/', '/node_modules/', '/.git/'];
const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/build.py',
  '/.nojekyll',
  '/README.md',
]);

app.use((req, res, next) => {
  let reqPath;
  try {
    reqPath = decodeURIComponent(req.path);
  } catch {
    return res.status(400).sendFile(path.join(__dirname, '404.html'));
  }
  if (
    BLOCKED_FILES.has(reqPath) ||
    BLOCKED_PREFIXES.some((prefix) => reqPath.startsWith(prefix))
  ) {
    return res.status(404).sendFile(path.join(__dirname, '404.html'));
  }
  next();
});

// Serve static assets and pre-built HTML pages from repository root
app.use(
  express.static(__dirname, {
    extensions: ['html'],
    index: ['index.html'],
    dotfiles: 'ignore',
  })
);

// Fallback to custom 404 page for unmatched routes
app.use((req, res) => {
  const notFoundPath = path.join(__dirname, '404.html');
  if (fs.existsSync(notFoundPath)) {
    res.status(404).sendFile(notFoundPath);
  } else {
    res.status(404).send('Not Found');
  }
});

app.listen(PORT, HOST, () => {
  console.log(`OPLG International running at http://${HOST}:${PORT}`);
});
