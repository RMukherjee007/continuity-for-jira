// Offline contract for future identity-scoped storage and Jira reads.
// Nothing here imports a platform SDK or accepts a site or actor from tool arguments.
import { listDecisions, conflict, isActor, type Actor, type Draft, type Decision, type Workspace } from '../domain/decisions';
import { normalizeKey, parseIssue } from '../domain/evidence';
import { reviewDraft } from '../domain/review';
import { apply, type Command, type Finish } from '../services/decisions';
import { runAction, type Action } from '../actions/decisionTools';

export type Context = Readonly<{site:string; actor:Actor}>;
type Page = { records:Decision[]; version:number };
export type Ports = {
  load:(site:string)=>Promise<Page>;
  commit:(site:string,expectedVersion:number,updated:Decision)=>Promise<boolean>;
  // A non-200 response or a missing issue is never fulfilled by stale local data.
  issue:(viewer:Context,ref:string,signal:AbortSignal)=>Promise<{status:number;body?:unknown}>;
};

async function lookup(ports:Ports,viewer:Context,ref:string,timeout:number) {
  const controller = new AbortController();
  let timer:ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      ports.issue(viewer,ref,controller.signal),
      new Promise<null>(resolve => { timer=setTimeout(()=>{resolve(null);controller.abort();},timeout); })
    ]);
    if (response?.status !== 200) return null;
    const issue = parseIssue(response.body);
    if (!issue || (/^\d+$/.test(ref) ? issue.id !== ref : issue.key !== ref)) return null;
    const title = (response.body as {fields:{summary?:unknown}}).fields.summary;
    return {...issue,title:typeof title === 'string' ? title.slice(0,180) : issue.key};
  } catch { return null; }
  finally { clearTimeout(timer); }
}

