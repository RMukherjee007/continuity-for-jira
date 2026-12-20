import test from 'node:test';
import assert from 'node:assert/strict';
import { readOnlyEvidence, type ReadPorts } from '../src/adapters/readOnly';

const response = (body: unknown, ok = true) => ({ ok, json: async () => body });
const issue = (id: string, key: string) => ({
  id, key, fields: { status: { name: 'Complete', statusCategory: { key: 'done' } } }
});
const graph = (...ids: string[]) => ({
  data: { customQuery: { edges: ids.map(id => ({
    node: { columns: [{ value: { id } }] }
  })) } }
});

test('read-only lookup validates input and response identity', async () => {
  const calls: string[] = [];
  const ports: ReadPorts = {
    jira: async ref => { calls.push(ref); return response(issue('1', 'APP-1')); },
    graph: async () => response({})
  };
  const reader = readOnlyEvidence(ports);
  assert.equal(await reader.issue('../secret'), null);
  assert.equal(await reader.issue('APP-2'), null);
  assert.equal(await reader.issue('2'), null);
  assert.equal((await reader.issue(' app-1 '))?.done, true);
  assert.deepEqual(calls, ['APP-2', '2', 'APP-1']);
});

test('graph results are tenant checked and each issue is revalidated', async () => {
  const calls: string[] = [];
  const reader = readOnlyEvidence({
    jira: async ref => {
      calls.push(ref);
      return ref === 'APP-1' ? response(issue('1', 'APP-1')) :
        ref === '2' ? response(issue('2', 'QA-2')) : response({}, false);
    },
    graph: async (site, id) => {
      assert.equal(site, 'site');
      assert.equal(id, '1');
      return response(graph('ari:cloud:jira:site:issue/2', 'ari:cloud:jira:site:issue/3', 'ari:cloud:jira:other:issue/4'));
    }
  });
  assert.deepEqual(await reader.related('site', 'APP-1'), ['QA-2']);
  assert.deepEqual(calls, ['APP-1', '2', '3']);
});

test('unavailable graph and missing source fail closed', async () => {
  let graphCalls = 0;
  const reader = readOnlyEvidence({
    jira: async ref => ref === 'APP-1' ? response(issue('1', 'APP-1')) : response({}, false),
    graph: async () => { graphCalls++; throw Error('offline'); }
  });
  assert.equal(await reader.related('site', 'APP-2'), null);
  assert.equal(graphCalls, 0);
  assert.equal(await reader.related('site', 'APP-1'), null);
  assert.equal(graphCalls, 1);
});
