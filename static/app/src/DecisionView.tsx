import { Reviewer, Related } from './Reviewer';
import type { Reader } from '../../../src/actions/decisionTools';
import { Network, Sparkles, BookOpen, Zap } from 'lucide-react';
import { useState } from 'react';
import { Check, ChevronRight, FileText, FlaskConical, LockKeyhole, Pencil, RefreshCw, Play } from 'lucide-react';
import { conditionCount, inboxStatus, type Detail, type LocalIssue } from '../../../src/domain/decisions';
import type { Command, Start, Finish } from '../../../src/services/decisions';
import { Dialog, eventLabel, format, OpenReview, Replay, ReviewForm, Simulation } from './ReviewDialogs';

type Props = {
  reader: Reader; sample: boolean; live?: boolean; siteUrl?: string; item: Detail; owner: boolean; options: LocalIssue[]; issues: LocalIssue[];
  loadRelated?: (item: Detail) => Promise<{ suggestions: { source: string; target: LocalIssue }[]; unavailable: boolean }>;
  busy: boolean; note: string; edit: () => void;
  execute: (command: Command) => Promise<boolean>;
  prepare: () => Promise<boolean>; error: string; clearError: () => void;
};

export function Status({ item }: { item: Detail }) {
  const value = inboxStatus(item);
  const style = { 'Ready for review': 'ready', Waiting: 'waiting', 'Needs evidence': 'unknown',
    'In review': 'active', Closed:'closed', Deferred:'closed' }[value];
  return <span className={'badge ' + style}>{value}</span>;
}

type Popup = 'reviewer' | 'related' | 'preview' | 'outcome' | 'start' | { revision: number } | { issue: LocalIssue };