export function verifiedDecisions(context:Context, ports:Ports, timeout=2500) {
  if (!context?.site?.trim() || !isActor(context.actor)) throw Error('Missing identity.');
  const viewer = Object.freeze({...context});
  const {site,actor} = viewer;
  let latestWorkspace: Workspace | undefined;
  async function read(id?:string) {
    const {records,version} = await ports.load(site);
    const refs = new Set<string>();
    const issues:Workspace['issues'] = [];
    async function collect(ids:string[]) {
      const fresh = [...new Set(ids)].filter(ref=>!refs.has(ref) && /^\d+$/.test(ref));
      for(let i=0;i<fresh.length;i+=5) {
        const batch = fresh.slice(i,i+5);
        batch.forEach(ref=>refs.add(ref));
        const found = await Promise.all(batch.map(ref=>lookup(ports,viewer,ref,timeout)));
        for(const result of found) if(result) issues.push(result);
      }
    }
    const candidates = records.filter(d=>id === undefined || d.id === id);
    await collect(candidates.map(d=>d.definition.anchor));
    const visible = candidates.filter(d=>issues.some(i=>i.id === d.definition.anchor));
    // Do not look up dependencies of an inaccessible anchor.
    await collect(visible.flatMap(d=>[
      ...d.definition.conditions.map(c=>c.id),...d.definition.affected,
      ...d.history.flatMap(h=>h.review?.task.issueId?[h.review.task.issueId]:[])
    ]));
    const reserved = new Set(records.flatMap(d=>d.history.flatMap(h=>h.review?.task.issueId?[h.review.task.issueId]:[])));
    const workspace:Workspace = {schema:1,issues,decisions:visible};
    latestWorkspace = workspace;
    return {workspace,version,reserved,exists: candidates.length>0,recordIds:records.map(d=>d.id)};
  }
  async function mutate(command:Command,ref?:string) {
    const {workspace,version,reserved} = await read();
    const current = listDecisions(workspace,actor).find(item=>item.id===command.id);
    if(!current) throw Error('Decision unavailable.');
    if(current.revision!==command.revision) throw Error(conflict);
    if((!current.editable && current.phase!=='In review') || current.verdict==='Needs evidence' ||
      current.owner!==actor || (current.phase==='In review' && !current.review)) {
      if(command.type==='refresh') return current;
      throw Error('A visible, owner-authorized decision is required.');
    }
    if(ref!==undefined) {
      const key=normalizeKey(ref);
      const target=key && await lookup(ports,viewer,key,timeout);
      if(!target || target.done || reserved.has(target.id) ||
        workspace.issues.some(i=>i.id===target.id || i.key===target.key)) throw Error('Work item unavailable.');
      workspace.issues.push(target);
    }
    if(command.type==='start' && (!command.summary.trim() || !command.brief.trim()))
      command={...command,...reviewDraft(current)};
    const next=apply(workspace,actor,command);
    if(command.type==='start' && command.attachKey === undefined) {
      const count=next.decisions.reduce((total,decision)=>total+decision.history.filter(event=>event.kind==='Review opened').length,0);
      const record=next.decisions.find(item=>item.id===command.id);
      const review=record?.history.at(-1)?.review;
      if(review) review.task.key='Continuity review '+count;
    }
    const updated=next.decisions.find(item=>item.id===command.id);
    if(next!==workspace && updated && !await ports.commit(site,version,updated)) throw Error(conflict);
    latestWorkspace=next;
    return listDecisions(next,actor).find(item=>item.id===command.id)!;
  }
  return {
    async snapshot() {
      const {workspace}=await read();
      return workspace;
    },
    currentSnapshot() {
      if(!latestWorkspace) throw Error('Read the workspace before requesting its snapshot.');
      return latestWorkspace;
    },
    async list(page=0) {
      if(!Number.isSafeInteger(page) || page<0) throw Error('Invalid page.');
      const {workspace} = await read();
      const items = listDecisions(workspace,actor);
      return {items:items.slice(page*10,page*10+10),more:items.length>(page+1)*10};
    },
    async action(name:Action,args:unknown) {
      return runAction({actor,read:async()=>(await read()).workspace},name,args);
    },
    async save(id:string,revision:number,draft:Draft) {
      if(!Array.isArray(draft?.conditions) || !Array.isArray(draft.affected) ||
        draft.conditions.length>5 || draft.affected.length>5) throw Error('Invalid decision.');
      const {workspace,version,recordIds}=await read();
      const existing=workspace.decisions.find(item=>item.id===id);
      if(!existing && (recordIds.includes(id) || revision!==0)) throw Error('Decision unavailable.');
      if(existing && existing.owner!==actor) throw Error('Only the owner can edit this decision.');
      const keys=[draft.anchor,...draft.conditions.map(c=>c.key),...draft.affected].map(normalizeKey);
      for(let i=0;i<keys.length;i+=5) {
        const batch=keys.slice(i,i+5);
        const verified=await Promise.all(batch.map(key=>key && lookup(ports,viewer,key,timeout)));
        for(const issue of verified) {
          if(!issue) throw Error('Work item unavailable.');
          const prior=workspace.issues.find(i=>i.id===issue.id);
          if(prior && (prior.key!==issue.key || prior.status!==issue.status || prior.done!==issue.done)) throw Error(conflict);
          if(!prior) workspace.issues.push(issue);
        }
      }
      const next=apply(workspace,actor,{type:'save',id,revision,draft});
      // A zero revision must insert only. The store rejects collisions, including hidden anchors.
      const updated=next.decisions.find(item=>item.id===id);
      if(next!==workspace && updated && !await ports.commit(site,version,updated)) throw Error(conflict);
      latestWorkspace=next;
      return listDecisions(next,actor).find(item=>item.id===id)!;
    },
    async prepare(id:string,revision:number) {
      const {workspace} = await read();
      const item = listDecisions(workspace,actor).find(row=>row.id===id);
      if(!item || item.revision!==revision || !item.canStart) throw Error('Refresh before reviewing.');
      const draft = reviewDraft(item);
      return { project:item.anchor.split('-')[0], summary:draft.summary,
        description:{type:'doc',version:1,content:draft.brief.split('\n').map(line=>({
          type:'paragraph',content:line?[{type:'text',text:line}]:[]
        }))} };
    },
    refresh(id:string,revision:number) {
      return mutate({type:'refresh',id,revision});
    },
    start(id:string,revision:number,summary='',brief='') {
      return mutate({type:'start',id,revision,summary,brief});
    },
    // Null means cancellation. Never assume a task exists until it is visible.
    async attach(id:string,revision:number,key:string|null,summary='',brief='') {
      if(key===null) return null;
      if(!normalizeKey(key)) throw Error('Work item unavailable.');
      return mutate({type:'start',id,revision,summary,brief,attachKey:key},key);
    },
    finish(id:string,revision:number,outcome:Finish) {
      if(outcome.type!=='finish') throw Error('Invalid outcome.');
      return mutate({...outcome,id,revision},outcome.conditionKey);
    }
  };
}
