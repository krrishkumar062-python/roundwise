export function getSpeaker(){
  try{return globalThis.speechSynthesis || null}catch{return null}
}
export function getRecognizer(){return globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition}
export function pickVoice(pref,voices){
  const all=voices.filter(v=>/^en\b/i.test(v.lang));
  return all.find(v=>v.voiceURI===pref)||all.find(v=>/neerja|sonia|zira|samantha|aria|google uk english female|serena|heera|veena|moira/i.test(v.name))||all.find(v=>/^en[-_]IN/i.test(v.lang))||all.find(v=>v.default)||all[0];
}
export function newVoice({state,update,send,issue,tick},host={synth:getSpeaker(),recognition:getRecognizer(),utter:globalThis.SpeechSynthesisUtterance,clock:globalThis}){
  let turn=0, mic=null, timer, countdown, keep, phrase, lastSound=0;
  const {synth,recognition:Recognition,utter:Utterance,clock}=host;
  function clear(){
    clock.clearTimeout(timer);clock.clearInterval(countdown);clock.clearInterval(keep);tick(null);
  }
  function stop(){
    ++turn;
    clear();
    try{if(mic){mic.abort()}}catch{}
    mic=null;
    try{if(phrase)synth?.cancel()}catch{}
    phrase=null;
  }
  function speak(text,prefs,done){
    stop();const id=turn;
    const finish=msg=>{
      if(id!==turn)return;
      stop();if(msg)issue(msg);done(!msg);
    };
    if(!synth||!Utterance)return finish('This browser has no speech playback. You can read each question below.');
    try{
      state('speaking');
      const u=phrase=new Utterance(text);u.lang='en-IN';u.rate=Number(prefs.rate)||1;
      const v=pickVoice(prefs.voice,synth.getVoices());if(v){u.voice=v;u.lang=v.lang}
      u.onend=()=>finish();
      u.onerror=e=>finish('Couldn’t play the question. Check your audio or try another voice in Settings.');
      timer=clock.setTimeout(()=>finish('Voice playback timed out. Read the question or try replaying it.'),Math.max(18000,text.length*155));
      synth.resume?.();synth.speak(u);
      keep=clock.setInterval(()=>{if(synth.paused)synth.resume?.()},4000);
    }catch{finish('Voice playback is unavailable. You can still answer the question.')}
  }
  function listen(base,prefs){
    stop();const id=turn;
    const fail=msg=>{if(id!==turn)return;stop();state('paused');issue(msg)};
    if(!Recognition)return fail('Voice input is unavailable here. Try Chrome with microphone access, or type your answer.');
    let received=false, partial='', held='', retries=0;
    function arm(){
      if(!prefs.auto||!received)return;
      clock.clearInterval(countdown);
      const pause=Number(prefs.delay||5);
      countdown=clock.setInterval(()=>{
        if(turn!==id)return;
        const remaining=Math.ceil(pause-(clock.Date.now()-lastSound)/1000);
        tick(remaining<=4?Math.max(0,remaining):null);
        if(remaining<=0){stop();send()}
      },200);
    }
    function open(){
      if(id!==turn)return;
      try{
        const r=mic=new Recognition();
        r.continuous=true;r.interimResults=true;r.lang=prefs.locale||'en-IN';r.maxAlternatives=1;
        const valid=()=>id===turn&&mic===r;
        r.onstart=()=>{if(!valid())return;state('listening');clock.clearTimeout(timer);timer=clock.setTimeout(()=>{if(!received)fail('I couldn’t hear an answer. Check your mic, then tap Resume mic or type below.')},20000)};
        r.onspeechstart=()=>{if(valid()){clock.clearInterval(countdown);tick(null)}};
        r.onspeechend=()=>{if(valid()){lastSound=clock.Date.now();arm()}};
        r.onresult=e=>{
          if(!valid())return;
          partial=Array.from(e.results,z=>z[0].transcript.trim()).join(' ').replace(/\s+/g,' ').trim();
          if(!partial)return;
          received=true;retries=0;lastSound=clock.Date.now();
          const full=[base.trim(),held,partial].filter(Boolean).join(' ');
          update(full.slice(0,5000));arm();
          if(full.length>=5000)fail('Answer limit reached. Review your transcript and submit it when ready.');
        };
        r.onerror=e=>{
          if(!valid())return;
          if(e.error==='no-speech'&&received){lastSound=clock.Date.now();arm();return}
          const reasons={'not-allowed':'Microphone access is blocked. Allow it in site settings, then tap Resume mic, or type below.','service-not-allowed':'Speech recognition isn’t available here. Try Chrome or type below.','audio-capture':'No working microphone found. Connect one and retry, or type below.','network':'The browser speech service could not connect. Check your network, retry or type below.','no-speech':'I didn’t hear an answer. Tap Resume mic to try again or type below.','language-not-supported':'Your speech service does not support this language. Change the accent in Settings or type below.'};
          fail(reasons[e.error]||'The microphone stopped. Resume it or type your answer below.');
        };
        r.onend=()=>{
          if(!valid())return;mic=null;
          if(received&&prefs.auto){arm();return}
          if(received&&retries++<1){held=[held,partial].filter(Boolean).join(' ');partial='';timer=clock.setTimeout(open,280);return}
          fail(received?'Recording stopped. Review your answer or tap Resume mic to continue.':'No speech received. You can retry or type below.');
        };
        state('connecting');timer=clock.setTimeout(()=>fail('The microphone didn’t start. Check permission and retry or type below.'),16000);r.start();
      }catch{fail('Unable to open the microphone. Close other recordings, retry or type below.')}
    }
    open();
  }
  return {speak,listen,stop};
}
