import { lifecycle, type Lifecycle, type ReviewEvent } from './review';
import { evaluate, normalizeKey, type Issue, type Readiness } from './evidence';

export type Actor = 'Maya' | 'Alex' | `forge:${string}`;
export function isActor(value: unknown): value is Actor {
  return value === 'Maya' || value === 'Alex' ||
    (typeof value === 'string' && /^forge:[a-f0-9]{64}$/.test(value));
}
export type LocalIssue = Issue & { title: string; restricted?: boolean };
export type Draft = {
  title: string; reason: string; date: string; source: string; anchor: string;
  conditions: { key: string; why: string }[]; affected: string[];
};
export type Definition = Omit<Draft, 'conditions'> & {
  conditions: { id: string; why: string }[];
};
export type Observation = Pick<Issue, 'id' | 'status' | 'done'>;
export type Checkpoint = {
  revision: number; at: string; kind: 'Created' | 'Edited' | 'Evidence changed' | 'Review opened' | 'Outcome recorded';
  review?: ReviewEvent;
  changed: string[]; states: Observation[]; definition?: Definition;
};
export type Decision = {
  id: string; owner: Actor; revision: number; definition: Definition; history: Checkpoint[];
};
export type Workspace = {
  schema: 1; issues: LocalIssue[]; decisions: Decision[];
};
export type HistoryRow = {
  revision: number; at: string; kind: Checkpoint['kind']; changes: string[]; changedKeys: string[];
  met: number; total: number; review?: ReviewEvent;
  title: string; reason: string; source: string; affected: string[];
  conditions: (LocalIssue & { why: string })[];
};
export type Detail = {
  id: string; revision: number; owner: Actor; title: string; reason: string;
  date: string; source: string; anchor: string; affected: string[];
  conditions: (LocalIssue & { why: string } | null)[];
  phase: Lifecycle; review?: ReviewEvent; changedDuringReview: boolean;
  canStart: boolean; deferredUntil?: string;
  verdict: Readiness; history: HistoryRow[]; editable: boolean; met: number;
};
export const conflict = 'This decision changed in another tab. Reload the latest version before editing again.';

export function visibleIssues(workspace: Workspace, actor: Actor) {
  if (!isActor(actor)) return [];
  return workspace.issues.filter(issue => !issue.restricted || actor === 'Maya');
}
export function day(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function text(value: string, max: number, field: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw Error(field + ' must contain between 1 and ' + max + ' characters.');
  return value.trim();
}

export function validateDraft(draft: Draft, issues: LocalIssue[], today: string): Definition {
  const { date, conditions, affected } = draft;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date || date > today)
    throw Error('Choose a valid decision date no later than today.');
  if (!Array.isArray(conditions) || !conditions.length || conditions.length > 5)
    throw Error('Add between one and five conditions.');
  if (!Array.isArray(affected) || affected.length > 5) throw Error('Select at most five affected issues.');
  // Store a same-site page path only. The offline UI never follows this reference.
  const source = draft.source.trim();
  if (source && (!/^\/wiki\/spaces\/[\w~-]+\/pages\/\d+(\/[\w+%-]+)?$/.test(source) || source.length > 300))
    throw Error('Use a local Confluence page path such as /wiki/spaces/ENG/pages/123.');
  const used = new Set<string>();
  function resolve(key: string) {
    const issue = issues.find(i => i.key === normalizeKey(key));
    if (!issue) throw Error('Choose a visible local issue for each field.');
    if (used.has(issue.id)) throw Error('Use each issue only once across the anchor, conditions and affected work.');
    used.add(issue.id);
    return issue.id;
  }
  return {
    title: text(draft.title, 120, 'Title'), reason: text(draft.reason, 800, 'Reason'),
    date, source, anchor: resolve(draft.anchor),
    conditions: conditions.map(c => ({ id: resolve(c.key), why: text(c.why, 180, 'Condition reason') })),
    affected: affected.map(resolve)
  };
}

export function observe(definition: Definition, issues: LocalIssue[]): Observation[] {
  return definition.conditions.map(({ id }) => {
    const issue = issues.find(i => i.id === id);
    if (!issue) throw Error('A condition is unavailable. No checkpoint was saved.');
    return { id, status: issue.status, done: issue.done };
  });
}

