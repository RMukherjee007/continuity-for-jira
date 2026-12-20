import type { Decision } from '../domain/decisions';
import type { Ports } from './verification';
import { createHash } from 'node:crypto';

export const WORKSPACE_ENTITY = 'continuity_workspace';
export function workspaceKeyForSite(siteId: string) {
  if (!siteId.trim()) throw Error('Workspace site is required.');
  return 'site:' + createHash('sha256').update(siteId).digest('hex');
}
const MAX_WORKSPACE_BYTES = 200 * 1024;

export type StoredWorkspace = {
  siteId: string;
  version: number;
  records: Decision[];
};

export type WorkspaceEntityStore = {
  get: (key: string) => Promise<StoredWorkspace | undefined>;
  insert: (key: string, value: StoredWorkspace) => Promise<void>;
  compareAndSet: (key: string, expectedVersion: number, value: StoredWorkspace) => Promise<void>;
};

/** Adapts a site-scoped Forge entity to the versioned verification port. */
export function forgeWorkspacePorts(store: WorkspaceEntityStore, issue: Ports['issue']): Ports {
  return {
    issue,
    async load(site) {
      const current = await store.get(workspaceKeyForSite(site));
      if (current && current.siteId !== site) return { records: [], version: 0 };
      return { records: current?.records ?? [], version: current?.version ?? 0 };
    },
    async commit(site, expectedVersion, updated) {
      const key = workspaceKeyForSite(site);
      const current = await store.get(key);
      if (current && current.siteId !== site) throw Error('Workspace site mismatch.');
      if ((current?.version ?? 0) !== expectedVersion) return false;
      const records = current?.records ?? [];
      const found = records.some(record => record.id === updated.id);
      const nextRecords = found
        ? records.map(record => record.id === updated.id ? updated : record)
        : [updated, ...records];
      const next: StoredWorkspace = { siteId: site, version: expectedVersion + 1, records: nextRecords };
      if (Buffer.byteLength(JSON.stringify(next), 'utf8') > MAX_WORKSPACE_BYTES)
        throw Error('The shared decision workspace has reached its safe storage limit.');
      try {
        if (!current) {
          if (expectedVersion !== 0) return false;
          await store.insert(key, next);
        } else {
          await store.compareAndSet(key, expectedVersion, next);
        }
        return true;
      } catch (error) {
        const latest = await store.get(key);
        if (latest && (latest.siteId !== site || latest.version !== expectedVersion)) return false;
        if (!latest && !current) return false;
        throw error;
      }
    }
  };
}
