import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, CircleDashed, Copy, X } from 'lucide-react';
import { conditionCount, day, type Detail, type HistoryRow, type LocalIssue } from '../../../src/domain/decisions';
import { preview, reviewDraft, type Outcome } from '../../../src/domain/review';
import type { Finish, Start } from '../../../src/services/decisions';

export const format = (value: string) => new Date(value).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
});

export function eventLabel(h: HistoryRow) {
  if (h.kind === 'Created') return 'Decision recorded';
  if (h.kind === 'Edited') return 'Decision edited';
  if (h.kind === 'Review opened') return 'Review opened';
  if (h.kind === 'Outcome recorded') return h.review?.outcome?.choice ?? 'Outcome recorded';
  return h.changes.join(', ') || 'Evidence changed';
}

type ShellProps = { title: string; close: () => void; children: ReactNode; busy?: boolean };

export function Dialog({ title, close, children, busy }: ShellProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = ref.current!;
    const previous = document.activeElement;
    modal.showModal();
    return () => {
      modal.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => {
    e.preventDefault();
    if (!busy) close();
  }}>
    <div className="between dialoghead">
      <h2 id="dialog-title">{title}</h2>
      <button className="icon" aria-label="Close dialog" disabled={busy} onClick={close}><X/></button>
    </div>
    {children}
  </dialog>;
}

function Conditions({ rows }: { rows: Detail['conditions'] }) {
  return <div className="conditions">{rows.map((c,index) => c ? <div className="row" key={c.id}>
    {c.done ? <CheckCircle2 className="done"/> : <CircleDashed/>}
    <div>{c.why}<small>{c.key} · {c.status}</small></div>
  </div> : <p key={index}>Evidence unavailable</p>)}</div>;
}

export function Simulation({ item, close }: { item: Detail; close: () => void }) {
  const options = item.conditions.filter(c => c !== null);
  const [id, setId] = useState((options.find(c => !c.done) ?? options[0]).id);
  const projection = preview(item, id);
  return <Dialog title="What-if simulation" close={close}>
    <p>Change one condition here without updating the decision or its history.</p>
    <label>Simulate a change
      <select value={id} onChange={e => setId(e.target.value)}>
        {options.map(c => <option key={c.id} value={c.id}>{c.key} · {c.done ? 'Reopen' : 'Mark done'}</option>)}
      </select>
    </label>
    <div aria-live="polite">
      <div className="compare">
        <div><small>Current · {projection.from}</small><strong>{conditionCount(item)}</strong>{item.verdict}</div>
        <ArrowRight/>
        <div><small>Simulation · {projection.to}</small><strong>{conditionCount(item,projection.met)}</strong>{projection.verdict}</div>
      </div>
      <Conditions rows={projection.conditions}/>
      <p>Affected work · {item.affected.join(', ') || 'None linked'}</p>
    </div>
    <div className="actions"><button className="primary" onClick={close}>Exit simulation</button></div>
  </Dialog>;
}

export function Replay({ item, revision, close, live = false }: { item: Detail; revision: number; close: () => void; live?: boolean }) {
  const [index, setIndex] = useState(item.history.findIndex(h => h.revision === revision));
  const h = item.history[index];
  const prev = item.history[index - 1];
  const before = prev?.revision === h.revision - 1 ? prev : undefined;
  return <Dialog title="Decision replay" close={close}>
    <div className="between">
      <button disabled={!index} onClick={() => setIndex(index-1)}><ChevronLeft/>Earlier</button>
      <small>Revision {h.revision} · Read only</small>
      <button disabled={index === item.history.length-1} onClick={() => setIndex(index+1)}>Later<ChevronRight/></button>
    </div>
    <div aria-live="polite" className="snapshot">
      <div className="snapshotbar">
        <strong>{eventLabel(h)}</strong>
        <span>{before && <>{before.met}/{before.total} → </>}{h.met}/{h.total} met</span>
        <small>First observed {format(h.at)} · {item.anchor}</small>
      </div>
      <h3>{h.title}</h3>
      <p>{h.reason}</p>
      {h.source && <small>{h.source}</small>}
      {h.review && <div className="reviewtext">
        <strong>{live && !h.review.task.issueId ? 'Continuity review' : h.review.task.key} · {h.review.task.summary}</strong>
        {h.review.outcome && <p>{h.review.outcome.rationale}</p>}
        {h.review.outcome?.nextDate && <small>Next check · {h.review.outcome.nextDate}</small>}
        <details><summary>Review brief</summary><p>{h.review.task.brief}</p></details>
      </div>}
      <Conditions rows={h.conditions}/>
      {h.affected.length > 0 && <p>Affected work · {h.affected.join(', ')}</p>}
    </div>
    <div className="actions"><button className="primary" onClick={close}>Back to current</button></div>
  </Dialog>;
}

type FormProps = {
  item: Detail; options: LocalIssue[]; close: () => void;
  submit: (change: Start | Finish) => void; busy: boolean; error: string;
  live?: boolean;
};

