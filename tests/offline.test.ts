import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate } from '@forge/manifest';
const { pack, hash } = require('../scripts/offline.cjs');

test('portable page pins inline code and blocks connections, external resources and form posts', () => {
  const js = 'const local = true;';
  const css = 'body {margin:0}';
  const page = pack(js,css);
  for (const directive of ["default-src 'none'", "connect-src 'none'", "form-action 'none'",
    "script-src 'sha256-"+hash(js,'base64')+"'", "style-src 'sha256-"+hash(css,'base64')+"'"])
    assert.ok(page.includes(directive));
  assert.doesNotMatch(page,/\s(src|href)=/);
  assert.notEqual(hash(page),hash(pack(js+'1',css)));
});

test('portable build rejects remote services, resource imports and injected markup', () => {
  for (const code of ['fetch(endpoint)','new WebSocket(target)','@forge/bridge','requestJira()',
    'import("./other.js")','</script><script>', 'navigator.sendBeacon(url)'])
    assert.throws(()=>pack(code,'body{}'));
  for (const style of ['@import "theme.css"','body{background:url(example)}','</style>'])
    assert.throws(()=>pack('true',style));
});

test('Forge manifest exposes the reviewed Jira resolver and keeps the offline UI separate', () => {
  const manifest = readFileSync('manifest.yml','utf8');
  assert.match(manifest,/resource: ui\b/);
  assert.match(manifest,/- key: ui\s+path: static\/app\/dist/);
  assert.match(manifest,/title: Continuity · Decision history/);
  assert.match(manifest,/resolver:\s+function: resolver/);
  assert.match(manifest,/name: continuity_workspace/);
  assert.match(manifest,/read:jira-work/);
  assert.match(manifest,/read:graph:issue:jira/);
  assert.match(manifest,/storage:app/);
  assert.doesNotMatch(manifest,/rovo:agent|rovo:mcp|webtrigger|scheduledTrigger|remotes:|external:|write:jira-work/);
  assert.match(readFileSync('static/app/vite.config.mts','utf8'),/dist-offline/);
});

test('live Jira manifest passes the installed Forge schema validator locally', async () => {
  const result = await validate();
  assert.equal(result.success, true, JSON.stringify(result.errors));
});

test('static views reject injected scripts, embedded frames, navigation and handlers',()=>{
  for(const html of ['<script>external()</script>','<iframe></iframe>','<a href="external">','<b onclick="external()">'])
    assert.throws(()=>pack('void 0','body{}',html));
  assert.throws(()=>pack('void 0','body{}','safe','</title>'));
});