export function checkpoint(decision: Decision, kind: Checkpoint['kind'], states: Observation[], at: string, review?: ReviewEvent) {
  const previous = decision.history.at(-1);
  const changed = states.filter(state => !previous?.states.some(old =>
    state.id === old.id && state.status === old.status && state.done === old.done
  )).map(s => s.id);
  if (kind === 'Evidence changed' && !changed.length) return false;
  decision.history.push({
    at, revision: ++decision.revision, kind, changed, states,
    ...(kind === 'Evidence changed' ? {} : { definition: structuredClone(decision.definition) }),
    ...(review ? { review: structuredClone(review) } : {})
  });
  return true;
}

// A partial view must not disclose how many hidden links there are or their positions.
export function conditionCount(item: Detail, met = item.met) {
  return item.verdict === 'Needs evidence' ? met + (met === 1 ? ' visible condition met' : ' visible conditions met') : met + ' of ' + item.conditions.length + ' met';
}

export function inboxStatus(item: Detail) {
  if (item.phase !== 'Tracking') return item.phase;
  return item.deferredUntil ? 'Deferred' : item.verdict;
}

export function listDecisions(workspace: Workspace, actor: Actor, today = day()): Detail[] {
  const visible = new Map(visibleIssues(workspace, actor).map(issue => [issue.id, issue]));
  const rows: Detail[] = [];
  const keys = (refs: string[]) => refs.flatMap(ref => visible.has(ref) ? [visible.get(ref)!.key] : []);
  for (const record of workspace.decisions) {
    const { id, revision, owner, definition, history } = record;
    const anchor = visible.get(definition.anchor);
    if (!anchor) continue;
    const { phase, review, changed, last: lastReview } = lifecycle(record);
    const conditions = definition.conditions.map(c => {
      const issue = visible.get(c.id);
      if (!issue) return null;
      const final = phase === 'Closed' ? history.at(-1)?.states.find(s => s.id === c.id) : undefined;
      return { ...issue, ...final, why: c.why };
    });
    const affected = keys(definition.affected);
    const complete = conditions.length > 0 && conditions.every(Boolean) && affected.length === definition.affected.length;
    const events: HistoryRow[] = [];
    let baseline: Definition | undefined;
    for (const h of history) {
      // Day 2 checkpoints stored the definition only when it changed.
      baseline = h.definition ?? baseline;
      if (!baseline || !visible.has(baseline.anchor) || h.states.some(s => !visible.has(s.id))) continue;
      const prior = baseline;
      const snapshot = h.states.map(state => ({
        ...visible.get(state.id)!, ...state, why: prior.conditions.find(c => c.id === state.id)?.why ?? ''
      }));
      const changed = h.kind === 'Evidence changed' ? snapshot.filter(c => h.changed.includes(c.id)) : [];
      const changes = changed.map(c => c.key + ' → ' + c.status);
      const readable = h.review && prior.affected.every(ref => visible.has(ref)) &&
        (!h.review.task.issueId || visible.has(h.review.task.issueId));
      events.push({ revision: h.revision, kind: h.kind, at: h.at, changes, changedKeys: changed.map(c => c.key),
        title: prior.title, reason: prior.reason, source: prior.source, affected: keys(prior.affected),
        conditions: snapshot, review: readable ? h.review : undefined,
        met: h.states.filter(s => s.done).length, total: h.states.length });
    }
    const verdict = evaluate(conditions);
    const evidenceDiffers = conditions.some(c => c && !history.at(-1)?.states.some(s =>
      s.id === c.id && s.status === c.status && s.done === c.done));
    const next = review?.outcome?.nextDate;
    const deferredUntil = complete && !changed && !evidenceDiffers && next && next > today ? next : undefined;
    const editable = owner === actor && complete && phase === 'Tracking';
    // Do not expose an earlier brief if its original sources have since become restricted.
    const readableReview = complete && lastReview ? events.find(e => e.revision === lastReview.revision)?.review : undefined;
    rows.push({ id, revision, owner, title: definition.title, reason: definition.reason,
      date: definition.date, source: definition.source, anchor: anchor.key, affected,
      phase, review: readableReview, changedDuringReview: phase === 'In review' && complete && (changed || evidenceDiffers),
      deferredUntil, canStart: editable && !deferredUntil && verdict === 'Ready for review',
      conditions: verdict === 'Needs evidence' ? [...conditions.filter(c => c !== null), null] : conditions,
      verdict, history: events, editable, met: conditions.filter(c => c?.done).length });
  }
  const order = ['Ready for review','In review','Needs evidence','Waiting','Deferred','Closed'];
  return rows.sort((a,b) => order.indexOf(inboxStatus(a)) - order.indexOf(inboxStatus(b)));
}
