// One local workspace per browser profile for the device edition.
// Cloud and extension profiles retain their own opt-in storage and sync keys.
const deviceEdition=!!document.querySelector?.('meta[name="sheet-local-web"]')&&!window.Office&&location.pathname!=="/pane.html"
let deviceDB,deviceRecord=null,deviceRevision=0,deviceConflict=false,deviceSaving=false,deviceAgain=false,deviceUnavailable=false
function deviceTransaction(operation){
 return new Promise((resolve,reject)=>{
 const tx=deviceDB.transaction('workspace','readwrite'),table=tx.objectStore('workspace')
 const get=table.get('current')
 let result
 get.onsuccess=()=>{
 const old=get.result||{rev:0,body:null}
 if(operation!==undefined){
 if(old.rev!==deviceRevision){deviceConflict=true;tx.abort();return}
 result={rev:old.rev+1,body:operation}
 table.put(result,'current')
 }else result=old
 }
 tx.oncomplete=()=>{deviceRevision=result.rev;deviceRecord=result.body;resolve()}
 tx.onabort=()=>reject(tx.error||Error('Device copy changed'))
 })
}
async function openDevice(){
 try{
 const db=await new Promise((resolve,reject)=>{
 const req=indexedDB.open('SheetAI.device',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('workspace')
 req.onsuccess=()=>resolve(req.result)
 req.onerror=req.onblocked=()=>reject(Error('Unavailable'))
 })
 deviceDB=db;db.onversionchange=()=>{deviceConflict=true;db.close()}
 await deviceTransaction()
 }catch{deviceDB=null;deviceUnavailable=true}
}
function flushDevice(){
 if(!remember||!deviceDB||deviceConflict||!state)return
 if(deviceSaving){deviceAgain=true;return}
 const body=JSON.stringify(state)
 if(body===deviceRecord){$('note').textContent='Saved on this browser · Manage storage';return}
 deviceSaving=true
 $('note').textContent='Saving locally…'
 deviceTransaction(body).then(()=>{
 try{localStorage.removeItem(key)}catch{}
 if(remember)$('note').textContent='Saved on this browser · Manage storage'
 }).catch(()=>{
 $('note').textContent=deviceConflict?'Newer copy in another tab · Download changes before reloading':'Save failed · Download a backup'
 }).finally(()=>{
 deviceSaving=false
 if(deviceAgain){deviceAgain=false;flushDevice()}
 })
}
async function clearDevice(){
 if(!deviceDB||deviceConflict||deviceSaving)throw Error('Wait for saving to finish or reopen the latest version before clearing.')
 await deviceTransaction(null)
}
if(deviceEdition&&location.protocol==='https:'&&'serviceWorker' in navigator){
 window.addEventListener('load',()=>navigator.serviceWorker.register('/device-sw.js',{updateViaCache:'none'}).catch(()=>{}))
}
function installDevice(){
 if(!deviceEdition||location.protocol!=='https:'){
 dialog('Install Sheet AI','<p>Open the device edition in your browser. Chats stay separate from the cloud workspace.</p><a class="dark" target="_blank" rel="noopener noreferrer" href="https://averroes-sheet-ai.vercel.app/">Open device edition ↗</a>')
 return
 }
 if(installApp){
 const request=installApp;installApp=null
 return request.prompt().catch(installDevice)
 }
 const ua=navigator.userAgent
 const path=/iPhone|iPad|iPod/i.test(ua)?'Safari → Share → Add to Home Screen':/android/i.test(ua)?'Chrome → ⋮ → Add to Home screen → Install':'Chrome or Edge → Install icon in the address bar'
 dialog(isBn()?'অ্যাপ ইনস্টল':'Install Sheet AI','<p>'+path+'</p><small>'+(isBn()?'এই ব্রাউজারের প্রোফাইলে কাজ সেভ হয়। অনলাইন AI চালু করা ঐচ্ছিক।':'Your work saves in this browser profile. Online AI is optional.')+'</small>')
}
function installState(installed=false){
 const b=$('installDevice')
 if(!b)return
 b.hidden=installed||window.matchMedia?.('(display-mode: standalone)').matches||!!navigator.standalone||!!window.Office
}
window.addEventListener('appinstalled',()=>installState(true))