export function DecisionView({ reader, sample, live = false, siteUrl, item, owner, options, issues, busy, note, edit, execute, prepare, error, clearError, loadRelated }: Props) {
  const [popup, show] = useState<Popup>();
  const target = { id:item.id, revision:item.revision };
  const last = item.history.at(-1);
  const change = last?.kind === 'Evidence changed' && last.revision === item.revision &&
    last.conditions.every(c => item.conditions.some(now => now?.id === c.id && now.status === c.status && now.done === c.done))
    ? last : undefined;
  const active = item.phase === 'In review';
  const closed = item.phase === 'Closed';
  const close = () => { show(undefined); clearError(); };
  const link = (key: string) => {
    const issue = issues.find(i => i.key === key);
    if (live && siteUrl && issue) return <a className="issueLink" key={key} href={siteUrl + '/browse/' + encodeURIComponent(key)} target="_blank" rel="noreferrer">{key}</a>;
    return issue ? <button type="button" key={key} className="issueLink" onClick={() => show({ issue })}>{key}</button> : null;
  };
  const form = {
    item, options, close, busy, error, live,
    submit: async (change: Start | Finish) => {
      if (await execute({ ...target, ...change })) show(undefined);
    }
  };
  return <article className="decision">
    <div className="primaryColumn">
    <div className="intro">
      <div className="mobileStatus"><Status item={item}/></div><h1>{item.title}</h1>
      <div className="actions">
        {item.editable && <button disabled={busy} onClick={edit}><Pencil/>Edit</button>}
        {!closed && item.conditions.some(Boolean) && <button disabled={busy} onClick={()=>show('preview')}><FlaskConical/>What if?</button>}
        {!live && <button disabled={busy} onClick={()=>show('reviewer')}><Sparkles className="spark"/>Reviewer</button>}
        <button disabled={busy} onClick={()=>execute({ type:'refresh', ...target })}><RefreshCw/>Refresh</button>
      </div>
      <h2>Description</h2>
      <p>{item.reason}</p>
      {item.source && <small className="source"><FileText/>{item.source}</small>}
      {!owner && <small className="source"><LockKeyhole/>Read only · {item.owner} owns this decision</small>}
      {note && <div className="note" role="status"><Check/>{note}</div>}
    </div>
    <section className="summary">
      <div className="between" role="status">
        <h2>Review conditions</h2>
        <strong>{conditionCount(item)}{closed && ' at closure'}</strong>
      </div>
      {item.verdict !== 'Needs evidence' && <div className="progress">{item.conditions.map((c,i) => <span className={c?.done ? 'met' : ''} key={i}/>)}</div>}
      {item.verdict === 'Needs evidence' && <p>Some work items are unavailable. Check your access before you review this decision.</p>}
      {change && item.verdict !== 'Needs evidence' && <div className="observation">
        <span>{change.changes.join(', ')}</span>
        <small>First observed {format(change.at)}</small>
      </div>}
      {item.changedDuringReview && <p className="warning">Evidence changed during review. Recheck the conditions before recording an outcome.</p>}
      {item.deferredUntil && <p>Kept until {item.deferredUntil} (local time) or a change in evidence.</p>}
      {item.review?.outcome && <p><b>{item.review.outcome.choice} · {item.review.task.key}</b> — {item.review.outcome.rationale}</p>}
      {item.canStart && <div className="between handoff">
        <span>All conditions are met. Check the resolutions before proceeding. Done can include cancelled work.</span>
        <button disabled={busy} className="primary" onClick={async () => {
          if (await prepare()) show('start');
        }}>Start decision review<ChevronRight/></button>
      </div>}
      {active && item.review && <div className="between handoff reviewing">
        <span>{live && !item.review.task.issueId ? 'Continuity review' : item.review.task.key} · {item.review.task.summary}</span>
        {owner && <button disabled={busy} className="primary" onClick={() => show('outcome')}>Open review<ChevronRight/></button>}
      </div>}
      {active && !item.review && <p>Review details unavailable. Check issue access before continuing.</p>}
      <div className="workItems">
      {item.conditions.map((c,i) => c ? <div className="workRow" key={c.id}>
        <span className="workKey"><Check className="task"/>{link(c.key)}</span>
        <span className="why">{c.why}</span>
        <span className={'badge '+(c.done?'ready':'active')}>{c.status}</span>
        {owner && !closed && !live && <button aria-label={(c.done ? 'Reopen ' : 'Complete ') + c.key} disabled={busy}
          className={c.done ? 'quiet' : 'primary'}
          onClick={()=>execute({ ...target, type:'toggle', issueId:c.id, expectedDone:c.done })}>
          {c.done?'Reopen':'Mark done'}</button>}
      </div> : <div className="row" key={i}><LockKeyhole/>Evidence unavailable</div>)}
      </div>
    </section>
    {(!!item.affected.length || (sample && !closed) || (live && owner && !closed)) && <section>
      <div className="between"><h2>Affected work</h2>
        {sample && !closed && <button className="link" onClick={()=>show('related')} disabled={busy}>
          <Network/>Discover related work</button>}</div>
      {live && owner && !closed && <button className="link" onClick={()=>show('related')} disabled={busy}>
        <Network/>Find Jira blockers</button>}
      {!!item.affected.length && <div className="workItems">{item.affected.map(key=>
        <div key={key} className="workRow affected">
          <span className="workKey"><BookOpen className="story"/>{link(key)}</span>
          <span className="why">{issues.find(i=>i.key===key)?.title}</span>
        </div>)}</div>}
    </section>}
    </div>
    <div className="secondaryColumn">
      <div className="between"><Status item={item}/></div>
      <details className="metadata" open>
        <summary><ChevronRight/>Details</summary>
        <dl>
          <dt>Owner</dt><dd>{live ? (owner ? 'You' : 'Teammate') : <><span className={'avatar '+item.owner}>{item.owner[0]}</span>{item.owner}</>}</dd>
          <dt>Decision date</dt><dd>{new Date(item.date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</dd>
          <dt>Anchor</dt><dd><Zap className="epic"/>{link(item.anchor)}</dd>
          {last && <><dt>Last updated</dt><dd>{format(last.at)}</dd></>}
        </dl>
      </details>
      <section className="history">
        <div className="between">
          <h2>Activity</h2>
          {last && <button className="link" onClick={()=>show({revision:item.history[0].revision})}><Play/>Replay changes</button>}
        </div>
      {!last && <p>No activity to show.</p>}
      {item.history.slice().reverse().map(h => <button key={h.revision} className="event"
        onClick={() => show({revision:h.revision})}>
        <i/><span><strong>{eventLabel(h)}</strong>
          <small>{format(h.at)} · Revision {h.revision}</small></span>
        <span>{h.met}/{h.total}</span><ChevronRight/>
      </button>)}
      </section>
    </div>
    {popup === 'reviewer' && <Reviewer item={item} close={close} reader={reader}/>}
    {popup === 'related' && (sample || live) && <Related {...{item,close,issues,execute,busy,error,live,loadRelated}}/>}
    {popup === 'preview' && <Simulation item={item} close={close}/>}
    {popup === 'start' && item.canStart && <ReviewForm {...form}/>}
    {popup === 'outcome' && active && item.review && <OpenReview {...form}/>}
    {typeof popup === 'object' && 'revision' in popup && <Replay item={item} revision={popup.revision} live={live} close={close}/>}
    {typeof popup === 'object' && 'issue' in popup && <Dialog title={popup.issue.key} close={close}>
      <strong>{popup.issue.title}</strong>
      <p>Current simulated status · {popup.issue.status}</p>
      <small>Local issue · No Jira connection</small>
      <div className="actions"><button onClick={close}>Back to decision</button></div>
    </Dialog>}
  </article>;
}
