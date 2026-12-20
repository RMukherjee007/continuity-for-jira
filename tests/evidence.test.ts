import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, normalizeKey, evidenceForAction, parseIssue, unavailable } from '../src/domain/evidence';

const complete = { id: '42', key: 'OPS-1', status: 'Resolved', done: true };
const open = { ...complete, done: false, status: 'In progress' };

test('accepts a Jira key and rejects arbitrary paths or search terms', () => {
  assert.equal(normalizeKey(' ops-1 '), 'OPS-1');
  for (const bad of ['OPS-0', 'OPS-1/status', 'OPS-1 OR OPS-2', null, 10, {}])
    assert.equal(normalizeKey(bad), null);
});

test('uses status category even when the display name differs', () => {
  const issue = { id: '42', key: 'OPS-1', fields: { status: { name: 'Resolved', statusCategory: { key: 'done' } } } };
  assert.deepEqual(parseIssue(issue), complete);
  issue.fields.status = { name: 'Done', statusCategory: { key: 'indeterminate' } };
  assert.equal(parseIssue(issue)?.done, false);
});

test('does not interpret malformed Jira responses as a successful check', () => {
  for (const data of [null, {}, { id: '42', key: 'OPS-1', fields: { status: { name: 'Done' } } }])
    assert.equal(parseIssue(data), null);
});

test('a reopened condition changes the review verdict', () => {
  assert.equal(evaluate([complete, open]), 'Waiting');
  assert.equal(evaluate([complete, complete]), 'Ready for review');
  assert.equal(evaluate([open, complete]), 'Waiting');
});
test('unknown evidence takes precedence over completion', () => {
  assert.equal(evaluate([]), 'Needs evidence');
  assert.equal(evaluate([complete, null]), 'Needs evidence');
  assert.equal(evaluate([open, null]), 'Needs evidence');
});
test('read-only action requires identity and a valid key before accessing Jira', async () => {
  const noRead = async () => assert.fail('unexpected Jira read');
  assert.deepEqual(await evidenceForAction('OPS-1', undefined, noRead), unavailable);
  assert.deepEqual(await evidenceForAction('../', 'account', noRead), unavailable);
  assert.deepEqual(await evidenceForAction('OPS-1', 'account', async () => null), unavailable);
});
test('Rovo and MCP receive only the permitted fields', async () => {
  const output = await evidenceForAction('ops-1', 'account', async key => {
    assert.equal(key, 'OPS-1');
    return { ...complete, unrelated: 'private' };
  });
  assert.deepEqual(output, { key: 'OPS-1', done: true, status: 'Resolved' });
});
