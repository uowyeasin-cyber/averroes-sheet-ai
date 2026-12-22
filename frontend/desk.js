const $=id=>document.getElementById(id),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('"','&quot;')
const icons={chart:'M10 3A9 9 0 1 0 21 14H10ZM14 2V10H22A9 9 0 0 0 14 2Z',shield:'M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6ZM8 12L11 15L16 9',menu:'M3 4H21V20H3ZM9 4V20',logo:'M3 4H21V20H3ZM3 10H21M9 10V20M15 10V20',new:'M12 4H4V20H20V12M10 14L11 10L19 2L22 5L14 13Z',plus:'M12 4V20M4 12H20',mic:'M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5 10A7 7 0 0 0 19 10M12 17V22M9 22H15',clock:'M3 10A9 9 0 1 1 4 17M3 4V10H9M12 7V12L16 14',gear:'M3 6H10M15 6H21M3 18H6M11 18H21M10 3H15V9H10ZM6 15H11V21H6Z',down:'M12 3V16M6 10L12 16L18 10M4 16V21H20V16',up:'M12 20V4M5 11L12 4L19 11',file:'M5 2H15L20 7V22H5ZM14 2V8H20M9 13H16M9 17H14'}
const icon=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(e=>{e.innerHTML=icon(e.dataset.i);if(e.title)e.setAttribute('aria-label',e.title)})
const identity=document.querySelector?.('meta[name="sheet-user"]')
let key='sheetDesk3' ,email='',state,rec,busy=false
const fresh=()=>({name:'New chat',events:[],versions:[],pos:-1,text:'',links:[]}),chat=()=>state.chats[state.id],book=()=>chat().versions[chat().pos],now=()=>new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
function load(){disconnectSpeech();resetAI();let data,corrupt=false;try{data=JSON.parse((deviceDB?deviceRecord:null)||readSafe(key)||'null');if(data&&(!Array.isArray(data.chats)||!data.chats[data.id]||!data.chats.every(c=>['events','versions','links'].every(k=>Array.isArray(c[k])))))throw Error()}catch{corrupt=true;data=null;info('Saved data could not be read. Open a backup before saving.')}state=data?.chats?.[data.id]?data:{chats:[fresh()],id:0,name:'',theme:true,lang:window.SpeechRecognition||window.webkitSpeechRecognition?'live':mixedAvailable()&&typeof MediaRecorder!=='undefined'?'auto':'en-US',memory:true,quotes:true};if(!state.simpleHome){state.simpleHome=true;state.quotes=false}if(!state.appearance){state.theme=true;state.appearance=2}remember=!deviceUnavailable&&!corrupt&&(readSafe(key+'.access')==='yes'||(!readSafe(key+'.access')&&(!!deviceDB||!!readSafe(key))));$('lang').value=state.lang;draw()}
let saveTimer
function scheduleDraftSave(){
 clearTimeout(saveTimer)
 if(remember||window.queueSync)saveTimer=setTimeout(save,350)
}
window.addEventListener('pagehide',()=>{if(state&&remember)save()})
function save(){
 window.queueSync?.()
 clearTimeout(saveTimer)
 if(window.queueSync)$('note').textContent='Sync active · Keep this tab open while saving'
 if(!remember){if(!window.queueSync)$('note').textContent='Session only · Enable saving in Access & storage';return}
 if(deviceDB)return flushDevice()
 try{localStorage.setItem(key,JSON.stringify(state));$('note').textContent='Saved on this device · Review amounts before use'}catch{$('note').textContent='Storage full or blocked · Download now'}
}
const info=t=>{$('clarify').hidden=true;$('status').textContent=t}
function log(label,text='',more={}){chat().events.push({label,text,at:Date.now(),time:now(),date:new Date().toLocaleDateString(),...more});scheduleDraftSave()}
const button=(a,t,i='',cl='')=>'<button class="'+cl+'" data-a="'+a+'" data-id="'+i+'">'+t+'</button>'
function dialog(title,content){$('modal').innerHTML='<div class="row"><h3>'+esc(title)+'</h3>'+button('close','✕')+'</div>'+content;$('modal').showModal()}
function closeDlg(){$('modal').close()}
function ask(label,value,done){dialog(label,'<form id="ask"><input id="value" required maxlength="150" aria-label="Value" value="'+esc(value)+'"><button class="dark">Continue</button></form>');$('value').select();$('ask').onsubmit=e=>{e.preventDefault();let v=$('value').value.trim();if(v){closeDlg();done(v)}}}
let pageIndex=0,lastGrid
function grid(b,old,page=0){
 const count=Math.max(1,Math.ceil((b.data.length-1)/50))
 const index=Math.max(0,Math.min(count-1,page)),first=1+index*50
 const nav=count>1?'<div class="row pager">'+button('turnPage','‹',Math.max(0,index-1))+'<span>Page '+(index+1)+' of '+count+'</span>'+button('turnPage','›',Math.min(count-1,index+1))+'</div>':''
 let n=Math.max(...b.data.map(r=>r.length)),s='<table><tr><th></th>'+Array.from({length:n},(_,i)=>'<th>'+col(i)+'</th>').join('')+'</tr>'
 ;[b.data[0],...b.data.slice(first,first+50)].forEach((r,i)=>{let y=i?i+first-1:0;s+='<tr><th>'+(y+1)+'</th>';for(let x=0;x<n;x++)s+='<td tabindex="0" data-a="cell" data-id="'+x+','+y+'" class="'+(old&&old.data[y]?.[x]!==r[x]?'changed':'')+'">'+esc(r[x])+'</td>';s+='</tr>'})
 return '<div class="scroll">'+s+'</table></div>'+nav
}
function draw(){
 sourceBadge();renderFiles()
 $('clarify').hidden=true
 let c=chat(),b=book(),p=c.pending,show=p?.b||b,empty=!show&&!c.events.length
 if(show!==lastGrid){pageIndex=0;lastGrid=show}
 document.body.classList.toggle('night',state.theme);document.body.classList.toggle('empty',empty)
 $('profile').innerHTML='<b>'+esc((state.name||email||'G')[0].toUpperCase())+'</b><div>'+esc(state.name||signedProfile?.email||'My profile')+'<small>Free · '+(identity?'My account':email?'Chrome profile':'Local')+'</small></div>'
 $('title').textContent=c.name;$('recent').innerHTML=state.chats.map((v,i)=>button('open',esc(v.name),i,state.id===i?'selected':'')).reverse().join('')
 updateVoiceNotice();$('msg').value=c.text;fitDraft();window.refreshHint?.();$('export').hidden=!b;$('export').style.display=b?'':'none';$('export').disabled=!!p
 welcomeScreen(empty)
 $('ideas').replaceChildren?.()
 $('thread').innerHTML=c.links.map(i=>button('open','↗ '+esc(state.chats[i].name),i,'pill')).join('')+c.events.slice(-60).map((e,j)=>e.label==='Answer'?'<div class="chatReply">'+esc(e.text)+'</div>':e.label==='Command'?'<div class="bubble">'+esc(e.text)+'</div><div class="meta">'+esc(e.time)+button('reuse','Edit & resend',c.events.indexOf(e))+'</div>':'<p>'+esc(e.label)+' <small>'+esc(e.time)+'</small></p>').join('')+
 (show?'<div class="card"><div class="row"><b>'+esc(show.name)+'.xlsx</b><span class="space"></span><small>'+Math.max(0,show.data.length-1)+' rows · '+(p?'Preview':remember?'Applied':'Session')+'</small></div>'+grid(show,p&&b,pageIndex)+'<div class="actions">'+(paneReady?button('liveHere','Write at selection','','dark')+button('liveEnd','Append below'):'')+(p?(paneReady?button('liveNew','Create Excel worksheet'):'')+button('apply',paneReady?'Keep local copy':'Apply changes','','dark')+button('discard','Cancel'):(paneReady?button('writeExcel','Write new worksheet','','dark'):'')+button('undo','Undo')+button('redo','Redo')+button('copy','Copy table')+button('history','Versions'))+'<small>Click a cell to edit</small></div></div>':'')
 $('area').scrollTop=$('area').scrollHeight;save()
}
function stage(b,cmd){
 check(b)
 let c=chat()
 const prior=book()
 if(prior&&b.data.length>50){
 const first=b.data.findIndex((r,i)=>!prior.data[i]||r.some((v,j)=>v!==prior.data[i][j]))
 lastGrid=b;pageIndex=Math.max(0,Math.floor((first-1)/50))
 }
 if(!c.versions.length&&c.name==='New chat')c.name=b.name.slice(0,48)
 log('Command',cmd);c.text='';c.pending={b:check(b),cmd};info('');draw()
}
function fitDraft(){
 const box=$('msg')
 if(!box?.style||!box.scrollHeight)return
 box.style.height='auto';box.style.height=Math.min(170,box.scrollHeight)+'px'
}
function send(){
 if(rec||busy||aiBusy)return
 let c=chat(),s=$('msg').value.trim()
 if(!/[\n\t]/.test(s)&&loopingSpeech(s)&&!/^\s*(?:add row|append|create .+ columns?) /i.test(s))return info(isBn()?'একই কথা বারবার এসেছে। লেখাটি ঠিক করে পাঠান।':'Repeated phrase detected. Check the draft before sending.')
 if(queuedFiles.has(c)){detectLanguage(s);return submitFiles(s)}if(!s){if(chatSources.has(c))info('Ask a question about the attachment.');return}detectLanguage(s);scheduleDraftSave();if($('greeting'))showSlide();
 info('')
 if(!c.pending&&!/[\t\n]/.test(s)){
 const quick=instantSheet(s)
 if(quick){
 const src=chatSources.get(c)
 if(src?.current!==false&&src?.items?.length){
 if(paneReady)return writeLive(s,{newTab:true})
 try{
 if(src.receipts)return receiptCommand('excel')
 const b=sourceRows(src,s)
 return book()?separatePreview(b,s):stage(b,s)
 }catch(e){return info(e.message)}
 }
 if(!src||src.current===false){
 if(paneReady)return writeLive(s,{newTab:true,blank:true,name:quick.name,data:quick.custom?quick.data:undefined})
 return book()?separatePreview(quick,s):stage(quick,s)
 }
 }
 }
 const output=sheetOutput(s)
 if(output&&(!chatSources.get(c)?.current||output.selection||/sheet|শিট|selection|share|png|photo|image/i.test(s)))return exportSheet(s,output)
 if(paneReady){
 s=normalizeVoiceOrder(s)
 const field=fieldOrder(s)
 if(field)return editField(s,field)
 if(!c.pending&&chatSources.get(c)?.items?.length&&batchOrder(s))return startEntries(s)
 const format=formatRequest(s)
 if(format)return formatLive(s,format)
 
 const dest=excelDestination(s)
 if(dest)return writeLive(s,dest)
 }
 if(!c.pending&&s.includes('\n')&&!chatSources.has(c)){
 const lines=s.split('\n'),cmd=lines.at(-1).trim()
 if(/^(?:make a pdf|pdf|export pdf|download pdf|create excel|excel|পিডিএফ বানাও|এক্সেল বানাও)$/i.test(cmd)){
 const body=lines.slice(0,-1).join('\n').trim()
 try{
 attachSource('Pasted text',body)
 const src=chatSources.get(c);src.current=true
 let table;try{table=verifiedTable(body)}catch{}
 src.items=[{file:src.name,text:body,table,kind:table?'Spreadsheet':'Text',summary:keyLines(body)}]
 s=cmd
 }catch(e){return info(e.message)}
 }
 }
 if(!c.pending&&!/[\r\n]/.test(s)){
 const rows=rowRequest(s)
 if(rows&&(paneReady||window.Office||rows.op==='delete'))return executeRows(s,rows)
 if(paneReady){
 const order=rangeOrder(s)
 if(order)return rangeCommand(s,{...order,live:true})
 if(inspectCells(s)?.value!==undefined)return workRequest('Active sheet: '+s)
 }
 }
 if(!/[\n\t]/.test(s))s=spokenRequest(s)
 if(!c.pending&&paneReady){
 const rows=rowRequest(s);if(rows)return executeRows(s,rows)
 const dest=excelDestination(s)
 if(dest)return writeLive(s,dest)
 const order=rangeOrder(s)
 if(order)return rangeCommand(s,{...order,live:true})
 if(inspectCells(s)&&(!chatSources.get(c)?.current||inspectCells(s).value!==undefined))return workRequest('Active sheet: '+s)
 }
 if(!c.pending&&book()&&chatSources.get(c)?.current===false&&inspectCells(s)?.value!==undefined){
 try{return stage(run(s,book()),s)}catch(e){return info(e.message)}
 }
 if(!c.pending){
 const order=rangeOrder(s)
 if(order&&(order.live||!chatSources.get(c)?.current))return rangeCommand(s,order)
 }
 if(!c.pending&&entryIntent(s))return startEntries(s)
 if(!c.pending&&workIntent(s))return workRequest(s)
 if(!c.pending){try{if(documentAction(s))return}catch(e){return info(e.message)}}
 if(excelIntent(s)&&!chatSources.has(c))return excelAction(excelIntent(s))
 if(!c.pending&&!chatSources.has(c)&&smartCommand(s))return
 if(!c.pending&&!paneReady&&!chatSources.has(c)&&/^(?:make|create|new) .+ columns? |^(?:append|add row|add column|rename file) |নামে.*কলাম/i.test(s)){try{return stage(run(s,book()),s)}catch(e){return info(e.message)}}
 if(!c.pending&&typeof receiptCommand==="function"&&receiptCommand(s))return
 if(paneReady&&!c.pending&&!question(s)&&/^(?:delete|remove|insert|append|edit|set|format|change|create|make|add|copy)\b|ডিলিট|মুছে|বসাও|লিখে দাও|ইনসার্ট|অ্যাড কর/i.test(s)&&aiMode()==='freeRouter'&&s.length<=600&&!/[\n\r]/.test(s))return proposeLive(s)
 if(!c.pending&&routeChat(s))return
 if(!/^(set |rename |add column |change |update |edit )/i.test(s)&&!/[\n\t]/.test(s)&&(/receipts?|রসিদ|রিসিট|রিসিপ্ট/i.test(s)||(/columns?|কলাম/i.test(s)&&/rows?|রো|সারি/i.test(s))))return startBatch(s)
 if(c.pending)return info('Apply or cancel the current preview first.')
 if(/^(hi|hello|how are you|হাই|হ্যালো|আসসালামু আলাইকুম)[?!.]*$/i.test(s)){log('Command',s);c.text='';log(isBn()?'স্বাগতম! টেবিল পেস্ট করুন অথবা কোন কলাম লাগবে লিখুন।':'Hello! Paste a table or tell me which columns you need.');draw();return}
 if(/^(undo|redo)$/i.test(s))return action(s.toLowerCase())
 if(voiceNoise(s)&&!/[\t\n]/.test(s))return info('Please check the text. No changes were made.')
 if(s.includes('\n')&&!/^(?:create|make|new)\s/i.test(s)&&!s.includes('নামে')){try{verifiedTable(s)}catch(e){return info(e.message)}}
 if(!/[\n\t]/.test(s)&&/[,;|]/.test(s)&&!(/^(?:create|make|new|set|change|add row|append|row |columns?|rename|edit|update)\b|নামে|কলাম|সেল /i.test(s))){return clarifyAction()}
 if(aiMode()&&!/[\n\t]/.test(s)&&!(/^(set |change |add (?:column|row) |rename |create .+ columns? |সেল )/i.test(s)))return planWithAI(s)
 if(looksLikeRequest(s)&&!/[\n\t]/.test(s)&&!/(?:columns?|কলাম|:|^rename |^set |^add )/i.test(s))return assistRequest(s)
 try{stage(run(s,book()),s)}catch(e){if(aiMode()&&!/[\n\t]/.test(s))return planWithAI(s);if(looksLikeRequest(s))return assistRequest(s);if(e.code==='NEED_ACTION')return clarifyAction();info(e.message)}
}
function diff(a,b){let n=0,lines=[]
 for(let y=0;y<Math.max(a?.data.length||0,b?.data.length||0);y++){
 let r=a?.data[y]||[],s=b?.data[y]||[]
 for(let x=0;x<Math.max(r.length,s.length);x++)if(r[x]!==s[x]){n++;if(n<=15)lines.push(col(x)+(y+1)+' · '+esc(r[x]??'—')+' → '+esc(s[x]??'—'))}}
 return '<p>'+n+' cell changes</p>'+lines.join('<br>')+(n>15?'<br>…':'')
}
function history(all=false){
 let list=state.chats.flatMap((v,i)=>!all&&i!==state.id?[]:v.events.map((e,j)=>({e,i,j}))).sort((a,b)=>(b.e.at||0)-(a.e.at||0)),day=''
 dialog('History',button(all?'history':'all',all?'Show current chat':'Show all chats')+list.map(({e,i,j})=>{
 let c=state.chats[i],d=day===e.date?'':'<h4>'+esc(e.date)+'</h4>';day=e.date
 return d+'<details><summary>'+esc(e.label)+'<small>'+esc(c.name)+' · '+esc(e.time)+'</small></summary><p>'+esc(e.text)+'</p>'+(e.after!==undefined?diff(c.versions[e.before],c.versions[e.after])+button('restore','Review this version',[i,e.after],'pill'):'')+button('resume',e.label==='Command'?'Edit & resend':'Continue chat',[i,j],'pill')+'</details>'
 }).join('')+(!list.length?'<p>No changes yet.</p>':''))
}
function openChat(i){window.clearRetryClip?.();aiBusy?.abort();cancelVoice();closeDlg();document.body.classList.remove('open');state.id=i;info('');draw()}
function propose(i){
 let c=chat();if(c.pending)return info('Finish the preview first.')
 if(!c.versions[i])return info('No more versions in this direction.')
 dialog('Restore '+esc(c.versions[i].name)+'?',diff(book(),c.versions[i])+button('confirm','Restore version',i,'dark'))
}
function draft(t){chat().text=t;$('msg').value=t;window.refreshHint?.();save();$('msg').focus()}
const demo='Create Sales with columns Date, Item, Qty, Amount\n2026-12-12, Coffee, 2, 8.50\n2026-12-12, Tea, 3, 9.00'
function examples(){dialog('Try a command','<small>Select a command, edit it, then send.</small>'+['Copy A2:B5 to D2','Set C2:C5 to 25','Insert row 3','Insert column B','Append to sheet','Append to active sheet','আগের শিটে এন্ট্রি করো','Make a PDF','Find Coffee','What is in C2?','Active sheet: Set C2 to 25','Undo Excel','Total Sales','Sort by Sales highest first','Average Expenses','Open Excel','Create 5 columns and 10 rows from receipts, company West Market, category Supplies, location Boston',demo,'Create Inventory with columns Product, Price, Stock','Sales নামে ফাইল তৈরি করো কলাম নাম, দাম, সংখ্যা','Set D2 to 12.50','Row 2 Amount = 25','B2 এ চা বসাও','Add column Tax','Rename file Daily Sales',state.memory&&state.headers?'Create Report with columns '+state.headers:''].filter(Boolean).map(t=>'<button data-a="example" style="white-space:pre-wrap">'+esc(t)+'</button>').join(''))}
async function action(a,id='',el){
 let i=Number(id),c=chat(),b=book(),[x,y]=String(id).split(',').map(Number)
 if(['liveNew','liveHere','liveEnd'].includes(a)){
 if(busy||aiBusy||rec)return
 return writeLive(el.textContent,{display:true,newTab:a==='liveNew',selection:a==='liveHere',end:a==='liveEnd'})
 }
 if(a==='installDevice')return installDevice()
 if(a==='dropFile'&&!busy){
 const files=queuedFiles.get(c);if(!files)return
 files.splice(i,1);if(!files.length)queuedFiles.delete(c)
 return renderFiles()
 }
 if(a==='attach'&&rec){$('file').click();return}
 if(a==='send'&&rec){sendAfterVoice=rec;return rec.stop()}
 if(a==='attach'&&!rec&&!busy&&!aiBusy&&!c.pending){$('file').click();return}
 if(a==='chooseFiles'){closeDlg();$('file').click();return}
 if(a==='micHelp')return micHelp()
 if(!rec&&!busy&&(a==='mic'||a==='voiceAsk')){closeDlg();document.body.classList.remove('open');return dictate()}
 if(a==='mixedStart'||a==='mixedFile'){state.lang='auto';$('lang').value='auto';updateVoiceNotice();closeDlg();return a==='mixedFile'?mixedFile():captureMixed()}
 if(a==='cancelVoice')return cancelVoice()
 if(a==='keyboardVoice'){closeDlg();document.body.classList.remove('open');return keyboardVoice()}
 if(a==='finishVoice'||(rec&&(a==='mic'||a==='send')))return rec?.stop()
 if(rec&&['batch','attach','paste','examples'].includes(a)&&rec.keep)rec.keep();else if(rec)cancelVoice()
 $('voiceFallback').hidden=true
 if(busy&&a==='close'&&$('entryPanel'))return
 if(busy&&a!=='close')return info('Reading your file…')
 if(await handleAccess(a,id))return
 switch(a){
 case 'profileMS':case 'profileGoogle':return signInProfile(a)
 case 'profileExit':
 if(!stillSafeToSwitch())return info('Finish your draft before signing out.')
 try{sessionStorage.setItem('sheet.signedOut','1')}catch{}
 location.reload();return
 case 'reviewDocuments':return reviewDocuments()
 case 'turnPage':pageIndex=i;draw();break
 case 'batch':startBatch($('msg').value);break
 case 'writeExcel':await excelAction('write');break
 case 'connect':excelMenu();break
 case 'speechAccount':speechAccount();break
 case 'inputs':inputSettings();break
 case 'schedule':planner();break
 case 'dashboard':dashboard();break
 case 'close':closeDlg();break
 case 'menu':document.body.classList.toggle(matchMedia('(max-width:850px)').matches?'open':'collapsed');break
 case 'fresh':if(queuedFiles.has(c)||chatSources.has(c)||c.events.length||c.pending||c.text||c.name!=='New chat'||c.links.length){state.chats.push(fresh());openChat(state.chats.length-1)}else openChat(state.id);$('msg').focus();break
 case 'open':openChat(i);break
 case 'rename':ask('Rename chat',c.name,t=>{c.name=t;log('Renamed chat',t);draw()});break
 case 'examples':examples();break
 case 'example':closeDlg();draft(el.textContent);break
 case 'demo':draft(demo);send();break
 case 'send':send();break
 case 'reviewPhotos':{const items=chatSources.get(c)?.items;if(items?.every(x=>x.original))reviewGroup(items,items.map(x=>x.original));break}
 case 'fileTask':if($('msg').value.trim())return info('Send or clear your draft first.');draft(id);send();break
 case 'attach':if(c.pending)return info('Finish the current preview first.');$('file').click();break

 case 'discard':if(jobs()[c.pending.job])jobs()[c.pending.job].status='Cancelled';c.text=c.pending.cmd;c.pending=null;log('Preview cancelled');draw();break
 case 'apply':{
 let {b:next,cmd}=c.pending
 let previous=book()?.data||[],seen=new Set(),duplicates=0
 for(let row of next.data.slice(1)){let k=JSON.stringify(row);if(seen.has(k))duplicates++;seen.add(k)}
 if(duplicates&&next.data.length>previous.length&&!confirm(duplicates+' repeated rows found. Keep duplicates?'))return
 if(jobs()[c.pending.job])jobs()[c.pending.job].status='Completed';let old=c.pos;c.pos=c.versions.push(next)-1;c.pending=null;if(chatSources.has(c))chatSources.get(c).current=false
 c.undoStack??=[];if(old>=0)c.undoStack.push(old);c.redoStack=[]
 if(state.memory)state.headers=next.data[0].join(', ')
 log(old<0?'Created workbook':'Changes applied',cmd,{before:old,after:c.pos});draw();break}
 case 'cell':{
 let v=c.pending?.b||b
 ask('Edit '+col(x)+(y+1),v.data[y]?.[x]??'',t=>{try{stage(setcell(v,x,y,t),'Set '+col(x)+(y+1)+' to '+t)}catch(e){info(e.message)}});break}
 case 'history':history();break
 case 'all':history(true);break
 case 'reuse':draft(c.events[i].text);break
 case 'resume':openChat(x);if(chat().events[y].label==='Command')draft(chat().events[y].text);break
 case 'restore':openChat(x);propose(y);break
 case 'undo':case 'redo':propose((a==='undo'?c.undoStack:c.redoStack)?.at(-1));break
 case 'confirm':{
 let old=c.pos
 if(i===c.undoStack?.at(-1)){c.undoStack.pop();c.redoStack.push(old)}
 else if(i===c.redoStack?.at(-1)){c.redoStack.pop();c.undoStack.push(old)}
 else{c.undoStack.push(old);c.redoStack=[]}
 c.pos=i;log('Restored workbook','',{before:old,after:i});closeDlg();draw();break}
 case 'export':{
 if(!b||c.pending)return
 let buf=await writeBook(b),url=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),link=document.createElement('a')
 link.href=url;link.download=b.name.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);info('Excel copy prepared. Check your downloads.');break}
 case 'copy':{
 let text=b.data.map(r=>r.map(v=>String(v).replace(/[\t\n\r]/g,' ').replace(/^([\s]*[=+@-])/,"'$1")).join('\t')).join('\n')
 try{await navigator.clipboard.writeText(text);info('Copied. Paste into the first empty cell in Excel.')}catch{dialog('Copy table','<textarea id="fallback" rows="8">'+esc(text)+'</textarea>');$('fallback').select()}break}
 case 'paste':return pasteClipboard()
 case 'profile':profile();break
 case 'google':{
 if(!remember&&chat().events.length&&!confirm('Leave this unsaved session?'))return;
 if(!globalThis.chrome?.identity?.getProfileUserInfo)return dialog('Google profile','<p>Use the Chrome extension with a signed-in Chrome profile. Google web sign-in is not configured.</p>'+button('settings','View downloads'))
 let user=await chrome.identity.getProfileUserInfo({accountStatus:'ANY'})
 if(!user.id||!user.email)return dialog('Sign in to Chrome','Use Chrome’s profile menu to sign in first, then retry.')
 localStorage.sheetUseChrome='1';email=user.email;key='sheetDesk3.'+user.id;load();profile();break}
 case 'guest':if(!remember&&chat().events.length&&!confirm('Leave this unsaved session?'))return;localStorage.removeItem('sheetUseChrome');email='';key='sheetDesk3';load();profile();break
 case 'name':ask('Display name',state.name,t=>{state.name=t.slice(0,28);draw()});break
 case 'reviewSource':reviewSource();break
 case 'removeSource':$('clarify').hidden=true;chatSources.delete(c);sourceBadge();info('');break
 case 'asData':try{stage(run('Add row '+$('msg').value,book()),$('msg').value)}catch(e){info(e.message)}break
 case 'chooseSheet':assistRequest($('msg').value);break
 case 'askModel':if(aiMode())planWithAI($('msg').value.trim());else modelMenu();break
 case 'ai':modelMenu();break
 case 'shareApp':shareKit();break
 case 'sync':syncPanel();break
 case 'settings':settings();break
 case 'suggestions':state.suggestions=state.suggestions===false;draw();settings();break
 case 'theme':case 'memory':case 'quotes':state[a]=!state[a];if(!state.memory)delete state.headers;draw();settings();break
 case 'links':dialog('Linked chats','<small>Pin a shortcut without mixing the data.</small>'+state.chats.map((v,j)=>j===state.id?'':button('link',(c.links.includes(j)?'✓ ':'')+esc(v.name),j)).join(''));break
 case 'link':c.links=c.links.includes(i)?c.links.filter(v=>v!==i):c.links.concat(i);closeDlg();draw();break
 case 'clear':if(window.queueSync)return info('Pause sync before clearing this device.');if(confirm('Delete all local chats and workbooks for this profile?')){forgetSync();if(deviceEdition)await clearDevice();localStorage.removeItem(key);localStorage.setItem(key+'.access','no');load();closeDlg()}break
 }
}
// Browser profiles use provider-verified identities. No password or bearer token in app storage.
let signedProfile=null,msClient=null
function accountConfig(){
 const id=name=>document.querySelector?.('meta[name="sheet-'+name+'"]')?.content||''
 return {google:id('google'),microsoft:id('microsoft')}
}
function signInOptions(){
 const cfg=accountConfig()
 if(signedProfile)return '<p>'+esc(signedProfile.email)+'</p>'+button('profileExit','Sign out of Sheet AI')
 return (cfg.microsoft?button('profileMS','Continue with Microsoft'):'')+(cfg.google&&!window.Office?button('profileGoogle','Continue with Google'):'')+
 '<small>'+(paneReady?'Excel connected · Workbook access follows your Excel permissions.':'Guest mode works without a sign-in.')+' Work stays in this browser.</small><p id="loginMessage" role="status"></p>'
}
function stillSafeToSwitch(){
 return !busy&&!rec&&!aiBusy&&!deviceSaving&&!deviceConflict&&!state.chats.some(c=>c.pending||c.text||queuedFiles.has(c)||chatSources.has(c)||(!remember&&(c.events.length||c.versions.length)))
}
function useProfile(provider,id,address){
 if(!id||!address||signedProfile||!stillSafeToSwitch())throw Error('Save your draft and finish any open preview before changing profiles.')
 clearTimeout(saveTimer)
 if(deviceDB){deviceDB.close();deviceDB=null;deviceRecord=null}
 key='sheetDesk3.verified.'+provider+'.'+encodeURIComponent(id)
 signedProfile={provider,email:address}
 email=address
 try{sessionStorage.removeItem('sheet.signedOut')}catch{}
 closeDlg();load()
}
function authScript(src){
 return new Promise((resolve,reject)=>{
 const tag=document.createElement('script')
 tag.src=src;tag.onload=resolve;tag.onerror=reject
 document.head.appendChild(tag)
 })
}
async function microsoftClient(){
 if(msClient)return msClient
 const clientId=accountConfig().microsoft
 if(!clientId)throw Error('Microsoft sign-in not configured')
 if(!window.msal)await authScript('/msal.js')
 const config={auth:{clientId,authority:'https://login.microsoftonline.com/common',redirectUri:location.origin+'/auth-return.html'},cache:{cacheLocation:'memoryStorage'}}
 msClient=window.Office?await window.msal.createNestablePublicClientApplication(config):await window.msal.PublicClientApplication.createPublicClientApplication(config)
 return msClient
}
async function signInProfile(method,silent=false){
 const note=t=>{if(!silent&&$('loginMessage'))$('loginMessage').textContent=t}
 try{
 if(!stillSafeToSwitch())return note('Finish your draft or preview before signing in.')
 note('Connecting…')
 if(method==='profileMS'){
 const api=await microsoftClient(),request={scopes:['User.Read']}
 const result=silent?await api.acquireTokenSilent(request):await api.acquireTokenPopup({...request,...(!window.Office?{prompt:'select_account'}:{})})
 if(!result.account?.homeAccountId)throw Error()
 useProfile('ms',result.account.homeAccountId,result.account.username||result.account.name||'Microsoft')
 }else{
 if(!window.google?.accounts?.oauth2)await authScript('https://accounts.google.com/gsi/client')
 const token=await new Promise((resolve,reject)=>window.google.accounts.oauth2.initTokenClient({
 client_id:accountConfig().google,scope:'openid email',include_granted_scopes:false,
 callback:r=>r.error||!r.access_token?reject(Error()):resolve(r.access_token),error_callback:reject
 }).requestAccessToken({prompt:'select_account'}))
 const r=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'})
 if(!r.ok)throw Error()
 const user=await r.json()
 if(user.email_verified!==true||!user.sub)throw Error()
 useProfile('google',user.sub,user.email)
 }
 }catch{note('Sign-in did not complete. Check the account or popup permission. Guest access is still available.')}
}

