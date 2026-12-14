function micHelp(){
 const bn=isBn()
 dialog(bn?'মাইকের অনুমতি':'Microphone access',
 '<ol class="steps">'+(bn?'<li>অ্যাপের ভেতর অনুমতি না এলে লিংকটি Chrome-এ খুলুন।</li><li>Chrome → Settings → Site settings → Microphone থেকে এই সাইটে Allow দিন।</li><li>প্রয়োজনে ফোনের Settings → Apps → Chrome → Permissions → Microphone চালু করুন।</li>':'<li>If the in-app browser has no prompt, open this page in Chrome.</li><li>In Chrome, check Settings → Site settings → Microphone. Allow this site.</li><li>On Android, also check Settings → Apps → Chrome → Permissions → Microphone.</li>')+'</ol>'+
 button('voiceAsk',bn?'আবার চেষ্টা করুন':'Try again','','dark')+button('keyboardVoice',bn?'কিবোর্ড':'Use keyboard')+(mixedAvailable()?button('autoSpeech',bn?'অডিও ফাইল':'Use a recording'):''))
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
