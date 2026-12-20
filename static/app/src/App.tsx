import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, CircleHelp, Inbox, PanelLeft, SlidersHorizontal, Zap, FileText, Layers, Plus, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { attachable } from '../../../src/domain/review';
import { DecisionView, Status } from './DecisionView';
import { Dialog, format } from './ReviewDialogs';
import { browserRepository, memoryRepository } from '../../../src/adapters/local';
import { conflict, conditionCount, inboxStatus, listDecisions, visibleIssues, type Actor, type Detail, type LocalIssue, type Workspace } from '../../../src/domain/decisions';
import type { Command } from '../../../src/services/decisions';
import { Editor } from './Editor';
import type { Repository } from '../../../src/adapters/local';

const local = browserRepository();
function matches(d: Detail, filter: string) {
  return [d.title, d.anchor, ...d.affected, ...d.conditions.map(c=>c?.key ?? '')]
    .some(v=>v.toLowerCase().includes(filter.trim().toLowerCase()));
}
type AppProps = {
  initialSample?: Workspace; initialMode?: 'sample' | 'local'; live?: boolean;
  repositoryOverride?: Repository; actorOverride?: Actor; siteUrl?: string;
  loadIssues?: () => Promise<LocalIssue[]>;
  loadRelated?: (item: Detail) => Promise<{ suggestions: { source: string; target: LocalIssue }[]; unavailable: boolean }>;
};

