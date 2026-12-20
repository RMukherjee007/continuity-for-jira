export type Status = { key: string; status: string; done: boolean };
export type Issue = Status & { id: string };
export type Readiness = 'Needs evidence' | 'Ready for review' | 'Waiting';
export type Check = Status & {
  checkedAt: string;
  storage: 'verified' | 'unavailable' | 'restored';
  related: string[] | null;
};

export function normalizeKey(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const key = input.trim().toUpperCase();
  return /^[A-Z][A-Z0-9_]{0,49}-[1-9][0-9]{0,17}$/.test(key) ? key : null;
}

export function evaluate(conditions: (Status | null)[]): Readiness {
  if (!conditions.length || conditions.some(c => !c || typeof c.done !== 'boolean' || typeof c.status !== 'string' || !c.status.trim())) return 'Needs evidence';
  return conditions.every(c => c?.done) ? 'Ready for review' : 'Waiting';
}

export function parseIssue(body: unknown): Issue | null {
  const issue = body as { id?: unknown; key?: unknown; fields?: {
    status?: { name?: unknown; statusCategory?: { key?: unknown } }
  }};
  const key = normalizeKey(issue?.key);
  const status = issue?.fields?.status;
  const category = status?.statusCategory?.key;
  if (!key || typeof issue.id !== 'string' || !/^\d+$/.test(issue.id)
    || typeof status?.name !== 'string' || !status.name.trim()
    || typeof category !== 'string' || !category) return null;
  return { id: issue.id, key, status: status.name, done: category === 'done' };
}

export const unavailable = { error: 'Unable to verify this issue. Check the key and your Jira access.' };

export async function evidenceForAction(
  input: unknown, accountId: string | undefined, read: (key: string) => Promise<Issue | null>
) {
  const key = normalizeKey(input);
  if (!accountId || !key) return unavailable;
  const issue = await read(key);
  if (!issue) return unavailable;
  return { key: issue.key, status: issue.status, done: issue.done };
}
