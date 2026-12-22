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
 state.lang='live';state.detected='en-US'
 run('captureVoice()');assert.equal(request.lang,'en-US')
 speak('make an excellent sheet');assert.equal($('msg').value,'draft make an Excel sheet')
 run('cancelVoice()')
 state.detected='bn-BD';run('captureVoice()');assert.equal(request.lang,'bn-BD')
 speak('একটা এক্সেলেন্ট শীট বানাও');assert.equal($('msg').value,'draft একটা এক্সেল শিট বানাও')
 run('cancelVoice()');state.lang='bn-BD'
 run('captureVoice()')
 request.onresult({results:[[{transcript:'Amount 250'},{transcript:'টাকা ২৫'}]]})
 assert.equal($('msg').value,'draft Amount 250')
 speak('come on, '.repeat(15),true)
 unlocked()
 assert.equal($('msg').value,'draft Amount 250')
 $('msg').value='draft'
 run('captureVoice()');speak('বাংলা');assert.equal($('msg').value,'draft বাংলা')
 assert.equal(timers.get(id).ms,10000)
 request.onspeechend();assert.equal(timers.get(id).ms,2600)
 const old=request
 await run("action('cancelVoice')");unlocked();assert.equal($('msg').value,'draft')
 run('captureVoice()');old.onend();old.onerror({error:'network'});assert(ctx.rec)
 await run("action('attach')");assert(ctx.rec);assert($('file').clicked);await run("action('cancelVoice')");unlocked()
 run('captureVoice()');await run("action('paste')");assert($('msg').focused);unlocked()
 run('captureVoice()');request.onerror({error:'not-allowed'});unlocked();assert.equal($('voiceFallback').hidden,false)
 run('captureVoice()');request.onstart();assert.equal(timers.get(id).ms,12000);timers.get(id).cb();unlocked()
 run('captureVoice()');speak('দশটা row');run('rec.stop()');assert.equal(timers.get(id).ms,650);timers.get(id).cb();unlocked()
 assert.equal($('msg').value,'draft দশটা row')
 run('captureVoice()');speak('English',true);request.onend();speak('আরো কথা',true);run('rec.stop()');request.onend();unlocked();assert.equal($('msg').value,'draft দশটা row English আরো কথা')
 let sent=0;ctx.queueMicrotask=queueMicrotask;ctx.send=()=>sent++;run('captureVoice()');speak('hello');await run("action('send')");request.onend();await Promise.resolve();unlocked();assert.equal(sent,1)
 run('captureVoice()');speak('hello',true);assert.equal(timers.get(id).ms,2600);timers.get(id).cb();unlocked()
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
 assert(run("voiceNoise('come on, come on, come on, come on, come')"))
 assert(run("voiceNoise('দাও তো। দাও তো। দাও তো। দাও তো।')"))
 assert(!run("voiceNoise('চা, কফি, দুধ, পানি, আটা, চিনি')"))
 const {transcribe,loopedTokens}=await import('./frontend/speech/detect.mjs')
 const cycle=[50258,50259,50359,50363,...Array(5).fill([13,29,75]).flat()]
 assert(loopedTokens(cycle));assert(!loopedTokens(cycle.slice(0,10)))
 const bad=await transcribe(async(_,o)=>{
 const scores={data:new Float32Array(52000)}
 o.logits_processor.at(-1)([cycle],scores)
 assert.equal(scores.data[10],-Infinity);assert.equal(scores.data[50257],0)
 return {text:'come on, come on, come on, come on'}
 },samples,()=>{})
 assert(bad.uncertain)
 let Worklet
 const messages=[]
 vm.runInNewContext(fs.readFileSync('frontend/speech/phrases.mjs','utf8'),{sampleRate:16000,registerProcessor:(name,ctor)=>{Worklet=ctor},AudioWorkletProcessor:class{constructor(){this.port={postMessage:p=>messages.push(p)}}}})
 const instance=new Worklet()
 for(let i=0;i<210;i++)instance.process([[new Float32Array(128).fill(i<100?.15:0)]])
 assert.equal(messages.length,1);assert(!messages[0].final)
 instance.port.onmessage();assert(messages.at(-1).final)
 let listener,record
 ctx.MediaRecorder=class{constructor(){record=this}start(){this.state='recording'}stop(){this.state='inactive';queueMicrotask(()=>{this.ondataavailable({data:new Blob(['audio'])});this.onstop()})}}
 ctx.phraseChannel=async cb=>{listener=cb;return {start(){},finish(){cb({data:new Float32Array(),final:true})},close(){}}}
 const base=$('msg').value
 await run('captureMixed()')
 listener(messages[0])
 worker.onmessage({data:{text:'আমার sales',phrase:true}})
 assert.equal($('msg').value,base+' আমার sales');assert(ctx.rec)
 run('rec.stop()');await Promise.resolve();unlocked();assert.equal(sent,1)
 assert.equal($('msg').value,base+' আমার sales')
 await run('captureMixed()');listener(messages[0]);worker.onmessage({data:{text:'come on, '.repeat(50),phrase:true}})
 await run("action('send')");await Promise.resolve();unlocked();assert.equal(sent,1);assert.equal($('msg').value,base+' আমার sales')
 assert.equal($('retryClip').hidden,false);assert.notEqual($('retryBn').hidden,false)
 await run('captureMixed()');listener(messages[0]);worker.onmessage({data:{text:'temporary',phrase:true}})
 run('cancelVoice()');unlocked();assert.equal($('msg').value,base+' আমার sales')
 const before=$('msg').value
 let attempts=0,released=0,recovered
 ctx.navigator.permissions={query:async()=>({state:'granted'})}
 ctx.navigator.mediaDevices.getUserMedia=async()=>{attempts++;return {getTracks:()=>[{stop:()=>released++}]}}
 ctx.MediaRecorder=class{start(){this.state='recording'}stop(){this.state='inactive';queueMicrotask(()=>{this.ondataavailable({data:new Blob(['sound'])});this.onstop?.()})}}
 ctx.captureMixed=(blob,_,lang)=>{recovered={blob,lang}}
 run('captureVoice()');request.onstart();await new Promise(r=>setImmediate(r))
 run('cancelVoice()');await new Promise(r=>setImmediate(r))
 assert(!recovered);assert.equal(released,1);unlocked()
 run('captureVoice()');request.onstart();await new Promise(r=>setImmediate(r))
 request.onerror({error:'no-speech'});await new Promise(r=>setImmediate(r))
 assert.equal(recovered.lang,'bn');assert.equal(recovered.blob.size,5)
 assert.equal(released,2);assert.equal(attempts,2);assert.equal($('msg').value,before);unlocked()
 console.log('Live draft, stop, cancel, fallback, mixed input and action switching passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