export function ReviewForm({item, options, close, submit, busy, error, live = false}: FormProps) {
  const [draft, update] = useState(() => reviewDraft(item));
  const [attach, setAttach] = useState(false);
  const [key, setKey] = useState('');
  const [copy, setCopy] = useState('');
  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(draft.brief);
      setCopy(live ? 'Brief copied.' : 'Brief copied. No task created.');
    } catch { setCopy('Clipboard unavailable. Select the brief and copy it manually.'); }
  }
  return <Dialog title="Start decision review" close={close} busy={busy}>
    <p>Project {item.anchor.split('-')[0]} · {live ? 'Continuity records this review in the app. It does not create or update Jira issues.' : 'Local simulation only. Nothing will be sent to Jira.'}</p>
    <form onSubmit={e => {
      e.preventDefault();
      submit({ type:'start', ...draft, attachKey:attach ? key : undefined });
    }}>
      <fieldset disabled={busy}>
        <div className="tabs">
          <button type="button" aria-pressed={!attach} onClick={() => setAttach(false)}>{live ? 'Record in Continuity' : 'New local task'}</button>
          <button type="button" aria-pressed={attach} onClick={() => setAttach(true)}>{live ? 'Link existing issue' : 'Attach existing issue'}</button>
        </div>
        {attach ? <label>Open issue
          <select value={key} required onChange={e => setKey(e.target.value)}>
            <option value="">{options.length ? 'Choose an unlinked issue' : 'No eligible issues'}</option>
            {options.map(i => <option key={i.id} value={i.key}>{i.key} · {i.title}</option>)}
          </select>
        </label> : <label>{live ? 'Review summary' : 'Task summary'}<input required maxLength={180} value={draft.summary}
          onChange={e => update({...draft, summary:e.target.value})}/></label>}
        <label>Review brief<textarea rows={8} required maxLength={2500} value={draft.brief}
          onChange={e => { update({...draft, brief:e.target.value}); setCopy(''); }}/></label>
        <div className="between">
          <button type="button" className="link" onClick={copyBrief}><Copy/>Copy review brief</button>
          <small role="status">{copy}</small>
        </div>
        <small>Check the evidence and audience before sharing a copied brief. Done may include cancelled work. {live && attach && 'Linking stores a reference only.'}</small>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions"><button type="button" onClick={close}>Cancel</button>
          <button type="submit" className="primary" disabled={attach && !key}>{attach ? (live ? 'Link issue' : 'Attach issue') : (live ? 'Start review' : 'Create local review')}</button></div>
      </fieldset>
    </form>
  </Dialog>;
}

export function OpenReview({item, options, close, submit, busy, error, live = false}: FormProps) {
  const task = item.review!.task;
  const [choice, choose] = useState<Outcome['choice']>('Keep');
  const [rationale, setReason] = useState('');
  const [nextDate, setDate] = useState('');
  const [title, setTitle] = useState(item.title);
  const [conditionKey, setCondition] = useState('');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate()+1);
  const canAdd = item.conditions.length < 5 && options.length > 0;
  return <Dialog title={live ? 'Continuity review' : 'Local review · ' + task.key} close={close} busy={busy}>
    <div className="reviewtext"><strong>{task.summary}</strong>
      <small>Opened {format(task.openedAt)} · {live ? 'You' : item.owner}</small>
      <details><summary>Review brief</summary><p>{task.brief}</p></details>
    </div>
    {item.changedDuringReview && <p className="warning">Evidence changed during review. Now {item.met} of {item.conditions.length} met. Check the current evidence before deciding.</p>}
    <form onSubmit={e => {
      e.preventDefault();
      submit({ type:'finish', choice, rationale, title, nextDate, conditionKey,
        evidence:item.conditions.map(c => ({id:c!.id, status:c!.status, done:c!.done})) });
    }}>
      <fieldset disabled={busy}>
        <label>Outcome
          <select value={choice} onChange={e => { choose(e.target.value as Outcome['choice']); setCondition(''); }}>
            <option>Keep</option><option>Revise</option><option>Reverse</option>
          </select>
        </label>
        {choice === 'Revise' && <label>Replacement wording<input required maxLength={120} value={title}
          onChange={e => setTitle(e.target.value)}/></label>}
        <label>Rationale<textarea rows={3} required maxLength={800} value={rationale}
          placeholder="What led to this decision?" onChange={e => setReason(e.target.value)}/></label>
        {choice !== 'Reverse' && canAdd && <label>New unmet condition
          <select value={conditionKey} onChange={e => setCondition(e.target.value)}>
            <option value="">{choice === 'Keep' ? 'Set a future review date instead' : 'No additional condition'}</option>
            {options.map(i => <option key={i.id} value={i.key}>{i.key} · {i.title}</option>)}
          </select>
        </label>}
        {choice === 'Keep' && !conditionKey && <label>Next review date (local time)
          <input type="date" min={day(tomorrow)} required value={nextDate} onChange={e => setDate(e.target.value)}/>
        </label>}
        {choice === 'Reverse' && <p className="warning">This permanently closes the decision in this workspace. Its history will remain available.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button type="button" onClick={close}>Cancel</button>
          <button type="submit" className="primary">Record outcome</button></div>
      </fieldset>
    </form>
  </Dialog>;
}
