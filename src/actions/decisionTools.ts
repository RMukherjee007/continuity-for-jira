import { day, inboxStatus, isActor, listDecisions, type Actor, type Detail, type Workspace } from '../domain/decisions';
import { normalizeKey } from '../domain/evidence';

export type Action = 'find-reviewable' | 'check-decision';
export type Reader = { read: () => Promise<Workspace>; actor: Actor };

export const tools = [
  { name: 'find-reviewable', description: 'Find up to five decisions ready for human review by anchor project.',
    inputSchema: { type: 'object', properties: { projectKey: { type: 'string', description: 'Project key, e.g. LAUNCH' } },
      required: ['projectKey'], additionalProperties: false } },
  { name: 'check-decision', description: 'Check active decisions referencing a visible issue as anchor, condition or affected work.',
    inputSchema: { type: 'object', properties: { issueKey: { type: 'string', description: 'Issue key, e.g. PAY-103' } },
      required: ['issueKey'], additionalProperties: false } }
] as const;

export class InvalidQuery extends Error {}
export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function query(name: unknown, args: unknown) {
  if (!object(args) || Object.keys(args).length !== 1) throw new InvalidQuery('Provide exactly one key.');
  if (name === 'find-reviewable') {
    const project = Object.hasOwn(args,'projectKey') && typeof args.projectKey === 'string'
      ? args.projectKey.trim().toUpperCase() : '';
    if (!/^[A-Z][A-Z0-9_]{0,49}$/.test(project)) throw new InvalidQuery('Enter a project key such as LAUNCH.');
    return project;
  }
  if (name === 'check-decision') {
    const issue = Object.hasOwn(args,'issueKey') && normalizeKey(args.issueKey);
    if (!issue) throw new InvalidQuery('Enter an issue key such as PAY-103.');
    return issue;
  }
  throw new InvalidQuery('Unknown tool.');
}

// Only project visible keys and computed facts. No free text, prior briefs or graph data.
function evidence(item: Detail) {
  const conditions = item.conditions.flatMap(c => c ? [{ key: c.key, done: c.done }] : []);
  const missing = item.verdict === 'Needs evidence';
  const latest = item.history.at(-1);
  const observed = !missing && latest?.kind === 'Evidence changed' && latest.revision === item.revision
    ? latest.conditions.flatMap(c => latest.changedKeys.includes(c.key) &&
      conditions.some(current => current.key === c.key && current.done === c.done)
      ? [{ key:c.key, done:c.done, at:latest.at }] : []) : [];
  return {
    anchor: item.anchor, anchorPath: '/browse/' + item.anchor, state: inboxStatus(item),
    missingEvidence: missing, ...(missing ? {} : { met:item.met, total:conditions.length }),
    conditions, remaining: conditions.filter(c => !c.done).map(c => c.key),
    affected: item.affected, observed, reviewKey: item.review?.task.key,
    deferredUntil: item.deferredUntil, changedDuringReview: item.changedDuringReview
  };
}

// The caller supplies identity independently of the untrusted tool arguments.
export async function runAction(reader: Reader, name: unknown, args: unknown, now = () => new Date()) {
  if (!isActor(reader.actor)) throw new InvalidQuery('A verified user is required.');
  const key = query(name, args);
  const workspace = await reader.read();
  const checked = now();
  const candidates = listDecisions(workspace, reader.actor, day(checked)).filter(d =>
    name === 'find-reviewable'
      ? d.anchor.startsWith(key + '-') && inboxStatus(d) === 'Ready for review'
      : d.phase !== 'Closed' && (d.anchor === key || d.affected.includes(key) || d.conditions.some(c => c?.key === key))
  );
  const limit = name === 'find-reviewable' ? 5 : candidates.length;
  return { checkedAt: checked.toISOString(), partial: candidates.length > limit,
    decisions: candidates.slice(0,limit).map(evidence) };
}
export type Result = Awaited<ReturnType<typeof runAction>>;

export function reviewAnswer(name: Action, result: Result) {
  if (!result.decisions.length) return name === 'find-reviewable'
    ? 'No visible decisions are ready for review in this project.'
    : 'No visible active decisions match this issue.';
  const lines = result.decisions.map(d => {
    const facts = [d.anchor + ' · ' + d.state + '.'];
    if (d.missingEvidence) facts.push('Some evidence is unavailable. Check access before deciding.');
    else facts.push(d.met + ' of ' + d.total + ' conditions met.');
    const done = d.conditions.filter(c => c.done).map(c => c.key);
    if (done.length) facts.push('Met — ' + done.join(', ') + '.');
    if (d.remaining.length) facts.push('Still open — ' + d.remaining.join(', ') + '.');
    if (d.affected.length) facts.push('Affected work — ' + d.affected.join(', ') + '.');
    for (const change of d.observed) facts.push('Last observed change — ' + change.key + (change.done ? ' reached Done.' : ' reopened.'));
    if (d.reviewKey) facts.push('Review ' + d.reviewKey + '.');
    if (d.deferredUntil) facts.push('Revisit on ' + d.deferredUntil + ' or if evidence changes.');
    if (d.changedDuringReview) facts.push('Evidence changed during review. Recheck the sources.');
    if (d.state === 'Ready for review') facts.push('Ask the decision owner to review before proceeding.');
    return facts.join(' ');
  });
  if (result.partial) lines.push('Showing the first five matches. More are available.');
  return lines.join('\n\n');
}
