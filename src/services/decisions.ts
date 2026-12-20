import {
  checkpoint, conflict, day, observe, text, validateDraft, visibleIssues, listDecisions,
  isActor, type Actor, type Observation, type Decision, type Draft, type Workspace
} from '../domain/decisions';

import { attachable, lifecycle, type Outcome, type Task } from '../domain/review';
import { normalizeKey } from '../domain/evidence';

export type Start = { type: 'start'; summary: string; brief: string; attachKey?: string };
export type Finish = { type: 'finish'; evidence: Observation[]; title?: string; conditionKey?: string } & Outcome;
type Target = { id: string; revision: number };
export type Command = Target & (Start | Finish |
  { type: 'save'; draft: Draft } | { type: 'refresh' } |
  { type: 'toggle'; issueId: string; expectedDone: boolean }
);

// Called inside a serialized store transaction. Never trust the caller's draft for ownership.
export function apply(current: Workspace, actor: Actor, command: Command, now = new Date()) {
  if (!isActor(actor)) throw Error('A verified user is required.');
  if (!command || typeof command.id !== 'string' || !command.id.trim() || command.id.length > 96 ||
      !Number.isSafeInteger(command.revision) || command.revision < 0 ||
      !['save','refresh','start','finish','toggle'].includes(command.type))
    throw Error('Invalid decision request.');
  const workspace = structuredClone(current);
  const issues = visibleIssues(workspace, actor);
  const ids = new Set(issues.map(i => i.id));
  const record = workspace.decisions.find(d => d.id === command.id);
  if (record && !ids.has(record.definition.anchor)) throw Error('Decision unavailable.');
  if ((record?.revision ?? 0) !== command.revision) throw Error(conflict);
  if (record && actor !== record.owner) {
    if (command.type === 'refresh') return current;
    throw Error('Only the decision owner can change it.');
  }
  const at = now.toISOString();
  if (record) {
    const { phase } = lifecycle(record);
    if (phase === 'Closed') {
      if (command.type === 'refresh') return current;
      throw Error('Closed decisions cannot be changed.');
    }
    if (phase === 'In review' && command.type === 'save')
      throw Error('Finish this review before editing the decision.');
  }
  if (command.type === 'save') {
    const definition = validateDraft(command.draft, issues, day(now));
    if (record && record.definition.anchor !== definition.anchor)
      throw Error('The anchor cannot be changed after creation.');
    if (record && [...record.definition.conditions.map(c => c.id), ...record.definition.affected].some(id => !ids.has(id)))
      throw Error('Restore access before changing this decision.');
    const decision: Decision = record ?? {
      id: command.id, revision: 0, owner: actor, definition, history: []
    };
    if (!record) workspace.decisions.unshift(decision);
    const edited = record && JSON.stringify(definition) !== JSON.stringify(record.definition);
    decision.definition = definition;
    const kind = !record ? 'Created' : edited ? 'Edited' : 'Evidence changed';
    return checkpoint(decision, kind, observe(definition, issues), at) ? workspace : current;
  }
  if (!record) throw Error('Decision unavailable.');
  if (command.type === 'refresh') {
    if (record.definition.conditions.some(c => !ids.has(c.id))) return current;
    return checkpoint(record, 'Evidence changed', observe(record.definition, issues), at) ? workspace : current;
  }
  if (command.type === 'start' || command.type === 'finish') {
    // Re-evaluate against the actual transaction snapshot, even if the dialog is stale.
    const detail = listDecisions(workspace, actor, day(now)).find(row => row.id === record.id)!;
    const states = observe(record.definition, issues);
    if (command.type === 'start') {
      if (!detail.canStart) throw Error('This decision is no longer ready for a new review. Refresh the evidence.');
      const existing = command.attachKey === undefined ? undefined :
        attachable(workspace, record, issues).find(i => i.key === normalizeKey(command.attachKey));
      if (command.attachKey !== undefined && !existing) throw Error('Choose an available, unrelated open issue.');
      const count = workspace.decisions.reduce((n,d) => n + d.history.filter(h => h.kind === 'Review opened').length, 0);
      const task: Task = {
        key: existing?.key ?? 'REVIEW-' + (count + 1), issueId: existing?.id,
        summary: existing?.title ?? text(command.summary, 180, 'Summary'),
        brief: text(command.brief, 2500, 'Brief'), openedAt: at
      };
      checkpoint(record, 'Review opened', states, at, { task });
      return workspace;
    }
    if (detail.phase !== 'In review' || !detail.review) throw Error('A visible, active review is required.');
    if (!Array.isArray(command.evidence) || states.length !== command.evidence.length || states.some((state,i) => {
      const expected = command.evidence[i];
      return !expected || state.id !== expected.id || state.status !== expected.status || state.done !== expected.done;
    })) throw Error(conflict);
    const outcome: Outcome = { choice: command.choice, rationale: text(command.rationale, 800, 'Rationale') };
    if (command.choice === 'Keep') {
      if (!command.conditionKey) {
        const next = command.nextDate ?? '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || !Number.isFinite(Date.parse(next)) ||
          new Date(next).toISOString().slice(0,10) !== next || next <= day(now))
          throw Error('Choose a future review date or another unmet condition.');
        outcome.nextDate = next;
      }
    } else if (command.choice === 'Revise') {
      const title = text(command.title ?? '', 120, 'Replacement wording');
      if (title === record.definition.title) throw Error('Change the wording to revise this decision.');
      record.definition = { ...record.definition, title, reason: outcome.rationale, date: day(now) };
    } else if (command.choice !== 'Reverse') {
      throw Error('Choose Keep, Revise or Reverse.');
    }
    if (command.conditionKey && command.choice !== 'Reverse') {
      const issue = attachable(workspace, record, issues).find(i => i.key === normalizeKey(command.conditionKey));
      if (!issue || record.definition.conditions.length >= 5) throw Error('Choose a new unmet condition within the five-condition limit.');
      record.definition.conditions.push({ id: issue.id, why: issue.title });
    }
    checkpoint(record, 'Outcome recorded', observe(record.definition, issues), at, { task: detail.review.task, outcome });
    return workspace;
  }
  // Model a local issue transition. Shared issues update every visible decision,
  // but only this actor's fully readable decisions get a recorded checkpoint.
  const issue = issues.find(i => i.id === command.issueId);
  if (!issue || !record.definition.conditions.some(c => c.id === issue.id))
    throw Error('Choose a visible condition on this decision.');
  if (issue.done !== command.expectedDone) throw Error(conflict);
  issue.done = !issue.done;
  issue.status = issue.done ? 'Done' : 'In progress';
  for (const decision of workspace.decisions) {
    const { anchor, conditions } = decision.definition;
    if (lifecycle(decision).phase === 'Closed' || decision.owner !== actor || !ids.has(anchor) || !conditions.some(c => c.id === issue.id) ||
      conditions.some(c => !ids.has(c.id))) continue;
    checkpoint(decision, 'Evidence changed', observe(decision.definition, issues), at);
  }
  return workspace;
}
