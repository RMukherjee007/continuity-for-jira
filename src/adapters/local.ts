import type { Actor, Draft, LocalIssue, Workspace } from '../domain/decisions';
import { apply, type Command } from '../services/decisions';

function issue(id: string, key: string, title: string, done = false, restricted = false): LocalIssue {
  return { id, key, title, done, restricted, status: done ? 'Done' : 'In progress' };
}

export function emptyWorkspace(): Workspace {
  return { schema: 1, decisions: [], issues: [
    issue('1', 'LAUNCH-14', 'European launch'),
    issue('2', 'INFRA-87', 'Deploy regional infrastructure', true),
    issue('3', 'PAY-103', 'Enable regional payments', true),
    issue('4', 'LEGAL-42', 'Complete regional review', false, true),
    issue('5', 'WEB-28', 'Publish the launch page'),
    issue('6', 'API-20', 'Retire the previous API'),
    issue('7', 'API-21', 'Move clients to v2'),
    issue('8', 'DOCS-12', 'Publish migration guide', true),
    issue('9', 'APP-31', 'Release offline mode'),
    issue('10', 'QA-33', 'Verify sync after reconnect'),
    issue('11', 'OPS-64', 'Update support playbook'),
    issue('12', 'SEC-17', 'Internal access review', false, true)
  ] };
}

export const launch: Draft = {
  anchor: 'LAUNCH-14', date: '2026-10-12', title: 'Postpone the European launch',
  reason: 'Wait for regional infrastructure, payment support and a final review before committing to a launch date.',
  source: '/wiki/spaces/ENG/pages/321',
  conditions: [
    { key: 'INFRA-87', why: 'Deploy European infrastructure' },
    { key: 'PAY-103', why: 'Enable regional payments' },
    { key: 'LEGAL-42', why: 'Complete the regional review' }
  ], affected: ['WEB-28', 'OPS-64']
};

export function sampleWorkspace() {
  let state = emptyWorkspace();
  for (const issue of state.issues.slice(1, 3)) {
    issue.done = false;
    issue.status = 'In progress';
  }
  const at = (day: string) => new Date('2026-' + day + 'T12:00:00Z');
  state = apply(state, 'Maya', { type: 'save', id: 'launch', revision: 0, draft: launch }, at('10-12'));
  for (const [index, date] of ['11-03','11-19'].entries()) {
    state = apply(state, 'Maya', { type: 'toggle', id: 'launch', revision: index + 1,
      issueId: String(index + 2), expectedDone: false }, at(date));
  }
  return state;
}

export interface Repository {
  read(): Promise<Workspace>;
  execute(actor: Actor, command: Command): Promise<Workspace>;
}

export function memoryRepository(initial = sampleWorkspace()): Repository {
  let state = structuredClone(initial);
  return {
    async read() { return structuredClone(state); },
    async execute(actor, command) {
      state = apply(state, actor, command);
      return structuredClone(state);
    }
  };
}

// One IndexedDB read-write transaction serializes revision checks and writes across tabs.
// No cloud adapter is imported. The sample uses memoryRepository exclusively.
export function browserRepository(): Repository {
  let connection: Promise<IDBDatabase> | undefined;
  function open() {
    return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('continuity-local-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('workspace');
      request.onerror = () => { connection = undefined; reject(Error('Browser storage unavailable. Check site permissions.')); };
      request.onsuccess = () => resolve(request.result);
    });
  }
  async function run(change?: (record: Workspace) => Workspace) {
    const db = await open();
    return new Promise<Workspace>((resolve, reject) => {
      const tx = db.transaction('workspace', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('workspace');
      const get = store.get('current');
      let result: Workspace;
      get.onsuccess = () => {
        try {
          const current: Workspace = get.result ?? emptyWorkspace();
          if (current.schema !== 1) throw Error('This workspace requires a different app version.');
          result = change ? change(current) : current;
          if (result !== current) store.put(result, 'current');
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
      tx.onabort = () => reject(Error('Browser storage failed. Your changes were not saved.'));
      tx.oncomplete = () => resolve(result);
    });
  }
  return { read: () => run(), execute: (actor, command) => run(state => apply(state, actor, command)) };
}
