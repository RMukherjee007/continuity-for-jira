import { normalizeKey, parseIssue, type Issue } from '../domain/evidence';
import { blockedIds } from '../domain/related';

// Transport is supplied by the caller. This module never opens a connection.
export type ReadResponse = { ok: boolean; json: () => Promise<unknown> };
export type ReadPorts = {
  jira: (idOrKey: string) => Promise<ReadResponse>;
  graph: (site: string, sourceId: string) => Promise<ReadResponse>;
};

export function readOnlyEvidence(ports: ReadPorts) {
  async function issue(ref: string): Promise<Issue | null> {
    const key = normalizeKey(ref);
    if (!key && !/^\d{1,20}$/.test(ref)) return null;
    try {
      const response = await ports.jira(key ?? ref);
      if (!response.ok) return null;
      const result = parseIssue(await response.json());
      if (!result || (key ? result.key !== key : result.id !== ref)) return null;
      return result;
    } catch {
      return null;
    }
  }

  async function related(site: string, sourceKey: string): Promise<string[] | null> {
    if (!site || !normalizeKey(sourceKey)) return null;
    const source = await issue(sourceKey);
    if (!source) return null;
    try {
      const response = await ports.graph(site, source.id);
      if (!response.ok) return null;
      const ids = blockedIds(await response.json(), site, source.id);
      if (!ids) return null;
      const results = await Promise.all(ids.map(issue));
      return results.flatMap(item => item ? [item.key] : []);
    } catch {
      return null;
    }
  }
  return { issue, related };
}
