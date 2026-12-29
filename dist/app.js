import {mountOrb} from './orb.js';
import {icon as I} from './icons.js';
import {newVoice,getSpeaker,getRecognizer} from './voice.js';
import {nextQuestion,evaluate,advice,priorities,hint,words} from './coach.js';
import * as ai from './ai.js';

const $=s=>document.getElementById(s);
const el=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const short=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
const storage={
  read(key,d){try{return JSON.parse(localStorage.getItem('roundwise.'+key))??d}catch{return d}},
  write(key,value){try{localStorage.setItem('roundwise.'+key,JSON.stringify(value));return true}catch{return false}}
};
let history=storage.read('sessions',[]);
let prefs={voice:'',locale:'en-IN',rate:1,auto:true,delay:5,memory:true,enhance:true,...storage.read('settings',{})};
let config={role:'',jd:'',level:'Student',type:'Mixed',count:5,voice:true};
let screen='setup',session=null,question=null,phase='ready',unmount,toastTimer,countTimer,active,modelState='unavailable',audioOn=true,afterDialog=null,preparing;
const voice=newVoice({state:setState,update:val=>{
  if(!$('answer'))return;$('answer').value=val;$('answer').scrollTop=$('answer').scrollHeight;countAnswer();
},send:()=>sendVoice(),issue:message=>{
  if($('voiceIssue')){$('voiceIssue').textContent=message;$('voiceIssue').hidden=false}else toast(message);
},tick:s=>{
  if($('timerNote'))$('timerNote').textContent=s===null?'':'Sending in '+s+'s · pause to edit';
}});
ai.availability().then(x=>modelState=x);
const button=(action,text,cls='secondary',icon='',extra='')=>`<button type="button" data-do="${action}" class="${cls}" ${extra}>${icon?I(icon,18):''}${text}</button>`;
const iconBtn=(action,icon,label,cls='iconbtn')=>button(action,'',cls,icon,`aria-label="${label}" title="${label}"`);
const options=(items,val)=>items.map(it=>{const [v,name]=Array.isArray(it)?it:[it,it];return `<option value="${esc(v)}" ${String(val)===String(v)?'selected':''}>${esc(name)}</option>`}).join('');
function select(id,label,items,val,icon=''){
  return `<label class="field"><span>${label}</span><span class="select ${icon?'withicon':''}">${icon?I(icon,19):''}<select id="${id}">${options(items,val)}</select>${I('down',16)}</span></label>`;
}
function toggle(id,title,sub,value,icon=''){
  return `<label class="switchrow">${icon?`<span class="iconbox">${I(icon,21)}</span>`:''}<span class="switchtext"><b>${title}</b><small>${sub}</small></span><input id="${id}" type="checkbox" role="switch" ${value?'checked':''}><span class="switch" aria-hidden="true"></span></label>`
}
function toast(msg){
  $('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),5300);
}
function top(){
  const live=screen==='live',hist=['history','report'].includes(screen);
  $('header').innerHTML=`<div class="bar"><button class="brand" data-do="home"><img src="logo.svg" width="36" height="36" alt="">Roundwise</button>
    <nav aria-label="Main">${button('home','Practice','tab'+(!hist?' selected':''),'wave',!hist?'aria-current="page"':'')}${button('history','History','tab'+(hist?' selected':''),'history',hist?'aria-current="page"':'')}</nav>
    <div class="rightbar">${live?button('end','End interview','end'):button('help','<span>How it works</span>','help','help','aria-label="How it works"')}<span class="divider"></span>${iconBtn('settings','settings','Settings')}</div></div>`;
}
function layout(s){
  $('toast').classList.remove('visible');
  active?.abort();active=null;clearInterval(countTimer);unmount?.();unmount=null;voice.stop();
  screen=s;phase='ready';audioOn=true;question=null;top();window.scrollTo(0,0);
  $('main').className=['setup','live'].includes(s)?'studio '+s:'page '+s;
}
function panel(live=false){
  return `<section class="actor" aria-label="AI interviewer">
    <div class="actorhead"><span class="status" id="status" role="status"></span>${live?iconBtn('sound','sound','Mute interviewer','roundglass'):iconBtn('voiceSettings','settings','Voice settings','roundglass')}</div>
    <div class="visual"><canvas id="orb" aria-hidden="true"></canvas></div>
    <div class="actorfoot"><h2>Mira</h2><p>AI Interviewer</p>
    ${live?'<div id="duration" class="duration">00:00</div>':button('preview','Preview voice','glass','sound','id="preview"')}</div>
  </section>`;
}
function setState(value){
  phase=value;
  const labels={ready:'Ready',speaking:'Speaking',listening:'Listening',connecting:'Starting mic',thinking:'Thinking',paused:'Your turn',typing:'Your turn'};
  if($('status')){
    $('status').innerHTML='<i></i>'+labels[value];$('status').dataset.state=value;$('orb').dataset.state=value;
  }
  if($('preview'))$('preview').innerHTML=value==='speaking'?I('stop',16)+'Stop preview':I('sound',18)+'Preview voice';
  if(screen!=='live'||!$('answer'))return;
  const recording=['listening','connecting'].includes(value);
  $('mic').innerHTML=recording?I('pause',16)+'Pause mic':I('mic',17)+(value==='speaking'?'Answer now':'Resume mic');
  $('mic').classList.toggle('recording',recording);
  $('mic').hidden=!getRecognizer()||!session.voice;
  $('answer').readOnly=recording;
  $('answer').placeholder=value==='listening'?'Speak now. Your words will appear here…':value==='speaking'?'Listen to the question or start typing…':value==='connecting'?'Allow microphone access when prompted…':'Type your answer here…';
  $('listenLabel').textContent=value==='listening'?(prefs.auto?'Auto-send after '+prefs.delay+'s of silence':'Pause to edit, or submit when ready.'):value==='speaking'?'Mira is speaking…':value==='connecting'?'Waiting for microphone…':'';
  $('replay').innerHTML=I(value==='speaking'?'stop':'sound',16)+(value==='speaking'?'Stop audio':'Replay');
  countAnswer();
}
function mount(){
  unmount=mountOrb($('orb'));setState('ready');
}
function setup(){
  layout('setup');session=null;if(![3,5,8].includes(config.count))config.count=5;
  $('main').innerHTML=panel()+`<form id="setup" class="setupform">
    <div class="intro"><h1>Set up your interview</h1><p>Choose a role and practise a live interview with Mira.</p></div>
    <div class="job block"><div class="labelrow"><label for="role">Role or field</label>${button('jd',config.jd?'Hide job description':'Add job description','link',config.jd?'x':'plus','id="addJD" aria-expanded="'+!!config.jd+'"')}</div>
    <div class="inputwrap">${I('brief',20)}<input type="text" maxlength="96" id="role" placeholder="e.g. Python developer, Graphic design" autocomplete="off" required value="${esc(config.role)}"></div>
    <div class="examples">${['AI/ML Engineer','Data Analyst','Marketing'].map(s=>button('fill',s,'chip')).join('')}</div>
    <div id="jobextra" ${config.jd?'':'hidden'}><label for="jd">Job description or key skills</label><textarea id="jd" maxlength="1200" rows="3" placeholder="Paste key duties or skills, one per line.">${esc(config.jd)}</textarea></div>
    </div>
    <div class="two block">
    ${select('level','Experience level',[['Student','Student / Fresher'],['Early','1–3 years'],['Mid','3–5 years'],['Senior','5+ years']],config.level,'level')}
    ${select('count','Interview length',[3,5,8].map(n=>[n,n+' questions']),config.count,'question')}</div>
    <fieldset class="block"><legend>Interview type</legend><div class="segments">${['Mixed','Technical','Behavioral'].map((x,i)=>`<label><input type="radio" name="type" value="${x}" ${config.type===x?'checked':''}><span>${I(['grid','code','users'][i],18)}${x}</span></label>`).join('')}</div></fieldset>
    <div class="block voiceblock">${toggle('voice','Voice interview','Speak your answers and hear Mira respond.',config.voice,'mic')}</div>
    <button type="submit" class="primary start" id="start">${I(config.voice?'mic':'keyboard',20)}Start interview</button>
    <p class="fineprint" id="privacy">${I('lock',15)}<span></span></p>
    </form>`;
  mount();
  function remember(){
    const form=$('setup');
    config={role:$('role').value.trim().replace(/\s+/g,' '),jd:$('jobextra').hidden?'':$('jd').value.trim(),level:$('level').value,type:form.elements.type.value,count:Number($('count').value),voice:$('voice').checked};
    $('role').setCustomValidity('');
    $('start').innerHTML=I(config.voice?'mic':'keyboard',19)+'Start interview';
    el('#privacy span').textContent=config.voice?'Your browser may process speech online. No audio is saved by Roundwise.':'Your answers are processed in this browser.';
    el('.voiceblock small').textContent=config.voice?'Speak your answers and hear Mira respond.':'Read questions and type your answers.';
  }
  $('setup').oninput=remember;$('setup').onchange=remember;remember();
  $('setup').onsubmit=e=>{e.preventDefault();remember();if(!config.role){$('role').setCustomValidity('Enter a role or field.');$('role').reportValidity();return}start()};
}
function showModal(title,body,onclose){
  if(screen==='report'&&phase==='speaking')readReport();
  if(screen==='live'&&phase!=='thinking'){voice.stop();setState('paused')}
  if(screen==='setup'){voice.stop();setState('ready')}
  afterDialog=onclose;
  $('dialog').innerHTML='<div class="modalbody"><div class="modalhead"><h2 id="dialogTitle">'+title+'</h2>'+iconBtn('close','x','Close')+'</div>'+body+'</div>';
  if(!$('dialog').open)$('dialog').showModal();
}
function closeModal(){
  $('dialog').close();const cb=afterDialog;afterDialog=null;cb?.();
}
$('dialog').oncancel=e=>{e.preventDefault();closeModal()};
$('dialog').onclick=e=>{if(e.target===$('dialog'))closeModal()};
function preview(){
  if(phase==='speaking'){voice.stop();setState('ready');return}
  voice.speak('Hi, I’m Mira, your interview coach. I’ll ask one question at a time. Take a moment to think, then answer in your own words.',prefs,()=>setState('ready'));
}
function help(){
  showModal('How it works',`<div class="steps">
    <h3>Choose any role or field</h3><p>Use a specific title. Add duties or skills for a more tailored interview. Mixed combines role questions and personal stories. Technical focuses on the work itself.</p>
    <h3>Talk with Mira</h3><p>Allow the microphone when prompted. Wait for “Listening”, then speak in English. After ${prefs.delay} seconds of silence, hands-free mode sends your answer. Pause the mic to edit first. In hands-free mode, you can say “Repeat the question” or “Skip this question” as your entire response. You can turn off automatic sending in Settings.</p>
    <h3>Review your answers</h3><p>Get a practice plan, suggestions for each answer and another attempt at the questions you found difficult. Skips are marked separately.</p>
    <h3>How feedback works</h3><p>A small classifier and field-specific prompts look for examples, actions, decisions and results. Unlisted fields rely more on your description and answers. Supported browsers can also use an on-device language model. Feedback can miss details and does not certify technical accuracy.</p>
    <h3>Privacy</h3><p>A speech service provided by your browser may process audio online. Roundwise does not store audio. Text history stays in this browser when enabled. Avoid sharing confidential information.</p></div>
    ${button('close','Got it','primary wide')}`);
}
function settings(){
  const vs=getSpeaker()?.getVoices().filter(v=>/^en\b/i.test(v.lang))||[];
  const modelReady=modelState==='available';
  showModal('Interview settings',`<form id="prefs">
    ${select('speaker','Interviewer voice',[['','Automatic (English)'],...vs.map(v=>[v.voiceURI,v.name+' · '+v.lang])],prefs.voice)}
    <div class="two">${select('accent','Speech recognition',[['en-IN','English (India)'],['en-US','English (US)'],['en-GB','English (UK)'],['en-AU','English (AU)']],prefs.locale)}${select('speed','Voice speed',[['0.85','Slower'],['1','Normal'],['1.15','Faster']],prefs.rate)}</div>
    ${toggle('auto','Auto-send answers','Send after a pause in your speech.',prefs.auto)}
    <div id="delayBox" ${prefs.auto?'':'hidden'}>${select('delay','Pause before sending',[3,5,8,12].map(n=>[n,n+' seconds']),prefs.delay)}</div>
    ${toggle('memory','Save interview history','Keep up to 15 completed interviews in this browser.',prefs.memory)}
    <div id="modelOptions">${modelReady?toggle('enhance','On-device language model','Adapt questions and coaching with your browser’s model on new interviews.',prefs.enhance):'<b>Interview engine</b><small>Local interview coach active. '+(modelState==='unavailable'?'Extra on-device language coaching is unavailable in this browser.':'Your browser can download an additional language model. This can take several GB.')+'</small>'+(modelState==='unavailable'?'':button('prepare','Enable additional coaching','secondary','download','id="prepare"'))}</div>
    <button type="submit" class="primary wide">Save settings</button></form>`,()=>{preparing?.abort();preparing=null});
  $('auto').onchange=()=>$('delayBox').hidden=!$('auto').checked;
  $('prefs').onsubmit=e=>{
    e.preventDefault();prefs={voice:$('speaker').value,locale:$('accent').value,rate:Number($('speed').value),auto:$('auto').checked,delay:Number($('delay').value),memory:$('memory').checked,enhance:$('enhance')?.checked??true};
    const ok=storage.write('settings',prefs);closeModal();toast(ok?'Settings saved.':'Settings updated for this visit.');
  }
}
async function enableModel(){
  const b=$('prepare');b.disabled=true;b.textContent='Preparing…';preparing=new AbortController();
  try{await ai.prepare(n=>b.textContent='Downloading · '+n+'%',preparing.signal);modelState='available';if(b.isConnected)$('modelOptions').innerHTML=toggle('enhance','On-device language model','Use on new interviews.',true)}
  catch{if(b.isConnected){b.disabled=false;b.textContent='Try download again';toast('Could not prepare the model. Local coaching is ready.')}}
}

function start(drills=null){
  layout('live');active=new AbortController();
  if(drills)config={...config,count:drills.length};
  session={id:Date.now(),settings:{...config},rows:[],voice:config.voice,drills,gen:prefs.enhance&&modelState==='available',ended:false};
  audioOn=config.voice;
  $('main').innerHTML=panel(true)+'<section class="conversation" id="convo"></section>';
  mount();paintSound();
  const clock=()=>{if($('duration'))$('duration').textContent=duration(Date.now()-session.id)};
  clock();countTimer=setInterval(clock,1000);
  ask();
}
function duration(ms){
  const s=Math.floor(ms/1000);
  return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function progress(i){
  return `<div class="livehead"><b>${esc(config.role)}</b><span>Question ${i+1} of ${config.count}</span></div>
    <div class="progress">${Array.from({length:config.count},(_,j)=>'<i class="'+(j<i?'done':j===i?'now':'')+'"></i>').join('')}</div>`;
}
function paintSound(){
  const b=el('[data-do="sound"]');if(!b)return;
  b.innerHTML=I(audioOn?'sound':'mute',20);
  b.setAttribute('aria-label',b.title=audioOn?'Mute interviewer':'Unmute interviewer');
}
function mute(){
  audioOn=!audioOn;paintSound();
  if(!audioOn&&phase==='speaking'){voice.stop();listen()}
  else if(audioOn&&question&&phase!=='listening')readOut();
  else toast(audioOn?'Questions will be read aloud.':'Interviewer muted.');
}
async function ask(){
  const signal=active.signal;
  const i=session.rows.length;
  let q=session.drills?.[i]||nextQuestion(config,session.rows);
  if(!session.drills&&session.gen){
    $('convo').innerHTML=progress(i)+'<div class="waiting" role="status">Mira is preparing your question…</div>'+button('instant','Use instant question','secondary');
    setState('thinking');
    const request=active;
    el('[data-do="instant"]').onclick=()=>{request.abort();active=new AbortController();session.gen=false;displayQuestion(q)};
    try{q=await ai.refine(config,session.rows,q,signal)}catch{if(!signal.aborted)session.gen=false}
    if(signal.aborted)return;
  }
  displayQuestion(q);
}
function displayQuestion(q){
  question=q;
  const i=session.rows.length;
  $('convo').innerHTML=progress(i)+`
    <div class="qmeta"><span>${esc(q.kind)}</span>${button('replay','Replay','link','sound','id="replay"')}</div>
    <h1 id="question" tabindex="-1" aria-live="polite">${esc(q.text)}</h1>
    <div class="labelrow"><label for="answer">Your answer</label>${button('hint','Hint','link','bulb','id="getHint" aria-expanded="false"')}</div>
    <p class="hint" id="hint" hidden>${esc(hint(q))}</p>
    <div class="response"><textarea id="answer" aria-describedby="listenLabel" rows="5" maxlength="5000" placeholder="Type your answer here…"></textarea>
    <div class="responsebar">${button('mic','Resume mic','mic','mic','id="mic"')}<span id="words">0 words</span></div></div>
    <div class="listenInfo"><span id="timerNote"></span><span id="listenLabel"></span></div>
    <p class="notice" id="voiceIssue" role="status" hidden></p>
    <div class="actions">${button('skip','Skip','secondary')}${button('submit',i===config.count-1?'Finish interview':'Submit answer','primary','check','id="submit" disabled')}</div>
    <div class="footcontrols">${button('mode',session.voice?'Type instead':'Use microphone','link',session.voice?'keyboard':'mic','id="mode"')}</div>`;
  const a=$('answer');
  a.oninput=()=>{if(phase==='speaking')pause();clearIssue();countAnswer()};
  a.addEventListener('focus',()=>{if(phase==='listening'||phase==='connecting')pause()});
  a.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();submit(false)}};
  setState('paused');
  if(!$('dialog').open&&!document.hidden){if(audioOn)readOut();else listen()}
}
function countAnswer(){
  if(!$('answer'))return;
  const n=words($('answer').value).length;
  $('words').textContent=n+' word'+(n===1?'':'s');
  $('submit').disabled=n===0||!question;
}
function sendVoice(){
  if(!question||!$('answer'))return;
  const cmd=$('answer').value.trim().toLowerCase().replace(/[.!?,]/g,'').replace(/^(?:mira |please )/,'').replace(/ please$/,'');
  if(/^(repeat|replay)( the| this| that)? question$/.test(cmd)){$('answer').value='';readOut();return}
  if(/^skip( the| this)? question$/.test(cmd)){submit(true);return}
  submit(false);
}
function clearIssue(){if($('voiceIssue'))$('voiceIssue').hidden=true}
function pause(){voice.stop();setState('paused')}
function readOut(){
  if(!question)return;
  clearIssue();
  const intro=session.rows.length===0&&phase==='paused'&&!session.greeted?'Hi, I’m Mira. Let’s get started. ':'';
  session.greeted=true;
  voice.speak(intro+question.text,prefs,()=>{if(!$('dialog').open&&question)listen(false)});
}
function listen(reset=false){
  if(!question||$('dialog').open||document.hidden)return;
  if(reset)clearIssue();
  if(session.voice){
    if(!getRecognizer()){session.voice=false;$('mode').innerHTML=I('mic',16)+'Use microphone';setState('typing');$('voiceIssue').hidden=false;$('voiceIssue').textContent='This browser doesn’t support speech input. You can still type your answers or open this interview in Chrome.';return}
    voice.listen($('answer').value,prefs);
  }else setState('typing');
}
function switchMode(){
  pause();clearIssue();session.voice=!session.voice;
  $('mode').innerHTML=session.voice?I('keyboard',16)+'Type instead':I('mic',16)+'Use microphone';
  if(session.voice)listen(true);
  else{setState('typing');$('answer').focus()}
}
function toggleMic(){
  if(['listening','connecting'].includes(phase))pause();
  else{session.voice=true;$('mode').innerHTML=I('keyboard',16)+'Type instead';listen(true)}
}
function toggleHint(){
  const h=$('hint');h.hidden=!h.hidden;$('getHint').setAttribute('aria-expanded',String(!h.hidden));$('getHint').innerHTML=I('bulb',16)+(h.hidden?'Hint':'Hide hint');
}
function submit(skip,ending=false){
  if(!question||screen!=='live'||!$('answer'))return;
  const answer=skip?'':$('answer').value.trim();
  if(!skip&&!answer)return;
  const q=question;question=null;
  voice.stop();clearIssue();
  const entry={q,answer,fb:evaluate(config,q,answer)};
  session.rows.push(entry);
  if(ending||session.rows.length===config.count)finish();else ask();
}
function leave(target){
  if(screen!=='live'){target==='history'?showHistory():setup();return}
  const existing=session.rows.length,hasDraft=Boolean($('answer')?.value.trim());
  const canFinish=existing||hasDraft;
  showModal('End interview?',`<p>${canFinish?'Get feedback on the answers so far'+(hasDraft?', including the current draft':'')+', or discard this session.':'No answers have been submitted yet. You can leave without saving.'}</p>
    <div class="stack">${canFinish?button('finish','End and get feedback','primary'):''}${button('close','Continue interview','secondary')}${button('discard','Leave without saving','danger','',`data-target="${target}"`)}</div>`,
    ()=>{if(screen==='live'&&question&&phase==='paused'&&session.voice)toast('Tap Resume mic when you’re ready.')});
}
function noCallbackClose(){afterDialog=null;closeModal()}
async function finish(){
  const s=session;if(!s||s.ended)return;
  s.ended=true;s.elapsed=Date.now()-s.id;
  const signal=active.signal;
  voice.stop();clearInterval(countTimer);question=null;
  if(s.gen&&s.rows.some(r=>r.answer)){
    setState('thinking');
    $('convo').innerHTML='<h1>Reviewing your answers</h1><p id="reviewing" role="status"></p>'+button('fastReport','Show instant feedback','secondary');
    el('[data-do="fastReport"]').onclick=()=>{active.abort();saveReport(s)};
    for(const [i,row] of s.rows.entries()){
      if(signal.aborted)return;
      if(!row.answer)continue;
      $('reviewing').textContent='Reviewing answer '+(i+1)+' of '+s.rows.length+'…';
      try{row.fb.model=await ai.review(s.settings,row,signal)}catch{break}
    }
    if(signal.aborted)return;
  }
  saveReport(s);
}
function saveReport(s){
  const report={id:s.id,settings:{...s.settings,voice:s.voice},elapsed:s.elapsed,rows:s.rows};
  if(prefs.memory){
    history=[report,...history.filter(h=>h.id!==s.id)].slice(0,15);
    if(!storage.write('sessions',history))report.unsaved=true;
  }
  const speakSummary=audioOn&&s.voice;showReport(report);if(speakSummary&&!document.hidden)readReport();if(report.unsaved)toast('Browser storage is full or blocked. Save your feedback using Print.');
}
function showHistory(){
  layout('history');session=null;
  $('main').innerHTML=`<div class="pagehead"><div><h1>Interview history</h1><p>${prefs.memory?'Your last 15 interviews on this browser.':'Saving is off. You can enable it in Settings.'}</p></div>${button('home','New interview','primary','plus')}</div>`+
    (!history.length?`<div class="empty">${I('history',38)}<h2>No interviews yet</h2><p>Complete an interview with history enabled to revisit your feedback here.</p></div>`:
    '<div class="records">'+history.map(s=>`<div class="record"><div class="iconbox">${I('wave',24)}</div><div class="grow"><h3>${esc(s.settings.role)}</h3><small>${formatDate(s.id)} · ${s.settings.type} · ${s.rows.filter(r=>r.answer).length}/${s.rows.length} answered</small></div>
      ${button('open','Feedback','secondary','','data-id="'+s.id+'"')}${button('delete','','iconbtn','trash','aria-label="Delete interview" data-id="'+s.id+'"')}</div>`).join('')+'</div>');
}
const formatDate=t=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
function confirmDelete(id){
  showModal('Delete this interview?',`<p>This removes its transcript and feedback from this browser.</p><div class="actions">${button('close','Cancel')}${button('remove','Delete','end','trash','data-id="'+id+'"')}</div>`);
}
function showReport(s){
  layout('report');session=s;
  const answered=s.rows.filter(r=>r.answer);
  const focus=priorities(s.rows);
  const benefits=Object.entries({action:'your contribution',reason:'your reasoning',outcome:'results or checks',context:'the context',relevance:'role-specific details'}).map(([k,name])=>({name,n:answered.filter(r=>r.fb.met.includes(k)).length})).filter(item=>item.n).sort((a,b)=>b.n-a.n);
  $('main').innerHTML=`<div class="pagehead"><div><h1>Interview feedback</h1><p>${esc(s.settings.role)} · ${s.settings.type} · ${duration(s.elapsed)}</p></div>
    <div class="actions noprint">${button('print','Print / PDF','secondary','print')}${button('again','Practise again','primary','repeat')}</div></div>
    <section class="summary"><div class="stat"><strong>${answered.length}<span> / ${s.rows.length}</span></strong><span>Questions answered</span></div><div>
      <h2>${benefits.length?'What worked':answered.length?'Make the next answer more specific':'Try one answer at a time'}</h2>
      <p>${benefits.length?'You included '+benefits[0].name+' in '+benefits[0].n+' of '+answered.length+' responses.'+(benefits[1]?' You also included '+benefits[1].name+' in '+benefits[1].n+'.':''):answered.length?'Start with something you did, why you did it and what happened.':'Use the hints to practise an opening sentence for each question.'}</p>
      ${button('readReport','Listen to feedback','glass noprint','sound','id="readReport"')}</div></section>
    <section class="focus"><h2>Where to focus</h2><div class="focuslist">${focus.length?focus.map(({key,questions})=>`<article><h3>${I('target',20)}${advice[key][0]}</h3><p>${esc(advice[key][2])}</p><small>Practise ${questions.map(n=>'Q'+n).join(', ')}</small></article>`).join(''):'<article><h3>Test your reasoning</h3><p>You covered the main response cues. Try a second version that explains when you would choose a different approach.</p></article>'}</div></section>
    <section class="breakdown"><h2>Answer by answer</h2><p>Suggestions are based on your words. Check technical facts independently.</p>
    ${s.rows.map(({q,fb,answer},i)=>`<details class="review" ${i===0?'open':''}><summary><span>Q${i+1}</span><b>${esc(q.text)}</b>${I('down',20)}</summary>
    <div class="detail"><h4>${answer?'Your answer':'Skipped'}</h4>${answer?'<blockquote>'+esc(answer)+'</blockquote>':''}
    ${fb.good?'<h4>What worked</h4><p>'+esc(fb.good)+'</p>':''}
    <h4>What to change</h4><p>${esc(fb.model||fb.change)}</p>
    <div class="outline"><h4>Try saying it this way</h4><p>${esc(answer?fb.frame:hint(q))}</p></div>
    ${button('retry','Retry this question','link noprint','repeat','data-index="'+i+'"')}</div></details>`).join('')}
    </section><div class="endbar noprint">${button('home','New interview','secondary','plus')}${button('drill','Practise focus areas','primary','target')}</div>
    <p class="fineprint">${s.rows.some(r=>r.fb.model)?'Includes on-device language coaching. ':'Local feedback uses a small text classifier and response cues. '}${!s.unsaved&&history.some(h=>h.id===s.id)?'History is kept in this browser.':'This report is not saved to history.'}</p>`;
}
function readReport(){
  const b=$('readReport');
  const done=()=>{b.innerHTML=I('sound',18)+'Listen to feedback';setState('ready')};
  if(phase==='speaking'){voice.stop();done();return}
  b.innerHTML=I('stop',16)+'Stop playback';
  voice.speak(el('.summary p').textContent+' Here’s what to practise next. '+el('.focuslist article p').textContent,prefs,done);
}
function again(mode,index){
  let s=session,drills;
  config={...s.settings,count:[3,5,8].includes(s.settings.count)?s.settings.count:5};
  if(mode==='retry')drills=[s.rows[index].q];
  if(mode==='drill'){
    const questions=s.rows.filter(r=>r.fb.missing.length).sort((a,b)=>b.fb.missing.length-a.fb.missing.length);
    drills=(questions.length?questions:s.rows).slice(0,3).map(r=>r.q);
  }
  start(drills);
}
function printReport(){
  const closed=[...document.querySelectorAll('details:not([open])')];
  closed.forEach(d=>d.open=true);
  window.addEventListener('afterprint',()=>closed.forEach(d=>d.open=false),{once:true});
  window.print();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
  const {do:k,id,target,index}=b.dataset;
  switch(k){
    case 'home':case 'history':
      if(screen==='setup'&&k==='home'){$('role').focus();break}
      if(screen==='live'&&session.ended){toast('Use “Show instant feedback” to finish now.');break}
      leave(k);break;
    case 'jd':{
      const box=$('jobextra');box.hidden=!box.hidden;b.setAttribute('aria-expanded',String(!box.hidden));
      b.innerHTML=I(box.hidden?'plus':'x',17)+(box.hidden?'Add job description':'Hide job description');
      if(!box.hidden)$('jd').focus();$('setup').dispatchEvent(new Event('input'));break}
    case 'fill':$('role').value=b.textContent;$('role').dispatchEvent(new Event('input',{bubbles:true}));$('role').focus();break;
    case 'settings':case 'voiceSettings':settings();break;
    case 'help':help();break;
    case 'close':closeModal();break;
    case 'prepare':enableModel();break;
    case 'preview':preview();break;
    case 'end':if(session.ended)el('[data-do="fastReport"]')?.click();else leave('home');break;
    case 'discard':noCallbackClose();target==='history'?showHistory():setup();break;
    case 'finish':noCallbackClose();if($('answer')?.value.trim())submit(false,true);else finish();break;
    case 'mic':toggleMic();break;
    case 'mode':switchMode();break;
    case 'sound':mute();break;
    case 'hint':toggleHint();break;
    case 'replay':if(phase==='speaking')pause();else readOut();break;
    case 'skip':if($('answer').value.trim()){showModal('Skip this question?','<p>Your current draft will be discarded.</p><div class="actions">'+button('close','Keep answer')+button('skipNow','Skip question','end')+'</div>')}else submit(true);break;
    case 'skipNow':noCallbackClose();submit(true);break;
    case 'submit':submit(false);break;
    case 'open':showReport(history.find(h=>h.id===Number(id)));break;
    case 'delete':confirmDelete(id);break;
    case 'remove':history=history.filter(h=>h.id!==Number(id));if(!storage.write('sessions',history))toast('Unable to update storage.');closeModal();showHistory();break;
    case 'print':printReport();break;
    case 'readReport':readReport();break;
    case 'again':case 'retry':case 'drill':again(k,Number(index));break;
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&screen==='live'&&question&&phase!=='thinking'){pause();$('listenLabel').textContent='Paused while away from the interview.'}
});
window.addEventListener('pagehide',()=>voice.stop());
setup();
