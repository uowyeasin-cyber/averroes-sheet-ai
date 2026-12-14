function micLink(bn,needed){
 const link=$('openMicSite')
 if(!link)return
 const host=globalThis.location?.hostname||''
 link.hidden=!needed||host==='averroes-sheet-ai.vercel.app'||!host.endsWith('.chatgpt.site')
 link.textContent=bn?'ওয়েব অ্যাপে খুলুন ↗':'Open web app ↗'
 link.title=bn?'আলাদা ডিভাইস সেশন। ফাইল আবার বাছুন।':'Separate local session. Select your files again.'
}
async function checkMicStatus(){
 const status=$('micState'),bn=isBn()
 if(!status)return
 const block=()=>{status.textContent=bn?'অনুমতি দেখুন':'Check access';status.closest('button').dataset.a='micHelp'}
 if(micRestricted())return block()
 try{
 const p=await navigator.permissions.query({name:'microphone'})
 if(status!==$('micState'))return
 if(p.state==='denied')return block()
 status.textContent=p.state==='granted'?(bn?'চালু · বলুন':'Allowed · Speak'):(bn?'অনুমতি দিন':'Allow')
 }catch{}
}
function micHelp(){
 const bn=isBn()
 const hint=bn?'ব্রাউজারে সাইটের নামের পাশে সেটিংস → অনুমতি → মাইক্রোফোন → Allow বাছুন। ফোনেও ব্রাউজারের মাইক চালু রাখুন।':'In your browser, open site controls beside the address → Permissions → Microphone → Allow. Check the browser’s microphone permission on your phone too.'
 dialog(bn?'মাইকের অনুমতি':'Microphone access','<p>'+hint+'</p>'+button('voiceAsk',bn?'আবার চেষ্টা করুন':'Try again','','dark')+button('keyboardVoice',bn?'কিবোর্ড':'Use keyboard'))
}
async function pasteClipboard(){
 const box=$('msg'),old=box.value,current=chat()
 const valid=()=>current===chat()&&!rec&&!busy&&!$('modal').open&&box.value===old
 try{
 let text
 if(navigator.clipboard?.read){
 const all=await navigator.clipboard.read(),item=all[0]
 if(typeof intake==='function'){
 const picked=[]
 for(const entry of all){
 const mime=entry.types.find(t=>t.startsWith('image/')||t==='application/pdf')
 if(!mime)continue
 if(entry.types.includes('text/plain')&&(await (await entry.getType('text/plain')).text()).trim())continue
 const blob=await entry.getType(mime)
 picked.push(new File([blob],'Clipboard-'+(picked.length+1)+'.'+mime.split('/')[1],{type:mime}))
 }
 if(picked.length){if(valid())return intake(picked);return}
 }
 if(!item)throw Error()
 if(item.types.includes('text/plain'))text=await (await item.getType('text/plain')).text()
 else{
 const mime=item.types.find(t=>['image/png','image/jpeg','image/webp'].includes(t))
 if(!mime)throw Error()
 const blob=await item.getType(mime)
 if(valid())return importFile(new File([blob],'Clipboard.'+mime.split('/')[1],{type:mime}))
 return
 }
 }else text=await navigator.clipboard.readText()
 if(!valid())return
 if(!text)throw Error()
 if(typeof insertDraft==="function")return insertDraft(text)
 box.focus();box.setRangeText(text,box.selectionStart,box.selectionEnd,'end')
 box.dispatchEvent(new Event('input',{bubbles:true}))
 }catch{
 if(valid()){box.focus();info(isBn()?'লেখার ঘরে চেপে ধরে Paste দিন।':'Long-press the message field and tap Paste, or press Ctrl+V.')}
 }
}
async function enableAlerts(){
 if(!('Notification' in window))return 'In-app reminders only on this device.'
 try{
 let v=Notification.permission
 if(v==='default')v=await Notification.requestPermission()
 return v==='granted'?'Browser notifications allowed. Keep Sheet AI open.':v==='denied'?'Alerts blocked. Allow notifications in site settings. In-app reminders still work.':'Using in-app reminders.'
 }catch{return 'In-app reminders only on this device.'}
}
