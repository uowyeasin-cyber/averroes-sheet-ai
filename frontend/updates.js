// The hosted app and installed web app share the same release.
function safeReload(){
 if(!state||busy||rec||scanSession||aiBusy||assistantSession||voiceAccount||(window.queueSync&&(!remember||workspaceContent()!==syncBase))||syncSending||$('modal').open||$('msg').value||document.activeElement?.matches?.('textarea,input,[contenteditable=true]'))return false
 if(state.chats.some(c=>c.pending||queuedFiles.has(c)||chatSources.has(c)||c.text))return false
 if(remember)return readSafe(key)===JSON.stringify(state)
 return state.chats.length===1&&!chat().versions.length&&!chat().events.length&&!chat().links.length&&chat().name==='New chat'&&!jobs().length
}
if(identity&&hostedKit()){
 let checking=false,last=0
 const initial=JSON.stringify(state)
 async function pollRelease(){
 if(checking||document.hidden||Date.now()-last<15000)return
 last=Date.now();checking=true
 try{
 const r=await fetch('/release.js',{cache:'no-store',redirect:'error'})
 if(!r.ok)return
 const next=(await r.text()).match(/^const sheetRelease="([a-f0-9]{24})"$/)?.[1]
 if(!next||next===sheetRelease)return
 if(safeReload()&&(remember||initial===JSON.stringify(state))){location.reload();return}
 $('title').title='Update available on next open'
 if(!$('updateNotice')){
 const el=document.createElement('small')
 el.id='updateNotice';el.textContent='Update ready · Save your work. The next launch uses the new version.'
 $('note').after(el)
 }
 }catch{}finally{checking=false}
 }
 setInterval(pollRelease,120000)
 document.addEventListener('visibilitychange',pollRelease)
 window.addEventListener('pageshow',pollRelease)
}
