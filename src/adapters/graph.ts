import api from '@forge/api';
import { requestIssue } from './jira';
import { readOnlyEvidence } from './readOnly';

const query = `query Continuity_findDirectBlockers($queryKey: String!, $queryParams: CypherRequestParams) {
  customQuery(queryKey: $queryKey, queryParams: $queryParams, first: 5) {
    edges { node { columns { value { ... on CypherQueryResultNode { id } } } } }
  }
}`;

const reader = readOnlyEvidence({
  jira: requestIssue,
  graph: async (cloudId, issueId) => {
    const queryKey = process.env.CONTINUITY_TWG_BLOCKED_QUERY_KEY;
    if (!queryKey) throw Error('Teamwork Graph query is not configured.');
    return api.asUser().requestTeamworkGraph(query, {
      queryKey,
      queryParams: { id: 'ari:cloud:jira:' + cloudId + ':issue/' + issueId }
    });
  }
});

export const graphConfigured = () => Boolean(process.env.CONTINUITY_TWG_BLOCKED_QUERY_KEY);

// Resolve the source and each related issue as the invoking user. Raw Cypher is never sent at runtime.
export function blockedWork(cloudId: string | undefined, issueKey: string) {
  return cloudId ? reader.related(cloudId, issueKey) : Promise.resolve(null);
}
