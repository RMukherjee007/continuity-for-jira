import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleWorkspace, memoryRepository } from '../src/adapters/local';
import { listDecisions, inboxStatus, observe, type Workspace } from '../src/domain/decisions';
import { preview, reviewDraft } from '../src/domain/review';
import { apply, type Command, type Finish } from '../src/services/decisions';

const now = new Date('2026-12-17T12:00:00Z');
const detail = (state: Workspace, date = '2026-12-17') => listDecisions(state,'Maya',date)[0];
const target = (state: Workspace) => ({ id:'launch', revision:state.decisions[0].revision });
function flip(state: Workspace) {
  return apply(state,'Maya',{ ...target(state), type:'toggle', issueId:'4',
    expectedDone:state.issues.find(i => i.id === '4')!.done },now);
}
const ready = () => flip(sampleWorkspace());
function open(state = ready(), attachKey?: string) {
  return apply(state,'Maya',{ ...target(state), type:'start', ...reviewDraft(detail(state)), attachKey },now);
}
function outcome(state: Workspace, choice: Finish['choice'], fields: Partial<Finish> = {}) {
  return apply(state,'Maya',{ ...target(state), type:'finish', choice, rationale:'New planning cycle',
    evidence:observe(state.decisions[0].definition,state.issues), ...fields },now);
}

test('what-if flips exactly one condition and leaves real readiness and history unchanged', () => {
  const state = sampleWorkspace();
  const item = detail(state);
  const before = structuredClone(item);
  const result = preview(item, '4');
  assert.equal(result.verdict,'Ready for review');
  assert.equal(result.met,3);
  assert.deepEqual(item,before);
  assert.throws(() => reviewDraft(item));
  assert.throws(() => preview(item,'not-linked'));
  assert.equal(preview(detail(ready()),'2').verdict,'Waiting');
  const restricted = listDecisions(state,'Alex')[0];
  assert.throws(() => preview(restricted,'4'));
  assert.equal(preview(restricted,'2').verdict,'Needs evidence');
});

test('old checkpoints replay original condition states, including a later reopening', () => {
  const item = detail(flip(ready()));
  assert.deepEqual(item.history.map(h => h.met),[0,1,2,3,2]);
  assert.deepEqual(item.history.map(h => h.conditions[2].done),[false,false,false,true,false]);
  assert.equal(item.history[0].conditions[0].status,'In progress');
});

test('draft generation and cancellation never write or start a review',async () => {
  const repo = memoryRepository(ready());
  const before = await repo.read();
  const draft = reviewDraft(detail(before));
  assert.match(draft.brief,/LEGAL-42/);
  assert.match(draft.brief,/WEB-28/);
  assert.deepEqual(await repo.read(),before);
});

test('rejects unauthorised, incomplete, stale and duplicate review attempts', () => {
  const state = ready();
  const command: Command = { type:'start',...target(state),...reviewDraft(detail(state)) };
  assert.throws(() => apply(state,'Alex',command,now),/owner/);
  assert.throws(() => apply(flip(state),'Maya',command,now),/another tab/);
  const altered = structuredClone(state);
  altered.issues[3].done = false;
  assert.throws(() => apply(altered,'Maya',command,now),/no longer ready/);
  const active = open(state);
  assert.throws(() => apply(active,'Maya',{...command,...target(active)},now),/no longer ready/);
  assert.equal(detail(active).review?.task.key,'REVIEW-1');
});

test('existing issues must be visible, unrelated and open. Attaching never changes them', () => {
  const state = ready();
  for (const key of ['LAUNCH-14','INFRA-87','WEB-28','DOCS-12','UNKNOWN-99',''])
    assert.throws(() => open(state,key),/unrelated/);
  const linked = open(state,'api-21');
  assert.equal(detail(linked).review?.task.key,'API-21');
  assert.deepEqual(linked.issues,state.issues);
  linked.issues = linked.issues.filter(i=>i.key !== 'API-21');
  assert.equal(detail(linked).review,undefined);
  assert.throws(() => outcome(linked,'Reverse'),/visible/);
});

