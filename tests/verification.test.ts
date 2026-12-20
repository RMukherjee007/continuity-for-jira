import test from 'node:test';
import assert from 'node:assert/strict';
import { verifiedDecisions, type Ports, type Context } from '../src/adapters/verification';
import { sampleWorkspace, launch } from '../src/adapters/local';
import { apply, type Command } from '../src/services/decisions';
import { evaluate } from '../src/domain/evidence';
import { listDecisions } from '../src/domain/decisions';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { App } from '../static/app/src/App';

const owner:Context={site:'a',actor:'Maya'};
function sandbox() {
  const state=sampleWorkspace();
  const reads:string[]=[];
  let writes=0, version=0;
  const ports:Ports={
    load: async site=>({version,records:site==='a'?structuredClone(state.decisions):[]}),
    commit:async(site,expected,d)=>{
      if(site!=='a'||expected!==version) return false;
      version++;writes++;state.decisions[0]=structuredClone(d);return true;
    },
    issue:async(ctx,id)=>{
      reads.push(id);
      const i=state.issues.find(i=>i.id===id || i.key===id);
      if(!i || (i.restricted && ctx.actor==='Alex')) return {status:403};
      return {status:200,body:{id:i.id,key:i.key,fields:{summary:i.title,status:{
        name:i.done?'Resolved':'In progress',statusCategory:{key:i.done?'done':'indeterminate'}
      }}}};
    }
  };
  return {state,ports,reads,writes:()=>writes};
}

test('verified reads are site-scoped and skip dependencies when an anchor disappears',async()=>{
  const {ports,reads,state}=sandbox();
  assert.throws(()=>verifiedDecisions({...owner,site:''},ports));
  assert.equal((await verifiedDecisions({...owner,site:'b'},ports).list()).items.length,0);
  state.issues[0].restricted=true;
  assert.equal((await verifiedDecisions({...owner,actor:'Alex'},ports).list()).items.length,0);
  assert.deepEqual(reads,['1']);
});

test('timeouts, rate limits, malformed bodies and mismatched IDs block review and preserve the baseline',async()=>{
  for(const fault of ['timeout','throw','bad','mismatch','429','403']) {
    const {ports,state,writes}=sandbox();
    state.issues[3].done=true;
    const source=ports.issue;
    ports.issue=async(...args)=>{
      if(args[1]!=='4') return source(...args);
      if(fault==='timeout') return new Promise(()=>{});
      if(fault==='throw') throw Error('private');
      if(fault==='mismatch') return source(owner,'2',args[2]);
      return {status:fault==='bad'?200:Number(fault),body:{}};
    };
    const service=verifiedDecisions(owner,ports,12);
    const row=await service.refresh('launch',3);
    assert.equal(row.verdict,'Needs evidence');
    assert.doesNotMatch(JSON.stringify(row),/LEGAL-42/);
    await assert.rejects(service.prepare('launch',3));
    assert.equal(writes(),0);
    ports.issue=source;
    assert.equal((await service.refresh('launch',3)).verdict,'Ready for review');
    assert.equal(writes(),1);
  }
});

test('review preparation and action checks are read-only and always revalidate Jira-shaped data',async()=>{
  const {ports,state,writes}=sandbox();
  const service=verifiedDecisions(owner,ports);
  state.issues[3].done=true;
  state.decisions[0].definition.reason='Literal **bold** <script> only';
  const form=await service.prepare('launch',3);
  assert.equal(form.project,'LAUNCH');
  assert.ok(form.description.content.some(p=>p.content[0]?.text===state.decisions[0].definition.reason));
  assert.equal((await service.action('find-reviewable',{projectKey:'LAUNCH'})).decisions.length,1);
  state.issues[3].done=false;
  await assert.rejects(service.prepare('launch',3));
  assert.equal((await service.action('find-reviewable',{projectKey:'LAUNCH'})).decisions.length,0);
  assert.equal(writes(),0);
});

test('concurrent writes use version checks, unchanged refreshes skip storage',async()=>{
  const {ports,writes}=sandbox();
  const service=verifiedDecisions(owner,ports);
  const attempts=await Promise.allSettled([service.refresh('launch',3),service.refresh('launch',3)]);
  assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
  await service.refresh('launch',4);
  assert.equal(writes(),1);
});

test('viewer refresh never writes, hidden issues cannot be found through actions',async()=>{
  const {ports,writes}=sandbox();
  const service=verifiedDecisions({...owner,actor:'Alex'},ports);
  assert.equal((await service.refresh('launch',3)).editable,false);
  assert.deepEqual((await service.action('check-decision',{issueKey:'LEGAL-42'})).decisions,[]);
  assert.equal(writes(),0);
});

test('one shared issue read per ID and ten decisions per page',async()=>{
  const {ports,reads,state}=sandbox();
  state.decisions=Array.from({length:13},(_,idx)=>({...state.decisions[0],id:String(idx)}));
  const service=verifiedDecisions(owner,ports);
  const first=await service.list();
  assert.equal(first.items.length,10);assert.equal(first.more,true);
  assert.equal(reads.length,6);assert.equal(new Set(reads).size,6);
  const next=await service.list(1);
  assert.equal(next.items.length,3);assert.equal(next.more,false);
  await assert.rejects(service.list(-1));
  const html=renderToStaticMarkup(createElement(App,{initialSample:state}));
  assert.equal(html.match(/class="entry"/g)?.length,10);
});

