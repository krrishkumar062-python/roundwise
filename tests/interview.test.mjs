import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldFor,fields} from '../dist/fields.js';
import {evaluate,nextQuestion,priorities} from '../dist/coach.js';
import {newVoice} from '../dist/voice.js';

const config={role:'Python developer',jd:'',level:'Student',type:'Mixed'};
test('role, job details, and responses alter the questions',()=>{
  const q=nextQuestion(config,[]);
  const answer='During a college project I used Python to create a spam detector.';
  const fb=evaluate(config,q,answer);
  assert.ok(fb.met.includes('action')&&fb.met.includes('relevance'));
  const next=nextQuestion(config,[{q,answer,fb}]);
  assert.equal(next.kind,'Follow-up');assert.match(next.text,/spam detector/);
  assert.match(nextQuestion({...config,role:'Stained glass artisan',jd:'precision cutting'},[]).text,/precision cutting/);
  assert.match(nextQuestion({...config,type:'Technical'},[]).text,/Python list/);
  assert.match(fieldFor('civil engineer').scenario,/specification/);
  assert.match(fieldFor('dentist').scenario,/handover/);
  assert.notEqual(fieldFor('AI/ML engineer').scenario,fieldFor('marketing').scenario);
});
test('eight clear prompts per path, including skips and an unfamiliar role',()=>{
  for(const role of [...fields.map(row=>row[0].split('|')[0]),'Museum curator']){
    for(const type of ['Mixed','Technical','Behavioral']){
      const c={...config,role,type},rows=[];
      for(let i=0;i<8;i++){
        const q=nextQuestion(c,rows),answer=i%2?'I think so':'';
        assert.ok(q.text.length>15&&q.needs.length);
        assert.ok(!rows.some(r=>r.q.text===q.text),role+' '+type+' '+q.text);
        rows.push({q,answer,fb:evaluate(c,q,answer)});
      }
      assert.ok(priorities(rows).length);
    }
  }
});
test('missing evidence and a non-answer are distinct',()=>{
  const q={text:'What would you check?',kind:'Scenario',needs:['action','reason','outcome']};
  assert.deepEqual(evaluate(config,q,'I do not know').missing,['attempt']);
  const s='I used a dictionary because order matters. I verified the results using test cases.';
  assert.equal(evaluate(config,q,s).missing.length,0);
});
function kit(){
  let now=0,sent=0,said='',rec,msg='',text='',state='',id=0,job=new Map();
  function later(fn,ms,period=0){job.set(++id,{fn,at:now+ms,period});return id}
  const clock={Date:{now:()=>now},setTimeout:later,setInterval:(fn,ms)=>later(fn,ms,ms),clearTimeout:k=>job.delete(k),clearInterval:k=>job.delete(k)};
  const run=ms=>{for(const end=now+ms;now<end;){now+=100;for(const [key,j] of job)if(j.at<=now){if(j.period)j.at+=j.period;else job.delete(key);j.fn()}}};
  class R{start(){rec=this;this.onstart()}abort(){this.onend()}}
  const synth={getVoices:()=>[],speak:u=>{said=u},cancel:()=>{}};
  const v=newVoice({tick:()=>{},issue:x=>msg=x,state:x=>state=x,update:x=>text=x,send:()=>sent++},{clock,synth,utter:class{constructor(text){this.text=text}},recognition:R});
  return {v,run,result:s=>rec.onresult({results:[[{transcript:s}]]}),read:()=>({sent,said,rec,msg,text,state})}
}
test('speech finishes before mic, new words reset silence, stale events ignored',()=>{
  const {v,run,result,read}=kit();
  v.speak('Tell me more',{},()=>v.listen('',{auto:true,delay:5}));
  assert.equal(read().state,'speaking');assert.equal(read().rec,undefined);
  read().said.onend();assert.equal(read().state,'listening');
  result('I worked');run(4400);result('I worked in sales');run(4900);assert.equal(read().sent,0);
  run(200);assert.equal(read().sent,1);result('old');run(6000);assert.equal(read().sent,1);assert.equal(read().text,'I worked in sales');
});
test('manual mode, pause and microphone denial do not send partial replies',()=>{
  const {v,run,result,read}=kit();
  v.listen('I built',{auto:false});result('a model');run(15000);
  assert.equal(read().sent,0);assert.equal(read().text,'I built a model');v.stop();
  v.listen('',{auto:true});result('another');v.stop();run(6000);assert.equal(read().sent,0);
  v.listen('',{auto:true});read().rec.onerror({error:'not-allowed'});assert.match(read().msg,/blocked/);assert.equal(read().state,'paused');
});
