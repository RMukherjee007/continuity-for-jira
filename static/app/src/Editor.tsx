import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { day, text, validateDraft, type Detail, type Draft, type LocalIssue } from '../../../src/domain/decisions';
import { normalizeKey } from '../../../src/domain/evidence';

type Props = {
  initial?: Detail;
  issues: LocalIssue[];
  onSave: (draft: Draft) => void;
  cancel: () => void;
  busy: boolean;
  live?: boolean;
};

export function Editor({ initial, issues, onSave, cancel, busy, live = false }: Props) {
  const [draft, set] = useState<Draft>(() => ({
    title: initial?.title ?? '', reason: initial?.reason ?? '', date: initial?.date ?? day(),
    source: initial?.source ?? '', anchor: initial?.anchor ?? '', affected: initial?.affected ?? [],
    conditions: initial?.conditions.map(c => ({ key: c!.key, why: c!.why })) ?? [{ key: '', why: '' }]
  }));
  const [error, report] = useState('');
  function patch(values: Partial<Draft>) { set({ ...draft, ...values }); report(''); }
  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (!live) validateDraft(draft, issues, day());
      else {
        text(draft.title, 120, 'Title'); text(draft.reason, 800, 'Reason');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || !Number.isFinite(Date.parse(draft.date)) ||
            new Date(draft.date).toISOString().slice(0,10) !== draft.date || draft.date > day())
          throw Error('Choose a valid decision date no later than today.');
        if (!Array.isArray(draft.conditions) || !draft.conditions.length || draft.conditions.length > 5)
          throw Error('Add between one and five conditions.');
        if (!Array.isArray(draft.affected) || draft.affected.length > 5) throw Error('Select at most five affected issues.');
        if (draft.source && (!/^\/wiki\/spaces\/[\w~-]+\/pages\/\d+(\/[\w+%-]+)?$/.test(draft.source) || draft.source.length > 300))
          throw Error('Use a Confluence page path such as /wiki/spaces/ENG/pages/123.');
        const keys = [draft.anchor, ...draft.conditions.map(c => c.key), ...draft.affected].map(normalizeKey);
        if (keys.some(key => !key)) throw Error('Enter a Jira issue key for the anchor and every condition.');
        if (new Set(keys).size !== keys.length) throw Error('Use each Jira issue only once across the decision.');
        draft.conditions.forEach(c => text(c.why, 180, 'Condition reason'));
      }
      onSave(draft);
    } catch (err) { report((err as Error).message); }
  }
  const evidence = draft.conditions.map(c => issues.find(i => i.key === c.key));
  const met = evidence.filter(i => i?.done).length;
  const used = [draft.anchor, ...draft.conditions.map(c => c.key), ...draft.affected];
  const options = (value: string) => <>
    <option value="">Select an issue</option>
    {issues.map(i => <option key={i.id} disabled={used.includes(i.key) && value !== i.key} value={i.key}>
      {i.key} · {i.title} ({i.status})
    </option>)}
  </>;
  return <form className="editor panel" onSubmit={submit}>
    <div className="between"><h1>{initial ? 'Edit decision' : 'Create decision'}</h1>
      <button type="button" className="icon" onClick={cancel} aria-label="Close editor"><X/></button></div>
    <p>{live ? 'Enter Jira issue keys. Continuity verifies each one using your Jira access before saving. Decision history is stored in this site’s app workspace.' : 'This is an unauthenticated local demo. Use fictional data only; saved decisions are not protected user data.'}</p>
    <fieldset disabled={busy}>
      {live && <datalist id="jira-issue-keys">{issues.map(i => <option key={i.id} value={i.key}>{i.title}</option>)}</datalist>}
      <label>Decision title<input required maxLength={120} value={draft.title} autoFocus
        onChange={e => patch({ title: e.target.value })} placeholder="What did the team decide?"/></label>
      <div className="fields">
        <label>Anchor issue{live ? <input required maxLength={70} list="jira-issue-keys" pattern="[A-Za-z][A-Za-z0-9_]{0,49}-[1-9][0-9]{0,17}" value={draft.anchor} disabled={!!initial}
          onChange={e => patch({ anchor: e.target.value.toUpperCase() })} placeholder="ENG-123"/> : <select required value={draft.anchor} disabled={!!initial}
          onChange={e => patch({ anchor: e.target.value })}>{options(draft.anchor)}</select>}</label>
        <label>Decision date<input type="date" required max={day()} value={draft.date} onChange={e => patch({ date: e.target.value })}/></label>
      </div>
      <label>Reasoning<textarea required rows={2} maxLength={800} value={draft.reason}
        onChange={e => patch({ reason: e.target.value })} placeholder="Why is this decision in place?"/></label>
      <label>Confluence page path (optional)<input value={draft.source} placeholder="/wiki/spaces/ENG/pages/123" maxLength={300}
        onChange={e => patch({ source: e.target.value })}/></label>
      <div className="between"><h2>Conditions · {draft.conditions.length}/5</h2>
        <button className="link" type="button" disabled={draft.conditions.length >= 5}
          onClick={() => patch({ conditions: [...draft.conditions, { key: '', why: '' }] })}><Plus/>Add condition</button></div>
      {draft.conditions.map((c,index) => {
        function update(value: Partial<typeof c>) {
          patch({ conditions: draft.conditions.map((item, i) => i === index ? { ...item, ...value } : item) });
        }
        return <div className="conditionEdit" key={index}>
          {live ? <input required aria-label={'Condition ' + (index+1)} maxLength={70} list="jira-issue-keys" pattern="[A-Za-z][A-Za-z0-9_]{0,49}-[1-9][0-9]{0,17}" placeholder="ENG-124" value={c.key} onChange={e => {
            const key = e.target.value.toUpperCase();
            update({ key, why: issues.find(i => i.key === key)?.title ?? c.why });
          }}/> : <select required aria-label={'Condition ' + (index+1)} value={c.key} onChange={e => {
            const key = e.target.value;
            update({ key, why: issues.find(i => i.key === key)?.title ?? '' });
          }}>{options(c.key)}</select>}
          <input required aria-label={'Reason for condition ' + (index+1)} value={c.why} maxLength={180}
            onChange={e => update({ why: e.target.value })} placeholder="Why does this matter?"/>
          <button type="button" className="icon" aria-label={'Remove condition ' + (index+1)} disabled={draft.conditions.length === 1}
            onClick={() => patch({ conditions: draft.conditions.filter((_,i) => i !== index) })}><X/></button>
        </div>;
      })}
      {evidence.every(Boolean) && <p className="baseline" role="status">
        Baseline · {met} of {evidence.length} met. {met === evidence.length
          ? 'All conditions are already done. Check their resolutions before starting a review.'
          : 'Waiting for the remaining work.'}
      </p>}
      <details open={!!initial?.affected.length}><summary>Affected work (optional) · {draft.affected.length}/5</summary>
        <p>These issues show impact and do not change readiness.</p>
        <div className="choices">{issues.filter(i => i.key !== draft.anchor && !draft.conditions.some(c => c.key === i.key)).map(i => {
          const checked = draft.affected.includes(i.key);
          return <label key={i.id}><input type="checkbox" checked={checked} disabled={!checked && draft.affected.length === 5}
            onChange={() => patch({ affected: checked ? draft.affected.filter(k => k !== i.key) : [...draft.affected, i.key] })}/>
            {i.key} · {i.title}</label>;
        })}</div>
      </details>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button type="button" onClick={cancel}>Cancel</button>
        <button type="submit" className="primary">{initial ? 'Save changes' : 'Save decision'}</button></div>
    </fieldset>
  </form>;
}
