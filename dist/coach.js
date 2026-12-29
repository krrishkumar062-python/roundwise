import {fieldFor} from './fields.js';
import model from './weights.js';

export const words=s=>s.trim().split(/\s+/).filter(Boolean);
const clean=s=>s.trim().replace(/\s+/g,' ');
const shorten=(s,n=90)=>s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s;
const terms=s=>s.toLowerCase().match(/[\p{L}0-9+#.]+/gu)||[];
const ignore=new Set('experience years role field work working skilled strong required skills using must with knowledge and any the our you will have from intern developer manager this looking your about design engineer team project that good should would could their these there where which need some done then want know like really before when just into make them because have been also able more that they what very great learn need help interview question answer'.split(' '));
const keywords=s=>[...new Set(terms(s).map(w=>w.replace(/\.$/,'')).filter(w=>w.length>2&&!ignore.has(w)))];
function sentenceTags(s){
  const tokens=s.toLowerCase().match(/[a-z0-9]+/g)||[];
  const counts=new Map();
  for (const f of tokens.concat(tokens.slice(1).map((w,i)=>tokens[i]+' '+w))) {
    if(Object.hasOwn(model.features,f))counts.set(f,(counts.get(f)||0)+1);
  }
  const rows=Array.from(counts,([f,n])=>[model.features[f],model.features[f][0]*(1+Math.log(n))]);
  const norm=Math.hypot(...rows.map(r=>r[1]))||1;
  const logits=model.bias.map((b,i)=>Math.exp(b+rows.reduce((a,[coef,v])=>a+coef[i+1]*v/norm,0)));
  const total=logits.reduce((a,b)=>a+b);
  return model.labels.filter((k,i)=>logits[i]/total>.43&&k!=='other');
}
export const advice={
  motivation:['Explain your motivation','Explain which problem drew you to this field and why it matters to you.','Recall one moment that sparked your interest. Connect it to the work you want to do next.','What made you want to do this kind of work?','I became interested in this field when ___, because ___.'],
  context:['Give a concrete example','Describe one specific task or challenge. A class project or personal experiment is fine.','Prepare a 20-second story about a real problem, who faced it and what needed to change.','What was the concrete problem, and who needed it solved?','The problem was ___, and my goal was ___.'],
  action:['Explain your part','State one action you took, the tool or method you used, and what you did with it.','Retell one example using “I” for your contribution. Name the first two steps you took.','What did you personally do first, and what did you do next?','I used ___ to ___, then I ___.'],
  reason:['Explain your reasoning','Say why you chose that approach. Name an alternative or a constraint that influenced your decision.','Compare two approaches to the same task. Give one benefit and one drawback of each.','Why would you choose that approach over an alternative?','I chose ___ over ___ because ___. The drawback was ___.'],
  outcome:['Show the result','Finish with an observed change or the test you would use. Use a real number only if you have one.','Find a before-and-after comparison, a test result or a piece of feedback. Practise explaining what it proves.','How did you know it worked, or how would you check?','I checked ___ against ___ and found ___.'],
  relevance:['Connect to the role','Name a relevant skill, tool or responsibility and explain how it fits this role.','Pick two requirements of the role. Prepare a short example showing how you used each skill.','Which skill would you use in this role, and where would you apply it?','This relates to the role because it requires ___.'],
  clarity:['Make it easier to follow','Open with a direct answer. Give one example, then finish with the result.','Record a 45-second version in three sentences. Remove repeated phrases and background details.','How would you summarise your main point in one sentence?','My main point is ___. One example is ___.'],
  attempt:['Practise starting an answer','Restate the problem in your own words. If you are unsure, name one thing you would clarify first.','Pick one unanswered question below. Give a 30-second answer and check the topic in your course notes.','What part of the problem could you clarify first?','I would first clarify ___, then look at ___.']
};
const strengths={motivation:'You gave a reason for your interest.',context:'You gave some background.',action:'You described an action.',reason:'You explained a choice.',outcome:'You mentioned a result or a way to check it.',relevance:'You connected your answer to the topic.'};
const vacancy=c=>clean(c.jd||'').split(/[\n;•|]+|[.!?]\s/).map(x=>x.replace(/^[\s\-:*]+/,'')).filter(x=>x.length>2);
function pickTopic(c) {
  const f=fieldFor(c.role), d=vacancy(c);
  return {topic:f?.topic||c.role,example:f?.choice||'choosing between two ways to complete a task in '+c.role,check:f?.check||'a quality check relevant to '+c.role,d, f};
}
export function evaluate(c,q,input){
  const s=clean(input),lo=s.toLowerCase(), w=words(s), n=w.length;
  const {topic,f,check}=pickTopic(c);
  const weak=n<3 || new Set(terms(s)).size<3 || /^(?:(?:um|sorry|well|actually)[, ]+)?(?:i (?:don['’]?t know|do not know|have no idea|am not sure)|no idea|pass|skip|i give up|not sure|idk)[ .!]*$/i.test(s);
  const topics=[...new Set([...(f?.terms||[]),...keywords(c.role+' '+(c.jd||''))])].filter(k=>k.length>1);
  const hits=topics.filter(k=>(' '+lo.replace(/[^\w#+]+/g,' ')+' ').includes(' '+k+' ')||k.length>=5&&lo.includes(k));
  const tags=new Set();
  if(!weak){
    for (const clause of s.split(/[.!?;]|,\s+|\s+and then\s+|\s+but\s+/i)) {
      if(words(clause).length>=4)sentenceTags(clause).forEach(t=>tags.add(t));
    }
    if(/\b(project|internship|assignment|during|last year|for example|challenge|problem|goal|client|task|when|case study|once|at college|at work|deadline)\b/i.test(s))tags.add('context');
    if(/\b(?:i|we|my team and i)\s+(?:(?:would|will|could|can|did|first|then|personally|also|have|had|usually|am|was)\s+){0,3}(?:built|build|ask|design|check|implement|creat|wrote|write|work(?:ed|ing) on|fix|us(?:ed|e|ing)|conduct|introduc|remove|add|test|validat|prepar|analy|compar|choos|chose|review|train|investigat|measur|examin|listen|talk|plan|separat|organis|organiz|set|sort|split|took|tr(?:y|ied)|start|led|lead|made|make|contact|read|debug|collect|reduc|improv|develop|spoke|ran|run|helped|explain|chang|classif|handl)\w*|\b(first|start by|step one)[, ]+(check|test|use|review|look|create|verify|ask)/i.test(s))tags.add('action');
    if(/\b(because|since|instead of|rather than|trade.?off|so that|in order to|reason|however|otherwise|due to|compared (?:with|to)|alternative|faster than|more reliable|less expensive|to avoid|to prevent|depends on)\b/i.test(s))tags.add('reason');
    if(/(\d+\s*%|\b(as a result|resulted|outcome|measur\w*|validat\w*|verif\w*|reduced|increased|improved|decreased|saved|resolved|passed|accuracy (?:was|of)|learned|learnt|feedback showed|confirmed|dropped|benchmark\w*|baseline|success|on time|met the deadline)\b)/i.test(s)&&!/\b(did not|didn't|no|never) (?:measure|verify|validate|result)/i.test(s))tags.add('outcome');
    if(hits.length || (!f&&n>10&&tags.has('action')&&tags.has('context')))tags.add('relevance');
  }
  if(!weak&&/\b(interested|passion|fascinat\w*|drawn|motivated|excited|curio\w*|appeal\w*|love|enjoy\w*|inspires?|inspired|attracted|interest|like|draw|reason|want to|why I|because)\b/i.test(s))tags.add('motivation');
  const missing=q.needs.filter(k=>!tags.has(k));
  if(!weak&&(n>167||new Set(w.map(x=>x.toLowerCase())).size/Math.max(1,n)<.27))missing.unshift('clarity');
  if(weak){missing.splice(0,missing.length,'attempt')}
  if(n<8&&!weak&&!missing.length)missing.push('context');
  const key=missing[0], met=[...tags].filter(k=>strengths[k]);
  let frame=advice[key]?.[4]||'I chose ___ because ___. I would reconsider if ___.';
  let change=key?advice[key][1]:'For a stronger answer, mention one constraint that would change your decision.';
  if(!key&&!tags.has('outcome')){change='Now add what happened next, or explain how you would check your work.';frame=advice.outcome[4]}
  if(!key&&q.kind==='Intro'){change='Link your example to a responsibility you want to take on in this role.';frame='That experience prepared me to ___ because ___.'}
  if(key==='reason'&&hits.length)change='You mentioned “'+hits[0]+'”. Explain what drove your choice, and whether another approach would have worked.';
  if(key==='action'&&hits.length)change='Go beyond naming “'+hits[0]+'”. Walk through one specific step you personally took or would take.';
  if(q.kind==='Scenario'&&f&&key&&key!=='outcome'&&key!=='clarity'){change+=' For this question, consider '+check+'.'}
  if(key==='relevance')change='Connect your answer to '+topic+(f?', for example by explaining your use of '+(f.terms.slice(0,3).join(', ').replace(/, ([^,]*)$/,' or $1'))+'.':'. Give a specific task from this field.');
  if(key==='outcome'&&q.kind==='Scenario')change='Explain how you would check your decision. Consider '+check+'.';
  const good=met.length?met.slice(0,2).map(t=>strengths[t]).join(' '):'';
  return {missing,met,good,change,n,hits:hits.slice(0,4),frame,source:'local'};
}
const bQs=[
  'Describe a time you disagreed with a teammate. How did you handle it, and what happened?',
  'Tell me about a mistake you made. How did you fix it, and what changed afterwards?',
  'Think of a time when you had too little time to finish everything. How did you decide what came first?',
  'Describe a time you had to explain a difficult idea to someone new to it. How did you check they understood?',
  'Tell me about feedback that changed your approach. What did you do differently?',
  'Give an example of a task you had to learn quickly. What did you do when you got stuck?',
  'How did you handle a request that changed halfway through a project? What was the result?'
];
const needs={Intro:['relevance','action','context'],Scenario:['action','reason','outcome'],Decision:['reason','action','outcome'],Behavioral:['context','action','outcome'],Skills:['relevance','action','reason'],Reflection:['context','action','outcome']};
function question(kind,text,req){return {kind,text,needs:req||needs[kind],source:'local'}}
export function nextQuestion(c,rows){
  const {topic,f,d,example,check}=pickTopic(c), i=rows.length, prev=rows.at(-1);
  const student=c.level==='Student', senior=c.level==='Senior',role=c.role;
  const caseQ=f?.scenario||'Think of a typical task in '+role+'. If the result was below expectations, what would you investigate first, and why?';
  const jdQ=n=>'The role mentions “'+shorten(d[n%d.length],94)+'”. How would you demonstrate this through a real example?';
  const specific=()=>question('Scenario',caseQ+(senior?' What trade-off would you explain to your team?':''));
  const behavior=n=>question('Behavioral',bQs[n%bQs.length]);
  const style=c.type;
  if(!i){
    if(style==='Behavioral')return question('Behavioral','Think about a '+(student?'class or personal project':'recent assignment')+' relevant to '+role+'. Tell me about a challenge you took on and how it turned out.');
    if(style==='Technical')return d.length?question('Skills',jdQ(0)):specific();
    if(d.length)return question('Intro','What experience has prepared you for '+role+'? Include an example related to “'+shorten(d[0],78)+'”.');
    return question('Intro',student?'You chose '+role+'. What drew you to this field, and how have you prepared for it?':senior?'Which decision best illustrates your leadership in '+role+', and what impact did it have?':'Tell me about your experience in '+role+'. Which responsibility best shows what you can do?',student?['relevance','action','motivation']:senior?['action','reason','outcome']:needs.Intro);
  }
  if((i===1||i===4||i===6)&&prev.answer&&prev.q.kind!=='Follow-up'){
    const key=prev.fb.missing[0]||(!prev.fb.met.includes('reason')?'reason':!prev.fb.met.includes('outcome')?'outcome':'');
    if(key==='attempt')return question('Follow-up','Let’s take a smaller step. What is one everyday task in '+role+', and how would you start it?',['action','relevance']);
    const anchor=prev.fb.hits.find(s=>s.length>2&&!role.toLowerCase().includes(s));
    const clause=prev.answer.split(/[.!?\n]/).map(clean)
      .filter(p=>words(p).length>=4&&!/^(my name|i am called|hello|i['’]m called|hi )/i.test(p))
      .sort((a,b)=>b.length-a.length)[0];
    let link=clause&&clause.length<88?'You said, “'+clause+'.” ':anchor?'You mentioned '+anchor+'. ':'';
    const prompt=key==='action'&&prev.q.kind==='Intro'&&!prev.fb.met.includes('context')?'What is one task in '+role+' you have tried or would like to try? How would you start?':key?advice[key][3]:'If you had to do that again with half the time, what would you change and why?';
    const req=key&&key!=='clarity'?[key]:['action','reason'];
    const follow=question('Follow-up',link+prompt,req);
    if(!rows.some(r=>r.q.kind==='Follow-up'&&r.q.text.endsWith(prompt)))return follow;
  }
  const j=rows.filter(r=>r.q.kind!=='Follow-up').length;
  if(style==='Behavioral')return behavior(j-1);
  const decision=question('Decision','Walk me through '+example+'. Which option would you choose and why?',['action','reason']);
  const skill=question('Skills','How would you explain '+topic+' to a beginner? Use a specific example and explain why it matters.');
  const topics=[
    ...(style==='Mixed'||d.length?[specific()]:[]),
    ...(style==='Mixed'?[behavior(0)]:[decision]),
    ...(d.length>1?[question('Skills',jdQ(1))]:[]),
    ...(style==='Mixed'?[decision]:[skill]),
    question('Scenario','Imagine you are responsible for '+check+'. What steps would you take, and how would you spot an error?'),
    question('Reflection','Tell me about a mistake someone could make in '+role+'. How would you catch it and prevent it happening again?'),
    question('Decision','Your normal approach in '+role+' is too expensive. How would you evaluate a cheaper alternative?'),
    question('Scenario','How would you handle unclear requirements in '+role+'? Describe your first step and how you would confirm it worked.'),
    question('Skills','What is one recent change in '+role+' that matters to your work? How would you adapt to it?'),
    question('Behavioral',bQs[3])
  ];
  return topics.find(q=>!rows.some(r=>q.text===r.q.text))||behavior(i);
}
export function priorities(rows){
  const tally=new Map();
  for (const [index,r] of rows.entries()) for(const [rank,k] of r.fb.missing.entries()){
    const data=tally.get(k)||{key:k,questions:[],weight:0};
    data.weight+=1/(rank+1);data.questions.push(index+1);tally.set(k,data);
  }
  return [...tally.values()].sort((a,b)=>b.weight-a.weight).slice(0,3);
}
export function hint(q){return q.needs.map(k=>advice[k]?.[4]).filter(Boolean).join(' ')}

