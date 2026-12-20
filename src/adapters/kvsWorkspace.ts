import { Filter, FilterConditions, kvs } from '@forge/kvs';
import { forgeWorkspacePorts, WORKSPACE_ENTITY, type StoredWorkspace, type WorkspaceEntityStore } from './forgeWorkspace';
import { requestIssue } from './jira';

const entity = kvs.entity<StoredWorkspace>(WORKSPACE_ENTITY);
const store: WorkspaceEntityStore = {
  get: key => entity.get(key),
  insert: (key, value) => entity.set(key, value, { keyPolicy: 'FAIL_IF_EXISTS' }),
  async compareAndSet(key, expectedVersion, value) {
    await kvs.transact().set(key, value, {
      entityName: WORKSPACE_ENTITY,
      conditions: new Filter<StoredWorkspace>().and('version', FilterConditions.equalTo(expectedVersion))
    }).execute();
  }
};

export const workspacePorts = forgeWorkspacePorts(store, async (_viewer, ref) => {
  const response = await requestIssue(ref);
  return { status: response.status, ...(response.ok ? { body: await response.json() } : {}) };
});
