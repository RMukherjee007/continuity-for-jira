// Reproduce the demonstration with real sample transactions and static React views.
// No browser data or machine-specific details are read into the replay.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../static/app/src/App';
import { sampleWorkspace } from '../src/adapters/local';
import { apply } from '../src/services/decisions';
import { inboxStatus, listDecisions } from '../src/domain/decisions';
import { reviewDraft } from '../src/domain/review';
const { pack, hash } = require('./offline.cjs');

const time = (minute:number) => new Date(Date.UTC(2026,11,17,10,minute));
let state = sampleWorkspace();
const frames: string[] = [];
const screens: {caption:string;status:string;met:number;conditions:{key:string;why:string;done:boolean}[];events:string[]}[]=[];
mkdirSync('release/screens',{recursive:true});
function record(caption:string, expected:string) {
  const view = renderToStaticMarkup(<App initialSample={state}/>);
  assert.ok(view.includes(expected), 'Missing scene content: '+expected);
  const item = listDecisions(state,'Maya')[0];
  screens.push({caption,status:inboxStatus(item),met:item.met,
    conditions:item.conditions.map(c=>({key:c!.key,why:c!.why,done:c!.done})),
    events:item.history.map(h=>h.review?.outcome?.choice ?? h.changes[0] ?? h.kind).reverse()});
  writeFileSync('release/screens/0'+screens.length+'.html',pack('void 0',
    readFileSync('static/app/src/style.css','utf8'),'<div inert>'+view+'</div>','Offline sample '+screens.length));
  frames.push('<div class="scene" '+(frames.length?'hidden':'')+'><div class="caption">'+caption+'</div><div inert>'+view+'</div></div>');
}
record('Maya delayed the European launch. Two conditions are met, but legal review is still open.', '2 of 3 met');
state = apply(state,'Maya',{type:'toggle',id:'launch',revision:3,issueId:'4',expectedDone:false},time(0));
record('LEGAL-42 closes. The decision is ready for Maya to review. She still decides whether to launch.', 'Start decision review');
state = apply(state,'Maya',{type:'start',id:'launch',revision:4,...reviewDraft(listDecisions(state,'Maya')[0])},time(2));
record('Maya opens REVIEW-1. Its brief records the three conditions as they stood at the start of the review.', 'Open review');
state = apply(state,'Maya',{type:'toggle',id:'launch',revision:5,issueId:'3',expectedDone:true},time(6));
record('PAY-103 reopens. Continuity flags the change and keeps the original review linked.', 'Evidence changed during review');
state = apply(state,'Maya',{type:'finish',id:'launch',revision:6,choice:'Keep',
  evidence:state.decisions[0].history.at(-1)!.states,conditionKey:'QA-33',
  rationale:'Payments reopened. Verify reconnect behavior before we revisit the launch.'},time(9));
record('Maya keeps the delay and adds a QA check. Activity preserves the reason and the earlier evidence.', 'Payments reopened.');

writeFileSync('release/screens/story.json',JSON.stringify(screens,null,2));
const css = readFileSync('static/app/src/style.css','utf8') + `
.player {display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:10px 20px; background:#092957; color:white}
.player strong {margin-right:auto}
.player button {color:white; background:#ffffff1c; border:1px solid #ffffff4a}
.player button:hover {background:#ffffff38}
.scene .caption {background:#e9f2ff; color:#09326c; padding:12px 20px; font-size:16px; font-weight:550}
.scene .bar {position:static}
.scene .shell {min-height:calc(100vh - 152px)}
@media print { .player {display:none} .scene[hidden] {display:block} .scene {break-after:page} }`;
const js = `
const frames = [...document.querySelectorAll('.scene')];
const [prev, play, next] = document.querySelectorAll('.player button');
const counter = document.querySelector('output');
let i=0, timer;
function show(index) {
  i=index;
  frames.forEach((frame,n)=>frame.hidden=n!==i);
  counter.textContent=(i+1)+' / '+frames.length;
  prev.disabled=i===0;
  next.disabled=i===frames.length-1;
  if (next.disabled) stop();
  scrollTo(0,0);
}
function stop() {
  clearInterval(timer);
  timer=undefined;
  play.textContent=i===frames.length-1?'Replay':'Play';
}
function start() {
  if(i===frames.length-1) show(0);
  play.textContent='Pause';
  timer=setInterval(()=>show(i+1),8000);
}
prev.onclick=()=>{show(i-1);stop()};
next.onclick=()=>{show(i+1);stop()};
play.onclick=()=>timer?stop():start();
show(0);
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) start();
`;
const controls = '<div class="player"><strong>Continuity · Offline walkthrough</strong><output></output><button>Previous</button><button>Play</button><button>Next</button></div>';
const html = pack(js,css,controls+frames.join(''),'Sample walkthrough');
writeFileSync('release/Walkthrough.html',html);
writeFileSync('release/Walkthrough.sha256',hash(html)+'  Walkthrough.html\n');
console.log('Verified '+frames.length+' sample views for offline playback.');
