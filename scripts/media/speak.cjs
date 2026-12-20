// Generate local audio files with the macOS voice synthesizer. No app data or network I/O.
const {execFileSync} = require('node:child_process');
const {statSync, mkdirSync} = require('node:fs');
const story=require('../../release/screens/story.json');
mkdirSync('release/media/audio',{recursive:true});
for (const [index,scene] of story.entries()) {
  const name='release/media/audio/'+index+'.aiff';
  const line=scene.caption.replace('LEGAL-42','Legal forty-two').replace('PAY-103','Pay one oh three').replace('REVIEW-1','review one').replace('QA','quality assurance');
  execFileSync('/usr/bin/say',['-v','Samantha','-r','160','-o',name,line]);
  if(statSync(name).size<10000) throw Error('No local audio produced.');
  console.log('Voice take',index+1);
}
