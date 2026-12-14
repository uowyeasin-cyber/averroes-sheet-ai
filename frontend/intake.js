function photoFile(f){return /^image\/(?:png|jpeg|webp|gif|bmp|avif)$/i.test(f.type)||/\.(?:png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)}
function insertDraft(text){
 if(!text)return
 const box=$('msg')
 if(text.length>500000)return info('Paste up to 500,000 characters at a time.')
 if(text.length>12000){
 try{attachSource('Pasted text',text)}catch(e){info(e.message)}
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
async function intake(list){
 const files=Array.from(list)
 if(!files.length)return
 if(busy||aiBusy)return info('Finish the current request first.')
 if(chat().pending)return info('Apply or cancel the preview first.')
 keepVoiceDraft()
 if(files.length>20||files.some(f=>f.size>12000000)||files.reduce((n,f)=>n+f.size,0)>60000000)return info('Choose up to 20 files, 12 MB each, 60 MB total.')
 if(files.length===1)return importFile(files[0])
 if(files.every(photoFile))return scanGroup(files)
 if(files.some(f=>photoFile(f)||f.type.startsWith('audio/')))return info('Choose photos together, audio individually, or multiple documents together.')
 busy=true
 try{
 let combined=''
 for(const f of files){
 info('Reading '+f.name+'…')
 let text
 if(/\.xlsx$/i.test(f.name)){
 if(f.size>5000000)throw Error('Choose a workbook under 5 MB.')
 text=(await readBook(await f.arrayBuffer())).map(r=>r.join('\t')).join('\n')
 }else text=await readDocument(f)
 if(!text.trim())throw Error('No readable text in '+f.name)
 combined+='['+f.name+']\n'+text+'\n\n'
 if(combined.length>500000)throw Error('Split this selection into smaller groups.')
 }
 attachSource(files.length+' documents',combined)
 }catch(e){info(e.message)}finally{busy=false}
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
