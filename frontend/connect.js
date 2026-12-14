let paneReady=false,installApp
if(window.Office)Office.onReady(x=>{if(x.host===Office.HostType.Excel){paneReady=true;info('Excel connected · Select cells and choose Excel → Read selection.')}})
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
 if(a==='write'&&!confirm((audit?'Create data and audit worksheets from ':'Create a new worksheet from ')+book().name+' in this workbook? Local undo cannot remove the new sheet.'))return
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
 if(!confirm(note+'\n'+(isBn()?'এক্সেলে পরিবর্তন করবেন?':'Apply to the active Excel sheet?')))return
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
 if(xlsx&&text){if(src.receipts)return receiptCommand('excel');return stage(sourceRows(src),s)}
 const title=(text?src.name:b.name).replace(/[\\/:*?"<>|]/g,'_').slice(0,80)
 const file=pdf?await fullPDF(title,text||b.data.map((r,i)=>(i+1+(b.y||0))+'   '+r.map((v,j)=>col(j+(b.x||0))+'  '+v).join('    |    ')).join('\n')):new Blob([await writeBook(check(b))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=title+(pdf?'.pdf':'.xlsx');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 answerChat(s,'Download prepared · '+a.download)
 }
 }catch(e){info(e.message)}finally{busy=false}
}
function sourceRows(src){
 const rows=[['Source','Line','Text']]
 for(const x of src.items||[{file:src.name,text:src.text}])x.text.split('\n').forEach((l,i)=>{if(l.trim())rows.push([x.file,String(i+1),l])})
 return check({name:'Extracted data',data:rows})
}
function workIntent(s){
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
 if(!confirm(prompt+'\nThis updates Excel directly. Local Undo does not apply.'))return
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
