import { createRoot } from 'react-dom/client';
import { App } from './App';
import { isLocalDemoOrigin } from './environment';
import './style.css';

const localDemo = isLocalDemoOrigin(window.location.protocol, window.location.hostname);
const locked = <main className="localOnly" role="alert">
  <h1>Continuity is a local demo</h1>
  <p>This build is available only from a local preview or an offline file.</p>
  <p>It has no authenticated identity or production data protection. Do not use it for Jira work or sensitive information.</p>
</main>;

createRoot(document.getElementById('root')!).render(localDemo ? <App/> : locked);