export function App({ initialSample, initialMode, live = false, repositoryOverride, actorOverride, siteUrl, loadIssues, loadRelated }: AppProps) {
  const [mode, setMode] = useState<'sample' | 'local'>(() => initialMode ??
    (typeof window !== 'undefined' && window.location.hash === '#decisions' ? 'local' : 'sample'));
  const [sample, resetSample] = useState(() => memoryRepository(initialSample));
  const [actor, setActor] = useState<Actor>(actorOverride ?? 'Maya');
  const [pickerIssues, setPickerIssues] = useState<LocalIssue[]>([]);
  const [workspace, setWorkspace] = useState<Workspace | undefined>(mode === 'sample' ? initialSample : undefined);
  const [selected, select] = useState('');
  const [editing, edit] = useState<Detail | 'new'>();
  const [filter, search] = useState('');
  const [project, filterProject] = useState('All');
  const [state, filterState] = useState('All');
  const [page, setPage] = useState(0);
  const [busy, block] = useState(false);
  const [error, report] = useState('');
  const [note, notify] = useState('');
  const [collapsed, collapse] = useState(false);
  const [help, showHelp] = useState(false);
  const query = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey ||
          document.querySelector('dialog[open]') || (event.target instanceof Element &&
            event.target.closest('input,select,textarea,[contenteditable]'))) return;
      event.preventDefault();
      query.current?.focus();
    }
    window.addEventListener('keydown',shortcut);
    return () => window.removeEventListener('keydown',shortcut);
  },[]);
  const isSample = mode === 'sample';
  const repository = repositoryOverride ?? (isSample ? sample : local);

  useEffect(() => {
    let active = true;
    repository.read().then(data => { if (active) setWorkspace(data); })
      .catch(e => { if (active) report(e.message); });
    return () => { active = false; };
  }, [repository]);

  function clearView() {
    setPage(0); select(''); edit(undefined); search(''); filterProject('All'); filterState('All'); report(''); notify('');
  }
  function changeMode(next: typeof mode) {
    if (next === mode) return;
    clearView();
    setWorkspace(undefined);
    setMode(next);
    window.history.replaceState(null, '', next === 'local' ? '#decisions' : '#sample');
  }
  function reset() {
    clearView(); setActor('Maya'); setWorkspace(undefined); resetSample(memoryRepository());
  }
  async function createDecision() {
    if (busy || editing) return;
    block(true); report(''); notify('');
    try { setPickerIssues(loadIssues ? await loadIssues() : []); }
    catch (e) { report((e as Error).message); }
    finally { block(false); }
    edit('new');
  }
  const decisions = workspace ? listDecisions(workspace, actor) : [];
  const projects = [...new Set(decisions.map(d => d.anchor.split('-')[0]))].sort();
  const filtered = decisions.filter(d => (state === 'All' || inboxStatus(d) === state) &&
    (project === 'All' || d.anchor.split('-')[0] === project) &&
    matches(d,filter));
  const pageSize = 10;
  const pages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.max(0,Math.min(page,pages-1));
  const entries = filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  const item = entries.find(d => d.id === selected) ?? entries[0];
  const owner = item?.owner === actor;
  const issues = workspace ? visibleIssues(workspace, actor) : [];
  const record = workspace?.decisions.find(d => d.id === item?.id);
  async function prepare() {
    if (busy) return false;
    block(true); report(''); notify('');
    try {
      const current = await repository.read();
      const fresh = listDecisions(current, actor).find(row => row.id === item.id);
      setWorkspace(current);
      if (!fresh?.canStart || fresh.revision !== item.revision) {
        filterState('All');
        report('The decision changed. Inspect the latest evidence before starting a review.');
        return false;
      }
      return true;
    } catch (e) { report((e as Error).message); return false; }
    finally { block(false); }
  }
  async function execute(command: Command) {
    if (busy) return false;
    block(true); report(''); notify('');
    try {
      const result = await repository.execute(actor, command);
      setWorkspace(result);
      if (command.type === 'save') {
        clearView(); notify(isSample ? 'Sample updated for this session.' : live ? 'Saved to your Continuity workspace.' : 'Saved in this browser.');
      } else if (command.type === 'refresh') {
        notify((live ? 'Jira evidence checked at ' : 'Local evidence checked at ') + format(new Date().toISOString()) + '.');
      } else {
        if (command.type === 'start') notify(command.attachKey ? (live ? 'Jira issue linked to this Continuity review.' : 'Issue attached to the local review.') : (live ? 'Continuity review recorded.' : 'Local review created.'));
        if (command.type === 'finish') notify('Outcome recorded in decision history.');
        filterState('All');
      }
      const visible = listDecisions(result,actor).filter(d => command.type === 'save' ||
        ((command.type !== 'refresh' || state === 'All' || inboxStatus(d) === state) &&
        (project === 'All' || d.anchor.split('-')[0] === project) && matches(d,filter)));
      setPage(Math.max(0,Math.floor(visible.findIndex(d=>d.id===command.id)/pageSize)));
      select(command.id);
      return true;
    } catch (e) { report((e as Error).message); return false; }
    finally { block(false); }
  }
  async function reload() {
    try { setWorkspace(await repository.read()); clearView(); }
    catch (e) { report((e as Error).message); }
  }
  return <>
    <header className="bar">
      <div className="brand">
        <button className="icon sidebarToggle" aria-expanded={!collapsed} aria-controls="sidebar"
          aria-label="Toggle sidebar" onClick={()=>collapse(!collapsed)}><PanelLeft/></button>
        <Layers className="logo"/><span>Continuity</span>
      </div>
      <div className="globalActions">
        <div className="search"><Search/>
          <input type="search" ref={query} placeholder="Search decisions" aria-label="Search decisions"
            disabled={busy || !!editing} value={filter} onChange={e => { setPage(0); search(e.target.value); notify(''); }}/>
          {!filter && <kbd>/</kbd>}
        </div>
        <button disabled={busy || !!editing} className="primary" onClick={()=>{
          if (live) void createDecision();
          else { changeMode('local'); edit('new'); report(''); notify(''); }
        }}><Plus/>Create</button>
      </div>
      <div className="account">
        <span className="offline" title={live ? 'Jira user permissions are checked for every issue read.' : 'Local-only demo. Do not enter real or sensitive information.'}>
          <ShieldCheck/>{live ? 'Signed in · Jira' : isSample ? 'Fictional sample' : 'Local only · no authentication'}</span>
        <button className="icon" aria-label="Help" onClick={()=>showHelp(true)}><CircleHelp/></button>
        {!live && <label className="persona" title={'Simulated demo identity: '+actor+'. This does not sign you in.'}>
          <span className={'avatar '+actor}>{actor[0]}</span><span>{actor} · demo</span><ChevronDown/>
          <select aria-label="Simulated demo identity" disabled={busy || !!editing} value={actor}
            onChange={e => { clearView(); setActor(e.target.value as Actor); }}>
            <option>Maya</option><option>Alex</option>
          </select>
        </label>}
      </div>
    </header>
    {help && <Dialog title="Using Continuity" close={()=>showHelp(false)}>
      {live ? <>
        <p>Continuity reads Jira issues using your Jira permissions and stores decision history in this site’s Forge workspace.</p>
        <p>It does not change Jira issues. Starting a review records a Continuity review; attaching an issue only stores a reference.</p>
        <p>Use <b>Create</b> to record a decision. Press <b>/</b> to search by title or work item key.</p>
      </> : <>
        <p>Use the sample to explore a decision. Select <b>What if?</b> to preview a change, or <b>Mark done</b> to update a condition. The owner can start a review once all conditions are met.</p>
        <p>Select <b>Create</b> to track a decision in this browser. Press <b>/</b> to search by title or work item key in the current workspace.</p>
        <p>All work items and accounts are simulated. The persona switch is only a demo; it does not sign you in or protect data. Use fictional data only.</p>
      </>}
      <div className="actions"><button className="primary" onClick={()=>showHelp(false)}>Got it</button></div>
    </Dialog>}
    <div className={'shell'+(collapsed?' collapsed':'')}>
      <aside id="sidebar">
        <h2>Workspaces</h2>
        <nav aria-label="Workspace">
          {!live && <button disabled={busy || !!editing} aria-pressed={isSample} onClick={()=>changeMode('sample')}><BookOpen/>Sample</button>}
          <button disabled={busy || !!editing} aria-pressed={!isSample} onClick={()=>changeMode('local')}><Inbox/>{live ? 'Decisions' : 'My decisions'}</button>
        </nav>
        <div className="between listTitle"><h2>Decision inbox</h2><span className="count">{filtered.length}</span></div>
        {!isSample && <details className="filters" open={state !== 'All' || project !== 'All'}>
          <summary><SlidersHorizontal/>Filters<ChevronDown/></summary>
          <select aria-label="Filter by status" disabled={!!editing || busy} value={state} onChange={e=>{setPage(0);filterState(e.target.value);}}>
            <option value="All">All statuses</option><option>Ready for review</option><option>In review</option>
            <option>Needs evidence</option><option>Waiting</option><option>Deferred</option><option>Closed</option>
          </select>
          <select aria-label="Filter by project" disabled={!!editing || busy} value={project} onChange={e=>{setPage(0);filterProject(e.target.value);}}>
            <option value="All">All projects</option>
            {projects.map(name=><option key={name}>{name}</option>)}
          </select>
        </details>}
        <div className="entries">{entries.map(d=><button className="entry" key={d.id} aria-current={!editing && d.id===item?.id}
          disabled={busy || !!editing} onClick={()=>{select(d.id); notify(''); report('');}}>
          <span className="key"><Zap className="epic"/>{d.anchor}</span>
          <strong>{d.title}</strong>
          <span className="between"><Status item={d}/><small>{conditionCount(d)}</small></span>
        </button>)}</div>
        {pages > 1 && <div className="between pager">
          <button disabled={!!editing || busy || currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous</button>
          <small role="status">{currentPage+1} / {pages}</small>
          <button disabled={!!editing || busy || currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}>Next</button>
        </div>}
        {isSample && !live && <button className="reset" disabled={busy || !!editing} onClick={reset}><RotateCcw/>Reset sample</button>}
      </aside>
      <main>
        <div className="crumbs">Decisions <span>/</span> {isSample?'Sample workspace':live?'Jira workspace':'My decisions'}
          {editing ? <><span>/</span>{editing==='new'?'Create decision':'Edit decision'}</> :
            item && <><span>/</span><b><Zap className="epic"/>{item.anchor}</b></>}
        </div>
      {error && <div role="alert" className="error between">{error}
        {(error === conflict || !workspace) && <button onClick={reload}>{editing ? 'Discard draft and reload' : 'Reload'}</button>}</div>}
      {!workspace ? <p>{error ? 'Cannot open this workspace.' : 'Opening workspace…'}</p> :
      editing ? <Editor live={live} issues={[...new Map([...visibleIssues(workspace,actor), ...(editing === 'new' ? pickerIssues : [])].map(issue => [issue.id, issue])).values()]} initial={editing === 'new' ? undefined : editing}
        busy={busy} cancel={() => { edit(undefined); report(''); }} onSave={draft => execute({
          type: 'save', draft, id: editing === 'new' ? crypto.randomUUID() : editing.id,
          revision: editing === 'new' ? 0 : editing.revision
        })}/> :
      <>
        {!item ? <section className="empty panel"><FileText/>
          <h2>{decisions.length ? 'No matches' : 'Track your first decision'}</h2>
          <p>{decisions.length ? 'Try another title, issue key or status.' : 'Record why the team is waiting and which issues could change that.'}</p>
          <button className="link" onClick={() => decisions.length ? clearView() : edit('new')}>{decisions.length ? 'Clear filters' : 'Create decision'}<ArrowRight/></button>
        </section> :
        <DecisionView reader={{actor, read:repository.read}} sample={isSample} live={live} siteUrl={siteUrl} loadRelated={loadRelated} key={item.id + actor} item={item} owner={owner} busy={busy} note={note} error={error}
          clearError={() => { if (error !== conflict) report(''); }} issues={issues}
          options={record ? attachable(workspace, record, issues) : []}
          edit={() => { edit(item); notify(''); report(''); }} execute={execute} prepare={prepare}/>}
      </>}
      </main>
    </div>
  </>;
}
