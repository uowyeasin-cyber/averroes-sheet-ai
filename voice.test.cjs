const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const text=n=>fs.readFileSync('frontend/'+n+'.js','utf8')
const nodes={},timers=new Map()
let id=0,request,worker
function $(k){return nodes[k]??={style:{},classList:{add(){},remove(){}},dispatchEvent(){},focus(){this.focused=true},click(){this.clicked=true}}}
const active={text:'draft'},state={lang:'bn-BD'}
$('msg').value='draft'
const ctx=vm.createContext({assert,Event,Blob,console,active,state,$,chat:()=>active,book:()=>null,info:t=>$('status').textContent=t,
 setTimeout:(cb,ms)=>{timers.set(++id,{cb,ms});return id},clearTimeout:n=>timers.delete(n),setInterval:()=>0,clearInterval(){},
 window:{SpeechRecognition:class{constructor(){request=this}start(){}abort(){this.aborted=true}stop(){}}},
 location:{protocol:'https:'},Worker:class{constructor(){worker=this}postMessage(){}terminate(){this.terminated=true}},
 MediaRecorder:class{start(){this.state='recording'}stop(){this.state='inactive'}},
 navigator:{mediaDevices:{}},handleAccess:async()=>false,closeDlg(){},busy:false,rec:null})
const run=code=>vm.runInContext(code,ctx)
ctx.isBn=()=>true
run(text('permissions')+'\n'+text('mixed')+'\n'+text('review')+'\n'+text('desk').slice(text('desk').indexOf('async function action'),text('desk').indexOf('function profile')))
const speak=(t,final=false)=>request.onresult({results:[Object.assign([{transcript:'---eeeeee'},{transcript:t}],{isFinal:final})]})
function unlocked(){
 assert.equal(ctx.rec,null);assert.equal($('msg').readOnly,false);assert.equal($('voiceBar').hidden,true)
}
async function test(){
 run('captureVoice()');speak('বাংলা');assert.equal($('msg').value,'draft বাংলা')
 assert.equal(timers.get(id).ms,5000)
 request.onspeechend();assert.equal(timers.get(id).ms,5000)
 const old=request
 await run("action('cancelVoice')");unlocked();assert.equal($('msg').value,'draft')
 run('captureVoice()');old.onend();old.onerror({error:'network'});assert(ctx.rec)
 await run("action('attach')");assert(ctx.rec);assert($('file').clicked);await run("action('cancelVoice')");unlocked()
 run('captureVoice()');await run("action('paste')");assert($('msg').focused);unlocked()
 run('captureVoice()');request.onerror({error:'not-allowed'});unlocked();assert.equal($('voiceFallback').hidden,false)
 run('captureVoice()');request.onstart();assert.equal(timers.get(id).ms,12000);timers.get(id).cb();unlocked()
 run('captureVoice()');speak('দশটা row');run('rec.stop()');assert.equal(timers.get(id).ms,1200);timers.get(id).cb();unlocked()
 assert.equal($('msg').value,'draft দশটা row')
 run('captureVoice()');speak('English',true);request.onend();speak('আরো কথা',true);run('rec.stop()');request.onend();unlocked();assert.equal($('msg').value,'draft দশটা row English আরো কথা')
 let sent=0;ctx.queueMicrotask=queueMicrotask;ctx.send=()=>sent++;run('captureVoice()');speak('hello');await run("action('send')");request.onend();await Promise.resolve();unlocked();assert.equal(sent,1)
 run('captureVoice()');speak('hello',true);assert.equal(timers.get(id).ms,5000);timers.get(id).cb();unlocked()
 assert($('msg').value.endsWith('hello'))
 let level=0
 ctx.window.AudioContext=class{
 constructor(){this.state='running'}
 async resume(){} async close(){}
 createAnalyser(){return {getFloatTimeDomainData:data=>data.fill(level)}}
 createMediaStreamSource(){return {connect(){}}}
 }
 const meter=run('watchSpeech()');meter.connect({})
 assert(!meter.paused(5000));level=.1
 for(let ms of [5200,5400,5600])assert(!meter.paused(ms))
 level=0;assert(!meter.paused(6300));assert(meter.paused(10700));meter.close()
 let stopped=false,resolve
 const stream={getTracks:()=>[{stop:()=>stopped=true}]}
 ctx.navigator.mediaDevices.getUserMedia=()=>new Promise(r=>resolve=r)
 const pending=run('captureMixed()')
 run('cancelVoice()');resolve(stream);await pending;assert(stopped);unlocked()
 stopped=false;ctx.navigator.mediaDevices.getUserMedia=async()=>stream
 await run('captureMixed()');run('cancelVoice()');assert(stopped);unlocked()
 const late=worker.onmessage
 late({data:{text:'do not append'}});assert(!$('msg').value.includes('do not append'))
 const {segments,languagePrompt}=await import('./frontend/speech/detect.mjs')
 const samples=new Float32Array(100000);samples.fill(.2,0,34000);samples.fill(.15,50000,94000)
 assert.equal(segments(samples).length,2);assert.equal(segments(new Float32Array(32000)).length,0)
 for(let token of [50259,50302]){
 let data=new Float32Array(52000);data[token]=2;languagePrompt([[50258]],{data})
 assert.equal(data[token],0);assert.equal(data[10],-Infinity)
 }
 console.log('Live draft, stop, cancel, fallback, mixed input and action switching passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