function profile(){
 if(!identity&&(deviceEdition||window.Office))return dialog('Sheet AI',signInOptions()+button('settings','Settings'))
 if(identity)return dialog('My account','<p>'+esc(email)+'</p>'+button('sync','Sync workspace')+button('name','Display name · '+esc(state.name||'Set name'))+'<p><a style="color:inherit" target="_top" href="/signout-with-chatgpt?return_to=/">Sign out</a></p><small>Save or sync before signing out. Device copies remain in this browser.</small>')
 dialog('Your profile','<p>'+esc(email||'Local guest')+' · Free</p>'+button(email?'guest':'google',email?'Switch to guest':'Use Google profile in Chrome')+button('name','Display name · '+esc(state.name||'Set name'))+'<small>Chrome profile data stays on this device. No cloud sync. Guest chats stay separate.</small>'+button('settings','Settings'))}
function settings(){
 const bn=isBn(),label=(en,bd)=>bn?bd:en
 const toggle=(key,en,bd,on)=>button(key,label(en,bd)+'<span>'+(on?label('On','চালু'):label('Off','বন্ধ'))+'</span>')
 dialog(label('Settings','সেটিংস'),'<div class="prefs">'+
 (identity?button('sync',label('Sync workspace','সিঙ্ক করুন')+'<span>›</span>'):'')+
 button('ai',label(aiMode()?'Live AI · Connected':'Live AI · Free',aiMode()?'লাইভ AI সংযুক্ত':'লাইভ AI · ফ্রি')+'<span>›</span>')+
 (hostedKit()?button('speechAccount',label('Cloud voice','ক্লাউড ভয়েস')+'<span>'+(voiceAccount?aiProviders[voiceAccount.provider]:'›')+'</span>'):'')+
 button('examples',label('Command examples','কমান্ডের উদাহরণ'))+button('inputs',label('Voice & photos','ভয়েস ও ছবি')+'<span>'+esc($('lang').selectedOptions[0].text)+'</span>')+
 button('access',label('Permissions & storage','অনুমতি ও স্টোরেজ')+'<span>›</span>')+
 button('language',label('Greeting language','শুভেচ্ছার ভাষা')+'<span>'+(state.language==='bn-BD'?'বাংলা':state.language==='en-US'?'English':'Auto')+'</span>')+
 toggle('theme','Dark mode','ডার্ক মোড',state.theme)+button('profile',label('My profile','আমার প্রোফাইল')+'<span>›</span>')+
 '<details><summary>'+label('More options','আরও অপশন')+'</summary>'+
 toggle('suggestions','Typing suggestions','লেখার সাজেশন',state.suggestions!==false)+toggle('memory','Remember columns','কলাম মনে রাখুন',state.memory)+toggle('quotes','Business reflections','অনুপ্রেরণা',state.quotes)+button('links','Linked chats')+'<a href="receipts.html">Receipt demo ↗</a>'+(location.hostname.endsWith('.chatgpt.site')?'<a href="SheetAI.zip" download>Download laptop kit ↓</a>':'')+'<small>One workbook per chat. Imports read the first sheet as values only. Original styles, formulas and extra tabs are not exported.</small>'+button('clear','Clear this profile’s local workbooks')+'</details></div>')
}
function dictate(){captureVoice()}
async function importFile(f){
 if(!f||busy)return
 cancelVoice()
 if(chat().pending&&!/\.(png|jpe?g|webp)$/i.test(f.name))return info('Finish your preview first.')
 if(f.type.startsWith('audio/')||/\.(mp3|wav|m4a|ogg|webm)$/i.test(f.name))return captureMixed(f,$('lang').value==='cloud'&&voiceAccount&&confirm('Transcribe this file with your selected cloud provider? Cancel to keep it on device.')?voiceAccount:null)
 if(f.size>12000000||(/\.xlsx$/i.test(f.name)&&f.size>5e6))return info('Limit 5 MB for XLSX, 12 MB for other documents.')
 let name=f.name.replace(/\.[^.]+$/,'')
 busy=true;info('Reading '+f.name+'…')
 try{
 let data
 if(photoFile(f)){
 await scanPhoto(f);return
 }
 if(/\.xlsx$/i.test(f.name))data=await readBook(await f.arrayBuffer())
 else if(/\.(csv|tsv)$/i.test(f.name))data=parse(await f.text())
 else {const text=await readDocument(f,true);if(text instanceof Blob){await scanPhoto(text);return}attachSource(f.name,text);return}
 let b=book()
 if(b){
 let headers=b.data[0].map(s=>s.toLowerCase()),first=data[0]?.map(s=>s.toLowerCase())||[]
 if(headers.length!==first.length||new Set(headers).size!==headers.length||!headers.every(h=>first.includes(h))||data.some(r=>r.length>first.length))throw Error('Columns differ. Open this file in a new chat.')
 data=b.data.concat(data.slice(1).map(r=>headers.map(h=>r[first.indexOf(h)]??'')))
 }
 stage(check({name:b?.name||name,data}),'Import '+f.name);info('Values only · first worksheet. Download creates a new file.')
 }catch(e){info(e.message||'Could not read that file.')}finally{busy=false}
}
document.addEventListener('click',e=>{let el=e.target.closest('[data-a]');if(el)action(el.dataset.a,el.dataset.id,el).catch(e=>info(e.message))})
document.addEventListener('keydown',e=>{if(e.target.id==='note'&&e.key==='Enter')access();if(e.target.matches('td')&&e.key==='Enter')e.target.click()})
$('msg').oninput=e=>{fitDraft();$('voiceFallback').hidden=true;chat().text=e.target.value;let previous=isBn();if(chat().text.trim())detectLanguage(chat().text);if(previous!==isBn()&&$('greeting')){showSlide()}scheduleDraftSave();info('');e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px'}
$('msg').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!busy){e.preventDefault();if(rec){sendAfterVoice=rec;rec.stop()}else send()}}
$('msg').addEventListener('pointerdown',()=>{if(rec)rec.stop()})
document.addEventListener('keydown',e=>{if(rec&&e.key==='Escape'){e.preventDefault();cancelVoice()}})
window.addEventListener('pagehide',cancelVoice)
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelVoice()})
function updateVoiceNotice(){
 const n=$('voiceNotice')
 n.hidden=state.lang!=='auto'||$('lang').value==='cloud'||!!globalThis.speechReady
 n.textContent=n.hidden?'':isBn()?'অফলাইন · প্রথমবার প্রায় ১০০ MB। দ্রুত ভয়েসের জন্য Live বেছে নিন।':'Offline · ~100 MB first use. Choose Live for browser dictation.'
}
$('lang').onchange=e=>{cancelVoice();preferRecorder=false;if(e.target.value==='cloud'){$('voiceNotice').hidden=true;return};state.lang=e.target.value;state.offlineVoice=state.lang==='auto';updateVoiceNotice();save();if(document.body.classList.contains('empty'))showSlide()}
$('file').onchange=e=>{intake(e.target.files);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();if(!$('modal').open){if(e.dataTransfer.files.length)intake(e.dataTransfer.files);else insertDraft(e.dataTransfer.getData('text/plain'))}}
document.onpaste=handlePaste
async function start(){
 if(globalThis.navigator)installState()
 if(deviceEdition){
 document.body.inert=true
 await openDevice()
 document.body.inert=false
 load()
 delete state.useLocalModel
 if(deviceUnavailable)info('Device storage unavailable. Session only. Download your work before closing.')
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&remember)save()})
 return
 }
 if(identity){
 key='sheetDesk3.account.'+identity.content
 email=decodeURIComponent(identity.dataset.email)||'Signed in'
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 load();startCache();return
 }
 if(readSafe('sheetUseChrome')&&globalThis.chrome?.identity?.getProfileUserInfo){
 try{let user=await chrome.identity.getProfileUserInfo({accountStatus:'ANY'});if(user.id&&user.email){email=user.email;key='sheetDesk3.'+user.id}}catch{}
 }
 load()
}
start().then(()=>{
 if(!window.Office||!accountConfig().microsoft)return
 Office.onReady(async x=>{
 if(x.host!==Office.HostType.Excel)return
 try{if(sessionStorage.getItem('sheet.signedOut'))return}catch{return}
 if(Office.context.requirements.isSetSupported('NestedAppAuth','1.1'))await signInProfile('profileMS',true)
 })
})
if(typeof MutationObserver!=='undefined'){
 const status=$('note')
 const update=()=>status.classList.toggle('warning',/failed|paused|newer|two versions|unavailable|only|backup|waiting|conflict|full/i.test(status.textContent))
 new MutationObserver(update).observe(status,{childList:true,characterData:true,subtree:true})
 update()
}
