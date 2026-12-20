// Serve just the checked HTML on loopback. Never expose the project directory.
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { hash } = require('./offline.cjs');
require('./project-guard.cjs').checkLocal();
const release = file => readFileSync(join(__dirname,'../release',file),'utf8');
function verified() {
  const html = release('Continuity.html');
  if (release('SHA256SUMS') !== hash(html) + '  Continuity.html\n') throw Error('Run npm run verify:local to rebuild.');
  return html;
}
const digest = hash(verified());
const host = '127.0.0.1';
const port = 4173;
createServer((req,res) => {
  if (req.method !== 'GET' || req.url !== '/' || req.headers.host !== host + ':' + port) {
    res.writeHead(404).end();
    return;
  }
  let html;
  try { html = verified(); }
  catch { res.writeHead(503).end('Offline build unavailable. Run npm run verify:local.'); return; }
  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}).end(html);
}).listen(port,host,()=>console.log('Preview ' + digest.slice(0,12) + ' at http://' + host + ':' + port));
