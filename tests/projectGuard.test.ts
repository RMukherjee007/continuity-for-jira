import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const { checkLocal, checkManifest, checkScripts, checkSource } = require('../scripts/project-guard.cjs');

test('reviewed live Jira surfaces and separate offline bundle pass the local guard', () => assert.doesNotThrow(checkLocal));

test('manifest guard rejects unreviewed permissions and metered or unrelated modules', () => {
  const baseline = readFileSync('manifest.yml', 'utf8');
  assert.doesNotThrow(() => checkManifest(baseline));
  for (const changed of [
    baseline.replace('    - storage:app', '    - storage:app\n    - write:jira-work'),
    baseline.replace('  function:', '  rovo:agent:\n    - key: agent\n  function:'),
    baseline.replace('name: continuity_workspace', 'name: other_workspace'),
    baseline.replace('path: static/app/dist', 'path: https://example.invalid/app')
  ]) assert.throws(() => checkManifest(changed));
});

test('Forge lifecycle scripts stay behind the reviewed release helper', () => {
  assert.doesNotThrow(() => checkScripts(JSON.stringify({ scripts: { forge: 'node scripts/project-guard.cjs cli', test: 'node test.js' } })));
  assert.throws(() => checkScripts(JSON.stringify({ scripts: { forge: 'node scripts/project-guard.cjs cli', deploy: 'forge deploy' } })));
  for (const action of ['install', 'deploy', 'register', 'tunnel', 'invoke', 'whoami', 'lint']) {
    const result = spawnSync(process.execPath, ['scripts/project-guard.cjs', 'cli', action], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Direct Forge CLI commands are disabled/);
  }
});

test('only the Forge entrypoint can invoke backend resolvers', () => {
  for (const code of ["import('@forge/bridge')", "invoke('getIssue')", 'fetch(url)', 'new WebSocket(url)', '@forge/llm'])
    assert.throws(() => checkSource('static/app/src/check.ts', code));
  assert.doesNotThrow(() => checkSource('static/app/src/forge-main.tsx', "import {invoke} from '@forge/bridge'; invoke('readWorkspace')"));
});

test('Teamwork Graph calls must use a configured persisted query', () => {
  const source = readFileSync('src/adapters/graph.ts','utf8');
  assert.doesNotThrow(() => checkSource('src/adapters/graph.ts',source));
  assert.throws(() => checkSource('src/adapters/graph.ts',source.replace('customQuery','cypherQuery')));
  assert.throws(() => checkSource('src/adapters/graph.ts',source.replaceAll('CONTINUITY_TWG_BLOCKED_QUERY_KEY','QUERY')));
});
