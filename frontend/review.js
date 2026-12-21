// Keep source text and recognition hypotheses out of workbook commands.
// Reject repeated phrases across punctuation and recognition result boundaries.
function loopingSpeech(s){
 const words=s.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]
 for(let n=1;n<=Math.min(12,Math.floor(words.length/4));n++){
 let same=0
 for(let i=n;i<words.length;i++){
 same=words[i]===words[i-n]?same+1:0
 if(same>=n*(n===1?5:3))return true
 }
 }
 return false
}
function voiceNoise(s){
 const t=s.trim(),letters=t.match(/[\p{L}\p{N}\p{M}]/gu)||[]
 return !letters.length||loopingSpeech(t)||/[-–—_]{4,}|([a-z])\1{5,}|\b(\w+)\b(?:\s+\1\b){4,}/i.test(t)||letters.length*2<t.replace(/\s/g,'').length
}
function photoFields(t){
 const lines=digits(t).split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
 let amounts=[],dates=[],company=''
 for(const line of lines){
 let v=line.match(/^(?:grand\s+total|final total|total(?: amount| due| paid| sale| purchase)?|amount paid|amount due|balance due|মোট(?: টাকা)?|সর্বমোট)\s*[:=]?\s*(?:USD\s*\$?|US\$|\$|৳|BDT)?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(?:USD)?\s*$/i)
 if(v)amounts.push(v[1].replaceAll(',',''))
 for(const d of line.matchAll(/\b(?:(\d{4})[-/](\d{1,2})[-/](\d{1,2})|(\d{1,2})[-/](\d{1,2})[-/](\d{4}|\d{2}))\b/g)){
 const year=d[1]||(d[6].length===2?'20':'')+d[6]
 const date=asDate([year,d[2]||d[4],d[3]||d[5]].join('-'))
 if(/\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(line.slice(0,d.index)))continue
 if(date&&+year>=1900&&+year<=new Date().getFullYear()+1&&!/expires?|expiry|valid until/i.test(line.slice(0,d.index)))dates.push(date)
 }
 let c=line.match(/^(?:company|merchant|vendor|কোম্পানি)\s*[:=]\s*(.+)$/i)
 if(c)company=c[1]
 }
 const header=lines.slice(0,5).join(' ')
 const store=header.match(/\b(?:walmart|target|cvs\/pharmacy|walgreens|costco wholesale|the home depot)\b/i)
 if(!company&&store&&lines.slice(0,4).some(l=>l.replace(/^[^a-z]+/i,'').toLowerCase().startsWith(store[0].toLowerCase())))company=store[0]
 else if(!company&&/\balmart\b/i.test(header)&&/save money\.?\s+live better/i.test(header))company='Walmart'
 return {total:new Set(amounts).size===1?amounts[0]:'',date:new Set(dates).size===1?dates[0]:'',company:company||(/^[\p{L}][\p{L}\p{M}\d #&’'./-]{2,60}$/u.test(lines[0]||'')?lines[0]:''),foreign:/৳|€|£|₹|\b(?:BDT|MYR|RM|EUR|GBP|INR|CAD|AUD|SGD|MXN)(?![A-Z])/i.test(t)}
}
function badRead(t,score){
 let lines=t.split('\n').filter(s=>s.trim()),strange=lines.filter(l=>voiceNoise(l)||/[|<>_]{2,}/.test(l)||l.split(/\s+/).filter(s=>s.length===1).length>3)
 return !t.trim()||!Number.isFinite(score)||score<72||strange.length>lines.length*.25
}
function ledgerEntry(b,f){
 if(!f.company.trim()||!asDate(f.date)||!Number.isFinite(cents(f.total))||cents(f.total)<=0||![2,3,4,5].includes(f.type))throw Error('Check the date, company, transaction type and positive amount.')
 let dest=b||{name:'Store transactions',data:[['Date','Company','Type','Amount']]}
 let map=mapping(dest),[di,ci,,,,,ai,ti]=map
 if(di<0||ci<0)throw Error('Select a ledger with Date and Company, or create a new ledger.')
 let row=dest.data[0].map(()=>''),typed=ai>=0&&ti>=0&&map.slice(2,6).every(x=>x<0)
 let at=typed?ai:map[f.type]
 if(at<0||(!typed&&ai>=0&&ti>=0))throw Error('This ledger has no unambiguous column for that transaction. Choose another ledger.')
 row[di]=f.date;row[ci]=f.company.trim();row[at]=(cents(f.total)/100).toFixed(2)
 if(typed)row[ti]=['','','Sales','Cost','Expense','Refund'][f.type]
 else for(let i of map.slice(2,6))if(i>=0&&i!==at)row[i]='0.00'
 if(dest.data.slice(1).some(r=>r[di]===row[di]&&String(r[ci]).toLowerCase()===row[ci].toLowerCase()&&cents(r[at])===cents(row[at])&&(!typed||r[ti]===row[ti])))throw Error('Possible duplicate. Check the existing transaction in this ledger.')
 return check({...dest,data:dest.data.concat([row])})
}
function verifiedTable(t){
 const a=parse(t)
 if(a.length<2||a[0].length<2||a.some(r=>r.length!==a[0].length)||a[0].some(s=>!s.trim()))throw Error('Use a header and two or more columns. Separate columns with commas or tabs, with the same number in each row.')
 return a
}
let reader=null,readerLang='',expiry,scanSession=null
function releaseReader(){clearTimeout(expiry);reader?.terminate();reader=null}
function discardScan(){
 const s=scanSession;if(!s)return
 scanSession=null;s.bitmap?.close();URL.revokeObjectURL(s.url)
 if(s.running){releaseReader();busy=false}
}
async function scanPhoto(file,queue=null){
 cancelVoice()
 const s={queue,url:URL.createObjectURL(file),file,rotation:0,mode:state.photoLang||'eng',text:'',enhance:true,running:false}
 scanSession=s
 dialog(queue?.auto?'Reading photo '+(queue.items.length+1)+' of '+queue.files.length:queue?'Review receipt '+(queue.items.length+1)+' of '+queue.files.length:'Review photo','<div id="scanView"></div>')
 $('modal').addEventListener('close',()=>{if(s===scanSession){if(s.queue)batch=null;info('');discardScan();$('scanView')?.remove()}},{once:true})
 reviewPanel(s)
 try{
 s.bitmap=await createImageBitmap(file,{imageOrientation:'from-image'})
 if(s!==scanSession){s.bitmap.close();return}
 await recognize(s)
 }catch{if(s===scanSession)$('scanStatus').textContent='Could not open this image. Try a PNG or JPEG.'}
}
function reviewPanel(s){
 $('scanView').innerHTML='<div class="photo"><div class="picture"><img alt="Original document" id="sourceImage"></div><div class="row"><button id="zoomPhoto">Zoom</button><button id="rotatePhoto">Rotate</button><button id="contrastPhoto">Enhanced</button></div><small>Processed on this device. The photo is released when you close this window.</small></div><div id="scanDetails"></div>'
 $('sourceImage').src=s.url
 $('zoomPhoto').onclick=()=>$('sourceImage').classList.toggle('large')
 $('rotatePhoto').onclick=()=>{if(!s.running){s.rotation=(s.rotation+90)%360;$('sourceImage').style.rotate=s.rotation+'deg'}}
 $('contrastPhoto').textContent=s.enhance?'Enhanced':'Original'
 $('contrastPhoto').onclick=()=>{if(!s.running){s.enhance=!s.enhance;$('contrastPhoto').textContent=s.enhance?'Enhanced':'Original'}}
 scanText(s)
}
function scanText(s){
 $('scanDetails').innerHTML='<div class="row"><select id="scanLang" aria-label="Photo language"><option value="ben+eng">বাংলা + English</option><option value="eng">English</option><option value="ben">বাংলা</option></select><button id="rescan">Detailed scan</button></div><p id="scanStatus" role="status"></p><label>Recognized text · edit before using<textarea id="scanText" spellcheck="false" rows="9" placeholder="Text from your photo will appear here"></textarea></label><small id="suggestScan"></small><div class="row"><button class="dark" id="toLedger">Record transaction</button><button id="toTable">Create table</button><button id="copyRead">Copy text</button></div><small id="scanError" role="alert"></small>'
 if(!s.queue){
 const ask=document.createElement('button');ask.textContent='Ask, rewrite or check';ask.onclick=()=>{if(!s.text.trim()||s.running)return;try{const old=chatSources.get(chat());attachSource(s.file.name,s.text);if(!old||old.receipts)chatSources.get(chat()).receipts=[...(old?.receipts||[]),receiptRead(s.text,s.score,s.file.name)];discardScan();closeDlg()}catch(e){$('scanError').textContent=e.message}};$('copyRead').after(ask)
 }
 $('scanLang').value=s.mode;$('scanText').value=s.text
 $('rescan').onclick=()=>{if(!s.bitmap||s.running)return;if(s.edited&&!confirm('Replace your corrections with a fresh reading?'))return;s.mode=$('scanLang').value;s.detail=true;recognize(s)}
 $('scanText').oninput=()=>{s.text=$('scanText').value;s.edited=true;scanSuggestions(s)}
 if(s.queue?.auto){$('toLedger').parentElement.hidden=true;$('scanDetails').inert=true}
 if(s.queue){$('toLedger').textContent='Review receipt details';$('toTable').removeAttribute('class');$('toTable').style.display='none'}
 $('toLedger').onclick=()=>s.queue?reviewReceipt(s):transactionForm(s)
 $('copyRead').onclick=async()=>{try{await navigator.clipboard.writeText(s.text);$('copyRead').textContent='Copied'}catch{$('scanText').select()}}
 $('toTable').onclick=()=>{try{let data=verifiedTable(s.text);previewPhoto(-1,check({name:'Photo table',data}),'Reviewed table from photo')}catch(e){$('scanError').textContent=e.message}}
 scanSuggestions(s)
}
function scanSuggestions(s){
 const text=s.text.trim(),weak=badRead(text,s.score)
 $('scanStatus').textContent=s.running?'Reading photo…':weak?'Unclear reading. Check the original, correct the text or retry with a different language.':'Check names, dates and totals against the photo.'
 $('scanStatus').className=weak?'notice':''
 for(let id of ['rescan','scanLang','scanText','rotatePhoto','contrastPhoto'])$(id).disabled=s.running
 for(let id of ['toLedger','toTable','copyRead'])$(id).disabled=s.running||(!text&&!(s.queue&&id==='toLedger'))
 let tip='No spreadsheet will change until you choose an action and apply it.'
 if(text&&!s.running){
 if(typeof receiptRead==='function'){const d=receiptRead(text,s.score,s.file.name);tip=[d.kind,d.company,d.date,d.total,...(d.kind==='Receipt'||d.kind==='Invoice'?d.flags:[])].filter(Boolean).join(' · ')}
 else if(photoFields(text).total)tip='A total was found. Review it as a transaction or copy the text.'
 else try{verifiedTable(text);tip='Rows and columns detected. Preview a new table.'}catch{tip='You can copy the text or enter the verified fields in a ledger.'}
 }
 $('suggestScan').textContent=tip
}
async function recognize(s){
 const attempt=s.attempt=(s.attempt||0)+1
 s.running=true;if(!s.silent)scanSuggestions(s);clearTimeout(expiry)
 const watchdog=setTimeout(()=>{
 if(scanSession===s&&s.attempt===attempt&&s.running){s.attempt++;releaseReader();s.running=false;if(s.silent)return;scanSuggestions(s);$('scanError').textContent='Scan timed out. Close and retry with a smaller photo.';busy=false}
 },60000)
 try{
 if(location.protocol==='file:')throw Error('Use the Chrome extension or hosted app to read photos.')
 const source=s.bitmap,side=Math.max(source.width,source.height),scale=Math.min(s.detail?3:1.6,(s.detail?2600:1600)/side)
 let w=Math.round(source.width*scale),h=Math.round(source.height*scale),cv=document.createElement('canvas')
 cv.width=s.rotation%180?h:w;cv.height=s.rotation%180?w:h
 const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height)
 ctx.translate(cv.width/2,cv.height/2);ctx.rotate(s.rotation*Math.PI/180);ctx.drawImage(source,-w/2,-h/2,w,h)
 if(s.enhance){
 const pix=ctx.getImageData(0,0,cv.width,cv.height),a=pix.data
 let total=0
 for(let i=0;i<a.length;i+=64)total+=a[i+1]
 let dark=total/(a.length/64)<115
 for(let i=0;i<a.length;i+=4){let g=(a[i]*.299+a[i+1]*.587+a[i+2]*.114);a[i]=a[i+1]=a[i+2]=((dark?255-g:g)-128)*1.25+128}
 ctx.putImageData(pix,0,0)
 }
 if(!reader||readerLang!==s.mode){
 releaseReader();let root=new URL('./ocr/',location.href).href
 let wr=await Tesseract.createWorker(s.mode,1,{workerPath:root+'worker.min.js',corePath:root+'tesseract-core-lstm.wasm.js',langPath:root,workerBlobURL:false,logger:p=>{if(scanSession?.running&&$('scanStatus'))$('scanStatus').textContent=p.status+' · '+Math.round(p.progress*100)+'%'}})
 if(s!==scanSession||s.attempt!==attempt){wr.terminate();return}
 reader=wr;readerLang=s.mode
 }
 await reader.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'})
 if(s!==scanSession||s.attempt!==attempt)return
 let result=(await reader.recognize(cv)).data
 if(s!==scanSession||s.attempt!==attempt)return
 const weak=badRead(result.text,result.confidence)
 const missingTotal=/subtotal|sales tax|receipt/i.test(result.text)&&!photoFields(result.text).total
 if((weak||missingTotal)&&!s.detail){
 if(!s.silent)$('scanStatus').textContent='Checking a second layout…'
 await reader.setParameters({tessedit_pageseg_mode:'11'})
 if(s!==scanSession||s.attempt!==attempt)return
 const alt=(await reader.recognize(cv)).data
 if(s!==scanSession||s.attempt!==attempt)return
 if(alt.text.trim()&&(alt.confidence>result.confidence&&weak||missingTotal&&photoFields(alt.text).total&&alt.confidence>=72)&&(!badRead(alt.text,alt.confidence)||alt.text.trim().length>=result.text.trim().length*.65))result=alt
 }
 s.text=result.text.trim();s.score=result.confidence;s.edited=false
 if(!s.silent){$('scanText').value=s.text;$('scanError').textContent=''}
 }catch(e){if(scanSession===s&&s.attempt===attempt){releaseReader();if(s.silent)return;$('scanError').textContent=location.protocol==='file:'?e.message:'Reading failed. Retry with a clearer crop or a single language.'}}
 finally{clearTimeout(watchdog);if(s===scanSession&&s.attempt===attempt){s.running=false;if(!s.silent)scanSuggestions(s);expiry=setTimeout(releaseReader,120000)}}
}
function previewPhoto(id,b,label){
 if(id!==-1&&state.chats[id].pending)throw Error('This workbook already has a preview. Finish it first.')
 if(id===-1){state.chats.push(fresh());id=state.chats.length-1}
 discardScan();openChat(id);let previous=chat().text;stage(b,label);if(previous)draft(previous)
}
function transactionForm(s){
 const f=photoFields(s.text)
 const choices=state.chats.flatMap((c,i)=>{let b=c.versions[c.pos];return b&&mapping(b).slice(0,2).every(x=>x>=0)?['<option value="'+i+'" '+(c.pending?'disabled':'')+'>'+esc(b.name)+' · #'+(i+1)+(c.pending?' · pending':'')+'</option>']:[]})
 $('scanDetails').innerHTML='<button id="backScan">← Review text</button><h3>Verify transaction</h3><form id="trans"><label>Destination workbook<select id="dest"><option value="-1">New transaction ledger</option>'+choices.join('')+'</select></label><label>Company<input id="companyName" required maxlength="120" list="vendors"></label><datalist id="vendors"></datalist><label>Date<input type="date" id="transDate" required></label><label>Type<select id="kind" required><option value="">Choose type</option><option value="2">Sale</option><option value="4">Operating expense</option><option value="3">Direct cost</option><option value="5">Refund</option></select></label><label>Amount · USD<input id="totalRead" inputmode="decimal" required></label><small id="transError"></small><label><input required type="checkbox" style="width:auto"> I verified the amount, date and destination.</label><button class="dark">Preview entry</button></form>'
 $('backScan').onclick=()=>scanText(s)
 function vendors(){let c=state.chats[+$('dest').value],b=c?.versions[c.pos];$('vendors').innerHTML=b?[...new Set(b.data.slice(1).map(r=>r[mapping(b)[1]]))].map(n=>'<option value="'+esc(n)+'"></option>').join(''):''}
 $('dest').onchange=vendors;vendors()
 if(!badRead(s.text,s.score)){$('companyName').value=f.company;$('transDate').value=f.date;if(!f.foreign)$('totalRead').value=f.total}
 $('transError').textContent=f.foreign?'A different currency may be present. Enter only a verified USD amount.':badRead(s.text,s.score)?'Low confidence. Fill these fields from the original.':''
 $('trans').onsubmit=e=>{
 e.preventDefault()
 try{let id=+$('dest').value,c=state.chats[id],b=c?.versions[c.pos]
 let next=ledgerEntry(b,{date:$('transDate').value,company:$('companyName').value,type:+$('kind').value,total:digits($('totalRead').value)})
 previewPhoto(id,next,'Reviewed transaction · '+$('companyName').value)}catch(err){$('transError').textContent=err.message}
 }
}
function looksLikeRequest(s){return /\b(?:excel|spreadsheet|workbook|sheet|create|make)\b|এক্সেল|শিট|তৈরি|বানাও/i.test(s)}
function assistRequest(s){
 const bn=isBn()
 dialog(bn?'কী তৈরি করতে চান?':'What would you like to create?','<p>'+esc(s)+'</p><small>'+(bn?'নিচ থেকে বেছে নিন। প্রয়োগের আগে কলাম বদলাতে পারবেন।':'Choose a starting point. Review the columns before applying.')+'</small><div id="suggestTypes"></div><button id="revise">'+(bn?'নির্দেশ ঠিক করুন':'Edit instruction')+'</button>')
 const types=[['Expenses','Date, Company, Expenses, Notes','খরচের খাতা'],['Sales','Date, Company, Sales, Refunds','বিক্রির খাতা'],['Business ledger','Date, Company, Sales, Cost, Expenses, Refunds, Time','ব্যবসার হিসাব'],['Inventory','Product, Quantity, Unit cost','স্টক']]
 types.forEach(([name,columns,label])=>{
 let btn=document.createElement('button');btn.innerHTML='<div>'+(bn?label:name)+'<small>'+columns+'</small></div>'
 btn.onclick=()=>{closeDlg();if(book()){state.chats.push(fresh());openChat(state.chats.length-1)}draft('Create '+name+' with columns '+columns)}
 $('suggestTypes').append(btn)
 })
 $('revise').onclick=()=>{closeDlg();draft(s)}
}
function cancelVoice(){fallbackVersion++;rec?.cancel()}
let fallbackVersion=0
function keyboardVoice(){
 fallbackVersion++
 cancelVoice()
 $('voiceFallback').hidden=true
 $('msg').focus()
 info(state.lang==='bn-BD'?'ফোনের কিবোর্ডে মাইক চাপুন অথবা টাইপ করুন।':'Tap the microphone on your keyboard, or type.')
}
function micRestricted(){
 const policy=globalThis.document?.permissionsPolicy||globalThis.document?.featurePolicy
 try{return policy?.allowsFeature?.('microphone')===false}catch{return false}
}
function voiceFallback(message){
 const version=++fallbackVersion,bn=state.lang==='bn-BD'||isBn()
 $('keyboardVoice').hidden=true
 $('keyboardVoice').textContent=bn?'কিবোর্ডের মাইক':'Use keyboard mic'
 $('localMic').hidden=true
 const restricted=micRestricted()
 if(restricted)message=bn?'এই উইন্ডোতে মাইক বন্ধ। Chrome-এ খুলুন।':'This window blocks the mic. Open in Chrome.'
 if(!restricted&&state.lang!=='auto'&&typeof MediaRecorder!=='undefined'&&navigator.mediaDevices?.getUserMedia&&navigator.permissions?.query&&mixedAvailable()){
 const current=chat()
 navigator.permissions.query({name:'microphone'}).then(p=>{
 if(version!==fallbackVersion||current!==chat()||rec||$('voiceFallback').hidden||p.state==='denied')return
 if(p.state==='prompt'||p.state==='granted'){
 $('localMic').textContent=bn?'Auto মাইক · ~১০০ MB':'Auto mic · ~100 MB'
 $('localMic').hidden=false
 }
 }).catch(()=>{})
 }
 info(message)
 $('voiceFallback').hidden=false
 $('helpMic').hidden=!(restricted||/blocked|allow|permission|অনুমতি|মাইক বন্ধ/i.test(message))
 $('helpMic').textContent=bn?'অনুমতি':'Permissions'
 if(typeof micLink==='function')micLink(bn,restricted||/blocked|allow|permission|অনুমতি|মাইক বন্ধ/i.test(message))
}
// If browser dictation fails, keep the same utterance for local transcription.
// Only open the backup stream after a grant. No second permission prompt.
let preferRecorder=false
function canRecordVoice(){
 return typeof MediaRecorder!=='undefined'&&navigator.mediaDevices?.getUserMedia&&typeof mixedAvailable==='function'&&mixedAvailable()
}
function voiceBackup(){
 let recorder,stream,closed=false
 const chunks=[]
 const release=()=>stream?.getTracks().forEach(t=>t.stop())
 async function start(){
 try{
 if(!canRecordVoice()||!navigator.permissions?.query)return
 const permission=await navigator.permissions.query({name:'microphone'})
 if(closed||permission.state!=='granted')return
 stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}})
 if(closed)return release()
 recorder=new MediaRecorder(stream,{audioBitsPerSecond:64000})
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 recorder.onerror=release
 recorder.start()
 }catch{release()}
 }
 function finish(recover){
 closed=true
 try{
 if(recorder?.state!=='recording')return false
 if(recover)recorder.onstop=()=>recover(new Blob(chunks,{type:recorder.mimeType}))
 recorder.stop()
 return !!recover
 }catch{return false}finally{release()}
 }
 return {start,finish}
}
function captureVoice(){
 if(rec)return rec.stop()
 window.clearRetryClip?.()
 fallbackVersion++
 if(micRestricted())return voiceFallback('')
 if($('lang').value==='cloud'&&typeof voiceAccount!=='undefined'&&voiceAccount)return captureMixed(null,voiceAccount)
 if(state.lang==='auto')return captureMixed()

 const bn=state.lang==='bn-BD',R=window.SpeechRecognition||window.webkitSpeechRecognition
 if((preferRecorder||!R)&&canRecordVoice())return captureMixed(null,null,bn?'bn':'en')
 const backup=voiceBackup()
 const failed=bn?'মাইক চালু হয়নি। কিবোর্ডের মাইক ব্যবহার করুন।':'Voice unavailable here. Try your keyboard mic or open the site in Chrome.'
 const silent=bn?'কথা ধরা পড়েনি। মাইক চাপুন, আবার বলুন।':'No words detected. Tap the mic to retry.'
 let r
 try{r=new R()}catch{return canRecordVoice()?captureMixed(null,null,bn?'bn':'en'):voiceFallback(failed)}
 const active=chat(),source=state,box=$('msg'),original=box.value,oldHeight=box.style.height
 let heard='',prefix='',timer,stopping=false,done=false,continuing=false,lastResult=0,roundText=''
 const session={keep:()=>finish(true,'',false),cancel:()=>finish(false),stop(){
 if(stopping)return finish(true)
 stopping=true
 info(bn?'লেখা নিচ্ছি…':'Finishing…')
 arm(1200)
 try{r.stop()}catch{finish(true)}
 }}
 function arm(ms){
 clearTimeout(timer)
 timer=setTimeout(()=>finish(true,heard?'':silent),ms)
 }
 function finish(keep,message='',retry=true){
 if(done||rec!==session)return
 done=true;clearTimeout(timer);rec=null
 box.readOnly=false;$('lang').disabled=false;$('mic').classList.remove('on')
 $('mic').title='Dictate';$('voiceBar').hidden=true
 try{r.abort()}catch{}
 const rescue=keep&&retry&&!heard&&source===state&&active===chat()&&canRecordVoice()
 if(rescue)preferRecorder=true
 const submit=typeof sendAfterVoice!=='undefined'&&sendAfterVoice===session
 const version=fallbackVersion
 const recovering=backup.finish(rescue?clip=>{
 if(version!==fallbackVersion||source!==state||active!==chat()||rec||busy||box.value!==original)return
 if(clip.size>0){
 captureMixed(clip,null,bn?'bn':'en')
 if(submit&&rec&&typeof sendAfterVoice!=='undefined')sendAfterVoice=rec
 }
 else info(silent)
 }:null)
 if(active!==chat()||source!==state)return
 box.value=original;box.style.height=oldHeight;info('')
 if(submit)sendAfterVoice=null
 if(!keep)return
 if(loopingSpeech(heard))return voiceFallback(bn?'একই কথা বারবার এসেছে। আবার বলুন।':'Repeated speech ignored. Your draft is unchanged.')
 if(recovering)return info(bn?'রেকর্ডিং থেকে লেখা নিচ্ছি…':'Reading recording…')
 if(rescue)return info(bn?'আবার মাইক চাপুন। এবার ডিভাইসে লেখা হবে।':'Tap the mic again for on-device transcription.')
 if(!heard)return voiceFallback(message||silent)
 box.value=[original.trimEnd(),heard].filter(Boolean).join(' ')
 box.dispatchEvent(new Event('input',{bubbles:true}))
 info(message)
 if(submit&&!message)queueMicrotask(()=>{if(chat()===active&&!rec)send()})
 }
 rec=session
 $('voiceFallback').hidden=true;$('voiceBar').hidden=false
 $('finishVoice').textContent=bn?'শেষ করুন':'Done'
 $('cancelVoice').textContent=bn?'বাতিল':'Cancel'
 $('mic').title=bn?'শেষ করুন':'Finish dictation'
 $('mic').classList.add('on');box.readOnly=true
 window.dismissHint?.()
 info(bn?'মাইক চালু হচ্ছে…':'Starting microphone…')
 arm(12000)
 try{
 r.lang=state.lang;r.maxAlternatives=3;r.continuous=true;r.interimResults=true
 r.onstart=()=>{
 if(done||stopping)return
 if(!continuing)backup.start()
 info(bn?'মাইক চালু · কথা বলুন':'Mic on · Speak now')
 arm(continuing?5000:12000)
 }
 r.onresult=e=>{
 if(done)return
 if(active!==chat()||source!==state)return session.cancel()
 let parts=[]
 const reviewRepeat=()=>finish(true,bn?'একই কথা বারবার এসেছে। লেখাটি মিলিয়ে নিন।':'Repetition detected. Review the draft before sending.',false)
 for(let i=0;i<e.results.length;i++){
 const options=Array.from(e.results[i]).filter(x=>!voiceNoise(x.transcript))
 if(!options.length&&e.results[i].isFinal&&Array.from(e.results[i]).some(x=>loopingSpeech(x.transcript)))return reviewRepeat()
 // Keep the top hypothesis even in bilingual mode. Never swap numbers based on script.
 if(options.length)parts.push(options[0].transcript.trim())
 }
 if(!parts.length)return
 if(roundText===parts.join(' '))return
 roundText=parts.join(' ')
 lastResult=Date.now()
 const candidate=[prefix,roundText].filter(Boolean).join(' ')
 if(loopingSpeech(candidate))return reviewRepeat()
 heard=candidate
 box.value=[original.trimEnd(),heard].filter(Boolean).join(' ')
 if(box.scrollHeight>box.clientHeight){box.style.height=box.scrollHeight+'px';box.scrollTop=box.scrollHeight}
 if(!stopping){
 info(bn?'শুনছি · বাংলা':'Listening · English')
 arm(5000)
 }
 }
 r.onspeechend=()=>{if(!done&&!stopping&&heard)arm(5000)}
 r.onerror=e=>{
 const reason={
 'not-allowed':bn?'মাইকের অনুমতি দিন।':'Allow microphone access.',
 'audio-capture':bn?'মাইক পাওয়া যায়নি।':'No microphone available.',
 'no-speech':silent,
 network:bn?'ভয়েস সার্ভিসে সংযোগ হয়নি।':'Speech service could not connect. Try keyboard dictation.'
 }[e.error]||failed
 finish(true,heard?(bn?'আংশিক লেখা এসেছে। মিলিয়ে নিন।':'Partial dictation. Review before sending.'):reason,!['not-allowed','audio-capture'].includes(e.error))
 }
 r.onspeechstart=()=>{if(!done&&!stopping){info(bn?'শব্দ পাচ্ছি…':'Sound detected…');arm(45000)}}
 r.onend=()=>{
 if(done)return
 if(!stopping&&roundText&&Date.now()-lastResult<5000&&active===chat()&&source===state){
 prefix=heard;roundText='';continuing=true
 try{r.start();arm(5000);return}catch{}
 }
 finish(true)
 }
 // SpeechRecognition requests its own microphone access on this tap.
 arm(8000)
 r.start()
 }catch{finish(true,failed)}
}
function inputSettings(){
 const bn=isBn()
 dialog(bn?'ভয়েস ও ছবি':'Voice & photos','<div class="permission"><label>'+(bn?'কথার ভাষা':'Voice language')+'<select id="speech">'+(mixedAvailable()?'<option value="auto">Auto · বাংলা + English</option>':'')+'<option value="en-US">English</option><option value="bn-BD">বাংলা</option></select></label><small>'+(bn?'Auto ডিভাইসেই কাজ করে। লাইভ ভয়েস ব্রাউজারের স্পিচ সার্ভিস ব্যবহার করতে পারে।':'Auto runs locally. Live dictation may use your browser’s speech service.')+'</small></div><div class="permission"><label>'+(bn?'ছবির ভাষা':'Photo language')+'<select id="photoMode"><option value="ben+eng">বাংলা + English</option><option value="eng">English</option><option value="ben">বাংলা</option></select></label></div><button id="applySettings" class="dark">'+(bn?'সেভ করুন':'Save')+'</button><button data-a="settings">← '+(bn?'সেটিংস':'Settings')+'</button>')
 $('speech').value=state.lang;$('photoMode').value=state.photoLang||'eng'
 $('applySettings').onclick=()=>{state.lang=$('speech').value;state.photoLang=$('photoMode').value;$('lang').value=state.lang;updateVoiceNotice();save();settings()}
}
