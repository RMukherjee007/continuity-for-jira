import type { Decision, Detail, LocalIssue, Workspace } from './decisions';
import { evaluate } from './evidence';

export type Task = {
  key: string; summary: string; brief: string; openedAt: string; issueId?: string;
};
export type Outcome = {
  choice: 'Keep' | 'Revise' | 'Reverse'; rationale: string; nextDate?: string;
};
export type ReviewEvent = { task: Task; outcome?: Outcome };
export type Lifecycle = 'Tracking' | 'In review' | 'Closed';

export function lifecycle(record: Decision) {
  const last = record.history.slice().reverse().find(h => h.review);
  const review = last?.review;
  const phase: Lifecycle = !review ? 'Tracking' : !review.outcome ? 'In review'
    : review.outcome.choice === 'Reverse' ? 'Closed' : 'Tracking';
  // A text-only correction must not cancel a future review date.
  const changed = !!last && record.history.some(h => h.revision > last.revision &&
    (h.changed.length > 0 || h.states.length !== last.states.length));
  return { phase, review, changed, last };
}

export function attachable(workspace: Workspace, decision: Decision, visible: LocalIssue[]) {
  const def = decision.definition;
  const used = new Set([def.anchor, ...def.affected, ...def.conditions.map(c => c.id)]);
  for (const other of workspace.decisions) {
    for (const h of other.history) {
      const ref = h.review?.task.issueId;
      if (ref) used.add(ref);
    }
  }
  return visible.filter(i => !used.has(i.id) && !i.done);
}

export function preview(item: Detail, issueId: string) {
  const target = item.conditions.find(c => c?.id === issueId);
  if (!target) throw Error('Choose a visible condition.');
  const conditions = item.conditions.map(c => c?.id === issueId ?
    { ...c, done: !c.done, status: c.done ? 'In progress' : 'Done' } : c);
  return {
    conditions, verdict: evaluate(conditions), met: conditions.filter(c => c?.done).length,
    from: target.status, to: target.done ? 'In progress' : 'Done'
  };
}

export function reviewDraft(item: Detail) {
  if (!item.canStart) throw Error('Recheck the decision before opening a review.');
  return {
    summary: 'Review ' + item.anchor + ' · ' + item.title,
    brief: [
      'Should we keep, revise or reverse this decision?',
      item.title, '', 'Recorded reasoning', item.reason, '',
      'Verified conditions', ...item.conditions.map(c => c!.key + ' · ' + c!.status),
      ...(item.affected.length ? ['', 'Affected work', item.affected.join(', ')] : []),
      '', 'Open the decision in Continuity to record the outcome. Completion alone is not approval.'
    ].join('\n')
  };
}
