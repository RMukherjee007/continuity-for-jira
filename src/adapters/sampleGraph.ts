import { blockedIds } from '../domain/related';

// Fictional outgoing Jira "blocks" edges, scoped to the sample issue catalog.
const edges: Record<string,string[]> = {
  '2': ['5','10','10','12'], '3':['10','11'], '4':['9'], '10':['7']
};
export function sampleGraph(source: string) {
  return blockedIds({ data:{ customQuery:{ edges:(edges[source] ?? []).map(id => ({
    node:{ columns:[{ value:{ id:'ari:cloud:jira:sample:issue/' + id } }] }
  })) } } }, 'sample', source);
}
