import { useEffect, useState } from 'react';
import { InvalidQuery, reviewAnswer, runAction, type Action, type Reader } from '../../../src/actions/decisionTools';
import { dispatch } from '../../../src/actions/localMcp';
import { sampleGraph } from '../../../src/adapters/sampleGraph';
import { addAffected, suggestions } from '../../../src/domain/related';
import type { Detail, LocalIssue } from '../../../src/domain/decisions';
import type { Command } from '../../../src/services/decisions';
import { Dialog, format } from './ReviewDialogs';

type Props = { item:Detail; close:()=>void };
export function Reviewer({item,close,reader}:Props & {reader:Reader}) {
  const [mcp, mode] = useState(false);
  const [action, choose] = useState<Action>('check-decision');
  const [key, setKey] = useState(item.anchor);
  const [answer, display] = useState('');
  const [trace, inspect] = useState('');
  const [loading, wait] = useState(false);
  const project = action === 'find-reviewable';
  function reset() { display(''); inspect(''); }
  async function run(list=false) {
    reset(); wait(true);
    try {
      const args = project ? {projectKey:key} : {issueKey:key};
      if (mcp) {
        const request = list ? {jsonrpc:'2.0',id:1,method:'tools/list'} :
          {jsonrpc:'2.0',id:2,method:'tools/call',params:{name:action,arguments:args}};
        const response = await dispatch(reader,request);
        inspect(JSON.stringify({request,response},null,2));
        if ('error' in response) display(response.error.message);
        else if (response.result.tools) display(response.result.tools.map(t=>t.name+'\n'+t.description).join('\n\n'));
        else display(reviewAnswer(action,response.result.structuredContent!));
      } else {
        const result = await runAction(reader,action,args);
        display(reviewAnswer(action,result) + '\n\nChecked ' + format(result.checkedAt));
      }
    } catch (e) { display(e instanceof InvalidQuery ? e.message : 'Local data unavailable. Try again.'); }
    finally { wait(false); }
  }
  return <Dialog title="Continuity Reviewer" close={close} busy={loading}>
    <div className="tabs">
      {['Reviewer','MCP tools'].map((label,i)=><button key={label} disabled={loading}
        aria-pressed={mcp===!!i} onClick={()=>{mode(!!i);reset();}}>{label}</button>)}
    </div>
    <small>Local simulation · {reader.actor} · Read only · No AI or external connection</small>
    <form onSubmit={e=>{e.preventDefault();void run();}}>
      <fieldset disabled={loading}>
        <label>Question<select value={action} onChange={e=>{
          reset(); choose(e.target.value as Action);
          setKey(e.target.value==='find-reviewable'?item.anchor.split('-')[0]:item.anchor);
        }}>
          <option value="check-decision">{mcp?'check-decision':'Which decisions depend on this issue?'}</option>
          <option value="find-reviewable">{mcp?'find-reviewable':'What should our team reconsider?'}</option>
        </select></label>
        <label>{project?'Project key':'Issue key'}<input value={key} maxLength={70} required
          onChange={e=>{reset();setKey(e.target.value);}}/></label>
        <div className="actions">
          {mcp && <button type="button" onClick={()=>run(true)}>List tools</button>}
          <button className="primary">{mcp?'Run tool':'Check evidence'}</button>
        </div>
      </fieldset>
    </form>
    {answer && <div className="reviewtext" role="status"><strong>{mcp?'Local result':action}</strong><p>{answer}</p>
      {trace && <details><summary>Request and response</summary><pre className="rpc">{trace}</pre></details>}
    </div>}
  </Dialog>;
}

export function Related({item,close,issues,execute,busy,error,live=false,loadRelated}:Props & {
  issues:LocalIssue[]; execute:(command:Command)=>Promise<boolean>; busy:boolean; error:string;
  live?:boolean;
  loadRelated?:(item:Detail)=>Promise<{suggestions:{source:string;target:LocalIssue}[];unavailable:boolean}>;
}) {
  const [enabled,setEnabled] = useState(true);
  const [liveMatches,setLiveMatches] = useState<{source:string;target:LocalIssue}[]>([]);
  const [liveUnavailable,setLiveUnavailable] = useState(false);
  const [loading,setLoading] = useState(false);
  useEffect(() => {
    if (!live) return;
    let active = true;
    setLoading(true); setLiveUnavailable(false); setLiveMatches([]);
    const request = loadRelated ? loadRelated(item) : Promise.reject(Error('Graph lookup unavailable.'));
    void request.then(result => {
      if (active) { setLiveMatches(result.suggestions); setLiveUnavailable(result.unavailable); }
    }).catch(() => { if (active) setLiveUnavailable(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [live,item.id,item.revision,loadRelated]);
  const {matches:sampleMatches,unavailable:sampleUnavailable} = suggestions(item,issues,enabled?sampleGraph:()=>null);
  const matches = live ? liveMatches : sampleMatches;
  const unavailable = live ? liveUnavailable : sampleUnavailable;
  const liveLookup = (id:string) => {
    const source = item.conditions.find(condition=>condition?.id===id)?.key;
    return liveMatches.filter(match=>match.source===source).map(match=>match.target.id);
  };
  const visible = live ? [...issues,...liveMatches.map(match=>match.target)] : issues;
  return <Dialog title="Related work" close={close} busy={busy}>
    <p>{live ? 'Teamwork Graph · One hop from an unmet condition. Continuity checks your Jira access before showing each issue.' : 'Sample graph · Each suggestion is blocked directly by a condition. Adding affected work keeps readiness unchanged.'}</p>
    {!live && <label className="graphSwitch"><input type="checkbox" checked={enabled} disabled={busy}
      onChange={e=>setEnabled(e.target.checked)}/>Use sample relationships</label>}
    {loading && <p role="status">Checking Jira relationships…</p>}
    {unavailable && <p className="warning">Relationships unavailable. You can still review the decision.</p>}
    {!loading && !unavailable && !matches.length && <p>No new visible work found.</p>}
    {item.affected.length>=5 && <p>All five affected work slots are filled.</p>}
    <div>{matches.map(({source,target})=><div key={target.id} className="row">
      <div><strong>{source} blocks {target.key}</strong><small>{target.title}</small></div>
      {item.editable && item.affected.length<5 && <button aria-label={'Add '+target.key+' as affected'}
        disabled={busy || loading} onClick={async ()=>{
          if(await execute(addAffected(item,visible,live?liveLookup:sampleGraph,target.key))) close();
        }}>Add as affected</button>}
    </div>)}</div>
    {error && <p role="alert">{error}</p>}
  </Dialog>;
}
