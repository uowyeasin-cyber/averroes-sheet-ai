function photoFile(f){return /^image\/(?:png|jpeg|webp|gif|bmp|avif)$/i.test(f.type)||/\.(?:png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)}
function insertDraft(text){
 if(!text)return
 const box=$('msg')
 if(text.length>500000)return info('Paste up to 500,000 characters at a time.')
 if(text.length>12000){
 intake([new File([text],'Pasted text.txt',{type:'text/plain'})])
 return
 }
 const pos=document.activeElement===box?box.selectionStart:box.value.length
 const end=document.activeElement===box?box.selectionEnd:pos
 box.focus()
 box.setRangeText((pos&&pos===box.value.length&&!/\s$/.test(box.value)?'\n':'')+text,pos,end,'end')
 box.dispatchEvent(new Event('input',{bubbles:true}))
}
function keepVoiceDraft(){
 if(rec?.keep)rec.keep()
 else cancelVoice()
}
const queuedFiles=new WeakMap()
let runningIntake=null,sendAfterVoice=null
function renderFiles(){
 const box=$('queuedFiles'),files=queuedFiles.get(chat())||[]
 box.hidden=!files.length
 box.innerHTML=files.map((f,i)=>button('dropFile',esc(f.name.slice(0,36))+' ×',i,'fileChip')).join('')
}
function intake(list){
 const added=Array.from(list)
 if(!added.length)return
 if(busy||aiBusy)return info('Finish the current request first.')
 if(chat().pending)return info('Apply or cancel the preview first.')
 const files=[...(queuedFiles.get(chat())||[]),...added]
 if(files.length>20||files.some(f=>f.size>12000000)||files.reduce((n,f)=>n+f.size,0)>60000000)return info('Choose up to 20 files, 12 MB each, 60 MB total.')
 if(added.some(f=>f.type.startsWith('audio/')||/\.(mp3|wav|m4a|ogg|webm)$/i.test(f.name))){
 if(added.length!==1||rec)return info('Attach one voice recording at a time.')
 return importFile(added[0])
 }
 queuedFiles.set(chat(),files);renderFiles()
 if(!rec){info(isBn()?'প্রশ্ন লিখুন, বলুন বা শুধু পাঠান।':'Ask, dictate or send the files as they are.');$('msg').focus()}
}
function keyLines(text){
 const lines=text.split(/\n/).map(x=>x.trim()).filter(x=>x&&!/^\[Page \d+\]$/.test(x))
 const relevant=lines.filter(x=>/@|(?:\d[\s-]*){5}|\b(?:due|total|date|order|phone|invoice|deadline|price|payment|meeting|contact|address|tax)\b|তারিখ|যোগাযোগ|টাকা|সময়|মোট|ঠিকানা|দাম/i.test(x))
 return [...new Set([lines[0],...relevant,...lines])].filter(Boolean).slice(0,4).map(x=>x.slice(0,120)).join(' · ')
}
async function readOneFile(f,job){
 let text,table,score=100
 if(/\.xlsx$/i.test(f.name)){
 if(f.size>5000000)throw Error('XLSX limit 5 MB')
 table=await readBook(await f.arrayBuffer())
 text=table.map(r=>r.join('\t')).join('\n')
 }else{
 const doc=photoFile(f)?f:await readDocument(f,true)
 if(doc instanceof Blob){
 const bitmap=await createImageBitmap(doc,{imageOrientation:'from-image'})
 if(job.cancelled){bitmap.close();throw Error('Cancelled')}
 const s={silent:true,bitmap,rotation:0,enhance:true,mode:state.photoLang||'ben+eng',text:''}
 scanSession=s
 try{await recognize(s);text=s.text;score=s.score??0}
 finally{if(scanSession===s)scanSession=null;bitmap.close()}
 }else text=doc
 if(/\.(csv|tsv)$/i.test(f.name))table=verifiedTable(text)
 }
 text=text?.trim()
 if(!text||text.includes('\0')||text.includes('\ufffd\ufffd'))throw Error('No readable text')
 const item=receiptRead(text,score,f.name)
 if(table)item.kind='Spreadsheet'
 return {...item,original:photoFile(f)?f:null,table,summary:keyLines(text),weak:score<72}
}
function overview(items,bn){
 const title=bn?'যা পড়েছি':'Here’s what I found'
 return title+'\n\n'+items.map((x,i)=>{
 const line=x.table?(x.table.length-1)+' rows · '+x.table[0].slice(0,8).join(' · '):x.summary
 return (i+1)+'. '+x.file+' · '+x.kind+'\n'+line+(x.weak?'\n⚠ '+(bn?'মূল ছবির সঙ্গে মিলিয়ে নিন।':'Check against the original.'):'')
 }).join('\n\n')+'\n\n'+(bn?'এই তথ্য দিয়ে কী করব?':'What would you like me to do with this information?')
}
function documentAction(s){
 const src=chatSources.get(chat()),items=src?.items
 if(!items)return false
 const convert=tableRequest(s)&&!/columns?|কলাম|^how |কীভাবে|কিভাবে/i.test(s)
 const bn=isBn()
 if(/^(?:summary|summari[sz]e(?: this)?|key points|সারাংশ|মূল তথ্য|কি আছে|কী আছে)[?।]?$/i.test(s)){
 answerChat(s,overview(items,bn));fileSuggestions(src);return true
 }
 if(items.length===1&&items[0].table){
 const b={name:items[0].file.replace(/\.[^.]+$/,''),data:items[0].table}
 if(convert||/^(?:open|preview|open excel|excel|খোলো|এক্সেল)$/i.test(s)){
 if(book())separatePreview(b,s);else stage(b,s)
 return true
 }
 try{const calc=quickMetric(s,b);if(calc){answerChat(s,calc.text);return true}}catch(e){info(e.message);return true}
 }
 if(!src.receipts&&convert){
 try{let b=sourceRows(src);if(book())separatePreview(b,s);else stage(b,s)}catch(e){info(e.message)}
 return true
 }
 if(!src.receipts&&/^(?:excel|এক্সেল|create excel|create a spreadsheet|তালিকা বানাও|file index)$/i.test(s)){
 const b=check({name:'Document register',data:[['Source','Type','Key details','Review'],...items.map(x=>[x.file,x.kind,x.summary,x.weak?'Verify reading':''])]})
 if(book())separatePreview(b,s);else stage(b,s)
 return true
 }
 return false
}
function fileSuggestions(src){
 const bn=isBn(),box=$('clarify')
 box.hidden=false
 box.innerHTML=(src.items.every(x=>x.original)?button('reviewPhotos',bn?'ছবি যাচাই':'Review photos'):'')+button('fileTask','PDF','pdf')+button('fileTask',src.receipts?(bn?'এক্সেল ও অডিট':'Excel + audit'):(src.items.length===1&&src.items[0].table?'Preview sheet':bn?'তথ্যের তালিকা':'File index'),'excel')+(src.receipts?button('fileTask',bn?'মোট':'Total','total'):'')+button('reviewSource',bn?'লেখা দেখুন':'Read text')+button('mic',bn?'নির্দেশ বলুন':'Dictate')
}
async function submitFiles(s){
 const c=chat(),files=queuedFiles.get(c),job={cancelled:false},items=[],failed=[]
 if(!files?.length||busy||aiBusy||c.pending)return
 runningIntake=job;busy=true
 $('stopAI').hidden=false;$('stopAI').textContent=isBn()?'বাতিল':'Cancel'
 $('stopAI').onclick=()=>{job.cancelled=true;job.stop?.();if(scanSession?.silent){scanSession=null;releaseReader()}info('Stopping…')}
 try{
 let size=0
 for(const [i,f] of files.entries()){
 if(job.cancelled||chat()!==c)return
 info((isBn()?'পড়ছি ':'Reading ')+(i+1)+' / '+files.length+' · '+f.name)
 try{
 let timeout
 const unit={cancelled:false};const item=await Promise.race([readOneFile(f,unit),new Promise((_,reject)=>{
 job.stop=()=>{unit.cancelled=true;reject(Error('Cancelled'))}
 timeout=setTimeout(()=>{unit.cancelled=true;if(scanSession?.silent){scanSession=null;releaseReader()}reject(Error('File timed out'))},75000)
 })]).finally(()=>{clearTimeout(timeout);job.stop=null})
 if(size+item.text.length>490000)throw Error('Split this selection')
 size+=item.text.length;items.push(item)
 }catch(e){failed.push(f.name+' — '+e.message)}
 }
 if(job.cancelled||chat()!==c)return
 if(failed.length){info((isBn()?'সব ফাইল পড়া যায়নি। কোনো পরিবর্তন হয়নি। ':'Some files could not be read. Nothing changed. ')+failed.join(' · '));return}
 const prev=chatSources.get(c),all=[...(prev?.items||[]),...items]
 const body=items.map(x=>'['+x.file+']\n'+x.text).join('\n\n')
 attachSource(items.length===1?items[0].file:items.length+' files',body)
 const src=chatSources.get(c)
 if(!prev||prev.items){
 src.items=all;src.current=true
 if(all.every(x=>x.kind==='Receipt'||x.kind==='Invoice'))src.receipts=all
 }
 queuedFiles.delete(c);renderFiles()
 }catch(e){info(e.message);return}
 finally{
 runningIntake=null;busy=false;$('stopAI').hidden=true;$('stopAI').textContent='Cancel AI';$('stopAI').onclick=null
 if(job.cancelled)info('Cancelled · Files kept in draft')
 }
 const src=chatSources.get(c)
 if(!s){
 answerChat(src.name,overview(src.items||items,isBn()))
 if(src.items)fileSuggestions(src)
 }else if($('msg').value.trim()===s)return send()
 else info('Files ready. Send your updated request.')
}
function handlePaste(e){
 if($('modal').open||e.target?.matches?.('input,textarea:not(#msg),[contenteditable=true]'))return
 const data=e.clipboardData
 if(!data)return
 const files=Array.from(data.files||[])
 if(!files.length)for(const item of data.items||[]){const f=item.kind==='file'&&item.getAsFile();if(f)files.push(f)}
 const text=data.getData('text/plain')
 if(text&&text.includes('\t')&&data.types?.includes('text/html')&&files.every(photoFile)){
 e.preventDefault();keepVoiceDraft();return insertDraft(text)
 }
 if(files.length){e.preventDefault();return intake(files)}
 if(text&&(rec||text.length>12000||e.target!==$('msg'))){
 e.preventDefault();keepVoiceDraft();insertDraft(text)
 }
}
