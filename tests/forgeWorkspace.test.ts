import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleWorkspace } from '../src/adapters/local';
import { forgeWorkspacePorts, workspaceKeyForSite, type StoredWorkspace, type WorkspaceEntityStore } from '../src/adapters/forgeWorkspace';
import type { Ports } from '../src/adapters/verification';

function sandbox(initial?: StoredWorkspace) {
  const values = new Map<string, StoredWorkspace>();
  if (initial) values.set(workspaceKeyForSite(initial.siteId), structuredClone(initial));
  const store: WorkspaceEntityStore = {
    async get(key) { const value = values.get(key); return value ? structuredClone(value) : undefined; },
    async insert(key, next) {
      assert.equal(key, workspaceKeyForSite(next.siteId));
      if (values.has(key)) throw Error('duplicate');
      values.set(key, structuredClone(next));
    },
    async compareAndSet(key, expected, next) {
      assert.equal(key, workspaceKeyForSite(next.siteId));
      const value = values.get(key);
      if (!value || value.version !== expected) throw Error('condition failed');
      values.set(key, structuredClone(next));
    }
  };
  const issue: Ports['issue'] = async (_viewer, ref) => ({ status: 200, body: { ref } });
  return { ports: forgeWorkspacePorts(store, issue), get: (site = 'site-a') => values.get(workspaceKeyForSite(site)) };
}

test('Forge workspace inserts, updates and rejects stale revisions atomically', async () => {
  const { ports, get } = sandbox();
  const record = sampleWorkspace().decisions[0];
  assert.deepEqual(await ports.load('site-a'), { records: [], version: 0 });
  assert.equal(await ports.commit('site-a', 0, record), true);
  assert.equal(get()?.siteId, 'site-a');
  assert.equal(get()?.version, 1);
  assert.equal(get()?.records[0].id, record.id);
  assert.equal(await ports.commit('site-a', 0, { ...record, revision: 99 }), false);
  assert.equal(await ports.commit('site-a', 1, { ...record, revision: 5 }), true);
  assert.equal(get()?.version, 2);
  assert.equal(get()?.records[0].revision, 5);
});

test('each Jira site receives an isolated workspace key', async () => {
  const { ports, get } = sandbox();
  const record = sampleWorkspace().decisions[0];
  await ports.commit('site-a', 0, record);
  assert.deepEqual(await ports.load('site-b'), { records: [], version: 0 });
  assert.equal(await ports.commit('site-b', 0, { ...record, id: 'other' }), true);
  assert.equal(get()?.siteId, 'site-a');
  assert.equal(get('site-b')?.siteId, 'site-b');
  assert.equal(get('site-b')?.records[0].id, 'other');
  assert.equal(get()?.records.length, 1);
});

test('oversized shared decision data is rejected before any store write', async () => {
  const { ports, get } = sandbox();
  const record = sampleWorkspace().decisions[0];
  await assert.rejects(ports.commit('site-a', 0, {
    ...record,
    history: [{ ...record.history[0], definition: { ...record.definition, reason: 'x'.repeat(205_000) } }]
  }));
  assert.equal(get(), undefined);
});
