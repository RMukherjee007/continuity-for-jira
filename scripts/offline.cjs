// Only the browser bundle goes into the portable build. No server code, site IDs or local records.
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync, mkdirSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { checkLocal } = require('./project-guard.cjs');
const root = join(__dirname,'..');
const dist = join(root,'static/app/dist-offline');
const out = join(root,'release');
const hash = (data, encoding='hex') => createHash('sha256').update(data).digest(encoding);
function pack(js, css, body = '<div id="root"></div>', title = 'Offline decision review') {
  const risky = /@forge\/|requestJira|requestTeamworkGraph|requestLLM|\.atlassian\.net|ari:cloud:ecosystem|\b(?:fetch|import)\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|<\/script|sourceMappingURL/i;
  if (/[<>]/.test(title) || /<(?:script|style|meta|base|link|iframe|object|embed)\b|\s(?:src|href|on\w+)\s*=/i.test(body))
    throw Error('Unexpected embedded markup in a static view.');
  if (!js || !css || risky.test(js) || /@import|url\s*\(|<\/style/i.test(css))
    throw Error('Unexpected dependency in the offline bundle.');
  const policy = [
    "default-src 'none'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'",
    "script-src 'sha256-" + hash(js,'base64') + "'", "style-src 'sha256-" + hash(css,'base64') + "'"
  ].join('; ');
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>Continuity · ' + title + '</title><style>' + css + '</style>',
    '</head><body>' + body + '<script type="module">' + js + '</script></body></html>'
  ].join('\n');
}

function buildOffline() {
  checkLocal();
  const index = readFileSync(join(dist,'offline.html'),'utf8');
  const assets = readdirSync(join(dist,'assets'));
  if (readdirSync(dist).sort().join() !== 'assets,offline.html' || assets.length !== 2)
    throw Error('Unexpected output files. Check for public data or split chunks.');
  function asset(ext) {
    const name = assets.find(f=>f.endsWith(ext));
    if (!name || !index.includes('"./assets/' + name + '"')) throw Error('Missing bundled ' + ext);
    return readFileSync(join(dist,'assets',name),'utf8').replace(/\r\n/g,'\n');
  }
  const html = pack(asset('.js'),asset('.css'));
  mkdirSync(out,{recursive:true});
  writeFileSync(join(out,'Continuity.html'),html);
  writeFileSync(join(out,'SHA256SUMS'),hash(html)+'  Continuity.html\n');
  console.log('Offline build ' + hash(html).slice(0,12) + ' · ' + Buffer.byteLength(html) + ' bytes');
}

if (require.main === module) buildOffline();
module.exports = { pack, hash };
