// A trusted device can resume its own sync. Never merge two versions silently.
let syncRev='',syncBase='',syncTimer,syncSending=false,syncEpoch=0
function syncPanel(){
 if(!identity)return
 if(syncSending)return info("Saving changes. Please wait.")
 dialog('Sync workspace','<div class="prefs"><p>'+esc(email)+'</p><small>Enable Save on this device first to resume sync automatically on this trusted device. Sync includes chats, drafts, settings and sheets up to 8 MB. Files, audio, API keys and scheduled tasks stay out of sync.</small><p id="syncStatus" role="status"></p>'+button('localcopy','Download a backup')+'<button class="dark" id="syncNow">Check cloud version</button><button id="syncOff">Pause sync</button></div>')
 const status=$('syncStatus'),go=$('syncNow'),off=$('syncOff')
 off.disabled=!window.queueSync&&!readSafe(key+'.sync')
 off.onclick=()=>{pauseSync();forgetSync();closeDlg();info('Sync paused. The cloud copy remains.')}
 go.onclick=async()=>{
 if(syncSending)return
 pauseSync();const epoch=syncEpoch
 go.disabled=true;off.disabled=true;status.textContent='Checking…'
 try{
 const r=await syncRequest()
 const raw=r.status===404?'':await r.text()
 if(!status.isConnected||epoch!==syncEpoch)return
 const remote=raw&&verifySnapshot(raw)
 const rev=remote?r.headers.get('X-Version'):'new'
 if(!rev)throw Error('Missing cloud version.')
 status.textContent=remote?'Cloud version · '+new Date(remote.created).toLocaleString()+' · '+remote.w.chats.length+' chats. Choose which copy to keep.':'No synced workspace yet.'
 go.disabled=false;off.disabled=false;go.textContent=remote?'Use this device and replace cloud copy':'Start sync from this device'
 const enable=()=>{
 forgetSync();syncRev=rev;window.queueSync=queueSave;closeDlg();checkpoint()
 if(remote&&syncBase)info('Cloud copy loaded. Sync active.')
 else queueSave()
 }
 go.onclick=()=>{if(syncSending||epoch!==syncEpoch||!status.isConnected)return;if(remote&&!confirm('Replace the cloud workspace with this device’s chats and sheets?'))return;syncBase='';enable()}
 if(remote){
 const pull=document.createElement('button');pull.textContent='Load cloud copy and sync';pull.className='dark';go.className='';go.before(pull)
 pull.onclick=()=>{
 if(syncSending||epoch!==syncEpoch||!status.isConnected)return
 if(!confirm('Replace local chats and drafts? Back up first. Local scheduled tasks will be cleared.'))return
 resetAI();disconnectSpeech();state=remote.w;state.jobs=[];$('lang').value=state.lang;draw()
 syncBase=workspaceContent();enable()
 }
 }
 }catch(e){status.textContent=e.message;go.disabled=false}
 }
}
function workspaceContent(){return JSON.stringify({...state,jobs:[]})}
function pauseSync(){clearTimeout(syncTimer);syncEpoch++;window.queueSync=null}
async function syncRequest(body,known){
 const headers={'X-Sheet-Action':'workspace','X-Account':identity.content}
 if(known)headers['X-Known-Version']=known
 if(body){headers['X-Version']=syncRev;headers['Content-Type']='application/json'}
 const r=await fetch('/api/sync',{method:body?'PUT':'GET',body,headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)})
 if(!r.ok&&!(r.status===304&&known)&&!(r.status===404&&!body))throw Error(r.status===409?'Another device saved changes. Both copies kept.':r.status===413?'Workspace exceeds 8 MB.':'Check your connection and sign-in.')
 return r
}
function queueSave(){
 clearTimeout(syncTimer)
 syncTimer=setTimeout(async()=>{
 if(syncSending||!window.queueSync)return
 const epoch=syncEpoch,content=workspaceContent()
 if(content===syncBase){checkpoint();$('note').textContent='Sync active · Saved';return}
 syncSending=true;$('note').textContent='Saving to cloud…'
 try{
 const result=await (await syncRequest(snapshot())).json()
 if(epoch!==syncEpoch)return
 if(!result.version)throw Error('Missing cloud version.')
 syncRev=result.version;syncBase=content;checkpoint()
 $('note').textContent='Synced · '+now()
 if(content!==workspaceContent())queueSave()
 }catch(e){if(epoch===syncEpoch){pauseSync();$('note').textContent='Sync paused · Review changes';info('Sync paused. '+e.message+' Open Settings → Sync workspace.')}}
 finally{syncSending=false}
 },1100)
}

// Persist only a revision and digest beside the account's opted-in device cache.
let refreshing=false
async function contentHash(content){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content))
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
}
async function checkpoint(){
 if(!identity||!remember||!window.queueSync||!syncBase)return
 const rev=syncRev,content=syncBase,epoch=syncEpoch
 try{
 const hash=await contentHash(content)
 if(rev===syncRev&&epoch===syncEpoch&&remember&&window.queueSync&&readSafe(key)===JSON.stringify(state)&&workspaceContent()===content)localStorage.setItem(key+'.sync',JSON.stringify({rev,hash}))
 }catch{}
}
function forgetSync(){try{localStorage.removeItem(key+'.sync')}catch{}}
function canReceive(){
 return !busy&&!rec&&!aiBusy&&!syncSending&&!$('modal').open&&!$('msg').value&&!state.chats.some(c=>c.pending||queuedFiles.has(c)||chatSources.has(c))&&!(state.jobs||[]).some(t=>!['Completed','Cancelled'].includes(t.status))
}
async function refreshCloud(){
 if(!identity||refreshing||document.hidden||!remember||!canReceive())return
 const marker=readSafe(key+'.sync'),active=!!window.queueSync
 if(!marker&&!active)return
 const local=workspaceContent(),epoch=syncEpoch
 if(active&&local!==syncBase)return
 refreshing=true
 try{
 const meta=active?{rev:syncRev}:JSON.parse(marker)
 if(!meta.rev)return
 const r=await syncRequest(null,meta.rev)
 if(r.status===404)throw Error('Cloud copy missing')
 const incoming=r.status===304?null:verifySnapshot(await r.text()).w
 const rev=incoming?r.headers.get('X-Version'):meta.rev
 const edited=!active&&meta.hash!==await contentHash(local)
 if(!rev||epoch!==syncEpoch||!remember||!canReceive()||local!==workspaceContent()||readSafe(key)!==JSON.stringify(state))return
 if(incoming&&edited&&JSON.stringify({...incoming,jobs:[]})!==local){
 $('note').textContent='Two versions · Open Settings → Sync workspace to choose'
 return
 }
 if(incoming){
 state={...incoming,jobs:state.jobs||[]}
 if(!voiceAccount)$('lang').value=state.lang
 }
 syncRev=rev;syncBase=edited&&!incoming?'':workspaceContent();window.queueSync=queueSave
 if(incoming)draw()
 if(!syncBase)queueSave()
 else{if(incoming||!active)checkpoint();$('note').textContent='Synced · '+now()}
 }catch{if(!active)$('note').textContent='Device copy · Waiting to reconnect'}
 finally{refreshing=false}
}
function startCache(){
 setTimeout(refreshCloud,400)
 setInterval(refreshCloud,30000)
 window.addEventListener('focus',refreshCloud)
 document.addEventListener('visibilitychange',refreshCloud)
 window.addEventListener('online',refreshCloud)
}
