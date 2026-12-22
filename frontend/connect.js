let paneReady=false,installApp
if(window.Office)Office.onReady(x=>{if(x.host===Office.HostType.Excel){paneReady=true;const badge=document.getElementById('excelStatus');if(badge)badge.hidden=false}})
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installApp=e})
function excelIntent(s){
 const t=s.trim().replace(/[.!?।]+$/,'')
 if(/^(?:open excel online|open excel web|এক্সেল অনলাইন খোলো)$/i.test(t))return 'online'
 if(/^(?:open (?:an? )?(?:excel|xlsx)(?: file| workbook| sheet)?|open workbook|এক্সেল(?: ফাইল| শিট)? (?:খোলো|খুলুন|খুলে দাও|ওপেন করো))$/i.test(t))return 'local'
 if(/^(?:read selection|read excel selection|সিলেকশন পড়ো)$/i.test(t))return 'read'
 if(/^(?:write to excel|send to excel|এক্সেলে পাঠাও)$/i.test(t))return 'write'
}
function excelMenu(){
 const live=paneReady?'<button id="readRange">Read selection</button><button id="writeRange">Write new worksheet</button><small>Values only. Apply the local preview first. Your original worksheet stays intact.</small>':'<a href="https://excel.cloud.microsoft/" target="_blank" rel="noopener">Open Excel Online ↗</a>'
 const pkg=location.hostname.endsWith('.chatgpt.site')?'<button data-a="shareApp">Download &amp; share kit ↓</button>':''
 dialog('Excel & apps','<div class="permission"><button id="buildReceipts">Receipts → Excel</button><button id="openX">Open Excel file (.xlsx)</button>'+live+'</div><small>Try “Open Excel” or “এক্সেল ফাইল খোলো”. A local file opens in a separate chat.</small>'+(!paneReady?'<div class="permission"><b>Excel add-in · Test setup</b><p>Extract the kit. Read Excel/README.txt and start the local server. In Excel Online, upload Excel/SheetAI.xml under Home → Add-ins → More Settings. Requires Node.js, a trusted local certificate and permission to use add-ins.</p>'+pkg+'</div>':'')+(installApp?'<button class="dark" id="installSheet">Install Sheet AI</button>':'<small>For a desktop window, use your browser’s Install app option when available.</small>'))
 $('buildReceipts').onclick=()=>startBatch($('msg').value)
 $('openX').onclick=()=>{closeDlg();excelAction('local')}
 if(paneReady){$('readRange').onclick=()=>{closeDlg();excelAction('read')};$('writeRange').onclick=()=>{closeDlg();excelAction('write')}}
 if($('installSheet'))$('installSheet').onclick=()=>{installApp.prompt();installApp=null;closeDlg()}
}
function separatePreview(b,label){
 check(b)
 state.chats.push(fresh());openChat(state.chats.length-1);stage(b,label)
}
function outputValues(data){
 const width=Math.max(...data.map(r=>r.length))
 return data.map(r=>Array.from({length:width},(_,i)=>{
 const s=String(r[i]??'')
 if(/^-?(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(s))return Number(s)
 return /^[\s\x00-\x1f]*[=+@-]/.test(s)?"'"+s:s
 }))
}
async function excelAction(a){
 if(busy||rec)return
 if(a==='online'){window.open('https://excel.cloud.microsoft/','_blank','noopener');return}
 if(a==='local'){
 const f=document.createElement('input');f.type='file';f.accept='.xlsx'
 f.onchange=async()=>{
 let file=f.files[0];if(!file||busy||rec)return
 if(file.size>5e6||!file.name.toLowerCase().endsWith('.xlsx'))return info('Choose an XLSX workbook under 5 MB.')
 busy=true;info('Opening workbook…')
 try{separatePreview({name:file.name.slice(0,-5),data:await readBook(await file.arrayBuffer())},'Open '+file.name);info('First worksheet · values only. Original file unchanged.')}catch(e){info(e.message)}finally{busy=false}
 };f.click();return
 }
 if(!paneReady)return excelMenu()
 if(a==='write'&&(chat().pending||!book()))return info('Apply a workbook preview before writing to Excel.')
 const audit=a==='write'&&typeof addReceiptAudit==='function'&&book().data[0].join('|')==='Date|Company|Expenses|Currency|Receipt|Review'
 if(a==='write'&&!await paneConfirm((audit?'Create data and audit worksheets from ':'Create a new worksheet from ')+book().name+' in this workbook? Local undo cannot remove the new sheet.'))return
 busy=true
 try{await Excel.run(async ctx=>{
 if(a==='read'){
 const r=ctx.workbook.getSelectedRange();r.load('rowCount,columnCount,address');await ctx.sync()
 if(r.rowCount>2001||r.columnCount>60)throw Error('Select at most 2,001 rows and 60 columns.')
 r.load('text');await ctx.sync()
 separatePreview({name:'Excel selection',data:r.text},'Read '+r.address)
 }else{
 const values=outputValues(book().data),tab=ctx.workbook.worksheets.add()
 tab.getRange('A1:'+col(values[0].length-1)+values.length).values=values
 if(audit){
 const wb=new ExcelJS.Workbook()
 addReceiptAudit(wb,book())
 const rows=wb.worksheets[0].getSheetValues().slice(1).map(r=>Array.from({length:3},(_,i)=>String(r[i+1]??'')))
 const summarySheet=ctx.workbook.worksheets.add()
 summarySheet.getRange('A1:C'+rows.length).values=outputValues(rows)
 }
 tab.activate();await ctx.sync();info(audit?'Created data and audit worksheets in Excel.':'Created a new worksheet in Excel.')
 }
 })}catch(e){info(e.message||'Check your Excel connection.')}finally{busy=false}
}
function shareKit(){
 const bn=isBn(),label=(en,bd)=>bn?bd:en
 dialog(label('Share Sheet AI','Sheet AI পাঠান'),'<div class="prefs"><p>'+label('Send the ZIP to someone who needs the app. It contains no chats, API keys or business records.','ZIP ফাইলটি পাঠান। এতে আপনার চ্যাট, API key বা ব্যবসার হিসাব নেই।')+'</p><a class="dark" href="/SheetAI.zip" download="SheetAI.zip">'+label('Download SheetAI.zip ↓','SheetAI.zip ডাউনলোড করুন ↓')+'</a><button id="sendKit" hidden>Share ZIP</button><small id="kitStatus"></small><ol class="steps"><li>'+label('Extract the ZIP and open START.html.','ZIP আনজিপ করে START.html খুলুন।')+'</li><li>'+label('Use the standalone app or follow Excel setup.','অ্যাপ চালান অথবা Excel সেটআপ অনুসরণ করুন।')+'</li></ol></div>')
 const btn=$('sendKit'),status=$('kitStatus')
 if(!navigator.canShare||!navigator.share)return
 const controller=new AbortController()
 $('modal').addEventListener('close',()=>controller.abort(),{once:true})
 btn.hidden=false;btn.disabled=true;btn.textContent=label('Preparing…','প্রস্তুত হচ্ছে…')
 fetch('/SheetAI.zip',{signal:controller.signal}).then(async r=>{
 if(!r.ok||!r.headers.get('Content-Type')?.includes('application/zip'))throw Error()
 const file=new File([await r.blob()],'SheetAI.zip',{type:'application/zip'})
 const payload={files:[file],title:'Averroes Sheet AI'}
 if(!navigator.canShare(payload))throw Error()
 btn.disabled=false;btn.textContent=label('Share ZIP','ZIP পাঠান')
 btn.onclick=async()=>{try{await navigator.share(payload)}catch(e){if(e.name!=='AbortError')status.textContent='Download the ZIP and attach it to your message.'}}
 }).catch(()=>{btn.hidden=true;status.textContent=label('Download and attach the ZIP to your message.','ডাউনলোড করে মেসেজে ZIP যুক্ত করুন।')})
}

// Read only the active sheet. Recheck cell and identity immediately before writing.
function inspectCells(s){
 const t=s.trim().replace(/([a-z])([০-৯]+)/ig,(_,a,n)=>a+digits(n)).replace(/[।]+$/,'')
 let m=t.match(/^(?:set|update|change|edit)\s+([a-z]{1,3}[1-9]\d*)\s+(?:to |= )(.+)$/i)||t.match(/^([a-z]{1,3}[1-9]\d*)\s*(?:এ|তে|এর মান)\s+(.+?)\s*(?:করো|করে দাও|বসাও)$/i)
 if(m)return {cell:m[1].toUpperCase(),value:/^[০-৯.]+$/.test(m[2].trim())?digits(m[2].trim()):m[2].trim()}
 m=t.replace(/[?]+$/,'').match(/^(?:what(?:'s| is) (?:in |at )?|show |read |cell |)([a-z]{1,3}[1-9]\d*)(?: এ কি আছে| এ কী আছে| তে কী আছে)?$/i)
 if(m)return {cell:m[1].toUpperCase()}
 m=t.replace(/[?]+$/,'').match(/^(?:find|locate|search for|where is|where can i find|খুঁজে দাও|খোঁজো)\s+(.+)$/i)||t.replace(/[?]+$/,'').match(/^(.+?)\s+(?:কোথায়|কোথায়|কোন সেলে|খুঁজে দাও)(?: আছে)?$/)
 if(m)return {term:m[1].replace(/ (?:in (?:the |this )?(?:sheet|workbook)|কোন সেলে)$/i,'').replace(/^["“]|["”]$/g,'').trim()}
}
function cellResults(q,b,y=0,x=0){
 const rows=[],needle=q.term?.toLowerCase()
 let count=0
 b.data.forEach((r,i)=>r.forEach((v,j)=>{
 const address=col(j+x)+(i+y+1)
 if(q.cell===address||needle&&String(v).toLowerCase().includes(needle)){
 count++;if(count<=50)rows.push(address+' · '+String(v).slice(0,250))
 }
 }))
 return b.name+' · '+count+' matches\n'+rows.join('\n')+(count>50?'\nFirst 50 shown. Narrow your search.':'')
}
async function liveRange(cell,expected,value){
 return Excel.run(async ctx=>{
 const sh=ctx.workbook.worksheets.getActiveWorksheet()
 sh.load('id,name')
 const r=cell?sh.getRange(cell):sh.getUsedRange(true)
 r.load('rowIndex,columnIndex,rowCount,columnCount');await ctx.sync()
 if(r.rowCount*r.columnCount>125000)throw Error('Large sheet. Read a smaller selection first.')
 r.load(cell?'text,values,formulas':'text');await ctx.sync()
 const result={id:sh.id,name:sh.name,x:r.columnIndex,y:r.rowIndex,data:r.text}
 if(cell){
 result.raw=r.values[0][0]
 result.formula=r.formulas[0][0]
 if(expected){
 if(expected.id!==sh.id||expected.raw!==result.raw||expected.formula!==result.formula||result.formula!==result.raw)throw Error('Sheet or cell changed. Read it again.')
 r.values=[[value]];await ctx.sync()
 }
 }
 return result
 })
}
const liveEdits=new WeakMap()
async function editLive(s,q,undo){
 const c=chat(),prior=liveEdits.get(c)
 if(undo&&!prior)return info('No recent Excel edit in this chat.')
 const cell=undo?prior.cell:q.cell
 const old=await liveRange(cell)
 if(old.raw!==old.formula||typeof old.raw==='string'&&/^[\s\x00-\x1f]*[=+@-]/.test(old.raw))throw Error('Protected formula or special text. Edit directly in Excel.')
 if(undo&&(prior.id!==old.id||old.raw!==prior.value))throw Error('Excel changed since the edit. Undo stopped.')
 const value=undo?prior.raw:outputValues([[q.value]])[0][0]
 if(typeof value==='string'&&value!==q.value&&!undo)throw Error('Use plain text or a number.')
 const note=old.name+'!'+cell+' · '+JSON.stringify(old.raw)+' → '+JSON.stringify(value)
 if((old.raw!==''||undo)&&!await paneConfirm(note+'\n'+(isBn()?'এক্সেলে পরিবর্তন করবেন?':'Apply to the active Excel sheet?')))return
 await liveRange(cell,old,value)
 if(undo)liveEdits.delete(c);else liveEdits.set(c,{cell,id:old.id,raw:old.raw,value})
 answerChat(s,note+(undo?'':'\nUndo with “Undo Excel”.'))
}
async function workRequest(s){
 const src=chatSources.get(chat()),explicit=/^(?:active (?:sheet|excel)|খোলা শিট)\s*[:·]\s*/i
 const t=s.replace(explicit,'').trim(),q=inspectCells(t)
 const pane=paneReady&&(explicit.test(s)||!src&&!book()),undo=/^(undo excel|এক্সেল পরিবর্তন ফেরাও)$/i.test(t)
 const local=book(),attached=src?.items?.length===1&&src.items[0].table
 const pdf=/(?:pdf|পিডিএফ|পি ডি এফ)/i.test(t)&&(/^(pdf|পিডিএফ)$/i.test(t)||/make|export|save|download|convert|create|generate|বান|দাও|করো|তৈরি/i.test(t))&&!/^(how|what|কীভাবে|কিভাবে)/i.test(t)
 const xlsx=/^(?:download|export|save)(?: as)? (?:xlsx|excel)|^(?:excel|এক্সেল) ডাউনলোড/i.test(t)
 busy=true
 try{
 if(explicit.test(s)&&!paneReady)throw Error('Open the Excel add-in for a live worksheet.')
 if(undo||q?.value!==undefined&&pane)return await editLive(s,q,undo)
 let b=attached&&(!local||src.current)?{name:src.name,data:attached}:local
 if(pane&&(explicit.test(s)||q||!local))b=await liveRange(q?.cell)
 if(q){
 if(!b)throw Error('Open an Excel file or use the Excel add-in.')
 if(q.value!==undefined){const [,a,n]=q.cell.match(/([A-Z]+)(\d+)/);return stage(setcell(b,num(a),Number(n)-1,q.value),s)}
 return answerChat(s,cellResults(q,b,b.y,b.x))
 }
 const text=src&&!explicit.test(s)&&!attached&&(!local||src.current)?src.text:null
 if(pdf||xlsx){
 if(!text&&!b)throw Error('Attach a file, paste data or open a sheet first.')
 if(xlsx&&text){if(src.receipts&&!requestedFields(s))return receiptCommand('excel');return stage(sourceRows(src,s),s)}
 const title=(text?src.name:b.name).replace(/[\\/:*?"<>|]/g,'_').slice(0,80)
 const file=pdf?await fullPDF(title,text||b.data.map((r,i)=>(i+1+(b.y||0))+'   '+r.map((v,j)=>col(j+(b.x||0))+'  '+v).join('    |    ')).join('\n')):new Blob([await writeBook(check(b))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=title+(pdf?'.pdf':'.xlsx');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 answerChat(s,'Download prepared · '+a.download)
 }
 }catch(e){info(e.message)}finally{busy=false}
}
function sourceRows(src,s=''){
 if(src.items?.length&&!/raw text|line by line|প্রতি লাইন/i.test(s)){
 if(src.items.every(x=>x.table)&&!requestedFields(s)){
 const h=src.items[0].table[0]
 if(src.items.every(x=>JSON.stringify(x.table[0])===JSON.stringify(h)))return check({name:'Data',data:[h,...src.items.flatMap(x=>x.table.slice(1))]})
 }
 return documentRegister(src.items,s)
 }
 const rows=[['Source','Line','Text']]
 for(const x of src.items||[{file:src.name,text:src.text}])x.text.split('\n').forEach((l,i)=>{if(l.trim())rows.push([x.file,String(i+1),l])})
 return check({name:'Extracted data',data:rows})
}
function pdfToSheet(s){
 return !/[?？\n]|^(?:how|why|what|do not|don't|কীভাবে|কিভাবে)|করো না/i.test(s)&&/(?:pdf|পিডিএফ|পি ডি এফ).*(?:excel|xlsx|spreadsheet|sheet|এক্সেল|শিট|টেবিল)/i.test(s)&&!/(?:excel|sheet|এক্সেল|শিট)\s*(?:to|থেকে)\s*(?:pdf|পিডিএফ)/i.test(s)
}
function workIntent(s){
 if(pdfToSheet(s)&&chatSources.get(chat())?.items?.length)return false
 if(/[\r\n]/.test(s))return false
 const t=s.replace(/^(?:active (?:sheet|excel)|খোলা শিট)\s*[:·]\s*/i,'')
 const q=inspectCells(t),src=chatSources.get(chat())
 if(q)return s!==t||(paneReady&&(!src&&!book()||s!==t))||((!src||!src.current)&&book()&&q.value===undefined)||src?.items?.length===1&&src.items[0].table&&!book()
 return paneReady&&/^(undo excel|এক্সেল পরিবর্তন ফেরাও)$/i.test(t)||/^(?:download|export|save)(?: as)? (?:xlsx|excel)$|^(?:excel|এক্সেল) ডাউনলোড|^(pdf|পিডিএফ)$/i.test(t)||/pdf|পিডিএফ|পি ডি এফ/i.test(t)&&/make|export|save|download|convert|create|generate|বান|দাও|করো|তৈরি/i.test(t)&&!/^(how|what|কীভাবে|কিভাবে)/i.test(t)
}

// Explicit spreadsheet operations only. Document text never becomes a command.
function rangeOrder(raw){
 if(/[\n\r?]/.test(raw))return
 const live=/^(active sheet|active excel|খোলা শিট)\s*[:：]/i.test(raw)
 const s=raw.replace(/^(active sheet|active excel|খোলা শিট)\s*[:：]\s*/i,'').replace(/।$/,'').trim()
 const syntax=s.replace(/[০-৯]/g,digits)
 let m=syntax.match(/^copy\s+([a-z]{1,3}\d+(?:\s*:\s*[a-z]{1,3}\d+)?)\s+(?:to|into)\s+([a-z]{1,3}\d+)$/i)||syntax.match(/^([a-z]{1,3}\d+(?:\s*(?:থেকে|:)\s*[a-z]{1,3}\d+)?)\s+([a-z]{1,3}\d+)\s*(?:তে|এ|তে গিয়ে)?\s*কপি (?:করো|করে দাও|করুন)$/i)
 if(m)return {op:'copy',from:m[1].replace('থেকে',':').replace(/\s/g,'').toUpperCase(),to:m[2].toUpperCase(),live}
 m=syntax.match(/^(?:set|fill|edit|update|change)\s+([a-z]{1,3}\d+\s*:\s*[a-z]{1,3}\d+)\s+(?:to |with |[=]\s*)(.+)$/i)||syntax.match(/^([a-z]{1,3}\d+\s*(?:থেকে|:)\s*[a-z]{1,3}\d+)\s*(?:এ|তে|পর্যন্ত)\s*(.+?)\s*(?:বসাও|করে দাও|করো)$/i)
 if(m)return {op:'fill',to:m[1].replace('থেকে',':').replace(/\s/g,'').toUpperCase(),value:s.slice(m[0].lastIndexOf(m[2]),m[0].lastIndexOf(m[2])+m[2].length),live}
 m=syntax.match(/^(?:insert|add)\s+(?:a |one )?(row|column)\s+(?:(?:at|before) )?([a-z]{1,3}|\d+)$/i)||syntax.match(/^(রো|সারি|কলাম)\s*([a-z]{1,3}|\d+)\s*(?:এর আগে |এ |তে )?(?:ইনসার্ট|যোগ|অ্যাড) (?:করো|করুন|করে দাও)$/i)
 if(m)return {op:/row|রো|সারি/i.test(m[1])?'row':'column',index:m[2].toUpperCase(),live}
}
function orderBox(addr){
 const parts=addr.split(':').map(a=>{const [,k,i]=a.match(/^([A-Z]+)(\d+)$/);return [num(k),Number(i)-1]})
 const [x,y]=parts[0],[right,bottom]=parts.at(-1)
 if(x<0||y<0||right<x||bottom<y||right>=16384||bottom>=1048576||(right-x+1)*(bottom-y+1)>5000)throw Error('Use a valid range of up to 5,000 cells.')
 return {x,y,w:right-x+1,h:bottom-y+1}
}
function rangePlan(o){
 if(o.index){
 const row=o.op==='row'
 if(!(row?/^[1-9]\d*$/:/^[A-Z]{1,3}$/).test(o.index))throw Error('Use a row number or column letter.')
 const i=row?Number(o.index)-1:num(o.index)
 if(i>=(row?1048576:16384))throw Error('Outside worksheet.')
 return {...o,i}
 }
 const src=o.from&&orderBox(o.from),dest=orderBox(o.to)
 if(src){dest.w=src.w;dest.h=src.h}
 const target=col(dest.x)+(dest.y+1)+':'+col(dest.x+dest.w-1)+(dest.y+dest.h)
 orderBox(target)
 if(o.op==='fill'&&(!o.value.trim()||o.value.length>5000||/^[\s\x00-\x1f]*[=+@-]/.test(o.value)&&!/^-\d+(\.\d+)?$/.test(o.value)))throw Error('Use plain text or numbers only.')
 return {...o,src,dest,target}
}
function modifyLocal(b,p){
 if(!b)throw Error('Open a workbook first.')
 const data=b.data.map(r=>r.slice()),width=Math.max(...data.map(r=>r.length))
 if(p.index){
 if(p.op==='row'){
 if(!p.i||p.i>data.length)throw Error('Insert after the header, within or immediately below the table.')
 data.splice(p.i,0,Array(width).fill(''))
 }else{
 if(p.i>width)throw Error('Choose a column in or beside the table.')
 data.forEach((r,i)=>{while(r.length<p.i)r.push('');r.splice(p.i,0,i?'':'New column')})
 }
 }else{
 const {src,dest:d}=p
 if(d.x+d.w>60||d.y+d.h>2001)throw Error('Local sheet limit is BH2001.')
 if(src&&(src.x+src.w>width||src.y+src.h>data.length))throw Error('Copy source outside the table.')
 for(let i=0;i<d.h;i++){
 while(data.length<=d.y+i)data.push([])
 const r=data[d.y+i];while(r.length<d.x+d.w)r.push('')
 for(let j=0;j<d.w;j++)r[d.x+j]=src?b.data[src.y+i][src.x+j]??'':p.value
 }
 }
 return check({...b,data})
}
async function rangeCommand(s,order){
 const c=chat(),b=book()
 try{
 const p=rangePlan(order)
 if(!p.live&&b)return stage(modifyLocal(b,p),s)
 if(!paneReady)throw Error('Open a workbook or connect the Excel add-in.')
 busy=true
 const infoText=await Excel.run(async ctx=>{
 const tab=ctx.workbook.worksheets.getActiveWorksheet()
 tab.load('id,name')
 const address=p.index?p.index+':'+p.index:p.target
 const dest=tab.getRange(address),source=p.from?tab.getRange(p.from):null
 if(!p.index){dest.load('formulas,values');source?.load('formulas,values')}
 await ctx.sync()
 const id=tab.id,name=tab.name
 const snapshot=()=>JSON.stringify([dest.formulas,dest.values,source?.formulas,source?.values])
 const before=p.index?'':snapshot()
 const label=name+'!'+address
 let prompt
 if(p.index)prompt='Insert one '+p.op+' before '+p.index+' on '+name+'? This shifts the entire '+p.op+' and all following data.'
 else{
 if(dest.formulas.some((r,i)=>r.some((v,j)=>v!==dest.values[i][j])))throw Error('Destination contains formulas. Pick another range.')
 const populated=dest.values.flat().filter(v=>v!==''&&v!=null).length
 prompt=(source?'Copy values from '+p.from:'Fill with '+JSON.stringify(p.value.slice(0,100)))+' → '+label+'\n'+p.dest.w*p.dest.h+' cells · '+populated+' occupied.'
 }
 if(!await paneConfirm(prompt+'\nThis updates Excel directly. Local Undo does not apply.'))return
 const current=ctx.workbook.worksheets.getActiveWorksheet();current.load('id,name')
 if(!p.index){dest.load('formulas,values');source?.load('formulas,values')}
 await ctx.sync()
 if(c!==chat()||current.id!==id||current.name!==name||!p.index&&before!==snapshot())throw Error('Worksheet changed. Review again.')
 if(p.index)dest.insert(p.op==='row'?'Down':'Right')
 else if(source)dest.values=source.values.map(r=>r.map(v=>typeof v==='string'&&/^[\s\x00-\x1f]*[=+@-]/.test(v)?"'"+v:v))
 else dest.values=Array.from({length:p.dest.h},()=>Array(p.dest.w).fill(outputValues([[p.value]])[0][0]))
 await ctx.sync()
 return label+' · '+(p.index?'Inserted '+p.op:source?'Values copied':'Cells updated')
 })
 if(infoText)answerChat(s,infoText)
 }catch(e){info(e.message)}finally{busy=false}
}

// Office task panes may block native confirm(). Keep the review in the pane.
function paneConfirm(message,action='Apply to Excel'){
 if(!paneReady||!window.Office)return confirm(message)
 return new Promise(resolve=>{
 const d=document.createElement('dialog')
 d.style.cssText='width:min(92%,440px);padding:18px;border:1px solid #777;border-radius:16px;background:#202524;color:white'
 const p=document.createElement('p')
 p.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:52vh;overflow:auto'
 p.textContent=message
 d.append(p)
 for(const [label,v] of [['Cancel','no'],[action,'yes']]){
 const btn=document.createElement('button')
 btn.textContent=label
 btn.style.cssText='padding:10px;margin:4px;border-radius:10px;background:'+(v==='yes'?'#94ead1':'#ddd')+';color:#111'
 btn.onclick=()=>d.close(v);d.append(btn)
 }
 d.onclose=()=>{d.remove();resolve(d.returnValue==='yes')}
 document.body.append(d);d.showModal()
 })
}
function rowRequest(raw){
 if(/[\n\r?]/.test(raw))return
 const t=raw.trim().replace(/^(?:active (?:excel|sheet)|খোলা শিট)\s*[:：]\s*/i,'').replace(/^(?:please |দয়া করে |দয়া করে )/i,'')
 const after=digits(t).match(/^(?:insert|add) (?:a )?(?:new )?row after (?:row )?(\d+)$/i)||digits(t).match(/^(\d+) *(?:নম্বর |নাম্বার )?(?:রো|সারি) *(?:এর )?পরে? *(?:একটা |একটি )?(?:নতুন )?(?:রো|সারি) *(?:অ্যাড|যোগ|ইনসার্ট) (?:করো|করে দাও)$/)
 if(after&&+after[1]>0)return {op:'insert',first:+after[1]+1,last:+after[1]+1}
 const extra=t.match(/^(?:append|add row) (?!at |before |after )([^:]+[,|].+)$/i)
 if(extra)return {op:'append',values:parse(extra[1])[0]}
 const append=t.match(/^(?:append(?: row)?|add (?:a )?row|রো যোগ করো|সারি যোগ করো)\s*:\s*(.+)$/i)
 if(append)return {op:'append',values:append[1].split(append[1].includes('|')?'|':',').map(x=>x.trim())}
 const s=digits(t).toLowerCase().replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b/g,w=>String('zero one two three four five six seven eight nine ten'.split(' ').indexOf(w)))
 .replace(/^(?:একটা |একটি )?(?:নতুন )?(?:রো|সারি) (?:যোগ|অ্যাড|ইনসার্ট) (?:করো|করে দাও)$/,'insert selected row')
 .replace(/(রো|সারি) *(?:এর |এরপর |এর আগে |এর পরে )?আগে (?:একটা |একটি )?(?:নতুন )?(?:রো|সারি) /,'$1 ')
 .replace(/^delete row number /,'delete row ').replace(/[।.!]+$/,'').trim()
 .replace(/^(?:এই |the )/,'').replace(/(?:এই |এইটা )?সিলেক্ট করা|নির্বাচিত/g,'selected')
 .replace(/সারি|রো/g,'row').replace(/ডিলিট|মুছে|বাদ দাও|রিমুভ/g,'delete').replace(/অ্যাড|যোগ|ইনসার্ট/g,'insert')
 .replace(/(?:\s*)(?:করে দাও|দাও|করো|করুন|kore dao|koro)$/,'').trim()
 .replace(/(\d+) *(?:নম্বর|নাম্বার|নং|number|no\.?) */,'$1 ').replace(/(row|\d+) *(?:টা|টি|গুলো)/,'$1')
 .replace(/rows?\s*(?:number|নম্বর|নাম্বার|নং)\s*/,'row ')
 .replace(/(\d+)\s*(?:থেকে|to|through|-)\s*(\d+)/,'$1:$2')
 .replace(/^(?:add|insert) (?:a |one )?(?:new )?row (?:at |before )?/,'insert row ')
 .replace(/^(?:add|insert) (?:a |one )?(?:new )?row$/,'insert selected row')
 .replace(/^remove /,'delete ').replace(/^delete the /,'delete ')
 let m=s.match(/^(delete|insert|add) rows? *(\d+(?::\d+)?)$/)||s.match(/^(delete|insert|add) (selected) rows?$/)
 if(!m){
 const rev=s.match(/^rows? *(\d+(?::\d+)?) *(delete|insert|add)$/)||s.match(/^(\d+(?::\d+)?|selected) *rows? *(delete|insert|add)$/)
 if(rev)m=['',rev[2],rev[1]]
 }
 if(!m)return
 const [first,last=first]=m[2].split(':').map(Number)
 return {op:m[1]==='delete'?'delete':'insert',selected:m[2]==='selected',first,last}
}
async function executeRows(s,o){
 const c=chat()
 busy=true
 try{
 if(!paneReady)throw Error('Open Sheet AI inside Excel to change live rows.')
 const result=await Excel.run(async ctx=>{
 const ws=ctx.workbook.worksheets.getActiveWorksheet()
 const selection=o.selected?ctx.workbook.getSelectedRange():null
 async function checkSheet(){
 const active=ctx.workbook.worksheets.getActiveWorksheet(),used=active.getUsedRange(true)
 active.load('id,name');used.load('rowIndex,columnIndex,rowCount,columnCount')
 selection?.load('rowIndex,rowCount')
 await ctx.sync()
 return {id:active.id,name:active.name,x:used.columnIndex,y:used.rowIndex,w:used.columnCount,h:used.rowCount}
 }
 const a=await checkSheet()
 let first=o.selected?selection.rowIndex+1:o.first,last=o.selected?first+selection.rowCount-1:o.last
 const append=o.op==='append',del=o.op==='delete'
 if(append){
 if(o.values.length>60||o.values.some(v=>v.length>5000)||!o.values.some(Boolean))throw Error('Use 1–60 values.')
 const anchor=ws.getRange('A1');anchor.load('formulas');await ctx.sync()
 const empty=!a.x&&!a.y&&a.h===1&&a.w===1&&anchor.formulas[0][0]===''
 if(!empty&&o.values.length!==a.w)throw Error('Expected '+a.w+' fields. Separate values with | and leave missing fields blank.')
 first=last=empty?1:a.y+a.h+1
 }
 const count=last-first+1
 if(!Number.isInteger(first)||first<1||count<1||count>100||last>1048576)throw Error('Choose 1–100 consecutive worksheet rows.')
 if(del&&(first<=a.y||last>a.y+a.h))throw Error('Choose rows within the used worksheet.')
 const address=first+':'+last
 const preview=ws.getRangeByIndexes(first-1,a.x,count,append?o.values.length:a.w)
 if(count*a.w>30000)throw Error('Select fewer rows to review.')
 async function read(){
 preview.load('values,formulas');await ctx.sync()
 return JSON.stringify([preview.values,preview.formulas])
 }
 const before=await read()
 const label=a.name+'!'+address
 const summary=append?'Append '+o.values.join(' | '):del?'Delete entire rows across ALL columns, including hidden cells. Local Undo does not apply.\n'+preview.values.slice(0,4).map((r,i)=>(first+i)+' · '+r.slice(0,6).join(' | ').slice(0,155)).join('\n'):'Insert '+count+' blank row(s) before row '+first+'.'
 if((del||append||o.selected)&&!await paneConfirm(label+'\n'+summary,del?'Delete '+count+' row(s)':'Apply to Excel'))return
 if(c!==chat()||JSON.stringify(await checkSheet())!==JSON.stringify(a)||await read()!==before)throw Error('Worksheet changed. Review again.')
 if(append){
 if(preview.formulas[0].some(v=>v!==''&&v!=null))throw Error('Destination occupied.')
 preview.values=outputValues([o.values])
 }else if(del)ws.getRange(address).delete('Up')
 else ws.getRange(address).insert('Down')
 await ctx.sync()
 return (append?'Appended to ':del?'Deleted ':'Inserted ')+label
 })
 if(result)answerChat(s,result)
 }catch(e){info('Excel · '+e.message)}finally{busy=false}
}

function excelDestination(raw){
 const s=raw.trim().replace(/^(?:please |দয়া করে |দয়া করে )/i,'').replace(/[।!]$/,'')
 if(/[?\r\n]/.test(s))return
 const n=digits(s)
 if(/^(?:create|make|add|new) (?:a )?(?:new )?blank (?:excel )?(?:sheet|worksheet|tab)$/i.test(s))return {newTab:true,blank:true}
 if(/^(?:create|make|new) (?:an? )?(?:excel )?(?:worksheet|sheet|spreadsheet) with columns?\b/i.test(s))return {newTab:true,template:s.replace(/^.*?with columns?/i,'Create Data with columns')}
 let m=n.match(/^(?:edit|update|replace|set|change) row (\d+)\s*(?::|to |with |=)\s*(.+)$/i)||n.match(/^(?:রো|সারি) *(\d+) *(?:এডিট|বদলাও|পরিবর্তন করো)?\s*:\s*(.+)$/i)
 if(m)return {row:+m[1],data:[s.slice(s.length-m[2].length).split(m[2].includes('|')?'|':',').map(v=>v.trim())]}
 m=n.match(/^(?:write|insert|put|paste|enter|add)(?: (?:the |this |these )?(?:data|table|files?|receipts?|pdf|photos?|rows?))? (?:starting |start )?(?:at|from|into) (?:cell )?([a-z]{1,3}\d+)$/i)||n.match(/^(?:.*? )?([a-z]{1,3}\d+) *(?:সেল )?(?:থেকে|তে|এ) *(?:ডেটা |ডাটা |এগুলো |সব |শুরু করে )*(?:বসাও|লিখে দাও|এন্ট্রি করো|যোগ করো|শুরু করো|দাও)$/i)
 if(m&&!/না |করবে না|করো না|^(?:never|don't|do not|how)\b/i.test(n))return {at:m[1].toUpperCase()}
 m=n.match(/^(?:append|write|insert|add|enter)(?: (?:the |these )?(?:data|table|files?|pdf|receipts?|photos?|rows?))? (?:after row|from row|at row) (\d+)$/i)||n.match(/^(\d+) *(?:নম্বর |নাম্বার )?(?:রো|সারি) *(?:এর |এরপর |এর পর |থেকে |পর থেকে )*(?:বসাও|লিখে দাও|এন্ট্রি করো|যোগ করো|শুরু করো)$/)
 if(m)return {row:+m[1]+(/after row|এরপর|পর /i.test(n)?1:0)}
 if(/^(?:append|add (?:these |the )?(?:rows|data|receipts|files)|append (?:this |the |these )?(?:data|rows|files|receipts)(?: to (?:the )?(?:active )?sheet)?|এগুলোর পর থেকে করো|শেষে যোগ করো|শেষে বসাও|শেষ রো থেকে যোগ করো)$/i.test(n))return {end:true}
 if(/^(?:write|insert|paste) (?:here|at selection)$/i.test(s))return {selection:true}
 if(/^(?:create|make|new)\b.*\bcolumns?\b/i.test(s)||/নামে.*কলাম/.test(s))return {newTab:true,template:s}
 m=s.match(/^(?:create|make|add|new) (?:an? )?(?:new )?(?:excel )?(?:sheet|worksheet|spreadsheet|workbook|tab)(?: (?:named |called )?([^:]+))?$/i)
 if(m&&(!m[1]||!/\b(?:from|using|with|for|and|into|at)\b/i.test(m[1])))return {newTab:true,name:m[1]}
 if(/^(?:excel|এক্সেল|(?:make|create) (?:an? )?excel|(?:একটা |নতুন |আমাকে |একটি |এই |ফাইল |থেকে |ডেটা |ডাটা |দিয়ে |দিয়ে |সব |গুলো |এগুলো |এগুলোকে |রিসিট |রিসিটগুলো |ছবি |ছবিগুলো |পিডিএফ )*(?:এক্সেল ?(?:শিট|শীট|ফাইল)?|শিট|শীট) *(?:তৈরি করে দাও|বানাও|বানিয়ে দাও|বানিয়ে দাও|তৈরি করো|করে দাও|তৈরি করুন)|excel (?:sheet )?(?:banaw|banao|kore dao))$/i.test(s))return {newTab:true}
 if(/^(?:convert|turn|make|create) (?:this |the |these |a |an )?(?:files?|data|photos?|receipts?|pdf|table|it|excel sheet|spreadsheet) (?:from|into|to|using) (?:an? |the |these |this )?(?:excel|spreadsheet|excel sheet|files?|photos?|receipts?|pdf|data)$/i.test(s))return {newTab:true}
}
function liveSource(s=''){
 const src=chatSources.get(chat()),items=src?.items
 if(chat().pending)return chat().pending.b
 if(!src||src.current===false)return book()
 if(!items?.length)return {name:'Data',data:verifiedTable(src.text)}
 if(requestedFields(s))return documentRegister(items,s)
 if(items.every(x=>x.table)){
 const headers=items[0].table[0]
 if(items.some(x=>JSON.stringify(x.table[0])!==JSON.stringify(headers)))throw Error('The files have different headers. Import separately.')
 return {name:'Data',data:[headers,...items.flatMap(x=>x.table.slice(1))]}
 }
 if(src.receipts&&!items.some(x=>x.foreign))return receiptSheet(items)
 return documentRegister(items,s)
}
async function writeLive(s,o){
 const c=chat()
 if(!paneReady)return info('Open the Excel add-in to write to a live worksheet.')
 busy=true
 try{
 const b=o.data?{data:o.data}:o.template?run(o.template,null):o.blank?null:o.display?c.pending?.b||book():liveSource(s)
 if(!b&&!o.newTab)throw Error('Attach files or prepare a table first.')
 const values=b?outputValues(b.data):[]
 const h=values.length,w=values[0]?.length||0
 if(h>2001||w>60||b&&(!w||!h))throw Error('Use up to 2,001 rows and 60 columns.')
 const message=await Excel.run(async ctx=>{
 const sheets=ctx.workbook.worksheets
 if(o.newTab){
 if(chatSources.get(c)?.items?.some(x=>x.weak)&&!await paneConfirm('Unverified scan or AI reading. Create a new tab for review? Check dates and amounts against the original before using them.','Create review sheet'))return
 const name=o.name?.trim()||b?.name
 if(name&&(/[\\/?*:[\]]/.test(name)||name.length>31||/^'|'$/.test(name)))throw Error('Use a sheet name up to 31 characters without / \\ ? * [ ] :')
 sheets.load('items/name');await ctx.sync()
 let title=name||'Sheet AI',i=2
 const taken=new Set(sheets.items.map(sh=>sh.name.toLowerCase()))
 while(taken.has(title.toLowerCase())){const suffix=' '+i++;title=(name||'Sheet AI').slice(0,31-suffix.length)+suffix}
 const audit=values[0]?.join('|')==='Date|Company|Expenses|Currency|Receipt|Review'
 let summary
 if(audit){
 const wb=new ExcelJS.Workbook()
 addReceiptAudit(wb,b)
 summary=outputValues(wb.worksheets[0].getSheetValues().slice(1).map(r=>Array.from({length:3},(_,i)=>String(r[i+1]??''))))
 }
 if(c!==chat())return
 const sh=sheets.add(title)
 if(h)sh.getRangeByIndexes(0,0,h,w).values=values
 if(summary)sheets.add().getRangeByIndexes(0,0,summary.length,3).values=summary
 sh.activate();await ctx.sync()
 return 'Created “'+title+'” in Excel · '+h+' rows'+(summary?' + audit · Check the Review column.':'')
 }
 const sh=sheets.getActiveWorksheet(),used=sh.getUsedRange(true),sel=o.selection?ctx.workbook.getSelectedRange():null
 sh.load('id,name');used.load('rowIndex,columnIndex,rowCount,columnCount');sel?.load('rowIndex,columnIndex')
 await ctx.sync()
 if(o.emptySheet&&sh.id!==o.emptySheet)throw Error('Active sheet changed. Preview again.')
 const box=o.at?orderBox(o.at):null
 let x=box?.x??sel?.columnIndex??used.columnIndex,y=box?.y??sel?.rowIndex??(o.end?used.rowIndex+used.rowCount:o.row-1)
 let data=values
 if(o.end||o.row!==undefined&&!o.data){
 if(w!==used.columnCount)throw Error('Column count differs. Specify a cell such as “write at A5” to place the entire table.')
 const header=sh.getRangeByIndexes(used.rowIndex,x,1,w)
 header.load('text');await ctx.sync()
 const names=r=>r.map(v=>String(v).trim().toLowerCase())
 const dest=names(header.text[0]),src=names(values[0])
 if(new Set(src).size!==w||new Set(dest).size!==w||!dest.every(k=>k&&src.includes(k)))throw Error('Column names differ. Use “append to active sheet” with an attachment to map columns, or specify a start cell.')
 data=values.slice(1).map(r=>dest.map(k=>r[src.indexOf(k)]))
 }
 if(!data.length||x+w>16384||!Number.isInteger(y)||y<0||y+data.length>1048576)throw Error('No records or invalid range.')
 const r=sh.getRangeByIndexes(y,x,data.length,w)
 async function load(){
 r.load('values,formulas,address');await ctx.sync()
 return JSON.stringify([r.values,r.formulas])
 }
 const before=await load()
 if(r.formulas.some((row,j)=>row.some((v,k)=>v!==r.values[j][k])))throw Error('Destination includes formulas. Choose another range.')
 const occupied=r.values.some(row=>row.some(v=>v!==''&&v!=null))
 if(o.emptySheet&&occupied)throw Error('Cells changed. Preview again.')
 if(!o.emptySheet&&(occupied||o.data||chatSources.has(c)||o.display)){
 const sample=a=>a.slice(0,3).map(row=>row.join(' | ').slice(0,175)).join('\n')
 if(!await paneConfirm(r.address+' · '+data.length+' × '+w+(occupied?'\nReplace existing cells:\n'+sample(r.values):'')+'\nNew values:\n'+sample(data),occupied?'Replace in Excel':'Write to Excel'))return
 }
 const active=sheets.getActiveWorksheet();active.load('id')
 if(before!==await load()||active.id!==sh.id||c!==chat())throw Error('Sheet changed. Check the target again.')
 r.values=data;await ctx.sync()
 return 'Updated '+r.address+' in Excel.'
 })
 if(message){
 if(c.pending&&!o.template){
 const old=c.pos;c.pos=c.versions.push(c.pending.b)-1;c.pending=null
 c.undoStack??=[];if(old>=0)c.undoStack.push(old);c.redoStack=[]
 if(chatSources.has(c))chatSources.get(c).current=false
 }
 answerChat(s,message)
 }
 }catch(e){info('Excel · '+e.message)}finally{busy=false}
}

function sheetOutput(s){
 const m=s.trim().match(/^(save|export|download|create|make|share|send)(?: (?:the |this |active )?(?:sheet|table|selection))?(?: as)? (?:a )?(pdf|png|image|photo|xlsx|excel file)$/i)
 if(m&&!(m[1].match(/create|make/i)&&/excel file/i.test(m[2])))return {kind:/image|photo/i.test(m[2])?'png':m[2].toLowerCase().split(' ')[0].replace('excel','xlsx'),share:/share|send/i.test(m[1]),selection:/selection/i.test(s)}
 if(/^(?:share|save|download)(?: (?:this|the|active))? (?:sheet|workbook)$/i.test(s))return {kind:'xlsx',share:/share/i.test(s)}
 if(/^(?:শিটটা |শিট |এক্সেল শিট |এটা |সিলেকশন )?(?:ছবি|ফটো|পিডিএফ|পিডিএফে|এক্সেল) (?:করে দাও|বানাও|শেয়ার করো|সেভ করো|ডাউনলোড করো)$/i.test(s)&&!/এক্সেল (করে দাও|বানাও)/.test(s))return {kind:/পিডিএফ/.test(s)?'pdf':/ছবি|ফটো/.test(s)?'png':'xlsx',share:/শেয়ার/.test(s),selection:/সিলেকশন/.test(s)}
}
async function sheetImage(b){
 const h=b.data.length,w=Math.max(...b.data.map(r=>r.length))
 if(h>120||w>15)throw Error('Choose a selection of up to 120 rows and 15 columns for PNG.')
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 const font='17px sans-serif'
 ctx.font='bold '+font
 const widths=Array.from({length:w},(_,i)=>Math.max(110,...b.data.map(r=>Math.ceil(ctx.measureText(String(r[i]??'')).width)+30)))
 const width=widths.reduce((a,n)=>a+n,0),height=58+h*38
 if(width>5200||width*height>15000000||b.data.some(r=>r.some(x=>/[\r\n]/.test(x))))throw Error('Use PDF for long text or choose fewer cells.')
 c.width=width;c.height=height
 ctx.fillStyle='#102e2b';ctx.fillRect(0,0,c.width,58)
 ctx.font='bold 21px sans-serif';ctx.fillStyle='#fff';ctx.fillText(b.name,14,36,c.width-28)
 b.data.forEach((r,i)=>{
 const y=58+i*38;let x=0
 ctx.fillStyle=i?i%2?'#ffffff':'#edf6f3':'#09715f';ctx.fillRect(0,y,c.width,38)
 ctx.font=i?font:'bold '+font;ctx.fillStyle=i?'#152624':'#fff'
 widths.forEach((n,j)=>{ctx.fillText(String(r[j]??''),x+14,y+25);x+=n})
 })
 return new Promise((ok,no)=>c.toBlob(v=>v?ok(v):no(Error('PNG export failed.')),'image/png'))
}
async function exportSheet(s,o){
 busy=true
 try{
 let b=chat().pending?.b||book()
 if(paneReady)b=await Excel.run(async ctx=>{
 const ws=ctx.workbook.worksheets.getActiveWorksheet(),r=o.selection?ctx.workbook.getSelectedRange():ws.getUsedRange(true)
 ws.load('name');r.load('rowCount,columnCount');await ctx.sync()
 if(r.rowCount>2001||r.columnCount>60)throw Error('Use a smaller selection (2,001 rows × 60 columns maximum).')
 r.load(o.kind==='xlsx'?'values':'text');await ctx.sync()
 return {name:ws.name,data:(o.kind==='xlsx'?r.values:r.text).map(row=>row.map(v=>String(v??'')))}
 })
 else if(o.selection)throw Error('Select cells in Excel first.')
 else if(!b&&chatSources.has(chat()))b=liveSource()
 if(!b)throw Error('Open a table first.')
 check(b)
 const title=b.name.replace(/[\\/:*?"<>|]/g,'_').slice(0,75)
 const blob=o.kind==='png'?await sheetImage(b):o.kind==='pdf'?await fullPDF(title,b.data.map(row=>row.join('    |    ')).join('\n')):new Blob([await writeBook(b)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 const file=new File([blob],title+'.'+o.kind,{type:blob.type})
 const dl=()=>{const a=document.createElement('a');a.download=file.name;a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
 const note=file.name+' · Values only · '+b.data.length+' rows. The original workbook and its sharing permissions are unchanged.'
 if(o.share){
 dialog('Share a copy','<p>'+esc(note)+'</p><button id="pickShare" class="dark">Choose recipient</button><button id="saveCopy">Download copy</button><small id="shareStatus"></small>')
 $('saveCopy').onclick=dl
 const ok=navigator.canShare?.({files:[file]})
 $('pickShare').hidden=!ok
 if(!ok)$('shareStatus').textContent='Sharing is unavailable here. Download the copy or use Excel Share for the original workbook.'
 $('pickShare').onclick=async()=>{try{await navigator.share({files:[file]});closeDlg()}catch(e){$('shareStatus').textContent=e.message}}
 }else{dl();answerChat(s,'Download prepared · '+note)}
 }catch(e){info(e.message)}finally{busy=false}
}
function formatRequest(s){
 const t=digits(s.trim()).replace(/[।.!]$/,'')
 const m=t.match(/^(?:format |make |set )?(selection|[a-z]{1,3}\d+(?::[a-z]{1,3}\d+)?)\s+(?:(?:as|to) )?(bold|normal|usd|currency|percent|date|autofit|বোল্ড|ডলার|তারিখ)(?: করো| করে দাও)?$/i)
 if(m)return {range:m[1].toUpperCase(),style:m[2].toLowerCase()}
}
async function formatLive(s,o){
 busy=true
 try{
 const result=await Excel.run(async ctx=>{
 const sheets=ctx.workbook.worksheets,ws=sheets.getActiveWorksheet()
 if(o.range!=='SELECTION')orderBox(o.range)
 const r=o.range==='SELECTION'?ctx.workbook.getSelectedRange():ws.getRange(o.range)
 ws.load('id');r.load('address,rowCount,columnCount');await ctx.sync()
 if(r.rowCount*r.columnCount>5000)throw Error('Select at most 5,000 cells.')
 const label=o.style+' · '+r.address
 if(!await paneConfirm(label,'Format cells'))return
 const current=sheets.getActiveWorksheet();current.load('id');await ctx.sync()
 if(current.id!==ws.id)throw Error('Worksheet changed.')
 if(o.style==='autofit')r.format.autofitColumns()
 else if(/normal|bold|বোল্ড/.test(o.style))r.format.font.bold=o.style!=='normal'
 else{
 const code=/date|তারিখ/.test(o.style)?'mm/dd/yyyy':o.style==='percent'?'0.00%':'"$"#,##0.00'
 r.numberFormat=Array.from({length:r.rowCount},()=>Array(r.columnCount).fill(code))
 }
 await ctx.sync();return label
 })
 if(result)answerChat(s,'Formatted '+result)
 }catch(e){info(e.message)}finally{busy=false}
}

function normalizeVoiceOrder(s){
 if(/[\n\r\t]/.test(s))return s
 const x=s.replace(/^(?:please |can you please |could you please |আমাকে |দয়া করে |দয়া করে )/i,'')
 const t=x.replace(/[।.!]$/,'').trim()
 const nums=['শূন্য','এক','দুই','তিন','চার','পাঁচ','ছয়','সাত','আট','নয়','দশ','এগারো','বারো','তেরো','চৌদ্দ','পনেরো','ষোলো','সতেরো','আঠারো','উনিশ','বিশ']
 const num=n=>nums.includes(n)?String(nums.indexOf(n)):digits(n)
 let m=t.match(/^(\S+) *(?:নাম্বার|নম্বর|নং) *(?:রো|সারি|row)(?:টা|টি)? *(ডিলিট|মুছে|বাদ|যোগ|ইনসার্ট|অ্যাড) *(?:করো|করে দাও|দাও|করুন)$/i)
 if(m&&/^\d+$/.test(num(m[1])))return (/ডিলিট|মুছে|বাদ/.test(m[2])?'delete':'insert')+' row '+num(m[1])
 m=t.match(/^(?:please )?(?:put|write|enter|type)\s+(.+?)\s+(?:in|into|at)\s+(?:cell )?([a-z]{1,3}) *(\d+)$/i)
 if(m)return 'Set '+m[2]+m[3]+' to '+m[1]
 m=t.match(/^([এবিসিডইফজএইচকে‌]+|[a-z]{1,3})\s*(\S+) *(?:সেলে|এ|তে) *(.+?) *(?:লিখে দাও|বসাও|করো|করে দাও)$/i)
 if(m&&/^\d+$/.test(num(m[2]))){
 const k=({'এ':'A','বি':'B','সি':'C','ডি':'D','ই':'E','এফ':'F','জি':'G','এইচ':'H','কে':'K'})[m[1]]||m[1]
 if(/^[a-z]{1,3}$/i.test(k))return 'Set '+k+num(m[2])+' to '+num(m[3])
 }
 if(/^(?:এই |সব |সবগুলো |রিসিটগুলো |রিসিপ্টগুলো |রিসিট |রিসিপ্ট |ফাইলটা |ফটো |ছবিগুলো |পিডিএফ |ডেটা |ডাটা |তথ্য |দিয়ে |দিয়ে |নিয়ে |নিয়ে |থেকে |একটা |একটি |নতুন )+এক্সেল *(?:শিট|শীট|ফাইল)? *(?:বানাও|বানিয়ে দাও|বানিয়ে দাও|তৈরি করে দাও|তৈরি করো)$/.test(t))return 'Create Excel sheet'
 return x
}

// The model can only suggest an allow-listed instruction. Never evaluate model code.
function approvedRoute(text){
 if(typeof text!=='string'||text.length>600||/[\n\r?]/.test(text))return
 const rows=rowRequest(text)
 if(rows)return ()=>executeRows(text,rows)
 const format=formatRequest(text)
 if(format)return ()=>formatLive(text,format)
 const dest=excelDestination(text)
 if(dest)return ()=>writeLive(text,dest)
 const op=rangeOrder(text)
 if(op)return ()=>rangeCommand(text,{...op,live:true})
 const q=inspectCells(text)
 if(q?.cell)return ()=>workRequest('Active sheet: '+text)
}
async function proposeLive(s){
 const c=chat(),startText=$('msg').value.trim(),session=assistantSession,controller=new AbortController()
 aiBusy=controller
 let timer,perform
 try{
 if(session.provider==='freeRouter'&&!await paneConfirm('Send only this command to OpenRouter and its selected provider? No worksheet or attachment is included.\n'+s,'Interpret command'))return
 if(c!==chat()||controller.signal.aborted)return
 timer=setTimeout(()=>controller.abort(),session.provider==='local'?90000:25000)
 $('stopAI').hidden=false;$('stopAI').onclick=()=>controller.abort()
 info('Interpreting Excel command…')
 const messages=[{role:'system',content:'Translate one explicit user request into exactly one Excel command. Reply only {"command":"..."} or {"command":null} for questions, negatives, ambiguous or unsupported actions. No guesses, no code. Formats: delete row 7, insert row 5, set B2 to 30, edit row 3: Tea | 50, append row: Tea | 20, copy A1:B3 to F4, create sheet Sales with columns Name, Amount, write at B5, append after row 7, format A1:B1 bold, format B2:B8 USD. Keep the original values and row numbers. Do not substitute examples.'},{role:'user',content:s}]
 const r=await(session.provider==='local'?localAI(messages,controller.signal):cloudCall({...session,messages},controller.signal))
 clearTimeout(timer)
 const cmd=JSON.parse(r.text.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,'')).command
 const fn=approvedRoute(cmd)
 if(!fn)throw Error('Specify a row, cell or start address. No changes made.')
 if(c===chat()&&$('msg').value.trim()===startText&&!controller.signal.aborted&&await paneConfirm('Your request\n'+s+'\n\nProposed Excel command\n'+cmd,'Use this command')&&c===chat()&&!controller.signal.aborted)perform=fn
 }catch(e){info('Excel · '+e.message+' · Nothing changed.')}
 finally{clearTimeout(timer);if(aiBusy===controller){aiBusy=null;$('stopAI').hidden=true}}
 if(perform)return perform()
}

// Resolve a header against the worksheet at the time of the command.
function fieldOrder(raw){
 if(/[\n\r?]/.test(raw))return
 const s=raw.trim().replace(/[।]$/,'').replace(/^(?:(?:can|could|would) you |please |দয়া করে |দয়া করে )+/i,'').replace(/^(chnage|chage|chang|changee) /i,'change ').replace(/^udpate /i,'update ').replace(/\b(?:rwo|roww) (?=\d)/i,'row ')
 let m=s.match(/^(?:(?:set|edit|update|change)\s+)?(?:in\s+)?row\s+(\d+)\s*[, ]\s*(?:set |change |update |edit )?(?:column )?(.{1,65}?)\s*(?:=| to | as )\s*(.+)$/i)
 if(m)return {row:Number(m[1]),key:m[2].trim(),value:m[3].trim()}
 m=s.match(/^(?:set|edit|update|change)\s+(?:the )?(?:column )?(.{1,65}?)\s+(?:in |on |for )?row\s+(\d+)\s+(?:to |as |=)(.+)$/i)
 if(m)return {row:Number(m[2]),key:m[1].trim(),value:m[3].trim()}
 m=s.match(/^(?:রো|সারি|row)?\s*([০-৯\d]+)\s*(?:নম্বর |নাম্বার |নং )?(?:রো|সারি|row)?(?:তে|এর|য়ে|য়ে|র)?\s+(?:কলাম )?(.{1,65}?)\s+(?:কলামে |কলাম |এর মান |মান |টা |কে )?(\S+(?:\s+\S+)*?)\s+(?:করো|করুন|করে দাও|বসাও|লিখে দাও)$/i)
 if(m&&/(?:^|\s|\d|[০-৯])(?:রো|সারি|row)/i.test(s)&&!/(?:ডিলিট|মুছে|যোগ কর|অ্যাড|ইনসার্ট)/.test(s))return {row:Number(digits(m[1])),key:m[2].trim(),value:digits(m[3].trim())}
}
function resolveField(headers,field,origin){
 const exact=headers.map((x,i)=>({x:String(x).trim().toLowerCase(),i}))
 const key=field.trim().replace(/^["“]|["”]$/g,'').toLowerCase()
 let matches=exact.filter(v=>v.x===key)
 if(!matches.length&&/^[a-z]$/i.test(key))return num(key)
 if(!matches.length)matches=exact.filter(v=>entryKey(v.x)===entryKey(key))
 // Only suggest a unique near match. editField always confirms the actual header.
 if(!matches.length&&/^[a-z ]{4,50}$/.test(key)){
 const near=(a,b)=>{
 if(a.length<b.length)return near(b,a)
 if(a.length-b.length>1)return false
 let i=0
 while(i<b.length&&a[i]===b[i])i++
 if(a.length>b.length)return a.slice(i+1)===b.slice(i)
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))
 }
 matches=exact.filter(v=>near(key,v.x))
 }
 if(matches.length!==1)throw Error('Choose one column by letter. Headers · '+headers.join(' · ').slice(0,350))
 return origin+matches[0].i
}
async function editField(s,q){
 const c=chat()
 busy=true
 try{
 if(q.row<1||q.row>1048576||!q.value||q.value.length>5000)throw Error('Check the row number and value.')
 const note=await Excel.run(async ctx=>{
 const sheets=ctx.workbook.worksheets,ws=sheets.getActiveWorksheet(),used=ws.getUsedRange(true)
 ws.load('name,id');used.load('rowIndex,columnIndex,columnCount');await ctx.sync()
 if(q.row<=used.rowIndex+1||used.columnCount>500)throw Error('Use an exact cell address for a heading or a wide sheet.')
 const header=ws.getRangeByIndexes(used.rowIndex,used.columnIndex,1,used.columnCount)
 header.load('text');await ctx.sync()
 const x=resolveField(header.text[0],q.key,used.columnIndex)
 const cell=ws.getRangeByIndexes(q.row-1,x,1,1)
 cell.load('values,formulas');await ctx.sync()
 const snapshot=()=>JSON.stringify([header.text,cell.values,cell.formulas])
 const before=snapshot(),old=cell.values[0][0],addr=col(x)+q.row
 if(cell.formulas[0][0]!==old)throw Error('Formula protected · '+addr)
 const value=outputValues([[q.value]])[0][0]
 const label=ws.name+'!'+addr+' · '+q.key+' → '+(header.text[0][x-used.columnIndex]||col(x))+'\n'+JSON.stringify(old)+' → '+q.value
 if(!await paneConfirm(label))return
 const active=sheets.getActiveWorksheet();active.load('id');header.load('text');cell.load('values,formulas');await ctx.sync()
 if(c!==chat()||ws.id!==active.id||snapshot()!==before)throw Error('Worksheet changed. Check the row again.')
 cell.values=[[value]];await ctx.sync()
 liveEdits.set(c,{cell:addr,id:ws.id,raw:old,value})
 return label
 })
 if(note)answerChat(s,note+'\nUndo Excel')
 }catch(e){info(e.message)}finally{busy=false}
}
