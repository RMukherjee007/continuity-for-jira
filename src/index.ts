import Resolver from '@forge/resolver';
import { createHash } from 'node:crypto';
import { conflict, isActor, type Actor } from './domain/decisions';
import { workspacePorts } from './adapters/kvsWorkspace';
import { recentIssues, readIssueDetails } from './adapters/jira';
import { verifiedDecisions } from './adapters/verification';
import { blockedWork, graphConfigured } from './adapters/graph';
import { listDecisions, type LocalIssue } from './domain/decisions';

const resolver = new Resolver();
type ForgeContext = { accountId?: string; cloudId?: string };
type ObjectValue = Record<string, unknown>;

function object(value: unknown): value is ObjectValue {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function identity(context: ForgeContext) {
  if (typeof context?.accountId !== 'string' || !context.accountId.trim() ||
      typeof context?.cloudId !== 'string' || !context.cloudId.trim()) return null;
  const digest = createHash('sha256').update(context.accountId).digest('hex');
  const actor = ('forge:' + digest) as Actor;
  if (!isActor(actor)) return null;
  return { site: context.cloudId, actor };
}

function service(context: ForgeContext) {
  const viewer = identity(context);
  return viewer ? verifiedDecisions(viewer, workspacePorts) : null;
}

function safeError(error: unknown) {
  if (error instanceof Error && error.message === conflict) return conflict;
  if (error instanceof Error && /^(?:Invalid|Choose|Use |Only |A visible|Decision unavailable|Closed decisions|Finish this review|Work item unavailable|This decision is no longer|Refresh before|Recheck the decision|The anchor|The shared decision|A condition is unavailable|Add between|Select at most|A valid|Title |Reason |Condition reason|A review|This decision changed)/.test(error.message))
    return error.message.slice(0, 240);
  return 'Could not verify this request. Reload the workspace and try again.';
}

resolver.define('readWorkspace', async ({ context }) => {
  const current = service(context as ForgeContext);
  if (!current) return { error: 'Open Continuity from your signed-in Jira site.' };
  try { return await current.snapshot(); }
  catch { return { error: 'Could not open the shared workspace. Check Jira access and reload.' }; }
});

resolver.define('recentIssues', async ({ context }) => {
  if (!identity(context as ForgeContext)) return { error: 'Open Continuity from your signed-in Jira site.' };
  try { return { issues: await recentIssues() }; }
  catch { return { error: 'Could not load Jira issues. You can retry or enter an issue key.' }; }
});

resolver.define('relatedWork', async ({ payload, context }) => {
  const viewer = identity(context as ForgeContext);
  if (!viewer) return { error: 'Open Continuity from your signed-in Jira site.' };
  if (!object(payload) || typeof payload.id !== 'string' || !Number.isSafeInteger(payload.revision))
    return { error: 'Invalid related-work request.' };
  if (!graphConfigured()) return { error: 'Teamwork Graph is not configured yet.' };
  try {
    const workspace = await service(context as ForgeContext)?.snapshot();
    if (!workspace) return { error: 'Could not open the shared workspace. Reload and try again.' };
    const item = listDecisions(workspace, viewer.actor).find(row => row.id === payload.id);
    if (!item || item.revision !== payload.revision || !item.editable || item.verdict === 'Needs evidence')
      return { error: 'Refresh this decision before looking for related work.' };

    const excluded = new Set([
      item.anchor,
      ...item.affected,
      ...item.conditions.map(condition => condition?.key).filter((key): key is string => Boolean(key))
    ]);
    const suggestions: { source: string; target: LocalIssue }[] = [];
    let unavailable = false;
    for (const condition of item.conditions) {
      if (!condition || condition.done || suggestions.length >= 5) continue;
      const keys = await blockedWork(viewer.site, condition.key);
      if (!keys) { unavailable = true; continue; }
      for (const key of keys) {
        if (excluded.has(key) || suggestions.length >= 5) continue;
        const target = await readIssueDetails(key);
        if (!target) continue;
        excluded.add(target.key);
        suggestions.push({ source: condition.key, target });
      }
    }
    return { suggestions, unavailable };
  } catch {
    return { error: 'Could not verify Jira relationships. Try again later.' };
  }
});

resolver.define('executeDecision', async ({ payload, context }) => {
  const current = service(context as ForgeContext);
  const command = object(payload) && object(payload.command) ? payload.command : null;
  if (!current || !command) return { error: 'Invalid decision request.' };
  try {
    const id = command.id;
    const revision = command.revision;
    if (typeof id !== 'string' || !Number.isSafeInteger(revision) || (revision as number) < 0)
      return { error: 'Invalid decision request.' };
    switch (command.type) {
      case 'save':
        if (!object(command.draft)) return { error: 'Invalid decision.' };
        await current.save(id, revision as number, command.draft as never);
        break;
      case 'refresh':
        await current.refresh(id, revision as number);
        break;
      case 'start':
        {
          const summary = typeof command.summary === 'string' ? command.summary : '';
          const brief = typeof command.brief === 'string' ? command.brief : '';
          if (typeof command.attachKey === 'string') await current.attach(id, revision as number, command.attachKey, summary, brief);
          else await current.start(id, revision as number, summary, brief);
        }
        break;
      case 'finish':
        await current.finish(id, revision as number, command as never);
        break;
      default:
        return { error: 'This action is not available in Jira.' };
    }
    return current.currentSnapshot();
  } catch (error) {
    return { error: safeError(error) };
  }
});

export const handler = resolver.getDefinitions();
