import test from 'node:test';
import assert from 'node:assert/strict';
import { isLocalDemoOrigin } from '../static/app/src/environment';

test('local demo permits loopback and standalone file origins only', () => {
  for (const [protocol, host] of [['http:', 'localhost'], ['http:', '127.0.0.1'],
    ['https:', '[::1]'], ['file:', '']]) assert.equal(isLocalDemoOrigin(protocol, host), true);
  for (const [protocol, host] of [['https:', 'raghavmukherjee.atlassian.net'],
    ['https:', 'localhost.example'], ['file:', 'example.com'], ['https:', '192.168.1.2']])
    assert.equal(isLocalDemoOrigin(protocol, host), false);
});