test('review survives evidence changes and stale evidence cannot finalize a decision', () => {
  const active = open();
  const changed = flip(active);
  assert.equal(detail(changed).verdict,'Waiting');
  assert.equal(inboxStatus(detail(changed)),'In review');
  assert.equal(detail(changed).changedDuringReview,true);
  assert.equal(detail(changed).review?.task.key,detail(active).review?.task.key);
  assert.throws(() => outcome(changed,'Reverse',{evidence:active.decisions[0].history.at(-1)!.states}),/another tab/);
  assert.equal(detail(flip(changed)).changedDuringReview,true);
});

test('Keep requires a future date or an unmet condition and suppresses repeated prompts', () => {
  const state = open();
  for (const date of ['', '2026-12-17','2027-02-30'])
    assert.throws(() => outcome(state,'Keep',{nextDate:date}),/future/);
  const kept = outcome(state,'Keep',{nextDate:'2027-01-05'});
  assert.equal(inboxStatus(detail(kept)), 'Deferred');
  assert.equal(detail(kept).canStart,false);
  assert.equal(detail(kept,'2027-01-05').canStart,true);
  assert.equal(detail(flip(flip(kept))).canStart,true);
  const additional = outcome(state,'Keep',{conditionKey:'QA-33'});
  assert.equal(detail(additional).verdict,'Waiting');
  assert.equal(detail(additional).conditions.length,4);
  assert.throws(() => outcome(state,'Keep',{conditionKey:'LEGAL-42'}));
});

test('Revise retains the original wording and baseline when starting a new cycle', () => {
  const state = open();
  assert.throws(() => outcome(state,'Revise',{title:detail(state).title}),/wording/);
  const next = detail(outcome(state,'Revise',{ title:'Launch a limited beta',conditionKey:'QA-33' }));
  assert.equal(next.title,'Launch a limited beta');
  assert.equal(next.history[0].title,'Postpone the European launch');
  assert.equal(next.history[0].total,3);
  assert.equal(next.history.at(-1)?.total,4);
  assert.equal(next.history.at(-1)?.review?.outcome?.choice,'Revise');
  assert.equal(next.phase,'Tracking');
});

test('Reverse requires reasoning and closes permanently without modifying other work', () => {
  const state = open();
  assert.throws(() => outcome(state,'Reverse',{rationale:'  '}),/Rationale/);
  const closed = outcome(state,'Reverse');
  assert.equal(inboxStatus(detail(closed)),'Closed');
  assert.deepEqual(closed.issues,state.issues);
  assert.throws(() => flip(closed),/Closed/);
  assert.throws(() => outcome(closed,'Keep',{nextDate:'2027-01-05'}),/Closed/);
  closed.issues[3].done = false;
  assert.equal(detail(closed).met,3);
});

test('restricted actors cannot see historical snapshots, review details or their sources', () => {
  const state = outcome(open(),'Reverse',{rationale:'Sensitive rationale'});
  const [row] = listDecisions(state,'Alex');
  assert.equal(row.review,undefined);
  assert.deepEqual(row.history,[]);
  assert.doesNotMatch(JSON.stringify(row), /LEGAL-42|Sensitive rationale|REVIEW-1/);
});

test('a spelling edit preserves a deferral, but inaccessible evidence overrides it', () => {
  const kept = outcome(open(),'Keep',{nextDate:'2027-02-01'});
  const item = detail(kept);
  const corrected = apply(kept, 'Maya', {
    type:'save', ...target(kept),
    draft: { ...item, title: 'Postpone the EU launch',
      conditions:item.conditions.map(c => ({key:c!.key,why:c!.why})) }
  },now);
  assert.equal(inboxStatus(detail(corrected)), 'Deferred');
  const [restricted] = listDecisions(corrected,'Alex','2026-12-17');
  assert.equal(inboxStatus(restricted),'Needs evidence');
  assert.equal(restricted.deferredUntil,undefined);
});
