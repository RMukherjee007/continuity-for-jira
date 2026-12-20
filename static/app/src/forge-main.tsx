import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke, view } from '@forge/bridge';
import type { Actor, LocalIssue, Workspace } from '../../../src/domain/decisions';
import type { Repository } from '../../../src/adapters/local';
import type { Command } from '../../../src/services/decisions';
import { App } from './App';
import './style.css';

type BridgeValue = Record<string, unknown>;

async function call<T>(name: string, payload: Record<string, unknown> = {}): Promise<T> {
  const raw = await invoke<Record<string, unknown>, T | BridgeValue>(name, payload) as unknown;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('The Jira app returned an invalid response.');
  if ('error' in raw && typeof raw.error === 'string') throw Error(raw.error);
  return raw as T;
}

const repository: Repository = {
  async read() {
    const workspace = await call<Workspace>('readWorkspace');
    if (workspace.schema !== 1 || !Array.isArray(workspace.issues) || !Array.isArray(workspace.decisions))
      throw Error('The Continuity workspace has an unsupported format.');
    return workspace;
  },
  async execute(_actor: Actor, command: Command) {
    const workspace = await call<Workspace>('executeDecision', { command });
    if (workspace.schema !== 1 || !Array.isArray(workspace.issues) || !Array.isArray(workspace.decisions))
      throw Error('The Jira app returned an invalid workspace. Reload and try again.');
    return workspace;
  }
};

async function actorKey(accountId: string): Promise<Actor> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(accountId));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return ('forge:' + hex) as Actor;
}

function Loading() {
  return <main className="localOnly" role="status"><h1>Opening Continuity</h1><p>Checking your signed-in Jira context…</p></main>;
}

function Locked({ message }: { message: string }) {
  return <main className="localOnly" role="alert"><h1>Continuity can’t open here</h1><p>{message}</p></main>;
}

function ForgeApp() {
  const [state, setState] = useState<{ actor: Actor; siteUrl: string } | { error: string }>();
  useEffect(() => {
    let active = true;
    void view.getContext().then(async context => {
      const url = new URL(context.siteUrl);
      if (context.moduleKey !== 'continuity-home' || !context.accountId || !context.cloudId ||
          url.protocol !== 'https:' || !url.hostname.endsWith('.atlassian.net') || url.username || url.password) {
        throw Error('Open Continuity from its Jira page in an authenticated Atlassian site.');
      }
      const actor = await actorKey(context.accountId);
      if (active) setState({ actor, siteUrl: url.origin });
    }).catch(() => {
      if (active) setState({ error: 'The signed-in Jira context is unavailable. Open the app from your Jira site and try again.' });
    });
    return () => { active = false; };
  }, []);

  if (!state) return <Loading/>;
  if ('error' in state) return <Locked message={state.error}/>;
  return <App initialMode="local" live repositoryOverride={repository} actorOverride={state.actor}
    siteUrl={state.siteUrl} loadIssues={async () => {
      const result = await call<{ issues: LocalIssue[] }>('recentIssues');
      return Array.isArray(result.issues) ? result.issues : [];
    }} loadRelated={async item => {
      const result = await call<{ suggestions: { source: string; target: LocalIssue }[]; unavailable: boolean }>(
        'relatedWork', { id: item.id, revision: item.revision });
      if (!Array.isArray(result.suggestions) || typeof result.unavailable !== 'boolean')
        throw Error('Jira relationships returned an invalid response.');
      return result;
    }}/>
}

createRoot(document.getElementById('root')!).render(<ForgeApp/>);
