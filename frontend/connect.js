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
