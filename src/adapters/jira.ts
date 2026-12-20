import api, { route } from '@forge/api';
import { normalizeKey, parseIssue } from '../domain/evidence';
import type { LocalIssue } from '../domain/decisions';

// Use the invoking user's Jira permissions for every read.
export async function requestIssue(idOrKey: string) {
  if (!normalizeKey(idOrKey) && !/^\d{1,20}$/.test(idOrKey))
    throw Error('Invalid issue reference.');
  return api.asUser().requestJira(route`/rest/api/3/issue/${idOrKey}?fields=summary,status`);
}

export async function readIssue(idOrKey: string) {
  try {
    const key = normalizeKey(idOrKey);
    const ref = key ?? idOrKey;
    const response = await requestIssue(ref);
    if (!response.ok) return null;
    const issue = parseIssue(await response.json());
    if (!issue || (key ? issue.key !== key : issue.id !== ref)) return null;
    return issue;
  } catch {
    return null;
  }
}

export async function readIssueDetails(idOrKey: string): Promise<LocalIssue | null> {
  try {
    const key = normalizeKey(idOrKey);
    const ref = key ?? idOrKey;
    const response = await requestIssue(ref);
    if (!response.ok) return null;
    const body = await response.json() as { fields?: { summary?: unknown } };
    const issue = parseIssue(body);
    if (!issue || (key ? issue.key !== key : issue.id !== ref)) return null;
    return { ...issue, title: typeof body.fields?.summary === 'string' ? body.fields.summary.slice(0, 180) : issue.key };
  } catch {
    return null;
  }
}

/** A bounded, user-permission-filtered issue list used only to populate the decision editor. */
export async function recentIssues(): Promise<LocalIssue[]> {
  const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jql: 'assignee = currentUser() AND updated >= -180d ORDER BY updated DESC',
      fields: ['summary', 'status'],
      maxResults: 25
    })
  });
  if (!response.ok) return [];
  const body = await response.json() as { issues?: unknown };
  if (!Array.isArray(body?.issues)) return [];
  return body.issues.flatMap((value): LocalIssue[] => {
    const issue = value as { id?: unknown; key?: unknown; fields?: { summary?: unknown } };
    const parsed = parseIssue(issue);
    if (!parsed) return [];
    const title = typeof issue.fields?.summary === 'string' ? issue.fields.summary.slice(0, 180) : parsed.key;
    return [{ ...parsed, title }];
  });
}
