const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const nodes={},$=id=>nodes[id]??={value:'',style:{},classList:{remove(){},add(){}},focus(){},dispatchEvent(){},setRangeText(t){this.value=t}}
let asks=0,starts=0,alerts=0,reads=0,speech
const active={text:''},mediaDevices={getUserMedia(){asks++;throw Error("Unexpected second microphone request")}}
const Notification={permission:'default',requestPermission:async()=>{alerts++;return 'granted'}}
const ctx=vm.createContext({$,Event,setTimeout,clearTimeout,document:{body:$('body')},navigator:{mediaDevices,clipboard:{readText:async()=>{reads++;return 'ABC'}}},Notification,window:{Notification,SpeechRecognition:class{start(){speech=this;starts++}abort(){}}},state:{lang:'bn-BD'},chat:()=>active,book:()=>null,rec:null,info:()=>{},busy:false,closeDlg(){},isBn:()=>true,handleAccess:async()=>false})
const run=s=>vm.runInContext(s,ctx)
const file=n=>fs.readFileSync('frontend/'+n+'.js','utf8')
const desk=file('desk')
run(file('permissions')+'\n'+file('review')+'\n'+desk.slice(desk.indexOf('async function action'),desk.indexOf('function profile'))+'\nfunction dictate(){captureVoice()}')
async function test(){
 assert.equal(asks+reads+alerts,0)
 await run("action('mic')");assert.equal(asks,0);assert.equal(starts,1)
 const first=speech
 run('cancelVoice()');await run("action('voiceAsk')");assert.equal(starts,2)
 first.onend();assert(ctx.rec)
 speech.onerror({error:'not-allowed'})
 assert.equal(ctx.rec,null);assert(!$('msg').readOnly);assert.equal($('voiceFallback').hidden,false)
 ctx.document.featurePolicy={allowsFeature:()=>false}
 await run("action('mic')");assert.equal(starts,2);assert.equal(ctx.rec,null)
 await run("action('keyboardVoice')");assert.equal($('voiceFallback').hidden,true)
 delete ctx.document.featurePolicy
 ctx.MediaRecorder=class{};ctx.mixedAvailable=()=>true
 for(const permission of ['denied','granted','prompt']){
 ctx.navigator.permissions={query:async()=>({state:permission})}
 run("voiceFallback('Unavailable')");await new Promise(r=>setImmediate(r))
 for(const id of ['localMic','keyboardVoice','helpMic'])assert.equal($(id).hidden,true)
 }
 const control={dataset:{a:'voiceAsk'}}
 $('micState').closest=()=>control
 ctx.navigator.permissions={query:async()=>({state:'denied'})}
 await run("checkMicStatus()");assert.equal(control.dataset.a,'micHelp');assert.equal(asks,0)
 ctx.location={hostname:'test.chatgpt.site'}
 run('micLink(true,true)');assert.equal($('openMicSite').hidden,false)
 await run("action('paste')");assert.equal(reads,1);assert.equal($('msg').value,'ABC')
 assert.equal(alerts,0);await run('enableAlerts()');assert.equal(alerts,1)
 Notification.permission='denied';await run('enableAlerts()');assert.equal(alerts,1)
 console.log('Permission, denial, cancellation, retry, clipboard and alert tests passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
