// Local structural guard for the reviewed Jira-only Forge implementation.
// It never calls Forge, reads account state, or claims to cap provider billing.
const { readFileSync, readdirSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const manifestAllowed = [
  'app:', '  id: ari:cloud:ecosystem::app/9b5bb4fe-21ed-4585-858d-c06c2bee60db',
  '  runtime:', '    name: nodejs24.x', '  storage:', '    entities:',
  '      - name: continuity_workspace', '        attributes:',
  '          siteId:', '            type: string', '          version:', '            type: integer',
  '          records:', '            type: any', 'modules:', '  jira:globalPage:',
  '    - key: continuity-home', '      title: Continuity · Decision history',
  '      resource: ui', '      resolver:', '        function: resolver', '      layout: blank',
  '  function:', '    - key: resolver', '      handler: index.handler', 'resources:',
  '  - key: ui', '    path: static/app/dist', 'permissions:', '  scopes:',
  '    - read:jira-work', '    - read:graph:issue:jira', '    - storage:app'
];

function checkManifest(source) {
  if (source.trim().split(/\r?\n/).some(line => line.trim() && !manifestAllowed.includes(line)))
    throw Error('Manifest contains an unreviewed Forge module, scope, storage entity, resource, or setting.');
  const required = ['app:', 'modules:', '  jira:globalPage:', '  function:', 'resources:', 'permissions:',
    '        function: resolver', '    - read:jira-work', '    - read:graph:issue:jira', '    - storage:app'];
  if (required.some(line => !source.split(/\r?\n/).includes(line)))
    throw Error('The reviewed Jira resolver manifest is incomplete.');
}

function checkScripts(source) {
  const scripts = JSON.parse(source).scripts ?? {};
  if (scripts.forge !== 'node scripts/project-guard.cjs cli' || Object.entries(scripts)
      .some(([name, command]) => name !== 'forge' && /(?:^|\s|&&|;)\s*forge\s+(?:deploy|install|register|uninstall|environment|settings|tunnel|invoke)\b/i.test(command)))
    throw Error('Forge lifecycle commands must use the reviewed release helper.');
}

function checkSource(file, source) {
  const never = /@forge\/(?:llm|sql|containers)|\brequestLLM\b|\bfetch\s*\(|\b(?:XMLHttpRequest|WebSocket|EventSource)\b|\bsendBeacon\s*\(|https?:\/\//i;
  if (never.test(source)) throw Error('Unreviewed external or separately metered path in ' + file);
  if (file.startsWith('static/app/src/')) {
    const bridgeOkay = file === 'static/app/src/forge-main.tsx';
    if (!bridgeOkay && /@forge\/bridge|\binvoke\s*\(/.test(source))
      throw Error('Forge bridge calls are allowed only in the signed-in live entrypoint.');
    if (bridgeOkay && !source.includes("from '@forge/bridge'"))
      throw Error('The live entrypoint must use the Forge bridge.');
  }
  if (file === 'src/index.ts' && /console\.(?:log|info|warn|error)\s*\([^)]*(?:payload|context|response)/i.test(source))
    throw Error('Resolver logging must not expose request context or product data.');
  if (file === 'src/adapters/graph.ts' && (!source.includes('customQuery') || !source.includes('process.env.CONTINUITY_TWG_BLOCKED_QUERY_KEY') || /\bcypherQuery\b/.test(source)))
    throw Error('Teamwork Graph must use the configured persisted query, not raw Cypher.');
}

function checkDemoGate(source) {
  if (!source.includes('isLocalDemoOrigin(window.location.protocol, window.location.hostname)') ||
      !source.includes('render(localDemo ? <App/> : locked)'))
    throw Error('The offline demo must remain locked to local origins.');
}

function checkLocal() {
  if (!/^offline=true$/m.test(read('.npmrc'))) throw Error('Project npm offline mode must stay enabled.');
  checkManifest(read('manifest.yml'));
  checkDemoGate(read('static/app/src/main.tsx'));
  checkScripts(read('package.json'));
  for (const folder of ['src', 'static/app/src']) {
    for (const name of readdirSync(resolve(root, folder), { recursive: true })) {
      const file = folder + '/' + name;
      if (/\.[cm]?[jt]sx?$|\.css$/.test(name)) checkSource(file, read(file));
    }
  }
}

if (require.main === module) {
  const mode = process.argv[2];
  const inspect = () => {
    try {
      if (mode === 'cli') throw Error('Direct Forge CLI commands are disabled; use the reviewed Forge release helper.');
      checkLocal();
      console.log('Reviewed Forge surfaces and offline-demo boundary passed. This is not a billing cap.');
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  };
  inspect();
  if (mode === 'watch') setInterval(inspect, 60000);
}

module.exports = { checkLocal, checkDemoGate, checkManifest, checkScripts, checkSource };
