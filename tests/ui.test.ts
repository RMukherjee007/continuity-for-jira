import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../static/app/src/App';
import { DecisionView } from '../static/app/src/DecisionView';
import { listDecisions, visibleIssues } from '../src/domain/decisions';
import { sampleWorkspace } from '../src/adapters/local';
import { apply } from '../src/services/decisions';

test('rendered sample and ready states expose navigation and the appropriate review controls', () => {
  const initial = sampleWorkspace();
  const changed = apply(initial,'Maya',{type:'toggle',id:'launch',revision:3,issueId:'4',expectedDone:false});
  const before = renderToStaticMarkup(createElement(App,{initialSample:initial}));
  const after = renderToStaticMarkup(createElement(App,{initialSample:changed}));
  for (const label of ['Search decisions','Decision inbox','Review conditions','Details','Activity','Fictional sample'])
    assert.ok(before.includes(label));
  const saved = renderToStaticMarkup(createElement(App,{initialMode:'local'}));
  assert.ok(saved.includes('Local only · no authentication'));
  assert.ok(saved.includes('Maya · demo'));
  assert.match(before,/2 of 3 met/);
  assert.doesNotMatch(before,/Start decision review/);
  assert.match(after,/3 of 3 met/);
  assert.match(after,/Start decision review/);
});

test('restricted details suppress the progress bar, hidden records, totals and mutation controls', () => {
  const sample = sampleWorkspace();
  const actor = 'Alex';
  const item = listDecisions(sample,actor)[0];
  const html = renderToStaticMarkup(createElement(DecisionView,{
    item, owner:false, sample:true, reader:{actor,read:async()=>sample},
    issues:visibleIssues(sample,actor),options:[], busy:false, note:'',error:'',
    clearError:()=>{}, edit:()=>{}, prepare:async()=>false, execute:async()=>false
  }));
  assert.match(html,/Needs evidence/);
  assert.match(html,/2 visible conditions met/);
  assert.doesNotMatch(html,/LEGAL-42|SEC-17|class="progress"|2 of 3|2\/3|Mark done|Reopen|Start decision review/);
});

test('live Jira detail exposes read-only graph discovery without sample or reviewer controls', () => {
  const workspace = sampleWorkspace();
  const actor = 'Maya';
  const item = listDecisions(workspace,actor)[0];
  const html = renderToStaticMarkup(createElement(DecisionView,{
    item, owner:true, sample:false, live:true, siteUrl:'https://example.atlassian.net',
    reader:{actor,read:async()=>workspace}, issues:visibleIssues(workspace,actor), options:[], busy:false, note:'',error:'',
    clearError:()=>{}, edit:()=>{}, prepare:async()=>false, execute:async()=>false,
    loadRelated:async()=>({suggestions:[],unavailable:false})
  }));
  assert.match(html,/Find Jira blockers/);
  assert.doesNotMatch(html,/Discover related work|Reviewer|Maya|Alex · demo|Use sample relationships/);
});
