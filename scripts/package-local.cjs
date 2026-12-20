// Deliberately include only finished offline artifacts. Do not archive the source tree.
const {readFileSync,writeFileSync,mkdtempSync,copyFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join,dirname,resolve} = require('node:path');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const {hash}=require('./offline.cjs');
require('./project-guard.cjs').checkLocal();
const read=file=>readFileSync(file,'utf8');
const files=['release/Continuity.html','release/Walkthrough.html','release/SHA256SUMS','release/Walkthrough.sha256',
 'release/media/Continuity.mp4','release/media/Continuity.srt','release/media/continuity-icon.svg',
 'release/media/continuity-icon.png','release/media/preview.png','security-audit-artifacts/offline-review.md',
 ...['offline-release','marketplace','demo-script','judge-guide','devpost-draft'].map(f=>'docs/'+f+'.md')];
const scenes=JSON.parse(read('release/screens/story.json'));
assert.equal(scenes.length,5);
const subtitles=read('release/media/Continuity.srt');
for(const [index,scene] of scenes.entries()){
  const n=String(index+1).padStart(2,'0');
  const html='release/screens/'+n+'.html';
  const picture='release/media/scene-'+n+'.png';
  const png=readFileSync(picture);
  assert.equal(png.readUInt32BE(16),1600);
  assert.equal(png.readUInt32BE(20),900);
  assert.ok(read(html).includes(scene.status));
  assert.ok(subtitles.includes(scene.caption));
  assert.ok(read('release/Walkthrough.html').includes(scene.caption));
  files.push(html,picture);
}
const mp4=readFileSync('release/media/Continuity.mp4');
assert.ok(mp4.includes('vide')&&mp4.includes('soun')&&mp4.includes('ftyp'));
assert.ok(read('docs/offline-release.md').includes(hash(read('release/Continuity.html')).slice(0,12)));
for(const file of files){
  const data=readFileSync(file);
  assert.ok(data.length>0,file);
  assert.doesNotMatch(data.toString('latin1'),/\/Users\/|ari:cloud:ecosystem|\.atlassian\.net|-----BEGIN [A-Z ]*PRIVATE KEY-----|FORGE_API_TOKEN/i,file);
  if(file.endsWith('.md'))for(const [,target] of read(file).matchAll(/\]\(([^)]+)\)/g)){
    assert.ok(files.some(f=>resolve(f)===resolve(dirname(file),target)),file+' -> '+target);
  }
  if(file.endsWith('.html')){
    const page=read(file);
    assert.ok(page.includes("connect-src 'none'"));
    // The React bundle contains an inert script-tag string. Inspect the surrounding markup separately.
    const script=/<script type="module">([\s\S]*?)<\/script>/i;
    assert.ok(script.test(page),file);
    assert.doesNotMatch(page.replace(script,''),/<\/?script\b/i);
    for(const code of [page.match(script)[1],page.match(/<style>([\s\S]+)<\/style>/)[1]])
      assert.ok(page.includes('sha256-'+hash(code,'base64')),file);
  }
}
const list=files.map(f=>hash(readFileSync(f))+'  '+f).join('\n')+'\n';
writeFileSync('release/OFFLINE-SHA256SUMS',list);
files.push('release/OFFLINE-SHA256SUMS');
const archive=join(mkdtempSync(join(tmpdir(),'continuity-pack-')),'Continuity-offline.zip');
execFileSync('zip',['-q','-X',archive,...files]);
execFileSync('unzip',['-tq',archive]);
assert.deepEqual(execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n').sort(),files.sort());
copyFileSync(archive,'release/Continuity-offline.zip');
console.log('Checked offline files, links, integrity hashes, captions and ZIP contents ('+files.length+' entries).');
