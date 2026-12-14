function sheetPlan(raw){
 let t=digits(raw.toLowerCase())
 const numbers=['one এক','two দুই','three তিন','four চার','five পাঁচ','six ছয় ছয়','seven সাত','eight আট','nine নয় নয়','ten দশ','eleven এগারো','twelve বারো','twenty বিশ']
 numbers.forEach((group,i)=>{t=t.replace(new RegExp('(^|\\s)('+group.split(' ').join('|')+')(?=\\s*(?:টি|টা|rows?|columns?|রো|কলাম|সারি))','gu'),(_,prefix)=>prefix+(i===12?20:i+1))})
 const size=key=>Number(t.match(new RegExp('(\\d+)\\s*(?:টা|টি)?\\s*(?:'+key+')'))?.[1]||0)
 const rows=size('rows?|রো|সারি'),count=size('columns?|কলাম')
 if(rows>2000||count>60)throw Error('Choose up to 60 columns and 2,000 data rows.')
 const fields={Company:/company|merchant|vendor|কোম্পানি|প্রতিষ্ঠান/,Category:/category|expense type|type of expense|খরচের ধরন|খরচের ধরণ|ক্যাটাগরি/,Location:/location|address|city|লোকেশন|ঠিকানা/,Date:/date|তারিখ/,Expenses:/expenses?|amount|total|খরচ|টাকা|মোট|দাম/,Currency:/currency|মুদ্রা/,Notes:/notes?|নোট/,Receipt:/receipt|রসিদ|রিসি[পট]/,Payment:/payment|পেমেন্ট/,Tax:/tax|ট্যাক্স/}
 let names=Object.keys(fields),priority=names.filter(k=>k!=='Receipt'&&fields[k].test(t)).sort((a,b)=>t.search(fields[a])-t.search(fields[b]))
 let columns=[...new Set([...priority,'Company','Expenses','Date','Category','Location',...names])]
 const explicit=raw.match(/(?:columns? (?:are|named)|headers?|কলামগুলো|কলামের নাম)\s*[:ঃ]?\s*([^।;\n]+)/i)
 if(explicit&&/[,،]/.test(explicit[1]))columns=explicit[1].split(/[,،]/).map(x=>x.trim()).filter(Boolean)
 if(count&&explicit&&columns.length>count)throw Error('More headers than columns. Check your instruction.')
 const n=count||Math.max(5,explicit?columns.length:priority.length)
 if(n>60)throw Error('Choose up to 60 columns.')
 columns=Array.from({length:n},(_,i)=>columns[i]||'Column '+(i+1))
 const value=key=>raw.match(new RegExp('(?:^|[ ,।\\n])(?:'+key+')\\s*(?:is\\s+|হবে\\s+|[:=ঃ]\\s*|\\s+)(.+?)(?=[,।;\\n]|\\s+(?:location|category|company|expenses?|amount|লোকেশন|খরচ|কোম্পানি|ঠিকানা|তারিখ)|$)','i'))?.[1].trim()||''
 return {columns,rows,company:value('company(?: name)?|কোম্পানির নাম|কোম্পানি'),category:value('category|expense type|খরচের ধরন|খরচের ধরণ'),location:value('location|লোকেশন|ঠিকানা'),amount:value('amount|খরচের পরিমাণ|মোট টাকা'),date:value('date|তারিখ')}
}
function batchBook(plan,items){
 const {columns,rows}=plan
 if(!columns.length||columns.some(x=>!x.trim())||new Set(columns.map(x=>x.toLowerCase())).size!==columns.length||columns.length>60||rows<0||!Number.isInteger(rows)||rows>2000)throw Error('Check the headers and row count.')
 if(rows&&items.length>rows)throw Error('Increase the row count to include all receipts.')
 let data=[columns]
 for(let i=0;i<(rows||items.length||1);i++){
 let f=items[i]
 data.push(columns.map(k=>{
 if(!f)return ''
 if(/company|vendor|merchant|কোম্পানি|প্রতিষ্ঠান/i.test(k))return f.company
 if(/category|expense type|ধরন|ধরণ|ক্যাটাগরি/i.test(k))return f.category
 if(/location|city|address|লোকেশন|ঠিকানা/i.test(k))return f.location
 if(/date|তারিখ/i.test(k))return f.date
 if(/amount|expenses?|total|খরচ|টাকা|মোট/i.test(k))return f.total
 if(/receipt|রিসি|রসিদ/i.test(k))return f.file||''
 if(/currency|মুদ্রা/i.test(k))return f.currency
 return ''
 }))
 }
 return check({name:'Business expenses',data})
}
let batch=null
function startBatch(raw,selected=[]){
 let p
 try{p=sheetPlan(raw)}catch(e){return info(e.message)}
 dialog('Create from receipts','<button id="fastReceipts" class="dark">Scan photos together → Excel + audit</button><input hidden type="file" id="fastFiles" accept="image/*" multiple><details><summary>Custom columns or manual entry</summary><small>Speak or type in chat first. Review the detected columns and defaults below. One receipt per row.</small><p id="instruction"></p><form id="batchForm"><label>Columns, separated by commas<input id="heads" required></label><label>Data rows · 0 matches receipt count<input id="rowsN" type="number" min="0" max="2000" required></label><label>Company<input id="co"></label><label>Expense category<input id="cat"></label><label>Location<input id="loc"></label><label>Receipts · up to 20 photos<input id="photos" type="file" multiple accept=".png,.jpg,.jpeg,.webp"></label><small>Without photos, creates a template with your first entry.</small><small id="batchError"></small><button class="dark">Continue</button></form></details>')
 $('fastReceipts').onclick=()=>$('fastFiles').click()
 $('fastFiles').onchange=e=>{if(e.target.files.length)scanGroup(Array.from(e.target.files))}
 if(raw||selected.length)$('batchForm').closest('details').open=true
 if(selected.length){$('photos').parentElement.firstChild.textContent=selected.length+' receipts selected · choose again to replace';$('photos').required=false}
 $('instruction').textContent=raw
 $('heads').value=p.columns.join(', ');$('rowsN').value=p.rows
 $('co').value=p.company;$('loc').value=p.location;$('cat').value=p.category
 $('batchForm').onsubmit=e=>{
 e.preventDefault()
 try{
 p.columns=$('heads').value.split(',').map(x=>x.trim());p.rows=+$('rowsN').value
 p.company=$('co').value;p.category=$('cat').value;p.location=$('loc').value
 let files=$('photos').files.length?Array.from($('photos').files):selected
 if(files.length>20||files.some(f=>f.size>12000000)||files.length>p.rows&&p.rows)throw Error('Use up to 20 photos up to 12 MB each and enough rows.')
 batchBook(p,[])
 if(!files.length){separatePreview(batchBook(p,[{...p,total:p.amount,file:'',currency:''}]),raw||'Business template');return}
 batch={files,p,items:[],raw}
 nextReceipt()
 }catch(e){$('batchError').textContent=e.message}
 }
}
function nextReceipt(){
 let current=batch
 if(current.items.length===current.files.length){
 let b=batchBook(current.p,current.items);batch=null
 separatePreview(b,current.raw||'Reviewed receipts');return
 }
 scanPhoto(current.files[current.items.length],current)
}
function reviewReceipt(s){
 const q=s.queue,p=q.p,f=photoFields(s.text),ok=!badRead(s.text,s.score)
 $('scanDetails').innerHTML='<button id="backScan">← Review text</button><h3>Receipt '+(q.items.length+1)+' of '+q.files.length+'</h3><form id="receiptForm"><label>Company<input id="vendorName"></label><label>Expense category<input id="expenseKind"></label><label>Location<input id="place"></label><label>Date<input type="date" id="when"></label><label>Amount · USD<input id="paid" inputmode="decimal"></label><small id="checkReceipt"></small><button class="dark">'+(q.items.length+1===q.files.length?'Preview workbook':'Confirm & read next')+'</button></form>'
 $('backScan').onclick=()=>scanText(s)
 $('vendorName').value=ok&&f.company||p.company;$('expenseKind').value=p.category;$('place').value=p.location
 $('when').value=ok?f.date:'';$('paid').value=ok&&!f.foreign?f.total:''
 $('checkReceipt').textContent=f.foreign?'Verify currency. Only record USD amounts.':!ok?'Unclear scan. Verify against the original.':'Check the original. Unknown values can stay blank.'
 $('receiptForm').onsubmit=e=>{
 e.preventDefault()
 const total=digits($('paid').value)
 if(total&&!Number.isFinite(cents(total)))return $('checkReceipt').textContent='Check the amount.'
 const row={company:$('vendorName').value,category:$('expenseKind').value,location:$('place').value,date:$('when').value,total,file:s.file.name,currency:total?'USD':''}
 if(q.items.some(x=>x.company===row.company&&x.date===row.date&&x.total===total)&&!confirm('Possible duplicate receipt. Include it?'))return
 try{batchBook(p,[...q.items,row]);q.items.push(row);discardScan();nextReceipt()}catch(e){$('checkReceipt').textContent=e.message}
 }
}
