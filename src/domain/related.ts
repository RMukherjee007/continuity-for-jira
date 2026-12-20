import type { Detail, LocalIssue } from './decisions';
import type { Command } from '../services/decisions';

type Edge = { node?: { columns?: { value?: { id?: unknown } }[] } };
type Response = { errors?: unknown[]; data?: { customQuery?: { edges?: Edge[] } } };

// Empty means no edges. Null means the lookup could not be verified.
export function blockedIds(body: unknown, site: string, source: string): string[] | null {
  const result = body as Response | undefined;
  const edges = result?.data?.customQuery?.edges;
  if (!site || result?.errors?.length || !Array.isArray(edges)) return null;
  const prefix = 'ari:cloud:jira:' + site + ':issue/';
  const ids = new Set<string>();
  for (const edge of edges.slice(0,5)) {
    const ari = edge?.node?.columns?.[0]?.value?.id;
    if (typeof ari !== 'string' || !ari.startsWith(prefix)) continue;
    const id = ari.slice(prefix.length);
    if (/^\d+$/.test(id) && id !== source) ids.add(id);
  }
  return edges.length && !ids.size ? null : [...ids];
}

export type Lookup = (sourceId: string) => string[] | null;
export function suggestions(item: Detail, visible: LocalIssue[], lookup: Lookup) {
  const seen = new Set([item.anchor, ...item.affected, ...item.conditions.map(c => c?.key)]);
  const matches: { source:string; target:LocalIssue }[] = [];
  let unavailable = false;
  for (const source of item.conditions) {
    if (!source) continue;
    const ids = lookup(source.id);
    if (!ids) { unavailable = true; continue; }
    for (const id of ids) {
      const target = visible.find(issue => issue.id === id);
      if (!target || seen.has(target.key)) continue;
      seen.add(target.key);
      matches.push({ source:source.key, target });
      if (matches.length === 5) return { matches, unavailable };
    }
  }
  return { matches, unavailable };
}

// Reuse the regular edit transaction for ownership, revision and visibility checks.
export function addAffected(item: Detail, visible: LocalIssue[], lookup: Lookup, key: string): Command {
  if (!item.editable || item.affected.length >= 5 ||
      !suggestions(item, visible, lookup).matches.some(m => m.target.key === key))
    throw Error('This suggestion is unavailable.');
  const { anchor, title, date, reason, source } = item;
  return { type:'save', id:item.id, revision:item.revision, draft:{
    anchor, title, date, reason, source, affected:[...item.affected,key],
    conditions:item.conditions.map(c => ({ key:c!.key, why:c!.why }))
  }};
}