test('invalid actions and identities fail closed and arbitrary markup is rendered as text',()=>{
  const state=sampleWorkspace();
  const cmd={id:'launch',revision:3,type:'toggle',issueId:'4',expectedDone:false} as const;
  assert.throws(()=>apply(state,'Maya',{...cmd,type:'unknown'} as unknown as Command));
  assert.throws(()=>apply(state,undefined as never,cmd));
  assert.deepEqual(listDecisions(state,undefined as never),[]);
  assert.equal(evaluate([{key:'TEST-1',status:'Done',done:'true' as unknown as boolean}]),'Needs evidence');
  state.decisions[0].definition.title='<script>alert(1)</script>';
  const html=renderToStaticMarkup(createElement(App,{initialSample:state}));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
});

test('cancel, failed storage, manual recovery and final outcome round trip without duplicate tasks',async()=>{
  const {ports,state,writes}=sandbox();
  state.issues[3].done=true;
  const service=verifiedDecisions(owner,ports);
  const original=structuredClone(state.issues);
  assert.equal(await service.attach('launch',3,null),null);
  for(const key of ['no key','WEB-28','LAUNCH-14','PAY-103','DOCS-12','AAA-99']) {
    await assert.rejects(service.attach('launch',3,key));
  }
  const store=ports.commit;
  ports.commit=async()=>false;
  await assert.rejects(service.attach('launch',3,'API-20'),/another tab/);
  assert.equal(writes(),0);
  ports.commit=store;
  const active=await service.attach('launch',3,'api-20');
  assert.equal(active?.review?.task.key,'API-20');
  await assert.rejects(service.attach('launch',4,'API-20'));
  const evidence=state.decisions[0].history.at(-1)!.states;
  const outcome={type:'finish',choice:'Keep',conditionKey:'QA-33',rationale:'Verify sync',evidence} as const;
  state.issues[2].done=false;
  await assert.rejects(service.finish('launch',4,outcome),/another tab/);
  state.issues[2].done=true;
  const result=await service.finish('launch',4,outcome);
  assert.equal(result.phase,'Tracking');
  assert.equal(result.verdict,'Waiting');
  assert.equal(result.review?.outcome?.rationale,'Verify sync');
  assert.equal(result.conditions.at(-1)?.key,'QA-33');
  assert.deepEqual(original,state.issues);
  assert.equal(writes(),2);
});

test('revoked access blocks review attachment and hides prior task details from action callers',async()=>{
  const {ports,state,writes}=sandbox();
  state.issues[3].done=true;
  const service=verifiedDecisions(owner,ports);
  await assert.rejects(verifiedDecisions({...owner,actor:'Alex'},ports).attach('launch',3,'API-20'));
  assert.equal(writes(),0);
  await service.attach('launch',3,'API-20');
  state.issues=state.issues.filter(i=>i.key!=='API-20');
  const view=await service.action('check-decision',{issueKey:'PAY-103'});
  assert.doesNotMatch(JSON.stringify(view),/API-20|brief|summary/);
  assert.equal((await service.list()).items[0].review,undefined);
  assert.equal(writes(),1);
});

test('empty storage accepts a verified new decision, then enforces ownership and visibility on edits',async()=>{
  const {ports,state,writes}=sandbox();
  state.decisions=[];
  const service=verifiedDecisions(owner,ports);
  const created=await service.save('new',0,launch);
  assert.equal(created.met,2);
  assert.equal((await service.list()).items[0].revision,1);
  assert.equal((await service.save('new',1,launch)).revision,1);
  assert.equal(writes(),1);
  await assert.rejects(service.save('new',1,{...launch,affected:['UNREADABLE-12']}));
  await assert.rejects(verifiedDecisions({...owner,actor:'Alex'},ports).save('new',1,launch));
  const edited=await service.save('new',1,{...launch,title:'Delay launch while we test'});
  assert.equal(edited.revision,2);
  assert.equal(edited.history[0].title,launch.title);
  state.issues[0].restricted=true;
  await assert.rejects(verifiedDecisions({...owner,actor:'Alex'},ports).save('new',0,{...launch,anchor:'API-20',conditions:[launch.conditions[0]]}));
  assert.equal(writes(),2);
});

test('empty or malformed current observations never authorize a review',()=>{
  for(const done of [null,{},'yes',1]) assert.equal(evaluate([{key:'D-1',status:'Done',done:done as boolean}]),'Needs evidence');
  for(const status of [null,'',42]) assert.equal(evaluate([{key:'D-1',status:status as string,done:true}]),'Needs evidence');
  const state=sampleWorkspace();
  state.decisions[0].definition.conditions=[];
  const empty=listDecisions(state,'Maya')[0];
  assert.equal(empty.canStart,false);
  assert.equal(empty.verdict,'Needs evidence');
});
