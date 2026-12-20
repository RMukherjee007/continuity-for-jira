import test from 'node:test';
import assert from 'node:assert/strict';
import { conditionCount, listDecisions, validateDraft, visibleIssues, type Draft } from '../src/domain/decisions';
import { emptyWorkspace, sampleWorkspace, memoryRepository, launch } from '../src/adapters/local';
import { apply, type Command } from '../src/services/decisions';

const now = new Date('2026-12-17T12:00:00Z');
const save = (draft = launch, revision = 0, id = 'd1'): Command => ({ type: 'save', id, draft, revision });
const initial = () => apply(emptyWorkspace(), 'Maya', save(), now);
const toggle = (revision: number, expectedDone: boolean): Command =>
  ({ type: 'toggle', id: 'd1', revision, expectedDone, issueId: '4' });

test('create, complete and reopen preserve all checkpoints and prior records', () => {
  const first = initial();
  const second = apply(first, 'Maya', toggle(1, false), now);
  const third = apply(second, 'Maya', toggle(2, true), now);
  const rows = [first, second, third].map(ws => listDecisions(ws, 'Maya')[0]);
  assert.deepEqual(rows.map(r => r.verdict), ['Waiting','Ready for review','Waiting']);
  assert.deepEqual(rows[2].history.map(h => h.met), [2,3,2]);
  assert.deepEqual(rows[2].history[2].changes, ['LEGAL-42 → In progress']);
  assert.deepEqual(rows[0].affected, ['WEB-28','OPS-64']);
  assert.equal(first.decisions[0].revision, 1);
});

test('validation rejects bad keys, duplicates in any role, invalid dates, counts and external paths', () => {
  const check = (update: Partial<Draft>) => validateDraft({ ...launch, ...update }, emptyWorkspace().issues, '2026-12-17');
  for (const invalid of [
    { title: '   ' }, { reason: '' }, { anchor: 'BAD-90' }, { date: '2026-02-30' }, { date: '2026-12-18' },
    { conditions: [] }, { conditions: Array(6).fill(launch.conditions[0]) },
    { conditions: [launch.conditions[0],launch.conditions[0]] },
    { conditions: [{ key: 'API-21', why: '' }] }, { source: '//somewhere/path' },
    { source: '/wiki/spaces/ENG/pages/123/../' }, { affected: ['OPS-64','ops-64'] },
    { affected: ['LEGAL-42'] }, { affected: ['LAUNCH-14'] }, { anchor: 'pay-103' },
    { affected: Array(6).fill('OPS-64') }
  ]) assert.throws(() => check(invalid));
  assert.equal(check({anchor: ' launch-14 '}).anchor,'1');
});

test('records use stable IDs and follow local issue renames', () => {
  const state = initial();
  state.issues[1].key = 'SITE-20';
  assert.equal(listDecisions(state, 'Maya')[0].conditions[0]?.key, 'SITE-20');
});

test('hidden anchors disappear, and restricted evidence and history are redacted', () => {
  const state = apply(initial(), 'Maya', toggle(1,false), now);
  const [row] = listDecisions(state, 'Alex');
  assert.equal(row.verdict, 'Needs evidence');
  assert.equal(row.conditions[2], null);
  assert.deepEqual(row.history, []);
  assert.doesNotMatch(JSON.stringify(row), /LEGAL-42|Complete the regional review/);
  state.issues[0].restricted = true;
  assert.deepEqual(listDecisions(state, 'Alex'), []);
  assert.throws(() => apply(state,'Alex', {type:'refresh',id:'d1',revision:2},now), /unavailable/);
});
test('owner checks protect edits and issue simulations even with a forged draft', () => {
  const current = initial();
  assert.throws(() => apply(current, 'Alex', save(launch,1), now), /owner/);
  assert.throws(() => apply(current, 'Alex', toggle(1,false), now), /owner/);
  assert.throws(() => apply(current, 'Maya', { type:'toggle',id:'d1',revision:1,issueId:'5',expectedDone:false }, now), /visible condition/);
  assert.throws(() => apply(current, 'Alex', save(launch,0,'other'), now), /visible/);
  assert.ok(!visibleIssues(current,'Alex').some(i => i.key === 'LEGAL-42'));
});
test('restricted or unchanged checks do not create a storage write', () => {
  const current = initial();
  const refresh = { type:'refresh' as const, id:'d1',revision:1 };
  assert.equal(apply(current, 'Maya', refresh, now), current);
  assert.equal(apply(current, 'Alex', refresh, now), current);
  assert.equal(apply(current, 'Maya', save(launch,1), now), current);
  current.issues = current.issues.filter(i => i.id !== '4');
  assert.equal(apply(current, 'Maya', refresh, now), current);
  assert.equal(listDecisions(current,'Maya')[0].verdict,'Needs evidence');
});
test('edits preserve the old definition and capture a new baseline', () => {
  const edited = apply(initial(), 'Maya', save({ ...launch, conditions: launch.conditions.slice(0,2) },1), now);
  const history = edited.decisions[0].history;
  assert.equal(history[0].definition?.conditions.length,3);
  assert.equal(history[1].definition?.conditions.length,2);
  assert.equal(history[1].kind,'Edited');
  assert.equal(listDecisions(edited,'Maya')[0].verdict,'Ready for review');
  assert.throws(() => apply(edited,'Maya',save({ ...launch,anchor:'API-20' },2),now), /anchor/);
});
test('an issue shared across owners is observed independently on refresh', () => {
  const other = { ...launch, anchor:'API-20', conditions:[launch.conditions[0]] };
  const state = apply(initial(),'Alex',save(other,0,'other'),now);
  const changed = apply(state,'Maya',{type:'toggle',id:'d1',revision:1,issueId:'2',expectedDone:true},now);
  const otherRow = listDecisions(changed, 'Alex').find(d=>d.id==='other')!;
  assert.equal(otherRow.verdict,'Waiting');
  assert.equal(otherRow.history.length,1);
  const refreshed = apply(changed,'Alex',{type:'refresh',id:'other',revision:1},now);
  assert.equal(refreshed.decisions.find(d=>d.id==='other')?.revision,2);
});
test('sample repositories are isolated and resettable',async () => {
  const one = memoryRepository();
  const two = memoryRepository();
  await one.execute('Maya',{type:'toggle',id:'launch',revision:3,issueId:'4',expectedDone:false});
  assert.deepEqual(await two.read(), sampleWorkspace());
  assert.equal((await one.read()).decisions[0].revision,4);
  assert.equal(emptyWorkspace().decisions.length,0);
});
test('concurrent writes do not silently replace the first successful change',async () => {
  const repository = memoryRepository(initial());
  await repository.execute('Maya',toggle(1,false));
  await assert.rejects(repository.execute('Maya',save(launch,1)), /another tab/);
  assert.equal((await repository.read()).decisions[0].revision,2);
});

test('one or many restricted sources have the same placeholder, position and count label', () => {
  const state = sampleWorkspace();
  const first = listDecisions(state,'Alex')[0];
  assert.equal(conditionCount(first),'2 visible conditions met');
  state.decisions[0].definition.conditions.unshift({id:'12',why:'Private'});
  const more = listDecisions(state,'Alex')[0];
  assert.deepEqual(more,first);
  assert.equal(conditionCount(more,1),'1 visible condition met');
  assert.equal(conditionCount(listDecisions(state,'Maya')[0]),'2 of 4 met');
});
